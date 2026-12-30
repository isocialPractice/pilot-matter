/**
 * Build mode - the interactive environment builder's session: whether it is
 * open, which menu opened it, and which of its screens is showing.
 *
 * The builder is an editor laid over one tile of the world, where ground is
 * shaped by pointing at it rather than by stepping a number in a list. This
 * module is the session that holds while that is happening: the live tool, the
 * edit in hand and what has been committed, the placement picked up again with
 * Select, and the two questions asked before work is settled or the builder is
 * left. What the ground looks like is the generator's, drawn from the
 * placements this holds.
 *
 * There are three ways in - the title screen's entry, the pause menu's entry
 * and the `L` key - and they are one action, because three ways into the same
 * editor are three things that can drift into opening slightly different ones.
 * `from` is what the way out returns to.
 *
 * Pure module with no DOM or Three.js dependency, so the session can be unit
 * tested in Node - and so `js/reserved-keys.js` can read the key the builder
 * opens on without pulling in a renderer to do it.
 */

import {
    SELECT_TOOL, FILES_TOOL, isChoosableTool, buildTool, droppedPlacement, mindsLasso, isStrokeTool, isPaintTool, isEraseTool,
    isExtrudeTool, isSculptTool, toolElementRows, toolRanges, defaultBrush, toolPlacement, insertsTemplate, dropsAtClick, insertsCity
} from './build-tools.js';
import {
    DEFAULT_EXTRUDE_TOOL, extrudeTool, EXTRUDE_DRAWING, EXTRUDE_EXTRUDING, EXTRUDE_SURFACES, EXTRUDE_STAGES,
    EXTRUDE_SURFACES_DECLARED
} from './extrude.js';
import {
    templateBuilt, placeTemplate, groupConfig, groupReach, keepStripOnCanvas
} from './templates.js';
import { getElement, isElementId, resolveConfig } from './environment/elements.js';
import { cleanStartPoint, placeStartPoint, turnStartPoint } from './start-point.js';
import { starterWorld } from './starter-worlds.js';
import { placeObject, objectConfig, keepObjectOnCanvas } from './objects.js';
import { prefabById, PREFAB_CATEGORIES } from './prefabs.js';
import { isRoad, snapRoad } from './roads.js';
import {
    libraryAsset, refAsset, assetRef, placeAssetObject, placeAssetRunway, settleDraft, draftUsable, assetsUsed,
    withoutAsset, ASSET_NAME_LIMIT, ASSET_USES
} from './asset-fit.js';
import { isPlaneId } from './planes.js';
import { isErase, eraseConfig } from './environment/erase.js';
import {
    SCULPT_TYPE, SCULPT_GROUPS, SCULPT_REGION_GESTURE, DEFAULT_SCULPT_TOOL, FLATTEN_TOOL, isSculpt, sculptTool, sculptToolBuilt,
    sculptRanges, sculptConfig, sculptStroke, sculptRegion, sculptGesture, reshapeSculpt, pressedStrength
} from './environment/sculpt.js';
import {
    footprintWeight, isFootprint, combineFootprints, placeFootprint, addToPlaced
} from './environment/footprints.js';
import {
    DEFAULT_LASSO_TOOL, lassoTool, lassoToolBuilt, isSelection, combineSelection, coversGround, reshapeFootprint
} from './lasso.js';
import {
    createHistory, clearHistory, pushHistory, endHistoryRun, stepBack, stepForward, canUndo, canRedo, historyDepth
} from './build-history.js';
import { placementHidden, placementLocked, withPlacementField } from './outliner.js';
import { copiedPlacements, takenNames } from './build-clipboard.js';
import { cleanWorldConditions, conditionRowValues, conditionsFromRows, noConditions } from './world-conditions.js';

/**
 * The one name, on the menu entry and on the picker that entry opens. A pilot
 * who chooses one name should land on a screen carrying the same one.
 */
export const BUILDER_LABEL = 'INTERACTIVE ENVIRONMENT BUILDER';

/** The id both menus carry the entry under, so both screens open the same thing. */
export const BUILDER_ENTRY_ID = 'build';

/**
 * `L` for the level editor this is: the key already meant "edit the world", and
 * the builder is what that means now. Every other letter the editor might have
 * wanted already flies the aircraft.
 */
export const BUILDER_OPEN_KEYS = ['KeyL'];

export function isBuilderOpenKey(code) {
    return BUILDER_OPEN_KEYS.includes(code);
}

/**
 * The keys that leave the picker, which are the two every other panel here is
 * left by. The picker is a panel like any other, so it is closed like one.
 */
export const PICKER_CLOSE_KEYS = ['Escape', 'Backspace'];

/**
 * The key that asks to leave a canvas, which is the accept tool's key.
 *
 * One key rather than the picker's two. `Backspace` is kept off the canvas
 * because deleting a placement will want it - on a Mac the key labelled delete
 * is `Backspace` - and a key that leaves the builder in one press is the worst
 * key there is to share with a delete.
 */
export const CANVAS_LEAVE_KEYS = ['Escape'];

export function isPickerCloseKey(code) {
    return PICKER_CLOSE_KEYS.includes(code);
}

export function isCanvasLeaveKey(code) {
    return CANVAS_LEAVE_KEYS.includes(code);
}

/**
 * True for a key that asks to leave the builder from the screen it is on: either
 * close key off the picker, and only `Escape` off a canvas.
 */
export function leavesBuilder(state, code) {
    if (buildModePicking(state)) return isPickerCloseKey(code);
    if (buildModeDrawing(state)) return isCanvasLeaveKey(code);
    return false;
}

/** What the way out returns to, which is whichever menu the builder was opened from. */
export const BUILD_FROM_TITLE = 'title';
export const BUILD_FROM_PAUSE = 'pause';

/**
 * The screens a session is on. The picker is the builder's first screen rather
 * than a gate in front of it - the palette and the dock are already drawn
 * behind it - so leaving the picker leaves the builder.
 */
export const BUILD_PICKER = 'picker';
export const BUILD_CANVAS = 'canvas';

export function createBuildState() {
    return {
        // Where the session is, and null while there is no session. Held as the
        // screen rather than as a pair of flags, because the builder is on
        // exactly one of its screens whenever it is open at all.
        screen: null,
        from: BUILD_FROM_TITLE,
        // The canvas the session is building on, and null until the picker has
        // said which. It is the environment the ground is generated from, so a
        // session carries an id rather than a field.
        environment: null,
        // The tool the canvas is being worked with, and null until there is a
        // canvas to work.
        tool: null,
        // What has been built on the canvas: placements, each JSON-shaped data
        // in the canvas's frame, in the order they were committed. Concatenated
        // onto the environment's own, this is the whole description of the
        // built world, and it goes to `buildEnvironment` through the same door
        // a preset does.
        placements: [],
        // The environment's own elements, as the rows the element editor holds
        // them in - a type, its configuration, and the colours its gradients
        // are measured against - which Select's panel steps across the whole
        // world. Held by the session so a change to them is the canvas's until
        // it is kept, and dropped with the rest of it when it is not.
        world: [],
        // The edit in hand, and null while nothing is pending: a placement
        // being drawn or changed, the index of the committed placement it
        // replaces, or null for one drawn on bare ground, and the tool that
        // began it, or null for one picked up again. A placement picked with
        // Select is a draft standing on it, so the pick and the edit of it are
        // one thing rather than two that could disagree.
        draft: null,
        // The question waiting on the pilot, and null while nothing is asked:
        // which confirm is open, and what goes ahead once it is answered - the
        // tool a change was on its way to, or null for the way out.
        confirm: null,
        // Where each tool's panel was left when its last edit was settled, so
        // the next thing it drops starts from there rather than from the
        // element's defaults.
        toolValues: {},
        // How many placements this canvas has handed a seed, so each one it
        // drops draws from a stream of its own.
        dropped: 0,
        // The committed placements selected together, as their indices in
        // `placements`, in the order they were committed. Empty for nothing
        // selected that way, and never one: one placement selected is the
        // pick, held as the draft - `selectedIndices` is where the two are
        // read as the one selection. A selection is session state and not the
        // world, so it is neither saved, kept nor stepped by the history, and
        // it is let go of whenever the indices it holds could have moved.
        selected: [],
        // The placements `Ctrl+C` took, as copies, and `Ctrl+V` puts down
        // again. The canvas's rather than the browser's: a placement is not
        // text, and a clipboard the page shared with everything else would be
        // a place for one to arrive from.
        clipboard: [],
        // The region the lasso has drawn, and null while nothing is selected:
        // a footprint in the canvas's frame. It is not a placement - nothing
        // is built from it and nothing keeps it - but session state that
        // outlives the tool that drew it, so a lasso drawn once is the region
        // every tool that minds it works inside, until a deselect.
        selection: null,
        // The lasso tool the selection was drawn with while it is one shape -
        // its fields on the panel reshape it - and null once shapes have been
        // combined into it, when no one tool's fields describe it.
        selectionTool: null,
        // Which of the lasso's ten tools is chosen, and where its fields were
        // left.
        lassoTool: DEFAULT_LASSO_TOOL,
        lassoValues: {},
        // The template Insert Runway is armed with, or null until a card is
        // chosen: the pointer carries nothing and a click places nothing.
        runwayTemplate: null,
        // The card Insert City is armed with, or null until one is chosen, and
        // the one category its panel has open - one at a time, so a phone does
        // not scroll past six grids to reach the one it wants.
        cityPrefab: null,
        citySection: PREFAB_CATEGORIES[0].id,
        // The models the pilot has loaded, as the page holds them - handed in,
        // since they outlive any session - which every insert menu offers
        // cards from; the step a model just read is at, and the one chosen on
        // SAVE / LOAD's ASSETS to remove. See `setAssetLibrary`.
        library: [],
        assetStep: null,
        assetChosen: null,
        // The worlds the simulator ships, handed in as the library is - see
        // `setStarterWorlds` - and which of them is chosen on SAVE / LOAD,
        // null for none. They outlive any session, so the session holds what
        // it was told rather than fetching anything.
        starters: [],
        starterChosen: null,
        // The world's own flight, which Insert Plane sets: where a flight on it
        // starts, as `js/start-point.js` holds one, and which plane it is flown
        // in, by id - each null for none. One of each per world, so they are
        // the session's rather than placements, and kept and saved with it.
        start: null,
        plane: null,
        // The world's own conditions - the hour it is flown at, whether its
        // day turns, its weather, its fog and its sea level - as
        // `js/world-conditions.js` holds them, with every condition the world
        // does not name left out. One set per world, as the start point and
        // the plane are, so they are the session's rather than placements, and
        // kept and saved with it.
        conditions: {},
        // While a picker is armed, what it fills: true for Free Paint's brush,
        // the name of the colour an extrusion's surface is painted, or
        // `LEVEL_PICK` for the height Flatten levels to; the next click on the
        // ground takes what is there for it.
        dropper: false,
        // Where the popup a right click on the selection opens stands, as the
        // screen point it was opened at, and null while it is shut.
        popup: null,
        // Which of Extrude's shapes is chosen, and where its fields were left.
        extrudeTool: DEFAULT_EXTRUDE_TOOL,
        extrudeValues: {},
        // Which of the sculpt group's tools is live, and whether its flyout is
        // open over the palette. The tool is the session's rather than the
        // palette's because it is what a press on the canvas draws with; where
        // each tool's rows were left is `toolValues`, keyed by the tool's own
        // id, as every other tool's panel is.
        sculptTool: DEFAULT_SCULPT_TOOL,
        sculptFlyout: false,
        sculptValues: {},
        // Which of the group's four folding groups the dock has open, one at a
        // time, as Insert City holds its one open category.
        sculptSection: SCULPT_GROUPS[0].id,
        // While a pan is held from inside a tool, `{ overriding, resumes }`:
        // the pointer drives the camera, and the tool it was is the one it
        // goes back to. Null while nothing holds it.
        camera: null,
        // While the key that reaches Select is held on a canvas, `{ resumes }`:
        // the tool it interrupted, which is live again on the release.
        //
        // It stands beside `tool` rather than being written over it, so the
        // draft in hand, the tool's own values and its panel are all exactly
        // as the hold found them - which is the whole of why a hold is not a
        // change of tool. `liveTool` is what reads the two together, and is
        // what every question about which tool is live goes through.
        selectHold: null,
        // While the builder's settings are open over the canvas, `{ resumes }`:
        // the tool suspended under them, as a held pan suspends it.
        settingsOver: null,
        // The moments a pending draft is kept without being asked about,
        // handed in from the builder's settings - which this module never
        // reads itself, so a session works without them. `all` is over the
        // other three.
        autoAccept: noAutoAccept(),
        // The committed placement auto accept kept last, while nothing else
        // has been committed since, which the next draft it keeps can be
        // joined to. Null once anything else is committed.
        kept: null,
        // What `Ctrl+Z` goes back to and `Ctrl+Shift+Z` comes forward to: a
        // capped stack of snapshots of the session's world, as
        // `js/build-history.js` holds one. Emptied whenever a canvas is
        // opened - there is nothing before the world a canvas opens with.
        history: createHistory(),
        // Whether the gumball's moves and turns snap, each switched on the
        // dock's bar. How far and how much is the builder's own settings,
        // handed in where a drag is read - the session holds the switch and
        // never the size, the way it holds no other preference.
        snap: { grid: false, angle: false }
    };
}

/**
 * Opens the builder, remembering what opened it.
 *
 * On its picker the first time, and straight onto the built world every time
 * after that. `built` is the world an earlier session kept - `{ environment,
 * placements, world }` - and with one the session opens on its canvas with every
 * placement it had already committed, each still one that can be picked up and
 * changed: a pilot who comes back to their world wants their world, not a
 * choice of six and a blank canvas. With none, which is a world nothing has
 * been built on, it opens on the picker to choose what to start from.
 *
 * Starting again from another base is choosing another world in the settings,
 * which lets go of what was built on the old one, so the builder opens on the
 * picker again.
 */
export function openBuildMode(state, from = BUILD_FROM_TITLE, built = null) {
    state.screen = BUILD_PICKER;
    state.from = from === BUILD_FROM_PAUSE ? BUILD_FROM_PAUSE : BUILD_FROM_TITLE;
    state.environment = null;
    state.tool = null;
    state.confirm = null;

    if (built != null) beginCanvas(state, built.environment, built.placements, built.world, built);
    return state;
}

/** Leaves the builder, for whichever menu opened it. */
export function closeBuildMode(state) {
    state.screen = null;
    state.environment = null;
    state.tool = null;
    state.confirm = null;
    return state;
}

// --- The two confirms ---------------------------------------------------------

/** The question asked with an edit in hand: keep it, or drop it. */
export const ACCEPT_EDITS = 'accept-edits';

/** The question asked with nothing in hand: keep what was built, and leave. */
export const SAVE_AND_EXIT = 'save-and-exit';

/**
 * The question asked before a file loaded into a canvas takes the place of
 * what is built on it: there is no keeping both, so it is `YES` or `CANCEL`.
 */
export const REPLACE_WORLD = 'replace-world';

/** The question removing an asset the canvas uses asks, since it takes those placements away. */
export const REMOVE_ASSET = 'remove-asset';

/**
 * What each confirm is headed, in the artwork's own words. The original tour
 * wrote the second as "Do you want to keep the current built environment?";
 * the panel drawn for it says `SAVE AND EXIT MODE`, and the artwork settles it.
 */
export const CONFIRM_HEADINGS = Object.freeze({
    [ACCEPT_EDITS]: 'ACCEPT EDITS',
    [SAVE_AND_EXIT]: 'SAVE AND EXIT MODE',
    [REPLACE_WORLD]: 'REPLACE THE BUILT WORLD',
    [REMOVE_ASSET]: 'REMOVE THE ASSET'
});

/**
 * The answers a confirm takes: `YES`, `NO`, and calling it off - which is the
 * `CANCEL` button, `Escape`, or a click anywhere but the confirm. Anything that
 * is not `YES` or `NO` calls it off, so an answer that means nothing never
 * commits or drops anything.
 */
export const CONFIRM_YES  = 'yes';
export const CONFIRM_NO   = 'no';
export const CONFIRM_STAY = 'stay';

/**
 * The three buttons, as the entries of the menu a confirm is drawn and walked
 * as. `YES` first, so a confirm opens on it and `Enter` keeps the work, and
 * `CANCEL` last: the answer `Escape` and a press off the confirm already give,
 * drawn so a pilot who does not know either has it in front of them. It is
 * never first, being the one answer that does nothing.
 */
export const CONFIRM_ENTRIES = Object.freeze([
    Object.freeze({ id: CONFIRM_YES,  label: 'YES' }),
    Object.freeze({ id: CONFIRM_NO,   label: 'NO' }),
    Object.freeze({ id: CONFIRM_STAY, label: 'CANCEL' })
]);

/**
 * The buttons a question is drawn with. Replacing the built world has no `NO`
 * - there is nothing to keep it beside - so it is `YES` and `CANCEL`, the safe
 * way out last, as on the other two.
 */
export function confirmEntries(ask) {
    return ask === REPLACE_WORLD || ask === REMOVE_ASSET ? CONFIRM_ENTRIES.filter(entry => entry.id !== CONFIRM_NO) : CONFIRM_ENTRIES;
}

/** How an edit was settled, as `answerConfirm` reports it. */
export const ACCEPTED  = 'accepted';
export const CANCELLED = 'cancelled';

/**
 * Asks to leave the builder. The accept tool, `Escape` and the picker's `BACK`
 * all come here.
 *
 * One function, for the reason there is one way in: three ways out are three
 * things that can drift into asking different questions. Each asks the one
 * question that applies, read off `draftPending` again on every ask:
 *
 * - **Off the picker** it leaves. Nothing has been built there to keep, and the
 *   picker is a panel, closed like one.
 * - **With an edit in hand** it asks `ACCEPT EDITS`. Either answer settles the
 *   edit and stays: committing work never doubles as leaving, so a pilot who
 *   wants to keep this batch and go on building is never made to answer No to
 *   a question about saving.
 * - **With nothing in hand** it asks `SAVE AND EXIT MODE`, whether or not
 *   anything was built - a session with nothing built meets it like any other.
 *   A placement picked and not changed is nothing in hand: there is no edit in
 *   it to keep or drop.
 *
 * So leaving by keyboard is `Escape` to ask and `Enter` on `YES`, and never one
 * press. With a confirm already open it asks nothing: `Escape` then calls that
 * one off, which is the caller's to do through `answerConfirm`.
 *
 * Returns what to do - `{ leave: true }` or `{ confirm }` naming the confirm
 * now open - or null for a session that is not open, or already asking.
 */
export function requestLeave(state) {
    if (!buildModeShowing(state) || confirmOpen(state)) return null;
    if (buildModePicking(state)) return { leave: true };

    // With auto accept on for leaving, the edit in hand is kept without the
    // first question, and the way out goes straight to the second. It never
    // skips that one: leaving is the confirm that keeps a pilot's work.
    if (editPending(state) && autoAccepts(state, 'exit')) autoKeep(state);

    const ask = editPending(state) ? ACCEPT_EDITS : SAVE_AND_EXIT;
    state.confirm = { ask, then: null };
    return { confirm: ask };
}

/** True while a confirm is waiting on the pilot, which holds every other change still. */
export function confirmOpen(state) {
    return state?.confirm != null;
}

/** The confirm waiting on the pilot - `ACCEPT_EDITS` or `SAVE_AND_EXIT` - or null. */
export function buildConfirm(state) {
    return state?.confirm?.ask ?? null;
}

/**
 * Answers the confirm that is open.
 *
 * `ACCEPT EDITS` settles the edit in hand - `YES` commits it, `NO` drops it -
 * and then does what it was asked on the way to: changes the tool a palette
 * click named, picks the placement a click with Select landed on, or, asked by
 * the way out, returns to the editor with the panel where it was left. `SAVE AND EXIT MODE` leaves either way: `YES` keeping what
 * was built, `NO` dropping it for the world the session opened on.
 *
 * Calling a confirm off settles nothing. The edit is still in hand, the tool
 * is still the one it was, and the canvas is still open.
 *
 * Returns what the caller has to do: `{ leave: true, keep, environment,
 * placements, world }` for the way out - the world to keep, read before the
 * session closes - `{ settled, tool, picked }` for an edit settled,
 * `{ stay: true }` for a confirm called off, or null when nothing was asked.
 */
export function answerConfirm(state, answer) {
    const asked = state?.confirm;
    if (asked == null) return null;
    state.confirm = null;
    // The popup was shut by the question, whatever it was asked by.
    state.popup = null;

    if (answer !== CONFIRM_YES && answer !== CONFIRM_NO) return { stay: true };

    // `YES` goes on to the file; anything else - and it has no `NO` - stays.
    if (asked.ask === REPLACE_WORLD) {
        return answer === CONFIRM_YES ? { load: true, starter: asked.then?.starter ?? null } : { stay: true };
    }
    if (asked.ask === REMOVE_ASSET) return answer === CONFIRM_YES ? { remove: asked.then?.asset ?? null } : { stay: true };

    if (asked.ask === SAVE_AND_EXIT) {
        return {
            leave: true,
            keep: answer === CONFIRM_YES,
            environment: state.environment,
            placements: committedPlacements(state),
            world: worldRows(state),
            ...sessionFlight(state)
        };
    }

    if (answer === CONFIRM_YES) acceptDraft(state);
    else cancelDraft(state);

    const tool = asked.then?.tool;
    if (tool != null && tool !== state.tool && isChoosableTool(tool)) {
        state.tool = tool;
        state.dropper = false;
    }

    const pick = asked.then?.pick;
    if (Number.isInteger(pick)) pickUpPlacement(state, pick);

    // What the click the question interrupted was on its way to selecting -
    // a marquee's catch, or a shifted click's placement added or taken out.
    // Written after the draft is settled, because the draft is what one of
    // those indices may have been standing on.
    const wanted = asked.then?.select;
    if (Array.isArray(wanted)) writeSelection(state, selectableIndices(state, wanted));

    return { settled: answer === CONFIRM_YES ? ACCEPTED : CANCELLED, tool: state.tool, picked: pickedIndex(state) };
}

// --- Saving and loading ---------------------------------------------------------

/**
 * The world the canvas holds as a file is written from it - the environment,
 * the committed placements and the environment's own rows, and its start point
 * and plane when it has them - in the shape the builder keeps a world in. An
 * edit in hand is not part of it: choosing SAVE / LOAD asks about one first.
 */
export function sessionWorld(state) {
    if (!buildModeDrawing(state)) return null;
    return {
        environment: state.environment, placements: committedPlacements(state), world: worldRows(state),
        ...sessionFlight(state)
    };
}

/** The canvas's own flight as a world carries it: `start` and `plane`, each left out while there is none. */
function sessionFlight(state) {
    return {
        ...(state.start ? { start: { ...state.start, at: [...state.start.at] } } : {}),
        ...(state.plane ? { plane: state.plane } : {}),
        ...(noConditions(state.conditions) ? {} : { conditions: cleanWorldConditions(state.conditions) })
    };
}

/** What a canvas opened with, written down, so a change since can be told from none. */
function openedKey(state) {
    return JSON.stringify({
        world: state.world ?? [], start: state.start ?? null, plane: state.plane ?? null,
        conditions: cleanWorldConditions(state.conditions)
    });
}

/**
 * True while what is on the canvas is something a file loaded over it would
 * take away: something built, or the world's rows, its start point or its
 * plane changed.
 */
export function replacesBuild(state) {
    if (!buildModeDrawing(state)) return false;
    return (state.placements ?? []).length > 0 || openedKey(state) !== state.openedWorld;
}

/**
 * Asks to load a file over the canvas. With nothing built on it there is
 * nothing to lose, and the file is chosen at once - `{ load: true }`; with
 * something, `REPLACE THE BUILT WORLD` is asked first - `{ confirm }` - and
 * its `YES` goes on to the file. Null off a canvas, under a question, or with
 * an edit in hand.
 */
export function requestLoad(state, starter = null) {
    if (!buildModeDrawing(state) || confirmOpen(state) || draftPending(state)) return null;
    if (!replacesBuild(state)) return { load: true, starter };
    // Which world the load is of travels with the question, so `YES` goes on
    // to the world that was asked about rather than to whatever is chosen by
    // the time it is answered.
    state.confirm = { ask: REPLACE_WORLD, then: starter == null ? null : { starter } };
    return { confirm: REPLACE_WORLD };
}

/**
 * Opens the world a file brought as the canvas, in place of the one there:
 * its environment, its placements committed, its rows the environment's -
 * the way a kept build is opened - with the SAVE / LOAD panel still live, so
 * what the load came to stays in front of the pilot. `name` is the world's,
 * which a save writes it under again.
 *
 * Refused off a canvas, under a question, with an edit in hand, or for a world
 * that is not one.
 */
export function loadCanvas(state, world, name = '') {
    if (!buildModeDrawing(state) || confirmOpen(state) || draftPending(state)) return false;
    if (typeof world?.environment !== 'string' || world.environment === '') return false;

    openCanvas(state, world.environment, world.placements ?? [], world.world ?? [], world);
    if (isChoosableTool(FILES_TOOL)) state.tool = FILES_TOOL;
    state.saveName = typeof name === 'string' ? name : '';
    return true;
}

// --- Insert Plane ----------------------------------------------------------------

// --- The world's own conditions ----------------------------------------------------

/**
 * The conditions the canvas's world names - the hour it is flown at, whether
 * its day turns, its weather, its fog and its sea level - with every condition
 * it does not name left out. `{}` off a canvas, which is a world naming none.
 */
export function buildConditions(state) {
    return buildModeDrawing(state) ? cleanWorldConditions(state.conditions) : {};
}

/**
 * The conditions as the WORLD section of the SAVE / LOAD dock holds them:
 * every switch and every value, each switch on for a condition the world names
 * - see `conditionRowValues`.
 */
export function worldConditionValues(state) {
    return conditionRowValues(buildConditions(state));
}

/**
 * Writes the world's conditions from the dock's row values: every condition
 * whose switch is on, at the value its row holds, and nothing for the rest.
 *
 * A step goes onto the history for it, because the conditions are part of the
 * world a step holds - the same reading the start point and the plane get, and
 * the reason `worldSnapshot` carries them. `run` names a sequence of writes
 * that is one step, as a row stepped and stepped again is.
 *
 * Refused off a canvas and under a question. Returns true when what the world
 * names changed.
 */
export function setWorldConditions(state, values, run = null) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;

    const wanted = conditionsFromRows(values);
    if (JSON.stringify(wanted) === JSON.stringify(buildConditions(state))) return false;

    markBuildEdit(state, run);
    state.conditions = wanted;
    return true;
}

/** Where a flight on the canvas's world starts, or null while it has no start point. */
export function buildStartPoint(state) {
    return buildModeDrawing(state) ? state.start ?? null : null;
}

/** The plane the canvas's world is flown in, as an id, or null for none chosen - the trainer. */
export function buildPlane(state) {
    return buildModeDrawing(state) ? state.plane ?? null : null;
}

/** True while the world's flight may be changed: on a canvas, with nothing asked. */
function flightEditable(state) {
    return buildModeDrawing(state) && !confirmOpen(state);
}

/**
 * Puts the start point at a point on the ground - there is only ever one, so a
 * second click moves it - keeping the heading and height it had. Refused off a
 * canvas, under a question, and for a point that is not one.
 */
export function setBuildStartPoint(state, at) {
    if (!flightEditable(state)) return false;
    const point = placeStartPoint(at, state.start);
    if (point == null) return false;
    markBuildEdit(state, START_RUN);
    state.start = point;
    return true;
}

/**
 * Points the start point another way, as its knob is dragged round it. Refused
 * with no start point.
 *
 * Read on every move of the drag, so its step belongs to the start point's own
 * run: the world before the drag began is the one an undo puts back, and the
 * moves after the first add no step.
 */
export function turnBuildStartPoint(state, heading) {
    if (!flightEditable(state) || state.start == null) return false;
    const turned = turnStartPoint(state.start, heading);
    if (turned.heading === state.start.heading) return false;
    markBuildEdit(state, START_RUN);
    state.start = turned;
    return true;
}

/** The start point as its rows on the dock now say it, held to what a start point may be. Refused with none. */
export function writeBuildStartPoint(state, point) {
    if (!flightEditable(state) || state.start == null) return false;
    const written = cleanStartPoint(point);
    if (written == null) return false;
    markBuildEdit(state, START_RUN);
    state.start = written;
    return true;
}

/** Takes the start point away, so the world starts where it always did. False with none to take. */
export function clearBuildStartPoint(state) {
    if (!flightEditable(state) || state.start == null) return false;
    markBuildEdit(state);
    state.start = null;
    return true;
}

/** Chooses the plane the world is flown in. Refused for a plane there is not, and for the one already chosen. */
export function chooseBuildPlane(state, id) {
    if (!flightEditable(state) || !flyable(state, id) || state.plane === id) return false;
    markBuildEdit(state);
    state.plane = id;
    return true;
}

/** The name a save writes the canvas's world under, as the pilot typed it - '' for none, which a save fills from the environment. */
export function saveName(state) {
    return state?.saveName ?? '';
}

export function setSaveName(state, name) {
    if (!buildModeDrawing(state)) return false;
    state.saveName = typeof name === 'string' ? name.slice(0, 120) : '';
    return true;
}

/** What the last save or load came to - `{ text, refused }` - or null. */
export function fileStatus(state) {
    return state?.fileStatus ?? null;
}

export function setFileStatus(state, text, { refused = false } = {}) {
    if (!buildModeDrawing(state)) return false;
    state.fileStatus = text ? { text: String(text), refused: refused === true } : null;
    return true;
}

/**
 * What the accept tool will ask if it is pressed now, as the name it carries.
 * "Invalid" in the walkthroughs never means a disabled tool: it stays live and
 * asks the question that applies, and its name says which before it is
 * pressed. `Escape` asks the same question, so the name says what that will
 * ask too.
 */
export function acceptToolName(state) {
    return editPending(state) && !autoAccepts(state, 'exit') ? 'Accept edits' : 'Save and exit';
}

// --- The draft and the built world --------------------------------------------

/**
 * A placement taken as the session's own: copied, so nothing the caller does
 * to the one it handed in afterwards reaches the draft or the committed list.
 * A placement is JSON-shaped, so a structured clone is the whole of a copy.
 */
function own(placement) {
    return structuredClone(placement);
}

/** True while a draft is held - something drawn, or a placement picked up. */
export function draftPending(state) {
    return state?.draft != null;
}

/**
 * True while there is work in hand that a question has to settle, which is the
 * one predicate every confirm reads: a placement drawn on bare ground, or a
 * picked one changed since it was picked.
 *
 * A pick nothing has been done to is not an edit. It is the placement as it
 * was committed, being looked at, and a question about keeping or dropping it
 * would be a question with the same answer either way - so it is let go
 * without one.
 */
export function editPending(state) {
    if (!draftPending(state)) return false;

    const picked = pickedIndex(state);
    if (picked == null) return true;
    return !samePlacement(state.draft.placement, state.placements[picked]);
}

/**
 * True for two placements that draw the same ground: the same element, seed and
 * footprint, and the same configuration once each is resolved against the
 * ranges the element declares - so a value the panel wrote out in full, or
 * stepped away and back again, is no change.
 */
export function samePlacement(a, b) {
    if (a == null || b == null) return a == null && b == null;
    return placementKey(a) === placementKey(b);
}

/** A placement written down so two can be compared: its configuration as the generator reads it. */
function placementKey(placement) {
    const config = isElementId(placement.type)
        ? resolveConfig(getElement(placement.type), placement.config)
        : isErase(placement) ? eraseConfig(placement) : placement.config ?? null;
    return JSON.stringify([placement.type, placement.seed ?? null, placement.footprint ?? null, config]);
}

/** The committed placement the draft stands on - the one picked - or null. */
export function pickedIndex(state) {
    const replaces = state?.draft?.replaces;
    return Number.isInteger(replaces) ? replaces : null;
}

/**
 * The placements a pick looks through: the committed ones, each as it stands
 * right now - the one picked with whatever has been done to it, so the reach a
 * click is measured against is the ground on the canvas. Indexed as the
 * committed list is, which is what a pick hands back.
 *
 * **The session's own placements, not copies**, which is the one reading here
 * that hands them out uncopied. Everything that asks for this only measures
 * them - `objectRayAt` and `placementAt` answer with an index and write
 * nothing - and a pick runs on every pointer move with Select live, so the
 * copying was the single most expensive thing a hover did: `structuredClone`
 * over a city canvas's 300 placements and the 20,460 recipe parts inside them
 * cost 17.1 ms of a 39.1 ms pick. Keeping the objects is also what lets the
 * arithmetic read off them be held from one move to the next - `recipeBounds`
 * is held per recipe, and a fresh clone a move would miss every time.
 *
 * So anything that means to *change* a placement asks `committedPlacements`,
 * which copies, and never this.
 */
export function pickablePlacements(state) {
    const committed = state?.placements ?? [];

    // A draft drawn on bare ground is not committed and so is not pickable, and
    // that covers an extrusion still being drawn without naming it: a stage is
    // only ever set on a draft `startDraft` made, which replaces nothing.
    // `builtPlacements` has to name it because it pushes the draft onto the
    // list; this one only ever stands a draft in for the placement it replaces.
    const replaces = draftPending(state) ? state.draft.replaces : null;
    if (!Number.isInteger(replaces) || replaces < 0 || replaces >= committed.length) return committed;
    return committed.map((placement, index) => (index === replaces ? state.draft.placement : placement));
}

/**
 * What a question Select raised has to carry about the tool: Select itself
 * while the hold is what made it live, and nothing the rest of the time.
 *
 * The hold ends as the question opens - a confirm takes every key, so the
 * release that would have ended it never arrives - and the question is
 * answered a press or two later, by which time the tool the hold interrupted
 * is the live one again. Without this the answer would settle the edit and
 * then write a pick, or a selection, under that tool: a pick is Select's own,
 * and a drop tool holding one lays nothing at a click, because `dropDraft`
 * refuses a draft its own tool did not begin. So the answer makes Select live,
 * which is the tool the press that asked was working with.
 */
function heldSelectTool(state) {
    return selectHeld(state) ? { tool: SELECT_TOOL } : {};
}

/**
 * A click with Select on the canvas: `index` is the committed placement under
 * it, or null for bare ground.
 *
 * - **On a placement** it picks it, replacing whatever was picked before - the
 *   placement becomes the draft, so the dock draws its rows with the accept
 *   and cancel that settle them, and the ground it stands for is redrawn as
 *   they move.
 * - **On the placement already picked** it keeps it. A pick that let go on a
 *   second click would be one a pilot loses by clicking to be sure.
 * - **On bare ground** it lets go of the pick. A live lasso is a different
 *   selection, which only Deselect clears, and a click here never touches it.
 *
 * A pick that was changed is work in hand, so before it is let go of - for
 * another placement or for bare ground - `ACCEPT EDITS` is asked, with what
 * the click was on its way to held until it is answered. A pick nothing was
 * done to is let go without asking.
 *
 * Refused off a canvas, with a confirm open, and for any tool but Select.
 *
 * Returns `{ picked }` for the placement now picked, or null when the click
 * let go of it; `{ confirm }` when `ACCEPT EDITS` is now asking; or null when
 * nothing changed.
 */
export function selectPlacement(state, index = null) {
    if (!buildModeDrawing(state) || confirmOpen(state) || liveTool(state) !== SELECT_TOOL) return null;

    const target = Number.isInteger(index) && index >= 0 && index < state.placements.length ? index : null;
    const picked = pickedIndex(state);

    // A hidden or a locked placement is not pickable at all. A click on the
    // canvas never finds one - its reach covers nothing - so this is the
    // outliner's row being refused, which is the one other way in.
    if (target != null && !placementSelectable(state, target)) return null;
    if (target != null && target === picked) return null;
    if (target == null && !draftPending(state)) return null;

    if (editPending(state)) {
        state.confirm = { ask: ACCEPT_EDITS, then: { pick: target, ...heldSelectTool(state) } };
        return { confirm: ACCEPT_EDITS };
    }

    state.draft = null;
    state.selected = [];
    if (target != null) pickUpPlacement(state, target);
    return { picked: target };
}

// --- More than one selected --------------------------------------------------------

/**
 * The committed placements selected, as their indices, in the order they were
 * committed.
 *
 * **One selection, read off two fields.** A selection of one is the pick - the
 * draft standing on the placement, with the dock drawing its rows and the
 * accept and cancel that settle them - and a selection of several is
 * `state.selected`. Holding one placement in both would be two descriptions of
 * the same thing that could disagree, and the one thing the builder cannot
 * afford is two answers to "what is selected": the gumball, the dock, the
 * outliner, Erase and the clipboard all read this.
 *
 * So the invariant is that at most one of the two is ever filled, and the
 * writes below keep it: a selection falling to one becomes a pick, and a pick
 * added to becomes a selection.
 */
export function selectedIndices(state) {
    if (!buildModeDrawing(state)) return [];

    // Read rather than pruned, and this is the one place it is read: a
    // placement hidden, locked or taken off the canvas since it was selected
    // is not selected now, and nothing has to remember to say so.
    const several = (state.selected ?? []).filter(index => placementSelectable(state, index));

    // **A list come down to one selects nothing.** It is no longer a selection
    // of several, and it cannot become the pick either - a pick is a draft
    // standing on its placement, and there is none here. Reading it as one
    // would light a row of the outliner with no gumball over it and no panel
    // under it, which is a selection a pilot can neither see nor act on.
    if (several.length > 1) return [...several].sort((a, b) => a - b);

    const picked = pickedIndex(state);
    return picked == null ? [] : [picked];
}

/** True while several placements are selected together, which is the selection the gumball moves as one. */
export function manySelected(state) {
    return selectedIndices(state).length > 1;
}

/**
 * The placements selected, as they stand on the canvas, as copies a caller may
 * read without changing them.
 *
 * As they stand and not as they were committed: a pick is a draft standing on
 * its placement, so a selection of one read off the committed list would be
 * the placement before the panel moved it - which is what a copy taken of it
 * would then be a copy of, and what the dock would draw the rows of.
 */
export function selectedPlacements(state) {
    const shown = pickablePlacements(state);
    return selectedIndices(state).map(index => own(shown[index]));
}

/**
 * Lets go of a selection of several, leaving the committed placements exactly
 * as they are. Returns true when there was one to let go of.
 *
 * A pick is not let go of here: that is `selectPlacement` with nothing under
 * the click, which may have an edit to ask about first.
 */
export function clearSelected(state) {
    if (!((state?.selected ?? []).length > 0)) return false;
    state.selected = [];
    return true;
}

/**
 * The indices a selection may hold: each one a committed placement that is
 * neither hidden nor locked, in the order they were committed, with no
 * repeats.
 */
function selectableIndices(state, indices) {
    const seen = new Set();
    for (const index of indices ?? []) {
        if (!Number.isInteger(index) || !placementSelectable(state, index)) continue;
        seen.add(index);
    }
    return [...seen].sort((a, b) => a - b);
}

/**
 * Selects exactly these committed placements, which is what a marquee does
 * with what it reached.
 *
 * - **Several** become the selection, and whatever was picked is let go of.
 * - **One** becomes the pick, since a selection of one is the pick.
 * - **None** leaves nothing selected.
 *
 * An edit in hand is work that has to be settled first, so `ACCEPT EDITS` is
 * asked and the selection waits on the answer.
 *
 * Returns `{ selected }` for the indices now selected, `{ confirm }` when the
 * question is now asking, or null off a canvas, under a question, for any tool
 * but Select, or when nothing changed.
 */
export function selectPlacements(state, indices = []) {
    if (!buildModeDrawing(state) || confirmOpen(state) || liveTool(state) !== SELECT_TOOL) return null;

    const wanted = selectableIndices(state, indices);
    if (sameSelection(selectedIndices(state), wanted)) return null;

    if (editPending(state)) {
        state.confirm = { ask: ACCEPT_EDITS, then: { select: wanted, ...heldSelectTool(state) } };
        return { confirm: ACCEPT_EDITS };
    }

    writeSelection(state, wanted);
    return { selected: selectedIndices(state) };
}

/**
 * Adds a committed placement to the selection, or takes it out again, which is
 * what `Shift+Click` does.
 *
 * Pressing the only selected placement takes it out and leaves nothing
 * selected, rather than being read as a press that means to keep it: a shifted
 * click says "this one too, or not", and that answer is the same whether it is
 * the first or the fifth.
 *
 * Returns what `selectPlacements` returns.
 */
export function togglePlacementSelected(state, index = null) {
    if (!buildModeDrawing(state) || confirmOpen(state) || liveTool(state) !== SELECT_TOOL) return null;
    if (!Number.isInteger(index) || !placementSelectable(state, index)) return null;

    const held = selectedIndices(state);
    const wanted = held.includes(index) ? held.filter(each => each !== index) : [...held, index];
    return selectPlacements(state, wanted);
}

/** True for two selections holding the same indices. */
function sameSelection(a, b) {
    return a.length === b.length && a.every((index, at) => index === b[at]);
}

/**
 * Writes a settled selection into the session, having already decided there is
 * no edit to ask about: several into `state.selected`, one as the pick, and
 * none as neither.
 */
function writeSelection(state, wanted) {
    state.draft = null;
    state.selected = wanted.length > 1 ? wanted : [];
    if (wanted.length === 1) pickUpPlacement(state, wanted[0]);
}

/**
 * Writes the selected placements back, as a drag of the selection's gumball
 * moved, turned or scaled them: `placements` is one per selected index, in the
 * order `selectedIndices` gives them.
 *
 * **This writes the committed list, not a draft.** A selection of several has
 * no draft - there is no one placement in hand - so a drag of it is a change
 * to the world and is stepped onto the history like any other: `run` names the
 * drag, so every pointer move of it is one step rather than one each, and
 * whatever ends the drag calls `endBuildEditRun`.
 *
 * Refused off a canvas, under a question, and for a list that is not one per
 * selected placement. Returns true when the placements were written.
 */
export function writeSelectedPlacements(state, placements = [], run = null) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;

    const indices = selectedIndices(state);
    if (!Array.isArray(placements) || placements.length !== indices.length || indices.length === 0) return false;
    if (!placements.every(isPlacement)) return false;

    markBuildEdit(state, run);
    indices.forEach((index, at) => { state.placements[index] = own(placements[at]); });
    // A selection written over is not what auto accept last kept, so nothing
    // kept after it is joined to the batch before it.
    state.kept = null;
    return true;
}

/**
 * Writes one value onto every selected placement, which is what a row of the
 * selection's panel does: `config` is the values the row wrote, merged over
 * what each placement holds.
 *
 * The rows a selection's panel draws are the ones its placements share, so a
 * value written here is one every member declares - and it is merged rather
 * than replacing the configuration, so a member's other values are its own.
 *
 * Returns true when the placements were written.
 */
export function reviseSelected(state, config = null, run = null) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;

    const indices = selectedIndices(state);
    if (indices.length === 0 || config == null || Object.keys(config).length === 0) return false;

    markBuildEdit(state, run);
    for (const index of indices) {
        const placement = state.placements[index];
        state.placements[index] = { ...placement, config: { ...placement.config, ...own(config) } };
    }
    // A pick is held as a draft standing on its placement, so the draft is
    // brought up to what was just written - otherwise accepting it would put
    // back the placement as it was before the row moved.
    const picked = pickedIndex(state);
    if (picked != null && indices.includes(picked)) state.draft.placement = own(state.placements[picked]);
    state.kept = null;
    return true;
}

/**
 * Takes every selected placement off the canvas, which is what `Delete` and
 * the panel's `ERASE` do, and leaves nothing selected.
 *
 * It is one step of the history however many placements went, because it was
 * one press. The selection is let go of rather than moved on to what is left:
 * the indices after a removed placement have all shifted, and a selection that
 * quietly came to hold its neighbours would be the worst kind of wrong.
 *
 * Refused off a canvas, under a question, and with nothing selected. Returns
 * how many went.
 */
export function eraseSelected(state) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return 0;

    const indices = selectedIndices(state);
    if (indices.length === 0) return 0;

    markBuildEdit(state);
    const going = new Set(indices);
    state.placements = state.placements.filter((placement, index) => !going.has(index));
    state.draft = null;
    state.selected = [];
    state.kept = null;
    return going.size;
}

/**
 * Leaves a copy of every selected placement where it stands, which is what
 * `Alt` held at a gumball press does: the copies are committed where the
 * originals are and the originals stay selected, so the drag that follows
 * carries the selection off its own copies.
 *
 * Each copy is a new placement with a stream of its own and its name numbered
 * - see `js/build-clipboard.js` - so a copied mountain is a second mountain
 * and not the same peak drawn twice.
 *
 * Returns how many copies were left, and 0 for a press with nothing selected.
 */
export function duplicateSelected(state) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return 0;

    const taken = selectedPlacements(state);
    if (taken.length === 0) return 0;

    markBuildEdit(state);
    const copies = copiedPlacements(taken, {
        seeds: at => placementSeed(state.dropped + at),
        taken: takenNames(state.placements)
    });
    state.placements.push(...copies);
    state.dropped += copies.length;
    state.kept = null;
    return copies.length;
}

/**
 * Takes a copy of every selected placement onto the canvas's clipboard, which
 * is what `Ctrl+C` does. Nothing is changed by it, so it is no step of the
 * history.
 *
 * Returns how many were copied, and 0 with nothing selected - which leaves
 * what the clipboard already held, so a copy pressed by mistake on bare ground
 * does not empty it.
 */
export function copySelected(state) {
    if (!buildModeDrawing(state)) return 0;

    const taken = selectedPlacements(state);
    if (taken.length === 0) return 0;
    state.clipboard = taken;
    return taken.length;
}

/** The placements the clipboard holds, as copies. */
export function buildClipboard(state) {
    return (state?.clipboard ?? []).map(own);
}

/**
 * Puts the clipboard down with its middle at `point`, which is what `Ctrl+V`
 * does, and selects what it put down - so the paste can be carried on from the
 * gumball straight away.
 *
 * The set keeps its shape: the offset from its own middle to the point is
 * worked out once and every member is carried by it, so two houses pasted
 * stand the same distance apart as the two they were copied from. Each is a
 * new placement with a stream of its own and its name numbered.
 *
 * `moved` is how a member is carried - `(placement, dx, dz) => placement` -
 * handed in because carrying a placement across a canvas is the gumball's
 * arithmetic and this module does not do geometry. `middle` is where the
 * clipboard's own middle is, as the gumball reads a selection's.
 *
 * Refused off a canvas, under a question, with an edit in hand, with an empty
 * clipboard, and for any tool but Select. Returns how many were put down.
 */
export function pasteClipboard(state, point, { middle = null, moved = (placement) => placement } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state) || draftPending(state)) return 0;
    if (liveTool(state) !== SELECT_TOOL) return 0;

    const held = buildClipboard(state);
    if (held.length === 0) return 0;
    // A canvas point is `{ x, z }` here, as it is everywhere a tool in this
    // module is handed one, and `[x, z]` is refused rather than read: `middle`
    // is `{ x, z }` too, so a pair taken for the one and not the other would be
    // two shapes inside one call. The pair is the file's shape - `state.start.at`
    // and a config's `at` are both `[x, z]`, and `placeStartPoint` in
    // `js/start-point.js` takes one - so it is refused by name, to say that the
    // shape was weighed rather than that nobody thought of it. The clause is
    // there rather than left to the two finite reads, which already refuse a
    // plain `[x, z]`, because a list carrying its own `x` and `z` would
    // otherwise pass. Its place in the `||` is only which is read first.
    if (Array.isArray(point) || !(Number.isFinite(point?.x) && Number.isFinite(point?.z))) return 0;

    const dx = middle == null ? 0 : point.x - middle.x;
    const dz = middle == null ? 0 : point.z - middle.z;

    markBuildEdit(state);
    const copies = copiedPlacements(held, {
        seeds: at => placementSeed(state.dropped + at),
        taken: takenNames(state.placements)
    }).map(placement => moved(placement, dx, dz)).filter(isPlacement);

    const from = state.placements.length;
    state.placements.push(...copies.map(own));
    state.dropped += copies.length;
    state.draft = null;
    state.kept = null;
    writeSelection(state, copies.map((placement, at) => from + at));
    return copies.length;
}

/** The placement being drawn or changed, and null while nothing is pending. */
export function buildDraft(state) {
    return draftPending(state) ? state.draft.placement : null;
}

/** What has been committed, as a copy a caller can read without changing it. */
export function committedPlacements(state) {
    return (state?.placements ?? []).map(own);
}

/**
 * Begins an edit on bare ground: a placement drawn by a tool, which commits as
 * a new one. Refused off a canvas, with a confirm open, while another edit is
 * pending - that one has to be accepted or cancelled first - and for anything
 * that is not a placement.
 *
 * `tool` is the tool that drew it, whose panel the next draft it draws starts
 * from once this one is settled.
 */
export function startDraft(state, placement, tool = null) {
    if (!buildModeDrawing(state) || confirmOpen(state) || draftPending(state) || !isPlacement(placement)) return false;

    state.draft = { placement: own(placement), replaces: null, tool };
    return true;
}

/**
 * A click on the ground with a tool that drops what it builds there.
 *
 * With nothing in hand, it begins an edit at the click: the tool's placement,
 * started from where its panel was left, with a seed of its own. With the
 * tool's own edit already in hand, that edit is put down again at the click
 * instead - the mountain in hand moves, rather than a second one appearing or
 * the first being kept or dropped without being asked about. Keeping it is the
 * panel's `ACCEPT`, or the accept tool's `ACCEPT EDITS`.
 *
 * Refused off a canvas, with a confirm open, for a live tool that does not
 * drop, for a point that is not on the ground, and with an edit in hand that
 * this tool did not begin.
 *
 * With a selection live, a tool that minds the lasso is clipped to it: the
 * placement carries the selection as its `clip`, copied as it stands, and is
 * drawn only where the selection reaches - so a mountain dropped inside a lasso
 * is cut at the lasso's edge. A click outside the selection drops nothing,
 * since all of what it dropped would be cut away. `size` is the canvas's
 * width, which the selection repeats at.
 *
 * Returns true when an edit was begun or moved.
 */
export function dropDraft(state, point, { size = 0 } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;

    const tool      = buildTool(liveTool(state));
    const placement = droppedPlacement(tool, state.toolValues?.[tool?.id], point);
    if (placement == null) return false;

    const clip = mindsLasso(tool.id) ? state.selection : null;
    if (clip != null && !(footprintWeight(clip, point.x, point.z, size) > 0)) return false;

    if (draftPending(state)) {
        const draft = state.draft;
        if (draft.tool !== tool.id || draft.replaces != null) return false;
        draft.placement.config = { ...draft.placement.config, at: placement.config.at };
        return true;
    }

    placement.seed = placementSeed(state.dropped);
    if (clip != null) placement.clip = own(clip);
    if (!startDraft(state, placement, tool.id)) return false;
    state.dropped += 1;
    return true;
}

/**
 * A seed for the `n`th placement a canvas drops, mixed so that neighbouring
 * counts give unrelated streams - a seed of 1, 2 or 3 taken as it is would
 * start the generator on draws close to nothing.
 */
export function placementSeed(n = 0) {
    let h = Math.imul((Math.trunc(n) + 1) >>> 0, 0x9e3779b1) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
}

/**
 * The values a tool's next draft starts from: its panel as the last edit it
 * began was left, or nothing for a tool whose panel has not been used on this
 * canvas, which starts from the element's defaults.
 */
export function toolStartValues(state, tool) {
    return own(state?.toolValues?.[tool] ?? {});
}

/**
 * Keeps where a tool's panel was left as its edit is settled, kept or dropped
 * alike - a pilot who drops a mountain, sets it up and cancels it to try
 * somewhere else wants the next one set up the same way. The point it was
 * dropped on is the click's, not the panel's, so it is left behind.
 */
function rememberToolValues(state) {
    const { placement, tool } = state.draft;
    if (tool == null) return;

    // Laid over what the panel held rather than in place of it, so a tool's
    // own rows - the cover tool's brush, which no placement carries - are
    // kept with the element's.
    const values = { ...(state.toolValues?.[tool] ?? {}), ...own(placement.config ?? {}) };
    delete values.at;
    state.toolValues = { ...state.toolValues, [tool]: values };
}

// --- Insert Runway -------------------------------------------------------------

/** The template Insert Runway is armed with, or null before a card is chosen. */
export function buildRunwayTemplate(state) {
    return runwayCardOffered(state, state?.runwayTemplate) ? state.runwayTemplate : null;
}

/** True for a card Insert Runway offers: a built template, or a loaded runway the library holds. */
function runwayCardOffered(state, id) {
    return templateBuilt(id) || libraryAsset(state?.library, id)?.uses?.runway === true;
}

/** A runway card placed: its template's group, or a loaded runway's - a real strip of its size, drawn as the model. */
export function runwayCard(state, id, at, heading = 0) {
    const asset = refAsset(id) ? libraryAsset(state?.library, id) : null;
    return asset ? placeAssetRunway(asset, at, heading) : placeTemplate(id, at, heading);
}

/**
 * A card chosen on Insert Runway's panel: the tool armed with its template.
 * With the tool's own template in hand, the one in hand becomes the new one
 * where it stands and the way it faces - a card is what is placed, so the card
 * pressed is what is there - at the new template's own size.
 *
 * Refused off a canvas, with a confirm open, for Insert Runway not live, and
 * for a template the panel does not offer. Returns true when the card is now
 * chosen.
 */
export function chooseRunwayTemplate(state, id) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !insertsTemplate(liveTool(state)) || !runwayCardOffered(state, id)) return false;

    state.runwayTemplate = id;
    const draft = state.draft;
    if (draftPending(state) && draft.tool === liveTool(state) && draft.replaces == null) {
        // A new draft rather than the old one changed, so what the panel
        // steps it through is made again from the template now in hand.
        const { at, heading } = groupConfig(draft.placement);
        state.draft = { ...draft, placement: runwayCard(state, id, at, heading) };
    }
    return true;
}

// --- Loaded assets -----------------------------------------------------------------

/**
 * The models the pilot has loaded, handed in by the page that keeps them, so
 * every insert menu can offer cards from them. A card armed for an asset the
 * library no longer holds is armed no longer: every getter asks the library.
 */
export function setAssetLibrary(state, library = []) {
    state.library = Array.isArray(library) ? [...library] : [];
    return state.library;
}

/** The models the pilot has loaded, as the session was last handed them. */
export function assetLibrary(state) {
    return state?.library ?? [];
}

/**
 * The worlds the simulator ships, handed in from the page that fetched the
 * folder's list - `js/starter-worlds.js` reads it - so this module never
 * fetches anything and the session works without them.
 *
 * Handed in rather than held here for the reason the asset library is: they
 * outlive any session, and a list that is empty because the page could not
 * reach the folder is a dock with no STARTER WORLDS cards rather than an error
 * anybody has to handle.
 */
export function setStarterWorlds(state, worlds = []) {
    state.starters = Array.isArray(worlds) ? [...worlds] : [];
    if (starterWorld(state.starters, state.starterChosen) == null) state.starterChosen = null;
    return state.starters;
}

/** The worlds the simulator ships, as the session was last handed them. */
export function starterWorlds(state) {
    return state?.starters ?? [];
}

/**
 * The shipped world chosen on SAVE / LOAD, which `LOAD STARTER` then opens, or
 * null for none. Choosing the one already chosen lets go of it, the way a card
 * already live is pressed again.
 *
 * Refused off a canvas, under a question, and for a world the list does not
 * name. Returns true when the choice changed.
 */
export function chooseStarterWorld(state, id) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;
    if (id != null && starterWorld(starterWorlds(state), id) == null) return false;
    const wanted = state.starterChosen === id ? null : id;
    if (state.starterChosen === wanted) return false;
    state.starterChosen = wanted;
    return true;
}

/** The shipped world chosen, as the list holds it, or null while none is. */
export function chosenStarterWorld(state) {
    return buildModeDrawing(state) ? starterWorld(starterWorlds(state), state.starterChosen) : null;
}

/** True for a plane a world can be flown in: one of the five, or a loaded plane the library holds. */
function flyable(state, id) {
    return isPlaneId(id) || libraryAsset(state?.library, id)?.uses?.plane === true;
}

/** The step a model just read is at, or null while none is. */
export function assetStep(state) {
    return buildModeDrawing(state) ? state.assetStep ?? null : null;
}

/** A model read, put to the step after loading - its draft from `assetDraft` - in place of SAVE / LOAD's panel. */
export function beginAssetStep(state, draft) {
    if (!buildModeDrawing(state) || confirmOpen(state) || draft == null) return false;
    state.assetStep = draft;
    return true;
}

/**
 * The step's rows written back: its scale, up, facing, colour and height, and
 * its uses and where they go, the draft settled again - a use the new size no
 * longer fits switched off. Returns the draft.
 */
export function writeAssetStep(state, changes = {}) {
    const step = assetStep(state);
    if (step == null) return null;
    const next = { ...step };
    for (const name of ['scale', 'up', 'facing', 'color', 'height', 'fliesLike', 'section']) {
        if (changes[name] !== undefined) next[name] = changes[name];
    }
    if (Array.isArray(next.color)) {
        next.color = next.color.slice(0, 3).reduce((hex, channel) => (hex << 8) | Math.round(Math.min(Math.max(Number(channel) || 0, 0), 1) * 255), 0);
    }
    const uses = { ...step.uses };
    for (const use of ASSET_USES) {
        const name = `as${use.charAt(0).toUpperCase()}${use.slice(1)}`;
        if (changes[name] !== undefined) uses[use] = changes[name] === true;
    }
    next.uses = uses;
    state.assetStep = settleDraft(next, { first: false });
    return state.assetStep;
}

/** The step's name, as typed, held to its length. */
export function setAssetStepName(state, name) {
    const step = assetStep(state);
    if (step == null) return false;
    const typed = typeof name === 'string' ? name.replace(/\s+/g, ' ').slice(0, ASSET_NAME_LIMIT) : '';
    state.assetStep = { ...step, name: typed.trim() || step.name };
    return true;
}

/**
 * `ADD`: the step closed and the asset it settled handed back to be kept -
 * the draft less what is worked out again from it - or null where no use is
 * switched on.
 */
export function finishAssetStep(state) {
    const step = assetStep(state);
    if (step == null || !draftUsable(step)) return null;
    state.assetStep = null;
    const { fit, settled, ...asset } = step;
    return asset;
}

/** `CANCEL`: the step closed, and the model dropped. */
export function cancelAssetStep(state) {
    if (assetStep(state) == null) return false;
    state.assetStep = null;
    return true;
}

/** An asset chosen on ASSETS - pressed again, let go of. */
export function chooseLibraryAsset(state, id) {
    if (!buildModeDrawing(state) || libraryAsset(state.library, id) == null) return false;
    state.assetChosen = state.assetChosen === id ? null : id;
    return true;
}

/** The asset chosen on ASSETS, or null. */
export function chosenLibraryAsset(state) {
    return libraryAsset(state?.library, state?.assetChosen);
}

/**
 * Asks to remove an asset. One the canvas uses asks `REMOVE THE ASSET` first,
 * with `YES` and `CANCEL`, since its placements go with it - `{ confirm }`;
 * one it does not is removed at once - `{ remove }`.
 */
export function requestRemoveAsset(state, id) {
    if (!buildModeDrawing(state) || confirmOpen(state) || draftPending(state) || libraryAsset(state.library, id) == null) return null;
    if (!assetsUsed(sessionWorld(state)).includes(id)) return { remove: id };
    state.confirm = { ask: REMOVE_ASSET, then: { asset: id } };
    return { confirm: REMOVE_ASSET };
}

/**
 * The canvas with every placement - and its plane - that used an asset taken
 * away. True where anything went.
 *
 * **The history goes with it**, rather than a step being pushed. The asset is
 * gone from the library and from the computer, so a step back would put back
 * placements referring to a model nothing can draw - a world the builder could
 * not have kept. Forgetting is the honest answer: the undo stack cannot cross
 * a point the world on the other side of it no longer exists at.
 */
export function removeAssetFromCanvas(state, id) {
    if (!buildModeDrawing(state)) return false;
    const before = state.placements.length;
    const world = withoutAsset({ placements: state.placements, plane: state.plane }, id);
    state.placements = world.placements;
    if ('plane' in world) state.plane = world.plane;
    if (state.assetChosen === id) state.assetChosen = null;
    const went = state.placements.length !== before || 'plane' in world;
    // The indices a selection held have shifted with the placements that went,
    // as they do after a step of the history, so it is let go of rather than
    // left pointing at whatever moved up.
    if (went) {
        state.selected = [];
        clearBuildHistory(state);
    }
    return went;
}

// --- Insert City -----------------------------------------------------------------

/** The card Insert City is armed with, or null while none is chosen. */
export function buildCityPrefab(state) {
    return cityCardOffered(state, state?.cityPrefab) ? state.cityPrefab : null;
}

/** True for a card Insert City offers: a prefab, or a loaded building the library holds. */
function cityCardOffered(state, id) {
    return prefabById(id) != null || libraryAsset(state?.library, id)?.uses?.city === true;
}

/** A city card placed at a point: the prefab, or the loaded building as an object referring to it. */
function cityCard(state, id, at, options) {
    const asset = refAsset(id) ? libraryAsset(state?.library, id) : null;
    return asset ? placeAssetObject(asset, at, options) : placeObject(id, at, options);
}

/** The category Insert City's panel has open, or null with every one shut. */
export function buildCitySection(state) {
    return state?.citySection ?? null;
}

/**
 * Opens one of Insert City's categories, shutting whichever was open - or,
 * pressed again, shuts it. Refused for a category there is not.
 */
export function openCitySection(state, id) {
    if (!PREFAB_CATEGORIES.some(category => category.id === id)) return false;
    state.citySection = state.citySection === id ? null : id;
    return true;
}

/**
 * Arms Insert City with a card. With the piece it placed still in hand, that
 * piece becomes the new card, where it stood and facing the way it faced.
 * Refused off a canvas, with a confirm open, with Insert City not live, and
 * for a card there is not.
 */
export function chooseCityPrefab(state, id) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !insertsCity(liveTool(state)) || !cityCardOffered(state, id)) return false;
    state.cityPrefab = id;
    const draft = state.draft;
    if (draftPending(state) && draft.tool === liveTool(state) && draft.replaces == null) {
        const { at, heading, scale } = objectConfig(draft.placement);
        state.draft = { ...draft, placement: cityCard(state, id, at, { heading, scale }) };
    }
    return true;
}

/**
 * Where the armed card would be placed by a click at a point: the prefab there,
 * facing `heading` - the way the view looks, to the nearest ten degrees - kept
 * on a canvas `size` wide; a road snapped end to end to the open end of a road
 * already committed within reach, unless `free` - `shift` held - says to place
 * it where it is. `{ placement, snapped }`, or null with no card armed or no
 * ground under the point.
 */
export function cityPlacement(state, point, heading = 0, { size = 0, free = false, scale = 1 } = {}) {
    const id = buildCityPrefab(state);
    if (id == null || !Number.isFinite(point?.x) || !Number.isFinite(point?.z)) return null;
    // Held to a tenth of a metre, so a file carries the point a pilot put it
    // at rather than the last digits of a ray through the ground.
    const at = keepObjectOnCanvas([point.x, point.z], size).map(value => Math.round(value * 10) / 10 || 0);
    const placement = cityCard(state, id, at, { heading, scale });
    if (free || !isRoad(placement)) return { placement, snapped: false };
    const snap = snapRoad(placement, committedPlacements(state));
    return snap ? { placement: snap.placement, snapped: true } : { placement, snapped: false };
}

/**
 * A click on the ground with Insert City armed: the card placed there as the
 * edit in hand - or, with the one it placed still in hand, that one put down
 * there instead, facing the way it was turned - and a road snapped to the open
 * end it comes near, unless `free`. Refused off a canvas, with a confirm open,
 * with Insert City not live or not armed, for a point that is not on the
 * ground, and with an edit in hand this tool did not begin.
 */
export function insertObject(state, point, heading = 0, { size = 0, free = false } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !insertsCity(liveTool(state))) return false;
    if (buildCityPrefab(state) == null) return false;

    if (draftPending(state)) {
        const draft = state.draft;
        if (draft.tool !== liveTool(state) || draft.replaces != null) return false;
        const held = objectConfig(draft.placement);
        const moved = cityPlacement(state, point, held.heading, { size, free, scale: held.scale });
        if (moved == null) return false;
        draft.placement = own(moved.placement);
        return true;
    }

    const placed = cityPlacement(state, point, heading, { size, free });
    return placed != null && startDraft(state, placed.placement, liveTool(state));
}

/**
 * A click on the ground with Insert Runway armed: the template placed there,
 * facing `heading` to the nearest ten degrees - the way the view looks, which
 * the caller hands in - or, with the one it placed still in hand, that one put
 * down there instead, facing the way it was turned. Held wholly on a canvas
 * `size` wide, where its strip is drawn.
 *
 * Refused off a canvas, with a confirm open, for Insert Runway not live or not
 * armed, for a point that is not on the ground, and with an edit in hand this
 * tool did not begin. Returns true when a template was placed or moved.
 */
export function insertTemplate(state, point, heading = 0, { size = 0 } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !insertsTemplate(liveTool(state))) return false;
    const id = buildRunwayTemplate(state);
    if (id == null || !Number.isFinite(point?.x) || !Number.isFinite(point?.z)) return false;

    if (draftPending(state)) {
        const draft = state.draft;
        if (draft.tool !== liveTool(state) || draft.replaces != null) return false;
        const at = keepStripOnCanvas([point.x, point.z], groupReach(draft.placement), size);
        draft.placement.config = { ...draft.placement.config, at: at.map(value => Math.round(value) || 0) };
        return true;
    }

    const placement = runwayCard(state, id, [point.x, point.z], heading);
    placement.config.at = keepStripOnCanvas(placement.config.at, groupReach(placement), size).map(value => Math.round(value) || 0);
    return startDraft(state, placement, liveTool(state));
}

// --- The stroke tools: the cover tool and Free Paint ------------------------------

/**
 * What a stroke tool's panel holds for the element it lays: the element's
 * ranges and the brush's, each as the pilot last left it on this canvas, or as
 * the tool starts it - the element's defaults, the tool's own `starts` over
 * them, and the brush's defaults - where they have not touched it. A batch in
 * hand was begun from these and is written with them by `setStrokeValues`, so
 * they are its values too.
 *
 * The cover tool's are its density, its stamp and its colour; Free Paint's are
 * its colour, opacity and blend, and its brush; Erase's are its target and its
 * strength, and the same brush. Null for a tool that draws no strokes.
 */
export function strokeValues(state, id = liveTool(state)) {
    // Sculpt's are the chosen nested tool's rather than the tile's: the brush
    // and whichever tool is live under it, each remembering where its own rows
    // were left - see `sculptValues`.
    if (isSculptTool(id)) return sculptValues(state);

    const tool = buildTool(id);
    const ranges = toolRanges(tool);
    if (!isStrokeTool(id) || ranges == null) return null;

    const defaults = resolveConfig({ ranges }, {});
    const values = {
        ...Object.fromEntries(toolElementRows(tool).map(name => [name, defaults[name]])),
        ...(tool.starts ?? {}),
        ...defaultBrush(tool),
        ...own(state?.toolValues?.[id] ?? {})
    };
    return values;
}

/**
 * A stroke tool's panel written: every value kept for the tool's next batch,
 * and the element's into the batch in hand as well - one configuration for
 * the whole batch, so a density raised after three strokes were laid raises it
 * on all three, and a colour changed recolours every stroke of the batch. The
 * brush is not the batch's: it is how the next stroke is drawn, and a stroke
 * laid keeps the size, tip and edge it was laid with.
 *
 * Refused off a canvas, with a confirm open, and for a live tool that draws no
 * strokes. Returns true when the batch in hand changed, which is when the
 * ground has to be drawn again.
 */
export function setStrokeValues(state, values = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !isStrokeTool(liveTool(state))) return false;
    if (isSculptTool(liveTool(state))) return setSculptValues(state, values);

    const id = liveTool(state);
    state.toolValues = { ...state.toolValues, [id]: { ...(state.toolValues?.[id] ?? {}), ...own(values) } };

    const draft = state.draft;
    if (!draftPending(state) || draft.tool !== id || draft.replaces != null) return false;
    const config = toolPlacement(buildTool(id), own(values)).config;
    if (Object.keys(config).length === 0) return false;
    draft.placement.config = { ...draft.placement.config, ...config };
    return true;
}

/**
 * A stroke let go of: `points`, the ground it was dragged over in the canvas's
 * frame, swept with `stamp`, in world units - its width, depth and corner, and
 * the feather Free Paint's edge sets, or the footprint's own where it sets none.
 *
 * The first stroke begins the tool's batch - its placement from the panel, set
 * down in a frame of its own so the gumball can move, turn and stretch the
 * batch whole - and each stroke after it joins the batch, so the sum of the
 * strokes is the draft and an accept keeps them as one placement.
 *
 * With a selection live the batch is clipped to it, as a dropped mountain is:
 * it carries the selection as it stood when the batch began, and a stroke that
 * reaches none of the selected ground is refused, since all of it would be cut
 * away.
 *
 * With Erase, `alt` held at the press says which way a stroke goes. The first
 * stroke of a batch says what the batch is - one that takes, or with `alt`
 * one that puts back what the batches before it took - and a stroke after it
 * the other way is cut out of the batch's own region rather than added to it,
 * so an overshoot is put right without settling the batch first.
 *
 * Refused off a canvas, with a confirm open, for a live tool that draws no
 * strokes, for a stroke that covers nothing, and with an edit in hand that
 * this tool did not begin. Returns true when the stroke was laid.
 */
export function layStroke(state, points = [], stamp = {}, { size = 0, alt = false, ctrl = false, shift = false, pointer = null } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;

    const tool = buildTool(liveTool(state));
    if (!isStrokeTool(tool?.id)) return false;
    if (tool.sculpt === true) return laySculptStroke(state, points, { size, ctrl, shift, pointer });

    const stroke = {
        kind: 'stroke',
        // `|| 0` so a point a hair west of the middle is written 0, not -0.
        points: (points ?? []).map(([x, z]) => [Math.round(x) || 0, Math.round(z) || 0]),
        stamp: { width: stamp.width, depth: stamp.depth, corner: stamp.corner }
    };
    if (Number.isFinite(stamp.feather) && stamp.feather >= 0) stroke.feather = stamp.feather;
    if (!isFootprint(stroke)) return false;

    const pending = draftPending(state);
    if (pending && (state.draft.tool !== tool.id || state.draft.replaces != null)) return false;

    const clip = pending ? state.draft.placement.clip ?? null : mindsLasso(tool.id) ? state.selection : null;
    if (clip != null && !coversGround(combineFootprints('intersect', stroke, clip), size)) return false;

    const erasing = isEraseTool(tool.id);
    if (pending) {
        const placement = state.draft.placement;
        const against = erasing && (alt === true) !== (placement.config?.restore === true);
        placement.footprint = addToPlaced(placement.footprint, stroke, against ? 'subtract' : 'union');
        return true;
    }

    const placement = toolPlacement(tool, strokeValues(state, tool.id), placeFootprint(stroke));
    if (erasing && alt === true) placement.config.restore = true;
    if (clip != null) placement.clip = own(clip);
    return startDraft(state, placement, tool.id);
}

/**
 * Free Paint's `DEFAULT`: the brush put back as the tool starts it - a hard
 * round brush 25 pixels across - for the strokes still to come. Refused for a
 * live tool that is not Free Paint. Returns true when the brush changed.
 */
export function resetBrush(state) {
    if (brushIsDefault(state) || confirmOpen(state)) return false;
    if (!isPaintTool(buildModeTool(state))) return false;
    setStrokeValues(state, defaultBrush(buildTool(liveTool(state))));
    return true;
}

/** True while Free Paint's brush is the one it starts with, which is when `DEFAULT` is lit. */
export function brushIsDefault(state) {
    if (!isPaintTool(buildModeTool(state))) return false;
    const values = strokeValues(state);
    return Object.entries(defaultBrush(buildTool(liveTool(state)))).every(([name, value]) => values[name] === value);
}

// --- The eye dropper ------------------------------------------------------------

/**
 * What an armed picker fills when what it takes off the ground is a height
 * rather than a colour: Flatten's level.
 *
 * It shares `state.dropper` with the two colour pickers, and that is the point
 * rather than a saving. The slot already means "a picker is armed and this is
 * what it fills", and everything built on that meaning - the cell cursor, the
 * brush rings standing down, Escape putting it down before it asks about
 * leaving, every reset that clears it when a canvas opens or a tool changes -
 * is about the arming and not about colour. A second flag beside it would have
 * to be taught each of those again, and the first one forgotten is a picker
 * left armed on a canvas that has gone.
 */
export const LEVEL_PICK = 'level';

/** True where Flatten's level can be picked off the ground: the tool live on a canvas, and built. */
function levelPickOffered(state) {
    return isSculptTool(buildModeTool(state)) && state?.sculptTool === FLATTEN_TOOL && sculptToolBuilt(FLATTEN_TOOL);
}

/** True where a picker can be armed: Free Paint, an extrusion at its surfaces, and Flatten's level. */
function dropperOffered(state) {
    return isPaintTool(buildModeTool(state))
        || (extrudeStage(state) === EXTRUDE_SURFACES && extrudeDraft(state))
        || levelPickOffered(state);
}

/** True while a picker is armed, so a click on the ground takes what is there rather than doing what the tool does. */
export function eyeDropperArmed(state) {
    return Boolean(state?.dropper) && dropperOffered(state) && !confirmOpen(state);
}

/** True while the armed picker is Flatten's, which takes a height rather than a colour. */
export function levelPickArmed(state) {
    return eyeDropperArmed(state) && state.dropper === LEVEL_PICK;
}

/**
 * A picker pressed: armed, or with it armed, put down again. Free Paint's
 * fills the brush; an extrusion's surfaces' fills the colour `name` -
 * `topColor` or `wallColor`, the row it was pressed on; Flatten's fills its
 * level. Refused anywhere else. Returns whether it is armed.
 */
export function toggleEyeDropper(state, name = null) {
    if (!dropperOffered(state) || confirmOpen(state)) return false;
    if (eyeDropperArmed(state)) {
        state.dropper = false;
        return false;
    }
    if (isPaintTool(buildModeTool(state))) state.dropper = true;
    else if (levelPickOffered(state)) state.dropper = LEVEL_PICK;
    else state.dropper = Object.values(EXTRUDE_SURFACES_DECLARED).includes(name) ? name : 'topColor';
    return true;
}

/** Puts the picker down without taking anything. Returns true when it was armed. */
export function dropEyeDropper(state) {
    const armed = eyeDropperArmed(state);
    if (state) state.dropper = false;
    return armed;
}

/**
 * The eye dropper's click: `rgb`, the colour of the ground under it, made the
 * brush's colour - and the batch in hand's, as a colour chosen any other way
 * is - or the extrusion's surface's, and the dropper put down. Refused while
 * it is not armed and for anything that is not a colour. Returns true when
 * the colour was taken.
 *
 * Refused as well while the armed picker is Flatten's, which fills a height:
 * the slot holds a name there as a surface's does, and writing a colour into it
 * would put three numbers where a level belongs.
 */
export function takeEyeDropperColor(state, rgb) {
    if (!eyeDropperArmed(state) || levelPickArmed(state)) return false;
    if (!Array.isArray(rgb) || rgb.length !== 3 || !rgb.every(Number.isFinite)) return false;
    const fills = state.dropper;
    const color = rgb.map(channel => Math.min(Math.max(channel, 0), 1));
    state.dropper = false;
    if (typeof fills === 'string') reviseDraft(state, { config: { [fills]: color } });
    else setStrokeValues(state, { color });
    return true;
}

/**
 * Flatten's picker's click: `height`, the ground's own height under it, made
 * the level Flatten flattens to - held to the row's bounds and to the whole
 * unit it steps in, as a figure typed into the row is - and the picker put
 * down. Refused while Flatten's picker is not the armed one, and for anything
 * that is not a number.
 *
 * It writes the row that says where the level comes from as well, so a height
 * picked is a height used: the figure's row is drawn dead while `levelFrom`
 * reads `stroke`, and a pick that filled it and left it dead would read as a
 * picker that took nothing. Returns true when the height was taken.
 */
export function takeLevelPick(state, height) {
    if (!levelPickArmed(state)) return false;
    const range = sculptRanges(FLATTEN_TOOL).level;
    const given = Number(height);
    if (range == null || !Number.isFinite(given)) return false;

    const level = Math.round(Math.min(Math.max(given, range.low), range.high));
    state.dropper = false;
    setSculptValues(state, { levelFrom: 'figure', level });
    return true;
}

/**
 * Picks a committed placement up again to change it.
 *
 * The draft is a copy and the original stays in the committed list, which is
 * what makes cancelling an edit put the original back rather than delete it:
 * there was never a moment it was out of the list. `replaces` records which
 * one the draft stands on, so accepting swaps it rather than adding a second.
 */
export function pickUpPlacement(state, index) {
    if (!buildModeDrawing(state) || confirmOpen(state) || draftPending(state)) return false;
    if (!Number.isInteger(index) || index < 0 || index >= state.placements.length) return false;
    if (!placementSelectable(state, index)) return false;

    state.draft = { placement: own(state.placements[index]), replaces: index, tool: null };
    return true;
}

/**
 * Changes the edit in hand: the values the panel steps go into its `config`,
 * merged over what is there, and a new `footprint` replaces the old one. The
 * draft survives the change - it is the same edit, standing on the same
 * placement - which is what lets a value be stepped and stepped again before
 * anything is committed.
 */
export function reviseDraft(state, { config, footprint } = {}) {
    if (!draftPending(state)) return false;

    const placement = state.draft.placement;
    if (config != null) placement.config = { ...placement.config, ...own(config) };
    if (footprint !== undefined) placement.footprint = footprint == null ? undefined : own(footprint);
    // A sculpt stroke's radius and falloff are the shape of its region rather
    // than figures beside it, and so are a region's band and profile - and a
    // pit's depth and slope, which are what its band comes to. So a row
    // stepped on either has to draw the region again - see `reshapeSculpt`.
    // Done here, where every revision passes,
    // rather than only where the panel writes: a pick, a duplicate and a
    // handle all reach a draft through this call.
    if (config != null && footprint === undefined && isSculpt(placement)) {
        const shaped = reshapeSculpt(placement.footprint, sculptConfig(placement));
        if (shaped != null) placement.footprint = shaped;
    }
    if (placement.footprint === undefined) delete placement.footprint;
    return true;
}

/**
 * Commits the edit in hand, always. A draft on bare ground is added to the
 * committed list; one standing on a committed placement takes that
 * placement's place, so a changed mountain is one mountain and not two.
 *
 * This is where a step goes onto the history, and it is the only place a
 * placement's own edits ever do: every tool's drawing and every drag of a
 * handle writes the draft, and the draft becomes the world here. So one drag
 * is one step, however many pointer moves it was made of.
 *
 * **An accept that changes nothing is no step**, the way a cancelled draft is
 * none: a pick looked at and accepted puts back the placement exactly as it
 * was committed, and `editPending` - the one reading the whole session makes
 * of whether there is work in hand - is what tells the two apart. A step for
 * it would be an `UNDO` lit with nothing to show for being pressed. The run is
 * ended either way, since an accept is never part of one.
 *
 * Returns the placement committed, or null when nothing was pending.
 */
export function acceptDraft(state) {
    if (!draftPending(state)) return null;

    if (editPending(state)) markBuildEdit(state);
    else endBuildEditRun(state);
    rememberToolValues(state);
    // Anything committed this way ends the run auto accept was keeping, so
    // nothing kept after it is joined to what came before it.
    state.kept = null;

    const { placement, replaces } = state.draft;
    if (replaces != null && replaces >= 0 && replaces < state.placements.length) {
        state.placements[replaces] = placement;
    } else {
        state.placements.push(placement);
    }

    state.draft = null;
    return own(placement);
}

/**
 * Drops the edit in hand, always. Nothing committed is touched: a draft on bare
 * ground is gone, and one standing on a committed placement leaves that
 * placement exactly as it was committed, because it never left the list.
 *
 * Returns true when there was something to drop.
 */
export function cancelDraft(state) {
    if (!draftPending(state)) return false;
    rememberToolValues(state);
    state.draft = null;
    return true;
}

/**
 * The placements the canvas is drawn from right now: everything committed,
 * with the edit in hand shown where it stands - in place of the placement it
 * replaces, or after the rest when it is new - so what is on screen is what an
 * accept would keep.
 */
export function builtPlacements(state) {
    const shown = committedPlacements(state);
    // An extrusion still being drawn is not ground yet: its region is shown
    // over the canvas, and nothing is levelled or raised until it is lifted.
    if (!draftPending(state) || state.draft.stage === EXTRUDE_DRAWING) return shown;

    const { placement, replaces } = state.draft;
    if (replaces != null && replaces >= 0 && replaces < shown.length) shown[replaces] = own(placement);
    else shown.push(own(placement));
    return shown;
}

/**
 * The environment's own elements as the session holds them, copied: the rows
 * Select's panel steps, which the way out hands back to be kept.
 */
export function worldRows(state) {
    return (state?.world ?? []).map(own);
}

/**
 * The environment's own elements as placements - a type and a configuration
 * each - which is what the canvas is drawn from beneath what is built.
 */
export function worldPlacements(state) {
    return (state?.world ?? []).map(row => ({ type: row.type, config: own(row.config ?? {}) }));
}

// --- Undo and redo -------------------------------------------------------------

/**
 * The run every write of the world's own flight belongs to - the start point
 * placed, turned or typed - so a knob dragged round and then nudged on the
 * dock's rows is one step rather than one per pointer move. See
 * `js/build-history.js`.
 */
export const START_RUN = 'start';

/**
 * The world as a step of the history holds it: the committed placements, the
 * environment's own rows, the start point and the plane, each copied.
 *
 * It is `sessionWorld` without the environment - a step never changes which
 * canvas is being built on - and with `start` and `plane` always present, as
 * null for none, because a step has to be able to put *back* the absence of a
 * start point and a field left out would read as "leave it alone".
 */
export function worldSnapshot(state) {
    if (!buildModeDrawing(state)) return null;
    return {
        placements: committedPlacements(state),
        world: worldRows(state),
        start: state.start ? { ...state.start, at: [...state.start.at] } : null,
        plane: state.plane ?? null,
        conditions: cleanWorldConditions(state.conditions)
    };
}

/**
 * Remembers the world as it stands, as the step `Ctrl+Z` goes back to. Called
 * *before* the change it is a step for, by whatever is about to make it.
 *
 * `run` names a sequence of writes that is one step - see `START_RUN`. Called
 * with none, every call is its own step and the run under way is ended.
 *
 * Refused off a canvas, and returns true when a step was pushed.
 */
export function markBuildEdit(state, run = null) {
    if (!buildModeDrawing(state)) return false;
    return pushHistory(state.history ??= createHistory(), worldSnapshot(state), run);
}

/** Ends the run under way, so the next write of that kind opens a step of its own. */
export function endBuildEditRun(state) {
    endHistoryRun(state?.history);
    return state;
}

/** Everything forgotten - what an asset removed from the canvas leaves behind. */
export function clearBuildHistory(state) {
    clearHistory(state?.history);
    return state;
}

/** How deep the history is either way: `{ past, future }`, which the dock's two answers read. */
export function buildHistoryDepth(state) {
    return historyDepth(state?.history);
}

/**
 * True while there is a step to go back to, or to come forward to, and the
 * session is in a state to take one.
 *
 * An edit in hand is what refuses it: the draft is not the world, so going
 * back under one would drop work the pilot has not settled either way. A pick
 * nothing has been done to is not an edit - that one is let go of, the way a
 * click on bare ground lets go of it.
 */
export function canUndoBuild(state) {
    return historyReady(state) && canUndo(state.history);
}

export function canRedoBuild(state) {
    return historyReady(state) && canRedo(state.history);
}

function historyReady(state) {
    return buildModeDrawing(state) && !confirmOpen(state) && !editPending(state);
}

/**
 * One step back: the world as it stands goes onto the forward stack and the
 * step before it is put back. Returns true when it moved.
 *
 * The pick is let go of, because the placement it stood on may not be there
 * any more - and the selection is not, because a lasso's region is the
 * session's rather than the world's and nothing a step holds describes it.
 */
export function undoBuild(state) {
    if (!canUndoBuild(state)) return false;
    return applySnapshot(state, stepBack(state.history, worldSnapshot(state)));
}

/** One step forward, the mirror of `undoBuild`. */
export function redoBuild(state) {
    if (!canRedoBuild(state)) return false;
    return applySnapshot(state, stepForward(state.history, worldSnapshot(state)));
}

/**
 * A step put back as the session's world. `dropped` is left where it is - the
 * seed stream only ever counts on, so a placement undone and drawn again is
 * drawn from a stream of its own rather than from the one the undone
 * placement had.
 */
function applySnapshot(state, snapshot) {
    if (snapshot == null) return false;

    state.placements = snapshot.placements.map(own);
    state.world = snapshot.world.map(own);
    state.start = snapshot.start ? { ...snapshot.start, at: [...snapshot.start.at] } : null;
    state.plane = snapshot.plane ?? null;
    state.conditions = cleanWorldConditions(snapshot.conditions);
    state.draft = null;
    // A step back or forward is a different list of placements, so the indices
    // a selection held may now be other placements or none. Nothing is lost by
    // letting it go - a selection is never part of the world a step holds - and
    // a selection that quietly came to hold its neighbours would be.
    state.selected = [];
    state.kept = null;
    return true;
}

// --- Snapping ------------------------------------------------------------------

/** The two things that can be snapped, as the dock's bar switches them. */
export const SNAP_GRID  = 'grid';
export const SNAP_ANGLE = 'angle';
export const SNAP_KINDS = Object.freeze([SNAP_GRID, SNAP_ANGLE]);

/** Which of the two are on: `{ grid, angle }`, both off off a canvas. */
export function buildSnap(state) {
    if (!buildModeDrawing(state)) return { grid: false, angle: false };
    return { grid: state.snap?.grid === true, angle: state.snap?.angle === true };
}

/** Turns one of the two over. Refused off a canvas and for anything that is not one of them. */
export function toggleBuildSnap(state, kind) {
    if (!buildModeDrawing(state) || !SNAP_KINDS.includes(kind)) return false;
    state.snap = { ...buildSnap(state), [kind]: !buildSnap(state)[kind] };
    return true;
}

/**
 * What a drag of a handle snaps to, as `js/gumball.js` reads it: `{ grid,
 * angle }` in world units and in degrees, each 0 for a switch that is off.
 *
 * `sizes` is the builder's own settings - `builderSnapSizes` - handed in,
 * because the session holds the switch and never the size: a preference is the
 * editor's and no placement carries one.
 */
export function buildSnapSteps(state, sizes = {}) {
    const on = buildSnap(state);
    const grid = Number(sizes.grid);
    const angle = Number(sizes.angle);
    return {
        grid: on.grid && Number.isFinite(grid) && grid > 0 ? grid : 0,
        angle: on.angle && Number.isFinite(angle) && angle > 0 ? angle : 0
    };
}

// --- The outliner's three fields -----------------------------------------------

/**
 * Writes one of a placement's outliner fields - its name, whether it is
 * hidden, whether it is locked - on the committed placement at `index`.
 *
 * A step goes onto the history for it, so a rename or a lock is taken back the
 * way a placement is: the item asked for exactly that, and the three are the
 * only edits of the world that are not made through a draft.
 *
 * **Written on the draft as well when that placement is the one picked**,
 * because the draft is a copy taken when it was picked and accepting it would
 * otherwise write the copy back over the field just set. Turning *on* either
 * box lets go of the pick instead: a placement that has just been hidden from
 * the canvas, or locked against Select, is not one to leave a gumball standing
 * on.
 *
 * Refused off a canvas, under a question, with an edit in hand, and for an
 * index the committed list does not hold. Returns true when something changed.
 */
export function writePlacementField(state, index, field, value, run = null) {
    if (!buildModeDrawing(state) || confirmOpen(state) || editPending(state)) return false;
    if (!Number.isInteger(index) || index < 0 || index >= state.placements.length) return false;

    const written = withPlacementField(state.placements[index], field, value);
    if (JSON.stringify(written) === JSON.stringify(state.placements[index])) return false;

    markBuildEdit(state, run);
    state.placements[index] = written;
    if (pickedIndex(state) !== index) return true;

    if (placementHidden(written) || placementLocked(written)) state.draft = null;
    else state.draft.placement = own(written);
    return true;
}

/** Renames the committed placement at `index`, or takes its name away for an empty one. */
export function renamePlacement(state, index, name) {
    return writePlacementField(state, index, 'name', name);
}

/**
 * Hides the committed placement at `index` from the canvas, or shows it again
 * - and every other placement selected with it, since the outliner acts on the
 * whole selection.
 */
export function hidePlacement(state, index, hidden = true) {
    return writeSelectedField(state, index, 'hidden', hidden === true);
}

/**
 * Locks the committed placement at `index` against Select and Erase, or
 * unlocks it - and every other placement selected with it.
 */
export function lockPlacement(state, index, locked = true) {
    return writeSelectedField(state, index, 'locked', locked === true);
}

/**
 * Writes one of the outliner's two boxes on a placement, and on every other
 * placement selected with it.
 *
 * **A row outside the selection is written on its own.** The box belongs to the
 * row it was pressed on, so pressing one on a placement nothing selected with
 * is the one placement changing; pressing one on a row that is part of the
 * selection is the selection changing, which is what makes hiding six houses
 * one press rather than six.
 *
 * The name is not written this way, which `renamePlacement` is the whole of:
 * a name is typed into one field and six placements cannot share one. The two
 * boxes are the same answer applied to each, and a name is not.
 *
 * It is one step of the history however many placements it reached, because it
 * was one press, so every write after the first joins the first's run.
 */
function writeSelectedField(state, index, field, value) {
    const selected = selectedIndices(state);
    if (!selected.includes(index)) return writePlacementField(state, index, field, value);

    const run = `outliner:${field}:${index}`;
    let written = false;
    for (const each of selected) {
        if (writePlacementField(state, each, field, value, run)) written = true;
    }
    endBuildEditRun(state);
    return written;
}

/**
 * The committed placements a row of the outliner may still select: one that is
 * neither hidden nor locked, since a row that picked up something invisible or
 * locked would be the one way round both.
 */
export function placementSelectable(state, index) {
    const placement = state?.placements?.[index];
    if (placement == null) return false;
    return !placementHidden(placement) && !placementLocked(placement);
}

/** True for something shaped like a placement: a type, and a config if it has one. */
function isPlacement(placement) {
    return placement != null
        && typeof placement === 'object'
        && typeof placement.type === 'string'
        && placement.type !== ''
        && (placement.config == null || typeof placement.config === 'object');
}

export function buildModeShowing(state) {
    return state?.screen != null;
}

/** Which menu the way out returns to, and null while nothing is open. */
export function buildModeFrom(state) {
    return buildModeShowing(state) ? state.from : null;
}

/** True while the picker is the screen, which is the one modal screen the builder has. */
export function buildModePicking(state) {
    return state?.screen === BUILD_PICKER;
}

/** True once a canvas is being built, which is the builder over the world itself. */
export function buildModeDrawing(state) {
    return state?.screen === BUILD_CANVAS;
}

/** The canvas being built, and null while the picker has not said which. */
export function buildModeEnvironment(state) {
    return buildModeDrawing(state) ? state.environment : null;
}

/**
 * Opens the canvas on a chosen environment, which is what the picker's `START`
 * does.
 *
 * `kept` is what an earlier session built on this environment and kept, which
 * the canvas opens with already committed - so a session that saves keeps
 * what the one before it saved as well as its own, rather than a canvas that
 * did not show the earlier work quietly replacing it. Anything in it that is
 * not a placement is left out.
 *
 * `world` is the environment's own elements as the rows the element editor
 * holds - its preset, or the preset as it was changed and kept - which the
 * canvas is drawn from beneath what is built, and Select's panel changes.
 *
 * `flight` is the world's own flight kept with it - `{ start, plane }`, either
 * missing for none - which the canvas opens with set.
 *
 * Refused for a session that is not open, so a canvas can never be begun from
 * under a screen that is not the picker.
 */
export function beginCanvas(state, environmentId, kept = [], world = [], flight = null) {
    if (!buildModePicking(state)) return false;
    if (typeof environmentId !== 'string' || environmentId === '') return false;

    openCanvas(state, environmentId, kept, world, flight);
    return true;
}

/** Everything a canvas opens with, whether from the picker or over another from a file. */
function openCanvas(state, environmentId, kept, world, flight = null) {
    state.screen = BUILD_CANVAS;
    state.environment = environmentId;
    // Select is the navigation state, so a canvas opens on looking at it.
    state.tool = SELECT_TOOL;
    state.placements = (Array.isArray(kept) ? kept : []).filter(isPlacement).map(own);
    state.world = (Array.isArray(world) ? world : []).filter(isPlacement).map(own);
    state.draft = null;
    state.confirm = null;
    // A canvas's panels start from the elements' defaults, and its seeds
    // count on from what it opened with, so a kept placement and a new one
    // do not start from the same stream.
    state.toolValues = {};
    state.dropped = state.placements.length;
    // A canvas opens with nothing selected and the lasso on its first tool.
    state.selected = [];
    state.clipboard = [];
    state.selection = null;
    state.selectionTool = null;
    state.lassoTool = DEFAULT_LASSO_TOOL;
    state.lassoValues = {};
    state.runwayTemplate = null;
    state.cityPrefab = null;
    state.citySection = PREFAB_CATEGORIES[0].id;
    state.dropper = false;
    state.popup = null;
    // The shipped worlds themselves are the page's and outlive a canvas; which
    // of them was chosen on the panel does not.
    state.starterChosen = null;
    state.extrudeTool = DEFAULT_EXTRUDE_TOOL;
    state.extrudeValues = {};
    state.sculptTool = DEFAULT_SCULPT_TOOL;
    state.sculptFlyout = false;
    state.sculptValues = {};
    state.sculptSection = SCULPT_GROUPS[0].id;
    state.camera = null;
    state.settingsOver = null;
    state.selectHold = null;
    state.kept = null;
    // A canvas opens with nothing behind it to go back to, which is as true of
    // one a file was loaded over as of one begun from the picker: the world a
    // load replaced is not a step of the world it brought.
    clearHistory(state.history ??= createHistory());
    state.snap = { grid: false, angle: false };
    state.start = cleanStartPoint(flight?.start);
    state.plane = isPlaneId(flight?.plane) || refAsset(flight?.plane) ? flight.plane : null;
    state.conditions = cleanWorldConditions(flight?.conditions);
    // The environment's own rows and flight as the canvas opened with them,
    // so a change made to them since is something a file loaded over it would
    // replace.
    state.openedWorld = openedKey(state);
    // The name a save writes the world under, and what the last save or load
    // came to - see `saveName` and `fileStatus`.
    state.saveName = '';
    state.fileStatus = null;
}

/**
 * The tool a canvas is being worked with this instant: Select while the hold
 * that reaches it is down, and `state.tool` the rest of the time.
 *
 * Every question about which tool is live is asked here rather than off
 * `state.tool`, because the hold is a second place the answer can come from.
 * A reader left on `state.tool` is a reader that goes on answering with the
 * interrupted tool while Select is live - which is not a hold that half works
 * but a canvas where the panel says Select and a click drops a mountain.
 */
export function liveTool(state) {
    return selectHeld(state) ? SELECT_TOOL : (state?.tool ?? null);
}

/** The tool the canvas is being worked with, and null while there is no canvas. */
export function buildModeTool(state) {
    return buildModeDrawing(state) ? liveTool(state) : null;
}

/**
 * Makes a tool the live one.
 *
 * Refused off a canvas, with a confirm open, for a tool that is not built, and
 * for the accept tool, which is a way out rather than a mode. Choosing the tool
 * already live is not a change and is answered as one.
 *
 * The one press that reads as choosing the live tool and is not is a press on
 * the tile of the tool a hold interrupted: Select is live, that tile is unlit,
 * and `state.tool` is still on it. That press means the hold let go of - a tool
 * chosen outright is the last word on which one is live - and means nothing
 * else, so it is answered here rather than through the body below: the draft
 * the hold was keeping is kept, and no question is asked about leaving a tool
 * that is not being left.
 *
 * With an edit pending it asks first. Changing tools decides what happens to
 * the work on the one being left - kept, or dropped - and that is the pilot's
 * to answer, so `ACCEPT EDITS` opens with the tool chosen held as what goes
 * ahead once it is answered, and the tool does not change yet: the panel stays
 * the one the edit is on until the answer changes both. A live selection is
 * not an edit, so leaving the lasso with one drawn will ask nothing - and nor
 * is a placement picked and left as it was, which is let go as the tool
 * changes.
 *
 * With auto accept on for changing tool, the edit is kept without the
 * question - as if `ACCEPT EDITS` had been answered `YES` - and the tool
 * changes. No tool is chosen while the live one is suspended, by a held pan
 * or by the builder's settings over the canvas.
 *
 * Returns true when the live tool changed, and false when it did not - which,
 * with an edit pending, is because `ACCEPT EDITS` is now asking.
 */
export function chooseBuildTool(state, id) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !isChoosableTool(id)) return false;
    if (toolSuspended(state)) return false;
    if (state.tool === id) {
        if (!selectHeld(state)) return false;
        state.selectHold = null;
        return true;
    }

    if (editPending(state)) {
        if (!autoAccepts(state, 'tool')) {
            state.confirm = { ask: ACCEPT_EDITS, then: { tool: id } };
            return false;
        }
        autoKeep(state);
    }

    state.draft = null;
    // A selection of several is Select's own - it is what its gumball moves
    // and what its panel draws the shared rows of - so leaving Select lets go
    // of it, the way leaving it lets go of a pick. The lasso's region is the
    // other selection and outlives every tool, because every tool that minds
    // it works inside it; this one is worked *on*, which is the difference.
    if (id !== SELECT_TOOL) state.selected = [];
    state.tool = id;
    // A tool chosen outright is the last word on which one is live, so a hold
    // standing over it is let go of rather than left to put the old tool back
    // on a release the pilot has already overruled.
    state.selectHold = null;
    state.dropper = false;
    state.popup = null;
    return true;
}

// --- The camera from inside a tool -------------------------------------------------

/**
 * The camera taken from inside a tool: a pan held with the tool live, the
 * pointer driving the view rather than the tool until it is let go.
 *
 * It is an override rather than a tool, and not a change of one, because a
 * change of tool settles the draft - commits it, or asks whether to - and
 * moving the view in the middle of drawing a shape must do neither. So the
 * tool is suspended rather than changed: the draft, a shape half drawn, the
 * selection and the values are left as they are, nothing asks, and the tool
 * it was is the one it goes back to. Select's camera is its own, so nothing
 * overrides it.
 *
 * Refused off a canvas, with a question open, with Select live, and while
 * already held. Returns true when it is held.
 */
export function holdCamera(state) {
    const tool = buildModeTool(state);
    if (tool == null || tool === SELECT_TOOL || confirmOpen(state) || toolSuspended(state)) return false;
    state.camera = { overriding: true, resumes: tool };
    return true;
}

/** True while a pan held from inside a tool is driving the camera. */
export function cameraHeld(state) {
    return state?.camera?.overriding === true && buildModeDrawing(state);
}

/**
 * The pan let go of: the tool it suspended is live again, as it was. Returns
 * that tool, or null when nothing was held.
 */
export function releaseCamera(state) {
    if (!cameraHeld(state)) {
        if (state) state.camera = null;
        return null;
    }
    const { resumes } = state.camera;
    state.camera = null;
    return resumes;
}

/**
 * The builder's settings opened over the canvas. They are modal, and they
 * suspend the live tool the way a held pan does: nothing is committed or
 * cancelled, the draft is still the draft when they close, and the tool is
 * the tool it was - opening a screen must never be what accepts a half-drawn
 * stroke. A setting changed there applies from the next event on, so auto
 * accept turned on keeps nothing already in hand.
 *
 * Refused off a canvas, with a question open, and while the tool is already
 * suspended. The popup is shut. Returns true when the tool is suspended.
 */
export function suspendForSettings(state) {
    const tool = buildModeTool(state);
    if (tool == null || confirmOpen(state) || toolSuspended(state)) return false;
    state.settingsOver = { resumes: tool };
    state.popup = null;
    return true;
}

/** True while the builder's settings are open over the canvas. */
export function settingsOver(state) {
    return state?.settingsOver != null && buildModeDrawing(state);
}

/**
 * The builder's settings closed over the canvas: the tool they suspended is
 * live again, as it was. Returns that tool, or null when none was suspended.
 */
export function resumeFromSettings(state) {
    if (!settingsOver(state)) {
        if (state) state.settingsOver = null;
        return null;
    }
    const { resumes } = state.settingsOver;
    state.settingsOver = null;
    return resumes;
}

/** True while the live tool is suspended - by a held pan, or by the builder's settings over the canvas. */
export function toolSuspended(state) {
    return cameraHeld(state) || settingsOver(state);
}

// --- Select, reached by a held key ----------------------------------------------------

/**
 * The keys Select can be held on: a modifier, since the hold has to be
 * readable with a press of the mouse and nothing else.
 *
 * Each is `{ value, label, codes }` - what the builder's settings store, what
 * a pilot reads on the row and on the control list, and the two codes a
 * keyboard sends for it. The codes are a pair because a keyboard has two of
 * each modifier and either is the same hold.
 *
 * `Control` is where it starts, and it is the one of the three that costs
 * nothing: a canvas reads `Ctrl` only in combinations - the history's two and
 * the clipboard's two - and a combination is a second key going down, which
 * ends the hold by the rule below. `Alt` and `Shift` are offered because a
 * pilot may prefer them, and the row says what choosing one costs: both are
 * read with a press on a canvas - `Shift` adds to the selection and draws a
 * marquee, `Alt` cuts a shape and leaves a copy behind - so a tool held out
 * of reach by one of them is a tool whose own modified drag cannot be made
 * while it is held.
 */
export const SELECT_HOLD_MODIFIERS = Object.freeze([
    Object.freeze({ value: 'Control', label: 'CTRL',  codes: Object.freeze(['ControlLeft', 'ControlRight']) }),
    Object.freeze({ value: 'Alt',     label: 'ALT',   codes: Object.freeze(['AltLeft', 'AltRight']) }),
    Object.freeze({ value: 'Shift',   label: 'SHIFT', codes: Object.freeze(['ShiftLeft', 'ShiftRight']) })
]);

/** The modifier Select is held on until a pilot moves it. */
export const DEFAULT_SELECT_HOLD = SELECT_HOLD_MODIFIERS[0].value;

/** One of the three by what the settings store, or null for anything else. */
export function selectHoldModifier(value = DEFAULT_SELECT_HOLD) {
    return SELECT_HOLD_MODIFIERS.find(entry => entry.value === value) ?? null;
}

/** True for either of the two codes the chosen modifier is sent as. */
export function isSelectHoldKey(code, value = DEFAULT_SELECT_HOLD) {
    return selectHoldModifier(value)?.codes.includes(code) === true;
}

/**
 * Select reached without leaving the live tool: a key held on a canvas makes
 * it live, and the release puts the tool that was live back.
 *
 * It is the same shape as a held pan - a field beside the tool rather than a
 * change of one - and for the same reason. A change of tool settles the draft:
 * it commits it, or opens `ACCEPT EDITS` to ask. So picking a placement in the
 * middle of a stroke by changing tool would cost the stroke, or a question
 * about it, and then cost a second change coming back - which is the two
 * presses each way this exists to save. Held instead, nothing is committed,
 * nothing is asked, the draft is still the draft and the tool is the tool it
 * was.
 *
 * It differs from a held pan in one way that matters: a pan *suspends* the
 * tool, so nothing is live and no press draws, while this makes another tool
 * live in its place. Select is the safe one to make live that way - it looks
 * and picks, and lays nothing on the ground - which is why it is the only tool
 * a hold reaches.
 *
 * **Refused with Sculpt live**, and that is the one tool it stands down for.
 * The hold ships on `Ctrl`, and `Ctrl` with a sculpt brush is the brush's own
 * modifier: held, it works the live tool the other way - Raise and lower
 * lowers. A modifier that means two things is the defect `js/reserved-keys.js`
 * exists to prevent, and the brush's meaning is the more specific of the two:
 * it is about the tool the canvas is being worked with, while the hold is a way
 * of reaching a different tool, which `Q` and the tile both still do. A pilot
 * who wants the hold with Sculpt moves it onto another key on the builder's
 * settings, where the brush's `Ctrl` is not.
 *
 * Refused off a canvas, with a question open, with Select already live, with
 * Sculpt live, while the tool is suspended, and while already held. Returns
 * true when it is held.
 */
export function holdSelect(state) {
    const tool = buildModeTool(state);
    if (tool == null || tool === SELECT_TOOL || isSculptTool(tool)) return false;
    if (confirmOpen(state) || toolSuspended(state)) return false;
    state.selectHold = { resumes: tool };
    return true;
}

/** True while the key that reaches Select is held on a canvas. */
export function selectHeld(state) {
    return state?.selectHold != null && buildModeDrawing(state);
}

/**
 * The hold let go of: the tool it interrupted is live again, as it was.
 * Returns that tool, or null when nothing was held.
 */
export function releaseSelect(state) {
    if (!selectHeld(state)) {
        if (state) state.selectHold = null;
        return null;
    }
    const { resumes } = state.selectHold;
    state.selectHold = null;
    return resumes;
}

// --- Auto accept ---------------------------------------------------------------------

/**
 * The moments a pending draft can be kept without being asked about: the next
 * press that draws, the way out, and another tool. `all` turns every one on.
 */
export const AUTO_ACCEPT_MOMENTS = Object.freeze(['draw', 'exit', 'tool']);

/** Nothing kept without asking, which is where a session starts. */
function noAutoAccept() {
    return { all: false, draw: false, exit: false, tool: false };
}

/**
 * The moments auto accept covers, handed in from the builder's settings:
 * `{ all, draw, exit, tool }`, anything not plainly on being off. It changes
 * what the next event does and nothing in hand. Returns what it holds now.
 */
export function setAutoAccept(state, moments = {}) {
    const next = noAutoAccept();
    for (const key of Object.keys(next)) next[key] = moments?.[key] === true;
    state.autoAccept = next;
    return { ...next };
}

/** True when a pending draft is kept without being asked about at `moment`. */
export function autoAccepts(state, moment) {
    const set = state?.autoAccept;
    if (set == null || !AUTO_ACCEPT_MOMENTS.includes(moment)) return false;
    return set.all === true || set[moment] === true;
}

/**
 * A press that draws again while a draft is pending - a stroke begun, a
 * mountain dropped, a runway placed, a shape begun with an extrusion lifted:
 * with auto accept on for drawing, the draft is kept first, so what is drawn
 * now starts one of its own. Nothing is kept on a release, so a stroke just
 * drawn stays editable until the next press.
 *
 * Only by a tool that draws - Select picks and the lasso selects - whose draft
 * the one in hand is, a change of tool having settled any other. An extrusion
 * still being drawn is not kept - its
 * shapes are one region until `EXTRUDE` lifts it - nor one at its surfaces,
 * where a press chooses a surface. Nothing is kept with the eye dropper armed,
 * under a question, or with the tool suspended. Returns true when it kept the
 * draft.
 */
export function drawAgain(state) {
    const tool = buildModeTool(state);
    if (!autoAccepts(state, 'draw') || !draftPending(state) || confirmOpen(state) || toolSuspended(state)) return false;
    if (eyeDropperArmed(state)) return false;

    const draws = isStrokeTool(tool) || dropsAtClick(tool) || insertsTemplate(tool) || insertsCity(tool)
        || (isExtrudeTool(tool) && state.draft.stage === EXTRUDE_EXTRUDING);
    if (!draws) return false;

    autoKeep(state);
    return true;
}

/**
 * A draft auto accept keeps - at the next press that draws, the way out or
 * another tool - joined to the placement it kept just before when nothing
 * about it changed, and committed as a placement of its own otherwise.
 *
 * Accepting by hand, a batch of strokes is one placement; kept stroke by
 * stroke, it would be one placement a stroke, each a copy of the field on
 * every tile it is drawn on. So a stroke tool's draft is joined to the
 * placement auto accept kept last - the same element, the same configuration
 * once resolved and the same clip, with nothing committed between - its
 * footprint added to that one's as a union, which is the ground a batch
 * accepted by hand would have drawn while the configuration held still. A
 * placement starts only where the pilot changed something, which is where
 * Select needs to tell two apart. A stroke tool's alone: a mountain, a runway
 * or an extrusion is one thing where it stands, and an extrusion is levelled
 * to the mean of the ground it covers, which a union would change.
 *
 * Returns the placement the draft was kept as, or null with none in hand.
 */
function autoKeep(state) {
    const draft = state.draft;
    if (draft == null) return null;

    const last = state.placements.length - 1;
    if (state.kept === last && last >= 0 && joinsKept(draft, state.placements[last])) {
        rememberToolValues(state);
        const into = state.placements[last];
        into.footprint = addToPlaced(into.footprint, own(draft.placement.footprint));
        state.draft = null;
        return own(into);
    }

    // A pick changed and kept carries no tool, so it starts no run.
    const kept = acceptDraft(state);
    state.kept = isStrokeTool(draft.tool) ? state.placements.length - 1 : null;
    return kept;
}

/**
 * True when a draft can be joined to the placement auto accept kept: one of
 * the same element, configuration and clip. Only a stroke tool's batch is
 * ever kept as one to join, and an element is drawn by one tool, so a draft
 * of the same element is that tool's too - with a footprint, as a stroke
 * tool's always has.
 */
function joinsKept(draft, placement) {
    const made = draft.placement;
    return samePlacement({ ...made, footprint: null }, { ...placement, footprint: null })
        && JSON.stringify(made.clip ?? null) === JSON.stringify(placement.clip ?? null);
}

// --- The selection, and the lasso that draws it -----------------------------------

/** True while a region is selected. */
export function selectionLive(state) {
    return state?.selection != null;
}

/** The region selected, as a copy, or null. */
export function buildSelection(state) {
    return selectionLive(state) ? own(state.selection) : null;
}

/**
 * Makes a drawn region the selection, in place of any before it. Refused off a
 * canvas, with a confirm open, and for anything that is not a region - a
 * lasso that came to no region selects nothing rather than everything.
 *
 * A selection is not an edit: it asks nothing when it is drawn, replaced or
 * dropped, and leaving a canvas with one drawn keeps nothing of it.
 */
export function setSelection(state, footprint, { tool = null } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !isSelection(footprint)) return false;
    state.selection = own(footprint);
    state.selectionTool = lassoToolBuilt(tool) ? tool : null;
    return true;
}

/**
 * A finished shape drawn into the selection by the op its press latched -
 * added, drawn inside, or cut out - by `tool`, on a canvas `size` wide.
 *
 * With nothing selected a shape that adds is the selection, drawn by its tool,
 * and one that cuts out of nothing leaves nothing. Combined with a selection,
 * the result belongs to no one tool. A result that covers no ground - a shape
 * drawn inside a selection it does not touch, or cut out of the whole of it -
 * leaves nothing selected, since that is what it selects. A shape that came to
 * no region changes nothing.
 *
 * Returns true when the selection changed.
 */
export function drawIntoSelection(state, shape, op, { tool = null, size = 0 } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !isSelection(shape)) return false;

    const before = state.selection;
    const next = combineSelection(before, shape, op);
    if (next == null || !coversGround(next, size)) {
        if (before == null) return false;
        state.selection = null;
        state.selectionTool = null;
        return true;
    }
    return setSelection(state, next, { tool: before == null ? tool : null });
}

/**
 * Drops the selection, which is the only thing that does: it survives a tool
 * change, so a lasso drawn once is the region every tool after it works in.
 * Returns true when there was one to drop.
 */
export function deselect(state) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !selectionLive(state)) return false;
    state.selection = null;
    state.selectionTool = null;
    state.popup = null;
    return true;
}

// --- Extrude ----------------------------------------------------------------------------

/** The Extrude shape chosen, which the next shape is drawn with. */
export function buildExtrudeTool(state) {
    return extrudeTool(state?.extrudeTool) ? state.extrudeTool : DEFAULT_EXTRUDE_TOOL;
}

/** The chosen Extrude shape's own fields - a star's points, a polygon's sides - as they were left. */
export function extrudeValues(state) {
    const ranges = extrudeTool(buildExtrudeTool(state))?.ranges ?? {};
    const values = {};
    for (const [name, range] of Object.entries(ranges)) values[name] = state?.extrudeValues?.[name] ?? range.default;
    return values;
}

/** Keeps a value moved on the chosen shape's fields, for the next shape it draws. */
export function setExtrudeValues(state, values = {}) {
    const ranges = extrudeTool(buildExtrudeTool(state))?.ranges ?? {};
    const kept = { ...(state.extrudeValues ?? {}) };
    for (const name of Object.keys(ranges)) if (Number.isFinite(values?.[name])) kept[name] = values[name];
    state.extrudeValues = kept;
    return extrudeValues(state);
}

/** True for Extrude's own draft, the extrusion being made - not a committed one picked up again. */
function extrudeDraft(state) {
    return draftPending(state) && isExtrudeTool(state.draft.tool) && state.draft.replaces == null;
}

/**
 * The stage Extrude's draft is at, or `drawing` with Extrude live and nothing
 * in hand yet - see `js/extrude.js`. Null for any other tool.
 */
export function extrudeStage(state) {
    if (!buildModeDrawing(state) || !isExtrudeTool(liveTool(state))) return null;
    return extrudeDraft(state) ? state.draft.stage ?? EXTRUDE_DRAWING : EXTRUDE_DRAWING;
}

/** True while Extrude is drawing shapes - live, with nothing lifted yet - which is when the pointer draws shapes. */
export function extrudeDrawing(state) {
    return extrudeStage(state) === EXTRUDE_DRAWING && !confirmOpen(state);
}

/**
 * The region Extrude would lift: the draft's, while there is one, and with
 * none the selection, which is a shape Extrude can lift as it stands - so
 * `EXTRUDE` is ready on arrival with a lasso drawn. Null with neither.
 */
export function extrudeRegion(state) {
    if (extrudeDraft(state)) return own(state.draft.placement.footprint);
    if (isExtrudeTool(liveTool(state)) && selectionLive(state)) return own(state.selection);
    return null;
}

/** True when the region Extrude would lift covers some ground on a canvas `size` wide, which is when `EXTRUDE` can be pressed. */
export function extrudeReady(state, { size = 0 } = {}) {
    const region = extrudeRegion(state);
    return region != null && coversGround(region, size);
}

/**
 * Choosing one of Extrude's shapes. With an extrusion lifted in hand, it is
 * kept - committed, with nothing asked - and Extrude is back at drawing with
 * the shape chosen: picking a shape is how the stages are left, and the
 * question a tool change asks is for leaving a tool, not for changing shape
 * within one. While drawing, the shapes drawn stay, and the next is drawn
 * with the new one.
 *
 * Refused off a canvas, with a confirm open, with Extrude not live, and for a
 * shape Extrude does not offer. Returns true when the shape is now chosen.
 */
export function chooseExtrudeTool(state, id) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !isExtrudeTool(liveTool(state)) || extrudeTool(id) == null) return false;
    if (extrudeDraft(state) && state.draft.stage !== EXTRUDE_DRAWING) acceptDraft(state);
    state.extrudeTool = id;
    return true;
}

/**
 * A shape drawn with Extrude while it is drawing, joined to the region by
 * `op`, which the key held at its press said - see `lassoOp`: with nothing
 * selected, every shape is added, so several drawn before `EXTRUDE` lift as
 * one region, overlaps and all; with a selection live, the region starts as
 * the selection and a shape is drawn inside it, added to it with `shift` or
 * cut out of it with `alt`.
 *
 * The first shape begins the draft: an extrusion of the region, set down in a
 * frame of its own so the gumball can move, turn and stretch it, at the stage
 * of drawing. A shape that leaves the region covering no ground is refused.
 * Returns true when the region changed.
 */
export function drawExtrudeShape(state, shape, op = 'union', { size = 0 } = {}) {
    if (!extrudeDrawing(state) || !isFootprint(shape)) return false;
    const kind = op === 'subtract' || op === 'intersect' ? op : 'union';

    if (extrudeDraft(state)) {
        const placement = state.draft.placement;
        const next = addToPlaced(placement.footprint, shape, kind);
        if (!coversGround(next, size)) return false;
        placement.footprint = next;
        return true;
    }

    const region = combineSelection(selectionLive(state) ? own(state.selection) : null, shape, kind);
    if (region == null || !coversGround(region, size)) return false;
    return beginExtrusion(state, region);
}

/** An extrusion of `region` begun, at the stage of drawing, from where Extrude's panel was left. */
function beginExtrusion(state, region) {
    const tool = buildTool(liveTool(state));
    const values = { ...resolveConfig({ ranges: toolRanges(tool) }, {}), ...own(state.toolValues?.[tool.id] ?? {}) };
    delete values.level;
    const placement = toolPlacement(tool, values, placeFootprint(region));
    if (!startDraft(state, placement, tool.id)) return false;
    state.draft.stage = EXTRUDE_DRAWING;
    return true;
}

/**
 * Extrude's one button pressed: `EXTRUDE` lifts the region - the draft's, or
 * the selection as it stands - and puts the gumball on it; `EDIT EXTRUSION`
 * puts the gumball away for the surfaces, remembering their colours as they
 * are; `APPLY` comes back from them keeping what was changed. `EXTRUDE` is
 * refused while the region covers no ground.
 *
 * Returns the stage the draft is at now, or null when nothing moved on.
 */
export function pressExtrudeStage(state, { size = 0 } = {}) {
    const stage = extrudeStage(state);
    if (stage == null || confirmOpen(state)) return null;

    if (stage === EXTRUDE_DRAWING) {
        if (!extrudeReady(state, { size })) return null;
        if (!extrudeDraft(state) && !beginExtrusion(state, own(state.selection))) return null;
    }

    const draft = state.draft;
    draft.stage = EXTRUDE_STAGES[stage].next;
    if (draft.stage === EXTRUDE_SURFACES) {
        // What `BACK` puts back: the surfaces as they stood on the way in. An
        // extrusion holds every value from the moment it is begun, so its own
        // are all there is to read.
        const { topColor, wallColor, blend } = draft.placement.config;
        draft.surfacesFrom = { topColor, wallColor, blend };
    } else {
        delete draft.surfacesFrom;
        delete draft.surface;
        state.dropper = false;
    }
    return draft.stage;
}

/** The surface of the extrusion in hand a click has pointed the panel at - `top` or `wall` - or null for neither. */
export function extrudeSurface(state) {
    return extrudeStage(state) === EXTRUDE_SURFACES && extrudeDraft(state) ? state.draft.surface ?? null : null;
}

/**
 * A click on the extrusion at its surfaces: the panel pointed at the surface
 * clicked - `top` or `wall`, as `surfaceAt` reads the footprint there - or, off
 * the extrusion, at both again. It chooses which declared colour the panel
 * edits; nothing in the ground is selected. Refused at any other stage.
 * Returns true when the surface the panel is pointed at changed.
 */
export function chooseExtrudeSurface(state, surface) {
    if (extrudeStage(state) !== EXTRUDE_SURFACES || !extrudeDraft(state) || confirmOpen(state)) return false;
    const next = EXTRUDE_SURFACES_DECLARED[surface] ? surface : null;
    if ((state.draft.surface ?? null) === next) return false;
    state.draft.surface = next;
    state.dropper = false;
    return true;
}

/**
 * `BACK` from the surfaces: back at extruding, with the surfaces as they stood
 * on the way in - the colours changed since dropped, as a cancel drops them,
 * where `APPLY` keeps them. Returns true when it went back.
 */
export function backFromSurfaces(state) {
    if (extrudeStage(state) !== EXTRUDE_SURFACES || !extrudeDraft(state) || confirmOpen(state)) return false;
    const draft = state.draft;
    if (draft.surfacesFrom) draft.placement.config = { ...draft.placement.config, ...own(draft.surfacesFrom) };
    draft.stage = EXTRUDE_EXTRUDING;
    delete draft.surfacesFrom;
    delete draft.surface;
    state.dropper = false;
    return true;
}

// --- The popup a right click on the selection opens ------------------------------

/**
 * A right click on the selection: a small popup at the pointer carrying
 * `DESELECT`, the quick way to drop the selection with no travel to the panel.
 * It is the panel's answer in another place, and goes through `deselect` as
 * that does. `at` is the screen point it opens at; `inside` says the click
 * landed on the selected ground, and off it nothing opens.
 *
 * Refused off a canvas, with a confirm open, and with nothing selected.
 * Returns true when the popup is open.
 */
export function openDeselectPopup(state, at, inside = true) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !selectionLive(state) || inside !== true) return false;
    if (!Number.isFinite(at?.x) || !Number.isFinite(at?.y)) return false;
    state.popup = { x: at.x, y: at.y };
    return true;
}

/** Where the popup stands while it is open, as a copy, and null while it is shut. */
export function deselectPopup(state) {
    return buildModeDrawing(state) && !confirmOpen(state) && selectionLive(state) && state.popup != null
        ? { ...state.popup }
        : null;
}

/** Shuts the popup without dropping anything. Returns true when it was open. */
export function closeDeselectPopup(state) {
    const open = deselectPopup(state) != null;
    if (state) state.popup = null;
    return open;
}

/** The lasso tool chosen, which the next shape is drawn with. */
export function buildLassoTool(state) {
    return buildModeDrawing(state) ? state.lassoTool : null;
}

/** Chooses one of the lasso's tools. Refused for one that is not built. Returns true when it changed. */
export function chooseLassoTool(state, id) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !lassoToolBuilt(id) || state.lassoTool === id) return false;
    state.lassoTool = id;
    return true;
}

/** Where the chosen lasso tool's fields are, filled in from what it declares. */
export function lassoValues(state) {
    const ranges = lassoTool(state?.lassoTool)?.ranges ?? {};
    const values = {};
    for (const [name, range] of Object.entries(ranges)) values[name] = state.lassoValues?.[name] ?? range.default;
    return values;
}

/**
 * Keeps a value moved on the chosen lasso tool's panel, for the next shape it
 * draws - and, while the selection is one shape that tool drew, for that shape
 * too: a hexagon's sides set to seven reshape the hexagon already on the
 * ground rather than waiting for the next to be drawn.
 */
export function setLassoValues(state, values = {}) {
    const ranges = lassoTool(state?.lassoTool)?.ranges ?? {};
    const kept = { ...(state.lassoValues ?? {}) };
    for (const name of Object.keys(ranges)) if (Number.isFinite(values?.[name])) kept[name] = values[name];
    state.lassoValues = kept;

    if (state.selection != null && state.selectionTool === state.lassoTool) {
        const shaped = reshapeFootprint(state.selection, state.lassoTool, lassoValues(state));
        if (shaped != null && isSelection(shaped)) state.selection = shaped;
    }
    return lassoValues(state);
}

// --- The sculpt group -------------------------------------------------------------

/** Which of the sculpt group's tools is live, or null off a canvas. */
export function buildSculptTool(state) {
    return buildModeDrawing(state) ? state.sculptTool : null;
}

/**
 * Chooses one of the group's tools, from the flyout or from a card on the
 * dock, and shuts the flyout behind it. Refused for a tool that is not built.
 * Returns true when it changed.
 *
 * Any armed picker is put down with it, the way choosing a palette tool puts
 * one down. Only Flatten offers one, so leaving it armed would be invisible
 * from every other tool and armed again the moment Flatten was chosen back -
 * which is a click that picks a level where the pilot meant to draw a stroke.
 */
export function chooseSculptTool(state, id) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !sculptToolBuilt(id)) return false;
    const shut = closeSculptFlyout(state);
    if (state.sculptTool === id) return shut;
    state.sculptTool = id;
    state.dropper = false;
    return true;
}

/** Which of the dock's folding groups is open, or null off a canvas. */
export function buildSculptSection(state) {
    return buildModeDrawing(state) ? state.sculptSection : null;
}

/**
 * Opens one of the dock's groups, which shuts whichever was open: one at a
 * time, so a phone does not scroll past four grids to reach the one it wants.
 * Pressing the open one shuts it, leaving the cards away and the brush's rows
 * at the top of the panel. Returns true when it moved.
 */
export function openSculptSection(state, id) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;
    if (!SCULPT_GROUPS.some(group => group.id === id)) return false;
    state.sculptSection = state.sculptSection === id ? null : id;
    return true;
}

/** True while the group's flyout stands open beside the palette's tile. */
export function sculptFlyoutOpen(state) {
    return buildModeDrawing(state) && state.sculptFlyout === true && !confirmOpen(state);
}

/**
 * Opens the flyout beside the tile, or shuts it: the corner mark toggles it,
 * and a long press on the tile opens it. Returns true when it moved.
 */
export function toggleSculptFlyout(state, open = !sculptFlyoutOpen(state)) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;
    const want = open === true;
    if (state.sculptFlyout === want) return false;
    state.sculptFlyout = want;
    return true;
}

/** Shuts the flyout, wherever it was opened from. Returns true when it was open. */
export function closeSculptFlyout(state) {
    if (state?.sculptFlyout !== true) return false;
    state.sculptFlyout = false;
    return true;
}

/**
 * Where the live sculpt tool's rows are: the brush and the tool's own figures,
 * filled in from what each declares.
 *
 * Kept per tool, as every palette tool's panel is, so a radius set for Raise
 * and lower is the radius it has the next time it is reached - and a tool
 * chosen beside it starts from its own declaration rather than from the last
 * tool's figures.
 */
export function sculptValues(state, id = state?.sculptTool) {
    const ranges = sculptRanges(id);
    const held = state?.sculptValues?.[id] ?? {};
    const values = {};
    for (const [name, range] of Object.entries(ranges)) {
        values[name] = name in held ? held[name] : range.default;
    }
    return values;
}

/**
 * A sculpt tool's panel written: kept for the next stroke, and written onto
 * the stroke in hand as well, whose region is drawn again where the radius or
 * the falloff moved - see `reshapeSculpt`.
 *
 * The stroke in hand is the last one laid, and it is one stroke rather than a
 * batch, so a row stepped after a stroke changes that stroke and nothing
 * before it. Refused with a confirm open and for a live tool that is not
 * Sculpt. Returns true when the stroke in hand changed, which is when the
 * ground has to be drawn again.
 */
export function setSculptValues(state, values = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state) || !isSculptTool(liveTool(state))) return false;

    const id = state.sculptTool;
    const ranges = sculptRanges(id);
    const kept = { ...(state.sculptValues?.[id] ?? {}) };
    for (const name of Object.keys(ranges)) if (name in (values ?? {})) kept[name] = values[name];
    state.sculptValues = { ...(state.sculptValues ?? {}), [id]: kept };

    const draft = state.draft;
    if (!draftPending(state) || !isSculpt(draft.placement) || draft.placement.tool !== id || draft.replaces != null) return false;
    return reviseDraft(state, { config: sculptValues(state, id) });
}

/**
 * A sculpt stroke let go of: committed as a placement of its own, with the
 * stroke before it kept first.
 *
 * **One stroke, one placement.** The cover tool, Free Paint and Erase gather
 * their strokes into a batch, because the batch's region is the union of them
 * and laying grass twice lays grass. A sculpt brush moves the ground again on
 * a second pass, so a union would lose every pass after the first - the ground
 * would rise once however many times the brush went over it. So the stroke in
 * hand is committed before the new one begins, which leaves the newest stroke
 * in hand to be stepped on the panel or cancelled, and everything before it in
 * the world.
 *
 * `ctrl` at the press inverts the tool - Raise and lower lowers - and `shift`
 * smooths the ground instead, whichever tool is live, as engines' landscape
 * tools do. Both are read once, at the press, so a key let go of halfway
 * through does not change what the stroke was. `pointer` is what the press
 * reported - `{ type, pressure }` - and a pen's pressure scales the strength
 * the stroke is laid at.
 *
 * With a selection live the stroke is clipped to it, as every tool that minds
 * the lasso is, and a stroke that reaches none of the selected ground lays
 * nothing. Returns true when the stroke was laid.
 */
export function laySculptStroke(state, points = [], { size = 0, ctrl = false, shift = false, pointer = null } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;

    const tool = buildTool(liveTool(state));
    if (tool?.sculpt !== true) return false;

    const id = state.sculptTool;
    if (!sculptToolBuilt(id)) return false;

    const values = sculptValues(state, id);
    const stroke = sculptStroke(points, values);
    if (stroke == null) return false;

    const clip = mindsLasso(tool.id) ? state.selection : null;
    if (clip != null && !coversGround(combineFootprints('intersect', stroke, clip), size)) return false;

    // The stroke before this one is the world's now: it was left in hand so it
    // could still be stepped, and this press is the answer that it is finished
    // with.
    if (draftPending(state) && isSculpt(state.draft.placement) && state.draft.replaces == null) acceptDraft(state);
    else if (draftPending(state)) return false;

    const config = { ...values, ...(ctrl === true ? { invert: true } : {}), ...(shift === true ? { smooth: true } : {}) };
    config.strength = pressedStrength(values.strength, pointer ?? {});

    const placement = { type: SCULPT_TYPE, tool: id, config, footprint: placeFootprint(stroke) };
    if (clip != null) placement.clip = own(clip);
    return startDraft(state, placement, tool.id);
}

/**
 * A region let go of: the shape the drag spanned committed as a sculpt
 * placement of its own, with the one before it kept first.
 *
 * Sculpt's second gesture, and the shape of it is `laySculptStroke`'s: one
 * drag, one placement, the placement before it accepted by the press that
 * begins this one, so the newest is still in hand to be stepped or cancelled
 * and everything before it is the world. A region moves the ground again on a
 * second pass exactly as a brush does - two pits dug over each other are two
 * pits - so there is no batch here either.
 *
 * `ctrl` at the press inverts the tool, read once as it is for a stroke: Dig
 * raises a mound, Plateau sinks a basin, Hills hollows and Coastline makes a
 * lake. **`shift` is not the smoothing here.** On a drag that spans a box it
 * already means "keep it square", which is what it means for every shape the
 * builder draws, and a region tool has no path along which the smoothing is
 * the arithmetic `Shift` reaches - that is a brush's answer, which is why the
 * smoothing stays the brush's. `square` is what the drag made of it.
 *
 * With a selection live the region is clipped to it, as every tool that minds
 * the lasso is, and a region that reaches none of the selected ground lays
 * nothing. Returns true when the region was laid.
 */
export function laySculptRegion(state, points = [], { size = 0, ctrl = false, square = false, pointer = null } = {}) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return false;

    const tool = buildTool(liveTool(state));
    if (tool?.sculpt !== true) return false;

    const id = state.sculptTool;
    // Whether the tool works is this door's own question; whether it is drawn
    // by a region is `sculptRegion`'s, which answers null for a brush tool and
    // for a name that is no tool, so asking it here as well is a line nothing
    // reaches - which a mutation run proved by taking it out.
    //
    // Since 12.30.2026 every tool declared with the region gesture is built, so
    // this guard refuses nothing `sculptRegion` would not refuse two lines
    // further down. It stays as the door's own question rather than as a
    // reading nothing reaches: the next region tool declared arrives unbuilt,
    // and it is this line that keeps its drag from laying a placement no pass
    // answers for.
    if (!sculptToolBuilt(id)) return false;

    const values = sculptValues(state, id);
    const region = sculptRegion(id, points, values, { square });
    if (region == null) return false;

    const clip = mindsLasso(tool.id) ? state.selection : null;
    if (clip != null && !coversGround(combineFootprints('intersect', region, clip), size)) return false;

    if (draftPending(state) && isSculpt(state.draft.placement) && state.draft.replaces == null) acceptDraft(state);
    else if (draftPending(state)) return false;

    const config = { ...values, ...(ctrl === true ? { invert: true } : {}) };
    config.strength = pressedStrength(values.strength, pointer ?? {});

    const placement = { type: SCULPT_TYPE, tool: id, config, footprint: placeFootprint(region) };
    if (clip != null) placement.clip = own(clip);
    return startDraft(state, placement, tool.id);
}

/**
 * True when the brush could be stepped at all, which is what `[` and `]` are
 * read against - see `brushKeyStep`. The stepping itself is the panel's, so
 * the keys and the panel's own spinners move the brush by the same figure.
 */
export function sculptBrushLive(state) {
    return buildModeDrawing(state) && !confirmOpen(state) && isSculptTool(liveTool(state)) && sculptToolBuilt(state.sculptTool);
}

/**
 * The gesture the live sculpt tool is drawn with, or null off a canvas and for
 * any other tool - which is what a press on the canvas is routed by: a brush
 * gathers a stroke, and a region spans a shape.
 */
export function sculptGestureLive(state) {
    if (!buildModeDrawing(state) || confirmOpen(state)) return null;
    if (!isSculptTool(liveTool(state)) || !sculptToolBuilt(state.sculptTool)) return null;
    return sculptGesture(state.sculptTool);
}

/** The lasso tool the selection was drawn with, while it is one shape, or null. */
export function selectionTool(state) {
    return selectionLive(state) ? state.selectionTool : null;
}
