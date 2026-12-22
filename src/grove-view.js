// An instanced submission normally visits every vertex of every tree in
// the packet, even behind the lens. Build a compact main-view stream while
// keeping the full, stable survey for skylight, shadows and the wet road.
// No change of topology, number of plant sites or distance thresholds.
import {BufferAttribute,BufferGeometry,DynamicDrawUsage,Frustum,InstancedMesh,InstancedBufferAttribute,Matrix4,Vector3} from 'three'
import {real} from './route.js'
import {VICINO,OLTRE,META,GRANDE,FRONDE,DIECI,SEI,fronde} from './cambio.js'
import {lite,rich} from './leggero.js'

const {abs,min,max}=Math
const safeStep=2.3
const safeTurn=.054
const eyePad=safeStep+.12
// Reserve an extra pixel at the shortest supported resolution for jitter.
const turnPad=safeTurn+.009
function envelope(geometry,id){
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const src=geometry.boundingBox
  // During growth the geometry passes through its base. Props have
  // an extra 43 mm of motion at the end of each articulated spray.
  const wind=id>=5&&id<11?0:.051
  const x=min(0,src.min.x)-wind,y=min(0,src.min.y),z=min(0,src.min.z)-wind
  const w=max(0,src.max.x)+wind,h=max(0,src.max.y),l=max(0,src.max.z)+wind
  // Buried rocks translate down while shrinking about their centre.
  const low=id>=5&&id<11?min(y,-.98):y
  return {x:(x+w)*.5,y:(low+h)*.5,z:(z+l)*.5,w:(w-x)*.5,h:(h-low)*.5,l:(l-z)*.5}
}
// A buffer that changed is copied whole on its way to the GPU, used or not
// (ANGLE, D3D11). Keep each near the length of its list: a fresh pair of
// arrays when the list outgrows it or shrinks to a quarter.
export function fit(mesh,need,twin=null){
  const have=mesh.instanceMatrix.count
  if(need<=have&&(have<=512||need*4>have))return false
  const n=Math.ceil(need*1.25/256+.5)*256
  mesh.dispose();twin?.dispose() // frees the old GPU buffers, not the geometry
  mesh.instanceMatrix=new InstancedBufferAttribute(new Float32Array(n*16),16).setUsage(DynamicDrawUsage)
  mesh.instanceColor=new InstancedBufferAttribute(new Float32Array(n*3),3).setUsage(DynamicDrawUsage)
  if(twin){twin.instanceMatrix=mesh.instanceMatrix;twin.instanceColor=mesh.instanceColor}
  return true
}
// The same trees farther off, with the same corners and fewer triangles (the light game on a strong Mac): from here on a middle crown does without what is
// finer than three points of the picture, a needle tree without the half of its shoots that has grown thin by then. A small tree sooner, by its size: Whiteface
// has three hundred firs of five metres in one picture.
const ROZZA=40
function oltre(g,id,presso=false){
  const near=id===3||id===4,list=presso?g.userData.fronde:near?g.userData.meta:g.userData.lontana
  if(!rich||!real||!list)return null
  const o=new BufferGeometry();for(const k in g.attributes)o.setAttribute(k,g.attributes[k])
  o.boundingBox=g.boundingBox;o.boundingSphere=g.boundingSphere
  if(near){o.setIndex(g.index);o.setDrawRange(0,list)}else o.setIndex(new BufferAttribute(new Uint16Array(list),1))
  o.from=near?META[1]+eyePad:ROZZA
  return o
}
function prepare(host,id,depthPass,mirror=false){
  // The cheap eight-triangle skyline sprites use their original stream.
  if(id===17||!host)return null
  const count=host.instanceMatrix.count
  const mesh=new InstancedMesh(host.geometry,host.material,1)
  mesh.instanceMatrix=new InstancedBufferAttribute(new Float32Array(count*16),16).setUsage(DynamicDrawUsage)
  mesh.instanceColor=new InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage)
  mesh.layers.mask=host.layers.mask
  mesh.name=host.name
  mesh.frustumCulled=mesh.visible=mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  mesh.renderOrder=host.renderOrder
  mesh.count=0
  host.parent.add(mesh)
  // Trees: a depth-only twin on the same instance stream draws first; the
  // colour draw then shades only the nearest surface (EqualDepth).
  let pre=null
  if(depthPass&&(id<5||id>=11&&id<17||id>=18&&id<23)){
    // (wood and leaves by programs of their own: two materials for two groups, spartito.js)
    mesh.material=depthPass.parti?.(id,host.geometry)||depthPass.color
    pre=new InstancedMesh(host.geometry,depthPass.depth,1)
    pre.instanceMatrix=mesh.instanceMatrix
    pre.instanceColor=mesh.instanceColor
    pre.layers.mask=host.layers.mask
    pre.name=host.name+' depth'
    pre.frustumCulled=pre.visible=pre.matrixAutoUpdate=pre.matrixWorldAutoUpdate=false
    pre.renderOrder=1.5
    pre.count=0
    host.parent.add(pre)
  }
  // far: the same trees farther off. fine: the few nearest needle trees with all small sprays of their boughs (cambio.js fronde)
  const other=(g,name)=>{
    const copy=(o,name)=>{const m=new InstancedMesh(g,o.material,1);m.layers.mask=o.layers.mask;m.name=name;m.frustumCulled=m.visible=m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.renderOrder=o.renderOrder;m.count=0;host.parent.add(m);return m}
    const far={mesh:copy(mesh,host.name+name),pre:copy(pre,host.name+name+' depth'),from:g.from}
    far.mesh.instanceMatrix=new InstancedBufferAttribute(new Float32Array(count*16),16).setUsage(DynamicDrawUsage);far.mesh.instanceColor=new InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage)
    far.pre.instanceMatrix=far.mesh.instanceMatrix;far.pre.instanceColor=far.mesh.instanceColor
    return far
  }
  const g=pre&&!mirror?oltre(host.geometry,id):null,f=pre&&!mirror&&id>20?oltre(host.geometry,id,true):null
  return {mesh,pre,far:g&&other(g,' oltre'),fine:f&&other(f,' fronde'),size:0,host,id,box:envelope(host.geometry,id),old:new Uint16Array(count),classe:new Uint8Array(count)}
}

function intersects(planes,eye,box,m,k){
  const x=m[k+12]+box.x*m[k]+box.y*m[k+4]+box.z*m[k+8]
  const y=m[k+13]+box.x*m[k+1]+box.y*m[k+5]+box.z*m[k+9]
  const z=m[k+14]+box.x*m[k+2]+box.y*m[k+6]+box.z*m[k+10]
  // Plane support of the oriented placement box. Measure rotation at the
  // tested centre and grow support by a conservative bound on box radius.
  const dx=abs(x-eye.x),dy=abs(y-eye.y),dz=abs(z-eye.z)
  const pad=eyePad+turnPad*(dx+dy+dz)
  for(let n=0;n<6;n++){
    const plane=planes[n],a=plane.normal.x,b=plane.normal.y,c=plane.normal.z
    const signed=a*x+b*y+c*z+plane.constant+pad
    if(signed>=0)continue
    const support=box.w*abs(a*m[k]+b*m[k+1]+c*m[k+2])+
      box.h*abs(a*m[k+4]+b*m[k+5]+c*m[k+6])+
      box.l*abs(a*m[k+8]+b*m[k+9]+c*m[k+10])
    if(signed+support>=0)continue
    const radius=box.w*(abs(m[k])+abs(m[k+1])+abs(m[k+2]))+
      box.h*(abs(m[k+4])+abs(m[k+5])+abs(m[k+6]))+
      box.l*(abs(m[k+8])+abs(m[k+9])+abs(m[k+10]))
    if(signed+support+turnPad*radius<0)return false
  }
  return true
}

// Nearest first (the light game): the depth throws a leaf out before its picture is read if a nearer tree hides it, but only one that is there already.
let keys=new Float64Array(1024),passi=new Float64Array(256)
// the n-th smallest of a few numbers
const terzo=(size,n,f)=>{if(passi.length<size)passi=new Float64Array(size*2);for(let i=0;i<size;i++)passi[i]=f(i);return size>n?passi.subarray(0,size).sort()[n]:1e3}
export const ordine={on:lite&&!!real}
function sorted(old,size,m,from){
  if(keys.length<size)keys=new Float64Array(size*2)
  for(let i=0;i<size;i++){
    const k=old[i]<<4,dx=m[k+12]-from[12],dz=m[k+14]-from[14]
    keys[i]=Math.floor(min(1e9,(dx*dx+dz*dz)*64))*65536+old[i]
  }
  return keys.subarray(0,size).sort()
}
// mirror: the wet road draws the near part of the list, and of a tree beside the car the
// middle mesh, which the main view leaves out there. from: the matrix of the camera, where the order begins.
function write(batch,view,eye,planes,changed,mirror=false,from=null,jump=changed){
  const {mesh,host,id,box,far,fine}=batch
  if(batch.old.length<host.total){batch.old=new Uint16Array(host.instanceMatrix.count);batch.classe=new Uint8Array(host.instanceMatrix.count);changed=true}
  const old=batch.old,m=host.instanceMatrix.array
  const tree=id<5||id>=18&&id<23,stone=id>=5&&id<=10
  // The per-tree phase and the companion shader use the same end points.
  // Never cull an instance during its visible part of the dissolve.
  const aghi=id===3||id===4||id===21||id===22,chiave=id===3||id===21?'z':'w',oltre=k=>aghi?min(fronde.value[chiave],1+(OLTRE-1)*min(1,max(0,(Math.hypot(m[k+4],m[k+5],m[k+6])-GRANDE[0])/(GRANDE[1]-GRANDE[0])))):1
  if(aghi&&id<5&&far){
    // (the shoots of a needle tree are the dearest thing in a wood: the SEI nearest have them all the way, for the others the way gets shorter, a hand's breadth a metre)
    const n=mirror?host.short:host.total,u=terzo(n,SEI,j=>{const k=j<<4;return intersects(planes,eye,box,m,k)?Math.hypot(m[k+12]-eye.x,m[k+14]-eye.z)/min(1,max(.32,Math.hypot(m[k+4],m[k+5],m[k+6])*2.6)):1e3}),want=min(OLTRE,max(.42,u/(view.limbs*VICINO[1]))),was=fronde.value[chiave]
    fronde.value[chiave]=jump||abs(want-was)>1?want:was+max(-.05,min(.05,want-was))
  }
  const range=tree?(id<5?view.limbs*(real?VICINO[1]+.02:1):view.crown):id===23?29*view.density:0
  let size=0
  for(let j=0,n=mirror?host.short:host.total;j<n;j++){
    const k=j<<4
    if(stone&&m[k+7]>.5)continue
    const dx=m[k+12]-eye.x,dz=m[k+14]-eye.z
    // small trees leave the hero set sooner (vegetation.js reachLod)
    const reach=id<5?min(1,max(.32,Math.hypot(m[k+4],m[k+5],m[k+6])*2.6)):1
    const wide=oltre(k),cutoff=eyePad+(tree?range*reach*(id<5?wide:1)-m[k+3]*(id<5?.39*reach:1):range||abs(m[k+3]))
    if(dx*dx+dz*dz>cutoff*cutoff)continue
    if(tree&&id>=18&&!mirror&&m[k+7]===1){
      // These structural meshes are fully replaced by their twig mesh
      // at this distance. Keep the entire complementary fade plus travel.
      // (real roads: from where its first spray comes in, sooner for small
      // trees, vegetation.js; else a sapling is in neither set half the way)
      const part=real?min(1,max(.32,Math.hypot(m[k+4],m[k+5],m[k+6])*2.6)):1
      const hidden=(real?VICINO[0]:.626)*view.limbs*wide*part-.39*m[k+3]*part-eyePad
      if(hidden>0&&dx*dx+dz*dz<hidden*hidden)continue
    }
    if(!intersects(planes,eye,box,m,k))continue
    if(old[size]!==j){old[size]=j;changed=true}
    size++
  }
  // (which of them go to the list for farther off, 1, and to that of the few with small sprays, 2: by their way to the car, as the shader has it)
  const n=[size,0,0],classe=batch.classe
  if(far){
    let border=0
    if(fine){
      // Measured in metres by the size of the tree, the one after the DIECI nearest sets the border; it creeps, so that no bough jumps.
      const u=terzo(size,DIECI,i=>{const k=old[i]<<4;return Math.hypot(m[k+12]-eye.x,m[k+14]-eye.z)/max(.2,Math.hypot(m[k+4],m[k+5],m[k+6]))})
      const key=id===21?'x':'y',want=min(FRONDE,max(-13,u-13)),was=fronde.value[key]
      border=fronde.value[key]=jump||abs(want-was)>60?want:was+max(-1.2,min(1.2,want-was));border+=13
    }
    for(let i=0;i<size;i++){
      const k=old[i]<<4,d=Math.hypot(m[k+12]-eye.x,m[k+14]-eye.z),mis=Math.hypot(m[k+4],m[k+5],m[k+6]),c=fine&&(d-eyePad)/max(.2,mis)<border?2:id<5?d>far.from||mis<.6?1:0:d>far.from*min(1,max(.35,1.15*mis))?1:0
      if(classe[i]!==c){classe[i]=c;changed=true}
      if(c){n[c]++;n[0]--}
    }
  }
  if(!changed&&batch.size===size)return
  batch.size=size
  const lists=[batch,far,fine]
  for(let l=0;l<3;l++){const to=lists[l];if(!to)continue;if(n[l])fit(to.mesh,n[l],to.pre);to.mesh.count=n[l];if(to.pre)to.pre.count=n[l]}
  if(!size)return
  const src=host.instanceColor.array,di=far?(batch.di?.length>=host.total?batch.di:batch.di=new Uint8Array(host.instanceMatrix.count)):null,row=from&&ordine.on&&size>1?sorted(old,size,m,from):null
  if(row&&far)for(let i=0;i<size;i++)di[old[i]]=classe[i] // (the order is another one now)
  for(let i=0,at=[0,0,0];i<size;i++){
    const entry=row?row[i]%65536:old[i],a=entry<<4,l=far?row?di[entry]:classe[i]:0,to=lists[l].mesh
    const dst=to.instanceMatrix.array,col=to.instanceColor.array,p=at[l]++,b=p<<4
    for(let k=0;k<16;k++)dst[b+k]=m[a+k]
    col[p*3]=src[entry*3]
    col[p*3+1]=src[entry*3+1]
    col[p*3+2]=src[entry*3+2]
  }
  for(const list of lists){
    const to=list?.mesh;if(!to?.count)continue
    for(const field of [to.instanceMatrix,to.instanceColor]){
      field.clearUpdateRanges()
      field.addUpdateRange(0,field.itemSize*to.count)
      field.needsUpdate=true
    }
  }
}

export class GroveView{
  constructor(sets,player,depthPass=null,mirror=false){
    this.player=player
    this.mirror=mirror
    this.streams=sets.map((host,id)=>prepare(host,id,depthPass,mirror))
    this.eye=new Vector3()
    this.projection=new Matrix4()
    this.latest=new Frustum()
    this.previous=new Frustum()
    this.active=false
    this.enabled=true
  }
  moved(position){
    if(this.eye.distanceToSquared(position)>safeStep*safeStep)return true
    for(let n=0;n<6;n++){
      const before=this.previous.planes[n],after=this.latest.planes[n]
      if(before.normal.distanceToSquared(after.normal)>safeTurn*safeTurn||
        abs(before.distanceToPoint(this.eye)-after.distanceToPoint(this.eye))>safeStep)return true
    }
    return false
  }
  update(camera,view,rebuild,relief){
    const player=this.player?.value
    if(!this.enabled||!player||!camera?.projectionMatrix||!camera?.matrixWorldInverse){
      this.active=false
      return
    }
    this.latest.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    rebuild||=!this.active
    // (another place: the borders of cambio.js fronde are set anew. New trees on the way: they creep on)
    const moved=rebuild||this.moved(player),jump=!this.active||this.eye.distanceToSquared(player)>625
    if(!moved&&!relief)return
    if(moved){
      this.previous.copy(this.latest)
      this.eye.copy(player)
    }
    for(const entry of this.streams)if(entry&&(moved||entry.id>=5&&entry.id<=10))
      write(entry,view,this.eye,this.previous.planes,rebuild,this.mirror,this.mirror?null:camera.matrixWorld.elements,jump)
    this.active=true
  }
  select(main){
    const visible=this.active&&main
    for(const pair of this.streams)if(pair){
      pair.mesh.visible=visible&&pair.mesh.count!==0
      if(pair.pre)pair.pre.visible=pair.mesh.visible
      for(const more of [pair.far,pair.fine])if(more)more.pre.visible=more.mesh.visible=visible&&more.mesh.count!==0
      if(visible)pair.host.visible=false
    }
  }
}
