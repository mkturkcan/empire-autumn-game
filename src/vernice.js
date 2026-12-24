import * as T from 'three'
import {measure} from './impronta.js'
import {basse,coda} from './coda.js'
import {liveryShader,officinaShader,emptyOrder,emptyPlate} from './livery.js'
import {gommaGLSL} from './pneumatici.js'
import {rollingFragment} from './rolling.js'
import {glazing} from './glazing.js'
import {lettering,letters} from './targhe.js'
import {real} from './route.js'
import {modelOf,testa} from './fleet.js'
import {fugheGLSL,confini,disegnate} from './fughe.js'
import {abitacoloGLSL} from './abitacolo.js'
import {vista,specchioGLSL} from './specchio.js'
import {luceGLSL,autoGLSL} from './neve.js'
import {personaGLSL} from './persona.js'
import {lite,rich,apparecchio} from './leggero.js'
import {vestiti} from './veli.js'
import {palpebre} from './palpebre.js'
import {materiaGLSL,laccaGLSL,lampiGLSL} from './materia.js'
import {frei} from './frei.js'

// The cars of the real roads. The body is metallic lacquer: pigment and
// aluminium flake under a clear coat that mirrors the actual surroundings,
// lamps are light guides in a chamber behind a lens, glass is two faces of
// dark laminate. src/motor.js keeps the older shader for the fictional road.

// On for every real road; ?vernice=0 brings the older shader back for
// before-and-after pairs in the same light.
export const lacquer=!!real&&typeof document!=='undefined'&&new URLSearchParams(location.search).get('vernice')!=='0'
// Where each face of the reflection cube was taken and the road's normal
// under the car; written by renderer.js, read by every car and its lenses.
// scia: how far the car runs while a camera's shutter is open, in metres.
export const riflesso={probeAt:{value:Array.from({length:6},()=>new T.Vector3())},roadUp:{value:new T.Vector3(0,1,0)},scia:{value:0},...vista}

// --- Lamp coordinates -----------------------------------------------------
// The packets carry no texture coordinates. `faro` gives every vertex of an
// emitter its place in its own lamp (x along, y across, -1..1) and the kind
// (z: 1 strip, 2 box, 3 round) with its half height in w; every other vertex
// near a tail lamp carries its distance to it in w (metres / .127).
const TAIL=new Set([8,9]),LAMP=new Set([7,8,9,10])
// Road seats have no openings for racing belts: behind the tinted screen the
// two light rings in each shoulder read as a pair of eyes.
// Whoever drives sat in a closed helmet behind a head restraint as wide as the
// helmet: from the chase camera nobody was at the wheel. On the road: somebody
// of persona.js, and restraints that leave the head to be seen.
const cambi=[
  ['if(!vintage&&shape==2){','if(false){'],
  ['vec3 size=vec3(.138,cabinColumn.w,.078);','vec3 size=vec3(.112,.074,.06);'],
  ['vec3 roll=vintage?vec3(.052,.046,.078):vec3(.07,.077,.078);','vec3 roll=vec3(.055,.05,.06);'],
  ['headPad(seat-vec3(x,1.061,.451),recline,vintage,hit,uvw);','headPad(seat-vec3(x,cabinRail.z-.235,.451),recline,vintage,hit,uvw);'],
  ['vec3(track?.265:.246,vintage?.116:.138,.138),2.,hit,uvw);','vec3(track?.232:.212,vintage?.116:.126,.128),2.,hit,uvw);'],
  ['vec2((abs(q.x)-.345)/.138,(q.y-1.061)/cabinColumn.w)','vec2((abs(q.x)-.345)/.112,(q.y-cabinRail.z+.235)/.074)'],
  ['vec3 centre=vec3(-.345+cabinMotion.z,1.062,.232+cabinMotion.w);\n  cushion(p-centre,d,vec3(.113,.136,.139),5.,hit,uvw);\n  cushion(p-centre+vec3(0,.067,.067),d,vec3(.098,.061,.098),14.,hit,uvw);\n  cushion(p-vec3(-.345,.754,.203),d,vec3(.226,.239,.123),4.,hit,uvw);',''],
  ['  glove(j,course,cabinLeft,cabinReach.z,-1.,hit,uvw);\n  glove(j,course,cabinRight,cabinReach.w,1.,hit,uvw);\n',''],
  ['  cabinParts(p,d,vintage,track,hit,uvw);\n',`  cabinParts(p,d,vintage,track,hit,uvw);
  // The hands lie on the turning rim, in the frame of the tilted column.
  mat2 colonna=mat2(cabinReach.x,cabinReach.y,-cabinReach.y,cabinReach.x);
  vec3 perno=vec3(-.345,cabinColumn.xy),chiT,chiN;float chiVia=hit.x;
  if(persona(p,d,vec3(-.345+cabinMotion.z,cabinRail.z-.148,.247+cabinMotion.w),perno+vec3(cabinLeft.x,vec2(cabinLeft.y,cabinReach.z)*colonna),
    perno+vec3(cabinRight.x,vec2(cabinRight.y,cabinReach.w)*colonna),.15,1.+timedRun,true,chiVia,chiT,chiN)>0.)hit=vec2(chiVia,20.);
`],
  ['  if(shape==0){\n    material=farWindow(p,d,view);',`  if(shape==20){
    // (the panes are squared afterwards, src/vernice.js)
    float su=q.y-cabinRail.w,sole=max(0.,dot(chiN,sun*mat3(modelMatrix)));
    material=sqrt(max(chiT*(luceDentro(chiN,su)*.44+.55*shade*sole*smoothstep(-.3,.05,su)),vec3(0.)));
  }else if(shape==0){
    material=farWindow(p,d,view);`],
  // Leather as ordered in the garage (officina.js), the piping a shade lighter.
  ['  vec3 ink=vec3(.052,.058,.068);\n','  vec3 ink=vec3(.052,.058,.068);\n  if(disegno[4].w>.5){hide=max(pow(disegno[4].rgb,vec3(1.1)),vec3(.1));trim=mix(hide,vec3(.9),.3);}\n'],
  // The top of the dashboard lies under the open sky of the windscreen: the one
  // light thing in there, against which head and restraints stand dark.
  ['material=shape==6&&vintage?hide*.612:vec3(.144,.151,.163);','material=shape==6?(vintage?hide*.9:vec3(.27,.28,.295))*(1.-.38*smoothstep(-.8,-.56,q.z)):vec3(.144,.151,.163);'],
]
const cabin=cambi.reduce((s,[a,b])=>s.replace(a,()=>b),glazing.replace(/\r/g,''))
for(const [a] of cambi)if(!glazing.replace(/\r/g,'').includes(a))console.warn('vernice: glazing.js has changed',a.slice(0,50))
export function dressLamps(data){
  const g=data.body
  if(g.attributes.faro)return data
  const primo=rich?targhette(g,data):0,{position,finish}=g.attributes // (it makes new lists: read them after it)
  if(modelOf(data.model??data.id).file==='2')data.palpebre=palpebre(g)
  if(modelOf(data.model??data.id).file==='0')togliFili(g)
  if(/^(crossover|trooper)$/.test(modelOf(data.model??data.id).file))tergi(g)
  const bassa=basse[modelOf(data.model??data.id).file];if(bassa)coda(g,data,bassa)
  const p=position.array,f=finish.array,n=position.count,idx=g.index.array
  const out=new Int8Array(4*n)
  for(let i=0;i<n;i++)out[4*i+3]=127
  // The two spare bytes of every corner (motor.js): how old and how dirty it is, 0 to 127; inside a lamp (55 to 57) which way the clear cover over it looks.
  const u=g.usura
  if(u?.length===2*n)for(let i=0;i<n;i++)if(!LAMP.has(f[2*i])){out[4*i]=u[2*i];out[4*i+1]=u[2*i+1]}
  const parent=new Int32Array(n)
  for(let i=0;i<n;i++)parent[i]=i
  const find=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i}
  const seats=new Map(),lamp=i=>LAMP.has(f[2*i])
  for(let i=0;i<n;i++)if(lamp(i)){
    const k=f[2*i]+':'+Math.round(p[3*i]*2e3)+','+Math.round(p[3*i+1]*2e3)+','+Math.round(p[3*i+2]*2e3)
    if(seats.has(k))parent[find(i)]=find(seats.get(k));else seats.set(k,i)
  }
  for(let i=0;i<idx.length;i+=3)if(lamp(idx[i])){parent[find(idx[i])]=find(idx[i+1]);parent[find(idx[i+1])]=find(idx[i+2])}
  const parts=new Map(),tail=[]
  const box=[9,-9,9,-9,9,-9]
  for(let i=0;i<n;i++){
    if(!lamp(i))continue
    const r=find(i);let c=parts.get(r)
    if(!c)parts.set(r,c={list:[],lo:[9,9,9],hi:[-9,-9,-9]})
    c.list.push(i)
    for(let j=0;j<3;j++){c.lo[j]=Math.min(c.lo[j],p[3*i+j]);c.hi[j]=Math.max(c.hi[j],p[3*i+j])}
    if(TAIL.has(f[2*i])&&p[3*i+2]>0){
      tail.push(i)
      if(f[2*i]===9)for(let j=0;j<3;j++){const v=j?p[3*i+j]:Math.abs(p[3*i]);box[2*j]=Math.min(box[2*j],v);box[2*j+1]=Math.max(box[2*j+1],v)}
    }
  }
  const byte=v=>Math.max(-127,Math.min(127,Math.round(v*127)))
  for(const {list,lo,hi} of parts.values()){
    const m=f[2*list[0]]
    if(m===7)continue
    const w=hi[0]-lo[0],h=hi[1]-lo[1],cx=(hi[0]+lo[0])/2,cy=(hi[1]+lo[1])/2
    const round=Math.abs(w-h)<.12*Math.max(w,h)&&list.length>60
    const kind=round?3:w>5*h?1:2
    // A strip bends with the body: measure across it slice by slice.
    const rows=new Map()
    if(kind===1)for(const i of list){
      const k=Math.round((p[3*i]-lo[0])/.02);let r=rows.get(k)
      if(!r)rows.set(k,r=[9,-9])
      r[0]=Math.min(r[0],p[3*i+1]);r[1]=Math.max(r[1],p[3*i+1])
    }
    for(const i of list){
      let a=cy,b=Math.max(h/2,.001)
      if(kind===1){const r=rows.get(Math.round((p[3*i]-lo[0])/.02));if(r[1]-r[0]>.35*Math.min(h,.03)){a=(r[0]+r[1])/2;b=(r[1]-r[0])/2}}
      out[4*i]=byte((p[3*i]-cx)/Math.max(w/2,.001))
      out[4*i+1]=byte((p[3*i+1]-a)/b)
      out[4*i+2]=kind*40
      out[4*i+3]=Math.min(127,Math.round(b*1000))
    }
  }
  // Distance of the panels and housings to the nearest lit tail lamp.
  if(tail.length){
    const step=Math.max(1,Math.floor(tail.length/260)),near=tail.filter((_,i)=>i%step===0)
    let x0=9,x1=-9,y0=9,y1=-9,z0=9
    for(const i of near){x0=Math.min(x0,p[3*i]);x1=Math.max(x1,p[3*i]);y0=Math.min(y0,p[3*i+1]);y1=Math.max(y1,p[3*i+1]);z0=Math.min(z0,p[3*i+2])}
    for(let i=0;i<n;i++){
      if(out[4*i+2]||p[3*i+2]<z0-.14||p[3*i+1]<y0-.14||p[3*i+1]>y1+.14||p[3*i]<x0-.14||p[3*i]>x1+.14)continue
      let d=.0162
      for(const j of near){const a=p[3*i]-p[3*j],b=p[3*i+1]-p[3*j+1],c=p[3*i+2]-p[3*j+2],q=a*a+b*b+c*c;if(q<d)d=q}
      out[4*i+3]=Math.round(Math.sqrt(d)*1000)
    }
  }
  g.setAttribute('faro',new T.BufferAttribute(out,4,true))
  if(rich)segna(g,primo)
  data.faroBox=new T.Vector4(box[0],box[1],(box[2]+box[3])/2,(box[3]-box[2])/2)
  data.specchi=mirrorGlass(g,...data.mirrorsAt?[data.mirrorsAt[0]-.05,data.mirrorsAt[1]+.05]:[-1.4,.1]) // (mirrorsAt: bus and plow, fleet.js)
  data.lunotto=rearGlass(g)
  data.pianta=measure(g)
  data.assi=new T.Vector4(data.offset,-data.front,-data.rear,data.radius??0) // w: radius of the tyres (impronta.js)
  frei(parent);return data
}
// The plate was painted on whatever lies there, holder, bumper or tailgate, by a long piece of text in the paint of everything. A strong Mac (veli.js) has a small
// sheet for it, a millimetre and a half before the old one, which all around it is black enamel. Before anything else that is measured here: others keep a
// hold of these lists (palpebre.js). Returns the number of the first new corner.
function targhette(g,data){
  const M=g.attributes.finish.array,P=g.attributes.position.array,Q=g.attributes.normal,n=M.length/2,antica=/^[0-5]$/.test(modelOf(data.model??data.id).file)
  const list=[data.plates?.rear,data.plates?.front].map((r,i)=>r?.z>.01?[r,i?-1:1]:null).filter(Boolean)
  if(antica)for(let i=0;i<n;i++){
    const m=M[2*i];if(m!==3&&m!==4&&m!==11&&m!==12&&m!==13)continue
    for(const [r,s] of list){
      const x=Math.abs(P[3*i]),y=Math.abs(P[3*i+1]-r.x),d=s*(r.y-P[3*i+2])
      if(x<r.z+.006&&y<r.w+.006&&d<.03&&d>-.035){M[2*i]=51;M[2*i+1]=235;Q.setXYZ(i,0,.12,.99*s)} // (flat: the old letters on it would still show)
    }
  }
  if(!list.length)return n
  const X=[-.1545,-.075,0,.075,.1545],Y=[-.0785,0,.0785],more=X.length*Y.length*list.length,index=[]
  for(const [k,a] of Object.entries(g.attributes)){
    const w=a.itemSize,A=new a.array.constructor(w*(n+more)),unit=a.normalized?a.array instanceof Int8Array?127:32767:1;A.set(a.array)
    let i=n;for(const [r,s] of list)for(const y of Y)for(const x of X){
      const v=k==='position'?[x,r.x+y,r.y+.0015*s]:k==='normal'?[0,0,s*unit]:k==='finish'?[11,255]:null
      if(v)for(let j=0;j<Math.min(w,v.length);j++)A[w*i+j]=v[j];i++
    }
    g.setAttribute(k,new T.BufferAttribute(A,w,a.normalized))
  }
  if(g.usura){const u=new g.usura.constructor(2*(n+more));u.set(g.usura);g.usura=u}
  list.forEach(([,s],t)=>{const o=n+t*X.length*Y.length;for(let j=0;j<Y.length-1;j++)for(let i=0;i<X.length-1;i++){const a=o+j*X.length+i,b=a+1,c=a+X.length,d=c+1;s>0?index.push(a,b,d,a,d,c):index.push(a,d,b,a,c,d)}})
  const I=g.index.array,K=n+more>65535?Uint32Array:I.constructor,J=new K(I.length+index.length);J.set(I);J.set(index,I.length);g.setIndex(new T.BufferAttribute(J,1))
  return n
}
// Who draws what there: the third number of `faro` is negative on glass, on lamps and on plates, and above zero on all the rest of a body; meshes that know nothing
// of this have a zero. The fourth is zero on the new plates only, first: number of their first corner.
const VETRATA=new Set([1,7,8,9,10,12,13,45,52,55,56,57])
function segna(g,first){
  const F=g.attributes.faro.array,M=g.attributes.finish.array
  for(let i=0;i<M.length/2;i++){F[4*i+2]=i>=first||VETRATA.has(M[2*i])?-Math.max(1,Math.abs(F[4*i+2])):1;if(i>=first)F[4*i+3]=0;else if(!F[4*i+3])F[4*i+3]=1}
}
// The heater of the Corsa's rear window lies on the glass as strips two millimetres wide: from the chase camera less than a pixel, and so a row
// of dashes. They leave the mesh and come back in the glass, each by the share of the pixel it covers (serpentina, below).
function togliFili({attributes:{position,finish},index}){
  const p=position.array,f=finish.array,idx=index.array,seat=new Map(),up=[],find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i}
  const node=i=>{const k=Math.round(p[3*i]*2e4)+','+Math.round(p[3*i+1]*2e4)+','+Math.round(p[3*i+2]*2e4);let s=seat.get(k);if(s===undefined){seat.set(k,s=up.length);up.push(s)}return s}
  const list=[],size=new Map()
  for(let t=0;t<idx.length;t+=3){
    const i=idx[t],y=p[3*i+1],z=p[3*i+2]
    if(f[2*i]!==2||y<.95||y>1.32||z<.5||z>1.6)continue
    const a=find(node(i));for(let k=1;k<3;k++)up[find(node(idx[t+k]))]=a
    list.push(t)
  }
  for(const t of list){
    const s=find(node(idx[t]));let b=size.get(s);if(!b)size.set(s,b=[9,-9,9,-9])
    for(let k=0;k<3;k++){const i=idx[t+k],x=Math.abs(p[3*i]),z=p[3*i+2];b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],z);b[3]=Math.max(b[3],z)}
  }
  for(const t of list){const b=size.get(find(node(idx[t])));if(b[1]<.515&&b[2]>.645&&b[3]<1.475)idx[t+1]=idx[t+2]=idx[t]}
}
// The wiper on an upright tail is a stick of six facets, a finger thick. From the chase camera a facet is thinner than a pixel, and the one that had the
// light of the sky was a row of dashes. With one slope all round, square to the stick, up and back like the glass under it, it is one even dark line.
function tergi({attributes:{position,finish,normal},index}){
  const p=position.array,f=finish.array,idx=index.array,seat=new Map(),up=[],list=[],parts=new Map(),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i}
  const node=i=>{const k=Math.round(p[3*i]*5e3)+','+Math.round(p[3*i+1]*5e3)+','+Math.round(p[3*i+2]*5e3);let s=seat.get(k);if(s===undefined){seat.set(k,s=up.length);up.push(s)}return s}
  for(let t=0;t<idx.length;t+=3){
    const i=idx[t];if(f[2*i]!==2||p[3*i+1]<1||p[3*i+2]<1.9)continue
    const a=find(node(i));for(let k=1;k<3;k++)up[find(node(idx[t+k]))]=a
    list.push(t)
  }
  for(const t of list){const r=find(node(idx[t])),c=parts.get(r);if(c)c.push(t);else parts.set(r,[t])}
  const far=(v,a)=>v.reduce((b,q)=>q.distanceToSquared(a)>b.distanceToSquared(a)?q:b,a)
  for(const c of parts.values()){
    if(c.length!==24)continue
    const own=[...new Set(c.flatMap(t=>[idx[t],idx[t+1],idx[t+2]]))],v=own.map(i=>new T.Vector3().fromArray(p,3*i)),a=far(v,v[0]),b=far(v,a),e=b.clone().sub(a),long=e.length();e.normalize()
    if(long<.2||long>.6||v.some(q=>{const w=q.clone().sub(a);return w.addScaledVector(e,-w.dot(e)).length()>.014}))continue
    const out=new T.Vector3(0,.5,.87);out.addScaledVector(e,-out.dot(e)).normalize()
    for(const i of own)normal.setXYZ(i,out.x,out.y,out.z)
    normal.needsUpdate=true
  }
}
// Where the glass of the right door mirror sits: centre x, y, half width, half
// height. The old packets give it chrome, the coach-built bodies window glass.
function mirrorGlass({attributes:{position,finish,normal}},from,to){
  const p=position.array,f=finish.array,b=[9,-9,9,-9]
  for(let i=0;i<position.count;i++){
    const m=f[2*i],x=p[3*i],y=p[3*i+1],z=p[3*i+2]
    if(m!==1&&m!==5||x<.84||y<.8||z<from||z>to||Math.abs(normal.getZ(i))<.8)continue
    b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],y);b[3]=Math.max(b[3],y)
  }
  const w=(b[1]-b[0])/2,h=(b[3]-b[2])/2
  return w>.02&&w<.25&&h>.015&&h<.3?new T.Vector4((b[0]+b[1])/2,(b[2]+b[3])/2,w,h):new T.Vector4()
}

// The rear window of a fastback: the height and length of its middle, its
// slope and half its run. Upright tailgates are left out: zero.
function rearGlass({attributes:{position,finish,normal}}){
  const p=position.array,f=finish.array,L=[]
  for(let i=0;i<position.count;i++){
    if(f[2*i]!==1||Math.abs(p[3*i])>.1||p[3*i+2]<.3||p[3*i+1]<.8)continue
    const a=Math.atan2(normal.getZ(i),normal.getY(i))
    if(a>.1&&a<.8)L.push([p[3*i+2],p[3*i+1]])
  }
  L.sort((a,b)=>a[0]-b[0])
  const gap=L.findIndex((q,i)=>i&&q[0]-L[i-1][0]>.3)
  if(gap>0)L.length=gap
  if(L.length<6)return new T.Vector4()
  const a=L[0],b=L[L.length-1],run=Math.hypot(b[0]-a[0],b[1]-a[1])
  return run<.35?new T.Vector4():new T.Vector4((a[1]+b[1])/2,(a[0]+b[0])/2,Math.atan2(a[1]-b[1],b[0]-a[0]),run/2)
}

// Add the lamp attribute to the shared vertex program, ahead of the point
// where aero.js and flex.js rewrite it.
// The light game keeps the drawings of the liveries out of the paint that all cars share: they are a quarter of its length, and Apple's
// compiler counts. A car that wears one gets the longer program, and keeps it.
export const livree={bare:false,ready:true,list:new Set(),wait:new Set(), // (list: who wears one. wait: who will, as soon as its program is there, poi.js)
  open(){this.ready=true;const cars=[...this.wait];this.wait.clear();for(const c of cars)livrea(c)},
  // Refused after all (guardia.js): plain paint for all of them, or the car would have no body
  off(){this.bare=true;for(const m of this.list){delete m.defines.LIVREA;m.needsUpdate=true}this.list.clear();for(const c of this.cars)vestiti(c,false);this.cars.clear()},
  cars:new Set()} // (cars: strong Macs, where the drawing has a mesh of its own, veli.js)
export function livrea(car){
  const p=car.params,m=car.material,d=p?.disegno?.value,on=p?.coachFinish?.value.x>.5||p?.paintTwo?.value.w>.5||d&&(d[0].x>.5||d[0].y>-.5)
  if(car.vele){
    const any=!!on||p.plateInfo.value.y>.5 // (the stripe and the letters of the State Police are a drawing too)
    if(any&&!livree.bare&&!livree.ready)livree.wait.add(car);else livree.wait.delete(car)
    const now=any&&!livree.bare&&livree.ready
    if(now!==p.vestito.value>0){vestiti(car,now);now?livree.cars.add(car):livree.cars.delete(car)}
    return
  }
  if(livree.bare||!lite||!m?.defines||m.defines.LIVREA||!on)return
  if(!livree.ready){livree.wait.add(car);return}
  m.defines.LIVREA=1;m.needsUpdate=true;livree.list.add(m)
}
// FERMO: the place of a corner on the sound car, which is what every question below is about. (The dents used to be asked: a hit from behind hid one corner of
// a triangle and not its neighbour, and since hidden corners went to the middle of the picture, a thread ran from that car to the one in the middle, the
// player's.) NASCOSTO: hidden corners all go to one point inside the car, so that nothing is left of a hidden triangle, and nothing long of any other.
// The air between car and eye only adds and takes (aerial() in light.js): two numbers say it all, and over the length of a car they hardly change. So a strong Mac
// reckons them at the corners of the body. That takes five thousand letters out of every program of the paint, and Apple's compiler gives up on long ones.
export const ariaDi=lib=>rich&&lib?lib.replaceAll('gl_FragCoord','vec4(.5,.5,0.,.02)')+'\n#define ARIA 1\nvarying vec3 vAir,vVia;\n':''
export const coachVertex=source=>source
  .replace('attribute vec2 finish;',`attribute vec2 finish;\nattribute vec4 faro;\nvarying vec4 vFaro;\nuniform vec4 wheelFinish;${rich?'\nuniform float vestito;':''}
#ifndef FERMO
#define FERMO position
#endif
#define NASCOSTO projectionMatrix*(modelViewMatrix*vec4(0.,.55,1.4,1.))
float fuori=0.;`)
  .replace('vLocal=position;','vLocal=position;vFaro=faro;')
  // The packets carry the cast script of an earlier marque on the tail band.
  // Drop it here: the packets, and the hashes other modules keep of them,
  // stay as they are.
  .replace(/(gl_Position=projectionMatrix[^;]*;)/,`$1
  vec3 fermo=FERMO;
  ${rich?`#if !defined(VETRI)&&!defined(LIVREA)
  if(faro.z<0.||vestito>.5&&faro.z>0.&&(finish.x==0.||finish.x==2.||finish.x==18.))fuori=1.;
  #endif
  if(faro.w>0.){`:''}
  if(finish.x==11.&&wheelFinish.w<2.5&&fermo.z>1.6&&abs(fermo.x)<.32&&fermo.y>(wheelFinish.w<1.5?.62:.655))fuori=1.;
  // The coach-built bodies carry a wide European plate on a black holder. The
  // New York plate is painted on the holder; the wide one only stuck out.
  if((finish.x==11.||finish.x==12.)&&fermo.y<1.4&&(wheelFinish.w>8.5||wheelFinish.w>2.5&&wheelFinish.w<5.5))fuori=1.;
  ${rich?'}':''}
  if(fuori>.5)gl_Position=NASCOSTO;
  if(finish.x==6.&&vWheel.x>.004)gl_Position+=projectionMatrix*(modelViewMatrix*vec4(normal*(max(0.,faro.z)*.01613*smoothstep(.004,.05,vWheel.x)),0.)); // (the gaps between the blocks of a tyre close as it turns, so that its outline does not flicker: pneumatici.js)
  // The two pickups share one bed rail; the narrower body wore it like a wire
  // stretched across the tail.
  if(finish.x==2.&&fermo.y>1.395&&fermo.z>1.2&&(wheelFinish.w==11.||wheelFinish.w==4.))
    gl_Position+=projectionMatrix*viewMatrix*modelMatrix*vec4((wheelFinish.w==11.?-.05:-.022)*fermo.x,0.,0.,0.);
  #ifdef ARIA
  vAir=aerial(vec3(0.),vWorld);vVia=aerial(vec3(1.),vWorld)-vAir;
  #endif`)

export function coachUniforms(params,data,common){
  params.targhe={value:letters()}
  Object.assign(params,riflesso)
  // 0 parked and dark, 1 lamps on demand, 2 running lights always lit.
  params.acceso={value:data.lite?1:2}
  params.vestito={value:0} // (1: another mesh draws the painted sheet, veli.js)
  params.leaves={value:0}
  params.dusty={value:0}
  params.specchi={value:data.specchi??new T.Vector4()}
  params.lunotto={value:data.lunotto??new T.Vector4()}
  // The gaps between the panels; the full bodies have them cut into the sheet
  // and need only the last entry, the place of the seats.
  // An order from the garage (Motor.setOrder); -1 and 0 leave the car as it is.
  params.paintTwo={value:new T.Vector4(0,0,0,0)};params.paintMix={value:new T.Vector4(modelOf(data.model??data.id).flake??-1,0,modelOf(data.model??data.id).sheen??-1,0)};params.paintFlip={value:new T.Vector3()}
  params.disegno={value:emptyOrder().map(v=>new T.Vector4(...v))};params.targa={value:emptyPlate().map(v=>new T.Vector4(...v))}
  params.wheelRGB={value:new T.Vector4(0,0,0,-1)};params.caliperRGB={value:new T.Vector4(0,0,0,0)}
  params.lacca={value:new T.Vector4()};params.glassTint={value:new T.Vector4(-1,-1,-1,0)};params.sporco={value:0};params.strada={value:data.lite?.6:0}
  params.fughe={value:(data.via?disegnate:confini)(modelOf(data.model??data.id).file).map((v,i)=>new T.Vector4(...data.via||i===7||i===2||i===3?v:[0,0,0,0]))}
  params.chiguida={value:new T.Vector4(...testa(data.model??data.id,confini(modelOf(data.model??data.id).file)[7],data.lite))}
  if(!data.lite){
    // Until the car has a map of its own, any comparison texture will do: an
    // empty one is no depth texture and the driver drops the whole draw.
    params.sagomaMap=common.sagomaMap??common.shadeFar
    params.sagomaVP=common.sagomaVP??{value:new T.Matrix4()}
    params.sagomaOn=common.sagomaOn??{value:0}
  }
}

// The bonnet and wings from the driver's seat, for the cabin's shader: the
// same lacquer without what only shows from outside (lamps, letters, leaves).
export const cofano=/*glsl*/`
  uniform vec3 probeAt[6],roadUp;
  #ifdef RICCO
  uniform float misura;
  // From the seat: where the thing stands by now that a face of the cube showed in this direction when it was taken (specchio.js).
  vec3 scorre(vec3 R){
    if(misura<.5)return R;
    vec3 a=abs(R);
    int k=a.x>max(a.y,a.z)?(R.x>0.?0:1):a.y>a.z?(R.y>0.?2:3):(R.z>0.?4:5);
    return R+(playerPos+roadUp*1.224-probeAt[k])*.035714*sqrt(sqrt(max(textureLod(probe,R,log2(float(textureSize(probe,0).x))-4.).a,0.)));
  }
  #endif
  float lobo(float nh,float nv,float nl,float a){
    float a2=a*a,d=(nh*a2-nh)*nh+1.;
    return a2/(3.14159265*d*d)*.5/max(mix(2.*nl*nv,nl+nv,a),.05);
  }
  vec3 cofano(vec3 P,vec3 V,vec3 N,vec3 paint,float shade,float open,float turn){
    vec3 R=reflect(-V,N),H=normalize(V+sun),a=abs(R);
    float nv=max(dot(N,V),.001),nl=max(0.,dot(N,sun)),nh=sat(dot(N,H)),top=log2(float(textureSize(probe,0).x));
    float climb=dot(R,roadUp),wall=abs(dot(R,vec3(-playerDir.z,0.,playerDir.x)))*.105*(1.-smoothstep(.25,.75,climb));
    int face=a.x>max(a.y,a.z)?(R.x>0.?0:1):a.y>a.z?(R.y>0.?2:3):(R.z>0.?4:5);
    vec3 from=P-probeAt[face];
    #ifdef RICCO
    if(misura>.5)wall=.035714*sqrt(sqrt(max(textureLod(probe,R,top-3.).a,0.))); // (presso() of specchio.js: how far away it is)
    from*=min(1.,16./max(length(from),.01))*max(max(0.,-climb)/max(.05,dot(P-playerPos,roadUp)),wall);
    #else
    from*=min(1.,5./max(length(from),.01))*max(max(0.,-climb)/max(.05,dot(P-playerPos,roadUp)),wall);
    #endif
    vec3 env=min(textureLod(probe,R+from,max(0.,log2(max(turn,1.e-5))+top-1.6)).rgb,vec3(9.));
    #ifdef RICCO
    vec3 soft=min(textureLod(probe,scorre(normalize(mix(N,R,.72))),top-2.6).rgb,vec3(9.));
    #else
    vec3 soft=min(textureLod(probe,normalize(mix(N,R,.72)),top-2.6).rgb,vec3(9.));
    #endif
    // (The flakes of a dark colour take little from a gray sky, all from the sun: with the whole of both a dark green bonnet looked like mint in snow.)
    float chiaro=smoothstep(.2,.62,max(paint.r,max(paint.g,paint.b))),mica=mix(.88,.22,chiaro),e=1.-nv,F=.04+.96*e*e*e*e*e;
    vec3 beam=keyLight*(shade*3.14159265*(1.-rainCloud))*nl;
    vec3 coat=paint*mix(1.,.46,mica)*(ambientLight(N,P)*open+keyLight*nl*shade)
      +(pow(paint,vec3(.76))*1.2+.012)*mica*mix(1.12,.5,e*e)*(soft*open*mix(.22,1.05,chiaro)+beam*.42*lobo(nh,nv,nl,.38));
    // (Seen from the seat, sun and eye both graze the door: less light gets
    // through the lacquer to the flakes, and more of them lie askew.)
    float g=1.-sat(dot(V,H)),Fs=.04+.96*g*g*g*g*g;
    return coat*(1.-F)*.96+env*F*open+beam*Fs*(lobo(nh,nv,nl,.032)*.9+lobo(nh,nv,nl,.15)*.05);
  }
`

// Behind crumpled glass, in the longest program of a strong Mac, the driver goes without ears, folds in his jacket, thumbs and belt.
const chiSiede=['if(fine_){','if(fine_&&arto(','if(fine_&&n.z<0.){','if(panno&&fine_){'].reduce((t,a)=>{
  const i=t.indexOf(a);if(i<0)return t
  let j=t.indexOf('{',i),k=0;for(;j<t.length;j++)if(t[j]==='{')k++;else if(t[j]==='}'&&!--k)break
  return t.slice(0,i)+'\n#if !defined(COACH_SKIN)||!defined(RICCO)\n'+t.slice(i,j+1)+'\n#endif\n'+t.slice(j+1)
},personaGLSL)
export const coachFragment=/*glsl*/`
${luceGLSL}${autoGLSL}${liveryShader}
uniform vec3 paintRGB,tunnelHue;
uniform float odometer,damp,rain;
uniform sampler2D beads,botany;
uniform samplerCube probe;
uniform float brake,lamps,interiorShade,reverse;
// Parked State Police light bar, and 1 for a car at rest (snow settles).
uniform float beacon,rest;
uniform float acceso,leaves,dusty;
uniform vec4 specchi,lunotto;
// Where each face of the cube was taken, and the road's own normal.
uniform vec3 probeAt[6],roadUp;
// The garage's order: second colour (w where), flake pearl sheen (-1 as the paint
// has it), what a pearl turns to, calipers (w on), glass (side, rear, screen).
uniform vec4 paintTwo,paintMix,caliperRGB,glassTint,wheelRGB;
uniform float timedRun;
uniform vec4 chiguida; // whoever drives: middle of the head, and what is on it (testa() in fleet.js)
uniform vec3 paintFlip;
uniform float sporco,strada;
${specchioGLSL}
uniform float surfaceTag;
#ifdef LITE
uniform vec4 mirrorLamps;
uniform mat4 modelMatrix;
#else
uniform vec4 coatState;
uniform vec3 sillState;
#endif
varying vec3 vLocal,vWorld,vNormal,vFace;
varying vec2 vFinish;
varying vec4 vFaro;
#ifdef RICCO
varying vec3 vAir,vVia; // (what the air adds and what it lets through, from the corners: ariaDi above. Whatever follows here and calls aerial() gets these)
#define aerial(c,P) ((c)*vVia+vAir)
#endif
${rollingFragment}
#if defined(RICCO)&&(defined(VETRI)||defined(LIVREA)||defined(COACH_SKIN))
// Glass, sheet with a drawing and a wreck never have a wheel among them: what each question about wheels would do for one falls away here.
#define vWheel vec3(-1.,0.,0.)
#endif
uniform vec4 disegno[11]; // the order (livery.js): the cabin reads its leather too
${chiSiede}
${cabin}
${lettering}
${fugheGLSL}
${abitacoloGLSL}
${officinaShader.replace('uniform vec4 disegno[11];','')}
float pow5(float t){float q=t*t;return q*q*t;}
float lumen(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float ggx(float nh,float a){float a2=a*a,d=(nh*a2-nh)*nh+1.;return a2/(3.14159265*d*d);}
float smithV(float nv,float nl,float a){return .5/max(mix(2.*nl*nv,nl+nv,a),.05);}
vec3 envSplit(vec3 F0,float rough,float nv){
  vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
  float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;
  vec2 ab=vec2(-1.04,1.04)*a+r.zw;
  return F0*ab.x+ab.y;
}
// The inside of an exhaust pipe: no snow and no salt gets in there, it is black and warm.
bool canna(int m){float x=abs(vLocal.x);return m==19||m==3&&x>.4&&x<.68&&(vLocal.z>2.1&&vLocal.y<.265||vLocal.z>2.32&&(vLocal.y<.32||vLocal.y>.395));}
// Linear reflectance, roughness and metalness of each tagged material.
// Metals keep their mirror colour in base.
// (colour, roughness)
const vec4 FINITURE[21]=vec4[21](vec4(.05,.05,.05,.5),vec4(.012,.015,.018,.03),vec4(.009,.0095,.011,.07),vec4(.02,.0205,.022,.55),vec4(.5,.51,.53,.3),vec4(.6,.612,.625,.05),vec4(.0175,.0178,.0182,.82),
  vec4(.16,.004,.004,.08),vec4(.2,.008,.007,.1),vec4(.2,.008,.007,.1),vec4(.3,.31,.32,.12),vec4(.7,.72,.73,.4),vec4(.01,.08,.32,.4),vec4(.4,.115,.005,.12), // (13 brighter, the sun burns it to white on film)
  vec4(.02,.021,.024,.16),vec4(.2,.21,.225,.32),vec4(.42,.012,.006,.22),vec4(.36,.35,.335,.34),vec4(.0225,.0228,.0235,.62),vec4(.008,.009,.01,.6),vec4(.13,.1,.066,.7));
vec3 finishColor(int m,out float rough,out float metal){
  vec4 f=FINITURE[m>0&&m<21?m:0];
  rough=m==0?.05:f.a;metal=float(m==4||m==5||m==15||m==17);
  #if !defined(COACH_SKIN)&&!(defined(RICCO)&&defined(VETRI)) // (wheels never wear crumpled sheet, nor are they of glass)
  if(m==15&&vWheel.x>=0.&&coachFinish.z>.5)return pow(forgedRim(coachFinish.z),vec3(1.35));
  #endif
  return m==0?paintRGB:m==16&&caliperRGB.w>.5?pow(caliperRGB.rgb,vec3(2.2)):f.rgb;
}
float cubeTop;
vec3 dPx,dPy; // the surface from pixel to pixel, in metres
// Four lookups three quarters of a texel out melt a coarse octave's cells.
vec3 fuso(vec3 d,float lod){
  vec3 b=abs(d);
  float far=max(b.x,max(b.y,b.z)),t=1.5*far*exp2(lod-cubeTop);
  vec3 way=step(vec3(far),b),u=way.yzx*t,v=way.zxy*t;
  return .25*(textureLod(probe,d+u+.4*v,lod).rgb+textureLod(probe,d-u-.4*v,lod).rgb
    +textureLod(probe,d+v-.4*u,lod).rgb+textureLod(probe,d-v+.4*u,lod).rgb);
}
#ifndef LITE
uniform sampler2DShadow sagomaMap;
uniform mat4 sagomaVP;
uniform float sagomaOn;
#endif
// What a ray leaving the car sees. The cube is one point above the middle of
// the car, taken a face at a time: shift the lookup to the ray's own start by
// the inverse distance of what it meets. First guess at that: the pavement
// below, the trunks and crowns some ten metres to either side, the sky at
// infinity. giu: the pavement alone.
float stima(float h,vec3 R,out float giu){
  float climb=dot(R,roadUp);
  giu=max(0.,-climb)/max(h,.05);
  return max(giu,abs(dot(R,vec3(-playerDir.z,0.,playerDir.x)))*.105*(1.-smoothstep(.25,.75,climb)));
}
// The pavement at the car's own feet lies in its shadow.
float piedi(vec3 R,float k){
  vec3 g=vWheel.x<0.?vLocal+(vec4(R,0.)*modelMatrix).xyz/k:vec3(1.2,0.,1.6);
  float s=mix(.14,1.,smoothstep(0.,1.05,length(max(abs(g.xz)-vec2(.62,1.8),0.))));
  #ifdef RICCO
  // Beside a wall as high as a car the ground sees half of the sky, a stride farther on nearly all of it. (Without that the yellow line
  // shone out of the hollow of a wet door as if the car were not there.)
  float w=max(abs(g.x)-.93,0.);s*=mix(.5+.5*w/sqrt(w*w+1.44),1.,smoothstep(2.4,3.6,abs(g.z)));
  #endif
  return s;
}
// Rough coats and flake: a wide cone of it, the guess will do.
vec3 mondo(vec3 P,float h,vec3 R,float lod){
  float giu,k=stima(h,R,giu);
  #ifdef RICCO
  if(misura>.5){
    vec3 d=incontroLargo(P,R,giu,dot(R,roadUp),k),e=min(max(textureLod(probe,d,lod).rgb,vec3(0.)),vec3(9.));
    return giu>0.?e*mix(1.,piedi(R,max(k,1.e-3)),smoothstep(.55,.95,k/max(giu,1.e-4))):e;
  }
  #endif
  #ifdef LITE
    vec3 from=roadUp*(h-1.224);
  #else
    vec3 from=P-probeAt[lato(R)];
    // A face can be a few frames old; never follow one that is far behind.
    from*=min(1.,5./max(length(from),.01));
  #endif
  vec3 c=min(max(textureLod(probe,R+from*k,lod).rgb,vec3(0.)),vec3(9.));
  return giu>=k&&k>0.?c*piedi(R,k):c;
}
// Lacquer, glass, chrome: each ray is followed to the thing it meets, so that
// trunks, rails, the line along the road and the edge of the wood stand on
// the panel in their place, and sharp. Rx,Ry: how the ray turns from pixel to
// pixel; blur: octaves of softness that dust or satin give it.
vec3 nitida(vec3 P,float h,vec3 R,float blur,vec3 Rx,vec3 Ry){
  float giu,k=stima(h,R,giu);
  float dritto=max(length(Rx),length(Ry))*.5*exp2(cubeTop);
  #ifdef LITE
    if(misura<.5||distance(P,probeAt[5])>60.)return mondo(P,h,R,max(blur,log2(max(dritto,1.))));
    vec3 d=incontro(P,R,giu,dot(R,roadUp),k);
  #else
    if(misura<.5){
      // The coarse cube of the lower presets: keep its texels out of the doors.
      vec3 from=P-probeAt[lato(R)];from*=min(1.,5./max(length(from),.01));
      float lod=max(max(blur,log2(max(dritto,1.))),(cubeTop-6.2)*smoothstep(0.,.25,2.*giu-k));
      vec3 c=min(max(lod<1.2?fuso(R+from*k,lod):textureLod(probe,R+from*k,lod).rgb,vec3(0.)),vec3(9.));
      return giu>=k&&k>0.?c*piedi(R,k):c;
    }
    vec3 d=incontro(P,R,giu,dot(R,roadUp),k);
  #endif
  vec3 a=abs(d),gx=dPx*k+Rx,gy=dPy*k+Ry;
  float tex=.5*exp2(cubeTop)/max(a.x,max(a.y,a.z)),big=tex*max(length(gx),length(gy));
  #if defined(COACH_SKIN)&&defined(RICCO)
  vec3 c=blur>0.?fuso(d,max(blur,log2(max(big,1.)))):textureGrad(probe,d,gx,gy).rgb;
  #else
  vec3 c=blur>0.?fuso(d,max(blur,log2(max(big,1.)))):big<1.2?nitido(d):textureGrad(probe,d,gx,gy).rgb;
  #endif
  c=min(max(c,vec3(0.)),vec3(9.));
  if(giu>0.&&k>.75*giu)c*=piedi(R,k);
  return c;
}
// Tree shadows on a polished surface. The road's filter turns its samples in
// blocks of a few centimetres: lost in asphalt, a zigzag on lacquer. And a car
// at speed is half a metre further on before a shutter has closed: under
// trees a glint swells and dies away, it does not blink. So twelve lookups lie
// along that way, spread over the sun's own penumbra under a crown; ridge,
// clouds and the rest are asked once.
uniform float scia;
#if defined(LITE)&&defined(RULLO)
// The shadow of the player's car on itself and on the cars beside it: hose on flank, mirror on door, cab on bonnet. Green in the car's picture from the sun
// (lumi.js) is how near to the sun its first part stands, 20 m less the depth. (Red, its lowest part, is for the ground: asked for the car's own sheets
// it only drew teeth where the light grazes them.) Nine places, weighted, make a smooth edge of steps of eight millimetres.
float propria(vec3 P,vec3 N,float nl){
  if(autoOn<.01)return 1.;
  #ifdef COACH_SKIN
  P=(modelMatrix*vec4(vLocal,1.)).xyz; // (in the picture stands the sheet as it was. Asked where it lies now, a dented wing was in its own shade, with saw teeth)
  #endif
  vec3 s=(autoVP*vec4(P+N*.012,1.)).xyz;
  if(min(min(s.x,s.y),min(1.-s.x,1.-s.y))<.004)return 1.;
  // (the flatter the light, the more the sheet itself rises from one place to the next)
  float soglia=20.-s.z+.022+min(.2,.013*sqrt(1.-nl*nl)/max(nl,.05)),sum=0.;
  vec2 g=s.xy*768.,c=floor(g),f=g-c-.5,w0=.5*(.5-f)*(.5-f),w1=.75-f*f,w2=.5*(.5+f)*(.5+f);
  for(int i=0;i<9;i++){
    int x=i%3,y=i/3;
    sum+=(x==0?w0.x:x==1?w1.x:w2.x)*(y==0?w0.y:y==1?w1.y:w2.y)*step(soglia,texelFetch(terrainLightMap,ivec3(ivec2(c)+ivec2(x,y)-1,int(autoSpot.z+.5)),0).g);
  }
  return 1.-autoOn*sum;
}
#endif
float bodyLight(vec3 P,vec3 N){
  shadeLite=true;
  #if defined(LITE)&&defined(RULLO)
    leanOn(N);
    float nl=max(dot(N,sun),0.),s;
    vec3 p=P+N*clamp(118.*shadePixel,.03,.06)+sun*.03;shadeAt=p;
    s=mappe(p);
    #ifdef RICCO
    // The sun is half a degree wide: what a crown fifteen metres off throws on a door has edges as wide as a hand. One look at the map showed its texels instead, stairs of
    // blocks. So seven looks, one in the middle and six round it, square to the ray.
    if(gl_FragCoord.w>.035){
      vec3 a=normalize(cross(sun,vec3(.31,.94,.12)))*.07,b=cross(sun,a);
      for(int i=0;i<6;i++){float k=1.0472*float(i);s+=mappe(p+a*cos(k)+b*sin(k));}
      s*=.142857;
    }
    #endif
    s*=smoothstep(0.,.14,nl);
    return s>.002?s*ridgeSun(p)*propria(P,N,nl)*cloudShade(p)*(1.-under*.993):0.;
  #elif defined(LITE)
    return surfaceLight(P,N); // (traffic of the full game)
  #else
    vec3 p=P+N*.036+sun*.034,a=normalize(cross(sun,vec3(.31,.94,.12))),b=cross(sun,a);
    vec3 s=(shadeVP*vec4(p,1.)).xyz*.5+.5,l=(shadeLastVP*vec4(p,1.)).xyz*.5+.5;
    float w=nearShare(s),sum=0.,all=0.;
    if(w>0.){
      mat3 M=mat3(shadeVP)*.5,L=mat3(shadeLastVP)*.5;
      // Even and odd columns take twelve places each, main() joins the two.
      // (Noise from pixel to pixel stayed on the paint as a chequered veil:
      // the picture's own resolve leaves the moving car alone.)
      float pari=passId<.5?mod(floor(gl_FragCoord.x),2.):.5,dado=fract(.25+.5*pari+shadeSpin);
      for(int i=0;i<12;i++){
        float k=float(i),t=(k+dado)/12.-.5,g=cos(3.14159*t);k+=12.*pari;
        vec3 o=(a*cos(k*2.39996)+b*sin(k*2.39996))*.085*sqrt(fract(k*.618+.2))+playerDir*((t-.25)*scia-.06); // the same stretch of road as sunGlide()
        float v=texture(shadeDepth,s+M*o+vec3(shadeRoll,0.));
        if(shadeHistory>0.)v=mix(v,texture(shadeLast,l+L*o),shadeHistory);
        g*=g;sum+=v*g;all+=g;
      }
      sum=mix(.06,1.,sum/all); // autumn leaves are thin
      if(shadeHistory>0.)w=mix(w,nearShare(l),shadeHistory);
    }
    float sunlit=mix(1.,sum,w);
    if(shadeFarPixel>0.)sunlit=oltre(sunlit,w,s.z,p);
    if(sunlit<.002)return 0.;
    // The body's shadow on itself comes from sagoma.js wherever that runs.
    if(sagomaOn<.5)sunlit*=autoShade(p);
    return sunlit*ridgeSun(p)*cloudShade(p)*(1.-under*.993);
  #endif
}
// What sees the sun is a hundred times whiter than white. Bend it over at a
// few times white before the shade falls on it, or one sunbeam in a hundred
// would still burn out the picture, and no glint could ever fade.
vec3 lampo(vec3 c,float top){return c/(1.+max(c.r,max(c.g,c.b))/top);}
#if defined(VETRI)||!defined(LEGGERO)
// The sun in a pane, half a degree wide. (Bent over at four times white the lobe of a duller glass lay on it as a flat disc of eight degrees: a white patch as large as
// a head, square where the frame cut it.) t: how far the sheet is from throwing the sun into the eye. Where the pane bends within a pixel the point grows dimmer and wider.
// What the film of dust spreads round it stays a veil, however flat one looks along the pane.
vec3 soleVetro(vec3 raggio,vec3 N,vec3 H,float nv,float nl,float F,float bend,float top){
  float c=max(dot(N,H),.2),w=8.e-6+min(.03,.35*bend);vec3 t=(H-N*c)/c;
  vec3 e=raggio*(nl*2.*F*smithV(nv,nl,.03));
  return lampo(e*(exp(-min(dot(t,t)/w,40.))/(3.14159265*w)),top)+lampo(e*(.012*ggx(c,.13)),.16);
}
#endif
#if defined(RICCO)||!defined(LEGGERO)
// Brushed metal: along its lines a thing is mirrored as on satin, across them it is drawn out to a streak. Five looks, tilted across the lines.
vec3 spazzolata(vec3 P,float h,vec3 V,vec3 N,vec3 T){
  vec3 B=cross(N,T),s=vec3(0.);
  // (Each look as wide as the step to the next one, or five trees stand side by side where there is one.)
  for(int i=-2;i<3;i++){float t=.09*float(i);s+=(i==0?.3:abs(i)==1?.23:.12)*mondo(P,h,reflect(-V,safeNorm(N+t*B)),cubeTop-3.1);}
  return s;
}
#endif
// What a reflecting sheet gets from the lamps of the player's car, whose driver stands beside them.
uniform float lampsOn;
float fari_(vec3 P){vec3 q=P-playerPos;float d=max(length(q),.1),c=dot(q,playerDir)/d;return lampsOn*4.*smoothstep(.9,.985,c)*smoothstep(3.,6.,d)*exp(-.012*d);}
#ifndef LITE
// The car's own shadow on itself (src/sagoma.js): wing on deck, mirrors on
// doors, body on wheels. The map rides with the car.
float ownShade(vec3 P,vec3 N){
  if(sagomaOn<.5)return 1.;
  vec3 s=(sagomaVP*vec4(P+N*.011+sun*.012,1.)).xyz*.5+.5;
  if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.))))return 1.;
  vec2 t=vec2(1./${lite?apparecchio.maps[1]:1024}.);
  return .25*(texture(sagomaMap,s+vec3(.75*t.x,.35*t.y,0.))+texture(sagomaMap,s-vec3(.75*t.x,.35*t.y,0.))
    +texture(sagomaMap,s+vec3(-.35*t.x,.75*t.y,0.))+texture(sagomaMap,s-vec3(-.35*t.x,.75*t.y,0.)));
}
#endif
// What wears the second colour of a two-tone order: 1 roof and pillars, 2 below
// the waist, 3 bonnet, 4 bonnet, roof and boot lid, 5 sills and bumper feet.
float divisa(vec3 p,vec3 n,float px){
  int k=int(paintTwo.w+.5);
  float vita=fughe[7].x>0.?fughe[7].x:wheelFinish.w<2.5?.9:1.05,w=max(.6*px,.0005);
  if(k==2)return 1.-smoothstep(-w,w,p.y-vita+.25-.05*p.z);
  if(k==5)return 1.-smoothstep(-w,w,p.y-.37-.035*p.z);
  float tetto=smoothstep(-w,w,p.y-vita-.055);
  if(k==1)return tetto;
  vec4 C=fughe[2],L=fughe[3];
  if(C.w<=0.)C=vec4(.56,.5,-.78,.64);
  if(L.x<=0.)L=vec4(.62,.7,1.3,0.);
  float cofano=smoothstep(-w,w,mix(C.w,C.y,sat((C.z-p.z)/1.3))-abs(p.x))*smoothstep(-w,w,C.z-p.z)*smoothstep(-w,w,p.y-C.x)*smoothstep(.3,.34,n.y);
  if(k==3)return cofano;
  float baule=smoothstep(-w,w,L.x-abs(p.x))*(L.z>0.?smoothstep(-w,w,p.z-L.z):step(1.2,p.z))*smoothstep(-w,w,p.y-L.y);
  return max(max(tetto,cofano),baule);
}
vec3 hash33(vec2 p){
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yxz+33.33);
  return fract((q.xxy+q.yzz)*q.zyx);
}
#ifndef LITE
// Aluminium platelets, each tilted its own way: pinpoints that light up one
// by one around the sun's image. The cell follows the pixel in octaves, so
// the glitter keeps its size on screen and never aliases into noise.
float platelets(vec2 uv,float px,vec3 N,vec3 T,vec3 B,vec3 H){
  float l=log2(max(px*1.35,.00035)/.00035),k=floor(l),g=0.;
  for(int i=0;i<2;i++){
    vec2 q=uv/(.00035*exp2(k+float(i)));
    vec3 h=hash33(floor(q)+(k+float(i))*19.);
    float a=dot(normalize(N+((h.x-.5)*T+(h.y-.5)*B)*.95),H);
    g+=(i==0?1.-l+k:l-k)*smoothstep(.9982,.99985,a)*(.35+h.z)*(1.-smoothstep(.25,.52,length(fract(q)-.5)));
  }
  return g;
}
#endif
// Water on the body: beads that sit, and runs that trickle down whatever is
// steep. q in metres, y downhill. Returns the slope of the water's own face
// (-1..1 from rim to rim), how much of the pixel it covers, and in w where a run
// has washed the skin behind it; what is smaller than a pixel is drawn a pixel
// wide and fainter, so nothing flickers.
vec4 acquaViva(vec2 q,float px,float amount,float steep){
  vec4 w=vec4(0.);
  float wiped=0.;
  // One run to a strip: the path wanders, uphill it thins and breaks into
  // beads, below it ends in a heavy head that creeps down in fits and starts.
  float id=floor(q.x/.038);
  vec3 h=hash33(vec2(id,7.3));
  float len=.16+.42*h.y,k=(q.y+3.*h.x-clock*(.006+.05*h.z*h.z)-.02*sin(clock*1.7+9.*h.x))/len,seg=floor(k),f=k-seg;
  vec3 g=hash33(vec2(id*1.7+3.1,seg));
  // One strip in three runs, and off its middle: evenly spaced they read as
  // scratches.
  if(g.x<.38*amount*steep){
    float path=(g.y-.5)*.018+.0045*sin(q.y*17.+6.3*g.z)+.0018*sin(q.y*53.+6.3*g.y);
    float r=.0011+.0015*f+.0019*exp(-(1.-f)*len/.007);
    r*=mix(smoothstep(-.35,.4,sin(q.y*330.+40.*g.y)),1.,smoothstep(.25,.6,f))*sqrt(sat((1.-f)*len/.0022));
    float v=max(r,.62*px),off=q.x-(id+.5)*.038-path,x=off/v;
    float cover=smoothstep(1.+.45*px/v,1.-.45*px/v,abs(x))*r/v*smoothstep(0.,.12,f)*(.3+.7*f*f);
    if(cover>w.z)w.xyz=vec3(clamp(x,-1.,1.),mix(.15,1.,exp(-(1.-f)*len/.004)),cover);
    // It has swept up every bead in its way.
    wiped=(1.-smoothstep(.0045,.0085,abs(off)))*smoothstep(0.,.08,f);
  }
  // Beads of two families: a crowd of small ones, and here and there one that
  // has eaten its neighbours, no longer quite round.
  for(int i=0;i<2;i++){
    float big=float(i),cell=mix(.0165,.041,big);
    vec2 c=floor(q/cell);
    vec3 b=hash33(c+31.7+57.*big);
    if(b.z>=mix(.2+.65*amount,.5*amount,big))continue;
    float r=mix(.0009+.0027*b.x*b.x,.003+.0033*b.x*b.x,big)*(1.25-.35*steep),v=max(r,.62*px);
    vec2 d=(q-(c+.5)*cell-(vec2(b.y,fract(b.z*17.3))-.5)*max(0.,cell-2.3*v))/v;
    d.y*=mix(1.,.84,big);
    float l=length(d)*(1.+big*.09*sin(3.*atan(d.y,d.x)+40.*b.y));
    float cover=smoothstep(1.+.45*px/v,1.-.45*px/v,l)*sq(r/v)*(1.-wiped);
    if(cover>w.z)w.xyz=vec3(d,cover);
  }
  w.w=wiped;
  return w;
}
// One maple leaf, tip up, in -1..1: x how far inside its outline, y how far
// from a vein. Five lobes that flare into a tooth on each side before the tip.
vec2 maple(vec2 q){
  q.y+=.3;
  float stem=min(.02-abs(q.x+.12*q.y*q.y),min(q.y+.66,.05-q.y));
  float d=.36-length((q-vec2(0.,.2))*vec2(.9,1.)),rib=1.;
  q.x=abs(q.x);
  for(int i=0;i<3;i++){
    float a=i==0?0.:i==1?.84:1.78,L=i==0?1.2:i==1?1.02:.62;
    vec2 e=vec2(sin(a),cos(a));
    float x=dot(q,e)/L,y=abs(q.x*e.y-q.y*e.x)/L;
    // Out to the shoulder teeth, in to the neck of the tip, out again, point.
    float w=x<.56?mix(.19,.27,smoothstep(.2,.56,x)):x<.74?mix(.27,.11,smoothstep(.56,.66,x))+.035*smoothstep(.66,.74,x):.145*(1.-x)/.26;
    if(x>0.&&x<1.){d=max(d,(w-y)*L);rib=min(rib,y*L);}
  }
  return vec2(max(d,stem),rib);
}
// Leaves that came down on a car: one candidate to a cell, turned, sized and
// tinted per cell. shaded: the thin shadow at the foot of the leaf.
vec4 fallen(vec2 uv,float pixel,float amount,out float shaded){
  shaded=0.;
  vec2 id=floor(uv/.37),f=uv/.37-id;
  float r=hash21(id+plateInfo.x*.0137);
  if(r>amount)return vec4(0.);
  float a=6.2832*hash21(id+4.1),size=.042+.026*hash21(id+6.2);
  mat2 turn=mat2(cos(a),-sin(a),sin(a),cos(a));
  vec2 q=turn*(f-.3-.4*vec2(hash21(id+1.7),hash21(id+8.3)))*(.37/size);
  if(max(abs(q.x),abs(q.y))>1.15)return vec4(0.);
  // A dry leaf curls: its lobes foreshorten, no two alike.
  q*=1.+.12*vec2(sin(3.*q.y+9.*r/amount),sin(2.*q.x+7.*hash21(id+3.3)));
  vec2 m=maple(q);
  float aa=max(pixel/size,.012);
  shaded=smoothstep(-.17,.02,maple(q+turn*normalize(sun.xz+1.e-4)*.1).x);
  float hue=hash21(id+2.9),brown=smoothstep(.1,.0,m.x)*.5+.35*smoothstep(.45,.75,texture2D(fields,q*.21+id*.13).g);
  vec3 c=hue<.45?vec3(.7,.3,.03):hue<.75?vec3(.46,.075,.018):vec3(.3,.15,.05);
  c=mix(c,vec3(.2,.095,.035),brown);
  c=mix(c,c*1.35+.04,smoothstep(aa+.022,.0,m.y)*.7);
  return vec4(c*(.72+.3*q.y+.45*smoothstep(0.,.2,m.x)),smoothstep(-.5*aa,.5*aa,m.x));
}
// The back of a lamp, two centimetres behind its lens: a wall between upright
// fins. at in metres; look is the slope of the line of sight, so the wall
// slides behind the frame as the camera moves.
float celle(float x,float look,float px){
  const float P=.0125;
  float wall=fract((x-look*.021)/P),fin=abs(fract((x-look*.004)/P)-.5)*P;
  float deep=.3+2.8*wall*(1.-wall);
  deep*=1.-.55*smoothstep(.0008+px,.0008-min(px,.0008),fin);
  return mix(deep,.72,smoothstep(.0035,.0085,px));
}
// Red behind a lens. e is radiance in the scene's own units (a sunlit white
// card is about 2.5): a running lamp near 1 stays pure red on film, a brake
// lamp past 3 burns pale in its core only. The film (pellicola.js) leaks red
// into its green layer; a trace of blue and no green keeps the lamp from
// turning orange.
vec3 ember(float e){float k=clamp(e-2.,0.,6.);return vec3(1.,.004+.028*k,.032+.02*k)*e;}
// The headlamp that was ordered, as a camera set to daylight sees it: a filament, a
// gas discharge, diodes (officina.js, lampTypes). The factory's own stays as it is.
vec3 fari(vec3 serie){
  float k=disegno[2].w;
  return k<.5?serie:k<1.5?vec3(1.12,.70,.29):k<2.5?vec3(1.02,.94,.77):vec3(.67,.86,1.17);
}
// The heater of the rear window: ten wires and the two bars they hang on (the strips themselves are out of the mesh, togliFili).
float serpentina(vec3 p){
  float x=abs(p.x),t=4.22*x*x,step1=.09067-.01467*t,r=(p.z-.653-.0233*t)/step1,k=clamp(floor(r+.5),0.,9.),e=.459+.0056*r;
  float w=max((abs(dLx.z)+abs(dLy.z)+.3*abs(dLx.x))/step1,1.e-4),v=max(abs(dLx.x)+abs(dLy.x)+.06*abs(dLy.z),1.e-5),d=abs(r-k),b=abs(x-e);
  float filo=sat((min(d+.0099,.5*w)-max(d-.0099,-.5*w))/w)*step(x,e),sbarra=sat((min(b+.0014,.5*v)-max(b-.0014,-.5*v))/v)*step(abs(r-4.5),4.6);
  return max(filo,sbarra);
}
#if !defined(LITE)||defined(RICCO)
// Paint and glass under heavy rain. On what lies level every drop throws a ring on the film of water, a quarter of a second long; on what is steep the film runs down in folds.
vec3 sferzata(vec3 N,float px){
  float piano=0.;vec2 s=vec2(0.);
  #ifndef VETRI // (glass is steep, and its program has no room: no rings there)
  piano=smoothstep(.45,.85,N.y)*(1.-smoothstep(.0045,.009,px));
  if(piano>.02)for(int i=0;i<2;i++){
    vec2 q=vLocal.xz*(i==0?21.:13.7)+float(i)*.37,id=floor(q);vec3 h=hash33(id+float(i)*17.);
    float t=h.x*7.3+clock*(3.4+1.8*h.y),k=floor(t),life=t-k;h=hash33(id*1.3+mod(k,512.)*5.97);
    if(h.z>.3+.6*rain)continue;
    vec2 d=q-id-(.28+.44*h.xy);float r=length(d),x=(r-.08-.36*life)*24.;
    s+=d/max(r,.05)*sin(x)*exp(-x*x*.09)*sq(1.-life)*smoothstep(0.,.08,life);
  }
  #endif
  bool lato=abs(vFace.x)>.7*length(vFace);
  float piega=textureLod(fields,vec2((lato?vLocal.z:vLocal.x)*7.,vLocal.y*2.3+clock*.5),max(0.,log2(px*2600.))).r-.5;
  return normalize(N+mat3(modelMatrix)*(vec3(s.x,0.,s.y)*.27*piano+(lato?vec3(0.,0.,1.):vec3(1.,0.,0.))*piega*.09)*min(1.,rain*2.5));
}
#endif
#ifdef RICCO
// Water on the body, the short way (acquaViva above is the long one): runs that wander, thin above and heavy below, and beads of two sizes. Slope of its face from rim to
// rim, how much of the pixel it covers, and in w how well one can make it out: a bead finer than a point has neither rim nor spark.
vec4 perle(vec2 q,float px,float amount,float steep){
  vec4 w=vec4(0.);
  float id=floor(q.x/.031);vec3 h=hash33(vec2(id,7.3));
  float k=(q.y+3.*h.x-clock*(.008+.17*h.z*h.z))/(.16+.5*h.y),g=fract(k);h=hash33(vec2(id*1.7+3.1,floor(k)));
  if(h.x<.6*amount*steep){
    float r=.0012+.0017*g+.0014*smoothstep(.93,.99,g),v=max(r,.5*px),x=(q.x-(id+.5)*.031-(h.y-.5)*.013-.0045*sin(q.y*17.+6.3*h.z)-.0018*sin(q.y*53.+6.3*h.y))/v;
    w=vec4(clamp(x,-1.,1.),.15,smoothstep(1.4,.6,abs(x))*r/v*smoothstep(0.,.12,g)*(.3+.7*g*g),1.);
  }
  for(int i=0;i<2;i++){
    float big=float(i),cell=mix(.0125,.037,big);vec2 c=floor(q/cell);vec3 b=hash33(c+31.7+57.*big);
    if(b.z>=mix(.25+.7*amount,.15+.45*amount,big))continue;
    float r=mix(.0007+.0024*b.x*b.x,.0028+.0032*b.x*b.x,big)*(1.25-.35*steep),v=max(r,.45*px);
    vec2 d=(q-(c+.5)*cell-(vec2(b.y,fract(b.z*17.3))-.5)*max(0.,cell-2.3*v))/v;
    float cover=smoothstep(1.+.45*px/v,1.-.45*px/v,length(d))*sq(r/v);
    if(cover>w.z)w=vec4(d,cover,smoothstep(.35,1.3,r/px));
  }
  return w;
}
// Flakes in the lacquer, from cells of a third of a millimetre or as large as a pixel: the light of those that lie just right (platelets above is the long one).
float scaglie(vec2 uv,float px,vec3 N,vec3 H){
  float l=log2(max(px*1.35,.00035)/.00035),k=floor(l),g=0.;
  for(int i=0;i<2;i++){
    float o=k+float(i);vec2 q=uv/(.00035*exp2(o));vec3 h=hash33(floor(q)+o*19.),t=h-.5;
    // (most of them lie nearly flat, few stand up a little: sparks round the sun's image, not dust spread evenly)
    g+=(i==0?1.-l+k:l-k)*smoothstep(.9968,.9998,dot(normalize(N+t*dot(t,t)*1.1),H))*(.35+h.z)*(1.-smoothstep(.25,.52,length(fract(q)-.5)));
  }
  return g;
}
// The cabin behind tinted glass, the short way (abitacolo.js has the long one, with people): seat backs, shelf or rear bench, dashboard
// and wheel as dark outlines before the light of the windows beyond. luogo as there: belt line, front seats, rear bench, dashboard.
vec3 interno(vec3 p,vec3 d,float px,vec3 sky,vec3 fuori,vec4 luogo,float tetto,float sport){
  float e=.004+px,banchi=wheelFinish.w==13.?1.:0.,chi=0.;
  vec3 s=vec3(d.x<0.?-1.:1.,d.y<0.?-1.:1.,d.z<0.?-1.:1.),b=max(abs(d),vec3(1.e-3)),pelle=vec3(0.);
  if(banchi>.5)luogo.z=4.6;
  bool posto=chiguida.y>.5;
  if(posto){tetto=max(tetto,chiguida.y+.17);luogo.y=chiguida.z+.17;}
  float lato=(larghezza()-s.x*p.x)/b.x,testa=((s.z<0.?-luogo.w:mix(luogo.z+.55,1.6,sport))-s.z*p.z)/b.z,cielo=(s.y>0.?tetto-p.y:p.y-luogo.x+.75)/b.y,t=max(.05,min(lato,min(testa,cielo)));
  vec3 q=p+d*t,c=vec3(.0118,.0116,.0114)*sky*(.4+1.2*smoothstep(-.35,.25,q.y-luogo.x));
  float aperto=smoothstep(-e,e,q.y-luogo.x-.02)*smoothstep(-e,e,tetto-.07-q.y)*step(t,cielo-.001);
  if(lato<=t)aperto*=smoothstep(-e,e,abs(q.z-luogo.y-.17)-.05);
  c=mix(c,(vec3(.02,.024,.027)*sky+fuori*vec3(.1,.106,.112)),aperto);
  float giu=(p.y-luogo.x+.01)/b.y,za=p.z+d.z*giu;
  if(s.y<0.&&giu>0.&&giu<t&&za<luogo.w+.34){c=vec3(.017,.0172,.0178)*sky;t=giu;}
  float tp=t;vec3 v3=vec3(posto?chiguida.x:-.355,luogo.x-.05,posto?chiguida.z-.48:luogo.w+.27);
  #ifdef VETRI
  // Somebody at the wheel (persona.js): his seat back stands right behind him, the light comes in through the windscreen and from the sides.
  if(chiguida.w>.5&&acceso>.5){
    vec3 n;chi=persona(p,d,chiguida.xyz,v3+vec3(-.165,.035,0.),v3+vec3(.165,.02,0.),fract(plateInfo.x*.61803),timedRun>.5?2.:chiguida.w-1.,px<.004,tp,pelle,n);
    pelle*=sky*luceDentro(n,p.y+d.y*tp-luogo.x)*.72;
  }
  #endif
  for(int i=0;i<2;i++){
    bool dietro=(i==0)==(d.z>0.);
    float z=banchi>.5?banco(p.z,s.z,1-i):dietro?luogo.z:luogo.y,k=(z-p.z)*s.z/b.z;
    if(k<=0.||k>=t||dietro&&sport>.5)continue;
    if(chi>.5&&k<tp){c=pelle;chi=0.;t=tp+.06;}
    vec2 a=(p+d*k).xy-vec2(0.,luogo.x),g=vec2(abs(a.x)-.355,a.y);
    float o=banchi>.5?panca(a):dietro?cassa(a+vec2(0.,.3),vec2(.64,.36),.1):sedile(g);
    // (padding: light from above on the shoulders and on the head rest, each fades downward into its own shade and turns away at its edges; the benches of a bus have piping along the seams)
    float w=dietro?sat(a.y*5.+1.):a.y>.07?sat(a.y*7.-.5):sat(a.y*3.5+.8);
    vec3 panno=banchi>.5?vec3(.019,.0125,.0074)*(.3+.9*smoothstep(-.3,.24,a.y))*(.7+.3*smoothstep(0.,.05,-o)+2.2*exp(-sq((o+.012)/(.004+px))))
      :vec3(.02,.0197,.0194)*(1.+.8*sport)*(.42+1.15*w*w)*(.6+.4*smoothstep(0.,.05,-o));
    c=mix(c,panno*sky,1.-smoothstep(-e,e,o));if(o<0.)t=k; // (it hides the steering wheel)
  }
  if(chi>.5){c=pelle;t=min(t,tp+.06);}
  float kv=(v3.z-p.z)*s.z/b.z;
  if(kv>0.&&kv<t){vec2 v=(p+d*kv).xy-v3.xy;float r=length(v);c=mix(c,vec3(.005)*sky,.9-.9*smoothstep(-e,e,min(abs(r-.18)-.012,max(abs(v.y+.02)-.018,r-.18))));}
  giu=(p.y-luogo.x-.033)/b.y;za=p.z+d.z*giu;
  if(sport>.5&&d.z<0.&&s.y<0.&&giu>0.&&za>.69&&za<1.6)c=vec3(.0245,.0248,.0262)*sky*mix(1.,.6,smoothstep(.01,.004,abs(length(vec2(abs((p+d*giu).x)-.46,(za-1.03)*1.6))-.12)));
  return c*(1.+.3*sport);
}
#endif
${materiaGLSL}${laccaGLSL}
// A strong Mac draws a body with two or three short programs instead of one long one (veli.js), each has only its own part of main():
//   LASTRE glass, lamps, plates and what is behind the glass    TELA painted sheet that wears a drawing    CORPO all the rest, and every other machine
#if defined(RICCO)&&defined(VETRI)
#define LASTRE 1
vec3 tinte(int m,out float rough,out float metal){
  if(m<45){vec4 f=FINITURE[m<21?m:0];rough=f.a;metal=float(m==4||m==5||m==15||m==17);return f.rgb;} // (no paint, wheel or brake is ever among them: finishColor without those)
  metal=float(m==55);rough=m==55?.1:m==57?.3:m==45?.06:.03;
  return m==55?vec3(.87):m==57?vec3(.0112):vec3(.02,.0215,.026);
}
#elif defined(RICCO)&&defined(LIVREA)
#define TELA 1
vec3 tinte(int m,out float rough,out float metal){metal=0.;rough=m==0?.05:m==2?.07:.62;return m==0?paintRGB:m==2?vec3(.009,.0095,.011):vec3(.0225,.0228,.0235);}
#else
#define CORPO 1
${gommaGLSL}#endif
${lampiGLSL}
void main(){
#ifdef LEGGERO
  // Integrated graphics (src/leggero.js): one look at the surroundings, the sun,
  // the colour of the material and its lamps. No flakes, no second coat, no
  // drops, dust or leaves, and what sits behind the glass is a dark room.
  vec3 P=vWorld,V=normalize(cameraPosition-P),N=normalize(vNormal);
  if(dot(N,V)<0.)N=-N;
  dLx=dFdx(vLocal);dLy=dFdy(vLocal);dPx=dFdx(P);dPy=dFdy(P);
  cubeTop=log2(float(textureSize(probe,0).x));
  int m=int(vFinish.x+.5);
  float px=max(length(dLx),length(dLy)),occ=vFinish.y,rough,metal,taglio=0.,rise=0.;
  float h=vWheel.x<0.?max(.03,dot(P-playerPos,roadUp)):max(.03,vWheel.y+wheelFinish.y);
  #ifdef LITE
    if(vWheel.x<0.){
      h=max(.03,vLocal.y);
      #ifndef LASTRE
      if(fughe[0].w>0.){
        vec3 faccia=normalize(vFace);
        float o=fuga(vLocal,faccia),v=max(.0021,.5*px);
        m=panno(m,vLocal,faccia);
        if(m==0||m==2||m==18)taglio=sat((v-.0021-o)/px+.5)*.0021/v;
      }
      #endif
    }
  #endif
  // (usura: age and dirt of this place. curva: how round the sheet is, 1 / metres.)
  vec2 usura=m>6&&m<11||m>54&&m<58?vec2(0.):max(vFaro.xy,vec2(0.));
  #ifdef CORPO
  if(m==0&&lacca.w==1.&&vWheel.x<0.)m=49; // (a body of bare steel)
  float curva=(dot(dFdx(N),dPx)+dot(dFdy(N),dPy))/max(dot(dPx,dPx)+dot(dPy,dPy),1.e-10);
  vec3 base=finishColor(m,rough,metal);
  if(m>26)base=materia(m,vLocal,vFace,px,usura.x,curva,sat(.78*damp+.54*rain),occ,N,rough,metal);
  else if(m>20)base=officinaMat(m,rough,metal);
  #else
  #ifdef LASTRE
  if(m==52)punti(vLocal,abs(vFace),px,m,occ);
  #endif
  vec3 base=tinte(m,rough,metal);
  #endif
  if(m==2&&vWheel.x<0.&&vLocal.y<.4)rough=.36; // (the lip under a bumper is satin plastic: polished it stood there like chrome)
  #if defined(CORPO)&&!defined(COACH_SKIN)
  if(m==6&&vWheel.x>=0.)gomma(base,rough,N,occ,px,sat(.78*damp+.54*rain));
  #endif
  if(vWheel.x<0.){
    #ifdef LASTRE
    if(m==11)base=vec3(.012,.0125,.014); // (the corners of the sheet beyond the rounded ones of the plate)
    #endif
    #if defined(LASTRE)||!defined(RICCO)
    sguardo=(-V)*mat3(modelMatrix);
    vec4 plate=registration(vLocal,m,px,rise);
    if(plate.w>0.){base=plate.rgb;m=11;rough=.4;metal=0.;occ=max(occ,.9);N=normalize(mat3(modelMatrix)*vec3(0.,.12,vLocal.z>0.?1.:-1.));if(dot(N,V)<0.)N=-N;}
    #endif
    #if defined(RICCO)&&defined(CORPO)
    if(m==11&&wheelFinish.w<2.5&&vLocal.z>1.6&&vLocal.y>.5&&abs(vLocal.x)<.3){m=5;metal=1.;rough=.16;base=vec3(.62,.63,.64);} // (the white half of the model's name is metal too)
    #endif
    #if defined(TELA)||!defined(RICCO)
    if(m==0&&plateInfo.y>.5)base=trooperPaint(base,vLocal,vFace,px);
    #endif
    #if defined(LIVREA)||!defined(LEGGERO)
    if(m==0&&paintTwo.w>.5)base=mix(base,paintTwo.rgb,divisa(vLocal,normalize(vFace),px));
    if(m==0&&(coachFinish.x>.5||disegno[0].x>.5||disegno[0].y>-.5))base=veste(base,vLocal,vFace);
    #endif
  }
  #if defined(CORPO)&&!defined(COACH_SKIN)
  else if(wheelRGB.w>=0.&&vFinish.x<20.5&&(m==15||m==4))base=pow(max(wheelRGB.rgb,vec3(.03)),vec3(2.2));
  #endif
  if(m==0)base=pow(max(base,vec3(.02)),vec3(2.2))*.97+.0055;
  #ifdef RICCO
  #ifndef LASTRE
  if(m==0){base=smalto(base,vFace);rough+=.2*gesso;}
  #endif
  bool vetro=false,sport=wheelFinish.w<2.5;
  float umido=sat(.78*damp+.54*rain),bagnato=.42*smoothstep(.05,.8,umido);
  if(vWheel.x<0.){
    #ifndef TELA
    // Door mirrors hold the road the car has just left, horizon and all.
    if((m==1||m==5)&&specchi.z>0.&&abs(vFace.z)>.7&&abs(abs(vLocal.x)-specchi.x)<specchi.z+.004&&abs(vLocal.y-specchi.y)<specchi.w+.004){
      N=mat3(modelMatrix)*vec3(sign(vLocal.x)*(abs(vLocal.x)-specchi.x-.2),.09+vLocal.y-specchi.y,1.);
      m=5;metal=1.;rough=.02;base=vec3(.72,.77,.8);occ=1.;
    }
    #endif
    #ifdef LASTRE
    if(m==1&&lunotto.w>0.&&vFace.y>.75&&abs(vLocal.z-lunotto.y)<lunotto.w*1.2){
      // The rear screen is a shallow dome: it holds the sky between the crowns of both verges.
      vec2 q=vec2(vLocal.x,dot(vec2(vLocal.z-lunotto.y,lunotto.x-vLocal.y),vec2(cos(lunotto.z),sin(lunotto.z))));
      float turn=q.x*(.48+.6*q.x*q.x),tilt=lunotto.z+.5*q.y;
      N+=mat3(modelMatrix)*(vec3(sin(turn),cos(turn)*cos(tilt),cos(turn)*sin(tilt))-normalize(vFace));
    }
    vetro=m==1&&(wheelFinish.w==13.||wheelFinish.w>16.5||!(vLocal.z<(sport?-1.32:-1.98)||!sport&&vLocal.z<-1.5&&vLocal.y<1.||vLocal.y<(sport?.73:.9))); // (bus, off-roader and plow: no lamp of theirs is of this glass)
    #endif
    #ifdef CORPO
    if(sport){
      // Badges: satin chrome on dark paint, black chrome on light paint. THORNE in satin alloy across the band of the tail.
      if(metal>.5&&vLocal.z>2.1&&vLocal.y>.5&&vLocal.y<.62&&abs(vLocal.x)<.24){base=mix(vec3(.68,.69,.7),vec3(.05,.052,.056),smoothstep(.36,.5,lumen(paintRGB)));rough=.27;occ=max(occ,.7);}
      float band=wheelFinish.w<.5?.68:wheelFinish.w<1.5?.689:.682;
      if(vLocal.z>2.1&&abs(vLocal.y-band)<.023&&abs(vLocal.x)<.3&&(m==2||m==15||m==3)){
        float ink=marque(vec2(vLocal.x,vLocal.y-band),vec2(dLx.x,dLx.y),vec2(dLy.x,dLy.y),.0245,.036,wheelFinish.w<.5?.074:.08).x;
        N=mix(N,mat3(modelMatrix)*vec3(.12*vLocal.x,.1,1.),(1.-smoothstep(.25,.3,abs(vLocal.x)))*(1.-smoothstep(.015,.023,abs(vLocal.y-band))));
        occ=max(occ,.45+.4*ink);base=mix(vec3(.009,.0095,.011),vec3(.62,.63,.64),ink);metal=.62*ink;rough=mix(.07,.24,ink);m=2;
      }
    }
    if(m==14&&px<.0045){
      // Carbon in twill: every thread takes the light at another angle.
      vec3 af=abs(vFace);bool top=af.y>max(af.x,af.z),lato=af.x>af.z;vec2 w=(top?vLocal.xz:lato?vLocal.zy:vLocal.xy)*172.,k=floor(w),q=w-k;
      bool su=mod(k.x+k.y,2.)<.5;float filo=su?q.x:q.y,vicino=1.-smoothstep(.25,.8,px*172.);
      base*=1.+vicino*(.7*filo*(1.-filo)-.1);N+=mat3(modelMatrix)*((su?top||!lato?vec3(1.,0.,0.):vec3(0.,0.,1.):top?vec3(0.,0.,1.):vec3(0.,1.,0.))*(filo-.5)*.2*vicino);
    }
    #endif
    N/=max(length(N),1.e-4);if(dot(N,V)<0.)N=-N;
    #ifndef COACH_SKIN
    #ifndef LASTRE
    if(m==0&&px<.012)N=buccia(N,px);
    #endif
    if(rain>.03&&(m<3||m==14)&&px<.009)N=sferzata(N,px);
    #endif
  }
  #endif
  vec3 R=reflect(-V,N),H=normalize(V+sun);
  float nv=max(dot(N,V),.02),nl=max(0.,dot(N,sun)),f=pow5(1.-nv),shade=nl>0.?bodyLight(P,N):0.;
  float opaco=m!=0?0.:lacca.w==2.?.8:paintMix.z>=0.&&lacca.z<=0.?paintMix.z:coachFinish.y==1.?.5:0.;if(opaco>.02)rough=mix(.3,.6,opaco);
  float a=max(rough*rough,.02),lucido=1.-smoothstep(.2,.5,rough),lod=rough<.13?max(0.,log2(max(length(dFdx(R)),length(dFdy(R)))*.5*exp2(cubeTop)+1.e-4)):cubeTop+1.2*log2(rough)-.6;
  #ifdef RICCO
  // (where the sheet bends within a pixel its highlight is wide and dim, no row of pearls along an edge)
  {vec3 p1=dFdx(N),p2=dFdy(N);a=sqrt(a*a+min(.06,.35*max(dot(p1,p1),dot(p2,p2))));}
  vec3 Rx=dFdx(R),Ry=dFdy(R),T=vec3(0.),env;
  #ifdef CORPO
  if(fibra.w>0.){T=safeNorm(fibra.xyz-N*dot(fibra.xyz,N));env=spazzolata(P,h,V,N,T);if(m==49||m==35)env=mix(vec3(lumen(env)),env,.3);}
  else
  #endif
  env=(rough<.13||gesso>0.&&opaco<.02)&&misura>.5?nitida(P,h,R,5.*gesso,Rx,Ry):mondo(P,h,R,lod); // (each thing where it stands now, at the full picture rate: specchio.js)
  #else
  vec3 env=mondo(P,h,R,lod);
  #endif
  // (What is rough and no metal hides most of its gloss in its own pits. With that of a lacquer mud flaps and black plastic stood in the sun as light as the asphalt.)
  vec3 amb=ambientLight(N,P),F=mix(vec3(.043*mix(1.,.4,smoothstep(.38,.62,rough))),base,metal);F+=(1.-F)*f*lucido;
  vec3 disco=keyLight*(3.14159265*nl*shade*(1.-smoothstep(.15,.7,rainCloud))); // the sun as a mirror shows it: behind a closed deck there is none
  float ao=mix(.06,1.,occ)*(vWheel.x<0.?mix(.3,1.,smoothstep(.02,.5,h+.22*N.y)):mix(.12,1.,occ));
  vec3 fondo=vec3(0.); // (what shows through a lens)
  #if defined(LASTRE)&&!defined(COACH_SKIN) // (a crumpled car goes without the look into its lamps and without single flakes: its programs are the longest)
  bool buia=vWheel.x<0.&&spenta(m);
  if(buia){fondo=spento(m,P,h,V,N,nv,amb,px)*mix(.25,1.,occ);base*=.15;}
  #endif
  vec3 color=fondo+base*(1.-metal)*(m==0?mix(.62,1.12,nv):1.)*(amb*ao+keyLight*nl*shade)
    +env*F*mix(.12,1.,occ)+lampo(disco*min(
    #if defined(RICCO)&&defined(CORPO)
      fibra.w>0.?seta(H,N,T,max(.3*rough,.05),min(1.2*rough,.5))*(m==49?.2:1.):
    #endif
    ggx(sat(dot(N,H)),a),4e3)*min(smithV(nv,nl,a),4.)*F,
    #if defined(RICCO)&&defined(CORPO)
      m==49?.8:fibra.w>0.?.9: // (brushed boxes and steps stood in the sun as white patches)
    #endif
    5.);
  #ifdef RICCO
  #ifndef LASTRE
  if(m==0){
    // Flakes under a clear coat, as in the full paint (below): they take in a wide cone of sky and trees, bright where one looks straight at
    // the panel, dark along its edges. (One coarse look at the surroundings where the full paint takes four.)
    float top=max(base.r,max(base.g,base.b)),grana=paintMix.x>.01?paintMix.x:.45,ordine=float(paintMix.x>.01),nacre=max(max(paintMix.y,float(coachFinish.y==2.)),.55*float(lacca.w==3.)),edge=1.-min(nv,1.),nh=sat(dot(N,H));
    float mica=max(paintMix.x>=0.?ordine*(.52+.42*paintMix.x):lacca.w==2.?0.:mix(.88,.13,smoothstep(.2,.55,top))*(1.-lacca.x),max(.8*nacre,.9*lacca.y)),rug=mix(.3,.42,opaco);
    vec3 scale=pow(max(base,vec3(1.e-4)),vec3(mix(.86,1.03,ordine)))*mix(1.05,1.16,ordine)+mix(.007,.003,ordine),volta=max(paintFlip,vec3(0.));
    float giro=pow(max(edge,1.e-4),1.5),tinto=float(volta.r+volta.g+volta.b>0.);
    if(nacre>0.){volta*=volta;scale+=nacre*mix(vec3(.03,.008,-.012),mix(vec3(.02,.09,.2),.8*volta,tinto),giro)*(.4+lumen(base));base=mix(base,volta,.65*nacre*giro*tinto);}
    // (Candy: the light goes through clear red twice, the flatter one looks the longer the way: from bright red to nearly black.)
    scale=mix(scale,candito(base,giro),lacca.y);
    vec3 soft=mondo(P,h,normalize(mix(N,R,.72)),cubeTop-3.7);
    float flop=mix(mix(1.15,.34,edge*edge),mix(1.42,.2,giro),ordine),feet=vWheel.x<0.?mix(.3,1.,smoothstep(.02,.5,h+.22*N.y)):1.,so=mix(.12,1.,sat(occ*1.05))*mix(.5,1.,feet);
    // (a white sheet hands on light from half the world: with half of it from one direction there lay pink bands under every red maple)
    float bianco=smoothstep(.3,.7,min(base.r,min(base.g,base.b)));
    soft=mix(soft,mix(vec3(lumen(soft)),soft,.35),bianco);mica*=1.-.6*bianco;
    vec3 pigment=base*mix(1.,.5,mica)*(mix(amb,soft,mix(.45,.15,bianco))*ao+keyLight*nl*shade);
    float Fc=(.043+.957*f)*mix(1.,.5,opaco)*(1.-.55*gesso);
    #ifndef COACH_SKIN
    if(px<.0009&&vWheel.x<0.&&nl*shade*mica>.002){
      // The flakes that throw the sun straight back, one by one: the grain of a metallic. (Within a metre or two. From farther off a pixel holds a hundred of them:
      // that is the sheen above, and single white points looked like dust.)
      vec3 af=abs(vFace);bool top=af.y>max(af.x,af.z),lato=af.x>af.z;float m1=mix(1.4,.55,grana);
      pigment+=keyLight*(shade*(1.-smoothstep(.15,.7,rainCloud))*scaglie((top?vLocal.xz:lato?vLocal.zy:vLocal.xy)*m1,px*m1,N,H)*(.45+.75*grana)*mica*(1.+nacre)*(.25+.75*nl)*5.*(1.-smoothstep(.0003,.0009,px)))*mix(vec3(lumen(scale)),scale,mix(.6,.82,ordine));
    }
    #endif
    // (water fills the scratches and floods the flake: wet lacquer is darker)
    pigment*=mix(vec3(1.),base/max(top,.02),.6*bagnato);
    color=(pigment*(1.-.75*bagnato)+scale*mica*flop*(1.-1.35*bagnato)*(soft*so*1.05+disco*ggx(nh,rug)*smithV(nv,nl,rug)))*(1.-Fc)*.96+cieloSuRosso(env,base)*Fc*so+lampo(disco*min(ggx(nh,a)*smithV(nv,nl,a)*.92+ggx(nh,.17)*smithV(nv,nl,.17)*.08,4e3)*Fc,4.);
  }
  #endif
  #ifdef LASTRE
  if(vetro){
    // Glass: what is inside through the tint, the world on its outer face.
    vec4 luogo=fughe[7];
    if(luogo.x<=0.)luogo=vec4(sport?.9:wheelFinish.w==7.?1.2:wheelFinish.w==6.||wheelFinish.w==8.?1.07:wheelFinish.w==13.?1.6:.98,sport?.42:.12,1.02,-.62);
    float alto=smoothstep(.98,1.02,luogo.x),Fg=.04+.96*f,velata=normalize(vFace).z>.35?glassTint.y:normalize(vFace).z<-.25?glassTint.z:glassTint.x;
    vec3 dentro=interno(vLocal,(-V)*mat3(modelMatrix),px,amb,min(textureLod(probe,-V,cubeTop-5.8).rgb,vec3(4.)),luogo,luogo.x+(sport?.34:mix(.42,.5,alto)),float(sport));
    if(velata>=0.)dentro*=mix(1.6,.05,sqrt(velata));
    dentro*=1.-.94*fritta;
    env*=tetto_(normalize(vFace).y,nv,f,Fg);
    #ifndef COACH_SKIN
    if(wheelFinish.w<.5&&lunotto.w>0.&&vFace.y>.75&&vLocal.z>.6)dentro=mix(dentro,vec3(.05,.03,.019)*(amb+keyLight*.1),.8*serpentina(vLocal));
    #endif
    color=(dentro+vec3(.0012,.0012,.0011)*(amb*1.6+keyLight*(nl*shade*1.6)))*(1.-Fg)+env*Fg*mix(.55,1.,occ);
    {vec3 p1=dFdx(N),p2=dFdy(N);color+=soleVetro(keyLight*(3.14159265*shade*(1.-smoothstep(.15,.7,rainCloud))),N,H,nv,nl,Fg,max(dot(p1,p1),dot(p2,p2)),6.);}
    color*=mix(.25,1.,smoothstep(.1,.6,occ));
  }else
  #endif
  #endif
  if(m==1&&vWheel.x<0.)color=vec3(.016,.0175,.019)*amb+env*(.05+.95*f)*mix(.55,1.,occ)+lampo(disco*(min(ggx(sat(dot(N,H)),.03)*smithV(nv,nl,.03),4e3)*(.05+.95*f)),4.);
  #if defined(RICCO)&&(defined(CORPO)||!defined(COACH_SKIN)) // (crumpled, only the body has drops: the other two are long as it is)
  // (they thin out with the distance. All of them ended where a point of the picture is four millimetres wide: a straight line over the tail of our own car)
  if(umido>.05&&vWheel.x<0.&&(m==49||(m<3||m==7||m==14)&&metal<.5)&&px<.012){
    // Beads that sit and runs that trickle down whatever is steep: each takes the sky in from above and throws it on its lower rim.
    vec3 axis=abs(normalize(vFace)),wx=vec3(1.,0.,0.),wy=vec3(0.,-1.,0.);vec2 q=vec2(vLocal.x,-vLocal.y);
    if(axis.y>max(axis.x,axis.z)){q=vLocal.xz;wy=vec3(0.,-.3,1.);}else if(axis.x>axis.z){q=vec2(vLocal.z,-vLocal.y);wx=vec3(0.,0.,1.);}
    vec4 w=perle(q,px,sat(umido*.9*(.45+1.15*texture2D(fields,vLocal.xz*vec2(1.82,.74)+vLocal.y+.235).g))*(1.-smoothstep(.008,.012,px)),max(1.-smoothstep(.4,.88,axis.y*axis.y),m==1?.5:0.));
    if(w.z>.004){
      // (What comes through a drop has been on the paint: from dark paint little comes back. Beads too fine to make out are a haze: with a rim to each they lay on a black boot like white dust.)
      vec3 wn=safeNorm(N+mat3(modelMatrix)*(wx*w.x+wy*w.y)*.9),volta=min(textureLod(probe,safeNorm(roadUp+.5*wn),cubeTop-3.).rgb,vec3(4.));float low=sat(.5+.5*w.y),chiaro=m==1?.45:mix(.3,1.,smoothstep(.02,.35,lumen(base)));low*=low;
      vec3 lens=color*(m==1?.35:.72)*mix(.4,1.5,low)+volta*(.012+.17*low*chiaro)
        +min(textureLod(probe,reflect(-V,wn),cubeTop-4.5).rgb,vec3(4.))*(.02+.98*pow5(1.-sat(dot(wn,V))))+keyLight*(shade*nl*.9*pow(max(sat(dot(wn,H)),.001),260.));
      color=mix(color,mix(color*.88+volta*.03,lens,w.w),w.z*smoothstep(.06,.42,nv));
    }
  }
  #endif
  #if defined(RICCO)&&!defined(LASTRE)
  if(vWheel.x<0.&&m!=11&&(m<7||m>10)&&m!=1&&vLocal.y<.75){
    // The film of the road: grey-brown, low on the tail and in the lee of the wheels; what a wet road throws up lies thicker, streaks of clear water in it.
    vec3 nf=normalize(vFace);vec2 k=texture2D(fields,vec2(vLocal.x*.8+vLocal.z*.6,vLocal.y*.7)).rg,k2=texture2D(fields,vec2(vLocal.x+vLocal.z,vLocal.y*.12)*3.1).gb;
    float basso=1.-smoothstep(.1,.52,vLocal.y+.3*(k.g-.5)),coda=smoothstep(.3,.85,nf.z)*(1.-smoothstep(.25,.75,vLocal.y+.2*(k.r-.5))),lee=smoothstep(-1.35,.76,vLocal.z)*(1.-smoothstep(.04,.5,abs(abs(vLocal.x)-.866)));
    float velo=(.05+.2*umido*(1.-snowCover))*(basso*(.45+.55*lee)+.5*coda)*(.35+1.3*k.r)*mix(1.,.45+1.1*k2.x,umido);
    color=mix(color,mix(vec3(.15,.135,.115),vec3(.085,.075,.063),umido)*(amb*ao+keyLight*nl*shade),sat(velo));
  }
  #endif
  #if defined(RICCO)&&!defined(LASTRE)
  // What bursts on a level sheet stands over it as a breath of water, the thicker the flatter one looks along it.
  if(rain>.03&&vWheel.x<0.&&m!=11)color=mix(color,amb*.8,min(.5,rain*(1.-exp(-.02*smoothstep(.15,.7,normalize(vFace).y)/max(nv,.05)))));
  #endif
  #if defined(LASTRE)&&!defined(COACH_SKIN)
  if((m==45||m>54&&m<58)&&vWheel.x<0.)color=coperchio(color,P,h,V,px,shade);
  #endif
  #if !defined(LASTRE)||!defined(COACH_SKIN)
  color=segni(color,m==0,usura,sat(.78*damp+.54*rain),amb*ao+keyLight*nl*shade);
  #endif
  color*=1.-.95*taglio;
  #ifdef CORPO
  color+=base*(rinvio*fari_(P));
  #endif
  #if defined(RICCO)&&!(defined(LASTRE)&&defined(COACH_SKIN)) // (crumpled glass does without: the longest of all)
  if(snowCover>.01&&vWheel.x<0.&&m!=6){
    // Snow and salt, by the rules of the full paint (neveAuto): a crust in corners and on ledges, grey powder over tail and flanks; a hand thick on a car
    // that has stood all night. What is warm keeps clean.
    vec4 k1=texture2D(fields,vLocal.xz*vec2(.53,.71)+vLocal.y*.21),k2=texture2D(fields,vLocal.xz*3.1+vLocal.yx*vec2(.9,.6)+.31);
    vec3 nf=normalize(vFace),luce=(vec3(lumen(amb))*1.15+keyLight*(nl+.05)*shade)*vec3(.84,.92,1.12); // (snow swallows the red first, neveLit)
    float clot=k1.g-.5,crumb=.6*k2.g+.4*k2.b-.5,freddo=snowCover*(canna(m)||(m==5||m==17||m==4)&&vLocal.z>1.4&&vLocal.y<.5?0.:m>=7&&m<=11?.28:1.);
    float crust=smoothstep(0.,.1,.8-.8*smoothstep(.45,.9,occ)+.36*clot+.34*crumb+.2*smoothstep(-.2,1.7,vLocal.z)-.27)*smoothstep(.62,.9,nf.y+.25*crumb)*(m==1?.1:1.);
    crust=max(crust,smoothstep(.45,.75,nf.y+.2*crumb)*smoothstep(1.6,1.9,vLocal.z)*(1.-smoothstep(.72,.9,vLocal.y))*smoothstep(-.12,.08,clot+.8*crumb));
    crust=mix(crust*(1.-smoothstep(.12,.45,fwidth(nf.y))),smoothstep(.36,.56,nf.y+.22*crumb+.12*clot),rest)*freddo; // (none on a ledge narrower than a pixel or two)
    float sale=.82*smoothstep(1.35,2.,vLocal.z)*smoothstep(.1,.6,nf.z)*(1.-smoothstep(.22,.92,vLocal.y+.3*clot))+.5*smoothstep(.45,.8,abs(nf.x))*(1.-smoothstep(.1,.6,vLocal.y+.35*clot));
    color=mix(color,luce*vec3(.56,.52,.47),sale*(m==18||m==26||m==51?.3*(.7+.6*k1.a):.35+.65*smoothstep(.3,.7,.6*k2.r+.4*k1.a))*(m==1?.25:1.)*(1.-.5*rest)*freddo);
    color=mix(color,luce*mix(vec3(.84,.92,1.04),vec3(1.),sat(crust*1.4-.4)),crust);
  }
  #else
  if(snowCover*rest>.01&&vWheel.x<0.&&m!=6)color=mix(color,vec3(.755,.857,1.)*(vec3(lumen(amb))*1.15+keyLight*(nl+.05)*shade),rest*snowCover*smoothstep(.5,.86,normalize(vNormal).y));
  #endif
  color*=interiorShade;
  float running=acceso>1.5?1.:acceso*smoothstep(.02,.2,lamps),stop=brake*min(acceso,1.),tag=surfaceTag;
  #ifdef LITE
    vec2 pair=vLocal.z<0.?mirrorLamps.xy:mirrorLamps.zw;
    float power=mix(pair.x,pair.y,smoothstep(-.167,.167,vLocal.x));
    running*=power;stop*=power;
  #endif
  if(vWheel.x<0.){
    if(vLocal.z>0.){
      #ifdef LASTRE
      if(m>6&&m<10){
        // The guide a centimetre behind its lens, its glow dying away over the fins (celle), dark where the lens ends.
        vec3 eye=V*mat3(modelMatrix);float gx=eye.x/max(.35,abs(eye.z)),gy=eye.y/max(.35,abs(eye.z)),kind=floor(abs(vFaro.z)*127./40.+.5),high=vFaro.w*.127;
        vec2 at=vFaro.xy;at.y-=gy*.007/max(high,.006);
        float q=kind<1.5?abs(at.y):kind<2.5?max(abs(at.x),abs(at.y)):length(at),body=1.-smoothstep(.7,1.12,q),core=exp(-q*q*4.2),cell=celle(vLocal.x*(m==8?.6:1.),gx,px);
        if(m==9){
          float t=at.y*2.5,shape=kind<1.5&&sport?.5*exp(-t*t*1.3)+.68*exp(-sq(t-.14)*6.)+.3*cell/(1.+sq((vFaro.y*high-gy*.021)/.0085))*(1.-.75*smoothstep(.78,1.02,abs(vFaro.y))):sport?.13+.42*body+.62*core:.45+.75*min(nv*nv,1.);
          color=color*.35+ember(shape*(running*.8+stop*(sport?2.7:1.5)));
        }else if(m==8){
          color*=mix(1.15-.35*vFaro.y,.35,smoothstep(.6,.95,max(abs(vFaro.x),abs(vFaro.y))))*(kind<2.5?cell*1.3:1.);
          color=color*.8+ember(.06*running*(.6+.4*body)+stop*(.5*body+2.1*core+.3)*(wheelFinish.w==13.||wheelFinish.w==18.?.45:1.)); // (the big lamps of a truck burnt to white discs)
        }else{
          float leak=.85*cell/(1.+sq((high+.003)/.0095))+.3*cell*exp(-sq((high-.0135)/.0019));
          color=color*mix(1.,.4+.8*cell,step(high,.1))+ember((running*.42+stop*1.15)*leak+.012*running+.02*stop);
        }
      }
      #else
      if(m==9)color=color*.35+ember(.8*running+2.3*stop);
      else if(m==8)color=color*.75+ember(.08*running+1.7*stop);
      else if(m==7)color+=ember(.04*running+.18*stop);
      #endif
      if(m==10&&vLocal.z>.7)color+=vec3(.86,.93,1.)*reverse*min(acceso,1.)*2.;
      #if defined(RICCO)&&!defined(LASTRE)
      // Red light spilling on the paint and trim beside a lit lamp.
      if((m<7||m==18)&&m!=1&&vFaro.w<.94)color+=vec3(1.,.012,.035)*((exp(-vFaro.w*5.334)-.0065)*(running*.11+stop*.42)*(.25+lumen(base)*1.3+.25*f)*mix(.35,1.,occ));
      #endif
    }
    if(m==10&&vLocal.z<=.7)color+=fari(vec3(.86,.93,1.))*min(acceso,1.)*(.45+2.2*lamps)*nv*nv
    #ifdef LASTRE
      *(conca(m)?ardente(V,px):1.)
    #endif
    ;
    #ifdef LASTRE
    if(m>54&&m<58&&vLocal.z<0.)color+=fari(vec3(.88,.94,1.))*(min(acceso,1.)*2.2*lamps*dietroVetro(m,V,N));
    #endif
    #if defined(LASTRE)&&!defined(COACH_SKIN)
    if(m==13)color=(color+vec3(1.,.33,.015)*.3*running)*prismi(px);
    #else
    if(m==13)color+=vec3(1.,.33,.015)*.3*running;
    #endif
    if((m==9||m==8)&&max(running,stop)>.1)tag+=.116;
  }
  gl_FragColor=vec4(aerial(max(color,vec3(0.)),P),tag);
#else
  vec3 P=vWorld,V=normalize(cameraPosition-P);
  vec3 N=normalize(vNormal);
  if(dot(N,V)<0.)N=-N;
  dLx=dFdx(vLocal);dLy=dFdy(vLocal);
  vec3 R0=reflect(-V,N),Rx=dFdx(R0),Ry=dFdy(R0),Nx=dFdx(N),Ny=dFdy(N);
  float bend=max(dot(Nx,Nx),dot(Ny,Ny));
  dPx=dFdx(P);dPy=dFdy(P);
  cubeTop=log2(float(textureSize(probe,0).x));
  // One octave sharper than the pixel: the temporal resolve supersamples.
  float lod0=max(0.,.5*log2(max(max(dot(Rx,Rx),dot(Ry,Ry)),1.e-9))+cubeTop-1.6);
  float occ=vFinish.y;
  int m=int(vFinish.x+.5);
  float px=max(length(dLx),length(dLy));
  float taglio=0.;
  #ifdef LITE
  vec3 faccia=normalize(vFace);
  float o=fuga(vLocal,faccia);
  vec3 via_=dFdx(P)*dFdx(o)+dFdy(P)*dFdy(o);
  if(vWheel.x<0.&&fughe[0].w>0.){
    m=panno(m,vLocal,faccia);
    if(m==0||m==2||m==18||m>=7&&m<=9){
      // Never thinner than a pixel, but paler: far away a gap fades, it does not crawl.
      float v=max(.0021,.5*px);
      taglio=sat((v-.0021-o)/px+.5)*.0021/v;
      // The sheet rolls over into the gap: a thread of light along its edge.
      N=normalize(N-via_/max(length(via_),1.e-6)*.7*exp(-max(o,0.)*600.)*(1.-smoothstep(.0014,.004,px))*step(o,.02)*float(m!=2));
    }
  }
  #endif
  float rough,metal;
  if(m==0&&lacca.w==1.&&vWheel.x<0.)m=49; // (a body of bare steel)
  vec2 usura=m>6&&m<11||m>54&&m<58?vec2(0.):max(vFaro.xy,vec2(0.));
  float curva=(dot(Nx,dPx)+dot(Ny,dPy))/max(dot(dPx,dPx)+dot(dPy,dPy),1.e-10);
  vec3 base=finishColor(m,rough,metal);
  if(m>26)base=materia(m,vLocal,vFace,px,usura.x,curva,sat(.78*damp+.54*rain),occ,N,rough,metal);
  else if(m>20)base=officinaMat(m,rough,metal); // meshes of the garage
  if(m==2&&vWheel.x<0.&&vLocal.y<.4)rough=.36; // (the lip under a bumper is satin plastic: polished it stood there like chrome)
  #ifndef COACH_SKIN
  if(m==6&&vWheel.x>=0.)gomma(base,rough,N,occ,px,sat(.78*damp+.54*rain));
  #endif
  bool script=false,plated=false;
  // Door mirrors, seen from behind: set for the driver and slightly convex,
  // so they hold the road the car has just left, horizon and all.
  bool specchio=(m==1||m==5)&&vWheel.x<0.&&specchi.z>0.&&abs(vFace.z)>.7
    &&abs(abs(vLocal.x)-specchi.x)<specchi.z+.004&&abs(vLocal.y-specchi.y)<specchi.w+.004;
  if(specchio){
    vec2 at=vec2(abs(vLocal.x)-specchi.x,vLocal.y-specchi.y);
    N=normalize(mat3(modelMatrix)*vec3(sign(vLocal.x)*(at.x-.2),.09+at.y,1.));
    if(dot(N,V)<0.)N=-N;
    m=5;metal=1.;rough=.02;base=vec3(.72,.77,.8);occ=1.;bend=0.;
    lod0=max(0.,log2(2.*px+1.e-6)+cubeTop-1.6);
  }
  // The packets' rear glass is dead flat down its length and bent across: it
  // drew one cloud, or half a crown, out into a slab with straight sides. A
  // real screen is a shallow dome. It shrinks sky and tree line together, the
  // crowns of both verges in its corners and the open sky between them.
  bool lunetta=m==1&&vWheel.x<0.&&lunotto.w>0.&&vFace.y>.75&&abs(vLocal.z-lunotto.y)<lunotto.w*1.2;
  if(lunetta){
    vec2 q=vec2(vLocal.x,dot(vec2(vLocal.z-lunotto.y,lunotto.x-vLocal.y),vec2(cos(lunotto.z),sin(lunotto.z))));
    float turn=q.x*(.48+.6*q.x*q.x),tilt=lunotto.z+.5*q.y;
    vec3 dome=vec3(sin(turn),cos(turn)*cos(tilt),cos(turn)*sin(tilt));
    N=normalize(normalize(vNormal)+mat3(modelMatrix)*(dome-normalize(vFace)));
    if(dot(N,V)<0.)N=-N;
    lod0=max(0.,log2(1.2*px+1.e-6)+cubeTop-1.6);
  }
  #ifdef LITE
  // Side glass is cut from a barrel, screens from a wider one. Modelled flat, a
  // whole window mirrored one small patch of the wood and read as brown paint;
  // bent, it gathers the horizon, the crowns over it and the sky along the roof.
  if(m==1&&vWheel.x<0.&&wheelFinish.w>2.5&&!lunetta&&vLocal.y>.9){
    vec3 n=normalize(vFace);
    float cintura=fughe[7].x>0.?fughe[7].x:wheelFinish.w==7.?1.2:1.05,su=vLocal.y-cintura-.2,fianco=smoothstep(.45,.75,abs(n.x));
    vec3 piega=mix(vec3(.34*vLocal.x,.55*su,0.),vec3(0.,1.15*su,.13*vLocal.z),fianco);
    if(wheelFinish.w==13.)piega=.2*vec3(vLocal.x,vLocal.y-2.,.2*vLocal.z); // a coach has plane panes
    N=normalize(N+mat3(modelMatrix)*piega);
    if(dot(N,V)<0.)N=-N;
    lod0=max(0.,log2(1.4*px+1.e-6)+cubeTop-1.6);
  }
  #endif
  {
    // Bent glass turns the ray faster than the flat pane under it did.
    vec3 r=reflect(-V,N),x=dFdx(r),y=dFdy(r);
    if(m==1||specchio){float most=4.*px;Rx=x*min(1.,most/max(length(x),1.e-6));Ry=y*min(1.,most/max(length(y),1.e-6));}
  }
  float rise=0.,h=vWheel.x<0.?max(.03,dot(P-playerPos,roadUp)):max(.03,vWheel.y+wheelFinish.y);
  #ifdef LITE
    h=vWheel.x<0.?max(.03,vLocal.y):max(.03,vWheel.y+wheelFinish.y);
  #endif
  if(vWheel.x<0.){
    sguardo=(-V)*mat3(modelMatrix);
    vec4 plate=registration(vLocal,m,px,rise);
    float id=wheelFinish.w;
    if(plate.w>0.){
      plated=true;
      base=plate.rgb;occ=max(occ,.85);
      N=normalize(mat3(modelMatrix)*vec3(0.,.12,vLocal.z>0.?1.:-1.));
      if(dot(N,V)<0.)N=-N;
      if(plate.w<1.5){m=11;rough=.36;metal=0.;}
      else if(plate.w<2.5){m=3;rough=.4;metal=0.;}
      else{m=4;rough=.28;metal=1.;}
    }else if(m==11&&id<2.5&&vLocal.z>1.6&&vLocal.y>.5&&abs(vLocal.x)<.3){
      m=5;metal=1.;rough=.16;base=vec3(.62,.63,.64);
    }
    // The flat plate round the pop-up lamps is moulded, not polished: gloss
    // black flashed like a signal mirror on one side only.
    if(m==2&&abs(id-2.)<.5&&vLocal.z<-1.7&&vLocal.y>.62&&vFace.z<-.8)rough=.45;
    // Badges: satin chrome on dark paint, black chrome on light paint.
    if(id<2.5&&vLocal.z>2.1&&vLocal.y>.5&&vLocal.y<.62&&abs(vLocal.x)<.24&&metal>.5){
      base=mix(vec3(.68,.69,.7),vec3(.05,.052,.056),smoothstep(.36,.5,lumen(paintRGB)));
      rough=.27;occ=max(occ,.7);
    }
    // The tail band of the sports cars: the cast marque is blacked out
    // above, spaced THORNE capitals in satin alloy go over it.
    float band=id<.5?.68:id<1.5?.689:id<2.5?.682:9.;
    if(vLocal.z>2.1&&abs(vLocal.y-band)<.023&&abs(vLocal.x)<.3&&(m==2||m==15||m==3)){
      // The panel under it keeps its own finish; only its baked shadows of the
      // old letters are smoothed out, fading to the edge of the patch.
      vec3 plane=normalize(mat3(modelMatrix)*normalize(vec3(.12*vLocal.x,.1,1.)));
      if(dot(plane,V)<0.)plane=-plane;
      float patch_=(1.-smoothstep(.25,.3,abs(vLocal.x)))*(1.-smoothstep(.015,.023,abs(vLocal.y-band)));
      vec2 ink=marque(vec2(vLocal.x,vLocal.y-band),vec2(dLx.x,dLx.y),vec2(dLy.x,dLy.y),.0245,.036,id<.5?.074:.08);
      N=normalize(mix(N,plane,patch_));
      occ=mix(occ,max(occ,.45+.4*ink.x),patch_);
      base=mix(vec3(.009,.0095,.011),vec3(.62,.63,.64),ink.x);
      metal=ink.x;rough=mix(.07,.24,ink.x);m=ink.x>.5?4:2;rise=ink.y;script=true;
    }
    if(m==0&&plateInfo.y>.5)base=trooperPaint(base,vLocal,vFace,px);
  }
  #ifdef LITE
    if(vWheel.x>=0.&&coachFinish.z>.5&&(m==4||(m==17&&vLocal.x>.1)))
      base=mix(base,forgedRim(coachFinish.z),.59);
  #endif
  if(wheelRGB.w>=0.&&vWheel.x>=0.&&vFinish.x<20.5&&(m==15||m==4)){
    base=pow(max(wheelRGB.rgb,vec3(.03)),vec3(2.2));metal=mix(.95,.35,wheelRGB.w);rough=wheelRGB.w<.5?mix(.16,.38,2.*wheelRGB.w):mix(.38,.1,2.*wheelRGB.w-1.);
  }
  if(m==0&&vWheel.x<0.&&paintTwo.w>.5)base=mix(base,paintTwo.rgb,divisa(vLocal,normalize(vFace),px));
  if(m==0&&(coachFinish.x>.5||disegno[0].x>.5||disegno[0].y>-.5))base=veste(base,vLocal,vFace);
  // (No pigment is quite black in any colour: half a percent of white in all of
  // them, or a red car is a sweet.)
  if(m==0){base=smalto(pow(max(base,vec3(.02)),vec3(2.2))*.97+.0055,vFace);rough+=.2*gesso;if(vWheel.x<0.&&px<.012)N=buccia(N,px);}
  // opaco: 0 a gloss coat, .5 satin, 1 matt.
  float opaco=m!=0?0.:lacca.w==2.?.8:paintMix.z>=0.&&lacca.z<=0.?paintMix.z:coachFinish.y==1.?.5:0.,satin=smoothstep(0.,.5,opaco),nacre=m!=0?0.:max(max(paintMix.y,float(coachFinish.y==2.)),.55*float(lacca.w==3.));
  bool glossy=m==0||m==1||m==2||m==7||m==14||m==49;
  #ifndef LITE
  if(vWheel.x>=0.){
    if(m==13||m==16)metal=.59;
    if(coachFinish.z>.5&&(m==13||m==4||(m==17&&vLocal.x>.1))){
      float rr=dot(vLocal.yz,vLocal.yz);
      if(rr>.00436&&rr<sq(wheelFinish.x-.011))base=mix(forgedRim(coachFinish.z),vec3(.42,.44,.46),.178);
    }
    if(metal>.5){
      // Brake dust: iron-oxide grey-brown baked onto the spokes, heaviest
      // around the hub and in the lee of each spoke, blotchy at the lip.
      float hub=1.-smoothstep(.0,sq(wheelFinish.x),dot(vLocal.yz,vLocal.yz));
      float blot=texture2D(fields,vLocal.yz*7.3+vLocal.x*.5).g;
      float dust=sat(.06+.3*hub+.35*(blot-.5));
      base=mix(base,vec3(.1,.075,.055),dust*.7);rough=mix(rough,.6,dust);
    }
  }
  #endif
  // --- Water, dust and the surface's fine relief -------------------------
  float drip=0.,film=0.,streak=0.,moisture=0.,grit=0.;
  vec3 axis=abs(normalize(vFace));
  // Where the drawing changes from one side of the body to the next, a ripple
  // in the normal would jump and cut the sun's streak in two: let it die there.
  float tall=max(axis.x,max(axis.y,axis.z));
  float seam=smoothstep(0.,.1,2.*tall-axis.x-axis.y-axis.z+min(axis.x,min(axis.y,axis.z)));
  vec2 tex=axis.y>max(axis.x,axis.z)?vLocal.xz:axis.x>axis.z?vLocal.zy:vLocal.xy;
  vec2 tx=axis.y>max(axis.x,axis.z)?dLx.xz:axis.x>axis.z?dLx.zy:dLx.xy;
  vec2 ty=axis.y>max(axis.x,axis.z)?dLy.xz:axis.x>axis.z?dLy.zy:dLy.xy;
  vec3 Tn=normalize(cross(N,abs(N.y)<.8?vec3(0,1,0):vec3(0,0,1))),Bn=cross(N,Tn);
  vec3 microN=N;
  vec4 bead=vec4(.5,.5,0.,.5);
  vec4 blot=textureGrad(fields,tex*vec2(1.82,.74)+.235,tx*vec2(1.82,.74),ty*vec2(1.82,.74));
  vec4 spat=textureGrad(fields,tex*vec2(6.94,1.58),tx*vec2(6.94,1.58),ty*vec2(6.94,1.58));
  #ifdef LITE
    moisture=sat(.78*damp+.54*rain);
    float reach=1.-smoothstep(8.,17.,distance(P,cameraPosition));
    if(passId<.5&&reach>.01&&moisture>.02&&glossy)bead=textureGrad(beads,tex*.899,tx*.62,ty*.62);
    drip=reach*moisture*smoothstep(.082,.637,bead.b)*float(glossy);
  #else
    float reach=1.;
    moisture=coatState.x;
    if(moisture>.02){
      bead=textureGrad(beads,tex*.899,tx*.6,ty*.6);
      float drops=smoothstep(.082,.637,bead.b)*smoothstep(.067,.81,bead.b*2.04);
      float layer=smoothstep(.03,.46,N.y+.16);
      float moving=coatState.w*float(m==1)*smoothstep(.193,.747,spat.g)*smoothstep(.29,.571,blot.r);
      drip=min(.934,drops*moisture*float(glossy)*(.6+.4*layer)*clamp(.188+blot.g+.33*spat.r,.251,1.)+.115*moving);
    }
    float mask=(1.-smoothstep(.15,.83,vLocal.y+blot.r*.127))*(.5+.5*axis.z);
    film=smoothstep(.32,.731,blot.b*.46+spat.g*.64+(bead.a-.5)*.3)*mask;
    streak=smoothstep(.348,.76,blot.r*.57+spat.g*.78)*mask;
    if(m==0){
      // Orange peel in the lacquer: a ripple a few millimetres long and a
      // thousandth steep, seen from an arm's length. (Ten times that, and
      // centimetres long, it tore every edge in the mirror to a rag.)
      vec2 peel=(textureGrad(fields,tex*31.3+.61,tx*31.3,ty*31.3).rg-.5)*.0022;
      N=normalize(N+(peel.x*Tn+peel.y*Bn)*seam*(1.-smoothstep(.0006,.002,px)));
    }
    if(m==14){
      vec2 weave=tex*172.,k=floor(weave),a=fract(weave);
      float fadeW=1.-smoothstep(.25,.8,px*172.);
      float strand=mod(k.x+k.y,2.)<.5?a.x:a.y;
      base*=1.+fadeW*(.9*strand*(1.-strand)-.12);
      N=normalize(N+(mod(k.x+k.y,2.)<.5?Tn*(a.x-.5):Bn*(a.y-.5))*.22*fadeW);
    }
  #endif
  vec2 g=vec2(dFdx(rise),dFdy(rise));
  if(rise>.001){
    // Pressed characters: relief from the drawing's own screen derivative.
    N=normalize(N-(Tn*dot(g,vec2(dot(dFdx(P),Tn),dot(dFdy(P),Tn)))+Bn*dot(g,vec2(dot(dFdx(P),Bn),dot(dFdy(P),Bn))))
      *min(.0011/max(px*px,1.e-8),900.)*(1.-smoothstep(.0012,.004,px)));
  }
  vec4 acqua=vec4(0.);
  vec3 Wx,Wy;
  if(moisture>.05&&reach>.01&&glossy&&vWheel.x<0.&&!plated&&!specchio){
    vec3 n=N*mat3(modelMatrix);
    // On level panels nothing runs until the wind takes it, and then aft. The
    // glass is waxier than the paint: there it starts sooner.
    float go=0.,steep=smoothstep(.12,.6,1.-sq(max(0.,n.y)));
    #ifndef LITE
      go=min(1.,4.*sillState.z);
    #endif
    steep=max(steep,max(.65*go,m==1?.5:0.));
    float back=n.z<0.&&go<.08?-1.:1.;
    vec2 q;
    if(axis.y>max(axis.x,axis.z)){q=vec2(vLocal.x,back*vLocal.z);Wx=vec3(1.,0.,0.);Wy=vec3(0.,-.3,back);}
    else if(axis.x>axis.z){
      q=vec2(vLocal.z,-vLocal.y);Wx=vec3(0.,0.,1.);Wy=vec3(0.,-1.,0.);
      #ifndef LITE
        // At speed the wind leans the runs on the flanks back.
        float a=min(1.15,4.*sillState.z);mat2 lean=mat2(cos(a),sin(a),-sin(a),cos(a));
        q=lean*q;Wx=vec3(0.,sin(a),cos(a));Wy=vec3(0.,-cos(a),sin(a));
      #endif
    }else{q=vec2(vLocal.x,-vLocal.y);Wx=vec3(1.,0.,0.);Wy=vec3(0.,-1.,0.);}
    acqua=acquaViva(q,px,sat(moisture*(m==1?1.:.85)*(.45+1.15*blot.g)),steep);
    // Seen along the panel they close up into a sheen, not into a comb.
    acqua.z*=reach*smoothstep(.06,.42,dot(N,V));
    Wx=mat3(modelMatrix)*Wx;Wy=mat3(modelMatrix)*Wy;
    // A film between the drops: the reflection swims a little.
    N=normalize(N+((blot.r-.5)*Tn+(spat.g-.5)*Bn)*.011*seam*moisture*reach);
    #ifndef LITE
    if(rain>.03&&(m<3||m==14)&&px<.009)N=sferzata(N,px);
    #endif
  }
  // Droplets are tiny lenses: each one carries its own small sky.
  microN=normalize(N+((bead.r-.5)*Tn+(bead.g-.5)*Bn)*1.7);
  // --- Light --------------------------------------------------------------
  #ifdef LITE
    float shade=bodyLight(P,N);
  #else
    // Glass carries the sun's own image: light.js averages it over the way
    // the car has just made, so that the glare swells and fades.
    float shade=m==1&&vWheel.x<0.?sunGlide(P):bodyLight(P,normalize(vNormal)*sign(dot(vNormal,N)));
    if(passId<.5)shade=max(0.,shade+dFdx(shade)*(.5-mod(floor(gl_FragCoord.x),2.)));
    if(shade>.003)shade*=ownShade(P,N);
  #endif
  vec3 H=normalize(V+sun);
  float nv=max(dot(N,V),.001),nl=max(0.,dot(N,sun)),nh=sat(dot(N,H)),vh=sat(dot(V,H));
  float f=pow5(1.-nv);
  // Behind a rain cloud the sun is a glow as wide as the sky, which the cube
  // already holds: no hard glint from it.
  vec3 R=reflect(-V,N),raggio=keyLight*3.14159265;
  float vivo=shade*(1.-smoothstep(.15,.7,rainCloud));
  vec3 beam=raggio*vivo;
  // The road shuts off the sky for whatever hangs close above it.
  float feet=vWheel.x<0.?mix(.3,1.,smoothstep(.02,.5,h+.22*N.y)):1.;
  float ao=mix(.06,1.,occ)*feet,so=mix(.12,1.,sat(occ*1.05))*mix(.5,1.,feet);
  vec3 ambient=ambientLight(N,P)*(1.-.081*forest);
  vec3 reflection=vec3(0.),color,sotto=vec3(-1.);
  // Water fills the scratches and floods the flake: wet lacquer is darker.
  float bagnato=.42*smoothstep(.05,.8,moisture);
  if(m==0){
    float top=max(base.r,max(base.g,base.b));
    // How much of the base coat is flake: dark and cool colours are
    // metallic, strong reds, yellows and whites carry only a little mica.
    // An order says it itself: none at all under a solid colour, half and more in a metallic.
    float grana=paintMix.x>.01?paintMix.x:.45,ordine=float(paintMix.x>.01);
    float mica=max(paintMix.x>=0.?ordine*(.52+.42*paintMix.x):lacca.w==2.?0.:mix(.88,.13,smoothstep(.2,.55,top))*(1.-lacca.x),max(.8*nacre,.9*lacca.y));
    // The flakes under a colour are dimmer than they look in the tin: twice
    // as much and the coat over them reads as satin plastic.
    // (An ordered metallic keeps its colour where the sun lies on it: a red goes to bright red, not to pink.)
    vec3 scale=pow(base,vec3(mix(.86,1.03,ordine)))*mix(1.05,1.16,ordine)+mix(.007,.003,ordine);
    // Pearl: the interference tint turns toward the edge of a panel, to blue
    // or to the colour that was ordered.
    float volta_=pow(1.-nv,1.56);
    // (Candy: the light goes through clear red twice, the flatter one looks the longer the way: from bright red to nearly black.)
    scale=mix(scale,candito(base,volta_),lacca.y);
    scale+=nacre*mix(vec3(.03,.008,-.012),dot(paintFlip,vec3(1.))>0.?.8*pow(paintFlip,vec3(2.2)):vec3(.02,.09,.2),volta_)*(.4+lumen(base));
    if(dot(paintFlip,vec3(1.))>0.)base=mix(base,pow(paintFlip,vec3(2.2)),.65*nacre*volta_);
    float edgeN=max(0.,1.-nv);
    float rug=mix(.3,.42,opaco);
    // The flake layer sees a wide cone of sky and trees around the mirror
    // direction: four taps of a coarse octave, so no texel edge shows.
    vec3 lean=normalize(mix(N,R,.72));
    vec3 u1=normalize(cross(lean,vec3(.31,.21,.93))),u2=cross(lean,u1);
    float wide=cubeTop-4.4;
    vec3 soft=.25*(mondo(P,h,normalize(lean+.27*u1+.12*u2),wide)+mondo(P,h,normalize(lean-.27*u1-.12*u2),wide)
                  +mondo(P,h,normalize(lean+.27*u2-.12*u1),wide)+mondo(P,h,normalize(lean-.27*u2+.12*u1),wide));
    float flop=mix(mix(1.15,.34,edgeN*edgeN),mix(1.42,.2,pow(edgeN,1.4)),ordine);
    // (In the shade the colour is fed by the lit wood around it as much as by the
    // blue above: red stays red there. Fed by the sky alone it went to soot.)
    // (A white sheet hands on light from half the world: with half of it from one direction there lay pink bands under every red maple.)
    float bianco=smoothstep(.3,.7,min(base.r,min(base.g,base.b)));
    soft=mix(soft,mix(vec3(lumen(soft)),soft,.35),bianco);mica*=1.-.6*bianco;
    vec3 pigment=base*mix(1.,.5,mica)*(mix(ambient,soft,mix(.45,.15,bianco))*ao+keyLight*nl*shade);
    vec3 flake=scale*mica*flop*(soft*so*1.05+beam*nl*ggx(nh,rug)*smithV(nv,nl,rug));
    #ifndef LITE
      // (single ones within a metre or two only: from farther off a pixel holds a hundred, that is the sheen, and white points looked like dust)
      float glitter=px<.0009?platelets(tex*mix(1.4,.55,grana),px*mix(1.4,.55,grana),N,Tn,Bn,H)*(.45+.75*grana)*(1.-smoothstep(.0003,.0009,px)):0.;
      flake+=beam*glitter*mix(vec3(lumen(scale)),scale,mix(.6,.82,ordine))*mica*(1.+nacre)*(.25+.75*nl)*(1.-.9*drip)*1.6;
    #endif
    // Clear coat: 4 percent straight on, a mirror along the edges.
    float F=.043+.957*f;
    vec3 env=opaco>.02?mondo(P,h,normalize(mix(R,N,.3*opaco)),cubeTop-mix(6.,3.4,opaco)):nitida(P,h,R,5.*gesso,Rx,Ry);
    reflection=env;
    F*=mix(1.,.5,opaco)*(1.-.55*gesso);
    // Water filling the last of the peel, and a sun the size it has.
    float a1=opaco>.02?mix(.12,.5,opaco):.02;a1=sqrt(a1*a1+min(.05,.35*bend));
    float a2=max(a1,.17);
    float Fs=(.043+.957*pow5(1.-vh))*mix(1.,.6,opaco);
    float sunMirror=ggx(nh,a1)*smithV(nv,nl,a1)*.92+ggx(nh,a2)*smithV(nv,nl,a2)*.08;
    pigment*=mix(vec3(1.),base/max(top,.02),.6*bagnato);
    sotto=(pigment*(1.-.75*bagnato)+flake*(1.-1.35*bagnato))*(1.-F)*.96;
    color=sotto+cieloSuRosso(env,base)*F*so+lampo(raggio*nl*Fs*sunMirror,4.)*vivo;
  }else{
    float a=max(rough*rough,.02);a=sqrt(a*a+min(.06,.35*bend));
    vec3 F0=mix(vec3(.04*mix(1.,.4,smoothstep(.38,.62,rough))),base,metal),T=vec3(0.);
    float lodR=specchio?lod0:max(lod0,cubeTop+1.2*log2(max(rough,.02))-.6);
    // What is polished holds a picture, what is grained holds a glow. And no
    // black plastic is blue: under a clear sky the eye knows it for grey.
    vec3 env;
    if(fibra.w>0.){T=safeNorm(fibra.xyz-N*dot(fibra.xyz,N));env=spazzolata(P,h,V,N,T);if(m==49||m==35)env=mix(vec3(lumen(env)),env,.3);}
    else env=rough<.13?nitida(P,h,R,specchio||rough<.08?0.:2.,Rx,Ry):mondo(P,h,rough>.45?normalize(mix(R,N,.35)):R,lodR);
    if(metal<.5&&rough>.3)env=mix(vec3(lumen(env)),env,.45);
    reflection=env;
    vec3 fondo=vec3(0.); // (what shows through a lens)
    if(vWheel.x<0.&&spenta(m)){fondo=spento(m,P,h,V,N,nv,ambient,px)*mix(.25,1.,occ);base*=.15;}
    vec3 body=fondo+base*(1.-metal)*((metal<.5&&rough>.3?mix(vec3(lumen(ambient)),ambient,.6):ambient)*ao+keyLight*nl*shade);
    vec3 Fs=F0+(1.-F0)*pow5(1.-vh);
    color=body+env*envSplit(F0,rough,nv)*so+lampo(raggio*nl*Fs*(fibra.w>0.?seta(H,N,T,max(.3*rough,.05),min(1.2*rough,.5))*(m==49?.2:1.):ggx(nh,a))*smithV(nv,nl,a),m==49?.8:fibra.w>0.?.9:5.)*vivo+base*(rinvio*fari_(P));
    if(metal>.5)color+=base*ambient*.1*ao;
  }
  // --- Glass --------------------------------------------------------------
  bool pane=false;
  if(m==1&&vWheel.x<0.){
    bool sport=wheelFinish.w<2.5;
    bool front=vLocal.z<(sport?-1.32:-1.98)||(!sport&&vLocal.z<-1.5&&vLocal.y<1.);
    bool camera=vLocal.y<(sport?.73:.9)&&!front;
    pane=!front&&!camera;
    if(pane){
      // The outer face mirrors; the inner one only through the tint, twice.
      // Dust, road film and the glass itself soften the picture, less so
      // where the eye skims along the pane.
      float F=.04+.96*f,skim=smoothstep(.55,.12,nv);
      vec3 env=nitida(P,h,R,mix(.6,0.,skim),Rx,Ry);
      reflection=env;
      vec3 d=(-V)*mat3(modelMatrix),inside;
      float rear=smoothstep(.25,.6,vLocal.z)*(1.-smoothstep(.5,.75,axis.x));
      #ifndef LITE
      if(sport){
        inside=cabinView(vLocal,V,reflection,shade);
        // The windscreen is clear; the side panes are toned, the rear one more:
        // whoever sits there is a shape with a cap, not a face.
        inside=inside*inside*mix(mix(.6,1.05,smoothstep(-.2,-.45,normalize(vFace).z)),.55,rear)*(.35+.65*lumen(ambient)/(.12+lumen(ambient)));
      }else
      #endif
      {
        // Seats and a driver against the light of the far windows. Behind the
        // post an estate or a pickup has dark privacy glass.
        float id=wheelFinish.w;
        vec4 luogo=fughe[7];
        if(luogo.x<=0.)luogo=vec4(sport?.9:id==7.?1.2:id==6.||id==8.?1.07:id==13.?1.6:.98,sport?.42:.12,sport?9.:1.02,-.62);
        float alto=smoothstep(.98,1.02,luogo.x),dietro_=smoothstep(-.01,.01,vLocal.z-luogo.y-.17)*(sport?0.:1.);
        inside=abitacolo(vLocal,d,px,ambient,textureLod(probe,-V,cubeTop-5.8).rgb,luogo,luogo.x+mix(.42,.5,alto),mix(.35,1.,alto),step(.5,acceso)*step(.5,chiguida.w),fract(plateInfo.x*.61803))
          *mix(vec3(.43,.46,.465),mix(vec3(.33,.345,.35),vec3(.16,.167,.172),alto),dietro_)+vec3(.0022,.0024,.0027)*(1.+2.*lumen(ambient));
      }
      float velata=rear>.5?glassTint.y:normalize(vFace).z<-.25?glassTint.z:glassTint.x;
      if(velata>=0.)inside*=mix(1.6,.05,sqrt(velata));
      inside*=1.-.94*fritta;
      env*=tetto_(normalize(vFace).y,nv,pow5(1.-nv),F);
      if(wheelFinish.w<.5&&lunotto.w>0.&&vFace.y>.75&&vLocal.z>.6)inside=mix(inside,vec3(.05,.03,.019)*(ambient+keyLight*.1),.8*serpentina(vLocal));
      float Fs=.04+.96*pow5(1.-vh);
      // A trace of dust on the outside catches the sun and the sky.
      #ifdef LITE
        const float patina=.42;
      #else
        const float patina=1.;
      #endif
      vec3 dustGlow=vec3(.0022,.0021,.002)*patina*(1.+1.8*dusty)*(.4+1.2*texture2D(fields,vLocal.zy*vec2(.5,.8)+plateInfo.x*.013).g)*(ambient*1.6+keyLight*nl*shade*1.6);
      // The inner face mirrors too, through a clear side pane more than through a dark one.
      #ifdef LITE
        const float dentro=.5;
      #else
        const float dentro=.24;
      #endif
      color=inside*(1.-F)+env*(F+dentro*F*(1.-F)*(1.-F))*mix(vec3(1.),vec3(.93,.985,1.),.6)*mix(.55,1.,so)+dustGlow+soleVetro(raggio,N,H,nv,nl,Fs,bend,120.)*vivo;
      color*=mix(.25,1.,smoothstep(.1,.6,occ));
    }else if(sport&&vLocal.z< -1.54&&abs(vLocal.x)>.38&&vLocal.y>.53){
      // Headlamp: thin optical coating, violet at the outer edge.
      vec3 n=normalize(vFace);
      vec3 axisL=normalize(vec3(.076*sign(vLocal.x),wheelFinish.w>1.5?.21:.285,-1.));
      float incidence=sat(dot(n,axisL));
      float caustic=smoothstep(.937,.999,incidence)*smoothstep(.59,.98,nv);
      float rim=1.-smoothstep(.73,.88,incidence);
      vec3 tint=wheelFinish.w>1.5?vec3(.219,.185,.126):vec3(.074,.173,.266);
      color+=(.03+.12*rim)*vec3(.41,.44,.68)*occ*lumen(ambient)*2.;
      color+=tint*(.25+1.9*lamps)*caustic*min(acceso,1.);
    }
  }
  if(m==11&&vWheel.x<0.&&script==false){
    // Retroreflective sheeting: a plate is a little brighter than its paper.
    color+=base*.05*lumen(ambient)*occ;
    color+=base*vec3(.75,.85,1.)*.35*max(lamps,0.)*min(acceso,1.)*sat(vLocal.z)*(1.-.55*smoothstep(-.05,.05,plateRear.x-vLocal.y+.02));
  }
  if(under>.01){
    // Pairs of ceiling lights above the lane at eight-metre intervals.
    float station=odometer+dot(P-playerPos,playerDir);
    float lampRow=.5-.5*cos(station*.7853981634);
    vec3 shine=tunnelHue*under;
    color+=shine*base*(.285+.456*lampRow)*(.37+.72*sat(N.y*.59+.35))*(1.-metal);
    vec3 spot=P+R*((6.28+playerPos.y-P.y)/max(.035,R.y));
    float x=abs(dot(spot-playerPos,vec3(-playerDir.z,0.,playerDir.x)));
    float edge=abs(mod(odometer+dot(spot-playerPos,playerDir),8.)-4.);
    float soft=exp(-abs(x-2.42)*2.454-max(0.,edge-1.)*1.477);
    color+=shine*soft*(.06+.9*f+.5*metal)*smoothstep(.11,.384,R.y)*4.;
  }
  if(drip>.002){
    // A drop on lacquer: the paint under it darker, the sky in its lower
    // rim, a hard point of sun.
    // Smaller than a pixel it is only a softer, slightly paler sheen.
    float Fw=.02+.5*pow5(1.-sat(dot(microN,V)));
    vec3 small_=textureLod(probe,reflect(-V,microN),cubeTop-5.).rgb;
    float resolved=1.-smoothstep(.0009,.0024,px);drip*=.25+.75*resolved;
    vec3 lens=color*mix(.97,.62+.3*sat(.5+.9*dot(microN-N,V)),resolved)+small_*(Fw+.012)*mix(.35,1.,resolved)
      +beam*.25*pow(sat(dot(microN,H)),220.)*resolved;
    color=mix(color,lens,drip);
  }
  if(acqua.z>.004){
    // The larger drops. Each takes the sky in from above and throws it on its
    // lower rim; its upper half shows the dark ground. The coat's own mirror
    // is gone under water, which is why drops stand out on a bright panel.
    vec3 wn=normalize(N+(Wx*acqua.x+Wy*acqua.y)*.9);
    float low=sat(.5+.5*acqua.y);low*=low;
    vec3 vault=min(textureLod(probe,normalize(roadUp+.5*wn),cubeTop-3.).rgb,vec3(4.));
    if(sotto.r<0.)sotto=m==1?color*.35:color*.7;
    // (what comes through has been on the paint, and from dark paint little comes back; beads too fine to make out are a haze, no white dust)
    float chiaro=m==1?.45:mix(.3,1.,smoothstep(.02,.35,lumen(base))),fino=.75*smoothstep(.0013,.0042,px);
    vec3 lens=sotto*mix(.4,1.5,low)+vault*(.012+.17*low*chiaro)
      +min(textureLod(probe,reflect(-V,wn),cubeTop-4.5).rgb,vec3(4.))*(.02+.98*pow5(1.-sat(dot(wn,V))))
      +beam*.3*pow(sat(dot(wn,H)),260.);
    color=mix(color,mix(lens,color*.88+vault*.03,fino),acqua.z);
  }
  #ifndef LITE
  {
    // Road film: next to nothing on a clean car, a smooth brown-grey haze
    // toward the sills and in the wake of the wheels as the drive goes on.
    float right=smoothstep(-.4,.4,vLocal.x);
    float dirt=mix(coatState.y,coatState.z,right)+.75*sporco,caked=mix(sillState.x,sillState.y,right)+.6*sporco;
    float low=1.-smoothstep(.08,.51,vLocal.y);
    float flung=1.-smoothstep(.043,.548,abs(abs(vLocal.x)-.866));
    float trail=smoothstep(-1.35,.76,vLocal.z)*flung+.22*low;
    float mineral=smoothstep(.362,.576,.54*blot.g+.57*spat.r);
    float aft=smoothstep(.3,.85,normalize(vFace).z)*(1.-smoothstep(.25,.75,vLocal.y));
    float veil=(.01+.6*dirt)*film+(.005+.45*dirt)*streak+(.015+.55*dirt)*(.6*low+.4*aft)*(.55+.45*film);
    float mask=(1.-smoothstep(.15,.83,vLocal.y+blot.r*.127))*(.5+.5*axis.z);
    grit=min(.85,veil+(.411+trail)*(.3*dirt+.6*caked)*mineral*mask);
    grit*=vWheel.x<0.&&m!=11&&!(m>=7&&m<=10)&&!pane?1.:0.;
  }
  #else
    grit=vWheel.x<0.&&!(m>=7&&m<=11)?sat((.1+.5*dusty+.6*sporco)*(1.-smoothstep(.2,.75,vLocal.y+.2*blot.r))*(.6+.6*spat.g)+dusty*.22*sat(N.y)*(.5+blot.g))*(1.-.8*moisture):0.; // rain washes it off
  #endif
  if(moisture>.05&&strada>.004&&vWheel.x<0.&&!(m>=7&&m<=11)&&!specchio){
    // Rain keeps a car clean and glossy. What a wet road adds, from nothing at the
    // start to all of it after two kilometres, is an even grey-brown haze: low on
    // the tail, in the lee of each wheel, never as high as the lamps. A run that
    // comes down through it leaves a thin clearer lane, no more.
    vec3 n=normalize(vFace);
    vec2 k=vec2(vLocal.x*.8+vLocal.z*.6,vLocal.y*.7),kx=vec2(dLx.x*.8+dLx.z*.6,dLx.y*.7),ky=vec2(dLy.x*.8+dLy.z*.6,dLy.y*.7);
    float nube=textureGrad(fields,k+.31,kx,ky).g,alto=vLocal.y+.1*(nube-.5);
    float coda_=smoothstep(.1,.7,n.z)*(1.-smoothstep(.24,.62,alto));
    float scia_=axis.x*smoothstep(-1.5,-.7,vLocal.z)*(1.-smoothstep(.14,.5,alto))*.8;
    float latte=strada*sat(moisture*1.3)*max(coda_,scia_)*(.75+.5*nube)*(1.-.3*acqua.w)*(pane?.3:1.)*(plated?.3:1.);
    color=mix(color,vec3(.142,.131,.115)*(mix(ambient,vec3(lumen(ambient)),.5)*ao+keyLight*nl*shade),.4*latte*(1.-.5*metal));
  }
  if(grit>.002){
    vec3 earth=mix(vec3(.15,.135,.115),vec3(.045,.039,.032),sat(moisture))*(ambient*ao+keyLight*nl*shade);
    color=mix(color,earth,grit*(1.-.6*metal));
  }
  if((m==45||m>54&&m<58)&&vWheel.x<0.)color=coperchio(color,P,h,V,px,shade);
  color=segni(color,m==0,usura,sat(moisture),ambient*ao+keyLight*nl*shade);
  color*=1.-.95*taglio;
  float leafy=leaves*smoothstep(.6,.88,normalize(vNormal).y)*float(vWheel.x<0.);
  if(leafy>.001&&(m<=3||m==14||m==18)){
    float shaded;
    vec4 leaf=fallen(vLocal.xz,px,leafy,shaded);
    color*=1.-.62*shaded*(1.-leaf.a);
    color=mix(color,leaf.rgb*(ambient*ao*1.1+keyLight*(nl*shade+.03))+.02*reflection*moisture,leaf.a);
  }
  // Snow (neve.js): swept and blown clear on the road, a hand thick on a car that has stood all night.
  // (under a snow cloud light comes from all sides and paint has no glow of its own)
  if(m==0&&vWheel.x<0.)color*=1.-.17*snowCover*rainCloud;
  if(snowCover>.01&&vWheel.x<0.&&m!=6&&!script){
    vec3 top;float caldo=canna(m)||(m==5||m==17||m==4)&&vLocal.z>1.4&&vLocal.y<.5?1.:m>=7&&m<=10?.75:plated?.7:0.;
    vec3 su=normalize(vNormal);if(dot(su,V)<0.)su=-su;
    vec2 manto=neveAuto(vLocal,normalize(vFace),dLx,dLy,occ,rest,caldo,pane||m==1?1.:0.,top)*snowCover;
    if(manto.x+manto.y>.003){
      vec3 nn=normalize(su+mat3(modelMatrix)*top);
      vec3 luce=neveLuce(P,nn,shade,mix(.55,1.,ao));
      color=mix(color,luce*vec3(.56,.52,.47),sat(manto.y));
      // (thin, it is blue as skimmed milk)
      color=mix(color,luce*mix(vec3(.84,.92,1.04),vec3(1.),sat(manto.x*1.4-.4)),sat(manto.x));
    }
  }
  if(vWheel.x>=0.){
    // The wheel code was tuned on grey light; the golden light of a forest
    // road turned iron to clay. Feed it a calmer, dimmer fill. (Rubber: pneumatici.js, only a torn wall is left to do here.)
    bool rubber=m==6;
    vec3 fill=mix(vec3(lumen(ambient)),ambient,.45)*(rubber?.42:.85);
    color=rollingSurface(rubber?color:color*mix(.12,1.,occ),m,fill,reflection,shade);
    if(m==17&&vLocal.x<.051){
      // Lapped iron: the grain runs round the disc, so the sun and the sky
      // stretch into a bow tie through the hub that stays put as it turns.
      vec3 arm=P-modelMatrix[3].xyz,grain=normalize(cross(N,arm));
      float th=dot(grain,H),tv=dot(grain,normalize(V+roadUp));
      vec3 steel=vec3(.46,.455,.45)*(fill*.35+reflection*.4);
      color=mix(color,steel,.62)+(beam*exp(-th*th*150.)*.045+fill*exp(-tv*tv*16.)*.55)*vec3(1.,.99,.97)*occ;
    }
    if(snowCover>.01&&!rubber){
      // What the road throws up packs into the barrel of the rim.
      float r=length(vLocal.yz),giro=atan(vLocal.z,vLocal.y);
      vec4 k1=texture2D(fields,vec2(giro*.63662+plateInfo.x*.013,r*2.3+.2)),k2=texture2D(fields,vec2(giro*2.86479,r*7.1+vLocal.x*5.));
      float clot=.6*k1.g+.4*k2.b,q=.12+.8*smoothstep(.5,.6,clot+.34*smoothstep(.72,1.,r/max(wheelFinish.x,.05))-.1*sat(vWheel.x)-.06);
      if(m==17)q*=.1; // (the discs are warm)
      color=mix(color,neveLuce(P,N,shade,mix(.35,1.,occ))*mix(vec3(.5,.47,.43),vec3(.84,.84,.83),smoothstep(.55,.72,clot)),q*snowCover);
    }
  }
  #ifndef LITE
    if(m==3&&vWheel.x<0.){
      color=archLiner(color,ambient);
      // (the arch is packed with it, grey, all but where the tyre rubs)
      if(snowCover>.01)color=mix(color,neveLuce(P,N,shade,mix(.3,.8,occ))*vec3(.56,.53,.49),.75*snowCover*smoothstep(.44,.6,.6*texture2D(fields,vLocal.zy*1.1).g+.4*texture2D(fields,vLocal.zx*4.3+.3).b));
    }
    // Exhaust tips: straw to violet to blue where the steel ran hot, soot
    // inside the mouth.
    if((m==5||m==15)&&vWheel.x<0.&&vLocal.z>1.9&&vLocal.y<.46&&abs(vLocal.x)>.3){
      float deep=1.-smoothstep(.0,.16,wheelFinish.w<.5?2.262-vLocal.z:wheelFinish.w<1.5?2.352-vLocal.z:wheelFinish.w<2.5?2.23-vLocal.z:2.44-vLocal.z);
      float heat=(1.-deep)+.25*(blot.r-.5);
      vec3 temper=mix(mix(vec3(1.),vec3(1.02,.82,.52),smoothstep(.05,.35,heat)),vec3(.5,.45,.85),smoothstep(.4,.8,heat));
      color*=temper;
      color*=mix(1.,.18,smoothstep(.55,.1,occ));
    }
  #endif
  color*=interiorShade;
  if(vHeat>.0001){
    float patina=.943+.057*cos(length(vLocal.yz)*989.);
    float t=vHeat*patina;
    color+=vec3(1.48*t,.686*t*t,.113*t*t*t);
  }
  // --- Lamps --------------------------------------------------------------
  float running=acceso>1.5?1.:acceso*smoothstep(.02,.2,lamps);
  float stop=brake*min(acceso,1.);
  #ifdef LITE
    vec2 pair=vLocal.z<0.?mirrorLamps.xy:mirrorLamps.zw;
    float power=mix(pair.x,pair.y,smoothstep(-.167,.167,vLocal.x));
    running*=power;stop*=power;
  #endif
  float lit=0.;
  if(vWheel.x<0.&&vLocal.z>0.){
    float kind=floor(vFaro.z*127./40.+.5),high=vFaro.w*.127;
    vec2 at=vFaro.xy;
    if(m==8||m==9){
      // The guide sits a centimetre behind its lens: shift its image
      // against the housing with the view.
      vec3 eye=V*mat3(modelMatrix);
      vec2 look=eye.xy/max(.35,abs(eye.z)),slide=look*.007/max(high,.006),frame=at;
      at.y-=slide.y;if(kind>2.5)at.x-=slide.x;
      float q=kind<1.5?abs(at.y):kind<2.5?max(abs(at.x),abs(at.y)):length(at);
      float body=1.-smoothstep(.7,1.12,q),core=exp(-q*q*4.2);
      // Moulded ribs across the guide, seen only from close by.
      float ribs=kind<1.5?.5+.5*cos(vLocal.x*1100.):.5+.5*cos(length(at)*26.);
      float near=1.-smoothstep(.0004,.0012,px);
      body*=1.-.22*ribs*near;
      if(m==9){
        // On the coaches the running lamp is a thin tube round the lens.
        bool tube=wheelFinish.w>2.5;
        float shape=tube?.45+.75*nv*nv:.13+.42*body+.62*core;
        if(kind<1.5&&!tube){
          // A tube of light in a chamber: hot along its upper side, its glow
          // dying away over the finned wall behind, dark where the lens ends.
          float t=at.y/.4,y=frame.y*high-look.y*.021;
          shape=(.5*exp(-t*t*1.3)+.68*exp(-sq(t-.14)*6.))*(1.-.1*ribs*near)
            +.3*celle(vLocal.x,look.x,px)/(1.+sq(y/.0085))*(1.-.75*smoothstep(.78,1.02,abs(frame.y)));
        }
        float e=shape*(running*.8+stop*(tube?1.5:2.7));
        color=color*.35+ember(e);
        lit=max(running,stop);
      }else{
        float chips=.72+.55*(.5+.5*cos(vLocal.x*420.))*(.5+.5*cos(vLocal.y*420.));
        chips=mix(1.,chips,1.-smoothstep(.002,.006,px));
        // Each block is a cup: a lit lower lip, a shaded upper one.
        float lip=smoothstep(.6,.95,max(abs(frame.x),abs(frame.y)));
        color*=mix(1.15-.35*frame.y,.35,lip)*(kind<2.5?celle(vLocal.x*.6,look.x,px)*1.3:1.);
        color=color*.8+ember((.06*running*(.6+.4*body)+stop*(.5*body+2.1*core+.3)*(wheelFinish.w==13.||wheelFinish.w==18.?.45:1.))*chips);
        lit=stop;
      }
    }else if(m==7){
      // Clear red polycarbonate over a dark chamber, lit from the side by
      // the guide next to it.
      float d=vFaro.w*.127;
      vec3 eye=V*mat3(modelMatrix);
      float cell=d<.1?celle(vLocal.x,eye.x/max(.35,abs(eye.z)),px):1.;
      // Under the guide the glossy floor holds its image, cut up by the fins.
      float leak=.85*cell/(1.+sq((d+.003)/.0095))+.3*cell*exp(-sq((d-.0135)/.0019));
      color=color*mix(1.,.4+.8*cell,step(d,.1))+ember((running*.42+stop*1.15)*leak+.012*running+.02*stop);
      // Reflex reflector prisms.
      float prism=(1.-smoothstep(.001,.003,px))*.5*step(.1,d);
      color*=1.-prism*(.5+.5*cos(vLocal.x*900.)*cos(vLocal.y*900.));
    }else if(m==10&&vLocal.z>.7){
      float body=1.-smoothstep(.55,1.05,kind<1.5?abs(at.y):max(abs(at.x),abs(at.y)));
      float cells=1.-(1.-smoothstep(.001,.004,px))*.4*smoothstep(.3,.5,abs(fract(vLocal.x*70.)-.5));
      color=color*mix(.45,1.,body)*cells+vec3(.86,.93,1.)*reverse*min(acceso,1.)*(.4+2.6*body)*cells;
    }else if(m!=1||!pane){
      // Red light spilling on the paint and trim beside a lit lamp.
      float d=vFaro.w*.127;
      if(d<.12){
        float spill=(exp(-d*42.)-.0065)*(running*.11+stop*.42);
        color+=vec3(1.,.012,.035)*spill*(.25+lumen(base)*1.3+.25*f)*mix(.35,1.,occ);
      }
    }
  }
  if(m>54&&m<58&&vLocal.z<0.&&vWheel.x<0.)color+=fari(vec3(.88,.94,1.))*(min(acceso,1.)*3.*lamps*dietroVetro(m,V,N));
  if(m==10&&vLocal.z<=.7&&vWheel.x<0.){
    if(vLocal.z< -1.38&&wheelFinish.w<2.5){
      // Narrow forward lobe, a slower roll-off on a raised lamp at
      // oblique angles. Keep the glass edges beneath the white point.
      bool classic=wheelFinish.w>1.5;
      vec3 bulb=fari(classic?vec3(1.,.823,.614):vec3(.766,.891,1.));
      float lobe=nv*nv;
      float flux=(.3+.52*lobe+.452*lobe*lobe)*(.7+lamps*2.6);
      flux*=mix(.67,1.,occ);
      if(vLocal.y<.53)flux*=classic?.533:.762;
      color=.676*min(color,vec3(.53))+bulb*flux*1.1*min(acceso,1.);
    }else{
      float beamOut=pow(sat(-normalize(V*mat3(modelMatrix)).z),6.);
      // (a car of 1969 has no light on by day)
      float epoca=wheelFinish.w==16.||wheelFinish.w==19.||wheelFinish.w==20.?0.:1.; // (1969, 1950, 1952)
      float caldo=conca(m)?ardente(V,px):1.;
      color+=fari(mix(vec3(1.,.82,.56),vec3(.86,.93,1.),epoca))*min(acceso,1.)*(.35*epoca+lamps*(1.1+5.*beamOut))*caldo;
      // By day the strip is the running light of a car under way, brighter
      // than sunlit paint. The older cars drive on their warm bulbs instead.
      vec3 giorno=mix(vec3(.9,.95,1.),vec3(.6,.48,.33),step(5.5,wheelFinish.w)*step(wheelFinish.w,8.5));
      color+=fari(giorno)*(epoca*min(acceso,1.)*(1.-smoothstep(.02,.3,lamps))*(1.3+9.*beamOut)*caldo);
    }
  }
  if(m>=7&&m<=9)color*=1.-.9*taglio;
  if(m==13&&vWheel.x<0.){
    // The ambers of the later cars are deep lenses: prisms across a dark cup, bright where the lamp stands behind them.
    if(wheelFinish.w>12.5)color*=mix(.62,.3+.7*(.5+.5*cos(vLocal.x*880.))*(.5+.5*cos(vLocal.y*880.))+.25*nv*nv,1.-smoothstep(.0012,.0035,px));
    color+=vec3(1.,.33,.015)*(.1+.25*min(lamps,1.))*running*(wheelFinish.w>12.5?.35+.9*nv*nv:1.);
  }
  #ifdef LITE
    if(m>=7&&m<=10)color*=mix(.25,1.,power);
  #endif
  float tag=surfaceTag;
  // The mask in alpha keeps a sharp silhouette in the shutter pass and
  // marks a lit lamp for the lens.
  if((m==9||m==8)&&lit>.1)tag+=.116;
  // The lamps of the working cars (servizio.js, which throws their light): 1 a trooper parked by the road, slow, red on the left half and blue on the
  // right; 2 the same on duty; 3 the amber beacons of the plow, turning; 4 and 5 the school bus, amber in turn while it slows down, red once it stands; 6 the pumper's red ones.
  if(beacon>.5&&vWheel.x<0.&&(m==7||m==12||m==13)){
    // (red never more than twice a second, all lamps of a car together never more than three times, a tenth of a second to rise and to fall: quicker ones can bring on a fit. A quarter on top of the number: burning steadily, for whoever has asked for less motion.)
    float on=0.,t=clock+.02;
    bool calm=fract(beacon)>.2;
    if(beacon<2.5){
      if(m!=13&&vLocal.y>1.42){
        float q=fract(beacon<1.5?clock*.8+(m==12?.5:0.):t*1.3+(m==12?.5:0.));
        on=calm?.8:beacon<1.5?smoothstep(0.,.06,q)*(1.-smoothstep(.4,.46,q)):smoothstep(0.,.14,q)*(1.-smoothstep(.3,.44,q))*2.;
      }
    }else if(beacon<3.5){
      if(m==13&&(vLocal.y>2.7||vLocal.y>2.35&&vLocal.z>3.)){float a=clock*7.5+(vLocal.x>0.?3.1416:0.);on=calm?.9:.22+2.2*pow(.5+.5*dot(normalize(V.xz+1.e-4),vec2(cos(a),sin(a))),9.);}
    }else if(beacon>5.5){
      if(m==7&&vLocal.y>1.35){float q=fract(t+(vLocal.x>0.?.5:0.));on=calm?.8:smoothstep(0.,.12,q)*(1.-smoothstep(.36,.5,q))*1.8;}
    }else if(vLocal.y>2.64&&vLocal.y<2.86||beacon>4.5&&vLocal.x<-1.2&&vLocal.z>-2.5&&vLocal.z<-1.7){ // (the eight lamps at the edge of the roof, and the two on the stop arm)
      float q=fract(t*.95+(vLocal.y>2.6?(vLocal.x>0.?.5:0.):vLocal.y>1.5?.5:0.));
      on=float(m==(beacon<4.5?13:7))*(calm?.8:smoothstep(0.,.11,q)*(1.-smoothstep(.42,.53,q))*1.6);
    }
    color+=(m==12?vec3(.1,.3,1.):m==13?vec3(1.,.42,.03):vec3(1.,.07,.04))*on*3.2;
    tag+=.116*min(on,1.);
  }
  gl_FragColor=vec4(aerial(max(color,vec3(0.)),P),tag);
#endif
}`
