// Rullo • the sun's shadow maps roll along with the car.
//
// A shadow map used to be a sheet: every 20 m a new one was laid over the old one, five parts in six of it drawn again, and what
// it did not reach had no shadow at all. But nothing that casts here ever moves: not the ground, not the houses, and the crowns
// stand in the mean lean of the wind. So the maps are rolls. Each is a grid of tiles that lie still in the plane across the
// sun's rays; when the car goes on, the tiles that fall out behind are drawn anew for the ground that comes into reach ahead
// (the texture repeats, so a tile keeps its place in it for ever). Every spot of the world is drawn once, stays as it is,
// and nothing can change in the picture when a map is renewed. No old and new map to mix, no edge that moves with the drawing.
//
// Three of them, one inside the other, each four times as wide as the last:
//   contact   112 m wide   what stands close over the ground: posts, rails, walls, cars, stones, houses, the feet of the trees
//   main      448 m        everything
//   wide     1792 m        ground, woods and houses, over whole valley sides
// The point in question asks the main one, near the car the contact map besides, far off the wide one (light.js, mappe()).
// A crown throws its shadow from ten metres up and more: there the sun's disc makes every edge a hand to an arm wide, as wide as a
// texel of the main map. So the contact map needs no crowns, and softness grows with distance without looking for the caster.
//
// Depth is the height over the sea, not the way to the sun: along a ray both order things alike, and flat ground has one depth
// everywhere, so it cannot shade itself.
//
// Cost: one lot of tiles a frame. Everything that casts lies here in the order of small cells of the plane across the sun, so a lot takes some thousand
// triangles out of a million, in a few runs that go out in one call. What is new is sorted in slices of a third of a millisecond (jobs).
// Kinds of drawing (a Mac keeps 128 of them in all): solid things by their corners alone, and tree cards. Two.
import * as T from 'three'
import {CHUNK,roadPoint} from './route.js'
import {apparecchio} from './leggero.js'
import {shadowTarget,bareShadow} from './sun-cache.js'
import {castDirection} from './light.js'
import {larghezza} from './cantina.js'
import {posa,POSED} from './sassi-posa.js'
import {G} from './sassi-forme.js'
import {nearBuilding,CESPO} from './scatter.js'

const {min,max,abs,floor,ceil,hypot,round}=Math
export const NX=16,NY=10,TOP=2200,DEEP=2400 // tiles of a map; metres over the sea at depth 0, and down to depth 1
const mod=(a,n)=>((a%n)+n)%n
// Widths in metres; where the middle of what counts lies ahead of the car; its half axes as shares of the half map; most tiles in one drawing.
export const LEVELS=[{name:'contact',wide:112,ahead:26,home:[.8,.7],most:10},{name:'main',wide:448,ahead:95,home:[.82,.72],most:6},{name:'wide',wide:1792,ahead:430,home:[.84,.74],most:4}]
// The full game keeps its fine map of what stands close (sun-cache.js) and gets one of these for all that lies beyond.
const BEYOND={name:'beyond',i:1,wide:896,ahead:215,home:[.84,.74],most:4}
const CONTACT=1,MAIN=2,WIDE=4,EVERY=7
const FOOT=5 // metres of a tree that the contact map holds: one more than the main map leaves to it (light.js, mappe())
const OVER=4.5 // and of one that stands lower than the road: so much over the road, for there its crown is what shades it close by
const PACK=64 // trees drawn together
const POSA=.6 // metres: so much lower the slope casts where its cells are coarse, terra()
const STONE=.4,BLOCK=.9 // metres: smaller stones have no shadow of their own; from here on the main map knows them too

// Parked cars, melted into one mesh for each stretch of road. fine: with cells of 10 cm instead of 20, or the sun looks in under a bumper.
const at=new T.Vector3(),pose=new T.Matrix4()
function melt(spots,P,fine){
  const pos=[],idx=[]
  for(const s of spots){
    const m=P.bodies.get(s.variant)?.meshes,g=(fine?m?.[1]??m?.[2]:m?.[2]??m?.[1])?.geometry;if(!g?.index)continue
    const p=g.attributes.position,from=pos.length/3;pose.fromArray(s.posa)
    for(let i=0;i<p.count;i++){at.fromBufferAttribute(p,i).applyMatrix4(pose);pos.push(at.x,at.y,at.z)}
    for(let i=0;i<g.index.count;i++)idx.push(from+g.index.array[i])
  }
  if(!idx.length)return null
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(new T.BufferAttribute(new (pos.length>196605?Uint32Array:Uint16Array)(idx),1))
  const o=new T.Mesh(g);o.name='parked';o.updateMatrixWorld(true);return o
}
// A shrub (cespo.js) as a solid thing: every second one of its boughs (chioma-base.js card(): six corners, three where the twig begins and three at its end) with a
// ragged rim, eleven points and ten triangles each. No picture of leaves is read for it.
const RIM=[[.5,.5],[.5,0],[.86,.16],[.66,.36],[1,.6],[.72,.74],[.5,1],[.2,.8],[0,.55],[.36,.4],[.1,.2]]
function fronde(g){
  const p=g.attributes.position,kind=g.attributes.info,out=[];let v=0;if(!kind)return out
  while(v<p.count&&kind.getX(v)<1.5)v++
  for(let i=0;v+6<=p.count;v+=6,i++)if(!(i&1))for(const [x,y] of RIM){
    const h=x<.5?0:1,f=2*x-h
    for(let e=0;e<3;e++){const q=(r,c)=>p.getComponent(v+3*r+c,e),lo=q(0,h)+(q(0,h+1)-q(0,h))*f,hi=q(1,h)+(q(1,h+1)-q(1,h))*f;out.push(lo+(hi-lo)*y)}
  }
  return out
}
// Work space for sorting.
const CELL=7 // metres: a cell of the plane across the sun, as wide as a tile of the contact map
let face=new Uint32Array(0),cell=new Int32Array(0)
const room=n=>{if(face.length<n){face=new Uint32Array(n);cell=new Int32Array(2*n)}}
// n things in face[], their cells in cell[]: in the order of the cells, row after row. Returns [order, where each full cell begins, how many are full].
function reihe(n){
  let i0=1e9,i1=-1e9,j0=1e9,j1=-1e9
  for(let k=0;k<n;k++){const i=cell[2*k],j=cell[2*k+1];if(i<i0)i0=i;if(i>i1)i1=i;if(j<j0)j0=j;if(j>j1)j1=j}
  const W=i1-i0+1,H=n?j1-j0+1:0,first=new Uint32Array(W*H+1),order=new Uint32Array(n)
  for(let k=0;k<n;k++)first[(cell[2*k+1]-j0)*W+cell[2*k]-i0+1]++
  let full=0;for(let c=0;c<W*H;c++){if(first[c+1])full++;first[c+1]+=first[c]}
  const from=new Uint32Array(full+1);for(let c=0,f=0;c<W*H;c++)if(first[c+1]>first[c])from[f++]=first[c]
  from[full]=n
  for(let k=0;k<n;k++)order[first[(cell[2*k+1]-j0)*W+cell[2*k]-i0]++]=face[k]
  return [order,from,full]
}
const grow=(b,o,x,y)=>{const u=x+y,v=x-y;if(x<b[o])b[o]=x;if(x>b[o+1])b[o+1]=x;if(y<b[o+2])b[o+2]=y;if(y>b[o+3])b[o+3]=y;if(u<b[o+4])b[o+4]=u;if(u>b[o+5])b[o+5]=u;if(v<b[o+6])b[o+6]=v;if(v>b[o+7])b[o+7]=v}
const empty=n=>{const b=new Float32Array(8*n);for(let i=0;i<8*n;i+=2){b[i]=1e9;b[i+1]=-1e9}return b}

// The ball round the corners of a list. (three.js asks for each number by way of the attribute: up to ten milliseconds for the shrubs of one stretch, within one picture.)
export const kugel=p=>{
  let x0=Infinity,x1=-Infinity,y0=x0,y1=x1,z0=x0,z1=x1,r=0
  for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z}
  const x=(x0+x1)/2,y=(y0+y1)/2,z=(z0+z1)/2
  for(let i=0;i<p.length;i+=3){const a=p[i]-x,b=p[i+1]-y,c=p[i+2]-z,d=a*a+b*b+c*c;if(d>r)r=d}
  return new T.Sphere(new T.Vector3(x,y,z),Math.sqrt(r))
}
export class Rullo{
  // sizes: width of each map in texels, a multiple of 16, or a single number for the full game; limit: triangles in one drawing
  constructor(r,u,sizes,limit=6e4){
    this.u=u;this.limit=limit;this.sun=new T.Vector3()
    this.ax=new T.Vector3();this.ay=new T.Vector3()
    this.lone=!sizes.length
    this.levels=(this.lone?[{...BEYOND,n:sizes}]:LEVELS.map((l,i)=>({...l,i,n:sizes[i]}))).map(l=>{
      const map=shadowTarget(),{n,i}=l
      map.depthTexture.wrapS=map.depthTexture.wrapT=T.RepeatWrapping
      map.setSize(n,n*NY/NX)
      return {...l,bit:1<<i,map,tile:l.wide/NX,tall:l.wide/NX,px:n/NX,i0:0,j0:0,b0:0,b1:0,void:true,mark:new Uint8Array(NX*NY),cx:0,cy:0}
    })
    // Storage first, cleared to "lit": a program that reads a map without any is refused, and the picture is lost.
    const back=r.getRenderTarget()
    for(const l of this.levels){r.setRenderTarget(bareShadow(r,l.map));r.clear()}
    r.setRenderTarget(back)
    this.casters=[];this.jobs=[];this.hits=[]
    this.ground=new Map();this.woods=new Map();this.heaps=new Map();this.hedges=new Map();this.town={list:[]}
    this.st=new Int32Array(4096);this.by=new Int32Array(4096);this.ct=new Int32Array(4096) // the runs of a lot: first corner, the same in bytes, how many
    this.multi=r.extensions?.get('WEBGL_multi_draw')||null
    this.white=new T.InstancedBufferAttribute(new Float32Array(3*PACK).fill(1),3)
    this.scene=new T.Scene();this.scene.matrixWorldAutoUpdate=false;this.scene.name='Rullo'
    const c=this.camera=new T.OrthographicCamera();c.matrixAutoUpdate=c.matrixWorldAutoUpdate=false
    // One program for all that is solid; the ground is laid a little deeper where it is steep.
    const solid=new T.MeshDepthMaterial({side:T.DoubleSide}),land=new T.MeshDepthMaterial({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1.6,polygonOffsetUnits:60})
    // (uv.x is the way across from the road in metres; what has none, rock, stays where it is)
    land.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\n  transformed.y-=${POSA.toFixed(2)}*smoothstep(28.,56.,abs(uv.x));`)};land.customProgramCacheKey=()=>'Rullo land'
    solid.colorWrite=land.colorWrite=false;this.solid=solid;this.land=land
    this.drawn=0;this.epoch=0 // (counts what has changed under the car: the lawn takes its light anew, prato.js)
    this.bits=this.levels.reduce((s,l)=>s|l.bit,0)
    if(this.lone){u.shadeFar.value=this.levels[0].map.depthTexture;u.shadeFarPixel.value=1/this.levels[0].n;return}
    u.shadeHistory.value=0;u.shadeDepth.value=this.levels[1].map.depthTexture
    u.shadeLast.value=this.levels[0].map.depthTexture;u.shadeFar.value=this.levels[2].map.depthTexture
    u.shadePixel.value=1/this.levels[1].n;u.shadeFarPixel.value=1/this.levels[2].n
    // depth of a metre; metres of a texel: main, wide, contact
    u.shadeStep.value.set(1/DEEP,...[1,2,0].map(i=>this.levels[i].wide/this.levels[i].n))
  }
  // Another preset of the full game: another size.
  fit(r,n){
    const [l]=this.levels;if(l.n===n)return
    const back=r.getRenderTarget(),u=this.u;l.n=n;l.px=n/NX;l.void=true;l.map.setSize(n,n*NY/NX)
    r.setRenderTarget(bareShadow(r,l.map));r.clear();r.setRenderTarget(back)
    u.shadeFar.value=l.map.depthTexture;u.shadeFarPixel.value=1/n
  }
  // A new sun: another plane, nothing drawn holds any more.
  turn(dir){
    this.sun.copy(dir)
    const s=dir.clone().normalize(),x=this.ax.set(s.z,0,-s.x).normalize(),y=this.ay.crossVectors(s,x).normalize()
    this.s=s
    this.view=new T.Matrix4().set(x.x,x.y,x.z,0,y.x,y.y,y.z,0,s.x,s.y,s.z,0,0,0,0,1)
    const c=this.camera;c.matrixWorldInverse.copy(this.view);c.matrixWorld.copy(this.view).transpose()
    for(const l of this.levels)l.void=true
    // A step of a map that lies straight across the rays is stretched on the road, by seven at sunrise: the 3 cm of the contact map became saw teeth a hand long on
    // the shadow of every wall. So the lower the sun, the flatter its tiles. What they lose in reach lies far off along the light and high over the road.
    // (Under such a sun its window reaches higher over the road than below it: the rock beside the road stands there. home: rows come in slowly then, a narrow margin does.)
    if(!this.lone){const [l]=this.levels;l.tall=l.tile*min(1,max(.4,s.y/.4));l.lift=s.y<.3?4:2.5;l.home=[.8,s.y<.3?.8:.7]}
    // (the land and the woods lie in the order of the old plane: gather() asks for them again. The others are measured anew when they are needed.)
    for(const m of [this.ground,this.woods]){for(const e of m.values())this.drop(e);m.clear()}
    for(const q of this.casters)if(!q.gone){q.box=null;q.sa=q.c.dot(x);q.sb=q.c.dot(y)}
  }
  // A thing that leaves. (Its arrays belong to somebody else, mostly: then only the binding of this copy is given back.)
  drop(e){
    e.gone=this.swept=true
    for(const q of e.list){
      q.gone=true;const m=q.mesh,g=m.geometry
      if(q.inst){m.instanceColor=null;m.dispose();continue}
      if(q.own<2)g.attributes={};if(!q.own)g.index=null;g.dispose()
    }
  }

  // ---- what casts ----
  // Every frame, before anything is drawn. Things come and go by stretches of road; a stretch that is given back takes its arrays with it.
  gather(g){
    for(const [k,group] of g.chunks){
      const e=this.ground.get(k)
      if(e?.group===group){
        // (knocked over: the spot it left is drawn again, and the one where it lies now)
        for(const q of e.list)if(q.version!==q.src.version){q.version=q.src.version;this.soil(q);q.box=null;this.soil(q)}
        continue
      }
      if(e)this.drop(e)
      const n={group,list:[]};this.ground.set(k,n);this.jobs.push([n,this.stretch(group,n)])
    }
    if(this.ground.size>g.chunks.size)for(const [k,e] of this.ground)if(!g.chunks.has(k)){this.drop(e);this.ground.delete(k)}
    const blocks=g.nature.filare.blocks,own=g.nature.mat?.uniforms,crown=own?.treeline?.value;this.solo=own?.soloCarte
    // (The picture of the crowns may come after the first tiles, and the empty one that stands there until then lets no tree cast anything, vegetation.js
    // farTrees(). Those tiles counted as finished: a first drive without the shadows of the trees, seen on Dec 22. All of the maps anew in this very picture,
    // as after a jump: the trees appear in it as well. Lot by lot their shadows came in for one or two seconds, and stood still while something else was heavy.)
    if(crown!==this.crown){this.crown=crown;if(this.woods.size)for(const l of this.levels)l.void=true}
    for(const [k,b] of blocks){
      const e=this.woods.get(k);if(e?.raw===b.raw&&e.mesh===b.mesh)continue
      if(e)this.drop(e)
      const n={raw:b.raw,mesh:b.mesh,list:[]};this.woods.set(k,n);if(b.mesh.total)this.jobs.push([n,this.wood(b.mesh,g,n,k)])
    }
    if(this.woods.size>blocks.size)for(const [k,e] of this.woods)if(!blocks.has(k)){this.drop(e);this.woods.delete(k)}
    // Houses, places, parked cars: they stand from the start. (Not told by the number of things in the scene: whole cars come and go all the time,
    // real-parked.js and the traffic, and each time everything here was gathered, measured and drawn again: 130 to 200 ms.)
    const S=g.realParked?.sosta,homes=(g.realBuildings?1:0)+(g.luoghi?2:0)+(S?4+8*S.bodies.size:0)
    if(this.homes!==homes){this.homes=homes;this.drop(this.town);this.town={list:[]};this.jobs.push([this.town,this.settle(g,this.town)])}
    this.pick(g)
  }
  // What is new gets sorted, a slice a frame. all: to the end, a whole map is about to be drawn.
  work(all){
    const t=performance.now()
    // (asked in every eighth picture, and in the next one again as long as there was something: it goes through all casters and all levels)
    if(!all&&!this.jobs.length&&(this.more||(this.turns=(this.turns??0)+1)%8===0)){const q=this.soon();this.more=!!q;if(q)this.jobs.push([q,this.size(q)])}
    while(this.jobs.length){
      const [e,job]=this.jobs[0]
      if(e.gone||job.next().done)this.jobs.shift()
      if(!all&&performance.now()-t>.3)break
    }
    if(this.swept){this.swept=false;this.casters=this.casters.filter(q=>!q.gone)}
  }
  // The caster the window of a level reaches next, if nobody has measured it yet. Left to choose() all that a new lot meets were measured in the picture that
  // draws it, 5 to 12 ms (houses of ny86, 100,000 triangles and more in one piece).
  soon(){
    let best=null,least=4
    for(const q of this.casters)if(!q.box&&!q.gone)for(const l of this.levels)if(q.bits&l.bit&&!l.void){
      const w=(max(abs(q.sa-l.cx)-NX*l.tile/2,abs(q.sb-l.cy)-NY*l.tall/2)-q.rad)/l.tile
      if(w<least){least=w;best=q}
    }
    return best
  }
  join(q,e){if(e.gone)return;e.list.push(q);this.casters.push(q);this.soil(q)}
  thing(mesh,bits,sphere,o){
    mesh.frustumCulled=mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
    const p=mesh.geometry.attributes.position,q={mesh,bits,c:sphere.center.clone(),rad:sphere.radius,sa:0,sb:0,far:0,full:0,inst:false,own:0,gone:false,src:p,version:p.version,from:null,box:null,foot:null,all:null,at:0,runs:0,...o}
    q.sa=q.c.dot(this.ax);q.sb=q.c.dot(this.ay);return q
  }
  // Something of triangles. own: 1 the index is this caster's own, 2 all of it is. far: so much of it in the maps of the far view.
  solido(o,bits,far=0,geometry=o.geometry,own=0,material=this.solid){
    const g=new T.BufferGeometry();g.index=geometry.index;g.attributes.position=geometry.attributes.position
    if(apparecchio.leave<Infinity&&own<2)geometry.addEventListener('dispose',()=>g.dispose()) // (what a house gives back on a phone its shadow gives back as well, cambio.js)
    const mesh=new T.Mesh(g,material),type=g.index?larghezza(g.index)>2?5125:5123:0;mesh.name=o.name;o.updateWorldMatrix(true,false);mesh.matrixWorld.copy(o.matrixWorld)
    if(!geometry.boundingSphere)geometry.computeBoundingSphere()
    g.boundingSphere=geometry.boundingSphere // (or three.js works it out again in the picture that draws it first, to sort by it)
    const q=this.thing(mesh,bits,geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld),{far,own,full:g.index?g.index.count:g.attributes.position.count})
    // (three.js draws the first run; program and arrays are still in place for the others)
    const {livello}=o.userData // (a house that casts and was never in the picture: on a phone it gives its room on the card back all the same, cambio.js)
    mesh.onAfterRender=r=>{
      livello?.sale()
      const n=q.runs-1,a=q.at+1;if(n<1)return
      const gl=r.getContext(),{st,by,ct,multi}=this;let sum=0
      if(multi)type?multi.multiDrawElementsWEBGL(4,ct,a,type,by,a,n):multi.multiDrawArraysWEBGL(4,st,a,ct,a,n)
      for(let k=a;k<a+n;k++){sum+=ct[k];if(!multi)type?gl.drawElements(4,ct[k],type,by[k]):gl.drawArrays(4,st[k],ct[k])}
      r.info.update(sum,4,1)
    }
    return q
  }
  *stretch(group,e){
    const {worksCount,farCount}=group.userData
    for(const o of group.children){
      if(!o.isMesh||!(o.layers.mask&1))continue
      const n=o.geometry.index?.count,L=o.userData.lod
      // (rock has three meshes one behind the other in one index, crosta.js: the whole one, and every second row of it for the wide map. All of them at once
      // lay through each other, and their corners threw rows of small shadows on the rock.)
      if(o.name==='rock'&&n){
        if(!this.lone||!L){this.join(yield* this.terra(o,L?CONTACT|MAIN:EVERY,L?L[0]:0,L?L[1]:n),e);yield}
        if(L)this.join(yield* this.terra(o,this.lone?MAIN:WIDE,L[2],L[3]),e)
      }else this.join(o.name==='hill'&&n?yield* this.terra(o,EVERY,0,n):this.solido(o,CONTACT|MAIN,o.name==='hard'?worksCount:o.name==='sign'?farCount:0),e)
      yield
    }
  }
  // The land. Of the ground only what looks away from the sun: every ray that the land cuts off goes into it through such a face, and what the sun does see is
  // not in the map at all, so it can never shade itself. (Rock hangs over here and there, and is not a sheet: all of it.)
  // (Which way it looks the smooth normals of its corners say. Beyond the metre grid beside the road the slope lies in cells of ten metres: under a sun that just
  // grazes it one flat triangle looks away and the next one does not, and each shaded its neighbour: stairs of dark squares all over the snow below the summit of
  // Whiteface. Where the smooth slope turns away there is no light left to lose, light.js radente(). And out there it casts from a little lower, POSA.)
  *terra(o,bits,start,count){
    const g=o.geometry,p=g.attributes.position.array,ix=g.index.array,hill=o.name==='hill',N=hill&&g.attributes.normal?.array,{x:sx,y:sy,z:sz}=this.s,{x:ax,z:az}=this.ax,{x:bx,y:by,z:bz}=this.ay;let n=0
    room(count/3)
    for(let t=start;t<start+count;t+=3){
      const a=3*ix[t],b=3*ix[t+1],c=3*ix[t+2],x=p[a],y=p[a+1],z=p[a+2]
      if(N){
        if((N[a]+N[b]+N[c])*sx+(N[a+1]+N[b+1]+N[c+1])*sy+(N[a+2]+N[b+2]+N[c+2])*sz>=.06)continue
      }else if(hill){
        const ux=p[b]-x,uy=p[b+1]-y,uz=p[b+2]-z,vx=p[c]-x,vy=p[c+1]-y,vz=p[c+2]-z,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,f=nx*sx+ny*sy+nz*sz
        // (up is up, however the corners run round a hairpin; a little more than half way round, for the seams)
        if((ny<0?-f:f)>=.02*(abs(nx)+abs(ny)+abs(nz)))continue
      }
      const X=x+p[b]+p[c],Z=z+p[b+2]+p[c+2]
      face[n]=t;cell[2*n]=floor((ax*X+az*Z)/(3*CELL));cell[2*n+1]=floor((bx*X+by*(y+p[b+1]+p[c+1])+bz*Z)/(3*CELL));n++
      if(t%15000===14997)yield
    }
    const [order,from,full]=reihe(n),out=new Uint32Array(3*n),box=empty(full);yield
    for(let f=0;f<full;f++){
      for(let k=from[f];k<from[f+1];k++)for(let e=0,t=order[k];e<3;e++){const v=ix[t+e];out[3*k+e]=v;grow(box,8*f,ax*p[3*v]+az*p[3*v+2],bx*p[3*v]+by*p[3*v+1]+bz*p[3*v+2])}
      if(f%600===599)yield
    }
    for(let f=0;f<=full;f++)from[f]*=3
    const q=new T.BufferGeometry();q.attributes.position=g.attributes.position;q.setIndex(new T.BufferAttribute(out,1));q.boundingSphere=g.boundingSphere
    const s=this.solido(o,bits,0,q,1,this.land);if(hill&&g.attributes.uv)s.mesh.geometry.attributes.uv=g.attributes.uv
    s.from=from;s.box=s.foot=box;this.whole(s);return s
  }
  // A block of trees as cards (filare.js), in small packs that stand close together.
  *wood(m,g,e,k){
    const M=m.instanceMatrix.array,n=m.total,{x:ax,z:az}=this.ax,{x:bx,y:by,z:bz}=this.ay
    // the road's height beside a tree
    const way=Array.from({length:21},(_,i)=>roadPoint((k+.15*i-1)*CHUNK)),level=(x,z)=>{let y=0,l=1e18;for(const p of way){const w=(p.x-x)**2+(p.z-z)**2;if(w<l){l=w;y=p.y}}return y}
    room(n)
    for(let k=0;k<n;k++){const o=16*k,X=M[o+12],Z=M[o+14];face[k]=k;cell[2*k]=floor((ax*X+az*Z)/(2*CELL));cell[2*k+1]=floor((bx*X+by*M[o+13]+bz*Z)/(2*CELL))}
    const [order]=reihe(n);yield
    for(let i=0;i<n;i+=PACK){
      const many=min(PACK,n-i),A=new Float32Array(16*many),box=empty(1),foot=empty(1)
      for(let k=0;k<many;k++){
        const f=16*order[i+k],o=16*k;for(let j=0;j<16;j++)A[o+j]=M[f+j]
        const X=A[o+12],Y=A[o+13],Z=A[o+14],low=level(X,Z)+OVER-Y,a=ax*X+az*Z,h=bx*X+by*Y+bz*Z,w=.62*abs(A[o])+abs(A[o+4])+abs(A[o+6])+1.2,lo=h-(A[o+10]*1.1+1.5)*by,tall=A[o+5]*1.22+1.5
        grow(box,0,a-w,lo);grow(box,0,a+w,lo);grow(box,0,a-w,h+tall*by);grow(box,0,a+w,h+tall*by)
        const up=h+min(tall,(low<A[o+5]+4?max(FOOT,low):FOOT)+1.5)*by;grow(foot,0,a-w,lo);grow(foot,0,a+w,lo);grow(foot,0,a-w,up);grow(foot,0,a+w,up)
      }
      const c=new T.InstancedMesh(m.geometry,g.nature.depth,1);c.instanceMatrix=new T.InstancedBufferAttribute(A,16);c.instanceColor=this.white;c.count=many;c.name='wood'
      this.join(this.thing(c,EVERY,m.boundingSphere,{inst:true,full:many,each:m.geometry.index.count/3,box,foot,all:box}),e)
      if(i%(4*PACK)===0)yield
    }
  }
  // The meshes of a house, by levels of detail: the finest for the contact map, the last for the others.
  *settle(g,e){
    const list=[]
    const walk=(o,fine,bits)=>{
      if(o.isLOD){const L=o.levels;walk(L[fine||bits===MAIN&&L[0].object.getObjectByName('far')?0:L.length-1].object,fine,bits);return}
      if(o.isMesh&&!o.isInstancedMesh&&o.layers.mask&1&&!o.material.transparent&&o.geometry.attributes.position&&!(fine&&o.ball))list.push([o,bits]) // (ball: the far shells of a whole road, quartiere.js)
      for(const c of o.children)walk(c,fine,bits)
    }
    for(const root of g.scene.children)if(root.name==='Real buildings'||root.name==='Real places'){
      root.updateMatrixWorld(true)
      for(const bit of [CONTACT,MAIN,WIDE])if(this.bits&bit)walk(root,bit===CONTACT,bit)
    }
    yield
    for(const [o,bits] of list){this.join(this.solido(o,bits),e);yield}
    const P=g.realParked?.sosta,cells=new Map()
    if(P)for(const s of P.spots){const k=floor(s.x/90)+':'+floor(s.z/90);cells.has(k)?cells.get(k).push(s):cells.set(k,[s])}
    // (a phone: the coarse cars for both maps)
    for(const spots of cells.values())for(const fine of this.lone||apparecchio.scarto>1?[false]:[true,false]){const o=melt(spots,P,fine);if(o)this.join(this.solido(o,fine?CONTACT:this.lone||apparecchio.scarto===1?MAIN:CONTACT|MAIN,0,o.geometry,2),e);yield}
  }
  // Loose stones (sassi.js) of the stretches round the car. They are laid down for good when they come into reach: then they cast.
  pick(g){
    const S=g.nature.massi;if(!S?.quarry?.form||!S.from||(this.beat=(this.beat??0)+1)%6)return
    const c=floor(this.d/CHUNK),raws=g.landscape.grove,least=this.lone?BLOCK*.7:STONE
    for(let k=c-1;k<=c+2;k++){
      const raw=raws.has(k)?g.landscape.get('grove',k):null,e=this.heaps.get(k)
      if(!raw||e?.raw===raw)continue
      if(e){this.drop(e);this.heaps.delete(k)}
      const found=[];let wait=false
      for(let o=0;o<raw.length;o+=20){
        const id=raw[o+19];if(!(id>=5&&id<=10||id>=27&&id<=30||id===32))continue
        if(raw[o+3]<POSED){
          if(raw[o+3]>6){wait=true;break}
          if(hypot(raw[o],raw[o+1],raw[o+2])<least||nearBuilding(raw[o+12],raw[o+14]))continue
          posa(raw,o,id,S.quarry)
        }
        if(raw[o+7]>=least)found.push(o)
      }
      if(wait){S.pile(raw);continue}
      const n={raw,list:[]};this.heaps.set(k,n);if(found.length)this.jobs.push([n,this.stones(raw,found,S.quarry.form,k,n)])
      break // (one stretch at a time)
    }
    for(const [k,e] of this.heaps)if(k<c-3||k>c+4){this.drop(e);this.heaps.delete(k)}
  }
  // The shrubs of the wood's edge, in the same way. now: a whole map is about to be drawn, after a jump: all stretches at once, or they would come in one by one.
  thickets(g,now){
    const S=g.nature.brush&&g.nature.sets[14];if(!S||!now&&(this.pace=(this.pace??0)+1)%6)return
    const c=floor(this.d/CHUNK),raws=g.landscape.grove
    for(let k=c-1;k<=c+2;k++){
      const raw=raws.has(k)?g.landscape.get('grove',k):null,e=this.hedges.get(k)
      if(!raw||e?.raw===raw)continue
      if(e)this.drop(e)
      const n={raw,list:[]};this.hedges.set(k,n);this.jobs.push([n,this.hedge(raw,[14,24,25].map(i=>g.nature.sets[i]?.geometry??S.geometry),k,n)])
      if(!now)break
    }
    for(const [k,e] of this.hedges)if(k<c-3||k>c+4){this.drop(e);this.hedges.delete(k)}
  }
  *hedge(raw,geometry,k,e){
    const found=[];for(let o=0;o<raw.length;o+=20)if(raw[o+19]>=CESPO&&raw[o+19]<CESPO+3)found.push(o)
    if(!found.length)return
    const a=roadPoint(k*CHUNK),b=roadPoint((k+1)*CHUNK),dx=b.x-a.x,dz=b.z-a.z,far=o=>raw[o+12]*dx+raw[o+14]*dz;found.sort((a,b)=>far(a)-far(b))
    // (its three forms have three geometries: nature.js, sets 14, 24, 25)
    const A=this.fronds??=geometry.map(fronde),R=RIM.length;if(!A[0].length)return
    let all=0;for(const o of found)all+=A[raw[o+19]-CESPO].length
    const pos=new Float32Array(all),idx=new Uint32Array((R-1)*all/R);let v=0,t=0,i=0
    for(const o of found){
      const from=v,F=A[raw[o+19]-CESPO]
      for(let f=0;f<F.length;f+=3,v++)for(let e=0;e<3;e++)pos[3*v+e]=raw[o+12+e]+raw[o+e]*F[f]+raw[o+4+e]*F[f+1]+raw[o+8+e]*F[f+2]
      for(let c=from;c<v;c+=R)for(let q=1;q<R;q++){idx[t++]=c;idx[t++]=c+q;idx[t++]=c+q%(R-1)+1}
      if(++i%16===0)yield
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(new T.BufferAttribute(idx,1));g.boundingSphere=kugel(pos)
    const m=new T.Mesh(g);m.name='shrubs'
    this.join(this.solido(m,CONTACT|MAIN,0,g,2),e)
  }
  // Each stone with every eighth row of its shape, as it is seen from some metres off (sassi.js), all of a stretch in one mesh: the blocks first, then the
  // small ones, both along the road.
  *stones(raw,found,form,k,e){
    const a=roadPoint(k*CHUNK),b=roadPoint((k+1)*CHUNK),dx=b.x-a.x,dz=b.z-a.z,far=o=>raw[o+12]*dx+raw[o+14]*dz,big=o=>this.lone||raw[o+7]>=BLOCK?0:1
    found.sort((a,b)=>big(a)-big(b)||far(a)-far(b))
    const R=9,S=G/8,V=4*(G+1)*(G+1),pos=new Float32Array(3*R*R*found.length),idx=new Uint32Array(384*found.length);let v=0,t=0,blocks=0
    for(const o of found){
      const s=V*(raw[o+3]-POSED),from=v
      for(let j=0;j<R;j++)for(let i=0;i<R;i++,v++){
        const f=s+4*(j*S*(G+1)+i*S),x=form[f],y=form[f+1],z=form[f+2]
        for(let e=0;e<3;e++)pos[3*v+e]=raw[o+12+e]+raw[o+e]*x+raw[o+4+e]*y+raw[o+8+e]*z
      }
      // (the fold of the square: the same diagonals as the stone itself)
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){const a=from+j*R+i,b=a+1,c=a+R,d=c+1;for(const q of i<4===j<4?[a,c,b,b,c,d]:[a,d,b,a,c,d])idx[t++]=q}
      if(!big(o))blocks=t
      if(v%(40*R*R)===0)yield
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(new T.BufferAttribute(idx,1));g.boundingSphere=kugel(pos)
    const m=new T.Mesh(g);m.name='stones'
    this.join(this.solido(m,blocks?CONTACT|MAIN:CONTACT,blocks,g,2),e)
  }
  // How far each piece of a caster reaches in the plane across the sun, in four directions: pieces of the index as it comes, at least 200 triangles.
  measure(q){const job=this.size(q);while(!job.next().done);}
  // (in slices of a tenth of a millisecond, for work())
  *size(q){
    const sun=this.s,g=q.mesh.geometry,p=g.attributes.position,il=p.isInterleavedBufferAttribute,arr=il?p.data.array:p.array,st=il?p.data.stride:p.itemSize,of=il?p.offset:0
    const sc=p.normalized?1/(arr.BYTES_PER_ELEMENT===2?arr instanceof Int16Array?32767:65535:arr instanceof Int8Array?127:255):1
    const e=q.mesh.matrixWorld.elements,row=v=>[(v.x*e[0]+v.y*e[1]+v.z*e[2])*sc,(v.x*e[4]+v.y*e[5]+v.z*e[6])*sc,(v.x*e[8]+v.y*e[9]+v.z*e[10])*sc,v.x*e[12]+v.y*e[13]+v.z*e[14]]
    const [ax,ay,az,aw]=row(this.ax),[bx,by,bz,bw]=row(this.ay),idx=g.index?.array,total=q.full,step=3*max(200,ceil(total/3/256)),n=ceil(total/step),box=empty(n),from=new Uint32Array(n+1)
    const piece=f=>{
      const i=f*step,t=min(total,i+step);from[f]=i
      for(let k=i;k<t;k++){const v=(idx?idx[k]:k)*st+of,X=arr[v],Y=arr[v+1],Z=arr[v+2];grow(box,8*f,ax*X+ay*Y+az*Z+aw,bx*X+by*Y+bz*Z+bw)}
    }
    for(let f=0,much=0;f<n;f++){
      piece(f);much+=step
      if(much>=2e4){much=0;yield;if(q.box||this.s!==sun)return} // (choose() could not wait, or the sun has moved)
    }
    from[n]=total;q.from=from;q.box=q.foot=box;this.whole(q)
  }
  whole(q){const b=q.all=empty(1);for(let i=0;i<q.box.length;i+=2){const k=i%8;if(q.box[i]<b[k])b[k]=q.box[i];if(q.box[i+1]>b[k+1])b[k+1]=q.box[i+1]}}
  static meets(b,o,x0,x1,y0,y1){return b[o]<x1&&b[o+1]>x0&&b[o+2]<y1&&b[o+3]>y0&&b[o+4]<x1+y1&&b[o+5]>x0+y0&&b[o+6]<x1-y0&&b[o+7]>x0-y1}
  // Something new, or something that fell: the tiles it reaches are drawn again when there is time.
  soil(q){
    for(const l of this.levels)if(q.bits&l.bit&&!l.void){
      const t=l.tile,h=l.tall,x0=l.i0*t,x1=x0+NX*t,y0=l.j0*h,y1=y0+NY*h
      if(!q.box){if(q.sa+q.rad<x0||q.sa-q.rad>x1||q.sb+q.rad<y0||q.sb-q.rad>y1)continue;this.measure(q)}
      if(!Rullo.meets(q.all,0,x0,x1,y0,y1))continue
      const b=l.i?q.box:q.foot
      for(let o=0;o<b.length;o+=8){
        const a0=max(l.i0,floor(b[o]/t)),a1=min(l.i0+NX-1,floor(b[o+1]/t)),c0=max(l.j0,floor(b[o+2]/h)),c1=min(l.j0+NY-1,floor(b[o+3]/h))
        for(let j=c0;j<=c1;j++)for(let i=a0;i<=a1;i++){
          const s=mod(i-l.b0,NX)+NX*mod(j-l.b1,NY)
          if(!l.mark[s]&&Rullo.meets(b,o,i*t,i*t+t,j*h,j*h+h))l.mark[s]=1
        }
      }
    }
  }

  // ---- which tiles ----
  // Where the window of a level lies now. Tiles that come in hold another place yet: they are void until they are drawn.
  place(l,d){
    const p=roadPoint(d+l.ahead,0,l.lift??(l.i?6:2.5),at),t=l.tile
    l.cx=p.dot(this.ax);l.cy=p.dot(this.ay)
    const i0=round(l.cx/t-NX/2),j0=round(l.cy/l.tall-NY/2)
    if(!l.void&&i0===l.i0&&j0===l.j0)return
    if(l.void||abs(i0-l.i0)>=NX||abs(j0-l.j0)>=NY){l.void=true;l.i0=l.b0=i0;l.j0=l.b1=j0;l.mark.fill(2);return}
    for(let j=j0;j<j0+NY;j++)for(let i=i0;i<i0+NX;i++)if(i<l.i0||i>=l.i0+NX||j<l.j0||j>=l.j0+NY)l.mark[mod(i-l.b0,NX)+NX*mod(j-l.b1,NY)]=2
    l.i0=i0;l.j0=j0
  }
  // How far out of what counts a tile lies: below 1 it is in use.
  norm(l,i,j){
    const t=l.tile,h=l.tall,hx=l.home[0]*l.wide/2,hy=l.home[1]*NY*h/2,x=max(0,abs((i+.5)*t-l.cx)-t/2)/hx,y=max(0,abs((j+.5)*h-l.cy)-h/2)/hy
    return Math.sqrt(hypot(x*x,y*y))
  }
  // One frame. d: metres along the road; all: a cut or a photograph, draw whatever is missing at once; busy: another heavy job runs in this frame.
  // Returns how many drawings there were.
  update(g,d,all,busy){
    const dir=castDirection(this.u),r=g.r;this.d=d
    if(!this.s||dir.distanceToSquared(this.sun)>1e-8)this.turn(dir)
    this.gather(g)
    for(const l of this.levels)this.place(l,d)
    const now=all||this.levels.some(l=>l.void)
    this.thickets(g,now);this.work(now)
    let n=0
    const back=r.getRenderTarget(),auto=r.autoClear
    for(const l of this.levels)if(l.void){this.choose(l,l.i0,l.j0,NX,NY);this.draw(r,l,l.i0,l.j0,NX,NY);l.void=false;n++;this.epoch++}
    // Tiles in use that hold something else must be drawn now; the others one lot a frame, the nearest first.
    for(let k=0;k<(all?600:24);k++){
      let L=null,I=0,J=0,least=1e9,why=0
      for(const l of this.levels)for(let s=0;s<NX*NY;s++){
        const m=l.mark[s];if(!m)continue
        const i=l.i0+mod(s%NX+l.b0-l.i0,NX),j=l.j0+mod(floor(s/NX)+l.b1-l.j0,NY),w=m===1?1+.4*this.norm(l,i,j):this.norm(l,i,j) // (what only changes can wait)
        if(w<least){least=w;L=l;I=i;J=j;why=m}
      }
      if(!L||!all&&least>=1&&(n>0||busy))break
      if(why===1&&L.i<2&&least<1.4)this.epoch++
      this.lot(r,L,I,J);n++
    }
    if(n){r.setRenderTarget(back);r.autoClear=auto}
    this.publish()
    this.drawn=n
    return n
  }
  // The tile and its neighbours in the same row or column that need it too, as far as they lie in one piece of the texture and are not too much at once.
  lot(r,l,i,j){
    const need=(i,j)=>i>=l.i0&&i<l.i0+NX&&j>=l.j0&&j<l.j0+NY&&l.mark[mod(i-l.b0,NX)+NX*mod(j-l.b1,NY)]
    const run=(di,dj)=>{
      let a=0,b=0;const wrap=di?mod(i-l.b0,NX):mod(j-l.b1,NY),n=di?NX:NY
      while(a+b+1<l.most&&wrap+b+1<n&&need(i+(b+1)*di,j+(b+1)*dj))b++
      while(a+b+1<l.most&&wrap-a-1>=0&&need(i-(a+1)*di,j-(a+1)*dj))a++
      return [a,b]
    }
    const h=run(1,0),v=run(0,1),flat=h[0]+h[1]>=v[0]+v[1];let [a,b]=flat?h:v
    while(this.choose(l,flat?i-a:i,flat?j:j-a,flat?a+b+1:1,flat?1:a+b+1)>this.limit&&a+b>0){if(a>b)a>>=1;else b>>=1}
    this.draw(r,l,flat?i-a:i,flat?j:j-a,flat?a+b+1:1,flat?1:a+b+1)
  }
  // Which casters, and how much of each? Returns the triangles.
  choose(l,i,j,ni,nj){
    const t=l.tile,x0=i*t,y0=j*l.tall,x1=x0+ni*t,y1=y0+nj*l.tall,list=this.hits,fine=l.i===0;let sum=0,m=0,at=0
    for(const q of this.casters){
      if(!(q.bits&l.bit)||q.gone)continue
      if(!q.box){if(q.sa+q.rad<x0||q.sa-q.rad>x1||q.sb+q.rad<y0||q.sb-q.rad>y1)continue;this.measure(q)}
      if(!Rullo.meets(fine&&q.inst?q.foot:q.all,0,x0,x1,y0,y1))continue
      if(q.inst){sum+=q.full*q.each;list[m++]=q.mesh;continue}
      // the runs of its index that lie here; small gaps are drawn along
      const {from,box}=q,n=from.length-1,last=q.far&&!fine?q.far:q.full,tri=q.mesh.geometry.index,size=tri?larghezza(tri):1;let end=-1e9,runs=0
      if(at+n>this.st.length)for(const k of ['st','by','ct']){const a=new Int32Array(2*(at+n));a.set(this[k]);this[k]=a}
      const {st,by,ct}=this
      for(let k=0;k<n&&from[k]<last;k++)if(Rullo.meets(box,8*k,x0,x1,y0,y1)){
        const a=from[k],z=min(last,from[k+1])
        if(a-end<=300)ct[at+runs-1]=z-st[at+runs-1];else{st[at+runs]=a;by[at+runs]=a*size;ct[at+runs++]=z-a}
        end=z
      }
      if(!runs)continue
      q.at=at;q.runs=runs;q.mesh.geometry.setDrawRange(st[at],ct[at])
      for(let k=at;k<at+runs;k++)sum+=ct[k]/3
      at+=runs;list[m++]=q.mesh
    }
    list.length=m
    return sum
  }
  draw(r,l,i,j,ni,nj){
    const t=l.tile,x0=i*t,y0=j*l.tall,w=ni*t,h=nj*l.tall,c=this.camera,uy=this.ay.y,sy=this.s.y
    c.projectionMatrix.set(2/w,0,0,-2*x0/w-1, 0,2/h,0,-2*y0/h-1, 0,-2*uy/DEEP,-2*sy/DEEP,2*TOP/DEEP-1, 0,0,0,1)
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    const X=mod(i-l.b0,NX)*l.px,Y=mod(j-l.b1,NY)*l.px,m=l.map
    m.viewport.set(X,Y,ni*l.px,nj*l.px);m.scissor.copy(m.viewport);m.scissorTest=true
    this.scene.children=this.hits
    this.u.taglio.value=l.i?1e4:FOOT
    if(!l.i)this.plane(x0+w/2,y0+h/2)
    // (The fine map of the full game casts near crowns from their meshes and leaves out their cards, nature.js selectPass(): here every tree is a card.)
    const solo=this.solo,was=solo?.value;if(solo)solo.value=1
    r.autoClear=true
    r.setRenderTarget(m);r.render(this.scene,c)
    if(solo)solo.value=was
    for(let b=j;b<j+nj;b++)for(let a=i;a<i+ni;a++)l.mark[mod(a-l.b0,NX)+NX*mod(b-l.b1,NY)]=0
  }
  // The road as a plane, there where it comes nearest to this place of the map.
  plane(a,b){
    let s=0,least=1e18
    for(let q=this.d-90;q<this.d+130;q+=5){const p=roadPoint(q,0,0,at),w=(p.dot(this.ax)-a)**2+(p.dot(this.ay)-b)**2;if(w<least){least=w;s=q}}
    const p=roadPoint(s-8),q=roadPoint(s+8),x=q.x-p.x,z=q.z-p.z,g=(q.y-p.y)/(x*x+z*z)
    this.u.suolo.value.set(g*x,g*z,p.y-g*(x*p.x+z*p.z)+OVER)
  }
  // Tell the programs where everything lies. The windows of all levels are the same plane, so one projection does: main window 0…1, and from there
  // a factor and a shift into each texture.
  publish(){
    if(this.lone)return this.beyond(this.levels[0])
    const u=this.u,[near,main,wide]=this.levels,W=main.wide,H=W*NY/NX,x=this.ax,y=this.ay,x0=main.i0*main.tile,y0=main.j0*main.tile
    u.shadeVP.value.set(2*x.x/W,2*x.y/W,2*x.z/W,-2*x0/W-1, 2*y.x/H,2*y.y/H,2*y.z/H,-2*y0/H-1, 0,-2/DEEP,0,2*TOP/DEEP-1, 0,0,0,1)
    u.shadeRoll.value.set(mod(main.i0-main.b0,NX)/NX,mod(main.j0-main.b1,NY)/NY)
    const into=(l,out)=>{const k=W/l.wide,G=NY*l.tall,a=(x0-l.i0*l.tile)/l.wide,b=(y0-l.j0*l.tall)/G;out.value.set(k,mod(a+mod(l.i0-l.b0,NX)/NX,1),mod(b+mod(l.j0-l.b1,NY)/NY,1),H/G)}
    into(near,u.shadeNear);into(wide,u.shadeWide)
    const home=(l,out)=>out.value.set((l.cx-x0)/W,(l.cy-y0)/H,2*W/(l.home[0]*l.wide),2*H/(l.home[1]*NY*l.tall))
    home(main,u.shadeHome);home(near,u.shadeLastHome);home(wide,u.shadeFarHome)
    // (for those who know the far map by its own projection)
    this.window(wide)
  }
  // The full game asks its far map by itself (light.js, farShadow()).
  beyond(l){
    this.window(l);const H=l.wide*NY/NX
    this.u.shadeFarHome.value.set((l.cx-l.i0*l.tile)/l.wide,(l.cy-l.j0*l.tile)/H,2/l.home[0],2/l.home[1])
  }
  window(wide){
    const u=this.u,x=this.ax,y=this.ay,F=wide.wide,G=F*NY/NX,fx=wide.i0*wide.tile,fy=wide.j0*wide.tile
    u.shadeFarVP.value.set(2*x.x/F,2*x.y/F,2*x.z/F,-2*fx/F-1, 2*y.x/G,2*y.y/G,2*y.z/G,-2*fy/G-1, 0,-2/DEEP,0,2*TOP/DEEP-1, 0,0,0,1)
    u.shadeFarRoll.value.set(mod(wide.i0-wide.b0,NX)/NX,mod(wide.j0-wide.b1,NY)/NY)
  }
}
