// Avvio: the first script of the itch.io edition (tools/itch-zip.mjs puts it in the place of boot.js). The files of the road come first,
// with every megabyte counted; as soon as the road itself is here the game starts on top of the rest: its shader programs take the
// longest, and they do not need the pictures.
import {governa} from './cornice.js'
import './carattere.js'
import {pacco,carica,blob,strada,stato,riprova} from './deposito.js'
import {attesa} from './attesa.js'
import {machine,lite} from './leggero.js'
import {anticipa,anticipo} from './anticipo.js'

const load=document.getElementById('load'),label=document.getElementById('loadMessage')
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
  if(!machine.metal)anticipa(road,lite) // (there a link is the smaller part, and Apple's compiler does not like a crowd: src/guardia.js)
  globalThis.__strade={[road]:URL.createObjectURL(await blob(`real/${road}.json`,'application/json'))}
  const {launch}=await import('./main.js'),app=await launch()
  if(!app)return
  governa(app)
  const {begin,affinato}=await import('./affina.js'),{staffetta,mostra}=await import('./staffetta.js') // (not above: it asks route.js, and that wants the road from __strade)
  globalThis.__itch={app,stato,affinato,staffetta,anticipo,mostra,lite} // for tools/itch-test.mjs
  begin(app.game.r,()=>{app.game.force=true;app.invalidate()},()=>!!app.menu.page||app.sigla.on,()=>app.state.vel||0)
}
start().catch(e=>{console.error(e);sorry(/import|module|fetch/i.test(String(e))?'The connection broke while the game was loading.':'The game could not start. '+(e?.message||''))})
