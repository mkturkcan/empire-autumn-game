// Stills along a real road: every 500 m from the chase and wide cameras in
// Dry afternoon light, plus the tightest bend from chase, wide and bumper.
//   node tools/real-shots.mjs <id> [step=500]
// Raw PNGs go to temp/real/<id>/shots; docs/real/<id>-stills.jpg is a contact
// sheet, and six of them are kept as docs/real/<id>-<d>-v<view>.jpg.
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import path from 'node:path'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'

const id=process.argv[2]||'ny23a',step=Number(process.argv[3]||500)
const report=JSON.parse(await readFile(`temp/real/${id}/report.json`,'utf8'))
const out=path.resolve(`temp/real/${id}/shots`)
const specs=[]
for(let d=250;d<report.LENGTH;d+=step)for(const v of [0,1])specs.push(`${d}:afternoon:${v}:3`)
const bend=report.centreline.minRadiusAt
for(const v of [0,1,3])specs.push(`${bend}:afternoon:${v}:3`)
const server=await createServer({root:process.cwd(),logLevel:'error',server:{port:5194,host:'localhost',hmr:false,watch:null}})
await server.listen()
const code=process.env.SHEET_ONLY?0:await new Promise(r=>{const p=spawn(process.execPath,['tools/shot.mjs',out,...specs],{stdio:'inherit',env:{...process.env,PORT:'5194',ROUTE:id,WIDTH:'1280',HEIGHT:'720',SAMPLES:'6'}});p.on('exit',r)})
await server.close()
// contact sheet and picks
const files=(await readdir(out)).filter(f=>f.endsWith('.png')&&f.includes('afternoon')).sort((a,b)=>parseInt(a.slice(1))-parseInt(b.slice(1))||a.localeCompare(b))
const b=await chromium.launch({channel:'chrome',headless:true})
const page=await b.newPage({viewport:{width:1600,height:900}})
const enc=async f=>'data:image/png;base64,'+(await readFile(path.join(out,f))).toString('base64')
const sheet=files.filter(f=>specs.some(s=>f.startsWith('d'+s.split(':')[0]+'-')))
// linked, not inlined: fifty full-size PNGs are too large for setContent
const cells=sheet.map(f=>`<div style="position:relative"><img src="${f}" style="width:400px;display:block"><span style="position:absolute;left:5px;top:3px;color:#fff;font:13px sans-serif;text-shadow:0 0 3px #000">${f.replace('-afternoon','').replace('-w3.png','')}</span></div>`)
await writeFile(path.join(out,'sheet.html'),`<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(4,400px)">${cells.join('')}</body>`)
await page.goto(pathToFileURL(path.join(out,'sheet.html')).href,{waitUntil:'load'})
await page.screenshot({path:`docs/real/${id}-stills.jpg`,type:'jpeg',quality:72,fullPage:true})
const picks=process.env.PICKS?process.env.PICKS.split(','):[`${bend}:0`,`${bend}:1`,`${bend}:3`,...[.15,.45,.8].map(f=>`${250+step*Math.round(f*(report.LENGTH-250)/step)}:${f<.5?0:1}`)]
for(const p of picks){
  const [d,v]=p.split(':'),f=`d${d}-afternoon-v${v}-w3.png`
  await page.setContent(`<body style="margin:0"><img src="${await enc(f)}" style="width:1280px;display:block"></body>`)
  await page.setViewportSize({width:1280,height:720})
  await page.screenshot({path:`docs/real/${id}-${d}-v${v}.jpg`,type:'jpeg',quality:82})
}
await b.close()
console.log('shots',sheet.length,'exit',code)
