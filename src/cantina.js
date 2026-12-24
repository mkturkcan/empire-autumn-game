// Cantina (cellar): on a phone what nobody needs for the moment lies packed. The fine parts of all houses along a road are built while it loads, because a house is built
// in one go; but only those near the car are drawn, and the others waited in the page as they were: 104 MB on NY-218. Packed they are 23.
//   scendi(geometry)   its lists go down: a worker packs them, and then the page lets go of its own
//   risali(geometry)   down there again before the card gives its copy back (cambio.js); unten(a): does this list lie there?
//   satt()             a promise while too much waits for the packer: whoever builds houses waits as well
//   prenota(geometry)  it will be wanted soon: it stands in line, and svolgi() unpacks a little of the line with every picture. Whoever asks then finds it there
//   cala(root)         everything in there that has never been drawn (main.js, some seconds after the start)
//   razza(a)           the kind of the numbers of a list (Float32Array …), without fetching it, be it here or on the card (scarico.js); larghezza(a): bytes of one
// Nothing has to know of it: whoever asks for `attribute.array` gets it, unpacked at once (inflate, scompatta.js: a few milliseconds for a house). Is it still held by somebody,
// then that very one. What was asked for and did not go to the card goes down again after some seconds, unless somebody has written into it.
// The lists of a house belong to it alone (userData.sola). If nobody has asked for them on their way down, the page's own are handed back at once (frei.js).
import {apparecchio} from './leggero.js'
import {ART,offen,wert} from './scarico.js'
import {frei} from './frei.js'
import {blocchi,inflate} from './scompatta.js'
const ON=!!apparecchio.cellar&&typeof Worker==='function'&&typeof CompressionStream==='function'&&typeof WeakRef==='function'
const LEAST=2048,STATIC=35044,ROOM=4*1048576,MUCH=12*1048576,WHILE=3000,KIT=Symbol('kit'),NIX={deref(){}}
// (ready: bytes that were called and that nobody has come for yet)
export const cantina={on:ON,count:0,raw:0,packed:0,fetched:0,called:0,ready:0,ms:0}
const queue=[],out=new Map(),open=[],hungry=[];let worker=null,next=0,under=0,timer=0,later=0,waiting=0

// (its text goes into the worker as it stands here. cuts: [from, to, bytes of a number] of the lists of triangles, which pack best as differences.
// The whole list goes into the stream as one piece: by way of a Blob everything lay about once more in small ones until the worker cleared up)
const packer=()=>{self.onmessage=async({data:{id,buffer,cuts}})=>{
  for(const [a,b,w] of cuts){const L=w===2?new Uint16Array(buffer,a,(b-a)/2):new Uint32Array(buffer,a,(b-a)/4);for(let i=L.length-1;i>0;i--)L[i]-=L[i-1]}
  try{const c=new CompressionStream('deflate-raw'),w=c.writable.getWriter(),no=()=>{};w.write(new Uint8Array(buffer)).catch(no);w.close().catch(no);const p=await new Response(c.readable).arrayBuffer();self.postMessage({id,p},[p])}catch{self.postMessage({id})}
  try{buffer.transfer?buffer.transfer(0):structuredClone(0,{transfer:[buffer]})}catch{}
}}
const lists=g=>[...Object.values(g.attributes),g.index].filter(a=>a?.isBufferAttribute&&!a.isInstancedBufferAttribute&&a.usage===STATIC&&!Object.hasOwn(a,'onUploadCallback')&&wert(a)?.byteLength>=LEAST)
export function scendi(g){
  if(!ON||!g||g[KIT]||queue.some(q=>q.g===g))return
  // (whoever asks for one of them from here on may keep it)
  let bytes=0;for(const a of lists(g))bytes+=wert(a).byteLength
  const wait=g.userData.sola?lists(g).map(a=>{
    const x=wert(a),q={a,x,asked:false,get(){q.asked=true;return x}}
    Object.defineProperty(a,'array',{configurable:true,enumerable:true,get:q.get,set(y){plain(a,y)}});return q
  }):null
  queue.push({g,wait,bytes});waiting+=bytes;later||=setTimeout(pump,0)
}
export const satt=()=>waiting>MUCH?new Promise(k=>{hungry.push(k);setTimeout(k,5000)}):undefined
const fertig=bytes=>{waiting-=bytes;if(waiting<=MUCH/2)for(const k of hungry.splice(0))k()}
// Once the road stands: whatever else in the scene still waits for its first picture.
export function cala(root){if(ON)root.traverse(o=>{if(o.geometry&&lists(o.geometry).length)scendi(o.geometry)})}
function hire(){
  worker=new Worker(URL.createObjectURL(new Blob(['('+packer+')()'],{type:'text/javascript'})))
  worker.onmessage=({data:{id,p}})=>{const j=out.get(id);out.delete(id);under-=j.size;if(p)down(j,p);fertig(j.bytes);pump()}
  worker.onerror=()=>{worker?.terminate();worker=false;queue.length=0;out.clear();fertig(waiting)}
}
// A few megabytes at a time are on their way: they lie there twice.
function pump(){
  later=0
  while(queue.length&&under<ROOM){
    const {g,wait,bytes}=queue.shift(),parts=[];let size=0
    for(const q of wait?.filter(q=>own(q.a)?.get===q.get)??lists(g).map(a=>({a,x:a.array}))){const {a,x}=q,at=size;size+=x.byteLength+3&~3;parts.push({q,a,x,v:a.version,at,n:x.length,C:x.constructor,tri:a===g.index})}
    if(!parts.length){fertig(bytes);continue}
    if(worker===null)try{hire()}catch{worker=false}
    if(!worker){queue.length=0;fertig(waiting);return}
    const all=new Uint8Array(size);for(const {x,at} of parts)all.set(new Uint8Array(x.buffer,x.byteOffset,x.byteLength),at)
    const id=next++;under+=size;out.set(id,{g,parts,size,bytes})
    worker.postMessage({id,buffer:all.buffer,cuts:parts.filter(q=>q.tri).map(q=>[q.at,q.at+q.x.byteLength,q.C.BYTES_PER_ELEMENT])},[all.buffer])
  }
  // (nothing left to do: the worker's own memory is worth more than its life)
  if(!queue.length&&!out.size&&worker)setTimeout(()=>{if(!queue.length&&!out.size&&worker){worker.terminate();worker=null}},2000)
}
function down({g,parts,size},p){
  const kit={p:new Uint8Array(p),size,parts:[],raw:null}
  for(const e of parts){
    const {q,a,x}=e,o=own(a);if(a.version!==e.v||(q.get?o?.get!==q.get:wert(a)!==x))continue // (written to, or on the card meanwhile)
    const over=q.asked===false,part={at:e.at,n:e.n,C:e.C,tri:e.tri,v:e.v,kit,alone:over,ref:over?NIX:new WeakRef(x)};if(over)frei(x)
    a[KIT]=part;kit.parts.push(a);under0(a,part)
  }
  if(!kit.parts.length)return
  g[KIT]=kit;cantina.count+=kit.parts.length;cantina.raw+=size;cantina.packed+=p.byteLength
}
const own=a=>Object.getOwnPropertyDescriptor(a,'array')
const plain=(a,x)=>Object.defineProperty(a,'array',{configurable:true,enumerable:true,writable:true,value:x})
function under0(a,part){
  Object.defineProperty(a,'array',{configurable:true,enumerable:true,set(x){plain(a,x);a[KIT]=null},get(){
    const had=part.ref.deref(),x=had??fetch_(part),{kit}=part,{raw}=kit
    // (nobody has kept it so far: if it goes up now, it can be emptied, and with the last list of the mesh what all of them lie in)
    if(!had&&part.alone){offen(a,x,()=>{part.ref=NIX;if(++raw.n===kit.parts.length)frei(raw.u)});void a.array}else plain(a,x)
    part.ref=new WeakRef(x)
    open.push({a,x,part,t:performance.now()});timer||=setTimeout(close,WHILE);return x
  }})
}
// All lists of a mesh are asked for one after the other: unpacked once, kept until the page has a moment.
function fetch_(part){
  const {kit}=part
  if(!kit.raw){
    const t=performance.now(),{work,u}=kit;kit.work=kit.u=null
    if(work)for(const _ of work);
    ganze(kit,work?u:inflate(kit.p,new Uint8Array(kit.size)))
    cantina.fetched++;cantina.ms+=performance.now()-t
    if(kit.booked){kit.booked=false;cantina.ready-=kit.size}
  }
  if(!kit.raw.late){if(kit.raw.early)cantina.ready-=kit.size;kit.raw.late=true;setTimeout(()=>{kit.raw=null},0)}
  return new part.C(kit.raw.u.buffer,part.at,part.n)
}
// (lists of triangles lie there as differences)
function ganze(kit,u){
  for(const a of kit.parts){const q=a[KIT];if(q?.tri&&q.kit===kit){const L=new q.C(u.buffer,q.at,q.n);for(let i=1;i<L.length;i++)L[i]+=L[i-1]}}
  kit.raw={u,n:0,late:false}
}
// The line, a block of a pack at a time. ms: how long that may take in one picture. What nobody has come for after fifteen seconds is forgotten again.
const line=[]
export function prenota(g){const kit=g?.[KIT];if(kit&&!kit.raw&&!kit.booked){kit.booked=true;cantina.ready+=kit.size;line.push(kit)}}
export function svolgi(ms=1.5){
  for(const t=performance.now();line.length&&performance.now()-t<ms;){
    const kit=line[0];if(!kit.booked){line.shift();continue} // (somebody has asked for it before its turn)
    if(!(kit.work??=blocchi(kit.p,kit.u=new Uint8Array(kit.size))).next().done)continue
    const {u}=kit;kit.work=kit.u=null;kit.booked=false;line.shift();ganze(kit,u);cantina.called++
    const {raw}=kit;raw.early=true;setTimeout(()=>{if(kit.raw===raw&&!raw.late){kit.raw=null;cantina.ready-=kit.size}},15000)
  }
}
// What was asked for and is as it was: down again. (What has gone to the card is no longer ours, scarico.js.)
function close(){
  timer=0;const now=performance.now();let k=0
  for(const q of open){
    if(q.a[KIT]!==q.part||wert(q.a)!==q.x)continue
    if(q.a.version!==q.part.v){q.a[KIT]=null;continue} // (written to: what lies below is out of date)
    if(now-q.t<WHILE-50)open[k++]=q;else under0(q.a,q.part)
  }
  open.length=k;if(k)timer=setTimeout(close,WHILE/2)
}
export function risali(g){for(const a of g?.[KIT]?.parts??[]){const q=a[KIT];if(q)a.version===q.v?under0(a,q):a[KIT]=null}}
export const unten=a=>!!a[KIT]
export const razza=a=>wert(a)?.constructor??a[KIT]?.C??a[ART]??a.array?.constructor
export const larghezza=a=>razza(a).BYTES_PER_ELEMENT
if(ON)globalThis.__cantina=cantina // (for the tools)
