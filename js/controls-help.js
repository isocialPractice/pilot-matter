/**
 * Controls help state - the on-screen control list and the H key that
 * collapses it down to a single hint line for a clearer view out of the
 * window. Pure module with no DOM or Three.js dependencies so the toggle
 * rules can be unit tested in Node.
 */

import { DEFAULT_BINDINGS, keyLabel, UNBOUND_LABEL } from './key-bindings.js';
import { CANVAS_LEAVE_KEYS, DEFAULT_SELECT_HOLD, selectHoldModifier } from './build-mode.js';
import {
    CAMERA_GESTURES, CAMERA_ORBIT, CAMERA_PAN, BUILD_MOVE_KEYS, REFRAME_KEYS, FRAME_KEYS
} from './build-camera.js';
import { UNDO_COMBOS, REDO_COMBOS } from './build-history.js';
import { COPY_COMBOS, PASTE_COMBOS, ERASE_SELECTION_KEYS } from './build-select.js';
import { PHOTO_KEY } from './photo.js';
import { MENU_SELECT_KEYS } from './menu.js';
import { SETTINGS_OPEN_KEYS } from './settings.js';
import { SELECT_TOOL, SCULPT_TOOL, BUILD_TOOLS, isBuiltTool, isCoverTool, toolName, toolKeys } from './build-tools.js';
import { BRUSH_KEY_SMALLER, BRUSH_KEY_LARGER, BRUSH_STRENGTH_COMBOS } from './sculpt.js';

export const HELP_KEY = 'KeyH';

/**
 * The rows of the list that name a key the pilot can move, as the bindings each
 * is written from. Every other row names a key nothing rebinds and is left in
 * the page exactly as it is written there.
 *
 * A list that went on naming the keys the game shipped with would be the one
 * thing on screen contradicting the panel that moved them, and it is the thing
 * a pilot who has just rebound something reads first.
 */
export const HELP_BINDING_ROWS = Object.freeze([
    { id: 'pitch',        label: 'Pitch',         bindings: Object.freeze(['pitchUp', 'pitchDown']) },
    { id: 'roll',         label: 'Roll',          bindings: Object.freeze(['rollLeft', 'rollRight']) },
    { id: 'yaw',          label: 'Yaw',           bindings: Object.freeze(['yawLeft', 'yawRight']) },
    { id: 'throttleUp',   label: 'Throttle Up',   bindings: Object.freeze(['throttleUp']) },
    { id: 'throttleDown', label: 'Throttle Down', bindings: Object.freeze(['throttleDown']) },
    { id: 'levelOff',     label: 'Level Off',     bindings: Object.freeze(['levelOff']) },
    { id: 'reset',        label: 'Reset Position', bindings: Object.freeze(['reset']) }
]);

/**
 * The keys one row names, read down the alternatives rather than across the
 * controls: `W/S or ↑/↓` is one way to fly the axis and then another, which is
 * how the list has always been written and how a pilot reads it.
 *
 * Two controls bound to a different number of keys simply run out at different
 * depths, and the shorter one drops out of the later alternatives rather than
 * leaving a gap. Alternatives that read the same are shown once, which is what
 * turns the two Shift keys into one `Shift`.
 */
export function helpRowKeys(row, bindings = DEFAULT_BINDINGS) {
    const lists = row.bindings.map(name => bindings?.[name] ?? []);
    const depth = Math.max(0, ...lists.map(codes => codes.length));
    const alternatives = [];

    for (let at = 0; at < depth; at++) {
        const keys = lists.map(codes => codes[at]).filter(Boolean).map(keyLabel);
        if (keys.length) alternatives.push(keys.join('/'));
    }

    const read = [...new Set(alternatives)];
    return read.length ? read.join(' or ') : UNBOUND_LABEL;
}

/** One row of the list, as the line it is written on screen. */
export function helpRowText(row, bindings = DEFAULT_BINDINGS) {
    return `${helpRowKeys(row, bindings)} - ${row.label}`;
}

/** Every row the bindings write, as the lines they are, keyed by row id. */
export function helpRowLines(bindings = DEFAULT_BINDINGS) {
    return Object.fromEntries(HELP_BINDING_ROWS.map(row => [row.id, helpRowText(row, bindings)]));
}

// What the collapsed list leaves on screen: enough to find the key that
// brings the rest of it back.
//
// Named for the list it reopens, which is CONTROL REFERENCE - the heading the
// expanded list carries and the label on the control settings panel row that
// also opens it. One name for one list, so collapsing it does not look like
// swapping it for something else. The key stays at the front because saying
// which key brings the list back is the whole reason the line is left behind.
export const HELP_HINT = 'H - CONTROL REFERENCE';

/**
 * The builder's control list: what a canvas answers to, and nothing that is
 * planned.
 *
 * Each row carries what its handler reads rather than a spelling of it - the
 * key lists for a key, the gesture table's entries for a press, and the wheel
 * for the wheel - so the list cannot name an input the canvas does not answer
 * to, and an input moved in the module that reads it is a row that moves with
 * it. A binding the builder gains adds its row here in the same commit, the way
 * a tool adds its tile to the palette.
 *
 * A key row's `keys` is a list of controls, each a list of the codes that work
 * it, read down the alternatives the way the flight's rows are: the move row is
 * four controls of two keys each, and reads `W/A/S/D or ↑/←/↓/→`. A row's
 * `combos` is for a key read with modifiers - the history's two - where each
 * alternative carries its own, so `Ctrl+Shift+Z or Ctrl+Y` can be said.
 *
 * A row's `click` is the tool whose own click on the ground the row is, listed
 * while that tool is built, and its `drag` the tool's own drag on the ground -
 * with a key `held` at the press, or pressed `then`, once the drag is under
 * way, which is how the one key gets its two meanings said. A `drag` may name
 * several tools, which is the cover tool's one stroke for each ground cover it
 * lays. A row with `handle` is a drag of the gumball on the edit in hand, which
 * every tool answers to, and one with `rightClick` a right click, which every
 * tool answers to as well. An input one tool answers to and the rest do not
 * is named with that tool, so a drag that orbits in Select and does nothing
 * with Mountain live says so on the line rather than leaving it to be found.
 *
 * The rows hold codes and are turned into text by `buildHelpLines`, not here:
 * `keyLabel` belongs to a module this one is in an import cycle with, and a
 * label worked out at load would read it before it exists - the trap
 * `js/reserved-keys.js` describes.
 */
/** The cover tool's ground covers that are built, in the palette's order. */
const COVER_TOOLS = Object.freeze(BUILD_TOOLS.filter(tool => isCoverTool(tool.id) && isBuiltTool(tool.id)).map(tool => tool.id));

export const BUILD_HELP_ROWS = Object.freeze([
    { id: 'orbit',   label: 'Orbit',   presses: CAMERA_GESTURES.filter(entry => entry.gesture === CAMERA_ORBIT) },
    { id: 'pan',     label: 'Pan',     presses: CAMERA_GESTURES.filter(entry => entry.gesture === CAMERA_PAN) },
    { id: 'zoom',    label: 'Zoom',    wheel: true },
    {
        id: 'move', label: 'Move',
        keys: [BUILD_MOVE_KEYS.forward, BUILD_MOVE_KEYS.left, BUILD_MOVE_KEYS.back, BUILD_MOVE_KEYS.right]
    },
    { id: 'reframe', label: 'Reframe',           keys: [REFRAME_KEYS] },
    { id: 'frame',   label: 'Frame the Selection', keys: [FRAME_KEYS] },
    // Both steps name the one thing that silences them, because `historyReady`
    // refuses a step while an edit is in hand and the key says nothing when it
    // is refused - the dock's dimmed `UNDO` carries `BAR_EDIT_TITLE` and is the
    // only other place it is written. Sculpt leaves a stroke in hand at every
    // press by design, so for that tool the caveat is the ordinary case rather
    // than an edge of one.
    { id: 'undo',    label: 'Undo, With No Edit in Hand', combos: UNDO_COMBOS },
    { id: 'redo',    label: 'Redo, With No Edit in Hand', combos: REDO_COMBOS },
    { id: 'pick',    label: 'Pick a Built Element', click: SELECT_TOOL },
    { id: 'select-add',     label: 'Add to the Selection, or Take It Out', click: SELECT_TOOL, held: 'Shift' },
    { id: 'select-marquee', label: 'Select Within a Marquee', drag: SELECT_TOOL, held: 'Shift' },
    { id: 'erase-selection', label: 'Erase the Selection', keys: [ERASE_SELECTION_KEYS] },
    { id: 'duplicate',      label: 'Leave a Copy Behind', handle: true, held: 'Alt' },
    { id: 'copy',           label: 'Copy the Selection', combos: COPY_COMBOS },
    { id: 'paste',          label: 'Paste Under the Pointer', combos: PASTE_COMBOS },
    ...(isBuiltTool('lasso') ? [
        { id: 'lasso-draw',   label: 'Draw a Selection, or Within One', drag: 'lasso' },
        { id: 'lasso-add',    label: 'Add to the Selection', drag: 'lasso', held: 'Shift' },
        { id: 'lasso-cut',    label: 'Cut From the Selection', drag: 'lasso', held: 'Alt' },
        { id: 'lasso-square', label: 'Keep It Square or Round', drag: 'lasso', then: 'Shift' },
        { id: 'lasso-point',  label: 'Place a Point, Double Click to Close', click: 'lasso' }
    ] : []),
    ...(isBuiltTool('mountain') ? [{ id: 'drop', label: 'Drop a Mountain', click: 'mountain' }] : []),
    // The cover tool, named for each ground cover it is built for.
    ...(COVER_TOOLS.length ? [{ id: 'cover', label: 'Lay a Stroke', drag: COVER_TOOLS }] : []),
    ...(isBuiltTool('runway') ? [{ id: 'insert', label: 'Place the Chosen Runway', click: 'runway' }] : []),
    ...(isBuiltTool('city') ? [
        { id: 'city', label: 'Place the Chosen Building, Road or Park', click: 'city' },
        { id: 'city-free', label: 'Place a Road Without Snapping', click: 'city', held: 'Shift' }
    ] : []),
    ...(isBuiltTool('plane') ? [
        { id: 'start-point', label: 'Put the Start Point There', click: 'plane' },
        { id: 'start-turn',  label: 'Turn the Start Point by Its Knob', drag: 'plane' }
    ] : []),
    ...(isBuiltTool('paint') ? [
        { id: 'paint',   label: 'Paint a Stroke', drag: 'paint' },
        { id: 'dropper', label: 'Take a Colour With the Eye Dropper', click: 'paint' }
    ] : []),
    ...(isBuiltTool('erase') ? [
        { id: 'erase',   label: 'Erase Through a Stroke', drag: 'erase' },
        { id: 'restore', label: 'Put Back What Was Erased', drag: 'erase', held: 'Alt' }
    ] : []),
    ...(isBuiltTool('extrude') ? [
        { id: 'extrude-draw', label: 'Draw a Shape to Lift, or Within the Selection', drag: 'extrude' },
        { id: 'extrude-add',  label: 'Add a Shape to the Region', drag: 'extrude', held: 'Shift' },
        { id: 'extrude-cut',  label: 'Cut a Shape From the Region', drag: 'extrude', held: 'Alt' },
        { id: 'extrude-surface', label: 'Choose the Top or the Wall to Colour', click: 'extrude' }
    ] : []),
    ...(isBuiltTool(SCULPT_TOOL) ? [
        { id: 'sculpt',          label: 'Sculpt the Ground',        drag: SCULPT_TOOL },
        { id: 'sculpt-invert',   label: 'Sculpt the Other Way',     drag: SCULPT_TOOL, held: 'Ctrl' },
        { id: 'sculpt-smooth',   label: 'Smooth the Ground',        drag: SCULPT_TOOL, held: 'Shift' },
        // The square is `then` rather than `held`, as the lasso's is: a `shift`
        // held from the press is latched there by `squareInDrag` and keeps
        // nothing square, so only a press once the drag is under way squares a
        // region's box.
        { id: 'sculpt-square',   label: 'Keep a Region Square',     drag: SCULPT_TOOL, then: 'Shift' },
        { id: 'sculpt-radius',   label: 'Resize the Brush, or a Region\'s Edge', keys: [[BRUSH_KEY_SMALLER], [BRUSH_KEY_LARGER]] },
        { id: 'sculpt-strength', label: 'Step the Strength',        combos: BRUSH_STRENGTH_COMBOS },
        { id: 'sculpt-group',    label: 'Show the Sculpt Tools', tileHold: SCULPT_TOOL }
    ] : []),
    // Reaching a tool without pointing at its tile: the hold that borrows
    // Select, and each tool's own key. A row for each tool rather than one row
    // naming fourteen keys, because the list is read a line at a time and a
    // pilot looking for one tool's key should find a line about that tool.
    { id: 'select-hold', label: 'Reach Select, and Go Back on the Release', hold: true },
    ...toolKeys().map(entry => ({ id: `tool-${entry.id}`, label: `Choose ${toolName(entry.id)}`, tool: entry.id })),
    { id: 'deselect', label: 'Offer Deselect, on the Selection', rightClick: true },
    { id: 'handle',  label: 'Move or Shape What Is in Hand', handle: true },
    { id: 'leave',   label: 'Accept Edits or Save and Exit', keys: [CANVAS_LEAVE_KEYS] },
    { id: 'answer',  label: 'Answer a Question',             keys: [MENU_SELECT_KEYS.slice(0, 1)] },
    { id: 'builder-settings', label: 'Builder Settings',    keys: [SETTINGS_OPEN_KEYS] },
    { id: 'help',    label: 'Collapse List',     keys: [[HELP_KEY]] },
    { id: 'photo',   label: 'Photo',             keys: [[PHOTO_KEY]] }
].map(row => Object.freeze(row)));

/** What a press is called on the list, by the button it is made with. */
const PRESS_LABELS = ['Drag', 'Middle Drag', 'Right Drag'];

/** The keys of a row, read down the alternatives rather than across the controls. */
function keysText(controls) {
    const depth = Math.max(0, ...controls.map(codes => codes.length));
    const alternatives = [];

    for (let at = 0; at < depth; at++) {
        const keys = controls.map(codes => codes[at]).filter(Boolean).map(keyLabel);
        if (keys.length) alternatives.push(keys.join('/'));
    }

    return alternatives.join(' or ');
}

/**
 * A row's key combinations, each spelt with the modifiers it is read with.
 * `ctrl` is the platform's own modifier and is named for the one the list is
 * most likely to be read on.
 */
function combosText(combos) {
    return combos
        .map(combo => `${combo.ctrl ? 'Ctrl+' : ''}${combo.shift ? 'Shift+' : ''}${keyLabel(combo.code)}`)
        .join(' or ');
}

/** A row's presses, each named for its button, whether `shift` is held with it, and the tool it is for. */
function pressText(presses) {
    return presses
        .map(press => `${press.shift ? 'Shift+' : ''}${PRESS_LABELS[press.button]}${forTools(press.tools)}`)
        .join(' or ');
}

/** The tools an input is answered by, as the line names them, or nothing for every tool. */
function forTools(tools) {
    if (!tools?.length) return '';
    return ` (${tools.map(toolName).join('/')})`;
}

/**
 * The keys a canvas reaches a tool on as the palette shipped them, with both
 * switches on: what the list is written from until a pilot moves one on the
 * builder's settings, and what the docs and the cheat sheets carry.
 *
 * It is the same division the flight's rows are under - `helpRowLines` is
 * written from `DEFAULT_BINDINGS` and handed the pilot's own - and for the same
 * reason: a list that went on naming the keys the builder shipped with would be
 * the one thing on screen contradicting the screen that moved them.
 *
 * The keys themselves are read off the tools rather than written out, so a tool
 * added to the palette is a row here with its own key in it.
 */
export const DEFAULT_BUILD_KEYS = Object.freeze({
    hold:  Object.freeze({ on: true, key: DEFAULT_SELECT_HOLD }),
    tools: Object.freeze({
        on: true,
        keys: Object.freeze(Object.fromEntries(toolKeys().map(entry => [entry.id, entry.key])))
    })
});

/**
 * The builder's list, as the lines it is written on screen, in its order: each
 * line's `input` and `action`, and the two as the `text` the list reads -
 * which is what the docs and the cheat sheets carry, cell by cell, and are
 * held to.
 *
 * `keys` is where the tool keys stand now - `{ hold, tools }`, as
 * `builderSelectHold` and `builderToolKeys` answer - so a key moved is a line
 * that moves with it and a switch turned off is a line that goes. A row whose
 * key is switched off is left out rather than drawn unbound: the flight's rows
 * are a control that must be bound to something, and a key that chooses a tool
 * is an extra way to reach a tile that is still there to be pressed.
 */
export function buildHelpLines(keys = DEFAULT_BUILD_KEYS) {
    const hold = keys?.hold ?? DEFAULT_BUILD_KEYS.hold;
    const tools = keys?.tools ?? DEFAULT_BUILD_KEYS.tools;

    return BUILD_HELP_ROWS.filter(row => {
        if (row.hold === true) return hold.on !== false;
        if (row.tool != null) return tools.on !== false && tools.keys?.[row.tool] != null;
        return true;
    }).map(row => {
        const input = row.keys ? keysText(row.keys)
            : row.combos ? combosText(row.combos)
            : row.presses ? pressText(row.presses)
            : row.hold ? `Hold ${selectHoldModifier(hold.key)?.label ?? ''}`
            : row.tool != null ? keyLabel(tools.keys[row.tool])
            : row.click ? `${row.held ? `${row.held}+` : ''}Click${forTools([row.click])}`
            : row.drag ? `${row.held ? `${row.held}+` : ''}Drag${forTools([row.drag].flat())}${row.then ? `, then ${row.then}` : ''}`
            : row.handle ? `${row.held ? `${row.held}+` : ''}Drag a Handle`
            : row.tileHold ? `Press and Hold${forTools([row.tileHold])}`
            : row.rightClick ? 'Right Click'
            : 'Wheel';
        return { id: row.id, input, action: row.label, text: `${input} - ${row.label}` };
    });
}

export function createHelpState(expanded = true) {
    return { expanded };
}

export function isHelpKey(code) {
    return code === HELP_KEY;
}

export function toggleHelp(state) {
    state.expanded = !state.expanded;
    return state.expanded;
}

/**
 * Opens the list back up, whatever it was doing. The pause menu's Controls
 * entry uses this, so a player who has collapsed the list and forgotten the
 * key still has a way back to it.
 *
 * Returns true when the list was collapsed and is now open.
 */
export function expandHelp(state) {
    const changed = !state.expanded;
    state.expanded = true;
    return changed;
}

/**
 * Applies a key event to the help state. Key releases are ignored so the
 * list is a latch rather than a hold, and auto-repeat is ignored so holding H
 * does not flicker the list.
 *
 * Returns true when the state changed.
 */
export function applyHelpKey(state, code, down, repeat = false) {
    if (!down || repeat || !isHelpKey(code)) return false;
    toggleHelp(state);
    return true;
}
