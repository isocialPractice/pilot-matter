/**
 * The sculpt group - the tile that is a group of tools, its brush, its rows in
 * the dock, and Raise and lower, the tool the rest are measured against.
 *
 * The arithmetic is pure and is imported directly: what a brush's profile
 * comes to, what a stroke's region covers, and what a stroke does to a field.
 * The session's side - which tool is live, the flyout, what the dock shows and
 * what a stroke is committed as - is driven through `js/build-mode.js` the way
 * a canvas drives it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    SCULPT_TYPE, SCULPT_TOOLS, SCULPT_TOOL_IDS, SCULPT_GROUPS, SCULPT_GESTURES, SCULPT_BRUSH, SCULPT_BRUSH_ROWS,
    SCULPT_FALLOFFS, SCULPT_FULL_SHARE, BUILT_SCULPT_TOOLS, DEFAULT_SCULPT_TOOL, FLATTEN_TOOL, FLATTEN_LEVELS,
    SCULPT_REGION, SCULPT_REGION_ROWS, SCULPT_REGION_SHAPES, SCULPT_REGION_GESTURE, GROUND_STEP,
    sculptTool, isSculptToolId, sculptToolBuilt, sculptGesture, sculptRanges, sculptConfig, isSculpt,
    sculptRings, sculptStamp, sculptSpacing, sculptStroke, sculptPoints, sculptFirstPoint, sculptCanvasPoints,
    sculptRegion, sculptRegionEdge, sculptEdgeShown, sculptHills, sculptRaindrops,
    reshapeSculpt, pressedStrength, flattenLevel, applySculpt
} from '../js/environment/sculpt.js';
import {
    SCULPT_HEADING, sculptToolArt, sculptToolName, sculptFlyoutTools, sculptGroupCards, sculptTileMark,
    sculptPanelRows, sculptRowsHeading, brushKeyStep, stepSculptBrush, BRUSH_KEY_SMALLER, BRUSH_KEY_LARGER, TOOL_FLYOUT_MARK,
    flyoutMenuStep, FLYOUT_MENU_ORIENTATION,
    FLYOUT_HOLD_MS, LEVEL_PICK_ACTION, levelPickAction
} from '../js/sculpt.js';
import {
    SCULPT_TOOL, BUILD_TOOLS, BUILT_TOOLS, isSculptTool, isStrokeTool, toolBrush, strokeStamp, strokeStep,
    STROKE_SAMPLE_PIXELS, buildTool, toolModes
} from '../js/build-tools.js';
import { modeType } from '../js/mode-types.js';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, buildSculptTool, chooseSculptTool,
    sculptFlyoutOpen, toggleSculptFlyout, closeSculptFlyout, buildSculptSection, openSculptSection,
    sculptValues, setSculptValues, laySculptStroke, laySculptRegion, sculptGestureLive, layStroke, sculptBrushLive, strokeValues, setStrokeValues,
    buildDraft, acceptDraft, cancelDraft, builtPlacements, committedPlacements, buildSelection, drawIntoSelection,
    selectPlacement, pickedIndex, reviseDraft, canUndoBuild, undoBuild,
    holdSelect, selectHeld, releaseSelect,
    eyeDropperArmed, levelPickArmed, toggleEyeDropper, dropEyeDropper, takeEyeDropperColor, takeLevelPick, LEVEL_PICK
} from '../js/build-mode.js';
import {
    dockContent, DOCK_SCULPT, sculptSection, SCULPT_BRUSH_SECTION, SCULPT_TOOL_SECTION,
    panelRanges, draftHolderFor, strokeHolderFor, strokeRanges
} from '../js/build-panel.js';
import { buildEnvironment, getEnvironment } from '../js/environment/presets.js';
import { createField, applyBase, fieldX, fieldZ } from '../js/environment/elements.js';
import {
    footprintWeight, placeFootprint, framePoint, FEATHER_PROFILES, FEATHER_SHARE, featherProfile, featherFor
} from '../js/environment/footprints.js';
import { bearingToDirection } from '../js/units.js';
import { createBuildCamera } from '../js/build-camera.js';
import { placementReach } from '../js/build-select.js';
import { gumballKind, GUMBALL_FLAT } from '../js/gumball.js';
import { readEnvironmentDocument, environmentDocument, placementTypes, ENVIRONMENT_FORMAT, ENVIRONMENT_VERSION } from '../js/environment-file.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * The module read as text, for the comments that say which of the brush's
 * figures the sampling floors. What a comment claims is not reachable from the
 * exports, and that claim has been wrong twice.
 */
const sculptSource = readFileSync(fileURLToPath(new URL('../js/environment/sculpt.js', import.meta.url)), 'utf8');

/** Any of the builder's modules read as text, for what is written in it rather than exported from it. */
const source = name => readFileSync(fileURLToPath(new URL(`../js/${name}`, import.meta.url)), 'utf8');

/** A page of the documentation site read as text, for a figure it states about the group. */
const page = name => readFileSync(fileURLToPath(new URL(`../${name}`, import.meta.url)), 'utf8');

/** A canvas opened the way the builder opens one, with Sculpt live. */
function onCanvas(tool = SCULPT_TOOL) {
    const state = createBuildState();
    openBuildMode(state);
    beginCanvas(state, 'blank-canvas');
    chooseBuildTool(state, tool);
    return state;
}

/** A flat field to sculpt, so every height read off it is the stroke's own. */
function flatField() {
    const field = createField({ size: 16000, segments: 200 });
    field.height.fill(0);
    return field;
}

/** The height a flat field reads at a canvas point after a stroke. */
function heightAt(field, x, z) {
    let best = null;
    for (let i = 0; i < field.count; i++) {
        const dx = fieldX(field, i) - field.originX - x;
        const dz = fieldZ(field, i) - field.originZ - z;
        const away = Math.hypot(dx, dz);
        if (best == null || away < best.away) best = { away, height: field.height[i] };
    }
    return best.height;
}

// --- The group ------------------------------------------------------------------------

test('Sculpt is a palette tile that is a group of tools, after Extrude and built', () => {
    assert.equal(SCULPT_TOOL, 'sculpt');
    assert.equal(isSculptTool(SCULPT_TOOL), true);
    assert.equal(isSculptTool('extrude'), false);
    assert.equal(buildTool(SCULPT_TOOL).element, SCULPT_TYPE);
    assert.equal(buildTool(SCULPT_TOOL).heading, SCULPT_HEADING);
    assert.equal(buildTool(SCULPT_TOOL).mindsLasso, true, 'so a stroke is clipped to a lasso like every other');
    assert.ok(BUILT_TOOLS.includes(SCULPT_TOOL));
    assert.equal(BUILD_TOOLS.findIndex(tool => tool.id === SCULPT_TOOL) - BUILD_TOOLS.findIndex(tool => tool.id === 'extrude'), 1);
});

test('it draws by dragging a stroke, as the cover tool and Free Paint do', () => {
    assert.equal(isStrokeTool(SCULPT_TOOL), true);
    // Its brush is the stroke's own configuration rather than a pixel brush,
    // so `toolPlacement` keeps it: nothing is subtracted here.
    assert.deepEqual(toolBrush(buildTool(SCULPT_TOOL)), {});
    // And the stamp is read off the brush with the scale ignored, since a
    // landscape brush is a radius on the ground.
    const near = strokeStamp(buildTool(SCULPT_TOOL), { radius: 400, falloff: 'smooth' }, 1);
    const far  = strokeStamp(buildTool(SCULPT_TOOL), { radius: 400, falloff: 'smooth' }, 27);
    assert.deepEqual(near, far, 'the same brush is the same stamp however far off the camera stands');
    assert.equal(near.width, 800);
});

test('every tool declares its group, its gesture and a mode type, and only the built ones are drawn', () => {
    const groups = SCULPT_GROUPS.map(group => group.id);
    assert.deepEqual(groups, ['shape', 'carve', 'weather', 'region']);
    for (const tool of SCULPT_TOOLS) {
        assert.ok(groups.includes(tool.group), `${tool.id} folds under a group the panel draws`);
        assert.ok(SCULPT_GESTURES.includes(tool.gesture), `${tool.id} names a gesture`);
        assert.equal(tool.label, tool.label.toUpperCase(), `${tool.id} is named the way the panels are`);
        assert.ok(Object.isFrozen(tool), `${tool.id} cannot be rewritten by whoever reads it`);
    }
    assert.deepEqual(toolModes(SCULPT_TOOL).map(modeType), SCULPT_TOOL_IDS.map(id => `Sculpt terrain<${id}>`));
    assert.equal(isSculptToolId('raise'), true);
    assert.equal(isSculptToolId('hammer'), false);
    assert.equal(sculptGesture('raise'), 'brush');
    assert.equal(sculptGesture('hammer'), null);
});

// A card that does nothing is a card that does nothing with a picture on it.
test('today the group offers six shaping tools, one carving tool, four weathering ones and four region ones', () => {
    const drawn = ['raise', 'smooth', 'flatten', 'terrace', 'pinch', 'smudge', 'dig', 'noise', 'thermal',
        'hydraulic', 'dunes', 'hills', 'plateau', 'coastline', 'copy'];
    assert.deepEqual(BUILT_SCULPT_TOOLS, drawn);
    assert.equal(DEFAULT_SCULPT_TOOL, 'raise');
    assert.equal(FLATTEN_TOOL, 'flatten');
    for (const id of drawn) assert.equal(sculptToolBuilt(id), true, `${id} is drawn`);
    // Slope is the one shaping tool still undrawn, and it is a line rather than
    // a brush - which is why the shape group's cards skip over it.
    assert.equal(sculptToolBuilt('slope'), false);
    // Every tool declared with the region gesture is now drawn, Hydraulic
    // erosion and Copy ground having been the last two; the region group's own
    // two that are left - Stamps and Grade to a road - are a click and a pick
    // rather than a drag that spans a shape.
    for (const tool of SCULPT_TOOLS) {
        if (tool.gesture === SCULPT_REGION_GESTURE) assert.equal(sculptToolBuilt(tool.id), true, `${tool.id} is drawn`);
    }
    assert.equal(sculptToolBuilt('stamps'), false);
    assert.equal(sculptToolBuilt('grade'), false);
    assert.equal(sculptToolBuilt('hammer'), false);
    assert.deepEqual(sculptFlyoutTools().map(tool => tool.id), drawn);
    assert.deepEqual(sculptGroupCards().map(group => group.id), ['shape', 'carve', 'weather', 'region'],
        'every group now has something built in it');
    assert.deepEqual(sculptGroupCards().map(group => group.tools.length), [6, 1, 4, 4]);
    // Handed a wider list, the flyout and the cards draw it - which is what
    // lets a tool be tried before it joins the shipped list.
    const all = SCULPT_TOOL_IDS;
    assert.deepEqual(sculptGroupCards('raise', all).map(group => group.id), ['shape', 'carve', 'weather', 'region']);
    assert.deepEqual(sculptFlyoutTools('raise', all).map(tool => tool.id), SCULPT_GROUPS.flatMap(
        group => SCULPT_TOOLS.filter(tool => tool.group === group.id).map(tool => tool.id)
    ), 'in the order the groups run');
});

/**
 * `FLATTEN_TOOL` carries a docstring saying it is declared so that neither of
 * the two places outside the group reaching Flatten's panel restates the
 * string - the dock's offer to pick the level, and the session that arms the
 * picker. The session was the one that did: `takeLevelPick` read
 * `sculptRanges('flatten')` in a module that imports the constant and uses it
 * two functions above. Nothing failed, since both spelt the same word; what
 * was wrong is that a docstring claimed something its own module disproved, so
 * a reader who trusted it stopped looking for the literal.
 *
 * The three writes left are all in `js/environment/sculpt.js`, and only one of
 * them is forced: the tool's own `id` is declared above the constant and cannot
 * read it. `BUILT_SCULPT_TOOLS` is declared below it and could - a `const`
 * already initialized has no dead zone left - and keeps its literal by choice,
 * because that list is a row of ids that read alike and `'raise'` is a literal
 * in it as well. The third is the constant's own declaration. So this count is
 * three rather than two, and a reader who notices that the built list could
 * read the constant is right: the answer is in the constant's docstring and not
 * in an assertion telling them it cannot.
 */
test('the tool\'s id is written where it is declared and read through the constant everywhere else', () => {
    // The comments come off first. What is being counted is the writes, and a
    // comment naming the literal - this one, or the docstring over the
    // constant, which quotes the line that was wrong - is a description of
    // them rather than one of them.
    const code = name => source(name).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
    const declared = code('environment/sculpt.js');
    assert.equal([...declared.matchAll(/'flatten'/g)].length, 3,
        'the id above the constant, the built list below it that keeps its literal to read alike, and the '
        + 'constant itself - and nothing else in the module it is declared in');
    assert.match(declared, /id: 'flatten',/);
    assert.match(declared, /export const BUILT_SCULPT_TOOLS = Object\.freeze\(\[[^\]]*'flatten'[^\]]*\]\);/);
    assert.match(declared, /export const FLATTEN_TOOL = 'flatten';/);

    // The modules that reach Flatten from outside the group. The extrusion's
    // own `flatten` range is a different thing with the same name and lives in
    // `js/extrude.js`, which is why this is asked of these three rather than
    // of the whole of `js/`.
    for (const name of ['build-mode.js', 'build-panel.js', 'sculpt.js']) {
        assert.doesNotMatch(code(name), /'flatten'/,
            `js/${name} should reach the tool through FLATTEN_TOOL rather than restating its id`);
    }
    assert.match(code('build-mode.js'), /const range = sculptRanges\(FLATTEN_TOOL\)\.level;/,
        'the range the picked height is held to among them');
});

test('each tool has a mark of its own, and the tile shows the tool chosen', () => {
    assert.equal(sculptToolArt('raise'), 'assets/builder/sculpt-raise.svg');
    assert.equal(sculptToolArt('hammer'), null);
    assert.equal(sculptToolName('raise'), 'Raise and lower');
    assert.equal(sculptToolName('hammer'), '');
    assert.equal(sculptTileMark('raise'), 'assets/builder/sculpt-raise.svg');
    assert.equal(sculptTileMark('smooth', ['raise', 'smooth']), 'assets/builder/sculpt-smooth.svg',
        'whichever tool was chosen, so the tile says what a press on it would draw with');
    assert.equal(sculptTileMark('canyon'), 'assets/builder/sculpt-raise.svg', 'a tool that is not drawn falls back to the first');
    assert.equal(TOOL_FLYOUT_MARK, 'assets/builder/tool-flyout.svg');
    assert.ok(FLYOUT_HOLD_MS > 250 && FLYOUT_HOLD_MS < 800, 'long enough not to read a click as a hold, short enough to answer');
});

// --- The brush ------------------------------------------------------------------------

test('the brush is four rows, and a tool adds its own after them', () => {
    assert.deepEqual(SCULPT_BRUSH_ROWS, ['radius', 'strength', 'falloff', 'spacing']);
    assert.deepEqual(Object.keys(sculptRanges('raise')), [...SCULPT_BRUSH_ROWS, 'height']);
    assert.deepEqual(Object.keys(sculptRanges('smooth')), SCULPT_BRUSH_ROWS, 'a tool that declares none shows the brush alone');
    assert.deepEqual(sculptRanges('hammer'), {}, 'and a name that is no tool shows nothing');
    // A gesture that is declared and not built takes the brush, which is what
    // every tool took before the region gesture was written.
    assert.deepEqual(Object.keys(sculptRanges('canyon')), SCULPT_BRUSH_ROWS);

    const { brush, own } = sculptPanelRows('raise');
    assert.deepEqual(Object.keys(brush), SCULPT_BRUSH_ROWS);
    assert.deepEqual(Object.keys(own), ['height']);
    assert.deepEqual(Object.keys(sculptPanelRows('smooth').own), []);
});

/**
 * A region is drawn by a drag that spans one rather than by a brush swept along
 * a path, so the radius and the spacing have nothing to say about it and are
 * not on its panel at all - and the shape it is filled with, and the band at
 * its edge, are not on a brush's.
 */
test('a region tool is four rows too, and two of them are not the brush\'s', () => {
    assert.deepEqual(SCULPT_REGION_ROWS, ['shape', 'edge']);
    assert.deepEqual(SCULPT_REGION_SHAPES, ['ellipse', 'rectangle', 'free', 'triangle']);
    assert.equal(SCULPT_REGION.shape.default, 'ellipse', 'a landform is round more often than it is square');

    assert.deepEqual(Object.keys(sculptRanges('hills')),
        ['shape', 'edge', 'strength', 'falloff', 'count', 'height', 'width', 'seed']);
    assert.deepEqual(Object.keys(sculptRanges('dig')),
        ['shape', 'strength', 'falloff', 'depth', 'slope', 'water', 'waterDepth'],
        'and a tool that measures its own band carries no EDGE row');

    const { brush, own } = sculptPanelRows('dig');
    assert.deepEqual(Object.keys(brush), ['shape', 'strength', 'falloff']);
    assert.deepEqual(Object.keys(own), ['depth', 'slope', 'water', 'waterDepth']);
    assert.equal(sculptRowsHeading('dig'), 'REGION');
    assert.equal(sculptRowsHeading('raise'), 'BRUSH');
    assert.equal(sculptRowsHeading('hammer'), 'BRUSH', 'and a name that is no tool reads as the brush');

    // The three that measure their own band, and the four that read the row.
    for (const id of ['dig', 'plateau', 'coastline']) assert.equal(sculptEdgeShown(id), false, id);
    for (const id of ['hills', 'dunes', 'hydraulic', 'copy']) assert.equal(sculptEdgeShown(id), true, id);
    assert.equal(sculptEdgeShown('raise'), false, 'a brush tool has no region band at all');
    assert.equal(sculptEdgeShown('hammer'), false);

    // Every row of both sets is gated on the gesture it belongs to, which is
    // what a reader of the row needs and the guard on a tool whose gesture
    // changes - `sculptRanges` is what keeps it off the panel.
    assert.deepEqual(SCULPT_BRUSH.radius.when, { 'ctx.gesture': 'brush' });
    assert.deepEqual(SCULPT_REGION.shape.when, { 'ctx.gesture': 'region' });
    assert.deepEqual(SCULPT_REGION.edge.when, { 'ctx.edge': true },
        'the band asks whether the tool reads the row, so it is live on a region picked by Select too');
});

/**
 * The band at a region's edge is the landform for three of the five, which is
 * why those three carry no row for it: a wall that is 300 units deep at 45
 * degrees runs 300 units in, and a second row saying how far it runs would be a
 * second row to disagree with.
 */
test('the band at a region\'s edge is the EDGE row, or the figure the tool measures itself', () => {
    assert.equal(sculptRegionEdge('hills', { edge: 250 }), 250);
    assert.equal(sculptRegionEdge('hills', {}), SCULPT_REGION.edge.default, 'the declaration fills in for a region that names none');
    assert.equal(sculptRegionEdge('hills', { edge: -40 }), 0, 'and never a band that runs backwards');

    // A 45 degree wall runs in as far as it is deep; a 60 degree one runs in by
    // the depth over the tangent, which is a shorter run and a steeper wall.
    assert.equal(Math.round(sculptRegionEdge('dig', { depth: 300, slope: 45 })), 300);
    assert.equal(Math.round(sculptRegionEdge('dig', { depth: 300, slope: 60 })), 173);
    assert.equal(Math.round(sculptRegionEdge('dig', { depth: 300, slope: 45, edge: 20 })), 300, 'the row is not read for such a tool');

    assert.equal(sculptRegionEdge('coastline', { beach: 600 }), 600, 'a coastline\'s band is the beach it was asked for');

    // A plateau's is the two slopes end to end: a quarter of a 400 unit rise up
    // a 20 degree scree, and the rest of it up a 70 degree wall.
    const band = sculptRegionEdge('plateau', { height: 400, wall: 70, scree: 20, apron: 0.25 });
    assert.equal(Math.round(band), Math.round(100 / Math.tan(20 * Math.PI / 180) + 300 / Math.tan(70 * Math.PI / 180)));
    assert.ok(band > sculptRegionEdge('plateau', { height: 400, wall: 70, scree: 20, apron: 0 }),
        'and an apron of nothing is the wall alone, which is the shortest run');
});

/**
 * The region a drag comes to: the chosen shape filled with the box the drag
 * spanned, carrying the band and the profile its rows describe.
 */
test('a region gesture draws one of four shapes, carrying the band and the profile its rows name', () => {
    const drag = [{ x: -400, z: -400 }, { x: 400, z: 400 }];

    const pit = sculptRegion('dig', drag, { shape: 'rectangle', depth: 300, slope: 45, falloff: 'linear' });
    assert.equal(pit.kind, 'rect');
    assert.equal(pit.width, 800);
    assert.equal(Math.round(pit.feather), 300, 'the wall is the band, and the band is the footprint\'s feather');
    assert.equal(pit.profile, 'linear');

    const round = sculptRegion('hills', drag, { shape: 'ellipse', edge: 120 });
    assert.equal(round.kind, 'ellipse');
    assert.equal(round.feather, 120);
    assert.equal(round.profile, 'smooth', 'the declaration fills in for a region naming no profile');

    assert.equal(sculptRegion('hills', drag, { shape: 'polygon' }).kind, 'ellipse',
        'a shape the row does not offer reads as the declaration');
    assert.equal(sculptRegion('hills', [{ x: 0, z: 0 }, { x: 4, z: 4 }], {}), null,
        'and a drag a few units across is a slip of the pointer rather than a region');
    assert.equal(sculptRegion('hammer', drag, {}), null, 'as is a name that is no tool');

    // `shift` once the drag is under way keeps a box square, which is what it
    // means for every shape the builder draws.
    const square = sculptRegion('hills', [{ x: 0, z: 0 }, { x: 900, z: 300 }], { shape: 'rectangle' }, { square: true });
    assert.equal(square.width, 900);
    assert.equal(square.depth, 900);
});

test('the radius is in world units and is held to one sample of the ground', () => {
    assert.equal(GROUND_STEP, 80);
    assert.equal(SCULPT_BRUSH.radius.low, GROUND_STEP, 'a brush narrower than a sample reaches none at full strength');
    assert.equal(sculptConfig({ tool: 'raise', config: { radius: 10 } }).radius, GROUND_STEP);
    assert.equal(sculptConfig({ tool: 'raise', config: { radius: 'wide' } }).radius, SCULPT_BRUSH.radius.default,
        'and a figure that is no number reads as the declaration');
    assert.equal(sculptConfig({ tool: 'raise', config: { radius: 640 } }).radius, 640);
});

test('SPACING is gated on the gesture, since a click has no path to space readings along', () => {
    assert.deepEqual(SCULPT_BRUSH.spacing.when, { 'ctx.gesture': 'brush' });
    assert.ok(SCULPT_BRUSH.spacing.high <= 1, 'and never above 1, where the dabs would separate');
    assert.equal(sculptSpacing({ radius: 800, spacing: 0.25 }), 200);
    assert.equal(sculptSpacing({ radius: 160, spacing: 0.05 }), GROUND_STEP, 'never less than a sample of the ground');
    assert.equal(sculptSpacing({ radius: 800 }), 200, 'the declaration fills in for a brush that names none');
});

/**
 * `SPACING` was a row that read back and did nothing: it stepped, typed, saved
 * into the file and was written onto the stroke, and three Smudge drags at 5%,
 * 25% and 100% left ground 0.00 units apart, because the drag was gathered by
 * `STROKE_SAMPLE_PIXELS` - a flat 6 **screen** pixels - and `sculptSpacing` had
 * no caller in `js/` at all. `strokeStep` is the caller, and it is what the
 * ribbed smear came of: a path gathered by the camera is as coarse in world
 * units as the zoom makes it.
 */
test('a brush\'s stroke is gathered at its own SPACING, and a tool with no spacing row at the flat pixel step', () => {
    const brush = buildTool(SCULPT_TOOL);
    // A distance on the ground - 100 units for the brush as it opens - turned
    // into the pixels it comes to at the scale under the press.
    assert.equal(sculptSpacing({ radius: 400, spacing: 0.25 }), 100);
    assert.equal(strokeStep(brush, { radius: 400, spacing: 0.25 }, 1), 100, 'a unit a pixel in close, 100 pixels');
    assert.equal(strokeStep(brush, { radius: 400, spacing: 0.25 }, 25), 4, 'and 25 units a pixel out, four');
    assert.equal(strokeStep(brush, { radius: 400, spacing: 1 }, 25), 16, 'a wider spacing is a longer step');
    assert.equal(strokeStep(brush, { radius: 400, spacing: 0.05 }, 25), GROUND_STEP / 25,
        'floored at one sample of the ground, as `sculptSpacing` floors it');
    assert.equal(strokeStep(brush, { radius: 400, spacing: 0.25 }, 1e6), 1,
        'and never closer than a screen pixel, two readings a pixel apart being two readings of one place');

    // The cover tools, Free Paint and Erase declare no spacing, so there is no
    // distance on the ground for their strokes to be walked at.
    assert.equal(STROKE_SAMPLE_PIXELS, 6);
    for (const id of BUILT_TOOLS.filter(id => isStrokeTool(id) && !isSculptTool(id))) {
        assert.equal(strokeStep(buildTool(id), { size: 25 }, 25), STROKE_SAMPLE_PIXELS, `${id} keeps the pixel step`);
    }
    assert.equal(strokeStep(buildTool('select'), {}, 1), null, 'and a tool that draws no strokes has no step');
    assert.equal(strokeStep(null, {}, 1), null);
});

test('the sampling floors two of the brush\'s rows, and no comment about the gathering claims a third floor', () => {
    // The radius and the spacing step, measured: a brush under a sample reads
    // as a sample, and a step under one is walked a sample at a time.
    assert.equal(sculptConfig({ tool: 'raise', config: { radius: 1 } }).radius, GROUND_STEP);
    assert.equal(sculptSpacing({ radius: GROUND_STEP, spacing: 0.25 }), GROUND_STEP);
    assert.equal(sculptSpacing({ radius: 100, spacing: 0.25 }), GROUND_STEP, 'the default spacing of a 100 unit brush');
    const narrow = sculptRings(GROUND_STEP);
    assert.ok(narrow.reach - narrow.full < GROUND_STEP,
        'while the band is a share of the radius and may be narrower than a sample, being floored by nothing');

    // An exhaustive claim in those comments has now been wrong twice - first
    // that the band was floored at the sampling, then that the radius was the
    // only figure that was. Both sentences name the two rows that are floored
    // and claim nothing about the rest of the brush.
    assert.doesNotMatch(sculptSource, /nothing else about the brush is measured against it/,
        'the first wording, which `sculptSpacing` contradicts further down');
    assert.doesNotMatch(sculptSource, /only figure the sampling sets/, 'and the same claim in the `radius` row');
    const docstring = sculptSource.slice(0, sculptSource.indexOf('export const GROUND_STEP'));
    assert.match(docstring, /sculptSpacing/, 'the step is named where the figure is declared');

    // A third wrong claim, from the release that made the step live: the flat
    // pixel step introduced itself as the closest a stroke is ever gathered, a
    // figure the gathering never reads. Measured, a sculpt brush at the fine
    // end of the row is gathered at 3.2 pixels, under the 6 that sentence
    // called a floor - the floors are a screen pixel and one sample of the
    // ground, and both are stated where they are declared.
    assert.doesNotMatch(source('build-tools.js'), /the closest a stroke is ever gathered/,
        '`STROKE_SAMPLE_PIXELS` is the step for the tools with no spacing row, and no floor under the ones that have one');
    assert.equal(strokeStep(buildTool(SCULPT_TOOL), { radius: 400, spacing: 0.05 }, 25).toFixed(1), '3.2');

    // And `nearestOnPath` read that same floor as a ceiling, which is the end of
    // the row the teeth would be shortest at rather than tallest.
    assert.doesNotMatch(sculptSource, /a sample of the ground at its coarsest/,
        'the gathering is a sample of the ground at its finest, and a whole brush radius at the top of the row');
});

/**
 * The premise the rule above `SCULPT_PASSES` rests on, and the reason no pass
 * holds a figure of its own: a clamp into the row's own bounds, or a fallback
 * for a figure that cannot be missing, is arithmetic that never runs. The
 * release that built the five brush tools made a principle of taking two such
 * guards out and added five more in the same diff, so the check belongs here -
 * once, where the resolving happens - rather than being restated in each pass.
 */
test('every figure a pass reads arrives finite and inside its own row, whatever the stroke carried', () => {
    const nonsense = [undefined, null, 'wide', NaN, Infinity, -Infinity, {}, [], -99999, 99999];
    for (const tool of SCULPT_TOOLS) {
        const rows = Object.entries(sculptRanges(tool.id)).filter(([, range]) => range.kind === 'scalar');
        assert.ok(rows.length > 0, `${tool.id} declares at least the brush's scalars`);
        for (const asked of nonsense) {
            const filled = sculptConfig({
                tool: tool.id, config: Object.fromEntries(rows.map(([name]) => [name, asked]))
            });
            for (const [name, range] of rows) {
                const value = filled[name];
                assert.ok(Number.isFinite(value), `${tool.id}'s ${name} is a number, not ${String(asked)}`);
                assert.ok(value >= range.low && value <= range.high,
                    `${tool.id}'s ${name} is inside [${range.low}, ${range.high}], not ${value}`);
            }
        }
    }

    // The bounds the passes lean on, now that none of them holds a figure of
    // its own. Each of these was a guard inside a pass until this release, and
    // the row is where it lives instead.
    assert.ok(sculptRanges('terrace').bench.low > 0, 'a bench of nothing would divide the climb by nothing');
    assert.ok(sculptRanges('terrace').sharpness.low >= 0 && sculptRanges('terrace').sharpness.high <= 1,
        'and a sharpness outside nothing-to-one is a riser outside the bench');
    assert.equal(sculptRanges('noise').scale.low, GROUND_STEP, 'a lattice finer than the field cannot be asked for');
    assert.ok(sculptRanges('noise').octaves.low >= 1, 'an octave count of nothing is noise that does nothing');
    assert.ok(sculptRanges('pinch').sharpen.low > 0, 'a sharpen of nothing is a tool that does nothing');
    assert.ok(sculptRanges('thermal').passes.low >= 1, 'a pass count of nothing is slumping that never runs');
    assert.ok(sculptRanges('thermal').repose.low > 0, 'an angle of nothing slumps the ground the angle allows');
    assert.ok(sculptRanges('thermal').repose.high < 90, 'and 90 degrees is a tangent of infinity');

    // The one thing a row cannot say is that a count is whole: `step: 1` is
    // what the panel steps by and nothing `resolveRange` keeps, so a file may
    // carry a fraction inside the bounds and the pass rounds it itself.
    assert.equal(sculptConfig({ tool: 'thermal', config: { passes: 4.2 } }).passes, 4.2);
    assert.equal(sculptConfig({ tool: 'noise', config: { octaves: 4.2 } }).octaves, 4.2);
    const brush = { radius: 1600, strength: 1, falloff: 'linear', repose: 10 };
    const fraction = rampField(20);
    const whole = rampField(20);
    sculptAt(fraction, 'thermal', { ...brush, passes: 4.2 });
    sculptAt(whole, 'thermal', { ...brush, passes: 4 });
    for (let i = 0; i < whole.count; i++) {
        assert.equal(fraction.height[i], whole.height[i], `4.2 passes is four passes, not five: vertex ${i}`);
    }

    const noisy = flatField();
    const noisyWhole = flatField();
    sculptAt(noisy, 'noise', { ...brush, scale: 400, octaves: 4.2, height: 60, seed: 1 });
    sculptAt(noisyWhole, 'noise', { ...brush, scale: 400, octaves: 4, height: 60, seed: 1 });
    for (let i = 0; i < noisyWhole.count; i++) {
        assert.equal(noisy.height[i], noisyWhole.height[i], `4.2 octaves is four octaves, not five: vertex ${i}`);
    }

    // So the passes read their figures straight, and a `Math.max` or a `|| 0`
    // against a row's own bounds would be a term that never reached an answer.
    const passes = sculptSource.slice(sculptSource.indexOf('const SCULPT_PASSES'));
    assert.doesNotMatch(passes, /Number\(config\.(height|scale|octaves|seed|bench|sharpness|sharpen|passes|repose)\)/,
        'a pass coercing a figure the resolver already made a number');
    assert.deepEqual(passes.match(/Math\.max\(Number\([a-z]+\)/g), ['Math.max(Number(strength)'],
        'and the one figure a pass still holds is the brush\'s strength, through `heldStrength`');
});

test('the two rings are the reach and where the falloff starts, and the stroke is laid between them', () => {
    assert.equal(SCULPT_FULL_SHARE, 1 - FEATHER_SHARE);
    assert.deepEqual(sculptRings(800), { reach: 800, full: 400 });
    assert.deepEqual(sculptRings(400), { reach: 400, full: 200 });
    assert.deepEqual(sculptRings(GROUND_STEP), { reach: GROUND_STEP, full: GROUND_STEP / 2 });
    assert.deepEqual(sculptRings(10), sculptRings(GROUND_STEP), 'and a radius under the floor reads as the floor');

    // The band is `FEATHER_SHARE` of the reach at **every** radius, and there
    // is no floor of the sampling's own feather anywhere in it. One was written
    // into the function and could never bind - the `max` holding it was handed
    // the `min`'s own ceiling as its other term - so the three comments
    // describing it read as a brush measured against the sampling while the
    // code measured the radius alone. The two cells it asked for are wider than
    // the hold below 320 units, which is the whole range the claim was about,
    // so a floor put back as a live term fails here.
    assert.ok(featherFor(GROUND_STEP) > GROUND_STEP * FEATHER_SHARE, 'the floor asked for more than the hold gives');
    for (const radius of [GROUND_STEP, 100, 200, 319, 320, 400, 1000, 4000]) {
        const { reach, full } = sculptRings(radius);
        assert.equal(reach, radius, `${radius}: the reach is the radius`);
        assert.equal(reach - full, reach * FEATHER_SHARE, `${radius}: the band is the region's own half, floored by nothing`);
        assert.equal(full, reach * SCULPT_FULL_SHARE, `${radius}: so the inner ring is the other half`);
    }

    const stamp = sculptStamp({ radius: 800, falloff: 'linear' });
    assert.deepEqual(stamp, { width: 1600, depth: 1600, corner: 800, feather: 400, profile: 'linear' });
    assert.equal(sculptStamp({ radius: 800, falloff: 'nonsense' }).profile, 'smooth');
});

test('the four falloffs are the region vocabulary\'s own profiles, and each is a different curve', () => {
    assert.deepEqual(SCULPT_FALLOFFS, FEATHER_PROFILES);
    const weigh = (falloff, away) => footprintWeight(sculptStroke([[0, 0]], { radius: 800, falloff }), away, 0);

    for (const falloff of SCULPT_FALLOFFS) {
        assert.equal(weigh(falloff, 0).toFixed(3), '1.000', `${falloff}: whole at the middle`);
        assert.equal(weigh(falloff, 400).toFixed(3), '1.000', `${falloff}: whole to the inner ring`);
        assert.equal(weigh(falloff, 800).toFixed(3), '0.000', `${falloff}: nothing at the reach`);
        assert.equal(weigh(falloff, 900).toFixed(3), '0.000', `${falloff}: nothing beyond it`);
    }

    // Halfway across the band, each profile reads as its own shape: a dome
    // above the straight ramp, the eased curve on it, and a point below it.
    const half = Object.fromEntries(SCULPT_FALLOFFS.map(falloff => [falloff, Number(weigh(falloff, 600).toFixed(3))]));
    assert.deepEqual(half, { smooth: 0.5, linear: 0.5, sphere: 0.612, tip: 0.125 });
    assert.ok(half.sphere > half.linear && half.linear > half.tip);
    // And a quarter across, the eased curve parts from the straight one.
    assert.ok(Number(weigh('smooth', 700).toFixed(3)) < Number(weigh('linear', 700).toFixed(3)));

    assert.equal(featherProfile(sculptStroke([[0, 0]], { radius: 800, falloff: 'tip' })), 'tip');
    assert.equal(featherProfile({ kind: 'disc', x: 0, z: 0, radius: 100 }), 'smooth', 'a region that names none is eased');

    // A name off `Object.prototype` is a name the table does not hold. Asked
    // with `in`, `toString` and `valueOf` passed and were then called as the
    // curve, which answers a string and an object: the weight stopped being a
    // number, so a stroke moved nothing and an element's region wrote `NaN`
    // into the ground it covered.
    const eased = weigh('smooth', 600);
    for (const named of ['toString', 'valueOf', 'constructor', 'hasOwnProperty', 'nonsense']) {
        const region = { ...sculptStroke([[0, 0]], { radius: 800 }), profile: named };
        assert.equal(featherProfile(region), 'smooth', `${named} is no profile`);
        assert.equal(footprintWeight(region, 600, 0), eased, `${named} is weighed as the eased curve, in numbers`);
    }
});

/**
 * **No curve may leave a region's boundary vertically.** `sphere` was the
 * circle itself, `sqrt(u * (2 - u))`, whose gradient at `u = 0` is infinite: the
 * first vertex inside the band already carried most of the answer with the
 * vertex beside it carrying none - 0.6 of a region's depth one 80 unit sample
 * into a 400 unit band, and 0.8 into the 200 a 400 unit reach is banded to by
 * `FEATHER_SHARE`. The bound that tells a slope from a wall is a share of the
 * straight ramp at the same point: a dome may stand above the ramp, which is
 * what makes it a dome, but never above twice it. A circle is 3x it at a fifth
 * of the way in and unbounded as the sample narrows.
 *
 * **Twice the ramp is why the narrow end is read differently.** No weight
 * exceeds 1, so a bound of twice the ramp says nothing at all once the first
 * sample sits half the band in or further - every band of 160 or less at an 80
 * unit sample. The `EDGE` row reaches far below that: `SCULPT_REGION.edge` is
 * `scalar(0, 4000, 400)`, so its low is nothing, its press step reaches 100 and
 * its slider 1. What is down there is not a curve leaving the boundary
 * vertically but a band narrower than the ground is sampled, where the first
 * vertex inside the region is already at or past the inner ring: all four
 * curves read a full weight and a hard edge, which is geometry and alike for
 * every one of them. That is what the last case below reads, and why the bound
 * itself stops at a band of 200.
 */
test('no falloff leaves the boundary vertically: a dome has a slope at its foot', () => {
    const weigh = (falloff, radius, away) => footprintWeight(sculptStroke([[0, 0]], { radius, falloff }), away, 0);

    for (const falloff of SCULPT_FALLOFFS) {
        for (const share of [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75, 1]) {
            // An 800 reach bands 400, so a share of the band reads as a distance.
            const at = weigh(falloff, 800, 800 - share * 400);
            assert.ok(at <= 2 * share + 1e-9,
                `${falloff} at ${share} of the band reads ${at.toFixed(3)}, past twice the ramp's ${share}`);
        }
        // And at the narrowest band the bound still bites in: a 400 reach bands
        // 200, read 80 in, which is 0.4 of the way.
        const first = weigh(falloff, 400, 400 - GROUND_STEP);
        assert.ok(first <= 0.8 + 1e-9, `${falloff} carries ${first.toFixed(3)} one sample into a 200 unit band`);
        // Below that the row reaches bands narrower than the ground is sampled,
        // and every curve reads the same hard edge there - the first vertex
        // inside the region is past the inner ring, so the bound has nothing
        // left to tell one curve from another.
        assert.equal(weigh(falloff, 140, 140 - GROUND_STEP).toFixed(6), '1.000000',
            `${falloff} is a hard edge in a 70 unit band, one sample being wider than the band`);
        // The ends are the two the curve is written between, and a bound that
        // let a curve sag below them would be met by any curve at all.
        assert.equal(weigh(falloff, 800, 800).toFixed(6), '0.000000', `${falloff}: nothing at the boundary`);
        assert.equal(weigh(falloff, 800, 400).toFixed(6), '1.000000', `${falloff}: everything at the inner ring`);
    }
});

test('a pen\'s pressure scales the strength, and nothing else does', () => {
    assert.equal(pressedStrength(0.8, { type: 'pen', pressure: 0.5 }), 0.4);
    assert.equal(pressedStrength(0.8, { type: 'pen', pressure: 0 }), 0.8, 'a pen reporting nothing reads as a full press');
    assert.equal(pressedStrength(0.8, { type: 'pen', pressure: 2 }), 0.8, 'and never more than a full one');
    assert.equal(pressedStrength(0.8, { type: 'mouse', pressure: 0.5 }), 0.8, 'a mouse reports 0.5 while it is down');
    assert.equal(pressedStrength(0.8, {}), 0.8);
    assert.equal(pressedStrength(2, { type: 'pen', pressure: 1 }), 1);
});

test('`[` and `]` step the radius, and with shift the strength, by the panel\'s own step', () => {
    assert.equal(BRUSH_KEY_SMALLER, 'BracketLeft');
    assert.equal(BRUSH_KEY_LARGER, 'BracketRight');
    assert.deepEqual(brushKeyStep(BRUSH_KEY_LARGER, {}), { name: 'radius', step: 1 });
    assert.deepEqual(brushKeyStep(BRUSH_KEY_SMALLER, { shiftKey: true }), { name: 'strength', step: -1 });
    assert.equal(brushKeyStep('KeyG', {}), null);
    assert.equal(brushKeyStep(BRUSH_KEY_LARGER, { altKey: true }), null, 'a modified bracket is somebody else\'s');

    // On a region tool the bare brackets point at the band at its edge, which
    // stands where the radius stands on a brush's panel and is the same kind of
    // figure. Shift still steps the strength, which both gestures share.
    assert.deepEqual(brushKeyStep(BRUSH_KEY_LARGER, {}, SCULPT_REGION_GESTURE), { name: 'edge', step: 1 });
    assert.deepEqual(brushKeyStep(BRUSH_KEY_SMALLER, { shiftKey: true }, SCULPT_REGION_GESTURE), { name: 'strength', step: -1 });

    // One of the range's own steps, which is what a press on the panel's
    // spinner moves it by - and held to the bounds at either end.
    const values = { radius: 400, strength: 0.5 };
    assert.equal(stepSculptBrush(values, 'radius', 1, 'raise').radius, 500);
    assert.equal(stepSculptBrush(values, 'radius', -1, 'raise').radius, 300);
    assert.equal(stepSculptBrush({ radius: SCULPT_BRUSH.radius.low }, 'radius', -1, 'raise'), null, 'already at the floor');
    assert.equal(stepSculptBrush({ strength: 1 }, 'strength', 1, 'raise'), null);
    assert.equal(stepSculptBrush(values, 'falloff', 1, 'raise'), null, 'a choice is not stepped along a range');
    assert.equal(stepSculptBrush(values, 'radius', 0, 'raise'), null);

    // The range is the tool's, so a row the tool does not carry answers
    // nothing: Smooth declares no figures of its own, a region tool has no
    // radius, and the three that measure their own band have no EDGE row.
    assert.equal(stepSculptBrush({ height: 200 }, 'height', 1, 'smooth'), null, 'a row the tool does not carry');
    assert.equal(stepSculptBrush({ radius: 400 }, 'radius', 1, 'hills'), null, 'a region tool has no radius');
    assert.equal(stepSculptBrush({ edge: 400 }, 'edge', 1, 'hills').edge, 500);
    assert.equal(stepSculptBrush({ edge: 400 }, 'edge', 1, 'dig'), null, 'and a pit measures its own wall');
});

// --- What a stroke is -----------------------------------------------------------------

test('a stroke is a swathe of the brush, written to the whole unit', () => {
    const stroke = sculptStroke([[10.4, -0.2], [800.6, 0]], { radius: 400, falloff: 'smooth' });
    assert.deepEqual(stroke.points, [[10, 0], [801, 0]], 'rounded, and never a negative zero');
    assert.deepEqual(stroke.stamp, { width: 800, depth: 800, corner: 400 });
    assert.equal(stroke.feather, 200);
    assert.equal(stroke.profile, 'smooth');
    assert.equal(sculptStroke([], { radius: 400 }), null, 'a drag that drew nothing is no stroke');
    assert.deepEqual(sculptPoints(stroke), stroke.points);
    assert.equal(sculptPoints({ kind: 'disc', x: 0, z: 0, radius: 10 }), null);
});

test('a stroke drawn again with a stepped brush keeps its points and its frame', () => {
    const laid = { kind: 'placed', of: sculptStroke([[0, 0], [400, 0]], { radius: 400 }), x: 200, z: 0, angle: 0.5, scaleX: 2, scaleZ: 1 };
    const again = reshapeSculpt(laid, { radius: 800, falloff: 'tip' });
    assert.equal(again.kind, 'placed');
    assert.deepEqual(again.of.points, laid.of.points, 'the points do not move');
    assert.equal(again.of.stamp.width, 1600);
    assert.equal(again.of.profile, 'tip');
    assert.deepEqual([again.x, again.z, again.angle, again.scaleX], [200, 0, 0.5, 2], 'and whatever the gumball did survives');
    assert.equal(reshapeSculpt(null, { radius: 400 }), null, 'a placement carrying neither a stroke nor a region');
    assert.equal(reshapeSculpt({ kind: 'stroke', points: 'four' }, { radius: 400 }), null, 'and one whose stroke is no stroke');
});

/**
 * A region is redrawn the same way a stroke is, and for the same reason: its
 * band and the curve that band falls along are the shape of the region rather
 * than figures beside it. The figure the drag made is kept - the shape row is
 * not read here, because a box that turned into an ellipse without a drag is a
 * figure moving behind the pilot's back.
 */
test('a region drawn again with stepped rows keeps its figure and takes the new band', () => {
    const drawn = sculptRegion('hills', [{ x: -400, z: -400 }, { x: 400, z: 400 }], { shape: 'rectangle', edge: 200 });
    const again = reshapeSculpt(drawn, { tool: 'hills', edge: 350, falloff: 'tip', shape: 'ellipse' });
    assert.equal(again.kind, 'rect', 'the figure the drag made is the figure it stays');
    assert.equal(again.width, 800);
    assert.equal(again.feather, 350);
    assert.equal(again.profile, 'tip');

    // A pit's band is its own two rows, so stepping either redraws the wall.
    const pit = sculptRegion('dig', [{ x: -400, z: -400 }, { x: 400, z: 400 }], { shape: 'rectangle', depth: 300, slope: 45 });
    const deeper = reshapeSculpt(pit, { tool: 'dig', depth: 200, slope: 45 });
    assert.equal(Math.round(deeper.feather), 200);

    // And a region set down in a frame is redrawn inside it, as a stroke is.
    const laid = { kind: 'placed', of: drawn, x: 120, z: 0, angle: 0.25, scaleX: 2, scaleZ: 1 };
    const moved = reshapeSculpt(laid, { tool: 'hills', edge: 350 });
    assert.equal(moved.kind, 'placed');
    assert.equal(moved.of.feather, 350);
    assert.deepEqual([moved.x, moved.angle, moved.scaleX], [120, 0.25, 2]);
});

test('a stroke is picked by the ground it moved, outlined there, and held by a flat gumball', () => {
    const stroke = { type: SCULPT_TYPE, tool: 'raise', config: { radius: 800 }, footprint: sculptStroke([[0, 0]], { radius: 800 }) };
    assert.equal(isSculpt(stroke), true);
    assert.equal(isSculpt({ type: 'paint' }), false);
    assert.equal(placementReach(stroke, 16000)(0, 0), 1);
    assert.equal(placementReach(stroke, 16000)(2000, 0), 0);
    assert.equal(gumballKind(SCULPT_TYPE), GUMBALL_FLAT, 'a region of ground with nothing standing on it');
});

// --- What it does to the ground --------------------------------------------------------

test('Raise and lower lifts the ground by its height at full strength, and lowers it with ctrl', () => {
    const config = { radius: 800, strength: 1, falloff: 'smooth', height: 300 };
    const stroke = extra => ({ type: SCULPT_TYPE, tool: 'raise', config: { ...config, ...extra }, footprint: sculptStroke([[0, 0]], config) });

    const up = flatField();
    assert.ok(applySculpt(up, stroke()) > 0);
    assert.equal(heightAt(up, 0, 0).toFixed(2), '300.00');
    assert.equal(heightAt(up, 400, 0).toFixed(2), '300.00', 'whole to the inner ring');
    assert.equal(heightAt(up, 2000, 0).toFixed(2), '0.00', 'and nothing beyond the reach');

    const down = flatField();
    applySculpt(down, stroke({ invert: true }));
    assert.equal(heightAt(down, 0, 0).toFixed(2), '-300.00');

    const half = flatField();
    applySculpt(half, stroke({ strength: 0.5 }));
    assert.equal(heightAt(half, 0, 0).toFixed(2), '150.00', 'the strength is the share of the height a pass applies');
});

test('a second pass over the same ground moves it again', () => {
    const config = { radius: 800, strength: 1, falloff: 'smooth', height: 300 };
    const stroke = () => ({ type: SCULPT_TYPE, tool: 'raise', config, footprint: sculptStroke([[0, 0]], config) });
    const field = flatField();
    applySculpt(field, stroke());
    applySculpt(field, stroke());
    assert.equal(heightAt(field, 0, 0).toFixed(2), '600.00', 'which is why a sculpt stroke is never gathered into a batch');
});

/**
 * The curve bound above, read through the ground it is for. Every region tool
 * that carries an `EDGE` row - `dunes`, `hills`, `hydraulic`, `copy`, and the
 * three banded through `SCULPT_BANDS` - meets the ground along one of the four
 * curves, and under the circle `sphere` was it met it with a wall: the deepest
 * vertex bordering ground the stroke never touched stood 60% of the patch's own
 * depth below it at a 800 reach, which is a 45 degree drop in one 80 unit
 * sample all the way round the region. `DUNES`, built long before Copy ground,
 * read 58% at its own boundary for the same reason, so it was the curve's.
 *
 * Read here rather than in Chromium: the figure is the field's and the field is
 * pure, so a browser adds a GPU and an hour and reads the same number.
 */
test('every falloff lets the ground in along a slope, the dome included', () => {
    const config = (falloff, radius) => ({ radius, strength: 1, falloff, height: 600 });
    const lay = (falloff, radius) => {
        const field = flatField();
        const of = config(falloff, radius);
        applySculpt(field, { type: SCULPT_TYPE, tool: 'raise', config: of, footprint: sculptStroke([[0, 0]], of) });
        return field;
    };

    // The deepest vertex the stroke moved that borders one it did not, against
    // the deepest it moved anywhere - the wall where the region meets the
    // ground, as a share of the region's own depth.
    const wallShare = (field) => {
        const moved = i => Math.abs(field.height[i]) > 1e-6;
        let deepest = 0, wall = 0;
        for (let i = 0; i < field.count; i++) {
            const at = Math.abs(field.height[i]);
            if (at > deepest) deepest = at;
            if (!moved(i)) continue;
            const row = Math.floor(i / field.stride), column = i % field.stride;
            const beside = [
                column > 0 ? i - 1 : null, column < field.stride - 1 ? i + 1 : null,
                row > 0 ? i - field.stride : null, row < field.stride - 1 ? i + field.stride : null
            ];
            if (beside.some(j => j != null && !moved(j)) && at > wall) wall = at;
        }
        return wall / deepest;
    };

    for (const radius of [800, 1600, 3200]) {
        const share = Object.fromEntries(SCULPT_FALLOFFS.map(falloff => [falloff, wallShare(lay(falloff, radius))]));
        for (const falloff of SCULPT_FALLOFFS) {
            assert.ok(share[falloff] > 0, `${falloff} at ${radius}: the region reaches the ground at all`);
            // The straight ramp is the sample's own fair share of the band, so
            // it is the measure the other three are read against rather than a
            // figure written here. The circle was 3x it and worse as the band
            // narrows; a dome of this character is 1.34x at every radius.
            assert.ok(share[falloff] <= 2 * share.linear + 1e-9,
                `${falloff} at ${radius}: the edge is ${(share[falloff] * 100).toFixed(1)}% of the region's depth, `
                + `past twice the ramp's ${(share.linear * 100).toFixed(1)}%`);
        }
        assert.ok(share.sphere > share.linear, `at ${radius}: the dome still stands above the ramp`);
        assert.ok(share.smooth < share.linear && share.tip < share.smooth,
            `at ${radius}: and the eased curve and the point still land under it`);
    }

    // A wider band softens the wall and never removes it, which is why the
    // curve rather than the `EDGE` row is what this is fixed in.
    assert.ok(wallShare(lay('sphere', 3200)) < wallShare(lay('sphere', 800)));
});

test('shift held smooths the ground instead, whatever the tool, without moving its mean', () => {
    const config = { radius: 1600, strength: 1, falloff: 'smooth', height: 300, smooth: true };
    const field = flatField();
    // A step in the ground, four cells wide, under the middle of the brush.
    for (let i = 0; i < field.count; i++) {
        if (fieldX(field, i) - field.originX > 0) field.height[i] = 400;
    }
    const before = field.height.reduce((sum, height) => sum + height, 0);
    const step = () => heightAt(field, GROUND_STEP, 0) - heightAt(field, -GROUND_STEP, 0);
    const was = step();
    applySculpt(field, { type: SCULPT_TYPE, tool: 'raise', config, footprint: sculptStroke([[0, 0]], config) });
    assert.ok(step() < was, 'the step is taken out');
    const after = field.height.reduce((sum, height) => sum + height, 0);
    // To the field's own precision: the heights are a Float32Array, so a pass
    // over 40,401 of them carries a little of its own dust.
    assert.ok(Math.abs(after - before) / before < 1e-5, `the mean height stays where it was: ${before} to ${after}`);
});

/**
 * The pass reads a copy of the heights, so it averages the ground as it stood
 * rather than the ground it has already moved. Without the copy the answer
 * depends on the order the vertices are walked in - which is west to east -
 * and a spike comes out leaning the way the walk went.
 */
test('smoothing averages the ground as it stood, so the answer leans no way', () => {
    const config = { radius: 1600, strength: 1, falloff: 'smooth', height: 300, smooth: true };
    const field = flatField();
    const middle = Math.floor(field.count / 2) + Math.floor(field.stride / 2) % field.stride;
    const spike = field.stride * Math.floor(field.stride / 2) + Math.floor(field.stride / 2);
    field.height[spike] = 1000;
    assert.equal(fieldX(field, spike) - field.originX, 0, 'the spike is at the middle of the canvas');

    applySculpt(field, { type: SCULPT_TYPE, tool: 'raise', config, footprint: sculptStroke([[0, 0]], config) });
    const west = field.height[spike - 1];
    const east = field.height[spike + 1];
    assert.ok(west > 0 && east > 0, `both sides took some of the spike: ${west} and ${east}`);
    assert.ok(Math.abs(west - east) < 1e-3, `and the same amount: west ${west}, east ${east}`);
    assert.ok(middle >= 0);
});

// --- Smooth ---------------------------------------------------------------------------

/**
 * Smooth is the one tool whose arithmetic was built before the tool was: it is
 * the pass `Shift` reaches from every other tool, now under a card of its own.
 * So the test that matters is that the two are one pass and not two that happen
 * to be named alike - a ridge taken out by the tool comes out the shape a ridge
 * taken out by the modifier does, to the bit.
 */
test('Smooth is the pass Shift reaches, under a card of its own', () => {
    const config = { radius: 1600, strength: 1, falloff: 'smooth' };
    const step = field => {
        for (let i = 0; i < field.count; i++) {
            if (fieldX(field, i) - field.originX > 0) field.height[i] = 400;
        }
        return field;
    };
    const stroke = (tool, extra) => ({
        type: SCULPT_TYPE, tool, config: { ...config, ...extra }, footprint: sculptStroke([[0, 0]], config)
    });

    const byTool = step(flatField());
    const byShift = step(flatField());
    assert.ok(applySculpt(byTool, stroke('smooth')) > 0, 'the tool smooths with no modifier held');
    applySculpt(byShift, stroke('raise', { height: 300, smooth: true }));
    for (let i = 0; i < byTool.count; i++) {
        assert.equal(byTool.height[i], byShift.height[i], `vertex ${i} came out the same ground either way`);
    }

    // And the tool declares no figure of its own, which is the whole tool: what
    // it does is said by the brush's radius, strength, falloff and spacing.
    assert.deepEqual(Object.keys(sculptRanges('smooth')), SCULPT_BRUSH_ROWS);
    assert.deepEqual(Object.keys(sculptPanelRows('smooth').own), []);
    assert.equal(sculptGesture('smooth'), 'brush');
});

test('Smooth takes out a step without moving the mean, and ctrl does not turn it into a raise', () => {
    const config = { radius: 1600, strength: 1, falloff: 'smooth' };
    const field = flatField();
    for (let i = 0; i < field.count; i++) {
        if (fieldX(field, i) - field.originX > 0) field.height[i] = 400;
    }
    const before = field.height.reduce((sum, height) => sum + height, 0);
    const across = () => heightAt(field, GROUND_STEP, 0) - heightAt(field, -GROUND_STEP, 0);
    const was = across();

    applySculpt(field, { type: SCULPT_TYPE, tool: 'smooth', config: { ...config, invert: true }, footprint: sculptStroke([[0, 0]], config) });
    assert.ok(across() < was, 'the step is taken out, whatever ctrl was doing');
    const after = field.height.reduce((sum, height) => sum + height, 0);
    assert.ok(Math.abs(after - before) / before < 1e-5, `and the mean height stays where it was: ${before} to ${after}`);
});

// --- Flatten --------------------------------------------------------------------------

test('Flatten\'s rows are the brush, where its level comes from, and the figure behind that', () => {
    assert.deepEqual(FLATTEN_LEVELS, ['stroke', 'figure']);
    assert.deepEqual(Object.keys(sculptRanges(FLATTEN_TOOL)), [...SCULPT_BRUSH_ROWS, 'levelFrom', 'level']);
    assert.deepEqual(Object.keys(sculptPanelRows(FLATTEN_TOOL).own), ['levelFrom', 'level']);
    assert.equal(sculptRanges(FLATTEN_TOOL).levelFrom.default, 'stroke', 'the gesture\'s own answer, needing no row read');
    assert.deepEqual(sculptRanges(FLATTEN_TOOL).level.when, { levelFrom: 'figure' },
        'and the figure is drawn dead until it is the one being used');

    // The extrusion element's `level` is the one other range in the project
    // that is a height the ground is levelled to, so the two take the same
    // figures - see the comment on the declaration.
    const level = sculptRanges(FLATTEN_TOOL).level;
    assert.equal(level.low, -2000);
    assert.equal(level.high, 4000);
    assert.equal(level.default, 0);
});

test('Flatten levels the ground to one height, blended into the ground round it by the falloff', () => {
    const config = { radius: 1600, strength: 1, falloff: 'linear', levelFrom: 'figure', level: 100 };
    const field = flatField();
    field.height.fill(500);

    assert.ok(applySculpt(field, { type: SCULPT_TYPE, tool: FLATTEN_TOOL, config, footprint: sculptStroke([[0, 0]], config) }) > 0);
    assert.equal(heightAt(field, 0, 0).toFixed(2), '100.00', 'the level itself under the middle of the brush');
    assert.equal(heightAt(field, 800, 0).toFixed(2), '100.00', 'whole to the inner ring');
    assert.equal(heightAt(field, 4000, 0).toFixed(2), '500.00', 'and nothing beyond the reach');

    // Across the falloff band the ground is taken part of the way, which is
    // what sits the patch in the ground rather than on it.
    const band = heightAt(field, 1200, 0);
    assert.ok(band > 100 && band < 500, `part way at the middle of the band: ${band}`);
});

test('a pass at half strength goes half the way, and a pass over levelled ground moves nothing', () => {
    const config = { radius: 1600, strength: 0.5, falloff: 'smooth', levelFrom: 'figure', level: 0 };
    const stroke = () => ({ type: SCULPT_TYPE, tool: FLATTEN_TOOL, config, footprint: sculptStroke([[0, 0]], config) });
    const field = flatField();
    field.height.fill(400);

    applySculpt(field, stroke());
    assert.equal(heightAt(field, 0, 0).toFixed(2), '200.00', 'half the remaining way, as an approach rather than a cut');
    applySculpt(field, stroke());
    assert.equal(heightAt(field, 0, 0).toFixed(2), '100.00', 'and half of what is left on the pass after');

    const settled = flatField();
    applySculpt(settled, stroke());
    assert.equal(heightAt(settled, 0, 0).toFixed(2), '0.00', 'ground already at the level is not moved off it');
});

/**
 * The level with nothing typed is the ground under the point the stroke began
 * at, read off the field as it stands. Read on the field rather than written
 * into the placement because every tile of the endless world has different
 * ground under the same canvas coordinate - the reason the elements settle
 * theirs per tile through `footprintSettles`.
 */
test('the level is the ground under the stroke\'s first point, or the figure on its own row', () => {
    const config = { radius: 800, strength: 1, falloff: 'smooth' };
    const field = flatField();
    // A step in the ground: 400 west of the middle of the canvas, 0 east of it.
    for (let i = 0; i < field.count; i++) {
        if (fieldX(field, i) - field.originX < 0) field.height[i] = 400;
    }

    const from = (points, extra) => ({
        type: SCULPT_TYPE, tool: FLATTEN_TOOL, config: { ...config, ...extra },
        footprint: sculptStroke(points, config)
    });
    assert.equal(flattenLevel(field, from([[-800, 0], [-400, 0]])), 400, 'begun on the high side');
    assert.equal(flattenLevel(field, from([[800, 0], [400, 0]])), 0, 'and on the low side');
    assert.equal(flattenLevel(field, from([[-800, 0]], { levelFrom: 'figure', level: 250 })), 250,
        'the figure where the row says the figure');
    assert.equal(flattenLevel(field, from([[-800, 0]], { levelFrom: 'figure' })), 0, 'which fills in from its declaration');
    assert.equal(flattenLevel(field, { type: SCULPT_TYPE, tool: FLATTEN_TOOL, config, footprint: null }), 0,
        'and a stroke that cannot say where it began levels to the figure rather than to nothing');

    // The stroke drawn: the ground under it is the high side's, both sides of
    // the step, because the stroke began there.
    const levelled = flatField();
    for (let i = 0; i < levelled.count; i++) {
        if (fieldX(levelled, i) - levelled.originX < 0) levelled.height[i] = 400;
    }
    applySculpt(levelled, from([[-400, 0], [0, 0], [400, 0]]));
    assert.equal(heightAt(levelled, 0, 0).toFixed(2), '400.00', 'the low side lifted to the level the stroke began at');
});

/**
 * Read in the canvas's frame, as every footprinted placement is. The canvas is
 * one tile of an endless grid and every tile of it stands at an origin of its
 * own, so a level read at the field's own coordinate rather than at the
 * canvas's would be the ground a canvas width away - or, past the field's edge,
 * sea level.
 */
test('the level is read in the canvas frame, so each tile levels to its own ground', () => {
    const config = { radius: 800, strength: 1, falloff: 'smooth' };
    const away = createField({ size: 16000, segments: 200, originX: 16000, originZ: -16000 });
    away.height.fill(0);
    // Ground standing 500 east of the middle of this tile's own canvas.
    for (let i = 0; i < away.count; i++) {
        if (fieldX(away, i) - away.originX > 0) away.height[i] = 500;
    }

    const begun = at => ({ type: SCULPT_TYPE, tool: FLATTEN_TOOL, config, footprint: sculptStroke([[at, 0]], config) });
    assert.equal(flattenLevel(away, begun(800)), 500, 'the canvas point, which is the field point less the tile\'s origin');
    assert.equal(flattenLevel(away, begun(-800)), 0);
});

/**
 * A stroke the gumball has moved, turned or stretched answers where it begins
 * **now**: its points are its frame's own and never move, so the first point
 * has to be taken out of the frame before the ground under it can be read.
 */
test('a stroke set down in a frame says where it begins now, not where it was drawn', () => {
    const config = { radius: 800, strength: 1, falloff: 'smooth' };
    const drawn = sculptStroke([[0, 0], [400, 0]], config);
    assert.deepEqual(sculptFirstPoint(drawn), [0, 0], 'drawn on the canvas, the first point is already the canvas\'s');

    const placed = placeFootprint(drawn);
    assert.deepEqual(placed.of.points, [[-200, 0], [200, 0]], 'the frame holds the points about its own middle');
    assert.deepEqual(sculptFirstPoint(placed), [0, 0], 'a frame nothing has moved stands the stroke where it stood');

    const moved = { ...placed, x: placed.x + 1000, z: placed.z - 600 };
    assert.deepEqual(sculptFirstPoint(moved), [1000, -600]);

    const turned = { ...placed, angle: Math.PI / 2 };
    const [x, z] = sculptFirstPoint(turned);
    assert.equal(Math.round(x), 200);
    assert.equal(Math.round(z), -200);

    const stretched = { ...placed, scaleX: 2 };
    assert.deepEqual(sculptFirstPoint(stretched), [-200, 0], 'a swathe stretched about its middle moves its ends');

    assert.equal(sculptFirstPoint(null), null);
    assert.equal(sculptFirstPoint({ kind: 'rect', x: 0, z: 0, width: 10, depth: 10 }), null, 'and a region that is no stroke has no first point');
});

/**
 * A canvas repeats, and the gumball wraps a frame's middle back onto it while
 * leaving the frame's own points where they are - so a stroke as wide as the
 * canvas, carried over a seam, has a first point past the edge. The region is
 * still weighed there, one repeat over, and the level has to be read at the
 * same repeat: a field has no ground past its own edge and answers 0 for it,
 * which would level the whole swathe to sea level.
 */
test('a stroke carried over a seam reads its level at the repeat it is weighed at', () => {
    const config = { radius: 1200, strength: 1, falloff: 'smooth' };
    const field = flatField();
    field.height.fill(500);
    // A shelf standing 900 across the canvas's eastern side, which is where the
    // moved stroke's first point comes back in.
    for (let i = 0; i < field.count; i++) {
        if (fieldX(field, i) - field.originX > 2000) field.height[i] = 900;
    }

    // Drawn right across the canvas - every point of it inside the bounds a
    // pick is held to - then carried west until its western end is over a seam.
    const drawn = sculptStroke([[-7000, 0], [7000, 0]], config);
    const moved = { ...placeFootprint(drawn), x: -6000 };
    assert.deepEqual(sculptFirstPoint(moved), [-13000, 0], 'the first point stands past the canvas\'s own edge');

    const placement = { type: SCULPT_TYPE, tool: FLATTEN_TOOL, config, footprint: moved };
    assert.equal(flattenLevel(field, placement), 900, 'the ground at the repeat the stroke begins over, 3000 east');

    applySculpt(field, placement);
    for (let i = 0; i < field.count; i++) {
        assert.ok(field.height[i] >= 500, `vertex ${i} is not cut toward sea level, which no ground here stands at`);
    }
});

test('ctrl is nothing to Flatten, there being no other way to level ground to a height', () => {
    const config = { radius: 1600, strength: 1, falloff: 'smooth', levelFrom: 'figure', level: 100 };
    const stroke = extra => ({
        type: SCULPT_TYPE, tool: FLATTEN_TOOL, config: { ...config, ...extra }, footprint: sculptStroke([[0, 0]], config)
    });
    const plain = flatField();
    const held = flatField();
    plain.height.fill(500);
    held.height.fill(500);

    applySculpt(plain, stroke());
    applySculpt(held, stroke({ invert: true }));
    for (let i = 0; i < plain.count; i++) assert.equal(plain.height[i], held.height[i], `vertex ${i}`);
});

// --- Terrace --------------------------------------------------------------------------

/** A field whose ground climbs `rise` units a vertex eastward, for a tool that reads a slope. */
function rampField(rise = 20) {
    const field = flatField();
    for (let i = 0; i < field.count; i++) field.height[i] = (fieldX(field, i) - field.originX) / GROUND_STEP * rise;
    return field;
}

/** One of the group's strokes laid over a field, in one line. */
function sculptAt(field, tool, config, points = [[0, 0]], extra = {}) {
    return applySculpt(field, {
        type: SCULPT_TYPE, tool, config: { ...config, ...extra }, footprint: sculptStroke(points, config)
    });
}

test('Terrace\'s rows are the brush, how tall a bench is, and how sharp its steps are', () => {
    assert.deepEqual(Object.keys(sculptRanges('terrace')), [...SCULPT_BRUSH_ROWS, 'bench', 'sharpness']);
    assert.equal(sculptGesture('terrace'), 'brush');
    // The bench is Raise and lower's own bounds, the two being the same kind of
    // thing - a distance the ground moves vertically.
    assert.equal(sculptRanges('terrace').bench.low, sculptRanges('raise').height.low);
    assert.equal(sculptRanges('terrace').bench.high, sculptRanges('raise').height.high);
    assert.equal(sculptRanges('terrace').sharpness.percent, true, 'and the sharpness reads as a share');
});

test('Terrace at its sharpest cuts the ground into benches of its own height, and leaves the floors where they are', () => {
    const config = { radius: 4000, strength: 1, falloff: 'linear', bench: 100, sharpness: 1 };
    // A ramp climbing 20 units a vertex, so a 100 unit bench is five vertices
    // across and no vertex lands halfway up a riser.
    const field = rampField(20);
    const was = Float32Array.from(field.height);
    assert.ok(sculptAt(field, 'terrace', config) > 0);

    // Inside the inner ring - half the reach - every vertex is at full weight.
    for (let x = -1600; x <= 1600; x += GROUND_STEP) {
        const height = heightAt(field, x, 0);
        assert.equal((height / 100 - Math.round(height / 100)).toFixed(4), '0.0000', `${x} is on a bench`);
        assert.ok(Math.abs(height - heightAt(rampField(20), x, 0)) <= 60, `${x} moved to its nearest bench and no further`);
    }
    // A vertex already on a bench floor has nowhere to go.
    const onAFloor = [...was].findIndex((height, i) => Math.abs(fieldZ(field, i) - field.originZ) < 1 && height % 100 === 0);
    assert.ok(onAFloor > 0);
    assert.equal(field.height[onAFloor], was[onAFloor], 'ground already level with a bench is left alone');
});

test('Terrace at its softest contours the ground toward its benches rather than cutting it', () => {
    const soft = { radius: 4000, strength: 1, falloff: 'linear', bench: 100, sharpness: 0 };
    const field = rampField(20);
    const bare = rampField(20);
    sculptAt(field, 'terrace', soft);

    let moved = 0;
    let cut = 0;
    for (let x = -1600; x <= 1600; x += GROUND_STEP) {
        const height = heightAt(field, x, 0);
        const before = heightAt(bare, x, 0);
        if (Math.abs(height - before) > 0.01) moved++;
        if (Math.abs(height / 100 - Math.round(height / 100)) < 0.0001) cut++;
        // Every vertex is drawn toward the bench it was nearest rather than past it.
        assert.ok(Math.abs(height - before) <= 50.01, `${x} moved no further than half a bench`);
    }
    assert.ok(moved > 20, 'the ground is contoured');
    assert.ok(cut < moved, 'and not stepped - most of it is still between its benches');

    // Half the strength takes the ground half of the way onto its bench.
    const half = rampField(20);
    sculptAt(half, 'terrace', { ...soft, sharpness: 1, strength: 0.5 });
    const whole = rampField(20);
    sculptAt(whole, 'terrace', { ...soft, sharpness: 1 });
    const at = 1640;
    assert.equal(
        ((heightAt(half, at, 0) - heightAt(bare, at, 0)) * 2).toFixed(2),
        (heightAt(whole, at, 0) - heightAt(bare, at, 0)).toFixed(2));
});

/**
 * The riser cannot be nothing wide, which is what the sharpness at the whole of
 * its range asks for: a vertex exactly halfway up a riser of nothing divides
 * nothing by nothing, and the ground it writes is NaN - a field of NaN heights,
 * which draws as nothing at all and says nothing about why.
 *
 * A ramp climbing half a bench a vertex is where that happens, and no ramp in
 * the tests above does: at 20 units a vertex against a 100 unit bench a vertex
 * lands at a fifth of the way up and never at the middle.
 */
test('a vertex exactly halfway up a riser is written a height rather than a NaN', () => {
    const config = { radius: 1600, strength: 1, falloff: 'linear', bench: 100, sharpness: 1 };
    const field = rampField(50);
    assert.ok(sculptAt(field, 'terrace', config) > 0);
    for (let i = 0; i < field.count; i++) {
        assert.equal(Number.isFinite(field.height[i]), true, `vertex ${i} is a height`);
    }
    // And the middle of the riser is the one place the ground stays put, the
    // two benches being as far from it as each other.
    assert.equal(heightAt(field, GROUND_STEP, 0).toFixed(2), '50.00');
});

/**
 * Neither pass guards against a figure of nothing, and neither needs to: a
 * stroke's figures are resolved against the row's own bounds before a pass ever
 * reads them. A bench of nothing would divide by nothing and write a field of
 * NaN; a noise scale of nothing would do the same. The bounds are where that is
 * prevented, so the bounds are what is measured.
 */
test('a bench and a noise scale of nothing are held to their rows\' lowest before any pass reads them', () => {
    assert.equal(sculptConfig({ tool: 'terrace', config: { bench: 0 } }).bench, 10);
    assert.equal(sculptConfig({ tool: 'terrace', config: { bench: -500 } }).bench, 10);
    assert.equal(sculptConfig({ tool: 'noise', config: { scale: 0 } }).scale, GROUND_STEP);
    assert.equal(sculptConfig({ tool: 'noise', config: { scale: 1 } }).scale, GROUND_STEP);

    // And a stroke that asked for one writes heights rather than NaN.
    for (const [tool, config] of [
        ['terrace', { radius: 1600, strength: 1, falloff: 'linear', bench: 0, sharpness: 1 }],
        ['noise',   { radius: 1600, strength: 1, falloff: 'linear', scale: 0, height: 100, seed: 1 }]
    ]) {
        const field = rampField(20);
        assert.ok(sculptAt(field, tool, config) > 0, `${tool} reached ground`);
        for (let i = 0; i < field.count; i++) {
            assert.equal(Number.isFinite(field.height[i]), true, `${tool}: vertex ${i} is a height`);
        }
    }

    // A bench of 10 is a bench, so the ground comes out stepped at 10 rather
    // than at whatever a pass that kept its own figure would step it at.
    const stepped = rampField(20);
    sculptAt(stepped, 'terrace', { radius: 4000, strength: 1, falloff: 'linear', bench: 0, sharpness: 1 });
    for (let x = -800; x <= 800; x += GROUND_STEP) {
        const height = heightAt(stepped, x, 0);
        assert.equal((height / 10 - Math.round(height / 10)).toFixed(4), '0.0000', `${x} is on a 10 unit bench`);
    }
});

test('ctrl is nothing to Terrace', () => {
    const config = { radius: 1600, strength: 1, falloff: 'smooth', bench: 100, sharpness: 1 };
    const plain = rampField(20);
    const held = rampField(20);
    sculptAt(plain, 'terrace', config);
    sculptAt(held, 'terrace', config, [[0, 0]], { invert: true });
    for (let i = 0; i < plain.count; i++) assert.equal(plain.height[i], held.height[i], `vertex ${i}`);
});

// --- Pinch and sharpen -----------------------------------------------------------------

test('Pinch and sharpen declares one figure, and it goes above 1', () => {
    assert.deepEqual(Object.keys(sculptRanges('pinch')), [...SCULPT_BRUSH_ROWS, 'sharpen']);
    assert.equal(sculptGesture('pinch'), 'brush');
    assert.ok(sculptRanges('pinch').sharpen.high > 1, 'a crag stands further than a strength can push it');
    assert.ok(sculptRanges('pinch').sharpen.low > 0, 'and a sharpen of nothing would be a tool that does nothing');
});

test('Pinch and sharpen pushes a ridge further from its flanks, which is the smoothing run the other way', () => {
    const config = { radius: 1600, strength: 1, falloff: 'linear', sharpen: 1 };
    const ridge = () => {
        const field = flatField();
        for (let i = 0; i < field.count; i++) {
            if (Math.abs(fieldX(field, i) - field.originX) < 1) field.height[i] = 100;
        }
        return field;
    };

    const sharp = ridge();
    assert.ok(sculptAt(sharp, 'pinch', config) > 0);
    // The crest stands over two flanks at 0 and two neighbours of its own at
    // 100, so it is half a crest above the mean of the four and is pushed that
    // far again; the flank beside it is a quarter below its own mean.
    assert.equal(heightAt(sharp, 0, 0).toFixed(2), '150.00');
    assert.equal(heightAt(sharp, GROUND_STEP, 0).toFixed(2), '-25.00');
    assert.ok(heightAt(sharp, 0, 0) - heightAt(sharp, GROUND_STEP, 0) > 100, 'so the ridge stands further than it did');

    // The same stroke with `Shift` held is the same arithmetic the other way:
    // every vertex moves by exactly as much, in the opposite direction.
    const smoothed = ridge();
    sculptAt(smoothed, 'pinch', { ...config, smooth: true });
    const bare = ridge();
    for (let i = 0; i < bare.count; i++) {
        assert.equal((sharp.height[i] - bare.height[i]).toFixed(3),
            (bare.height[i] - smoothed.height[i]).toFixed(3), `vertex ${i}`);
    }
});

/**
 * `SHARPEN` is what the stand is multiplied by and pushed back **on top of**
 * the stand already there - `was + (was - mean) * sharpen` - so a vertex
 * standing `d` over the mean of its four neighbours ends up standing
 * `(1 + sharpen) * d` over it. Two sentences read the figure as a plain
 * multiplier and said the 4 quadrupled the stand, where the arithmetic makes it
 * five times, and nothing failed: the suite held the 150 and the -25 at
 * `sharpen: 1`, which is the one figure both readings agree on.
 */
test('SHARPEN is the stand pushed back on top of itself, so the 4 the row reaches is five times it', () => {
    const config = { radius: 1600, strength: 1, falloff: 'linear' };
    const ridge = () => {
        const field = flatField();
        for (let i = 0; i < field.count; i++) {
            if (Math.abs(fieldX(field, i) - field.originX) < 1) field.height[i] = 100;
        }
        return field;
    };

    // The crest stands 100 over flanks at 0, and so 50 over the mean of its four
    // neighbours - two flanks at 0 and two crest vertices at 100 - which is the
    // figure `pinchGround` subtracts.
    const one = ridge();
    sculptAt(one, 'pinch', { ...config, sharpen: 1 });
    assert.equal(heightAt(one, 0, 0).toFixed(2), '150.00', 'at 1 the stand doubles - 50 over the mean becomes 100');

    const four = ridge();
    sculptAt(four, 'pinch', { ...config, sharpen: sculptRanges('pinch').sharpen.high });
    assert.equal(heightAt(four, 0, 0).toFixed(2), '300.00',
        'and at the top of the row it is five times the 50, not four');

    // Measured against the mean rather than against the flanks, which move the
    // other way in the same pass: at the 4 above, the crest ends 400 over its
    // flank - 300 over a flank pushed to -100 - and not the 500 a flanks-only
    // reading makes of five times a stand of 100.
    assert.equal((heightAt(four, 0, 0) - heightAt(four, GROUND_STEP, 0)).toFixed(2), '400.00',
        'the flanks having been pushed below 0 in the same pass');

    // The two sentences, and the one the row's own comment needed.
    assert.doesNotMatch(sculptSource, /quadruple/i, '`pinchGround` said the 4 quadrupled the stand');
    assert.doesNotMatch(page('docs/features.html'), /four times the stand/i, 'and so did the features page');
    assert.match(sculptSource, /\*\*five times\*\* as far over them as it did/, 'both now say five times');
    assert.match(page('docs/features.html'), /five times the stand it already had over that mean/);
    assert.doesNotMatch(sculptSource, /stand over the ground either side of it/,
        'and neither measures the stand against the flanks, which move in the same stroke');
});

test('a higher sharpen pushes further, and ctrl is nothing to Pinch and sharpen', () => {
    const config = { radius: 1600, strength: 1, falloff: 'linear', sharpen: 1 };
    const peak = () => {
        const field = flatField();
        field.height[field.stride * Math.floor(field.stride / 2) + Math.floor(field.stride / 2)] = 100;
        return field;
    };

    const once  = peak();
    const twice = peak();
    sculptAt(once, 'pinch', config);
    sculptAt(twice, 'pinch', { ...config, sharpen: 2 });
    assert.ok(Math.max(...twice.height) > Math.max(...once.height), 'twice the figure is twice the push');

    const plain = peak();
    const held  = peak();
    sculptAt(plain, 'pinch', config);
    sculptAt(held, 'pinch', config, [[0, 0]], { invert: true });
    for (let i = 0; i < plain.count; i++) assert.equal(plain.height[i], held.height[i], `vertex ${i}`);
});

// --- Smudge ----------------------------------------------------------------------------

/**
 * A path drawn east, as a drag over the ground comes to.
 *
 * It begins at 800 rather than at the middle of the canvas on purpose: the drag
 * is measured from where the stroke **began**, and a stroke beginning at the
 * origin cannot tell that apart from a drag measured from the nearest point of
 * the path, the two being the same arithmetic when the start is nothing.
 */
const EAST = [[800, 0], [1200, 0], [1600, 0], [2000, 0], [2400, 0]];

test('Smudge declares nothing of its own, as Smooth does', () => {
    assert.deepEqual(Object.keys(sculptRanges('smudge')), SCULPT_BRUSH_ROWS);
    assert.equal(sculptGesture('smudge'), 'brush');
    assert.deepEqual(sculptPanelRows('smudge').own, {});
});

test('a stroke says every point it covers in the canvas\'s frame, and a frame it was set down in moves them', () => {
    const config = { radius: 400, strength: 1, falloff: 'linear' };
    const stroke = sculptStroke(EAST, config);
    assert.deepEqual(sculptCanvasPoints(stroke), EAST);
    assert.equal(sculptCanvasPoints(null), null);
    assert.equal(sculptCanvasPoints({ kind: 'rect', x: 0, z: 0, width: 10, depth: 10 }), null);
    assert.equal(sculptCanvasPoints(sculptStroke([], config)), null, 'and a stroke of no points covers none');

    // Set down in a frame, every point is answered where it stands now - the
    // first of them being what `sculptFirstPoint` already answers.
    const placed = placeFootprint(stroke);
    assert.deepEqual(sculptCanvasPoints(placed), EAST, 'a frame nothing has moved stands the stroke where it stood');

    const moved = { ...placed, x: placed.x + 2000, z: placed.z - 500 };
    const taken = sculptCanvasPoints(moved);
    assert.deepEqual(taken[0], sculptFirstPoint(moved));
    assert.deepEqual(taken.map(point => point.map(Math.round)), EAST.map(([x, z]) => [x + 2000, z - 500]));

    // A point that is no point is left out rather than answered in place, and a
    // stroke whose first point is unreadable still says it begins nowhere.
    const broken = { ...stroke, points: [['west', 0], [400, 0]] };
    assert.deepEqual(sculptCanvasPoints(broken), [[400, 0]]);
    assert.equal(sculptFirstPoint(broken), null);
});

test('Smudge carries the ground the stroke starts on along the stroke', () => {
    const config = { radius: 400, strength: 1, falloff: 'linear' };
    // A ramp climbing 10 units a vertex, so the ground under each point of the
    // path is a different height and a drag has something to carry.
    const field = rampField(10);
    const bare = rampField(10);
    assert.ok(sculptAt(field, 'smudge', config, EAST) > 0);

    assert.equal(heightAt(bare, 2400, 0).toFixed(2), '300.00', 'the ramp stood 300 at the far end');
    assert.equal(heightAt(bare, 800, 0).toFixed(2), '100.00', 'and 100 where the stroke was pressed');
    assert.ok(Math.abs(heightAt(field, 2400, 0) - heightAt(bare, 800, 0)) < 15,
        `the far end now reads the ground the stroke was pressed on, not its own (${heightAt(field, 2400, 0).toFixed(2)})`);
    assert.equal(heightAt(field, 800, 0).toFixed(2), heightAt(bare, 800, 0).toFixed(2), 'the press itself does not move');
    assert.equal(heightAt(field, 5600, 0).toFixed(2), heightAt(bare, 5600, 0).toFixed(2), 'and nothing past the reach does');

    // Half the strength blends half of the carried ground in.
    const half = rampField(10);
    sculptAt(half, 'smudge', { ...config, strength: 0.5 }, EAST);
    const whole = heightAt(field, 2400, 0) - heightAt(bare, 2400, 0);
    assert.equal(((heightAt(half, 2400, 0) - heightAt(bare, 2400, 0)) * 2).toFixed(1), whole.toFixed(1));
});

/**
 * The ground along the row of vertices at `z` nothing, west to east, as
 * `[x, height]` pairs. The smudge tests read the ground **at** path points, and
 * a banded smear is correct exactly there; the ribbing is between them.
 */
function alongRow(field) {
    const row = [];
    for (let i = 0; i < field.count; i++) {
        if (fieldZ(field, i) - field.originZ !== 0) continue;
        row.push([fieldX(field, i) - field.originX, field.height[i]]);
    }
    return row.sort((a, b) => a[0] - b[0]);
}

test('Smudge leaves a smear rather than a ribbed sawtooth, whatever the path was gathered at', () => {
    const config = { radius: 400, strength: 1, falloff: 'linear' };
    const field = rampField(10);
    assert.ok(sculptAt(field, 'smudge', config, EAST) > 0);

    // `EAST`'s points are 400 units apart, which is five vertices. Reading the
    // nearest **point** of the path, every vertex in a band of five read its
    // ground from the same offset and the offset jumped a whole band at each
    // boundary: 100, 110, 120, 80, 90, 100, 110, 120, 80 - a sawtooth with
    // 40 unit teeth, on a ramp that climbs 10 units a vertex.
    const row = alongRow(field).filter(([x]) => x >= 600 && x <= 2560);
    let worst = 0;
    let at = null;
    for (let i = 1; i < row.length; i++) {
        const step = Math.abs(row[i][1] - row[i - 1][1]);
        if (step > worst) { worst = step; at = row[i][0]; }
    }
    assert.ok(worst <= 10 + 1e-6, `the smear climbs no faster than the ramp it is laid on (${worst.toFixed(2)} at ${at})`);

    // And the run between the press and the far end is dead level: every vertex
    // on it reads the ground that was under the press, which is the drag.
    const carried = alongRow(field).filter(([x]) => x >= 800 && x <= 2400);
    assert.equal(carried.length, 21, 'the whole stroke, vertex by vertex');
    for (const [x, height] of carried) assert.equal(height.toFixed(2), '100.00', `at ${x}`);

    // Past either end of the path the offset stops growing, the nearest place
    // being that end: ground before the press does not move at all, and ground
    // past the far end climbs again at the ramp's own gradient rather than
    // reading further and further back along it.
    assert.equal(heightAt(field, 720, 0).toFixed(2), '90.00', 'the ramp as it stood, a vertex before the press');
    assert.equal(heightAt(field, 2480, 0).toFixed(2), '110.00');
    assert.equal(heightAt(field, 2560, 0).toFixed(2), '120.00');
});

test('Smudge with ctrl held carries the ground ahead of the stroke back along it, and one point is no drag', () => {
    const config = { radius: 400, strength: 1, falloff: 'linear' };
    const held = rampField(10);
    const bare = rampField(10);
    sculptAt(held, 'smudge', config, EAST, { invert: true });
    assert.ok(heightAt(held, 2400, 0) > heightAt(bare, 2400, 0),
        'the far end reads ground from further on, which on a climbing ramp stands higher');

    const one = rampField(10);
    assert.ok(sculptAt(one, 'smudge', config, [[800, 0]]) > 0, 'the region still reaches ground');
    for (let i = 0; i < one.count; i++) assert.equal(one.height[i], bare.height[i], `vertex ${i}`);
});

// --- Noise ------------------------------------------------------------------------------

test('Noise\'s rows are the brush, then its scale, octaves, height and seed', () => {
    assert.deepEqual(Object.keys(sculptRanges('noise')), [...SCULPT_BRUSH_ROWS, 'scale', 'octaves', 'height', 'seed']);
    assert.equal(sculptGesture('noise'), 'brush');
    assert.equal(sculptRanges('noise').scale.low, GROUND_STEP, 'noise finer than the sampling cannot be drawn');
    assert.equal(sculptRanges('noise').octaves.step, 1, 'and octaves and seeds are counted, not measured');
    assert.equal(sculptRanges('noise').seed.step, 1);
});

test('Noise roughens the ground both ways without raising it, and never past its own height', () => {
    const config = { radius: 4000, strength: 1, falloff: 'linear', scale: 400, octaves: 4, height: 100, seed: 1 };
    const field = flatField();
    assert.ok(sculptAt(field, 'noise', config) > 0);

    const moved = [...field.height].filter(height => height !== 0);
    assert.ok(moved.length > 500, 'the stroke reached a lot of ground');
    assert.ok(Math.max(...moved) > 10, 'some of it went up');
    assert.ok(Math.min(...moved) < -10, 'and some of it came down');
    assert.ok(Math.max(...moved.map(Math.abs)) <= 100.001, 'none of it further than the height says');
    const mean = moved.reduce((sum, height) => sum + height, 0) / moved.length;
    assert.ok(Math.abs(mean) < 25, `the ground is left about where it was, not raised (${mean.toFixed(1)})`);
});

test('the same seed is the same roughening, a different seed is different ground, and ctrl takes out what it put in', () => {
    const config = { radius: 2000, strength: 1, falloff: 'linear', scale: 400, octaves: 4, height: 100, seed: 1 };
    const once = flatField();
    const again = flatField();
    sculptAt(once, 'noise', config);
    sculptAt(again, 'noise', config);
    for (let i = 0; i < once.count; i++) assert.equal(once.height[i], again.height[i], `vertex ${i}`);

    const other = flatField();
    sculptAt(other, 'noise', { ...config, seed: 2 });
    let differs = 0;
    for (let i = 0; i < once.count; i++) if (Math.abs(once.height[i] - other.height[i]) > 1) differs++;
    assert.ok(differs > 200, `another seed is another noise (${differs} vertices)`);

    const down = flatField();
    sculptAt(down, 'noise', config, [[0, 0]], { invert: true });
    for (let i = 0; i < once.count; i++) {
        assert.equal(down.height[i].toFixed(4), (-once.height[i]).toFixed(4), `vertex ${i}`);
    }
});

test('more octaves are more detail on the same ground, and a scale under the sampling reads as the sampling', () => {
    const config = { radius: 2000, strength: 1, falloff: 'linear', scale: 800, octaves: 1, height: 100, seed: 3 };
    const plain = flatField();
    const detailed = flatField();
    sculptAt(plain, 'noise', config);
    sculptAt(detailed, 'noise', { ...config, octaves: 8 });

    // The same lattice underneath, so the two agree on where the ground rises;
    // the octaves above it are what tell them apart.
    let differs = 0;
    for (let i = 0; i < plain.count; i++) if (Math.abs(plain.height[i] - detailed.height[i]) > 1) differs++;
    assert.ok(differs > 200, 'the octaves show');

    const floored = flatField();
    const sampled = flatField();
    sculptAt(floored, 'noise', { ...config, scale: 1 });
    sculptAt(sampled, 'noise', { ...config, scale: GROUND_STEP });
    for (let i = 0; i < floored.count; i++) assert.equal(floored.height[i], sampled.height[i], `vertex ${i}`);
});

// --- Thermal erosion ----------------------------------------------------------------------

test('Thermal erosion\'s rows are the brush, the angle a slope rests at and how many passes it takes', () => {
    assert.deepEqual(Object.keys(sculptRanges('thermal')), [...SCULPT_BRUSH_ROWS, 'repose', 'passes']);
    assert.equal(sculptGesture('thermal'), 'brush');
    assert.equal(sculptRanges('thermal').passes.step, 1, 'passes are counted');
    assert.ok(sculptRanges('thermal').repose.low > 0 && sculptRanges('thermal').repose.high < 90,
        'and the angle is one a slope can stand at');
});

test('Thermal erosion slumps a slope steeper than its angle of repose and leaves a gentler one alone', () => {
    const config = { radius: 1600, strength: 1, falloff: 'linear', repose: 34, passes: 1 };
    // A wall: the east half of the canvas 1000 units above the west half, which
    // is far steeper than anything rests at over one 80 unit sample.
    const wall = () => {
        const field = flatField();
        for (let i = 0; i < field.count; i++) {
            if (fieldX(field, i) - field.originX > 0) field.height[i] = 1000;
        }
        return field;
    };

    const slumped = wall();
    const bare = wall();
    assert.ok(sculptAt(slumped, 'thermal', config) > 0);
    assert.ok(heightAt(slumped, GROUND_STEP, 0) < heightAt(bare, GROUND_STEP, 0), 'the top of the wall came down');
    assert.ok(heightAt(slumped, 0, 0) > heightAt(bare, 0, 0), 'and the foot of it came up');

    // Whatever leaves a vertex lands on another, so the ground is moved and
    // never made or lost.
    const was = [...bare.height].reduce((sum, height) => sum + height, 0);
    const now = [...slumped.height].reduce((sum, height) => sum + height, 0);
    assert.ok(Math.abs(now - was) < Math.abs(was) * 1e-4, `the ground is conserved (${(now - was).toFixed(2)})`);

    // A slope the angle allows is left where it is: 10 units over an 80 unit
    // sample is about 7 degrees, and sand rests at 34.
    const gentle = rampField(10);
    const untouched = rampField(10);
    sculptAt(gentle, 'thermal', config);
    for (let i = 0; i < gentle.count; i++) assert.equal(gentle.height[i], untouched.height[i], `vertex ${i}`);
});

/**
 * What one pass moves is **half** the steepest excess, not the whole of it and
 * not the sum of every steep side: the vertex it leaves falls by as much as the
 * vertex it lands on rises, so the drop between the two closes by twice what
 * moved, and a pair that shed the whole excess would swap places.
 *
 * Both halves of that are measured here, because each fails in a way the other
 * does not catch. A wall has one steep side, so the whole-excess defect shows in
 * the drop it comes to rest at; a spike has four, so the sum-of-every-side
 * defect shows in a spike that ends up a hollow.
 *
 * What is shed is shared out among the steep sides rather than given to each of
 * them, which is why a spike takes several passes to rest while a wall takes
 * one: a quarter of half the excess down each of four sides closes a quarter of
 * what one side needed. That is the figure `PASSES` is there to spend.
 */
test('one pass brings a pair to rest at the angle, and a spike sheds on every side without inverting', () => {
    const config = { radius: 1600, strength: 1, falloff: 'linear', repose: 34, passes: 1 };
    const rest = Math.tan(34 * Math.PI / 180) * GROUND_STEP;

    const wall = flatField();
    for (let i = 0; i < wall.count; i++) {
        if (fieldX(wall, i) - wall.originX > 0) wall.height[i] = 1000;
    }
    sculptAt(wall, 'thermal', config);
    assert.equal((heightAt(wall, GROUND_STEP, 0) - heightAt(wall, 0, 0)).toFixed(2), rest.toFixed(2),
        'the pair rests at exactly the drop the angle allows');

    const spiked = passes => {
        const field = flatField();
        const peak = field.stride * Math.floor(field.stride / 2) + Math.floor(field.stride / 2);
        field.height[peak] = 1000;
        sculptAt(field, 'thermal', { ...config, passes });
        return { field, peak };
    };

    const once = spiked(1);
    assert.ok(once.field.height[once.peak] < 1000, 'the spike has shed');
    assert.ok(once.field.height[once.peak] > once.field.height[once.peak + 1],
        'and is still a spike rather than the hollow shedding every side at once would leave');
    for (const beside of [once.peak - 1, once.peak + 1, once.peak - once.field.stride, once.peak + once.field.stride]) {
        assert.equal(once.field.height[beside].toFixed(2), once.field.height[once.peak + 1].toFixed(2),
            'every side took the same share of it');
    }

    // What is shed is shared among the four sides, so a spike comes to rest over
    // several passes where a wall rests in one.
    const stood = once.field.height[once.peak] - once.field.height[once.peak + 1];
    const many = spiked(20);
    const settled = many.field.height[many.peak] - many.field.height[many.peak + 1];
    assert.ok(settled < stood, `twenty passes rest it further (${settled.toFixed(2)} under ${stood.toFixed(2)})`);
    assert.ok(settled > rest * 0.9, 'and never past the angle, which is where the slumping stops');
});

test('more passes carry the slumping further down the slope, and ctrl is nothing to it', () => {
    const config = { radius: 4000, strength: 1, falloff: 'linear', repose: 34, passes: 1 };
    const wall = () => {
        const field = flatField();
        for (let i = 0; i < field.count; i++) {
            if (fieldX(field, i) - field.originX > 0) field.height[i] = 1000;
        }
        return field;
    };

    const once = wall();
    const several = wall();
    sculptAt(once, 'thermal', config);
    sculptAt(several, 'thermal', { ...config, passes: 8 });
    const bare = wall();
    const reach = field => {
        let far = 0;
        for (let x = GROUND_STEP; x < 3000; x += GROUND_STEP) {
            if (Math.abs(heightAt(field, -x, 0) - heightAt(bare, -x, 0)) > 0.5) far = x;
        }
        return far;
    };
    assert.ok(reach(several) > reach(once), `eight passes reach further down the slope (${reach(several)} over ${reach(once)})`);

    // A steeper angle of repose holds more of the wall up.
    const steep = wall();
    sculptAt(steep, 'thermal', { ...config, repose: 60 });
    assert.ok(heightAt(steep, GROUND_STEP, 0) > heightAt(once, GROUND_STEP, 0), 'a steeper rest sheds less');

    const plain = wall();
    const held = wall();
    sculptAt(plain, 'thermal', config);
    sculptAt(held, 'thermal', config, [[0, 0]], { invert: true });
    for (let i = 0; i < plain.count; i++) assert.equal(plain.height[i], held.height[i], `vertex ${i}`);
});

// --- The region tools -----------------------------------------------------------------

/** The drag a region test spans, 2400 units across and centred on the canvas. */
const REGION_DRAG = [{ x: -1200, z: -1200 }, { x: 1200, z: 1200 }];

/** One of the group's regions laid over a field, in one line. */
function regionAt(field, tool, config, drag = REGION_DRAG, extra = {}) {
    return applySculpt(field, {
        type: SCULPT_TYPE, tool, config: { ...config, ...extra },
        footprint: sculptRegion(tool, drag, config)
    });
}

/** The colour a flat field reads at a canvas point, as `heightAt` reads its height. */
function colourAt(field, x, z) {
    let best = null;
    for (let i = 0; i < field.count; i++) {
        const dx = fieldX(field, i) - field.originX - x;
        const dz = fieldZ(field, i) - field.originZ - z;
        const away = Math.hypot(dx, dz);
        if (best == null || away < best.away) best = { away, at: i };
    }
    return [field.color[best.at * 3], field.color[best.at * 3 + 1], field.color[best.at * 3 + 2]];
}

/** The water line a field holds at a canvas point, or null where it is dry. */
function waterAt(field, x, z) {
    if (!field.water?.line) return null;
    let best = null;
    for (let i = 0; i < field.count; i++) {
        const dx = fieldX(field, i) - field.originX - x;
        const dz = fieldZ(field, i) - field.originZ - z;
        const away = Math.hypot(dx, dz);
        if (best == null || away < best.away) best = { away, at: i };
    }
    const line = field.water.line[best.at];
    return Number.isFinite(line) ? line : null;
}

test('Dig\'s rows are the region, how deep the pit is, how steep its wall and whether it holds water', () => {
    assert.deepEqual(Object.keys(sculptRanges('dig')),
        ['shape', 'strength', 'falloff', 'depth', 'slope', 'water', 'waterDepth']);
    assert.equal(sculptGesture('dig'), SCULPT_REGION_GESTURE);
    // The depth is Raise and lower's own bounds, the two being the same kind of
    // thing - a distance the ground moves vertically.
    assert.equal(sculptRanges('dig').depth.low, sculptRanges('raise').height.low);
    assert.equal(sculptRanges('dig').depth.high, sculptRanges('raise').height.high);
    assert.equal(sculptRanges('dig').water.default, false, 'a quarry rather than a lake');
    assert.deepEqual(sculptRanges('dig').waterDepth.when, { water: true });
});

test('Dig cuts a pit with a flat floor at its depth and a wall at the angle it was asked for', () => {
    const field = flatField();
    const config = { shape: 'rectangle', strength: 1, falloff: 'linear', depth: 300, slope: 45, water: false };
    assert.ok(regionAt(field, 'dig', config) > 0);

    assert.equal(heightAt(field, 0, 0).toFixed(2), '-300.00', 'the floor is the depth below the ground it was dug out of');
    assert.equal(heightAt(field, 800, 0).toFixed(2), '-300.00', 'and flat right out to where the wall begins');

    // A 45 degree wall drops as far as it runs in, so the ground 160 units
    // inside the boundary stands 160 units above the floor.
    const wallAt = heightAt(field, 1200 - 160, 0);
    assert.ok(Math.abs(wallAt - -160) < 20, `the wall is cut at its angle (${wallAt.toFixed(2)} where -160 was asked for)`);
    assert.equal(heightAt(field, 1600, 0).toFixed(2), '0.00', 'and nothing outside the region moved');

    // Steeper, and the same depth is reached in a shorter run - which is the
    // band itself, so the floor begins further out.
    const steep = flatField();
    regionAt(steep, 'dig', { ...config, slope: 75 });
    assert.equal(heightAt(steep, 1200 - 160, 0).toFixed(2), '-300.00', 'a 75 degree wall is already at the floor there');
});

test('Dig cuts and never fills, and ctrl turns the pit into a mound of the same profile', () => {
    // Ground already below the floor is ground already taken away. The trench
    // is dug off the middle of the region, which is where the floor is read
    // from - a trench through the middle would be the ground the pit is cut
    // into, and the pit would be cut 300 units below the trench.
    const gully = flatField();
    for (let i = 0; i < gully.count; i++) {
        if (Math.abs(fieldX(gully, i) - gully.originX - 600) < 120) gully.height[i] = -900;
    }
    regionAt(gully, 'dig', { shape: 'rectangle', strength: 1, falloff: 'linear', depth: 300, slope: 45 });
    assert.equal(heightAt(gully, 600, 0).toFixed(2), '-900.00', 'the trench is left where it was rather than filled to the floor');
    assert.equal(heightAt(gully, 0, 0).toFixed(2), '-300.00', 'and the ground beside it is cut to the floor');

    const mound = flatField();
    regionAt(mound, 'dig', { shape: 'rectangle', strength: 1, falloff: 'linear', depth: 300, slope: 45 }, REGION_DRAG, { invert: true });
    assert.equal(heightAt(mound, 0, 0).toFixed(2), '300.00', 'and ctrl raises a flat top the same distance above it');
    assert.equal(heightAt(mound, 1600, 0).toFixed(2), '0.00');
});

test('Dig fills its pit to the line the switch asks for, and never fills a mound', () => {
    const field = flatField();
    const config = { shape: 'rectangle', strength: 1, falloff: 'linear', depth: 300, slope: 45, water: true, waterDepth: 100 };
    regionAt(field, 'dig', config);

    assert.equal(waterAt(field, 0, 0), -200, 'the line is the floor plus the depth asked for');
    assert.equal(waterAt(field, 1600, 0), null, 'and no line outside the pit');
    const wet = colourAt(field, 0, 0);
    assert.ok(wet[2] > wet[0], 'the water is laid in its own colour, which is bluer than it is red');

    // Filled past its own rim it is full, not a dome of water standing proud.
    const brimming = flatField();
    regionAt(brimming, 'dig', { ...config, waterDepth: 2000 });
    assert.equal(waterAt(brimming, 0, 0), 0, 'held to the ground the pit was cut out of');

    const dry = flatField();
    regionAt(dry, 'dig', config, REGION_DRAG, { invert: true });
    assert.equal(waterAt(dry, 0, 0), null, 'and a mound holds none: a line over it would be a sheet in the air');
});

test('Hills\' rows are the region, how many hills, their heights and widths as ranges, and a seed', () => {
    assert.deepEqual(Object.keys(sculptRanges('hills')),
        ['shape', 'edge', 'strength', 'falloff', 'count', 'height', 'width', 'seed']);
    assert.equal(sculptRanges('hills').count.step, 1, 'a count is whole');
    assert.equal(sculptRanges('hills').height.kind, 'span', 'and the heights are a range the hills are drawn from');
    assert.equal(sculptRanges('hills').width.kind, 'span');
    // Lower and rounder than Mountain's one peak, which is the whole tool.
    assert.ok(sculptRanges('hills').height.default[1] < sculptRanges('raise').height.default * 1.5);
});

test('Hills raises a field of domes inside its region, repeatable from its seed', () => {
    const config = { shape: 'rectangle', strength: 1, falloff: 'linear', count: 12, height: [100, 300], width: [400, 1200], seed: 7 };
    const field = flatField();
    assert.ok(regionAt(field, 'hills', config) > 0);

    let high = 0;
    let moved = 0;
    for (let i = 0; i < field.count; i++) {
        if (field.height[i] !== 0) moved++;
        if (field.height[i] > high) high = field.height[i];
    }
    assert.ok(moved > 100, `the region is filled with them (${moved} vertices moved)`);
    assert.ok(high > 50, `and they stand up (${high.toFixed(2)})`);
    assert.equal(heightAt(field, 2400, 0).toFixed(2), '0.00', 'nothing outside the region rose');

    // One hill never stands above the top of its range; a field of them adds
    // where they overlap, which is what laying them over the ground rather
    // than onto it means. Only the ceiling is read, because a hill is placed
    // across the square the region reaches and clipped by the region's own
    // weight - one whose middle falls near the edge shows only its skirt.
    const onlyHill = seed => {
        const one = flatField();
        regionAt(one, 'hills', { ...config, count: 1, seed });
        let tallest = 0;
        for (let i = 0; i < one.count; i++) if (one.height[i] > tallest) tallest = one.height[i];
        return tallest;
    };
    const peak = onlyHill(7);
    assert.ok(peak > 0 && peak <= 300, `one hill is no taller than its range allows (${peak.toFixed(2)})`);

    // And the heights are drawn from the range rather than taken off one end of
    // it, which is what makes a field of them varied without a second stroke.
    const peaks = [3, 11, 19, 23, 31].map(onlyHill);
    assert.ok(new Set(peaks.map(h => h.toFixed(1))).size > 2,
        `hills are drawn from their range rather than all one height (${peaks.map(h => h.toFixed(1)).join(', ')})`);

    // The same seed is the same field, which is what lets a stroke be read back
    // out of a file and drawn again exactly as it was.
    const again = flatField();
    regionAt(again, 'hills', config);
    for (let i = 0; i < field.count; i++) assert.equal(again.height[i], field.height[i], `vertex ${i}`);

    const other = flatField();
    regionAt(other, 'hills', { ...config, seed: 8 });
    let same = true;
    for (let i = 0; i < field.count; i++) if (other.height[i] !== field.height[i]) same = false;
    assert.equal(same, false, 'and another seed is another field');

    // The hills are added to the ground rather than written over it, so a field
    // of them laid on a slope rolls along the slope.
    const slope = rampField(4);
    const bare = rampField(4);
    regionAt(slope, 'hills', config);
    let rose = 0;
    for (let i = 0; i < slope.count; i++) {
        // Not one vertex is lower than the ramp was. Written over the ground
        // rather than added to it, a hill of 150 standing where the ramp was
        // 400 *lowers* that ground, and the slope stops being a slope - which
        // counting the risen vertices alone cannot see.
        assert.ok(slope.height[i] >= bare.height[i] - 0.001,
            `vertex ${i}: ${slope.height[i].toFixed(2)} is below the ramp's ${bare.height[i].toFixed(2)}`);
        if (slope.height[i] > bare.height[i] + 1) rose++;
    }
    assert.ok(rose > 100, 'the slope is still a slope with hills on it');

    const hollow = flatField();
    regionAt(hollow, 'hills', config, REGION_DRAG, { invert: true });
    for (let i = 0; i < field.count; i++) assert.equal(hollow.height[i].toFixed(4), (-field.height[i]).toFixed(4), `vertex ${i}`);
});

test('Plateau\'s rows are the region, the height of its top, its wall, its scree and the share the scree carries', () => {
    assert.deepEqual(Object.keys(sculptRanges('plateau')),
        ['shape', 'strength', 'falloff', 'height', 'wall', 'scree', 'apron']);
    assert.ok(sculptRanges('plateau').wall.default > sculptRanges('plateau').scree.default,
        'a wall is steeper than the talus at its foot');
    assert.equal(sculptRanges('plateau').apron.percent, true);
});

test('Plateau raises a flat top with a wall under it and an apron at its foot', () => {
    const field = flatField();
    const config = { shape: 'rectangle', strength: 1, falloff: 'linear', height: 400, wall: 70, scree: 20, apron: 0.25 };
    assert.ok(regionAt(field, 'plateau', config) > 0);

    assert.equal(heightAt(field, 0, 0).toFixed(2), '400.00', 'the top is the height above the ground it rose from');
    assert.equal(heightAt(field, 600, 0).toFixed(2), '400.00', 'and flat across the whole of it');
    assert.equal(heightAt(field, 1600, 0).toFixed(2), '0.00', 'with nothing outside the region moved');

    // The band is the two slopes end to end, so the ground climbs gently
    // through the apron and steeply above it.
    const band = sculptRegionEdge('plateau', config);
    const inAt = share => heightAt(field, 1200 - band * share, 0);
    assert.ok(inAt(0.2) > 0 && inAt(0.2) < 100, `the apron carries the first quarter of the rise (${inAt(0.2).toFixed(2)})`);
    const screeClimb = inAt(0.5) - inAt(0.2);
    const wallClimb = inAt(0.95) - inAt(0.65);
    assert.ok(wallClimb > screeClimb * 2,
        `and the wall above it is the steeper of the two (${wallClimb.toFixed(2)} against ${screeClimb.toFixed(2)})`);

    // It raises and never cuts, so a plateau drawn over a mountainside is a
    // shelf on the mountain rather than a lid over it. The spur stands off the
    // middle of the region, which is where the top is measured from.
    const hill = flatField();
    for (let i = 0; i < hill.count; i++) {
        if (Math.abs(fieldX(hill, i) - hill.originX - 600) < 120) hill.height[i] = 900;
    }
    regionAt(hill, 'plateau', config);
    assert.equal(heightAt(hill, 600, 0).toFixed(2), '900.00', 'the higher ground is left where it was');
    assert.equal(heightAt(hill, 0, 0).toFixed(2), '400.00', 'and the ground beside it is raised to the top');

    const basin = flatField();
    regionAt(basin, 'plateau', config, REGION_DRAG, { invert: true });
    assert.equal(heightAt(basin, 0, 0).toFixed(2), '-400.00', 'and ctrl sinks the same profile into a basin');
});

test('Dunes\' rows are the region, the wind, the spacing, the height, the wandering and a seed', () => {
    assert.deepEqual(Object.keys(sculptRanges('dunes')),
        ['shape', 'edge', 'strength', 'falloff', 'heading', 'apart', 'height', 'wander', 'seed']);
    assert.equal(sculptRanges('dunes').heading.step, 1, 'whole degrees, as every heading in the project is');
    assert.equal(sculptRanges('dunes').apart.low, GROUND_STEP * 2,
        'a crest and the trough beside it never fall between the same pair of vertices');
    assert.equal(sculptRanges('dunes').height.high, sculptRanges('noise').height.high,
        'a height laid over the ground rather than one the ground is moved to');
});

test('Dunes ridges the ground across its wind and lays sand as it draws', () => {
    const field = flatField();
    const config = { shape: 'rectangle', strength: 1, falloff: 'linear', heading: 90, apart: 480, height: 80, wander: 0, seed: 1 };
    assert.ok(regionAt(field, 'dunes', config) > 0);

    // On 090 the wind runs west to east, so the crests lie north to south: the
    // ground rises and falls along x and holds its height along z.
    const row = [];
    for (let x = -960; x <= 960; x += 80) row.push(heightAt(field, x, 0));
    assert.ok(Math.max(...row) > 60, `a crest stands up (${Math.max(...row).toFixed(2)})`);
    assert.ok(Math.min(...row) < 5, `with a trough between (${Math.min(...row).toFixed(2)})`);
    assert.ok(row.every(h => h >= -0.01), 'and the dunes sit on the ground rather than cutting into it');

    for (const z of [-400, 0, 400]) {
        assert.equal(heightAt(field, 240, z).toFixed(1), heightAt(field, 240, 0).toFixed(1),
            `the crest holds its height along its own length at z=${z}`);
    }

    const sand = colourAt(field, 0, 0);
    assert.ok(sand[0] > sand[2], 'the sand is laid in its own colour, which is redder than it is blue');
    assert.equal(colourAt(field, 2400, 0)[0].toFixed(3), colourAt(flatField(), 2400, 0)[0].toFixed(3),
        'and none of it outside the region');

    // Turned a quarter of the circle the crests lie the other way.
    const turned = flatField();
    regionAt(turned, 'dunes', { ...config, heading: 0 });
    assert.notEqual(heightAt(turned, 240, 0).toFixed(1), heightAt(field, 240, 0).toFixed(1));

    const cut = flatField();
    regionAt(cut, 'dunes', config, REGION_DRAG, { invert: true });
    for (let i = 0; i < field.count; i++) assert.equal(cut.height[i].toFixed(4), (-field.height[i]).toFixed(4), `vertex ${i}`);
});

test('Coastline keeps the region as land, takes the ground beyond it under the sea and lays a beach between', () => {
    const field = flatField();
    for (let i = 0; i < field.count; i++) field.height[i] = 200;
    const config = { shape: 'rectangle', strength: 1, falloff: 'linear', sea: 20, depth: 200, beach: 600 };
    assert.ok(regionAt(field, 'coastline', config) > 0);

    assert.equal(heightAt(field, 0, 0).toFixed(2), '200.00', 'the land inside the region is kept');
    assert.equal(heightAt(field, 3000, 0).toFixed(2), '-180.00', 'the ground beyond the beach is the sea floor');
    const beach = heightAt(field, 1200 - 300, 0);
    assert.ok(beach > -180 && beach < 200, `and the beach falls from the one to the other (${beach.toFixed(2)})`);

    assert.equal(waterAt(field, 3000, 0), 20, 'the water rests at the sea\'s own level');
    assert.equal(waterAt(field, 0, 0), null, 'and the land is dry');
    const sea = colourAt(field, 3000, 0);
    assert.ok(sea[2] > sea[0], 'the sea is laid in the water\'s colour');
    // The dry beach is the inner part of the band - below about half of it the
    // ground has already fallen under the sea's level, which is the shoreface.
    const sand = colourAt(field, 1200 - 600 * 0.8, 0);
    assert.ok(sand[0] > sand[2], 'and the beach above the water in the sand\'s');

    const lake = flatField();
    for (let i = 0; i < lake.count; i++) lake.height[i] = 200;
    regionAt(lake, 'coastline', config, REGION_DRAG, { invert: true });
    assert.equal(heightAt(lake, 0, 0).toFixed(2), '-180.00', 'ctrl takes the region under instead');
    assert.equal(heightAt(lake, 3000, 0).toFixed(2), '200.00', 'and keeps the ground beyond it, which is a lake');
});

/**
 * Coastline is the one pass that writes ground its region does not reach, so
 * the clip cannot be multiplied into the region's own weight for it: read off
 * the product, ground a lasso cut away weighs nothing and is flooded, which is
 * the opposite of what the lasso was asked for.
 */
test('a live selection bounds where a coastline acts rather than reducing the land it keeps', () => {
    const field = flatField();
    for (let i = 0; i < field.count; i++) field.height[i] = 200;
    applySculpt(field, {
        type: SCULPT_TYPE, tool: 'coastline',
        config: { shape: 'rectangle', strength: 1, falloff: 'linear', sea: 20, depth: 200, beach: 600 },
        footprint: sculptRegion('coastline', REGION_DRAG, { shape: 'rectangle', beach: 600 }),
        clip: { kind: 'rect', x: 0, z: 0, width: 6000, depth: 6000, feather: 0 }
    });

    assert.equal(heightAt(field, 0, 0).toFixed(2), '200.00', 'the land is still land');
    assert.equal(heightAt(field, 2400, 0).toFixed(2), '-180.00', 'the sea inside the selection is cut');
    assert.equal(heightAt(field, 5000, 0).toFixed(2), '200.00', 'and the ground the selection cut away is left alone, not flooded');
    assert.equal(waterAt(field, 5000, 0), null);
});

/**
 * A selection's edge is feathered - a lasso declares no feather of its own, so
 * it takes the sampling's - and the band where its weight is neither nothing
 * nor the whole of it falls inside the land a coastline keeps.
 *
 * Read off the product `applySculpt` multiplies, that band is part land and
 * part sea, so ground inside both the region and the selection is cut toward
 * the sea floor: 200 came back as 149.90 a band inside a selection drawn in
 * the land. Gating on the clip alone fixes only its hard edge, which is the
 * one case a selection written `feather: 0` has; reading the two apart has to
 * hold across the whole of a selection, so the pass divides it back out.
 */
test('a coastline keeps the land inside a feathered selection, not only inside a hard-edged one', () => {
    // A region of +-3000 under a 600 beach is at full weight inward of 2400,
    // so a selection of +-1000 puts its feathered band deep inside that land.
    const drag = [{ x: -3000, z: -3000 }, { x: 3000, z: 3000 }];
    const config = { shape: 'rectangle', strength: 1, falloff: 'linear', sea: 20, depth: 200, beach: 600 };
    const coast = clip => {
        const field = liftedField(200);
        applySculpt(field, {
            type: SCULPT_TYPE, tool: 'coastline', config,
            footprint: sculptRegion('coastline', drag, config), clip
        });
        return field;
    };

    const square = { kind: 'rect', x: 0, z: 0, width: 2000, depth: 2000 };
    const hard = coast({ ...square, feather: 0 });
    const soft = coast({ ...square });

    for (const x of [0, 800, 880, 960]) {
        assert.equal(heightAt(hard, x, 0).toFixed(2), '200.00', `the land ${x} out is kept under a hard-edged selection`);
        assert.equal(heightAt(soft, x, 0).toFixed(2), '200.00', `and under a feathered one, where the band runs from 840 to 1000`);
    }
});

/**
 * A field with relief in it: ground falling away to the east with a little
 * undulation across it both ways, which is what rain gathers into channels on.
 *
 * A flat field is no use to Hydraulic erosion - there is nowhere for a drop to
 * run - and a plain ramp is no use either, since every drop on it runs the same
 * straight line and the rain cuts the slope evenly rather than into gullies.
 */
function reliefField() {
    const field = flatField();
    for (let i = 0; i < field.count; i++) {
        const x = fieldX(field, i) - field.originX;
        const z = fieldZ(field, i) - field.originZ;
        field.height[i] = 600 - (x + 1200) * 0.25
            + Math.sin(x / 300) * 30 + Math.cos(x / 210) * 20
            + Math.sin(z / 260) * 60 + Math.cos(z / 170) * 35;
    }
    return field;
}

/** Every move a stroke made to a field, against the heights it was handed. */
function movesOf(field, was) {
    let raised = 0, cut = 0, highest = 0, deepest = 0, net = 0;
    for (let i = 0; i < field.count; i++) {
        const move = field.height[i] - was[i];
        net += move;
        if (move > 0) { raised++; if (move > highest) highest = move; }
        if (move < 0) { cut++; if (move < deepest) deepest = move; }
    }
    return { raised, cut, highest, deepest, net };
}

test('Hydraulic erosion\'s rows are the region, the rain, how far a drop runs, how deep it cuts, its sediment and a seed', () => {
    assert.deepEqual(Object.keys(sculptRanges('hydraulic')),
        ['shape', 'edge', 'strength', 'falloff', 'drops', 'run', 'depth', 'sediment', 'seed']);
    assert.equal(sculptGesture('hydraulic'), SCULPT_REGION_GESTURE);
    assert.equal(sculptEdgeShown('hydraulic'), true, 'the gullies are inside the region rather than at its edge, so the row is read');

    // The depth is Noise's own bounds, the two being the same kind of thing - a
    // weathering laid over the ground rather than a height it is moved to.
    assert.equal(sculptRanges('hydraulic').depth.low, sculptRanges('noise').height.low);
    assert.equal(sculptRanges('hydraulic').depth.high, sculptRanges('noise').height.high);
    // And the run is floored at one sample of the ground, under which a drop
    // never leaves the vertex it fell on.
    assert.equal(sculptRanges('hydraulic').run.low, GROUND_STEP);
    assert.ok(sculptRanges('hydraulic').drops.low >= 10, 'rain of nothing is a tool that does nothing');
    assert.ok(sculptRanges('hydraulic').drops.high * sculptRanges('hydraulic').run.high / GROUND_STEP <= 200000,
        'and the two together bound what one stroke costs: 2000 drops of an 8000 unit run is 200,000 readings');
    assert.equal(sculptRanges('hydraulic').sediment.low, 0);
    assert.equal(sculptRanges('hydraulic').sediment.high, 1);
});

/**
 * The rain is worked once over the region and the answer scaled, so `DEPTH` is
 * the deepest cut the stroke makes rather than a figure inside the arithmetic
 * that nothing could be read off the ground afterwards.
 */
test('Hydraulic erosion cuts the slopes the rain runs down and lays what it carries in the hollows', () => {
    const config = {
        shape: 'rectangle', strength: 1, falloff: 'linear', edge: 200,
        drops: 400, run: 1600, depth: 60, sediment: 0.6, seed: 1
    };

    const field = reliefField();
    const was = Float32Array.from(field.height);
    assert.ok(regionAt(field, 'hydraulic', config) > 0);

    const moves = movesOf(field, was);
    assert.equal(moves.deepest.toFixed(2), '-60.00', 'the deepest cut is the depth asked for, exactly');
    assert.ok(moves.cut > 100, `and the rain cut a great many vertices (${moves.cut})`);
    assert.ok(moves.raised > 0, `laying what it carried in the hollows (${moves.raised} raised)`);
    assert.ok(moves.net < 0, 'with less than it cut laid back, the rest carried out of the region');

    // Flat ground has no fall in it, so no drop goes anywhere and nothing is
    // cut - which is the one state the scaling could have divided by.
    const flat = flatField();
    assert.ok(regionAt(flat, 'hydraulic', config) > 0, 'the region still weighs the ground');
    for (let i = 0; i < flat.count; i++) assert.equal(flat.height[i], 0, `vertex ${i} is where it was`);

    // The depth is the scale and nothing else: twice the figure is twice the
    // cut, and half the strength is half of it again.
    for (const depth of [20, 200]) {
        const deeper = reliefField();
        regionAt(deeper, 'hydraulic', { ...config, depth });
        assert.equal(movesOf(deeper, was).deepest.toFixed(2), (-depth).toFixed(2), `a depth of ${depth}`);
    }
    const gentle = reliefField();
    regionAt(gentle, 'hydraulic', { ...config, strength: 0.5 });
    assert.equal(movesOf(gentle, was).deepest.toFixed(2), '-30.00', 'half the strength goes half the way');

    // Sediment of nothing carries everything out of the region, so nothing at
    // all is raised; more of it lays more back and leaves less of a loss.
    const incised = reliefField();
    regionAt(incised, 'hydraulic', { ...config, sediment: 0 });
    const alone = movesOf(incised, was);
    assert.equal(alone.raised, 0, 'nothing is laid where nothing settles');
    assert.equal(alone.deepest.toFixed(2), '-60.00', 'and the cut is the depth asked for either way');

    const laden = reliefField();
    regionAt(laden, 'hydraulic', { ...config, sediment: 1 });
    const all = movesOf(laden, was);
    assert.ok(all.raised > moves.raised, `every grain laid again raises more ground (${all.raised} to ${moves.raised})`);
    assert.ok(all.net > moves.net && moves.net > alone.net, 'and the more that settles the less leaves the region');

    // The same rain twice is the same ground, a different seed is different
    // ground, and ctrl lays the whole answer the other way up.
    const again = reliefField();
    regionAt(again, 'hydraulic', config);
    for (let i = 0; i < field.count; i++) assert.equal(again.height[i], field.height[i], `vertex ${i} repeats on its seed`);

    const other = reliefField();
    regionAt(other, 'hydraulic', { ...config, seed: 2 });
    let differs = 0;
    for (let i = 0; i < other.count; i++) if (Math.abs(other.height[i] - field.height[i]) > 0.01) differs++;
    assert.ok(differs > 100, `a second seed is a different rain (${differs} vertices)`);

    const ridged = reliefField();
    regionAt(ridged, 'hydraulic', config, REGION_DRAG, { invert: true });
    for (let i = 0; i < field.count; i++) {
        // To a thousandth of a unit rather than to the bit: the two answers are
        // one sum negated, and a float negated and added to a height does not
        // land on the same bit as the height it was taken from.
        assert.ok(Math.abs((ridged.height[i] - was[i]) + (field.height[i] - was[i])) < 1e-3, `vertex ${i}`);
    }
});

/**
 * `DEPTH` is the deepest cut **the stroke makes**, which is why the scale is
 * measured against the rain's answer with the region's weight already in it.
 *
 * The drops are drawn across the square the tiling put round the region, as the
 * hills are, and that square is wider than the figure: a 2400 unit box carries
 * its band outward and a rectangle's is measured round its diagonal, so rain
 * falls a good way outside the ground the region weighs at all. Measured
 * against the raw answer instead, a steep piece of ground out there sets the
 * scale for everything inside, and the figure on the row quietly stops being
 * the depth - 54.26 units of cut where 60 was asked for, on the field below.
 */
test('the depth is measured against the cut the region will keep, not the deepest the rain made anywhere', () => {
    // Gentle ground falling east, with a steep cone standing just outside the
    // region's own figure and inside the square the drops are drawn across.
    const field = flatField();
    for (let i = 0; i < field.count; i++) {
        const x = fieldX(field, i) - field.originX;
        const z = fieldZ(field, i) - field.originZ;
        const out = Math.hypot(x - 1500, z);
        field.height[i] = 400 - x * 0.08 + Math.sin(x / 300) * 20 + Math.cos(z / 240) * 25
            + (out < 380 ? (380 - out) * 2.2 : 0);
    }
    const was = Float32Array.from(field.height);

    const config = {
        shape: 'rectangle', strength: 1, falloff: 'linear', edge: 200,
        drops: 600, run: 2400, depth: 60, sediment: 0.6, seed: 3
    };
    assert.ok(regionAt(field, 'hydraulic', config) > 0);
    assert.equal(movesOf(field, was).deepest.toFixed(2), '-60.00',
        'the deepest cut inside the region is the depth asked for, whatever the rain did outside it');
});

/**
 * Where the rain fell is the seed's to say and is pure; where a drop ran is the
 * ground's and is the pass. Read through the field the same question goes past
 * a clipping by the region, a clipping by any selection and a sampling every 80
 * units, and the answer cannot tell rain drawn from the square apart from rain
 * that all fell on one vertex - which is the mutant `sculptHills` was given a
 * line of its own for.
 */
test('the drops a region is rained on are drawn across its square and repeat on their seed', () => {
    const box = { minX: -1000, maxX: 1000, minZ: -600, maxZ: 600 };
    const config = { drops: 40, seed: 7 };

    const drops = sculptRaindrops(config, box);
    assert.equal(drops.length, 40);
    for (const drop of drops) {
        assert.ok(drop.x >= box.minX && drop.x <= box.maxX, `a drop fell inside the square across (${drop.x})`);
        assert.ok(drop.z >= box.minZ && drop.z <= box.maxZ, `and down it (${drop.z})`);
        assert.ok(Object.isFrozen(drop), 'and cannot be rewritten by whoever reads it');
    }
    assert.ok(new Set(drops.map(drop => `${drop.x},${drop.z}`)).size > 30, 'the rain is spread rather than stacked');
    assert.ok(Math.max(...drops.map(drop => drop.x)) - Math.min(...drops.map(drop => drop.x)) > 1200,
        'across most of the square\'s own width');

    assert.deepEqual(sculptRaindrops(config, box), drops, 'the same seed is the same rain');
    assert.notDeepEqual(sculptRaindrops({ ...config, seed: 8 }, box), drops, 'and a second seed is different rain');

    // A count is whole, which no row can say, and a square with no room in it
    // holds nothing - the same two answers `sculptHills` gives.
    assert.equal(sculptRaindrops({ ...config, drops: 4.2 }, box).length, 4);
    assert.deepEqual(sculptRaindrops(config, null), []);
    assert.deepEqual(sculptRaindrops(config, { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }), []);
});

test('Copy ground\'s rows are the region, how far off and which way the ground comes from, its turn, its mirror and its match', () => {
    assert.deepEqual(Object.keys(sculptRanges('copy')),
        ['shape', 'edge', 'strength', 'falloff', 'away', 'heading', 'turn', 'mirror', 'match']);
    assert.equal(sculptGesture('copy'), SCULPT_REGION_GESTURE);
    assert.equal(sculptEdgeShown('copy'), true, 'the band is what lets the patch into the ground round it');

    // The heading is Dunes' own row, both being a direction over the ground read
    // through the one `bearingToDirection`.
    assert.equal(sculptRanges('copy').heading.low, sculptRanges('dunes').heading.low);
    assert.equal(sculptRanges('copy').heading.high, sculptRanges('dunes').heading.high);
    assert.equal(sculptRanges('copy').away.low, GROUND_STEP, 'a source under one sample of the ground is the patch itself');
    assert.equal(sculptRanges('copy').turn.default, 0, 'a copy is laid the way it was read unless a row says otherwise');
    assert.equal(sculptRanges('copy').mirror.default, false);
    assert.equal(sculptRanges('copy').match.default, true, 'and it lands at the height of the ground it is laid on');
});

/**
 * A dome standing on otherwise flat ground, `away` units off along the heading
 * the row opens on - which is 090, and so **west** of the patch, the card
 * counting clockwise from +Z and east therefore lying on -X. There is one
 * compass frame in the simulator; a patch taken from 090 comes from the same
 * side a strip laid on 090 points along.
 */
function domeField(away = 2400, peak = 500, radius = 900) {
    const lie = bearingToDirection(90);
    const field = flatField();
    for (let i = 0; i < field.count; i++) {
        const x = fieldX(field, i) - field.originX - lie.x * away;
        const z = fieldZ(field, i) - field.originZ - lie.z * away;
        const out = Math.hypot(x, z);
        field.height[i] = out < radius ? peak * (1 - out / radius) ** 2 : 0;
    }
    return field;
}

test('Copy ground lays the ground from AWAY units off along its heading, and leaves the source where it was', () => {
    const config = {
        shape: 'ellipse', strength: 1, falloff: 'linear', edge: 200,
        away: 2400, heading: 90, turn: 0, mirror: false, match: false
    };
    const lie = bearingToDirection(90);
    const sourceX = lie.x * 2400;

    const field = domeField();
    assert.equal(heightAt(field, sourceX, 0).toFixed(2), '500.00', 'the dome the patch is going to read');
    assert.equal(heightAt(field, 0, 0).toFixed(2), '0.00', 'and flat ground where it will be laid');

    assert.ok(regionAt(field, 'copy', config) > 0);
    assert.equal(heightAt(field, 0, 0).toFixed(2), '500.00', 'the patch takes the ground from the source');
    assert.equal(heightAt(field, sourceX, 0).toFixed(2), '500.00', 'and the source is left exactly where it was');
    assert.equal(heightAt(field, 400, 0).toFixed(2), heightAt(field, sourceX + 400, 0).toFixed(2),
        'every vertex of the patch reading the ground at the same offset');

    // The colour travels with the height: a patch of dunes that arrived without
    // its sand would be half a copy.
    const painted = domeField();
    for (let i = 0; i < painted.count; i++) {
        const near = Math.abs(fieldX(painted, i) - painted.originX - sourceX) < 900;
        painted.color[i * 3] = near ? 1 : 0.2;
        painted.color[i * 3 + 1] = near ? 0.2 : 0.4;
        painted.color[i * 3 + 2] = 0.2;
    }
    regionAt(painted, 'copy', config);
    assert.equal(colourAt(painted, 0, 0)[0].toFixed(2), '1.00', 'the patch is the source\'s colour');
    assert.equal(colourAt(painted, 0, 0)[1].toFixed(2), '0.20');

    // Half the strength goes half the way into the ground that was there, which
    // is what the strength means for every tool in the group.
    const half = domeField();
    regionAt(half, 'copy', { ...config, strength: 0.5 });
    assert.equal(heightAt(half, 0, 0).toFixed(2), '250.00');

    // Ctrl reads the ground on the other side of the patch, which is the same
    // reach read backwards - here flat ground, the dome being west of it.
    const other = domeField();
    regionAt(other, 'copy', config, REGION_DRAG, { invert: true });
    assert.equal(heightAt(other, 0, 0).toFixed(2), '0.00');
});

/**
 * A patch whose source overlaps it has to read the ground as it stood, or it
 * reads ground it has already laid: the vertices are walked a row at a time
 * with x running fastest, so a source a few hundred units west of the patch is
 * ground this pass wrote a moment ago. Read live, a ramp copied 400 units along
 * itself comes out dead level at the offset of the last vertex read - -300
 * everywhere rather than the ramp moved.
 */
test('a patch whose source overlaps it reads the ground as it stood, not the ground it has laid', () => {
    const field = flatField();
    for (let i = 0; i < field.count; i++) field.height[i] = (fieldX(field, i) - field.originX) * 0.25;

    // Heading 090 is -X, so the source stands 400 units west: every vertex of
    // the patch reads the ramp 400 units back, which is 100 units lower.
    const config = {
        shape: 'rectangle', strength: 1, falloff: 'linear', edge: 200,
        away: 400, heading: 90, turn: 0, mirror: false, match: false
    };
    assert.ok(regionAt(field, 'copy', config) > 0);
    assert.equal(heightAt(field, 0, 0).toFixed(2), '-100.00', 'the ramp arrives 100 units lower, which is 400 units of it');
    assert.equal(heightAt(field, 400, 0).toFixed(2), '0.00', 'and still a ramp rather than a level shelf');
    assert.equal(heightAt(field, -400, 0).toFixed(2), '-200.00');
});

test('a patch is turned, flipped and brought to the level of the ground it lands on', () => {
    const config = {
        shape: 'ellipse', strength: 1, falloff: 'linear', edge: 200,
        away: 2400, heading: 90, turn: 0, mirror: false, match: false
    };
    const lie = bearingToDirection(90);
    const sourceX = lie.x * 2400;

    /** A ridge four times as long as it is wide, running east and west. */
    const ridgeField = () => {
        const field = flatField();
        for (let i = 0; i < field.count; i++) {
            const x = fieldX(field, i) - field.originX - sourceX;
            const z = fieldZ(field, i) - field.originZ;
            const out = Math.hypot(x / 4, z);
            field.height[i] = out < 200 ? 400 * (1 - out / 200) : 0;
        }
        return field;
    };

    const laid = ridgeField();
    regionAt(laid, 'copy', config);
    const along = Number(heightAt(laid, 600, 0).toFixed(1));
    const across = Number(heightAt(laid, 0, 600).toFixed(1));
    assert.ok(along > across, `the ridge arrives running east and west (${along} along, ${across} across)`);

    const turned = ridgeField();
    regionAt(turned, 'copy', { ...config, turn: 90 });
    assert.equal(Number(heightAt(turned, 600, 0).toFixed(1)), across, 'a quarter turn lays it north and south');
    assert.equal(Number(heightAt(turned, 0, 600).toFixed(1)), along);

    // A ridge is symmetrical about both of its own axes, so a quarter turn one
    // way and a quarter turn the other lay it identically - the two assertions
    // above say the ridge was turned and say nothing about which way. The
    // figure that tells them apart is one with a long side and a short one: a
    // wedge rising to the north of the source, which is also what the mirror
    // is read off below.
    const wedgeField = () => {
        const field = flatField();
        for (let i = 0; i < field.count; i++) {
            const x = fieldX(field, i) - field.originX - sourceX;
            const z = fieldZ(field, i) - field.originZ;
            field.height[i] = Math.abs(x) < 800 && Math.abs(z) < 800 ? 400 + z / 4 : 0;
        }
        return field;
    };
    const plain = wedgeField();
    regionAt(plain, 'copy', config);
    const flipped = wedgeField();
    regionAt(flipped, 'copy', { ...config, mirror: true });
    assert.ok(heightAt(plain, 0, 400) > heightAt(plain, 0, -400), 'the wedge rises to the north');

    // Turned a quarter, the wedge rises to the west: the patch reads the source
    // at its own offset turned back by `TURN`, so the slope that ran south to
    // north runs east to west. Turned the other way it would rise to the east,
    // which is the one sign in the arithmetic a reader cannot check by eye.
    const quarter = wedgeField();
    regionAt(quarter, 'copy', { ...config, turn: 90 });
    assert.ok(heightAt(quarter, -400, 0) > heightAt(quarter, 400, 0),
        `a quarter turn carries the rise to the west, not the east `
        + `(${heightAt(quarter, -400, 0).toFixed(2)} west, ${heightAt(quarter, 400, 0).toFixed(2)} east)`);
    assert.equal(heightAt(quarter, -400, 0).toFixed(2), heightAt(plain, 0, 400).toFixed(2),
        'and it is the same rise, carried round a quarter of the circle');
    assert.equal(heightAt(flipped, 0, 400).toFixed(2), heightAt(plain, 0, -400).toFixed(2),
        'and flipped it rises to the south, the two sides swapped across the east-west line');

    // The match brings the patch's own level to the ground under the middle of
    // the patch, read through `regionLevel` - so a source pointed at the top of
    // a dome arrives with that top at the height of the ground it is laid on.
    const hollow = domeField();
    for (let i = 0; i < hollow.count; i++) {
        const out = Math.hypot(fieldX(hollow, i) - hollow.originX, fieldZ(hollow, i) - hollow.originZ);
        if (out < 1400) hollow.height[i] -= 200;
    }
    const unmatched = Float32Array.from(hollow.height);
    regionAt(hollow, 'copy', { ...config, match: true });
    assert.equal(heightAt(hollow, 0, 0).toFixed(2), '-200.00', 'the dome\'s own top lands on the ground under the patch');

    const kept = flatField();
    kept.height.set(unmatched);
    regionAt(kept, 'copy', { ...config, match: false });
    assert.equal(heightAt(kept, 0, 0).toFixed(2), '500.00', 'and unmatched it keeps the height it stood at');
});

/**
 * A field whose ground stands at one height everywhere, for a tool that reads
 * the ground it was drawn over rather than sea level.
 */
function liftedField(height = 500) {
    const field = flatField();
    field.height.fill(height);
    return field;
}

/**
 * The floor and the top are read from the ground under the middle of the
 * region, tile by tile - the reading `flattenLevel` makes for the same reason,
 * because every tile of the endless world has different ground under the same
 * canvas coordinate.
 */
test('a pit is cut below the ground it was dug out of, and a plateau rises from it', () => {
    const config = { shape: 'rectangle', strength: 1, falloff: 'linear', depth: 300, slope: 45, water: false };

    const pit = liftedField(500);
    regionAt(pit, 'dig', config);
    assert.equal(heightAt(pit, 0, 0).toFixed(2), '200.00', 'ground at 500 and a depth of 300 is a floor at 200');

    const sunk = liftedField(-700);
    regionAt(sunk, 'dig', config);
    assert.equal(heightAt(sunk, 0, 0).toFixed(2), '-1000.00', 'and ground below sea level is read the same way');

    const mesa = liftedField(500);
    regionAt(mesa, 'plateau', { shape: 'rectangle', strength: 1, falloff: 'linear', height: 400, wall: 70, scree: 20, apron: 0.25 });
    assert.equal(heightAt(mesa, 0, 0).toFixed(2), '900.00', 'and a top rises by its height from the ground under it');
});

/**
 * The line is never written for an inverted dig, and the guard that says so is
 * not the one that keeps a line off dry ground: at full strength a mound's
 * ground always ends up above the line, so the two read alike. Below full
 * strength a mound raised out of a hollow does not reach it, and then the only
 * thing keeping a sheet of water out of the air is the tool's own sense.
 */
test('a mound raised at half strength out of a hollow is still dry', () => {
    const field = flatField();
    for (let i = 0; i < field.count; i++) {
        if (Math.abs(fieldX(field, i) - field.originX - 600) < 120) field.height[i] = -900;
    }
    regionAt(field, 'dig',
        { shape: 'rectangle', strength: 0.5, falloff: 'linear', depth: 300, slope: 45, water: true, waterDepth: 100 },
        REGION_DRAG, { invert: true });

    assert.ok(heightAt(field, 600, 0) < -200, 'the trench is raised only part of the way to the mound\'s top');
    assert.equal(waterAt(field, 600, 0), null, 'and no line is laid over it');
});

/**
 * Where the hills stand, read without a field: a region's own square, a count,
 * two ranges and a seed. Pure, so what the placing comes to can be held
 * directly rather than inferred from the ground it moved - which is a reading
 * through two clippings and a sampling, and cannot tell a field of one height
 * from a field drawn out of its range.
 */
test('the hills a region comes to are drawn from their ranges and repeat on their seed', () => {
    const box = { minX: -1200, maxX: 1200, minZ: -1200, maxZ: 1200 };
    const config = { count: 12, height: [100, 300], width: [400, 1200], seed: 7 };

    const hills = sculptHills(config, box);
    assert.equal(hills.length, 12);
    for (const hill of hills) {
        assert.ok(hill.x >= box.minX && hill.x <= box.maxX, `a hill stands inside the square (${hill.x})`);
        assert.ok(hill.z >= box.minZ && hill.z <= box.maxZ, `and inside it the other way (${hill.z})`);
        assert.ok(hill.radius >= 200 && hill.radius <= 600, `half a width from its range (${hill.radius})`);
        assert.ok(hill.peak >= 100 && hill.peak <= 300, `and a height from its range (${hill.peak})`);
    }
    assert.ok(new Set(hills.map(hill => hill.peak.toFixed(3))).size > 6,
        'they are drawn from the range rather than taken off one end of it');
    assert.ok(new Set(hills.map(hill => hill.radius.toFixed(3))).size > 6, 'widths too');

    assert.deepEqual(sculptHills(config, box), hills, 'the same seed is the same field');
    assert.notDeepEqual(sculptHills({ ...config, seed: 8 }, box), hills, 'and another seed another field');

    // A count is whole, which no row can say, and a square with no room in it
    // holds nothing.
    assert.equal(sculptHills({ ...config, count: 4.2 }, box).length, 4);
    assert.deepEqual(sculptHills(config, null), []);
    assert.deepEqual(sculptHills(config, { minX: 0, maxX: 0, minZ: 0, maxZ: 0 }), []);
});

/**
 * A region picked by Select reaches the dock through the draft path rather than
 * through the sculpt panel, which is the only place the gesture goes into the
 * context. Its band still means something there - stepping it redraws the
 * region - and its shape does not, there being no next drag to draw.
 */
/**
 * Neither door lays anything for a tool that does not work yet.
 *
 * `chooseSculptTool` refuses an unbuilt tool, so the only way to reach the two
 * doors with one is to put it on the session directly - which is what a world
 * read out of a file can do, `BUILT_SCULPT_TOOLS` being a list that grows a
 * commit at a time while a saved session's chosen tool does not. Both doors
 * carry the same guard and both are read here, because a guard with no test is
 * a guard a mutation run takes out and nothing notices.
 *
 * **The region door's own guard is now covered twice over**, and that is worth
 * stating rather than leaving a reader to measure it. With Hydraulic erosion
 * and Copy ground built, every tool declared with the region gesture works, so
 * the only ids left to reach that door with are drawn by some other gesture -
 * and `sculptRegion` answers null for each of them anyway. The guard stays
 * because the door's question is its own and the next region tool declared
 * arrives unbuilt, which is what `laySculptRegion`'s docstring says; what it
 * cannot be given until then is a reading that fails without it.
 */
test('a sculpt tool that is not built lays nothing, through either door', () => {
    const state = onCanvas();
    assert.equal(chooseSculptTool(state, 'stamps'), false, 'the flyout will not choose it');

    // Stamps is declared in the region group and is not built; Canyon is
    // declared with the path gesture, which is not drawn at all.
    state.sculptTool = 'stamps';
    assert.equal(laySculptRegion(state, [{ x: -1200, z: -1200 }, { x: 1200, z: 1200 }], { size: 16000 }), false);
    assert.equal(buildDraft(state), null, 'and nothing is in hand');

    state.sculptTool = 'canyon';
    assert.equal(laySculptStroke(state, [[0, 0], [400, 0]], { size: 16000 }), false);
    assert.equal(buildDraft(state), null);

    assert.equal(committedPlacements(state).length, 0, 'the canvas is as empty as it opened');
});

test('a region picked by Select reads its band back live, and its shape not at all', () => {
    const state = onCanvas();
    chooseSculptTool(state, 'hills');
    laySculptRegion(state, [{ x: -1200, z: -1200 }, { x: 1200, z: 1200 }], { size: 16000 });
    acceptDraft(state);

    chooseBuildTool(state, 'select');
    assert.deepEqual(selectPlacement(state, 0), { picked: 0 }, 'the region is picked');

    const dock = dockContent(state, { size: 16000, camera: createBuildCamera(16000), fov: 60 });
    const pick = dock.sections.find(section => section.heading?.startsWith('SELECTED'));
    assert.ok(pick != null, 'the pick has a section of its own on Select\'s panel');
    const rows = pick.rows;
    const band = rows.find(row => row.name === 'edge');
    const shape = rows.find(row => row.name === 'shape');
    assert.ok(band != null, 'the band is on the panel');
    assert.equal(band.live, true, 'and live, because stepping it redraws the region');
    assert.ok(shape != null && shape.live === false,
        'the shape is drawn and not live, the next drag being what reads it');
});

/**
 * A region is written to a file and read back as the region it was: the schema
 * already names every one of the group's tools and takes any of the region
 * kinds as a footprint, so nothing about the file changed for the gesture.
 */
test('a sculpt region is written to a file and read back as the region it was', () => {
    const config = { shape: 'rectangle', strength: 1, falloff: 'linear', depth: 400, slope: 60, water: true, waterDepth: 150 };
    const footprint = sculptRegion('dig', [{ x: -800, z: -800 }, { x: 800, z: 800 }], config);
    const written = environmentDocument({
        name: 'Sample Valley', base: 'blank-canvas', elements: [],
        placements: [{ type: SCULPT_TYPE, tool: 'dig', config, footprint }]
    });
    const read = readEnvironmentDocument(JSON.stringify(written));
    assert.equal(read.ok, true, read.problems.join('; '));

    const back = read.world.placements[0];
    assert.equal(back.tool, 'dig');
    assert.equal(back.footprint.kind, 'rect');
    assert.equal(back.footprint.width, 1600);
    assert.equal(Math.round(back.footprint.feather), Math.round(footprint.feather), 'the wall it was drawn with');
    assert.equal(back.config.water, true);
    assert.equal(back.config.waterDepth, 150);

    // And it moves the ground the same way it did before it was written down.
    const first = flatField();
    const again = flatField();
    applySculpt(first, { type: SCULPT_TYPE, tool: 'dig', config, footprint });
    applySculpt(again, back);
    for (let i = 0; i < first.count; i++) assert.equal(again.height[i], first.height[i], `vertex ${i}`);
});

test('a tool said to be built before its pass is written lays a stroke that moves nothing', () => {
    const config = { radius: 800, strength: 1, falloff: 'smooth', height: 300 };
    const stroke = { type: SCULPT_TYPE, tool: 'canyon', config, footprint: sculptStroke([[0, 0]], config) };
    const field = flatField();
    // Handed a list that says Canyon works, which nothing has written a pass
    // for: the region is weighed, the ground is left where it was, and the
    // world is still drawn rather than thrown out half way through.
    assert.ok(applySculpt(field, stroke, [...BUILT_SCULPT_TOOLS, 'canyon']) > 0, 'the region still reaches ground');
    assert.equal(heightAt(field, 0, 0).toFixed(2), '0.00', 'and none of it moved');
});

test('every stroke of a world is replayed, in the order it was drawn', () => {
    const config = { radius: 800, strength: 1, falloff: 'smooth', height: 300 };
    const at = (x, z) => ({ type: SCULPT_TYPE, tool: 'raise', config, footprint: sculptStroke([[x, z]], config) });
    const field = buildEnvironment(getEnvironment('blank-canvas'), {
        elements: [at(-4000, 0), at(0, 0), at(4000, 0)], size: 16000, segments: 200
    });
    const bare = buildEnvironment(getEnvironment('blank-canvas'), { elements: [], size: 16000, segments: 200 });
    for (const x of [-4000, 0, 4000]) {
        assert.ok(heightAt(field, x, 0) - heightAt(bare, x, 0) > 290, `the stroke at ${x} moved the ground`);
    }
    assert.equal((heightAt(field, 2000, 0) - heightAt(bare, 2000, 0)).toFixed(2), '0.00', 'and nothing between them did');
});

test('a stroke of a tool that is not built moves nothing, and a stroke of no region moves nothing', () => {
    const config = { radius: 800, strength: 1, height: 300 };
    const region = sculptStroke([[0, 0]], config);
    assert.equal(applySculpt(flatField(), { type: SCULPT_TYPE, tool: 'canyon', config, footprint: region }), 0);
    assert.equal(applySculpt(flatField(), { type: SCULPT_TYPE, tool: 'raise', config, footprint: null }), 0);
    assert.equal(applySculpt(flatField(), { type: 'paint', config, footprint: region }), 0);
    // Smoothing is reached from any tool, built or not, since `shift` is the
    // brush's rather than the tool's.
    assert.ok(applySculpt(flatField(), { type: SCULPT_TYPE, tool: 'canyon', config: { ...config, smooth: true }, footprint: region }) > 0);
});

test('a stroke is clipped to the selection it was drawn inside', () => {
    const config = { radius: 800, strength: 1, falloff: 'smooth', height: 300 };
    const stroke = {
        type: SCULPT_TYPE, tool: 'raise', config,
        footprint: sculptStroke([[0, 0]], config),
        clip: { kind: 'rect', x: 400, z: 0, width: 800, depth: 2000, feather: 0 }
    };
    const field = flatField();
    applySculpt(field, stroke);
    assert.ok(heightAt(field, 400, 0) > 200, 'inside the clip the ground moved');
    assert.equal(heightAt(field, -600, 0).toFixed(2), '0.00', 'outside it, nothing did');
});

// --- The session ------------------------------------------------------------------------

test('a canvas opens on the first tool with the flyout shut and the first group open', () => {
    const state = onCanvas();
    assert.equal(buildSculptTool(state), DEFAULT_SCULPT_TOOL);
    assert.equal(sculptFlyoutOpen(state), false);
    assert.equal(buildSculptSection(state), 'shape');
    assert.deepEqual(sculptValues(state), { radius: 400, strength: 0.5, falloff: 'smooth', spacing: 0.25, height: 200 });
    assert.deepEqual(strokeValues(state), sculptValues(state), 'which is what a stroke tool\'s panel reads');
});

test('the flyout opens beside the tile and shuts behind a tool chosen from it', () => {
    const state = onCanvas();
    assert.equal(toggleSculptFlyout(state), true);
    assert.equal(sculptFlyoutOpen(state), true);
    assert.equal(toggleSculptFlyout(state, true), false, 'opening an open one moves nothing');
    assert.equal(closeSculptFlyout(state), true);
    assert.equal(closeSculptFlyout(state), false);

    toggleSculptFlyout(state, true);
    assert.equal(chooseSculptTool(state, 'raise'), true, 'the same tool chosen still shuts the flyout');
    assert.equal(sculptFlyoutOpen(state), false);
    assert.equal(chooseSculptTool(state, 'stamps'), false, 'a tool that is not built is refused');
    assert.equal(chooseSculptTool(state, 'hammer'), false);
    assert.equal(buildSculptTool(state), 'raise');
});

/**
 * Which item each of the menu's keys reaches. The focus and the roving tab stop
 * are the page's and are pinned in `test/page.test.js`; what is here is the
 * arithmetic, which is pure.
 */
test('the arrows and Home and End walk the flyout\'s menu, wrapping at either end', () => {
    assert.equal(FLYOUT_MENU_ORIENTATION, 'horizontal',
        'the value describes the walk the arrows make, which does not change with the wrap - the drawing is '
        + 'five across and three down at 320');

    for (const code of ['ArrowRight', 'ArrowDown']) {
        assert.equal(flyoutMenuStep(code, 0, 5), 1, `${code} steps to the item after`);
        assert.equal(flyoutMenuStep(code, 4, 5), 0, `${code} wraps round the end`);
        assert.equal(flyoutMenuStep(code, -1, 5), 0, `${code} opens at the first with nothing focused`);
    }
    for (const code of ['ArrowLeft', 'ArrowUp']) {
        assert.equal(flyoutMenuStep(code, 2, 5), 1, `${code} steps to the item before`);
        assert.equal(flyoutMenuStep(code, 0, 5), 4, `${code} wraps round the start`);
        assert.equal(flyoutMenuStep(code, -1, 5), 4,
            `${code} opens at the last with nothing focused, which stepping -1 would read as the one before it`);
    }
    assert.equal(flyoutMenuStep('Home', 3, 5), 0);
    assert.equal(flyoutMenuStep('End', 3, 5), 4);

    // Everything else is the menu's to leave alone - the tool keys above all,
    // which are read where every other key of the builder's is.
    for (const code of ['KeyR', 'Escape', 'Enter', 'Space', 'Tab', 'PageDown']) {
        assert.equal(flyoutMenuStep(code, 2, 5), null, code);
    }
    // And a menu with nothing in it is walked nowhere rather than to item -1.
    for (const code of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
        assert.equal(flyoutMenuStep(code, 0, 0), null, `${code} on an empty menu`);
    }
    assert.equal(flyoutMenuStep('ArrowRight', 9, 5), 0, 'and an index outside the menu is read as nothing focused');

    // One item is the whole menu: every key answers it, which is what keeps the
    // wrap from dividing by nothing.
    for (const code of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
        assert.equal(flyoutMenuStep(code, 0, 1), 0, `${code} on a menu of one`);
    }
});

test('the dock\'s groups fold one at a time, and the open one pressed again shuts it', () => {
    const state = onCanvas();
    assert.equal(openSculptSection(state, 'carve'), true);
    assert.equal(buildSculptSection(state), 'carve');
    assert.equal(openSculptSection(state, 'carve'), true);
    assert.equal(buildSculptSection(state), null);
    assert.equal(openSculptSection(state, 'nowhere'), false);
});

test('the panel leads with the tools as cards, then the brush, then the tool\'s own figures', () => {
    const state = onCanvas();
    const dock = dockContent(state, { size: 16000 });
    assert.equal(dock.kind, DOCK_SCULPT);
    assert.equal(dock.heading, SCULPT_HEADING);
    assert.deepEqual(dock.rows, [], 'every row is in a section');
    assert.deepEqual(dock.actions, [], 'and nothing is in hand to settle');

    assert.deepEqual(dock.sections.map(section => section.id),
        [sculptSection('shape'), sculptSection('carve'), sculptSection('weather'), sculptSection('region'),
            SCULPT_BRUSH_SECTION, SCULPT_TOOL_SECTION]);
    const [cards, , , , brush, own] = dock.sections;
    assert.equal(cards.folds, true);
    assert.equal(cards.open, true);
    assert.deepEqual(cards.shapes.flatMap(row => row.tools.map(tool => tool.id)),
        ['raise', 'smooth', 'flatten', 'terrace', 'pinch', 'smudge']);
    assert.equal(cards.shapes[0].tools[0].live, true, 'the chosen tool lit');
    assert.equal(cards.shapes[0].tools[0].art, 'assets/builder/sculpt-raise.svg');

    assert.equal(brush.heading, 'BRUSH');
    assert.deepEqual(brush.rows.map(row => row.name), SCULPT_BRUSH_ROWS);
    assert.equal(brush.rows.every(row => row.live), true, 'and every row of it live for a brush tool');

    assert.equal(own.heading, 'RAISE AND LOWER');
    assert.deepEqual(own.rows.map(row => row.name), ['height']);
});

/**
 * A region tool's panel is the same panel with the gesture's own rows in the
 * shared section: the shape the drag fills and the band at its edge in place of
 * the radius and the spacing, headed for what they are.
 */
test('a region tool\'s panel is headed REGION, and carries the shape and the band in place of the brush', () => {
    const state = onCanvas();
    chooseSculptTool(state, 'dig');
    const dock = dockContent(state, { size: 16000 });

    const [, , , , region, own] = dock.sections;
    assert.equal(region.id, SCULPT_BRUSH_SECTION, 'the section keeps its id, where the answers are routed');
    assert.equal(region.heading, 'REGION');
    assert.deepEqual(region.rows.map(row => row.name), ['shape', 'strength', 'falloff'],
        'and no EDGE row, a pit measuring its own wall');
    assert.equal(region.rows.every(row => row.live), true);

    assert.equal(own.heading, 'DIG');
    assert.deepEqual(own.rows.map(row => row.name), ['depth', 'slope', 'water', 'waterDepth']);
    assert.equal(own.rows.find(row => row.name === 'waterDepth').live, false,
        'the depth the water stands at waits on the switch above it');

    // Hills reads the row, so its band is there and live.
    chooseSculptTool(state, 'hills');
    const hills = dockContent(state, { size: 16000 }).sections[4];
    assert.deepEqual(hills.rows.map(row => row.name), ['shape', 'edge', 'strength', 'falloff']);
    assert.equal(hills.rows.every(row => row.live), true);
});

test('the panel\'s holder carries the tool\'s own rows as well as the brush\'s', () => {
    const state = onCanvas();
    setSculptValues(state, { radius: 800, height: 500 });
    const held = strokeHolderFor(state, SCULPT_TOOL);
    assert.deepEqual(held.config, { radius: 800, strength: 0.5, falloff: 'smooth', spacing: 0.25, height: 500 });
    // The ranges a caller holding only the tile's id can know are the brush's,
    // which is every sculpt tool's first rows and no tool's whole panel.
    assert.deepEqual(Object.keys(strokeRanges(SCULPT_TOOL)), SCULPT_BRUSH_ROWS);
});

test('a group folded shut draws no cards, and the brush comes to the top', () => {
    const state = onCanvas();
    openSculptSection(state, 'shape');
    const dock = dockContent(state, { size: 16000 });
    const cards = dock.sections.find(section => section.id === sculptSection('shape'));
    assert.equal(cards.open, false);
    assert.deepEqual(cards.shapes, []);
});

test('a row stepped is kept for the next stroke and written onto the stroke in hand', () => {
    const state = onCanvas();
    assert.equal(setSculptValues(state, { radius: 800, height: 500 }), false, 'nothing in hand to change');
    assert.equal(sculptValues(state).radius, 800);
    assert.equal(sculptValues(state).height, 500);

    assert.equal(laySculptStroke(state, [[0, 0], [400, 0]], { size: 16000 }), true);
    assert.equal(buildDraft(state).config.radius, 800, 'the stroke was laid with the brush as it stood');
    assert.equal(buildDraft(state).footprint.of.stamp.width, 1600);

    assert.equal(setSculptValues(state, { radius: 1600 }), true, 'and the stroke in hand is drawn again');
    assert.equal(buildDraft(state).config.radius, 1600);
    assert.equal(buildDraft(state).footprint.of.stamp.width, 3200, 'its region with it');
    assert.deepEqual(buildDraft(state).footprint.of.points, [[-200, 0], [200, 0]], 'about the same points');
});

test('each stroke is a placement of its own, with the one before it kept', () => {
    const state = onCanvas();
    assert.equal(laySculptStroke(state, [[0, 0], [400, 0]], { size: 16000 }), true);
    assert.equal(committedPlacements(state).length, 0, 'the newest stroke is in hand, so it can still be stepped');
    assert.equal(builtPlacements(state).length, 1);

    assert.equal(laySculptStroke(state, [[2000, 0], [2400, 0]], { size: 16000 }), true);
    assert.equal(committedPlacements(state).length, 1, 'the one before it is the world\'s now');
    assert.equal(builtPlacements(state).length, 2);
    assert.equal(committedPlacements(state)[0].type, SCULPT_TYPE);
    assert.equal(committedPlacements(state)[0].tool, 'raise');

    cancelDraft(state);
    assert.equal(committedPlacements(state).length, 1, 'and cancelling drops only the newest');
});

test('ctrl and shift at the press are written onto the stroke, and a pen\'s pressure scales it', () => {
    const state = onCanvas();
    laySculptStroke(state, [[0, 0]], { size: 16000, ctrl: true });
    assert.equal(buildDraft(state).config.invert, true);
    assert.equal(buildDraft(state).config.smooth, undefined, 'and nothing it did not ask for');
    acceptDraft(state);

    laySculptStroke(state, [[2000, 0]], { size: 16000, shift: true });
    assert.equal(buildDraft(state).config.smooth, true);
    acceptDraft(state);

    laySculptStroke(state, [[4000, 0]], { size: 16000, pointer: { type: 'pen', pressure: 0.5 } });
    assert.equal(buildDraft(state).config.strength, 0.25, 'half of the brush\'s 0.5');
});

/**
 * The region gesture in the session: one drag, one placement, the one before it
 * kept by the press that begins this one - the brush's rule, for the reason
 * `laySculptStroke` gives.
 */
test('a region let go of is a placement of its own, with the one before it kept', () => {
    const state = onCanvas();
    chooseSculptTool(state, 'dig');
    assert.equal(sculptGestureLive(state), SCULPT_REGION_GESTURE, 'which is how a press on the canvas is routed');

    const drag = [{ x: -1200, z: -1200 }, { x: 1200, z: 1200 }];
    assert.equal(laySculptRegion(state, drag, { size: 16000 }), true);
    assert.equal(buildDraft(state).type, SCULPT_TYPE);
    assert.equal(buildDraft(state).tool, 'dig');
    assert.equal(buildDraft(state).footprint.of.kind, 'ellipse', 'the shape its row opens on');
    assert.equal(committedPlacements(state).length, 0, 'the newest is in hand, so it can still be stepped');

    const away = [{ x: 4000, z: 4000 }, { x: 6000, z: 6000 }];
    assert.equal(laySculptRegion(state, away, { size: 16000 }), true);
    assert.equal(committedPlacements(state).length, 1, 'and the one before it is the world\'s now');

    cancelDraft(state);
    assert.equal(committedPlacements(state).length, 1, 'cancelling drops only the newest');

    // A drag a few units across describes no region, and a brush tool is not
    // reached through this door at all.
    assert.equal(laySculptRegion(state, [{ x: 0, z: 0 }, { x: 4, z: 4 }], { size: 16000 }), false);
    chooseSculptTool(state, 'raise');
    assert.equal(sculptGestureLive(state), 'brush');
    assert.equal(laySculptRegion(state, drag, { size: 16000 }), false, 'a brush tool draws a stroke, not a region');
});

test('ctrl at the press inverts a region, and shift is the drag\'s square rather than the smoothing', () => {
    const state = onCanvas();
    chooseSculptTool(state, 'hills');
    const drag = [{ x: -1200, z: -1200 }, { x: 1200, z: 400 }];

    laySculptRegion(state, drag, { size: 16000, ctrl: true });
    assert.equal(buildDraft(state).config.invert, true);
    assert.equal(buildDraft(state).config.smooth, undefined,
        'the smoothing is a brush\'s arithmetic, and shift on a drag keeps the box square');
    acceptDraft(state);

    // `square` is what the drag made of `shift`: the box is sized to the longer
    // way it went, as it is for every shape the builder draws.
    laySculptRegion(state, [{ x: 0, z: 0 }, { x: 1800, z: 600 }], { size: 16000, square: true });
    const region = buildDraft(state).footprint.of;
    assert.equal(region.radiusX, 900);
    assert.equal(region.radiusZ, 900);
    acceptDraft(state);

    laySculptRegion(state, drag, { size: 16000, pointer: { type: 'pen', pressure: 0.5 } });
    assert.equal(buildDraft(state).config.strength, 0.25, 'and a pen\'s pressure scales the strength as it does a stroke\'s');
});

test('a row stepped on a region in hand redraws it, the figure the drag made kept', () => {
    const state = onCanvas();
    chooseSculptTool(state, 'dig');
    setSculptValues(state, { shape: 'rectangle', depth: 300, slope: 45 });

    assert.equal(laySculptRegion(state, [{ x: -1200, z: -1200 }, { x: 1200, z: 1200 }], { size: 16000 }), true);
    assert.equal(buildDraft(state).footprint.of.kind, 'rect');
    assert.equal(Math.round(buildDraft(state).footprint.of.feather), 300, 'the wall the two rows come to');

    assert.equal(setSculptValues(state, { depth: 600 }), true);
    assert.equal(buildDraft(state).config.depth, 600);
    assert.equal(Math.round(buildDraft(state).footprint.of.feather), 600, 'a deeper pit is a longer wall');
    assert.equal(buildDraft(state).footprint.of.kind, 'rect', 'and the figure the drag made is kept');

    // The shape row is read by the next drag rather than by the region in hand.
    assert.equal(setSculptValues(state, { shape: 'ellipse' }), true);
    assert.equal(buildDraft(state).footprint.of.kind, 'rect');
    acceptDraft(state);
    laySculptRegion(state, [{ x: 4000, z: 4000 }, { x: 6000, z: 6000 }], { size: 16000 });
    assert.equal(buildDraft(state).footprint.of.kind, 'ellipse');
});

test('a region is clipped to the selection it was drawn inside, and one that reaches none of it lays nothing', () => {
    const state = onCanvas();
    chooseSculptTool(state, 'hills');
    drawIntoSelection(state, { kind: 'rect', x: 0, z: 0, width: 4000, depth: 4000, feather: 0 }, 'union',
        { tool: 'rectangle', size: 16000 });

    assert.equal(laySculptRegion(state, [{ x: -1200, z: -1200 }, { x: 1200, z: 1200 }], { size: 16000 }), true);
    assert.deepEqual(buildDraft(state).clip, { kind: 'rect', x: 0, z: 0, width: 4000, depth: 4000, feather: 0 });
    acceptDraft(state);

    assert.equal(laySculptRegion(state, [{ x: 6000, z: 6000 }, { x: 7200, z: 7200 }], { size: 16000 }), false,
        'a region the selection cuts all of away lays nothing');
});

test('a stroke goes through the stroke tools\' own door, and carries the keys the press read', () => {
    const state = onCanvas();
    const stamp = strokeStamp(buildTool(SCULPT_TOOL), strokeValues(state), 1);
    assert.equal(layStroke(state, [[0, 0], [400, 0]], stamp, { size: 16000, ctrl: true }), true);
    assert.equal(buildDraft(state).type, SCULPT_TYPE);
    assert.equal(buildDraft(state).config.invert, true);
    // And the panel's own door, which every stroke tool's rows are written by.
    assert.equal(setStrokeValues(state, { strength: 1 }), true);
    assert.equal(buildDraft(state).config.strength, 1);
});

test('a stroke drawn inside a selection carries it, and one that reaches none of it lays nothing', () => {
    const state = onCanvas('lasso');
    drawIntoSelection(state, { kind: 'rect', x: 0, z: 0, width: 2000, depth: 2000, feather: 0 }, 'union', { size: 16000 });
    assert.ok(buildSelection(state) != null);
    chooseBuildTool(state, SCULPT_TOOL);

    assert.equal(laySculptStroke(state, [[0, 0]], { size: 16000 }), true);
    assert.ok(buildDraft(state).clip != null, 'the selection as it stood when the stroke was drawn');
    acceptDraft(state);
    assert.equal(laySculptStroke(state, [[7000, 7000]], { size: 16000 }), false, 'a stroke the selection cuts all of away');
});

test('a stroke picked by Select shows the rows it was made with, and stepping one sculpts again', () => {
    const state = onCanvas();
    setSculptValues(state, { radius: 800, falloff: 'tip', height: 500 });
    laySculptStroke(state, [[0, 0], [400, 0]], { size: 16000 });
    acceptDraft(state);

    chooseBuildTool(state, 'select');
    assert.ok(selectPlacement(state, 0));
    assert.equal(pickedIndex(state), 0);
    const picked = buildDraft(state);
    assert.deepEqual(Object.keys(panelRanges(picked)), [...SCULPT_BRUSH_ROWS, 'height']);
    assert.deepEqual(draftHolderFor(picked).config,
        { radius: 800, strength: 0.5, falloff: 'tip', spacing: 0.25, height: 500 });

    // The radius and the falloff are the region's shape, so stepping either
    // draws the swathe again rather than only the figure beside it.
    assert.equal(reviseDraft(state, { config: { radius: 1600, falloff: 'linear' } }), true);
    assert.equal(buildDraft(state).footprint.of.stamp.width, 3200);
    assert.equal(buildDraft(state).footprint.of.profile, 'linear');
    acceptDraft(state);
    assert.equal(committedPlacements(state)[0].config.radius, 1600);
    assert.equal(canUndoBuild(state), true);
    undoBuild(state);
    assert.equal(committedPlacements(state)[0].config.radius, 800, 'and the step is on the history');
});

/**
 * The hold ships on `Ctrl` and the brush's invert is on `Ctrl`, and one of the
 * two has to give. The brush wins while Sculpt is live, for the reason
 * `holdSelect` gives: a modifier that means two things is the defect
 * `js/reserved-keys.js` exists to prevent, and the brush's meaning is the more
 * specific of the two.
 */
test('the Ctrl hold that reaches Select stands down with Sculpt live, and nowhere else', () => {
    const state = onCanvas('mountain');
    assert.equal(holdSelect(state), true);
    assert.equal(selectHeld(state), true);
    assert.equal(releaseSelect(state), 'mountain');

    chooseBuildTool(state, SCULPT_TOOL);
    assert.equal(holdSelect(state), false, 'Ctrl is the brush\'s there');
    assert.equal(selectHeld(state), false);

    chooseBuildTool(state, 'paint');
    assert.equal(holdSelect(state), true, 'and every other tool still has it');
});

test('the brush is only stepped where there is a brush to step', () => {
    const state = onCanvas();
    assert.equal(sculptBrushLive(state), true);
    chooseBuildTool(state, 'mountain');
    assert.equal(sculptBrushLive(state), false);
    assert.equal(setSculptValues(state, { radius: 800 }), false, 'and its rows are refused for another live tool');
    assert.equal(sculptBrushLive(createBuildState()), false, 'off a canvas, nothing is');
});

// --- Picking Flatten's level off the ground -------------------------------------------

/** A canvas with one of the group's tools chosen, which is how the flyout chooses it. */
function onSculpt(tool) {
    const state = onCanvas();
    assert.equal(chooseSculptTool(state, tool), true, `${tool} is a tool the flyout offers`);
    return state;
}

/** Flatten's own section of the panel, the one its two rows and its answer are in. */
function flattenSection(state) {
    return dockContent(state, { size: 16000 }).sections.find(section => section.id === SCULPT_TOOL_SECTION);
}

test('the dock offers to pick a level for Flatten alone, and says so while it waits', () => {
    const raise = onCanvas();
    assert.deepEqual(dockContent(raise, { size: 16000 }).actions, [], 'nothing to pick for a tool with no level');
    assert.equal('actions' in flattenSection(raise), false, 'nor in the tool\'s own section');

    const state = onSculpt(FLATTEN_TOOL);
    assert.deepEqual(flattenSection(state).actions, [levelPickAction(false)]);
    assert.deepEqual(levelPickAction(false), { id: LEVEL_PICK_ACTION, label: 'PICK LEVEL' });
    assert.deepEqual(levelPickAction(true), { id: LEVEL_PICK_ACTION, label: 'PICKING…' });

    // Offered whichever row the level comes from, which is the claim on the
    // answer where `sculptContent` builds it: picking is how a pilot reaches
    // the figure, so an answer held back until the figure was chosen would be
    // an answer nobody could reach.
    setSculptValues(state, { levelFrom: 'figure' });
    assert.equal(sculptValues(state).levelFrom, 'figure');
    assert.deepEqual(flattenSection(state).actions, [levelPickAction(false)],
        'offered with the figure in use as well as with the stroke');
    setSculptValues(state, { levelFrom: 'stroke' });

    assert.equal(toggleEyeDropper(state, LEVEL_PICK), true);
    assert.deepEqual(flattenSection(state).actions, [levelPickAction(true)], 'armed, the answer says it is waiting');

    // And with a stroke in hand the two that settle it come to the bar, while
    // the pick stays in the section, so the level can still be picked for the
    // stroke just laid.
    assert.equal(dropEyeDropper(state), true);
    assert.equal(laySculptStroke(state, [[0, 0], [400, 0]], { size: 16000 }), true);
    assert.deepEqual(dockContent(state, { size: 16000 }).actions.map(action => action.id), ['accept', 'cancel']);
    assert.deepEqual(flattenSection(state).actions, [levelPickAction(false)]);
});

/**
 * Which part of the dock the pick is drawn in, which is the whole of what it
 * costs the rows above it.
 *
 * `#build-dock-actions` is pinned below the fields and costs the dock 55px the
 * moment it holds anything, and the narrow rule leaves the dock 136px at
 * 320 x 560 - the shortest window the palette column stands whole on. Offered
 * with nothing in hand on that bar, the pick left the scrolling fields 18px
 * against the 73px Raise and lower and Smooth leave them, and nothing of the
 * panel could be reached: not the group's cards, not BRUSH, not Flatten's own
 * two rows (`.claude/probe-71-0-dock-room.log`). So the bar carries what
 * settles a draft and nothing else, and an answer offered with nothing in hand
 * is its section's, drawn among the rows it fills.
 *
 * The figure the fields are left at is derived from the sheet in
 * `test/page.test.js`, beside the dock's own room.
 */
test('the panel\'s own answers bar carries only what settles a draft', () => {
    for (const tool of BUILT_SCULPT_TOOLS) {
        const state = onCanvas();
        if (tool !== DEFAULT_SCULPT_TOOL) assert.equal(chooseSculptTool(state, tool), true);
        assert.equal(buildSculptTool(state), tool);
        assert.deepEqual(dockContent(state, { size: 16000 }).actions, [],
            `${tool} offers nothing on the bar with nothing in hand`);

        assert.equal(laySculptStroke(state, [[0, 0], [400, 0]], { size: 16000 }), true);
        assert.deepEqual(dockContent(state, { size: 16000 }).actions.map(action => action.id), ['accept', 'cancel'],
            `${tool} carries the two that settle its stroke, and nothing beside them`);
    }
});

test('the picker is armed only where there is a level to pick, and Escape puts it down', () => {
    const state = onSculpt(FLATTEN_TOOL);
    assert.equal(eyeDropperArmed(state), false);
    assert.equal(levelPickArmed(state), false);

    assert.equal(toggleEyeDropper(state, LEVEL_PICK), true);
    assert.equal(levelPickArmed(state), true, 'and it is the level\'s picker rather than a colour\'s');
    assert.equal(toggleEyeDropper(state, LEVEL_PICK), false, 'pressed again it is put down');
    assert.equal(levelPickArmed(state), false);

    assert.equal(toggleEyeDropper(state, LEVEL_PICK), true);
    assert.equal(dropEyeDropper(state), true, 'Escape puts it down without taking anything');
    assert.equal(levelPickArmed(state), false);

    // Nowhere else: another of the group's tools, another palette tool, and
    // off a canvas each offer no level to pick.
    const smooth = onSculpt('smooth');
    assert.equal(toggleEyeDropper(smooth, LEVEL_PICK), false);
    const mountain = onCanvas();
    chooseBuildTool(mountain, 'mountain');
    assert.equal(toggleEyeDropper(mountain, LEVEL_PICK), false);
    assert.equal(toggleEyeDropper(createBuildState(), LEVEL_PICK), false);

    // A tool chosen beside Flatten puts it down rather than parking it: armed
    // and left, it would be armed again the moment Flatten was chosen back.
    const left = onSculpt(FLATTEN_TOOL);
    toggleEyeDropper(left, LEVEL_PICK);
    assert.equal(chooseSculptTool(left, 'raise'), true);
    assert.equal(levelPickArmed(left), false);
    assert.equal(eyeDropperArmed(left), false);
    assert.equal(chooseSculptTool(left, FLATTEN_TOOL), true);
    assert.equal(levelPickArmed(left), false, 'and back at Flatten it is still down');
});

/**
 * The pick writes the row that says where the level comes from as well as the
 * figure. The figure's row is drawn dead while that one reads `stroke`, so a
 * pick that filled it and left it dead would read as a picker that took
 * nothing at all.
 */
test('a level picked off the ground fills the figure and the row that uses it', () => {
    const state = onSculpt(FLATTEN_TOOL);
    assert.equal(sculptValues(state).levelFrom, 'stroke');

    toggleEyeDropper(state, LEVEL_PICK);
    assert.equal(takeLevelPick(state, 362.4), true);
    assert.equal(sculptValues(state).level, 362, 'held to the whole unit the row steps in');
    assert.equal(sculptValues(state).levelFrom, 'figure', 'and the row that uses it switched to it');
    assert.equal(levelPickArmed(state), false, 'the picker is put down by the pick');

    // Held to the row's bounds, as a figure typed into it is.
    toggleEyeDropper(state, LEVEL_PICK);
    assert.equal(takeLevelPick(state, 99999), true);
    assert.equal(sculptValues(state).level, 4000);
    toggleEyeDropper(state, LEVEL_PICK);
    assert.equal(takeLevelPick(state, -99999), true);
    assert.equal(sculptValues(state).level, -2000);

    // Refused while nothing is armed, and for a height that is no number.
    assert.equal(takeLevelPick(state, 100), false, 'nothing armed, nothing taken');
    toggleEyeDropper(state, LEVEL_PICK);
    assert.equal(takeLevelPick(state, 'high'), false);
    assert.equal(levelPickArmed(state), true, 'and it stays armed for the click that lands on ground');
});

test('a level picked reaches the stroke in hand, as a colour picked reaches the batch in hand', () => {
    const state = onSculpt(FLATTEN_TOOL);
    assert.equal(laySculptStroke(state, [[0, 0], [400, 0]], { size: 16000 }), true);
    assert.equal(buildDraft(state).config.levelFrom, 'stroke');

    toggleEyeDropper(state, LEVEL_PICK);
    assert.equal(takeLevelPick(state, 250), true);
    assert.equal(buildDraft(state).config.levelFrom, 'figure');
    assert.equal(buildDraft(state).config.level, 250, 'the stroke just laid flattens to the level picked for it');
});

test('a colour is refused while the level\'s picker is the armed one', () => {
    const state = onSculpt(FLATTEN_TOOL);
    toggleEyeDropper(state, LEVEL_PICK);
    assert.equal(takeEyeDropperColor(state, [0.2, 0.3, 0.4]), false,
        'the slot holds a name as a surface\'s does, and three numbers are not a level');
    assert.equal(levelPickArmed(state), true, 'and it is still waiting for a height');
    assert.deepEqual(sculptValues(state).level, sculptRanges(FLATTEN_TOOL).level.default);
});

// --- The file ---------------------------------------------------------------------------

test('a sculpt stroke is written to a file and read back as the stroke it was', () => {
    assert.ok(placementTypes().includes(SCULPT_TYPE));
    const state = onCanvas();
    setSculptValues(state, { radius: 800, falloff: 'sphere', height: 500 });
    laySculptStroke(state, [[0, 0], [400, 0]], { size: 16000, ctrl: true });
    acceptDraft(state);

    const written = environmentDocument(
        { environment: 'blank-canvas', placements: committedPlacements(state), world: [] },
        { name: 'Sample Valley', savedAt: '2026-12-13T00:00:00.000Z' }
    );
    const read = readEnvironmentDocument(JSON.stringify(written));
    assert.equal(read.ok, true, read.problems.join('; '));
    const stroke = read.world.placements[0];
    assert.equal(stroke.type, SCULPT_TYPE);
    assert.equal(stroke.tool, 'raise');
    assert.equal(stroke.config.falloff, 'sphere');
    assert.equal(stroke.config.invert, true);
    assert.equal(stroke.footprint.of.profile, 'sphere', 'the profile its region falls along among it');
    assert.deepEqual(sculptPoints(stroke.footprint), [[-200, 0], [200, 0]]);
});

test('a stroke naming no tool, an unknown one, or no region is refused rather than guessed at', () => {
    const document = (placement) => JSON.stringify({
        format: ENVIRONMENT_FORMAT, version: ENVIRONMENT_VERSION, name: 'Sample Valley', base: 'blank-canvas',
        elements: [], placements: [placement]
    });
    const region = sculptStroke([[0, 0]], { radius: 400 });

    const named = readEnvironmentDocument(document({ type: SCULPT_TYPE, footprint: region, config: {} }));
    assert.ok(named.problems.some(problem => /tool is not one the sculpt group offers/.test(problem)), named.problems.join('; '));

    const wrong = readEnvironmentDocument(document({ type: SCULPT_TYPE, tool: 'hammer', footprint: region, config: {} }));
    assert.ok(wrong.problems.some(problem => /tool is not one the sculpt group offers/.test(problem)));

    const bare = readEnvironmentDocument(document({ type: SCULPT_TYPE, tool: 'raise', config: {} }));
    assert.ok(bare.problems.some(problem => /footprint is not a stroke/.test(problem)), bare.problems.join('; '));

    const box = readEnvironmentDocument(document({ type: SCULPT_TYPE, tool: 'raise', config: { invert: false }, footprint: region }));
    assert.ok(box.problems.some(problem => /invert is true or is left out/.test(problem)), box.problems.join('; '));
});

test('a stroke\'s figures are held to the bounds its tool declares when the file is read', () => {
    const read = readEnvironmentDocument(JSON.stringify({
        format: ENVIRONMENT_FORMAT, version: ENVIRONMENT_VERSION, name: 'Sample Valley', base: 'blank-canvas',
        elements: [],
        placements: [{
            type: SCULPT_TYPE, tool: 'raise',
            config: { radius: 99999, strength: 4, height: -20 },
            footprint: sculptStroke([[0, 0]], { radius: 400 })
        }]
    }));
    assert.equal(read.ok, true, read.problems.join('; '));
    const { config } = read.world.placements[0];
    assert.equal(config.radius, SCULPT_BRUSH.radius.high);
    assert.equal(config.strength, 1);
    assert.equal(config.height, sculptTool('raise').ranges.height.low);
});

/**
 * A tool built later brings its own rows, and nothing in the file reader was
 * told about them: it reads `sculptRanges(tool)` for whichever tool the stroke
 * names, so the bounds a tool declares are the bounds its figures are held to
 * when a world is read back. This is the check that the two stay tied together
 * - a tool whose rows were declared and never reached here would have its
 * figures dropped or taken whole, and neither shows until a world is opened.
 */
test('a tool\'s own rows are read back and held to its own bounds, whatever tool it is', () => {
    const asked = [
        ['terrace', { bench: 500, sharpness: 9 },            { bench: 500, sharpness: 1 }],
        ['pinch',   { sharpen: 99 },                         { sharpen: sculptTool('pinch').ranges.sharpen.high }],
        ['noise',   { scale: 1, octaves: 6, height: 5000, seed: 77 },
            { scale: GROUND_STEP, octaves: 6, height: sculptTool('noise').ranges.height.high, seed: 77 }],
        ['thermal', { repose: 0, passes: 12 },               { repose: sculptTool('thermal').ranges.repose.low, passes: 12 }]
    ];
    for (const [tool, config, wanted] of asked) {
        const read = readEnvironmentDocument(JSON.stringify({
            format: ENVIRONMENT_FORMAT, version: ENVIRONMENT_VERSION, name: 'Sample Valley', base: 'blank-canvas',
            elements: [],
            placements: [{ type: SCULPT_TYPE, tool, config, footprint: sculptStroke([[0, 0], [400, 0]], { radius: 400 }) }]
        }));
        assert.equal(read.ok, true, `${tool}: ${read.problems.join('; ')}`);
        const back = read.world.placements[0];
        assert.equal(back.tool, tool);
        for (const [name, value] of Object.entries(wanted)) {
            assert.equal(back.config[name], value, `${tool}'s ${name}`);
        }
        // And what the stroke did not write is filled in from the declaration
        // the moment a pass reads it, so every tool's rows are whole.
        const filled = sculptConfig(back);
        for (const name of [...SCULPT_BRUSH_ROWS, ...Object.keys(sculptTool(tool).ranges)]) {
            assert.ok(name in filled, `${tool} is configured through ${name}`);
        }
    }

    // Smudge declares nothing of its own, so a figure another tool declares -
    // Raise and lower's `height`, say - is no row of its. The file carries it
    // through untouched, as it carries anything it does not recognise, and it
    // reaches nothing: a stroke's configuration is the rows its own tool names.
    const stray = readEnvironmentDocument(JSON.stringify({
        format: ENVIRONMENT_FORMAT, version: ENVIRONMENT_VERSION, name: 'Sample Valley', base: 'blank-canvas',
        elements: [],
        placements: [{
            type: SCULPT_TYPE, tool: 'smudge', config: { radius: 800, height: 99999 },
            footprint: sculptStroke([[0, 0], [400, 0]], { radius: 800 })
        }]
    }));
    assert.equal(stray.ok, true, stray.problems.join('; '));
    assert.equal(stray.world.placements[0].config.height, 99999, 'the file keeps what it does not recognise');
    assert.deepEqual(Object.keys(sculptConfig(stray.world.placements[0])).sort(),
        [...SCULPT_BRUSH_ROWS, 'tool', 'invert', 'smooth'].sort(),
        'and the stroke is configured through Smudge\'s own rows, which are the brush and nothing else');
});
