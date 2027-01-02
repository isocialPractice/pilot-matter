import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TITLE_NAME, START_HINT } from '../js/title-screen.js';
import { HELP_HINT } from '../js/controls-help.js';
import { FACE_RADIUS } from '../js/attitude.js';
import {
    SETTINGS_TITLE, SETTINGS_HEADING, SETTINGS_START_HEADING, SETTINGS_OPTIONS_HEADING
} from '../js/settings.js';
import { PHOTO_KEY } from '../js/photo.js';
import { MINIMAP_SIZE } from '../js/minimap.js';
import { LOADING_STEPS, LOADING_FADE_MS } from '../js/loading.js';
import { MUTE_KEY } from '../js/audio.js';
import { SETTINGS_OPEN_KEYS } from '../js/settings.js';
import {
    createSettingsState, syncSettingsEntries, holdStartFields, holdWorldFields,
    FOG_OPTION, WEATHER_OPTION, START_GROUP, OPTION_GROUP
} from '../js/settings.js';
import {
    createBuilderSettingsState, syncBuilderSettingsEntries,
    AUTO_ACCEPT_ALL_OPTION, AUTO_ACCEPT_GROUP
} from '../js/builder-settings.js';
import { START_TAKEOFF } from '../js/config.js';
import { EDITOR_TITLE, EDITOR_HEADING } from '../js/element-editor.js';
import { BUILDER_OPEN_KEYS, BUILDER_LABEL } from '../js/build-mode.js';
import { START_MENU_ENTRIES, PAUSE_MENU_ENTRIES } from '../js/menu.js';
import { PICKER_TITLE, PICKER_HEADING, pickerCards } from '../js/build-picker.js';
import {
    CONTROL_SETTINGS_TITLE, CONTROL_AXES_HEADING, CONTROL_TILT_HEADING,
    CONTROL_ATTITUDE_HEADING, CONTROL_LEVEL_OFF_HEADING, CONTROL_KEYS_HEADING,
    CONTROL_REFERENCE_HEADING, CONTROL_REFERENCE_LABEL,
    AXIS_GROUP, TILT_GROUP, ATTITUDE_GROUP, LEVEL_OFF_GROUP, BINDING_GROUP,
    REFERENCE_GROUP, controlSettingsEntries
} from '../js/control-settings.js';
import { SPEED_UNITS, ALTITUDE_UNITS } from '../js/units.js';
import { TOUCH_PADS, TOUCH_CELLS, TOUCH_LEFT, TOUCH_RIGHT } from '../js/touch-controls.js';
import {
    GAME_MODES, GATE_ARROWS, missNotice, runStatus, runObjective,
    createRunState, startRun, currentStage, stageProgress, recordGate,
    recordLanding, advanceStage, searchBriefing,
    nextStrip, LOOP_OBJECTIVE, CARGO_OBJECTIVE, SEARCH_OBJECTIVE,
    PATTERN_OBJECTIVE, CORRIDOR_OBJECTIVE, SURVEY_OBJECTIVE,
    stagePattern, stageLandmarks, stageReaches, stageSections,
    recordPatternLeg, recordSection, recordPhoto,
    runBrief, faultNotice, shotNotice, legNotice, circuitNotice
} from '../js/game-modes.js';
import { completeLeg, createPatternState, patternScore, FINAL_LEG } from '../js/pattern.js';
import { missedBy } from '../js/corridor.js';
import { shotFault, shotFor } from '../js/survey.js';
import { bearingToDirection } from '../js/units.js';
import { runwayDirection, ELEMENTS } from '../js/environment/elements.js';
import { BUILD_TOOLS, ACCEPT_TOOL, isPaletteBar, paletteTools } from '../js/build-tools.js';
import { rangeRows } from '../js/properties-panel.js';
import { CAMERA_NUDGES, cameraFieldRanges } from '../js/build-camera.js';
import { formatStageClock, formatRunPointer } from '../js/hud.js';
import { stageReport } from '../js/best-times.js';

const indexHtml = readFileSync(
    fileURLToPath(new URL('../index.html', import.meta.url)),
    'utf8'
);
const manifest = JSON.parse(readFileSync(
    fileURLToPath(new URL('../package.json', import.meta.url)),
    'utf8'
));
const hudSource = readFileSync(
    fileURLToPath(new URL('../js/hud.js', import.meta.url)),
    'utf8'
);

// Every script under js/, folders included, so a module that reaches for an
// element from a subfolder is checked the same way the top-level ones are.
function collectScripts(directory, prefix = '') {
    return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        const path = `${directory}/${entry.name}`;
        if (entry.isDirectory()) return collectScripts(path, `${prefix}${entry.name}/`);
        if (!entry.name.endsWith('.js')) return [];
        return [{ name: `${prefix}${entry.name}`, source: readFileSync(path, 'utf8') }];
    });
}

const scriptDir = fileURLToPath(new URL('../js', import.meta.url));
const scripts = collectScripts(scriptDir);

// The narrowest a phone in portrait actually gets, which is the width the
// overlays have to share rather than a comfortable one they were laid out at.
const NARROWEST_PHONE = 320;

// And the shortest it gets, which is the same phone with a browser's own bars
// taking their share of it: 320 x 568 under Safari leaves 460. Height is the
// scarcer of the two once the pads are out, because they take a fixed band off
// the bottom of whatever is left.
const SHORTEST_PHONE = 460;

// The shortest screen the stacked floated readouts still hold on. Below this
// the stack and the pad band are the same band, which is the height the
// stylesheet's own media query takes over at. It moved up when the pads were
// narrowed to fit a 320 pixel screen: a shorter cell is a shallower band, and
// a shallower band is sixteen more pixels of screen the stack can have.
const SHORTEST_STACKED = 541;

// And the shortest a phone gets held sideways, which is the same 568 x 320 the
// portrait figure comes from, turned over. Nothing stands between the top of
// the screen and the pads on one of these but the two instruments.
const SHORTEST_SIDEWAYS = 320;

// The smallest a control meant to be hit by a thumb should get. The pads were
// narrowed to fit the narrowest phone, and this is where that stops.
const SMALLEST_TAP = 44;

// The screens the card and the readouts are driven against each other at: the
// tall phone that never showed the collision, the four that lost readouts
// behind the card, the one held sideways that lost the edge of the chart to
// it, and the two wider arrangements that were written and then measured by
// nothing - the band between 641 and 679 where the card keeps its corner and
// takes the stack's bound, and the screen past it where the card has gone by
// the stack altogether. Held here as sizes rather than as a list of what each
// one covered, because what is checked is the arrangement rather than the
// day's measurements of it.
const MEASURED_SCREENS = [
    { width: 393, height: 852 },
    { width: 320, height: 568 },
    { width: 393, height: 578 },
    { width: 320, height: 460 },
    { width: 852, height: 330 },
    { width: 568, height: 320 },
    { width: 660, height: 720 },
    { width: 1024, height: 768 }
];

// The width the card's left edge passes the readouts' right edge at, read off
// the top of the band the page keeps the two bounded against each other in.
// Above it they are side by side rather than one over the other, so a bound
// measured down the screen says nothing about whether they meet.
const CARD_CLEARS_STACK = Number(
    indexHtml.match(/\(min-width: 641px\) and \(max-width: (\d+)px\)/)?.[1]
);

// What the card carries, in the order it is written down the card, and the
// property each row's height is declared in. The card clips from the bottom,
// so a row that cannot be drawn whole has to be taken off rather than left to
// the clip: the card's bottom padding is not space the row under it respects,
// so a bound landing on a row boundary still slices the row after it.
const CARD_STATES = [
    {
        reading: 'in ordinary flight',
        selectors: ['#game-mode', '#game-mode.floated'],
        rows: [
            { height: '--card-name',      shown: ['#game-mode-name', '#game-mode.floated #game-mode-name'] },
            { height: '--card-objective', shown: ['#game-mode-objective'] },
            { height: '--card-status',    shown: ['#game-mode.floated #game-mode-status'] },
            { height: '--card-clock',     shown: ['#game-mode.floated #game-mode-clock'] },
            { height: '--card-pointer',   shown: [
                '#game-mode.pointing #game-mode-pointer',
                '#game-mode.floated.pointing #game-mode-pointer'
            ] }
        ]
    },
    {
        reading: 'with a landing read off it',
        selectors: ['#game-mode', '#game-mode.floated', '#game-mode.floated.reporting'],
        rows: [
            { height: '--card-name',      shown: ['#game-mode-name', '#game-mode.floated #game-mode-name'] },
            { height: '--card-objective', shown: ['#game-mode-objective'] },
            { height: '--card-status',    shown: [
                '#game-mode.floated #game-mode-status',
                '#game-mode.floated.reporting #game-mode-status'
            ] },
            { height: '--card-clock',     shown: [
                '#game-mode.floated #game-mode-clock',
                '#game-mode.floated.reporting #game-mode-clock'
            ] },
            { height: '--card-score',     shown: ['#game-mode-report .landing-score'] },
            ...Array.from({ length: 4 }, () => ({ height: '--card-part', shown: [
                '#game-mode-report div + div',
                '#game-mode.floated.reporting #game-mode-report div + div'
            ] }))
        ]
    }
];

// The longest line each row of the card may be asked to write, in characters.
//
// The `--card-*` heights are what a browser laid those rows out at, and a row
// asked for a longer line than the one it was measured with can wrap further
// than the height declared for it - which puts the bound back part way down a
// row, by the door a new game mode walks through.
//
// A stylesheet cannot measure text and neither can this suite. What a suite
// can do is count characters, which is the half of the question a monospaced
// card makes answerable. The figures come from `.tmp/ui-ux/t4-rowheights.log`
// and what can be derived from it at the card's 260 pixel minimum, where a row
// has 218 pixels to be written in:
//
//   name       20   `FLYING THROUGH LOOPS`, measured wrapping to two lines
//   objective  32   22 characters wrapped to two lines, and two lines of the
//                   widest type consistent with that measurement hold 32
//   status     44   measured wrapping to two lines
//   clock      29   measured on one line at 27, and two characters longer once
//                   a stage passes ten minutes, which is why the narrow card
//                   declares the clock wrapped as well
//   pointer    30   measured wrapping to two lines
/**
 * What the pointer row names on a mode, at the widest that name gets. The row
 * is one row for every mode, so the longest thing any of them can put in it is
 * what the row has to hold.
 */
function pointerLabel(mode, state, total) {
    if (mode.objective === LOOP_OBJECTIVE)   return `LOOP ${Math.max(1, total)}`;
    if (mode.objective === CARGO_OBJECTIVE)  return `LEG ${Math.max(1, total)}`;
    if (mode.objective === SEARCH_OBJECTIVE) return searchBriefing(state)?.label ?? '';
    if (mode.objective === PATTERN_OBJECTIVE)  return `LEG ${Math.max(1, total)}`;
    if (mode.objective === CORRIDOR_OBJECTIVE) return `CUT ${Math.max(1, total)}`;
    if (mode.objective === SURVEY_OBJECTIVE)   return `SHOT ${Math.max(1, total)}`;
    return '';
}

/**
 * A strip to lay a circuit off, in the shape the generator hands one over. The
 * circuit's own dimensions are the stage's, so the strip only has to be a
 * strip - but it has to be a whole one, because the thresholds are read off
 * `alongX` and `alongZ` rather than off the bearing.
 */
function strip(stage) {
    const heading = 90;
    return {
        x: 0, z: 0, heading, ...runwayDirection(heading),
        length: stage.runway.length[1], width: stage.runway.width[1], elevation: 60
    };
}

/**
 * Everything a mode's own rules read the world off, for whichever mode this
 * is. The lines the card writes for a circuit and a survey are read off the
 * circuit and the list, so a check of those lines has to lay both.
 */
function worldFor(state) {
    const stage = currentStage(state);
    return {
        circuit: stage?.pattern ? stagePattern(state, strip(stage)) : [],
        landmarks: stageLandmarks(state)
    };
}

/**
 * The same shot taken wrong, one way for each thing `shotFault` can say about
 * one. Every fault is a line the card has to hold, and the one that is longest
 * is not obvious from reading them - so they are all generated rather than the
 * worst of them guessed at.
 */
function outsideWindow(landmark) {
    const inside = insideWindow(landmark);
    const { heightFeet, range, heading } = landmark.window;
    const back = bearingToDirection((heading + 180) % 360);

    const at = (over) => ({ shot: shotFor(landmark, { ...inside, ...over }) });
    const out = (distance) => ({
        x: landmark.x + back.x * distance,
        z: landmark.z + back.z * distance
    });

    return [
        at(out(range[1] * 2)),            // too far out
        at(out(Math.max(range[0] / 4, 1))), // too close in
        at({ altitudeFeet: heightFeet[1] * 2 }), // too high
        at({ altitudeFeet: 0 }),          // too low
        at({ headingDegrees: (heading + 180) % 360 }) // the wrong side of it
    ];
}

/** A shot taken from the middle of a landmark's own window, which counts. */
function insideWindow(landmark) {
    const { heightFeet, range, heading } = landmark.window;
    const back = bearingToDirection((heading + 180) % 360);
    const out  = (range[0] + range[1]) / 2;

    return {
        x: landmark.x + back.x * out,
        z: landmark.z + back.z * out,
        altitudeFeet: (heightFeet[0] + heightFeet[1]) / 2,
        headingDegrees: heading
    };
}

/** Counts one step of a stage off, by whatever a stage of this mode counts. */
function countOff(mode, state, step) {
    if (mode.objective === LOOP_OBJECTIVE)  return recordGate(state, step);
    // A route counts a landing at the strip it is up to, so the landing is
    // reported with that strip under it rather than with nothing.
    if (mode.objective === CARGO_OBJECTIVE) return recordLanding(state, { index: nextStrip(state) });
    if (mode.objective === SEARCH_OBJECTIVE) return true;
    if (mode.objective === CORRIDOR_OBJECTIVE) return recordSection(state, step);
    if (mode.objective === SURVEY_OBJECTIVE) {
        const landmarks = stageLandmarks(state);
        return recordPhoto(state, landmarks, insideWindow(landmarks[step]));
    }
    // A circuit turns onto each leg in order and lands off the last one, which
    // is the one leg a turn cannot close.
    if (mode.objective === PATTERN_OBJECTIVE) {
        return step < FINAL_LEG ? recordPatternLeg(state, step) : recordLanding(state);
    }
    return recordLanding(state);
}

const CARD_LINE_CEILINGS = {
    name: 20, objective: 32, status: 44, clock: 29, pointer: 30
};

/**
 * The six groups the control settings panel is split across, each with the
 * heading over it and the list its rows are drawn into, in the order the panel
 * draws them.
 *
 * One table rather than two arrays beside each other, because the three facts
 * about a group travel together: a group added to the panel wants a heading, a
 * list, and a place in the order, and the tests below are what say so.
 */
const CONTROL_GROUPS = [
    { group: AXIS_GROUP,      heading: CONTROL_AXES_HEADING,      list: 'control-settings-axes' },
    { group: TILT_GROUP,      heading: CONTROL_TILT_HEADING,      list: 'control-settings-tilt' },
    { group: ATTITUDE_GROUP,  heading: CONTROL_ATTITUDE_HEADING,  list: 'control-settings-attitude' },
    { group: LEVEL_OFF_GROUP, heading: CONTROL_LEVEL_OFF_HEADING, list: 'control-settings-level-off' },
    { group: BINDING_GROUP,   heading: CONTROL_KEYS_HEADING,      list: 'control-settings-keys' },
    { group: REFERENCE_GROUP, heading: CONTROL_REFERENCE_HEADING, list: 'control-settings-reference' }
];

// The six lists the control settings panel is split across, which are held to
// the same rules the settings panel's three are.
const CONTROL_LISTS = CONTROL_GROUPS.map(entry => entry.list);

// Every menu drawn into the page: the two cards, the panels they open, and the
// lists the two biggest panels are split across.
const MENU_LISTS = [
    'start-menu', 'pause-menu', 'game-modes-menu', 'element-editor-menu',
    'build-picker-cards', 'build-picker-actions',
    'settings-menu', 'settings-start', 'settings-options',
    ...CONTROL_LISTS
];

// The heading over each of those lists, in the order the panel draws them.
const CONTROL_HEADINGS = CONTROL_GROUPS.map(entry => entry.heading);

// The browser tab shows the title next to the favicon, so the two should
// name the same thing rather than a leftover working title.
test('the page title is the name of the game', () => {
    const match = indexHtml.match(/<title>([^<]*)<\/title>/);
    assert.ok(match, 'index.html should have a title');
    assert.equal(match[1].trim(), 'Pilot Matter');
});

test('the title matches the name the manifest ships under', () => {
    assert.equal(manifest.name, 'pilot-matter');
});

test('the page still points at the favicon the title sits beside', () => {
    assert.ok(/rel="icon"/.test(indexHtml), 'index.html should link a favicon');
    assert.ok(indexHtml.includes('favicon.png'), 'the favicon link should resolve to favicon.png');
});

test('the page keeps a description for link previews', () => {
    const match = indexHtml.match(/<meta name="description" content="([^"]*)"/);
    assert.ok(match, 'index.html should carry a description');
    assert.ok(match[1].startsWith('Pilot Matter'), 'the description should lead with the game name');
});

// The HUD writes into elements it looks up by id, so a readout added to one
// file and not the other is a blank instrument at best and a crash at worst.
test('every element the HUD writes to exists on the page', () => {
    const ids = [...hudSource.matchAll(/getElementById\('([^']+)'\)/g)].map(m => m[1]);
    assert.ok(ids.length > 0, 'the HUD should look up its elements by id');
    for (const id of ids) {
        assert.ok(indexHtml.includes(`id="${id}"`), `index.html is missing id="${id}"`);
    }
});

test('the instrument readout is labelled for every value the HUD reports', () => {
    for (const label of ['AIRSPEED', 'ALTITUDE', 'V/S', 'HEADING', 'THROTTLE', 'CAMERA']) {
        assert.ok(indexHtml.includes(`${label}:`), `the HUD should label ${label}`);
    }
    assert.ok(/ft\/min/.test(indexHtml), 'the vertical speed indicator should name its units');
    assert.ok(/&deg;|°/.test(indexHtml), 'the heading should be read in degrees');
});

/**
 * Every rule in the page's stylesheet, as the selectors it was written for, the
 * declarations it carries, where in the sheet it sits, and whether an at-rule
 * is wrapped around it. Rules that style several things at once are read the
 * same as rules that style one, so grouping two overlays that are drawn the
 * same way does not hide either of them from a check that they are drawn that
 * way. The position is what lets a reader ask which of two matching rules wins
 * rather than only whether one of them exists, and the nesting is what stops a
 * rule written for one screen being read as a rule written for every screen.
 */
function styleRules(css) {
    // Comments come off first: a rule written under one would otherwise read as
    // a rule whose selector is the note above it.
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
    let read = 0;
    let depth = 0;

    return [...stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((rule, order) => {
        // A rule's own braces balance, so the braces left over between one rule
        // and the next are the at-rules opening and closing around them.
        // Counting those as they go by says which rules sit inside a condition.
        for (const character of stripped.slice(read, rule.index)) {
            if (character === '{') depth += 1;
            else if (character === '}') depth -= 1;
        }
        read = rule.index + rule[0].length;

        return {
            selectors: rule[1].split(',').map(selector => selector.trim()),
            body: rule[2],
            order,
            nested: depth > 0
        };
    });
}

/** The declarations of the first rule an id is a selector of. */
function styleRule(css, id) {
    return styleRules(css).find(rule => rule.selectors.includes(`#${id}`))?.body ?? null;
}

/** True when some rule written for a selector carries a declaration. */
function styled(css, selector, declaration) {
    return styleRules(css).some(rule => rule.selectors.includes(selector) && declaration.test(rule.body));
}

/**
 * A selector's specificity, as the count of ids, of classes, and of element
 * names it carries - the three numbers the cascade weighs in that order. An
 * attribute test and a pseudo-class weigh as classes do, and a pseudo-element
 * as an element does, which is enough for a stylesheet written by hand.
 */
function specificity(selector) {
    const ids = (selector.match(/#[\w-]+/g) ?? []).length;
    const classes = (selector.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) ?? []).length;
    const elements = (selector.replace(/[#.][\w-]+|\[[^\]]*\]|::?[\w-]+/g, ' ')
        .match(/[a-zA-Z][\w-]*/g) ?? []).length;
    return [ids, classes, elements];
}

/** Below zero when the first selector loses, above when it wins, zero on a tie. */
function compareSpecificity(a, b) {
    return (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);
}

/**
 * What a rule body is left declaring for one property: the value of its last
 * declaration of that property, and whether that declaration was marked
 * important. A body naming a property twice is left with the second, the way
 * the cascade leaves it. Null when the body does not name the property at all.
 */
function declaredValue(body, property) {
    const declarations = [...body.matchAll(
        new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`, 'gi'))];
    if (!declarations.length) return null;

    const value = declarations.pop()[1].trim();
    return {
        value: value.replace(/\s*!\s*important$/i, '').trim(),
        important: /!\s*important$/i.test(value)
    };
}

/**
 * The value an element carrying a set of classes is left with for one property:
 * of the rules matching it that declare the property, the important one if any
 * rule marked it so, and otherwise the last written among those of the highest
 * specificity, which is the order the cascade settles them in. Null when no
 * rule declares it.
 *
 * Which rule wins is a different question from whether a rule exists, and the
 * defect 1.19.1-alpha fixed was a rule that existed and lost - `.minimap-mark
 * .next` carried the green the whole time a held mark drew amber. A reading of
 * a colour belongs here rather than in `styled`, which answers the weaker
 * question and answered it happily throughout that bug.
 */
function cascaded(css, classes, property) {
    const wanted = new Set(classes);
    const matching = [];

    for (const rule of styleRules(css)) {
        for (const selector of rule.selectors) {
            // Only the rightmost compound says what a rule is written to style;
            // everything left of it is the context it wants that thing in. A
            // subject naming a class the set does not carry is a rule about some
            // other element, and none of this element's business.
            const subject = selector.split(/\s*[>+~]\s*|\s+/).pop();
            const parts = (subject.match(/\.[\w-]+/g) ?? []).map(part => part.slice(1));
            if (!parts.length || !parts.every(part => wanted.has(part))) continue;

            // Past that, a rule reaching this element through anything but its
            // own classes - an ancestor, an id, an element name - cannot be
            // settled from a set of classes alone, so say so rather than answer
            // around it. Skipping one quietly would hide exactly the kind of
            // rule this helper exists to weigh.
            assert.equal(selector.replace(/\.[\w-]+/g, '').trim(), '',
                `cascaded() cannot weigh "${selector}" against a class set alone: `
                + `it reaches .${classes.join('.')} through more than its classes`);

            matching.push({ rule, selector });
        }
    }

    const declared = matching
        .map(candidate => ({ ...candidate, declared: declaredValue(candidate.rule.body, property) }))
        .filter(candidate => candidate.declared);

    // A rule inside an at-rule is applied only while its condition holds, and a
    // set of classes does not say whether it holds. One that declares the
    // property asked for is refused for the reason an ancestor selector is,
    // rather than weighed as though it were written for every screen.
    for (const candidate of declared) {
        assert.equal(candidate.rule.nested, false,
            `cascaded() cannot weigh "${candidate.selector}" against a class set alone: `
            + 'it is written inside an at-rule, which decides whether it applies at all');
    }

    // An important declaration outranks every ordinary one whatever selector
    // carries it, so importance is weighed before specificity, and specificity
    // before the order the sheet was written in.
    const winner = declared
        .sort((a, b) => (Number(a.declared.important) - Number(b.declared.important))
            || compareSpecificity(specificity(a.selector), specificity(b.selector))
            || a.rule.order - b.rule.order)
        .pop();

    return winner ? winner.declared.value : null;
}

/**
 * A CSS colour as `[red, green, blue, alpha]` in 0 to 1 - `#rgb`, `#rrggbb`,
 * `rgb()` and `rgba()`, which is every form this page is written in. A keyword
 * is refused rather than guessed at: nothing here is set by one, and a silent
 * black would make a contrast reading pass for the wrong reason.
 */
function cssColor(value) {
    const text = String(value).trim();

    const hex = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
    if (hex) {
        const pairs = hex.length === 3 ? [...hex].map(digit => digit + digit) : hex.match(/../g);
        return [...pairs.map(pair => parseInt(pair, 16) / 255), 1];
    }

    const channels = text.match(/^rgba?\(([^)]+)\)$/i)?.[1];
    assert.ok(channels, `cssColor() cannot read "${text}"`);
    const parts = channels.split(/\s*[,/]\s*/).map(part => Number(part));
    assert.ok(parts.length >= 3 && parts.every(Number.isFinite), `cssColor() cannot read "${text}"`);
    return [...parts.slice(0, 3).map(channel => channel / 255), parts[3] ?? 1];
}

/**
 * A stack of colours flattened onto the last of them, nearest the eye first.
 * The compositor blends in sRGB rather than in light, so this does too -
 * a reading taken in linear light would answer a few tenths out from what the
 * browser actually paints, which is the figure a contrast check is about.
 *
 * The base has to be opaque: what lies behind the whole stack is the flight,
 * and a contrast floor has to hold over any frame of it rather than over an
 * average one.
 */
function flatten(...stack) {
    const base = cssColor(stack.at(-1));
    assert.equal(base[3], 1, 'the colour a stack is flattened onto has to be opaque');

    return stack.slice(0, -1).reduceRight((under, layer) => {
        const [r, g, b, alpha] = cssColor(layer);
        return [
            r * alpha + under[0] * (1 - alpha),
            g * alpha + under[1] * (1 - alpha),
            b * alpha + under[2] * (1 - alpha)
        ];
    }, base.slice(0, 3));
}

/** WCAG relative luminance of an opaque colour given as channels in 0 to 1. */
function relativeLuminance([r, g, b]) {
    const light = channel => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    return 0.2126 * light(r) + 0.7152 * light(g) + 0.0722 * light(b);
}

/** The WCAG contrast ratio between two opaque colours, the larger way up. */
function contrastRatio(a, b) {
    const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
    return (lighter + 0.05) / (darker + 0.05);
}

test('the warning overlays start hidden and wait for the flight to trip them', () => {
    for (const id of ['low-altitude', 'crashed', 'landed']) {
        const rule = styleRule(indexHtml, id);
        assert.ok(rule, `index.html should style #${id}`);
        assert.ok(/display:\s*none/.test(rule), `#${id} should start hidden`);
    }
});

// Every overlay is placed by the code that knows whether it belongs on
// screen. Starting hidden means a page whose scripts never arrive shows an
// honest nothing rather than a HUD reading zero over an empty world.
test('the overlays the simulator places start hidden and wait to be placed', () => {
    for (const id of ['title-screen', 'paused', 'settings', 'control-settings', 'game-modes', 'element-editor',
        'game-mode', 'game-mode-report', 'hud', 'attitude', 'minimap', 'audio-muted',
        'controls-help', 'controls-help-hint', 'touch-controls']) {
        const rule = styleRule(indexHtml, id);
        assert.ok(rule, `index.html should style #${id}`);
        assert.ok(/display:\s*none/.test(rule), `#${id} should start hidden`);
    }
});

// Every script looks its elements up by id, so an element renamed in one file
// and not the other is a dead overlay at best and a crash at worst.
test('every element the scripts reach for exists on the page', () => {
    for (const { name, source } of scripts) {
        const ids = [
            ...source.matchAll(/getElementById\('([^']+)'\)/g),
            ...source.matchAll(/querySelector\('#([^']+)'\)/g)
        ].map(match => match[1]);

        for (const id of ids) {
            assert.ok(indexHtml.includes(`id="${id}"`), `index.html is missing id="${id}", asked for by js/${name}`);
        }
    }
});

test('the title screen names the game and says how to work the menu on it', () => {
    assert.ok(indexHtml.includes(TITLE_NAME), 'the title screen should name the game');
    assert.ok(indexHtml.includes(START_HINT), 'the title screen should say how its menu is worked');
});

test('the settings panel is titled and says what it is setting', () => {
    assert.ok(indexHtml.includes(SETTINGS_TITLE), 'the panel should carry its title');
    for (const heading of [SETTINGS_HEADING, SETTINGS_START_HEADING, SETTINGS_OPTIONS_HEADING]) {
        assert.ok(indexHtml.includes(heading), `the panel should name what its ${heading} list changes`);
    }
});

test('every menu the panel splits its entries across has a list to be drawn into', () => {
    for (const id of ['settings-menu', 'settings-start', 'settings-options', ...CONTROL_LISTS]) {
        assert.ok(new RegExp(`<ul id="${id}">\\s*</ul>`).test(indexHtml),
            `the entries are drawn from js/menu.js, so the page should leave #${id} empty`);
    }
});

// The entry that opens this panel used to show the reference list instead, so the
// panel has to be on the page for the rename to have led anywhere.
test('the control settings panel is titled and says what it is setting', () => {
    assert.ok(indexHtml.includes(CONTROL_SETTINGS_TITLE), 'the panel should carry its title');
    for (const heading of CONTROL_HEADINGS) {
        assert.ok(new RegExp(`<h3>${heading}</h3>`).test(indexHtml),
            `the panel should name what its ${heading} list changes`);
    }
});

/**
 * The cursor walks the whole panel as one list and the lists it is drawn into
 * are filtered by group, so the order the headings come down the page has to be
 * the order the entries come in. A heading drawn out of that order is a cursor
 * that jumps up the page and back down again on one press of W.
 *
 * Checked against the entries rather than against a second copy of the order,
 * because the entries are the thing the cursor actually walks.
 */
test('the panel draws its headings in the order the cursor walks the groups', () => {
    const panel = indexHtml.slice(
        indexHtml.indexOf('id="control-settings"'),
        indexHtml.indexOf('id="game-modes"')
    );
    assert.ok(panel.length > 0, 'index.html should carry the control settings panel');

    const drawn = [...panel.matchAll(/<h3>([^<]+)<\/h3>\s*<ul id="([^"]+)"><\/ul>/g)]
        .map(([, heading, list]) => ({ heading, list }));

    assert.deepEqual(drawn, CONTROL_GROUPS.map(({ heading, list }) => ({ heading, list })),
        'every heading should be followed by the list its rows go into, in the drawn order');

    // And that order is the order the entries themselves come in.
    const walked = [];
    for (const entry of controlSettingsEntries()) {
        if (walked[walked.length - 1] !== entry.group) walked.push(entry.group);
    }

    assert.deepEqual(walked, CONTROL_GROUPS.map(entry => entry.group),
        'the cursor walks the groups in this order, so the headings should be drawn in it');
});

/**
 * Every group the panel's rows declare has a list of its own to be drawn into,
 * and the last list takes what is left over.
 *
 * This is the one with teeth. `controlReferenceMenu` in js/main.js is a
 * catch-all - it draws every entry whose group is not one of the five named
 * before it - so a group added to js/control-settings.js and not to that list
 * is not a group that goes missing. It is a group drawn under REFERENCE,
 * beneath the way out of the panel, with nothing anywhere saying so.
 *
 * js/main.js imports Three.js and cannot be imported here, so the filters are
 * read off its source the way the key handlers below are.
 */
test('every group the panel declares is drawn under a heading of its own', () => {
    const declared = [...new Set(controlSettingsEntries().map(entry => entry.group))];
    assert.deepEqual(declared.sort(), CONTROL_GROUPS.map(entry => entry.group).sort(),
        'a group the rows declare and the panel has no heading for is a group drawn '
      + 'under somebody else\'s');

    // The name each group constant is written under, so a filter naming the
    // constant can be read against the group it stands for.
    const named = {
        AXIS_GROUP, TILT_GROUP, ATTITUDE_GROUP, LEVEL_OFF_GROUP, BINDING_GROUP, REFERENCE_GROUP
    };

    const reference = CONTROL_GROUPS[CONTROL_GROUPS.length - 1];
    for (const { group, list } of CONTROL_GROUPS) {
        if (group === reference.group) continue;

        const built = new RegExp(
            `getElementById\\('${list}'\\)[\\s\\S]{0,120}?entry\\.group === (\\w+)`);
        const match = mainSource.match(built);
        assert.ok(match, `js/main.js should draw #${list} from the entries of one group`);
        assert.equal(named[match[1]], group,
            `#${list} is drawn from ${match[1]}, which is not the group its heading names`);
    }

    // And the catch-all at the end excludes every one of the others, so what is
    // left over is the reference group and nothing else.
    const catchAll = mainSource.match(new RegExp(
        `getElementById\\('${reference.list}'\\)[\\s\\S]{0,240}?!\\[([\\s\\S]*?)\\]\\s*\\.includes\\(entry\\.group\\)`));
    assert.ok(catchAll, `js/main.js should draw #${reference.list} from what the others leave`);

    const excluded = catchAll[1].split(',').map(name => name.trim()).filter(Boolean);
    assert.deepEqual(
        excluded.map(name => named[name]).sort(),
        CONTROL_GROUPS.filter(entry => entry.group !== reference.group)
            .map(entry => entry.group).sort(),
        `#${reference.list} takes everything the five before it do not, so a group missing `
      + 'from that list is a group drawn under REFERENCE with the suite still green');
});

// The panel says how it is worked, the way the settings panel does: a row that is
// stepped rather than chosen is not something a pilot guesses at.
test('the control settings panel says which keys step a row and which close it', () => {
    const panel = indexHtml.slice(
        indexHtml.indexOf('id="control-settings"'),
        indexHtml.indexOf('id="game-modes"')
    );
    assert.ok(panel.length > 0, 'index.html should carry the control settings panel');

    const hint = panel.match(/<small>([\s\S]*?)<\/small>/);
    assert.ok(hint, 'the panel should say how it is worked');
    for (const word of ['SELECT', 'ADJUST', 'CHOOSE', 'CLOSE']) {
        assert.ok(hint[1].includes(word), `the hint should say which keys ${word.toLowerCase()}`);
    }
});

/**
 * The reference list is a row of the panel now, so the row and the list it opens
 * should be named the same thing. They were two names for one thing for exactly
 * as long as the entry was called Controls.
 */
test('the reference list is headed with the name of the row that opens it', () => {
    const list = indexHtml.match(/<div id="controls-help-list">\s*<h3>([^<]*)<\/h3>/);
    assert.ok(list, 'the control list should be headed');
    assert.equal(list[1].trim(), CONTROL_REFERENCE_LABEL);
});

/**
 * The body of a `<div>` carrying an id, read to the `</div>` that balances its
 * own open rather than to the first one after it.
 *
 * A non-greedy capture is the obvious way to ask for this and it is only right
 * while the element holds no nested `<div>`: the first row group or footnote
 * wrapper written inside one cuts the span off at that group's close, and every
 * check reading the span goes quietly blind to everything past it. Counting the
 * opens and closes as they go by puts the end of the span where the element
 * ends, whatever is nested in it.
 *
 * Returns `{ body, fault }`, with exactly one of the two set. Three conditions
 * a reader can hit are three answers, and one `null` for all of them makes a
 * caller's `assert.ok` say the same sentence about each:
 *
 * - `fault` is `null` and `body` is the span - `''` for an element written
 *   empty. An element holding nothing is there and empty rather than absent,
 *   and `''` is falsy, so those two were one answer for as long as the span
 *   alone was the return.
 * - `fault` is `'missing'` when the page carries no `<div id="...">` at all.
 * - `fault` is `'unbalanced'` when the `<div>` tags cannot be counted through.
 *   Both directions reach it. An open the page never closes leaves the count
 *   above zero at the end. A stray close is the harder one: from inside the
 *   element it is indistinguishable from the element's own close, and it only
 *   gives itself away further down the page as a close with nothing open ahead
 *   of it - which is why the count runs over the whole document rather than
 *   from the element's own open. A document that does not balance anywhere
 *   therefore reports unbalanced everywhere, and that is the honest answer: a
 *   depth count that is one out is measuring some other span and cannot say
 *   which.
 */
function elementBody(html, id) {
    const open  = `<div id="${id}">`;
    const start = html.indexOf(open);
    if (start === -1) return { body: null, fault: 'missing' };

    let depth  = 0;
    let inside = null;
    let body   = null;

    // Only `<div` and `</div` move the depth, so a nested element of any other
    // name - a list, a span, the `<br>` the rows are broken on - is read as part
    // of the body, which is what it is.
    for (const tag of html.matchAll(/<(\/?)div\b/g)) {
        const closing = Boolean(tag[1]);

        // A close with nothing open ahead of it. Every depth past this point is
        // one out, so whatever span was measured before it is a guess rather
        // than a reading, and saying so beats handing back the short one.
        if (closing && depth === 0) return { body: null, fault: 'unbalanced' };

        depth += closing ? -1 : 1;

        // The element's own close is the one that takes the depth back to what
        // it was before its open, wherever on the page that open sits.
        if (tag.index === start) inside = depth;
        else if (body === null && inside !== null && depth === inside - 1) {
            body = html.slice(start + open.length, tag.index);
        }
    }

    return depth === 0 && body !== null
        ? { body, fault: null }
        : { body: null, fault: 'unbalanced' };
}

/**
 * The two checks below read the whole body of the control list, and what they
 * are worth rests on the span reaching the list's own close. Today's markup
 * cannot show that: the list carries no nested element, so a span that stopped
 * at the first `</div>` would stop in the right place anyway, which is how a
 * guard written to read the whole list read one row of it for a version and
 * then everything-before-the-first-nested-close for another. So the reach is
 * stated against markup that does nest rather than left to the page to
 * demonstrate by accident.
 *
 * The three answers the reader can give are held here too. Nothing exercised
 * either unbalanced direction while a short span, an unreadable one and an
 * absent element were all `null`, and the docstring promising to report
 * unbalanced tags described only the direction that runs off the end of the
 * page - the other handed back a truncated span and said nothing.
 */
test('a list body is read past a nested close rather than up to the first one', () => {
    const nested = [
        '<div id="controls-help-list">',
        '    <h3>CONTROL REFERENCE</h3>',
        '    <div class="group">W/S or arrows - Pitch<br></div>',
        '    X - Show Controls<br>',
        '</div>',
        '<div id="controls-help-hint">H - CONTROL REFERENCE</div>'
    ].join('\n');

    const { body, fault } = elementBody(nested, 'controls-help-list');
    assert.equal(fault, null, 'the reader should find the list');
    assert.match(body, /X - Show Controls/,
        'the span should reach the rows written after a nested group rather than stop at its close');
    assert.doesNotMatch(body, /controls-help-hint/,
        'and should stop at the list\'s own close rather than run on into the hint beside it');

    assert.deepEqual(elementBody(nested, 'controls-help-nothing'), { body: null, fault: 'missing' },
        'and should say so rather than guess when the page carries no such element');

    // One close too many, which is the direction the reader used to answer with
    // a short span: the stray reads as the list's own close, the two rows below
    // it fall outside the span, and a guard over that span cannot see the row
    // that would fail it.
    const overClosed = [
        '<div id="controls-help-list">',
        '    <h3>CONTROL REFERENCE</h3>',
        '    W/S or arrows - Pitch<br></div>',
        '    X - Show Controls<br>',
        '    F2 - Photo',
        '</div>',
        '<div id="controls-help-hint">H - CONTROL REFERENCE</div>'
    ].join('\n');
    assert.deepEqual(elementBody(overClosed, 'controls-help-list'), { body: null, fault: 'unbalanced' },
        'a list carrying a stray close cannot be read rather than being short');

    const unclosed = [
        '<div id="controls-help-list">',
        '    <h3>CONTROL REFERENCE</h3>',
        '    W/S or arrows - Pitch<br>',
        '    X - Show Controls<br>'
    ].join('\n');
    assert.deepEqual(elementBody(unclosed, 'controls-help-list'), { body: null, fault: 'unbalanced' },
        'and neither can one the page never closes');

    assert.deepEqual(elementBody('<div id="controls-help-list"></div>', 'controls-help-list'),
        { body: '', fault: null },
        'while a list written empty is there and empty rather than missing');
});

/**
 * The rows of a list body, as text: the heading off, the tags off, one line per
 * row.
 *
 * The heading is the list's own name and the correct one, held where it is by
 * the test above, so it comes off before the body is read for a second one. The
 * tags come off because an attribute is not a row. A wrapper named after the
 * panel it sits in - `<div class="controls-row">` is the likely one - reads as
 * the list naming itself again to anything scanning markup, and gets quoted
 * back at the reader as a row, while the same span with its tags stripped
 * carries no second name at all. Tags become line breaks rather than nothing,
 * so the `<br>` the rows are broken on keeps them apart and a failure can quote
 * the one row that is wrong instead of the whole list run together.
 */
function listRows(body) {
    return body.replace(/<h3>[\s\S]*?<\/h3>/, '').replace(/<[^>]*>/g, '\n');
}

/**
 * The span a failure quotes a name out of: the whole row the name was found in,
 * built from the name itself rather than written out beside it.
 *
 * Deriving the capture takes the whole of `name` rather than its `source` alone,
 * because the two parts of a pattern that an edit reaches are the text and the
 * flags. The flags come from `name.flags`, so tightening a name to `/Controls?/`
 * on the view that a row always capitalises it tightens the quote with it;
 * spelled `'i'` here instead, the guard would pass a row reading
 * `X - show controls` while the capture went on matching that same row, and the
 * two would disagree about which rows exist. The text goes inside `(?:...)`, so
 * widening a name to an alternation cannot reach past it: interpolated bare,
 * `/controls?|key list/i` builds `[^\r\n]*controls?|key list[^\r\n]*`, whose
 * second branch starts at the name, and a row `H - Hide Key List` is quoted as
 * the bare fragment `Key List` rather than as the row it was found in - which is
 * the one thing the capture exists to do that the name does not already do.
 */
function nameRow(name) {
    return new RegExp(`[^\\r\\n]*(?:${name.source})[^\\r\\n]*`, name.flags);
}

/**
 * The name a list may not carry a second time, and the span a failure quotes it
 * out of.
 *
 * The guard reports the whole row the name was found in rather than the bare
 * word, so there is a capture as well as a name - and the capture is built from
 * the name rather than written out beside it. The two were written out twice for
 * a while, each spelling the name between a pair of `[^\r\n]` runs: one copy the
 * quote the guard makes, the other the quote a test checks it against. That is a
 * pair which can only drift apart silently, since changing what the guard quotes
 * with left the test green against the pattern the guard had stopped using.
 */
const SECOND_NAME = /controls?/i;
const SECOND_NAME_ROW = nameRow(SECOND_NAME);

/**
 * The derivation above is correct and, measured against today's name, unable to
 * fail: `/controls?/i` is a bare sequence carrying the single flag a hand-written
 * `'i'` happens to spell correctly, so writing the capture out beside the name
 * again - either half of it - passed all 1247 tests, which was the suite as it
 * stood before the pair below was added. That pair is what catches it now: the
 * literal `'i'` fails the tightened name, the unparenthesised interpolation
 * fails the widened one, and each fails alone. What the derivation is worth
 * shows only against a name somebody has edited, which is the case it exists for,
 * so the two edits it has to survive are stated here under names of their own
 * rather than left until one of them is made on the real one.
 *
 * Deriving from the name is what the capture is for, so these read it through
 * `nameRow()` rather than through `SECOND_NAME_ROW`. Asserting against the
 * built constant could only restate the pattern a second time, which is the
 * drift the derivation was introduced to end.
 */
test('the row a failure quotes is derived from the whole of the name it scans for', () => {
    const tightened = /Controls?/;
    assert.doesNotMatch('X - show controls', tightened,
        'a name tightened to require the capital reads no second name in an uncapitalised row');
    assert.doesNotMatch('X - show controls', nameRow(tightened),
        'and its quote agrees, rather than matching a row the guard beside it passed');

    const widened = /controls?|key list/i;
    assert.match(widened.source, /\|/, 'a name widened to an alternation holds one');
    const secondBranch = 'H - Hide Key List'.match(nameRow(widened));
    assert.ok(secondBranch,
        'whose quote carries the flags the name was widened under, rather than dropping them and reading past the capitals');
    assert.match(secondBranch[0], /^H - Hide Key List$/,
        'and a row found by its second branch is still quoted whole rather than as the bare name');
});

/**
 * The heading above is only half of it. The row that collapses the list sits
 * inside the list, and it read `H - Hide Controls` for as long as the heading
 * read `CONTROLS` - so renaming the heading and the hint left the list calling
 * itself by the old name in its own body, which is the exact reading those
 * renames were made to stop. The row says what the key does instead, and this
 * holds it there: the list may not carry a second name for itself anywhere in
 * it.
 */
test('the row that collapses the list names the action rather than the list', () => {
    const { body: list, fault } = elementBody(indexHtml, 'controls-help-list');
    assert.equal(fault, null,
        `index.html should carry a control list the reader can read - it reported "${fault}"`);

    const row = list.match(/(?:^|>|\s)H - ([^<\r\n]*)/m);
    assert.ok(row, 'the list should name the H key');

    const action = row[1].trim();
    assert.match(action, /^Collapse\b/i,
        `the H row "${action}" should say the list collapses, as README.md and CHEATSHEET.md do`);

    const rows   = listRows(list);
    const second = rows.match(SECOND_NAME_ROW);
    assert.doesNotMatch(rows, SECOND_NAME,
        `the row "${second ? second[0].trim() : ''}" should not name the list a second time`);
});

/**
 * The guard above scans the list for a second name, and what it is worth rests
 * on scanning the rows rather than the markup they are written in. Today's page
 * cannot show the difference: its rows are bare text between `<br>`s, so there
 * is no attribute in the span to misread, and the one wrapper nested anywhere
 * in the suite - the `<div class="group">` in the test above - happens to carry
 * no `control`. So the bound is written here rather than left to the wrapper
 * names the page happens to use.
 *
 * It takes one span holding both to state, and splitting it across two was what
 * left half of it unable to fail. A wrapper on its own says only that a class is
 * not read as a row. A named row on its own carries no tag at all once the tags
 * are off, so asking whether a failure quoted the row "rather than a tag" has
 * nothing else it could have quoted, and the answer is yes however the stripping
 * behaves. The span that carries a wrapper and a genuine `X - Show Controls` row
 * together is the only arrangement in which quoting the class is possible, which
 * is what makes it the case worth writing.
 */
test('a list is scanned for a second name by its rows rather than by its markup', () => {
    const wrapped = listRows([
        '<h3>CONTROL REFERENCE</h3>',
        '<div class="controls-row">W/S or arrows - Pitch<br></div>',
        'H - Collapse List<br>'
    ].join('\n'));
    assert.doesNotMatch(wrapped, SECOND_NAME,
        'a wrapper named after the panel it sits in is a class rather than a second name');
    assert.match(wrapped, /W\/S or arrows - Pitch/, 'and the row written inside it is still read');

    const both = listRows([
        '<h3>CONTROL REFERENCE</h3>',
        '<div class="controls-row">W/S or arrows - Pitch<br></div>',
        'X - Show Controls<br>',
        'H - Collapse List<br>'
    ].join('\n'));
    assert.match(both, SECOND_NAME,
        'while a row that does name the list a second time is caught beside that same wrapper');
    const quoted = both.match(SECOND_NAME_ROW);
    assert.ok(quoted,
        'whose quote carries the flags the name was written with, rather than dropping them and missing the capitals');
    assert.match(quoted[0], /X - Show Controls/,
        'and that row is what a failure quotes, rather than the class it is written inside');
});

// The instruments are read on whichever scale the panel is set to, so the
// units beside the numbers have to be something the HUD can rewrite.
test('every readout with a scale has the scale in an element of its own', () => {
    for (const id of ['hud-speed-unit', 'hud-altitude-unit', 'hud-vertical-speed-unit']) {
        assert.ok(indexHtml.includes(`id="${id}"`), `index.html is missing id="${id}"`);
    }

    const labels = [
        ...Object.values(SPEED_UNITS).map(scale => scale.label),
        ...Object.values(ALTITUDE_UNITS).map(scale => scale.label)
    ];
    assert.ok(labels.some(label => indexHtml.includes(`>${label}</span>`)),
        'the page should open on a scale the instruments know');
});

// The map is drawn in the units its projection works in, so a face drawn at a
// different scale would put the marker somewhere the aircraft is not.
test('the minimap face is drawn at the size the projection places points in', () => {
    const face = indexHtml.match(/<rect class="minimap-face"[^>]*width="(\d+)"[^>]*height="(\d+)"/);
    assert.ok(face, 'index.html should draw the face the marker moves over');
    assert.equal(Number(face[1]), MINIMAP_SIZE, 'the drawn face and js/minimap.js should be one size');
    assert.equal(Number(face[2]), MINIMAP_SIZE);
});

test('the loading screen has a bar to fill and a label to write into', () => {
    for (const id of ['loading', 'loading-bar', 'loading-label']) {
        assert.ok(indexHtml.includes(`id="${id}"`), `index.html is missing id="${id}"`);
    }
    assert.ok(indexHtml.includes(LOADING_STEPS[0].label),
        'the screen should open on the first thing the start-up does');
});

// The fade is the stylesheet's to run and the removal is the script's to time,
// so a transition either side of what js/loading.js waits for would either cut
// the fade off or leave the screen lying over the world after it.
test('the fade the screen is taken off by is the one the script waits out', () => {
    const rule = styleRule(indexHtml, 'loading');
    assert.ok(rule, 'index.html should style #loading');

    const transition = rule.match(/transition:\s*opacity\s+(\d+)ms/);
    assert.ok(transition, '#loading should fade rather than disappear');
    assert.equal(Number(transition[1]), LOADING_FADE_MS,
        'the fade in index.html and the wait in js/loading.js should be one duration');
});

// A key with nothing on screen naming it is a key nobody presses.
test('the control list names the keys the flight is worked with', () => {
    const { body: list, fault } = elementBody(indexHtml, 'controls-help-list');
    assert.equal(fault, null,
        `index.html should carry a control list the reader can read - it reported "${fault}"`);

    for (const key of ['C', 'Tab', 'H', 'P', 'R']) {
        assert.ok(new RegExp(`(^|>|\\s)${key} -`, 'm').test(list), `the list should name the ${key} key`);
    }
    assert.ok(list.includes(`${MUTE_KEY.replace('Key', '')} -`), 'including the one that mutes the sound');
    for (const code of SETTINGS_OPEN_KEYS) {
        assert.ok(list.includes(`${code.replace('Key', '')} -`), 'and the one that opens the settings');
    }
    for (const code of BUILDER_OPEN_KEYS) {
        assert.ok(list.includes(`${code.replace('Key', '')} -`),
            'and the one that opens the interactive environment builder');
    }
    assert.ok(list.includes(`${PHOTO_KEY} -`), 'and the one that takes a picture');
});

// Every list under the panel's headings is styled the same way, so a heading
// added to the markup and not to the stylesheet is a list drawn as bullets.
test('every list the panel is split across is styled as a menu rather than a list', () => {
    for (const id of ['settings-menu', 'settings-start', 'settings-options', ...CONTROL_LISTS]) {
        assert.ok(new RegExp(`#${id}[,\\s]`).test(indexHtml), `index.html should style #${id}`);
        assert.ok(new RegExp(`#${id} li[,\\s]`).test(indexHtml), `and the entries drawn into #${id}`);
        assert.ok(new RegExp(`#${id} li\\.selected[,\\s]`).test(indexHtml),
            `and the cursor when it is over #${id}`);
    }
});

/**
 * A panel added to the markup and not to the stylesheet is a card with no card
 * around it: the rows draw as bullets over the world and the title has no box.
 */
test('the control settings panel is styled as a card like the panels beside it', () => {
    const rule = styleRule(indexHtml, 'control-settings');
    assert.ok(rule, 'index.html should style #control-settings');
    assert.ok(/display:\s*none/.test(rule), 'and it should start hidden');
    assert.ok(/position:\s*fixed/.test(rule), 'and lie over the flight rather than in the page');
    assert.ok(/overflow-y:\s*auto/.test(rule),
        'and scroll rather than running off the bottom of a short window');

    for (const selector of ['#control-settings h2', '#control-settings h3', '#control-settings small']) {
        assert.ok(new RegExp(`${selector}[,\\s]`).test(indexHtml), `index.html should style ${selector}`);
    }
});

// Every row says what it changes under it, the way the settings panel's rows do.
test('the note under a control settings row is drawn', () => {
    for (const id of CONTROL_LISTS) {
        assert.ok(new RegExp(`#${id} li\\[data-note\\]::after[,\\s]`).test(indexHtml),
            `index.html should draw the note under a row of #${id}`);
    }
});

test('the collapsed controls list leaves the hint that reopens it', () => {
    assert.ok(indexHtml.includes(HELP_HINT), `index.html should carry the hint "${HELP_HINT}"`);
});

test('every menu has a list to be drawn into, and nothing drawn in it yet', () => {
    for (const id of ['start-menu', 'pause-menu', 'settings-menu']) {
        assert.ok(new RegExp(`<ul id="${id}">\\s*</ul>`).test(indexHtml),
            `the entries are drawn from js/menu.js, so the page should leave #${id} empty`);
    }
});

// Both cards lie over the flight without taking the mouse from it, so a menu on
// one has to claim the pointer back or every click would land on the world.
test('the two menus the mouse works take the pointer their cards let through', () => {
    for (const id of ['title-screen', 'paused']) {
        assert.ok(/pointer-events:\s*none/.test(styleRule(indexHtml, id) ?? ''),
            `#${id} should go on letting the mouse through to the flight behind it`);
    }

    for (const id of ['start-menu', 'pause-menu']) {
        assert.ok(styled(indexHtml, `#${id}`, /pointer-events:\s*auto/),
            `#${id} should take the pointer back off the card it is drawn on`);
        assert.ok(styled(indexHtml, `#${id} li`, /cursor:\s*pointer/),
            `and the entries of #${id} should read as something to click`);
    }
});

// A menu that answers to the mouse and says only which keys work it is a menu
// nobody reaches for the mouse on.
test('both menus worked with the mouse say so under their entries', () => {
    assert.ok(START_HINT.includes('MOUSE') && START_HINT.includes('CLICK'),
        'the start screen hint should name the mouse and what a click does');

    const card = indexHtml.match(/<div id="paused">([\s\S]*?)<\/div>/);
    assert.ok(card, 'index.html should carry the pause card');
    assert.ok(/MOUSE/.test(card[1]), 'the pause card should name the mouse too');
    assert.ok(/CLICK/.test(card[1]), 'and say that a click chooses');
});

// The panels opened from those two menus are menus as well, and a menu the
// pointer does nothing on is a menu that reads as broken next to one it does.
test('every menu on screen reads as something the pointer works', () => {
    for (const id of MENU_LISTS) {
        assert.ok(styled(indexHtml, `#${id} li`, /cursor:\s*pointer/),
            `the entries of #${id} should read as something to click`);
    }
});

test('every menu is read down its left edge rather than about its middle', () => {
    for (const id of MENU_LISTS) {
        assert.ok(styled(indexHtml, `#${id} li`, /text-align:\s*left/),
            `the entries of #${id} should line up under each other`);
    }
});

// The CONTROL REFERENCE row of the control settings panel is what puts the list
// on screen, and H is what collapses it over a flight, so a click has to be the
// way off it for a pilot working the menus with the mouse.
test('the control list takes the pointer rather than passing it to the flight', () => {
    const rule = styleRule(indexHtml, 'controls-help') ?? '';
    assert.ok(!/pointer-events:\s*none/.test(rule),
        '#controls-help should take the click that collapses it');
    assert.ok(/cursor:\s*pointer/.test(rule),
        'and should read as something to click');
});

// The panel is long enough to scroll, so its headings have to be readable as
// the divisions they are rather than as another row of the list.
test('the settings headings are set apart from the entries under them', () => {
    const heading = styleRules(indexHtml)
        .find(rule => rule.selectors.includes('#settings h3'))?.body ?? '';

    assert.ok(/text-decoration:\s*underline/.test(heading), '#settings h3 should be underlined');
    assert.ok(/text-underline-offset/.test(heading), 'and hold the rule off the text');
    assert.ok(/text-align:\s*left/.test(heading), 'and sit over the left edge of the list it heads');

    const size = heading.match(/font-size:\s*(\d+(?:\.\d+)?)(pt|px)/);
    assert.ok(size, '#settings h3 should set a size of its own');
    const points = size[2] === 'pt' ? Number(size[1]) : Number(size[1]) * 0.75;
    assert.ok(points >= 18, `a heading at ${size[1]}${size[2]} does not read as one`);
});

// Both sets of keys move the cursor, so a card naming only one of them tells a
// pilot who reached for the arrows that the arrows do not work.
test('every card that carries a menu names the arrow keys as well as W/S', () => {
    assert.ok(/↑\/↓/.test(START_HINT), 'the start screen hint should name the arrow keys');

    for (const id of ['paused', 'settings', 'game-modes']) {
        const card = indexHtml.match(new RegExp(`<div id="${id}">([\\s\\S]*?)</div>`));
        assert.ok(card, `index.html should carry the ${id} card`);
        assert.ok(/W\/S/.test(card[1]) && /↑\/↓/.test(card[1]),
            `the ${id} card should name both ways the cursor is moved`);
    }
});

// The browser resolves every import itself, and the modules that pull in
// Three.js are never loaded here, so a path typed wrong in one of those is a
// blank page rather than a failing test. Checking the paths themselves catches
// it without a renderer.
test('every module a script imports is a module that is there', () => {
    for (const { name, source } of scripts) {
        const folder = name.includes('/') ? `${scriptDir}/${name.slice(0, name.lastIndexOf('/'))}` : scriptDir;

        for (const match of source.matchAll(/from\s+'(\.[^']+)'/g)) {
            const target = new URL(match[1], `file:///${folder.replace(/\\/g, '/')}/`);
            assert.ok(existsSync(fileURLToPath(target)),
                `js/${name} imports "${match[1]}", which does not exist`);
        }
    }
});

test('every bare import is one the page maps to a module', () => {
    const mapped = Object.keys(JSON.parse(
        indexHtml.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]
    ).imports);

    for (const { name, source } of scripts) {
        for (const match of source.matchAll(/from\s+'([^'.][^']*)'/g)) {
            const specifier = match[1];
            assert.ok(mapped.some(prefix => specifier === prefix || specifier.startsWith(prefix)),
                `js/${name} imports "${specifier}", which the import map does not resolve`);
        }
    }
});

test('every path the manifest publishes is a module that is there', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const paths = [manifest.main, ...Object.values(manifest.exports ?? {})];

    assert.ok(paths.length > 1, 'the manifest should publish the API entry point');
    for (const path of paths) {
        assert.ok(existsSync(`${root}/${path}`), `the manifest publishes ${path}, which does not exist`);
    }
});

test('the attitude indicator is clipped to the face its marks are drawn on', () => {
    const clip = indexHtml.match(/<clipPath id="attitude-face">\s*<circle[^>]*r="(\d+)"/);
    assert.ok(clip, 'index.html should clip the instrument to a round face');
    assert.equal(Number(clip[1]), FACE_RADIUS, 'the drawn face and the face in js/attitude.js should be one size');
});

// --- The element editor's panel -------------------------------------------

test('the element editor is titled and says what it is listing', () => {
    assert.ok(indexHtml.includes(EDITOR_TITLE), 'the panel should carry its title');
    assert.ok(indexHtml.includes(EDITOR_HEADING), 'and say what the list under it is');
});

test('the panel says how it is worked, including the keys that step a range', () => {
    const panel = indexHtml.slice(indexHtml.indexOf('id="element-editor"'));
    const hint = panel.slice(0, panel.indexOf('</div>'));

    assert.ok(/A\/D/.test(hint), 'the keys that step a range should be named');
    assert.ok(/ESC/.test(hint), 'and the way out of the panel');
});

// A range sits under the element it belongs to, or the list reads as one run
// of rows rather than as elements with their ranges.
test('a range row is drawn in under the element it belongs to', () => {
    assert.ok(styled(indexHtml, '#element-editor-menu li[data-kind="range"]', /padding-left/),
        'a range should be indented under its element');
});

// --- The card the objective is written onto -------------------------------

test('the objective card carries the clock and the pointer the run writes to', () => {
    for (const id of ['game-mode-clock', 'game-mode-pointer']) {
        assert.ok(indexHtml.includes(`id="${id}"`), `index.html is missing id="${id}"`);
    }
});

// A gate the pilot can see is not pointed at, so the line has to be able to be
// off - which means starting off, before the run has said anything.
test('the gate pointer starts off and waits for a gate to point at', () => {
    assert.ok(/display:\s*none/.test(styleRule(indexHtml, 'game-mode-pointer') ?? ''),
        '#game-mode-pointer should start hidden');
});

/**
 * And is raised off a mark on the card, the way the landing breakdown is. The
 * pointer is the last row written on a card that clips from the bottom, so it
 * is the first row the clip reaches - and a display written inline by the run
 * is one no rule can reach, which leaves the row to be sliced through its own
 * glyphs on a screen with no room to draw it whole.
 */
test('the gate pointer is raised off a mark the page can take the row off by', () => {
    assert.ok(/classList\.toggle\('pointing', Boolean\(text\)\)/.test(hudSource),
        "js/hud.js should mark the card while a gate is being pointed at");
    assert.ok(!/modePointerElement\.style\.display/.test(hudSource),
        'and leave the row itself to the page, rather than writing a display onto it');

    assert.equal(declarations(indexHtml, '#game-mode.pointing #game-mode-pointer').get('display'),
        'block', 'and the page should draw the row off that mark');
});

// --- The course on the chart ----------------------------------------------

test('the chart carries the course the minimap draws into', () => {
    for (const id of ['minimap-course', 'minimap-course-line']) {
        assert.ok(indexHtml.includes(`id="${id}"`), `index.html is missing id="${id}"`);
    }
});

// The aircraft is what the chart is for, so a gate is never drawn over it.
test('the course is drawn under the marker rather than over it', () => {
    assert.ok(indexHtml.indexOf('id="minimap-course"') < indexHtml.indexOf('id="minimap-aircraft"'),
        'the course group should come before the marker in the chart');
});

/**
 * The chart and the world both draw the gate the course is waiting on, and a
 * pilot reading one against the other should not find them disagreeing. The
 * hoops are meshes and their module imports Three.js, so the colours it draws
 * them in are read off its source rather than by loading it.
 */
test('a mark on the chart is the colour the hoop it stands for is', () => {
    const rings = readFileSync(fileURLToPath(new URL('../js/rings.js', import.meta.url)), 'utf8');
    const hex = (name) => rings.match(new RegExp(`${name}\\s*=\\s*0x([0-9a-fA-F]{6})`))?.[1];

    const readings = [
        [['minimap-mark'],          'RING_COLOR'],
        [['minimap-mark', 'next'],  'RING_NEXT_COLOR'],
        [['minimap-mark', 'flown'], 'RING_DONE_COLOR']
    ];

    for (const [classes, name] of readings) {
        const color = hex(name);
        assert.ok(color, `js/rings.js should name ${name}`);
        assert.equal(cascaded(indexHtml, classes, 'fill')?.toLowerCase(), `#${color.toLowerCase()}`,
            `a mark carrying .${classes.join('.')} should resolve its fill to ${name}`);
    }
});

// The weight a held mark's outline is drawn at, which is the page's own number
// rather than a figure this file invents: `.minimap-mark.off-map` declares it.
const HELD_MARK_STROKE = 0.9;

/**
 * A mark past the edge of the square is hollowed out, so the fill the reading
 * above is carried by is gone and the stroke has to carry it instead. That is
 * the ordinary reading for a route, whose strips are commonly all held at once:
 * flattened, the leg being flown and the leg still ahead draw identically, and
 * the chart gives a bearing with no leg attached to it.
 */
test('a mark held at the edge of the chart keeps the colour of the hoop it stands for', () => {
    const rings = readFileSync(fileURLToPath(new URL('../js/rings.js', import.meta.url)), 'utf8');
    const hex = (name) => rings.match(new RegExp(`${name}\\s*=\\s*0x([0-9a-fA-F]{6})`))?.[1];

    const readings = [
        [['minimap-mark', 'off-map'],          'RING_COLOR'],
        [['minimap-mark', 'next', 'off-map'],  'RING_NEXT_COLOR'],
        [['minimap-mark', 'flown', 'off-map'], 'RING_DONE_COLOR']
    ];

    // Pinning the held weight to a number of its own would still pass with the
    // unheld weight raised to meet it, and a held mark that draws at the weight
    // of an unheld one is the reading gone whatever either number says. So the
    // pair is read together, and the number below is the one the loop then
    // holds the three readings to.
    const unheld = Number(cascaded(indexHtml, ['minimap-mark'], 'stroke-width'));
    assert.ok(Number.isFinite(unheld), 'an unheld mark should declare a stroke-width to widen over');
    assert.ok(HELD_MARK_STROKE > unheld,
        `a held mark should be drawn wider than the ${unheld} an unheld one carries, `
        + 'rather than at the same weight with no fill to tell them apart');

    for (const [classes, name] of readings) {
        const color = hex(name);
        assert.ok(color, `js/rings.js should name ${name}`);
        assert.equal(cascaded(indexHtml, classes, 'stroke')?.toLowerCase(), `#${color.toLowerCase()}`,
            `a held mark carrying .${classes.join('.')} should resolve its stroke to ${name}, `
            + 'the reading the fill carries inside the square');

        // The hollow has to survive the reading being restored, and it is the
        // reverse of the same cascade question: `.minimap-mark.off-map` ties
        // with `.minimap-mark.next` on specificity and wins only by being
        // written below it.
        assert.equal(cascaded(indexHtml, classes, 'fill'), 'none',
            `a held mark carrying .${classes.join('.')} should stay hollow, `
            + 'which is what says it is past the edge');

        // A hollow mark is drawn by its outline alone, so the outline is what
        // has to be seen: the held rules widen it over the one an unheld mark
        // carries, and the reading is three declarations rather than the two
        // above.
        assert.equal(cascaded(indexHtml, classes, 'stroke-width'), String(HELD_MARK_STROKE),
            `a held mark carrying .${classes.join('.')} should resolve its stroke-width `
            + `to ${HELD_MARK_STROKE}, the weight a mark drawn without a fill needs`);
    }
});

/**
 * The approach marks are boxes turned about the vertical until they lie across
 * the strip, and which way to turn them is a compass question: the renderer
 * turns a model by `headingToYaw`, and a bearing in plain radians is the mirror
 * of that. Written out by hand it puts the threshold bar and the whole lead-in
 * on the wrong diagonal of every strip that is not laid north to south.
 *
 * The module imports Three.js, so this is read off its source the way the ring
 * colours above are.
 */
test('the approach marks are turned the way the aircraft is turned', () => {
    const guidance = readFileSync(fileURLToPath(new URL('../js/guidance.js', import.meta.url)), 'utf8');

    assert.match(guidance, /import\s*\{[^}]*headingToYaw[^}]*\}\s*from\s*'\.\/units\.js'/,
        'js/guidance.js should take the conversion from js/units.js');
    assert.match(guidance, /const\s+facing\s*=\s*headingToYaw\(/,
        'and turn its marks by it rather than by the bearing in radians');
    assert.ok(!/plan\.heading\s*\*\s*Math\.PI\s*\/\s*180/.test(guidance),
        'a bearing converted by hand here is the compass frame written out a second time');
});

/** The effects layer, read off its source: it imports Three.js like the rest. */
const weatherSource = readFileSync(
    fileURLToPath(new URL('../js/weather.js', import.meta.url)), 'utf8'
);

/**
 * The same source with the prose taken out of it, for the claims that are
 * about what a module does not do.
 *
 * A module that explains what it deliberately left behind names the thing it
 * left behind, so a bare search of the file finds the word in the paragraph
 * saying it is gone and reports it as present. The code is where the claim
 * lives; the comment is where it is argued.
 */
const code = (source) => source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

/**
 * The three things the weather layer was lifted onto rather than lifted with,
 * each of them a place the branch it came from had an answer this world has a
 * better one for. All three are the same shape of mistake if they come back:
 * the layer goes on working and draws a sky that disagrees with the one the
 * rest of the world is lit by.
 *
 * Read off the source because the module imports Three.js and cannot be
 * constructed in Node, the way the ring colours and the approach marks above
 * are.
 */
test('the weather is drawn in the hour this world runs rather than in a switch', () => {
    assert.match(weatherSource, /import\s*\{[^}]*celestialAt[^}]*\}\s*from\s*'\.\/weather-math\.js'/,
        'js/weather.js should place the sky body by the arc the light walks');
    assert.match(weatherSource, /celestialAt\(/, 'and actually call it');

    const drawn = code(weatherSource);

    assert.ok(!/KEY_LIGHT_POSITION|keyPosition/.test(drawn),
        'a fixed light position here is the day-or-night switch back again');
    assert.ok(!/STYLE\b|weather-style/.test(drawn),
        'and nothing of the resolved style module on the branch travels');
    assert.ok(!/tone|tint/i.test(drawn),
        'the tone tint is dropped entirely: the colour here is the colour of the hour');
});

/**
 * The condition is a setting rather than a constant, which is the whole reason
 * the branch's surface was judged unfinished: it was `export const WEATHER`
 * hand-edited in the module and resolved once at import, with no setter and
 * nothing a panel could reach.
 */
test('the weather condition is asked for rather than written into the module', () => {
    assert.match(weatherSource, /setPrecipitation\s*\(/,
        'js/weather.js should take the condition from a caller');
    assert.ok(!/^export const WEATHER\b/m.test(weatherSource),
        'and hold none of its own');

    const main = scripts.find(entry => entry.name === 'main.js').source;
    assert.match(main, /setPrecipitation\(flownWeather\(named, currentOption\(this\.settings, WEATHER_OPTION\)\)\)/,
        'and js/main.js should hand it the world\'s own condition, falling back to whatever the settings panel is on');
});

/**
 * The layer brings no assets with it. The branch loaded three svgs through a
 * `TextureLoader` with a fallback blob for when one was missing - which is a
 * loader, a fallback and three files to deploy, for three shapes a canvas can
 * draw. Everything else in this world is generated rather than placed, and a
 * weather layer that shipped files would be the one exception.
 */
test('the weather textures are drawn rather than loaded', () => {
    assert.match(weatherSource, /createElement\('canvas'\)/,
        'js/weather.js should draw its textures');
    assert.ok(!/TextureLoader|\.svg|\.png/.test(weatherSource),
        'and load nothing, so there is no asset to fail to load');
});

/**
 * Half the deck is drawn mirrored, and a sprite's scale is not where that can
 * be said. The sprite shader reads a sprite's size out of its own model matrix
 * as `length(vec3(modelMatrix[0].xyz))`, so a negative width arrives positive
 * and the flip is spent on nothing: `sprite.scale.set(cloud.width *
 * cloud.facing, ...)` drew 95 copies of one unmirrored shape, which is the
 * outcome `createCloudDeck`'s own comment says the flip exists to prevent.
 *
 * `test/weather-math.test.js` pins the deck data and cannot see this - a
 * `facing` of `-1` is there in the arrangement either way - so the claim is
 * read off the renderer, and whether the sky then stops reading as one repeated
 * shape is settled on a screenshot rather than here.
 */
test('the cloud deck is mirrored by the texture it is drawn from, not by its scale', () => {
    const [built] = weatherSource.match(/\n {4}addClouds\(\) \{[^]*?\n {4}\}/) ?? [];
    assert.ok(built, 'js/weather.js should declare the deck builder as a method');

    assert.ok(!/scale\.set\([^)]*facing/.test(built),
        'a sprite mirrored by its scale is a sprite not mirrored at all');
    assert.match(built, /cloudTexture\(mirrored\)|cloudTexture\(true\)/,
        'so one of the deck materials should carry a mirrored texture');
    assert.match(built, /new THREE\.Sprite\(this\.cloudMaterials\[[^\]]*cloud\.facing/,
        'and the facing should pick which material a cloud is drawn with');

    // Bounded to the function and then to the branch, for the same reason the
    // spans above are. Read over the whole module this was satisfied by a
    // `ctx.scale(-1, 1)` anywhere in it: the flip could be lifted out of
    // `cloudTexture` into `streakTexture`, which leaves every cloud drawn
    // unmirrored - the bug this test exists for - with the suite green.
    const [drawn] = weatherSource.match(/\nfunction cloudTexture\([^]*?\n\}/) ?? [];
    assert.ok(drawn, 'js/weather.js should declare the cloud texture as a function of its own');
    assert.match(drawn, /if \(mirrored\) \{[^}]*ctx\.scale\(-1, 1\)/,
        'and draw the mirror on the canvas under that flag, which is where it survives');

    // Two materials are two places every per-frame write has to reach. Each
    // writer wrote to the one material there was, and either left behind is
    // half a deck at the wrong density or lit by the wrong hour.
    //
    // The method name is anchored to a declaration rather than matched loose,
    // because `update` calls both of these: a span opened on the call site runs
    // to the end of `update` and holds neither body.
    //
    // And the write is read as the collection rather than as the name: a bare
    // `/this\.cloudMaterials/` is satisfied by `this.cloudMaterials[0]`, which
    // is the one-material bug back again under the plural name.
    for (const [method, what] of [['setPrecipitation', 'the condition'], ['updateClouds', 'the hour']]) {
        const [body] = weatherSource.match(new RegExp(`\\n {4}${method}\\([^]*?\\n {4}\\}`)) ?? [];
        assert.ok(body, `js/weather.js should declare ${method} as a method`);
        assert.match(body, /this\.cloudMaterials(?!\s*\[)/,
            `${what} should be written to every material rather than to one of them`);
    }
});

/**
 * The doc block above `anchor` in `source`, taken as the last one to open
 * before it. Comments are the one part of a module nothing else here reads,
 * which is how the deck's own note on cost came to carry a figure nothing
 * measures.
 */
function docAbove(source, anchor) {
    const at = source.indexOf(anchor);
    assert.ok(at > 0, `${anchor} should be in the source being read`);

    const blocks = source.slice(0, at).match(/\/\*\*[^]*?\*\//g) ?? [];
    return blocks.at(-1) ?? '';
}

/**
 * The second cloud material was costed at "one more draw call for the deck",
 * which is not a figure this renderer supports. A sprite is pushed into the
 * render list as an object of its own and drawn with its own call, so the deck
 * costs a call for every cloud in frame whether the sprites share one material
 * or two: read off `renderer.info.render` on the running page, a 95-cloud storm
 * held whole in frame drew 95 calls over one material and 95 over two. What the
 * second one costs is material changes - the deck is transparent and so sorted
 * back to front, and with `facing` drawn at random the two interleave, which
 * came out at 43 changes over the 94 steps of one sorted deck.
 *
 * Both directions of that matter to a reader sizing a third texture: the call
 * count is already the cloud count and will not grow, and the bindings do.
 */
test('the second cloud material is costed as the bindings it is, not as a draw call', () => {
    const doc = docAbove(weatherSource, '\n    addClouds() {');

    assert.match(doc, /cost/, 'the deck builder should say what its second material costs');
    assert.ok(!/draw call for the deck/.test(doc),
        'and not count it as a draw call, which every sprite already is on its own');
    assert.match(doc, /binding|material change/,
        'but as the material changes a sorted, interleaved deck costs');
    assert.match(doc, /call of its own|its own call|a call for every cloud|a call a cloud/,
        'and say what a call belongs to, which is a sprite rather than a deck');
});

/**
 * Built to the worst weather and drawn down to the weather in force. The other
 * way round - building for the condition it was handed - means throwing the
 * sprites away and building 5200 more on the frame a pilot asks for a storm,
 * which is a stall in mid-flight to save a few hundred kilobytes.
 */
test('the weather is built once and drawn down to the condition in force', () => {
    // Every claim here is bounded to the method it is about, the way the spans
    // in `test/input-map.test.js` are: a method body read past its own closing
    // brace is the whole module tested against a claim about one function.
    //
    // Two of them were not, and each passed on text that was not the code it
    // named. `/PRECIPITATION_MOST/` over the whole source matched the import
    // and the constructor, so `addRain` could size the instanced mesh with a
    // literal 5200 - the one regression this test's own comment names - and
    // stay green. `/this\.rain\.count\s*=/` matched the `this.rain.count === 0`
    // guard in `updateRain`, so the assignment it was written for could be
    // deleted and stay green with it. A pattern that matches a comparison when
    // it means an assignment, or a name when it means a figure, is a pattern
    // bounded to the module rather than to the statement.
    const [opens] = weatherSource.match(/constructor\(scene[^]*?\n {4}\}/) ?? [];
    assert.ok(opens, 'js/weather.js should build the layer in its constructor');
    assert.match(opens, /createCloudDeck\(PRECIPITATION_MOST\.clouds\)/,
        'js/weather.js should size the deck to the worst weather there is');
    assert.match(opens, /createDrops\(PRECIPITATION_MOST\.rainDrops\)/,
        'and the rain box with it');

    const [built] = weatherSource.match(/\n {4}addRain\(\) \{[^]*?\n {4}\}/) ?? [];
    assert.ok(built, 'js/weather.js should declare the rain builder as a method');
    assert.match(built, /const count\s*=\s*PRECIPITATION_MOST\.rainDrops\s*;/,
        'and draw as many instances as the worst weather asks for');
    assert.match(built, /new THREE\.InstancedMesh\([^)]*,\s*count\)/,
        'which is the figure the mesh is built with rather than one of its own');

    const [set] = weatherSource.match(/setPrecipitation\(id[^]*?\n {4}\}/) ?? [];
    assert.ok(set, 'js/weather.js should declare the condition setter as a method');
    assert.match(set, /this\.rain\.count\s*=\s*Math\.min\(\s*precip\.rainDrops\s*,/,
        'and draw the rain down to the count the condition asks for');
    assert.ok(!/new THREE\./.test(set),
        'changing the condition mid-flight should build nothing');
});

/**
 * A strike is weather rather than an hour. `applyDaylight` hands back the
 * light in force and the water glints by what it hands back, so a flash folded
 * into it would have a lake sparkling off lightning at midnight.
 */
test('a lightning flash lights the sky without becoming the hour', () => {
    const sky = readFileSync(fileURLToPath(new URL('../js/sky.js', import.meta.url)), 'utf8');

    assert.match(sky, /import\s*\{[^}]*flashedSky[^}]*\}\s*from\s*'\.\/weather-math\.js'/,
        'js/sky.js should take the flash arithmetic from the pure module');
    assert.match(sky, /flashedSky\(light\.sky,\s*flash\)/, 'and wash the sky with it');
    assert.match(sky, /flashedAmbient\(light\.ambient\.intensity,\s*flash\)/,
        'and the fill light with it');

    assert.ok(!/light\.daylight\s*[*+]|flashedDaylight/.test(sky),
        'but never the daylight, which is what the water reads');
});

/**
 * The pads take a fixed band off the bottom of the screen and paint over
 * everything in it at z-index 130. The floated readouts were dropped to 180
 * to clear the two instruments above them and nothing said where they had to
 * stop, so on every screen a phone gives held sideways they ran into that
 * band and the last of them ran off the bottom edge entirely.
 *
 * The height is declared now, which is what lets it be checked at all: the
 * content's own height is nowhere in the stylesheet.
 */
test('the floated readouts stop before the band the pads take', () => {
    const band = padBandDepth(indexHtml);
    assert.ok(Number.isFinite(band), 'the depth of the pad band should be readable off the page');

    const top   = pixels(indexHtml, '#hud.floated', 'top');
    const bound = pixels(indexHtml, '#hud.floated', 'max-height');
    const clips = declarations(indexHtml, '#hud.floated').get('overflow');

    assert.ok(Number.isFinite(bound),
        'the floated readouts need a declared height, or nothing can say where they end');
    assert.equal(clips, 'hidden', 'and it has to bind, or it is a number rather than a bound');

    assert.ok(top + bound <= SHORTEST_STACKED - band,
        `the stacked readouts run to ${top + bound}px and the pads start at `
      + `${SHORTEST_STACKED - band}px on the shortest screen they are drawn at`);
});

/**
 * Below that height the stack cannot fit however it is written, so the page
 * takes over with a media query. The breakpoint and the bound above have to
 * be the same number seen from either side: a gap between them is a run of
 * screen heights where neither arrangement holds.
 */
test('the short-screen readouts take over exactly where the stacked ones stop', () => {
    const short = media(indexHtml, '(max-height: 540px)');
    assert.ok(short, 'index.html should carry the short-screen rules for the readouts');

    const breakpoint = Number(indexHtml.match(/@media \(max-height: (\d+)px\)/)?.[1]);
    assert.equal(breakpoint, SHORTEST_STACKED - 1,
        'the query should start one pixel below the shortest screen the stack holds on');

    // Compact, and clear of the pads on the shortest screen a phone gives -
    // which is the one the stacked block cannot be made to fit.
    const band  = padBandDepth(indexHtml);
    const top   = pixels(indexHtml, '#hud.floated', 'top');
    const bound = pixels(short, '#hud.floated', 'max-height');

    assert.ok(Number.isFinite(bound), 'the compact readouts need a declared height too');
    assert.ok(bound < pixels(indexHtml, '#hud.floated', 'max-height'),
        'and a smaller one, or the query has changed nothing');
    assert.ok(top + bound <= SHORTEST_PHONE - band,
        `the compact readouts run to ${top + bound}px and the pads start at `
      + `${SHORTEST_PHONE - band}px on the shortest phone`);

    assert.equal(declarations(short, '#hud.floated .hud-secondary').get('display'), 'none',
        'the two readouts that are not flown on are what the compact block drops');
});

/**
 * Shorter again and the readouts leave the left column for the band between
 * the two pad clusters, which is the one part of a short screen nothing else
 * has claimed. Both ends of that band belong to a cluster, so the block has
 * to start past one and stop before the other.
 */
test('the readouts moved to the bottom band stay between the two pad clusters', () => {
    const sideways = media(indexHtml, '(max-height: 540px) and (min-width: 500px)');
    assert.ok(sideways, 'index.html should say where the readouts go on a phone held sideways');

    const reach = clusterReach(indexHtml);
    assert.ok(Number.isFinite(reach), 'how far a cluster reaches in should be readable off the page');

    for (const edge of ['left', 'right']) {
        const inset = pixels(sideways, '#hud.floated', edge);
        assert.ok(Number.isFinite(inset), `the block should declare its ${edge} edge`);
        assert.ok(inset >= reach,
            `the readouts start ${inset}px from the ${edge} and that cluster reaches ${reach}px in`);
    }

    assert.equal(declarations(sideways, '#hud.floated').get('top'), 'auto',
        'and come off the top edge they were hung from, or they are in two places at once');
});

/**
 * The objective card is centred and the pads are not, so it cleared them for
 * as long as it only carried an instruction: its rows are narrow enough to
 * pass between the clusters. The landing breakdown is wider and lower, and
 * the pads paint over it, so the reading of a landing was read off from
 * behind a thumb at each end.
 */
test('the floated card is lifted clear of the band the pads take', () => {
    const narrow = media(indexHtml, '(max-width: 640px)');
    assert.ok(narrow, 'index.html should say where the card goes on a screen the pads cross');

    const band = padBandDepth(indexHtml);
    const lift = pixels(narrow, '#game-mode.floated', 'bottom');

    assert.ok(Number.isFinite(lift), 'the lifted card should be placed in pixels');
    assert.ok(lift >= band, `the card sits ${lift}px up and the pads reach ${band}px up`);

    // Lifted that far it lands in the column the readouts were dropped into,
    // so what it is bounded against is the underside of that stack rather
    // than the top of the screen. Bounded to the screen it cleared the pads
    // and covered three of the four values a pilot flies on instead.
    const stack = pixels(indexHtml, '#hud.floated', 'top')
                + pixels(indexHtml, '#hud.floated', 'max-height');
    const bound = declarations(narrow, '#game-mode.floated').get('max-height');
    const under = Number(bound?.match(/^calc\(100vh - (\d+)px\)$/)?.[1]);

    assert.ok(Number.isFinite(under),
        'the card should be bounded to the room it has, so it clips rather than overflows');
    assert.ok(under >= lift + stack,
        `the card is bounded to ${under}px off the screen and the band and the stacked `
      + `readouts above it come to ${lift + stack}px`);
    assert.equal(declarations(narrow, '#game-mode.floated').get('overflow'), 'hidden');

    // And it lands over the readouts wherever it lands, so it has to be read
    // as one card rather than as two overlays through each other.
    const alpha = (rule) => Number(declarations(indexHtml, rule).get('background')
        ?.match(/rgba\([^)]*,\s*([\d.]+)\)/)?.[1]);

    assert.ok(alpha('#game-mode.floated') > alpha('#game-mode'),
        `the floated card reads at ${alpha('#game-mode.floated')} over the readouts `
      + `and the placed one at ${alpha('#game-mode')}`);
});

/**
 * The lift and the drop were each placed well and neither was placed against
 * the other. The card is opaque and draws at 120 against the readouts' 100,
 * so where the two meet it is the card that is read and the readouts that are
 * lost - which is why the card's own lines were correct while three of the
 * four values a pilot flies on were behind it.
 *
 * Every other check in this file measures one overlay against the pads. This
 * one measures the two of them against each other, at the sizes they were
 * actually driven at, which is the check neither release made.
 */
test('the card and the readouts are never given the same band of the screen', () => {
    assert.ok(Number.isFinite(CARD_CLEARS_STACK),
        'the page should say what width the card passes the stack at');

    for (const screen of MEASURED_SCREENS) {
        const size = `${screen.width}x${screen.height}`;
        const card = verticalBand(indexHtml, ['#game-mode', '#game-mode.floated'], screen);
        const readouts = verticalBand(indexHtml, ['#hud', '#hud.floated'], screen);

        assert.ok(card, `the card should be placed and bounded in pixels at ${size}`);
        assert.ok(readouts, `and so should the readouts it shares the screen with at ${size}`);

        // Past the width the card's left edge passes their right edge at, the
        // two are beside each other rather than one over the other, and a
        // band measured down the screen says nothing about whether they meet.
        const apart = screen.width > CARD_CLEARS_STACK && !sharesTheLane(indexHtml, screen);

        assert.ok(card.to <= readouts.from || readouts.to <= card.from || apart,
            `at ${size} the card takes ${card.from}px to ${card.to}px and the readouts `
          + `${readouts.from}px to ${readouts.to}px`);
    }
});

/**
 * On a screen too short for the stack the readouts go in the band between the
 * pad clusters, and the card was centred on that same band. So on a phone held
 * sideways - which js/tilt-controls.js calls the ordinary way this is flown -
 * it is the card that leaves, for the lane the readouts have just left: hung
 * from the top of it, narrowed to it, and stopping where the band begins.
 */
test('the card takes the lane the readouts left on a phone held sideways', () => {
    const sideways = media(indexHtml, '(max-height: 540px) and (min-width: 500px)');
    assert.ok(sideways, 'index.html should say where the card goes on a phone held sideways');

    const lane = pixels(sideways, '#hud.floated', 'left');
    const width = declarations(sideways, '#game-mode.floated').get('max-width');
    const gap = Number(width?.match(/^calc\(100vw - (\d+)px\)$/)?.[1]);

    assert.equal(declarations(sideways, '#game-mode.floated').get('bottom'), 'auto',
        'the card comes off the bottom middle, which is the band the readouts were given');
    assert.ok(Number.isFinite(pixels(sideways, '#game-mode.floated', 'top')),
        'and is hung from the top edge instead, in pixels');

    assert.ok(Number.isFinite(gap), 'the card should be narrowed to the lane it is hung in');
    assert.equal(gap, lane * 2,
        `the card is held ${gap / 2}px off each edge and the readouts ${lane}px`);
    assert.equal(declarations(sideways, '#game-mode.floated').get('min-width'), '0',
        'the 260 it asks for is wider than that lane on a 568 pixel screen, so it gives it up');

    // The lane is what keeps the card off the two instruments, whatever the
    // screen is: the ladder is inside one end of it and the chart the other.
    const ladder = pixels(indexHtml, '#attitude.floated', 'left')
                 + pixels(indexHtml, '#attitude.floated', 'width');
    const chart  = pixels(indexHtml, '#minimap', 'right') + pixels(indexHtml, '#minimap', 'width');

    assert.ok(lane >= ladder, `the lane starts at ${lane}px and the ladder ends at ${ladder}px`);
    assert.ok(lane >= chart, `and the chart reaches ${chart}px in from the other edge`);

    // And the notice is above it rather than behind it. The card is centred,
    // so on every width below 804 its left edge is inside the notice.
    const notice = pixels(sideways, '#audio-muted.floated', 'top');
    assert.ok(pixels(sideways, '#game-mode.floated', 'top') > notice,
        `the card is hung at ${pixels(sideways, '#game-mode.floated', 'top')}px and the `
      + `notice at ${notice}px`);
});

/**
 * Bounded to the room the readouts are not using, the card holds what it says
 * in flight and not a landing read off it, which is five lines more. So for
 * the moment the breakdown is up the readouts stand down and the card has the
 * column - the same trade the LANDED notice already makes, and the same
 * reason: an aircraft stopped on the strip reads zero knots and the strip's
 * own elevation, so of the two it is the stack with nothing to say.
 */
test('the readouts stand down for the landing the card is reading off', () => {
    assert.ok(/classList\.toggle\('reporting', breakdown\)/.test(hudSource),
        'js/hud.js should mark the card while a landing is being read off it');
    assert.ok(/showsLandedNotice\(landed, breakdown\)/.test(hudSource),
        'off the one reading the notice steps aside for, rather than a second one of its own');

    const stoodDown = styleRules(indexHtml).find(rule =>
        rule.selectors.some(selector => /#game-mode\.floated\.reporting\s*~\s*#hud\.floated/.test(selector)));
    assert.ok(stoodDown, 'and the page should stand the readouts down for that mark');
    assert.equal(new Map((stoodDown.body ?? '').split(';')
        .map(part => part.split(':').map(piece => piece.trim()))).get('visibility'), 'hidden',
        'by visibility rather than display, which the run writes inline and a rule cannot reach');

    // And the card is given the column it just freed, or standing the stack
    // down has cost the readouts something and bought the breakdown nothing.
    for (const screen of MEASURED_SCREENS.filter(screen => standsDown(indexHtml, screen))) {
        const flying = verticalBand(indexHtml, ['#game-mode', '#game-mode.floated'], screen);
        const reading = verticalBand(indexHtml,
            ['#game-mode', '#game-mode.floated', '#game-mode.floated.reporting'], screen);

        assert.ok(reading && reading.to - reading.from > flying.to - flying.from,
            `at ${screen.width}x${screen.height} the card is bounded to `
          + `${reading ? reading.to - reading.from : null}px reading a landing off and `
          + `${flying.to - flying.from}px flying`);
    }
});

/**
 * The trade is only worth making where there is something to trade for. Written
 * outside every media query, the rule fired wherever the pads were out - and on
 * a tablet flown from the glass at 1024x768 the card sits at x 382..642 against
 * readouts at x 20..228, so the two never meet. The whole stack, AIRSPEED
 * through CAMERA, went invisible for the length of a breakdown and came back
 * with nothing gained, on every screen the card had already passed it on.
 *
 * So the stand-down is scoped to the screens the card is bounded against the
 * stack on, which is what it is paying for, and the two have to be the same
 * screens rather than nearly the same ones.
 */
test('the readouts only stand down where the card is bounded against them', () => {
    for (const screen of MEASURED_SCREENS) {
        const size = `${screen.width}x${screen.height}`;
        const meets = cardMeetsReadouts(indexHtml, screen);

        assert.equal(standsDown(indexHtml, screen), meets,
            meets
                ? `at ${size} the card takes the readouts' band and they do not stand down`
                : `at ${size} the readouts stand down and the card was never over them`);
    }
});

/**
 * Whatever else it does, the card stops somewhere on every screen it is drawn
 * on. An overlay with no declared height is one nothing on the page can be
 * placed against - the content's own height is nowhere in the stylesheet - so
 * an unbounded card reads as clear of everything by being unmeasurable, which
 * is how a tablet ended up with the one arrangement no check could see.
 */
test('the card is bounded on every screen the pads are out on', () => {
    for (const screen of MEASURED_SCREENS) {
        const size = `${screen.width}x${screen.height}`;
        const box = resolved(indexHtml, ['#game-mode', '#game-mode.floated'], screen);

        assert.ok(length(box.get('max-height'), screen, box) !== null,
            `the card should declare where it stops at ${size}`);
        assert.equal(box.get('overflow'), 'hidden',
            `and bind it at ${size}, or it is a number rather than a bound`);
    }
});

/**
 * The card clips from the bottom, and the bound it clips at was a count taken
 * off the screen while its rows are whatever height the type comes to. The two
 * do not line up: on 320x460 the clip landed seven pixels into
 * `FINAL  ·  STAGE 1 OF 4` and cut the bottom five off it square, which reads
 * as a rendering fault rather than as a card that stops. The other screens
 * were clean by luck rather than by rule, which is the other half of it.
 *
 * So every row the card carries is either drawn whole or taken off, and what
 * makes that true is the bound being at least the rows left on the card rather
 * than a number that happens to fall between two of them. Tightening the count
 * would not have done it on its own: the card's bottom padding is not space
 * the row under it respects, so a bound landing on a row boundary still slices
 * the row after it.
 */
test('the card stops between its rows rather than part way down one', () => {
    const edges = declarations(indexHtml, '#game-mode').get('--card-edges');
    assert.ok(edges?.endsWith('px'), 'the card should declare what its own border and padding come to');

    for (const screen of MEASURED_SCREENS) {
        for (const state of CARD_STATES) {
            const size = `${screen.width}x${screen.height}`;
            const box = resolved(indexHtml, state.selectors, screen);
            const bound = length(box.get('max-height'), screen, box);

            assert.ok(bound !== null, `the card should be bounded at ${size} ${state.reading}`);

            const drawn = state.rows.filter(row =>
                resolved(indexHtml, row.shown, screen).get('display') !== 'none');
            const rows = drawn.reduce((total, row) => total + Number(box.get(row.height).slice(0, -2)),
                Number(edges.slice(0, -2)));

            assert.ok(bound >= rows,
                `at ${size} ${state.reading} the card is bounded to ${bound}px and the `
              + `${drawn.length} rows it still carries come to ${rows}px`);
        }
    }
});

/**
 * And the rows are written inside what they were measured at.
 *
 * The bound above is only as good as the claim that a declared row height is
 * the height that row draws at, and that claim was made against the lines the
 * card was carrying on the day it was measured. A mode with a longer name, or
 * an objective that runs a few characters further, wraps a row past the height
 * declared for it - and the clip lands part way down a row again, with nothing
 * in the stylesheet or the check above able to see it.
 *
 * So the lengths are held here, and every line the card can be asked for is
 * counted against them: the modes and their stages as declared, each gate of
 * each course, the notice a missed gate puts up, the report a finished stage
 * puts up, the clock, and the pointer at the widest reading each can write.
 */
test("the card's rows are written inside the lines they were measured at", () => {
    const lines = { name: [], objective: [], status: [], clock: [], pointer: [] };

    // The clock at the widest a stage can write it - a stage past ten minutes,
    // which is two characters wider than one under it - and the empty shape a
    // stage nobody has flown out leaves. Then the same clock on a route, which
    // writes the budget where the time to beat goes.
    lines.clock.push(formatStageClock(5999.9, 5999.9), formatStageClock(0, null),
                     formatStageClock(5999.9, null, 1), formatStageClock(5999.9, null, 0));
    lines.objective.push(stageReport({ time: 599.9, best: true }),
                         stageReport({ time: 599.9, best: false }));

    for (const mode of GAME_MODES) {
        lines.name.push(mode.label);
        lines.objective.push(mode.goal);

        const state = createRunState();
        startRun(state, mode.id);
        lines.objective.push(runObjective(state));

        // Walk the whole run: every stage, and inside each of them every step
        // the stage counts off, because the stage number and the step number
        // are both written into the status line and both grow as the run goes
        // on. A course counts gates and a route counts legs; the rest count one
        // thing once.
        for (let stage = 0; stage < mode.stages.length; stage++) {
            const { total } = stageProgress(state);

            for (let step = 0; step <= total; step++) {
                lines.status.push(`${currentStage(state).label}  ·  ${runStatus(state)}`);
                lines.objective.push(missNotice(state));

                // The lines the newer modes write into that same row. A
                // circuit and a survey write a brief there that changes with
                // every leg and every landmark, and all three write a notice
                // when something has just gone wrong - so each is collected at
                // every step rather than once per mode.
                const world = worldFor(state);
                lines.objective.push(runBrief(state, world));
                lines.objective.push(faultNotice(state, missedBy({ inside: false, under: false, within: false })));

                const landmark = world.landmarks[step];
                if (landmark) {
                    for (const bad of outsideWindow(landmark)) {
                        lines.objective.push(shotNotice(landmark, shotFault(bad.shot, landmark)));
                    }
                }

                const leg = world.circuit[step];
                if (leg) {
                    const pattern = createPatternState();
                    const flown = completeLeg(pattern, leg, stageReaches(state));
                    lines.objective.push(legNotice(flown));

                    // And the line that ends a circuit, which is the one notice
                    // written for two readings and so the one most likely to run
                    // past the row. An unflown leg reads as a perfect hundred,
                    // which is the widest either number gets.
                    lines.objective.push(circuitNotice(flown, patternScore(pattern)));
                }

                lines.pointer.push(formatRunPointer({
                    // The arrow a mode's pointer carries, which a briefing does
                    // not: it is a bearing the pilot was given rather than a
                    // needle, and measuring it with a glyph it never writes
                    // would be measuring a row nothing puts on the screen.
                    arrow: mode.objective === SEARCH_OBJECTIVE
                        ? '' : GATE_ARROWS[GATE_ARROWS.length - 1],
                    label: pointerLabel(mode, state, total),
                    index: Math.max(0, total - 1),
                    bearing: 359,
                    distance: 10000
                }));
                if (step < total) countOff(mode, state, step);
            }

            recordLanding(state);
            advanceStage(state);
        }

        // And the line a finished run leaves on the card.
        lines.status.push(runStatus(state));
    }

    for (const [row, ceiling] of Object.entries(CARD_LINE_CEILINGS)) {
        const longest = lines[row].reduce((worst, line) => line.length > worst.length ? line : worst, '');
        assert.ok(longest.length <= ceiling,
            `the card's ${row} row was measured at ${ceiling} characters and is asked for `
          + `${longest.length}: \`${longest}\``);
    }
});

/**
 * And the card is as wide as the row heights were measured at, wherever a
 * bound is written out of them.
 *
 * The two checks above rest on one thing neither of them states: that a row
 * has 218 pixels to be written in, which is the card at its 260 pixel minimum.
 * Both the `--card-*` heights and the line ceilings were measured there. Give
 * a row less room than that and it wraps further than the height declared for
 * it, and a bound summed from those heights lands part way down a row again -
 * with the checks above still passing, because neither of them looks at how
 * wide the card is.
 *
 * The card is not always 260. `@media (max-height: 540px) and (min-width:
 * 500px)` hangs it in the lane between the pad clusters instead, drops
 * `min-width` to 0 and caps it at `calc(100vw - 344px)`: 156 pixels at 500
 * across, 224 at 568. That is well under what the rows were measured at, and
 * the reason nothing is sliced there is that the same rule bounds the card by
 * the room it has - `calc(100vh - 218px)` - rather than by adding its rows up.
 * The two arrangements are safe for opposite reasons, and what keeps them safe
 * is that they never mix.
 *
 * So: a bound summed from rows may only be used where the card is still at
 * least as wide as those rows were measured at. A lane rule given a row-summed
 * bound, or a row-summed screen that stopped asking for 260, fails here rather
 * than in a browser.
 */
test('the card is as wide as its rows were measured at wherever a bound is summed from them', () => {
    // The width the `--card-*` heights and the line ceilings above were both
    // read at, which is the card's own minimum.
    const MEASURED_AT = 260;

    // A bound written as a sum of the card's own rows, rather than as a count
    // of pixels or as the room left on the screen. The three forms are what
    // `length` already tells apart; this asks which of them was used.
    const summedFromRows = value =>
        /^calc\(\s*var\(--card-[\w-]+\)(\s*\+\s*var\(--card-[\w-]+\))*\s*\)$/
            .test((value ?? '').replace(/\s+/g, ' '));

    // The screens the two arrangements meet across: the ones every other check
    // measures, and enough of the lane band to cover where the cap binds
    // hardest. 500x400 is the narrowest the lane rule reaches, where the card
    // comes to 156 and a row has 114 pixels rather than 218.
    const screens = [
        ...MEASURED_SCREENS,
        { width: 500, height: 400 },
        { width: 540, height: 400 },
        { width: 600, height: 380 },
        { width: 660, height: 500 },
        { width: 480, height: 400 },
        { width: 640, height: 545 }
    ];

    for (const screen of screens) {
        for (const state of CARD_STATES) {
            const size = `${screen.width}x${screen.height}`;
            const box = resolved(indexHtml, state.selectors, screen);
            if (!summedFromRows(box.get('max-height'))) continue;

            const floor = box.get('min-width');
            assert.ok(floor?.endsWith('px'),
                `at ${size} ${state.reading} the card is bounded by adding its rows up, so it `
              + `should declare a width to hold them in - it declares \`${floor}\``);

            assert.ok(Number(floor.slice(0, -2)) >= MEASURED_AT,
                `at ${size} ${state.reading} the card is bounded by adding its rows up, and `
              + `those rows were measured on a card ${MEASURED_AT}px wide - but the card is `
              + `held to ${floor} here, so a row has less room than it was measured with and `
              + `wraps past the height the bound is summed from`);
        }
    }
});

// The card is lifted by the same flag that floats the overlays the pads took
// the corner from, because it is the same condition: the pads are out.
test('the card is floated by the run that floats the rest of them', () => {
    const main = readFileSync(fileURLToPath(new URL('../js/main.js', import.meta.url)), 'utf8');
    const floated = [...main.matchAll(/overlays\.(\w+)\.classList\.toggle\('floated', pads\)/g)]
        .map(match => match[1]);

    assert.ok(floated.includes('objective'),
        'js/main.js should float the objective card with the pads, as it does the others');
    for (const overlay of ['attitude', 'muted', 'hud']) {
        assert.ok(floated.includes(overlay), `and go on floating ${overlay}`);
    }
});

// --- Typing a number into a panel row --------------------------------------

/**
 * Three of the keys a figure answers are keys the panels already mean something
 * by: Enter chooses a row, Escape closes the panel, and Backspace closes it too.
 * So a row being typed into has to read the press before the panel does, or the
 * first Enter at a figure closes nothing and sets nothing.
 *
 * js/main.js imports Three.js, so the order is read off its source the way the
 * rest of what it does with a panel is.
 */
const mainSource = readFileSync(fileURLToPath(new URL('../js/main.js', import.meta.url)), 'utf8');
import { FIELD_STEP_KEYS } from '../js/panel-view.js';
const panelViewSource = readFileSync(fileURLToPath(new URL('../js/panel-view.js', import.meta.url)), 'utf8');

const TYPING_HANDLERS = [
    ['onSettingsKey', 'typedSettingRow(this.settings)', 'applyTypedSettingKey', 'beginTypedSetting'],
    ['onEditorKey',   'typedEditorRow(this.editor)',    'applyTypedEditorKey',  'beginTypedEditorValue']
];

test('a row being typed into reads a key before the panel it is on does', () => {
    for (const [handler, showing, apply, begin] of TYPING_HANDLERS) {
        const body = mainSource.match(new RegExp(`${handler}\\(e\\)\\s*\\{[\\s\\S]*?\\n    \\}`));
        assert.ok(body, `js/main.js should read keys in ${handler}`);

        const typing = body[0].indexOf(showing);
        const close  = body[0].search(/is(?:Settings|Editor)CloseKey\(e\.code\)/);
        const menu   = body[0].indexOf('isMenuKey(e.code)');

        assert.ok(typing >= 0, `${handler} should ask whether a row is being typed into`);
        assert.ok(body[0].includes(`${apply}(`), 'and hand the press to the figure');
        assert.ok(close > typing,
            `${handler} reads the key that closes the panel at ${close} and the figure at `
          + `${typing} - a figure being written has first claim on Escape`);
        assert.ok(menu > typing,
            `${handler} reads the menu keys at ${menu} and the figure at ${typing} - `
          + 'a figure being written has first claim on Enter');

        // And a digit starts one, read after the way out so the panel can always
        // be left, and before the stepping keys, which no digit is one of.
        const start = body[0].indexOf(`${begin}(`);
        assert.ok(start > close, `${handler} should leave the way out of the panel reachable`);
        assert.ok(start < menu, `${handler} should start a figure before it walks the cursor`);
    }
});

/**
 * A key the figure has no use for comes back null and falls through to the
 * panel, so the cursor can still walk off a row mid-figure. A handler that
 * returned on the ask rather than on the answer would swallow every key.
 */
test('a key the figure has no use for falls through to the panel', () => {
    for (const [handler, showing] of TYPING_HANDLERS) {
        const body = mainSource.match(new RegExp(`${handler}\\(e\\)\\s*\\{[\\s\\S]*?\\n    \\}`));
        const guard = body[0].slice(body[0].indexOf(showing));

        assert.match(guard.slice(0, 400), /if \(typed\) \{/,
            `${handler} should return only where the figure answered the press`);
    }
});

/**
 * A figure is typed with a keyboard, so reaching for the mouse is giving up on
 * one: the row goes back to the value it had rather than being left reading a
 * caret nothing is being typed into any more.
 */
test('reaching for the mouse gives up on a figure half typed', () => {
    for (const [handler, cancel] of [
        ['onSettingsPointer', 'cancelTypedSetting(this.settings)'],
        ['onEditorPointer',   'cancelTypedEditorValue(this.editor)']
    ]) {
        const body = mainSource.match(new RegExp(`${handler}\\(index, choose, step = 1\\)\\s*\\{[\\s\\S]*?\\n    \\}`));
        assert.ok(body, `js/main.js should read the pointer in ${handler}`);
        assert.ok(body[0].includes(cancel), `${handler} should give up on a figure being typed`);
        assert.ok(body[0].indexOf(cancel) < body[0].indexOf('applyMenuPointer('),
            'before the click moves the cursor off the row the figure was on');
    }
});

/**
 * And the editor's rows have to be handed to the menu they are drawn from, which
 * the settings panel's do not: `syncSettingsEntries` writes over the rows the
 * panel already had, while `syncEditorEntries` builds a new set - the editor
 * being the one panel whose rows come and go.
 *
 * A pointer that only crossed onto a row chooses nothing, so neither
 * `chooseEditorRow` nor anything else below it redraws. Without this the row the
 * figure was on goes on reading its caret for a figure already given up on, and
 * the next `Enter` steps the row instead of taking a figure.
 */
test('and hands the editor the rows that giving up on one rebuilt', () => {
    const body = mainSource.match(/onEditorPointer\(index, choose, step = 1\)\s*\{[\s\S]*?\n    \}/);
    assert.ok(body, 'js/main.js should read the pointer in onEditorPointer');

    const cancel = body[0].indexOf('cancelTypedEditorValue(this.editor)');
    const handed = body[0].indexOf('setMenuEntries(this.editorState, this.editor.entries)');

    assert.ok(handed > cancel,
        'onEditorPointer should hand the rebuilt rows to the menu the list is drawn from');
    assert.ok(handed < body[0].indexOf('syncOverlays('),
        'before the list is drawn again from them');
});

/**
 * A press the figure has already refused is not a press that starts a new one.
 *
 * `js/typed-value.js` refuses a minus part way along a figure and a character
 * past the ceiling, and refusing leaves the text as it was - so the press comes
 * back null and falls through to the rest of the handler. Both handlers then
 * asked only whether the key starts a figure and whether the row holds one,
 * which is true of a minus at an altitude row whether or not a figure is
 * already in hand: the three digits typed went, with nothing on the row to say
 * they had, and the next press carried on from the stray character.
 */
test('a press the figure turned down does not start a fresh figure', () => {
    for (const [handler, showing, , begin] of TYPING_HANDLERS) {
        const body = mainSource.match(new RegExp(`${handler}\\(e\\)\\s*\\{[\\s\\S]*?\\n    \\}`));
        const start = body[0].indexOf(`${begin}(`);
        assert.ok(start > -1, `${handler} should start a figure at a digit`);

        // The condition the start sits in, back to the `if` that opens it.
        const guard = body[0].slice(body[0].lastIndexOf('if (', start), start);
        assert.ok(guard.includes(`${showing} == null`),
            `${handler} should start a figure only where none is in hand`);
    }
});

/**
 * Walking off a row is giving up on a figure, and so is stepping the value
 * under it. The highlight says where the pilot is and the reading says what is
 * stored, so a figure left live through either takes every digit after it and
 * is finally measured against a value the row never showed.
 *
 * Both are keys the panel works with, so the giving up is read off
 * `isMenuControlKey` rather than off the keys that walk the cursor alone - and
 * both assertions below are anchored on that branch rather than on the top of
 * the handler. An unanchored `indexOf` returns whichever giving up comes first,
 * so a cancel left anywhere above the branch would read as this one and the
 * test would pass on a handler that still steps a live figure.
 *
 * Anchoring is one of four readings. A cancel found from the branch is a
 * cancel somewhere *below* the branch, which a cancel on the line after it
 * satisfies as readily as one inside it - so the two are also read as a single
 * statement, per `GOVERNED` below. Both of those read where the cancel sits,
 * and neither reads which keys the branch answers - so the condition itself is
 * read for that, at both ends of the token: in front of it, per `opens` below,
 * and behind it, per `rest` and `COMPARED`. One end alone leaves the inversion
 * writable at the other, which is how `=== false` passed a suite that `!` had
 * already been closed against.
 *
 * The fall-through that lets the cursor walk off at all is not the defect and
 * stays - see *a key the figure has no use for falls through to the panel*. The
 * key still reaches the panel; it is the figure that does not survive it.
 */
const PANEL_KEY_WRITES = [
    ['onSettingsKey', 'cancelTypedSetting(this.settings)',
        ['adjustSetting(', 'applyMenuKey(', 'chooseSettingsEntry(']],
    ['onEditorKey',   'cancelTypedEditorValue(this.editor)',
        ['adjustEditorRange(', 'applyMenuKey(', 'chooseEditorRow(']]
];

const CONTROL_KEY = 'isMenuControlKey(e.code)';

/**
 * Whether a call the branch is supposed to govern is governed by it, read off
 * the text lying between the two. Nothing but a condition and an opening may
 * separate them: `) `, ` && ` and `) {` all leave the branch and the call as
 * one guarded statement, while a `;` or a `}` in there has closed the branch
 * before the call is reached, leaving two statements in a row.
 *
 * Position alone cannot tell those apart, and the difference is the whole
 * behaviour. A handler reading `if (isMenuControlKey(e.code)) { }` above an
 * unguarded `cancelTypedSetting(this.settings);` gives up on the figure for
 * every key rather than for the keys the panel works with, so a press the
 * panel does nothing with silently throws away what the pilot typed - and it
 * passed every test in this file.
 */
const GOVERNED = /[;}]/;

/** The text between the branch at `from` and the call already found at `at`. */
function between(body, from, at) {
    return body.slice(from + CONTROL_KEY.length, at);
}

/**
 * Which keys the branch answers, read off the text between the `if` that opens
 * it and the token itself. Blank is the sense that is wanted: the giving up
 * happens for the keys the panel works with.
 *
 * Every other reading here starts at or after `CONTROL_KEY` and so cannot see
 * the character in front of it. A `!` there is therefore invisible to all of
 * them, and inverting either branch left the whole suite green - the giving up
 * then answers only the keys the panel does nothing with, so a step key reaches
 * a live figure again *and* a press the panel ignores throws the figure away.
 * That is the `1.0.0-alpha.1.28.0` defect back and worse than it was.
 *
 * Blank rather than empty, and the opening matched rather than searched for as
 * the four characters `if (`: both are the same mistake, which is reading a
 * house style as the behaviour. `if (  isMenuControlKey(e.code))` answers the
 * same keys with two spaces in it, and a fixed `lastIndexOf('if (', at)` misses
 * `if(` entirely and anchors on some earlier `if (` in the handler, so the span
 * it then quotes is most of a statement the branch has nothing to do with.
 *
 * Reach is the second half and `GOVERNED` above is still what reads it: a
 * branch with the right sense and the wrong reach gives up on a figure outside
 * itself, which no reading of the condition can catch. Sense written behind the
 * token is the third, and `rest` below reads that.
 */
function opens(body, at) {
    let from = -1;
    for (const open of body.slice(0, at).matchAll(/if\s*\(/g)) from = open.index + open[0].length;
    return from < 0 ? null : body.slice(from, at);
}

/**
 * The rest of the condition, from the end of the token to the `)` that closes
 * the `if` - `''` for `onSettingsKey`, ` && cancelTypedEditorValue(this.editor)`
 * for `onEditorKey`. Found by balancing parentheses from inside the opening one,
 * since the token carries a pair of its own and the first `)` after it is that
 * pair's rather than the condition's.
 */
function rest(body, at) {
    let depth = 1;
    for (let i = at + CONTROL_KEY.length; i < body.length; i++) {
        if (body[i] === '(') depth++;
        else if (body[i] === ')' && --depth === 0) return body.slice(at + CONTROL_KEY.length, i);
    }
    return null;
}

/**
 * Anything comparing the token's result, which is the sense written behind it
 * rather than in front. `opens` above reads only the span ahead of the token,
 * so `if (isMenuControlKey(e.code) === false)` is invisible to it - the span is
 * blank and the branch is inverted anyway. `GOVERNED` cannot see it either: it
 * reads the text between the token and the call it governs, and ` === false) `
 * holds neither a `;` nor a `}`, so the call still reads as guarded.
 *
 * Both `=== false` builds left all 1397 tests passing, which is the
 * `1.0.0-alpha.1.28.0` defect reached by a different spelling than the `!` it
 * was closed against. Nothing comparing the call belongs in a condition that is
 * asking whether the panel works with the key at all.
 *
 * Anchored at the start of the span, because a comparison *of the call* is
 * written against its closing parenthesis and can be written nowhere else - one
 * held off by a parenthesis of its own, `if ((isMenuControlKey(e.code)) === false)`,
 * leaves `(` in front of the token and `opens` above rejects it there. Read
 * unanchored instead and this is a reading of any comparison anywhere in the
 * condition, which the rest of a condition is entitled to hold:
 * `if (isMenuControlKey(e.code) && this.settings.typing?.id != null)` guards the
 * giving up on a figure already in hand, which `cancelTypedSetting` checks for
 * itself, so the keys answered are the same ones - and unanchored it failed as
 * *onSettingsKey asks ... and so compares what the panel works with*, naming a
 * defect that is not there. That is the fault `sense` read untrimmed had at the
 * other end of the token, and an assertion is worth no more than its message.
 */
const COMPARED = /^\s*(?:[=!<>]=|[<>])/;

test('and walking the cursor off one gives up on it the same way', () => {
    for (const [handler, cancel, writes] of PANEL_KEY_WRITES) {
        const body = mainSource.match(new RegExp(`${handler}\\(e\\)\\s*\\{[\\s\\S]*?\\n    \\}`));
        assert.ok(body, `js/main.js should read keys in ${handler}`);

        const works = body[0].indexOf(CONTROL_KEY);
        assert.ok(works > -1,
            `${handler} should ask whether the key is one the panel works with at all`);

        // And asks it that way round. Every other reading starts at the token,
        // so this is the only one that sees a `!` in front of it - see `opens`.
        const sense = opens(body[0], works);
        assert.ok(sense != null, `${handler} should ask that in an \`if\``);
        assert.strictEqual(sense.trim(), '',
            `${handler} opens the branch \`if (${sense}${CONTROL_KEY}\` and so gives up on a `
          + 'figure for the keys the panel does nothing with - the giving up has to answer '
          + 'the keys it works with, or a step key moves the value out from under a live '
          + 'figure and a press the panel ignores throws that figure away');

        // And asks it that way round at the other end too, where the same
        // inversion is spelled as a comparison neither reading above can see.
        const behind = rest(body[0], works);
        assert.ok(behind != null, `${handler} should close the condition it opens`);
        assert.doesNotMatch(behind, COMPARED,
            `${handler} asks \`${CONTROL_KEY}${behind}\` and so compares what the panel works `
          + 'with rather than acting on it - the giving up has to answer the keys it works '
          + 'with however the condition is spelled, or a step key moves the value out from '
          + 'under a live figure and a press the panel ignores throws that figure away');

        const given = body[0].indexOf(cancel, works);
        assert.ok(given > works,
            `${handler} should give up on a figure where the panel takes a key, not below it`);

        // And inside that branch rather than merely under it, which is a
        // reading no index can give - see GOVERNED above.
        const guarded = between(body[0], works, given);
        assert.doesNotMatch(guarded, GOVERNED,
            `${handler} closes the branch at \`${guarded.trim()}\` and only then gives up on `
          + 'a figure - the two have to be one guarded statement, or every key the panel '
          + 'works with becomes every key at all and a press the panel ignores throws away '
          + 'the figure in hand');

        // A step and a figure cannot both be live, so the giving up comes above
        // everything in the handler that writes a value: the keys that step the
        // row, the ones that walk the cursor, and the choice either ends in.
        for (const write of writes) {
            const at = body[0].indexOf(write);
            assert.ok(at > -1, `${handler} should reach ${write}`);
            assert.ok(given < at,
                `${handler} gives up on a figure at ${given} and writes a value at ${at}, in `
              + `${write} - a figure and the value under it cannot both be live`);
        }
    }
});

/**
 * And the editor hands the rebuilt rows over here too, for the reason
 * `onEditorPointer` does: `syncEditorEntries` builds a new set rather than
 * writing over the old, so the menu the list is drawn from is left holding the
 * rows from before unless it is handed the new ones.
 *
 * Both lookups are anchored on the branch, and both are read as governed by it,
 * for the reasons the test above is - and the branch is read for its sense
 * first, since an anchor on an inverted condition anchors on the wrong keys.
 */
test('and hands the editor the rows that walking off one rebuilt', () => {
    const body = mainSource.match(/onEditorKey\(e\)\s*\{[\s\S]*?\n    \}/);
    assert.ok(body, 'js/main.js should read keys in onEditorKey');

    const works  = body[0].indexOf(CONTROL_KEY);
    assert.ok(works > -1, 'onEditorKey should ask whether the key is one the panel works with');

    const sense = opens(body[0], works);
    assert.ok(sense != null, 'onEditorKey should ask that in an `if`');
    assert.strictEqual(sense.trim(), '',
        `onEditorKey opens the branch \`if (${sense}${CONTROL_KEY}\` and so rebuilds the rows `
      + 'for the keys the panel does nothing with and leaves them for the keys it works '
      + 'with - the branch has to answer the keys the panel works with');

    const behind = rest(body[0], works);
    assert.ok(behind != null, 'onEditorKey should close the condition it opens');
    assert.doesNotMatch(behind, COMPARED,
        `onEditorKey asks \`${CONTROL_KEY}${behind}\` and so compares what the panel works `
      + 'with rather than acting on it - the rows are then rebuilt for the keys the panel '
      + 'does nothing with, however the condition is spelled');

    const cancel = body[0].indexOf('cancelTypedEditorValue(this.editor)', works);
    const handed = body[0].indexOf('setMenuEntries(this.editorState, this.editor.entries)', works);

    assert.ok(cancel > works && handed > cancel,
        'onEditorKey should hand the rebuilt rows to the menu the list is drawn from');
    for (const [at, name] of [[cancel, 'give up on a figure'], [handed, 'hand the rows over']]) {
        const guarded = between(body[0], works, at);
        assert.doesNotMatch(guarded, GOVERNED,
            `onEditorKey closes the branch at \`${guarded.trim()}\` and only then goes on to `
          + `${name} - the branch and what it governs have to be one statement, or the `
          + 'editor gives up on a figure for keys the panel does nothing with');
    }
    for (const reads of ['adjustEditorRange(', 'applyMenuKey(']) {
        const at = body[0].indexOf(reads);
        assert.ok(at > -1, `onEditorKey should reach ${reads}`);
        assert.ok(handed < at, `before ${reads} reads them`);
    }
});

// Both panels tell a pilot the rows can be typed into, in the line that already
// tells them what the keys do.
test('both panels say a number can be typed at a row', () => {
    for (const panel of ['settings', 'element-editor']) {
        const hint = indexHtml.match(new RegExp(`<div id="${panel}">[\\s\\S]*?<small>([^<]*)</small>`));
        assert.ok(hint, `index.html should carry a hint line under the ${panel} panel`);
        assert.match(hint[1], /TYPE A NUMBER/,
            `the ${panel} panel reads "${hint[1]}" and says nothing about typing one`);
    }
});

// --- The walls a canyon run is flown between -------------------------------

/**
 * The corridor is drawn by `js/walls.js`, which imports Three.js and so cannot
 * be constructed here. Nothing in `test/` has ever reached it: the beam across
 * each cut was got wrong once, and the only things that have ever caught it are
 * a pair of eyes on a screenshot and a browser reading the quaternion back off
 * the live scene - both checks that happen only when somebody runs them.
 *
 * So the two things worth pinning are read off the source, the way the ring
 * colours and the approach marks above are.
 */
const wallsSource = readFileSync(fileURLToPath(new URL('../js/walls.js', import.meta.url)), 'utf8');

/**
 * One named function's body, cut at the brace that closes it.
 *
 * Every assertion below reads a span of this slice rather than of the whole
 * file, for the reason the spans in test/input-map.test.js are bounded with
 * `[^}]*?`: a span free to reach the end of the file passes the day the text it
 * looks for is written a second time below the function it was anchored on.
 * That bound is not usable here, because both of these functions open a brace
 * of their own before the line being looked for - `buildBeam` builds a material
 * from an object literal two lines above the turn - so a span stopped at the
 * first `}` never reaches the assertion at all. Counting the braces gets the
 * same guarantee from a body that has some in it.
 */
function functionBody(source, name) {
    const opened = source.search(new RegExp(`function ${name}\\(`));
    if (opened < 0) return null;

    const from = source.indexOf('{', opened);
    if (from < 0) return null;

    let depth = 0;
    for (let at = from; at < source.length; at += 1) {
        if (source[at] === '{') depth += 1;
        if (source[at] === '}') {
            depth -= 1;
            if (depth === 0) return source.slice(from, at + 1);
        }
    }

    return null;
}

/**
 * A cylinder is built standing up its own Y and the beam wants that axis lying
 * along the span of the cut. The turn is said as the two directions it is
 * between, because the pair of Euler angles that would say it the short way
 * does not compose in the order Three.js applies them here - the module's own
 * comment says so in as many words, and that is the fault it is describing.
 */
test('the beam is turned from one direction to the other rather than by Euler angles', () => {
    const beam = functionBody(wallsSource, 'buildBeam');
    assert.ok(beam, 'js/walls.js should draw the beam across a cut in a function of its own');

    assert.match(beam, /quaternion\.setFromUnitVectors\(/,
        'and turn it by the two directions the turn is between');
    assert.match(beam, /new THREE\.Vector3\(0, 1, 0\)/,
        'from the Y a cylinder is built standing up, which is the axis being turned');
    assert.match(beam, /new THREE\.Vector3\(acrossX, 0, acrossZ\)\.normalize\(\)/,
        'to the span of the cut, normalized because setFromUnitVectors takes unit vectors');
    assert.ok(!/rotation\.(set\b|[xyz]\s*=)/.test(beam),
        'a pair of Euler angles here is the turn said the short way and said wrong, '
      + 'in a way only a screenshot would show');
});

/**
 * The posts stand either side of the cut, and which way either side is has to
 * be the same span `corridorCrossing` in js/corridor.js measures its offset
 * along. This is the one with teeth: a corridor that flipped its offset
 * convention would draw its walls on the wrong axis with the suite still green,
 * because nothing that runs here touches the drawing.
 */
test('a cut is drawn across the span the rule measures it along', () => {
    const cut = functionBody(wallsSource, 'buildCut');
    assert.ok(cut, 'js/walls.js should build one cut in a function of its own');

    assert.match(cut, /const acrossX\s*=\s*section\.dirZ;/,
        'and take the span across it from the way the run goes, square to it');
    assert.match(cut, /const acrossZ\s*=\s*-section\.dirX;/,
        'in the same handedness corridorCrossing measures the offset in, '
      + 'or the walls stand on one axis while the rule tests another');
    assert.match(cut, /acrossX \* section\.halfWidth \* side/,
        'with the two posts set out along that span rather than along the run');
    assert.match(cut, /acrossZ \* section\.halfWidth \* side/,
        'on both of its components, or one post is placed off the span the other is on');

    // Read the rule's own span back out of js/corridor.js, so the pair is held
    // together rather than each held to the same convention written out twice.
    const corridorSource = readFileSync(
        fileURLToPath(new URL('../js/corridor.js', import.meta.url)), 'utf8');
    assert.match(corridorSource,
        /\(at\.x - section\.x\) \* section\.dirZ - \(at\.z - section\.z\) \* section\.dirX/,
        'js/corridor.js should measure the offset along (dirZ, -dirX), the span the posts stand on');
});

// --- The joins between the tiles the world is laid on ----------------------

/**
 * `js/terrain.js` imports Three.js and so cannot be constructed here either,
 * which is the same reason the walls above are read as text. What it does that
 * is worth pinning is an ordering and a completeness, both of which are
 * invisible from outside: a tile settled after its mesh was built draws the
 * unsettled ground and never corrects it, and a tile settled against four
 * neighbours rather than eight leaves the corners of its own ground open.
 *
 * `matchEdges` itself is pure and is tested properly in
 * test/environment-tiles.test.js; the neighbour list is pure and is tested
 * properly in test/world-tiles.test.js. This section pins the one piece between
 * them that a renderer is required to hold.
 */
const terrainSource = readFileSync(fileURLToPath(new URL('../js/terrain.js', import.meta.url)), 'utf8');

/**
 * One class method's body, cut at the brace that closes it.
 *
 * The same brace count `functionBody` above uses, and for the same reason - a
 * method has braces of its own inside it, so a span bounded with `[^}]*?` stops
 * before the line being looked for. What differs is only how the declaration is
 * recognised: a method is a name and its arguments at the head of a line rather
 * than a `function` keyword.
 */
function methodBody(source, name) {
    // A method may be `async`, which is still the method its name says.
    const opened = source.search(new RegExp(`^\\s+(?:async\\s+)?${name}\\([^)]*\\)\\s*\\{`, 'm'));
    if (opened < 0) return null;

    const from = source.indexOf('{', opened);
    if (from < 0) return null;

    let depth = 0;
    for (let at = from; at < source.length; at += 1) {
        if (source[at] === '{') depth += 1;
        if (source[at] === '}') {
            depth -= 1;
            if (depth === 0) return source.slice(from, at + 1);
        }
    }

    return null;
}

/**
 * The reassembly this pins: `matchEdges` used to be reached from the Matter API
 * alone, so a host assembling its own world got settled joins and the simulator
 * did not. The base ground hid it, because it is noise read at world
 * coordinates and runs on across a join whatever tile draws it - what did not
 * run on was anything an element added, which is placed from a per-tile seed.
 */
test('a tile is settled against its neighbours before it is drawn, not after', () => {
    const added = methodBody(terrainSource, 'addTile');
    assert.ok(added, 'js/terrain.js should lay one tile in a method of its own');

    const settled = added.search(/this\.joinTile\(/);
    const drawn   = added.search(/buildMesh\(/);

    assert.ok(settled >= 0, 'and settle the field it generated against the tiles already beside it');
    assert.ok(drawn >= 0, 'and build the mesh it adds to the scene');
    assert.ok(settled < drawn,
        'the join has to come first: a mesh built from unsettled ground is the join on screen, '
      + 'and nothing draws that tile again');

    assert.match(added, /redrawTile\(/,
        'and the neighbours whose own ground the join moved have to be drawn again');
});

test('every neighbour is handed over in one pass rather than one at a time', () => {
    const join = methodBody(terrainSource, 'joinTile');
    assert.ok(join, 'js/terrain.js should settle a field in a method of its own');

    assert.match(join, /tilesTouching\(index\)/,
        'against every tile that can share a vertex with it, which is eight rather than four');
    assert.match(join, /matchEdges\(\[field, \.\.\.touching\.map\(tile => tile\.field\)\]\)/,
        'in a single call carrying all of them, because a vertex four tiles reach has to be '
      + 'settled against all four at once or it closes against neither');

    assert.equal(join.match(/matchEdges\(/g).length, 1,
        'one call, or a corner is settled twice against two tiles and agrees with neither');
});

/**
 * The water is recorded off the finished field - resting heights, colours, and
 * which vertices lie under the level - so a surface recorded before a join is
 * resting on ground that has since moved. This is the half of a redraw that is
 * easy to leave out, because the land looks right without it.
 */
test('a tile drawn again records its water again, over the ground that moved', () => {
    const redraw = functionBody(terrainSource, 'redrawTile');
    assert.ok(redraw, 'js/terrain.js should draw a settled tile again in a function of its own');

    assert.match(redraw, /tile\.water\s*=\s*waterSurface\(field\)/,
        'the surface is read off the field as it now stands rather than kept');
    assert.match(redraw, /tile\.watered\s*=\s*false/,
        'and the tile is marked unwatered, or a paused world leaves the old surface '
      + 'over the new ground');
    assert.match(redraw, /relightSeam\(mesh\.geometry, field\)/,
        'and the normals are worked out again, or the moved ground is lit as the ground it was');
});

/**
 * And worked out over the strip that moved. `computeVertexNormals` walks all 201
 * by 201 vertices of a tile, which measured 26.7ms of one `addTile`'s 61ms
 * across eight neighbours - most of what writing into the geometry rather than
 * rebuilding it was there to save, spent lighting ground that did not move.
 */
test('the ground a join moved is lit over the strip it moved, not over the whole tile', () => {
    const relight = functionBody(terrainSource, 'relightSeam');
    assert.ok(relight, 'js/terrain.js should light a settled tile in a function of its own');

    assert.match(relight, /seamBand\(field\)/,
        'the strip is the band the join eased its correction into, which the field records');
    assert.match(relight, /updateNormals\(/,
        'and that band is the only part of the mesh worked out again');
    assert.match(relight, /computeVertexNormals\(\)/,
        'with the whole plane left as the answer for a tile carrying no band');
});

/**
 * And the water over the tiles that redraw just touched. `redrawTile` reads a
 * surface off its field again, which puts back the openness that one tile alone
 * works out - at every join the tile is on, not only the join with the tile just
 * laid. So the settling that follows has to reach wider than the tiles the join
 * moved, or a neighbour redrawn here is left unsettled against the tiles further
 * out, whose joins were settled on a frame that is over.
 *
 * Measured in a browser on 10.28.2026 across `lakeside` and `river-basin`: with
 * this, every vertex two tiles both call water agrees to 0; with each surface put
 * back to what one tile alone makes of it, the two disagree by up to 0.29 of the
 * shoreline fade, which `animateWater` scales both the swell and the glint by.
 */
test('the water is settled after the ground, over every tile the join rebuilt', () => {
    const added = methodBody(terrainSource, 'addTile');
    assert.ok(added, 'js/terrain.js should lay one tile in a method of its own');

    const redrawn = added.search(/redrawTile\(/);
    const watered = added.search(/matchWater\(/);

    assert.ok(watered >= 0, 'the water either side of a join has to be settled too');
    assert.ok(redrawn < watered,
        'and after the neighbours are drawn again, or the redraw puts back the openness '
      + 'one tile alone works out and the settling is undone by the frame that did it');

    assert.match(added, /this\.waterAssembly\(\[tile, \.\.\.settled\]\)/,
        'over the assembly a join can have unsettled rather than over the two tiles either side');
    assert.match(added, /matchWater\(assembly\.map\(/,
        'which is the surface of each of them');

    const assembly = methodBody(terrainSource, 'waterAssembly');
    assert.ok(assembly, 'js/terrain.js should work that assembly out in a method of its own');

    assert.match(assembly, /tilesTouching\(tile\.index\)/,
        'which is every tile touching one handed over, because a neighbour redrawn here '
      + 'also meets the tiles further out');
});

/**
 * And every tile that settling reached is written again. The assembly is wider
 * than the redraws by design, so `matchWater` moves the openness of tiles
 * `redrawTile` never touched - and those are still marked watered. `updateWater`
 * returns early on a watered tile when `dt` is 0, which is every frame behind
 * the title screen, a pause, the settings panel or the editor, and the ground is
 * still laid a tile a frame on all of them.
 *
 * Simulated over a three-by-three block of flooded tiles: 12 settlings move the
 * openness of a tile already marked watered, and the water as drawn on a paused
 * frame is left disagreeing across its joins by up to 0.125 of the shoreline
 * fade - the defect `matchWater` is there to close, still on screen until the
 * flight runs again. Marking the assembly unwatered takes it to 0.
 */
test('a tile the water settling reached is drawn again, paused or flying', () => {
    const added = methodBody(terrainSource, 'addTile');
    assert.ok(added, 'js/terrain.js should lay one tile in a method of its own');

    assert.match(added, /for \(const each of assembly\) each\.watered = false/,
        'every tile in the assembly comes off watered, or a paused world keeps drawing '
      + 'the openness each of them worked out alone');

    const settling = added.search(/matchWater\(/);
    const unwatered = added.search(/each\.watered = false/);
    assert.ok(settling < unwatered,
        'and it comes off after the settling rather than before it');
});

// --- The controls for a machine with no keys -------------------------------

test('each cluster of pads has an empty box to be drawn into', () => {
    for (const side of [TOUCH_LEFT, TOUCH_RIGHT]) {
        const id = `touch-cluster-${side}`;
        assert.ok(new RegExp(`<div id="${id}"[^>]*class="touch-cluster"[^>]*></div>`).test(indexHtml),
            `the pads are drawn from js/touch-controls.js, so the page should leave #${id} empty`);
    }
});

test('every cell a pad can sit in has somewhere in the cross to sit', () => {
    for (const cell of TOUCH_CELLS) {
        assert.ok(styled(indexHtml, `.touch-${cell}`, /grid-area/),
            `a pad in the ${cell} cell would otherwise stack on the one before it`);
    }
    assert.ok(TOUCH_PADS.every(pad => TOUCH_CELLS.includes(pad.cell)));
});

// A thumb holding a control down is a thumb dragging the page under it, unless
// the pad says otherwise. The browser's own gestures are every one of them
// something other than flying.
test('a pad takes the pointer and none of the browser gestures under it', () => {
    assert.ok(styled(indexHtml, '.touch-pad', /pointer-events:\s*auto/),
        'the card lets the flight take the pointer, so the pads have to catch it');
    assert.ok(styled(indexHtml, '.touch-pad', /touch-action:\s*none/),
        'or a control held down scrolls the page instead of flying the aircraft');
    assert.ok(styled(indexHtml, '.touch-pad', /user-select:\s*none/),
        'and a long press selects the label rather than working the control');
});

test('the two overlays the pads take the corner from have somewhere else to be', () => {
    for (const id of ['attitude', 'audio-muted']) {
        assert.ok(styleRules(indexHtml).some(rule => rule.selectors.includes(`#${id}.floated`)),
            `js/main.js lifts #${id} clear of the pads, so the page should say where to`);
    }
});

/**
 * `#touch-controls` is a flex row with the two crosses pushed to opposite
 * ends, so a screen too narrow for both has nothing left to distribute: it
 * packs from the left instead and the right-hand cross is drawn off the end
 * of the screen. At 48 pixel cells the pair wanted 344 and the narrowest
 * phone gives 320, so eight pixels of YAW R were outside the viewport - on
 * the one width the rest of this stylesheet reasons about.
 */
test('both clusters of pads are drawn inside the narrowest phone', () => {
    const reach = clusterReach(indexHtml);
    assert.ok(Number.isFinite(reach), 'how far a cluster reaches in should be readable off the page');

    assert.ok(reach * 2 < NARROWEST_PHONE,
        `the two clusters and the padding either side want ${reach * 2}px `
      + `and the narrowest phone gives ${NARROWEST_PHONE}px`);
});

// Fitting is not the only thing a pad has to do. A cell shrunk until the
// arithmetic comes out is a control a thumb misses, so the fit above has a
// floor under it rather than room to go on giving.
test('a pad is no smaller than a thumb can be asked to hit', () => {
    const cell = (axis) => Number(declarations(indexHtml, '.touch-cluster')
        .get(`grid-template-${axis}`)?.match(/repeat\(\d+,\s*(\d+)px\)/)?.[1]);

    for (const axis of ['columns', 'rows']) {
        assert.ok(cell(axis) >= SMALLEST_TAP,
            `a pad is ${cell(axis)}px across its ${axis} and ${SMALLEST_TAP}px is the floor`);
    }
    assert.equal(cell('columns'), cell('rows'), 'and square, the way a cross of them reads');
});

/**
 * The muted notice was placed once, 140 pixels down the left edge, and that
 * is the band the pads take on a screen held sideways: it ran into PITCH +
 * on an 852x330 screen and was painted over at z-index 130 against its 100.
 *
 * The readouts leave the left edge for the bottom band on a screen that
 * short, which frees the whole of the top between the two instruments - so
 * the notice goes up beside the ladder rather than staying under it.
 */
test('the muted notice leaves the pad band on a phone held sideways', () => {
    const sideways = media(indexHtml, '(max-height: 540px) and (min-width: 500px)');
    assert.ok(sideways, 'index.html should say where the notice goes on a phone held sideways');

    const notice = {
        top:  pixels(sideways, '#audio-muted.floated', 'top'),
        left: pixels(sideways, '#audio-muted.floated', 'left')
    };
    assert.ok(Object.values(notice).every(Number.isFinite),
        'the notice should be placed in pixels on the screen with least room for it');

    const ladder = {
        top:    pixels(indexHtml, '#attitude.floated', 'top'),
        left:   pixels(indexHtml, '#attitude.floated', 'left'),
        width:  pixels(indexHtml, '#attitude.floated', 'width'),
        height: pixels(indexHtml, '#attitude.floated', 'height')
    };
    const chart = {
        right: pixels(indexHtml, '#minimap', 'right'),
        width: pixels(indexHtml, '#minimap', 'width')
    };

    assert.equal(notice.top, ladder.top,
        'hung from the same edge as the ladder, the notice is as far off the pads as it is');
    assert.ok(notice.left >= ladder.left + ladder.width,
        `the notice starts at ${notice.left}px and the ladder ends at ${ladder.left + ladder.width}px`);

    // And the ladder itself clears the pads on the shortest screen a phone
    // gives sideways, which is what makes the line above a placement rather
    // than the same collision moved up the screen.
    const band = padBandDepth(indexHtml);
    assert.ok(ladder.top + ladder.height <= SHORTEST_SIDEWAYS - band,
        `the ladder ends at ${ladder.top + ladder.height}px and the pads start at `
      + `${SHORTEST_SIDEWAYS - band}px on the shortest screen a phone gives sideways`);

    // The far corner belongs to the chart, and a notice run under that is the
    // same fault moved across the screen. How wide the notice draws is the
    // browser's to decide, so what is checked is where it starts - against
    // the narrowest screen this arrangement is written for, which the query
    // names itself.
    const narrowest = Number(indexHtml.match(/\(max-height: \d+px\) and \(min-width: (\d+)px\)/)?.[1]);
    assert.ok(Number.isFinite(narrowest), 'the query should say how wide a screen it is written for');
    assert.ok(notice.left < narrowest - chart.right - chart.width,
        `the notice starts at ${notice.left}px and the chart at `
      + `${narrowest - chart.right - chart.width}px on the narrowest screen both are drawn on`);
});

/**
 * The LANDED notice and the landing breakdown are on screen for the same
 * moment, and the notice is centred over the middle of it at a higher layer
 * than the card. That is what makes this a rule about when the notice is
 * shown rather than about where the card sits: lifting the card clear of the
 * pads carried it under the notice instead, and nothing a stylesheet can say
 * about a centred banner and a lifted card keeps the two apart at every size
 * a phone comes in.
 */
test('the landing notice is drawn over the card the breakdown is written on', () => {
    const layer = (selector) => Number(declarations(indexHtml, selector).get('z-index'));

    assert.ok(layer('#landed') > layer('#game-mode'),
        `the notice draws at ${layer('#landed')} and the card at ${layer('#game-mode')}`);
    assert.equal(declarations(indexHtml, '#landed').get('top'), '50%',
        'and it is centred on the screen rather than placed clear of anything');
    assert.ok(hudSource.includes('showsLandedNotice'),
        'so js/hud.js is what keeps them off each other, by never showing both at once');
});

/** The declarations of a rule written for a selector, property by property. */
function declarations(css, selector) {
    const rule = styleRules(css).find(entry => entry.selectors.includes(selector));
    return new Map((rule?.body ?? '').split(';')
        .map(part => part.split(':').map(piece => piece.trim()))
        .filter(pair => pair.length === 2 && pair[0] && pair[1]));
}

/** A pixel length declared for a selector, as a number. */
function pixels(css, selector, property) {
    const value = declarations(css, selector).get(property);
    return value?.endsWith('px') ? Number(value.slice(0, -2)) : null;
}

/**
 * One declaration of a selector's rule, as it is written, for a test that
 * derives a figure from the stylesheet rather than repeating a reading of it.
 * `inside` names an `@media` condition, so the rule asked for is the one that
 * condition declares rather than the base rule of the same selector: there
 * are two `.dock-row` rules, and `1fr 24px 84px 24px` and the columns a
 * coarse pointer declares are different answers to the same question.
 *
 * It reads through `declarations`, which parses the page rather than matching
 * a pattern in it. The pattern this replaced had three faults its own three
 * calls never reached: its escape closed its character class early, so every
 * selector went through unescaped and a `.` matched any character; its
 * property match was unanchored, so a `min-width` declared above a `width`
 * answered for it; and it required the eight space indent of a top-level
 * rule, so it could not reach a rule inside a media block at all - which is
 * the one rule the label column has to be derived from.
 *
 * With no `inside` the rule asked for has to be a rule of the page itself.
 * `declarations` takes the first rule written for a selector wherever it sits,
 * so a selector only an at-rule declares would otherwise answer out of that
 * at-rule as though it were the rule every screen gets: `.dock-row >
 * .dock-label` is written once, inside the coarse block, and would hand
 * `grid-area: label` to a caller asking what a mouse is given. That question
 * is refused rather than answered quietly, which is the same reason the
 * reader throws instead of returning null - and it is what stops a
 * derivation of the coarse block passing with the `inside` left off.
 */
function figure(selector, property, { inside = null, css = indexHtml } = {}) {
    let source = css;
    if (inside != null) {
        source = media(css, inside);
        assert.ok(source, `index.html should carry an @media ${inside} block`);
    } else {
        const written = styleRules(source).find(rule => rule.selectors.includes(selector));
        assert.ok(!written?.nested,
            `${selector} is declared inside an at-rule, so the condition has to be named`);
    }

    const value = declarations(source, selector).get(property);
    assert.ok(value, `${selector} should declare ${property}`
        + `${inside == null ? '' : ` inside ${inside}`}`);
    return value;
}

// The first length a value names, which is a single value whole, the top of a
// box shorthand, and the width of a `border`. Never the second: `padding: 12px
// 8px` is twelve across and eight down, so a reader taking the second value
// answers about the other axis from the one it was asked about.
//
// Read off the front of the value rather than by looking for `px` in it,
// because a zero length is written without a unit: `0 12px 8px` names three
// lengths and only two of them say `px`, so a reader hunting the unit answers
// 12 to a question about the top.
function firstLength(value) {
    const first = String(value).trim().split(/\s+/)[0] ?? '';
    const found = first.match(/^(-?\d+(?:\.\d+)?)(px)?$/);
    assert.ok(found && (found[2] || Number(found[1]) === 0),
        `${value} should open with a length in pixels`);
    return Number(found[1]);
}

// `index.html` with its comments blanked out and every index kept, for a
// reader that needs where in the file a rule is written as well as what it
// says. The stylesheet's comments quote the rules they explain - the coarse
// block's own comment writes `.dock-pick { min-height: 32px }` inside a
// sentence about source order - so a search over the page as written can
// answer out of prose rather than out of a declaration.
const cssPage = indexHtml.replace(/\/\*[\s\S]*?\*\//g, comment =>
    comment.replace(/[^\n]/g, ' '));

// A selector or a property made literal for a regex. The class has to close
// after the characters it lists: written with the `]` escaped it is one of
// those characters, and written with the `]` bare it closes early and the
// pattern reads as "one of these, then two backslashes, then `]`" - which
// matches nothing a selector contains, so every selector goes through
// unescaped and its dots match any character.
const literal = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Where a selector is written as a rule of the stylesheet itself, every place
// it is. Matched at the page's own eight space indent and only where the next
// character ends the selector - the brace, a comma or the line - so
// `.dock-pick` is not found inside `.dock-pick:disabled` and `.dock-row` is
// not found inside `.dock-row.dock-row-slider`.
function ruleStarts(selector, css = cssPage) {
    const written = new RegExp(`\\n {8}${literal(selector)}(?=[ ,\\n{])`, 'g');
    return [...css.matchAll(written)].map(found => found.index);
}

// A named side of a box shorthand, expanded the way CSS expands one, so a
// caller that means the padding across a row says which side it means rather
// than counting values. `0 12px 8px` is 0 above, 12 either side and 8 below.
const BOX_SIDES = ['top', 'right', 'bottom', 'left'];
function boxSide(value, which) {
    const parts = String(value).trim().split(/\s+/);
    const box = parts.length === 1 ? [parts[0], parts[0], parts[0], parts[0]]
        : parts.length === 2 ? [parts[0], parts[1], parts[0], parts[1]]
        : parts.length === 3 ? [parts[0], parts[1], parts[2], parts[1]]
        : parts.slice(0, 4);

    const at = BOX_SIDES.indexOf(which);
    assert.ok(at >= 0, `${which} is not a side of a box`);
    return firstLength(box[at]);
}

/**
 * The body of an `@media` block, as its own stylesheet, so the rules written
 * for one screen can be read apart from the rules written for every screen.
 * Both are `#hud.floated`, and reading them together would answer a question
 * about a short phone with the declaration meant for a tall one.
 *
 * Matched on the condition text with the spacing normalized, and read by
 * counting braces rather than by a pattern, because the block holds rules and
 * a rule holds braces.
 */
function media(css, condition) {
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const want = condition.replace(/\s+/g, ' ').trim();

    for (const match of stripped.matchAll(/@media([^{]*)\{/g)) {
        if (match[1].replace(/\s+/g, ' ').trim() !== want) continue;

        let depth = 1;
        let at = match.index + match[0].length;
        const from = at;
        while (at < stripped.length && depth > 0) {
            if (stripped[at] === '{') depth++;
            if (stripped[at] === '}') depth--;
            at++;
        }
        return stripped.slice(from, at - 1);
    }

    return null;
}

/**
 * Every `@media` block in the page, in the order the cascade reads them. The
 * blocks are what a question about one screen has to be answered out of: two
 * of them place `#hud.floated` and three of them place `#game-mode.floated`,
 * and the last one to speak is the one that holds.
 */
function mediaBlocks(css) {
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
    const blocks = [];

    for (const match of stripped.matchAll(/@media([^{]*)\{/g)) {
        let depth = 1;
        let at = match.index + match[0].length;
        const from = at;
        while (at < stripped.length && depth > 0) {
            if (stripped[at] === '{') depth++;
            if (stripped[at] === '}') depth--;
            at++;
        }
        blocks.push({
            condition: match[1].replace(/\s+/g, ' ').trim(),
            body: stripped.slice(from, at - 1)
        });
    }

    return blocks;
}

/**
 * True when a block's condition holds on a screen of a given size. A feature
 * this does not know how to answer - the reduced-motion one, say - reads as
 * not holding, so a block about something other than size is left out rather
 * than guessed at.
 */
function blockApplies(condition, screen) {
    const features = [...condition.matchAll(/\((min|max)-(width|height):\s*(\d+)px\)/g)];
    if (!features.length || condition.split(' and ').length !== features.length) return false;

    return features.every(([, bound, axis, value]) => {
        const size = axis === 'width' ? screen.width : screen.height;
        return bound === 'min' ? size >= Number(value) : size <= Number(value);
    });
}

/**
 * What a stack of selectors resolves to on a screen of a given size. Each is
 * read across the whole page in source order - the rules written for every
 * screen, then every media block that matches - and the later selector wins
 * the properties both declare, which is the order they are passed in.
 */
function resolved(css, selectors, screen) {
    const out = new Map();

    for (const selector of selectors) {
        for (const source of sheets(css, screen)) {
            for (const [property, value] of declarations(source, selector)) out.set(property, value);
        }
    }

    return out;
}

/**
 * Every stylesheet a screen of a given size reads, in cascade order: the rules
 * written for every screen, then the body of each media block whose condition
 * holds.
 *
 * The block bodies were cut out of the page with its comments already off, so
 * what they are taken back out of has to have its comments off too. Most of
 * the blocks carry one, and a body with its comment removed is not a string
 * the raw page contains - left in, every rule in those blocks reads as a rule
 * written for every screen, whatever the size asked about.
 */
function sheets(css, screen) {
    const blocks = mediaBlocks(css);
    const plain = blocks.reduce(
        (rest, block) => rest.replace(block.body, ''),
        css.replace(/\/\*[\s\S]*?\*\//g, '')
    );

    return [plain, ...blocks
        .filter(block => blockApplies(block.condition, screen))
        .map(block => block.body)];
}

/**
 * A declared length as a number: a plain count of pixels, a count taken off
 * the screen, or - where an overlay declares its own rows - those rows added
 * up. The last is what keeps a bound and the content under it in step: a bound
 * written in rows moves when a type size does, and a bound written in pixels
 * counted off the screen falls wherever the arithmetic leaves it.
 */
function length(value, screen, declared = null) {
    if (value?.endsWith('px')) return Number(value.slice(0, -2));

    const viewport = value?.match(/^calc\(100(vh|vw) - (\d+)px\)$/);
    if (viewport) return (viewport[1] === 'vh' ? screen.height : screen.width) - Number(viewport[2]);

    const rows = value?.replace(/\s+/g, ' ')
        .match(/^calc\( ?(var\(--[\w-]+\)(?: \+ var\(--[\w-]+\))*) ?\)$/);
    if (!rows || !declared) return null;

    let total = 0;
    for (const [, name] of rows[1].matchAll(/var\((--[\w-]+)\)/g)) {
        const height = declared.get(name);
        if (!height?.endsWith('px')) return null;
        total += Number(height.slice(0, -2));
    }

    return total;
}

/**
 * The band of the screen an overlay takes, top edge and bottom edge, read off
 * where it is hung and how far it is allowed to run. The content's own height
 * is nowhere in the stylesheet, which is what makes an overlay checkable at
 * all: a declared bound is a promise about where it stops, and an overlay
 * without one could be any height and cannot be measured against anything.
 */
function verticalBand(css, selectors, screen) {
    const box = resolved(css, selectors, screen);
    const bound = length(box.get('max-height'), screen, box);
    if (bound === null) return null;

    const top = length(box.get('top'), screen, box);
    if (top !== null) return { from: top, to: top + bound };

    const bottom = length(box.get('bottom'), screen, box);
    if (bottom === null) return null;
    return { from: screen.height - bottom - bound, to: screen.height - bottom };
}

/**
 * Whether the readouts are stood down for the breakdown on a screen of a given
 * size. The rule is one declaration, but which screens it is written inside is
 * the whole of what it is worth: out in the open it fired wherever the pads
 * were, including the screens the card had already passed the stack on.
 */
function standsDown(css, screen) {
    return sheets(css, screen).some(source => styleRules(source).some(rule =>
        rule.selectors.some(selector =>
            /#game-mode\.floated\.reporting\s*~\s*#hud\.floated/.test(selector))
        && /visibility:\s*hidden/.test(rule.body ?? '')));
}

/**
 * Whether the card is hung in the same lane the readouts are. On a screen too
 * short for the stack the readouts take the band between the two pad clusters
 * and the card is narrowed to that same lane, which is the one arrangement
 * where width settles nothing: the two are in one column however wide the
 * screen gets.
 */
function sharesTheLane(css, screen) {
    const lane = length(resolved(css, ['#hud', '#hud.floated'], screen).get('left'), screen);
    const card = resolved(css, ['#game-mode', '#game-mode.floated'], screen);
    const width = length(card.get('max-width'), screen, card);

    return lane !== null && width !== null && screen.width - lane * 2 === width;
}

/**
 * Whether the card and the readouts are given the same part of the screen, and
 * so whether there is anything for the stand-down to trade for. They meet when
 * their bands overlap down the screen and the screen is too narrow to have put
 * them side by side - or when both are in the lane, where width settles
 * nothing.
 */
function cardMeetsReadouts(css, screen) {
    const card = verticalBand(css,
        ['#game-mode', '#game-mode.floated', '#game-mode.floated.reporting'], screen);
    const readouts = verticalBand(css, ['#hud', '#hud.floated'], screen);
    if (!card || !readouts) return false;
    if (card.to <= readouts.from || readouts.to <= card.from) return false;

    return screen.width <= CARD_CLEARS_STACK || sharesTheLane(css, screen);
}

/**
 * How deep a band the pads take off the bottom of the screen, read off the
 * page rather than written down here: three rows of cells, the gaps between
 * them, and the inset the whole cross is held off the edge by. Every overlay
 * that has to clear the pads is measured against this, so a pad grown a row
 * taller moves all of them at once instead of leaving them behind.
 */
function padBandDepth(css) {
    const rows = declarations(css, '.touch-cluster').get('grid-template-rows');
    const gap  = pixels(css, '.touch-cluster', 'gap');
    const inset = declarations(css, '#touch-controls').get('padding')?.split(/\s+/).pop();

    const cells = rows?.match(/repeat\((\d+),\s*(\d+)px\)/);
    if (!cells || gap === null || !inset?.endsWith('px')) return null;

    const count = Number(cells[1]);
    return count * Number(cells[2]) + (count - 1) * gap + Number(inset.slice(0, -2));
}

/** How far in from each edge a cluster of pads reaches. */
function clusterReach(css) {
    const columns = declarations(css, '.touch-cluster').get('grid-template-columns');
    const gap     = pixels(css, '.touch-cluster', 'gap');
    const inset   = declarations(css, '#touch-controls').get('padding')?.split(/\s+/)[1];

    const cells = columns?.match(/repeat\((\d+),\s*(\d+)px\)/);
    if (!cells || gap === null || !inset?.endsWith('px')) return null;

    const count = Number(cells[1]);
    return count * Number(cells[2]) + (count - 1) * gap + Number(inset.slice(0, -2));
}

/**
 * The top of a phone holds three things at once when the pads are out: the
 * ladder the corner sent up there, the chart that was already in the other
 * corner, and the readouts down the left. Floated over the readouts, the ladder
 * covered the right-hand end of the airspeed, the altitude, the vertical speed
 * and the heading - four of the things a pilot is flying on - so the three of
 * them are given the screen between them rather than the same part of it.
 */
test('the floated ladder is clear of the readouts and the chart it shares a screen with', () => {
    const ladder = {
        top:    pixels(indexHtml, '#attitude.floated', 'top'),
        left:   pixels(indexHtml, '#attitude.floated', 'left'),
        height: pixels(indexHtml, '#attitude.floated', 'height'),
        width:  pixels(indexHtml, '#attitude.floated', 'width')
    };
    const chart = {
        top:    pixels(indexHtml, '#minimap', 'top'),
        right:  pixels(indexHtml, '#minimap', 'right'),
        height: pixels(indexHtml, '#minimap', 'height'),
        width:  pixels(indexHtml, '#minimap', 'width')
    };
    const readouts = pixels(indexHtml, '#hud.floated', 'top');

    assert.ok(Object.values(ladder).every(Number.isFinite), 'the floated ladder should be placed in pixels');
    assert.ok(Object.values(chart).every(Number.isFinite), 'and so should the chart it joins up there');
    assert.ok(Number.isFinite(readouts),
        'the readouts need somewhere to go, or the ladder is drawn over them');

    // Pinned to opposite edges, the two instruments meet only on a screen
    // narrower than they are together - which is narrower than a phone comes.
    const together = ladder.left + ladder.width + chart.width + chart.right;
    assert.ok(together < NARROWEST_PHONE,
        `the ladder and the chart want ${together}px and a phone gives ${NARROWEST_PHONE}px`);
    assert.ok(pixels(indexHtml, '#attitude.floated', 'right') === null
        && !styled(indexHtml, '#attitude.floated', /transform/),
        'the ladder is pinned to its edge rather than centred over whatever is behind it');

    // And the readouts start below the lower edge of both, rather than beside
    // one of them at a width nobody chose.
    for (const [name, box] of [['ladder', ladder], ['chart', chart]]) {
        assert.ok(readouts >= box.top + box.height,
            `the readouts start at ${readouts}px and the ${name} ends at ${box.top + box.height}px`);
    }
});

// The notice goes in the band the readouts left between themselves and the
// ladder, on the same left edge as both. Centred, it ran over the readouts on a
// 320 pixel screen, which is the width they were dropped down the page for.
test('the muted notice is floated into the band the two left it', () => {
    const notice   = pixels(indexHtml, '#audio-muted.floated', 'top');
    const readouts = pixels(indexHtml, '#hud.floated', 'top');
    const ladder   = pixels(indexHtml, '#attitude.floated', 'top')
                   + pixels(indexHtml, '#attitude.floated', 'height');

    assert.ok(Number.isFinite(notice), 'the notice should be placed in pixels');
    assert.ok(notice >= ladder, `the notice starts at ${notice}px and the ladder ends at ${ladder}px`);
    assert.ok(notice < readouts, `and the readouts start at ${readouts}px, below it`);
    assert.equal(pixels(indexHtml, '#audio-muted.floated', 'left'),
        pixels(indexHtml, '#attitude.floated', 'left'),
        'on the left edge the ladder and the readouts share, clear of the chart on the right');
});

// --- The interactive environment builder ----------------------------------

/**
 * A panel added to the markup and not to the stylesheet is a card with no card
 * around it: the rows draw as bullets over the world and the title has no box.
 */
test('the builder picker is styled as a card like the panels beside it', () => {
    const rule = styleRule(indexHtml, 'build-picker');
    assert.ok(rule, 'index.html should style #build-picker');
    assert.ok(/display:\s*none/.test(rule), 'and it should start hidden');
    assert.ok(/position:\s*fixed/.test(rule), 'and lie over the world rather than in the page');
    assert.ok(/overflow-y:\s*auto/.test(rule),
        'and scroll rather than running off the bottom of a short window');

    for (const selector of ['#build-picker h2', '#build-picker h3', '#build-picker small']) {
        assert.ok(new RegExp(`${selector}[,\\s]`).test(indexHtml), `index.html should style ${selector}`);
    }
});

test('the picker is headed with the name of the entry that opens it', () => {
    assert.ok(indexHtml.includes(`<h2>${PICKER_TITLE}</h2>`),
        `index.html should head the picker ${PICKER_TITLE}`);
    assert.ok(indexHtml.includes(`<h3>${PICKER_HEADING}</h3>`),
        `and say what the cards under it are`);
    assert.equal(PICKER_TITLE, BUILDER_LABEL,
        'which is the one name, on the entry and on the screen it opens');
});

// The six canvases are read off the environment registry, so a preset added
// later is a card without an edit to the page.
test('the picker leaves its two lists empty for the registry to fill', () => {
    for (const id of ['build-picker-cards', 'build-picker-actions']) {
        assert.ok(new RegExp(`<ul id="${id}">\\s*</ul>`).test(indexHtml),
            `the entries are drawn from js/build-picker.js, so the page should leave #${id} empty`);
    }

    for (const card of pickerCards()) {
        assert.ok(!indexHtml.includes(card.label),
            `index.html names the ${card.label} canvas, which the registry publishes`);
    }
});

// Two columns, which is how the walkthrough lays the six out, and a card is
// taller than a row because it carries a line about the ground it starts from.
test('the canvases are drawn as cards in two columns rather than as a list', () => {
    assert.ok(styled(indexHtml, '#build-picker-cards', /display:\s*grid/),
        'the cards should be laid out as a grid');
    assert.ok(styled(indexHtml, '#build-picker-cards', /grid-template-columns:\s*repeat\(2/),
        'in two columns');
    assert.ok(styled(indexHtml, '#build-picker-cards li', /min-height/),
        'and a card should have a height to carry its label and its line');
    assert.ok(/#build-picker-cards li\[data-note\]::after[,\s]/.test(indexHtml),
        'index.html should draw the line under a card');
});

/**
 * The builder's entry is 31 characters, nearly twice the next longest label
 * either card carries, and at the spacing the rows are set at it is wider than
 * a 320-pixel screen.
 *
 * A browserless suite cannot measure text, so what it can hold is that the two
 * cards close up at a width where the longest label would not otherwise fit -
 * which is the check the card-height work recommended for exactly this case.
 */
test('the two menu cards close up where the longest label would not fit', () => {
    const longest = [...START_MENU_ENTRIES, ...PAUSE_MENU_ENTRIES]
        .reduce((worst, entry) => Math.max(worst, entry.label.length), 0);

    assert.equal(longest, BUILDER_LABEL.length,
        'the builder should be the longest label either menu carries');

    const narrow = indexHtml.match(/@media \(max-width: 480px\) \{[\s\S]*?\n        \}/);
    assert.ok(narrow, 'index.html should carry a narrow-screen rule for the two cards');
    assert.ok(/#pause-menu li,\s*\n\s*#start-menu li \{/.test(narrow[0]),
        'and it should be the two cards the long label is drawn on');
    assert.ok(/letter-spacing:\s*1px/.test(narrow[0]), 'closing the space between the letters');
    assert.ok(/font-size:\s*12px/.test(narrow[0]), 'and setting the row smaller');
});

test('the control list names the builder as what L opens', () => {
    const { body: list } = elementBody(indexHtml, 'controls-help-list');
    assert.match(list, /L - Interactive Environment Builder/,
        'the list should say what L opens now');
    assert.ok(!/L - Element Editor/.test(list), 'and not what it used to open');
});

/**
 * The entry and the key read one predicate, so the menu and the keyboard cannot
 * come to disagree about when the builder is reachable.
 *
 * js/main.js imports Three.js and cannot be imported here, so this is read off
 * its source the way every other wiring check in this file is.
 */
test('the menu entry and the key both ask whether the builder is ready', () => {
    const predicate = mainSource.match(/builderReady\(\)\s*\{([\s\S]*?)\n    \}/);
    assert.ok(predicate, 'js/main.js should define builderReady()');
    assert.match(predicate[1], /!isRunning\(this\.run\)/,
        'a game mode brings its own ground, so there is nothing to be building while one runs');

    const keyed = mainSource.match(/isBuilderOpenKey\(e\.code\)[^\n]*/g) ?? [];
    assert.equal(keyed.length, 2, 'the key is read on the title screen and over a flight');
    for (const read of keyed) {
        assert.match(read, /this\.builderReady\(\)/, `${read.trim()} should read the one predicate`);
    }

    assert.match(mainSource, /const ready = this\.builderReady\(\);/,
        'and the menus read it once rather than working it out a second way');
    assert.match(mainSource, /setMenuEntries\(this\.pauseMenuState, pauseMenuEntries\(ready\)\)/,
        'building its entries from that same answer');
});

/**
 * And both screens are held to it, from the one place.
 *
 * A game mode can be chosen from the title screen's own panel before anything
 * has flown, and the run is live from that moment, so the title screen's entry
 * goes dead at the same instant the pause menu's does. It is synced beside the
 * pause menu rather than from a second place of its own, because two readings
 * of one predicate are two things that can drift apart - which is the whole
 * reason `builderReady()` exists.
 */
test('the title screen drops the builder entry on the same predicate the pause menu does', () => {
    const body = mainSource.match(/syncBuilderEntry\(\)\s*\{[\s\S]*?\n    \}/);
    assert.ok(body, 'js/main.js should define syncBuilderEntry()');

    assert.match(body[0], /setMenuEntries\(this\.startMenuState, startMenuEntries\(ready\)\)/,
        'the start menu should be built from the same answer');
    assert.match(body[0], /this\.startMenu\.rebuild\(this\.startMenuState\)/,
        'and its card drawn again, because a row carries its place in the menu');
    assert.match(body[0], /setMenuEntries\(this\.pauseMenuState, pauseMenuEntries\(ready\)\)/,
        'beside the pause menu rather than instead of it');

    assert.match(body[0], /if \(ready === this\.builderEntryReady\) return;/,
        'and only a change should rebuild either card');

    const syncs = mainSource.match(/this\.syncBuilderEntry\(\);/g) ?? [];
    assert.equal(syncs.length, 1, 'read from the one place the overlays are synced in');

    const built = mainSource.match(/startMenuEntries\(/g) ?? [];
    assert.equal(built.length, 1, 'and the start menu built from it in one place and no other');
});

test('both menus open the builder through the one function the key opens it with', () => {
    const opens = mainSource.match(/case BUILDER_ENTRY_ID:[\s\S]*?break;/g) ?? [];
    assert.equal(opens.length, 2, 'the start menu and the pause menu should both carry the entry');

    for (const open of opens) {
        assert.match(open, /this\.openBuilder\(BUILD_FROM_(TITLE|PAUSE)\)/,
            'and each should say where it was chosen from');
    }

    const body = mainSource.match(/openBuilder\(from = BUILD_FROM_TITLE\)\s*\{[\s\S]*?\n    \}/);
    assert.ok(body, 'js/main.js should define openBuilder(from)');
    assert.match(body[0], /openBuildMode\(this\.builder, from, builtWorld\(this\.editor\)\)/,
        'carrying what opened it into the session, and the built world it goes back to');
    assert.match(body[0], /if \(buildModeDrawing\(this\.builder\)\) this\.showCanvas\(this\.builder\.environment\);/,
        'drawing that world\'s canvas straight away when there is one, with no picker in front of it');
});

/**
 * A canvas is the world being built rather than flown, so the flight stands
 * down for as long as one is open.
 *
 * Both halves matter and neither is visible from the other. Laying ground
 * around the aircraft would put the grid back out under a session that is
 * deliberately drawing one tile; letting the chase camera place the view would
 * leave it standing behind an aircraft nobody is flying.
 */
test('a canvas stands the flight down rather than being drawn behind it', () => {
    const frame = mainSource.match(/animate\(\)\s*\{[\s\S]*?\n    \}/);
    assert.ok(frame, 'js/main.js should define animate()');

    assert.match(frame[0], /const canvas = buildModeDrawing\(this\.builder\);/,
        'the frame should know whether a canvas is open');
    assert.match(frame[0], /if \(!canvas\) this\.flyOver\(/,
        'and not lay the grid out around the aircraft while one is');
    assert.match(frame[0], /if \(canvas\) this\.trackCanvasCamera\(elapsed\);\s*\n\s*else this\.camera2\.update\(dt\);/,
        'and hold the camera over the canvas rather than behind the aircraft, moved by the real clock');
    assert.match(frame[0], /buildModeShowing\(this\.builder\)/,
        'and freeze the clock for the whole session, picker included');
});

test('opening a canvas draws one tile of it, with no strip and the camera held over it', () => {
    const start = methodBody(mainSource, 'startCanvas');
    assert.ok(start, 'js/main.js should define startCanvas()');
    assert.match(start, /beginCanvas\(this\.builder, environmentId, keptPlacements\(this\.editor, environmentId\),\s*canvasWorld\(this\.editor, environmentId\), keptFlight\(this\.editor, environmentId\)\)/,
        'which opens with what an earlier session kept on it already committed, over the rows of the world as they were kept');
    assert.match(start, /this\.showCanvas\(environmentId\);/,
        'and draws it the way a builder reopening onto its built world does');

    const show = methodBody(mainSource, 'showCanvas');
    assert.ok(show, 'js/main.js should define showCanvas()');
    assert.match(show, /this\.terrain\.setCanvas\(true\)/, 'one tile rather than nine');
    assert.match(show,
        /setEnvironment\(environmentId, \{\s*runway: false,\s*elements: canvasElements\(getEnvironment\(environmentId\), this\.builder\)\s*\}\)/,
        'on the canvas the picker chose, with nothing prepared to arrive on and drawn from what is on it');
    assert.match(show, /this\.holdCanvasView\(\)/, 'and the camera held over it');

    const leaving = mainSource.match(/leaveBuilder\(changed = false\)\s*\{[\s\S]*?\n    \}/);
    assert.ok(leaving, 'js/main.js should define leaveBuilder()');
    assert.match(leaving[0], /this\.terrain\.setCanvas\(false\)/, 'and leaving puts the grid back');
    assert.match(leaving[0], /this\.releaseCanvasView\(\)/, 'with the flight camera and its fog');
});

/**
 * And the flight under the canvas comes back with its own ground.
 *
 * What the flight keeps is held by `startsAfresh` in `test/flight-state.test.js`,
 * over a stand-in aircraft, because the rule is a pure reading. What cannot be
 * held there is the wiring: a `refreshWorld` that was never told the world is
 * being restored would read a rebuild the way the settings panel's rebuild is
 * read, and put the aircraft back at the start of a flight nothing had ended.
 * The sequence itself needs a renderer to lay ground in, so this is read off
 * the source the way every other wiring check in this file is.
 */
test('leaving a canvas restores the flight world rather than choosing a new one', () => {
    assert.match(mainSource, /refreshWorld\(\{ restored = false \} = \{\}\) \{/,
        'refreshWorld should take whether the world is being laid again or changed');
    assert.match(mainSource, /if \(startsAfresh\(\{\s*\n\s*rebuilt,\s*\n\s*startChanged: changed,/,
        'and read what that meant for the aircraft through the one pure rule');
    assert.match(mainSource, /\n\s*restored\s*\n\s*\}\)\) this\.aircraft\.reset\(\);/,
        'with the restore among what it reads');

    const leaving = mainSource.match(/leaveBuilder\(changed = false\)\s*\{[\s\S]*?\n    \}/);
    assert.match(leaving[0], /const resumed = !titleShowing\(this\.titleState\);\s*this\.refreshWorld\(\{ restored: resumed \}\);/,
        'leaving a canvas should say the flight paused before it is being resumed - a kept world that changed the ground included');
    assert.match(leaving[0], /this\.flyOver\(this\.aircraft\.getPosition\(\)\);\s*if \(resumed && changed\) this\.reseatAircraft\(\);/,
        'and put the aircraft back over the new ground once it is laid under it, before a frame is flown');
    assert.ok(!/this\.refreshWorld\(\);/.test(leaving[0]),
        'and never ask for the plain refresh, which reads a restore as a world that changed');
});

// --- The canvas's way out, palette and control list --------------------------

/**
 * A started canvas once answered nothing but two keys it never named. What a
 * canvas carries now is the chrome that says how to work it and how to leave
 * it: a palette and a control list, each hidden until a canvas is open.
 */
test('a canvas carries a palette and a control list, styled and hidden until one opens', () => {
    for (const id of ['build-palette', 'build-help']) {
        const rule = styleRule(indexHtml, id);
        assert.ok(rule, `index.html should style #${id}`);
        assert.match(rule, /display:\s*none/, `#${id} should start hidden`);
        assert.match(rule, /position:\s*fixed/, 'and lie over the canvas rather than in the page');
    }

    const tile = styleRule(indexHtml, 'build-palette button[data-tool]') ?? '';
    for (const side of ['width', 'height']) {
        const size = Number(tile.match(new RegExp(`(?:^|[^-])${side}:\\s*(\\d+)px`))?.[1]);
        assert.ok(size >= 44, `a tile should be ${side === 'width' ? 'wide' : 'tall'} enough for a fingertip, the only way out a touch screen has: ${size}`);
    }
    assert.ok(styled(indexHtml, '#build-palette button[data-tool="accept"]', /grid-column:\s*2;/),
        'and the way out should sit at the foot of the right-hand column, where the art puts its tick');
    assert.ok(styled(indexHtml, '#build-palette button[aria-pressed="true"]', /box-shadow:\s*0 0 0 4px #90c090/),
        'with the live tool ringed in the art\'s green');
});

test('the palette is drawn from the tools that work rather than written into the page', () => {
    assert.match(indexHtml, /<nav id="build-palette" aria-label="Builder tools"><\/nav>/,
        'index.html should leave the palette empty for the registry to fill');

    const drawn = methodBody(mainSource, 'drawPalette');
    assert.ok(drawn, 'js/main.js should define drawPalette()');
    assert.match(drawn, /for \(const tool of paletteTools\(built\)\)/, 'one tile per tool that works');
    assert.match(drawn, /document\.createElement\('button'\)/,
        'each a button, which focus and a screen reader can find as well as a pointer');
    assert.match(drawn, /tile\.type = 'button'/);
});

/**
 * Three ways out - the accept tile, Escape on a canvas and the picker's BACK -
 * reach one call, so they cannot come to ask different questions once the
 * confirms are asked from it.
 */
test('the tile, the key and the picker leave through the one way out', () => {
    const asked = methodBody(mainSource, 'requestLeaveBuilder');
    assert.ok(asked, 'js/main.js should define requestLeaveBuilder()');
    assert.match(asked, /requestLeave\(this\.builder\)/, 'asking the session');
    assert.match(asked, /if \(asked\?\.leave\) this\.leaveBuilder\(\);/, 'and leaving only on its answer');

    assert.match(methodBody(mainSource, 'onPaletteClick'),
        /if \(id === ACCEPT_TOOL\) this\.requestLeaveBuilder\(\);/, 'the accept tile asks');
    assert.match(methodBody(mainSource, 'onBuilderKey'),
        /if \(leavesBuilder\(this\.builder, e\.code\)\) \{\s*this\.requestLeaveBuilder\(\);/,
        'Escape asks, by the keys the screen it is on is left by');
    assert.match(methodBody(mainSource, 'choosePickerRow'),
        /PICKER_LEFT\) \{\s*this\.requestLeaveBuilder\(\);/, 'and the picker\'s BACK asks');

    assert.ok(!/isBuilderCloseKey/.test(mainSource),
        'and no handler reads one list of close keys for both screens');
});

test('the palette and the control list are shown for a canvas and for nothing else', () => {
    const sync = methodBody(mainSource, 'syncOverlays');
    assert.match(sync, /const canvas\s*=\s*builder && buildModeDrawing\(this\.builder\);/,
        'the overlays should know whether a canvas is open, not only whether the builder is');
    assert.match(sync, /this\.overlays\.palette\.style\.display\s*=\s*canvas \? 'grid' : 'none';/);
    assert.match(sync, /this\.overlays\.buildHelp\.style\.display\s*=\s*canvas \? 'block' : 'none';/);
});

test('H works the canvas\'s list before the way out reads the key', () => {
    const keyed = methodBody(mainSource, 'onBuilderKey');
    const help  = keyed.indexOf('applyHelpKey(this.buildHelpState');
    const leave = keyed.indexOf('leavesBuilder(this.builder');

    assert.ok(help >= 0, 'the builder should read H for its own list');
    assert.ok(help < leave, 'ahead of the way out');
    assert.match(keyed, /buildModeDrawing\(this\.builder\) && applyHelpKey/,
        'and only on a canvas, where the list is');
});

// --- The pointer and the camera on a canvas ----------------------------------

/**
 * The pointer reaches the canvas through one set of listeners on the renderer's
 * own element. A wheel listener left passive cannot stop the page zooming under
 * it, so how it is registered is the half of the claim source text can hold.
 */
test('the renderer\'s canvas listens for the pointer, with the wheel kept from the page', () => {
    const wired = methodBody(mainSource, 'setupBuilderPointer');
    assert.ok(wired, 'js/main.js should define setupBuilderPointer()');
    assert.match(wired, /const surface = this\.renderer\.domElement;/, 'on the renderer\'s own canvas');

    for (const name of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'contextmenu']) {
        assert.ok(wired.includes(`addEventListener('${name}'`), `listening for ${name}`);
    }
    assert.match(wired, /addEventListener\('wheel',\s*\(e\) => this\.onCanvasWheel\(e\), \{ passive: false \}\)/,
        'and for the wheel non-passively, so it can keep the page from zooming');
    assert.match(wired, /addEventListener\('contextmenu', \(e\) => \{\s*if \(buildModeDrawing\(this\.builder\)\) e\.preventDefault\(\);\s*\}\);/,
        'the right button\'s menu kept off only while a canvas is open, and nothing of the builder\'s opened from it');
    assert.doesNotMatch(mainSource, /onCanvasMenu|rightPress/,
        'a right click is read off the right button\'s release, never off the menu event some systems send at the press');

    const setups = mainSource.match(/this\.setupBuilderPointer\(\);/g) ?? [];
    assert.equal(setups.length, 1, 'attached once, for as long as the page is open');
});

/**
 * The listeners are there for the whole page, so the flight is left alone by
 * every one of them returning unless a canvas is open - by construction rather
 * than by each remembering to be careful.
 */
test('every pointer handler on the canvas stands down unless a canvas is open', () => {
    for (const name of ['onCanvasPress', 'onCanvasDrag', 'onCanvasWheel']) {
        const body = methodBody(mainSource, name);
        assert.ok(body, `js/main.js should define ${name}()`);
        assert.match(body, /if \(!buildModeDrawing\(this\.builder\)/, `${name} should return off a canvas`);
    }

    const press = methodBody(mainSource, 'onCanvasPress');
    assert.match(press, /const tool\s*= buildModeTool\(this\.builder\);\s*const gesture = cameraGesture\(e, tool\);/,
        'a press is the camera\'s only when the press and the live tool make a gesture');
    assert.match(press, /if \(!gesture\) \{\s*(\/\/[^\n]*\n\s*)*if \(e\.button === 0 && !\(e\.shiftKey && dropsAtClick\(tool\)\) && drawAgain\(this\.builder\)\) this\.draftKept\(\);\s*if \(e\.button === 0 && !e\.shiftKey && dropsAtClick\(tool\)\) this\.dropAt\(e\);\s*else if \(e\.button === 0 && \(tool === LASSO_PALETTE_TOOL \|\| extrudeDrawing\(this\.builder\)\s*\|\| sculptGestureLive\(this\.builder\) === SCULPT_REGION_GESTURE\)\) this\.lassoPress\(e\);\s*else if \(e\.button === 0 && eyeDropperArmed\(this\.builder\)\) this\.dropperAt\(e\);\s*else if \(e\.button === 0 && extrudeStage\(this\.builder\) === EXTRUDE_SURFACES\) this\.surfacePress\(e\);\s*else if \(e\.button === 0 && isStrokeTool\(tool\)\) this\.strokePress\(e\);\s*else if \(e\.button === 0 && insertsTemplate\(tool\)\) this\.insertAt\(e\);\s*else if \(e\.button === 0 && placesStartPoint\(tool\)\) this\.startPointAt\(e\);\s*else if \(e\.button === 0 && insertsCity\(tool\)\) this\.cityAt\(e\);\s*return;\s*\}/,
        'and a plain press of the main button is a tool\'s that drops at a click, the lasso\'s, the eye dropper\'s, an extrusion\'s surface\'s, a stroke tool\'s or Insert Runway\'s');
    assert.match(press, /setPointerCapture\(e\.pointerId\)/,
        'and is captured, so a drag over the palette stays the drag it began as');

    assert.match(methodBody(mainSource, 'onCanvasWheel'), /e\.preventDefault\(\);/,
        'and the wheel is kept from the page');
});

test('a finger on a canvas is a gesture and not a scroll, and only on a canvas', () => {
    assert.match(methodBody(mainSource, 'syncOverlays'),
        /this\.renderer\.domElement\.style\.touchAction = canvas \? 'none' : '';/);
});

// Escape steps out of the innermost thing first, so a drag being made ends
// where it is rather than the builder being left from under it.
test('Escape ends a drag before it asks to leave', () => {
    const keyed = methodBody(mainSource, 'onBuilderKey');
    const ends  = keyed.indexOf('if ((this.canvasDrag || this.gumballDrag || this.lassoDrawing || this.strokeDrawing || this.marquee)');
    const leave = keyed.indexOf('leavesBuilder(this.builder');

    assert.ok(ends >= 0, 'the builder should end a drag on the leave key');
    assert.ok(ends < leave, 'ahead of the way out');
    // A marquee is one of the drags. Left off the list it is the one gesture
    // Escape walks out of the canvas from the middle of rather than out of.
    assert.match(keyed.slice(ends),
        /^if \(\(this\.canvasDrag \|\| this\.gumballDrag \|\| this\.lassoDrawing \|\| this\.strokeDrawing \|\| this\.marquee\)\s*&& isCanvasLeaveKey\(e\.code\)\) \{\s*this\.endCanvasDrag\(\);\s*this\.endGumballDrag\(\);\s*this\.cancelLasso\(\);\s*this\.cancelStroke\(\);\s*this\.endMarquee\(\);\s*return;/,
        'the view\'s drag, a handle\'s, a shape half drawn, a stroke half laid and a marquee alike');
});

test('a held key moves the view by the frame, and leaving lets go of it', () => {
    const keyed = methodBody(mainSource, 'onBuilderKey');
    assert.match(keyed, /if \(isBuildMoveKey\(e\.code\)\) \{\s*e\.preventDefault\(\);\s*this\.buildKeys\.add\(e\.code\);/,
        'a move key is held rather than acted on');

    const frame = methodBody(mainSource, 'trackCanvasCamera');
    assert.match(frame, /moveBuildCamera\(this\.buildCamera, moveIntent\(this\.buildKeys\), elapsed\)/,
        'and the frame moves the view on the real clock');
    assert.match(frame, /this\.placeCanvasCamera\(\);/, 'then stands the camera where the state says');
    assert.match(methodBody(mainSource, 'placeCanvasCamera'),
        /clearOfGround\(position, this\.terrain\.getTerrainHeightAt\(position\.x, position\.z\)\)/,
        'with the camera kept above the ground under it');

    assert.match(mainSource, /window\.addEventListener\('keyup', \(e\) => \{\s*this\.buildKeys\.delete\(e\.code\);/);
    // The window losing the keys lets go of both holds a key can be in the
    // middle of: the moves, and the one that reaches Select. A release made
    // behind another window never arrives, so a hold left standing here is a
    // canvas stuck on Select with no key down.
    assert.match(mainSource,
        /window\.addEventListener\('blur', \(\) => \{\s*this\.buildKeys\.clear\(\);\s*this\.letSelectGo\(\);\s*\}\);/);

    const leaving = methodBody(mainSource, 'leaveBuilder');
    assert.match(leaving, /this\.endCanvasDrag\(\);\s*this\.buildKeys\.clear\(\);/,
        'and a drag or a held key does not outlive the canvas it was moving');
});

test('a canvas opens on a camera seeded from the hold', () => {
    assert.match(methodBody(mainSource, 'showCanvas'),
        /this\.buildCamera = createBuildCamera\(this\.terrain\.size\);/);
});

// --- Ground picking ----------------------------------------------------------

/**
 * A pick is cast from the camera as the state now stands rather than as the
 * last frame drew it - several wheel notches land between frames - and it is
 * read against the canvas's own ground and square, so a ray that meets ground
 * off the canvas is a miss rather than a point moved onto its edge.
 */
test('a pick is cast from the camera as it stands, against the canvas alone', () => {
    const pick = methodBody(mainSource, 'pickCanvasPoint');
    assert.ok(pick, 'js/main.js should define pickCanvasPoint()');
    assert.match(pick, /const ray = this\.aimCanvasRay\(clientX, clientY\);\s*return ray \? this\.pickGroundAlong\(ray\) : null;/,
        'aimed once and read against the ground, so a pick that asks both questions aims once');

    // The ray is aimed from the camera as the state says it stands rather than
    // as the last frame drew it, and nothing is aimed off a canvas at all.
    const aim = methodBody(mainSource, 'aimCanvasRay');
    const placed = aim.indexOf('this.placeCanvasCamera();');
    const cast   = aim.indexOf('this.pointerRay.setFromCamera(');
    assert.ok(placed >= 0 && cast > placed, 'the camera is stood where the state says before the ray is cast');
    assert.match(aim, /if \(!buildModeDrawing\(this\.builder\)/, 'and nothing is picked off a canvas');

    const along = methodBody(mainSource, 'pickGroundAlong');
    assert.match(along, /bounds: this\.canvasGround\.bounds/, 'and only the canvas may be picked');
    assert.match(along, /pickGround\(ray\.origin, ray\.direction, \(x, z\) => this\.terrain\.getTerrainHeightAt\(x, z\)/,
        'against the ground the canvas is drawn from');

    assert.match(methodBody(mainSource, 'showCanvas'), /this\.canvasGround = this\.readCanvasGround\(\);/,
        'the ground a pick reads is worked out when the canvas opens');
    assert.match(methodBody(mainSource, 'placeCanvasCamera'), /this\.camera\.updateMatrixWorld\(\);/,
        'and a camera stood between frames is one a ray can be cast from');
});

test('the wheel zooms toward the ground under the pointer', () => {
    const wheel = methodBody(mainSource, 'onCanvasWheel');
    assert.match(wheel, /const point = this\.pickCanvasPoint\(e\.clientX, e\.clientY\);/);
    assert.match(wheel, /const travel = wheelPixels\(e\.deltaY, e\.deltaMode\) \* \(this\.buildCameraSpeed \?\? 1\);\s*this\.buildCamera = zoomBuildCameraToward\(this\.buildCamera, travel, point\);/,
        'scaled by the builder\'s camera speed');
});

// A range gated shut is held on the element editor the way a locked box is on
// the settings panel: listed and dimmed rather than drawn as a live row.
test('a held row on the element editor is drawn dimmed', () => {
    assert.ok(styled(indexHtml, '#element-editor-menu li.locked', /opacity:\s*0\.6/),
        'index.html should dim a locked row on the element editor');
});

// --- The dock ----------------------------------------------------------------

/**
 * The fields scroll and nothing else does: the heading and the answers sit
 * outside the part that scrolls, so a long panel can never push the accept and
 * the cancel below the fold.
 */
test('the dock scrolls its fields between a pinned heading, a pinned bar and pinned answers', () => {
    const dock = indexHtml.match(/<aside id="build-dock"[^>]*>([\s\S]*?)<\/aside>/);
    assert.ok(dock, 'index.html should carry the dock');
    // The bar carries a role its label belongs to. A bare `div` maps to
    // `generic`, which prohibits a name from the author, so the `aria-label`
    // was dropped and the bar read as four loose buttons between the heading
    // and the fields. `group` names it without promising the arrow-key
    // navigation `toolbar` is expected to bring and the bar does not have.
    assert.match(dock[1], /^\s*<h3 data-dock="heading"><\/h3>\s*<div id="build-dock-bar" data-dock="bar" role="group" aria-label="[^"]+"><\/div>\s*<div id="build-dock-fields" data-dock="fields"><\/div>\s*<div id="build-dock-actions" data-dock="actions"><\/div>\s*$/,
        'heading, the bar with a role that takes its label, then the fields, then the answers');

    assert.ok(styled(indexHtml, '#build-dock-bar', /flex:\s*none/), 'the bar does not scroll with the fields');
    assert.ok(styled(indexHtml, '#build-dock-fields', /overflow-y:\s*auto/), 'the fields scroll');
    assert.ok(styled(indexHtml, '#build-dock-fields', /overscroll-behavior:\s*contain/),
        'and keep the wheel to themselves at either end');
    assert.ok(styled(indexHtml, '#build-dock-fields', /min-height:\s*0/), 'shrinking to the room the dock has');
    assert.ok(styled(indexHtml, '#build-dock h3', /flex:\s*none/), 'the heading does not');
    assert.ok(styled(indexHtml, '#build-dock-actions', /flex:\s*none/), 'and neither do the answers');
    assert.ok(styled(indexHtml, '#build-dock', /max-height:\s*calc\(100vh - 40px\)/), 'inside the window');

    // A section's own answers - Flatten's PICK LEVEL - are drawn into the
    // fields instead, so they scroll with the rows they belong to and cost
    // them nothing. The pinned bar is what settles a draft; an answer offered
    // with nothing in hand is never on it.
    assert.ok(styled(indexHtml, '.dock-section-answers', /display:\s*flex/),
        'a section\'s answers stand in a row of their own among the rows');
    assert.ok(styled(indexHtml, '.dock-section-answers', /flex-wrap:\s*wrap/),
        'wrapping on a narrow dock rather than running off it, as the two bars do');
    assert.match(panelViewSource,
        /drawSectionAnswers\(section\) \{[\s\S]*?answer\.className = 'dock-action';[\s\S]*?this\.fields\.append\(line\);/,
        'drawn with the bar\'s own class, into the part that scrolls');
});

test('the dock is drawn by the one panel view and read back every canvas frame', () => {
    assert.match(mainSource, /this\.dockView = new PanelView\(this\.overlays\.dock, \{/);
    assert.match(methodBody(mainSource, 'trackCanvasCamera'), /this\.syncDock\(\);/,
        'so Select\'s panel reads back what a gesture just did');
    assert.match(methodBody(mainSource, 'syncOverlays'), /this\.syncDock\(canvas\);/,
        'and comes off with the canvas');

    const sync = methodBody(mainSource, 'syncDock');
    assert.match(sync, /dockContent\(this\.builder, \{/, 'what it shows is the pure module\'s to say');
});

// --- The dock's bar, the outliner, and the two steps ------------------------------

/**
 * The bar is pressed through one handler, which is what keeps a step and a
 * switch the session's rather than any panel's.
 */
test('the dock\'s bar is wired to the session rather than to a panel', () => {
    assert.match(mainSource, /onBar:\s*\(id\) => this\.onDockBar\(id\)/);

    const bar = methodBody(mainSource, 'onDockBar');
    assert.match(bar, /if \(id === DOCK_UNDO\.id \|\| id === DOCK_REDO\.id\) \{\s*this\.stepHistory\(id === DOCK_UNDO\.id\);/,
        'the two histories go to the one step');
    assert.match(bar, /const snap = barSnap\(id\);\s*if \(snap == null \|\| !toggleBuildSnap\(this\.builder, snap\)\) return;\s*this\.syncDock\(\);/,
        'and a snap is the pure module\'s to turn over, the dock drawn again from it');
});

/**
 * A step changes the world, so the ground is drawn again from it - and the
 * holders the dock was stepping go, because the pick they belonged to went
 * with the step.
 */
test('a step of the history draws the ground again and lets go of the holders', () => {
    const step = methodBody(mainSource, 'stepHistory');
    assert.match(step, /if \(!\(back \? undoBuild\(this\.builder\) : redoBuild\(this\.builder\)\)\) return;/,
        'nothing is drawn for a step that was refused');
    assert.match(step, /this\.draftHolder = null;/);
    assert.match(step, /this\.strokeHolder = null;/);
    assert.match(step, /this\.redrawCanvas\(\);/);
    assert.match(step, /this\.syncOverlays\(\);/);
});

test('the history keys are read off the whole combination, and only on a canvas', () => {
    const keys = methodBody(mainSource, 'onBuilderKey');
    assert.match(keys, /const step = historyKey\(e\);\s*if \(step != null\) \{\s*e\.preventDefault\(\);\s*this\.stepHistory\(step === HISTORY_UNDO\);/,
        'the module says which step a key asks for');

    const canvas = keys.indexOf('if (buildModeDrawing(this.builder)) {');
    assert.ok(canvas >= 0 && canvas < keys.indexOf('const step = historyKey(e)'),
        'inside the canvas branch, so the picker reads none of it');
});

/**
 * `Ctrl+Z` carries a modifier, and the capture listener leaves a modified key
 * to the browser - so the one that reaches the builder is the listener on the
 * way back up. Pinned because moving the history check into the capture
 * listener would make it dead code with nothing failing.
 */
test('a modified key reaches the builder by the bubbling listener', () => {
    const wired = methodBody(mainSource, 'setupKeys');
    const left = wired.indexOf('if (e.ctrlKey || e.altKey || e.metaKey) return;');
    const up = wired.indexOf("window.addEventListener('keydown', (e) => this.onKeyDown(e));");
    assert.ok(left >= 0, 'the capture listener leaves a modified key alone');
    assert.ok(up > left, 'and the one after it reads every key, modified or not');
    assert.match(methodBody(mainSource, 'onKeyDown'), /if \(buildModeShowing\(this\.builder\)\) \{\s*this\.onBuilderKey\(e\);/);
});

test('F frames what is selected, and the key alone so Ctrl+F is still the browser\'s', () => {
    const keys = methodBody(mainSource, 'onBuilderKey');
    assert.match(keys, /if \(isFrameKey\(e\.code\) && !e\.ctrlKey && !e\.metaKey\) \{\s*e\.preventDefault\(\);\s*this\.frameSelection\(\);/);

    const framing = methodBody(mainSource, 'frameSelection');
    assert.match(framing, /this\.buildCamera = frameBuildCamera\(this\.buildCamera, framedBounds\(\{/,
        'where it lands is the two pure modules\' to say');
    assert.match(framing, /picked: picked != null \? buildDraft\(this\.builder\) : null/,
        'the pick is the draft standing on it, which is where its changes are');
    assert.match(framing, /selection: this\.builder\.selection/);
    assert.match(framing, /placements: this\.builder\.placements/);
});

test('the outliner\'s three answers are wired to the three the session writes', () => {
    assert.match(mainSource, /onOutlinerPick:\s*\(index, press\) => this\.onOutlinerPick\(index, press\)/);
    assert.match(mainSource, /onOutlinerName:\s*\(index, text\) => this\.onOutlinerName\(index, text\)/);
    assert.match(mainSource, /onOutlinerBox:\s*\(index, field\) => this\.onOutlinerBox\(index, field\)/);

    assert.match(methodBody(mainSource, 'onOutlinerPick'), /selectPlacement\(this\.builder, index\)/,
        'a row picks the way a click on the canvas picks');
    assert.match(methodBody(mainSource, 'onOutlinerPick'), /press\?\.shift === true\s*\?\s*togglePlacementSelected\(this\.builder, index\)/,
        'and with shift held it adds the placement to the selection or takes it out, as a shifted click does');
    assert.match(methodBody(mainSource, 'onOutlinerName'), /renamePlacement\(this\.builder, index, text\)/);

    // Either box is the ground drawn again: hiding takes it off the canvas, and
    // a lock lifts whatever an erase batch was cutting out of it.
    const box = methodBody(mainSource, 'onOutlinerBox');
    assert.match(box, /const turn = field === 'hidden' \? hidePlacement : lockPlacement;/);
    assert.match(box, /if \(!turn\(this\.builder, index, row\[field\] !== true\)\) return;/, 'turned by what the row says it is now');
    assert.match(box, /this\.redrawCanvas\(\);/);
});

/**
 * What the row is drawn as, which no test named until 11.21.2026: the content
 * both the bar and the outliner are built from is held in Node
 * (`outlinerSection` in `test/outliner.test.js`, `dockBar` in
 * `test/build-history.test.js`), and the drawing of it was not. So the `drawn`
 * key could stop matching between the two methods, a class could be renamed
 * out from under the stylesheet, and the suite would stay green.
 */
test('an outliner row is drawn as four parts, each class the stylesheet draws', () => {
    const row = methodBody(panelViewSource, 'drawOutlinerRow');
    assert.match(row, /line\.className = 'dock-outliner-row';/);
    assert.match(row, /line\.dataset\.outliner = String\(entry\.index\);/, 'the row carries the index the press is read by');
    assert.match(row, /pick\.className = 'dock-outliner-pick';/);
    assert.match(row, /pick\.dataset\.outlinerPick = String\(entry\.index\);/);
    assert.match(row, /name\.className = 'dock-outliner-name';/);
    assert.match(row, /name\.maxLength = entry\.limit \?\? 40;/, 'held to the length a placement\'s name may be');
    assert.match(row, /line\.append\(pick, name, this\.outlinerBox\(entry, 'hidden', 'H', 'Hide'\), this\.outlinerBox\(entry, 'locked', 'L', 'Lock'\)\);/,
        'the press, the field, then the two boxes, which is the order the grid lays out');

    const box = methodBody(panelViewSource, 'outlinerBox');
    assert.match(box, /box\.className = `dock-outliner-box dock-outliner-\$\{field\}`;/);
    assert.match(box, /box\.dataset\.outlinerBox = field;/);
    assert.match(box, /box\.setAttribute\('aria-pressed', String\(entry\[field\] === true\)\);/,
        'and its state where the stylesheet lights it from');

    // The key the row is found again by, which `update` reads and nothing else
    // writes. The two have to spell it the same way or every row goes stale.
    assert.match(row, /this\.drawn\.set\(`outliner:\$\{entry\.index\}`, \{ line, pick, name \}\);/);
    assert.match(methodBody(panelViewSource, 'update'), /const row = this\.drawn\.get\(`outliner:\$\{entry\.index\}`\);/);

    for (const selector of ['.dock-outliner-row', '.dock-outliner-pick', '.dock-outliner-box', '.dock-outliner-name']) {
        assert.ok(styleRules(indexHtml).some(rule => rule.selectors.includes(selector)),
            `index.html should draw ${selector}`);
    }
    assert.ok(styled(indexHtml, '.dock-outliner-row', /grid-template-columns:\s*18px 1fr 22px 22px/),
        'the press, the name taking what is left, and the two boxes');
});

/**
 * The row's press and its two boxes are the same `button` inside the same row,
 * so which handler runs is decided by the order the branches are read in: a
 * box first, the press after. Reversed, every box press would select the row
 * instead of hiding or locking it.
 */
test('a press inside an outliner row is read as a box before it is read as the row\'s own press', () => {
    const click = methodBody(panelViewSource, 'onClick');
    const outlined = click.indexOf("const outlined = button.closest('.dock-outliner-row');");
    const box = click.indexOf('if (button.dataset.outlinerBox) this.handlers.onOutlinerBox?.(index, button.dataset.outlinerBox);');
    const pick = click.indexOf('else if (button.dataset.outlinerPick) this.handlers.onOutlinerPick?.(index, { shift: event.shiftKey === true });');
    assert.ok(outlined >= 0 && box > outlined && pick > box, 'the row, then the box, then the press');

    // And the row's branch is read after the bar's, so the bar's own answers
    // are never looked for inside a row.
    assert.ok(click.indexOf('if (button.dataset.bar) {') < outlined);

    assert.match(methodBody(panelViewSource, 'onChange'), /if \(field\.dataset\.outlinerName != null\) \{\s*this\.handlers\.onOutlinerName\?\.\(Number\(field\.dataset\.outlinerName\), field\.value\);/,
        'and a name typed is read off the field\'s own index, which may be 0');
});

/**
 * The bar's four answers draw alike at rest, and two of them are switches that
 * stay on while two are steps that do something once. The switch is the one
 * the content can tell apart - it carries `pressed` and a step does not - so
 * that is what the class is written from.
 */
test('a switch on the bar is marked as one at rest, not only once it is lit', () => {
    const build = methodBody(panelViewSource, 'build');
    assert.match(build, /button\.className = answer\.pressed != null \? 'dock-bar-answer dock-bar-switch' : 'dock-bar-answer';/);
    assert.match(build, /if \(answer\.title\) \{\s*button\.title = answer\.title;/, 'and each answer says what it is for');

    assert.ok(styled(indexHtml, '.dock-bar-switch::before', /border:\s*1px solid currentColor/),
        'a ring at rest, which is what says it is a switch before it is turned on');
    assert.ok(styled(indexHtml, '.dock-bar-switch[aria-pressed="true"]::before', /background:\s*currentColor/),
        'filled once it is on');

    // Why a step is dimmed changes without the panel changing shape, so the
    // title is written on every draw rather than only where it is built.
    assert.match(methodBody(panelViewSource, 'update'), /const title = answer\.title \?\? '';\s*if \(button\.title !== title\) \{/);
});

/**
 * A name may be 40 characters and the field is 203 pixels on a desktop dock,
 * so a long one is cut off and there is no way to read it once the focus has
 * left. The row exists to tell placements apart, which a name half of which is
 * missing does less well.
 */
test('an outliner row\'s field carries what it reads as, so a long name can be read by hovering', () => {
    assert.match(methodBody(panelViewSource, 'drawOutlinerRow'), /name\.title = entry\.name \|\| entry\.label \|\| '';/);

    const update = methodBody(panelViewSource, 'update');
    assert.match(update, /const shown = entry\.name \|\| entry\.label \|\| '';\s*if \(row\.name\.title !== shown\) row\.name\.title = shown;/);
    assert.ok(update.indexOf("const shown = entry.name || entry.label || '';")
        > update.indexOf('if (document.activeElement !== row.name) {'),
        'inside the guard, so the field being typed into is left alone as its value is');
});

/**
 * `figure` is what every derived figure below is read with, and a reader that
 * answers the wrong question quietly is worse than no reader: the test built
 * on it still passes, and the figure it holds is one nothing measured. Its own
 * three callers reach none of the three ways it used to be wrong, so the
 * reader is held here rather than by them.
 *
 * It used to match a pattern against the page. The pattern escaped its
 * selector with a character class that closed early, so no selector was
 * escaped at all and a `.` matched any character; it matched a property
 * anywhere in the block, so a `min-width` above a `width` answered for it;
 * and it required the eight space indent of a top-level rule, so a rule
 * inside a media block was out of its reach.
 */
test('the stylesheet reader answers about the rule and the declaration it was asked for', () => {
    // A selector is matched as itself. `.dock-row` and `.dock-row-slider` are
    // one character apart, and an unescaped `.` matches that character - so a
    // reader that does not escape answers about whichever rule comes first.
    assert.strictEqual(figure('.dock-row', 'grid-template-columns'), '1fr 24px 84px 24px');
    assert.strictEqual(figure('.dock-row.dock-row-slider', 'grid-template-rows'), 'auto auto');

    // A property is the whole of a declaration's name rather than part of one.
    // No rule in the page declares a `min-width` above a `width`, so the fault
    // is unreachable through `index.html` and is held against a stylesheet
    // written here to carry it - which is the only way to hold a reader
    // against a shape the file it reads happens not to have.
    const both = '.sample { min-width: 0; width: 300px; max-width: 400px }';
    assert.strictEqual(figure('.sample', 'width', { css: both }), '300px',
        'the width, not the min-width declared above it');
    assert.strictEqual(figure('.sample', 'min-width', { css: both }), '0');
    assert.strictEqual(figure('.sample', 'max-width', { css: both }), '400px');

    assert.strictEqual(figure('#build-dock', 'width'), '300px');
    assert.strictEqual(figure('#build-dock', 'max-height'), 'calc(100vh - 40px)');

    // The rule a condition declares, which is a second rule for the same
    // selector rather than a different selector. Both `.dock-row` columns are
    // real answers and the base one is never the answer to a question about a
    // finger.
    const coarseColumns = figure('.dock-row', 'grid-template-columns', { inside: '(pointer: coarse)' });
    assert.notStrictEqual(coarseColumns, figure('.dock-row', 'grid-template-columns'),
        'the coarse block declares its own columns, which is the point of asking for them');
    assert.match(coarseColumns, /32px/, 'and they are the widened mark columns');

    // A selector the block alone declares is not a rule of the page. The rule
    // read for a selector is the first one written for it wherever it sits, so
    // these three would answer out of the block with the condition left off -
    // and a derivation of what a finger is given would pass while holding
    // nothing about a finger. Asked without it, there is no answer to give.
    assert.strictEqual(figure('.dock-row > .dock-label', 'grid-area',
        { inside: '(pointer: coarse)' }), 'label');
    assert.throws(() => figure('.dock-row > .dock-label', 'grid-area'),
        /declared inside an at-rule/);
    assert.throws(() => figure('.dock-row > .dock-field', 'grid-area'),
        /declared inside an at-rule/);
    assert.throws(() => figure('.dock-text-row > .dock-text', 'grid-column'),
        /declared inside an at-rule/);

    // A rule written at the head of a comma list is that list's rule, which is
    // where four of the dock's own answers are declared.
    assert.strictEqual(figure('.dock-step', 'min-height'), '24px');
    assert.strictEqual(figure('.dock-action', 'min-height'), '24px');

    // A length is read off the front of a value, and a side of a box is named
    // rather than counted to.
    assert.strictEqual(firstLength('1px solid rgba(0, 255, 0, 0.4)'), 1);
    assert.strictEqual(firstLength('0 12px 8px'), 0, 'the first value, not the second');
    assert.strictEqual(boxSide('0 12px 8px', 'left'), 12);
    assert.strictEqual(boxSide('0 12px 8px', 'right'), 12);
    assert.strictEqual(boxSide('0 12px 8px', 'top'), 0);
    assert.strictEqual(boxSide('0 12px 8px', 'bottom'), 8);
    assert.strictEqual(boxSide('12px 8px', 'top'), 12, 'two values are down and across');
    assert.strictEqual(boxSide('12px 8px', 'right'), 8);
    assert.strictEqual(boxSide('6px', 'bottom'), 6);

    // A length is read off the front or not at all. Hunting a value for the
    // first thing that looks like one answers about whatever it finds, which
    // is how a reader asked for a width comes back with a border's colour
    // channel or the pixels inside a `calc`.
    assert.throws(() => firstLength('solid 2px'), /should open with a length/);
    assert.throws(() => firstLength('calc(100vh - 40px)'), /should open with a length/);
    assert.throws(() => firstLength('auto'), /should open with a length/);

    // A selector is found as itself. `[aria-pressed="true"]` is a character
    // class to a regex, so an unescaped selector matches none of the text it
    // was written from - and a reader of where a rule sits answers that it
    // sits nowhere, which every ordering built on it then passes vacuously.
    assert.strictEqual(ruleStarts('.dock-outliner-box[aria-pressed="true"]').length, 1,
        'the selector the page declares, matched as the characters it is');
    assert.strictEqual(ruleStarts('.dock-outliner-pick[aria-pressed="true"]').length, 1);
    assert.strictEqual(ruleStarts('.dock-row').length, 1,
        'and once, not once for every rule whose selector starts the same way');
    assert.strictEqual(ruleStarts('.dock-outliner-box[aria-pressed="false"]').length, 0,
        'a selector the page does not declare is nowhere, rather than anywhere');

    // And a question with no answer is an error rather than a silent null,
    // which is what lets a derivation be trusted at all.
    assert.throws(() => figure('#build-dock', 'letter-spacings'), /should declare/);
    assert.throws(() => figure('.dock-label', 'letter-spacing'), /should declare/);
    assert.throws(() => figure('.dock-row', 'gap', { inside: '(pointer: fine)' }), /should carry/);
});

/**
 * The docstring above reasons from two figures, and it carried a third that
 * disagreed with them: it gave the row as 276 pixels while deriving the name
 * field's 203 from 274. Both come out of the stylesheet, so the derivation is
 * what holds them together rather than a reading taken once.
 */
test('the outliner docstring\'s row and field figures are the ones the stylesheet gives', () => {
    // The dock's own box: 300 px wide, a pixel of border each side, and
    // `#build-dock-fields` padding 12 px in from each - the padding across
    // the row, which is the shorthand's second value and its fourth rather
    // than the first one a reader of lengths would take.
    assert.strictEqual(figure('#build-dock', 'width'), '300px');
    const border = firstLength(figure('#build-dock', 'border'));
    const padding = boxSide(figure('#build-dock-fields', 'padding'), 'left');
    assert.strictEqual(padding, boxSide(figure('#build-dock-fields', 'padding'), 'right'),
        'the same either side, which is what makes it twice over below');
    const row = 300 - 2 * border - 2 * padding;
    assert.strictEqual(row, 274, 'the row a side dock gives a panel');

    // The name takes what the row's three fixed columns and its gaps leave.
    const columns = figure('.dock-outliner-row', 'grid-template-columns').split(/\s+/);
    const gap = firstLength(figure('.dock-outliner-row', 'gap'));
    const fixed = columns.filter(part => part !== '1fr').reduce((sum, part) => sum + Number(part.replace('px', '')), 0);
    const name = row - fixed - gap * (columns.length - 1);
    assert.strictEqual(name, 203, 'the name field on a desktop dock');

    // The method's own definition, not the call `build` makes to it.
    const doc = panelViewSource.slice(0, panelViewSource.indexOf('\n    drawOutlinerRow(entry) {'));
    const docstring = doc.slice(doc.lastIndexOf('/**'));
    assert.match(docstring, new RegExp(`the row is ${row} pixels wide`), 'the docstring names the row it derives from');
    assert.match(docstring, new RegExp(`${name} pixels on a desktop dock`), 'and the field it derives');
    assert.doesNotMatch(docstring, /276/, 'and not the figure that disagreed with both');
});

/**
 * The row's three controls were drawn at the size a mouse leaves them - 18 to
 * 22 CSS pixels, against the roughly 44 a fingertip wants - while the dock
 * already answered a coarse pointer for its spinners and its values.
 */
test('the outliner\'s row controls are lifted for a finger, in the block the dock already has', () => {
    const coarse = indexHtml.match(/@media \(pointer: coarse\) \{([\s\S]*?)\n        \}/);
    assert.ok(coarse, 'index.html should carry a coarse-pointer block');
    assert.match(coarse[1], /\.dock-outliner-row \{\s*grid-template-columns: 32px 1fr 32px 32px;/,
        'the outer columns widened, on the pointer rather than on the screen\'s width');
    assert.match(coarse[1], /\.dock-outliner-pick,\s*\.dock-outliner-box,\s*\.dock-outliner-name \{\s*min-height: 32px;/,
        'and each lifted to the 32px the dock\'s own values already use');
});

/**
 * The bar is the session's own answers - UNDO, REDO and the two snaps - pinned
 * under the panel heading and reached on every edit, and `button.dock-section`
 * is the fold heading. Neither was named in the block above, so on a coarse
 * pointer they stood at 22 and 30 CSS pixels: ten and two under the floor the
 * same stylesheet gives the rows below them in the same dock.
 */
test('the bar and the fold heading are lifted to the dock\'s own 32px for a finger', () => {
    const coarse = indexHtml.match(/@media \(pointer: coarse\) \{([\s\S]*?)\n        \}/);
    assert.ok(coarse, 'index.html should carry a coarse-pointer block');
    assert.match(coarse[1], /\.dock-bar-answer,\s*button\.dock-section \{\s*min-height: 32px;/,
        'the bar and the fold heading take the same figure as the rows and the values');
    assert.doesNotMatch(coarse[1], /\.dock-spin button \{[^}]*min-height/,
        'and the spinner keeps the 22px column settled when it replaced the browser\'s');
});

/**
 * Five more answers were under a fingertip after the bar was lifted, and the
 * comment over that rule said there were none left. Measured 11-23-26 on a
 * coarse pointer at 900, 390, 360 and 320 px wide, walking all twelve panels
 * with every section open: `.dock-step` 24 x 24, `.dock-pick` 84 x 24,
 * `.dock-text-row .dock-text` 140 x 24, `.dock-swatch` 30 tall and
 * `.dock-dropper` a fixed 30 - and `.dock-hex` at 20 and `.dock-slider` at 16,
 * which that item's five did not name either.
 */
test('every answer the dock offers a finger is on the 32px floor, in one block', () => {
    const coarse = indexHtml.match(/@media \(pointer: coarse\) \{([\s\S]*?)\n        \}/);
    assert.ok(coarse, 'index.html should carry a coarse-pointer block');

    // The marks stand in 32 px columns of their own. They were widened out of
    // the label's `1fr`, which cost it 16 px it did not have; the label now
    // takes the row above them, so the columns are the three the controls
    // stand in and the one the label spans into.
    assert.strictEqual(figure('.dock-row', 'grid-template-columns', { inside: '(pointer: coarse)' }),
        '32px 84px 32px 1fr', 'the two mark columns widened, as the outliner row\'s were');
    assert.match(coarse[1], /\.dock-step,\s*\.dock-pick \{\s*min-height: 32px;/,
        'the mark that steps a row, and the reading a press steps round');
    assert.match(coarse[1], /\.dock-text-row \.dock-text,\s*\.dock-hex \{\s*min-height: 32px;/,
        'the two fields a caret lands in, which the figure field\'s own floor does not reach');
    assert.match(coarse[1], /\.dock-swatch,\s*\.dock-dropper \{\s*min-height: 32px;/,
        'Free Paint\'s colour, on the artwork\'s own card');
    assert.match(coarse[1], /\.dock-slider \{\s*min-height: 32px;/,
        'the track a drag starts on, either side of the thumb');
});

// 11 px Courier New is monospaced at 0.6 em a character, and `#build-dock`'s
// own letter-spacing lands on the last character too. Read in Chromium off
// `FIELD OF VIEW`, 13 characters, which measured 98.8 px - 7.6 a character,
// against the 7.602 the same reading gives to two decimal places.
const COURIER_ADVANCE = 0.6;
const LABEL_PER_CHARACTER = 7.602;

/**
 * Every label the dock writes into a row's label column, taken from the ranges
 * rather than from a walk of the panels - which is how a label only reached
 * with a draft in hand, or only on a canvas opened from a preset, is missed.
 *
 * `rangeRows` is what decides a range's suffixes, so it is what the labels come
 * out of: a span has MIN and MAX, a gradient has LIGHT and DARK, a toggle has
 * neither, and adding all four to every name invents labels the dock never
 * writes. A colour row draws swatches, a picker and a hex field, and its own
 * name is never written into a label column, so it is left out.
 */
function dockLabels() {
    const found = new Map();
    const add = (text, from) => {
        if (!found.has(text)) found.set(text, new Set());
        found.get(text).add(from);
    };

    const take = (ranges, from) => {
        for (const [name, range] of Object.entries(ranges ?? {})) {
            if (range == null) continue;
            for (const row of rangeRows(name, range)) {
                if (row.color) continue;
                add(row.label, from);
            }
        }
    };

    for (const element of ELEMENTS) take(element.ranges, `element ${element.id}`);
    for (const tool of BUILD_TOOLS) take(tool.ranges, `tool ${tool.id}`);
    for (const nudge of CAMERA_NUDGES) add(nudge.label, 'camera nudge');

    // The view's own fields, which are declared with the same helpers as an
    // element's and drawn by the same panel. The bounds want a canvas to be
    // worked out from; the labels fall out of the names, so any canvas does.
    take(cameraFieldRanges({ reach: 8000, furthest: 20000, nearest: 100 }), 'the view');

    return [...found.entries()].map(([text, from]) => ({ text, from: [...from].join(', ') }));
}

/** The row the dock leaves a panel: 300 px less a border each side and the panel's padding. */
function dockRowWidth() {
    const border = firstLength(figure('#build-dock', 'border'));
    const padding = boxSide(figure('#build-dock-fields', 'padding'), 'left');
    return firstLength(figure('#build-dock', 'width')) - 2 * border - 2 * padding;
}

/** What each track of a row comes to, the flexible ones sharing what the fixed leave. */
function trackWidths(tracks, row, gap) {
    const fixed = tracks.filter(track => track !== '1fr')
        .reduce((sum, track) => sum + firstLength(track), 0);
    const flexible = tracks.filter(track => track === '1fr').length;
    const spare = row - fixed - gap * (tracks.length - 1);
    return tracks.map(track => (track === '1fr' ? spare / flexible : firstLength(track)));
}

/** A row's `grid-template-areas` as a grid of names, or null where it declares none. */
function rowAreas(inside) {
    const written = declarations(
        inside == null ? indexHtml : media(indexHtml, inside), '.dock-row'
    ).get('grid-template-areas');
    if (!written) return null;
    return written.split('\'').map(line => line.trim()).filter(Boolean)
        .map(line => line.split(/\s+/));
}

/**
 * The column a `.dock-label` is given, derived rather than read off a browser
 * once. The label is a row's first child, so with no areas declared it takes
 * the row's first track; with areas it takes every track the `label` area
 * spans, and the gaps between them come with it.
 */
function labelColumn({ inside = null } = {}) {
    const row = dockRowWidth();
    const gap = firstLength(figure('.dock-row', 'gap'));
    const tracks = figure('.dock-row', 'grid-template-columns', inside == null ? {} : { inside }).split(/\s+/);
    const widths = trackWidths(tracks, row, gap);

    const areas = rowAreas(inside);
    if (areas == null) return widths[0];

    const spanned = [...new Set(areas.flatMap(line =>
        line.flatMap((cell, at) => (cell === 'label' ? [at] : []))))];
    assert.ok(spanned.length > 0, 'the areas should name a label area for the label to be put in');
    return spanned.reduce((sum, at) => sum + widths[at], 0) + gap * (spanned.length - 1);
}

/**
 * The comment over the coarse `.dock-row` claimed the label column was wide
 * enough while eight labels wrapped in it, and the suite stayed green because
 * nothing derived either figure. These two derive both.
 *
 * The first is the column: what the dock's width, its border, the panel's
 * padding and the row's own tracks and areas leave the label, under a mouse
 * and under a finger. The second is the longest label the dock can write,
 * walked out of the ranges and measured against that same derived column.
 * Neither needs a browser, so a range added later is measured in Node rather
 * than found in a reading taken by hand months afterwards.
 */
test('the dock\'s label column is what the stylesheet leaves it, under a mouse and under a finger', () => {
    // The row a side dock gives a panel, which is the same 274 px a phone's
    // full-width dock leaves at 320.
    assert.strictEqual(dockRowWidth(), 274, 'the row a side dock gives a panel');

    // Under a mouse the label is the row's `1fr`: what the three fixed columns
    // and the three gaps leave it.
    assert.strictEqual(rowAreas(null), null, 'the base rule places by order rather than by name');
    assert.strictEqual(labelColumn(), 130, 'the label column under a mouse');

    // Under a finger the label takes the row above the controls rather than
    // the column beside them, so its column is the whole row however the
    // tracks under it are sized.
    const tracks = figure('.dock-row', 'grid-template-columns', { inside: '(pointer: coarse)' }).split(/\s+/);
    const areas = rowAreas('(pointer: coarse)');
    assert.ok(areas, 'the coarse rule should name its areas');
    assert.strictEqual(areas.length, 2, 'two rows: the label, and the controls under it');
    for (const line of areas) {
        assert.strictEqual(line.length, tracks.length,
            `every row of the areas names ${tracks.length} columns, as the tracks do`);
    }
    assert.deepStrictEqual(areas[0], Array(tracks.length).fill('label'),
        'the label spans every column, which is what gives it the row');
    assert.deepStrictEqual(areas[1], ['down', 'reading', 'up', '.'],
        'and the controls keep the order they are drawn in');
    assert.strictEqual(labelColumn({ inside: '(pointer: coarse)' }), 274,
        'so the label column under a finger is the whole row');

    assert.strictEqual(figure('.dock-row > .dock-label', 'grid-area', { inside: '(pointer: coarse)' }), 'label',
        'the label is put in that area; without this the areas place nothing');
    assert.strictEqual(figure('.dock-row > .dock-field', 'grid-area', { inside: '(pointer: coarse)' }), 'reading',
        'and a figure\'s field stands in the readings\' own column');

    // The reading is the 84 px it has always been, so the column of readings
    // is one column whichever kind each row is.
    assert.strictEqual(firstLength(tracks[areas[1].indexOf('reading')]), 84,
        'the reading column is unchanged by any of this');

    // SAVE / LOAD's name field takes the row for the same reason the label
    // does, and its column is one of the three declarations of this change
    // nothing here read - the other two are the label's `line-height` and the
    // `row-gap` under it, both read at the foot of this test.
    // Under a mouse it is `2 / -1` of `1fr 24px 84px 24px`, which is the
    // readings' columns; under a finger `1 / -1` displaces that, because `-1`
    // is the last line of the explicit grid rather than the line before it, so
    // `2 / -1` would still span the trailing `1fr` and leave the field under
    // its label but a column's width short of it.
    const gap = firstLength(figure('.dock-row', 'gap'));
    const widths = trackWidths(tracks, dockRowWidth(), gap);
    assert.strictEqual(figure('.dock-text-row .dock-text', 'grid-column'), '2 / -1',
        'the base rule puts the name in the readings\' columns');
    assert.strictEqual(figure('.dock-text-row > .dock-text', 'grid-column', { inside: '(pointer: coarse)' }),
        '1 / -1', 'and under a finger it takes the whole row, as its label does');
    assert.strictEqual(
        widths.slice(1).reduce((sum, width) => sum + width, 0) + gap * (widths.length - 2), 238,
        'so the rule is worth the first column and its gap, not the 154 px a two column reading of `2 / -1` suggests'
    );
    assert.strictEqual(widths[0] + gap, 274 - 238,
        'which is 36 px of field, and the same 36 px of left edge the caret starts in from');

    // The height the row costs for the label's own line, derived the way the
    // column above it is. The comment over the rule prices the trade at 45 px
    // against 32, and the two of those three figures nothing read are the
    // label's `line-height` and the `row-gap: 0` under it: dropping `row-gap`
    // alone leaves every coarse row 4 px taller than the figure the trade is
    // argued from, with nothing to say so. The floor the controls stand on is
    // already held - `every answer the dock offers a finger is on the 32px
    // floor, in one block`, added at 1.0.0-alpha.1.67.3, matches
    // `.dock-step, .dock-pick` with its `min-height: 32px` written out, so
    // moving the floor to 30 px fails that test alongside this one. What this
    // adds is the sum of the three, which is the figure the trade is argued
    // from and which no test held.
    const labelLine = firstLength(figure('.dock-row > .dock-label', 'line-height', { inside: '(pointer: coarse)' }));
    const rowGap = firstLength(figure('.dock-row', 'row-gap', { inside: '(pointer: coarse)' }));
    const controls = firstLength(figure('.dock-step', 'min-height', { inside: '(pointer: coarse)' }));
    assert.strictEqual(controls, 32,
        'the controls stand on the block\'s own 32 px floor, which is what a row came to with its label beside them');
    assert.strictEqual(labelLine + rowGap + controls, 45,
        `the coarse row is ${labelLine} px of label, ${rowGap} px of gap and ${controls} px of controls, `
      + 'which is the 45 px the comment trades against that 32');
});

test('every label the dock can write fits the column a finger is given', () => {
    const labels = dockLabels();
    const written = labels.map(entry => entry.text);
    assert.ok(labels.length > 60, `${labels.length} labels is too few to be the whole of them`);

    // A colour row draws swatches, a picker and a hex field; its range's name
    // is never written into a label column, so counting it would hold the
    // column against text the dock does not draw. A gradient is a different
    // thing and its two shade rows are ordinary rows with ordinary labels.
    for (const name of ['TOP COLOR', 'WALL COLOR', 'COLOR']) {
        assert.ok(!written.includes(name), `${name} is a colour row and writes no label`);
    }
    assert.ok(written.includes('COLOR LIGHT') && written.includes('COLOR DARK'),
        'a gradient\'s two shade rows do write labels, and are counted');

    const size = firstLength(figure('#build-dock', 'font-size'));
    const spacing = firstLength(figure('#build-dock', 'letter-spacing'));
    const derived = size * COURIER_ADVANCE + spacing;
    assert.ok(Math.abs(derived - LABEL_PER_CHARACTER) < 0.01,
        `the stylesheet gives ${derived} px a character against the ${LABEL_PER_CHARACTER} read in Chromium`);

    const column = labelColumn({ inside: '(pointer: coarse)' });
    const longest = labels.reduce((a, b) => (b.text.length > a.text.length ? b : a));
    const width = longest.text.length * LABEL_PER_CHARACTER;

    assert.ok(width <= column,
        `${longest.text} is ${longest.text.length} characters and ${Math.round(width * 100) / 100} px `
      + `(${longest.from}), against a ${column} px column`);

    // This is the assertion a new range of two words has to get past, so it is
    // worth seeing it has room rather than only that it passes.
    assert.ok(column - width > 100,
        `the longest label clears the column by ${Math.round((column - width) * 100) / 100} px, `
      + 'which is what makes a range added later safe without a reading');

    // Under a mouse the label keeps the row's own column, and the 19 character
    // pair is wider than it, so both read as two lines there. That was weighed
    // on 12.08.2026 and kept - the comment over the base `.dock-row` rule
    // carries the reasoning and the two ways it refused - so these lines hold
    // the decision rather than count down to a fix. Named, because a third
    // label joining the pair is a different state from the one that was
    // decided and should be read again rather than pass quietly.
    const mouse = labelColumn();
    const over = labels.filter(entry => entry.text.length * LABEL_PER_CHARACTER > mouse)
        .map(entry => entry.text).sort();
    assert.deepStrictEqual(over, ['BUILDING HEIGHT MAX', 'BUILDING HEIGHT MIN'],
        `the ${mouse} px column a mouse leaves holds every label but the town element's pair`);
    assert.ok(width > mouse,
        `${longest.text} is ${Math.round(width * 100) / 100} px against that ${mouse} px column, `
      + 'which is the wrap the comment over the rule describes');

    // A wrap is only acceptable while the label is read in full, so what makes
    // the decision defensible is that nothing takes the second line away.
    // `white-space: nowrap`, a fixed height on the row or an `overflow` of its
    // own would each leave the same two labels cut off instead, and would read
    // in the stylesheet exactly like the rule that works.
    const base = declarations(indexHtml, '.dock-row');
    assert.strictEqual(base.get('white-space'), undefined,
        'a row holding its label to one line would cut the pair rather than wrap it');
    assert.strictEqual(base.get('height'), undefined,
        'and a fixed height would clip the second line the row grows for');
    assert.strictEqual(base.get('overflow'), undefined, 'and an overflow of its own would hide it');

    const labelRules = styleRules(indexHtml)
        .filter(rule => rule.selectors.some(selector => selector.includes('.dock-label')));
    assert.ok(labelRules.length >= 2, `${labelRules.length} label rules is too few to be the whole of them`);
    for (const rule of labelRules) {
        assert.doesNotMatch(rule.body, /white-space:\s*nowrap/,
            `${rule.selectors.join(', ')} holds a label to one line, which cuts the pair above`);
        assert.doesNotMatch(rule.body, /text-overflow:/,
            `${rule.selectors.join(', ')} cuts a label off rather than letting it wrap`);
    }
});

/**
 * A floor and the rule it lifts carry the same specificity, so a floor written
 * above its base rule loses on source order and does nothing while reading
 * exactly like a rule that works. Four of the floors are in that position -
 * `.dock-pick`, `.dock-text-row .dock-text`, `.dock-swatch` and `.dock-dropper`
 * are all declared further up the file than the block once sat - so the block's
 * place after every dock rule is what makes it work at all.
 *
 * The list is read off the block rather than written down beside it. Written
 * down, it named seven of the twelve selectors the block was lifting and left
 * out `.dock-hex`, which is declared about thirty lines above it: a rule added
 * in that gap is the realistic way a floor goes silently dead, and it is the
 * exact failure this test was written for. A derived list covers a floor added
 * later without anybody remembering to add it here.
 */
test('the coarse block sits after every dock rule it lifts', () => {
    const block = cssPage.indexOf('@media (pointer: coarse) {');
    assert.ok(block > 0, 'index.html should carry a coarse-pointer block');

    const body = media(indexHtml, '(pointer: coarse)');
    assert.ok(body, 'and it should read as a block of its own');
    const lifted = [...new Set(styleRules(body).flatMap(rule => rule.selectors))];
    assert.ok(lifted.length >= 15,
        `the block declares ${lifted.length} selectors, which is too few to be the whole of it`);

    for (const selector of lifted) {
        // Every place the stylesheet declares the selector itself. A selector
        // the page never declares cannot lose on source order, so it has
        // nothing to order - which is the case for anything the block reaches
        // that inherits the dock's own type rather than carrying a rule.
        for (const at of ruleStarts(selector)) {
            assert.ok(at < block,
                `${selector} is declared at ${at}, below the coarse block at ${block}, `
              + 'so the block\'s own rule for it loses on source order');
        }
    }

    // And the ones the docstring reasons from are in the derived list, so a
    // block rewritten into a shape the reader cannot parse fails here rather
    // than passing with an empty list.
    for (const selector of ['.dock-row', '.dock-pick', '.dock-hex', '.dock-step',
        '.dock-text-row .dock-text', '.dock-swatch', '.dock-dropper', '.dock-slider',
        'button.dock-section', '.dock-outliner-row']) {
        assert.ok(lifted.includes(selector), `${selector} should be read out of the block`);
        assert.ok(ruleStarts(selector).length > 0,
            `${selector} should carry a base rule the block's own lifts`);
    }
});

/**
 * A `height` cannot be lifted by a `min-height`, so the dropper would have read
 * as a 32 px target in the block above and drawn a 30 px one. It holds an image
 * and no text, so the floor draws it at the same 30 under a mouse.
 */
test('the eye dropper is given a floor rather than a fixed height', () => {
    const rule = indexHtml.match(/\n        \.dock-dropper \{[^}]*\}/)?.[0] ?? '';
    assert.match(rule, /min-height: 30px;/, 'a floor the coarse block can lift');
    assert.doesNotMatch(rule, /\n\s+height: /, 'and no fixed height beside it');
});

/**
 * The comment the five-target item was queued against said the dock was done
 * when it was not, so the block now names what it leaves as well as what it
 * covers. These two are the whole of what is left under 32 px, measured by
 * walking every panel: the picker's bands and the field's own spinners.
 */
test('the coarse block names the two answers it leaves under the floor', () => {
    const coarse = indexHtml.match(/@media \(pointer: coarse\) \{([\s\S]*?)\n        \}/);
    assert.ok(coarse, 'index.html should carry a coarse-pointer block');
    assert.match(coarse[1], /deliberately leaves under 32 px/,
        'the block says what it leaves, not only what it covers');
    assert.match(coarse[1], /`\.dock-spin button` keeps the 22 px column/);
    assert.match(coarse[1], /`\.dock-picker-band` keeps its 12 px/);

    assert.match(indexHtml, /\n        \.dock-picker-band \{[^}]*height: 12px;/,
        'and the band is still the 12 px the comment gives it');
    assert.doesNotMatch(coarse[1], /\.dock-picker-band \{[^}]*min-height/,
        'left where it is rather than lifted');
});

test('the outliner\'s fold is the page\'s, and it comes off with the canvas', () => {
    assert.match(methodBody(mainSource, 'onDockFold'), /if \(section\.kind === DOCK_OUTLINER\) \{\s*this\.outlinerOpen = !this\.outlinerOpen;/);
    assert.match(methodBody(mainSource, 'syncDock'), /outliner: this\.outlinerOpen,/, 'and the dock reads it');
    assert.match(methodBody(mainSource, 'showCanvas'), /this\.outlinerOpen = false;/, 'a canvas opens with it shut');
});

/**
 * The switch is the session's and the size is the builder's settings, and this
 * is the one place the two meet - so a drag reads them through it rather than
 * either one of them directly.
 */
test('a drag of a handle is snapped by the switch read against the setting', () => {
    assert.match(methodBody(mainSource, 'dragGumball'), /made, \{ size: this\.terrain\.size, snap: this\.snapSteps\(\) \}\)/);
    assert.match(methodBody(mainSource, 'dragGumball'),
        /dragSelection\(drag\.grab, drag\.handle, made, \{\s*size: this\.terrain\.size, snap: this\.snapSteps\(\), centre: drag\.centre\s*\}\)/,
        'and a selection of several reads the same two, about the middle it was grabbed by');
    assert.match(methodBody(mainSource, 'snapSteps'),
        /return buildSnapSteps\(this\.builder, builderSnapSizes\(this\.builderSettings\)\);/);
});

test('the grid is drawn under everything else on the overlay, round the pointer', () => {
    const drawn = methodBody(mainSource, 'drawBuildOverlay');
    const grid = drawn.indexOf('this.drawSnapGrid(ctx, width, height);');
    assert.ok(grid >= 0 && grid < drawn.indexOf('const selection = this.builder.selection;'),
        'before the selection, so every outline is drawn over it');

    const draw = methodBody(mainSource, 'drawSnapGrid');
    assert.match(draw, /if \(!buildSnap\(this\.builder\)\.grid \|\| pointer == null \|\| pointer\.type === 'touch'\) return;/,
        'nothing is drawn with the switch off, and a touch has no pointer to draw it round');
    assert.match(draw, /const across = unitsPerPixel\(this\.buildCamera\.distance, this\.camera\.fov, height\);/,
        'how much ground a pixel spans is what says how coarse the grid is drawn');
    assert.match(draw, /snapGridRuns\(ground, snapGridStep\(this\.snapSteps\(\)\.grid, across\)\)/,
        'at the step the view can show, read off the step the drag snaps to');
    assert.match(draw, /strokePaths\(ctx, this\.screenRuns\(runs, width, height\), SNAP_GRID_LINES\)/,
        'stood on the ground and projected, as every run over the canvas is');
});

/**
 * A figure typed into the dock is the field's: the builder's keys and the
 * aircraft's are kept off it, ahead of every other reading of a key.
 */
test('a key typed into a dock field reaches nothing but the field', () => {
    const wired = methodBody(mainSource, 'setupKeys');
    const guard = wired.indexOf('if (this.editingDockField(e)) {');
    const first = wired.indexOf('if (e.ctrlKey || e.altKey || e.metaKey) return;');
    assert.ok(guard >= 0 && guard < first, 'the field is asked about before anything else reads the key');
    assert.match(wired.slice(guard), /^if \(this\.editingDockField\(e\)\) \{\s*if \(e\.code === 'Escape'\) e\.target\.blur\(\);\s*else this\.dockView\.onKey\(e\);\s*e\.stopPropagation\(\);\s*return;/,
        'Escape lets go of it, and every other key is handed to the dock - which never sees one of its own, the key being stopped on its way down');
});

// --- The dock's fields: figures and their own up and down, switches and choices ------

/**
 * The browser's spinner moved a figure by 1 whatever the row allowed - a girth
 * of 0 to 1 went to 2 and was refused - ignored shift, and on a phone was not
 * drawn. A figure's field carries the panel's own up and down instead, on the
 * same path the marks stepped by, and no marks either side; a switch or a
 * choice keeps its marks, with its reading a box that steps it on.
 */
test('a figure is a field with the panel\'s own up and down, and no marks either side', () => {
    const draw = methodBody(panelViewSource, 'drawRow');
    const typedAt = draw.indexOf('if (typed(entry.row)) {');
    const otherAt = draw.indexOf('} else {', typedAt);
    const figure = draw.slice(typedAt, otherAt);
    const other  = draw.slice(otherAt, draw.indexOf('// A value set by eye'));

    assert.match(figure, /reading\.step = 'any';/, 'no step for the browser to hold a typed figure to');
    assert.match(figure, /reading\.min = String\(fieldFigure\(entry\.row, entry\.row\.range\.low\)\);\s*reading\.max = String\(fieldFigure\(entry\.row, entry\.row\.range\.high\)\);/,
        'and the bounds, in the figure\'s own units');
    assert.match(figure, /down = spinButton\(-1, `\$\{entry\.row\.label\} down`\);\s*up\s*= spinButton\(1, `\$\{entry\.row\.label\} up`\);/);
    assert.match(figure, /spin\.className = 'dock-spin';\s*spin\.append\(up, down\);/);
    assert.match(figure, /field\.append\(reading, spin\);\s*line\.append\(name, field\);/, 'the label and the field, nothing between');
    assert.doesNotMatch(figure, /stepButton\(/, 'and no marks');

    assert.match(other, /down = stepButton\(-1, `\$\{entry\.row\.label\} down`\);\s*up\s*= stepButton\(1, `\$\{entry\.row\.label\} up`\);/,
        'a switch or a choice keeps its two marks');
    assert.match(other, /reading = document\.createElement\('button'\);[\s\S]*reading\.className = 'dock-value dock-pick';\s*reading\.dataset\.cycle = 'true';\s*line\.append\(name, down, reading, up\);/,
        'with its reading a box between them');

    const spin = panelViewSource.slice(panelViewSource.indexOf('function spinButton('));
    assert.match(spin, /button\.dataset\.step = String\(step\);/, 'pressed, a spin button steps the row the way a mark did');
    assert.match(spin, /button\.tabIndex = -1;/, 'out of the tab order, the field\'s own keys standing for it');
});

test('a switch\'s or a choice\'s box steps it on, round from its last value to its first', () => {
    const click = methodBody(panelViewSource, 'onClick');
    assert.match(click, /if \(button\.dataset\.cycle\) \{\s*const entry = this\.entryFor\(button\.closest\('\.dock-row'\)\?\.dataset\.row\);\s*if \(entry\?\.live\) this\.handlers\.onStep\?\.\(entry, cycleStep\(entry\.row, entry\.value\), false\);\s*return;\s*\}/);
    assert.ok(click.indexOf('button.dataset.cycle') < click.indexOf('const step = Number(button.dataset.step);'), 'before a mark\'s step is read');
    assert.match(methodBody(panelViewSource, 'update'), /drawn\.reading\.disabled = held;/, 'and is held with the row, as its marks are');
});

test('a field\'s arrows and page keys step its row, and the wheel over it lets go of it', () => {
    assert.deepEqual(Object.fromEntries(Object.entries(FIELD_STEP_KEYS).map(([key, press]) => [key, [press.step, press.coarse]])),
        { ArrowUp: [1, false], ArrowDown: [-1, false], PageUp: [1, true], PageDown: [-1, true] });

    const key = methodBody(panelViewSource, 'onKey');
    assert.match(key, /const press = FIELD_STEP_KEYS\[event\.key\];\s*if \(!press\) return;\s*event\.preventDefault\(\);/,
        'in place of the browser\'s own step by 1');
    assert.match(key, /this\.handlers\.onStep\?\.\(entry, press\.step, press\.coarse \|\| event\.shiftKey === true\);/);
    assert.match(key, /field\.value = String\(fieldFigure\(stepped\.row, stepped\.value\)\);/,
        'and the figure written into the field it keeps the focus in, which `update` leaves alone');

    assert.match(methodBody(panelViewSource, 'onWheel'),
        /if \(field instanceof HTMLInputElement && field\.type === 'number' && document\.activeElement === field\) field\.blur\(\);/);
    assert.match(panelViewSource, /root\.addEventListener\('wheel', \(event\) => this\.onWheel\(event\), \{ passive: true \}\);/);
});

test('the browser\'s spinner is taken off a field, and its own shown under a pointer or always under a finger', () => {
    assert.match(indexHtml, /\.dock-field \{[^}]*grid-column: 3;/, 'the field in the column the readings stand in');
    assert.match(indexHtml, /\.dock-field \.dock-value \{[^}]*appearance: textfield;/);
    assert.match(indexHtml, /\.dock-field \.dock-value::-webkit-inner-spin-button,\s*\.dock-field \.dock-value::-webkit-outer-spin-button \{\s*-webkit-appearance: none;/);
    assert.match(indexHtml, /\.dock-spin \{[^}]*opacity: 0;/, 'hidden at rest, as the goal draws a field');
    assert.match(indexHtml, /\.dock-field:hover \.dock-spin,\s*\.dock-field:focus-within \.dock-spin \{\s*opacity: 1;/);
    assert.match(indexHtml, /@media \(pointer: coarse\) \{\s*\.dock-spin \{[^}]*opacity: 1;/, 'and always under a finger, which cannot hover');
});

test('an edit in hand redraws the canvas from what it holds, and is settled from the dock', () => {
    assert.match(methodBody(mainSource, 'redrawCanvas'),
        /this\.terrain\.setEnvironment\(id, \{ runway: false, elements: canvasElements\(getEnvironment\(id\), this\.builder\) \}\)/);

    const apply = methodBody(mainSource, 'applyDockValue');
    assert.match(apply, /else if \(kind === DOCK_DRAFT \|\| kind === DOCK_RUNWAY \|\| kind === DOCK_CITY\) \{\s*reviseDraft\(this\.builder, \{ config: holder\.config \}\);\s*this\.redrawCanvas\(\);/,
        'a value moved on an edit is the ground moving under it');

    const settle = methodBody(mainSource, 'onDockAction');
    assert.match(settle, /if \(id === DOCK_ACCEPT\.id\) acceptDraft\(this\.builder\);/);
    assert.match(settle, /else if \(id === DOCK_CANCEL\.id\) cancelDraft\(this\.builder\);/);
    assert.match(settle, /this\.redrawCanvas\(\);/);
});

test('a canvas\'s field of view is put back as the flight had it', () => {
    assert.match(methodBody(mainSource, 'holdCanvasView'), /this\.flightFov = this\.camera\.fov;/);
    assert.match(methodBody(mainSource, 'releaseCanvasView'), /this\.camera\.fov = this\.flightFov \?\? DEFAULT_FOV;/);
});

test('on a narrow screen the dock runs across the foot and the list moves clear of it', () => {
    const block = indexHtml.slice(indexHtml.indexOf('@media (max-width: 640px) {\n            /* The dock takes the foot'));
    const narrow = block.match(/#build-dock \{([^}]*)\}[\s\S]*?#build-palette \{([^}]*)\}\s*#build-palette button\[data-tool\] \{([^}]*)\}[\s\S]*?#build-help \{([^}]*)\}/);
    assert.ok(narrow, 'index.html should lay the dock, the palette and the list out for a narrow screen');
    assert.match(narrow[1], /bottom:\s*10px/, 'across the foot');
    assert.match(narrow[1], /top: max\(60vh, calc\(var\(--build-palette-bottom, 0px\) \+ 10px\)\);/,
        'up to 40% of the screen, leaving most of the canvas to be seen, and never up past the palette\'s foot');
    assert.doesNotMatch(narrow[1], /max-height/, 'its height is what is left between those');
    assert.match(narrow[2], /grid-template-columns: repeat\(4, 52px\);/,
        'the palette four tiles across, so the art\'s eight rows of two are four of four above the dock');
    assert.match(narrow[2], /gap: 8px;/,
        'and closer together, which is what keeps the four rows inside the bound a 560px window puts on the column - '
        + 'the fourth column fits across at the 10px gap as well, and the fourth row does not fit down');
    assert.match(narrow[2], /top: 68px;/, 'begun under the collapsed list rather than behind it');
    assert.match(narrow[2], /max-height: calc\(100vh - 68px - 120px - 34px\);/,
        'keeping back below it what the rule above keeps back, counted from the lower top');
    assert.match(narrow[3], /width: 52px;\s*height: 52px;/, 'each still a fingertip\'s width');
    assert.match(narrow[4], /top:\s*20px/, 'and the list moved up into the corner the dock left');
    assert.match(narrow[4], /left: 10px;\s*right: 10px;/, 'at the window\'s own margins, over the palette rather than beside it');
});

/**
 * What those three rules leave, which not one of them says.
 *
 * `1.0.0-alpha.1.69.2` moved the column down 48px so the collapsed list's
 * band covers no tile, and counted the column's bound from the lower top.
 * Three tests pinned those two values and none of them pinned what they cost,
 * so the arithmetic changed twice under nobody's eye. At 320 x 560 the column
 * went from 386px to 338px behind 404px of content, and the plane, the tick
 * and the `SAVE / LOAD` bar dropped below its fold where only the bar had
 * been - which put the way out of a canvas a scroll away on the shortest
 * window the column is drawn whole on. At 320 x 664, where the column stands
 * inside its bound rather than being clamped by it, the foot moved down with
 * the top and took 48px of the dock with it, because `--build-palette-bottom`
 * is the column's measured foot: its scrolling fields held 105px against
 * 153px, a third of the field area of the one panel every tool's settings are
 * read in.
 *
 * So the column's own size is derived here from the stylesheet - the tiles it
 * draws, the gap between them, the two bands at its head and foot, its
 * padding and its border - and the three questions the figures exist to answer
 * are asked of it: does the whole column stand on the shortest window it is
 * drawn whole on, does its width leave the narrowest window the strip of
 * canvas the rule says it keeps, and what is left under it for the dock.
 *
 * Both axes are asked because the change that bought the fourth row spent
 * width to do it, and only the height was pinned: at `repeat(5, 52px)` the
 * derived height is still 336px and the column comes to 324px inside the
 * 300px its `left: 20px` leaves of a 320px window, so the one thing that
 * failed was the literal `repeat(4, 52px)` two other tests match - the kind
 * of check that passed through `1.0.0-alpha.1.69.2` while the column lost a
 * row.
 *
 * 560 is this column's floor and not the page's, which is 320 x 460 - the
 * height the rules at the foot of the sheet are written against. The column
 * is clamped below 558px and scrolls to its foot there, as its base rule
 * means it to; what this test holds is the height from which it needs no
 * scroll at all.
 */
test('the narrow column stands whole on the shortest window, inside the narrowest, and leaves the dock its room', () => {
    // Two @media blocks are written for a 640px window, so the narrow rules
    // are found by what they declare rather than by the condition over them.
    const rules = styleRules(indexHtml);
    const written = (rule, property) => new Map((rule?.body ?? '').split(';')
        .filter(part => part.includes(':'))
        .map(part => [part.slice(0, part.indexOf(':')).trim(), part.slice(part.indexOf(':') + 1).trim()]))
        .get(property);
    const px = value => Number(String(value).match(/(-?\d+)px/)?.[1]);

    const column = rules.find(rule => rule.nested && rule.selectors.includes('#build-palette')
        && /grid-template-columns/.test(rule.body));
    const tiles = rules.find(rule => rule.selectors.includes('#build-palette button[data-tool]')
        && rule.order === column?.order + 1);
    const base = rules.find(rule => !rule.nested && rule.selectors.includes('#build-palette'));
    const band = rules.find(rule => !rule.nested && rule.selectors.includes('#build-palette .palette-fold'));
    const strip = rules.find(rule => rule.selectors.includes('#build-palette button[data-tool].palette-bar'));
    // The way out is pinned to the right-hand column, which is a different
    // number in four columns from in two, so the narrow rule is the one this
    // reads - and the base one only where the narrow block names none.
    const way = rules.find(rule => rule.nested && rule.selectors.includes('#build-palette button[data-tool="accept"]'))
        ?? rules.find(rule => rule.selectors.includes('#build-palette button[data-tool="accept"]'));
    assert.ok(column && tiles && base && band && strip && way,
        'the sheet should lay the narrow column out and say how tall each part of it is');

    // `padding: 0 14px 16px`: the foot pays for the column's height and the
    // two flanks for its width, so the shorthand is read out in full rather
    // than off its end.
    const pad = (value) => {
        const [top, right = top, bottom = top] = String(value ?? '').trim().split(/\s+/);
        return { top, right, bottom };
    };

    const top = px(written(column, 'top'));
    const left = px(written(base, 'left'));
    const gap = px(written(column, 'gap'));
    const tile = px(written(tiles, 'height'));
    const wide = px(written(tiles, 'width'));
    const columns = Number(written(column, 'grid-template-columns').match(/repeat\((\d+),/)?.[1]);
    const track = px(written(column, 'grid-template-columns'));
    const fold = px(written(band, 'height'));
    const bar = px(written(strip, 'height'));
    const under = px(pad(written(base, 'padding')).bottom);
    const flank = px(pad(written(base, 'padding')).right);
    const edge = px(written(base, 'border'));
    const tick = Number(written(way, 'grid-column'));
    assert.ok([top, left, gap, tile, wide, columns, track, fold, bar, under, flank, edge, tick].every(Number.isFinite),
        'the column should say in the sheet how tall and how wide each part of it is');

    // The tools fill the grid in the order the registry draws them; the tick
    // is pinned to a column of its own, so it joins the last row when that
    // row has not reached its column yet and starts one when it has.
    const tools = paletteTools().filter(tool => tool.id !== ACCEPT_TOOL && !isPaletteBar(tool.id)).length;
    const filled = tools % columns || columns;
    const rows = Math.ceil(tools / columns) + (filled < tick ? 0 : 1);
    const height = 2 * edge + under + fold + gap + rows * tile + (rows - 1) * gap + gap + bar;

    // The bound keeps back the lengths the rule subtracts, whatever they are
    // written as.
    const kept = [...(written(column, 'max-height') ?? '').matchAll(/(\d+)px/g)]
        .reduce((sum, match) => sum + Number(match[1]), 0);
    assert.ok(kept > 0, 'and the column should say how much of the window it keeps back below itself');

    // 320 x 560 is the shortest window this column is drawn whole on, and the
    // one it was clamped on. The whole column standing there is every tile
    // above its fold - the way out and the bar under it among them - rather
    // than reachable by a scroll. The page itself is drawn down to 320 x 460,
    // where this column scrolls as its base rule means it to.
    const SHORTEST = 560;
    assert.ok(height <= SHORTEST - kept,
        `the column comes to ${height}px against the ${SHORTEST - kept}px a ${SHORTEST}px window bounds it to, `
        + `so every one of its ${rows} rows stands above its fold rather than a scroll away`);

    // And the width, which is what the fourth row was bought with and what
    // nothing else here derives. The column stands at its own `left` and what
    // is left of the narrowest window beside it is canvas: three columns left
    // 92px of it, four leave 36, and 36 is the figure the rule names as the
    // whole of what the width spends.
    //
    // The tracks carry that derivation rather than the tiles, because the
    // tracks are what the column is as wide as: `repeat(4, 52px)` is definite,
    // so a tile grown past its track overflows it and the column's own box
    // does not move. Read in Chromium on the same rules,
    // `.claude/code-review-track-vs-tile.log`: 60px tiles in 52px tracks leave
    // the column 264px wide and the strip beside it 36px, unchanged, while
    // `repeat(4, 60px)` with 52px tiles runs the column to 296px and the strip
    // to 4px. So the tiles are held to their tracks instead, which is what
    // makes a tile wider than its track the overflow it is rather than width
    // the column does not have. A fifth column, or a track grown back to the
    // 60px the wide sheet draws it at, takes that strip without moving the
    // derived height by a pixel.
    const NARROWEST = 320;
    const CANVAS = 36;
    assert.equal(wide, track,
        `the tiles should fill the tracks they are drawn in, and ${wide}px tiles in ${track}px tracks would `
        + 'overflow them rather than widening the column, leaving the strip beside it what it already was');
    const width = 2 * edge + 2 * flank + columns * track + (columns - 1) * gap;
    const beside = NARROWEST - left - width;
    assert.ok(beside >= CANVAS,
        `the column comes to ${width}px wide at left: ${left}px, so a ${NARROWEST}px window keeps ${beside}px of `
        + `canvas beside it against the ${CANVAS}px the rule says it keeps there`);

    // And what that leaves the dock, which starts below the column's measured
    // foot or at its own share of the screen, whichever is lower down.
    const panel = rules.find(rule => rule.nested && rule.selectors.includes('#build-dock')
        && /bottom:\s*10px/.test(rule.body));
    const start = written(panel, 'top') ?? '';
    const share = Number(start.match(/max\((\d+)vh,/)?.[1]);
    const clear = px(start.match(/\+\s*(\d+px)\)/)?.[1]);
    const below = px(written(panel, 'bottom'));
    assert.ok([share, clear, below].every(Number.isFinite), 'and the dock should say where it starts and ends');

    const room = window => Math.round(
        window - below - Math.max(window * share / 100, top + Math.min(height, window - kept) + clear));

    // What the dock held at each of the three sizes before the band was given
    // a row of its own, which is the floor the row it cost has to be bought
    // back above rather than out of.
    //
    // The 134 here is a floor and not a height: this assertion is
    // `room(window) >= before`, and `room(560)` is 136. Two other things are
    // also 134 - the dock's height at every height below 560, which
    // `CHANGELOG.md` records for `1.0.0-alpha.1.70.0`, and that same floor -
    // and five comments across the page, the panel and the tests once collapsed
    // the three into one number, then derived the 73 and the 18 beside it from
    // a 136 they had written as 134. Every figure here is derived from the
    // sheet rather than from a sentence, which is why nothing failed; say which
    // 134 is meant anywhere one is written.
    for (const [window, before] of [[560, 134], [664, 216], [844, 328]]) {
        assert.ok(room(window) >= before,
            `a ${window}px window leaves the dock ${room(window)}px, against the ${before}px it had `
            + 'before the collapsed band was given a row of its own');
    }

    // And what is left of that room for the rows, which none of the figures
    // above says either. Three of the dock's four parts never scroll - its own
    // border, the heading, the session bar - and a fourth, the answers bar,
    // never scrolls while it holds anything. Everything they take comes out of
    // the one part a panel is read in.
    const dockEdge = px(written(rules.find(rule => !rule.nested && rule.selectors.includes('#build-dock')), 'border'));
    const answers = rules.find(rule => !rule.nested && rule.selectors.includes('#build-dock-actions'));
    const answerPad = pad(written(answers, 'padding'));
    // Two base rules write `.dock-action`, and the later one wins, as the
    // cascade leaves it.
    const stands = rules.filter(rule => !rule.nested && rule.selectors.includes('.dock-action'))
        .map(rule => px(written(rule, 'min-height'))).filter(Number.isFinite).at(-1);
    const paid = px(written(answers, 'border-top')) + px(answerPad.top) + px(answerPad.bottom) + stands;
    assert.ok([dockEdge, stands, paid].every(Number.isFinite),
        'the sheet should say what the dock is edged with and how tall an answer stands');
    assert.equal(paid, 55, `a panel's own answers bar comes to ${paid}px whenever it holds anything`);

    // The heading and the session bar above the fields, which the sheet cannot
    // give: both are a line of Courier as tall as the browser draws it. Read in
    // Chromium on these rules, `.claude/probe-71-0-dock-room.log` - 61px at
    // every one of the three windows, the bar's own answers wrapping nowhere.
    const ABOVE = 61;
    const fieldsAt = window => room(window) - 2 * dockEdge - ABOVE;
    assert.equal(fieldsAt(SHORTEST), 73,
        `the rows have ${fieldsAt(SHORTEST)}px at a ${SHORTEST}px window with no answers bar drawn`);
    assert.equal(fieldsAt(SHORTEST) - paid, 18,
        `and ${fieldsAt(SHORTEST) - paid}px with one, which is what an answer costs the panel it is offered on`);

    // Which is less than the first thing a panel draws into them. A section's
    // heading is `.dock-section` - its margins, and the floor a folding one
    // stands at - so a panel whose bar is drawn with nothing in hand opens on
    // rows that cannot show even the heading above them, let alone a row.
    // `js/build-panel.js` is what keeps that bar for what settles a draft; this
    // is the figure that makes it a rule rather than a preference.
    const section = rules.find(rule => !rule.nested && rule.selectors.includes('.dock-section'));
    const folding = rules.find(rule => !rule.nested && rule.selectors.includes('button.dock-section'));
    const sectionPad = pad(written(section, 'margin'));
    const headed = px(sectionPad.top) + px(sectionPad.bottom) + px(written(folding, 'min-height'));
    assert.ok(Number.isFinite(headed), 'and how much of the fields a section heading takes');
    assert.ok(fieldsAt(SHORTEST) - paid < headed,
        `${fieldsAt(SHORTEST) - paid}px of rows cannot show the ${headed}px a section heading takes, so an answer `
        + 'offered with nothing in hand belongs among the rows rather than on the bar below them');
    assert.ok(fieldsAt(SHORTEST) >= headed,
        `while the ${fieldsAt(SHORTEST)}px the rows keep with the bar undrawn shows one`);

    // And what the rows are left at with a draft in hand, where the bar holds
    // the accept and the cancel for every tool and the 18px above is all there
    // is. The dock's heading is clipped there, which is the only one of the
    // three parts that never scroll that is read rather than pressed, and its
    // 31px goes to the rows: read in Chromium on these rules,
    // `.claude/probe-71-2-dock-heading.log`.
    const HEADING = 31;
    const clip = indexHtml.match(
        /@media \(max-width: (\d+)px\) and \(max-height: (\d+)px\) \{\s*#build-dock\.dock-answering h3 \{([^}]*)\}/);
    assert.ok(clip, 'the sheet should fold the dock\'s heading away while its answers bar is drawn');
    assert.equal(Number(clip[1]), 640, 'in the stacked dock, which is the one whose height is fixed by its own rule');
    assert.match(clip[3], /position:\s*absolute/, 'out of the column rather than squeezed in it');
    assert.match(clip[3], /clip-path:\s*inset\(50%\)/,
        'and clipped rather than removed, so a screen reader still reads the panel\'s name');
    assert.ok(!/display:\s*none/.test(clip[3]), 'which `display: none` would take with the room');

    assert.equal(fieldsAt(SHORTEST) - paid + HEADING, 49,
        `so the rows come to ${fieldsAt(SHORTEST) - paid + HEADING}px with a draft in hand`);
    assert.ok(fieldsAt(SHORTEST) - paid + HEADING >= headed,
        'which shows the section heading the 18px could not');

    // A finger's dock is the same 136px and its parts are taller: the bar's
    // answers stand at the floor the coarse rules give them, and a section
    // heading that folds at theirs. So the fold is bounded by what a finger
    // wants rather than a mouse, and the bound is the last height at which the
    // rows with the bar drawn cannot show a heading.
    const coarse = rules.find(rule => rule.nested && rule.selectors.includes('.dock-bar-answer')
        && rule.selectors.includes('button.dock-section'));
    const barPad = pad(written(rules.find(rule => !rule.nested
        && rule.selectors.includes('#build-dock-bar')), 'padding'));
    const reach = px(written(coarse, 'min-height'));
    const aboveCoarse = HEADING + px(barPad.bottom) + reach;
    const headedCoarse = px(sectionPad.top) + px(sectionPad.bottom) + reach;
    assert.ok([reach, aboveCoarse, headedCoarse].every(Number.isFinite),
        'and the coarse rules should say what a bar answer and a folding heading stand at');

    const coarseRows = window => room(window) - 2 * dockEdge - aboveCoarse - paid;
    assert.equal(coarseRows(SHORTEST), 8, `a finger is left ${coarseRows(SHORTEST)}px of rows with a draft in hand`);
    assert.equal(coarseRows(SHORTEST) + HEADING, 39,
        `and ${coarseRows(SHORTEST) + HEADING}px with the heading folded - a section heading all but `
        + `${headedCoarse - coarseRows(SHORTEST) - HEADING}px, which is as far as one part of the dock reaches`);

    let affords = SHORTEST;
    while (coarseRows(affords) < headedCoarse && affords < 2 * SHORTEST) affords += 1;
    assert.equal(Number(clip[2]), affords - 1,
        `the fold is bounded at ${clip[2]}px of height, against the ${affords - 1}px that is the last height at `
        + `which a finger's rows cannot show the ${headedCoarse}px a section heading takes with the bar drawn`);

    // And the comment above the rule says the same thing in the same figures,
    // because it is what a reader sizing the next rule reads first and the
    // assertions above are not. It said the fold bought "a section heading and
    // a row above it" until 12.19.2026, where the arithmetic here says a
    // heading and five pixels: a row's own smallest is its 3 and 3 of margin
    // round the 24px a step stands at, so a heading and a row is 74px and 76px
    // and no height this rule covers affords one.
    //
    // Pinned to the derived numbers rather than to the wording, so a rewrite
    // that keeps the figures right passes - what it catches is the sheet
    // changing under a sentence nobody re-read.
    const step = px(written(rules.find(rule => !rule.nested && rule.selectors.includes('.dock-step')), 'min-height'));
    const rowMargin = pad(written(rules.find(rule => !rule.nested && rule.selectors.includes('.dock-row')), 'margin'));
    const rowLeast = px(rowMargin.top) + px(rowMargin.bottom) + step;
    assert.equal(rowLeast, 30, `the smallest row the dock draws is ${rowLeast}px`);

    // Read one paragraph at a time rather than the whole comment. A figure
    // wanted here is written in several of its paragraphs, so a check against
    // the comment as a whole passes while the paragraph that is supposed to
    // carry it has had it taken out - which is exactly the drift being fixed.
    const says = indexHtml.match(/\/\* The dock's heading, folded away[\s\S]*?\*\//)?.[0] ?? '';
    assert.ok(says, 'the rule should carry the comment that says what the fold buys');
    const paragraph = (opens) => says.split(/\n\s*\n/).find(part => part.includes(opens)) ?? '';
    const states = (part, figures, where) => {
        for (const [figure, what] of figures) {
            assert.match(part, new RegExp(`(?<!\\d)${figure}(?!\\d)`),
                `${where} should state ${what}, ${figure}px, as this test derives it from the sheet`);
        }
    };

    const buys = paragraph('So the heading goes');
    assert.ok(buys, 'the comment should say what the fold buys');
    states(buys, [
        [fieldsAt(SHORTEST) - paid + HEADING, 'the rows the fold leaves a mouse'],
        [coarseRows(SHORTEST) + HEADING, 'the rows it leaves a finger'],
        [headed, 'what a section heading takes from a mouse'],
        [headedCoarse, 'and from a finger'],
        [headed + rowLeast, 'what a heading and a row would want of a mouse'],
        [headedCoarse + rowLeast, 'and of a finger']
    ], 'the paragraph saying what the fold buys');
    assert.ok(!/a section\s+heading and a row above it/.test(buys),
        `${fieldsAt(SHORTEST) - paid + HEADING}px is a section heading and `
        + `${fieldsAt(SHORTEST) - paid + HEADING - headed}px, not a heading and a ${rowLeast}px row`);

    // And the paragraph that works the bound out says which figures move
    // between the two pointers, which is the pair above the fields and the pair
    // a section heading takes - not a row figure, there being no row in either.
    let wants = SHORTEST;
    while (fieldsAt(wants) - paid < headed && wants < 2 * SHORTEST) wants += 1;
    const bound = paragraph('The bound is the height');
    assert.ok(bound, 'and how the bound was worked out');
    states(bound, [
        [ABOVE, 'the heading and session bar above a mouse\'s fields'],
        [aboveCoarse, 'and above a finger\'s'],
        [headed, 'what a section heading takes from a mouse'],
        [headedCoarse, 'and from a finger'],
        [wants, 'the height a mouse wants'],
        [affords, 'and the height a finger wants']
    ], 'the paragraph working out the bound');
});

/**
 * The palette's later art: SAVE / LOAD across the foot, under the way out, as
 * its words in the art's colours - drawn once it works, as every tile is.
 */
test('the palette draws the bar across its foot as words, and every tile as its mark', () => {
    const draw = methodBody(mainSource, 'drawPalette');
    assert.match(draw, /drawPalette\(built = BUILT_TOOLS\)|for \(const tool of paletteTools\(built\)\) \{/);
    assert.match(mainSource, /drawPalette\(built = BUILT_TOOLS\) \{/, 'the built tools by default');
    assert.match(draw, /if \(isPaletteBar\(tool\.id\)\) \{\s*tile\.className = 'palette-bar';\s*tile\.textContent = tool\.label;\s*\} else \{\s*tile\.append\(markImage\(toolMark\(tool\.id\)\)\);\s*\}/);
    assert.match(indexHtml, /#build-palette button\[data-tool\]\.palette-bar \{[^}]*grid-column: 1 \/ -1;[^}]*background: #1e375b;[^}]*border: 2px solid #3c6482;/,
        'across both columns, in the art\'s navy and blue');
});

// --- The two confirms, and a mountain dropped at a click -----------------------------

test('the page carries one confirm panel, a dialog with a heading and a menu of two buttons', () => {
    assert.match(indexHtml,
        /<div id="build-confirm">\s*<div id="build-confirm-panel" role="alertdialog" aria-modal="true" aria-labelledby="build-confirm-heading" tabindex="-1">\s*<h3 id="build-confirm-heading"><\/h3>\s*<ul id="build-confirm-menu"><\/ul>\s*<\/div>\s*<\/div>/,
        'the heading and the buttons are written by the script, from the session');

    const layer = indexHtml.match(/#build-confirm \{([^}]*)\}/);
    assert.ok(layer, 'index.html should style the layer the panel stands on');
    assert.match(layer[1], /inset:\s*0/, 'across the whole screen, so the palette, the dock and the canvas wait');
    assert.match(indexHtml, /#build-confirm-menu li\[data-entry="yes"\] \{[^}]*background:\s*#90c090/, 'a green YES');
    assert.match(indexHtml, /#build-confirm-menu li\[data-entry="no"\] \{[^}]*background:\s*#8b7355/, 'and a tan NO');
    assert.match(indexHtml, /#build-confirm-menu li\[data-entry="stay"\] \{[^}]*background:\s*transparent;[^}]*border-color:\s*rgba\(255, 176, 0, 0\.6\);/,
        'and CANCEL outlined rather than filled, as the dock\'s CANCEL is');
    assert.match(indexHtml, /#build-confirm-menu \{[^}]*flex-wrap:\s*wrap;[^}]*justify-content:\s*center;/,
        'the three wrapping on a screen too narrow for them, rather than running off the card');
    assert.ok(indexHtml.indexOf('#build-confirm-menu li[data-entry="stay"]') < indexHtml.indexOf('#build-confirm-menu li.selected'),
        'with the cursor\'s edge drawn over CANCEL\'s, so the cursor shows on it');
});

test('the confirm is drawn over a canvas only while it is asking, headed for its question', () => {
    const sync = methodBody(mainSource, 'syncOverlays');
    assert.match(sync, /const asking = canvas \? buildConfirm\(this\.builder\) : null;/);
    assert.match(sync, /this\.overlays\.confirm\.style\.display = asking \? 'flex' : 'none';/);
    assert.match(sync, /this\.overlays\.confirmHeading\.textContent = asking \? CONFIRM_HEADINGS\[asking\] : '';/);
    assert.match(sync, /this\.confirmMenu\.render\(this\.confirmState\);/);
});

test('the accept tile is named for the question it will ask, and Escape asks the same one', () => {
    const sync = methodBody(mainSource, 'syncOverlays');
    assert.match(sync, /const name = acceptToolName\(this\.builder\);\s*tile\.title = `\$\{name\} \(Esc\)`;\s*tile\.setAttribute\('aria-label', name\);/);
});

test('an open confirm takes every key before anything on the canvas reads one', () => {
    const keys = methodBody(mainSource, 'onBuilderKey');
    const confirm = keys.indexOf('confirmOpen(this.builder)');
    assert.ok(confirm >= 0, 'onBuilderKey should ask whether a confirm is open');
    for (const later of ['applyHelpKey', 'isBuildMoveKey', 'isReframeKey', 'leavesBuilder']) {
        assert.ok(keys.indexOf(later) > confirm, `${later} is read only once no confirm is asking`);
    }
    assert.match(keys, /if \(buildModeDrawing\(this\.builder\) && confirmOpen\(this\.builder\)\) \{\s*this\.onConfirmKey\(e\);\s*return;\s*\}/);

    const answer = methodBody(mainSource, 'onConfirmKey');
    assert.match(answer, /if \(isCanvasLeaveKey\(e\.code\)\) \{\s*e\.preventDefault\(\);\s*this\.answerBuildConfirm\(CONFIRM_STAY\);/,
        'Escape calls the question off');
    assert.match(answer, /const chosen = applyMenuKey\(this\.confirmState, e\.code, true, e\.repeat\);\s*if \(chosen\) this\.answerBuildConfirm\(chosen\);/,
        'and Enter answers the button under the cursor');
});

test('a confirm opens on YES with the focus, and a press off it calls it off', () => {
    const opened = methodBody(mainSource, 'confirmOpened');
    assert.match(opened, /resetSelection\(this\.confirmState\);/);
    assert.match(opened, /this\.endCanvasDrag\(\);\s*this\.endGumballDrag\(\);\s*this\.cancelLasso\(\);\s*this\.cancelStroke\(\);\s*this\.buildKeys\.clear\(\);/, 'with nothing still moving the view, a handle, a shape or a stroke, behind it');
    assert.match(opened, /this\.overlays\.confirmPanel\.focus\(\{ preventScroll: true \}\);/,
        'so Enter answers it rather than pressing the tile last clicked');

    assert.match(mainSource,
        /this\.overlays\.confirm\.addEventListener\('click', \(e\) => \{\s*if \(e\.target === this\.overlays\.confirm\) this\.answerBuildConfirm\(CONFIRM_STAY\);/);
    assert.match(methodBody(mainSource, 'requestLeaveBuilder'), /else if \(asked\?\.confirm\) this\.confirmOpened\(\);/);
    assert.match(methodBody(mainSource, 'onPaletteClick'),
        /else if \(!chooseBuildTool\(this\.builder, id\) && confirmOpen\(this\.builder\)\) this\.confirmOpened\(\);/,
        'and a tool change that asks opens it the same way');
});

test('an answer leaves, keeping the built world on YES, or settles the edit and redraws', () => {
    const answer = methodBody(mainSource, 'answerBuildConfirm');
    assert.match(answer, /const answered = answerConfirm\(this\.builder, answer\);/);
    assert.match(answer,
        /if \(answered\.leave\) \{\s*const changed = answered\.keep && this\.saveBuiltWorld\(answered\.environment, answered\.placements, answered\.world, answered\);\s*this\.leaveBuilder\(changed\);/);
    assert.match(answer, /else if \(answered\.settled\) \{\s*this\.draftHolder = null;\s*this\.redrawCanvas\(\);/);

    const save = methodBody(mainSource, 'saveBuiltWorld');
    assert.match(save, /chooseSetting\(this\.settings, environment\);/, 'the canvas\'s environment becomes the one flown');
    assert.match(save, /keepBuiltWorld\(this\.editor, environment, runwayWanted\(startSettings\(this\.settings\)\), placements,\s*currentEnvironment\(this\.settings\), world, flight\);/,
        'with what was built held where an edited world already lives, under the world the settings now hold, over the world\'s own rows as the canvas left them, with its own flight');
    assert.ok(save.indexOf('chooseSetting(') < save.indexOf('keepBuiltWorld('),
        'which is read after the canvas\'s world is chosen there');
    assert.match(save, /return this\.flightWorldKey\(\) !== before;/, 'and says whether the flight\'s world changed');
});

test('a click with a tool that drops picks the ground and drops there', () => {
    const drop = methodBody(mainSource, 'dropAt');
    assert.match(drop, /const point = this\.pickCanvasPoint\(e\.clientX, e\.clientY\);\s*if \(!point \|\| !dropDraft\(this\.builder, point, \{ size: this\.terrain\.size \}\)\) return;/,
        'with the canvas\'s width, which a selection it is clipped to repeats at');
    assert.match(drop, /this\.redrawCanvas\(\);\s*this\.syncOverlays\(\);/, 'and the ground is drawn with it');
    assert.match(methodBody(mainSource, 'syncOverlays'),
        /this\.renderer\.domElement\.style\.cursor = canvas \? this\.canvasCursor\(\) : '';/,
        'over ground marked as somewhere to click');
    assert.match(methodBody(mainSource, 'canvasCursor'),
        /const tool = buildModeTool\(this\.builder\);\s*if \(eyeDropperArmed\(this\.builder\)\) return 'cell';\s*if \(dropsAtClick\(tool\) \|\| tool === LASSO_PALETTE_TOOL \|\| isStrokeTool\(tool\) \|\| insertsTemplate\(tool\) \|\| placesStartPoint\(tool\) \|\| insertsCity\(tool\) \|\| extrudeDrawing\(this\.builder\)\) return 'crosshair';/,
        'which is a crosshair for a tool that drops, and for the lasso and the stroke tools, which draw on it - and a cell while the eye dropper is armed');
});

// --- Picking a built element, and the outline over it ---------------------------

/**
 * Select's left drag orbits, so a click is a press that orbits nowhere. The
 * press is held as one that may yet be a click, the view does not turn until
 * it travels past one, and a release before then picks - so an orbit never
 * ends by picking whatever the pointer stopped over, and a click never nudges
 * the view.
 */
test('a Select press that does not travel is a click, and picks; one that travels orbits', () => {
    const press = methodBody(mainSource, 'onCanvasPress');
    assert.match(press, /clicks: pressMayClick\(e, tool\),/,
        'a press that may yet be a click - Select\'s plain left, or a plain right - says which');
    assert.match(press, /start: \{ x: e\.clientX, y: e\.clientY \},/, 'measured from where it began');
    assert.match(press, /travelled: false/);

    const drag = methodBody(mainSource, 'onCanvasDrag');
    assert.match(drag,
        /if \(drag\.clicks != null && !drag\.travelled\) \{\s*if \(!travelledPast\(drag\.start, \{ x: e\.clientX, y: e\.clientY \}, drag\.type\)\) return;\s*drag\.travelled = true;\s*this\.holdCanvasCamera\(\);\s*\}/,
        'the view does not turn until the press has travelled past a click, and is taken from the tool only then');
    assert.ok(drag.indexOf('this.canvasPointer = ') < drag.indexOf('const drag = this.canvasDrag;'),
        'and every move over the canvas is where the hover is read from, drag or not');

    const release = methodBody(mainSource, 'onCanvasRelease');
    assert.match(release, /const click = e\.type === 'pointerup' && !drag\.travelled \? drag\.clicks : null;/,
        'only a press let go of, not one cancelled or taken away, is a click');
    assert.ok(release.indexOf('this.endCanvasDrag();') < release.indexOf("if (click === 'pick') this.pickAt(e.clientX, e.clientY);"),
        'and it picks once the drag is over');
    assert.match(release, /if \(click === 'pick'\) this\.pickAt\(e\.clientX, e\.clientY\);\s*else if \(click === 'menu'\) this\.menuAt\(e\.clientX, e\.clientY\);/,
        'or, for the right button, opens the popup');
});

test('a click picks the committed placement under it through its reach, not off the scene', () => {
    const pick = methodBody(mainSource, 'pickAt');
    assert.match(pick, /const answer = selectPlacement\(this\.builder, this\.pickPlacementAt\(clientX, clientY\)\);/);
    assert.match(pick, /if \(answer\?\.confirm\) this\.confirmOpened\(\);/, 'a changed pick asks before it is let go');

    // An object stands over the ground as a box, so the ray is tested against
    // those boxes before the ground is asked what reaches the point the ray
    // ends on - which is how a tall building is picked where it is seen. But
    // the ground is *read* first, because how far the ray travels before the
    // land stops it is what bounds the boxes: one entered beyond that is behind
    // a cliff or a ridge and is not there to be clicked on.
    const found = methodBody(mainSource, 'pickPlacementAt');
    assert.match(found, /const point = this\.pickGroundAlong\(ray\);\s*const within = point \? rayDistance\(ray\.origin, ray\.direction, point\) : Infinity;/,
        'the ground read first, as a distance along the ray, and nothing where the ray meets none');
    assert.match(found, /const standing = objectRayAt\(placements, ray\.origin, ray\.direction, \{ groundAt: ground, size: this\.terrain\.size, within \}\);/,
        'and handed to the box pass as its limit');
    assert.match(found, /if \(standing != null\) return standing;/, 'a box in front of the ground is the answer');
    assert.match(found,
        /return point \? placementAt\(placements, point\.x, point\.z, this\.terrain\.size\) : null;/,
        'and where the ray entered none, the placement whose reach the ground point is in, or bare ground');
    assert.ok(found.indexOf('this.pickGroundAlong(ray)') < found.indexOf('objectRayAt('),
        'the ground read before the boxes it bounds, so an object behind it is not picked through it');
    assert.ok(found.indexOf('const standing =') < found.indexOf('return point ? placementAt('),
        'and the boxes answered before the ground point is: the ground under a click on a roof is the ground beyond the building');
    assert.equal(found.split('this.aimCanvasRay(').length - 1, 1, 'and the ray is aimed once for both questions');
    assert.equal(found.split('this.pickGroundAlong(').length - 1, 1, 'and the ground marched once for both uses of it');
});

test('the hover follows the pointer every frame, with Select, and never for a finger or under a question', () => {
    assert.match(methodBody(mainSource, 'trackCanvasCamera'), /this\.trackHover\(\);/,
        'read every frame, since the view moving under a still pointer moves the ground under it');

    const hover = methodBody(mainSource, 'trackHover');
    assert.match(hover, /pointer\.type !== 'touch'/, 'a finger has no hover');
    assert.match(hover, /buildModeTool\(this\.builder\) === SELECT_TOOL/, 'Select is what a click picks with');
    assert.match(hover, /!confirmOpen\(this\.builder\)/, 'a question holds the canvas still');
    assert.match(hover, /!dragging/, 'and an orbit is not a hover');
    assert.match(hover, /hovered = this\.pickPlacementAt\(pointer\.x, pointer\.y\);/,
        'found the way a click finds it, so what is outlined is what a click takes');

    assert.match(mainSource, /surface\.addEventListener\('pointerleave', +\(\) => \{ this\.canvasPointer = null; \}\);/,
        'and a pointer gone off the canvas hovers over nothing');
    const leaving = methodBody(mainSource, 'leaveBuilder');
    assert.match(leaving, /this\.canvasPointer = null;\s*this\.hovered = null;/, 'nor does a hover outlive the canvas');
});

test('the outlines are drawn over each frame, the hover lightly and the edit in hand firmly', () => {
    const frame = methodBody(mainSource, 'animate');
    assert.ok(frame.indexOf('this.renderer.render(this.scene, this.camera);') < frame.indexOf('this.drawBuildOverlay();'),
        'after the frame is drawn, through the camera it was drawn from');

    const draw = methodBody(mainSource, 'drawBuildOverlay');
    assert.match(draw, /if \(!buildModeDrawing\(this\.builder\) \|\| photoPending\(this\.photoState\)\)/,
        'nothing off a canvas, and nothing over a picture');
    assert.match(draw, /this\.hovered !== picked/, 'the placement picked is outlined as picked, not as hovered');
    assert.match(draw, /const chosen  = buildDraft\(this\.builder\);/, 'the edit in hand, picked or dropped');
    assert.match(draw, /strokeOutline\(ctx, this\.screenOutline\(hovered, width, height\), HOVER_OUTLINE\)/);
    assert.match(draw, /strokeOutline\(ctx, this\.screenOutline\(chosen, width, height\), CHOSEN_OUTLINE\)/);

    const traced = methodBody(mainSource, 'outlineOf');
    assert.match(traced, /segments = placementOutline\(placement, size\);/,
        'traced round the placement\'s reach');
    assert.match(traced, /this\.outlines\.get\(key\)/, 'once, rather than once a frame');

    assert.match(methodBody(mainSource, 'screenOutline'), /this\.terrain\.getTerrainHeightAt\(x, z\)/,
        'stood on the ground under it, so it lies over the terrain');
});

test('the overlay is a layer over the ground that takes no presses', () => {
    assert.match(indexHtml, /<canvas id="build-overlay" aria-hidden="true"><\/canvas>/);
    const rule = indexHtml.match(/#build-overlay \{[^}]*\}/)?.[0] ?? '';
    assert.match(rule, /pointer-events: none;/, 'a click on an outline is a click on the ground under it');
    assert.match(rule, /z-index: 110;/, 'over the ground and under the palette, the dock and the list');

    const palette = indexHtml.match(/#build-palette \{[^}]*\}/)?.[0] ?? '';
    assert.ok(Number(palette.match(/z-index: (\d+)/)?.[1]) > 110);
    assert.match(methodBody(mainSource, 'syncOverlays'), /this\.overlays\.buildOverlay\.style\.display = canvas \? 'block' : 'none';/);
});

test('Select marks a placement it would pick, and a dropping tool its ground', () => {
    const cursor = methodBody(mainSource, 'canvasCursor');
    assert.match(cursor, /return this\.hovered != null \? 'pointer' : '';/);
});

// --- Back to the built world -------------------------------------------------------

test('the builder reopens on the canvas it drew, through the one drawing a START uses', () => {
    const show = methodBody(mainSource, 'showCanvas');
    assert.ok(show, 'js/main.js should define showCanvas()');
    assert.match(methodBody(mainSource, 'startCanvas'), /this\.showCanvas\(environmentId\);/);
    assert.match(methodBody(mainSource, 'openBuilder'), /this\.showCanvas\(this\.builder\.environment\);/);
});

/**
 * Blank Canvas is a world the builder offers and the settings do not, so the
 * flight cannot read a build kept on it off the settings: it would fly the
 * build over the ground the settings hold instead.
 */
test('a free flight is drawn on the world a build was kept on', () => {
    assert.match(methodBody(mainSource, 'buildWorld'),
        /environment: flownEnvironment\(this\.editor, currentEnvironment\(this\.settings\)\),/);
    assert.match(methodBody(mainSource, 'flightWorldKey'),
        /environment: flownEnvironment\(this\.editor, currentEnvironment\(this\.settings\)\),/,
        'and the world a kept build is compared against is the same one');
});

/**
 * A pick changed on the dock - or stepped back to what it was - turns what the
 * accept tile and Escape will ask, so the palette is drawn with the dock. Found
 * in Chromium: drawing the dock alone left the tile saying Save and exit over a
 * changed mountain until something else redrew it.
 */
test('a value changed on the edit in hand redraws the palette, so the accept tile says what it will ask', () => {
    const apply = methodBody(mainSource, 'applyDockValue');
    assert.match(apply,
        /reviseDraft\(this\.builder, \{ config: holder\.config \}\);\s*this\.redrawCanvas\(\);[\s\S]*?this\.syncOverlays\(\);\s*return;/);
});

// --- The gumball, and Select showing what is selected ------------------------------

/**
 * A press on a handle is the edit in hand's, whichever tool is live, so it is
 * asked before the press can become an orbit, a pick or a drop - with Mountain
 * live, a press on the gumball must drag the handle rather than put the
 * mountain down under it.
 */
test('a press on a gumball handle drags it before anything else can take the press', () => {
    const press = methodBody(mainSource, 'onCanvasPress');
    const hit = press.indexOf('gumballHit(this.gumball, e.clientX, e.clientY)');
    assert.ok(hit >= 0 && hit < press.indexOf('cameraGesture(e, tool)'), 'before the camera');
    assert.ok(hit < press.indexOf('this.dropAt(e)'), 'and before a drop');
    assert.match(press,
        /const handle = e\.button === 0 \? gumballHit\(this\.gumball, e\.clientX, e\.clientY\) : null;\s*if \(handle != null\) \{\s*e\.preventDefault\(\);\s*const pressed = pressHandle\(handle, e\);\s*if \(pressed\) this\.beginGumballDrag\(e, pressed\);\s*return;\s*\}/,
        'any main-button press on a handle is the gumball\'s, and one refused - ctrl on the centre - does nothing');

    const begin = methodBody(mainSource, 'beginGumballDrag');
    assert.match(begin, /grab: many \?\? structuredClone\(draft\),/,
        'from the edit, or the selection, as it stood at the press');
    assert.match(begin, /setPointerCapture\(e\.pointerId\)/);
});

test('a handle dragged writes the drag as a whole, through the holder the dock steps', () => {
    assert.match(methodBody(mainSource, 'onCanvasDrag'),
        /if \(this\.gumballDrag && e\.pointerId === this\.gumballDrag\.pointer\) \{\s*this\.dragGumball\(e\);\s*return;/);

    const drag = methodBody(mainSource, 'dragGumball');
    assert.match(drag, /dragHandle\(drag\.grab, drag\.handle, made, \{ size: this\.terrain\.size, snap: this\.snapSteps\(\) \}\)/,
        'worked out from the grab');
    assert.match(drag, /along: alongAxis\(drag\.layout, drag\.handle, drag\.start, now\)/);
    assert.match(drag, /turn: sweepAround\(drag\.layout\.centre, drag\.start, now\)/);

    const write = methodBody(mainSource, 'writeGumball');
    assert.match(write, /holder\.config\[name\] = structuredClone\(value\)/, 'a declared range into the holder');
    assert.match(write, /reviseDraft\(this\.builder, \{\s*config: \{ \.\.\.\(holder\?\.config \?\? \{\}\), \.\.\.written \},/,
        'and from it into the edit, the dock\'s own door');
    assert.match(write, /this\.groundStale = true;\s*this\.syncOverlays\(\);/, 'the dock\'s figures following at once');
});

test('the ground under a drag catches up at a pace, and once more when it ends', () => {
    assert.match(mainSource, /const GROUND_REDRAW_MS = \d+;/);
    assert.match(methodBody(mainSource, 'trackCanvasCamera'),
        /if \(this\.groundStale && !this\.gumballDrag\?\.preview && performance\.now\(\) - this\.groundDrawnAt >= GROUND_REDRAW_MS\) this\.redrawCanvas\(\);/,
        'save under an extrusion being pulled up, which is previewed and drawn on release');
    assert.match(methodBody(mainSource, 'redrawCanvas'), /this\.groundStale = false;\s*this\.groundDrawnAt = performance\.now\(\);/);

    assert.match(methodBody(mainSource, 'onCanvasRelease'),
        /if \(this\.gumballDrag && e\.pointerId === this\.gumballDrag\.pointer\) \{\s*this\.endGumballDrag\(\);\s*return;/);
    assert.match(methodBody(mainSource, 'endGumballDrag'), /if \(redraw && this\.groundStale\) this\.redrawCanvas\(\);/);
    assert.match(methodBody(mainSource, 'leaveBuilder'), /this\.endGumballDrag\(false\);/,
        'and leaving drops a drag without drawing a canvas that is going');
});

test('the gumball is drawn on the edit in hand, lying in the scene, with only its bound handles', () => {
    const draw = methodBody(mainSource, 'drawBuildOverlay');
    assert.match(draw, /this\.gumball = many\s*\? this\.gumballAt\(selectionCentre\(many\), selectionHandles\(\), width, height\)\s*: held \? this\.gumballFor\(chosen, width, height\) : null;/,
        'on whatever is in hand, picked or dropped - or on the middle of a selection of several');
    assert.match(draw, /const held = chosen && \(!extruding \|\| buildDraft\(this\.builder\) == null \|\| stage === EXTRUDE_EXTRUDING \|\| this\.builder\.draft\?\.replaces != null\);/,
        'and on Extrude\'s draft only while it is being pulled up');
    assert.match(draw, /strokeGumball\(ctx, this\.gumball, this\.gumballDrag\?\.handle \?\? this\.gumballHover\)/);

    assert.match(methodBody(mainSource, 'gumballFor'),
        /this\.gumballAt\(gumballCentre\(placement\), boundHandles\(placement\), width, height\)/,
        'one placement is its own centre and its own bound handles');

    // The layout itself is one method, whether the gumball stands on one
    // placement or on the middle of a selection of several.
    const laid = methodBody(mainSource, 'gumballAt');
    assert.match(laid, /for \(const \[name, direction\] of Object\.entries\(GUMBALL_AXES\)\)/, 'its axes projected from the camera');
    assert.match(laid, /return gumballLayout\(middle, axes, handles\);/);
});

test('a handle under the pointer is lit and comes before what is on the ground under it', () => {
    const hover = methodBody(mainSource, 'trackHover');
    assert.match(hover, /const handle = looking \? gumballHit\(this\.gumball, pointer\.x, pointer\.y\) : null;/);
    assert.match(hover, /if \(looking && handle == null && buildModeTool/, 'a placement is looked for only off the gumball');

    const cursor = methodBody(mainSource, 'canvasCursor');
    assert.match(cursor, /if \(this\.gumballDrag != null \|\| cameraHeld\(this\.builder\)\) return 'grabbing';\s*if \(this\.gumballHover != null\) return 'grab';/,
        'grabbing while a handle is dragged, or the view is panned from inside a tool');
});

test('Select\'s panel draws each section\'s rows against its own holder, and folds the world\'s elements', () => {
    assert.match(methodBody(mainSource, 'syncDock'), /open: \[\.\.\.this\.worldOpen\]/);

    const holder = methodBody(mainSource, 'dockHolder');
    assert.match(holder, /if \(!entry\.section\) return shown\.holder;/);
    assert.match(holder, /shown\.sections\?\.find\(section => section\.id === entry\.section\)\?\.holder/);
    assert.match(methodBody(mainSource, 'onDockStep'), /const holder = this\.dockHolder\(entry\);/);

    const apply = methodBody(mainSource, 'applyDockValue');
    assert.match(apply, /if \(kind === DOCK_WORLD\) \{\s*this\.redrawCanvas\(\);/, 'an element of the world stepped is the ground drawn again');

    assert.match(methodBody(mainSource, 'onDockFold'), /this\.worldOpen\.(add|delete)\(section\.index\)/);
    assert.match(methodBody(mainSource, 'showCanvas'), /this\.worldOpen\.clear\(\);/, 'every canvas opens with them folded');
});

test('the dock draws a heading for each section, and a folding one is a button that says which way it is', () => {
    assert.match(panelViewSource, /const heading = document\.createElement\(section\.folds \? 'button' : 'h4'\);/);
    assert.match(panelViewSource, /heading\.setAttribute\('aria-expanded', String\(Boolean\(section\.open\)\)\);/);
    assert.match(panelViewSource, /if \(button\.dataset\.section\) \{\s*this\.handlers\.onFold\?\.\(button\.dataset\.section\);/);
    assert.match(mainSource, /onFold: +\(id\) => this\.onDockFold\(id\)/);

    const rule = indexHtml.match(/button\.dock-section \{[^}]*\}/)?.[0] ?? '';
    assert.match(rule, /min-height: 30px;/, 'the figure a mouse is given; the coarse block lifts it to 32');

    // The comment over `.dock-section` blessed that 30 as "tall enough for a
    // fingertip" while the coarse block below it lifted the same heading to 32
    // for being two under the floor. A reader who met the comment first
    // concluded the coarse rule was surplus.
    const comment = indexHtml.slice(0, indexHtml.indexOf('\n        .dock-section {'));
    const section = comment.slice(comment.lastIndexOf('/*'));
    assert.match(section, /30 px tall/, 'the comment gives the figure');
    assert.doesNotMatch(section, /tall enough for a fingertip/,
        'and does not call a mouse\'s figure a fingertip\'s, which is the coarse block\'s 32');
});

/**
 * Found in Chromium: a press on the centre that wobbled three pixels moved the
 * picked mountain, which made the pick a changed one, so the next click on
 * bare ground asked ACCEPT EDITS about an edit nobody meant. A handle keeps to
 * the rule a click keeps to.
 */
test('a handle writes nothing until its press has travelled further than a click may', () => {
    const drag = methodBody(mainSource, 'dragGumball');
    assert.match(drag, /if \(!drag\.travelled\) \{\s*if \(!travelledPast\(drag\.start, now, drag\.type\)\) return;\s*drag\.travelled = true;\s*\}/);
    assert.ok(drag.indexOf('travelledPast(') < drag.indexOf('dragHandle('), 'before anything is worked out');
    assert.match(methodBody(mainSource, 'beginGumballDrag'), /type: e\.pointerType,\s*travelled: false/);
});

// --- The art on the palette and the picker ------------------------------------------

/**
 * Every Illustrator export carries the same ids and class names, so the marks
 * are referenced as images rather than written into the page: an image is its
 * own document, and nothing in it collides with anything outside it.
 */
test('each tile carries its tool\'s mark as an image, and its name where a pointer and a reader find it', () => {
    const drawn = methodBody(mainSource, 'drawPalette');
    assert.match(drawn, /tile\.append\(markImage\(toolMark\(tool\.id\)\)\);/);
    // The name, and the key the tool is chosen on beside it - on both, so a
    // pointer resting on the tile and a screen reader are told the same thing.
    // The key comes from the settings rather than from the declaration, so a
    // key moved there is a tile that says the key it is on now, and a tool
    // with none is named as it always was.
    // Both are named through `toolTileName`, and that is the point of it: the
    // group's tile is named again by `syncOverlays` and was named there with
    // the key left off, so the one tile that could carry a remapped key was
    // the one tile that never said it.
    assert.match(methodBody(mainSource, 'paletteToolKeys'),
        /const tools = builderToolKeys\(this\.builderSettings\);\s*return tools\.on \? tools\.keys : \{\};/,
        'and nothing at all while the switch for them is off');
    assert.match(drawn, /const keyed = this\.paletteToolKeys\(\);/);
    assert.match(methodBody(mainSource, 'toolTileName'), /const key = \(keyed \?\? this\.paletteToolKeys\(\)\)\[id\];/);
    assert.match(drawn, /const named = this\.toolTileName\(tool\.id, keyed\);/);
    assert.match(drawn, /tile\.setAttribute\('aria-label', named\);/);
    assert.match(drawn, /tile\.title = `\$\{named\} - \$\{tool\.hint\}`;/);
    const tiles = drawn.slice(drawn.indexOf('} else {'));
    assert.doesNotMatch(tiles, /tile\.textContent/, 'the name moved off the face of the tile onto its title and label');
    assert.equal((drawn.match(/tile\.textContent/g) ?? []).length, 1, 'the one face carrying words is the bar\'s, which its words are');

    const image = mainSource.match(/function markImage\(src\) \{[\s\S]*?\n\}/)?.[0] ?? '';
    assert.match(image, /document\.createElement\('img'\)/, 'an image, never the drawing written into the page');
    assert.match(image, /image\.alt = '';/, 'and silent, the button around it being named');
});

test('the palette is headed by the chevrons that fold it away, which are no tool', () => {
    const drawn = methodBody(mainSource, 'drawPalette');
    assert.ok(drawn.indexOf("fold.dataset.palette = 'fold';") < drawn.indexOf('for (const tool of paletteTools(built))'), 'first, across the head');
    assert.match(drawn, /fold\.append\(markImage\(PALETTE_FOLD_MARK\)\);/);
    assert.match(drawn, /this\.onPaletteFold\(\);/);
    assert.match(methodBody(mainSource, 'onPaletteFold'), /togglePalette\(this\.paletteState\);\s*this\.syncOverlays\(\);/);

    const sync = methodBody(mainSource, 'syncOverlays');
    assert.match(sync, /this\.overlays\.palette\.classList\.toggle\('folded', folded\);/);
    assert.match(sync, /if \(tile\.dataset\.palette === 'fold'\) \{[\s\S]*?tile\.setAttribute\('aria-expanded', String\(!folded\)\);\s*continue;\s*\}/,
        'saying which way it goes, and never lit as a live tool');
    assert.match(mainSource, /this\.paletteState += createPaletteState\(defaultStorage\(\)\);/, 'and the choice kept for the next canvas');
});

test('folded, the palette is its tab and nothing else, and the art turned in heads it open', () => {
    assert.ok(styled(indexHtml, '#build-palette.folded button[data-tool]', /display:\s*none;/), 'the tools go');
    assert.ok(styled(indexHtml, '#build-palette.folded', /background:\s*none;/), 'and the column with them');
    assert.ok(styled(indexHtml, '#build-palette .palette-fold img', /transform:\s*scaleX\(-1\);/), 'open, the chevrons point in');
    assert.ok(styled(indexHtml, '#build-palette.folded .palette-fold img', /transform:\s*none;/), 'folded, out');
});

test('every canvas\'s card is headed by its picture, and the card under the cursor keeps it in its band', async () => {
    const { cardThumbnail } = await import('../js/build-picker.js');
    const { BUILDER_ENVIRONMENTS } = await import('../js/environment/presets.js');
    for (const environment of BUILDER_ENVIRONMENTS) {
        assert.ok(styled(indexHtml, `#build-picker-cards li[data-entry="${environment.id}"]`,
            new RegExp(`background-image:\\s*url\\('${cardThumbnail(environment.id).replace(/[.]/g, '\\.')}'\\)`)),
            `${environment.id}'s card names its thumbnail`);
    }

    const rules = styleRules(indexHtml);
    const cursor = rules.findIndex(rule => rule.selectors.includes('#build-picker-cards li.selected'));
    const band = rules.findIndex(rule => rule.selectors.includes('#build-picker-cards li[data-entry]'));
    assert.ok(cursor >= 0 && band > cursor, 'the band is written after the cursor\'s rule, which sets the background whole');
    assert.deepEqual(specificity('#build-picker-cards li[data-entry]'), specificity('#build-picker-cards li.selected'),
        'and weighs what it weighs, so it is the later that wins');
    assert.match(rules[band].body, /background-size:\s*calc\(100% - 12px\) 64px;/);
});

/**
 * Found on a phone in Chromium: the palette grew when its tiles became marks,
 * and the control list, pinned a fixed distance down the screen under it, came
 * to lie over the tick - the way out a finger has.
 *
 * The list sat beside the palette for that, past its right edge, until the
 * strip left of the dock turned out to be 66px of a 320px window - which is
 * the check below this one. It lies over the column now, which is the only
 * place a readable list fits on a phone, so what holds the fault off is no
 * longer the geometry but the state the list rests in: a machine with no
 * keyboard opens the canvas with it collapsed to its hint line, the column
 * begins under that band rather than behind it, and a tap anywhere on an open
 * list puts it away. The tick is one tap from a finger, never none.
 *
 * Measured in Chromium at 320 x 664: collapsed, the band is 20..58 and the
 * first tile 114..166; open, the list is 20..378 over a column running to
 * 474, and the dock is 486..654 - so the panel is never behind it.
 */
test('on a narrow screen the control list lies over the palette, and a tap puts it away', () => {
    const px = (body, name) => Number(body.match(new RegExp(`(?:^|[\\s;])${name}:\\s*(-?\\d+)px`))?.[1]);
    const depth = body => Number(body.match(/z-index:\s*(\d+)/)?.[1]);
    const nested = styleRules(indexHtml).filter(rule => rule.nested);
    const list = nested.find(rule => rule.selectors.includes('#build-help') && /top:\s*20px/.test(rule.body));
    const column = nested.find(rule => rule.selectors.includes('#build-palette') && /repeat\(4, 52px\)/.test(rule.body));
    assert.ok(list && column, 'the narrow screen\'s rules should lay out both the list and the palette');

    // Over the column: the list starts at or before the palette's own left
    // edge, so no width of window squeezes it into the strip beside it, and it
    // is drawn above the column rather than behind it.
    const palette = styleRule(indexHtml, 'build-palette');
    assert.ok(px(list.body, 'left') <= px(palette, 'left'),
        `the list starts at ${px(list.body, 'left')}px, at or before the palette's ${px(palette, 'left')}px`);
    assert.ok(depth(list.body) > depth(palette),
        `drawn over the column at ${depth(palette)}, not under it: ${depth(list.body)}`);
    assert.match(list.body, /overflow-y:\s*auto;/, 'and scrolling rather than running down into the dock');

    // What is behind it here is the palette's art rather than ground, so it is
    // darker than the half black it is over the world: at that the marks and
    // the chevrons read through the words.
    const alpha = body => Number(body.match(/background: rgba\(0, 0, 0, ([\d.]+)\);/)?.[1]);
    const overWorld = alpha(styleRule(indexHtml, 'build-help'));
    assert.ok(alpha(list.body) > overWorld,
        `the list over the column is ${alpha(list.body)} black, against the ${overWorld} it is over the world`);

    // The dock is the one thing it may not reach, whatever the window: the
    // list's foot is its own top and its share of the height, and the dock
    // never starts above the share it takes from the same foot.
    const share = list.body.match(/max-height: calc\((\d+)vh - (\d+)px\);/);
    const dock = nested.find(rule => rule.selectors.includes('#build-dock') && /bottom:\s*10px/.test(rule.body));
    const floor = Number(dock?.body.match(/top: max\((\d+)vh,/)?.[1]);
    assert.ok(share && Number.isFinite(floor), 'both rules should say what share of the height they take');
    assert.equal(Number(share[1]), floor, 'the list is bounded by the share the dock starts at');
    assert.ok(px(list.body, 'top') < Number(share[2]), 'and ends above it rather than running into it');

    // The resting state covers no tile: the column begins below the band the
    // collapsed list comes to - its own two pads and the one line it holds.
    const pads = styleRule(indexHtml, 'build-help').match(/padding:\s*(\d+)px \d+px;/);
    const size = Number(styleRule(indexHtml, 'build-help').match(/font-size:\s*(\d+)px;/)?.[1]);
    const leading = Number(styleRule(indexHtml, 'build-help').match(/line-height:\s*([\d.]+);/)?.[1]);
    const band = px(list.body, 'top') + 2 * Number(pads[1]) + Math.round(size * leading);
    assert.ok(px(column.body, 'top') >= band,
        `the band comes to ${band}px and the column starts at ${px(column.body, 'top')}px`);

    // And an open one is put away by a tap on it, as well as by H, so the
    // column it covers is never more than a tap off.
    assert.match(mainSource, /this\.overlays\.buildHelp\.addEventListener\('click', \(\) => this\.onBuildHelpClick\(\)\);/);
    assert.match(methodBody(mainSource, 'onBuildHelpClick'), /toggleHelp\(this\.buildHelpState\);\s*this\.syncOverlays\(\);/);
    assert.match(mainSource, /if \(this\.touchOnly\) this\.buildHelpState\.expanded = false;/,
        'and a machine with no keyboard opens the canvas with it already away');
});

// --- The lasso, the selection and the clip -------------------------------------------

test('a drag with the lasso draws a shape, and only letting go of it makes the selection', () => {
    const press = methodBody(mainSource, 'lassoPress');
    assert.match(press, /const ground = this\.pickCanvasPoint\(e\.clientX, e\.clientY\);/);
    assert.match(press, /if \(ground == null\) return;\s*this\.renderer\.domElement\.setPointerCapture\(e\.pointerId\);/,
        'a drag begun over the sky begins nothing, and one begun on the ground keeps the pointer');

    const drag = methodBody(mainSource, 'dragLasso');
    assert.match(drag, /if \(Math\.hypot\(screen\.x - drawing\.last\.x, screen\.y - drawing\.last\.y\) < LASSO_SAMPLE_PIXELS\) return;/,
        'a free shape gathers a point every few pixels it travels');
    assert.match(drag, /drawing\.points = \[drawing\.points\[0\], ground\];/, 'a box spans from the press to the pointer');

    const release = methodBody(mainSource, 'onCanvasRelease');
    assert.match(release, /if \(e\.type === 'pointerup' && drawn\.travelled\) this\.finishLasso\(drawn\);/,
        'cancelled or taken away, a drag makes no selection - and nor does one that never travelled past a click');

    // Found in Chromium: with the camera far off, a three-pixel slip spans
    // more ground than the least region measures, so a box was selected by
    // it. A drag keeps the rule every press keeps, in screen pixels.
    assert.match(drag, /if \(!drawing\.travelled\) \{\s*if \(!travelledPast\(drawing\.start, screen, drawing\.type\)\) return;\s*drawing\.travelled = true;\s*\}/,
        'a drag gathers nothing until it has travelled further than a click may');
    assert.ok(drag.indexOf('travelledPast(') < drag.indexOf('this.pickCanvasPoint('), 'before the ground is even read');

    const finish = methodBody(mainSource, 'finishLasso');
    assert.match(finish, /const footprint = shapeFootprint\(shape, points, this\.shapeValues\(mode\), \{ square \}\);\s*if \(footprint && mode === LASSO_PALETTE_TOOL\) drawIntoSelection\(this\.builder, footprint, op, \{ tool, size: this\.terrain\.size \}\);/,
        'drawn into the selection by the op its press latched');
    assert.match(finish, /else if \(footprint && isExtrudeTool\(mode\)\) drawExtrudeShape\(this\.builder, footprint, op, \{ size: this\.terrain\.size \}\);/,
        'or with Extrude, into the region it will lift');
});

test('a click-per-vertex tool places a point a click, and closes on the first or the last again', () => {
    const press = methodBody(mainSource, 'lassoPress');
    assert.match(press, /const shape = clickVertex\(drawing, ground, screen\);\s*if \(shape\.closed\) \{\s*this\.cancelLasso\(\);\s*this\.lassoClosed = [^;]+;\s*this\.finishLasso\(\{ mode, tool: tool\.id, shape: tool\.shape, points: shape\.points, op: drawing\?\.op \?\? op, square: false \}\);/);
    assert.match(press, /const drawing = this\.lassoDrawing\?\.tool === tool\.id \? this\.lassoDrawing : null;/,
        'a shape half drawn with another tool is not carried on with this one');
});

test('a shape half drawn is let go by Escape, a tool change, a question and leaving', () => {
    assert.match(methodBody(mainSource, 'onBuilderKey'),
        /this\.cancelLasso\(\);\s*this\.cancelStroke\(\);\s*this\.endMarquee\(\);\s*return;/);
    assert.match(methodBody(mainSource, 'onPaletteClick'), /if \(buildModeTool\(this\.builder\) !== this\.lassoDrawing\?\.mode\) this\.cancelLasso\(\);/,
        'a shape half drawn with the lasso or with Extrude, by a tool other than the one it was begun with');
    assert.match(methodBody(mainSource, 'confirmOpened'), /this\.cancelLasso\(\);/);
    assert.match(methodBody(mainSource, 'leaveBuilder'), /this\.cancelLasso\(\);/);
    assert.match(methodBody(mainSource, 'onDockShape'), /if \(!chooseLassoTool\(this\.builder, id\)\) return;\s*this\.cancelLasso\(\);/);
});

test('the selection is drawn dashed on the ground whatever tool is live, and the shape being drawn solid', () => {
    const draw = methodBody(mainSource, 'drawBuildOverlay');
    assert.match(draw, /const edge = contoured\(selection\)\s*\? this\.screenRuns\(this\.selectionEdges\(selection\), width, height\)\s*: this\.screenRegion\(footprintLoop\(selection\), true, width, height\);\s*strokePaths\(ctx, edge, extruding \? EXTRUDE_REGION : SELECTION_OUTLINE\);/,
        'a shape\'s own outline, or a combined selection\'s traced edge - solid red in Extrude, where it is what is lifted');
    assert.match(draw, /if \(drawing\) strokePaths\(ctx, this\.screenRegion\(drawing\.points, drawing\.closed, width, height\), DRAWING_OUTLINE\);/);
    assert.ok(draw.indexOf('SELECTION_OUTLINE') < draw.indexOf('HOVER_OUTLINE'), 'under the outlines and the gumball');

    const region = methodBody(mainSource, 'screenRegion');
    assert.match(region, /canvasPieces\(subdividePath\(points, PATH_STEP, closed\), this\.terrain\.size\)/,
        'stood on the ground every few metres, and carried across the seams');
    assert.match(region, /return this\.screenRuns\(/);
    assert.match(methodBody(mainSource, 'screenRuns'), /this\.terrain\.getTerrainHeightAt\(x, z\)/);
});

test('the lasso\'s panel picks its tool, keeps its fields, and drops the selection', () => {
    assert.match(mainSource, /onShape: +\(id\) => this\.onDockShape\(id\)/);
    assert.match(methodBody(mainSource, 'applyDockValue'), /if \(kind === DOCK_LASSO\) \{\s*setLassoValues\(this\.builder, holder\.config\);/);
    assert.match(methodBody(mainSource, 'onDockAction'), /if \(id === DOCK_DESELECT\.id\) \{\s*if \(deselect\(this\.builder\)\) this\.syncOverlays\(\);\s*return;/);
    assert.match(panelViewSource, /if \(button\.dataset\.shape\) \{\s*this\.handlers\.onShape\?\.\(button\.dataset\.shape\);/);
    assert.match(panelViewSource, /mark\.src = tool\.art;\s*mark\.alt = '';/, 'each tile its icon cut from the art, its name beside it');
});

test('a press with the lasso draws, never orbits, and the cursor says so', () => {
    const press = methodBody(mainSource, 'onCanvasPress');
    assert.match(press, /else if \(e\.button === 0 && \(tool === LASSO_PALETTE_TOOL \|\| extrudeDrawing\(this\.builder\)\s*\|\| sculptGestureLive\(this\.builder\) === SCULPT_REGION_GESTURE\)\) this\.lassoPress\(e\);/,
        'shift and alt included, which are how a shape meets the selection - and a sculpt region tool, which is the third mode that draws a shape');
    assert.match(methodBody(mainSource, 'canvasCursor'), /tool === LASSO_PALETTE_TOOL \|\| isStrokeTool\(tool\) \|\| insertsTemplate\(tool\) \|\| placesStartPoint\(tool\) \|\| insertsCity\(tool\) \|\| extrudeDrawing\(this\.builder\)\) return 'crosshair';/);
});

test('the lasso\'s tiles and its deselect are drawn as the artwork draws them', () => {
    assert.ok(styled(indexHtml, '.dock-action[data-action="deselect"]', /background:\s*#87ceeb;/), 'a pale blue pill');
    assert.ok(styled(indexHtml, '.dock-shape', /background:\s*#061d43;/), 'tiles on the art\'s navy');
    assert.ok(styled(indexHtml, '.dock-shape[aria-pressed="true"]', /box-shadow:\s*0 0 0 3px #90c090;/), 'the chosen one ringed in its green');
    assert.ok(styled(indexHtml, '.dock-shape img', /object-fit:\s*contain;/), 'each icon kept to its own box');
});

/**
 * Found in Chromium: the double click that closes a click-per-vertex shape is
 * two presses, and the second, landing after the shape was closed, began the
 * next one. It is swallowed as the rest of the same double click.
 */
test('the second press of the double click that closed a shape starts nothing', () => {
    const press = methodBody(mainSource, 'lassoPress');
    assert.ok(press.indexOf('const closed = this.lassoClosed;') < press.indexOf('clickVertex('), 'asked before a point is placed');
    assert.match(press, /closed && performance\.now\(\) - closed\.time < DOUBLE_CLICK_MS\s*&& Math\.hypot\(screen\.x - closed\.x, screen\.y - closed\.y\) <= CLOSE_PIXELS\) return;/);
    assert.match(press, /this\.lassoClosed = \{ \.\.\.screen, time: performance\.now\(\) \};/, 'remembered as the shape closes');
    assert.match(mainSource, /const DOUBLE_CLICK_MS = \d+;/);
});

// --- Shapes against a selection ----------------------------------------------------

test('how a shape meets the selection is read once, at its press, and a shape of clicks keeps its first', () => {
    const press = methodBody(mainSource, 'lassoPress');
    assert.match(press, /const op = lassoOp\(e, selectionLive\(this\.builder\)\);/);
    assert.ok(press.indexOf('const op = lassoOp(') < press.indexOf('tool.gesture === LASSO_CLICKS'), 'before either gesture is begun');
    assert.match(press, /op, shiftUp: !e\.shiftKey, square: false/, 'a drag carries it, and whether shift was down at the press');
    assert.match(press, /op: drawing\?\.op \?\? op/, 'a shape of clicks keeps the op its first click latched');
});

test('shift pressed again in a drag keeps the shape square, and the shape is drawn as it will come out', () => {
    assert.match(methodBody(mainSource, 'dragLasso'), /Object\.assign\(drawing, squareInDrag\(drawing, e\.shiftKey\)\);/);
    assert.match(methodBody(mainSource, 'lassoDrawingPath'), /shapeFootprint\(drawing\.shape, drawing\.points, this\.shapeValues\(drawing\.mode\), \{ square: drawing\.square \}\)/);
    assert.match(methodBody(mainSource, 'lassoDrawingPath'), /if \(tool\?\.kind === 'path' && points\.length >= 3\) \{\s*return \{ points: flattenPath\(\{ kind: 'path', points, closed: false \}\), closed: false \};/,
        'a curve drawn as the curve it will be, left open until it is closed');
});

test('a combined selection is traced once and kept, not traced every frame', () => {
    const edges = methodBody(mainSource, 'selectionEdges');
    assert.match(edges, /if \(this\.selectionTrace\?\.key !== key\) this\.selectionTrace = \{ key, runs: regionEdges\(selection, this\.terrain\.size\) \};/);
    assert.match(edges, /const key = `\$\{this\.terrain\.size\}:\$\{JSON\.stringify\(selection\)\}`;/);
});

test('alt is the builder\'s on a canvas, pressed and let go, so the window\'s menu never takes the focus from it', () => {
    assert.match(mainSource, /const CANVAS_SWALLOWED_KEYS = \['AltLeft', 'AltRight'\];/);
    const key = methodBody(mainSource, 'onBuilderKey');
    // Ahead of everything the builder reads but the hold that reaches Select,
    // which has to come first because `AltLeft` is one of the swallowed keys
    // and this branch returns: a pilot who moved the hold onto `ALT` would
    // otherwise have a key that did nothing at all.
    assert.match(key, /^\{\s*\/\/[^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*if \(this\.pressHoldsSelect\(e\)\) return;\s*this\.letSelectGo\(\);/,
        'the hold read first, and every other key ending it');
    assert.match(key, /this\.letSelectGo\(\);\s*\n\s*\/\/[^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*if \(buildModeDrawing\(this\.builder\) && CANVAS_SWALLOWED_KEYS\.includes\(e\.code\)\) \{\s*e\.preventDefault\(\);\s*return;/,
        'and the swallow next, ahead of everything else the builder reads');
    assert.match(mainSource, /this\.buildKeys\.delete\(e\.code\);\s*\/\/[^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*if \(isSelectHoldKey\(e\.code, builderSelectHold\(this\.builderSettings\)\.key\)\) this\.letSelectGo\(\);\s*if \(buildModeDrawing\(this\.builder\) && CANVAS_SWALLOWED_KEYS\.includes\(e\.code\)\) e\.preventDefault\(\);/,
        'and on the way back up, where some browsers act on it - and where the hold is let go of');
});

// --- The cover tool ----------------------------------------------------------------

test('a cover stroke begins at the ground under the press, owns the pointer, and reads the scale there', () => {
    const press = methodBody(mainSource, 'strokePress');
    assert.match(press, /const ground = this\.pickCanvasPoint\(e\.clientX, e\.clientY\);\s*if \(ground == null\) return;/,
        'a press over the sky begins nothing');
    assert.match(press, /surface\.setPointerCapture\(e\.pointerId\);/, 'so a stroke over the palette stays the stroke');
    assert.match(press, /const scale = unitsPerPixel\(distance, this\.camera\.fov, surface\.clientHeight\);/,
        'what a pixel spans where it was pressed, which the stamp is laid at');
    assert.match(press, /\n\s*scale,/, 'written onto the stroke as the figure it was read as');
});

test('a stroke gathers the ground at its own tool\'s step, each sample stood on the ground as it is taken', () => {
    // The step is the tool's rather than one figure for every stroke: a sculpt
    // brush's `SPACING` in pixels at the press's scale, and the flat pixel step
    // for the tools with no spacing row. `main.js` declares neither figure.
    assert.doesNotMatch(mainSource, /const STROKE_SAMPLE_PIXELS/, 'the figure is `build-tools.js`\'s, beside the stamp');
    assert.match(methodBody(mainSource, 'strokePress'),
        /const tool = buildModeTool\(this\.builder\);\s*this\.strokeDrawing = \{\s*tool,/,
        'the live tool read once');
    assert.match(methodBody(mainSource, 'strokePress'),
        /step: strokeStep\(buildTool\(tool\), strokeValues\(this\.builder\) \?\? \{\}, scale\)/,
        'and the step read once at the press, as the scale is');
    const drag = methodBody(mainSource, 'dragStroke');
    assert.match(drag, /if \(!gathersStroke\(drawing\.last, screen, drawing\.step\)\) return;/,
        'the rule read from `build-tools.js`, where a Node test can reach it');
    assert.doesNotMatch(drag, /Math\.hypot/, 'and not measured a second time here');
    assert.match(drag, /const ground = this\.pickCanvasPoint\(screen\.x, screen\.y\);\s*if \(ground == null\) return;\s*drawing\.points\.push\(\[ground\.x, ground\.z\]\);/);
    assert.match(methodBody(mainSource, 'onCanvasDrag'),
        /if \(this\.strokeDrawing && e\.pointerId === this\.strokeDrawing\.pointer\) \{\s*this\.dragStroke\(e\);\s*return;/);
});

test('a stroke let go of is laid with the brush at the press\'s scale; cancelled or taken away, it is not', () => {
    assert.match(methodBody(mainSource, 'onCanvasRelease'),
        /if \(this\.strokeDrawing && e\.pointerId === this\.strokeDrawing\.pointer\) \{[^}]*const drawn = this\.strokeDrawing;\s*this\.cancelStroke\(\);\s*if \(e\.type === 'pointerup'\) this\.finishStroke\(drawn, \{ x: e\.clientX, y: e\.clientY \}\);/,
        'with where the pointer was let go, which the drag\'s step skipped over');
    const finish = methodBody(mainSource, 'finishStroke');
    assert.match(finish, /if \(drawn\.tool !== buildModeTool\(this\.builder\)\) return;/, 'a stroke of a tool no longer live lays nothing');
    assert.match(finish,
        /if \(released && gathersRelease\(drawn\.last, released\)\) \{\s*const end = this\.pickCanvasPoint\(released\.x, released\.y\);\s*if \(end != null\) drawn\.points\.push\(\[end\.x, end\.z\]\);\s*\}/,
        'the release gathered here, for every stroke tool at once, and over the sky not at all');
    assert.match(finish, /const stamp = strokeStamp\(buildTool\(drawn\.tool\), strokeValues\(this\.builder\), drawn\.scale\);/,
        'the stamp of the tool that drew it, the cover tool\'s or the paint brush\'s');
    assert.match(finish, /if \(!layStroke\(this\.builder, drawn\.points, stamp, \{\s*size: this\.terrain\.size, alt: drawn\.alt, ctrl: drawn\.ctrl, shift: drawn\.shift,\s*pointer: \{ type: drawn\.type, pressure: drawn\.pressure \}\s*\}\)\) return;\s*this\.redrawCanvas\(\);/,
        'with every key the press read and what the pointer reported, and the ground drawn again only for a stroke that was laid');
});

test('a stroke half laid is let go by Escape, a question, a tool change and leaving', () => {
    assert.match(methodBody(mainSource, 'onPaletteClick'), /if \(buildModeTool\(this\.builder\) !== this\.strokeDrawing\?\.tool\) this\.cancelStroke\(\);/);
    assert.match(methodBody(mainSource, 'leaveBuilder'), /this\.cancelStroke\(\);/);
    assert.match(methodBody(mainSource, 'cancelStroke'), /if \(surface\.hasPointerCapture\?\.\(drawing\.pointer\)\) surface\.releasePointerCapture\(drawing\.pointer\);/);
});

// --- The sculpt group on the page ----------------------------------------------------

test('a group\'s tile carries the corner that opens its flyout, and answers a long press the same way', () => {
    const draw = methodBody(mainSource, 'drawPalette');
    assert.match(draw, /if \(tool\.id === SCULPT_TOOL\) \{/, 'the one tile that is a group');
    assert.match(draw, /tile\.dataset\.group = tool\.id;/, 'marked as one, which is what the sheet positions the corner against');
    assert.match(draw, /corner\.className = 'tool-flyout';/);
    assert.match(draw, /corner\.append\(markImage\(TOOL_FLYOUT_MARK\)\);/);
    assert.match(draw, /tile\.addEventListener\('pointerdown', \(event\) => this\.holdPaletteGroup\(event, tool\.id\)\);/);
    assert.match(draw, /for \(const name of \['pointerup', 'pointercancel', 'pointerleave'\]\) \{\s*tile\.addEventListener\(name, \(\) => this\.letPaletteGroupGo\(\)\);/);

    // The corner is a span inside the tile's button, so the press is told
    // apart by where it landed rather than by a button inside a button - and
    // the hold is asked about ahead of that, for the whole tile. Asked only in
    // the else, a press held on the wedge opened the flyout and the click
    // behind it toggled the same flyout shut again.
    assert.match(draw, /if \(!this\.tileHeldOpen\(tool\.id\)\) \{\s*if \(event\.target\.closest\('\[data-flyout\]'\)\) this\.onPaletteFlyout\(tool\.id\);\s*else this\.onPaletteClick\(tool\.id\);\s*\}/);
    assert.doesNotMatch(indexHtml, /<button[^>]*class="tool-flyout"/, 'and the sheet draws it as a span');

    // Asked of the tile that was held, and cleared by the asking: a hold that
    // answered for every later press left the whole palette unpressable.
    const read = methodBody(mainSource, 'tileHeldOpen');
    assert.match(read, /this\.paletteHeld\?\.opened === true && this\.paletteHeld\.id === id/);
    assert.match(read, /this\.paletteHeld = null;\s*return held;/);

    const hold = methodBody(mainSource, 'holdPaletteGroup');
    assert.match(hold, /if \(event\.button != null && event\.button !== 0\) return;/, 'a right press opens nothing');
    assert.match(hold, /timer: setTimeout\(\(\) => \{/);
    assert.match(hold, /if \(toggleSculptFlyout\(this\.builder, true\)\) this\.syncOverlays\(\);/);
    assert.match(hold, /\}, FLYOUT_HOLD_MS\)/, 'held for the group\'s own hold rather than a figure written here');
    assert.match(methodBody(mainSource, 'letPaletteGroupGo'), /clearTimeout\(this\.paletteHeld\.timer\)/);
});

test('the flyout is drawn outside the scrolling column and placed beside the tile', () => {
    assert.match(indexHtml, /<div id="build-flyout" role="menu" aria-orientation="horizontal" aria-label="Sculpt tools"><\/div>/);
    const rules = styleRules(indexHtml);
    const flyout = rules.find(rule => !rule.nested && rule.selectors.includes('#build-flyout'));
    assert.ok(flyout, 'the sheet should lay the flyout out');
    assert.match(flyout.body, /position:\s*fixed/, 'fixed, so the palette\'s own scroll cannot clip it');
    assert.match(flyout.body, /display:\s*none/);
    assert.ok(rules.some(rule => rule.selectors.includes('#build-palette button[data-group]') && /position:\s*relative/.test(rule.body)),
        'and a group tile is the box its corner is placed against');
    // The sheet lights the item a menu says is chosen rather than a toggle
    // button's pressed state, which is what the tiles were until 12.30.2026.
    assert.ok(rules.some(rule => rule.selectors.includes('#build-flyout button[aria-checked="true"]')
        && /box-shadow/.test(rule.body)), 'the chosen item is lit by its checked state');
    assert.ok(!rules.some(rule => rule.selectors.some(selector => selector.includes('#build-flyout button[aria-pressed'))),
        'and nothing in the sheet still draws them as pressed toggles');

    const sync = methodBody(mainSource, 'syncFlyout');
    assert.match(sync, /sculptFlyoutOpen\(this\.builder\)\s*&& !paletteFolded\(this\.paletteState\)/,
        'away with the tools folded, since the tile it opens at is not there');
    assert.match(sync, /flyout\.style\.display = open \? 'flex' : 'none';/);
    assert.match(sync, /const live = tile\.dataset\.sculptTool === chosen;/, 'the chosen tool lit');
    assert.match(sync, /const tile = this\.overlays\.palette\.querySelector\(`\[data-group="\$\{SCULPT_TOOL\}"\]`\);/,
        'placed from the tile\'s own box, so it opens at the tile however far the column has scrolled');
    assert.match(sync, /Math\.max\(Math\.min\(box\.right \+ 8, window\.innerWidth - width - 4\), 4\)/, 'and held on the screen');
    assert.match(methodBody(mainSource, 'syncOverlays'), /this\.syncFlyout\(canvas\);/);
});

/**
 * The half of "held on the screen" the clamp above cannot do. One 48px tile per
 * tool came to 852px at fifteen tools, and a clamp can only choose where a row
 * that wide starts: at 320 x 560 ten of the fifteen stood off the right of the
 * window, with `scrollWidth` at 320 and the menu's own `overflow-x` visible, so
 * nothing scrolled them into reach either. The sheet wraps the row instead.
 */
test('a row of tools wider than the glass wraps onto as many lines as it needs', () => {
    const rules = styleRules(indexHtml);
    const flyout = rules.find(rule => !rule.nested && rule.selectors.includes('#build-flyout'));
    assert.match(flyout.body, /flex-wrap:\s*wrap/, 'the row wraps rather than running off the window');
    // The window less the 4px margin `syncFlyout` clamps either side, so the
    // wrap and the clamp agree about how much glass the menu may have.
    assert.match(flyout.body, /max-width:\s*calc\(100vw - 8px\)/,
        'held to the same glass the clamp holds it to, so a wrapped menu still lands inside the window');
    assert.doesNotMatch(flyout.body, /overflow-x/,
        'and not scrolled: a horizontal scroller inside a canvas fights the canvas\'s own drag, '
        + 'and nothing on the row would say there is more of it');

    // The height is read after the display, which the shut branch's own `return`
    // guarantees - nothing hidden has a box to measure - and the top clamp is
    // what keeps the taller menu on the glass.
    const sync = methodBody(mainSource, 'syncFlyout');
    assert.match(sync, /const width = flyout\.offsetWidth, height = flyout\.offsetHeight;/);
    assert.match(sync, /Math\.max\(Math\.min\(box\.top, window\.innerHeight - height - 4\), 4\)/,
        'so a menu three lines deep is held on the glass by its top the way the row is by its left');

    // The orientation is not one of the things the wrap moves. Until 12.31.2026
    // `syncFlyout` took `aria-orientation` off a wrapped menu, and a removal
    // states nothing only where the role has no default: `menu` defaults to
    // `vertical`, so the tree reported a column for a grid five across and three
    // down. The walk is one linear order at every width, which `horizontal` is
    // true of and `vertical` is not, so the markup's value stands and nothing
    // here writes it.
    assert.doesNotMatch(sync, /aria-orientation/,
        'the width the sheet wrapped for says nothing about which keys walk the menu');

    // The walk is unchanged: all four arrows step one item in `BUILT_SCULPT_TOOLS`
    // order, which is the honest answer for a menu whose item order has no rows
    // in it. Read as the hand-off to the pure step rather than as the absence of
    // the word "row": case-insensitively that is inside `arrow`, `narrow`,
    // `throw`, `grow` and `browser`, so the reading here until 12.31.2026 held
    // only while no word in the method's body happened to carry one, and a
    // comment naming an arrow key would have turned a green suite red with
    // nothing about the code changed. Which item a key reaches is
    // `flyoutMenuStep`'s, in `js/sculpt.js`, where it is read in Node.
    const key = methodBody(mainSource, 'flyoutMenuKey');
    assert.match(key, /const to = flyoutMenuStep\(e\.code, at, tiles\.length\);/,
        'the key is handed to the pure step, which is told how many items there are and nothing else');
    assert.doesNotMatch(key, /offsetTop|offsetLeft|getBoundingClientRect|clientWidth/,
        'and reads no geometry of its own, so the lines the sheet drew cannot reach the walk');
});

/**
 * The same problem turned through ninety degrees, which the wrap created. Three
 * lines of five are 180 tall and the top clamp pins the menu at 4, so 184 is the
 * height below which the last line hangs off the bottom of the glass: at 320 x
 * 170 `dunes`, `hills`, `plateau`, `coastline` and `copy` stood below it and a
 * press reached ten of the fifteen, with `overflow-y` visible and nothing to
 * scroll them into reach. The clamp cannot answer it - it holds the top on the
 * glass and the overflow is below the foot.
 */
test('a menu taller than the glass scrolls rather than hanging its last line below it', () => {
    const rules = styleRules(indexHtml);
    const flyout = rules.find(rule => !rule.nested && rule.selectors.includes('#build-flyout'));
    // The same window less the same margin the `max-width` is held to, so the
    // sheet and the clamp agree on both axes rather than only on the one.
    assert.match(flyout.body, /max-height:\s*calc\(100vh - 8px\)/,
        'held to the glass by its height the way it is by its width');
    assert.match(flyout.body, /overflow-y:\s*auto/,
        'and what is over that height is scrolled, there being nowhere else for it to go');
});

/**
 * What 1.74.1's wrap did not survive: the width *changing*. Opened fresh at any
 * width it drew every tile on the glass; a phone turned from 320 x 560 to 560 x
 * 320 with the menu open put six of the fifteen back off it. Two causes, both a
 * matter of order, and neither of them in the wrap itself.
 *
 * **1. No resize re-read the overlays.** The listener moved the camera and the
 * renderer, so `syncFlyout` - the method the wrap is answered for in - never ran
 * when the thing it answers for happened. The menu kept the `top` of 232 written
 * in portrait and ran 232 to 356 in a 320 tall window; the clamp would have put
 * it at 192 and fitted the whole menu had it been reached.
 *
 * **2. The width measured was the one the last layout caused.** The menu is
 * fixed with a `left` and no `right`, so it shrink-to-fits to
 * `innerWidth - left`, and the width was read with the previous layout's `left`
 * still on the element: 146 wide and eight lines of two at 320 after a 1280,
 * against 312 and three lines of five on a page first opened at 320. It did not
 * settle either, each pass measuring the width the pass before it caused.
 *
 * Both are read as the order of two lines, since the order is the whole bug.
 */
test('a window whose size changed places the overlays again, and measures the menu without its old left', () => {
    assert.match(mainSource, /window\.addEventListener\('resize', \(\) => \{\s*this\.camera\.aspect = window\.innerWidth \/ window\.innerHeight;\s*this\.camera\.updateProjectionMatrix\(\);\s*this\.renderer\.setSize\(window\.innerWidth, window\.innerHeight\);\s*this\.syncOverlays\(\);\s*\}\);/,
        'a resize places the overlays again, after the camera and the renderer it already moved');

    const sync = methodBody(mainSource, 'syncFlyout');
    const cleared  = sync.indexOf('flyout.style.left = \'\';');
    const measured = sync.indexOf('const width = flyout.offsetWidth');
    const written  = sync.indexOf('flyout.style.left = `${Math.max(');
    assert.ok(cleared >= 0, 'the `left` standing from the last layout is cleared');
    assert.ok(measured > cleared,
        'before the width is read, so the measurement is the sheet\'s answer for this window and not for the last one');
    assert.ok(written > measured, 'and the `left` is written back from the width that was read');
});

test('the group\'s tile shows the tool chosen under it, and a card or a flyout tile chooses one', () => {
    const sync = methodBody(mainSource, 'syncOverlays');
    assert.match(sync, /if \(tile\.dataset\.group === SCULPT_TOOL\) \{/);
    assert.match(sync, /const art = sculptTileMark\(chosen\);/);

    // The group's name is built from the same line every other tile's is, so
    // the key is in it: named here on its own, the group was the one tile that
    // never said the key it is on, and a key moved on the builder's settings
    // could not be read anywhere on the palette.
    assert.match(sync, /const named = `\$\{this\.toolTileName\(SCULPT_TOOL\)\}: \$\{sculptToolName\(chosen\)\}`;/);
    assert.match(sync, /tile\.title = `\$\{named\} - \$\{buildTool\(SCULPT_TOOL\)\.hint\}`;/,
        'and the tile\'s own hint after it, as every other tile carries');
    assert.match(methodBody(mainSource, 'toolTileName'),
        /return key == null \? toolName\(id\) : `\$\{toolName\(id\)\} \(\$\{keyLabel\(key\)\}\)`;/);
    assert.match(methodBody(mainSource, 'drawPalette'), /const named = this\.toolTileName\(tool\.id, keyed\);/,
        'the one line both are named from');

    // `Show the tools in this group` is the corner wedge's rather than the
    // tile's, the wedge being the only part of the tile that does something
    // other than choose the tool.
    assert.match(methodBody(mainSource, 'drawPalette'), /corner\.title = TOOL_FLYOUT_NAME;/);

    const flyout = methodBody(mainSource, 'onFlyoutClick');
    assert.match(flyout, /if \(!chooseSculptTool\(this\.builder, id\)\) return;/);
    assert.match(flyout, /if \(buildModeTool\(this\.builder\) !== SCULPT_TOOL\) this\.onPaletteClick\(SCULPT_TOOL\);/,
        'choosing a tool from the flyout makes the group live, so a brush reached is a brush in hand');

    // The dock's cards make the same choice, and the groups fold one at a time.
    assert.match(methodBody(mainSource, 'onDockShape'),
        /if \(this\.dockShown\?\.kind === DOCK_SCULPT\) \{\s*\/\/[^\n]*\n(\s*\/\/[^\n]*\n)*\s*if \(!chooseSculptTool\(this\.builder, id\)\) return;/);
    assert.match(methodBody(mainSource, 'onDockFold'),
        /if \(section\.kind === DOCK_SCULPT && section\.group != null\) \{\s*if \(openSculptSection\(this\.builder, section\.group\)\) this\.syncDock\(\);/);

    // And every tile press shuts it, as Escape does.
    assert.match(methodBody(mainSource, 'onPaletteClick'), /closeSculptFlyout\(this\.builder\);/);
});

test('the group says it has a popup, and says whether the popup is open', () => {
    // The wedge is a `span` with no role, so nothing it carries is announced:
    // `Show the tools in this group` is a pointer's hint and the tile's own
    // description is the tool's hint, which left the group affordance in no
    // surface assistive technology reads. The tile carries it instead.
    const draw = methodBody(mainSource, 'drawPalette');
    assert.match(draw, /tile\.setAttribute\('aria-haspopup', 'menu'\);/,
        'the tile a screen reader lands on is what says a group opens from it');
    assert.doesNotMatch(draw, /corner\.setAttribute\('role'/, 'and the wedge takes no role of its own');
    // The tab stop itself, which a role does not make and `tabindex` does.
    // The comment beside the popup says the group can be heard without one,
    // so what the wedge must not take is pinned rather than left to the role:
    // read out of the page's accessibility tree, the wedge reaches a `generic`
    // node that is unnamed and unfocusable, and the palette's tab order holds
    // the tiles and nothing else.
    assert.doesNotMatch(draw, /corner\.(setAttribute\('tabindex'|tabIndex\s*=)/,
        'and no tab stop, or the wedge becomes a second stop with nothing to announce');
    assert.doesNotMatch(draw, /corner\.setAttribute\('aria-label'/,
        'and no name, since the tile is what says the group opens from it');

    // Kept beside the `aria-pressed` every tile carries, on the two terms the
    // flyout is drawn on - so a flyout left open and the tools then folded away
    // reads as shut, which is what the screen shows.
    const sync = methodBody(mainSource, 'syncOverlays');
    assert.match(sync, /tile\.setAttribute\('aria-expanded', String\(sculptFlyoutOpen\(this\.builder\) && !folded\)\);/);
    assert.match(methodBody(mainSource, 'syncFlyout'),
        /sculptFlyoutOpen\(this\.builder\)\s*&& !paletteFolded\(this\.paletteState\)/,
        'the same two terms, so the announcement and the drawing cannot disagree');
});

/**
 * The other half of what the tile promises. `aria-haspopup="menu"` has been on
 * the tile since 12.15.2026 while the flyout was a `role="group"` of
 * `aria-pressed` toggle buttons, so a reader told a menu opens from the tile
 * found a group of toggles on the other side of the press. A menu owes four
 * things beyond the role, and they are the four read here: items that say which
 * one is chosen, one tab stop between them, the arrows and `Home`/`End` to walk
 * it, and `Escape` to shut it back to the tile with the focus.
 */
test('the flyout is the menu its tile says it is: radio items, one tab stop, and the arrows walking it', () => {
    const draw = methodBody(mainSource, 'drawFlyout');
    assert.match(draw, /tile\.setAttribute\('role', 'menuitemradio'\);/,
        'each tool is an item of the menu rather than a toggle button');
    assert.match(draw, /tile\.tabIndex = -1;/, 'out of the tab order until the menu gives one item the stop');
    assert.doesNotMatch(draw, /addEventListener\('keydown'/,
        'and the menu\'s keys are not read here: `setupKeys` captures every key a menu works with on the window '
        + 'and stops it on the way down, so a listener on the flyout never saw an arrow');
    assert.doesNotMatch(draw, /aria-pressed/, 'and nothing in the drawing still says pressed');

    // The pointer gives the focus up before the flyout shuts, so the return
    // below leaves no ring on the palette's tile for a mouse.
    assert.match(draw, /if \(event\.detail > 0\) tile\.blur\(\);(?:\s*\/\/[^\n]*)*\s*if \(this\.flyoutPressOnWedge\(event\)\)/,
        'blurred before the choice, so the shutting finds nothing of the menu\'s focused');

    const sync = methodBody(mainSource, 'syncFlyout');
    assert.match(sync, /tile\.setAttribute\('aria-checked', String\(live\)\);/, 'the chosen item says it is checked');
    assert.doesNotMatch(sync, /aria-pressed/);
    assert.match(sync, /tile\.tabIndex = live \? 0 : -1;/, 'and the stop opens on it');
    assert.match(sync, /if \(!was\) this\.focusFlyoutTile\(flyout\.querySelector\('\[aria-checked="true"\]'\) \?\? flyout\.firstElementChild\);/,
        'the focus moves into the menu when it opens, onto the tool in hand');
    assert.match(sync, /if \(was && flyout\.contains\(document\.activeElement\)\) \{\s*this\.overlays\.palette\.querySelector\(`\[data-group="\$\{SCULPT_TOOL\}"\]`\)\?\.focus\(\);/,
        'and back to the tile when it shuts, where the focus was still inside it');

    // The walk is `flyoutMenuStep`'s, which Node reads; the focus, the roving
    // stop and the choosing are the page's - read where the builder reads every
    // other key, ahead of what the canvas does with an arrow.
    const key = methodBody(mainSource, 'flyoutMenuKey');
    assert.match(key, /if \(!sculptFlyoutOpen\(this\.builder\) \|\| paletteFolded\(this\.paletteState\)\) return false;/,
        'the two terms the flyout is drawn on, so a menu that is not on screen answers no keys');
    assert.match(key, /if \(at < 0\) return false;/, 'and only while the focus is inside it');
    assert.match(key, /if \(MENU_SELECT_KEYS\.includes\(e\.code\)\) \{\s*e\.preventDefault\(\);(?:\s*\/\/[^\n]*)*\s*if \(!e\.repeat\) this\.onFlyoutClick\(tiles\[at\]\.dataset\.sculptTool\);\s*return true;/,
        'Enter and Space choose the item under the focus, through the same call a press on it makes - '
        + 'on the press alone, and answered either way so a held key never falls through');
    // A repeat turned away at the door does not stop: `ArrowRight` is `KeyD`'s
    // equal on the canvas and `Home` puts the hold back, both read further down
    // `onBuilderKey`, so a held arrow slid the view behind an open menu.
    assert.doesNotMatch(key, /e\.repeat\) return false;/,
        'a repeat is answered rather than handed to the camera behind the menu');
    assert.match(key, /if \(e\.ctrlKey \|\| e\.altKey \|\| e\.metaKey\) return false;/,
        'only a modifier takes a key away from the menu, a modified key being the browser\'s');
    assert.match(key, /const to = flyoutMenuStep\(e\.code, at, tiles\.length\);/);
    assert.match(key, /if \(to == null\) return false;\s*e\.preventDefault\(\);\s*this\.focusFlyoutTile\(tiles\[to\]\);\s*return true;/,
        'and a key it walks on is answered here rather than reaching the camera behind it');
    assert.doesNotMatch(key, /isCanvasLeaveKey/,
        'Escape is not the menu\'s own: it shuts the flyout through the branch every other Escape goes through');
    assert.match(methodBody(mainSource, 'onBuilderKey'),
        /if \(buildModeDrawing\(this\.builder\) && this\.flyoutMenuKey\(e\)\) return;/,
        'read ahead of everything the canvas does with an arrow, as a menu over a flight is');
    assert.match(methodBody(mainSource, 'focusFlyoutTile'),
        /for \(const each of this\.overlays\.flyout\.children\) each\.tabIndex = each === tile \? 0 : -1;\s*tile\?\.focus\(\);/,
        'and the stop follows the focus, so a reader who tabs away comes back where they left off');
});

test('the brush draws its two rings on the ground, and the brackets step it', () => {
    const overlay = methodBody(mainSource, 'drawBuildOverlay');
    assert.match(overlay, /if \(isSculptTool\(live\) && sculptGestureLive\(this\.builder\) !== SCULPT_REGION_GESTURE\) \{\s*const ground = this\.pickCanvasPoint\(pointer\.x, pointer\.y\);\s*for \(const loop of brushRingLoops\(ground, sculptRings\(brush\.radius\)\)\) \{/,
        'on the ground under the pointer rather than as a stamp on the glass, and never for a region tool, which has no radius row to read');
    assert.match(overlay, /strokePaths\(ctx, this\.screenRegion\(loop, true, width, height\), DRAWING_OUTLINE\);/);

    const step = methodBody(mainSource, 'pressStepsBrush');
    assert.match(step, /const step = brushKeyStep\(e\.code, e, sculptGestureLive\(this\.builder\) \?\? 'brush'\);/,
        'the gesture is what the bare brackets point at: a brush\'s radius, or a region\'s band');
    assert.match(step, /if \(step == null \|\| !sculptBrushLive\(this\.builder\)\) return false;/);
    assert.match(step, /const stepped = stepSculptBrush\(strokeValues\(this\.builder\), step\.name, step\.step, buildSculptTool\(this\.builder\)\);/,
        'and the range it is held to is the live tool\'s, not the brush\'s');
    assert.match(step, /if \(stepped == null\) return true;/, 'a brush at the end of its range has still answered the key');
    assert.match(step, /if \(setStrokeValues\(this\.builder, stepped\)\) this\.redrawCanvas\(\);/);

    // Read before a tool's own key, so a bracket is never a tile.
    const keys = methodBody(mainSource, 'onBuilderKey');
    assert.ok(keys.indexOf('this.pressStepsBrush(e)') < keys.indexOf('this.pressChoosesTool(e)'));
});

test('the cover tool\'s panel has a holder of its own, kept while the tool is live', () => {
    assert.match(methodBody(mainSource, 'syncDock'),
        /holder: isStrokeTool\(buildModeTool\(this\.builder\)\) \? this\.currentStrokeHolder\(\) : this\.currentDraftHolder\(\),/);
    const holder = methodBody(mainSource, 'currentStrokeHolder');
    assert.match(holder, /if \(this\.strokeHolder\?\.tool !== tool\) this\.strokeHolder = \{ tool, \.\.\.strokeHolderFor\(this\.builder, tool\) \};/);
    assert.match(methodBody(mainSource, 'showCanvas'), /this\.strokeHolder = null;/, 'and made again for a new canvas');
});

test('a row of the cover tool\'s panel is kept, and the ground drawn again only when the batch in hand changed', () => {
    const apply = methodBody(mainSource, 'applyDockValue');
    assert.match(apply, /if \(kind === DOCK_COVER \|\| kind === DOCK_PAINT \|\| kind === DOCK_ERASE \|\| kind === DOCK_SCULPT\) \{\s*if \(setStrokeValues\(this\.builder, holder\.config\)\) \{\s*this\.redrawCanvas\(\);\s*this\.syncOverlays\(\);\s*return;\s*\}\s*this\.syncDock\(\);\s*return;\s*\}/);
});

test('a handle that moved only the footprint writes the footprint alone', () => {
    const write = methodBody(mainSource, 'writeGumball');
    assert.match(write, /if \(Object\.keys\(changes\.config \?\? \{\}\)\.length === 0\) \{\s*if \(footprint\) reviseDraft\(this\.builder, \{ footprint \}\);/);
    assert.ok(write.indexOf('Object.keys(changes.config') < write.indexOf('this.currentDraftHolder()'),
        'before the holder could fill the configuration in');
});

test('a stroke is drawn as it goes, as the region it will cover, and the stamp follows a pointer that can hover', () => {
    const draw = methodBody(mainSource, 'drawBuildOverlay');
    assert.match(draw, /const brush = isStrokeTool\(live\) \? strokeValues\(this\.builder\) : null;/);
    assert.match(draw, /const stamp = strokeStamp\(buildTool\(live\), brush, this\.strokeDrawing\.scale\);/,
        'the stamp the stroke will be laid with, in world units at the press\'s scale');
    assert.match(draw, /strokeRibbon\(\{ points: this\.strokeDrawing\.points, stamp \}\)\s*\.flatMap\(loop => this\.screenRegion\(loop, true, width, height\)\);/,
        'worked out on the ground and stood on it, so it is as wide on the screen as the stroke laid will be');
    assert.match(draw, /fillRegion\(ctx, runs, this\.strokeTrailColour\(live, brush, this\.strokeDrawing\)\);/);
    const colour = methodBody(mainSource, 'strokeTrailColour');
    assert.match(colour, /if \(isPaintTool\(tool\)\) return paintTrailColour\(brush\.color, brush\.opacity\);/);
    assert.match(colour, /if \(isEraseTool\(tool\)\) return drawing\.alt \? ERASE_TRAIL\.restore : ERASE_TRAIL\.colour;/,
        'an erase stroke in red, and one that puts back in green');
    assert.match(colour, /return COVER_TRAIL\.colour;/);
    assert.match(draw, /pointer\.type !== 'touch' && !confirmOpen\(this\.builder\) && !eyeDropperArmed\(this\.builder\)\s*&& !cameraHeld\(this\.builder\) && deselectPopup\(this\.builder\) == null && this\.gumballHover == null && this\.gumballDrag == null/,
        'not for a finger, under a question, with the eye dropper armed, the view being panned or the popup open, or over a handle');
    assert.match(draw, /stampOutline\(pointer\.x, pointer\.y, brush\.buildWidth, brush\.buildHeight, brush\.cornerRadius\)/);
    assert.match(draw, /stampOutline\(pointer\.x, pointer\.y, brush\.size, brush\.size, brush\.tip === 'square' \? 0 : brush\.size \/ 2\)/,
        'and the paint brush as its size and its tip');
});

// --- Free Paint --------------------------------------------------------------------

test('Free Paint\'s panel writes the batch in hand as the cover tool\'s does, and DEFAULT puts the brush back', () => {
    const shape = methodBody(mainSource, 'onDockShape');
    assert.match(shape, /if \(this\.dockShown\?\.kind === DOCK_PAINT\) \{\s*if \(id !== DOCK_DEFAULT_BRUSH\.id \|\| !resetBrush\(this\.builder\)\) return;\s*this\.strokeHolder = null;\s*this\.syncOverlays\(\);\s*return;\s*\}/,
        'the holder made again from the brush put back');
});

test('a colour chosen on the dock is written through the row\'s holder and carried as a stepped value is', () => {
    assert.match(mainSource, /onColor: {2}\(entry, rgb\) => this\.onDockColor\(entry, rgb\),/);
    assert.match(mainSource, /onDropper: entry => this\.onDockDropper\(entry\)/, 'the row the dropper was pressed on handed on');
    const color = methodBody(mainSource, 'onDockColor');
    assert.match(color, /const holder = this\.dockHolder\(entry\);\s*if \(!holder\) return;\s*writeRowValue\(holder, entry\.name, entry\.row, rgb\);\s*this\.applyDockValue\(entry\);/);
    assert.match(methodBody(mainSource, 'onDockDropper'), /toggleEyeDropper\(this\.builder, entry\?\.name\);/,
        'so a surface\'s dropper fills the colour of the row it is on');
});

test('a click with a picker armed takes the ground\'s colour or its height, and Escape puts it down first', () => {
    const dropper = methodBody(mainSource, 'dropperAt');
    assert.match(dropper, /const level = levelPickArmed\(this\.builder\);/, 'which of the two pickers is armed');
    assert.match(dropper, /const rgb = point && !level \? this\.terrain\.getGroundColorAt\(point\.x, point\.z\) : null;\s*if \(point == null \|\| \(!level && rgb == null\)\) return;/,
        'over the sky nothing is taken and it stays armed, and a level pick asks the terrain for no colour at all');
    assert.match(dropper, /if \(!\(level \? takeLevelPick\(this\.builder, point\.y\) : takeEyeDropperColor\(this\.builder, rgb\)\)\) return;\s*this\.strokeHolder = null;\s*this\.draftHolder = null;\s*if \(pending\) this\.redrawCanvas\(\);/,
        'the panel made again with what was taken - a colour, or the height the pick already carries - and what is in hand drawn again in it');
    assert.match(methodBody(mainSource, 'onBuilderKey'),
        /if \(isCanvasLeaveKey\(e\.code\) && dropEyeDropper\(this\.builder\)\) \{/);
    const key = methodBody(mainSource, 'onBuilderKey');
    assert.ok(key.indexOf('dropEyeDropper') < key.indexOf('leavesBuilder(this.builder, e.code)'), 'before leaving is asked about');
});

/**
 * Flatten's level picked off the ground is armed from an answer on the dock
 * rather than from a dropper on a row, since a stepped row has nowhere to sit
 * one. What it arms is the eye dropper's own slot - one slot says which picker
 * is armed - so the cell cursor, the brush rings standing down and Escape
 * putting it down all follow with nothing added for them, and the only thing
 * the dock does is press it.
 */
test('Flatten\'s level is picked from an answer on the dock, armed through the one picker slot', () => {
    const action = methodBody(mainSource, 'onDockAction');
    assert.match(action, /if \(id === LEVEL_PICK_ACTION\) \{\s*toggleEyeDropper\(this\.builder, LEVEL_PICK\);\s*this\.renderer\.domElement\.style\.cursor = this\.canvasCursor\(\);\s*this\.syncOverlays\(\);/,
        'armed or put down again, with the cursor and the overlays brought up to it');
    assert.ok(action.indexOf('LEVEL_PICK_ACTION') < action.indexOf('if (id === DOCK_ACCEPT.id)'),
        'and answered before the two that settle a stroke, which it is not one of');
});

test('a slider is not blurred under the pointer dragging it', () => {
    assert.match(methodBody(mainSource, 'onDockType'), /if \(field\.type !== 'range'\) field\.blur\(\);/);
});

test('a colour row is drawn as its swatches, the picker\'s bands, the eye dropper and a hex field', () => {
    const draw = methodBody(panelViewSource, 'drawColorRow');
    assert.match(draw, /for \(const swatch of COLOR_SWATCHES\) \{/);
    assert.match(draw, /button\.style\.background = hexColor\(swatch\.rgb\);/);
    assert.match(draw, /for \(const shade of PICKER_SHADES\) \{[^}]*band\.style\.background = pickerBandStyle\(shade\);/);
    assert.match(draw, /dropper\.dataset\.dropper = 'on';/);
    assert.match(draw, /hex\.type = 'text';[^]*hex\.maxLength = 7;/);
    assert.match(methodBody(panelViewSource, 'drawRow'), /if \(entry\.row\.color\) \{\s*this\.drawColorRow\(entry\);\s*return;\s*\}/,
        'a colour row is never drawn as a figure between two steps');
});

test('a colour row lights the swatch it is, and offers the eye dropper only where it can be armed', () => {
    const update = methodBody(panelViewSource, 'updateColorRow');
    assert.match(update, /button\.setAttribute\('aria-pressed', String\(sameColor\(swatch\?\.rgb, entry\.value\)\)\);/);
    assert.match(update, /drawn\.dropper\.hidden = content\.dropping === undefined;/,
        'not on a paint batch picked with Select, where nothing can arm it');
    assert.match(update, /drawn\.dropper\.setAttribute\('aria-pressed', String\(content\.dropping === true \|\| content\.dropping === entry\.name\)\);/,
        'pressed on Free Paint\'s row, or on the one surface\'s row it is armed for');
    assert.match(update, /if \(document\.activeElement !== drawn\.reading\) \{\s*drawn\.reading\.value = entry\.valueLabel;/,
        'and the hex field is left alone while it is typed into');
});

test('a press on the picker is the colour at the point along its band, and a swatch is its own', () => {
    const click = methodBody(panelViewSource, 'onClick');
    assert.match(click, /const along = box\.width > 0 \? \(event\.clientX - box\.left\) \/ box\.width : 0;\s*this\.handlers\.onColor\?\.\(entry, pickerColor\(along, Number\(button\.dataset\.shade\)\)\);/);
    assert.match(click, /if \(swatch\) this\.handlers\.onColor\?\.\(entry, \[\.\.\.swatch\.rgb\]\);/);
    assert.match(click, /if \(button\.dataset\.dropper\) \{\s*this\.handlers\.onDropper\?\.\(entry\);/);
    assert.match(click, /const entry = this\.entryFor\(colorLine\.dataset\.row\);\s*if \(!entry\?\.live\) return;/, 'a locked row chooses nothing');
});

test('a hex figure that is no colour is refused and kept, and one that is is taken', () => {
    const change = methodBody(panelViewSource, 'onChange');
    assert.match(change, /if \(field\.type === 'range'\) return;/, 'a slider is the input event\'s, not the change\'s');
    assert.match(change, /const rgb = parseHex\(field\.value\);\s*if \(rgb == null\) \{\s*field\.setCustomValidity\(rangeNotice\(entry\.row\)\);\s*field\.reportValidity\(\);\s*return;\s*\}/);
    assert.match(change, /field\.setCustomValidity\(''\);\s*field\.blur\(\);\s*this\.handlers\.onColor\?\.\(entry, rgb\);/);
});

test('a row whose range asks for a slider has one across its whole range, moving its value as it moves', () => {
    const draw = methodBody(panelViewSource, 'drawRow');
    assert.match(draw, /if \(entry\.row\.range\?\.slider === true && typed\(entry\.row\)\) \{/);
    assert.match(draw, /slider\.min = String\(entry\.row\.range\.low\);\s*slider\.max = String\(entry\.row\.range\.high\);/);
    assert.match(panelViewSource, /root\.addEventListener\('input', \(event\) => this\.onSlide\(event\)\);/);
    assert.match(methodBody(panelViewSource, 'onSlide'), /if \(entry\?\.live\) this\.handlers\.onType\?\.\(entry, Number\(slider\.value\), slider\);/);
    assert.match(methodBody(panelViewSource, 'update'), /if \(document\.activeElement !== drawn\.slider\) drawn\.slider\.value = String\(entry\.value\);/);
});

test('a section may carry tiles of its own, drawn under its heading and lit as the dock\'s are', () => {
    const build = methodBody(panelViewSource, 'build');
    assert.match(build, /this\.fields\.append\(heading\);\s*this\.drawShapes\(section\.shapes\);/);
    assert.match(methodBody(panelViewSource, 'update'),
        /const shapes = \[\.\.\.\(content\.shapes \?\? \[\]\), \.\.\.\(content\.sections \?\? \[\]\)\.flatMap\(section => section\.shapes \?\? \[\]\)\];/);
    assert.match(panelViewSource, /\.\.\.\(section\.shapes \?\? \[\]\)\.flatMap\(row => row\.tools\.map\(tool => `shape:\$\{tool\.id\}`\)\),/,
        'and a tile added or taken away rebuilds the dock');
});

test('the colour row is styled as the art lays it out, and a tap tints none of its colours', () => {
    for (const selector of ['.dock-color', '.dock-swatches', '.dock-swatch', '.dock-picker-band', '.dock-dropper', '.dock-hex', '.dock-slider']) {
        assert.ok(indexHtml.includes(`${selector} {`), `${selector} is styled`);
    }
    assert.match(indexHtml, /\.dock-swatches \{[^}]*grid-template-columns: repeat\(4, 1fr\);/, 'two rows of four');
    assert.match(indexHtml, /\.dock-swatch \{[^}]*-webkit-tap-highlight-color: transparent;/);
    assert.match(indexHtml, /\.dock-picker-band \{[^}]*-webkit-tap-highlight-color: transparent;/);
    assert.match(indexHtml, /\.dock-row\.locked,\s*\.dock-color\.locked \{/);
});

// --- Erase, and Deselect from anywhere ----------------------------------------------

test('an erase stroke reads alt once at the press and is laid with it', () => {
    assert.match(methodBody(mainSource, 'strokePress'), /alt: e\.altKey === true,/);
    assert.match(methodBody(mainSource, 'finishStroke'), /layStroke\(this\.builder, drawn\.points, stamp, \{\s*size: this\.terrain\.size, alt: drawn\.alt, ctrl: drawn\.ctrl, shift: drawn\.shift,/);
});

test('a right click on the selection opens the popup, and a right drag that turned or panned does not', () => {
    // Only a right press let go of before it travelled reaches the popup:
    // `pressMayClick` says a shift press is never one, and the release reads
    // `travelled` - held in the test above.
    const menu = methodBody(mainSource, 'menuAt');
    assert.ok(menu, 'js/main.js should define menuAt()');
    assert.match(menu, /if \(this\.strokeDrawing \|\| this\.lassoDrawing \|\| this\.gumballDrag \|\| this\.canvasDrag\) return;/,
        'and nothing is opened under a drag, a stroke or a shape being drawn');
    assert.match(menu, /const inside = point != null && footprintWeight\(selection, point\.x, point\.z, this\.terrain\.size\) > 0;/,
        'on the selected ground, measured on the canvas it repeats across');
    assert.match(menu, /if \(openDeselectPopup\(this\.builder, \{ x: clientX, y: clientY \}, inside\)\) this\.syncOverlays\(\);/);

    const release = methodBody(mainSource, 'onCanvasRelease');
    assert.ok(release.indexOf('this.endCanvasDrag();') < release.indexOf('this.menuAt('),
        'the drag is over before the popup is opened, so it is not refused as one under a drag');
});

/**
 * Pointer Events send a second button pressed during a drag as a move, but a
 * second finger is a pointer of its own, so a press during a stroke or a
 * lasso drag is refused by name rather than left to the button it came on.
 */
test('a press while a stroke or a lasso drag is in hand starts nothing', () => {
    const press = methodBody(mainSource, 'onCanvasPress');
    assert.match(press, /if \(this\.strokeDrawing \|\| this\.lassoDrawing\?\.gesture === LASSO_DRAG\) return;/);
    assert.ok(press.indexOf('this.lassoDrawing?.gesture === LASSO_DRAG) return;') < press.indexOf('closeDeselectPopup'),
        'before anything else is read off it');
});

test('the popup is shut by a press anywhere off it, the canvas\'s press going no further, and by Escape first', () => {
    const press = methodBody(mainSource, 'onCanvasPress');
    assert.match(press, /if \(closeDeselectPopup\(this\.builder\) \| closeSculptFlyout\(this\.builder\)\) \{\s*e\.preventDefault\(\);\s*this\.syncOverlays\(\);\s*return;\s*\}/);
    assert.ok(press.indexOf('closeDeselectPopup') < press.indexOf('gumballHit'), 'before a handle or the ground is pressed');
    const wired = methodBody(mainSource, 'setupBuilderPointer');
    assert.match(wired, /this\.overlays\.popup\.addEventListener\('click', \(e\) => this\.onPopupPress\(e\)\);/);
    assert.match(wired, /document\.addEventListener\('pointerdown', \(e\) => \{\s*if \(e\.target === surface \|\| this\.overlays\.popup\.contains\(e\.target\)\) return;\s*if \(closeDeselectPopup\(this\.builder\)\) this\.syncOverlays\(\);\s*\}, true\);/);
    const key = methodBody(mainSource, 'onBuilderKey');
    assert.match(key, /if \(isCanvasLeaveKey\(e\.code\) && \(closeDeselectPopup\(this\.builder\) \| closeSculptFlyout\(this\.builder\)\)\) \{\s*this\.syncOverlays\(\);\s*return;\s*\}/);
    assert.ok(key.indexOf('closeDeselectPopup') < key.indexOf('dropEyeDropper'), 'the innermost thing first');
});

/**
 * The group's flyout is the other menu left standing open over the canvas, and
 * until 01.02.2027 `Escape` was the only way out of it that cost nothing. At
 * 320 x 560 a tap on bare canvas left it open and so did the dock's head; the
 * fold chevron only hid it, and it stood open again when the palette was
 * unfolded; the eight palette tiles still clear of the menu each shut it by
 * taking the live tool away from the group; and a phone has no `Escape` key.
 * It now takes the popup's rule, on the canvas and off it.
 */
test('the sculpt menu is shut by a press anywhere off it, its own toggle excepted', () => {
    const wired = methodBody(mainSource, 'setupBuilderPointer');
    assert.match(wired, /document\.addEventListener\('pointerdown', \(e\) => \{\s*if \(e\.target === surface \|\| this\.overlays\.flyout\.contains\(e\.target\)\) return;\s*if \(e\.target\?\.closest\?\.\('\[data-flyout\]'\)\) return;\s*if \(closeSculptFlyout\(this\.builder\)\) this\.syncOverlays\(\);\s*\}, true\);/,
        'a press off the canvas shuts it - the palette, the dock, the control list - with the menu itself and '
        + 'its wedge excepted: the toggle\'s own press would be shut here and opened again by the click behind it');

    const press = methodBody(mainSource, 'onCanvasPress');
    assert.match(press, /closeDeselectPopup\(this\.builder\) \| closeSculptFlyout\(this\.builder\)/,
        'and a press on the canvas shuts it there, where it is swallowed - the tap that dismissed the menu '
        + 'is not also a stroke on the ground under it');
});

/**
 * The wrap can put the wedge that opens the menu underneath the menu it opened:
 * at 320 x 560 the menu stands at `4,232` to `316,412` and the wedge at
 * `256,272` to `266,282`. The open-then-shut gesture was therefore choosing
 * whatever tile covered the wedge - `pinch` - so the menu closed and the live
 * tool had gone from `raise` to `pinch` with nothing said. The placement is
 * 1.74.2's and stands; the press is given back to the wedge instead.
 */
test('a press on the wedge the menu covers is the wedge\'s, not the tile\'s drawn over it', () => {
    const draw = methodBody(mainSource, 'drawFlyout');
    assert.match(draw, /if \(this\.flyoutPressOnWedge\(event\)\) this\.onPaletteFlyout\(SCULPT_TOOL\);\s*else this\.onFlyoutClick\(tool\.id\);/,
        'the wedge toggles the menu shut, and the tile under the pointer chooses nothing');

    const on = methodBody(mainSource, 'flyoutPressOnWedge');
    assert.match(on, /if \(!\(e\.detail > 0\)\) return false;/,
        'a tile reached by the keyboard carries no point, so only a pointer\'s press is read this way');
    assert.match(on, /document\.elementsFromPoint\(e\.clientX, e\.clientY\)\s*\.some\(\(el\) => el\.closest\?\.\('\[data-flyout\]'\) != null\);/,
        'read from the stack under the point: a wedge the palette folded away or scrolled out of reach is not '
        + 'in it, so it answers for no press it is nowhere near');

    // Why it is not answered by lifting the wedge over the menu instead.
    assert.match(indexHtml, /#build-palette \{[^}]*position: fixed;[^}]*z-index: 120;/,
        'the column is positioned with a z-index of its own, so nothing inside it can rise above the menu');
    assert.match(indexHtml, /#build-flyout \{[^}]*z-index: 300;/);
});

test('the popup\'s DESELECT is the panel\'s, and it is drawn at the click, kept on the screen', () => {
    const popup = methodBody(mainSource, 'onPopupPress');
    assert.match(popup, /if \(!e\.target\.closest\('\[data-popup="deselect"\]'\)\) return;/);
    assert.match(popup, /if \(!deselect\(this\.builder\)\) closeDeselectPopup\(this\.builder\);/);
    const sync = methodBody(mainSource, 'syncPopup');
    assert.match(sync, /const at = \(canvas \?\? buildModeDrawing\(this\.builder\)\) \? deselectPopup\(this\.builder\) : null;\s*popup\.style\.display = at \? 'block' : 'none';/);
    assert.match(sync, /popup\.style\.left = `\$\{Math\.max\(Math\.min\(at\.x, window\.innerWidth - width - 4\), 4\)\}px`;/);
    assert.match(methodBody(mainSource, 'syncOverlays'), /this\.syncPopup\(canvas\);/);
    assert.match(indexHtml, /<div id="build-popup" role="menu" aria-label="Selection">\s*<button type="button" role="menuitem" data-popup="deselect">DESELECT<\/button>/);
    assert.match(indexHtml, /#build-popup \{[^}]*position: fixed;[^}]*z-index: 300;/, 'over the canvas and the dock, under a confirm');
});

// --- Extrude ------------------------------------------------------------------------

test('the lasso and Extrude draw their shapes through one gesture, differing only in what is done with the region', () => {
    const live = methodBody(mainSource, 'liveShapeTool');
    assert.match(live, /if \(tool === LASSO_PALETTE_TOOL\) return lassoTool\(buildLassoTool\(this\.builder\)\);/);
    assert.match(live, /if \(extrudeDrawing\(this\.builder\)\) return extrudeTool\(buildExtrudeTool\(this\.builder\)\);/,
        'Extrude only while it is drawing: once lifted, the pointer draws nothing');
    assert.match(methodBody(mainSource, 'shapeValues'), /return isExtrudeTool\(mode\) \? extrudeValues\(this\.builder\) : lassoValues\(this\.builder\);/);
    const press = methodBody(mainSource, 'lassoPress');
    assert.match(press, /const tool = this\.liveShapeTool\(\);/);
    assert.match(press, /gesture: LASSO_DRAG, mode, tool: tool\.id, shape: tool\.shape,/, 'the drawing carries the mode it was begun in and the shape it draws');
    assert.match(methodBody(mainSource, 'dragLasso'), /if \(shapeOf\(drawing\.shape\)\?\.kind === 'ring'\) \{/);
});

test('Extrude\'s panel picks a shape, writes its rows by stage, and its one button moves the stage on', () => {
    const shape = methodBody(mainSource, 'onDockShape');
    assert.match(shape, /if \(this\.dockShown\?\.kind === DOCK_EXTRUDE\) \{\s*\/\/[^\n]*\n[^\n]*\n\s*const lifted = extrudeStage\(this\.builder\) !== EXTRUDE_DRAWING;\s*if \(!chooseExtrudeTool\(this\.builder, id\)\) return;\s*this\.cancelLasso\(\);\s*this\.draftHolder = null;\s*if \(lifted\) this\.redrawCanvas\(\);/,
        'a shape picked with an extrusion lifted keeps it, and the ground is drawn with it kept');
    const apply = methodBody(mainSource, 'applyDockValue');
    assert.match(apply, /if \(kind === DOCK_EXTRUDE\) \{\s*if \(shown\.stage === EXTRUDE_DRAWING\) \{\s*setExtrudeValues\(this\.builder, holder\.config\);\s*this\.syncDock\(\);\s*return;\s*\}\s*reviseDraft\(this\.builder, \{ config: holder\.config \}\);\s*this\.redrawCanvas\(\);/);
    const action = methodBody(mainSource, 'onDockAction');
    assert.match(action, /if \(id === EXTRUDE_STAGE_ACTION\) \{\s*const was = extrudeStage\(this\.builder\);\s*if \(pressExtrudeStage\(this\.builder, \{ size: this\.terrain\.size \}\) == null\) return;\s*this\.draftHolder = null;\s*this\.cancelLasso\(\);\s*if \(was === EXTRUDE_DRAWING\) this\.redrawCanvas\(\);/,
        'EXTRUDE draws the ground with the region lifted');
    assert.match(methodBody(mainSource, 'syncDock'), /size: this\.terrain\.size,/, 'the dock reads whether the region covers ground on the canvas');
});

test('Extrude\'s region is drawn red over the canvas, and its gumball is out only while it is being pulled up', () => {
    const draw = methodBody(mainSource, 'drawBuildOverlay');
    assert.match(draw, /const pending = extruding && stage === EXTRUDE_DRAWING && buildDraft\(this\.builder\) != null;/);
    assert.match(draw, /if \(selection && !\(extruding && buildDraft\(this\.builder\) != null\)\) \{/, 'a selection drawn into a region is the region, not drawn twice');
    assert.match(draw, /const runs = this\.screenRuns\(this\.selectionEdges\(extrudeRegion\(this\.builder\)\), width, height\);\s*fillRegion\(ctx, runs, EXTRUDE_FILL\);\s*strokePaths\(ctx, runs, EXTRUDE_PENDING\);/,
        'filled, under a red dashed edge');
    assert.match(draw, /if \(chosen && !pending\) strokeOutline\(ctx, this\.screenOutline\(chosen, width, height\), CHOSEN_OUTLINE\);/);
    assert.match(draw, /if \(this\.gumballDrag\?\.preview\) this\.drawPrism\(ctx, chosen, width, height\);/);
});

test('an extrusion pulled up is previewed on the overlay and the ground drawn once, on release', () => {
    const begin = methodBody(mainSource, 'beginGumballDrag');
    assert.match(begin, /const preview = draft != null && draft\.type === 'extrude' && handleBinding\(pressed\.handle, draft\)\?\.mode === 'lift';/,
        'and never for a selection of several, which has no draft to pull up');
    assert.match(begin, /top: preview \? this\.liftedTop\(draft\) : null,\s*lifted: Number\(draft\?\.config\?\.height\) \|\| 0,/);
    const prism = methodBody(mainSource, 'drawPrism');
    assert.match(prism, /const top = drag\.top \+ \(Number\(placement\.config\?\.height\) \|\| 0\) - drag\.lifted;/,
        'the top the region stood at when the drag began, moved by however far the height has moved since');
    assert.match(prism, /const base = projectOutline\(segments, \(x, z\) => this\.terrain\.getTerrainHeightAt\(x, z\), project\);\s*const raised = projectOutline\(segments, \(\) => top, project\);/);
    assert.match(methodBody(mainSource, 'liftedTop'), /if \(weigh\(x, z\) < 1\) continue;/, 'the mean of the ground it wholly covers');
    assert.match(methodBody(mainSource, 'endGumballDrag'), /if \(redraw && this\.groundStale\) this\.redrawCanvas\(\);/);
});

test('an answer\'s label and whether it can be pressed are written without the panel being built again', () => {
    const update = methodBody(panelViewSource, 'update');
    assert.match(update, /if \(answer\.textContent !== action\.label\) answer\.textContent = action\.label;\s*answer\.disabled = action\.disabled === true;/);
    assert.ok(styled(indexHtml, '.dock-action[data-action="extrude-stage"]', /flex:\s*1 1 100%;/), 'the button across the whole of the answers');
    assert.ok(styled(indexHtml, '.dock-action:disabled', /opacity:\s*0\.45;/), 'greyed while it cannot be pressed');
    assert.match(indexHtml, /#build-dock-actions \{[^}]*flex-wrap: wrap;/);
});

test('a placed template comes off every tile but the middle one, as a strip does', () => {
    assert.match(terrainSource, /return home \? elements : elements\.filter\(placement => placement\.type !== 'runway' && !isGroup\(placement\)\);/);
});

// --- Insert Runway -----------------------------------------------------------------

test('a click with Insert Runway places the chosen template lined up with the view, and the ground is drawn with it', () => {
    const insert = methodBody(mainSource, 'insertAt');
    assert.match(insert, /const point = this\.pickCanvasPoint\(e\.clientX, e\.clientY\);/);
    assert.match(insert, /insertTemplate\(this\.builder, point, arrivalHeading\(viewBearing\(this\.buildCamera\)\), \{ size: this\.terrain\.size \}\)/);
    assert.match(insert, /this\.redrawCanvas\(\);\s*this\.syncOverlays\(\);/);
});

test('the template armed is outlined where a click would put it, for a pointer that can hover, and writes nothing', () => {
    const preview = methodBody(mainSource, 'insertPreview');
    assert.match(preview, /if \(id == null \|\| pointer == null \|\| pointer\.type === 'touch'\) return null;/);
    assert.match(preview, /placed\.config\.at = keepStripOnCanvas\(placed\.config\.at, groupReach\(placed\), size\);/, 'held on the canvas as a click would hold it');
    assert.match(preview, /return \[\.\.\.groupStrips\(placed, size\), \.\.\.groupLots\(placed, size\)\]\.map\(strip => footprintLoop\(strip\)\);/,
        'an airport\'s apron and buildings as well as its strip');
    assert.doesNotMatch(preview, /redrawCanvas|insertTemplate|startDraft/);
    const draw = methodBody(mainSource, 'drawBuildOverlay');
    assert.match(draw, /if \(insertsTemplate\(buildModeTool\(this\.builder\)\) && !confirmOpen\(this\.builder\) && !cameraHeld\(this\.builder\)\s*&& this\.gumballHover == null && this\.gumballDrag == null\) \{\s*for \(const loop of this\.insertPreview\(\) \?\? \[\]\) \{/,
        'and not while the view is panned from inside the tool');
});

test('a card pressed on Insert Runway\'s panel arms it, and turns the template in hand into it', () => {
    const shape = methodBody(mainSource, 'onDockShape');
    assert.match(shape, /if \(this\.dockShown\?\.kind === DOCK_RUNWAY\) \{\s*if \(!chooseRunwayTemplate\(this\.builder, id\)\) return;\s*if \(draftPending\(this\.builder\)\) this\.redrawCanvas\(\);/);
    assert.ok(shape.indexOf('DOCK_RUNWAY') < shape.indexOf('chooseLassoTool'), 'before the lasso\'s tools are asked');
});

test('the control list stops short of the palette and scrolls, however tall the palette grows', () => {
    assert.match(methodBody(mainSource, 'syncOverlays'),
        /const bottom = this\.overlays\.palette\.getBoundingClientRect\(\)\.bottom;\s*document\.documentElement\.style\.setProperty\('--build-palette-bottom', `\$\{Math\.ceil\(bottom\)\}px`\);/);
    // The desktop rule: the first one written for the list, ahead of any screen's own.
    const css = indexHtml.slice(indexHtml.indexOf('#build-help {'), indexHtml.indexOf('}', indexHtml.indexOf('#build-help {')));
    assert.match(css, /max-height: max\(120px, calc\(100vh - var\(--build-palette-bottom, 0px\) - 34px\)\);/);
    assert.match(css, /overflow-y: auto;/);
});

/**
 * The other half of that: the subtraction above has a floor under it, and the
 * palette keeps that floor free by scrolling rather than growing past it.
 *
 * Without both, an open list on a short window was an empty bar. The palette
 * was a fixed 620px from a 20px top at any window height, so the subtraction came
 * to nothing at 674px and went negative below it, which clamps to zero: 57 rows
 * of content in 20px of padding, with no scroll that reached a row, and at
 * 620px the bar drawn across the palette's own way out.
 */
test('an open control list is never an empty bar, and the palette scrolls to leave it room', () => {
    const help = indexHtml.slice(indexHtml.indexOf('#build-help {'), indexHtml.indexOf('}', indexHtml.indexOf('#build-help {')));
    const floor = help.match(/max-height: max\((\d+)px,/);
    assert.ok(floor, 'the list\'s max-height needs a floor in it, or a short window leaves it no height at all');

    const palette = indexHtml.slice(indexHtml.indexOf('#build-palette {'), indexHtml.indexOf('}', indexHtml.indexOf('#build-palette {')));
    assert.match(palette, /overflow-y: auto;/, 'the palette scrolls rather than running its foot off the screen');
    const kept = palette.match(/max-height: calc\(100vh - (\d+)px - (\d+)px - (\d+)px\);/);
    assert.ok(kept, 'and is held to what the window leaves after the list');

    // The two rules have to agree, or the floor is a height the palette has
    // already taken: what the palette keeps back is its own top, the list's
    // floor, and the gap the list is pushed down by.
    const top = Number(kept[1]);
    assert.equal(Number(kept[2]), Number(floor[1]), 'the palette keeps back exactly the list\'s floor');
    assert.match(help, new RegExp(`- ${kept[3]}px\\)\\);`), 'and the same gap the list subtracts');
    assert.equal(top, 20, 'measured from the palette\'s own top');
});

/**
 * The same question on the other axis, and the third reading of it. The two
 * above are about the height a short window leaves the list; this is about the
 * width a narrow one leaves it.
 *
 * Measured in Chromium on a canvas opened from LAKESIDE, with the list open as
 * a canvas opens it: pinned from 244px to clear the palette, the list had 66px
 * of a 320px window and 36px of that inside its own padding, against a widest
 * row wanting 446px. 55 of its 57 rows were drawn wider than the room they
 * were in and all 57 wrapped, into 350 lines and 6,370px of content behind
 * 296px of window; CONTROL REFERENCE wants 166px, was given 36px and came out
 * as CONTRO over REFERE, and Shift+Right was cut mid-word at Shift+R. At
 * 390 x 844 the rows read but the heading was still cut.
 *
 * So the narrow rule no longer measures a left edge off the palette. 320px is
 * the narrowest window the page is drawn for, and what it leaves the list has
 * to be wide enough for the heading and for the longest key a row names; the
 * rows themselves wrap at that width, which reads, rather than being cut.
 */
test('the control list is not pinned into the strip beside the palette on a phone', () => {
    const px = (body, name) => Number(body.match(new RegExp(`(?:^|[\\s;])${name}:\\s*(-?\\d+)px`))?.[1]);
    const narrow = styleRules(indexHtml).find(rule => rule.nested
        && rule.selectors.includes('#build-help') && /top:\s*20px/.test(rule.body));
    assert.ok(narrow, 'a narrow window should lay the control list out for itself');

    const NARROWEST = 320;
    const HEADING = 166;
    const pad = Number(styleRule(indexHtml, 'build-help').match(/padding:\s*\d+px (\d+)px;/)?.[1]);
    assert.ok(Number.isFinite(pad), 'the list\'s own side padding should read off its rule');
    const room = NARROWEST - px(narrow.body, 'left') - px(narrow.body, 'right') - 2 * pad;
    assert.ok(room >= HEADING,
        `a ${NARROWEST}px window leaves the list ${room}px to read in, and CONTROL REFERENCE alone wants ${HEADING}px`);
});

test('a click on an extrusion at its surfaces points the panel at the one under it, and outlines it', () => {
    const press = methodBody(mainSource, 'surfacePress');
    assert.ok(press, 'js/main.js should define surfacePress()');
    assert.match(press, /const footprint = buildDraft\(this\.builder\)\?\.footprint;\s*if \(footprint == null\) return;/);
    assert.match(press, /const weight = point \? footprintWeight\(footprint, point\.x, point\.z, this\.terrain\.size\) : 0;\s*if \(!chooseExtrudeSurface\(this\.builder, surfaceAt\(weight\)\)\) return;\s*this\.draftHolder = null;\s*this\.syncOverlays\(\);/,
        'read off the footprint\'s weight there, as the element paints it, and the panel made again for it');

    const draw = methodBody(mainSource, 'drawBuildOverlay');
    assert.match(draw, /const surface = extruding \? extrudeSurface\(this\.builder\) : null;\s*if \(surface && chosen\?\.footprint\) \{\s*strokePaths\(ctx, this\.screenRuns\(this\.surfaceRuns\(chosen\.footprint, surface\), width, height\), EXTRUDE_REGION\);/,
        'edged in Extrude\'s red');
    assert.match(methodBody(mainSource, 'surfaceRuns'), /if \(this\.surfaceTrace\?\.key !== key\) this\.surfaceTrace = \{ key, runs: surfaceEdges\(footprint, surface, this\.terrain\.size\) \};/,
        'traced once for its footprint and kept, not on every frame');
});

test('BACK from the surfaces draws the ground again as it stood', () => {
    const action = methodBody(mainSource, 'onDockAction');
    assert.match(action, /if \(id === EXTRUDE_BACK\.id\) \{\s*if \(!backFromSurfaces\(this\.builder\)\) return;\s*this\.draftHolder = null;\s*this\.redrawCanvas\(\);/);
    assert.ok(action.indexOf('EXTRUDE_BACK.id') < action.indexOf('acceptDraft'), 'before ACCEPT and CANCEL are read');
});

test('a pan from inside a tool holds the camera, and letting it go puts the tool back', () => {
    const press = methodBody(mainSource, 'onCanvasPress');
    assert.match(press, /travelled: false\s*\};\s*\/\/[^\n]*\n(\s*\/\/[^\n]*\n)*\s*if \(this\.canvasDrag\.clicks == null\) this\.holdCanvasCamera\(\);/,
        'held as the drag begins - or, for a press that may yet be a click, once it travels');
    assert.match(methodBody(mainSource, 'holdCanvasCamera'),
        /if \(holdCamera\(this\.builder\)\) this\.renderer\.domElement\.style\.cursor = this\.canvasCursor\(\);/);
    const begun = press.slice(press.indexOf('const gesture'));
    assert.doesNotMatch(begun.slice(begun.indexOf('e.preventDefault();')), /cancelLasso|cancelStroke|acceptDraft|cancelDraft|chooseBuildTool|finishLasso/,
        'a pan neither settles the draft nor drops a shape half drawn');

    assert.match(methodBody(mainSource, 'endCanvasDrag'), /if \(releaseCamera\(this\.builder\) != null\) surface\.style\.cursor = this\.canvasCursor\(\);/);
    assert.match(methodBody(mainSource, 'lassoDrawingPath'), /if \(drawing\.gesture === LASSO_CLICKS && this\.canvasPointer && !cameraHeld\(this\.builder\)\) \{/,
        'a shape drawn a click at a time waits, not reaching out to a pointer that is panning');
});

/**
 * The two ways a canvas reaches a tool without a press on the palette. Both
 * read their keys off the builder's settings rather than off the declaration,
 * and both go through the answers that were already there - the hold through
 * `holdSelect`, which leaves `state.tool` alone, and a tool's key through the
 * tile's own click. What is held here is the wiring: the order the hold is read
 * in, the release on every route a release can come from, and the two refusals
 * that keep a key from doing something a pilot cannot see coming.
 */
test('a key held reaches Select, and a tool\'s own key chooses it, on the keys the settings have now', () => {
    const held = methodBody(mainSource, 'pressHoldsSelect');
    assert.match(held, /const \{ on, key \} = builderSelectHold\(this\.builderSettings\);/,
        'the switch and the key as the settings have them');
    assert.match(held, /if \(!on \|\| !isSelectHoldKey\(e\.code, key\) \|\| !buildModeDrawing\(this\.builder\)\) return false;/);
    assert.match(held, /if \(CANVAS_SWALLOWED_KEYS\.includes\(e\.code\)\) e\.preventDefault\(\);/,
        'and `alt` kept from the window\'s menu, as the swallow below would have');
    assert.match(held, /const drawing = this\.canvasDrag \|\| this\.gumballDrag \|\| this\.lassoDrawing \|\| this\.strokeDrawing \|\| this\.marquee;/);
    assert.match(held, /if \(!drawing && holdSelect\(this\.builder\)\) \{\s*this\.renderer\.domElement\.style\.cursor = this\.canvasCursor\(\);\s*this\.syncOverlays\(\);/,
        'no hold in the middle of a gesture the drag already reads the live tool for');

    const go = methodBody(mainSource, 'letSelectGo');
    assert.match(go, /if \(releaseSelect\(this\.builder\) == null\) return false;/);
    assert.match(go, /this\.renderer\.domElement\.style\.cursor = this\.canvasCursor\(\);/, 'the cursor follows whichever is live');

    // Every route a release can arrive by, so a hold can never be left
    // standing with no key down: the key coming up, another key going down, a
    // question opening, and the window losing the keys.
    assert.match(methodBody(mainSource, 'onBuilderKey'), /if \(this\.pressHoldsSelect\(e\)\) return;\s*this\.letSelectGo\(\);/);
    assert.match(methodBody(mainSource, 'confirmOpened'), /releaseSelect\(this\.builder\);/);
    assert.match(mainSource, /if \(isSelectHoldKey\(e\.code, builderSelectHold\(this\.builderSettings\)\.key\)\) this\.letSelectGo\(\);/);
    assert.match(mainSource, /window\.addEventListener\('blur', \(\) => \{\s*this\.buildKeys\.clear\(\);\s*this\.letSelectGo\(\);/);

    const chooses = methodBody(mainSource, 'pressChoosesTool');
    assert.match(chooses, /if \(e\.ctrlKey \|\| e\.metaKey \|\| e\.shiftKey \|\| e\.altKey \|\| e\.repeat\) return false;/,
        'the key alone - the canvas reads four of its own with Ctrl, and the hold reads the modifiers');
    assert.match(chooses, /const \{ on, keys \} = builderToolKeys\(this\.builderSettings\);/);
    assert.match(chooses, /const id = toolForKey\(e\.code, keys\);/);
    assert.match(chooses, /if \(id == null \|\| editPending\(this\.builder\)\) return false;/,
        'and nothing with an edit in hand, which a tool change would open a question about');
    assert.match(chooses, /this\.onPaletteClick\(id\);/, 'through the tile\'s own answer, so the two cannot disagree');

    // Read last of the canvas's keys, after the history's combinations.
    const keyed = methodBody(mainSource, 'onBuilderKey');
    assert.ok(keyed.indexOf('this.pressChoosesTool(e)') > keyed.indexOf('const step = historyKey(e);'),
        'a tool\'s key is read after everything the canvas already answered to');

    // A key moved, or either switch turned over, redraws the two places a key
    // is written: the tiles and the control list.
    assert.match(methodBody(mainSource, 'applyBuilderSettings'),
        /this\.drawPalette\(\);\s*this\.drawBuildHelp\(\);/);
    assert.match(methodBody(mainSource, 'builderKeys'),
        /return \{ hold: builderSelectHold\(this\.builderSettings\), tools: builderToolKeys\(this\.builderSettings\) \};/);
});

// --- The builder's settings ------------------------------------------------------------

test('the builder\'s settings are a card on a layer of its own, its headings in the order the cursor walks', () => {
    const layer = indexHtml.slice(indexHtml.indexOf('<div id="builder-settings">'), indexHtml.indexOf('<div id="build-confirm">'));
    assert.ok(layer.includes('<div id="builder-settings-card" role="dialog" aria-modal="true" aria-labelledby="builder-settings-title">'));
    assert.match(layer, /<h2 id="builder-settings-title">BUILDER SETTINGS<\/h2>/);
    const drawn = [...layer.matchAll(/<h3>([^<]+)<\/h3>\s*<ul id="([^"]+)"><\/ul>/g)].map(([, heading, list]) => [heading, list]);
    assert.deepEqual(drawn, [
        ['AUTO ACCEPT', 'builder-settings-auto'],
        ['VIEW', 'builder-settings-view'],
        ['SNAPPING', 'builder-settings-snap'],
        ['TOOL KEYS', 'builder-settings-keys']
    ]);
    assert.match(layer, /<ul id="builder-settings-keys"><\/ul>\s*<ul id="builder-settings-end"><\/ul>/, 'the reset and the way out under no heading, last');

    // Modal over a canvas: a layer over the palette and the dock, under the confirms.
    const css = indexHtml.slice(indexHtml.indexOf('#builder-settings {'), indexHtml.indexOf('}', indexHtml.indexOf('#builder-settings {')));
    assert.match(css, /position: fixed;\s*inset: 0;/);
    assert.match(css, /z-index: 345;/);
    assert.match(indexHtml, /#build-confirm \{[^}]*z-index: 350;/);
    assert.match(indexHtml, /#build-palette \{[^}]*z-index: 120;/);

    // And the game's settings carry the row that opens it, under a heading of its own after the options.
    const settings = indexHtml.slice(indexHtml.indexOf('<div id="settings">'), indexHtml.indexOf('<div id="control-settings">'));
    assert.match(settings, /<h3>OPTIONS<\/h3>\s*<ul id="settings-options"><\/ul>\s*<h3>BUILDER<\/h3>\s*<ul id="settings-builder"><\/ul>/);
});

test('the builder\'s settings menus are drawn into their lists and redrawn with every other menu', () => {
    assert.match(mainSource, /new MenuList\(document\.getElementById\('builder-settings-auto'\), this\.builderSettingsMenuState,\s*entry => entry\.group === AUTO_ACCEPT_GROUP\)/);
    assert.match(mainSource, /new MenuList\(document\.getElementById\('builder-settings-view'\), this\.builderSettingsMenuState,\s*entry => entry\.group === VIEW_GROUP\)/);
    assert.match(mainSource, /entry\.group !== START_GROUP && entry\.group !== BUILDER_GROUP/, 'the settings card\'s options leave the builder\'s row to its own list');
    const sync = methodBody(mainSource, 'syncOverlays');
    assert.match(sync, /this\.settingsBuilder\.render\(this\.settingsState\);/);
    assert.match(sync, /for \(const menu of this\.builderSettingsMenus\) menu\.render\(this\.builderSettingsMenuState\);/);
    assert.match(sync, /const prefs\s*= !photo && builderSettingsShowing\(this\.builderSettings\);/, 'drawn over whichever screen opened it, the canvas included');
    assert.match(sync, /const panel\s*= modes \|\| settings \|\| controls \|\| editor \|\| picker \|\| prefs;/);
    assert.match(sync, /this\.overlays\.builderSettings\.style\.display = prefs \? 'flex' : 'none';/);
});

test('the gear on the palette\'s band and O inside the builder open the builder\'s settings', () => {
    const palette = methodBody(mainSource, 'drawPalette');
    assert.match(palette, /gear\.dataset\.palette = 'settings';/);
    assert.match(palette, /gear\.append\(markImage\(BUILDER_SETTINGS_MARK\)\);/);
    assert.match(palette, /gear\.setAttribute\('aria-label', BUILDER_SETTINGS_NAME\);/);
    assert.match(palette, /if \(this\.openBuilderSettingsPanel\(BUILDER_SETTINGS_FROM_BUILDER\)\) this\.syncOverlays\(\);/);
    const appended = palette.indexOf('palette.append(gear);');
    assert.ok(appended > 0, 'the gear is put on the palette');
    assert.ok(appended < palette.indexOf('for (const tool of paletteTools(built))'), 'on the band, not among the tiles');
    assert.match(indexHtml, /#build-palette\.folded \.palette-gear \{\s*display: none;/, 'a folded palette is the tab alone');

    const keys = methodBody(mainSource, 'onBuilderKey');
    assert.match(keys, /if \(isBuilderSettingsOpenKey\(e\.code\) && !e\.repeat\) \{\s*e\.preventDefault\(\);\s*this\.openBuilderSettingsPanel\(BUILDER_SETTINGS_FROM_BUILDER\);/);
    assert.ok(keys.indexOf('onConfirmKey') < keys.indexOf('isBuilderSettingsOpenKey'), 'not under a question');
    assert.ok(keys.indexOf('isBuilderSettingsOpenKey') < keys.indexOf('leavesBuilder'), 'and before the way out is asked about');

    // Read ahead of the builder, which is what makes the screen modal over it.
    for (const name of ['onKeyDown', 'onStartKey']) {
        const body = methodBody(mainSource, name);
        assert.ok(body.indexOf('builderSettingsShowing(this.builderSettings)') > 0, `${name} reads the builder's settings`);
        assert.ok(body.indexOf('builderSettingsShowing(this.builderSettings)') < body.indexOf('buildModeShowing(this.builder)'), `${name} reads them ahead of the builder`);
    }
    assert.match(methodBody(mainSource, 'menuShowing'), /\|\| builderSettingsShowing\(this\.builderSettings\)/);
});

test('opened over a canvas the screen suspends the tool and keeps the draft; closed, it goes back to whatever opened it', () => {
    const open = methodBody(mainSource, 'openBuilderSettingsPanel');
    assert.match(open, /if \(buildModeDrawing\(this\.builder\)\) \{\s*if \(!suspendForSettings\(this\.builder\)\) return false;/);
    assert.match(open, /this\.endCanvasDrag\(\);\s*this\.endGumballDrag\(\);\s*this\.cancelStroke\(\);\s*if \(this\.lassoDrawing\?\.gesture === LASSO_DRAG\) this\.cancelLasso\(\);\s*this\.buildKeys\.clear\(\);/,
        'whatever is being dragged ends and a held key is let go, and a shape drawn a click at a time is kept');
    assert.doesNotMatch(open, /acceptDraft|cancelDraft|chooseBuildTool|requestLeave/, 'opening it never settles the draft');
    assert.match(open, /\} else \{\s*closeSettings\(this\.settings\);\s*\}/, 'from the game\'s settings, in their place');
    assert.match(open, /openBuilderSettings\(this\.builderSettings, from\);\s*resetSelection\(this\.builderSettingsMenuState\);/);

    const close = methodBody(mainSource, 'closeBuilderSettingsPanel');
    assert.match(close, /const from = closeBuilderSettings\(this\.builderSettings\);/);
    assert.match(close, /if \(from === BUILDER_SETTINGS_FROM_SETTINGS\) \{\s*this\.openSettingsPanel\(\);/);
    assert.match(close, /if \(at >= 0\) this\.settingsState\.index = at;/, 'back on the row that opened them');
    assert.match(close, /\} else if \(from === BUILDER_SETTINGS_FROM_BUILDER\) \{\s*resumeFromSettings\(this\.builder\);/);

    const keys = methodBody(mainSource, 'onBuilderSettingsKey');
    assert.match(keys, /if \(isBuilderSettingsCloseKey\(e\.code\) \|\| \(isBuilderSettingsOpenKey\(e\.code\) && !e\.repeat\)\) \{/, 'O closes them again, as Escape and Backspace do');
    assert.match(methodBody(mainSource, 'chooseBuilderSettingsEntry'), /if \(id === BUILDER_SETTINGS_BACK_ID\) \{\s*this\.closeBuilderSettingsPanel\(\);/, 'BACK goes back the same way');
    assert.match(methodBody(mainSource, 'chooseSettingsEntry'), /if \(applied === BUILDER_SETTINGS_ID\) \{\s*this\.openBuilderSettingsPanel\(BUILDER_SETTINGS_FROM_SETTINGS\);/);
});

test('what the builder\'s settings say reaches the session and the camera, from the next event on', () => {
    const apply = methodBody(mainSource, 'applyBuilderSettings');
    assert.match(apply, /setAutoAccept\(this\.builder, builderAutoAccept\(this\.builderSettings\)\);/);
    assert.match(apply, /this\.buildCameraSpeed = builderCameraSpeed\(this\.builderSettings\);/);
    assert.match(mainSource, /this\.applyControlSettings\(\);\s*this\.applyBuilderSettings\(\);/, 'in force from the first frame');
    assert.match(methodBody(mainSource, 'onBuilderSettingsKey'), /if \(adjusted\) this\.applyBuilderSettings\(\);/);
    assert.match(methodBody(mainSource, 'chooseBuilderSettingsEntry'), /if \(chooseBuilderSetting\(this\.builderSettings, id, step\)\) this\.applyBuilderSettings\(\);/);

    const drag = methodBody(mainSource, 'onCanvasDrag');
    assert.match(drag, /const speed = this\.buildCameraSpeed \?\? 1;/);
    assert.match(drag, /orbitBuildCamera\(this\.buildCamera, dx \* speed, dy \* speed\)/);
    assert.match(drag, /panBuildCamera\(this\.buildCamera, dx \* speed, dy \* speed, \{/);
});

test('a draft kept by auto accept lets the panel\'s holders go and draws the ground again', () => {
    assert.match(methodBody(mainSource, 'draftKept'), /this\.draftHolder = null;\s*this\.strokeHolder = null;\s*this\.redrawCanvas\(\);/);
    const palette = methodBody(mainSource, 'onPaletteClick');
    assert.match(palette, /const pending = editPending\(this\.builder\);/);
    assert.match(palette, /else if \(pending && !draftPending\(this\.builder\)\) this\.draftKept\(\);/, 'a tool change that kept it');
    const leave = methodBody(mainSource, 'requestLeaveBuilder');
    assert.match(leave, /const pending = editPending\(this\.builder\);\s*const asked = requestLeave\(this\.builder\);\s*if \(pending && !draftPending\(this\.builder\)\) this\.draftKept\(\);/,
        'and a way out that kept it before asking whether to save');
});

test('a flight resumed over ground that changed is put back over it, read where every frame reads it', () => {
    assert.match(methodBody(mainSource, 'reseatAircraft'),
        /const at = this\.aircraft\.getPosition\(\);\s*return this\.aircraft\.reseat\(this\.terrain\.getTerrainHeightAt\(at\.x, at\.z\)\);/);
    assert.match(mainSource, /const groundH\s*= this\.terrain\.getTerrainHeightAt\(aircraftPos\.x, aircraftPos\.z\);/,
        'the same ground the frame flies over');
    const aircraft = readFileSync(fileURLToPath(new URL('../js/aircraft.js', import.meta.url)), 'utf8');
    const reseat = methodBody(aircraft, 'reseat');
    assert.match(reseat, /y: this\.position\.y, ground, was: this\.terrainHeight, airborne: this\.airborne, clearance: this\.clearance/,
        'measured against the ground it was last flying over, whether it is in the air, and its own clearance');
    assert.match(reseat, /if \(Number\.isFinite\(ground\)\) this\.terrainHeight = ground;/, 'and told of the new ground');
    assert.match(reseat, /this\.position\.y = y;\s*this\.group\.position\.copy\(this\.position\);/, 'and drawn where it now is');
});

test('while a canvas is open the aircraft is neither flown nor measured against the canvas\'s ground', () => {
    const frame = methodBody(mainSource, 'animate');
    assert.match(frame, /const canvas = buildModeDrawing\(this\.builder\);/);
    assert.match(frame, /if \(!canvas\) this\.aircraft\.update\(dt, groundH, obstacle\);/,
        'a frozen frame still meets the ground, and the canvas\'s is not the ground under the flight');
    assert.doesNotMatch(frame.replace('if (!canvas) this.aircraft.update(dt, groundH, obstacle);', ''), /this\.aircraft\.update\(/,
        'and nothing else flies it there');
});

// --- Saving and loading a world ----------------------------------------------------------

test('the settings draw the two file rows and the shipped worlds under the worlds, and keep them off the options', () => {
    const menus = methodBody(mainSource, 'constructor') ?? mainSource;
    // A shipped world is a world: it belongs in the list of worlds that can be
    // flown rather than among the options. It carries no group - the groups
    // are headings and it is drawn under the one the presets are - so both
    // filters name its kind, and a filter that forgot it would draw it under
    // OPTIONS rather than not at all.
    assert.match(mainSource, /document\.getElementById\('settings-menu'\), this\.settingsState,\s*entry => entry\.kind === ENVIRONMENT_ENTRY \|\| entry\.kind === STARTER_ENTRY \|\| entry\.group === FILE_GROUP/);
    assert.match(mainSource, /entry => entry\.kind !== ENVIRONMENT_ENTRY && entry\.kind !== STARTER_ENTRY\s*&& entry\.group !== START_GROUP && entry\.group !== BUILDER_GROUP && entry\.group !== FILE_GROUP/);
    assert.ok(menus);
});

test('the world a file brought is read before the settings, and kept on the editor when it is the one chosen', () => {
    const built = mainSource.indexOf('this.loadedWorld = readLoadedWorld(defaultStorage());');
    const settings = mainSource.indexOf('this.settings = createSettingsState(defaultStorage(), undefined, undefined, { loaded: loadedWorldEntry(this.loadedWorld) });');
    const editor = mainSource.indexOf('if (loadedChosen(this.settings)) this.keepLoadedWorld(false);');
    const terrain = mainSource.indexOf('this.terrain = new Terrain(');
    assert.ok(built >= 0 && built < settings, 'read first, so the settings can list it');
    assert.ok(settings < editor && editor < terrain, 'and on the editor before the first ground is drawn');
    assert.match(mainSource, /this\.environmentFileInput\.type = 'file';\s*this\.environmentFileInput\.hidden = true;/, 'one file dialog, never drawn');
});

test('the panel is put on the worlds it lists each time it opens, the file rows only off a game mode', () => {
    assert.match(methodBody(mainSource, 'openSettingsPanel'), /openSettings\(this\.settings\);\s*setFileNotice\(this\.settings, null, null\);\s*this\.refreshSettingsWorlds\(\);\s*resetSelection\(this\.settingsState\);/);
    const refresh = methodBody(mainSource, 'refreshSettingsWorlds');
    assert.match(refresh, /setSettingsWorlds\(this\.settings, \{\s*loaded: loadedWorldEntry\(this\.loadedWorld\), files: !runningMode\(this\.run\), starters: this\.starters\s*\}\);/,
        'the worlds it lists: the one a file brought, and the ones the simulator ships');
    assert.match(refresh, /setMenuEntries\(this\.settingsState, this\.settings\.entries\);/);
    assert.match(refresh, /menu\.rebuild\(this\.settingsState\);/, 'every list drawn again from the entries made');
});

test('a file row and the loaded world are worked before a choice is applied as a world', () => {
    const choose = methodBody(mainSource, 'chooseSettingsEntry');
    const files = choose.indexOf('if (applied === LOAD_ENVIRONMENT_ID) {');
    const apply = choose.indexOf('this.applySettings();');
    assert.ok(files >= 0 && files < apply);
    assert.match(choose, /if \(applied === LOAD_ENVIRONMENT_ID\) \{\s*this\.loadEnvironmentFromSettings\(\);\s*return;\s*\}/);
    assert.match(choose, /if \(applied === SAVE_ENVIRONMENT_ID\) \{\s*this\.saveEnvironmentFromSettings\(\);\s*return;\s*\}/);
    assert.match(choose, /if \(applied === LOADED_ENVIRONMENT_ID\) \{\s*this\.chooseLoaded\(\);\s*return;\s*\}/);
    const was = choose.indexOf('const loaded  = loadedChosen(this.settings);');
    const applied = choose.indexOf('const applied = chooseSetting(this.settings, id, step);');
    assert.ok(was >= 0 && applied >= 0 && was < applied,
        'what the panel was holding is read before the press changes it');
    assert.match(choose, /if \(loaded && !loadedChosen\(this\.settings\)\) releaseBuiltWorld\(this\.editor\);/,
        'a preset chosen over the loaded world lets go of what the file built, even on its own preset');
});

test('the loaded world chosen is kept on the editor as a build and flown as a new world', () => {
    const chosen = methodBody(mainSource, 'chooseLoaded');
    assert.match(chosen, /chooseLoadedWorld\(this\.settings, true, this\.loadedWorld\.base\);\s*this\.keepLoadedWorld\(\);\s*this\.applySettings\(\);/);
    assert.match(methodBody(mainSource, 'keepLoadedWorld'),
        /keepBuiltWorld\(this\.editor, world\.environment, runwayWanted\(startSettings\(this\.settings\)\), world\.placements,\s*currentEnvironment\(this\.settings\), world\.world, world\);/);
    assert.match(methodBody(mainSource, 'saveBuiltWorld'), /chooseLoadedWorld\(this\.settings, false\);\s*chooseSetting\(this\.settings, environment\);/,
        'a build kept from the builder is the world flown, not the file it may have been opened from');
});

test('a file loaded from the settings is kept, chosen and said; one refused is said and changes nothing', () => {
    // A file the pilot chose and a world the simulator ships are adopted
    // through the one call, so the two can never come to be loaded
    // differently - the row the outcome is written under is the whole of what
    // the two presses differ by.
    assert.match(methodBody(mainSource, 'loadEnvironmentFromSettings'),
        /await this\.adoptChosenWorld\(await this\.chooseEnvironmentFile\(\), LOAD_ENVIRONMENT_ID\);/);
    assert.match(methodBody(mainSource, 'loadStarterFromSettings'),
        /await this\.adoptChosenWorld\(await this\.fetchStarterWorld\(world\), row\);/);

    const load = methodBody(mainSource, 'adoptChosenWorld');
    const refused = load.indexOf('if (chosen.refused) {');
    const adopt = load.indexOf('this.adoptLoadedWorld(chosen.loaded)');
    assert.ok(refused >= 0 && refused < adopt, 'refused before anything is kept');
    assert.match(load, /setFileNotice\(this\.settings, row, `could not load \$\{chosen\.name\}: \$\{chosen\.refused\}`, \{ refused: true \}\);\s*this\.syncOverlays\(\);\s*return;/);
    assert.match(load, /const kept = this\.adoptLoadedWorld\(chosen\.loaded\);\s*this\.chooseLoaded\(\);/);
    assert.match(methodBody(mainSource, 'adoptLoadedWorld'), /const kept = writeLoadedWorld\(defaultStorage\(\), loaded\.text\);\s*this\.refreshSettingsWorlds\(\);/);

    const read = methodBody(mainSource, 'chooseEnvironmentFile');
    assert.match(read, /const picked = await pickEnvironmentFile\(this\.environmentFileInput\);\s*if \(!picked\) return null;/, 'a dialog closed is nothing');
    assert.match(read, /if \(picked\.tooLarge\) return/);
    assert.match(read, /const read = loadedWorldOf\(picked\.text\);/);
});

test('the settings save the world they would fly, under the loaded world\'s name when it is the one chosen', () => {
    const save = methodBody(mainSource, 'saveEnvironmentFromSettings');
    assert.match(save, /const environment = flownEnvironment\(this\.editor, currentEnvironment\(this\.settings\)\);/);
    assert.match(save, /const world = builtWorld\(this\.editor\) \?\? \{ environment, placements: \[\], world: canvasWorld\(this\.editor, environment\) \};/,
        'the build kept on it, or the preset as it is');
    assert.match(save, /const name = loadedChosen\(this\.settings\) \? this\.loadedWorld\.name : defaultEnvironmentName\(world\.environment\);/);
    assert.match(methodBody(mainSource, 'writeEnvironment'),
        /const document = environmentDocument\(world, \{ name, library: this\.assets \}\);\s*return saveEnvironmentText\(environmentFileName\(document\.name\), environmentText\(document\)\);/);
});

test('SAVE / LOAD\'s answers save the canvas under its name, and load through the question when something is built', () => {
    const action = methodBody(mainSource, 'onDockAction');
    assert.match(action, /if \(id === DOCK_SAVE_ENVIRONMENT\.id\) \{\s*this\.saveEnvironmentFromBuilder\(\);\s*return;\s*\}/);
    assert.match(action, /if \(id === DOCK_LOAD_ENVIRONMENT\.id\) \{\s*this\.loadEnvironmentFromBuilder\(\);\s*return;\s*\}/);
    assert.match(methodBody(mainSource, 'saveEnvironmentFromBuilder'), /const name = cleanName\(saveName\(this\.builder\)\) \|\| defaultEnvironmentName\(world\.environment\);/);
    assert.match(methodBody(mainSource, 'loadEnvironmentFromBuilder'),
        /const asked = requestLoad\(this\.builder\);\s*if \(asked\?\.confirm\) this\.confirmOpened\(\);\s*else if \(asked\?\.load\) this\.loadIntoCanvas\(\);/);
    assert.match(methodBody(mainSource, 'answerBuildConfirm'), /\} else if \(answered\.load\) \{[\s\S]*?this\.loadIntoCanvas\(answered\.starter\);/,
        'YES on REPLACE THE BUILT WORLD is the press a file dialog opens from - or, for a shipped world, the press it is fetched from');

    // LOAD STARTER asks the same question through the same call, carrying the
    // world the card chose, so the two ways into a canvas cannot come to ask
    // different things.
    assert.match(action, /if \(id === DOCK_LOAD_STARTER\.id\) \{\s*this\.loadStarterFromBuilder\(\);\s*return;\s*\}/);
    assert.match(methodBody(mainSource, 'loadStarterFromBuilder'),
        /const world = chosenStarterWorld\(this\.builder\);\s*if \(world == null\) return;\s*const asked = requestLoad\(this\.builder, world\.id\);/);

    const into = methodBody(mainSource, 'loadIntoCanvas');
    const refused = into.indexOf('if (chosen.refused) {');
    const replaced = into.indexOf('loadCanvas(this.builder, chosen.loaded.world, chosen.loaded.name)');
    assert.ok(refused >= 0 && refused < replaced, 'a refused file leaves the canvas as it was');
    assert.match(into, /this\.showCanvas\(chosen\.loaded\.base\);/, 'and a loaded one is drawn');
    assert.match(methodBody(mainSource, 'onDockText'), /if \(id === FILES_NAME_FIELD && setSaveName\(this\.builder, text\)\) this\.syncDock\(\);/);
});

test('a confirm is drawn with its own question\'s buttons', () => {
    assert.match(methodBody(mainSource, 'confirmOpened'),
        /setMenuEntries\(this\.confirmState, confirmEntries\(buildConfirm\(this\.builder\)\)\);\s*this\.confirmMenu\.rebuild\(this\.confirmState\);\s*resetSelection\(this\.confirmState\);/);
});

test('what a save came to is said in the pilot\'s words, a refusal marked', () => {
    const outcome = methodBody(mainSource, 'saveOutcome');
    assert.match(outcome, /if \(saved\.saved\) return \{ text: `saved \$\{saved\.name\}`, refused: false \};/);
    assert.match(outcome, /if \(saved\.cancelled\) return \{ text: 'not saved', refused: false \};/);
    assert.match(outcome, /refused: true \};/);
});

test('a section\'s line of text and its status are drawn by the dock, the status read out as it changes', () => {
    const text = methodBody(panelViewSource, 'drawText');
    assert.match(text, /field\.type = 'text';/);
    assert.match(text, /field\.maxLength = text\.max \?\? 60;/);
    assert.match(text, /field\.placeholder = text\.placeholder \?\? '';/);
    const status = methodBody(panelViewSource, 'drawStatus');
    assert.match(status, /status\.setAttribute\('role', 'status'\);\s*status\.setAttribute\('aria-live', 'polite'\);/);
    const update = methodBody(panelViewSource, 'update');
    assert.match(update, /if \(text && document\.activeElement !== text\.field\) \{/, 'the name being typed is left alone');
    assert.match(update, /status\.status\.classList\.toggle\('refused', section\.status\?\.refused === true\);/);
    assert.match(methodBody(panelViewSource, 'onChange'), /if \(field\.classList\.contains\('dock-text'\)\) \{\s*this\.handlers\.onText\?\.\(field\.dataset\.text, field\.value, field\.dataset\.section\);\s*return;\s*\}/);
    assert.match(indexHtml, /\.dock-status\.refused \{\s*color: #ffb000;/);
    assert.match(indexHtml, /#settings-menu li\.refused::after \{\s*color: #ffb000;/, 'and a refused file row in the same amber');
});

/**
 * Found by driving `LOAD ENVIRONMENT...` in Settings with a JSON file whose
 * `format` is not `pilot-matter.environment`: the reason is written in the
 * instruments' amber, and it is written on the row the cursor is on, because a
 * row is only ever refused just after it was pressed and a row is pressed where
 * the cursor is. Amber on the green selection fill measured 1.34:1 over 10
 * pixel text - the row's own label managed 15.3:1 on the same fill - and the
 * sentence read as a texture rather than as words. Stepping one row down made
 * the same text legible, so the message was unreadable in the one state it
 * appears in.
 *
 * The green fill is what has to go on that row, so the pair is measured here
 * rather than only looked for: a rule that exists and loses draws nothing, and
 * the floor is the 4.5:1 small text needs. Both ways the panel can be lit are
 * read, since what lies behind it is the flight.
 */
test('a file row that is both refused and under the cursor says why in a colour that reads', () => {
    /**
     * What a `#settings-menu` row carrying a set of classes is left declaring
     * for one property, for the row itself or for one of its pseudo-elements.
     * The row is reached through an id, which `cascaded` refuses by design, so
     * the same weighing - importance, then specificity, then the order the
     * sheet was written in - is done here against the one list in question.
     */
    const rowValue = (classes, property, pseudo = '') => {
        const wanted = new Set(classes);
        const declared = [];

        for (const rule of styleRules(indexHtml)) {
            if (rule.nested) continue;
            for (const selector of rule.selectors) {
                const match = selector.match(/^#settings-menu li((?:\.[\w-]+|\[[^\]]*\])*)(::[\w-]+)?$/);
                if (!match || (match[2] ?? '') !== pseudo) continue;

                // A refused row always carries the note the reason is written
                // as, so a rule reaching it through `[data-note]` reaches it.
                const parts = match[1].match(/\.[\w-]+|\[[^\]]*\]/g) ?? [];
                if (!parts.every(part => part.startsWith('.') ? wanted.has(part.slice(1)) : part === '[data-note]')) continue;

                const value = declaredValue(rule.body, property);
                if (value) declared.push({ selector, rule, value });
            }
        }

        const winner = declared
            .sort((a, b) => (Number(a.value.important) - Number(b.value.important))
                || compareSpecificity(specificity(a.selector), specificity(b.selector))
                || a.rule.order - b.rule.order)
            .pop();
        return winner ? winner.value.value : null;
    };

    const panel = declaredValue(styleRule(indexHtml, 'settings'), 'background').value;

    // The flight is what the panel is laid over, so each pair is read against
    // the brightest and the darkest frame it can be laid over.
    const against = (color, fill) => ['#ffffff', '#000000'].map(flight =>
        contrastRatio(flatten(color, fill, panel, flight), flatten(fill, panel, flight)));

    for (const state of [['refused'], ['selected', 'refused']]) {
        const row = state.join(' and ');
        const fill = rowValue(state, 'background') ?? 'rgba(0, 0, 0, 0)';

        assert.notEqual(fill, '#0f0',
            `a ${row} row may not take the green selection fill: the amber on it reads at 1.34:1`);

        for (const [name, color] of [['the reason', rowValue(state, 'color', '::after')], ['the label', rowValue(state, 'color')]]) {
            assert.ok(color, `a ${row} row should say what colour ${name} is drawn in`);
            for (const ratio of against(color, fill)) {
                assert.ok(ratio >= 4.5,
                    `${name} on a ${row} row reads at ${ratio.toFixed(2)}:1, under the 4.5:1 small text needs`);
            }
        }
    }

    // The other three settings lists share the `li.selected` rule, so the same
    // pairing would arise on them the moment one of them drew a refusal. None
    // does: nothing writes `refused` onto their entries and no rule draws it.
    for (const list of ['settings-start', 'settings-options', 'settings-builder']) {
        assert.ok(!styleRules(indexHtml).some(rule => rule.selectors.some(selector =>
            selector.startsWith(`#${list} `) && selector.includes('.refused'))),
            `#${list} carries no refusal rule, so a row on it is never amber on green`);
    }
});


// --- Select more than one, and the clipboard ----------------------------------

/**
 * A shifted left press with Select was left unbound for exactly this: the
 * camera's table gives Select's plain left press to the orbit and takes no
 * shifted left press at all, so the selection can have it without anything
 * being taken away from the camera.
 */
test('a shifted left press with Select is the selection\'s, and comes before the camera\'s table', () => {
    const press = methodBody(mainSource, 'onCanvasPress');
    const marquee = press.indexOf('e.button === 0 && e.shiftKey && buildModeTool(this.builder) === SELECT_TOOL');
    assert.ok(marquee >= 0, 'the shifted press is read');
    assert.ok(marquee < press.indexOf('cameraGesture(e, tool)'), 'before the camera is asked');
    assert.ok(marquee > press.indexOf('gumballHit(this.gumball, e.clientX, e.clientY)'),
        'and after the gumball, whose handles are the edit in hand\'s');
    assert.match(press, /if \(this\.marquee\) return;/, 'and nothing else is taken while one is being drawn');
    assert.match(press, /travelled: false/);

    // Dragged it is a marquee; let go of where it began it is a shifted click.
    const release = methodBody(mainSource, 'onCanvasRelease');
    assert.match(release,
        /if \(drawn\.travelled\) this\.selectInMarquee\(screenRect\(drawn\.start, drawn\.at\)\);\s*else this\.toggleSelectionAt\(e\.clientX, e\.clientY\);/);
    assert.match(release, /if \(e\.type !== 'pointerup'\) return;/,
        'one cancelled or taken away selects nothing and lets go of nothing');

    const drag = methodBody(mainSource, 'onCanvasDrag');
    assert.match(drag, /travelledPast\(this\.marquee\.start, this\.marquee\.at, this\.marquee\.type\)/,
        'read past the same travel a click is told from an orbit by');
});

test('the marquee is measured against the placements as they stand on the canvas', () => {
    const inside = methodBody(mainSource, 'selectInMarquee');
    assert.match(inside, /marqueeIndices\(pickablePlacements\(this\.builder\), rect, project, \{ size: this\.terrain\.size \}\)/,
        'the same list a click is measured against');
    assert.match(inside, /selectPlacements\(this\.builder, reached\)/);
    assert.match(inside, /if \(answer\?\.confirm\) this\.confirmOpened\(\);/,
        'and an edit in hand is asked about first');

    assert.match(methodBody(mainSource, 'toggleSelectionAt'),
        /togglePlacementSelected\(this\.builder, this\.pickPlacementAt\(clientX, clientY\)\)/);
    assert.match(methodBody(mainSource, 'marqueeRect'), /if \(!this\.marquee\?\.travelled\) return null;/,
        'a press that has not travelled draws no rectangle');
});

test('every selected placement is outlined, and the marquee is drawn over everything', () => {
    const draw = methodBody(mainSource, 'drawBuildOverlay');
    assert.match(draw, /const many = manySelected\(this\.builder\) \? selectedPlacements\(this\.builder\) : null;/);
    assert.match(draw,
        /for \(const placement of many\) \{\s*strokeOutline\(ctx, this\.screenOutline\(placement, width, height\), CHOSEN_OUTLINE\);/,
        'each in the selection\'s own blue');

    const marquee = draw.indexOf('strokeMarquee(ctx, this.marqueeRect());');
    assert.ok(marquee >= 0, 'and the marquee is drawn');
    assert.ok(marquee > draw.indexOf('strokeGumball(ctx, this.gumball'),
        'over the gumball: it is a gesture on the screen rather than anything on the ground');
});

test('a drag of the selection is one step, and alt at the press leaves a copy behind', () => {
    const begin = methodBody(mainSource, 'beginGumballDrag');
    assert.match(begin, /if \(many != null && !SELECTION_HANDLE_IDS\.includes\(pressed\.handle\)\) return;/,
        'a handle a selection\'s gumball does not carry drags nothing');
    assert.match(begin, /if \(e\.altKey\) duplicateSelected\(this\.builder\);/);
    assert.match(begin, /run: many \? `gumball:\$\{e\.pointerId\}` : null,/,
        'and a run so every move of the drag is one step rather than one each');
    assert.match(begin, /centre: many \? \{ \.\.\.centre \} : null,/, 'from the middle it was grabbed by');

    assert.match(methodBody(mainSource, 'dragGumball'),
        /writeSelectedPlacements\(this\.builder, moved, drag\.run\)/);
    assert.match(methodBody(mainSource, 'endGumballDrag'), /if \(drag\.selection\) endBuildEditRun\(this\.builder\);/,
        'and letting go closes the step, so the next drag is one of its own');
});

test('the selection\'s keys are read on a canvas, and ahead of the history\'s', () => {
    const keys = methodBody(mainSource, 'onBuilderKey');
    const erase = keys.indexOf('isEraseSelectionKey(e.code)');
    const copy = keys.indexOf('isCopyKey(e)');
    const paste = keys.indexOf('isPasteKey(e)');
    const history = keys.indexOf('const step = historyKey(e);');
    assert.ok(erase >= 0 && copy >= 0 && paste >= 0 && history >= 0, 'all four are read');
    assert.ok(copy < history && paste < history,
        'the clipboard before the history, which also reads a modified key');
    assert.match(keys, /isEraseSelectionKey\(e\.code\) && !e\.ctrlKey && !e\.metaKey && !e\.shiftKey && !e\.altKey && !e\.repeat/,
        'and the key alone: a modified Delete belongs to whatever reads the modifier');

    assert.match(methodBody(mainSource, 'eraseSelection'), /eraseSelected\(this\.builder\) === 0/);
    assert.match(methodBody(mainSource, 'copySelection'), /copySelected\(this\.builder\) === 0/);
    const pasted = methodBody(mainSource, 'pasteSelection');
    assert.match(pasted, /middle: selectionCentre\(buildClipboard\(this\.builder\)\)/);
    assert.match(pasted, /const point = under \?\? \{ x: this\.buildCamera\.target\.x, z: this\.buildCamera\.target\.z \};/,
        'over the sky a paste lands on what the view is looking at, which is always on the canvas');
    assert.match(methodBody(mainSource, 'movedForPaste'), /snapRoad\(moved, this\.builder\.placements\)\?\.placement \?\? moved/,
        'and a pasted road snaps as a placed one does');
});

test('a row of the selection\'s panel writes every member, and its two answers are wired', () => {
    const apply = methodBody(mainSource, 'applyDockValue');
    // The row that moved and no other: the holder a selection's panel is drawn
    // from reads the first member's values, so the whole of it would put every
    // other member on the first one's figures for every shared row.
    assert.match(apply, /if \(kind === DOCK_SELECTION\) \{\s*if \(reviseSelected\(this\.builder, \{ \[name\]: holder\.config\[name\] \}, `selection:\$\{name\}`\)\)/);

    const action = methodBody(mainSource, 'onDockAction');
    assert.match(action, /if \(id === DOCK_DUPLICATE\.id\) \{\s*if \(duplicateSelected\(this\.builder\) > 0\)/);
    assert.match(action, /if \(id === DOCK_ERASE_SELECTION\.id\) \{\s*if \(eraseSelected\(this\.builder\) > 0\)/);
});

// --- A world\'s own settings ---------------------------------------------------

test('the WORLD section writes the conditions, and only a sea level draws the canvas again', () => {
    const apply = methodBody(mainSource, 'applyDockValue');
    assert.match(apply, /const sea = buildConditions\(this\.builder\)\.seaLevel;\s*setWorldConditions\(this\.builder, holder\.config, `conditions:\$\{name\}`\);\s*if \(buildConditions\(this\.builder\)\.seaLevel !== sea\) this\.redrawCanvas\(\);/,
        'the sea is ground; the other four are read when the world is flown');
});

test('the world being flown sets the fog, the weather and the day, and the panel says which rows it set', () => {
    const applied = methodBody(mainSource, 'applyWorldConditions');
    assert.match(applied, /flownWeather\(named, currentOption\(this\.settings, WEATHER_OPTION\)\)/);
    assert.match(applied, /flownFog\(named, currentOption\(this\.settings, FOG_OPTION\)\)/);
    assert.match(applied, /this\.applyWorldDay\(named\)/);
    assert.match(applied, /if \(buildModeDrawing\(this\.builder\)\) \{\s*this\.sky\.setFogDensity\(CANVAS_FOG\);/,
        'and a canvas looks at its world through the builder\'s own fog, not the world\'s');

    const day = methodBody(mainSource, 'applyWorldDay');
    assert.match(day, /if \(!Object\.hasOwn\(named, 'hour'\) && !Object\.hasOwn\(named, 'dayTurns'\)\) \{/,
        'a world naming neither leaves the day exactly as it is');
    assert.match(day, /if \(this\.worldDay === key\) return;/,
        'and one that does is applied once, so the day runs on rather than being reset under the flight');

    assert.match(mainSource, /holdWorldFields\(this\.settings, this\.worldConditions\(\)\)/,
        'the conditions themselves, so each held row is drawn reading what the world set it to; read off the '
        + 'source rather than the method, whose parameters carry a brace methodBody cannot read past');

    assert.match(methodBody(mainSource, 'worldConditions'), /if \(isRunning\(this\.run\)\) return \{\};/,
        'a game mode brings its own world, so the panel\'s world has nothing to say about it');
});

test('the world\'s own sea is in the ground a flight is drawn from, and in the key that rebuilds it', () => {
    assert.match(methodBody(mainSource, 'buildWorld'),
        /elements: withSeaLevel\(editorPlacements\(this\.editor\), this\.worldConditions\(\)\)/);
    assert.match(methodBody(mainSource, 'flightWorldKey'), /conditions: this\.worldConditions\(\)/,
        'so a condition changed is a world rebuilt');
});

/**
 * A row held by something other than the pilot is dimmed, on every screen that
 * can draw one. `MenuList.render` turns `entry.locked` into the class, so the
 * lists a held row can reach are decided by which groups come back locked -
 * which is read here by locking everything that can be locked rather than by
 * trusting a list written down once. Each group's list is the one `main.js`
 * filters that group's entries into:
 *
 *   start      `#settings-start`        a world's own start point, through
 *                                      `holdStartFields`, and the runway box a
 *                                      start that rolls out of one holds
 *   options    `#settings-options`      the world being flown, through
 *                                      `holdWorldFields`
 *   autoAccept `#builder-settings-auto` a moment's box `ALL` holds, through
 *                                      `isMomentLocked`
 *
 * The element editor is the fourth, and locks a row by its gate rather than by
 * a group, so it is named outright.
 */
const LOCKED_ROW_LISTS = {
    [START_GROUP]:        '#settings-start',
    [OPTION_GROUP]:       '#settings-options',
    [AUTO_ACCEPT_GROUP]:  '#builder-settings-auto'
};

const GATED_ROW_LIST = '#element-editor-menu';

/** The groups of a screen's entries that come back locked once everything is held. */
function lockedGroups(entries) {
    return [...new Set(entries.filter(entry => entry.locked === true).map(entry => entry.group))];
}

test('every list a held row can be drawn into is dimmed', () => {
    // The settings panel: a world's start point, a world's own conditions, and
    // the runway box a takeoff holds, all held at once.
    const settings = createSettingsState();
    holdStartFields(settings, { at: [0, 0], heading: 95, heightFeet: 2600 }, 2732);
    holdWorldFields(settings, { [FOG_OPTION]: 1.5, [WEATHER_OPTION]: 'stormy' });
    settings.values.startMode = START_TAKEOFF;
    syncSettingsEntries(settings);

    // The builder's own settings: `ALL` holding each moment's box on.
    const builder = createBuilderSettingsState();
    builder.values[AUTO_ACCEPT_ALL_OPTION] = true;
    syncBuilderSettingsEntries(builder);

    const held = [...lockedGroups(settings.entries), ...lockedGroups(builder.entries)];
    assert.ok(held.length > 0, 'holding every row that can be held should lock some of them');

    // A group that locks a row and has no list named for it is a screen whose
    // held rows would ship undimmed, so it fails here rather than there.
    const undeclared = held.filter(group => LOCKED_ROW_LISTS[group] == null);
    assert.deepEqual(undeclared, [],
        'a group that can carry a held row needs its list in LOCKED_ROW_LISTS and in the dim rule');

    const wanted = [...new Set([...held.map(group => LOCKED_ROW_LISTS[group]), GATED_ROW_LIST])]
        .map(list => `${list} li.locked`)
        .sort();

    const dimmed = styleRules(indexHtml).find(rule =>
        rule.selectors.some(selector => selector.endsWith('li.locked')) && /opacity:\s*0\.6/.test(rule.body));
    assert.ok(dimmed, 'index.html should dim a held row');
    assert.deepEqual([...dimmed.selectors].sort(), wanted,
        'the dim rule should name every list a held row can be drawn into, and no other');

    // And each list it names is a list the page actually draws, so a renamed
    // one is caught here rather than read as a rule that does nothing.
    for (const list of Object.values(LOCKED_ROW_LISTS)) {
        assert.match(mainSource,
            new RegExp(`new MenuList\\(\\s*document\\.getElementById\\('${list.slice(1)}'\\)`),
            `${list} should be a menu list main.js draws into`);
    }
});
