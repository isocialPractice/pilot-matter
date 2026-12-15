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

import { scalar, choice, resolveConfig, fieldX, fieldZ, DEFAULT_SIZE, DEFAULT_SEGMENTS } from './elements.js';
import { footprintSampler, isFootprint, FEATHER_PROFILES, FEATHER_SHARE } from './footprints.js';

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
    { id: 'smooth',    label: 'SMOOTH',          group: 'shape',   gesture: 'brush'  },
    { id: 'flatten',   label: 'FLATTEN',         group: 'shape',   gesture: 'brush'  },
    { id: 'slope',     label: 'SLOPE',           group: 'shape',   gesture: 'line'   },
    { id: 'terrace',   label: 'TERRACE',         group: 'shape',   gesture: 'brush'  },
    { id: 'pinch',     label: 'PINCH AND SHARPEN', group: 'shape', gesture: 'brush'  },
    { id: 'smudge',    label: 'SMUDGE',          group: 'shape',   gesture: 'brush'  },
    { id: 'dig',       label: 'DIG',             group: 'carve',   gesture: 'region' },
    { id: 'canyon',    label: 'CANYON',          group: 'carve',   gesture: 'path'   },
    { id: 'ridge',     label: 'RIDGE',           group: 'carve',   gesture: 'path'   },
    { id: 'cliff',     label: 'CLIFF',           group: 'carve',   gesture: 'line'   },
    { id: 'river-bed', label: 'RIVER BED',       group: 'carve',   gesture: 'path'   },
    { id: 'crater',    label: 'CRATER',          group: 'carve',   gesture: 'click'  },
    { id: 'noise',     label: 'NOISE',           group: 'weather', gesture: 'brush'  },
    { id: 'thermal',   label: 'THERMAL EROSION', group: 'weather', gesture: 'brush'  },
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
 * The tools that work today. A tool joins this list in the commit that makes
 * it work, exactly as a palette tool joins `BUILT_TOOLS`, so the flyout and
 * the dock never offer a card that does nothing.
 */
export const BUILT_SCULPT_TOOLS = Object.freeze(['raise']);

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
    else raiseGround(field, weights, config);

    return moved;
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
    const lift = (Number(config.height) || 0) * (Number(config.strength) || 0) * (config.invert ? -1 : 1);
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
    const held = Math.min(Math.max(Number(strength) || 0, 0), 1);
    if (held <= 0) return;

    const was = Float32Array.from(field.height);
    const stride = field.stride;
    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const column = i % stride;
        let total = 0;
        let count = 0;
        if (column > 0)            { total += was[i - 1]; count++; }
        if (column < stride - 1)   { total += was[i + 1]; count++; }
        if (i >= stride)           { total += was[i - stride]; count++; }
        if (i + stride < field.count) { total += was[i + stride]; count++; }
        if (count === 0) continue;

        field.height[i] = was[i] + (total / count - was[i]) * held * weight;
    }
}
