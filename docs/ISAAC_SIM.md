# Bringing Empire Autumn into NVIDIA Isaac Sim

> **Never opened in Isaac Sim.** Nobody has loaded these stages in Isaac Sim,
> Omniverse or `usdview`, and no USD library has parsed them. Neither program
> is installed on the machine that writes them. Two checks of our own have been
> made: `tools/check-usda.mjs` reads every layer as text and tests it (see
> "Validation"), and `tools/view-usda.html` is a small USD reader that draws a
> stage in three.js next to a picture of the game. Neither is OpenUSD. Treat
> the first open as a test.

## From the export to a demo

> Written December 22, 2026, from our own files and NVIDIA's pages. The current version is Isaac Sim 6.3.0. **None of
> this was tried in Isaac Sim.** "Not stated" means that the linked page does not say it.

The game itself cannot move there: its pictures and its driving are browser code. Its world can, and it is exported.
For a demo it still needs a first open, corrections to light and leaves, loading in pieces, a car and a driver.

### What we have

- **Roads:** six real roads, 7.4 to 12.5 km long, as USD stages in pieces of 160 m, with distant land and water.
- **Weather and light:** a switch for dry fall, rain and snow, another for afternoon and sunset; sun, sky and lamps.
- **Physics and labels:** colliders, friction for each weather, a class label on everything visible.
- **Cars:** 14, with separate wheels. Their weights are placeholders; springs, engine and vehicle schema are missing.
- **`frames.json`:** position, directions, curvature, grade and bank of the road at every meter.

### The steps, in this order

1. **Install and open a short piece of road.** Unpack to `C:\isaacsim`, run `post_install.bat`, then `isaac-sim.bat`
   ([install]). Open NY 23A with the Python example below. It loads four pieces and the distant land.
   - We have: the stages, and the checklist in "Loading a stage". New: repairs in the exporter, if a USD reader objects.
   - Done when no layer is missing, the road lies flat, the weather switch acts, and a dropped cube stays on the road.
   - If it fails: open one file from `chunks/` alone, repair, export again.
2. **Correct light, materials and leaves.** Set sky and sun. Look at the leaves in real-time and in path tracing.
   - We have: every material as UsdPreviewSurface and as OmniPBR. Leaves are cut-outs with their light baked in.
   - New, sky: a `DomeLight_1`, because our plain `DomeLight` knows no `poleAxis` ([dome1]). OpenUSD would lay it on its
     side ([dome]). RTX has an older rule for lights like ours, which seems to keep the sky upright ([lighting]).
   - New, leaves: perhaps OmniSurface, which lets light through thin walls ([omnisurface]); OmniPBR has no setting for
     it ([omnipbr]). Then our double sheets and baked light must go. Whether real-time shows it: not stated.
   - Done when brightness, shadows and crowns against the sun match the six comparison pictures below.
   - If it fails: turn the sky by hand, keep the baked light, brighten the leaves.
3. **Load the road while driving.** A script loads the pieces ahead and unloads those behind. The pieces are there.
   - New: the script. Binary layers; text is read into memory whole ([text]). Water as a payload: today its 156 MB on
     NY 23A always load. One small layer with the colliders of all lanes and shoulders (at most 88,000 triangles) that
     stays, so the car never meets a hole. Colliders must be ready before Play ([cooking]); adding them later: not stated.
   - Done when 2 km pass without a gap or a halt, and the memory in use stays level.
   - If it fails: load one section before the start and stay on it. NVIDIA's example with 640,000 instances and
     931 million triangles takes 31 GB on the card and 110 GB of memory ([scale]); NY 23A has 1,071,100 instances.
4. **Make one car drivable.** First the Stallion GT (`coupe.usda`): rear drive, no turbo. A second layer over the file
   makes it one rigid body with NVIDIA's vehicle schemas and the game's numbers (table below).
   - We have: wheels as separate parts; the numbers in `src/motor.js`, `src/chassis.js` and `src/vetture.js`; NVIDIA's
     extension `omni.physx.vehicle` in 6.3.0 ([release]), which takes arrow keys and gamepads ([vehicles]).
   - New: a tool that writes the layer; a vehicle context and a ground group in the stage ([vehicles]); a table of tire
     friction for each weather, by material path ([friction]). The small layer of step 3 gets one set of materials.
   - Done when it stands still on a slope, and 0-60 mph, braking and bends fit our test bench (`tools/banco-guida.mjs`).
   - If it fails: set wheel torques by script, without NVIDIA's engine ([custom]). Or run the game's driving model next
     to Isaac Sim and send only the car's position. It then drives as in the game, but feels no collider.
5. **Add a driver.** A script steers for the middle of the right lane and sets gas and brake for the bends ahead.
   - We have: `frames.json` and the rules of our cruise control (`src/traffic.js`). New: the script ([controller]).
   - Done when it drives all of NY 23A in its lane, dry, in rain and in snow, and touches no rail.
   - If it fails: carry the car along `frames.json`. That is enough for a film and for sensor data.
6. **Cameras and film.** A chase camera, cameras beside the road, pictures from the path tracer.
   - We have: a camera and a picture writer in the appendix. The game's driving model runs without a picture and gives
     the pose of body and wheels at every step (checked on NY 23A). So a film needs neither step 4 nor step 5.
   - New: a tool that writes such a drive into a USD layer as motion, and camera paths.
   - Done when a short film has calm leaves, wheels that roll on the road, and no missing piece.
   - If it fails: load fewer pieces for each shot, take more samples for each picture.
7. **Optional: sensors, labels, ROS 2.** Camera with depth and class pictures ([camera]), lidar ([lidar]) and IMU
   ([imu]) on the car; ROS 2 runs on Windows through Pixi ([ros]). We have: the labels. New: mounts, recording, a graph
   for ROS 2. What a lidar ray does at a cut-out leaf: not stated. Done when class pictures fit the camera pictures,
   lidar points lie on the road, and a program outside Isaac Sim drives the car.

| The car's numbers | in NVIDIA's vehicle schema |
|---|---|
| direct | weight, center of gravity, inertia; wheel size, weight, inertia; torque curve (8 points at most, ours have 7 or 8), redline, flywheel; gears with the final drive in them, shift time; front/rear split; steering lock, wheelbase, track; brake torque and its split, hand brake; spring rate, sprung mass |
| roughly | damping (one value, we have two); spring travel (NVIDIA's spring has [no force at full droop](https://nvidia-omniverse.github.io/PhysX/physx/5.6.1/docs/Vehicles.html), so travel is static sag plus our bump travel); tires (stiffness and a friction curve of three points instead of our Magic Formula); automatic gearbox; lean and dive |
| no field ([list](https://docs.omniverse.nvidia.com/kit/docs/omni_usd_schema_physics/latest/physxschema/annotated.html)) | turbo lag, differential locks, anti-roll bars, grip that falls with load, tire warmth and delay, drag and wing, ABS, traction and stability control, brake fade, puddles, fallen leaves, ruts, damage |

### What will look different, and why

- **Tone:** colors, haze, glow and wet shine come from the game's own shaders. Isaac Sim has its own light and tone.
- **Leaves:** they stand still, and the light through them is painted on, because the plain material lets none through.
- **World:** a stage is one moment: no wind, moving water, rain, snowfall or traffic. Windows have no rooms behind them.
- **Ground:** no puddles, cracks, seams or snow depth; thinner grass, hard borders (see "What is only approximated").
- **Driving:** NVIDIA's tires are simpler, and ABS and stability control are missing. The car slides in another way.

### Your decisions

1. **The download and NVIDIA's terms.** 9.9 GB, free. Isaac Sim is free for "internal R&D and development purposes",
   and films or data made with it may be sold without a paid license ([faq]). Omniverse, its base, is free for
   individuals too. Whoever downloads or uses it accepts NVIDIA's Software License Agreement and Product Specific
   Terms ([terms]). A login may be asked for ([install]). We can prepare sky, layers and recorded drive without it.
2. **The graphics driver.** This PC has 595.79; NVIDIA tested 595.97 ([requirements]). Update first, or only on
   trouble? The rest of the PC meets NVIDIA's "good" column: RTX 5090, 64 GB of memory, 1.5 TB free.
3. **Which demo.** *A film:* steps 1, 2 and 6. *A drivable road:* steps 1 to 4, and 5 if it should drive by itself.
   *Sensor data for robots:* steps 1, 2, 3 and 7, with the car carried along the road. Our advice: the film first, on
   one section of NY 23A. It has the least new work and shows whether light and leaves hold. Then the drivable road.

[requirements]: https://docs.isaacsim.omniverse.nvidia.com/6.3.0/installation/requirements.html
[install]: https://docs.isaacsim.omniverse.nvidia.com/6.3.0/installation/install_workstation.html
[dome1]: https://openusd.org/release/user_guides/schemas/usdLux/DomeLight_1.html
[dome]: https://openusd.org/release/user_guides/schemas/usdLux/DomeLight.html
[lighting]: https://docs.omniverse.nvidia.com/materials-and-rendering/latest/lighting.html
[omnipbr]: https://docs.omniverse.nvidia.com/materials-and-rendering/latest/templates/OmniPBR.html
[omnisurface]: https://docs.omniverse.nvidia.com/materials-and-rendering/latest/templates/parameters/OmniSurface_Geometry.html
[text]: https://docs.omniverse.nvidia.com/usd/latest/learn-openusd/independent/asset-structure-principles.html
[cooking]: https://docs.omniverse.nvidia.com/kit/docs/omni_physics/latest/dev_guide/rigid_bodies_articulations/collision.html
[scale]: https://docs.omniverse.nvidia.com/dang/latest/guide/performance.html
[release]: https://docs.isaacsim.omniverse.nvidia.com/6.3.0/overview/release_notes.html
[vehicles]: https://docs.omniverse.nvidia.com/kit/docs/omni_physics/latest/dev_guide/vehicles/vehicles.html
[friction]: https://docs.omniverse.nvidia.com/kit/docs/omni_physics/latest/extensions/ux/source/omni.physx.vehicle/docs/collision_filtering_and_materials.html
[custom]: https://docs.omniverse.nvidia.com/kit/docs/omni_physics/latest/extensions/ux/source/omni.physx.vehicle/docs/usd_representation.html
[controller]: https://docs.omniverse.nvidia.com/kit/docs/omni_usd_schema_physics/latest/physxschema/class_physx_schema_physx_vehicle_controller_a_p_i.html
[camera]: https://docs.isaacsim.omniverse.nvidia.com/6.3.0/sensors/isaacsim_sensors_camera.html
[lidar]: https://docs.isaacsim.omniverse.nvidia.com/6.3.0/sensors/isaacsim_sensors_rtx_lidar.html
[imu]: https://docs.isaacsim.omniverse.nvidia.com/6.3.0/sensors/isaacsim_sensors_physics_imu.html
[ros]: https://docs.isaacsim.omniverse.nvidia.com/6.3.0/installation/install_ros.html
[faq]: https://docs.isaacsim.omniverse.nvidia.com/6.3.0/common/license-faq.html
[terms]: https://docs.omniverse.nvidia.com/dev-guide/latest/common/NVIDIA_Omniverse_License_Agreement.html

## Real roads (current)

The game drives six real New York roads: ny23a, whiteface, ny86, ny9n, ny73
and ny218. The exporter opens the game without a window
(`?test=1&route=<id>`), drives the road in steps of 100 m, reads the scene the
game has built, and writes USD from it. If the game changes, run it again.

```sh
node tools/export-usd.mjs --all-real                 # all six roads
node tools/export-usd.mjs --route ny23a              # one road
node tools/export-usd.mjs --route ny23a --sprint 3   # one section: export/real/ny23a_s3
node tools/export-usd.mjs vehicles                   # export/vehicles only
node tools/check-usda.mjs export/real export/materials export/vehicles --table
#   --sections ny9n:2@4900,ny86:0@450+2000   several sections in one go, road:section@stations
#   --one-turn           keep the graphics card for the whole run
#   --fresh              one road, but with a new material library; then the other roads without it
#   --latest 21:24       give up if the turn on the card comes later than that
#   --season rain|snow   weather the main stage opens with (default: dry autumn)
#   --no-shot            without the comparison pictures
#   --view 9500,10900[:sunset]   compare at these stations (metres along the road)
#   --view ny23a@10900,ny86@450  the same for --all-real, station by road
#   --only-view          draw the stage that is there again, without exporting
#   --chunk 160  --step 100   length of a payload and of a step, in metres
#   --keep-textures      do not bake the shared textures again
```

Files: `src/export-real.js` (runs in the page), `src/export-alberi.js` (trees),
`src/export-casa.js` (houses, shops, walls, street furniture),
`src/usd-writer.js` (USD text),
`tools/export-usd-real.mjs` (browser, textures, material library, pictures).
The exporter waits for the shared graphics card lock (`tools/gpu.mjs`).
`src/export.js` is the older exporter for the fictional road; see the appendix.

### Loading a stage

1. Isaac Sim 4.5 or newer, **File > Open**,
   `export/real/ny23a/route_ny23a.usda`. Open it, do not import it, and keep
   the whole `export` folder together: a stage uses `export/materials`,
   `export/textures` and `export/vehicles` by relative paths.
2. A whole road is large. To start light, open it with payloads unloaded and
   load a few `/World/Chunks/C_nnnn` (160 m each) from the Stage panel.
3. The Layer panel should show no unresolved layers. Stage properties should
   say metersPerUnit 1 and up axis Z.
4. Select `/World`. The **weather** variant (fall_dry, rain, snow) and the
   **sky** variant (afternoon, sunset) are in the Property panel. Rain should
   darken and smooth the road, lower the friction and switch the lamps on;
   sunset switches the lamps on too. `route_<id>_rain.usda` and
   `route_<id>_snow.usda` are the same stage with the weather already chosen.
5. If the picture is far too bright or dark, change the two lights first. The
   sun is written at 5000 (sunset 3000, rain 500, snow 1400) and the sky at
   680 (sunset 550, rain 385, snow 495). These values were set by measurement in the
   comparison viewer below, never in Isaac Sim.
6. The bright glow in the sky must stand behind the sun, that is where shadows
   point away from. The sky pictures follow OpenUSD's rule for a dome whose pole
   is +Z (`u = 0.5` toward -Y, `u = 0.25` toward +X). If your version of Isaac
   Sim turns them otherwise, rotate `/World/Lights/Sky` about Z in steps of 90
   degrees until glow and sun agree, or by 90 degrees about X if the sky lies on
   its side.

```python
import json, math, omni.usd
from pxr import Gf, Sdf, UsdGeom

ROOT = "C:/path/to/export"                  # the export folder
ctx = omni.usd.get_context()
ctx.open_stage(f"{ROOT}/real/ny23a/route_ny23a.usda",
               load_set=omni.usd.UsdContextInitialLoadSet.LOAD_NONE)
stage = ctx.get_stage()
frames = json.load(open(f"{ROOT}/real/ny23a/frames.json"))["frames"]   # one per metre
s = 8700                                    # metres from the start of the export
for k in range(s // 160 - 1, s // 160 + 3): # the payloads around that point
    stage.Load(Sdf.Path(f"/World/Chunks/C_{max(0, k):04d}"))
stage.Load(Sdf.Path("/World/Far"))

f = frames[s]                               # p, forward, left, up in stage metres
car = UsdGeom.Xform.Define(stage, "/World/Car")
car.GetPrim().GetReferences().AddReference(f"{ROOT}/vehicles/sedan.usda")
api = UsdGeom.XformCommonAPI(car)           # vehicles look along +Y
api.SetTranslate(Gf.Vec3d(*[p - 1.9 * l for p, l in zip(f["p"], f["left"])]))  # right lane
api.SetRotate(Gf.Vec3f(0, 0, math.degrees(math.atan2(-f["forward"][0], f["forward"][1]))))
```

### The light of the comparison pictures

![Six places, the game on the left, the exported stage in our own viewer on the right](isaac-export.jpg)

`temp/shots/export-real/<name>-compare.jpg` shows the game on the left and the
exported stage on the right. **The right half is not Isaac Sim.** It is
`tools/view-usda.html`, a small three.js page that reads the same files, and
its light is this:

- the sun and the sky dome of the stage, with their directions, colours and
  intensities divided by 1000; shadows only within 120 m of the camera;
- the page traces no rays: houses and trees do not hide the sky, and no light
  bounces from the ground and the leaves. In their place surfaces get 80 % of
  the dome and an even grey fill of an eighth of the sun, fitted to shaded
  asphalt and shaded walls in the game. These two numbers are in the page, not in the
  stage; a path tracer computes both effects;
- the exposure at which both halves have the same mean brightness (the log of
  the tool prints it), and a tone curve that is linear up to 0.65 and rolls off
  above it; no colour grading, no bloom, and no haze but the one that is mixed
  into distant land and trees.

The game adds colour grading, haze, glow, lens effects and wet reflections in
its own shaders. A plain viewer shows none of them. In Isaac Sim expect a more
neutral picture with a different tone curve, and adjust exposure before judging
a colour.

### Folders

```
export/
  textures/scan, textures/model   Poly Haven scans (CC0), copied from public/scan
  textures/gen                    baked once for all roads: leaves, repainted boards, shingles, grass
  textures/route/<id>             baked per road: windows, doors, paints, shop lettering, road signs
  materials/scans.usda            every material: UsdPreviewSurface and MDL OmniPBR
  vehicles/<car>.usda             cars; parked.usda = the ones that stand along the roads
  real/<id>/
    route_<id>.usda               THE STAGE; _rain and _snow open it in that weather
    chunks/c_nnnn.usda            payloads, 160 m of road each
    library.usda                  what is instanced: trees, rocks, plants, grass tufts
    far.usda  water.usda          distant land with its forest; lakes, streams, falls
    lights.usda                   street, porch and shop lamps
    road.usda  frames.json        lane lines and road frames every 2 m / every metre
    route.json                    georeference, sun, lanes, signs, counts, coverage
    textures/sky_*.hdr            sky domes
```

### What is in a stage

- **Frame.** Metres, Z up, +X grid east, +Y grid north (UTM 18N). The origin
  is the road centreline at the start of the export; its UTM and WGS84
  coordinates are in `customLayerData.georef` and in `route.json`. Every chunk
  has its own origin in whole metres, so that ten kilometres from the start
  lettering still stands a millimetre before its board.
- **Road.** Lanes, shoulders, terrain, lane lines, guard rails (galvanised, or
  box beam of weathering steel), stone parapets, the concrete walls and curbs of
  the bridges, posts with their reflectors, and the surveyed road signs with
  their MUTCD code and text. The pavement lies in the overlays of the game, 160
  to 880 m long, dark where they are new, pale and cracked where they are old.
  As in the game the road goes on for 300 m before the start and after the finish.
- **Built things.** Houses, landmarks, shops, sheds, barns, porches, fences,
  mailboxes, benches, petrol pumps, poles, lamps, wires, drives, lots,
  sidewalks, the docks and boats of Lake George. Always the full detail, never
  the simple version the game shows far away.
- **Plants.** Every tree the game streams within 600 m of the road, once: the
  full mesh within 32 m of the road (`lod` variant `full`), the lighter one
  beyond (`middle`), and more than 120 m from the road crossed cards for the
  trees the game itself only shows as cards. Beyond them the far forest and the
  forest on the crests. Hedges, shrubs, ferns, grass and dry stalks.
- **Distant land.** The survey as far as the game shows it, about 10 km. From
  Whiteface also the mountains and lakes beyond it, out to 30 km and more, in
  cells of 100, 200 and 1000 m, lowered by the curve of the earth as seen from
  the middle of the export.
- **Cars.** Every parked car, as an instance of a whole vehicle.
- **Lights.** The sun has the direction it has in the game: 15 October 2026 at
  the clock time the game gives this road and the chosen sky
  (`src/meridiana.js`), so shadows fall the same way. An almanac in the exporter
  only checks it. The sky dome is drawn by the game's sky shader; below the
  horizon it shows land. Lamps are sphere lights, hidden by day.

### Colliders and labels

| class label | what | collider | friction |
|---|---|---|---|
| road, shoulder | lanes; gravel edge; drives and lots (second label `surface`) | triangle mesh | Road, Shoulder |
| lane_marking | painted strips 4 mm above the road (second label `marking_type`: centre_line, edge_line, crosswalk) | none | |
| sidewalk | walks | triangle mesh | Road |
| terrain | ground, distant land | triangle mesh (none on the mountains beyond the survey) | Terrain |
| building | houses, shops, barns, sheds | triangle mesh | Terrain |
| wall, guardrail | parapets; steel, cable and timber rails | triangle mesh | Rock, Steel |
| pole, wire | utility and lamp poles; lines | triangle mesh; none | Terrain |
| sign | road signs, shop names, boards | convex hull (road signs), triangle mesh | Steel |
| object | street furniture; docks and boats (second label `object_type`) | triangle mesh | Terrain |
| rock | boulders, crags, ledges of the falls | convex hull; triangle mesh | default |
| vegetation.tree, vegetation.low | trees; grass, hedges, plants (second label `species`) | none (logs and stumps: convex hull) | |
| water, sky | lakes, streams, falls; the dome | none | |
| vehicle | parked cars | boxes and cylinders of the vehicle, no rigid body | default |

Labels are written in both Isaac forms: `SemanticsAPI` (type `class`) and
`SemanticsLabelsAPI:class`. Friction per weather is in the table `PHYS` in
`src/export-real.js`: road 0.95 dry, 0.70 rain, 0.35 snow (static). Several
houses that stand close together share one mesh, so instance segmentation
separates neighbourhoods, not single houses. Trees do not stop a car.

### What is only approximated

- **Paint, boards, roofs.** The game draws laps, shingle courses, grain,
  windows and doors in one shader. Here a repainted board is the light and dark
  of its scan in the colour of the house; laps and shingle courses are baked
  into tiles; colours are gathered into at most 48 shades per kind of board.
  Painted boards are faded as the game fades them; dirt, moss, rust streaks,
  peeling paint and wet stains are missing.
- **Windows and doors** come from two small pictures per road (seven sash
  patterns, three moods of curtain and blind, up to four sash colours). Glass
  is a smooth dark surface, not transparent; there are no rooms behind it and
  no lit windows at dusk apart from the lamps.
- **Ground.** The game blends its ground scans per pixel. Here every triangle
  has one surface, so the borders are hard and jagged. Near the road the grass
  maps of the game choose it, beyond them land cover, slope and the same noise
  the game's ground shader uses for rock, the mats of dwarf fir and the alpine
  ground of Whiteface. Lawns and verges take up to fourteen shades of one lawn
  scan per road, mixed from the game's maps of living grass, straw and fallen
  leaves.
- **Rock faces** carry the two scans the game uses on that road, in the colour of
  the region's stone: grey, and brown with iron on NY 218. Walls of blocks are
  modelled as in the game, every block in one of four shades, on NY 23A in the
  colours of its beds of sandstone and shale. The lichen, rust and wet streaks
  that the game draws over them are missing. The strip at the foot of a wall is
  stone chips and leaves, one or the other per triangle.
- **Pavement.** Seams, patches, sealed cracks, tyre tracks, gutter dirt and the
  black joints at the ends of the bridges are drawn by the game's road shader and
  are missing. The tone of each overlay follows the shader.
- **Grass** is a stand of tufts planted on the same maps, up to 30 m from the
  road and far thinner than in the game. Fallen leaves lie in loose handfuls on
  the lawns, along the edge of the road and across the lanes.
- **Ferns, logs, leaf litter** are scattered again by land cover at about a
  fifth of the game's density. Places differ from the game. The October tint of
  the scanned plants is baked into their pictures, one shade per plant.
- **Trees.** Each stands where it stands in the game and is of the same species:
  the number that decides is computed on the graphics card with the game's own
  line. The pigments are mixed by the game's own shader functions, once per
  species in seven hues, fresh, russet or vivid, plus evergreen, bare and dead,
  and in four tones from the core of a crown to its top. USD's plain material
  does not let light through a leaf. In its place that light is baked into the
  colour, and the normals of the leaves point mostly to the sky, so that a crown
  is bright from every side, also against the sun. A renderer that tests on which
  side of the leaf itself the sun stands will still show crowns against the sun
  dark; then raise the leaf colours or add translucency. Firs have the game's
  four habits, saplings, broken trunks and dwarfed firs their own form.
  Every trunk of a species has the same girth, and nothing moves in the wind.
- **Sun through the crowns.** 85 % of the leaf sprays of a hardwood and 60 % of
  those of a conifer cast no shadow (mesh `Airy` of each tree), because a
  cut-out sheet lets no light through and the road would lie in full shade.
- **Foliage is two one-sided sheets back to back.** A single two-sided sheet
  turns half of its leaves dark, because its normal is flipped on the back.
- **Dull surfaces.** Soil, grass and leaves are written with an index of
  refraction near 1 (`specular_level` near 0 in OmniPBR), so that they do not
  mirror. If lawns look whitish against the sun, the renderer still adds a
  mirror at grazing angles.
- **Far forest** stands on a new grid with the species and colours of the
  nearest stretch of road, out to 6.4 km, as two crossed cards, one facing the
  road and one across it, without shadows. Past 1.2 km one larger crown stands for
  two or three trees, past 4 km for about ten. Flat pieces of crown between the
  cards fill the view from the air; close up the cards still show. The light on
  these crowns is painted: a lit top over a dark foot, brighter where the road
  looks toward the afternoon sun. For a sun from another side it is wrong. At seven
  spots on the far hills of NY 23A, NY 86 and NY 218 the comparison pictures show
  0.94 to 1.22 times the brightness of the game; the tree tops are paler than there.
- **Distant land** beyond the streamed ground carries a tile of tree crowns seen
  from above, chosen by the share of conifers.
- **Haze.** A stage has no air. The haze of a clear October day is mixed into the
  colours of distant land and of trees from 300 m, in seven steps. The step
  follows the formula of the game (`airReal` in `src/light.js`): distance and
  height above the nearest point of the road. It is right for a view from the
  road, does not change with the weather, and seen from close up these surfaces
  look pale and blue.
- **Water** is a still, smooth surface. Falls are a white sheet over their
  ledges. Boats lie where they were at the moment of the export.
- **Weather variants** change friction, light, sky, and the inputs of the
  materials. Rain has no puddles or drops. Snow swaps ground, road and roofs to
  snow scans and thins the leaves; nothing gets thicker.

Left out on purpose: rain, snowfall, mist, smoke, spray, lamp glow and
reflections of the moving game; single leaves and twigs within a few metres of
the camera; ivy on crags; traffic and the player's car. `route.json` lists
every object family of the scene under `coverage`: `exported`,
`leftOutOnPurpose` with the reason, and `notExported`, which should be empty.

### Validation

`tools/check-usda.mjs` reads every layer with a strict reader of the text
format, written after its published rules, and tests:

- names, value types, tuple sizes, metadata keys, list edits, one statement per
  line; attributes of the schemas in use have the type the schema declares, and
  the API schema a property needs (`MaterialBindingAPI`, `PhysicsCollisionAPI`,
  `SemanticsLabelsAPI` and so on) is applied;
- every reference, payload, relation and texture file exists;
- index ranges and array lengths of meshes, subsets, curves and instancers;
  extents; the bounding box against the road;
- a class label on every visible mesh, instancer, wire and car;
- no attribute is set both directly and in a variant. (In USD the direct value
  wins, so such a variant does nothing. Until December 21 the friction, sun and
  sky of the weather variants had this fault.)

The heights were compared with the game's own height functions at 7,618 points, 8 to
1,300 m from the road on both sides, every 200 m along all six roads: 0 points have no
ground, the median difference is 0.04 to 0.07 m per road, and 5 points differ by more than
5 m. All five stand at the edges of rock walls (four on NY 218, one on NY 23A), where the
ground of the game itself jumps by 9 to 67 m within six metres. At three of them it has a
narrow slot behind the upper edge of the wall, and the stage has it too.

Export of December 21, 2026, all six roads, 12 minutes in all:

| road | folder | length | size | triangles | instances | parked cars | time |
|---|---|---|---|---|---|---|---|
| NY 23A Kaaterskill Clove | `ny23a` | 11.5 km | 780 MB in 90 files | 5.7 M | 1,071,100 | 190 | 1.8 min |
| Whiteface Highway | `whiteface` | 7.9 km | 356 MB in 68 files | 2.5 M | 844,286 | 71 | 1.0 min |
| NY 86 Wilmington Notch | `ny86` | 12.5 km | 536 MB in 96 files | 4.6 M | 1,225,856 | 348 | 1.4 min |
| NY 9N Lake George | `ny9n` | 9.3 km | 430 MB in 76 files | 3.9 M | 864,633 | 146 | 1.2 min |
| NY 73 Keene Valley | `ny73` | 7.4 km | 359 MB in 65 files | 2.7 M | 736,826 | 85 | 1.1 min |
| NY 218 Storm King | `ny218` | 9.9 km | 629 MB in 80 files | 5.6 M | 931,039 | 237 | 1.5 min |

The last column is the time the page needs to write a road; starting the game and
drawing the comparison picture come on top. Instances stand for far more geometry than the triangles counted here. On disk the roads take 3.0 GB, the shared
textures 922 MB, the materials 8 MB and the vehicles 80 MB.

**Result of `check-usda`:** OK: 431 layer(s) passed

What only a real USD program can show:

- `Looks` in the chunks inherit `/World/Looks/<key>` across a payload; the
  weather variants of the materials depend on that.
- The input names of `OmniPBR`, and cut-out leaves with an opacity texture.
- `primvars:doNotCastShadows` on the far tree cards.
- `delete apiSchemas` on the parked cars, which should leave them without
  rigid bodies.
- Loading time and memory of a whole road. Everything is text; `usdcat -o
  x.usdc` makes the layers three to five times smaller.

## Appendix: legacy fictional-road export

The twelve folders `export/<sprint>/` (ausable-gorge, bolton-landing, castle-summit,
fawns-leap, high-falls, horseshoe-bend, lake-shore-drive, mirror-lake, olympic-run,
palisades, split-rock-dash, toll-house-climb; 10.3 GB together) were written on
December 21, 2026 by the old exporter and show the fictional road; nothing in
`export/real`, `export/materials` or `export/vehicles` uses them, and they may be
deleted.

> **Not validated in Isaac Sim.** No one has opened these stages in
> Isaac Sim or Omniverse yet. What *has* been checked: every layer passes
> `tools/check-usda.mjs` (syntax, references, payload and texture paths,
> material bindings), the GLB twin renders in three.js next to the game
> (`temp/shots/export3/*-compare.jpg`), and `route.json` counts what the
> live scene held against what was written. Treat the first open as a test
> and report what breaks.
>
> **First-open checklist** (one sprint, e.g. `export/lake-shore-drive/fall/lake-shore-drive.usda`):
> 1. Units and up-axis: Stage properties show metersPerUnit 1, upAxis Z; the road lies flat, cars stand upright.
> 2. Payloads: chunks, structures and vegetation load (Layer panel shows no red layers); unload/reload one chunk.
> 3. Materials: road, hills and rocks show their baked albedo, not the grey/pink fallback; normal maps are not inverted.
> 4. Cutouts: leaf and card materials are see-through at the edges (opacityThreshold), not black squares.
> 5. Collision: `Pavement`, `Hill_*` and `Roadside` meshes carry PhysicsCollisionAPI + MeshCollisionAPI, approximation "none" (static triangle mesh); rocks collide, plants do not; a dropped cube rests on the road.
> 6. Physics scene: `/PhysicsScene` exists, gravity -Z at 9.81 m/s²; press Play and nothing falls through.
> 7. Semantics: Replicator's semantic segmentation shows road / terrain / guardrail / vegetation / rock / sign / water / gondola classes.
> 8. Dome light: `textures/sky.hdr` loads; the DomeLight is written at intensity 1000 and the sun DistantLight at 3000 (900 rain, 2200 snow), values picked from Omniverse defaults, never seen on screen; if the scene is blown out or black, adjust these two first. The DistantLight should point from the sun (shadows fall the same way as in the compare shots).
> 9. Instancers: the vegetation PointInstancers show their counts (see `route.json` `coverage`), not one tree at the origin.
> 10. Vehicles: `export/vehicles/<car>.usda` references in with the script in section 3; the four wheel Xforms rotate.
>
> **Expected sizes** (afternoon sky, measured on the last `--all`): the whole `export/` folder is about 10.3 GB in 1,679 layers. That breaks down as 36 sprint × season folders of 218–357 MB each (about 150 MB of textures, 45 MB of chunk layers, 8 MB `vegetation.usda` and a 100–125 MB GLB twin), plus 73 MB of vehicles (3.5–11 MB per car). A full `--all` run took 34 min on an RTX 5090, at 39–56 s per job.

The exporter turns any stretch of the route into an OpenUSD stage. Each
sprint ships as three season variants: fall, rain and snow. A stage is
built from these parts:

- text `.usda` layers, split into payloads you can load and unload
- baked textures: albedo, tangent-space normal and roughness maps
- an HDR sky dome
- a `route.json` with the centreline and the lighting
- a `.glb` fallback

Vehicles are exported as separate USD assets. Their wheel Xforms are ready
to rig.

## 1. Export

```sh
npm install                               # once (Playwright + Chrome, headless)
node tools/export-usd.mjs --all           # 12 sprints x 3 seasons + vehicles
node tools/export-usd.mjs 0               # one sprint (index 0..11), all 3 seasons
node tools/export-usd.mjs 0 --weather 3   # one season only: 3 fall, 2 rain, 4 snow (comma list ok)
node tools/export-usd.mjs 0 --sky sunset  # afternoon (default) | sunset
node tools/export-usd.mjs 8000-10000      # any range of the route, in metres
node tools/export-usd.mjs vehicles        # only the car models
#   --no-vehicles  skip the cars   --no-glb  skip the GLB   --no-shot  skip the render-back shots
node tools/check-usda.mjs export          # validates every .usda below a folder
```

The tool starts its own Vite server on port 5197, with no hot reload. It
opens the game in headless Chrome, streams the world every 100 m along the
range, and runs `src/export.js` in the page. The game itself never loads
that module.

On an RTX-class GPU, `--all` takes about 35 min and writes about
10.3 GB (1,679 layers). Each sprint and season takes 40–56 s and 218–357 MB. Most of
that is JPEG textures and the GLB.

After each job the tool saves a check frame to `temp/shots/export3/` and
names it after the job: `<slug>-<season>-`.

- `ingame.png`: the game at 30 % of the sprint (moved past a tunnel if it falls in one).
- `glb.png`: the export, rendered from the same camera pose.
- `compare.jpg`: the two side by side.
- `chase.png`, `aerial.png` and `side.png`: the export from three other
  views.

Output (`export/` is git-ignored):

```
export/<slug>/<fall|rain|snow>/
  <slug>.usda          stage: /World, upAxis Z, metersPerUnit 1
  chunks/c_<d>.usda    one payload per 80 m of road: pavement, near hill band,
                       guardrails/kerbs/walls, signs (own Looks, own textures)
  structures/sN.usda   bridges, tunnels, buildings, shore pieces (payloads)
  terrain.usda         distant ridges (Crinale), cut to range ±3 km, baked fall patchwork
  vegetation.usda      PointInstancers (payload): 3D trees, far crossed-card trees,
                       ground cover, rocks
  markings.usda        lane lines as 4 mm raised strips (class lane_marking)
  water.usda           lake plane (ice-like in snow)
  route.json           centreline every 2 m in stage coordinates, lighting, sprints
  textures/            *_a.jpg albedo (sRGB), *_n.jpg normal, *_r.jpg roughness (raw),
                       leaf/card atlases *.png (alpha), sky.hdr (2048x1024 RGBE)
  <slug>.glb           the same scene for glTF importers / quick preview
export/vehicles/<file>.usda
```

## 2. Open in Isaac Sim

1. **File > Open** and pick `export/<slug>/<season>/<slug>.usda`. Keep the
   folder intact, because every asset path is relative.
2. Units are already metres with Z up. If Isaac offers to convert the stage
   units, answer **No**.
3. The origin is the sprint start, on the road centreline. The game
   position of that point is stored in
   `customLayerData.empireAutumn:gameOrigin`. To map game coordinates
   (Y up) to USD, use `usd = (x - ox, -(z - oz), y - oy)`.
4. **Streaming:**
   - Road chunks, structures and vegetation are **payloads**. Use
     *File > Open with payloads unloaded*, or the Python below, and then
     load just the chunks near the camera. In the Stage panel, right-click
     a prim and choose **Load/Unload**.
   - The distant terrain, markings and water are plain references. They
     are light.
5. **Lighting:**
   - `/World/Lights/Sky` is a `DomeLight` with
     `inputs:texture:file = textures/sky.hdr`. That image is the game's own
     sky shader, rendered to an equirect for the chosen sky style. Set
     `poleAxis = "Z"`; +X is u = 0.5. This dome gives the golden-hour fill
     light and reflections. Known fault of these old stages: the picture runs
     the wrong way round (a mirror image), so its glow does not stand behind
     the sun. The stages of the real roads do not have it.
   - `/World/Lights/Sun` is a `DistantLight` with angle 0.53° and
     intensity 3000 (900 in rain, 2200 in snow). Its colour and direction
     match the game at export time. The same values are stored in
     `route.json` under `lighting`.
6. **RTX:** for the closest match to the game, use **RTX – Interactive
   (Path Tracing)**. The game's look depends on a lot of soft sky light,
   and path tracing reproduces it well. RTX – Real-Time also works.
   - Leaves and cards are alpha cut-outs (`opacityThreshold` 0.42).
     Their atlases have colour bled into the transparent texels, so they
     show no dark fringes at any mip level.
   - The game's golden haze comes from its fog shader. To get a similar
     haze in Isaac, add *Render Settings > Fog* with a density near
     `route.json` `lighting.haze` (about 0.001/m) and the `lighting.mist`
     colour.
7. **Physics:**
   - `/World/PhysicsScene` sets gravity to −Z at 9.81 m/s².
   - These prims are triangle-mesh colliders: road, near hill,
     guardrails, walls, structures and distant terrain.
   - Vegetation does not collide.
8. **Semantics:**
   - Prims carry `SemanticsAPI:Semantics` with `semanticType = "class"`
     and one of these labels:
     - `road`, `lane_marking`, `terrain`, `guardrail`, `sign`
     - `vegetation`, `rock`, `building`, `bridge`, `tunnel`, `water`
     - `route`, `vehicle`
   - Isaac Sim 4.5+ reads this legacy schema. Its *Semantics Schema
     Editor* can upgrade it to `UsdSemantics.LabelsAPI` if you need that.

### Python: open the stage, place a car, follow the road, path-trace

Run this in *Window > Script Editor*. Set the three paths first.

```python
import json, math, carb, omni.usd, omni.kit.app
from pxr import Gf, Sdf, UsdGeom
from omni.kit.viewport.utility import get_active_viewport

ROOT    = "C:/path/to/empire-autumn/export/lake-shore-drive/fall"
STAGE   = f"{ROOT}/lake-shore-drive.usda"
VEHICLE = "C:/path/to/empire-autumn/export/vehicles/sedan.usda"   # any file in export/vehicles

ctx = omni.usd.get_context()
ctx.open_stage(STAGE)                       # loads all payloads; see "streaming" below
stage = ctx.get_stage()
line = json.load(open(f"{ROOT}/route.json"))["centreline"]   # every 2 m, stage coordinates

def frame(s):
    """Point and flat forward/right vectors at s metres along the route."""
    c = line[max(0, min(len(line) - 1, int(s / 2)))]
    p = Gf.Vec3d(*c["p"]); f = Gf.Vec3d(c["forward"][0], c["forward"][1], 0).GetNormalized()
    return p, f, Gf.Vec3d(f[1], -f[0], 0)            # right = forward x up

# Vehicle at the sprint start, in the right-hand lane. Its origin is the
# ground contact point and its forward axis is +Y.
p, f, right = frame(0)
car = UsdGeom.Xform.Define(stage, "/World/Vehicle")
car.GetPrim().GetReferences().AddReference(VEHICLE)
api = UsdGeom.XformCommonAPI(car)
api.SetTranslate(p + right * 1.8)
api.SetRotate(Gf.Vec3f(0, 0, math.degrees(math.atan2(-f[0], f[1]))))

# Chase camera that follows the centreline at 20 m/s.
cam = UsdGeom.Camera.Define(stage, "/World/ChaseCam")
cam.CreateFocalLengthAttr(18.0); cam.CreateClippingRangeAttr(Gf.Vec2f(0.1, 20000))
cam_op = UsdGeom.Xformable(cam).AddTransformOp()
def place_camera(s):
    p, f, _ = frame(s)
    eye, at = p - f * 7.5 + Gf.Vec3d(0, 0, 2.6), p + f * 12 + Gf.Vec3d(0, 0, 1.0)
    cam_op.Set(Gf.Matrix4d().SetLookAt(eye, at, Gf.Vec3d(0, 0, 1)).GetInverse())
place_camera(0)
get_active_viewport().camera_path = "/World/ChaseCam"

follow = {"s": 0.0}
def on_update(e):
    follow["s"] = (follow["s"] + 20.0 * e.payload["dt"]) % (2 * (len(line) - 1))
    place_camera(follow["s"])
chase_sub = omni.kit.app.get_app().get_update_event_stream().create_subscription_to_pop(on_update)
# chase_sub = None   # stops following

# RTX - Interactive (Path Tracing)
settings = carb.settings.get_settings()
settings.set("/rtx/rendermode", "PathTracing")
settings.set("/rtx/pathtracing/spp", 4)          # samples per frame
settings.set("/rtx/pathtracing/totalSpp", 256)   # accumulate up to this when still
```

**Streaming:** open the stage with payloads unloaded, then load only what
you need:

```python
ctx.open_stage(STAGE, load_set=omni.usd.UsdContextInitialLoadSet.LOAD_NONE)
stage = ctx.get_stage()
for d in (0, 80, 160):                                  # chunk ids are multiples of 80
    stage.Load(Sdf.Path(f"/World/Chunks/C_{d}"))
stage.Load(Sdf.Path("/World/Vegetation"))
```

### Replicator: RGB + semantic segmentation along the road

Run this after the snippet above. It reuses `place_camera`, and the chase
subscription should be stopped first.

```python
import asyncio, omni.replicator.core as rep
chase_sub = None
rp = rep.create.render_product("/World/ChaseCam", (1920, 1080))
writer = rep.WriterRegistry.get("BasicWriter")
writer.initialize(output_dir="C:/data/empire_autumn/lake-shore-drive-fall",
                  rgb=True, semantic_segmentation=True, colorize_semantic_segmentation=True,
                  instance_segmentation=True, bounding_box_2d_tight=True,
                  distance_to_camera=True)
writer.attach([rp])

async def capture(frames=200, spacing=8.0):            # one frame every 8 m
    for k in range(frames):
        place_camera(k * spacing)
        await rep.orchestrator.step_async(rt_subframes=16)   # settle the path tracer
    rep.orchestrator.stop()
asyncio.ensure_future(capture())
```

The `semantic_segmentation` output uses the `class` labels listed above.
To keep only some classes, pass
`semantic_filter_predicate="class:road|lane_marking|vehicle"` to
`initialize`.

## 3. How it is built

- **Baking:** each surface is rendered with the game's own shader through
  orthographic box projections, into a half-float target.
  - The scene lighting is neutralised for the bake: no sun, unit sky, no
    lamps. The result is the shader's albedo, with moss, leaf litter,
    cracks, patches, the village re-theme and the snow cover already in it.
  - Each projection tile is at most 64 m across and 14 m deep, so the
    shaders' distance haze stays out of the bake. The projection also
    generates the UVs.
  - Empty texels are filled by bleeding colour outwards, so mip-mapping
    adds no dark halos.
  - The normal maps are derived from albedo luminance with a Sobel filter.
    The roughness maps come from luminance with a per-material base value.
    These are UsdPreviewSurface `normal` inputs with scale (2,2,2,1) and
    bias (−1,−1,−1,0).
- **Road:**
  - albedo at about 2 cm per pixel, top-down: aggregate, cracks, patches
    and markings
  - a normal map
  - roughness, with the paint slightly smoother than the asphalt
  - The lane markings are also separate raised strips for clean
    segmentation.
- **Terrain:**
  - The near hill band (±46 m) is baked at about 4 cm per pixel.
  - Further out it is baked at about 0.5 m per pixel.
  - The distant ridges use the game's own far-canopy colour, a fall
    patchwork.
- **Vegetation**, out to about 600 m on both sides:
  - 3D trees near the road. They use `Library` prototypes with bark
    albedo and normal maps. Each autumn colour bucket gets its own
    prototype that rebinds `Leaves` to that bucket's atlas. The buckets
    are evergreen, the hue steps 0, .25, .5, .75 and 1, and russet `r`
    variants. In snow every tree uses a `bare` atlas.
  - Beyond the 3D trees, the game's tree-line posters become **crossed
    billboards**.
  - Ferns, grass and leaf litter are cards with ground tints.
  - Rocks and logs are one baked mesh each, instanced. So are the newer
    plants (bank habitats, shoots, forest-floor ferns and brambles,
    lakeshore juniper): the bake keeps each species' per-instance shader
    data so it draws as in the game.
  - Slope trees that the game turns into crown cards past ~26 m are
    exported as full 3D trees.
  - Gondola cabins (Whiteface) are one baked prototype per livery colour,
    frozen where they hang at export time; the valley and summit stations
    are structures. Riverside creek water is a plain water mesh per chunk.
  - `route.json` → `coverage` lists, per species, the instances the
    live scene had within reach and how many were written, plus what was
    deliberately left out (falling leaves, birds, depth-only passes).
  - Repeated content uses `PointInstancer` prototypes, which RTX
    instances natively.
- **Seasons:**
  - *Rain*: darker, wetter albedo from the game's wet shaders. Roughness
    is multiplied by 0.45, and the sun is weaker.
  - *Snow*: snow-covered albedo and normals, as baked from the game's
    snow shaders. Trees are bare (a thinned twig lattice, as the game
    draws them), ground cover is dead and dusted, and the lake looks like
    ice. Plants the game hides in snow (leafy shoots, buried undergrowth)
    are dropped and marked `buried or leafless in snow` in `coverage`.
- **Vehicles** (`export/vehicles/<file>.usda`):
  - `Body/Shell` plus `Wheel_RL`, `Wheel_RR`, `Wheel_FL` and `Wheel_FR`
    Xforms at the hub centres. Left wheels are mirrored with a negative
    scale.
  - The origin is ground level, and forward is +Y (since December 21, 2026).
  - Each finish is its own UsdPreviewSurface GeomSubset: Paint (with
    clearcoat), glass, chrome, rubber, lamps and so on.
  - Player cars use the full packets. Traffic bodies use the `-lite`
    packets.

## 4. Known limitations

- **Static snapshot.** These are not exported: animated water, waterfalls,
  falling leaves, wind, rain streaks, puddle reflections, traffic, the
  gondola's motion, tunnel lamps (tunnel interiors are lit only by the
  sky and sun, so they come out dark) and the time of day. The game's fog and aerial haze are not baked; add Isaac fog
  if you want them.
- **Derived maps.** Normal and roughness are derived from the baked
  albedo, not from true height data. They read well at driving distance,
  but are not photogrammetry.
- **Leaf colour granularity.** Each tree's leaf colour comes from one of
  about 11 bucket atlases. The game varies the hue continuously per
  instance.
- **Guardrail posts and sign hardware stay merged geometry.** The game
  builds them as one mesh per chunk, so they are not instanced
  separately. Chunk payloads keep the cost local.
- **Text USD.** A sprint and season is 218–357 MB, most of it textures. For
  faster loading, convert the big layers once with
  `usdcat in.usda -o out.usdc`, or use Isaac's *Save As* `.usd`. The
  payload arcs keep working.
- **Validation.** Only text-level validation was done here:
  `tools/check-usda.mjs`, plus the GLB render-back in
  `tools/view-glb.html`. The exporter was not run through `usdchecker`
  and the stages have not been opened in Isaac Sim (see the box at the top).
- **Colour match.** Against the game the GLB render-back still reads a
  little flatter: the game's bounce light, haze and contact shading are not
  in the bake. Rock albedo is lifted and warmed to compensate, but the
  Ausable crags still come out mossier and greener than the grey game rock.
  Low-poly rocks are exported with welded (smooth) normals.
- **Bake hygiene.** Bakes neutralise the lights and park the player and
  traffic away from the surface, so no car contact shadows or lamp pools
  are printed into the road. Tree-line posters within 45 m of the road are
  dropped, because the game shows real trees there. Asphalt roughness is
  0.95 (the render-back viewer scales the sky dome to the game's bounce
  light).

The game is MIT-licensed and adapted from Strada. Keep the LICENSE with any
redistributed export.
