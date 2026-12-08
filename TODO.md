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

### UI/UX Override - the two panels the new rows outgrew

#### Found Issues

- [ ] The settings cursor cannot be walked past the fold while the mouse rests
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
  - From: UI/UX Override - the two panels the new rows outgrew
- [ ] The canvas's control list has no height on a window 700 px tall or shorter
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
  - From: UI/UX Override - the two panels the new rows outgrew
- [ ] Two comments about the tool key pool count keys the pool does not hold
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
  - From: UI/UX Override - the two panels the new rows outgrew
- [ ] `strokeHolderFor` is the one reader left asking `state.tool` which tool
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
  - From: UI/UX Override - the two panels the new rows outgrew
- [ ] The interrupted tool's own tile does nothing while the hold is down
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
  - From: UI/UX Override - the two panels the new rows outgrew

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

> 481 earlier items in `TODO-archive.md`, newest last.

- [x] The reason a pick carries no `DUPLICATE` is one the code contradicts
  - **Issue**: `js/build-panel.js:878`, the comment over a pick's two dock
    answers, says `DUPLICATE` and `ERASE` are the selection's because "a
    duplicate taken here would copy the placement as committed rather than as
    the panel has it, which is a copy of something the pilot is no longer
    looking at". It would not. `duplicateSelected` in `js/build-mode.js` reads
    its placements through `selectedPlacements`, which reads
    `pickablePlacements` - the draft stood in for the placement it replaces -
    and whose own docstring at `js/build-mode.js:888` says exactly why: "a
    selection of one read off the committed list would be the placement before
    the panel moved it - which is what a copy taken of it would then be a copy
    of". So a pick's indices are `[picked]`, `selectedPlacements` hands back the
    draft, and a duplicate taken on a pick copies it as the panel has it.
    Reproduced against the modules: a peak picked, its footprint revised to
    `x: 900` without being accepted, then `duplicateSelected` - the copy is at
    `x: 900`, not the `x: 100` it was committed at. The two comments are one
    module and the other, each giving the opposite account of the same call.
  - **Goal**: the real reason the two answers are the selection's, or the
    answers offered on a pick as well. Both are defensible - `Alt` with a
    handle already duplicates a pick, through the same call, so the panel
    refusing what the key allows is the inconsistency - and whichever is
    chosen, the comment has to stop giving a reason `selectedPlacements`
    refutes. If the answers do move onto a pick, `test/build-panel.test.js:327`
    pins a pick's answers at `[DOCK_ACCEPT, DOCK_CANCEL]`, so that assertion is
    what has to be rewritten to the new state.
  - **Settled**: the answers stay the selection's, so
    `test/build-panel.test.js:327` is unchanged, and the comment gives the
    real reason instead. A pick's answers are its edit's: `DUPLICATE` and
    `ERASE` write the world at once, with `UNDO` on the bar as the way back,
    so a duplicate taken on a pick commits a copy that the `CANCEL` beside it
    does not take back - two answers that each look like the way out of the
    last thing done. The stale-copy reading is named as the one it is not,
    with `Alt` on a handle noted as the gesture that does take such a copy
    deliberately. `test/multi-select.test.js` now carries that cancel: the
    copy outlives it, the picked placement goes back as committed, and `UNDO`
    takes the copy back.
  - From: UI/UX Override - A world's own conditions
- [x] A row drawn held shows the pilot's own value rather than the value
  holding it
  - **Issue**: the dim-when-held change verifies correctly, and made this
    readable. Flying a Blank Canvas world naming hour 6.5, `stormy`, fog 1.5,
    sea level 40 and a start point at `[180, -240]`, heading 95, 2600 ft, read
    in Chromium at 1400 x 900: `FOG DENSITY` reads `NORMAL` while fog 1.5 is in
    force (`sky.density` 0.000525), `WEATHER` reads `CLEAR` while `stormy` is
    (5200 rain drops, lightning on), `START ALTITUDE` reads `1390 FT` while the
    flight opened at 2732 ft, and `START HEADING` reads `000 DEG` while it
    opened on 95. All four are the pilot's own stored settings, drawn under a
    note saying somebody else set them - `set by the world being flown` on the
    first two, `set by this environment` on the last two. `syncSettingsEntries`
    in `js/settings.js` writes `entry.value = state.values[entry.id]` for an
    `OPTION_ENTRY` whether or not it is locked, while the `TOGGLE_ENTRY` branch
    eight lines below it does the opposite under a comment giving the reason:
    "a box that says one thing while the world does another is a box nobody can
    read". The world's `1.5` and `stormy` are the `HEAVY` and `STORMY` the rows
    already offer, so there is a label for each.
  - **Goal**: Resolve to [held-row-shows-the-pilots-value.prompt.md](.claude/prompts/held-row-shows-the-pilots-value.prompt.md)
  - **Settled**: a held row reads what holds it. `holdStartFields` takes the
    start point in place of a boolean and `holdWorldFields` takes the world's
    conditions in place of a list of ids, so each holder carries what it is
    holding each row at; `syncSettingsEntries` draws a locked `OPTION_ENTRY`
    from that, the way the `TOGGLE_ENTRY` branch already did, and leaves
    `state.values` alone - `applyWorldConditions` reads it as its fallback, so
    it is still what the pilot gets back on leaving the world. The filtering
    that drops a condition with no row moved into `holdWorldFields`, so
    `heldConditionRows` in `js/main.js` has gone. A row held at a figure it has
    no label for says the figure, since a held row drawn blank is worse than
    the wrong label. Held by 14 mutants, all caught, and settled in Chromium on
    the check's own world: `HEAVY`, `STORMY`, `095 DEG`, `2600 FT`.
  - From: UI/UX Override - A held settings row's value
- [x] `world-conditions-outlive-build`: a world's own conditions follow the
  pilot to the next preset, which never had them
  - **Issue**: `setEditorWorld` in `js/element-editor.js` clears `built`,
    `start` and `plane` when a different preset is chosen, and leaves
    `state.conditions` exactly where it is, while `releaseBuiltWorld` eight
    lines above it clears all four. So the conditions kept with a build survive
    the build being thrown away and are then read as the *new* preset's own:
    `flownConditions` only asks whether `state.chosen` matches, and `chosen` has
    just been set to the new world. Reproduced in Node with nothing mocked -
    keep a build on `highlands` naming `{ weather: 'stormy', fog: 1.5 }`, call
    `setEditorWorld(state, 'dune-sea')`, and `flownConditions(state, 'dune-sea')`
    still answers `{"weather":"stormy","fog":1.5}` - and in Chromium, where
    choosing a plain preset left 5200 rain drops and a sky density of 0.000525
    in force with `FOG DENSITY` and `WEATHER` still held. `builtWorld` then
    reports the new preset as a built world, because a condition alone makes one
    (`test/world-conditions.test.js` pins that), so its row reads "flying the
    world built on it" with nothing built on it. This run's fix did not cause it
    - `js/element-editor.js` is untouched - but made it visible: the two rows now
    say `HEAVY` and `STORMY` where they used to echo the pilot's own figures and
    hid it.
  - **Goal**: decide whether a world's conditions belong to the build or to the
    pilot, and make the two places agree either way. Clearing `state.conditions`
    in `setEditorWorld` beside the other three is the reading `releaseBuiltWorld`
    already takes and is the smaller change; keeping them deliberately would mean
    saying so where `flownConditions` decides, and giving the pilot a way back.
    Either way the test is the pair that disagree today: a build kept with
    conditions, a different preset chosen, and one assertion about what
    `flownConditions` and `builtWorld` answer for it.
  - **Settled**: the conditions belong to the build, which is the reading
    `releaseBuiltWorld` already took and the one `keepBuiltWorld` writes them
    under. `setEditorWorld` now clears `state.conditions` beside the
    placements, the start point and the plane when a different preset is
    chosen, so all four of the things a build keeps go together; turning the
    strip on or off still keeps all four, the strip being laid after what was
    built. `test/world-conditions.test.js` holds the pair that disagreed - a
    build kept on `highlands` with a storm, a start point and a plane, a
    different preset chosen, and `flownConditions` answering `{}` with
    `builtWorld` answering null - and a second test holds the strip toggle,
    which a surviving mutant showed nothing was asking. Settled in Chromium on
    the review's own world: choosing `HIGHLANDS` leaves 0 rain drops,
    lightning false and a sky density of 0.00035, where the review read 5,200,
    true and 0.000525, with both `WORLD` rows let go and reading the pilot's
    own figures again.
  - From: Found Issue Override - A world's conditions outlive its build
- [x] `held-altitude-measures-from-the-ground`: the held `START ALTITUDE` row
  reads a height from the ground on a row that means height from the sea
  - **Issue**: `holdStartFields` in `js/settings.js` holds `altitudeFeet` at
    `Math.round(point.heightFeet)`, and a start point's `heightFeet` is measured
    from the ground under it - `js/start-point.js` says so in its own header,
    and `startAtPoint` opens the flight at `ground + feetToAltitude(heightFeet)`.
    The row it is drawn on declares the other thing: `START ALTITUDE` in
    `js/config.js` carries the note *the height above sea level the flight opens
    at*. So the figure and the row disagree by the height of the ground at the
    point. On the UI/UX check's own world that is 132 feet - the row reads
    `2600 FT` and the flight opens at 2732 - and on a highland world it is
    thousands: a point 1,000 feet above ground where the terrain stands 3,000
    draws `START ALTITUDE 1000 FT` for a flight that opens at 4,000. The pilot
    cannot read the opening altitude off the panel, which is the row's stated
    job. Display only: `entry.value` for a held row reaches nothing but
    `entry.valueLabel`, `startSettings` still reads `state.values`, and no
    figure the flight uses comes from here.
  - **Goal**: decide which of the two the held row should say, and make the row
    and the figure agree. Saying the above-sea altitude is the reading the row's
    own note already promises, and means the holder is handed the resolved
    altitude - `js/settings.js` is a pure module with no terrain to ask, so the
    ground lookup stays in `js/main.js` where `startAtPoint` already does it.
    Keeping the height above ground deliberately is the other answer, and the
    cheaper one - it is the figure the builder's own `SELECT STARTING POINT` row
    shows for the same point, so the two surfaces already agree - but then the
    row has to stop promising sea level while it is held, by a note of its own
    in place of `set by this environment`. Either way the test is the pair that
    disagree: a start point over ground that is not at sea level, and one
    assertion tying what `START ALTITUDE` reads to what the flight opens at.
    This run's change did not introduce the mismatch so much as put a figure
    where there was none - the row read the pilot's stale `1390 FT` before - and
    `CHANGELOG.md` for 1.0.0-alpha.1.68.2 argues the ground-relative reading is
    right, so this is a decision to confirm rather than a defect to assume.
  - **Settled**: the row says the above-sea altitude the flight opens at, which
    is the reading its own note already promised and the row's stated job; the
    1.0.0-alpha.1.68.2 argument is not followed, because it describes the
    builder's `HEIGHT FEET` row rather than this one. The new
    `startAltitudeFeet` in `js/start-point.js` is the single reading -
    `altitudeToFeet(ground + feetToAltitude(point.heightFeet))`, the expression
    `startAtPoint` opens the flight with, in the row's unit - and
    `holdStartFields` takes it as a second argument beside the point, holding
    nothing without it rather than falling back to `heightFeet`. `js/main.js`
    gained `worldStartAltitudeFeet`, which hands the terrain lookup over the
    way `buildStart` hands it to `startAtPoint`, the settings module being pure.
    The builder's `SELECT STARTING POINT` row is unchanged and still reads the
    height above the ground. `test/world-conditions.test.js` ties the two
    readings together with an exact equality between `startAltitudeFeet` and
    `altitudeToFeet(startAtPoint(...).altitude)`, and reads the held row as
    drawn. Settled in Chromium: the panel draws `START ALTITUDE ‹ 2731 FT ›`
    against a flight that opened at 2,731 feet, where it read `2600 FT` before.
  - From: Found Issue Override - A world's conditions outlive its build
- [x] The builder and the settings draw two figures for one start point, with
  no word on either saying which height each one is
  - **Issue**: Insert Plane's `SELECT STARTING POINT` writes `HEIGHT FEET`,
    the height above the ground under the point. The settings' `START
    ALTITUDE`, held by that same point, says the height above sea level the
    flight opens at. Both are right and they are never the same figure: read
    in one sitting in Chromium on a Highlands build, the dock said `10000` and
    the panel said `11759 FT` for the one point, the 1,759 ft between them
    being the ground. Nothing a pilot can see says why. The dock section's
    status line is the obvious place and it is empty once a point is placed -
    `start.status = { text: point ? '' : START_HINT }` in `planeContent`,
    `js/build-panel.js` - and `START ALTITUDE`'s own note, which does say
    "the height above sea level the flight opens at", is replaced by "set by
    this environment" for exactly as long as the point is holding it. So at
    the moment the two surfaces disagree, neither is explaining itself.
    `docs/terrain.html` and `docs/controls/settings.html` both draw the
    distinction; the app does not.
  - **Goal**: give the section a word where it already has somewhere to put
    one. In `planeContent`, write a note into the status line when a point is
    placed rather than an empty string - a `START_HEIGHT_NOTE` beside
    `START_HINT` saying the height is measured from the ground under the
    point - and hold it with the test that already reads `START_HINT` for a
    section with no point. Leave the held row's note alone: "set by this
    environment" is what says the row is not the pilot's, and the two notes
    then say different things on purpose.
  - **Settled**: as the goal asked. `START_HEIGHT_NOTE` stands beside
    `START_HINT` in `js/build-panel.js`, and `planeContent` writes it into the
    start section's status line once a point is placed instead of the empty
    string - so the line now says how to place one, and then what the figure it
    wrote out means. The held row's note is untouched, and a test asserts the
    two are different words on purpose. Read in Chromium on a Highlands canvas:
    the line is drawn under `HEIGHT FEET 10000`, over two lines of 274 px of
    dock, and the settings' `START ALTITUDE` for the same point reads `10021 FT`
    under `set by this environment` - the 21 ft between them being the ground
    there, which the line is now what explains.
  - From: UI/UX Override - the panel around the held altitude row
- [x] The RUNWAY box turned over loses the world's own rows a build was kept
  with, so the ground moves under what is built on it
  - **Issue**: a build is kept with five things, and the strip turning over
    keeps four. `setEditorWorld` in `js/element-editor.js` refills
    `state.elements` from the preset on every call that is not its early
    return, so a world kept with its own rows stepped goes back to the
    preset's rows when the `RUNWAY` box is pressed, while its placements, its
    start point, its plane and its conditions all stay. Measured in Chromium:
    a Highlands canvas whose mountain row was stepped from `[180, 500]` to
    `[500, 900]` and built on read peaks of 758 and 730 units; one press of
    the box and the same two points read 412 and 399, with the built mountain
    still standing on them. Pre-existing - found while checking the half of
    `world-conditions-outlive-build` that must not change, which is otherwise
    sound: the storm, the start point, the plane and the placements survived
    the box turned one way and back, twice over.
  - **Goal**: Resolve to [strip-turned-over-loses-world-rows.prompt.md](.claude/prompts/strip-turned-over-loses-world-rows.prompt.md)
  - **Settled**: the prompt's recommended answer - the rows are kept across a
    strip turned over and only the strip's own row is swapped. `withStripRows`
    in `js/element-editor.js` is the shape both callers now take: every row that
    is not the strip's as it stands, then the strip's rows afresh off the
    environment, which is where the pipeline cuts them. `setEditorWorld` takes
    it when the world is unchanged and the strip is not, and fills from the
    preset only when the world itself changed, so the fifth thing a build is
    kept with survives the box as the other four already did - and a pilot's own
    row edits in the settings panel survive it too, which they did not before.
    Read in Chromium on the same Highlands build the issue was measured on: the
    stepped `[500, 900]` row is still `[500, 900]` after the box, the peaks the
    built mountain stands on read 758 and 730 against the 412 and 399 they went
    to before, and the only ground that moves is the four sample points the
    strip's own grading reached, by at most 6 units.
  - From: UI/UX Override - the panel around the held altitude row
- [x] **Dock Label Column 2**: the two 19 character labels still read as two
  lines under a mouse, where the fix for a finger does not reach
  - **Issue**: the label column was given the whole row under
    `@media (pointer: coarse)`, which settles every label a finger meets. A
    mouse is not in that block, so `.dock-row` keeps `1fr 24px 84px 24px` and
    the label keeps the 130 px the row's three fixed columns and its three
    gaps leave it. `BUILDING HEIGHT MIN` and `BUILDING HEIGHT MAX` want 144.4
    px at 7.602 a character, so both read as two lines there. Measured in
    Chromium at 1280 x 800 on `LAKESIDE` with every `WORLD:` section open:
    the 76 other labels Select writes are one line, nothing is cut, and the
    row grows from 18 px to 24 to hold the second line rather than clipping
    it. This is the older half of the defect the coarse fix was queued for,
    and the only half left.
  - **Goal**: decide whether a mouse should pay for it, and record the
    decision either way rather than leaving the column undescribed. The row
    is 18 px under a mouse against 32 under a finger, so giving the label its
    own line there costs proportionally more and buys less: a 24 px row that
    reads correctly is not the same defect as a label that cannot be read.
    The three other ways are the same ones the coarse column had - restore
    the label's 16 px by narrowing something else, drop the label's
    letter-spacing to 0 and take 19 characters to 125.4 px, or keep the wrap
    and say so in the comment over the rule. The assertion in
    `every label the dock can write fits the column a finger is given` records
    the shortfall today and fails when it is settled, which is the prompt to
    close this item; whatever is chosen, that line is what has to be rewritten
    to the new state.
  - **Settled**: the mouse does not pay for it, and the column is described
    rather than widened. A comment over the base `.dock-row` rule in
    `index.html` records the 130 px column, the two 19 character labels that
    wrap in it at 144.44 px, the 18 px row that grows to 24 for the second
    line, and the two ways refused: 16 px taken off the marks or the reading
    narrows a target or clips a figure to settle two labels out of 69, and
    letter-spacing at 0 fits with 4.6 px to spare where the coarse column has
    130, so one character more added later would wrap again unnoticed. The
    assertion that recorded the shortfall now names the pair, holds the wrap,
    and holds that nothing in those rules cuts a label - no `nowrap`, no fixed
    height, no overflow, no `text-overflow` - which is the only way the wrap
    stops being readable. Measured again in Chromium at 1280 x 800 on
    `LAKESIDE`: 78 label rows, two over two lines, 76 one line, none cut.
  - From: Interactive Build Mode `->` Closing the Builder's Gaps
- [x] `ctrl-holds-select`: Holding `Ctrl` on a canvas reaches Select without leaving the live tool
  - **Issue**: Select is only reached by pressing its tile in the palette, so
    picking a placement in the middle of a stroke or a run of road costs two
    presses to leave the tool and two to come back. `SELECT_TOOL` is named in
    `js/build-tools.js` and the live tool is `state.tool` in
    `js/build-mode.js`, written by a palette press in `js/main.js` and by
    nothing else: no held modifier on a canvas reads as a tool of its own.
  - **Goal**: `Ctrl` held on a canvas makes Select live for as long as it is
    down, and puts the tool that was live back when it is released, so a pick
    costs one press. The hold is a field beside `state.tool` rather than a
    write over it, so the tool it interrupted is not lost, and `canvasCursor`
    in `js/main.js` and the dock both follow whichever is live. The builder's
    undo and redo are `Ctrl+Z` and `Ctrl+Y` in `js/build-history.js`, and
    `Ctrl+C` and `Ctrl+V` are queued for Duplicate, copy and paste, so the hold
    stands only while no other key goes down with it. A switch for it and the
    key it is held on go in `js/builder-settings.js` under a heading of their
    own, and it gains a row in `js/controls-help.js`, mirrored in
    `CHEATSHEET.md`, `docs/cheatsheet.html` and `docs/controls/index.html`.
  - **Done when**: A test holds the key, reads Select live, releases it and
    reads the first tool back; a second holds the key with `Z` and reads an
    undo rather than a tool change; and the control list test holds the new row
    across the four files.
  - **Settled**: `state.selectHold` stands beside `state.tool` rather than
    over it, and `liveTool` in `js/build-mode.js` is where the two are read as
    one answer - the twenty-five readers that asked `state.tool` which tool is
    live now ask it, so the dock, the cursor, the lit tile and Select's own
    picking all follow the hold. `holdSelect`, `selectHeld` and `releaseSelect`
    are the held pan's own shape; the hold is refused off a canvas, with Select
    live, under a question, under another hold and in the middle of a gesture.
    In `js/main.js` it is read ahead of the `alt` swallow, because that branch
    returns and a hold moved onto `ALT` would otherwise do nothing, and every
    other key going down ends it - which is what keeps `Ctrl+Z` an undo. The
    release is read on the key coming up, on a question opening and on the
    window losing the keys. `HOLD FOR SELECT` and `HOLD KEY` are its rows under
    `TOOL KEYS` in `js/builder-settings.js`, and `select-hold` its row in
    `js/controls-help.js`, mirrored in the three documents.
  - From: Interactive Build Mode `->` Editor Workflow
- [x] `tool-hot-keys`: A key of its own for each tool on the palette
  - **Issue**: Every tool is chosen by pointing at its tile. `BUILD_TOOLS` in
    `js/build-tools.js` lists them in palette order and `js/build-palette.js`
    draws the marks, but nothing on a canvas answers a key with a tool:
    `BUILD_HELP_ROWS` in `js/controls-help.js` carries keys for moving,
    reframing, framing, undo, the builder settings, the help list and the
    photo, and not one for choosing a tool.
  - **Goal**: Each built tool carries a key, read on a canvas where no edit is
    in hand, and its tile shows that key beside the name it already carries on
    `title` and `aria-label`. The key is declared with the tool in
    `js/build-tools.js`, so a tool added later brings its own, and the set is
    held clear of what a canvas already answers to through
    `js/key-bindings.js` and `js/reserved-keys.js`. A switch and the key for
    each tool go in `js/builder-settings.js`, and each tool gains a row in
    `js/controls-help.js`, mirrored in `CHEATSHEET.md`, `docs/cheatsheet.html`
    and `docs/controls/index.html`.
  - **Done when**: A test presses each built tool's key and reads that tool
    live, a second reads no key colliding with the canvas keys already bound,
    and the control list test holds the new rows across the four files.
  - **Settled**: each tool declares its own `key` in `js/build-tools.js` and
    the tile shows it beside the name on `title` and `aria-label`, read from
    the settings so a key moved is a tile that says so. `TOOL_KEY_POOL` is the
    twenty-two keys the palette may use - twelve letters and ten digits - held
    clear of `BUILD_HELP_ROWS` and `reservedKeys()` by a test, since both of
    those modules read this one and importing either would be a cycle. `Z`, `Y`
    and `V` are out for the pilot rather than the code: bare they are free, but
    a hand that misses `Ctrl` meaning to undo should not get a tool for it, and
    that shortage is why the lasso takes `B`, Insert City `J`, and Insert Plane
    and SAVE / LOAD the first two digits. A key is read with no modifier and no
    edit in hand, through the tile's own answer. `A KEY FOR EACH TOOL` and a
    row per tool are under `TOOL KEYS` on the builder's settings, each row
    stepping the pool and walking past the keys its neighbours hold.
  - From: Interactive Build Mode `->` Editor Workflow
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
