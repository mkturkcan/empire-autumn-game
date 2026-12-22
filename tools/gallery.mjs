// Usage: node tools/gallery.mjs   (ONLY=ny23a,ny218 to reshoot some roads;
// CONVERT_ONLY=1 to re-encode; NOCARDS=1 to keep the menu thumbnails)
// Shoot the docs/gallery stills on the six real roads: tools/shot.mjs on the
// still server at 2560x1440 with ROUTE=<id> (it waits its turn for the GPU),
// then PNG -> JPEG (q88, <=700 KB) through Chrome, docs/GALLERY.md, and the
// route-card thumbnails and loading plates (tools/road-cards.mjs THUMBS=1)
// from each road's first frame. LIST=1 prints the shots without taking them.
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {gpu,port} from './gpu.mjs'
import {skyLabel} from '../src/meridiana.js'
const root=fileURLToPath(new URL('..',import.meta.url)).replace(/\\/g,'/').replace(/\/$/,'')
// [road, d, sky, camera, weather (3 dry, 1 after rain, 2 rain, 4 snow, 5 storm), caption]
// The first frame of each road is its card thumbnail and loading plate, in
// the light the menu offers first there (bestLooks, src/itinerary.js).
export const list=[
 ['ny218',4520,'journey',1,3,'Storm King Highway at Pitching Point, the Hudson below'],
 ['ny218',3040,'afternoon',0,3,'The road blasted into the granite of Storm King Mountain'],
 ['ny218',2729,'afternoon',0,3,'Below the granite wall of Storm King, high above the river'],
 ['ny218',300,'afternoon',0,1,'After the rain at the old mill, Cornwall-on-Hudson'],
 ['ny218',150,'journey',0,3,'Morning on Hudson Street, Cornwall-on-Hudson'],
 ['ny218',10,'sunset',0,3,'First light on the fire station in Cornwall-on-Hudson'],
 ['ny218',5200,'afternoon',3,2,'Rain on the bench cut toward Crows Nest'],
 ['ny218',5100,'sunset',1,5,'Low sun under the storm clouds on the ledge at Crows Nest'],
 ['ny23a',6010,'afternoon',1,1,'The Bastion Falls horseshoe in Kaaterskill Clove'],
 ['ny23a',3900,'afternoon',0,3,'Kaaterskill Creek at Fawn’s Leap'],
 ['ny23a',7200,'afternoon',0,3,'Sandstone and red shale above the road, Kaaterskill Clove'],
 ['ny23a',11725,'afternoon',0,3,'Main Street, Tannersville'],
 ['ny23a',6400,'afternoon',0,4,'Above the horseshoe, first snow'],
 ['whiteface',7050,'afternoon',1,1,'The last switchback, just below the treeline'],
 ['whiteface',7880,'journey',0,3,'The top of the road at Whiteface Castle, above a sea of clouds'],
 ['whiteface',7520,'sunset',1,3,'High on Whiteface in the last light'],
 ['whiteface',4140,'afternoon',0,4,'Spruce woods in snow on the Veterans Memorial Highway'],
 ['ny86',9400,'afternoon',1,3,'The West Branch Ausable in Wilmington Notch, Moss Cliff'],
 ['ny86',9220,'afternoon',0,3,'The river below the road in Wilmington Notch'],
 ['ny86',3980,'afternoon',0,3,'Meadows between Wilmington and the Notch'],
 ['ny86',3180,'journey',0,3,'Morning in the woods before Flume Falls'],
 ['ny86',7300,'afternoon',0,2,'Rain at the High Falls Gorge overlook'],
 ['ny86',500,'sunset',0,1,'Wilmington after the rain, last sun'],
 ['ny73',5100,'afternoon',1,3,'Lower Cascade Lake under Cascade Mountain'],
 ['ny73',4500,'journey',0,3,'Mist on Lower Cascade Lake'],
 ['ny73',6680,'afternoon',0,3,'Afternoon sun in the woods above the Cascade Lakes'],
 ['ny73',2113,'afternoon',3,1,'After the rain below the Cascade Lakes'],
 ['ny73',5100,'sunset',0,5,'Storm at Lower Cascade Lake'],
 ['ny73',3700,'afternoon',0,4,'Pitchoff cliffs in snow'],
 ['ny9n',4550,'journey',1,1,'Lake George at Bolton Landing'],
 ['ny9n',4800,'sunset',0,2,'Rain in Bolton Landing, shops and lamps in the puddles'],
 ['ny9n',4700,'sunset',0,1,'Bolton Landing after the rain, last sun and a rainbow'],
 ['ny9n',3640,'afternoon',0,3,'Mid-morning on Lake Shore Drive'],
 ['ny9n',3600,'afternoon',0,4,'First snow on Lake Shore Drive']]
const weatherTag=['','after-rain','rain','dry','snow','storm'],weatherName=['','After rain','Rain','Dry','Snow','Storm'],camName=['chase','wide chase','hood','bumper','driver']
const only=process.env.ONLY?process.env.ONLY.split(','):null
const todo=list.filter(([r])=>!only||only.includes(r))
const roads=[...new Set(todo.map(s=>s[0]))]
const png=([r,d,style,view,w])=>`${root}/temp/gallery/${r}/d${d}-${style}-v${view}-w${w}.png`
const jpg=([r,d,,,w])=>`docs/gallery/${r}-d${d}-${weatherTag[w]}.jpg`
if(process.env.LIST){for(const [r,d,style,view,w,text] of todo)console.log([r,'d'+d,skyLabel(r,style),weatherName[w],camName[view],text].join(' | '));process.exit()}
if(!process.env.CONVERT_ONLY){
  const PORT=String(await port())
  for(const r of roads){
    const specs=todo.filter(s=>s[0]===r).map(([,d,style,view,w])=>[d,style,view,w].join(':'))
    const res=await new Promise(ok=>spawn('node',['tools/shot.mjs','temp/gallery/'+r,...specs],{cwd:root,stdio:'inherit',env:{...process.env,ROUTE:r,PORT,WIDTH:'2560',HEIGHT:'1440',SAMPLES:process.env.SAMPLES||'16'}}).on('exit',status=>ok({status})))
    if(res.status)console.log('shot failed for',r)
  }
}
fs.mkdirSync(`${root}/docs/gallery`,{recursive:true})
// shot.mjs takes its own turns; this browser only converts the pictures.
const free=await gpu('shared')
const b=await chromium.launch({channel:'chrome',headless:true})
const p=await b.newPage({viewport:{width:2560,height:1440}})
for(const s of todo){
  if(!fs.existsSync(png(s))){console.log('missing',png(s));continue}
  await p.setContent(`<body style="margin:0"><img id=i src="data:image/png;base64,${fs.readFileSync(png(s)).toString('base64')}"></body>`)
  await p.waitForFunction(()=>document.getElementById('i').complete)
  for(const q of [88,84,80,76]){
    const out=`${root}/${jpg(s)}`
    await p.screenshot({path:out,type:'jpeg',quality:q,clip:{x:0,y:0,width:2560,height:1440}})
    const kb=fs.statSync(out).size/1024
    if(kb<=700||q===76){console.log(out,q,Math.round(kb)+' KB');break}
  }
}
await b.close();free()
// docs/GALLERY.md from the whole list (frames not reshot keep their file).
const {roadCards}=await import('../src/road-cards.js')
const ones=['','one','two','three','four','five','six','seven','eight','nine'],count=list.length>19&&list.length<40?(list.length<30?'Twenty':'Thirty')+(list.length%10?'-'+ones[list.length%10]:''):String(list.length)
let md=`# Gallery

${count} stills from the six real roads at 2560×1440, in the morning, the afternoon and
at sunset, dry, after rain, in rain, in a storm and in snow. Every road is rebuilt 1:1 from OpenStreetMap
and USGS 3DEP lidar (see the README). Taken with \`tools/shot.mjs\` (staging
mode, accumulated samples, Cinematic quality, RTX 5090), converted to JPEG at
quality 76–88. As rendered: no paint-over, HUD off.

Reshoot with \`node tools/gallery.mjs\` (\`ONLY=ny23a\` for one road), or a single
frame with \`ROUTE=<id> WIDTH=2560 HEIGHT=1440 node tools/shot.mjs <dir> <d>:<sky>:<camera>:<weather>\`.
`
for(const c of roadCards){
  const shots=list.filter(s=>s[0]===c.id)
  if(!shots.length)continue
  md+=`\n## ${c.title}\n\n*${c.from} → ${c.to}, ${(c.length/1609.344).toFixed(1)} mi (${(c.length/1000).toFixed(1)} km), ${c.climb} m of climb.*\n`
  for(const s of shots){
    const [,d,style,view,w,caption]=s
    md+=`\n![${caption}](${jpg(s).replace('docs/','')})\n*${caption}. ${(d/1000).toFixed(2)} km along the road; ${skyLabel(s[0],style)}, ${weatherName[w].toLowerCase()}, ${camName[view]} camera.*\n`
  }
}
fs.writeFileSync(`${root}/docs/GALLERY.md`,md)
console.log('wrote docs/GALLERY.md')
// Menu thumbnails and loading plates from each road's first frame.
if(!process.env.NOCARDS){
  const env={...process.env,THUMBS:'1'}
  for(const r of roads){const first=list.find(s=>s[0]===r);if(fs.existsSync(png(first)))env['SRC_'+r]=png(first).slice(root.length+1)}
  await new Promise(ok=>spawn('node',['tools/road-cards.mjs'],{cwd:root,stdio:'inherit',env}).on('exit',ok))
}
