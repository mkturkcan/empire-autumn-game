// Schermo: the whole screen. In the itch.io edition the game stands in a frame of its own page (game.html inside index.html, tools/itch-zip.mjs):
// there the frame takes the screen, and keeps it while another road loads inside. Everywhere else the page takes it itself. Every change, by the
// player or by the browser, reaches the window of the game as the event "schermo".
const frame=(()=>{try{const f=globalThis.frameElement;return f?.id==='gioco'?f:null}catch{return null}})(),page=()=>frame?.ownerDocument??globalThis.document
const KEY='empire-autumn-screen'
export const schermo={
  // The player has just left it with F or in the settings, not with the key of the browser (src/cornice.js asks and forgets).
  own:false,
  // (an iPhone gives the whole screen to films only: it knows no requestFullscreen at all)
  get can(){const d=page();return !!d&&d.fullscreenEnabled!==false&&typeof d.documentElement?.requestFullscreen==='function'},
  get on(){return !!page()?.fullscreenElement},
  // The player prefers a window: kept for the next visit.
  get window(){try{return localStorage.getItem(KEY)==='window'}catch{return false}},
  set window(v){try{if(v)localStorage.setItem(KEY,'window');else localStorage.removeItem(KEY)}catch{}},
  async enter(){await(frame??page().documentElement).requestFullscreen({navigationUI:'hide'})},
  // F, or the switch in the settings.
  async toggle(){
    const leave=this.on
    this.own=leave;this.window=leave
    if(leave)await page().exitFullscreen();else await this.enter()
  }
}
// Listened for and looked up: Chrome does not tell a frame in a frame of another site that it has lost the screen again (tried in version 159).
let was=schermo.on
const look=()=>{if(schermo.on!==was){was=!was;dispatchEvent(new Event('schermo'))}}
if(page()?.addEventListener){
  const d=page();d.addEventListener('fullscreenchange',look);addEventListener('resize',look);setInterval(look,250)?.unref?.()
  addEventListener('pagehide',()=>d.removeEventListener('fullscreenchange',look))
}
