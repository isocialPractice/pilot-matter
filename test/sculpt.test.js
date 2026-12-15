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
    SCULPT_FALLOFFS, SCULPT_FULL_SHARE, BUILT_SCULPT_TOOLS, DEFAULT_SCULPT_TOOL, GROUND_STEP,
    sculptTool, isSculptToolId, sculptToolBuilt, sculptGesture, sculptRanges, sculptConfig, isSculpt,
    sculptRings, sculptStamp, sculptSpacing, sculptStroke, sculptPoints, reshapeSculpt, pressedStrength, applySculpt
} from '../js/environment/sculpt.js';
import {
    SCULPT_HEADING, sculptToolArt, sculptToolName, sculptFlyoutTools, sculptGroupCards, sculptTileMark,
    sculptPanelRows, brushKeyStep, stepSculptBrush, BRUSH_KEY_SMALLER, BRUSH_KEY_LARGER, TOOL_FLYOUT_MARK,
    FLYOUT_HOLD_MS
} from '../js/sculpt.js';
import {
    SCULPT_TOOL, BUILD_TOOLS, BUILT_TOOLS, isSculptTool, isStrokeTool, toolBrush, strokeStamp, buildTool, toolModes
} from '../js/build-tools.js';
import { modeType } from '../js/mode-types.js';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, buildSculptTool, chooseSculptTool,
    sculptFlyoutOpen, toggleSculptFlyout, closeSculptFlyout, buildSculptSection, openSculptSection,
    sculptValues, setSculptValues, laySculptStroke, layStroke, sculptBrushLive, strokeValues, setStrokeValues,
    buildDraft, acceptDraft, cancelDraft, builtPlacements, committedPlacements, buildSelection, drawIntoSelection,
    selectPlacement, pickedIndex, reviseDraft, canUndoBuild, undoBuild,
    holdSelect, selectHeld, releaseSelect
} from '../js/build-mode.js';
import {
    dockContent, DOCK_SCULPT, sculptSection, SCULPT_BRUSH_SECTION, SCULPT_TOOL_SECTION,
    panelRanges, draftHolderFor, strokeHolderFor, strokeRanges
} from '../js/build-panel.js';
import { buildEnvironment, getEnvironment } from '../js/environment/presets.js';
import { createField, applyBase, fieldX, fieldZ } from '../js/environment/elements.js';
import { footprintWeight, FEATHER_PROFILES, FEATHER_SHARE, featherProfile, featherFor } from '../js/environment/footprints.js';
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
test('today the group offers Raise and lower alone, and the rest are declared and undrawn', () => {
    assert.deepEqual(BUILT_SCULPT_TOOLS, ['raise']);
    assert.equal(DEFAULT_SCULPT_TOOL, 'raise');
    assert.equal(sculptToolBuilt('raise'), true);
    assert.equal(sculptToolBuilt('dunes'), false);
    assert.equal(sculptToolBuilt('hammer'), false);
    assert.deepEqual(sculptFlyoutTools().map(tool => tool.id), ['raise']);
    assert.deepEqual(sculptGroupCards().map(group => group.id), ['shape'], 'a group with nothing built is left out');
    // Handed a wider list, the flyout and the cards draw it - which is what
    // lets a tool be tried before it joins the shipped list.
    const all = SCULPT_TOOL_IDS;
    assert.deepEqual(sculptGroupCards('raise', all).map(group => group.id), ['shape', 'carve', 'weather', 'region']);
    assert.deepEqual(sculptFlyoutTools('raise', all).map(tool => tool.id), SCULPT_GROUPS.flatMap(
        group => SCULPT_TOOLS.filter(tool => tool.group === group.id).map(tool => tool.id)
    ), 'in the order the groups run');
});

test('each tool has a mark of its own, and the tile shows the tool chosen', () => {
    assert.equal(sculptToolArt('raise'), 'assets/builder/sculpt-raise.svg');
    assert.equal(sculptToolArt('hammer'), null);
    assert.equal(sculptToolName('raise'), 'Raise and lower');
    assert.equal(sculptToolName('hammer'), '');
    assert.equal(sculptTileMark('raise'), 'assets/builder/sculpt-raise.svg');
    assert.equal(sculptTileMark('smooth', ['raise', 'smooth']), 'assets/builder/sculpt-smooth.svg',
        'whichever tool was chosen, so the tile says what a press on it would draw with');
    assert.equal(sculptTileMark('dunes'), 'assets/builder/sculpt-raise.svg', 'a tool that is not drawn falls back to the first');
    assert.equal(TOOL_FLYOUT_MARK, 'assets/builder/tool-flyout.svg');
    assert.ok(FLYOUT_HOLD_MS > 250 && FLYOUT_HOLD_MS < 800, 'long enough not to read a click as a hold, short enough to answer');
});

// --- The brush ------------------------------------------------------------------------

test('the brush is four rows, and a tool adds its own after them', () => {
    assert.deepEqual(SCULPT_BRUSH_ROWS, ['radius', 'strength', 'falloff', 'spacing']);
    assert.deepEqual(Object.keys(sculptRanges('raise')), [...SCULPT_BRUSH_ROWS, 'height']);
    assert.deepEqual(Object.keys(sculptRanges('dunes')), SCULPT_BRUSH_ROWS, 'a tool that declares none shows the brush alone');
    assert.deepEqual(sculptRanges('hammer'), {}, 'and a name that is no tool shows nothing');

    const { brush, own } = sculptPanelRows('raise');
    assert.deepEqual(Object.keys(brush), SCULPT_BRUSH_ROWS);
    assert.deepEqual(Object.keys(own), ['height']);
    assert.deepEqual(Object.keys(sculptPanelRows('dunes').own), []);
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

test('the sampling floors two of the brush\'s rows, and both comments about it name both', () => {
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
    assert.deepEqual(half, { smooth: 0.5, linear: 0.5, sphere: 0.866, tip: 0.125 });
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

    // One of the range's own steps, which is what a press on the panel's
    // spinner moves it by - and held to the bounds at either end.
    const values = { radius: 400, strength: 0.5 };
    assert.equal(stepSculptBrush(values, 'radius', 1).radius, 500);
    assert.equal(stepSculptBrush(values, 'radius', -1).radius, 300);
    assert.equal(stepSculptBrush({ radius: SCULPT_BRUSH.radius.low }, 'radius', -1), null, 'already at the floor');
    assert.equal(stepSculptBrush({ strength: 1 }, 'strength', 1), null);
    assert.equal(stepSculptBrush(values, 'falloff', 1), null, 'a choice is not stepped along a range');
    assert.equal(stepSculptBrush(values, 'height', 1), null, 'and the tool\'s own figures are not the brush\'s');
    assert.equal(stepSculptBrush(values, 'radius', 0), null);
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
    assert.equal(reshapeSculpt({ kind: 'disc', x: 0, z: 0, radius: 10 }, { radius: 400 }), null);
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
    assert.equal(applySculpt(flatField(), { type: SCULPT_TYPE, tool: 'dunes', config, footprint: region }), 0);
    assert.equal(applySculpt(flatField(), { type: SCULPT_TYPE, tool: 'raise', config, footprint: null }), 0);
    assert.equal(applySculpt(flatField(), { type: 'paint', config, footprint: region }), 0);
    // Smoothing is reached from any tool, built or not, since `shift` is the
    // brush's rather than the tool's.
    assert.ok(applySculpt(flatField(), { type: SCULPT_TYPE, tool: 'dunes', config: { ...config, smooth: true }, footprint: region }) > 0);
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
    assert.equal(chooseSculptTool(state, 'dunes'), false, 'a tool that is not built is refused');
    assert.equal(chooseSculptTool(state, 'hammer'), false);
    assert.equal(buildSculptTool(state), 'raise');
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
        [sculptSection('shape'), SCULPT_BRUSH_SECTION, SCULPT_TOOL_SECTION]);
    const [cards, brush, own] = dock.sections;
    assert.equal(cards.folds, true);
    assert.equal(cards.open, true);
    assert.deepEqual(cards.shapes.flatMap(row => row.tools.map(tool => tool.id)), ['raise']);
    assert.equal(cards.shapes[0].tools[0].live, true, 'the chosen tool lit');
    assert.equal(cards.shapes[0].tools[0].art, 'assets/builder/sculpt-raise.svg');

    assert.equal(brush.heading, 'BRUSH');
    assert.deepEqual(brush.rows.map(row => row.name), SCULPT_BRUSH_ROWS);
    assert.equal(brush.rows.every(row => row.live), true, 'and every row of it live for a brush tool');

    assert.equal(own.heading, 'RAISE AND LOWER');
    assert.deepEqual(own.rows.map(row => row.name), ['height']);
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
