// Isaac Sim / OpenUSD export of a REAL route (?route=<id>), page side.
// Loaded on demand by tools/export-usd.mjs (--route / --all-real) into a
// game page opened with ?test=1&route=<id>; the game never imports it.
//
// It reads the scene the game builds rather than re-deriving it: road
// chunks ("Strada • <d> m": road, hill, hard, sign), every InstancedMesh
// the streaming forest puts around the camera (trees, scanned boulders,
// crags, ground cover, far crowns; the trees are made in src/export-alberi.js),
// houses, landmarks, street furniture and walls (src/export-casa.js), wires, lamps, parked cars, water, far terrain
// and the sign survey. Grass, far forest and forest floor are grown on the
// GPU in the game; here they are planted again from the same maps.
// Surfaces map to the scanned Poly Haven set the game's shader samples
// (texture names scan:<id>/..., glTF image names, the bark / ground layer
// tables), and the stage references those files directly (export/textures,
// copied once by the tool). What exists only as shader code (leaf colours,
// repainted boards, windows) is baked into small shared textures.
//
// Frame: +X UTM 18N grid east, +Y grid north, +Z up, metres, origin at the
// road centreline at d0 (customLayerData.georef has its UTM and WGS84).
import * as T from 'three'
import {real,roadPoint,heading,grade,bank,curve,alpine,landCover,terrainHeight,groundPoint,offRoad,LENGTH,PAVE,SPAN,sprints,sections,bridges,towns} from './route.js'
import {roadSigns} from './sign-sites.js'
import {faces as signFaces} from './sign-layout.js'
import {GROUND} from './terreno.js'
import {conifer} from './route.js'
import {farAt,farLand} from './real-far.js'
import {crown} from './scatter.js'
import {foliageMaps} from './vegetation.js'
import {alberi,lookOf,speciesOf,inAir,airStep,SLOTS} from './export-alberi.js'
import {varieta} from './aghi.js'
import {mix as flora} from './miscela.js'
import {lamps} from './lumi.js'
import {models as fleet} from './fleet.js'
import {raccogli,classi,CLASSI,Stile,dividi,srgb8} from './export-casa.js'
import * as U from './usd-writer.js'
import {roadSuns} from './meridiana.js'

const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const {sin,cos,atan2,PI,abs,min,max,floor,round,hypot,sqrt}=Math
const rad=PI/180,deg=180/PI
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
const lat=v=>+(v*SPAN).toFixed(3) // lanes are drawn at the nominal width and scaled to the road's bench
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const mixv=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d',{willReadFrequently:true})]}
const encode=(cn,type='image/png',q=.92)=>new Promise(res=>cn.toBlob(b=>b.arrayBuffer().then(x=>res(new Uint8Array(x))),type,q))
async function image(url){const b=await (await fetch(url)).blob();return createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'})}
function pixels(bmp,w=bmp.width,h=bmp.height){const [c,x]=canvas(w,h);x.drawImage(bmp,0,0,w,h);return {c,x,d:x.getImageData(0,0,w,h)}}
function attr(a,n=a?.itemSize){
  if(!a)return null
  const out=new Float32Array(a.count*n)
  for(let i=0;i<a.count;i++){out[i*n]=a.getX(i);if(n>1)out[i*n+1]=a.getY(i);if(n>2)out[i*n+2]=a.getZ(i);if(n>3)out[i*n+3]=a.getW(i)}
  return out
}
function triangles(g){
  const count=g.index?g.index.count:g.attributes.position.count
  const n=Number.isFinite(g.drawRange.count)?min(count,g.drawRange.start+g.drawRange.count):count
  const s=g.drawRange.start||0
  if(g.index)return Uint32Array.from(g.index.array.subarray(s,n))
  return Uint32Array.from({length:n-s},(_,i)=>i+s)
}
function vertexNormals(P,I){
  const N=new Float32Array(P.length)
  for(let t=0;t<I.length;t+=3){
    const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3
    const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2]
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
    for(const k of [a,b,c]){N[k]+=nx;N[k+1]+=ny;N[k+2]+=nz}
  }
  for(let i=0;i<N.length;i+=3){const l=hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l}
  return N
}
// Keep only the listed triangles, renumbering their vertices.
function pick(P,I,faces,extra=[]){
  const map=new Map(),idx=new Uint32Array(faces.length*3),src=[]
  faces.forEach((t,k)=>{for(let j=0;j<3;j++){const v=I[t*3+j];let n=map.get(v);if(n==null){n=src.length;map.set(v,n);src.push(v)}idx[k*3+j]=n}})
  const take=(A,s)=>{if(!A)return null;const o=new Float32Array(src.length*s);src.forEach((v,i)=>{for(let j=0;j<s;j++)o[i*s+j]=A[v*s+j]});return o}
  return {points:take(P,3),indices:idx,extra:extra.map(([A,s])=>take(A,s))}
}
// Box-projected uv per triangle corner (faceVarying), in metres / tile.
function boxST(P,I,tile){
  const st=new Float32Array(I.length*2)
  for(let t=0;t<I.length;t+=3){
    const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3
    const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2]
    const n=[abs(uy*vz-uz*vy),abs(uz*vx-ux*vz),abs(ux*vy-uy*vx)]
    const k=n[2]>=n[0]&&n[2]>=n[1]?2:n[0]>=n[1]?0:1
    for(let j=0;j<3;j++){const p=I[t+j]*3,x=P[p],y=P[p+1],z=P[p+2]
      const [s,r]=k===2?[x,y]:k===0?[y,z]:[x,z]
      st[(t+j)*2]=s/tile;st[(t+j)*2+1]=r/tile}
  }
  return st
}

// Leaves, blades and cards carry the normals of the crown or tuft they stand
// for. A renderer turns them round on the back of a two-sided face, and half
// the foliage goes dark. So every sheet becomes two, back to back and a hair
// apart, each with the crown normal bent toward its own side. Leaves let the
// light through, so that against the sun a crown is as bright as from the front;
// no plain material does that. Those of trees therefore look up to the light
// (lean: share of the crown normal, of the sheet's own side, of the sky).
function sheets(P,N,st,I,gap=.002,lean=[1,1,0]){
  const g=vertexNormals(P,I),n=P.length/3,p=new Float32Array(n*6),m=new Float32Array(n*6),uv=new Float32Array(n*4),ix=new Uint32Array(I.length*2)
  for(let i=0;i<n;i++)for(let s=0;s<2;s++){
    const o=(s*n+i)*3,e=s?-1:1,v=[0,1,2].map(j=>lean[0]*N[i*3+j]+lean[1]*e*g[i*3+j]+(j===2?lean[2]:0));let l=hypot(...v);if(l<.05){v.splice(0,3,e*g[i*3],e*g[i*3+1],e*g[i*3+2]);l=1}
    for(let j=0;j<3;j++){p[o+j]=P[i*3+j]+e*gap*g[i*3+j];m[o+j]=v[j]/l}
    uv[(s*n+i)*2]=st[i*2];uv[(s*n+i)*2+1]=st[i*2+1]
  }
  for(let t=0;t<I.length;t+=3){ix[t]=I[t];ix[t+1]=I[t+1];ix[t+2]=I[t+2];const q=I.length+t;ix[q]=I[t]+n;ix[q+1]=I[t+2]+n;ix[q+2]=I[t+1]+n}
  return {points:p,normals:m,st:uv,indices:ix}
}

// ------------------------------------------------------------- geodesy
// UTM (WGS84) to latitude/longitude, and the grid convergence (degrees,
// true north measured from grid north, positive east of the central meridian).
export function utmToLatLon(E,N,zone=18){
  const a=6378137,f=1/298.257223563,k0=.9996,e2=f*(2-f),ep2=e2/(1-e2)
  const x=E-500000,y=N,M=y/k0,mu=M/(a*(1-e2/4-3*e2*e2/64-5*e2**3/256))
  const e1=(1-sqrt(1-e2))/(1+sqrt(1-e2))
  const p=mu+(3*e1/2-27*e1**3/32)*sin(2*mu)+(21*e1*e1/16-55*e1**4/32)*sin(4*mu)+(151*e1**3/96)*sin(6*mu)+(1097*e1**4/512)*sin(8*mu)
  const C=ep2*cos(p)**2,Tn=Math.tan(p)**2,Nn=a/sqrt(1-e2*sin(p)**2),R=a*(1-e2)/(1-e2*sin(p)**2)**1.5,D=x/(Nn*k0)
  const lat=p-(Nn*Math.tan(p)/R)*(D*D/2-(5+3*Tn+10*C-4*C*C-9*ep2)*D**4/24+(61+90*Tn+298*C+45*Tn*Tn-252*ep2-3*C*C)*D**6/720)
  const lon0=(zone*6-183)*rad
  const lon=lon0+(D-(1+2*Tn+C)*D**3/6+(5-2*C+28*Tn-3*C*C+8*ep2+24*Tn*Tn)*D**5/120)/cos(p)
  return {lat:lat*deg,lon:lon*deg,convergence:atan2(Math.tan(lon-lon0)*sin(lat),1)*deg}
}
// Sun position (low-precision almanac, ~0.1 deg): elevation and true
// azimuth clockwise from north, radians.
export function sunAt(lat,lon,ms){
  const n=ms/86400000+2440587.5-2451545
  const L=(280.46+.9856474*n)%360,g=((357.528+.9856003*n)%360)*rad
  const lam=(L+1.915*sin(g)+.02*sin(2*g))*rad,eps=(23.439-4e-7*n)*rad
  const ra=atan2(cos(eps)*sin(lam),cos(lam)),dec=Math.asin(sin(eps)*sin(lam))
  const ha=((280.46061837+360.98564736629*n+lon)%360)*rad-ra
  const el=Math.asin(sin(lat*rad)*sin(dec)+cos(lat*rad)*cos(dec)*cos(ha))
  const az=atan2(-sin(ha),Math.tan(dec)*cos(lat*rad)-sin(lat*rad)*cos(ha))
  return {el,az:(az+2*PI)%(2*PI)}
}

// ------------------------------------------------------------- tables
// What each scene object maps to. These name the scans the game's own
// shaders sample (surface.js, terreno.js, vegetation.js barkScans,
// real-buildings.js material ids); a fresh clone without public/scan/tex
// still exports, with the texture files reported missing.
// The two rock scans of a road and the hue of its geology, as terreno.js names
// them (its table is not exported, so it is read from the source).
const HUE=[[1.02,.98,.95],[1,.97,.9],[.97,.99,1.03]]
const geology=async()=>{
  const m=(await (await fetch('./src/terreno.js')).text()).match(new RegExp(real.id+":\\s*\\[(\\d),\\s*['\"](\\w+)['\"],\\s*['\"](\\w+)['\"]"))
  return m?[+m[1],m[2],m[3]]:[0,'rock_04','rock_face_04']
}
// Ground cover cards on the botany atlas (old fictional-road ground tints).
// brush of the verge by the class the shader gives it (vegetation.js, vergeLeaf)
const VERGE={tan:[.42,.33,.21],cinnamon:[.36,.23,.13],ochre:[.52,.4,.16],olive:[.3,.3,.145],scarlet:[.43,.115,.05]}
const verge=code=>{const k=fr(-code*11.3);return k<.45?'tan':k<.65?'cinnamon':k<.8?'ochre':k<.9?'olive':'scarlet'}
const CARD_TINT={Fern:[.67,.45,.17,2.15],Grass:[.65,.56,.33,1.95],Wildflower:[.65,.56,.37,1.95],Spurge:[.7,.55,.3,2.1],Shrub:[.6,.42,.22,2.2],'Leaf litter':null}
// Understory the game places on the GPU around the eye (flora.js,
// lettiera.js): habitat, density per m² (flora.js species table), scale.
const UNDER=[
  ['fern_02',0,.45,[1.4,2.3]],['grass_medium_02',1,.6,[1.3,2.2]],['grass_medium_01',1,.08,[1.2,2]],['shrub_02',0,.015,[.7,1.1]],
  ['nettle_plant',1,.06,[2.6,3.6]],['dry_branches_medium_01',0,.02,[.8,1.2]],['bark_debris_01',0,.02,[.7,1]],['moss_01',0,.3,[2,3.5]],
  ['shrub_02',1,.012,[1.4,2.6]],['dead_tree_trunk',0,.002,[.8,1.2]],['tree_stump_01',0,.0015,[.8,1.2]]]
// Physics: PhysX friction (static, dynamic) and restitution per weather.
const PHYS={
  Road:{fall_dry:[.95,.85,0],rain:[.7,.6,0],snow:[.35,.28,0]},
  Shoulder:{fall_dry:[.75,.65,0],rain:[.55,.45,0],snow:[.3,.25,0]},
  Terrain:{fall_dry:[.8,.7,0],rain:[.6,.5,0],snow:[.35,.3,0]},
  Steel:{fall_dry:[.45,.35,.1],rain:[.3,.22,.1],snow:[.2,.15,.1]},
  Rock:{fall_dry:[.85,.75,.05],rain:[.6,.5,.05],snow:[.35,.3,.05]}}
const SEASONS=['fall_dry','rain','snow']

// Colour of an autumn leaf from green over gold to crimson (fogliame.js leafHue)
const lerp3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
function leafHue(h){
  let c=lerp3([.095,.15,.035],[.25,.26,.045],sstep(.02,.2,h))
  c=lerp3(c,[.5,.33,.05],sstep(.16,.36,h));c=lerp3(c,[.45,.16,.03],sstep(.38,.6,h));c=lerp3(c,[.32,.045,.02],sstep(.62,.82,h))
  return lerp3(c,[.19,.025,.02],sstep(.85,1,h))
}
// A tree picks its second species as the shader does.
const fr=x=>x-floor(x)
// Its hash is the sine of a number in the hundred thousands, which in 32 bits
// every processor rounds its own way: so the graphics card is asked, with the
// line of vegetation.js, and each tree is of the kind it has in the game.
function treeHash(r,at){
  const n=at.length,W=1024,H=max(1,Math.ceil(n/W)),geo=new T.BufferGeometry(),q=new Float32Array(n*3);at.forEach(([x,z],i)=>{q[i*3]=x;q[i*3+2]=z})
  geo.setAttribute('position',new T.BufferAttribute(q,3))
  const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,fragmentShader:'precision highp float;flat in float h;out vec4 o;void main(){o=vec4(h,0.,0.,1.);}',
    vertexShader:`precision highp float;in vec3 position;flat out float h;void main(){vec3 q=position;h=fract(sin(dot(q.xz,vec2(41.37,17.93)))*4375.85);gl_Position=vec4((vec2(float(gl_VertexID%${W}),float(gl_VertexID/${W}))+.5)/vec2(${W}.,${H}.)*2.-1.,0.,1.);gl_PointSize=1.;}`})
  const p=new T.Points(geo,mat),s=new T.Scene(),was=r.getRenderTarget(),px=new Float32Array(W*H*4)
  const rt=new T.WebGLRenderTarget(W,H,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false})
  p.frustumCulled=false;s.add(p);r.setRenderTarget(rt);r.render(s,new T.Camera());r.readRenderTargetPixels(rt,0,0,W,H,px);r.setRenderTarget(was);rt.dispose();geo.dispose();mat.dispose()
  return at.map((_,i)=>px[i*4])
}
const second=(slot,code,pick)=>slot===0?+(pick<=(flora?.beech??.4)):slot===1?+(fr(max(0,code)*17.7778)>=.66):slot===2?+(pick<=(flora?.aspen??.35)):slot===3?+(fr(pick*53.7)>=.7):+(pick>=.50013)
// What the walk over the scene leaves out on purpose, and why.
const EXPLAINED=[
  [/^(Snowfall|Rain |Lamp glow|Tyre mist|Contact patches|Screen reflections)/,'weather, spray and screen effects of the moving game'],
  [/mist$|smoke/i,'fog, spray and chimney smoke: volumes without a surface'],
  [/Crash effects/,'crash effects'],
  [/depth$/i,'depth twin of an exported mesh'],
  [/Road strips/,'copies of the road for mirrors and shadows'],
  [/^Under the canopy|Lettiera • (foglie|rametti)|Rami • /,'single leaves and twigs the game scatters within a few metres of the camera; the ground and crown textures show them'],
  [/growth on stone|Edera/,'ivy on crags, drawn within 15 m of the camera'],
  [/^(?!Massi).*\bfar$/,'coarser level of an exported mesh'],
  [/^Prato • sward/,'the grass as a surface: exported as ground material plus tufts'],
  [/time trial|timing/i,'race gates']]

// Sun and sky as the stage writes them. Below the horizon the domes show land
// instead of the game's bright haze: nothing sees it but light that comes from
// below, and that is the light of the ground.
const LIGHT={afternoon:{sun:5000,sky:680},sunset:{sun:3000,sky:550},rain:{sun:500,sky:385},snow:{sun:1400,sky:495,land:[.7,.74,.8]}},LAND=[.1,.1,.055]

// ------------------------------------------------------------- export
export async function exportReal(app,opt){
  const {d0=0,d1=LENGTH,slug=real.id,title=real.title,season='fall_dry',skies=['afternoon','sunset'],emit,log=console.log,
    have=[],models={},chunk=160,step=100,reach=600,date='2026-10-15'}=opt
  if(!real)throw Error('export-real: the page is not on a real route (?route=<id>)')
  const g=app.game,u=g.u
  const haveSet=new Set(have)
  const t0=performance.now()
  // Dry fall geometry; rain and snow are material/physics variants.
  app.prefs.weather=3;app.applyPrefs?.();g.rig.weather=3
  const show=async(d,style='afternoon',n=4)=>{for(let i=0;i<n;i++){window.show(d,style,0,null,1.38);await sleep(50)}}
  await show(d0,'afternoon',6)
  // ----------------------------------------------------- georeference
  const O=roadPoint(d0).toArray()
  const F=U.frame(real.rot,O),Mw=new T.Matrix4().fromArray(F.matrix)
  const C0=new T.Matrix4().fromArray(U.frame(0).matrix),C0i=C0.clone().invert()
  const cr=cos(real.rot),sr=sin(real.rot)
  const utm=(x,z)=>[real.origin.E+x*cr-z*sr,real.origin.N-x*sr-z*cr]
  const [Eo,No]=utm(O[0],O[2]),Ho=O[1]+real.datum
  const geo=utmToLatLon(Eo,No)
  const georef={crs:'EPSG:26918',datum:'NAD83 / UTM zone 18N (WGS84 for lat/lon); heights NAVD88 metres (USGS 3DEP)',
    originUTM:[+Eo.toFixed(3),+No.toFixed(3),+Ho.toFixed(3)],originLatLon:[+geo.lat.toFixed(8),+geo.lon.toFixed(8)],
    gridConvergenceDeg:+geo.convergence.toFixed(5),
    axes:'+X = UTM grid east, +Y = UTM grid north, +Z = up; E = originUTM.x + X, N = originUTM.y + Y, height = originUTM.z + Z',
    gameToStage:'X = c*(x-ox) - s*(z-oz), Y = -s*(x-ox) - c*(z-oz), Z = y-oy with c = cos(rot), s = sin(rot) (game x east-ish, y up, z south-ish)',
    rot:real.rot,gameOrigin:O,source:real.source}
  const P=src=>F.point(src),V=src=>F.vector(src)
  const toStage=(x,y,z)=>[cr*(x-O[0])-sr*(z-O[2]),-sr*(x-O[0])-cr*(z-O[2]),y-O[1]]

  // ----------------------------------------------------- registries
  const materials=new Map()   // key -> spec (shared library)
  const copies=new Map()      // export path -> public path
  const files={}
  const write=async(name,data)=>{files[name]=typeof data==='string'?data.length:data.byteLength;await emit(name,data)}
  const scanSet=(id,{tile=2,disp=true,...o}={})=>{
    const key=o.key??id
    if(!materials.has(key)){
      const f=m=>{const dst=`textures/scan/${id}/${m}.jpg`;copies.set(dst,`scan/tex/${id}/${m}.jpg`);return dst}
      materials.set(key,{diffuse:f('diff'),normal:f('nor'),orm:f('arm'),disp:disp?f('disp'):null,dispScale:.015,tile,note:`Poly Haven ${id} (CC0) scan`,...o})
    }
    return key
  }
  // Scanned model textures: public/scan/model/<id>/textures (listing from Node).
  const modelSet=(id,{part='',key=null,...o}={})=>{
    const list=(models[id]??[]).filter(f=>!part||f.includes(part))
    const find=re=>list.find(f=>re.test(f))
    const diff=find(/_diff_/),nor=find(/_nor_gl_/),arm=find(/_arm_/),rough=find(/_rough_/),alpha=find(/_alpha\.png$/)
    key??='model_'+id+(part?'_'+part:'')
    if(!materials.has(key)){
      const f=n=>{if(!n)return null;const dst=`textures/model/${id}/${n}`;copies.set(dst,`scan/model/${id}/textures/${n}`);return dst}
      materials.set(key,{diffuse:f(diff),normal:f(nor),orm:f(arm),rough:arm?null:f(rough),opacity:f(alpha),cutout:alpha?.5:0,
        twoSided:!!alpha,translucency:alpha?.35:null,note:`Poly Haven ${id} (CC0) scanned model`,color:diff?null:[.3,.28,.24],...o})
    }
    return key
  }
  const constMat=(key,o)=>{if(!materials.has(key))materials.set(key,{roughness:.8,...o});return key}
  // Chunk-local material prims: reference the shared library and inherit
  // /World/Looks/<key>, where the stage's weather variants override inputs.
  const lookPrims=(keys,depth,lib)=>[...keys].map(k=>U.arc('Material',k,{inherits:`</World/Looks/${U.ident(k)}>`,reference:`@${lib}@</Looks/${U.ident(k)}>`},depth)).join('')
  const physPrims=(keys,depth)=>[...keys].map(k=>{const v=PHYS[k].fall_dry
    return U.physMaterial(k,{staticFriction:v[0],dynamicFriction:v[1],restitution:v[2]},depth,`${'    '.repeat(depth+1)}prepend inherits = </World/Physics/${k}>\n`)}).join('')

  // ----------------------------------------------------- lighting + sky
  log('  lighting and sky')
  const lighting={},horizon={}
  {
    const W=2048,H=1024
    const src=g.sky.material
    const frag=src.fragmentShader
    if(!frag.includes('varying vec3 vDir;')||!frag.includes('vec3 d=normalize(vDir);'))log('  WARNING: sky shader changed; dome texture may be wrong')
    const mat=new T.ShaderMaterial({uniforms:{...src.uniforms,eqSize:{value:new T.Vector2(W,H)}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:frag.replace('varying vec3 vDir;','uniform vec2 eqSize;').replace('vec3 d=normalize(vDir);',
        // equirect as OpenUSD shows it once the pole of the dome is +Z: seen
        // from inside, u = 0.5 to the south (-Y), u = 0.25 to grid east (+X).
        // Any other way round is a mirror image, which no turning of the dome
        // brings right. USD -> game direction.
        `vec2 e=gl_FragCoord.xy/eqSize;float lon=(.25-e.x)*6.2831853,lat=(e.y-.5)*3.1415927;
         vec3 du=vec3(cos(lat)*cos(lon),cos(lat)*sin(lon),sin(lat));
         vec3 d=normalize(vec3((${cr.toFixed(8)})*du.x-(${sr.toFixed(8)})*du.y,du.z,-(${sr.toFixed(8)})*du.x-(${cr.toFixed(8)})*du.y));`),depthTest:false,depthWrite:false})
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat),scene=new T.Scene();quad.frustumCulled=false;scene.add(quad)
    const renderSky=async(name,dir,tint)=>{
      const rt=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,depthBuffer:false})
      const r=g.r,prev=r.getRenderTarget(),cam=new T.PerspectiveCamera()
      cam.position.copy(roadPoint((d0+d1)/2)).add(new T.Vector3(0,40,0));cam.updateMatrixWorld()
      r.setRenderTarget(rt);r.render(scene,cam);r.setRenderTarget(prev)
      const half=new Uint16Array(W*H*4);r.readRenderTargetPixels(rt,0,0,W,H,half);rt.dispose()
      const head=`#?RADIANCE\n# Empire Autumn sky ${real.id} ${name}\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`
      const out=new Uint8Array(head.length+W*H*4);for(let i=0;i<head.length;i++)out[i]=head.charCodeAt(i)
      const h2f=T.DataUtils.fromHalfFloat;let o=head.length
      // what the land below throws back of the sky above it and of the sun
      const L=LIGHT[name],land=[0,1,2].map(j=>max(0,dir[2])*tint[j]*L.sun/L.sky)
      for(let y=H/2;y<H;y+=4)for(let x=0;x<W;x+=8){const s=(y*W+x)*4,lat=(y+.5-H/2)/H*PI,w=sin(lat)*cos(lat)*(4*PI/H)*(16*PI/W);for(let j=0;j<3;j++)land[j]+=min(64,max(0,h2f(half[s+j])||0))*w}
      for(let j=0;j<3;j++)land[j]*=(L.land??LAND)[j]/PI
      const [pv,pc]=canvas(W/4,H/4),prevw=pc.createImageData(W/4,H/4)
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const s=((H-1-y)*W+x)*4,below=min(1,max(0,((y+.5-H/2)/H*180-4)/10)),c=[h2f(half[s]),h2f(half[s+1]),h2f(half[s+2])].map((v,j)=>{v=min(64,max(0,v||0));return v+(land[j]-v)*below}),m=max(c[0],c[1],c[2])
        if(m<1e-32){out[o++]=0;out[o++]=0;out[o++]=0;out[o++]=0}
        else{const e=Math.ceil(Math.log2(m)+1e-9),f=256/2**e;out[o++]=min(255,c[0]*f);out[o++]=min(255,c[1]*f);out[o++]=min(255,c[2]*f);out[o++]=e+128}
        if(!(x&3)&&!(y&3)){const p=((y>>2)*(W/4)+(x>>2))*4;for(let j=0;j<3;j++)prevw.data[p+j]=min(255,255*c[j]**(1/2.2));prevw.data[p+3]=255}
      }
      pc.putImageData(prevw,0,0)
      // the air low over the horizon (0.5 to 4 degrees up): colour of the haze on the far land
      let lo=1e9,hi=-1e9;for(let k=1;k<half.length;k+=4004){const v=h2f(half[k]);if(v<lo)lo=v;if(v>hi)hi=v}
      if(!(hi-lo>.02))throw Error(`the ${name} sky came out as one flat colour: its shader did not compile`)
      const ring=[0,0,0];let rn=0;for(let y=H/2+3;y<H/2+23;y++)for(let x=0;x<W;x+=8){const s=(y*W+x)*4;for(let j=0;j<3;j++)ring[j]+=min(4,max(0,h2f(half[s+j])||0));rn++}
      horizon[name]=ring.map(v=>v/rn)
      await write(`textures/sky_${name}.hdr`,out)
      await write(`textures/sky_${name}_preview.jpg`,await encode(pv,'image/jpeg',.85))
    }
    const midGame=roadPoint((d0+d1)/2),[mE,mN]=utm(midGame.x,midGame.z),mid=utmToLatLon(mE,mN)
    const day=Date.parse(date+'T00:00:00Z'),hours=roadSuns(real.id,real.rot)
    for(const style of skies){
      await show((d0+d1)/2,style,4)
      const gameSun=u.sun.value.clone(),key=u.keyLight.value
      // The game stands the true mid-October sun over this road at the hour
      // chosen for the sky (src/meridiana.js); the stage takes its direction
      // as it is. sunAt() for the same instant is the cross-check.
      const gameDir=toStage(gameSun.x+O[0],gameSun.y+O[1],gameSun.z+O[2])
      const dir=gameDir.map(v=>v/hypot(...gameDir)),t=day+(hours[style].watch+4)*3600e3
      const s={el:Math.asin(dir[2]),az:(atan2(dir[0],dir[1])+mid.convergence*rad+2*PI)%(2*PI)}
      const sky=sunAt(mid.lat,mid.lon,t)
      if(max(abs(sky.el-s.el),abs(sky.az-s.az)*cos(s.el))>1.2*rad)log(`  WARNING: ${style} sun is ${((s.az-sky.az)*deg).toFixed(1)}/${((s.el-sky.el)*deg).toFixed(1)} degrees off the almanac`)
      // Sky with the sun where the stage puts it (the sky shader reads u.sun).
      const keep=u.sun.value.clone()
      u.sun.value.set(cr*dir[0]-sr*dir[1],dir[2],-sr*dir[0]-cr*dir[1]).normalize()
      const peak=max(key.x,key.y,key.z)
      await renderSky(style,dir,[key.x/peak,key.y/peak,key.z/peak])
      u.sun.value.copy(keep)
      lighting[style]={sun:dir.map(v=>+v.toFixed(5)),sunElevationDeg:+(s.el*deg).toFixed(2),sunAzimuthTrueDeg:+(s.az*deg).toFixed(2),
        utc:new Date(t).toISOString(),gameSun:gameDir.map(v=>+v.toFixed(5)),colour:[key.x/peak,key.y/peak,key.z/peak].map(v=>+v.toFixed(4)),
        intensity:LIGHT[style].sun,sky:LIGHT[style].sky,dome:`textures/sky_${style}.hdr`}
    }
    // Overcast domes for the rain and snow variants (afternoon).
    for(const [w,name] of [[2,'rain'],[4,'snow']]){
      g.rig.weather=w;app.prefs.weather=w;app.applyPrefs?.()
      await show((d0+d1)/2,'afternoon',4)
      await renderSky(name,lighting[skies[0]].sun,lighting[skies[0]].colour)
    }
    g.rig.weather=3;app.prefs.weather=3;app.applyPrefs?.()
    quad.geometry.dispose();mat.dispose()
  }

  // ----------------------------------------------------- harvest
  log('  streaming the route and reading the scene')
  const chunkName=/^Strada • (-?\d+) m$/
  const chunks=new Map()      // game chunk start -> {road,hill,hard,sign}
  const species=new Map()     // proto key -> {name,mesh,items:[]}
  const trees=new Map()       // root position -> the best level seen of that tree
  const treeMesh={}           // slot -> {full,middle} geometry
  let treeMat=null            // a tree material: holds the atlases of the far crowns
  const under=new Map()       // understory prototypes (GPU-placed in game)
  const cover=new Map()       // object family -> what became of it
  const isCar=o=>{if(o===g.sky)return true;for(let p=o;p;p=p.parent)if(p===g.car||p.rims||/verona|corsa|seneca|driver compartment|cockpit|gloves|lamp covers/i.test(p.name))return true;return !!o.geometry?.attributes?.finish}
  const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true}
  const pathOf=o=>{const a=[];for(let p=o;p&&p!==g.scene;p=p.parent)if(p.name)a.unshift(p.name);return a.join(' / ')}
  const family=o=>pathOf(o).replace(/-?\d+(\.\d+)?/g,'#').replace(/#,#/g,'#')
  const EMPTY='nothing of it stands along this stretch'
  const mark=(o,how)=>{const k=family(o),was=cover.get(k);if(!was||was==='not exported'||was===EMPTY&&how!==was)cover.set(k,how)}
  // Distance to the road and its nearest station, on an 8 m raster (two
  // chamfer passes), then the exact station among its neighbours.
  const REACH=1500,stations=[]
  for(let d=max(-300,d0-reach);d<=min(LENGTH+300,d1+reach);d+=4){const p=roadPoint(d);stations.push([p.x,p.z,d])}
  const quad={c:8};{
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const [x,z] of stations){x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z)}
    Object.assign(quad,{x0:x0-REACH,z0:z0-REACH});const w=quad.w=Math.ceil((x1-x0+2*REACH)/8)+1,h=quad.h=Math.ceil((z1-z0+2*REACH)/8)+1
    const D=quad.D=new Float32Array(w*h).fill(1e9),S=quad.S=new Int32Array(w*h).fill(-1)
    stations.forEach(([x,z],i)=>{const k=round((z-quad.z0)/8)*w+round((x-quad.x0)/8);D[k]=0;S[k]=i})
    const relax=(k,n,c)=>{if(D[n]+c<D[k]){D[k]=D[n]+c;S[k]=S[n]}}
    for(let j=1;j<h;j++)for(let i=1;i<w-1;i++){const k=j*w+i;relax(k,k-1,8);relax(k,k-w,8);relax(k,k-w-1,11.31);relax(k,k-w+1,11.31)}
    for(let j=h-2;j>=0;j--)for(let i=w-2;i>0;i--){const k=j*w+i;relax(k,k+1,8);relax(k,k+w,8);relax(k,k+w+1,11.31);relax(k,k+w-1,11.31)}
  }
  const near=(x,z,r)=>{
    const i=round((x-quad.x0)/8),j=round((z-quad.z0)/8);if(i<0||j<0||i>=quad.w||j>=quad.h)return null
    const k=quad.S[j*quad.w+i];if(k<0||quad.D[j*quad.w+i]>r*1.1+12)return null
    let bd=1e18,best=k;for(let q=max(0,k-10);q<=min(stations.length-1,k+10);q++){const e=(stations[q][0]-x)**2+(stations[q][1]-z)**2;if(e<bd){bd=e;best=q}}
    return bd<r*r?{d:stations[best][2],dist:sqrt(bd)}:null
  }
  // (The road goes on for some way before its start and past its finish, and so
  // does what stands there: the castle at the end of the Whiteface Highway.)
  const lo=d0<=0?-300:d0-60,hi=d1>=LENGTH?LENGTH+300:d1+60
  const inRange=(x,z,r=reach)=>{const n=near(x,z,r);return n&&n.d>=lo&&n.d<=hi?n:null}
  const grab=m=>({P:(m.updateWorldMatrix(true,false),(()=>{const p=attr(m.geometry.attributes.position,3),w=m.matrixWorld,v=new T.Vector3();if(!w.equals(new T.Matrix4()))for(let i=0;i<p.length;i+=3){v.set(p[i],p[i+1],p[i+2]).applyMatrix4(w);p[i]=v.x;p[i+1]=v.y;p[i+2]=v.z}return p})()),
    I:triangles(m.geometry),uv:attr(m.geometry.attributes.uv,2),tone:attr(m.geometry.attributes.tone,3),survey:attr(m.geometry.attributes.survey,1),via:attr(m.geometry.attributes.via,3),terra:attr(m.geometry.attributes.terra,4)})
  const mm=new T.Matrix4(),wm=new T.Matrix4()
  const harvest=()=>{
    g.scene.updateMatrixWorld(true)
    g.scene.traverse(o=>{
      const cm=o.name.match(chunkName)
      if(cm){
        const v=+cm[1]
        if(v+80<(d0<=0?lo:d0-1)||v>(d1>=LENGTH?hi:d1+1)||chunks.has(v)||!o.children.length)return
        for(let p=o.parent;p;p=p.parent)if(/road strips/i.test(p.name))return
        const parts={}
        for(const c of o.children)if(c.isMesh){
          if(!['road','hill','hard','sign','stream'].includes(c.name)){if(!/depth$/.test(c.name))mark(c,'not exported');continue}
          parts[c.name]=grab(c);mark(c,'exported')
          // guardrails: the full detail index (far chunks draw a shorter range)
          if(c.name==='hard'&&o.userData.worksFull&&c.geometry.index)parts.hard.I=Uint32Array.from(c.geometry.index.array.subarray(0,o.userData.worksFull))
        }
        if(parts.road)chunks.set(v,parts)
        return
      }
      if(!(o.isMesh||o.isLine||o.isPoints)||isCar(o))return
      const name=o.name,path=pathOf(o)
      if(/Strada •/.test(path))return
      const why=EXPLAINED.find(([re])=>re.test(name)||!/Massi/.test(name)&&re.test(path));if(why){mark(o,why[1]);return}
      if(!o.layers.mask||o.material?.visible===false&&!cover.has(family(o))){mark(o,'retired: never drawn on the real roads');return}
      if(o.material?.visible===false)return
      if(!o.geometry?.attributes?.position&&!/^Prato/.test(name))return
      if(o.geometry.isInstancedBufferGeometry){
        // GPU-placed understory: keep the plant meshes and their materials.
        const m=name.match(/^(Flora|Lettiera) • (\S+)(?: (\d+))?/),st=name.match(/^Steli • (\S+) (\d+)/)
        if(m){if(!under.has(name))under.set(name,{name,geometry:o.geometry,material:o.material,id:m[2],part:m[3]??'0'});mark(o,'exported: same plants, scattered again by land cover')}
        else if(st){if(!stalks.has(name))stalks.set(name,{kind:st[1],geometry:o.geometry});mark(o,'exported: same plants, scattered again on the grass maps')}
        else if(/^Prato • blades/.test(name))mark(o,'exported as tufts on the density, height and colour maps of the game')
        else if(/far crowns|beyond the survey/.test(name))mark(o,'exported: planted again from the land cover')
        else if(/crest forest/.test(name)){crest??=o.geometry;mark(o,'exported')}
        else mark(o,'not exported')
        return
      }
      if(o.isInstancedMesh){
        const m=name.match(/^(Oak|Maple|Birch|Fir|Cypress)( middle)?$/),card=name==='Tree line'
        if(m){const t=treeMesh[m[1]]??={};t[m[2]?'middle':'full']??=o.geometry;treeMat??=[o.material].flat().find(x=>x?.uniforms?.impostorN?.value)??null}
        if(!o.count||!visible(o)){mark(o,EMPTY);return}
        if(/Ginepro/.test(path)){mark(o,'not exported');return}
        mark(o,'exported')
        const key=name+'|'+o.geometry.attributes.position.count,rock=name.match(/^Massi • (\S+) (near|far)$/)
        let sp=null
        if(!m&&!card){sp=species.get(rock?'Massi '+rock[1]:key);if(!sp)species.set(rock?'Massi '+rock[1]:key,sp={key,name,path,mesh:o,items:[],seen:new Map(),lods:{}});if(rock)sp.lods[rock[2]]??=o.geometry}
        for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,mm)
          const e=mm.elements,extra=[e[3],e[7],e[11],e[15]]
          let code=e[11];if(code>.5)code-=1
          e[3]=e[7]=e[11]=0;e[15]=1
          wm.multiplyMatrices(o.matrixWorld,mm)
          const x=wm.elements[12],z=wm.elements[14]
          if(m||card){
            // near mesh, middle mesh and card are three levels of one tree
            const k=round(x*2)+','+round(z*2),rank=card?0:m[2]?1:2,was=trees.get(k)
            if(was&&was.rank>=rank)continue
            if(was===undefined&&!inRange(x,z)){trees.set(k,null);continue}
            if(was===null)continue
            trees.set(k,{w:Float32Array.from(wm.elements),at:[mm.elements[12],mm.elements[14]],code,rank,slot:card?min(4,floor(extra[1]/4+1e-3)):SLOTS.indexOf(m[1]),tile:card?round(extra[1]):0})
            continue
          }
          const k=round(x*4)+','+round(z*4)+','+round(wm.elements[13]*4)
          if(sp.seen.has(k))continue
          sp.seen.set(k,1);if(!inRange(x,z))continue
          const col=new T.Color(1,1,1);if(o.instanceColor)o.getColorAt(i,col)
          sp.items.push({w:Float32Array.from(wm.elements),code,extra,col:[col.r,col.g,col.b]})
        }
        return
      }
      if(!cover.has(family(o)))mark(o,built.has(o)?'exported':/^(Lake|Stream|Falls|Open water|Skyline|Crinale|Docks|Boat|Monti)/.test(name)||/^(Wires •|Power lines)/.test(name)?'exported':'not exported')
    })
  }
  const stalks=new Map(),bushes=[];let crest=null
  // What stands from the start of the game: houses, places, walls, wires, water, far land.
  const near3k=(x,z)=>{const n=near(x,z,1400);return n&&n.d>=lo&&n.d<=hi?n:null}
  const cells=raccogli([g.realBuildings,g.luoghi]),built=new Set(cells.map(c=>c.mesh))
  const water=[],far=[],wires=[],moored=[],ranges=new Map()
  g.scene.updateMatrixWorld(true)
  g.scene.traverse(o=>{
    const n=o.name
    if(o.isLineSegments&&n==='Power lines'){const p=attr(o.geometry.attributes.position,3);for(let i=0;i<p.length;i+=6)wires.push({pts:[...p.subarray(i,i+6)],r:.018})}
    if(n==='Monti • lakes'){const p=attr(o.geometry.attributes.shore,3);water.push({name:'Mountain lakes',path:'Monti',data:{P:p,I:Uint32Array.from({length:p.length/3},(_,i)=>i)}});return}
    if(!o.isMesh||!o.geometry?.attributes?.position)return
    if(/^Monti • \d/.test(n)){const a=o.geometry.attributes.position;(ranges.get(a)??ranges.set(a,{step:+n.match(/\d+/)[0],I:[]}).get(a)).I.push(o.geometry.index.array);return}
    if(/^Wires •/.test(n)){
      // two corners per step on the same centre line; strips are linked by the index
      const a=o.geometry.attributes,p=attr(a.position,3),q=attr(a.dat,4),I=o.geometry.index.array,next=new Map()
      for(let i=0;i<I.length;i+=3){const m=min(I[i],I[i+1],I[i+2]),b=m-(m&1);if(max(I[i],I[i+1],I[i+2])>=b+2)next.set(b,b+2)}
      const inner=new Set(next.values()),v=new T.Vector3()
      for(const b of next.keys())if(!inner.has(b)){const pts=[];for(let k=b;k!==undefined;k=next.get(k)){v.set(p[k*3],p[k*3+1],p[k*3+2]).applyMatrix4(o.matrixWorld);pts.push(v.x,v.y,v.z)}
        wires.push({pts,r:max(.006,q[b*4+1]),steel:q[b*4+2]<-.5})}
      return
    }
    if(/^Falls • bushes/.test(n)){
      // young birches and blueberry over the ledges of a fall (cespugli.js)
      const D=grab(o);D.N=attr(o.geometry.attributes.normal,3);D.tone=attr(o.geometry.attributes.foglia,4)
      if(D.tone&&D.P.length&&inRange(D.P[0],D.P[2],700))bushes.push({name:n,path:pathOf(o),data:D})
    }else if(/^(Lake|Stream|Falls|Open water)/.test(n)&&!/mist|depth/i.test(n)){
      if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
      const D=grab(o),lake=/^(Lake|Open)/.test(n);let ok=lake
      for(let i=0,k=max(3,3*floor(D.P.length/900));i<D.P.length&&!ok;i+=k)ok=!!inRange(D.P[i],D.P[i+2],700)
      if(ok)water.push({name:n,path:pathOf(o),data:D,rock:/ledges/.test(n),white:/^Falls • water/.test(n)})
    }else if(/^(Docks •|Boat under way)/.test(n)){
      // docks and boats (ormeggi.js); one under way lies where it is just now
      const D=grab(o),a=o.geometry.attributes,s=o.material.uniforms.ship?.value,c=o.geometry.boundingSphere?.center??{x:0,z:0}
      if(s&&!s.x&&!s.y||!inRange(s?s.x:c.x,s?s.y:c.z,s?3000:1400))return
      D.N=attr(a.normal,3);D.look=attr(a.look,3)
      if(s){const dx=sin(s.z),dz=-cos(s.z);for(const [A,x0,z0] of [[D.P,s.x,s.y],[D.N,0,0]])for(let i=0;i<A.length;i+=3){const x=A[i],z=A[i+2];A[i]=x0+dx*z-dz*x;A[i+2]=z0+dz*z+dx*x}}
      moored.push({name:n,path:pathOf(o),data:D,kind:s?'boat':'dock'})
    }else if(/^Skyline • \d|^Crinale/.test(n)){
      // (the survey ground is drawn in tiles, real-far.js: the first of them has the whole)
      if(!o.userData.part||o.userData.whole)far.push({name:n,path:pathOf(o),data:grab(o.userData.whole?.()??o)})
    }
  })
  // The mountains beyond the survey (monti.js): rings of 50, 200 and 1000 m, the
  // finest at every second point, each cut where finer ground already lies, and
  // all lowered by the curve of the earth as seen from the middle of the stretch.
  if(ranges.size){
    const box=P=>{const b=[1e18,-1e18,1e18,-1e18];for(let i=0;i<P.length;i+=3){b[0]=min(b[0],P[i]);b[1]=max(b[1],P[i]);b[2]=min(b[2],P[i+2]);b[3]=max(b[3],P[i+2])}return b}
    const done=far.filter(s=>/^Skyline/.test(s.name)).map(s=>box(s.data.P)),eye=roadPoint((d0+d1)/2)
    for(const [a,{step,I}] of [...ranges].sort((p,q)=>p[1].step-q[1].step)){
      const P0=attr(a,3),b=box(P0),w=round((b[1]-b[0])/step)+1,at=new Int32Array(w*(round((b[3]-b[2])/step)+1)).fill(-1),used=new Uint8Array(P0.length/3)
      for(const l of I)for(const v of l)used[v]=1
      for(let v=0;v<used.length;v++)if(used[v])at[round((P0[v*3+2]-b[2])/step)*w+round((P0[v*3]-b[0])/step)]=v
      const k=step<100?2:1,P=[],id=new Map(),ix=[],e=step*k,put=v=>{let i=id.get(v);if(i===undefined){id.set(v,i=P.length/3);const x=P0[v*3],z=P0[v*3+2];P.push(x,P0[v*3+1]-((x-eye.x)**2+(z-eye.z)**2)*7.85e-8,z)}return i}
      for(let j=0;(j+k)*w<at.length;j+=k)for(let i=0;i+k<w;i+=k){
        const q=[at[j*w+i],at[j*w+i+k],at[(j+k)*w+i],at[(j+k)*w+i+k]];if(q.some(v=>v===undefined||v<0))continue
        const x=b[0]+(i+k/2)*step,z=b[2]+(j+k/2)*step;if(done.some(r=>x>r[0]+e&&x<r[1]-e&&z>r[2]+e&&z<r[3]-e))continue
        const [n0,n1,n2,n3]=q.map(put);ix.push(n0,n2,n1,n1,n2,n3)
      }
      done.push(b);if(ix.length)far.push({name:`Mountains ${e} m`,path:'Monti',peaks:true,data:{P:Float32Array.from(P),I:Uint32Array.from(ix)}})
      log(`    mountains, ${e} m ground: ${ix.length/3} triangles`)
    }
    // (their lakes a little above the coarse ground round them)
    for(const s of water)if(s.path==='Monti')for(let i=0,A=s.data.P;i<A.length;i+=3)A[i+1]+=5-((A[i]-eye.x)**2+(A[i+2]-eye.z)**2)*7.85e-8
  }
  // ---- grass: the maps the game grows it from (prato.js), read where the car stands
  const meadow=g.erba?.far?.bake?g.erba:null,lawnOf=new Map(),edgeOf=new Map(),tufts=[],litter=[],RG=rng(4211+real.id.length*97)
  const cellOf=(x,z)=>floor(x/3)*65536+floor(z/3)
  const readGrass=d=>{
    if(!meadow)return
    const s=meadow.far,n=s.size,buf=k=>{const a=new Uint8Array(n*n*4);g.r.readRenderTargetPixels(s.bake,0,0,n,n,a,undefined,k);return a}
    const A=buf(0),B=buf(1),Cc=buf(2),ln=s.leaf?.width??0,Lf=new Uint8Array(ln*ln*4);if(ln)g.r.readRenderTargetPixels(s.leaf,0,0,ln,ln,Lf)
    const G=new Float32Array(n*n*4);g.r.readRenderTargetPixels(s.cap,0,0,n,n,G)
    const F0=s.frame,at=(x,z)=>{const u=floor(((x-F0.x)*F0.z+.5)*n),v=floor(((F0.y-z)*F0.z+.5)*n);return u<1||v<1||u>n-2||v>n-2?-1:v*n+u}
    // fallen leaves: colour of the carpet under the crowns, else last week's brown
    const fallen=i=>{if(ln){const k=(floor(floor(i/n)*ln/n)*ln+floor((i%n)*ln/n))*4,a=Lf[k+3];if(a>8)return [Lf[k]/a,Lf[k+1]/a,Lf[k+2]/a]}return [.34,.2,.07]}
    // the stand as prato.js mixes it: living green, straw, leaves
    const turf=i=>{
      const q=i*4,hue=A[q+2]/255,dry=B[q+3]/255,straw=lerp3(lerp3([.36,.3,.175],[.34,.245,.115],sstep(.15,.6,hue)),[.29,.155,.075],sstep(.55,1,hue)),a=A[q+3]/255
      return lerp3(lerp3([0,1,2].map(j=>(B[q+j]/255)**2*.4),straw,dry),fallen(i),sstep(.04,.2,a)*min(.42,a))
    }
    const v=new T.Vector3()
    for(let e=d-10;e<d+step-10;e+=1.5)for(let side=-1;side<=1;side+=2)for(let l=PAVE+.6;l<62;l+=3){
      roadPoint(e,side*l,0,v);const k=cellOf(v.x,v.z);if(lawnOf.has(k))continue
      const i=at(v.x,v.z);if(i<0||G[i*4+1]<1)continue
      lawnOf.set(k,[A[i*4]/255,A[i*4+1]/255*1.6,B[i*4+3]/255,Cc[i*4]/255,Cc[i*4+1]/255,Cc[i*4+2]/255,Cc[i*4+3]/255,...turf(i)])
    }
    // rows of tufts along the road, closer together near it
    for(const [l0,l1,gap] of [[PAVE+.25,PAVE+3.6,.52],[PAVE+3.6,13,.78],[13,30,1.7]])for(let l=l0;l<l1;l+=gap)for(let side=-1;side<=1;side+=2)for(let e=d-10;e<d+step-10;e+=gap){
      const de=e+(RG()-.5)*gap,dl=side*(l+(RG()-.3)*gap);roadPoint(de,dl,0,v);const i=at(v.x,v.z);if(i<0||G[i*4+1]<1)continue
      const dens=A[i*4]/255,h=A[i*4+1]/255*1.6,lv=A[i*4+3]/255
      if(lv>.05&&RG()<lv*1.7*gap)litter.push([v.x,G[i*4],v.z,de,...fallen(i)])
      if(dens<.03||h<.03||RG()>sstep(0,.32,dens))continue
      tufts.push([v.x,G[i*4],v.z,h,B[i*4+3]/255,A[i*4+2]/255,Cc[i*4]/255,Cc[i*4+1]/255,Cc[i*4+3]/255,de])
    }
  }
  const tH=performance.now()
  for(let d=max(0,d0-40);d<=min(LENGTH,d1+40);d+=step){
    await show(d)
    harvest();if(d+step>d0&&d<d1+10)readGrass(d)
    if(round(d/step)%10===0)log(`  ${d} m: ${chunks.size} road chunks, ${trees.size} trees, ${tufts.length} tufts (${((performance.now()-tH)/1000).toFixed(0)} s)`)
  }
  log(`  harvest done in ${((performance.now()-tH)/1000).toFixed(0)} s: ${cells.length} cells of buildings and works, ${wires.length} wires, ${water.length} water meshes`)

  // ----------------------------------------------------- generated textures (shared)
  const gen=async(name,make)=>{const dst='textures/gen/'+name;if(!haveSet.has(dst)){await write('@root/'+dst,await make());haveSet.add(dst)}return dst}
  // Raw pixels, top row first. A 2D canvas would drop the colours under
  // transparent texels, which the atlases keep for their mip levels.
  const raw=async url=>{
    const b=await image(url),w=b.width,h=b.height,gl=document.createElement('canvas').getContext('webgl2')
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,b)
    gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer());gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0)
    const a=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);gl.getExtension('WEBGL_lose_context')?.loseContext();b.close()
    return {w,h,a}
  }
  const halve=({w,h,a})=>{
    const W=w>>1,H=h>>1,o=new Uint8Array(W*H*4)
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=(y*2*w+x*2)*4,q=(y*W+x)*4;for(let j=0;j<4;j++)o[q+j]=(a[p+j]+a[p+4+j]+a[p+w*4+j]+a[p+w*4+4+j]+2)>>2}
    return {w:W,h:H,a:o}
  }
  const sheet={},atlas=async(id,small)=>{const k=id+(small?'/2':'');return sheet[k]??=small?halve(await atlas(id)):await raw('./surface/'+id+'.png')}
  const gray=async(id,ch)=>{const {w,h,a}=await atlas(id),[c,x]=canvas(w,h),d=x.createImageData(w,h),o=d.data;for(let i=0;i<w*h;i++){o[i*4]=o[i*4+1]=o[i*4+2]=a[i*4+ch];o[i*4+3]=255}x.putImageData(d,0,0);return encode(c,'image/jpeg',.92)}
  // the sprays of the hedges come from the leaf atlas the game has loaded
  const SPRAYS=foliageMaps().foglie.value.image.src.match(/([^/]+)\.png/)[1]
  const leafAlpha=()=>gen('foglie_alpha.jpg',()=>gray(SPRAYS,3))
  // Natural-colour botany cards, turned autumnal.
  const tinted=async(name,url,tint,norm=2.65)=>gen(name,async()=>{
    const {c,x,d}=pixels(await image(url)),a=d.data
    if(tint)for(let i=0;i<a.length;i+=4){const L=(a[i]*.3+a[i+1]*.59+a[i+2]*.11)*norm;for(let j=0;j<3;j++)a[i+j]=min(255,tint[j]*L)}
    x.putImageData(d,0,0);return encode(c)})

  // ----------------------------------------------------- prototypes (library.usda)
  log('  prototypes')
  const LIB='../../materials/scans.usda'
  const toProtoLocal=a=>U.frame(0).point(a)
  const geomOf=gg=>({P:attr(gg.attributes.position,3),N:attr(gg.attributes.normal,3),uv:attr(gg.attributes.uv,2),info:attr(gg.attributes.info,4),I:triangles(gg)})
  const classify=n=>/^Massi /.test(n)?{kind:'rock',base:n.match(/^Massi • (\S+)/)[1]}:n in CARD_TINT?{kind:'card',base:n}:
    /rock|scree|pietra|falesia|scogli|scaglia|ciottolo|macigno|argine/i.test(n)?{kind:'crag',base:n}:{kind:'plant',base:n}
  const libPrims=[],protoTris=new Map(),made=new Set()
  const libLooks=(keys,depth)=>U.scope('Looks',lookPrims(keys,depth+1,LIB),depth)
  const writeProto=(name,body,keys,data)=>{libPrims.push(U.arc('Xform',name,{kind:'component',data,body:body+libLooks(keys,2)},1));return name}
  const binding=(name,key)=>`/Library/${name}/Looks/${U.ident(key)}`
  // ---- trees (export-alberi.js)
  const wood=alberi({g,U,gen,constMat,scanSet,encode,canvas,materials,libPrims,protoTris,made,treeMesh,toProtoLocal,libLooks,binding,writeProto,leafMaps:foliageMaps,farMaps:()=>({colour:treeMat.uniforms.treeline.value,normal:treeMat.uniforms.impostorN.value}),helpers:{attr,triangles,vertexNormals,pick,sheets}})
  // how far a card has to turn to face the road
  const toward=(x,z,rx,rz)=>{const a=toStage(x,0,z),b=toStage(rx,0,rz);return atan2(b[1]-a[1],b[0]-a[0])}
  // ---- everything else: one prototype per scene geometry
  const rockPairs=new Map()
  const meshProto=async(base,geometry,c,mat,path)=>{
    const G=geomOf(geometry),name=U.ident(`${base}_${G.P.length/3}`);if(made.has(name))return name
    made.add(name)
    let key,st=G.uv,stFV=null,collision=null
    if(c.kind==='rock'){key=modelSet(c.base);collision='convexHull'}
    else if(c.kind==='card'){
      const t=CARD_TINT[c.base],v=VERGE[base.replace('Shrub_','')],id='cards_'+U.ident(base)
      key=id;if(!materials.has(id))constMat(id,{diffuse:await (v?tinted('cards_grey.png','./surface/botany.webp',[1,1,1],2.2):tinted(id+'.png','./surface/botany.webp',t&&t.slice(0,3),t?.[3]??2.65)),...(v?{tint:v}:{}),alphaFromDiffuse:true,cutout:.42,roughness:.9,sheen:0,twoSided:true,translucency:.3,note:'ground cover cards of the game (botany.webp), October tint'})
    }else{
      // a scanned texture in the live material? (crags: scan:rock_wall_05)
      let scan=null
      for(const v of Object.values(mat.uniforms??{})){const n=v?.value?.name;if(typeof n==='string'&&/^scan:/.test(n)&&!/snow/.test(n)){scan=n.slice(5).split('/')[0];break}}
      if(scan||c.kind==='crag'){key=scanSet(scan??cliffA,{tile:2});stFV=boxST(toProtoLocal(G.P),G.I,2);st=null}
      else key=constMat('plant_tint',{color:[.32,.24,.12],roughness:.8,twoSided:true,note:'plant coloured only in the game shader: flat October tint'})
      if(c.kind==='crag')collision='convexHull'
    }
    const Q=toProtoLocal(G.P),M=G.N?toProtoLocal(G.N):vertexNormals(Q,G.I)
    const skin=c.kind==='card'||c.kind==='plant'?sheets(Q,M,st??new Float32Array(Q.length/3*2),G.I):{points:Q,normals:G.N&&M,st:stFV?null:st,stFV,indices:G.I}
    writeProto(name,U.mesh2('Mesh',{...skin,kn:1e2,kp:1e3,collision,material:binding(name,key)},2),[key],{source:path})
    protoTris.set(name,skin.indices.length/3);return name
  }
  const [rockKind,cliffA,cliffB]=await geology()
  // ---- understory plants (flora.js, lettiera.js)
  const underProtos=new Map() // scan id -> [proto names]
  for(const p of under.values()){
    const id=p.id==='Tronchi'?'dead_tree_trunk':p.id==='Ceppi'?'tree_stump_01':p.id,G=geomOf(p.geometry)
    if(!G.P||!G.I.length||!models[id])continue
    const dye=p.material?.uniforms?.floraTint?.value,diff=models[id].find(f=>/_diff_/.test(f)),key=dye?.w>.1&&diff?modelSet(id,{key:'flora_'+id,sheen:.2,note:`Poly Haven ${id} (CC0) scanned model in the October tint of src/flora.js`,
      diffuse:await gen(`flora_${id}.jpg`,async()=>{
        const b=await image(`./scan/model/${id}/textures/${diff}`),n=min(1024,b.width),{c,x,d}=pixels(b,n,n),a=d.data,k=.8*dye.w,to=[dye.x,dye.y,dye.z]
        for(let i=0;i<a.length;i+=4){const q=[0,1,2].map(j=>((a[i+j]/255+.055)/1.055)**2.4),l=max(.09,.3*q[0]+.59*q[1]+.11*q[2])*2.3;for(let j=0;j<3;j++)a[i+j]=srgb8(q[j]*(1-k)+to[j]*l*k)}
        x.putImageData(d,0,0);return encode(c,'image/jpeg',.88)})}):modelSet(id)
    const name=U.ident(`U_${id}_${p.part}${/tall/.test(p.name)?'_tall':''}`)
    if(made.has(name))continue
    made.add(name)
    const wood=/dead_tree|stump|branches|bark_debris/.test(id)
    writeProto(name,U.mesh2('Mesh',{points:toProtoLocal(G.P),normals:G.N&&toProtoLocal(G.N),st:G.uv,indices:G.I,kn:1e2,doubleSided:!wood,collision:/dead_tree|stump/.test(id)?'convexHull':null,
      material:binding(name,key)},2),[key],{scan:id,source:p.name,placement:'exporter scatter (the game places understory on the GPU around the eye)'})
    if(!underProtos.has(id))underProtos.set(id,[])
    underProtos.get(id).push(name);protoTris.set(name,G.I.length/3)
  }
  // ---- grass: tufts of bent blades, colours from one small picture
  // (across: colour class and blade, up: root to tip)
  const HERB=[['green',[.15,.17,.039]],['fading',[.25,.225,.068]],['blond',[.42,.33,.155]],['russet',[.34,.19,.085]],['lawn',[.115,.155,.032]]]
  const herbKey=constMat('grass_blades',{diffuse:await gen('prato_fili.png',async()=>{
    const [c,x]=canvas(HERB.length*16,32),r=rng(77)
    HERB.forEach(([,t],i)=>{for(let b=0;b<8;b++){const m=.72+.56*r(),w=[1+.25*(r()-.5),1,1+.3*(r()-.5)];for(let y=0;y<32;y++){const v=1-y/31,k=m*(i===4?.75+.45*v:.38+.75*v);x.fillStyle=`rgb(${t.map((q,j)=>srgb8(q*w[j]*k)).join()})`;x.fillRect(i*16+b*2,y,2,1)}}})
    return encode(c)}),roughness:.95,sheen:0,twoSided:true,translucency:.35,note:'grass blades: colours of the living and dry grass of src/prato.js'})
  const tuftProto=(cls,shape)=>{
    const name=`Tuft_${HERB[cls][0]}_${shape}`;if(made.has(name))return name
    made.add(name)
    const r=rng(31+shape*7+cls*101),p=[],nn=[],st=[],ix=[],lawn=cls===4,n=lawn?110:34
    for(let i=0;i<n;i++){
      const a=r()*6.283,rr=.5*sqrt(r()),bx=cos(a)*rr,by=sin(a)*rr,h=(lawn?.7:.5)+(lawn?.3:.5)*r(),lean=(lawn?.18:.34)*r(),az=a+(r()-.5)*1.6,w=(lawn?.009:.01)+.006*r(),sx=-sin(az)*w,sy=cos(az)*w,u=(cls*8+floor(r()*8)+.5)/(HERB.length*8),o=p.length/3
      for(const [t,k] of [[0,1],[.55,.8]]){const q=lean*t*t;for(const e of [-1,1]){p.push(bx+cos(az)*q+sx*e*k,by+sin(az)*q+sy*e*k,h*t);st.push(u,.03+.94*t);nn.push(cos(az)*.45,sin(az)*.45,.85)}}
      p.push(bx+cos(az)*lean,by+sin(az)*lean,h);st.push(u,.97);nn.push(cos(az)*.45,sin(az)*.45,.85)
      ix.push(o,o+1,o+3,o,o+3,o+2,o+2,o+3,o+4)
    }
    writeProto(name,U.mesh2('Blades',{...sheets(p,nn,st,ix,.001),kp:1e4,kn:1e2,material:binding(name,herbKey)},2),[herbKey],{plant:HERB[cls][0]+' grass, unit height'})
    protoTris.set(name,ix.length/3*2);return name
  }
  // ---- fallen leaves: single leaves of 9 to 14 cm, a loose handful at a time,
  // lobed like a maple's or oval like a beech's (outline from the tip round)
  const LOBED=[[1.1,0],[.45,.2],[.62,.82],[.12,.42],[-.3,.78],[-.42,.16],[-1,.03],[-1,-.03],[-.42,-.16],[-.3,-.78],[.12,-.42],[.62,-.82],[.45,-.2]],OVAL=[[1.1,0],[.5,.36],[-.15,.42],[-.7,.12],[-1.05,0],[-.7,-.12],[-.15,-.42],[.5,-.36]]
  const FALL=[['gold',[.56,.38,.06]],['orange',[.56,.2,.035]],['red',[.4,.055,.022]],['brown',[.25,.135,.06]],['tan',[.36,.24,.12]]]
  const leafKey=constMat('fallen_leaves',{diffuse:await gen('foglie_a_terra.png',async()=>{
    const [c,x]=canvas(FALL.length*32,8),r=rng(19)
    FALL.forEach(([,t],i)=>{for(let b=0;b<8;b++){const q=r()<.2?FALL[3][1]:t,m=.78+.6*r();x.fillStyle=`rgb(${q.map(v=>srgb8(v*m)).join()})`;x.fillRect(i*32+b*4,0,4,8)}})
    return encode(c)}),roughness:.85,sheen:.3,twoSided:true,note:'single fallen leaves in the colours of src/caduta.js and the road shader'})
  const fallProto=(cls,shape,few)=>{
    const name=`Leaves_${FALL[cls][0]}_${shape}${few?'_few':''}`;if(made.has(name))return name
    made.add(name)
    const r=rng(71+shape*13+cls*31+few*7),p=[],nn=[],st=[],ix=[]
    for(let i=0;i<(few?8:14);i++){
      const a=r()*6.283,q=sqrt(r()),x=cos(a)*q,y=sin(a)*q,L=(.045+.025*r())/(few?1.4:.7),W=L*(.8+.3*r()),rim=r()<[.5,.8,.9,.15,.5][cls]?LOBED:OVAL,t=r()*6.283,tilt=(few?.12:.5)*(r()-.5),z=.012+.02*r(),u=(cls*8+floor(r()*8)+.5)/(FALL.length*8),o=p.length/3
      // the midrib lies a little lower than the sides
      for(const [e,w] of [[0,0],...rim]){const lx=e*L,ly=w*W;p.push(x+cos(t)*lx-sin(t)*ly,y+sin(t)*lx+cos(t)*ly,z+abs(w)*L*.14+tilt*lx);st.push(u,.5);nn.push(-tilt*cos(t),-tilt*sin(t),1)}
      for(let k=0;k<rim.length;k++)ix.push(o,o+1+k,o+1+(k+1)%rim.length)
    }
    writeProto(name,U.mesh2('Leaves',{points:p,normals:nn,st,indices:ix,kp:1e4,kn:1e2,doubleSided:true,material:binding(name,leafKey)},2),[leafKey],{plant:'fallen leaves, '+FALL[cls][0]+', unit radius'})
    protoTris.set(name,ix.length/3);return name
  }
  // ---- standing stalks (steli.js): colours of the mesh into a palette
  const stalkProto=new Map()
  if(stalks.size){
    const tones=new Map(),R=[]
    for(const [n,q] of stalks){
      // (stems and fluff are turned to the eye in the game; steli.js gives a solid version)
      const solid=q.geometry.userData.flat?.()??q.geometry,a=solid.attributes,t=attr(a.tint,3),k=attr(a.kit,2)??attr(a.kit,a.kit?.itemSize),ks=a.kit?.itemSize??2,p=attr(a.position,3),N=attr(a.normal,3);if(!p||!t)continue
      const st=[];for(let i=0;i<t.length;i+=3){const h=[0,1,2].map(j=>round(sqrt(clamp(t[i+j]))*20)).join();let u=tones.get(h);if(u===undefined)tones.set(h,u=tones.size);st.push(u)}
      if(k)for(let i=0;i<p.length/3;i++)if(k[i*ks]<.5)for(let j=0;j<3;j++)p[i*3+j]+=N[i*3+j]*k[i*ks+1]
      R.push([n,q.kind,p,N,st,triangles(solid)])
    }
    const side=Math.ceil(sqrt(tones.size)),key=constMat('stalks',{diffuse:await gen('steli.png',async()=>{const [c,x]=canvas(side*4,side*4);for(const [h,i] of tones){x.fillStyle=`rgb(${h.split(',').map(v=>srgb8((v/20)**2)).join()})`;x.fillRect((i%side)*4,floor(i/side)*4,4,4)}return encode(c)}),roughness:.75,twoSided:true,translucency:.3,note:'goldenrod, aster, milkweed and wild carrot gone to seed (src/steli.js), one texel block per colour'})
    for(const [n,kind,p,N,st,I] of R){
      const name=U.ident('Stalk_'+n.replace(/^Steli • /,''));made.add(name)
      writeProto(name,U.mesh2('Mesh',{points:toProtoLocal(p),normals:N&&toProtoLocal(N),st:st.flatMap(i=>[((i%side)+.5)/side,1-(floor(i/side)+.5)/side]),indices:I,kp:1e4,kn:1e2,doubleSided:true,material:binding(name,key)},2),[key],{plant:kind})
      if(!stalkProto.has(kind))stalkProto.set(kind,[]);stalkProto.get(kind).push(name);protoTris.set(name,I.length/3)
    }
  }

  // ----------------------------------------------------- chunk assembly
  log('  chunks')
  const K=max(80,chunk)
  const chunkOf=d=>floor((clamp(d,d0,d1-1e-3)-d0)/K)
  const nChunks=Math.ceil((d1-d0)/K)
  // every chunk has its own origin (whole metres): short numbers, and no
  // loss of precision ten kilometres from the start of the road
  const C=Array.from({length:nChunks},(_,k)=>{const a=d0+k*K,b=min(d1,d0+(k+1)*K),m=roadPoint((a+b)/2);return {k,a,b,o:toStage(m.x,m.y,m.z).map(round),parts:[],raw:new Map(),wires:[],looks:new Set(),phys:new Set(),inst:new Map(),tris:0,instances:0,signs:[]}})
  const tag=k=>String(k).padStart(4,'0')
  const A=new T.Matrix4(),pv3=new T.Vector3(),qv=new T.Quaternion(),sv=new T.Vector3()
  const decompose=w=>{A.multiplyMatrices(Mw,A.fromArray(w)).multiply(C0i).decompose(pv3,qv,sv)}
  const group=(map,name,sem)=>{let q=map.get(name);if(!q)map.set(name,q={sem,protos:new Map(),P:[],O:[],S:[],I:[]});return q}
  const push=(q,proto,p,o,s)=>{let i=q.protos.get(proto);if(i==null)q.protos.set(proto,i=q.protos.size);q.P.push(...p);q.O.push(...o);q.S.push(...s);q.I.push(i)}
  const place=(ch,proto,w,sem,name)=>{decompose(w);push(group(ch.inst,name,sem),proto,[pv3.x-ch.o[0],pv3.y-ch.o[1],pv3.z-ch.o[2]],[qv.w,qv.x,qv.y,qv.z],[sv.x,sv.y,sv.z]);ch.instances++}
  // upright thing: position in game metres, turn about the vertical, scale (across, up)
  const stand=(ch,proto,x,y,z,yaw,w,h,sem,name)=>{const p=toStage(x,y,z);push(group(ch.inst,name,sem),proto,[p[0]-ch.o[0],p[1]-ch.o[1],p[2]-ch.o[2]],[cos(yaw/2),0,0,sin(yaw/2)],[w,w,h]);ch.instances++}
  const counts={},tally=n=>counts[n]=(counts[n]??0)+1
  const palette=C.map(()=>({hard:[],soft:[]}))   // what grows along each chunk, for the far forest
  // The drive passes in steps, so trees half way between two of them were only
  // seen as cards. Within 120 m of the road they stand as trees all the same.
  // (a card is scaled by the width and height of its crown picture, scatter.js)
  let raised=0
  {const all=[...trees.values()].filter(Boolean),h=treeHash(g.r,all.map(t=>t.at)),mean=h.reduce((a,b)=>a+b,0)/h.length;if(!(mean>.4&&mean<.6))throw Error('tree hash: mean '+mean);all.forEach((t,i)=>{t.pick=h[i]})}
  for(const t of trees.values()){
    if(!t)continue
    const e=t.w,n=near(e[12],e[14],reach);if(!n)continue
    const ch=C[chunkOf(n.d)],pick=t.pick,bk=lookOf(t.slot,t.code,pick),mis=hypot(e[4],e[5],e[6])/(t.rank?1:crown[t.slot][1]),alt=t.slot===3&&mis<.5?0:second(t.slot,t.code,pick),sp=speciesOf(t.slot,alt),sem=[['class','vegetation.tree'],['species',sp]]
    palette[ch.k][t.slot<3?'hard':'soft'].push([t.slot,alt,bk])
    if(t.rank||n.dist<120&&treeMesh[SLOTS[t.slot]]){
      const lods=treeMesh[SLOTS[t.slot]],lod=lods.full&&(n.dist<32||!lods.middle)?'full':'middle'
      const tall=hypot(e[4],e[5],e[6])/(t.rank?1:crown[t.slot][1]),wide=hypot(e[0],e[1],e[2])/(t.rank?1:crown[t.slot][0]),form=wood.formOf(t.slot,bk,pick,tall,t.code),proto=await wood.tree(t.slot,alt,bk,form)+(lod==='middle'&&lods.full?'|middle':'')
      // a dwarfed fir streams to the lee of the west wind, whichever way it was turned
      if(form==='mat')stand(ch,proto,e[12],e[13],e[14],toward(0,0,-.83,.36),tall,tall,sem,'Trees_'+sp)
      else if(!t.rank){stand(ch,proto,e[12],e[13],e[14],fr(pick*17.3)*PI*2,wide,tall,sem,'Trees_'+sp);raised++}
      else place(ch,proto,e,sem,'Trees_'+sp)
    }else{
      // card frame: width m[0].x, height m[1].y, sunk by .84 m[2].z (vegetation.js)
      const w=hypot(e[0],e[1],e[2]),h=hypot(e[4],e[5],e[6]),drop=.84*hypot(e[8],e[9],e[10])
      const at=roadPoint(n.d);stand(ch,await wood.card(t.slot,alt,bk,t.slot>2?varieta(t.slot,pick,mis,t.code)%4:t.tile,n.dist<300?0:min(2,airStep(n.dist,at.y,e[13]))),e[12],e[13]-drop,e[14],toward(e[12],e[14],at.x,at.z),w,h,sem,'FarTrees_'+sp)
    }
    tally(sp)
  }
  for(const sp of species.values()){
    const c=classify(sp.name)
    for(const it of sp.items){
      const n=near(it.w[12],it.w[14],reach);if(!n)continue
      const lod=c.kind==='rock'?(n.dist<45&&sp.lods.near||!sp.lods.far?'near':'far'):null
      const proto=await meshProto(c.kind==='rock'?c.base+'_'+lod:c.base==='Shrub'?'Shrub_'+verge(it.code):c.base,lod?sp.lods[lod]:sp.mesh.geometry,c,sp.mesh.material,sp.path)
      if(lod){const q=rockPairs.get(c.base)??{};q[lod]=(q[lod]??0)+1;rockPairs.set(c.base,q)}
      const rock=c.kind==='rock'||c.kind==='crag'
      place(C[chunkOf(n.d)],proto,it.w,[['class',rock?'rock':'vegetation.low']],rock?'Rocks':'Plants');tally(sp.name)
    }
  }
  // understory scatter (deterministic per chunk)
  log(`    ${raised} trees within 120 m of the road raised from cards`)
  const underCount={}
  if(underProtos.size)for(const ch of C){
    const r=rng(9157+ch.k*7919+real.id.length*31),area=(ch.b-ch.a)*2*28
    for(const [id,hab,dens,[s0,s1]] of UNDER){
      const names=underProtos.get(id);if(!names)continue
      const n=round(area*dens*.18)   // a fifth of the game's local density: the game only fills ~35 m round the eye
      for(let j=0;j<n;j++){
        const d=ch.a+r()*(ch.b-ch.a),side=r()<.5?-1:1,l=side*(PAVE+1.2+r()**.8*28),p=groundPoint(d,l)
        const cover=landCover(p.x,p.z),cls=cover&15,canopy=(cover>>4)/15,wood=cls===0||canopy>.45,sw=lawnOf.get(cellOf(p.x,p.z))
        if(hab===0&&!wood||hab===1&&(wood||cls===4||cls===6)||sw&&sw[3]>.35)continue
        if(cls===4||cls===6||!offRoad(p.x,p.z,1.2))continue
        const slope=hypot(terrainHeight(d+1,l)-terrainHeight(d-1,l),terrainHeight(d,l+1)-terrainHeight(d,l-1))/2
        if(slope>.85)continue
        const sc=s0+(s1-s0)*r()
        stand(ch,names[floor(r()*names.length)],p.x,p.y-.02,p.z,r()*PI*2,sc,sc,[['class','vegetation.low'],['species',id]],'Understory')
        underCount[id]=(underCount[id]??0)+1
      }
    }
  }
  // grass and standing stalks
  const RT=rng(5501),STALK=[['goldenrod',.2,.75,1.3],['aster',.27,.6,1.1],['frost',.33,.7,1.2],['milkweed',.36,.75,1.15],['lace',.43,.65,1.1],['timothy',.6,.75,1.15],['foxtail',.67,.75,1.2],['bluestem',.8,.8,1.2]]
  for(const [x,y,z,h,straw,hue,lawn,meadow,wood,d] of tufts){
    const ch=C[chunkOf(d)],mown=lawn>.5,cls=mown?4:straw<.3?0:straw<.55?1:hue+.3*(RT()-.5)>.62?3:2,w=mown?.66:clamp(h*1.5,.42,.95)
    stand(ch,tuftProto(cls,floor(RT()*3)),x,y-.015,z,RT()*6.283,w*(.85+.3*RT()),max(mown?.05:.09,h*(.8+.4*RT())),[['class','vegetation.low'],['species','grass']],'Grass');tally('grass tufts')
    // (the rule of steli.js: uncut stands only, fewer in the hay, none under the trees)
    const want=mown?0:sstep(.17,.32,h)*(1-.85*wood)*(1-lawn)*(1-.65*meadow)
    if(want>.05&&RT()<want*.22){
      const r=RT(),k=STALK.findIndex(q=>r<q[1]),names=k<0?null:stalkProto.get(STALK[k][0])
      if(names){const s1=STALK[k][2]+(STALK[k][3]-STALK[k][2])*RT();stand(ch,names[floor(RT()*names.length)],x+(RT()-.5)*.8,y-.02,z+(RT()-.5)*.8,RT()*6.283,s1,s1,[['class','vegetation.low'],['species',STALK[k][0]]],'Stalks');tally(STALK[k][0])}
    }
  }
  // fallen leaves on the grass and along the edges of the road
  const kindOfLeaf=c=>c[1]>.55*c[0]?0:c[1]>.3*c[0]?1:c[0]>.3?2:3
  for(const [x,y,z,d,...c] of litter){stand(C[chunkOf(d)],fallProto(kindOfLeaf(c),floor(RT()*2),0),x,y+.01,z,RT()*6.283,.8+.3*RT(),1,[['class','vegetation.low'],['species','fallen_leaves']],'FallenLeaves');tally('fallen leaves')}
  const onRoad=new T.Vector3()
  // (colours and places as in the road shader: thick where the lane ends, two or three to a square metre inside)
  // (after a few dry days two in three have cured to tan and brown)
  const cast=()=>{const q=RT();return q<.36?4:q<.66?3:q<.78?0:q<.89?1:2}
  // (above the trees of Whiteface the wind sweeps the road, as in surface.js)
  const lies=(d,l,few,w)=>{roadPoint(d,l*SPAN,.004-.00117*l*l,onRoad);if(real.treeline&&RT()<.95*alpine(onRoad.y))return;stand(C[chunkOf(d)],fallProto(cast(),floor(RT()*2),few),onRoad.x,onRoad.y,onRoad.z,RT()*6.283,w,1,[['class','vegetation.low'],['species','fallen_leaves']],'FallenLeaves');tally('fallen leaves')}
  for(let d=d0+.5;d<d1-1;d++)for(const side of [-1,1]){
    roadPoint(d,side*7,0,onRoad);const near=lawnOf.get(cellOf(onRoad.x,onRoad.z)),c=landCover(onRoad.x,onRoad.z)>>4,thick=c>3?1:near&&near[3]>.5?.75:.45
    if(RT()<thick)lies(d,side*(3.4+.95*sqrt(RT())),0,.6)
    if(RT()<.6*thick)lies(d+RT(),side*(3.6+.5*RT()),0,.5)
    if(RT()<.95*thick)lies(d+RT(),side*(1.2+2.3*RT()),1,1.5)
    if(RT()<.5*thick)lies(d+RT(),side*1.4*RT(),1,1.6)
  }
  // road chunks -> chunk meshes
  const T3=new T.Vector3()
  const scanRoad=scanSet('asphalt_04',{tile:4.04,note:'Poly Haven asphalt_04 (CC0): surface.js road scan'})
  // Overlay contracts of 160 to 880 m, each with an age of its own (surface.js):
  // the fresh ones dark, the old ones pale, with the cracks of a second scan.
  const h21=(x,y)=>{let a=fr(x*.1031),b=fr(y*.1031),c=a;const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d;return fr((a+b)*c)}
  const roadKeys=new Set([scanRoad]),pavement=d=>{
    const k=floor(d/520),a=h21(d<520*(k+.15+.7*h21(k,31.7))?k-1:k,13.1),age=a*a*(3-2*a),tone=round(15.6*(.6+.43*sstep(0,.85,age)))/20,old=sstep(.45,.95,age)>.5
    const key=scanSet(old?'asphalt_02':'asphalt_04',{key:`asphalt_${old?'old':'lane'}_${round(tone*100)}`,tile:old?3:4.04,tint:old?[2.15,2.17,2.31].map(v=>v*tone):[tone,tone,tone],note:`Poly Haven ${old?'asphalt_02 (CC0): old, cracked':'asphalt_04 (CC0):'} overlay, tone by its age as in surface.js`})
    roadKeys.add(key);return key
  }
  const snowName=u.snowMap?.value?.name?.match(/^scan:([^/]+)/)?.[1]??'asphalt_snow'
  const gravelName=u.gravelMap?.value?.name?.match(/^scan:([^/]+)/)?.[1]??'tarred_gravel'
  // (the shoulder goes through the same tone as the lanes: 4.6 x .78, and .83 for the mean age)
  const scanShoulder=scanSet(gravelName,{tile:2.2,tint:[2.98,2.98,2.98]})
  scanSet(snowName,{tile:2.5});scanSet('snow_floor',{tile:2.5})
  // the game brings every ground scan to a common brightness (terreno.js)
  const gains=u.groundGain?.value??[],floorScan=(i,tint=[1,1,1],key=GROUND[i])=>scanSet(GROUND[i],{key,tile:2.5,tint:tint.map(v=>v*(gains[i]??1)),...(i===4?{}:{orm:null,roughness:.96,sheen:0})})
  // the shader levels each rock scan, greys it and gives it the region's hue
  const cg=u.cliffGain?.value??[1,1],rockTint=new Map(),scanMean=new Map(),hue=real.id==='ny218'?[1.48,1.08,.74]:HUE[rockKind] // (iron has bled out of every joint of Storm King)
  for(const [id,k] of [[cliffA,cg[0]],[cliffB,cg[1]]]){
    const {d}=pixels(await image(`./scan/tex/${id}/diff.jpg`),128,128),m=[0,0,0];for(let i=0;i<d.data.length;i+=4)for(let j=0;j<3;j++)m[j]+=(((d.data[i+j]/255+.055)/1.055)**2.4)/16384
    const L=.3*m[0]+.59*m[1]+.11*m[2],own=rockKind===1?.32:.22;scanMean.set(id,m);rockTint.set(id,m.map((v,j)=>min(8,(L*(1-own)+v*own)*k*hue[j]*1.02/v)))
  }
  // Walls of blocks (parete.js): every stone a shade of its own; on the flat
  // beds of NY 23A the colour of its bed, and the soft rock in the seams.
  const BED=[['red',[.178,.142,.131]],['gray',[.18,.182,.206]],['blue',[.172,.187,.22]],['dark',[.16,.177,.196]],['mudstone',[.158,.109,.092]],['shale',[.113,.094,.08]]],blockKeys=new Map()
  const blockKey=n=>{
    const lay=floor((n-39.5)/4)/54,bed=rockKind!==1?-1:n<9.5?5:n<39?4:lay<.24?0:lay<.52?1:lay<.8?2:3,shade=floor(fr(n*.3819)*4),k=bed+'_'+shade
    if(!blockKeys.has(k)){
      const id=bed>3?cliffB:cliffA,f=(bed<0?[.68,.9,1.12,1.42]:[.82,.95,1.06,1.2])[shade],own=bed<0?[[1,1,1],[1.1,.97,.86],[1,1,1],[1.02,1,.95]][shade]:[1,1,1],m=scanMean.get(id)
      blockKeys.set(k,scanSet(id,{key:`rock_${id}_${bed<0?'block'+rockKind:BED[bed][0]}_${shade}`,tile:4,sheen:.3,tint:bed<0?rockTint.get(id).map((v,j)=>min(8,v*f*own[j])):BED[bed][1].map((v,j)=>min(8,v*f/m[j])),
        note:`Poly Haven ${id} (CC0), ${bed<0?'one of four shades for the blocks of a rock wall':BED[bed][0]+' beds of the Catskill rock, as in src/pendio.js'}`}))
    }
    return blockKeys.get(k)
  }
  const stone=id=>scanSet(id,{key:'rock_'+id+'_'+rockKind,tile:4,sheen:.3,tint:rockTint.get(id),note:`Poly Haven ${id} (CC0) in the grey of this region's rock`})
  // a sward passes light on from blade to blade (prato.js, fieldLight)
  // (and darker by the shade its blades throw on each other: measured on the pictures)
  const turfTone=v=>{const c=sstep(1.1,1.5,v[7]/max(v[8],.001));return [v[7]*(.88+.24*c),v[8]*(.82+.26*c),v[9]*(.62+.3*c)]},turfs=[]
  {
    const seen=new Map();for(const v of lawnOf.values())if(v[0]>.12){const t=turfTone(v),k=t.map(q=>round(sqrt(q)*40)).join();const o=seen.get(k);if(o)o[3]++;else seen.set(k,[...t,1])}
    for(const t of [...seen.values()].sort((a,b)=>b[3]-a[3])){if(turfs.length>=14)break;if(turfs.every(o=>hypot(...o.c.map((q,j)=>sqrt(q)-sqrt(t[j])))>.045))turfs.push({c:t.slice(0,3)})}
    const {d}=pixels(await image('./scan/tex/leafy_grass/diff.jpg'),64,64),m=[0,0,0];for(let i=0;i<d.data.length;i+=4)for(let j=0;j<3;j++)m[j]+=(((d.data[i+j]/255+.055)/1.055)**2.4)/4096
    for(const o of turfs)o.key=scanSet('leafy_grass',{key:'ground_turf_'+o.c.map(q=>srgb8(q).toString(16).padStart(2,'0')).join(''),tile:2.5,orm:null,roughness:.96,sheen:0,tint:o.c.map((q,j)=>q/m[j]),note:'Poly Haven leafy_grass (CC0) in the colour of the stand: green, straw and fallen leaves from the maps of src/prato.js'})
  }
  for(const [k,v] of lawnOf)if(v[0]<.12){
    let b=null;for(let q=-1;q<=1;q++)for(let p=-1;p<=1;p++){const n=lawnOf.get(k+p*65536+q);if(n&&n[0]>.2&&(!b||n[0]>b[0]))b=n}
    if(b)edgeOf.set(k,b)
  }
  const turfAt=(v,j)=>{const t=turfTone(v);let b=null,bd=9;for(const o of turfs){const e=hypot(...o.c.map((q,k)=>sqrt(q)-sqrt(t[k])))+.03*fr(j*7.3+o.c[0]*91);if(e<bd){bd=e;b=o.key}}return b}
  // Beyond those maps (some 50 m) a lawn or field goes on in the mean colour it
  // has beside the road there, mixed over plots of 96 m.
  const plots=new Map(),fields=new Map()
  for(const [k,v] of lawnOf)if(v[0]>.2){
    const j=((k%65536)+98304)%65536-32768,x=((k-j)/65536+.5)*3,z=(j+.5)*3,c=landCover(x,z)&15;if(c!==1&&c!==2)continue
    const p=floor(x/96)+','+floor(z/96)+','+c,m=plots.get(p)??plots.set(p,[0,0,0,0]).get(p);for(let q=0;q<3;q++)m[q]+=v[7+q];m[3]++
  }
  const fieldAt=(x,z,c,j)=>{
    const a=floor(x/96),b=floor(z/96),k=a+','+b+','+c;let m=fields.get(k)
    if(m===undefined){
      m=[0,0,0,0];for(let q=-4;q<=4;q++)for(let p=-4;p<=4;p++)for(const e of [1,2]){const n=plots.get((a+p)+','+(b+q)+','+e);if(!n||n[3]<12)continue;const w=(e===c?1:.05)/(1+p*p+q*q)**2;for(let i=0;i<3;i++)m[i]+=n[i]/n[3]*w;m[3]+=w}
      fields.set(k,m=m[3]?m.map(v=>v/m[3]):null)
    }
    return m&&turfs.length?turfAt([0,0,0,0,0,0,0,m[0],m[1],m[2]],j):groundKeys.meadow
  }
  const groundKeys={wood:floorScan(0),wood2:floorScan(7),needles:floorScan(8),grass:floorScan(5),lawn:floorScan(5,[.62,.86,.4],'ground_lawn'),meadow:floorScan(5,[1.15,1.02,.7],'ground_meadow'),
    moss:floorScan(3),gravel:floorScan(4),
    chips:floorScan(2,[.2,.175,.145],'ground_chips'),litter:floorScan(0,[.32,.31,.295],'ground_wall_leaves'), // (always in the shade of their wall)
    cliff:stone(cliffA),cliff2:stone(cliffB)}
  // Where rock breaks through, where fir mats and alpine grass lie: the rules
  // of the ground shader (pendio.js) on its own noise, one answer per triangle.
  const FN=await raw('./surface/fields.png'),grain=(p,q)=>{const k=(floor((1-fr(q))*FN.h*.99999)*FN.w+floor(fr(p)*FN.w))*4;return [FN.a[k]/255,FN.a[k+1]/255,FN.a[k+2]/255,FN.a[k+3]/255]}
  const TL=real.treeline?real.treeline-real.datum:null   // the tree line as a height of the game
  if(TL!=null){
    const {d}=pixels(await image('./scan/tex/leafy_grass/diff.jpg'),64,64),{d:e}=pixels(await image(`./scan/tex/${GROUND[2]}/diff.jpg`),64,64)
    const mean=a=>{const m=[0,0,0];for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++)m[j]+=(((a[i+j]/255+.055)/1.055)**2.4)/4096;return m},g=mean(d.data),s=mean(e.data)
    const dyed=(id,m,key,c,note)=>scanSet(id,{key,tile:2.5,orm:null,roughness:.96,sheen:0,tint:c.map((q,j)=>min(8,q/m[j])),note})
    Object.assign(groundKeys,{krummholz:dyed('leafy_grass',g,'ground_krummholz',[.045,.067,.038],'mats of dwarf fir seen from afar'),sedge:dyed('leafy_grass',g,'ground_sedge',[.27,.23,.14],'alpine sedge, cured'),
      heath:dyed('leafy_grass',g,'ground_heath',[.165,.105,.068],'alpine heath in October'),lichen:dyed('leafy_grass',g,'ground_black_moss',[.075,.085,.04],'black moss among alpine grit'),grit:dyed(GROUND[2],s,'ground_grit',[.23,.23,.225],'frost-sorted grit above the tree line')})
  }
  const signKey=u.signs?.value?.image?constMat('signs_'+real.id,{diffuse:`textures/route/${real.id}/signs.png`,roughness:.35,note:'NYSDOT retroreflective sheeting atlas (sign-layout.js), per route'}):null
  if(signKey)await write(`@root/textures/route/${real.id}/signs.png`,await encode((()=>{const t=u.signs.value,[c,x]=canvas(t.image.width,t.image.height);if(t.flipY===false){x.translate(0,c.height);x.scale(1,-1)}x.drawImage(t.image,0,0);return c})()))
  const hardware=constMat('galvanised_steel',{color:[.55,.56,.57],roughness:.42,metallic:.85,note:'galvanised hardware (posts, sign backs)'})
  const metalScan=scanSet('metal_plate',{tile:1.5,key:'guardrail_steel',note:'Poly Haven metal_plate (CC0) as galvanised W-beam'})
  const stoneScan=scanSet('stacked_stone_wall',{tile:2,disp:false})
  const meanOf=async id=>{const {d}=pixels(await image(`./scan/tex/${id}/diff.jpg`),64,64),m=[0,0,0];for(let i=0;i<d.data.length;i+=4)for(let j=0;j<3;j++)m[j]+=(((d.data[i+j]/255+.055)/1.055)**2.4)/4096;return m}
  // Cor-Ten box beams of the two parks; cast concrete of abutments, wing walls
  // and deck edges, both in the tones of road.js
  const inTone=async(id,key,c,note)=>{const m=await meanOf(id);return scanSet(id,{key,tile:1.5,disp:false,tint:c.map((v,j)=>min(8,v/m[j])),note:`Poly Haven ${id} (CC0) ${note}`})}
  const cortenScan=await inTone('rust_coarse_01','guardrail_corten',[.165,.088,.052],'as weathering steel'),castScan=await inTone('brushed_concrete','cast_concrete',[.285,.281,.272],'as cast concrete')
  const plain={white:constMat('reflector_white',{color:[.8,.77,.68],roughness:.3,note:'reflector of a delineator'}),amber:constMat('reflector_amber',{color:[.86,.5,.06],roughness:.3,note:'reflector of a delineator'}),green:constMat('marker_green',{color:[.03,.16,.09],roughness:.45,note:'plate of a reference marker'})}
  // What a face of the roadside mesh is made of: road.js marks rails (uv.x above
  // 6), masonry (below -6), cast walls (3 to 4) and reflectors (2 to 2.2); the
  // rest tells itself by its tone.
  const madeOf=(u,c)=>{
    const [r,g,b]=c,warm=r-b
    if(u>2&&u<2.2)return ['guardrail',g<.8*r?plain.amber:plain.white]
    if(g>2*r&&g>.1)return ['guardrail',plain.green]
    if(u>3&&u<4)return ['wall',castScan]
    if(u<-6)return ['wall',stoneScan]
    if(r>1.7*b&&r<.3)return ['guardrail',cortenScan]
    if(u>6)return ['guardrail',metalScan]
    if(r>.2&&r<.45&&warm>.005&&warm<.035&&abs(r-g)<.012)return ['wall',castScan]
    return abs(r-g)<.03&&r>.33&&warm>.02&&warm<.07?['wall',stoneScan]:['guardrail',metalScan]
  }
  const markYellow=constMat('paint_yellow',{color:[.68,.42,.04],roughness:.45,note:'thermoplastic lane paint, double yellow'})
  const markWhite=constMat('paint_white',{color:[.72,.71,.66],roughness:.45,note:'thermoplastic lane paint, edge line'})
  const waterKey=constMat('water',{color:[.02,.045,.05],roughness:.03,opacityValue:.85,ior:1.333,note:'lake and stream surface (static)'})
  const LOOKS='../../../materials/scans.usda'
  const signSites=roadSigns.filter(s=>s.d>=(d0<=0?lo:d0-2)&&s.d<=(d1>=LENGTH?hi:d1+2)).map(s=>({...s,p:roadPoint(s.d,s.x)}))
  const MUTCD={chevron:'W1-8',speed:'R2-1',advisory:'W13-1P',deer:'W11-3',direction:'D1',tunnel:'W-tunnel',distance:'W16-2P',warning:'W1-x (curve/turn)'}
  for(const [v,parts] of chunks){
    const ch=C[chunkOf(v+40)]
    // road: lanes and shoulders by lateral offset (uv.x = l)
    {
      const R=parts.road,lanes=new Map(),shoulders=[],mid=(t,j)=>(R.uv[R.I[t*3]*2+j]+R.uv[R.I[t*3+1]*2+j]+R.uv[R.I[t*3+2]*2+j])/3
      for(let t=0;t<R.I.length/3;t++)if(abs(mid(t,0))<3.95){const k=pavement(mid(t,1));if(!lanes.has(k))lanes.set(k,[]);lanes.get(k).push(t)}else shoulders.push(t)
      for(const [name,list,key,sem,phys] of [...[...lanes].map(([k,l],i)=>[i?'Lanes'+i:'Lanes',l,k,'road','Road']),['Shoulder',shoulders,scanShoulder,'shoulder','Shoulder']]){
        if(!list.length)continue
        const m=pick(R.P,R.I,list),pts=P(m.points)
        ch.parts.push({group:'Road',name:`${name}_${v}`,mesh:{points:pts,normals:vertexNormals(pts,m.indices),stFV:boxST(pts,m.indices,materials.get(key).tile),indices:m.indices,sem:[['class',sem]],material:`LOOK:${key}`,
          collision:true,physMaterial:`PHYS:${phys}`,data:{drivable:1,surface:sem}}})
        ch.looks.add(key);ch.phys.add(phys);ch.tris+=list.length
      }
    }
    // terrain: per-face material by land cover, slope and verge
    if(parts.hill){
      const H=parts.hill,pts=P(H.P),nor=vertexNormals(pts,H.I),flat=new Map(),steep=new Map()
      for(let t=0;t<H.I.length/3;t++){
        const a=H.I[t*3]*3,b=H.I[t*3+1]*3,c=H.I[t*3+2]*3
        const ux=pts[b]-pts[a],uy=pts[b+1]-pts[a+1],uz=pts[b+2]-pts[a+2],vx=pts[c]-pts[a],vy=pts[c+1]-pts[a+1],vz=pts[c+2]-pts[a+2]
        const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,up=abs(nz)/(hypot(nx,ny,nz)||1)
        const gx=(H.P[a]+H.P[b]+H.P[c])/3,gz=(H.P[a+2]+H.P[b+2]+H.P[c+2])/3
        const l=abs((H.uv[H.I[t*3]*2]+H.uv[H.I[t*3+1]*2]+H.uv[H.I[t*3+2]*2])/3)
        // near the road the habitat map of the grass decides, beyond it the land cover
        const gy=(H.P[a+1]+H.P[b+1]+H.P[c+1])/3,soil=j=>H.terra?(H.terra[a/3*4+j]+H.terra[b/3*4+j]+H.terra[c/3*4+j])/3:[.5,0,0,1][j]
        // (a triangle of 14 m and more asks only the widest of the three: else the slope is a mosaic)
        const wide=hypot(ux,uy)>14||hypot(vx,vy)>14,A1=grain(gx*.0113+.31,gz*.0113+.31),B1=wide?[A1[1],.25+.5*A1[3],A1[0],.5]:grain(gx*.049+.53,gz*.049+.19),C1=wide?[.5,.5,.5,.5]:grain(gx*.31+.11,gz*.31+.7),alp=TL==null?0:sstep(TL-110,TL,gy),steepness=1-up
        // (the map calls the stunted fir of Whiteface grass or developed land)
        const cover=landCover(gx,gz),mapped=cover&15,fir=TL!=null&&gy+real.datum>900&&gy<TL-20&&[0,1,2,6,7].includes(mapped),cls=fir?0:mapped,canopy=fir?max(.8,(cover>>4)/15):(cover>>4)/15,cell=cellOf(gx,gz),sw=edgeOf.get(cell)??lawnOf.get(cell),con=conifer(gx,gz)
        const hsh=((gx*.071+gz*.113)%1+1)%1,leaves=con>.55+.2*(hsh-.5)?groundKeys.needles:sin(gx*.05)+sin(gz*.043)>.6?groundKeys.wood2:groundKeys.wood
        const block=H.tone&&(H.tone[a+1]>0||H.tone[b+1]>0||H.tone[c+1]>0)
        let mat=false
        if(TL!=null&&l>25&&steepness<.42&&!block){
          const cr=mapped===4?0:mapped===0||mapped===5?max((cover>>4)/15,.8):(cover>>4)/15,ca=mapped===3?1:mapped===7||mapped===6?.7:0
          if(ca>.35||alp>.02)mat=.55*grain(gx*.021+.83,gz*.021+.83)[0]+.3*B1[2]+.15*C1[1]<.5+.29*(max(cr,(ca>.9?.22:.8)*(1-.7*sstep(TL+10,TL+110,gy)))-.5)
        }
        let bare=max(sstep(.36,.62,soil(1)+.5*(C1[2]-.5)+.35*(B1[3]-.5)),sstep(.33,.45,steepness+.16*(B1[0]-.5)+.07*(C1[1]-.5)))
        if(alp)bare=max(bare,alp*sstep(.43,.53,.5*A1[2]+.35*B1[0]+.15*C1[3]+.5*soil(1)-.12*(2*soil(0)-1)))
        const rocky=block||bare>.5&&!mat&&l>PAVE+.9,alpine=alp<.5?null:.7*B1[2]+.3*C1[0]>.6?groundKeys.lichen:.65*B1[1]+.35*C1[2]>.54?groundKeys.sedge:.6*B1[0]+.4*C1[1]>.53?groundKeys.heath:groundKeys.grit
        const raw=soil(2),brook=soil(0)>.85&&raw>.7&&soil(3)<.3,chipped=!block&&!brook&&up>.86&&!(alp>.5)&&raw+.3*(C1[0]-.5)>.8
        const key=block?blockKey(H.terra?H.terra[a/3*4+2]*255:60):rocky?(.6*A1[3]+.4*B1[1]>.56?groundKeys.cliff2:groundKeys.cliff):l<PAVE+.9?(alpine?groundKeys.grit:groundKeys.gravel):mat?groundKeys.krummholz:chipped?(.6*C1[2]+.4*B1[0]>.54?groundKeys.litter:groundKeys.chips):
          sw&&(alpine||cls!==3&&cls!==7)?(turfs.length&&sw[0]>.12&&(sw[6]<.6||sw[3]>.45)?turfAt(sw,hsh):alpine??(sw[6]>.4||canopy>.4?leaves:groundKeys.grass)):
          alpine?alpine:cls===3||cls===7?groundKeys.cliff2:cls===4||cls===5?groundKeys.moss:cls===1||cls===2?fieldAt(gx,gz,cls,hsh):cls===6?groundKeys.gravel:canopy>.3?leaves:groundKeys.grass
        const sub=rocky?steep:flat;if(!sub.has(key))sub.set(key,[]);sub.get(key).push(t)
      }
      for(const [name,sub] of [['Ground',flat],['Cliff',steep]]){
        const list=[...sub.values()].flat();if(!list.length)continue
        const m=pick(pts,H.I,list,[[nor,3]]),q=m.points,tile=2.5,ox=floor(ch.o[0]/tile),oy=floor(ch.o[1]/tile);let st=null,o=0
        if(sub===flat){st=new Float32Array(q.length/3*2);for(let i=0;i<st.length/2;i++){st[i*2]=q[i*3]/tile-ox;st[i*2+1]=q[i*3+1]/tile-oy}}
        ch.parts.push({group:'Terrain',name:`${name}_${v}`,mesh:{points:q,normals:st?m.extra[0]:null,st,stFV:st?null:boxST(q,m.indices,4),indices:m.indices,kp:1e3,kn:1e2,kt:1e2,sem:[['class','terrain']],collision:true,physMaterial:'PHYS:Terrain',
          subsets:[...sub].map(([k,f])=>{const r={name:k,faces:f.map((_,j)=>o+j),material:`LOOK:${k}`};o+=f.length;return r})}})
        for(const k of sub.keys())ch.looks.add(k)
      }
      ch.phys.add('Terrain');ch.tris+=H.I.length/3
    }
    // guardrails, posts, walls: subsets by finish (tone colour)
    if(parts.hard&&parts.hard.I.length){
      const Hd=parts.hard,kinds={guardrail:new Map(),wall:new Map()}
      for(let t=0;t<Hd.I.length/3;t++){
        const i=Hd.I[t*3]*3,c=Hd.tone?[Hd.tone[i],Hd.tone[i+1],Hd.tone[i+2]]:[.3,.31,.32]
        const [cls,key]=madeOf(Hd.uv?Hd.uv[Hd.I[t*3]*2]:0,c),sub=kinds[cls]
        if(!sub.has(key))sub.set(key,[]);sub.get(key).push(t)
      }
      for(const [cls,sub] of Object.entries(kinds)){
        const list=[...sub.values()].flat();if(!list.length)continue
        const m=pick(Hd.P,Hd.I,list),pts=P(m.points);let o=0
        const phys=cls==='wall'?'Rock':'Steel'
        ch.parts.push({group:'Roadside',name:`${cls==='wall'?'Wall':'Guardrail'}_${v}`,mesh:{points:pts,normals:vertexNormals(pts,m.indices),stFV:boxST(pts,m.indices,1.5),indices:m.indices,sem:[['class',cls]],collision:true,physMaterial:'PHYS:'+phys,
          subsets:[...sub].map(([k,f])=>{const q={name:k,faces:f.map((_,j)=>o+j),material:`LOOK:${k}`};o+=f.length;return q})}})
        for(const k of sub.keys())ch.looks.add(k);ch.phys.add(phys);ch.tris+=list.length
      }
    }
    // signs: split the chunk's sign mesh per surveyed site
    if(parts.sign&&signKey){
      const S=parts.sign,by=new Map()
      for(let t=0;t<S.I.length/3;t++){
        const a=S.I[t*3]*3,x=S.P[a],z=S.P[a+2]
        let best=null,bd=64
        for(const s of signSites){const q=(s.p.x-x)**2+(s.p.z-z)**2;if(q<bd){bd=q;best=s}}
        const k=best?best.d:-1
        if(!by.has(k))by.set(k,[]);by.get(k).push(t)
      }
      for(const [d,list] of by){
        const site=signSites.find(s=>s.d===d),m=pick(S.P,S.I,list,[[S.uv,2],[S.tone,3]]),pts=P(m.points)
        const plate=[],hw=[]
        for(let t=0;t<list.length;t++)(m.extra[1]&&m.extra[1][m.indices[t*3]*3+2]===0?plate:hw).push(t)
        const boards=site?.boards??[],face=boards.map(b=>signFaces[b.cell]).filter(Boolean)
        const type=site?.boards?.[0]?.kind??'unknown'
        ch.phys.add('Steel')
        ch.parts.push({group:'Signs',name:`Sign_${d<0?'misc_'+v:d}`,mesh:{physMaterial:'PHYS:Steel',kt:1e5,points:pts,normals:vertexNormals(pts,m.indices),st:m.extra[0],indices:m.indices,sem:[['class','sign'],['sign_type',type]],collision:'convexHull',
          subsets:[{name:'Face',faces:plate,material:`LOOK:${signKey}`},{name:'Hardware',faces:hw,material:`LOOK:${hardware}`}],
          data:site?{signType:type,mutcd:MUTCD[type]??type,text:face.map(f=>f.label).filter(Boolean).join(' | ')||null,boards:boards.map(b=>b.kind+(signFaces[b.cell]?.label?':'+signFaces[b.cell].label:'')).join(', '),
            d:site.d,side:site.side>0?'right':'left',offsetMetres:+site.x.toFixed(2),yawDeg:+((-site.yaw-real.rot)*deg).toFixed(1)}:{signType:'unassigned'},
          attrs:site?[`custom string sign:type = "${type}"`,`custom string sign:mutcd = "${MUTCD[type]??type}"`,`custom string sign:text = "${face.map(f=>f.label).filter(Boolean).join(' | ').replace(/"/g,"'")}"`]:null}})
        ch.tris+=list.length;if(site)ch.signs.push(site.d)
      }
      ch.looks.add(signKey);ch.looks.add(hardware)
    }
    if(parts.stream){
      const S=parts.stream,pts=P(S.P)
      ch.parts.push({group:'Water',name:`Creek_${v}`,mesh:{points:pts,normals:vertexNormals(pts,S.I),indices:S.I,sem:[['class','water']],material:`LOOK:${waterKey}`}})
      ch.looks.add(waterKey)
    }
  }
  // lane markings (the game paints them in the road shader): 4 mm strips. The
  // road's vertices carry the codes, a row every 2 m (road.js): how far the
  // crosswalk is, which way may pass, where a lay-by opens the edge line.
  const paint=new Map(),walks=[]
  for(const [,{road:R}] of chunks)if(R.tone)for(let i=0;i<R.uv.length/2;i++){
    const d=R.uv[i*2+1],q=round(d/2);if(abs(R.uv[i*2])>.01||abs(d/2-q)>.01||paint.has(q))continue
    paint.set(q,R.tone[i*3+2]<0?round(-R.tone[i*3+2]*4):0);if(R.tone[i*3+1]<-.85)walks.push(q*2)
  }
  // full lines where two rows differ, as in the shader; 3 m strokes every 12.2 m
  const codeAt=q=>{const a=paint.get(q)??0;return a===(paint.get(q+1)??0)?a:0}
  const strokes=(a,b)=>{const o=[];for(let n=floor(a/12.192);n*12.192<b;n++){const p=max(a,n*12.192),q=min(b,n*12.192+3.048);if(q-p>.01)o.push([p,q])}return o}
  const LINES=[['CentreLine_L',-.115,.112,markYellow,(c,a,b)=>c&2?c&1?[]:strokes(a,b):[[a,b]]],['CentreLine_R',.115,.112,markYellow,(c,a,b)=>c&1?c&2?[]:strokes(a,b):[[a,b]]],
    ['CentreLine',0,.112,markYellow,(c,a,b)=>(c&3)===3?strokes(a,b):[]],
    ['EdgeLine_L',-3.937,.116,markWhite,(c,a,b)=>c&16?[]:[[a,b]]],['EdgeLine_R',3.937,.116,markWhite,(c,a,b)=>c&8?[]:[[a,b]]]]
  const begin=min(d0,...chunks.keys()),end=max(d1,...[...chunks.keys()].map(v=>v+80))
  for(const ch of C){
    const from=ch===C[0]?begin:ch.a,to=ch===C.at(-1)?end:ch.b
    const lay=(name,type,key,strips)=>{
      const pts=[],idx=[],st=[]
      for(const [run,x0,x1] of strips)run.forEach((d,i)=>{
        const n=pts.length/3;for(const x of [x0,x1]){roadPoint(d,x,.004-.00117*(x/SPAN)**2,T3);pts.push(T3.x,T3.y,T3.z);st.push(x===x1?1:0,(d-ch.a)/4)}
        if(i)idx.push(n-2,n-1,n,n,n-1,n+1)
      })
      if(!idx.length)return
      ch.parts.push({group:'Road',name,mesh:{points:P(Float32Array.from(pts)),indices:Uint32Array.from(idx),sem:[['class','lane_marking'],['marking_type',type]],material:`LOOK:${key}`}})
      ch.looks.add(key)
    }
    for(const [name,x,w,key,on] of LINES){
      const runs=[]
      for(let q=floor(from/2);q*2<to-.01;q++){
        const a=max(from,q*2),b=min(to,q*2+2);if(b-a<.01)continue
        let list=on(codeAt(q),a,b)
        if(key===markYellow)for(const w of walks)if(abs(w-a)<5)list=list.flatMap(([p,r])=>[[p,min(r,w-1.8)],[max(p,w+1.8),r]].filter(e=>e[1]-e[0]>.01))
        for(const [p,r] of list){const o=runs.at(-1);if(o&&p-o.at(-1)<.001)o.push(r);else runs.push([p,r])}
      }
      lay(name,key===markYellow?'centre_line':'edge_line',key,runs.map(r=>[r,x*SPAN-w/2,x*SPAN+w/2]))
    }
    lay('Crosswalk','crosswalk',markWhite,walks.filter(w=>w>=from&&w<to).flatMap(w=>[-3,-2,-1,0,1,2].map(n=>[[w-1.5,w,w+1.5],1.2*n*SPAN,(1.2*n+.6)*SPAN])))
  }
  // ---- houses, landmarks, shops, street furniture, walls, drives, hedges
  log('  buildings and works')
  const style=new Stile({scanSet,constMat,gen,write,log}),classe=classi(near),awn=new Map(),used=new Set()
  const stand2=cells.map(c=>[c,near3k(c.cx,c.cz)]).filter(q=>q[1])
  style.count(stand2.map(q=>q[0]));const tones=await style.bake(),built2={}
  const label=(ch,n)=>{n=U.ident(n);while(used.has(ch.k+n))n+='_b';used.add(ch.k+n);return n}
  for(const [c,n] of stand2){
    const ch=C[chunkOf(n.d)],title2=c.name.replace(/-/g,'m').replace(/ • /,'_')
    if(c.kind==='shrub'){
      // sprays of the leaf atlas; a material per leaf colour
      const by=new Map();for(let t=0;t<c.I.length;t+=3){const v=c.I[t]*3,k=[0,1,2].map(j=>round(c.leaf[v+j]*14)).join('_');if(!by.has(k))by.set(k,[]);by.get(k).push(c.I[t],c.I[t+1],c.I[t+2])}
      const indices=[],subsets=[];let o=0
      for(const [k,list] of by){
        const key='casa_foglie_'+k,col=k.split('_').map(v=>(v/14)**2)
        if(!materials.has(key))constMat(key,{diffuse:await gen('siepe_foglie.jpg',async()=>{const {w,h,a}=await atlas(SPRAYS,1),[cn,x]=canvas(w,h),d=x.createImageData(w,h),q=d.data
          for(let i=0;i<w*h*4;i+=4){const g=srgb8((.55+.9*a[i]/255)*a[i+1]/255*.7);q[i]=q[i+1]=q[i+2]=g;q[i+3]=255}
          x.putImageData(d,0,0);return encode(cn,'image/jpeg',.88)}),opacity:await leafAlpha(),cutout:.46,roughness:.7,sheen:.2,twoSided:true,translucency:.4,tint:col.map(v=>min(8,v*3.8)),note:'hedges, garden shrubs and leaf piles (src/real-siepi.js) on the spray atlas'})
        for(const v of list)indices.push(v);subsets.push({name:key,faces:Array.from({length:list.length/3},(_,i)=>o+i),material:'LOOK:'+key});o+=list.length/3;ch.looks.add(key)
      }
      ch.parts.push({group:'Plants',name:label(ch,title2),mesh:{points:F.point(c.P,new Float64Array(c.P.length)),st:c.uv,indices,subsets,doubleSided:true,kp:1e3,kt:1e5,sem:[['class','vegetation.low'],['species','shrub']]}})
      ch.tris+=o;built2.shrubs=(built2.shrubs??0)+o;continue
    }
    for(const q of dividi(c,style,classe,F,awn)){
      const k=CLASSI[q.cls]
      ch.parts.push({group:k.group,name:label(ch,title2+'_'+q.cls.replace(/\W/g,'_')),mesh:{points:q.points,st:q.st,indices:q.indices,sem:k.sem,collision:!!k.phys,physMaterial:k.phys?'PHYS:'+k.phys:null,kp:q.cls==='sign'?1e4:1e3,kt:1e4,
        subsets:q.subsets.map(s=>({name:s.key,faces:s.faces,material:'LOOK:'+s.key})),data:{source:c.name,...(q.cls==='building'?{footprints:'OpenStreetMap (ODbL)'}:{})}}})
      for(const s of q.subsets)ch.looks.add(s.key)
      if(k.phys)ch.phys.add(k.phys);ch.tris+=q.tris;built2[q.cls]=(built2[q.cls]??0)+q.tris
    }
  }
  await style.palette();await style.awnings(awn)
  log('    '+Object.entries(built2).map(([k,v])=>k+' '+v).join(', ')+' triangles; colours '+JSON.stringify(tones).replace(/["{}]/g,''))
  // ---- wires: one curves prim per chunk
  const wireKey=constMat('wire',{color:[.03,.03,.032],roughness:.6,note:'power and telephone lines, stay cables'})
  for(const w of wires){const n=near3k(w.pts[0],w.pts[2]);if(n)C[chunkOf(n.d)].wires.push(w)}
  // ---- parked cars: whole vehicles of export/vehicles without rigid bodies
  const cars=[],carKinds=new Set()
  for(const s of g.realParked?.list??[]){
    const n=near3k(s.x,s.z),file=fleet[s.variant]?.file;if(!n||!file)continue
    const ch=C[chunkOf(n.d)],id=U.ident(file+'_'+String(s.tint).replace('#',''))
    decompose(new T.Matrix4().makeRotationFromEuler(new T.Euler(s.pitch||0,-s.yaw,s.roll||0,'YXZ')).setPosition(s.x,s.y,s.z).elements)
    const name='Car_'+String(cars.length).padStart(3,'0'),p=[pv3.x-ch.o[0],pv3.y-ch.o[1],pv3.z-ch.o[2]].map(v=>+v.toFixed(4)),sem=[['class','vehicle'],['state','parked']]
    ch.raw.set('Vehicles',(ch.raw.get('Vehicles')??'')+`        def Xform "${name}" (\n            instanceable = true\n            prepend apiSchemas = [${U.semSchemas(sem).join(', ')}]\n            prepend references = @../../../vehicles/parked.usda@</Parked/${id}>\n        )\n        {\n            double3 xformOp:translate = (${p.join(', ')})\n            quatf xformOp:orient = (${[qv.w,qv.x,qv.y,qv.z].map(v=>+v.toFixed(6)).join(', ')})\n            uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:orient"]\n${U.semAttrs(sem,3)}        }\n`)
    carKinds.add(id);cars.push({id,file,colour:s.tint,d:+n.d.toFixed(1)})
  }
  // write chunk layers
  const chunkFiles=[]
  let totTris=0,totInst=0
  const rel=(p,o)=>{const q=new Float64Array(p.length);for(let i=0;i<p.length;i+=3){q[i]=p[i]-o[0];q[i+1]=p[i+1]-o[1];q[i+2]=p[i+2]-o[2]}return q}
  const instances=(map,depth,lib)=>{
    let t=''
    for(const [gname,gi] of map){
      const names=[...gi.protos.keys()],protoTxt=names.map(n=>{const [base,variant]=n.split('|');return U.arc('Xform',n.replace('|','_'),{instanceable:true,reference:`@${lib}@</Library/${base}>`,variants:variant?{lod:variant}:null},depth+2)}).join('')
      t+=U.instancer2(gname,{prototypes:protoTxt,protoNames:names.map(n=>n.replace('|','_')),protoIndices:gi.I,positions:gi.P,orientations:gi.O,scales:gi.S,sem:gi.sem},depth)
    }
    return t
  }
  for(const ch of C){
    if(!ch.parts.length&&!ch.inst.size)continue
    const root=`/C_${tag(ch.k)}`
    if(ch.wires.length)ch.looks.add(wireKey)
    const fix=s=>s.replace(/<LOOK:([^>]+)>/g,(_,k)=>`<${root}/Looks/${U.ident(k)}>`).replace(/<PHYS:([^>]+)>/g,(_,k)=>`<${root}/Physics/${k}>`)
    const groups=new Map(ch.raw)
    for(const p of ch.parts)groups.set(p.group,(groups.get(p.group)??'')+U.mesh2(p.name,{...p.mesh,points:rel(p.mesh.points,ch.o)},2))
    if(ch.wires.length)groups.set('Wires',U.curves('Lines',{lines:ch.wires.map(w=>rel(P(Float32Array.from(w.pts)),ch.o)),widths:ch.wires.map(w=>w.r),sem:[['class','wire']],material:`LOOK:${wireKey}`},2))
    let body=`    double3 xformOp:translate = (${ch.o.join(', ')})\n    uniform token[] xformOpOrder = ["xformOp:translate"]\n`
    for(const [gname,txt] of groups)body+=`    def Xform "${gname}"\n    {\n${txt}    }\n`
    const inst=instances(ch.inst,2,'../library.usda')
    if(inst)body+=`    def Xform "Instances"\n    {\n${inst}    }\n`
    body+=U.scope('Looks',lookPrims(ch.looks,2,LOOKS),1)
    body+=`    def Scope "Physics"\n    {\n${physPrims(ch.phys,2)}    }\n`
    const file=`chunks/c_${tag(ch.k)}.usda`
    await write(file,U.header({defaultPrim:'C_'+tag(ch.k),doc:`${title}: ${ch.a}-${ch.b} m along the route`})+
      U.arc('Xform','C_'+tag(ch.k),{kind:'component',data:{rangeStart:ch.a,rangeEnd:ch.b,triangles:ch.tris,instances:ch.instances,signs:ch.signs.length},body:fix(body)},0))
    chunkFiles.push({k:ch.k,file,a:ch.a,b:ch.b,tris:ch.tris,instances:ch.instances})
    totTris+=ch.tris;totInst+=ch.instances;ch.parts=ch.raw=ch.inst=null
  }

  // ---- far forest: crossed cards from the land cover, as lontano.js plants
  // them beyond the streamed trees, and the forest on the crests (real-far.js)
  log('  far land and water')
  const woods=new Map(),SIZE=[[17.4,19.4],[18.5,19.1],[16.4,22.6],[11.1,22.2],[4,16.8]],RF=rng(9241)
  const farTree=async(x,y,z,slot,alt,bk,w,h,road,air)=>{const sp=speciesOf(slot,alt),name=await wood.card(slot,alt,bk,floor(RF()*4),air),a=round(toward(x,z,road[0],road[1])/PI*32)/32*PI
    push(group(woods,'Forest_'+sp,[['class','vegetation.tree'],['species',sp]]),name,toStage(x,y,z).map(v=>+v.toFixed(1)),[+cos(a/2).toFixed(4),0,0,+sin(a/2).toFixed(4)],[w,w,h].map(v=>+v.toFixed(1)))}
  const kindAt=(x,z,d)=>{
    const q=palette[chunkOf(d)],con=conifer(x,z),soft=RF()<(con<0?.35:con),list=soft?q.soft:q.hard
    if(list.length)return list[floor(RF()*list.length)]
    return soft?[3,0,'evergreen']:[1,0,'h50']
  }
  // How wooded a far place is (lontano.js, stand): the mapped canopy, the tree
  // line of Whiteface, nothing in lakes, bogs and wet meadows.
  const woodAt=(x,z,y)=>{
    const c=landCover(x,z),cls=c&15,E=y+real.datum,tl=real.treeline,f=farLand;let k=cls===0||cls===5||cls===7?(c>>4)/15:0
    if(tl){if(E>900&&E<tl+90)k=max(k,.8*(1-max(0,(E-tl+20)/110)));k*=1-clamp((E-tl-20)/80)}
    if(k&&(f?.water||f?.open)){const i=round((x-f.x0)/f.step),q=round((z-f.z0)/f.step);if(i>=0&&q>=0&&i<f.w&&q<f.h&&(f.water?.[q*f.w+i]===1||f.open?.[q*f.w+i]>127))k=0}
    return k
  }
  // Toward the sun the leaves of a far wood let light through; beside the sun and
  // away from it one sees the shade of its caps. Which of the two holds is asked of
  // the road that passes there (up to twice the shortest distance), above all of the
  // stretch that heads for the place: there it stands in the windscreen. In cells of 100 m.
  const roadY=stations.map(s=>roadPoint(s[2]).y),glow=(()=>{
    const s=lighting.afternoon.sun,X=cr*s[0]-sr*s[1],Z=-sr*s[0]-cr*s[1],some=stations.flatMap(([x,z],i)=>{if(i%16)return [];const a=stations[max(0,i-2)],b=stations[min(stations.length-1,i+2)],l=hypot(b[0]-a[0],b[1]-a[1])||1;return [[x,z,(b[0]-a[0])/l,(b[1]-a[1])/l]]}),memo=new Map()
    return (x,z)=>{
      const i=round(x/100),j=round(z/100),k=i*1e5+j;let v=memo.get(k)
      if(v===undefined){
        const D=some.map(p=>(p[0]-i*100)**2+(p[1]-j*100)**2),b=D.reduce((a,e)=>min(a,e));let w=0,f=0
        some.forEach((p,q)=>{if(D[q]>4*b+1e4)return;const l=sqrt(D[q]+1),vx=(i*100-p[0])/l,vz=(j*100-p[1])/l,g=max(.1,vx*p[2]+vz*p[3])**3/(D[q]+100);w+=g;f+=g*(vx*X+vz*Z)})
        memo.set(k,v=f/w)
      }
      return v
    }
    // (the borders between two ways of light and between two steps of the haze are
    // left to chance, tree by tree, or they would run over the hills as lines)
  })(),about=()=>1.06+.18*RF(),caps=(x,z,air)=>(RF()<sstep(.28,.56,glow(x,z))?30:20)+min(5,air)
  let farTrees=0
  for(let j=0;j<quad.h;j++)for(let i=0;i<quad.w;i++){
    const D=quad.D[j*quad.w+i];if(D<150||D>1250)continue
    // 8 m cells, every second one
    if((i*7+j*13)%2)continue
    const x=quad.x0+(i+RF()-.5)*8,z=quad.z0+(j+RF()-.5)*8,y=farAt(x,z),S0=quad.S[j*quad.w+i];if(S0<0||RF()>woodAt(x,z,y)*1.25)continue
    // (a section leaves the wood beside its neighbours to them, the end of a road has none)
    const d=stations[S0][2];if(d<d0-60&&d0>0||d>d1+60&&d1<LENGTH)continue
    const [slot,alt,bk]=kindAt(x,z,d),k=.72+.5*RF(),w=SIZE[slot][0]*k*(slot<3?.76:.95),h=SIZE[slot][1]*k
    // (a slope high over the road is seen along the road, from further off)
    const up=y-roadY[S0],air=airStep(D*about(),roadY[S0],y)
    await farTree(x,y-.05*h,z,slot,alt,bk,w,h,stations[S0],D<480?D<300&&up<45?0:min(2,air):up>(.05+.1*RF())*D?caps(x,z,air):10+min(3,air));farTrees++
  }
  // Further out one larger crown stands for two or three, from 4 to 6.4 km for
  // ten (lontano.js), in a third of the looks: the air takes most of the hue.
  {
    const cell=22,xs=stations.map(s=>s[0]),zs=stations.map(s=>s[1]),low=l=>l.reduce((a,b)=>min(a,b)),high=l=>l.reduce((a,b)=>max(a,b)),x0=low(xs)-6400,z0=low(zs)-6400
    for(let j=0;j<(high(zs)+6400-z0)/cell;j++)for(let i=0;i<(high(xs)+6400-x0)/cell;i++){
      const x=x0+(i+RF())*cell,z=z0+(j+RF())*cell,y=farAt(x,z);if(RF()>woodAt(x,z,y)*1.2)continue
      let bd=1e18,bs=0;for(let q=0;q<stations.length;q+=24){const e=(stations[q][0]-x)**2+(stations[q][1]-z)**2;if(e<bd){bd=e;bs=q}}
      if(bd<1230**2||bd>6400**2)continue
      const wide=bd>4000**2;if(wide&&(i&1||j&1||abs(farAt(x+90,z)-y)+abs(farAt(x,z+90)-y)<.1))continue // (level over 200 m: a lake)
      const d=stations[bs][2],[slot,alt,bk]=kindAt(x,z,d),k=.85+.4*RF(),w=SIZE[slot][0]*k*(wide?2.2:1.15),h=SIZE[slot][1]*k*(wide?1.35:1.06)
      await farTree(x,y-.06*h,z,slot,alt,bk.replace(/[rv]$/,''),w,h,stations[bs],caps(x,z,airStep(sqrt(bd)*about(),roadY[bs],y)));farTrees++
    }
  }
  let crestTrees=0
  if(crest){
    const a=attr(crest.attributes.site,4),kd=attr(crest.attributes.kind,crest.attributes.kind.itemSize),ks=crest.attributes.kind.itemSize,W=[.92,.92,.75,.52,.5]
    for(let i=0;i<a.length/4;i++){
      const x=a[i*4],y=a[i*4+1],z=a[i*4+2],h=a[i*4+3],slot=min(4,max(0,round(kd[i*ks]))),seed=kd[i*ks+1]??RF()
      let bd=1e18,bs=0;for(let q=0;q<stations.length;q+=24){const e=(stations[q][0]-x)**2+(stations[q][1]-z)**2;if(e<bd){bd=e;bs=q}}
      if(bd>6500**2||bd<1150**2)continue
      const q=palette[chunkOf(stations[bs][2])],list=q[slot<3?'hard':'soft'].filter(v=>v[0]===slot),[,alt,bk]=list.length?list[floor(fr(seed*3.7)*list.length)]:[slot,0,slot<3?'h50':'evergreen']
      await farTree(x,y-.06*h,z,slot,alt,bk,h*W[slot]*1.1,h*1.05,stations[bs],caps(x,z,airStep(sqrt(bd)*about(),roadY[bs],y)));crestTrees++
    }
  }
  const waterParts=[],farParts=[],waterLooks=new Set([waterKey]),wn=new Set(),once=n=>{n=U.ident(n);while(wn.has(n))n+='_b';wn.add(n);return n}
  const white=constMat('white_water',{color:[.78,.83,.85],roughness:.35,opacityValue:.8,note:'falling and broken water, standing still'})
  for(const s of water){
    const D=s.data,pts=P(D.P),nor=vertexNormals(pts,D.I)
    if(s.rock){waterLooks.add(groundKeys.cliff);waterParts.push(U.mesh2(once(s.name),{points:pts,normals:nor,stFV:boxST(pts,D.I,4),indices:D.I,kn:1e2,kp:1e3,sem:[['class','rock']],collision:true,material:`/Water/Looks/${U.ident(groundKeys.cliff)}`,data:{source:s.path}},2));continue}
    const key=s.white?white:waterKey;waterLooks.add(key)
    waterParts.push(U.mesh2(once(s.name),{points:pts,normals:nor,indices:D.I,kn:1e3,kp:1e3,doubleSided:s.white,sem:[['class','water']],material:`/Water/Looks/${U.ident(key)}`,data:{source:s.path}},2))
  }
  // birches and bushes over the ledges, their colours in a palette
  if(bushes.length){
    const tones=new Map(),all=bushes.map(({data:D})=>{const s=new Float32Array(D.P.length/3*2);for(let i=0;i<s.length/2;i++){const k=[0,1,2].map(j=>round(sqrt(D.tone[i*4+j]*1.1)*24)).join();let n=tones.get(k);if(n===undefined)tones.set(k,n=tones.size);s[i*2]=n}return s})
    const n=Math.ceil(sqrt(tones.size)),key=constMat('falls_bushes_'+real.id,{diffuse:await (async()=>{const f=`textures/route/${real.id}/cespugli.png`,[c,x]=canvas(n*4,n*4);for(const [k,i] of tones){x.fillStyle=`rgb(${k.split(',').map(v=>srgb8((v/24)**2)).join()})`;x.fillRect((i%n)*4,floor(i/n)*4,4,4)}await write('@root/'+f,await encode(c));return f})(),roughness:.85,sheen:.2,twoSided:true,translucency:.35,note:'young birches and blueberry over the ledges of a fall (src/cespugli.js)'})
    waterLooks.add(key)
    bushes.forEach((s,q)=>{const D=s.data,st=all[q];for(let i=0;i<st.length;i+=2){const k=st[i];st[i]=((k%n)+.5)/n;st[i+1]=1-(floor(k/n)+.5)/n}
      waterParts.push(U.mesh2(once(s.name),{points:P(D.P),normals:V(D.N),st,indices:D.I,kn:1e2,kp:1e3,doubleSided:true,sem:[['class','vegetation.low'],['species','shrub']],material:`/Water/Looks/${U.ident(key)}`,data:{source:s.path}},2))})
  }
  // docks with the boats at them, one material per colour
  for(const s of moored){
    const D=s.data,pts=P(D.P),sub=new Map()
    for(let t=0;t<D.I.length/3;t++){
      const v=D.I[t*3]*3,c=[0,1,2].map(j=>round(sqrt(D.tone[v+j])*24)),shine=D.look[v+1]
      const k=D.look[v]>.5?scanSet('old_planks_02',{key:'molo_assi',tile:2.4,tint:[1.25,1.15,1]}):constMat('barca_'+c.map(q=>q.toString(16).padStart(2,'0')).join('')+(shine>.6?'_smalto':''),{color:c.map(q=>(q/24)**2),roughness:shine>.6?.22:.7,note:'hull, canvas or post of a boat or dock (src/ormeggi.js)'})
      if(!sub.has(k)){sub.set(k,[]);waterLooks.add(k)}sub.get(k).push(t)
    }
    const order=[...sub.values()].flat(),I=new Uint32Array(order.length*3);order.forEach((t,i)=>{for(let j=0;j<3;j++)I[i*3+j]=D.I[t*3+j]})
    let o=0
    waterParts.push(U.mesh2(once(s.name),{points:pts,normals:V(D.N),stFV:boxST(pts,I,2.4),indices:I,kn:1e2,kp:1e3,doubleSided:true,sem:[['class','object'],['object_type',s.kind]],collision:true,data:{source:s.path},
      subsets:[...sub].map(([k,l])=>{const r={name:k,faces:l.map((_,j)=>o+j),material:'/Water/Looks/'+U.ident(k)};o+=l.length;return r})},2))
  }
  // ---- the wooded hills: a tile of crowns seen from above, 120 m wide
  const farLooks=new Set()
  // (h: the step of the haze; 20 more where the road looks toward the sun, 10 more
  // where no cards stand on the land any more and it carries all the light of the wood)
  const farLook=async(what,h)=>{
    const key=`lontano_${what}_${h}_${real.id}`;if(farLooks.has(key))return key
    farLooks.add(key)
    // the shade the trees of a wood throw on each other, then the air
    const side=floor(h/10),veil=c=>inAir(c.map(v=>v*(side===1?.2:.25)),h%10,side)
    if(!/^bosco/.test(what))return constMat(key,{color:inAir({acqua:[.035,.05,.06],roccia:[.21,.205,.195],prati:[.19,.165,.075]}[what],h%10,side),roughness:.95,sheen:0,note:'far land in one colour, haze of the distance mixed in'})
    const share=+what.slice(5)/3,f=`textures/route/${real.id}/${what}_${h}.jpg`
    const n=512,[c,x]=canvas(n,n),d=x.createImageData(n,n),o=d.data,r=rng(613),N=15,cell=[],stand=Array.from({length:25},()=>[r(),r(),r()])
    for(let i=0;i<N*N;i++){
      // trees of a kind stand together, in patches some 25 m wide: seen from
      // afar single crowns melt into one tone, patches do not
      const [p,q,k]=stand[floor((i%N)/3)+5*floor(floor(i/N)/3)]
      const soft=r()<clamp(share*.92+.03+(p-.5)*3*share*(1-share)),b=clamp(.55*r()+.6*k-.1),hue=clamp(.2+.62*(.45*r()+.55*q)**1.15)
      const l=leafHue(hue)
      cell.push([.2+.6*r(),.2+.6*r(),soft?.42+.2*r():.62+.3*r(),soft?[.034+.014*b,.05+.02*b,.026+.01*b]:b<.1?[.13,.11,.095]:[l[0]*(.72+.4*b),l[1]*(.55+.3*b),l[2]*(.5+.3*b)]])
    }
    for(let y=0;y<n;y++)for(let i=0;i<n;i++){
      const u=i/n*N,v=y/n*N,a=floor(u),b=floor(v);let best=9,col=null
      for(let q=-1;q<=1;q++)for(let p=-1;p<=1;p++){const g=cell[((b+q+N)%N)*N+(a+p+N)%N],e=hypot(a+p+g[0]-u,b+q+g[1]-v)/g[2];if(e<best){best=e;col=g[3]}}
      const k=best<1?1.15-.75*best*best:.32,w=veil(best<1?col.map(q=>q*k):[.036,.027,.015]),z=(y*n+i)*4;for(let j=0;j<3;j++)o[z+j]=srgb8(w[j]);o[z+3]=255
    }
    x.putImageData(d,0,0);await write('@root/'+f,await encode(c,'image/jpeg',.88))
    return constMat(key,{diffuse:f,roughness:.95,sheen:0,tile:120,note:'canopy of the far hills from above, one share of conifers, haze of the distance mixed in'})
  }
  // Beyond 1.5 km from this stretch four cells of the 20 m ground become one.
  // Where the two sizes meet, the middle of each long edge is drawn onto it,
  // so that no crack opens.
  const thin=D=>{
    let w=1;while(w<D.P.length/3&&D.P[w*3+2]===D.P[2])w++
    const h=D.P.length/3/w,wide=new Map(),I=[]
    const block=(i,j)=>{
      const k=j*w+i;let v=wide.get(k)
      if(v==null){
        v=0
        if(i+2<w&&j+2<h){const c=(k+w+1)*3,x=D.P[c],z=D.P[c+2];let e=1e18;for(let q=0;q<stations.length;q+=30)e=min(e,(stations[q][0]-x)**2+(stations[q][1]-z)**2);v=e>1500**2?1:0}
        wide.set(k,v)
        if(v){const y=(a,b,m)=>{D.P[m*3+1]=(D.P[a*3+1]+D.P[b*3+1])/2};y(k,k+2,k+1);y(k,k+2*w,k+w);y(k+2,k+2*w+2,k+w+2);y(k+2*w,k+2*w+2,k+2*w+1);return 2}
      }
      return v
    }
    for(let t=0;t<D.I.length;t+=3){
      const a=min(D.I[t],D.I[t+1],D.I[t+2]),i=a%w,j=floor(a/w),i0=i&~1,j0=j&~1,v=block(i0,j0),k=j0*w+i0
      if(!v)I.push(D.I[t],D.I[t+1],D.I[t+2])
      else if(v===2)I.push(k,k+2*w,k+2,k+2,k+2*w,k+2*w+2)
    }
    D.I=Uint32Array.from(I)
  }
  // What covers a mountain beyond the survey (monti.js, farGround): hardwoods
  // low down, spruce and fir with the height, bare rock on summits and slides,
  // a few fields in the valleys.
  const wave=(x,z)=>{const i=floor(x),j=floor(z),a=sstep(0,1,x-i),b=sstep(0,1,z-j),q=(m,n)=>fr(sin(m*127.1+n*311.7)*43758.5);return (q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b}
  const peak=(x,y,z,up)=>{
    const E=y+(real.datum??0),n=wave(x/900,z/900),m=wave(x/2300+7,z/2300)
    if(E>1365+130*(n-.5)||E>850&&up<.8)return 'roccia'
    if(E<640&&up>.985&&m>.62)return 'prati'
    return 'bosco'+round(3*sstep(.3,.62,.32+.75*(n-.5)+.5*sstep(560,980,E)))
  }
  for(const s of far){
    const D=s.data
    if(!D.I.length)continue
    // the vertex shader lowers this ground under the loaded chunks, which end
    // 202 m from the road and dip below it from 150 m on: drop what they cover
    if(D.survey){const keep=[],on=v=>D.survey[v]>d0-40&&D.survey[v]<d1+40&&(!D.via||abs(D.via[v*3])<150);for(let t=0;t<D.I.length;t+=3)if(!(on(D.I[t])&&on(D.I[t+1])&&on(D.I[t+2])))keep.push(D.I[t],D.I[t+1],D.I[t+2]);if(!keep.length)continue;D.I=Uint32Array.from(keep)}
    if(/20 m/.test(s.name))thin(D)
    const pts=P(D.P),nor=vertexNormals(pts,D.I),sub=new Map()
    for(let t=0;t<D.I.length;t+=3){
      let x=0,z=0;for(let j=0;j<3;j++){x+=D.P[D.I[t+j]*3]/3;z+=D.P[D.I[t+j]*3+2]/3}
      let dist=1e18,by=0;for(let q=0;q<stations.length;q+=60){const e=(stations[q][0]-x)**2+(stations[q][1]-z)**2;if(e<dist){dist=e;by=q}}
      dist=sqrt(dist);const c=landCover(x,z),cls=c&15,h=(dist>6400?10:glow(x,z)>.42?20:0)+airStep(dist*1.1,roadY[by],(D.P[D.I[t]*3+1]+D.P[D.I[t+1]*3+1]+D.P[D.I[t+2]*3+1])/3)
      const mean=j=>D.via?(D.via[D.I[t]*3+j]+D.via[D.I[t+1]*3+j]+D.via[D.I[t+2]*3+j])/3:0
      const what=s.peaks?peak(x,(D.P[D.I[t]*3+1]+D.P[D.I[t+1]*3+1]+D.P[D.I[t+2]*3+1])/3,z,abs(nor[D.I[t]*3+2])):cls===4||mean(1)>.5?'acqua':cls===3||cls===7?'roccia':cls===1||cls===2||cls===6||mean(2)>.5?'prati':'bosco'+min(3,max(0,round(max(0,conifer(x,z))*3.4+(fr(sin(x*.7+z*1.3)*43.7)-.5)*.7)))
      const k=await farLook(what,h);if(!sub.has(k))sub.set(k,[]);sub.get(k).push(t/3)
    }
    const list=[...sub.values()].flat(),m=pick(pts,D.I,list,[[nor,3]]);let o=0
    const st=new Float32Array(m.points.length/3*2);for(let i=0;i<st.length/2;i++){st[i*2]=m.points[i*3]/120;st[i*2+1]=m.points[i*3+1]/120}
    farParts.push(U.mesh2(once(s.name),{points:m.points,normals:m.extra[0],st,indices:m.indices,kp:10,kn:1e2,kt:1e3,sem:[['class','terrain']],...(s.peaks?{}:{collision:true,physMaterial:'/Far/Physics/Terrain'}),data:{source:s.path},
      subsets:[...sub].map(([k,fl])=>{const r={name:k,faces:fl.map((_,j)=>o+j),material:'/Far/Looks/'+U.ident(k)};o+=fl.length;return r})},2))
  }
  await write('far.usda',U.header({defaultPrim:'Far',doc:`${title}: distant terrain (USGS 3DEP skyline rings) under a canopy tile chosen by land cover and share of conifers, and the forest on it as crossed cards. The haze of the distance is mixed into the tiles.`})+
    U.arc('Xform','Far',{kind:'component',body:farParts.join('')+`    def Xform "Forest"\n    {\n${instances(woods,2,'./library.usda')}    }\n`+U.scope('Looks',lookPrims(farLooks,2,'../../materials/scans.usda'),1)+
      `    def Scope "Physics"\n    {\n${physPrims(['Terrain'],2)}    }\n`},0))
  await write('water.usda',U.header({defaultPrim:'Water',doc:`${title}: lakes, streams and falls (OSM + 3DEP), static surfaces`})+
    U.arc('Xform','Water',{kind:'component',body:waterParts.join('')+U.scope('Looks',lookPrims(waterLooks,2,'../../materials/scans.usda'),1)},0))
  await write('library.usda',U.header({defaultPrim:'Library',doc:`${title}: instanced prototypes (trees with lod variants, scanned rocks and plants, far tree cards, grass tufts). Referenced as instanceable prims by the PointInstancers of the chunks and of far.usda.`})+
    `def Scope "Library"\n{\n${libPrims.join('')}}\n`)
  // ---- lamps: sphere lights, switched by the variants of the stage
  const lit=lamps.filter(l=>near3k(l.x,l.z))
  await write('lights.usda',U.header({defaultPrim:'StreetLights',doc:`${title}: street lamps, porch lamps, lit windows and shop fronts (src/lumi.js) as sphere lights. The stage shows them at sunset and in rain and hides them by day.`})+
    U.arc('Xform','StreetLights',{kind:'component',data:{lamps:lit.length},body:lit.map((l,i)=>{const p=toStage(l.x+l.dx*.25,l.y,l.z+l.dz*.25),r=max(.06,l.size)
      return `    def SphereLight "${U.ident(l.kind+'_'+i)}"\n    {\n        color3f inputs:color = (${[l.r,l.g,l.b].map(v=>+v.toFixed(3)).join(', ')})\n        float inputs:intensity = ${round(260*l.power/(r*r))}\n        float inputs:radius = ${+r.toFixed(3)}\n        double3 xformOp:translate = (${p.map(v=>+v.toFixed(3)).join(', ')})\n        uniform token[] xformOpOrder = ["xformOp:translate"]\n    }\n`}).join('')},0))
  log(`    ${farTrees} far trees, ${crestTrees} on the crests, ${water.length} water meshes, ${lit.length} lamps, ${cars.length} parked cars, ${wires.length} wires`)

  // ----------------------------------------------------- road network + frames
  log('  road network')
  const frames=[],centre=[],laneCurves={LeftEdge:lat(-3.937),LeftLaneCentre:lat(-2.03),CentreLine:0,RightLaneCentre:lat(2.03),RightEdge:lat(3.937),LeftPavementEdge:-PAVE,RightPavementEdge:PAVE}
  const curvePts=Object.fromEntries(Object.keys(laneCurves).map(k=>[k,[]]))
  const fw=[],lf=[],upv=[],dd=[],kk=[],gr=[],bk=[],fp=[]
  for(let d=d0;d<=d1+1e-6;d+=1){
    const p=roadPoint(d),a=roadPoint(d+.5),b=roadPoint(d-.5),f=toStage(a.x,a.y,a.z).map((v,i)=>v-toStage(b.x,b.y,b.z)[i])
    const fl=hypot(...f);f.forEach((v,i)=>f[i]=v/fl)
    const rr=roadPoint(d,1),r0=toStage(p.x,p.y,p.z),rv=toStage(rr.x,rr.y,rr.z).map((v,i)=>v-r0[i])
    const left=[-rv[0],-rv[1],-rv[2]],up=[f[1]*left[2]-f[2]*left[1],f[2]*left[0]-f[0]*left[2],f[0]*left[1]-f[1]*left[0]],ul=hypot(...up)
    const [E,N]=utm(p.x,p.z),ll=utmToLatLon(E,N)
    const hd=(atan2(f[0],f[1])*deg+360)%360
    frames.push({d:+d.toFixed(1),p:r0.map(v=>+v.toFixed(3)),lat:+ll.lat.toFixed(8),lon:+ll.lon.toFixed(8),h:+(p.y+real.datum).toFixed(3),
      headingGridDeg:+hd.toFixed(3),headingTrueDeg:+((hd+ll.convergence+360)%360).toFixed(3),forward:f.map(v=>+v.toFixed(5)),left:left.map(v=>+v.toFixed(5)),up:up.map(v=>+(v/ul).toFixed(5)),
      curvature:+curve(d).toFixed(6),grade:+grade(d).toFixed(5),bank:+bank(d).toFixed(5)})
    if(round(d)%2===0||d===d1){
      for(const [k,l] of Object.entries(laneCurves)){roadPoint(d,l,.01,T3);curvePts[k].push(...toStage(T3.x,T3.y,T3.z))}
      fp.push(...r0);fw.push(...f);lf.push(...left);upv.push(...up.map(v=>v/ul));dd.push(d);kk.push(curve(d));gr.push(grade(d));bk.push(bank(d))
    }
  }
  const curves=Object.entries(curvePts).map(([k,pts])=>U.arc('BasisCurves',k,{data:{lateralOffsetMetres:laneCurves[k],role:/Centre$/.test(k)?'lane centreline':/Edge$/.test(k)?'lane boundary':'reference line'},
    body:`        uniform token type = "linear"\n        int[] curveVertexCounts = [${pts.length/3}]\n        point3f[] points = ${U.arr(pts,3)}\n        float[] widths = [0.15] (\n            interpolation = "constant"\n        )\n        color3f[] primvars:displayColor = [${k==='CentreLine'?'(1, 0.75, 0.1)':/Lane/.test(k)?'(0.2, 0.8, 1)':'(1, 1, 1)'}]\n        uniform token purpose = "guide"\n`},1)).join('')
  const pv=(n,type,a,k)=>`        ${type}[] primvars:${n} = ${k===1?'['+a.map(v=>+v.toFixed(6)).join(', ')+']':U.arr(a,k)} (\n            interpolation = "vertex"\n        )\n`
  const framesPrim=U.arc('Points','Frames',{data:{spacingMetres:2,note:'per-2 m road frames (frames.json has every metre with lat/lon): forward, left, up unit vectors; d (m), curvature (1/m), grade, bank (rad)'},
    body:`        point3f[] points = ${U.arr(fp,3)}\n        float[] widths = [0.3] (\n            interpolation = "constant"\n        )\n`+pv('forward','vector3f',fw,3)+pv('left','vector3f',lf,3)+pv('up','vector3f',upv,3)+pv('d','float',dd,1)+pv('curvature','float',kk,1)+pv('grade','float',gr,1)+pv('bank','float',bk,1)+`        uniform token purpose = "guide"\n`},1)
  await write('road.usda',U.header({defaultPrim:'RoadNetwork',doc:`${title}: road centreline, lane centrelines and boundaries (BasisCurves) and per-2 m road frames (Points with primvars), for driving stacks. Lanes: two, ${lat(3.822).toFixed(2)} m wide, double yellow centre line; offsets in customData.`})+
    U.arc('Xform','RoadNetwork',{kind:'component',data:{lanes:2,laneWidthMetres:lat(3.82),pavementHalfWidth:PAVE,drivingSide:'right'},body:curves+framesPrim},0))
  await write('frames.json',JSON.stringify({route:real.id,spacing:1,georef,note:'p in stage metres (X east, Y north, Z up from the origin); h = elevation NAVD88 m; heading clockwise from north',frames}))

  // ----------------------------------------------------- materials registry
  // Weather overrides for /World/Looks/<key> (picked up through the
  // material prims' inherits). Rain: wet darkening and smoother surfaces;
  // snow: ground and road scans swap to snow, leaves mostly drop.
  const wetOver=(key,sp,w)=>{
    const id=U.ident(key),t=sp.tint??[1,1,1]
    const lines=[],omni=[]
    if(w==='rain'){
      // ground, stone, wood and roofs drink the water; paint and leaves hardly darken
      const k=/^(casa_(p|vernice|ferro|win|door|let|foglie)|foglie|chiome|grass|stalks|signs|guardrail)/.test(key)?.86:.62,wet=t.map(v=>+(v*k).toFixed(4)).join(', ')
      if(sp.diffuse){lines.push(`over "Albedo" { float4 inputs:scale = (${wet}, 1) }`);omni.push(`color3f inputs:diffuse_tint = (${wet})`)}
      if(sp.orm){lines.push(`over "ORM" { float4 inputs:scale = (1, 0.4, 1, 1) }`);omni.push('float inputs:reflection_roughness_texture_influence = 0.45','float inputs:reflection_roughness_constant = 0.08')}
      else if(sp.rough)lines.push(`over "Rough" { float4 inputs:scale = (0.4, 1, 1, 1) }`)
      else if(sp.roughness!=null)lines.push(`over "Preview" { float inputs:roughness = ${+(sp.roughness*.45).toFixed(3)} }`)
    }else if(w==='snow'){
      const ground=/^(forest|leaves|leaf_|leafy|winter|dry_|ground_|grass_blades|stalks|snow|gravel|rocky|tarred|cast_)/.test(key)||/^casa_(lot_|[rsp][567]_|opaco)/.test(key)||key===scanShoulder
      const road=roadKeys.has(key)
      if(ground||road){const s=road?snowName:'snow_floor';lines.push(`over "Albedo" { asset inputs:file = @../textures/scan/${s}/diff.jpg@ }`,...(sp.normal?[`over "Normal" { asset inputs:file = @../textures/scan/${s}/nor.jpg@ }`]:[]));if(sp.orm)lines.push(`over "ORM" { asset inputs:file = @../textures/scan/${s}/arm.jpg@ }`)
        omni.push(`asset inputs:diffuse_texture = @../textures/scan/${s}/diff.jpg@`,`asset inputs:normalmap_texture = @../textures/scan/${s}/nor.jpg@`)}
      else if(/^lontano_bosco/.test(key)){lines.push('over "Albedo" { float4 inputs:scale = (0.42, 0.44, 0.48, 1); float4 inputs:bias = (0.27, 0.28, 0.3, 0) }');omni.push('float inputs:albedo_desaturation = 0.7','float inputs:albedo_add = 0.22')}
      else if(/^(foglie|chiome)_h/.test(key)){lines.push('over "Preview" { float inputs:opacityThreshold = 0.97 }');omni.push('float inputs:opacity_threshold = 0.97')}
      else if(sp.diffuse&&/^(rock_|bark_|model_|flora_|plant)/.test(key)){lines.push(`over "Albedo" { float4 inputs:scale = (${t.map(v=>+(v*.8+.25).toFixed(4)).join(', ')}, 1) }`)}
    }
    if(!lines.length&&!omni.length)return ''
    // one statement a line: the text format asks for a separator after each
    const open=l=>{const q=l.match(/^(over "\w+") \{ (.*) \}$/);return q?[q[1],'{',...q[2].split('; ').map(v=>'    '+v),'}']:[l]}
    return `                over "${id}"\n                {\n${lines.flatMap(open).map(l=>'                    '+l+'\n').join('')}${omni.length?`                    over "OmniPBR"\n                    {\n${omni.map(l=>'                        '+l+'\n').join('')}                    }\n`:''}                }\n`
  }
  // The stage-level overs must reach the library's own paths relative to the
  // stage: texture paths in those overs are anchored to the stage layer
  // (export/real/<id>/), hence ../../textures. Rewrite.
  const fixStagePaths=s=>s.replace(/@\.\.\/textures\//g,'@../../textures/')

  // ----------------------------------------------------- stage
  log('  stage')
  const sky0=skies[0]
  const sunOps=L=>{const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...L.sun)),e=new T.Euler().setFromQuaternion(q,'ZYX');return [e.x,e.y,e.z].map(v=>(v*deg).toFixed(3)).join(', ')}
  // What a variant changes must not also be written on the prim itself: a
  // direct opinion is stronger than a variant's (LIVERPS), and the weather
  // would never arrive. Lights and friction live in the variants alone.
  const lampsOver=v=>`                    over "Street"\n                    {\n                        token visibility = "${v}"\n                    }\n`
  const lightOver=(L,name)=>`                over "Lights"\n                {\n                    over "Sun"\n                    {\n                        float3 xformOp:rotateXYZ = (${sunOps(L)})\n                        color3f inputs:color = (${L.colour.join(', ')})\n                        float inputs:intensity = ${L.intensity}\n                    }\n                    over "Sky"\n                    {\n                        asset inputs:texture:file = @./${L.dome}@\n                        float inputs:intensity = ${L.sky}\n                    }\n${lampsOver(name==='sunset'?'inherited':'invisible')}                }\n`
  const physOver=w=>Object.entries(PHYS).map(([k,v])=>`                    over "${k}"\n                    {\n                        float physics:staticFriction = ${v[w][0]}\n                        float physics:dynamicFriction = ${v[w][1]}\n                        float physics:restitution = ${v[w][2]}\n                    }\n`).join('')
  const weatherVariant=w=>{
    let s=`            "${w}" {\n                over "Physics"\n                {\n${physOver(w)}                }\n`
    const looks=[...materials].map(([k,sp])=>wetOver(k,sp,w)).join('')
    if(looks)s+=`                over "Looks"\n                {\n${fixStagePaths(looks)}                }\n`
    if(w!=='fall_dry')s+=`                over "Lights"\n                {\n                    over "Sun"\n                    {\n                        float inputs:intensity = ${LIGHT[w].sun}\n                    }\n                    over "Sky"\n                    {\n                        asset inputs:texture:file = @./textures/sky_${w==='rain'?'rain':'snow'}.hdr@\n                        float inputs:intensity = ${LIGHT[w].sky}\n                    }\n${lampsOver(w==='rain'?'inherited':'invisible')}                }\n`
    return s+`            }\n`
  }
  const header=U.header({defaultPrim:'World',doc:`${title} (OpenStreetMap ODbL + USGS 3DEP), exported from EMPIRE AUTUMN (MIT). ${d0}-${d1} m along the route. Variants on /World: weather (fall_dry, rain, snow) and sky (${skies.join(', ')}).`,
    extra:`\n    customLayerData = {\n        dictionary georef = {\n${Object.entries(georef).filter(([,v])=>typeof v!=='object'||Array.isArray(v)).map(([k,v])=>{
      if(Array.isArray(v))return `            ${v.length===3?'double3':'double2'} ${k} = (${v.join(', ')})`
      return typeof v==='number'?`            double ${k} = ${v}`:`            string ${k} = "${String(v).replace(/"/g,"'")}"`}).join('\n')}\n        }\n        string route = "${real.id}"\n        string title = "${title.replace(/"/g,"'")}"\n        double2 range = (${d0}, ${d1})\n    }`})
  const chunkPrims=chunkFiles.map(c=>U.arc('Xform','C_'+tag(c.k),{payload:`@./${c.file}@`,data:{rangeStart:c.a,rangeEnd:c.b}},2)).join('')
  const stage=header+`def Xform "World" (
    kind = "assembly"
    variants = {
        string sky = "${sky0}"
        string weather = "${season}"
    }
    prepend variantSets = ["weather", "sky"]
)
{
    def Scope "Looks"
    {
    }
    def Scope "Physics"
    {
${Object.keys(PHYS).map(k=>`        def Material "${k}" (\n            prepend apiSchemas = ["PhysicsMaterialAPI"]\n        )\n        {\n        }\n`).join('')}    }
    def Scope "Chunks"
    {
${chunkPrims}    }
${U.arc('Xform','Far',{payload:'@./far.usda@'},1)}${U.arc('Xform','Water',{reference:'@./water.usda@'},1)}${U.arc('Xform','RoadNetwork',{reference:'@./road.usda@'},1)}    def Scope "Lights"
    {
        def DistantLight "Sun" (
            prepend apiSchemas = ["ShadowAPI"]
        )
        {
            float inputs:angle = 0.53
            uniform token[] xformOpOrder = ["xformOp:rotateXYZ"]
        }
        def DomeLight "Sky" (
            prepend apiSchemas = [${U.semSchemas([['class','sky']]).join(', ')}]
        )
        {
${U.semAttrs([['class','sky']],3)}            token inputs:texture:format = "latlong"
            uniform token poleAxis = "Z"
        }
${U.arc('Xform','Street',{reference:'@./lights.usda@'},2)}    }
    def PhysicsScene "PhysicsScene"
    {
        vector3f physics:gravityDirection = (0, 0, -1)
        float physics:gravityMagnitude = 9.81
    }
    variantSet "weather" = {
${SEASONS.map(weatherVariant).join('')}    }
    variantSet "sky" = {
${skies.map(s=>`            "${s}" {\n${lightOver(lighting[s],s)}            }\n`).join('')}    }
}
`
  await write(`route_${slug}.usda`,stage)
  for(const w of SEASONS)if(w!==season)await write(`route_${slug}_${w}.usda`,U.header({defaultPrim:'World',doc:`${title}, ${w}: the main stage with the weather variant set`,extra:`\n    subLayers = [\n        @./route_${slug}.usda@\n    ]`})+
    `over "World" (\n    variants = {\n        string weather = "${w}"\n    }\n)\n{\n}\n`)

  // ----------------------------------------------------- route.json
  const route={route:real.id,title,units:'metres',upAxis:'Z',georef,range:[d0,d1],chunkMetres:K,season,skies,lighting,date,
    lanes:{count:2,widthMetres:lat(3.82),centreLineOffsets:[lat(-.115),lat(.115)],edgeLineOffsets:[lat(-3.937),lat(3.937)],crosswalks:walks.filter(d=>d>=d0&&d<=d1).sort((a,b)=>a-b),pavementHalfWidth:PAVE,drivingSide:'right'},
    sprints:(real.sprints??sprints).filter(s=>s.finish>d0&&s.start<d1).map(s=>({name:s.name,start:s.start,finish:s.finish,par:s.par,startPoint:toStage(...roadPoint(s.start).toArray()).map(v=>+v.toFixed(3))})),
    scenic:(real.scenic??[]).filter(s=>s.finish>d0&&s.start<d1).map(s=>({name:s.name,start:s.start,finish:s.finish})),
    sections:sections.map(s=>({name:s.name,label:s.label,start:s.start})),bridges:bridges.filter(([a,b])=>b>d0&&a<d1),towns:towns.filter(([a,b])=>b>d0&&a<d1),
    signs:signSites.map(s=>({d:s.d,side:s.side>0?'right':'left',type:s.boards[0]?.kind,mutcd:MUTCD[s.boards[0]?.kind],text:s.boards.map(b=>signFaces[b.cell]?.label).filter(Boolean).join(' | '),p:toStage(s.p.x,s.p.y,s.p.z).map(v=>+v.toFixed(3))})),
    counts:{chunks:chunkFiles.length,triangles:totTris,instances:totInst,farTrees,crestTrees,perSpecies:counts,understory:underCount,works:built2,wires:wires.length,lamps:lit.length,parkedCars:cars.length,
      prototypes:protoTris.size,prototypeTriangles:Object.fromEntries(protoTris),materials:materials.size,rockLods:Object.fromEntries(rockPairs)},
    parked:{kinds:[...carKinds],cars},
    // every object family of the running scene and what became of it
    coverage:(()=>{const by=h=>[...cover].filter(([,v])=>h(v)),done=/^exported/;return {
      notExported:by(v=>v==='not exported').map(([k])=>k),
      leftOutOnPurpose:Object.fromEntries(by(v=>v!=='not exported'&&!done.test(v))),
      exported:Object.fromEntries(by(v=>done.test(v)))}})(),
    extent:(()=>{let e=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let d=d0;d<=d1;d+=10){const p=toStage(...roadPoint(d).toArray());for(let j=0;j<3;j++){e[j]=min(e[j],p[j]);e[j+3]=max(e[j+3],p[j])}}return e.map(v=>+v.toFixed(2))})(),
    seconds:+((performance.now()-t0)/1000).toFixed(1)}
  await write('route.json',JSON.stringify(route,null,1))
  return {route,materials:Object.fromEntries(materials),copies:Object.fromEntries(copies),files,origin:O,gameSun:lighting[sky0]?.gameSun}
}

// In-game reference frame for the side-by-side check: chase camera at d,
// pose returned in stage coordinates (Z-up, the export's origin and rot).
export async function referenceViewReal(app,{d,style='afternoon',origin}){
  const g=app.game
  g.rig.weather=3
  for(let i=0;i<30;i++){window.show(d,style,0,null,1.38);await sleep(100)}
  const cam=g.camera;cam.updateMatrixWorld()
  const F=U.frame(real.rot,origin),Mw=new T.Matrix4().fromArray(F.matrix)
  const W=new T.Matrix4().multiplyMatrices(Mw,cam.matrixWorld)
  const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();W.decompose(p,q,s)
  return {position:p.toArray(),quaternion:q.toArray(),fov:cam.fov,aspect:cam.aspect}
}
