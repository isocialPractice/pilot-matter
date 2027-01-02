/**
 * The sculpt tool group - the palette tile whose nested tools shape the
 * ground, the flyout they open in, and the folding groups of cards the dock
 * leads with.
 *
 * It is the first tile that is a **group** rather than a tool. The lasso and
 * Extrude both offer tools of their own, but a lasso tool is a shape and an
 * Extrude tool is a shape, and both are chosen on a panel: the tile is the
 * mode and the tools under it are how the mode draws. A sculpt tool is a tool
 * - Raise and lower has nothing to do with Flatten - so it has to be reachable
 * from the palette as well, the way an engine's and a paint program's toolbars
 * nest a group under one button: a mark on the tile's corner, or a long press
 * on it, opens the others beside it, and the tile then shows whichever was
 * chosen last.
 *
 * What a tool *is* - its group, its gesture, its ranges and what its stroke
 * does to the ground - is `js/environment/sculpt.js`, which carries no art and
 * no palette, so the terrain pipeline can read it. This module is the side a
 * pilot sees: the marks, the names, the rows of cards and the two keys that
 * resize the brush.
 */

import { BUILDER_ART } from './build-tools.js';
import { rangeStep, rangePlaces, moveValue } from './properties-panel.js';
import {
    SCULPT_TOOLS, SCULPT_GROUPS, SCULPT_BRUSH_ROWS, SCULPT_REGION_ROWS, SCULPT_REGION_GESTURE, BUILT_SCULPT_TOOLS,
    sculptTool, sculptToolBuilt, sculptRanges, sculptGesture, DEFAULT_SCULPT_TOOL
} from './environment/sculpt.js';

/** What the sculpt panel is headed, in the palette's own voice. */
export const SCULPT_HEADING = 'SCULPT TERRAIN';

/**
 * The mark on the tile's corner that says the tile is a group: a small wedge
 * in the palette's navy, drawn in the repository because the art has none, in
 * the style of the gear that opens the builder's settings.
 *
 * One mark rather than one a group, so the next tile that nests tools carries
 * the same corner and a pilot learns it once.
 */
export const TOOL_FLYOUT_MARK = `${BUILDER_ART}/tool-flyout.svg`;

/** What the corner is called, on its title and its label. */
export const TOOL_FLYOUT_NAME = 'Show the tools in this group';

/**
 * How long a press on the tile has to be held for the flyout to open, in
 * milliseconds.
 *
 * Long enough that a click meant to choose the tile is not read as a hold -
 * a deliberate click is well under a quarter of a second - and short enough
 * that someone holding the tile to see what it does has an answer before they
 * let go. It is the second way in, for a touch screen and for a pilot who
 * never notices the corner; the corner is the first.
 */
export const FLYOUT_HOLD_MS = 400;

/**
 * A nested tool's mark: its own file under `assets/builder/`, named for the
 * tool, drawn as the palette's tiles are.
 *
 * One file a tool rather than a sub-palette cut by `#svgView`, which is how
 * the lasso's ten and Extrude's seven are drawn. Those two are cut from the
 * artwork's own panels, which exist; the artwork draws no sculpt panel, so
 * there is nothing to cut and a mark a tool is the plainer thing to keep.
 */
export function sculptToolArt(id) {
    return sculptTool(id) ? `${BUILDER_ART}/sculpt-${id}.svg` : null;
}

/** A tool's name as a sentence says it: `Raise and lower`. */
export function sculptToolName(id) {
    const label = sculptTool(id)?.label ?? '';
    return label.charAt(0) + label.slice(1).toLowerCase();
}

/**
 * The tools the flyout offers, in the order the groups run: the built ones,
 * each with the mark and the name its tile carries, and the one chosen lit.
 *
 * Only the tools that work, which is the palette's own rule one level down - a
 * tile that does nothing is a row that does nothing with a picture on it - so
 * a tool joins this list in the commit that makes it work and brings its mark
 * with it.
 */
export function sculptFlyoutTools(chosen = DEFAULT_SCULPT_TOOL, built = BUILT_SCULPT_TOOLS) {
    return SCULPT_GROUPS.flatMap(group => SCULPT_TOOLS
        .filter(tool => tool.group === group.id && sculptToolBuilt(tool.id, built))
        .map(tool => Object.freeze({
            id: tool.id,
            label: tool.label,
            name: sculptToolName(tool.id),
            group: group.id,
            art: sculptToolArt(tool.id),
            live: tool.id === chosen
        })));
}

/**
 * The dock's groups of cards: one folding section a group, each holding its
 * built tools as a row of icon cards, and a group with none of them left out
 * entirely - the same answer `lassoRows` gives an empty row.
 */
export function sculptGroupCards(chosen = DEFAULT_SCULPT_TOOL, built = BUILT_SCULPT_TOOLS) {
    return SCULPT_GROUPS
        .map(group => ({
            id: group.id,
            heading: group.heading,
            tools: sculptFlyoutTools(chosen, built).filter(tool => tool.group === group.id)
        }))
        .filter(group => group.tools.length > 0);
}

/** The mark the palette's tile carries: the chosen tool's, so the tile shows what a press would draw with. */
export function sculptTileMark(chosen = DEFAULT_SCULPT_TOOL, built = BUILT_SCULPT_TOOLS) {
    return sculptToolBuilt(chosen, built) ? sculptToolArt(chosen) : sculptToolArt(DEFAULT_SCULPT_TOOL);
}

// --- Picking Flatten's level off the ground ---------------------------------------

/** The id the dock's answer that picks Flatten's level off the ground goes by. */
export const LEVEL_PICK_ACTION = 'sculpt-level-pick';

/**
 * That answer as the dock draws it, saying which of its two states it is in:
 * offering to pick, or armed and waiting for the click that picks.
 *
 * An answer rather than a dropper on the row, which is how Free Paint and an
 * extrusion's surfaces arm theirs. Those two arm a colour, and a colour row is
 * drawn with a swatch and a hex field that a small button sits beside; a level
 * is a figure in a stepped row, which has nowhere to put one. Extrude's stage
 * button already reads its own state back in its label, so an answer that says
 * `PICKING` while it waits is the shape the dock has for this.
 */
export function levelPickAction(armed = false) {
    return { id: LEVEL_PICK_ACTION, label: armed === true ? 'PICKING\u2026' : 'PICK LEVEL' };
}

// --- Walking the flyout's menu ----------------------------------------------------

/**
 * The flyout is a **menu** and its tiles are its items, so it is walked with
 * the keys every menu is walked with rather than tabbed through as a row of
 * buttons.
 *
 * The tile that opens it has said `aria-haspopup="menu"` since 12.15.2026, so
 * a reader told a menu opens from it had been finding a `role="group"` of
 * toggle buttons on the other side of the press. What a menu owes beyond the
 * role is the walking: the arrows and `Home`/`End` move the focus between its
 * items, `Escape` shuts it back to the tile it opened from, and one item at a
 * time is in the tab order - a roving stop, so `Tab` leaves the menu rather
 * than walking it a tile at a time.
 *
 * **What the value describes is the walk, not the layout.** Until 01.02.2027
 * it was justified here as the flyout being drawn as a row, which stopped
 * being true of the drawing on 12.31.2026: at 320 the sheet wraps the fifteen
 * tiles to five across and three down, so a reader who takes the reasoning
 * from this docblock, sees a wrapped grid and follows the inference takes the
 * value off or turns it to `vertical`. Both are the same mistake - `menu`
 * defaults to `vertical`, so a removal states the second of them - and
 * `syncFlyout` in `js/main.js` carries the widths that were read and the roles
 * that were weighed before the value was left where it is.
 *
 * `horizontal` is true of the walk at every width: all four arrows step one
 * item in `BUILT_SCULPT_TOOLS` order, so `ArrowRight` reaches the item after -
 * the tile to its right everywhere but at the end of a line - while `vertical`
 * would promise `ArrowDown` reaches the tile beneath, five items on in a row
 * of five, which is not what the key does. Both axes are answered all the
 * same: a menu that ignored `ArrowDown` because it happened to be laid out
 * sideways would be a menu that works only for whoever read the orientation,
 * and the four keys have one meaning between them here - the item before, or
 * the item after.
 */
export const FLYOUT_MENU_ORIENTATION = 'horizontal';

/** The keys that step to the next item, and the ones that step to the one before. */
const FLYOUT_NEXT_KEYS = Object.freeze(['ArrowRight', 'ArrowDown']);
const FLYOUT_BACK_KEYS = Object.freeze(['ArrowLeft', 'ArrowUp']);

/**
 * Which of the menu's items a key moves the focus to, or null for a key the
 * menu does not walk on: `at` is the item the focus is on now, `count` how many
 * there are.
 *
 * **The walk wraps**, as a menu's does: the last item's `ArrowRight` is the
 * first item, so a reader holding one arrow reaches every tool without having
 * to know which end they started at.
 *
 * `at` outside the menu - nothing in it focused, which is what a press read
 * before the focus has been moved in reports - is answered from the end the key
 * comes from: the first item for a key that steps forward and the last for one
 * that steps back. Read as `-1` and stepped, the key that steps back would
 * answer the item before the last rather than the last.
 *
 * Pure, so what the keys come to is read in Node. The focus itself, and the
 * roving tab stop that follows it, are the page's.
 */
export function flyoutMenuStep(code, at = -1, count = 0) {
    if (!(count > 0)) return null;
    const from = at >= 0 && at < count ? at : -1;
    if (FLYOUT_NEXT_KEYS.includes(code)) return from < 0 ? 0 : (from + 1) % count;
    if (FLYOUT_BACK_KEYS.includes(code)) return from < 0 ? count - 1 : (from + count - 1) % count;
    if (code === 'Home') return 0;
    if (code === 'End') return count - 1;
    return null;
}

// --- The two keys that resize the brush -------------------------------------------

/**
 * The keys a tool's reach is resized with: `[` and `]` step the brush's radius,
 * or a region's band, and the same two with `shift` step the strength.
 *
 * The brackets because every paint program and every engine puts the brush
 * size on them, and because the builder's tool keys are letters and digits -
 * see `TOOL_KEY_POOL` - so neither bracket is a tool's and neither can become
 * one.
 */
export const BRUSH_KEY_SMALLER = 'BracketLeft';
export const BRUSH_KEY_LARGER  = 'BracketRight';

/**
 * The same two with `shift`, as the control list spells a combination: they
 * step the strength rather than the radius.
 */
export const BRUSH_STRENGTH_COMBOS = Object.freeze([
    Object.freeze({ code: BRUSH_KEY_SMALLER, shift: true }),
    Object.freeze({ code: BRUSH_KEY_LARGER,  shift: true })
]);

/**
 * What a press on one of the brackets steps, or null for any other key: the
 * row it moves, and which way, as one of the range's own steps.
 *
 * The step is the range's rather than a figure of its own, so a bracket moves
 * the brush by exactly what a press on the panel's own spinner moves it by,
 * and the two readings never disagree.
 *
 * `gesture` is the live tool's, and it is what the bare brackets point at: a
 * brush's `RADIUS`, and a region's `EDGE`, which stands in the same place on
 * its panel and is the same kind of figure - how far the tool reaches. The
 * three region tools that measure their own band carry no `EDGE` row, and the
 * press reaches a row they do not have: `stepSculptBrush` answers null for it,
 * which is the same answer it gives a row already at the end of its range, so
 * the key is still the tool's and still swallowed.
 */
export function brushKeyStep(code, { shiftKey = false, ctrlKey = false, metaKey = false, altKey = false } = {}, gesture = 'brush') {
    if (ctrlKey || metaKey || altKey) return null;
    if (code !== BRUSH_KEY_SMALLER && code !== BRUSH_KEY_LARGER) return null;
    return {
        name: shiftKey ? 'strength' : gesture === SCULPT_REGION_GESTURE ? 'edge' : 'radius',
        step: code === BRUSH_KEY_LARGER ? 1 : -1
    };
}

/**
 * A tool's rows stepped: the values it holds with one row moved by `step` of
 * its own steps, held to what the range allows and put back on the range's own
 * scale. Null where nothing moved, which is a row already at the end of its
 * range and a row the tool does not carry.
 *
 * The range is read off the tool rather than off the brush, because the rows
 * the brackets reach are not the same two for every tool - a region tool has
 * no radius and three of them have no band of their own either.
 */
export function stepSculptBrush(values = {}, name, step = 0, id = DEFAULT_SCULPT_TOOL) {
    const range = sculptRanges(id)[name];
    // The rows the brackets name are the ones the tool holds as numbers. A
    // choice is stepped along a list rather than along a range, so handing
    // `falloff` to `moveValue` answers NaN and writes it - which is a brush
    // with no profile at all, from a key that was never pointed at it.
    if (range?.kind !== 'scalar' || !step) return null;

    const held = Number(values?.[name]);
    const from = Number.isFinite(held) ? held : range.default;
    const next = moveValue(from, step * rangeStep(range), range.low, range.high, rangePlaces(range));
    return next === from ? null : { ...values, [name]: next };
}

/**
 * The rows a sculpt tool's panel draws, in order: the ones its gesture is
 * drawn with, then the tool's own.
 *
 * Named here rather than read off `sculptRanges` so the panel can draw the two
 * as what they are - the rows every tool of a gesture shares, and the figures
 * of the tool chosen - and so a tool that declares a range under one of the
 * shared names does not quietly take the shared row's place. Both gestures'
 * names are read, not only the live one's, which is what makes that guard hold
 * either way round: a brush tool declaring a `shape` is as much a mistake as
 * one declaring a `radius`.
 */
export function sculptPanelRows(id) {
    const ranges = sculptRanges(id);
    const shared = [...SCULPT_BRUSH_ROWS, ...SCULPT_REGION_ROWS];
    const entries = Object.entries(ranges);
    // Split in the order `sculptRanges` declared them rather than in the order
    // the two lists happen to run, so a region's `SHAPE` leads its section the
    // way the brush's `RADIUS` leads one - see `regionRanges`.
    const brush = Object.fromEntries(entries.filter(([name]) => shared.includes(name)));
    const own = Object.fromEntries(entries.filter(([name]) => !shared.includes(name)));
    return { brush, own };
}

/**
 * What the section holding those shared rows is headed: the brush for a tool
 * drawn with one, and the region for a tool drawn by a drag that spans one.
 *
 * The section keeps its id either way - it is where the panel's answers are
 * routed - and only the heading moves, because a pilot reading `BRUSH` over a
 * `SHAPE` row is reading the wrong word for the thing in front of them.
 */
export function sculptRowsHeading(id) {
    return sculptGesture(id) === SCULPT_REGION_GESTURE ? 'REGION' : 'BRUSH';
}
