// The darkroom: a few workers that turn scan JPEGs into bytes ready for the GPU.
// Decoding always ran beside the main thread, but flipping, resizing, reading
// back and packing did not: 150 maps cost it seconds while the page loaded.
//   develop('image',{url,flip}) -> Promise<{width,height,data}>, see sviluppo-bagni.js
// Without workers the same functions run here.
import * as WorkerModule from './sviluppo-worker.js?worker&inline'
import {baths} from './sviluppo-bagni.js'
import {pacco} from './deposito.js'
import {apparecchio} from './leggero.js'
import {pieno,svuotato} from './arrivi.js'
import {nur} from './frei.js'

export const canDevelop=typeof fetch==='function'&&typeof createImageBitmap==='function'&&typeof OffscreenCanvas==='function'
const LANES=Math.max(Math.min(2,apparecchio.darkroom),Math.min(apparecchio.darkroom,(globalThis.navigator?.hardwareConcurrency??4)*5>>4))
// itch.io: where memory is short a worker may never answer (seen on Dec 22, the bar stood at 57 % for ever). Its picture goes to another one.
const PATIENCE=pacco?45e3:0
const idle=[],queue=[],waiting=new Map()
let made=0,next=0,rest=0,broken=false,did=0,later=0
// For the loading stage: pictures still on their way, and those that are done.
export const darkroom=()=>({left:queue.length+waiting.size+later,did})
// Workers with nothing to do for a while go home: each keeps a decoded picture's worth of memory.
const close=()=>{for(const w of idle.splice(0)){w.terminate();made--}}
function hire(){
  if(made>=LANES||broken)return null
  try{
    const Lab=WorkerModule.default
    if(typeof Worker!=='function'||!Lab)throw 0
    const w=new Lab({name:'darkroom'})
    w.onmessage=({data:{id,out,error}})=>{
      const job=waiting.get(id);waiting.delete(id);w.job=null;clearTimeout(w.late)
      idle.push(w);advance();did++
      if(error)job.reject(Error(error));else{nur(...Object.values(out).filter(ArrayBuffer.isView));job.resolve(out)}
    }
    // A worker that cannot start: its job and all others run here.
    w.onerror=()=>{
      const job=w.job,at=idle.indexOf(w);clearTimeout(w.late)
      broken=true;made--;w.terminate();if(at>=0)idle.splice(at,1)
      if(job){waiting.delete(job.id);queue.unshift(job)}
      advance()
    }
    made++
    return w
  }catch{broken=true;return null}
}
function advance(){
  clearTimeout(rest)
  while(queue.length){
    if(pieno())return // (what is decoded goes to the card first, arrivi.js)
    const w=idle.pop()??hire()
    if(!w){
      if(!broken||made)return
      const job=queue.shift();baths[job.kind](job.job).then(job.resolve,job.reject)
      continue
    }
    const job=w.job=queue.shift()
    waiting.set(job.id,job)
    w.postMessage({id:job.id,kind:job.kind,job:job.job})
    if(PATIENCE)w.late=setTimeout(w.onerror,PATIENCE)
  }
  if(idle.length&&idle.length===made)rest=setTimeout(close,8000)
}
svuotato(advance)
// (__sviluppato: the list that tools/itch-probe.mjs reads to learn which picture is used in which size)
export const develop=(kind,job)=>{
  globalThis.__sviluppato?.push([kind,job.url??job.base,job.size??(job.max<4096?job.max:0)])
  return ancora(()=>new Promise((resolve,reject)=>{queue.push({id:next++,kind,job,resolve,reject});advance()}))
}
// A picture that could not be decoded (memory is short for a moment) or read is asked for again, twice, each time after a longer pause: whoever did without it
// did so for the whole session, and one layer of the ground took asphalt, rock and earth with it. (A name that is not there stays away. In the itch.io edition
// every source has had its own tries already, sviluppo-bagni.js: once more is enough.)
export async function ancora(once,tries=pacco?2:4,pause=600){
  for(let k=1;;k++)try{return await once()}catch(e){
    if(k>=tries||/ 404$/.test(String(e?.message??e)))throw e
    console.info('once more',String(e))
    later++;try{await new Promise(r=>setTimeout(r,pause*3**(k-1)))}finally{later--}
  }
}
// Workers resolve addresses against their own file, not against the page.
export const address=path=>new URL(path,globalThis.document?.baseURI??globalThis.location?.href??'http://localhost/').href
