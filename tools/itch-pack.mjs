// The pictures of the itch.io edition: smaller versions of every texture in a cache outside git. tools/itch-zip.mjs (npm run itch) builds the rest.
//   node tools/itch-pack.mjs --pictures      only the pictures, with a list of what they weigh
// What goes in is what the six roads ask for (temp/itch/requests.json, written by tools/itch-ask.mjs), strong machines and weak ones. Every texture exists twice:
//   small   in the packs that everybody loads before the first metre (512 a side, the road 1024, atlases half size)
//   fine    one file per map in f/, streams in behind the title and while driving (src/affina.js); weak machines never ask for it
//   mid     the same for the strong Mac, which shows scans at half that side (src/leggero.js, small): its pages fetched 146 MB of big files for two roads and
//           threw three points in four away. Made to come out no further from the original than the big file made smaller (itch-bagno.js, middle)
// Converted pictures are kept in temp/itch/cache by source, size and recipe, so a second build takes seconds.
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import os from 'node:os'
import crypto from 'node:crypto'
import {models as fleet} from '../src/fleet.js'
import {rimessa} from '../src/motor.js'
const root=path.resolve(import.meta.dirname,'..'),pub=path.join(root,'public'),work=path.join(root,'temp/itch'),cache=path.join(work,'cache'),site=path.join(work,'site')
const t0=Date.now(),say=(...a)=>console.log(((Date.now()-t0)/1e3).toFixed(0).padStart(4)+' s ',...a),mb=n=>(n/1e6).toFixed(1)+' MB'
export const ROADS=['ny23a','whiteface','ny86','ny9n','ny73','ny218']
// Who needs a file: 'ny86' a strong machine on that road, 'ny86-' a weak one (src/leggero.js), which draws the road from other scans.
export const WHO=ROADS.flatMap(r=>[r,r+'-'])
const VERSION=3 // of the recipes below: a new number converts everything again
for(const d of [work,cache])fs.mkdirSync(d,{recursive:true})

// ---- 1. What the roads ask for ----
export const asked=JSON.parse(fs.readFileSync(path.join(work,'requests.json'),'utf8')),users=new Map(),uses=new Map(),small1=new Map()
for(const [key,{seen,uses:list}] of Object.entries(asked)){
  const [r,mode]=key.split('@'),weak=mode!=='6',road=weak?r+'-':r;if(!ROADS.includes(r))continue
  for(const n of Object.keys(seen))(users.get(n)??users.set(n,new Set()).get(n)).add(road)
  for(const u of list??[]){
    const [kind,where,size]=u.split(' '),m=/^scan\/tex\/([^/]+)\//.exec(where);if(!m)continue
    const map=weak?small1:uses,e=map.get(m[1])??map.set(m[1],new Map()).get(m[1]);e.set(kind+(kind==='image'?'/'+where.split('/').pop().split('.')[0]:''),Math.max(+size,e.get(kind)??0))
  }
}
// The side at which the strong Mac shows a scan: the largest that any of its programs asks for.
const mac=new Map();for(const [key,{uses:list}] of Object.entries(asked))if(key.endsWith('@rich'))for(const u of list??[]){const [,where,size]=u.split(' '),id=/^scan\/tex\/([^/]+)\//.exec(where)?.[1];if(id)mac.set(id,Math.max(mac.get(id)??0,+size))}
const there=f=>fs.existsSync(path.join(pub,f)),always=(f,roads=WHO)=>{if(there(f))users.set(f,new Set(roads))}
// Files that a short visit does not touch, or that belong to every road by their name.
for(const id of ROADS){for(const f of fs.readdirSync(path.join(pub,'real')))if(f.startsWith(id+'.')&&/\.(json|bin|png)$/.test(f))always('real/'+f,[id,id+'-']);for(const k of ['plate.jpg','card.jpg'])always(`real/${id}.${k}`)}
for(const f of fs.readdirSync(path.join(pub,'sound')))always('sound/'+f)
// The cards of the featured drives (src/invito.js), the first thing on the page: they lie beside it, each on its own.
for(const f of fs.readdirSync(path.join(pub,'invito')))always('invito/'+f)
// The opening film (src/prologo.js), once it is there: two sizes, each on its own.
if(there('intro'))for(const f of fs.readdirSync(path.join(pub,'intro')))if(/\.(mp4|webp)$/.test(f))always('intro/'+f)
// The cars of the garage (src/motor.js, rimessa) come when somebody chooses them; the later ones have a light body as well, for traffic and mirrors.
for(const n of rimessa){always(`models/${fleet[n].file}.car`);if(n>5)always(`models/${fleet[n].file}-lite.car`)}
always('models/abitacolo.bin')
for(const f of fs.readdirSync(path.join(pub,'models')))if(/^salotto-.+\.bin$/.test(f))always('models/'+f) // (the light in the rooms of the modern cars, src/salotti.js)
for(const f of [...users.keys()])if(/^plates\//.test(f)||!there(f)||/\.gltf$/.test(f))users.delete(f)
const files=[...users.keys()].sort()

// ---- 2. Pictures ----
const stamp=f=>{const s=fs.statSync(path.join(pub,f));return f+':'+s.size+':'+Math.round(s.mtimeMs)}
const sizeOf=f=>{const b=Buffer.alloc(1<<21),h=fs.openSync(path.join(pub,f)),n=fs.readSync(h,b,0,b.length,0);fs.closeSync(h)
  if(b.readUInt32BE(0)===0x89504e47)return [b.readUInt32BE(16),b.readUInt32BE(20),b[25]===6]
  if(b.toString('latin1',0,4)==='RIFF'){const t=b.toString('latin1',12,16);if(t==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3),!!(b[20]&16)];if(t==='VP8 ')return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383,false];const v=b.readUInt32LE(21);return [1+(v&16383),1+((v>>14)&16383),!!(v>>28&1)]}
  for(let i=2;i<n;){if(b[i]!==0xff){i++;continue}const m=b[i+1];if(m>=0xc0&&m<=0xcf&&m!==0xc4&&m!==0xc8&&m!==0xcc)return [b.readUInt16BE(i+7),b.readUInt16BE(i+5),false];i+=2+b.readUInt16BE(i+2)}
  throw Error('size of '+f)}
// Kinds of file: c colour, n the two slopes of a normal map, a occlusion, roughness, height (and metal, where there is any), o cut-out,
// d four numbers of an atlas. goal: decibels to the original, reached with the lowest quality that does.
const recipe={
  c:{srgb:true,goal:38,lo:.72,hi:.93},
  n:{planes:[0,1],goal:36,lo:.6,hi:.92},
  a:{goal:33.5,lo:.5,hi:.88},
  o:{planes:[0],goal:40,lo:.8,hi:.95},
  d:{goal:38,lo:.7,hi:.95}
}
const jobs=[],sheets={}
const add=(name,src,kinds,{fine,small,level,width,flip,tall=1,mid=0,ground=false})=>{
  const sheet=sheets[name]={},id=name.replace(/^(scan\/tex|scan\/model|surface|real)\//,(_,k)=>k==='scan/tex'?'':k==='scan/model'?'m-':k==='real'?'r-':'s-').replace(/\.\w+$/,'').replace(/[^\w-]/g,'_')
  if(flip===false)sheet.flip=0
  const list=[],keep=Object.fromEntries(Object.entries(src).map(([k,f])=>[k,'/public/'+f]))
  for(const [k,extra] of Object.entries(kinds)){
    const r={...recipe[k],...extra}
    // (small and fine are widths; the page counts by the longer side: a light map of 472 x 3764 came out at 59 x 472, and all the ground was dark)
    sheet[k]={planes:r.planes?.length??0,size:[Math.min(small,fine),fine].map(s=>Math.round(s*Math.max(1,tall))),metal:r.metal||undefined}
    for(const [tier,size] of [['s',Math.min(small,fine)],['f',fine]]){
      if(tier==='f'&&fine<=small)continue
      const spec={...r,size,...tier==='s'?{goal:r.goal-2,lo:Math.max(.4,r.lo-.15)}:{}}
      const key=crypto.createHash('sha1').update(JSON.stringify([VERSION,Object.values(src).map(stamp),width,level,spec])).digest('hex').slice(0,20)
      list.push({...spec,out:key+'.webp',tier,k});sheet[k][tier]=key+'.webp'
      if(tier==='f'&&mid&&mid<fine){
        const own=crypto.createHash('sha1').update(JSON.stringify(['middle 3',key,mid])).digest('hex').slice(0,20)+'.webp'
        list.push({...r,size:mid,today:'/temp/itch/cache/'+key+'.webp',out:own,tier:'m',k});sheet[k].m=own;sheet[k].mid=mid
        // (the light game reads the height of the ground, never its gloss and hollows: a file for the height alone)
        if(r.planes?.length===3&&ground){const h=crypto.createHash('sha1').update(JSON.stringify(['middle 3',key,mid,'h'])).digest('hex').slice(0,20)+'.webp';list.push({...r,planes:[2],of:3,size:mid,today:'/temp/itch/cache/'+key+'.webp',out:h,tier:'h',k});sheet[k].h=h}
      }
    }
  }
  jobs.push({name,id,src:keep,width,level,files:list,roads:new Set(Object.values(src).flatMap(f=>[...users.get(f)??[]]))});sheet.id=id
}
const sets=new Set(files.map(f=>/^scan\/tex\/([^/]+)\//.exec(f)?.[1]).filter(Boolean)),models=new Set(files.map(f=>/^scan\/model\/([^/]+)\//.exec(f)?.[1]).filter(Boolean))
for(const id of sets){
  const have=Object.fromEntries(['diff','nor','arm','disp'].map(m=>[m,`scan/tex/${id}/${m}.jpg`]).filter(([,f])=>users.has(f))),weak=!uses.has(id)&&small1.has(id),u=(weak?small1:uses).get(id)??new Map(),w=sizeOf(Object.values(have)[0])[0]
  const layer=u.get('layer')??0,road=u.has('pave'),single=[...u.keys()].some(k=>k.startsWith('image'))||!u.size
  const side=road?1024:512,fine=weak?Math.min(w,side):Math.min(w,Math.max(layer,u.get('bark')??0,road?4096:0,single?2048:0)),small=Math.min(fine,side),kinds={},src={...have}
  if(have.diff)kinds.c={from:'diff'}
  if(have.nor)kinds.n={from:'nor'}
  if(have.arm){kinds.a={pick:have.disp?[['arm',0],['arm',1],['disp',0]]:[['arm',0],['arm',1]]};kinds.a.planes=kinds.a.pick.map((_,i)=>i)}
  add('scan/tex/'+id,src,kinds,{fine,small,width:fine,level:id==='roof_slates_03'||undefined,mid:mac.get(id),ground:layer>1024})
}
for(const id of models){
  const all=files.filter(f=>f.startsWith(`scan/model/${id}/textures/`)),of=re=>all.find(f=>re.test(f)),src={},kinds={}
  const d=of(/_diff_/),n=of(/_nor_/),a=of(/_arm_/)??of(/_rough_/),o=of(/_alpha\.png/)
  if(d){src.diff=d;kinds.c={from:'diff'}}
  if(n){src.nor=n;kinds.n={from:'nor'}}
  if(a){src.arm=a;kinds.a={pick:[['arm',0],['arm',1]],planes:[0,1]}}
  if(o){src.alpha=o;kinds.o={from:'alpha'}}
  if(d)add('scan/model/'+id,src,kinds,{fine:Math.min(1024,sizeOf(d)[0]),small:512,width:1024})
}
// Atlases of the surface folder: numbers, not colours, alpha as well. The light maps of the roads the same way, never made smaller.
for(const f of files.filter(f=>/^surface\/.*\.(png|webp)$/.test(f))){
  const [w,h,alpha]=sizeOf(f);if(w*h<=1<<19||/fori/.test(f))continue
  if(/aretes/.test(f)){sheets[f]={stub:[90,96,98,0]};jobs.push({name:f,id:'aretes',src:{},files:[],roads:users.get(f)});continue} // painted mountains: only the fictional road shows them (light.js realSky)
  add(f,{all:f},{d:{from:'all',planes:alpha?[0,1,2,3]:[0,1,2],...alpha?{clear:2}:{}}},{fine:w,small:w>>1,tall:h/w}) // (clear: transparent texels keep their numbers, itch-bagno.js)
}
for(const f of files.filter(f=>/\.light\.png$/.test(f)))add(f,{all:f},{d:{from:'all',planes:[0,1,2,3],goal:48,lo:.85,hi:.99}},{fine:sizeOf(f)[0],small:sizeOf(f)[0],tall:sizeOf(f)[1]/sizeOf(f)[0],flip:false})

// The first picture of each road, small enough to stand in the page itself.
export const posters={},little=ROADS.map(id=>{
  const f=`real/${id}.card.jpg`,out=crypto.createHash('sha1').update('poster 1'+stamp(f)).digest('hex').slice(0,20)+'.webp';posters[id]=out
  return {name:'poster '+id,id:'poster-'+id,src:{all:'/public/'+f},files:[{from:'all',size:480,q:.42,out}],roads:new Set([id])}
})
const missing=[...jobs,...little].map(j=>({...j,files:j.files.filter(f=>!fs.existsSync(path.join(cache,f.out)))})).filter(j=>j.files.length)
const notes=path.join(cache,'notes.json'),note=fs.existsSync(notes)?JSON.parse(fs.readFileSync(notes,'utf8')):{}
say(jobs.length,'picture sets,',missing.length,'to convert')
if(missing.length){
  const page='<!doctype html><title>itch</title>'
  const srv=http.createServer((q,r)=>{
    const name=decodeURIComponent(q.url.split('?')[0])
    if(q.method==='POST'&&name.startsWith('/out/')){const parts=[];q.on('data',c=>parts.push(c)).on('end',()=>{const f=path.join(cache,path.basename(name));fs.writeFileSync(f+'.part',Buffer.concat(parts));fs.renameSync(f+'.part',f);r.end('ok')});return}
    if(name==='/'){r.setHeader('Content-Type','text/html');return r.end(page)}
    const f=path.join(root,name);if(!/^[\\/](public|tools|temp[\\/]itch[\\/]cache)[\\/]/.test(f.slice(root.length))||!fs.existsSync(f)){r.statusCode=404;return r.end()}
    r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':'application/octet-stream');fs.createReadStream(f).pipe(r)
  }).listen(0,'127.0.0.1')
  await new Promise(r=>srv.once('listening',r))
  const {chromium}=await import('playwright'),lanes=+(process.env.LANES||Math.max(2,Math.min(12,os.cpus().length>>2)))
  // Without the graphics card on purpose: this job never waits for a turn and never takes one.
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),tab=await browser.newPage()
  tab.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))console.log('  chrome:',m.text())})
  let done=0
  await tab.exposeFunction('report',(name,res)=>{
    done++
    if(res.error)return say('FAILED',name,res.error)
    for(const o of res.out)note[o.out]={name,...o}
    fs.writeFileSync(notes,JSON.stringify(note))
    say(`${done}/${missing.length}`,name,res.out.map(o=>`${o.w} ${(o.bytes/1024|0)} KB q${o.q} ${o.far.join('/')}${o.miss?' !':''}`).join(' · '))
  })
  await tab.goto(`http://127.0.0.1:${srv.address().port}/`)
  await tab.evaluate(async({list,lanes})=>{
    list.reverse();const run=async()=>{const w=new Worker('/tools/itch-bagno.js');for(let j;j=list.pop();){const res=await new Promise(ok=>{w.onmessage=e=>ok(e.data);w.onerror=e=>ok({error:e.message});w.postMessage(j)});await window.report(j.name,res)}w.terminate()}
    await Promise.all(Array.from({length:lanes},run))
  },{list:missing.map(({name,id,src,width,level,files})=>({name,id,src,width,level,files})),lanes})
  await browser.close();srv.close()
}
const size=f=>fs.statSync(path.join(cache,f)).size
export {jobs,sheets,files,cache,site,work,root,pub,say,mb,size,note,sizeOf}
if(process.argv.includes('--pictures')){
  const sum={};for(const j of jobs)for(const f of j.files){const g=j.name.split('/').slice(0,2).join('/').replace(/\/[^/]*\.\w+$/,'')+' '+f.k+' '+f.tier;(sum[g]??=[0,0])[0]++;sum[g][1]+=size(f.out)}
  for(const [k,[n,b]] of Object.entries(sum).sort())say(k.padEnd(18),String(n).padStart(4),mb(b))
  say('small',mb(jobs.flatMap(j=>j.files).filter(f=>f.tier==='s').reduce((a,f)=>a+size(f.out),0)),'fine',mb(jobs.flatMap(j=>j.files).filter(f=>f.tier==='f').reduce((a,f)=>a+size(f.out),0)),'mid',mb(jobs.flatMap(j=>j.files).filter(f=>/[mh]/.test(f.tier)).reduce((a,f)=>a+size(f.out),0)))
}
