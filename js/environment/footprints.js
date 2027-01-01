/**
 * Footprints - a region on a placement, which is the thing the element registry
 * has never had a word for.
 *
 * Every element in `elements.js` is an algorithm over the whole field: grass is
 * an altitude band, water is a level, a mountain scatters its peaks from the
 * seeded stream. None of them takes a position and none of them can be told
 * where to stop, so "drop one here" and "only inside what I drew" are asks the
 * vocabulary cannot express. A footprint is that word: an optional,
 * JSON-shaped description of where a placement reaches, which leaves a
 * placement with no footprint exactly what a placement is today.
 *
 * The coordinates are the **canvas's** rather than the world's - the tile's own
 * frame, measured from its centre - so the same footprint lands in the same
 * place on every tile and a built tile reads as the pattern the world repeats.
 * It also means a region is meaningful without knowing which tile is being
 * drawn, which is what lets one be recorded, compared and stored.
 *
 * Pure module with no DOM or Three.js dependency, like every module the
 * generators are written in, so a region can be unit tested in Node.
 */

import { smoothstep } from '../terrain-math.js';
import { DEFAULT_SIZE, DEFAULT_SEGMENTS } from './elements.js';

/**
 * The kinds a pointer can draw: a click, a closed outline, a drag, the two
 * shapes a box and a circle come to, a regular figure held as its parameters,
 * and a boundary of curves.
 *
 * Listed so a caller can ask what the vocabulary is rather than matching
 * against a literal, which is what the conformance checks read.
 */
export const FOOTPRINT_KINDS = Object.freeze(['disc', 'ring', 'stroke', 'rect', 'ellipse', 'polygon', 'path']);

/**
 * Two regions made one: `{ kind: 'combine', op, a, b }`. Not a kind a pointer
 * draws but how a shape meets a selection already there - added to it, drawn
 * inside it, or cut out of it - and every region is a weight between 0 and 1,
 * so each is one expression over the two weights:
 *
 * - `union`: the larger, `max(a, b)`.
 * - `intersect`: the product, `a * b`, which is what clipping already was.
 * - `subtract`: `a * (1 - b)`.
 *
 * Feathers carry through all three, so an edge stays soft wherever either
 * region's edge was soft. A combination may hold combinations, so a lasso
 * drawn, a box added and a circle cut out is three regions in one.
 */
export const COMBINE_KIND = 'combine';
export const COMBINE_OPS = Object.freeze(['union', 'intersect', 'subtract']);

/** Two regions as one, by one of `COMBINE_OPS`. */
export function combineFootprints(op, a, b) {
    return { kind: COMBINE_KIND, op, a, b };
}

/** The weight a combination comes to from the weights of its two regions. */
function combineWeights(op, a, b) {
    if (op === 'union') return Math.max(a, b);
    if (op === 'intersect') return a * b;
    if (op === 'subtract') return a * (1 - b);
    return 0;
}

/**
 * A region set down somewhere: `{ kind: 'placed', of, x, z, angle, scaleX,
 * scaleZ }`. `of` is drawn about the middle of its own frame, and the frame
 * puts that middle at `x`, `z`, turned by `angle` and stretched along its own
 * two axes by `scaleX` and `scaleZ`.
 *
 * Not a kind a pointer draws, but what lets a region that has no one middle -
 * the strokes of a batch of grass, unioned - be moved, turned and stretched
 * whole, by the same three numbers a box is: the Flat gumball's centre, arc
 * and squares each write one of them. Its feather is its region's, stretched
 * with it.
 */
export const PLACED_KIND = 'placed';

/**
 * A region moved by `dx`, `dz` without being drawn again: the middle of a
 * figure, every point of an outline or a stroke, and both parts of a
 * combination, moved alike. A footprint of no kind this module reads comes
 * back as it was.
 */
export function moveFootprint(footprint, dx = 0, dz = 0) {
    if (footprint == null || typeof footprint !== 'object') return footprint;

    switch (footprint.kind) {
        case 'disc': case 'rect': case 'ellipse': case 'polygon': case PLACED_KIND:
            return { ...footprint, x: (Number(footprint.x) || 0) + dx, z: (Number(footprint.z) || 0) + dz };
        case 'ring': case 'stroke': case 'path':
            return {
                ...footprint,
                points: Array.isArray(footprint.points)
                    ? footprint.points.map(point => (Array.isArray(point) ? [point[0] + dx, point[1] + dz] : point))
                    : footprint.points
            };
        case COMBINE_KIND:
            return { ...footprint, a: moveFootprint(footprint.a, dx, dz), b: moveFootprint(footprint.b, dx, dz) };
        default:
            return { ...footprint };
    }
}

/**
 * A region in a frame of its own, standing where it stood: the frame's middle
 * at the middle of the square the region reaches, to the whole unit, turned by
 * nothing and stretched by nothing. Null for a region this module cannot read.
 */
export function placeFootprint(footprint) {
    const square = footprintBounds(footprint);
    if (square == null) return null;

    // `|| 0` so a middle a hair west of the origin is written 0, not -0.
    const x = Math.round((square.minX + square.maxX) / 2) || 0;
    const z = Math.round((square.minZ + square.maxZ) / 2) || 0;
    return { kind: PLACED_KIND, of: moveFootprint(footprint, -x, -z), x, z, angle: 0, scaleX: 1, scaleZ: 1 };
}

/**
 * A region added to one set down in a frame, and the two set down again in a
 * frame of their own round both - which is how each stroke of a batch joins
 * the strokes before it.
 *
 * A frame nothing has moved, turned or stretched is taken off first, so a
 * batch drawn stroke after stroke is one frame round one union rather than a
 * frame for every stroke; one the gumball has changed is kept whole inside the
 * new one, so what it did to the strokes already laid is not undone by the
 * next.
 *
 * `op` is how the region meets them: added, by default, with `subtract` cut
 * out of them - an erase stroke the other way from its batch - or with
 * `intersect` kept only where both are, a shape Extrude draws inside the
 * selection it is lifting. A batch with nothing in it yet has nothing to meet,
 * and takes the region as it is.
 */
export function addToPlaced(placed, footprint, op = 'union') {
    if (placed == null) return placeFootprint(footprint);
    if (!isFootprint(footprint)) return placed;

    const plain = placed.kind === PLACED_KIND
        && (Number(placed.angle) || 0) === 0 && placed.scaleX === 1 && placed.scaleZ === 1;
    const held = plain ? moveFootprint(placed.of, placed.x, placed.z) : placed;
    return placeFootprint(combineFootprints(op === 'subtract' || op === 'intersect' ? op : 'union', held, footprint));
}

/** A frame's three numbers, read the way the region is weighed, or null for a frame that sets nothing down. */
function frameOf(placed) {
    const x = Number(placed?.x), z = Number(placed?.z);
    const scaleX = placed?.scaleX ?? 1, scaleZ = placed?.scaleZ ?? 1;
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    if (!(Number.isFinite(scaleX) && scaleX > 0) || !(Number.isFinite(scaleZ) && scaleZ > 0)) return null;
    return { x, z, angle: Number(placed.angle) || 0, scaleX, scaleZ };
}

/** A point of the canvas as its frame's region sees it: moved back, turned back, and unstretched. */
function intoFrame(frame, x, z) {
    const [u, v] = unrotate(x - frame.x, z - frame.z, frame.angle);
    return [u / frame.scaleX, v / frame.scaleZ];
}

/**
 * A point of a region's own frame put back on the canvas: stretched, turned
 * and moved, which is the way back from the reading `footprintWeight` takes.
 * Null for anything that is not a region set down in a frame, and for a point
 * that is not a pair of finite numbers.
 *
 * Exported because a region's points are its own and a caller that wants one
 * on the canvas - which is where the ground is sampled - cannot work the frame
 * out from the outside without restating this arithmetic. `footprintBounds`
 * reads it for the four corners of a placed square, so there is one statement
 * of it rather than two that can drift apart.
 */
export function framePoint(placed, point) {
    const frame = frameOf(placed);
    const u = Number(point?.[0]), v = Number(point?.[1]);
    if (frame == null || !Number.isFinite(u) || !Number.isFinite(v)) return null;

    const [dx, dz] = unrotate(u * frame.scaleX, v * frame.scaleZ, -frame.angle);
    return [frame.x + dx, frame.z + dz];
}

/**
 * How wide the band a region's weight falls across is, in world units, when
 * nothing says otherwise.
 *
 * Measured off the field's sampling rather than written as a number, because
 * what the feather is for is keeping an edge off the vertices: a region that
 * ended inside one cell would end at a cliff of its own making, whatever that
 * cliff was drawn at. Two cells is the least that reads as a slope at the
 * resolution the world is sampled at.
 */
export const FEATHER_CELLS = 2;

export function featherFor(step = 0) {
    return step > 0 ? step * FEATHER_CELLS : 0;
}

/** The feather the bundled field's sampling comes to, which is 160 units. */
export const DEFAULT_FEATHER = featherFor(DEFAULT_SIZE / DEFAULT_SEGMENTS);

/**
 * How much of a footprint covers a point: 0 outside it, 1 well inside it, and
 * somewhere between across the feather at its edge.
 *
 * `x` and `z` are in the canvas's frame rather than the world's, so a caller
 * drawing a tile subtracts that tile's origin before asking. A footprint that
 * is not one of the kinds above covers nothing rather than everything, because
 * a region nobody can read is not a region every point is inside.
 *
 * Given a `wrap` - the canvas size - the region is measured against the nearest
 * of its repeats rather than only against itself, so one drawn over an edge of
 * the canvas goes on across the opposite edge. See `footprintSampler`.
 */
export function footprintWeight(footprint, x, z, wrap = 0) {
    if (wrap > 0) return footprintSampler(footprint, wrap)(x, z);

    if (footprint?.kind === COMBINE_KIND) {
        if (!isFootprint(footprint)) return 0;
        return combineWeights(footprint.op, footprintWeight(footprint.a, x, z), footprintWeight(footprint.b, x, z));
    }

    if (footprint?.kind === PLACED_KIND) {
        if (!isFootprint(footprint)) return 0;
        const [u, v] = intoFrame(frameOf(footprint), x, z);
        return footprintWeight(footprint.of, u, v);
    }

    const inside = insideDistance(footprint, x, z);
    if (inside == null) return 0;

    return falloff(inside, feather(footprint), featherProfile(footprint));
}

/**
 * The places a region repeats at, in canvas widths: itself and the eight around
 * it. A region drawn on the canvas sits inside it, so a point on the canvas is
 * never more than one width from the nearest repeat that can reach it.
 */
const REPEATS = Object.freeze([
    [0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]
]);

/**
 * A footprint made ready to be weighed at many points: a function of `x` and
 * `z`, in the canvas's frame, that answers what `footprintWeight` would.
 *
 * Worked out once rather than per point, because the callers that weigh a
 * region weigh it at every vertex of a tile - 40,401 of them at the default
 * sampling - and the square round a long stroke or a freehand outline is a walk
 * over every one of its points.
 *
 * With a `wrap`, the canvas tiles the world and a region is one of a grid of
 * repeats a canvas width apart. The weight is the strongest of the repeats that
 * reach the point - the union, which is what a region overlapping a copy of
 * itself across a seam is - and the square check means a repeat that cannot
 * reach the point costs a comparison, not a distance. Without one, the region
 * stands alone, which is what it always did.
 */
export function footprintSampler(footprint, wrap = 0) {
    const square = footprintBounds(footprint);
    if (square == null) return () => 0;

    // A combination is weighed from its two regions each weighed with the
    // wrap, rather than wrapped whole: a selection cut out across a seam is
    // cut out on both sides of it.
    if (footprint.kind === COMBINE_KIND) {
        const a = footprintSampler(footprint.a, wrap);
        const b = footprintSampler(footprint.b, wrap);
        return (x, z) => combineWeights(footprint.op, a(x, z), b(x, z));
    }

    const across = Number(wrap) > 0 ? Number(wrap) : 0;
    const shifts = across > 0 ? REPEATS.map(([i, j]) => [i * across, j * across]) : [[0, 0]];

    // A region set down in a frame is repeated as the frame is, and weighed in
    // its own frame on its own: the wrap is the canvas's, which the frame's
    // region knows nothing of.
    if (footprint.kind === PLACED_KIND) {
        const frame = frameOf(footprint);
        const inner = footprintSampler(footprint.of);
        return function weighPlaced(x, z) {
            let best = 0;
            for (const [shiftX, shiftZ] of shifts) {
                const px = x - shiftX;
                const pz = z - shiftZ;
                if (px < square.minX || px > square.maxX || pz < square.minZ || pz > square.maxZ) continue;
                const weight = inner(...intoFrame(frame, px, pz));
                if (weight >= 1) return 1;
                if (weight > best) best = weight;
            }
            return best;
        };
    }

    const edge    = feather(footprint);
    const profile = featherProfile(footprint);

    return function weigh(x, z) {
        let best = 0;

        for (const [shiftX, shiftZ] of shifts) {
            // A repeat moved a width one way is the region seen from a point
            // moved a width the other, which is the cheaper of the two to ask.
            const px = x - shiftX;
            const pz = z - shiftZ;
            if (px < square.minX || px > square.maxX || pz < square.minZ || pz > square.maxZ) continue;

            const weight = falloff(insideDistance(footprint, px, pz), edge, profile);
            if (weight >= 1) return 1;
            if (weight > best) best = weight;
        }

        return best;
    };
}

/**
 * The square a footprint reaches, in the canvas's frame, feather included.
 *
 * It is the only thing the tiling needs from a region: a placement whose square
 * does not touch the tile being drawn is a placement that tile can skip without
 * walking 40,401 vertices to find that out.
 *
 * Null for a footprint of no readable kind, which is the same answer
 * `footprintWeight` gives it - there is no square to draw round nothing.
 */
export function footprintBounds(footprint) {
    const box = extent(footprint);
    if (box == null) return null;

    const edge = feather(footprint);
    return {
        minX: box.minX - edge, maxX: box.maxX + edge,
        minZ: box.minZ - edge, maxZ: box.maxZ + edge
    };
}

/**
 * True for a footprint this module can read, which is the test a caller makes
 * before holding one.
 *
 * Asked of the square rather than of the weight, because the two refuse exactly
 * the same descriptions - a disc of no radius, a ring of two points, a stroke
 * with no stamp - and the square refuses them without being handed a point to
 * measure from.
 */
export function isFootprint(footprint) {
    return extent(footprint) != null;
}

// --- The kinds -------------------------------------------------------------

/**
 * How far inside a region a point is, in world units: positive within it,
 * negative outside, and zero on its boundary. Null for a footprint that
 * describes no region at all.
 *
 * One signed distance per kind is the whole of the arithmetic here. The weight
 * and the feather are then one expression over it, so a kind added later says
 * where its edge is and gets the softness, the bounds and the weight for free.
 */
function insideDistance(footprint, x, z) {
    if (footprint == null) return null;

    switch (footprint.kind) {
        case 'disc':    return discDistance(footprint, x, z);
        case 'ring':    return ringDistance(footprint, x, z);
        case 'stroke':  return strokeDistance(footprint, x, z);
        case 'rect':    return rectDistance(footprint, x, z);
        case 'ellipse': return ellipseDistance(footprint, x, z);
        case 'polygon': return outlineDistance(polygonPoints(footprint), x, z);
        case 'path':    return outlineDistance(flattenPath(footprint), x, z);
        default:        return null;
    }
}

/** How far inside a closed outline a point is, negative outside, or null for no outline. */
function outlineDistance(corners, x, z) {
    if (corners.length < 3) return null;
    const edge = distanceToOutline(corners, x, z, true);
    return insidePolygon(corners, x, z) ? edge : -edge;
}

/**
 * A regular figure's corners: `sides` of them, `radius` from its middle, the
 * first at `angle` - or, with an `inner` below 1, a star of `sides` points,
 * every other corner pulled in to `inner` of the radius. Worked out from the
 * figure each time rather than kept, because the figure is what is held: a
 * hexagon with its `sides` set to 7 is a heptagon, not six points to redraw.
 *
 * Empty for a figure that is no region - no radius, or fewer than three sides.
 */
export function polygonPoints(footprint) {
    const { x = 0, z = 0, radius = 0, angle = 0 } = footprint ?? {};
    const sides = Math.round(Number(footprint?.sides));
    if (!(radius > 0) || !(sides >= 3)) return [];

    const count = Math.min(sides, 64);
    const inner = Number(footprint?.inner);
    const star  = Number.isFinite(inner) && inner > 0 && inner < 1;
    const steps = star ? count * 2 : count;
    const points = [];
    for (let i = 0; i < steps; i++) {
        const theta = (Number(angle) || 0) + (i / steps) * Math.PI * 2;
        const reach = star && i % 2 === 1 ? radius * inner : radius;
        points.push([x + Math.cos(theta) * reach, z + Math.sin(theta) * reach]);
    }
    return points;
}

/** How many straight pieces each curve of a path is flattened into. */
export const PATH_PIECES = 12;

/** The flattened outline of each path, worked out once for as long as the path is held. */
const FLATTENED = new WeakMap();

/**
 * A boundary of curves as the closed outline it is weighed by: a smooth curve
 * through every control point, as a Catmull-Rom spline does - round the whole
 * loop when the path is `closed`, and through its points in order with the
 * last joined straight back to the first when it is not, which is what a
 * curved polyline closes with.
 *
 * Flattened once per path rather than once per point weighed: a tile weighs a
 * region at every one of its 40,401 vertices, and the curve is the same curve
 * at all of them. The control points stay on the footprint, which is what a
 * curve is edited by; the flattened outline is a derived thing, kept only while
 * the footprint itself is.
 */
export function flattenPath(footprint) {
    if (footprint == null || typeof footprint !== 'object') return [];
    const held = FLATTENED.get(footprint);
    if (held) return held;

    const points = usablePoints(footprint.points);
    const closed = footprint.closed !== false;
    let outline = [];
    if (points.length >= 3) {
        const count = points.length;
        const at = i => (closed ? points[(i + count) % count] : points[Math.min(Math.max(i, 0), count - 1)]);
        const segments = closed ? count : count - 1;
        for (let i = 0; i < segments; i++) {
            const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
            for (let j = 0; j < PATH_PIECES; j++) {
                const t = j / PATH_PIECES;
                outline.push(catmullRom(p0, p1, p2, p3, t));
            }
        }
        if (!closed) outline.push([...points[count - 1]]);
    }
    FLATTENED.set(footprint, outline);
    return outline;
}

/** A point on the uniform Catmull-Rom curve between `p1` and `p2`, `t` of the way along. */
function catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t, t3 = t2 * t;
    const along = k => 0.5 * (
        2 * p1[k]
        + (-p0[k] + p2[k]) * t
        + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
        + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3
    );
    return [along(0), along(1)];
}

/** A click, which is what a dropped element covers. */
function discDistance({ x: cx = 0, z: cz = 0, radius = 0 }, x, z) {
    if (!(radius > 0)) return null;
    return radius - Math.hypot(x - cx, z - cz);
}

/**
 * A closed outline given as its corners - a freehand lasso sampled as it was
 * drawn, or a polyline clicked vertex by vertex.
 *
 * Two points are a line rather than a region, so a ring left with fewer than
 * three is not one: the lasso that produced it is discarded rather than
 * clipping everything to a thread.
 */
function ringDistance({ points }, x, z) {
    const corners = usablePoints(points);
    if (corners.length < 3) return null;

    const edge = distanceToOutline(corners, x, z, true);
    return insidePolygon(corners, x, z) ? edge : -edge;
}

/**
 * A drag, with one stamp swept whole along the way it went.
 *
 * The stamp is a rounded rectangle, which is the one form every dragging tool
 * needs: a round brush tip is `width === depth` with `corner` at half of it, a
 * square tip is `corner: 0`, and a ground cover's rectangle sets all three
 * freely. Swept rather than stamped at each sample, so a stroke is a
 * continuous swathe at whatever speed the pointer happened to be moving.
 *
 * A stroke of one point is a single stamp, which is the press that never
 * travelled.
 *
 * Measured from the way the drag went rather than from shapes laid along it:
 *
 * - **Along the way** a point is half the stamp's width inside, less how far
 *   it is from the nearest point of the way - which is the swathe's two sides,
 *   with every bend joined round.
 * - **At either end** the stamp itself stands, turned along the stretch it
 *   ends, reaching half its depth past the sample with its corners rounded:
 *   a point past the end is measured against the stamp, and one short of it
 *   against whichever is nearer, the side or the end.
 *
 * One distance, not the largest of several shapes', because the largest of
 * several is short wherever two of them meet: a pointer is sampled every few
 * pixels, and stretches laid end to end as boxes put a point on the way always
 * near the end of two of them - never more than half the stamp's depth inside
 * either, however far it is from the swathe's edge. A stamp shallower than the
 * feather is wide comes, that way, to a stroke part covered all the way along
 * its middle.
 */
function strokeDistance({ points, stamp }, x, z) {
    const path = usablePoints(points);
    if (path.length === 0) return null;

    const width  = Math.max(Number(stamp?.width) || 0, 0);
    const depth  = Math.max(Number(stamp?.depth) || 0, 0);
    if (!(width > 0) || !(depth > 0)) return null;

    const corner = Math.max(Number(stamp?.corner) || 0, 0);
    const half   = width / 2;

    // The nearest point of the way, and which stretch it is on. A sample that
    // landed on the one before it adds no stretch.
    let nearest = Infinity, on = -1;
    for (let i = 1; i < path.length; i++) {
        const away = segmentDistance(x, z, path[i - 1], path[i]);
        if (away < nearest && segmentLength(path[i - 1], path[i]) > 0) { nearest = away; on = i; }
    }

    // A way with no stretch at all is the one stamp it was pressed as.
    if (on < 0) {
        const [only] = path;
        return roundedBoxDistance(x - only[0], z - only[1], 0, half, depth / 2, corner);
    }

    let inside = half - nearest;
    const first = firstStretch(path), last = lastStretch(path);

    for (const [end, from, to] of [[on === first, path[first], path[first - 1]], [on === last, path[last - 1], path[last]]]) {
        if (!end) continue;
        const length = segmentLength(from, to);
        const ux = (to[0] - from[0]) / length, uz = (to[1] - from[1]) / length;
        const past = (x - to[0]) * ux + (z - to[1]) * uz;

        // Past the sample, the stamp's own end; short of it, the nearer of the
        // side and the end, so the two meet without a step.
        if (past > 0) return roundedBoxDistance(x - to[0], z - to[1], alongAngle(ux, uz), half, depth / 2, corner);
        inside = Math.min(inside, depth / 2 - past);
    }

    return inside;
}

/**
 * The angle that lays a box's depth along the way `dx`, `dz` goes.
 *
 * Negated because `unrotate` turns a point by the angle rather than turning the
 * box, so the angle that lays the stamp's long side along the stretch is the
 * one that brings the stretch back onto z. Without the sign the stamp is turned
 * by twice the stretch's angle, which is right for a drag along either axis and
 * perpendicular at 45 degrees.
 */
function alongAngle(dx, dz) {
    return -Math.atan2(dx, dz);
}

function segmentLength(from, to) {
    return Math.hypot(to[0] - from[0], to[1] - from[1]);
}

/** How far a point is from the nearest point of a segment. */
function segmentDistance(x, z, from, to) {
    const dx = to[0] - from[0], dz = to[1] - from[1];
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq > 0 ? Math.min(Math.max(((x - from[0]) * dx + (z - from[1]) * dz) / lengthSq, 0), 1) : 0;
    return Math.hypot(x - (from[0] + dx * t), z - (from[1] + dz * t));
}

/** The first stretch of a way that goes somewhere, by the index of the sample it ends at. */
function firstStretch(path) {
    for (let i = 1; i < path.length; i++) if (segmentLength(path[i - 1], path[i]) > 0) return i;
    return -1;
}

/** The last stretch of a way that goes somewhere, by the index of the sample it ends at. */
function lastStretch(path) {
    for (let i = path.length - 1; i >= 1; i--) if (segmentLength(path[i - 1], path[i]) > 0) return i;
    return -1;
}

/** A rectangle or a square, hard-cornered at a `corner` of 0 and rounded above it. */
function rectDistance({ x: cx = 0, z: cz = 0, width = 0, depth = 0, angle = 0, corner = 0 }, x, z) {
    if (!(width > 0) || !(depth > 0)) return null;
    return roundedBoxDistance(
        x - cx, z - cz, angle, width / 2, depth / 2, Math.max(corner, 0)
    );
}

/**
 * An ellipse, which is what a circle drawn with one axis longer than the other
 * comes to.
 *
 * The distance is the gap scaled back by the shorter radius rather than
 * measured to the curve exactly. An exact distance to an ellipse has no closed
 * form, and what the feather needs is a reading that is zero on the boundary
 * and grows monotonically either side of it - which this is, in the units the
 * feather is written in.
 */
function ellipseDistance({ x: cx = 0, z: cz = 0, radiusX = 0, radiusZ = 0, angle = 0 }, x, z) {
    if (!(radiusX > 0) || !(radiusZ > 0)) return null;

    const [dx, dz] = unrotate(x - cx, z - cz, angle);
    const reach = Math.hypot(dx / radiusX, dz / radiusZ);

    return (1 - reach) * Math.min(radiusX, radiusZ);
}

// --- The arithmetic the kinds share ---------------------------------------

/**
 * The curves a region's weight may fall along across its feather, each taking
 * the share of the way in from the edge to the inner ring and answering the
 * weight there - 0 at the edge, 1 at the ring, climbing all the way.
 *
 * `smooth` is what every region fell along before there was a choice, and is
 * still what a region that names no profile falls along. The other three are
 * the landscape brushes every engine offers, and they are declared here rather
 * than in the brush because the region is what carries them: the ground a
 * stroke moves, the outline Select traces round it and the lasso that clips it
 * all read one weight, so a brush whose profile lived anywhere else would be
 * outlined as a shape it is not.
 *
 * | Profile | Across the band |
 * | --- | --- |
 * | `smooth` | Eased at both ends - a plateau with soft shoulders |
 * | `linear` | A straight ramp - a cone |
 * | `sphere` | Steep at the edge, flattening inward - a dome |
 * | `tip` | Low across most of the band, rising only near the ring - a point |
 *
 * **A dome's foot still has to be a slope.** `sphere` was the circle itself,
 * `sqrt(u * (2 - u))`, whose gradient at `u = 0` is infinite: the curve left
 * the boundary vertically, so the first vertex inside the band carried about
 * `sqrt(2 * step / band)` of the whole answer with the vertex beside it
 * carrying none. The ground is sampled every 80 units and a 400 unit reach is
 * banded 200 by `FEATHER_SHARE`, so that first vertex carried 0.8 of a region's
 * depth - a wall round every region drawn with it, 36% of one patch's own depth
 * at `EDGE` 400 and 48% at 200, against 6% under `smooth` and 11% under
 * `linear`. Widening the band softened it and never removed it, a feather being
 * held to `FEATHER_SHARE` of the region's reach. `u * sqrt(2 - u)` is a dome of
 * the same character - still above the straight ramp the whole way, still
 * flattening inward - whose gradient at nothing is `sqrt(2)`, so no sample
 * carries more than twice the share a straight ramp would give it. Every region
 * written with `sphere` before 12.31.2026 reads a little shallower at its edge
 * for it, which is the point of the change.
 */
export const FEATHER_PROFILES = Object.freeze(['smooth', 'linear', 'sphere', 'tip']);

const PROFILE_CURVES = Object.freeze({
    smooth: u => smoothstep(u),
    linear: u => u,
    sphere: u => u * Math.sqrt(2 - u),
    tip:    u => u * u * u
});

/**
 * The profile a region falls along, which is `smooth` for one that names none or names nothing known.
 *
 * Asked of the table's own keys rather than with `in`, which reads through to
 * `Object.prototype`: a region naming `toString` or `valueOf` passed that check
 * and was handed to `PROFILE_CURVES[profile]` as its curve, where
 * `Object.prototype.toString` answers a string and `valueOf` an object. The
 * weight stopped being a number from there on - a stroke moved nothing, and an
 * element's own region wrote `NaN` into the ground it covered.
 */
export function featherProfile(footprint) {
    const named = footprint?.profile;
    return typeof named === 'string' && Object.hasOwn(PROFILE_CURVES, named) ? named : 'smooth';
}

/**
 * The weight a signed distance comes to across a feather: nothing outside the
 * region, everything a feather inside it, and the region's own profile between
 * the two.
 *
 * Eased by default rather than ramped because the band is what keeps a
 * region's edge from reading as a cut, and a linear ramp still leaves a crease
 * where it meets the ground on both sides. A region that asks for one of the
 * other profiles is asking for that crease, or for a dome, or for a point, and
 * says so by name.
 */
function falloff(inside, edge, profile = 'smooth') {
    if (!(edge > 0)) return inside >= 0 ? 1 : 0;
    const share = Math.min(Math.max(inside / edge, 0), 1);
    return PROFILE_CURVES[profile](share);
}

/**
 * The most of the way in from a region's edge to its deepest point that the
 * feather may take.
 *
 * Half, so the inner half of every region stands at full weight rather than
 * its one deepest point. A share of 1 would ease to exactly 1 at that point
 * and nowhere else, which a field sampled every 80 units misses on anything
 * small: a region would be left with a top of one vertex, or of none.
 */
export const FEATHER_SHARE = 0.5;

/**
 * How far inside a region its deepest point is - the radius of the largest
 * circle that fits in it, in world units. Null for a footprint that describes
 * no region, which is the answer `extent` gives one.
 *
 * It is the ceiling on a feather that means anything. `falloff` eases across
 * the feather from the edge inward, so a feather wider than this leaves the
 * region with no point at full weight at all: everything that reads a weight
 * of 1 - an extrusion's top, the colour it is painted, the surface a click
 * chooses, the mean the prism is lifted from - then reads nothing, silently.
 * That is what `feather` holds the band to.
 *
 * Exact for the kinds whose deepest point is arithmetic: a disc's middle, an
 * ellipse's, a box's, and the middle of a swathe, which is half the stamp's
 * width wherever the drag travelled and the stamp's own shorter half where it
 * did not. For an outline it is the half-width of the square round it, which
 * is the largest circle that square could hold and is the figure itself for a
 * shape that fills its square - a rectangle, a regular polygon, a lasso drawn
 * roughly round. An answer above the truth leaves a feather wider than it
 * should be, which is the state every region was in before any of this was
 * measured; one below it only sharpens an edge.
 */
export function footprintReach(footprint) {
    switch (footprint?.kind) {
        case 'disc': {
            const radius = Number(footprint.radius) || 0;
            return radius > 0 ? radius : null;
        }
        case 'ellipse': {
            const inner = Math.min(Number(footprint.radiusX) || 0, Number(footprint.radiusZ) || 0);
            return inner > 0 ? inner : null;
        }
        case 'rect': {
            const inner = Math.min(Number(footprint.width) || 0, Number(footprint.depth) || 0) / 2;
            return inner > 0 ? inner : null;
        }
        case 'stroke': {
            const width = Math.max(Number(footprint.stamp?.width) || 0, 0);
            const depth = Math.max(Number(footprint.stamp?.depth) || 0, 0);
            if (!(width > 0) || !(depth > 0)) return null;
            return firstStretch(usablePoints(footprint.points)) < 0 ? Math.min(width, depth) / 2 : width / 2;
        }
        default: {
            const box = extent(footprint);
            if (box == null) return null;
            const inner = Math.min(box.maxX - box.minX, box.maxZ - box.minZ) / 2;
            return inner > 0 ? inner : null;
        }
    }
}

/** The feather each footprint comes to, worked out once for as long as it is held. */
const FEATHERS = new WeakMap();

/**
 * The feather a footprint carries: the sampling's where it names none, held to
 * `FEATHER_SHARE` of the region's own reach either way. A combination carries
 * none of its own - its two regions keep theirs - and nor does a frame, whose
 * region's feather is stretched with it.
 *
 * Held rather than taken as asked because a feather is a width in world units
 * and a region has a size of its own, so the sampling's 160 is a soft edge on
 * a mountain and the whole of a 200 unit building. Before it was held, a
 * region narrower than about twice the feather had no inside: the first top on
 * the default canvas appeared at 320 units, while Extrude accepts regions down
 * to 40, and every reader of a full weight failed on the ones between without
 * refusing them or saying why.
 *
 * Kept per footprint, as `FLATTENED` keeps a path's outline and for the same
 * reason: a tile weighs a region at every one of its 40,401 vertices, the
 * reach is the same reach at all of them, and a footprint is rewritten rather
 * than edited in place - `reshapeShape` and `moveFootprint` both answer with a
 * new object - so what is held cannot go stale under what holds it.
 */
function feather(footprint) {
    if (footprint?.kind === COMBINE_KIND || footprint?.kind === PLACED_KIND) return 0;
    if (footprint == null || typeof footprint !== 'object') return DEFAULT_FEATHER;

    const held = FEATHERS.get(footprint);
    if (held !== undefined) return held;

    const stated = Number(footprint.feather);
    const asked  = Number.isFinite(stated) && stated >= 0 ? stated : DEFAULT_FEATHER;
    const reach  = footprintReach(footprint);
    const band   = reach == null ? asked : Math.min(asked, reach * FEATHER_SHARE);

    FEATHERS.set(footprint, band);
    return band;
}

/**
 * The signed distance to a box of half-extents `hx` by `hz`, turned by `angle`
 * and with its corners rounded by `corner`.
 *
 * Positive inside, so it reads the way every other kind here reads. The corner
 * is held to half the shorter side, because a radius wider than that is a box
 * describing a shape it is not - and the artwork can ask for one.
 */
function roundedBoxDistance(dx, dz, angle, hx, hz, corner) {
    const radius = Math.min(Math.max(corner, 0), hx, hz);
    const [px, pz] = unrotate(dx, dz, angle);

    const qx = Math.abs(px) - (hx - radius);
    const qz = Math.abs(pz) - (hz - radius);

    const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
    const insideBox = Math.min(Math.max(qx, qz), 0);

    return radius - (outside + insideBox);
}

/** A point brought back into the frame of something turned by `angle`. */
function unrotate(dx, dz, angle = 0) {
    if (!Number.isFinite(angle) || angle === 0) return [dx, dz];

    const cos = Math.cos(-angle), sin = Math.sin(-angle);
    return [dx * cos - dz * sin, dx * sin + dz * cos];
}

/** Every point of an outline that is a pair of finite numbers, and no others. */
function usablePoints(points) {
    if (!Array.isArray(points)) return [];
    return points
        .filter(point => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]))
        .map(point => [point[0], point[1]]);
}

/**
 * How far a point is from an outline, whichever side of it the point is on.
 * `closed` measures the segment from the last corner back to the first as well,
 * which is what makes an outline a boundary rather than a path.
 */
function distanceToOutline(points, x, z, closed = false) {
    let best = Infinity;
    const last = points.length - 1;

    for (let i = 0; i < last; i++) {
        best = Math.min(best, distanceToSegment(points[i], points[i + 1], x, z));
    }
    if (closed && points.length > 2) {
        best = Math.min(best, distanceToSegment(points[last], points[0], x, z));
    }

    return best;
}

/** How far a point is from a line between two others. */
function distanceToSegment(from, to, x, z) {
    const dx = to[0] - from[0], dz = to[1] - from[1];
    const span = dx * dx + dz * dz;
    if (span === 0) return Math.hypot(x - from[0], z - from[1]);

    const along = Math.max(0, Math.min(1, ((x - from[0]) * dx + (z - from[1]) * dz) / span));
    return Math.hypot(x - (from[0] + along * dx), z - (from[1] + along * dz));
}

/**
 * True for a point inside a closed outline, by the crossing count every
 * rasterizer uses: a ray cast one way crosses an odd number of edges from
 * inside and an even number from outside, whatever shape the outline is and
 * whether or not it crosses itself.
 */
function insidePolygon(points, x, z) {
    let inside = false;

    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ix, iz] = points[i];
        const [jx, jz] = points[j];

        if ((iz > z) !== (jz > z) && x < ix + ((z - iz) / (jz - iz)) * (jx - ix)) {
            inside = !inside;
        }
    }

    return inside;
}

/** The square a region covers before its feather is added to it. */
function extent(footprint) {
    if (footprint == null) return null;

    switch (footprint.kind) {
        case 'disc': {
            const { x = 0, z = 0, radius = 0 } = footprint;
            if (!(radius > 0)) return null;
            return box(x - radius, x + radius, z - radius, z + radius);
        }
        case 'ring': {
            const corners = usablePoints(footprint.points);
            if (corners.length < 3) return null;
            return pointsBox(corners);
        }
        case 'stroke': {
            const path = usablePoints(footprint.points);
            const width = Math.max(Number(footprint.stamp?.width) || 0, 0);
            const depth = Math.max(Number(footprint.stamp?.depth) || 0, 0);
            if (path.length === 0 || !(width > 0) || !(depth > 0)) return null;

            // The stamp can be turned any way along the stroke, so the square
            // round it is its own diagonal rather than its width - which is the
            // only reach that holds for every direction the drag went in.
            const reach = Math.hypot(width, depth) / 2;
            const over  = pointsBox(path);
            return box(over.minX - reach, over.maxX + reach, over.minZ - reach, over.maxZ + reach);
        }
        case 'rect': {
            const { x = 0, z = 0, width = 0, depth = 0 } = footprint;
            if (!(width > 0) || !(depth > 0)) return null;
            const reach = Math.hypot(width, depth) / 2;
            return box(x - reach, x + reach, z - reach, z + reach);
        }
        case 'ellipse': {
            const { x = 0, z = 0, radiusX = 0, radiusZ = 0 } = footprint;
            if (!(radiusX > 0) || !(radiusZ > 0)) return null;
            const reach = Math.max(radiusX, radiusZ);
            return box(x - reach, x + reach, z - reach, z + reach);
        }
        case 'polygon': {
            const corners = polygonPoints(footprint);
            return corners.length >= 3 ? pointsBox(corners) : null;
        }
        case 'path': {
            const outline = flattenPath(footprint);
            return outline.length >= 3 ? pointsBox(outline) : null;
        }
        case COMBINE_KIND: {
            // The squares of the two regions, feathers and all, since a
            // combination has none of its own: both of them for a union, where
            // they overlap for an intersection - and nowhere, which is no
            // region, where they do not - and the first's for a cut.
            if (!COMBINE_OPS.includes(footprint.op)) return null;
            const a = footprintBounds(footprint.a);
            const b = footprintBounds(footprint.b);
            if (a == null || b == null) return null;
            if (footprint.op === 'union') {
                return box(Math.min(a.minX, b.minX), Math.max(a.maxX, b.maxX), Math.min(a.minZ, b.minZ), Math.max(a.maxZ, b.maxZ));
            }
            if (footprint.op === 'subtract') return a;
            const both = box(Math.max(a.minX, b.minX), Math.min(a.maxX, b.maxX), Math.max(a.minZ, b.minZ), Math.min(a.maxZ, b.maxZ));
            return both.minX < both.maxX && both.minZ < both.maxZ ? both : null;
        }
        case PLACED_KIND: {
            // The square its region reaches in its own frame, feather and all,
            // with its four corners set down as the frame sets them down - so
            // turned, the square round it is the square round its turned box.
            const inner = footprintBounds(footprint.of);
            if (inner == null) return null;
            const corners = [[inner.minX, inner.minZ], [inner.maxX, inner.minZ], [inner.maxX, inner.maxZ], [inner.minX, inner.maxZ]]
                .map(corner => framePoint(footprint, corner));
            if (corners.some(corner => corner == null)) return null;
            return pointsBox(corners);
        }
        default:
            return null;
    }
}

function box(minX, maxX, minZ, maxZ) {
    return { minX, maxX, minZ, maxZ };
}

function pointsBox(points) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

    for (const [x, z] of points) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
    }

    return box(minX, maxX, minZ, maxZ);
}
