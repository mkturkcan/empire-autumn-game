// Cornice: the game inside the frame of another page, as on itch.io. avvio.js takes this in before everything else.
// The keys only come here while the frame has the focus, and what the game leaves alone (arrows, space, the wheel) moves the page around it.
// A browser may also forbid the frame to store anything: then every look at localStorage is an error.
import {schermo} from './schermo.js'
for(const name of ['localStorage','sessionStorage'])try{const s=window[name];s.setItem('__cornice','1');s.removeItem('__cornice')}catch{
  // Kept until the page is closed.
  const m=new Map(),s={getItem:k=>m.get(String(k))??null,setItem:(k,v)=>{m.set(String(k),String(v))},removeItem:k=>{m.delete(String(k))},clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,get length(){return m.size}}
  try{Object.defineProperty(window,name,{value:s,configurable:true})}catch{}
}
const focus=()=>{try{if(!document.hasFocus())window.focus()}catch{}}
focus();addEventListener('load',focus)
// The game takes the click on its picture for itself, and then the browser does not move the focus either.
addEventListener('pointerdown',focus,{capture:true,passive:true})
// Something under this point that can scroll by itself (a long menu, the licences)?
const scrolls=e=>{for(;e&&e!==document.documentElement;e=e.parentElement)if(e.scrollHeight>e.clientHeight+1&&/auto|scroll/.test(getComputedStyle(e).overflowY))return true;return false}
const moves=/^(Arrow(Up|Down|Left|Right)|Space|Page(Up|Down)|Home|End)$/
addEventListener('keydown',e=>{
  if(!moves.test(e.code)||e.defaultPrevented||e.target.closest?.('input,select,textarea,[contenteditable]')||e.code==='Space'&&e.target.closest?.('button,a,summary')||scrolls(e.target))return
  e.preventDefault()
})
addEventListener('wheel',e=>{if(!e.defaultPrevented&&e.cancelable&&document.hasFocus()&&!scrolls(e.target))e.preventDefault()},{passive:false})
// Whatever leads out of the game opens beside it.
addEventListener('click',e=>{const a=e.target.closest?.('a[href^="http"]');if(a){a.target='_blank';a.rel='noopener'}},true)
// Full screen. "Click to launch in fullscreen" on itch.io only fills the window of the browser, and a browser gives the screen itself to nobody but a
// frame that has just been clicked or had a key pressed in it. So the first click or key takes it, on the loading screen already, and later the one
// that leads from a menu back to the road. Who switches it off in the game (F, settings) gets a window, the next time too.
// ?screen=0: never by itself, ?screen=1: for tools as well.
const asked=new URLSearchParams(location.search).get('screen'),wide=asked?asked!=='0':!navigator.webdriver,plain=/^(Enter|NumpadEnter|Space|Arrow\w+|Key[A-Z]|Digit\d)$/
let game=null,fresh=!schermo.on,last=''
const take=()=>{
  if(!wide||schermo.on||schermo.window||!schermo.can||last==='Escape'||navigator.userActivation?.isActive===false)return
  schermo.enter().then(()=>{fresh=false;focus()},()=>{})
}
addEventListener('keydown',e=>{
  last=e.code
  // (F is the switch itself as soon as the game runs)
  if(fresh&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&plain.test(e.code)&&!(game&&e.code==='KeyF'))take()
},true)
addEventListener('pointerup',e=>{last='';if(fresh&&e.button<1)take()},true)
const state=document.querySelector('#load .av-state')
if(wide&&state&&schermo.can&&!schermo.window&&!schermo.on){
  const p=document.createElement('p'),touch=matchMedia('(pointer:coarse)').matches
  p.id='loadWide';p.innerHTML='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4"/></svg>'+(touch?'Tap':'Click')+' for full screen'
  state.append(p);addEventListener('schermo',()=>{p.hidden=schermo.on||schermo.window;if(!p.hidden&&!game)fresh=true})
}
// Esc in full screen belongs to the browser and never arrives here: it means what it always means, a break on the road and one page back in a menu.
// A click beside the game takes the keys away: a break as well.
export function governa(app){
  const menu=game=app.menu,stop=()=>{if(!menu.page&&!app.sigla.on)menu.show('pause')},close=menu.close
  menu.close=function(...a){const r=close.apply(this,a);take();return r}
  addEventListener('schermo',()=>{
    const own=schermo.own;schermo.own=false
    if(schermo.on||own)return
    last='Escape' // (or the click before it would take the screen right back)
    if(!menu.page)stop();else if(menu.page!=='pause')menu.key('Escape')
  })
  addEventListener('blur',()=>setTimeout(()=>{if(app.state.started&&!document.hasFocus())stop()},250))
}
