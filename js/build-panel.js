/**
 * The dock - what the panel down the right of a canvas shows.
 *
 * There is one panel, generated from declared ranges by
 * `js/properties-panel.js`, and this is the decision of what it is pointed at:
 * the edit in hand when there is one, with the accept and cancel that settle
 * it, and otherwise the live tool's own panel - Select's being the camera
 * written out, so a gesture is read back and a typed value is written. A tool
 * draws no panel of its own; it is pointed at.
 *
 * Select's panel is the camera and then what is being looked at, in sections
 * beneath it: the placement picked, with the accept and cancel that settle it,
 * or with nothing picked the environment's own elements - the rows the element
 * editor holds, changed across the whole world - each folded under its own
 * heading until it is opened. One editor with two scopes, so a committed batch
 * and the world it stands on are changed the same way.
 *
 * Pure module with no DOM or Three.js dependency, so what the dock shows for a
 * session can be unit tested in Node and the drawing of it is
 * `js/panel-view.js`'s job.
 */

import {
    buildModeDrawing, buildModeTool, draftPending, buildDraft, builtPlacements,
    buildSculptTool, buildSculptSection, sculptValues,
    pickedIndex, worldPlacements, selectionLive, buildLassoTool, lassoValues, strokeValues, buildRunwayTemplate,
    brushIsDefault, eyeDropperArmed, levelPickArmed, buildExtrudeTool, extrudeValues, extrudeStage, extrudeReady, extrudeSurface,
    saveName, fileStatus, buildStartPoint, buildPlane, buildCityPrefab, buildCitySection,
    assetLibrary, assetStep, chosenLibraryAsset, starterWorlds, chosenStarterWorld,
    canUndoBuild, canRedoBuild, buildSnap, placementSelectable, confirmOpen, editPending, selectHeld, liveTool,
    selectedIndices, manySelected, selectedPlacements, worldConditionValues, buildConditions,
    SNAP_GRID, SNAP_ANGLE
} from './build-mode.js';
import { starterWorldPicture } from './starter-worlds.js';
import { placementHidden, placementLocked, placementNamed, PLACEMENT_NAME_LIMIT } from './outliner.js';
import {
    EXTRUDE_HEADING, EXTRUDE_DRAWING, EXTRUDE_SURFACES, EXTRUDE_STAGE_ROWS, EXTRUDE_BACK, extrudeRows, extrudeTool,
    extrudeToolArt, extrudeToolName, extrudeStageAction, surfaceRows
} from './extrude.js';
import { isGroup, groupConfig, GROUP_RANGES, offeredTemplates, runwayTemplate } from './templates.js';
import { LASSO_HEADING, lassoRows, lassoTool, lassoToolArt, lassoToolName } from './lasso.js';
import {
    BUILD_TOOLS, SELECT_TOOL, toolForElement, derivedValues, buildTool, isCoverTool, isPaintTool, isEraseTool,
    isExtrudeTool, isSculptTool, isStrokeTool, toolRanges, COVER_BRUSH, PAINT_BRUSH, insertsTemplate, isPaletteBar,
    choosesPlane, placesStartPoint, toolModes, insertsCity
} from './build-tools.js';
import { PLANES, DEFAULT_PLANE_ID } from './planes.js';
import { isObject, objectConfig, OBJECT_RANGES } from './objects.js';
import { prefabById, prefabsIn, PREFAB_CATEGORIES } from './prefabs.js';
import { startRanges, startRowValues } from './start-point.js';
import { modeIs } from './mode-types.js';
import { defaultEnvironmentName, ENVIRONMENT_NAME_LIMIT } from './environment-file.js';
import { isErase, ERASE_RANGES } from './environment/erase.js';
import {
    SCULPT_BRUSH, FLATTEN_TOOL, isSculpt, sculptTool, sculptRanges, sculptGesture, sculptEdgeShown
} from './environment/sculpt.js';
import { SCULPT_HEADING, sculptGroupCards, sculptPanelRows, sculptRowsHeading, sculptToolName, levelPickAction } from './sculpt.js';

/** The palette's lasso tile, whose panel is its own ten tools rather than an element's ranges. */
const LASSO_TOOL = 'lasso';
import { cameraFieldRanges, readCameraFields, CAMERA_NUDGES } from './build-camera.js';
import { panelRows, label } from './properties-panel.js';
import { getElement, isElementId, resolveConfig, scalar, choice, toggle, color as colorRange } from './environment/elements.js';
import {
    assetsFor, assetRef, ASSET_FORMATS, ASSET_UPS, ASSET_FACINGS, ASSET_NAME_LIMIT, fitReasons, draftUsable
} from './asset-fit.js';
import { planeIds } from './planes.js';
import { environmentElements } from './environment/presets.js';
import { WORLD_CONDITION_RANGES, conditionClock, withSeaLevel } from './world-conditions.js';

/** What the dock is showing: the camera, or an edit in hand. */
export const DOCK_SELECT = 'select';
export const DOCK_DRAFT  = 'draft';

/** A section of Select's panel holding one of the environment's own elements. */
export const DOCK_WORLD  = 'world';

/**
 * A section of Select's panel holding the rows several selected placements
 * share, each row writing the value onto every one of them.
 */
export const DOCK_SELECTION = 'selection';

/** What the dock shows with the lasso live: its tools, and the chosen one's fields. */
export const DOCK_LASSO = 'lasso';

/**
 * The lasso's one section, holding both: a heading that names the panel in the
 * rows themselves, so the dock still reads as the lasso's on a window short
 * enough to fold its own heading away - see `lassoContent`.
 */
export const LASSO_SECTION = 'lasso-tools';
export const LASSO_SECTION_HEADING = 'LASSO TOOLS';

/** What the dock shows with the cover tool live: its brush and its element's rows, and the batch's accept and cancel while one is in hand. */
export const DOCK_COVER = 'cover';

/** What the dock shows with Insert Runway live: its templates as cards, and the one in hand's rows. */
export const DOCK_RUNWAY = 'runway';

/** What the dock shows with Free Paint live: its colour, its brush and the brush's properties, each a section. */
export const DOCK_PAINT = 'paint';

/** What the dock shows with Erase live: what it takes and how much, and its brush. */
export const DOCK_ERASE = 'erase';

/** What the dock shows for a tool with no panel of its own yet: its heading, and whatever the bar and the selection put under it. */
export const DOCK_TOOL = 'tool';

/** The kind the outliner's section of Select's panel is drawn as: rows of placements rather than rows of values. */
export const DOCK_OUTLINER = 'outliner';

/** What the dock shows with Extrude live: its shapes, and the rows and the one button of the stage its draft is at. */
export const DOCK_EXTRUDE = 'extrude';

/**
 * What the dock shows with Sculpt live: its tools as icon cards in folding
 * groups, then the brush's rows, then the chosen tool's own.
 */
export const DOCK_SCULPT = 'sculpt';

/** The id a group's section of cards goes by on Sculpt's panel. */
export function sculptSection(group) {
    return `sculpt:${group}`;
}

/** The id of the section holding the brush's rows, under the cards. */
export const SCULPT_BRUSH_SECTION = 'sculpt-brush';

/** The id of the section holding the chosen tool's own figures, under the brush. */
export const SCULPT_TOOL_SECTION = 'sculpt-tool';

/** What the dock shows with SAVE / LOAD live: the world's name, its two answers, and what the last of them came to. */
export const DOCK_FILES = 'files';

/**
 * SAVE / LOAD's two answers, load first and save second as the art orders
 * them, each a verb, an object and the ellipsis that says a file dialog comes
 * next.
 */
export const DOCK_LOAD_ENVIRONMENT = Object.freeze({ id: 'load-environment', label: 'LOAD ENVIRONMENT\u2026' });
export const DOCK_SAVE_ENVIRONMENT = Object.freeze({ id: 'save-environment', label: 'SAVE ENVIRONMENT\u2026' });

/** SAVE / LOAD's asset answers: `Load data<asset>`, and taking a loaded asset away. */
export const DOCK_LOAD_ASSET = Object.freeze({ id: 'load-asset', label: 'LOAD ASSET\u2026' });
export const DOCK_REMOVE_ASSET = Object.freeze({ id: 'remove-asset', label: 'REMOVE ASSET' });

/** SAVE / LOAD's section listing the loaded assets. */
export const ASSETS_SECTION = 'assets';

/**
 * SAVE / LOAD's section listing the worlds the simulator ships, and the answer
 * that opens the one chosen.
 *
 * `LOAD STARTER` carries no ellipsis, unlike the two answers above it: nothing
 * is chosen in a dialog, because the choice is the card already pressed. It is
 * unpressable until one is, which is what the card and the answer being two
 * steps is for - a card that loaded a world on the first press would replace
 * what is on the canvas before a pilot had read the line under it.
 */
export const STARTERS_SECTION = 'starters';
export const DOCK_LOAD_STARTER = Object.freeze({ id: 'load-starter', label: 'LOAD STARTER' });

/** The step after loading: its panel, its two sections, its name field, and its two answers. */
export const DOCK_ASSET = 'asset';
export const ASSET_MODEL_SECTION = 'asset-model';
export const ASSET_USE_SECTION = 'asset-use';
export const ASSET_NAME_FIELD = 'asset-name';
export const DOCK_ADD_ASSET = Object.freeze({ id: 'add-asset', label: 'ADD' });
export const DOCK_CANCEL_ASSET = Object.freeze({ id: 'cancel-asset', label: 'CANCEL' });

/** SAVE / LOAD's one section, `Save data<file>` and `Load data<file>`, and its name field. */
export const FILES_SECTION = 'environment';
export const FILES_NAME_FIELD = 'name';

/** Insert Plane's panel, and the start point's section of it. */
export const DOCK_PLANE = 'plane';
export const DOCK_START = 'start';

/**
 * Insert Plane's two sections: SELECT PLANE, `Insert asset<flight:plane>`, and
 * SELECT STARTING POINT, `Insert config<flight:start-point>`.
 */
export const PLANE_SECTION = 'plane';
export const START_SECTION = 'start';

/** The answer that takes the start point away, so the world starts where it always did. */
export const DOCK_CLEAR_START = Object.freeze({ id: 'clear-start', label: 'CLEAR' });

/** Insert City's panel, each of its categories a section of it. */
export const DOCK_CITY = 'city';

/** The id a category's section goes by on Insert City's panel. */
export function citySection(category) {
    return `city:${category}`;
}

/**
 * Insert City's panel, `Insert asset<city>`: one folding section for each of
 * the catalogue's categories, in the order the art lists them, each a grid of
 * named cards - Infrastructure's buildings first, then its roads, a row of
 * their own - with only the one category open that was opened last, so a
 * phone is not scrolled past six grids to reach the one it wants. The card
 * armed is pressed. With the piece it placed in hand, its `HEADING` and `SCALE`
 * lead the panel, with the accept and cancel that settle it.
 */
function cityContent(state, holder, context) {
    const tool = buildTool(buildModeTool(state));
    const chosen = buildCityPrefab(state);
    const open = buildCitySection(state);
    const draft = draftPending(state) ? buildDraft(state) : null;
    const held = draft ? holder ?? draftHolderFor(draft) : { config: {} };
    const ranges = draft ? panelRanges(draft) : {};
    const card = prefab => ({ id: prefab.id, label: prefab.label, name: prefab.label, art: null, live: prefab.id === chosen });

    return {
        kind: DOCK_CITY,
        heading: tool?.heading ?? '',
        ranges,
        holder: held,
        rows: panelRows(ranges, held, context),
        nudges: [],
        actions: draft ? [DOCK_ACCEPT, DOCK_CANCEL] : [],
        sections: PREFAB_CATEGORIES.map(category => {
            const all = prefabsIn(category.id);
            const buildings = all.filter(prefab => prefab.kind !== 'road');
            const roads = all.filter(prefab => prefab.kind === 'road');
            const shown = category.id === open;
            return {
                id: citySection(category.id), kind: DOCK_CITY, category: category.id, heading: category.label,
                folds: true, open: shown, holder: { config: {} }, rows: [],
                shapes: shown ? [
                    { row: category.id, tools: [...buildings.map(card), ...assetsFor(assetLibrary(state), 'city', category.id).map(asset => assetCard(asset, chosen))] },
                    ...(roads.length > 0 ? [{ row: 'roads', tools: roads.map(card) }] : [])
                ] : []
            };
        })
    };
}

/** What SELECT STARTING POINT says while there is no start point to write out. */
export const START_HINT = 'click the ground to start a flight there';

/**
 * What it says once there is one, in the same place the hint was: which ground
 * the height it writes out is measured from.
 *
 * The section's `HEIGHT FEET` and the settings' `START ALTITUDE` are two
 * figures for one point and are never the same one - the height above the
 * ground under the point, and the height above sea level the flight opens at,
 * which differ by whatever that ground stands at. Both are right, and nothing
 * a pilot could see said which was which: the settings' row is held by the
 * point for as long as it stands, and its own note is replaced by "set by this
 * environment" for exactly that long. So the word goes here, where the section
 * already has somewhere to put one.
 */
export const START_HEIGHT_NOTE = 'height is measured from the ground under the point';

/**
 * Free Paint's three sections, in the artwork's order, and the ranges each
 * holds: the colour under `COLOR SELECTION`; the brush's tip and edge under
 * `BRUSH SELECTION`, beneath the `DEFAULT` card that puts the brush back; and
 * the opacity, size and blend under `BRUSH PROPERTIES`.
 */
export const PAINT_SECTIONS = Object.freeze([
    Object.freeze({ id: 'paint-color', heading: 'COLOR SELECTION',  ranges: Object.freeze(['color']) }),
    Object.freeze({ id: 'paint-brush', heading: 'BRUSH SELECTION',  ranges: Object.freeze(['tip', 'edge']) }),
    Object.freeze({ id: 'paint-props', heading: 'BRUSH PROPERTIES', ranges: Object.freeze(['opacity', 'size', 'blend']) })
]);

/** The card on Free Paint's panel that puts the brush back as the tool starts it. */
export const DOCK_DEFAULT_BRUSH = Object.freeze({ id: 'default-brush', label: 'DEFAULT' });

/** The answer that drops the selection, there only while something is selected. */
export const DOCK_DESELECT = Object.freeze({ id: 'deselect', label: 'DESELECT' });

/**
 * The dock's bar - the answers that belong to the session rather than to any
 * one panel, pinned under the heading where every tool has them in the same
 * place.
 *
 * The two histories and the two snaps are all of it, and they are here rather
 * than among a panel's `actions` because they are not answers to what the
 * panel is pointed at: `ACCEPT` settles the edit in hand and `DESELECT` drops
 * the lasso's region, while `UNDO` takes back the last change to the world
 * whatever is being drawn. A session answer buried among a tool's own answers
 * is one that moves down the dock every time the tool changes.
 *
 * `GRID` and `ANGLE` are switches rather than answers - `pressed` says which -
 * and their sizes are the builder's own settings, not the bar's: a size is set
 * once and a switch is turned over while building.
 */
export const DOCK_UNDO = Object.freeze({ id: 'undo', label: 'UNDO' });
export const DOCK_REDO = Object.freeze({ id: 'redo', label: 'REDO' });
export const DOCK_SNAP_GRID  = Object.freeze({ id: 'snap-grid',  label: 'GRID',  snap: SNAP_GRID });
export const DOCK_SNAP_ANGLE = Object.freeze({ id: 'snap-angle', label: 'ANGLE', snap: SNAP_ANGLE });
export const DOCK_BAR = Object.freeze([DOCK_UNDO, DOCK_REDO, DOCK_SNAP_GRID, DOCK_SNAP_ANGLE]);

/**
 * What each answer on the bar says of itself when it is hovered: a switch what
 * it snaps, and a step either what it takes back or, dimmed, why it cannot be
 * pressed.
 *
 * A step is dimmed for three quite different reasons - there is nothing to go
 * back to, there is and an edit is in hand, or there is and a question is
 * standing on the canvas, since `historyReady` refuses one while a draft is
 * unsettled and refuses one while a confirm is open - and the button looks the
 * same whichever it is. So the reason is written where the pilot is already
 * looking, the way a row's own press carries `Select MOUNTAIN 1`.
 */
export const BAR_SNAP_TITLES = Object.freeze({
    [DOCK_SNAP_GRID.id]:  'Snap what is moved to the grid',
    [DOCK_SNAP_ANGLE.id]: 'Snap what is turned to the angle'
});
export const BAR_STEP_TITLES = Object.freeze({
    [DOCK_UNDO.id]: 'Undo the last change to the world',
    [DOCK_REDO.id]: 'Redo the last change undone'
});
export const BAR_NOTHING_TITLES = Object.freeze({
    [DOCK_UNDO.id]: 'Nothing to undo',
    [DOCK_REDO.id]: 'Nothing to redo'
});
export const BAR_EDIT_TITLE    = 'Accept or cancel the edit first';
export const BAR_CONFIRM_TITLE = 'Answer the question on the canvas first';

/** Why a step is dimmed, or what it does where it is not. */
function barStepTitle(state, id, disabled) {
    if (!disabled) return BAR_STEP_TITLES[id];
    if (confirmOpen(state)) return BAR_CONFIRM_TITLE;
    if (editPending(state)) return BAR_EDIT_TITLE;
    return BAR_NOTHING_TITLES[id];
}

/**
 * The bar for a session: each entry `{ id, label, title, disabled, pressed }`,
 * and `[]` off a canvas, where there is no world to change and nothing to
 * snap.
 *
 * `UNDO` and `REDO` read as pressable exactly when a step can be taken, which
 * is the one place a pilot can see that there is something to go back to, and
 * `title` is the one place they can see why not when it is not.
 */
export function dockBar(state) {
    if (!buildModeDrawing(state)) return [];
    const snap = buildSnap(state);
    return DOCK_BAR.map(answer => {
        const disabled = answer.id === DOCK_UNDO.id ? !canUndoBuild(state)
            : answer.id === DOCK_REDO.id ? !canRedoBuild(state)
            : false;
        return {
            id: answer.id,
            label: answer.label,
            title: answer.snap ? BAR_SNAP_TITLES[answer.id] : barStepTitle(state, answer.id, disabled),
            disabled,
            pressed: answer.snap ? snap[answer.snap] === true : null
        };
    });
}

/** The answer on the bar that turns one of the two snaps over, or null for anything else. */
export function barSnap(id) {
    return DOCK_BAR.find(answer => answer.id === id)?.snap ?? null;
}

/** The id of the section holding the placement picked with Select. */
export const PICK_SECTION = 'pick';

/** The id of the section holding the rows several selected placements share. */
export const SELECTION_SECTION = 'selection';

/**
 * The WORLD section of the SAVE / LOAD dock, and the kind it is drawn as: the
 * conditions the world is flown in, each a switch and the value it turns on.
 */
export const CONDITIONS_SECTION = 'conditions';
export const DOCK_CONDITIONS = 'conditions';

/**
 * The two answers a selection of several carries: a copy of each placement
 * left where it stands, and every one of them taken off the canvas.
 *
 * They are on the panel as well as on the keys because the keys are not the
 * only way in: a pilot on a tablet has a dock and no `Delete`, and an answer
 * that exists only as a key combination is an answer half the pilots never
 * find.
 */
export const DOCK_DUPLICATE = Object.freeze({ id: 'duplicate', label: 'DUPLICATE' });
export const DOCK_ERASE_SELECTION = Object.freeze({ id: 'erase-selection', label: 'ERASE' });

/**
 * The id of the outliner's section of Select's panel, and the three things a
 * row of it does besides selecting its placement.
 */
export const OUTLINER_SECTION = 'outliner';
export const OUTLINER_HEADING = 'OUTLINER';
export const OUTLINER_HIDE = 'hidden';
export const OUTLINER_LOCK = 'locked';

/** The id of the section holding the environment's own element at `index`. */
export function worldSection(index) {
    return `world-${index}`;
}

/** The two answers an edit in hand is settled by, pinned under its rows. */
export const DOCK_ACCEPT = Object.freeze({ id: 'accept', label: 'ACCEPT' });
export const DOCK_CANCEL = Object.freeze({ id: 'cancel', label: 'CANCEL' });

/**
 * SAVE / LOAD's panel: under `ENVIRONMENT`, the name the world is written
 * under - the environment's own until one is typed - with the two file answers
 * under the field and what the last save or load came to beneath them. Nothing
 * on it is a range: the work is files, started from the answers.
 *
 * Every one of its answers is its section's own rather than the panel's, which
 * is the rule `sculptContent` states for Flatten's `PICK LEVEL`: the bar at the
 * dock's foot is pinned, so it is only ever what settles a draft, and none of
 * these five settles one - they open a file dialog, read a shipped world, or
 * take a loaded asset off the library. Each sits in the section whose work it
 * is: the two file answers under `ENVIRONMENT`, `LOAD STARTER` under the cards
 * it opens one of, and the two asset answers under the library they add to.
 *
 * The bar it used to carry was the worst case of the cost that rule exists for.
 * Five answers wrap onto three lines in the 274px a panel has, which is 97px
 * rather than the 55px one line costs, and the narrow rule in `index.html`
 * leaves the dock 136px at 320 x 560 - so even with the dock's heading folded
 * away the scrolling fields were 8px of the 687px this panel holds, and no
 * section heading of `ENVIRONMENT`, `STARTER WORLDS`, `WORLD` or `ASSETS` was
 * on the screen at all, nor the world's name, its conditions or its assets
 * (`.claude/probe-71-2-touch-and-names.log`). Among the rows the same five
 * scroll with what they act on and cost it nothing.
 */
function filesContent(state, context) {
    if (assetStep(state)) return assetContent(state, context);
    const tool = buildTool(buildModeTool(state));
    const library = assetLibrary(state);
    const chosen = chosenLibraryAsset(state);
    const shipped = starterWorlds(state);
    const starter = chosenStarterWorld(state);
    return {
        kind: DOCK_FILES,
        heading: tool?.heading ?? '',
        ranges: {},
        holder: { config: {} },
        rows: [],
        nudges: [],
        actions: [],
        sections: [{
            id: FILES_SECTION,
            kind: DOCK_FILES,
            heading: 'ENVIRONMENT',
            folds: false,
            open: true,
            ranges: {},
            holder: { config: {} },
            rows: [],
            actions: [DOCK_LOAD_ENVIRONMENT, DOCK_SAVE_ENVIRONMENT],
            text: {
                id: FILES_NAME_FIELD,
                label: 'NAME',
                value: saveName(state),
                placeholder: defaultEnvironmentName(state.environment),
                max: ENVIRONMENT_NAME_LIMIT
            },
            status: fileStatus(state)
        }, starterSection(shipped, starter), worldConditionsSection(state, context), {
            id: ASSETS_SECTION,
            kind: DOCK_FILES,
            heading: 'ASSETS',
            folds: false,
            open: true,
            holder: { config: {} },
            rows: [],
            actions: [DOCK_LOAD_ASSET, { ...DOCK_REMOVE_ASSET, disabled: chosen == null }],
            shapes: library.length > 0 ? [{ row: 'assets', tools: library.map(asset => ({ ...assetCard(asset, chosen ? assetRef(chosen.id) : null), id: asset.id })) }] : [],
            status: { text: chosen ? assetSummary(chosen) : library.length > 0 ? 'choose an asset to see what it is used as' : 'no assets loaded - LOAD ASSET reads a GLB, glTF, OBJ, STL or SVG' }
        }]
    };
}

/**
 * SAVE / LOAD's STARTER WORLDS section: a card for each world the simulator
 * ships, carrying its name and its picture, `LOAD STARTER` under them, and
 * under that the line that says what the chosen one is.
 *
 * The picture is the card's `art`, which is the same field a tool's mark goes
 * in - so a world with a picture is drawn as a picture with its name under it,
 * and one without is drawn as a card of words, exactly as a loaded asset is.
 * Nothing about the row of cards is new.
 *
 * A folder with no worlds in it - which is any clone where `worlds/` was not
 * fetched - draws a section with no cards and a line saying so, rather than
 * nothing at all: a pilot looking for the shipped worlds should find out where
 * they are, not find the section missing.
 */
function starterSection(worlds, chosen) {
    return {
        id: STARTERS_SECTION,
        kind: DOCK_FILES,
        heading: 'STARTER WORLDS',
        folds: false,
        open: true,
        holder: { config: {} },
        rows: [],
        // `LOAD STARTER` under the cards it opens one of, held shut until one
        // is chosen, and absent where there are no cards: an answer that could
        // never be pressed is not an answer. A copy with no `worlds/` says so
        // in its line instead.
        actions: worlds.length > 0 ? [{ ...DOCK_LOAD_STARTER, disabled: chosen == null }] : [],
        shapes: worlds.length > 0
            ? [{ row: 'starters', tools: worlds.map(world => starterCard(world, chosen)) }]
            : [],
        status: {
            text: chosen ? `${chosen.name}: ${chosen.note}`
                : worlds.length > 0 ? 'choose a world, then LOAD STARTER opens it on the canvas'
                : 'no worlds shipped with this copy - they are the files under worlds/'
        }
    };
}

/** A shipped world as a card: its picture, with its name under it. */
function starterCard(world, chosen) {
    return {
        id: world.id,
        label: world.name.toUpperCase(),
        name: `${world.name} - ${world.note}`,
        art: starterWorldPicture(world),
        live: world.id === chosen?.id
    };
}

/** A loaded asset as a card: its name, on its own. */
function assetCard(asset, chosen) {
    const ref = assetRef(asset.id);
    return { id: ref, label: asset.name.toUpperCase(), name: `${asset.name} - loaded`, art: null, live: ref === chosen };
}

/** What an asset is used as, and how large it is, in one line. */
function assetSummary(asset) {
    const uses = ['plane', 'city', 'runway'].filter(use => asset.uses?.[use]).map(use => use.toUpperCase()).join(', ') || 'nothing';
    const size = asset.size ? ` - ${[asset.size.width, asset.size.height, asset.size.depth].map(n => Math.round(n * 10) / 10).join(' x ')} m` : '';
    return `${asset.name}: used as ${uses}${size}`;
}

/** An asset's colour as the three channels a colour row writes. */
function colourRow(hex) {
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

/**
 * The step after loading, `Load data<asset>`, headed `LOADED ASSET`: under
 * MODEL its `NAME`, from the file's; its `SCALE`, guessed from its size; which
 * way is `UP`; which way it is `FACING`; its `COLOR`, for a format that brings
 * none; and its `HEIGHT`, for a plan. Under USE AS a switch for each place it
 * could go - on where it fits, off and held shut where it does not, the reason
 * written under them - and where each goes: the plane it `FLIES LIKE`, and the
 * Insert City `SECTION`. `ADD` keeps it, pressable once a use is on, and
 * `CANCEL` drops it.
 */
function assetContent(state, context) {
    const step = assetStep(state);
    const format = ASSET_FORMATS[step.format];
    const model = {
        scale: Object.freeze({ ...scalar(0.001, 1000, 1), step: 0.001 }),
        up: choice(ASSET_UPS, 'y'),
        facing: choice(ASSET_FACINGS, '+z'),
        ...(format.colours ? {} : { color: colorRange([0.6, 0.64, 0.66]) }),
        ...(step.format === 'svg' ? { height: Object.freeze({ ...scalar(1, 300, 12), step: 1 }) } : {})
    };
    if (step.format === 'svg') delete model.up;
    const uses = {
        asPlane: toggle(false, { when: { 'ctx.fitsPlane': true } }),
        asCity: toggle(false, { when: { 'ctx.fitsCity': true } }),
        asRunway: toggle(false, { when: { 'ctx.fitsRunway': true } }),
        fliesLike: choice(planeIds(), 'trainer', { when: { asPlane: true } }),
        section: choice(PREFAB_CATEGORIES.map(category => category.id), 'residential', { when: { asCity: true } })
    };
    const fits = { ...context, fitsPlane: step.fit.plane.fits, fitsCity: step.fit.city.fits, fitsRunway: step.fit.runway.fits };
    const modelHolder = {
        config: { scale: step.scale, up: step.up, facing: step.facing, color: colourRow(step.color), height: step.height },
        shades: {}, base: {}
    };
    const useHolder = {
        config: { asPlane: step.uses.plane, asCity: step.uses.city, asRunway: step.uses.runway, fliesLike: step.fliesLike, section: step.section },
        shades: {}, base: {}
    };
    const size = step.size;
    const modelSection = dockSection(ASSET_MODEL_SECTION, DOCK_ASSET, 'MODEL', model, modelHolder, fits);
    modelSection.text = { id: ASSET_NAME_FIELD, label: 'NAME', value: step.name, placeholder: step.name, max: ASSET_NAME_LIMIT };
    modelSection.status = {
        text: `${format.label}, ${step.triangles.toLocaleString('en-GB')} triangles - ${[size.width, size.height, size.depth].map(n => Math.round(n * 10) / 10).join(' x ')} m`
    };
    const useSection = dockSection(ASSET_USE_SECTION, DOCK_ASSET, 'USE AS', uses, useHolder, fits);
    useSection.status = { text: fitReasons(step), refused: !draftUsable(step) };

    return {
        kind: DOCK_ASSET,
        heading: 'LOADED ASSET',
        ranges: {},
        holder: { config: {} },
        rows: [],
        nudges: [],
        actions: [{ ...DOCK_ADD_ASSET, disabled: !draftUsable(step) }, DOCK_CANCEL_ASSET],
        sections: [modelSection, useSection]
    };
}

/**
 * Insert Plane's panel. SELECT PLANE is a card for each plane, the chosen one
 * pressed - the trainer until another is chosen. SELECT STARTING POINT is the
 * start point written out - where it stands, which way it points and how high
 * above the ground, in the altitude unit the settings read in - under a note
 * saying which ground that height is measured from, or, with none placed yet,
 * a line saying how to place one. `CLEAR` takes it away, and is there to see
 * but not pressed while there is nothing to take.
 *
 * `CLEAR` is that section's own answer rather than one on the panel's answers
 * bar, by the rule `sculptContent` states for Flatten's `PICK LEVEL` and
 * `filesContent` for SAVE / LOAD's five: the pinned bar is only ever what
 * settles a draft, and `CLEAR` settles none - it takes away a start point the
 * rows above it write out. The panel used to pin it, and `PanelView.answering`
 * writes `dock-answering` for any answer on that bar, a disabled one counted,
 * so Insert Plane spent 55px of its rows on `CLEAR` on every window - the one
 * a pilot is on before placing a point included, where it cannot be pressed at
 * all. At 320 x 560 the dock is 136px and the fold took the panel's heading in
 * exchange, leaving the rows 49px against the 73px they keep now with the
 * heading standing - the two figures `.claude/ui-ux-verify-71-3.log` measured
 * on the lasso and on SAVE / LOAD, and `.claude/ui-ux-verify-71-4.log` on this
 * panel. Among the rows it scrolls with the figures it clears and costs them
 * nothing.
 *
 * Each section carries the mode type it is, off the tool's declaration.
 */
function planeContent(state, context, altitude) {
    const tool = buildTool(buildModeTool(state));
    const modes = toolModes(tool?.id);
    const chosen = buildPlane(state) ?? DEFAULT_PLANE_ID;
    const point = buildStartPoint(state);
    const holder = { config: point ? startRowValues(point, altitude) : {} };

    const start = dockSection(START_SECTION, DOCK_START, 'SELECT STARTING POINT', point ? startRanges(altitude) : {}, holder, context);
    start.mode = modes.find(type => modeIs(type, 'insert', 'config', 'flight:start-point')) ?? null;
    // Under the rows it clears and above the line that says which ground the
    // height is measured from, which is where `drawSectionAnswers` puts a
    // section's answers: it acts on what is above it and is explained below.
    start.actions = [{ ...DOCK_CLEAR_START, disabled: point == null }];
    start.status = { text: point ? START_HEIGHT_NOTE : START_HINT };

    return {
        kind: DOCK_PLANE,
        heading: tool?.heading ?? '',
        ranges: {},
        holder: { config: {} },
        rows: [],
        nudges: [],
        actions: [],
        sections: [
            {
                id: PLANE_SECTION, kind: DOCK_PLANE, heading: 'SELECT PLANE', folds: false, open: true,
                holder: { config: {} }, rows: [],
                mode: modes.find(type => modeIs(type, 'insert', 'asset', 'flight:plane')) ?? null,
                shapes: [{
                    row: 'planes',
                    tools: [
                        ...PLANES.map(plane => ({
                            id: plane.id, label: plane.label, name: `${plane.label} - ${plane.note}`, art: null,
                            live: plane.id === chosen
                        })),
                        ...assetsFor(assetLibrary(state), 'plane').map(asset => assetCard(asset, chosen))
                    ]
                }]
            },
            start
        ]
    };
}

/** Select's heading, which is the start tour's own: the camera is what Select edits. */
export const SELECT_HEADING = BUILD_TOOLS.find(tool => tool.id === SELECT_TOOL).heading;

/**
 * What a draft is edited through: its configuration resolved against the
 * ranges its element declares, and each gradient held as the shade its ends are
 * drawn at against the colours they were when the edit began - so a gradient
 * end is stepped along its own hue, the way the element editor steps one.
 *
 * The point a placement was dropped on is the click's rather than the panel's,
 * so the holder leaves it out, and a value stepped never puts the placement
 * back where it was first dropped after a click has moved it.
 *
 * Null for a placement of an element the registry does not hold.
 */
export function draftHolderFor(placement) {
    // A placed template's own rows - its heading and its strip's length and
    // width - which have no gradient to hold as shades.
    if (isGroup(placement)) {
        const { heading, length, width } = groupConfig(placement);
        return { config: { heading, length, width }, shades: {}, base: {} };
    }
    // An object's own two, the way it faces and how large it is drawn.
    if (isObject(placement)) {
        const { heading, scale } = objectConfig(placement);
        return { config: { heading, scale }, shades: {}, base: {} };
    }
    // An erase batch's own two, what it takes and how much of it.
    if (isErase(placement)) {
        return { config: resolveConfig({ ranges: ERASE_RANGES }, placement.config), shades: {}, base: {} };
    }
    // A sculpt stroke's brush and its tool's own figures, which have no
    // gradient to hold as shades either.
    if (isSculpt(placement)) {
        return { config: resolveConfig({ ranges: sculptRanges(placement.tool) }, placement.config), shades: {}, base: {} };
    }
    if (!isElementId(placement?.type)) return null;

    const element = getElement(placement.type);
    const config  = resolveConfig(element, placement.config);
    const shades  = {};
    const base    = {};
    delete config.at;

    for (const [name, range] of Object.entries(element.ranges)) {
        if (range.kind !== 'gradient') continue;
        shades[name] = { light: 1, dark: 1 };
        base[name] = structuredClone(config[name]);
    }

    return { config, shades, base };
}

/**
 * The ranges a placement's panel shows: every range its element declares, in
 * the order it declares them, less the ones the click settled when the
 * placement was dropped at one - a dropped mountain is one mountain, so its
 * count is the click's and the panel leaves it off rather than offering a
 * figure that would be ignored. A placement that was not dropped shows every
 * range, count and all.
 *
 * The mountain declares sixteen rows and the artwork draws six. The six are
 * the first six it declares, so they lead the panel in the artwork's order,
 * and the ranges added since - a girth drawn from a pair, the footprint said
 * outright, the mode that randomizes it - follow them down the scroll: one
 * dropped peak is still one peak those shape. The count is the one of the six
 * the click takes.
 */
export function panelRanges(placement) {
    if (isGroup(placement)) return { ...GROUP_RANGES };
    if (isObject(placement)) return { ...OBJECT_RANGES };
    if (isErase(placement)) return { ...ERASE_RANGES };
    // A sculpt stroke's are the brush and the tool that drew it, so a stroke
    // picked by Select reads back exactly the rows it was made with.
    if (isSculpt(placement)) return { ...sculptRanges(placement.tool) };
    if (!isElementId(placement?.type)) return {};

    const element = getElement(placement.type);
    const ranges = { ...element.ranges };

    // A range a footprint settles - a ground cover's band, which is the
    // ground's own relief under the stroke, or drawn snow's line - is worked
    // out on every tile it is drawn on, and one a body drawn through a
    // footprint does not read - drawn water's level and flatten - is not
    // read at all, so a figure for either here would be one the drawing
    // ignores.
    if (placement.footprint != null) {
        for (const name of Object.keys(element.footprintSettles ?? {})) delete ranges[name];
        for (const name of element.footprintIgnores ?? []) delete ranges[name];
    }

    if (placement.config?.at == null) return ranges;

    for (const name of Object.keys(derivedValues(toolForElement(placement.type)))) delete ranges[name];
    return ranges;
}

/**
 * The context a committed placement's own rows are gated against: whatever the
 * dock was handed, and for a sculpt placement whether its tool reads the `EDGE`
 * row.
 *
 * A sculpt region reaches the dock two ways once it is committed - the draft
 * path, and Select's own pick section - and `sculptContent` is neither of them,
 * so the one thing that path puts into the context and these two need is put
 * here instead. Its band is live on a region picked a week later because
 * stepping it **redraws the region**, which is the whole reason the figure is
 * written onto the footprint.
 *
 * The gesture is deliberately **not** carried over. `SHAPE` is read by the next
 * drag and never by `reshapeSculpt`, so with Sculpt not live it means nothing,
 * and a live row that writes a value nothing reads is worse than a dead one.
 */
export function placementContext(placement, context = {}) {
    if (!isSculpt(placement)) return context;
    return { ...context, edge: sculptEdgeShown(placement.tool) };
}

/**
 * The ranges several placements share: every range declared under the same
 * name, with the same declaration, by every one of them - in the order the
 * first of them declares them.
 *
 * The declaration has to match and not merely the name, because two elements
 * can both declare a `density` and mean a different span by it: a row written
 * against one of their bounds and applied to the other would write a value
 * outside what the second allows, and the panel's clamp is the declaration.
 * Comparing them as written down is the whole test, since a declaration is
 * data.
 *
 * A selection of unlike placements shares little, which is the honest answer:
 * six houses share every row they have, and a house and a mountain share
 * nothing but the heading they both face. An empty answer draws no rows, and
 * the section says what is selected either way.
 */
export function sharedRanges(placements = []) {
    const list = placements ?? [];
    if (list.length === 0) return {};

    const ranges = panelRanges(list[0]);
    const others = list.slice(1).map(panelRanges);
    const shared = {};
    for (const [name, range] of Object.entries(ranges)) {
        const written = JSON.stringify(range);
        if (others.every(other => JSON.stringify(other[name]) === written)) shared[name] = range;
    }
    return shared;
}

/**
 * What the rows several placements share read and write: the first selected
 * placement's own values, held against the ranges they share.
 *
 * **The first of them, not an average and not a blank.** A row has to read
 * something, and the three answers are the first member's value, a reading
 * that says the members disagree, and nothing. The first member's value is the
 * one a pilot can act on: the row reads what one of the selection is on, and
 * moving it puts every member there - which is what "a change applied to each"
 * means. The other two make a row that cannot be stepped, because there is no
 * value for a step to move from.
 *
 * Null for a selection whose first placement the registry does not hold.
 */
export function selectionHolderFor(placements = []) {
    const first = (placements ?? [])[0];
    if (first == null) return null;

    const held = draftHolderFor(first);
    if (held == null) return null;

    const shared = sharedRanges(placements);
    const config = {};
    for (const name of Object.keys(shared)) {
        if (name in held.config) config[name] = structuredClone(held.config[name]);
    }
    const shades = {};
    const base = {};
    for (const name of Object.keys(shared)) {
        if (name in (held.shades ?? {})) shades[name] = structuredClone(held.shades[name]);
        if (name in (held.base ?? {})) base[name] = structuredClone(held.base[name]);
    }
    return { config, shades, base };
}

/**
 * What a selection of several is headed: how many placements are selected.
 *
 * The count and nothing else. A heading naming the kind where they are all one
 * kind reads well for a word that pluralises by an `S` and badly for every
 * other, and the outliner beside it already says what each of them is - so the
 * count is the one thing the heading has to carry that nothing else does.
 */
export function selectionHeading(placements = []) {
    return `SELECTED ${(placements ?? []).length} PLACEMENTS`;
}

/**
 * A stroke tool's panel, in the artwork's order.
 *
 * The cover tool's is `DENSITY`, then the brush's three - `BUILD HEIGHT`,
 * `BUILD WIDTH`, `CORNER RADIUS` - then the colour's two ends; the rest of what
 * the element declares is not the pilot's here, see `COVER_ELEMENT_ROWS`. Free
 * Paint's is its colour, its brush's tip and edge, then its opacity, size and
 * blend - every range `paint` declares, and the brush between them. Erase's is
 * what it takes and how much - `TARGET`, `ALL` or one element, and `STRENGTH`
 * - then the paint brush it is drawn with.
 */
export function strokeRanges(id) {
    const tool = buildTool(id);
    // Sculpt's are the brush, which is every one of the group's tools' first
    // rows and is all a caller holding only the tile's id can know. Which
    // nested tool is live decides the rest, so the panel and its holder read
    // `sculptRanges` instead - see `strokeHolderFor`.
    if (isSculptTool(id)) return { ...SCULPT_BRUSH };

    const declared = toolRanges(tool);
    if (!isStrokeTool(id) || declared == null) return {};

    if (isEraseTool(id)) {
        return { target: declared.target, strength: declared.strength, ...PAINT_BRUSH };
    }
    if (isPaintTool(id)) {
        return {
            color: declared.color, tip: PAINT_BRUSH.tip, edge: PAINT_BRUSH.edge,
            opacity: declared.opacity, size: PAINT_BRUSH.size, blend: declared.blend
        };
    }
    return { density: declared.density, ...COVER_BRUSH, color: declared.color };
}

/**
 * What a stroke tool's panel is stepped through: its values - see
 * `strokeValues` - with each gradient held as the shade its ends are drawn at
 * against the colours they were when the holder was made, as a draft's are. A
 * flat colour, Free Paint's, is chosen rather than shaded, and is held as it
 * is. Null for a tool that draws no strokes.
 *
 * With no tool named it is the tool that is live this instant - `liveTool`, as
 * `strokeValues` reads it on the next line - rather than `state.tool`, which is
 * the tool a Select hold interrupted while the hold is down. Two defaults in
 * one file disagreeing about which field answers is how the next caller that
 * leaves the id off gets the holder of the wrong tool.
 */
export function strokeHolderFor(state, id = liveTool(state)) {
    const values = strokeValues(state, id);
    if (values == null) return null;

    // Sculpt's are the live nested tool's: the brush, and whatever that tool
    // declares of its own. Read from the session rather than from the tile's
    // id, which is all `strokeRanges` is handed - without this the holder is
    // built from the brush alone and the tool's own rows read nothing at all.
    const ranges = isSculptTool(id) ? sculptRanges(buildSculptTool(state)) : strokeRanges(id);
    const config = {};
    const shades = {};
    const base   = {};
    for (const [name, range] of Object.entries(ranges)) {
        config[name] = structuredClone(values[name]);
        if (range.kind !== 'gradient') continue;
        shades[name] = { light: 1, dark: 1 };
        base[name] = structuredClone(config[name]);
    }
    return { config, shades, base };
}

/**
 * What the dock shows for a session, or null for nothing.
 *
 * With an edit in hand it is that edit's rows - the ranges its element
 * declares, through `holder` - headed the way its tool's panel is, with the
 * accept and the cancel that settle it. With none, and Select live, it is the
 * camera's fields and the rows that slide the view, read off `camera` and
 * `fov`. A tool with no panel yet shows nothing. Off a canvas there is no dock.
 *
 * `context` is what a range's `ctx` gate reads - whether a selection is live.
 *
 * With Select live the camera is the dock's first part and `sections` follow
 * it, each `{ id, kind, heading, holder, rows, open, folds }`: the placement
 * picked, under `SELECTED` and its element's name, or with nothing picked one
 * section for each of the environment's own elements, folded shut unless its
 * index is in `open`. A section's rows each carry the section's id, and its
 * holder is what a row in it writes: the edit in hand's holder for the pick,
 * and the session's own row for an element of the world - so a value stepped
 * there is the world changed, and the canvas is drawn again from it.
 *
 * While something is selected every panel carries `DESELECT` among its
 * answers, whatever tool is live - the one way to drop the selection that can
 * be seen without knowing it is there. The lasso's panel has it already, where
 * a pilot looks for it first.
 *
 * **On a canvas there is always a dock**, because the bar is always there: the
 * two histories and the two snaps belong to the session, so a tool with no
 * panel of its own yet - Mountain, before a click has dropped one - shows its
 * heading over the bar rather than nothing at all. Off a canvas there is still
 * no dock.
 */
export function dockContent(state, options = {}) {
    if (!buildModeDrawing(state)) return panelContent(state, options);

    const content = panelContent(state, options) ?? emptyContent(state);
    const bar = dockBar(state);
    if (!selectionLive(state)) return { ...content, bar };
    if (content.actions.some(action => action.id === DOCK_DESELECT.id)) return { ...content, bar };
    return { ...content, bar, actions: [...content.actions, DOCK_DESELECT] };
}

/** What the dock shows for a live tool with no panel of its own: its heading, and the bar under it. */
function emptyContent(state) {
    const tool = buildTool(buildModeTool(state));
    return {
        kind: DOCK_TOOL, heading: tool?.heading ?? tool?.label ?? '', ranges: {}, holder: { config: {} },
        rows: [], nudges: [], actions: [], sections: []
    };
}

/** What the dock shows before the answer every panel gets while something is selected - see `dockContent`. */
function panelContent(state, { camera = null, fov, holder = null, context = {}, open = [], outliner = false, size = 0, altitude = 'feet' } = {}) {
    if (!buildModeDrawing(state)) return null;

    const select = buildModeTool(state) === SELECT_TOOL && camera != null;
    const picked = pickedIndex(state) != null;

    if (isCoverTool(buildModeTool(state))) return coverContent(state, holder, context, DOCK_COVER);
    if (isEraseTool(buildModeTool(state))) return coverContent(state, holder, context, DOCK_ERASE);
    if (isPaintTool(buildModeTool(state))) return paintContent(state, holder, context);
    if (isExtrudeTool(buildModeTool(state))) return extrudeContent(state, holder, context, size);
    if (isSculptTool(buildModeTool(state))) return sculptContent(state, holder, context);
    if (insertsTemplate(buildModeTool(state))) return runwayContent(state, holder, context);
    if (isPaletteBar(buildModeTool(state))) return filesContent(state, context);
    if (choosesPlane(buildModeTool(state)) || placesStartPoint(buildModeTool(state))) return planeContent(state, context, altitude);
    if (insertsCity(buildModeTool(state))) return cityContent(state, holder, context);

    // A draft in hand takes the panel, because the draft is what the pilot is
    // working - except for Select's own pick, which is a draft standing on a
    // committed placement, and except while the hold that reaches Select is
    // down. Under the hold Select is the live tool, so the panel is Select's:
    // a dock headed `BUILD MOUNTAINS` with Select's tile lit and a click
    // picking is the half-state the hold exists to avoid, and the draft is
    // still there, untouched, when the key comes up.
    if (draftPending(state) && !(select && picked) && !selectHeld(state)) {
        const draft = buildDraft(state);
        const held  = holder ?? draftHolderFor(draft);
        if (held == null) return null;

        const ranges = panelRanges(draft);
        return {
            kind: DOCK_DRAFT,
            heading: toolForElement(draft.type)?.heading ?? `BUILD ${label(draft.type)}`,
            ranges,
            holder: held,
            rows: panelRows(ranges, held, placementContext(draft, context)),
            nudges: [],
            actions: [DOCK_ACCEPT, DOCK_CANCEL],
            sections: []
        };
    }

    if (buildModeTool(state) === LASSO_TOOL) return lassoContent(state, context);

    if (!select) return null;

    const ranges = cameraFieldRanges(camera);
    const held   = { config: readCameraFields(camera, fov) };
    const content = {
        kind: DOCK_SELECT,
        heading: SELECT_HEADING,
        ranges,
        holder: held,
        rows: panelRows(ranges, held, context),
        nudges: CAMERA_NUDGES,
        actions: [],
        sections: []
    };

    // The outliner first, above whatever is being looked at: it is how the
    // canvas is navigated, and a list that moved down the panel every time
    // something was picked would be a list nobody could find twice.
    content.sections.push(outlinerSection(state, outliner));

    // Several selected together: the rows they share, written onto each. It
    // comes before the pick because the two never both hold - a selection of
    // one *is* the pick - and before the world's own rows because it is what
    // the pilot just pointed at.
    if (manySelected(state)) {
        const chosen = selectedPlacements(state);
        const held = holder ?? selectionHolderFor(chosen);
        if (held != null) {
            content.sections.push(dockSection(
                SELECTION_SECTION, DOCK_SELECTION, selectionHeading(chosen), sharedRanges(chosen), held, context
            ));
            // No accept and no cancel: a selection has no draft standing on
            // it, so a row written here is a change to the world at once, and
            // `UNDO` on the bar is what takes it back.
            content.actions = [DOCK_DUPLICATE, DOCK_ERASE_SELECTION];
        }
        return content;
    }

    if (picked) {
        const draft = buildDraft(state);
        const pick  = holder ?? draftHolderFor(draft);
        if (pick != null) {
            content.sections.push(dockSection(
                PICK_SECTION, DOCK_DRAFT, `SELECTED ${placementName(draft)}`, panelRanges(draft), pick,
                placementContext(draft, context)
            ));
            // The accept and the cancel alone, because a pick's answers are
            // its edit's: the draft standing on the placement is committed or
            // dropped, and both answers are about that draft and nothing else.
            // `DUPLICATE` and `ERASE` are the selection's for the reason the
            // comment above gives - they write the world at once, with `UNDO`
            // on the bar as the way back - so a duplicate taken here would
            // commit a copy that `CANCEL` beside it does not take back, and
            // the panel would carry two answers that each look like the way
            // out of the last thing done.
            //
            // Not because the copy would be stale: a pick is a draft standing
            // on its placement, so `selectedPlacements` hands over the draft
            // and a duplicate taken on a pick copies it as the panel has it.
            // `Alt` with a handle takes such a copy deliberately, through this
            // same call, and that is a drag rather than an answer.
            content.actions = [DOCK_ACCEPT, DOCK_CANCEL];
        }
        return content;
    }

    (state.world ?? []).forEach((row, index) => {
        if (!isElementId(row?.type)) return;
        const section = dockSection(
            worldSection(index), DOCK_WORLD, `WORLD: ${row.label ?? label(row.type)}`,
            getElement(row.type).ranges, row, context, open.includes(index)
        );
        section.folds = true;
        section.index = index;
        content.sections.push(section);
    });

    return content;
}

/**
 * The lasso's panel: under `LASSO TOOLS`, its tools in the rows the artwork
 * groups them into - the ones that are built - with the chosen one lit and that
 * tool's own fields under them, and `DESELECT` while a region is selected and
 * not otherwise.
 *
 * The tiles are a section rather than the panel's own shapes so that something
 * in the dock names the panel when the dock's own heading is not there. The
 * narrow rule in `index.html` folds that heading away while a panel pins an
 * answers bar, and `DESELECT` is one, so a lasso with a region selected on a
 * 320 x 560 window had no text in it saying which panel was open: the tiles'
 * own names are 9 to 18px each and 2px of one was on the screen
 * (`.claude/probe-71-2-touch-and-names.log`). `INSERT PLANE` and the sculpt
 * panel read as themselves there because each has a section - `SELECT PLANE`,
 * `BRUSH` - whose heading stands whole in the room the fold leaves. This is
 * that, for the one panel on a canvas that had none.
 *
 * The heading does not fold, so it is not the 44px a `button.dock-section`
 * takes - the figure the fold's bound in `index.html` is sized against - but
 * the 25px a 12px line of Courier in its 6 and 4 of padding comes to, and its
 * 10 and 4 of margin. Measured in Chromium at 320 x 560:
 * `.claude/ui-ux-verify-71-3.log`, where it stands whole in the 49px the fold
 * leaves and takes 39 of them, so the tiles below it are 10px rather than 49.
 * That is the trade, and it is taken deliberately: a pilot who cannot see which
 * panel is open has nothing to scroll towards, and the heading is there on
 * every window rather than only the folded one.
 */
function lassoContent(state, context) {
    const chosen = buildLassoTool(state);
    const ranges = lassoTool(chosen)?.ranges ?? {};
    const holder = { config: lassoValues(state) };
    const tools = dockSection(LASSO_SECTION, DOCK_LASSO, LASSO_SECTION_HEADING, ranges, holder, context);
    tools.shapes = lassoRows().map(({ row, tools: built }) => ({
        row,
        tools: built.map(tool => ({
            id: tool.id, label: tool.label, name: lassoToolName(tool.id),
            art: lassoToolArt(tool.id), live: tool.id === chosen
        }))
    }));
    return {
        kind: DOCK_LASSO,
        heading: LASSO_HEADING,
        ranges,
        holder,
        rows: [],
        nudges: [],
        actions: selectionLive(state) ? [DOCK_DESELECT] : [],
        sections: [tools]
    };
}

/**
 * The cover tool's panel, there from the moment the tool is chosen rather than
 * from the first stroke, because its brush is how that stroke is drawn: the
 * stamp is set before the drag, not after it. With the tool's batch in hand it
 * is that batch's panel too, with the accept and cancel that settle it.
 * Erase's is drawn the same way, as `kind`.
 */
function coverContent(state, holder, context, kind = DOCK_COVER) {
    const id    = buildModeTool(state);
    const held  = holder ?? strokeHolderFor(state, id);
    if (held == null) return null;

    const ranges = strokeRanges(id);
    return {
        kind,
        heading: buildTool(id).heading,
        ranges,
        holder: held,
        rows: panelRows(ranges, held, context),
        nudges: [],
        actions: draftPending(state) ? [DOCK_ACCEPT, DOCK_CANCEL] : [],
        sections: []
    };
}

/**
 * Free Paint's panel, there from the moment the tool is chosen, as the cover
 * tool's is: the brush is set before the stroke. Its rows are in three
 * sections under the artwork's headings, every one writing the one holder -
 * see `PAINT_SECTIONS` - with `DEFAULT` lit while the brush is the one the
 * tool starts with. With the tool's batch in hand it is that batch's panel
 * too, with the accept and cancel that settle it.
 *
 * `dropping` says the eye dropper is armed, so the panel can show it pressed.
 */
function paintContent(state, holder, context) {
    const id   = buildModeTool(state);
    const held = holder ?? strokeHolderFor(state, id);
    if (held == null) return null;

    const ranges = strokeRanges(id);
    const sections = PAINT_SECTIONS.map(({ id: section, heading, ranges: names }) => {
        const own = Object.fromEntries(names.map(name => [name, ranges[name]]));
        const part = dockSection(section, DOCK_PAINT, heading, own, held, context);
        if (section === 'paint-brush') {
            part.shapes = [{
                row: 'brush',
                tools: [{ ...DOCK_DEFAULT_BRUSH, name: 'Default brush', art: null, live: brushIsDefault(state) }]
            }];
        }
        return part;
    });

    return {
        kind: DOCK_PAINT,
        heading: buildTool(id).heading,
        ranges,
        holder: held,
        rows: [],
        nudges: [],
        actions: draftPending(state) ? [DOCK_ACCEPT, DOCK_CANCEL] : [],
        sections,
        dropping: eyeDropperArmed(state)
    };
}

/**
 * Extrude's panel, headed `EXTRUDE SHAPE`: its seven shapes as tiles in the
 * artwork's rows, the chosen one lit, and under them what the stage the draft
 * is at holds - the chosen shape's own fields while drawing, the height and
 * the flatness while extruding, the two surfaces' colours and their blend
 * after `EDIT EXTRUSION` - narrowed to the surface clicked, once one is - and
 * the one button the stages share, its label and whether it can be pressed
 * read off the stage; see `js/extrude.js`. `size` is the canvas's width,
 * which whether the region covers ground is read on.
 *
 * While drawing, the rows write the next shape's fields and the draft has
 * only `CANCEL` beside the button, since nothing is lifted to keep yet; once
 * it is lifted, `ACCEPT` and `CANCEL` settle it as any draft's do; at the
 * surfaces, `BACK` beside `APPLY` comes back dropping what was changed there.
 * `stage` says which, and `surface` which surface the rows are.
 *
 * At the surfaces each colour row offers the eye dropper, and `dropping`
 * names the row it is armed for, or is false.
 */
function extrudeContent(state, holder, context, size) {
    const stage = extrudeStage(state);
    const chosen = buildExtrudeTool(state);
    const draft = draftPending(state) && state.draft.replaces == null ? buildDraft(state) : null;
    const lifted = draft != null && stage !== EXTRUDE_DRAWING;

    const surfaces = lifted && stage === EXTRUDE_SURFACES;
    const surface = extrudeSurface(state);
    const shapeRanges = extrudeTool(chosen)?.ranges ?? {};
    const names = surfaces ? surfaceRows(surface) : EXTRUDE_STAGE_ROWS[stage];
    const ranges = lifted ? pick(panelRanges(draft), names) : { ...shapeRanges };
    const held = lifted ? holder ?? draftHolderFor(draft) : { config: extrudeValues(state) };

    const actions = [extrudeStageAction(stage, extrudeReady(state, { size }))];
    if (draft != null) actions.push(...(stage === EXTRUDE_DRAWING ? [DOCK_CANCEL] : surfaces ? [EXTRUDE_BACK] : [DOCK_ACCEPT, DOCK_CANCEL]));

    const content = {
        kind: DOCK_EXTRUDE,
        stage,
        surface,
        heading: EXTRUDE_HEADING,
        shapes: extrudeRows().map(({ row, tools }) => ({
            row,
            tools: tools.map(tool => ({
                id: tool.id, label: tool.label, name: extrudeToolName(tool.id), art: extrudeToolArt(tool.id), live: tool.id === chosen
            }))
        })),
        ranges,
        holder: held,
        rows: panelRows(ranges, held, context),
        nudges: [],
        actions,
        sections: []
    };
    if (surfaces) content.dropping = eyeDropperArmed(state) ? state.dropper : false;
    return content;
}

/**
 * Sculpt's panel, headed `SCULPT TERRAIN`: the group's tools as icon cards in
 * folding groups, then the brush, then the chosen tool's own figures.
 *
 * The cards lead the panel because the tile is a group rather than a tool -
 * what a press on the canvas does depends first on which of the group's tools
 * is live, and that choice has to be reachable from the dock as well as from
 * the tile's flyout. One group open at a time, as Insert City's categories
 * are, and pressing the open one shuts it, which brings the brush to the top
 * of the panel for a pilot who has settled on a tool.
 *
 * The rows under them are in two sections and both are generated from declared
 * ranges, as every panel's are - the rows the live tool's gesture shares with
 * every other tool of that gesture, headed `BRUSH` or `REGION` for which it is,
 * and the tool's own under its name, left out for a tool that declares none.
 *
 * The gesture goes into the context so a row can be gated on it, and so does
 * whether the live tool measures the band at its region's edge itself: a pit's
 * wall is its depth over the tangent of its slope, so Dig's `EDGE` would be a
 * second row naming a band its own two rows have already settled. Both are
 * read by `sculptRanges` as well, which is what leaves such a row off the panel
 * rather than drawing it disabled - see the note on the brush's `SPACING`.
 *
 * It is there from the moment the tile is chosen, as the other stroke tools'
 * panels are, because the brush is how the stroke is drawn: the radius is set
 * before the drag, not after it. With a stroke in hand it is that stroke's
 * panel too, with the accept and cancel that settle it - and a stroke in hand
 * is one stroke rather than a batch, so a row stepped reaches the last stroke
 * laid and nothing before it.
 */
function sculptContent(state, holder, context) {
    const chosen = buildSculptTool(state);
    const held = holder ?? { config: sculptValues(state, chosen) };
    const open = buildSculptSection(state);
    const ranges = sculptRanges(chosen);
    const { brush, own } = sculptPanelRows(chosen);
    const ctx = { ...context, gesture: sculptGesture(chosen), edge: sculptEdgeShown(chosen) };

    const sections = sculptGroupCards(chosen).map(group => ({
        id: sculptSection(group.id), kind: DOCK_SCULPT, group: group.id, heading: group.heading,
        folds: true, open: group.id === open, holder: { config: {} }, rows: [],
        shapes: group.id === open ? [{ row: group.id, tools: group.tools.map(tool => ({ ...tool })) }] : []
    }));

    sections.push(dockSection(SCULPT_BRUSH_SECTION, DOCK_SCULPT, sculptRowsHeading(chosen), brush, held, ctx));
    if (Object.keys(own).length > 0) {
        const section = dockSection(SCULPT_TOOL_SECTION, DOCK_SCULPT, sculptToolName(chosen).toUpperCase(), own, held, ctx);
        // Flatten's level taken off the ground, offered whichever row its level
        // comes from: picking is how a pilot gets to the figure, so an answer
        // shown only once the figure was chosen would be an answer nobody could
        // reach.
        //
        // It is the section's own answer, under the two rows it fills, rather
        // than one on the panel's answers bar, because it is offered with
        // nothing in hand and that bar is not. `#build-dock-actions` costs the
        // dock 55px whenever it holds anything, and the narrow rule leaves the
        // dock 136px at 320 x 560 - the shortest window the palette column
        // stands whole on - so a bar carried with nothing in hand left the
        // scrolling fields 18px against the 73px Raise and lower and Smooth
        // leave them, and nothing of this panel could be reached there: not the
        // group's cards, not BRUSH, not Flatten's own two rows, so the tool
        // could not be configured at all on a short phone
        // (`.claude/probe-71-0-dock-room.log`). An answer among the rows
        // scrolls with them and costs them nothing.
        if (chosen === FLATTEN_TOOL) section.actions = [levelPickAction(levelPickArmed(state))];
        sections.push(section);
    }

    const actions = draftPending(state) ? [DOCK_ACCEPT, DOCK_CANCEL] : [];

    return {
        kind: DOCK_SCULPT,
        heading: SCULPT_HEADING,
        ranges,
        holder: held,
        rows: [],
        nudges: [],
        actions,
        sections
    };
}

/** The named ranges of a set, in the order the names come. */
function pick(ranges, names = []) {
    return Object.fromEntries(names.filter(name => name in ranges).map(name => [name, ranges[name]]));
}

/**
 * Insert Runway's panel: the templates as cards, the one chosen lit, and once
 * one is placed and in hand, its rows beneath them - `HEADING`, `LENGTH` and
 * `WIDTH` - with the accept and cancel that settle it. The cards are a choice,
 * of what is placed; the rows are the placement's own, edited as any draft's.
 */
function runwayContent(state, holder, context) {
    const chosen = buildRunwayTemplate(state);
    const draft  = draftPending(state) ? buildDraft(state) : null;
    const held   = draft ? holder ?? draftHolderFor(draft) : { config: {} };
    const ranges = draft ? panelRanges(draft) : {};
    return {
        kind: DOCK_RUNWAY,
        heading: buildTool(buildModeTool(state)).heading,
        shapes: [{
            row: 'templates',
            tools: [
                ...offeredTemplates().map(template => ({
                    id: template.id, label: template.label, name: label(template.id), art: null, live: template.id === chosen
                })),
                ...assetsFor(assetLibrary(state), 'runway').map(asset => assetCard(asset, chosen))
            ]
        }],
        ranges,
        holder: held,
        rows: panelRows(ranges, held, context),
        nudges: [],
        actions: draft ? [DOCK_ACCEPT, DOCK_CANCEL] : [],
        sections: []
    };
}

/**
 * The WORLD section of the SAVE / LOAD dock: the conditions the world is flown
 * in, each as a switch saying whether the world sets it and the value it sets.
 *
 * It sits between the world's name and its assets, under the two file answers,
 * because it is part of what a save writes: the name, the conditions and the
 * models are the three things a file carries that are not ground.
 *
 * A condition's value row is gated shut behind its switch, so a row the world
 * is not setting is drawn disabled - see `WORLD_CONDITION_RANGES`. The status
 * line says what the section does, and reads the hour back as a clock, because
 * a figure of 6.5 is not an hour anybody reads.
 */
function worldConditionsSection(state, context) {
    const values = worldConditionValues(state);
    const holder = { config: values, shades: {}, base: {} };
    const section = dockSection(
        CONDITIONS_SECTION, DOCK_CONDITIONS, 'WORLD', WORLD_CONDITION_RANGES, holder, context
    );
    section.status = { text: conditionsStatus(values) };
    return section;
}

/**
 * What the WORLD section says under its rows: the hour as a clock where the
 * world sets one, and otherwise what the section is for.
 *
 * The hour is the one row whose reading a pilot cannot act on as written -
 * every other condition reads as itself - so the clock goes here rather than
 * into a row kind of its own.
 */
export function conditionsStatus(values) {
    if (values?.setHour === true) return `flown at ${conditionClock(values.hour)} - a condition the world sets outranks the setting`;
    return 'a condition the world sets outranks the pilot\'s setting for this world';
}

/** What a placement is called on the dock: a placed template by its card's name, and an element by its own. */
function placementName(placement) {
    if (isObject(placement)) return prefabById(placement.prefab)?.label ?? 'OBJECT';
    // A sculpt stroke by the tool that drew it, so the outliner reads as the
    // strokes it is: RAISE AND LOWER over SMOOTH over RAISE AND LOWER.
    if (isSculpt(placement)) return sculptTool(placement.tool)?.label ?? 'SCULPT';
    return isGroup(placement) ? runwayTemplate(placement.template)?.label ?? 'RUNWAY' : label(placement.type);
}

/**
 * What each placement is read as in the outliner before it is named: its
 * type's own label, numbered from 1 wherever more than one of that type is
 * listed, so two mountains are MOUNTAIN 1 and MOUNTAIN 2 rather than two rows
 * reading the same word with nothing on either to tell them apart. A type
 * listed once is left unnumbered, since a number says nothing where there is
 * nothing to tell apart.
 *
 * The number is a placeholder and nothing else. Nothing is written into the
 * placement, so a name typed over it replaces the whole of it, and a placement
 * taken out of the middle renumbers the rows after it rather than leaving a
 * gap where it was.
 */
function outlinerLabels(placements) {
    const total = new Map();
    for (const placement of placements) {
        const label = placementName(placement);
        total.set(label, (total.get(label) ?? 0) + 1);
    }

    const seen = new Map();
    return placements.map(placement => {
        const label = placementName(placement);
        if (total.get(label) === 1) return label;
        const at = (seen.get(label) ?? 0) + 1;
        seen.set(label, at);
        return `${label} ${at}`;
    });
}

/**
 * The outliner: every committed placement listed in the order it was drawn,
 * which is the order the ground was composited in, so a reader of the list is
 * reading what is over what.
 *
 * Each entry is a row of four things: a press that selects the placement, its
 * own name - typed over the type's label, which the field shows until there is
 * one - and the two boxes that hide it from the canvas and lock it against
 * Select and Erase.
 *
 * `selectable` is false for a hidden or a locked placement, which is the whole
 * of what those two do to a pick: the row is still the place to show it again
 * or to unlock it, and it does not pick up something that is not on the canvas
 * or has been locked against being picked up.
 *
 * Folded shut it carries its count and no entries, so a canvas with 300
 * placements on it costs a heading until the list is opened.
 */
function outlinerSection(state, open = false) {
    const placements = state?.placements ?? [];
    // Every selected placement is lit, not only the pick: with several
    // selected the list is the one place a pilot can see which they are, and
    // the two boxes on a lit row act on all of them.
    const selected = new Set(selectedIndices(state));
    const labels = open ? outlinerLabels(placements) : [];

    return {
        id: OUTLINER_SECTION,
        kind: DOCK_OUTLINER,
        heading: `${OUTLINER_HEADING} (${placements.length})`,
        holder: null,
        open,
        folds: true,
        rows: [],
        entries: open ? placements.map((placement, index) => ({
            index,
            label: labels[index],
            name: placementNamed(placement, ''),
            hidden: placementHidden(placement),
            locked: placementLocked(placement),
            live: selected.has(index),
            selectable: placementSelectable(state, index),
            limit: PLACEMENT_NAME_LIMIT
        })) : []
    };
}

/** One section of the dock: a heading, the holder its rows write, and the rows - none while it is folded. */
function dockSection(id, kind, heading, ranges, holder, context, open = true) {
    return {
        id, kind, heading, holder, open, folds: false,
        rows: open ? panelRows(ranges, holder, context).map(entry => ({ ...entry, section: id })) : []
    };
}

/**
 * The placements a canvas is drawn from: the environment's own - as the
 * session holds them, so a row stepped on Select's panel is the world
 * changing, and as its preset describes them for a session holding none -
 * then what has been built on it with the edit in hand shown where it stands,
 * so what is on the canvas is what accepting would keep, and a value moved on
 * the panel is the ground moving under it.
 */
export function canvasElements(environment, state) {
    const rows = state?.world?.length > 0 ? worldPlacements(state) : environmentElements(environment, false);
    // The world's own sea level, where it names one, so the canvas shows the
    // sea where the world being built will have it rather than where the
    // canvas's preset put it. It is the one condition that is ground.
    const world = withSeaLevel(rows, buildConditions(state));
    // A hidden placement is left out here and nowhere else: this is what the
    // canvas is drawn from, and `builtWorld` - what a flight and a file are
    // drawn from - keeps it, so hiding is a building aid rather than a change
    // to the world.
    return [...world, ...builtPlacements(state).filter(placement => !placementHidden(placement))];
}
