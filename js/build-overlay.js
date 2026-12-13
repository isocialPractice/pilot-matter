/**
 * Build overlay - what the builder draws over the canvas rather than into it.
 *
 * Two outlines - the placement under the pointer, drawn lightly, and the one
 * in hand, drawn firmly - and the gumball on the one in hand. None of it is a
 * write into the ground. An
 * outline is traced once round the placement's reach, in the canvas's frame,
 * and each frame its points are stood on the ground and projected through the
 * camera onto a 2D canvas laid over the renderer - so hovering and picking
 * rebuild no ground, and the outline lies over the terrain wherever the view
 * is moved to.
 *
 * The trace is the same reach a click is measured against, at the weight a
 * click needs, so what is outlined is exactly what a click inside it picks.
 * It is traced as a contour over a grid rather than written per kind, so a
 * mountain dropped at a point, a footprint of any kind, and a peak carrying on
 * across a seam are all outlined by one piece of arithmetic.
 *
 * Pure module with no DOM or Three.js dependency: the drawing context and the
 * projection are handed in, so what is traced and what is stroked can be unit
 * tested in Node.
 */

import { placementReach, PICK_WEIGHT } from './build-select.js';
import { footprintSampler, footprintBounds, polygonPoints, flattenPath, COMBINE_KIND } from './environment/footprints.js';
import { canvasPickBounds } from './build-picking.js';
import { AXIS_COLOURS } from './gumball.js';
import { TOP_WEIGHT, EXTRUDE_SURFACES_DECLARED } from './extrude.js';
import { isObject, objectFootprint } from './objects.js';

/**
 * How many cells across the canvas an outline is traced over. A canvas is a
 * few hundred metres to a cell at this, which follows a mountain's ellipse
 * closely, and a trace is a few milliseconds - made once when a placement
 * changes, not once a frame.
 */
export const OUTLINE_CELLS = 256;

/** The placement under the pointer: thin and light, a hint at what a click would take. */
export const HOVER_OUTLINE = Object.freeze({
    width: 1.5,
    colour: 'rgba(255, 255, 255, 0.8)',
    under: Object.freeze({ width: 3.5, colour: 'rgba(6, 29, 67, 0.35)' })
});

/** The placement in hand: firm, in the selection's blue, over the dock's navy so it reads on snow. */
export const CHOSEN_OUTLINE = Object.freeze({
    width: 3,
    colour: '#7fd8ff',
    under: Object.freeze({ width: 6, colour: 'rgba(6, 29, 67, 0.6)' })
});

/**
 * Where a weight crosses `level` over a square, as line segments
 * `[x1, z1, x2, z2]` in the square's own frame.
 *
 * Marching squares: `weigh` is sampled at the corners of a grid of `cells`
 * cells across `bounds`, and each cell whose corners lie on both sides of the
 * level is crossed by a segment between its edges, each end placed along its
 * edge where the weight between the two corners would reach the level. A
 * saddle - two opposite corners in, two out - is settled by the middle of the
 * cell, so a contour never crosses itself.
 *
 * A region running over the edge of the square is cut there rather than closed
 * along it, because the part beyond is the part that carries on across the
 * seam, and it is traced where it comes back in on the opposite side.
 */
export function contourSegments(weigh, bounds, cells = OUTLINE_CELLS, level = PICK_WEIGHT) {
    const across = Math.max(1, Math.round(cells));
    const width  = bounds.maxX - bounds.minX;
    const depth  = bounds.maxZ - bounds.minZ;
    const stepX  = width / across;
    const stepZ  = depth / across;
    const stride = across + 1;
    const xAt    = i => bounds.minX + i * stepX;
    const zAt    = j => bounds.minZ + j * stepZ;

    const grid = new Float64Array(stride * stride);
    for (let j = 0; j <= across; j++) {
        for (let i = 0; i <= across; i++) grid[j * stride + i] = weigh(xAt(i), zAt(j));
    }

    const segments = [];

    // Where along an edge the level is crossed, as a share of the way from the
    // first corner to the second.
    const share = (from, to) => {
        const span = to - from;
        return span === 0 ? 0.5 : Math.min(Math.max((level - from) / span, 0), 1);
    };

    for (let j = 0; j < across; j++) {
        for (let i = 0; i < across; i++) {
            // The corners, round the cell: low x low z, high x low z, high x
            // high z, low x high z.
            const a = grid[j * stride + i];
            const b = grid[j * stride + i + 1];
            const c = grid[(j + 1) * stride + i + 1];
            const d = grid[(j + 1) * stride + i];

            const index = (a >= level ? 1 : 0) | (b >= level ? 2 : 0) | (c >= level ? 4 : 0) | (d >= level ? 8 : 0);
            if (index === 0 || index === 15) continue;

            const x0 = xAt(i), x1 = xAt(i + 1);
            const z0 = zAt(j), z1 = zAt(j + 1);

            // The four edges, each crossed where the level falls along it.
            const bottom = () => [x0 + share(a, b) * stepX, z0];
            const right  = () => [x1, z0 + share(b, c) * stepZ];
            const top    = () => [x0 + share(d, c) * stepX, z1];
            const left   = () => [x0, z0 + share(a, d) * stepZ];

            const join = (p, q) => segments.push([p[0], p[1], q[0], q[1]]);
            const middle = (a + b + c + d) / 4 >= level;

            switch (index) {
                case 1: case 14: join(left(), bottom()); break;
                case 2: case 13: join(bottom(), right()); break;
                case 3: case 12: join(left(), right()); break;
                case 4: case 11: join(right(), top()); break;
                case 6: case 9:  join(bottom(), top()); break;
                case 7: case 8:  join(left(), top()); break;
                // The saddles: the middle says whether the two corners that
                // are in are joined across it or cut off from each other.
                case 5:
                    if (middle) { join(left(), top()); join(bottom(), right()); }
                    else        { join(left(), bottom()); join(right(), top()); }
                    break;
                case 10:
                    if (middle) { join(left(), bottom()); join(right(), top()); }
                    else        { join(left(), top()); join(bottom(), right()); }
                    break;
            }
        }
    }

    return segments;
}

/**
 * A footprint's weight traced at `level`, as segments in the canvas's frame -
 * the contour of `contourSegments`, taken over the region's own square rather
 * than over the whole canvas.
 *
 * `cells` cells across a 16,000 unit canvas is 62.5 units to a cell, and
 * Extrude accepts a region 40 units across: a 200 unit region's ground at full
 * cover is about 100 units wide, which is between one and two cells, so where
 * it happened to fall on that grid decided whether a contour was found at all.
 * Two drives of the same 200 unit block gave a rim of 83 pixels and a rim of 1.
 * Over the region's own square the cell is the region's own size divided, so a
 * rim reads the same at every size Extrude accepts.
 *
 * A region is still traced within the canvas, in as many squares as it has
 * repeats reaching it: the part of it past a seam is the part that carries on
 * across that seam, and it is traced where it comes back in on the opposite
 * side, exactly as a trace over the whole canvas cut it there. The squares are
 * a canvas apart and no wider than one, so no two of them overlap and no
 * crossing is traced twice.
 *
 * A region as wide as the canvas, or one of no readable kind, is traced over
 * the canvas as it always was - there is nothing to be gained by tightening a
 * square to the thing it already is.
 */
export function footprintContour(footprint, size = 0, cells = OUTLINE_CELLS, level = PICK_WEIGHT) {
    if (!(Number(size) > 0)) return [];
    const weigh = footprintSampler(footprint, size);
    return traceSquares(footprint, Number(size), cells)
        .flatMap(square => contourSegments(weigh, square.bounds, square.cells, level));
}

/** The squares of the canvas a footprint is traced over, each with the cells across it. */
function traceSquares(footprint, size, cells) {
    const canvas = canvasPickBounds(size);
    const whole = [{ bounds: canvas, cells }];

    const box = footprintBounds(footprint);
    if (box == null) return whole;

    const across = Math.max(box.maxX - box.minX, box.maxZ - box.minZ);
    if (!(across > 0) || across >= size) return whole;

    // The cell the region would be traced at on its own, which every square
    // keeps - so a region cut by a seam is drawn at one detail either side.
    const cell = across / Math.max(1, Math.round(cells));
    const squares = [];

    for (const shiftX of [-size, 0, size]) {
        for (const shiftZ of [-size, 0, size]) {
            const minX = Math.max(box.minX + shiftX, canvas.minX);
            const maxX = Math.min(box.maxX + shiftX, canvas.maxX);
            const minZ = Math.max(box.minZ + shiftZ, canvas.minZ);
            const maxZ = Math.min(box.maxZ + shiftZ, canvas.maxZ);
            if (!(maxX > minX) || !(maxZ > minZ)) continue;
            squares.push({
                bounds: { minX, maxX, minZ, maxZ },
                cells: Math.ceil(Math.max(maxX - minX, maxZ - minZ) / cell)
            });
        }
    }

    return squares.length > 0 ? squares : whole;
}

/**
 * The outline of a placement on a canvas `size` wide, as segments in the
 * canvas's frame: its reach traced at the weight a click needs.
 *
 * Over the canvas rather than over the placement's own square, because a
 * placement's reach is a weight and not a footprint - a mountain's is several
 * peaks - and there is no one square to tighten to. A placement small enough to
 * fall between the canvas's cells is an object, which is traced round instead.
 */
export function placementOutline(placement, size = 0, cells = OUTLINE_CELLS) {
    if (!(Number(size) > 0)) return [];
    // An object is far smaller than a cell of the contour, so its footprint
    // is traced round as it stands rather than found by weighing the canvas.
    if (isObject(placement)) {
        const loop = footprintLoop(objectFootprint(placement));
        return loop.map(([x, z], i) => {
            const [nx, nz] = loop[(i + 1) % loop.length];
            return [x, z, nx, nz];
        });
    }
    return contourSegments(placementReach(placement, size), canvasPickBounds(size), cells, PICK_WEIGHT);
}

/**
 * An outline as it falls on the screen: each end of each segment stood on the
 * ground under it - `heightAt(x, z)` - and handed to `project(x, y, z)`, which
 * answers `{ x, y }` in the overlay's pixels or null for a point the camera
 * cannot see. A segment either end of which is out of view is left out rather
 * than drawn to somewhere it is not.
 */
export function projectOutline(segments, heightAt, project) {
    const drawn = [];
    for (const [x1, z1, x2, z2] of segments ?? []) {
        const from = project(x1, heightAt(x1, z1), z1);
        if (from == null) continue;
        const to = project(x2, heightAt(x2, z2), z2);
        if (to == null) continue;
        drawn.push([from.x, from.y, to.x, to.y]);
    }
    return drawn;
}

/** Strokes projected segments onto a 2D context in a style: its under-stroke first, then itself. */
export function strokeOutline(ctx, drawn, style) {
    if (!drawn?.length || style == null) return;

    for (const pass of [style.under, style]) {
        if (pass == null) continue;
        ctx.lineWidth = pass.width;
        ctx.strokeStyle = pass.colour;
        ctx.beginPath();
        for (const [x1, y1, x2, y2] of drawn) {
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
        }
        ctx.stroke();
    }
}

/**
 * The marquee, the rectangle a shifted drag on the canvas draws to select what
 * it reaches: the selection's own blue, dashed, over a wash of it so the
 * rectangle reads over ground of any colour.
 *
 * Dashed because it is not a thing on the ground. Every other outline the
 * overlay draws is a placement's own edge, drawn solid and standing on the
 * terrain; the marquee is a gesture on the screen, and the dashes are what say
 * so without a second colour.
 */
export const MARQUEE_OUTLINE = Object.freeze({
    width: 1.5,
    colour: '#7fd8ff',
    dash: Object.freeze([6, 4]),
    fill: 'rgba(127, 216, 255, 0.12)'
});

/**
 * Draws the marquee: `rect` is `{ left, top, right, bottom }` in screen
 * pixels, as `screenRect` in `js/build-select.js` answers it, and null draws
 * nothing - which is the usual state of the overlay.
 */
export function strokeMarquee(ctx, rect, style = MARQUEE_OUTLINE) {
    if (rect == null || style == null) return;

    const width  = rect.right - rect.left;
    const height = rect.bottom - rect.top;
    if (!(width > 0) && !(height > 0)) return;

    ctx.save();
    ctx.fillStyle = style.fill;
    ctx.fillRect(rect.left, rect.top, width, height);
    ctx.setLineDash([...style.dash]);
    ctx.lineWidth = style.width;
    ctx.strokeStyle = style.colour;
    ctx.strokeRect(rect.left, rect.top, width, height);
    ctx.restore();
}

// --- The gumball -------------------------------------------------------------------

/**
 * Draws a gumball laid out by `gumballLayout` in `js/gumball.js`, in the art's
 * own colours: the arcs and the dashed lines first, then the squares, the
 * arrows, the ticks and the dots, and the white centre over everything. The
 * handle under the pointer, `hovered`, is drawn over a white edge, which is
 * what the art's hover states do to an arc.
 */
export function strokeGumball(ctx, layout, hovered = null, colours = AXIS_COLOURS) {
    if (!layout?.handles?.length) return;

    const order = ['turn', 'extent', 'arrow', 'stand', 'spread', 'centre'];
    const handles = [...layout.handles].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));

    for (const handle of handles) {
        const colour = handle.axis ? colours[handle.axis] : '#ffffff';
        const lit = handle.id === hovered;
        ctx.setLineDash([]);
        ctx.lineCap = 'round';

        if (handle.kind === 'turn') {
            if (lit) strokePath(ctx, handle.points, 6, GUMBALL_LIT);
            strokePath(ctx, handle.points, lit ? 3 : 2, colour);
        } else if (handle.kind === 'extent') {
            ctx.setLineDash([2, 4]);
            strokePath(ctx, [handle.from, handle.at], 1.5, colour);
            ctx.setLineDash([]);
            const size = handle.half * 2;
            ctx.fillStyle = lit ? colour : '#ffffff';
            ctx.fillRect(handle.at.x - handle.half, handle.at.y - handle.half, size, size);
            ctx.lineWidth = lit ? 2.5 : 1.5;
            ctx.strokeStyle = lit ? GUMBALL_LIT : colour;
            ctx.strokeRect(handle.at.x - handle.half, handle.at.y - handle.half, size, size);
        } else if (handle.kind === 'arrow') {
            if (lit) strokePath(ctx, [handle.from, handle.to], 7, GUMBALL_LIT);
            strokePath(ctx, [handle.from, handle.to], 3, colour);
            fillHead(ctx, handle.from, handle.to, colour, lit);
        } else if (handle.kind === 'stand') {
            if (lit) strokePath(ctx, [handle.from, handle.to], 7, GUMBALL_LIT);
            strokePath(ctx, [handle.from, handle.to], 3, colour);
        } else if (handle.kind === 'spread' || handle.kind === 'centre') {
            ctx.beginPath();
            ctx.arc(handle.at.x, handle.at.y, handle.radius, 0, Math.PI * 2);
            ctx.fillStyle = handle.kind === 'centre' ? '#ffffff' : colour;
            ctx.fill();
            ctx.lineWidth = lit ? 3 : 1.5;
            ctx.strokeStyle = lit ? GUMBALL_LIT : handle.kind === 'centre' ? '#000000' : colour;
            ctx.stroke();
        }
    }
    ctx.setLineDash([]);
}

/** The edge a hovered handle is drawn over. */
export const GUMBALL_LIT = '#ffffff';

/** The start point's green, as Insert Plane's art draws it, and the disc's fill. */
export const START_COLOUR = '#00db95';
export const START_FILL   = 'rgba(0, 219, 149, 0.3)';

/** The knob's radius on the screen, and how near a press has to land to take it, in pixels. */
export const START_KNOB_RADIUS = 7;
export const START_KNOB_HIT    = 14;

/**
 * Draws the start point laid out on the screen: `disc`, the ring round it on
 * the ground, filled in its green; an arrow from `centre` out along its heading
 * to `knob`; and, with `knob` asked for, the white knob at the arrow's end that
 * is dragged round to turn it - green while it is held.
 */
export function strokeStartPoint(ctx, layout, { knob = true, lit = false } = {}) {
    if (layout?.centre == null) return;
    const { centre, disc = [], knob: tip = null } = layout;
    ctx.setLineDash([]);
    ctx.lineCap = 'round';

    if (disc.length > 2) {
        ctx.beginPath();
        disc.forEach((point, i) => (i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
        ctx.closePath();
        ctx.fillStyle = START_FILL;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = START_COLOUR;
        ctx.stroke();
    }

    if (tip == null) return;
    strokePath(ctx, [centre, tip], 3, START_COLOUR);
    fillHead(ctx, centre, tip, START_COLOUR, false);
    if (!knob) return;

    ctx.beginPath();
    ctx.arc(tip.x, tip.y, START_KNOB_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = lit ? START_COLOUR : '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = lit ? GUMBALL_LIT : START_COLOUR;
    ctx.stroke();
}

function strokePath(ctx, points, width, colour) {
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.beginPath();
    points.forEach((point, i) => (i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
    ctx.stroke();
}

/** An arrowhead at the end of a shaft, the shape the art draws: long and narrow. */
function fillHead(ctx, from, to, colour, lit) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length, uy = dy / length;
    const back = { x: to.x - ux * 13, y: to.y - uy * 13 };
    ctx.beginPath();
    ctx.moveTo(to.x + ux * 4, to.y + uy * 4);
    ctx.lineTo(back.x - uy * 5, back.y + ux * 5);
    ctx.lineTo(back.x + uy * 5, back.y - ux * 5);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
    if (lit) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = GUMBALL_LIT;
        ctx.stroke();
    }
}

// --- A region's own edge: the selection, and a shape being drawn --------------

/**
 * How far apart, in world units, the points of a region's edge are stood on
 * the ground: near enough that a side of a box crossing a hill goes over it
 * rather than through it.
 */
export const PATH_STEP = 120;

/** The selection: a dashed white line lying on the ground, which is how the artwork marks one. */
export const SELECTION_OUTLINE = Object.freeze({
    width: 2,
    colour: '#ffffff',
    dash: Object.freeze([10, 7]),
    under: Object.freeze({ width: 4, colour: 'rgba(6, 29, 67, 0.5)' })
});

/** A shape as it is being drawn, before it is let go of: a solid line in the lasso art's blue. */
export const DRAWING_OUTLINE = Object.freeze({
    width: 2,
    colour: '#87ceeb',
    under: Object.freeze({ width: 4, colour: 'rgba(6, 29, 67, 0.5)' })
});

/** A road previewed snapped to the open end it will join: outlined green, as the start point is, rather than the blue of a piece placed free. */
export const SNAPPED_OUTLINE = Object.freeze({
    width: 2.5,
    colour: '#00db95',
    under: Object.freeze({ width: 5, colour: 'rgba(6, 29, 67, 0.5)' })
});

/**
 * A region's edge as one closed loop of `[x, z]` points in the canvas's frame,
 * traced from what it is rather than contoured from its weight: the corners of
 * a ring, a box's sides with its corners rounded, an ellipse or a disc sampled
 * round. Its weight is zero exactly here, which is where a drop inside it stops
 * being allowed. Empty for a footprint that is not a region.
 */
export function footprintLoop(footprint) {
    if (footprint == null) return [];
    const turn = (x, z, angle = 0) => [x * Math.cos(angle) - z * Math.sin(angle), x * Math.sin(angle) + z * Math.cos(angle)];
    const around = (count, at) => Array.from({ length: count }, (_, i) => at((i / count) * Math.PI * 2));

    switch (footprint.kind) {
        case 'ring': {
            const points = (footprint.points ?? []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
            return points.length >= 3 ? points.map(([x, z]) => [x, z]) : [];
        }
        case 'polygon':
            return polygonPoints(footprint);
        case 'path':
            return flattenPath(footprint).map(([x, z]) => [x, z]);
        case 'disc': {
            const { x = 0, z = 0, radius = 0 } = footprint;
            return radius > 0 ? around(64, t => [x + Math.cos(t) * radius, z + Math.sin(t) * radius]) : [];
        }
        case 'ellipse': {
            const { x = 0, z = 0, radiusX = 0, radiusZ = 0, angle = 0 } = footprint;
            if (!(radiusX > 0) || !(radiusZ > 0)) return [];
            return around(72, t => {
                const [dx, dz] = turn(Math.cos(t) * radiusX, Math.sin(t) * radiusZ, angle);
                return [x + dx, z + dz];
            });
        }
        case 'rect': {
            const { x = 0, z = 0, width = 0, depth = 0, angle = 0 } = footprint;
            if (!(width > 0) || !(depth > 0)) return [];
            const hx = width / 2, hz = depth / 2;
            const corner = Math.min(Math.max(Number(footprint.corner) || 0, 0), hx, hz);
            const loop = [];
            // Each corner's arc, from its centre inset by the corner's radius;
            // a corner of nothing is the corner itself.
            const corners = [[hx, hz, 0], [-hx, hz, Math.PI / 2], [-hx, -hz, Math.PI], [hx, -hz, Math.PI * 1.5]];
            for (const [cx, cz, from] of corners) {
                const ox = cx - Math.sign(cx) * corner;
                const oz = cz - Math.sign(cz) * corner;
                const steps = corner > 0 ? 8 : 0;
                for (let i = 0; i <= steps; i++) {
                    const t = from + (i / Math.max(steps, 1)) * (Math.PI / 2);
                    const [dx, dz] = turn(ox + Math.cos(t) * corner, oz + Math.sin(t) * corner, angle);
                    loop.push([x + dx, z + dz]);
                }
            }
            return loop;
        }
        default:
            return [];
    }
}

/**
 * A run of points with more put in between, so no two that follow each other
 * are further apart than `step` - which is what lets the run be stood on the
 * ground point by point and lie over a hill rather than cut through it.
 * `closed` runs on from the last point back to the first.
 */
export function subdividePath(points, step = PATH_STEP, closed = false) {
    const out = [];
    const count = points?.length ?? 0;
    const legs = closed ? count : count - 1;
    for (let i = 0; i < legs; i++) {
        const [x1, z1] = points[i];
        const [x2, z2] = points[(i + 1) % count];
        const pieces = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / step));
        for (let j = 0; j < pieces; j++) out.push([x1 + (x2 - x1) * j / pieces, z1 + (z2 - z1) * j / pieces]);
    }
    if (count > 0) out.push(closed ? [...points[0]] : [...points[count - 1]]);
    return out;
}

/**
 * The pieces of a run that lie on a canvas `size` wide, wherever it repeats:
 * the run itself and its eight neighbours a canvas width away, each cut where
 * it leaves the square - so a region drawn over an edge is drawn carrying on
 * across the opposite one, as the ground it reaches does.
 */
export function canvasPieces(points, size = 0) {
    if (!(size > 0) || !points?.length) return points?.length ? [points] : [];
    const half = size / 2;
    const inside = ([x, z]) => x >= -half && x <= half && z >= -half && z <= half;
    const pieces = [];

    for (const i of [-1, 0, 1]) {
        for (const j of [-1, 0, 1]) {
            let run = [];
            for (const [x, z] of points) {
                const shifted = [x + i * size, z + j * size];
                if (inside(shifted)) run.push(shifted);
                else if (run.length) { if (run.length > 1) pieces.push(run); run = []; }
            }
            if (run.length > 1) pieces.push(run);
        }
    }
    return pieces;
}

/**
 * A run of canvas points as it falls on the screen: each stood on the ground
 * and projected, and broken wherever one is out of view - `project` answers
 * null for those - so a line is never drawn to somewhere it is not.
 */
export function projectPath(points, heightAt, project) {
    const paths = [];
    let run = [];
    for (const [x, z] of points ?? []) {
        const at = project(x, heightAt(x, z), z);
        if (at) run.push(at);
        else if (run.length) { if (run.length > 1) paths.push(run); run = []; }
    }
    if (run.length > 1) paths.push(run);
    return paths;
}

/**
 * A cover stroke as it is being drawn: the region the stamp sweeps, in the
 * lasso art's blue and pale enough to see the ground through - so a stroke
 * reads as what it will cover before it is let go of and the ground is drawn
 * with it. See `strokeRibbon`.
 */
export const COVER_TRAIL = Object.freeze({ colour: 'rgba(135, 206, 235, 0.4)' });

/**
 * An erase stroke as it is being drawn: red for one that takes, and green for
 * one laid with `alt` held, which puts back - so which way a stroke goes is
 * seen before it is let go of.
 */
export const ERASE_TRAIL = Object.freeze({ colour: 'rgba(255, 96, 96, 0.4)', restore: 'rgba(120, 220, 120, 0.45)' });

/**
 * A sculpt stroke as it is being drawn, in the three colours the modifier keys
 * put it in: the ground raised in a warm tan, lowered with `ctrl` held in a
 * cool blue, and smoothed with `shift` held in the palette's own white - so
 * which way the ground is about to move is seen before the stroke is let go of,
 * as it is with Erase.
 *
 * `smooth` is read before `invert`, because `shift` reaches the smoothing
 * whatever the live tool is and `ctrl` only works the live tool the other way.
 */
export const SCULPT_TRAIL = Object.freeze({
    raise:  'rgba(214, 180, 128, 0.42)',
    lower:  'rgba(120, 170, 235, 0.42)',
    smooth: 'rgba(240, 240, 240, 0.38)'
});

/** The colour a sculpt stroke is drawn in, by the keys held at its press. */
export function sculptTrailColour({ ctrl = false, shift = false } = {}) {
    if (shift) return SCULPT_TRAIL.smooth;
    return ctrl ? SCULPT_TRAIL.lower : SCULPT_TRAIL.raise;
}

/**
 * The brush's two rings on the ground, as closed runs of canvas points: its
 * reach, and where its falloff starts - see `sculptRings`.
 *
 * Drawn on the ground rather than as a stamp on the glass, because a landscape
 * brush is a radius in the world: the rings have to grow and shrink with the
 * camera the way the ground does, or the pilot is shown a circle that is not
 * the circle the stroke will cover. The inner ring is left out where it would
 * fall on the outer one, which is a brush with no falloff at all.
 */
export function brushRingLoops(point, rings, around = 48) {
    if (point == null || !(rings?.reach > 0)) return [];
    const loop = radius => Array.from({ length: around }, (_, i) => {
        const t = (i / around) * Math.PI * 2;
        return [point.x + Math.cos(t) * radius, point.z + Math.sin(t) * radius];
    });
    const loops = [loop(rings.reach)];
    if (rings.full > 0 && rings.full < rings.reach) loops.push(loop(rings.full));
    return loops;
}

/** How many points a stamp's rounded corner is drawn with. */
const STAMP_CORNER_POINTS = 6;

/**
 * The cover tool's stamp on the screen: a rounded rectangle `width` across and
 * `depth` down, centred on `x`, `y`, its corners rounded by `corner` - held to
 * half the shorter side - as a closed run of screen points. It follows the
 * pointer, so the pilot sees the stamp a press would lay before pressing.
 */
export function stampOutline(x, y, width, depth, corner = 0) {
    const hw = Math.max(Number(width) || 0, 0) / 2;
    const hd = Math.max(Number(depth) || 0, 0) / 2;
    if (!(hw > 0) || !(hd > 0)) return [];

    const r = Math.min(Math.max(Number(corner) || 0, 0), hw, hd);
    const centres = [[hw - r, -hd + r, -Math.PI / 2], [hw - r, hd - r, 0], [-hw + r, hd - r, Math.PI / 2], [-hw + r, -hd + r, Math.PI]];
    const points = [];
    for (const [cx, cy, start] of centres) {
        for (let i = 0; i <= STAMP_CORNER_POINTS; i++) {
            const angle = start + (i / STAMP_CORNER_POINTS) * Math.PI / 2;
            points.push({ x: x + cx + Math.cos(angle) * r, y: y + cy + Math.sin(angle) * r });
        }
    }
    points.push({ ...points[0] });
    return points;
}

/** How many points a joint between two stretches of a stroke is drawn round with. */
const RIBBON_JOINT_POINTS = 16;

/**
 * A stroke as the region it covers, in the canvas's frame: closed outlines
 * whose union is everywhere the stroke's footprint reaches - a band of the
 * stamp's width down each stretch, a disc at each joint, where the footprint
 * is measured from the nearest point of the way and so rounds every corner,
 * and the stamp itself at either end, turned to the stretch it ends, as the
 * footprint ends it. A stroke of one point is the stamp it was pressed as.
 *
 * It is what a stroke being drawn is shown as: worked out in world units from
 * the samples stood on the ground and the stamp the brush comes to at the
 * press, then stood on the ground and projected, so the stroke on the screen
 * is the stroke the footprint will hold - as wide here as it will be there,
 * however the ground falls away from the camera along it.
 *
 * Every outline runs the same way round, so filled as one path the overlaps
 * are filled once.
 */
export function strokeRibbon({ points, stamp } = {}) {
    const path = (points ?? []).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]))
        .filter((p, i, all) => i === 0 || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);
    const width = Math.max(Number(stamp?.width) || 0, 0);
    const depth = Math.max(Number(stamp?.depth) || 0, 0);
    if (path.length === 0 || !(width > 0) || !(depth > 0)) return [];

    const half   = width / 2;
    const corner = Math.max(Number(stamp?.corner) || 0, 0);
    if (path.length === 1) return [anticlockwise(orientedBox(path[0], [0, 1], half, depth / 2, corner))];

    const loops = [];
    for (let i = 1; i < path.length; i++) {
        const [ax, az] = path[i - 1], [bx, bz] = path[i];
        const length = Math.hypot(bx - ax, bz - az);
        const nx = (bz - az) / length * half, nz = -(bx - ax) / length * half;
        loops.push([[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]);
        if (i < path.length - 1) {
            loops.push(Array.from({ length: RIBBON_JOINT_POINTS }, (_, k) => {
                const t = (k / RIBBON_JOINT_POINTS) * Math.PI * 2;
                return [bx + Math.cos(t) * half, bz + Math.sin(t) * half];
            }));
        }
    }

    // Each end is the stamp, centred on the end sample and laid along the
    // stretch it ends.
    const ends = [[path[0], path[1]], [path[path.length - 1], path[path.length - 2]]];
    for (const [end, from] of ends) {
        const length = Math.hypot(end[0] - from[0], end[1] - from[1]);
        loops.push(orientedBox(end, [(end[0] - from[0]) / length, (end[1] - from[1]) / length], half, depth / 2, corner));
    }

    return loops.map(anticlockwise);
}

/**
 * A box centred on `centre`, `halfAlong` either way along the unit direction
 * `along` and `halfAcross` either side of it, its corners rounded by `corner`
 * held to half the shorter side, as a closed outline.
 */
function orientedBox(centre, along, halfAcross, halfAlong, corner) {
    const [ux, uz] = along;
    const vx = uz, vz = -ux;
    const r = Math.min(corner, halfAcross, halfAlong);
    const loop = [];
    // Each corner's arc about its centre, inset by the radius, a quarter turn
    // apiece; a corner of nothing is the corner itself.
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    corners.forEach(([sa, sc], k) => {
        const ca = sa * (halfAlong - r), cc = sc * (halfAcross - r);
        const steps = r > 0 ? STAMP_CORNER_POINTS : 0;
        for (let i = 0; i <= steps; i++) {
            const t = (k + i / Math.max(steps, 1)) * Math.PI / 2;
            const a = ca + Math.cos(t) * r, c = cc + Math.sin(t) * r;
            loop.push([centre[0] + ux * a + vx * c, centre[1] + uz * a + vz * c]);
        }
    });
    return loop;
}

/** An outline run anticlockwise in the canvas's frame, reversed where it ran the other way. */
function anticlockwise(loop) {
    let area = 0;
    for (let i = 0; i < loop.length; i++) {
        const [x1, z1] = loop[i], [x2, z2] = loop[(i + 1) % loop.length];
        area += x1 * z2 - x2 * z1;
    }
    return area < 0 ? [...loop].reverse() : loop;
}

/** Fills runs of screen points as one region, so where they overlap is filled once. */
export function fillRegion(ctx, runs, colour) {
    if (!runs?.length || !colour) return;
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (const run of runs) {
        if (run.length < 3) continue;
        run.forEach((point, i) => (i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
        ctx.closePath();
    }
    ctx.fill('nonzero');
}

/**
 * The colour a paint stroke being drawn is shown in: the brush's colour, as
 * opaque as its opacity says, within what still lets the ground be seen
 * through it - a stroke is shown on the ground before it is laid there.
 */
export function paintTrailColour(rgb, opacity = 1) {
    const [r, g, b] = (rgb ?? [0, 0, 0]).map(channel => Math.round(Math.min(Math.max(Number(channel) || 0, 0), 1) * 255));
    const alpha = 0.25 + 0.45 * Math.min(Math.max(Number(opacity) || 0, 0), 1);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

/**
 * Extrude's region, in the red the surface stage outlines a chosen surface in:
 * red wherever it appears means what Extrude acts on. A selection is drawn
 * solid in it while Extrude is live, since there it is the thing that will be
 * lifted rather than a clip; once shapes are drawn into it, the region they
 * come to is filled and edged with dashes; and an extrusion pulled up is
 * previewed as its outline on the ground and at the height reached.
 */
export const EXTRUDE_REGION = Object.freeze({
    width: 2.5,
    colour: '#ff4040',
    under: Object.freeze({ width: 5, colour: 'rgba(6, 29, 67, 0.5)' })
});

export const EXTRUDE_PENDING = Object.freeze({
    width: 2,
    colour: '#ff4040',
    dash: Object.freeze([10, 7]),
    under: Object.freeze({ width: 4, colour: 'rgba(6, 29, 67, 0.5)' })
});

export const EXTRUDE_FILL = 'rgba(255, 64, 64, 0.22)';

// --- The snapping grid ------------------------------------------------------------

/**
 * The grid drawn round the pointer while a snapped move is switched on: faint,
 * thin and with nothing under it, because it is a guide the pointer is read
 * against rather than a thing on the canvas.
 */
export const SNAP_GRID_LINES = Object.freeze({
    width: 1,
    colour: 'rgba(255, 255, 255, 0.22)'
});

/**
 * How many cells of the grid are drawn either side of the pointer.
 *
 * The grid is a local guide and not a floor laid over the canvas: six cells
 * each way is enough to see which line a placement is about to land on, and
 * bounds what it costs - 13 lines each way at 13 points a line is 338 readings
 * of the ground a frame, where a grid drawn over a 16,000 unit canvas at 10
 * metres would be 1,601 lines.
 */
export const SNAP_GRID_CELLS = 6;

/** How few screen pixels a drawn cell may come to before the grid is drawn coarser. */
export const SNAP_GRID_LEAST_PIXELS = 12;

/**
 * How far apart the grid is *drawn*, which is the step it snaps to or a
 * doubling of it - whichever is the first that a cell of it covers
 * `SNAP_GRID_LEAST_PIXELS` on the screen.
 *
 * Measured in Chromium rather than reasoned about: at the hold's distance over
 * a 16,000 unit canvas, one screen pixel is 27 units, so a 10 metre grid drawn
 * six cells each way came to 36 lit pixels - a speck at the middle of the
 * screen, which is a grid nobody can use. Drawing more cells is the wrong
 * answer twice over: the cells would still be sub-pixel, and each one costs a
 * reading of the ground every frame.
 *
 * **Every line drawn is still a line a snapped move lands on**, because a
 * doubling of the step is on the grid. What a coarse view loses is the lines
 * between them, which it could not have drawn anyway.
 */
export function snapGridStep(step, unitsPerPixel = 0, least = SNAP_GRID_LEAST_PIXELS) {
    const size = Number(step);
    if (!(size > 0)) return 0;

    const want = Math.max(Number(unitsPerPixel) || 0, 0) * Math.max(Number(least) || 0, 0);
    if (!(want > size)) return size;
    return size * 2 ** Math.ceil(Math.log2(want / size));
}

/**
 * The grid round a point, as runs of `[x, z]` points in the canvas's frame -
 * the shape `screenRuns` takes, each run a line drawn across the cells.
 *
 * The lines are given a point at every crossing rather than two points each,
 * so a line drapes over the ground it is drawn on instead of cutting through a
 * hill between its ends - the same reason a region's edge is subdivided before
 * it is projected.
 *
 * The grid is read off the point snapped to it, so the lines stand still while
 * the pointer moves across a cell and step over when it crosses into the next
 * one: a grid that followed the pointer exactly would never show which line a
 * placement was about to land on, which is the whole of what it is for.
 *
 * `step` is what it is *drawn* at, which `snapGridStep` reads off the view -
 * not necessarily what a drag snaps to. `[]` for a step of nothing, which is
 * how a switch that is off is written.
 */
export function snapGridRuns(at, step = 0, cells = SNAP_GRID_CELLS) {
    const size = Number(step);
    const across = Math.max(Math.round(Number(cells) || 0), 1);
    if (!(size > 0) || at == null) return [];

    const originX = Math.round((Number(at.x) || 0) / size) * size;
    const originZ = Math.round((Number(at.z) || 0) / size) * size;
    const marks = [];
    for (let i = -across; i <= across; i++) marks.push(i * size);

    const runs = [];
    for (const offset of marks) {
        runs.push(marks.map(along => [originX + offset, originZ + along]));
        runs.push(marks.map(along => [originX + along, originZ + offset]));
    }
    return runs;
}

export const EXTRUDE_PRISM = Object.freeze({
    width: 2,
    colour: '#ff4040',
    under: Object.freeze({ width: 4, colour: 'rgba(6, 29, 67, 0.5)' })
});

/** Strokes screen paths in a style: its under-stroke, then itself, dashed where the style says. */
export function strokePaths(ctx, paths, style) {
    if (!paths?.length || style == null) return;
    for (const pass of [style.under, style]) {
        if (pass == null) continue;
        ctx.setLineDash?.(pass === style && style.dash ? [...style.dash] : []);
        ctx.lineWidth = pass.width;
        ctx.strokeStyle = pass.colour;
        ctx.beginPath();
        for (const path of paths) {
            path.forEach((point, i) => (i === 0 ? ctx.moveTo(point.x, point.y) : ctx.lineTo(point.x, point.y)));
        }
        ctx.stroke();
    }
    ctx.setLineDash?.([]);
}

// --- A selection of shapes combined -----------------------------------------------

/**
 * The weight a combined region's edge is traced at: a hair inside where it
 * reaches nothing, so the line lies on the outer edge of the feathers.
 */
export const EDGE_LEVEL = 0.01;

/**
 * The edge of a region with no one outline of its own - shapes added to a
 * selection, drawn inside it or cut out of it - as runs of canvas points, the
 * contour of its weight chained end to end so a dashed line flows along it.
 * Traced through the region's wrapped weight, so it is drawn on both sides of a
 * seam it crosses. A region that has an outline of its own is better drawn from
 * `footprintLoop`, which is its exact edge.
 */
export function regionEdges(footprint, size = 0, cells = OUTLINE_CELLS) {
    return chainSegments(footprintContour(footprint, size, cells, EDGE_LEVEL));
}

/**
 * The weight the top's rim is traced at: a hair short of the whole of it, so
 * the line falls between the sampled corners rather than on them - traced at
 * exactly the whole, every crossing lands on a corner that two of its edges
 * share, and the chain breaks into stray pieces there.
 */
const TOP_LEVEL = TOP_WEIGHT - 1e-6;

/**
 * The edge of one surface of an extrusion standing on `footprint`, as runs of
 * canvas points: the top's where the footprint stops wholly covering the
 * ground, and the wall's on both sides of the band it is - its foot, where
 * the footprint reaches nothing, and its head, where the top begins. Traced
 * from the footprint's weight at the levels `surfaceAt` reads, so the line
 * goes round exactly the ground a click there chooses. Nothing for a surface
 * an extrusion does not have.
 */
export function surfaceEdges(footprint, surface, size = 0, cells = OUTLINE_CELLS) {
    if (!(Number(size) > 0) || footprint == null || !EXTRUDE_SURFACES_DECLARED[surface]) return [];
    const levels = surface === 'top' ? [TOP_LEVEL] : [EDGE_LEVEL, TOP_LEVEL];
    return levels.flatMap(level => chainSegments(footprintContour(footprint, size, cells, level)));
}

/** True for a region that is drawn from its contour rather than its own outline. */
export function contoured(footprint) {
    return footprint?.kind === COMBINE_KIND;
}

/**
 * Segments that meet end to end joined into runs of points: each run followed
 * from a loose end, or round a loop from anywhere on it, until it closes or
 * stops. Ends are matched to the thousandth of a unit, which is how marching
 * squares hands two neighbouring cells the same crossing.
 */
export function chainSegments(segments) {
    const key = (x, z) => `${x.toFixed(3)},${z.toFixed(3)}`;
    const ends = new Map();
    const used = new Array(segments.length).fill(false);
    segments.forEach(([x1, z1, x2, z2], i) => {
        for (const k of [key(x1, z1), key(x2, z2)]) {
            if (!ends.has(k)) ends.set(k, []);
            ends.get(k).push(i);
        }
    });

    const follow = (start, fromEnd) => {
        const run = [];
        let i = start;
        let at = fromEnd;
        while (i != null && !used[i]) {
            used[i] = true;
            const [x1, z1, x2, z2] = segments[i];
            const [from, to] = at === 0 ? [[x1, z1], [x2, z2]] : [[x2, z2], [x1, z1]];
            if (run.length === 0) run.push(from);
            run.push(to);
            const next = (ends.get(key(to[0], to[1])) ?? []).find(j => !used[j]);
            if (next == null) break;
            const [nx1, nz1] = segments[next];
            at = key(nx1, nz1) === key(to[0], to[1]) ? 0 : 1;
            i = next;
        }
        return run;
    };

    const runs = [];
    // Loose ends first, so an open run is followed from one end to the other.
    segments.forEach(([x1, z1, x2, z2], i) => {
        if (used[i]) return;
        if (ends.get(key(x1, z1)).length === 1) runs.push(follow(i, 0));
        else if (ends.get(key(x2, z2)).length === 1) runs.push(follow(i, 1));
    });
    segments.forEach((_, i) => { if (!used[i]) runs.push(follow(i, 0)); });
    return runs.filter(run => run.length > 1);
}
