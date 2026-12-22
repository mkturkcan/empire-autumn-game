# Empire Autumn

![Storm King Highway at Pitching Point, morning mist on the Hudson](docs/gallery/ny218-d4520-dry.jpg)

A driving game for the browser. You drive, race or slide on six real roads in
Upstate New York in the middle of October, when the leaves turn. Each road is
rebuilt at full size from OpenStreetMap and the laser height survey of the USGS
(lidar). The picture is drawn live with three.js and WebGL 2.

**[Play it in the browser](https://kedikatstudios.itch.io/empire-autumn)** (itch.io, free) · [more pictures](docs/GALLERY.md)

Empire Autumn is an adaptation of [Strada](https://github.com/Leonxlnx/Strada)
by Leonxlnx and the Strada contributors (MIT). Strada's fictional mountain road,
its cars, its physics, its sounds and two songs are the base. New here are the
six real roads, weather, forests, villages, signs, races and events, the garage,
three more cars and the export for Isaac Sim.

[Start](#start) · [The six roads](#the-six-roads) · [Controls](#controls) · [Playing](#playing) · [Graphics](#graphics) · [How the roads are built](#how-the-roads-are-built) · [Tools](#tools) · [Limits](#limits) · [License](#license)

## Start

You need [Node.js](https://nodejs.org) 22.12 or newer and a desktop browser with
WebGL 2 and graphics acceleration.

```sh
git clone https://github.com/mkturkcan/empire-autumn-game.git
cd empire-autumn-game
npm install
node tools/scan-fetch.mjs   # optional, once: 3.4 GB of scans from polyhaven.com
npm run dev                 # open the address that Vite prints
```

**The scans.** Asphalt, rock, bark, soil, walls and roofs are photographed
surfaces and models from [Poly Haven](https://polyhaven.com) (CC0). They are too
large for this repository. The tool downloads about 500 files, 3.4 GB, into
`public/scan/`. The game also starts and drives without them. Rock and asphalt
lose their grain then, in the light version stone walls look like concrete, and
the console of the browser reports the missing files.

**On Windows** you can double-click `Play Empire Autumn.cmd` instead. It
installs what is needed, offers to download the scans, builds the game and opens
it in a window of its own.

| Command | What it does |
| --- | --- |
| `npm run dev` | Server for development at http://127.0.0.1:5173 |
| `npm run build` | Finished site in `dist/`. It runs from any folder of any web host. With the scans it is over 3 GB; `node tools/build-lite.mjs` makes a small one without them |
| `npm run preview` | Shows `dist/` at http://127.0.0.1:4173 |
| `npm test` | All tests, one after another. `node tools/test-fast.mjs` runs several at a time |

The first visit takes longest, because the browser has to translate the shader
programs for your graphics card. It keeps them for later visits.

## The six roads

| Road | Address | From → to | Length | Highest point |
| --- | --- | --- | --- | --- |
| NY-23A Kaaterskill Clove, Catskills | `?route=ny23a` | Palenville → Tannersville | 7.2 mi (11.5 km) | 618 m |
| NY-431 Whiteface Veterans Memorial Highway, Adirondacks | `?route=whiteface` | Toll House → Whiteface Castle | 4.9 mi (7.9 km) | 1,398 m |
| NY-86 Wilmington Notch, Adirondacks | `?route=ny86` | Wilmington → Wilmington Notch | 7.8 mi (12.5 km) | 497 m |
| NY-9N Lake Shore Drive, Lake George | `?route=ny9n` | Fish Point → Indian Brook | 5.8 mi (9.3 km) | 185 m |
| NY-73 Cascade Lakes, High Peaks | `?route=ny73` | Owls Head → Mud Pond | 4.6 mi (7.4 km) | 671 m |
| NY-218 Storm King Highway, Hudson Highlands | `?route=ny218` | Cornwall-on-Hudson → West Point | 6.2 mi (9.9 km) | 189 m |

Every road has three times of day, with the sun where it stands over that road
on October 15, and five kinds of weather: dry, after rain, rain, thunderstorm and
snow. The road of the original game is still there under `?route=strada`.

**The front page** shows four featured drives: *Snow* on NY-431 below the summit
of Whiteface, *Rain* on NY-73 at Upper Cascade Lake, *First light* on NY-218 above
the Hudson, and *After the rain* on NY-23A near Bastion Falls. Each has its own
hour and its own car. A click starts it as a free drive with the cruise control
on, and you take over with W or ↑. You can choose while the road is still loading.
Races, events, all six roads, the garage and the settings are on the same page,
below the four pictures.

## Controls

| Action | Keyboard | Controller |
| --- | --- | --- |
| Accelerate | W or ↑ | Right trigger |
| Brake, then reverse | S or ↓ | Left trigger |
| Steer | A D or ← → | Left stick |
| Slide (handbrake) | Space | A |
| Boost | Shift or J | B |
| Shift down, up (*Paddles* in the settings) | Z, X | LB, RB |
| Back to the road, repaired | R | X |
| Change camera | C | Y |
| Look left, right, back | Q, E, B (hold) | Right stick |
| Cruise control in free drive | V | Press the left stick |
| Photo mode | P | View button |
| Pause | Esc | Menu button |
| Picture without display | H | – |
| Sound on, off; next song | M; N | – |
| Full screen | F | – |

Key names are positions on a US keyboard. On a touch screen pedals and a slider
for steering appear; two buttons or tilting the phone can take the place of the
slider.

## Playing

- **Free drive:** no clock. Start at any section or viewpoint, with or without
  traffic.
- **Race:** five computer drivers on 19 sprints of about a minute or along a
  whole road.
  They drive the same physics as you.
- **Time trial:** you against the ghost of your best run.
- **Events:** Today's challenge, Drift contest, Traffic slalom, Elimination and
  the Empire Tour over all six roads. Some open with your level.
- **Garage:** six cars, with paint, designs, wheels, body parts and a plate. All
  makes and models are invented.
- **Replay** after a race, and a **photo mode**.
- **Private drive:** two players on one road with an invitation code. This needs
  the small server in `server/index.js` at `/api/drive` on the same site. The
  edition on itch.io leaves it out.

Saved games stay in the browser.

## Graphics

*Settings › Video › Graphics* has six presets: *Low, Medium, High, X-High, Ultra*
and *Cinematic*. **Auto** is the default. It reads the name of the graphics chip,
or measures it when the name says nothing, and picks a preset. *Adaptive
resolution* lowers the number of pixels when frames take too long. The view
distance and the plants never change while you drive.

*Low* is a light version of the game with shorter shader programs, smaller
pictures and fewer plants, for older graphics cards, graphics built into the
processor, phones and every Mac. A change between *Low* and any other preset
loads the page again.

**Macs.** Every Mac starts with the light version, because in Chrome Apple's
shader compiler gave up on the long programs of the full game.
A Mac with a strong chip (M4 Pro, M5 Pro, every Max and Ultra) gets more: surfaces
at full size, walls of single stones near the road, more undergrowth and a longer
view. The picture has every pixel of the screen up to 3840 × 2160. The scene is
drawn at 55 to 100 percent of each side, as fast as the chip allows, and put
together from several frames. On other computers you can look at it with
`?lite=1&metal=1&power=2.4` in the address.

In the address, `?route=<name>` chooses the road, `?lite=1` the light version and
`?lite=0` the full one. The code is in `src/fidelity.js`, `src/scelta.js` and
`src/leggero.js`.

**Speed.** On our test computer (GeForce RTX 5090, Ryzen 9 9950X, Chrome on
Windows 11) a heavy stretch of each road ran at 54 to 90 frames per second at 4K
on *Cinematic* on December 22, 2026. The page took about 10 GB of memory there,
6 GB of it on the graphics card.

## How the roads are built

| Data | Source | Detail |
| --- | --- | --- |
| Roads, bridges, water, buildings, names | [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, ODbL | downloaded on December 21, 2026 |
| Height of the ground | USGS 3DEP lidar, public domain | 2 m pixels within 450 m of the road, 10 m pixels farther out |
| Land cover | NLCD 2021 (USGS), public domain | 30 m pixels: kind of land, share of tree canopy |

**Real** are the line, the height and the banking of the road, the ground beside
it, the mountains around it, lakes, rivers, brooks and waterfalls, the outlines
of 987 buildings near the roads, side roads and parking, the names, and the
position of the sun. Where the lidar data shows the pavement beside the line on
the map, the road was moved onto it, by 2.8 m at most.

**Invented** are single trees, plants and stones, the look of the buildings, the
width of the pavement (the map has none), poles, fences, parked cars, farm
stands and decorations. The data says how dense a wood is and how many conifers
it has, not where a tree stands. No photographs of the roads were used.

Measured on December 21, 2026: the middle of the road lies on average 0.10 to
0.21 m from the points of the map, and its height is at most 0.38 m off the
lidar data, bridges left out. [docs/real/](docs/real/README.md) has the numbers,
maps and profiles of each road.

To build a road again:

```sh
node tools/real-fetch.mjs ny23a    # downloads OSM and 3DEP into temp/real/ny23a/
node tools/real-route.mjs ny23a    # builds public/real/ny23a.json
node tools/balze.mjs ny23a         # big rock faces
node tools/real-light.mjs ny23a    # shade of the ridges and reflected light
node tools/road-cards.mjs          # facts for the menu
```

No tool downloads the land cover. Put the NLCD 2021 rasters of the area into
`temp/real/<road>/` as `nlcd_cover.tif` and `nlcd_canopy.tif` first (from the
MRLC web service, uncompressed GeoTIFF, EPSG:26918). Without them the tool
guesses the woods from the steepness of the ground.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/` | The game. Plain JavaScript modules, no framework. Many have Italian names, as in the original; the first lines of a file say what it does |
| `public/` | Models, pictures, sounds and the data of the roads |
| `art/` | Blender files and Python scripts of the original game |
| `tools/` | Scripts that build data, take pictures, measure and check |
| `tests/` | Tests for Node's own test runner |
| `server/` | The meeting place for the private drive |
| `docs/` | Pictures, measurements of the roads, the Isaac Sim guide |

`src/main.js` holds the game loop, `src/route.js` the road and the ground,
`src/renderer.js` the picture.
The physics of the car is in `src/drive.js` and `src/chassis.js`.

## Tools

Run them from the project folder. Those marked † open the installed Chrome and
use the graphics card. Most of these also need a server in a second window:
`npx vite --config tools/vite.still.mjs`. The first lines of each tool explain
its options.

| Tool | What it does |
| --- | --- |
| `tools/shot.mjs` † | Still pictures. Example: `ROUTE=ny23a node tools/shot.mjs temp/out 6010:afternoon:0:3` (meters from the start, light, camera, weather) |
| `tools/gallery.mjs` † | Takes the pictures of the gallery again |
| `tools/motion.mjs`, `tools/pops.mjs` † | Find things that jump, shimmer or appear suddenly |
| `tools/perf-probe.mjs`, `tools/gpu-passes.mjs`, `tools/memory.mjs` † | Frame times, time of each part of the picture, memory |
| `tools/race-check.mjs` | Races every sprint without a browser |
| `tools/real-verify.mjs` † | Compares a road with the survey |
| `tools/check-names.mjs` | Lists every sign with the source of its text |
| `tools/check-standing.mjs` | Looks for objects that float or are sunk |
| `tools/garage.mjs`, `tools/foglie.mjs`, `tools/chiome.mjs` | Build the added cars, the leaves and the far crowns |
| `tools/itch-zip.mjs` † | `npm run itch`: a small package for itch.io |
| `tools/export-usd.mjs` † | Writes roads and cars as OpenUSD files for Isaac Sim, see [docs/ISAAC_SIM.md](docs/ISAAC_SIM.md) |

In PowerShell write `$env:ROUTE='ny23a'; node tools/...`.

## Limits

- The game was made and measured on one Windows computer with Chrome. Firefox,
  Linux, real phones and real controllers were not tried.
- *Cinematic* needs a very fast graphics card.
- The version for Macs was made on that Windows computer too. Its speed on a real
  Mac has not been measured yet.
- Trees change into simpler forms with distance. Some of these changes can be
  seen.
- The land cover has 30 m pixels and is from 2021. Small clearings and ponds are
  missing unless OpenStreetMap has them.
- Nobody has checked which of the shops are still open.
- The files for Isaac Sim were checked with our own tools only. They were never
  opened in Isaac Sim.

The game is not connected with New York State, the U.S. Geological Survey,
OpenStreetMap or any business named on a sign. It does not replace a map.

## License

**MIT** for the code, the models, the sounds and the pictures of the game, see
[LICENSE](LICENSE). It keeps the copyright line of the original game.

Two things have other licenses:

- **The road data** in `public/real/` is made from OpenStreetMap and stays under
  the **ODbL**: © OpenStreetMap contributors. See
  [public/real/LICENSE.md](public/real/LICENSE.md).
- **The scans** from Poly Haven are **CC0**.

[THIRD-PARTY.md](THIRD-PARTY.md) lists every source, file by file.

The six roads, the light, the weather and the tools were written with generative
AI (Claude).
