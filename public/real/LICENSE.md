# License of the road data in this folder

**© OpenStreetMap contributors.** The road files `ny23a.json`, `whiteface.json`,
`ny86.json`, `ny9n.json`, `ny73.json` and `ny218.json` are a database made from
[OpenStreetMap](https://www.openstreetmap.org/copyright). They are available
under the **Open Database License (ODbL) 1.0**:
https://opendatacommons.org/licenses/odbl/1-0/. Rights in the single contents
are licensed under the Database Contents License (DbCL) 1.0:
https://opendatacommons.org/licenses/dbcl/1-0/.

The MIT license of the code does not cover these files.

## What you have to do

- **You show the map or a game made from it:** say where a user can see it that
  the data is © OpenStreetMap contributors and available under the ODbL, with a
  link to https://www.openstreetmap.org/copyright.
- **You change these files and publish the result:** publish your version under
  the ODbL as well.
- You need no permission and pay nothing, also for commercial use.

This is a summary, not the license. The text behind the link counts.

## What is in the folder

| Files | Made from | License |
| --- | --- | --- |
| `<road>.json` | Line of the road, side roads, bridges, water, buildings, names, places: OpenStreetMap, downloaded on December 21, 2026. Heights: USGS 3D Elevation Program (3DEP). Kind of land: National Land Cover Database (NLCD) 2021, USGS | ODbL 1.0. The USGS data alone is in the public domain |
| `<road>.light.png` | Shade of the ridges, reflected light and kind of woods around, computed from the road file | like the road file |
| `<road>.balze.bin`, `whiteface.monti.bin` | Rock faces and far mountains, computed from USGS 3DEP heights | MIT; the source is in the public domain |
| `<road>.card.jpg`, `<road>.plate.jpg` | Pictures of the running game | MIT; they show map data, so name OpenStreetMap when you use them |

The files are made by `tools/real-fetch.mjs`, `tools/real-route.mjs`,
`tools/real-light.mjs`, `tools/balze.mjs` and `tools/real-monti.mjs`. A few
source files hold small extracts of the same data, above all
`src/rilievi.js`, `src/road-cards.js`, `src/cartelli-dati.js` and
`src/luoghi-dati.js`. What is said here about the map data goes for them too.
