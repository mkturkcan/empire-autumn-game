import * as T from 'three'
import {measure} from './impronta.js'
import {basse,coda} from './coda.js'
import {liveryShader,officinaShader,emptyOrder,emptyPlate} from './livery.js'
import {rollingFragment} from './rolling.js'
import {glazing} from './glazing.js'
import {lettering,letters} from './targhe.js'
import {real} from './route.js'
import {modelOf} from './fleet.js'
import {fugheGLSL,fugheOf} from './fughe.js'
import {abitacoloGLSL} from './abitacolo.js'
import {vista,specchioGLSL} from './specchio.js'
import {luceGLSL,autoGLSL} from './neve.js'
import {personaGLSL} from './persona.js'
import {lite} from './leggero.js'
import {palpebre} from './palpebre.js'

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
  const g=data.body,{position,finish}=g.attributes
  if(g.attributes.faro)return data
  if(modelOf(data.model??data.id).file==='2')data.palpebre=palpebre(g)
  if(modelOf(data.model??data.id).file==='0')togliFili(g)
  if(/^(summit|crossover|trooper)$/.test(modelOf(data.model??data.id).file))tergi(g)
  const bassa=basse[modelOf(data.model??data.id).file];if(bassa)coda(g,data,bassa)
  const p=position.array,f=finish.array,n=position.count,idx=g.index.array
  const out=new Int8Array(4*n)
  for(let i=0;i<n;i++)out[4*i+3]=127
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
  data.faroBox=new T.Vector4(box[0],box[1],(box[2]+box[3])/2,(box[3]-box[2])/2)
  data.specchi=mirrorGlass(g)
  data.lunotto=rearGlass(g)
  data.pianta=measure(g)
  data.assi=new T.Vector4(data.offset,-data.front,-data.rear,data.radius??0) // w: radius of the tyres (impronta.js)
  return data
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
function mirrorGlass({attributes:{position,finish,normal}}){
  const p=position.array,f=finish.array,b=[9,-9,9,-9]
  for(let i=0;i<position.count;i++){
    const m=f[2*i],x=p[3*i],y=p[3*i+1],z=p[3*i+2]
    if(m!==1&&m!==5||x<.84||y<.8||z<-1.4||z>.1||Math.abs(normal.getZ(i))<.8)continue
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
  off(){this.bare=true;for(const m of this.list){delete m.defines.LIVREA;m.needsUpdate=true}this.list.clear()}}
export function livrea(car){
  const p=car.params,m=car.material,d=p?.disegno?.value
  if(livree.bare||!lite||!m?.defines||m.defines.LIVREA||!(p.coachFinish?.value.x>.5||p.paintTwo?.value.w>.5||d&&(d[0].x>.5||d[0].y>-.5)))return
  if(!livree.ready){livree.wait.add(car);return}
  m.defines.LIVREA=1;m.needsUpdate=true;livree.list.add(m)
}
export const coachVertex=source=>source
  .replace('attribute vec2 finish;','attribute vec2 finish;\nattribute vec4 faro;\nvarying vec4 vFaro;\nuniform vec4 wheelFinish;')
  .replace('vLocal=position;','vLocal=position;vFaro=faro;')
  // The packets carry the cast script of an earlier marque on the tail band.
  // Drop it here: the packets, and the hashes other modules keep of them,
  // stay as they are.
  .replace(/(gl_Position=projectionMatrix[^;]*;)/,`$1
  if(finish.x==11.&&wheelFinish.w<2.5&&position.z>1.6&&abs(position.x)<.32&&position.y>(wheelFinish.w<1.5?.62:.655))gl_Position=vec4(0.,0.,-2.,1.);
  // The coach-built bodies carry a wide European plate on a black holder. The
  // New York plate is painted on the holder; the wide one only stuck out.
  if((finish.x==11.||finish.x==12.)&&(wheelFinish.w>8.5||wheelFinish.w>2.5&&wheelFinish.w<5.5))gl_Position=vec4(0.,0.,-2.,1.);
  // The two pickups share one bed rail; the narrower body wore it like a wire
  // stretched across the tail.
  if(finish.x==2.&&position.y>1.395&&position.z>1.2&&(wheelFinish.w==11.||wheelFinish.w==4.))
    gl_Position+=projectionMatrix*viewMatrix*modelMatrix*vec4((wheelFinish.w==11.?-.05:-.022)*position.x,0.,0.,0.);`)

export function coachUniforms(params,data,common){
  params.targhe={value:letters()}
  Object.assign(params,riflesso)
  // 0 parked and dark, 1 lamps on demand, 2 running lights always lit.
  params.acceso={value:data.lite?1:2}
  params.leaves={value:0}
  params.dusty={value:0}
  params.specchi={value:data.specchi??new T.Vector4()}
  params.lunotto={value:data.lunotto??new T.Vector4()}
  // The gaps between the panels; the full bodies have them cut into the sheet
  // and need only the last entry, the place of the seats.
  // An order from the garage (Motor.setOrder); -1 and 0 leave the car as it is.
  params.paintTwo={value:new T.Vector4(0,0,0,0)};params.paintMix={value:new T.Vector4(-1,0,-1,0)};params.paintFlip={value:new T.Vector3()}
  params.disegno={value:emptyOrder().map(v=>new T.Vector4(...v))};params.targa={value:emptyPlate().map(v=>new T.Vector4(...v))}
  params.wheelRGB={value:new T.Vector4(0,0,0,-1)};params.caliperRGB={value:new T.Vector4()}
  params.glassTint={value:new T.Vector4(-1,-1,-1,0)};params.sporco={value:0};params.strada={value:data.lite?.6:0}
  params.fughe={value:fugheOf(modelOf(data.model??data.id).file).map((v,i)=>new T.Vector4(...data.via||i===7||i===2||i===3?v:[0,0,0,0]))}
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
    return R+(playerPos+roadUp*1.224-probeAt[k])*.025641*sqrt(sqrt(max(textureLod(probe,R,log2(float(textureSize(probe,0).x))-4.).a,0.)));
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
    if(misura>.5)wall=.025641*sqrt(sqrt(max(textureLod(probe,R,top-3.).a,0.))); // (presso() of specchio.js: how far away it is)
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
    float mica=mix(.88,.22,smoothstep(.2,.62,max(paint.r,max(paint.g,paint.b)))),e=1.-nv,F=.04+.96*e*e*e*e*e;
    vec3 beam=keyLight*(shade*3.14159265*(1.-rainCloud))*nl;
    vec3 coat=paint*mix(1.,.46,mica)*(ambientLight(N,P)*open+keyLight*nl*shade)
      +(pow(paint,vec3(.76))*1.2+.012)*mica*mix(1.12,.5,e*e)*(soft*open*1.05+beam*.42*lobo(nh,nv,nl,.38));
    // (Seen from the seat, sun and eye both graze the door: less light gets
    // through the lacquer to the flakes, and more of them lie askew.)
    float g=1.-sat(dot(V,H)),Fs=.04+.96*g*g*g*g*g;
    return coat*(1.-F)*.96+env*F*open+beam*Fs*(lobo(nh,nv,nl,.032)*.9+lobo(nh,nv,nl,.15)*.05);
  }
`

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
${rollingFragment}
uniform vec4 disegno[11]; // the order (livery.js): the cabin reads its leather too
${personaGLSL}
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
// Linear reflectance, roughness and metalness of each tagged material.
// Metals keep their mirror colour in base.
vec3 finishColor(int m,out float rough,out float metal){
  rough=.5;metal=0.;
  if(m==0){rough=.05;return paintRGB;}
  if(m==1){rough=.03;return vec3(.012,.015,.018);}
  if(m==2){rough=.07;return vec3(.009,.0095,.011);}
  if(m==3){rough=.55;return vec3(.02,.0205,.022);}
  if(m==4){rough=.3;metal=1.;return vec3(.5,.51,.53);}
  if(m==5){rough=.05;metal=1.;return vec3(.6,.612,.625);}
  if(m==6){rough=.82;return vec3(.0175,.0178,.0182);}
  if(m==7){rough=.08;return vec3(.16,.004,.004);}
  if(m==8||m==9){rough=.1;return vec3(.2,.008,.007);}
  if(m==10){rough=.12;return vec3(.3,.31,.32);}
  if(m==11){rough=.4;return vec3(.7,.72,.73);}
  if(m==12){rough=.4;return vec3(.01,.08,.32);}
  if(m==13){rough=.12;return vec3(.4,.115,.005);} // brighter, the sun burns it to white on film
  if(m==14){rough=.16;return vec3(.02,.021,.024);}
  if(m==15){
    rough=.32;metal=1.;
    if(vWheel.x>=0.&&coachFinish.z>.5)return pow(forgedRim(coachFinish.z),vec3(1.35));
    return vec3(.2,.21,.225);
  }
  if(m==16){rough=.22;return caliperRGB.w>.5?pow(caliperRGB.rgb,vec3(2.2)):vec3(.42,.012,.006);}
  if(m==17){rough=.34;metal=1.;return vec3(.36,.35,.335);}
  if(m==18){rough=.62;return vec3(.0225,.0228,.0235);}
  if(m==19){rough=.6;return vec3(.008,.009,.01);}
  if(m==20){rough=.7;return vec3(.13,.1,.066);}
  return vec3(.05);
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
  vec3 g=vWheel.x<0.?vLocal+(R*mat3(modelMatrix))/k:vec3(1.2,0.,1.6);
  float s=mix(.14,1.,smoothstep(0.,1.05,length(max(abs(g.xz)-vec2(.62,1.8),0.))));
  #ifdef RICCO
  // Beside a wall as high as a car the ground sees half of the sky, a stride farther on nearly all of it. (Without that the yellow line
  // shone out of the hollow of a wet door as if the car were not there.)
  s*=.5+.5*max(abs(g.x)-.93,0.)/sqrt(max(sq(max(abs(g.x)-.93,0.))+1.44*step(abs(g.z),2.4),1e-4));
  #endif
  return s;
}
// Rough coats and flake: a wide cone of it, the guess will do.
vec3 mondo(vec3 P,float h,vec3 R,float lod){
  float giu,k=stima(h,R,giu);
  #ifdef RICCO
  if(misura>.5){
    vec3 d=incontroLargo(P,R,giu,dot(R,roadUp),k),e=min(max(textureLod(probe,d,lod).rgb,vec3(0.)),vec3(9.));
    return giu>0.&&k>.75*giu?e*piedi(R,k):e;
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
  vec3 c=blur>0.?fuso(d,max(blur,log2(max(big,1.)))):big<1.2?nitido(d):textureGrad(probe,d,gx,gy).rgb;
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
float bodyLight(vec3 P,vec3 N){
  shadeLite=true;
  #ifdef LITE
    return surfaceLight(P,N);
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
    if(shadeFarPixel>0.&&w<1.)sunlit+=(1.-w)*(farShadow(p)-1.);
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
#ifndef LITE
// The car's own shadow on itself (src/sagoma.js): wing on deck, mirrors on
// doors, body on wheels. The map rides with the car.
float ownShade(vec3 P,vec3 N){
  if(sagomaOn<.5)return 1.;
  vec3 s=(sagomaVP*vec4(P+N*.011+sun*.012,1.)).xyz*.5+.5;
  if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.))))return 1.;
  vec2 t=vec2(1./1024.);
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
#ifdef RICCO
// Water on the body, the short way (acquaViva above is the long one): one run in some strips, wandering, thin above and heavy below, and beads
// of two sizes. Slope of its face from rim to rim, and how much of the pixel it covers.
vec3 perle(vec2 q,float px,float amount,float steep){
  vec3 w=vec3(0.);
  float id=floor(q.x/.038);vec3 h=hash33(vec2(id,7.3));
  float k=(q.y+3.*h.x-clock*(.006+.05*h.z*h.z))/(.16+.42*h.y),g=fract(k);h=hash33(vec2(id*1.7+3.1,floor(k)));
  if(h.x<.38*amount*steep){
    float r=.0011+.0015*g+.0012*smoothstep(.93,.99,g),v=max(r,.62*px),x=(q.x-(id+.5)*.038-(h.y-.5)*.018-.0045*sin(q.y*17.+6.3*h.z))/v;
    w=vec3(clamp(x,-1.,1.),.15,smoothstep(1.4,.6,abs(x))*r/v*smoothstep(0.,.12,g)*(.3+.7*g*g));
  }
  for(int i=0;i<2;i++){
    float big=float(i),cell=mix(.0165,.041,big);vec2 c=floor(q/cell);vec3 b=hash33(c+31.7+57.*big);
    if(b.z>=mix(.2+.65*amount,.5*amount,big))continue;
    float r=mix(.0009+.0027*b.x*b.x,.003+.0033*b.x*b.x,big)*(1.25-.35*steep),v=max(r,.62*px);
    vec2 d=(q-(c+.5)*cell-(vec2(b.y,fract(b.z*17.3))-.5)*max(0.,cell-2.3*v))/v;
    float cover=smoothstep(1.+.45*px/v,1.-.45*px/v,length(d))*sq(r/v);
    if(cover>w.z)w=vec3(d,cover);
  }
  return w;
}
// The cabin behind tinted glass, the short way (abitacolo.js has the long one, with people): seat backs, shelf or rear bench, dashboard
// and wheel as dark outlines before the light of the windows beyond. luogo as there: belt line, front seats, rear bench, dashboard.
vec3 interno(vec3 p,vec3 d,float px,vec3 sky,vec3 fuori,vec4 luogo,float tetto,float sport){
  float e=.004+px;
  vec3 s=vec3(d.x<0.?-1.:1.,d.y<0.?-1.:1.,d.z<0.?-1.:1.),b=max(abs(d),vec3(1.e-3));
  float lato=(.74-s.x*p.x)/b.x,testa=((s.z<0.?-luogo.w:mix(luogo.z+.55,1.6,sport))-s.z*p.z)/b.z,cielo=(s.y>0.?tetto-p.y:p.y-luogo.x+.75)/b.y,t=max(.05,min(lato,min(testa,cielo)));
  vec3 q=p+d*t,c=vec3(.0118,.0116,.0114)*sky*(.4+1.2*smoothstep(-.35,.25,q.y-luogo.x));
  float aperto=smoothstep(-e,e,q.y-luogo.x-.02)*smoothstep(-e,e,tetto-.07-q.y)*step(t,cielo-.001);
  if(lato<=t)aperto*=smoothstep(-e,e,abs(q.z-luogo.y-.17)-.05);
  c=mix(c,(vec3(.02,.024,.027)*sky+fuori*vec3(.1,.106,.112)),aperto);
  float giu=(p.y-luogo.x+.01)/b.y,za=p.z+d.z*giu;
  if(s.y<0.&&giu>0.&&giu<t&&za<luogo.w+.34){c=vec3(.017,.0172,.0178)*sky;t=giu;}
  for(int i=0;i<2;i++){
    bool dietro=(i==0)==(d.z>0.);
    float z=dietro?luogo.z:luogo.y,k=(z-p.z)*s.z/b.z;
    if(k<=0.||k>=t||dietro&&sport>.5)continue;
    vec2 a=(p+d*k).xy-vec2(0.,luogo.x);
    float o=dietro?cassa(a+vec2(0.,.3),vec2(.64,.36),.1):sedile(vec2(abs(a.x)-.355,a.y));
    // (the piping along the seams catches the light)
    c=mix(c,vec3(.0098,.0095,.0092)*sky*(.3+.9*smoothstep(-.3,.24,a.y))*(.7+.3*smoothstep(0.,.05,-o)+2.2*exp(-sq((o+.012)/(.004+px)))),1.-smoothstep(-e,e,o));
  }
  float kv=(luogo.w+.27-p.z)*s.z/b.z;
  if(kv>0.&&kv<t){vec2 v=(p+d*kv).xy-vec2(-.355,luogo.x-.05);float r=length(v);c=mix(c,vec3(.005)*sky,.9-.9*smoothstep(-e,e,min(abs(r-.18)-.012,max(abs(v.y+.02)-.018,r-.18))));}
  giu=(p.y-luogo.x-.033)/b.y;za=p.z+d.z*giu;
  if(sport>.5&&d.z<0.&&s.y<0.&&giu>0.&&za>.69&&za<1.6)c=vec3(.0245,.0248,.0262)*sky*mix(1.,.6,smoothstep(.01,.004,abs(length(vec2(abs((p+d*giu).x)-.46,(za-1.03)*1.6))-.12)));
  return c;
}
#endif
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
      if(fughe[0].w>0.){
        vec3 faccia=normalize(vFace);
        float o=fuga(vLocal,faccia),v=max(.0021,.5*px);
        m=panno(m,vLocal,faccia);
        if(m==0||m==2||m==18)taglio=sat((v-.0021-o)/px+.5)*.0021/v;
      }
    }
  #endif
  vec3 base=finishColor(m,rough,metal);
  if(m>20)base=officinaMat(m,rough,metal);
  if(vWheel.x<0.){
    sguardo=(-V)*mat3(modelMatrix);
    vec4 plate=registration(vLocal,m,px,rise);
    if(plate.w>0.){base=plate.rgb;m=11;rough=.4;metal=0.;occ=max(occ,.9);N=normalize(mat3(modelMatrix)*vec3(0.,.12,vLocal.z>0.?1.:-1.));if(dot(N,V)<0.)N=-N;}
    #ifdef RICCO
    else if(m==11&&wheelFinish.w<2.5&&vLocal.z>1.6&&vLocal.y>.5&&abs(vLocal.x)<.3){m=5;metal=1.;rough=.16;base=vec3(.62,.63,.64);} // (the white half of the model's name is metal too)
    #endif
    if(m==0&&plateInfo.y>.5)base=trooperPaint(base,vLocal,vFace,px);
    #if defined(LIVREA)||!defined(LEGGERO)
    if(m==0&&paintTwo.w>.5)base=mix(base,paintTwo.rgb,divisa(vLocal,normalize(vFace),px));
    if(m==0&&(coachFinish.x>.5||disegno[0].x>.5||disegno[0].y>-.5))base=veste(base,vLocal,vFace);
    #endif
  }else if(wheelRGB.w>=0.&&vFinish.x<20.5&&(m==15||m==4))base=pow(max(wheelRGB.rgb,vec3(.03)),vec3(2.2));
  if(m==0)base=pow(max(base,vec3(.02)),vec3(2.2))*.97+.0055;
  #ifdef RICCO
  bool vetro=false,sport=wheelFinish.w<2.5;
  float umido=sat(.78*damp+.54*rain),bagnato=.42*smoothstep(.05,.8,umido);
  if(vWheel.x<0.){
    // Door mirrors hold the road the car has just left, horizon and all.
    if((m==1||m==5)&&specchi.z>0.&&abs(vFace.z)>.7&&abs(abs(vLocal.x)-specchi.x)<specchi.z+.004&&abs(vLocal.y-specchi.y)<specchi.w+.004){
      N=mat3(modelMatrix)*vec3(sign(vLocal.x)*(abs(vLocal.x)-specchi.x-.2),.09+vLocal.y-specchi.y,1.);
      m=5;metal=1.;rough=.02;base=vec3(.72,.77,.8);occ=1.;
    }else if(m==1&&lunotto.w>0.&&vFace.y>.75&&abs(vLocal.z-lunotto.y)<lunotto.w*1.2){
      // The rear screen is a shallow dome: it holds the sky between the crowns of both verges.
      vec2 q=vec2(vLocal.x,dot(vec2(vLocal.z-lunotto.y,lunotto.x-vLocal.y),vec2(cos(lunotto.z),sin(lunotto.z))));
      float turn=q.x*(.48+.6*q.x*q.x),tilt=lunotto.z+.5*q.y;
      N+=mat3(modelMatrix)*(vec3(sin(turn),cos(turn)*cos(tilt),cos(turn)*sin(tilt))-normalize(vFace));
    }
    vetro=m==1&&!(vLocal.z<(sport?-1.32:-1.98)||!sport&&vLocal.z<-1.5&&vLocal.y<1.||vLocal.y<(sport?.73:.9));
    if(sport){
      // Badges: satin chrome on dark paint, black chrome on light paint. THORNE in satin alloy across the band of the tail.
      if(metal>.5&&vLocal.z>2.1&&vLocal.y>.5&&vLocal.y<.62&&abs(vLocal.x)<.24){base=mix(vec3(.68,.69,.7),vec3(.05,.052,.056),smoothstep(.36,.5,lumen(paintRGB)));rough=.27;occ=max(occ,.7);}
      float band=wheelFinish.w<.5?.68:wheelFinish.w<1.5?.689:.682;
      if(vLocal.z>2.1&&abs(vLocal.y-band)<.023&&abs(vLocal.x)<.3&&(m==2||m==15||m==3)){
        float ink=marque(vec2(vLocal.x,vLocal.y-band),vec2(dLx.x,dLx.y),vec2(dLy.x,dLy.y),.0245,.036,wheelFinish.w<.5?.074:.08).x;
        N=mix(N,mat3(modelMatrix)*vec3(.12*vLocal.x,.1,1.),(1.-smoothstep(.25,.3,abs(vLocal.x)))*(1.-smoothstep(.015,.023,abs(vLocal.y-band))));
        occ=max(occ,.45+.4*ink);base=mix(vec3(.009,.0095,.011),vec3(.62,.63,.64),ink);metal=ink;rough=mix(.07,.24,ink);m=2;
      }
    }
    N/=max(length(N),1.e-4);if(dot(N,V)<0.)N=-N;
  }
  #endif
  vec3 R=reflect(-V,N),H=normalize(V+sun);
  float nv=max(dot(N,V),.02),nl=max(0.,dot(N,sun)),f=pow5(1.-nv),shade=nl>0.?bodyLight(P,N):0.;
  float opaco=m!=0?0.:paintMix.z>=0.?paintMix.z:coachFinish.y==1.?.5:0.;if(opaco>.02)rough=mix(.3,.6,opaco);
  float a=max(rough*rough,.02),lucido=1.-smoothstep(.2,.5,rough),lod=rough<.13?max(0.,log2(max(length(dFdx(R)),length(dFdy(R)))*.5*exp2(cubeTop)+1.e-4)):cubeTop+1.2*log2(rough)-.6;
  #ifdef RICCO
  vec3 env=rough<.13&&misura>.5?nitida(P,h,R,0.,dFdx(R),dFdy(R)):mondo(P,h,R,lod); // (each thing where it stands now, at the full picture rate: specchio.js)
  #else
  vec3 env=mondo(P,h,R,lod);
  #endif
  vec3 amb=ambientLight(N,P),F=mix(vec3(.043),base,metal);F+=(1.-F)*f*lucido;
  vec3 disco=keyLight*(3.14159265*nl*shade*(1.-.9*rainCloud)); // the sun as a mirror shows it: behind a closed deck there is none
  float ao=mix(.06,1.,occ)*(vWheel.x<0.?mix(.3,1.,smoothstep(.02,.5,h+.22*N.y)):mix(.12,1.,occ));
  vec3 color=base*(1.-metal)*(m==0?mix(.62,1.12,nv):1.)*(amb*ao+keyLight*nl*shade)
    +env*F*mix(.12,1.,occ)+disco*min(ggx(sat(dot(N,H)),a)*smithV(nv,nl,a),24.)*F;
  #ifdef RICCO
  if(m==0){
    // Flakes under a clear coat, as in the full paint (below): they take in a wide cone of sky and trees, bright where one looks straight at
    // the panel, dark along its edges. (One coarse look at the surroundings where the full paint takes four.)
    float top=max(base.r,max(base.g,base.b)),grana=paintMix.x>.01?paintMix.x:.45,ordine=float(paintMix.x>.01),nacre=max(paintMix.y,float(coachFinish.y==2.)),edge=1.-min(nv,1.),nh=sat(dot(N,H));
    float mica=max(paintMix.x>=0.?ordine*(.52+.42*paintMix.x):mix(.88,.13,smoothstep(.2,.55,top)),.8*nacre),rug=mix(.3,.42,opaco);
    vec3 scale=pow(max(base,vec3(1.e-4)),vec3(mix(.86,1.03,ordine)))*mix(1.05,1.16,ordine)+mix(.007,.003,ordine),volta=max(paintFlip,vec3(0.));
    float giro=pow(max(edge,1.e-4),1.5),tinto=float(volta.r+volta.g+volta.b>0.);
    if(nacre>0.){volta*=volta;scale+=nacre*mix(vec3(.03,.008,-.012),mix(vec3(.02,.09,.2),.8*volta,tinto),giro)*(.4+lumen(base));base=mix(base,volta,.65*nacre*giro*tinto);}
    vec3 soft=mondo(P,h,normalize(mix(N,R,.72)),cubeTop-3.7);
    float flop=mix(mix(1.15,.34,edge*edge),mix(1.42,.2,giro),ordine),feet=vWheel.x<0.?mix(.3,1.,smoothstep(.02,.5,h+.22*N.y)):1.,so=mix(.12,1.,sat(occ*1.05))*mix(.5,1.,feet);
    vec3 pigment=base*mix(1.,.5,mica)*(mix(amb,soft,.45)*ao+keyLight*nl*shade);
    float Fc=(.043+.957*f)*mix(1.,.5,opaco);
    // (water fills the scratches and floods the flake: wet lacquer is darker)
    color=(pigment*(1.-.75*bagnato)+scale*mica*flop*(1.-1.35*bagnato)*(soft*so*1.05+disco*ggx(nh,rug)*smithV(nv,nl,rug)))*(1.-Fc)*.96+env*Fc*so+disco*min(ggx(nh,a)*smithV(nv,nl,a)*.92+ggx(nh,.17)*smithV(nv,nl,.17)*.08,24.)*Fc;
  }
  if(vetro){
    // Glass: what is inside through the tint, the world on its outer face.
    vec4 luogo=fughe[7];
    if(luogo.x<=0.)luogo=vec4(sport?.9:wheelFinish.w==7.?1.2:wheelFinish.w==6.||wheelFinish.w==8.?1.07:wheelFinish.w==13.?1.6:.98,sport?.42:.12,1.02,-.62);
    float alto=smoothstep(.98,1.02,luogo.x),Fg=.04+.96*f,velata=normalize(vFace).z>.35?glassTint.y:normalize(vFace).z<-.25?glassTint.z:glassTint.x;
    vec3 dentro=interno(vLocal,(-V)*mat3(modelMatrix),px,amb,min(textureLod(probe,-V,cubeTop-5.8).rgb,vec3(4.)),luogo,luogo.x+(sport?.34:mix(.42,.5,alto)),float(sport));
    if(velata>=0.)dentro*=mix(1.6,.05,sqrt(velata));
    if(wheelFinish.w<.5&&lunotto.w>0.&&vFace.y>.75&&vLocal.z>.6)dentro=mix(dentro,vec3(.05,.03,.019)*(amb+keyLight*.1),.8*serpentina(vLocal));
    color=(dentro+vec3(.0012,.0012,.0011)*(amb*1.6+keyLight*(nl*shade*1.6)))*(1.-Fg)+env*Fg*mix(.55,1.,occ)+disco*(min(ggx(sat(dot(N,H)),.03)*smithV(nv,nl,.03),24.)*Fg);
    color*=mix(.25,1.,smoothstep(.1,.6,occ));
  }else
  #endif
  if(m==1&&vWheel.x<0.)color=vec3(.016,.0175,.019)*amb+env*(.05+.95*f)*mix(.55,1.,occ)+disco*(min(ggx(sat(dot(N,H)),.03)*smithV(nv,nl,.03),24.)*(.05+.95*f));
  #if defined(RICCO)&&!defined(LIVREA)
  if(umido>.05&&vWheel.x<0.&&(m<3||m==7||m==14)&&px<.004&&metal<.5){
    // Beads that sit and runs that trickle down whatever is steep: each takes the sky in from above and throws it on its lower rim.
    vec3 axis=abs(normalize(vFace)),wx=vec3(1.,0.,0.),wy=vec3(0.,-1.,0.);vec2 q=vec2(vLocal.x,-vLocal.y);
    if(axis.y>max(axis.x,axis.z)){q=vLocal.xz;wy=vec3(0.,-.3,1.);}else if(axis.x>axis.z){q=vec2(vLocal.z,-vLocal.y);wx=vec3(0.,0.,1.);}
    vec3 w=perle(q,px,sat(umido*.9*(.45+1.15*texture2D(fields,vLocal.xz*vec2(1.82,.74)+vLocal.y+.235).g)),max(1.-smoothstep(.4,.88,axis.y*axis.y),m==1?.5:0.));
    if(w.z>.004){
      vec3 wn=safeNorm(N+mat3(modelMatrix)*(wx*w.x+wy*w.y)*.9);float low=sat(.5+.5*w.y);low*=low;
      vec3 lens=color*(m==1?.35:.72)*mix(.4,1.5,low)+min(textureLod(probe,safeNorm(roadUp+.5*wn),cubeTop-3.).rgb,vec3(4.))*(.018+(m==1?.2:.15)*low)
        +min(textureLod(probe,reflect(-V,wn),cubeTop-4.5).rgb,vec3(4.))*(.02+.98*pow5(1.-sat(dot(wn,V))))+keyLight*(shade*nl*.9*pow(max(sat(dot(wn,H)),.001),260.));
      color=mix(color,lens,w.z*smoothstep(.06,.42,nv));
    }
  }
  #endif
  color*=1.-.95*taglio;
  #if defined(RICCO)&&!defined(LIVREA)
  if(snowCover>.01&&vWheel.x<0.&&m!=6){
    // Snow and salt, by the rules of the full paint (neveAuto): a crust in corners and on ledges, grey powder over tail and flanks; a hand thick on a car
    // that has stood all night. What is warm keeps clean.
    vec4 k1=texture2D(fields,vLocal.xz*vec2(.53,.71)+vLocal.y*.21),k2=texture2D(fields,vLocal.xz*3.1+vLocal.yx*vec2(.9,.6)+.31);
    vec3 nf=normalize(vFace),luce=(vec3(lumen(amb))*1.15+keyLight*(nl+.05)*shade)*vec3(.84,.92,1.12); // (snow swallows the red first, neveLit)
    float clot=k1.g-.5,crumb=.6*k2.g+.4*k2.b-.5,freddo=snowCover*((m==5||m==17||m==4)&&vLocal.z>1.4&&vLocal.y<.5?0.:m>=7&&m<=11?.28:1.);
    float crust=smoothstep(0.,.1,.8-.8*smoothstep(.45,.9,occ)+.36*clot+.34*crumb+.2*smoothstep(-.2,1.7,vLocal.z)-.27)*smoothstep(.62,.9,nf.y+.25*crumb)*(m==1?.1:1.);
    crust=max(crust,smoothstep(.45,.75,nf.y+.2*crumb)*smoothstep(1.6,1.9,vLocal.z)*(1.-smoothstep(.72,.9,vLocal.y))*smoothstep(-.12,.08,clot+.8*crumb));
    crust=mix(crust,smoothstep(.36,.56,nf.y+.22*crumb+.12*clot),rest)*freddo;
    float sale=.82*smoothstep(1.35,2.,vLocal.z)*smoothstep(.1,.6,nf.z)*(1.-smoothstep(.22,.92,vLocal.y+.3*clot))+.5*smoothstep(.45,.8,abs(nf.x))*(1.-smoothstep(.1,.6,vLocal.y+.35*clot));
    color=mix(color,luce*vec3(.56,.52,.47),sale*(.35+.65*smoothstep(.3,.7,.6*k2.r+.4*k1.a))*(m==1?.25:1.)*(1.-.5*rest)*freddo);
    color=mix(color,luce*mix(vec3(.84,.92,1.04),vec3(1.),sat(crust*1.4-.4)),crust);
  }
  #else
  if(snowCover>.01&&rest>.5&&vWheel.x<0.&&m!=6)color=mix(color,vec3(.755,.857,1.)*(vec3(lumen(amb))*1.15+keyLight*(nl+.05)*shade),snowCover*smoothstep(.5,.86,normalize(vNormal).y));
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
      #ifdef RICCO
      if(m>6&&m<10){
        // The guide a centimetre behind its lens, its glow dying away over the fins (celle), dark where the lens ends.
        vec3 eye=V*mat3(modelMatrix);float gx=eye.x/max(.35,abs(eye.z)),gy=eye.y/max(.35,abs(eye.z)),kind=floor(vFaro.z*127./40.+.5),high=vFaro.w*.127;
        vec2 at=vFaro.xy;at.y-=gy*.007/max(high,.006);
        float q=kind<1.5?abs(at.y):kind<2.5?max(abs(at.x),abs(at.y)):length(at),body=1.-smoothstep(.7,1.12,q),core=exp(-q*q*4.2),cell=celle(vLocal.x*(m==8?.6:1.),gx,px);
        if(m==9){
          float t=at.y*2.5,shape=kind<1.5&&sport?.5*exp(-t*t*1.3)+.68*exp(-sq(t-.14)*6.)+.3*cell/(1.+sq((vFaro.y*high-gy*.021)/.0085))*(1.-.75*smoothstep(.78,1.02,abs(vFaro.y))):sport?.13+.42*body+.62*core:.45+.75*min(nv*nv,1.);
          color=color*.35+ember(shape*(running*.8+stop*(sport?2.7:1.5)));
        }else if(m==8){
          color*=mix(1.15-.35*vFaro.y,.35,smoothstep(.6,.95,max(abs(vFaro.x),abs(vFaro.y))))*(kind<2.5?cell*1.3:1.);
          color=color*.8+ember(.06*running*(.6+.4*body)+stop*(.5*body+2.1*core+.3));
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
      #ifdef RICCO
      // Red light spilling on the paint and trim beside a lit lamp.
      if((m<7||m==18)&&!vetro&&vFaro.w<.94)color+=vec3(1.,.012,.035)*((exp(-vFaro.w*5.334)-.0065)*(running*.11+stop*.42)*(.25+lumen(base)*1.3+.25*f)*mix(.35,1.,occ));
      #endif
    }
    if(m==10&&vLocal.z<=.7)color+=fari(vec3(.86,.93,1.))*min(acceso,1.)*(.45+2.2*lamps)*nv*nv;
    if(m==13)color+=vec3(1.,.33,.015)*.3*running;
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
  vec3 base=finishColor(m,rough,metal);
  if(m>20)base=officinaMat(m,rough,metal); // meshes of the garage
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
  if(m==0)base=pow(max(base,vec3(.02)),vec3(2.2))*.97+.0055;
  // opaco: 0 a gloss coat, .5 satin, 1 matt.
  float opaco=m!=0?0.:paintMix.z>=0.?paintMix.z:coachFinish.y==1.?.5:0.,satin=smoothstep(0.,.5,opaco),nacre=m!=0?0.:max(paintMix.y,float(coachFinish.y==2.));
  bool glossy=m==0||m==1||m==2||m==7||m==14;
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
    float mica=max(paintMix.x>=0.?ordine*(.52+.42*paintMix.x):mix(.88,.13,smoothstep(.2,.55,top)),.8*nacre);
    // The flakes under a colour are dimmer than they look in the tin: twice
    // as much and the coat over them reads as satin plastic.
    // (An ordered metallic keeps its colour where the sun lies on it: a red goes to bright red, not to pink.)
    vec3 scale=pow(base,vec3(mix(.86,1.03,ordine)))*mix(1.05,1.16,ordine)+mix(.007,.003,ordine);
    // Pearl: the interference tint turns toward the edge of a panel, to blue
    // or to the colour that was ordered.
    float volta_=pow(1.-nv,1.56);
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
    vec3 pigment=base*mix(1.,.5,mica)*(mix(ambient,soft,.45)*ao+keyLight*nl*shade);
    vec3 flake=scale*mica*flop*(soft*so*1.05+beam*nl*ggx(nh,rug)*smithV(nv,nl,rug));
    #ifndef LITE
      float glitter=platelets(tex*mix(1.4,.55,grana),px*mix(1.4,.55,grana),N,Tn,Bn,H)*(.45+.75*grana);
      flake+=beam*glitter*mix(vec3(lumen(scale)),scale,mix(.6,.82,ordine))*mica*(1.+nacre)*(.25+.75*nl)*(1.-.9*drip)*1.6;
    #endif
    // Clear coat: 4 percent straight on, a mirror along the edges.
    float F=.043+.957*f;
    vec3 env=opaco>.02?mondo(P,h,normalize(mix(R,N,.3*opaco)),cubeTop-mix(6.,3.4,opaco)):nitida(P,h,R,0.,Rx,Ry);
    reflection=env;
    F*=mix(1.,.5,opaco);
    // Water filling the last of the peel, and a sun the size it has.
    float a1=opaco>.02?mix(.12,.5,opaco):.02;a1=sqrt(a1*a1+min(.05,.35*bend));
    float a2=max(a1,.17);
    float Fs=(.043+.957*pow5(1.-vh))*mix(1.,.6,opaco);
    float sunMirror=ggx(nh,a1)*smithV(nv,nl,a1)*.92+ggx(nh,a2)*smithV(nv,nl,a2)*.08;
    sotto=(pigment*(1.-.75*bagnato)+flake*(1.-1.35*bagnato))*(1.-F)*.96;
    color=sotto+env*F*so+lampo(raggio*nl*Fs*sunMirror,4.)*vivo;
  }else{
    float a=max(rough*rough,.02);a=sqrt(a*a+min(.06,.35*bend));
    vec3 F0=mix(vec3(m==6?.022:.04),base,metal);
    float lodR=specchio?lod0:max(lod0,cubeTop+1.2*log2(max(rough,.02))-.6);
    // What is polished holds a picture, what is grained holds a glow. And no
    // black plastic is blue: under a clear sky the eye knows it for grey.
    vec3 env=rough<.13?nitida(P,h,R,specchio||rough<.08?0.:2.,Rx,Ry):mondo(P,h,rough>.45?normalize(mix(R,N,.35)):R,lodR);
    if(metal<.5&&rough>.3)env=mix(vec3(lumen(env)),env,.45);
    reflection=env;
    vec3 body=base*(1.-metal)*((metal<.5&&rough>.3?mix(vec3(lumen(ambient)),ambient,.6):ambient)*ao+keyLight*nl*shade);
    vec3 Fs=F0+(1.-F0)*pow5(1.-vh);
    color=body+env*envSplit(F0,rough,nv)*so+lampo(raggio*nl*Fs*ggx(nh,a)*smithV(nv,nl,a),5.)*vivo;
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
        inside=abitacolo(vLocal,d,px,ambient,textureLod(probe,-V,cubeTop-5.8).rgb,luogo,luogo.x+mix(.42,.5,alto),mix(.35,1.,alto),step(.5,acceso),fract(plateInfo.x*.61803))
          *mix(vec3(.43,.46,.465),mix(vec3(.33,.345,.35),vec3(.16,.167,.172),alto),dietro_)+vec3(.0022,.0024,.0027)*(1.+2.*lumen(ambient));
      }
      float velata=rear>.5?glassTint.y:normalize(vFace).z<-.25?glassTint.z:glassTint.x;
      if(velata>=0.)inside*=mix(1.6,.05,sqrt(velata));
      if(wheelFinish.w<.5&&lunotto.w>0.&&vFace.y>.75&&vLocal.z>.6)inside=mix(inside,vec3(.05,.03,.019)*(ambient+keyLight*.1),.8*serpentina(vLocal));
      // On glass the sun stays small and hot; a film of dust spreads a little.
      float a=.017,Fs=.04+.96*pow5(1.-vh);
      a=a*a+min(.03,.35*bend);
      float n2=max(nh*nh,.05),scatto=exp((1.-1./n2)/a)/(3.14159265*a*n2*n2)+.05*ggx(nh,.13);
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
      color=inside*(1.-F)+env*(F+dentro*F*(1.-F)*(1.-F))*mix(vec3(1.),vec3(.93,.985,1.),.6)*mix(.55,1.,so)+dustGlow+lampo(raggio*nl*2.*Fs*scatto*smithV(nv,nl,.03),4.)*vivo;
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
    vec3 lens=sotto*mix(.4,1.5,low)+vault*(m==1?.02+.2*low:.018+.15*low)
      +min(textureLod(probe,reflect(-V,wn),cubeTop-4.5).rgb,vec3(4.))*(.02+.98*pow5(1.-sat(dot(wn,V))))
      +beam*.3*pow(sat(dot(wn,H)),260.);
    color=mix(color,lens,acqua.z);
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
    vec3 top;float caldo=(m==5||m==17||m==4)&&vLocal.z>1.4&&vLocal.y<.5?1.:m>=7&&m<=10?.75:plated?.7:0.;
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
    // road turned rubber and iron to clay. Feed it a calmer, dimmer fill.
    bool rubber=m==6||(m==3&&length(vLocal.yz)>wheelFinish.x);
    vec3 fill=mix(vec3(lumen(ambient)),ambient,.45)*(rubber?.42:.85);
    color=rollingSurface(color*mix(.12,1.,occ),m,fill,reflection,shade);
    if(rubber)color=mix(vec3(lumen(color)),color,.6)*.8;
    // The tread has run over a summer of dust: dark grey. The bumper's shade
    // on it is that of the car as a whole, so half of it stays off.
    #ifndef LITE
      if(m==6)color+=vec3(.034,.0332,.032)*(1.-smoothstep(.5,.9,abs(normalize(vFace).x)))*(ambient*mix(.45,1.,occ)+keyLight*nl*shade)*mix(1.,.5,sat(moisture));
    #endif
    #ifdef LITE
    if(rubber){
      // Rubber that has seen a summer of roads: greyer than black, the sidewall
      // with its lettering, ribs and rim guard, dust ground into both.
      float r=length(vLocal.yz),k=sat((r-wheelFinish.x)/(wheelFinish.y-wheelFinish.x)),giro=atan(vLocal.z,vLocal.y),fermo=1.-sat(vWheel.x);
      float fianco=smoothstep(.45,.85,abs(normalize(vFace).x)),chiaro=1.-smoothstep(.0014,.006,px);
      float grana=texture2D(fields,vec2(giro*.9+plateInfo.x*.013,k*.35)).g,strisce=texture2D(fields,vec2(giro*3.1,k*.06+.4)).r;
      float arco=abs(abs(giro)-1.5708),riga=step(abs(k-.55),.105)*step(arco,.62);
      float lettere=fermo*riga*step(.22,fract(giro*17.))*step(.3,hash21(vec2(floor(giro*17.),3.7)))*step(.25,fract((k-.445)*9.5+.5*step(.5,hash21(vec2(floor(giro*17.),8.1)))));
      float coste=fermo*step(abs(k-.83),.06)*step(.45,fract(giro*48.));
      // Tread: four grooves round it, fine cuts across the ribs between them.
      float corsa=(1.-fianco)*(1.-smoothstep(.0025,.009,px)),u_=vLocal.x/wheelFinish.z;
      float intagli=1.-.8*corsa*max(1.-smoothstep(.035,.055+px/wheelFinish.z,min(abs(abs(u_)-.2),abs(abs(u_)-.58))),
        fermo*chiaro*step(.8,fract(giro*22.+sign(u_)*.35*abs(u_)+.37*floor(abs(u_)*2.6+.5))));
      float solco=1.-.5*exp(-sq((k-.13)/.022))-.35*exp(-sq((k-.73)/.014));
      float polvere=sat((.026+.08*dusty)*(.35+.9*smoothstep(.35,1.,k)*fianco+.5*(1.-fianco))*(.35+1.1*grana+.5*(strisce-.5)))*(1.-.85*sat(moisture));
      vec3 gomma=mix(vec3(.0125,.0123,.0122)*mix(1.2,1.,fianco)*(1.+chiaro*fianco*(.55*lettere+.3*coste))*mix(1.,solco,fianco*chiaro),vec3(.092,.082,.069),polvere)*intagli;
      float volta=1.-.6*smoothstep(.1,.95,vWheel.y/wheelFinish.y);
      color=color*.55+gomma*(ambient*.62+keyLight*nl*shade)*mix(.3,1.,occ)*volta*mix(1.,.55,sat(moisture));
    }
    #endif
    if(m==17&&vLocal.x<.051){
      // Lapped iron: the grain runs round the disc, so the sun and the sky
      // stretch into a bow tie through the hub that stays put as it turns.
      vec3 arm=P-modelMatrix[3].xyz,grain=normalize(cross(N,arm));
      float th=dot(grain,H),tv=dot(grain,normalize(V+roadUp));
      vec3 steel=vec3(.46,.455,.45)*(fill*.35+reflection*.4);
      color=mix(color,steel,.62)+(beam*exp(-th*th*150.)*.045+fill*exp(-tv*tv*16.)*.55)*vec3(1.,.99,.97)*occ;
    }
    if(snowCover>.01){
      // What the road throws up packs into the barrel of the rim and between the blocks of the tread, and dries grey on the sidewall.
      float r=length(vLocal.yz),giro=atan(vLocal.z,vLocal.y),lato=smoothstep(.45,.85,abs(normalize(vFace).x));
      vec4 k1=texture2D(fields,vec2(giro*.63662+plateInfo.x*.013,r*2.3+.2)),k2=texture2D(fields,vec2(giro*2.86479,r*7.1+vLocal.x*5.));
      float clot=.6*k1.g+.4*k2.b,q;
      if(rubber)q=mix(.5*smoothstep(.48,.62,clot)*mix(1.,.45,sat(vWheel.x)),.22+.5*smoothstep(.45,.62,clot+.1*(r-wheelFinish.x)/max(.02,wheelFinish.y-wheelFinish.x)),lato);
      else q=.12+.8*smoothstep(.5,.6,clot+.34*smoothstep(.72,1.,r/max(wheelFinish.x,.05))-.1*sat(vWheel.x)-.06);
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
        color=color*.8+ember((.06*running*(.6+.4*body)+stop*(.5*body+2.1*core+.3))*chips);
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
      color+=fari(vec3(.86,.93,1.))*min(acceso,1.)*(.35+lamps*(1.1+5.*beamOut));
      // By day the strip is the running light of a car under way, brighter
      // than sunlit paint. The older cars drive on their warm bulbs instead.
      vec3 giorno=mix(vec3(.9,.95,1.),vec3(.6,.48,.33),step(5.5,wheelFinish.w)*step(wheelFinish.w,8.5));
      color+=fari(giorno)*min(acceso,1.)*(1.-smoothstep(.02,.3,lamps))*(1.3+9.*beamOut);
    }
  }
  if(m>=7&&m<=9)color*=1.-.9*taglio;
  if(m==13&&vWheel.x<0.)color+=vec3(1.,.33,.015)*(.1+.25*min(lamps,1.))*running;
  #ifdef LITE
    if(m>=7&&m<=10)color*=mix(.25,1.,power);
  #endif
  float tag=surfaceTag;
  // The mask in alpha keeps a sharp silhouette in the shutter pass and
  // marks a lit lamp for the lens.
  if((m==9||m==8)&&lit>.1)tag+=.116;
  if(beacon>.5&&(m==7||m==12)&&vLocal.y>1.48){
    // Slow alternating flash: red on the left half, blue on the right.
    float phase=fract(clock*.8+(m==12?.5:0.));
    float on=smoothstep(0.,.06,phase)*(1.-smoothstep(.4,.46,phase));
    color+=(m==12?vec3(.1,.3,1.):vec3(1.,.07,.04))*on*3.2;
    tag+=.116*on;
  }
  gl_FragColor=vec4(aerial(max(color,vec3(0.)),P),tag);
#endif
}`
