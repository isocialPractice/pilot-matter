/**
 * A world's own settings - the hour it is flown at, whether its day turns, its
 * weather, its fog and its sea level: named on the WORLD section of the
 * SAVE / LOAD dock, carried in the environment file, and in force over the
 * pilot's settings for as long as that world is flown.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    WORLD_CONDITIONS, CONDITION_NAMES, WORLD_CONDITION_RANGES, DAY_HOURS, DEFAULT_HOUR, DEFAULT_FOG,
    FOG_RANGE, SEA_RANGE, cleanWorldConditions, noConditions, conditionRowValues, conditionsFromRows,
    conditionClock, flownDay, flownFog, flownWeather, withSeaLevel
} from '../js/world-conditions.js';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, startDraft, acceptDraft,
    buildConditions, worldConditionValues, setWorldConditions, sessionWorld, replacesBuild,
    undoBuild, redoBuild, loadCanvas, committedPlacements,
    BUILD_FROM_TITLE
} from '../js/build-mode.js';
import {
    dockContent, canvasElements, CONDITIONS_SECTION, DOCK_CONDITIONS, conditionsStatus
} from '../js/build-panel.js';
import { FILES_TOOL } from '../js/build-tools.js';
import {
    environmentDocument, readEnvironmentDocument, environmentText, DOCUMENT_FIELDS, CONDITION_FIELDS
} from '../js/environment-file.js';
import {
    createEditorState, keepBuiltWorld, builtWorld, flownConditions, releaseBuiltWorld, editorPlacements,
    setEditorWorld, canvasWorld
} from '../js/element-editor.js';
import {
    createSettingsState, holdWorldFields, holdStartFields, worldFieldHeld, optionHeld, startFieldHeld,
    syncSettingsEntries, settingsEntries, WORLD_CONDITION_NOTE, FOG_OPTION, WEATHER_OPTION, adjustSetting,
    OPTION_ENTRY, currentOption, beginTypedSetting, ORBIT_RATE_OPTION
} from '../js/settings.js';
import { HELD_START_NOTE, startAtPoint, startAltitudeFeet } from '../js/start-point.js';
import { altitudeToFeet, feetToAltitude } from '../js/units.js';
import { CYCLE_LENGTH, CYCLE_START } from '../js/day-night.js';
import { DEFAULT_PRECIPITATION, PRECIPITATION_IDS } from '../js/weather-math.js';
import { getEnvironment } from '../js/environment/presets.js';

const SCHEMA = JSON.parse(readFileSync(
    fileURLToPath(new URL('../schemas/environment.schema.json', import.meta.url)), 'utf8'));

// --- The five conditions -------------------------------------------------------

test('every condition is a switch saying whether the world sets it and the value it sets', () => {
    assert.deepEqual(CONDITION_NAMES, ['hour', 'dayTurns', 'weather', 'fog', 'seaLevel']);

    for (const { name, set } of WORLD_CONDITIONS) {
        assert.equal(WORLD_CONDITION_RANGES[set].kind, 'toggle', `${set} is a switch`);
        assert.equal(WORLD_CONDITION_RANGES[set].default, false, 'off, so a world names nothing until it is asked to');
        assert.deepEqual(WORLD_CONDITION_RANGES[name].when, { [set]: true },
            `${name} is gated shut behind its own switch, so a value the world is not setting is drawn disabled`);
    }

    assert.deepEqual(Object.keys(WORLD_CONDITION_RANGES),
        WORLD_CONDITIONS.flatMap(condition => [condition.set, condition.name]),
        'and the rows run switch, value, switch, value, as a gated span does');
});

test('the hour is read in hours and the fog and the sea over the spans their own rows cover', () => {
    assert.equal(DAY_HOURS, 24);
    assert.equal(DEFAULT_HOUR, Number((CYCLE_START * 24).toFixed(2)), 'the hour every flight has opened at');
    assert.deepEqual([WORLD_CONDITION_RANGES.hour.low, WORLD_CONDITION_RANGES.hour.high], [0, 24]);
    assert.deepEqual([WORLD_CONDITION_RANGES.fog.low, WORLD_CONDITION_RANGES.fog.high], [FOG_RANGE.low, FOG_RANGE.high]);
    assert.deepEqual([WORLD_CONDITION_RANGES.seaLevel.low, WORLD_CONDITION_RANGES.seaLevel.high], [SEA_RANGE.low, SEA_RANGE.high]);
    assert.deepEqual(WORLD_CONDITION_RANGES.weather.values, [...PRECIPITATION_IDS],
        'and the weather offers the conditions the layer declares, so the row cannot name one it has never heard of');

    assert.equal(conditionClock(6.5), '06:30');
    assert.equal(conditionClock(0), '00:00');
    assert.equal(conditionClock(23.75), '23:45');
});

test('a condition is named or not, on its own, and what is not named is left out', () => {
    assert.deepEqual(cleanWorldConditions({}), {});
    assert.deepEqual(cleanWorldConditions(null), {});
    assert.deepEqual(cleanWorldConditions([1, 2]), {}, 'and a list is no set of conditions');
    assert.equal(noConditions(undefined), true, 'which is every world built before they existed');

    assert.deepEqual(cleanWorldConditions({ weather: 'stormy' }), { weather: 'stormy' },
        'a world may name one and say nothing about the other four');
    assert.equal(noConditions({ weather: 'stormy' }), false);

    assert.deepEqual(cleanWorldConditions({ hour: 6.5, dayTurns: false, weather: 'cloudy', fog: 1.5, seaLevel: 20 }),
        { hour: 6.5, dayTurns: false, weather: 'cloudy', fog: 1.5, seaLevel: 20 });
});

test('a value outside its bounds is clamped, and one the condition cannot take is dropped', () => {
    assert.deepEqual(cleanWorldConditions({ fog: 9, seaLevel: -40, hour: 30 }),
        { fog: FOG_RANGE.high, seaLevel: SEA_RANGE.low, hour: 0 },
        'an hour held to the day comes round to 0 rather than resting at 24');
    assert.deepEqual(cleanWorldConditions({ hour: 8.666 }), { hour: 8.67 }, 'and is written to the hundredth');

    assert.deepEqual(cleanWorldConditions({ weather: 'drizzle' }), {},
        'a condition this build cannot fly is one nobody set, not one held to the nearest');
    assert.deepEqual(cleanWorldConditions({ dayTurns: 'yes' }), {});
    assert.deepEqual(cleanWorldConditions({ hour: 'noon', fog: null }), {});
});

test('the dock reads every row, and reads them back as the conditions the world names', () => {
    const values = conditionRowValues({ weather: 'stormy' });
    assert.equal(values.setWeather, true);
    assert.equal(values.weather, 'stormy');
    assert.equal(values.setFog, false, 'the switch of a condition the world does not name is off');
    assert.equal(values.fog, DEFAULT_FOG, 'and its row still reads something, so turning the switch on is no surprise');
    assert.equal(values.hour, DEFAULT_HOUR);
    assert.equal(values.dayTurns, true);

    assert.deepEqual(conditionsFromRows(values), { weather: 'stormy' }, 'read back, only the switched-on conditions');
    assert.deepEqual(conditionsFromRows({ ...values, setFog: true }), { weather: 'stormy', fog: DEFAULT_FOG },
        'a switch turned on names its condition at whatever the row was showing');
    assert.deepEqual(conditionsFromRows({ ...values, setWeather: false }), {},
        'and turned off takes it out of the world while the row keeps its figure');
    assert.deepEqual(conditionsFromRows(null), {});
});

// --- What a flight reads them as -----------------------------------------------

test('the day a world is flown on is its hour, and a length of nothing holds it there', () => {
    assert.deepEqual(flownDay({}), { length: CYCLE_LENGTH, phase: CYCLE_START },
        'a world naming neither opens where every flight has');
    assert.deepEqual(flownDay({ hour: 6 }), { length: CYCLE_LENGTH, phase: 0.25 });
    assert.deepEqual(flownDay({ hour: 6, dayTurns: false }), { length: 0, phase: 0.25 },
        'a day that does not turn is a length of 0, which is how the sky holds the world at an hour');
    assert.deepEqual(flownDay({ dayTurns: false }), { length: 0, phase: CYCLE_START });
});

test('the fog and the weather are the world\'s where it names them and the pilot\'s where it does not', () => {
    assert.equal(flownFog({}, 0.5), 0.5, 'the setting');
    assert.equal(flownFog({ fog: 2 }, 0.5), 2, 'and the world outranks it');
    assert.equal(flownFog({}), DEFAULT_FOG);

    assert.equal(flownWeather({}, 'cloudy'), 'cloudy');
    assert.equal(flownWeather({ weather: 'stormy' }, 'cloudy'), 'stormy');
    assert.equal(flownWeather({}), DEFAULT_PRECIPITATION);
});

test('the sea level sets the world\'s own water and leaves drawn water where its stroke settled', () => {
    const rows = [
        { type: 'water', config: { level: 4 } },
        { type: 'water', config: {}, footprint: { kind: 'disc', x: 0, z: 0, radius: 400 } },
        { type: 'grass', config: { band: [0, 300] } }
    ];

    assert.equal(withSeaLevel(rows, {}), rows, 'a world naming no sea level hands the rows straight back');
    assert.equal(withSeaLevel(rows, null), rows);

    const raised = withSeaLevel(rows, { seaLevel: 40 });
    assert.equal(raised[0].config.level, 40, 'the sea is the water drawn over the whole world');
    assert.deepEqual(raised[1], rows[1], 'and a lake drawn through a footprint rests where its ground settled');
    assert.deepEqual(raised[2], rows[2]);
    assert.equal(rows[0].config.level, 4, 'the rows handed in are left as they were');

    // A world with no sea of its own is given one, since a row that only ever
    // set an existing level would read as live and do nothing on Blank Canvas.
    const dry = [{ type: 'grass', config: { band: [0, 300] } }];
    assert.deepEqual(withSeaLevel(dry, { seaLevel: 40 }),
        [dry[0], { type: 'water', config: { level: 40 } }]);
    assert.deepEqual(withSeaLevel([], { seaLevel: 40 }), [{ type: 'water', config: { level: 40 } }]);
    assert.deepEqual(withSeaLevel(null, { seaLevel: 40 }), [{ type: 'water', config: { level: 40 } }]);
    assert.deepEqual(withSeaLevel([rows[1]], { seaLevel: 40 }),
        [rows[1], { type: 'water', config: { level: 40 } }],
        'a world whose only water is drawn still has no sea, so it is given one');
});

// --- The session, the dock and the canvas --------------------------------------

function onCanvas(id = 'river-basin') {
    const state = createBuildState();
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, id);
    return state;
}

test('a canvas opens naming no condition, and the WORLD section writes what it names', () => {
    const state = onCanvas();
    assert.deepEqual(buildConditions(state), {});
    assert.deepEqual(buildConditions(createBuildState()), {}, 'and off a canvas there are none to read');

    const values = worldConditionValues(state);
    assert.equal(setWorldConditions(state, { ...values, setWeather: true, weather: 'stormy' }), true);
    assert.deepEqual(buildConditions(state), { weather: 'stormy' });

    assert.equal(setWorldConditions(state, { ...values, setWeather: true, weather: 'stormy' }), false,
        'writing what the world already names is no change');
    assert.equal(setWorldConditions(createBuildState(), values), false, 'and off a canvas nothing is written');
});

test('the conditions are part of the world a step of the history holds', () => {
    const state = onCanvas();
    const values = worldConditionValues(state);
    setWorldConditions(state, { ...values, setHour: true, hour: 6 });
    assert.deepEqual(buildConditions(state), { hour: 6 });

    setWorldConditions(state, { ...values, setHour: true, hour: 18 });
    assert.deepEqual(buildConditions(state), { hour: 18 });

    undoBuild(state);
    assert.deepEqual(buildConditions(state), { hour: 6 }, 'a step back is the hour the world had');
    undoBuild(state);
    assert.deepEqual(buildConditions(state), {}, 'and back again is the world naming none');
    redoBuild(state);
    assert.deepEqual(buildConditions(state), { hour: 6 });
});

test('a condition named is something a file loaded over the canvas would replace', () => {
    const state = onCanvas();
    assert.equal(replacesBuild(state), false, 'nothing built and nothing named');

    setWorldConditions(state, { ...worldConditionValues(state), setFog: true, fog: 2 });
    assert.equal(replacesBuild(state), true, 'the world has been changed, so a load asks first');
});

test('the world a session hands over carries its conditions, and a world naming none carries no field', () => {
    const state = onCanvas();
    assert.ok(!('conditions' in sessionWorld(state)), 'a world naming none says nothing about them');

    setWorldConditions(state, { ...worldConditionValues(state), setSeaLevel: true, seaLevel: 25 });
    assert.deepEqual(sessionWorld(state).conditions, { seaLevel: 25 });
});

test('a world loaded over the canvas brings its conditions with it', () => {
    const state = onCanvas();
    assert.equal(loadCanvas(state, {
        environment: 'highlands', placements: [], world: [], conditions: { weather: 'cloudy', hour: 7 }
    }, 'Sample Valley'), true);
    assert.deepEqual(buildConditions(state), { weather: 'cloudy', hour: 7 });
});

test('the WORLD section is on the SAVE / LOAD dock, between the name and the models', () => {
    const state = onCanvas();
    chooseBuildTool(state, FILES_TOOL);
    const content = dockContent(state);

    const ids = content.sections.map(section => section.id);
    assert.deepEqual(ids, ['environment', 'starters', CONDITIONS_SECTION, 'assets'],
        'the name, the worlds the simulator ships, the conditions and the models - everything on this panel that is not ground');

    const section = content.sections.find(each => each.id === CONDITIONS_SECTION);
    assert.equal(section.kind, DOCK_CONDITIONS);
    assert.equal(section.heading, 'WORLD');
    assert.equal(section.rows.length, Object.keys(WORLD_CONDITION_RANGES).length + 0,
        'one row per switch and one per value');
    assert.deepEqual(section.rows.map(row => row.name), Object.keys(WORLD_CONDITION_RANGES));

    const gated = section.rows.find(row => row.name === 'weather');
    assert.equal(gated.live, false, 'a value the world is not setting is drawn disabled');
    const own = section.rows.find(row => row.name === 'setWeather');
    assert.equal(own.live, true, 'and its switch is always live');
});

test('the WORLD section says what it does, and reads the hour back as a clock', () => {
    const state = onCanvas();
    chooseBuildTool(state, FILES_TOOL);
    assert.match(dockContent(state).sections.find(each => each.id === CONDITIONS_SECTION).status.text,
        /outranks the pilot/);

    setWorldConditions(state, { ...worldConditionValues(state), setHour: true, hour: 6.5 });
    const status = dockContent(state).sections.find(each => each.id === CONDITIONS_SECTION).status.text;
    assert.match(status, /06:30/, 'a figure of 6.5 is not an hour anybody reads');
    assert.equal(conditionsStatus({ setHour: false }).includes(':'), false);
});

test('the canvas is drawn with the world\'s own sea, so the builder shows the sea the world will have', () => {
    const state = onCanvas('river-basin');
    const before = canvasElements(getEnvironment('river-basin'), state);
    const sea = before.find(row => row.type === 'water' && row.footprint == null);
    assert.ok(sea, 'the canvas this test uses has a sea');

    setWorldConditions(state, { ...worldConditionValues(state), setSeaLevel: true, seaLevel: 44 });
    const after = canvasElements(getEnvironment('river-basin'), state);
    assert.equal(after.find(row => row.type === 'water' && row.footprint == null).config.level, 44);

    // And a canvas with no sea is given one, so the builder draws the flood a
    // pilot has just asked for rather than nothing at all.
    const blank = onCanvas('blank-canvas');
    assert.equal(canvasElements(getEnvironment('blank-canvas'), blank)
        .some(row => row.type === 'water'), false, 'Blank Canvas has no water of its own');
    setWorldConditions(blank, { ...worldConditionValues(blank), setSeaLevel: true, seaLevel: 40 });
    assert.equal(canvasElements(getEnvironment('blank-canvas'), blank)
        .find(row => row.type === 'water')?.config.level, 40);
});

// --- The file and the schema ---------------------------------------------------

test('the file carries the conditions a world names, between its plane and its models', () => {
    assert.deepEqual(DOCUMENT_FIELDS.slice(-3), ['plane', 'conditions', 'assets']);
    assert.deepEqual(CONDITION_FIELDS, CONDITION_NAMES);

    const bare = environmentDocument({ environment: 'highlands', placements: [], world: [] });
    assert.ok(!('conditions' in bare), 'a world naming none writes no field, as it always did');

    const document = environmentDocument({
        environment: 'highlands', placements: [], world: [],
        conditions: { hour: 6.5, dayTurns: false, weather: 'stormy', fog: 1.5, seaLevel: 30 }
    });
    assert.deepEqual(document.conditions, { hour: 6.5, dayTurns: false, weather: 'stormy', fog: 1.5, seaLevel: 30 });

    const read = readEnvironmentDocument(environmentText(document));
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.deepEqual(read.world.conditions, document.conditions, 'and reads back exactly what was written');

    const old = readEnvironmentDocument(environmentText(bare));
    assert.equal(old.ok, true);
    assert.ok(!('conditions' in old.world), 'a file written before they existed brings none');
});

test('a file naming a condition it cannot take is refused whole, with the condition named', () => {
    const document = environmentDocument({ environment: 'highlands', placements: [], world: [] });

    const wrong = readEnvironmentDocument(environmentText({ ...document, conditions: { weather: 'drizzle' } }));
    assert.equal(wrong.ok, false);
    assert.ok(wrong.problems.some(problem => /conditions: no weather is called "drizzle"/.test(problem)), wrong.problems.join('; '));

    const extra = readEnvironmentDocument(environmentText({ ...document, conditions: { season: 'winter' } }));
    assert.equal(extra.ok, false);
    assert.ok(extra.problems.some(problem => /conditions: season is not a condition a world has/.test(problem)));

    const kind = readEnvironmentDocument(environmentText({ ...document, conditions: { hour: 'noon' } }));
    assert.equal(kind.ok, false);
    assert.ok(kind.problems.some(problem => /conditions: hour is not a number/.test(problem)));

    const turns = readEnvironmentDocument(environmentText({ ...document, conditions: { dayTurns: 'yes' } }));
    assert.equal(turns.ok, false);
    assert.ok(turns.problems.some(problem => /conditions: dayTurns is not true or false/.test(problem)));

    const list = readEnvironmentDocument(environmentText({ ...document, conditions: [1] }));
    assert.equal(list.ok, false);
    assert.ok(list.problems.some(problem => /conditions: not a set of conditions/.test(problem)));
});

test('a figure a file sets outside its bounds is clamped, as every range a file sets is', () => {
    const document = environmentDocument({ environment: 'highlands', placements: [], world: [] });
    const read = readEnvironmentDocument(environmentText({ ...document, conditions: { fog: 9, seaLevel: 9000 } }));
    assert.equal(read.ok, true, read.problems.join('; '));
    assert.deepEqual(read.world.conditions, { fog: FOG_RANGE.high, seaLevel: SEA_RANGE.high });
});

test('the schema names every condition, and nothing the file does not read', () => {
    assert.deepEqual(Object.keys(SCHEMA.properties), DOCUMENT_FIELDS);
    assert.deepEqual(Object.keys(SCHEMA.properties.conditions.properties), CONDITION_NAMES);
    assert.equal(SCHEMA.properties.conditions.additionalProperties, false);
    assert.deepEqual(SCHEMA.properties.conditions.properties.weather.enum, [...PRECIPITATION_IDS]);
    assert.deepEqual(
        [SCHEMA.properties.conditions.properties.fog.minimum, SCHEMA.properties.conditions.properties.fog.maximum],
        [FOG_RANGE.low, FOG_RANGE.high]);
    assert.deepEqual(
        [SCHEMA.properties.conditions.properties.seaLevel.minimum, SCHEMA.properties.conditions.properties.seaLevel.maximum],
        [SEA_RANGE.low, SEA_RANGE.high]);
    assert.deepEqual(
        [SCHEMA.properties.conditions.properties.hour.minimum, SCHEMA.properties.conditions.properties.hour.maximum],
        [0, DAY_HOURS]);
});

// --- Kept with the build, and flown --------------------------------------------

test('the editor keeps a world\'s conditions with its build and hands them back to a flight on it', () => {
    const state = createEditorState('highlands');
    assert.deepEqual(flownConditions(state, 'highlands'), {}, 'nothing kept names nothing');

    keepBuiltWorld(state, 'highlands', false, [], 'highlands', null, { conditions: { weather: 'stormy', hour: 6 } });
    assert.deepEqual(flownConditions(state, 'highlands'), { weather: 'stormy', hour: 6 });
    assert.deepEqual(builtWorld(state).conditions, { weather: 'stormy', hour: 6 },
        'and the builder goes back to the world with them on it');

    assert.deepEqual(flownConditions(state, 'river-basin'), {},
        'a condition set on one world says nothing about the next world chosen');

    releaseBuiltWorld(state);
    assert.deepEqual(flownConditions(state, 'highlands'), {});
});

test('a world whose only change is a condition is still a built world to go back to', () => {
    const state = createEditorState('highlands');
    keepBuiltWorld(state, 'highlands', false, [], 'highlands', null, { conditions: { fog: 2 } });
    assert.ok(builtWorld(state) != null,
        'nothing was placed, but the world is no longer the preset as it is');
    assert.deepEqual(editorPlacements(state).length > 0, true, 'and its ground is still the preset\'s');
});

test('a different preset chosen drops the conditions with the build, not just the build', () => {
    // The pair that disagreed: `setEditorWorld` cleared the placements, the
    // start point and the plane and left `state.conditions` standing, while
    // `releaseBuiltWorld` cleared all four. A storm kept with a build then
    // followed the pilot to a preset that never had one, `flownConditions`
    // asking only whether the settings' choice matches - and `builtWorld`
    // reported that preset as a build, a condition alone being enough to make
    // one.
    const state = createEditorState('highlands');
    keepBuiltWorld(state, 'highlands', false, [], 'highlands', null, {
        start: { at: [120, -80], heading: 95, heightFeet: 2600 },
        plane: 'biplane',
        conditions: { weather: 'stormy', fog: 1.5 }
    });
    assert.deepEqual(flownConditions(state, 'highlands'), { weather: 'stormy', fog: 1.5 });

    assert.equal(setEditorWorld(state, 'dune-sea'), true);
    assert.deepEqual(flownConditions(state, 'dune-sea'), {},
        'the storm went with the build it was kept on');
    assert.equal(builtWorld(state), null,
        'and the preset chosen is the preset, not a built world to go back to');
    assert.deepEqual(state.built, []);
    assert.equal(state.start, null);
    assert.equal(state.plane, null);
});

test('a strip turned on keeps the conditions, as it keeps everything else a build was kept with', () => {
    // The conditions go with the environment rather than with the strip, which
    // is the other half of the rule the item settled: the strip is laid after
    // what was built, so a start state changed in the settings is no reason to
    // lose a storm any more than it is to lose a built mountain.
    const state = createEditorState('highlands');
    keepBuiltWorld(state, 'highlands', false, [], 'highlands', null, { conditions: { weather: 'stormy', fog: 1.5 } });

    assert.equal(setEditorWorld(state, 'highlands', true), true, 'a strip turned on rebuilds the panel');
    assert.deepEqual(flownConditions(state, 'highlands'), { weather: 'stormy', fog: 1.5 },
        'and keeps the world its own conditions');
    assert.ok(builtWorld(state) != null, 'so it is still a built world to go back to');

    assert.equal(setEditorWorld(state, 'highlands', false), true);
    assert.deepEqual(flownConditions(state, 'highlands'), { weather: 'stormy', fog: 1.5 },
        'and turned off again too');
});

/** The editor's row for an element type, there being one of each on these worlds. */
const editorRow = (state, type) => state.elements.find(row => row.type === type);

test('a strip turned on keeps the world\'s own rows too, which are the fifth thing a build is kept with', () => {
    // What the strip turning over used to lose. `setEditorWorld` refilled the
    // rows from the preset on every call that was not its early return, so a
    // build kept on a stepped mountain row went back to the preset's range at
    // one press of the `RUNWAY` box, while its placements, its start point, its
    // plane and its conditions all stood - which left the built mountain
    // standing on ground a third lower than the ground it was built on.
    const state = createEditorState('highlands');
    const world = canvasWorld(state, 'highlands');
    world.find(row => row.type === 'mountain').config.height = [500, 900];

    keepBuiltWorld(state, 'highlands', false, [], 'highlands', world, { conditions: { weather: 'stormy' } });
    assert.deepEqual(editorRow(state, 'mountain').config.height, [500, 900], 'kept as the canvas left them');

    assert.equal(setEditorWorld(state, 'highlands', true), true, 'a strip turned on rebuilds the panel');
    assert.deepEqual(editorRow(state, 'mountain').config.height, [500, 900],
        'and the world that was built on is the world still being held');
    assert.deepEqual(flownConditions(state, 'highlands'), { weather: 'stormy' }, 'beside the other four');

    assert.equal(setEditorWorld(state, 'highlands', false), true);
    assert.deepEqual(editorRow(state, 'mountain').config.height, [500, 900], 'and turned off again too');

    assert.equal(setEditorWorld(state, 'dune-sea'), true);
    assert.deepEqual(editorRow(state, 'mountain').config.height,
        editorRow(createEditorState('dune-sea'), 'mountain').config.height,
        'while another world chosen is that preset\'s rows afresh, as it always was');
});

test('the strip\'s own row is what the box lays and takes away, so keeping the rows keeps no strip', () => {
    const state = createEditorState('highlands');
    assert.equal(editorRow(state, 'runway'), undefined, 'a world opens without one');

    assert.equal(setEditorWorld(state, 'highlands', true), true);
    assert.ok(editorRow(state, 'runway') != null, 'the box lays one');
    assert.equal(editorPlacements(state).filter(row => row.type === 'runway').length, 1,
        'last of the placements the ground is generated from, as the pipeline cuts it');
    assert.equal(editorPlacements(state).at(-1).type, 'runway');

    assert.equal(setEditorWorld(state, 'highlands', false), true);
    assert.equal(editorRow(state, 'runway'), undefined, 'and takes it away again');
    assert.equal(editorPlacements(state).filter(row => row.type === 'runway').length, 0);
});

test('the ground a flight is drawn from after the box turns over is the ground that was built on', () => {
    // `editorPlacements` is what the ground is generated from, so reading it
    // after the toggle pins the ground rather than the rows alone.
    const state = createEditorState('highlands');
    const world = canvasWorld(state, 'highlands');
    world.find(row => row.type === 'mountain').config.height = [500, 900];
    keepBuiltWorld(state, 'highlands', false, [], 'highlands', world);

    const before = editorPlacements(state).find(placement => placement.type === 'mountain');
    assert.equal(setEditorWorld(state, 'highlands', true), true);
    const after = editorPlacements(state).find(placement => placement.type === 'mountain');
    assert.deepEqual(after.config.height, [500, 900], 'the stepped range rather than the preset\'s');
    assert.deepEqual(after.config, before.config, 'and every other range of it as it stood');
});

// --- The rows the world outranks -----------------------------------------------

/** The two conditions the panel has rows for, as a world naming both names them. */
const STORMY_WORLD = Object.freeze({ fog: 1.5, weather: 'stormy' });

/** The entry a row id is drawn as. */
const optionRow = (state, id) =>
    state.entries.find(entry => entry.kind === OPTION_ENTRY && entry.id === id);

test('a row the world is setting is drawn locked, under a note saying the world set it', () => {
    const state = createSettingsState(null);
    assert.equal(worldFieldHeld(state, FOG_OPTION), false);

    assert.equal(holdWorldFields(state, STORMY_WORLD), true);
    assert.equal(worldFieldHeld(state, FOG_OPTION), true);
    assert.equal(optionHeld(state, FOG_OPTION), true);
    assert.equal(startFieldHeld(state, FOG_OPTION), false, 'held by the world, not by a start point');

    const fog = optionRow(state, FOG_OPTION);
    assert.equal(fog.locked, true);
    assert.equal(fog.note, WORLD_CONDITION_NOTE);

    assert.equal(holdWorldFields(state, STORMY_WORLD), false, 'holding the same rows at the same values is no change');
    assert.equal(holdWorldFields(state, {}), true);
    assert.equal(optionRow(state, FOG_OPTION).locked, false);
    assert.notEqual(optionRow(state, FOG_OPTION).note, WORLD_CONDITION_NOTE,
        'and let go, the row is its own description again');
});

test('a held row cannot be stepped, so the world has the last word while it is flown', () => {
    const state = createSettingsState(null);
    const was = currentOption(state, FOG_OPTION);
    holdWorldFields(state, { fog: 1.5 });

    assert.equal(adjustSetting(state, FOG_OPTION, 1), null, 'a press at it moves nothing');
    assert.equal(currentOption(state, FOG_OPTION), was);

    holdWorldFields(state, {});
    assert.notEqual(adjustSetting(state, FOG_OPTION, 1), null, 'and let go, it steps again');
});

test('a condition with no row on the panel holds nothing, there being nothing there to outrank', () => {
    const state = createSettingsState(null);
    assert.equal(holdWorldFields(state, { hour: 6.5, seaLevel: 40, dayTurns: false }), false,
        'none of the three is an option the panel offers');
    assert.deepEqual(state.heldWorld, []);
    assert.deepEqual(state.heldWorldAt, {});
    assert.ok(settingsEntries().every(entry => entry.id !== 'hour'));
    syncSettingsEntries(state);
});

// --- What a held row says ------------------------------------------------------

/**
 * The start point the UI/UX check flew, the ground under it, and the altitude
 * above sea level its flight opened at. The point stands 2,600 ft above ground
 * that is 131 ft up, so the flight opens at 2,731 - the three figures the two
 * readings of `START ALTITUDE` are told apart by, and the three the changelog
 * and `docs/controls/settings.html` carry for the same flight.
 */
const CHECK_POINT         = Object.freeze({ at: [180, -240], heading: 95, heightFeet: 2600 });
const CHECK_GROUND        = feetToAltitude(131);
const CHECK_ALTITUDE_FEET = 2731;

test('a held row reads what the world is holding it at, not what the pilot last left it on', () => {
    const state = createSettingsState(null);
    assert.equal(currentOption(state, FOG_OPTION), 1, 'the pilot is on NORMAL');
    assert.equal(currentOption(state, WEATHER_OPTION), 'clear', 'and on CLEAR');
    assert.equal(optionRow(state, FOG_OPTION).valueLabel, 'NORMAL');
    assert.equal(optionRow(state, WEATHER_OPTION).valueLabel, 'CLEAR');

    holdWorldFields(state, STORMY_WORLD);
    assert.equal(optionRow(state, FOG_OPTION).value, 1.5);
    assert.equal(optionRow(state, FOG_OPTION).valueLabel, 'HEAVY',
        'the world\'s own fog, which the row already has a label for');
    assert.equal(optionRow(state, WEATHER_OPTION).value, 'stormy');
    assert.equal(optionRow(state, WEATHER_OPTION).valueLabel, 'STORMY');
    assert.match(optionRow(state, FOG_OPTION).text, /HEAVY/,
        'and what the row says is drawn from it');

    // The pilot's own settings are untouched underneath, which is what they
    // get back on leaving the world - `applyWorldConditions` reads them as its
    // fallback, so a hold that wrote over them would lose the setting.
    assert.equal(state.values.fog, 1, 'the pilot\'s own fog is where it was');
    assert.equal(state.values.weather, 'clear');
    assert.equal(currentOption(state, FOG_OPTION), 1);
    assert.equal(currentOption(state, WEATHER_OPTION), 'clear');

    holdWorldFields(state, {});
    assert.equal(optionRow(state, FOG_OPTION).valueLabel, 'NORMAL', 'and let go, the row is the pilot\'s own again');
    assert.equal(optionRow(state, WEATHER_OPTION).valueLabel, 'CLEAR');
});

test('a world holding a row at a figure the row does not offer says the figure rather than nothing', () => {
    // A file's fog is any number from 0.25 to 2, where FOG DENSITY offers five
    // of them, so a world built with the dock's own slider can hold the row at
    // a value it has no label for.
    const state = createSettingsState(null);
    holdWorldFields(state, { fog: 1.33 });
    assert.equal(optionRow(state, FOG_OPTION).value, 1.33);
    assert.equal(optionRow(state, FOG_OPTION).valueLabel, '1.33',
        'a held row drawn blank reads as a row with nothing in it');
});

test('a world moving a condition moves the row it holds, so the panel keeps up with it', () => {
    const state = createSettingsState(null);
    assert.equal(holdWorldFields(state, { fog: 1.5 }), true);
    assert.equal(optionRow(state, FOG_OPTION).valueLabel, 'HEAVY');

    assert.equal(holdWorldFields(state, { fog: 2 }), true, 'the same row held at a new value is a change');
    assert.deepEqual(state.heldWorld, [FOG_OPTION], 'and the same row is still the held one');
    assert.equal(optionRow(state, FOG_OPTION).valueLabel, 'THICK');
});

test('a list of ids names no values, so it holds nothing', () => {
    // The holder says what it is holding each row at, because that is what the
    // row is drawn reading. A caller that names only the rows is naming half
    // of it, and half of it was the defect.
    const state = createSettingsState(null);
    assert.equal(holdWorldFields(state, [FOG_OPTION, WEATHER_OPTION]), false);
    assert.deepEqual(state.heldWorld, []);
    assert.equal(optionRow(state, FOG_OPTION).locked, false);
});

test('a start point\'s heading and the altitude its flight opens at are what its two held rows read', () => {
    const state = createSettingsState(null);
    assert.equal(optionRow(state, 'headingDegrees').valueLabel, '000 DEG', 'the pilot\'s own');

    // The start point the UI/UX check flew: turned to 95 degrees and standing
    // 2600 ft above the ground, over ground 131 ft up, so the flight opened at
    // 2731 ft above the sea. The panel read 000 DEG and 1390 FT before the
    // rows were held at all, and 2600 FT once they were - a figure measured
    // from the ground on a row that says it means the height above the sea.
    holdStartFields(state, CHECK_POINT, CHECK_ALTITUDE_FEET);
    assert.equal(optionRow(state, 'headingDegrees').value, 95);
    assert.equal(optionRow(state, 'headingDegrees').valueLabel, '095 DEG');
    assert.equal(optionRow(state, 'altitudeFeet').value, 2731);
    assert.equal(optionRow(state, 'altitudeFeet').valueLabel, '2731 FT',
        'the altitude the flight opens at, not the 2600 ft the point stands above the ground');
    assert.equal(state.values.headingDegrees, 0, 'the pilot\'s own heading is where it was');
    assert.equal(state.values.altitudeFeet, 1390);

    holdStartFields(state, null);
    assert.equal(optionRow(state, 'headingDegrees').valueLabel, '000 DEG', 'and let go, both rows are the pilot\'s');
    assert.equal(optionRow(state, 'altitudeFeet').valueLabel, '1390 FT');
});

test('what START ALTITUDE is held at is the altitude the flight it describes opens at', () => {
    // The two readings that disagreed, asked of the two functions that answer
    // them: the row says the height above sea level the flight opens at, and
    // `startAtPoint` is what opens it. `startAltitudeFeet` is the one reading
    // both now come from, which is what keeps them from drifting apart again.
    const state = createSettingsState(null);
    const ground  = (x, z) => (x === CHECK_POINT.at[0] && z === CHECK_POINT.at[1] ? CHECK_GROUND : 0);
    const opened  = startAtPoint({ altitude: 0, grounded: false }, CHECK_POINT, ground);

    assert.equal(startAltitudeFeet(CHECK_POINT, ground), altitudeToFeet(opened.altitude),
        'the row\'s figure and the flight\'s altitude are one reading in two units');
    assert.equal(Math.round(startAltitudeFeet(CHECK_POINT, ground)), CHECK_ALTITUDE_FEET);
    assert.equal(startAltitudeFeet(CHECK_POINT), CHECK_POINT.heightFeet,
        'and over ground at sea level the two heights are the same figure');

    // The same non-points `holdStartFields` refuses, since the page hands both
    // of them whatever `flownStartPoint` answered: null rather than a NaN that
    // would hold the row at nothing, or a throw on reading `at` off a boolean.
    for (const not of [null, undefined, true, {}, { at: [0, 0] }, { at: 'here', heightFeet: 900 }]) {
        assert.equal(startAltitudeFeet(not, ground), null, 'no point, nothing for the row to say');
    }

    holdStartFields(state, CHECK_POINT, startAltitudeFeet(CHECK_POINT, ground));
    assert.equal(optionRow(state, 'altitudeFeet').value, Math.round(altitudeToFeet(opened.altitude)));
});

test('a start point with no altitude worked out for it holds nothing, rather than holding the row low', () => {
    // The altitude is the caller's to work out, the ground under the point
    // being the one figure a pure module cannot ask for. Without it the row
    // goes unheld - visibly the pilot's, and steppable - rather than being
    // held at the point's own height above the ground, which is the figure
    // this item was queued for.
    const state = createSettingsState(null);
    for (const missing of [undefined, null, 'high', NaN, Infinity]) {
        assert.equal(holdStartFields(state, CHECK_POINT, missing), false, 'nothing to hold the altitude row at');
        assert.deepEqual(state.held, []);
    }
    assert.equal(optionRow(state, 'altitudeFeet').locked, false);
    assert.notEqual(adjustSetting(state, 'altitudeFeet', 1), null);
});

test('the altitude a row is held at is rounded to whole feet', () => {
    // A height set in metres is kept in fractional feet underneath, the ground
    // is any height at all, and START ALTITUDE is a row of whole feet.
    const state = createSettingsState(null);
    holdStartFields(state, { at: [0, 0], heading: 0, heightFeet: 1000 }, 2732.48);
    assert.equal(optionRow(state, 'altitudeFeet').value, 2732);
    assert.equal(optionRow(state, 'altitudeFeet').valueLabel, '2732 FT');
});

test('a held row outside the range its own row offers still says what holds it', () => {
    // A start point stands up to 10000 ft above the ground, over ground of its
    // own, where START ALTITUDE stops at 8000; and a start point points at any
    // whole degree where START HEADING steps in fives. A held row reports, it
    // does not offer.
    const state = createSettingsState(null);
    holdStartFields(state, { at: [0, 0], heading: 97, heightFeet: 10000 }, 12600);
    assert.equal(optionRow(state, 'headingDegrees').valueLabel, '097 DEG');
    assert.equal(optionRow(state, 'altitudeFeet').valueLabel, '12600 FT');
});

test('both holders at once hold four rows, each reading its own holder, the pilot keeping all four', () => {
    // The panel the UI/UX check read in Chromium: a Blank Canvas naming stormy
    // weather and fog 1.5, flown with a start point turned to 95 degrees at
    // 2600 ft above ground that stands 131 ft up, so the flight opens at 2731.
    // All four rows read the pilot's own figures before this - NORMAL, CLEAR,
    // 000 DEG and 1390 FT - while the storm was being flown. Two holders at
    // once is the one state a row can be read off the wrong one, which is why
    // the four are asked together rather than a pair at a time.
    const state = createSettingsState(null);
    const pilotFour = () => ({
        fog: state.values[FOG_OPTION], weather: state.values[WEATHER_OPTION],
        headingDegrees: state.values.headingDegrees, altitudeFeet: state.values.altitudeFeet
    });
    const pilot = pilotFour();

    holdWorldFields(state, STORMY_WORLD);
    holdStartFields(state, CHECK_POINT, CHECK_ALTITUDE_FEET);

    const reads = [
        [FOG_OPTION,       'HEAVY',    WORLD_CONDITION_NOTE],
        [WEATHER_OPTION,   'STORMY',   WORLD_CONDITION_NOTE],
        ['headingDegrees', '095 DEG',  HELD_START_NOTE],
        ['altitudeFeet',   '2731 FT',  HELD_START_NOTE]
    ];
    for (const [id, label, note] of reads) {
        assert.equal(optionRow(state, id).locked, true, `${id} is drawn held`);
        assert.equal(optionRow(state, id).valueLabel, label, `${id} reads what is holding it`);
        assert.equal(optionRow(state, id).note, note, `${id} says which of the two holds it`);
        assert.equal(adjustSetting(state, id, 1), null, `${id} is refused a step`);
        assert.equal(beginTypedSetting(state, id, 'Digit7'), null, `${id} is refused a typed figure`);
        assert.equal(optionRow(state, id).valueLabel, label, `${id} is where it was after both presses`);
    }

    assert.deepEqual(pilotFour(), pilot,
        'the pilot\'s own four are untouched underneath, which is what they get back on leaving the world');

    // A row neither holder names is the pilot's own, stepping and all.
    assert.equal(optionRow(state, ORBIT_RATE_OPTION).locked, false);
    assert.notEqual(adjustSetting(state, ORBIT_RATE_OPTION, 1), null, 'the rows beside them still step');

    // Let go one holder at a time: each takes back its own two rows and leaves
    // the other's alone, which a single shared map of figures could not do.
    holdWorldFields(state, {});
    assert.equal(optionRow(state, FOG_OPTION).valueLabel, 'NORMAL');
    assert.equal(optionRow(state, WEATHER_OPTION).valueLabel, 'CLEAR');
    assert.equal(optionRow(state, 'headingDegrees').valueLabel, '095 DEG',
        'and the start point is still holding its own two');

    holdStartFields(state, null);
    assert.equal(optionRow(state, 'headingDegrees').valueLabel, '000 DEG');
    assert.equal(optionRow(state, 'altitudeFeet').valueLabel, '1390 FT');
});
