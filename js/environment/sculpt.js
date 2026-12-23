/**
 * Sculpt - a stroke that moves the ground under it rather than laying
 * something on it.
 *
 * Sculpt is not an element. It writes no colour and lays no cover: a sculpt
 * placement is a tool, the path or region its gesture drew, the brush it was
 * drawn with and the tool's own configuration, and what it does is add to or
 * take from `field.height` wherever its region reaches. So it is applied after
 * every element has drawn the ground and before anything stands on that ground
 * - see `buildEnvironment` - which is what makes a building stand on the
 * sculpted ground rather than on the ground as it was before the stroke.
 *
 * **Every stroke is a placement.** The cover tool, Free Paint and Erase gather
 * their strokes into one batch, because a second pass over the same ground lays
 * the same grass: the batch's region is the union of its strokes and the weight
 * at a point is the strongest of them. A sculpt brush is the opposite - a
 * second pass over the same ground raises it again - so a batch would lose
 * every pass after the first. One stroke, one placement, replayed in the order
 * they were drawn.
 *
 * Pure module with no DOM or Three.js dependency, so the brush's profile and
 * what a stroke does to the ground can be unit tested in Node.
 */

import { scalar, choice, resolveConfig, fieldX, fieldZ, sampleHeight, wrapOffset, DEFAULT_SIZE, DEFAULT_SEGMENTS } from './elements.js';
import { footprintSampler, isFootprint, framePoint, FEATHER_PROFILES, FEATHER_SHARE } from './footprints.js';
import { fbm } from '../terrain-math.js';

/** The type a sculpt stroke is placed as. Not in the registry, and never applied as an element. */
export const SCULPT_TYPE = 'sculpt';

/**
 * How the ground is sampled under the bundled field: one vertex every 80
 * units. Two rows of `SCULPT_BRUSH` are floored at it - the **radius**, under
 * which the brush reaches no vertex at full strength, and the step
 * `sculptSpacing` walks a path in, under which a reading costs a ray cast and
 * moves the stroke's region by less than a vertex. The falloff band is not: it
 * is a share of the radius, because the region vocabulary holds every feather
 * to half its reach and a band floored at the sampling would be clipped back
 * to that half the moment the stroke became a region. See `sculptRings`.
 *
 * Read here rather than assumed, so a field sampled differently moves the
 * figure rather than leaving an 80 written somewhere in words.
 */
export const GROUND_STEP = DEFAULT_SIZE / DEFAULT_SEGMENTS;

/**
 * The brush's profile: which curve its weight falls along from the inner ring
 * to its reach, and so how the two rings drawn under the pointer read.
 *
 * The four are the landscape brushes every engine offers, under their own
 * names, and they are the region vocabulary's feather profiles - see
 * `FEATHER_PROFILES` - so the ground a stroke moves, the outline Select traces
 * round it and the region a lasso clips it to all fall along the one curve.
 */
export const SCULPT_FALLOFFS = FEATHER_PROFILES;

/**
 * The share of the radius that stands at full strength, which is where the
 * falloff starts and so the inner of the two rings.
 *
 * A half, which is not a choice: `FEATHER_SHARE` holds a region's feather to
 * half its reach, past which the region has no point at full weight left at
 * all. So the falloff band is the outer half of the brush whatever profile it
 * is drawn with, and the profiles differ in the curve across that band rather
 * than in where it begins.
 */
export const SCULPT_FULL_SHARE = 1 - FEATHER_SHARE;

/**
 * The brush, which is every sculpt tool's first rows and is written into the
 * stroke it lays, so a stroke picked by Select reads back the brush it was
 * made with and stepping a row sculpts the ground under it again.
 *
 * - `radius` is the brush's reach, in **world units** rather than in screen
 *   pixels. The cover tool's stamp and Free Paint's are in pixels because what
 *   they lay is as wide as it looked on the glass; a landscape brush is a size
 *   on the ground, and a radius that changed with the camera could not be read
 *   back off a stroke at all. It is held to one sample of the ground at its
 *   lowest: narrower than that and the brush reaches no vertex at full
 *   strength, so the stroke it lays is a stroke that does nothing. The falloff
 *   band carries no such floor - it is a share of the radius rather than a
 *   width in cells, for the reason `sculptRings` gives - while `spacing` is
 *   floored at the sampling as the radius is, by `sculptSpacing`.
 * - `strength` is how much of the tool's own figure a pass applies, from
 *   nothing to the whole of it. A pen's pressure scales it at the press, where
 *   the pointer reports one.
 * - `falloff` is which of the four curves the brush falls along.
 * - `spacing` is how far the brush travels between readings of the ground, as
 *   a share of its radius: at 1 the readings are a radius apart, which is where
 *   consecutive stamps just overlap, and below it the path is followed more
 *   closely. It is not allowed above 1, where the stamps would separate and the
 *   stroke would be a row of dabs rather than the swathe its region describes.
 *   It is gated on the gesture: a tool drawn by a click, a line, a region or a
 *   pick has no path to space readings along, so the row is drawn there and
 *   not live, keeping whatever it held for the next brush tool.
 */
export const SCULPT_BRUSH = Object.freeze({
    radius:   Object.freeze(scalar(GROUND_STEP, 4000, 400, { slider: true })),
    strength: Object.freeze(scalar(0, 1, 0.5, { percent: true })),
    falloff:  Object.freeze(choice(SCULPT_FALLOFFS, 'smooth')),
    spacing:  Object.freeze(scalar(0.05, 1, 0.25, { percent: true, when: { 'ctx.gesture': 'brush' } }))
});

/** The rows of the brush, in the order the panel draws them. */
export const SCULPT_BRUSH_ROWS = Object.freeze(Object.keys(SCULPT_BRUSH));

/**
 * The groups the tools are sorted into on the dock, in the order the panel
 * folds them: what moves the ground's shape, what cuts into it, what weathers
 * it, and what fills a whole region at once.
 */
export const SCULPT_GROUPS = Object.freeze([
    Object.freeze({ id: 'shape',   heading: 'SHAPE' }),
    Object.freeze({ id: 'carve',   heading: 'CARVE' }),
    Object.freeze({ id: 'weather', heading: 'WEATHER' }),
    Object.freeze({ id: 'region',  heading: 'REGION' })
]);

/**
 * The gestures a sculpt tool is worked with. Only `brush` is read today - the
 * tools that want the others are declared and not built - and each is declared
 * here so a tool says which it is rather than the code asking what it is
 * called.
 */
export const SCULPT_GESTURES = Object.freeze(['brush', 'path', 'region', 'click', 'line', 'pick']);

/**
 * Where Flatten takes the one height it levels to: the ground under the
 * stroke's first point, or the figure on its own row.
 *
 * `stroke` is the default because it is the gesture's own answer - the pilot
 * points at the ground they want kept and drags away from it, which is how
 * every engine's flatten tool opens - and because it needs nothing read off a
 * panel to work. `figure` is the row below it, filled by typing a height or by
 * picking one off the ground, and the two are one field rather than two so a
 * height picked can be read and stepped afterwards.
 *
 * The ground under the first point is read **as the stroke is drawn onto the
 * field**, tile by tile, rather than once and written into the placement. Every
 * tile of the endless world has different ground under the same canvas
 * coordinate - which is what `footprintSettles` exists for among the elements -
 * so a level carried from the canvas would flatten one tile to its own ground
 * and the eight around it to ground they do not have.
 */
export const FLATTEN_LEVELS = Object.freeze(['stroke', 'figure']);

/**
 * Every tool the group offers, in the order the roadmap works them, each with
 * the name its card carries, the group it folds under, the gesture it is drawn
 * with, and the ranges of its own that follow the brush's on the panel.
 *
 * A tool declares its ranges in the commit that builds it, as a palette tool
 * declares its element: an unbuilt tool has none, and nothing restates them
 * anywhere else, so a tool built later brings its rows with it.
 */
export const SCULPT_TOOLS = Object.freeze([
    {
        id: 'raise', label: 'RAISE AND LOWER', group: 'shape', gesture: 'brush',
        ranges: Object.freeze({
            // How far the ground moves under the middle of the brush at full
            // strength, in world units. The one figure Raise and lower has,
            // and the one every tool after it is measured against.
            height: Object.freeze(scalar(10, 2000, 200, { slider: true }))
        })
    },
    // Smooth declares nothing of its own, and that is the whole tool rather
    // than a tool with its figures left out: what it does is average the ground
    // toward its neighbours, which the brush's own radius, strength, falloff
    // and spacing already say everything about. It is the arithmetic `Shift`
    // reaches from any other tool, under a card of its own.
    { id: 'smooth',    label: 'SMOOTH',          group: 'shape',   gesture: 'brush'  },
    {
        id: 'flatten', label: 'FLATTEN', group: 'shape', gesture: 'brush',
        ranges: Object.freeze({
            levelFrom: Object.freeze(choice(FLATTEN_LEVELS, 'stroke')),
            // The height the ground is levelled to, in world units. The bounds
            // are the extrusion element's own `level` - the one other range in
            // the project that is a height the ground is levelled to - so a
            // figure that can be typed into one can be typed into the other.
            level: Object.freeze(scalar(-2000, 4000, 0, { slider: true, when: { levelFrom: 'figure' } }))
        })
    },
    { id: 'slope',     label: 'SLOPE',           group: 'shape',   gesture: 'line'   },
    {
        id: 'terrace', label: 'TERRACE', group: 'shape', gesture: 'brush',
        ranges: Object.freeze({
            // How tall one bench is, in world units. Raise and lower's own
            // bounds, because the two figures are the same kind of thing - a
            // distance the ground moves vertically - so a figure that can be
            // typed into one can be typed into the other.
            bench: Object.freeze(scalar(10, 2000, 200, { slider: true })),
            // Soft contours at nothing and cut steps at the whole of it, which
            // is the share of a bench the ground is left to climb across. See
            // `terraceGround` for what the two ends come to.
            sharpness: Object.freeze(scalar(0, 1, 0.6, { percent: true }))
        })
    },
    {
        id: 'pinch', label: 'PINCH AND SHARPEN', group: 'shape', gesture: 'brush',
        ranges: Object.freeze({
            // How far past its neighbours a vertex is pushed, as a multiple of
            // how far it already stands from the mean of its four neighbours:
            // at 1 a crest doubles its stand over that mean, and the figure
            // goes above 1 because that is the whole point of the tool - a crag
            // no amount of smoothing run backwards at a strength would reach.
            sharpen: Object.freeze(scalar(0.1, 4, 1, { slider: true }))
        })
    },
    // Smudge declares nothing of its own, as Smooth does, and for the same
    // reason: what it does is carry the ground under the stroke's first point
    // along the stroke, and the path, the brush's reach and the strength the
    // carried ground is blended in at already say all of that. A figure for how
    // far the drag persists would be a second spelling of the path's length.
    { id: 'smudge',    label: 'SMUDGE',          group: 'shape',   gesture: 'brush'  },
    { id: 'dig',       label: 'DIG',             group: 'carve',   gesture: 'region' },
    { id: 'canyon',    label: 'CANYON',          group: 'carve',   gesture: 'path'   },
    { id: 'ridge',     label: 'RIDGE',           group: 'carve',   gesture: 'path'   },
    { id: 'cliff',     label: 'CLIFF',           group: 'carve',   gesture: 'line'   },
    { id: 'river-bed', label: 'RIVER BED',       group: 'carve',   gesture: 'path'   },
    { id: 'crater',    label: 'CRATER',          group: 'carve',   gesture: 'click'  },
    {
        id: 'noise', label: 'NOISE', group: 'weather', gesture: 'brush',
        ranges: Object.freeze({
            // How wide the noise's largest feature is, in world units. Floored
            // at one sample of the ground, under which the lattice is finer
            // than the field can draw and the roughening reads as dirt on the
            // vertices rather than as weathering; ceilinged at the brush's own,
            // past which one stroke is less than a cell of it.
            scale: Object.freeze(scalar(GROUND_STEP, 4000, 400, { slider: true })),
            // How many octaves are summed. Each halves the amplitude and
            // raises the frequency, so the first says where the ground rises
            // and the last says how gritty it is up close.
            octaves: Object.freeze({ ...scalar(1, 8, 4), step: 1 }),
            // How far the ground moves at the loudest point of the noise, up or
            // down - the noise is centred, so a stroke adds no height to the
            // ground on average and leaves what it passes over where it was.
            height: Object.freeze(scalar(1, 600, 60, { slider: true })),
            // Which noise. The same seed over the same ground is the same
            // roughening, which is what lets a stroke be read back out of a
            // file and drawn again exactly as it was.
            seed: Object.freeze({ ...scalar(0, 9999, 1), step: 1 })
        })
    },
    {
        id: 'thermal', label: 'THERMAL EROSION', group: 'weather', gesture: 'brush',
        ranges: Object.freeze({
            // The angle a loose slope comes to rest at, in degrees: dry sand
            // rests at about 34 and scree at about 37, and the bounds take in
            // the near-flat ground a dry lake bed settles to and the slope only
            // rock holds.
            repose: Object.freeze(scalar(5, 60, 34, { slider: true })),
            // How many times the slumping is run. One pass moves material off
            // every slope past the angle; the ground it lands on may then be
            // past it in turn, so a slope several vertices long needs a pass
            // for each of them to come to rest the whole way down.
            passes: Object.freeze({ ...scalar(1, 20, 5), step: 1 })
        })
    },
    { id: 'hydraulic', label: 'HYDRAULIC EROSION', group: 'weather', gesture: 'region' },
    { id: 'dunes',     label: 'DUNES',           group: 'weather', gesture: 'region' },
    { id: 'hills',     label: 'HILLS',           group: 'region',  gesture: 'region' },
    { id: 'plateau',   label: 'PLATEAU',         group: 'region',  gesture: 'region' },
    { id: 'coastline', label: 'COASTLINE',       group: 'region',  gesture: 'region' },
    { id: 'stamps',    label: 'STAMPS',          group: 'region',  gesture: 'click'  },
    { id: 'grade',     label: 'GRADE TO A ROAD', group: 'region',  gesture: 'pick'   },
    { id: 'copy',      label: 'COPY GROUND',     group: 'region',  gesture: 'region' }
].map(tool => Object.freeze({ ranges: Object.freeze({}), ...tool })));

/** The tool the group starts on, and the one every other is measured against. */
export const DEFAULT_SCULPT_TOOL = 'raise';

/**
 * Flatten, by its id - the one tool so far whose panel is reached from outside
 * the group: the dock offers to pick its level off the ground, and the session
 * arms a picker for it. Named here so neither restates the string.
 *
 * Three places in this module write the string, and the reason is a different
 * one for each of them:
 *
 *   - The tool's own `id` on `SCULPT_TOOLS` above. It is declared before this
 *     line and so cannot read it - that one is forced.
 *   - `BUILT_SCULPT_TOOLS` below. It is declared *after* this line and could
 *     read it: a `const` already initialized has no dead zone left, so
 *     `Object.freeze(['raise', 'smooth', FLATTEN_TOOL])` evaluates there. It
 *     keeps the literal by choice, because that list is a row of ids that read
 *     alike - `'raise'` stands in it as a literal too, beside the
 *     `DEFAULT_SCULPT_TOOL` declared for it just above - and naming one of the
 *     three would read as though Flatten were the special one in that list.
 *     What makes it special is being reached from outside this module, which
 *     is this constant's whole subject.
 *   - This declaration itself.
 *
 * Everywhere else reads it from here, which a test in `test/sculpt.test.js`
 * holds by counting the writes - at three, for the three above. This docstring
 * has been wrong twice: it once said the two places outside the group both read
 * the constant while `takeLevelPick` read `sculptRanges('flatten')`, and then
 * that the built list was declared first and could not read it at all.
 */
export const FLATTEN_TOOL = 'flatten';

/**
 * The tools that work today. A tool joins this list in the commit that makes
 * it work, exactly as a palette tool joins `BUILT_TOOLS`, so the flyout and
 * the dock never offer a card that does nothing.
 */
export const BUILT_SCULPT_TOOLS = Object.freeze([
    'raise', 'smooth', 'flatten', 'terrace', 'pinch', 'smudge', 'noise', 'thermal'
]);

export const SCULPT_TOOL_IDS = Object.freeze(SCULPT_TOOLS.map(tool => tool.id));

/** One of the tools by its id, or null. */
export function sculptTool(id) {
    return SCULPT_TOOLS.find(tool => tool.id === id) ?? null;
}

/** True for one of the group's tools, built or not. */
export function isSculptToolId(id) {
    return SCULPT_TOOL_IDS.includes(id);
}

/** True for a tool that works, which is a tool the flyout and the dock draw. */
export function sculptToolBuilt(id, built = BUILT_SCULPT_TOOLS) {
    return isSculptToolId(id) && built.includes(id);
}

/** The gesture a tool is drawn with, or null for a name that is no tool. */
export function sculptGesture(id) {
    return sculptTool(id)?.gesture ?? null;
}

/**
 * The ranges a tool is configured through: the brush, then whatever the tool
 * declares of its own. Empty for a name that is no tool, so a panel pointed at
 * one draws nothing rather than drawing the brush alone.
 */
export function sculptRanges(id) {
    const tool = sculptTool(id);
    return tool ? { ...SCULPT_BRUSH, ...tool.ranges } : {};
}

/** True for a sculpt stroke. */
export function isSculpt(placement) {
    return placement?.type === SCULPT_TYPE;
}

/**
 * A sculpt stroke's configuration, filled in: the brush and the tool's own
 * ranges resolved against their declarations, with the radius held to one
 * sample of the ground, and the two the modifier keys write rather than any
 * panel row - `invert`, which `Ctrl` holds, and `smooth`, which `Shift` holds.
 */
export function sculptConfig(placement) {
    const config = placement?.config ?? {};
    const resolved = resolveConfig({ ranges: sculptRanges(placement?.tool) }, config);
    return {
        ...resolved,
        radius: Math.max(Number(resolved.radius) || GROUND_STEP, GROUND_STEP),
        invert: config.invert === true,
        smooth: config.smooth === true
    };
}

/**
 * The two rings drawn on the ground under the pointer, in world units: the
 * brush's reach, and where its falloff starts.
 *
 * The band between them is the outer `FEATHER_SHARE` of the reach and nothing
 * else, so the inner ring stands at `SCULPT_FULL_SHARE` of it. That share is
 * the hold the region vocabulary puts on every region's feather, past which
 * the region has no point at full weight left at all - `feather` in
 * `js/environment/footprints.js` applies the same half to the stroke's own
 * footprint. **Applying it here as well as in the region is the whole point of
 * this function**: without it the rings a pilot reads would say a 100 unit
 * brush is all falloff while the stroke it lays is half of it at full strength,
 * and nothing on screen would say which was true.
 *
 * It carries **no floor** of the sampling's own feather - `featherFor`'s two
 * cells, 160 units - and that is settled rather than overlooked. Such a floor
 * would be the brush's weight measured against the sampling rather than against
 * its own width, which reads well and cannot be had: below 320 units it asks
 * for more band than the reach has to give, and a footprint handed the wider
 * band is clipped straight back to this half by `feather`, so the rings would
 * draw one brush while the stroke laid another - which is the one thing this
 * function exists to prevent. The floor was written here as a `max` whose first
 * term was the `min`'s own ceiling, so it never widened a band at any radius;
 * the arithmetic has gone with the claim.
 */
export function sculptRings(radius = SCULPT_BRUSH.radius.default) {
    const reach = Math.max(Number(radius) || GROUND_STEP, GROUND_STEP);
    return { reach, full: reach * SCULPT_FULL_SHARE };
}

/**
 * The stamp a sculpt stroke is swept with, in world units: a disc of the
 * brush's radius, falling along the brush's profile across the band
 * `sculptRings` measures, so the stroke laid is the stroke the two rings drew.
 */
export function sculptStamp(config = {}) {
    const { reach, full } = sculptRings(config.radius);
    return {
        width: reach * 2,
        depth: reach * 2,
        corner: reach,
        feather: reach - full,
        profile: SCULPT_FALLOFFS.includes(config.falloff) ? config.falloff : SCULPT_BRUSH.falloff.default
    };
}

/**
 * How far the pointer travels between readings of the ground, in world units:
 * the spacing as a share of the radius, and never less than one sample of the
 * ground - a reading every few units costs a ray cast and moves the stroke's
 * region by less than a vertex.
 *
 * A distance on the ground rather than on the glass, as the radius is and for
 * the same reason, so `strokeStep` is what turns it into the screen pixels a
 * drag is gathered by, at the scale under the press. That is the whole of the
 * row: a stroke gathered by the camera instead is as coarse as the zoom makes
 * it, which is what Smudge's ribbing came of.
 */
export function sculptSpacing(config = {}) {
    const { reach } = sculptRings(config.radius);
    const share = Number(config.spacing);
    const step = reach * (Number.isFinite(share) && share > 0 ? share : SCULPT_BRUSH.spacing.default);
    return Math.max(step, GROUND_STEP);
}

/**
 * The stroke a drag over the ground comes to: its points as a swathe of the
 * brush's stamp, in the canvas's frame and to the whole unit, so the same drag
 * is the same stroke written down. Null for a drag that describes no region.
 */
export function sculptStroke(points = [], config = {}) {
    const stamp = sculptStamp(config);
    const stroke = {
        kind: 'stroke',
        // `|| 0` so a point a hair west of the middle is written 0, not -0.
        points: (points ?? []).map(([x, z]) => [Math.round(x) || 0, Math.round(z) || 0]),
        stamp: { width: stamp.width, depth: stamp.depth, corner: stamp.corner },
        feather: stamp.feather,
        profile: stamp.profile
    };
    return isFootprint(stroke) ? stroke : null;
}

/**
 * The same stroke drawn again with a brush that has been stepped since: its
 * points kept, its stamp, feather and profile worked out from the
 * configuration now. Null for a placement carrying no stroke of its own.
 *
 * This is what lets a stroke picked by Select be sculpted again from its rows:
 * the radius and the falloff are the region's shape, so stepping either has to
 * rewrite the region rather than only the figure beside it.
 *
 * A stroke set down in a frame is drawn again inside that frame, so whatever
 * the gumball has done to it - moved, turned, stretched - survives the brush
 * being stepped. The points are the frame's own and do not move, and a swathe
 * widened about them keeps the middle its square had, so the frame still
 * stands where the stroke stands.
 */
export function reshapeSculpt(footprint, config = {}) {
    const points = sculptPoints(footprint);
    if (points == null) return null;

    const stroke = sculptStroke(points, config);
    if (stroke == null) return null;
    return footprint?.kind === 'placed' ? { ...footprint, of: stroke } : stroke;
}

/** The ground points a sculpt stroke was drawn over, or null for anything that is not one. */
export function sculptPoints(footprint) {
    const stroke = footprint?.kind === 'placed' ? footprint.of : footprint;
    return stroke?.kind === 'stroke' && Array.isArray(stroke.points) ? stroke.points : null;
}

/**
 * Where a stroke was begun, in the canvas's frame: its first point taken out of
 * whatever frame it was set down in, so a stroke the gumball has moved, turned
 * or stretched answers where it begins **now** rather than where it was drawn.
 * Null for a footprint carrying no stroke, and for one whose points are empty.
 *
 * The first point rather than the middle of the frame, because that is the
 * point a pilot aimed at: a flatten stroke opens where the pointer went down
 * and drags away from it, and the middle of the swathe is wherever the drag
 * happened to end up.
 */
export function sculptFirstPoint(footprint) {
    const points = sculptPoints(footprint);
    return points == null ? null : canvasPoint(footprint, points[0]);
}

/**
 * Every point of a stroke in the canvas's frame, for a tool that has to read
 * the path itself rather than only where it began - Smudge, which carries the
 * ground along it. Null for a footprint carrying no stroke, and for one whose
 * points are all unreadable.
 *
 * A point that is no point is left out rather than answered as null in place,
 * so a caller walks a path of points and never a path with holes in it. The
 * first point is still `sculptFirstPoint`'s, which keeps its own guard: a
 * stroke whose first point is unreadable says it begins nowhere rather than
 * saying it begins at its second point.
 */
export function sculptCanvasPoints(footprint) {
    const points = sculptPoints(footprint);
    if (points == null) return null;
    const taken = points.map(point => canvasPoint(footprint, point)).filter(point => point != null);
    return taken.length > 0 ? taken : null;
}

/** One of a stroke's points taken out of whatever frame it was set down in, or null for a point that is no point. */
function canvasPoint(footprint, point) {
    if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) return null;
    return footprint?.kind === 'placed' ? framePoint(footprint, point) : [point[0], point[1]];
}

// --- What a stroke does to the ground ---------------------------------------------

/**
 * The strength a pass is applied at: the brush's strength, scaled by the pen's
 * pressure where the pointer reports one. A mouse reports 0.5 while it is
 * down, and a pen that reports nothing at all reads as a full press, so only a
 * pointer that says it is a pen scales anything.
 */
export function pressedStrength(strength, { type = 'mouse', pressure = 0 } = {}) {
    const held = Math.min(Math.max(Number(strength) || 0, 0), 1);
    if (type !== 'pen') return held;
    const reported = Number(pressure);
    return held * (Number.isFinite(reported) && reported > 0 ? Math.min(reported, 1) : 1);
}

/**
 * The one height a Flatten stroke levels the ground to on this field: the
 * figure on its own row, or the ground under the stroke's first point - read
 * from the field as it stands, before the stroke has moved any of it.
 *
 * Sampled between the vertices rather than at the nearest one, so the level is
 * the ground the pointer was actually over: at the default sampling a vertex is
 * 80 units away, which on a hillside is a reading tens of units out from where
 * the pilot aimed.
 *
 * Falls back to the figure where there is no first point to read - a stroke
 * whose footprint carries none - so a stroke that cannot say where it began
 * still levels to something declared rather than to nothing.
 *
 * Read at the repeat of the canvas the point falls on, as the region itself is.
 * The gumball wraps the frame's middle back onto the canvas and leaves the
 * frame's own points where they are, so a stroke as wide as the canvas carried
 * over a seam has a first point past the edge - ground the field has none of,
 * which `sampleHeight` answers 0 for. The region is still weighed there, one
 * repeat over, so the level is read one repeat over too; otherwise such a
 * stroke levels the ground it reaches to sea level rather than to the ground
 * it begins on.
 */
export function flattenLevel(field, placement) {
    const config = sculptConfig(placement);
    const figure = Number(config.level) || 0;
    if (config.levelFrom === 'figure') return figure;

    const first = sculptFirstPoint(placement?.footprint);
    if (first == null) return figure;
    const x = wrapOffset(first[0], field.size);
    const z = wrapOffset(first[1], field.size);
    return sampleHeight(field, x + field.originX, z + field.originZ);
}

/**
 * Draws one sculpt stroke onto a field: the ground moved wherever the stroke's
 * region reaches, by the weight there.
 *
 * Read in the canvas's frame and repeated a field width apart, as every
 * footprinted placement is, so a stroke drawn over an edge of the canvas
 * carries on across the opposite one. A `clip` - the selection a stroke was
 * drawn inside - is multiplied in, so a stroke clipped at a lasso's edge moves
 * the ground only where it was allowed to.
 *
 * A stroke of a tool that is not built moves nothing **of its own**, which is
 * the same answer the palette gives a tile that does not work. The smoothing is
 * the exception, and it is the brush's rather than the tool's: `shift` smooths
 * from any of the group's tools, built or not, so a stroke carrying `smooth`
 * moves the ground whatever tool it names and only the tool's own arithmetic is
 * held behind `BUILT_SCULPT_TOOLS`.
 *
 * What a built tool does with the weights is read off `SCULPT_PASSES` rather
 * than asked for by name, so a tool built later adds a line to that table
 * instead of a branch here - and a tool put on `BUILT_SCULPT_TOOLS` before its
 * pass is written lays a stroke that moves nothing, rather than stopping the
 * world being drawn.
 *
 * Returns how many vertices it moved, which is only ever of interest to a test.
 */
export function applySculpt(field, placement, built = BUILT_SCULPT_TOOLS) {
    if (!isSculpt(placement) || !isFootprint(placement?.footprint)) return 0;

    const config = sculptConfig(placement);
    const smoothing = config.smooth === true;
    if (!smoothing && !sculptToolBuilt(placement.tool, built)) return 0;

    const region = footprintSampler(placement.footprint, field.size);
    const clip   = isFootprint(placement.clip) ? footprintSampler(placement.clip, field.size) : null;

    const weights = new Float32Array(field.count);
    let moved = 0;
    for (let i = 0; i < field.count; i++) {
        const x = fieldX(field, i) - field.originX;
        const z = fieldZ(field, i) - field.originZ;
        const weight = region(x, z) * (clip ? clip(x, z) : 1);
        weights[i] = weight;
        if (weight > 0) moved++;
    }
    if (moved === 0) return 0;

    if (smoothing) smoothGround(field, weights, config.strength);
    else SCULPT_PASSES[placement.tool]?.(field, weights, config, placement);

    return moved;
}

/**
 * What each built tool does to the ground its region reaches, by its id: the
 * field, the region's weight at every vertex of it, the stroke's configuration
 * filled in, and the stroke itself for a tool that has to read something off
 * its shape.
 *
 * One line a tool, declared beside the arithmetic rather than branched on in
 * `applySculpt`, which is how a tool built later arrives: `SCULPT_TOOLS`
 * declares its rows, `BUILT_SCULPT_TOOLS` says it works, and this says what it
 * does. A tool on neither list reaches nothing here.
 *
 * **A pass trusts the figures it is handed, and this is the group's one rule
 * about it.** `applySculpt` is the only way into this table and it calls
 * `sculptConfig`, which resolves every row against its declaration: `scalar`
 * goes through `clampNumber`, which puts the declared default in place of
 * anything that is not a finite number and then clamps into the row's own
 * bounds. So a figure arrives finite and inside those bounds whatever the
 * placement carried, and a pass that clamped it again, or fell back for one
 * that cannot be missing, would be writing arithmetic that never runs. The row
 * and the test on its bounds in `test/sculpt.test.js` are the single place a
 * figure is held.
 *
 * Two things the rows cannot say, and a pass says them:
 *
 *   - **A count is whole.** `step: 1` is what the panel steps a row by and
 *     nothing `resolveRange` reads, so a file may carry `passes: 4.2` inside
 *     the bounds. A pass counting its own repeats rounds the figure itself -
 *     `thermalGround`'s passes and `noiseGround`'s octaves, and nothing else in
 *     the group.
 *   - **A strength is the brush's, not the tool's.** `heldStrength` holds it to
 *     the nothing-to-one the row allows for the reason its own docstring gives:
 *     `Shift` reaches the smoothing from every tool, built or not, so the
 *     figure arrives from a stroke that may name no tool this table has a line
 *     for at all.
 */
const SCULPT_PASSES = Object.freeze({
    raise: raiseGround,
    // Smooth is the pass `Shift` reaches from every other tool, under its own
    // card: one arithmetic, so a ridge taken out by the tool and a ridge taken
    // out by the modifier come out the same shape.
    smooth: (field, weights, config) => smoothGround(field, weights, config.strength),
    flatten: flattenGround,
    terrace: terraceGround,
    pinch: pinchGround,
    smudge: smudgeGround,
    noise: noiseGround,
    thermal: thermalGround
});

/**
 * The strength a pass applies, held to the nothing-to-one the row allows. Read
 * through one function rather than clamped in each pass, so a tool cannot
 * quietly take a strength of 2 by reading the figure itself.
 */
function heldStrength(strength) {
    return Math.min(Math.max(Number(strength) || 0, 0), 1);
}

/**
 * The four vertices beside one, written into `into` and counted back: west,
 * east, north and south.
 *
 * A vertex on the field's own edge is answered with the three or two it has
 * rather than being wrapped round to the opposite edge. The field is one tile
 * of the endless world and its two edges are a tile apart in it, not beside
 * each other, so wrapping would read the ground a whole canvas away as though
 * it were next door. The tile beside it holds the vertices this one is missing,
 * and the cost of leaving them out is that the outermost row of a field is
 * weighed against a neighbour fewer - which is what the smoothing has always
 * done, and is a vertex at the edge of a 16,000 unit canvas.
 */
function neighboursInto(into, index, stride, count) {
    let found = 0;
    const column = index % stride;
    if (column > 0)                 into[found++] = index - 1;
    if (column < stride - 1)        into[found++] = index + 1;
    if (index >= stride)            into[found++] = index - stride;
    if (index + stride < count)     into[found++] = index + stride;
    return found;
}

/**
 * Raise and lower: the ground lifted by the tool's height at the middle of the
 * brush and by the brush's weight elsewhere, and lowered instead where `Ctrl`
 * was held at the press.
 *
 * The tool the others are measured against, which is why its arithmetic is one
 * line: a weight, a height and a strength, with nothing worked out from the
 * ground it is moving. Every tool after it reads the ground first.
 */
function raiseGround(field, weights, config) {
    const lift = config.height * heldStrength(config.strength) * (config.invert ? -1 : 1);
    if (lift === 0) return;
    for (let i = 0; i < field.count; i++) {
        if (weights[i] > 0) field.height[i] += lift * weights[i];
    }
}

/**
 * `Shift` held: the ground averaged toward its neighbours, which takes out a
 * ridge or a step without moving the mean height of what it passes over.
 *
 * Every tool reaches it with `Shift`, as engines' landscape tools do, so a
 * ridge raised a pass too far is smoothed without leaving the brush. It is the
 * one thing a modifier does that is not the live tool's own work, and it is
 * read off the stroke rather than from the tool: a stroke laid with `Shift`
 * carries `smooth` and smooths whenever the world is drawn again.
 *
 * The heights are read from a copy, so the pass averages the ground as it
 * stood rather than the ground it has already moved - without it a stroke
 * drawn west to east would smooth differently from the same stroke drawn east
 * to west.
 */
function smoothGround(field, weights, strength) {
    const held = heldStrength(strength);
    if (held <= 0) return;

    const was = Float32Array.from(field.height);
    const beside = new Int32Array(4);
    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const count = neighboursInto(beside, i, field.stride, field.count);
        if (count === 0) continue;
        let total = 0;
        for (let n = 0; n < count; n++) total += was[beside[n]];

        field.height[i] = was[i] + (total / count - was[i]) * held * weight;
    }
}

/**
 * Flatten: the ground levelled to one height, blended into the ground round it
 * by the brush's falloff.
 *
 * The level is `flattenLevel`'s - the ground under the stroke's first point, or
 * the figure typed or picked into its own row - and the weight is what makes
 * the patch sit in the ground rather than on it: at full weight the vertex is
 * taken the whole way to the level, and across the falloff band it is taken
 * part of the way, which is the same easing a raised vertex gets.
 *
 * Read vertex by vertex off the ground as it is, so a second pass over ground
 * already levelled moves nothing and a pass at half strength takes the ground
 * half the remaining way - an approach, as every engine's flatten is, rather
 * than a cut.
 *
 * `invert` is nothing here. There is no other way to level ground to a height,
 * so `Ctrl` held with Flatten live draws the stroke it would have drawn anyway,
 * and sharpening what smoothing softens is Pinch and sharpen's job rather than
 * a modifier's.
 */
function flattenGround(field, weights, config, placement) {
    const held = heldStrength(config.strength);
    if (held <= 0) return;

    const level = flattenLevel(field, placement);
    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight > 0) field.height[i] += (level - field.height[i]) * held * weight;
    }
}

/**
 * The narrowest a terrace's riser is allowed to be, as a share of a bench: the
 * sharpness at the whole of its range would ask for a riser of nothing at all,
 * which is a division by zero and then a ground of NaN.
 *
 * Small enough that the ground climbs it inside one sample at any bench this
 * tool allows - a thousandth of even the 2000 unit bench is 2 units, against a
 * sampling of 80 - so the last step of the row reads as the cut step it says it
 * is rather than as a riser a vertex could land halfway up.
 */
const TERRACE_RISER_FLOOR = 0.001;

/**
 * Terrace: the ground under the brush stepped into level benches of a set
 * height, its sharpness running from soft contours to cut steps.
 *
 * A bench is a band of height `bench` units tall, and a vertex sits somewhere
 * across the band it falls in - `t`, from nothing at the band's floor to the
 * whole of it at the next floor up. What the sharpness buys is how much of that
 * band the ground is left to climb across: the **riser**, the whole band at
 * nothing and `TERRACE_RISER_FLOOR` of it at the whole of the row, centred so
 * the bench's own level is held either side of it.
 *
 * So the two ends of the row are the two landscapes the item asks for, and the
 * arithmetic between them is one easing rather than a switch:
 *
 *   - **At nothing** the riser is the whole bench and `t` is eased across it by
 *     the same smoothstep the ground is shaped by everywhere else. The vertices
 *     at a floor and at a crest stay exactly where they were and the ones
 *     between them are drawn toward the nearer of the two, which reads as the
 *     soft contour line of a hillside rather than as a step.
 *   - **At the whole of it** the riser is a thousandth of the bench at the
 *     middle of it, so every vertex in the lower half drops to the floor and
 *     every vertex in the upper half climbs to the next one: a cut step, with
 *     the ground either side of it dead level.
 *
 * Read vertex by vertex off the ground as it stands, as Flatten is, so a second
 * pass over benched ground moves almost nothing and a pass at half strength
 * takes the ground half of the way onto its bench.
 *
 * `invert` is nothing here, as it is to Flatten. The opposite of stepping
 * ground into level benches is not another way of stepping it - it is leaving
 * it alone, or smoothing it, which is what `Shift` already reaches from this
 * tool as it does from every other.
 */
function terraceGround(field, weights, config) {
    const held  = heldStrength(config.strength);
    // The bench cannot be nothing and there is no guard here saying so, by the
    // rule above `SCULPT_PASSES`: the row's lowest is 10 units, so a bench of 0
    // asked for by a file or by a panel arrives as 10, and a guard would divide
    // by a nothing that never gets here.
    const bench = config.bench;
    if (held <= 0) return;

    // `TERRACE_RISER_FLOOR` is not one of those guards. It is the tool's own
    // arithmetic - the riser at the top of the row, which is a thousandth of
    // the bench rather than none of it, since a riser of nothing would divide
    // the climb by nothing.
    const riser = Math.max(1 - config.sharpness, TERRACE_RISER_FLOOR);
    const foot  = (1 - riser) / 2;
    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const was   = field.height[i];
        const floor = Math.floor(was / bench);
        const climb = Math.min(Math.max((was / bench - floor - foot) / riser, 0), 1);
        const onto  = (floor + climb * climb * (3 - 2 * climb)) * bench;
        field.height[i] = was + (onto - was) * held * weight;
    }
}

/**
 * Pinch and sharpen: the ground drawn toward whatever it stands on and pushed
 * further from whatever it stands over, which narrows a ridge and sharpens the
 * peaks the brush passes over.
 *
 * It is `smoothGround` run the other way, and that is the whole of it: a vertex
 * standing above the mean of its four neighbours is pushed further above it, and
 * one standing below is pushed further below. On a heightfield that *is* the
 * pinch - the slopes either side of a crest steepen, so the crest narrows and
 * the ground on both flanks moves toward the line it runs along - and it is the
 * sharpen in the same stroke, since a peak is a vertex standing over all four of
 * its neighbours at once and so is moved by the most of anything.
 *
 * `sharpen` is what the stand is multiplied by and pushed back *on top of* the
 * stand already there, so a vertex standing `d` over the mean of its four
 * neighbours ends up standing `(1 + sharpen) * d` over it. That is what makes a
 * crag rather than a slightly less smooth hill: at 1 a crest doubles its stand
 * over the mean of its four neighbours, and at the 4 the row reaches it stands
 * **five times** as far over them as it did.
 *
 * Measured against the mean of the four neighbours and not against the flanks,
 * which is the figure the arithmetic subtracts: the flanks are pushed the other
 * way in the same pass, so a crest standing 100 over flanks at 0 - and so 50
 * over the mean of its four neighbours - reads 150 at `sharpen: 1`, with the
 * flanks at -25 under it and 175 between the two.
 *
 * The heights are read from a copy, for the reason `smoothGround` reads from
 * one: a pass that sharpened against ground it had already sharpened would
 * answer differently depending on which corner of the field it started from.
 *
 * `invert` is nothing here. Pulling a vertex toward its neighbours is what
 * `Shift` reaches from every tool in the group, and pulling it *past* them -
 * which is what this arithmetic run backwards at a `sharpen` above 1 comes to -
 * puts a hollow where the peak was and a peak where the hollow was. That is not
 * the tool the other way; it is the tool breaking.
 */
function pinchGround(field, weights, config) {
    const amount = heldStrength(config.strength) * config.sharpen;
    if (amount <= 0) return;

    const was = Float32Array.from(field.height);
    const beside = new Int32Array(4);
    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const count = neighboursInto(beside, i, field.stride, field.count);
        if (count === 0) continue;
        let total = 0;
        for (let n = 0; n < count; n++) total += was[beside[n]];

        field.height[i] = was[i] + (was[i] - total / count) * amount * weight;
    }
}

/**
 * Smudge: the ground the stroke starts on dragged along the stroke, as a paint
 * program's smudge drags the colour it was pressed on.
 *
 * Every vertex the stroke reaches reads the ground from a point put back by how
 * far along the path that vertex lies: the nearest place on the path, less the
 * point the path began at. So a vertex at the press reads itself and does not
 * move, and a vertex at the far end of the stroke reads the ground that was
 * under the press - which is the drag, and the reason the tool needs the path
 * rather than only the region the path swept.
 *
 * The ground is read from a copy of the heights, through the same bilinear
 * sampling Flatten reads its level with, so the drag carries the ground as it
 * stood rather than ground it has already dragged, and carries it from between
 * the vertices rather than from the nearest one.
 *
 * Read at the repeat of the canvas each point falls on, as the region is: a
 * stroke carried over a seam has points past the canvas's edge, which the field
 * has no ground at, and the region is still weighed there one repeat over.
 *
 * `invert` drags the other way - every vertex reads the ground from a point put
 * *forward* by how far along the path it lies, so the ground ahead of the stroke
 * is carried back along it rather than the ground behind it carried on. One
 * gesture, either direction, which is what `Ctrl` promises on every tool that
 * has an other way.
 *
 * A stroke of one point is no drag at all, and is left alone rather than being
 * blended with itself.
 */
function smudgeGround(field, weights, config, placement) {
    const held = heldStrength(config.strength);
    const path = sculptCanvasPoints(placement?.footprint);
    if (held <= 0 || path == null || path.length < 2) return;

    const was  = Float32Array.from(field.height);
    const from = { ...field, height: was };
    const way  = config.invert ? -1 : 1;
    const [startX, startZ] = path[0];

    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const x = fieldX(field, i) - field.originX;
        const z = fieldZ(field, i) - field.originZ;
        const near = nearestOnPath(path, x, z, field.size);
        if (near == null) continue;

        // How far along the stroke this vertex lies, which is how far back the
        // ground it reads for is: the nearest point of the path, less the point
        // the path began at.
        const alongX = wrapOffset(near[0] - startX, field.size) * way;
        const alongZ = wrapOffset(near[1] - startZ, field.size) * way;
        const readX  = wrapOffset(x - alongX, field.size);
        const readZ  = wrapOffset(z - alongZ, field.size);

        const dragged = sampleHeight(from, readX + field.originX, readZ + field.originZ);
        field.height[i] = was[i] + (dragged - was[i]) * held * weight;
    }
}

/**
 * The place on a path nearest a point of the canvas, measured across the
 * canvas's own wrap so a stroke and a vertex either side of a seam are read as
 * the neighbours they are. Null for a path with no segment in it - no points at
 * all, or one - which `smudgeGround` never hands it, a stroke of one point
 * being no drag.
 *
 * The nearest **place on the segment** between two of the path's points rather
 * than the nearest point of it, so how far along the stroke a vertex lies moves
 * continuously as the vertex moves rather than in steps of a whole gathering.
 * Snapping to a point is a band of vertices all reading the ground from the
 * same offset, and on sloped ground that is a sawtooth whose teeth are as tall
 * as the slope climbs in one gathering step - a ribbed tongue rather than a
 * smear, which is what Smudge used to leave at an ordinary canvas zoom.
 *
 * `strokeStep` now walks a brush's path at `sculptSpacing`, whose one sample of
 * the ground is a floor rather than a ceiling: the gathering is at its finest a
 * sample of the ground, where the teeth would be too short to see, and at the
 * top of the row a whole brush radius - fifty samples at `RADIUS` 4000 - where
 * they would stand taller than any zoom ever made them. This reads the segment
 * anyway: a path arrives from a file, from a gumball that moved it, and from
 * any gesture a later tool is drawn with, and a pass that answers the same
 * shape whatever gathered it needs no premise about the gathering at all.
 */
function nearestOnPath(path, x, z, wrap = 0) {
    let best = null;
    let nearest = Infinity;
    for (let i = 0; i < path.length - 1; i++) {
        const from = path[i];
        const legX = wrapOffset(path[i + 1][0] - from[0], wrap);
        const legZ = wrapOffset(path[i + 1][1] - from[1], wrap);
        const awayX = wrapOffset(x - from[0], wrap);
        const awayZ = wrapOffset(z - from[1], wrap);

        // How far along this segment the vertex falls, held to its two ends: a
        // vertex off one end of the path reads that end, which is what snapping
        // to a point answered everywhere.
        const leg = legX * legX + legZ * legZ;
        const along = leg > 0 ? Math.min(Math.max((awayX * legX + awayZ * legZ) / leg, 0), 1) : 0;

        const dx = awayX - legX * along;
        const dz = awayZ - legZ * along;
        const span = dx * dx + dz * dz;
        if (span < nearest) {
            nearest = span;
            best = [from[0] + legX * along, from[1] + legZ * along];
        }
    }
    return best;
}

/**
 * How far one seed moves the noise's lattice, along each axis. Two different
 * figures rather than one, so the seeds walk a diagonal of the lattice rather
 * than its leading diagonal, where every seed would read the ground from a
 * point it shares an x and a z with.
 *
 * Added after the coordinates are divided by the scale rather than before, so a
 * seed moves the lattice by the same number of cells whatever the scale is: a
 * stride in world units would be a hundred cells at one scale and a tenth of a
 * cell at another, and two seeds that landed inside one cell would be the same
 * noise under different numbers.
 */
const NOISE_SEED_STRIDE_X = 97.3;
const NOISE_SEED_STRIDE_Z = 131.7;

/**
 * Noise: the ground roughened with fractal noise, for ground that reads as
 * weathered rather than smoothed.
 *
 * The same fractal Brownian motion the whole procedural world is shaped from -
 * `fbm` in `js/terrain-math.js` - so a stroke roughens ground with the grain the
 * ground already has rather than with a second kind of noise laid over the
 * first. Its octaves are the tool's own row: one says where the ground rises and
 * falls, and eight says that and how gritty it is up close.
 *
 * The noise is **centred** on nothing - `fbm` answers between nothing and one,
 * and what is added is that less a half, doubled - so a stroke moves as much
 * ground down as up and leaves the mean height of what it passes over where it
 * was. A roughening that only ever added would raise a hill every time the brush
 * was dragged over it, which is Raise and lower with a texture.
 *
 * Read in the canvas's frame, as the region is, so the same stroke roughens the
 * same ground on every tile of the endless world. `invert` flips the noise, so
 * the same stroke drawn with `Ctrl` held takes out exactly what it put in -
 * which is the one thing that makes a seed worth carrying.
 */
function noiseGround(field, weights, config) {
    const reach = config.height * heldStrength(config.strength) * (config.invert ? -1 : 1);
    if (reach === 0) return;

    // The scale is floored at one sample of the ground and the octaves at 1 by
    // their own rows, not here - see the rule above `SCULPT_PASSES`. The one
    // thing a row cannot say is that a count is whole, which is the rounding.
    const scale   = config.scale;
    const octaves = Math.round(config.octaves);
    const seed    = config.seed;
    const shiftX  = seed * NOISE_SEED_STRIDE_X;
    const shiftZ  = seed * NOISE_SEED_STRIDE_Z;

    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const x = (fieldX(field, i) - field.originX) / scale + shiftX;
        const z = (fieldZ(field, i) - field.originZ) / scale + shiftZ;
        field.height[i] += (fbm(x, z, octaves) - 0.5) * 2 * reach * weight;
    }
}

/**
 * Thermal erosion: every slope under the brush steeper than the angle of repose
 * slumped, the ground moving downhill until it rests, over a set number of
 * passes.
 *
 * One pass reads the drop from each vertex to its four neighbours. Where a drop
 * is steeper than the angle allows - `tan(repose)` over one sample of the ground
 * - the excess is what the slope cannot hold, and **half** of it is moved, since
 * the vertex it leaves falls by as much as the vertex it lands on rises and the
 * drop between the two therefore closes by twice what moved. What is shed is
 * half the steepest excess, shared out among the downhill neighbours in
 * proportion to theirs, which is what keeps a vertex with three steep sides from
 * draining three times over.
 *
 * Ground that leaves a vertex **lands where it falls**, inside the brush or just
 * outside it. That is the one thing in the group that writes a vertex the region
 * does not reach, and it is deliberate: material is conserved, so a slope at the
 * edge of the brush sheds onto the ground below the edge, which is where it
 * would go. A pass that refused to write outside the region would leave the
 * brush's own rim standing as a wall of the tool's making.
 *
 * The passes are run one after another off the ground the last one left, which
 * is the whole reason there is a figure for them: a slope several vertices long
 * comes to rest one vertex at a time, as the material shed at the top arrives
 * part of the way down and is itself past the angle.
 *
 * `invert` is nothing here. Ground slumping downhill has no other direction to
 * go, and a pass that carried it back uphill would be a tool for building a
 * slope steeper than it can hold rather than this one run backwards.
 */
function thermalGround(field, weights, config) {
    const held = heldStrength(config.strength);
    // Floored at 1 by the row, and rounded here because a count of repeats has
    // to be whole and `step: 1` is a figure the panel steps by rather than one
    // the resolver keeps - see the rule above `SCULPT_PASSES`.
    const passes = Math.round(config.passes);
    if (held <= 0) return;

    // The drop between two neighbouring vertices a slope at the angle of repose
    // comes to: the tangent of the angle over the distance between them. The
    // angle is held to the row's own 5 to 60 before it reaches here.
    const rest = Math.tan(config.repose * Math.PI / 180) * field.step;

    const beside = new Int32Array(4);
    const excess = new Float64Array(4);
    for (let pass = 0; pass < passes; pass++) {
        // What the pass decides to move, gathered before any of it is applied,
        // which is what makes a pass read the ground as it stood: a vertex that
        // has already shed is not yet any lower when its neighbour is weighed.
        const moved = new Float64Array(field.count);

        for (let i = 0; i < field.count; i++) {
            const weight = weights[i];
            if (weight <= 0) continue;

            const count = neighboursInto(beside, i, field.stride, field.count);
            let total = 0;
            let steepest = 0;
            for (let n = 0; n < count; n++) {
                const over = field.height[i] - field.height[beside[n]] - rest;
                excess[n] = over > 0 ? over : 0;
                total += excess[n];
                if (excess[n] > steepest) steepest = excess[n];
            }
            if (total <= 0) continue;

            const shed = steepest / 2 * held * weight;
            for (let n = 0; n < count; n++) {
                if (excess[n] <= 0) continue;
                const share = shed * (excess[n] / total);
                moved[i] -= share;
                moved[beside[n]] += share;
            }
        }

        for (let i = 0; i < field.count; i++) {
            if (moved[i] !== 0) field.height[i] += moved[i];
        }
    }
}
