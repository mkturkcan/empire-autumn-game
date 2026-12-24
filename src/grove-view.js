// An instanced submission normally visits every vertex of every tree in
// the packet, even behind the lens. Build a compact main-view stream while
// keeping the full, stable survey for skylight, shadows and the wet road.
// No change of topology, number of plant sites or distance thresholds.
import {BufferAttribute,BufferGeometry,DynamicDrawUsage,Frustum,InstancedMesh,InstancedBufferAttribute,Matrix4,Vector3} from 'three'
import {real} from './route.js'
import {VICINO,META,FRONDE,DIECI,fronde,RESTO,PIEGA,stretta,AMPIA,MINIMO,ampio,folla,FRONDA,AGHI,LEGNA,presto as svelto,quanti,resta,STUOIA,CESPI,FINE,anzitempo} from './cambio.js'
import {spesa} from './borsa.js'
import {lite,rich} from './leggero.js'
import {Riparo} from './riparo.js'

const {abs,min,max}=Math
const safeStep=2.3
const safeTurn=.054
const eyePad=safeStep+.12
// (the near leaf trees are sent piece by piece as they hand over: their short lists are renewed twice as often, and hold less that is gone)
const presto=1.2,prestoPad=presto+.12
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
// The same trees with the same corners and fewer triangles (the light game on a strong Mac), by what is still to be seen of them: up to six more lists for each kind.
// Near leaf trees: slim (chioma-base.js snella), light, leaves alone, fewer and fewer twigs. Near needle trees: half of their shoots and fewer, on simpler wood
// (conifere.js elenchi). Middle
// ones: from ROZZA on without what is finer than two points of the picture, a small tree sooner, by its size (Whiteface has three hundred firs of five metres in one
// picture); leaf trees whose leaves are still the near ones, wood alone; needle trees with all small sprays of their boughs.
// (In a picture of few rows, FINE, a middle tree has a list between the two from MEDIA on: a trunk as round as before, with half of its rings, limbs of three sides, no twigs.)
const ROZZA=70*FINE,LIEVE=15*FINE,MEDIA=28*FINE
const mezza=(l,d,mis)=>l[1]&&d>ROZZE(mis)?1:l[4]&&d>MEDIA?4:0
const elenchi=(u,id)=>id<3?u.snella?[[u.snella,' snella'],[u.snella.lieve,' lieve'],[u.snella.foglie,' foglie'],...u.snella.rade.map((l,i)=>[l,' foglie '+(i+2)])]:[]:
  id<5?u.elenchi?.map((l,i)=>[l[0],' '+(i+1)])??[]:id<18||id>22?[]:[[u.lontana,' oltre'],id<21?[u.sola,' sola']:[u.fronde,' fronde'],[u.stuoia,' stuoie'],[u.media,' media']]
// Which of them a near tree needs that stands D metres from the car and may come nearer by pad before its list is renewed. mis: its size, phase: its own (metres),
// s: the share its way has (cambio.js folla). -1: none.
const portata=mis=>min(1,max(.32,mis*2.6))
function scelta({id,liste,host},D,mis,phase,s,pad){
  const d=max(0,D-pad)
  if(id<3){
    const r=portata(mis),off=.39*phase*r,cu=((d+off)/(r*s)-FRONDA[0])/(FRONDA[1]-FRONDA[0])
    if(D>pad+FRONDA[1]*s*r-off)return -1
    if(d<=(LEGNA[0]+RESTO*(LEGNA[1]-LEGNA[0]))*s*r-off)return d>LIEVE?2:d>PIEGA[1]?1:0
    const k=resta(max(0,cu),true),rade=host.geometry.userData.snella.rade;let c=3;while(c<liste.length-1&&k<rade[c-3].fino)c++
    return c
  }
  if(D>pad+AGHI[1]*s-.39*phase)return -1
  const share=(d>META[1]*s?min(.5,quanti(mis)):quanti(mis))*resta(max(0,min(1,((d+.39*phase)/s-AGHI[0])/(AGHI[1]-AGHI[0]))),false),l=host.geometry.userData.elenchi,k=svelto(mis)
  let c=0;for(let q=0;q<l.length;q++)if(share<=l[q][1]&&(mis<=.4&&d>=l[q][2]*k||d>=l[q][3])&&liste[q+1].tri<liste[c].tri)c=q+1
  return c
}
function corta(g,list){
  const o=new BufferGeometry();for(const k in g.attributes)o.setAttribute(k,g.attributes[k])
  o.boundingBox=g.boundingBox;o.boundingSphere=g.boundingSphere
  o.setIndex(new BufferAttribute(g.attributes.position.count>65535?new Uint32Array(list):new Uint16Array(list),1))
  return o
}
// Which list lays down its depth first: the nearest trees, and the middle ones by how far their list stands (elenchi: with small sprays, whole, media, oltre, stuoie). A leaf
// behind another is then thrown out before its picture is read, by every chip that asks for the depth first.
const precede=(id,l)=>1.5+(id<5?.001*l:id>17&&id<23?.01+.001*[1,3,0,4,2][l]:.02)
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
  if(depthPass&&(id<5||id>=11&&id<17||id>=18&&id<23||host.geometry.userData.cespo)){
    // (wood and leaves by programs of their own: two materials for two groups, spartito.js)
    mesh.material=depthPass.parti?.(id,host.geometry)||depthPass.color
    pre=new InstancedMesh(host.geometry,depthPass.depth,1)
    pre.instanceMatrix=mesh.instanceMatrix
    pre.instanceColor=mesh.instanceColor
    pre.layers.mask=host.layers.mask
    pre.name=host.name+' depth'
    pre.frustumCulled=pre.visible=pre.matrixAutoUpdate=pre.matrixWorldAutoUpdate=false
    pre.renderOrder=precede(id,0)
    pre.count=0
    host.parent.add(pre)
  }
  // the shorter lists
  const other=(g,name)=>{
    const copy=(o,name)=>{const m=new InstancedMesh(g,o===mesh&&rich&&depthPass.parti?depthPass.parti(id,g)||depthPass.color:o.material,1);m.layers.mask=o.layers.mask;m.name=name;m.frustumCulled=m.visible=m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.renderOrder=o.renderOrder;m.count=0;host.parent.add(m);return m}
    const far={mesh:copy(mesh,host.name+name),pre:copy(pre,host.name+name+' depth')};far.pre.renderOrder=precede(id,liste.length)
    far.mesh.instanceMatrix=new InstancedBufferAttribute(new Float32Array(count*16),16).setUsage(DynamicDrawUsage);far.mesh.instanceColor=new InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage)
    far.pre.instanceMatrix=far.mesh.instanceMatrix;far.pre.instanceColor=far.mesh.instanceColor
    return far
  }
  const g=host.geometry,liste=[{mesh,pre}]
  if(pre&&!mirror&&snello.on)for(const [list,name] of elenchi(g.userData,id))liste.push(list?other(list.isBufferGeometry?list:corta(g,list),name):null)
  for(const l of liste)if(l)l.tri=(l.mesh.geometry.index??l.mesh.geometry.attributes.position).count/3
  return {mesh,pre,liste,size:0,host,id,box:envelope(host.geometry,id),old:new Uint16Array(count),classe:new Uint8Array(count)}
}

function intersects(planes,eye,box,m,k,step=eyePad,turn=turnPad){
  const x=m[k+12]+box.x*m[k]+box.y*m[k+4]+box.z*m[k+8]
  const y=m[k+13]+box.x*m[k+1]+box.y*m[k+5]+box.z*m[k+9]
  const z=m[k+14]+box.x*m[k+2]+box.y*m[k+6]+box.z*m[k+10]
  // Plane support of the oriented placement box. Measure rotation at the
  // tested centre and grow support by a conservative bound on box radius.
  const dx=abs(x-eye.x),dy=abs(y-eye.y),dz=abs(z-eye.z)
  const pad=step+turn*(dx+dy+dz)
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
    if(signed+support+turn*radius<0)return false
  }
  return true
}

// Nearest first (the light game): the depth throws a leaf out before its picture is read if a nearer tree hides it, but only one that is there already.
let keys=new Float64Array(1024),passi=new Float64Array(256)
// the n-th smallest of a few numbers
const terzo=(size,n,f)=>{if(passi.length<size)passi=new Float64Array(size*2);for(let i=0;i<size;i++)passi[i]=f(i);return size>n?passi.subarray(0,size).sort()[n]:1e3}
export const ordine={on:lite&&!!real}
// Trees in several lists, by what is left of them (?snella=0: whole; the vertex program shows the same either way).
export const snello={on:rich&&!!real&&!/[?&]snella=0/.test(globalThis.location?.search??'')}
// How far the trees keep their detail (borsa.js): counted for a few shares of the way until the triangles of this picture fit. The share creeps, a hand's
// breadth a metre. A tree beyond the border of view.crown counts from the share on that takes it in.
const ROZZE=mis=>ROZZA*min(1,max(.35,1.15*mis))
let vicini=new Float32Array(2048),oltre=new Float32Array(1024)
function affolla(streams,planes,eye,crown,jump){
  let rest=spesa.value,n=0,o=0
  for(const b of streams){
    if(!b||b.liste.length<2)continue
    const m=b.host.instanceMatrix.array
    if(b.id>4)for(const l of b.liste)if(l)rest-=l.mesh.count*l.tri
    for(let j=0;j<b.host.total;j++){
      const k=j<<4,D=Math.hypot(m[k+12]-eye.x,m[k+14]-eye.z)
      if(b.id>4?D<crown*MINIMO-6:D>FRONDA[1]*AMPIA+eyePad)continue
      if(b.via?.[j]||!nelQuadro(planes,eye,b.box,m,k))continue
      if(b.id>4){
        const mis=Math.hypot(m[k+4],m[k+5],m[k+6]),share=((D-eyePad)/anzitempo(mis,m[k+11])+m[k+3])/crown,tri=b.liste[mezza(b.liste,D-eyePad,mis)].tri
        if(share<=MINIMO||share>AMPIA)continue
        if(share<=ampio.value)rest+=tri
        if(oltre.length<o+2){const v=oltre;oltre=new Float32Array(v.length*2);oltre.set(v)}
        oltre[o++]=share;oltre[o++]=tri;continue
      }
      if(vicini.length<n+4){const o=vicini;vicini=new Float32Array(o.length*2);vicini.set(o)}
      vicini[n]=b.id;vicini[n+1]=D;vicini[n+2]=Math.hypot(m[k+4],m[k+5],m[k+6]);vicini[n+3]=m[k+3];n+=4
    }
  }
  const costa=(s,via=max(1,s))=>{let t=0;for(let i=0;i<n;i+=4){const b=streams[vicini[i]],c=scelta(b,vicini[i+1],vicini[i+2],vicini[i+3],s,prestoPad);if(c>=0)t+=b.liste[c].tri}for(let i=0;i<o;i+=2)if(oltre[i]<=via)t+=oltre[i+1];return t}
  let s=AMPIA,via=1
  if(costa(s)>rest){let a=stretta(),b=s;for(let i=0;i<7;i++){s=(a+b)/2;if(costa(s)>rest)b=s;else a=s}s=a}
  if(MINIMO<1&&costa(s)>rest){let a=MINIMO,b=1;for(let i=0;i<6;i++){via=(a+b)/2;if(costa(s,via)>rest)b=via;else a=via}via=a}
  for(const [v,k] of [[folla.value,'x'],[folla.value,'y'],[fronde.value,'z'],[fronde.value,'w']])v[k]=jump?s:v[k]+max(-.03,min(.03,s-v[k]))
  ampio.value=MINIMO<1?jump?via:ampio.value+max(-.03,min(.03,via-ampio.value)):max(1,folla.value.y)
}
// A stand of firs is thirty trees deep within forty metres, and every one of them was cut out and coloured, though the first rows close the view. Which stand
// behind so many crowns that nobody sees them (riparo.js)? In halves of a crown: six of them, where the tree line asks for four. The next list comes after
// two metres on the road, and by then the trees close by have moved a long way before those behind them.
const STRATI=6,CHIOME=[[17.4,19.4],[18.5,19.1],[16.4,22.6],[11.1,22.2],[8.6,16.8]] // width, height of a grown tree (m)
let fila=new Float64Array(2048);const nascosti=new Set()
export const riparo={on:rich&&!!real&&!/[?&]riparo=0/.test(globalThis.location?.search??'')}
function dietro(streams,camera,R,crown){
  // (no farther than the lists reach: at the summit of Whiteface four thousand trees stand in a survey, and two in five of them beyond that)
  const e=camera.matrixWorld.elements,last=(crown*ampio.value+12)**2;let n=0;R.aim(camera)
  for(let id=18;id<23;id++){
    const b=streams[id];if(!b)continue
    const m=b.host.instanceMatrix.array,total=b.host.total
    if(!(b.via?.length>=total))b.via=new Uint8Array(b.host.instanceMatrix.count);else b.via.fill(0,0,total)
    if(n+total>fila.length){const o=fila;fila=new Float64Array((n+total)*2);fila.set(o)}
    for(let j=0;j<total;j++){const k=j<<4,dx=m[k+12]-e[12],dz=m[k+14]-e[14],q=dx*dx+dz*dz;if(q<last)fila[n++]=Math.floor(q*64)*524288+(id-18<<16)+j}
  }
  const snow=(streams[18]?.host.material.uniforms?.snowCover?.value??0)>.2;nascosti.clear()
  for(const q of fila.subarray(0,n).sort()){
    const o=q%524288,t=o>>16,b=streams[18+t],k=(o&65535)<<4,m=b.host.instanceMatrix.array,mis=Math.hypot(m[k+4],m[k+5],m[k+6]),[w,h]=CHIOME[t]
    if(R.hides(m[k+12],m[k+13]-.8*mis,m[k+14],h*mis,w*Math.hypot(m[k],m[k+1],m[k+2]))){b.via[o&65535]=1;if(m[k+7]===1)nascosti.add(m[k+12]*8192+m[k+14]);continue}
    // (it covers others if it has its leaves; hemlock and pine share a list, and a pine has none below: they count half)
    if(t>2?m[k+11]*17.7778<7:!snow&&m[k+11]<.39)R.stands(t>2,t===3?1:2)
  }
  // The near form of a hidden tree goes with it. (Few: of ninety within thirty metres at most four stand behind that many crowns.)
  for(let id=0;id<5;id++){
    const b=streams[id];if(!(b?.liste.length>1))continue
    const m=b.host.instanceMatrix.array,total=b.host.total
    if(!(b.via?.length>=total))b.via=new Uint8Array(b.host.instanceMatrix.count)
    for(let j=0;j<total;j++)b.via[j]=nascosti.size&&nascosti.has(m[(j<<4)+12]*8192+m[(j<<4)+14])?1:0
  }
}
function sorted(old,size,m,from){
  if(keys.length<size)keys=new Float64Array(size*2)
  for(let i=0;i<size;i++){
    const k=old[i]<<4,dx=m[k+12]-from[12],dz=m[k+14]-from[14]
    keys[i]=Math.floor(min(1e9,(dx*dx+dz*dz)*64))*65536+old[i]
  }
  return keys.subarray(0,size).sort()
}
// These lists hold for two metres and three degrees and are wide accordingly: in the Kaaterskill Clove, a wall of trees beside the road and above it, every second tree
// in them stood beside the picture (NY-23A at 5750 m), and each was sent twice. So on a strong Mac every picture takes from its lists what stands in it now, and only
// the lists that change go to the card. (The pads: the wind in a crown, half a pixel of jitter.)
const nelQuadro=(planes,eye,box,m,k)=>intersects(planes,eye,box,m,k,.6,.012)
function posa(batch,planes,eye){
  const {host,box,seq,cls,vis,size,most,liste}=batch,m=host.instanceMatrix.array,n=liste.map(()=>0),news=liste.map(()=>batch.fresh)
  for(let i=0;i<size;i++){const v=nelQuadro(planes,eye,box,m,seq[i]<<4)?1:0;if(vis[i]!==v){vis[i]=v;news[cls[i]]=true}if(v)n[cls[i]]++}
  batch.fresh=false
  const src=host.instanceColor.array
  for(let l=0;l<liste.length;l++){
    if(!news[l]||!liste[l])continue
    const {mesh,pre}=liste[l];if(most[l])fit(mesh,most[l],pre);mesh.count=n[l];if(pre)pre.count=n[l]
    if(!n[l])continue
    const dst=mesh.instanceMatrix.array,col=mesh.instanceColor.array;let p=0
    for(let i=0;i<size;i++)if(vis[i]&&cls[i]===l){
      const e=seq[i],a=e<<4,b=p<<4;for(let k=0;k<16;k++)dst[b+k]=m[a+k]
      col[p*3]=src[e*3];col[p*3+1]=src[e*3+1];col[p*3+2]=src[e*3+2];p++
    }
    for(const field of [mesh.instanceMatrix,mesh.instanceColor]){field.clearUpdateRanges();field.addUpdateRange(0,field.itemSize*p);field.needsUpdate=true}
  }
}
// mirror: the wet road draws the near part of the list, and of a tree beside the car the
// middle mesh, which the main view leaves out there. from: the matrix of the camera, where the order begins.
function write(batch,view,eye,planes,changed,mirror=false,from=null,jump=changed){
  const {mesh,host,id,box,liste}=batch,corte=liste.length>1
  if(batch.old.length<host.total){batch.old=new Uint16Array(host.instanceMatrix.count);batch.classe=new Uint8Array(host.instanceMatrix.count);changed=true}
  const old=batch.old,m=host.instanceMatrix.array
  const cespo=!!host.geometry.userData.cespo,tree=id<5||id>=18&&id<23||cespo,stone=id>=5&&id<=10
  // The per-tree phase and the companion shader use the same end points.
  // Never cull an instance during its visible part of the dissolve.
  const leaf=snello.on&&(id<3||id>17&&id<21),pad=id<5&&corte?prestoPad:eyePad
  const aghi=id===3||id===4||id===21||id===22,chiave=id===3||id===21?'z':'w',ricca=snello.on&&(leaf||aghi)
  // (rich: where the middle form of a tree of full size begins, and where its near form ends)
  // (the share may creep nearer by .03 before the next list, affolla)
  const da=leaf?LEGNA[0]*(folla.value.x-.03):AGHI[0]*(fronde.value[chiave]-.03),fino=leaf?FRONDA[1]*folla.value.y:AGHI[1]*fronde.value[chiave],prime=FRONDA[0]*folla.value.y
  const range=tree?(id<5?ricca?fino:view.limbs*(real?VICINO[1]+.02:1):cespo&&!mirror?CESPI[1]:view.crown*(mirror?1:ampio.value)):id===23?29*view.density:0
  const via=(id>17||id<5&&corte)&&!mirror&&riparo.on?batch.via:null
  let size=0
  for(let j=0,n=mirror?host.short:host.total;j<n;j++){
    const k=j<<4
    if(stone&&m[k+7]>.5)continue
    const dx=m[k+12]-eye.x,dz=m[k+14]-eye.z
    // small trees leave the hero set sooner (vegetation.js reachLod)
    const reach=id<5&&!(ricca&&aghi)?portata(Math.hypot(m[k+4],m[k+5],m[k+6])):1
    const card=tree&&id>=18&&id<23&&!mirror?anzitempo(Math.hypot(m[k+4],m[k+5],m[k+6]),m[k+11]):1,cutoff=pad+(tree?(range*reach-m[k+3]*(id<5?.39*reach:1))*card:range||abs(m[k+3]))
    if(dx*dx+dz*dz>cutoff*cutoff||via&&via[j])continue
    if(tree&&id>=18&&!mirror&&m[k+7]===1){
      // These structural meshes are fully replaced by their twig mesh
      // at this distance. Keep the entire complementary fade plus travel.
      // (real roads: from where its first spray comes in, sooner for small
      // trees, vegetation.js; else a sapling is in neither set half the way)
      const part=real&&!(ricca&&aghi)?portata(Math.hypot(m[k+4],m[k+5],m[k+6])):1
      const hidden=(ricca?da:(real?VICINO[0]:.626)*view.limbs)*part-.39*m[k+3]*part-eyePad
      if(hidden>0&&dx*dx+dz*dz<hidden*hidden)continue
    }
    if(!intersects(planes,eye,box,m,k))continue
    if(old[size]!==j){old[size]=j;changed=true}
    size++
  }
  // (which of them go to which of the shorter lists: by their way to the car, as the vertex program has it)
  const n=liste.map(()=>0),classe=batch.classe
  n[0]=size
  if(corte){
    let border=0
    if(liste[2]&&id>20){
      // Measured in metres by the size of the tree, the one after the DIECI nearest sets the border; it creeps, so that no bough jumps.
      const u=terzo(size,DIECI,i=>{const k=old[i]<<4;return Math.hypot(m[k+12]-eye.x,m[k+14]-eye.z)/max(.2,Math.hypot(m[k+4],m[k+5],m[k+6]))})
      const key=id===21?'x':'y',want=min(FRONDE,max(-13*FINE,u-13*FINE)),was=fronde.value[key]
      border=fronde.value[key]=jump||abs(want-was)>60?want:was+max(-1.2,min(1.2,want-was));border+=13*FINE
    }
    for(let i=0;i<size;i++){
      const k=old[i]<<4,D=Math.hypot(m[k+12]-eye.x,m[k+14]-eye.z),d=D-pad,mis=Math.hypot(m[k+4],m[k+5],m[k+6]),r=portata(mis),off=.39*m[k+3]*r
      let c=0
      if(id<5)c=max(0,scelta(batch,D,mis,m[k+3],id<3?folla.value.y:fronde.value[chiave],pad))
      else if(id>20&&liste[3]&&mis<.3&&m[k+11]>-.0002&&d>STUOIA*mis)c=3
      else if(liste[2]&&(id>20?d/max(.2,mis)<border:m[k+7]===1&&d+2*pad<prime*r-off))c=2
      else if(id>17&&id<23)c=mezza(liste,d,mis)
      if(classe[i]!==c){classe[i]=c;changed=true}
      if(c){n[c]++;n[0]--}
    }
  }
  if(!changed&&batch.size===size)return
  batch.size=size
  const row=from&&ordine.on&&size>1?sorted(old,size,m,from):null
  if(snello.on){
    // (in their order, with the list of each: posa takes from here)
    if(!(batch.seq?.length>=host.total)){const c=host.instanceMatrix.count;batch.seq=new Uint16Array(c);batch.cls=new Uint8Array(c);batch.vis=new Uint8Array(c);batch.di=new Uint8Array(c)}
    const {seq,cls,di}=batch
    if(corte)for(let i=0;i<size;i++)di[old[i]]=classe[i]
    for(let i=0;i<size;i++){const e=seq[i]=row?row[i]%65536:old[i];cls[i]=corte?di[e]:0}
    batch.most=n;batch.fresh=true;return
  }
  if(size)fit(mesh,size,batch.pre)
  mesh.count=size;if(batch.pre)batch.pre.count=size
  if(!size)return
  const src=host.instanceColor.array,dst=mesh.instanceMatrix.array,col=mesh.instanceColor.array
  for(let i=0;i<size;i++){
    const entry=row?row[i]%65536:old[i],a=entry<<4,b=i<<4
    for(let k=0;k<16;k++)dst[b+k]=m[a+k]
    col[i*3]=src[entry*3]
    col[i*3+1]=src[entry*3+1]
    col[i*3+2]=src[entry*3+2]
  }
  for(const field of [mesh.instanceMatrix,mesh.instanceColor]){
    field.clearUpdateRanges()
    field.addUpdateRange(0,field.itemSize*size)
    field.needsUpdate=true
  }
}

export class GroveView{
  constructor(sets,player,depthPass=null,mirror=false){
    this.player=player
    this.mirror=mirror
    this.streams=sets.map((host,id)=>prepare(host,id,depthPass,mirror))
    this.eye=new Vector3()
    this.presto=new Vector3() // where the near leaf trees were listed last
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
    const soon=!moved&&!this.mirror&&snello.on&&this.presto.distanceToSquared(player)>presto*presto
    if(!moved&&!relief&&!soon){if(snello.on)this.posa(player);return}
    if(moved||soon)this.presto.copy(player)
    if(moved){
      this.previous.copy(this.latest)
      this.eye.copy(player)
    }
    if(moved&&!this.mirror&&riparo.on)dietro(this.streams,camera,this.riparo??=Object.assign(new Riparo(),{enough:STRATI}),view.crown)
    // (the near trees last: they get what the others leave of the triangles)
    for(const near of [false,true]){
      if(near&&moved&&!this.mirror&&snello.on){
        this.posa(player,5);affolla(this.streams,this.latest.planes,player,view.crown,jump)
        // (another place, another share: where the middle forms begin goes by that too)
        if(jump)for(const e of this.streams)if(e?.id>17&&e.id<23)write(e,view,this.eye,this.previous.planes,rebuild,false,camera.matrixWorld.elements,jump)
      }
      for(const entry of this.streams)if(entry&&entry.id<5===near&&(moved||near&&soon||relief&&entry.id>=5&&entry.id<=10))
        write(entry,view,near&&entry.liste.length>1?this.presto:this.eye,this.previous.planes,rebuild,this.mirror,this.mirror?null:camera.matrixWorld.elements,jump)
    }
    if(snello.on)this.posa(player)
    this.active=true
  }
  // What of the lists stands in the picture now (those of the kinds from `from` on)
  posa(eye,from=0){for(const s of this.streams)if(s?.most&&s.id>=from)posa(s,this.latest.planes,eye)}
  select(main){
    const visible=this.active&&main
    for(const pair of this.streams)if(pair){
      pair.mesh.visible=visible&&pair.mesh.count!==0
      if(pair.pre)pair.pre.visible=pair.mesh.visible
      for(const more of pair.liste)if(more&&more.mesh!==pair.mesh)more.pre.visible=more.mesh.visible=visible&&more.mesh.count!==0
      if(visible)pair.host.visible=false
    }
  }
}
