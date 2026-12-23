import test from 'node:test';
import assert from 'node:assert/strict';
import {
    BUILD_TOOLS, BUILD_TOOL_IDS, BUILT_TOOLS, SELECT_TOOL, ACCEPT_TOOL, FILES_TOOL, PLANE_TOOL, CITY_TOOL,
    isBuildTool, isBuiltTool, isChoosableTool, paletteTools, isPaletteBar, toolMark,
    toolModes, toolDoes, insertsTemplate, placesStartPoint, choosesPlane,
    buildTool, dropsAtClick, derivedValues, droppedPlacement, toolPlacement,
    SCULPT_TOOL, isSculptTool, isStrokeTool, toolBrush, strokeStamp,
    STROKE_SAMPLE_PIXELS, strokeStep, gathersStroke, gathersRelease
} from '../js/build-tools.js';
import { modeType } from '../js/mode-types.js';
import { SCULPT_TOOL_IDS, SCULPT_TYPE, SCULPT_BRUSH, GROUND_STEP } from '../js/environment/sculpt.js';
import { getElement } from '../js/environment/elements.js';

/**
 * The tour's twelve, in the order it walks them and the palette stacks them,
 * with the palette's later art's three - Insert City beside Extrude, Insert
 * Plane beside the way out, and the SAVE / LOAD bar across the foot - and
 * Sculpt, which the art draws no tile for at all and which therefore takes the
 * place that reads: beside Extrude, the other tool that changes the ground's
 * shape rather than what is laid on it.
 */
test('the tools are the tour\'s twelve, the later art\'s three and Sculpt, in the palette\'s order', () => {
    assert.deepEqual(BUILD_TOOL_IDS, [
        'select', 'lasso', 'mountain', 'grass', 'sand', 'water',
        'snow', 'runway', 'paint', 'erase', 'extrude', 'sculpt', 'city', 'plane', 'accept', 'files'
    ]);
    assert.equal(BUILD_TOOL_IDS[0], SELECT_TOOL, 'Select is the first');
    assert.equal(BUILD_TOOLS.filter(tool => !tool.bar).at(-1).id, ACCEPT_TOOL, 'the way out is the last tile');
    assert.deepEqual(BUILD_TOOLS.filter(tool => tool.bar).map(tool => tool.id), [FILES_TOOL], 'and the one bar is after it');
});

test('the bar has no mark - it is its words - and every tile has one', () => {
    assert.equal(isPaletteBar(FILES_TOOL), true);
    assert.equal(toolMark(FILES_TOOL), null);
    for (const tool of BUILD_TOOLS.filter(each => !each.bar)) {
        assert.equal(isPaletteBar(tool.id), false);
        assert.equal(toolMark(tool.id), `assets/builder/${tool.id}.svg`);
    }
    assert.equal(isPaletteBar('hammer'), false);
});

test('a built bar is drawn after the way out, and never before it', () => {
    assert.deepEqual(paletteTools([FILES_TOOL, ACCEPT_TOOL, 'plane', SELECT_TOOL]).map(tool => tool.id),
        [SELECT_TOOL, 'plane', ACCEPT_TOOL, FILES_TOOL]);
});

// --- Mode types ----------------------------------------------------------------------

/**
 * What a section that inserts, loads or saves does is declared on it, and read
 * back from the declaration: Insert Runway's click is the one that places a
 * template because it is `Insert asset<runway>`, not because of a flag.
 */
test('every tool that inserts, loads or saves declares what each of its sections does', () => {
    const written = Object.fromEntries(BUILD_TOOLS.filter(tool => tool.modes).map(tool => [tool.id, tool.modes.map(modeType)]));
    assert.deepEqual(written, {
        runway: ['Insert asset<runway>'],
        // One a nested tool, read off the group's own list rather than
        // restated: a sculpt tool declared there is a mode type here.
        sculpt: SCULPT_TOOL_IDS.map(id => `Sculpt terrain<${id}>`),
        city:   ['Insert asset<city>'],
        plane:  ['Insert asset<flight:plane>', 'Insert config<flight:start-point>'],
        files:  ['Save data<file>', 'Load data<file>', 'Load data<asset>']
    });
    assert.equal(written.sculpt[0], 'Sculpt terrain<raise>', 'and Raise and lower is the first of them');
    for (const tool of BUILD_TOOLS) {
        for (const type of toolModes(tool.id)) assert.ok(Object.isFrozen(type), `${tool.id}: ${modeType(type)} cannot be rewritten`);
        assert.ok(!('inserts' in tool), `${tool.id}: no flag beside the declaration`);
    }
    assert.deepEqual(toolModes('mountain'), [], 'a tool that builds declares none');
    assert.deepEqual(toolModes('hammer'), []);
});

test('Insert Runway places a template because of what it is declared to do', () => {
    assert.deepEqual(BUILD_TOOLS.filter(tool => insertsTemplate(tool.id)).map(tool => tool.id), ['runway']);
    assert.equal(toolDoes('runway', 'insert', 'asset', 'runway'), true);
    assert.equal(toolDoes('runway', 'insert', 'asset'), true, 'an asset of any subject');
    assert.equal(toolDoes('city', 'insert', 'asset', 'runway'), false, 'an asset of another subject is not a runway');
    assert.equal(toolDoes('plane', 'insert', 'config', 'flight:start-point'), true);
    assert.equal(toolDoes('files', 'load', 'data', 'asset'), true);
    assert.equal(toolDoes('files', 'insert', 'asset'), false);
});

test('every tool carries a name for its tile and a line for the pointer', () => {
    for (const tool of BUILD_TOOLS) {
        assert.ok(typeof tool.label === 'string' && tool.label.length > 0, `${tool.id} has a name`);
        assert.equal(tool.label, tool.label.toUpperCase(), `${tool.id} is named the way the panels are`);
        assert.ok(typeof tool.hint === 'string' && tool.hint.length > 0, `${tool.id} has a hint`);
    }
});

// A tile that does nothing is a row that does nothing with a picture on it.
test('the palette draws only the tools that work', () => {
    assert.deepEqual(paletteTools().map(tool => tool.id), BUILT_TOOLS);
    for (const tool of paletteTools()) assert.ok(isBuiltTool(tool.id));
});

test('today the palette is the tour\'s twelve, Sculpt, Insert City, Insert Plane and SAVE / LOAD - every tool declared, built', () => {
    assert.deepEqual(BUILT_TOOLS, [SELECT_TOOL, 'lasso', 'mountain', 'grass', 'sand', 'water', 'snow', 'runway', 'paint', 'erase', 'extrude', SCULPT_TOOL, CITY_TOOL, PLANE_TOOL, ACCEPT_TOOL, FILES_TOOL]);
    assert.deepEqual(BUILD_TOOL_IDS.filter(id => !BUILT_TOOLS.includes(id)), [], 'nothing declared and left undrawn');
    assert.equal(isChoosableTool(CITY_TOOL), true, 'and Insert City is a tool a canvas can be worked with: its panel is the catalogue');
    assert.equal(isChoosableTool(PLANE_TOOL), true, 'and Insert Plane is a tool a canvas can be worked with: its panel is the plane and the start point');
    assert.equal(isChoosableTool(FILES_TOOL), true, 'and SAVE / LOAD is a tool a canvas can be worked with: its panel is the files');
    assert.equal(isChoosableTool('mountain'), true, 'Mountain is a mode a canvas can be worked with');
    assert.equal(isChoosableTool('lasso'), true, 'and so is the lasso, which draws the selection');
    assert.equal(isChoosableTool('water'), true, 'and the cover tool, pointed at any of its four');
    assert.equal(isChoosableTool('runway'), true, 'and Insert Runway, which places a template');
    assert.equal(isChoosableTool('paint'), true, 'and Free Paint, which lays a colour');
    assert.equal(isChoosableTool('erase'), true, 'and Erase, which takes elements away');
    assert.equal(isChoosableTool('extrude'), true, 'and Extrude, which lifts a region');
});

// --- Mountain drops at a click --------------------------------------------------

test('Mountain is the one tool that drops at a click, and its click settles the count', () => {
    assert.deepEqual(BUILD_TOOLS.filter(tool => dropsAtClick(tool.id)).map(tool => tool.id), ['mountain']);
    assert.deepEqual(derivedValues(buildTool('mountain')), { count: 1 });
    assert.ok(Object.isFrozen(buildTool('mountain').derived), 'the declaration cannot be rewritten');
    assert.deepEqual(derivedValues(buildTool(SELECT_TOOL)), {}, 'a tool with no gesture of its own settles nothing');
    assert.ok('count' in getElement('mountain').ranges, 'and what it settles is a range the element declares');
    assert.equal(buildTool('hammer'), null);
});

test('a dropped mountain is the panel\'s values, then the click\'s, then the point', () => {
    const mountain = buildTool('mountain');
    assert.deepEqual(droppedPlacement(mountain, { count: 12, height: [400, 600] }, { x: -301.6, y: 55, z: 7.5 }), {
        type: 'mountain',
        config: { count: 1, height: [400, 600], at: [-302, 8] }
    }, 'a count carried in from a panel is overruled by the click, which drops one');
    assert.deepEqual(droppedPlacement(mountain, null, { x: 0.2, z: -0.4 }).config.at, [0, 0]);
    assert.ok(Object.is(droppedPlacement(mountain, {}, { x: -0.4, z: 0 }).config.at[0], 0), 'and never -0');
});

test('nothing is dropped off the ground, or by a tool that does not drop', () => {
    const mountain = buildTool('mountain');
    for (const point of [null, {}, { x: 1 }, { x: NaN, z: 1 }, { x: 1, z: -Infinity }]) {
        assert.equal(droppedPlacement(mountain, {}, point), null, JSON.stringify(point));
    }
    assert.equal(droppedPlacement(buildTool(SELECT_TOOL), {}, { x: 0, z: 0 }), null);
    assert.equal(droppedPlacement(null, {}, { x: 0, z: 0 }), null);
    assert.deepEqual(toolPlacement(mountain, { at: [1, 2] }).config, { at: [1, 2] },
        'the point goes to the configuration, not to a footprint');
});

// --- What a drag comes to -------------------------------------------------------

/**
 * A drag straight across the screen: `count` moves of `pixels` each, the press
 * at the origin.
 */
const dragOf = (pixels, count) => Array.from({ length: count + 1 }, (_, at) => ({ x: at * pixels, y: 0 }));

/**
 * What a run of pointer positions comes to by the rule the canvas gathers at:
 * the press, a reading each time the pointer has travelled a whole `step` from
 * the last one, and the release. The indices taken, with `'end'` for the
 * release - so a path that stops short of where the drag was let go reads as the
 * missing `'end'`, which is the whole of what this is for.
 */
function gatheredFrom(moves, step, release) {
    const taken = [0];
    let last = moves[0];
    for (let at = 1; at < moves.length; at += 1) {
        if (!gathersStroke(last, moves[at], step)) continue;
        taken.push(at);
        last = moves[at];
    }
    if (gathersRelease(last, release)) taken.push('end');
    return taken;
}

/**
 * The step is the rule for the readings along a drag and was the rule for its
 * end as well, so whatever the pointer travelled after its last reading was
 * thrown away. That was bounded at six pixels while every stroke was gathered
 * at the flat step, and is bounded by nothing now a sculpt brush is walked at
 * its own `SPACING`, which is a distance on the **ground**: at the top of both
 * rows the step is a whole brush radius, so a 340 pixel Smudge drag stopped 929
 * world units short and a drag shorter than one step gathered its press and
 * nothing else - no drag at all, by `smudgeGround`, and ground left untouched.
 *
 * The rule lives here rather than in `FlightSimulator` because this is the
 * second time it has had to be read off `js/main.js` as text for want of
 * anywhere else to read it.
 */
test('a stroke gathers a reading every step pixels, and always one where it was let go', () => {
    // Every second move of four pixels clears a step of six; the release clears
    // nothing, and is gathered all the same.
    assert.deepEqual(gatheredFrom(dragOf(4, 5), STROKE_SAMPLE_PIXELS, { x: 20, y: 0 }), [0, 2, 4, 'end']);

    // A 340 pixel drag at a step of 150 clears it twice and is let go of 40
    // pixels past the second, which is the tail that was being dropped.
    assert.deepEqual(gatheredFrom(dragOf(10, 34), 150, { x: 340, y: 0 }), [0, 15, 30, 'end']);

    // And the reading that was missing altogether: a drag shorter than one step
    // never clears it, so the path was the press on its own.
    assert.deepEqual(gatheredFrom(dragOf(10, 12), 150, { x: 120, y: 0 }), [0, 'end']);

    // Diagonally too - the travel is the distance, not either axis.
    assert.equal(gathersStroke({ x: 0, y: 0 }, { x: 3, y: 4 }, 5), true);
    assert.equal(gathersStroke({ x: 0, y: 0 }, { x: 3, y: 3 }, 5), false);
});

test('a release on a reading, and a press that never dragged, gain no second point', () => {
    // Let go of exactly on a reading: that point is already in the path.
    assert.deepEqual(gatheredFrom(dragOf(6, 2), STROKE_SAMPLE_PIXELS, { x: 12, y: 0 }), [0, 1, 2]);

    // A press that never moved is one point, which Smudge reads as no drag and
    // the cover tools lay as a single stamp. The same point written twice is
    // neither of those things.
    assert.deepEqual(gatheredFrom([{ x: 40, y: 90 }], STROKE_SAMPLE_PIXELS, { x: 40, y: 90 }), [0]);
    assert.equal(gathersRelease({ x: 0, y: 0 }, { x: 0.5, y: 0 }), false,
        'and half a pixel from the last reading is the same place on the screen');
    assert.equal(gathersRelease({ x: 0, y: 0 }, { x: 1, y: 0 }), true, 'where a whole pixel is another one');
});

test('the release is gathered at its own distance, which no step widens or narrows', () => {
    for (const step of [1, STROKE_SAMPLE_PIXELS, 150, 333.7]) {
        assert.equal(gathersStroke({ x: 0, y: 0 }, { x: 40, y: 0 }, step), step <= 40,
            `a step of ${step} against 40 pixels travelled`);
    }
    assert.equal(gathersRelease({ x: 0, y: 0 }, { x: 40, y: 0 }), true,
        'while the release reads the same 40 pixels whatever the step was');

    // Where the step comes from, and that it carries no ceiling: a 4000 unit
    // brush at `SPACING` 100% is walked 160 pixels at a time where a pixel is
    // 25 world units, and further the closer the canvas is zoomed in.
    assert.equal(strokeStep(buildTool(SCULPT_TOOL), { radius: 4000, spacing: 1 }, 25), 160);
    assert.equal(strokeStep(buildTool(SCULPT_TOOL), { radius: 4000, spacing: 1 }, 3), 4000 / 3);
    assert.equal(strokeStep(buildTool('grass'), { size: 25 }, 25), STROKE_SAMPLE_PIXELS,
        'while a tool with no spacing row keeps the flat step, and the same release');
});

/**
 * Whatever is added between them, a tool lands in the place the twelve give
 * it, and the way out stays at the foot of the column.
 */
test('a tool added to the built list lands in its place, and accept stays last', () => {
    const built = ['accept', 'snow', 'select', 'mountain'];
    assert.deepEqual(paletteTools(built).map(tool => tool.id),
        ['select', 'mountain', 'snow', 'accept']);
});

test('a name the twelve do not hold is not a tool, built or otherwise', () => {
    assert.equal(isBuildTool('hammer'), false);
    assert.equal(isBuiltTool('hammer', ['hammer']), false,
        'listing it as built does not make it one of the twelve');
    assert.deepEqual(paletteTools(['hammer']), []);
});

test('the way out is drawn but is never the tool a canvas is worked with', () => {
    assert.equal(isBuiltTool(ACCEPT_TOOL), true);
    assert.equal(isChoosableTool(ACCEPT_TOOL), false);
    assert.equal(isChoosableTool(SELECT_TOOL), true);
    assert.equal(isChoosableTool('hammer'), false, 'and a name that is no tool cannot be chosen either');
});

test('the declarations cannot be rewritten by whoever reads them', () => {
    assert.ok(Object.isFrozen(BUILD_TOOLS));
    assert.ok(BUILD_TOOLS.every(tool => Object.isFrozen(tool)));
    assert.ok(Object.isFrozen(BUILT_TOOLS));
});
