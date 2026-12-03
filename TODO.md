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

- [ ] **Dock Label Column 2**: the two 19 character labels still read as two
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
  - From: Interactive Build Mode `->` Closing the Builder's Gaps
- [ ] `ctrl-holds-select`: Holding `Ctrl` on a canvas reaches Select without leaving the live tool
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
  - From: Interactive Build Mode `->` Editor Workflow
- [ ] `tool-hot-keys`: A key of its own for each tool on the palette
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
  - From: Interactive Build Mode `->` Editor Workflow
- [ ] **Starter worlds on SAVE / LOAD**: a STARTER WORLDS list on the SAVE /
  LOAD dock and the Settings environment rows, reading environment files
  shipped under `worlds/` - each with its name, a line saying what it is and a
  picture - and loading one as a file the pilot chose would load
  - The files are tracked, built and saved by the builder itself, and held by
    a test that reads every one through `readEnvironmentDocument` without a
    refusal.
  - After: A world's own settings
  - From: Interactive Build Mode `->` Starter Worlds

### UI/UX Override - A world's own conditions

#### Found Issues

- [ ] A settings row the world holds is not drawn any dimmer than one the
  pilot may still move
  - **Issue**: `holdWorldFields` marks `FOG DENSITY` and `WEATHER` locked
    while a world that names them is flown, and `syncSettingsEntries` writes
    `WORLD_CONDITION_NOTE` under each, so both carry `class="locked"` and the
    note `set by the world being flown`, and both refuse a press -
    `adjustSetting` returns null for either. They are not drawn held. The
    dim-when-held rule in `index.html` reads
    `#builder-settings-auto li.locked, #settings-start li.locked,
    #element-editor-menu li.locked { opacity: 0.6 }` - the three lists that
    could hold a row before this change - and these two rows are in
    `#settings-options`, which is not on it. Read in Chromium at 1400 x 900
    after flying a Blank Canvas world naming hour 6.5, dayTurns false,
    stormy, fog 1.5 and sea level 40: `getComputedStyle` gives `FOG DENSITY`
    and `WEATHER` an opacity of 1, the same as `ORBIT SWEEP` beside them,
    which the pilot may still step. The rows still carry their own chevrons,
    so the only thing saying they are held is the note, and a press on them
    is silent. The builder's own side is right - `.dock-row.locked` dims the
    WORLD section's value rows, and the five with their switch off read
    visibly grey against the two switched on.
  - **Goal**: add `#settings-options li.locked` to that rule in `index.html`,
    beside the three already on it, so a row the world holds reads the way a
    row a start point holds already does. The comment over the rule names
    "a box another setting is holding on", which covers this case as written
    and needs no change. Hold it with a test in `test/page.test.js`, which
    already reads `index.html` as text and asserts a rule exists for a given
    id: assert the dim rule's selector list names every list that can carry a
    held row, `#settings-options` among them, so the next list to gain one is
    caught rather than shipped undimmed.
  - From: UI/UX Override - A world's own conditions
- [ ] A paste handed a point as a list is taken rather than refused, and lands
  where the copy was taken from
  - **Issue**: `js/build-mode.js:1153`, the guard in `pasteClipboard`, reads
    `if (!Array.isArray(point) && !(Number.isFinite(point?.x) &&
    Number.isFinite(point?.z))) return 0;`. The first clause is the wrong way
    round: a list is refused only when it is *also* not an `{ x, z }`, which
    it never is, so `pasteClipboard(state, [1200, -400], ...)` passes the
    guard. `point.x` is then undefined, `dx` and `dz` are `NaN`, and
    `dragSelection` reads them back through `Number(drag.ground?.dx) || 0`, so
    the paste goes down at the middle the copy was taken from and reports its
    count as though it had landed under the pointer. Run against the modules:
    a peak copied at `x: 100, z: -200` and pasted with `[1200, -400]` returns
    1 and keeps `{ kind: 'disc', x: 100, z: -200, radius: 600 }`. Nothing on
    the page reaches it - `pasteSelection` in `js/main.js` hands over
    `{ x, z }`, and `pickCanvasPoint` answers in that shape - so this is the
    guard being wrong rather than a paste being wrong today. It matters because
    `[x, z]` is the shape this repository carries a point in everywhere else:
    `state.start.at` is a pair, `config.at` is a pair, and the next caller to
    hand one over is refused by nothing.
  - **Goal**: `if (Array.isArray(point) || !(Number.isFinite(point?.x) &&
    Number.isFinite(point?.z))) return 0;`, so a list is refused by name, which
    is what the clause was written to do. Decide whether it should instead be
    *read* - `[x, z]` taken as a point, the way `placeStartPoint` in
    `js/start-point.js` takes its `at` - and say which in the comment over the
    guard, since a point in two shapes
    with one refused is the reading a later caller will get wrong again. Hold
    it in `test/multi-select.test.js`, beside `and nowhere is no point`, which
    already pins `pasteClipboard(state, null)` at 0.
  - From: UI/UX Override - A world's own conditions
- [ ] `Sky.setDay`'s docstring claims a guard that is not in it
  - **Issue**: `js/sky.js:152` reads "Nothing changes for a day already on that
    pair, so a setting applied for any other reason does not put the sun back
    where the world started." `setDay` has no such test: it runs
    `this.cycle = createDayNight({ length: ..., phase })` every call, so a
    second call with the pair it is already on puts the phase back to the
    `phase` it is handed. Handed `this.cycle.phase`, as the default does, that
    is a no-op; handed the pair a world named, as `applyWorldDay` in
    `js/main.js` hands it, it rewinds the day to the world's own hour however
    far the flight has flown. The guard the sentence describes is
    `applyWorldDay`'s `if (this.worldDay === key) return;`, in the caller and
    not here, and `setDay` names neither it nor the caller. A reader given this
    docstring has been told the method is safe to call on every settings
    change, which is the one thing `applyWorldDay` exists to stop.
  - **Goal**: say what `setDay` does - sets the pair, every call - and name
    where the once-per-world reading lives, so the two accounts are one
    sentence apart rather than contradicting. Nothing in the code has to move:
    the guard is in the right place, because only the caller knows which world
    is being flown. Comment text in `js/sky.js` only, and no assertion to add.
  - From: UI/UX Override - A world's own conditions
- [ ] The reason a pick carries no `DUPLICATE` is one the code contradicts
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
  - From: UI/UX Override - A world's own conditions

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
mouse, was queued into `## Current` on 12.03.2026, so the section is empty
until the next turn that closes leaves something in it.

### Editor Workflow

The habits every game engine's level editor shares, which the builder still
lacks. All six are built: undo and redo, the outliner, snapping, framing the
selection, and - on 12.03.2026 - selecting more than one and duplicating,
copying and pasting. The two that came from this repository's feedback inbox
on 11.21.2026, the ways a tool is reached without pointing at it, were queued
into `## Current` on 12.03.2026, so the section is empty.

### Sculpt Environment

Shaping the ground by brush and by shape, the way a game engine's landscape
tools do. Every stroke is a placement like the rest - a tool, a path or a
region, and a brush - replayed in order over the ground, so a sculpted world is
still a description generated by algorithm and repeated on every tile. The first
three items build the tool group, its brush and its rows in the dock, and every
tool after them needs all three; the tools are in the order they are most used.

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
- [ ] **Sculpt rows in the dock**: the brush's rows under the tool cards, then
  the chosen tool's own, generated from ranges as every panel's are and gated
  with `when`; and a stroke picked by Select showing the rows it was made with,
  so stepping one sculpts the ground under it again
  - After: The sculpt brush
- [ ] **Raise and lower**: the brush lifts the ground it passes over by its
  strength, and lowers it with `Ctrl` held - the tool the others are measured
  against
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
that reads the shipped files was queued into `## Current` the same day - both
ahead of the sculpt tools the three worlds themselves are laid with, being the
file and the dock rather than content. The three worlds below wait on those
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

> 468 earlier items in `TODO-archive.md`, newest last.

- [x] The docstring over the two label column tests still counts six wrapped
  labels where this turn settled eight
  - **Issue**: `test/page.test.js:4389`, in the docstring that heads both `the
    dock's label column is what the stylesheet leaves it, under a mouse and
    under a finger` and `every label the dock can write fits the column a
    finger is given`, reads "The comment over the coarse `.dock-row` claimed
    the label column was wide enough while six labels wrapped in it". Six is
    the figure this turn replaced in that very comment. The walk finds eight
    labels over the 114 px column - `BUILDING HEIGHT MIN` and `MAX` at 19
    characters and 144.44 px, and `GIRTH RANGE MIN`, `DUNE HEIGHT MIN` and
    `TREE HEIGHT MIN` with their `MAX` at 15 and 114.03 px - which is
    reproduced by running `dockLabels()` and filtering on
    `text.length * 7.602 > 114`. The docstring sits four lines above the test
    the turn added six assertions to, so it is what a reader of those
    assertions reads first, and it is now the only place in the file saying
    six.
  - **Goal**: eight, matching the comment over the coarse `.dock-row` in
    `index.html` that this turn rewrote - or six named as the reading of a
    canvas with no desert on it, the way that comment now names it. Nothing
    else in the docstring is wrong and no code changes.
  - **Settled**: eight, not six named as a narrower reading. The docstring at
    `test/page.test.js:4389` now says "eight labels wrapped in it", which is the
    figure the comment over the coarse `.dock-row` in `index.html` already
    carried after `1.0.0-alpha.1.67.5` rewrote it, so the two agree and nothing
    the code or the suite says gives six as that count. The `CHANGELOG.md` note
    for `1.0.0-alpha.1.67.4` still enumerates six - "Six of them read as two
    lines in the 114 px column" - and is left as written: a released entry
    records what was said then, and `1.0.0-alpha.1.67.5` is where the
    correction is. Reproduced by running the test's own `dockLabels()` walk
    over the 69 labels it finds and filtering on
    `text.length * 7.602 > 114`: eight clear the 114 px column - `BUILDING
    HEIGHT MIN` and `MAX` at 19 characters and 144.44 px, and `GIRTH RANGE`,
    `DUNE HEIGHT` and `TREE HEIGHT` with their own `MIN` and `MAX` at 15 and
    114.03 px - and two clear the 130 px column, which is the older half of the
    defect the comment was written against. Comment text only: no assertion
    moved and no code changed.
  - From: Code Review Override - the label column tests' own account of
    themselves
- [x] Two comments the turn added say nothing read the controls' floor, which
  a test has matched since 1.0.0-alpha.1.67.3
  - **Issue**: `test/page.test.js:4459` reads "until this read it, no test
    read the label's line, the floor the controls stand on, or the gap
    between them", and `test/page.test.js:4438` says the field's column "was
    the one declaration of this change nothing here read". Both are wrong
    about the suite. `every answer the dock offers a finger is on the 32px
    floor, in one block`, added at `1.0.0-alpha.1.67.3`, matches the coarse
    block's `.dock-step, .dock-pick` rule with its `min-height: 32px` written
    out, so the floor is held: move it to `30px` and that test fails
    alongside the new one, where dropping `row-gap: 0` or moving the label's
    `line-height` off 13 fails the new one alone. Three declarations of
    `1.0.0-alpha.1.67.4` went unread by this test rather than one - the
    field's column, the label's line and the row gap - which the sentence at
    4459 says itself, so the block contradicts itself twenty lines apart. The
    release note carried the same claim and was corrected in place by this
    review, so only the two comments are left.
  - **Goal**: name the two that nothing read, `row-gap: 0` and the label's
    `line-height`, and say of the floor that a test already matched it and
    that what this one adds is the sum of the three. The sentence at 4438
    wants the field's column named as the one declaration whose *value*
    nothing read, or as one of the three, since the row's two were unread
    here as well.
  - **Settled**: both comments now name the three declarations of
    `1.0.0-alpha.1.67.4` and say which of them the suite already held. The block
    at `test/page.test.js:4459` names `row-gap: 0` and the label's
    `line-height` as the two nothing read, says the floor the controls stand on
    is already held by `every answer the dock offers a finger is on the 32px
    floor, in one block` added at `1.0.0-alpha.1.67.3`, and says what this test
    adds is the sum of the three. The sentence at `4438` was taken the second
    way the Goal offers: SAVE / LOAD's name field column is now one of the
    three rather than the one declaration nothing read, so the block no longer
    contradicts itself twenty lines apart. Each claim is held by a mutant over
    `index.html`, re-run against the pair of tests: the coarse `.dock-step`
    floor from `32px` to `30px` fails both, `row-gap: 0` to `4px` fails the
    label column test alone, and the label's `line-height: 13px` to `14px`
    fails it alone. `index.html` was restored after each and its SHA-256
    matches the copy taken beforehand. Comment text only: no assertion moved
    and no code changed.
  - From: Code Review Override - the label column tests' own account of
    themselves
- [x] **Settled Account**: The two items the 11-26-26 turn completed carry no
  `- **Settled**:` paragraph, so each archives with its defect and its goal and
  no record of what was done
  - **Issue**: `TODO.md:1213` and `TODO.md:1235`, the two items checked off
    under `## Complete`, hold `**Issue**`, `**Goal**` and `From:` and nothing
    else. Every other item in that section carries a nested
    `- **Settled**:` paragraph before its `- From:` line - 8 of 8 - and so do
    the last 20 items in `TODO-archive.md`, which is where these two go at the
    next roll of `recentsByNumber`. `.claude/skills/interactive-build-mode/SKILL.md:175`
    writes the shape out, and the turn's log records reading that skill for
    this work. `TODO-archive.md` is the project's per-item record, so an item
    archived without the paragraph leaves the `## [Unreleased]` changelog
    entry as the only account, and that entry is organized by sentence
    corrected rather than by item: nothing in the archive will say which of
    the two items the eight-label walk settled or which one the three mutants
    held.
  - **Goal**: add a `- **Settled**:` paragraph to each of the two, before its
    `- From:` line, saying what was decided - for the first, that the
    docstring takes eight to match the `.dock-row` comment, with the walk that
    reproduces it; for the second, that both comments name the three
    declarations of `1.0.0-alpha.1.67.4` and that the floor is the one a test
    already matched, with the three mutants that hold each claim. The turn's
    log, `%MCP_TODO_HOME%\logs\agent\pilot-matter-main-11-26-26.log`, carries
    both accounts. No code changes, and neither item is reopened or restated -
    they stay checked where they are.
  - **Settled**: a `- **Settled**:` paragraph added to each of the two, before
    its `- From:` line, so `## Complete` now runs 10 of 10 with one - 11 before
    the roll of `recentsByNumber` carried the oldest, which has one too, out to
    `TODO-archive.md`. Both were
    written from a fresh reading rather than from the log: the eight-label walk
    was re-run out of `dockLabels()` over the 69 labels it finds, returning the
    same eight over 114 px and two over 130 px, and the three mutants were
    re-applied to `index.html` against both tests, giving both failing for the
    floor and the label column test alone for the other two. The log's two
    accounts agree with that reading. Neither item was reopened, restated or
    unchecked, and no code changed - `test/page.test.js` and `index.html` are
    untouched, the latter restored to its prior SHA-256 after the mutants.
  - From: Code Review Override - the two items archived with no account of
    their own
- [x] **Settled Account 1**: the first of the two accounts closes by saying six
  is nowhere in the repository, where the comment it names keeps six three
  times on purpose
  - **Issue**: `TODO.md:1202`, the `- **Settled**:` paragraph this item wrote
    onto the docstring item, ends "so the two agree and six is nowhere in the
    repository". `grep -in six index.html` answers eight lines, and three of
    them are inside the very comment the sentence is agreeing with:
    `index.html:1980` "the last six of those, the three 15 character pairs,
    read as one line in the 130 it had", `1982` "widening caused six of the
    eight and uncovered two that were older than it", and `1983` "Six of the
    eight is what a canvas with no desert on it shows". A case sensitive grep
    answers six and misses the third, which is the one that states the reading
    outright. Those three are correct as written - six is the count the
    narrower reading gives, which is what `1.0.0-alpha.1.67.5` kept the word
    for - so the account is not describing a leftover to clear but denying a
    figure the repository holds deliberately. The turn's own changelog
    bullet says the opposite in the same breath, `CHANGELOG.md:23`: "The
    `.dock-row` comment still writes the word, where that release kept six of
    the eight as the reading of a canvas with no desert on it." Both were
    written this turn, so the per-item record and the release note disagree
    about the same file. The cost lands on the next reader of
    `TODO-archive.md`, which is where this paragraph goes at the next roll of
    `recentsByNumber`: a run that takes "six is nowhere" at its word and then
    greps `six` finds three in `index.html` and reads them as the defect the
    archive says was cleared, which is a rewrite of a comment that is already
    right - and the two turns before this one were spent on exactly that kind
    of churn.
  - **Goal**: narrow the clause to the claim the work actually settled, which
    is the docstring's own count - that the docstring and the `.dock-row`
    comment now both give eight as the number of labels that wrap, and that no
    place in the repository still gives six as that count. Leave the word six
    itself alone wherever it reads as the narrower canvas reading, in
    `index.html:1980-1983` and in the `## Complete` item at `TODO.md:1113` that
    quotes it. Edit the one clause only: the rest of that paragraph was checked
    against the tree this review and holds - the docstring at
    `test/page.test.js:4389` says "eight labels wrapped in it", and
    `dockLabels()` answers 69 labels with the same eight over 114 px and two
    over 130. The item stays checked where it is and nothing else in it is
    restated.
  - **Settled**: the clause alone, narrowed one step further than the
    **Goal** asked. The `- **Settled**:` paragraph on the docstring item now
    closes "so the two agree and nothing the code or the suite says gives six
    as that count", which is the docstring's own count and not a claim about
    the word. The **Goal**'s own wording, "no place in the repository still
    gives six as that count", is the same universal claim one size smaller and
    fails the same way: the `CHANGELOG.md` note for `1.0.0-alpha.1.67.4`
    enumerates six - "Six of them read as two lines in the 114 px column",
    naming the two 15 character pairs and the 19 character pair and missing
    `DUNE HEIGHT MIN` and `MAX`, which is the undercount
    `1.0.0-alpha.1.67.5` corrected. A dated entry keeps what it said, so the
    paragraph names it and leaves it rather than claiming the repository is
    clear of the figure. `index.html:1980-1983` still writes six three times as
    the reading a canvas with no desert on it gives, the `## Complete` item
    quoting it is as it was, the `CHANGELOG.md` bullet that said the comment
    keeps the word needed no correction because it was the half that was right,
    and the docstring item stays checked where it sits. Checked against the
    tree: the docstring at `test/page.test.js:4389` reads "eight labels wrapped
    in it", the coarse `.dock-row` comment at `index.html:1977` reads "Eight
    labels read as two lines in the 114 px column", and `grep -in six
    index.html` answers the same eight lines it did, three of them in that
    comment.
  - From: Code Review Override - the two items archived with no account of
    their own
- [x] The hand-off notification composed a count and left no line in the log,
  on the first morning the count existed
  - **Issue**: found by the agent note check *A folder's third skip no longer
    reads like its first, and the reconcile says what the day did*, which this
    run carried out and which fails on the third of its three readings. The
    first two hold exactly. From the 11-27-26 day log alone: `automateTodo:
    Linux loop start` at 09:54:24 and no `automate: working as` anywhere, which
    is a hand-off made and refused, and the reconcile's sentence says *"this is
    a hand-off refused, not a hand-off nobody made"*. Counted by hand from
    `logs\run-cost.tsv` and the day logs on disk: py_maze's last row is
    11-25-26 with `calls` 2 and `nonzero` 0, there is no row for 11-26-26 or
    11-27-26, and both of those dates have an `automateTodo-<date>.log` - two
    runs, and the sentence says *"py_maze has now gone 2 runs in a row with no
    turn, 11-26-26 onwards. It was last worked on 11-25-26"*. The third reading
    has nothing to compare against: `logs\automateTodo-11-28-26.log` holds no
    `automateTodo: notified` line naming py_maze at all, where
    `automateTodo-11-27-26.log` holds one at line 5. None of the three readers
    the check names is the fault - `runlog.mjs --handoff --date previous
    --streaks` answers `py_maze:2`, and `notify-message.mjs --handoff
    --unreached "py_maze" --reached "" --runs "py_maze:2"` answers "the folder
    the run before this one left to the other loop got no turn from either:
    py_maze (2 runs in a row now)", count included. Nor was the line attempted
    and lost: `reminder` is on PATH at `bin\reminder.bat`, so neither of
    `_tellPersonAutomateTodo`'s two warning branches in
    `cronjobs\automateTodo.bat` - the one for a missing `reminder` and the one
    for a send that failed - was taken, and both of those write a line of their
    own. What is left is the seam between composing the message and telling
    anybody: `_handoffTextAutomateTodo` came back empty in the wrapper this
    morning where the same call answers by hand, and an empty one returns
    silently at `if NOT DEFINED _handoffTextAutomateTodo goto:eof`, the line
    after the capture, `cronjobs\automateTodo.bat:1297`. The routine's own
    earlier exit at `:1294` is not the one taken - it returns only when
    `_unworkedFoldersAutomateTodo` and `_reachedFoldersAutomateTodo` are both
    empty, and `--unreached` answers `py_maze`. Nor is the guard one routine
    along, `if NOT DEFINED _tellTextAutomateTodo goto:eof` at `:1331`, which
    this path cannot reach: the `call :_tellPersonAutomateTodo` above it runs
    only when the text is defined. 11-27-26 evening is when `--runs` was added
    to that call, so today is the first morning the chain ran with it and the
    first morning it said nothing. The
    cost is the fault the whole mechanism exists for: py_maze has now gone two
    runs with no turn and nobody has been told once.
  - **Goal**: find why `_handoffTextAutomateTodo` is empty in the wrapper when
    the same invocation answers from a shell, and make the wrapper say
    something either way. The capture is the `FOR /F "usebackq delims="` over
    `notify-message.mjs --handoff` in `:_sendUnworkedHandoffAutomateTodo`, and
    the new argument is `--runs "%_handoffRunsAutomateTodo%"`; `2^>nul` on that
    call discards whatever the composer would have said about it, which is the
    first thing to take off while looking. Then close the silent path: an empty
    message where a folder was named is a fault in the notifier, not an
    ordinary morning, and it should write a warning line of its own rather than
    returning at `if NOT DEFINED _handoffTextAutomateTodo`, `:1297`, which is
    the guard an empty message reaches. Nothing in this repository is
    involved - the files are the automation tool's and the wrapper above it -
    so this item records the reading and what was eliminated for whoever works
    it, and applies no version here.
  - **Settled**: the premise was wrong and the fault was one routine further
    on. `_handoffTextAutomateTodo` is not empty: lifting
    `:_tellUnworkedHandoffAutomateTodo` out of `cronjobs\automateTodo.bat` and
    running it under `cmd.exe` answers the whole sentence, bracket included, so
    the `if NOT DEFINED _handoffTextAutomateTodo goto:eof` the issue named at
    `:1297` is never the line taken. `_tellBodyAutomateTodo` and
    `_tellSentAutomateTodo` are the empty ones, because
    `:_tellPersonAutomateTodo` returned before `where reminder` ran. Its
    dry-run branch was a parenthesized block holding
    `echo ... %_tellTextAutomateTodo%` unquoted, and cmd expands that value
    while it is still matching the block's brackets, so the `(3 runs in a row
    now)` that `--runs` added on 11-27-26 evening closed the block at its own
    `)` and left that branch's `goto:eof` outside it, taken on every path.
    `@echo on` renders it `if "" == "1" (echo ... 3 runs in a row now
    1>>"...log" )` followed by a bare `goto:eof`. Fixed by making each of the
    three branches that expand a message a label, so the text is only ever
    expanded at statement level where the same bracket is literal; the
    composer's stderr now joins the day log instead of `2^>nul`, which the
    **Goal** asked for first; and a folder named with no sentence composed
    writes a warning of its own rather than returning without a word. Seven
    cases in the tool's `tests/automate-todo-notify.test.mjs` lift the real
    routines by label and hold it, six failing against the wrapper as it stood
    this morning. No file in this repository was changed for it, and no version
    applies here.
  - From: Code Review Override - the morning the hand-off notification said
    nothing
- [x] The grade notification has the branch shape that lost the hand-off
  notification, and is safe only because a different composer strips brackets
  - **Issue**: found while settling *The hand-off notification composed a count
    and left no line in the log*, which is the same defect in the same file.
    `:_sendGradeMessageAutomateTodo` in `cronjobs\automateTodo.bat` expands
    `%_gradeMessageAutomateTodo%` unquoted inside two parenthesized blocks -
    the `"reminder" not found on PATH` branch and the `notified` branch of its
    send test. Its third block, the no-message branch, expands
    `%_gradeVerdictAutomateTodo%` and `%_gradeValueAutomateTodo%` instead, a
    verdict word and a number, so it is the same shape over values that cannot
    carry a bracket. A message holding `)` would end either of the two blocks
    at its own bracket, exactly as the hand-off sentence did. It has
    never lost a line, and the reason is not in this routine: `reminders.mjs`
    composes that message through `finish()`, which calls `sanitize()`, which
    strips `()` along with `"^|<>!` - so a bracket cannot reach the batch line.
    `notify-message.mjs`, which composes the hand-off sentence, has no such
    guard and only collapses newlines through `oneLine()`. So two composers
    feeding the same kind of batch line follow opposite conventions, and the
    grade path's correctness is a property of the other file. Not a live fault,
    which is why it was left alone rather than refactored on a working path in
    the same turn as the fix beside it.
  - **Goal**: decide which layer owns this, and make it one layer rather than
    two. Either give `:_sendGradeMessageAutomateTodo` the labels
    `:_tellPersonAutomateTodo` now has, so the wrapper is safe whatever a
    composer hands it and `sanitize()` is belt rather than braces; or make
    `notify-message.mjs` sanitize as `reminders.mjs` does, which costs the
    `(N runs in a row now)` brackets a reader now gets. The first is the
    recommendation: the wrapper is where the bracket does its damage, the
    hand-off fix already took that route, and it keeps the sentence readable.
    Whichever is chosen, say it once where the next person looks - a line in
    `notify-message.mjs` beside `oneLine()`. Nothing in this repository is
    involved; the files are the automation tool's and the wrapper above it, so
    this applies no version here.
  - **Settled**: the wrapper took the decision, which is the route the
    **Goal** recommended. The branches of `:_sendGradeMessageAutomateTodo` are
    labels now - the routine itself for the no-message branch,
    `:_haveGradeMessageAutomateTodo` for `"reminder" not found on PATH`, and
    `:_sendGradeBodyAutomateTodo` for the send - so no value is expanded while
    cmd is still matching a bracket, and `sanitize()` in `reminders.mjs` is
    belt rather than braces. The one line the **Goal** asked for sits beside
    `oneLine()` in `notify-message.mjs`: the wrapper owns cmd's
    metacharacters, a bracket is therefore safe to send, and no caller of that
    file should rely on a composer for it. The structural case *the grade
    routines expand no value of their own inside a block*, in the tool's
    `tests/automate-todo-notify.test.mjs`, names no line against the wrapper
    now, and the hand-off case beside it names none either. On the count the
    **Issue** above is right and was overtaken rather than mistaken, which the
    12-01-26 review of this item read the other way round. Run with that
    test's own algorithm, the copy at `cronjobs\.backups\automateTodo -
    11-30-26.bat`, which is the routine as it stood at 11-29-26 16:07 and so
    on the day this item was queued, has three of its bracketed blocks
    expanding a named value and the reading names three lines - the `notified`
    line among them, inside the `else (` of its send test - which is exactly
    what the **Issue** describes. What un-bracketed it was the 11-30-26
    rewrite that sent every message through `send-notify.bat`: it replaced
    that send test with three one-line
    `if "%_gradeSentAutomateTodo%"=="..."` tests, leaving two blocks and two
    offending lines, and that is the shape the fix met the next morning. Three
    lines on 11-29-26, two on 12-01-26 before 05:54, none after it. No file in
    this repository was changed for it, and no version applies here.
  - From: Code Review Override - the grade notification stands on its composer
- [x] The item the 12-01-26 turn archived carries no `- **Settled**:`
  paragraph, and the `**Issue**` it archives with names three parenthesized
  blocks where the routine had two
  - **Issue**: two faults in the same item, the last under `## Complete`.
    First, it holds `**Issue**`, `**Goal**` and `From:` and nothing else, where
    the other nine items in that section carry a nested `- **Settled**:`
    paragraph before their `- From:` line - 9 of 9 - as do the last items in
    `TODO-archive.md`. This is the defect the 11-26-26 review queued as *the
    two items archived with no account of their own*, settled on 11-27-26 and
    recurring here. Second, the `**Issue**` is wrong about the code it
    describes: it says the routine "expands `%_gradeMessageAutomateTodo%`
    unquoted inside two parenthesized blocks - the `"reminder" not found on
    PATH` branch and the `notified` branch of its send test", and calls the
    no-message branch "its third block". The routine as it stood held two
    blocks, not three, and one of them expanded the message: the no-message
    block expanded a verdict word and a number, the `errorlevel 1` block
    expanded the message, and the `notified` line was `if
    "%_gradeSentAutomateTodo%"=="1" >> ... echo ...` on one line, never
    bracketed and never at risk. The 12-01-26 account agrees with the routine
    rather than with the item: the structural reading names two offending
    lines, not three. `TODO-archive.md` is the project's per-item record, so a
    reader who finds this item there is told the pre-fix routine had a shape it
    never had, with no settle note anywhere to correct it.
  - **Goal**: add a `- **Settled**:` paragraph to the item, before its
    `- From:` line, and have that paragraph both account for the work and
    correct the count: the wrapper took the decision, the two blocks became
    three labels, and the claim of a third block and a bracketed `notified`
    branch was wrong. Leave the `**Issue**` and `**Goal**` as they are and
    leave the item checked - it is not reopened, restated or renamed, exactly
    as the 11-26-26 item asked. Two readings hold the correction without
    trusting any log: the pre-edit copy of `cronjobs\automateTodo.bat` inside
    the backup zip beside the tool's folder, `..tmp - FOR BACKUPING UP\Batch
    Files.zip`, whose 00:30 12-01-26 copy predates the 05:54 edit; and the
    tool's own `tests/automate-todo-notify.test.mjs`, whose structural case run
    against that copy names the two lines. No code changes, and nothing in this
    repository is involved beyond `TODO.md`, so this applies no version here.
  - **Settled**: the first fault is fixed as asked. The archived item carries a
    `- **Settled**:` paragraph before its `- From:` line now, its `**Issue**`
    and `**Goal**` untouched and its box still checked. The second is written
    the other way round, because the claim made about it here does not hold.
    The reading this **Goal** names is gone: the nightly backup overwrote
    `..tmp - FOR BACKUPING UP\Batch Files.zip` at 12-02-26 00:31, and its
    `cronjobs/automateTodo.bat` entry is now the 131,174 byte 12-01-26 05:54
    file the fix produced, so the 00:30 12-01-26 copy no longer exists. What
    survives is `cronjobs\.backups\automateTodo - 11-30-26.bat`, the routine as
    it stood at 11-29-26 16:07. Read with the structural test's own algorithm
    it names three lines, the `notified` line among them inside the `else (` of
    a bracketed send test, which is three blocks carrying an expansion and
    exactly what the `**Issue**` describes - two over the message and a third
    over a verdict word and a number. `git log -S` puts that `**Issue**` into
    `TODO.md` at `9f68f1f`, 11-29-26 06:19, with that wording and that count,
    and the commit's own message records the count being settled there. The
    11-30-26 rewrite that routed every message through `send-notify.bat` is
    what replaced the send test with one-line
    `if "%_gradeSentAutomateTodo%"=="..."` tests and left the two blocks the
    12-01-26 reading found. So the item was overtaken by a change made between
    its being queued and its being fixed, rather than wrong about the code, and
    the paragraph written into `## Complete` says that instead of the sentence
    this **Goal** asked for - which would have put a false account of the
    routine into the per-item record, the fault this chain exists to stop.
    Nothing in this repository changed beyond `TODO.md` and `CHANGELOG.md`, so
    no version applies here.
  - From: Code Review Override - the archived grade item has no account, and
    the one it has miscounts the blocks
- [x] **Select more than one**: `Shift+Click` adds a placement to the
  selection or takes it out, a drag on empty ground draws a marquee that
  selects what it reaches, and the gumball moves, turns and scales the
  selection about its middle as one
  - The dock shows the rows the selection's placements share, a change applied
    to each. Erase and the outliner act on the whole selection. Shift already
    places a road free under Insert City; the two never meet, since Select is
    its own tool.
  - After: The outliner
  - **Settled**: the selection is a list of committed indices beside the pick,
    `state.selected`, and the two are never both filled - a selection of one
    *is* the pick, so there is one description of what is selected rather than
    two that could disagree, and `selectedIndices` is where the two fields are
    read as one. `Shift+Click` toggles and a `Shift` drag marquees, the shifted
    left press having been free: the camera's table takes no shifted left press
    with Select. A marquee takes every placement whose screen square it
    overlaps, which is what lets a small one inside a mountain take it. The
    gumball is the Flat one less its blue arrow and its two ground arcs, moving,
    turning and scaling about the middle of the members' own middles, every
    write through `dragHandle` and the whole drag one step. The dock shows the
    ranges every member declares under the same name with the same declaration,
    read off the first member, written onto each; the outliner lights every
    selected row and either of its boxes on a selected row reaches them all.
  - From: Interactive Build Mode `->` Editor Workflow
- [x] **Duplicate, copy and paste**: `Alt` held while dragging the gumball
  leaves a copy behind, as engines' editors do; `Ctrl+C` and `Ctrl+V` copy the
  selection and paste it under the pointer; `Delete` takes the selection away
  - A copy is a new placement with an id of its own and its name numbered; a
    pasted road snaps as a placed one does.
  - After: Select more than one
  - **Settled**: a copy is a clone with a stream of its own and its name
    numbered one past the highest number any name on that stem already carries,
    in the new `js/build-clipboard.js`. `Alt` at a gumball press leaves copies
    where the originals stand and drags the originals off them; `Ctrl+C` and
    `Ctrl+V` use a clipboard of the canvas's own, pasting with the set's shape
    kept, a road snapped and the paste selected; `Delete` erases the selection
    as one step. The two combinations are declared as tables the control list
    reads, so it cannot describe a press the canvas does not answer to.
  - From: Interactive Build Mode `->` Editor Workflow
- [x] **A world's own settings**: a WORLD section of the SAVE / LOAD dock
  setting the time of day a world is flown at and whether the day turns, its
  weather, its fog and its sea level, written to the environment file and
  applied when it is flown
  - Today these come from the pilot's settings alone. A world naming one
    outranks the setting for that world, and the Settings screen says so on
    each row it overrides.
  - **Settled**: five conditions in the new `js/world-conditions.js` - the hour,
    whether the day turns, the weather, the fog and the sea level - each a
    switch and the value it gates, so a world names the ones it sets and leaves
    the rest. One switch over the whole section was rejected: a world wanting a
    storm would then be setting the fog at whatever its row happened to read.
    Four are settings of the flight, read through `flownDay`, `flownFog` and
    `flownWeather` and applied by `applyWorldConditions`; the sea level is
    ground, so `withSeaLevel` writes it into the world's own water and gives a
    world without a sea one - which is what makes the row mean something on
    Blank Canvas. They are carried in the file under `conditions`, named in the
    schema, kept with the build and stepped by the history, and the settings
    panel draws each row a flown world sets locked under its own note.
  - From: Interactive Build Mode `->` Starter Worlds
