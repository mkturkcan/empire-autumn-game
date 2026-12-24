// Avvio: the first script of the itch.io edition (tools/itch-zip.mjs puts it in the place of boot.js). The files of the road come first,
// with every megabyte counted; as soon as the road itself is here the game starts on top of the rest: its shader programs take the
// longest, and they do not need the pictures.
import {governa} from './cornice.js'
import './carattere.js'
import {pacco,carica,bytes,strada,stato,riprova} from './deposito.js'
import {attesa,passi} from './attesa.js'
import {machine,lite,apparecchio} from './leggero.js'
import {ultima} from './riserva.js'
import {anticipa,anticipo} from './anticipo.js'

const load=document.getElementById('load'),label=document.getElementById('loadMessage')
// The text of a road as plain ASCII: with a single dash or © in it the browser keeps all four megabytes with two bytes a letter.
const piano=b=>{
  const parts=[],words=new TextDecoder();let from=0
  for(let i=0;i<b.length;i++)if(b[i]>127){
    const n=b[i]>239?4:b[i]>223?3:2,t=words.decode(b.subarray(i,i+n));parts.push(b.subarray(from,i))
    for(let k=0;k<t.length;k++)parts.push('\\u'+t.charCodeAt(k).toString(16).padStart(4,'0'))
    i+=n-1;from=i+1
  }
  parts.push(b.subarray(from));return parts
}
const sorry=text=>{load.hidden=false;load.className='error';label.textContent=text}
// Playing again goes through the page: everything is in the browser's cache by then.
async function start(){
  if(!machine.webgl)return sorry('This game needs WebGL 2. Turn on graphics acceleration in the settings of your browser, or open the page in a current Chrome, Edge, Firefox or Safari.')
  // Without it no file of the game can be unpacked (Safari before 16.4, Firefox before 113).
  if(typeof DecompressionStream!=='function')return sorry('This browser is too old for the game. Please update it: Chrome, Edge, Firefox 113 or Safari 16.4 and everything newer will do.')
  if(!machine.halfFloat)return sorry('This graphics chip cannot draw the light of this game (no floating point pictures). A newer computer, tablet or phone can.')
  const road=strada(),q=new URLSearchParams(location.search)
  // No road in the address, or one that does not exist: the first of the list.
  if(q.get('route')!==road){q.set('route',road);try{history.replaceState(null,'','?'+q+location.hash)}catch{}}
  attesa(load,label)(0,'Loading the road')
  document.getElementById('loadAgain').onclick=()=>stato.failed?riprova():location.reload()
  addEventListener('online',riprova)
  carica(road,lite)
  // On a Mac a link is the smaller part, and Apple's compiler does not like a crowd (src/guardia.js): no head start there. As a trial ?ahead=1 has the 25 longest programs linked, two
  // side by side, while the world is built and that compiler has nothing else to do. This browser remembers it until ?ahead=0; check.html shows how long the starts took, with it and without.
  let trial=false;try{const K='empire-autumn-ahead',a=q.get('ahead');if(a==='1')localStorage.setItem(K,'1');else if(a==='0')localStorage.removeItem(K);trial=localStorage.getItem(K)==='1'}catch{}
  if(!machine.metal||trial)anticipa(road,lite,machine.metal?25:0)
  globalThis.__strade={[road]:URL.createObjectURL(new Blob(piano(await bytes(`real/${road}.json`)),{type:'application/json'}))}
  const {launch}=await import('./main.js'),app=await launch()
  if(!app)return
  governa(app)
  // How long this start took, stage by stage, beside the last four: check.html shows it. It stays in this browser.
  try{const K='empire-autumn-starts',r=app.game.r;localStorage.setItem(K,JSON.stringify([{at:Date.now(),road,chip:machine.name,power:+machine.power.toFixed(2),light:lite,form:apparecchio.grain,ended:ultima,programs:r.info.programs?.length,ahead:anticipo.n[0],mb:Math.round(stato.bytes/1e6),steps:passi},...JSON.parse(localStorage.getItem(K)||'[]')].slice(0,5)))}catch{}
  const {begin,affinato}=await import('./affina.js'),{staffetta,mostra}=await import('./staffetta.js') // (not above: it asks route.js, and that wants the road from __strade)
  globalThis.__itch={app,stato,affinato,staffetta,anticipo,mostra,lite} // for tools/itch-test.mjs
  begin(app.game.r,()=>{app.game.force=true;app.invalidate()},()=>!!app.menu.page||app.sigla.on,()=>app.state.vel||0,()=>{const s=app.state;return !!s.wrecked||s.countdown>0&&!!(s.racing||s.competing)})
}
start().catch(e=>{console.error(e);sorry(/import|module|fetch/i.test(String(e))?'The connection broke while the game was loading.':'The game could not start. '+(e?.message||''))})
