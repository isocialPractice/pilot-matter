# TODO

Roadmap for Pilot Matter, a browser-based Three.js flight simulator with no
build step. Items under `## Current` are the next work queue; the remaining
level 2 sections group planned work by theme and state the version update
that applies when their items are completed.

Within a section, an item is listed before the items that need it, and an item
that needs another names it on an **After** line; work the one it names first.
An item titled **Write plan** or **Implement plan** is too large for one run and
is worked as a plan, written to `.claude/prompts/` and implemented a phase at a
time, by the plan items rule in `.claude/constants.md`.

## Current

The work queued for the next run, moved here from the roadmap sections
below. Each item carries a nested `From:` line recording the section it came
from, so its context survives being archived.

- [ ] **The sculpt tool group**: a SCULPT tile in the palette whose nested
  tools open in a flyout beside it - from a mark on the tile's corner or a long
  press, as engines' and paint programs' toolbars do - the tile showing the
  last tool chosen; and the dock's SCULPT panel leading with the same tools as
  icon cards in folding groups (Shape, Carve, Weather, Region), so a tool is
  chosen from either side
  - A new placement type, `sculpt`, of a tool, its path or region, its brush
    and its config, replayed in the order placed after the elements the ground
    is built from and before objects stand on it, so a building stands on the
    sculpted ground. Every handler of placements learns it, as the skill's
    placement list says.
  - Each nested tool has a mark of its own under `assets/builder/`, drawn as the
    palette's are, and a mode type, `Sculpt terrain<raise>` and the rest.
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **The sculpt brush**: radius, strength, falloff (smooth, linear, sphere
  or tip) and spacing, drawn on the ground as two rings under the pointer - the
  brush's reach and where its falloff starts - with `[` and `]` resizing it,
  `Shift+[` and `Shift+]` stepping its strength, `Ctrl` held inverting the tool
  and `Shift` held smoothing, as engines' landscape tools do, and a pen's
  pressure scaling the strength where the pointer reports one
  - The ground is sampled every 80 m, so a brush narrower than that reaches no
    sample at full strength; the radius is held to at least one sample, and its
    weight measured against the sampling rather than its own width.
  - After: The sculpt tool group
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **Sculpt rows in the dock**: the brush's rows under the tool cards, then
  the chosen tool's own, generated from ranges as every panel's are and gated
  with `when`; and a stroke picked by Select showing the rows it was made with,
  so stepping one sculpts the ground under it again
  - After: The sculpt brush
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **Raise and lower**: the brush lifts the ground it passes over by its
  strength, and lowers it with `Ctrl` held - the tool the others are measured
  against
  - From: Interactive Build Mode `->` Sculpt Environment

### Code Review Override - the four-across palette's floor and its width

#### Found Issues

- [ ] The narrow column stands whole from 558 px of height up, and three files
  call 560 the floor
  - **Issue**: `1.0.0-alpha.1.69.3` brings the column to 336 px against the
    `calc(100vh - 68px - 120px - 34px)` bound, so it stands whole from 558 px
    of window height and is clamped below that. Counted off the sheet at
    320 x 460 - the 34 px band, four 52 px rows, the 8 px gaps between them,
    the 34 px `SAVE / LOAD` bar and 16 px of foot padding, 332 px of content
    behind a 238 px bound - the fourth row starts 222 px in and the fold is at
    234, so the plane tile and the tick are cut and the bar is wholly below
    it. That fault was there before `1.0.0-alpha.1.69.2` as well, so nothing
    regressed. What is new is the premise: `index.html:2368`,
    `docs/terrain.html:217` and `test/page.test.js:4876` each call 320 x 560
    "the shortest window the page is drawn for", while the same stylesheet
    220 lines further down carries
    `@media (max-width: 640px) and (max-height: 479px)` under a comment
    calling 320 x 460 "the shortest screen a phone gives" and "the shortest
    screen of all" (`index.html:2588`, `index.html:2646`). Both sentences
    cannot name the floor, and the one a later reader meets first is in the
    rule they would be editing.
  - **Goal**: settle which height is the floor and say the same thing
    everywhere one is named. If it is 460, the column needs an answer there -
    the grid is already four across, so the room comes from somewhere else -
    and `SHORTEST` in the new test follows it. If it is 560, the three
    sentences say so of the builder rather than of the page, and the
    `max-height: 479px` block's own words are what they are measured against.
  - From: Code Review Override - the four-across palette's floor and its width
- [ ] Nothing reads what the column's width leaves of a 320 px window
  - **Issue**: the change bought its row with width - the column is 264 px
    rather than 208, leaving a 36 px strip of canvas on a 320 px window - and
    the test it added pins only the height. Measured by mutation,
    `.claude/code-review-four-across.log`: at
    `grid-template-columns: repeat(5, 52px)` the derived height is still
    336 px, so `the narrow column stands whole on the shortest window` passes,
    while the column comes to 324 px inside the 300 px its `left: 20px` leaves
    of a 320 px window. The only thing that fails is the literal
    `repeat(4, 52px)` two other tests match - which is the kind of check that
    passed through `1.0.0-alpha.1.69.2` while the column lost a row, and a run
    widening the grid on purpose would bring those literals up to date as this
    one did.
  - **Goal**: give the width the consequence check the height has, in the same
    test: derive the column's own width from the columns, the gap, the padding
    and the border, read `left` off the base rule, and assert the two fit the
    320 px window the narrow rules are written for, with whatever strip of
    canvas beside it the rule means to keep.
  - From: Code Review Override - the four-across palette's floor and its width
- [ ] The gap's assertion message says the 8 px buys a column, and it buys a
  row
  - **Issue**: `test/page.test.js:4798` reads `gap: 8px` with "and closer
    together, which is what makes the fourth column fit". Four columns fit
    across at the 10 px gap too: 4 x 52 + 3 x 10 + 28 + 4 is 270 px inside the
    300 px a 320 px window leaves. What the 8 px buys is height - at 10 px the
    column derives to 346 px against the 338 px a 560 px window bounds it to,
    which is the assertion that actually rejects that mutant,
    `.claude/code-review-four-across.log`. A later reader is told the gap is a
    width decision and would look for the room on the wrong axis.
  - **Goal**: say in that message what the gap does, which is keep the four
    rows inside the bound a 560 px window puts on the column.
  - From: Code Review Override - the four-across palette's floor and its width

## Game UI/UX

Player-facing interface and experience around the flight model, beyond the
raw instrument readout. Completing items in this section applies a minor
version update.

## Game Modes UI/UX

Flights that are played rather than flown: a world, an objective, and the
stages the objective is set at. Completing items in this section applies a
minor version update.

### New Game Modes

Five new modes, in the order they are best built: racing, which reuses the
loop course's gates; trick flying, which needs only the flight model; fighters,
which need opponents that fly themselves; then the open world, and the quest
mode on top of it, both worked as plans. An item that changes the builder - the
track builder, the trick planes' cards - is worked with the
`interactive-build-mode` skill, as `.claude/constants.md` says.

- [ ] **Racing**: a game mode of laps round a closed course of pylons and
  gates, flown against the clock and a ghost of the best lap - a missed gate a
  time penalty, a pylon touched a crash - its stages courses of rising
  difficulty, and its best laps kept as the other modes' best times are
  - Built on the gates `js/rings.js` and Flying through Loops already fly, and
    on `js/best-times.js`. The ghost is the best lap's path, recorded at a
    fixed rate and drawn as a faint copy of the aircraft.
- [ ] **The track builder**: a TRACK tool in the builder - a course drawn as a
  path over the world, gates and pylons placed along it and turned to face it,
  a start and finish line, and the laps a race is - saved with the world in its
  file, so the racing mode flies a track built by hand as well as its own
  courses
  - The course is a placement type, learned everywhere the skill's placement
    list says, and the first piece of the game mode builder under
    `### Interactive Build Game Mode`, whose plan reuses it.
  - After: Racing
- [ ] **Trick planes**: an aerobatic monoplane, short-winged and fast-rolling,
  and a stunt biplane with ailerons on all four wings, in `js/planes.js` - each
  with a symmetric wing, so inverted flight holds as upright flight does, and a
  `tricks` list of the figures its controls are mapped for, its roll and pitch
  rates to match
  - Original and generic, named for what they are, built from the same recipe
    parts as the five planes already there.
- [ ] **Trick pilot**: a game mode of figures flown and judged - loop, roll,
  barrel roll, Immelmann, split S, Cuban eight, hammerhead, snap roll, knife
  edge and inverted pass - each recognised from the flight's path and attitude
  and scored for how round, how level and how straight it was flown, its stages
  sequences of figures in rising categories
  - A pure recogniser in a new `js/tricks.js` cuts the attitude history into
    lines, loops, rolls and spins and matches them against each figure's
    pattern, held in Node by a recorded or written flight of every figure.
  - After: Trick planes
- [ ] **Trick planes in Insert Plane**: the trick planes as cards in Insert
  Plane's SELECT PLANE under an AEROBATIC heading of their own, each card
  listing the figures it is mapped for, and chosen for a world as any plane is
  - After: Trick planes
- [ ] **Tricks on a key combo**: `Ctrl+Shift+1` to `Ctrl+Shift+9` each fly one
  figure from the trick plane's `tricks` list - the controls driven through the
  figure, so the flight model flies it rather than an animation laid over it -
  any flight key handing control back, and every combo rebindable in the
  control settings
  - Read by `event.code`, `Digit1` to `Digit9`, since Shift turns the key
    itself into `!` to `(`. `Ctrl` with a digit alone switches browser tabs,
    so every combo keeps Shift. A test holds the combos off a table of the
    browsers' own shortcuts - `Ctrl+R`, `Ctrl+Shift+R`, `Ctrl+T`,
    `Ctrl+Shift+T`, `Ctrl+N`, `Ctrl+Shift+N`, `Ctrl+W`, `Ctrl+Shift+W`,
    `Ctrl+Shift+I`, `Ctrl+Shift+J`, `Ctrl+Shift+C` and `Ctrl+Shift+Delete`
    among them - and `js/reserved-keys.js` learns them, so a flight control
    cannot be bound onto one.
  - Shift is throttle up and Ctrl is throttle down in the default key map, so
    holding the two to reach a digit moves the throttle both ways. Whatever
    they changed between the first modifier going down and the digit is given
    back when the combo fires.
  - After: Trick pilot
- [ ] **Tricks flown by hand**: the recogniser reading figures flown with the
  ordinary controls, which are improved for them - rudder enough to hold a
  knife edge, a snap roll from full rudder and elevator together, and a roll
  rate the trick planes' figures can be flown at - so a figure counts whether
  a key combo flew it or the pilot did
  - After: Trick pilot
- [ ] **Trick combos**: tricks finished within a set time of each other -
  under a second to start, set in the control settings - chained into a combo,
  the chain's length multiplying each trick's score, the HUD showing the chain
  and its multiplier as it grows and the total when it breaks
  - Counts tricks from a key combo and flown by hand alike. A test feeds the
    chain timed tricks either side of the window.
  - After: Tricks on a key combo, and Tricks flown by hand
- [ ] **Piston fighter**: a single-seat piston-engine fighter in the look of
  the Second World War - elliptical wings, a long nose over its engine, a
  framed canopy and a tail wheel - in `js/planes.js`, with figures of its era:
  slower and lower than the jet, and quick in the turn
  - Original and generic, named for what it is, with no national markings.
- [ ] **Jet fighter**: a twin-engine, twin-tail, swept-wing jet fighter in the
  look every film about fighter pilots gives one - two canted fins, intakes
  under a bubble canopy, grey all over - faster than the jet already there,
  with an afterburner at full throttle
- [ ] **Spacecraft**: a small single-seat spacecraft - a delta-winged dart
  with a glowing engine - flown by the same flight model with figures past any
  plane's, its thrust enough to climb straight up
  - The flight model has no space above the air, so it flies in the world's
    air like every plane; leaving the air is a later item's.
- [ ] **Dogfight**: a game mode against opponents - bandits flown by a simple
  pilot that patrols, pursues with lead and lag and breaks away when it is
  hit - shot at with guns through a gunsight that leads the target, hits read
  against each aircraft's bounds, and stages of one bandit, two, a flight of
  four and an ace, flown in the piston fighter, the jet fighter or the
  spacecraft against their own kind
  - The bandits are pilots of the Pilot API, `createPilot` with the keyboard
    off and their input written each frame, which makes the mode a worked
    example of flying the flight model from code. The pursuit and the hits are
    a pure `js/dogfight.js`, held in Node.
  - After: Piston fighter, Jet fighter and Spacecraft
- [ ] **Write plan: Open world**: write
  `.claude/prompts/open-world-plan.prompt.md`, the plan for a mode where the
  pilot starts on foot, finds a plane, flies it, lands where they like and
  explores on foot again
  - Plan only: the run that writes this plan adds no Implement plan item. Its
    implementation is queued once the user has read the plan.
  - What the plan has to settle:
    - The person: a man or a woman, chosen in the settings, modelled at the
      quality of the first 3D home consoles - a few hundred triangles, flat
      colours, no textures.
    - Finding a plane parked on the world, getting in and out, the camera on
      foot, and what becomes of a plane left behind.
    - Walking through the Pilot API rather than beside it, a deliberately rough
      fit: a person as a pilot with no lift and its ground contact held, a walk
      of about 1.4 m/s and a run under 4, its heading turned by the controls
      and its pitch and roll taken from the ground under it rather than flown,
      so a hillside tilts it as it tilts the ground and never tips it over.
    - That walk documented in `docs/api.md` as a worked example of the API used
      for something other than flying.
    - Three to five phases, each a run's worth.
- [ ] **Write plan: Quest**: write `.claude/prompts/quest-plan.prompt.md`, the
  plan for a mode built on the open world, over ready-built towns and airports:
  the pilot lands at one, collects something in town A, carries it to town B,
  and each delivery is a numbered stage complete
  - Plan only, as Open world's is. Its implementation waits for open world's.
  - What the plan has to settle:
    - The world: towns of Insert City's buildings and roads and airports of
      runway templates, built with the builder and shipped as a starter world.
    - Stages numbered from 1 with no ceiling, each a pickup in one town and a
      delivery to another, taking further what Cargo Run already flies.
    - Driving, a mode of its own rather than a game mode, entered by getting
      into a vehicle: a car, a pickup and a van, original and low-poly, driven
      through the Pilot API, another deliberately rough fit. The controls
      never raise a vehicle; its height is set each frame to the ground under
      it plus its ride height, and its pitch and roll follow the road, so it
      stays flush to it.
    - Crashing switched off while driving, unless a vehicle is more than a set
      distance off any road - 100 yards (91 m) to start - with the check on by
      default, and its switch and distance in the settings.
    - Dirt roads among Insert City's road pieces, drawn in earth colours,
      drivable, and counted as road by that check.
    - Three to five phases, each a run's worth.
  - After: Write plan: Open world, whose walking and boarding it builds on

### Improve Existing Game Modes

#### Runway Landing

#### Flying through Loops

#### Canyon Run

## World & Environment

Grow the procedural world beyond the single terrain tile. Completing items
in this section applies a minor version update.

## Environment Design

Turn the fixed terrain pass into placeable, range-configured elements, in
the spirit of the lightest-weight level editor that could work, where every
element is rendered by algorithm instead of placed as an asset. Completing
items in this section applies a minor version update.

## Simulator API

Open the simulator up as two importable halves, so the flight model and the
world can each be used without the other. Completing items in this section
applies a minor version update.

## Simulator Configuration

Make the simulator start state and its options data the pilot can see and
change, rather than constants held in the flight code. Completing items in
this section applies a minor version update.

## Flight Controls

How the aircraft is flown rather than what it is flown over: what the keys
mean, how far the attitude may go, and which of that a pilot is allowed to
change. Completing items in this section applies a minor version update.

- [ ] `smooth-level-off`: The level off eases the climb out over at least two
  seconds instead of stopping it on the next frame
  - **Issue**: Pressing the level off key stops the climb in one frame. `onKey`
    in `js/aircraft.js` calls `levelOff()`, which sets `holdingAltitude` true on
    the press, and `heldAltitude` in `js/flight-model.js` then returns the
    altitude the frame opened at, so the vertical speed indicator reads
    `0 ft/min` from the very next frame however steep the climb was. Only the
    attitude is eased, and only over `LEVEL_OFF_SECONDS = 0.6` in
    `js/flight-model.js` through `pitchLevellingOff`. Releasing the key does
    nothing at all: `onKey` reads the level off key on `down` alone, so the hold
    stays in force until `wantsVerticalChange` calls `endLevelOff`. The climb
    ending on one frame is what reads as abrupt.
  - **Goal**: The vertical speed eases to zero over at least two seconds while
    the key is held, rather than the altitude being pinned on the press, and the
    ease is timed from the climb the press found so a steeper climb takes longer
    than the two second floor rather than the same time as a shallow one. The
    altitude the aircraft settles at is the one it reaches at the end of the
    ease, and the vertical speed reaches zero once, without overshooting into a
    descent. Releasing the key part way through leaves the aircraft holding the
    altitude and the attitude it had at the release rather than carrying on to
    level or handing the vertical back entirely. The work is a level off
    interval of two seconds or more in `js/flight-model.js` replacing the 0.6
    there, a vertical that is eased across that interval instead of
    `heldAltitude` returning the opening altitude from the press, and a release
    path in `onKey` in `js/aircraft.js` that ends the ease where it stands while
    keeping what it reached. The comments that argue the present order, the one
    over `levelOff` in `js/aircraft.js`, the one over `heldAltitude` and
    `LEVEL_OFF_SECONDS` in `js/flight-model.js`, and `js/input-map.js:34`, are
    rewritten with it.
  - **Repro**: Fly a steady climb, read the vertical speed, then press the level
    off key once and watch the indicator. It reaches zero on the next frame
    while the nose is still coming down.
  - **Done when**: Tests read the ease rather than the endpoints: the vertical
    speed one second into a level off from a given climb is between that climb
    and zero, it is zero only at or after two seconds, it never crosses into a
    descent, and a release part way through leaves the altitude and the pitch at
    the values the release found.

## Interactive Build Mode

The twelve-tool editor laid over the world, where ground is shaped by pointing
at it rather than by stepping numbers in a list. Every tool writes a placement,
so a built tile is a description like any other, generated by the same
algorithm a preset is and repeated as the pattern the endless world is drawn
from. Completing items in this section applies a minor version update.

The plan these items were broken out of is
`.claude/prompts/interactive-mode-plan.prompt.md`, named here rather than
linked as a goal because a completed item takes its goal file with it when it
is archived - and `.claude/` is untracked, so that copy is the only one. Read
it for what a tool is for and how its panel is generated; the items below are
the order the work unblocks itself in.

Work these items with the `interactive-build-mode` skill,
`.claude/skills/interactive-build-mode/SKILL.md`: the builder's module map, how
a tool, a dock panel and a placement type are added, the checks every change is
held to, and the traps that cost the most time. `.claude/constants.md` has
every run whose `## Current` items came from this section, or from a level 3
section under it, read the skill first.

The level 3 sections are in the order they are best worked: the gaps the last
plan left; the editor's own habits, so everything after them can be undone;
sculpting, which the worlds after it are shaped with; the starter worlds;
export, once there is that much to export; and the game mode builder, which
needs all of it.

### Closing the Builder's Gaps

What the Post Interactive Build plan finished without, each named in its
record, and anything left behind in the builder by a turn that closed - a
defect measured after the work that caused it was archived belongs here rather
than in a queue of new features. Its one item, the dock's label column under a
mouse, was settled on 12.08.2026 - the wrap under a mouse kept and described
rather than fixed - so the section is empty until the next turn that closes
leaves something in it.

### Editor Workflow

The habits every game engine's level editor shares, which the builder once
lacked. All eight are built: undo and redo, the outliner, snapping, framing
the selection, selecting more than one and duplicating, copying and pasting -
on 12.03.2026 - and the two ways a tool is reached without pointing at it, on
12.08.2026: `Ctrl` held reaching Select over whatever is live, and a key of
its own for each tool. Those last two came from this repository's feedback
inbox on 11.21.2026. The section is complete.

### Sculpt Environment

Shaping the ground by brush and by shape, the way a game engine's landscape
tools do. Every stroke is a placement like the rest - a tool, a path or a
region, and a brush - replayed in order over the ground, so a sculpted world is
still a description generated by algorithm and repeated on every tile. The first
three items build the tool group, its brush and its rows in the dock, and every
tool after them needs all three; the tools are in the order they are most used.
Those three and Raise and lower, the tool the others are measured against, were
queued into `## Current` on 12.08.2026; the rest wait on them.

- [ ] **Smooth**: the brush averages the ground under it toward its
  neighbours, taking out ridges and steps without moving its mean height, and
  `Shift` held reaches it from any other tool
- [ ] **Flatten**: the brush levels the ground to one height - the height
  under the stroke's first point, or one typed or picked from the ground -
  blended into the ground round it by the falloff
- [ ] **Dig**: a region dug into a pit of a set depth, with a flat floor and
  walls at a set slope, and the choice to fill it with water to a set level
- [ ] **Canyon**: a path drawn on the ground carved into a channel - its floor
  width, depth, wall steepness and how far its walls wander - the floor falling
  gently along the path
  - The `canyon` element carves a path it chose itself; this carves one drawn
    by hand, with the element's `carveProfile` and `widenPath`, so the two read
    alike.
- [ ] **Ridge**: a path raised into a crest - its height, how steep its flanks
  and how sharp its top - the canyon's inverse
- [ ] **Slope**: a ramp between two points clicked, the ground between them
  graded evenly from the first height to the second over a set width and
  blended into the ground beside it, as engines' ramp tools do
- [ ] **Hills**: a region filled with rolling hills - how many, their heights
  and widths as ranges, and a seed - lower, rounder and more of them than
  Mountain's one peak
- [ ] **Plateau**: a region raised flat-topped to a set height, with steep
  walls and a scree slope at their feet - a mesa, or a shelf on a mountainside
- [ ] **Terrace**: the ground under the brush stepped into level benches of a
  set height, its sharpness running from soft contours to cut steps
- [ ] **Crater**: a click making a bowl of a set width and depth with a raised
  rim and its spoil thrown out round it, under a seed so no two are alike
- [ ] **Cliff**: a line drawn on the ground made into a drop of a set height,
  the high side kept and the low side cut away
  - The ground is sampled every 80 m, so a cliff is as sheer as one sample's
    step; the panel says so rather than promising a vertical face.
- [ ] **River bed**: a path carved into a bed that falls along its length,
  filled with water and banked with sand, so a river is one stroke rather than
  a canyon, a water stroke and a sand stroke
  - After: Canyon, whose carve it reuses
- [ ] **Noise**: the brush roughening the ground with fractal noise - its
  scale, octaves, height and seed - for ground that reads as weathered rather
  than smoothed
- [ ] **Thermal erosion**: the brush slumping every slope steeper than a set
  angle of repose, ground moving downhill until it rests, over a set number of
  passes
- [ ] **Hydraulic erosion**: a region rained on - drops running downhill,
  cutting gullies and laying sediment in the valleys - for a set number of
  drops under a seed, bounded so one stroke finishes in a second or so
  - The costliest tool: work it once per stroke over the stroke's region and
    keep the answer, rather than raining again for every tile.
  - After: Thermal erosion
- [ ] **Dunes**: a region of sand ridged across a wind heading - the dunes'
  spacing, height and how far they wander - laid with sand as it is drawn
- [ ] **Grade to a road**: a road or runway over uneven ground, with the
  ground under it levelled along its length and sloped into the ground beside
  it at a set angle, as engines' landscape splines do, so a road no longer
  drapes over every bump
  - Pick the road, then the side slope; the graded ground moves with the road
    while it is moved.
- [ ] **Pinch and sharpen**: the brush drawing the ground toward its middle
  and sharpening the peaks and ridges it passes over, for crags no smoothing
  tool can make
- [ ] **Smudge**: the brush dragging the ground it starts on along the stroke,
  as a paint program's smudge drags colour
- [ ] **Stamps**: a library of landforms made by algorithm - a volcano, a
  butte, an atoll, a dune field and a crater field - placed by a click and
  scaled, turned and lifted by the gumball
- [ ] **Coastline**: a region kept as land and the ground beyond it lowered
  under the sea, with a beach of a set width falling to the water and sand laid
  on it, so an island is one stroke
- [ ] **Copy, paste and mirror ground**: a region's ground copied and pasted
  elsewhere, turned, or mirrored across a line, as engines' region tools do
  - After: Duplicate, copy and paste, under Editor Workflow, whose keys it
    shares

### Starter Worlds

Worlds shipped with the simulator as environment files, built with the
builder's own tools, so a pilot has something to fly and to take apart on the
first day - and the quest mode's towns and airports are ready for it. The
first of them, a world's own settings, was built on 12.03.2026, and the list
that reads the shipped files on 12.08.2026 - both ahead of the sculpt tools
the three worlds themselves are laid with, being the file and the dock rather
than content. `worlds/` now carries the folder's own list and the first
shipped world, `LAKESIDE AIRSTRIP`, and the three worlds below wait on those
tools.

- [ ] **Valley airfield**: a starter world of an airfield in a river valley,
  a town of a dozen buildings and its roads beside it, fields of grass and
  paint, and hills all round
  - After: Starter worlds on SAVE / LOAD
- [ ] **Coastal towns**: a starter world of two towns on a coast, each with an
  airstrip, a road between them and islands off the shore - the ground the
  quest mode's first stages are flown over
  - After: Starter worlds on SAVE / LOAD
- [ ] **Mountain pass**: a starter world of a high airfield, a canyon through
  a range and a valley strip beyond it, for the canyon and the dead stick
  flying
  - After: Starter worlds on SAVE / LOAD

### Export Formats

A built world written out in formats other programs read, so it can be
finished, rendered or played elsewhere - a game engine above all. Each export
is written in the page from what the world is drawn with, and never sent
anywhere.

- [ ] **Export the world as glTF**: EXPORT GLB on the SAVE / LOAD dock writing
  the built world as one binary glTF 2.0 file - the ground of the canvas's
  extent in its covers' and paint's colours, its water, runways, roads,
  objects and the pilot's own models - through three's `GLTFExporter`, each
  piece a named node (`ground`, `water`, `runway/<name>`,
  `objects/<prefab>/<n>`) and the objects of one recipe sharing one mesh
  - glTF is metres with +Y up by its own definition, which is what the
    builder draws in, so nothing is converted. Blender and Godot open it as it
    is, Unity through its glTF package, and Unreal Engine 5 through its glTF
    importer.
  - Held by reading the file back with `GLTFLoader` and comparing its nodes
    and triangles with the world's, and by the Khronos glTF Validator where it
    is to hand.
- [ ] **Export the ground as a heightmap**: EXPORT HEIGHTMAP writing the
  ground as a 16-bit greyscale PNG and a raw `.r16`, with a JSON sidecar of the
  metres per sample, the lowest and highest heights and the scale an engine's
  landscape is given to rebuild it; and the covers - grass, sand, snow, water
  and paint - as one weight-map PNG to a layer, for an engine's landscape paint
  layers
  - Sized to a resolution engines' landscapes take - Unreal's 505, 1009, 2017
    or 4033 square, Unity's 513, 1025, 2049 or 4097 - chosen on export, the
    ground resampled to fit. A canvas writes 8 bits, so the 16-bit PNG is
    written chunk by chunk, deflated with `CompressionStream`.
  - Held by reading the PNG back - its header, its depth and samples across
    it - against the ground.
- [ ] **Export the placements**: EXPORT PLACEMENTS writing every object, road
  piece, runway and the start point as JSON and CSV - its name, prefab or
  asset, position, heading and scale - in the frame the chosen engine uses:
  Unreal's centimetres with +Z up, Unity's metres with +Y up on its
  left-handed axes, or glTF's own, so a host can stand its own models where the
  builder's stood
  - A test turns a placement into each frame and back again.
- [ ] **Export for a game engine**: an EXPORT FOR ENGINE step on the SAVE /
  LOAD dock choosing Unreal Engine, Unity, Godot or Blender, writing the glTF,
  the heightmap, its weight maps and the placements at that engine's
  resolutions and in its frame, into a folder the pilot picks - one download to
  a file where the browser has no folder picker - with a short `README.txt` of
  the import steps for that engine
  - After: Export the world as glTF, Export the ground as a heightmap, and
    Export the placements
- [ ] **The export guide**: a docs page, `docs/export.html`, walking through
  the import into each engine on a placeholder world - Unreal Engine 5 (the
  glTF importer for the meshes, a Landscape imported from the `.r16` at the
  sidecar's scale, and the placements stood by a short editor script), Unity
  (its glTF package and a Terrain import), Godot 4 and Blender - linked from
  the features page
  - After: Export for a game engine

### Interactive Build Game Mode

A sibling to the builder where a new game mode is made rather than a world: a
world chosen or built, the objective's pieces placed on it, its stages set, and
the mode saved and played from GAME MODES. It is too large for one run, so it
is worked as a plan, by the plan items rule in `.claude/constants.md`.

- [ ] **Write plan: Interactive Build Game Mode**: write
  `.claude/prompts/game-mode-builder-plan.prompt.md`, the plan for a GAME MODE
  BUILDER beside the builder, where a mode is made, saved to a file and played
  - What the plan has to settle:
    - Where it opens - the builder's palette, the GAME MODES menu, or both -
      and how a mode's world is chosen: a preset, the kept build, a file, a
      starter world, or one built on the spot with the builder's own tools.
    - The objective's pieces as placements - gates and rings, checkpoints, a
      landing target, pickup and drop points, a search marker, corridor walls
      and a survey landmark - reusing the objectives `js/game-modes.js`
      already runs rather than inventing new ones, and the track builder's
      course.
    - A mode's stages and what each is passed or failed on: its time, its
      budget, its engine live or dead, and its weather and time of day.
    - The game mode file: a format of its own beside the environment file,
      with a schema, carrying its world or naming it, read back whole or
      refused with its first problem named as the environment file is.
    - Where a made mode is played: a CUSTOM heading under GAME MODES, its best
      times kept as the built-in modes' are.
    - Export, as far as it goes: the mode and its world as glTF, every
      objective piece an empty named node carrying its settings in glTF
      `extras`, beside the game mode file, so an engine can rebuild the mode.
      Blender and Godot keep `extras` on import; the plan finds out what
      Unreal's importer keeps, and carries what it drops in the placements
      export instead.
    - Three to five phases, each a run's worth, in the order they unblock each
      other.
  - After: Export for a game engine, under Export Formats, and The track
    builder, under `Game Modes UI/UX`, whose course tool it builds on
- [ ] **Implement plan: Interactive Build Game Mode**: implement
  `.claude/prompts/game-mode-builder-plan.prompt.md` a phase at a time, by the
  plan items rule in `.claude/constants.md` - its session recorded in the plan
  when it is first queued, one phase to a run with the `handle-big-tasks`
  skill, no code review until its last phase lands, then a review in a session
  of its own from the context file that last phase writes
  - Make the built game mode and its world exportable to a game engine, as the
    plan settles it.
  - After: Write plan: Interactive Build Game Mode

## Post Interactive Build

Polish for the interactive build mode, and the three things it was missing: a
plane and a start point of the world's own, a city, and a way to save a built
world to a file and load it, with models of the pilot's own. Completing items
in this section applies a minor version update.

The plan these items were broken out of is
`.claude/prompts/post-interactive-build-plan.prompt.md`, named here rather
than linked as a goal because a completed item takes its goal file with it
when it is archived - and `.claude/` is untracked, so that copy is the only
one.

- [ ] `alt-click-turns-piece`: `Alt` held at a click turns the piece in hand instead of putting it down
  - **Issue**: A piece armed in Insert City is placed facing the way the view
    looks, to the nearest ten degrees: `insertObject` in `js/build-mode.js`
    takes its heading from `arrivalHeading(viewBearing(...))` in `js/main.js`,
    and a second click moves the piece in hand keeping the heading it had. So
    the only way to turn a piece before it is accepted is to orbit the camera
    round to the angle wanted, and the only way after is to accept it and
    reach for the gumball.
  - **Goal**: With Insert City live and a piece in hand, a click with `Alt`
    held turns that piece by one step where it stands rather than moving it, so
    a run of road or a row of houses is laid at the angle wanted without moving
    the view. The step follows the angle snap the dock's `ANGLE` switch holds,
    and the preview in `js/main.js` turns with it. `Alt` is free for this tool:
    it is the lasso's cut, the extrude region's cut and Erase's restore, none
    of which is live beside Insert City. A switch and the held key go in
    `js/builder-settings.js`, and the gesture gains a row in
    `js/controls-help.js` beside the two Insert City already has, mirrored in
    `CHEATSHEET.md`, `docs/cheatsheet.html` and `docs/controls/index.html`.
  - **Done when**: A test places a piece, clicks with `Alt` held, and reads the
    heading stepped with the piece still in hand at the point it was put down.
- [ ] `roads-own-section`: The road pieces fold under a section of their own on Insert City
  - **Issue**: The six road pieces carry `category: 'infrastructure'` in
    `js/prefabs.js`, so `INFRASTRUCTURE` on the Insert City dock opens on a
    grid holding a power station, a water tower, a substation, a fire station
    and a hospital with STRAIGHT, CURVE, T-JUNCTION, CROSSROADS, ROUNDABOUT and
    DEAD END among them. Roads are laid differently from everything else in
    that grid, snapping end to end unless `Shift` places one free, and laying a
    run of them means finding them again among the buildings every time.
  - **Goal**: A `roads` category of its own in `PREFAB_CATEGORIES` in
    `js/prefabs.js`, carrying the six pieces, so `DOCK_CITY` in
    `js/build-panel.js` folds a `ROADS` section beside `INFRASTRUCTURE` with
    nothing else to change: the dock builds its sections from the categories
    and `prefabsIn` already answers per category.
  - **Done when**: `test/city.test.js` reads the six road prefabs under the
    roads category and none of them under infrastructure, and
    `test/roads.test.js` still snaps them to each other.
- [ ] `interstate-road-pieces`: An interstate family of road pieces that join each other
  - **Issue**: Every road in `js/prefabs.js` is a single carriageway at
    `ROAD_WIDTH` 12, built from `asphalt`, `dashes` and `arc`: STRAIGHT, CURVE,
    T-JUNCTION, CROSSROADS, ROUNDABOUT and DEAD END. There is nothing to lay a
    trunk road with, so a city has streets inside it and no road running out of
    it.
  - **Goal**: A family of interstate pieces beside the six, each a `road` kind
    recipe whose `connectors` join the others of its family through `snapRoad`
    in `js/roads.js`: a divided straight and a divided curve, an entrance ramp
    and an exit ramp, an overpass standing clear of the piece crossing under
    it, and an interchange where two of them meet. They are drawn from the same
    `ribbon` parts the six are, at a width of their own with a median between
    the carriageways, and one piece tapers from that width to `ROAD_WIDTH` so
    the family meets the streets. Each is offered under the roads section of
    the catalogue.
  - **Done when**: `test/roads.test.js` snaps each piece of the family to every
    piece it should meet, and `test/city.test.js` reads the new recipes through
    `readRecipe` with bounds matching the footprints they declare.

## Documentation & Polish

Keep the docs accurate and improve first-run experience. Completing items
in this section applies a patch version update.

### Pruning the Roadmap

Section 5 of the automation copies a roadmap item into `## Current` and leaves
the original where it was, so a section goes on listing work the repository has
long since built. The 10.25.2026 pass read the five sections that were in that
state - `## Flight Controls`, `## Simulator Configuration`,
`## Environment Design`, `## Simulator API` and `## World & Environment` - and
nothing built is left listed under any of them: `## Environment Design` and
`## World & Environment` hold the outstanding work, and the other three hold
nothing at all, keeping their headings and opening paragraphs as the record of
that area of work.
No figure for the queue is kept in this paragraph on purpose: a count of a
moving queue is stale by the time anybody reads it, so
`node todo.mjs --pending` is the thing to ask rather than a number written
down here.

Pruning is one item per section because the judgment is per item: each has to be
read against the source before it is called finished, which is a different
question from doing the next piece of work and should be answered deliberately
rather than as a side effect of refilling a queue. Nothing is deleted. A built
item is checked off and archived with its `From:` path, the way finished work
has always left this file, so the record of what was built survives in
`TODO-archive.md`. An item that turns out not to be built stays unchecked and
in place, and the pruning item says which ones those were.

## User Feedback

Feedback from this repository's `.user-feedback` inbox that no other section
of the roadmap holds, each item rewritten as work a run can do. Completing
items in this section applies a patch version update.

- [ ] `extrude-water-on-top`: Water drawn over an extrusion is buried under it rather than lying on its top
  - **Issue**: `ELEMENT_ORDER` in `js/environment/elements.js` lays `water`
    before `extrude`, so a water stroke drawn on an extruded top is composed
    into the ground the extrusion has not yet been raised from. `bankMeasure`
    in `js/environment/footprinted.js` settles the stroke's line from that
    lower ground, `drawWater` cuts the ground down to it, and the extrusion
    then levels and repaints every vertex over the top of it. Measured in Node
    on 11.21.2026: a 300 unit extrusion with a water stroke across its top
    comes out at height 328.7 in the extrusion's own grey, with the water line
    left at -1.5, so the water a renderer finds is 330 units under the surface
    it was drawn on.
  - **Goal**: A water stroke drawn over an extrusion rests on the extruded
    surface. The order is what decides it, and the two kinds of water are told
    apart rather than the whole order moved: a drawn body, the one
    `footprintSettles` names `waterLine`, is composed after the extrusions, so
    its bank and its cut read the raised ground, while a preset's sea keeps the
    place it has, since a sea laid after an extrusion would flood a building
    standing on a shore.
  - **Repro**: Open a canvas, extrude a shape, choose the cover tool's water
    and draw a stroke across the extruded top, then accept the edit.
  - **Evidence**: `.user-feedback/img/extrude-water-on-top.png` (local only;
    the stroke shown on the plateau while it is drawn, and the plateau dry with
    water on the lower ground beside it after the mouse is released)
- [ ] `extrude-paint-on-top`: A Free Paint stroke over an extrusion leaves no colour once it is released
  - **Issue**: Free Paint shows over an extruded top while the stroke is being
    drawn, through `strokeRibbon` in `js/build-overlay.js`, and the top is its
    own colour again once the mouse is released. The element pipeline is not
    the cause: measured in Node on 11.21.2026, a paint stroke over a 300 unit
    extrusion composes as painted, because `ELEMENT_ORDER` in
    `js/environment/elements.js` lays `paint` after `extrude`. So the stroke is
    either not being committed over an extruded surface or is committed
    somewhere the redraw does not read it, which puts it in `layStroke` in
    `js/build-mode.js` and the stroke gesture and redraw in `js/main.js`.
  - **Goal**: A Free Paint stroke drawn on an extruded surface keeps its colour
    once it is accepted, as a stroke on ordinary ground does, and the ground
    under it is redrawn in that colour while the draft is still in hand.
  - **Repro**: Open a canvas, extrude a shape, choose Free Paint and drag a
    stroke across the extruded top, then release.
  - **Evidence**: `.user-feedback/img/extrude-paint-on-top.png` (local only;
    the stroke shown in colour while it is drawn, and the extruded top back to
    its own grey after the mouse is released)
- [ ] `build-water-spot-removal`: Drawn water carries a repeating pale blotch instead of reading as water
  - **Issue**: The glint on water is laid per vertex. `waveSpecular` in
    `js/water.js` is a function of where a point is and what time it is, and
    `animateWater` reads it at the field's own vertices, which stand 80 units
    apart on a 16,000 unit canvas. `WAVE.wavelength` is 380, so one crest spans
    under five vertices, and the crossing train at `WAVE.angle` with
    `crossScale` 1.7 beats against that lattice. `WATER_SHEEN` is very nearly
    white and `SHEEN_STRENGTH` is 0.5, so a lit vertex becomes a pale blob a
    cell wide once it is interpolated across its triangles, and the blobs
    repeat in a fixed pattern rather than moving as light on water does.
  - **Goal**: Water reads as water: the glint broken up so nothing repeats at
    the sampling's own spacing, through a noise term in the phase or an offset
    per place so neighbouring vertices are not lit together; the sheen narrowed
    or weakened so a lit vertex is a glint rather than a patch; and the whole of
    it scaled by how open the water is, which `waterSurface` in
    `js/environment/elements.js` already measures and `animateWater` already
    reads for the swell. `WAVE`, `WATER_SHEEN`, `SHEEN_STRENGTH`,
    `waveSpecular` and `waterColor` in `js/water.js` are where it is decided,
    and the module is pure, so the pattern is measurable in Node.
  - **Done when**: A test reads the specular across a tile's vertices and finds
    no repeat at the sampling's spacing, and a canvas screen shot of a drawn
    pond reads as an even surface with glints on it.
  - **Evidence**: `.user-feedback/img/build-water-spot-removal.png` (local only;
    a drawn pond mottled with pale patches, the callouts marking them)
- [ ] `repo-content-skills`: Five repository skills that explain Pilot Matter and turn the explanation into narrated video
  - **Issue**: `.claude/skills/` holds twelve skills and one of them is about
    this project: `interactive-build-mode`, written for a run changing the
    builder's modules rather than for explaining the builder to somebody
    watching. Nothing in the repository gathers what it knows about the
    simulator itself, which is spread across `docs/api.md`,
    `docs/api-reference.html`, `docs/project-structure.html` and the `js/`
    modules, and nothing knows how to turn an answer into a script, a
    narration or a finished video. Every piece of outreach starts from the
    source again.
  - **Goal**: Five skills under `.claude/skills/`, each its own folder with a
    `SKILL.md`, in the shape `interactive-build-mode` already uses.
    `interactive-build-mode-expert` explains the builder to a viewer rather
    than to a run, from the module map and the tool list that skill already
    carries, and writes instructional scripts from it. `pilot-matter-expert`
    covers the simulator as a whole, the API in `docs/api.md`, the module
    layout, the pages under `docs/` and taking the project as a dependency,
    and writes educational scripts. `voice-actor` turns a script into
    narration in a lightly British voice that reads excited, informed or wry
    as the script asks, and names the narration route it drives as an input
    the owner supplies rather than assuming one is installed.
    `pilot-matter-content-creator` drives After Effects, Illustrator and
    Photoshop through the Adobe scripting skills already on this machine to
    cut a script and its narration into a video. `social-media-manager` plans
    what goes out and prepares each post for the owner to publish, holding no
    credential and publishing nothing itself, since no tool on this machine
    posts to a social account and the accounts themselves stay in the local
    inbox rather than in this file.
  - **Done when**: Each of the five folders holds a `SKILL.md` whose front
    matter names it and says when to use it, and
    `interactive-build-mode-expert` and `pilot-matter-expert` each produce a
    script for one feature of the repository from the repository alone.
- [ ] **User only**: `instructional-video-posts`: Narrated Interactive Build Mode videos go out on a settled cadence
  - **Issue**: Interactive Build Mode is the largest thing in the repository
    and the only account of it for somebody who has not read the code is
    `docs/terrain.html` and `CHEATSHEET.md`, both written to be read rather
    than watched. No routine takes a builder feature, writes a script for it,
    narrates it, cuts it and puts it in front of anybody, so each new tool
    lands with nothing explaining it.
  - **Goal**: A standing routine that produces one instructional video a cycle
    about a builder feature and leaves it ready to publish: the script from
    `interactive-build-mode-expert`, the narration from `voice-actor`, the cut
    from `pilot-matter-content-creator`, and the plan and the post copy from
    `social-media-manager`. The finished files land outside the repository, in
    the folder the owner names, nothing is published by a run, and the accounts
    to publish to stay in the local inbox rather than in this file.
  - **Decide first**: Two questions the repository cannot answer. The cadence:
    weekly builds an audience fastest and is a video a week to make; monthly
    sits alongside the roadmap without crowding it and reads as quiet; one per
    release ties each video to work already finished and leaves gaps as long as
    the release gaps. The reach: a short for every platform is the least edit
    and suits the builder's short gestures; one long video with shorts cut from
    it carries a whole workflow and doubles the edit; a single platform is the
    smallest commitment and the smallest result.
  - **After**: `repo-content-skills`
- [ ] **User only**: `educational-content-posts`: Educational posts about the simulator itself go out on a settled cadence
  - **Issue**: The repository explains itself only to a reader who opens it:
    `README.md`, `QUICKSTART.md` and the pages under `docs/` cover the API, the
    flight model and the project layout, and none of it reaches anybody who has
    not already found the repository. Nothing turns a module, an API call or a
    piece of the flight model into a post or a video, so the parts of the
    project that would interest somebody building on it are invisible from
    outside.
  - **Goal**: A standing routine that produces one educational piece a cycle
    about the simulator itself, a module, an API call, the flight model or
    taking the project as a dependency, and leaves it ready to publish: the
    script from `pilot-matter-expert`, the narration from `voice-actor`, the cut
    or the still from `pilot-matter-content-creator`, and the plan and the post
    copy from `social-media-manager`. The finished files land outside the
    repository, in the folder the owner names, nothing is published by a run,
    and the accounts to publish to stay in the local inbox rather than in this
    file.
  - **Decide first**: Two questions the repository cannot answer. The cadence,
    on the same three readings as the instructional videos, and whether the two
    share one calendar or keep their own: one calendar is a single decision and
    halves what goes out per subject; two calendars double the output and the
    work. The form: video for everything matches the instructional side and
    costs the most per piece; a still or a code card for the educational side is
    far cheaper and reaches a different reader; alternating keeps both and
    settles neither cadence cleanly.
  - **After**: `repo-content-skills`

## Complete

Everything already done, in the order it was finished, kept as the record of
how the simulator got here rather than as a list still to be worked.

> 490 earlier items in `TODO-archive.md`, newest last.

- [x] **Starter worlds on SAVE / LOAD**: a STARTER WORLDS list on the SAVE /
  LOAD dock and the Settings environment rows, reading environment files
  shipped under `worlds/` - each with its name, a line saying what it is and a
  picture - and loading one as a file the pilot chose would load
  - The files are tracked, built and saved by the builder itself, and held by
    a test that reads every one through `readEnvironmentDocument` without a
    refusal.
  - After: A world's own settings
  - **Settled**: `worlds/` carries the shipped worlds and its own list,
    `worlds/index.json` - a name, a line, a file and a picture each - read by
    the new pure `js/starter-worlds.js`, which refuses a list whole with the
    first problem named and answers no worlds and no problem where there is no
    folder. `STARTER WORLDS` is a section of the SAVE / LOAD panel, a card per
    world drawn as its own picture with `LOAD STARTER` unpressable until one is
    chosen, and the settings list the same worlds after the presets. Both load
    through the call a file the pilot chose loads through - `adoptChosenWorld`
    and `loadIntoCanvas` in `js/main.js` - and `requestLoad` carries which
    world the `REPLACE THE BUILT WORLD` question is about. The first world,
    `LAKESIDE AIRSTRIP`, was built on the canvas and saved through the dock's
    own answer; `test/starter-worlds.test.js` reads every file in the folder
    through `readEnvironmentDocument` without a refusal, and holds the list and
    the folder to naming the same worlds.
  - From: Interactive Build Mode `->` Starter Worlds
- [x] The settings cursor cannot be walked past the fold while the mouse rests
  on the card
  - **Issue**: On the builder's settings screen, walking the cursor down with
    `S` or the down arrow stops reaching rows once the card has to scroll. At
    1400 x 900 the down arrow pressed 28 times from the top lands on 17 of the
    26 rows and reads `0 1 2 ... 14 15 7 8 ... 15 16 8 9`, cycling around rows 7
    to 16 and never reaching the last tool rows, the reset or `BACK`; at
    390 x 844 it reaches 14 of 26, at 320 x 664 13 of 26. With the pointer moved
    off the card first, the same walk reads `0 1 2 ... 24 25 0 1` at all three
    sizes. The cause is three correct things meeting: `MenuList.draw` asks the
    chosen row to be seen (`js/menu.js:368`), the card scrolls to show it, and
    a row sliding under a resting mouse raises pointer events that
    `followPointers` (`js/main.js:735`) reads as the pointer choosing that row.
    The machinery is shared, so the game's own settings screen does the same -
    measured as a control in the same run, `0 ... 14 8 9 ... 15 9` - and was not
    touched this run. What `1.0.0-alpha.1.69.0` changed is that the builder's
    card now scrolls at all: seventeen new rows took its content from about
    853 px to 1465 px in an 826 px box, where before it overflowed by less than
    one row and a keyboard walk never scrolled it. The tool keys themselves are
    sound - every key moves, no step puts two tools on one key, eight steps
    right and eight left return a row exactly, and the wheel reaches `BACK`.
  - **Goal**: Resolve to [menu-cursor-fights-the-pointer.prompt.md](.claude/prompts/menu-cursor-fights-the-pointer.prompt.md)
  - **Settled**: `js/menu.js` keeps the point the last pointer event a menu
    acted on came from, and a `mouseenter` whose point has not moved since is
    a row that slid under a resting hand rather than a hand that chose one, so
    the cursor is left where the keys put it. `mousemove` is listened for
    beside `mouseenter` for the other half of it: the one row a scroll parks
    under the pointer is already under it and is crossed onto nowhere, so
    without the move the pointer could never choose that row at all. The fix
    is in the machinery every settings screen is drawn from, so the game's own
    screen - the control measured in the same run, with the same sawtooth -
    got it as well. Four tests in `test/menu.test.js` hold it and five mutants
    were caught: every crossing reported again, the pointer never waking, only
    sideways movement counting, a press leaving the pointer resting, and an
    event with no point read as no movement. Read in Chromium with the mouse
    resting on a row of the card, the down arrow, the up arrow and `S` each
    walk all 26 of the builder's rows in order and wrap once, at 1400 x 900,
    390 x 844 and 320 x 664, and the game's own screen walks all 25 of its
    rows the same way; the mouse still chooses the row it crosses onto and the
    row it is pressed on, and one pixel of movement hands back the row it is
    sitting in.
  - From: UI/UX Override - the two panels the new rows outgrew
- [x] The canvas's control list has no height on a window 700 px tall or shorter
  - **Issue**: At 1280 px wide the builder's control list is drawn as an empty
    bar on a window 700 px tall or shorter: the box is 26 px at 700 px and
    20 px of bare padding at 674 px and below, against 1075 px of content in 57
    rows, so not one row can be read and no scroll reaches one. The list is
    open rather than collapsed, so what is on screen is a bar with nothing in
    it, and at 620 px it is drawn across the palette's own way out.
    `#build-help`'s `max-height: calc(100vh - var(--build-palette-bottom, 0px)
    - 34px)` (`index.html:1290`) subtracts a palette foot that is a fixed 640 px
    at any window height, so the result goes negative below 674 px and clamps
    to zero. Readable rows by height: 17 at 1000 px, 11 at 900, 5 at 800, 1 at
    720, none at 700 and below. The formula is not new - the clamp was there
    before this run - but the fifteen rows added this run took the list from 42
    rows to 57, so the rows now pushed out of reach are the ones naming which
    key chooses which tool. The palette itself is also cut off by the window
    below about 660 px, which is the same squeeze from the other side.
  - **Goal**: Resolve to [control-list-has-no-height-on-a-short-window.prompt.md](.claude/prompts/control-list-has-no-height-on-a-short-window.prompt.md)
  - **Settled**: `#build-help`'s `max-height` carries a floor -
    `max(120px, calc(100vh - var(--build-palette-bottom, 0px) - 34px))`, a
    heading and four rows - so a subtraction that goes to nothing on a short
    window clamps to the floor rather than to zero. The palette keeps that
    floor free from its own side: `#build-palette` carries a `max-height` of
    `calc(100vh - 20px - 120px - 34px)` and an `overflow-y: auto`, so the
    column scrolls on a short window rather than running its foot off the
    screen - the same squeeze seen from the other side, and why the
    `SAVE / LOAD` bar was partly off screen at 620 px before this. The two
    rules are written against each other and a test in `test/page.test.js`
    holds them to it, because a floor the palette has already taken is a floor
    in name only. Four mutants were caught between them: the list losing its
    floor, the palette no longer scrolling, the palette keeping back less than
    the floor, and the palette keeping back a gap of its own. Read in Chromium
    at ten window heights from 1000 px down to 560 px, the list shows at least
    one row at every one, scrolls to its last, starts below the palette's foot
    and leaves the way out and the `SAVE / LOAD` bar on screen and clear of
    it, with `H` collapsing it to its hint line and opening it again. Below
    794 px the column scrolls - 620 px of it against the 174 px it keeps back
    - measured scrolling at 720 px and not at 800 px.
  - From: UI/UX Override - the two panels the new rows outgrew
- [x] Two comments about the tool key pool count keys the pool does not hold
  - **Issue**: `TOOL_KEY_VALUES` in `js/builder-settings.js:169` is commented
    "`TOOL_KEY_POOL` is the whole of it - 25 keys for 14 tools"; the pool holds
    22 - twelve letters and ten digits, which the same file's own paragraph
    above it adds up correctly, and which `CHANGELOG.md` states as
    twenty-two. And the paragraph over `TOOL_KEY_POOL` in
    `js/build-tools.js:177` says "four of the table's keys have no letter of
    their own left in them and are named rather than derived", naming `B`, `J`,
    `1` and `2`; six are by that test. `SELECT` takes
    `Q` with no `Q` in its name - `S`, `L` and `C` are reserved, `E` went to
    Erase and `T` to Water - and `SNOW` takes `K` with `S`, `O` and `W`
    reserved and `N` gone to Sand, so both were named exactly as the four were.
  - **Goal**: correct the figure to 22 and the count to six, naming `Q` and `K`
    beside the four already named. Both comments are what the next reader
    measures the table against rather than counting it again, which is why they
    are written out; a figure that disagrees with the array beneath it is worse
    than no figure.
  - **Settled**: both figures corrected where they are written.
    `TOOL_KEY_VALUES` in `js/builder-settings.js` says the pool is 22 keys for
    14 tools, which is what the paragraph above it adds up and what the
    changelog had already stated; and the paragraph over `TOOL_KEY_POOL` in
    `js/build-tools.js` says six of the table's keys have no letter of their
    own left in them, naming `Q` for Select - whose `S`, `L` and `C` are
    reserved, with `E` gone to Erase and `T` to Water - and `K` for Snow -
    whose `S`, `O` and `W` are reserved and whose `N` went to Sand - beside
    the `B`, `J`, `1` and `2` that were there already. They can be held at all
    because every figure they state is one `test/tool-keys.test.js` counts out
    of the pool and the table rather than a number written twice, and six
    mutants were caught on them: the pool miscounted as 25 keys, the tools
    that carry one as twelve, the named keys as four, the pool's letters as
    eleven, the letters missing from it as thirteen, and the spare digits as
    seven.
  - From: UI/UX Override - the two panels the new rows outgrew
- [x] `strokeHolderFor` is the one reader left asking `state.tool` which tool
  is live
  - **Issue**: this run moved twenty-five readers from `state.tool` to
    `liveTool`, on the stated grounds that "a reader left on `state.tool` is a
    reader that goes on answering with the interrupted tool while Select is
    live". `strokeHolderFor(state, id = state?.tool)` in `js/build-panel.js:809`
    is still on the field, while `strokeValues(state, id = liveTool(state))`
    beside it - the call it makes on the next line - was moved. Nothing fails
    today: all three live callers pass an id read off `buildModeTool`, so only
    `test/cover.test.js:484` and `test/paint.test.js:482` reach the default. It
    is a trap rather than a defect: the next caller that omits the id gets the
    holder of the tool a hold interrupted, with two sibling defaults in one
    file disagreeing about which field answers.
  - **Goal**: default it to `liveTool(state)`, as `strokeValues` does, and say
    in the docstring that the default is the live tool rather than the field.
    Both tests that reach the default pass either way - the canvas they run on
    holds no hold - so the suite is the verification.
  - **Settled**: `strokeHolderFor(state, id = liveTool(state))` in
    `js/build-panel.js`, which is the default `strokeValues` on the next line
    already took, and its docstring says so: with no tool named it is the tool
    that is live this instant rather than `state.tool`, which is the tool a
    Select hold interrupted while the hold is down. Nothing changed for the
    three live callers, which hand an id in; what went is the trap of two
    defaults in one file disagreeing about which field answers. The suite was
    the verification, as the goal said it would be - the two tests that reach
    the default, in `test/cover.test.js` and `test/paint.test.js`, run on a
    canvas holding no hold and pass either way - and a mutant putting the
    field back was caught.
  - From: UI/UX Override - the two panels the new rows outgrew
- [x] The interrupted tool's own tile does nothing while the hold is down
  - **Issue**: `chooseBuildTool` refuses a tool already live with
    `if (state.tool === id || toolSuspended(state)) return false;`
    (`js/build-mode.js:2416`), and the hold leaves `state.tool` on the tool it
    interrupted. So with Mountain live and the hold key down - Select lit, the
    dock headed `SELECTION MODE` - a click on the Mountain tile is refused and
    nothing happens: no tool change, no release, and `onPaletteClick` has
    nothing else to do with a `false`. Every other tile works, because its id
    differs from `state.tool` and `chooseBuildTool` then clears the hold. The
    pilot does get Mountain back on the release, so nothing is lost; what is
    wrong is an unlit tile that answers a press with nothing, which reads as a
    dead button.
  - **Goal**: decide what a press on the interrupted tool's tile means under a
    hold and make it do that - letting the hold go is the reading that matches
    the comment already on `state.selectHold = null` in `chooseBuildTool`, that
    "a tool chosen outright is the last word on which one is live". Guard it so
    a press on the tile that is actually live, with no hold, still changes
    nothing. A test holds the key with Mountain live, presses Mountain's tile,
    and reads Mountain live with nothing held.
  - **Settled**: `chooseBuildTool` in `js/build-mode.js` reads a press on the
    interrupted tool's own tile as the hold let go of, which is what the
    comment on `state.selectHold = null` beside it already said - a tool
    chosen outright is the last word on which one is live. It means that and
    nothing else: the draft the hold was keeping is still in hand, nothing is
    asked about leaving a tool that is not being left, and the guard is
    written so a press on the tile that really is live, with nothing held,
    still changes nothing. The test the goal asked for holds the key with
    Mountain live, presses Mountain's tile and reads Mountain live with
    nothing held, and three mutants were caught: the tile refused again, the
    guard on the tile that really is live going, and the hold left standing
    after the tile is pressed.
  - From: UI/UX Override - the two panels the new rows outgrew
- [x] The builder's control list is 66 px wide on a 320 px window
  - **Issue**: Below 640 px of width the list moves to the strip right of the
    palette, pinned between `left: 244px` and `right: 10px`. On a 320 px
    window that is 66 px, 36 px of it inside its own padding, against a widest
    row needing 446 px. Measured in Chromium on a canvas opened from
    `LAKESIDE`: at 320 x 664 and 320 x 560, 55 of 57 rows are wider than the
    room they are drawn in and all 57 wrap, into 350 lines and 6,370 px of
    content behind 296 px of window; `CONTROL REFERENCE` needs 166 px of its
    36 px and is drawn as `CONTRO` over `REFERE`, and `Shift+Right` is cut off
    at `Shift+R`. At 390 x 844 the rows read but the heading is still cut and
    the content is 3,166 px. At 1280 x 900 nothing is cut and no row wraps.
    This is not what `1.0.0-alpha.1.69.1` changed - that version's floor and
    the palette's `max-height` are both outside every media query and both
    verified from 1000 px of height down to 560 px - but it is the same fault
    on the other axis: a list that is open and cannot be read.
  - **Goal**: Resolve to [control-list-is-66px-wide-on-a-phone.prompt.md](.claude/prompts/control-list-is-66px-wide-on-a-phone.prompt.md)
  - **Settled**: the prompt's recommended answer - the list is given the
    window's own margins on a narrow screen and lies over the palette for as
    long as it is up. `left: 244px` is `left: 10px; right: 10px` with a
    `z-index` of 130 over the column's 120, and a background of
    `rgba(0, 0, 0, 0.88)` rather than the half black it is over the world,
    because what is behind it here is the palette's art and at 0.5 the marks
    and the chevrons read through the words. The column begins at `top: 68px`
    instead of 20 - 20 of top, the 38 the collapsed hint line comes to and 10
    of daylight - so the band the list rests as covers no tile, and it keeps
    back below itself the same 154 px the desktop rule keeps back, counted
    from the lower top, which bounds the column 48 px tighter than before. The
    code review measured what that bound holds: a window short enough to clamp
    the column ends it where it did, 406 px at 320 x 560, out of a column
    48 px shorter, and a window tall enough to hold the column inside the
    bound ends it 48 px lower with its top - 68..476 against 20..428 at
    320 x 664, the dock following the foot down to 486..654 against 438..654
    and its fields holding 105 px against 153 px. Both are queued. Covering
    the column
    is the whole of what the width costs and there is nowhere else on a phone
    for a readable list to be: a tap anywhere on an open list puts it away, as
    `H` does, and a machine with no keyboard opens the canvas with it already
    collapsed. Three tests in `test/page.test.js` hold it - the narrow block's
    shape, the list over the column with a tap away from it, and the room a
    320 px window leaves against the 166 px the heading alone wants - and
    eight mutants were caught: the list pinned back into the 66 px strip, left
    at the column's own depth, left at half black; the column back up behind
    the band and keeping back nothing for it; the list run down to the dock's
    top edge; the keyboardless start going; and the tap that puts it away
    going. Read in Chromium at 320 x 664, 320 x 560, 390 x 844 and 1280 x 900:
    0 of 57 rows are drawn wider than the room they are in against 55 of 57
    before, the heading reads whole at every size, and the content at 320 px
    is 1,458 px in 81 lines against 6,370 px in 350. The dock is never behind
    the list, the tick and the `SAVE / LOAD` bar are clear of the collapsed
    band, and `H` and a tap each close it and open it again.
  - From: UI/UX Override - the screens and sizes the last check left open
- [x] The five items this run archived carry no `- **Settled**:` paragraph
  - **Issue**: every item `## Complete` gained this run - the settings cursor,
    the control list with no height, the two key-pool comments,
    `strokeHolderFor` and the interrupted tool's tile - holds `**Issue**`,
    `**Goal**` and `- From:` and nothing else, where the five above them in the
    same section carry a nested `- **Settled**:` paragraph before their
    `- From:` line, 5 of 5, as does the last item in `TODO-archive.md`. So the
    section now reads half with an account of the work and half without, and
    the half without is the newer half - a reader who goes to `## Complete` to
    find out what was done about the cursor the pointer pulled back is told
    only what was wrong with it. This is the third time: the 11-26-26 review
    queued it as *the two items archived with no account of their own*,
    11-27-26 settled it, and `TODO-archive.md:7775` is the 12-01-26 recurrence,
    which had to be settled from a backup that had already been overwritten.
    Five at once is the longest run of it so far, and the material to write
    them from is all still here - the `1.0.0-alpha.1.69.1` entry in
    `CHANGELOG.md`, `.claude/verify-69-1.log` and `.claude/mutate-69-1.log` -
    which it will not be in a few runs' time.
  - **Goal**: add a nested `- **Settled**:` paragraph to each of the five,
    before its `- From:` line, saying what the work came to and what held it:
    the pointer record in `js/menu.js` that tells a crossing from a row sliding
    under a resting hand; the `max(120px, ...)` floor on `#build-help` with the
    `max-height` and `overflow-y` on `#build-palette` that keep that floor
    free; `chooseBuildTool` reading a press on the interrupted tool's tile as
    the hold let go of; `strokeHolderFor` defaulting to `liveTool` rather than
    the field; and the two counts corrected to 22 keys and six named keys.
    Leave every `**Issue**` and `**Goal**` exactly as written and every box
    checked - the items are done and it is only their record that is missing,
    so none of them is reopened, restated or renamed. `TODO.md` is the only
    file involved, so no version update applies.
  - **Settled**: each of the five carries a `- **Settled**:` paragraph before
    its `- From:` line, written from the `1.0.0-alpha.1.69.1` entry in
    `CHANGELOG.md`, `.claude/verify-69-1.log` and `.claude/mutate-69-1.log`
    while they were still here to be written from: the pointer record in
    `js/menu.js` and the `mousemove` beside the `mouseenter`; the
    `max(120px, ...)` floor on `#build-help` with the `max-height` and
    `overflow-y` on `#build-palette` that keep it free; the two counts put
    right at 22 keys and six named keys, with `Q` and `K` named beside the
    four; `strokeHolderFor` defaulting to `liveTool`; and `chooseBuildTool`
    reading a press on the interrupted tool's tile as the hold let go of. Each
    names the mutants that caught it, and the five add up to the thirteen the
    changelog reports. Every `**Issue**` and `**Goal**` is as it was written
    and every box is still checked - the items were done and it was only their
    record that was missing - so `## Complete` reads 10 of 10 with an account
    of the work rather than 5 of 10. No version update applies: `TODO.md` is
    the only file this item touched.
  - From: UI/UX Override - the screens and sizes the last check left open
- [x] The tick is below the palette's fold at 320 x 560
  - **Issue**: To keep the collapsed hint band off the tiles,
    `1.0.0-alpha.1.69.2` moved the narrow palette down to `top: 68px` and
    counted its `max-height` from that lower top, so its foot lands where it
    did. The column is therefore 48 px shorter, and 320 x 560 is short enough
    for it to scroll. Read in Chromium on a canvas opened from `LAKESIDE`,
    the list collapsed, the same page before and after the change: at
    320 x 664 and 390 x 844 the column is 408 px either way and holds every
    tile whole, but at 320 x 560 it goes from 386 px to 338 px behind 404 px
    of content, and the plane, the tick and the `SAVE / LOAD` bar all drop
    below the fold where before only the bar was. Nothing is unreachable -
    the column scrolls, and all seventeen tiles pass an actionability trial
    with the pointer landing on each - but the way out of a canvas now needs
    a scroll on the shortest window the page is drawn for, and the tick is
    the control the narrow and the base rules are both written around: "so
    the way out and the `SAVE / LOAD` bar under it stay reachable however
    short the window is". The three tests the change added pin its CSS
    values; none of them pin how much of the column a short window leaves, so
    the arithmetic changed under nobody's eye.
  - **Goal**: Resolve to [the-way-out-is-below-the-fold-at-320x560.prompt.md](.claude/prompts/the-way-out-is-below-the-fold-at-320x560.prompt.md)
  - **Settled**: the row came back out of the grid rather than out of the
    column's top, so the band keeps the clearance it was given and the tick
    comes back above the fold. The narrow palette is four tiles across with an
    8 px gap rather than three with 10 px, so the thirteen tools and the tick
    are four rows rather than five and the column is 332 px of content rather
    than 404. At 320 x 560 it stands at 336 px inside a 338 px bound and does
    not scroll at all: every tile is whole for the first time, the
    `SAVE / LOAD` bar included, where before the change only the bar was below
    the fold and after it the plane and the tick were as well. The prompt's
    own recommendation, a column started at `top: 34px` so the hint band lies
    over the white chevron band instead, was measured and refused - it leaves
    12 px of the chevrons that fold the palette away and 8 px of the gear that
    opens the builder's settings, at every narrow size and in both of the
    list's states, so it buys the row by taking the fold and the settings off
    a phone altogether. The width pays for it instead: the column is 264 px
    rather than 208, so a 320 px window keeps a 36 px strip of canvas beside
    it rather than 92 px, and the chevrons this keeps reachable fold the whole
    column away for a pilot who wants the canvas back.
  - From: UI/UX Override - the row the collapsed band took off the column
- [x] The dock is 48 px shorter at 320 x 664
  - **Issue**: the other half of the same arithmetic, at the size the item
    above leaves alone. `1.0.0-alpha.1.69.2` moved the narrow palette to
    `top: 68px` and cut its `max-height` by the same 48 px on the premise
    that the column's foot would then land where it did. A clamped column
    does end at `100vh - 154px` wherever its top is, so that premise holds at
    320 x 560 - but a column standing inside its bound ends 48 px lower with
    its top, and `--build-palette-bottom` is the column's measured
    `getBoundingClientRect().bottom` (`js/main.js:6190`), which
    `#build-dock { top: max(60vh, calc(var(--build-palette-bottom, 0px) + 10px)) }`
    follows down. Read in Chromium on a canvas opened from `LAKESIDE`, the
    same page with the two properties as they stand and put back -
    `.claude/code-review-dock-room.log`: at 320 x 664 the column runs 68..476
    against 20..428 and the dock 486..654 against 438..654, so the panel is
    168 px rather than 216 and its scrolling fields 105 px rather than 153,
    which is 31 % of the field area gone from the one panel every tool's
    settings are read in. At 390 x 844 the dock's own 60vh already sits below
    the foot and nothing moves; at 320 x 560 the column is clamped and the
    dock is unmoved there too, which is why the item above sees only the
    column. Nothing is unreachable - the fields scroll - so what is at stake
    is the room, not the reach.
  - **Goal**: settle it with the item above, in the same run and across the
    same three rules: what the collapsed band is allowed to cover decides the
    column's top, and the column's top is what the dock follows, so a choice
    made for 560 px of height has to be read at 664 as well. The prompt that
    item names now carries the dock's readings at all three sizes and the
    before and after of each. Whatever is chosen, pin the consequence rather
    than the CSS values: no test in `test/page.test.js` reads what the narrow
    rules leave the dock, which is how 48 px of it went without being
    noticed.
  - **Settled**: the same change, read at the size this item is about. The
    column's foot comes up from 476 to 404 because its content is a row
    shorter, so the dock under it runs 414..654 rather than 486..654: 240 px
    rather than 168, and 177 px of scrolling fields rather than 105 - more
    than the 216 px and the 153 px it held before the band was given a row at
    all. At 320 x 560 the dock is 136 px against 134, and at 390 x 844 its own
    `60vh` is already below the foot, so nothing moves there. Nothing was
    taken off the reservation at the column's foot: the 154 px is kept as it
    was, and the comment now says what it actually reserves on a narrow
    screen, which is the dock's room rather than a control list that lies over
    this column rather than below it. The consequence is pinned rather than
    the CSS values - a test derives the column's own height from the tiles,
    the gap, the two bands, the padding and the border, asks whether it fits
    the bound a 560 px window puts on it, and reads what is left under it for
    the dock against what the dock held at each of the three sizes before.
  - From: UI/UX Override - the row the collapsed band took off the column
