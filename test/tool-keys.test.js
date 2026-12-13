/**
 * The two ways a tool is reached without pointing at its tile: the key that
 * holds Select over whatever is live, and each tool's own key.
 *
 * Both are the same question asked twice - which tool is live - and the answer
 * now comes from two places, `state.tool` and the hold beside it. So the tests
 * here are mostly about the seam: that a hold is read as Select by everything
 * that asks, that it changes nothing about the tool it interrupted, and that
 * the keys the palette hands out are keys a canvas does not already answer to.
 *
 * The keys themselves are held against the two modules where the keys a canvas
 * and the game read are gathered - `BUILD_HELP_ROWS` and `reservedKeys()` -
 * which is the check `js/build-tools.js` cannot make for itself: both of those
 * modules read it, so importing either from there is a cycle. Here every module
 * may be imported, which is the whole reason the check lives in a test.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    createBuildState, openBuildMode, beginCanvas, chooseBuildTool, buildModeTool, liveTool,
    holdSelect, selectHeld, releaseSelect, isSelectHoldKey, selectHoldModifier,
    SELECT_HOLD_MODIFIERS, DEFAULT_SELECT_HOLD,
    holdCamera, suspendForSettings, requestLeave, answerConfirm, confirmOpen,
    buildDraft, draftPending, editPending, committedPlacements, selectPlacement, pickedIndex,
    selectPlacements, selectedIndices,
    dropDraft, acceptDraft, setSelection, selectionLive, BUILD_FROM_TITLE, CONFIRM_STAY, CONFIRM_YES,
    ACCEPT_EDITS
} from '../js/build-mode.js';
import {
    BUILD_TOOLS, BUILT_TOOLS, TOOL_KEY_POOL, SELECT_TOOL, ACCEPT_TOOL,
    toolKey, toolKeys, toolForKey, isChoosableTool
} from '../js/build-tools.js';
import { BUILD_HELP_ROWS, buildHelpLines, DEFAULT_BUILD_KEYS } from '../js/controls-help.js';
import { dockContent, strokeHolderFor, DOCK_SELECT, DOCK_DRAFT, SELECT_HEADING } from '../js/build-panel.js';
import { createBuildCamera, DEFAULT_FOV } from '../js/build-camera.js';
import { DEFAULT_SIZE } from '../js/environment/elements.js';
import { reservedKeys, reservedRole } from '../js/reserved-keys.js';
import {
    createBuilderSettingsState, adjustBuilderSetting, chooseBuilderSetting, builderSelectHold,
    builderToolKeys, toolKeyOption, toolKeyOptionTool, resetBuilderSettings,
    HOLD_SELECT_OPTION, SELECT_HOLD_KEY_OPTION, TOOL_KEYS_OPTION
} from '../js/builder-settings.js';

/** A canvas with `tool` live, the way the builder opens one. */
function onCanvas(tool = 'mountain', environment = 'highlands') {
    const state = createBuildState();
    openBuildMode(state, BUILD_FROM_TITLE);
    beginCanvas(state, environment);
    if (tool) chooseBuildTool(state, tool);
    return state;
}

/** A mountain dropped and in hand, which is the edit a hold has to leave alone. */
function withDraft(state) {
    dropDraft(state, { x: 100, z: 200 }, { size: 16000 });
    assert.equal(draftPending(state), true, 'a mountain should be in hand');
    return state;
}

// --- The hold that reaches Select -----------------------------------------------------

test('a key held on a canvas makes Select live, and the release puts the same tool back', () => {
    const state = onCanvas('mountain');
    withDraft(state);
    const draft = state.draft;
    const placement = structuredClone(buildDraft(state));

    assert.equal(holdSelect(state), true);
    assert.deepEqual(state.selectHold, { resumes: 'mountain' });
    assert.equal(selectHeld(state), true);

    // Read as Select by everything that asks which tool is live, which is what
    // makes the panel, the cursor and the lit tile follow it.
    assert.equal(liveTool(state), SELECT_TOOL);
    assert.equal(buildModeTool(state), SELECT_TOOL);
    assert.equal(state.tool, 'mountain', 'the tool it interrupted is not written over');

    // And nothing about the edit in hand is settled, asked about or changed -
    // the one thing a change of tool could not have promised.
    assert.equal(state.draft, draft, 'the same draft, not a copy of it');
    assert.deepEqual(buildDraft(state), placement);
    assert.equal(confirmOpen(state), false, 'nothing asks about it');
    assert.equal(committedPlacements(state).length, 0, 'and nothing is committed');

    assert.equal(releaseSelect(state), 'mountain');
    assert.equal(state.selectHold, null);
    assert.equal(selectHeld(state), false);
    assert.equal(buildModeTool(state), 'mountain', 'the first tool back');
    assert.equal(state.draft, draft, 'with its edit still in hand');
    assert.equal(releaseSelect(state), null, 'nothing held');
});

test('a hold picks a committed placement, and the release leaves the tool live again', () => {
    const state = onCanvas('mountain');
    withDraft(state);
    acceptDraft(state);
    assert.equal(committedPlacements(state).length, 1);
    assert.equal(draftPending(state), false, 'and nothing in hand, which is where the hold is wanted');

    // What the hold saves is the four presses: two to leave Mountain for
    // Select and two to come back to it.
    holdSelect(state);
    assert.deepEqual(selectPlacement(state, 0), { picked: 0 }, 'picked under the hold, as on Select itself');
    assert.equal(pickedIndex(state), 0);

    assert.equal(releaseSelect(state), 'mountain');
    assert.equal(buildModeTool(state), 'mountain', 'and Mountain is live again without a press');
});

/**
 * The one route where the hold cannot put the tool back itself: a pick, or a
 * marquee, made under it with an edit in hand opens `ACCEPT EDITS`, and the
 * confirm takes every key, so the release that would have ended the hold never
 * arrives - `confirmOpened` in `js/main.js` lets it go instead.
 *
 * So the question has to carry Select, or the answer settles the edit and then
 * writes a pick under the tool the hold interrupted. That tool is a drop tool
 * here, and a drop tool holding a pick lays nothing at a click: `dropDraft`
 * refuses a draft its own tool did not begin. The canvas would read as Mountain
 * live, its tile lit and its panel headed, with every click on the ground doing
 * nothing at all.
 */
test('a question raised under the hold is answered with Select live, not the tool it interrupted', () => {
    const state = onCanvas('mountain');
    withDraft(state);
    acceptDraft(state);
    withDraft(state);
    assert.equal(editPending(state), true, 'a second mountain in hand, which the pick has to ask about');

    holdSelect(state);
    assert.deepEqual(selectPlacement(state, 0), { confirm: ACCEPT_EDITS });
    assert.deepEqual(state.confirm.then, { pick: 0, tool: SELECT_TOOL },
        'the question carries the tool that was live when it was asked');

    // What `confirmOpened` does: the hold goes, because nothing is going to
    // report its release.
    assert.equal(releaseSelect(state), 'mountain');

    assert.deepEqual(answerConfirm(state, CONFIRM_YES), { settled: 'accepted', tool: SELECT_TOOL, picked: 0 });
    assert.equal(buildModeTool(state), SELECT_TOOL, 'so the pick is held under the tool a pick belongs to');
    assert.equal(pickedIndex(state), 0);
    assert.equal(committedPlacements(state).length, 2, 'with the mountain in hand kept');

    // The same for a marquee, which writes the other kind of selection.
    const many = onCanvas('mountain');
    withDraft(many);
    acceptDraft(many);
    withDraft(many);
    acceptDraft(many);
    withDraft(many);

    holdSelect(many);
    assert.deepEqual(selectPlacements(many, [0, 1]), { confirm: ACCEPT_EDITS });
    assert.deepEqual(many.confirm.then, { select: [0, 1], tool: SELECT_TOOL });
    releaseSelect(many);
    answerConfirm(many, CONFIRM_YES);
    assert.equal(buildModeTool(many), SELECT_TOOL);
    assert.deepEqual(selectedIndices(many), [0, 1]);
});

test('a selection drawn with the lasso outlives a hold, as it outlives every tool', () => {
    const state = onCanvas('lasso');
    setSelection(state, { kind: 'rect', x: 0, z: 0, width: 3000, depth: 3000, angle: 0, corner: 0, feather: 0 });
    assert.equal(holdSelect(state), true);
    assert.equal(selectionLive(state), true, 'the region is still the region');
    assert.equal(releaseSelect(state), 'lasso');
    assert.equal(selectionLive(state), true);
});

test('nothing holds Select off a canvas, with Select live, under a question or under another hold', () => {
    assert.equal(holdSelect(createBuildState()), false, 'no canvas');
    assert.equal(selectHeld(null), false);
    assert.equal(selectHeld(createBuildState()), false);

    assert.equal(holdSelect(onCanvas(null)), false, 'Select is already live');

    const asking = onCanvas('mountain');
    withDraft(asking);
    requestLeave(asking);
    assert.equal(confirmOpen(asking), true);
    assert.equal(holdSelect(asking), false, 'under a question');
    answerConfirm(asking, CONFIRM_STAY);

    const panning = onCanvas('mountain');
    holdCamera(panning);
    assert.equal(holdSelect(panning), false, 'under a held pan, where no tool is live at all');

    const prefs = onCanvas('mountain');
    suspendForSettings(prefs);
    assert.equal(holdSelect(prefs), false, 'under the builder\'s own settings');
});

test('a tool chosen outright lets go of a hold standing over it', () => {
    const state = onCanvas('mountain');
    assert.equal(holdSelect(state), true);

    // A press on the palette is the last word on which tool is live, so the
    // release has nothing left to put back.
    assert.equal(chooseBuildTool(state, 'water'), true);
    assert.equal(selectHeld(state), false);
    assert.equal(buildModeTool(state), 'water');
    assert.equal(releaseSelect(state), null);
});

/**
 * The interrupted tool's own tile is the one tile a press on which used to do
 * nothing at all. `chooseBuildTool` refuses a tool already live, and the hold
 * leaves `state.tool` on the tool it interrupted, so with Mountain held under
 * Select a press on Mountain's tile was refused: no tool change, no release,
 * and nothing for the palette to do with the `false`. Every other tile worked,
 * which is what made it read as a dead button rather than as a tile doing what
 * it was told.
 *
 * It means the hold let go of, and nothing else - so the draft the hold was
 * keeping is still kept, and nothing is asked about leaving a tool that is not
 * being left.
 */
test('a press on the interrupted tool\'s own tile lets the hold go, with the edit still in hand', () => {
    const state = onCanvas('mountain');
    withDraft(state);
    const draft = state.draft;

    assert.equal(holdSelect(state), true);
    assert.equal(buildModeTool(state), SELECT_TOOL, 'Select live, so Mountain\'s tile is unlit');

    assert.equal(chooseBuildTool(state, 'mountain'), true, 'which tool is live did change');
    assert.equal(selectHeld(state), false);
    assert.equal(buildModeTool(state), 'mountain');
    assert.equal(releaseSelect(state), null, 'and the release has nothing left to put back');

    assert.equal(state.draft, draft, 'the same draft, not a copy of it');
    assert.equal(draftPending(state), true);
    assert.equal(confirmOpen(state), false, 'nothing asks about it');
    assert.equal(committedPlacements(state).length, 0, 'and nothing is committed');
});

test('a press on the live tool\'s tile with nothing held is still not a change', () => {
    const state = onCanvas('mountain');
    assert.equal(chooseBuildTool(state, 'mountain'), false);
    assert.equal(buildModeTool(state), 'mountain');

    const looking = onCanvas(null);
    assert.equal(buildModeTool(looking), SELECT_TOOL);
    assert.equal(chooseBuildTool(looking, SELECT_TOOL), false, 'Select live outright rather than held');
});

test('a canvas opened again starts with nothing held', () => {
    const state = onCanvas('mountain');
    holdSelect(state);
    beginCanvas(Object.assign(state, { screen: 'picker' }), 'lakeside');
    assert.equal(state.selectHold, null);
    assert.equal(buildModeTool(state), SELECT_TOOL);
});

test('the hold is read on either of its key\'s two codes, and on no other key', () => {
    assert.equal(DEFAULT_SELECT_HOLD, 'Control', 'the one of the three a canvas reads nothing bare of');
    assert.deepEqual(SELECT_HOLD_MODIFIERS.map(entry => [entry.value, entry.label]),
        [['Control', 'CTRL'], ['Alt', 'ALT'], ['Shift', 'SHIFT']]);

    for (const entry of SELECT_HOLD_MODIFIERS) {
        assert.equal(entry.codes.length, 2, `${entry.label} is sent on either side of the keyboard`);
        for (const code of entry.codes) assert.equal(isSelectHoldKey(code, entry.value), true, code);
    }

    assert.equal(isSelectHoldKey('ControlLeft'), true, 'and the default needs no saying');
    assert.equal(isSelectHoldKey('AltLeft'), false, 'a modifier that is not the one chosen');
    assert.equal(isSelectHoldKey('KeyZ', 'Control'), false);
    assert.equal(isSelectHoldKey(null), false);
    assert.equal(selectHoldModifier('Meta'), null, 'and a key the hold is never read on');
});

test('the dock shows Select\'s panel under a hold, and the draft\'s again on the release', () => {
    const state = onCanvas('mountain');
    withDraft(state);
    const camera = createBuildCamera(DEFAULT_SIZE);

    const drafting = dockContent(state, { camera, fov: DEFAULT_FOV });
    assert.equal(drafting.kind, DOCK_DRAFT);
    assert.equal(drafting.heading, 'BUILD MOUNTAINS', 'the tool\'s own panel, with the mountain in hand');

    // Under the hold Select is live, so the panel is Select's. A dock headed
    // BUILD MOUNTAINS with Select's tile lit and a click picking is the
    // half-state the hold exists to avoid.
    holdSelect(state);
    const under = dockContent(state, { camera, fov: DEFAULT_FOV });
    assert.equal(under.kind, DOCK_SELECT);
    assert.equal(under.heading, SELECT_HEADING);
    assert.equal(draftPending(state), true, 'with the draft untouched behind it');

    releaseSelect(state);
    const after = dockContent(state, { camera, fov: DEFAULT_FOV });
    assert.equal(after.kind, DOCK_DRAFT);
    assert.deepEqual(after.rows.map(entry => entry.row.label), drafting.rows.map(entry => entry.row.label),
        'and the same rows back, row for row');
});

/**
 * The last reader that answered off the field rather than off `liveTool`.
 *
 * Nothing failed on it - every live caller hands an id in, read off
 * `buildModeTool` - which is what made it a trap rather than a defect: the
 * next caller to leave the id off would get the holder of the tool a hold
 * interrupted, from a default sitting beside `strokeValues`'s, which reads the
 * live tool.
 */
test('the stroke holder with no tool named is the live tool\'s, not the interrupted one\'s', () => {
    const state = onCanvas('grass');
    assert.ok(strokeHolderFor(state) != null, 'Grass draws strokes, so it has a holder');

    holdSelect(state);
    assert.equal(liveTool(state), SELECT_TOOL);
    assert.equal(strokeHolderFor(state), null, 'and Select draws none, so under the hold there is no holder');
    assert.ok(strokeHolderFor(state, 'grass') != null, 'while the tool named is answered for as it always was');

    releaseSelect(state);
    assert.ok(strokeHolderFor(state) != null, 'with Grass answering again on the release');
});

// --- A key of its own for each tool ---------------------------------------------------

test('every built tool but the way out carries a key, and each key chooses that tool', () => {
    const keyed = toolKeys();
    assert.equal(keyed.length, BUILT_TOOLS.length - 1, 'every built tool but the accept tool');
    assert.equal(toolKey(ACCEPT_TOOL), null, 'which asks to leave, as Escape does');
    assert.equal(toolForKey(null), null);
    assert.equal(toolForKey('KeyF'), null, 'a key no tool is on - F frames the selection');

    for (const { id, key } of keyed) {
        assert.ok(TOOL_KEY_POOL.includes(key), `${id} is on ${key}, which should be a key the palette may use`);
        assert.equal(toolForKey(key), id, `${key} chooses ${id}`);

        // And pressing it is the tool going live, which is the whole of what
        // the key does: the press itself is `pressChoosesTool` in js/main.js,
        // which routes to the tile's own answer.
        const state = onCanvas(null);
        assert.equal(chooseBuildTool(state, toolForKey(key)), id !== SELECT_TOOL,
            `${key} makes ${id} live, Select being live already`);
        assert.equal(buildModeTool(state), id);
    }
});

test('no two tools are on one key, and no tool is on a key a canvas or the game already reads', () => {
    const keyed = toolKeys();
    const keys = keyed.map(entry => entry.key);
    assert.equal(new Set(keys).size, keys.length, 'each tool its own key');
    assert.equal(new Set(TOOL_KEY_POOL).size, TOOL_KEY_POOL.length, 'and no key written into the pool twice');
    assert.ok(TOOL_KEY_POOL.length > keys.length,
        `${TOOL_KEY_POOL.length} keys for ${keys.length} tools leaves nowhere for a key to be moved to`);

    // What a canvas answers to, read off the control list rather than written
    // down: every input the canvas reads has a row there by design, so the list
    // is where the set is. The rows for the two new ways to a tool come off it -
    // they are what is being measured.
    const canvas = BUILD_HELP_ROWS
        .filter(row => row.hold !== true && row.tool == null)
        .flatMap(row => [...(row.keys?.flat() ?? []), ...(row.combos ?? []).map(combo => combo.code)]);
    assert.ok(canvas.length > 10, `${canvas.length} keys is too few to be what a canvas reads`);

    for (const { id, key } of keyed) {
        assert.ok(!canvas.includes(key), `${id} is on ${key}, which a canvas already reads`);
        assert.equal(reservedRole(key), null, `${id} is on ${key}, which the game reads for itself`);
    }

    // The pool itself, not only the keys in use: a key moved to on the
    // builder's settings has to be as free as the one it shipped on.
    for (const key of TOOL_KEY_POOL) {
        assert.ok(!canvas.includes(key), `${key} is in the pool and a canvas reads it`);
        assert.ok(!reservedKeys().includes(key), `${key} is in the pool and the game reads it`);
    }

    // And the modifiers the hold is offered on are not in the pool, so a tool
    // can never be put on the key that borrows Select.
    for (const entry of SELECT_HOLD_MODIFIERS) {
        for (const code of entry.codes) assert.ok(!TOOL_KEY_POOL.includes(code), code);
    }
});

/**
 * The pool is counted twice in prose - once where it is declared and once
 * where the row that steps over it is - and both counts had drifted by the
 * time anybody read them: `25 keys for 14 tools` against a pool of 22, and
 * `four of the table's keys` against six that are really named. Nothing
 * failed, because a comment cannot fail, which is why the drift sat there
 * across the versions that changed the pool.
 *
 * So the two counts are held against the pool itself. A key moved, a tool
 * added or a letter freed changes a number here, and the test says which
 * sentence to bring up to date rather than leaving it to be noticed.
 */
const sourceOf = (name) => readFileSync(
    fileURLToPath(new URL(`../js/${name}`, import.meta.url)), 'utf8');

/** A doc comment as one line, so a count can be matched across its wrapping. */
const flattened = (source) => source.replace(/\n\s*\*/g, ' ').replace(/\s+/g, ' ');

const FIGURES = Object.freeze({
    four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15
});

/** A count written as a word or as digits, as the comment happens to write it. */
const figure = (word) => FIGURES[word?.toLowerCase()] ?? Number(word);

test('the prose that counts the key pool counts what the pool actually holds', () => {
    const letters = TOOL_KEY_POOL.filter(key => key.startsWith('Key'));
    const digits  = TOOL_KEY_POOL.filter(key => key.startsWith('Digit'));
    const keyed   = toolKeys();

    // A key is derived when its letter is one of the letters in the tool's own
    // name, and named when the shortage left it none - which is what the
    // sentence below is counting.
    const named = keyed.filter(({ id, key }) => {
        if (!key.startsWith('Key')) return true;
        const name = BUILD_TOOLS.find(tool => tool.id === id).label.replace(/[^A-Za-z]/g, '').toUpperCase();
        return !name.includes(key.slice(3).toUpperCase());
    });
    const onDigits = keyed.filter(({ key }) => key.startsWith('Digit'));

    const tools = flattened(sourceOf('build-tools.js'));

    const missing = tools.match(/(\w+) letters are missing from it/);
    assert.ok(missing, 'js/build-tools.js should say how many letters the pool is missing');
    assert.equal(figure(missing[1]), 26 - letters.length,
        `the pool holds ${letters.length} letters, so ${26 - letters.length} of the alphabet are missing, not ${missing[1]}`);

    const shortage = tools.match(/(\w+) letters for (\w+) tools, so (\w+) of the table's keys/);
    assert.ok(shortage, 'js/build-tools.js should say how the letters it has divide among the tools');
    assert.equal(figure(shortage[1]), letters.length, `${letters.length} letters are in the pool, not ${shortage[1]}`);
    assert.equal(figure(shortage[2]), keyed.length, `${keyed.length} tools carry a key, not ${shortage[2]}`);
    assert.equal(figure(shortage[3]), named.length,
        `${named.length} keys are named rather than derived - ${named.map(entry => entry.key).join(', ')} - not ${shortage[3]}`);

    const spare = tools.match(/The other (\w+) digits are in the pool/);
    assert.ok(spare, 'js/build-tools.js should say how many digits are left for a key to move onto');
    assert.equal(figure(spare[1]), digits.length - onDigits.length,
        `${digits.length} digits in the pool less the ${onDigits.length} a tool ships on leaves ${digits.length - onDigits.length}, not ${spare[1]}`);

    // And the same pool counted again where the row that steps over it lives.
    const settings = flattened(sourceOf('builder-settings.js'));
    const whole = settings.match(/`TOOL_KEY_POOL` is the whole of it - (\d+) keys for (\d+) tools/);
    assert.ok(whole, 'js/builder-settings.js should say how big the pool a tool\'s row steps over is');
    assert.equal(Number(whole[1]), TOOL_KEY_POOL.length,
        `the pool holds ${TOOL_KEY_POOL.length} keys, not ${whole[1]}`);
    assert.equal(Number(whole[2]), keyed.length, `${keyed.length} tools carry a key, not ${whole[2]}`);
});

test('the palette\'s keys are the ones the tools declare, and the accept tool declares none', () => {
    for (const tool of BUILD_TOOLS) {
        if (tool.id === ACCEPT_TOOL) {
            assert.equal(tool.key, undefined, 'the way out carries no key');
            continue;
        }
        assert.equal(typeof tool.key, 'string', `${tool.id} declares its own key`);
        assert.equal(toolKey(tool.id), tool.key);
    }

    // A tool that is not built is not reached by its key, however declared.
    const half = BUILT_TOOLS.filter(id => id !== 'water');
    assert.equal(toolForKey(toolKey('water'), null, half), null, 'a tool the palette does not draw');
    assert.equal(isChoosableTool('water', half), false);
});

// --- Both of them on the builder's settings -------------------------------------------

test('the settings carry the hold, its key and a key for each tool, and start where the palette put them', () => {
    const state = createBuilderSettingsState();
    assert.deepEqual(builderSelectHold(state), { on: true, key: DEFAULT_SELECT_HOLD });

    const { on, keys } = builderToolKeys(state);
    assert.equal(on, true);
    assert.deepEqual(keys, Object.fromEntries(toolKeys().map(entry => [entry.id, entry.key])),
        'every tool on the key it was declared with');

    assert.equal(toolKeyOptionTool(toolKeyOption('mountain')), 'mountain');
    assert.equal(toolKeyOptionTool(TOOL_KEYS_OPTION), null, 'the switch is not a tool\'s row');
    assert.equal(toolKeyOptionTool(null), null);
});

test('either switch turned off is read as off, and the hold key moves along the three', () => {
    const state = createBuilderSettingsState();

    assert.equal(chooseBuilderSetting(state, HOLD_SELECT_OPTION), HOLD_SELECT_OPTION);
    assert.equal(builderSelectHold(state).on, false);
    assert.equal(chooseBuilderSetting(state, TOOL_KEYS_OPTION), TOOL_KEYS_OPTION);
    assert.equal(builderToolKeys(state).on, false);

    adjustBuilderSetting(state, SELECT_HOLD_KEY_OPTION, 1);
    assert.equal(builderSelectHold(state).key, 'Alt');
    adjustBuilderSetting(state, SELECT_HOLD_KEY_OPTION, 1);
    assert.equal(builderSelectHold(state).key, 'Shift');
    adjustBuilderSetting(state, SELECT_HOLD_KEY_OPTION, 1);
    assert.equal(builderSelectHold(state).key, 'Control', 'round past the end, as every list does');

    resetBuilderSettings(state);
    assert.deepEqual(builderSelectHold(state), { on: true, key: DEFAULT_SELECT_HOLD });
    assert.equal(builderToolKeys(state).on, true);
});

test('a tool\'s key steps past the keys its neighbours hold, so two tools are never on one', () => {
    const state = createBuilderSettingsState();
    const id = toolKeyOption('mountain');
    const held = new Set(toolKeys().filter(entry => entry.id !== 'mountain').map(entry => entry.key));

    // Right round the pool and back, reading every key it stops on.
    const walked = [];
    for (let step = 0; step < TOOL_KEY_POOL.length * 2; step++) {
        adjustBuilderSetting(state, id, 1);
        walked.push(state.values[id]);
        assert.ok(!held.has(state.values[id]), `${state.values[id]} is another tool's key`);
        assert.equal(new Set(Object.values(builderToolKeys(state).keys)).size, toolKeys().length,
            'and no two tools share one at any point in the walk');
    }

    assert.ok(walked.includes('KeyU'), 'the walk comes back round to the key it started on');
    assert.ok(walked.includes('Digit4'), 'and the spare digits are the room it has to move in');
    assert.ok(!walked.includes('Digit1') && !walked.includes('Digit2') && !walked.includes('Digit3'),
        'the three digits Insert Plane, SAVE / LOAD and Sculpt hold being walked past like any held key');

    // Backwards reaches the same keys, so a row is not one way round.
    const back = createBuilderSettingsState();
    adjustBuilderSetting(back, id, -1);
    assert.ok(!held.has(back.values[id]));
    assert.notEqual(back.values[id], 'KeyU');
});

test('a key moved on the settings is the key that chooses the tool, and the list says so', () => {
    const state = createBuilderSettingsState();
    const id = toolKeyOption('mountain');
    adjustBuilderSetting(state, id, 1);
    const moved = state.values[id];
    assert.notEqual(moved, 'KeyU');

    const { keys } = builderToolKeys(state);
    assert.equal(toolForKey(moved, keys), 'mountain', 'the key it stands on now');
    assert.equal(toolForKey('KeyU', keys), null, 'and not the one it shipped on');

    const lines = buildHelpLines({ hold: builderSelectHold(state), tools: builderToolKeys(state) });
    const row = lines.find(line => line.id === 'tool-mountain');
    assert.equal(row.input, moved.replace(/^(Key|Digit)/, ''), 'and the list names the key it is on');
});

test('the list drops the rows for a way to a tool that is switched off, and names the hold key chosen', () => {
    const all = buildHelpLines().map(line => line.id);
    assert.ok(all.includes('select-hold'));
    assert.equal(all.filter(id => id.startsWith('tool-')).length, toolKeys().length);
    assert.deepEqual(buildHelpLines(DEFAULT_BUILD_KEYS).map(line => line.text), buildHelpLines().map(line => line.text),
        'and the defaults are what the docs are held to');

    const off = buildHelpLines({ hold: { on: false, key: 'Control' }, tools: { on: false, keys: {} } });
    assert.equal(off.filter(line => line.id === 'select-hold' || line.id.startsWith('tool-')).length, 0,
        'a row naming a key nothing reads is worse than no row');
    assert.equal(off.length, all.length - 1 - toolKeys().length, 'and nothing else goes with them');

    const shifted = buildHelpLines({ hold: { on: true, key: 'Shift' }, tools: DEFAULT_BUILD_KEYS.tools });
    assert.equal(shifted.find(line => line.id === 'select-hold').input, 'Hold SHIFT');
});

// --- What a hold leaves alone ---------------------------------------------------------

test('a hold is not an edit, so the way out and a tool change ask what they always asked', () => {
    const state = onCanvas('mountain');
    holdSelect(state);
    assert.equal(editPending(state), false, 'a hold on its own is nothing in hand');
    assert.equal(pickedIndex(state), null);

    // With an edit in hand the question is the same question, and it is about
    // the interrupted tool's draft rather than about Select.
    const held = onCanvas('mountain');
    withDraft(held);
    holdSelect(held);
    assert.equal(editPending(held), true);
    requestLeave(held);
    assert.equal(confirmOpen(held), true, 'the draft is still a draft to be asked about');
    answerConfirm(held, CONFIRM_STAY);
});
