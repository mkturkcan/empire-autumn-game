// Pieno (whole). The chip of a Mac or an iPhone finds out by itself which point lies in front before it paints any, and paints that one alone. Not so where the program
// may throw a point away (`discard`): such a thing is painted in full, what is hidden too, and until then it hides nothing behind it. Ground, rock
// and houses can do that only for the places where one level dissolves into the next, or where the road ends far ahead: two or three pieces of thirty.
// But the program that can was worn by all of them (Dec 22, 2026). Here each of them gets a second one without those lines, for the pieces that stand
// whole. The points are the same to the last bit. Elsewhere nothing changes: other cards go by the order of the draws, and one program more would only be one more to link.
//   pieno(m)      the material without the dissolve, or m itself where there is nothing to gain
//   intere(g)     before the main pass: ground and rock that stand whole put it on. torna() takes it off again (mirrors and maps know only the usual one)
import * as T from 'three'
import {lite,machine} from './leggero.js'
import {real,CHUNK} from './route.js'

const on=lite&&machine.mac&&!!real
// The lines that are meant, by the names in them: the end of the road and the change of levels (cambio.js), ground under water, and what only a mirror asks
// (passId: ground and rock wear the second program in the main picture alone, there it is 0).
const DOTS=/^[ \t]*if\([^\n]*(?:trapasso|vCambio|P\.y<-1\.2|passId<1\.1&&)[^\n]*\)discard;[ \t]*(?:\/\/[^\n]*)?$/gm
export const senza=t=>{const s=t.replace(DOTS,'');return s===t||/\bdiscard\s*;/.test(s)?null:s}
export function pieno(m){
  if(!on||!m?.isShaderMaterial||m.userData.whole)return m
  const u=m.userData;if(u.pieno!==undefined)return u.pieno??m
  const text=senza(m.fragmentShader);if(!text){u.pieno=null;return m}
  const p=u.pieno=new T.ShaderMaterial({name:(m.name||'Ground')+' • whole',vertexShader:m.vertexShader,fragmentShader:text,uniforms:m.uniforms,defines:{...m.defines},side:m.side,
    polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,polygonOffsetUnits:m.polygonOffsetUnits})
  p.userData.whole=true;if(u.mesh)p.userData.mesh=q=>{const o=u.mesh(q);o.material=p;return o} // (for the trial draws, generale.js)
  return p
}
// The dissolve at the ends of the road begins at .878 of its reach (lieve.js, ricca.js); a piece keeps to its 80 m but for its skirts.
const END=.86,worn=[]
// Lowest corner of a piece of ground: below -1.2 it is shore under water, and that is left out.
const low=o=>{let y=o.userData.low;if(y===undefined){y=1e9;const a=o.geometry.attributes.position.array;for(let i=1;i<a.length;i+=3)if(a[i]<y)y=a[i];o.userData.low=y+=o.matrixWorld.elements[13]}return y}
export function intere(g){
  if(!on)return
  const {hill,rock}=g.materials,a=hill?.userData.pieno,b=rock?.userData.pieno,{x,y}=g.u.terrainReach.value,car=g.u.odometer.value
  for(const [i,c] of g.chunks){
    const from=i*CHUNK-car;if(!c.visible||from+CHUNK>END*x||-from>END*y)continue
    for(const o of c.children){const p=o.material===hill?a:o.material===rock?b:null
      if(p&&(p!==a||low(o)>-1)){worn.push(o,o.material,o.renderOrder);o.material=p;o.renderOrder-=.01}} // (the whole ones first: what they hide the others need not paint)
  }
}
export function torna(){for(let i=0;i<worn.length;i+=3){worn[i].material=worn[i+1];worn[i].renderOrder=worn[i+2]}worn.length=0}
