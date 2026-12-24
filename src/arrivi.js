// Arrivi: how a picture comes to the card. While the game loaded, all its pictures lay in the page's memory, decoded, until the last program was linked: some hundred
// megabytes, enough for a phone to throw the page out. Now none of them waits, on no machine:
//   - a picture goes to the card as soon as it is decoded, one at a time between other work, and its points in the page's own memory go (sgombero.js),
//   - of a pack every layer goes up by itself (scaffale.js),
//   - the picture workers take nothing new while much is still waiting (sviluppo.js: pieno, svuotato; how much: apparecchi.js, waiting),
//   - and on a phone it becomes blocks there, a quarter of the size (torchio.js).
// This holds for every picture that the game has or will ever get, and nobody has to remember it: three.js tells of each upload, and what it tells comes here.
import * as T from 'three'
import {torchio} from './torchio.js'
import {scaffale} from './scaffale.js'
import {respiro} from './sgombero.js'
import {apparecchio} from './leggero.js'

const on=typeof document!=='undefined',BURST=128e6
const up=new Set(),raw=new Set(),OWN=Symbol('onUpdate')
let r=null,press=null,working=false,loading=true,drained=null,open,burst=0
const ready=new Promise(ok=>{open=ok})
export const arrivi={on,sent:0,most:0,apri,giro,chiudi,get waiting(){return up.size},get raw(){return raw.size},get press(){return press}}

// Decoded points that wait for the card, in bytes.
const heavy=t=>{const i=t.image;return i&&(i.data||i.close)?(i.width||0)*(i.height||0)*(i.depth||1)*4:0}
const load=()=>{let n=0;for(const t of up)n+=heavy(t);return n}
export const pieno=()=>on&&!!r&&load()>apparecchio.waiting
export const svuotato=f=>{drained=f}

// A picture with its final points (sgombero.js knows them all).
export function arriva(t){
  if(!on)return
  up.add(t);arrivi.most=Math.max(arrivi.most,load())
  if(r)work()
}
// three.js calls onUpdate when a picture has gone up, with all its smaller ones.
if(on)Object.defineProperty(T.Texture.prototype,'onUpdate',{configurable:true,
  set(f){this[OWN]=f},
  get(){return landed}})
function landed(t){t[OWN]?.(t);up.delete(t);if(press){raw.add(t);if(loading)work()}}

// From the first line of the renderer on.
function apri(renderer){
  if(!on)return
  r=renderer;press=apparecchio.blocks?torchio(r):null
  open();work()
}
// Packs of pictures whose layers come one by one: kinds is a list of {srgb,slopes}, one for each pack. Gives {strato(z,[bytes, …]),fine([texture, …])}, both true if
// it went well; or null: no card here. Then they stay in one piece, scan.js strati().
export async function pila(w,h,layers,kinds){
  if(!on)return null
  await ready;const all=kinds.map(k=>press?.pila(w,h,layers,k)??scaffale(r,w,h,layers,k))
  return {strato:(z,maps)=>{arrivi.sent++;burst+=maps.length*w*h*4;if(burst>BURST)work();return maps.every((b,i)=>all[i].strato(z,b))||(all.forEach(p=>p.via()),false)},fine:list=>list.every((t,i)=>all[i].fine(t))}
}
const tick=()=>new Promise(ok=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();ok()};c.port2.postMessage(0)})
// One picture into the press, or one up; false: nothing left to do.
function giro(){
  if(!r||r.getContext().isContextLost())return false
  for(const t of raw){raw.delete(t);if(press.take(t))return true}
  for(const t of up){
    up.delete(t);if(!t.image||!t.version)continue
    burst+=heavy(t);r.initTexture(t);arrivi.sent++
    if(!up.size||load()<apparecchio.waiting/2)drained?.()
    return true
  }
  return false
}
async function work(){
  if(working)return;working=true
  // (the driver keeps a copy of all that is in flight: it catches up now and then, sgombero.js)
  try{do{await tick();if(burst>BURST){burst=0;await respiro(r.getContext())}}while(loading&&giro())}
  catch(e){console.warn('arrivi',String(e))}
  finally{working=false}
}
// The end of the warm-up: everything that is there goes through, then the work space goes back to the card. What comes later goes up when it is drawn or
// between two pictures of the drive (renderer.js: draw).
async function chiudi(){
  if(!on)return
  while(giro())await tick()
  loading=false;press?.rest()
}
if(on)globalThis.__arrivi=arrivi // (for the tools: tools/bilancio.mjs)
