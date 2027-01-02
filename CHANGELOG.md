# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> 72 earlier entries in `CHANGELOG-2026.md`, newest first.

## [1.0.0-alpha.1.74.3] - 2027-01-02

The two things the UI/UX reading of 1.74.2 found, both of them about the sculpt
menu the wrap had just placed. The menu now has a way out that a finger can
reach and that costs nothing, and the wedge that opens it answers its own press
again even where the menu is drawn over it. The placement 1.74.2 settled is
unmoved.

### Fixed

- **A press anywhere off the sculpt menu shuts it.** `Escape` was the only
  dismissal that cost nothing, and a phone has no `Escape` key. At 320 x 560
  with the menu open, a tap on bare canvas left it standing and so did a tap on
  the dock's head; the fold chevron only hid it, and it was open again as soon
  as the palette was unfolded; and each of the eight palette tiles still clear
  of the menu shut it by taking the live tool away from the group, so the way
  out cost the group a pilot was working in. The menu now takes the rule the
  selection popup has followed since it was written: a press off it shuts it,
  through a `document` `pointerdown` listener beside the popup's for everything
  off the canvas, and through `onCanvasPress` for the canvas itself - where the
  press is swallowed, so the tap that dismissed the menu is not also a stroke on
  the ground under it. Both menus are asked there with `|` rather than `||`,
  since either may be the one standing open. The wedge is excepted, being the
  toggle: a press on it would otherwise be shut by the listener and opened again
  by the click behind it, which is the one press that reads as doing nothing.
  The fold chevron now genuinely shuts the menu rather than hiding it, since the
  press that folds the palette is itself a press off the menu - so a menu folded
  away does not stand open again when the column is brought back.
- **A press on the wedge the menu covers is the wedge's again.** At 320 x 560
  the wrapped menu stands at `4,232` to `316,412` and the corner wedge that
  toggles it at `256,272` to `266,282`, inside that rectangle, so
  `document.elementFromPoint` at the wedge's own middle returned the menu's
  `pinch` tile: a finger that tapped the wedge to open the menu and tapped the
  same place to shut it got `pinch`, the menu closing as a tile press closes it
  and the live sculpt tool having gone from `raise` to `pinch` with nothing
  said. The placement is the one that keeps all fifteen tiles on the glass and
  is not being undone, and the wedge cannot be lifted over the menu either -
  `#build-palette` is itself `position: fixed` with a `z-index`, so it is a
  stacking context and nothing inside it can rise above a sibling of the
  column's without the whole column rising with it and covering the menu. So
  the press is given back to the wedge where it lands on it: a tile's click
  asks whether the wedge is in the stack under the point, and hands a press
  that is the wedge's to the toggle rather than choosing the tile drawn over
  it. Read from the stack rather than from the wedge's box, so a wedge the
  palette has folded away or scrolled out of reach answers for no press it is
  nowhere near; and only for a pointer's press, a tile reached with `Enter`
  carrying no point to read.
- **The orientation constant says what its value describes.** 1.74.2 decided
  that `aria-orientation` describes the walk rather than the layout and recorded
  it in `syncFlyout` and in its own release note, but not in the docblock on
  `FLYOUT_MENU_ORIENTATION` itself, which still read that the flyout is drawn as
  a row and says so. The flyout has not been a row at 320 since 1.74.1 wrapped
  it to five across and three down, so a reader taking the reasoning from the
  constant, seeing a wrapped grid and following the inference would take the
  value off or turn it to `vertical` - which is the same claim, `menu`
  defaulting to `vertical`, and the defect 1.74.2 was spent fixing. The docblock
  now carries the decision and dates the superseded reading the way `syncFlyout`
  dates its own, and the assertion that pins the value says the same thing.

Held in Node by two tests in `test/page.test.js` and the reworded message on one
in `test/sculpt.test.js`. `the sculpt menu is shut by a press anywhere off it,
its own toggle excepted` pins the listener whole - the canvas and the menu
passed over, the wedge excepted, and `closeSculptFlyout` the call that answers -
and the non-short-circuit `|` in `onCanvasPress`. `a press on the wedge the menu
covers is the wedge's, not the tile's drawn over it` pins the branch in
`drawFlyout`, the stack reading and the pointer test in `flyoutPressOnWedge`,
and the two `z-index` rules that make lifting the wedge the wrong answer. `the
arrows and Home and End walk the flyout's menu, wrapping at either end` now says
of `horizontal` that it describes the walk, which does not change with the wrap.
The nine mutants take the listener out, drop the wedge's exception, put the
canvas press back to the popup alone and then weaken its `|` to `||`, revert the
wedge branch, read the press off the wedge's box instead of the stack, drop the
pointer test, raise the palette column over the menu, and turn the value to
`vertical` - each caught by the test written for it and by the message that test
prints (`.claude/mutate-75-1.log`).

Settled in Chromium in 23 checks over eight sections
(`.claude/chromium-75-1.log`): at 320 x 560 the menu still 312 x 180 at `4,232`
with all fifteen tiles on the glass and answering a press at their middles and
`aria-orientation` reading `horizontal`; the wedge's middle tapped twice, which
lands on `pinch` and now shuts the menu with `raise` still live and the group
still `sculpt`; a tap on bare canvas at 316, 556 and a tap on the dock at 160,
430, each shutting it with the tool unchanged and no placement laid; `Escape`
still shutting it with the focus back on the group tile; a tap on `SMOOTH`
still choosing it; and at 1280 x 800 the menu at its 852 x 68 row, a click at
1100, 700 shutting it with nothing laid, and the wedge - clear of the menu at
that width - still opening and shutting it.

## [1.0.0-alpha.1.74.2] - 2027-01-01

The five things 1.74.1 left behind, four of them found by its own reviews and
the fifth the defect the wrap was queued against - that one had two independent
causes and is written below as both. The sculpt menu now survives
the window's width *changing* rather than only being opened at a width: a phone
turned on its side keeps every one of its fifteen tools on the glass, a menu
taller than the window scrolls rather than hanging its last line below it, and
the accessibility tree is told the same thing about the walk at every width.

### Fixed

- **A window whose size changes places the overlays again.** The resize
  listener moved the camera and the renderer and nothing else, so `syncOverlays`
  - and with it the `syncFlyout` that answers for the wrap - never ran when the
  thing it answers for happened. A phone at 320 x 560 with the menu open and
  turned to 560 x 320 kept the `top` of 232 written in portrait and ran 232 to
  356 in a 320 tall window, standing `HYDRAULIC`, `DUNES`, `HILLS`, `PLATEAU`,
  `COASTLINE` and `COPY GROUND` below the glass with `overflow-y` visible and
  nothing to scroll them into reach; narrowing 1280 to 320 with the menu open
  kept `left` at 178 and left eleven of the fifteen off the glass. Neither
  settled by itself - the pointer moved and a second and a half of idling
  changed nothing. The listener now calls `syncOverlays` after the camera and
  the renderer, which is what every other overlay-moving path already does and
  the order `syncFlyout` needs, reading a height back out of the laid-out page.
  Turned on its side the menu now reads 552 x 124 at a top of 192, two lines,
  every tile on the glass and every one answering a press.
- **The menu is measured without the `left` the last layout left on it.**
  `#build-flyout` is `position: fixed` with a `left` and no `right`, so it
  shrink-to-fits to `innerWidth - left`, and `syncFlyout` read `offsetWidth`
  with the previous layout's `left` still standing: the input was the output.
  A menu opened at 1280, shut, the window narrowed to 320 and opened again read
  146 wide and wrapped into eight lines of two where a page first opened at 320
  reads 312 and three lines of five, and `max-width: calc(100vw - 8px)` never
  bound. It did not settle either - six calls of `syncOverlays` by hand walked
  `left` 174, 170, 166, 162, 158, 154, four pixels a pass, each measuring the
  width the pass before it caused. The inline `left` is now cleared before the
  width is read and written back from it, which is the whole fix and is a matter
  of order rather than of arithmetic. The same six calls now read 4 every time.
- **A menu taller than the glass scrolls rather than hanging below it.** The
  wrap turned the problem through ninety degrees: three lines of five are 180
  tall and the top clamp pins the menu at 4, so 184 is the height below which
  the last line stood off the foot of the window, 170 and 140 leaving `DUNES`
  through `COPY GROUND` below it with `overflow-y` visible and nothing to scroll
  them into reach. The clamp cannot answer it - it holds the top on the glass
  and the overflow is past the foot. `#build-flyout` now carries a `max-height`
  of `calc(100vh - 8px)`, the same window less the same margin its `max-width`
  is held to, with `overflow-y: auto`. At 190 the menu still fits and nothing
  scrolls; at 170 and 140 it stands 162 and 132 tall inside the glass and the
  last tool is reachable once the menu is scrolled. The x axis is not scrolled
  even though one axis set to `auto` computes the other to `auto` as well: the
  wrap is what keeps the content inside `max-width`, so that bar has nothing to
  show.
- **The wrapped menu no longer tells the accessibility tree it is a column.**
  Taking `aria-orientation` off a menu the sheet had wrapped states nothing only
  where the role has no default, and `menu` defaults to `vertical` in ARIA: the
  tree reported `orientation: "vertical"` for a grid drawn five across and three
  down, which is the same claim the single row's `horizontal` was wrong about,
  turned through ninety degrees. There is no third value to state either -
  Chrome reports `vertical` for an explicit `aria-orientation="undefined"`
  exactly as it does for the attribute's absence - and the roles whose default
  is none, `grid`, `radiogroup` and `group`, would cost the tile's
  `aria-haspopup="menu"` and the `#build-popup` beside it their matching
  semantics. So the markup's value now stands at every width and `syncFlyout`
  writes none, because what it describes is the walk and the walk does not
  change with the wrap: all four arrows step one item in `BUILT_SCULPT_TOOLS`
  order at 320 as at 1280. `horizontal` is true of that walk, where `vertical`
  would promise `ArrowDown` reaches the tile beneath - five items on in a row of
  five - which is not what the key does.
- **The `EDGE` row's narrowest band is nothing, not 200.** Three comments
  written for 1.74.1 read the falloff bound's narrow case off a figure they
  called the narrowest band an `EDGE` row allows. `SCULPT_REGION.edge` is
  `scalar(0, 4000, 400)`, so its low is nothing: its press step reaches 100,
  its slider 1 and its typed field any value at all. The 200 is a 400 unit reach
  held to `FEATHER_SHARE`, which is the measurement's own case and not a floor
  the row imposes, and the three comments say so. What is below it is named
  rather than hidden: a bound of twice the straight ramp says nothing once the
  first sample sits half the band in or further - every band of 160 or less at
  an 80 unit sample - and what is down there is not a curve leaving the boundary
  vertically but a band narrower than the ground is sampled, where the first
  vertex inside the region is already past the inner ring and all four curves
  read a full weight and a hard edge alike. That is now a case in the test
  rather than a gap behind a figure.
- **A page assertion that passed by accident reads the code instead.** The
  keyboard walk was held by `assert.doesNotMatch(methodBody(mainSource,
  'flyoutMenuKey'), /offsetTop|row/i)`. Case-insensitively `row` is inside
  `arrow`, `narrow`, `throw`, `grow` and `browser`, so the assertion held only
  while no word in that method's body happened to carry one - the docblock that
  does say "all four arrows" sits just outside the slice `methodBody` takes,
  which begins at the opening brace - and a comment naming an arrow key or a
  browser would have turned a green suite red with nothing about the code
  changed. It also never read what its message claimed: which item a key reaches
  is `flyoutMenuStep`'s, in `js/sculpt.js`. It is now the hand-off itself -
  that `flyoutMenuKey` passes the key, the index and the count to that pure step
  - with a reading of the geometry a walk may not have, named as the properties
  themselves rather than as a word.

Held in Node by four tests and 9 mutants (`.claude/mutate-75-0.log`). `a window
whose size changed places the overlays again, and measures the menu without its
old left` pins the resize listener's whole body and the order of the clear, the
measurement and the write, the order being the whole of both causes. `a menu
taller than the glass scrolls rather than hanging its last line below it` reads
the sheet for the `max-height` and the overflow. `a row of tools wider than the
glass wraps onto as many lines as it needs` now asks that `syncFlyout` write no
orientation at all and that the walk be handed to `flyoutMenuStep` and read no
geometry. `no falloff leaves the boundary vertically: a dome has a slope at its
foot` gained the narrow case the corrected comment names: a 70 unit band, which
is narrower than the 80 unit sampling, read as a full weight under every curve.
The mutants take the `syncOverlays` call out of the listener, move the clear
after the measurement and drop it entirely, put the orientation's removal back,
drop the `max-height` and the overflow each on their own, give the walk a
geometry and take its hand-off away, and leave the weight unclamped above the
inner ring. One further reading is required to *pass* rather than to fail: a
comment naming an arrow, a browser, a narrowing and a row, written inside
`flyoutMenuKey`, leaves the suite green (`.claude/probe-75-0-accident.log`),
which is the accident the old assertion carried and the new one must not.

Settled in Chromium in 30 checks over five sections
(`.claude/chromium-75-0.log`, shots in `.claude/ui-shots/75-0/`): a phone turned
from 320 x 560 to 560 x 320 with the menu open, every tile on the glass and
answering a press at its middle either way; 1280 narrowed to 320 and widened
back, three lines and then the 852 x 68 row it opened at; a menu opened at 320
after a 1280 reading the same 312 and three lines as one first opened at 320,
with six calls of `syncOverlays` by hand settling rather than walking; the menu
at 190, 170 and 140 tall, fitting at the first and scrolled at the other two
with `COPY GROUND` reachable once it is; and Chrome's own accessibility tree
through CDP at both widths, reporting `"horizontal"`, fifteen `menuitemradio`
items and exactly one checked. What the
tree answers for an `aria-orientation="undefined"` and for each candidate role
was read separately (`.claude/probe-75-0-orientation.mjs`,
`probe-75-0-roles.mjs`), that being the question the orientation decision turned
on.

## [1.0.0-alpha.1.74.1] - 2026-12-31

Two things the UI/UX reading of 1.74.0 found, neither of them introduced by it.
The sculpt menu wraps onto as many lines as the glass leaves room for, so a
phone reaches all fifteen tools rather than five; and the `SPHERE` falloff is
eased at its foot, so a region drawn with it meets the ground along a slope
rather than with a wall.

### Fixed

- **The sculpt menu wraps instead of running off a narrow window.** One 48px
  tile per tool came to 852px at fifteen tools, and `syncFlyout`'s clamp can
  only choose where a row that wide starts: at 320 x 560 five tiles stood
  wholly inside the window, a press reached six, and the other ten - `SMUDGE`
  through `COPY GROUND` - could not be pressed at all, with the page's own
  scroll width at 320 and the menu's `overflow-x` visible, so nothing scrolled
  them into reach either. `#build-flyout` now carries `flex-wrap: wrap` and a
  `max-width` of `calc(100vw - 8px)` - the window less the 4px margin the clamp
  already keeps either side, so the wrap and the clamp agree about how much
  glass the menu may have. A phone gets five across and three down; every
  window from about 860px up draws the single row it always has. `syncFlyout`
  reads its height back after the wrap, the top clamp being what holds a
  three-line menu on a short window, and takes the `aria-orientation`
  `"horizontal"` off the menu while there is more than one line of it: a
  wrapped menu is no longer a row, and the markup should not say it is. The
  keyboard walk is unchanged - all four arrows and `Home`/`End` step one item
  in `BUILT_SCULPT_TOOLS` order, which is the honest answer for an item order
  with no rows in it, and inventing a grid walk over it was declined. Scrolling
  the row was the other shape open and was left: a horizontal scroller inside a
  canvas fights the canvas's own drag, and nothing on the row would say there
  is more of it. The row was already wider than a phone at thirteen tools, so
  this is not what 1.74.0 introduced - it is what making the flyout a menu left
  worth answering.
- **The `SPHERE` falloff lets the ground in along a slope.** It was the circle
  itself, `sqrt(u * (2 - u))`, whose gradient at the boundary is infinite: the
  curve left the edge vertically, so the first vertex inside the band already
  carried most of a region's depth with the vertex beside it carrying none. The
  ground is sampled every 80 units, so one Copy ground patch at `EDGE` 400 read
  `-149.9, -127.9, -81.9, 0` walking out of its middle - an 82 unit drop in one
  80 unit sample, a 45 degree wall running all the way round the region. Round
  the whole boundary the deepest such vertex stood 36% of the patch's own depth
  below the ground at `EDGE` 400 and 48% at 200, against 6% under `SMOOTH` and
  11% under `LINEAR`; widening the band softened it and never removed it,
  stopping helping entirely past 1600 because a feather is held to
  `FEATHER_SHARE` of the region's reach. It was the curve's rather than Copy
  ground's - `DUNES`, built long before it, read 58% at its own boundary under
  the same curve against 17% under `SMOOTH` - so every region tool carrying an
  `EDGE` row was affected, and the three banded through `SCULPT_BANDS` reach the
  curve the same way. `PROFILE_CURVES.sphere` is now `u * sqrt(2 - u)`: a dome
  of the same character, still 0 at the boundary and 1 at the inner ring, still
  standing above the straight ramp the whole way and flattening inward, with a
  gradient of `sqrt(2)` at the foot in place of an infinite one. The boundary
  wall now reads 26.8% of a region's own depth at an 800 reach against 60%
  before, and 13.8% at 1600 against 43.6%, the straight ramp's own 20% and 10%
  being what those are measured against. Easing the curve was preferred over
  the two other shapes open - leaving it and warning on the panel, and dropping
  `SPHERE` outright - because it is the curve for a region whose middle must
  not be feathered at all and `TIP` is not that curve. Every placement already
  written with `SPHERE`, in environment files included, reads a little
  shallower at its edge for this, which is the point of the change.

Held in Node by three tests and 9 mutants
(`.claude/mutate-73-7.log`). `no falloff leaves the boundary vertically: a dome
has a slope at its foot` is the new bound, and it is one a straight ramp
supplies rather than a figure written into the test: no sample may carry more
than twice the share the ramp gives it at the same point, asked of all four
curves at eight depths into the band and at the one sample a 200 unit band
gets. `every falloff lets the ground in along a
slope, the dome included` is the same question read through the field, at three
radii, as the share of a region's own depth the deepest vertex bordering
untouched ground stands at - the reading the Chromium check of 1.74.0 made,
cheaper and steadier in Node. `a row of tools wider than the glass wraps onto
as many lines as it needs` reads the sheet and `syncFlyout` as text, layout
being the whole of that defect. The mutants put the circle back (caught by all
three falloff tests), flatten the dome into the ramp and sink it under the ramp
(caught by the field reading, which the curve bound alone would not have), take
the curve's top away, drop `flex-wrap` and the `max-width` each on their own,
scroll the row rather than wrapping it, leave the wrapped menu claiming to be a
row, and drop the top clamp a three-line menu on a short window hangs off
without.

Settled in Chromium in 17 checks over two sections
(`.claude/chromium-73-7-phone.log`, `.claude/chromium-73-7-wide.log`): at
320 x 560 the menu reading 312 x 180 in three lines with all fifteen tiles'
squares inside the viewport, `elementFromPoint` at each tile's middle finding
that tile, `COPY GROUND` at the far end of the menu pressed with the pointer
and chosen, `aria-orientation` gone, and `Home` then `Enter` still walking and
choosing; and at 1280, 900 and 840 the row read either side of the width it
stops fitting at - 852 x 68 on one line still calling itself a row at the first
two, two lines and no orientation at the third. The falloff is pure and is read
in Node, where a browser would add a GPU and an hour and answer the same
number.

## [1.0.0-alpha.1.74.0] - 2026-12-30

The last two tools drawn with the region gesture, and the flyout made into the
menu its tile has said it is since 12.15.2026. Hydraulic erosion rains on a
region and lets the drops cut it; Copy ground lays the ground from somewhere
else on the canvas inside it, turned, mirrored and matched to the ground it
lands on. With them every tool `SCULPT_TOOLS` declares with the region gesture
works - fifteen of the group's twenty-three in all - and the tools after them
each bring a gesture of their own: a path, a line, a click or a pick.

### Added

- **Hydraulic erosion, which rains on a region and lets the drops cut it.**
  Five rows of its own over the region's four: `DROPS`, how many fall;
  `RUN`, how far one runs before it stops, in world units; `DEPTH`, how far
  the ground moves where the rain cuts deepest, on Noise's own bounds, the
  other figure in the group that is a weathering laid over the ground; and
  `SEDIMENT`, the share of what a drop has picked up that it lays down again
  as the ground flattens under it - at nothing the rain carries everything out
  of the region and the tool is incision alone, at the whole of it every grain
  cut from a slope is laid in the hollow the water stopped in. `SEED` says
  which rain. The rain is walked **once for the whole region** rather than
  asked again at every vertex, which is what keeps the costliest tool in the
  group inside a stroke's worth of time: each drop runs from vertex to
  steepest downhill neighbour over the field's own lattice, and every cut and
  every grain laid is gathered into one answer before a vertex is moved.
  `DROPS` and `RUN` between them bound the work - 2000 drops of an 8000 unit
  run is 200,000 readings of a field, which is the most a stroke can ask for.
  Every drop reads the ground **as it stood**, which is what `thermalGround`
  does and for the same reason: a drop that ran over the gullies the drops
  before it cut would make the answer depend on the order the rain fell in,
  and the order is nothing the seed promises to keep. Channels form without
  it, a path being steepest descent. `Ctrl` lays the whole answer the other
  way up and takes out exactly what the same stroke put in.
- **`DEPTH` is the answer's scale, measured against the cut the region
  keeps.** The run is worked in slopes - how far a vertex stands above its
  lowest neighbour over one sample of the ground, held at a 45 degree fall -
  and the answer is then scaled so the deepest cut anywhere in it is exactly
  the figure asked for. That is what lets the row mean what it says, where a
  figure for how much one drop takes at one step would be a figure nobody
  could read off the ground afterwards. The region's weight is in that
  reading, and has to be: the drops are drawn across the square the tiling put
  round the region, and a rectangle's square is measured round its diagonal,
  so rain falls a good way outside the ground the region weighs at all. Read
  against the raw answer instead, a steep piece of ground out there sets the
  scale for everything inside and the row quietly stops being the depth - 54.26
  units of cut where 60 was asked for, on the field the test for it is built
  on. The cost of scaling is stated rather than hidden: the scale is the
  region's own, so the same stroke over gentler ground cuts the same depth
  into it, and `DEPTH` reads as how pronounced the weathering is rather than
  as how much water fell.
- **`sculptRaindrops`, the pure half of the rain.** Where the rain fell is the
  seed's to say and is answered without a field, as `sculptHills` is: through
  the ground it moved the same question goes past a clipping by the region, a
  clipping by any selection and a sampling every 80 units, and the answer
  cannot tell rain drawn from the square apart from rain that all fell on one
  vertex. Where a drop *ran* is the ground's, and stays in the pass.
- **Copy ground, which lays the ground from somewhere else on the canvas.**
  `AWAY` and `HEADING` say where the ground is taken from - the heading read
  through `bearingToDirection`, the one pair in the project that turns a
  bearing into a direction over the ground, so a patch taken from 090 comes
  from the side a strip laid on 090 points along - and `TURN`, `MIRROR` and
  `MATCH` say how it is laid. **The drag draws where the ground is pasted**,
  and that way round for a reason: the band at a region's edge is what every
  region tool blends across, and the edge that wants blending is the patch's.
  A paste reads the ground as it stands at a weight of nothing, the copied
  ground at a weight of one, and eases between them across `EDGE`, so a patch
  is let into the ground round it rather than dropped on top of it with a step
  at its boundary. Drawn the other way, the band would feather the ground
  being read and nothing would say how the patch met what it landed in.
  `MIRROR` flips the patch across the line its own `TURN` leaves it on, so the
  two rows together reach a mirror across any line and neither says what the
  other says. `Ctrl` takes the ground from the opposite side of the patch,
  which is the quickest way to the other of a pair.
- **A patch reads the ground as it stood, and brings the colour with it.** The
  field is copied before a vertex is written, because a source overlapping the
  patch would otherwise read ground this pass had already laid: the vertices
  are walked a row at a time with x running fastest, so a source a few hundred
  units west is ground written a moment ago, and a ramp copied 400 units along
  itself came out dead level at -300 everywhere rather than as the ramp moved.
  The colour is copied with the height - a patch of dunes that arrived without
  its sand would be half a copy.
- **`MATCH`, on by default, brings the patch to the level of the ground under
  it**, so what is copied is the source's shape and not the height it stood
  at. The level is read at the middle of each through `regionLevel`, the one
  reading in the group for the height a region is measured from, so a pit's
  floor, a plateau's top and a patch's match cannot drift apart. What follows
  from that is worth knowing rather than discovering: a source pointed at the
  top of a hill arrives with that top at the height of the ground under the
  patch, the hill falling away below it. Pointing the source at the hill's
  foot is what lays the hill on the ground; `MATCH` turned off keeps the
  height it really stood at, which is what levels two sides of a valley to one
  another.

### Changed

- **The flyout is a menu rather than a group of toggle buttons.** The tile has
  carried `aria-haspopup="menu"` since 12.15.2026 while `#build-flyout` was a
  `role="group"` of `aria-pressed` buttons, so a reader told a menu opens from
  the tile found a group of toggles on the other side of the press. It is now
  `role="menu"` with `aria-orientation="horizontal"`, its tiles
  `menuitemradio` items carrying `aria-checked` - the sheet lighting the
  checked one by that state rather than by a pressed one - with a **roving tab
  stop** that opens on the tool in hand and then follows the focus, so `Tab`
  leaves the menu rather than walking it a tile at a time. The focus moves into
  the menu onto the tool in hand when it opens and back to the tile when it
  shuts, which is the half of `Escape` that a role cannot do; a pointer press
  gives the focus up before the flyout shuts, so a mouse leaves no ring behind
  on the palette's tile. The four arrows, `Home` and `End` walk it with a wrap
  at either end, and `Enter` or `Space` chooses the item under the focus -
  walking moves the focus and chooses nothing, which is the whole difference
  between `aria-checked` and focus. Nothing about the corner wedge, the long
  press, the pointer presses or the dock's group cards changed.
- **The menu's keys are read where the builder reads every other key.** Bound
  to the flyout element, which is where they were first written, they did
  nothing at all: every key this menu answers is one `isMenuControlKey` names,
  and the listener that reads those is a *capture* listener on the window that
  calls `onKeyDown` and then stops the event on its way down. So no arrow ever
  reached a `keydown` on the flyout, and `Enter` never reached the button under
  the focus to click it. `flyoutMenuKey` is read from `onBuilderKey` ahead of
  everything the canvas does with an arrow, which is the same rule `setupKeys`
  states for a menu over a flight. Only Chromium could have said so: in Node
  the listener is there and the handler is correct.
- **A held key is answered by the menu rather than turned away at its door.**
  Read as a one-shot first, `flyoutMenuKey` returned on `e.repeat` - and a key
  it returns on does not stop: `BUILD_MOVE_KEYS` names all four arrows as the
  canvas's own and `Home` is the key that puts the hold back, both read a few
  lines further down `onBuilderKey`, so every repeat of a held arrow fell
  through to the camera and the view slid behind the open menu for as long as
  the key was down. A repeat now walks the menu on, which is what a held arrow
  in a menu is for, and only the choosing is held to the press, being the
  one-shot of the three.
- **`regionMiddle` and `groundAt` are read through one function each.** The
  middle of the square a region reaches was `regionLevel`'s alone and is now
  its own helper, Copy ground measuring its patch and its source from the same
  point; and the reading that wraps a canvas point onto the repeat a field
  draws, which `regionLevel` had inline, is `groundAt` - a patch's source
  stands `AWAY` units off and may be further out still, so a reading that did
  not wrap would answer sea level for ground the canvas has.
- **The region door's built guard refuses nothing it did not already.** With
  every region-gesture tool built, the only ids left to reach
  `laySculptRegion` with are drawn by some other gesture, and `sculptRegion`
  answers null for each of them two lines further down. The guard stays as the
  door's own question - the next region tool declared arrives unbuilt - and
  both the code and its test now say so rather than leaving a reader to
  measure it.

Held in Node by 2,907 tests, 10 of them new: Hydraulic erosion's rows and the
bounds the two costly ones carry; the rain cutting the slopes it runs down and
laying what it carries in the hollows, moving nothing at all on ground with no
fall in it, scaling to the depth asked for at a figure and at half the
strength, raising nothing at a sediment of nothing and more of the ground the
more of it settles, repeating on its seed, differing on another and inverting
exactly; the depth measured against the cut the region keeps rather than the
deepest the rain made anywhere, on a field whose steepest ground stands just
outside the region; the drops drawn across the square, spread rather than
stacked, whole in number and empty for a square with no room in it; Copy
ground's rows; a patch taking the ground from `AWAY` units off along its
heading and leaving the source where it was, at a strength and at half of one,
with the colour travelling with it and `Ctrl` reading the other side; a patch
turned, flipped and matched to the ground it lands on; a patch whose source
overlaps it reading the ground as it stood rather than the ground it has laid;
and the four arrows, `Home` and `End` walking the menu with a wrap at either
end and answering nothing else - in `test/sculpt.test.js`; with the two marks
and the drawn list in `test/build-art.test.js`, and the menu's roles, its
roving stop, its focus both ways and where its keys are read pinned in
`test/page.test.js`. A mutation run of 23 mutants caught all 23, each
named by the test written for it (`.claude/mutate-73-6.log`).

Three of the readings above exist because the mutants were run rather than
reasoned about. The weighted reading of the rain's deepest cut and the copy's
snapshot of the ground both survived every assertion first written for them -
the first because a rectangle's drops happened to cut deepest inside the region
on the field that test used, the second because no test had a source
overlapping its patch - and a field was built for each, a steep cone standing
just outside the region and a ramp copied 400 units along itself. The third was
found by the run itself and is the one no amount of reading would have caught:
the sign of the turn. A ridge is symmetrical about both of its own axes, so a
quarter turn one way and a quarter turn the other lay it identically, and the
mutant that swapped the sign passed a test whose name says the patch is turned.
A wedge with a long side and a short one is what tells them apart, and it is
the same figure the mirror is read off. The first pass is kept as
`.claude/mutate-73-6-first.log`: it caught 22 of 24.

The one mutant dropped between the two passes took out the guard against
dividing the depth by a cut of nothing, and it was dropped because the guard
cannot be reached - a drop that moves at all cuts at its first step, and one
that cannot move carries nothing to lay, so an answer with anything in it
always carries a cut. There is no test to write for it, so it is written as
arithmetic rather than as a dead `return`, and says in as many words that it is
there for the day the two loops above it change.

Settled in Chromium in 49 checks over four sections
(`.claude/chromium-73-6.log`): the page's own accessibility tree reading the
flyout as a horizontal menu named `Sculpt tools` with fifteen `menuitemradio`
items, exactly one of them checked, none of them a pressed toggle and nothing
left reading as the group it was; one tab stop between them, opening on the
tool in hand with the focus on it; the arrows stepping from item to item and
back, `End` reaching Copy ground, `Home` reaching Raise and lower and
`ArrowLeft` wrapping round the start, with the tool in hand unmoved by any of
it and the tab stop following the focus; `Enter` choosing the item under the
focus and shutting the menu with the focus back on the tile; `Escape` shutting
it the same way without also leaving the canvas; a pointer press choosing and
giving the focus up rather than ringing the tile; both new marks drawing the
palette's white tile with a figure over it, and the row of fifteen standing
852px wide inside a 1280px window; each tool's panel drawing every row it
declares, headed `REGION` over the shared four, and a drag laying a region of
its own with its figures written onto it; and both tools moving the ground of a
world that has relief in it, Highlands, which a blank canvas has none of - the
one reading a flat canvas cannot give, Hydraulic erosion correctly moving
nothing on ground with no fall in it.

The held arrow is a reading of its own, in 8 checks
(`.claude/code-review-73-6.mjs`), because Playwright sends no autorepeat: a
held key is one keydown to it, so every check above read the menu's keys as
single presses and the repeats went unmeasured. The repeat is dispatched at
the item the focus is on, which is where a real keydown lands, and the reading
is the menu walking on while `buildKeys` stays empty and the camera target
stands where the menu was opened over it.

## [1.0.0-alpha.1.73.5] - 2026-12-29

The three readings of the blank tile ask one helper the same question. 1.73.4
closed the third direction with two assertions that disagreed about what paints:
`paintedOutsideAnyGroup` honoured a set of seven element names, and the ancestry
assertion honoured no set at all - it stripped `<g ...>` opens and asked for
whitespace, so anything else written in the tile's ancestry read as paint. SVG
paints nothing with about twenty elements rather than seven, both exporters
write `<clipPath>` today, and Illustrator writes `<title>` when object names are
included, so the input is a re-export rather than a hypothetical. No mark in the
folder writes one, so the suite was green either way; what it would have done is
fail a correct drawing with a message sending the next run to look for a figure
under the white square that was never there. Nothing in the artwork moved and no
test was added: the work is reach and wording inside one helper.

### Changed

- **What paints nothing is read as a subtree, not as a list of names.**
  `PAINTS_NOTHING_WHOLE` in `test/build-art.test.js` names the definition
  containers - `defs`, `clipPath`, `mask`, `pattern`, `marker`, `symbol`,
  `filter`, `linearGradient` and `radialGradient` - and the descriptive ones -
  `title`, `desc`, `metadata`, `style` and `script` - and `subtreeEnd` skips
  each to its own close tag, which takes its children with it. A `<stop>` inside
  a gradient, an `<feGaussianBlur>` inside a `<filter>` and an `<rdf:RDF>`
  inside `<metadata>` therefore paint nothing where they are written without any
  of them being named, which is the half a list of names cannot reach: the
  children outnumber the containers and arrive with whatever the exporter is
  asked to write. The close is found by counting that name's own opens and
  closes rather than by the first close in the stretch, because a container
  nested inside one of its own name closes first - a `<pattern>` inside a
  `<pattern>` - and ending the skip there would hand the outer container's
  remaining children back to the walk as paint. `svg` is the one element skipped
  without its children, because its children are the drawing.
- **One walk, asked three times.** `paints(slice, { outside })` replaces
  `paintedOutsideAnyGroup` and answers all three readings of the tile's order.
  `outside: true` counts only what paints with no group open, which is what a
  closed decorative group before the tile's ancestry is allowed to do;
  `outside: false` counts every depth, which is what the tile's own ancestry and
  the rect's own group are held to. The ancestry assertion's `<g>` strip is gone
  and the group assertion's `trim()` with it - the third reading carried the
  same false positive one level further in, and a `<title>` written directly
  above the rect on a mark drawn here lands in both of them, a mark drawn here
  having one group level where a copied mark has two. All three now report what
  paints and where it starts, in one wording.
- **Generalised rather than inverted a third time.** The alternative was to go
  back to naming what *paints*, which is where 1.73.2 stood and what every
  release since has moved away from. It was not taken: a list of figure elements
  grows with the artwork, as `<line>` and `<polyline>` showed, while this one
  grows only if SVG gains a container, and a container's children never have to
  be named at all. The premise that the set of things painting nothing is
  "closed by the format" is withdrawn with it. What the format closes is the
  *shape* - a definition paints where something points at it and never where it
  is written - and any set of names is a reading of that shape rather than the
  thing itself. The helper's docstrings and the trap paragraph in the builder
  skill say so, and say that no wording in the file should be read as promising
  a list of names cannot go stale.

Held in Node by 2,897 tests, the same count as the three releases before it: the
work is one helper the suite already called 28 times, and no mark in the folder
moved. A mutation run of 14 answered as it should
(`.claude/mutate-73-5.log`), ten required to pass and four required to be
caught. The three the review measured are the reason for the release and each is
run down both exporters, `sculpt-raise.svg` drawn here and `snow.svg` copied: a
`<clipPath>` and a `<linearGradient>` written after `</defs>` at the top level,
and a `<title>` written into the tile's ancestry. The `<title>` on
`sculpt-raise.svg` is the one that reached the third assertion - a mark drawn
here has one group level, so its ancestry and the rect's own group are the same
stretch of the drawing, and the reading that had to widen was the one 1.73.4
left alone. Passing beside them: 1.73.4's own two, a second closed decorative
group before the tile's ancestry and a `<clipPath>` inside `<defs>`; six more
definition containers written together at the top level, `<mask>`, `<pattern>`,
`<marker>`, `<symbol>`, `<filter>` and `<radialGradient>` each with a child of
its own; and a `<desc>` with a `<metadata>` holding RDF in the ancestry. That
measures twelve of the fourteen names rather than the set entire. `<style>` and
`<script>` are the two left reasoned, and the 28 marks do not reach them either:
both exporters write their `<style>` inside `<defs>`, where the subtree skip
takes it before the name is ever read, and neither writes a `<script>` at all.
Caught: the four lifts from `.claude/mutate-73-4.mjs`, carried word for word
with the test name and the message each must still fail with, so the widening
cost the reading none of its teeth. Every mutated file was restored from a byte
copy, the restore checked, the copy removed, and `git diff -- assets/` left
empty. The review that followed measured two more shapes the run had not
(`.claude/code-review-73-5-suite.log`): a `<pattern>` nested in a `<pattern>`
at the top level, which failed a correct drawing until `subtreeEnd` counted the
nesting, and a self-closing `<g/>` ahead of a lifted figure, which is still
caught - `outermostGroup` counts a `<g/>` as an open too, so the tag becomes the
foot of the ancestry and the every-depth reading reaches the figure there.

The limit this leaves is written into the helper rather than left to be found: a
paints-nothing container that opens in a stretch of the drawing and does not
close in it takes the rest of that stretch with it, so a figure written after an
unclosed `<defs>` would go unreported. That is malformed markup neither exporter
writes, and reporting it as paint would be the wrong message for it, but it is a
hole and not a guarantee. It is the only one the walk has: a nested container
and a close tag written with a space before its `>` are both answered where the
subtree ends.

## [1.0.0-alpha.1.73.4] - 2026-12-28

The blank tile is reached from three directions and the palette's check now
covers all three. 1.73.3 closed two of them for the whole folder and said so:
its own note recorded that the figure search it dropped had held a third
direction the group reading cannot see, and queued that remainder rather than
claiming it. This is the remainder. A figure lifted clear of the rect's groups
and written *ahead* of them paints before the white square and is covered by
it, while both of 1.73.3's readings pass untouched - the group above the rect is
still empty, and the group still paints over it. Nothing in the artwork moved;
the work is reach and wording inside one helper.

### Changed

- **Everything a drawing paints before its tile has to sit in a group it has
  closed again.** `assertTheTile` in `test/build-art.test.js` takes the third
  direction in two assertions. `outermostGroup` walks the `<g>` opens and closes
  before the `<rect id="button">` and returns the foot of its ancestry - every
  group opened earlier than that one the drawing has closed, by definition, so
  the rest of the reading needs only to ask how deep a thing is.
  `paintedOutsideAnyGroup` then reports everything painted above that tag
  outside any group and has to report nothing, and what stands between that tag
  and the rect has to be group open tags alone, which is what reaches a figure
  moved into the ancestry but above the group the rect sits in directly. All 28
  tiles pass unchanged.
- **The reading names what paints nothing, not what paints.** `PAINTS_NOTHING`
  is `svg`, `defs`, `title`, `desc`, `metadata`, `style` and `script`, with
  `<defs>` skipped whole because a `<path>` inside it is a definition something
  else points at; anything else written outside a group paints, whatever it is
  called. That is the half of 1.73.2's reading that went stale and could not be
  folded into 1.73.3: `FIGURE` named `path`, `circle`, `polygon` and `ellipse`,
  `snow.svg` draws its flake with `<line>` and `<polyline>`, and a list of
  figure elements grows with the artwork while the set of things that paint
  nothing is closed by the format. The seven named are the ones this folder's
  two exporters write today, not every one the format closes over: a
  `<clipPath>` or a gradient written outside `<defs>`, or a `<title>` inside
  the tile's own ancestry, is read as paint and fails a correct drawing. No
  mark in the folder writes one, so all 28 pass; closing the rest is queued.
- **A closed group's painting before the tile is still allowed, deliberately.**
  The eleven copied marks on the 31.13 exporter open with the dark panel they
  were cut out of, in a `<g id="Panel">` that closes before `<g id="buttons">`
  opens, and it belongs behind the tile. A figure that has been *moved* has no
  group of its own, or sits in one still open at the rect, and that is what the
  two assertions tell apart. The limit this leaves - a figure hidden inside a
  closed group ahead of the tile - is the price of holding those eleven, and is
  written into the helper's docstring alongside which assertion takes which of
  the three directions.

Held in Node by 2,897 tests, the same count as the two releases before it: the
work is two assertions inside a helper the suite already called 28 times, not a
test of its own. A mutation run of 6 answered as it should
(`.claude/mutate-73-4.log`), four caught and two required to pass. Caught: a
figure lifted out of its group and written ahead of it on `sculpt-raise.svg`,
drawn here, and the same lift on `snow.svg`, copied - each leaving the group's
other figures where they are, so the two older readings pass and only the new
one answers, which the run holds by naming the message and not only the test;
one arm of `snow.svg`'s flake moved into `<g id="buttons">` above the group the
rect sits in, the direction a nearest-group reading cannot see; and the lift on
`select.svg`, which the queued item named - its tile group holds one figure and
nothing else, so lifting it leaves the group with nothing to paint over its tile
and 1.73.3's *last thing its group draws* answers first, which the run records
as such rather than reporting only that something caught it. Passing: a second
closed decorative group before the tile's ancestry, the shape the copied marks'
own panel already has, and a `<clipPath>` holding a `<path>` inside `<defs>`.
Every mutated file was restored from a byte copy, the restore checked, and the
copy removed.

Nothing was settled in Chromium this release, and no drawing in the folder
changed. The reading that settled the scope was of the 28 tiles themselves:
where each rect's outermost enclosing group opens, and what the drawing paints
before that tag (`.claude/probe-73-4-before-group.mjs`, 28 tiles, 0 that the
new reading would fail).

## [1.0.0-alpha.1.73.3] - 2026-12-27

The ordering 1.73.2 added was asked of fourteen of the palette's twenty-eight
tiles, and the fourteen it left out are the ones it had just brought under the
square's geometry and fill. A copied mark's rect moved to the end of its group
paints the white square over the figure and passed the whole suite - the same
blank tile the two releases before it were queued for, reached from the one
direction still unguarded, on half the palette. The reason the release gave was
true as far as it went: the eleven copied marks on the older exporter's 31.13
tile open with the dark panel their tile was cut out of, whose border is a
`<path` drawn before the rect, so a search of the whole source for the first
figure fails those eleven correct drawings. What it missed is that the question
has a narrower form every tile in the folder answers.

### Changed

- **Where the square sits is asked of its own group, which lets all 28 answer
  it.** `assertTheTile` in `test/build-art.test.js` now finds the `<g ...>` the
  `<rect id="button">` is drawn directly inside and asserts the rect is the
  first thing in it, with only whitespace between the open tag and the rect, and
  that it is not the last - something of the group's is drawn over it. All 28
  tiles write it that way, the marks drawn here inside `<g id="sculpt-raise">`
  and the like and the copied ones inside `<g id="select-built-area">` and the
  like, while the panel that defeated the old reading sits in a sibling group
  entirely, behind the tile and correctly so. The nearest open tag before the
  rect is the enclosing one: a group that opened and closed again leaves its
  `</g>` above the rect, which is not whitespace, so the reading guards itself.
- **`assertDrawsTheTile` is gone, and with it the figure search it was built
  on.** It could not be folded in as written: `snow.svg` draws its flake with
  `<line>` and `<polyline>`, neither of which the pattern ever named, so the
  figure it found in that drawing was the Panel's border - before the rect - and
  a fold would have failed a correct mark. *Not the last thing its group draws*
  replaces it and holds two things the figure search did not: a tile whose
  figure is a line, and a tile shipped with no figure at all. It does not hold
  the one thing the figure search did hold, so the trade is a trade rather than
  a gain all round - a figure drawn *before* the rect's own group paints under
  the square as surely as one drawn after it, and a reading asked only about
  that group cannot see it. Measured both ways against the same drawing, a
  figure of `sculpt-raise.svg` lifted out of its group and written ahead of it:
  the reading that ships passes it, the one dropped caught it by name
  (`.claude/code-review-outside-group.log`). Telling that figure from the panel
  eleven correct marks draw before their group is a reading of its own, so it is
  queued rather than written here. Its two callers now ask `assertTheTile`
  directly.

### Fixed

- **The tile's width is no longer read off a `stroke-width`.**
  `/\bwidth="([\d.]+)"/` matched inside the hyphenated name, because `\b` sits
  between the `-` and the `w`, so a rect exported as `stroke-width=".5" ...
  width="30.13"` compared `.5` against the viewBox and failed with
  `tile fills its drawing across, leaving no navy gutter`, which names the one
  thing not wrong with it. `/(?<![-\w])width="/` reads the rect's own width.
  Nothing failed today - all 28 rects style themselves by class and write
  `width` fifth - but the attribute order is the artwork's to change and this
  checkout already carries marks from two exporters that differ in more than
  that. The pattern it replaced in 1.73.2, `/\bwidth="30\.13"/`, was immune
  because it matched a literal: the exposure arrived with the capture. `height`
  has no hyphenated counterpart in SVG, and `\bx=` cannot reach inside `rx=`
  because there is no boundary between two word characters, so `width` was the
  only one of the six the rect is read by - `x`, `y`, `width`, `height`, `rx`
  and `ry`.
- **A drawing with no `0 0 W H` viewBox says so.** `viewBoxSide` returns null
  for one, and `insetSide(null)` is `Number(null) - 1`, so the tile was compared
  against the string `"-1"` and reported as a navy gutter rather than as a
  drawing with no side to measure from. `a shipped drawing links nothing outside
  itself` asserts a viewBox exists but not its shape, so the two readings
  disagreed about what counts.

Held in Node by 2,897 tests, the same count as the release before it: the work
is reach and wording inside three assertions the suite already made, not a test
of its own. A mutation run of 5 answered as it should
(`.claude/mutate-73-3.log`), four caught and one required to pass: a copied
mark's square moved to the end of its group on each exporter, `select.svg` on
31.13 and `city.svg` on 31.1 - the second of which the old reading would pass
today, since marks on that exporter carry no panel; `sculpt-raise.svg` with the
three figures over its tile taken out, which is first and last at once; its
viewBox moved off the origin, checked on the new message and not only on the
test; and, passing, a tile that styles its stroke inline before its own width.
That last one says nothing unless the reading it was written for would have
failed it, so the old pattern was put back in a copy of the suite and run
against the same drawing: it failed with the navy gutter, having read `.5` as
the tile's width (`.claude/probe-73-3-width.log`). Every mutated file was
restored from a byte copy, the restore checked, and the copy removed.

Nothing was settled in Chromium this release. The reading that settled the
scope was of the drawings themselves: all 33 in the folder, where each rect's
nearest enclosing group opens and what stands between.

## [1.0.0-alpha.1.73.2] - 2026-12-26

The same white tile asked the two things the release before it left out: where
in the drawing the square sits, and whether the marks copied from the artwork
carry one at all. A square drawn last in its group paints *over* the figure it
is meant to sit under, which is the same blank tile a missing square gives,
arrived at from the other side - and every assertion 1.73.1 added passed it.
The fourteen copied marks, meanwhile, were held to a square viewBox and
nothing else, which is the very check that release was queued because a
tile-less mark passes. Both were found by the code review of 1.73.1 rather
than by a failure: all 28 tiles in the folder are correct today, and now 28 of
them say so.

### Added

- **The square is held to being under the figure.** `assertDrawsTheTile` in
  `test/build-art.test.js` searches a drawn mark's source for the first
  `<path`, `<circle`, `<polygon` or `<ellipse` and asserts the tile's own
  offset is below it, failing with the white square covering the figure it
  sits under. SVG paints in document order, so this is the whole of the
  difference between a tile and a blank. It is asked of the marks drawn here
  alone: eleven of the fourteen copied marks - the ones on the older
  exporter's 31.13 tile - open with the dark panel their tile was cut out of,
  whose border is a `<path` drawn before the rect, so the same assertion over
  the folder would fail on those eleven correct drawings.
- **And the copied marks are held to drawing it.** `assertTheTile`, which both
  kinds now share, finds the rect by the `id="button"` all 28 tiles carry
  across both of the artwork's exporters rather than by the `class="tile"`
  only the fourteen drawn here carry, and resolves its fill by reading the
  class off the rect and walking the drawing's own `<style>` for the last rule
  naming that class that names a fill. The cascade and the grouped selector
  lists both matter: `water.svg` fills its tile in `.cls-1,.cls-2{fill:#fff;}`
  and then names `.cls-2` again for the stroke alone, and `accept.svg` does
  the same the other way up, one exporter each. `every tool mark is drawn on
  the art's own square tile` now calls it for all fifteen non-bar tools - the
  fourteen copied marks and `sculpt.svg` - beside the viewBox assertion it
  already made. The two panels the lasso and Extrude cut their icons from, the
  folded tab and the two marks that are figures over white rather than tiles
  stay out of it, the last two still asserted to carry no square at all.

### Changed

- **A tile is sized by its own drawing rather than by a list of sizes.** The
  side is the viewBox's less the half unit inset on each side, so a drawing on
  `31.13` wants `30.13`, one on `31.1` wants `30.1`, and neither passes the
  other's figure - where the assertion it replaces pinned `width="30.13"` and
  would have had to allow both to reach the copied marks.

Held in Node by 2,897 tests, the whole of the new work going into the three
tests that already walked the art. A mutation run of 8 caught 8, each by the
test it names (`.claude/mutate-73-2.log`): the square moved to the end of its
group in `sculpt-raise.svg` and in `sculpt.svg`, once down each list the drawn
assertion is reached by; the square taken out of `select.svg`; its class in
`runway.svg` swapped for one the same drawing fills navy, the geometry
untouched; the tile dropped from the rule that fills it white in `water.svg`
and in `accept.svg`; `city.svg`'s square drawn to the other exporter's size;
and `extrude.svg`'s drawn from the corner rather than inset. 1.73.1's own run
of 10 was made again against the rewritten helper and still catches 10
(`.claude/mutate-73-1-again.log`). Every mutated file was restored from a byte
copy and the restore checked.

Nothing was settled in Chromium this release. The reading that found the two
gaps was of the drawings themselves - all 33 in the folder, where the rect
sits in each and what its class resolves to (`.claude/probe-73-2-tile.log`).

## [1.0.0-alpha.1.73.1] - 2026-12-25

The white tile under a drawn mark, held in Node. Every tile in the palette is
the artwork's own rounded square with a figure over it, and the fourteen tiles
among the sixteen marks drawn in the repository rather than copied from the
artwork have to draw that square themselves - a mark without one is a dark
figure on the column's dark navy, which reads as a tile that failed to load.
All fourteen carry it, and nothing in the suite said so: the five newest were
settled only by reading their rendered pixels in Chromium, which is a check
that runs when the UI/UX tester runs and at no other time.

### Added

- **A drawn mark is held to the palette's white tile.** `assertDrawsTheTile`
  in `test/build-art.test.js` reads the `<rect class="tile">` out of a mark's
  own source, holds its five attributes - `x=".5"`, `y=".5"`,
  `width="30.13"`, `height="30.13"`, `rx="2"` - and reads what the drawing's
  stylesheet fills `.tile` with, asserting `#fff`. It is asked off two lists
  rather than one, so a mark arriving either way is caught: per tool beside
  the viewBox assertion in `every built sculpt tool has its own mark in the
  repository`, which is what a tool joining `BUILT_SCULPT_TOOLS` passes
  through, and over `BUILDER_DRAWN` in a test of its own, which is what a file
  joining the copy-exempt list passes through. The second holds the two that
  are figures rather than tiles - the gear that opens the builder's settings,
  which sits on the white band across the head of the column, and the corner
  wedge that says a tile is a group, drawn in the corner of the group's own
  tile - to carrying no square at all, and holds all three of those names to
  still being on the list they are read off, so neither half of the rule can
  be satisfied by a name quietly leaving it. The marks copied from the artwork
  are left where they are: the exporter gives that same rect a numbered class
  of its own per file - `cls-2`, `cls-4`, `st6` and so on - rather than
  `.tile`, and `every tool mark is drawn on the art's own square tile` already
  holds every one of them to the square viewBox.

Held in Node by 2,897 tests, 1 of them new in `test/build-art.test.js`, with
the per-tool assertion added inside the test that already walks the built
sculpt tools. A mutation run of 10 mutants caught 10, each by the test it
names (`.claude/mutate-73-1.log`), and the mutants are in the art rather than
in a script because the art is what the assertions read: the square taken out
of a built tool's mark, seen once from each of the two lists; the square
filled the palette's navy and filled `none`; drawn short of the square, with
square corners, and from the corner rather than inset; the square taken out of
`sculpt.svg`, which no built tool's id reaches; and a square given to the
corner wedge and to the gear, which is the rule broken the other way. Every
mutated file was restored from a byte copy and the restore checked.

Nothing was settled in Chromium this release, which is the point of it: the
reading of rendered pixels that had been the only evidence - 38 to 57% of each
mark light against 4 to 8% navy - is now a Node assertion that runs on every
`npm test`.

## [1.0.0-alpha.1.73.0] - 2026-12-24

The sculpt group's second gesture and the five tools drawn with it: Dig, Hills,
Plateau, Dunes and Coastline. Every tool before them was a brush swept along a
path, and these are regions - the shape a drag spans, filled by one of four on
its own row, with a band at its edge the ground eases across. With them the
dock's four groups all hold something built for the first time, and the next
tools after them, Canyon and the paths, bring the third gesture.

### Added

- **A region gesture, drawn by a drag that spans one.** A press with a region
  tool is routed to the same shape machinery the lasso and Extrude draw with -
  `shapeFootprint` in `js/shapes.js`, one vocabulary offered by three modes
  that differ in what they do with the region - and `sculptRegion` writes the
  band and the falloff curve onto the figure it comes to, so the region a tool
  reads is the region its rows describe. The `SHAPE` row offers four of the ten
  shapes: ellipse, rectangle, free and triangle, the drag shapes that declare
  no fields of their own. A star's points and a rounded box's corners are
  fields, and a mode that offers them has to carry their rows - which a sculpt
  panel cannot, its subject being the tool and the dock having 136px of
  scrolling room at 320 x 560. Nothing is lost by it: the tile minds the lasso,
  so a star-shaped pit is a star lasso and a dig inside it, which reaches the
  other six as well. `Ctrl` at the press inverts the tool as it does a stroke's
  and a pen's pressure scales the strength the same way, while `Shift` is the
  drag's own square rather than the smoothing - a region has no path along
  which the smoothing is the arithmetic `Shift` reaches, and `Shift` on a drag
  already means "keep it square" everywhere else in the builder. It is the
  square once the drag is under way, as the lasso's is: a `Shift` held from the
  press is latched there by `squareInDrag` and squares nothing, so the control
  list carries the region's square as `Drag (Sculpt), then Shift` beside the
  smoothing's `Shift+Drag`.
- **A region tool's panel is the gesture's own rows, headed `REGION`.**
  `sculptRanges` answers the rows the live tool's gesture is drawn with rather
  than the brush and the tool's own, so `RADIUS` and `SPACING` are not on a
  region tool's panel and `SHAPE` and `EDGE` are not on a brush's. Both still
  declare the gate that says which gesture they belong to, which is what a
  reader of either row needs; until now the gate was the whole of it and the
  rows were drawn disabled, which nothing could observe because every built
  tool was a brush. Drawn disabled they would cost a region panel two of its
  rows and every sculpt placement two figures in its file that nothing reads.
  `[` and `]` step whichever of the two the live tool has - a brush's radius,
  a region's band - and `stepSculptBrush` reads the range off the tool rather
  than off the brush, so a bracket pointed at a row the tool has not got moves
  nothing rather than writing a figure the panel never offered.
- **Dig, cutting a region into a pit.** Four rows: `DEPTH`, how far the flat
  floor stands below the ground the pit was dug out of, on Raise and lower's
  own bounds; `SLOPE`, the wall's angle in degrees, 5 to 85; `WATER`; and the
  depth the water stands above the floor, gated on the switch. The wall **is**
  the region's band - the depth over the tangent of the slope - which is why
  Dig carries no `EDGE` row: two rows settle the wall between them, and a third
  naming the same band would be a third to disagree with them. A vertex is read
  at the distance in from the boundary its weight says it stands, so under the
  `linear` profile the wall is cut at exactly the angle asked for and under the
  other three it is that wall eased. It cuts and never fills, which is what
  keeps a pit dug across a gully from filling the gully in, and `Ctrl` raises
  the same profile as a flat-topped mound. The water is cut to the floor plus
  its own depth, held to the ground the pit was cut out of - a pit filled past
  its rim is full, not a dome of water standing proud - and written into the
  field's line where the pit reaches and nowhere else, as drawn water is. It is
  never written for an inverted dig: a line laid over a mound is a sheet
  propped in the air.
- **Hills, filling a region with rolling hills.** `COUNT`, `HEIGHT` and `WIDTH`
  as spans the hills are drawn from rather than as single figures, and `SEED`.
  Each hill is a smoothstep dome **added** to the ground rather than written
  over it, so a field of them laid on a slope rolls along the slope and they
  add where they overlap; lower and rounder than Mountain's one peak, which is
  the whole of what makes it a tool of its own. They are placed across the
  square the region's figure covers and clipped by the region's own weight, so
  one whose middle falls near the edge shows only the part of its skirt that is
  inside rather than the edge reading as a row of half domes cut off at a line.
  `Ctrl` sinks them into hollows of the same shape.
- **Plateau, raising a mesa or a shelf.** `HEIGHT`, `WALL`, `SCREE` and
  `APRON`, the share of the rise the talus at the wall's foot carries. Dig read
  the other way up with one more thing in it: the band is two slopes end to end,
  the scree's share of the rise over the tangent of its angle plus the rest of
  it over the wall's, so Plateau carries no `EDGE` row either. It raises and
  never cuts, which is the second reading the item asked for - a plateau drawn
  over a mountainside is a shelf on the mountain rather than a lid over it - and
  `Ctrl` sinks the same profile into a flat-bottomed basin. An `APRON` of
  nothing leaves a sheer-walled mesa.
- **Dunes, ridging a region across a wind.** `HEADING`, `APART`, `HEIGHT`,
  `WANDER` and `SEED` - a transverse dune field, the crests square to the wind.
  The heading is read through `bearingToDirection`, the one pair everything in
  the project that turns a bearing into a direction over the ground goes
  through, so a field laid on 090 lies the way a strip laid on 090 does. The
  crests are a cosine taken from nothing at the trough to the whole height at
  the crest, so the dunes sit on the ground rather than cutting into it, and
  `APART` is floored at two samples of the ground, under which a crest and the
  trough beside it fall between the same pair of vertices and the field draws
  flat whatever the height says. The wandering is the world's own fractal noise
  read **along** a crest rather than across it, so one crest leaves the straight
  line gradually along its length instead of breaking into dabs, and is held to
  half the spacing, which is as far as a crest can wander before it meets the
  one beside it. `Ctrl` cuts the same ridges into the ground instead.
- **Coastline, which makes an island one stroke.** `SEA`, `DEPTH` and `BEACH`,
  the band. It is the one pass that writes ground its region does not reach,
  and that is the tool rather than an oversight: what a coastline decides is
  which ground is land, so everything else on the tile is sea. One expression
  over the weight covers all three parts - the sea floor at a weight of
  nothing, the ground as it stands at a weight of one, and the beach between -
  which is what leaves no step anywhere in it, where a sea floor written apart
  from the beach would have one at the beach's outer edge. The water is cut to
  the sea's level wherever the ground ends up under it, sand is laid across the
  part of the band that is still above the water, and the water's own colour
  below it. `Ctrl` swaps the two, which is a lake rather than an island.
- **Three tools lay a surface as well as height.** Dig's water, Dunes' sand and
  Coastline's beach and sea are the first colours and the first water line the
  sculpt group writes, and only the surface each item names. A pit filled with
  water is one act, and asking for the water to be drawn afterwards is asking
  for the same region to be drawn twice. The colours are the palette's own, read
  off the `sand` and `water` elements rather than declared again, so a beach and
  a stroke of sand beside it are the same sand. Nothing in the group lays a
  *cover*: there is no density, no band and no second placement.

### Changed

- **The dock's card groups are four rather than two.** `CARVE` appears for the
  first time with Dig under it and `REGION` with Hills, Plateau and Coastline,
  so every group `SCULPT_GROUPS` declares now holds something built. Nothing in
  the panel changed for it beyond the shared section's heading, which reads
  `REGION` over a region tool's rows and `BRUSH` over a brush's.
- **A clip reaches a pass apart from the region's own weight.** `applySculpt`
  multiplied the selection into the weight and handed the product on, which is
  right for every tool whose subject is the ground inside its region. It is
  exactly wrong for Coastline: read off the product, ground a lasso cut away
  weighs nothing and is flooded, so the clip would say "flood here" where it
  means "leave this alone". The two now arrive apart and that pass reads them
  apart - gating on the selection and dividing it back out of the product, so
  the region's own weight is what the land is read from across the whole of a
  selection rather than only at its hard edge. A lasso declares no feather, so
  it takes the sampling's: a selection drawn inside the land carries a band
  where its weight is neither nothing nor the whole of it, and read off the
  product that band came back part land and part sea - land at 200 cut to
  149.90 and flooded where the sea stood over it. Every other pass reads the
  product, which is why it is still the product that is multiplied.
- **A region is redrawn when a row that is its shape is stepped.**
  `reshapeSculpt` answered only for a stroke, and now answers for a region too:
  the figure the drag made is kept and the band and the profile are written
  again from the rows as they stand, so stepping a pit's depth or its slope
  redraws the wall rather than leaving a deeper floor inside the old one. The
  shape row is not read there - a box that turned into an ellipse with no drag
  is a figure moving behind the pilot's back - so choosing another shape draws
  the next region with it. `sculptConfig` carries the tool beside the figures
  for it, three of the group's measures being the tool's rather than a row's.
- **No brush rings are drawn under the pointer for a region tool.** Its reach
  is the region the drag spans and the shape being dragged is the feedback;
  drawing the rings there read a radius off a panel that has no radius row,
  which `sculptRings` answers as one sample of the ground - an 80 unit circle
  under the pointer, on a canvas where one screen pixel is 27 units.

Held in Node by 2,896 tests, 35 of them new: the region's own rows and which
gesture each belongs to; the band read as the `EDGE` row or as the figure a
tool measures itself, at both ends; a drag coming to each of the four shapes,
and refusing a slip of the pointer; a region redrawn from its rows with the
figure the drag made kept; Dig cutting a flat floor at its depth with a wall at
the angle asked for, never filling a gully, inverting into a mound, and filling
to a line held at its own rim and never written over a mound; Hills drawn from
its two ranges, repeatable on its seed, added to a slope and never lowering a
vertex of it; Plateau's two slopes end to end, raising and never cutting;
Dunes' crests square to its wind, holding their height along their own length
and sitting on the ground rather than cutting into it; Coastline keeping its
region, flooding what is beyond it and laying a beach between, with a live
selection bounding where it acts rather than reducing the land it keeps -
feathered as a lasso draws one as well as written hard-edged, which is the
reading that holds across a selection rather than only at its edge; a
region picked by Select reading its band back live and its shape not at all;
a region written to a file and read back as the region it was, moving the
ground vertex for vertex as it did before; and neither door laying anything for
a tool that is not built yet - in `test/sculpt.test.js`; with the
five marks and the drawn list in `test/build-art.test.js`, the changed control
labels and the row the region's square took for itself in
`test/controls-help.test.js`, and the press routing, the rings and
the brackets pinned in `test/page.test.js`. A mutation run of 53 mutants caught 52
(`.claude/mutate-73-0.log`), and the one it missed - an unbuilt tool let
through the region door - was caught and named on a re-run of it and of the
stroke door's own copy of the same guard, once the test for both was written.
One mutant was dropped as saying nothing about this release: it took the
feather reading out of `js/environment/footprints.js`, which breaks every
feathered region in the project and dies to six long-standing tests in
`test/footprints.test.js` before it reaches anything of the gesture's. The
first pass is kept as `.claude/mutate-73-0-first.log`: it caught 38 of 43, the
five it missed being what `sculptHills`, the two ground-level tests, the
half-strength mound and the removed door guard were written for. The feathered
selection was settled the same way, by putting the product back as the land's
weight: the new test alone failed, at 149.90 against 200.00.

Settled in Chromium in one check of 43 readings
(`.claude/ui-ux-verify-73-0.log`): the flyout offering thirteen tools with
every mark drawing on the palette's own white tile; the dock's four card groups
where there were two; Dig's panel headed `REGION` over `SHAPE`, `STRENGTH`,
`FALLOFF`, `DEPTH`, `SLOPE`, `WATER` and a water depth drawn disabled until the
switch is thrown, with no `RADIUS`, `SPACING` or `EDGE` on it at all, and
Hills' carrying `EDGE` live beside its two spans and its seed; a drag with Dig
laying one placement, an ellipse carrying a 400 unit wall, cutting the ground
under it from 1.6 to -398.4 and leaving the ground outside it at 2.0 to the
hundredth; `Ctrl` at the press raising 3.0 to 377.0 instead; a pit 600 deep
with its switch on drawing water on one tile; Hills taking 1.6 to 98.3,
Plateau 1.2 to 501.2 and Dunes 3.3 to 197.5; and Coastline over a plateau
leaving its island at 401.6 above a sea at 60 while the ground beyond its beach
fell to -240.0. The screenshots are in `.claude/ui-shots/verify-73-0/`: the
island reads as land with a sand shore in open water, the dune field as sand
ridges square to a 090 wind, and the flooded pit as water rather than as ground
the colour of water.

## [1.0.0-alpha.1.72.2] - 2026-12-23

The tail of a stroke, which the live `SPACING` row of a version ago turned
from a rounding error into a whole brush radius of ground nobody drew on. A
drag was gathered every `step` screen pixels and laid exactly as the drag left
it, so whatever the pointer travelled after its last reading was thrown away -
six pixels while every stroke was gathered flat, and bounded by nothing at all
once a sculpt brush was walked at its own row. With the two sentences that
release left wrong, which both read a floor as a ceiling, and a test comment
whose figures belong to a case it does not measure.

### Fixed

- **A stroke reaches where the pointer was let go, however coarse its step
  is.** The gathering rule is two pure helpers in `js/build-tools.js` beside
  `strokeStep` - `gathersStroke(from, to, step)`, the reading every `step`
  pixels of travel that `dragStroke` already made, and `gathersRelease(from,
  to)`, which gathers the ground under the release at `STROKE_CLOSEST_PIXELS`
  instead. The step is the rule for the readings in between and was the rule
  for the end as well; it is now the rule for the middle alone. The release is
  gathered in `finishStroke`, the one place every stroke tool passes through,
  so the cover tool, Free Paint and Erase are covered by the same four lines,
  and a release over the sky is dropped the way `dragStroke` already drops a
  move over it. The guard is the distance from the last **reading** rather
  than whether the pointer moved at all, so a click and a drag let go of on a
  reading gain no second point: a path of one point is meaningful, Smudge
  reading it as no drag, where the same point written twice is not. Measured
  in Chromium at the view the defect was raised at, where one pixel is 26.1
  world units: a 340 pixel Smudge drag now stops 0.00 px short of the release
  at `SPACING` 5%, 25% and 100% alike, against 1.8, 1.8 and 35.5 px - the last
  of those 929 world units, about a whole brush radius. At `RADIUS` 4000 /
  `SPACING` 100%, where the step is 153.3 px, a 120 pixel drag gathered one
  point, `[[0, 0]]`, and left the ground completely untouched; it now gathers
  two and moves 44 of 60 samples along its own line. Six wheel turns in, where
  a pixel is 3.02 units, `RADIUS` 1000 at the same `SPACING` 100% is a step of
  330.9 px - a quarter of the window - and a 200 pixel drag gathers two points
  and reaches the release to 0.2 px, against nothing past the press. GRASS,
  the control still gathered every six pixels, reads 0.1 px against the 3.7 it
  read before.
- **`STROKE_SAMPLE_PIXELS` is the step for the tools with no spacing row, and
  says so.** Its docstring introduced it as "the closest a stroke is ever
  gathered, whatever a row asks for", a floor the gathering never reads:
  `strokeStep` floors a sculpt brush at `STROKE_CLOSEST_PIXELS`, which is 1,
  and a brush at the fine end of its row is gathered at 3.2 px - a figure
  `test/sculpt.test.js` asserts seven lines before asserting that the flat
  step is 6. The file carried two constants each calling itself the closest a
  stroke is gathered, and the 6 was not one of them. It now says what it is -
  the cover tool's, Free Paint's and Erase's step - and leaves the floor to
  the constant that states it.
- **`nearestOnPath` reads that same floor as a floor.** Its docstring said the
  gathering at `sculptSpacing` "is a sample of the ground at its coarsest",
  where one sample of the ground is where it is held at its **finest** - the
  end of the row the teeth would be too short to see at. At the top of the row
  the gathering is a whole brush radius, fifty samples at `RADIUS` 4000, which
  is where reading the nearest place on a segment rather than the nearest
  point of it earns its keep.
- **The comment above the Pinch flank assertion states that assertion's own
  figures.** It read "the crest ends 175 over its flank, not 200" over a line
  measuring `sharpen: 4`, where the pair is 400 and 500; the 175 and the 200
  are the `sharpen: 1` pair from `pinchGround`'s docstring, and the test's
  `sharpen: 1` field never reads a flank, so no assertion anywhere produced
  them. Measured: 150 over a flank at -25 at the 1, and 300 over a flank at
  -100 at the 4.

Held in Node by 2,868 tests, 3 of them new in `test/build-tools.test.js`,
where the gathering rule can now be read off a run of pointer positions rather
than off `js/main.js` as text - the second time it has had to be read that
way, and the last. They hold what a drag comes to at a step of 6, at the 150
of a coarse row and at a step longer than the whole drag, each with the
release gathered after it; that a release on a reading and a press that never
dragged gain no second point, down to the half pixel; and that the release's
own distance is the same whatever step the drag ran at, with `strokeStep`'s
figure for a 4000 unit brush at the top of both rows beside it. The comment
test in `test/sculpt.test.js` grew the two sentences above as pins, with the
3.2 px measured beside them; `test/page.test.js`'s readings of `dragStroke`,
`finishStroke` and `onCanvasRelease` were rewritten onto the new lines rather
than added to. A mutation run of 11 mutants caught 11, each by the test it
names (`.claude/mutate-72-2.log`): a move of exactly one step read as no
reading and the travel read off one axis; the release gathered without a
guard, at the flat pixel step, and at the brush radius a coarse row reaches -
the whole defect put back; the release gathering nothing at all, never handed
its coordinates, and pushed off the sky as well; the drag measuring the rule a
second time in `main.js` rather than reading the one beside the step; and both
sentences written back as they were.

Settled in Chromium in 10 checks (`.claude/ui-ux-verify-72-2.log`, with shots
in `.claude/ui-shots/verify-72-2/`). Every figure above is one of them, and
two more hold what the fix must not do: a press with no drag is still a path
of one point, and the 120 pixel drag's shot shows ground the same drag left
flat a version ago.

## [1.0.0-alpha.1.72.1] - 2026-12-22

The two things yesterday's five brush tools left behind, which turn out to be
one defect seen from two sides. `SPACING` stepped, typed, read back, was
written onto every stroke and saved into the file, and changed nothing:
`sculptSpacing` had no caller in `js/` at all, and a drag was gathered every
six **screen** pixels whatever the row said. Smudge is the tool that noticed,
being the one that reads the whole path rather than only the region the path
swept - at an ordinary canvas zoom its smear came out a ribbed sawtooth, teeth
as tall as the ridge climbs in one gathering step. Both are fixed, and so is
what a pass is allowed to assume about the figures it is handed.

### Fixed

- **A sculpt brush's stroke is gathered at its own `SPACING`, so the row is
  live.** `strokeStep` in `js/build-tools.js` sits beside `strokeStamp` and
  answers the same question for the gathering that the stamp answers for the
  laying: a sculpt brush's step is `sculptSpacing` in world units turned into
  pixels at the scale under the press, and the cover tool's, Free Paint's and
  Erase's is the flat pixel step they always had, none of them declaring a
  spacing to walk. `dragStroke` reads the step off the stroke rather than off
  a constant, and `STROKE_SAMPLE_PIXELS` moved out of `js/main.js` into
  `js/build-tools.js` with it. Measured in Chromium at the view the original
  reading was taken at, where six pixels is 157 world units: three drags that
  each recorded the same 57 path points 153 units apart now record 86, 35 and
  9 points at mean gaps of 102, 256 and 976 units, tracking 5%, 25% and 100%
  of a 1000 unit brush, and the finest is held at one sample of the ground.
  The step carries a floor of one screen pixel, two readings a pixel apart
  being two readings of the same place.
- **Smudge reads the nearest place on its path rather than the nearest point
  of it, so a smear is a smear.** `nearestOnPath` projected a vertex onto no
  segment: every vertex whose nearest gathered point was the same point read
  its ground from the same offset, and the offset jumped a whole gathering at
  each band boundary. It now takes the nearest place on each segment, held to
  the segment's two ends, so how far along the stroke a vertex lies moves
  continuously. The same drag that left ground alternating up and down by 100
  to 280 units from one vertex to the next - the tallest step 282.7 - leaves
  it flat to 0.4 units with no change of direction anywhere inside the stroke.
  Both halves were worth doing: the row is what makes the gathering honest,
  and reading the segment is what makes the pass answer the same shape
  whatever gathered the path - a file, a gumball that moved the stroke, or a
  gesture a tool not yet built is drawn with.
- **`SHARPEN` at the 4 the row reaches is five times the stand a crest had,
  not four.** The figure is what the stand is multiplied by and pushed back on
  top of the stand already there, so a vertex standing `d` over the mean of
  its four neighbours ends up standing `(1 + sharpen) * d` over it: at 1 that
  is twice, which is what "doubles" has always said, and at 4 it is five
  times. `pinchGround`'s docstring and `docs/features.html` both said it
  quadrupled, and both now measure the stand against the mean of the four
  neighbours rather than against the flanks, which move the other way in the
  same pass - on a crest standing 100 over flanks at 0, `sharpen: 1` reads 150
  with the flanks at -25, and `sharpen: 4` reads 300. Nothing failed for it:
  the suite held the 150 and the -25, which is the one figure both readings
  agree on. The release note for 1.0.0-alpha.1.72.0 was corrected in place a
  version ago.

### Changed

- **A pass trusts the figures its row resolved, and the group says so once.**
  1.0.0-alpha.1.72.0 made a principle of taking two such guards out - Terrace's
  bench and Noise's scale - and the same diff added five more: `thermalGround`
  clamped `repose` to `[0, 89]` against a row of `[5, 60]` and floored
  `passes` at 1 against a row of `[1, 20]`, `noiseGround` floored `octaves` at
  1 against a row of `[1, 8]` and fell back for a `scale` that cannot be
  missing, and `pinchGround` floored `sharpen` at 0 against a row of
  `[0.1, 4]`. None of them could run, `applySculpt` being the only route to
  `SCULPT_PASSES` and `sculptConfig` resolving every figure first, so what
  they cost was a module reading as though some figures were trusted and
  others were not. They are gone, with the same dead coercions in Raise and
  lower, Terrace and Noise, and the rule is stated once above `SCULPT_PASSES`
  where a tool author will meet it - along with the two things a row cannot
  say and a pass therefore does: that a count of repeats is whole, `step: 1`
  being the panel's and not the resolver's, and that a strength is the
  brush's, which is why `heldStrength` stays.
- **The README and the features page say what `SPACING` is for.** Both listed
  it among the brush's figures and neither said what it did, which was fair
  enough while it did nothing.

Held in Node by 2,865 tests, 4 of them new in `test/sculpt.test.js`, with
`test/page.test.js`'s own reading of the gathering rewritten onto the tool's
step rather than added to: the step a stroke tool gathers at, read off the row
for a sculpt brush at three scales and floored at a sample of the ground and at
a screen pixel, and the flat pixel step for every built stroke tool that has no
spacing row; a smudge of a ramp along a path five vertices apart left with no
step between neighbouring vertices larger than the ramp's own, dead level
between the press and the far end, and unmoved before the press; every figure
of every tool resolved finite and inside its row from ten kinds of nonsense,
with the bounds the passes now lean on named one by one and a fractional pass
and octave count measured as the whole number the pass rounds them to; and the
stand `SHARPEN` buys at 1 and at 4, with both sentences that state it read as
text. A mutation run of 19 mutants caught 19, each by the test it names
(`.claude/mutate-72-1.log`): the nearest point back in four forms, the row
unread, unfloored and unscaled, the drag back on one figure for every tool,
six rows widened to admit the figure their pass used to guard against, the
riser's floor, both roundings, and the quadruple back in each of the two
places that state it.

Settled in Chromium in 13 checks (`.claude/ui-ux-verify-72-1.log`, with shots
in `.claude/ui-shots/verify-72-1/`). The straight drag that read as corduroy
reads flat at 5%, 25% and 100%, turning direction nowhere inside the stroke;
the three gatherings differ and track the row; and a drag round a bend, where
the gathering does reach the ground, leaves 80.78 units of difference between
the finest and the coarsest - a smooth sweep against the scalloped edge the
top of the row describes, stamps a radius apart. The straight drag is 0.41
units apart at 5% and at 25%, and that is the point of reading the segment
rather than the point: the smear of a straight drag no longer depends on how
the path was gathered at all.

## [1.0.0-alpha.1.72.0] - 2026-12-21

The five brush tools the sculpt group had left, which finishes the gesture:
Terrace, Pinch and sharpen, Smudge, Noise and Thermal erosion. With them every
tool `SCULPT_TOOLS` declares with `gesture: 'brush'` works, and the next tool
after them is the first that has to bring a gesture of its own. The dock leads
with two folding groups of cards now rather than one - `SHAPE` with six and
`WEATHER` with two.

### Added

- **Terrace, stepping the ground into level benches.** Two rows: `BENCH`, how
  tall one bench is, on Raise and lower's own 10 to 2000 bounds since the two
  are the same kind of figure; and `SHARPNESS`, which is the share of a bench
  the ground is left to climb across - the **riser** - centred in the bench so
  the bench's own level is held either side of it. At nothing the riser is the
  whole bench and the climb is eased across it, which leaves the vertices at a
  floor and at a crest where they were and draws the ones between them toward
  the nearer: soft contour lines rather than steps. At the whole of the row it
  is a thousandth of the bench at its middle, so the lower half of each band
  drops to its floor and the upper half climbs to the next: a cut step with
  dead level ground on both sides. Read off the ground as it stands, as Flatten
  is, so a second pass over benched ground moves almost nothing. `Ctrl` is
  nothing to it.
- **Pinch and sharpen, for crags no smoothing can make.** One row, `SHARPEN`,
  and one arithmetic: `smoothGround` run the other way, a vertex pushed further
  from the mean of its four neighbours. On a heightfield that is both halves of
  the tool at once - the slopes either side of a crest steepen, so the crest
  narrows and the ground on its flanks moves toward the line it runs along,
  while a peak standing over all four of its neighbours is moved by the most of
  anything. `SHARPEN` is what the stand is multiplied by and pushed back on top
  of itself, so at 1 a crest doubles its stand over the mean of its neighbours
  and at the 4 the row reaches it stands five times as far over them as it did -
  which is what a strength held to 1 cannot do. `Ctrl` is nothing to it: pulling
  a vertex toward its neighbours is what `Shift` already reaches, and pulling it
  past them puts a hollow where the peak was.
- **Smudge, dragging the ground the stroke starts on.** No rows of its own, as
  Smooth has none. Every vertex the stroke reaches reads the ground from a
  point put back by how far along the path that vertex lies - the nearest point
  of the path, less the point the path began at - so the press itself does not
  move and the far end of the stroke reads the ground that was under the press.
  It is the first tool that needs the whole path rather than only where it
  began, which `sculptCanvasPoints` answers, and it reads the ground through a
  copy of the heights and the same bilinear sampling Flatten reads its level
  with, so the drag carries ground as it stood and from between the vertices
  rather than from the nearest one. `Ctrl` drags the other way, carrying the
  ground ahead of the stroke back along it.
- **Noise, roughening the ground with the world's own noise.** Four rows -
  `SCALE`, `OCTAVES`, `HEIGHT` and `SEED` - over the `fbm` in
  `js/terrain-math.js` that the whole procedural world is shaped from, so a
  stroke roughens ground with the grain it already has rather than with a
  second kind of noise laid over the first. The noise is centred on nothing, so
  a stroke moves as much ground down as up and leaves the mean height of what
  it passes over where it was; a roughening that only ever added would be Raise
  and lower with a texture. Read in the canvas's frame as the region is, so the
  same stroke roughens the same ground on every tile, and `Ctrl` flips it, so
  the same stroke drawn again takes out exactly what it put in - which is the
  one thing that makes a seed worth carrying.
- **Thermal erosion, slumping a slope to its angle of repose.** Two rows:
  `REPOSE` in degrees, opening at 34, which is about where dry sand rests; and
  `PASSES`, because a slope several vertices long comes to rest one vertex at a
  time. A pass sheds **half** the steepest excess over the angle - the vertex
  it leaves falls by as much as the vertex it lands on rises, so the drop
  between the two closes by twice what moved - shared among the downhill
  neighbours in proportion to theirs, which is what keeps a vertex with three
  steep sides from draining three times over. So a pair comes to rest at
  exactly the drop the angle allows in one pass while a spike with four steep
  sides takes several, rather than inverting into a hollow in one. Ground that
  leaves a vertex **lands where it falls**, inside the brush or just past its
  rim: it is the one pass in the group that writes a vertex its region does not
  reach, and deliberately, because a pass that refused would leave the brush's
  own rim standing as a wall of the tool's making. `Ctrl` is nothing to it.

### Changed

- **The dock's card groups are two rather than one.** `sculptGroupCards`
  already left out a group with nothing built in it, so `WEATHER` appears for
  the first time with Noise and Thermal erosion under it, and the groups still
  fold one at a time. Nothing in the panel changed for it.
- **A stroke says every point it covers, not only where it began.**
  `sculptCanvasPoints` answers a stroke's whole path in the canvas's frame,
  taken out of whatever frame the gumball set it down in, and
  `sculptFirstPoint` now shares the point-by-point reading with it rather than
  restating it. Smudge is what wanted it; a path tool will want it too.
- **Two passes read the ground round a vertex through one helper.**
  `neighboursInto` answers the four vertices beside one, with the field's own
  edges left out rather than wrapped - a field is one tile of the endless world
  and its two edges are a tile apart in it, so wrapping would read ground a
  whole canvas away as though it were next door. Smoothing, Pinch and sharpen
  and Thermal erosion all read it.
- **Two figures are held by their rows rather than by a guard in the pass.**
  Terrace's bench and Noise's scale would each divide by nothing and write a
  field of NaN if they ever arrived as nothing, and neither can: `sculptConfig`
  resolves a stroke's figures against the row's own bounds before any pass
  reads them, so a bench of 0 arrives as 10 and a scale of 1 as one sample of
  the ground. The guards that were written in the passes were arithmetic that
  never ran, which is what the floor `sculptRings` used to carry was, and they
  went the same way - with a test on the bounds in their place.

Held in Node by 2,861 tests, 22 of them new: Terrace at both ends of its
sharpness and at a vertex exactly halfway up a riser, where a riser of nothing
would write NaN; Pinch and sharpen held to being the smoothing run the other
way, vertex for vertex; Smudge's drag measured from where the stroke began,
halved by the strength and reversed by `Ctrl`, and a stroke's whole path taken
out of a frame moved; Noise centred, bounded by its own height, repeatable by
its seed, taken out again by `Ctrl` and detailed by its octaves; Thermal
erosion bringing a pair to rest at exactly the drop its angle allows, a spike
shedding on four sides without inverting, the ground conserved, a gentle slope
left alone and more passes carrying further; and each tool's own rows read back
out of a file and held to its own bounds, in `test/sculpt.test.js`; with the
eight marks and the drawn list in `test/build-art.test.js`. A mutation run of
25 mutants caught 25 (`.claude/mutate-72-0.log`).

Settled in Chromium in one check of 48 readings: the flyout offering the eight
tools in the order the groups run, each mark drawn on the palette's own white
tile rather than coming up a broken image; the dock's `SHAPE` holding six cards
and `WEATHER` two, folding one at a time; each tool's panel headed with its own
name over its own rows - `BENCH` and `SHARPNESS`, `SHARPEN`, `SCALE`,
`OCTAVES`, `HEIGHT` and `SEED`, `REPOSE` and `PASSES` - and Smudge's ending at
`BRUSH`, having none of its own; a stroke with each of the five moving the
ground it passed over, from 1.08 units for Thermal erosion on a slope barely
past its angle to 52.44 for Smudge, each kept as a placement of its own and
each undone back to the ground it found; and at 320 x 560 the six shaping cards
all drawn and reached by scrolling the 73 pixels of rows over 406 of content
(`.claude/ui-ux-verify-72-0.log`).

## [1.0.0-alpha.1.71.4] - 2026-12-20

The one panel still breaking the rule yesterday's work wrote down. The comment
above the fold rule states that a panel must not pin a bar for answers that
settle nothing, and names Insert Plane's `CLEAR` two sentences earlier as an
answer offered with no start point placed. Both were true, which left a
prohibition the code visibly did not keep. `CLEAR` moves, so the rule is one
rule.

### Fixed

- **Insert Plane's `CLEAR` is `SELECT STARTING POINT`'s own answer, so the
  panel pins no bar and keeps its heading.** `planeContent` returned it on the
  panel's `actions` with `disabled: point == null`, and `PanelView.answering`
  writes `dock-answering` for any answer on that bar, a disabled one counted.
  So Insert Plane spent the bar's 55 pixels on every window, the one a pilot is
  on before placing a point included, where `CLEAR` cannot be pressed at all.
  At 320 x 560 the dock is 136 pixels and the fold took the panel's name in
  exchange, leaving the rows 49: `SELECT PLANE`'s cards stood in that alone,
  and `SELECT STARTING POINT` and the line saying how to place a point did not.
  `CLEAR` is now drawn among the section's rows, under the four the point is
  written out in and over the line that explains them, which is where
  `LOAD STARTER` and the two file answers went for the same reason. The rows
  come to 73 pixels, the panel keeps `INSERT PLANE` at 31, and the answer is
  still there to see and still held shut with nothing to take.
- **The three documents that named `CLEAR` as a pinned answer say what it is
  now.** The comment above the fold rule in `index.html` gave it and the
  lasso's `DESELECT` as the two answers folding the heading with nothing in
  hand; `DESELECT` is the one left, and it is drawn only while there is a
  selection to drop, so no panel now pins a bar with nothing in hand for an
  answer that cannot be pressed. `docs/terrain.html` carried the same pair, and
  its `SELECT STARTING POINT` paragraph now says where `CLEAR` stands. The
  comment in `test/panel-view.test.js` named SAVE / LOAD's five there as well,
  which moved a version ago.

Held in Node by 2,839 tests. `test/insert-plane.test.js` pins both halves -
the panel's own `actions` empty with a point placed and without one, and
`CLEAR` on the start section, held shut before a click and pressable after it.
A mutation run of 6 mutants caught 6, each by the test it names
(`.claude/mutate-71-4.log`): `CLEAR` back on the bar, pinned as well as drawn,
dropped from the section, pressable with nothing to take, held shut with a
point placed, and hung off `SELECT PLANE` instead.

Settled in Chromium in 24 checks over two windows. At 320 x 560 the panel's
answers bar is off the screen, the dock does not say it is answering, its own
heading stands at 31 pixels rather than clipped, and the rows are 73 against
the 49 the pinned `CLEAR` left them - `SELECT PLANE` stands whole in them.
`CLEAR` carries the attribute the one press handler routes by, is drawn under
the start rows and over the line, is held shut with no point, and takes the
point away when pressed from there. At 390 x 844 nothing folds and both section
headings are on the screen at once (`.claude/ui-ux-verify-71-4.log`, with crops
of the dock beside each).

## [1.0.0-alpha.1.71.3] - 2026-12-19

The review's four findings in yesterday's fold. Two are the panels the fold
reaches and does not help: the one where the room it buys was spent before it
arrived, and the one with no text in it naming the panel at all. The other two
are the documents that gave the fold's arithmetic and its condition, each in
terms the stylesheet does not bear out.

### Fixed

- **SAVE / LOAD's five answers are its sections' own, so the panel pins no bar
  of its own and keeps its heading.** `#build-dock-actions` is pinned below the
  scrolling fields, and five answers wrap onto three lines in the 274 pixels a
  panel has, so the bar stood at 97 pixels rather than the 55 one line costs.
  The dock is 136 at 320 x 560, the shortest window the palette column stands
  whole on, so even with the heading folded away the rows were 8 pixels: no
  section heading of `ENVIRONMENT`, `STARTER WORLDS`, `WORLD` or `ASSETS` was
  on the screen, nor the world's name, its conditions or its asset list. The
  rule `sculptContent` already states for Flatten's `PICK LEVEL` decides it -
  the pinned bar is only ever what settles a draft, and none of these five
  settles one - so each is now its section's own answer, among the rows it
  acts on: the two file answers under `ENVIRONMENT`, `LOAD STARTER` under the
  cards it opens one of, and the two asset answers under the library they add
  to. The panel pins nothing with nothing in hand, so the fold leaves its
  heading alone there and the rows keep the whole of what the bar was taking.
  `DESELECT` still pins while a region is selected, that being the session's
  answer about something in hand rather than the panel's.
- **The lasso's tiles are a section of its panel, so something in the dock
  names the panel while the dock's own heading is folded away.** The fold's
  answer to a clipped heading is that a panel's sections name it instead -
  `INSERT PLANE` has `SELECT PLANE`, the sculpt panel has `BRUSH` - and the
  lasso had no `dock-section` at all: one row of tiles, each tile's own name 9
  to 18 pixels tall, of which 2 were on the screen in the 49 the fold leaves.
  The tiles and the chosen tool's own fields are now a section headed
  `LASSO TOOLS`, which stands whole there. It does not fold, so it is not the
  44 pixels a folding heading takes - the figure the fold's bound is sized
  against - but the 25 a 12 pixel line of Courier in its own padding comes to,
  and 14 of margin: 39 of the 49, leaving the tiles 10 rather than 49. That is
  the trade, and it is taken deliberately, a pilot who cannot see which panel
  is open having nothing to scroll towards. It names the panel on every window
  rather than only the folded one.
- **The comment above the fold rule derives what the fold buys from
  `.dock-section` instead of restating it.** It said the rows at 49 pixels and
  39 were "a section heading and a row above it for a mouse, and for a finger a
  heading and all but six pixels of a row". A `.dock-section` is its 10 and 4
  of margin round the 30 a folding heading stands at, which is 44 for a mouse
  and 46 where the coarse rules lift that floor to 32 - so 49 is a heading and
  five pixels over, and 39 is seven pixels short of one, leaving a finger
  neither. A heading and a row would want 74 and 76, a `.dock-row` being 30 at
  its smallest. The clause under it, "the finger's row being 45px rather than
  18", tied to no figure in the sheet either: what changes between the mouse's
  586 and the finger's 598 is the 61 above the fields becoming 71 and the 44 a
  section heading takes becoming 46. Both are read again from the rules, and
  `test/page.test.js` now holds the comment to the figures it derives, by the
  paragraph rather than by the whole comment - a figure written in three of
  them passed a check against the comment as a whole while the paragraph meant
  to carry it had had it taken out.
- **`docs/terrain.html` gives the fold's condition as the pinned bar rather
  than the edit in hand.** The page said the heading is folded away "while an
  edit is in hand", and `PanelView.answering` writes `dock-answering` for every
  panel that pins an answer, which is Insert Plane's `CLEAR` and a selection's
  `DESELECT` as well. `index.html` and this file both stated the wider
  condition, so the published page was the one document of the three with the
  narrower rule, and it is the one a pilot reads. It now gives the bar as the
  condition and the draft as the case it is reached by most often, and says
  what stands in for the name where no tool is lit to carry it: the panel's own
  sections, which is what the two items above are about. Its paragraphs on
  `STARTER WORLDS` and on the lasso are brought in step with the two changes
  above them.

### Changed

- **A section's own answers are drawn under its field and over its line.**
  `drawSectionAnswers` ran before the text field, which was invisible while
  Flatten's `PICK LEVEL` was the only one - that section has no field - and
  would have asked a pilot to press `SAVE ENVIRONMENT…` above the `NAME` it
  writes under. The order in `js/panel-view.js` is now heading, shapes, rows,
  field, answers, line: the answers act on what is above them and the line
  below them says what the last one came to.

Held in Node by 2,839 tests, one of them new: a section with a field, answers
and a line drawing them in that order, in `test/panel-view.test.js`. The panels
are held where they are written - SAVE / LOAD's bar empty and each of its five
answers under its own section in `test/save-load.test.js`,
`test/starter-worlds.test.js` and `test/assets.test.js`, the lasso's section
with its tiles, its fields and the section each row names in
`test/selection.test.js` - and the comment is held to the figures
`test/page.test.js` derives from the sheet, by the paragraph rather than by the
comment as a whole. A mutation run of 12 mutants caught 12
(`.claude/mutate-71-3.log`); two of them were missed on the first pass, both
against the comment, and both are what the paragraph-at-a-time reading and a
whitespace-insensitive match were added for.

Settled in Chromium in 22 checks over three windows. At 320 x 560 SAVE / LOAD
now pins nothing: its own heading stands at 31 pixels rather than clipped, the
rows are 73 against the 8 they had, `ENVIRONMENT` stands whole in them, and all
five answers are in the scrolling fields with the attribute the one press
handler routes by, `REMOVE ASSET` and `LOAD STARTER` held shut with nothing
chosen. `ENVIRONMENT` draws its heading, the `NAME` field, the two answers and
the line in that order. The lasso at the same window pins `DESELECT`, which
clips the dock's heading to one pixel, and `LASSO TOOLS` stands whole at 25
pixels in the 49 the fold leaves. At 390 x 844 neither panel folds, SAVE / LOAD
shows two section headings at once, and the lasso carries its name there too
(`.claude/ui-ux-verify-71-3.log`, with crops of the dock beside each).

## [1.0.0-alpha.1.71.2] - 2026-12-18

The other half of yesterday's dock: the rows were given a floor with nothing in
hand and still had 18 pixels with a draft held, because the bar the draft's own
answers stand on is pinned. Two figures the same work left wrong are read again
as well.

### Fixed

- **The dock's heading folds away while its answers bar is drawn on a short
  narrow window, and the rows keep its 31 pixels.** `#build-dock-actions` costs
  the dock 55 pixels whenever it holds anything, and with a draft in hand it
  holds the accept and the cancel for every tool, not only Flatten. The narrow
  rule fixes the dock's height by its `top` and its `bottom` - 136 pixels at
  320 x 560, the shortest window the palette column stands whole on - so that
  55 comes out of the one part a panel is read in: the rows fell from the 73
  they keep with nothing in hand to 18 the moment a stroke was laid, and from
  63 to 8 under a finger. Neither shows the 44 a section heading takes, so no
  figure could be read or changed while a draft was held, on Raise and lower
  and Smooth exactly as on Flatten. A floor on the fields themselves was
  refused last version and the reason stands: growing them pushes the pinned
  answers below the dock's foot rather than making room. So the room comes from
  one of the three parts that never scroll, and of the three the heading is the
  one that is read rather than pressed - the session bar is four controls, two
  of them switches that change what a drag does, and the answers bar's 8 and 10
  of padding is the clearance under the one answer a mis-press costs the draft.
  The rows come to 49 pixels and 39: a section heading and five pixels over for
  a mouse, and for a finger all but seven pixels of one, a section heading
  standing at 46 under the coarse rules rather than 44. The heading is clipped
  rather than removed, so a screen reader still reads the panel's name; taking
  its room is the whole of what the fold costs, and what it says while a draft
  is in hand is which tool made the draft, whose tile is lit on the palette.
  The bound is 597 pixels of height, the last at which a finger's rows cannot
  show a section heading with the bar drawn - a mouse wants 586 and a finger
  598, and the larger covers both. Every panel that pins a bar is given the
  same room, not only a draft: `SAVE / LOAD`, the plane's starting point and
  the lasso's deselect pay the same 55.
- **Five comments read the dock at 136 pixels at 320 x 560 rather than 134.**
  The 134 is two other things, and the release note and the comments collapsed
  them into one number: the dock's height at every height *below* 560, recorded
  here for `1.0.0-alpha.1.70.0`, and separately the floor `test/page.test.js`
  holds `room(560)` above, that assertion being `room(window) >= before` rather
  than an equality. Each comment then gave arithmetic that only follows from
  136 - the fields are `room(560)` less the 2 of border and the 61 of heading
  and session bar, which is the 73 they quote, and 73 less 55 is the 18 they
  quote - so a reader re-deriving the pair from the number printed beside it
  got 71 and 16 and neither. Nothing failed, every figure the suite holds being
  derived from the stylesheet rather than from a sentence. Read again at
  `index.html`, `js/build-panel.js`, `js/panel-view.js`, `test/sculpt.test.js`
  and `test/panel-view.test.js`, with the 73, the 18 and the 55 beside them
  left alone, and the surviving 134 in `test/page.test.js` now says which 134
  it is.
- **`FLATTEN_TOOL`'s docstring says what is true of each of the three writes of
  the tool's id.** It said the `id` on `SCULPT_TOOLS` and the entry on
  `BUILT_SCULPT_TOOLS` were "both declared before this constant and so cannot
  read it", which puts one place above it and one below it in the same sentence
  and then gives a reason that holds for neither: the `id` is above and cannot,
  while the built list is below and could, a `const` already initialized having
  no dead zone left. The repository keeps the literal there, and now for its
  real reason: that list is a row of ids that read alike, `'raise'` standing in
  it as a literal beside the `DEFAULT_SCULPT_TOOL` declared for it just above,
  and naming one of three would read as though Flatten were the special one in
  that list rather than outside the module. So the count the test holds stays
  at three, and the test's own docstring and its assertion message say so for
  the same reason instead of telling a reader the list cannot read a constant
  it can.

Held in Node by 2,838 tests, one of them new: the dock saying on itself whether
its pinned bar is drawn, for a draft and for the three other panels that pin
one, stopping when the bar empties and when the dock leaves the screen, in
`test/panel-view.test.js`. The fold itself is derived in `test/page.test.js`
beside the dock's own room - the 49 pixels the rows come to against the 18 they
had, the 8 and 39 a finger is left at, that the heading is clipped rather than
removed, and the 597 pixel bound worked out from the coarse floor a bar answer
and a folding heading stand at rather than written down. A mutation run of 7
mutants caught 7 (`.claude/mutate-71-2.log`).

Settled in Chromium in one check of seven windows: at 320 x 560 the heading is
31 pixels with nothing in hand and the rows 73, and with a stroke in hand the
dock is the same 136 pixels, the heading is clipped to one, and the rows read
49 - the 18 the bar leaves them and the 31 the heading gave up - with the
panel's name still written for a screen reader; under a finger the same window
reads 63, 8 and 39. At 320 x 597 the rows come to 76 and at 320 x 598 the fold
stands down and leaves them 46, which is the bound either side of itself. At
390 x 844 and 1400 x 900 nothing folds, the phone paying the bar out of its 265
rows and the side dock growing by it instead (`.claude/probe-71-2-dock-heading.log`).

## [1.0.0-alpha.1.71.1] - 2026-12-17

Two faults the review found in yesterday's Flatten: an answer carried on the
dock's pinned bar with nothing in hand, which left the rows under it 18 pixels
on a short phone, and the tool's id restated beside a constant declared to stop
exactly that.

### Fixed

- **`PICK LEVEL` is the `FLATTEN` section's own answer, under the two rows it
  fills.** `#build-dock-actions` is pinned below the scrolling fields and costs
  the dock 55 pixels the moment it holds anything - its top border, its 8 and
  10 of padding, and the 36 an answer stands at. The pick is offered whenever
  Flatten is live, so that bar was drawn with nothing in hand, and the narrow
  rule leaves the dock 136 pixels at 320 x 560, the shortest window the palette
  column stands whole on: the fields were left 18 pixels there, against the 73
  Raise and lower and Smooth leave them, which is less than the 44 a section
  heading takes. Nothing of the panel could be reached - not the group's cards,
  not `BRUSH`, not Flatten's own `LEVEL FROM` and `LEVEL` - so the tool could
  not be configured at all on a phone that short. Drawn among the rows the
  answer scrolls with them and costs them nothing, and the fields read 73 at
  that window with Flatten live, the same as its two neighbours. The bar now
  carries what settles a draft and nothing else, which is the rule the figure
  makes rather than a preference: a panel's own answers bar is the one part of
  the dock a pilot cannot scroll past.
- **A section may carry answers of its own.** `{ ..., actions }` on a dock
  section is drawn into the fields as a `.dock-section-answers` row of the same
  `.dock-action` buttons the bar holds, so one press handler and one label
  writer serve both and the answer reads and presses exactly as it did. It is
  filed under its section as every other part a section draws is, so the same
  answer in two sections is two answers rather than one.
- **Flatten's level is read through `FLATTEN_TOOL`.** The constant's docstring
  said it was named so that neither of the two places reaching Flatten from
  outside the group restated the string, and the session was the one that did:
  `takeLevelPick` read `sculptRanges('flatten')` in a module that already
  imported the constant and used it two functions above. Nothing failed, both
  spelling the same word; what was wrong is that a docstring claimed something
  its own module disproved, so a reader who trusted it stopped looking for the
  literal. The three writes left are all declarations in
  `js/environment/sculpt.js` - the tool's `id`, which is declared above the
  constant and so cannot read it, its entry on `BUILT_SCULPT_TOOLS`, which is
  declared below it and reads as one of three plain ids, and the constant
  itself - and the docstring now names them.

Held in Node by 2,837 tests, 5 of them new: the pick read off the `FLATTEN`
section rather than the panel's answers, and that bar holding only `ACCEPT` and
`CANCEL` for every built tool, in `test/sculpt.test.js`, which also counts the
writes of the tool's id across the modules that reach it; a section's answer
drawn into the fields, filed under its section and written by a draw that
changes no shape, a section with no answers drawing no line for them, and a
press on one routing by its id as the bar's answers do, in
`test/panel-view.test.js`; and the answers bar's 55 pixels derived from the
stylesheet beside the dock's own room, with what it leaves the rows at the
shortest window pinned at 18 against the 73 they keep without it, in
`test/page.test.js`. A mutation run of 13 mutants caught 13
(`.claude/mutate-71-1.log`).

Settled in Chromium in one check of three windows: at 320 x 560, 390 x 844 and
1280 x 800 the fields read 73, 265 and 418 with Flatten live - what Raise and
lower and Smooth read at the first two, and the whole panel at the third - the
answer drawn last in the fields under `LEVEL`, all eleven parts of the panel
reachable by scrolling on the short window, the answer arming with a cell
cursor and reading `PICKING`, a press on the ground filling `LEVEL` and
switching `LEVEL FROM` to the figure, and a stroke in hand bringing `ACCEPT`
and `CANCEL` to the bar with the pick left in the section
(`.claude/verify-71-1.log`).

## [1.0.0-alpha.1.71.0] - 2026-12-16

The two brush tools the sculpt group was left wanting: Smooth, which averages
the ground toward its neighbours, and Flatten, which levels it to one height.
Neither brings a gesture of its own, so the brush drawn on 12.13 is the whole
of how they are worked.

### Added

- **Smooth, as a tool of its own.** The averaging pass `Shift` has reached from
  every tool since the group was built now has a card in the flyout and on the
  dock, so a ridge raised a pass too far is taken out without holding a key -
  and it is literally the same pass rather than a second one written to match,
  which a test holds by smoothing one field with the tool and another with the
  modifier and comparing every vertex of the two. It declares no figure of its
  own: what it does is said by the brush's radius, strength, falloff and
  spacing, so its panel is the brush and nothing under it. `Ctrl` is nothing to
  it, there being no inverse of an average - sharpening is Pinch and sharpen's
  job, which is declared and not yet built.
- **Flatten, levelling the ground to one height.** A stroke takes the ground
  under it to a level, blended into the ground round it by the brush's falloff
  and approached by the strength: at half strength a pass takes the ground half
  the remaining way, so the patch sits in the ground rather than being cut into
  it. Its two rows are `LEVEL FROM` and `LEVEL`. At `STROKE`, the default, the
  level is the ground under the point the stroke began at - the point the pilot
  aimed at, read as the stroke is drawn onto each tile rather than written into
  the placement, because every tile of the endless world has different ground
  under the same canvas coordinate and a level carried from the canvas would
  flatten the eight tiles around it to ground they do not have. At `FIGURE` it
  is the row below, which takes a height typed into it, held to the extrusion
  element's own `-2000` to `4000` - the one other range in the project that is
  a height the ground is levelled to.
- **`PICK LEVEL`, which takes that height off the ground.** The dock's answer
  arms the eye dropper's own slot, so the cell cursor, the brush rings standing
  down and `Esc` putting it down all follow with nothing written for them; the
  next click fills `LEVEL` with the ground under it and switches `LEVEL FROM`
  to the figure, since a pick that filled a row drawn dead would read as a
  picker that took nothing. The answer reads `PICKING` while it waits, as
  Extrude's one button reads its stage. A colour is refused while it is armed,
  and choosing another of the group's tools puts it down rather than parking it
  armed for the next time Flatten is reached.

### Changed

- **`applySculpt` reads what a tool does off a table rather than off a
  branch.** `SCULPT_PASSES` is one line a built tool, so the next one adds a
  line beside its arithmetic instead of an `else if` in the apply, and a tool
  put on `BUILT_SCULPT_TOOLS` before its pass is written lays a stroke that
  moves nothing rather than stopping the world being drawn. Before this the
  apply had one branch for the smoothing and everything else fell through to
  Raise and lower, which would have made Smooth a raise with no `HEIGHT` to
  raise by.
- **A region's frame reads both ways.** `framePoint` puts one of a region's
  own points back on the canvas - stretched, turned and moved - which is the
  way out of the frame `footprintWeight` reads into, and is what lets a sculpt
  stroke say where it begins after the gumball has moved it.
  `footprintBounds` reads its four corners through it rather than restating
  the arithmetic.
- **Flatten's level is read at the repeat of the canvas its stroke begins on.**
  The gumball wraps a frame's middle back onto the canvas and leaves the
  frame's own points where they are, so a stroke as wide as the canvas carried
  over a seam has a first point past the edge - ground a field has none of and
  answers 0 for, while the region it levels is still weighed there one repeat
  over. Read at the edge it had gone past, such a stroke levelled every vertex
  it reached to sea level instead of to the ground it begins on.

Held in Node by 2,832 tests, 18 of them new: the pass table and the two tools'
arithmetic, the level read from the stroke's first point and from the figure,
the first point taken out of a frame moved, turned and stretched, the level
read in the canvas frame so each tile levels to its own ground and at the
repeat a stroke carried over a seam begins on, and the picker armed, refused,
taken and put down, in `test/sculpt.test.js`; the frame's two
directions held to being inverses in `test/cover.test.js`; and the click that
takes a colour or a height and the dock's answer that arms the picker, in
`test/page.test.js`. A mutation run of 22 mutants caught 22
(`.claude/mutate-71-0.log`).

Settled in Chromium in one check of 50 readings: the three cards in the flyout
and in `SHAPE` with a mark each, Smooth's panel the brush alone, a ridge raised
and then smoothed - its shoulder down 27 units, its foot up 29, its flat crest
left where it was, which is what one pass of an average does and why the crest
is the wrong place to measure it - Flatten's `LEVEL` drawn dead until `LEVEL
FROM` reads `FIGURE`, a stroke begun on a bump carrying that height across the
low ground beside it, a stroke levelling to 700 within a unit of the figure
typed, and `PICK LEVEL` arming with a cell cursor and no rings drawn, taking
450 off a ridge into the row and switching the row that uses it
(`.claude/ui-ux-verify-71-0.log`).

## [1.0.0-alpha.1.70.2] - 2026-12-15

Two faults the review found in yesterday's own corrections: a comment that
swapped one exhaustive claim about the sampling for another, and the group
affordance moved onto a surface no screen reader reads.

### Fixed

- **The sampling's docstring names both of the figures it floors.** Correcting
  the band's dead floor left `GROUND_STEP` reading "It is the floor on the
  brush's **radius** - and nothing else about the brush is measured against
  it", with the same clause after the `radius` row. Further down in the
  same file `sculptSpacing` ends `Math.max(step, GROUND_STEP)`, so the brush's
  own `spacing` is floored at the sampling as well: at the default spacing a
  100 unit brush walks its path 80 units at a time rather than the quarter
  radius asked for, and a reader taking the docstring at its word would not
  look for it. Both sentences now name the radius and the spacing step, say
  that the falloff band carries no such floor and why, and claim nothing about
  the rest of the brush - an exhaustive claim in that docstring having been
  wrong twice now, the second time in the commit that fixed the first. The
  arithmetic is untouched: `sculptSpacing` is the behaviour the sentence
  should have described all along. The 1.0.0-alpha.1.70.1 note below carried
  the same clause and is corrected in place.
- **The sculpt group says it opens a group, where assistive technology reads
  it.** `Show the tools in this group` moved off the tile's `title` and onto
  the corner wedge's, which is right for a pointer and invisible to everything
  else: the wedge is a `span` with no role, no `tabindex` and no `aria-label`,
  so Chromium files its words as the description of a `generic` node nobody
  stops at, while the tile's own description became the tool's hint. Between
  them the affordance was announced nowhere. The tile carries
  `aria-haspopup="menu"` now, with `aria-expanded` synced beside the
  `aria-pressed` already written for the live tool - and synced on the two
  terms the flyout is actually drawn on, so a flyout left open and the tools
  then folded away reads as shut rather than as open behind a hidden column.
  The wedge is left exactly as it was: no role, no tab stop, and the pointer's
  hint it gained yesterday, so the four presses that run through it are
  unchanged.

Held in Node by 2,814 tests, two of them new: the sampling's two floors
measured and both comments read out of the module's own source, in
`test/sculpt.test.js`, and the popup and its open state pinned in
`drawPalette` and `syncOverlays`, in `test/page.test.js`. A mutation run of 9
mutants caught 9, the two wordings that have been wrong each put back by hand
(`.claude/mutate-70-2.log`).

Settled in Chromium in one check of five readings, every one taken from the
page's own accessibility tree over CDP rather than from the attributes: the
tile a button named `Sculpt (3): Raise and lower`, described by its hint, with
`hasPopup: menu` and `expanded: false`; the wedge's words reaching only an
unnamed `generic` node; the flyout opened from the wedge turning `expanded`
true in both the attribute and the tree; the tools folded away under an open
flyout reading shut in both; and a tool chosen from the flyout shutting it
with the popup still declared (`.claude/ui-ux-verify-70-2.log`).

## [1.0.0-alpha.1.70.1] - 2026-12-14

Seven faults in the sculpt group, found the day after it shipped by the review
and the GUI test. Six are the group's own and one is the key every tool shares:
the history's combination is refused while an edit is in hand, Sculpt leaves
one in hand at every press, and the only surface that said so was a dimmed
button on the dock.

### Fixed

- **A press held on the corner wedge leaves its flyout open.** The hold is
  answered on the tile, and the wedge is a `span` inside that button, so a
  press held anywhere in the tile opened the flyout at 400 ms - and the click
  that followed was then routed by where it had landed. On the wedge that is
  `onPaletteFlyout`, which toggles, so the flyout the hold had just opened was
  what it shut. The record a hold leaves is asked about for the whole tile now,
  ahead of the branch rather than inside one half of it, and asked once, since
  reading it clears it. A hold on the rest of the tile, a tap on the wedge and
  a tap on the tile body are unchanged.
- **The group's tile says the key it is on, and the corner wedge says what it
  does.** Every tile is named `<tool> (<key>)` from the builder's settings, so
  a key moved there is a tile that says the key it is on now - and then the
  group's tile was named a second time, by the sync that gives it the chosen
  tool's mark, as `Sculpt: Raise and lower` with no key in it and the wedge's
  own words where the tile's hint goes. Sculpt was the one tile that never said
  its `3`, and a remapped `3` could not be read anywhere on the palette. Both
  names come from one method now: `Sculpt (3): Raise and lower`, with
  `Shape the ground with a brush` after it in the title as every other tile
  carries its hint, and `Show the tools in this group` left to the wedge, which
  carried no name of its own.
- **`Ctrl+Z` and `Ctrl+Y` are documented as the keys they are.** A step is
  refused while an edit is in hand - the draft is not the world, so going back
  under one would drop work that has been settled neither way - and the key
  under that refusal does nothing and reports nothing. Sculpt leaves a stroke
  in hand at every press by design, which makes the refusal that tool's
  ordinary case: three presses walk nothing back. The control list and the
  three documents it is mirrored into say
  `Undo, With No Edit in Hand` now, which is what the dock's dimmed `UNDO` has
  always said in its own words. `ACCEPT` and then the key walks each stroke
  back with the ground, as it always has.
- **The falloff band carries no floor, and the comments that said it did say
  what the band is.** `sculptRings` asked for the wider of the region's half
  and the sampling's own two cells, and then held that to the region's half -
  a `max` handed the `min`'s own ceiling, so the floor could not widen a band
  at any radius. Measured at 80, 100, 200, 319, 320, 400, 1000 and 4000 the
  band was the region's half every time. It is settled as the half: a floor
  below 320 units asks for more band than the reach has to give, and a
  footprint handed the wider band is clipped straight back by `feather`, so the
  rings would draw one brush while the stroke laid another - which is the one
  thing those rings exist to prevent. The dead arithmetic has gone with the
  claim, and the three comments describing a brush measured against the
  sampling now say that it floors the radius rather than the band. (The
  exhaustive half of that wording was itself wrong - the spacing step is
  floored at the sampling too - and is corrected in 1.0.0-alpha.1.70.2.)
- **The one row that lists every tool key lists Sculpt's `3`.**
  `CHEATSHEET.md` and its page enumerate the tools and their keys in a single
  row, which reads as the whole list; it was not extended when Sculpt took `3`,
  so a reader looking that key up where the keys are listed did not find it
  while the generated control list a few rows below carried it. The row is held
  to the keys `BUILD_TOOLS` declares, in the palette's order, so the next tool
  cannot be left out of it quietly.
- **`applySculpt`'s comment says both halves of what its guard does.** It read
  that a stroke of an unbuilt tool moves nothing, while the guard under it lets
  a stroke carrying `smooth` through whatever tool it names - which is the
  intended behaviour, `Shift` being the brush's modifier rather than the
  tool's, and what the test beside it asserts.
- **Two names written and never read.** `js/build-panel.js` imported
  `SCULPT_BRUSH_ROWS` and used it nowhere - `sculptPanelRows` splits the rows
  and imports it for itself - and `sculptContent` opened by reading the live
  tool into a name no line of it used.

Held in Node by 2,812 tests, two of them new: the two history rows held to the
refusal that silences the key, in `test/build-history.test.js` where that
refusal is already proved, and the row listing every tool key, read out of both
documents by its markup and compared with `toolKeys()`, in `test/site.test.js`.
The band measured at eight radii against the region's own half went into the
rings test `test/sculpt.test.js` already carried, which is why the count moved
by two rather than by three. A mutation run of 10 mutants caught 9. The tenth is the
ring band's floor put back exactly as it was written, and it is in the run to
be missed: a term that cannot change an answer cannot be caught by a test, and
that is the whole of what the item said.

Settled in Chromium in one check on a canvas opened from BLANK CANVAS at
1400 x 900: the group's tile read as `Sculpt (3): Raise and lower` on both its
label and its title, and as `Sculpt (4)` after its key was stepped on the
builder's settings and back; the wedge a `span` carrying
`Show the tools in this group`; a 700 ms press on the wedge leaving the flyout
drawn beside the tile, with a 700 ms press on the tile body, a tap on the wedge
either way and a tap on the body all unchanged; and the control list's two
history rows as the canvas draws them.

## [1.0.0-alpha.1.70.0] - 2026-12-13

The ground can be shaped by pointing at it. Sculpt is the first palette tile
that is a group of tools rather than a tool, with its own brush, its own kind
of placement and its own modifier keys, and Raise and lower is the first of
the twenty-three tools declared under it.

### Added

- **A SCULPT tile, and the flyout its tools open in.** The tile carries a
  wedge in its corner, as an engine's and a paint program's toolbars do: a
  press there opens the group's tools beside the column, and so does a press
  held on the tile for 400 ms, which is the half a finger finds. The tile then
  shows whichever tool was chosen last rather than a mark of its own, so the
  palette says what a press on it would draw with. The flyout is drawn outside
  the palette's own box, because that column scrolls and anything inside a
  scrolling box is clipped by it, and it is placed from the tile's own
  rectangle so it opens at the tile however far the column has scrolled.
- **The same tools as icon cards on the dock, in folding groups.** `SHAPE`,
  `CARVE`, `WEATHER` and `REGION`, one open at a time as Insert City's
  categories are, and the open one pressed again shuts it and brings the
  brush to the top of the panel. A tool is chosen from either side, and the
  two always agree.
- **`sculpt`, a placement type of its own.** A tool, the path its gesture
  drew, the brush it was drawn with and the tool's own figures. Every handler
  learned it: the file writes and reads it and the schema names it, Select
  picks it by the ground it moved, the outline traces it, the gumball holds it
  flat, the dock steps it, and `buildEnvironment` replays the strokes **after
  every element and before anything stands on the ground** - so a building
  stands on the sculpted ground - **in the order they were drawn** rather than
  in the pipeline's order, because a second pass over the same ground moves it
  again.
- **One stroke, one placement.** The cover tool, Free Paint and Erase gather
  their strokes into a batch, whose region is the union of them: laying grass
  twice lays grass. A sculpt brush raises the ground twice, so a union would
  lose every pass after the first. Each stroke commits the one before it and
  stays in hand itself, which leaves the newest stroke to be stepped on the
  panel or cancelled and everything before it in the world.
- **A brush of four rows, measured in world units.** `RADIUS`, `STRENGTH`,
  `FALLOFF` and `SPACING`, written into the stroke so a stroke picked by
  Select reads back the brush it was made with and stepping a row sculpts the
  ground under it again - the radius and the falloff being the region's shape,
  not figures beside it. The radius is in world units rather than in screen
  pixels, unlike the cover stamp and the paint brush: a landscape brush is a
  size on the ground, and one that changed with the camera could not be read
  back off a stroke at all. It is held to one sample of the ground at its
  lowest, since a brush narrower than that reaches no vertex at full strength.
- **Two rings on the ground under the pointer** - the brush's reach, and where
  its falloff starts. Drawn on the ground and projected rather than stamped on
  the glass, for the same reason the radius is in world units. The band
  between them is the outer half of the radius - the half `FEATHER_SHARE`
  leaves every region, past which a region has no point at full weight left at
  all - and the rings apply that hold as the region itself does, so what is
  drawn is what is laid.
- **Four falloff profiles, carried by the region rather than by the brush.**
  `smooth` is the eased curve every region has always fallen along and is what
  a region that names none still falls along; `linear` is a straight ramp,
  `sphere` a dome steep at its edge, and `tip` a point whose weight rises only
  near the inner ring. They are declared in `js/environment/footprints.js`
  beside the feather, so the ground a stroke moves, the outline Select traces
  round it and the lasso that clips it all read one weight. A region's named
  profile is matched against the table's own keys, so a file naming anything
  the table does not hold falls along the eased curve rather than being handed
  something off `Object.prototype` as its curve.
- **`[` and `]` resize the brush, `Shift` with them steps its strength.** By
  one of the range's own steps, so the keys and the panel's own spinners move
  the brush by the same figure and the panel reads back what the keys did. The
  brackets because every paint program puts the brush size on them, and
  because the builder's tool keys are letters and digits, so neither bracket
  can become a tool's.
- **`Ctrl` held works the tool the other way, `Shift` held smooths.** Both are
  read once at the press, so a key let go of halfway through does not change
  what the stroke was. Smoothing is the brush's rather than any one tool's: it
  averages the ground toward its neighbours from a copy of the heights, so the
  answer does not depend on the order the vertices are walked in, and it takes
  a ridge out without moving the ground's mean height.
- **A pen's pressure scales the strength** where the pointer reports one. A
  mouse reports 0.5 while it is down and a pen that reports nothing reads as a
  full press, so only a pointer that says it is a pen scales anything.
- **Raise and lower**, the tool the others are measured against: the ground
  lifted by its `HEIGHT` at the middle of the brush, by the brush's weight
  elsewhere, and lowered instead with `Ctrl` held. Its arithmetic is one line
  on purpose - a weight, a height and a strength, with nothing read off the
  ground it is moving.

### Changed

- **The `Ctrl` hold that reaches Select stands down with Sculpt live**, and
  with no other tool. The hold ships on `Ctrl` and the brush's invert is on
  `Ctrl`, and one of the two had to give: a modifier that means two things is
  the defect `js/reserved-keys.js` exists to prevent, and the brush's meaning
  is the more specific of the two - it is about the tool the canvas is being
  worked with, while the hold is a way of reaching a different tool, which `Q`
  and the tile both still do. A pilot who wants the hold with Sculpt moves it
  onto another key on the builder's settings, where the brush's `Ctrl` is not.
  `README.md`, `CHEATSHEET.md` and `docs/cheatsheet.html` say so.
- **The way out is pinned to the last column of the narrow palette, not the
  second.** The rule above the media block pins it to the right-hand column of
  two, and the translation of "the right-hand column" is the number of columns
  there are. With the tools the palette now draws, a tile pinned to the second
  of four started a row of its own: the column ran to five rows, 396 px
  against the 338 px a 320 x 560 window leaves it, and the way out and the
  `SAVE / LOAD` bar went below the fold. The test reads the narrow rule now
  rather than the base one.
- **Sculpt takes `3`**, after Insert Plane's `1` and SAVE / LOAD's `2`. By the
  time it joined the palette there was no letter of its own left: `S`, `C`,
  `L` and `P` are reserved, `U` went to Mountain and `T` to Water. The prose
  in `js/build-tools.js` that counts the pool counts fifteen tools and seven
  named keys now, and `js/builder-settings.js` counts the same fifteen.
- **`Sculpt` is a mode verb and `terrain` a mode kind.** `Sculpt
  terrain<raise>` and the twenty-two beside it are declared on the tile, read
  off the group's own list rather than restated. `terrain` is the one kind
  that names no thing: a sculpt tool places nothing and configures nothing, it
  moves the ground a gesture passed over.

Held in Node by 2,810 tests, 39 of them a new `test/sculpt.test.js`, three more
pinning the brush's two rings and the sculpt trail's three colours in
`test/build-overlay.test.js`, and the rest brought up to date where the
palette's own tables are pinned. A mutation
run of 20 mutants caught all 20, and four of them were missed on the first
pass and bought a test each: smoothing reading the heights it is writing,
which makes a stroke lean the way the vertices are walked; the pipeline
replaying only the first stroke of a world; the panel's holder built from the
brush alone, so a tool's own rows read nothing; and the group's tile drawn
with a mark of its own rather than the tool chosen. The other sixteen are the
behaviour itself - every falloff flattened to one curve, the region ignoring
the profile the brush names, the band left unheld so the rings lie about the
stroke, the radius floor taken off, the strength or the invert dropped from
the lift, an unbuilt tool allowed to move the ground, the lasso's clip
dropped, a pen's pressure ignored, a stroke drawn again keeping the brush it
was laid with, strokes gathered into a batch, `SPACING` ungated, the brackets
stepping a choice as a number, the Select hold left on `Ctrl`, and the
modifiers dropped from the press.

Settled in Chromium in six checks on a canvas opened from BLANK CANVAS at
1440 x 900: the tile and its corner wedge, both drawn, on `3`; the flyout
opened by the corner and by a 700 ms hold, standing 8 px right of the tile and
level with it, shut by Escape and by another tile; the dock's `SHAPE` group,
its `BRUSH` of four rows and `RAISE AND LOWER`'s `HEIGHT` under them; the two
rings, 41 px across at a radius of 400 and 155 px at 1600, a scan line through
them crossing four runs of lit pixels rather than two; a stroke that lifted the
ground under it by exactly the 100 units `HEIGHT 200` at `STRENGTH 50%` says,
and a second with `Ctrl` held committed as `invert`; and the brackets moving
`RADIUS` 400 to 500 to 300 and `Shift+]` moving `STRENGTH` to 52%, each read
back off the panel's own row.

Two defects were found there and nowhere else. The panel's holder was built
from `strokeRanges`, which is handed the tile's id and cannot know which nested
tool is live, so every row of the live tool's own section read `undefined` and
threw on every frame - which also stopped the palette and the flyout being
drawn at all, since that work runs after the dock in the same call. And a hold
that opened the flyout was remembered without being scoped to the tile it was
held on or cleared after the press, so once a flyout had been held open no tile
on the palette could be chosen again for the rest of the session. Neither is
reachable from Node: one is a timer and a pointer, the other needs the panel
to be drawn.

## [1.0.0-alpha.1.69.4] - 2026-12-12

Two floors were being called the shortest the page is drawn for, 100 pixels
apart and in the same stylesheet, and the narrow palette column's own width -
what the last version spent to buy its fourth row - was read by nothing but a
literal. Both are the same fault at one remove: a figure stated in prose that
no check is measured against.

### Fixed

- **Which window height is the floor, said the same way everywhere one is
  named.** 320 x 460 is the page's - what a 568 px phone leaves under Safari's
  own bars, which the `max-height: 540px` and `max-height: 479px` rules are
  written against and which `CHEATSHEET.md`, `docs/cheatsheet.html` and
  `docs/controls/index.html` each name in those words. 560 is the narrow
  palette column's alone: the height from which it needs no scroll at all, and
  558 is where that starts. The three sentences that called 560 the page's
  floor - in the narrow palette rule, on the terrain page and in the test -
  now say which of the two they mean, and the stylesheet says in the same
  breath what 460 leaves the column and why the room to reach it is not in
  this grid: the tiles are already at the 52 px a fingertip wants, a fifth
  column runs the width off a 320 px window, and the last 98 px would have to
  come out of the 154 px kept back for the dock. Nothing about the layout
  moved. What answers 460 is the scroll the column's base rule has always
  had, which carries the plane, the tick and the `SAVE / LOAD` bar.
- **The column's width has the consequence check its height has, in the same
  test.** It is derived from the sheet the same way - the column count, the
  track each column is given, the gap, the padding either flank and the
  border - and `left` is read off the base rule, the two held to leaving a
  320 px window the 36 px strip of canvas the rule says it keeps beside the
  column. The tracks carry that derivation rather than the tiles, because
  `repeat(4, 52px)` is definite and a tile grown past its track overflows it
  without the column's own box moving: read in Chromium, 60 px tiles in 52 px
  tracks leave the column 264 px wide and the strip 36 px, while
  `repeat(4, 60px)` with 52 px tiles runs the column to 296 px and the strip
  to 4 px. The tiles are held to their tracks beside it, so a tile wider than
  its track is caught as the overflow it is. The `padding: 0 14px 16px`
  shorthand is read out in full rather than off its end, so the foot that pays
  for the height and the flanks that pay for the width are separate readings.
  The test's name says it asks both axes now.
- **The gap's assertion says what the 8 px buys, which is height.** Four
  columns fit across at the 10 px gap as well - 270 px inside the 300 px the
  column's `left: 20px` leaves of a 320 px window - and what fails at that gap
  is the fourth row, 346 px of content against the 338 px a 560 px window
  bounds the column to. A reader was being pointed at the wrong axis.

Held in Node by 2,763 tests, with two assertions added to `test/page.test.js`,
two rewritten, and no test added or removed - the count is unchanged because
what was missing was a pair of questions inside a test that already existed. A
mutation run of 7 mutants caught all 7, and 5 of them are ones no earlier run
had: the grid at five tiles across, which `1.0.0-alpha.1.69.3`'s own derived
check missed while the column ran 24 px off a 320 px window; the grid widened
on purpose, at `repeat(4, 60px)` with the tiles grown to match, which is the
296 px column the width check is there to stop; the tile grown back to the
60 px the wide sheet draws it at with its track left alone, which overflows its
track rather than widening the column; the column pushed 40 px in from the left
edge; and 24 px of padding either flank. The first four move the derived height
by nothing at all. Of the seven, three are rejected by the derived check and by
no other test in the file - the left offset, the flank padding, and the foot
padding grown past what the bound holds, which is the reading the shorthand
change had to keep. The grid widened on purpose is rejected by the two literals
that match `repeat(4, 52px)` as well, but those are the literals such a run
brings with it, which is why the derivation has to read the track the column is
as wide as rather than the tile drawn in it.

Settled in Chromium at 320 x 560, 558, 557, 540, 539 and 460, on a canvas
opened from LAKESIDE with the control list collapsed. The column is 264 px
wide at `left: 20px` at every one of them, leaving 36 px of canvas beside it.
It carries 332 px of content in a 336 px box, so it scrolls nowhere from
558 px of height up, by a single pixel at 557, and by 98 px at 460 - where
the 238 px it is held to shows the band, three rows of tiles and 12 px of the
fourth, and the plane, the tick and the `SAVE / LOAD` bar are reached by
scrolling. The dock is 134 px at every height below 560 and 136 px at 560,
unchanged.

## [1.0.0-alpha.1.69.3] - 2026-12-11

The 48 px the last version spent on the collapsed list's band, paid back - out
of the palette's grid rather than out of the column's top, so the band keeps
the clearance it was given and nothing it was given that clearance for is
covered. Both halves of the arithmetic the review queued are settled by the one
change, because both were the same 48 px read at two window heights.

### Fixed

- **The way out of a canvas stands above the palette's fold on the shortest
  window again, and the dock has more room than it had before the band.** The
  narrow palette is four tiles across with an 8 px gap rather than three with
  10 px, so the thirteen tools and the tick are four rows rather than five and
  the column is 332 px of content rather than 404. At 320 x 560 the column
  stands at 336 px inside a 338 px bound and does not scroll at all: every tile
  is whole, the `SAVE / LOAD` bar included, where before `1.0.0-alpha.1.69.2`
  only the bar was below the fold and after it the plane and the tick were as
  well. At 320 x 664 the column's foot comes up from 476 to 404 and the dock
  under it runs 414..654 rather than 486..654 - 240 px rather than 168, with
  177 px of scrolling fields rather than 105, against the 216 px and 153 px it
  held before the band was given a row at all. At 390 x 844 the dock's own
  `60vh` is already below the foot and nothing moves, and the 1280 x 900
  layout is untouched.

  The recommendation the review wrote for it - start the column at `top: 34px`
  so the hint band lies over the white chevron band instead - was measured and
  refused. It leaves 12 px of the chevrons that fold the palette away and 8 px
  of the gear that opens the builder's settings, at every narrow size and in
  both of the list's states, so it buys the row back by taking the fold and
  the settings off a phone altogether. The width pays for it instead: the
  column is 264 px rather than 208, so a 320 px window keeps a 36 px strip of
  canvas beside it rather than 92 px - and the chevrons this arrangement keeps
  reachable are what fold the whole column away for a pilot who wants the
  canvas back. Nothing was taken off the 154 px the column keeps back below
  itself; what changed there is the comment, which now says what that figure
  actually reserves on a narrow screen, where the control list lies over this
  column rather than below it.

Held in Node by 2,763 tests, 1 of them new in `test/page.test.js` and 2
rewritten there. The new one is the pin that was missing: the three checks the
last version added all read CSS values, and all three passed while the column
lost a row and the dock lost 48 px, so this one derives the column's own height
from the sheet - the tiles it draws, the gap between them, the bands at its
head and foot, its padding and its border - and asks the two questions those
figures exist to answer, whether the whole column stands on the shortest window
and what is left under it for the dock. A mutation run of 7 mutants caught all
7: the grid put back to three across, the gap left at 10 px, the bound dropped
altogether, the dock pushed 50 px further below the foot, and the three lengths
the column's height is built out of - the chevron band, the `SAVE / LOAD` bar
and the column's foot padding - each grown past what a 560 px window holds, no
other test in the file reading any of those three.

Settled in Chromium at 320 x 560, 320 x 664, 390 x 844 and 1280 x 900, with the
control list in both of its states. Collapsed, no tile is covered by the band,
the first row of tools is whole and answers a pointer at its own centre, all
fifteen tiles do, and the chevrons and the gear are left whole at 34 px and
26 px. Open, the list is unchanged: 0 of its 57 rows is drawn wider than the
room it is in, the heading reads whole, and it still stops above the dock.

## [1.0.0-alpha.1.69.2] - 2026-12-10

The same fault as the last version's control list, on the other axis: a list
that is open and cannot be read. That one was a box with no height on a short
window; this one is a column 66 px wide on a narrow one. The answer is the
opposite of the last one's - there the palette gave height back to the list,
here the list stops trying to share the width at all - because on a phone the
two cannot both be had.

### Fixed

- **The builder's control list is given the width of the window on a phone.**
  Below 640 px it moved out from under the palette into the strip right of it,
  pinned from `left: 244px` to clear a column that is 228 px wide. On a 320 px
  window that strip is 66 px, 36 px of it inside the list's own padding,
  against a widest row that wants 446 px: 55 of its 57 rows were drawn wider
  than the room they were in and all 57 wrapped, into 350 lines and 6,370 px
  of content behind 296 px of window. `CONTROL REFERENCE` wants 166 px, was
  given 36, and came out as `CONTRO` over `REFERE`; `Shift+Right` was cut
  mid-word at `Shift+R`; and `overflow-x` computed to `auto`, so what was cut
  off was reachable only by scrolling sideways as well. At 390 x 844 the rows
  read but the heading was still cut and the list was three times the height
  of the window.

  Clearing the palette and being wide enough to read are the same 320 px of
  window, so one of the two had to give and it is the list: it is a thing read
  and dismissed rather than worked alongside. It now takes the window's own
  margins, the dock's, and lies over the column while it is up, above the
  palette's own depth and darker than the half black it is over the world,
  because at 0.5 the tile marks and the chevrons read through the words. The
  column begins under the band the collapsed list comes to rather than behind
  it, and keeps back below itself the same 154 px it kept back before, counted
  from the lower top - so a window short enough to clamp the column ends it
  where it did, 406 px at 320 x 560, out of a column 48 px shorter, while a
  window tall enough to hold the column inside that bound ends it 48 px lower
  with its top: 68..476 against 20..428 at 320 x 664, where the dock follows
  the foot down and its scrolling fields hold 105 px against 153 px. At
  390 x 844 the dock's own 60vh is already below the foot and it does not
  move. The row the band cost the column at 560 px of height, and the room the
  dock lost at 664, are both queued. The covering itself costs nothing a pilot
  wanted: a tap anywhere on an open list puts it away, as `H` does, and a
  machine with no keyboard opens a canvas with it already collapsed to its
  hint line - which is a band across the top that covers no tile at all.

- **The five items the last version archived carry an account of their work.**
  Each item in `## Complete` had its `**Issue**` and its `**Goal**` and
  nothing saying what was actually done, where the five above them in the same
  section each carry a `- **Settled**:` paragraph - so the section read half
  with an account of the work and half without, and the half without was the
  newer half. All ten carry one now.

Held in Node by 2,762 tests, 2 of them new in `test/page.test.js` and a third
rewritten there - the narrow block's shape, the list lying over the column
with a tap away from it, and the room a 320 px window leaves it against the
166 px the heading alone wants - and by a mutation run of 8 mutants, all 8
caught: the list pinned back into the 66 px strip, left at the column's own
depth, and left at the half black it is over the world; the column back up
behind the collapsed band and keeping back nothing for it; the list run down
to the dock's own top edge; the keyboardless start going; and the tap that
puts an open list away going.

Settled in Chromium at 320 x 664, 320 x 560, 390 x 844 and 1280 x 900 in 52
checks. At every size no row is drawn wider than the room it is in - 0 of 57
against 55 of 57 before - and the heading reads whole; at 320 px the list is
1,458 px of content in 81 lines against 6,370 px in 350, and the rows wrap
rather than being cut. The open list never reaches the dock, a tap on it puts
it away, and collapsed it is a 38 px band from which the first tile is clear,
with `H` closing it and opening it again at every size. What a tap gives back
is the column, not everything in it: at 320 x 560, the shortest window the
column stands whole on, it was already scrolling and the 48 px it lost puts
the plane, the tick and the `SAVE / LOAD` bar below its fold where before only
the bar was. All seventeen tiles still take a press at that size, so the way
out is a scroll away rather than out of reach.

## [1.0.0-alpha.1.69.1] - 2026-12-09

The two panels the last version's new rows outgrew, and three smaller things
the same review turned up. Both panels were cases of old code that the rows
made reachable rather than of anything the rows did wrong, so both are fixed
where they live - the menu machinery every settings screen shares, and the two
stylesheet rules that decide how tall the control list may be.

### Fixed

- **The menu cursor is no longer pulled back by a resting mouse.** On a
  settings card taller than the window, walking the cursor down with `S` or the
  down arrow stopped reaching rows the moment the card had to scroll: at
  1400 x 900 twenty-eight presses landed on 17 of the builder's 26 rows,
  cycling around rows 7 to 16 and never reaching the tool rows, the reset or
  `BACK`; at 390 x 844 it reached 14 of 26 and at 320 x 664 it reached 13. The
  cause was three correct things meeting. `MenuList.render` asks the row the
  cursor has just reached to be seen, the card scrolls to show it, and a
  *different* row slides under the stationary mouse - for which the browser
  raises `mouseenter` by itself, with no mouse movement behind it. Read as the
  mouse choosing that row, it put the cursor back where the hand was. The two
  are now told apart by the only thing that differs: a pointer event is the
  hand's own doing when the pointer has moved since the last one a menu acted
  on, and a scroll under a resting hand has not moved it. `mousemove` is
  listened for beside `mouseenter` for the other half of it - the one row a
  scroll parks under the pointer is already under it, so it is crossed onto
  nowhere, and without the move the pointer could never choose it at all. The
  fix is in `js/menu.js`, so every screen drawn from that machinery gets it:
  the game's own settings screen had the same sawtooth and was never touched by
  the version that made it reachable.

- **The builder's control list is never an open box with nothing in it.** On a
  window 700 px tall or shorter the list was drawn as an empty bar - the box
  26 px at 700 px and 20 px of bare padding at 674 px and below, against
  1,075 px of content in 57 rows, so not one row could be read and no scroll
  reached one; at 620 px the bar was drawn across the palette's own way out.
  `#build-help`'s `max-height` subtracts the palette's foot, which is a fixed
  640 px at any window height, so the subtraction went to nothing at 674 px and
  negative below it, which clamps to zero. The rule now carries a floor of
  120 px - a heading and four rows - and the palette column carries a
  `max-height` and an `overflow-y` of its own, keeping back exactly that floor
  and the gap above it. So the column scrolls on a short window rather than
  running its foot off the screen, which is the same squeeze seen from the
  other side: the `SAVE / LOAD` bar was partly off screen at 620 px before
  this. The
  two rules are written against each other and a test holds them to it, because
  a floor the palette has already taken is a floor in name only.

- **The interrupted tool's own tile answers a press again.** With Mountain live
  and the Select hold down, a click on Mountain's unlit tile did nothing at all:
  `chooseBuildTool` refuses a tool already live, and the hold leaves
  `state.tool` on the tool it interrupted, so the one tile that reads as worth
  pressing was the one that was refused. It now means the hold let go of, which
  is what the comment on `state.selectHold = null` beside it already said - a
  tool chosen outright is the last word on which one is live. It means that and
  nothing else: the draft the hold was keeping is still in hand and nothing is
  asked about leaving a tool that is not being left, and a press on the tile
  that really is live, with nothing held, still changes nothing.

- **`strokeHolderFor` reads the live tool rather than the field.** It was the
  one reader left asking `state.tool` which tool is live, sitting beside
  `strokeValues`'s own default, which asks `liveTool`. Nothing failed on it -
  all three live callers hand an id in - which is what made it a trap rather
  than a defect: the next caller to leave the id off would have got the holder
  of the tool a hold interrupted, from two defaults in one file disagreeing
  about which field answers.

- **Two comments about the tool key pool counted keys the pool does not hold.**
  `TOOL_KEY_VALUES` in `js/builder-settings.js` said the pool was 25 keys; it
  is 22, which the paragraph over `TOOL_KEY_POOL` adds up correctly and which
  the last entry states. And that paragraph said four of the table's keys have
  no letter of their own left in them; six are by that test - `Q` for Select,
  whose `S`, `L` and `C` are reserved while `E` went to Erase and `T` to Water,
  and `K` for Snow, whose `S`, `O` and `W` are reserved and whose `N` went to
  Sand, were named exactly as `B`, `J`, `1` and `2` were. Both are what the next
  reader measures the table against rather than counting it again, which is why
  they are written out at all, and a figure that disagrees with the array
  beneath it is worse than no figure.

Held in Node by 2,761 tests, 9 of them new - four in `test/menu.test.js`, four
in `test/tool-keys.test.js` and one in `test/page.test.js` - and by a mutation
run of 13 mutants, all 13 caught: every crossing reported again; the pointer
never waking; only sideways movement counting; a press leaving the pointer
resting; an event with no point read as no movement; the list losing its floor;
the palette no longer scrolling; the palette keeping back less than the floor;
the palette keeping back a gap of its own; the stroke holder reading the field
again; the interrupted tool's tile refused again; the guard on the tile that
really is live going; and the hold left standing after the tile is pressed. The
two comments carry mutants of their own, in a run of six, all six caught: the
pool miscounted as 25 keys, the tools that carry one as twelve, the named keys
as four, the pool's letters as eleven, the letters missing from it as thirteen,
and the spare digits as seven. They can be mutated at all because the figures
they state are the ones `test/tool-keys.test.js` counts out of the pool and the
table.

Settled in Chromium at 1400 x 900, 1280 px wide and on two phone sizes in 85
checks. With the mouse read back as resting on a row of the card, the down
arrow, the up arrow and `S` each walk all 26 of the builder's settings rows in
order and wrap once, at 1400 x 900, 390 x 844 and 320 x 664, where the card
holds 1,465 px, 1,676 px and 1,876 px of content in 826 px, 774 px and 609 px;
the game's own settings screen walks all 25 of its rows the same way. The mouse
still chooses the row it crosses onto, still chooses the row it is pressed on,
and - after eighteen presses have walked the cursor clear of it and scrolled
the card underneath - one pixel of movement hands the row it is sitting in back
to it. The control list was read at ten window heights from 1000 px down to
560 px: at every one it shows at least one row, scrolls to its last, starts
below the palette's foot, and leaves the way out and the `SAVE / LOAD` bar on
screen and clear of it, with `H` collapsing it to its hint line and opening it
again. Below 794 px the palette scrolls - 620 px of column against the 174 px
it keeps back - measured scrolling at 720 px and not at 800 px, where before
this its foot stood at a fixed 640 px and ran off the bottom of any window
shorter than that.

## [1.0.0-alpha.1.69.0] - 2026-12-08

The older half of the dock's label column, decided rather than fixed; the two
ways a tool is reached without pointing at its tile, which is the habit every
level editor has and this builder lacked; and the first of the worlds the
simulator ships, with the file, the list and the two surfaces that offer them.

The label column is the half the coarse-pointer fix could not reach. Under a
finger a label was given its own row, because a row there is 32 px and the
label's own line costs 13 of it. Under a mouse a row is 18, so the same line
costs more than the row it is added to, and what it would buy is less: the two
19 character labels the town element writes are read in full over two lines
today, in a row that grows from 18 px to 24 rather than cutting them. That is
now written over the rule, with the two ways it refused, and the test that
recorded the shortfall records the decision instead - including that nothing
in those rules holds a label to one line, which is the only way the wrap stops
being readable.

### Added

- **A key held reaches Select, and the release puts the tool back.** `Ctrl`
  held on a canvas makes Select the live tool for as long as it is down: the
  dock, the lit tile and the cursor all follow it, and the key coming up leaves
  the tool that was live exactly as the hold found it. It is a hold rather than
  a change of tool, and that is the whole of why it exists - a change of tool
  settles the draft, so picking a placement in the middle of a run of road cost
  the draft or a question about it, and then a second change coming back. Held,
  nothing is committed, nothing is asked, and the draft in hand is still the
  draft. `state.selectHold` stands beside `state.tool` rather than over it, and
  `liveTool` in `js/build-mode.js` is where the two are read as one answer: the
  twenty-five readers that asked `state.tool` which tool is live now ask it,
  because a reader left behind is not a hold that half works but a canvas whose
  panel says Select while a click drops a mountain. **Any other key going down
  ends the hold**, which is what keeps `Ctrl+Z` an undo and the clipboard's two
  the clipboard's - nothing is listed as an exception, since the rule covers
  whatever a modifier is read with later. The hold is read ahead of the `alt`
  swallow in `onBuilderKey` for the one reason that branch returns: a pilot who
  moves the hold onto `ALT` would otherwise have a key that did nothing at all.
  A pick or a marquee made under the hold with an edit in hand still asks
  `ACCEPT EDITS`, as it does on Select itself, and **the question carries
  Select**: a confirm takes every key, so the release that would have ended the
  hold never arrives, and an answer that put the interrupted tool back would
  leave a pick held under a drop tool - which lays nothing at a click, since
  `dropDraft` refuses a draft its own tool did not begin.

- **A key of its own for each tool.** Each built tool carries one - `Q` Select,
  `B` Lasso, `U` Mountain, `G` Grass, `N` Sand, `T` Water, `K` Snow, `R`
  Runway, `I` Free Paint, `E` Erase, `X` Extrude, `J` Insert City, `1` Insert
  Plane and `2` SAVE / LOAD - declared with the tool in `js/build-tools.js`, so
  one added to the palette later brings its own, and shown on its tile beside
  the name it already carried on `title` and `aria-label`. It is read on a
  canvas where no edit is in hand and with nothing held: a letter that opened
  `ACCEPT EDITS` would be a key doing something a pilot had no way of seeing
  coming, and the hold above is the answer for an edit in hand. The press goes
  through the tile's own answer, so a key and a click can never come to choose
  a tool differently. `TOOL_KEY_POOL` is the twenty-two keys the palette may
  use: the twelve letters nothing a canvas or the game already reads answers
  to, and the ten digits. `Z`, `Y` and `V` are left out for the pilot rather
  than for the code - bare they are free, but a hand that misses `Ctrl` while
  meaning to undo should not get a different tool for it.

- **A `TOOL KEYS` heading on the builder's settings**, carrying both: the
  switch for the hold and the key it is held on - `CTRL`, `ALT` or `SHIFT`,
  with the row saying what the other two cost - the switch for the tool keys,
  and a row for each tool showing the key that makes it live. A tool's row
  steps over the whole pool and walks past the keys its neighbours hold, so two
  tools can never come to share one, and a key moved there is the key the tile
  says, the key the control list names and the key a canvas reads.

- **Starter worlds, and the first of them.** `worlds/` holds built worlds the
  simulator ships, each an ordinary environment file saved through the
  builder's own `SAVE ENVIRONMENT…` - there is nothing a shipped world holds
  that a pilot's cannot. With no build step and no server to ask what a folder
  holds, the folder carries its own list in `worlds/index.json`: a name, a line
  saying what each world is, its file and a picture of it, read in one request
  rather than fetching fourteen worlds to draw fourteen rows. `STARTER WORLDS`
  is a section of the `SAVE / LOAD` panel - a card per world, its picture
  across it and its name under, the line beneath saying what the chosen one is,
  and `LOAD STARTER` unpressable until a card is pressed - and the settings
  list the same worlds among the worlds that can be flown, after the presets.
  Both go through the door a file the pilot chose goes through:
  `adoptChosenWorld` in `js/main.js` is the one call the settings' two rows
  share, and `loadIntoCanvas` the one the dock's two share, so a starter and a
  file cannot come to be loaded differently. **A shipped world is not a trusted
  one** - it is read through `readEnvironmentDocument` and refused on the same
  terms - and the suite reads every file in the folder through that same door,
  so a world the repository ships that this version would refuse fails here
  rather than in front of a pilot. `LAKESIDE AIRSTRIP` is the first: a strip, a small apron and the
  trainer on the lakeside base, with the start point on the strip.

### Changed

- **The dock's label column under a mouse is described rather than widened.**
  The 130 px the row's three fixed columns and three gaps leave the label holds
  67 of the 69 labels the ranges can write; `BUILDING HEIGHT MIN` and `MAX` are
  19 characters and 144.44 px, so both read as two lines and the row grows from
  18 px to 24 for the second. The two other ways were weighed and refused in
  writing: 16 px taken off the marks or the reading narrows a target a pilot
  presses on every edit, or clips a figure, to settle two labels out of 69; and
  dropping the label's letter-spacing to 0 fits 19 characters with 4.6 px to
  spare, where the coarse column has 130, so one character more added to any
  element later would wrap again with nothing to say the margin had gone.

- **The dock follows the hold.** A draft in hand takes the panel, except under
  the hold, where Select is live and the panel is Select's - a dock headed
  `BUILD MOUNTAINS` with Select's tile lit and a click picking is the
  half-state the hold exists to avoid. The draft is untouched behind it and its
  rows are back, row for row, on the release.

Held in Node by 2,752 tests, 18 of them new in `test/tool-keys.test.js` and 16
in `test/starter-worlds.test.js`, and by a mutation run of 21 mutants, all 21
caught: a row holding its label to one line; a third label joining the pair the
mouse column cannot hold; the live tool read off `state.tool` alone; the hold
written over the tool rather than beside it; a tool chosen outright leaving the
hold standing; the key coming up no longer letting it go; the hold read after
the `alt` swallow; the dock keeping the draft's panel under a hold; a tool put
on the key that frames the selection; two tools on one key; a key read with an
edit in hand; a tool's key stepping onto its neighbour's; the tiles naming the
key the palette shipped rather than the one it is on; a list naming a file
outside the folder; a list read half way; a world listed under its bare name;
`STARTER WORLDS` taken off the panel; `LOAD STARTER` pressable with nothing
chosen; the question forgetting which world it was asked about; a shipped world
drawn among the options; and a world's card back at the 90 px every other card
is held to.

Settled in Chromium at 1280 x 800 and 1400 x 900 in 116 checks across two
scripts. On a `LAKESIDE` canvas with every `WORLD:` section open, Select writes
78 label rows: the two `BUILDING HEIGHT` labels read over two lines in 24 px
rows, the other 76 read as one line, no label anywhere is cut, and the column
measures the 130 px the stylesheet is read as leaving. With a mountain in hand,
`Ctrl` down lights Select's tile and heads the dock `SELECTION MODE` with the
draft still in hand and nothing asked; the release puts `BUILD MOUNTAINS` back
with the same draft; and with the mountain committed, `Ctrl` held and `Z`
pressed walks it back - an undo, not a tool change, with Mountain still the
tool and the hold ended by the second key. Each of the fourteen keys makes its
own tool live and begins no edit, every tile reads `Mountain (U)` and so on,
and `G` with an edit in hand changes nothing and opens no question. The
`STARTER WORLDS` card draws the world's own picture, `LOAD STARTER` opens
`Lakeside Airstrip` onto the canvas with its four placements, its start point
and its trainer, a mountain built over it is asked about through `REPLACE THE
BUILT WORLD` and the card's world comes back on `YES`, and the settings' row
fetches it, flies it and says `loaded Lakeside Airstrip` under itself.

## [1.0.0-alpha.1.68.4] - 2026-12-07

The two found issues 1.0.0-alpha.1.68.3's own check turned up. Both are about
the start point and what stands under it: one surface saying which of two
heights it means, and one surface losing the ground the other was measured
against.

### Fixed

- **The builder and the settings drew two figures for one start point, with no
  word on either saying which height each one is.** Insert Plane's
  `SELECT STARTING POINT` writes `HEIGHT FEET`, the height above the ground
  under the point; the settings' `START ALTITUDE`, held by that same point,
  says the height above sea level the flight opens at. Both are right and they
  are never the same figure - read in one sitting on a Highlands build, the
  dock said `10000` and the panel said `11759 FT` for the one point, the 1,759
  feet between them being the ground - and nothing a pilot could see said why.
  The dock section's status line was empty from the moment a point was placed,
  and `START ALTITUDE`'s own note, which does say *the height above sea level
  the flight opens at*, is replaced by *set by this environment* for exactly
  as long as the point is holding it. So at the moment the two surfaces
  disagreed, neither was explaining itself.

  **The word goes where the section already had somewhere to put one.**
  `START_HEIGHT_NOTE` stands beside `START_HINT` in `js/build-panel.js`, and
  `planeContent` writes it into the start section's status line when a point
  is placed rather than writing an empty string. The section now says how to
  place a point, and then what the figure it wrote out means. The held row's
  note is deliberately left alone: *set by this environment* is what says the
  row is not the pilot's, so the two notes say different things on purpose,
  which a test of its own now asserts.

- **The `RUNWAY` box turned over lost the world's own rows a build was kept
  with, so the ground moved under what was built on it.** A build is kept with
  five things - its placements, its start point, its plane, its conditions and
  the environment's own rows as the canvas left them - and the strip turning
  over kept four. `setEditorWorld` refilled `state.elements` from the preset on
  every call that was not its early return, while the four were cleared one
  branch up under `state.chosen !== wanted`, which is why they survived and the
  rows did not. A Highlands canvas whose mountain row was stepped from
  `[180, 500]` to `[500, 900]` and built on read peaks of 758 and 730 units;
  one press of the box and the same two points read 412 and 399, with the
  built mountain still standing on them and nothing on the panel saying the
  world had changed. Pre-existing, and found while checking the half of the
  previous version's work that must *not* change.

  **Only the strip's own row is swapped.** The new `withStripRows` in
  `js/element-editor.js` is the shape both callers take: every row that is not
  the strip's, left as it stands, then the strip's rows afresh off the
  environment, which is where the pipeline cuts them. `keepBuiltWorld` already
  had that shape and now shares it; `setEditorWorld` takes it when the world is
  unchanged and the strip is not, and fills from the preset only when the world
  itself changed. This makes *laid after what was built* true of the ground as
  well as of the placements, and it keeps a pilot's own row edits in the
  settings' element panel across the box too, which were lost the same way.

Held in Node by `test/world-conditions.test.js` and
`test/insert-plane.test.js`, 2,717 tests in all. The new tests are the two
defects stated as questions: a build kept on `highlands` whose mountain row
carries `[500, 900]`, the strip turned on and off again, and the row asked for
after each; the strip's own row asked for separately, so keeping the rows is
not keeping a strip that was turned off; `editorPlacements` asked after the
toggle, which pins the ground rather than the rows alone; and the start
section's status line read with no point and with one, against the hint and
against the held row's note. One more was promoted out of the Chromium reading
of the note on a phone, where the dock is a window a few rows deep: the line is
news to `statusToShow` either way it changes, where the empty line it replaced
was deliberately passed over, so the draw that writes the note is a draw that
scrolls to it.

Seven mutants, each caught by the tests named for it, with every file restored
from a byte copy and the restore checked: the status line emptied once a point
is placed, which is the defect itself; the note rewritten to name a height
without saying which ground it is from; the note written into the hint instead,
so a section with no point reads it; the rows refilled from the preset on every
call again; the rows kept across another world chosen too, which is the
over-correction; the strip's own row kept by `withStripRows`, so the box could
never take it away; and the strip's rows never added back, so the box could
never lay one.

Settled in Chromium at 1400 x 900 in 13 checks across two scripts. On a
Highlands canvas with Insert Plane live and no point placed, the dock draws
the hint alone; a point at `[180, -240]`, heading 95, written at 10,000 feet
above the ground draws the note under `HEIGHT FEET 10000`, over two lines of
274 x 29 px, at 11 px in `rgb(201, 209, 214)` - while the settings' own
`START ALTITUDE` for that point reads `10021 FT` under *set by this
environment*, the 21 feet between them being the ground there. On the strip
check's own world, a build kept on a mountain row stepped to `[500, 900]` and
the `RUNWAY` box pressed once: the row still reads `[500, 900]`, the peaks the
built mountain stands on still read 758 and 730 against the 412 and 399 they
went to before, and of 49 sample points only the four the strip's own grading
reached moved at all, by at most 6 units.

## [1.0.0-alpha.1.68.3] - 2026-12-06

The two found issues 1.0.0-alpha.1.68.2's own work turned up. Both are
questions of which of two things a figure belongs to, and both were answered
the way the code already answered them somewhere else.

### Fixed

- **A world's own conditions outlived the build they were kept with.**
  `setEditorWorld` cleared the placements, the start point and the plane when
  a different preset was chosen and left `state.conditions` standing, while
  `releaseBuiltWorld`, further down the same module, cleared all four. The
  conditions kept with a build therefore survived the build being thrown away,
  and were then read as the *new* preset's own: `flownConditions` asks only
  whether `state.chosen` matches, and `chosen` had just been set to the new
  world. So a storm kept on one world followed the pilot to a preset that
  never had one, and `builtWorld` reported that preset as a build to go back
  to, a condition alone being enough to make one.

  **The conditions go with the build**, which is what `releaseBuiltWorld`
  already said and what `keepBuiltWorld` writes them under: they are the
  world's own, laid on ground the next preset never had, so `setEditorWorld`
  now clears them beside the other three. Turning the runway on or off still
  keeps all four - the strip is laid after what was built rather than instead
  of it - and that half is now held by a test of its own, a mutant having
  shown nothing was asking it.

- **The held `START ALTITUDE` row read a height measured from the ground on a
  row that says it means the height above the sea.** `holdStartFields` held
  the row at `Math.round(point.heightFeet)`, and a start point's `heightFeet`
  is measured from the ground under it - `startAtPoint` opens the flight at
  `ground + feetToAltitude(heightFeet)`. The row declares the other thing, in
  `js/config.js`: *the height above sea level the flight opens at*. The two
  therefore disagreed by the height of the ground at the point - 131 feet on
  the UI/UX check's own world, thousands on a highland one, where a point
  1,000 feet above ground standing 3,000 drew `START ALTITUDE 1000 FT` for a
  flight that opened at 4,000. The pilot could not read the opening altitude
  off the panel, which is the row's stated job.

  **The row says the altitude the flight opens at**, which is the reading its
  own note already promised and needs no second note to explain. The new
  `startAltitudeFeet` in `js/start-point.js` is that one reading -
  `altitudeToFeet(ground + feetToAltitude(point.heightFeet))`, the same
  expression `startAtPoint` opens the flight with, in the row's own unit - and
  `holdStartFields` takes it as a second argument beside the point. The caller
  works it out because the ground under the point is the one figure a pure
  module cannot ask for, so `js/main.js` gained `worldStartAltitudeFeet`,
  handing the terrain lookup over the way `buildStart` already hands it to
  `startAtPoint`. Both are wanted: a caller that works out no altitude holds
  nothing, rather than holding the row at the figure this item was queued for.

  The builder's own `HEIGHT FEET` row on the Insert Plane panel still reads
  the height above the ground, that being the height it is placing. The two
  surfaces now say different figures on purpose, and the docs say which is
  which.

Held in Node by `test/world-conditions.test.js`, `test/insert-plane.test.js`
and `test/page.test.js`, 2,713 tests in all. The new tests are the pairs that
disagreed: a build kept on `highlands` with a storm, a start point and a
plane, a different preset chosen, and `flownConditions` and `builtWorld` asked
what they answer for it; the same build with the strip turned on and off, and
the conditions still there; `startAltitudeFeet` and `startAtPoint` asked for
the same point and the same ground and asserted exactly equal; and the held
row read as drawn, saying the 2,732 the flight opens at rather than the 2,600
the point stands above the ground.

Nine mutants, each caught by the tests named for it, with every file restored
from a byte copy and the restore checked: the conditions left standing when a
preset changes, which is the defect itself; the conditions cleared on every
call, so a strip turned on loses them too; the altitude row read off the point
again; the altitude not wanted by the holder, so a caller that works out none
holds the row at nothing; `startAltitudeFeet` left in world units; the ground
left out of it, which is the mismatch in one line; a point that is not one
answered with a figure rather than null; and both of `js/main.js`'s call sites
put back to the forms they had. Two of the nine survived the first pass and
were answered by adding the tests they named - the strip toggle, and the
non-points `startAltitudeFeet` is handed whenever `holdStartFields` is handed
one.

Settled in Chromium at 1400 x 900 in 25 checks, flying the UI/UX check's own
world - a Blank Canvas naming hour 6.5, dayTurns false, stormy, fog 1.5, sea
level 40 and a start point at `[180, -240]`, heading 95, 2,600 feet above
ground that stands 131 feet up. On the built world the panel draws
`START ALTITUDE ‹ 2731 FT ›`, still dimmed under *set by this environment*,
against a flight that opened at 832.68 units - the same 2,731 feet - with 728
inked pixels at contrast 8.15, so the figure is drawn rather than passed over
an empty row. Clicking `HIGHLANDS` then leaves the editor's conditions `{}`,
0 rain drops, lightning false and a sky density of 0.00035, where the review
that queued the item read 5,200, true and 0.000525; both `WORLD` rows read
`NORMAL` and `CLEAR` again at full opacity with their own notes back, both
start rows are let go, `START ALTITUDE` is the pilot's `1390 FT` and steps,
and `builtWorld` answers null. The two screenshots show the storm and its
absence.

## [1.0.0-alpha.1.68.2] - 2026-12-05

The found issue the UI/UX review queued against 1.0.0-alpha.1.68.1's own
fix: with the held rows finally drawn dimmer, what they were saying became
legible, and all four of them were saying the wrong thing.

### Fixed

- **A settings row drawn held read the pilot's own value rather than the
  value holding it.** Flying a world naming stormy weather, fog 1.5 and a
  start point of its own at heading 95, 2,600 feet above the ground, the
  panel read `FOG DENSITY NORMAL`, `WEATHER CLEAR`, `START HEADING 000 DEG`
  and `START ALTITUDE 1390 FT` - the pilot's four stored settings, each
  under a note saying somebody else had set it. `syncSettingsEntries` wrote
  `entry.value = state.values[entry.id]` for an `OPTION_ENTRY` whether or
  not the row was locked, while the `TOGGLE_ENTRY` branch eight lines below
  it did the opposite under a comment giving the reason: a box that says one
  thing while the world does another is a box nobody can read. The same
  sentence applies to a row, so a held row now reads what holds it, and the
  comment saying why sits over both branches.

  The two holders carry their values rather than only their row names, which
  is what they had no way to say before. `holdStartFields` takes the start
  point - `{ at, heading, heightFeet }` - in place of the boolean it took,
  and `holdWorldFields` takes the world's conditions in place of a list of
  ids, which is the shape `worldConditions` already answers in; the filtering
  that drops a condition with no row on the panel moved into it, so
  `heldConditionRows` in `js/main.js` has gone and the one list of the
  panel's rows is in `js/settings.js`. Both now report a change when a row
  they already hold moves to a new value, so a world turning its start point
  or thickening its fog redraws the row rather than leaving yesterday's
  figure under today's note.

  **The pilot's own settings are untouched**, which matters beyond tidiness:
  `applyWorldConditions` reads them as its fallback -
  `flownWeather(named, currentOption(this.settings, WEATHER_OPTION))` - so a
  hold that wrote over them would lose the setting the pilot gets back on
  leaving the world. Only what is drawn changed. A start point's height is
  rounded to whole feet for the row, the way the builder's own
  `SELECT STARTING POINT` row shows the same figure, since a height set in
  metres is kept in fractional feet underneath; nothing else is converted,
  both rows already being on degrees and feet.

  A world may hold a row at a figure the row does not itself offer - a file's
  fog is any number from 0.25 to 2, where `FOG DENSITY` offers five of them -
  and `optionValueLabel` has no label for one off its list. The figure as
  written is what the row says then, because a held row drawn blank reads as
  a row with nothing in it, which is worse than the wrong label this replaces.
  The same holds for a value outside a row's own range: a start point stands
  up to 10,000 feet where `START ALTITUDE` stops at 8,000, and a held row
  reports rather than offers.

Held in Node by `test/world-conditions.test.js`, `test/insert-plane.test.js`
and `test/page.test.js`, 2,709 tests in all. The new tests read the rows as
drawn rather than the state behind them: the two conditions held at the
world's `1.5` and `stormy` read `HEAVY` and `STORMY` while `state.values`
still holds the pilot's `1` and `clear`, and letting the hold go puts both
labels back; the two start rows held at a start point on the UI/UX check's
own heading, 2,732 feet up, read `095 DEG` and `2732 FT` where the panel
had read `000 DEG` and
`1390 FT`; a fog of 1.33 reads `1.33` rather than blank; a height of 2732.48
reads `2732 FT`; and a start point that is not one - a boolean, an `{ at }`
with no heading - holds nothing rather than holding the rows at nothing.

Fourteen mutants, each caught by the test named for it, with every file
restored from a byte copy and the restore checked: the held row drawn from
`state.values` again, which is the defect itself; the row drawn from the hold
whether or not anything holds it, so an unheld row reads blank; the label
taken from `optionValueLabel` alone, so a held figure off the list draws
blank; each holder recording its rows at `undefined`; `holdWorldFields`
holding a condition with no row on the panel; the start height reaching the
row in fractional feet; anything at all holding the two start rows, a boolean
included; each holder's change detection reading the ids and not the values,
so a moved condition or a turned start point reports nothing; a held start
row read out of the world's conditions; and both call sites in `js/main.js`
put back to the name-only forms they had.

One mutant survived the first pass and was answered by removing code rather
than by adding a test: the `entry.locked` guard in front of the held value
was a second reading of what `heldOptionValue` already answers, since it
returns undefined for a row nothing holds. The guard is gone and the line is
shorter for it.

Settled in Chromium at 1400 x 900, flying the UI/UX check's own world - a
Blank Canvas naming hour 6.5, dayTurns false, stormy, fog 1.5, sea level 40
and a start point at `[180, -240]`, heading 95, 2,600 feet: the four held
rows read `FOG DENSITY ‹ HEAVY ›`, `WEATHER ‹ STORMY ›`,
`START HEADING ‹ 095 DEG ›` and `START ALTITUDE ‹ 2600 FT ›`, each still
dimmed under its own note, against 5,200 rain drops and a sky density of
0.000525 actually in force, with `state.values` still reading `clear` and
`1`. The screenshots show all four. `START ALTITUDE` reads the start point's
2,600 feet rather than the 2,732 the flight opened at, which is right and
worth saying: a start point's height is measured from the ground under it,
and the ground there stands about 130 feet up.

## [1.0.0-alpha.1.68.1] - 2026-12-04

The four found issues a UI/UX review queued against the world's own
conditions: one row drawn wrong on a screen the docs already described
correctly, one guard whose two clauses were the wrong way round, and two
comments each refuted by the code they sit over.

### Fixed

- **A settings row the world being flown holds was drawn no dimmer than one
  the pilot may still move.** `holdWorldFields` marks `FOG DENSITY` and
  `WEATHER` locked and writes `set by the world being flown` under each, and
  both refuse a press - but the dim-when-held rule in `index.html` named
  `#builder-settings-auto`, `#settings-start` and `#element-editor-menu`, the
  three lists that could hold a row before the world's own conditions were
  added, and not `#settings-options`, which is the list those two rows are
  drawn into. So the only thing saying they were held was the note, and a
  press on them was silent. `#settings-options li.locked` is now on the rule
  beside the other three. `docs/terrain.html` already said each row a flown
  world sets "is drawn locked"; it is now true as well as written.
- **A paste handed a point as a list was taken rather than refused, and
  landed where the copy was taken from.** `pasteClipboard`'s guard read
  `if (!Array.isArray(point) && !(Number.isFinite(point?.x) &&
  Number.isFinite(point?.z)))`, whose `&&` refuses a point only when it is
  *neither* a list nor an `{ x, z }` - so no list was ever refused, with or
  without its own `x` and `z`. A list therefore passed, `point.x` was
  undefined, `dx` and `dz` were `NaN`, and the paste went down at the middle
  the copy was taken from while reporting its count as though it had landed
  under the pointer. The clauses are now `||` rather than `&&`, so a list is
  refused by name. Nothing on the page reached it - `pasteSelection` hands
  over `{ x, z }` and `pickCanvasPoint` answers in that shape - so this was
  the guard being wrong rather than a paste being wrong.

### Internal

- **The comment over a pick's dock answers gave a reason `selectedPlacements`
  refutes.** It said `DUPLICATE` and `ERASE` are the selection's because "a
  duplicate taken here would copy the placement as committed rather than as
  the panel has it". It would not: a pick is a draft standing on its
  placement, `selectedPlacements` hands the draft back, and
  `duplicateSelected` copies it as the panel has it - which
  `test/multi-select.test.js` has pinned since the clipboard landed. The real
  reason is the one the comment over the selection's own answers, a dozen
  lines above it, already gives: they write the world at once, with `UNDO` on
  the bar as the way back, so a duplicate taken on a pick commits a copy that
  the `CANCEL` beside it does not take back, and the panel would carry two
  answers that each look like the way out of the last thing done. The answers
  stay the selection's and the comment now says why, with the stale-copy
  reading named as the one it is not.
- **`Sky.setDay`'s docstring claimed a guard that is not in it.** It read
  "Nothing changes for a day already on that pair", which `setDay` does not
  test: it runs `createDayNight` every call, so handed a world's own pair it
  rewinds the day to that world's hour however far the flight has flown. The
  once-per-world reading is `applyWorldDay`'s `if (this.worldDay === key)
  return;` in `js/main.js`, in the caller because only the caller knows which
  world is being flown. The docstring now says what the method does - sets
  the pair, every call - and names where that guard lives, so the two
  accounts are one sentence apart rather than contradicting. No code moved.

Held in Node by `test/page.test.js` and `test/multi-select.test.js`, 2,699
tests in all. The new page test derives the lists a held row can reach by
locking every row that can be locked - a world's start point, a world's own
conditions, the runway box a takeoff holds, and the moments `ALL` holds - and
asserts the dim rule's selector list is exactly those lists and the element
editor's, so a group that starts locking rows and has no list named for it
fails there rather than shipping undimmed. The paste test hands
`[1200, -400]` over with two placements selected, two rather than one because
a selection of one stands a draft in for its placement and a draft in hand is
refused a line earlier - which would read as the list being refused when it is
not. The duplicate-on-a-pick test now carries the cancel the comment rests on:
the copy outlives `CANCEL`, the picked placement goes back as it was
committed, and `UNDO` is what takes the copy back.

Four mutants, each caught by the test named for it, with every file restored
from a byte copy and the restore checked: `#settings-options li.locked`
removed from the dim rule; `optionHeld` reading only `startFieldHeld`, so the
options list drops out of what the test derives rather than out of the
stylesheet; the paste guard's `||` put back to `&&`; and `DOCK_DUPLICATE`
added to a pick's answers.

Settled in Chromium in 18 readings over one check, at 1400 x 900, flying a
Blank Canvas world naming hour 6.5, dayTurns false, stormy, fog 1.5 and sea
level 40: `FOG DENSITY` and `WEATHER` read an opacity of 0.6 against the 1 of
`CONTROL SENSITIVITY`, `ORBIT SWEEP`, `AIRSPEED IN` and `ALTITUDE IN` beside
them, each still under its own note, and the screenshots show the two reading
visibly grey in the list. One reading of the check was a mistake of the check
rather than of the page, and is worth keeping: a settings panel opened by
calling `openSettingsPanel` carries no classes at all - no cursor, no held
row - because `MenuList.build` writes the notes and `render` writes the
classes, and it is the key handler that draws the lists again after opening
them. Opened with the key, as a pilot opens it, the rows are marked.

## [1.0.0-alpha.1.68.0] - 2026-12-03

The three sentences the last turn's own comments got wrong about the suite it
had just added to, in the file a reader of those assertions reads first, the
per-item account of settling them that the archive was going to be left
without, and the one clause of that account which reached past what was
settled and denied a figure `index.html` keeps on purpose. Then the found issue
a code review queued against the automation that keeps this file, whose cause
was the shape of a branch in the scheduled wrapper rather than the reader the
issue named, and after it the latent instance of that same shape which the
settling turn saw and left: the grade notification, safe only because a
different composer stripped the character that would have broken it. Then the
per-item account that instance's own item reached `## Complete` without, and
the count the review which queued that account read the wrong way round.

Then the three Editor Workflow and Starter Worlds items the last refill
queued, and the one thing all three turn on: more than one placement selected
at a time. Select's pick was one placement held as the edit in hand, which is
why the gumball moved one thing, the dock drew one thing's rows and the
outliner lit one row. A selection of several is now its own list beside that
pick, the two never both filled, and the gumball, the dock, the outliner,
Erase and a new clipboard all read it through one function. Then the copies
that only make sense once a set can be held - a copy left behind by `Alt`,
`Ctrl+C` and `Ctrl+V`, and `Delete` - and the world's own conditions, which
take the hour, the weather, the fog and the sea out of the pilot's settings
for as long as a built world is the world being flown.

### Added

- **Select more than one.** `Shift+Click` adds the placement under it to the
  selection or takes it out; a `Shift` drag draws a marquee and selects every
  placement whose own square of screen it overlaps, and `Escape` in the middle
  of one lets it go as it does any other drag on the canvas. A selection of one
  *is* the pick, held as the edit in hand with its own rows and its accept and
  cancel, and one that comes back down to one becomes the pick again - so there
  is one description of what is selected and never two that could disagree.
  `selectedIndices` is where the two fields are read as one selection, and
  `js/build-select.js` carries the marquee: `screenRect`, `rectsOverlap`,
  `placementScreenRect` and `marqueeIndices`, the last two handed the page's
  own projection so what a marquee reaches can be unit tested in Node. The
  shifted left press was free to take: the camera's gesture table gives
  Select's plain left press to the orbit and takes no shifted left press at
  all.
- **The gumball on a selection**, which moves, turns and scales it about its
  middle as one body. `SELECTION_HANDLE_IDS`, `selectionHandles`,
  `selectionCentre` and `dragSelection` in `js/gumball.js`: the Flat gumball
  less its blue arrow and its two ground arcs, which ask a question a set of
  placements has no answer to. A move carries every member by the same offset
  and it is the *middle* that lands on the snapping grid; a turn turns each
  member where it stands and carries it round the middle; a scale stretches
  each through its own scale handles with `uniform` set and moves its middle
  out from the selection's. Every write goes through `dragHandle`, so a value
  moved on a selection is clamped exactly where the panel clamps it, and a
  whole drag is one step of the history through the run the press opens.
- **The rows a selection shares**, `sharedRanges` and `selectionHolderFor` in
  `js/build-panel.js`, drawn under `SELECTED N PLACEMENTS` as `DOCK_SELECTION`.
  A range is shared only where every member declares it under the same name
  *with the same declaration*, since two elements can both declare a density
  and mean a different span by it. The rows read the first member's values and
  the row that moved is applied to each, through `reviseSelected` - that row
  and no other, since the holder the panel is drawn from reads one member, and
  handing the whole of it over would put the rest of the selection on that
  member's figures for every row they share. No accept and no
  cancel: a selection has no draft standing on it, so a row is a change to the
  world at once with `UNDO` to take it back. `DUPLICATE` and `ERASE` sit under
  them, because an answer that exists only as a key is one half the pilots
  never find.
- **Duplicate, copy and paste.** `js/build-clipboard.js` says what a copy is:
  a clone with a stream of its own, since a mountain copied beside its original
  would otherwise be the same peak to the metre, and its name numbered one past
  the highest number any name on that stem already carries. `Alt` held as a
  gumball handle is pressed leaves a copy where each selected placement stands
  and carries the originals off them; `Ctrl+C` takes the selection onto the
  canvas's own clipboard and `Ctrl+V` puts it down with its middle under the
  pointer, keeping the set's shape, snapping a pasted road, and selecting what
  it put down; `Delete` takes the selection away as one step. The two
  combinations are declared as `COPY_COMBOS` and `PASTE_COMBOS` so the control
  list reads them off the same table the canvas answers to.
- **A world's own conditions** - `js/world-conditions.js`, and a `WORLD`
  section of the `SAVE / LOAD` dock between the world's name and its models.
  Five of them, each named or left to the pilot's settings on its own: the
  `HOUR` a flight on it opens at, whether its `DAY TURNS`, its `WEATHER`, its
  `FOG` and its `SEA LEVEL`. Each is a pair of rows, a switch and the value it
  gates, which is the only shape that can say "leave this alone" - every value
  a condition can take is a value somebody might mean, and one switch over the
  whole section would have a world wanting a storm setting the fog too. They
  are carried in the environment file under `conditions`, named in
  `schemas/environment.schema.json`, kept with what the builder keeps, and put
  back by a step of the history.

### Changed

- **The outliner acts on the whole selection.** Either of a row's two boxes,
  pressed on a row that is part of the selection, hides or locks every selected
  placement as one step; pressed on a row outside it, the one row. A name is
  not written that way - six placements cannot share one typed field. Every
  selected row is lit rather than only the pick, which is the one place a pilot
  can see which they are, and `Shift` on a row is the shifted click reached
  from the list.
- **The fog, the weather and the day are read off the world being flown
  first**, falling back to the pilot's settings - `flownFog`, `flownWeather`
  and `flownDay`, applied through `applyWorldConditions` in `js/main.js`. A
  world naming an hour opens at it and one whose day does not turn is held
  there, through a new `Sky.setDay`. The settings panel draws each row a flown
  world is setting locked under *set by the world being flown*, through
  `holdWorldFields`, as a world's start point already holds the start rows it
  answers. A game mode brings its own world and its own conditions, so the
  panel's world has nothing to say about one.
- **A world's sea level is ground rather than a setting**, so it is applied
  where the elements are: `withSeaLevel` sets the level of the world's own sea
  and gives a world without one a sea, since "the sea rests at 40" is a thing a
  pilot can mean on flat ground as readily as on a coast. Drawn water is left
  where its stroke settled. It is the one condition the canvas shows as it is
  set, so the builder draws the sea the world will have.
- The builder's control list gains six rows - the shifted click and drag,
  `Delete`, `Alt` with a handle, and the two clipboard combinations - carried
  line for line into `CHEATSHEET.md`, `docs/cheatsheet.html` and
  `docs/controls/index.html`.

### Internal

- **The docstring over the two label column tests still counted six wrapped
  labels where the dock writes eight.** `1.0.0-alpha.1.67.5` replaced that six
  in the `.dock-row` comment in `index.html` and in its own release note, and
  left the docstring eleven lines above the test as the last place giving six
  as the count of labels that wrapped. The `.dock-row` comment still writes the
  word, where that release kept six of the eight as the reading of a canvas
  with no desert on it. The walk finds eight labels over the 114 px column:
  `BUILDING HEIGHT MIN` and `MAX` at 19 characters and 144.44 px, and `GIRTH
  RANGE MIN`, `DUNE HEIGHT MIN` and `TREE HEIGHT MIN` with their `MAX` at 15
  and 114.03 px. Two of the eight, the 19 character pair, read as two lines in
  the 130 px column the label had as well, which is the older half of the
  defect and is queued on its own.
- **Two comments in that test said nothing read the controls' floor, which a
  test has matched since `1.0.0-alpha.1.67.3`.** The block at the foot of the
  test read "no test read the label's line, the floor the controls stand on,
  or the gap between them", and `every answer the dock offers a finger is on
  the 32px floor, in one block` matches `.dock-step, .dock-pick` with its
  `min-height: 32px` written out, so the floor was already held. The two of
  the three figures nothing read are `row-gap: 0` and the label's
  `line-height`; what the test adds is the sum of the three, the 45 px the
  trade in `index.html` is argued from and which no test held. Twenty lines
  above it the comment over SAVE / LOAD's name field called that field's
  column "the one declaration of this change nothing here read" - it was one
  of three, and the other two are read at the foot of the same test, so the
  block contradicted itself inside one test. Both now name the three, and the
  foot of the test is where the floor is named as already covered.
- **The two items that settled those sentences archived with no account of
  what was done.** Each held its `**Issue**`, its `**Goal**` and its `From:`
  line and nothing else, where every other item in `## Complete` carries a
  nested `- **Settled**:` paragraph. `TODO-archive.md` is the project's
  per-item record, so both would have reached it carrying the defect and the
  intention and neither the outcome, with the two bullets above as the only
  account - and those are organized by sentence corrected rather than by item,
  so nothing would have said which item the eight-label walk settled or which
  one the three mutants held. Both now carry one, and so does the item that
  added them, leaving `## Complete` 10 of 10 with a `**Settled**` paragraph
  once the roll of `recentsByNumber` carried the oldest of the eleven, which
  has one too, out to `TODO-archive.md`.
- **The first of those two accounts closed by denying a figure the repository
  keeps on purpose.** Its `- **Settled**:` paragraph ended "so the two agree
  and six is nowhere in the repository", where the comment it was agreeing with
  writes six three times as the reading a canvas with no desert on it gives, at
  `index.html:1980`, `1982` and `1983` - the word `1.0.0-alpha.1.67.5` kept
  there deliberately, and which the first bullet above says was kept. So the
  per-item record and the release note disagreed about one file in the same
  breath, and the reader the record is for is a run that greps `six`, finds
  three in `index.html`, and rewrites a comment that is already right. The
  clause now reads "nothing the code or the suite says gives six as that
  count", which is what the work settled: the docstring and the `.dock-row`
  comment both give eight as the number of labels that wrap. The word itself is
  untouched wherever it reads as the narrower count, and the note for
  `1.0.0-alpha.1.67.4` below is left enumerating six - "Six of them read as two
  lines in the 114 px column", the undercount `1.0.0-alpha.1.67.5` corrected,
  which a dated entry keeps as written. Claiming the whole repository was clear
  of the figure would have been the same mistake one size smaller, so the
  clause is scoped to the two places the work touched and names the note it
  does not reach.
- **The found issue about the silent hand-off notification was a branch shape
  in the wrapper, not the reader the issue named.** The item queued on
  11-28-26 read the seam as `_handoffTextAutomateTodo` coming back empty in
  `cronjobs\automateTodo.bat`, having eliminated `runlog.mjs`,
  `notify-message.mjs` and both of `_tellPersonAutomateTodo`'s warning
  branches - correctly, as all three answer right. That variable is not the
  empty one either: lifting `:_tellUnworkedHandoffAutomateTodo` out of the
  wrapper and running it under `cmd.exe` answers the whole sentence, bracket
  and all. `_tellBodyAutomateTodo` and `_tellSentAutomateTodo` are the empty
  ones, because `:_tellPersonAutomateTodo` returned before `where reminder`
  ever ran. Its dry-run branch was a parenthesized block holding
  `echo ... %_tellTextAutomateTodo%` unquoted, and cmd expands that value
  while it is still matching the block's brackets - so the `(3 runs in a row
  now)` that `--runs` added to the sentence on 11-27-26 evening closed the
  block at its own `)` and left the branch's `goto:eof` outside it, taken on
  every path. `@echo on` renders it `if "" == "1" (echo ... 3 runs in a row
  now 1>>"...log" )` followed by a bare `goto:eof`. Two mornings returned
  there before reaching the sender, told nobody, and wrote no line saying so -
  11-28-26 and 11-29-26, the two the sentence carried a bracket for, where
  `automateTodo-11-27-26.log:5` still holds the hand-off it sent the morning
  before `--runs` existed. Meanwhile py_maze went from one run without a turn
  to three: reported at one, and silent through two and three. Nothing in this
  repository is involved, so nothing here changed for it: the fix is three
  branches turned into labels in the wrapper, so a message is only ever
  expanded at statement level where the same bracket is literal; the
  composer's stderr joining the day log instead of `2>nul`; and a warning of
  its own where a folder is named and no sentence comes back. Held by seven
  cases in the tool's `tests/automate-todo-notify.test.mjs`, which lift the
  real routines out of the wrapper by label rather than copying them, six of
  which fail against the wrapper as it stood this morning. The grade
  notification in the same file has the identical shape and has never lost a
  line, because `reminders.mjs` strips brackets from what it composes and
  `notify-message.mjs` does not - a latent instance left as it is, and queued.
- **The grade notification's safety was a property of the other composer, and
  is now the wrapper's own.** That queued instance, settled the way the fix
  beside it was settled: `:_sendGradeMessageAutomateTodo`'s two parenthesized
  branches became three labels, so the composed message is only ever expanded
  at statement level, where the bracket that would have closed a block is
  literal. The decision the issue asked for was between the two layers, and the
  wrapper is the layer that took it - the bracket does its damage there, the
  hand-off fix had already gone that way, and routing it through the composer
  instead would have cost a reader the `(N runs in a row now)` the sentence
  ends on. It is written down once where the next person looks, beside
  `oneLine()` in `notify-message.mjs`: the wrapper owns cmd's metacharacters,
  and `sanitize()` stripping `()` in `reminders.mjs` is belt rather than
  braces. Nothing in this repository is involved, so nothing here changed for
  it. Held by five new cases in the tool's
  `tests/automate-todo-notify.test.mjs` - two that hand the real grade routines
  a message ending in a bracket and read the sent line and the recorded line
  back whole, one that hands them no message at all and reads the verdict line
  the no-message branch writes, and two structural readings that walk the grade
  and the hand-off regions tracking cmd's own bracket depth and assert no
  message or grade value is expanded while a block is still being matched,
  which is the branch a behavioural case cannot reach. What the mutation showed is that the
  word latent was carrying more weight than it should: handed a bracket, the
  pre-fix routine did not merely cut the message short, it returned with the
  log empty and nothing sent - the hand-off fault exactly, on the grade path,
  one `sanitize()` call away.
- **The tool's own suite could not be run from inside the automation that runs
  it.** Found while proving the above, and fixed in the same file: both
  wrappers keep their state in ordinary batch variables, which are environment
  variables, so every process they start inherits the lot - this suite
  included, when a turn runs it. Three recovery cases in that file read the
  live morning's `_handedOverEarlyAutomateTodo=1` and `_AUTOMATE_AFTER_CALLS=2`
  instead of the nothing they meant to assert, and failed against a wrapper
  behaving correctly. The four runners there now build their child's
  environment through one helper, which drops both of the shapes the wrappers
  name their state in: every name ending in `Automate` or `AutomateTodo`, and
  `_AUTOMATE_AFTER_CALLS`, which ends in neither because it is the one value
  handed across to the Linux loop through `WSLENV` and takes that side's shape.
  So a value reaches a case only from the lifted script or from the call. That
  file now passes 26 of 26 from inside a live run, where it passed 23 before.
- **The item that settled the grade notification archived with no account, and
  the review which queued that finding read its count the wrong way round.**
  The item reached `## Complete` holding its `**Issue**`, its `**Goal**` and
  its `From:` line and nothing else, which is the defect *The two items that
  settled those sentences archived with no account of what was done*, above,
  records being settled on 11-27-26, recurring at the next opportunity. It
  carries a `- **Settled**:` paragraph now, naming the layer the decision went
  to, the three labels, the one line beside `oneLine()`, and the two structural
  cases that name no line against the wrapper any more. The second half of what
  was queued does not survive a reading, though. The `**Issue**`'s two
  parenthesized blocks over the message and its third over a verdict word and a
  number are the routine as it stood on 11-29-26, the day that item went into
  `TODO.md` at `9f68f1f`, and `cronjobs\.backups\automateTodo - 11-30-26.bat`,
  a copy of it as of 16:07 that afternoon, reads three offending lines under the
  structural test's own algorithm - the `notified` line among them, inside the
  `else (` of a bracketed send test, which is where the third block went. The
  11-30-26 rewrite that routed every message through `send-notify.bat` replaced
  that send test with one-line `if "%_gradeSentAutomateTodo%"=="..."` tests,
  and that is what left the two blocks and the two offending lines the bullet
  above reports. So the item was overtaken between being queued and being fixed
  rather than wrong about the code, and the paragraph written into
  `## Complete` says so rather than the sentence the override asked for, which
  would have put a false account of the routine into the per-item record. The
  copy that override cited cannot be read back: the nightly backup overwrote
  `..tmp - FOR BACKUPING UP\Batch Files.zip` at 12-02-26 00:31, and its
  `cronjobs/automateTodo.bat` entry is the 12-01-26 05:54 post-fix file.

Held in Node by the suite unchanged at 2,624 tests, since the turn moved no
assertion, and by three mutants over `index.html` run to settle the claim each
comment now makes: the controls' floor moved to 30 px fails `every answer the
dock offers a finger is on the 32px floor, in one block` alongside `the dock's
label column is what the stylesheet leaves it, under a mouse and under a
finger`, while `row-gap: 0` moved to 4 px and the label's `line-height` moved
to 14 px each fail the label column test alone. `index.html` was restored from
a byte copy and the restore checked by hash. The eight was reproduced by
running the test's own `dockLabels()` walk and filtering on
`text.length * 7.602 > 114`, which answers eight over 114 px and two over 130.
Both readings were taken a second time when the accounts were written, rather
than copied out of the first turn's log: the walk answered the same eight over
114 px and two over 130 out of the 69 labels it finds, and the three mutants
answered the same pair for the floor and the label column test alone for the
other two, with `index.html` restored to its prior hash afterwards. The third
turn left the suite at 2,624 as well and ran no mutant, there being no
assertion in what it changed; it read the four claims its clause turns on back
off the tree instead - the docstring's "eight labels wrapped in it", the
`.dock-row` comment's "Eight labels read as two lines in the 114 px column",
the eight lines `grep -in six index.html` answers, and the six the
`1.0.0-alpha.1.67.4` note still enumerates, which is what the clause is scoped
around rather than over.

No version applies: nothing any of the six turns changed runs - the first moved
only comments, the second and third only `TODO.md`, and the fourth, fifth and
sixth changed no file in this repository at all beyond `TODO.md` and this entry,
their work having been in the automation tool and the wrapper above it. So the
work sits here until a version-relevant turn comes along to ship it. Those last
three turns left this repository's suite where they found it, at 2,624 tests,
and ran no mutant over it, there being no assertion here in what any of them
changed; the twelve cases they wrote are the tool's, and the sixth turn wrote
none of its own. The fourth turn's seven are proven against the wrapper as it
stood rather than only against the wrapper as it now is; the fifth turn's five
were run against the wrapper as it stood as well, on a copy, the live one being
mid-run. Three of the five fail against it and two pass either way, which is
the honest count: the bracket case leaves the log empty and sends nothing, the
no-sender case records the sentence cut off at `worked` with its `)` gone, and
the structural reading names both offending lines. The no-message case passes
both ways, that branch expanding only a verdict word and a number, and the
hand-off reading passes both ways, that routine having been settled on
11-30-26. The sixth turn ran the two structural cases alone against the live
wrapper, 2 of 2, and took its count off the 11-29-26 copy by running that
test's own `expandedInsideBlock` over the same region: three lines there, none
now. The three readings behind its account are that one, `git log -S` over
`TODO.md` for the commit the item arrived in, and the zip entry's own length
and stamp for the copy the override cited and which no longer exists.

- Held in Node by the new `test/multi-select.test.js`, 40 assertions over the
  two selection items, and `test/world-conditions.test.js`, 25 over the third,
  with nine pins added to `test/page.test.js` for the wiring and
  `test/controls-help.test.js` and `test/save-load.test.js` brought up to date.
  2,698 tests pass. A mutation run of 46 exact-string mutants caught all 46,
  after four survivors showed that the selection's read-side filter, its
  one-member reading, and the two places a selection is let go of when the
  placements under it move were all untested. The prune in `writeSelectedField`
  was taken out for it, so the filter in `selectedIndices` is the one place the
  rule is enforced and the only place it has to be held, and three cases were
  added for the readings the survivors named.
- Settled in Chromium in 35 checks on one page: three buildings placed,
  shift-clicked, marqueed, dragged by the selection's gumball as one body, read
  off the dock's shared rows, duplicated, copied, pasted and erased; then the
  five conditions set on `SAVE / LOAD`, written to a file and read back, and
  the world flown in them - phase 0.271 for 06:30, the day held still, the fog
  at 1.5, the sea resting at 40, and the panel holding its fog and weather
  rows.
- The review corrected two of the above before it shipped. **A row of the
  selection's panel wrote every row the members share**, not the one that
  moved: `applyDockValue` handed `reviseSelected` the whole holder, and that
  holder reads the first member, so stepping `GIRTH` on two mountains of
  different heights put the second one's `count` and `height` on the first
  one's figures as well. It is handed the row that moved alone now.
  **`Escape` in the middle of a marquee asked to leave the canvas** rather
  than letting the marquee go, because the marquee was the one drag left off
  the list the leave key steps out of first - which is the rule the comment
  over that list states.

## [1.0.0-alpha.1.67.5] - 2026-11-25

Four figures the last turn left behind it: two written into the comments of
the fix itself, and two the suite had no way of holding.

### Fixed

- **The comment over SAVE / LOAD's name field gave the field's size from
  before its own rule.** `1.0.0-alpha.1.67.4` put the name on the whole row
  under a coarse pointer, and the comment above that rule still read 140 x 24
  "at every width", which is what the base rule leaves a mouse, and 156 "once
  the columns above widen", which is the three fixed columns and their gaps
  rather than anything the field is ever given. It now reads 140 x 24 under a
  mouse and 274 x 32 at 320 and in the side dock, 344 x 32 at 390. The second
  paragraph priced the rule as rescuing the field from "the 84 px reading
  column and the 32 px mark beside it", 120 px of the row: `-1` is the last
  line of the four column explicit grid rather than the line before it, so
  `2 / -1` reaches three columns and the field would be 238 px starting 36 px
  in - still under its label and not cut. The rule is worth 36 px of field and
  the 36 px of left edge the caret starts in from, not the 154 px a two column
  reading implies, and the comment says that instead.
- **The same block's `.dock-row` comment counted six wrapped labels where the
  dock writes eight, and named the wrong four as fitting the old column.** It
  listed `BUILDING HEIGHT MIN` and `MAX` at 19 characters and the 15 character
  pairs `GIRTH RANGE MIN` and `MAX` and `TREE HEIGHT MIN` and `MAX` as the
  labels reading as two lines in the 114 px column. That is what a canvas with
  no desert on it shows: the desert element writes `DUNE HEIGHT MIN` and
  `MAX`, 15 characters and 114.03 px like the other two pairs, so the walk the
  comment's own paragraph credits finds eight. It then named "the first four
  of those" as reading as one line in the 130 px column the label had, which
  takes in the 19 character pair the sentence before it had just measured at
  144 px. It is the last six, the three 15 character pairs, so the widening
  caused six of the eight and uncovered two that were older than it. The six
  is kept as the reading of a canvas without a desert, described rather than
  named: a preset's label appearing anywhere in `index.html`, a comment
  included, fails the test that keeps the picker's lists empty for the
  registry to fill.

### Internal

- **Two of the declarations that turn carried no assertion at all, so a
  mutation of either passed the suite.** `.dock-text-row > .dock-text
  { grid-column: 1 / -1 }` is what puts the name field under its label rather
  than beside it, and nothing read the value: putting `2 / -1` back in its
  place left 2,624 tests passing while the field narrowed by 36 px and moved
  36 px right. The coarse row's 45 px, which the trade in the comment and the
  release note are both argued from, is `line-height: 13px` on the label plus
  the controls' 32 px floor plus `row-gap: 0`, and two of the three were read
  nowhere in `test/page.test.js`: neither `row-gap` nor `line-height` appeared
  in it at all, while the floor is matched by `every answer the dock offers a
  finger is on the 32px floor, in one block` and was already the one of the
  three a mutation failed. Dropping the `row-gap` alone made every coarse row
  49 px while both texts went on saying 45. Four assertions now derive the
  field's column, from the base rule's `2 / -1` through the 238 px that
  reaches to the 36 px the coarse rule buys, and two more sum the row's own
  height off those same three rules. Both are arithmetic off the
  stylesheet, so a figure quoted in a comment is now a figure the suite holds.

Held in Node by `test/page.test.js`, 2,624 tests in all - the assertions sit
inside the test that already derives the label column, so the count is
unchanged - and by a mutation run of six mutants over the day's changes: the
field's coarse column removed outright and its value put back to `2 / -1`, the
base rule's own `2 / -1` moved to `1 / -1`, `row-gap: 0` dropped, the label's
`line-height` moved off 13, and the controls' floor moved off 32. Each was
caught by the test named for it, and `index.html` was restored from a byte
copy and the restore checked. Nothing was read in a browser this turn and
nothing needed to be: every figure above falls out of the stylesheet and the
range tables, which is the whole point of deriving them.

## [1.0.0-alpha.1.67.4] - 2026-11-24

The column the last turn left: six of the dock's labels reading as two lines
under a finger, and the two test helpers that were meant to hold the figure
and could not.

### Fixed

- **The dock's label column, which the widened marks left 16 px short.**
  `1.0.0-alpha.1.67.3` widened `.dock-row`'s two mark columns from 24 px to 32
  inside `@media (pointer: coarse)`, out of the label's `1fr`, and the comment
  over the rule cleared the cost on a reading of 19 labels taken on a blank
  canvas with the panels at rest. A canvas opened on a preset with every
  `WORLD:` section open writes 78, and a label is a range's name with a
  bound's suffix on it - so a range of two words comes to a label of three.
  Six of them read as two lines in the 114 px column: `GIRTH RANGE MIN` and
  `MAX` and `TREE HEIGHT MIN` and `MAX` at 15 characters, which the widening
  caused, and `BUILDING HEIGHT MIN` and `MAX` at 19, which wrapped in the 130
  px column as well and are older than it. The label now takes the row above
  the controls rather than the column beside them, which is the shape
  `.dock-row.dock-row-slider` already uses for a row whose value is set by
  eye: two rows of `32px 84px 32px 1fr`, the label spanning all four and the
  marks and the reading beneath it. That gives it the row's whole 274 px at
  320 and in the side dock, and 344 at 390 - every label the dock can write
  with 130 px to spare, against the 4.6 px restoring the old columns would
  have left. A figure's field moves to the reading's own column and SAVE /
  LOAD's name to the whole row, so neither is left standing in a 32 px mark
  column. It costs 13 px a row, 45 against 32, which is 3.2 rows of the panel
  at 320 x 664 against 4.5 and 13 of the side dock against 18.3; the comment
  over the rule now carries that trade and the figures behind it rather than
  the claim that 13 characters is the longest the dock writes. Under a mouse
  the label keeps its 130 px column and the 19 character pair still reads as
  two lines, which is queued on its own and recorded in the test, so the
  column cannot be called settled on both pointers by accident.

### Internal

- **The helper the column's figure was to be derived from read neither the
  selector nor the declaration it was asked for.** `figure` in
  `test/page.test.js` matched a pattern against the page: its escape closed
  its character class early, so no selector was escaped and a `.` matched any
  character; its property match was unanchored, so a `min-width` above a
  `width` would answer for it; it took a box shorthand's second value, which
  is the other axis from the one asked about; and it required the eight space
  indent of a top-level rule, so the coarse `.dock-row` the column has to be
  derived from was out of its reach entirely. None of its three callers
  reached any of the four. The file already carried a stylesheet parser used
  thirty-eight times, so `figure` is now four lines on top of it, taking an
  `inside` that names an `@media` condition and throwing rather than answering
  null; `firstLength` reads the front of a value and refuses one that does not
  open with a length, and `boxSide` expands a box shorthand and is asked for a
  side by name. The faults are unreachable through `index.html`, which is how
  they survived, so the reader is held by a test of its own against a
  stylesheet written to carry them.
- **The test holding the coarse block's position checked seven of the rules it
  lifts.** A floor and the rule it lifts carry the same specificity, so the
  block's place after every dock rule is the whole of why its floors work, and
  the only thing holding it there named seven selectors by hand. The block
  declares nineteen. `.dock-hex` was the nearest of the twelve it left out,
  about thirty lines above the block, so a rule added in that gap was the
  realistic way a floor goes silently dead while the suite stays green. The
  list is read off the block now, and what is asserted of each selector is
  that no declaration of its own sits below it - which is the failure itself,
  covers a floor added later without anybody remembering this test, and asks
  for no base rule to be invented for a selector the page never declares.
- **Two figures of the label column, derived.** One works the column out of
  the dock's width, its border, the panel's padding and the row's own tracks
  and areas, under a mouse and under a finger. The other walks the ranges -
  `ELEMENTS`, each tool's, the view's own - through the rows each kind comes
  to, which is what decides a range's suffixes, and measures the longest label
  against that column. Walking the rows rather than adding every suffix to
  every name matters: a gradient has no bounds and a span has no shades, and
  guessing both for both invents labels the dock never writes - a list built
  that way gave 201 labels and a longest of 21 characters, where the walk
  gives 69 and a longest of 19. Both are arithmetic off the stylesheet and
  the modules, so a range added later is measured in Node rather than found in
  a browser months afterwards.
- **The reader answered out of the coarse block when it was asked for the
  page's own rule.** `figure` reads the first rule written for a selector
  wherever it sits, so a selector only an at-rule declares - `.dock-row >
  .dock-label`, `.dock-row > .dock-field` and `.dock-text-row > .dock-text`,
  all three written once inside the coarse block - answered with the block's
  value to a caller that named no condition, as though it were the rule every
  pointer gets. A derivation of what a finger is given would have passed with
  the `inside` left off while holding nothing about a finger. The question is
  refused now, which is the same way the reader already treats a declaration
  that is not there.

Held in Node by `test/page.test.js`, 2,624 tests in all, and by a mutation run
of twelve mutants over the day's changes: the label put back in the column
beside the marks, the areas named with the label never put in one, a figure's
field left in the up mark's column, the label given only the tracks the
controls stand in, the dock narrowed so the longest label no longer clears its
column, a range of five words added, the hex's base rule moved below the
coarse block, the escape class closed early again, the declaration read
unanchored, the `inside` option ignored, a length hunted for `px` instead of
read off the front, and a colour row's own name counted as a label the dock
writes. Each was caught by every test named for it. The reader's at-rule
guard, added in review, was held the same way on its own: taken out, a
coarse-only rule answers as the page's own and the three assertions that ask
for one without its condition stop refusing.

Settled in Chromium in seven readings: three that measured the same page three
ways at 320 x 664, 390 x 844 and the 900 x 700 side dock - as the stylesheet
stood, with the label given its own line, and with the mark columns restored
and the label's letter-spacing dropped - so the only thing between the
readings was the rule under test; and four of the stylesheet as it now stands,
opening Select, a drop tool and Free Paint on `LAKESIDE` with every `WORLD:`
section open at those three sizes and at a mouse's 1280 x 800, reading all 78
labels Select writes for the line boxes each comes to, every row of every
panel for a child overlapping another, the marks for their 32 px and the
readings for their one column.

## [1.0.0-alpha.1.67.3] - 2026-11-23

The two the last review left beside the three it settled: five more of the
dock's answers under a fingertip, with the comment beside the new floor saying
there were none left, and three figures in the dock's prose the code no longer
supports.

### Fixed

- **The rest of the dock under a fingertip, and the comment saying what is
  left.** Lifting the bar and the fold headings left five answers below the
  floor and a comment reading as though the dock were done. Measured on a
  coarse pointer at 900 x 700 and on an emulated touch phone at 390, 360 and
  320 px wide, walking all twelve panels with every section open: `.dock-step`
  stood 24 x 24 at every width - the mark that steps every switch, every choice
  and the `PAN` and `MOVE` nudges, so a pilot reaches it on more edits than the
  bar - `.dock-pick` 84 x 24, SAVE / LOAD's name 140 x 24, a swatch 30 tall and
  the eye dropper a fixed 30. Two more the finding did not name were under it
  as well: Free Paint's hex field at 20 and the slider a value is set by eye
  with at 16. All seven now take the same 32 px rather than an eighth figure,
  and `.dock-row`'s two mark columns are widened to 32 as the outliner's were,
  so a mark is square rather than tall and thin. The label column pays the
  16 px - 114 px at 320 and on the side dock, against 130 - and nothing there
  is cut, but four labels now wrap that did not. The reading that cleared the
  column was taken on a blank canvas with the panels at rest, which writes 19
  labels where a preset with a draft in hand writes 78, so the longest it met
  were the 13 characters of `FIELD OF VIEW` and `CORNER RADIUS`. The dock
  writes 15: `GIRTH RANGE MIN`, `GIRTH RANGE MAX`, `TREE HEIGHT MIN` and
  `TREE HEIGHT MAX` each want 114.03 px and take a second line in the 114 px
  column where they took one in the 130, and `BUILDING HEIGHT MIN` and
  `BUILDING HEIGHT MAX` at 19 characters wrapped in both. Two 12 px lines fit
  inside the 32 px floor the same block gives the row, so the cost is a label
  read as two lines rather than one; the column is queued as its own item with
  the four ways to settle it. What stays below the floor is now named beside
  the rules with its figure and its reason, so neither reads as an oversight:
  the spinners inside a figure's field keep the 22 px column settled when they
  replaced the browser's, the field itself being on the floor, and
  the picker's four bands keep their 12 px, being one colour at four
  lightnesses stacked into a single 48 px strip - a finger on the neighbour
  gets that colour a quarter lighter rather than a wrong answer, and a 32 px
  band would make the strip 128 px tall.
- **A floor that could not reach the eye dropper.** `.dock-dropper` carried
  `height: 30px` rather than a `min-height`, so a `min-height` in the coarse
  block would have read as a 32 px target and drawn a 30 px one. Its base rule
  is a floor now. It holds an image and no text, so it still draws at 30 under
  a mouse.
- **Four of the dock's coarse floors could not have worked where the block
  sat.** The `@media (pointer: coarse)` block was written in the middle of the
  dock's rules, which is where the first of them happened to need it. A floor
  and the rule it lifts carry the same specificity, so a floor declared above
  its base rule loses on source order and does nothing while reading exactly
  like a rule that works - and `.dock-pick`, `.dock-text-row .dock-text`,
  `.dock-swatch` and `.dock-dropper` are all declared further down the file
  than the block was. The block now sits after every dock rule it lifts, which
  is also where a rule added to it later wants to be. Its order relative to
  `@media (max-width: 640px)` is unchanged, so nothing about the narrow dock
  moves.

### Internal

- **Three figures in the dock's prose the code no longer supports.** Two of
  them blessed the 30 px the last turn had just measured as two under the
  floor: the comment over `.dock-section` called a folding heading "tall enough
  for a fingertip" and `test/page.test.js` asserted its `min-height: 30px;`
  with the same words as the message, while the coarse block in the same
  stylesheet lifted that heading to 32 for being short. A model reading either
  first concluded the coarse rule was surplus. Both now say what 30 px is - the
  figure a mouse is given, with the fingertip's 32 in the coarse block. The
  third was older: `js/panel-view.js` gave the outliner's row as "276 pixels
  wide" while deriving the name field's 203 from 274, which is what the
  stylesheet gives - a 300 px dock less a pixel of border each side and the
  24 px of `#build-dock-fields`' padding. It says 274, and a test derives both
  figures from those rules rather than reading them once. No code changed in
  any of the three.

Held in Node by `test/page.test.js`, 2,621 tests in all, and by a mutation run
of eleven mutants over the day's changes: each of the five new floors removed
in turn, the dropper back to a height a floor cannot lift, a second coarse
block opened above the rules it would lift, the band the block leaves lifted
without a word changing, the block no longer saying what it leaves, the
docstring giving the row as 276 again, and the fold heading's 30 px called a
fingertip's again. Each was caught by the test named for it.

Settled in Chromium in seven readings: four that opened Select, Free Paint and
SAVE / LOAD on a coarse pointer at 900 x 700 and on a phone at 390, 360 and
320, measuring every one of the targets and, for a cut or a wrap, the row
labels a blank canvas writes with the panels at rest - not every label the
dock writes, which is how the four that wrap were missed - and three that
walked all twelve panels with every section open at 900, 390 and 320 to settle
what is left below the floor - the picker's bands at 12 and the field's
spinners at 22 x 15, and nothing else.

## [1.0.0-alpha.1.67.2] - 2026-11-22

The three the last verification left beside the eight it settled: the dock's
bar under a fingertip, the coarse-pointer rule's reach written down as what it
is, and a docstring counting the reasons a step is dimmed.

### Fixed

- **The bar's answers and the fold headings under a fingertip.** The
  `@media (pointer: coarse)` block lifts the outliner's rows and the dock's own
  values to 32 px and never named the bar - the session's own answers, pinned
  under the panel heading, and the one part of the dock a pilot reaches on
  every edit. Measured on an emulated touch phone at 390, 360 and 320 px wide
  and on a coarse pointer at 900: every answer on the bar stood 22 CSS pixels
  tall and every fold heading 30, ten and two under the floor the same
  stylesheet gives the rows below them in the same dock, and half the roughly
  44 a fingertip wants. Both now take that same 32 px rather than a third
  figure. `.dock-bar-answer` already carried its own padding and
  `flex: 1 1 auto`, and `#build-dock-bar` wraps, so a floor is the whole of the
  change: the four still sit on one line at 320 px, each switch still carries
  its ring clear of the word beside it, and neither the dock nor its fields
  overflow sideways. `.dock-spin button` keeps the 22 px column that was
  settled when the dock's own spinners replaced the browser's.

### Internal

- **The coarse-pointer rule's reach, written down as what it is.** The comment
  beside the outliner's widened columns gave as its reason that a phone's dock
  "is 340 to 370 px wide against the 300 of a desktop", while
  `@media (pointer: coarse)` is bounded by the pointer and the dock is widened
  to the screen only under `@media (max-width: 640px)`. So a coarse pointer on
  a wider screen - a tablet in landscape, a touchscreen laptop - keeps the
  300 px side dock and takes the columns anyway. Measured there, at 900 x 700:
  the dock is the desktop's 300 px and the row's name field 169, against the
  203 of a desktop and the 239 of a 390 px phone. The rule is kept on the
  pointer, because a finger is the same size on a tablet, and the comment now
  says that rather than the phone's width: the field is not cut at 169 and a
  tap puts the caret in it, where bounding the rule by the width instead would
  leave a 22 px target under a finger on every touchscreen wider than a phone.
  The row's docstring in `js/panel-view.js` carries the coarse figures beside
  the 203 it already gave, and says that `title` cannot be hovered there.
- **`dockBar`'s docstring counting two reasons where the code answers three.**
  The sentence over `BAR_SNAP_TITLES` read that a step is dimmed for "two
  quite different reasons", four lines above the declaration of
  `BAR_CONFIRM_TITLE` and eighteen above the three branches of `barStepTitle`:
  `historyReady` refuses a step on an open confirm as well as on a pending
  edit, and this file, `docs/terrain.html` and `test/build-history.test.js` all
  said three. It now names the question on the canvas beside the other two. No
  code changed, and the count is held to the answers the function can give
  rather than left to be kept by hand.

Held in Node by `test/page.test.js` and `test/build-history.test.js`, 2,616
tests in all, and by a mutation run of six mutants over the day's changes: the
bar and the fold heading losing their floor, the spinner's deliberate 22 px
column reopened, the outliner's columns back to the figures a mouse leaves,
the docstring counting two reasons again, the docstring dropping the question
on the canvas, and the confirm branch taken out of `barStepTitle`. Each was
caught by the tests named for it.

Settled in Chromium in four readings, each with a mountain built through the
palette and the outliner open: a coarse pointer at 900 x 700, where the dock
is 300 px and the name field 169 and nothing is cut, and an emulated touch
phone at 390, 360 and 320, where the bar's four answers stand 32 px tall on
one line with their rings drawn and the dock does not overflow.

## [1.0.0-alpha.1.67.1] - 2026-11-21

The eight the editor workflow's UI/UX verification found: the outliner's rows
reachable by a finger and readable when two of a kind sit beside each other,
and the dock's bar saying which of its answers are switches and why a step
cannot be pressed.

### Fixed

- **The outliner's row controls under a fingertip.** The row's select press
  measured 18 x 19 CSS pixels on an emulated touch phone and the `H` and `L`
  boxes 22 x 18, against the roughly 44 a fingertip wants, while the dock
  already answered a coarse pointer for its spinners and its values. The
  `@media (pointer: coarse)` block now lifts the press, the two boxes and the
  name field to the same 32 px minimum height the dock's own values use, and
  widens the row's outer columns to 32 px. A phone's dock has the room for
  that - it is 340 to 370 px wide against the 300 of a desktop - and the block
  answers the pointer rather than the width, so a coarse pointer on a wider
  screen gets the same columns in a 300 px dock. The fine-pointer rule is
  untouched.
- **Two placements of a kind reading identically.** A row never named showed
  its type alone, so two mountains were two rows both reading `MOUNTAIN` with
  nothing on either to tell them apart, and the only way to find out which was
  which was pressing each row in turn. The type's label is now numbered from 1
  wherever more than one of that type is listed - `MOUNTAIN 1`, `MOUNTAIN 2` -
  and a type listed alone is left as it was, since a number says nothing where
  there is nothing to tell apart. It is a placeholder and nothing else:
  nothing is written into the placement, a name typed over it replaces the
  whole of it, and a placement taken out of the middle renumbers the rows
  after it. The row's own press and its two boxes are named by the same label,
  so a row reads `Select MOUNTAIN 2`.
- **A dimmed step never saying why.** `UNDO` is refused both when there is
  nothing to go back to and when an edit is in hand, and the button looked the
  same either way - so a mountain dropped and not yet accepted left `UNDO`
  dimmed with a step sitting in the history and nothing on screen connecting
  the two. Every answer on the bar now carries what it is for: a step says
  what it takes back where it can be pressed, and dimmed names which of the
  three reasons it is - nothing to go back to, an edit to accept or cancel
  first, or a question open on the canvas. It is written on every draw rather
  than only where the bar is built, because taking an edit in hand changes the
  reason with nothing about the panel changing shape, and it goes on
  `aria-label` as well as `title`.
- **The bar's two switches reading as two more steps.** `UNDO`, `REDO`, `GRID`
  and `ANGLE` shared one resting look, so nothing said that two of them do
  something once and two of them stay on - a snap that is on lights green,
  which tells the pilot afterwards rather than before. A switch now carries a
  class of its own, written off the `pressed` a step does not have, and is
  drawn a ring in its own colour: a ring at rest, filled once it is on.
- **A long name unreadable in the field it is left in.** The field is 203 px
  on a desktop dock and a name may be 40 characters, so a long one overflowed
  with no way to read the whole of it once the focus had left. The field now
  carries what it reads as on `title` - the name, or the numbered placeholder
  for a row never named - written as the row is drawn and kept in step by the
  redraw, inside the guard that leaves the field being typed into alone.
- **The bar's label written where no reader announces it.** The bar was a bare
  `div` carrying an `aria-label`, and a bare `div` maps to the `generic` role,
  which prohibits a name from the author: the label was dropped and the bar
  read as four loose buttons between the heading and the fields. It is now a
  `group`, which takes the name. `toolbar` was the other option and was not
  taken - it is expected to be one tab stop with the arrow keys moving inside
  it, which the bar does not do.
- **A dead import.** `js/build-panel.js` declared `committedPlacements` and
  never read it; `outlinerSection` reads the session's placements directly.

### Internal

- **The dock's bar and the outliner's rows held as they are drawn.** The
  content both are built from was held in Node and the drawing of it was not,
  so the `drawn` key could stop matching between the two methods that spell
  it, a press branch could move, or a class could be renamed out from under
  the stylesheet, and the suite would stay green. `test/page.test.js` now pins
  the row's four parts, that key in both places, the press order in `onClick`,
  and the stylesheet rules behind `.dock-outliner-row`, `.dock-outliner-pick`,
  `.dock-outliner-box` and `.dock-outliner-name`; `test/panel-view.test.js`
  runs `drawOutlinerRow`, `build` and `update` against a stub element and a
  `document` shim, which is what holds what each part is told and that a
  redraw writes the row it drew.

Held in Node by `test/page.test.js`, `test/panel-view.test.js`,
`test/outliner.test.js` and `test/build-history.test.js`, 2,614 tests in all,
and by a mutation run of ten mutants over the day's changes: the coarse
pointer rule dropped, the bar back to a bare `div`, the switch mark drawn only
once lit, every bar answer drawn alike, the name field's title removed, a step
saying the same thing however it came to be dimmed, the bar's title written
once and never again, the type's label unnumbered, the `drawn` key spelt two
ways, and a press in a row read as the row before it is read as a box. Each
was caught by the tests named for it.

Settled in Chromium in two checks, one at 1280 x 800 and one on an emulated
touch phone: the three rows reading `MOUNTAIN 1`, `MOUNTAIN 2` and a name too
long for the field with the whole of it on the title; the ring drawn on the
two switches and on neither step with both snaps off; `UNDO` dimmed and saying
`Nothing to undo`; the bar a `group` named `Edit bar`; and on the phone, the
press, `H` and `L` each 32 x 32 with the name field 239 x 32 and the dock not
overflowing.

## [1.0.0-alpha.1.67.0] - 2026-11-20

The editor workflow the builder was missing: a world that can be taken back,
a list of what is on the canvas, a grid and an angle to land on, and a view
that frames what is selected.

### Added

- **Undo and redo.** `Ctrl+Z` takes back the last change to the world and
  `Ctrl+Shift+Z` or `Ctrl+Y` puts it back, with `UNDO` and `REDO` on the dock's
  new bar, each pressable exactly when there is a step to take. What is
  remembered is the world rather than the act - the placements committed, the
  environment's own rows, the start point and the plane - so a step back is
  that world put back, and nothing has to be written in reverse for each tool
  that arrives. **A step is pushed when an edit is settled, never while it is
  being made**: the gumball writes the draft on every pointer move and the
  draft is not the world, so one drag of a handle is one step however many
  moves it was made of, and an edit cancelled is no step at all - nor is a pick
  accepted without having been touched, which puts the placement back exactly
  as it was committed and so changes nothing to go back to. A start point
  dragged round by its knob is one step for the drag. The history reaches fifty
  steps back, is empty when a canvas opens and when a world is loaded over one,
  and is forgotten when an asset is removed from the canvas - a step back
  across that would put back placements referring to a model nothing can draw.
  A step is refused with an edit in hand, which is work the pilot has not
  settled either way, and under a question; a pick nothing has been done to is
  not an edit, and a step lets go of it.
- **The dock's bar.** The answers that belong to the session rather than to
  whatever the panel is pointed at - the two histories and the two snaps -
  pinned under the heading, in the same place with every tool. A tool with no
  panel of its own yet shows its heading over the bar rather than nothing at
  all, which is what makes the session's answers reachable while a stroke tool
  is live.
- **The outliner.** A folding `OUTLINER` section above what Select is looking
  at, listing every placement by the order it was drawn - which is the order
  the ground was composited in, so a reader of the list is reading what is over
  what. Each row is a press that picks the placement up, a field its own name
  is typed into showing the type's label until there is one, and two boxes:
  `H` hides it from the canvas while the world is being built, `L` locks it
  against Select and Erase. Both are building aids and both are saved in the
  file, so a world opened again is the world as it was being worked on.
- **Snapping.** `GRID` and `ANGLE` on the bar, off when a canvas opens: with
  `GRID` on every move of the gumball lands the placement on a grid, and with
  `ANGLE` on every turn lands on a multiple of an angle. It is the value that
  is snapped rather than the drag, so a placement dropped between two lines
  lands on a line at the first snapped drag. Neither reaches a size. How far
  apart and how far round are `GRID SIZE` and `ANGLE SIZE` under a new
  `SNAPPING` heading in the builder's settings - 10 metres and 15 degrees to
  start - because a size is set once and a switch is turned over while
  building. While `GRID` is on the grid is drawn faintly round the pointer,
  draped over the ground it lies on.
- **Frame the selection.** `F` turns the view onto the placement picked with
  `SELECT`, or onto the region the lasso has drawn, or onto everything built,
  or - with none of those - onto the canvas itself, and stands as far back as
  it takes to see across it. The angles do not move, which is the whole
  difference between it and `Home`: the pilot has arranged a view they can work
  in, and framing a thing in it should not take that away. `Ctrl` with it is
  still the browser's find.

### Changed

- **A hidden placement is left out of what the canvas is drawn from and of
  nothing else.** It is still in the world a flight and a file are drawn from,
  so hiding a mountain takes it off the canvas rather than out of the world.
- **A locked placement takes no cut from an erase batch.** The cut is weighed
  when the ground is composited rather than when the stroke was laid, so the
  lock reads live: it lifts the cut a batch was making, and unlocking puts it
  back. That is what makes a lock reversible, which a building aid has to be.
- **Neither a hidden nor a locked placement is picked.** Its reach covers
  nothing, so a click on the canvas cannot find it and no outline is traced
  round it; a row of the outliner will not pick it up either, and a row that
  hides or locks the placement in hand lets go of it. The row is still where it
  is shown or unlocked again.
- **A placement may carry `name`, `hidden` and `locked` in an environment
  file**, each written only where it is set, so a world nobody has worked
  through the outliner writes exactly what it always wrote. A name longer than
  40 characters, or either box written `false`, refuses the file by name;
  `schemas/environment.schema.json` names all three.
- **The snapping grid is drawn at the step the view can show.** Measured in
  Chromium: at the opening view over a 16,000 unit canvas one screen pixel is
  27 units, so a 10 metre grid six cells each way came to 36 lit pixels - a
  speck nobody can use. It is now drawn at the first doubling of the step whose
  cell covers twelve screen pixels, which at that distance is 640 units and
  7,347 lit pixels. Every line drawn is still a line a snapped move lands on,
  because a doubling of the step is on the grid; what a view from far out loses
  is the lines between them, which it could not have drawn anyway. Drawing more
  cells instead would have been wrong twice over - they would still be
  sub-pixel, and each one costs a reading of the ground every frame.

Held in Node by four new files - `test/build-history.test.js` (29 tests: the
stack, the cap, the runs, the key combinations, and a session walked through
add, move, erase, undo and redo expecting each world back as it was),
`test/outliner.test.js` (27 tests: the three fields, what a hidden or a locked
placement is out of, the dock's section, and the file and the schema),
`test/snapping.test.js` (26 tests: the two sizes, the two switches, what a drag
lands on, and the grid round the pointer) and `test/frame-selection.test.js`
(20 tests: the key against every other the canvas reads, what a placement
covers, what `F` frames, and where the camera lands) - with the builder's
wiring pinned in `test/page.test.js` and the three new control rows carried
into `CHEATSHEET.md`, `docs/cheatsheet.html` and `docs/controls/index.html` by
`test/controls-help.test.js`.

A mutation run over the four items put 44 defects back one at a time and the
tests caught 43. The one they did not was the order the two key tables are
asked in, and it is not a defect: `matches` reads the shift exactly, so
`Ctrl+Shift+Z` is in both tables' key and in only one of their shifts, and the
order carries no behaviour. The comment claiming it did has been corrected
rather than a test written for something that is not true. The other miss the
run found was real - a peak squared off by its radius alone, which every
mountain in the suite had a stretch of 1 - and `test/frame-selection.test.js`
now frames a girthed one.

Settled in Chromium in 34 checks, the page served by `npm run serve` and
`js/main.js` routed so its last line binds `window.__sim`: the bar drawn with
every tool, a mountain built and taken back and brought forward by both the
answers and all three key combinations, a row renaming, picking, hiding and
locking its placement, the grid lit over the ground, the two sizes on the
settings screen, and `F` closing the view on the pick from 15,200 units to
2,013 with the angles the orbit left.

## [1.0.0-alpha.1.66.1] - 2026-11-19

Three defects the review of the five gap closures found, and the two accounts
that described them wrongly: a hover that read every building's ground on every
pointer move, a building picked through the cliff hiding it, and an opening
throttle raised over a setting the pilot entered.

### Fixed

- **The hover over a built canvas costs the frame rate nothing again.** With
  `SELECT` live a pointer move runs a pick, and the pick was deriving
  everything it needed from scratch every time. Measured in Chromium on a blank
  canvas with 300 buildings stood on it 300 m apart, the view 50 degrees over
  the ground: 20.0 fps while the pointer was swept, against the 60.2 of the
  same scene with the mountain tool live so no pick runs. One move's pick was
  52.2 ms, which is three frames. Four readings were being taken again on every
  move, and all four are now taken once:
  - **A box is built only for an object the ray could reach.** `objectRayAt`
    built every object's box before testing any of them against the ray, and
    building one is `objectBox` through `footprintGround`, which samples the
    ground 25 times - so 300 objects was 7,500 terrain reads a move, with the
    ray's own direction playing no part in any of them. `rayNearsFootprint` now
    refuses a footprint the ray's horizontal path cannot reach before its
    ground is read: one beside that path by more than the footprint's own
    half-diagonal, one wholly behind where the ray begins, or one past how far
    the ray may travel. Refusing is one-sided on purpose - a footprint it lets
    through may still miss the box, and nothing it refuses could have been
    entered - so it changes which boxes are built and never which one is
    answered. The terrain reads for the boxes went from 7,500 a move to 0 on
    the same rays.
  - **A recipe is measured once.** `recipeBounds` walks every corner of every
    face of every part, and the pick reads it through `objectFootprint` and
    `objectHeight`. Those 300 buildings carry 20,460 parts between them, and
    walking all of them was 12.0 ms a move - most of a frame, spent on an
    answer that had not changed since the pointer last moved. It is now held
    per recipe in a `WeakMap`, and frozen because every caller shares the one
    answer. Holding it is safe because nothing writes into a recipe: every
    change to a building makes a new one, through `copyRecipe` or `readRecipe`.
  - **The pick reads the session's own placements rather than copies of them.**
    `pickablePlacements` was a `structuredClone` of all 300 placements and the
    parts inside them - 17.1 ms a move, the single most expensive thing a hover
    did, and also what made the holding above miss every time, since a fresh
    clone is a fresh key. Everything that asks for that list only measures it:
    `objectRayAt` and `placementAt` answer with an index and write nothing. So
    it is handed over uncopied, and anything meaning to *change* a placement
    asks `committedPlacements`, which still copies.
  - **The erase batches are weighed once for the whole list.** Both callers
    have a list in hand and each asked `objectErased(placement, list.slice(index
    + 1))` per object, slicing on the order of 45,000 elements to answer a
    question about 300. `erasedObjects` walks the list once and answers which
    objects the batches took; `standingObjects` and `objectRayAt` both read it.

  Swept again, the 300-building canvas holds **60.1 fps against the 60.2 of the
  same scene with no pick running**, and one move's pick is **0.13 ms** - under
  a hundredth of a frame where it was three of them. By how many buildings are
  on the canvas: 0 at 0.008 ms, 25 at 0.024, 100 at 0.048, 300 at 0.130, all
  four sweeping at 60.

- **An object the ground hides is no longer picked through it.**
  `pickPlacementAt` asked the object boxes and then the ground and never
  compared the two distances, so a box the terrain hid was taken as readily as
  one in plain view - and the hover reads through the same call, so the outline
  went to the hidden building first and the pick looked like a fault in the
  outline. The review measured it in Node against the real modules with the
  builder's camera at 12 degrees over the ground - `MIN_PITCH` in
  `js/build-camera.js` is 10, so a view a pilot can hold: a 400 unit extrusion
  at `x = -600` and a 200 unit tower on the flat ground at `x = 100`. Of 39
  aims across the cliff's face 11 answered the tower, the first of them meeting
  the ground 6,134 units along the ray and entering the tower's box 1,022 units
  further on and out of sight. The ground is now read **first** and its
  distance along the ray handed to `objectRayAt` as a limit, so a box entered
  beyond it is behind something and is not answered; a ray that meets no ground
  at all hands over `Infinity`, which refuses nothing. The boxes are still
  *answered* before the ground point, which is what lets a tall building be
  picked where it is seen, and the limit pays for itself in the pass it was
  added to: a box past where the ray stops is refused without its ground being
  read. The shallower the view the wider the window was - at the 55 degree
  default a 200 unit box spans 140 units of ground travel, and at 12 degrees it
  spans 940.

- **The opening lever is no longer raised past what the plane needed.**
  `planeStart` read the throttle it raises to off the speed the start ends up
  carrying rather than off the plane's own floor, so a pilot who asked for a
  speed above the floor had their `START THROTTLE` raised as well, in a case
  where no plane was anywhere near its stall and nothing needed holding.
  `START AIRSPEED` at 200 knots with `START THROTTLE` at 20 per cent opened the
  trainer's lever at 50 per cent, the jet's at 33 and the biplane's at 67, each
  asking for the 100 it had been opened at rather than the 40, 60 and 30 the
  pilot set. The raise is read off the floor now. A plane whose floor wants
  more than the lever was set to still gets it - the bush plane's 25 per cent
  against a 20 that would settle it back to 32, which is its stall speed
  exactly - and a lever already above what the floor needs is left where the
  pilot put it, so the start settles toward it over the next second or two,
  which is what a lever is and what `docs/controls/settings.html` has always
  said of one. Nothing shows at any configured default, where the asked speed
  and the floor are the same figure for all five planes, which is why the suite
  was green through it.

### Changed

- **`pickPlacementAt`'s docstring put the ground 450 units past a 200 unit
  tower, where every other reading of the same geometry says 140.** At the
  builder's own 55 degrees over the ground a ray leaving a 200 unit roof
  reaches the ground after 200 / tan(55) = 140 units, which is the figure the
  entry below gives for the same tower and the same view, the figure
  `docs/terrain.html` gives, and the figure `test/build-select.test.js` works
  out for itself as `beyond`. 450 was measured for a different scene and a
  different view, and nothing named an angle beside it, so a reader had no way
  to tell it was not the 140 everything else says. The docstring now says 140,
  names the angle, and describes the three questions in the order they are now
  asked. The reading in `js/build-select.js` - *the roof of a 200 unit tower is
  200 units from the ground its own click lands on* - is left alone: that is
  the height of the tower rather than a distance along the ground, and it is
  true.

- **The entry below said what the opening throttle meant rather than what it
  did.** *the throttle is raised with it, to exactly what holds that speed* now
  reads *to what holds the plane's own speed*, which is what `planeStart` does
  as of this version and what that entry's own next sentence - *the speed is a
  floor and never a ceiling, so a pilot who asks for 200 knots gets 200 in
  every plane* - already promised of the whole start rather than of half of it.
  `docs/terrain.html` and `docs/controls/settings.html` carry the same
  correction, each gaining the sentence that says a lever above the floor is
  the pilot's. `START THROTTLE`'s own note in `js/config.js` - *the lever
  setting the flight opens with* - is true again without being touched.

- **`docs/terrain.html` now says that the ground bounds the boxes**, in the
  paragraph on what a click with `SELECT` finds: the boxes are answered first
  but the ground is read first, an object out of sight behind a cliff is not
  there to be clicked on, and the window a shallow view opens is 940 units at
  12 degrees and 1,134 at the 10 `MIN_PITCH` allows, against 140 at the default
  55.

Held in Node by `test/build-select.test.js`, which hands `objectRayAt` a
counting `groundAt` and expects its ground reads to be a function of what the
ray could reach rather than of how long the list is - 25 reads for the one
object on the ray's path, and the same 25 with 300 more beside it - and which
sweeps a grid of footprints against a fan of rays to check the cull refuses
only boxes the slab test would refuse anyway; by the limit's three cases, a box
entered past it, one entered exactly at it, and `Infinity` answering what no
limit answers; by `rayDistance` read back off points of a ray at any direction
length; and by two sweeps over a cliff and a tower built on a real field
through the real compositor, one finding the aims the defect answered the tower
for and expecting none of them to now, the other from the side where nothing
hides it and expecting the tower every time. By `test/objects.test.js`, which
reads a list both ways round and expects `erasedObjects` and `objectErased` to
agree about every object in eleven arrangements of batches and put-backs, and
which expects a recipe to be handed back the same frozen answer rather than
walked again. By `test/build-mode.test.js`, which expects the pick's reading to
be the session's own placements and `committedPlacements` to still copy. And by
`test/insert-plane.test.js`, which expects a start asked for faster than a
plane's floor to raise the lever only as far as that floor needs and to leave a
lever already above it alone, a start asked for slower to get the lever that
holds the floor, and the assertion at the configured default to say that it
holds there because the asked speed *is* the floor rather than as a general
rule.

Nineteen mutants, each found once in a dry run and each caught: the limit
dropped from the box pass; every box built whatever the ray could reach; the
limit read as ground units rather than as lengths of the direction; the
footprint reaching its half-width rather than its half-diagonal; the behind-the
-origin refusal dropped; a straight-down ray read as reaching every footprint;
`rayDistance` measured straight-line rather than projected; a batch erasing the
objects placed after it; a put-back taking an object instead of giving it back;
the page handing the box pass no limit; the page reading the ground after the
boxes again; the lever raised to hold the speed rather than the floor; a recipe
walked again on every ask; the one answer handed out unfrozen; the held answer
keyed on something every recipe shares; the pick copying the placements again;
the draft copied rather than handed over itself; a draft drawn on bare ground
made pickable; and a draft that replaces nothing standing in for the first
committed placement. One mutant was withdrawn rather than counted: the
`EXTRUDE_DRAWING` clause `builtPlacements` needs is unreachable in
`pickablePlacements`, because a stage is only ever set on a draft that replaces
nothing, so the clause was removed and the reason written where it stood.

Settled in Chromium in three checks, the page served by `npm run serve` and
driven with `--enable-gpu --ignore-gpu-blocklist --use-angle=d3d11`. The hover
sweep re-run on the 300-building canvas, which is the measurement above - two
of its own assertions fail now and are meant to: it was written to prove the
defect, so it asks that Select be at least half as fast again as a tool running
no pick, and that the pick be no dearer than the reading it replaced. Neither
can hold once the pick is a tenth of a millisecond, and the second compares two
figures 0.05 ms apart. Those two are re-asserted the other way round in the
third check below, which is why the sweep was not edited. The
review's own roof check re-run whole, so a click up a tower's face still picks
the tower, the hover outlines the same answer at every step, bare ground beside
the buildings still picks nothing, a pointer just outside a turned building's
corner picks nothing where the same distance along a face picks the building,
and a mountain is still picked by its reach. And a new check of the cliff: the
block raised on a blank canvas with a tower past it, the camera orbited to 12
degrees and stood west of the block, 7 of 31 aims across its face being ones
the unbounded pass answers the tower for, none of them picking the tower now
and all of them picking the block, and 21 of 21 aims from the other side still
taking the tower.

## [1.0.0-alpha.1.66.0] - 2026-11-16

The builder's five open gaps closed: a build that outlives the page, a world's
objects through the Matter API, a roof a click can reach, a plane that opens
flying, and a summit a pick can be pointed at.

### Changed

- **The note that settled the derived address cut now points at the test that
  really holds the loader's checks, and says which of its assertions names the
  mark once.** The `Derived Cut 1` note in `TODO.md` credited the
  `assert.match` on the module's source with being "the pattern three tests
  below it already hold the loader's checks by", and there is no third test
  below it: the edited test ends at `test/assets.test.js:566`, and `:570` and
  `:622` are all that follow, so a reader counting down three runs off the end
  of the file. The pointer now names the next test, `:570`, which is where the
  loader's source pins are. The same note said the mark was "named once across
  both files" while `'...'` is still written at `:548`, `:550`, `:552` and
  `:563` and `117` at `:550`, `:552` and `:563`; the claim is now narrowed to
  the assertion that reads the kept length off `NAMED_ADDRESS_LIMIT -
  ELLIPSIS.length`, and a sentence after it says the behavioural assertions
  further down write the mark and the figure out by value on purpose, because
  what they pin is the output a pilot reads rather than the constants under
  test. As written the note told the next run that moving `ELLIPSIS` alone
  would carry, when four literals would have to move with it.

Nothing in `js/asset-fit.js` or `test/assets.test.js` moved: what was wrong
was the account of the test and not the test. No version applies: the whole
diff is `TODO.md`, its archive and this entry, and nothing in it runs. The
suite was re-run whole and is green at 2434 passing, 0 failing.

- **The request `### Pruning the Roadmap` has been asking for since 10.29.2026
  is now written, in the automation tool rather than in this file.** It is an
  unchecked item under `## Core Tool Fidelity` in `%MCP_TODO_HOME%\TODO.md`,
  the section whose charter is how faithfully `todo.mjs` gives back the file it
  was handed, and the one the operator works from a session started in that
  folder. It names both halves the item asked for. The copy that is left
  behind: section 5 of `instructions/lib/automate-todo.instructions.md` copies
  a roadmap item into `## Current` and leaves the original in place on purpose,
  `todo.mjs` stamps provenance without carrying any notion of identity across
  the two copies (`todo.mjs:1288-1303`), and no rule covers the original once
  the copy archives - so it is either re-queued as work already built, or
  closed again by a later pruning pass. The archive that then double-counts
  it: `TODO-archive.md` records one finished item as two rows. The request
  carries the evidence from this repository and three candidate shapes with
  what each costs - stamping the copy with its origin so the archiver carries
  both, moving rather than copying, or a flag that reports originals already
  archived - and chooses none of them, because the item said the shape is the
  operator's to decide and `MCP_TODO_HOME` is their own automation.

The cost the request describes was measured here before it was written, and it
is wider than the one pair the item cites: 50 of the 418 items in
`TODO-archive.md` are titles appearing twice - 25 pairs, each a queued copy and
its roadmap original - and the six `Prune ...` items are themselves among them.

Both copies of the completed item were checked off in the same run, the one
under `## Current` and its original under `### Pruning the Roadmap`, which is
the convention that heading records and that at least two earlier runs applied.
That makes this item the 26th such pair - this one still in `## Complete`,
where `recentsByNumber` keeps the ten most recent, and bound for the archive
with the next roll. Closing it any other way would have been this run choosing
the shape of a fix the item reserves for the operator.

No version applies: the whole diff is `TODO.md`, its archive and this entry,
and nothing in it runs. The one file the run wrote outside this repository is
the operator's automation, which carries its own version.

The two entries above were written on turns that applied no version and sat
under `## [Unreleased]` until one came along. This is that version, so they
ship with it; "no version applies" is the account of the turn that wrote each
of them rather than of this release.

- **`START AIRSPEED`'s note says it is a floor.** The row reads *the airspeed
  the flight opens at, raised to the plane's own*, which is what it now does.
- **`OBJECT_REACH` moved from `js/terrain.js` to `js/objects.js`**, so the
  simulator's tiles and an assembly built through the Matter API read one
  figure for how far past a square's edge an object standing on it may reach.
  Two copies of it would have been two answers to the same question at a join.

### Added

- **Kept builds survive a reload.** The world `ACCEPT AND EXIT` keeps is
  written to IndexedDB beside the asset library and read back as the page
  comes up, so the world flown after a reload is still the one that was built:
  placements, start point, plane and the models any of them use. The database
  is the `pilot-matter` one `js/asset-store.js` already opens, at version 2
  with a `worlds` store created beside `assets` - the upgrade touches neither
  store's contents, so a browser holding models kept by version 1 still has
  them. One world is kept, under one key, and the next replaces it: a pilot's
  library of worlds is their files, and this is the one world in hand.
  - **It is kept as its file's text rather than as the world**, which is how
    `js/loaded-world.js` has always held the world a file brought, and for the
    same reason: it is read back through `readEnvironmentDocument` every time,
    so a kept world some later version would refuse in a file is refused here
    too rather than trusted for having been kept. A world refused that way is
    let go of, since a version that cannot read it will not read it tomorrow
    either; a world carrying a model that will not decode is left kept, since
    that may be the browser rather than the file.
  - **Three things let it go, and they are the three that let the build go.**
    Another preset chosen in the settings, the world a file brought chosen
    over it - that has a home of its own in localStorage and is not kept twice
    - and the preset's own row pressed again. Nothing else opens the database:
    a weather setting changed is not a world changed, and `syncKeptWorld` is
    called only from the way out of the builder, an environment press, and an
    element editor row applied over a build, which are the three places what
    the editor holds can change.
  - **The chosen preset's row says what is being flown on it.** While a build
    is kept on it the row reads *flying the world built on it - choose again
    for the preset as it is* in place of the preset's description, and
    pressing it again lets the build go and lays the preset. That press used
    to be the one environment press that did nothing at all - `chooseSetting`
    answered `null` for the world already chosen - so a pilot who built on
    Highlands could only get the bare preset back by choosing another world
    and coming back to it. The row is read off the editor whenever a world is
    put in force, so it is never a stored choice that can go stale, and the
    world a file brought keeps its own row rather than being reported as a
    build on a preset.
- **The Matter API stands a world's objects, and answers for the roof over a
  point.** `createEnvironment` and `createTiledEnvironment` now put a
  description through the pipeline `buildEnvironment` puts one through - a
  placed template expanded into the placements it stands for, an erase batch
  cut out of the placements before it, and an object left out of the field
  because it changes no ground - and then stand the objects on the ground that
  pass drew, through the same `standingObjects` and `objectGroup` the
  simulator's own tiles use. A host loading a world that was built in the
  builder gets the city as well as the valley it was built in.
  - The world it hands back carries `objects`, each with the point it stands
    at, the ground it stands on, the height of its highest part and its
    footprint in the world, and `obstacleTop(x, z)`, the other half of the
    terrain contract once a world has buildings in it: `sampleHeight` says
    where the ground is and this says where the roof over it is. An assembly
    answers it across its joins, asking every square a point could be reached
    from rather than only the one it falls on, which is what `obstacleTopAt`
    in `js/terrain.js` does for the same reason - so `OBJECT_REACH` now has
    one home, in `js/objects.js`, read by both instead of a copy in each.
  - `objects: false` leaves them unbuilt, for a host standing its own
    buildings over this ground.
  - **What a host could do before this was throw.** `getElement` raises
    `Unknown environment element` for a type the registry does not hold, and
    `generate` applied every placement it was handed, so the first object,
    placed template or erase batch in a built world's description ended the
    call. The changelog's own wording for the gap - a host's aircraft flying
    through a city it cannot see - described the state after the fix to the
    pipeline rather than the state that shipped.
  - The API now publishes `readEnvironmentDocument`, `environmentDocument` and
    `environmentText` with the format's three constants, and the object
    module's reading calls, so a host can open a pilot's own world file and
    hand its description straight to `createEnvironment`. `docs/api.md` works
    that as an example under an external aircraft, reading `sampleHeight` and
    `obstacleTop` together so a descent stops above whichever is the higher.

### Fixed

- **A click on a tall building picks the building.** An object is the one
  thing on a canvas that is in the scene rather than written into the ground,
  and Select was picking it the way it picks a write into the ground: by the
  point the pointer's ray ends on, asking which placement reaches there. The
  ray ends on the ground, so a click on a tower's upper floors asked about
  ground well behind the tower - 140 units beyond a 200 unit tower, with the
  view 55 degrees over it - and was answered with whatever stands there, or
  with nothing. The ray is now tested against the box each object stands in
  first: its footprint turned to its heading, from the lowest ground under
  that footprint, which is the foot of its plinth, to the top of its highest
  part. The nearest box the ray enters is what the click takes, and only where
  it enters none is the ground asked what reaches the point the ray ends on -
  which is still how a mountain, a stroke, an extrusion or an erase batch is
  picked, none of them being a thing in the scene to be hit. The hover reads
  the same way, through the same call, so what is outlined is what a click
  takes.
  - The box is put where the building was drawn rather than near it: the
    ground under a footprint is read once, by `footprintGround` in
    `js/objects.js`, which `standingObjects` now stands the building by and
    `objectBox` now measures the box by. On a slope the two would otherwise
    differ by the fall across the footprint.
  - An object a later batch erased is not drawn, so it is not there to be
    picked - the same reading `standingObjects` makes of the list.
- **Every plane opens flying.** `START AIRSPEED` is one figure for every plane
  and the planes do not share a stall speed, so the 80 knots a fresh install
  opens at is a shade above the trainer's stall and well under the jet's.
  Measured frame by frame from the configured start, the twin opened stalled
  for 7 frames and the jet for 19, and the bush plane and the biplane settled
  back to 32 and 30 - which is each one's stall speed exactly, with no margin
  left in the wing. Each plane now carries the speed a flight in it opens at -
  40 for the trainer, which is the 80 knots it has always opened at, 40 for
  the bush plane, 60 for the twin, 80 for the jet and 40 for the biplane - and
  `planeStart` raises a start asked for slower than that to it. The throttle
  is raised with it, to what holds the plane's own speed, because the lever
  picks a target and the speed converges on it: left alone, a plane opened
  faster than its lever asks for slows back to the lever's figure within a
  second or two. The speed is a floor and never a ceiling, so a pilot who asks
  for 200 knots gets 200 in every plane, on the lever they set.
  - **And the opening attitude is trimmed on the plane's own figures.** The
    pitch that holds a climb has to out-climb the sink the wing is already
    losing at its speed, and that sink is read off the plane's cruise speed -
    but `flightStart` worked the pitch out with the flight model's defaults,
    which are the trainer's. At the configured start the jet wanted an
    attitude seven degrees from the one it was handed, and climbed at 1.86
    units per second against the 6.40 the `START CLIMB` row asked for. Every
    plane now opens at exactly the climb that row says, and none of the five
    dips below the height it opened at over its first three seconds.
  - The raise is worked out where the start is read rather than written in
    when one is set, so a plane chosen under a start nobody touched is flown
    on its own figures - which is what choosing a world with a plane in it
    does. `startSpeed` is a figure the aircraft carries like its three speeds,
    so a host flying figures of its own is raised to its own stall speed and
    no further, and a runway takeoff is handed back exactly as it came: it is
    stopped on the ground with the engine idling, and none of this is about
    that.
- **A pick reaches a summit narrower than the sampling.** The ground is
  sampled every 80 metres and interpolated between its vertices, so an
  extrusion over a region too small to reach more than one vertex is one
  vertex high and falls away inside a single cell. `pickGround` walked the ray
  in steps of half a cell and halved the step that crossed, which cannot see
  such a summit at all: the stretch along the ray where the ground stands
  above it is under three units wide. Measured against one vertex raised 200
  units, with the view 55 degrees over it and the aim swept at a quarter of a
  unit, the march answered the flat ground 140 metres beyond for every aim
  within 9.8 metres of the summit, so `EDIT EXTRUSION` could not be pointed at
  the top of a small block.
  - **The two shapes the item named were measured and neither works.**
    Stepping by a share of the ray's own descent rather than of a cell reached
    the same one aim of 185 across the face, because the notch is narrow in
    the ray's own length and not only in the cell's; and refining the first
    stretch out of the ceiling fixes only a summit standing at the highest
    ground, while a second block further along the same ray has a notch just
    as narrow. No step small enough to find one is affordable on every pointer
    move, and a pointer move is what asks.
  - **So a pick told the grid is not stepped at all.** The ray is walked cell
    by cell over the grid the ground is sampled on, and inside one cell the
    ground is the bilinear patch of its four corners - which makes the ray's
    clearance over it exactly a quadratic in the distance along the ray, whose
    first root inside that cell is the crossing. A cell with no root in its
    stretch has no crossing in it, rather than none that was sampled. A summit
    standing in a cell is a corner of that cell, so its height is in the
    quadratic whether or not anything was stepped onto it: the sweep above
    goes from 1 aim of 185 to all 185, and reads the ground 6,076 times
    against the march's 19,615, with its dearest ray reading 14 heights
    against 33. The walk is bounded at 1,600 cells, so a ray very nearly along
    a grid line answers rather than running on.
  - A ray aimed past a summit one vertex wide still passes over it, because
    the ground behind such a summit falls away two and a half units per unit
    while the ray comes down one and a half: that is the shape of the ground
    rather than a limit of the pick, and both readings agree about it.
  - The stepped walk is kept for a caller that names no grid - a test's
    made-up hill, a host's own sampler - which is what `step` is still an
    option for. Swept across a flat top one cell wide, where the march already
    worked, the two readings land in the same place.

Held in Node by `test/kept-world.test.js` (12 tests, the kept world's own
store driven against a standing-in IndexedDB), `test/api-objects.test.js` (8,
the pipeline and the roof over a point), and new tests in
`test/build-select.test.js` (7, the box a ray enters),
`test/insert-plane.test.js` (7, every plane stepped three seconds from the
start point) and `test/build-picking.test.js` (11, the grid solved and the
march it replaced). The suite is 2,479 passing, 0 failing.

**Three mutation rounds, and what they took out.** 44 mutants across the ten
files this touched, each putting one defect back and running the whole suite:
37 were caught, and the seven that were not had three different answers. Four
were missing assertions, now written - the crossing solved on the grid is
measured against the same ray marched at a twentieth of a unit, and the walk's
cell limit is held by counting the heights a ray that meets nothing reads
(6,401 with the limit, 50,000,001 without it). Two described no defect at all,
and are written down in the round's own notes as what they turned out to be
rather than dropped. And three were code that did nothing, which came out
rather than being tested around:

- `rayEntersBox` ended `far >= 0 ? near : null`. `near` never falls below 0 and
  the `near > far` guard inside the loop refuses every box behind the ray
  first, so the tail could not be reached.
- `firstRoot` scanned both roots of a cell's quadratic in order. A cell is only
  ever reached with the clearance above zero, which puts 0 outside an upward
  parabola's roots and between a downward one's - so the crossing is the nearer
  root of one and the further root of the other, and both are the same
  expression. 3,840 rays swept diagonally over a raised vertex answered
  identically with the order reversed. One expression now.
- The walk guarded a cell of no length, which `firstRoot` already answers
  nothing for. The guard saved four reads on a ray that crosses an exact grid
  corner and nothing else.

A fourth round of 11 mutants against the code as it now stands caught all 11.

## [1.0.0-alpha.1.65.6] - 2026-11-13

### Changed

- **The derived address length is now held where the derivation is visible,
  which is the source.** The version before this one read
  `NAMED_ADDRESS_KEPT` off `NAMED_ADDRESS_LIMIT - ELLIPSIS.length` so that the
  length a long address is cut to and the mark that fills the rest could no
  longer disagree, and added a line to `test/assets.test.js` saying the limit
  less the kept length is the width of the ellipsis. That line states the
  relationship; it cannot hold it. Sitting three lines under the pins at 120
  and 117 it reads `120 - 117 === 3`, and a kept length written back as a bare
  `117` is the same value at runtime, so no assertion against the exports can
  tell a derived figure from a stated one. `ELLIPSIS` is now exported as well,
  so the test reads the kept length off the module's own two constants with no
  second `'...'` of its own, and the derivation itself is pinned by an
  `assert.match` on the module's source - the way the loader's own checks in
  the next test below it are already held. The runtime line stays, labelled in
  the test as stating the relationship rather than catching a change to it.

Held in Node by `test/assets.test.js`, which asserts the kept length off
`NAMED_ADDRESS_LIMIT - ELLIPSIS.length` and then matches the derivation line
in the module's text. Four mutants, each found once and each caught: the kept
length written back as a bare `117`, which the suite was green through before
this and which now fails the source pin alone and by its own message; a two
dot ellipsis; the limit moved to 200; and the export taken off again, which
fails the file at its import and so shows the export is load-bearing. Nothing
in the page moved, so there was nothing to settle in Chromium.

## [1.0.0-alpha.1.65.5] - 2026-11-12

### Changed

- **The scroll that puts a refusal where it can be read is now run, not
  read.** `PanelView.showStatus` is the whole of what a pilot sees in the fix
  the version before this one shipped, and `test/panel-view.test.js` held it
  the only way a module touching the DOM can be held here: by reading
  `js/panel-view.js` as text and pinning three of its lines. A pin catches a
  line that is edited or deleted and cannot catch a guard no pin names, which
  both of the method's early returns were. The method reads `this.drawn` and
  `this.fields` and touches no global, so it now runs under Node against a
  stub whose boxes are the ones the phone measured -
  `PanelView.prototype.showStatus.call(stub, 'environment')`, with
  `stub.fields.scrollTop` read back. The three source pins stay: they hold
  what a stub cannot, which is that the page's own scroll is read off
  `this.fields` rather than an element that merely happens to be the same one
  today, and that the browser's `scrollIntoView` is never reached for.
- **The length a long address is cut to is one decision rather than two that
  have to agree.** `js/asset-fit.js` stated `NAMED_ADDRESS_LIMIT` as 120 and
  `NAMED_ADDRESS_KEPT` as 117, two figures whose whole relationship is the
  width of the ellipsis between them: a cut address comes back exactly the
  limit long. `ELLIPSIS` now names `'...'` once, `NAMED_ADDRESS_KEPT` reads as
  `NAMED_ADDRESS_LIMIT - ELLIPSIS.length`, and `namedAddress` appends that
  same constant instead of a second literal of its own. Nothing a pilot reads
  moves - both exports stay and both are still 120 and 117 - and it is the
  shape this repository settled on for `SOFT_EDGE`, which was changed from a
  stated 0.5 to a derived `FEATHER_SHARE / 2` for the same reason: a constant
  read off the rule that bounds it can no longer disagree with it.

Held in Node by seven assertions on what the scroll does, in the window the
phone measured - 62px of 210, at 470-532. A line already inside it is left
where it is; the four line refusal at 541-598 comes up by 71, which puts its
own top at the window's; a line taller than the window moves by that same 71
rather than by `box.bottom - view.bottom`, which is the difference between
reading a refusal and reading the end of a sentence whose start is missing; a
line above the window comes down by a negative step; a line of no height is
left alone, having nothing in it to read; a section whose line was never drawn
is left alone rather than reaching a box on `undefined` and throwing inside
`update`, which runs on every frame the dock is open; and a view with no
fields has nothing to scroll. `test/assets.test.js` gained the one line the
address figures had never said out loud, that the limit less the kept length
is the width of the ellipsis.

Six mutants were each caught by the test named for it, every one of the first
three having left the suite green before this. The height guard deleted, the
drawn-and-fields guard deleted, and the height guard moved below the scroll so
that a line of no height is scrolled to; then a two dot ellipsis, the kept
length written back as 116 as a figure of its own, and the limit moved to 200
with the kept length left to follow it. The fourth mutant the issue recorded
as equivalent - the window read from `line.parentElement` rather than
`this.fields` - was not spent: `drawStatus` appends the line straight to
`this.fields`, so the two are the same element today, and it is the source pin
rather than the stub that holds it.

## [1.0.0-alpha.1.65.4] - 2026-11-11

### Fixed

- **A refused file is read on a short phone.** The SAVE / LOAD dock writes
  what the last save, load or refusal came to as the ENVIRONMENT section's
  status line, inside the fields that scroll, and the dock leaves those fields
  where the pilot left them when it redraws. Under 640px wide the dock takes
  the foot of the screen at `top: max(60vh, palette bottom + 10px)`, and on a
  short phone the palette's foot wins that `max`: at 360x640 the fields come
  to 62px of 210, which holds the ENVIRONMENT heading and the NAME row and
  nothing else. The line under them was drawn below the fold with `scrollTop`
  at 0, so a pilot who handed the dock a file it refused saw the dock as it
  had been. It was never the refusal's doing - measured before any file was
  handed over, the empty status slot was already below the fold - and it cost
  the same for every status the dock writes; the refusal is only the one that
  matters most, being the one thing that says why the file they picked did
  nothing. A line whose words have just changed is now scrolled into the
  fields' window, its first line at the top rather than its foot on the fold,
  which for a four line refusal is the difference between a sentence and the
  end of one. Three redraws are deliberately not news, so the scroll cannot
  take back a view the pilot set by hand: a line that has not changed, since
  the dock redraws every frame; a line gone empty; and the line a section
  opens on, the ASSETS section always carrying one. First is first on the
  screen rather than first in the session, which `statusSaid` is what decides:
  each draw records the lines it drew and only those, so a section is
  forgotten the moment it leaves and is on its first line again when it comes
  back. Without that, a line that changed while its section was off the screen
  read as an answer on the panel's own opening draw - LOAD ASSET is the route,
  the step being a panel of its own and the SAVE / LOAD it hands back carrying
  an ASSETS line that has gone from `no assets loaded` to `choose an asset`,
  which is that panel's resting state for a library of one. A panel taken off
  the screen altogether says nothing for the same reason.
- **The cut a long address is named by is held by a test.** `namedAddress`
  cuts an address over 120 characters to its first 117 and an ellipsis, and
  every refusal a pilot reads is built through it, but nothing in `test/`
  asserted what it returned - the one line that mentioned it read the module
  as text and pinned the sentence's shape. Run as a mutant rather than argued,
  `address.slice(0, 117)` changed to `address.slice(0, 17)` left the suite at
  2426 passing and 0 failing. The reason was structural rather than an
  oversight: `js/asset-loader.js` imports Three.js, so the suite cannot import
  it in Node and reads it as source text instead. `namedAddress` and the
  sentence it is written into now live in `js/asset-fit.js` as `namedAddress`
  and `outsideFileSentence`, which is the argument that module already makes
  for itself about `outsideAddress` and `glbJson`: what a pilot reads is a
  question about a string, so it can be answered where it is testable.
  `outsideFileRefusal` keeps the `AssetRefused` class and takes its words from
  there.
- **A `.glb` that is really glTF JSON is refused like any other.**
  `assetFormat` reads a file's format off its name alone, so glTF JSON saved
  as `scene.glb` went down the `.glb` branch, where `glbJson` answered null
  for bytes carrying no `glTF` magic and `refuseOutside` passed that null
  through by design. Nothing then checked the file, and three parses a non-GLB
  `ArrayBuffer` as glTF text regardless - so the one file reaching the parse
  unchecked was the one whose name lied about what it was. Read in Chromium
  through the builder's own route, such a file naming an outside image opened
  the step after loading headed LOADED ASSET, its model drawn untextured, with
  nothing said on the dock and only a console line from three to show for it -
  the same failure the backstop cannot cover, since three catches an image's
  throw inside its own texture loading and resolves the parse anyway. The
  `.glb` branch now reads `gltfJson`, which answers a GLB's first chunk or,
  for bytes that are not a GLB, the bytes read as the JSON text a `.gltf` is,
  so one `refuseOutside` covers all three cases and the sentence does not
  change. The formats table in `docs/terrain.html` promised "one pointing at
  another file is refused"; it now holds for a file named `.glb` as well.

Held in Node by the new `test/panel-view.test.js` and by
`test/assets.test.js`. `statusLines`, `statusToShow` and `statusSaid` are
exported from `js/panel-view.js` because which line changed, which of two
changed lines to scroll to, and what a draw leaves behind to compare the next
one against are all decidable without a browser; the view's own half - the
window test and the scroll - is read as source text, the module being drawn
into the page. The draw order is held both ways: by value, a section drawn,
left and drawn again with other words is read as opening rather than
answering, and a card pressed on the panel that stayed open is read as the
answer it is; as source text, that a line is never recorded on its own and
that a rebuild of the same panel does not forget what it says. The address cut is asserted by value for the first time: 120
named whole and not ending in an ellipsis, 121 coming back 120 long as its
first 117 and an ellipsis, a long address coming back 120 however long it was,
a short one untouched, `null` and `undefined` as the empty string rather than
`"null"`, and the whole sentence for a long address still ending `; everything
it uses has to be inside it`, the cut being the address's and never the
sentence's. `test/save-load.test.js` holds the content side: both of SAVE /
LOAD's sections carry a line, nothing changed scrolls to nothing, and a
refusal written where an empty slot was is the line picked.

Sixteen mutants were each caught by the test named for it: the address cut at
17 rather than 117, nothing under 1200 characters cut at all, an address of
exactly 120 cut, the cut taken on the finished sentence rather than the
address, a `.glb` of glTF text answering no JSON, bytes holding JSON that is
not an object read as a model, the `.glb` branch refused off its first chunk
alone again, a section's first line counted as news, a line gone empty counted
as news, the first changed line winning over a refused one, a line already in
view scrolled to anyway, the browser's own `scrollIntoView` in place of the
scroll, what a line last said never recorded, a draw keeping what a section
that has gone last said, a section recorded for a line it never drew, and a
panel taken off the screen keeping its words.

Settled in Chromium in 132 checks through the builder's own route -
INTERACTIVE ENVIRONMENT BUILDER, BLANK CANVAS, START, SAVE / LOAD, LOAD ASSET.
The phone pass is at 121 passing and 0 failing where it was at 117 and 4: all
four files that reach outside themselves are now read without scrolling on the
short phone, the fields scrolling to 71 and the four line refusal standing at
470-527 in a window of 470-532, while everything else it holds is unchanged -
the sentence, the wrap, the amber at 11.46:1, the four pinned answers and
every palette tile. The height sweep's boundary at 360 wide is gone: 704 was
the last height at which the refusal fell below the fold and now reads, and
708 and above are untouched, which is the already-in-view guard holding. Seven
more checks read the three redraws that are not news - the panel opening at
`scrollTop` 0 with the NAME row in view, a view set by hand surviving 1.5
seconds of redraws, and a standing refusal not scrolled to a second time. Four
more read the lying `.glb`: three alone parses it as a box of one mesh, and
the dock now refuses it by name where it had opened the step
(`.tmp/ui-ux/t31/phone.mjs`, `.tmp/ui-ux/t31/sweep.mjs`,
`.tmp/ui-ux/t32/opening.mjs`, `.tmp/ui-ux/t32/lying-glb.mjs`).

## [1.0.0-alpha.1.65.3] - 2026-11-10

### Fixed

- **A `.gltf` naming another file is refused in the same words a `.glb` is.**
  Both formats were refused before the parse and neither left anything for the
  network, so the rule was held alike; the sentence was not. A `.glb` named the
  address it found - "the model points at another file,
  `https://example.com/textures/apron.png`" - while a `.gltf` naming the same
  image said "the glTF points at other files; save it with its buffers and
  images inside it, as a .glb or as `data:` addresses", which named no address
  and sent the pilot to the very format they would then be told about. The
  `.gltf` wording was written when neither format named an address, and the
  asset table in `docs/terrain.html` had since been written to the `.glb`
  behaviour. Both branches now read `outsideAddress` through one
  `refuseOutside` check, and all three places an outside address is found - a
  `.gltf`'s JSON, a `.glb`'s first chunk, and the manager behind them - throw
  one `outsideFileRefusal`, so the sentence cannot drift again. `selfContained`
  went with the change: it was the predicate form of `outsideAddress` and had
  no caller left once both branches wanted the address rather than a yes or no.
- **`docs/terrain.html` names the right brush at the edge crossover.** The Free
  Paint paragraph said that at the opening view of a 16000 unit canvas a hard
  and a soft edge come to the same band on "a brush under 24" of the slider's 5
  to 400. A 24 pixel brush is inside the crossover, not outside it. The
  measurement behind the sentence was sound - the crossover falls at 24.05
  pixels - but the paragraph rounded the per-pixel figure up to 27 and then
  divided by the rounded figure, and 640 / 27 is 23.7 where 640 / 26.608 is
  24.05, which moves the bound by a whole brush. It now reads "where a pixel is
  a little under 27 units, it is a brush of 24 or under", the hedge being what
  makes the two figures agree.

Held in Node by `test/assets.test.js`, which reads `js/asset-loader.js` as
source text - the module cannot be imported in Node, since `three` is CDN-only
- and now pins both branches rather than the `.glb` one alone: the one
`refuseOutside` check, each branch's call to it, the refusal written once in
the file, and the old `.gltf` wording absent. Five mutants were each caught:
the `.gltf` check dropped, the `.glb` check dropped, the manager left saying
something of its own, a second wording put back for a `.gltf`, and the null
guard removed from `refuseOutside`. The pure half moves with it:
`selfContained`'s assertions are now `outsideAddress`'s, which say which
address was found rather than only that one was.

The doc figure is held by a new test in `test/site.test.js`, which reads the
Free Paint paragraph and holds the brush it names to what the slider and the
camera actually do - `createBuildCamera(16000)`, `unitsPerPixel` at an 800
pixel view, and `paintStamp`'s width against the crossover read off the
footprint hold. It reads the direction of the bound as well as the number,
since the number was never what was wrong, and accepts either phrasing by
turning both into the same inclusive maximum. Three mutants caught: the bound
back as "under 24", the bound at 23, and the per-pixel figure stated as a round
27 without the hedge.

Settled in Chromium in 33 checks, one file to a page through the builder's own
route - INTERACTIVE ENVIRONMENT BUILDER, BLANK CANVAS, SAVE / LOAD, LOAD ASSET
- reading the refusal off the dock. All four files that reach outside
themselves, a `.glb` and a `.gltf` each naming an image and a buffer, are
refused before the step after loading opens, name the address they point at,
no longer steer the pilot at a `.glb`, draw in the refused amber at 11.46:1
without clipping, and make no request. Shaped by replacing the file and the
address, all four sentences are now one (`.tmp/run1110/refusals.mjs`).

## [1.0.0-alpha.1.65.2] - 2026-11-09

### Fixed

- **A `.glb` naming an external image is refused, not read untextured.** Three
  of the four ways a glTF can reach outside its file were refused by name; the
  fourth was not. A `.glb` whose JSON named an external image opened the step
  after loading as though the model were sound - headed LOADED ASSET, its
  triangles and size reported, no refusal drawn - and the model was kept
  untextured with nothing said to the pilot. The guard at the loading manager
  did fire, and nothing left for the network, so the half that mattered most
  always held: what was missing was the refusal. Three catches the manager's
  throw inside its own texture loading, drops the texture and resolves the
  parse anyway, so a model came back where a buffer in the same position had
  rejected the parse. Both formats are now refused from their own JSON before
  either is parsed - a `.gltf`'s JSON is the file, and `glbJson` reads a
  `.glb`'s out of its first chunk - so the two read alike, name the address
  they point at, and do not depend on what three chooses to swallow. The
  manager stays as the backstop behind them, which is what holds a field a
  later extension adds a `uri` to.
- **A glTF file may name a `data:` address and nothing else.** Both uses of an
  address were read through one predicate allowing `data:` and `blob:`, so
  `selfContained` - documented as "True for a glTF whose buffers and images are
  all inside it" - passed a file carrying `"uri": "blob:https://..."`. A
  `blob:` belongs to the page, where three is handed an embedded texture as a
  blob made from the file's own bytes; it can never be inside a file that names
  one, since only the page that minted a blob can resolve it. The two rules are
  now separate and say which is which: `insideFile` is what a file may name,
  and the manager's wider rule is what the page may ask for while it reads a
  model. Nothing escaped either way - the narrowing refuses a file earlier than
  before rather than letting one through.
- **`docs/terrain.html` states the brush-edge crossover in the units it is
  in.** The Free Paint paragraph said a hard and a soft edge come to the same
  band on a brush 640 units across or narrower, "which at the ordinary zoom is
  every brush the slider offers", and that the `EDGE` axis therefore reads only
  from far enough out. The 640 units are right and `test/footprints.test.js`
  pins them, but the zoom clause points the wrong way: `SIZE` is 5 to 400
  screen pixels, a 16000 unit canvas opens at its furthest, 15200, where a
  pixel is 27 units, so 640 units is a 24 pixel brush and the default 25 is
  already past it - the whole slider stays under the crossover only within 914
  units of the target, the innermost 4% of the zoom range. The opening view is
  the furthest out there is, so the sentence told a reader the axis does
  nothing in ordinary use when at the opening view it reads for all but the
  smallest brushes. It now states the crossover in world units and lets the
  zoom follow.

Held in Node by `test/assets.test.js`, which moves the pure half of this out
of `js/asset-loader.js` - unimportable in Node, since `three` is CDN-only,
which is why that module is checked by reading its source - into
`js/asset-fit.js`, where `glbJson`, `outsideAddress`, `selfContained` and
`insideFile` are exercised against a GLB built in the test: the JSON chunk
read back parsed, and null for a first chunk that is not the JSON, bytes that
are not a GLB, a chunk running past the end of the file, an empty one, one
that is not JSON, one holding JSON that is not an object, and too few bytes to
hold the two headers. Eight mutants were each caught: the `glb` branch
dropped, which is the defect itself; the file's rule widened back to `blob:`;
the magic, the chunk tag and the chunk bounds each left unchecked; a
non-object chunk taken as JSON; only buffers read for an outside address; and
the address not named.

Settled in Chromium in 12 checks over a textured triangle built in the page.
The `.glb` naming an external image is refused as `AssetRefused` naming the
address, is not read untextured instead, and makes no request - while the same
bytes through a bare `GLTFLoader` do fetch it, so the file is reaching out and
the check is what stops it being read. A `.glb` carrying its image in the BIN
chunk and one carrying it as a `data:` uri both still read with their texture
on; a `.glb` naming an external buffer and a `.gltf` naming an external image
are both still refused; and a `blob:` is outside a file while the manager still
allows it (`.tmp/ui-ux/t29/glb-external-image.mjs`).

## [1.0.0-alpha.1.65.1] - 2026-11-08

### Fixed

- **A narrow stroke of water or snow is laid wherever it is drawn.** The bank a
  drawn body rests at was measured by searching the stroke's own width for
  ground, and a stroke narrower than the ground is sampled at has no sampled
  ground inside it - so a thin river or drift was laid only where it happened
  to run along a row of the ground's own points, and the same stroke drawn a
  few units to either side came out part covered or not at all. The search now
  covers the sampling as well as the stroke, which leaves a stroke wider than
  the sampling measured as it was. Held in Node by `test/drawn-water.test.js`.
- **A small extrusion has its top.** An extrusion's top is the ground its
  footprint wholly covers, and a footprint reached full cover only a feather
  inside its edge. The feather was a fixed two cells of the sampling - 160
  units - so a region narrower than about twice that had no fully covered
  point at all, while Extrude accepts regions down to 40. On the default
  canvas a 200-unit square weighed nine vertices and not one of them was a
  top, and the first top appeared at 320 units. Three things followed on every
  smaller extrusion, all three silent: the whole of it took the wall's colour,
  so the `TOP COLOR` row changed nothing; a click anywhere on it answered the
  wall, so the top could never be chosen; and the mean of the ground it wholly
  covers was the mean of none, so no prism was drawn while the blue arrow
  pulled the height. A footprint's feather is now held to half the way in from
  its edge to its deepest point, so the inner half of a region is covered
  whole whatever its size. A region with room to spare - anything over 640
  units across, which is every region in the worlds that ship - keeps the
  feather it had, and all five bundled environments build vertex for vertex as
  they did.
- **A refused file row in Settings says why in a colour that reads.** A row is
  only ever refused just after it was pressed, and a row is pressed where the
  cursor is, so the reason - written in the instruments' amber - was always
  drawn on the green the cursor fills a row with. Measured in Chromium at
  1.34:1 over 10 pixel text, close enough to 1:1 that the line read as a
  texture rather than as words, while the row's own label managed 15.3:1 on
  the same fill. A row that is both refused and under the cursor now takes the
  warning card's own colours - near-black, amber type, an amber edge marking
  the cursor - which the reason reads against at 10.76:1 over a bright flight
  and 11.46:1 over a dark one. The builder's own `SAVE / LOAD` dock was never
  affected and is unchanged.
- **`ringArea` says what it returns.** Its docstring read "Twice the area a
  ring encloses"; the shoelace sum it accumulates is twice the area and the
  function returns that sum halved, so it answers 100 on a 10 by 10 square.
  Its one caller already reads it as an area. Only the sentence changed.
- **A runway group read from a file is held to the strip's own bounds.** An
  environment file's ranges are clamped as a panel would clamp them, but a
  group's branch in `readPlacement` answered before that clamp, so it was the
  one placement type whose figures went through as written: a file saying
  `heading: 123456`, `length: 1e9`, `width: -5000` was read with no problem
  named and kept at exactly those. Nothing was drawn wrong, because
  `groupConfig` holds the same bounds again when the ground is laid - but the
  dock, whose rows declare 600 to 8000 and 80 to 600, showed the figure the
  file came with, and a world loaded and saved carried it forward every time.
  A group's `heading`, `length` and `width` are now held on the way in, as an
  object's and an element's always were, so the figure kept is the strip
  built. A group that carried no configuration still carries none.
- **A loaded model is read from the file it came in and from nothing else.** A
  glTF names its buffers and images by address, and only a `.gltf` was checked
  for addresses pointing elsewhere. A `.glb` carries the same description in
  its first chunk and went to the loader unchecked, so a model could name any
  address on the network and the page would fetch it when the model was read -
  and an environment file carries its models' bytes, so one crafted file in a
  shared world called home for every pilot who opened it, every time. Both
  formats are now held while they are read: a model may use its own bytes and
  addresses written inside it, and anything else is refused by name before it
  is fetched. The refusal covers whatever a later glTF extension points
  somewhere, rather than the two lists that were checked by hand, and a model
  that carries its own pictures - which is most of them - reads exactly as it
  did.
- **A loaded runway is refused at a size no strip can be built at.** A runway
  asset is laid over a real strip of its size, and a strip is 80 to 600 metres
  across; the fit only held a model to a quarter of its own length, so the two
  disagreed in both directions with nothing said. A 600 by 20 m model was
  accepted and given an 80 m strip, so the landable ground was four times the
  model a pilot could see; a 5000 by 1200 m one was given a 600 m strip, so
  the model hung over ground that was not runway; and a flat plan with no
  width at all was given a strip out of nothing. A model outside the strip's
  own width is now refused with which bound it is past, and a runway that is
  offered is built at the size the model is, to the metre.
- **A click reaches the canvas's own highest ground.** The search for the
  ground under the pointer starts where the ray comes down through the highest
  the ground stands, and threw the answer away when the ray began level with
  it - a guard meant for a camera buried in a hill. A ray aimed at ground that
  *is* the highest begins exactly level with it, so the highest flat ground on
  a canvas was unreachable by everything that asks what is under the pointer:
  the hover outline, Select, a drop, a stroke, the start point, and Extrude's
  surfaces. One extrusion standing alone on a blank canvas is the ordinary
  case - clicking its top chose nothing from any angle. A ray that begins on
  the ground has now arrived at it, which also reaches the peak of a region
  too small for the ground to give it a flat top.
- **The chosen surface of a small extrusion is outlined.** The red rim round
  the top a click chose was traced over the whole canvas at a few hundred
  metres to a cell, while Extrude accepts a region 40 metres across - so a
  small extrusion's rim came out as a pixel or two, or as nothing, and the one
  thing on screen that answers "did that click take" was missing. A region is
  now traced over its own square, so the detail follows the region's size
  rather than the canvas's: a 200-metre block's rim went from one pixel to
  488, and the smallest region the tool accepts is outlined as closely as the
  largest. A region drawn across the edge of the canvas is still traced on
  both sides of it.
- **A soft brush eases across a quarter of its width, and says so.** The soft
  edge asked for half the brush's width, which is the whole of a stroke's
  reach, so the hold that keeps every region some ground at full cover took
  half of it straight back: every value from a half upward came to the same
  quarter, and three sentences described a band that never reached the ground.
  The figure the pilot sees has not moved - a 25, 100 or 400 unit brush still
  eases across 6.25, 25 and 100 units - but the constant is now read off the
  hold, so what is asked for is what is used, and the documentation says a
  quarter. It also now says what follows: on a brush 640 units across or
  narrower, a hard and a soft edge come to the same band, because there is no
  room between the ground's sampling and the hold for the two to differ.

Held in Node by `test/surfaces.test.js`, which now walks a region at the
smallest size Extrude accepts as well as a large one and checks the four
readers of a full cover against each other - the surface a click chooses, the
colour the element paints, the height the prism is lifted from and the outline
the top is traced by - and by `test/page.test.js`, which measures the refused
row's two colours against the fill the cascade actually leaves it on, over
both a bright flight and a dark one. Each rejected the defect it names when
that was put back, nine in all: a feather taken as asked, a feather taking the
whole reach, a box's reach read as its diagonal, a swathe's reach read as its
stamp's shorter half, the top read at a weight any feather reaches, the
element painting no vertex the top, a click reading the top only above a full
cover, the overlay tracing the top above one, the prism lifted from every
vertex a region reaches; and for the row, the green selection fill left on it,
the rule removed so it falls back to that fill, a fill too pale for the amber,
the label left the selection's black, and the reason dimmed off the amber.

Settled in Chromium in 13 checks: a 200-unit and a 2400-unit extrusion each
clicking as the top in its middle, offering `TOP COLOR` on the panel, and
answering a finite height for the prism; a 200-unit block accepted onto a
canvas and drawn with its top in the top's colour; and the refused file row
under the cursor drawn on the warning fill with its reason at better than
10:1, over both a bright and a dark flight.

The five fixes above those two are held in Node by `test/build-picking.test.js`
- a ray aimed at a plateau standing at the ceiling, and at the peak of a
summit too narrow for the ground to flatten, each met rather than walked past,
with the camera-inside-a-hill guard still refusing what it was written for - by
`test/build-overlay.test.js`, which traces a 40, a 200 and a 2400 unit region
and expects one closed rim of the same detail from each, on the top's own
weight, and the seam still cut at the canvas; by `test/footprints.test.js`,
which pins the feather a soft brush comes to at three sizes and the width where
a hard and a soft edge part; by `test/assets.test.js`, for the three runway
sizes that used to be accepted and silently resized and for the address rule
the glTF loader is now given; and by `test/paint.test.js` for the stamp itself.
Each rejected the defect it names when that was put back: the ceiling boundary
compared at exactly zero and at zero-or-under, the region traced over the
canvas again, the soft edge written as a half, and the rounding that made the
feather asked for differ from the feather used.

Settled in Chromium in 17 checks, in three scripts under `.tmp/ui-ux/t28/`: a
2400 unit block alone on a blank canvas clicked at six camera pitches, every
one entering the search level with the ceiling and every one now choosing the
top; five extrusions from 200 to 1200 units each outlined at better than 200
red pixels where 200 units was one; a crafted `.glb` naming an outside address
read through the page with no request leaving it, against the same bytes
through an unguarded loader, which fetches it; and a `.glb` carrying its
picture in its own chunk, and one carrying it as an address inside itself, both
read with their texture. A 200 unit extrusion standing alone on a canvas is
reached at its exact peak and not from the pixels either side - the search
steps half a cell and such a summit is narrower than a step - which is queued
under **Closing the Builder's Gaps** rather than fixed here.

## [1.0.0-alpha.1.65.0] - 2026-11-06

Your own models: loaded, kept, and placed as planes, buildings and runways.

### Added

- **Load an asset.** `LOAD ASSET…` on `SAVE / LOAD` reads a GLB, glTF, OBJ,
  STL or SVG from your computer, in the page - nothing is sent anywhere. A
  file over 25 MB, or a model over 300,000 triangles, is refused with why; so
  is a glTF that points at other files. An SVG is a plan, extruded to a height,
  and never put into the page, so a script inside it never runs.
- **The step after loading.** `LOADED ASSET` shows the model on the canvas
  with its name, scale, which way is up, which way it faces, its colour where
  the format has none, and a plan's height - each guessed - and a switch for
  each place it could go: a plane 3 to 90 metres long, a building up to 600
  metres a side, or a runway 600 to 5000 metres long. A use it does not fit is
  held off, with why. `ADD` keeps it.
- **Loaded assets kept.** The browser keeps loaded models, so they are there
  after a reload. `ASSETS` on `SAVE / LOAD` lists them and says what each is
  used as, and `REMOVE ASSET` takes one away - asking first when the canvas
  uses it.
- **Inserting them.** A loaded plane is a card on Insert Plane, flown as
  itself with the figures of the plane chosen for it. A loaded building is a
  card in its Insert City section. A loaded runway is a card on Insert
  Runway, placed over a real strip of its size, so it is landed on as any
  strip is.
- **Carried in a file.** A saved environment carries every model it uses,
  once each, so it opens on a computer that never loaded them. A model is
  known by the SHA-256 of its bytes: one already kept is not kept twice, and
  one whose bytes do not match is refused.

Held in Node by `test/assets.test.js` - the formats read and their limits, an
asset known by its hash, a model's size through its scale, up and facing, the
guesses - millimetres for a long OBJ or STL, metres for a glTF, Z-up for an
STL, its facing along its longest side - every bound of what fits where, the
step starting with every fitting use on and a plan a building only, a use it
no longer fits switched off, a building placed as a reference at its size, a
runway placed as a real strip with the model over it facing its way, a library
offering by use and section and a world saying which it uses and letting one
go, base64 and SHA-256, an asset written and read back and refused for a field
out of place, a saved world carrying what it uses and refused for what it does
not carry, every insert menu offering and placing its cards, the step's rows
written back and `ADD` only with a use on, `ASSETS` and `REMOVE` asking only
when the canvas uses one, an asset recipe read whole, and the loaders, store
and page as their source says - and by the tests of the objects, the file,
Insert Plane, save and load and the page. Each rejected the defect it names
when that was put back, 46 in all: a glTF guessed as millimetres, millimetres
never guessed, an STL taken as Y-up, Z-up read as Y-up, a plane of any height,
a building of any size, a runway shorter than its strip, a runway of any
width, a plan offered as a plane, a use switched off switched back on, the
section never suggested, a plan not the height its step asks, a runway strip
as wide as any, a runway's model in the way, base64 dropping its padding, an
asset read under an id its hash does not name, an asset read with a field it
does not have, the plane flown as an asset let go of kept, an asset a group's
member uses missed, a runway's model facing north whatever the strip, a
runway's model losing what it is drawn from, a group's objects never stood, an
asset recipe drawn as nothing, an asset recipe read with parts, a file
carrying assets the world does not use, a placement referring to an asset not
carried read, a plane asset not carried read, a loaded runway never offered, a
building offered as a runway, a loaded plane never flown, the colour row's
channels kept as channels, ADD with nothing switched on, REMOVE never asking,
what used a removed asset kept, REMOVE pressable with nothing chosen, a glTF
asked for a colour, a use it does not fit never held shut, ADD pressable with
nothing on, a loaded plane offered nowhere, a model's hash never checked, a
save carrying no assets, a glTF pointing outside itself read, a model of any
size read, a loaded plane drawn as the trainer, a loaded building drawn as a
box, a model shared with every copy given back by a tile.

Settled in Chromium in 21 checks: `LOAD ASSET` and `ASSETS` on `SAVE / LOAD`;
an OBJ tower read, shown, fitting the city alone under the skylines with the
others held off and why, and asked its colour; an STL taken as millimetres and
Z-up and fitting a plane; a self-contained glTF 2400 metres long fitting a
runway; a glTF pointing at another file, and a file that is no model, refused;
an SVG plan a building only with its script never run; the four listed; each
offered by Insert City, Insert Runway and Insert Plane; the tower and the
runway's model drawn as their models over a real 2400-metre strip; the file
saved carrying the three used and the plane as a reference; flown in the
glider like a jet over the strip; after a reload all four kept and read; an
asset chosen saying what it is used as, and removing one the canvas uses
asking first and taking what used it; on a fresh browser the file bringing its
three and flown as built; and a model whose bytes do not match its hash
refused.

## [1.0.0-alpha.1.64.0] - 2026-11-05

Insert City, and roads that snap end to end.

### Added

- **Insert City.** The city tile beside Extrude is a tool now, headed
  `INSERT CITY`: a folding section for each category - skylines, factory,
  residential, commercial, infrastructure and parks - each a grid of named
  cards, one open at a time. A card chosen follows the pointer as an
  outline, lined up with the view; a click places it, with `HEADING` and
  `SCALE` to set before `ACCEPT`, and a second click moves it. Once placed it
  is picked, moved, turned, scaled and erased like any object.
- **Roads.** Six pieces under Infrastructure, after its buildings: a straight,
  a curve, a T-junction, a crossroads, a roundabout and a dead end, 12 metres
  wide with a dashed centre line. A road is laid over the ground, following it
  every ten metres, rather than stood on a plinth, and is flown over.
- **Snapping.** A road previewed within 30 metres of an open end of a road
  already placed is moved and turned to meet it end to end, and outlined
  green; a click places it there. `Shift` places it where it is. An end
  another road already meets is not open.
- **The control list** carries `Click (Insert city) - Place the Chosen
  Building, Road or Park` and `Shift+Click (Insert city) - Place a Road
  Without Snapping`.
- **The environment file** carries a road's strips, its laying over the
  ground and its ends, and the schema describes them.

### Fixed

- A row of tiles on the builder's panel wraps once it will not fit across,
  rather than running off both sides of the panel where the canvas took the
  press meant for a card.

Held in Node by `test/roads.test.js` - a strip's line cut every ten metres and
a closed one brought round, a strip flat and facing up its width across, a
road's recipe read whole or refused, every piece joining at the ends asked
for, every connector at an end of the carriageway leading out, a road laid
over the ground corner by corner where its footprint is with no plinth and
flown over, connectors carried round with their piece and joined face to face,
an end already met not open, a piece snapped to the nearest open end within
reach end to end and not otherwise, four curves snapped one to the next
closing a loop, Insert City's panel one category open at a time with the roads
a row of their own, a card placed and moved and swapped, a road snapped or
placed free and a point held to a tenth of a metre, auto accept keeping the
piece in hand, the control list, the cards wrapping, and the page's wiring -
and by `test/city.test.js`, `test/objects.test.js`,
`test/controls-help.test.js` and `test/build-tools.test.js`. Each rejected the
defect it names when that was put back, 42 in all: a ribbon never cut, a
closed ribbon left open, a ribbon facing down, a ribbon half its width, a
ribbon read with one point, a connector read with a field it does not have, a
road stood on the ground, a road in the way, a T-junction joining at two, a
curve's end facing back in, a road laid with no lift, a road never marked
laid, a road instanced like a house, a road flickering against the ground, a
road on a plinth, a road laid on no ground, a connector not carried round with
its piece, a connector's heading not turned with its piece, two ends side by
side counted joined, an end already met still open, a piece snapped from
anywhere, a piece snapped to the farthest end, a snapped piece facing along
the end it meets, a snapped piece left where it was, the piece handed over
moved, shift ignored, a moved piece turned to the view, a second click placing
nothing, another card leaving the piece in hand as it was, a category never
shut, a click with Insert City never kept by auto accept, a free point carried
unrounded, every category open, the roads among the buildings, the armed card
not pressed, shift not read off the pointer, a click placing a road free
whatever is held, a snapped preview drawn like any, a category heading opening
a world row, shift never written before a click, a row of cards running off
the dock, a road laid unturned.

Settled in Chromium in 10 checks: Insert City on the palette with its mark;
its panel of six folding categories with the first open; opening
Infrastructure shutting the first and showing its buildings then its roads; a
click placing a straight as the edit in hand; the preview near its open end
snapping and with `shift` free; the click placing the second end to end with
two ends left open; the roads laid over the ground as one mesh a hair above it
at every corner; a cottage placed beside them; kept, on every tile, the road
flown over and the cottage not; and on a phone the open category's cards
inside the panel.

## [1.0.0-alpha.1.63.0] - 2026-11-05

The city's buildings and its parks: 34 prefabs to build with.

### Added

- **City buildings.** 27 original buildings, from a cottage to a skyline of
  towers: five skylines, three factories, nine homes from a bungalow to
  high-rise flats, five shops and offices, and five pieces of infrastructure -
  a power station, a water tower, a substation, a fire station and a
  hospital. A skyline is a block of two to five towers, and every block of
  storeys carries a band of windows at each floor.
- **Parks.** Seven parks - a lawn, a woodland, a pond park, a playground, a
  sports field, a plaza and a formal garden - of trees, paths, benches,
  water and a pitch's lines, each laid on a lawn of its own. A park has no
  roof, so it is flown over rather than into.
- **A plinth in a recipe's own colour.** A recipe may name the colour of the
  plinth it stands on where the ground falls away under it, so a park on a
  slope reads as a grassy terrace. The file and the schema carry it.

Held in Node by `test/city.test.js` - each category holding as many as were
asked for, the catalogue the plan's card for card, a skyline two to five
towers reaching past the high-rise flats, every building solid on the usual
plinth and every park flown over on a lawn the size of its card over a plinth
of its own colour, every card a size a city is built of and cheap enough to
draw by the hundred with nothing below its ground, and a park's plinth drawn
in its colour - with `test/objects.test.js` holding every card's footprint to
its recipe and every recipe to building and reading back. Each rejected the
defect it names when that was put back, 13 in all: a park solid, a park on the
usual plinth, a building marked not solid, a building on a coloured plinth, a
skyline of one tower, a factory missing, a card the wrong size, a building's
windows never banded, a park's lawn smaller than its card, a part below the
ground, a plinth colour read whatever it is, a park's plinth colour not
carried, every plinth drawn in concrete.

Settled in Chromium in 4 checks: the whole catalogue standing on every tile,
one instanced mesh to a recipe and one for the plinths; the seven parks not
solid, their plinths drawn in their own colours; the world laid with all 34 on
it quickly; and flown low through a woodland and over a sports field no crash,
into a terrace or a hotel a crash.

## [1.0.0-alpha.1.62.0] - 2026-11-05

Objects on the ground: buildings drawn as meshes standing on the ground, built
from recipes of simple shapes.

### Added

- **Objects on the ground.** A new kind of placement stands on the ground
  rather than being raised out of it, so a building smaller than the ground's
  sampling is drawn as it is. It stands on the highest ground under its
  footprint over a plinth to the lowest, at the same point of every tile of
  the endless world on that tile's own ground, and is lit and fogged as the
  ground is.
- **Objects are solid.** Any touch on one is a crash, at any speed - a wall
  flown into or a roof come down on. The ground is landed on as before, the
  top of an extrusion included. Something marked as not solid is flown over.
- **Prefabs.** A building is a recipe of boxes, cylinders, cones and wedges,
  merged into one coloured mesh and drawn as one instanced mesh however many
  times it is placed. The recipe is copied into each placement, so a prefab
  changed later leaves a world already built as it was. Two to start with: a
  cottage and a water tower.
- **The builder's tools handle them.** Select picks an object inside its
  footprint and shows `HEADING` and `SCALE` under its name; the gumball moves
  it, turns it and scales it evenly. Erase taking everything takes an object
  whole when a stroke covers its middle, and a stroke putting back gives it
  back.
- **The environment file** carries objects with their recipes, and the schema
  describes a recipe and its parts. A recipe is read whole or refused, naming
  where; a heading and a scale are held to what they may be.

Held in Node by `test/objects.test.js` - every prefab named once under a
category with the footprint its card says, every recipe building into finite
triangles with a colour at every corner, every face wound outward with its
normal its own whatever the shape, a wedge's ridge and a cylinder's top where
they are named, a part standing on its point and turned about its upright,
colours handed on as linear light, a recipe read whole or refused with each
problem named, and copied out of its prefab; an object placed with its recipe
copied in and its figures held, its footprint turned and scaled round its
reach, standing on the highest ground over a plinth to the lowest at its point
of every tile, taken whole by an erase of everything over its middle and given
back by a put-back, the last to reach it deciding, `obstacleTop` reading the
highest solid top and passing a park, and no ground changed by it; Select
picking it over the hill it stands on, its outline its footprint, the gumball
moving, turning and scaling it inside its bounds, and its panel; the file and
the schema; and the aircraft, the tiles and the mesh as their source says.
Each rejected the defect it names when that was put back, 55 in all: a face
left wound inward, a turned face's normal not its own length, a part not
turned, a part stood off its point, a colour handed on as sRGB, a recipe read
with a field it does not have, a part out of reach read, a ridge on a box
read, too many parts read, the cottage's card the wrong size, a recipe read
back the one given, a park solid, an object's recipe its prefab's own, a scale
not held, a footprint not turned to the heading, a footprint not scaled, a
footprint feathered, a footprint round its point, not its reach, an erase of
one element taking objects, a weak batch taking an object, a put-back giving
nothing back, an object taken only where a batch takes all of the ground, a
batch taking what was placed after it, an object sunk to the lowest ground,
every tile's object at the middle tile's point, the height not scaled, a park
in the way, the lower of two tops, the inside of a turned footprint read
square, an object drawn as ground, a tile's objects never let go of, the tiles
beside a point not asked, objects stood on ground before it is matched, the
objects drawn without the ground's material, no plinth, a roof landed on, a
roof met only below the clearance, the aircraft never told what stands under
it, an object never picked, the hill picked over the house, no gumball on an
object, an object scaled past its bounds, a square standing up off an object,
an object's arc turning nothing, an object outlined by the contour it falls
through, a picked object's panel empty, a picked object called OBJECT, a
picked object holding nothing, an object read with no prefab, an object's
recipe not read, an object read standing nowhere, an object's scale read
unheld, an object no placement a file has, a single slope drawn as two, a
cylinder never narrowing.

Settled in Chromium in 10 checks: a kept build's objects standing on every one
of the nine tiles drawn; one instanced mesh to a recipe and one for the
plinths, fogged, coloured at their corners; each on the highest ground under
it over a plinth to the lowest; flying down onto the water tower a crash,
flying level into its side a crash where its footprint begins, and flying
clear over it none; the builder reopening on the three; a click picking the
cottage with `SELECTED COTTAGE`, `HEADING`, `SCALE` and its gumball; `SCALE`
typed and accepted drawing it larger; and Erase over the tower's middle taking
it whole and leaving the cottages.

## [1.0.0-alpha.1.61.0] - 2026-11-05

Insert Plane: five planes to fly a built world in, and a start point of the
world's own.

### Added

- **Insert Plane.** The plane tile beside the way out is a tool now, headed
  `INSERT PLANE`. `SELECT PLANE` is a card for each of five planes - a
  trainer, a bush plane, a twin, a jet and a biplane - the chosen one pressed,
  the trainer until another is. `SELECT STARTING POINT` writes the start point
  out as `AT X`, `AT Z`, `HEADING` and its height above the ground, in feet or
  metres as the settings read altitude, with `CLEAR` under it.
- **Pre-built planes.** Each of the five is drawn by code from boxes,
  cylinders and cones, as the trainer always was, and flies on its own
  figures: the speed it stalls below, the speed it cruises at, its top speed,
  the arrivals it takes, and how quickly it answers the controls. The chase
  view stands back from each by its size.
- **A start point for a world.** With Insert Plane live, a click on the ground
  puts the start point there, and a second click moves it. It is drawn as a
  green disc with an arrow along its heading, and the knob at the arrow's end
  is dragged round to turn it. A flight on the world opens over it, on its
  heading, at its height above the ground there, at the settings' airspeed,
  climb and throttle; a takeoff opens on the strip nearest it.
- **The environment file** carries `start` and `plane`, both optional, and
  the schema names them.
- **The control list** carries `Click (Insert plane) - Put the Start Point
  There` and `Drag (Insert plane) - Turn the Start Point by Its Knob`.

### Changed

- While a world with a start point is flown, `START HEADING` and `START
  ALTITUDE` are held on the settings, drawn faded with the note "set by this
  environment".
- The plane and the start point are kept with a build on the way out, and the
  builder reopens on them.
- A preset world, and every game mode, flies the trainer from where every
  world starts.

Held in Node by `test/insert-plane.test.js` - the five planes and their order,
the trainer the old model part for part, every part a shape with a size, a
place, a turn and a colour, a plane's span and length its recipe's own, the
trainer on the figures the flight model and the crash rules were tuned at,
every plane's figures hanging together and flying as its card says, every
plane leaving the ground inside BASIC RUNWAY from a standstill above its
stall, the opening throttle asking none for less than its stall, the chase
scaled by size, the handling a bounded share of the pilot's sensitivity, the
aircraft building and flying a plane and keeping a host's model; the start
point held to the world, the compass and its heights, placed again keeping its
heading and height, written out in either unit and read back without drift,
flown over at its height above the ground, a takeoff left on its strip, and
its knob along its heading; the session placing, moving, turning, writing and
clearing it and choosing a plane, neither changed off a canvas or under a
question, both saved, kept on the way out and counted a build a load would
take, and a canvas opening with them; the panel's sections, cards, rows,
hint and `CLEAR`; the editor keeping the flight with a build and letting it go
with another world; the file writing, reading, holding and refusing them; the
held settings rows; the marker drawn with its knob only when asked; and the
page's wiring - by `test/build-tools.test.js` and `test/controls-help.test.js`
for the tool and its rows. Each rejected the defect it names when that was put
back, 71 in all: the trainer flown on another figure, the twin asked for less
than its stall at the opening throttle, the bush plane stalling no slower than
the trainer, an unknown plane answered by nothing, the chase never scaled, the
handling unbounded, the trainer's nose turned the new way, a plane longer than
it says, a heading not read round the compass, a start point off the world, a
height not held to its range, a moved start point losing its heading, the
height measured from the sea, a takeoff moved off its strip, a height in
metres drifting a rounding at a time, the knob pointing the other way, a
height in metres labelled feet, the flight changed under a question, the saved
start point the canvas's own, the plane not saved with the world, the way out
without the world's flight, a start point not a change a load would take, a
canvas opened without its flight, the plane chosen again a change, a turn to
the same heading a turn, the built world reopened without its flight, a file
loaded over the canvas without its flight, the chosen card never pressed,
CLEAR pressable with nothing to take, the hint left over the rows, the height
in feet whatever the settings read, the start section declaring no mode type,
another world keeping the flight, a start point alone no build, the plane
flown on a world the editor is not on, the build let go of keeping its plane,
a kept flight taken however it reads, a plane the simulator does not have
read, a start point with a field it does not have read, the start point not
written, the start point read back unheld, a held row stepped, a held row
typed into, a held row not drawn locked, a held row saying nothing of why, a
figure left being typed into a held row, the plane's stall never flown, the
plane's handling ignored, a host's own model swapped, the chase distance never
set, a mode flown from the world's start point, the plane swapped on every
refresh, the chase left where the trainer had it, the start rows never held, a
takeoff on the strip the world searched for, the knob not taken before
anything else, a click with Insert Plane placing nothing, the rows read in
feet whatever they were drawn in, CLEAR taking nothing, the knob offered with
any tool, the canvas reopened without its flight, a build kept with only its
flight changed no new world, the knob dragged turning nothing, a card choosing
no plane, the build kept without its flight, the loaded world kept without its
flight, the knob drawn when not asked for, the start point's help row missing,
Insert Plane not built, the start point placed by any insert, the held knob
not lit.

Settled in Chromium in 29 checks: a flight opening in the trainer;
Insert Plane on the palette, its panel, its five cards with the trainer
pressed, and the hint and an unpressable `CLEAR` with no start point; a click
putting the start point down with its rows written in feet, its knob drawn, a
second click moving it, the knob dragged turning it without moving the camera,
a typed heading turning it, the height in metres with the settings in metres;
a card choosing the jet; `CLEAR` taking it and a click putting it back; the
knob not offered with another tool live; the way out keeping both; the flight
flown in the jet on its figures, model and chase, opening over the start
point on its heading at its height above the ground there with the aircraft
put there, and the two start rows held and refusing a step; the builder
reopening on both and the file saved carrying both; a preset after flying the
trainer from the middle of the world with nothing held; that file loaded
flying the jet from its start point; and on a phone the five cards inside the
dock.

## [1.0.0-alpha.1.60.0] - 2026-11-05

A built world saved to a file and loaded back, from the builder and from the
settings.

### Added

- **Save and load in the builder.** `SAVE / LOAD` across the foot of the
  palette is a tool now. Its panel names the world - the environment's own
  name until one is typed - over `LOAD ENVIRONMENT…` and `SAVE ENVIRONMENT…`.
  A save writes what is built on the canvas to `<name>.pilot-matter.json`,
  through the browser's save dialog where there is one and as a download
  elsewhere. A load opens the file's world as the canvas; with something
  built there, `REPLACE THE BUILT WORLD` asks first, with `YES` and `CANCEL`.
  What each answer came to - saved, loaded, or why a file was refused - is
  written under it until the next.
- **Save and load from Settings.** The settings' worlds end with `LOAD
  ENVIRONMENT…` and `SAVE ENVIRONMENT…`, from the title screen and the pause
  menu. A world loaded joins the list under its own name, saying what it was
  built on, and is chosen and flown; the browser keeps it, chosen if it was,
  across a reload. A save writes the world the settings would fly. Neither row
  is offered while a game mode runs.

### Changed

- A preset chosen over a loaded world is that preset as it is - even the one
  the world was built on.
- A row on a menu draws its note again when the note changes, so a file row
  can say what it came to, and a refusal is drawn in amber.

Held in Node by `test/save-load.test.js` - the last world a file brought kept
as the file's text and read back through the format, a kept world that no
longer reads and a storage too full to keep one, the file rows under the
worlds and the loaded world after them, the rows gone while a game mode runs,
the loaded choice held beside a preset environment and kept only while the
world is, chosen by its row and let go of by a preset - even its own - a world
built on Blank Canvas leaving the environment alone, a file row saying what it
came to, the editor letting go of a kept world whole, `REPLACE THE BUILT WORLD`
with `YES` and `CANCEL` and when it is asked, a load refused off a canvas or
over an edit, a load opening the file's world in the canvas's place with SAVE
/ LOAD still live, what a save writes read back the same world, the name and
the status, and SAVE / LOAD's panel - `test/menu.test.js` - a note drawn
again and a refusal marked - and `test/page.test.js`, which holds the wiring:
the world read before the settings and kept on the editor before the first
ground, the panel put on its worlds as it opens, the file rows and the loaded
world worked before a world is applied, a file refused before anything is
kept, the settings' save of the world they fly, the builder's answers and the
question's `YES` opening the dialog, each question's own buttons, the outcome
said, and the dock's line of text and its status. Each rejected the defect it
names when that was put back, 42 in all: the loaded choice never read
back or chosen with no world kept, the loaded world never listed, the file
rows drawn during a game mode, a preset over the loaded world its own preset
still, the loaded world chosen again as a change, its preset not held beside
it, the choice not stored, the preset under it marked flown too, a file row's
outcome never said or a refusal not marked, a file row answering nothing, the
loaded choice kept with no world, a kept world taken however it reads, a world
said kept with nowhere to keep it, its note not saying its base, the question
asked with a `NO`, its `YES` settling an edit, its `NO` going to the file, a
load over a build never asking, the world's rows not counted a build, a load
over an edit in hand, a load leaving SAVE / LOAD or losing its name, a save
without the world's rows, save drawn before load, no name offered, a status
not read out or a refusal not marked, the name overwritten while typed, a
preset over the loaded world keeping its build, a build kept from the builder
leaving the file chosen, every confirm drawn with the same buttons, the file
rows drawn among the options, the settings saving the preset over a kept
build, the file rows offered in a game mode, `YES` on the question opening no
file, the loaded world never kept on the editor at startup, the editor letting
go of the world and not of the choice, a note never drawn again, a refused row
never marked, and a refusal drawn like any note.

Settled in Chromium in 23 checks: `SAVE / LOAD` on the palette; choosing it
with an edit in hand asking `ACCEPT EDITS` and `YES` opening the files; its
panel headed and ordered as the art has it; a save downloaded under the name
typed, said under it; a load over a build asking `REPLACE THE BUILT WORLD`
with `YES` and `CANCEL` only, and `CANCEL` opening no dialog; a file that is
not JSON refused, saying why; a load over nothing opening the dialog at once
and the file's world becoming the canvas, listed by the settings and kept on
the way out as the world flown; the browser's save dialog offered the world's
name, and closed said as `not saved`; the settings' rows, a refused file
there, a world loaded joining the list chosen with its mountain standing where
it was built, kept chosen and flown across a reload, saved under its name, let
go of by its own preset, and the rows gone while a game mode runs; and on a
phone the answers in view under the palette, a tap saving.

## [1.0.0-alpha.1.59.0] - 2026-11-05

The ground the builder's new tools stand on: what each section does declared
as a mode type, the palette laid out for the art's three later tiles, and a
built world written as one JSON file and read back.

### Added

- **Mode types.** What a tool's section does is declared as a verb, a kind
  and a subject - `Insert asset<runway>`, `Insert config<flight:start-point>`,
  `Load data<file>` - and written and read back in that form. Insert Runway
  places a template because it is declared `Insert asset<runway>`; Insert
  City, Insert Plane and `SAVE / LOAD` are declared with theirs.
- **The environment file.** A built world can be written as one JSON file -
  the environment it was built on, that environment's own elements as kept,
  and the placements committed over them - and read back whole. A file that
  is not one, or was saved by a newer version, or names an environment or a
  placement the builder does not know, is refused with every problem listed
  and the first named; every range a file sets is held to its bounds. Its
  schema is `schemas/environment.schema.json`, JSON Schema 2020-12.
- Insert City's and Insert Plane's marks, copied from the palette's art.

### Changed

- **The palette redrawn.** The tools are the tour's twelve and the art's
  later three in the art's order - Insert City beside Extrude, Insert Plane
  beside the way out, and a `SAVE / LOAD` bar across the foot, set in the
  page's type - each drawn once it works. The way out's mark is the art's
  re-export, the same tick.
- On a narrow screen the palette is three tiles across rather than two, so
  every tile stands above the dock, and the dock never reaches up past the
  palette's foot.

### Fixed

- On a short phone the dock covered the foot of the palette, the way out
  among it.

Held in Node by `test/mode-types.test.js` - a mode type written and read back,
anything else refused, a declaration that is none refused when it is made and
one that is frozen - `test/build-tools.test.js` - the tools in the art's order,
the bar after the way out and the only tile with no mark, the later three
declared and not yet built, every section that inserts, loads or saves
declared, and Insert Runway's template read off its declaration -
`test/environment-file.test.js` - a world with every kind of placement written
and read back the world it was on every canvas, the document's fields, what a
footprint settled never kept, a world's name and its file's, ranges held and
none added, shades held, thirty-two broken files refused with their first
problem named, every problem listed, a read that never throws, a file too
large refused unread, and the schema held to the module field by field and by
a validator over every hand-made document - `test/build-art.test.js`, and
`test/page.test.js`, which holds the bar, the palette three across and the
dock under it. Each rejected the defect it names when that was put back,
34 in all: a verb written in lower case, any subject at all, a declaration that is none taken or left open
to rewriting, a subject asked about and not looked at, every asset insert
taken for a template, Insert Runway declared to insert something else, the
bar drawn as a mark or in one column, a mark asked for the bar, every tool a
bar, a later tool drawn before it works, the palette drawn from the built list
whatever it is handed, two across on a phone, the dock up over the palette, the
control list over it, Insert City's mark off the copy list, a later mark on no
tile, another format or a newer version read, a field the format has not
taken, an environment the builder does not offer taken, a range read past its
bounds, ranges left out filled in, a region that is no region taken, a group
inside a group, what a footprint settled kept, half a file read, a file of any
size parsed, a shade past what a shade may be, a row's stray field taken, a
row's own id lost, and the schema without Blank Canvas or taking a field the
module refuses.

Settled in Chromium in 28 checks: at 1280x800, 390x844 and 375x548, today's
palette the twelve with the way out clear of the dock, and every tile the art
draws in its order, the bar under every tile across every column reading
`SAVE / LOAD` with no mark, Insert City and Insert Plane drawn with their
marks, Insert Plane left of the way out on its row, and the whole palette
above the control list on a desktop and above the dock, three across, on a
phone; Insert Runway placing a template at a click; a world built with every
kind of placement kept, written as one file of 7765 characters and read back
the world it was, the ground drawn from both the same, saved as
`sample-valley.pilot-matter.json`; and the schema served beside the page as
JSON.

## [1.0.0-alpha.1.58.0] - 2026-11-05

The dock's rows patched: a fraction moves a tenth at a press, a figure's field
carries an up and a down of the panel's own, and only a switch or a choice
keeps the marks either side.

### Added

- **The dock's own spin buttons.** A field holding a figure carries an up and
  a down inside its right edge, a press each, ten with `Shift` - shown under
  the pointer or while the field has the focus, and always on a touch screen.
  `↑` and `↓` in the field are a press, ten with `Shift`, and `Page Up` and
  `Page Down` always ten. The wheel over a focused field lets go of it rather
  than moving the figure.
- A switch's or a choice's reading is a box that steps it on when clicked,
  round from its last value to its first.

### Changed

- **Fractions step a tenth.** A range from 0 to 1 that is not read as a
  percentage - a mountain's girth, a river's windiness, a cover's density -
  moves a tenth at a press rather than a fiftieth, on the dock and in the
  element editor alike, and is still written and typed to the hundredth.
  Ranges read as percentages step in points as they did.
- **Marks on switches and choices only.** A row holding a figure is its label
  and its field, with no `‹ ›`; a switch, a choice and the camera's nudges keep
  theirs. The readings stand in one column whatever kind each row is.

### Fixed

- The browser's spinner on a dock field moved it by 1 whatever the row
  allowed, so a girth of 0 to 1 went to 2 and was refused; it ignored `Shift`,
  and on a phone was not drawn at all. It is taken off for the panel's own.
- The arrow keys in a dock field never reached the panel: the page's key
  listener stopped them on their way down, leaving the browser's step by 1 to
  happen. The page now hands a field's keys to the dock.

Held in Node by `test/element-editor.test.js` - a fraction stepped a tenth and
written to the hundredth, a percentage and a range with its own step left as
they were, every fraction the registry declares stepped a tenth, and a walk
down and back inside the bounds the number it started as - `test/templates.test.js`
- a coarse press on a fraction carried to the end it points at -
`test/properties-panel.test.js` - a switch's box turning it either way and a
choice's going round, a list of one going nowhere - and `test/page.test.js`,
which holds the field and its up and down, the marks on switches and choices
only, the box's click, the key table and its handing over, the wheel, and the
styles that take the browser's spinner off and show the panel's. Each rejected
the defect it names when that was put back, 29 in all: a fraction stepped
by its fiftieth or a fifth, a percentage stepped as a fraction, a range, a
stepped row, a move or a reading rounded to its press, a field held to the
browser's step or with no bounds, no up and down or one in the tab order, the
marks back beside a figure, an arrow coarse, the browser's step left to happen
too, `Shift` ignored, a stepped figure not written into its field, the keys
never handed to the dock, the wheel left to move a focused figure, the
browser's spinner left on or drawn in Chromium, the up and down always drawn
under a mouse or hidden from a finger, a field out of the column, a switch's
box stepping nothing or only on, a choice's stopping at the end, a list of one
gone round, a held row's box still pressed, and the marks taken off a switch.

Settled in Chromium in 19 checks: on a mountain in hand, every figure a field
with its own up and down and no marks, every switch its marks and a box, and
the readings in one column; the girth field's bounds 0 to 1; the up and down
hidden at rest and shown under the pointer; girth up a tenth, with `Shift` to
1, and down a tenth; 0.25 typed and stepped to 0.35; `↑` a press kept in the
focused field, `Shift`+`↓` and `Page Up` coarse; the wheel moving nothing; a
height stepped by its fiftieth; a switch's box turning it and back, its mark
stopping at on; Free Paint's `BLEND` going round; and on a phone the up and
down always shown, 22 pixels wide, a tap moving girth a tenth.

## [1.0.0-alpha.1.57.0] - 2026-11-05

The first of the builder's polish: the view turned with the right button from
any tool, `CANCEL` on both of the builder's questions, and saturated paint no
longer seen through fog that has taken everything around it.

### Added

- **Turn with the right button.** A right drag turns the view over a canvas
  whatever tool is live, Select included, so a drawing tool no longer has to
  be put down to look round what it is drawing; while it is held the tool waits
  rather than changing, as it does for a pan. A right press turns nothing until
  it has travelled further than a click, and one let go of before then is still
  the right click that opens `DESELECT` on the selection. `Shift` and a right
  drag still pans.
- **`CANCEL` on the confirms.** `ACCEPT EDITS` and `SAVE AND EXIT MODE` carry
  `CANCEL` after `YES` and `NO`: the answer `Esc` and a press off the panel
  already gave, now on screen, changing nothing - the edit still in hand, the
  tool the one it was, the canvas open. It is outlined rather than filled, and
  on a screen too narrow for three across it wraps to a line of its own.

### Changed

- The builder's control list reads `Drag (Select) or Right Drag - Orbit`, and
  the controls page and both cheat sheets with it.
- A right click on a canvas is read when the right button is let go of rather
  than off the browser's menu event, which some systems send at the press,
  before a right drag has begun to turn.
- A press made while a stroke or a lasso drag is in hand - a second finger -
  starts nothing.

### Fixed

- Ground painted a saturated colour - pure cyan or blue - showed in its own
  colour through fog that had taken everything around it, however far off it
  was. No colour was out of range: with antialiasing on, a pixel the edge of a
  triangle crosses is shaded at its middle, which can lie outside the triangle,
  and there the colour is carried on past the triangle's corners. Far off the
  ground is nearly edge-on, so a channel the paint held near 0 came out below
  it, and the frame's colour encoding turned that into a channel written as 0
  after the fog was mixed in. The ground's shader now holds the colour to 0
  and 1 before it is lit, for the flight's ground and the Matter API's.

Held in Node by `test/ground-color.test.js` - the shader's colour chunk
replaced by one held to 0 and 1 under three's own two guards and nothing else
touched, a shader without it given back as it was, the edit made at compile
and cached apart, both grounds drawn through it, and every world a flight or a
canvas is drawn on, and the build the patch was measured on, coloured within
0 and 1 - `test/build-camera.test.js` - the right button turning the view from
every tool, and a right press and Select's left press held as clicks until
they travel, never with `shift` - `test/build-mode.test.js` - the three
answers in their order, and `CANCEL` on either question changing nothing -
and `test/page.test.js` and `test/controls-help.test.js`, which hold the
release that reads a right click, the browser's menu kept off, the confirm's
styles and the list's orbit line in all three documents. Each rejected the
defect it names when that was put back, 29 in all: the colour or a
colour carrying alpha multiplied in unheld, the chunk left as three wrote it,
the vertex-colour guard dropped, the edit never made at compile or cached as
the unedited program, either ground drawn unheld, a generator writing a colour
past 1, the right button turning nothing or only in Select, a right press
turning from its first pixel, a shift press counted a click, the popup opened
off the menu event, the browser's menu let through, a right click opening
nothing, a right drag that travelled opening the popup, a right click putting
the tool away and back, a right drag never taking the view from the tool, a
press during a stroke starting something, the popup opened under a drag, the
orbit line stale on the controls page or in the markdown cheat sheet,
`CANCEL` not drawn, put first, answering `NO`, filled like `NO`, the three
running off a narrow card, and `CANCEL`'s edge drawn over the cursor.

Settled in Chromium in 22 checks: painted cyan and blue 8000 units off fogged
exactly as the wall beside them, and 2500 off still showing as a fogged cyan;
a right drag turning the view in Grass with no stroke laid and the tool
suspended only while it is held, and in Select; a right drag over the
selection opening nothing and a right click on it opening `DESELECT`, one off
it nothing; `Shift` and a right drag panning; a right press during a stroke
turning nothing; and at 1280x800, 390x844 and 320x640, `YES`, `NO` and `CANCEL`
in their order inside the card, on one row or `CANCEL` wrapped below, the
arrows walking to it, and `CANCEL` on `ACCEPT EDITS` keeping the mountain in
hand and the tool it was.

## [1.0.0-alpha.1.56.0] - 2026-11-05

The interactive build mode finished: strokes auto accept keeps joined where
nothing changed between them, a paused flight put back over ground built under
it, and the builder's control list carried into the docs.

### Added

- **Auto accept merges.** A stroke auto accept keeps is joined to the one it
  kept just before - the same element, configuration and clip, with nothing
  committed between - its region added to that one's, so the strokes a batch
  accepted by hand would have been are still one placement and a new one
  starts only where the pilot changed something. A mountain, a runway and an
  extrusion are never joined.
- **Re-seat the aircraft.** A world kept from the pause menu goes back to the
  paused flight rather than starting it again: the aircraft is put back over
  the new ground before a frame is flown - on it if it was on the ground, and
  in the air left where it was while the new ground clears it with room to
  spare, otherwise lifted to the height it had over the old ground - so a
  mountain built where it was parked is not a crash on resume.
- **The builder's control list in the docs.** The controls page and both cheat
  sheets carry the canvas's list line by line, input and action, held to the
  list the canvas draws.

### Fixed

- While a canvas was open the aircraft went on being updated against the
  canvas's ground, so something built where it was paused set it down on top
  of it. It is not flown or measured while a canvas is open.

Held in Node by `test/auto-accept.test.js` - two strokes kept in a row one
placement covering both and drawing the ground a batch accepted by hand draws,
a changed stroke kept apart and the next joined to it, a batch accepted by
hand closed, a tool change joining the same element and never another, a
different clip, mountains and extrusions kept apart, the way out joining, and
a pick kept by a tool change starting no run - `test/crash.test.js` - the
aircraft lifted to its height over the old ground, given the headroom at
least, left where the new ground still clears it, kept on the ground it is on,
and nothing moved by a height or a ground that is not a number - and
`test/controls-help.test.js`, which holds the controls page and both cheat
sheets to the list line by line, with `test/page.test.js`. Each rejected the
defect it names when that was put back, 31 in all: among them a kept
stroke never joined or joined to whatever came before, a batch accepted by
hand left open, anything kept starting a run, any tool's draft joined, a
stroke with another configuration or clip joined, a joined stroke not added
or left in hand, the way out, a tool change or drawing again never joining, a
canvas begun mid-run, an aircraft never lifted or treated as flying on the
ground, no headroom, the height over the old ground forgotten, a ground that is
not a number moving it, the old ground measured as the new, the aircraft not
told of the new ground, a changed world starting the flight again, the
aircraft left inside the hill or flown over a canvas, the re-seat reading the
sea's level, a line's halves swapped, a binding renamed or added on the canvas
and not in the docs, and a line left off, out of order or stale in each
document. One more changed nothing:
another tool's draft joined, because only a stroke tool's batch is ever kept as
one to join and each element is drawn by one tool - so that check was taken
out.
Settled in Chromium in 7 checks: two water strokes kept in a row one placement
and one stepped down kept apart; a flight paused, a 1200-high block built
under the aircraft and kept, and the flight back where it was rather than
started again, lifted to the height it had over the old ground and flying on
over the block when resumed; and the controls page and the cheat sheet page
showing the list as the canvas does.

## [1.0.0-alpha.1.55.0] - 2026-11-05

The builder's own settings - a third settings screen, reached from the builder
and from the game's settings - and auto accept, its first rows.

### Added

- **Builder settings.** `BUILDER SETTINGS` is a screen of the builder's own
  preferences, made the way the game's two settings screens are and stored
  under a key of its own: `AUTO ACCEPT` - `ALL`, `WHEN DRAWING AGAIN`,
  `WHEN LEAVING` and `WHEN CHANGING TOOL` - and `VIEW` - `CAMERA SPEED`,
  `SLOW`, `NORMAL` or `FAST` - then `RESET TO DEFAULTS` and `BACK`. A builder
  setting changes how the editor behaves and never what it builds: nothing that
  generates ground reads one, and the same placements build the same world
  whatever was set.
- **From the builder.** A gear at the right of the palette's band, beside the
  chevrons, and `O` inside the builder open the screen. Over a canvas it is
  modal and suspends the live tool as a held pan does: whatever is being
  dragged ends, nothing is kept or dropped, and closing it gives back the same
  draft on the same tool. A setting changed there applies from the next press.
- **From Settings.** A `BUILDER SETTINGS` row, under a `BUILDER` heading of its
  own last before `BACK` on the game's settings, opens the same screen in the
  panel's place; its `BACK` returns there, on that row. It stays while a game
  mode is played.
- **Auto accept.** With `WHEN DRAWING AGAIN` on, the next press that draws - a
  stroke begun, a mountain dropped, a runway placed, a shape begun over a
  lifted extrusion - keeps the draft in hand and starts a new one; nothing is
  kept when a stroke is let go of, so the stroke just drawn can still be
  changed or cancelled, and a pan between two strokes keeps nothing. With
  `WHEN LEAVING` on, the way out keeps the draft and asks only `SAVE AND EXIT
  MODE`, and the accept tool is named for that question. With `WHEN CHANGING
  TOOL` on, another tool keeps the draft without asking. `ALL` holds the three
  on.
- **Camera speed.** `CAMERA SPEED` scales the orbit, the pan and the wheel's
  zoom over a canvas together.
- **The control list** carries `O - Builder Settings`.

### Changed

- The game's settings end on a `BUILDER` group holding `BUILDER SETTINGS` and
  `BACK`.
- A mark the art has none of is drawn in the repository and named beside the
  copy step's list, which leaves it where it is.

Held in Node by the new `test/builder-settings.test.js` - the rows under their
headings in the plan's order, how each reads, every value kept under the
builder's own key and read back, the defaults where nothing was stored or a
storage fails and one stranger value costing the others nothing, `ALL`
holding the moments on and giving them back, the reset, where the screen was
opened from and where `BACK` goes, the row on the game's settings, nothing that
builds ground reading a builder setting, and the same strokes building the
same ground under every row - and the new `test/auto-accept.test.js`: the
moments and `ALL` over them, a release keeping nothing and the next press
keeping the stroke, the next stroke folding in with the moment off, a pan
keeping nothing, a mountain, a runway and a lifted extrusion kept by a press
and an extrusion being drawn or at its surfaces not, nothing kept for the
lasso, a pick, an armed dropper or a question, the way out asking only whether
to save, another tool keeping the draft, and the screen over a canvas
suspending the tool and giving back the same draft - with `test/page.test.js`,
`test/settings.test.js`, `test/controls-help.test.js` and
`test/build-art.test.js`. Each rejected the defect it names when that was put
back, 64 in all: among them the settings stored under the game's key, a
stored value taken unchecked, a write to nothing reported kept, the moments
never held or `ALL` holding itself, a held moment reading what it was left on
or stepping, the screen opened from anywhere or over itself, the reset not put
back or not written, `ALL` folded into the moments, `FAST` not twice as fast,
the game's row missing or leaving the panel open, `BACK` drawn under the
options, leaving keeping the draft always or never, the accept tool naming a
question it will not ask, another tool always or never asking, a tool chosen
or a pan held under the screen, the screen suspending under a question or
twice or never letting go, a canvas begun under it, a moment on for anything
truthy or one there is not, drawing again whatever the setting, under a
question or a pan or with the dropper armed, a stroke, a mountain or a runway
not drawing again, an extrusion kept at any stage or at its surfaces, a press
never drawing again or a shift-click keeping the draft, a kept draft left
undrawn, the screen suspending nothing or dropping a shape drawn a click at a
time or leaving a move key held, `BACK` leaving the tool suspended or
returning to the top of the game's settings, `O` doing nothing, the screen not
modal, the settings never reaching the session or not in force at start, the
camera at its own speed, no gear, the screen or the game's row never drawn,
the gear left on a folded palette, the screen under the palette, the list not
naming `O`, and the gear left to a sync to delete.
Settled in Chromium in 15 checks across a desktop and a phone: the game's
settings carrying `BUILDER SETTINGS` last before `BACK` and opening the screen
in their place; a box kept under the builder's key and `BACK` returning to the
row; the gear on the band; a stroke let go of still the draft; the gear
suspending Grass with a press behind the screen reaching nothing and `Esc`
giving back the same draft; the next stroke keeping the first; `O` and `ALL`
holding the moments on; a held moment not stepping; `O` closing it with
nothing kept; another tool keeping the draft; the accept tool asking only
`SAVE AND EXIT MODE`; `FAST` orbiting twice as far; the reset; the settings
outliving the page; and a finger on the gear.

## [1.0.0-alpha.1.54.0] - 2026-11-05

Extrusion surfaces chosen by clicking them, both settled into the ground they
stand on, the camera reachable from inside any tool, and every row a tool's
placement shows held to changing the ground.

### Added

- **Extrusion surfaces.** At an extrusion's surfaces, a click on the top or
  the wall points the panel at that surface's colour and `BLEND`, and outlines
  it in red - the top round its rim, the wall at its foot and its head; a
  click off the extrusion points it at all three again. Which surface a point
  is reads off the footprint's weight there, as the element paints them, so
  nothing in the ground is selected.
- **`BACK`** beside `APPLY` at the surfaces: back at extruding with the
  surfaces as they stood on the way in, where `APPLY` keeps what was changed.
  `ACCEPT` and `CANCEL` wait while the surfaces are open.
- **An eye dropper on each surface's colour row**, filling that row with the
  colour of the ground where the next click lands.
- **`BLEND` on an extrusion**, `TINT` by default: each surface takes its
  colour's hue at the lightness of the ground it stands on, as paint does, so
  a wall shades down a hillside the way the hillside does and fades to the
  ground's own colour at its foot. `NORMAL` lays the two colours as they are.
- **The camera from inside a tool.** A `Shift` and right-button pan held with
  any tool but Select suspends the tool rather than changing it: the cursor
  grabs, the brush and a runway's outline are put away, no tool is chosen
  under it, and letting go puts the tool back as it was - a shape drawn a
  click at a time still being drawn, a stroke still pending, nothing
  committed or asked about.
- **The control list** carries `Click (Extrude) - Choose the Top or the Wall to
  Colour`.

### Changed

- An extrusion's top and wall are tinted to their ground by default; an
  extrusion built before this one is drawn tinted too, its colours' hue kept.
- Free Paint's eye dropper and an extrusion's share one dropper, which says
  which colour it fills.

Held in Node by the new `test/surfaces.test.js` - the two surfaces and which
one a point is, the panel narrowed to the surface clicked and widened again
off it, a surface chosen only at the surfaces and forgotten on the way out,
`BACK` putting back what `APPLY` keeps, `ACCEPT` and `CANCEL` waiting, the
dropper filling the row it was pressed on and put down by a surface chosen or
the surfaces left, Free Paint's still filling the brush, a surface's edge
traced at the weights a click reads it at, both surfaces tinted to their
ground's lightness and the wall faded at its foot, `NORMAL` laid as it is, a
pan held from inside a tool that suspends it and puts it back with the draft,
the shape half drawn and the selection untouched, and Select's camera and a
question never overridden - and the new `test/derived-ranges.test.js`, which
steps every row a tool's placement shows both ways and holds it to changing
the ground, a switch's bounds judged with the switch on - with
`test/extrude.test.js`, `test/page.test.js` and `test/controls-help.test.js`.
Each rejected the defect it names when that was put back, 53 in all:
among them the top short of the whole footprint, off the extrusion read as the
wall, a surface's rows without the blend, a surface chosen at any stage or one
it does not have, the surfaces remembering nothing on the way in or not
their blend, an extrusion begun without its values, `BACK` keeping what was
changed or staying at the surfaces, `BACK` not offered, the panel not
narrowed, the dropper not offered at the surfaces or filling the brush or any
row named, left armed by a surface chosen or by `APPLY`, pressed on every row
or hidden, the wall outlined at its foot alone, the top traced on the corners
and broken, a click at the surfaces doing nothing or always the top, the
outline never drawn or traced every frame, the dropper's row not handed on,
the surfaces laid as they are at `TINT` or tinted at `NORMAL`, `NORMAL` the
default, the wall tinted the top's colour, a pan not held, Select's camera or
a question overridden, a tool chosen under a held pan, the pan never let go,
the brush or a runway shown under a pan, a polyline reaching to a panning
pointer, a pan dropping the shape half drawn, and what a footprint settles or
ignores, or a dropped mountain's count, shown on the panel. One more changed
nothing: the surfaces remembered from the draft's own values rather than read
through the element, because an extrusion holds every value from the moment
it is begun - so the reading through the element was taken out, and an
extrusion begun without its values is a defect held instead.
Settled in Chromium in 10 checks across a desktop and a phone: a pan held with
a polyline half drawn, grabbing and moving the view, and let go with the
polyline still being drawn and nothing committed; a lifted top at its
colour's hue and its ground's own lightness, shaded rather than one grey;
`TOP COLOR`, `WALL COLOR` and `BLEND` under `APPLY` and `BACK`, the top
clicked and outlined; the wall clicked and outlined at its foot and head; the
wall's dropper taking the ground's colour; `BACK` putting the wall back;
`APPLY` keeping a blue top at its ground's lightness; `ACCEPT`; and a
finger's tap on the top.

## [1.0.0-alpha.1.53.0] - 2026-11-05

Extrude: shapes drawn on the ground, or the selection, levelled and raised in
stages, the shapes it draws being the lasso's from one vocabulary - and the
airports, laid out from strips, aprons and buildings.

### Added

- **Extrude.** `EXTRUDE` joins the palette, and with it all twelve tools. Its
  panel, `EXTRUDE SHAPE`, is seven shapes - Rectangle, Circle, Triangle,
  Polygon, Star, Polyline and Polycurve - cut from the artwork's panel, the
  chosen one's own fields, and one button whose label and whether it can be
  pressed are read off the stage. Drawing, it is `EXTRUDE`, greyed until the
  region covers some ground; extruding, `EDIT EXTRUSION`; at the surfaces,
  `APPLY`.
- **An extrusion.** `extrude` joins the element registry, applied beside the
  town and before snow: a region levelled to the mean of the ground it covers
  on each tile and raised by `height`, from -400 to 1200, flat on top at a
  `flatten` of 1, its top painted `topColor` and the band at its edge, where
  the height eases back down, `wallColor`. Pulled up with the gumball's blue
  arrow, it is shown on the overlay - its outline on the ground and at the
  height reached - and the ground drawn once, when it is let go.
- **Sum of shapes.** Shapes drawn before `EXTRUDE` are one region, filled red
  over the canvas and not yet ground: `Shift` at a shape's press adds it,
  `Alt` cuts it out, and two that overlap lift as one block. Picking another
  shape keeps what was drawn; picking one with an extrusion lifted keeps it,
  asking nothing.
- **Extrude a selection.** With a selection live, the selection is the region,
  drawn solid red while Extrude is the tool, so `EXTRUDE` is ready on arrival,
  and a shape is drawn within it.
- **The airports.** `BASIC AIRPORT` and `COMMERCIAL AIRPORT` join Insert
  Runway's cards: a strip, an apron painted in its grey beside it, and
  buildings beyond the apron, each kept at its distance from the paving as the
  strip widens, the whole held on the canvas and picked as one by any part of
  it.
- **The control list** carries `Drag (Extrude) - Draw a Shape to Lift, or
  Within the Selection`, `Shift+Drag (Extrude) - Add a Shape to the Region` and
  `Alt+Drag (Extrude) - Cut a Shape From the Region`.

### Changed

- **Shape vocabulary.** The shapes a pointer draws on the ground are written
  once, in `js/shapes.js`, and a mode declares which it offers under its own
  names and art: the lasso all ten, as before, and Extrude seven.
- An airport placed far out is held on the canvas by its farthest lot, not by
  its strip alone.

Held in Node by the new `test/extrude.test.js` - the ten shapes, the lasso's
ten and Extrude's seven as shapes of the one vocabulary, a shape the same
region whichever mode draws it, Extrude's tiles and their art, the element in
the registry and the pipeline, an extrusion levelled and raised without a
footprint and with one - flat at its ground's mean plus its height, walled at
its edge, nothing outside - a pit, an extrusion part erased, the mean and edge
settlers, the button through the stages, a region drawn and not yet ground,
summed, cut and refused, lifted, its surfaces opened and come back from, a
selection lifted on arrival and drawn within, a shape picked keeping a lifted
extrusion, a shape's fields kept, the blue arrow's lift and its bounds, the
panel at every stage, an extrusion accepted and a drawing cancelled, the
airports' members, a lot kept from the paving as the strip widens and turned
with it, an airport's reach and its hold on the canvas, and a built airport
paved and standing - with `test/page.test.js`, `test/build-art.test.js`,
`test/templates.test.js`, `test/paint.test.js`, `test/build-panel.test.js`,
`test/build-tools.test.js`, `test/controls-help.test.js` and
`test/environment-elements.test.js`. Each rejected the defect it names when
that was put back, fifty in all: among them a curved polygon run open, a
mode's tool keeping its own copy of a shape's fields, a circle that is a box,
an extrusion not levelled or not raised or without a wall, its level not
settled or settled unweighted, the airports waiting still, a lot laid from the
template's middle or not turned with its strip, an airport's reach its strip's
alone, a building not picked as its airport, an extrusion being drawn already
ground, `EXTRUDE` lifting a region that covers nothing, the selection not a
region to lift, a shape drawn into a region already lifted, a shape picked
leaving the extrusion in hand, `EXTRUDE` always pressable, `ACCEPT` before
anything is lifted, the blue arrow lifting nothing or past its bounds, an
answer never greyed, a pull drawn as it goes, the prism never drawn, the
gumball out while drawing, and Extrude's art not copied. One more - the lasso drawing by its own name rather than its shape - cannot be told apart, the lasso offering every shape under the shape's own id.
Settled in Chromium in 14 checks across a desktop and a phone: Extrude on the
palette with all twelve and the way out clear of the list, its seven icons cut
from the art and `EXTRUDE` greyed, a rectangle drawn red and not yet ground, a
circle added and a box cut, `EXTRUDE` lifting it exactly 60 over its ground's
mean with the blue arrow out, a pull previewed and written at the new height on
release, `HEIGHT` typed, the surfaces with a red roof and `APPLY`, `ACCEPT`, a
shape picked keeping a lifted extrusion, a selection drawn red and lifted on
arrival, the two airports offered and a commercial one standing, and a finger's
box lifted.

## [1.0.0-alpha.1.52.0] - 2026-11-05

Erase, and Deselect from anywhere: a stroke that takes elements away -
whatever laid them - and puts them back, water erased to dry ground, a strip
taken whole and only by name, and the selection dropped from any panel or with
a right click on it.

### Added

- **Erase.** `ERASE` joins the palette as the third stroke tool, drawn with
  the paint brush, its panel `TARGET` - `ALL`, or any one element - and
  `STRENGTH`, then `TIP`, `EDGE` and `SIZE`. A batch of strokes writes nothing
  to the ground: when the world is built it is cut out of the placements laid
  before it, a preset's mountain as readily as a stroke laid a minute ago, and
  where one is taken the ground is as it stood before that element ran. It
  cuts nothing laid after it. Below whole strength it thins what it takes.
  Anything a footprint settles - a cover's band, drawn water's line - is
  worked out from the footprint as drawn, so erasing part of a thing leaves
  the rest as it was. `Alt` held at the press of a batch's first stroke makes
  one that puts back what the batches before it took; within a batch, a
  stroke the other way is cut out of it. A stroke is drawn red, or green with
  `Alt`. A batch is picked again with Select by the ground it covered, carries
  the Flat gumball, and is edited by its own rows. `erase` placements are
  accepted by `createEnvironment` like any other, with `config.target`,
  `config.strength` and `config.restore`.
- **Erasing water and runways.** Water taken out of the sea is dry ground,
  even where its ground lies under the sea's level - the sea's line is carried
  only where the sea is left, and its level stays the sea's. A runway is taken
  whole - its record and its grading with it - wherever a stroke reaches it,
  only when `RUNWAY` is the target named, and only a strip that was placed.
- **Deselect from anywhere.** While something is selected, every tool's panel
  carries `DESELECT` among its answers; Mountain, before a drop, shows its
  heading over `DESELECT` alone. A right click on the selection opens a popup
  carrying it at the pointer, shut by a press anywhere off it - which goes no
  further on the canvas - by `Esc`, by a tool change and by a question.
- **The control list** carries `Drag (Erase) - Erase Through a Stroke`,
  `Alt+Drag (Erase) - Put Back What Was Erased` and
  `Right Click - Offer Deselect, on the Selection`.

### Changed

- A strip is lifted clear of the water under it by the line there rather than
  by the sea's level, so one laid over a hole erased in the sea is not lifted
  for water that is not there. Every preset's sea writes its level under every
  strip, so no preset strip moved.

### Fixed

- A placed runway template was laid on every tile of a flown world rather than
  on the middle one; it comes off the others now, as a runway does.
- The popup shut by a question no longer comes back once the question is
  answered.

Held in Node by the new `test/erase.test.js` - the targets read off the
registry, a batch filled in, what a target reaches and the strip's rule, a
batch inside its selection, resolving and the list left as it was, the cut's
arithmetic, a batch written down, a preset's mountain taken to the ground it
was raised from, grass to the ground's own colour with sand under the same
stroke left, half taken and put back whole or in part, nothing laid after cut,
a put-back batch for the wrong target, part of a stroke of grass erased, a
preset nothing reaches unchanged, the sea erased to dry ground, drawn water
erased, a strip over a dry hole, a strip taken whole, missed and put back, a
template's strip by name, a searched strip never taken, the stream a cut
placement takes, the tool, its panel, its strokes either way, a batch picked
and its gumball, the canvas drawn with a batch in hand, `DESELECT` on every
panel, and the popup opened and shut - with `test/page.test.js`,
`test/paint.test.js`, `test/build-panel.test.js`, `test/build-tools.test.js`,
`test/controls-help.test.js` and `test/properties-panel.test.js`. Each
rejected the defect it names when that was put back, sixty-four in all: among
them `ALL` taking the strip, a searched strip taken, a target taking every
element, a batch reaching past its selection or cutting what came after it,
a put-back batch taken as an erase or handing back what it does not name, a
cut ignored or a preset's placement uncuttable, a footprint settling on what
is left of it, strength not scaling the cut, a strip thinned rather than
taken, an erased hole keeping the sea's line or the sea losing its level, a
drawn body raising it, a strip lifted for a sea erased under it, erasures
resolved before a template is expanded, an alt stroke added to its batch, alt
never read or meaning something to a cover, `DESELECT` the lasso's alone or
carried twice, the popup opening off the selection or after a pan, left open
by a tool change, a question answered or a press on the canvas, and a placed
template laid on every tile. Two more - a drawn body raising the sea's level, and a question leaving the popup open - put back code nothing could reach, which was taken out rather than tested.
Settled in Chromium in 17 checks across a desktop and a phone: Erase on the
palette with the way out still clear of the list, its panel, a stroke drawn in
red taking the preset's mountains under it and nothing outside it, an alt
stroke in green putting back exactly the ground it had taken, `TARGET` changed
to water drawing the mountains back, a batch kept and picked again, a placed
strip left by `ALL` and taken whole by `RUNWAY` at its end, `DESELECT` on six
panels and Mountain's before a drop, the popup at a right click on the
selection and none off it, shut by `Esc` and by a press on the ground, none
after a pan, its `DESELECT` dropping the selection, and a finger's erase
stroke.

## [1.0.0-alpha.1.51.0] - 2026-11-05

Free Paint: a colour laid on the ground and no height, its panel of swatches,
picker, eye dropper and hex field, a brush sized in pixels and laid in world
units, a stroke shown as the region it will cover while it is drawn, and a
blend that keeps the ground's own lightness under the colour.

### Added

- **Free paint.** `paint` joins the element registry: a `color`, an `opacity`
  and a `blend`. It writes a colour and no height, so a stroke of it is the
  ground it was laid on in another colour rather than a decal standing over
  it, and it is the last colour laid, after snow. `FREE PAINT` joins the
  palette as the second stroke tool, beside the cover tool and sharing its
  gestures: the strokes drawn before `ACCEPT` are one batch, the colour,
  opacity and blend changing all of it and the brush only the strokes still to
  come. A `color` range is one flat colour, declared with `color([r, g, b])`.
- **Paint panel.** Free Paint's panel is the artwork's three groups.
  `COLOR SELECTION` is eight swatches, the picker - the greys, then once round
  the hues, in bands at 100, 75, 50 and 25 percent on white - the eye dropper,
  and `HEX INPUT`, which reads the colour out and takes `#RRGGBB` or `#RGB`.
  `BRUSH SELECTION` is `TIP`, round or square, and `EDGE`, hard or soft, under
  a `DEFAULT` card, lit while the brush is the one the tool starts with - hard,
  round and 25 pixels - and putting it back. `BRUSH PROPERTIES` is `OPACITY`,
  read and typed as a percentage, `SIZE` with a slider, and `BLEND`. The eye
  dropper, pressed, makes the next click on the ground take the colour there;
  `Esc` and a tool change put it down. A paint batch picked with Select shows
  its colour, opacity and blend, its colour chosen there the same way.
- **Brush sizing.** The paint brush is sized in screen pixels and laid in
  world units at the scale under the press, so a stroke does not change size
  when the view moves. A round tip sweeps a disc and a square one a square; a
  hard edge eases in across the sampling's two cells and a soft one across
  half the brush's width.
- **Paint blending.** At `TINT`, the default, a stroke takes the colour's hue
  at the ground's own luminance - exactly, with as much of the colour's
  saturation as that lightness can carry - so a painted hillside is still lit
  from the same side; black and white are the ground's own grey. `NORMAL` lays
  the colour as it is. `tintColor` is the W3C compositing spec's Color blend.
- **The control list** carries `Drag (Free paint) - Paint a Stroke` and
  `Click (Free paint) - Take a Colour With the Eye Dropper`.

### Changed

- **Strokes land as they are drawn.** A stroke being drawn, with Free Paint or
  the cover tool, is shown as the region it will cover - worked out on the
  ground in world units from the samples and the stamp at the press's scale -
  rather than as a line the brush's pixels wide through the samples, which
  was the stroke's width only where it was pressed. Free Paint's is in its own
  colour.
- The cover tool's functions serve both stroke tools under new names -
  `strokeValues`, `setStrokeValues`, `strokeRanges` and `strokeHolderFor` -
  and a brush row moved with a batch in hand no longer draws the ground again,
  since it changes only the strokes still to come.
- A range may declare `percent`, read and typed as a percentage, and `slider`,
  drawn with a slider beside its figure. A dock section may carry tiles of its
  own.

Held in Node by the new `test/paint.test.js` - paint in the registry and the
pipeline, a colour range resolved and held, paint moving no ground at a normal
blend, part opacity and none, the tint's luminance exact for every swatch on
grounds from black to white, its hue kept, a grey for a colour with none, a
tinted field keeping its shading where a normal one flattens it, a stroke
colouring only where it reaches, a paint batch picked and the airports still
waiting, the nearest colour, the tool and its brush, the stamp at a scale, a
stroke keeping the size it was laid at, the batch and its colour, the feather
a stroke carries, `DEFAULT`, the eye dropper and what puts it down, the panel's
sections and holder, the colour row, the swatches, a hex figure, the picker,
rows read as a percentage, a stroke drawn as exactly its footprint's region
and every outline the same way round, and the trail's colour and fill - with
`test/page.test.js`, `test/properties-panel.test.js`, `test/build-panel.test.js`,
`test/build-tools.test.js`, `test/cover.test.js`,
`test/environment-elements.test.js` and `test/controls-help.test.js`. Each
rejected the defect it names when that was put back, eighty-seven in all: among
them paint lifting the ground, laid before snow, ignoring its opacity, tinting
a normal blend or flattening a tint, a tint that scales and clips or clamps
rather than drawing in toward its grey, luminance as an even mean, a colour
drawing no row, reading as its channels, stepping round the swatches or
shared with whoever handed it over, a percentage read or coarse stepped as a
fraction, a hex figure of five digits taken or written in lower case, the
picker shading toward black, the eye dropper offered everywhere or armed
under any tool or after a tool change or a new canvas, a round tip square, a
soft edge hard or a hard one with no feather, a stroke dropping its feather, a
brush write redrawing the batch, `DEFAULT` putting back the colour, a stroke
drawn without its joints, with its ends unturned or a half too wide, a paint
stroke drawn in the cover trail's blue or at one unit a pixel, a click with the
eye dropper armed painting, and `Esc` leaving with it armed.
Settled in Chromium in 21 checks across a desktop and a phone: Free Paint on
the palette with the way out still clear of the list, the panel's sections,
rows, swatches, picker, dropper and hex field, a swatch, a hex figure taken and
one refused, the picker's 50% band, a coarse opacity and the slider, `TIP`,
`EDGE` and `DEFAULT`, the brush under the pointer, a stroke shown in its colour
as it is drawn and covering exactly what the stroke laid covers, laid at the
brush's pixels at the press's scale, the ground under it tinted at its own
lightness with nothing outside it changed and no height moved, a second stroke
and a colour recolouring the batch, `ACCEPT`, the eye dropper and `Esc`, the
batch picked with Select, and a phone's swatches and a finger's stroke.

## [1.0.0-alpha.1.50.0] - 2026-11-05

Insert Runway: a strip placed where it is asked for, the runway templates as
cards, the strip a runway start opens on, and a coarse step on every panel.

### Added

- **Coarse steps.** `Shift` with a press on a spinner moves a row ten points
  where it reads as a percentage - added, so 100%, 110%, 120% - and ten of its
  own steps anywhere else; `Shift` with an arrow in the element editor does the
  same.
- **Placed runway.** A `runway` whose configuration carries `at` is laid there
  rather than where the site search finds room: along its heading, at its
  length and width, levelled to the ground under its own footprint on each tile
  and lifted clear of any water under it, the sea's or a drawn body's. The
  search's `band` and `separation` are not read - a strip put on a ridge is a
  strip on a ridge - and it moves nothing else in the world. A `centreline`
  toggle, off by default so every preset's strip is unchanged, paints dashes
  down the middle of a strip.
- **Runway templates.** `BASIC RUNWAY` and `COMMERCIAL`, longer and wider with
  its centreline, are groups of placements the registry already draws, placed
  as one `group` placement with their members copied in, so a template
  improved later leaves a built world as it was. A group is expanded when the
  ground is built - each member turned and moved into place, its strip given
  the group's length and width and kept wholly on the canvas - and picked with
  Select as one. `BASIC AIRPORT` and `COMMERCIAL AIRPORT` are declared, laid out
  from paint aprons and extruded buildings, and join the cards when those
  elements arrive.
- **Insert Runway.** `RUNWAY` joins the palette, its panel headed `INSERT
  RUNWAY` with the templates as cards. A card arms it, and the template's
  outline follows the pointer over the ground; a click places it lined up with
  the view to the nearest ten degrees. `HEADING`, `LENGTH` and `WIDTH` sit
  under the cards, and the gumball's centre moves it, its arc turns it and its
  squares size its strip. A click with it in hand puts it down there instead,
  and another card turns it into that template where it stands.
- **The strip a flight starts on.** A runway start opens on the last strip the
  pilot placed rather than the one the search found, through `flightStrip`,
  now published beside the other strip readers; a strip records `placed`.
- **The control list** carries `Click (Runway) - Place the Chosen Runway`.

### Changed

- The builder's control list stops short of the palette and scrolls rather
  than covering it: with nine tools the palette reached the list on an
  800-pixel screen, and the way out at its foot went under it.

Held in Node by the new `test/templates.test.js` - the coarse step on a
percentage and on anything else, through the dock and the element editor, the
four templates and the two offered, a placed group copied and written down,
the arrival heading, a group expanded, turned and held on the canvas, a group's
bounds, a placed strip where it was asked for on every tile, levelled to its
ground, on a ridge, out of the water and with and without its centreline, a
world built with a template and the strip a flight starts on, Insert Runway
armed, placing, moving and swapping, its panel, a placed runway picked again,
picked by its strips, and its gumball - with `test/page.test.js`,
`test/build-tools.test.js` and `test/controls-help.test.js`. Each rejected the
defect it names when that was put back, forty-four in all: among them a coarse
step of ten steps on a percentage or of five on anything else, shift never
passed, a placed strip searched for, laid at its lowest ground or in the water,
not recorded as placed, every strip carrying an unbroken centreline, a runway
start on the first placed strip or the searched one, a template turned the
wrong way, sharing its members, arriving at the ten below the view or crossing
the seam, a group built unexpanded or picked nowhere, its gumball turning in
radians or stretching past its bounds, a card changing the template in hand in
place, Insert Runway with no panel, and the list running up over the palette.
Settled in Chromium in 16 checks across a desktop and a phone: Insert Runway on
the palette, the list clear of the way out, shift on a percentage and on a
brush row, the two cards, no card placing nothing, the outline under the
pointer, a click placing a group lined up with the view, its rows, its strip
level, `HEADING` turning it and a coarse `LENGTH` lengthening it, `COMMERCIAL`
turning it into a centrelined strip where it stood, a click moving it, Select
picking it again by its card's name, a runway start opening on it, and a
finger placing one.

## [1.0.0-alpha.1.49.0] - 2026-11-05

Water and snow drawn where a stroke goes: the water line kept a vertex at a
time beside the sea's level, drawn water lying in the ground at its stroke's
lowest bank, and drawn snow settling on any ground.

### Added

- **Water drawn above the sea.** A field's water is now `level` - the sea's,
  one height, or `null` where there is none - and `line`, one height a vertex:
  where the water at that vertex rests, `NaN` where it is dry. The sea writes
  its level into the line everywhere it reaches, so every preset's water is
  the water it was; drawn water writes its own line where it was drawn and
  nowhere else, and never moves the sea's level. The renderer finds water
  where the ground lies at or under its own line, so a pond drawn on a hill
  swells and glints with the sea while the valley beside it stays dry, and a
  strip is lifted clear of the highest water actually under it.
- **Drawn water lies in the ground.** Water drawn through a footprint rests at
  the lowest bank of its stroke's cross-section, a little under it, read
  between the stroke's steps so it runs on without a step of its own, and
  never above the ground it sits on: level across the
  stroke, following the ground down along it - a stream down a slope, not a
  trench cut to its lowest end - and cut into the ground rather than propped
  over it. A region with no stroke through it is a pond at its lowest ground.
  It is coloured pale at its banks and dark in its middle, across its own
  width, and below full density it is pools. The line is worked out on each
  tile from that tile's own ground; where a stroke crosses a seam, the line
  either side steps by less than the swell is high. Its level and flatten are
  neither read nor shown.
- **Drawn snow settles where it is drawn.** Snow drawn through a footprint has
  its line put just under the stroke's lowest ground on each tile, so it lies
  on low ground as well as high, and its depth runs in from the stroke's edge:
  thin and blue-grey there, white down the middle. Steep faces stay bare.
- **Water and Snow** join the palette as the cover tool, starting whole, and
  the control list reads `Drag (Grass/Sand/Water/Snow) - Lay a Stroke`.

### Changed

- The compositor's own tests flood a region with the sea drawn through it as a
  `clip` rather than as a footprint of its own: water through a footprint of
  its own is drawn water now, resting at its own line, and a clip is weighed
  the same way and settles nothing.

Held in Node by the new `test/drawn-water.test.js` - the sea's level written
into the line, part density leaving dry ground out of it, a line looked for
before a tile is called dry, a copy's line its own, drawn water where it was
drawn and the valley beside it dry, a strip lifted clear of drawn water and a
searched-for one laid over it, a sea recorded by its level alone, two seas, the
line level across a stroke and following the ground along it, the ground only
ever cut, a pond, the bank pale and the middle dark, the line per tile and
across a seam, pools, the ways read through frames and cuts, and drawn snow on
low ground deeper in its middle - with `test/footprinted.test.js`,
`test/environment-tiles.test.js`, `test/build-panel.test.js`,
`test/build-tools.test.js`, `test/cover.test.js` and
`test/controls-help.test.js`. Each rejected the defect it names when that was
put back, thirty-four in all: among them a drawn line not carried to the
generator or left on the copy, the sea writing no line, a dry vertex never
given one, drawn water cutting nothing or dark from bank to bank, the surface
read off the level alone, a strip cleared of the sea alone, the bank looked for
a quarter of the way across, a vertex taking the nearer step rather than the
point across from it, a stroke over the seam measured where it was drawn alone,
a pond resting above its lowest ground, drawn water standing over its ground,
and a drawn batch showing the level it does not read. The pass smoothing each stroke's banks along it, which the plan asked for, was measured against reading every vertex between the two steps either side of it and dropped with its own defect: it left the line no more even. Settled in
Chromium in 15 checks across a desktop and a phone: Water and Snow on the
palette and the list, a stroke of water found by the renderer where it was
drawn, the sea's level left where it was, every point of the way under its own
line, the line following the ground down, nothing raised and the stroke's
ground lowered, pools at part density, snow white on ground far under 300 and
deeper in its middle, both kept into the flight and the stream swelling there
with the sea, and a finger laying a stroke of water.

## [1.0.0-alpha.1.48.0] - 2026-11-04

The cover tool: grass and sand laid by dragging a stamp along the ground, each
batch moved, turned and stretched by its gumball, broken into clumps by a
density, and lying on all the ground under it.

### Added

- **Build Grass and Build Sand.** `GRASS` and `SAND` join the palette as one
  cover tool, and its panel is on the dock from the moment it is chosen -
  headed `BUILD GRASS` or `BUILD SAND`, with `DENSITY`, the stamp's
  `BUILD HEIGHT`, `BUILD WIDTH` and `CORNER RADIUS`, and `COLOR LIGHT` and
  `COLOR DARK` - because the stamp is set before a stroke. The stamp is a
  rounded rectangle measured in screen pixels and follows the pointer. A drag
  lays it swept whole along the way the pointer went, each sample stood on the
  ground as it is taken, at the size it was on the screen where the drag was
  pressed; a stroke drawn zoomed in is finer, and none changes size when the
  view moves. The stroke owns the pointer until it is let go, so one dragged
  over the dock or the palette is still the stroke, and `Esc`, a question or a
  tool change lets go of one half laid. The strokes before `ACCEPT` are one
  batch and one placement: `DENSITY` and the colours change all of it, the
  stamp only the strokes still to come, and the next batch starts where the
  panel was left. With a selection live the batch is clipped to it, and a
  stroke that reaches none of it lays nothing. The tool is declared for water
  and snow as well, which join the palette when they are drawn where a stroke
  goes.
- **A batch's gumball.** A batch of strokes is a union with no one middle, so
  it is set down in a frame of its own - a new `placed` footprint, a region
  moved, turned and stretched about its middle - and the Flat gumball's centre,
  arc and squares move, turn and stretch the whole batch. A stroke laid after
  the gumball changed it joins it without undoing the change.
- **Cover density.** `grass`, `sand`, `water` and `snow` each take a `density`:
  how much of the ground they reach they cover, in clumps drawn through noise
  fixed to the canvas, so they stay where they are each time the ground is
  drawn and carry on across a seam. The noise's deciles turn a density into
  the share of the ground covered. It defaults to 1, at which every preset is
  drawn exactly as before; the cover tool starts grass and sand at a half and
  water and snow whole.
- **A stroke's band is its ground.** Grass or sand drawn with a footprint of
  its own is not held to its `band`: the band is worked out on each tile from
  the ground the footprint covers there, its lowest point to its highest, so
  the cover lies on all of it and its colour runs light to dark from the
  stroke's low ground to its high. Elements declare what a footprint settles
  for them as `footprintSettles`, and a batch picked again shows no band.
- **The control list** carries `Drag (Grass/Sand) - Lay a Stroke`.

### Fixed

- **A stroke is whole down its middle.** A `stroke` footprint was measured as
  boxes laid end to end, one a stretch, and a point on the way the drag went is
  always near the end of two of them - so a drag sampled every few pixels,
  with a stamp shallower than its feather was wide, came out only part covered
  all the way along its middle. It is measured from the way itself now: half
  the stamp's width either side, joined round at every bend, and the stamp's
  own rounded end reaching half its depth past each end.

Held in Node by the new `test/cover.test.js` - the four covers' density and
its share, clumps soft-edged and fixed to the canvas, part density on each
cover, a cover drawn through a footprint painted across its own ground on
every tile, what settles and what does not, the frame weighed, moved, turned,
stretched and carried over a seam, every kind moved, a batch joined stroke by
stroke, the tool's declarations, the brush and its stamp, the panel's values,
a batch begun, joined, changed, cancelled, clipped and refused, the dock, the
holder, a batch picked again, its gumball, the stamp on the screen and a
pixel's ground - with `test/footprints.test.js` for the stroke, and
`test/page.test.js`, `test/build-panel.test.js`, `test/build-tools.test.js`
and `test/controls-help.test.js` for the wiring, the palette and the list.
Each rejected the defect it names when that was put back, seventy-one in all:
among them a frame weighed where its region was drawn, turned the wrong way or
left unstretched, every stroke wrapped in another frame, a turned frame taken
off as if untouched, a stroke's middle or end measured wrongly, full density
asking the noise, the clumps keyed on the world or not repeating, a density
read straight off the noise, the band taken from the ground covered whole
rather than all it reaches, a clip settling a band, the stamp laid in pixels,
the brush written into the placement, each stroke replacing the batch, a
stroke the selection cuts away laid, an accept forgetting the brush, a batch
picked again showing its band, and a stroke cancelled being laid. A seventy-second, full density sent through the noise, is out of reach: the noise never comes near enough its top for full density through it to be anything but whole, so the guard that keeps every preset from asking it changes nothing a test can see.
Settled in Chromium in 19 checks across a desktop and a phone: Grass and Sand
on the palette, `BUILD GRASS` there before a stroke, the stamp following the
pointer, a stroke laid at the press's scale, clumps at a half and the whole
stroke at 1, the brush changing only the next stroke, a stroke zoomed in
finer, `Esc` mid-stroke, a stroke over the dock, the batch's gumball moving it
across the seam, three strokes kept as one placement, a selection's clip,
`ACCEPT EDITS` on the way to Sand, sand lying on ground far above its band,
the flight laying the grass where it was moved, and a finger laying a stroke.

## [1.0.0-alpha.1.47.0] - 2026-11-04

The lasso's whole panel: regular figures and curves, every shape drawn against
the selection by the key held at its press, and shift in a drag squaring it.

### Added

- **Parametric shapes.** Triangle, Star and Polygon Select join the panel.
  Each draws a regular figure standing on the press and reaching to the
  pointer, turned the way it went: three sides; as many points as `NUMBER OF
  POINTS`, every other corner pulled in to the `STAR RATIO` of the reach; and
  as many sides as `NUMBER OF SIDES`. A field on the panel reshapes the
  selection its tool drew where it stands - an octagon from a hexagon, a
  sharper star, a rounder corner on a Round Rect. - as well as the next shape
  drawn with it.
- **Curved selections.** Curved Polygon and Curved Polyline Select join the
  panel, so all ten of the art's tools are on it. Both place a point a click,
  as Polyline does, and run a smooth curve through every point: the first
  round the whole loop, the second from the first point to the last and
  straight back. The curve is drawn on the ground as it will come out while the
  points are placed.
- **Drawing against a selection.** A shape drawn while a selection is live is
  drawn against it, by the key held at its press: `Shift` adds it, `Alt` cuts
  it out, and neither keeps only the ground inside both - "clipped to the area
  selected" as the rule rather than the exception. Drawn with nothing
  selected, a shape is simply the selection, and one that leaves no ground
  selected drops it. The key is read once, at the press, so a shape of clicks
  keeps what its first click said. A combined selection is outlined as the
  edge of the ground it covers, holes and all, and a mountain dropped in it is
  clipped by the whole combination. `Alt` pressed on a canvas is kept from the
  browser, so its menu never takes the focus.
- **Shift in the drag.** `Shift` pressed once a drag is under way keeps a box
  square or an ellipse round, grown from the press toward the pointer; held
  from the press it only adds, so the one key does both.
- **Footprint kinds.** A footprint may now be a `polygon` (a regular figure or
  a star), a `path` (a smooth curve through its points, open or closed) or a
  `combine` of two footprints by `union`, `intersect` or `subtract`, nested as
  deep as it is drawn - see the API reference.
- **The control list** carries `Shift+Drag (Lasso) - Add to the Selection`,
  `Alt+Drag (Lasso) - Cut From the Selection` and `Drag (Lasso), then Shift -
  Keep It Square or Round`, and the drag reads `Draw a Selection, or Within
  One`.

Held in Node by the new `test/shapes.test.js` - a polygon's corners, a star's,
a curve through its points open and closed, each combining op at a point, a
combination's extent and its feather, combinations nested and across the
seams, the five new tools' regions, the key at the press, shift in the drag, a
shape drawn into a selection and leaving none, a field reshaping a selection
where it stands, and a combined selection's traced edge chained into runs -
with `test/lasso.test.js`, `test/selection.test.js`,
`test/controls-help.test.js` and `test/page.test.js` for the panel, the list
and the wiring. Each rejected the defect it names when that was put back,
seventy-two in all: among them a union taking the lesser, an intersection adding,
a cut leaving what it cut, a combination sampled without the wrap, a cut
spanning what was cut out, two parts that never meet still spanning ground, a
star's points all reaching as far, a polygon not turned by the drag, an open
path looping round or stopping short, a curve missing its points, a triangle
not three sided, a field not reshaping its figure, alt not cutting, a plain
shape adding, a cut from nothing selecting the shape, a combined selection
kept as its first tool's, the panel reshaping another tool's selection, a
combined selection traced every frame or outlined as a shape, shift from the
press squaring, a squared drag coming out unsquared, and alt reaching the
browser. A seventy-third, an op not known weighed as a union, is out of
reach: a combination with such an op has no extent, so it weighs nothing
before its op is read. Settled in Chromium in 20 checks across a desktop and a phone: all
ten icons loading, a hexagon reshaped to an octagon where it stood, a triangle
drawn inside it and then alone, a star and its ratio, both curves closed their
own ways, shift adding, alt cutting a hole that is outlined and drops nothing,
a mountain beside it clipped by the whole combination, a plain shape drawn
within and one that misses leaving nothing selected, shift in a drag
squaring a box and shift from the press not, alt kept from the browser, and a
finger dragging a star.

## [1.0.0-alpha.1.46.0] - 2026-11-04

The lasso: a selection drawn on the ground, kept across tools until it is
dropped, and a mountain dropped inside it cut at its edge.

### Added

- **Lasso mode.** `LASSO` joins the palette, and with it live the dock is
  headed `LASSO SELECT TOOLS` and holds the lasso's own tools in the rows the
  artwork groups them into - each its icon, cut from the art's panel, over its
  name - with the chosen one ringed, its own fields under them, and `DESELECT`,
  drawn as the art's pale blue pill, while something is selected and not
  otherwise. The art declares ten tools; a tool is drawn once the kind of
  region it draws can be drawn, so five are on the panel today - Free,
  Rectangle, Ellipse, Round Rect. and Polyline Select - and Triangle, Star,
  Polygon and the two curved tools join with the regular figures and the
  curves they draw.
- **Lasso shapes.** Every lasso tool is one of two gestures. A drag: Free
  Select gathers the ground the pointer is drawn round into a ring, Rectangle
  and Round Rect. Select span a box from where the drag began to where it is
  let go, square to the canvas, the second with its corners rounded by its
  `CORNER`, and Ellipse Select fills that box. A click per vertex: Polyline
  Select places a point a click and closes when its first point is clicked
  again or its last is double clicked. A shape is outlined on the ground as it
  would come out while it is drawn; `Esc`, a tool change or a question lets go
  of it. A drag that never travelled past a click, a ring of fewer than three
  points or of no area, and a stray double click make no selection.
- **The active selection.** What the lasso draws is the selection - not a
  placement, and kept by nothing, but session state that outlives the tool
  that drew it. It lies on the ground as a dashed white line, followed over
  the hills and carried across the canvas's seams, whatever tool is live; a new
  shape replaces it, and only `DESELECT` drops it. Being no edit, it asks
  nothing as it is drawn or dropped, and leaving with one asks only whether to
  save.
- **Clipping to a selection.** A mountain dropped while a selection is live
  carries the selection as it stood, as a `clip`, and is drawn at its own
  height times the selection's weight: whole inside, cut away outside, and
  eased down across the selection's feathered edge. A click outside the
  selection drops nothing, since all of it would be cut away, and Select finds
  a clipped mountain only where it stands. A placement may carry a `clip` of
  any footprint kind - see the API reference - and one without is drawn as
  before.
- **The control list** carries `Drag (Lasso) - Draw a Selection` and
  `Click (Lasso) - Place a Point, Double Click to Close`.

Held in Node by the new `test/lasso.test.js` - the ten tools in the art's rows,
the plan's table of kinds and gestures, which are built, each icon's box on
the art, every gesture's region and every way it is refused, and the closing
rules of a click per vertex - and the new `test/selection.test.js` - the
selection replaced, kept across tools, dropped only by a deselect, asking
nothing, the lasso's tools and fields, the clip attached and copied, a drop
outside refused, the clipped ground equal to the mountain's rise times the
selection's weight at every vertex, a clip and a footprint weighing together,
the clipped reach, the traced edge weighing nothing, its subdivision and its
seams, and the lasso's panel - with `test/page.test.js` for the wiring. Each
rejected the defect it names when that was put back, forty-one in all: among
them a tool drawn before its kind can be read, a ring keeping points on one
another or of no area, a box sitting on its press, a rounded box rounding past
half its side, an ellipse twice its box, two points closing a shape, a point
clicked again placed again, a tool change dropping the selection, a drop
outside allowed, a mountain not clipped, a selection asking `ACCEPT EDITS`, a
clip ignored or replacing the footprint, a clipped mountain picked where it
was cut away, an edge not stood on the ground or not carried across the seam,
the selection drawn solid or only with the lasso live, a slip making a
selection, a closing double click starting a shape, and `Esc` or a tool change
keeping a shape half drawn. Settled in Chromium in 22 checks across a desktop
and a phone: the lasso's mark and its five icons loading, a box, an ellipse, a
free ring and a polyline closed both ways each making the selection, a slip
making none, `Esc` letting go of a polyline, a rounded box taking its corner,
the selection dashed on the ground and kept into Mountain, a click outside it
dropping nothing, a mountain inside it standing 1199 above the ground within
and nothing beyond, Select picking it only where it stands, `Esc` asking only
to save, `DESELECT` dropping it and its line, the flight kept with the clip -
equal to the canvas but where its runway grades the ground - and a finger
dragging a box.

## [1.0.0-alpha.1.45.0] - 2026-11-04

The builder in its own art: the marks, the folded palette's tab and the
canvases' thumbnails copied into the repository, the palette drawn from them,
and the chevrons that fold it out of the way.

### Added

- **Builder art in the repository.** `assets/builder/` holds every piece of art
  the builder shows, tracked, and is the only place the page and the code take
  art from: the twelve tool marks named for their tools, the folded palette's
  tab, and one thumbnail a canvas. They are copied by
  `tools/sync-builder-assets.mjs` - `npm run assets:builder` - from an explicit
  list that renames each file on the way in, three of the originals carrying
  typos. It copies and never prunes, and it refuses when the art's source
  cannot be reached rather than reporting a copy it never made. It runs on the
  machine the art is drawn on and nowhere else; nothing in the suite or the
  site's build runs it.
- **The picker's cards are headed by their pictures.** Each canvas's card shows
  a render of the ground it opens on above its name and its line, which stay
  type the page sets. The card under the cursor keeps its picture in its band.
- **The tool palette is drawn from the marks.** A navy column two tiles wide
  under a white band, as the artwork draws it: each tile the tool's own mark,
  its name on the tile's title and label for a pointer resting on it and a
  screen reader rather than written on its face, the live tool ringed in the
  art's green, and the accept tool's tick at the foot of the right-hand column
  where the art puts it. The marks are images rather than drawings written
  into the page, since every export carries the same ids and class names.
- **Hide the tool palette.** The chevrons on the band fold the tools away to
  the art's own small tab in the corner, so the canvas is clear while a handle
  is dragged near where they sat, and the tab brings them back - by a click,
  by `Enter` with the focus on it, or by a finger. The choice is kept, so the
  next canvas opens as the last one was left.

### Changed

- **On a narrow screen the control list sits beside the palette.** It was
  pinned a fixed distance under the palette, and the taller palette came to lie
  under it - the list covered the accept tool's tick, the one way out a finger
  has. It now sits in the corner the dock leaves, past the palette's edge
  however tall the palette grows, and scrolls rather than running down into the
  dock.

Held in Node by the new `test/build-art.test.js` - every tool's mark and every
canvas's thumbnail tracked, asked of git rather than of the disk, every file
the page names tracked, the copy step's list and the repository agreeing,
nothing that ships naming the art's source, and no shipped drawing linking
outside itself - by the new `test/build-palette.test.js` for the fold and its
storage, and by `test/page.test.js` for the palette's marks, names, band, fold
and ring, the cards' pictures, and the narrow screen's layout measured off the
palette's own sizes. Each rejected the defect it names when that was put back,
twenty-four in all: among them the art read from a folder git does not track, a
card naming a thumbnail the copy step does not give it, a first canvas opening
folded, the fold not kept, the chevrons saying the opposite of what they do, a
tile keeping its name on its face, a mark read out over its button's name, the
tick running across the foot, the live tool unringed, a tile too small for a
fingertip, the card under the cursor spreading its picture, the page reaching
the art's source for a picture, the control list back under the palette on a
narrow screen, and a shipped drawing linking a picture back into the source.
Settled in Chromium in 24 checks across a desktop and a phone: every picture
and mark loading from the repository, the palette's three marks with no text
on them and their names on their titles, the tick in the right-hand column,
the live tool ringed, the chevrons folding the tools to a tab that keeps the
choice across a reload, `Enter` bringing them back, `Esc` still asking with
them folded, and on a phone a finger folding and unfolding them while the
control list, open or shut, sits clear of the palette and the dock. The
previous phase's 28 checks pass again over the new palette.

## [1.0.0-alpha.1.44.0] - 2026-11-04

Select finished: the edit in hand carries the gumball the artwork draws, every
handle of it writing one declared value through the same door the dock's rows
do, and Select's panel keeps the camera on top with what it is looking at
beneath it - the placement picked, or the world's own elements, which brings
the element editor's rows onto the builder.

### Added

- **The gumball.** A mountain dropped, or a placement picked with Select,
  carries the gumball at its centre: the widget the artwork declares in two
  sets - Heights for an element that stands to a height, Flat for one that
  lies on the ground - drawn on the layer over the canvas with its three axes
  projected from the camera, so it lies in the scene and an axis pointing at
  the camera is short. It is drawn in the art's own colours. The art was drawn
  with blue up; it is translated once into the simulator's own compass, so red
  is east, green north and blue up. The handle under the pointer is lit, and
  the pointer is a hand ready to grab it.
- **Gumball bindings.** Every handle the art names is bound to one value the
  placement owns, and one bound to nothing is not drawn. The white centre moves
  the placement over the ground, on both gumballs; the red and green arrows
  slide it along their axes and nowhere else; on a mountain the blue arrow
  makes it taller - a mountain lifted would float, so lifting one raises its
  height range whole - the dot on each axis spreads it, which is its radius,
  and the tick stands it taller or lower, which is its height. With `shift`
  held at the press a dot or a tick stretches both together; `ctrl` and a
  press on the centre does nothing. A drag is worked out as a whole from where
  it was grabbed, written through the same holder the dock's rows are stepped
  through, and held to the same bounds and the same precision, so the dock's
  figures follow the drag and a value dragged is a value that could have been
  typed. The ground catches up as the drag goes on and once more when it ends.
  A press on a handle is the gumball's whatever tool is live, so a mountain just
  dropped can be dragged taller without changing tools, and a handle moves
  nothing until it has been dragged further than a click may travel. `Esc`
  during a drag ends it where it is. A region drawn with a footprint, when the
  tools that draw one arrive, adds the squares that stretch it along an axis
  and the arc that turns it, bound and held in Node already.
- **Select shows what is selected.** Select's panel keeps the camera on top and
  carries beneath it what is being looked at: the placement picked, under
  `SELECTED` and its element's name, with `ACCEPT` and `CANCEL` at the foot -
  or with nothing picked each of the environment's own elements under
  `WORLD:`, folded until its heading is pressed. Those are the element
  editor's rows, moved onto the builder: a value changed on one changes that
  element across the whole world, the ground drawn again as it moves. `YES` on
  leaving keeps them with what was built, as the world flown and the one the
  builder comes back to; `NO` leaves them as they were. Opened on its preset's
  rows, a canvas is exactly the ground the preset draws.
- **The control list** carries `Drag a Handle - Move or Shape What Is in Hand`.

### Changed

- **A picked placement is drawn beneath the camera**, rather than in its
  place, under `SELECTED` and its name.
- **A row in a section of the dock is keyed by its section**, so two elements
  of a kind are two rows: a picked mountain's `HEIGHT MAX` is `pick/height:max`
  and the world's first element's `world-0/height:max`.

Held in Node by the new `test/gumball.test.js` - every handle the art names,
the two sets, the art's frame read through `bearingToDirection`, each binding,
the vertical arrow raising rather than lifting, the centre moving on both
gumballs, the ground arrows keeping to their axes, the canvas's wrap, the
bounds and the precision a drag is held to matched against the panel's own
rows, `shift` and `ctrl`, the layout, the hit test, and the reading along an
axis - by `test/build-panel.test.js` for Select's sections, the world's rows
written in place, their ground matching the preset's, and their way out and
back; by `test/build-overlay.test.js` for the gumball drawn and lit; and by
`test/page.test.js` for the wiring. Each rejected the defect it names when that
was put back, forty in all: among them the Flat gumball carrying the dot and
the tick, red drawn west, the art's blue taken as a ground axis, the vertical
arrow lifting a mountain, a handle drawn though bound to nothing, a slide
keeping the part of the drag off its axis, a raise or a scale let past its
bounds, `shift` scaling one value, `ctrl` and the centre moving, an arrow
taking a press meant for the dot on it, a square pulled outward shrinking, a
pick replacing the camera, the world's rows written to a copy, the canvas drawn
from the preset whatever they say, two sections' rows sharing one key, the way
out dropping the world's rows, a press on a handle with Mountain live dropping
a mountain, a drag worked out from the last move, a wobble moving a pick, and
the ground never drawn under a drag. Settled in Chromium in 28 checks across a
desktop and a phone, read off the dock's own fields and the overlay's own
pixels: the gumball drawn in the art's three colours with only the bound
handles, red to the left of a camera looking south, the blue arrow raising the
height range by its pixels and the mountain standing taller where it stood, the
dot spreading the radius by the factor its travel gives, `shift` and a tick
shrinking both together, `ctrl` and the centre moving nothing, `Esc` ending a
drag where it was, the centre carrying the mountain and the ground going with
it, the green arrow sliding it north and south only, a pick carrying the
gumball under `SELECTED MOUNTAIN` with the camera still on top, a world
element opened and raised to raise every mountain the world has, `YES` keeping
that, the builder coming back to it, `NO` leaving it, and a finger dragging the
centre. Phase 9's 35 checks pass again over the new dock.

## [1.0.0-alpha.1.43.0] - 2026-11-04

What was built can be reached again: Select picks up a placement by clicking
it, the one under the pointer and the one in hand are outlined over the
ground, and once a build has been kept the builder opens straight onto it -
so every mountain built is still one that can be picked up and changed.

### Added

- **Select a built element.** With Select live, a click on something built
  picks it up: it becomes the edit in hand, drawn on the dock with its own
  rows under `ACCEPT` and `CANCEL`, so a mountain kept a session ago can still
  have its height or its radius changed. A second click on it keeps it picked
  rather than letting it go, and a click on bare ground - or over the sky -
  lets go of it. A built element has no mesh to hit, being a write into the
  ground's height and colour, so a click is measured against each committed
  placement's reach instead: a mountain dropped at a point reaches as far as
  the peak it stands as, worked out again from its own seeded stream, and is
  found across the seam where its slope carries on; a placement drawn in a
  region reaches through that region. Where two reach the click, the one
  standing out most strongly there wins, so a small peak on the slope of a
  large one is picked near its own top, and a tie goes to the one drawn on top.
- **A click, not an orbit.** Select's left drag orbits, so a press is a click
  only while it has travelled no more than five pixels - ten for a finger,
  since a tap is never quite still. The view does not turn until a press has
  gone further than that, and then turns by the whole of the way it came, so a
  click never nudges the view and an orbit never ends by picking whatever the
  pointer stopped over.
- **A pick asks only when it carries work.** A pick nothing has been done to
  is the placement as committed, being looked at, so it is let go without a
  question - by a click elsewhere, by choosing another tool, and by the way
  out, which asks `SAVE AND EXIT MODE` over it. One changed on the dock is work
  in hand: letting it go asks `ACCEPT EDITS` first, and the click goes on to
  pick what it landed on once that is answered. A value stepped away and back
  again is no change.
- **Selection highlight.** The placement under the pointer is outlined in a
  thin white line, and the one in hand - picked with Select, or a mountain
  dropped and not yet kept - in a firm blue one over a navy edge, with the
  pointer a hand over anything a click would take. The outlines are drawn on a
  layer over the canvas rather than into the ground: each is traced once round
  the placement's reach, at exactly the strength a click needs, and stood on
  the terrain through the camera every frame, so hovering and picking rebuild
  no ground and an outline lies over the hillside however the view is turned.
  A finger has no hover, only the outline of what it tapped.
- **Back to the built world.** Once a build has been kept the builder opens
  straight onto it - by `L`, by the title screen's entry and by the pause
  menu's - with no picker in front of it, every placement on it committed and
  each one Select can pick up. Starting over from another base is choosing
  another world in the settings, which lets go of the build, and the picker is
  back; a canvas kept with nothing built on it opens on the picker too.
- **The control list** carries `Click (Select) - Pick a Built Element`.

### Fixed

- **A build kept on Blank Canvas was flown over the wrong ground.** Blank
  Canvas is offered by the builder and not by the settings, so keeping a build
  on it left the settings holding the world they held before, and the flight
  laid the build over that world's hills rather than over the flat ground it
  was built on. A free flight is now drawn on the world the build was kept on,
  and the build is kept through every setting applied after it - the weather,
  the units, the strip - until another world is chosen there.
- **The accept tile could name the wrong question.** A value changed on the
  dock redrew the dock alone, so with a pick changed the tile went on saying
  `Save and exit` until something else redrew the palette. A value changed on
  the edit in hand now redraws both.

### Changed

- **Mountain peaks are laid out by `mountainPeaks`.** The generator's peak
  layout is exported from `js/environment/elements.js`, with
  `ellipticalDistance`, so a pick reads the peak the ground was raised by
  rather than a copy of the arithmetic. Every draw is taken in the order it
  always was, and every world is the ground it was.

Held in Node by the new `test/build-select.test.js` - the travel a click may
make, a dropped mountain's reach agreeing with the ground the generator raised
at every vertex, the seam, the stream of its own, footprints, the faint last
stretch of a slope reading as bare, and the strongest and then the one drawn
on top winning - and the new `test/build-overlay.test.js` - the contour, both
readings of a saddle, an outline drawn exactly where a click stops finding the
placement and carried across the seam, the projection and the stroke. In
`test/build-mode.test.js`, every rule of a pick: picked as an edit standing on
the placement, kept by a second click, let go on bare ground, refused for any
tool but Select and under a question, asked about when changed and carried on
once answered, let go silently by a tool change and by the way out when
untouched, and a builder opening on its built world with no picker. In
`test/placed-mountain.test.js`, the built world handed back and the world a
flight is drawn on, Blank Canvas included; in `test/page.test.js`, the wiring.
Each rejected the defect it names when that was put back, forty in all:
among them a peak not found across the seam, a placed peak read off the
world's stream, the last stretch of a slope picking, a tie ignoring what is
drawn on top, a press of five pixels orbiting, a finger given a mouse's room, a
saddle always joined, an outline end not stood on the ground, an untouched pick
asking, a repeated click letting go, a changed pick let go without asking, the
builder opening on its picker over a built world, a setting applied letting go
of a Blank Canvas build, an orbit ending in a pick, a click nudging the view, a
finger leaving a hover behind, and the accept tile's name going stale. Settled
in Chromium in 35 checks across a desktop, the pause menu and a phone: the
hover outlined in white with a hand for a cursor and nothing over bare ground,
a click outlined in blue with its rows on the dock, a three-pixel wander still
a click with the view unturned, a drag orbiting and picking nothing, a picked
mountain lowered on its panel and the tile turning to `Accept edits`, bare
ground then asking and `NO` putting it back, `L` reopening onto both mountains
with no picker and either picked again, another world chosen in the settings
bringing the picker back, a Blank Canvas build flown on flat ground and kept
through a change of units, the pause menu reopening onto the built world with
the flight kept, and a finger tapping a mountain to pick it.

## [1.0.0-alpha.1.42.0] - 2026-11-04

The first tool that builds: Mountain drops a mountain where the ground is
clicked, one placement each and edited alone - and the two questions that
settle work in hand, asked by the accept tool, by `Esc` and by a change of
tool, so nothing built is ever kept or dropped without being asked about.

### Added

- **Placed mountains.** `MOUNTAIN` joins the palette between Select and the way
  out. With it live, a click or a tap on the ground drops a mountain there, in
  hand: one peak standing on the point clicked, with its controls headed
  `BUILD MOUNTAINS`. A click with one already in hand puts that one down there
  instead, so it can be placed again before it is kept rather than a second
  appearing. Its panel is the mountain's own ranges in the order the element
  declares them - the artwork's `HEIGHT`, `RADIUS` and `GIRTH` first, the ways
  of stretching a peak added since below them - less `COUNT`, which the click
  settles at one. The next mountain starts from the panel as the last one left
  it, kept or cancelled, rather than from the element's defaults.
- **A point to drop on.** A mountain's configuration may carry `at`, `[x, z]`
  in the square's own frame, and is then one peak on that point whatever its
  count says. It is measured to the nearest repeat of the square, so a peak
  dropped by an edge carries on across the seam into the next tile, and it
  spends the same draws a peak laid out of the stream does. `at` is not a
  range - `resolveConfig` carries it beside them - and no preset carries one.
- **A stream of its own.** A placement may carry a `seed`, and then draws from
  a random stream of its own rather than the world's; every mountain the
  builder drops is seeded. A built placement is applied among a preset's by
  type - a built mountain beside the preset's own, before its water and its
  forest - and on the shared stream every draw after it moves: one mountain
  dropped that way moved ground far from it on four of the five presets, up to
  35,479 of 40,401 vertices on one. Seeded, nothing beyond its own slopes
  moves, and it is the same mountain on every tile of the world.
- **Accept and exit.** Neither the accept tool nor `Esc` leaves a canvas in one
  press; each asks the one question that applies. With an edit in hand it is
  `ACCEPT EDITS`, and both answers stay on the canvas - `YES` keeps the edit,
  `NO` drops it - so keeping a batch of work never doubles as leaving. With
  nothing in hand it is `SAVE AND EXIT MODE`: `YES` keeps what was built and
  leaves, `NO` leaves the world as it was. Each is a small panel over the
  canvas in the artwork's colours that opens on `YES` with the focus: the arrows
  cross between the buttons, `Enter` answers, and `Esc` or a press anywhere off
  the panel calls the question off with nothing settled. The accept tile is
  named for the question it will ask, `Accept edits` or `Save and exit`, which
  is also what `Esc` will ask.
- **A tool change asks.** Choosing another tool with an edit in hand asks
  `ACCEPT EDITS` before the tool or its panel changes: `YES` keeps the edit and
  changes, `NO` drops it and changes, and calling it off leaves both where they
  were. While a question is open nothing else moves - no tile, no click on the
  ground, no key behind it.
- **What `YES` keeps.** The canvas's environment becomes the one flown, chosen
  in the settings as though it had been picked there, with what was built laid
  over it in the list of placements the element editor hands to the ground.
  A canvas opened on that environment again opens with it already committed,
  so saving again keeps it as well as what was added. Another environment
  chosen in the settings drops it, being ground it was never built on; turning
  the strip on or off keeps it.

### Changed

- **Leaving from the pause menu with the world changed starts the flight
  again.** With nothing changed it still resumes where the pause left it. With
  a mountain kept, the ground under a parked aircraft may not be the ground it
  was parked on, so the flight starts again from its start, the way a world
  chosen in the settings does, until a resumed flight can be put back on top of
  the new ground.
- **The canvas's control list** names the click, `Click (Mountain) - Drop a
  Mountain`, says what `Esc` asks, `Accept Edits or Save and Exit`, and how a
  question is answered, `Enter - Answer a Question`. The two presses only Select
  answers now say so - `Drag (Select) - Orbit` - since with Mountain live a drag
  does nothing.

Held in Node by `test/build-mode.test.js` - both questions and every answer to
them from the way out and from a tool change, a question open holding every
other change still, the click that drops and the click that moves, the seeds,
and the panel carried to the next mountain - by the new
`test/placed-mountain.test.js` - one peak on its point, its count ignored, the
draws it spends, the seam it crosses, the stream of its own, every preset left
as it was beyond its slopes, the panel's rows and what is kept - and by
`test/build-tools.test.js`, `test/controls-help.test.js` and
`test/page.test.js` for the tool, the list and the wiring. Each rejected the
defect it names when that was put back, twenty-five in all: among them a
dropped mountain drawn where the stream puts it, a peak stopping at the seam,
a seeded placement sharing the world's stream, `Esc` leaving with nothing in
hand, `YES` on `ACCEPT EDITS` running on into leaving, a confirm called off
settling the edit, a tool change settling it without asking, a second click
dropping a second mountain, a tile clicked under a question turning its way
back to the editor into a tool change, a value stepped putting a moved mountain
back, and a kept world resuming the flight in moved ground. Settled in Chromium
in 38 checks across a desktop, the pause menu and a phone: a click raising the
ground under it, `HEIGHT MIN` and `MAX` typed to 1200 standing it 1198 above
the ground, a second click moving it and the ground where it stood going back,
`Esc` then `Enter` keeping it and staying, `W` under a question moving its
cursor rather than the view, `Enter` on the focused accept tile asking once and
not running on, `NO` on a tool change dropping the mountain and changing the
tool, `YES` on `SAVE AND EXIT MODE` drawing the flight's world with both
mountains and the next canvas opening with them, the flight kept when nothing
changed and started again when a mountain was kept, and a finger dropping,
keeping and leaving on a phone.

## [1.0.0-alpha.1.41.0] - 2026-11-04

The panel on the canvas: a dock down the right of the builder, drawn by one
renderer, showing Select's camera written out or the edit in hand with its
accept and cancel - its fields scrolling under a pinned heading, and the ground
moving as a value on it moves.

### Added

- **The dock.** `js/build-panel.js` says what the panel down the right of a
  canvas shows, and `js/panel-view.js` is the one renderer it is drawn with -
  rows from the properties panel, the rows that slide the view, and the answers
  that settle an edit, with a press, a typed figure or an answer reported back.
  The rows are built when what the dock shows changes shape and only their
  readings are written on the frames between, so a field being typed into keeps
  its focus while the camera moves under it. A figure outside what a row allows
  is refused, the field saying what the bounds are.
- **Select's panel.** With Select live the dock is headed `SELECTION MODE` and
  is the camera written out, as the start tour shows it: `CAMERA`, `TARGET` and
  `ROTATE` on each axis, `ZOOM` as a percentage of the view that frames the whole
  canvas, `FIELD OF VIEW` as a percentage of the flight's, and `PAN X`, `PAN Y`,
  `MOVE FORWARD` and `MOVE RIGHT`, which slide the view a tenth at a press. The
  fields are declared with the same helpers as any element's ranges -
  `cameraFieldRanges`, `readCameraFields` and `writeCameraField` in
  `js/build-camera.js` - so the one panel draws them. They read back whatever a
  gesture just did, and a value typed is the camera moved there, held to what
  the view allows; writing where the camera stands keeps the point it turns
  about and works the orbit out again. The field of view belongs to the
  renderer's camera rather than the orbit, and leaving the builder gives the
  flight its own back.
- **The tool controls panel.** With an edit in hand the dock is that edit,
  headed as its tool's panel in the artwork's words - `BUILD MOUNTAINS`,
  `BUILD WATER`, `INSERT RUNWAY` - with `ACCEPT` and `CANCEL` pinned under it. A
  value moved on it revises the edit and draws the canvas again from the
  environment's own placements and what has been built, the edit shown where it
  stands, so the ground moves with the panel; `ACCEPT` commits the edit and
  `CANCEL` drops it. `toolPlacement` in `js/build-tools.js` is the one split from
  a panel's values to a placement: the values a tool lists in `shapes` go to the
  footprint it drew, everything else to the element's configuration. No tool
  begins an edit yet; the first that does arrives with Build Mountains.
- **A panel that scrolls.** Only the dock's fields scroll, between a heading
  and answers that stay put, so a long edit's `ACCEPT` is never below the fold.
  The fields keep the wheel to themselves while it is over them and the canvas
  has it everywhere else: the canvas's own listener never sees a wheel over the
  dock, so scrolling the panel never zooms the camera as well. On a narrow
  screen the dock runs across the foot of the canvas and the control list
  moves up under the palette to clear it, and on a machine with no keyboard the
  list starts collapsed, naming as it does keys that machine does not have.

### Changed

- **A key typed into one of the dock's fields is the field's.** It is read
  ahead of everything else: the moves, `H` and `Esc` leaving do not reach the
  builder while a field has the focus, nor do any keys reach the aircraft, and
  `Esc` gives the focus back.

Held in Node by the new `test/build-panel.test.js` - what the dock shows off a
canvas, with Select live and with an edit in hand, the fields reading back a
gesture and moving the camera when written, the camera stood where it was asked
with its target kept, the slides a tenth at a press at any yaw, the split, and
the artwork's headings - and by `test/page.test.js` for the markup and the
wiring. Each rejected the defect it names when that was put back: writing
where the camera stands moving nothing, the zoom read the wrong way up, the
field of view unbounded, a slide short of a tenth, the camera shown over an
edit in hand, the canvas drawn without what was built on it, shape values
sent to the config, a typed key reaching the builder, a value moved on an edit
leaving the ground as it was, the fields not scrolling, and leaving keeping the
canvas's field of view. Settled in Chromium in 34 checks across a desktop, a
short window and a phone - an orbit read back on `ROTATE Y`, `TARGET X` typed
and taken, `ROTATE X` typed out of range and refused with its bounds, `W` held
in a field moving nothing, a drawn water level of 600 typed down to 300 and
stepped to 320 with the ground following each, `CANCEL` putting the ground back,
`ACCEPT` keeping it, the wheel scrolling the dock's fields in a short window
while the camera stayed where it was, and the dock across the foot of a phone
clear of the palette and the list.

## [1.0.0-alpha.1.40.0] - 2026-11-04

One panel for every range: the element editor's row builder becomes the panel
every tool's controls will be drawn from, grown by a choice and a gate, and
held by a test that walks the registry.

### Added

- **The properties panel.** `js/properties-panel.js` is the one row builder
  every panel of declared ranges is drawn from: what each row is labelled, what
  it reads, what one press moves it by, what a typed figure means at it, and
  writing an edited row back. It was the element editor's, lifted out word for
  word, and the element editor is pointed at it rather than left beside it - it
  draws its rows through `panelRows` and steps them through `stepRow`, and still
  publishes every name it always did. Its behaviour did not change by a
  character: the editor as it was and the editor as it is were driven through
  the same session over all eleven worlds, both ways round on the runway -
  opened, every row stepped both ways and past both ends, typed into, refused
  and restored - and gave the same 27,831 readings.
- **A `choice` kind**, named for the `CHOICE_FIELD` the start-state fields in
  `js/config.js` already use, as `toggle` is named for `TOGGLE_FIELD`: one of a
  list of strings or numbers, so a placement holding one stays JSON-shaped. It
  resolves to a value on its list or to its default, is one row stepped along
  the list and stopping at either end, reads as a word, and holds no figure to
  type.
- **A `when` gate on any range**: `{ useLength: true }`, `{ shape: ['polygon',
  'star'] }`, or `{ 'ctx.lasso': false }` for a fact about the session a panel
  is handed. A range gated shut is listed, drawn held - dimmed on the element
  editor, as a locked box is on the settings panel - and moved by no press or
  typed figure until its gate opens, and its value is kept rather than reset, so
  turning its toggle off and on gives back what was there. No generator reads a
  gate and `resolveConfig` keeps a gated value either way, so a gate never
  changes the ground. No element declares one yet; the queued configurable
  mountain ranges are the first that will.
- **Panel conformance.** `test/properties-panel.test.js` walks every range of
  every element in the registry, every range of the base ground, and every
  range of every tool's element - each of the twelve tools now names the
  element it places where the registry holds one - and holds each to drawing
  rows that move and read as something. A range kind the panel has no rows for
  draws none rather than falling back to a number row it does not know is
  wrong, so a kind declared without a renderer fails the suite on the commit
  that declares it.

`docs/api.md` lists the sixth kind and the gate. Each new assertion rejected
the defect it names when that was put back: a kind losing its renderer, an
unknown kind falling back to a number row, a gate that never shuts, a session
gate read off the element, a choice that goes round its ends or resolves to a
value not on its list, a held row that still steps, a choice that takes a
typed figure, and a stepper that reports a move it never wrote.

## [1.0.0-alpha.1.39.0] - 2026-11-04

The draft a tool will make and the point it will be made at: the builder's
session can hold an edit and the placements it built, and the pointer can say
which point of the ground it is over - which the wheel now zooms toward.

### Added

- **The draft and the built world.** `js/build-mode.js` holds what a canvas has
  built - `placements`, each JSON-shaped data in the canvas's frame - and the
  edit in hand, `draft`. `startDraft` begins one on bare ground; `reviseDraft`
  steps a value into its config or replaces its footprint, and the draft
  survives every step; `acceptDraft` always commits and `cancelDraft` always
  discards, whatever tool drew it; and `builtPlacements` is what the canvas is
  drawn from, the edit shown where it stands so what is on screen is what an
  accept would keep. The session keeps its own copy of everything it is handed
  and everything it hands back. One edit is in hand at a time.
- **Re-editing a committed placement.** `pickUpPlacement` takes a copy of one
  that was committed and records which it `replaces`. Accepting swaps it into
  that place, so a changed mountain is one mountain and not two; cancelling
  leaves the original exactly as it was committed, because it never left the
  list - the case that silently deletes a pilot's mountain if it is wrong.
- **Ground picking.** `pickGround` in the new `js/build-picking.js` walks the
  ray from the camera through the pointer against the heights the ground is
  drawn from, and halves the step that crosses down to the crossing - so a pick
  aimed at the face of a hill lands on the face rather than on the flat ground
  behind it where a plane would put it. The walk starts where the ray comes
  down through the highest ground, and steps half a cell so no rise is stepped
  over. A ray that meets the ground off the canvas is a miss rather than a point
  moved onto its edge. It reads the heights rather than the mesh drawn from
  them - the same surface to within a cell's bend - which keeps it pure and
  tested in Node. `pickCanvasPoint` in `js/main.js` casts it from the camera as
  the state now stands rather than as the last frame drew it.
- **The wheel zooms toward the pointer.** `zoomBuildCameraToward` scales the
  camera and its target about the ground under the pointer, which keeps that
  point on the line it was seen along and so on the same pixel; over the sky it
  zooms toward the middle as before.
- **Which tools mind the lasso** is declared on each of the twelve, as the
  tour's own column.

### Changed

- **Leaving with an edit pending asks `ACCEPT EDITS`**, and a tool change waits,
  rather than either settling the edit by itself. No tool can begin an edit yet;
  the confirm that answers the question arrives with the accept tool, read from
  the same `requestLeave`.

Held in Node by `test/build-mode.test.js` - the accept and cancel rule over
several placements, a draft surviving its steps, both rows of the re-edit
table, and what a pending edit asks of leaving and of a tool change - by the new
`test/build-picking.test.js`, which lands a pick on a hill's face rather than on
the plane behind it and drops one met off the canvas, and by
`test/build-camera.test.js`, which holds the point a zoom aims at to the line it
was seen along, in and out. Each rejected the defect it names when that was put
back: a re-edit accepted beside its original, a pick-up that takes the original
out of the list, leaving or changing tool past a pending edit, a step that
replaces the config, a pick moved onto the canvas, a pick cast against a plane,
a zoom that ignores the point, and a pick cast from the camera the last frame
drew. Settled in Chromium: picks land on the ground and project back to the
pixel they were taken at, the sky and the ground past the canvas's edges are
misses, a pick aimed at a mountain's face lands up on it, and three wheel
notches each left the ground under the pointer on the same pixel.

## [1.0.0-alpha.1.38.0] - 2026-11-04

A region drawn on a placement becomes ground: an element is drawn only where
its footprint reaches, the same on every tile of the world, and continuous
across the seams between them.

### Added

- **Footprinted elements.** A placement may carry a `footprint`, and is then
  drawn only where it reaches. No generator in the registry was changed, and no
  generator reads one: `applyFootprintedElement` in the new
  `js/environment/footprinted.js` runs the element on a copy of the field
  (`cloneField` in `js/environment/elements.js`) exactly as it was written, and
  blends the copy back through the footprint's weight - all of it inside, none
  outside, in proportion across the feather. So an element added later is
  clippable without having been written to be. The element takes from the
  seeded stream what it always took, whatever the footprint covers, so every
  placement after a clipped one is laid out as it would have been. A strip the
  copy cut is recorded on the field, where the flight model finds it. A drawn
  body of water leaves the sea's level where it was: the level is what a
  renderer animates across the whole tile, and raising it to a body drawn on
  high ground would flood the tile below that line. `buildEnvironment` and the
  Matter API's `createEnvironment` both draw through it, so a host and the game
  still lay the same world from the same description, and a placement with no
  footprint is drawn exactly as before.
- **Footprints wrap.** Given the canvas size, `footprintWeight` measures a
  region against the nearest of its repeats a canvas width apart rather than
  only against itself, so a region drawn over one edge of the canvas carries on
  across the opposite edge. `footprintSampler` is the same answer made ready to
  be asked at every vertex of a tile: the square round the region is worked out
  once, and a repeat that cannot reach a point costs a comparison rather than a
  distance. The repeats are a union - a point weighs the strongest of them -
  and a region in the middle of the canvas weighs exactly what it did.
- **The built tile as a pattern.** A footprint is read in the canvas's frame,
  each vertex with its own tile's origin taken off, so the same placement lands
  at the same canvas coordinate on every tile and the built square is the
  pattern the endless world repeats rather than an island in the middle of it.
  It is drawn on each tile's own ground, generated from that tile's own seed,
  so anything an element works out from the ground is worked out where it
  lands. `docs/api.md` describes the `footprint` a host can now hand the Matter
  API, and `docs/terrain.html` how one is drawn.

Held in Node by `test/footprints.test.js` - a region over either edge weighs
the same either side of it, the seam's two edges weigh the same only with the
wrap on, a region in the middle is unchanged, and the repeats never weaken a
weight or push it past whole - by the new `test/footprinted.test.js` - no
footprint draws what it always drew, the whole element inside and bare ground
outside with a proportional blend between, the seeded stream kept, the sea left
at its level, a strip recorded, and no generator in the registry reading a
footprint - and by `test/environment-tiles.test.js`, which lays the tiles the
way the terrain does: the same placement covering the same vertices on tiles
four apart, the ground at a seam the same from both tiles, and a level filling
each tile's own low ground inside one footprint. Each of those rejected the
defect it names when it was put back: the compositor left unwrapped, a region
read in the world frame, a drawn body raising the sea, a strip lost from the
copy, the wrap trying only the region itself, and an unreadable footprint
skipping its element and its draw from the stream.

## [1.0.0-alpha.1.37.0] - 2026-11-04

The pointer and the keys reach a canvas: the view over one can be turned,
slid, zoomed and moved, and put back where it opened.

### Added

- **The pointer on a canvas.** The renderer's own canvas listens for the
  pointer, once, for as long as the page is open, and every handler stands down
  unless a canvas is open - so the flight is left alone by construction, and
  over a flight the wheel and the right button are the browser's as they always
  were. A press the camera takes is captured, so a drag carried over the palette
  or the control list stays the drag it began as and presses nothing. The wheel
  listener is registered non-passive, so it zooms the view rather than the page;
  the right button's menu is kept off a canvas, because `shift` and the right
  button pans; and `touch-action: none` is set for a canvas and taken off with
  it, so a finger dragged across one is a gesture rather than a scroll. `Esc`
  during a drag ends the drag rather than the session.
- **A camera that moves.** The view over a canvas is an orbit about a point on
  the ground - a target, a distance, a yaw and a pitch, each a plain number -
  seeded from the framing a canvas has always opened on, so a session that moves
  nothing opens on exactly that frame. A drag turns it, the ground following the
  pointer, held off both poles at 10 and 85 degrees. A middle drag pans it, and
  so does `shift` with the right button, which is the pan a drawing tool will
  reach the view by and the one a trackpad with no middle button has. The wheel
  zooms by a share of the distance, out no further than the whole canvas and in
  no nearer than 2% of it. `W`/`A`/`S`/`D` and the arrows move across the ground
  the way the view faces, by the clock's real delta - the simulation's step is 0
  for as long as the builder is open - at half the distance a second, and
  `Home` puts the opening view back. The target stays over the canvas and the
  camera stays 40 units clear of the ground under it. All of it is
  `js/build-camera.js`, pure and returning new state, with the renderer's side a
  few lines in `js/main.js`.
- **The canvas's control list names all of it**: `Drag - Orbit`,
  `Middle Drag or Shift+Right Drag - Pan`, `Wheel - Zoom`,
  `W/A/S/D or ↑/←/↓/→ - Move` and `Home - Reframe` above the three it had. The
  mouse rows are the gesture table's own entries and the key rows the lists the
  frame reads, so the list cannot name an input the canvas does not answer to.
  The cheat sheet carries the same as a **Builder canvas** table.

### Changed

- **A canvas's far plane reaches further.** `CANVAS_FAR` is 2.5 rather than 2.
  The camera can now be taken to a target at a corner of the canvas at the
  framing's distance, and from there the opposite corner is 34958 units away on
  the default canvas - past the 32000 the old multiple drew to. The new one
  covers the framing's distance and the diagonal from wherever the camera can
  go.
- **The element editor waits for Select's panel.** `L` moved to the builder in
  `1.0.0-alpha.1.34.0`, which left the element editor with no way in. It stays
  unreachable until Select's panel carries the environment's own ranges as a
  section of its own, rather than gaining an interim key or row that would have
  to be retired; the roadmap item that builds that panel now says so.

Held in Node by `test/build-camera.test.js`, which drives every gesture over
the state - the opening frame against the framing to the unit, each clamp, a key
move at every yaw and its elapsed time, and the far plane against every corner
from every place the camera can be taken, which fails at the old multiple - and
by `test/controls-help.test.js` for the list. The wiring is read off
`js/main.js` in `test/page.test.js`, and each new assertion there rejected the
defect it names when that was put back: a passive wheel listener, a press
handled off a canvas, `touch-action` left on for a flight, `Esc` leaving from
under a drag, held keys moved on the stopped clock, the right button's menu
taken from a flight, and held keys outliving the canvas. Settled in Chromium
with real input: each gesture moves the view as described and nothing else,
the page neither scrolls nor zooms, a held `W` moves the target and stops with
the key, and the camera taken low and close over a hill stays above it.

## [1.0.0-alpha.1.36.0] - 2026-11-04

A started canvas says how to leave it, and can be left by a pointer and a
finger as well as by a key.

### Fixed

- **A canvas has a way out on it.** A canvas started from the picker drew its
  tile and then answered nothing a pilot would try. Driven in Chromium from the
  title screen and from the pause menu: a click, a drag, the wheel and a right
  click left the camera where the hold put it, and `P`, `Enter`, the arrows,
  `H` and `Tab` changed nothing. `Escape` and `Backspace` did leave, but
  nothing on the canvas named either one - the picker's `ESC TO LEAVE` went
  with the picker, the flight's control list came off with the flight's chrome
  - and there was nothing to click, so a pilot without those keys in mind had no
  way back and a pilot on a touch screen had none at all. Nothing was broken in
  the item that drew the canvas; everything that gives a canvas a surface had
  been queued behind work that draws nothing a pilot can see.

  A canvas now carries a **palette** down the left. It holds only the tools
  that work, read off `paletteTools` in the new `js/build-tools.js`, so it opens
  as `SELECT`, lit as the live tool, and `ACCEPT AND EXIT` across the foot of
  the column - buttons named in text until the builder's marks are in the
  repository, each tall enough for a fingertip. Every tool joins it as it is
  built, in the place the twelve give it, so the column never offers a tile that
  does nothing.

  The tile, `Escape` on a canvas and the picker's `BACK` are **one way out**:
  each calls `requestLeave` in `js/build-mode.js`, and leaves on its answer. With
  nothing a session could keep, the answer is to go, and it returns to
  whichever menu opened the builder with a paused flight where the pause left
  it. The confirms that ask first will be asked from that same call, so the
  three ways out cannot come to ask different questions.

  **`Backspace` comes off the canvas.** It still leaves the picker, which is a
  panel like any other, but on a canvas it is kept for deleting a placement -
  the key labelled delete on a Mac - and a key that left the builder in one
  press would be the worst key to share with a delete. The one list of close
  keys is now `PICKER_CLOSE_KEYS` and `CANVAS_LEAVE_KEYS`, read by
  `leavesBuilder` for whichever screen is showing.

  And the canvas has its own **control reference**, drawn the way the flight's
  is, in the same corner and under the same name: open when a canvas opens,
  collapsed to `H - CONTROL REFERENCE` and opened again by `H` or a click. Its
  rows are `BUILD_HELP_ROWS` in `js/controls-help.js`, each written from the
  constant its handler reads, so it lists `Esc`, `H` and `F2` - the keys a
  canvas answers to - and nothing planned.

  Held in Node by `test/build-mode.test.js`, the new `test/build-tools.test.js`
  and `test/controls-help.test.js`; the wiring is read off `js/main.js` in
  `test/page.test.js`, and each new assertion there rejected the defect it
  names when it was put back - the tile leaving without asking, the picker's
  `BACK` doing the same, leaving without reading the answer, the palette drawn
  over the picker, and `H` read after the way out. Settled in Chromium from both
  menus, by the tile and by `Escape`: each lands on the menu that opened the
  builder, the paused flight does not move, `Backspace` leaves the canvas where
  it is and still leaves the picker, and on a 390-pixel touch screen a tap on
  the 44-pixel tile leaves.

## [1.0.0-alpha.1.35.0] - 2026-11-04

The two things the builder's first release got wrong about the screens either
side of it: the flight it was opened over, and the row it left on the title
screen.

### Fixed

- **Leaving a canvas gives the paused flight back.** A flight paused mid-air,
  taken into the builder and onto any canvas, came back to the pause card with
  the aircraft at the start of the flight: measured in Chromium at 88 units in
  one session and 179 in another, position and heading both gone. A session
  that opened the picker and left it without starting a canvas lost nothing, so
  it was the canvas being put back that moved the aircraft rather than the
  builder being opened.

  `refreshWorld` resets the aircraft whenever the world it laid reports a
  rebuild, and restoring a flight's ground after a canvas always reports one -
  the canvas had released every tile, and the record it wrote is not the
  flight's world. Both of those are honest. What was wrong was the conclusion:
  a rebuild means the ground under the aircraft changed, which is right when
  the settings panel picks another world and wrong here, where the ground being
  laid back down is the ground the pilot was already flying over.

  So a caller can now say which it asked for. `refreshWorld({ restored: true })`
  is a world being laid again rather than chosen, and leaving a canvas says so
  for any flight that has begun. Before launch there is nothing to keep, so a
  canvas left from the title screen still opens the waiting aircraft at the
  start the settings panel holds. The other seven callers pass nothing and
  behave exactly as they did.

  The reading itself moved out to `startsAfresh` in `js/flight-state.js`,
  beside the rest of what a start means: a rebuilt world, a start that changed
  on its own, and a world restored, in the order they settle it. It is the
  conclusion that was wrong rather than the arithmetic, and a conclusion can be
  tested in Node while the renderer it is drawn in cannot - so
  `test/flight-state.test.js` drives it over a stand-in aircraft and holds that
  a restored world leaves a flight's position, rotation, speed, throttle and
  `airborne` exactly as they were. The sequence in `leaveBuilder` needs ground
  to lay, so what it passes is read off the source in `test/page.test.js`, the
  way every other wiring check there is. Settled on the running page as well:
  the three sessions the defect was measured in now move the aircraft 0 units,
  and with the fix taken back out the canvas session shifts it 88.8 units to
  the start again.

- **The title screen drops the builder's entry when a game mode is chosen.** A
  mode can be chosen from the title screen's own `GAME MODES` panel before
  anything has flown, and the run is live from that moment. The pause menu
  answered for that and dropped its row; the title screen did not, so
  `INTERACTIVE ENVIRONMENT BUILDER` sat last on the start menu while both
  choosing it and pressing `L` opened nothing - the dead row that menu's own
  comment calls the one thing a row under the cursor should never be.

  `startMenuEntries(ready)` now reads `START_MENU_ENTRIES` the way
  `pauseMenuEntries(ready)` has always read the pause menu's, over a filter the
  two share so they cannot come to drop different rows for one reason. Both are
  synced from the one place that already held the pause menu to
  `builderReady()`, rather than the title screen getting a second reading of a
  predicate that exists to be read once. A cursor left on the row as it goes is
  clamped onto the list by `setMenuEntries`, which the pause menu had already
  proven. Confirmed in Chromium: choosing `RUNWAY LANDING` from the title
  screen takes the start menu from five rows to four, and the entry comes back
  with the mode.

## [1.0.0-alpha.1.34.0] - 2026-11-03

The first five items of the interactive environment builder: the way in, the
canvas to start from, the picker that chooses one, the one tile a canvas is,
and the vocabulary every drawing tool after them is written against.

### Added

- **The builder is on both menus, and on the key that already meant edit the
  world.** `INTERACTIVE ENVIRONMENT BUILDER` is the last entry on the title
  screen and on the pause menu, and `L` opens the same thing. All three go
  through one function, which remembers which of them was used so the way out
  returns there - three ways into one editor are three things that can
  otherwise drift into opening slightly different ones.

  The entry comes off the pause menu while a game mode is running, under the
  one predicate the key has always been ignored by: a mode brings its own
  ground with it, so there is nothing there for the builder to be building. The
  menu and the key read that predicate once rather than each working it out, so
  the card and the keyboard cannot come to disagree about when the builder is
  reachable - and a row that opened nothing is the one thing a row under the
  cursor should never do.

  The entry is 31 characters, nearly twice the next longest label either card
  carries. Both cards close up below 480 pixels wide - less space between the
  letters, less padding round the pause card - so the longest row stays on one
  line at 320 rather than wrapping past the height the card was given.

- **Blank Canvas, a sixth environment to build on.** Flat ground under grass
  and nothing else: `maxHeight` at 50 and `scale` at 0.5, which is the least
  shape the base range allows and still ground with a normal to catch the light
  rather than a plane with none.

  It sits beside `ENVIRONMENTS` rather than in it. Everything in that list is a
  world the settings panel offers to fly and the documentation tests are held
  to, and flat green country is a poor thing to fly over - it is a thing to
  build on. So `BUILDER_ENVIRONMENTS` is the five plus the one, `getEnvironment`
  resolves it by name like any other world, and `isEnvironmentId` still answers
  for the five.

- **The picker the builder opens on.** Six cards in two columns, each a label
  band over the line that says what ground it starts from, with `START` and
  `BACK` beneath them and Highlands marked as the canvas chosen. One menu under
  one cursor across two lists, the way the settings panel is drawn.

  The five preset cards are read off the environment registry rather than
  written out, so a preset added later is a card without an edit here. The
  picker is the builder's first screen rather than a gate in front of it, so
  `BACK` - and `Esc` - leave the builder entirely, for whichever menu opened it.

- **The canvas is one tile.** A build session draws the square an environment
  describes and nothing around it: 16000 units, which is what one tile already
  is, so nothing is resized and what changes is how many are drawn. The four
  edges are the extent of what is being built rather than a wall anything can
  reach.

  It goes through the arithmetic the endless grid already uses, asked for a
  reach of nothing, rather than down a second path with its own idea of which
  tile is which. The camera is held over the middle of it, and the two things
  that keep the end of the world out of frame during a flight - the far plane
  at `TILE_REACH` and the fog - are stood down for as long as the canvas is
  open, so its far corner reads as ground. Leaving puts all of it back.

  **The flight's own ground is untouched.** `TILE_REACH` is what it was, the
  nine tiles are laid out again on the way out, and nothing wraps an aircraft
  position.

- **Footprints: a region on a placement.** `js/environment/footprints.js`
  declares the five kinds a pointer can draw - a disc, a closed outline, a
  dragged stroke, a rectangle and an ellipse - in the canvas's own frame, and
  `footprintWeight` says how much of one covers a point: nothing outside it,
  everything well inside, and eased across the feather at its edge.

  The frame is the canvas's rather than the world's because that is what makes
  a built tile a pattern: each tile subtracts its own origin before asking, so
  the same region lands in the same place on every tile. The feather defaults
  to a multiple of the field's own sampling rather than to a number, so the
  softness of an edge is a property of how finely the world is drawn - a region
  that ended inside one cell would end at a cliff whatever that cliff was drawn
  at. `footprintBounds` is the square round a region, which is the only thing
  the tiling needs from one.

  A stroke is one stamp swept whole along the way the drag went, so the swathe
  follows the drag in whatever direction it was made rather than only along an
  axis, and the suite reads it at every 15 degrees of the circle - the error a
  turned stamp can carry comes back to nothing on both axes, so a single
  diagonal would pin one sample of it.

  Nothing generates from a footprint yet. It is the vocabulary every drawing
  tool after this reads, and a placement with no footprint is exactly what a
  placement is today - so every preset, every test and the element editor are
  unchanged.

### Changed

- **`L` opens the builder rather than the element editor.** The key already
  meant "edit the world" and the builder is what that means now, so the
  constant moved to `js/build-mode.js` and the reserved-key guard says
  `ENVIRONMENT BUILDER` is what the key is already doing - a notice that still
  named the old panel would be the panel telling a pilot the wrong thing about
  a key it does not open.

  The element editor is otherwise unchanged and still does the one thing the
  builder does not yet offer, which is moving an environment's own ranges
  across the whole world. It has no key of its own in the meantime; its home
  inside the builder is queued work and a decision the plan deliberately left
  open.

- **Every panel opener stands the builder down**, the way each of them already
  closes the other three. A panel left open behind another is one that comes
  back out from under it, and the builder is the one of the five that is the
  world rather than a card over it - so standing it down puts the flight's
  ground, camera and fog back as well as closing the session.
