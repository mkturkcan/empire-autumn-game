# What comes from others

**In one paragraph.** The code, the cars, the sounds, the songs and our own
pictures are under the MIT license ([LICENSE](LICENSE)). The road data is not:
the files `public/real/*.json` are a database made from OpenStreetMap and stay
under the Open Database License (ODbL). You may use and change them, also for
money, if you name "© OpenStreetMap contributors" and publish a changed version
of the data under the ODbL too ([details](public/real/LICENSE.md)). The scanned
surfaces and models come from Poly Haven and are CC0: use them as you like,
nobody has to be named. If you publish a game made from this repository, keep
the text of `LICENSE` with it and show the OpenStreetMap notice where a player
can find it. *Credits and licenses* on the title page of the game does both.

## In this repository

| Files | From | License | How we know |
| --- | --- | --- | --- |
| Base of the game: large parts of `src/`, `server/`, `tests/` and `tools/`; all of `art/` (Blender files and Python scripts); `inspection.html`, `brand/` in its first form | [Strada](https://github.com/Leonxlnx/Strada) by Leonxlnx and the Strada contributors | MIT, [LICENSE](LICENSE) | Compared file by file with commit 49c6e86 of Strada: all of `art/` and `server/` is unchanged |
| `public/models/*.bin` and `3`, `4`, `5-lite.car` | Strada | MIT | Same bytes as in Strada, made by its scripts in `art/` and `tools/`. Only `lampglass.bin` was changed here |
| `0.car`, `1.car`, `2.car` and their `-lite.car` in `public/models/` | Strada, changed by `tools/coach-occhi.mjs` | MIT | The tool reads the original files |
| All other `public/models/*.car` | Built by `tools/garage.mjs` and `tools/coach.mjs` out of Strada's car files | MIT | The tools |
| `public/sound/*.mp3` (Highline, Afterglow) | Strada, computed by `art/score.py`. No recordings are used | MIT | Same bytes as in Strada; the script is there |
| `public/surface/`: `aretes`, `bark`, `beads`, `bosco`, `botany`, `bridges`, `chip`, `fields`, `forte`, `groves`, `luce`, `onda`, `relief`, `schist`, `slate`, `stella`, `tramonto`, `treeline`, `tunnels`, `villages`, `weather` | Strada, computed by its scripts in `art/` and `tools/relief.mjs` | MIT | Same bytes as in Strada; the scripts are there |
| `public/surface/`: `chiome`, `foglie`, `foliage`, `fori`, `impostors` (and their `-n` files) | Drawn by code here: `tools/chiome.mjs`, `foglie.mjs`, `foliage.mjs`, `fori.mjs`, `impostors.mjs`. Some needles in `foliage` and the far spruces come from the Poly Haven models below | MIT, parts from CC0 sources | The tools |
| `public/scan/lod/` | Lighter versions of 3D scans by [Poly Haven](https://polyhaven.com) and its artists, made by `tools/scan-lod.mjs` and `tools/scan-trees.mjs` | [CC0 1.0](https://polyhaven.com/license) | The names of the files are the names of the models at Poly Haven |
| `public/scan/tex/`, `public/scan/model/` (not in the repository, `node tools/scan-fetch.mjs` downloads them) | Poly Haven | CC0 1.0 | The tool asks only Poly Haven |
| `public/real/*.json` | © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors; heights and land cover from the U.S. Geological Survey (3DEP, NLCD 2021) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/); the USGS data is in the public domain | `tools/real-fetch.mjs`, `tools/real-route.mjs`, and the entry `source` in every file. See [public/real/LICENSE.md](public/real/LICENSE.md) |
| `public/real/*.light.png` | Computed from the road files by `tools/real-light.mjs` | as for `public/real/*.json` | The tool |
| `public/real/*.bin` | Computed from USGS heights by `tools/balze.mjs` and `tools/real-monti.mjs` | MIT, source in the public domain | The tools |
| Small extracts in `src/rilievi.js`, `src/road-cards.js`, `src/cartelli-dati.js`, `src/luoghi-dati.js` | OpenStreetMap (lines, names, house numbers), USGS (heights) | as for `public/real/*.json` | Comments at the top of these files |
| `public/plates/`, `public/invito/`, `public/real/*.jpg`, `docs/gallery/`, `docs/isaac-export.jpg` | Pictures of this game | MIT. They show map data: name OpenStreetMap when you use them | Taken with our tools |
| `docs/real/*.png` | Maps and profiles drawn from the road data by `tools/real-verify.mjs`, `real-bench.mjs` and `real-cover-map.mjs` | as above | The tools |
| Letters of menus, instruments and road signs (`src/carattere.js`, `src/sign-font.js`, `src/instrument-type.js`) | Drawn as lines in the source code. The road signs follow the FHWA alphabets of the U.S. government, which are in the public domain | MIT | The code itself; no font file is in the repository |

## Formulas of others

Some short pieces of shader code follow published formulas:

| What | From | License |
| --- | --- | --- |
| Random numbers with the constants `.1031, .1030, .0973, 33.33` (twelve files in `src/`, search for `.1031`; `art/atmosphere.py`) | "Hash without Sine" by David Hoskins, https://www.shadertoy.com/view/4djSRW | MIT, Copyright (c) 2014 David Hoskins; the permission text is the same as in [LICENSE](LICENSE). Shadertoy does not let tools read the page, so we read the notice in a copy of the code, in the [documentation of pyssv](https://pyssv.readthedocs.io/en/latest/_modules/random.glsl.html) |
| Random numbers with the constants `0x7feb352d`, `0x846ca68b` (`src/ivy.js`) and `0x21f0aaad` (`src/fleet.js`) | [hash-prospector](https://github.com/skeeto/hash-prospector) by Chris Wellons and contributors | Unlicense (public domain) |
| Random numbers with integers (`pcg` in `src/nubi.js`, `pioggia.js`, `schizzi.js`, `steli.js`) | PCG by Melissa O'Neill; the form for graphics cards by Mark Jarzynski and Marc Olano, *Hash Functions for GPU Rendering*, 2020 | published formula |
| Even noise from pixel to pixel (`52.9829189`) | Interleaved gradient noise, Jorge Jimenez, 2014 | published formula |
| Numbers for the scattering of light in air (`src/cielo.js`, `src/nubi.js`) | Papers by Eric Bruneton and Sébastien Hillaire | published numbers |

## Libraries, fetched by npm

| Library | Used for | License |
| --- | --- | --- |
| [three.js](https://threejs.org) | runs in the game | MIT, [THREE-LICENSE.txt](THREE-LICENSE.txt) |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase | runs in the game | MIT, [QR-LICENSE.txt](QR-LICENSE.txt) |
| [Vite](https://vite.dev) | development | MIT |
| [linkedom](https://github.com/WebReflection/linkedom) | tests | ISC |
| [Playwright](https://playwright.dev) | tools that open a browser | Apache-2.0 |

## Not certain

- **Three historic markers.** The signs *Rip Van Winkle*, *Bolton Library* and
  *Indian Trail* repeat the words of the real markers (`src/cartelli-dati.js`
  names the pages). They are a few lines each. We found no license for them.
- **Names and brands.** Shops, churches, villages and agencies on signs carry
  their real names, as OpenStreetMap has them. A few belong to companies. The
  names stay with their owners; the MIT license gives no right to them. Nobody
  named on a sign takes part in this game or endorses it.
- **What Strada itself is made of.** We rely on its license file. Its scripts
  for models, pictures and songs are in `art/`, and we found nothing in them
  that comes from somewhere else.
- **Letters baked into four pictures** (`bridges`, `tunnels`, `villages`,
  `stella` in `public/surface/`). Strada's scripts drew them with fonts of
  Windows. The fonts themselves are not in the repository.
