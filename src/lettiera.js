// Lettiera • the forest floor within a few metres of the camera: curled
// fallen leaves, twigs and fallen branches, mossy logs with bracket fungi,
// and old stumps over their exposed roots. Nothing is surveyed on the CPU.
// Every kind owns a fixed set of slots on a world-space torus around the
// eye; a slot shows the copy nearest the camera, so a leaf never moves while
// the car drives over it. The vertex shader rests each piece on the same
// relief field the bank shading reads (soil.js), tests its footprint against
// pavement, boulders and trunks, and folds it to a point when it does not
// fit. Main view only: never drawn in the shadow, mirror or probe passes.
import * as T from 'three'
import {common} from './light.js'
import {soilGLSL} from './soil-view.js'
import {scanModel} from './scan.js'
import {scanFlora,mown} from './flora.js'
import {altiGLSL} from './terreno.js'
import {cluster} from './masso.js'
import {real} from './route.js'
import {lite,lavish} from './leggero.js'

const TAU=Math.PI*2
function rand(seed){
  return ()=>{
    seed=seed+0x6d2b79f5|0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
export function slots(geo,count,seed){
  const r=rand(seed),a=new Float32Array(count*4),b=new Float32Array(count*4)
  for(let i=0;i<count*4;i++){a[i]=r();b[i]=r()}
  const g=new T.InstancedBufferGeometry().copy(geo)
  g.instanceCount=count
  g.setAttribute('seed',new T.InstancedBufferAttribute(a,4))
  g.setAttribute('shape',new T.InstancedBufferAttribute(b,4))
  g.boundingSphere=new T.Sphere(new T.Vector3(),1e9)
  return g
}
// How many of its pieces a carpet may show is the preset's budget (tappeto.js writes it into userData.quota). It used to cut the number drawn itself, after the
// choice below had been made: logs in sight went missing until the next choice, once a second. A strong Mac has room for all logs, stumps and twigs, now that only
// those in sight are sent; a small machine for twice as many loose leaves as when it sent them all.
const quota=(m,much)=>{const q=m.userData.quota??1;return much&&lavish?1:lite&&!lavish?Math.min(1,much?Math.max(.4,q):2.2*q):q}
// Each of these carpets is a square laid round the eye again and again (nearest), and most of it lies behind the eye, beside the picture or beyond its reach:
// the vertex program threw those pieces out one by one, half a million triangles of them in every picture. So the pieces are sorted by the 64 fields of the
// square, and only fields in sight go to the card (graphics). reach: how far they are drawn, r: how far a piece sticks out of its field (metres).
const FIELDS=8
function vicini(mesh,tile,reach,r){
  let geo=null,A,B,S,H,first,share=1,seen=NaN,other=NaN
  const size=tile/FIELDS,rad=size*.7072+r+.3,on=new Uint8Array(FIELDS*FIELDS)
  const sorted=(g,a,b)=>{
    const n=Math.round(a.length/4*share),at=i=>Math.min(FIELDS-1,Math.floor(a[i*4+1]*FIELDS))*FIELDS+Math.min(FIELDS-1,Math.floor(a[i*4]*FIELDS))
    const row=Array.from({length:n},(_,i)=>i).sort((i,j)=>at(i)-at(j)||i-j);S=new Float32Array(n*4);H=new Float32Array(n*4);first=new Uint32Array(FIELDS*FIELDS+1)
    row.forEach((i,k)=>{for(let c=0;c<4;c++){S[k*4+c]=a[i*4+c];H[k*4+c]=b[i*4+c]}first[at(i)+1]++})
    for(let k=0;k<FIELDS*FIELDS;k++)first[k+1]+=first[k]
    for(const k of ['seed','shape'])g.attributes[k].setUsage(T.DynamicDrawUsage)
  }
  return (cam,gone)=>{
    if(!mesh.layers.mask)return // (others stand for it, tappeto.js)
    const q=quota(mesh)
    if(mesh.geometry!==geo){geo=mesh.geometry;A=geo.attributes.seed.array.slice();B=geo.attributes.shape.array.slice();share=-1}
    if(share!==q){share=q;sorted(geo,A,B);seen=NaN}
    const e=cam.matrixWorld.elements,l=Math.hypot(e[8],e[10])||1,fx=-e[8]/l,fz=-e[10]/l,steep=Math.abs(e[9])>.6
    const half=Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect/Math.max(.35,Math.sqrt(1-e[9]*e[9])))+.05,c=Math.cos(half),s=Math.sin(half)
    const sight=(x,z)=>{const d=x*fx+z*fz;return x*x+z*z<(reach+rad)**2&&(steep||d>-rad&&Math.abs(x*fz-z*fx)*c-d*s<rad)}
    const wrap=(q,o)=>{const d=(q+.5)*size-o;return d-tile*Math.round(d/tile)},over=v=>Math.abs(v)+size*.5+.3>tile/2?v-tile*Math.sign(v):0
    let lo=0,hi=0
    if(!gone)for(let k=0;k<on.length;k++){
      // (a field on the seam of the square has pieces on both sides of the eye)
      const x=wrap(k%FIELDS,e[12]),z=wrap(k/FIELDS|0,e[14]),x2=over(x),z2=over(z)
      if(on[k]=sight(x,z)||x2&&sight(x2,z)||z2&&(sight(x,z2)||x2&&sight(x2,z2))?1:0)k<32?lo+=2**k:hi+=2**(k-32)
    }
    if(lo===seen&&hi===other)return
    seen=lo;other=hi;let n=0
    const a=geo.attributes.seed,b=geo.attributes.shape
    if(!gone)for(let k=0;k<on.length;k++)if(on[k]){const i=first[k]*4,j=first[k+1]*4;a.array.set(S.subarray(i,j),n);b.array.set(H.subarray(i,j),n);n+=j-i}
    geo.instanceCount=n/4
    if(n)for(const q of [a,b]){q.clearUpdateRanges();q.addUpdateRange(0,n);q.needsUpdate=true}
  }
}
// Large pieces, or few of them (logs, stumps, twigs, moss, fallen branches), are chosen one by one, by the same tests as in the vertex program: near enough, and in
// sight. The choice holds until the eye has gone a step or turned a little, so much is added at the edges. mesh.userData.oltre: a mesh with a coarser form of
// them, which takes over beyond userData.presso metres.
const PASSO=.7,GIRO=.02
export function sparsi(mesh,tile,reach,r,much=false){
  let geo=null,had=null,S,H,share=0,X=1e9,Z=0,FX=0,FZ=0,C=0
  const w=mesh.userData,put=(g,n)=>{g.instanceCount=n;if(n)for(const k of ['seed','shape']){const q=g.attributes[k];q.clearUpdateRanges();q.addUpdateRange(0,4*n);q.needsUpdate=true}}
  w.quota??=1
  return cam=>{
    const g=mesh.geometry,q=quota(mesh,much),e=cam.matrixWorld.elements,l=Math.hypot(e[8],e[10])||1,fx=-e[8]/l,fz=-e[10]/l,steep=Math.abs(e[9])>.6
    const half=Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect/Math.max(.35,Math.sqrt(1-e[9]*e[9])))+.05,c=steep?2:Math.cos(half),s=Math.sin(half)
    if(g!==geo){geo=g;S=g.attributes.seed.array.slice();H=g.attributes.shape.array.slice();X=1e9;for(const k of ['seed','shape'])g.attributes[k].setUsage(T.DynamicDrawUsage)}
    if(had!==w.oltre){had=w.oltre;X=1e9;if(had)for(const k of ['seed','shape'])had.geometry.attributes[k].setUsage(T.DynamicDrawUsage)}
    if(!mesh.layers.mask||share===q&&Math.abs(e[12]-X)<PASSO&&Math.abs(e[14]-Z)<PASSO&&fx*FX+fz*FZ>1-GIRO*GIRO/2&&Math.abs(c-C)<.01)return
    share=q;X=e[12];Z=e[14];FX=fx;FZ=fz;C=c
    const R=(reach+1.5*PASSO)**2,b=r+PASSO+GIRO*reach,edge=tile/2-PASSO,close=w.oltre?w.presso**2:1e9,a=[g.attributes.seed.array,g.attributes.shape.array],f=w.oltre&&[w.oltre.geometry.attributes.seed.array,w.oltre.geometry.attributes.shape.array]
    const sight=(x,z)=>{const d=x*fx+z*fz;return x*x+z*z<R&&(steep||d>-b&&Math.abs(x*fz-z*fx)*c-d*s<b)}
    let n=0,m=0
    for(let i=0,to=Math.round(S.length/4*share)*4;i<to;i+=4){
      let x=S[i]*tile-X,z=S[i+1]*tile-Z;x-=tile*Math.round(x/tile);z-=tile*Math.round(z/tile)
      // (on the seam of the square a piece may lie on either side of the eye by the time it is drawn)
      const x2=Math.abs(x)>edge?x-tile*Math.sign(x):x,z2=Math.abs(z)>edge?z-tile*Math.sign(z):z
      if(!(sight(x,z)||x2!==x&&sight(x2,z)||z2!==z&&(sight(x,z2)||x2!==x&&sight(x2,z2))))continue
      const far=f&&x*x+z*z>close,o=far?f:a,p=4*(far?m++:n++)
      for(let k=0;k<4;k++){o[0][p+k]=S[i+k];o[1][p+k]=H[i+k]}
    }
    put(g,n);if(f)put(w.oltre.geometry,m)
  }
}
function build(spine,rim,bend,part,idx){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(spine,3))
  g.setAttribute('rim',new T.Float32BufferAttribute(rim,3))
  g.setAttribute('bend',new T.Float32BufferAttribute(bend,3))
  g.setAttribute('part',new T.Float32BufferAttribute(part,2))
  g.setIndex(idx)
  return g
}
// A blade on a (u,v) grid: u across -1..1, v from petiole 0 to tip 1.
function leafGeometry(){
  const spine=[],rim=[],bend=[],part=[],idx=[],nu=3,nv=4
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
    spine.push(i/(nu-1)*2-1,j/(nv-1),0);rim.push(0,0,0);bend.push(0,0,1);part.push(0,0)
  }
  for(let j=0;j<nv-1;j++)for(let i=0;i<nu-1;i++){
    const a=j*nu+i
    idx.push(a,a+1,a+nu,a+1,a+nu+1,a+nu)
  }
  return build(spine,rim,bend,part,idx)
}
// Spine coordinates scale with length, rim coordinates with the radius.
// Local frame: x along the stick, y and z across it.
function tube(out,x0,x1,dir,r0,r1,sides,rings,sweep=0,kind=0){
  const {spine,rim,bend,part,idx}=out
  const start=spine.length/3
  const side=[-dir[1],dir[0]]
  for(let k=0;k<=rings;k++){
    const t=k/rings,x=x0+(x1-x0)*t,r=r0+(r1-r0)*t
    const s=sweep*Math.sin(t*Math.PI)
    for(let i=0;i<sides;i++){
      const a=i/sides*TAU,c=Math.cos(a),q=Math.sin(a)
      spine.push(dir[0]*x+side[0]*s,dir[1]*x+side[1]*s,0)
      rim.push(-side[0]*c*r,-side[1]*c*r,q*r)
      bend.push(-side[0]*c,-side[1]*c,q)
      part.push(kind,t)
    }
  }
  for(let k=0;k<rings;k++)for(let i=0;i<sides;i++){
    const a=start+k*sides+i,b=start+k*sides+(i+1)%sides
    idx.push(a,b,a+sides,b,b+sides,a+sides)
  }
  return start
}
function twigGeometry(){
  const o={spine:[],rim:[],bend:[],part:[],idx:[]}
  tube(o,0,1,[1,0],1,.45,5,5,.035)
  const d=[Math.cos(.55),Math.sin(.55)]
  const s=tube(o,0,.42,d,.62,.3,4,3)
  for(let k=0;k<4*4;k++)o.spine[(s+k)*3]+=.45
  return build(o.spine,o.rim,o.bend,o.part,o.idx)
}
// Lying log: bark tube from -.5 to .5 of its length, two end faces (part 1)
// whose inner ring is broken out per instance, and bracket fungi (part 2).
function logGeometry(){
  const o={spine:[],rim:[],bend:[],part:[],idx:[]},sides=12,rings=8
  const {spine,rim,bend,part,idx}=o
  for(let k=0;k<=rings;k++){
    const t=k/rings
    for(let i=0;i<sides;i++){
      const a=i/sides*TAU,c=Math.cos(a),q=Math.sin(a)
      // A slight taper and a few burls along the trunk.
      const r=1-.12*t+.04*Math.sin(t*9.+i*1.7)*Math.sin(t*Math.PI)
      spine.push(t-.5,0,0);rim.push(0,c*r,q*r);bend.push(0,c,q);part.push(0,t)
    }
  }
  for(let k=0;k<rings;k++)for(let i=0;i<sides;i++){
    const a=k*sides+i,b=k*sides+(i+1)%sides
    idx.push(a,b,a+sides,b,b+sides,a+sides)
  }
  for(const e of [0,1]){
    const sign=e?1:-1,x=e?.5:-.5,r=e?.88:1
    const base=spine.length/3
    // Outer ring, inner ring (jagged when broken) and the pith.
    for(const [f,ring] of [[1,0],[.55,1]])for(let i=0;i<sides;i++){
      const a=i/sides*TAU
      spine.push(x,0,0);rim.push(0,Math.cos(a)*r*f,Math.sin(a)*r*f);bend.push(sign,0,0);part.push(1,ring+i%3*.25)
    }
    spine.push(x,0,0);rim.push(0,0,0);bend.push(sign,0,0);part.push(1,2)
    const c=base+2*sides
    for(let i=0;i<sides;i++){
      const a=base+i,b=base+(i+1)%sides,p=a+sides,q=b+sides
      if(e)idx.push(a,b,p,b,q,p,p,q,c)
      else idx.push(a,p,b,b,p,q,p,c,q)
    }
  }
  // Turkey tail and artist's conk shelves on the shaded flank.
  const shelves=[[-.28,1.75,.34],[-.2,1.95,.26],[.12,1.6,.3],[.31,4.3,.22]]
  for(const [x,a,w] of shelves){
    const base=spine.length/3,c=Math.cos(a),q=Math.sin(a)
    spine.push(x,0,0);rim.push(0,c*.97,q*.97);bend.push(0,0,0);part.push(2,0)
    for(let i=0;i<=6;i++){
      const f=i/6*Math.PI,along=Math.cos(f)*w,out=Math.sin(f)*w*.8+.03
      spine.push(x,0,0);rim.push(along,c*(.97+out)+.02*Math.sin(f*3),q*(.97+out));bend.push(0,0,0);part.push(2,1)
    }
    for(let i=0;i<6;i++)idx.push(base,base+1+i,base+2+i)
  }
  return build(spine,rim,bend,part,idx)
}
// Upright stump: bark tube from below grade to its top, a sawn or broken
// top face, and five root buttresses that dive back into the soil.
function stumpGeometry(){
  const o={spine:[],rim:[],bend:[],part:[],idx:[]},sides=12,rings=4
  const {spine,rim,bend,part,idx}=o
  for(let k=0;k<=rings;k++){
    const t=k/rings
    for(let i=0;i<sides;i++){
      const a=i/sides*TAU,c=Math.cos(a),q=Math.sin(a)
      const flare=1+.45*(1-t)**3*(.6+.4*Math.cos(a*5))
      spine.push(0,t*1.3-.3,0);rim.push(c*flare,0,q*flare);bend.push(c,.25*(1-t),q);part.push(0,t)
    }
  }
  for(let k=0;k<rings;k++)for(let i=0;i<sides;i++){
    const a=k*sides+i,b=k*sides+(i+1)%sides
    idx.push(a,a+sides,b,b,a+sides,b+sides)
  }
  const top=spine.length/3
  for(const [f,ring] of [[1,0],[.55,1]])for(let i=0;i<sides;i++){
    const a=i/sides*TAU
    spine.push(0,1,0);rim.push(Math.cos(a)*f,0,Math.sin(a)*f);bend.push(0,1,0);part.push(1,ring+i%3*.25)
  }
  spine.push(0,1,0);rim.push(0,0,0);bend.push(0,1,0);part.push(1,2)
  for(let i=0;i<sides;i++){
    const a=top+i,b=top+(i+1)%sides,p=a+sides,q=b+sides
    idx.push(a,p,b,b,p,q,p,top+2*sides,q)
  }
  for(let j=0;j<5;j++){
    const a=j/5*TAU+.4,c=Math.cos(a),q=Math.sin(a),start=spine.length/3
    for(let k=0;k<=3;k++){
      const t=k/3,reach=.75+1.5*t,drop=.12-.42*t*t,r=.32*(1-.6*t)
      for(let i=0;i<4;i++){
        const b=i/4*TAU,u=Math.cos(b),w=Math.sin(b)
        spine.push(0,0,0)
        rim.push(c*reach-q*u*r,drop+w*r*.8,q*reach+c*u*r)
        bend.push(-q*u,w,c*u);part.push(3,t)
      }
    }
    for(let k=0;k<3;k++)for(let i=0;i<4;i++){
      const p=start+k*4+i,n=start+k*4+(i+1)%4
      idx.push(p,n,p+4,n,n+4,p+4)
    }
  }
  return build(spine,rim,bend,part,idx)
}

// Ground from the relief field: a hand-filtered 2x2 patch so a texel with
// no bank under it (the pavement, beyond the survey) is never averaged
// into a phantom slope. w = 0 marks a missing corner.
export const groundGLSL=/*glsl*/`
uniform sampler2D soilMap,fields;
uniform float forest;
float sq(float x){return x*x;}
uniform vec4 soilFrame;
uniform float soilBase;
vec4 relief(vec2 xz,out vec2 cover,out float valid){
  vec2 t=xz*soilFrame.z-soilFrame.xy;
  vec2 i=floor(t),f=t-i;
  ivec2 c=ivec2(i);
  cover=vec2(1.);valid=0.;
  if(t.x<1.||t.y<1.||t.x>430.||t.y>430.)return vec4(0.,0.,1.,0.);
  vec4 a=texelFetch(soilMap,c,0),b=texelFetch(soilMap,c+ivec2(1,0),0);
  vec4 d=texelFetch(soilMap,c+ivec2(0,1),0),e=texelFetch(soilMap,c+ivec2(1,1),0);
  vec2 k=vec2(510.,1.9921875);
  vec4 h=vec4(dot(a.rg,k),dot(b.rg,k),dot(d.rg,k),dot(e.rg,k));
  if(min(min(h.x,h.y),min(h.z,h.w))<1.)return vec4(0.,0.,1.,0.);
  h+=soilBase;
  valid=1.;
  // The bilinear patch sags below a convex fold of the bank mesh. Its
  // twist bounds the sag; lift by it rather than bury the litter.
  float y=mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y)+.25*abs(h.x+h.w-h.y-h.z);
  float gx=mix(h.y-h.x,h.w-h.z,f.y)*soilFrame.z,gz=mix(h.z-h.x,h.w-h.y,f.x)*soilFrame.z;
  cover=mix(mix(a.ba,b.ba,f.x),mix(d.ba,e.ba,f.x),f.y);
  return vec4(y,normalize(vec3(-gx,1.,-gz)));
}
// The nearest lattice point alone; -1e4 where no bank was surveyed.
float bed(vec2 xz){
  float r=dot(texelFetch(soilMap,ivec2(floor(xz*soilFrame.z-soilFrame.xy+.5)),0).rg,vec2(510.,1.9921875));
  return r<1.?-1e4:r+soilBase;
}
// Nearest copy of a slot on the torus, and a hash for that copy.
vec2 nearest(vec2 slot,float tile,out vec2 cell){
  cell=floor((cameraPosition.xz-slot)/tile+.5);
  return slot+tile*cell;
}
// Mapped land cover (light.js coverAt), so the habitat is local: canopy r,
// mown lawn g, bare rock a. Fictional road: woodland from the uniform.
uniform sampler2D coverMap;
uniform vec4 coverRect;
uniform vec2 coverSize;
vec4 coverHere(vec2 xz){
  if(coverRect.w<.5)return vec4(1.,0.,0.,0.);
  vec2 t=((xz-coverRect.xy)/coverRect.z)/coverSize;
  if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)return vec4(.8,0.,0.,0.);
  return textureLod(coverMap,t,0.);
}
// Kept land (podere.js): lawn under a thin canopy. The map is filtered, so a
// test for a full lawn holds only in the middle of a cell; the lawn that it
// paints along a road through the woods has the canopy of those woods.
float keptLand(vec4 cv){return smoothstep(.3,.6,cv.g*(1.-smoothstep(.2,.55,cv.r)));}
// How closely the grass near the camera is cut, 0..1 (prato.js).
uniform sampler2D mownMap;
uniform vec4 mownFrame;
float cutAt(vec2 xz){
  vec2 q=vec2(xz.x-mownFrame.x,mownFrame.y-xz.y)*mownFrame.z+.5;
  return max(abs(q.x-.5),abs(q.y-.5))<.49?textureLod(mownMap,q,0.).a:0.;
}
// How much within r of a point is built on, paved or under water, 0..1: what
// the grass survey sees from above (prato.js), drives and walks as drawn.
uniform sampler2D hardMap;
float hardAt(vec2 xz,float r){
  vec2 q=vec2(xz.x-mownFrame.x,mownFrame.y-xz.y)*mownFrame.z+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))>.49)return 0.;
  vec3 m=textureLod(hardMap,q,log2(max(1.,8.*r))).rgb;
  return max(m.r,max(m.g,m.b));
}
// How thick the leaves lie on open ground (prato.js), -1 beyond the map, and
// the colour of the crowns they fell from (caduta.js).
uniform sampler2D fallMap,carpetMap;
vec4 carpetAt(vec2 xz,out float lie){
  vec2 q=vec2(xz.x-mownFrame.x,mownFrame.y-xz.y)*mownFrame.z+.5;
  bool on=max(abs(q.x-.5),abs(q.y-.5))<.49;
  lie=on?textureLod(fallMap,q,0.).a:-1.;
  return on?textureLod(carpetMap,q,0.):vec4(0.);
}
float cellHash(vec2 c,float k){return fract(sin(dot(c,vec2(12.9898,78.233))+k)*43758.5453);}
`
const leafVertex=groundGLSL+/*glsl*/`
attribute vec4 seed,shape;
uniform float clock,litterTile,litterNear,litterFar,snowCover,damp;
varying vec3 P,N,ink;
varying vec4 blade;
void main(){
  vec2 cell;
  vec2 w=nearest(seed.xy*litterTile,litterTile,cell);
  float h0=cellHash(cell,seed.z*17.),h1=fract(h0*13.1+shape.x),h2=fract(h0*7.7+shape.y);
  w+=(vec2(h1,h2)-.5)*.5;
  float dist=length(w-cameraPosition.xz);
  // Drifts: leaves pile into hollows, against stones and trunks, and
  // thin out on the open slope. One large and one small clump scale.
  vec4 clump=textureLod(fields,w*.043+.17,0.);
  vec4 fine=textureLod(fields,w*.31+.53,0.);
  vec2 cover;float valid;
  vec4 g=relief(w,cover,valid);
  float density=(.34+.66*forest)*(.45+.9*smoothstep(.3,.75,clump.g+.25*(fine.r-.5)));
  density+=.6*smoothstep(.15,.55,cover.x)*(1.-smoothstep(.75,.95,cover.y));
  float open=0.;vec4 carpet=vec4(0.);
  ${real?`{
    // The wind has swept the fall together: thick in every hollow and in the
    // ditch, a windrow where the shoulder stops it, thin on crowns and lawns.
    float a=bed(w+vec2(1.1,0.)),b=bed(w-vec2(1.1,0.)),c=bed(w+vec2(0.,1.1)),d=bed(w-vec2(0.,1.1)),lo=min(min(a,b),min(c,d)),heap=0.;
    if(lo<-9000.)density=max(density,.5+.5*fine.r);
    else{
      float hollow=.25*(a+b+c+d)-g.x;
      heap=1.1*smoothstep(.015,.13,hollow);
      density=density*(1.-.55*smoothstep(0.,.12,-hollow))+heap;
    }
    // Lawns and mown verges: under the crowns, along walls and hedges.
    float lie;carpet=carpetAt(w,lie);open=max(keptLand(coverHere(w)),cutAt(w));
    density=mix(density,lie<0.?.4*density:max(1.15*lie,.8*heap),open);
  }`:''}
  density*=smoothstep(.55,.8,g.z)*(1.-snowCover)*step(.35,g.x)${real?.treeline?'*(1.-'+altiGLSL('cameraPosition.y')+')':''};
  float fade=1.-smoothstep(litterNear,litterFar,dist+1.2*fine.b);
  float size=fade*step(seed.w,density*fade*1.6);
  if(valid<.5||size<.02){
    gl_Position=vec4(3.,3.,3.,1.);
    return;
  }
  // Species patches follow the canopy: sugar maple orange, red maple
  // scarlet, birch and aspen gold, oak russet, with old brown duff.
  float stand=textureLod(fields,w*.021+.71,0.).r+.35*(clump.b-.5);
  float pick=fract(shape.x+h0*.37);
  float kind;vec3 col;
  float age=step(.5+.1*forest-.07*open,fract(shape.z*3.1+h1));
  if(stand<.42){kind=pick<.75?0.:2.;col=pick<.45?vec3(.5,.22,.06):vec3(.55,.32,.08);}
  else if(stand<.52){kind=pick<.8?0.:2.;col=mix(vec3(.4,.08,.04),vec3(.48,.15,.06),pick);}
  else if(stand<.66){kind=2.;col=mix(vec3(.52,.38,.09),vec3(.46,.4,.15),pick);}
  else{kind=pick<.8?1.:2.;col=mix(vec3(.33,.18,.08),vec3(.42,.27,.12),pick);}
  // Below a single tree they have its own colour.
  if(open>.4&&carpet.a>.04&&fract(h1*9.7+h0)<.3+.65*carpet.a)col=carpet.rgb/carpet.a*(.75+.5*fract(h2*3.1));
  // Most of the floor is last week's fall already browning, then older
  // tan and grey-brown duff; only a share keeps its full colour.
  float fresh=fract(shape.z*5.7+h2);
  col=mix(col,col*vec3(.78,.72,.66)+vec3(.05,.03,.01),step(.45,fresh));
  col=mix(col,mix(vec3(.24,.16,.09),vec3(.38,.29,.18),fract(pick*5.3)),age);
  col*=.78+.4*fract(shape.w*11.+h2);
  // Rain darkens and flattens the litter.
  col*=1.-.38*damp;
  float L=(kind<.5?.09:kind<1.5?.11:.065)*(.7+.55*shape.y)*size;
  float hw=L*(kind<.5?.52:kind<1.5?.34:.36);
  float cup=(mix(-.25,.95,shape.z)*(1.-.55*damp))*(.6+.4*age);
  float tipc=mix(-.2,.9,fract(shape.w*7.))*(1.-.6*damp);
  float u=position.x,v=position.y;
  vec3 q=vec3(u*hw,(v-.45)*L,0.);
  q.z=cup*hw*u*u+tipc*L*.6*sq(max(0.,v-.55)/.45)+.2*tipc*L*sq(max(0.,.25-v)/.25);
  vec3 nl=normalize(vec3(-2.*cup*u,-(tipc*.6*2.*max(0.,v-.55)/.2025),1.));
  q.z-=min(0.,cup)*hw;
  // Some leaves rest propped on their neighbours.
  float prop=(fract(h0*5.3)-.5)*.5*(.4+.6*age)*(1.-.7*damp);
  float cp=cos(prop),sp=sin(prop);
  q=vec3(q.x,q.y*cp-q.z*sp,q.y*sp+q.z*cp);nl=vec3(nl.x,nl.y*cp-nl.z*sp,nl.y*sp+nl.z*cp);
  q.z+=abs(sp)*L*.45;
  float a=(seed.z+h0)*6.2832,ca=cos(a),sa=sin(a);
  vec3 n=g.yzw;
  vec3 t1=normalize(vec3(ca,0.,sa)-n*dot(vec3(ca,0.,sa),n));
  vec3 t2=cross(n,t1);
  P=vec3(w.x,g.x,w.y)+t1*q.x+t2*q.y+n*(q.z+.004+.006*fine.a);
  N=normalize(t1*nl.x+t2*nl.y+n*nl.z);
  ink=col;
  blade=vec4(u,v,kind+4.*fract(shape.w*31.+h1),q.z);
  // Draw a few centimetres toward the eye: the relief field is a sampled
  // copy of the bank and may sit just under the rendered surface.
  vec3 eye=P-cameraPosition;
  float far=length(eye);
  eye*=1.-min(.5,(.035+.004*far)/max(far,.01));
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*eye,1.);
}`
const leafFragment=/*glsl*/`
varying vec3 P,N,ink;
varying vec4 blade;
uniform float damp;
void main(){
  float u=blade.x,v=blade.y,kind=floor(blade.z+.001),spot=fract(blade.z*.25);
  float fw=fwidth(u)+fwidth(v);
  float inside,vein;
  if(kind<.5){
    // Five-lobed maple: lobe tips on a polar profile around the base.
    vec2 p=vec2(u*.52,v-.4);
    float th=atan(p.x,p.y),r=length(p);
    float lobe=pow(abs(cos(2.5*th)),1.6);
    float R=.5*(.5+.5*lobe)*(1.-.7*smoothstep(2.35,3.,abs(th)));
    R*=1.-.05*abs(sin(th*19.));
    inside=R-r;
    vein=max(1.-smoothstep(.0,.012+fw*.2,abs(fract(th*.795+.5)-.5)*r*1.3),0.)*step(r,R*.9);
    if(v<.4&&abs(u)<.05)inside=.01;
  }else if(kind<1.5){
    // Oak: deep rounded sinuses along an obovate blade.
    float wp=pow(sin(3.14159*min(1.,v*1.05)),.6)*(.48+.52*abs(sin(v*14.)));
    inside=wp-abs(u);
    vein=1.-smoothstep(.0,.06+fw,abs(u));
    if(v<.06&&abs(u)<.07)inside=.01;
  }else{
    // Birch, beech and aspen: ovate with a serrated margin.
    float wp=pow(sin(3.14159*pow(v,.75)),.85)*(1.-.07*abs(fract(v*16.)-.5));
    inside=wp-abs(u);
    vein=max(1.-smoothstep(.0,.05+fw,abs(u)),(1.-smoothstep(.0,.08+fw,abs(fract(v*7.-abs(u)*2.)-.5)))*.4);
    if(v<.08&&abs(u)<.06)inside=.01;
  }
  if(inside<0.)discard;
  vec3 view=safeNorm(cameraPosition-P);
  vec3 n=safeNorm(N);
  float side=dot(n,view)<0.?-1.:1.;
  n*=side;
  vec3 c=ink*(1.+.22*vein*(side>0.?1.:-.4));
  // Dry margins brown off first; the underside is paler and duller.
  c=mix(c,vec3(.28,.17,.09),smoothstep(.12,0.,inside)*.55);
  if(side<0.)c=mix(c,vec3(.52,.42,.3),.35);
  // Tar spot on the maples.
  if(kind<.5&&spot>.6){
    vec2 s=fract(vec2(u*3.,v*4.)+spot*7.)-.5;
    c=mix(c,vec3(.04,.035,.03),(1.-smoothstep(.06,.1,length(s)))*.85);
  }
  float sh=surfaceLight(P,n);
  float nl=dot(n,sun);
  float back=max(0.,-nl)*.45;
  // Litter shades litter: the lowest leaves lie in the pile's shadow.
  float pile=.55+.45*smoothstep(0.,.025,blade.w);
  vec3 light=(ambientLight(n,P)*(.7+.3*n.y)+keyLight*sh*(max(0.,nl)+back*vec3(1.,.72,.35)))*pile;
  c*=light;
  float spec=pow(sat(dot(n,safeNorm(sun+view))),60.);
  c+=keyLight*sh*spec*(.03+.4*damp);
  c+=bounce*.12*damp*pow(1.-sat(dot(n,view)),4.);
  gl_FragColor=vec4(aerial(c,P),1.);
}`
// Sticks, logs and stumps share one bark shader. Each instance rests on
// its own two ends (or base) and is rejected where it would cross the
// pavement, a boulder or a trunk, or float over a hollow.
const woodVertex=groundGLSL+/*glsl*/`
attribute vec4 seed,shape;
attribute vec3 rim,bend;
attribute vec2 part;
uniform float woodTile,woodNear,woodFar,snowCover,woodKind;
varying vec3 P,N,local;
varying vec4 vPart;
#ifdef SCAN
uniform vec2 scanFit;
varying vec2 vUv;
#endif
float clear(vec2 xz,float rock,float tree){
  vec2 c;float v;vec4 g=relief(xz,c,v);
  return v*step(c.y,rock)*step(c.x,tree)*step(.35,g.x);
}
void main(){
  vec2 cell;
  vec2 w=nearest(seed.xy*woodTile,woodTile,cell);
  float h0=cellHash(cell,seed.z*31.),h1=fract(h0*9.7+shape.x),h2=fract(h0*3.3+shape.w);
  float dist=length(w-cameraPosition.xz);
  float fade=1.-smoothstep(woodNear,woodFar,dist);
  // Out of range or out of view: skip the ground tests (a scanned log runs
  // them for every one of its vertices).
  if(fade<.001){gl_Position=vec4(3.,3.,3.,1.);return;}
  {
    vec3 v=mat3(viewMatrix)*vec3(w.x-cameraPosition.x,0.,w.y-cameraPosition.z);
    float r=4.5,p0=projectionMatrix[0][0];
    if(-v.z< -r||abs(v.x)*p0>-v.z+r*(p0+1.)){gl_Position=vec4(3.,3.,3.,1.);return;}
  }
  float a=(seed.z+h0)*6.2832;
  vec3 axis=vec3(cos(a),0.,sin(a));
  vec2 c0;float v0;vec4 g=relief(w,c0,v0);
  #ifdef REAL
  // Fallen trunks come to rest across the fall line (they roll until they
  // lie along the contour), give or take 20 degrees.
  if(woodKind>.5&&woodKind<1.5&&length(g.yw)>.08){
    vec2 ac=normalize(vec2(-g.w,g.y));float jt=(h2-.5)*.7,cj=cos(jt),sj=sin(jt);
    axis=vec3(ac.x*cj-ac.y*sj,0.,ac.x*sj+ac.y*cj);
  }
  #endif
  float ok=v0*fade*step(.35,g.x);
  float big=step(.7,fract(shape.y*5.+h1));
  float L,R;
  vec3 X,Y,Z,base;
  if(woodKind<.5){
    // Twigs everywhere; one in four a fallen limb with a fork.
    L=big>.5?.9+1.6*shape.y:.18+.45*shape.y;
    R=big>.5?.018+.025*shape.z:.004+.006*shape.z;
    ok*=step(seed.w,(.35+.65*forest)*(1.-.75*big)*(1.-snowCover*(1.-big*.6)));
  }else if(woodKind<1.5){
    L=2.2+3.4*shape.y;
    R=.13+.17*shape.z;
    ok*=step(seed.w,.25+.75*forest)*step(.3,forest);
  }else{
    L=.45+.55*shape.y;
    R=.17+.2*shape.z;
    ok*=step(seed.w,.2+.8*forest)*step(.3,forest);
  }
  // Nobody leaves a log, a stump or a limb on kept land or on the strip that is
  // mown along the road. Both ends count: a log is long.
  if(woodKind>.5||big>.5)ok*=step(max(keptLand(coverHere(w)),max(cutAt(w),max(cutAt(w-axis.xz*L*.5),cutAt(w+axis.xz*L*.5)))),.3)*step(hardAt(w,L*.5),.05)${real?.treeline?`*step(${altiGLSL('g.x')},.3)`:''};
  #ifdef SCAN
  // Scanned meshes keep their own proportions: the log's girth follows its
  // length, the stump's height its radius.
  if(woodKind>.5&&woodKind<1.5)R=scanFit.x*L;
  #endif
  if(woodKind<1.5){
    vec2 e1=w-axis.xz*L*.5,e2=w+axis.xz*L*.5;
    vec2 c1,c2;float v1,v2;
    vec4 g1=relief(e1,c1,v1),g2=relief(e2,c2,v2);
    ok*=v1*v2;
    if(woodKind>.5){
      // Room for the whole log: off the shoulder, clear of stones/trunks.
      vec2 off=vec2(-axis.z,axis.x)*1.3;
      ok*=clear(w+off,.1,.5)*clear(w-off,.1,.5)*clear(e1,.1,.5)*clear(e2,.1,.5)*step(c0.y,.1)*step(c0.x,.5);
      ok*=step(.62,g.z)*step(abs(g1.x-g2.x),.4*L);
    }else ok*=step(.55,g.z)*step(abs(g1.x-g2.x),.6*L);
    float sink=woodKind>.5?.42:big>.5?.35:.1;
    vec3 a1=vec3(e1.x,g1.x+R*(1.-2.*sink),e1.y),a2=vec3(e2.x,g2.x+R*(1.-2.*sink),e2.y);
    // Never float over a hollow: drop to the lowest of the three contacts.
    float mid=g.x+R*(1.-2.*sink)-.5*(a1.y+a2.y);
    float lift=min(0.,mid);
    a1.y+=lift*.5;a2.y+=lift*.5;
    X=normalize(a2-a1);
    Z=normalize(cross(X,vec3(0.,1.,0.)));
    Y=cross(Z,X);
    // Roll each stick so its fork lies on the ground.
    float roll=(woodKind>.5?(h2-.5)*1.2:0.);
    vec3 Yr=Y*cos(roll)+Z*sin(roll),Zr=Z*cos(roll)-Y*sin(roll);
    if(woodKind<.5){Yr=Z;Zr=-Y;}
    Y=Yr;Z=Zr;
    base=.5*(a1+a2);
    L=length(a2-a1);
  }else{
    // Stumps stand plumb; bury the downhill side of the flare.
    ok*=step(.6,g.z)*clear(w+vec2(.8,0.),.08,.6)*clear(w-vec2(.8,0.),.08,.6)*step(c0.y,.08)*step(c0.x,.35);
    float slope=length(g.yw)/max(.3,g.z);
    X=vec3(cos(a),0.,sin(a));Y=vec3(0.,1.,0.);Z=cross(X,Y);
    base=vec3(w.x,g.x-slope*R*.6,w.y);
  }
  if(ok<.5){
    gl_Position=vec4(3.,3.,3.,1.);
    return;
  }
  float grow=smoothstep(0.,.25,fade);
  #ifdef SCAN
  {
    vec3 lp=position*(woodKind<1.5?L:R);
    // Stumps sink 8% into the soil, the duff around them.
    if(woodKind>1.5)base.y-=.08*R*scanFit.y;
    P=base+(X*lp.x+Y*lp.y+Z*lp.z)*grow;
    N=normalize(X*normal.x+Y*normal.y+Z*normal.z);
    local=vec3(position.x,position.y,R);
    vPart=vec4(0.,0.,0.,fract(shape.x*13.+h0));
    vUv=uv;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
    return;
  }
  #endif
  vec3 s=position*vec3(woodKind<1.5?L:R,woodKind<1.5?L:L,woodKind<1.5?L:R);
  vec3 r=rim*R;
  if(woodKind>1.5){
    // Rim carries the plan and root drop, all relative to the radius.
    s=vec3(0.,position.y*L,0.);
  }
  // Broken ends: splinters stand proud of a ragged inner ring.
  float broken=step(.45,fract(shape.w*3.7+h1));
  if(part.x>.5&&part.x<1.5){
    float ring=floor(part.y),spl=fract(part.y)*4.;
    float jag=broken*(ring<.5?.15:ring<1.5?.55*(spl-1.):-.35);
    s+=(woodKind>1.5?vec3(0.,1.,0.)*R:sign(position.x)*vec3(1.,0.,0.)*R)*jag;
  }
  vec3 o=s+r;
  vec3 b=bend;
  if(part.x>1.5&&part.x<2.5){
    // Fungi only on old logs; flat shelves, normal up.
    o*=step(.35,fract(shape.z*7.+h2));
    b=vec3(0.,0.,1.);
  }
  vec3 lp=woodKind>1.5?o:vec3(o.x,o.y,o.z);
  P=base+(X*lp.x+Y*lp.y+Z*lp.z)*grow;
  N=normalize(X*b.x+Y*b.y+Z*b.z);
  if(part.x>1.5&&part.x<2.5)N=normalize(vec3(0.,1.,0.)+.2*N);
  local=vec3(position.x*L,atan(rim.z,rim.y),R);
  if(woodKind>1.5)local=vec3(position.y*L,atan(rim.z,rim.x),R);
  // End faces carry their radial coordinate instead of the bark angle.
  if(part.x>.5&&part.x<1.5)local.y=woodKind>1.5?length(rim.xz):length(rim.yz);
  vPart=vec4(part,broken,fract(shape.x*13.+h0));
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const woodFragment=soilGLSL+/*glsl*/`
varying vec3 P,N,local;
varying vec4 vPart;
uniform float damp,woodKind;
void main(){
  vec3 view=safeNorm(cameraPosition-P);
  vec3 n=safeNorm(N);
  if(dot(n,view)<0.&&vPart.x>1.5&&vPart.x<2.5)n=-n;
  float part=vPart.x,age=vPart.w;
  float along=local.x,ang=local.y,R=local.z;
  vec2 buv=vec2(ang*R*2.2,along*.9);
  vec4 bk=texture2D(fields,buv*vec2(1.,.35)+age);
  vec4 bk2=texture2D(fields,buv*vec2(3.1,1.3)+.3);
  vec3 col;
  float moss=0.;
  if(part<.5||part>2.5){
    // Fissured bark: long ridges with darker furrows, greyer on old wood;
    // the bark sloughs off old logs exposing pale silvered wood.
    float ridge=abs(fract(ang*R*7.+bk.r*1.6+bk2.g*.4)-.5);
    float furrow=smoothstep(.12,.32,ridge);
    col=mix(vec3(.16,.12,.09),vec3(.34,.29,.24),furrow)*(.8+.4*bk2.b);
    if(woodKind<.5)col=mix(vec3(.2,.16,.12),vec3(.36,.32,.28),bk.g);
    float bare=smoothstep(.55,.7,bk.b+.3*age-.2)*step(.5,woodKind)*(1.-step(1.5,woodKind));
    col=mix(col,vec3(.46,.42,.36)*(.8+.3*bk2.r),bare);
    // Moss blankets the top of old logs and the stump base; lichen dots.
    float up=n.y+.25*(bk.a-.5);
    moss=smoothstep(.25,.6,up)*smoothstep(.35,.6,bk2.a+.25*age)*(woodKind<.5?.15:1.);
    if(woodKind>1.5)moss=max(moss,smoothstep(.4,.1,along)*smoothstep(.4,.6,bk.a));
    col=mix(col,mix(vec3(.12,.16,.04),vec3(.28,.36,.09),bk.r),moss);
    float lichen=smoothstep(.72,.78,texture2D(fields,buv*2.7+.77).b)*(1.-moss);
    col=mix(col,vec3(.5,.55,.44),lichen*.7);
  }else if(part<1.5){
    // End grain: growth rings, radial checks; weathered grey when old,
    // splintered and darker when broken.
    float rg=.5+.5*sin(ang*R*220.+bk.r*6.);
    col=mix(vec3(.5,.38,.25),vec3(.62,.5,.36),rg);
    col=mix(col,vec3(.42,.4,.36),.55*age);
    col=mix(col,vec3(.24,.17,.11)*(.8+.4*bk2.r),vPart.z*.75);
  }else{
    // Concentric zones of a turkey-tail / conk shelf.
    float z=vPart.y;
    col=mix(vec3(.32,.22,.14),vec3(.62,.55,.42),.5+.5*sin(z*28.+bk.r*3.));
    col=mix(col,vec3(.8,.76,.66),smoothstep(.85,1.,z));
  }
  col*=1.-.3*damp;
  float snow=snowCover*smoothstep(.35,.75,n.y+.2*(bk.g-.5));
  col=mix(col,vec3(.82,.84,.88),snow);
  // Contact: the soil under and beside the wood stays in shade.
  vec4 bed=groundContact(P);
  float contact=bed.w*(1.-smoothstep(.0,.12+.4*R,bed.x));
  float sh=surfaceLight(P,n);
  vec3 light=ambientLight(n,P)*(1.-.55*contact)+keyLight*sh*max(0.,dot(n,sun))*(1.-.4*contact);
  col*=light;
  float spec=pow(sat(dot(n,safeNorm(sun+view))),40.);
  col+=keyLight*sh*spec*(.02+.25*damp)*(1.-moss);
  gl_FragColor=vec4(aerial(col,P),1.);
}`

// Scanned dead wood (Poly Haven dead_tree_trunk, tree_stump_01, CC0):
// PBR from the scan, tangent frame from screen derivatives.
const scanWoodFragment=soilGLSL+/*glsl*/`
varying vec3 P,N,local;
varying vec4 vPart;
varying vec2 vUv;
uniform sampler2D woodMap,woodNormal,woodArm;
uniform float damp,woodKind;
void main(){
  vec3 view=safeNorm(cameraPosition-P);
  vec3 n=safeNorm(N);
  if(dot(n,view)<0.)n=-n;
  vec3 dp1=dFdx(P),dp2=dFdy(P);
  vec2 du1=dFdx(vUv),du2=dFdy(vUv);
  vec3 t=dp1*du2.y-dp2*du1.y,b=dp2*du1.x-dp1*du2.x;
  float inv=inversesqrt(max(1e-12,max(dot(t,t),dot(b,b))));
  vec3 nt=texture2D(woodNormal,vUv).xyz*2.-1.;
  vec3 nn=safeNorm(t*inv*nt.x+b*inv*nt.y+n*nt.z);
  vec3 arm=texture2D(woodArm,vUv).rgb;
  vec3 col=texture2D(woodMap,vUv).rgb*(1.-.3*damp);
  // Moss creeps over the upper side of the oldest wood.
  float moss=smoothstep(.55,.85,n.y)*smoothstep(.45,.7,texture2D(fields,P.xz*.9).a+.4*vPart.w-.2)*forest;
  col=mix(col,vec3(.07,.1,.03)*(.8+.5*texture2D(fields,P.xz*3.1).r),moss*.8);
  float snow=snowCover*smoothstep(.35,.75,nn.y);
  col=mix(col,vec3(.82,.84,.88),snow);
  nn=safeNorm(mix(nn,n,snow));
  vec4 bed=groundContact(P);
  float contact=bed.w*(1.-smoothstep(.0,.12+.4*local.z,bed.x));
  float sh=surfaceLight(P,n);
  float ao=mix(1.,arm.r,.9);
  vec3 light=ambientLight(nn,P)*ao*(1.-.55*contact)+keyLight*sh*max(0.,dot(nn,sun))*(1.-.4*contact);
  col*=light;
  float rough=mix(arm.g,.35,damp*.7);
  col+=keyLight*sh*pow(sat(dot(nn,safeNorm(sun+view))),mix(80.,8.,rough))*(1.-rough)*.3*(1.-moss);
  gl_FragColor=vec4(aerial(col,P),1.);
}`
function fitLog(src){
  // Longest horizontal extent along x, centred, unit length.
  const g=src.clone()
  g.computeBoundingBox()
  let s=g.boundingBox.getSize(new T.Vector3())
  if(s.z>s.x)g.rotateY(Math.PI/2)
  if(s.y>Math.max(s.x,s.z))g.rotateZ(Math.PI/2)
  g.computeBoundingBox()
  const c=g.boundingBox.getCenter(new T.Vector3())
  g.translate(-c.x,-c.y,-c.z)
  s=g.boundingBox.getSize(new T.Vector3())
  g.scale(1/s.x,1/s.x,1/s.x)
  // The vertex shader looks at the ground nine times per vertex: a third of
  // the scan's vertices does, its normal map keeps the bark.
  // (farther off a coarser one: half of its corners move by one centimetre, and that is one point of the picture at 4K)
  return [real?cluster(g,72):g,Math.max(s.y,s.z)/s.x*.5,1,real&&cluster(g,36)]
}
function fitStump(src){
  // Centred on its axis, standing on y=0, unit radius.
  const g=src.clone()
  g.computeBoundingBox()
  const c=g.boundingBox.getCenter(new T.Vector3()),s=g.boundingBox.getSize(new T.Vector3())
  g.translate(-c.x,-g.boundingBox.min.y,-c.z)
  const r=Math.max(s.x,s.z)*.5
  g.scale(1/r,1/r,1/r)
  return [g,1,s.y/r,real&&cluster(g,15)]
}

export function forestFloor(u){
  const root=new T.Group()
  root.name='Lettiera • forest floor'
  const shared={...u,mownMap:mown.map,mownFrame:mown.frame,hardMap:mown.hard,fallMap:mown.fall,carpetMap:mown.leaf,litterTile:{value:22},litterNear:{value:6.5},litterFar:{value:10.6},
    woodTile:{value:28},woodNear:{value:9},woodFar:{value:13.5},woodKind:{value:0}}
  const leafMat=new T.ShaderMaterial({uniforms:shared,vertexShader:leafVertex,
    fragmentShader:common+leafFragment,side:T.DoubleSide})
  leafMat.name='Lettiera leaves'
  // Real routes: a thinner second carpet carries the loose leaves from 10 m
  // out to where they are a pixel or two.
  const leafFar=real?new T.ShaderMaterial({uniforms:{...shared,litterTile:{value:46},litterNear:{value:15},litterFar:{value:23}},
    vertexShader:leafVertex,fragmentShader:common+leafFragment,side:T.DoubleSide}):null
  if(leafFar)leafFar.name='Lettiera leaves far'
  const wood=(kind,tile,near,far)=>new T.ShaderMaterial({side:T.DoubleSide,defines:real?{REAL:1}:{},
    uniforms:{...shared,woodKind:{value:kind},woodTile:{value:tile},woodNear:{value:near},woodFar:{value:far}},
    vertexShader:woodVertex,fragmentShader:common+woodFragment})
  const parts=[
    ['Foglie',slots(leafGeometry(),26000,71),leafMat],
    ...(real?[['Foglie sparse',slots(leafGeometry(),20000,171),leafFar]]:[]),
    ['Rametti',slots(twigGeometry(),700,73),wood(0,22,6.5,10.6)],
    ['Tronchi',slots(logGeometry(),real?130:90,79),wood(1,64,28,38)],
    ['Ceppi',slots(stumpGeometry(),36,83),wood(2,64,28,38)]
  ]
  const meshes={}
  for(const [name,geo,mat] of parts){
    const m=new T.Mesh(geo,mat)
    m.name='Lettiera • '+name
    m.frustumCulled=false
    m.layers.set(7)
    m.renderOrder=2
    root.add(m)
    meshes[name]=m
  }
  // Swap in the scanned logs and stumps once they have loaded; the
  // procedural ones stand in until then (and wherever loading fails).
  const swap=(name,id,kind,tile,count,seed,fit,presso)=>scanModel(id).then(({geometry,material})=>{
    const [geo,radius,height,coarse]=fit(geometry),m=meshes[name]
    // (logs and stumps share a program: with normals in the same format they share its pipeline too, of which a Mac keeps 128)
    const even=g=>{const nor=g.attributes.normal;if(nor&&!(nor.array instanceof Float32Array))g.setAttribute('normal',new T.Float32BufferAttribute(Float32Array.from({length:nor.count*3},(_,i)=>nor.getComponent(i/3|0,i%3)),3))}
    even(geo)
    const arm=material.roughnessMap||material.aoMap||material.metalnessMap
    m.geometry.dispose()
    m.geometry=slots(geo,count,seed)
    m.material=new T.ShaderMaterial({side:T.DoubleSide,defines:real?{SCAN:1,REAL:1}:{SCAN:1},
      uniforms:{...shared,woodKind:{value:kind},woodTile:{value:tile},woodNear:{value:28},woodFar:{value:38},
        scanFit:{value:new T.Vector2(radius,height)},woodMap:{value:material.map},woodNormal:{value:material.normalMap},
        woodArm:{value:arm}},
      vertexShader:woodVertex,fragmentShader:common+scanWoodFragment})
    if(coarse){
      even(coarse);const o=new T.Mesh(slots(coarse,count,seed),m.material)
      o.name=m.name+' oltre';o.frustumCulled=false;o.layers.mask=m.layers.mask;o.renderOrder=m.renderOrder;o.geometry.instanceCount=0
      m.userData.oltre=o;m.userData.presso=presso;root.add(o)
    }
  }).catch(e=>console.warn('scan wood',id,String(e)))
  if(typeof fetch==='function'){
    swap('Tronchi','dead_tree_trunk',1,64,real?130:90,79,fitLog,16)
    swap('Ceppi','tree_stump_01',2,64,36,83,fitStump,8)
  }
  const list=real?[['Foglie',22,10.6,.2],['Foglie sparse',46,23,.2]].map(([n,...a])=>[vicini(meshes[n],...a),true]):[]
  if(real)for(const [n,...a] of [['Rametti',22,10.6,2.6],['Tronchi',64,38,4.5],['Ceppi',64,38,1.2]])list.push([sparsi(meshes[n],...a,true),false])
  scanFlora(shared,root,real?(m,...a)=>list.push([sparsi(m,...a),false]):null)
  // (once per picture. Under fresh snow no leaf shows: leafVertex)
  return {root,vedi(cam){if(cam?.isPerspectiveCamera){const buried=(u.snowCover?.value??0)>.999;for(const [f,leaf] of list)f(cam,leaf&&buried)}}}
}
