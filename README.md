# Empire Autumn

![Storm King Highway at Pitching Point, morning mist on the Hudson](docs/gallery/ny218-d4520-dry.jpg)

A driving game for the browser. You drive, race or slide on six real roads in
Upstate New York in the middle of October, when the leaves turn. Each road is
rebuilt at full size from OpenStreetMap and the laser height survey of the USGS
(lidar). The picture is drawn live with three.js and WebGL 2.

**[Play it in the browser](https://kedikatstudios.itch.io/empire-autumn)** (itch.io, free) · [more pictures](docs/GALLERY.md)

Empire Autumn is an adaptation of [Strada](https://github.com/Leonxlnx/Strada)
by Leonxlnx and the Strada contributors (MIT). Strada's fictional mountain road,
its cars, its driving model, its sounds and two songs are the base. New here are
the six real roads, weather, forests, villages, signs, a driving model with four
wheels, sprints and events, the garage, more cars, controls for phones, two more
pieces of music and the export for Isaac Sim.

[Start](#start) · [The six roads](#the-six-roads) · [Controls](#controls) · [Playing](#playing) · [Graphics](#graphics) · [How the roads are built](#how-the-roads-are-built) · [Adding to the game](#adding-to-the-game) · [Tools](#tools) · [Limits](#limits) · [License](#license)

## Start

You need [Node.js](https://nodejs.org) 22.12 or newer and a browser with WebGL 2
and graphics acceleration.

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

**The opening film** plays on the first visit, 44 seconds long, while the road loads
behind it. Any key or a click ends it. `?intro=1` in the address shows it again,
`?intro=0` leaves it out.

**The front page** shows four drives, each with a car of its own. A click starts
one, even while the road is still loading.

| Drive | Where | Hour |
| --- | --- | --- |
| Snow | NY-431, below the summit of Whiteface | 3:41 PM |
| Rain | NY-73, at Lower Cascade Lake | 3:56 PM |
| First light | NY-218, above the Hudson | 7:57 AM |
| After the rain | NY-23A, near Bastion Falls | 3:42 PM |

The car is rolling already, and cruise control drives it. Press W or ↑ to take
over; braking or steering does the same. There is no clock, and the drive goes on to
the end of the road. The car, the hour and the weather belong to this one drive,
your own car and settings stay as they were. The next of the four stands in the
pause menu and at the end of the drive. Races, events, all six roads, the garage
and the settings are on the same page, below the four pictures.

## Controls

| Action | Keyboard | Controller |
| --- | --- | --- |
| Accelerate | W or ↑ | Right trigger |
| Brake, then reverse | S or ↓ | Left trigger |
| Steer | A D or ← → | Left stick |
| Slide (handbrake) | Space | A |
| Boost | Shift or J | B |
| Shift down, up (*Paddles* in the settings) | Z, X | LB, RB |
| Back to the road, the whole car repaired | R | X |
| Change camera | C | Y |
| Look left, right, back | Q, E, B (hold) | Right stick |
| Horn | G | Press the right stick |
| Cruise control in free drive | V | Press the left stick |
| Photo mode | P | View button |
| Pause | Esc | Menu button |
| Picture without display | H | – |
| Sound on, off; next song | M; N | – |
| Full screen | F | – |

Key names are positions on a US keyboard. On a touch screen pedals and a slider
for steering appear; two buttons or tilting the phone can take the place of the
slider. The first drive there begins with a short tutorial.

Xbox, PlayStation and Switch controllers work at once, and the hints on the screen show
their signs. A steering wheel or an old gamepad is set up once with sixteen questions.
*Settings › Controller* changes the buttons, the steering curve and the vibration.

## Playing

- **Free drive:** no clock. Start at any section or viewpoint, with or without
  traffic.
- **Race:** five computer drivers on 19 sprints of about a minute or along a
  whole road.
  They use the simpler driving model of the original game.
  They attack and pass you, and they fit their pace to yours (`src/duello.js`).
- **Time trial:** you against the ghost of your best run.
- **Events:** Today's challenge, Drift contest, Traffic slalom, Elimination and
  the Empire Tour over all six roads. Some open with your level.
- **Garage:** 25 vehicles: sports cars, a rally hatchback, a coupe of 1969,
  sedans, a wagon, SUVs, an off-roader, four electric cars, pickups, a plow truck, a
  school bus and an old fire engine, with paint and a plate, and for most of them
  designs, wheels and body parts. All makes and models are invented.
- **Replay** after a race, and a **photo mode**.
- **Private drive:** two players on one road with an invitation code. This needs
  the small server in `server/index.js` at `/api/drive` on the same site. The
  edition on itch.io leaves it out.

Saved games stay in the browser.

**The car** stands on four wheels, each with its own spring, load and tire
temperature. The driving aids (ABS, traction and stability control, a hand on the
steering wheel) turn the wheels, brake single ones or close the throttle. They never
push the car; it is only kept from turning round on the road. Rain, snow and loose
ground change the grip. This is *Realistic* under *Settings › Driving › Handling*.
*Classic* is the simpler model of the original game, with best times of its own.
*Driving help* on *Sport* lets the car slide a little before it helps. The numbers of
the cars are typical values for cars of their kind, not measurements of real ones.

With *Driving help* on *Tour* the car brakes by itself when you come too fast for the
next bend, in races and time trials too.

**After a crash**, or when you press R, the picture breaks along two slanted cuts,
and between the pieces the car is already rolling again, as good as new: dents,
paint, windows, lamps, engine and tires. In a time trial R costs 2 seconds, in a race
only your speed.

## Graphics

*Settings › Video › Graphics* has six presets: *Low, Medium, High, X-High, Ultra*
and *Cinematic*. **Auto** is the default. It reads the name of the graphics chip,
or measures it when the name says nothing, and picks a preset. *Adaptive
resolution* lowers the number of pixels when frames take too long. The view
distance and the plants do not change with it.
On a strong Mac the trees give first (see below).

*Low* is a light version of the game with shorter shader programs, smaller
pictures and fewer plants, for older graphics cards, graphics built into the
processor, phones and every Mac. A change between *Low* and any other preset
loads the page again.

**Macs.** Every Mac starts with the light version, because in Chrome Apple's
shader compiler gave up on the long programs of the full game.
A Mac with a strong chip (M4 Pro, M5 Pro and later Pro, every Max and Ultra) gets
more: textures with twice the points per side, walls of single stones near the road,
more undergrowth, a longer view, and leaves and needles lit as in the full game.
Near the camera its grass stands in real blades.
Fallen leaves lie loose on the ground there. Mirrors and the reflections in the paint
of your car are new in every picture.
The picture there has every pixel of the screen, up to 3840 × 2160. The scene below
it starts with 55 to 75 percent of the points per side and moves between 50 and 100
percent, as many as the chip manages, and several frames are put together. On other
computers you can look at it with `?lite=1&metal=1&power=2.4` in the address.
How far out trees keep their finer forms is found out during the drive. If the chip is
late, they give before the picture turns soft; if it has time to spare, they reach
farther. The next visit starts from there (`src/borsa.js`).

**Phones and tablets** get the light version with the materials of a strong Mac, a smaller
picture, packed textures and, on phones as fast as an iPhone 13, 30 frames per second. *Low* saves the battery.

In the address, `?route=<name>` chooses the road, `?lite=1` the light version and
`?lite=0` the full one. The code is in `src/fidelity.js`, `src/scelta.js` and
`src/leggero.js`.

**Rain** is made of up to 104,000 single drops, from the lens to 50 m away, half as many
on a phone. They burst where they land, on road, roofs, rails, stone and leaves
(`src/rovescio.js`, `src/schizzi.js`). Farther out showers stand in the landscape, and
the road leads into them.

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
`src/drive.js` drives the car, `src/telaio.js` is its driving model and
`src/gomme.js` the tires; the computer drivers use `src/chassis.js`.

## Adding to the game

PC, Mac and phone run the same files. What differs between them stands in one table,
`src/apparecchi.js`, with one column for each; every other file reads its numbers there.

- **A picture or scan** is packed into blocks on a phone while the game loads, without
  extra work.
- **A shader program** is compiled with `LEGGERO` defined for the light version, with
  `RICCO` as well on Macs and phones. What only a PC can afford goes between
  `#ifndef LEGGERO` and `#endif`.
- **A car** gets its light body from `node tools/garage.mjs`.
- `node tools/bilancio.mjs phone all` opens all six roads as an iPhone, `mac` and `pc`
  as the others. It compares what lies in memory and the length of the shader programs
  with the budget in the table and names what is too large.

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
| `tools/bilancio.mjs` † | Does the game still fit a phone, a Mac and a PC? |
| `tools/peso.mjs` † | Memory of the page and of the graphics chip together, as a phone counts it |
| `tools/itch-pair.mjs` † | The finished package beside the source or beside an older package, picture by picture |
| `tools/songs.mjs` | Plays and packs the title piece and the song *Cascade*; the instruments are in `tools/orchestra.mjs` |
| `tools/race-check.mjs` | Races every sprint without a browser |
| `tools/banco-guida.mjs` | Test bench for the driving models: acceleration, braking, grip, laps |
| `tools/real-verify.mjs` † | Compares a road with the survey |
| `tools/check-names.mjs` | Lists every sign with the source of its text |
| `tools/check-standing.mjs` | Looks for objects that float or are sunk |
| `tools/garage.mjs`, `tools/foglie.mjs`, `tools/chiome.mjs` | Build the added cars, the leaves and the far crowns |
| `tools/itch-zip.mjs` † | `npm run itch`: a small package for itch.io |
| `tools/export-usd.mjs` † | Writes roads and cars as OpenUSD files for Isaac Sim, see [docs/ISAAC_SIM.md](docs/ISAAC_SIM.md) |

In PowerShell write `$env:ROUTE='ny23a'; node tools/...`.

## Limits

- The game was made and measured on one Windows computer with Chrome. Firefox,
  Linux and real controllers were not tried. The phone version was only tested in
  Chrome set up like an iPhone; versions up to 11.3 ran out of memory on a real one.
- *Cinematic* needs a very fast graphics card.
- The version for Macs was made on that Windows computer too. It runs in Chrome on a
  Mac with an M5 Pro, the only one it was tried on. Its speed there has not been
  measured.
- A car that crashes early bends, but its paint and glass stay whole until the shader
  programs for damage are ready. On a PC they come after 12 seconds of your own
  driving. On a Mac your own car has them from the start, other cars may wait for a
  stop or a menu.
- The driving model was compared with road test figures from memory, never with a real
  car. In a slalom its cars are too slow.
- The edition on itch.io can be a little older than the code here.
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
