// Scarico (unloading): every corner has one home. Every mesh lay in memory twice, on the card and in the page's own arrays, which nobody reads again: four hundred megabytes on a
// computer. A phone throws a page out when it holds too much, scripts, arrays and the graphics card counted together (two gigabytes, on some models one and a half). So when a
// list of corners has gone up, the page lets go of its copy.
// Nothing has to know of it: whoever does ask for `attribute.array` later gets it. Is it still held by somebody, then that very one; if not, it is read back from the card.
// It stays for some seconds then, and goes again if nobody has written into it. A list that goes up a second time stays for good, and so does one that is asked for again
// and again. So this holds for every mesh the game has or will ever get.
// A mesh whose place on the card is given back while the page wants to show it again later (cambio.js: houses out of reach) keeps its lists: tieni(geometry).
// Of a list that belongs to its mesh alone (offen) every look is counted. If the one for the upload was the only one, nobody can have kept it: it is emptied on the spot.
import * as T from 'three'
import {apparecchio} from './leggero.js'
import {frei} from './frei.js'

const LEAST=1024,STATIC=35044,HELD=Symbol('held'),ASK=Symbol('ask'),NIX={deref(){}},INDEX=34963,WHILE=4000,OFTEN=3
export const ART=Symbol('art') // the kind of the numbers of a list the page no longer has (razza, cantina.js)
export const scarico={on:!!apparecchio.unload&&typeof document!=='undefined'&&typeof WeakRef==='function',count:0,bytes:0,back:0,backBytes:0,lost:0,who:null,get asked(){return again.length}}
let gl=null,target=0,sent=null,timer=0
const again=[] // lists somebody has asked for: {a the attribute, x its array, v its version then, t when, o what is known of it}

const own=a=>Object.getOwnPropertyDescriptor(a,'array')
const fissa=(a,x)=>Object.defineProperty(a,'array',{configurable:true,enumerable:true,writable:true,value:x})
// x is the list of a from here on, and nobody else has it. over(): it has gone up and is empty.
export function offen(a,x,over){
  const q=a[ASK]={x,n:0,over,get(){q.n++;return x}}
  Object.defineProperty(a,'array',{configurable:true,enumerable:true,get:q.get,set(y){fissa(a,y)}})
}
// The list of a if it lies in the page, without a look at it being counted.
export const wert=a=>{const o=own(a),q=a[ASK];return o?.value??(q&&o?.get===q.get?q.x:undefined)}
function torna(a,C,n,buffer){
  const x=new C(n)
  if(gl.isContextLost()||!gl.isBuffer(buffer)){scarico.lost++;console.warn('scarico: a list is gone',a.name||'',n);return x}
  const was=gl.getParameter(gl.COPY_READ_BUFFER_BINDING);gl.bindBuffer(gl.COPY_READ_BUFFER,buffer);gl.getBufferSubData(gl.COPY_READ_BUFFER,0,x);gl.bindBuffer(gl.COPY_READ_BUFFER,was)
  scarico.back++;scarico.backBytes+=x.byteLength;scarico.who?.(a,x)
  return x
}
// three.js calls this when a list has gone up, for the first time or once more.
function salito(){
  const q=this[ASK],alone=q?.n===1&&own(this)?.get===q.get,x=wert(this)??this.array,first=sent===x;sent=null
  if(!first){this[HELD]=true;return} // (written to a second time: it will be again)
  if(this[HELD]||this.usage!==STATIC||!(x.byteLength>=LEAST))return
  const buffer=gl.getParameter(target===INDEX?gl.ELEMENT_ARRAY_BUFFER_BINDING:gl.ARRAY_BUFFER_BINDING);if(!buffer)return
  los(this,x,{C:x.constructor,n:x.length,buffer,asked:0},alone);scarico.count++;scarico.bytes+=x.byteLength
  this[ASK]=null;if(alone){q.over?.();frei(x)}
}
function los(a,was,o,gone){
  const ref=gone?NIX:new WeakRef(was);a[ART]=o.C
  Object.defineProperty(a,'array',{configurable:true,enumerable:true,set(x){fissa(a,x)},get(){
    const held=ref.deref(),x=held??torna(a,o.C,o.n,o.buffer);if(held)scarico.who?.(a,x,true)
    fissa(a,x);if(!held&&++o.asked>=OFTEN)a[HELD]=true
    else{again.push({a,x,v:a.version,t:performance.now(),o});timer||=setTimeout(fegen,WHILE)}
    return x
  }})
}
// What was asked for and is as it was: gone again.
function fegen(){
  timer=0;const now=performance.now();let k=0
  for(const q of again){
    if(q.a[HELD]||q.a.version!==q.v||own(q.a)?.value!==q.x)continue // (it is written to, has another array now, or lies packed)
    if(now-q.t<WHILE-50)again[k++]=q;else los(q.a,q.x,q.o)
  }
  again.length=k;if(k)timer=setTimeout(fegen,WHILE/2)
}
if(scarico.on)for(const K of [T.BufferAttribute,T.InterleavedBuffer])K.prototype.onUploadCallback=salito

// The page's own copies stay from here on. (without: those that lie packed, cantina.js)
export function tieni(geometry,without=()=>false){
  if(scarico.on)for(const a of [...Object.values(geometry?.attributes??{}),geometry?.index]){const o=a?.isInterleavedBufferAttribute?a.data:a;if(o&&!o[HELD]&&!without(o)){void o.array;o[HELD]=true}}
  return geometry
}
// From the first line of the renderer on.
export function apriScarico(renderer){
  if(!scarico.on)return
  gl=renderer.getContext();const send=gl.bufferData
  gl.bufferData=function(t,data,...rest){target=t;sent=data;return send.call(this,t,data,...rest)}
}
if(scarico.on)globalThis.__scarico=scarico // (for the tools)
