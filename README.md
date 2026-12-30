# Pilot Matter ![favicon](favicon.png)

`Ctrl + click` to view [pilot-matter documentation](https://isocialpractice.github.io/pilot-matter/docs/index.html)

`Ctrl + click` to [play](https://isocialpractice.github.io/pilot-matter/index.html)

A browser-based 3D flight simulator built with [Three.js](https://threejs.org/). Fly over five procedurally generated worlds - highlands, a river basin, canyon country, a dune sea, and a lakeside town - each assembled out of elements that are drawn by algorithm rather than placed as assets, all rendered in real time with no build step required.

![screenshot placeholder](banner.png)

## Documentation

The manual lives on the [documentation site](https://isocialpractice.github.io/pilot-matter/docs/index.html).
This README is the front door: what it is, how to run it, and the keys. Every
section below links to the page carrying it in full.

| Page | Holds |
|------|-------|
| [Quickstart](https://isocialpractice.github.io/pilot-matter/docs/quickstart.html) | A clone to a climb in about a minute |
| [Getting started](https://isocialpractice.github.io/pilot-matter/docs/getting-started.html) | What a browser needs, and every way to serve it |
| [Features](https://isocialpractice.github.io/pilot-matter/docs/features.html) | Everything the simulator does |
| [Controls](https://isocialpractice.github.io/pilot-matter/docs/controls/index.html) | Every key, and the menus behind them |
| [The flight model](https://isocialpractice.github.io/pilot-matter/docs/flight-model.html) | Throttle, lift, stall, and what a runway does to an arrival |
| [The terrain](https://isocialpractice.github.io/pilot-matter/docs/terrain.html) | Noise, elements, the five worlds, and the world with no edge |
| [Simulator API](https://isocialpractice.github.io/pilot-matter/docs/api.html) | The Pilot API and the Matter API, side by side |
| [Project structure](https://isocialpractice.github.io/pilot-matter/docs/project-structure.html) | Every file and what it holds |
| [Testing](https://isocialpractice.github.io/pilot-matter/docs/testing.html) | What the suite covers |
| [Cheatsheet](https://isocialpractice.github.io/pilot-matter/docs/cheatsheet.html) | Keys, options, elements, and calls on one page |

[QUICKSTART.md](QUICKSTART.md) and [CHEATSHEET.md](CHEATSHEET.md) are the same
two pages as Markdown, for reading without a browser.

## [Features](https://isocialpractice.github.io/pilot-matter/docs/features.html)

- **Arcade flight model** - pitch, roll, and bank through coordinated turns, with a throttle lever the airspeed chases, airspeed-driven lift, and a wing that stalls when the speed decays
- **The world as data** - eleven environment elements, each declaring the ranges it can be configured through and the algorithm that draws it, assembled into five worlds and regenerated on the spot
- **An element editor** - the world being flown as the elements it was assembled from, with any range one of them declares movable and the ground drawn again from the algorithm. `L` opens the builder, which carries these rows on Select's panel as one section an element
- **An environment builder** - `L`, or the last entry on either menu, opens the world as a canvas: six to start from, Blank Canvas among them, drawn as the one tile the endless world repeats with the camera held over it
- **Sculpting the ground by brush and by region** - a `SCULPT` tile whose tools open in a menu beside it - walked with the arrow keys, `Home` and `End`, shut back to the tile with `Escape` - and as icon cards in folding groups on its panel, drawn one of two ways. A **brush** is swept along a path and is measured in world units - a radius, a strength, one of four falloff curves and a spacing, which is how far it travels between readings of the ground - drawn on the ground as two rings under the pointer. A **region** is the shape a drag spans, chosen from four on its own `SHAPE` row, with a band at its edge the ground eases across; `[` and `]` resize whichever of the two the live tool has, `Ctrl` held works the tool the other way, `Shift` held smooths a brush, and `Shift` pressed once a region's drag is under way keeps its box square. Fifteen tools are built, in four groups. `SHAPE` holds Raise and lower; Smooth; Flatten, levelling the ground to the height under the stroke's first point or to one typed or picked off the ground with `PICK LEVEL`; Terrace, stepping the ground into level benches of a set height, from soft contours to cut steps; Pinch and sharpen, pushing the ground further from its neighbours for crags no smoothing can make; and Smudge, carrying the ground the stroke starts on along the stroke. `CARVE` holds Dig, cutting a region into a pit with a flat floor at a set depth and a wall at a set angle, filled with water where its switch asks. `WEATHER` holds Noise, roughening the ground with the same fractal noise the world is shaped from and taking it out again with `Ctrl`; Thermal erosion, slumping every slope steeper than its angle of repose over a set number of passes; Hydraulic erosion, raining a set number of drops on a region under a seed and cutting gullies where they run and laying what they carry in the hollows; and Dunes, ridging a region across a wind heading and laying sand as it draws. `REGION` holds Hills, filling a region with rolling hills drawn from a range of heights and widths under a seed; Plateau, raising a flat top with a steep wall and a scree apron at its foot; Coastline, keeping a region as land and taking the ground beyond its beach under the sea, so an island is one stroke; and Copy ground, laying the ground from somewhere else on the canvas inside the region, turned, mirrored and brought to the level of the ground it lands on. Every stroke and every region is a placement of its own, replayed over the ground in the order it was drawn
- **Undo, redo and an outliner** - `Ctrl+Z` takes back the last change to the world and `Ctrl+Shift+Z` or `Ctrl+Y` puts it back; an `OUTLINER` section lists every placement in the order it was drawn, where a row selects it, renames it, hides it from the canvas while building, or locks it against Select and Erase
- **Snapping, and a view that frames what is selected** - `GRID` and `ANGLE` on the dock's bar snap the gumball's moves and turns, their sizes in the builder's settings; `F` turns the view onto the selection, keeping the angles the pilot arranged
- **A tool without pointing at it** - `Ctrl` held on a canvas reaches Select over whatever is live and the release puts that tool back, the edit in hand untouched - except with Sculpt live, where `Ctrl` is the brush's own modifier; and every tool carries a key of its own, shown on its tile and movable on the builder's settings
- **Worlds to start from** - built worlds ship under `worlds/`, each with a name, a line saying what it is and a picture: `STARTER WORLDS` on the `SAVE / LOAD` dock opens one on the canvas, and a row among the settings' worlds flies it
- **A world with no edge** - the square an environment describes is one tile of an endless grid of them, drawn out further than the camera can see, so there is always more ground ahead, and each tile settled against the tiles beside it as it is laid, so there is no join anywhere in it
- **A day to fly through** - the sun walks across the sky and the light, the fog, and the water's sheen warm and cool with it
- **Weather to fly in** - a cloud deck, rain that rides with the aircraft and shears downwind, and lightning over the sky, set from the settings panel and lit by whatever hour the day has reached
- **Eight game modes** - Runway Landing, Flying through Loops, Dead Stick, Cargo Run, Search and Rescue, Traffic Pattern, Canyon Run and Photo Survey: three or four stages each, each getting harder at exactly the thing it is about, with every stage timed against your own best. A landing is scored on where down the strip it touched, how far off the middle, how hard, and how square; a course past its first stage lays its gates over, so a loop has to be flown at the angle it was laid at
- **Flown, not just arrived at** - a traffic pattern marks every leg of the circuit on how near its heading and its height it was held, so the landing is a fifth of the score rather than all of it; a canyon run counts a cut only when it is crossed inside the walls and under the ceiling, so climbing over the top is not a way through; and a photo survey counts a landmark only when the shutter goes with the aircraft inside the height, the range and the heading the brief asked for
- **Flying with no engine** - a dead stick opens with the lever already useless, and a cargo run that spends the last of its budget ends up in one. The nose sets the airspeed instead of the throttle, so a strip is reached by a glide that was planned rather than a descent that was flown
- **Instruments** - a HUD, a north-up minimap, an artificial horizon reading the aircraft's own nose and wings, and a photo mode that clears all of it for the one frame it captures
- **A simulator API** - fly the aircraft over a host's own world, or a host's own aircraft over this one
- **Zero build step** - runs directly in the browser via ES modules and an import map

The [full list](https://isocialpractice.github.io/pilot-matter/docs/features.html)
has all of it.

## [Getting Started](https://isocialpractice.github.io/pilot-matter/docs/getting-started.html)

### Prerequisites

A modern browser with ES module support (Chrome, Firefox, Edge, Safari). No
Node.js, no bundler, no install needed - Three.js is loaded from a CDN. Node 18
or newer is needed only for the bundled server and the tests.

### Running locally

Because ES modules require a server context, open the project with any static
file server. The bundled one needs no install and no dependencies:

```bash
npm run serve           # http://localhost:8080
npm run serve -- 3000   # or pick another port (the PORT variable works too)
```

Any other static server works just as well:

```bash
# Python
python -m http.server 8080

# Node (npx, no install)
npx serve .

# VS Code
# Install the "Live Server" extension and click "Go Live"
```

Then open `http://localhost:8080` in your browser.

## [Controls](https://isocialpractice.github.io/pilot-matter/docs/controls/index.html)

| Key | Action |
|-----|--------|
| `W` / `↑` | Pitch up (nose up) |
| `S` / `↓` | Pitch down (nose down) |
| `A` / `←` | Roll left |
| `D` / `→` | Roll right |
| `Q` | Yaw left |
| `E` | Yaw right |
| `Shift` | Throttle up (hold to open the lever) |
| `Ctrl` | Throttle down (hold to close it) |
| `Space` | Level off: trims the climb to zero, holds the altitude, and eases the nose to level. Needs an engine |
| `C` | Cycle camera (chase, cockpit, orbit) |
| `P` | Pause / resume, and open the pause menu |
| `O` | Open the settings panel, and close it again |
| `L` | Open the interactive environment builder, and `Esc` to leave it |
| `M` | Mute or unmute the engine and wind |
| `H` | Collapse the control list to a hint line, and open it again |
| `Tab` | Show or hide the instruments |
| `R` | Reset aircraft to starting position |
| `F2` | Take a picture: clears the screen for one frame and downloads the view as a PNG |

On a phone or a tablet, the simulator draws its own controls instead: two
crosses of pads along the bottom of the screen, and the device itself as the
stick for pitch and roll. Neither is offered to a machine that has keys.

In any menu, `W`/`S` or `↑`/`↓` move between entries and `Enter` or `Space`
chooses one. The mouse works the menus too: the pointer moves the cursor and a
click chooses. In the settings panel, the control settings panel and the element
editor, `A`/`D` or `←`/`→` step the value under the cursor through its settings,
and a click on a row holding a value steps it the way the click reads: left of
the middle steps it back, right of it steps it on. `Esc` backs out.

A number is also typed rather than stepped to, in the two panels that hold one:
a digit at a row holding a figure starts it, `Enter` takes it, and the figure
goes through the validator the stepping goes through, so neither route allows
what the other refuses. A start altitude of 1390 feet is four presses that way
and 139 the other.

What the keys mean is itself a setting. The `CONTROL SETTINGS` entry, on the
start screen and in the pause menu, reads each attitude axis either way round -
`DIRECTIONAL` points the key where the aircraft goes, `INVERTED` points it where
a stick would - carries that reading through to a device flown by tilting it,
and opens the attitude up to a full turn in pitch and in roll for a pilot who
wants to fly a loop. All of those are off by default.

Flying by tilt is a setting as well, rather than whatever the machine happens to
be: it opens on the machine's own answer, and a tablet with a keyboard can ask
for the device while a phone can ask to be left alone. How far the device is
turned before it asks for anything is a row beside it.

Which key is which is a setting too: the panel has a row per control and per
instruction, each taking the next key pressed as its own, a refusal for a key
another row already holds or the game reads for itself, and one row that puts
the whole map back. A refused row says what has the key - `W IS PITCH UP`,
`P IS PAUSE` - rather than only that the press did not land, because a control
surface on `P` would be an aircraft that paused itself every time it rolled.
Reset is the one row that may be left on no key at all. The panel also says which
controls hand the aircraft back after a level off - the throttle is on that
list out of the box, and a nudge of the lever on an approach is what clearing
it is for - and whether the list of every key is up, which is where the `H`
key's answer is now remembered. That list is a row inside the panel, and is
written from the map rather than from the keys the game shipped with.

**Tip:** Flight begins in the air and already climbing, at 80 knots and 1390 ft
with the throttle set at 20%. That airspeed is the stall speed itself, so the
wing is carrying with nothing in hand: opening the throttle is the first thing
to do. The rules behind all of it are written out in
[How the flight model works](https://isocialpractice.github.io/pilot-matter/docs/flight-model.html).

The [loading screen, the menus, the settings panel, the control settings, the
game modes, the sound, the photo mode, and the
instruments](https://isocialpractice.github.io/pilot-matter/docs/controls/index.html)
each have a page of their own.

## [How It Works](https://isocialpractice.github.io/pilot-matter/docs/flight-model.html)

The physics is arcade, not aerodynamic. Four rules carry it: the throttle is a
lever the airspeed converges on rather than a shove, lift is read off the
square of airspeed and capped at the weight, the wing stalls below 40 units/s,
and the ground is not a floor - a gentle arrival is survived and a dive is not.
A runway changes what an arrival means, giving it somewhere to be a landing
rather than a crash.
[Read it in full](https://isocialpractice.github.io/pilot-matter/docs/flight-model.html).

The ground is a `16000 x 16000` unit plane displaced by seven octaves of
fractal Brownian motion, and everything over it is an environment element: a
registry entry carrying the ranges it can be configured through and the
algorithm that draws it. The square is one tile of an endless grid, each tile
seeded from its own place, drawn out as far as the camera can see and settled
against its neighbours as it is laid.
[Read it in full](https://isocialpractice.github.io/pilot-matter/docs/terrain.html).

## [Simulator API](https://isocialpractice.github.io/pilot-matter/docs/api.html)

The simulator is two halves that can be used without each other, and
`js/api/index.js` is the one module a host page imports to get either.

```javascript
import { createPilot, createEnvironment } from './js/api/index.js';

// The aircraft, flown against a scene, a terrain, and a model the host supplies
const pilot = createPilot({ scene, aircraft: myModel, terrain: myTerrain });
const { airspeed, altitude, heading } = pilot.update(dt);

// The world, as one detachable group anything can fly over
const world = createEnvironment({ environment: 'lakeside', runway: true });
scene.add(world.group);
```

The whole surface is written out in [docs/api.md](docs/api.md): every option
and everything that comes back for both halves, the contracts, the configured
start, the runways and the landing rules, the game modes, the worlds and the
elements, the day and the water, what the stability guarantee does and does not
cover, and a worked host page for each half.

`examples/host.html` is that host page, running. It works both halves side by
side, which is the shortest way to see that each genuinely works without the
other:

```bash
npm run serve   # then open http://localhost:8080/examples/host.html
```

## [Testing](https://isocialpractice.github.io/pilot-matter/docs/testing.html)

Unit tests cover the pure logic and run on Node 18+ with no dependencies to
install:

```bash
npm test        # or: node --test
```

[What the suite covers](https://isocialpractice.github.io/pilot-matter/docs/testing.html)
is the whole of it, the documents included: the API reference, this README, and
the pages of the site are all read back and checked against the code.

## [Tech Stack](https://isocialpractice.github.io/pilot-matter/docs/about.html)

| Library | Version | Purpose |
|---------|---------|---------|
| [Three.js](https://threejs.org/) | 0.160.0 | 3D rendering |

No frameworks, no bundler, no dependencies beyond Three.js. The documentation
site is the same: hand-written HTML, one stylesheet, one script, and no
generator, with its palette read off the project's own mark in
[DESIGN_LANGUAGE.md](DESIGN_LANGUAGE.md).

## License

MIT
