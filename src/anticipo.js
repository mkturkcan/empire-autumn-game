// Anticipo (head start): on a first visit the browser has to translate some 160 shader programs, and until now that began only when all files
// were there and the whole road was built. The graphics driver had nothing to do for the first ten or twenty seconds.
// The itch.io edition carries the texts of all of them (tools/itch-ask.mjs reads them from a real start, tools/itch-zip.mjs folds them into one
// file of some 300 KB), and a worker compiles them from the first second on. Nobody draws with these; but Chrome and Edge remember every
// program they have ever linked by its text, so when three.js asks for the same one, it is there in a few milliseconds.
// A browser that does not remember (tried with the first one), has no parallel compiling or no canvas for workers does what it always did.
// In the normal build there is no such file, and nothing here does anything.
import {pacco} from './deposito.js'
export const anticipo={on:false,over:true,why:'',n:[0,0,0,0],of:[0,0,0,0],part:[0,0,0,0],ms:0,name:''}
const ears=[],cores=globalThis.navigator?.hardwareConcurrency??4
let work=null
// what: 0 the ones the start needs, 1 those of poi.js, 2 the long ones that take over (staffetta.js)
export const pronto=what=>anticipo.over||anticipo.of[0]>0&&anticipo.n[what]>=anticipo.of[what]
export const attendi=what=>pronto(what)?Promise.resolve():new Promise(ok=>ears.push([what,ok]))
// Somebody leaves for another road. The browser opens the next page only when the driver is through with every program that this one has begun, and shows a
// standing picture until then: so from that moment on nothing new is begun, here in the worker, in staffetta.js and in poi.js. Every way out fires
// beforeunload, a click with a farewell picture says it earlier (invito.js, menu.js). A page that comes back, or is still there after a minute, goes on.
let gone=-1e9,want={}
export const parte=()=>performance.now()-gone<6e4
const partenza=()=>{gone=performance.now();corsie()}
for(const e of ['beforeunload','partenza'])globalThis.addEventListener?.(e,partenza)
globalThis.addEventListener?.('pageshow',e=>{if(e.persisted){gone=-1e9;corsie()}})
// Those that are under way cannot be called back. A page that goes at once stands still until the driver is through with them; one that waits for that
// (libero, at most ms) keeps moving meanwhile, and then the next page comes without delay (ospite.js). conta: a program of this page, open: of the worker.
let under=0,open=0;const free=[]
const look=()=>{if(under<1&&open<1)for(const f of free.splice(0))f()}
export const conta=p=>{under++;const back=()=>{under--;look()};p.then(back,back);return p}
export const libero=ms=>under<1&&open<1?Promise.resolve():new Promise(f=>{free.push(f);setTimeout(f,ms)})
// n: how many side by side. held: the crumpled sheet of the full game has to wait (main.js unhurt).
export const corsie=(n=want.lanes,held=want.held)=>{want={lanes:n,held};work?.postMessage({lanes:parte()?0:n,held})}
// Seconds until the start group is through, from what it has done so far.
export const resto=()=>pronto(0)?0:Math.min(60,anticipo.ms/1e3*(1-anticipo.part[0])/Math.max(.06,anticipo.part[0]))
// three.js writes the name of a material into the text of its program. Where several share one, the first to be seen gives it: at another place that is
// another text, and the browser would translate the same program once more. So that line stays out, here and in the list (tools/itch-zip.mjs).
const NOME=/^#define SHADER_NAME (.*)\n/m
function senzaNomi(){
  const P=globalThis.WebGL2RenderingContext?.prototype,give=P?.shaderSource;if(!give)return
  P.shaderSource=function(s,t){const m=NOME.exec(t);if(m&&s){s.nome=m[1];t=t.slice(0,m.index)+t.slice(m.index+m[0].length)}return give.call(this,s,t)}
}
// few: no more than so many, the longest, and two side by side (the trial on a Mac, avvio.js); 0: all of them
export function anticipa(road,weak,few=0){
  if(!pacco?.programs||typeof OffscreenCanvas==='undefined'||typeof Worker==='undefined'||new URLSearchParams(location.search).get('ahead')==='0')return
  try{work=new Worker(new URL('./anticipo-lavoro.js',import.meta.url),{type:'module'})}catch{return}
  anticipo.on=true;anticipo.over=false;senzaNomi()
  let news=performance.now()
  const end=why=>{if(anticipo.over)return;anticipo.over=true;anticipo.why=why;clearInterval(watch);hear();setTimeout(()=>{work?.terminate();work=null},500)}
  const hear=()=>{for(const e of ears.splice(0))if(pronto(e[0]))e[1]();else ears.push(e)}
  // Nobody waits for a worker that has fallen silent. (three looks: after a long job of this page its news are still in the letter box)
  let doubt=0
  const watch=setInterval(()=>{corsie();if(performance.now()-news<20e3)doubt=0;else if(++doubt>2)end('silent')},2000)
  work.onmessage=({data})=>{news=performance.now();if(data.open!=null||data.over){open=data.over?0:data.open;look()}if(data.of)Object.assign(anticipo,{n:data.n,of:data.of,part:data.part,ms:data.ms,name:data.name??anticipo.name});if(data.over)end(data.why);else hear()}
  work.onerror=e=>end('worker: '+e.message)
  want={lanes:few?2:Math.max(2,Math.min(24,cores*3>>2)),held:!weak}
  work.postMessage({url:new URL(pacco.programs,document.baseURI).href,key:road+(weak?'-':''),few,...want})
}
