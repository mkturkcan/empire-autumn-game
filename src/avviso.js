// Avviso (notice): one small plate at the upper edge that says what has just happened to the player's things: a controller connected, a controller gone.
// It carries its own style, because it can come before the game's style sheets are there (the title page stands long before the game).
import {icon} from './icons.js'

const css=`#avviso{position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));z-index:90;pointer-events:none;display:flex;align-items:center;gap:.8em;padding:.6em 1.5em .62em 1.25em;font-size:clamp(13px,1.05vw,20px);line-height:1.25;color:#f7f5ee;
background:#0b1713f2;clip-path:polygon(.8em 0,100% 0,calc(100% - .8em) 100%,0 100%);opacity:0;transform:translate(-50%,-120%);transition:transform .32s cubic-bezier(.3,.7,.1,1),opacity .2s}
#avviso:before{content:"";position:absolute;left:0;top:0;bottom:0;width:1.15em;background:#ffb92e;clip-path:polygon(.8em 0,1.02em 0,.22em 100%,0 100%)}
#avviso.in{opacity:1;transform:translate(-50%,0)}#avviso svg{width:1.7em;height:1.7em;flex:none;color:#ffb92e}#avviso b{display:block;font-weight:700}#avviso small{display:block;font-size:.86em;opacity:.78}
@media (prefers-reduced-motion:reduce){#avviso{transition:opacity .2s;transform:translate(-50%,0)}}`
let box=null,timer=0
export function avvisa(title,line='',pic='',seconds=2.8){
  const d=globalThis.document;if(!d?.body?.append||!d.createElement)return
  if(!box){
    const style=d.createElement('style');style.textContent=css;d.head?.append(style)
    box=d.createElement('div');box.id='avviso';box.setAttribute?.('role','status');d.body.append(box)
  }
  box.innerHTML=(pic?icon(pic):'')+'<span><b></b><small></small></span>'
  const [b,s]=[box.querySelector('b'),box.querySelector('small')];if(b)b.textContent=title;if(s)s.textContent=line
  void box.offsetWidth
  box.classList.add('in');clearTimeout(timer);timer=setTimeout(()=>box.classList.remove('in'),seconds*1e3)
}
