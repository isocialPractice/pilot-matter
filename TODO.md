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

- [ ] **Canyon**: a path drawn on the ground carved into a channel - its floor
  width, depth, wall steepness and how far its walls wander - the floor falling
  gently along the path
  - The `canyon` element carves a path it chose itself; this carves one drawn
    by hand, with the element's `carveProfile` and `widenPath`, so the two read
    alike.
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **Ridge**: a path raised into a crest - its height, how steep its flanks
  and how sharp its top - the canyon's inverse
  - From: Interactive Build Mode `->` Sculpt Environment
- [ ] **River bed**: a path carved into a bed that falls along its length,
  filled with water and banked with sand, so a river is one stroke rather than
  a canyon, a water stroke and a sand stroke
  - After: Canyon, whose carve it reuses
  - From: Interactive Build Mode `->` Sculpt Environment

### Code Review Override - the features page on the palette column's press

#### Found Issues

- [ ] The features page says a press on the palette column costs the live tool
  nothing
  - **Issue**: the sentence added to `docs/features.html:125` reads "the ground,
    the dock and the rest of the palette column all end the menu, a press on the
    canvas being swallowed ... and the live tool is left exactly where it was".
    Only the canvas press is swallowed, in `onCanvasPress`; the `document`
    listener shuts the menu and lets the control under the press answer for
    itself. So every palette tool tile clear of the menu - eight of the sixteen
    at 320 x 560, all of them at 1280 - ends the menu **and** makes its own tool
    live, through `onPaletteClick` at `js/main.js:5907`, which is exactly the
    cost 1.74.3's own release note names as the old problem: "each of the eight
    palette tiles still clear of the menu shut it by taking the live tool away
    from the group, so the way out cost the group a pilot was working in". The
    same turn's UI/UX reading records the rule the page contradicts - the
    control list opened and the gear opened the builder's settings beside
    shutting the menu, "only the canvas press is swallowed". A reader taking the
    page at its word believes a tap on SELECT dismisses the sculpt menu with
    `sculpt` still live, which is the very thing the release did not change.
  - **Goal**: on that bullet, list only what is actually free - the ground, the
    dock, the control list, the gear and the fold chevron - and either drop the
    palette's tool tiles from it or name the cost they still carry, so the page
    and the release note say the same thing about the same press
  - From: Code Review Override - the features page on the palette column's press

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
Dig, Hills, Plateau, Dunes and Coastline were built on 12.24.2026 as the region
gesture's own phase, Dig bringing the gesture, and Hydraulic erosion and Copy
ground followed on 12.30.2026 with the flyout's menu roles - so every tool
declared with the region gesture now works, fifteen of the group's twenty-three
in all. The items left below are the ones after them, each bringing a gesture of
its own: a path, a line, a click or a pick. The path's own three - Canyon,
Ridge and River bed, which reuses Canyon's carve - were queued into
`## Current` on 12.30.2026 as that gesture's phase; the lines, the clicks and
the pick are what is left here.

- [ ] **Slope**: a ramp between two points clicked, the ground between them
  graded evenly from the first height to the second over a set width and
  blended into the ground beside it, as engines' ramp tools do
- [ ] **Crater**: a click making a bowl of a set width and depth with a raised
  rim and its spoil thrown out round it, under a seed so no two are alike
- [ ] **Cliff**: a line drawn on the ground made into a drop of a set height,
  the high side kept and the low side cut away
  - The ground is sampled every 80 m, so a cliff is as sheer as one sample's
    step; the panel says so rather than promising a vertical face.
- [ ] **Grade to a road**: a road or runway over uneven ground, with the
  ground under it levelled along its length and sloped into the ground beside
  it at a set angle, as engines' landscape splines do, so a road no longer
  drapes over every bump
  - Pick the road, then the side slope; the graded ground moves with the road
    while it is moved.
- [ ] **Stamps**: a library of landforms made by algorithm - a volcano, a
  butte, an atoll, a dune field and a crater field - placed by a click and
  scaled, turned and lifted by the gumball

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
- [ ] `drop-ported-builder-items`: The 27 roadmap items that moved to the builder package are still listed here
  - **Issue**: Interactive Build Mode has been ported out of this repository
    into `interactive-environment-builder`, whose own `TODO.md` now holds the
    roadmap for it, and this file still lists the same work, so 27 open items
    stand in both. They are, by title: under `## Interactive Build Mode` `->`
    `Sculpt Environment`, Canyon, Ridge, Slope, Crater, Cliff, River bed,
    Grade to a road and Stamps; under `->` `Starter Worlds`, Valley airfield,
    Coastal towns and Mountain pass; under `->` `Export Formats`, Export the
    world as glTF, Export the ground as a heightmap, Export the placements,
    Export for a game engine and The export guide; under `->` `Interactive
    Build Game Mode`, Write plan and Implement plan; under `## Current`, the
    three carrying `From: Interactive Build Mode -> Sculpt Environment`,
    Hydraulic erosion, Copy, paste and mirror ground, and The flyout is the
    menu its tile says it is; under `## Post Interactive Build`,
    `alt-click-turns-piece`, `roads-own-section` and
    `interstate-road-pieces`; and under `## User Feedback`,
    `extrude-water-on-top`, `extrude-paint-on-top` and
    `build-water-spot-removal`. A refill that reaches any of those sections
    queues this repository to build what the other repository owns.
  - **Goal**: Delete those 27 items with their nested lines, rather than
    checking them off, none of the work being finished here. Leave
    `repo-content-skills`, `instructional-video-posts` and
    `educational-content-posts` under `## User Feedback` in place, those being
    about the simulator rather than the builder, and leave the ten finished
    builder items in `## Complete` and everything in `TODO-archive.md` exactly
    as they are, since they were copied across rather than moved and the
    record of finished builder work stands in both files. Keep every level 2
    and level 3 heading with its opening paragraph as the record of that area
    of work even where nothing is left under it, each paragraph saying the
    work moved and naming `interactive-environment-builder` as where it went.
    The builder's code stays in this repository until the switch; only the
    work for it has moved.
  - **Done when**: `node todo.mjs --pending` counts 27 fewer open items than
    it does now, no title in the list above is left outside `## Complete` or
    `TODO-archive.md`, and every heading the deletion emptied still carries a
    paragraph naming where its items went.
- [ ] `name-builder-dependency`: Name the builder package as a dependency so faults in it are sent rather than fixed here
  - **Issue**: There is no `.claude/dependencies.md` in this repository, so
    the automation has no dependency to send a fault to. Interactive Build
    Mode has been ported out into `interactive-environment-builder` and this
    repository will depend on that package, but with nothing naming it a fault
    found in builder code reads as this repository's own: it is raised as a
    `TODO.md` override and patched here, against a copy that is no longer the
    source, while the package it came from keeps the defect.
  - **Goal**: Write `.claude/dependencies.md`, creating the file, holding one
    line in the `- <name>: <absolute folder>` form the automation reads:
    `interactive-environment-builder` as the name, and as the folder the
    absolute path of that repository, which sits beside this one under the
    same parent directory. With the line in place,
    `node dependencies.mjs send . interactive-environment-builder "<the
    issue>" --pauses "<the item it holds up>"` puts the fault in the builder's
    own feedback inbox and pauses the item here that waits on it, and
    `node dependencies.mjs check . --apply` at the head of every turn ticks
    the entry and unpauses the item once the builder has fixed it. See
    **Dependency Issues** in the automation instructions.
  - **Done when**: `node dependencies.mjs check . --apply` runs in this
    folder and reports the dependency rather than no dependency file, and a
    `send` naming `interactive-environment-builder` is accepted.
- [ ] `dependency-issues-section`: A `## Dependency Issues` section for faults whose cause is in the builder package
  - **Issue**: `TODO.md` has no `## Dependency Issues` section, which is where
    the automation records a fault it has sent to a repository this one
    depends on. Without it, a fault in `interactive-environment-builder` has
    no entry to be recorded under and nothing holds the item here that waits
    on it, so the issue is either patched locally against a copy that is no
    longer the source or lost.
  - **Goal**: Add a level 2 `## Dependency Issues` section above
    `## Complete`, empty, with an opening paragraph describing it as the
    record of faults whose cause is in a repository this one depends on, sent
    to that repository and waited on rather than fixed here or raised as an
    override. The paragraph says the entries are a record and not work: never
    moved into `## Current`, never ticked, and never edited by hand, a
    `Waits on:` line and a `Paused:` prefix that carries one belonging to
    `node dependencies.mjs check . --apply` alone. `dependencies.mjs send`
    fills the section, and it does nothing until `.claude/dependencies.md`
    names the dependency.
  - **Done when**: The section stands in `TODO.md` with its paragraph and no
    items, and a `send` to `interactive-environment-builder` writes its entry
    under that heading.
  - After: `name-builder-dependency`

## Complete

Everything already done, in the order it was finished, kept as the record of
how the simulator got here rather than as a list still to be worked.

> 555 earlier items in `TODO-archive.md`, newest last.

- [x] **The flyout is the menu its tile says it is**: `#build-flyout` is a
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
  - **Settled**: `role="menu"` with `aria-orientation="horizontal"`, its tiles
    `menuitemradio` items carrying `aria-checked` in place of `aria-pressed` -
    the sheet lighting the checked one with them - a roving tab stop that opens
    on the tool in hand and then follows the focus, the focus moved into the
    menu when it opens and back to the tile when it shuts, and the four arrows,
    `Home` and `End` walking it with a wrap at either end. **The keys are read
    where the builder reads every other key, not on the flyout**: `setupKeys`
    captures every key a menu works with on the window and stops it on the way
    down, so a `keydown` bound to the flyout saw no arrow at all and `Enter`
    never reached the item under the focus - measured in Chromium, which is
    the only place that could have said so. `flyoutMenuStep` is the pure half.
  - From: Interactive Build Mode `->` Sculpt Environment
- [x] **Menu After A Resize**: The sculpt menu runs off a phone's glass, ten of
  its fifteen tools out of a finger's reach
  - **Issue**: At 320 x 560 `#build-flyout` measures 852 x 68 and `syncFlyout`
    pins its left edge at 4, so the row ends at 856 on a 320 wide glass. Five
    tiles stand wholly inside the window and a press reaches six; the ten past
    them - `SMUDGE` through `COPY GROUND`, both of 1.74.0's own tools among
    them - cannot be pressed at all, and nothing scrolls to them
    (`document.documentElement.scrollWidth` is 320, the menu's `overflow-x` is
    `visible`). The keyboard still reaches every one of them: `End` then
    `Enter` chose `COPY GROUND`. Read in Chromium by the `phone` section of
    `.claude/ui-ux-tester-73-6.mjs`; the shot is
    `.claude/ui-shots/73-6-tester/phone-menu.png`. The row was already wider
    than a phone at thirteen tools, so this is not what 1.74.0 introduced -
    it is what making the flyout a menu left worth answering.
  - **Goal**: Resolve to [sculpt-menu-on-a-phone.prompt.md](.claude/prompts/sculpt-menu-on-a-phone.prompt.md)
  - **Settled**: the row wraps, which is the first of the two shapes the goal
    offered. `#build-flyout` takes `flex-wrap: wrap` and a `max-width` of
    `calc(100vw - 8px)` - the window less the 4px margin `syncFlyout` already
    clamps it to either side - so the sheet lays the tiles across as many lines
    as the glass leaves room for. At 320 x 560 the menu reads 312 x 180, five
    across and three down, with all fifteen tiles' squares inside the viewport
    and `elementFromPoint` at each tile's middle finding that tile; the last of
    them, `COPY GROUND`, was pressed with the pointer and chose. At 900 and
    1280 it is the 852 x 68 single row it has always been, so nothing above
    about 860 wide changed; 840 wraps onto two lines. `syncFlyout` reads the
    height back after the wrap - the top clamp is what holds a three-line menu
    on a short window - and takes `aria-orientation="horizontal"` off while
    there is more than one line, a wrapped menu being no longer a row. The
    keyboard walk is untouched: all four arrows and `Home`/`End` still step one
    item in `BUILT_SCULPT_TOOLS` order, which is the honest answer for an item
    order with no rows in it. Scrolling the row was the goal's second shape and
    was left: a horizontal scroller inside a canvas fights the canvas's own
    drag, and nothing on the row would say there is more of it
  - From: UI/UX Override - the menu on a phone and the sphere falloff's edge
- [x] The `SPHERE` falloff meets the ground with a wall at a region's edge
  - **Issue**: `FEATHER_CURVES.sphere` is `u => Math.sqrt(u * (2 - u))`, whose
    gradient is infinite at the boundary, so the first vertex inside the band
    already carries most of the answer with the vertex beside it carrying
    none. On one Copy ground patch over Highlands at `EDGE` 400, walking east
    out of the middle, the ground moved `-149.9, -127.9, -81.9, 0` - an 82
    unit wall in one 80 unit sample. Round the whole boundary the deepest such
    vertex moved 220.7 of the patch's own 614.7 (36%); at `EDGE` 200 it is
    48%, and widening `EDGE` only reaches 26%, a feather being held to half
    the region's reach. The same patch reads 6% under `SMOOTH`, 11% under
    `LINEAR` and 0% under `TIP`. It is the curve's and not Copy ground's:
    `DUNES`, built well before 1.74.0, reads 58% at its own boundary under the
    same curve against 17% under `SMOOTH`. Read by the `edge` and `sphere`
    sections of `.claude/ui-ux-tester-73-6.mjs`.
  - **Goal**: Resolve to [sphere-falloff-edge-step.prompt.md](.claude/prompts/sphere-falloff-edge-step.prompt.md)
  - **Settled**: the curve's foot is eased, which is the first of the goal's
    three shapes and the one it prefers. `PROFILE_CURVES.sphere` in
    `js/environment/footprints.js` is `u => u * Math.sqrt(2 - u)` in place of
    `u => Math.sqrt(u * (2 - u))`: still 0 at nothing and 1 at the inner ring,
    still a dome standing above the straight ramp the whole way and flattening
    inward, but with a gradient of `sqrt(2)` at the boundary in place of an
    infinite one. The bound that holds it is one a straight ramp supplies
    rather than a figure written into a test - no sample may carry more than
    twice the share the ramp gives it at the same point, which the circle broke
    by 3x a fifth of the way into a band and by more as the band narrowed. Read
    on the ground as well as on the curve: the deepest vertex bordering ground
    the stroke never moved now stands 26.8% of the region's own depth at an 800
    reach against 60% before, 13.8% at 1600 against 43.6%, and the straight
    ramp's own 20% and 10% are what those are measured against. Leaving the
    curve and warning on the panel, and dropping `sphere` outright, were the
    goal's other two and were left. Every placement already written with
    `sphere` - in environment files included - reads a little shallower at its
    edge for this, which is the point of it
  - From: UI/UX Override - the menu on a phone and the sphere falloff's edge
- [x] **Menu After A Resize 1**: the wrapped menu is laid out for the width
  before the last one, so a phone turned on its side puts six of the fifteen
  tools back off the glass
  - **Issue**: opened fresh at any width the wrap does what it was queued to
    do - 320 x 560 reads 312 x 180, five across and three down, all fifteen
    tiles on the glass, and all fifteen chosen by a touch tap. What it does not
    survive is the width *changing*, for two independent reasons.
    **(a) No resize re-reads the overlays.** The listener at `js/main.js:849`
    sets the camera aspect and the renderer's size and nothing else, so
    `syncOverlays` - and with it the `syncFlyout` the change says answers for
    the wrap - never runs on a resize. A phone held at 320 x 560 with the menu
    open and turned to 560 x 320 keeps the `top` of 232 written in portrait:
    the menu runs 232 to 356 in a 320 tall window and `hydraulic`, `dunes`,
    `hills`, `plateau`, `coastline` and `copy` stand below the glass, with
    `overflow-y: visible` and nothing to scroll them into reach. The top clamp
    would have put it at 192 and fitted the whole menu had it run. Narrowing
    1280 to 320 with the menu open is worse: `left` stays 178, the
    `aria-orientation="horizontal"` stays on an eight-line menu, and eleven of
    the fifteen tiles are off the glass. The pointer moved and a second and a
    half of idling changed nothing.
    **(b) The width `syncFlyout` measures is the one the last layout caused.**
    The menu is `position: fixed` with a `left` and no `right`, so it
    shrink-to-fits to `window.innerWidth - left`, and `offsetWidth` is read
    with the previous, wider layout's `left` still on the element - so
    `max-width: calc(100vw - 8px)` never binds. Opened at 1280, shut, the
    window narrowed to 320 and opened again, the menu is 146 wide and draws
    eight lines of two where a page first opened at 320 draws 312 wide and
    three lines of five. It does not settle: six calls of `syncOverlays` by
    hand walked `left` 174, 170, 166, 162, 158, 154 - four pixels a pass, still
    eight lines - because each pass measures the width the pass before caused.
    Read by `.claude/ui-ux-tester-74-1.mjs`, sections `rotate`, `resize` and
    `stale`; the shots are `.claude/ui-shots/74-1/rotate-landscape.png` and
    `stale-320-after-1280.png`.
  - **Goal**: Resolve to [menu-after-a-resize.prompt.md](.claude/prompts/menu-after-a-resize.prompt.md)
  - **Settled**: both causes, each a matter of order. The resize listener now
    calls `syncOverlays` after the camera and the renderer, which is what every
    other overlay-moving path does; and `syncFlyout` clears the inline `left`
    before it reads `offsetWidth`, so the width measured is the sheet's answer
    for this window rather than the one the last layout caused. Turned from
    320 x 560 to 560 x 320 the menu now reads 552 x 124 at a top of 192, two
    lines, every tile on the glass and every one answering a press; opened at
    320 after a 1280 it reads the same 312 and three lines as a page first
    opened at 320, and six calls of `syncOverlays` by hand read a `left` of 4
    every time where they walked 174 to 154 before.
  - From: UI/UX Override - the menu on a phone and the sphere falloff's edge
- [x] A wrapped sculpt menu tells the accessibility tree it is a column
  - **Issue**: dropping `aria-orientation` does not leave the orientation
    unstated. `role="menu"` defaults to vertical in ARIA, so Chrome's own
    accessibility tree reports `orientation: "vertical"` for a menu drawn five
    across and three down - read through CDP's `Accessibility.getFullAXTree` by
    the `tree` section of `.claude/ui-ux-tester-74-1.mjs`, where 1280 reports
    `"horizontal"` and 320 reports `"vertical"`. A reader is told Up and Down
    are the walk while all four arrow keys walk it, which is what the single
    row's `horizontal` was wrong about in the other direction. Everything else
    the tree reports is right: fifteen `menuitemradio` items, each named,
    exactly one checked, under a menu named `Sculpt tools`, at both widths.
  - **Goal**: decide what a wrapped grid should say, since `aria-orientation`
    has no value for one - either keep an explicit value that matches the walk
    the keys really do, or give the menu a role whose default fits a grid
  - **Settled**: the explicit value, kept at every width, and `syncFlyout` now
    writes none. Stating nothing is not available on a `menu`: Chrome reports
    `vertical` for an explicit `aria-orientation="undefined"` exactly as it
    does for the attribute's absence, and the roles whose default is none -
    `grid`, `radiogroup`, `group` - would cost the tile's
    `aria-haspopup="menu"` and the `#build-popup` beside it their matching
    semantics (read with `.claude/probe-75-0-orientation.mjs` and
    `probe-75-0-roles.mjs`). What the value describes is the walk, and the walk
    does not change with the wrap - all four arrows step one item in
    `BUILT_SCULPT_TOOLS` order at 320 as at 1280 - so `horizontal` is true of
    it where `vertical` would promise `ArrowDown` reaches the tile beneath,
    five items on in a row of five.
  - From: UI/UX Override - the wrapped menu after a width change
- [x] A sculpt menu taller than the window hangs its last line below the glass
  - **Issue**: marginal, and recorded for the measurement rather than the
    reach. At 320 wide the wrapped menu is 180 tall and the top clamp pins it
    at 4, so 184 is the exact height below which the last line is cut off: 190
    and 184 hold all fifteen tiles, 170 and 140 leave `dunes`, `hills`,
    `plateau`, `coastline` and `copy` below the glass, and at 140 a press
    reaches only ten of the fifteen. The menu's `overflow-y` is `visible`
    (`scrollHeight` 176 of `clientHeight` 176), so there is nothing to scroll
    them into reach - the same shape of problem the wrap fixed, turned through
    ninety degrees. The clamp cannot answer it: it holds the top on the glass
    and the overflow is below. Read by the `tall` section of
    `.claude/ui-ux-tester-74-1.mjs`.
  - **Goal**: give the menu a `max-height` of the window less the margin the
    clamp keeps, with `overflow-y: auto`, so a menu taller than the glass
    scrolls rather than running off it
  - **Settled**: as the goal asks - `max-height: calc(100vh - 8px)` beside the
    `max-width` it mirrors, with `overflow-y: auto`. At 190 the menu still
    fits and nothing scrolls; at 170 and 140 it stands 162 and 132 tall inside
    the glass and `COPY GROUND` is reachable once it is scrolled. The x axis
    is not scrolled even though one axis set to `auto` computes the other to
    `auto` as well: the wrap keeps the content inside `max-width`, so that bar
    has nothing to show.
  - From: UI/UX Override - the wrapped menu after a width change
- [x] The `EDGE` row's narrowest band is nothing, not 200
  - **Issue**: three comments written this turn say the row floors its band at
    200, and read the falloff bound's one narrow case off that figure -
    `js/environment/footprints.js:654` ("the narrowest band an `EDGE` row
    allows is 200"), `test/sculpt.test.js:572` ("the 200 an `EDGE` row allows
    at its narrowest") and `test/sculpt.test.js:588` ("the narrowest band an
    `EDGE` row allows ever gets"). `SCULPT_REGION.edge` is
    `scalar(0, 4000, 400)`, so its low is nothing: `rangeStep` gives it a press
    step of 100, its slider carries `step = '1'` and its typed field
    `step = 'any'`, and `sculptRegionEdge('copy', { edge: 1 })` answers 1. A
    reader is told the test's narrow case is the worst the row reaches while
    the stepper alone reaches 100 - and a band under one 80 unit sample is a
    hard edge under all four curves, which is the case the bound does not
    cover and the figure hides. Read with
    `.claude/code-review-74-1-edge.mjs`.
  - **Goal**: say where 200 comes from - a 400 unit reach held to
    `FEATHER_SHARE` - and either carry the bound down to the bands the row
    really reaches or say in the comment why it stops where it does
  - **Settled**: both halves. All three comments now say the 200 is a 400 unit
    reach held to `FEATHER_SHARE` rather than a floor the row imposes, and the
    test's own docblock says why the bound stops there: twice the straight
    ramp is no bound at all once the first sample sits half the band in or
    further, which is every band of 160 or less at an 80 unit sample. What is
    below that is named rather than hidden, in a case of its own - a 70 unit
    band, narrower than the sampling, reads a full weight under all four
    curves, which is a hard edge by geometry and not a curve leaving the
    boundary vertically.
  - From: UI/UX Override - the wrapped menu after a width change
- [x] A new page test's last assertion passes by accident
  - **Issue**: `test/page.test.js:5965` holds that the keyboard walk knows
    nothing about lines with
    `assert.doesNotMatch(methodBody(mainSource, 'flyoutMenuKey'), /offsetTop|row/i)`.
    Case-insensitively, `row` is a substring of `arrow`, `narrow`, `throw`,
    `grow` and `browser`, so the assertion holds only because no word inside
    that method's body happens to contain one - the docblock that does say
    "all four arrows" sits just outside the slice `methodBody` takes, which
    begins at the opening brace. A comment added inside `flyoutMenuKey`
    naming an arrow key or a browser turns a green suite red with nothing
    about the code changed, and the assertion never read what its message
    claims: which item a key reaches is `flyoutMenuStep`'s, in `js/sculpt.js`.
  - **Goal**: assert the walk itself - that `flyoutMenuKey` hands the key to
    `flyoutMenuStep` and reads no geometry of its own - or drop the assertion,
    the walk already being held in Node by `test/sculpt.test.js`
  - **Settled**: the walk itself, as the goal's first branch asks. The
    assertion is now the hand-off - `flyoutMenuKey` passing the key, the index
    and the count to `flyoutMenuStep` - with a reading of the geometry a walk
    may not have, named as `offsetTop`, `offsetLeft`, `getBoundingClientRect`
    and `clientWidth` rather than as a word that hides inside ordinary ones. A
    comment naming an arrow, a browser, a narrowing and a row, written inside
    that method, now leaves the suite green, which is the accident the old
    reading carried (`.claude/probe-75-0-accident.log`).
  - From: UI/UX Override - the wrapped menu after a width change
- [x] The wedge that opens the sculpt menu is underneath the menu it opens
  - **Issue**: at 320 x 560 the wrapped menu stands at `4,232` to `316,412` -
    which is the placement 1.74.2 was queued for and got - and the corner wedge
    that toggles it stands at `256,272` to `266,282`, inside that rectangle.
    `document.elementFromPoint` at the wedge's own middle returns the menu's
    `pinch` tile, so the second tap of the open-then-shut gesture chooses
    `pinch`: the menu closes and the live sculpt tool has gone from `raise` to
    `pinch` with nothing said. Nothing else a finger can reach ends the menu
    without a cost - a tap on bare canvas leaves it open, so does a tap on the
    dock and a click on the canvas at 1280, folding the palette only hides it
    (it is open again when the palette is unfolded), and the eight palette
    tiles still clear of the menu each shut it by taking the live tool away
    from SCULPT. `Escape` is the only dismissal that costs nothing, and a phone
    has no `Escape` key. Measured in `.claude/probe-75-0-wedge.mjs`,
    `probe-75-0-covers.mjs` and `probe-75-0-dismiss.mjs`.
  - **Goal**: Resolve to [sculpt-menu-dismissal.prompt.md](.claude/prompts/sculpt-menu-dismissal.prompt.md)
  - **Settled**: both of the plan's decisions taken as recommended, and one
    thing neither of them answered. A press anywhere off the menu shuts it, by
    the `#build-popup` convention - a `document` `pointerdown` listener for
    everything off the canvas and the existing `onCanvasPress` branch for the
    canvas, both menus asked there with `|` so either may be the one open, and
    the press swallowed so no stroke is laid by the tap that dismissed it. The
    wedge is excepted from the listener, being the toggle. The placement is
    left where 1.74.2 put it, and the wedge is not lifted over the menu: with
    `#build-palette` itself positioned with a `z-index` it is a stacking
    context, so the wedge could only rise with the whole column, covering the
    menu. What neither decision reached is the press that lands on the wedge
    *through* the menu, which is the defect's own gesture - so a flyout tile's
    click asks whether the wedge is in the stack under the point and hands such
    a press to the toggle rather than choosing the tile drawn over it.
  - From: UI/UX Override - the wedge under the wrapped menu
- [x] The orientation constant still says the value follows the layout
  - **Issue**: 1.74.2 decided the opposite, and recorded it in two of the three
    places that carry the reasoning. `js/main.js:6107` now says the value
    describes the walk and "the walk does not change with the wrap", and the
    release note says the same. The third place is the docblock on the constant
    itself: `js/sculpt.js:154` reads "The flyout is drawn as a row, so the
    arrows across it are the ones a reader will reach for first and
    `aria-orientation` says so", and `test/sculpt.test.js:2667` repeats the
    premise as its assertion message, "the flyout is drawn as a row, and says
    so". The flyout is not drawn as a row at 320 - it is five across and three
    down, which is what `.claude/chromium-75-0.log` reads and what 1.74.1 and
    1.74.2 were both spent on. A reader who takes the justification from the
    constant's own docblock, sees a wrapped grid and follows the inference
    removes or flips the value, which is mutant 4 of `.claude/mutate-75-0.log`
    and the defect this release fixed.
  - **Goal**: carry the decision to the constant: say in `js/sculpt.js` that
    `horizontal` describes the walk rather than the layout, dating the
    superseded reading the way `syncFlyout` dates its own, and reword the
    assertion message in `test/sculpt.test.js` to match
  - **Settled**: the docblock on `FLYOUT_MENU_ORIENTATION` now opens with what
    the value describes - the walk, not the layout - dates the old reasoning to
    01.02.2027, says why a removal and a `vertical` are the same mistake, and
    points at `syncFlyout` for the widths and roles that were weighed. The
    assertion in `test/sculpt.test.js` says the same, and a mutant turning the
    value to `vertical` is caught by it.
  - From: UI/UX Override - the wedge under the wrapped menu
