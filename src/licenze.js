// Licenze: what must travel with the game. One list for the credits page (menu.js) and for licenses.txt in the package (tools/itch-zip.mjs).
import {film,makers} from './invito.js'
const mit=who=>`${who}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`
// [what, who, licence, address, full text]
export const credits=[
  ['The game','Empire Autumn is an adaptation of Strada by Leonxlnx and the Strada contributors: its cars, sounds, the songs Afterglow and Highline and the base of the renderer come from there. The adaptation has the same license.','MIT','',mit('Copyright (c) 2026 Leonxlnx and Strada contributors')],
  ['Roads, water, buildings, names','© OpenStreetMap contributors. The road files of the game contain OpenStreetMap data and are available under the same license.','Open Database License (ODbL) 1.0','https://www.openstreetmap.org/copyright','The license: https://opendatacommons.org/licenses/odbl/1-0/'],
  ['Elevation and land cover','U.S. Geological Survey: 3D Elevation Program (3DEP) lidar, National Land Cover Database (NLCD) 2021.','Public domain','https://www.usgs.gov/3d-elevation-program',''],
  ['Scanned ground, bark, rock, plants, walls','Poly Haven and its artists.','CC0 1.0','https://polyhaven.com/license',''],
  ['3D library','three.js','MIT','https://threejs.org',mit('Copyright © 2010-2025 three.js authors')],
  ['QR codes','qrcode-generator by Kazuhiko Arase. The word "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.','MIT','https://github.com/kazuhikoarase/qrcode-generator',mit('Copyright (c) 2009 Kazuhiko Arase')],
  ['Random numbers in the shaders','Hash without Sine by David Hoskins.','MIT','https://www.shadertoy.com/view/4djSRW',mit('Copyright (c) 2014 David Hoskins')],
  ['Lettering','The letters of the menus, instruments and road signs were drawn for this game. The road signs follow the FHWA alphabets, which are in the public domain.','with the game','',''],
  ['Music','The piece on the title page and the song Cascade were written for this game and are played by its own instruments.','with the game','',''],
  ...(film?[['Opening film','Filmed inside the game, on its own six roads. The score was written for the film; engine, wind and wipers are the sounds of the game. No outside music or recordings.','with the game','','']]:[])
]
// Who made it is the first line of the page and of the file. What Strada's license asks for follows, word for word.
const note='The cars and their names are made up. The game is not connected with New York State, the U.S. Geological Survey or OpenStreetMap, and it does not replace a map.'
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
export const licences=()=>`<p class="makers">${esc(makers)}</p>`+credits.map(([what,who,licence,url,text])=>`<section class="licence"><h3>${esc(what)}</h3><p>${esc(who)} <b>${esc(licence)}</b>${url?` <a href="${url}" target="_blank" rel="noopener">${esc(url.replace(/^https:\/\/(www\.)?/,''))}</a>`:''}</p>${text.length>200?`<details><summary>License text</summary><pre>${esc(text)}</pre></details>`:''}</section>`).join('')+`<p class="credit">${esc(note)}</p>`
export const plain=()=>'EMPIRE AUTUMN - licenses and credits\n\n'+makers+'\n\n'+credits.map(([what,who,licence,url,text])=>`${what.toUpperCase()}\n${who}\nLicense: ${licence}${url?'\n'+url:''}${text?'\n\n'+text:''}`).join('\n\n'+'-'.repeat(72)+'\n\n')+'\n\n'+'-'.repeat(72)+'\n\n'+note+'\n'
