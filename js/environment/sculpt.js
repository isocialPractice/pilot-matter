/**
 * Sculpt - a stroke that moves the ground under it rather than laying
 * something on it.
 *
 * Sculpt is not an element. A sculpt placement is a tool, the path or region
 * its gesture drew, the brush it was drawn with and the tool's own
 * configuration, and what it does is add to or take from `field.height`
 * wherever its region reaches. So it is applied after every element has drawn
 * the ground and before anything stands on that ground - see
 * `buildEnvironment` - which is what makes a building stand on the sculpted
 * ground rather than on the ground as it was before the stroke.
 *
 * **Every brush tool writes height and nothing else.** A landform tool writes
 * the surface the landform is made of as well, and only the surface its own
 * item names: Dig fills its pit with water, Dunes lays sand as it draws, and
 * Coastline lays a beach and floods what it cut away. That is three tools
 * writing `field.color` and the field's water line, and it is the item's words
 * rather than a liberty taken - a pit filled with water is one act, and asking
 * for the water to be drawn afterwards is asking for the same region to be
 * drawn twice. The colours are the palette's own, read off the `sand` and
 * `water` elements rather than declared again here, so a beach and a stroke of
 * sand beside it are the same sand. Nothing in the group lays a *cover*: there
 * is no density, no band and no second placement, and a tool that wanted one
 * would be a cover tool.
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

import {
    scalar, span, choice, toggle, blend, mixColor, nearestColor, waterRecord, getElement,
    cloneField, resolveConfig, fieldX, fieldZ, sampleHeight, wrapOffset, DEFAULT_SIZE, DEFAULT_SEGMENTS
} from './elements.js';
import { footprintSampler, footprintBounds, footprintReach, isFootprint, framePoint, FEATHER_PROFILES, FEATHER_SHARE } from './footprints.js';
import { shapeFootprint } from '../shapes.js';
import { bearingToDirection } from '../units.js';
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
 *   floored at the sampling as the radius is, by `sculptSpacing`. It is gated
 *   on the gesture as `spacing` is: a region tool's reach is the region the
 *   drag spanned, and there is nothing for a radius to say about it.
 * - `strength` is how much of the tool's own figure a pass applies, from
 *   nothing to the whole of it. A pen's pressure scales it at the press, where
 *   the pointer reports one.
 * - `falloff` is which of the four curves the brush falls along.
 * - `spacing` is how far the brush travels between readings of the ground, as
 *   a share of its radius: at 1 the readings are a radius apart, which is where
 *   consecutive stamps just overlap, and below it the path is followed more
 *   closely. It is not allowed above 1, where the stamps would separate and the
 *   stroke would be a row of dabs rather than the swathe its region describes.
 *
 * `radius` and `spacing` are the brush's alone, and a region tool's panel does
 * not carry them: `sculptRanges` answers the gesture's own rows. Both still
 * declare the gate that says so, which is what a reader of either row needs,
 * and it is the second guard on a tool whose gesture changes.
 *
 * Until the region gesture was built the gate was the whole of it and the rows
 * were drawn disabled, which nothing could observe, because every built tool
 * was a brush. Drawn disabled they cost a region panel two of its rows and
 * every sculpt placement two figures in its file that nothing reads - and the
 * dock has 136px of scrolling room at 320 x 560, where two rows is most of
 * what a tool's own figures have.
 */
export const SCULPT_BRUSH = Object.freeze({
    radius:   Object.freeze(scalar(GROUND_STEP, 4000, 400, { slider: true, when: { 'ctx.gesture': 'brush' } })),
    strength: Object.freeze(scalar(0, 1, 0.5, { percent: true })),
    falloff:  Object.freeze(choice(SCULPT_FALLOFFS, 'smooth')),
    spacing:  Object.freeze(scalar(0.05, 1, 0.25, { percent: true, when: { 'ctx.gesture': 'brush' } }))
});

/** The rows of the brush, in the order the panel draws them. */
export const SCULPT_BRUSH_ROWS = Object.freeze(Object.keys(SCULPT_BRUSH));

/**
 * The shapes a region gesture is drawn with: a drag that spans a box, filled
 * with one of the shape vocabulary's own figures - see `js/shapes.js`, which
 * the lasso and Extrude draw from as well.
 *
 * **Four rather than ten, and the four are the drag shapes that declare no
 * fields of their own.** A star's points and a rounded box's corners are
 * fields, and a mode that offers them has to carry their rows: the lasso puts
 * them on a panel whose whole subject is the shape, and Extrude does the same.
 * A sculpt panel's subject is the tool - a pit's depth, a dune's heading - and
 * a second set of shape rows under them would push the tool's own figures off
 * a dock that has 136px of scrolling room at 320 x 560 as it is.
 *
 * Nothing is lost by it, because the lasso draws any of the ten and the sculpt
 * tile minds a selection: a star-shaped pit is a star lasso and a dig inside
 * it, which is one press more than a star on this row would have been and
 * reaches the other six shapes as well.
 *
 * The order is the order the row offers them, which is the order a landform
 * wants them in rather than the vocabulary's: a dug pit, an island and a field
 * of hills are round far more often than they are square.
 */
export const SCULPT_REGION_SHAPES = Object.freeze(['ellipse', 'rectangle', 'free', 'triangle']);

/**
 * The rows a region tool is drawn with, which stand where the brush's radius
 * and spacing stand on a brush tool's panel.
 *
 * - `shape` is which of the four the drag fills the box it spans with.
 * - `edge` is how far in from the region's boundary the ground eases from what
 *   the tool made of it to the ground around it, in world units. It is the
 *   region's own feather, written onto the footprint rather than carried
 *   beside it, so stepping it redraws the region - the rule every figure that
 *   is the region's own shape keeps, see `reshapeSculpt`.
 *
 * The two gates differ, and the difference is which panel each row means
 * something on.
 *
 * `shape` asks about the gesture, which is true only where there is a next
 * drag to draw: it is read by that drag and never by `reshapeSculpt`, since a
 * box that turned into an ellipse with no drag is a figure moving behind the
 * pilot's back. So on a region picked by Select, with Sculpt not live, the row
 * is drawn and not live, which is what it is.
 *
 * `edge` asks about the band alone, because stepping it **redraws the region**
 * - that is the whole reason it is written onto the footprint - so it means as
 * much on a region picked a week later as on the one in hand. What it asks is
 * whether the tool reads the row at all: three of the five measure the band
 * themselves, a pit's wall being its depth over the tangent of its slope, a
 * plateau's its wall and its scree together, and a coastline's the beach it
 * was asked for. A tool that says how wide its own band is has no use for a
 * row saying it again, and two rows naming one band is two rows that disagree.
 * See `sculptRegionEdge`, where the two are read as one, and
 * `sculptEdgeShown`, which is what a panel puts into the context.
 */
export const SCULPT_REGION = Object.freeze({
    shape: Object.freeze(choice(SCULPT_REGION_SHAPES, 'ellipse', { when: { 'ctx.gesture': 'region' } })),
    edge:  Object.freeze(scalar(0, 4000, 400, { slider: true, when: { 'ctx.edge': true } }))
});

/** The rows of a region, in the order the panel draws them. */
export const SCULPT_REGION_ROWS = Object.freeze(Object.keys(SCULPT_REGION));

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
 * The second gesture to be built, by name: a drag that spans a region. Named
 * here so the wiring that routes a press by it - `main.js` and `build-mode.js`
 * - reads the word from the list rather than writing the string again.
 */
export const SCULPT_REGION_GESTURE = 'region';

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
    {
        id: 'dig', label: 'DIG', group: 'carve', gesture: 'region',
        ranges: Object.freeze({
            // How far the pit's floor stands below the ground it was cut into,
            // in world units. Raise and lower's own bounds, as every figure in
            // the group that is a distance the ground moves vertically takes
            // them.
            depth: Object.freeze(scalar(10, 2000, 300, { slider: true })),
            // The wall's angle, in degrees. Thermal erosion's `repose` is the
            // other angle in the group and reads the same way, and the bounds
            // are wider at both ends because a wall is cut rather than rested:
            // a shallow basin runs out at 5, and 85 is the sheerest a ground
            // sampled every 80 units can be asked for before the wall is one
            // step wide whatever the figure says.
            slope: Object.freeze(scalar(5, 85, 45, { slider: true })),
            // Whether the pit is left dry or filled, and how deep the water
            // stands above its floor. Off by default: a quarry is the plainer
            // reading of a dug pit, and the row below it is what makes it a
            // lake.
            water: Object.freeze(toggle(false)),
            waterDepth: Object.freeze(scalar(0, 2000, 100, { slider: true, when: { water: true } }))
        })
    },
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
    {
        id: 'hydraulic', label: 'HYDRAULIC EROSION', group: 'weather', gesture: 'region',
        ranges: Object.freeze({
            // How many drops fall on the region. The one row that bounds what
            // the tool costs, which is why it is first: a drop walks `RUN` over
            // the ground a sample at a time, so the work is this figure times
            // that one over the sampling, and 2000 drops of an 8000 unit run is
            // 200,000 readings of a field - the most a stroke is allowed to ask
            // for, and still well inside the second the item allows it.
            drops: Object.freeze({ ...scalar(10, 2000, 400), step: 10 }),
            // How far one drop runs before it stops, in world units. Floored at
            // one sample of the ground, under which a drop never leaves the
            // vertex it fell on, and ceilinged at the canvas's own reach, past
            // which a drop has run off every region a drag can draw.
            run: Object.freeze(scalar(GROUND_STEP, 8000, 1600, { slider: true })),
            // How far the ground moves where the rain cuts deepest, in world
            // units. Noise's own bounds - the other figure in the group that is
            // a weathering laid over the ground rather than a height the ground
            // is moved to - so a figure that can be typed into one can be typed
            // into the other.
            depth: Object.freeze(scalar(1, 600, 60, { slider: true })),
            // The share of what a drop has picked up that it lays down again as
            // the ground flattens under it. At nothing the rain carries
            // everything out of the region and the tool is incision alone; at
            // the whole of it every grain cut from a slope is laid in the
            // hollow the water stopped in, so the stroke moves as much ground up
            // as it moves down.
            sediment: Object.freeze(scalar(0, 1, 0.6, { percent: true })),
            // Which rain. The same seed over the same ground is the same
            // drops, which is what lets a stroke be read back out of a file and
            // drawn again exactly as it was.
            seed: Object.freeze({ ...scalar(0, 9999, 1), step: 1 })
        })
    },
    {
        id: 'dunes', label: 'DUNES', group: 'weather', gesture: 'region',
        ranges: Object.freeze({
            // The wind the ridges lie across, as a compass heading in degrees:
            // the dunes run square to it, which is what a transverse dune
            // field is. Whole degrees, as every heading in the project is.
            heading: Object.freeze({ ...scalar(0, 359, 90), step: 1 }),
            // How far apart two crests stand, in world units. Floored at two
            // samples of the ground, under which a crest and the trough beside
            // it fall between the same pair of vertices and the field draws a
            // flat sheet whatever the height says.
            apart: Object.freeze(scalar(GROUND_STEP * 2, 4000, 600, { slider: true })),
            // How tall a crest stands over its trough. Noise's own bounds - the
            // other figure in the group that is a height laid over the ground
            // rather than a height the ground is moved to.
            height: Object.freeze(scalar(1, 600, 80, { slider: true })),
            // How far the ridges wander off the heading: straight at nothing,
            // and at the whole of it a crest wanders by half the spacing, which
            // is as far as it can go before it runs into the crest beside it.
            wander: Object.freeze(scalar(0, 1, 0.4, { percent: true })),
            // Which wandering. The same seed over the same ground is the same
            // field, which is what lets a stroke be read out of a file and
            // drawn again exactly as it was.
            seed: Object.freeze({ ...scalar(0, 9999, 1), step: 1 })
        })
    },
    {
        id: 'hills', label: 'HILLS', group: 'region', gesture: 'region',
        ranges: Object.freeze({
            // How many hills stand in the region. More than Mountain's one
            // peak by a long way, which is what the tool is for; 60 in a
            // region is a downland rather than a range.
            count: Object.freeze({ ...scalar(1, 60, 12), step: 1 }),
            // Their heights and their widths, each as a range the hills are
            // drawn from rather than as one figure, so a field of them is
            // varied without a second stroke. Lower and rounder than a
            // mountain: the heights open an eighth of Raise and lower's reach
            // and the widths at several samples of the ground across.
            height: Object.freeze(span(10, 2000, 60, 240, { slider: true })),
            width: Object.freeze(span(GROUND_STEP * 2, 4000, 400, 1200, { slider: true })),
            seed: Object.freeze({ ...scalar(0, 9999, 1), step: 1 })
        })
    },
    {
        id: 'plateau', label: 'PLATEAU', group: 'region', gesture: 'region',
        ranges: Object.freeze({
            // How far the flat top stands above the ground it rises from.
            height: Object.freeze(scalar(10, 2000, 400, { slider: true })),
            // The wall's angle and the scree's, in degrees, and how much of
            // the rise the scree at the wall's foot carries. A mesa is a steep
            // wall with a quarter of the rise in its talus, which is what the
            // three open at.
            wall: Object.freeze(scalar(20, 85, 70, { slider: true })),
            scree: Object.freeze(scalar(5, 45, 20, { slider: true })),
            apron: Object.freeze(scalar(0, 1, 0.25, { percent: true }))
        })
    },
    {
        id: 'coastline', label: 'COASTLINE', group: 'region', gesture: 'region',
        ranges: Object.freeze({
            // The level the water rests at, in world units. The sea's own
            // range, so a coastline cut at the world's sea level is typed with
            // the figure the world conditions carry.
            sea: Object.freeze(scalar(0, 600, 4, { slider: true })),
            // How far below that level the ground beyond the beach falls, and
            // how wide the beach between the land and the water is. The beach
            // is the region's own band, so it is this tool's answer to `edge`
            // rather than a figure beside it - see `sculptRegionEdge`.
            depth: Object.freeze(scalar(0, 2000, 200, { slider: true })),
            beach: Object.freeze(scalar(GROUND_STEP, 4000, 600, { slider: true }))
        })
    },
    { id: 'stamps',    label: 'STAMPS',          group: 'region',  gesture: 'click'  },
    { id: 'grade',     label: 'GRADE TO A ROAD', group: 'region',  gesture: 'pick'   },
    {
        id: 'copy', label: 'COPY GROUND', group: 'region', gesture: 'region',
        ranges: Object.freeze({
            // How far off the ground being laid here was taken from, in world
            // units. Floored at one sample of the ground, under which the
            // source and the patch read the same vertices and the tool copies
            // the ground onto itself; ceilinged at the canvas's own reach, as
            // the drop's run is.
            away: Object.freeze(scalar(GROUND_STEP, 8000, 2400, { slider: true })),
            // Which way it was taken from, as a compass heading in degrees -
            // Dunes' own row, read through the same `bearingToDirection`, so a
            // patch taken from 090 lies the same way as a dune field laid on
            // 090. Whole degrees, as every heading in the project is.
            heading: Object.freeze({ ...scalar(0, 359, 90), step: 1 }),
            // How far the patch is turned as it is laid, in degrees, read
            // clockwise over the canvas. A quarter turn lays a ridge across the
            // line it ran along.
            turn: Object.freeze({ ...scalar(0, 359, 0), step: 1 }),
            // The patch flipped as it is laid, across the line its own turn
            // leaves it on - so the two rows together reach a mirror across any
            // line, which is what the item asks for, and neither row says
            // anything the other says.
            mirror: Object.freeze(toggle(false)),
            // The patch's own level brought to the ground it is laid on, so
            // what arrives is the source's shape and not its height. On by
            // default: the pilot is pointing at the ground the patch lands on,
            // and a hillside copied out of a valley 400 units lower reads as a
            // tool that mislaid its figure rather than as a faithful copy.
            match: Object.freeze(toggle(true))
        })
    }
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
    'raise', 'smooth', 'flatten', 'terrace', 'pinch', 'smudge', 'dig', 'noise', 'thermal',
    'hydraulic', 'dunes', 'hills', 'plateau', 'coastline', 'copy'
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
 * The ranges a tool is configured through: the rows its gesture is drawn with,
 * then whatever the tool declares of its own. Empty for a name that is no tool,
 * so a panel pointed at one draws nothing rather than drawing the brush alone.
 *
 * A brush tool takes the brush whole. A region tool takes the two rows a
 * region is drawn with and the two the brush shares with it - the strength it
 * is applied at and the curve its edge falls along - and leaves the radius and
 * the spacing behind, which have nothing to say about a region. A tool whose
 * gesture is declared and not built yet takes the brush, which is what it took
 * before any of this: the question is not answerable until the gesture is
 * written, and the brush is the one set of rows that is.
 */
export function sculptRanges(id) {
    const tool = sculptTool(id);
    if (tool == null) return {};
    return { ...(tool.gesture === SCULPT_REGION_GESTURE ? regionRanges(tool) : SCULPT_BRUSH), ...tool.ranges };
}

/**
 * The common rows of a region tool, in the order its panel draws them: the
 * shape the drag fills, the band at its edge where the tool measures none of
 * its own, then the strength and the falloff the brush shares with it.
 *
 * The shape leads because it is what the gesture makes, as the radius leads
 * the brush because it is what the brush covers; `edge` stands where the
 * radius stands for the same reason, being the only other figure that is the
 * region's own shape.
 */
function regionRanges(tool) {
    const { strength, falloff } = SCULPT_BRUSH;
    const { shape, edge } = SCULPT_REGION;
    return sculptEdgeShown(tool.id)
        ? { shape, edge, strength, falloff }
        : { shape, strength, falloff };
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
        // The tool the figures belong to, carried beside them because three of
        // the group's measures are read from the tool rather than from a row -
        // the band a region's own wall comes to, see `sculptRegionEdge`.
        tool: placement?.tool ?? null,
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

// --- The region a drag spans ------------------------------------------------------

/**
 * True while the `EDGE` row means anything for a tool, which is a region tool
 * that measures no band of its own.
 *
 * What the panel puts into the context the row is gated against, and what
 * `regionRanges` leaves the row out of - the two readings of one answer, so a
 * row that is not there is not also drawn somewhere disabled.
 */
export function sculptEdgeShown(id) {
    return sculptGesture(id) === SCULPT_REGION_GESTURE && !(id in SCULPT_BANDS);
}

/**
 * The band at a region's edge, in world units: the figure the tool measures
 * from its own rows where it measures one, and the `EDGE` row where it does
 * not.
 *
 * It is the footprint's feather, so everything that reads a region's weight
 * reads this: the wall of a pit, the wall and the scree of a plateau, and the
 * beach of a coastline are all **the band itself** rather than something drawn
 * inside it. That is what lets one expression over the weight stand for a
 * landform with a profile - see the passes - and it is why those three tools
 * carry no `EDGE`.
 *
 * The region vocabulary holds a feather to half the region's own reach, so a
 * band wider than that is clipped: a 45 degree wall 300 units deep wants 300
 * units of run, and a pit 400 units across has 100 to give it. The wall is
 * then as steep as the region allows rather than as steep as it was asked for,
 * and nothing can be done about that from here - a region has no room that its
 * drag did not give it. See `feather` in `js/environment/footprints.js`.
 */
export function sculptRegionEdge(id, config = {}) {
    const band = SCULPT_BANDS[id];
    if (band) return Math.max(band(config), 0);
    const asked = Number(config.edge);
    return Math.max(Number.isFinite(asked) ? asked : SCULPT_REGION.edge.default, 0);
}

/**
 * The region a drag over the ground comes to: the shape on the tool's own row
 * filled with the box the drag spanned, carrying the band at its edge and the
 * curve that band falls along, so the region a tool reads is the region its
 * two rows describe. Null for a drag that describes no region - a box a few
 * pixels across, a traced ring of fewer than three points.
 *
 * `points` are the ground points the drag gave, `{ x, z }` each in the
 * canvas's frame, which is the shape vocabulary's own reading of a gesture -
 * the same `shapeFootprint` the lasso and Extrude draw their shapes with, so a
 * dug ellipse and a selected ellipse are one kind of region described one way.
 * `square` is `shift` pressed once the drag is under way, which keeps a box
 * square and an ellipse round there as it does everywhere else in the builder.
 */
export function sculptRegion(id, points = [], config = {}, { square = false } = {}) {
    if (sculptGesture(id) !== SCULPT_REGION_GESTURE) return null;

    const chosen = SCULPT_REGION_SHAPES.includes(config.shape) ? config.shape : SCULPT_REGION.shape.default;
    const region = shapeFootprint(chosen, points, {}, { square });
    if (region == null) return null;
    return {
        ...region,
        feather: sculptRegionEdge(id, config),
        profile: SCULPT_FALLOFFS.includes(config.falloff) ? config.falloff : SCULPT_BRUSH.falloff.default
    };
}

/** True for a footprint a region gesture drew, which is anything that is not a swathe. */
function isRegionFootprint(footprint) {
    const drawn = footprint?.kind === 'placed' ? footprint.of : footprint;
    return isFootprint(drawn) && drawn.kind !== 'stroke';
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
 * The same stroke or region drawn again with rows that have been stepped
 * since. Null for a placement carrying neither.
 *
 * This is what lets a stroke picked by Select be sculpted again from its rows:
 * the radius and the falloff are the region's shape, so stepping either has to
 * rewrite the region rather than only the figure beside it.
 *
 * - **A stroke** keeps its points and works its stamp, feather and profile out
 *   from the configuration now.
 * - **A region** keeps the figure the drag made - where it stands, how wide,
 *   how many sides - and works its feather and profile out the same way, so
 *   stepping a pit's depth or its slope redraws the wall rather than leaving a
 *   deeper floor inside the old one. The shape row is **not** read here: a
 *   region already drawn is the figure it was drawn as, and reading the row
 *   would turn a box into an ellipse without a drag, which is the one thing a
 *   figure on the ground should not do behind the pilot's back. Choosing
 *   another shape draws the next region with it.
 *
 * A footprint set down in a frame is drawn again inside that frame, so whatever
 * the gumball has done to it - moved, turned, stretched - survives the rows
 * being stepped. Its points are the frame's own and do not move, and a swathe
 * widened about them keeps the middle its square had, so the frame still
 * stands where the stroke stands.
 */
export function reshapeSculpt(footprint, config = {}) {
    const points = sculptPoints(footprint);
    if (points == null) return isRegionFootprint(footprint) ? reshapeRegion(footprint, config) : null;

    const stroke = sculptStroke(points, config);
    if (stroke == null) return null;
    return footprint?.kind === 'placed' ? { ...footprint, of: stroke } : stroke;
}

/**
 * A drawn region's band and profile written again from the rows as they stand
 * now, the figure itself untouched. The tool is read off the configuration's
 * own `tool`, which is what `sculptConfig` puts there, since the band may be
 * the tool's own measure rather than the `EDGE` row.
 */
function reshapeRegion(footprint, config) {
    const drawn = footprint?.kind === 'placed' ? footprint.of : footprint;
    const region = {
        ...drawn,
        feather: sculptRegionEdge(config.tool, config),
        profile: SCULPT_FALLOFFS.includes(config.falloff) ? config.falloff : SCULPT_BRUSH.falloff.default
    };
    return footprint?.kind === 'placed' ? { ...footprint, of: region } : region;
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
 * **The clip is handed to the pass as well as multiplied in**, and that is for
 * the one tool whose subject is the ground its region does *not* reach:
 * Coastline keeps what is inside it and takes everything else under the sea.
 * Read off the product alone, the ground a lasso cut away would weigh nothing
 * and be flooded - the clip would say "flood here" where it means "leave this
 * alone" - so that pass reads the two apart. Every other pass reads the
 * product, which is why it is still the product that is multiplied.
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
    const clips   = clip ? new Float32Array(field.count) : null;
    let moved = 0;
    for (let i = 0; i < field.count; i++) {
        const x = fieldX(field, i) - field.originX;
        const z = fieldZ(field, i) - field.originZ;
        const allowed = clip ? clip(x, z) : 1;
        const weight = region(x, z) * allowed;
        if (clips) clips[i] = allowed;
        weights[i] = weight;
        if (weight > 0) moved++;
    }
    if (moved === 0) return 0;

    if (smoothing) smoothGround(field, weights, config.strength);
    else SCULPT_PASSES[placement.tool]?.(field, weights, config, placement, clips);

    return moved;
}

/**
 * What each built tool does to the ground its region reaches, by its id: the
 * field, the region's weight at every vertex of it, the stroke's configuration
 * filled in, the stroke or the region itself for a tool that has to read
 * something off its shape, and - for the one pass whose subject is the ground
 * its region does **not** reach - any selection's own weight apart from the
 * region's, per `applySculpt`.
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
    dig: digGround,
    noise: noiseGround,
    thermal: thermalGround,
    hydraulic: hydraulicGround,
    dunes: dunesGround,
    hills: hillsGround,
    plateau: plateauGround,
    coastline: coastGround,
    copy: copyGround
});

/**
 * The region tools that measure the band at their own edge rather than reading
 * the `EDGE` row, each answering it in world units from the configuration.
 *
 * One line a tool, beside the pass that reads the band, for the same reason
 * `SCULPT_PASSES` is a table: a tool that measures its own band says so here
 * and nothing branches on its name. `sculptEdgeShown` is this table read the
 * other way round - a tool in it has no `EDGE` row - so the two can never
 * disagree about which tools carry one.
 */
const SCULPT_BANDS = Object.freeze({
    dig: config => config.depth / Math.tan(radians(config.slope)),
    plateau: plateauBand,
    coastline: config => config.beach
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

// --- What a region does to the ground ---------------------------------------------

/**
 * The surfaces the three landform tools lay, read off the palette's own
 * elements rather than declared again here.
 *
 * A beach is sand, and a flooded pit is water, so the colour each lays is the
 * colour the `SAND` and `WATER` tiles lay: read off the element's declared
 * gradient, which is the one place either colour is written down. A pair of
 * gradients copied into this module would be two sands that drifted apart the
 * first time one of them was tuned.
 */
const SAND_GRADIENT  = getElement('sand').ranges.color.default;
const WATER_GRADIENT = getElement('water').ranges.color.default;

/** Degrees as the angle in radians a tangent is taken of. */
function radians(degrees) {
    return degrees * Math.PI / 180;
}

/**
 * A vertex's water line raised to `height`, or set to it where the vertex was
 * dry - `raiseLine` in `js/environment/elements.js`, which drawn water keeps to
 * itself.
 *
 * Raised rather than written, so a pit dug inside a lake does not lower the
 * lake: a vertex already under water stays under the higher of the two lines,
 * which is what every other thing that draws water onto a field does.
 */
function raiseWater(line, index, height) {
    line[index] = Number.isFinite(line[index]) ? Math.max(line[index], height) : height;
}

/**
 * The one height a region's landform is measured from on this field: the
 * ground under the middle of the region, read before the region has moved any
 * of it.
 *
 * A pit is a set depth below *something*, and a plateau a set height above
 * *something*, and the only reading that gives either a flat floor or a flat
 * top is one height for the whole region. The middle rather than the lowest or
 * the mean, because the middle is where the pilot was pointing when the drag
 * began, and it is the one reading that does not change when the band at the
 * edge is stepped.
 *
 * Read from the field tile by tile, as `flattenLevel` is and for the reason
 * that docstring gives: every tile of the endless world has different ground
 * under the same canvas coordinate, so a level carried from the canvas would
 * cut one tile to its own ground and the eight around it to ground they do not
 * have. Wrapped onto the canvas for the same reason too - a region carried over
 * a seam by the gumball has a middle past the edge, which the field has no
 * ground for.
 */
function regionLevel(field, placement) {
    const middle = regionMiddle(placement?.footprint);
    if (middle == null) return 0;
    return groundAt(field, middle.x, middle.z);
}

/**
 * The middle of the square a region reaches, `{ x, z }` in the canvas's frame,
 * or null for a region this module cannot read.
 *
 * Read through one function because two things want it and mean the same
 * thing by it: the height a landform is measured from, and the point Copy
 * ground measures its patch and its source from. `footprintBounds`'s box
 * carries the band outward on every side evenly, so the middle of that box is
 * the middle of the figure - it is only the *square* the band widens, which is
 * what `hillsGround` insets.
 */
function regionMiddle(footprint) {
    const box = footprintBounds(footprint);
    if (box == null) return null;
    return { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2 };
}

/**
 * The ground under a point of the canvas, bilinearly between the four vertices
 * around it, with the point taken to the repeat of the canvas this field draws.
 *
 * The wrapping is what makes a point of the canvas readable on a field at all:
 * a region carried over a seam by the gumball has a middle past the edge, and
 * a patch's source stands `AWAY` units off and may be further out still, so a
 * reading that did not wrap would answer sea level for ground the canvas has.
 */
function groundAt(field, x, z) {
    return sampleHeight(field, wrapOffset(x, field.size) + field.originX, wrapOffset(z, field.size) + field.originZ);
}

/**
 * The vertex of the field nearest a point of the canvas, or -1 for a point the
 * field has no vertex for. Wrapped onto the canvas as `groundAt` is, and for
 * the same reason.
 *
 * Nearest rather than blended, because what reads it is a drop of water running
 * from vertex to vertex: the path is the field's own lattice, so the drop has
 * to start on one of them.
 */
function fieldIndexAt(field, x, z) {
    const half = field.size / 2;
    const col = Math.round((wrapOffset(x, field.size) + half) / field.step);
    const row = Math.round((wrapOffset(z, field.size) + half) / field.step);
    if (!(col >= 0 && col <= field.segments && row >= 0 && row <= field.segments)) return -1;
    return row * field.stride + col;
}

/**
 * How far in from a region's boundary its band actually runs, in world units:
 * what the tool asked for, held to what the region vocabulary allows a feather
 * to be.
 *
 * **The three tools whose band is their landform have to read the held figure
 * rather than the asked one.** A pit 400 units across has 100 units of band to
 * give, so a 45 degree wall 300 units deep is cut at whatever angle those 100
 * units come to; a pass that read the 300 it asked for would place the floor
 * three times as far in as the weight says it is, and the wall would arrive at
 * the floor a third of the way down and sit flat from there. See
 * `sculptRegionEdge`, which says the same thing about the figure, and `feather`
 * in `js/environment/footprints.js`, which is the hold itself.
 *
 * A region set down in a frame is measured by the figure inside the frame,
 * which is what the vocabulary feathers and then stretches with it.
 */
function regionBand(footprint, asked) {
    const drawn = footprint?.kind === 'placed' ? footprint.of : footprint;
    const reach = footprintReach(drawn);
    const held = reach == null ? asked : Math.min(asked, reach * FEATHER_SHARE);
    return held > 0 ? held : 0;
}

/**
 * How far in from the boundary a vertex of weight `weight` stands, in world
 * units, for a tool whose landform has a profile across its band.
 *
 * The weight read as a share of the band. Under the `linear` profile that is
 * exactly the distance, so the angles a pit's wall and a plateau's scree were
 * asked for are the angles they are cut at. Under the other three it is the
 * distance eased - a `smooth` wall leaves the floor flat and arrives at the rim
 * flat, with the asked angle through the middle of its run - which is what
 * choosing a profile on a region tool means. A tool that wanted the true
 * distance whatever the profile would have to invert the curve, and the four
 * curves are not all invertible.
 */
function bandDepth(weight, band) {
    return Math.min(Math.max(weight, 0), 1) * band;
}

/**
 * One draw of a seeded sequence, between nothing and one: the seed and the
 * draw's number hashed, so the hills a region holds are the same hills every
 * time the stroke is read back out of a file and the same on every tile of the
 * endless world.
 *
 * A hash of two numbers rather than a generator carried along, because the
 * draws are taken per hill rather than per vertex and a pass that walked a
 * generator would depend on the order it walked the hills in.
 */
function randomAt(seed, draw) {
    let t = (Math.imul(seed, 2654435761) + Math.imul(draw, 40503)) >>> 0;
    t = Math.imul(t ^ (t >>> 15), 2246822519) >>> 0;
    t = Math.imul(t ^ (t >>> 13), 3266489917) >>> 0;
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

/** A figure drawn from a span, which is a pair the row holds in order. */
function fromSpan(pair, draw) {
    const low = Number(pair?.[0]) || 0;
    const high = Number(pair?.[1]) || 0;
    return low + (high - low) * draw;
}

/**
 * The hills a configuration comes to across a square, each `{ x, z, radius,
 * peak }` in the canvas's frame: one middle, one radius and one height drawn
 * from the rows per hill, under the seed.
 *
 * Pure and exported, as `sculptStroke` and `sculptRegion` are, so what the
 * placing comes to can be read without a field. Through the ground it moved the
 * same question is asked past a clipping by the region, a clipping by any
 * selection and a sampling every 80 units, and the answer cannot tell a field
 * drawn from its range apart from a field all of one height.
 *
 * The strength and the sense are the pass's rather than the hill's - a peak
 * here is the height the row drew, and `hillsGround` scales every hill by the
 * one strength and turns them all the same way. `peak` carrying either would
 * make this answer a question about the stroke rather than about the hills.
 *
 * Nothing for a square with no room in it, which is a region narrower than
 * twice its own band.
 */
export function sculptHills(config = {}, box = null) {
    if (box == null || !(box.maxX > box.minX) || !(box.maxZ > box.minZ)) return [];

    // Floored at 1 by the row, and rounded here because a count has to be whole
    // and `step: 1` is what the panel steps by - see the rule above
    // `SCULPT_PASSES`.
    const count = Math.round(config.count);
    const seed = config.seed;

    const hills = [];
    for (let n = 0; n < count; n++) {
        const radius = fromSpan(config.width, randomAt(seed, n * 4 + 2)) / 2;
        if (!(radius > 0)) continue;
        hills.push(Object.freeze({
            x: box.minX + (box.maxX - box.minX) * randomAt(seed, n * 4),
            z: box.minZ + (box.maxZ - box.minZ) * randomAt(seed, n * 4 + 1),
            radius,
            peak: fromSpan(config.height, randomAt(seed, n * 4 + 3))
        }));
    }
    return hills;
}

/**
 * Dig: a region cut into a pit with a flat floor a set depth below the ground
 * it was dug out of and walls at a set angle, filled with water where the
 * switch asks for it.
 *
 * The wall **is** the region's band, which is why Dig carries no `EDGE` row:
 * the band is the depth over the tangent of the slope, so the two rows settle
 * the wall between them and there is nothing left for a third to say. A vertex
 * is read at the distance in from the boundary its weight says it stands - see
 * `bandDepth` - and the floor under it is that distance times the tangent,
 * never deeper than the depth asked for, so the wall meets the floor where the
 * band ends and the floor is flat from there inward.
 *
 * **It cuts and never fills.** A vertex already lower than the floor under it
 * is left where it is, which is what keeps a pit dug across a gully from
 * filling the gully in: a pit is what is taken away, and the ground that was
 * already below the floor is ground that was already taken.
 *
 * `invert` turns the pit into a mound of exactly the same profile - the floor
 * becomes a flat top the same distance above the ground, and the wall rises to
 * it at the same angle - which is Dig read backwards and the quickest way to a
 * flat-topped spoil heap beside the hole. **Water is not written for an
 * inverted dig**: there is no pit to hold it, and a line laid over a mound is a
 * sheet propped in the air.
 *
 * The water is cut to the line at the pit's floor plus the depth asked for,
 * held to the ground the pit was dug out of - a pit filled past its own rim is
 * full, and anything above that is water standing proud of the ground around
 * it. It is written into the field's line where the pit reaches and nowhere
 * else, as drawn water is, so the sea's own level is left as it was.
 */
function digGround(field, weights, config, placement) {
    const held = heldStrength(config.strength);
    if (held <= 0) return;

    const down = config.invert === true ? -1 : 1;
    const ground = regionLevel(field, placement);
    const band = regionBand(placement?.footprint, sculptRegionEdge('dig', config));
    const slope = Math.tan(radians(config.slope));

    // Dry for an inverted dig, and for a pit the switch left dry. Held to the
    // ground the pit was cut out of, so a pit filled to the brim is full.
    const line = config.water === true && down > 0
        ? Math.min(ground - config.depth + config.waterDepth, ground)
        : null;
    const record = line == null ? null : waterRecord(field);

    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const cut = Math.min(bandDepth(weight, band) * slope, config.depth);
        const floor = ground - cut * down;
        const h = field.height[i];
        const target = down > 0 ? Math.min(h, floor) : Math.max(h, floor);
        const next = h + (target - h) * held;
        field.height[i] = next;

        if (record == null || next >= line) continue;
        raiseWater(record.line, i, line);
        // Pale at the bank and deep in the middle, across the pit's own band,
        // as drawn water is coloured by how far in from its bank it stands.
        mixColor(field, i, blend(WATER_GRADIENT, weight), weight * held);
    }
}

/**
 * Hills: a region filled with a set number of rolling hills, each drawn from a
 * range of heights and a range of widths under a seed.
 *
 * Lower, rounder and more of them than Mountain's one peak, which is the whole
 * of what makes this a tool of its own: a hill is a smooth dome of a width in
 * hundreds of units, and a field of them is what a region of downland is made
 * of.
 *
 * The hills are placed across the square the region's **figure** covers rather
 * than inside the region itself, and the region's weight is what clips them. A
 * hill whose middle falls near the edge still shows the part of its skirt that
 * is inside, which is what keeps the edge of a field of hills from reading as a
 * row of half domes cut off at a line - and placing them inside would need a
 * reading of the region at an arbitrary point, which a weight at a vertex is
 * not.
 *
 * The figure's square, not `footprintBounds`'s: that one carries the band
 * **outward**, for the tiling, while a region's weight falls to nothing at its
 * boundary and rises inward across the band. So the box the tiling draws round
 * a region is wider than the ground the region weighs at all, and a hill placed
 * out there contributes nothing to any vertex. With a 2400 unit box and a 400
 * unit band that is a quarter of the square and over half the seeds: five of
 * six single-hill fields read a peak of 0.00.
 *
 * Each dome is a smoothstep of how far in from its own edge a vertex stands, so
 * it meets the ground flat and crests flat; the heights are **added** to the
 * ground rather than written over it, so hills laid over a slope roll along the
 * slope rather than flattening it. `invert` sinks them into hollows of the same
 * shape, which is a region of kettle holes.
 */
function hillsGround(field, weights, config, placement) {
    const held = heldStrength(config.strength);
    if (held <= 0) return;

    const up = config.invert === true ? -1 : 1;
    const drawn = footprintBounds(placement?.footprint);
    if (drawn == null) return;

    // The band back off the tiling's box, which leaves the figure's own square.
    const band = regionBand(placement?.footprint, sculptRegionEdge('hills', config));
    const hills = sculptHills(config, {
        minX: drawn.minX + band, maxX: drawn.maxX - band,
        minZ: drawn.minZ + band, maxZ: drawn.maxZ - band
    });
    if (hills.length === 0) return;

    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const x = fieldX(field, i) - field.originX;
        const z = fieldZ(field, i) - field.originZ;

        let lift = 0;
        for (const hill of hills) {
            const dx = x - hill.x;
            const dz = z - hill.z;
            const span = dx * dx + dz * dz;
            if (span >= hill.radius * hill.radius) continue;
            const inside = 1 - Math.sqrt(span) / hill.radius;
            lift += hill.peak * inside * inside * (3 - 2 * inside);
        }
        if (lift !== 0) field.height[i] += lift * weight * held * up;
    }
}

/**
 * How far in from a plateau's boundary its wall and its scree run together, in
 * world units: the scree's share of the rise over the tangent of the scree's
 * angle, and the rest of it over the tangent of the wall's.
 *
 * The two slopes end to end are the band, which is why Plateau carries no
 * `EDGE` row either. At an apron of nothing it is the wall alone, which is a
 * mesa with its talus weathered away.
 */
function plateauBand(config) {
    const scree = config.height * config.apron;
    return scree / Math.tan(radians(config.scree)) + (config.height - scree) / Math.tan(radians(config.wall));
}

/**
 * Plateau: a region raised to a flat top a set height above the ground it rises
 * from, with a steep wall under it and a scree slope at the wall's foot - a
 * mesa, or a shelf cut into a mountainside.
 *
 * Dig read the other way up, with one more thing in it: the band is two slopes
 * end to end rather than one. A vertex is read at the distance in from the
 * boundary its weight says it stands, and the rise under it is the scree's
 * angle across the outer part of the band and the wall's angle across the rest,
 * never above the height asked for. So the apron reads as a talus of loose rock
 * that the wall stands out of, and `APRON` at nothing leaves a sheer-walled
 * mesa.
 *
 * **It raises and never cuts.** Ground already standing higher than the top
 * under it is left where it is, so a plateau drawn over a mountainside is a
 * shelf on the mountain rather than a lid over it - which is the second reading
 * the item asks for, and it comes of the same `max` that keeps Dig from filling
 * a gully.
 *
 * `invert` sinks the whole profile instead: a flat-bottomed basin with the same
 * wall and the same apron, which is a quarry bench rather than a mesa.
 */
function plateauGround(field, weights, config, placement) {
    const held = heldStrength(config.strength);
    if (held <= 0) return;

    const up = config.invert === true ? -1 : 1;
    const ground = regionLevel(field, placement);
    const band = regionBand(placement?.footprint, sculptRegionEdge('plateau', config));
    const screeRise = config.height * config.apron;
    const screeRun = screeRise / Math.tan(radians(config.scree));
    const wallSlope = Math.tan(radians(config.wall));
    const screeSlope = Math.tan(radians(config.scree));

    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const inward = bandDepth(weight, band);
        const raw = inward <= screeRun
            ? inward * screeSlope
            : screeRise + (inward - screeRun) * wallSlope;
        const top = ground + Math.min(raw, config.height) * up;

        const h = field.height[i];
        const target = up > 0 ? Math.max(h, top) : Math.min(h, top);
        field.height[i] = h + (target - h) * held;
    }
}

/**
 * Dunes: a region ridged across a wind heading, the crests laid square to the
 * wind at a set spacing and height and wandering off it by a set amount, with
 * sand laid as they are drawn.
 *
 * A transverse dune field, which is what a region of sand under a steady wind
 * comes to. The crests are a cosine of how far along the wind a vertex stands,
 * taken from nothing at the trough to the whole height at the crest, so the
 * dunes **sit on** the ground rather than cutting into it: a field laid over a
 * slope is dunes on a slope.
 *
 * The wind's heading is read through `bearingToDirection`, the one pair
 * everything in the project that turns a bearing into a direction over the
 * ground goes through, so a dune field laid on 090 lies the same way as a strip
 * laid on 090.
 *
 * The wandering is the same fractal noise the ground itself is shaped from,
 * read **along** the crest rather than across it - so one crest leaves the
 * straight line gradually along its length instead of breaking into dabs - and
 * it shifts the crest's position by up to half the spacing, which is as far as
 * a crest can wander before it meets the one beside it.
 *
 * `invert` cuts the same ridges into the ground instead, which is the swale
 * pattern wind leaves on hard ground, and takes out exactly what the same
 * stroke put in. The sand is laid either way: it is the surface the tool lays,
 * not a part of the shape.
 */
function dunesGround(field, weights, config, placement) {
    const held = heldStrength(config.strength);
    const lift = config.height * held * (config.invert === true ? -1 : 1);
    if (lift === 0) return;

    // Floored at two samples of the ground by the row, so a crest and the
    // trough beside it never fall between the same pair of vertices.
    const apart = config.apart;
    const wind = bearingToDirection(config.heading);
    const wander = config.wander * apart / 2;
    const shiftX = config.seed * NOISE_SEED_STRIDE_X;
    const shiftZ = config.seed * NOISE_SEED_STRIDE_Z;

    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        const x = fieldX(field, i) - field.originX;
        const z = fieldZ(field, i) - field.originZ;
        // How far along the wind, and how far along the crest square to it.
        const along = x * wind.x + z * wind.z;
        const across = x * wind.z - z * wind.x;

        const drift = wander > 0
            ? (fbm(across / apart + shiftX, along / (apart * 4) + shiftZ, 3) - 0.5) * 2 * wander
            : 0;
        const crest = (1 - Math.cos((along + drift) / apart * Math.PI * 2)) / 2;

        field.height[i] += crest * lift * weight;
        // Pale on the crests where the sun catches them and deeper in the
        // troughs, across the sand's own gradient.
        mixColor(field, i, blend(SAND_GRADIENT, 1 - crest), weight * held);
    }
}

/**
 * Coastline: a region kept as land, the ground beyond it taken down under the
 * sea, and a beach of a set width falling from the one to the other with sand
 * laid on it - so an island is one stroke.
 *
 * **It is the one pass that writes ground its region does not reach**, and that
 * is the whole tool rather than an oversight: what a coastline does is decide
 * which ground is land, and everything else on the tile is therefore sea. So it
 * walks every vertex of the field, not only the ones the region weighs, and the
 * ground under a weight of nothing is the sea floor.
 *
 * One expression over the weight covers all three parts, which is what the band
 * is for: the target is the sea floor at a weight of nothing, the ground as it
 * stands at a weight of one, and the beach between them. There is no step
 * anywhere in it, which a sea floor written separately from the beach would
 * have at the beach's outer edge.
 *
 * The water is cut to the sea's level wherever the ground ends up under it, and
 * sand is laid across the beach - the band where the region is neither whole
 * nor nothing and the ground is still above the water. Below the water it is
 * the water's own colour, pale at the shore and deep out to sea.
 *
 * A **live selection bounds where it acts** rather than reducing the land,
 * which is why the clip arrives here apart from the region - see `applySculpt`.
 * Ground a lasso cut away is ground this stroke was told to leave alone, and
 * read off the product it would have been flooded instead.
 *
 * `invert` swaps the two: the region is taken under the sea and the ground
 * beyond it kept, which is a lake rather than an island and is the same stroke
 * read backwards.
 */
function coastGround(field, weights, config, placement, clips) {
    const held = heldStrength(config.strength);
    if (held <= 0) return;

    const sea = config.sea;
    const bed = sea - config.depth;
    const inverted = config.invert === true;
    const record = waterRecord(field);

    for (let i = 0; i < field.count; i++) {
        const allowed = clips ? clips[i] : 1;
        if (allowed <= 0) continue;

        // The region's own weight, with the selection divided back out of the
        // product `applySculpt` handed over - which is what reading the two
        // apart means across the **whole** of a selection and not only at its
        // hard edge. A lasso's edge is feathered, so a selection drawn inside
        // the land carries a band where `allowed` is neither 0 nor 1, and the
        // product reads that band as part land and part sea: ground the stroke
        // was told to leave alone, cut toward the sea floor and flooded where
        // that takes it under the line. Gated above, so the divisor is never 0.
        const own = Math.min(weights[i] / allowed, 1);
        const weight = inverted ? 1 - own : own;
        const h = field.height[i];
        const next = h + (bed + (h - bed) * weight - h) * held * allowed;
        field.height[i] = next;

        if (next < sea) {
            raiseWater(record.line, i, sea);
            mixColor(field, i, blend(WATER_GRADIENT, 1 - weight), held * allowed);
        } else if (weight < 1) {
            // The beach: above the water and inside the band, sand laid
            // strongest at the water's edge. There is no reading of the band's
            // own width here, and none is wanted: the weight is where in the
            // band a vertex stands, and `BEACH` is floored at one sample of the
            // ground by its row, so a band of nothing is a state the pass cannot
            // be handed.
            mixColor(field, i, blend(SAND_GRADIENT, 1 - weight), (1 - weight) * held * allowed);
        }
    }
}

/**
 * The drops a configuration rains on a square, each `{ x, z }` in the canvas's
 * frame: one point per drop, drawn from the square under the seed.
 *
 * Pure and exported, as `sculptHills` is and for the same reason: through the
 * ground it moved the same question is asked past a clipping by the region, a
 * clipping by any selection and a sampling every 80 units, and the answer
 * cannot tell rain drawn from the square apart from rain that all fell on one
 * vertex. A mutant that put every drop in the same place is dead to one line
 * against this and survives every reading of the field.
 *
 * Where a drop *runs* is the ground's to say and is not here: that is the pass,
 * which needs a field. What is here is where the rain fell, which is the whole
 * of what the seed decides.
 *
 * Nothing for a square with no room in it, which is a region narrower than
 * twice its own band.
 */
export function sculptRaindrops(config = {}, box = null) {
    if (box == null || !(box.maxX > box.minX) || !(box.maxZ > box.minZ)) return [];

    // Floored at 10 by the row, and rounded here because a count has to be
    // whole and `step` is what the panel steps by - see the rule above
    // `SCULPT_PASSES`.
    const count = Math.round(config.drops);
    const seed = config.seed;

    const drops = [];
    for (let n = 0; n < count; n++) {
        drops.push(Object.freeze({
            x: box.minX + (box.maxX - box.minX) * randomAt(seed, n * 2),
            z: box.minZ + (box.maxZ - box.minZ) * randomAt(seed, n * 2 + 1)
        }));
    }
    return drops;
}

/**
 * Hydraulic erosion: a region rained on, each drop running downhill from where
 * it fell, cutting the slopes it crosses and laying what it carries in the
 * hollows it slows in.
 *
 * The one tool in the group whose shape is not an expression over the weight.
 * What it does is run `DROPS` drops over the field's own lattice, each from
 * vertex to steepest downhill neighbour for `RUN` units, gathering every cut
 * and every grain laid into one answer - and only then moving the ground. So
 * the rain is worked **once for the whole region** rather than asked again at
 * every vertex, which is what keeps the costliest tool in the group inside a
 * stroke's worth of time; the weight is what clips the answer at the region's
 * edge, exactly as it clips a field of hills.
 *
 * **Every drop reads the ground as it stood.** `thermalGround` gathers a pass
 * before applying it for the same reason, and the reason is the same again
 * here: a drop that ran over the gullies the drops before it cut would make the
 * answer depend on the order the rain fell in, and the order is nothing the
 * seed promises to keep. Drops still gather into channels without it - a path
 * is steepest descent, so every drop that falls on a slope with any undulation
 * in it runs into the same hollows - and what is lost is only the runaway
 * deepening of a channel by its own water.
 *
 * **`DEPTH` is the answer's scale rather than a figure in the arithmetic.** The
 * run is worked in slopes - how far a vertex stands above its lowest neighbour,
 * over one sample of the ground, which is 1 at 45 degrees and is held there -
 * and the answer is then scaled so that the deepest cut anywhere in it is
 * exactly the depth asked for. That is what lets the row mean what it says: a
 * figure for how much a single drop takes at a single step would be a figure
 * nobody could read off the ground afterwards. The cost of it is that the scale
 * is the region's own: the same stroke over gentler ground cuts the same depth
 * into it, so `DEPTH` reads as how pronounced the weathering is rather than as
 * how much water fell.
 *
 * `invert` lays the answer the other way up - the gullies become ridges and the
 * sediment becomes hollows - which is the same rain read backwards and takes
 * out exactly what the same stroke put in.
 */
function hydraulicGround(field, weights, config, placement) {
    const held = heldStrength(config.strength);
    if (held <= 0) return;

    const drawn = footprintBounds(placement?.footprint);
    if (drawn == null) return;

    // The band back off the tiling's box, which leaves the figure's own square
    // - the ground the region actually weighs. See `hillsGround`, which insets
    // the same box for the same reason.
    const band = regionBand(placement?.footprint, sculptRegionEdge('hydraulic', config));
    const drops = sculptRaindrops(config, {
        minX: drawn.minX + band, maxX: drawn.maxX - band,
        minZ: drawn.minZ + band, maxZ: drawn.maxZ - band
    });
    if (drops.length === 0) return;

    // How many vertices a drop walks: its run over one sample of the ground, and
    // never fewer than one, so a run floored at a sample is one hop.
    const steps = Math.max(Math.round(config.run / field.step), 1);
    const sediment = config.sediment;

    const moved = new Float64Array(field.count);
    const beside = new Int32Array(4);

    for (const drop of drops) {
        let at = fieldIndexAt(field, drop.x, drop.z);
        if (at < 0) continue;

        let carried = 0;
        for (let step = 0; step < steps; step++) {
            const count = neighboursInto(beside, at, field.stride, field.count);
            let next = -1;
            let fall = 0;
            for (let n = 0; n < count; n++) {
                const over = field.height[at] - field.height[beside[n]];
                if (over > fall) { fall = over; next = beside[n]; }
            }
            if (next < 0) break;

            // How steep the step down is, as a share of a 45 degree slope. Held
            // at the whole of it, so a cliff takes what a steep slope takes
            // rather than a figure that runs away with the scaling below.
            const slope = Math.min(fall / field.step, 1);

            // What settles here first, which is most where the ground has
            // flattened out under the water, and then what the water takes with
            // it, which is most where the ground is steepest.
            const laid = carried * sediment * (1 - slope);
            moved[at] += laid - slope;
            carried += slope - laid;
            at = next;
        }
        // Whatever is still being carried settles where the drop stopped - at
        // the end of its run, or in the hollow it found no way out of.
        moved[at] += carried * sediment;
    }

    // The deepest cut the rain made where the stroke is going to lay it, which
    // is what the depth asked for is measured against - the weight included, so
    // that the figure on the row is the deepest cut the stroke makes rather
    // than the deepest the rain would have made on ground the region does not
    // reach. Rain that cut nothing the region weighs - every drop run off the
    // far side of it, or ground with no fall in it at all - leaves the ground
    // alone rather than dividing by nothing.
    let deepest = 0;
    for (let i = 0; i < field.count; i++) {
        const made = moved[i] * weights[i];
        if (made < deepest) deepest = made;
    }

    // A scale of nothing where the rain cut nothing, rather than a division by
    // nothing. **It is unreachable through the tool's own arithmetic and is
    // written as arithmetic for that reason**: a drop that moves at all cuts at
    // its first step, since the first step's `laid` is nothing and what is
    // taken is the slope, and a drop that cannot move carries nothing to lay -
    // so an answer with anything in it always carries a cut. A mutation run
    // finds no test that fails without this term, and there is none to write.
    // What it is here for is the day the two loops above change: `-0` divides
    // to -Infinity, and the ground would go with it.
    const scale = deepest < 0 ? config.depth / -deepest * held * (config.invert === true ? -1 : 1) : 0;
    for (let i = 0; i < field.count; i++) {
        if (moved[i] !== 0 && weights[i] > 0) field.height[i] += moved[i] * scale * weights[i];
    }
}

/**
 * Copy ground: the ground from somewhere else on the canvas laid inside the
 * region, turned, flipped and brought to the level of the ground it lands on.
 *
 * **The drag draws where the ground is pasted, and the rows say where it came
 * from.** That way round because the band at a region's edge is what every
 * region tool blends across, and the edge that wants blending is the patch's:
 * a paste reads the ground as it stands at a weight of nothing, the copied
 * ground at a weight of one, and eases between them across `EDGE`, so a patch
 * is let into the ground round it rather than dropped on top of it with a step
 * at its boundary. Drawn the other way - the drag on the source - the band
 * would feather the ground being read instead, and nothing would say how the
 * patch met what it landed in.
 *
 * The source stands `AWAY` units off along `HEADING`, measured from the middle
 * of the patch, and every vertex of the patch reads the ground at the same
 * offset from that point - turned back by `TURN` and flipped first where
 * `MIRROR` asks, so what arrives is the source turned by the figure on the row
 * and mirrored across the line that turn leaves it on. The reading is wrapped
 * onto the canvas, as every reading in the group is: the endless world repeats
 * the canvas, so a source past the edge is the ground a tile over.
 *
 * **It reads the ground as it stood.** The field is copied before a vertex is
 * written, because a patch whose source overlaps it would otherwise read ground
 * it had already laid and smear the copy along the offset - and the colour is
 * copied with the height, since a patch of dunes that arrived without its sand
 * would be half a copy.
 *
 * `MATCH` brings the patch's own level to the ground under the middle of the
 * patch, so what is copied is the source's shape and not the height it stood
 * at. Turned off, the ground arrives exactly as it stands elsewhere, which is
 * what levels two sides of a valley to one another.
 *
 * The level it matches is read at the middle of each, through `regionLevel`,
 * which is the one reading in the group for the height a region is measured
 * from - so a pit's floor, a plateau's top and a patch's match cannot drift
 * apart. What follows from it is worth knowing rather than discovering: a
 * source pointed at the top of a hill arrives with that top at the height of
 * the ground under the patch, the hill falling away below it, because the top
 * is the height that was matched. Pointing the source at the hill's foot
 * instead is what lays the hill on the ground, and `MATCH` turned off is what
 * keeps the height it really stood at.
 *
 * `invert` takes the ground from the opposite side of the patch, which is the
 * same reach read backwards and the quickest way to the other of a pair.
 */
function copyGround(field, weights, config, placement) {
    const held = heldStrength(config.strength);
    if (held <= 0) return;

    const middle = regionMiddle(placement?.footprint);
    if (middle == null) return;

    // The ground as it stood, which is what every vertex of the patch is read
    // from. The field carries its own size and origin into the copy, so a
    // reading off it is a reading in the same frame.
    const was = cloneField(field);

    // Where the ground is taken from: the middle of the patch, `AWAY` units off
    // along the heading, and the other way with `Ctrl`.
    const lie = bearingToDirection(config.heading);
    const sense = config.invert === true ? -1 : 1;
    const fromX = middle.x + lie.x * config.away * sense;
    const fromZ = middle.z + lie.z * config.away * sense;

    const turn = radians(config.turn);
    const cos = Math.cos(turn), sin = Math.sin(turn);
    const flip = config.mirror === true ? -1 : 1;

    // What the match raises the copied ground by: the ground under the middle of
    // the patch less the ground under the middle of the source, both read before
    // anything moved.
    const lift = config.match === true ? groundAt(was, middle.x, middle.z) - groundAt(was, fromX, fromZ) : 0;

    for (let i = 0; i < field.count; i++) {
        const weight = weights[i];
        if (weight <= 0) continue;

        // Where in the patch this vertex stands, about the patch's middle,
        // flipped and then turned back - so the ground it reads is the ground
        // this vertex shows once the patch is turned the other way.
        const dx = fieldX(field, i) - field.originX - middle.x;
        const dz = (fieldZ(field, i) - field.originZ - middle.z) * flip;
        const sx = fromX + dx * cos + dz * sin;
        const sz = fromZ - dx * sin + dz * cos;

        const target = groundAt(was, sx, sz) + lift;
        field.height[i] += (target - field.height[i]) * weight * held;

        const colour = nearestColor(was, wrapOffset(sx, field.size) + field.originX, wrapOffset(sz, field.size) + field.originZ);
        if (colour) mixColor(field, i, colour, weight * held);
    }
}
