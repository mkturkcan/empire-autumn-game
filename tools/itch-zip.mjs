// npm run itch: the finished itch.io edition of the game, play/itch/empire-autumn-itch.zip.
//   1  pictures   tools/itch-pack.mjs: every texture small and fine as WebP (cached, minutes the first time, seconds later)
//   2  code       vite build with src/avvio.js as its start (loading screen with real megabytes, src/deposito.js)
//   3  packs      p/: everything a road needs for its first metre, a few files of up to 7 MB each, in the order of need
//      fine       f/: one file per big picture, fetched while the game runs (src/affina.js)
//   4  pages      game.html is the game. index.html, what itch.io opens, only holds it in a frame: that frame can take the whole screen and keeps it
//                 while another road loads inside it (src/schermo.js, src/cornice.js). check.html tries every shader program once and names
//                 those that a graphics driver refuses: for somebody whose computer does not get past the loading screen
//   5  ZIP        written here, with forward slashes, and checked against what itch.io accepts
// What itch.io asks for (itch.io/docs/creators/html5, December 2026): index.html at the top, at most 1000 files, 500 MB unpacked, no file above
// 200 MB, no path above 240 characters, relative addresses. A file that begins like gzip is served as if it were packed: none may.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import {deflateRawSync,gunzipSync,gzipSync,crc32} from 'node:zlib'
import {build} from 'vite'
// What the roads ask for right now. The list of the last time is good as long as nothing has changed in the game but the pictures of the roads for
// menu and loading screen, which are only shown (ASK=0: in any case, ASK=1: never).
import {ask,proof,mark,noted} from './itch-ask.mjs'
const before=mark(),same=process.env.ASK!=='1'&&fs.existsSync(noted)&&fs.readFileSync(noted,'utf8')===before
if(same)console.log('   0 s  the game has not changed since the roads were asked')
const unasked=process.env.ASK==='0'||same?[]:await ask()
const {asked,sheets,jobs,files,users,cache,site,work,root,pub,say,mb,ROADS,posters}=await import('./itch-pack.mjs')
import {roadCards} from '../src/road-cards.js'
import {shrink} from './itch-filter.mjs'
import {plain as licences} from '../src/licenze.js'
import {film} from '../src/invito.js'
import {files as films,nomi} from '../src/prologo.js'
const out=path.join(root,'play/itch/empire-autumn-itch.zip'),PACK=7e6,HEAD='EAPACK1\n'
const sha=b=>crypto.createHash('sha1').update(b).digest('hex').slice(0,8),read=f=>fs.readFileSync(path.join(pub,f)),hold=f=>fs.readFileSync(path.join(cache,f))
// width and height of a WebP file as a canvas writes it
const wide=b=>{const t=b.toString('latin1',12,16);if(t==='VP8X')return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];if(t==='VP8 ')return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];throw Error('a file of another kind: '+t)}
const put=(name,data)=>{const f=path.join(site,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);return data.length}

// ---- The code ----
fs.rmSync(site,{recursive:true,force:true}) // written by this tool only
// (ascii: with a single letter from outside Latin 1 a browser keeps all six million of the program in two bytes each)
await build({root,configFile:false,base:'./',logLevel:'error',esbuild:{charset:'ascii'},build:{outDir:site,emptyOutDir:true,copyPublicDir:false,reportCompressedSize:false,chunkSizeWarningLimit:1e5},
  plugins:[{name:'ascii',enforce:'post',generateBundle(_,all){for(const c of Object.values(all))if(c.type==='chunk')c.code=c.code.replace(/[^\x00-\x7f]/g,q=>'\\u'+q.charCodeAt(0).toString(16).padStart(4,'0'))}}, // (esbuild leaves those inside search patterns as they are, and one of them makes a browser keep two bytes for every letter of the program)
  {name:'itch',transformIndexHtml:{order:'pre',handler:html=>{if(!html.includes('./src/boot.js'))throw Error('index.html does not start src/boot.js');return html.replace('./src/boot.js','./src/avvio.js')}}}]})
say('code',mb(fs.readdirSync(path.join(site,'assets')).reduce((a,f)=>a+fs.statSync(path.join(site,'assets',f)).size,0)))

// ---- What goes into the packs ----
const first=new Set();for(const {seen} of Object.values(asked))for(const [n,[when]] of Object.entries(seen))if(when==='start')first.add(n)
// [name, bytes, roads, needed at the start, order]
const items=[],later=[],list={},add=(name,data,roads,start,order)=>items.push({name,data,roads:[...roads].sort().join(),start,order})
let fineBytes=0,fineFiles=0,midBytes=0
for(const {name,id,roads,src} of jobs){
  const s=sheets[name],o=list[name]={},starts=Object.values(src).some(f=>first.has(f.replace(/^\/public\//,'')))
  if(s.stub){o.stub=s.stub;continue}
  if(s.flip===0)o.flip=0
  for(const k of 'cnaod'){
    const e=s[k];if(!e)continue
    add(name+'#'+k,hold(e.s),roads,starts,/^real/.test(name)?0:/^surface/.test(name)?2:3)
    const row=o[k]=[e.planes,...e.size]
    if(e.f){const b=hold(e.f),to=`f/${id}-${k}-${sha(b)}.webp`;row.push(to,put(to,b));fineBytes+=b.length;fineFiles++}
    // (what the strong Mac shows: side, address, bytes, how many grey pictures lie in it)
    const big=e.f?hold(e.f).length:0,worth=f=>f&&hold(f).length>0&&hold(f).length<big-1e5,mid=(f,k)=>{const b=hold(f),to=`f/${id}-${k}-m-${sha(b)}.webp`,[w,h]=wide(b);midBytes+=b.length;fineFiles++;return [e.mid,to,put(to,b),w>h?Math.round(w/h):0]}
    if(worth(e.h))o.h=[1,...e.size,'',0,...mid(e.h,'h')];else if(worth(e.m))row.push(...mid(e.m,k))
  }
}
// The meshes of scanned things: the reduced copy, or for cut-out plants the whole glTF merged into one (scan.js would do the same at the start).
const models={}
for(const [name] of Object.entries(sheets)){
  const id=/^scan\/model\/(.+)$/.exec(name)?.[1];if(!id)continue
  const g=JSON.parse(read(`scan/model/${id}/${id}.gltf`)),m=g.materials[0],plant=!!sheets[name].o,roads=users.get(files.find(f=>f.startsWith(name+'/')))
  models[id]=[m.pbrMetallicRoughness?.roughnessFactor??1,m.pbrMetallicRoughness?.metallicFactor??1,m.normalTexture?.scale??1,+plant]
  add(`scan/lod/${id}.bin`,plant?merged(id,g):read(`scan/lod/${id}.bin`),roads,true,3)
}
function merged(id,g){
  const bin=read(`scan/model/${id}/${g.buffers[0].uri}`),P=[],N=[],U=[],I=[];let base=0
  const array=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3}[a.type],[A,size]={5126:[Float32Array,4],5125:[Uint32Array,4],5123:[Uint16Array,2],5121:[Uint8Array,1]}[a.componentType],step=v.byteStride||n*size,o=new A(a.count*n),at=bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0)
    for(let k=0;k<a.count;k++)for(let c=0;c<n;c++)o[k*n+c]=new A(bin.buffer.slice(at+k*step+c*size,at+k*step+(c+1)*size))[0];return o}
  const mul=(a,b)=>{const o=Array(16).fill(0);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o}
  const local=n=>{if(n.matrix)return n.matrix;const [x,y,z,w]=n.rotation??[0,0,0,1],[a,b,c]=n.scale??[1,1,1],t=n.translation??[0,0,0]
    return [(1-2*(y*y+z*z))*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,2*(x*y-z*w)*b,(1-2*(x*x+z*z))*b,2*(y*z+x*w)*b,0,2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*(x*x+y*y))*c,0,...t,1]}
  const walk=(k,up)=>{
    const n=g.nodes[k],M=mul(up,local(n))
    if(n.mesh!=null)for(const p of g.meshes[n.mesh].primitives){
      const pos=array(p.attributes.POSITION),nor=array(p.attributes.NORMAL),uv=array(p.attributes.TEXCOORD_0),ix=array(p.indices)
      // Directions with the inverse of the scale (all of them are turns and even scales).
      for(let i=0;i<pos.length;i+=3){
        const [x,y,z]=pos.subarray(i,i+3),[a,b,c]=nor.subarray(i,i+3);P.push(M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14])
        const q=[0,1,2].map(r=>[0,4,8].reduce((s,o,j)=>s+M[o+r]*[a,b,c][j]/(M[o]**2+M[o+1]**2+M[o+2]**2),0)),l=Math.hypot(...q)||1;N.push(...q.map(v=>Math.round(v/l*127)),0)
      }
      U.push(...uv);for(const i of ix)I.push(base+i);base+=pos.length/3
    }
    for(const c of n.children??[])walk(c,M)
  }
  for(const k of g.scenes[g.scene??0].nodes)walk(k,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
  const head=Buffer.alloc(12);head.write('SLD1',0,'latin1');head.writeUInt32LE(base,4);head.writeUInt32LE(I.length,8)
  return Buffer.concat([head,Buffer.from(new Float32Array(P).buffer),Buffer.from(new Int8Array(N).buffer),Buffer.from(new Float32Array(U).buffer),Buffer.from(new Uint32Array(I).buffer)])
}
// Everything else that a road asks for: cars, small pictures, the road itself. Pictures of the menu and music lie on their own.
const alone={}
for(const f of files){
  if(/^scan\//.test(f)||list[f])continue
  if(/\.(plate|card)\.jpg$|^(sound|invito|intro)\//.test(f)){put(f,read(f));continue}
  let data=read(f)
  // Packed inside already: open it, sorted numbers get smaller than that (these three are read either way).
  if(/^models\/(cockpit|ivy|cronometro|abitacolo|salotto-[\w-]+)\.bin$/.test(f)&&data[0]===31){data=gunzipSync(data);if(data[0]===31)throw Error(f)}
  add(f,data,users.get(f),first.has(f),/^real\//.test(f)?0:/^models\/(0|\w+-via)\.car$|cockpit/.test(f)?1:/^models/.test(f)?1.5:2.5)
}

// ---- Packs: same roads, same time, same kind together ----
const packs=[],groups=new Map()
// Trying every order of the numbers takes two minutes for all cars: kept by content.
const kept=d=>{
  const f=path.join(cache,crypto.createHash('sha1').update('shrink 1').update(d).digest('hex').slice(0,20)+'.shr')
  if(fs.existsSync(f)){const b=fs.readFileSync(f);return {raw:b.readUInt32LE(0),filtered:b[4],data:b.subarray(5)}}
  const r=shrink(d),h=Buffer.alloc(5);h.writeUInt32LE(r.raw,0);h[4]=r.filtered;fs.writeFileSync(f,Buffer.concat([h,r.data]));return r
}
for(const i of items){
  const r=/#|\.(webp|png|jpg)$/.test(i.name)?{data:i.data,raw:0,filtered:0}:kept(i.data);Object.assign(i,{body:r.data,raw:r.raw,filtered:r.filtered,full:i.data.length})
  const key=i.start?i.roads:'later '+i.name;(groups.get(key)??groups.set(key,[]).get(key)).push(i)
}
for(const [key,all] of groups){
  all.sort((a,b)=>a.order-b.order||(a.name<b.name?-1:1))
  let now=null
  for(const i of all){
    if(!now||now.size+i.body.length>PACK&&now.size>PACK/3||Math.abs(now.order-i.order)>=1&&now.size>PACK/2){now={key,size:HEAD.length,list:[],order:i.order,start:i.start,roads:i.roads.split(',')};packs.push(now)}
    now.list.push(i);now.size+=i.body.length
  }
}
packs.sort((a,b)=>b.start-a.start||a.order-b.order)
packs.forEach((p,n)=>{const b=Buffer.concat([Buffer.from(HEAD,'latin1'),...p.list.map(i=>i.body)]);p.file=`p/${String(n).padStart(2,'0')}-${sha(b)}.bin`;put(p.file,b)})
// start: a strong machine, light: a weak one
const start={},light={},needs=who=>packs.map((p,n)=>[p,n]).filter(([p])=>p.start&&p.roads.includes(who)).map(([,n])=>n),faults=[];for(const r of ROADS){start[r]=needs(r);light[r]=needs(r+'-')}
for(const r of unasked)faults.push('the list of '+r+' is an old one: node tools/itch-ask.mjs '+r.split(' ')[0])
for(const r of ROADS)if(!start[r].length)faults.push('nothing known about '+r+': node tools/itch-ask.mjs '+r)
for(const r of ROADS)say(r.padEnd(10),'before the first metre',mb(start[r].reduce((a,n)=>a+packs[n].size,0)),'in',start[r].length,'packs, a weak machine',mb(light[r].reduce((a,n)=>a+packs[n].size,0)))
for(const b of await proof(say))faults.push('a shader program does not compile: '+b)
// The texts of all shader programs in one file (src/anticipo.js): every line once, each text as runs of lines. The server packs it on the way.
// Without the line with the name of the material (senzaNomi there): the same program has another one at another place.
let programs=''
{
  const from=path.join(work,'programs.json'),all=fs.existsSync(from)?JSON.parse(fs.readFileSync(from,'utf8')):{texts:{},lists:{}},L=new Map(),lines=[],nr=new Map(),same=new Map(),t=[],s={},e=new Set(),bare=t=>t.replace(/^#define SHADER_NAME .*\n/m,'')
  const text=k=>{if(nr.has(k))return nr.get(k);const whole=bare(all.texts[k]);if(same.has(whole)){nr.set(k,same.get(whole));return nr.get(k)}same.set(whole,t.length);const o=[];for(const l of whole.split('\n')){let i=L.get(l);if(i===undefined){i=lines.length;L.set(l,i);lines.push(l)}if(o.length&&o.at(-2)+o.at(-1)===i)o[o.length-1]++;else o.push(i,1)}t.push(o);nr.set(k,t.length-1);return t.length-1}
  for(const r of ROADS)for(const [mode,sign] of [['6',''],['lite','-']]){const l=all.lists[r+'@'+mode];if(!l)continue;l.ext.forEach(x=>e.add(x));const once=new Set();s[r+sign]=l.list.map(([a,b,g,at])=>at?[text(a),text(b),g,at]:[text(a),text(b),g]).filter(([a,b])=>!once.has(a+'/'+b)&&once.add(a+'/'+b))}
  if(t.length){const b=Buffer.from(JSON.stringify({l:lines.join('\n'),t,s,e:[...e]}));programs=`p/programs-${sha(b)}.json`;put(programs,b);say('programs',t.length,'texts',mb(b.length)+', on the way',mb(gzipSync(b,{level:6}).length),Object.entries(s).map(([k,l])=>k+' '+l.length).join(' · '))}
}
const pacco={v:1,programs,packs:packs.map(p=>[p.file,p.size,p.list.map(i=>i.filtered?[i.name,i.body.length,i.raw,1]:i.raw?[i.name,i.body.length,i.raw]:[i.name,i.body.length])]),start,light,sheets:list,models,urls:alone}
if(process.argv.includes('--list'))for(const p of packs)console.log(p.file,mb(p.size),p.start?'start':'later',p.key.length>40?'all roads':p.key,p.list.map(i=>i.name.replace(/^.*\//,'')+' '+(i.body.length/1024|0)).join(', ').slice(0,900))

put('licenses.txt',licences())
// ---- The page ----
let html=fs.readFileSync(path.join(site,'index.html'),'utf8')
const code=fs.readdirSync(path.join(site,'assets')),json=JSON.stringify(pacco).replace(/</g,'\\u003c')
// The big script starts on its way with the page; it runs when the road is there.
const big=code.filter(f=>/\.js$/.test(f)).sort((a,b)=>fs.statSync(path.join(site,'assets',b)).size-fs.statSync(path.join(site,'assets',a)).size)[0]
const first6=JSON.stringify(Object.fromEntries(ROADS.map(r=>[r,'data:image/webp;base64,'+hold(posters[r]).toString('base64')])))
// The style sheet waits at the end: the first picture does not need it.
const styles=[...html.matchAll(/ *<link rel="stylesheet"[^>]*>\n?/g)].map(m=>m[0].trim());for(const s of styles)html=html.replace(s,'')
html=html.replace('<div id="load">',`<script>window.__posters=${first6}</script>\n  <div id="load">`).replace('</body>',styles.join('\n')+'\n</body>')
for(const c of roadCards){const t=c.title.replace(/^NY-\S+ /,'').replace('Veterans ','');if(!html.includes(`'${t}'`)||!html.includes(c.from.split(',')[0])||!html.includes(c.to))faults.push('index.html names '+c.id+' otherwise than src/road-cards.js: '+t)}
html=html.replace(/<script type="module"/,`<script type="application/json" id="pacco">${json}</script>\n  <link rel="modulepreload" crossorigin href="./assets/${big}">\n  <script type="module"`)
fs.writeFileSync(path.join(site,'game.html'),html)
const shell=`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
  <meta name="theme-color" content="#06120e">
  <title>EMPIRE AUTUMN</title>
  <style>html,body{margin:0;height:100%;overflow:hidden;background:#06120e;overscroll-behavior:none}iframe{position:fixed;inset:0;width:100%;height:100%;border:0;background:#06120e}</style>
</head>
<body>
  <iframe id="gioco" title="Empire Autumn" allow="autoplay; fullscreen; gamepad" allowfullscreen></iframe>
  <script>
    (function(){
      var f=document.getElementById('gioco'),keys=function(){try{f.contentWindow.focus()}catch(e){}}
      f.src='./game.html'+location.search+location.hash
      addEventListener('focus',keys);f.addEventListener('load',keys)
      document.addEventListener('fullscreenchange',keys)
    })()
  </script>
</body>
</html>
`
fs.writeFileSync(path.join(site,'index.html'),shell)
fs.copyFileSync(path.join(root,'tools/itch-check.html'),path.join(site,'check.html'))

// ---- The ZIP, and what itch.io would say to it ----
const all=[];(function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);if(e.isDirectory())walk(f);else all.push(path.relative(site,f).split(path.sep).join('/'))}})(site)
all.sort((a,b)=>(b==='index.html')-(a==='index.html')||(a<b?-1:1))
const sizes=all.map(f=>fs.statSync(path.join(site,f)).size),total=sizes.reduce((a,b)=>a+b,0)
if(all[0]!=='index.html')faults.push('no index.html at the top')
if(all.length>1000)faults.push(all.length+' files, 1000 allowed');else if(all.length>900)faults.push(all.length+' files, more than the 900 we want')
if(total>500e6)faults.push(mb(total)+', 500 allowed');else if(total>480e6)faults.push(mb(total)+', more than the 480 we want')
all.forEach((f,i)=>{
  if(sizes[i]>200e6)faults.push(f+' is larger than 200 MB')
  if(f.length>240)faults.push('path too long: '+f)
  if(!/^[\w./-]+$/.test(f))faults.push('letters in a name that may not survive: '+f)
  const h=Buffer.alloc(2),o=fs.openSync(path.join(site,f));fs.readSync(o,h,0,2,0);fs.closeSync(o);if(h[0]===31&&h[1]===139)faults.push('begins like gzip: '+f)
})
const twice=new Map();for(const f of all){const l=f.toLowerCase();if(twice.has(l))faults.push('same name but for the case: '+f);twice.set(l,f)}
for(const m of (html+shell).matchAll(/(?:src|href)="(\/[^"]*|https?:[^"]*)"/g))faults.push('address in a page is not relative: '+m[1])
for(const need of [...ROADS.flatMap(r=>[`real/${r}.plate.jpg`,`real/${r}.card.jpg`]),...['neve','pioggia','oro','dopo'].flatMap(v=>['','-s','-w'].map(k=>`invito/${v}${k}.webp`)),...(film?[...Object.values(films),nomi].map(v=>v.src.replace('./','')):[]),'licenses.txt','game.html','check.html'])if(!all.includes(need))faults.push('missing: '+need)
const body=[],centre=[];let at=0
const when=new Date(),stamp=((when.getFullYear()-1980)<<25|(when.getMonth()+1)<<21|when.getDate()<<16|when.getHours()<<11|when.getMinutes()<<5|when.getSeconds()>>1)>>>0
fs.mkdirSync(path.dirname(out),{recursive:true});const fd=fs.openSync(out+'.part','w'),write=b=>{fs.writeSync(fd,b);at+=b.length}
for(const f of all){
  const data=fs.readFileSync(path.join(site,f)),name=Buffer.from(f,'utf8'),less=/\.(webp|jpg|mp3|m4a|mp4|bin)$/.test(f)?null:deflateRawSync(data,{level:9}),packed=less&&less.length<data.length?less:data,crc=crc32(data)
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(0x800,6);h.writeUInt16LE(packed===data?0:8,8);h.writeUInt32LE(stamp,10);h.writeUInt32LE(crc,14);h.writeUInt32LE(packed.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(name.length,26)
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(0x0314,4);c.writeUInt16LE(20,6);h.copy(c,8,6,28);c.writeUInt16LE(name.length,28);c.writeUInt32LE((0o100644<<16)>>>0,38);c.writeUInt32LE(at,42)
  centre.push(c,name);write(h);write(name);write(packed)
}
const from=at;for(const b of centre)write(b)
const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(all.length,8);end.writeUInt16LE(all.length,10);end.writeUInt32LE(at-from,12);end.writeUInt32LE(from,16);write(end);fs.closeSync(fd)
// Does it start? A visitor on every road, without the graphics card (TRY=0 leaves that out, TRY=ny86 takes one road). Only a package that
// starts takes the place of the last one. Up to three pages side by side if there is memory for them; one that stood still gets a second try.
let starts=true
if(process.env.TRY!=='0'){
  const {spawn}=await import('node:child_process'),{freemem}=await import('node:os'),roads=process.env.TRY?.split(',')??ROADS,seen=path.join(work,'start'),code={};fs.rmSync(seen,{recursive:true,force:true})
  const visit=r=>new Promise(ok=>{
    const p=spawn(process.execPath,[path.join(root,'tools/itch-test.mjs'),r+':title=1'],{env:{...process.env,DRY:'1',SECONDS:'3',ZIP:out+'.part',OUT:seen,QS:'',RATE:'',COLD:'',CARD:'',PAIR:'',LITE:''},stdio:['ignore','pipe','inherit']});let text=''
    p.stdout.on('data',d=>{text+=d});p.on('close',c=>{code[r]=c;process.stdout.write(text);ok()})})
  const ran=r=>{try{return JSON.parse(fs.readFileSync(path.join(seen,r+'-title-1.json'),'utf8')).ready>0}catch{return false}},lanes=Math.max(1,Math.min(3,freemem()/7e9|0))
  say('starting it on',roads.join(' ')+',',lanes,'side by side')
  const left=[...roads];await Promise.all(Array.from({length:lanes},async()=>{for(let r;(r=left.shift());)await visit(r)}))
  for(const r of roads)if(!ran(r)){say('once more',r);await visit(r)}
  const lame=roads.filter(r=>!ran(r));starts=!lame.length
  if(!starts)faults.push('does not start on '+lame.join(' ')+'. The last good package stays where it is, this one is '+out+'.part')
  else if(roads.some(r=>code[r]))faults.push('it starts, but something is refused or goes wrong, see above')
}
if(starts)fs.renameSync(out+'.part',out)
const group={};all.forEach((f,i)=>{const k=f.includes('/')?f.split('/')[0]+'/':f;(group[k]??=[0,0])[0]++;group[k][1]+=sizes[i]});for(const [k,[n,b]] of Object.entries(group))say(k.padEnd(14),String(n).padStart(4),mb(b))
say(`${all.length} files (1000 allowed), ${mb(total)} unpacked (500 allowed), largest ${mb(Math.max(...sizes))} (200 allowed), longest path ${Math.max(...all.map(f=>f.length))} (240 allowed)`)
say('ZIP',mb(at),out)
const measured=r=>{try{return process.env.TRY==='0'?0:JSON.parse(fs.readFileSync(path.join(work,'start',r+'-title-1.json'),'utf8')).before}catch{return 0}}
// (before: bytes a visitor waits for until the first drive, the most of all roads that were started; the page on itch.io says it: itch-words.mjs)
fs.writeFileSync(path.join(work,'last.json'),JSON.stringify({files:all.length,unpacked:total,zip:at,before:Math.max(...ROADS.map(measured)),start:Object.fromEntries(ROADS.map(r=>[r,start[r].reduce((a,n)=>a+packs[n].size,0)])),code:sizes.filter((_,i)=>/^assets\/.*\.(js|css)$/.test(all[i])).reduce((a,b)=>a+b,0),faults},null,1))
for(const f of faults)say('FAULT',f)
if(faults.length)process.exitCode=1;else say('itch.io would accept it')
