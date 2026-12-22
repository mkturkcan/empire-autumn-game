# Real roads: how close is the game to the survey?

Six Upstate NY roads, rebuilt with `node tools/real-route.mjs <id>` and checked with `node tools/real-verify.mjs <id>` (centreline, profile, cross-sections, map/profile PNGs) and `node tools/real-bench.mjs <id> --fig` (the road bench every 50 m, `<id>-xsec.png`). Sources: OpenStreetMap (road, water, buildings, names), USGS 3DEP lidar DEM (2 m near the road, 10 m beyond), and NLCD 2021 land cover and tree canopy (30 m).

The numbers were measured again on 21 December 2026, on the ground as the game builds it. The figures in this folder are older (see the end). The short version of this page is in the main [README](../../README.md#how-the-roads-are-built).

| route | length | centreline vs OSM nodes, max / mean | snapped to lidar bench | profile vs DEM, max | terrain ±10–150 m, max | bench 4–15 m RMS (p95 station) | bank vs lidar RMS | lidar bench width |
|---|---|---|---|---|---|---|---|---|
| ny23a Kaaterskill Clove | 11.7 km | 2.78 / 0.20 m | 4.4 % of metres, ≤2.8 m | 0.31 m | 0.63 m | 0.50 m (1.05) | 3.7 % | 13–14 m |
| whiteface Memorial Hwy | 8.0 km | 1.77 / 0.21 m | 3.9 %, ≤2.0 m | 0.20 m | 0.37 m | 0.33 m (0.71) | 1.0 % | 12 m |
| ny86 Wilmington Notch | 12.5 km | 2.01 / 0.12 m | 0.6 %, ≤1.0 m | 0.12 m | 0.32 m | 0.37 m (0.71) | 0.5 % | 15 m |
| ny9n Lake George | 9.6 km | 1.41 / 0.10 m | 2.1 %, ≤1.5 m | 0.22 m | 0.19 m | 0.18 m (0.33) | 1.5 % | 16 m |
| ny73 Cascade Lakes | 7.6 km | 2.25 / 0.17 m | 4.7 %, ≤2.3 m | 0.08 m | 0.19 m | 0.39 m (0.86) | 0.7 % | 14 m |
| ny218 Storm King | 10.0 km | 2.08 / 0.19 m | 10.9 %, ≤2.4 m | 0.38 m | 0.24 m | 0.73 m (1.44) | 3.7 % | 11 m |

## Measured
- **Centreline**: OSM, with light smoothing. Where the trace sits off the lidar pavement shelf, the road moves sideways onto it: up to 3.5 m, and only where the shelf is clearly flatter. The max deviation in the table is that snap; the OSM trace itself is ±1–2 m.
- **Profile**: lidar under the centreline, double-smoothed over 6 m. Bridge decks are excluded from the profile error.
- **Terrain**: the 2 m DEM, keeping its real cut and fill. Exceptions are lake beds and stream channels, which are carved on purpose, and ground under the other leg of a hairpin. The column gives the largest difference at ten stations per road and l = ±10, 20, 45, 90, −150 and +125 m. The 0.63 m of ny23a are at d 5184, 10 m right.
- **Bench**: the ground from 4 to 15 m beside the centreline (shoulder, ditch, cut and fill), every 50 m. The median station is 0.12 to 0.25 m off. The high values come from few places: river gorges beside the road (ny23a d 3900 at Fawn's Leap, ny86 d 7400 at High Falls) and the Storm King shelf (ny218 d 3000).
- **Streams**: the course is the OSM line; the level is the lowest lidar height across the channel, never rising downstream. Where the ground under a river's line stands more than 2 m above the water for 50 m or more, the river is moved into the flat channel that the lidar shows (`real-water.mjs` `intoBed`). This applies to the Ausable in Wilmington Notch (ny86 d 9360 and 9550), where the OSM line was up to 20 m off. Of 3,704 stream points within 70 m of the roads, 99 % are within 2.5 m of the lidar ground. The rest are crossings under the road, a few single points, and The Flume Fall (ny86 d 3620–3640, 40 to 60 m from the road), where the line runs about 6 m beside the lowest ground of a narrow gorge.
- **DEM source**: the cache does not say what the 2 m tiles were made from. Neighbouring heights show no trace of a 3 m or 10 m source, so the source is at least as fine as the tiles.
- **Banking**: the lidar cross-slope over the pavement (±3 m) at every metre. Kept where the surface is planar (residual under 12 cm, slope under 10 %), smoothed over 60 m. Before this, the bank was styled from curvature: 3–9 % RMS off.
- **Land cover**: NLCD 2021 sets the class and canopy % (tree density) and the conifer share (`route.js conifer(x,z)`). OSM polygons override it near the road.
  - Georeferenced by the TIFF ModelTransformationTag.
  - OSM water read as NLCD open water: ny9n 98 %, ny218 96 %, ny73 84 %. On ny86, ny23a and whiteface it is 27–43 %, because the ponds and creeks there are narrower than 30 m cells.
  - Centreline read as developed: 53–86 %, against 4–42 % for the same line shifted 150 m.
- **Named features** (`features` in `public/real/<id>.json`): waterfalls, peaks in sight with bearing and relative angle (DEM line of sight), overlooks, trailheads, parking and creek crossings. These come from OSM. Each feature has d and l in game metres and an elevation in m NAVD88.
- **Pull-offs**: lidar pull-offs (`pave: {d0,d1,side,width}`) are road-level shelves 4–12 m wider than usual on one side of a benched road, matched to OSM parking or viewpoints where one is within 80 m. The game widens the road there by a gravel bay (`route.js` `apron`). Mapped car parks beside the road are levelled with it as far as the survey allows, and paved (`route.js` `pianta`, `piazzali.js`).

## Styled, not measured
- **Pavement width.** OSM has no width tags. The game uses 8.5 m and narrows it where the lidar bench (pavement plus shoulders, `road.benchWidth`) is narrow: 7.0 m on whiteface, 6.6 m on ny218 (`route.js` `SPAN`).
- **River width.** OSM gives none for these rivers, so they are drawn 16 m wide and brooks 3.2 m. In the lidar the bed of the Ausable is wider along most of ny86; where the river is within 150 m of the road, the median is 27 to 30 m.
- **Storm King shelf.** At d 3000 the shelf is narrower than the 2 m lidar can resolve, so it is kept as traced.
- **Look.** Road surface, markings, rails and stone walls are styled, as are tree models and colours. Buildings get styled walls on OSM footprints. Ledges, gullies and broken rock faces are added to the measured slopes (`rilievo.js`, `parete.js`).
- **Water and far terrain.** Lake levels come from the DEM shoreline. The far skyline is a 20 m grid to about 4.4 km and a 200 m grid to 10 km. Whiteface has 10 m data farther out (`tools/real-monti.mjs`).

## Sprints (`scenic` in the route data)

Each stretch is about a minute long and scored on what the driver sees: open water in line of sight, relief, roadside falls, overlooks and peaks ahead, and twistiness. Town streets lose points. These are the sprints of the game; their par times were driven and are in `src/race.js`. The list `sprints` in the same file only divides the road into equal parts.

| route | sprints (d in m) |
|---|---|
| ny23a | Palenville 500–2550 · Fawn's Leap 2600–4100 · Bastion Falls 4800–6300 · Mountain Top Historical Society 6400–8475 |
| whiteface | Esther Mountain 1700–3475 · Lookout Mountain 3700–5750 · Whiteface Mountain 5800–7600 |
| ny86 | The Flume Fall 2700–4850 · Lower Stag Brook Falls 5000–7100 · High Falls (Main) 7200–9125 · Moss Cliff 9200–11475 |
| ny9n | Lake George at Bolton 2300–4500 · Bolton Landing 4800–6925 · Lake George Vista 7100–9280 |
| ny73 | Owls Head 300–2525 · Balanced Boulders 3600–5900 (the 7.6 km road holds only two) |
| ny218 | Storm King Mountain 1600–3175 · Pitching Point 4300–5975 · Crows Nest 6100–8250 |

Figures: `<id>-map.png`, `<id>-profile.png`, `<id>-xsec.png`, `<id>-cover.png`. They were drawn on 21 December 2026, before the last changes to the ground, so numbers printed in them can differ from the table. Current pictures are in the [gallery](../GALLERY.md).
