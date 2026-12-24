// Deposito: where the itch.io edition keeps its files (tools/itch-pack.mjs). Everything that a road needs for its first metre lies in
// a few pack files of 6 to 8 MB; the page downloads them itself, so it knows every byte: real progress, and after a break it goes on
// where it stopped. In the normal build there is no list in the page, `pacco` is null and nothing here does anything.
//   pacco.packs  [[address, bytes, [[name, bytes, unpacked bytes or 0, 1 if its numbers are in another order], ...]], ...]
//   pacco.start  {road: [numbers of the packs in the order in which the start needs them]}, pacco.light the same for weak machines
//   pacco.sheets {name of a texture or set: {c,n,a,o,d: [planes, small side, fine side, address of the fine file, its bytes]}}, and where the strong Mac shows less
//                than the fine side: [..., that side, address of a file of just this size, its bytes, planes in it (colour: 3, brightness and two hues)]; h: the same for the height alone
//   pacco.urls   {name: address} of files that lie on their own (pictures of the menu, music)
import {frei} from './frei.js'
import {gunzip} from './scompatta.js'
import {apparecchio} from './leggero.js'
const text=globalThis.document?.getElementById?.('pacco')?.textContent
export const pacco=text?JSON.parse(text):null
export const key=path=>path.replace(/^\.\//,'')
// (every pack starts with eight letters: a file that began like gzip would be unpacked on the way by the servers of itch.io)
const HEAD=8,shelf=new Map(),pulls=new Map(),ears=new Set()
if(pacco)pacco.packs.forEach(([,,list],k)=>{let from=HEAD;for(const [name,length,raw,mixed] of list){shelf.set(name,{k,from,length,raw,mixed});from+=length}})
export const holds=path=>shelf.has(key(path))
export const sheetOf=name=>pacco?.sheets[name]??null
// Side of the small version.
export const lato=name=>{const s=sheetOf(name);return s&&!s.stub?Math.max(...'cnaod'.split('').filter(k=>s[k]).map(k=>s[k][1])):8192}
// bytes: what the start of this road needs in all and what is there; broken: how often in a row a line gave nothing.
export const stato={bytes:0,total:0,broken:0,failed:null,done:false}
export const ascolta=f=>{ears.add(f);return ()=>ears.delete(f)}
const tell=()=>{for(const f of ears)f(stato)}
const nap=ms=>new Promise(r=>setTimeout(r,ms))
const SILENT=20e3,TRIES=7

// Somebody else reads from the line: a page that builds a road for seconds takes nothing from it meanwhile, and a slow line has lost those seconds.
// (its text goes into the worker as it stands here: nothing from outside may be used in it)
const lettore=()=>{
  self.onmessage=async({data:{id,url,from,priority,silent}})=>{
    const stop=new AbortController();let watch=0
    const wait=()=>{clearTimeout(watch);watch=setTimeout(()=>stop.abort(),silent)}
    try{
      wait()
      const r=await fetch(url,{signal:stop.signal,priority,headers:from?{Range:'bytes='+from+'-'}:{}})
      self.postMessage({id,status:r.status})
      if(r.ok){const reader=r.body.getReader();for(;;){const {done,value}=await reader.read();if(done)break;wait();self.postMessage({id,data:value},[value.buffer])}}
      self.postMessage({id,end:1})
    }catch(e){self.postMessage({id,error:String(e&&e.message||e)})}
    clearTimeout(watch)
  }
}
const calls=new Map();let reader=null,calling=0
function reads(){
  if(reader===null)try{
    reader=new Worker(URL.createObjectURL(new Blob(['('+lettore+')()'],{type:'text/javascript'})))
    reader.onmessage=({data})=>calls.get(data.id)?.(data)
    reader.onerror=()=>{reader=false;for(const f of [...calls.values()])f({error:'no reader'})}
  }catch{reader=false}
  return reader
}
// {status, ok, next(): the next piece, null at the end}
async function leggi(url,from,priority){
  if(!reads()){
    const stop=new AbortController();let watch=0
    const wait=()=>{clearTimeout(watch);watch=setTimeout(()=>stop.abort(),SILENT)},over=()=>clearTimeout(watch)
    try{
      wait()
      const r=await fetch(url,{signal:stop.signal,priority,headers:from?{Range:`bytes=${from}-`}:{}}),pipe=r.body.getReader()
      return {status:r.status,ok:r.ok,over,async next(){const {done,value}=await pipe.read();if(done){over();return null}wait();return value}}
    }catch(e){over();throw e}
  }
  const id=++calling,queue=[];let ring=null
  calls.set(id,m=>{if(ring){const f=ring;ring=null;f(m)}else queue.push(m)})
  // (a reader that says nothing at all, not even that the line is silent, is dead: from now on the page reads by itself)
  const one=async()=>{
    let watch=0;const m=queue.shift()??await new Promise(ok=>{ring=ok;watch=setTimeout(()=>{reader=false;ok({error:'silent reader'})},SILENT+15e3)})
    clearTimeout(watch);if(m.error){calls.delete(id);throw Error(m.error)}return m
  }
  reader.postMessage({id,url:new URL(url,document.baseURI).href,from,priority,silent:SILENT})
  const {status}=await one()
  return {status,ok:status>199&&status<300,over:()=>calls.delete(id),async next(){const m=await one();if(m.end){calls.delete(id);return null}return m.data}}
}

// One pack. Files are handed out as soon as they are complete, not when the pack is.
async function pull(k,job){
  const [url,size]=pacco.packs[k],room=job.data=new Uint8Array(size)
  let at=0,tries=0,counted=0
  const count=()=>{if(job.starts){stato.bytes+=at-counted;counted=at;tell()}}
  while(at<size){
    let r=null
    try{
      r=await leggi(url,at,job.starts?'high':'low')
      if(!r.ok)throw Error(r.status+' '+url)
      // A server without parts sends the file from its beginning: let the known part pass.
      let skip=r.status===206?0:at
      for(let value;value=await r.next();){
        const part=skip?value.subarray(Math.min(skip,value.length)):value
        skip-=value.length-part.length
        if(!part.length)continue
        room.set(part.subarray(0,size-at),at);at=Math.min(size,at+part.length);tries=0;stato.broken=0
        frei(value)
        for(const e of job.waiting.splice(0))if(e.from+e.length<=at)e.ok(room.subarray(e.from,e.from+e.length));else job.waiting.push(e)
        job.at=at;count()
      }
      if(at<size)throw Error('short '+url)
    }catch(e){
      if(++tries>=TRIES&&job.starts){stato.failed=e;tell();await new Promise(r=>{job.again=r});stato.failed=null;tries=0}
      else{if(job.starts){stato.broken=tries;tell()}await nap(Math.min(15e3,400*2**tries))}
    }finally{r?.over()}
  }
  return room
}
// After too many broken attempts the page asks the player (avvio.js); this goes on where it stopped.
export const riprova=()=>{for(const j of pulls.values()){j.again?.();j.again=null}tell()}
function fetchPack(k,starts=false){
  let job=pulls.get(k)
  if(!job){
    job={starts,at:0,waiting:[],again:null,room:null};pulls.set(k,job)
    job.done=pull(k,job).then(room=>{job.room=true;weg(job,room);habe(k)})
  }
  return job
}
// A pack that is complete leaves the page and becomes a blob, which the browser keeps elsewhere (forty megabytes while a road is being built). Whoever has just been handed a
// piece of it copies it first.
function weg(job,room){
  if(!apparecchio.unload)return
  try{job.blob=new Blob([room]);if(job.blob.size!==room.length)throw 0}catch{job.blob=null;return}
  job.data=null;setTimeout(()=>frei(room),50)
}
// The bytes of a file as they are in the pack: an array, or a blob.
const slice=async name=>{
  const e=shelf.get(name),job=fetchPack(e.k)
  if(job.blob)return job.blob.slice(e.from,e.from+e.length)
  // What is there is handed out at once, also from a pack on its way. (whoever asked between its last piece and its end waited for ever, the bar stood
  // at 57 %: twice in 25 starts on Dec 22)
  if(job.at>=e.from+e.length)return job.data.subarray(e.from,e.from+e.length)
  return new Promise(ok=>job.waiting.push({...e,ok}))
}
// The same as a blob. (a pack that the browser has lost after all is fetched again)
async function stuck(name,type){
  for(let k=0;;k++){
    const part=await slice(name);if(!(part instanceof Blob))return new Blob([part],{type})
    if(k||(await part.slice(0,1).arrayBuffer().catch(()=>null))?.byteLength)return part.slice(0,part.size,type)
    pulls.delete(shelf.get(name).k)
  }
}
export async function bytes(path){
  const name=key(path),e=shelf.get(name)
  if(!e.raw){const part=await slice(name);return part instanceof Blob?new Uint8Array(await part.arrayBuffer()):part.slice()} // (a copy of its own: whoever asks may hand it back, frei.js)
  // (a copy: the worker keeps what it is given. Once more if it has died with it in its hands)
  const part=async()=>{const p=await slice(name);return p instanceof Blob?stuck(name):p.slice()}
  let all;try{all=await gunzip(await part())}catch{all=await gunzip(await part())}
  if(all.length!==e.raw+(e.mixed?Math.ceil(e.raw/BLOCK):0))throw Error('Damaged file '+name)
  if(!e.mixed)return all
  const out=ordina(all,e.raw);frei(all);return out
}
// Back into the order of the original: tools/itch-filter.mjs has sorted meshes so that they pack better.
const BLOCK=1<<16,KINDS=[[0,0],[2,2],[4,2],[6,2],[8,2],[12,2],[16,2],[20,2],[4,4],[8,4],[12,4],[1,1],[4,1],[12,1],[16,1]]
export function ordina(d,size){
  const out=new Uint8Array(size),blocks=Math.ceil(size/BLOCK)
  for(let b=0;b<blocks;b++){
    const at=b*BLOCK,n=Math.min(BLOCK,size-at),x=d.subarray(blocks+at,blocks+at+n),[s,w]=KINDS[d[b]]
    if(!s){out.set(x,at);continue}
    const o=out.subarray(at,at+n),rows=Math.floor(n/s);let k=0
    for(let c=0;c<s;c++)for(let i=c,end=rows*s;i<end;i+=s)o[i]=x[k++]
    for(let i=rows*s;i<n;i++)o[i]=x[k++]
    if(w===1)for(let i=s;i<n;i++)o[i]+=o[i-s]
    else if(w===2){const v=new Uint16Array(out.buffer,at,n>>1),q=s>>1;for(let i=q;i<v.length;i++){const u=v[i];v[i]=v[i-q]+((u>>>1)^-(u&1))}}
    else{const v=new Uint32Array(out.buffer,at,n>>2),q=s>>2;for(let i=q;i<v.length;i++){const u=v[i];v[i]=v[i-q]+((u>>>1)^-(u&1))}}
  }
  return out
}
export const blob=async(path,type)=>{const name=key(path);if(!shelf.get(name).raw)return stuck(name,type);const all=await bytes(path),out=new Blob([all],{type});frei(all);return out}
const big=(s,want)=>s?Math.max(...[...want].filter(k=>s[k]).map(k=>s[k][2])):0
// The small version of a texture set as the picture workers want it (sviluppo-bagni.js unfold); fine: the addresses of the big one.
export async function foglio(name,want='cnaod'){
  want=want.replace('h','a') // (the small version has the height with the other numbers)
  const s=pacco.sheets[name],out={p:{},full:big(s,want)}
  await Promise.all([...want].filter(k=>s[k]).map(async k=>{out.p[k]=s[k][0]||1;out[k]=await blob(name+'#'+k,'image/webp')}))
  return out
}
// most: the side that the page is going to show, or up to 1 a share of the full one (leggero.js, small). The smallest file that has it.
export function fine(name,want='cnaod',most=8192){
  const s=pacco.sheets[name],out={p:{},full:big(s,want)},side=most>1?most:most*out.full;let bytes=0
  // (h: the height alone. Where there is no file for it, the one with the three numbers)
  for(const l of want){const k=l==='h'&&!(side<=s?.h?.[5])?'a':l,r=s?.[k],mid=side<=r?.[5],at=mid?6:3;if(r?.[at]){out.p[k]=(mid?r[8]:r[0])||1;out[k]=new URL(r[at],document.baseURI).href;bytes+=r[at+1]}}
  return bytes?{sheet:out,bytes}:null
}
export const strada=()=>{const id=new URLSearchParams(location.search).get('route');return pacco?.start[id]?id:Object.keys(pacco.start)[0]}
// Everything for the first metre, in the order of need, three packs at a time: more side by side would all end late.
let table=null
const reihe=list=>{const left=[...list],lane=async()=>{for(let k;(k=left.shift())!==undefined;)await fetchPack(k,true).done};return Promise.all([lane(),lane(),lane()])}
// What every road needs, while the front page still asks which one: 29 of the 32 MB of the light game, 31 of 34 of the full one. carica() finds them there or on
// their way and only adds the road's own.
export function comune(weak){
  if(!pacco||table)return
  const all=Object.values(weak?pacco.light:pacco.start);reihe(all[0].filter(k=>all.every(l=>l.includes(k))))
}
export async function carica(road,weak){
  table=weak?pacco.light:pacco.start
  const list=table[road];for(const k of list)stato.total+=pacco.packs[k][1]
  tell()
  // (what the front page has under way counts as begun: the road's own first, then to the end with all of them)
  const own=list.filter(k=>!pulls.has(k));await reihe(own);await Promise.all(list.map(k=>fetchPack(k,true).done))
  stato.done=true;tell()
}
// The game has everything it asked for: the packs may leave the memory. Whoever asks later gets them from the browser's cache.
export function sfoltisci(){for(const [k,job] of pulls)if(job.room&&!job.waiting.length)pulls.delete(k)}
// What the browser's cache has got from us in this tab. (The packs that all roads share, 30 MB, were read again for each of the five others, on every page, while
// somebody drove.)
const STORE='empire-autumn-packs',had=new Set(pacco?(()=>{try{return JSON.parse(sessionStorage.getItem(STORE))||[]}catch{return []}})():[])
const habe=k=>{had.add(pacco.packs[k][0]);try{sessionStorage.setItem(STORE,JSON.stringify([...had]))}catch{}}
// Another road before it is chosen: into the browser's cache, quietly.
export async function prepara(road){
  for(const k of (table??pacco.start)[road]??[])if(!pulls.has(k)&&!had.has(pacco.packs[k][0]))try{const r=await fetch(pacco.packs[k][0],{priority:'low'});for(const it=r.body.getReader();!(await it.read()).done;);habe(k)}catch{return false}
  return true
}
