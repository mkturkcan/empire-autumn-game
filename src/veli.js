// Veli (veils): on a strong Mac (rich, leggero.js) a car's body is drawn by two or three short programs instead of one long one. Apple's compiler gives up on
// long texts (guardia.js), and everything a car consists of stood in one: lacquer, forty materials, wheels, glass with a cabin behind it, lamps, plates.
//   the body itself   sheet, trim, parts, wheels (vernice.js: CORPO)
//   VETRI             glass, lamps, plates: triangles whose third number of `faro` is negative (dressLamps)
//   LIVREA            the painted sheet of a car that wears a drawing (its own program leaves that sheet out then, uniform vestito)
// The veils are children of the mesh whose triangles they draw: the shell, a loose panel (scocca.js), the nose seen from the seat (prua.js). They share its corners
// and numbers, have a list of triangles of their own, and follow whatever their owner is given: dents, another paint, another list.
import * as T from 'three'
import {rich} from './leggero.js'
const VETRO=0,VESTE=1,defines=[{VETRI:1},{LIVREA:1}],names=['Glass and lamps','Livery of a car'],none=T.Object3D.prototype.onBeforeRender
const pieces=new WeakMap() // geometry: [glass, livery] of it
const mine=(q,z,m)=>q===VETRO?z<0:z>0&&(m===0||m===2||m===18)
function triangles(g,q,count){
  const I=g.index.array,F=g.attributes.faro?.array,M=g.attributes.finish?.array,out=new I.constructor(count);let n=0
  if(F&&M)for(let t=0;t<count;t+=3){const i=I[t];if(I[t+1]!==i&&mine(q,F[4*i+2],M[2*i])){out[n++]=i;out[n++]=I[t+1];out[n++]=I[t+2]}}
  return out.slice(0,n)
}
// count: so many corners of the owner's list are asked, the rest is not to be drawn
function piece(g,q,count=g.index.count){
  let c=pieces.get(g)
  if(!c){pieces.set(g,c=[]);g.addEventListener('dispose',()=>{for(const p of c)p?.dispose()})}
  let p=c[q]
  if(!p){p=c[q]=new T.BufferGeometry();p.attributes=g.attributes;p.boundingSphere=g.boundingSphere}
  if(p.from!==g.index||p.at!==g.index.version||p.count!==count){
    const a=triangles(g,q,count),old=p.index
    p.from=g.index;p.at=g.index.version;p.count=count
    if(old&&old.array.length>=a.length){old.array.set(a);old.needsUpdate=true}else p.setIndex(new T.BufferAttribute(a,1))
    p.setDrawRange(0,a.length)
  }
  return p
}
class Velo extends T.Mesh{
  constructor(owner,car,q){
    super(undefined,car.vele[q]());this.name=names[q];this.owner=owner;this.car=car;this.q=q;this.matrixAutoUpdate=false
    if(owner.onBeforeRender!==none){
      this.onBeforeRender=(r,s,c,g,m,k)=>{owner.onBeforeRender(r,s,c,g,m,k);this.matrixWorld.copy(owner.matrixWorld);m.uniformsNeedUpdate=true}
      this.onAfterRender=(r,s,c,g,m,k)=>{owner.onAfterRender(r,s,c,g,m,k);m.uniformsNeedUpdate=true}
    }
    this.segui()
  }
  // What the owner wears and is made of now.
  segui(){
    const {owner:o,car,q}=this,m=o.material,own=car.vele[q]();let w=null
    if(q!==VESTE||car.params.vestito.value>0){
      if(m===car.material)w=own
      else if(m.userData.velo){const x=m.userData.velo(q);w=x.userData.fit()?x:own} // (crumpled, damage.js)
    }
    this.visible=!!w
    if(!w)return
    this.material=w;this.layers.mask=o.layers.mask;this.renderOrder=o.renderOrder;this.frustumCulled=o.frustumCulled
    // (corti: what reaches far out of a loose panel is only for the paint that cuts it off at the gap, scocca.js)
    this.geometry=piece(o.geometry,q,w===own&&o.userData.corti>=0?3*o.userData.corti:undefined)
  }
  updateMatrixWorld(force){if(Object.hasOwn(this,'owner'))this.segui();super.updateMatrixWorld(force)} // (guardia.js and generale.js draw copies of it, those stay as they were made)
}
// The materials of a car's veils, made when they are wanted, with the numbers and the text of its paint.
export function vele(car){
  if(!rich||car.material.defines?.LITE==null||!car.params.vestito)return false
  const made=[],{material}=car
  car.vele=defines.map((d,q)=>()=>made[q]??=new T.ShaderMaterial({name:names[q],vertexShader:material.vertexShader,fragmentShader:material.fragmentShader,uniforms:material.uniforms,side:material.side,defines:{...material.defines,...d}}))
  material.addEventListener('dispose',()=>{for(const m of made)m?.dispose()})
  return true
}
// Hangs on a mesh with triangles of the body what it lacks. As often as one likes.
export function vela(owner,car){
  if(!car.vele)return
  const has=q=>owner.children.some(c=>c instanceof Velo&&c.q===q)
  if(!has(VETRO))owner.add(new Velo(owner,car,VETRO))
  if(car.params.vestito.value>0&&!has(VESTE))owner.add(new Velo(owner,car,VESTE))
}
// A car puts a drawing on, or takes it off.
export function vestiti(car,on){
  car.params.vestito.value=on?1:0
  if(on)car.traverse(o=>{if(o.children.some(c=>c instanceof Velo))vela(o,car)})
}
