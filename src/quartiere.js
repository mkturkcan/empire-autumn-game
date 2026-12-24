// Quartiere • all the houses of a road in one draw, all its drives and lots in another (the light game).
// Everything built stands in cells of 120 m, and each cell was a draw of its own. The far shells hold 800 triangles and the drives 450, but a look
// down ten kilometres of valley showed 80 of the ones and 130 of the others: two thirds of the draws of a picture for 5 % of its triangles. A draw costs
// the browser the same however small it is. So the cells of a road share one set of arrays here, in the order of a curve that keeps neighbours together;
// what a view sees of them goes out in one call (WEBGL_multi_draw), neighbours joined.
// No program and no vertex layout of its own: Chrome on a Mac keeps 128 pairs of the two and compiles again beyond that. The corners wear the program of
// every other part of a house (real-casa.js); the spare byte of the normal says which level they are (cambio.js) and that they have left their cell.
import * as T from 'three'
import {lite,rich} from './leggero.js'
import {pieno} from './pieno.js'
import {frei} from './frei.js'
import {portata,FASCE,solo} from './cambio.js'

// The middle of the road's houses, whole metres: corners count from here, 5 km off at most, where a 32-bit number is a quarter of a millimetre true.
// The shader gets them relative to a point beside the camera, so that boards do not cut through their lettering (real-casa.js).
export const centro=new T.Vector3()
export const PARTE=8 // in nrm.w: counts from centro, not from its cell
const KEYS=['position','nrm','wuv','tint','info'],TRI=4,UINT=5125
const vp=new T.Matrix4(),frustum=new T.Frustum()

// Place of a cell on a curve that fills the plane (Hilbert).
export function curva(x,z){
  let i=Math.floor(x/60)+1024,j=Math.floor(z/60)+1024,d=0
  for(let s=1024;s;s>>=1){const a=i&s?1:0,b=j&s?1:0;d+=s*s*(3*a^b);if(!b){if(a){i=2047-i;j=2047-j}const t=i;i=j;j=t}}
  return d
}

// Several geometries of the class Mesh (real-buildings.js) in one, each moved by [dx,dz].
export function salda(list){
  let nv=0,ni=0;for(const [g] of list){nv+=g.attributes.position.count;ni+=g.index.count}
  const out=new T.BufferGeometry(),idx=nv>65535?new Uint32Array(ni):new Uint16Array(ni)
  for(const key of KEYS){
    const a=list[0][0].attributes[key],w=a.itemSize,b=new a.array.constructor(nv*w);let at=0
    for(const [g,dx=0,dz=0] of list){
      const v=g.attributes[key].array;b.set(v,at)
      if(key==='position'&&(dx||dz))for(let i=at;i<at+v.length;i+=3){b[i]+=dx;b[i+2]+=dz}
      at+=v.length
    }
    out.setAttribute(key,new T.BufferAttribute(b,w,a.normalized))
  }
  let at=0,v=0;for(const [g] of list){const a=g.index.array;for(let i=0;i<a.length;i++)idx[at++]=a[i]+v;v+=g.attributes.position.count}
  out.setIndex(new T.BufferAttribute(idx,1));return out
}
// What has gone into another one is over.
const via=list=>{for(const [g] of list)frei(...Object.values(g.attributes).map(a=>a.array),g.index.array)}
// Windows and shop panes back to their walls: in the light game all three have the same program. (On a strong Mac the panes stay apart, real-casa.js.)
export function intero(g){
  if(!lite||!g||!(g.finestre||g.vetrine))return g
  const own=rich?g.vetrine:null,parts=[[g],...g.finestre?[[g.finestre]]:[],...g.vetrine&&!own?[[g.vetrine]]:[]],out=salda(parts);via(parts);out.computeBoundingSphere();out.userData.sola=true;if(own)out.vetrine=own;return out
}

export class Quartiere extends T.Mesh{
  // pieces: [{g,x,z,k}] a geometry of class Mesh with its corners relative to x,z; k its level in FASCE counted from 1, 0 for none
  constructor(name,u,material,pieces,of=null){
    if(of){ // (a Mac, see below: the same cells again, but only those between two levels. For the main camera: mirrors and shadows know none of those)
      super(of.geometry,material);for(const k of ['ball','r','k','at','cell'])this[k]=of[k]
      const n=this.r.length;this.starts=new Int32Array(n);this.counts=new Int32Array(n);this.runs=0;this.part=2
      this.name=name;this.car=u.playerPos;this.frustumCulled=false;this.position.copy(centro);this.layers.set(7);return
    }
    pieces.sort((a,b)=>curva(a.x,a.z)-curva(b.x,b.z))
    const g=salda(pieces.map(p=>[p.g,p.x-centro.x,p.z-centro.z])),n=pieces.length
    if(g.index.array instanceof Uint16Array)g.setIndex(new T.BufferAttribute(Uint32Array.from(g.index.array),1)) // (a run may begin at any corner: Metal wants that at whole words)
    g.userData.sola=true;super(g,material);this.name=name;this.car=u.playerPos;this.frustumCulled=false;this.position.copy(centro)
    this.ball=new Float64Array(4*n);this.r=new Float64Array(n);this.k=new Uint8Array(n);this.at=new Int32Array(n+1);this.cell=new Float64Array(2*n)
    this.starts=new Int32Array(n);this.counts=new Int32Array(n);this.runs=0
    const nrm=g.attributes.nrm.array;let v=0
    pieces.forEach(({g:q,x,z,k=0},i)=>{
      q.boundingSphere||q.computeBoundingSphere();q.boundingBox||q.computeBoundingBox()
      const {center:c,radius}=q.boundingSphere,{min,max}=q.boundingBox
      // (a hand more: where pavings meet their corners were laid down afterwards, raccordo.js)
      this.ball.set([c.x+x,c.y,c.z+z,radius+.2],4*i);this.cell.set([x,z],2*i);this.k[i]=k
      this.r[i]=Math.hypot(Math.max(-min.x,max.x),Math.max(-min.z,max.z));this.at[i+1]=this.at[i]+q.index.count
      const m=v+q.attributes.position.count;for(;v<m;v++)nrm[4*v+3]=nrm[4*v+3]&112|PARTE|k
    })
    via(pieces.map(p=>[p.g]))
    g.boundingSphere=new T.Sphere().makeEmpty()
    for(let i=0;i<n;i++)g.boundingSphere.union(new T.Sphere(new T.Vector3(this.ball[4*i]-centro.x,this.ball[4*i+1]-centro.y,this.ball[4*i+2]-centro.z),this.ball[4*i+3]))
    // On a Mac what stands whole wears a program that cannot dissolve (pieno.js). The few cells between two levels go to a second mesh with the usual one.
    this.part=0;const w=pieno(material)
    if(w!==material){this.material=w;if(this.k.some(k=>k)){this.part=1;const o=this.between=new Quartiere(name+' • between',u,material,null,this);o.position.set(0,0,0);this.add(o)}}
  }
  // three.js asks here right before it draws, once per view.
  onBeforeRender(r,scene,camera,geometry,material){
    const e=this.matrixWorld.elements,c=camera.matrixWorld.elements,own=material===this.material
    // (the shader of the houses takes this place off again; a shadow map draws with a program that knows nothing of it)
    e[12]=own?Math.round(c[12]):centro.x;e[13]=own?Math.round(c[13]):centro.y;e[14]=own?Math.round(c[14]):centro.z
    const planes=frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),T.WebGLCoordinateSystem,camera.reversedDepth).planes
    const {ball,cell,at,starts,counts}=this,p=this.car.value,cube=solo.value||camera.parent?.type==='CubeCamera',far=portata.value
    // (part: 1 what stands whole, 2 what is between two levels, 0 everything: a shadow map, a mirror, all cards but those of a Mac)
    const split=own&&!cube&&camera.layers.isEnabled(7),part=split?this.part:0
    let n=0,joined=false
    for(let i=0,m=this.part===2&&!split?0:this.r.length;i<m;i++){
      const k=this.k[i]
      if(k){ // as Passaggio.update (cambio.js)
        const [from,to,side]=FASCE[k-1],d=Math.hypot(cell[2*i]-p.x,cell[2*i+1]-p.z)
        if(side>0?cube||d-this.r[i]>=to*far:!cube&&d+this.r[i]<=from*far){joined=false;continue}
        if(part&&(part===2)!==(d-this.r[i]<to*far&&d+this.r[i]>from*far)){joined=false;continue}
      }else if(part===2)continue
      const x=ball[4*i],y=ball[4*i+1],z=ball[4*i+2],R=-ball[4*i+3];let seen=true
      for(let j=0;j<6;j++){const q=planes[j],a=q.normal;if(a.x*x+a.y*y+a.z*z+q.constant<R){seen=false;break}}
      // A few triangles out of sight are cheaper than one more run: what lies beside the view between two seen cells goes along.
      if(!seen){if(joined&&at[i+1]*4-starts[n-1]-counts[n-1]*4>3600)joined=false;continue}
      if(joined)counts[n-1]=at[i+1]-starts[n-1]/4
      else{starts[n]=at[i]*4;counts[n++]=at[i+1]-at[i];joined=true}
    }
    this.runs=n
    geometry.setDrawRange(n?starts[0]/4:0,n?counts[0]:0)
  }
  // The first run is three.js' own draw; program, arrays and blending are still in place for the others.
  onAfterRender(r,scene,camera,geometry){
    const n=this.runs,{starts,counts}=this
    if(n>1){
      const ext=r.extensions.get('WEBGL_multi_draw'),gl=r.getContext();let sum=0
      for(let i=1;i<n;i++)sum+=counts[i]
      if(ext)ext.multiDrawElementsWEBGL(TRI,counts,1,UINT,starts,1,n-1)
      else for(let i=1;i<n;i++)gl.drawElements(TRI,counts[i],UINT,starts[i])
      r.info.update(sum,TRI,1)
    }
    // Others draw the same arrays as they are (the ground map of the grass, prato.js).
    geometry.setDrawRange(0,Infinity);this.matrixWorld.setPosition(centro)
  }
}
