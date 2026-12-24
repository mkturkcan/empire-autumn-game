import * as T from 'three'
import {CHUNK,real} from './route.js'
import {lite,lavish} from './leggero.js'
import {solo} from './cambio.js'
import {STRIDE,CESPO} from './scatter.js'
import {suolo,materia} from './suolo.js'
import {fleetKey} from './fleet.js'

// Specchietto (a small mirror): what the light game draws into the mirror of the wet road and into the cube round the car. Both used to draw the whole
// roadside once more, 46 things with 390,000 triangles for the road and 28 with 300,000 for one face of the cube, though most of what a wet road shows
// stands in the last picture (riflessi.js) and the paint has a face of the cube a hand wide on the screen. Now
//   the road  has behind that picture the sky with its clouds, the slopes as a coarse net, the rock close by, the shells of the houses, the first trees of
//             each row and the cars
//   the cube  the same with the asphalt, the guard rails and the cars close by, without rock; each of its sides only what it can see
//   the mirrors before the driver  all of that for what lies behind him
// (Tried and dropped: the cube as the ground of the road's mirror. Its clouds and crowns lay in the wrong place, a white glare along the shoulder.)
// They hang in a list of their own. Walking through the whole scene for a dozen things took the processor longer than to draw them.
// The programs and the vertex layouts are those of the main picture: on a Mac each new pair would be one more of the 128 it can keep.
const ROAD={reach:42,share:.42,far:128,thin:.14},PAINT={reach:46,share:.25,far:128,thin:.05},DIETRO={reach:110,share:.7,far:340,thin:.2,all:true},LAGO={reach:120,share:1,far:300,thin:.85,all:true}
// Boxes round what is drawn of a thing, in metres of the world, each made once: x y z from, x y z to. three.js knows only spheres, and those round eighty metres
// of road reach into every side of the cube and behind every camera: the same row of trees was drawn five times for the paint, twice is enough.
const misure=new WeakMap(),taglio=new T.Frustum(),cassa=new T.Box3(),vp=new T.Matrix4()
const largo=(b,x,y,z,r,h)=>{b[0]=Math.min(b[0],x-r);b[1]=Math.min(b[1],y-1);b[2]=Math.min(b[2],z-r);b[3]=Math.max(b[3],x+r);b[4]=Math.max(b[4],y+h);b[5]=Math.max(b[5],z+r)}
// The first n trees of a row (filare.js).
function filari(b,n,share){
  let all=misure.get(b);if(!all)misure.set(b,all={})
  if(all[share])return all[share]
  const o=all[share]=[1e9,1e9,1e9,-1e9,-1e9,-1e9],a=b.mesh.instanceMatrix.array,g=b.mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  const {min,max}=g.boundingBox,w=Math.max(-min.x,max.x,-min.z,max.z)
  for(let i=0;i<n;i++){const j=16*i;largo(o,a[j+12],a[j+13],a[j+14],w*Math.max(Math.hypot(a[j],a[j+1],a[j+2]),Math.hypot(a[j+8],a[j+9],a[j+10]))+1,max.y*Math.hypot(a[j+4],a[j+5],a[j+6])+1)}
  return o
}
// Any other thing: the corners that its list names (of a long one every seventh, with room for what lies between).
function scatola(geo,dx=0,dz=0){
  let o=misure.get(geo);if(o)return o
  misure.set(geo,o=[1e9,1e9,1e9,-1e9,-1e9,-1e9])
  const p=geo.attributes.position,idx=geo.index,{start,count}=geo.drawRange,all=idx?.count??p.count,end=Math.min(all,start+count),step=end-start>4000?7:1
  for(let i=start;i<end;i+=step){const v=idx?idx.getX(i):i;largo(o,p.getX(v)+dx,p.getY(v),p.getZ(v)+dz,step>1?3:.5,step>1?3:.5)}
  return o
}
// The houses of the full game, each cell a thing of its own: by their spheres.
const palle=new WeakMap()
function palla(m){
  let b=palle.get(m);if(b)return b
  const s=m.frustumCulled&&m.geometry.boundingSphere;if(!s)return LATI
  const {x,y,z}=s.center.clone().applyMatrix4(m.matrixWorld),r=s.radius;palle.set(m,b=[x-r,y-r,z-r,x+r,y+r,z+r])
  return b
}
// Can side k of the cube at this place see a piece of the box? (Exact: a side is a pyramid of 45 degrees.)
const near=(b,i,c)=>b[i]>c?b[i]-c:b[i+3]<c?c-b[i+3]:0
const LATI=[] // (what stands on the ground and has no box of its own: not above the car, not below)
function vede(b,k,at){
  if(b===LATI)return k>>1!==1
  const i=k>>1,c=[at.x,at.y,at.z],m=k&1?c[i]-b[i]:b[i+3]-c[i],u=(i+1)%3,v=(i+2)%3
  return m>0&&m>=near(b,u,c[u])&&m>=near(b,v,c[v])
}
const davanti=b=>taglio.intersectsBox(cassa.set(cassa.min.set(b[0],b[1],b[2]),cassa.max.set(b[3],b[4],b[5])))
const sguardo=cam=>taglio.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
// The net of a stretch of hillside (rilievo.js, bankPacket): 81 rows a metre apart with 61 corners each, then 41 rows of 14, once for each side.
const ROWS=CHUNK+1,COLS=61,OUT=14,CR=CHUNK/2+1,SIDE=ROWS*COLS+CR*OUT
// fine: for the driver's mirrors, which look along the cutting. With few corners across it the slope lay over the foot of the rock. 2: right behind the car, two
// metres from row to row. With five the bank cut its bumps off, and the trunks next to the road ended in the air above it.
const reti=[]
function net(fine){
  if(reti[+fine])return reti[+fine]
  const idx=[],S=fine>1?2:5,O=fine>1?1:5,J=fine>1?[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,27,29,30,32,33,35,37,39,41,43,45,48,50,55,60]:fine?[0,1,2,3,4,5,6,8,10,12,14,16,18,20,22,24,27,30,33,37,41,45,50,55,60]:[0,3,6,10,15,20,26,33,41,50,60],K=[1,4,7,10,13]
  for(let s=0;s<2;s++){
    const o=s*SIDE,quad=(a,b,c,e)=>s?idx.push(a,b,c,b,e,c):idx.push(a,c,b,b,c,e)
    for(let r=0;r<CHUNK;r+=S){
      const q=r+S,a=o+r*COLS,b=o+q*COLS
      for(let j=1;j<J.length;j++)quad(a+J[j-1],a+J[j],b+J[j-1],b+J[j])
    }
    // (the outer rows stand two metres apart: every fourth of them, sewn to the inner ones)
    const w=o+ROWS*COLS
    for(let r=0;r<CR-1;r+=O){
      const q=r+O,a=w+r*OUT,b=w+q*OUT
      quad(o+(2*r+1)*COLS-1,a+K[0],o+(2*q+1)*COLS-1,b+K[0])
      for(let j=1;j<K.length;j++)quad(a+K[j-1],a+K[j],b+K[j-1],b+K[j])
    }
  }
  return reti[+fine]=new T.BufferAttribute(new Uint16Array(idx),1)
}
// The three forms of a shrub in there (cespo.js): metres high at size one, and how much wider than a young maple of that height. (Each has its own width besides.)
const ALTI=[1.75,2.1,.65],FOLTI=[.91,.66,1.86],ARBUSTI=720 // (720: room for so many cards of brush, 80 bytes each; at NY-73 2100 there are the most)
export class Specchietto{
  constructor(){
    this.root=new T.Scene();this.root.name='Specchietto';this.root.matrixWorldAutoUpdate=false
    this.nets=[new WeakMap(),new WeakMap(),new WeakMap()];this.sods=new WeakMap();this.undo=[];this.ranges=[];this.loose=[]
    this.lots=[new Map(),new Map()];this.stood=[[],[]] // of the road, of the driver's mirrors
    this.mask=new Map();this.where=new Map();this.beside=new Map() // for the paint: the box of each thing; the cars close by
  }
  // The rows of far trees (filare.js) begin with those next to the road, and these hide the others.
  // one: the program that cuts and colours at once (vegetation.js), for the small sides of the cube: there the corners cost more than the points.
  // share of them stand up to reach, and fewer and fewer from there to far, one after the other, where thin of them are left. (Whole stretches of wood that
  // joined at 58 m were a jump in the wet road, their colour lay before the car from one picture to the next.) In the road and in the paint each tree dissolves
  // by its own distance from 105 to 126 m (vegetation.js), for the driver's mirrors at 340: far lies beyond that.
  // all: rows as well that the mirrors usually leave out, so that a slope behind stands in its wood and is no bare meadow.
  trees(filare,at,{reach,share,far,thin,all=false},list,one=null,paint=false){
    for(const b of filare.blocks.values()){
      const {mesh}=b,s=mesh.boundingSphere
      if(!mesh.total||!s||!mesh.visible&&!all||Math.hypot(s.center.x-at.x,s.center.z-at.z)-s.radius>far)continue
      const box=filari(b,Math.min(mesh.total,Math.ceil(mesh.total*share)),share),off=Math.hypot(near(box,0,at.x),near(box,2,at.z))
      if(off>far||!paint&&!davanti(box))continue
      const k=Math.max(0,1-Math.max(0,off-reach)/(far-reach)),n=Math.min(mesh.total,Math.ceil(mesh.total*(thin+(share-thin)*k*k)))
      for(const m of one?[mesh]:[mesh.pre,mesh])if(m&&(m.visible||all)){
        this.undo.push([m,m.count,m.visible,m.frustumCulled,m.material]);m.count=n;m.visible=true;list.push(m)
        if(all&&m===mesh&&mesh.pre)m.material=filare.depth.color // (rows that the mirrors usually leave out have the plain program, filare.js select)
        if(one)m.material=one
        if(paint)this.where.set(m,box)
      }
    }
  }
  // The cars that pass close by, as they look from a little farther off (2000 triangles), for the paint: one that is overtaken runs along the doors.
  passing(g,at,list){
    const row=g.convoglio;for(const m of this.beside.values()){m.count=0;m.box=null}
    if(!row?.root.visible||!row.r)return
    let left=5
    for(const t of row.list){
      const v=t.via;if(v.r>46||!left--)break
      const own=row.body(fleetKey(t))?.meshes[2];if(!own)continue
      let m=this.beside.get(own)
      if(!m){
        const geo=new T.BufferGeometry(),{velo,stato,...shape}=own.geometry.attributes,n=5
        geo.index=own.geometry.index;Object.assign(geo.attributes,shape)
        m=new T.InstancedMesh(geo,row.mats[row.r[1]<=row.r[0]?1:0],n);m.name='Passing, for the paint';m.count=0;m.layers.mask=own.layers.mask;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=m.frustumCulled=false
        m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*n),3)
        geo.setAttribute('velo',new T.InstancedBufferAttribute(new Float32Array(4*n),4));geo.setAttribute('stato',new T.InstancedBufferAttribute(new Float32Array(3*n),3))
        this.beside.set(own,m)
      }
      const i=m.count++,e=v.matrixWorld.elements,b=m.box??=[1e9,1e9,1e9,-1e9,-1e9,-1e9]
      m.instanceMatrix.array.set(e,16*i);m.instanceColor.array.set(row.tints.get(t.tint)??[.3,.3,.3],3*i)
      m.geometry.attributes.velo.array.set([-1,900,0,.12],4*i);m.geometry.attributes.stato.array.set([0,1,t.brakeLight??t.brake??0],3*i)
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=m.geometry.attributes.velo.needsUpdate=m.geometry.attributes.stato.needsUpdate=true
      largo(b,e[12],e[13],e[14],4,3.4)
    }
    for(const m of this.beside.values())if(m.count){list.push(m);this.where.set(m,m.box)}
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
    m.material=this.terra??mesh.material
    return m
  }
  // The turf on a slope (prato.js, the full game), on the same corners as the slope itself: without it the verge was a strip of bare litter in the mirrors.
  turf(g,hill,net,list){
    const own=g.erba?.sheetOf?.get(hill);if(!own?.visible)return
    let m=this.sods.get(net)
    if(!m){m=new T.Mesh(net.geometry,own.material);m.name='sward, coarse';m.layers.mask=own.layers.mask;m.renderOrder=own.renderOrder;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;this.sods.set(net,m)}
    m.material=own.material;list.push(m)
  }
  // The stretches round a place, within so many metres of it. (Slope and road by their boxes: a slope reaches 200 m to both sides, by its sphere nine of them
  // stood within 170 m, and three do.) view: only what that camera sees, see sguardo().
  land(g,at,reach,list,fine=false,view=true){
    this.terra=g.materials['hill mirror'] // (a strong Mac: the ground's program for mirrors alone, surface.js)
    for(const group of g.chunks.values())if(group.visible)for(const o of group.children){
      const far=reach[o.name];if(!far)continue
      const s=o.geometry?.boundingSphere,hill=o.name==='hill'&&o.geometry.attributes.position.count>=2*SIDE,b=hill?scatola(this.slope(o,false).geometry):o.name==='road'?scatola(o.geometry):null
      if(b?Math.hypot(near(b,0,at.x),near(b,2,at.z))>far||view&&!davanti(b):s&&Math.hypot(s.center.x+group.position.x-at.x,s.center.z+group.position.z-at.z)-s.radius>far)continue
      if(o.name==='hill'){
        if(hill){const off=Math.hypot(near(b,0,at.x),near(b,2,at.z)),m=this.slope(o,!fine||off>=110?0:off<25?2:1);list.push(m);if(reach.turf>off)this.turf(g,o,m,list)}
        continue
      }
      // (the rails without their bolts and seams, as they are drawn from afar)
      const r=o.geometry.drawRange,n=o.name==='hard'?group.userData.worksCount:0;if(n&&!r.start&&n<r.count){this.ranges.push([r,r.count]);r.count=n}
      list.push(o)
    }
  }
  // (the one draw that holds them all shows them at every distance while solo is set, quartiere.js)
  // (picked by name once: reading the names of all 800 things for every mirror and every face took a third of a millisecond a picture)
  shells(g,list){
    const all=g.realBuildings?.userData.meshes;if(!all)return
    if(this.all!==all||this.many!==all.length){this.all=all;this.many=all.length;this.gusci=all.filter(m=>/^far$|shells/.test(m.name))}
    for(const m of this.gusci)if(m.visible)list.push(m)
  }
  // What lies open behind, over a lake or down a valley: the water, the far land as coarse as a picture of 576 lines allows, the mountains beyond.
  open(g,at,list){
    this.off??=['Real skyline','Monti'].map(n=>g.scene.getObjectByName(n)).filter(Boolean)
    for(const o of this.off){
      list.push(o)
      o.traverse(m=>{if(m.isBatchedMesh){this.loose.push([m,m.loose]);m.loose=4.6}})
    }
    const w=g.acqua;if(!w?.root.visible)return
    if(w.plane?.visible)list.push(w.plane)
    for(const {m,s} of w.lakes)if(m.visible&&Math.hypot(s.center.x-at.x,s.center.z-at.z)-s.radius<700)list.push(m)
    for(const m of w.streams?.runs??[]){const s=m.geometry.boundingSphere;if(m.visible&&s&&Math.hypot(s.center.x-at.x,s.center.z-at.z)-s.radius<90)list.push(m)}
  }
  // The rock faces out of the survey (strapiombo.js, the full game): squares of 32 cells, here with every fourth of their corners, a sixteenth of the triangles.
  // Without them smooth brown slopes stood behind the car where one had just passed a wall of rock.
  crags(g,at,reach,list){
    const root=g.balze?.root;if(!root?.visible)return
    for(const m of root.children)if(m.name==='Balze • face'&&m.visible&&m.geometry.isInstancedBufferGeometry){
      const s=m.geometry.boundingSphere;if(Math.hypot(s.center.x-at.x,s.center.z-at.z)-s.radius>reach)continue
      let q=this.sods.get(m)
      if(!q){
        const own=m.geometry,G=new T.InstancedBufferGeometry(),N=Math.round(Math.sqrt(own.attributes.position.count)),K=4
        if(!this.quarto){const l=[];for(let j=0;j<N-1;j+=K)for(let i=0;i<N-1;i+=K){const a=j*N+i,b=a+K,c=a+K*N,d=c+K;if((i^j)&K)l.push(a,b,d,a,d,c);else l.push(a,b,c,b,d,c)}this.quarto=new T.Uint16BufferAttribute(l,1)}
        Object.assign(G.attributes,own.attributes);G.setIndex(this.quarto);G.instanceCount=own.instanceCount;G.boundingSphere=s
        q=new T.Mesh(G,m.material);q.name='Balze, coarse';q.layers.mask=m.layers.mask;q.renderOrder=m.renderOrder;q.matrixAutoUpdate=q.matrixWorldAutoUpdate=false;this.sods.set(m,q)
      }
      q.material=m.material;list.push(q)
    }
  }
  // The single crowns on the slopes behind, to 700 m: lontano.js lists only those before the car, here are the others, out of the same worked-out tiles. Without
  // them the far shore of a lake was a bare hill in the mirrors. A list is good for nine metres or three degrees. What no drive has worked out yet (after a
  // jump, or when one has just sat down behind the wheel) takes half a millisecond a picture, and the list is made anew when all of it is there.
  // (In the full game the card works each tree out by itself, and the list is one of tiles.)
  crowns(g,cam,list){
    const L=g.nature.lontano,bed=!!L?.beds;if(!L?.rings||!bed&&L.sown)return
    const {hypot}=Math,e=cam.matrixWorld.elements,x=e[12],z=e[14],l=hypot(e[8],e[10])||1,fx=-e[8]/l,fz=-e[10]/l
    let m=this.wood
    const room=n=>{for(const [k,q] of [['instanceMatrix',16],['instanceColor',3]]){const a=m[k];m[k]=new T.InstancedBufferAttribute(new Float32Array(q*n),q);m[k].setUsage(T.DynamicDrawUsage);if(a?.count>1)m[k].array.set(a.array)}}
    if(!m){
      const {geometry:o,material}=L.root,G=bed?o:new T.InstancedBufferGeometry()
      if(!bed){G.setAttribute('position',o.attributes.position);G.setAttribute('seat',o.attributes.seat);G.setIndex(o.index);G.setAttribute('plot',new T.InstancedBufferAttribute(new Float32Array(3*200),3).setUsage(T.DynamicDrawUsage));G.instanceCount=0}
      m=this.wood=bed?new T.InstancedMesh(G,material,1):new T.Mesh(G,material);m.name='Far crowns, for the mirrors';m.layers.mask=L.root.layers.mask;m.renderOrder=L.root.renderOrder
      m.frustumCulled=m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.seen=null;if(bed){m.count=0;room(3000)}
    }
    m.material=L.root.material
    const S=m.seen,far=700,went=S?hypot(x-S.x,z-S.z):1e9
    if(S?.late.length)for(const end=performance.now()+.5;S.late.length;){L.tile(S.late.shift());if(performance.now()>end)break}
    if(!S||went>9||fx*S.a+fz*S.b<.9985||S.wait&&!S.late.length){
      const [size,,near,,box]=L.rings[0],ox=Math.floor(x/size)*size+size*.5,oz=Math.floor(z/size)*size+size*.5,pad=size*.75,odo=bed?L.u.odometer.value:0,own=bed?.85*L.u.woodRear.value:0,plot=m.geometry.attributes.plot
      const half=Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect)+.07,c=Math.cos(half),s=Math.sin(half),late=[],end=performance.now()+(went>120?14:.5);let n=0
      for(const [i,j,r] of near){
        if(r>far+size)break
        const px=ox+i*size,pz=oz+j*size,dx=px-x,dz=pz-z,f=dx*fx+dz*fz
        if(px<box[0]||pz<box[1]||px>box[2]||pz>box[3]||Math.abs(dx*fz-dz*fx)*c-f*s>pad||f<-pad)continue
        if(!bed){if(3*n+2<plot.array.length){plot.array.set([px,pz,1],3*n);n++}continue}
        let q=L.sown.get(px*4+.25+pz*1e6)
        if(!q){const t=[px,pz,r,size,0,1];if(performance.now()>end){late.push(t);continue}q=L.tile(t)}
        if((n+q.n)*3>m.instanceColor.array.length)room(Math.ceil((n+q.n)*1.5))
        const M=m.instanceMatrix.array,C=m.instanceColor.array
        for(let k=0;k<q.n;k++){
          const o=16*k,ax=q.M[o+12]-x,az=q.M[o+14]-z,af=ax*fx+az*fz,st=q.M[o+15]
          if(af<20||af>far||Math.abs(ax*fz-az*fx)*c-af*s>16||st<5e5&&Math.abs(st-odo)<own)continue // (the last: there the planted tree itself stands in the rows)
          for(let b=0;b<16;b++)M[16*n+b]=q.M[o+b]
          C[3*n]=q.C[3*k];C[3*n+1]=q.C[3*k+1];C[3*n+2]=q.C[3*k+2];n++
        }
      }
      m.seen={x,z,a:fx,b:fz,late,wait:late.length>0,n};if(bed)m.count=n;else m.geometry.instanceCount=n
      for(const [a,k] of bed?[[m.instanceMatrix,16],[m.instanceColor,3]]:[[plot,3]]){a.clearUpdateRanges();a.addUpdateRange(0,n*k);a.needsUpdate=n>0}
    }
    if(m.seen.n)list.push(m)
  }
  // The brush at the edge of the wood (cespo.js), which the main picture sends only as far as 14 metres behind the eye: in here each shrub is one card of those crowns, a
  // young maple sunk halfway into the ground, with a second one, low and dark, before its foot (whole and alike in light they hung on the bare rock like four orange
  // discs, ny73 4450). Without them the first trunks stood on a bare bank in both mirrors. No program more, four triangles each.
  // (three forms, scatter.js: whips, young beeches and oaks, low mounds. The mounds are low and dark enough with one card)
  cespi(g,at,cam,list){
    const N=g.nature,W=this.wood,L=N.lontano;if(!N.brush||!L?.beds||!W?.seen?.n)return
    const {hypot}=Math,e=cam.matrixWorld.elements,l=hypot(e[8],e[10])||1,fx=-e[8]/l,fz=-e[10]/l
    let m=this.siepe
    if(!m){
      m=this.siepe=new T.InstancedMesh(W.geometry,W.material,ARBUSTI);m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*ARBUSTI),3);m.name='Brush, for the mirrors';m.layers.mask=W.layers.mask;m.renderOrder=W.renderOrder
      m.frustumCulled=m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.count=0;m.seen=null
    }
    m.material=W.material
    const S=m.seen
    if(!S||hypot(at.x-S.x,at.z-S.z)>2.5||fx*S.a+fz*S.b<.996){
      const F=W.instanceMatrix.array,K=W.instanceColor.array,M=m.instanceMatrix.array,C=m.instanceColor.array,d=g.u.odometer.value,own=[];let n=0
      for(let i=0,q=[0,0,0];i<W.count&&own.length<7;i++){const s=(F[16*i+7]>>3&15)>>1;if(s<3&&q[s]<[2,3,2][s]){q[s]++;own.push(i)}} // (beeches, maples and birches to take the numbers from)
      if(own.length)for(let k=Math.floor((d-75)/CHUNK);k<=Math.floor((d+75)/CHUNK);k++){
        if(!N.landscape.grove?.has(k))continue
        const I=N.landscape.get('grove',k)
        for(let j=0;j<I.length&&n<ARBUSTI-1;j+=STRIDE){
          const form=I[j+19]-CESPO;if(!(form>=0&&form<3))continue
          const dx=I[j+12]-at.x,dz=I[j+14]-at.z,f=dx*fx+dz*fz
          if(f<-4||f>68||Math.abs(dx*fz-dz*fx)>4+1.1*Math.max(0,f))continue
          // (none on steep rock: there one sees its whole outline against the bare face, like a sticker)
          const x=I[j+12],z=I[j+14];if(hypot(suolo(x+.8,z)-suolo(x-.8,z),suolo(x,z+.8)-suolo(x,z-.8))-(materia(x,z)==='rock'?.95:1.22)>0)continue
          const h=Math.abs(I[j+12]*7.13+I[j+14]*3.71),q=own[Math.floor(h*3.3)%own.length],o=16*n,p=16*q
          for(let b=0;b<16;b++)M[o+b]=F[p+b]
          const tall=(M[o+4]-.84)*M[o+5];M[o+6]=.5*tall;M[o]*=.84*FOLTI[form]*hypot(I[j],I[j+1],I[j+2])/I[j+5]
          M[o+2]=h%1;M[o+7]=(M[o+7]&~1027)+Math.floor(h*1.7)%4+1024*(Math.floor(h*2.3)&1);M[o+8]=0;M[o+9]=1+M[o+9]%1
          M[o+10]=ALTI[form]*I[j+5]/(.5*tall)*Math.min(1,(68-f)/16);M[o+11]=I[j+11];M[o+12]=I[j+12];M[o+13]=I[j+13];M[o+14]=I[j+14];M[o+15]=1e6
          C[3*n]=K[3*q]*(.5+.3*(h*5.3%1));C[3*n+1]=C[3*n+2]=0;n++ // (down there it is half as light as up in a crown)
          if(form===2)continue
          for(let b=0;b<16;b++)M[o+16+b]=M[o+b]
          const near=hypot(dx,dz)||1;M[o+16]*=1.1;M[o+21]*=.4;M[o+22]*=.4;M[o+23]=(M[o+7]&~3)+(M[o+7]+1&3);M[o+28]-=.14*dx/near;M[o+30]-=.14*dz/near
          C[3*n]=.3*C[3*n-3];C[3*n+1]=C[3*n+2]=0;n++
        }
      }
      m.count=n;m.seen={x:at.x,z:at.z,a:fx,b:fz}
      for(const [a,k] of [[m.instanceMatrix,16],[m.instanceColor,3]]){a.clearUpdateRanges();a.addUpdateRange(0,n*k);a.needsUpdate=n>0}
    }
    if(m.count)list.push(m)
  }
  // Whatever goes wrong in here must not cost the picture: from then on the mirrors get the whole roadside again.
  fail(g,e){console.error('Specchietto: '+(e?.stack??e));g.specchietto=g.giro=null}
  // Into the bound target. c: the mirrored camera.
  road(g,c){try{
    const list=this.root.children=[g.riflessi.mesh,g.sky],at=c.position;sguardo(c)
    if(g.reflector.visible)list.push(g.reflector)
    this.land(g,at,{hill:150,rock:40,hard:40},list);this.shells(g,list)
    this.trees(g.nature.filare,at,ROAD,list)
    this.cars(g,at,list);this.parked(g,at,30,45,list)
    solo.value=true
    g.r.render(this.root,c)
  }catch(e){this.fail(g,e)}finally{this.back()}}
  // What a face of the cube may show; draw(root) does it, then all is put back.
  paint(g,at,draw){try{
    const list=this.root.children=[g.sky],{where}=this;where.clear()
    this.land(g,at,{hill:120,road:120,hard:40},list,false,false)
    for(const m of list)if(m!==g.sky)where.set(m,scatola(m.geometry,m.matrixWorld.elements[12],m.matrixWorld.elements[14]))
    let n=list.length;const from=n;this.shells(g,list)
    for(let i=from;i<list.length;i++){const m=list[i],b=palla(m);if(b!==LATI&&Math.hypot(near(b,0,at.x),near(b,2,at.z))>500)continue;list[n++]=m;where.set(m,b)} // (a house is four points wide at that distance)
    list.length=n
    // (the strong machine draws all sides in every picture, 384 points each: there ten crowns behind each other, each lit for nothing, cost more than their corners twice)
    this.trees(g.nature.filare,at,PAINT,list,lavish?null:g.nature.carte?.one,true);this.passing(g,at,list)
    if(g.u.under.value>.01)list.push(g.tunnels.root)
    // (specchio.js asks before each side)
    this.root.lato=k=>{this.root.children=list.filter(o=>{const b=where.get(o);return !b||vede(b,k,at)})}
    // (or for all sides at once: what one of them sees, and which)
    const mask=this.mask;this.root.vede=o=>{for(;o;o=o.parent){const m=mask.get(o);if(m!==undefined)return m}return 63}
    this.root.tutti=faces=>{mask.clear();this.root.children=list.filter(o=>{const b=where.get(o);let m=0;for(const k of faces)if(!b||vede(b,k,at))m|=1<<k;mask.set(o,m);return m})}
    draw(this.root)
  }catch(e){this.fail(g,e)}finally{this.root.lato=this.root.tutti=null;this.back()}}
  // What the driver sees behind him (cockpit.js). Gives the list; back() when it has been drawn.
  rear(g,cam){try{
    const at=cam.position,list=this.root.children=[g.sky];sguardo(cam)
    this.land(g,at,{hill:430,road:300,hard:230,rock:220,sign:160,turf:170},list,true);this.shells(g,list)
    // (by a lake most of the wood stands on the other shore, and the rows begin at the road)
    const lago=g.acqua?.root.visible&&g.acqua.lakes.some(({m,s})=>m.visible&&Math.hypot(s.center.x-at.x,s.center.z-at.z)-s.radius<40)
    this.trees(g.nature.filare,at,lago?LAGO:DIETRO,list);this.cars(g,at,list);this.parked(g,at,30,140,list,1);this.open(g,at,list);this.crowns(g,cam,list);this.cespi(g,at,cam,list);this.crags(g,at,300,list)
    if(g.u.under.value>.01)list.push(g.tunnels.root)
    solo.value=true
    return this.root
  }catch(e){this.fail(g,e);this.back();return g.scene}}
  back(){
    solo.value=false;for(const [r,n] of this.ranges)r.count=n
    this.ranges.length=0
    for(const [m,l] of this.loose)m.loose=l
    this.loose.length=0
    for(const [m,n,v,f,own] of this.undo){m.count=n;m.visible=v;m.frustumCulled=f;if(own)m.material=own}
    this.undo.length=0
  }
}
export const specchietto=()=>lite&&real?new Specchietto():null
// The full game has the same lists for the paint and for the driver's mirrors (its wet road takes the whole roadside). With everything that stands there the
// mirrors cost 7 million triangles and five sides of the paint 1.6, at 1500 m of NY-73: so they were behind the picture, 4 and 8 of them.
export const giro=()=>!lite&&real?new Specchietto():null
