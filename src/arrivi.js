// Arrivi: how a picture comes to a phone. The page there may take some hundred megabytes and is thrown out when it takes more, and while the game loaded all its
// pictures lay in the page's memory, decoded, until the last program was linked. So on a phone none of them waits:
//   - a picture goes to the card as soon as it is decoded, one at a time between other work, and its points in the page's own memory go (sgombero.js),
//   - there it becomes blocks of a quarter of the size (torchio.js),
//   - and the picture workers take nothing new while much is still waiting (sviluppo.js: pieno, svuotato).
// This holds for every picture that the game has or will ever get, and nobody has to remember it: three.js tells of each upload, and what it tells comes here.
import * as T from 'three'
import {torchio} from './torchio.js'
import {apparecchio} from './leggero.js'

const on=apparecchio.blocks&&typeof document!=='undefined'
const up=new Set(),raw=new Set(),OWN=Symbol('onUpdate')
let r=null,press=null,working=false,loading=true,drained=null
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
  r=renderer;press=torchio(r)
  work()
}
const tick=()=>new Promise(ok=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();ok()};c.port2.postMessage(0)})
// One picture into the press, or one up; false: nothing left to do.
function giro(){
  if(!r||r.getContext().isContextLost())return false
  for(const t of raw){raw.delete(t);if(press.take(t))return true}
  for(const t of up){
    up.delete(t);if(!t.image||!t.version)continue
    r.initTexture(t);arrivi.sent++
    if(!up.size||load()<apparecchio.waiting/2)drained?.()
    return true
  }
  return false
}
async function work(){
  if(working)return;working=true
  try{do await tick();while(loading&&giro())}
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
