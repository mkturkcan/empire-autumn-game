import * as T from 'three'
import {CHUNK,real} from './route.js'
import {lite} from './leggero.js'
import {solo} from './cambio.js'

// Specchietto (a small mirror): what the light game draws into the mirror of the wet road and into the cube round the car. Both used to draw the whole
// roadside once more, 46 things with 390,000 triangles for the road and 28 with 300,000 for one face of the cube, though most of what a wet road shows
// stands in the last picture (riflessi.js) and the paint has a face of the cube a hand wide on the screen. Now
//   the road  has behind that picture the sky with its clouds, the slopes as a coarse net, the rock close by, the shells of the houses, the first trees of
//             each row and the cars
//   the cube  the same with the asphalt and the guard rails, without rock and cars
//   the mirrors before the driver  all of that for what lies behind him
// (Tried and dropped: the cube as the ground of the road's mirror. Its clouds and crowns lay in the wrong place, a white glare along the shoulder.)
// They hang in a list of their own. Walking through the whole scene for a dozen things took the processor longer than to draw them.
// The programs and the vertex layouts are those of the main picture: on a Mac each new pair would be one more of the 128 it can keep.
const ROAD={reach:58,share:.42},PAINT={reach:110,share:.4},DIETRO={reach:146,share:.75}
// The net of a stretch of hillside (rilievo.js, bankPacket): 81 rows a metre apart with 61 corners each, then 41 rows of 14, once for each side.
const ROWS=CHUNK+1,COLS=61,OUT=14,CR=CHUNK/2+1,SIDE=ROWS*COLS+CR*OUT
// fine: for the driver's mirrors, which look along the cutting. With few corners across it the slope lay over the foot of the rock.
const reti=[]
function net(fine){
  if(reti[+fine])return reti[+fine]
  const idx=[],J=fine?[0,1,2,3,4,5,6,8,10,12,14,16,18,20,22,24,27,30,33,37,41,45,50,55,60]:[0,3,6,10,15,20,26,33,41,50,60],K=[1,4,7,10,13]
  for(let s=0;s<2;s++){
    const o=s*SIDE,quad=(a,b,c,e)=>s?idx.push(a,b,c,b,e,c):idx.push(a,c,b,b,c,e)
    for(let r=0;r<CHUNK;r+=5){
      const q=r+5,a=o+r*COLS,b=o+q*COLS
      for(let j=1;j<J.length;j++)quad(a+J[j-1],a+J[j],b+J[j-1],b+J[j])
    }
    // (the outer rows stand two metres apart: every fourth of them, sewn to the inner ones)
    const w=o+ROWS*COLS
    for(let r=0;r<CR-1;r+=5){
      const q=r+5,a=w+r*OUT,b=w+q*OUT
      quad(o+(2*r+1)*COLS-1,a+K[0],o+(2*q+1)*COLS-1,b+K[0])
      for(let j=1;j<K.length;j++)quad(a+K[j-1],a+K[j],b+K[j-1],b+K[j])
    }
  }
  return reti[+fine]=new T.BufferAttribute(new Uint16Array(idx),1)
}
export class Specchietto{
  constructor(){
    this.root=new T.Scene();this.root.name='Specchietto';this.root.matrixWorldAutoUpdate=false
    this.nets=[new WeakMap(),new WeakMap()];this.undo=[];this.ranges=[];this.loose=[]
    this.lots=[new Map(),new Map()];this.stood=[[],[]] // of the road, of the driver's mirrors
  }
  // The rows of far trees (filare.js) begin with those next to the road, and these hide the others.
  trees(filare,at,{reach,share},list){
    for(const {mesh} of filare.blocks.values()){
      const s=mesh.boundingSphere
      if(!mesh.visible||!s||Math.hypot(s.center.x-at.x,s.center.z-at.z)-s.radius>reach)continue
      const n=Math.min(mesh.count,Math.ceil(mesh.total*share))
      for(const m of [mesh.pre,mesh])if(m?.visible){this.undo.push([m,m.count,m.visible,m.frustumCulled]);m.count=n;list.push(m)}
    }
  }
  // The cars under way as they look from afar, 6000 triangles instead of 80,000; those close by stand at the end of the same list (sosta.js).
  cars(g,at,list){
    const row=g.convoglio
    if(row?.root.visible)for(const {meshes} of row.bodies.values())for(const m of meshes.slice(0,3)){
      const n=m.count+(m.extra??0);if(!n)continue
      this.undo.push([m,m.count,m.visible,m.frustumCulled]);m.count=n;m.visible=true;m.frustumCulled=false;list.push(m)
    }
    for(const [t,car] of g.trafficPool)if((!row?.root.visible||t.remote)&&car.position.distanceTo(at)<60)list.push(car)
  }
  // The parked cars. Their own lists hold only what the picture itself shows, and none of those that stand there as a whole model (real-parked.js): so
  // the wet lots mirrored nothing where the last picture had a hole. Here those near by in the form of 6000 triangles, farther off in that of 2000.
  parked(g,at,near,far,list,k=0){
    const p=g.realParked,sosta=p?.sosta;if(!sosta?.root.visible||!sosta.r)return
    const now=[];for(const s of p.list){const d=Math.hypot(s.x-at.x,s.z-at.z);if(d<far)now.push([d,s,d<near])}
    if(now.length>10){now.sort((a,b)=>a[0]-b[0]);now.length=10}
    const lots=this.lots[k],was=this.stood[k];let same=now.length===was.length
    for(let i=0;same&&i<now.length;i++)same=was[i][1]===now[i][1]&&was[i][2]===now[i][2]
    const f=sosta.r[1]<=sosta.r[0]?1:0
    if(!same){
      this.stood[k]=now
      for(const m of lots.values())m.count=0
      for(const [,s,close] of now){
        const own=sosta.body(s.variant)?.meshes[close?f:2];if(!own)continue
        let m=lots.get(own)
        if(!m){
          const geo=new T.BufferGeometry(),{velo,stato,...shape}=own.geometry.attributes,n=10
          geo.index=own.geometry.index;Object.assign(geo.attributes,shape)
          m=new T.InstancedMesh(geo,sosta.mats[f],n);m.name='Parked, for the mirrors';m.count=0;m.layers.mask=own.layers.mask;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=m.frustumCulled=false
          m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*n),3)
          geo.setAttribute('velo',new T.InstancedBufferAttribute(new Float32Array(4*n),4));geo.setAttribute('stato',new T.InstancedBufferAttribute(new Float32Array(3*n),3))
          lots.set(own,m)
        }
        if(m.count>9)continue
        const i=m.count++;m.instanceMatrix.array.set(s.posa,16*i);m.instanceColor.array.set(s.vernice,3*i);m.geometry.attributes.velo.array.set([-1,900,s.leaves,s.dusty],4*i)
        m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=m.geometry.attributes.velo.needsUpdate=true
      }
    }
    for(const m of lots.values())if(m.count)list.push(m)
  }
  slope(mesh,fine){
    const nets=this.nets[+fine];let m=nets.get(mesh.geometry)
    if(!m){
      const g=new T.BufferGeometry();Object.assign(g.attributes,mesh.geometry.attributes);g.setIndex(net(fine));g.boundingSphere=mesh.geometry.boundingSphere
      m=new T.Mesh(g,mesh.material);m.name='hill, coarse';m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.renderOrder=mesh.renderOrder
      // (it goes with its stretch of road; the list of corners is for all)
      nets.set(mesh.geometry,m);mesh.geometry.addEventListener('dispose',()=>{g.setIndex(null);g.dispose()})
    }
    m.material=mesh.material
    return m
  }
  // The stretches round a place, within so many metres of it.
  land(g,at,reach,list,fine=false){
    for(const group of g.chunks.values())if(group.visible)for(const o of group.children){
      const far=reach[o.name];if(!far)continue
      const s=o.geometry?.boundingSphere;if(s&&Math.hypot(s.center.x+group.position.x-at.x,s.center.z+group.position.z-at.z)-s.radius>far)continue
      if(o.name==='hill'){if(o.geometry.attributes.position.count>=2*SIDE)list.push(this.slope(o,fine));continue}
      // (the rails without their bolts and seams, as they are drawn from afar)
      const r=o.geometry.drawRange,n=o.name==='hard'?group.userData.worksCount:0;if(n&&!r.start&&n<r.count){this.ranges.push([r,r.count]);r.count=n}
      list.push(o)
    }
  }
  // (the one draw that holds them all shows them at every distance while solo is set, quartiere.js)
  shells(g,list){for(const m of g.realBuildings?.userData.meshes??[])if(m.visible&&/^far$|shells/.test(m.name))list.push(m)}
  // What lies open behind, over a lake or down a valley: the water, the far land as coarse as a picture of 576 lines allows, the mountains beyond.
  open(g,at,list){
    this.off??=['Real skyline','Monti'].map(n=>g.scene.getObjectByName(n)).filter(Boolean)
    for(const o of this.off){
      list.push(o)
      o.traverse(m=>{if(m.isBatchedMesh){this.loose.push([m,m.loose]);m.loose=2.4}})
    }
    const w=g.acqua;if(!w?.root.visible)return
    if(w.plane?.visible)list.push(w.plane)
    for(const {m,s} of w.lakes)if(m.visible&&Math.hypot(s.center.x-at.x,s.center.z-at.z)-s.radius<700)list.push(m)
    for(const m of w.streams?.runs??[]){const s=m.geometry.boundingSphere;if(m.visible&&s&&Math.hypot(s.center.x-at.x,s.center.z-at.z)-s.radius<90)list.push(m)}
  }
  // Whatever goes wrong in here must not cost the picture: from then on the mirrors get the whole roadside again.
  fail(g,e){console.error('Specchietto: '+(e?.stack??e));g.specchietto=null}
  // Into the bound target. c: the mirrored camera.
  road(g,c){try{
    const list=this.root.children=[g.riflessi.mesh,g.sky],at=c.position
    if(g.reflector.visible)list.push(g.reflector)
    this.land(g,at,{hill:150,rock:40,hard:40},list);this.shells(g,list)
    this.trees(g.nature.filare,at,ROAD,list)
    this.cars(g,at,list);this.parked(g,at,30,45,list)
    solo.value=true
    g.r.render(this.root,c)
  }catch(e){this.fail(g,e)}finally{this.back()}}
  // What a face of the cube may show; draw(root) does it, then all is put back.
  paint(g,at,draw){try{
    const list=this.root.children=[g.sky]
    this.land(g,at,{hill:170,road:170,hard:20},list);this.shells(g,list)
    this.trees(g.nature.filare,at,PAINT,list)
    if(g.u.under.value>.01)list.push(g.tunnels.root)
    draw(this.root)
  }catch(e){this.fail(g,e)}finally{this.back()}}
  // What the driver sees behind him (cockpit.js). Gives the list; back() when it has been drawn.
  rear(g,cam){try{
    const at=cam.position,list=this.root.children=[g.sky]
    this.land(g,at,{hill:150,road:150,hard:110,rock:80,sign:80},list,true);this.shells(g,list)
    this.trees(g.nature.filare,at,DIETRO,list);this.cars(g,at,list);this.parked(g,at,30,140,list,1);this.open(g,at,list)
    if(g.u.under.value>.01)list.push(g.tunnels.root)
    solo.value=true
    return this.root
  }catch(e){this.fail(g,e);this.back();return g.scene}}
  back(){
    solo.value=false;for(const [r,n] of this.ranges)r.count=n
    this.ranges.length=0
    for(const [m,l] of this.loose)m.loose=l
    this.loose.length=0
    for(const [m,n,v,f] of this.undo){m.count=n;m.visible=v;m.frustumCulled=f}
    this.undo.length=0
  }
}
export const specchietto=()=>lite&&real?new Specchietto():null
