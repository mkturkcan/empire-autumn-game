// Commiato (farewell): another road is another page. There would be two of them in memory then, the old one until the browser clears up behind it: some gigabytes on the graphics
// card of a computer while the next road loads, and a phone throws a page out for less. So the old page gives back what it has in the moment it goes: what lies on the card, its
// arrays, the sound, its workers.
// A page that comes back out of the browser's own store after that begins anew.
import {apparecchio} from './leggero.js'
import {frei} from './frei.js'

// Every array that can be reached from here, near ones first, for so many milliseconds. Nothing that has to be asked for (a list on the card, scarico.js) is asked for.
export function schiere(roots,ms=120){
  const seen=new Set(),found=new Set(),todo=[...roots],end=performance.now()+ms,N=globalThis.Node
  for(let i=0;i<todo.length;i++){
    if(!(i&255)&&performance.now()>end)break
    const o=todo[i];if(!o||typeof o!=='object'||seen.has(o)||o===globalThis||N&&o instanceof N)continue
    seen.add(o)
    if(ArrayBuffer.isView(o)||o instanceof ArrayBuffer){found.add(o.buffer??o);continue}
    if(o instanceof Map||o instanceof Set){for(const v of o.values())if(v&&typeof v==='object')todo.push(v);continue}
    if(Array.isArray(o)){if(o.length&&typeof o[0]==='object')for(const v of o)if(v&&typeof v==='object')todo.push(v);continue}
    for(const k of Reflect.ownKeys(o)){const v=Object.getOwnPropertyDescriptor(o,k)?.value;if(v&&typeof v==='object')todo.push(v)}
  }
  return found
}
export const commiato={
  gone:false,
  // app: the page (main.js). last: what it still has to write down before.
  prepara(app,last){
    globalThis.addEventListener('pagehide',()=>{
      try{last()}catch{}
      if(!apparecchio.unload||this.gone)return
      this.gone=true
      const {game}=app
      try{
        for(const w of [game?.landscape?.worker,game?.landscape?.helper])w?.terminate()
        game?.r?.forceContextLoss()
        app.audio?.ac?.close?.()
        frei(...schiere([game,app]))
      }catch{}
    })
    globalThis.addEventListener('pageshow',e=>{if(e.persisted&&this.gone)location.reload()})
  }
}
