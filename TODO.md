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

- [ ] **Dig**: a region dug into a pit of a set depth, with a flat floor and
  walls at a set slope, and the choice to fill it with water to a set level
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **Hills**: a region filled with rolling hills - how many, their heights
  and widths as ranges, and a seed - lower, rounder and more of them than
  Mountain's one peak
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **Plateau**: a region raised flat-topped to a set height, with steep
  walls and a scree slope at their feet - a mesa, or a shelf on a mountainside
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **Dunes**: a region of sand ridged across a wind heading - the dunes'
  spacing, height and how far they wander - laid with sand as it is drawn
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **Coastline**: a region kept as land and the ground beyond it lowered
  under the sea, with a beach of a set width falling to the water and sand laid
  on it, so an island is one stroke
  - From: Interactive Build Mode `->` Sculpt Environment

### UI/UX Override - the sculpt group's last five brush tools

#### Resolve Issues

- [ ] **Ribbed Smear 1**: a Smudge drag at an ordinary canvas zoom leaves a
  ribbed sawtooth rather than a smear
  - **Issue**: over a ridge 1,500 units tall, a 340 pixel drag across its near
    flank left ground alternating up and down by 100 to 280 units from one
    vertex to the next - the tallest step between two neighbours 282.7 units -
    where the ground before the stroke read a flat 0 to 4. `smudgeGround` reads
    each vertex's ground from `nearestOnPath`, the nearest of the stroke's
    gathered points, so every vertex in one band reads from the same offset and
    the offset jumps a whole band at each boundary. `nearestOnPath` says it may
    snap to a point because "the path is already walked at `sculptSpacing`",
    and nothing walks it at `sculptSpacing`: `dragStroke` in `js/main.js`
    gathers every `STROKE_SAMPLE_PIXELS`, a flat 6 screen pixels, which was 155
    world units at the view the reading was taken at, against a ground sampled
    every 80. Six wheel turns in, where 6 pixels is 3 units, the ribbing is
    gone. The other four tools read the ground at the vertex itself and are
    unaffected. Seen in `.claude/ui-shots/tester-72-0/g-smudge-by-eye.png`.
  - **Goal**: Resolve to [ribbed-smear.prompt.md](.claude/prompts/ribbed-smear.prompt.md)
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **Sharpen Multiple 1**: two places say `SHARPEN` at 4 quadruples a
  crest's stand, where the arithmetic makes it five times
  - **Issue**: `pinchGround` writes
    `was[i] + (was[i] - total / count) * amount * weight`, so the figure is what
    the stand is multiplied by and pushed back *on top of* the stand already
    there: a vertex standing `d` over the mean of its four neighbours ends up
    standing `(1 + sharpen) * d` over it. At 1 that is `2d`, which is why
    "doubles" is right; at the 4 the row reaches it is `5d`, not `4d`. Measured
    rather than reasoned, on a ridge whose crest stands 100 over flanks at 0 and
    so 50 over the mean of its four neighbours: at `sharpen: 1` the crest reads
    150, a stand of 100 - twice 50 - and at `sharpen: 4` it reads 300, a stand
    of 250, which is five times 50. The same probe on a lone peak reads 200 and
    500 against the 0 mean of its four neighbours. Two sentences state the 4:
    `pinchGround`'s docstring at `js/environment/sculpt.js:840`, "at 1 a crest
    doubles its stand over the ground either side of it, and at the top of the
    row it quadruples it", which gets the 1 right and the 4 wrong in one
    sentence; and
    `docs/features.html:125`, "its `SHARPEN` reaching to four times the stand a
    crest already has". Nothing fails - the suite holds the arithmetic itself,
    at `test/sculpt.test.js` on the 150 and the -25, and never the multiple the
    prose names - so this is two sentences telling a reader, or a model reading
    the module to extend it, a figure the code does not produce. The copy in
    `CHANGELOG.md` is corrected in place, a release note's prose not being
    queued.
  - **Goal**: Say five times at the 4 in both, keeping the "doubles at 1" that
    is already right, and name what the multiple is measured against - the mean
    of the four neighbours, which is what the code subtracts, rather than "the
    ground either side of it", which is the flank and moves in the same stroke -
    in that ridge the crest ends 175 over its flank rather than 200, the flank
    having been pushed to -25 in the same pass. The row's own comment at
    `js/environment/sculpt.js:202` names no 4 and needs only that second half.
  - From: Interactive Build Mode `->` Sculpt Environment

#### Found Issues

- [ ] The sculpt brush's `SPACING` row changes nothing
  - **Issue**: `SPACING` is declared on `SCULPT_BRUSH`, drawn on every brush
    tool's panel, stepped, typed and read back, written onto the stroke and
    saved into the environment file - and no stroke is laid any differently for
    it. Three Smudge strokes drawn identically at 5%, 25% and 100% left ground
    **0.00 units apart**, and each recorded the same 57 path points 153 units
    apart. `sculptSpacing` is the only function that reads the figure, and
    nothing in `js/` outside `js/environment/sculpt.js` calls it; the live drag
    gathers by screen pixels instead. A row that reads back and does nothing is
    worse than no row, and it is the control that would have prevented
    **Ribbed Smear 1**.
  - **Goal**: make `dragStroke` gather a sculpt brush's stroke at
    `sculptSpacing` rather than at `STROKE_SAMPLE_PIXELS` - it already keeps
    the `scale` needed to read the threshold in world units, and the cover
    tools, which have no spacing row, keep the pixel rule. Settled together
    with **Ribbed Smear 1**; see
    [ribbed-smear.prompt.md](.claude/prompts/ribbed-smear.prompt.md).
  - From: UI/UX Override - the sculpt group's last five brush tools
- [ ] The new passes carry the guards this release says it took out
  - **Issue**: the release's own **Changed** entry makes a principle of it -
    "Two figures are held by their rows rather than by a guard in the pass...
    The guards that were written in the passes were arithmetic that never ran,
    which is what the floor `sculptRings` used to carry was, and they went the
    same way" - and the same diff adds five more of exactly that kind, because
    `sculptConfig` resolves every figure against its row before a pass reads it.
    `thermalGround` clamps `repose` to `[0, 89]` against a row of `[5, 60]`
    (`js/environment/sculpt.js:1053`) and floors `passes` at 1 against a row of
    `[1, 20]` (1048); `noiseGround` rounds and floors `octaves` at 1 against a
    row of `[1, 8]` (1001) and falls back to `GROUND_STEP` for `scale` (1000) on
    the line whose own comment just above it says a guard here "would be a term
    that never reached the answer"; and `pinchGround` floors `sharpen` at 0
    against a row of `[0.1, 4]` (852). None of them is reachable: `applySculpt`
    is the only route to `SCULPT_PASSES`, it calls `sculptConfig`, and
    `clampNumber` in `js/environment/elements.js` substitutes the declared
    default for anything not finite and then clamps into the bounds, which
    `test/sculpt.test.js` already measures for `bench` and `scale`. Nothing
    fails and nothing can - that is the point. What it costs is that the two
    terraces of the same module now read as though some figures are trusted from
    the row and others are not, and the next tool's author has no way to tell
    from the code which rule this group follows.
  - **Goal**: either take the five out, as Terrace's bench and Noise's scale
    were, leaving the row bounds and their test as the single place a figure is
    held; or keep them and strike the **Changed** entry's claim, saying instead
    that a pass guards its own arithmetic whatever the row says. One or the
    other, stated once where a tool author will read it - the comment above
    `SCULPT_PASSES` is where the group's rules already sit. `heldStrength` is
    not in scope: it is the brush's own figure, shared with the `Shift` pass,
    and its docstring gives it a reason of its own.
  - From: UI/UX Override - the sculpt group's last five brush tools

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

- [ ] `toggle-start-from-last-saved-environment`: A switch in the settings for whether a flight opens on the world the builder last kept
  - **Issue**: The simulator always opens on the kept build when there is one.
    `restoreKeptWorld` in `js/main.js` reads the world IndexedDB holds while
    the title screen is still up and puts it back on the editor, and the only
    things that leave a preset being flown instead are a file's world having
    been chosen, nothing kept, or a kept world this version refuses. A pilot
    who built a world and then wants the preset as it is has no setting that
    says so: the preset's row in the settings says `flying the world built on
    it - choose again for the preset as it is`, so the way back is to find
    that row and press it again, every session, and nothing in the panel
    records the preference. `SETTINGS_OPTIONS` in `js/settings.js` holds no
    such option, and `defaultSettings` keeps only `environment` and `loaded`.
  - **Goal**: An option in the settings, under `OPTIONS` with the other
    switches, reading `START FROM LAST SAVED ENVIRONMENT` with `ON` and `OFF`
    and a note saying what each does. `ON` is the default, since it is how the
    simulator behaves now: the world the builder last kept is restored and
    flown. `OFF` makes `restoreKeptWorld` return false without reading
    IndexedDB, so the flight opens on the preset chosen in the `ENVIRONMENT`
    list - the kept world is left where it is, not forgotten, so the switch is
    an answer about this session rather than a deletion. "Last saved" is the
    world the builder kept, which `readKeptWorld` reads and `syncKeptWorld`
    writes, and not a file written through `SAVE ENVIRONMENT…`: a file is the
    pilot's library and the browser keeps none of it. Declared in
    `SETTINGS_OPTIONS` as a two-value option like `AIRSPEED IN`, so it is read,
    stored and drawn by the code that already does all three.
  - **Done when**: A test reads the option's default as `ON` and holds that
    `restoreKeptWorld` puts the kept world back with it on and leaves the
    chosen preset flying with it off, with the world still in IndexedDB after.
  - **Evidence**: `.user-feedback/img/toggle-start-from-last-saved-environment.png` (local only; the settings panel's `ENVIRONMENT` list with a kept world in it and `START STATE` below it, and no switch anywhere between them for this)
  - **Evidence**: `.user-feedback/gif/start-from-last-saved-environment.gif` (local only; a flight opened from the title screen onto a built world rather than a preset, which is what the switch leaves on)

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
still a description generated by algorithm and repeated on every tile. The tool
group, its brush, its rows in the dock and Raise and lower - the tool the
others are measured against - were built on 12.13.2026, so every tool after
them has the three it needs. The rest are in the order they are most used, and
what bounds a run of them is the gesture each is drawn with: Smooth and
Flatten, built on 12.16.2026, and Terrace, Pinch and sharpen, Smudge, Noise and
Thermal erosion, built on 12.21.2026, are brush tools and needed nothing the
brush did not already do - with those five every tool declared with
`gesture: 'brush'` works - while Dig and the region tools under it, Canyon and
the paths, Slope and the lines, and Crater and the clicks each bring a gesture
of their own with them, which is the work the items here are in the order of.
Dig, Hills, Plateau, Dunes and Coastline were queued into `## Current` on
12.21.2026 as the region gesture's own phase, Dig bringing the gesture; the
items left below are the ones after them.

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
- [ ] **Hydraulic erosion**: a region rained on - drops running downhill,
  cutting gullies and laying sediment in the valleys - for a set number of
  drops under a seed, bounded so one stroke finishes in a second or so
  - The costliest tool: work it once per stroke over the stroke's region and
    keep the answer, rather than raining again for every tile.
  - After: Thermal erosion
- [ ] **Grade to a road**: a road or runway over uneven ground, with the
  ground under it levelled along its length and sloped into the ground beside
  it at a set angle, as engines' landscape splines do, so a road no longer
  drapes over every bump
  - Pick the road, then the side slope; the graded ground moves with the road
    while it is moved.
- [ ] **Stamps**: a library of landforms made by algorithm - a volcano, a
  butte, an atoll, a dune field and a crater field - placed by a click and
  scaled, turned and lifted by the gumball
- [ ] **Copy, paste and mirror ground**: a region's ground copied and pasted
  elsewhere, turned, or mirrored across a line, as engines' region tools do
  - After: Duplicate, copy and paste, under Editor Workflow, whose keys it
    shares
- [ ] **The flyout is the menu its tile says it is**: `#build-flyout` is a
  `role="group"` of toggle buttons, while the tile that opens it carries
  `aria-haspopup="menu"` from 12.15.2026 - so a reader told a menu opens finds
  a group. Make the flyout a menu in full: `role="menu"`, `menuitemradio`
  tools in place of the pressed buttons, arrow keys and `Home`/`End` walking
  it, `Escape` shutting it back to the tile, and the focus moved into it when
  it opens and returned when it closes
  - The tile's half is done and is what this is measured against; nothing
    about the pointer presses or the dock's group cards changes. Settle it in
    Chromium from the page's own accessibility tree, as the tile's half was
    (`.claude/ui-ux-verify-70-2.log`), a role being invisible to Node.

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

> 523 earlier items in `TODO-archive.md`, newest last.

- [x] **Five on one bar**: `SAVE / LOAD` is a bar and an 8px slit on the
  shortest window, because five answers wrap to 97px where the fold was sized
  against 55
  - **Issue**: at 320 x 560 the panel's answers bar wraps its five answers
    onto three lines and stands at 97px rather than the 55px one line costs.
    The dock is 136px there, so even with the heading folded away the
    scrolling fields are 8px against the 687px the panel holds: no section
    heading of `ENVIRONMENT`, `STARTER WORLDS`, `WORLD` or `ASSETS` is on the
    screen at all, nor the world's name, its conditions or its asset list.
    Measured in Chromium, `.claude/probe-71-2-touch-and-names.log`, and seen
    in `.claude/ui-shots/verify-71-2/21-Digit2-dock-3x.png`. The five answers
    themselves are whole and pressable, and this is not a regression - the
    same panel had 0px of fields before the fold - but it is the one panel
    where the room the fold buys is spent before it arrives, and the reason
    the release note gives for the fold ("a section heading and a row above
    it") does not hold there.
  - **Goal**: move the answers that are offered with nothing in hand off the
    pinned bar and into the rows, which is the rule `sculptContent` already
    states for Flatten's `PICK LEVEL` in `js/build-panel.js` - "an answer
    here is a row like the rest, it scrolls with them and costs them nothing,
    so a panel's own bar is only ever what settles a draft". None of
    `SAVE / LOAD`'s five settles a draft. The `ENVIRONMENT` section holds the
    two file answers and the `ASSETS` section the two asset answers already;
    the alternative, letting the stacked dock grow by a wrapped bar as the
    side dock does, is refused for the reason the narrow rule gives - the
    dock's height is its `top` and its `bottom`, and growing it covers the
    palette.
  - From: UI/UX Override - the dock's heading folded with a draft in hand
- [x] **Nothing names the lasso**: with the fold on, no text in the dock says
  which panel is open, because the lasso's content has no section of its own
  - **Issue**: the release note's answer to the clipped heading is that a
    panel's sections name it instead. The lasso has none: its content is one
    row of tiles and no `dock-section` at all, and at the 49px the fold leaves
    it each tile's own name - `FREE SELECT`, `RECTANGLE SELECT`,
    `ELLIPSE SELECT` - is 2px of 9 to 18px on the screen. What is left is the
    tiles' art and the lit `LASSO` tile on the palette, which is the note's
    other argument and does carry it, but nothing in the dock reads as a
    name. Measured in `.claude/probe-71-2-touch-and-names.log`, seen in
    `.claude/ui-shots/verify-71-2/21-lasso-dock-3x.png`. `INSERT PLANE` and
    the sculpt panel both pass the same check - `SELECT PLANE` stands whole
    in its 49px.
  - **Goal**: give `lassoContent` a section of its own holding the tiles, as
    `planeContent` holds its cards under `SELECT PLANE`, so a heading of 25px
    stands at the top of the rows when the dock's own is clipped. A section
    heading is cheaper than the 31px the fold took back, and it names the
    panel on every window rather than only the folded one.
  - From: UI/UX Override - the dock's heading folded with a draft in hand
- [x] **What the fold buys**: the comment above the fold says the rows afford a
  section heading and a row for a mouse and a heading and most of a row for a
  finger, and neither is what the sheet comes to
  - **Issue**: `index.html`, in the comment above
    `@media (max-width: 640px) and (max-height: 597px)`: "the rows come to 49px
    and 39px: a section heading and a row above it for a mouse, and for a
    finger a heading and all but six pixels of a row". A `.dock-section` is its
    `margin: 10px 0 4px` round a `button.dock-section` - 30px at the base rule
    and 32px under the coarse one - so a section heading is 44px for a mouse
    and 46px for a finger. 49px is therefore a heading and five pixels over,
    not a heading and a row, a `.dock-row` being 30px at its smallest; and 39px
    is seven pixels short of a heading, so a finger is left with neither a
    heading nor a row. `test/page.test.js` derives both figures from the sheet
    and says so in its own message - "a section heading all but 7px, which is
    as far as one part of the dock reaches" - so the comment and the assertion
    beside it disagree, and the comment is the one a reader sizing the next
    rule will believe. The clause "the finger's row being 45px rather than 18"
    in the paragraph below it ties to no figure in the sheet or in
    `.claude/probe-71-2-dock-heading.log` either; 61 and 71 are what change
    between the two bounds, and 44 and 46.
  - **Goal**: re-derive that sentence and the clause under it from
    `button.dock-section` and `.dock-section`'s margin, as `test/page.test.js`
    already does, and say what the fold actually buys at each pointer: a
    section heading with five pixels over for a mouse, and all but seven pixels
    of one for a finger. `CHANGELOG.md` says it that way now, being a release
    note corrected in place.
  - From: UI/UX Override - the dock's heading folded with a draft in hand
- [x] **The fold's condition on the terrain page**: `docs/terrain.html` gives
  the fold as happening while an edit is in hand, and the rule keys off any
  pinned bar
  - **Issue**: the paragraph on the dock says "the panel's heading is folded
    away while an edit is in hand so the rows keep its room ... what it says
    while an edit is held is which tool made the edit". `PanelView.answering`
    writes `dock-answering` for `(content.actions ?? []).length > 0`, which is
    every panel that pins a bar, so `SAVE / LOAD`'s five answers, the plane's
    `CLEAR START` and the lasso's `DESELECT` fold the heading at 320 x 560 with
    no edit in hand at all. `.claude/ui-shots/verify-71-2/21-Digit2-dock-3x.png`
    is `SAVE / LOAD` folded and headless. The comment in `index.html` states
    the wider condition - "every panel that pins one and not only a draft" - and
    `CHANGELOG.md` says the same, so the published page is the one document of
    the three that gives the narrower rule, and it is the one a pilot reads.
    The second half does not carry over either: with `SAVE / LOAD` folded there
    is no tool whose tile is lit to stand in for the name, which is the
    `Nothing names the lasso` item above read from the other end.
  - **Goal**: give the condition as the bar rather than the draft - the heading
    folds while the panel's pinned answers are drawn - and keep the draft as
    the case it is reached by most often, so the sentence stays about what a
    pilot does. Say what the heading is traded for on a panel that pins a bar
    with nothing in hand, or leave that to the two items above, which are the
    ones that fix it.
  - From: UI/UX Override - the dock's heading folded with a draft in hand
- [x] **Plane's pinned CLEAR**: Insert Plane pins an answer that settles
  nothing, which is the one thing the rule written into `index.html` this run
  says a panel must not do
  - **Issue**: `planeContent` in `js/build-panel.js:636` returns
    `actions: [{ ...DOCK_CLEAR_START, disabled: point == null }]`, so Insert
    Plane pins the dock's answers bar on every window whether or not a start
    point is placed. The comment this run wrote above
    `@media (max-width: 640px) and (max-height: 597px)` in `index.html` states
    "What a panel must not do is pin a bar for answers that settle nothing:
    `SAVE / LOAD`'s five are its sections' own for that reason", and two
    sentences earlier names "the plane's `CLEAR`, which is offered with no
    start point placed" among those paying the same 55px. `CLEAR` settles no
    draft - it takes away a start point that the `SELECT STARTING POINT`
    section writes out - so the comment states an absolute rule and names, just
    above it, the one panel on a canvas still breaking it, without reconciling
    the two. A reader sizing the next panel meets a prohibition the codebase
    visibly does not keep. The cost is the one that rule exists to prevent:
    `PanelView.answering` writes `dock-answering` for
    `(content.actions ?? []).length > 0`, which counts a disabled answer, so at
    320 x 560 Insert Plane folds its heading and spends 55px of its rows on
    `CLEAR` even with nothing to clear - the state a pilot is in before placing
    a point, when it cannot be pressed at all. The rows are 49px there rather
    than the 104px giving the bar back would leave. This is not the
    `Nothing names the lasso` defect over again: `SELECT PLANE` does stand
    whole in the 49px, so what it costs is the cards under it, not the panel's
    name. The run stated the principle it is measured against in
    `starterSection` in the same file - "an answer that could never be pressed
    is not an answer", which is why `LOAD STARTER` is absent where no worlds
    ship - and then left a permanently pinned, often unpressable `CLEAR` alone.
  - **Goal**: settle which of the two the project means, and say it once.
    Either move `CLEAR` under `SELECT STARTING POINT`, the section whose work
    it is, exactly as `LOAD STARTER` moved under `STARTER WORLDS` - `start` is
    already built by `dockSection`, so it takes an `actions` line and
    `planeContent`'s own `actions` becomes `[]`, and the panel then pins
    nothing and keeps its heading - or, if an answer about a placed point does
    belong on the bar where five answers about files do not, say why in
    `index.html` and drop the absolute "must not", which is the sentence doing
    the damage. Moving it is the smaller change and matches every other answer
    offered with nothing in hand. Either way `planeContent`'s own docstring
    states `CLEAR`'s behaviour and is where the reason goes. Moving it rewrites
    three assertions in `test/insert-plane.test.js` - lines 514 and 533 read
    `shown.actions`, and 846 pins the `onDockAction` branch, which does not
    move - and wants the dock measured at 320 x 560 the way
    `.claude/ui-ux-verify-71-3.log` measured SAVE / LOAD, since whether the
    heading stands is the whole point of it.
  - **Settled**: the smaller of the two, as the goal recommends. `CLEAR` is
    `SELECT STARTING POINT`'s own answer - `start.actions` beside the
    `dockSection` call - and `planeContent`'s own `actions` is `[]`, so the
    panel pins nothing and keeps `INSERT PLANE` at 320 x 560, where the rows
    come to 73px against the 49 the fold left them. The goal's "104px" is the
    one figure corrected: the fold is keyed on `dock-answering`, so a panel
    that pins nothing is a panel whose heading stands, and 73 rather than 104
    is what `.claude/ui-ux-verify-71-3.log` already measured on SAVE / LOAD.
    `planeContent`'s docstring carries the reason. The absolute "must not" in
    `index.html` stands as written, with `DESELECT` named as the one answer
    still pinned by something other than a draft and drawn only while there is
    a selection to drop; `docs/terrain.html` and a comment in
    `test/panel-view.test.js` named the old pair and are brought in step.
    Measured in 24 Chromium checks (`.claude/ui-ux-verify-71-4.log`) and held
    by 6 mutants, 6 caught (`.claude/mutate-71-4.log`).
  - From: Code Review Override - the plane's pinned CLEAR
- [x] **Terrace**: the ground under the brush stepped into level benches of a
  set height, its sharpness running from soft contours to cut steps
  - **Settled**: two rows, `BENCH` and `SHARPNESS`. The bench takes Raise and
    lower's own 10 to 2000 bounds, the two being the same kind of figure. The
    sharpness is the share of a bench the ground is left to climb across - the
    **riser** - centred in the bench so its own level is held either side of
    it: the whole bench at nothing, which eases the ground toward its benches
    as a hillside's contour lines read, and a thousandth of it at the whole of
    the row, which is a cut step with dead level ground on both sides. `Ctrl`
    is nothing to it, as it is to Flatten.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Noise**: the brush roughening the ground with fractal noise - its
  scale, octaves, height and seed - for ground that reads as weathered rather
  than smoothed
  - **Settled**: the same `fbm` the whole procedural world is shaped from,
    read in the canvas's frame as the region is, with four rows - `SCALE`,
    `OCTAVES`, `HEIGHT` and `SEED`. The noise is centred, so a stroke moves as
    much ground down as up and leaves the mean height of what it passes over
    where it was; `Ctrl` flips it, so the same stroke drawn again takes out
    exactly what it put in, which is what makes a seed worth carrying.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Thermal erosion**: the brush slumping every slope steeper than a set
  angle of repose, ground moving downhill until it rests, over a set number of
  passes
  - **Settled**: two rows, `REPOSE` in degrees and `PASSES`. A pass sheds half
    the steepest excess over the angle, shared among the downhill neighbours in
    proportion to theirs, so a pair comes to rest at exactly the drop the angle
    allows and a spike with four steep sides takes several passes rather than
    inverting in one. What leaves a vertex lands where it falls, inside the
    brush or just past its rim - the one pass in the group that writes a vertex
    its region does not reach, so a slope at the edge sheds onto the ground
    below it rather than standing as a wall of the tool's own making. `Ctrl` is
    nothing to it.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Sharpen Multiple**: **Pinch and sharpen**: the brush drawing the ground
  toward its middle and sharpening the peaks and ridges it passes over, for
  crags no smoothing tool can make
  - **Settled**: one row, `SHARPEN`, and one arithmetic - `smoothGround` run
    the other way, a vertex pushed further from the mean of its four
    neighbours. On a heightfield that is both halves of the tool at once: the
    slopes either side of a crest steepen, so the crest narrows and the ground
    on its flanks moves toward the line it runs along, while a peak standing
    over all four of its neighbours is moved by the most of anything. `SHARPEN`
    goes to 4, which is the crag a strength of 1 cannot reach. `Ctrl` is
    nothing to it: pulling a vertex toward its neighbours is what `Shift`
    already reaches, and pulling it past them puts a hollow where the peak was.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Ribbed Smear**: **Smudge**: the brush dragging the ground it starts on
  along the stroke, as a paint program's smudge drags colour
  - **Settled**: no rows of its own, as Smooth has none. Every vertex the
    stroke reaches reads the ground from a point put back by how far along the
    path it lies - the nearest point of the path, less the point the path began
    at - so the press itself does not move and the far end of the stroke reads
    the ground that was under the press. It is the first tool to need the whole
    path rather than only where it began, which `sculptCanvasPoints` answers.
    `Ctrl` drags the other way, carrying the ground ahead of the stroke back
    along it.
  - From: Interactive Build Mode `->` Sculpt Environment
