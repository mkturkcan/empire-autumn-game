// Sassi • the loose stones of the real roads, drawn: about fifty shapes per road
// broken in code (sassi-forme.js) out of the same rock as the walls beside them
// (litica.js). Takes the place of the scanned boulders of masso.js, with the
// same interface (nature.js, torrente.js): begin, take, end, select.
//
// A stone sits IN the ground. It is set down to its waist, where it draws in
// again, so no gap opens under it; what lies around it (leaves, soil, snow) is
// banked up against it by the mesh itself, whose buried rows are spread out into
// a low wedge that dips under the ground. Rain has splashed its foot dark, litter
// lies in its hollows, moss sits on old shoulders and never like a lid.
//
// Detail: one square of 64 x 64 cells is the mesh of every shape. Five meshes
// use every 1st, 2nd, 4th, 8th or 16th row of it. Before a stone goes over to the
// next one, its odd vertices have slid onto the edges of the coarser mesh, so the
// change itself cannot be seen. The shadow is cast by the same mesh, not by a
// stand-in, so it starts where the stone does.
import * as T from 'three'
import * as WorkerModule from './sassi-worker.js?worker&inline'
import {luceGLSL,faldeGLSL} from './neve.js'
import {common} from './light.js'
import {soilGLSL} from './soil-view.js'
import {alpineSurface} from './alpine.js'
import {groundUniforms,altiGLSL,rockMean} from './terreno.js'
import {pietraGLSL,PIETRA} from './litica.js'
import {real,routeName} from './route.js'
import {nearBuilding} from './scatter.js'
import {lite,rich,lavish,leggero,apparecchio} from './leggero.js'
import {sassiRicca,gronda} from './ricca.js'
import {trapasso} from './cambio.js'
import {forma,catalogo,KINDS,G,seatOf} from './sassi-forme.js'
import {bins,conci,piede,coltre,HEIGHT} from './conci.js'
import {posa,assesta,POSED} from './sassi-posa.js'
import {suolo} from './suolo.js'
import {sgombera} from './sgombero.js'
import {frei,nur} from './frei.js'

const {min,max,abs,hypot,floor,sqrt,cos,sin,PI}=Math
const N=lite?129:257,LEVELS=5,CAPS=rich?apparecchio.stones[0]:lite?[1,1,24,120,380]:[260,800,2200,4200,7000]
// How many half widths away a stone keeps its finest mesh (at Cinematic, the next one lasts
// twice as far): at 14 it is about 340 pixels wide at 4K. With 32 a metre of rock kept its
// 8192 triangles out to 24 m, one for every pixel, and a heap came to five million.
// On a strong Mac the meshes last as long as at Cinematic, however far its preset shows them (quality): with places for 80 and 420 stones, and the border at a
// quarter of the way, the boulders beside the road changed their shape 13 to 48 m before the car.
// (WEIT: a phone's picture has a third of the rows, so the same step of a wall stands that much nearer there; COLTRE: as far as the snow on a coping is one cover)
const WEIT=rich?apparecchio.fine:1,COLTRE=WEIT<1?40:66
const NEAREST=lavish?20:14,SEEN=lite?1000:1500,resa=()=>rich?1:quality
// Which mesh a stone wears is asked again every PASSO metres there, not only when the trees are gathered anew, every six: a stone as big as a head goes through two
// meshes on that way, and the one it still wore had long slid onto the next when that one had already begun to slide itself. AGIO: how old the answer may be.
const PASSO=2,AGIO=2.6
// a weak machine draws at most so many triangles of stones, those of the river (torrente.js) among them
const WEAK=rich?apparecchio.stones[1]:4e4,WET=rich?apparecchio.stones[2]:8e3
let wet=0
let quality=1
// From this shape on they are the stones of a wall (conci.js).
const WALL=catalogo(routeName,lite).of.concio[0]
const v3=a=>`vec3(${a.map(x=>x.toFixed(4)).join()})`

// --- the quarry: shapes are broken once per page, beside the main thread ------
let quarry=null,attese=0
export const inCava=()=>attese // (whoever still waits for his stones: warmup.js)
function shapes(){
  return quarry??=(async()=>{
    const {list,of}=catalogo(routeName,lite),L=list.length,V=(G+1)*(G+1)
    const map=new Uint8Array(4*N*N*L),form=new Float32Array(4*V*L),pose=[]
    const put=f=>{map.set(f.map,4*N*N*f.k);form.set(f.form,4*V*f.k);pose[f.k]=f.pose}
    const jobs=list.map((j,k)=>[k,...j]),crew=min(3,max(1,(globalThis.navigator?.hardwareConcurrency??4)>>2))
    const here=async rest=>{for(const [k,...j] of rest)if(!pose[k]){put({k,...forma(j[0],j[1],N,j[2])});await new Promise(r=>setTimeout(r))}}
    await Promise.all(Array.from({length:crew},(_,c)=>{
      const mine=jobs.filter((_,i)=>i%crew===c)
      return new Promise(done=>{
        try{
          const w=new WorkerModule.default({name:'quarry'})
          w.onmessage=({data})=>{if(data.done){w.terminate();done()}else{put(data);frei(data.map,data.form)}}
          w.onerror=()=>{w.terminate();here(mine).then(done)}
          w.postMessage({jobs:mine,N})
        }catch{here(mine).then(done)}
      })
    }))
    const skin=new T.DataArrayTexture(map,N,N,L)
    skin.format=T.RGBAFormat;skin.type=T.UnsignedByteType;skin.colorSpace=T.NoColorSpace
    skin.minFilter=T.LinearMipmapLinearFilter;skin.magFilter=T.LinearFilter;skin.generateMipmaps=true;skin.anisotropy=lite?lavish?8:rich?2:1:4
    skin.name='Sassi • skin';skin.needsUpdate=true;nur(map);sgombera(skin)
    const body=new T.DataArrayTexture(form,G+1,G+1,L)
    body.format=T.RGBAFormat;body.type=T.FloatType;body.minFilter=body.magFilter=T.NearestFilter;body.generateMipmaps=false
    body.name='Sassi • form';body.needsUpdate=true
    // (the pixels are on the card after the first use; keep nothing twice)
    return {skin,body,form,pose,of,L}
  })()
}

// --- the meshes ---------------------------------------------------------------
let rows=null
const cells=[]
function level(l){
  rows??=(()=>{const p=new Float32Array(3*(G+1)**2);for(let j=0,o=0;j<=G;j++)for(let i=0;i<=G;i++,o+=3){p[o]=i;p[o+1]=j}return new T.BufferAttribute(p,3)})()
  return cells[l]??=(()=>{
    const k=1<<l,ix=[],W=G+1
    // the diagonals run along the fold of the square, the widest line of the stone
    for(let j=0;j<G;j+=k)for(let i=0;i<G;i+=k){const a=j*W+i,b=a+k,c=a+k*W,d=c+k;if((i<G/2)===(j<G/2))ix.push(a,c,b,b,c,d);else ix.push(a,d,b,a,c,d)}
    return new T.BufferAttribute(new Uint16Array(ix),1)
  })()
}
// A stone in a wall without its back, an eighth of the mesh. (Half of it lies in the mortar, but its flanks belong to the joint: without them the joints gaped.)
function fronte(l){
  level(l);return cells[8+l]??=(()=>{
    const k=1<<l,ix=[],W=G+1,z=(i,j)=>{const x=abs(2*i/G-1),y=2*j/G-1;return x+abs(y)>1?(1-x)*(y<0?-1:1):y}
    for(let j=0;j<G;j+=k)for(let i=0;i<G;i+=k){if(max(z(i,j),z(i+k,j),z(i,j+k),z(i+k,j+k))<=-.5)continue;const a=j*W+i,b=a+k,c=a+k*W,d=c+k;if((i<G/2)===(j<G/2))ix.push(a,c,b,b,c,d);else ix.push(a,d,b,a,c,d)}
    return new T.BufferAttribute(new Uint16Array(ix),1)
  })()
}
// A coping stone from far off: its top, its face and its back, each round its middle (the points in the units of the square: corners at a quarter, see posto).
function cassa(){
  level(4);return cells[7]??=(()=>{
    const at=(x,y)=>(G/2+y*G/2)*(G+1)+G/2+x*G/2,ix=[],top=[[.25,.25],[0,.5],[-.25,.25],[-.5,0],[-.25,-.25],[0,-.5],[.25,-.25],[.5,0]]
    for(let i=0;i<8;i++)ix.push(at(0,0),at(...top[(i+1)%8]),at(...top[i]))
    for(const z of [1,-1])for(const x of [1,-1]){const f=[[0,.5],[.25,.25],[.5,.5],[.75,.75],[.5,1]];for(let i=0;i<4;i++){const a=at(x*f[i][0],z*f[i][1]),b=at(x*f[i+1][0],z*f[i+1][1]);x*z>0?ix.push(at(0,z),b,a):ix.push(at(0,z),a,b)}}
    return new T.BufferAttribute(new Uint16Array(ix),1)
  })()
}

// The colour of a stone for weak machines (measured: a tenth of the long shader):
// the table of the rock, dark at the foot, moss on every second top, litter, snow.
const colore=/*glsl*/`
vec3 colore(vec3 n,float cav,float h,float skirt,float bright){
  float id=own;vec3 r=fract(id*vec3(7.13,13.71,29.3));
  vec3 alb=mix(mix(${v3(PIETRA.fresh)},${v3(PIETRA.worn)},smoothstep(.12,.5,r.x)),${v3(PIETRA.dark)},.55*r.y*r.y)*(.86+.28*r.z)*bright;
  float up=smoothstep(.45,.9,n.y),foot=1.-smoothstep(0.,.05+.17*min(S,1.3),h);
  alb*=mix(vec3(1.),vec3(.5,.45,.4),.8*foot);
  alb=mix(alb,vec3(.07,.078,.03),up*step(.5,r.y)*(.35+.4*forest)*(1.-snowCover)*smoothstep(.08,.4,S));
  alb=mix(alb,vec3(.17,.1,.045),max(smoothstep(.015,.12,skirt),.6*step(h,.02))*(1.-snowCover));
  // (what stands steep stays bare)
  float snow=snowCover*max(smoothstep(.58,.86,n.y+.4*(.5-cav)),smoothstep(.015,.12,skirt)),ao=mix(.45,1.,smoothstep(.1,.58,cav))*(1.-.35*foot);
  alb=mix(alb*(1.-.42*damp),vec3(.74,.78,.84),snow);
  return aerial(alb*(ambientLight(n,LUOGO)*mix(ao,1.,.7*snow)+keyLight*(sat(dot(n,sun))+.04)*surfaceLight(LUOGO,n)),LUOGO);
}`
const vertex=/*glsl*/`
attribute vec4 seat; // slope of the ground x,z; reach; brightness
uniform highp sampler2DArray sassiForm;
uniform mediump sampler2DArray sassiSkin;
uniform vec3 sassiEye,sassiBand;uniform float sassiVia; // where distances count from; from, to, 1 goes out over them, -1 comes in
uniform float sassiEnd,sassiRiver;
#ifdef VERTICI
uniform float damp;
#else
uniform float snowCover;uniform vec3 playerPos;
#endif
uniform int sassiStep;
#ifdef VERTICI
varying vec3 vCol;
#endif
#ifndef OMBRA
varying vec3 P,vL;
varying vec4 vO; // the wedge: its slope x,z, how far out on it; snow lying here
varying vec3 vUv; // z: height over the ground
varying float vNew;
flat varying vec3 vA,vB,vC;
flat varying vec4 vI; // shape, size, a number of its own, brightness
flat varying vec2 vW; // in a wall: half the length of a coping stone, or how far in front the face stands (mortar: minus)
varying vec3 vN;varying float vLivello;
#endif
mat3 M;vec3 q0,sc,relief;float S,shape,own,lontana=1.;vec2 fall; // lontana: how far a coping stone wears its own lid of snow: near by one cover lies over them all (conci.js, coltre)
uniform sampler2D soilMap;uniform vec4 soilFrame;uniform float soilBase;
// Near the car the ground is known as it is drawn (soil-view.js): height, how far that counts.
vec2 drawn(vec2 p){
  vec2 o=p-playerPos.xz;float z=1.-smoothstep(324.,691.,dot(o,o));if(z<=0.)return vec2(0.);
  vec2 b=textureLod(soilMap,(p*soilFrame.z-soilFrame.xy+.5)*soilFrame.w,0.).rg;
  return vec2(dot(b,vec2(510.,1.9921875))+soilBase,b.r+b.g>.004?z:0.);
}
#ifdef VERTICI
${colore}
#endif
// How high the ground is there, from the stone's origin: as planned, or as it is drawn where
// the two agree to a hand's width. (A stone on a ledge or on others has the drawn ground
// metres below it: that is not what it lies on.)
float sassiFloor(vec2 p,float gnd){
  float y=gnd-dot(fall,p);
  #ifndef LEGGERO
  vec2 d=drawn(q0.xz+p);float e=d.x-q0.y-y;y+=e*d.y*(1.-smoothstep(.07,.17,abs(e)));
  #endif
  return y;
}
${rich?`// A stone in a wall shows its face, the rest is in the mortar. The coarse meshes know eight points round the stone, at half its depth: here they stand
// round the face, four of them in its corners. A coping stone is a box: every third point of an edge goes into its middle, the three round a corner into the corner.
ivec2 posto(ivec2 g){
  if(shape<${WALL-.5})return g;
  vec2 e=vec2(g)/${(G/2).toFixed(1)}-1.,s=vec2(e.x<0.?-1.:1.,e.y<0.?-1.:1.);vec3 d=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y);if(d.y<0.)d.xz=(1.-abs(d.zx))*s;
  if(seat.x>0.){d=min(abs(d)*4.,vec3(1.))*sign(d);d.y*=.7;}else{d.y*=.9;d.z+=.5*(abs(d.x)+abs(d.y));}
  d/=abs(d.x)+abs(d.y)+abs(d.z);if(abs(d.z)>1e-5)s.y=d.z<0.?-1.:1.;if(d.y<0.)d.xz=(1.-abs(d.zx))*s;
  return ivec2(d.xz*${(G/2).toFixed(1)}+${(G/2+.5).toFixed(1)});
}
// No joint of rubble is straight: the wall is drawn a finger this way and that, all stones of a place together, so they still fit.
vec3 storto(vec3 w){
  vec3 x=normalize(vec3(M[2].z,1e-5,-M[2].x));
  return x*(.017*sin(dot(w,vec3(6.1,12.7,7.3)))+.008*sin(dot(w,vec3(-17.,9.,13.))))+vec3(0.,.012*sin(dot(w,vec3(9.7,5.1,-8.3)))+.007*sin(dot(w,vec3(15.,-7.,19.))),0.);
}`:'#define posto(g) (g)'}
vec3 set(vec4 A,vec2 uv,out vec4 wedge,out float over){
  vec3 p=M*A.xyz,no=textureLod(sassiSkin,vec3(uv,shape),${lite?'2.5':`shape>${WALL-.5}?3.5:4.8`}).xyz*2.-1.,w=normalize(M*(no/sc)+vec3(0.,1e-4,0.));
  relief=no;
  // (the stone goes into the ground as it is: what lies round it begins where its own side
  // meets the ground, and is never drawn down from it)
  float gnd=instanceMatrix[2].w-q0.y,h=p.y-sassiFloor(p.xz,gnd);
  // Snow lies a hand thick on what looks up, and hangs over a little.
  float lies=snowCover*smoothstep(.38,.84,w.y)*smoothstep(-.02,.1*S+.02,h)*lontana,deep=lies*min(.16,.28*S);
  p+=w*vec3(.4,1.,.4)*deep;h+=deep;
  wedge=vec4(0.,0.,0.,lies);
  float l=length(p.xz);vec2 o=p.xz/max(l,1e-4);
  // (snow lies all round; leaves and dirt the wind has brought to one side, on the other there is hardly any)
  float lump=.72+.3*sin(6.283*own+3.1*o.x+2.3*o.y)+.2*sin(40.*own+5.3*o.y-4.1*o.x);
  lump*=mix((.2+1.15*smoothstep(-.45,.85,dot(o,vec2(.62,.78))+.4*sin(23.*own)))*(1.-.95*smoothstep(.42,.6,length(fall))),1.,snowCover);
  float hill=1.-clamp(dot(o,fall),-.9,.75);
  float b=mix(min(.085,.085*S+.008),min(.13,.19*S+.015),snowCover)*lump*hill,W=b*mix(1.7,2.3,snowCover);
  float t=(b-h)/(b+.34*S);
  if(t>0.&&shape<${WALL-.5}&&seat.w>0.&&sassiRiver<.5){
    float far=1.15*sqrt(min(t,1.)),in_=max(0.,1.-far);
    p.xz+=o*W*far;
    h=b*pow(in_,1.7)-(.05*S+.02)*far*far-max(0.,t-1.)*S*.6;
    p.y=sassiFloor(p.xz,gnd)+h;
    wedge.xyz=vec3(o*1.7*b/W*pow(in_+.001,.7),far);
  }
  over=h;
  return p;
}
void main(){
  M=mat3(instanceMatrix);q0=instanceMatrix[3].xyz;
  shape=instanceMatrix[0].w-64.;S=instanceMatrix[1].w;own=instanceMatrix[3].w;
  bool wall=shape>${WALL-.5};fall=wall?vec2(0.):seat.xy;
  float range=length(sassiEye.xz-q0.xz),gone=smoothstep(sassiVia*seat.z,seat.z,range);
  float level=sassiBand.z==0.?1.:smoothstep(sassiBand.x,sassiBand.y,range);if(sassiBand.z>0.)level=1.-level;
  if(gone>.999||level<=0.){gl_Position=vec4(3.,3.,3.,1.);return;}
  if(wall&&seat.x>0.)lontana=smoothstep(${(COLTRE-20).toFixed(1)},${(COLTRE-4).toFixed(1)},range);
  sc=vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2]));
  #ifdef LONTANO
  // Far off a wall stone is a cut block: its face, the worn edges, the sides, no corner
  // quite where the plan has it. position: a corner, and how much of the edge is off.
  int block=int(shape+.5);
  #define E(x,y) texelFetch(sassiForm,ivec3(x,y,block),0).xyz
  vec3 lo=vec3(E(0,32).x,E(0,0).y,E(32,0).z),hi=vec3(E(64,32).x,E(32,32).y,E(32,64).z),half_=.5*(hi-lo),off=min(vec3(.45),vec3(.034,.03,.04)/(half_*sqrt(sc)));
  float corner=fract(own*(37.7+position.x*11.3+position.y*23.9));
  vec3 e=vec3(sign(position.xy)*(1.-off.xy*(2.-abs(position.xy)*1.)*step(abs(position.xy),vec2(1.5))),position.z>1.5?1.:position.z>.5?1.-off.z:-1.);
  e.xy*=1.-(wall&&seat.x==0.?.16:.05)*corner;
  vec3 L=.5*(lo+hi)+half_*e,p=M*L,at=q0+p;
  P=at;vL=L*sqrt(sc);vN=normal;vUv=vec3(.5,.5,p.y-(instanceMatrix[2].w-q0.y));vO=vec4(0.);vNew=0.;vLivello=level;
  vA=M[0];vB=M[1];vC=M[2];vI=vec4(shape,S,own,seat.w);vW=seat.xy;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(at-cameraPosition),1.);
  #else
  ivec2 g=ivec2(position.xy+.5),o=(g/sassiStep)&1,d=o*sassiStep;
  if(o.x+o.y==2&&(g.x<${G/2})==(g.y<${G/2}))d.y=-d.y;
  int layer=int(shape+.5);
  ivec2 ga=posto(g);vec4 A=texelFetch(sassiForm,ivec3(ga,layer),0);
  #define SKIN(A,g) ((vec2(g)*${((N-1)/G).toFixed(1)}+vec2(mod(floor(A.w*.5+.01),5.),floor(A.w*.1+.001))-1.5)/${N.toFixed(1)})
  vec2 uv=SKIN(A,ga);
  vec4 wedge;float over;vec3 p=set(A,uv,wedge,over),L=A.xyz;
  #if ${lite&&!rich?0:1}
  float go=smoothstep(.66*sassiEnd*S,.97*sassiEnd*S,range);
  if(go>0.&&o.x+o.y>0){
    ivec2 gb=posto(g-d),gc=posto(g+d);vec4 B=texelFetch(sassiForm,ivec3(gb,layer),0),C=texelFetch(sassiForm,ivec3(gc,layer),0),wb,wc;float hb,hc;
    vec2 ub=SKIN(B,gb),uc=SKIN(C,gc);
    vec3 b=set(B,ub,wb,hb),c=set(C,uc,wc,hc);
    p=mix(p,.5*(b+c),go);uv=mix(uv,.5*(ub+uc),go);L=mix(L,.5*(B.xyz+C.xyz),go);wedge=mix(wedge,.5*(wb+wc),go);over=mix(over,.5*(hb+hc),go);
  }
  relief=textureLod(sassiSkin,vec3(uv,shape),2.5).xyz*2.-1.;
  #endif
  vec3 luogo_=L*sqrt(sc);if(wall&&snowCover>.01)luogo_=(p*M)*inversesqrt(sc); // (where it is now, in the stone's own metres: what the snow lifts drew the scan out into threads)
  // out of reach it is smaller than two pixels: it sinks away in its place
  p*=1.-gone;p.y-=gone*.4*S;
  ${rich?'if(wall&&seat.x==0.)p+=storto(q0+p);':''}
  vec3 at=q0+p;
  #ifndef OMBRA
  vN=normalize(M*((relief+vec3(0.,1e-3,0.))/sc));vLivello=level;
  P=at;vL=luogo_;vUv=vec3(uv,over);vO=wedge;vNew=mod(floor(A.w+.5),2.);
  vA=M[0];vB=M[1];vC=M[2];vI=vec4(shape,S,own,abs(seat.w));vW=wall?seat.xy:vec2(seat.w<0.?-1.:0.,0.);if(seat.w<0.)vUv.z+=.12*S+.02;
  #ifdef VERTICI
  // a stone of a few pixels: its light once for every corner, the picture only writes it
  luogo=at;vCol=colore(vN,.5,vUv.z,wedge.z,abs(seat.w));
  #endif
  #endif
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(at-cameraPosition),1.);
  #endif
}`

// crystals to the metre: two to three millimetres in the gneiss, under two in the sandstone
const GRANA=PIETRA.kind==='sandstone'?640:PIETRA.kind==='granite'?430:360
const fragment=`#define GRANA ${GRANA.toFixed(1)}\n`+soilGLSL+alpineSurface+pietraGLSL+/*glsl*/`
uniform mediump sampler2DArray sassiSkin;
uniform highp sampler2DArray groundMap,groundNormal;
uniform float groundReady,groundGain[10],damp,sassiBed,sassiRiver;
varying vec3 P,vL,vUv;
varying vec4 vO;
varying float vNew,vLivello;
varying vec3 vN;
uniform vec3 sassiBand;
uniform vec2 canopySample;
uniform float trapasso;
flat varying vec3 vA,vB,vC;
flat varying vec4 vI;
flat varying vec2 vW;
#ifndef LEGGERO
// one side of the box around the stone: colour and height, and the bumps in the stone's own axes
void lato(int m,vec3 q,vec3 dx,vec3 dy,float layer,out vec4 c,out vec3 b){
  vec2 u=m==0?q.yz:m==1?q.zx:q.xy,ux=m==0?dx.yz:m==1?dx.zx:dx.xy,uy=m==0?dy.yz:m==1?dy.zx:dy.xy;
  c=textureGrad(groundMap,vec3(u,layer),ux,uy);
  vec2 n=textureGrad(groundNormal,vec3(u,layer),ux,uy).xy*2.-1.;
  b=m==0?vec3(0.,n):m==1?vec3(n.y,0.,n.x):vec3(n,0.);
}
#endif
// what lies on the stone is laid on from the side it looks to, so nothing is drawn out long
vec2 lay_,layx_,layy_;
void lay(vec3 P,vec3 n){
  vec3 a=abs(n)*vec3(1.,1.35,1.),dx=dFdx(P),dy=dFdy(P);
  if(a.y>max(a.x,a.z)){lay_=P.xz;layx_=dx.xz;layy_=dy.xz;}
  else if(a.x>a.z){lay_=P.zy;layx_=dx.zy;layy_=dy.zy;}
  else{lay_=P.xy;layx_=dx.xy;layy_=dy.xy;}
}
vec4 laid(float k,vec2 o,float layer){return textureGrad(groundMap,vec3(lay_*k+o,layer),layx_*k,layy_*k);}
void main(){
  // two levels of a wall change places dot by dot, the dots the crowns use (cambio.js)
  if(sassiBand.z!=0.&&vLivello<1.){float dot_=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+canopySample.x+trapasso);if(sassiBand.z>0.?dot_>=vLivello:dot_<1.-vLivello)discard;}
  float shape=vI.x,S=vI.y,id=vI.z,h=vUv.z;
  mat3 M=mat3(vA,vB,vC);
  vec3 sc=vec3(dot(vA,vA),dot(vB,vB),dot(vC,vC));
  vec3 ks=inversesqrt(sc);
  #ifdef LONTANO
  float cav=.5;vec3 nl=normalize(vN),n=normalize(M*(nl*ks));
  #else
  vec4 pm=texture(sassiSkin,vec3(vUv.xy,shape));
  vec3 no=normalize(pm.xyz*2.-1.+vec3(0.,1e-3,0.)),nl=normalize(no*ks),n=normalize(M*(nl*ks));
  float cav=pm.a;
  #endif
  if(passId>.5){
    vec3 c=mix(${v3(PIETRA.worn)}*(.6+.8*cav)*vI.w,vec3(.09,.09,.045),.4*forest*smoothstep(.55,.9,n.y)*(1.-snowCover));
    c=mix(c,vec3(.74,.78,.84),snowCover*smoothstep(.3,.6,n.y));
    c*=ambientLight(n,P)+keyLight*(sat(dot(n,sun))+.05)*surfaceLight(P,n);
    gl_FragColor=vec4(aerial(c,P),1.);
    return;
  }
  vec3 V=cameraPosition-P;float dist=length(V);V/=dist;
  #ifdef LONTANO
  vec3 ns=n;
  #else
  vec3 ns=normalize(M*((texture(sassiSkin,vec3(vUv.xy,shape),4.).xyz*2.-1.+vec3(0.,1e-3,0.))/sc));
  #endif
  #ifndef LEGGERO
  // near the car the ground is known as it is drawn, to the centimetre
  vec4 bed=groundContact(P);
  h=mix(h,bed.x,bed.w*sassiBed*step(vO.z,.02)*(1.-smoothstep(.1,.22,abs(bed.x-h))));
  #endif
  vec3 scan=vec3(1.),nr=n;float hi=.5;
  #if !defined(LEGGERO)&&!defined(LONTANO)
  // where the mesh and the picture of its normals disagree (a low corner), the mesh
  // says from which side the scan is laid on, or it would be drawn out into threads
  vec3 gn=normalize(cross(dFdx(vL),dFdy(vL)));gn*=dot(gn,nl)<0.?-1.:1.;gn=normalize(mix(gn,nl,smoothstep(.55,.85,dot(gn,nl))));
  float fine=1.-smoothstep(42.,64.,dist),k=mix(.6,.3,smoothstep(.15,.9,S));
  vec3 q=vL*k+fract(id*vec3(7.7,3.3,5.1))*3.,dx=dFdx(vL)*k,dy=dFdy(vL)*k;
  if(fine>.01&&groundReady>.5){
    vec3 a=abs(gn);
    int ma=a.x>a.y&&a.x>a.z?0:a.y>a.z?1:2,mi=a.x<a.y&&a.x<a.z?0:a.y<a.z?1:2;if(mi==ma)mi=(ma+1)%3;int me=3-ma-mi;
    float layer=fract(id*5.31)<.62?10.:11.;
    vec2 w=vec2(ma==0?a.x:ma==1?a.y:a.z,me==0?a.x:me==1?a.y:a.z);
    w=pow(max((w-.5773)/.4227,vec2(1e-3,0.)),vec2(.35));w/=w.x+w.y;
    vec4 c,c2;vec3 b,b2;
    lato(ma,q,dx,dy,layer,c,b);
    if(w.y>.02){lato(me,q,dx,dy,layer,c2,b2);c=mix(c,c2,w.y);b=mix(b,b2,w.y);}
    scan=mix(vec3(1.),c.rgb/max(textureLod(groundMap,vec3(.5,.5,layer),16.).rgb,vec3(.01)),fine);hi=mix(.5,c.a,fine);
    nr=normalize(M*((nl+b*.8*fine)*ks));
  }
  #endif
  vec2 u1=P.xz*.37+P.y*vec2(.21,-.13),u2=P.xz*1.7+P.y*vec2(1.1,-.9);
  if(shape>${WALL-.5}){vec3 a=abs(n*M)*ks;vec2 u=a.y>max(a.x,a.z)?vL.xz:a.x>a.z?vL.zy:vL.xy;u1=u*.41;u2=u*1.9;} // (a stone in a wall by its own metres: by the world's they ran down the face of some stretches in threads)
  vec4 cl=texture2D(fields,u1+id),fi=texture2D(fields,u2+id*3.);
  float cavity=sat(.5+(cav-.5)*1.5+(hi-.5)*.6);
  // In a wall: how deep in the joint between two stones (raked out a finger or two).
  bool wall=shape>${WALL-.5};float joint=0.;
  if(wall){joint=vW.x>0.?.85*smoothstep(vW.x-.03,vW.x-.004,abs(vL.x)):smoothstep(.006,.05,abs(vW.y)-vL.z);cavity*=1.-.6*joint;}
  bool mortar=wall&&vW.y<0.;
  vec3 alb=pietra(scan,P,n,id,cavity,0.)*vI.w;
  float old=1.-pietraSkin.x;
  // lime and sand, washed out by a hundred winters (between dark sandstone darker too, or a wall in the sun is a white net with holes)
  if(mortar){alb=vec3(${PIETRA.kind==='sandstone'?'.108,.1,.087':'.215,.2,.178'})*(.6+.7*cavity)*(.8+.4*cl.g)*(.85+.3*fi.r);old=0.;}
  #if !defined(LEGGERO)&&!defined(LONTANO)
  // Within a few steps the scan runs out: single minerals, two to five millimetres
  // (feldspar, quartz, black mica), and the crisp little discs of crust lichen.
  float close_=1.-smoothstep(2.2,6.5,dist);vec3 dLx=dFdx(vL),dLy=dFdy(vL);
  if(close_>.01&&!mortar){
    vec3 a=abs(gn);bool ay=a.y>max(a.x,a.z),ax=!ay&&a.x>a.z;vec2 u=(ay?vL.xz:ax?vL.zy:vL.xy)+id*17.3,ux=ay?dLx.xz:ax?dLx.zy:dLx.xy,uy=ay?dLy.xz:ax?dLy.zy:dLy.xy;
    const vec2 K2=vec2(9.1,-9.1);
    vec4 g1=textureGrad(fields,u*3.7,ux*3.7,uy*3.7),g2=textureGrad(fields,u.yx*K2+.37,ux.yx*K2,uy.yx*K2);
    float gr=${PIETRA.kind==='sandstone'?'.35':'1.'}*close_;
    // a mosaic of crystals, each its own mineral, as long as a crystal is wider than a pixel
    float px=length(max(abs(dLx),abs(dLy))),grain=1.-smoothstep(.25,.8,px*GRANA);
    if(grain>.02){
      vec2 uu=u*GRANA+1.3*(g1.rg-.5),i0=floor(uu),f0=uu-i0,w0=i0;float b0=9.;
      for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 e=vec2(x,y),c0=i0+e,d0=e+vec2(hash21(c0),hash21(c0+71.3))-f0;float q0=dot(d0,d0);if(q0<b0){b0=q0;w0=c0;}}
      float mineral=hash21(w0+3.7)+.35*(g1.b-.5),tone=hash21(w0+9.1);
      vec3 cr=mineral<.15?vec3(.5,.5,.52):mineral<.46?vec3(.88,.91,.95)*(.9+.2*tone):vec3(1.16,1.11,1.06)*(.88+.24*tone);
      alb*=mix(vec3(1.),cr,grain*gr);
      nr=normalize(nr+grain*gr*.34*(vec3(tone,hash21(w0+5.3),hash21(w0+7.9))-.5));
    }
    // discs: one possible lichen per cell of four centimetres, most of them small, none
    // a circle, cracked into fields, paler where it grows
    vec2 cu=u*24.,ci=floor(cu),cf=cu-ci-.5;float hc=hash21(ci+floor(id*91.)),rr=mix(.07,.44,pow(fract(hc*7.7),2.4)),rd=length(cf-(.5-rr)*(vec2(fract(hc*13.1),fract(hc*31.7))*2.-1.)+rr*.5*(vec2(g2.g,g2.b)-.5))+rr*(.9*(g1.g-.5)+.7*(g2.a-.5));
    vec4 g3=textureGrad(fields,u*21.+id,ux*21.,uy*21.);
    float disc=(1.-smoothstep(rr*.86,rr,rd))*(1.-.55*smoothstep(.55,.66,g3.g))*step(.8-.35*old,hc)*smoothstep(-.3,.4,n.y+.4*(cl.g-.3))*step(.3,cavity);
    float ring=smoothstep(rr*.35,rr*.85,rd);
    // grey-green mostly, one in six yellow
    vec3 lic=fract(hc*57.3)<.16?mix(vec3(.33,.26,.05),vec3(.45,.37,.09),ring):mix(vec3(.3,.315,.26),vec3(.44,.45,.38),ring);
    alb=mix(alb,lic*(.62+.76*g3.r)*(.85+.3*fract(hc*91.7)),disc*close_*.85);
  }
  #endif
  // a face that broke lately is paler and clean
  alb*=1.+.22*vNew*(1.-old);
  if(wall){
    // a century of road spray low down, and lime that the rain has washed out of the joints
    float along=dot(P.xz,normalize(vA.xz+vec2(1e-5)));
    alb*=mix(.7,1.,smoothstep(-.05,.5,h+.25*(cl.b-.5)));
    float lime=smoothstep(.61,.72,texture2D(fields,vec2(along*.37+id*.02,P.y*.045)).g)*smoothstep(.35,.62,texture2D(fields,vec2(along*2.1,P.y*.21)).r);
    alb=mix(alb,vec3(.46,.44,.4)*(.75+.5*cavity),.5*lime*step(vW.x,0.));
  }
  float alpine=highPass(P),alti=0.;
  ${real?.treeline?`alti=${altiGLSL('P.y')};`:''}
  // Foot: splashed dark by the rain, then soil and litter that lie against it.
  float foot=1.-smoothstep(0.,1.,h/(.05+.17*min(S,1.3))+.7*(cl.b-.5)+.3*(fi.r-.5));
  alb*=mix(vec3(1.),vec3(.5,.45,.4),.8*foot);
  // Moss: on old shoulders, in hollows and near the damp ground; cushions, not paint.
  // (every second stone has none; those that fell lately, on top of a heap, hardly any)
  float loose_=wall?0.:step(vW.x,-.5),grown=wall?.18:(.1+1.15*smoothstep(.38,.8,fract(id*9.7)))*(1.-.75*loose_)*mix(.45,1.,smoothstep(.08,.4,S));
  float m0=(.13+.36*forest)*smoothstep(-.15,.8,ns.y)*grown+.22*foot+.45*(.5-cav)+.12*old-.2*vNew+(wall?.2*joint*(1.-smoothstep(.1,.6,h))+.22*smoothstep(.1,.8,-ns.z)+.24*(1.-smoothstep(0.,.3,h))-.2:0.);
  m0*=(1.-.85*alpine)*(1.-.9*alti)*(1.-.7*snowCover);
  float moss=smoothstep(0.,.2,m0+.85*(cl.a-.5)+.35*(fi.g-.5)-.36)*(1.-.8*sassiRiver);
  float ring_=sassiRiver*(1.-smoothstep(.02,.1+.3*min(S,1.),h-.06*(cl.g-.5)));alb*=1.-.5*ring_;
  float rough=.82;
  vec3 gw=normalize(cross(dFdx(P),dFdy(P)));lay(P,abs(dot(gw,ns))<.6?gw:ns);
  if(moss>.004){
    vec4 mf=groundReady>.5?laid(.62,vec2(id*3.),3.):vec4(.1);
    float ml=dot(mf.rgb,vec3(.3,.59,.11));
    moss=smoothstep(.1,.5,moss*(.45+mf.a));
    alb=mix(alb,mix(vec3(.036,.042,.015),vec3(.12,.128,.046),smoothstep(.06,.34,ml))*(.5+.9*mf.a),moss);
    nr=normalize(mix(nr,normalize(ns+.5*(vec3(cl.r,fi.g,fi.b)-.5)),.65*moss));
  }
  // Leaves and needles: in hollows and on level tops, and in the wedge around the foot.
  float hollow=smoothstep(.62,.3,cav),rest=smoothstep(.6,.86,ns.y)*(.35+.65*hollow)*(.3+.7*forest)*(1.-snowCover)*(1.-alti)*(wall?.5:smoothstep(.12,.5,S)*(1.-.8*loose_))*(1.-.85*sassiRiver);
  float in_=smoothstep(.004,.07,vO.z+.03*(fi.b-.5)),line=(.012+.045*min(S,1.2))*(.2+1.6*cl.r+.8*(fi.a-.5));
  float lit=max(max(in_,(1.-smoothstep(.6,1.1,h/line))*(1.-sassiRiver)),step(.66,rest*(.55+.9*cl.g)+.35*(fi.b-.5)));
  #ifndef LEGGERO
  if(lit>.003&&groundReady>.5){
    vec4 lc=laid(.5,vec2(0.),0.),ld=laid(.62,vec2(.3),2.);
    float leafy=smoothstep(.3,.6,forest*.75+.6*(cl.g-.5)+.15);
    vec3 duff=mix(ld.rgb*groundGain[2],mix(vec3(dot(lc.rgb,vec3(.3,.59,.11))),lc.rgb,.7)*vec3(.9,.84,.76)*groundGain[0],leafy);float up=mix(ld.a,lc.a,leafy); // (a third less orange, as on the ground beside it, lieve.js)
    lit=smoothstep(.35,.62,lit*(.6+.75*up));
    alb=mix(alb,duff*(.62+.4*up),lit);
    nr=normalize(mix(nr,normalize(vec3(vO.x,1.,vO.y)+.5*(vec3(up,0.,fi.r)-.5)),.75*lit));
  }
  #else
  alb=mix(alb,vec3(.2,.12,.055),.8*lit);
  #endif
  // Snow: pillows where the mesh has raised them, the bank around the foot, and dust in the hollows.
  float lum=dot(alb,vec3(.3,.59,.11)),dust=snowCover*smoothstep(.2,.5,n.y+.3*(cl.a-.5)+.5*(.5-cav));
  float snow=max(max(snowField(P,n,alpine,lum+.4,.054,.6*cl.a+.4*lum),dust),snowCover*max(smoothstep(.35,.6,vO.w+.25*(fi.r-.5)),in_));
  vec3 bank=normalize(vec3(vO.x,1.,vO.y));
  nr=normalize(mix(nr,mix(ns,bank,in_),.85*snow));
  n=normalize(mix(n,mix(ns,bank,in_),max(snow,.7*in_)));
  float ao=mix(.4,1.,smoothstep(.1,.58,cavity))*(1.-.5*(1.-smoothstep(0.,.45*S+.07,h))*(.72-.4*n.y));
  ao=mix(ao,max(ao,.8),snow)*(1.-.78*joint);
  // (one look at the shadow maps for both, the stone and the snow on it)
  float shade=surfaceLight(P+n*(.02+.04*(1.-dot(n,sun))),n);
  vec3 col=mix(alb*(1.-.263*snow),firn(.45+.3*fi.r,shade),snow);
  // Rain: a film of water stands on what looks up, a side has only what runs down it, and
  // under a coping stone or a ledge the rock stays half dry. (As dark and as bright as the
  // cliffs beside it, strapiombo.js.)
  float rain=damp*(1.-snow),open=smoothstep(-.75,.4,ns.y+.35*(cl.r-.5)),film=rain*smoothstep(.22,.8,ns.y)*(1.-.75*moss)*(1.-.7*lit)*smoothstep(.2,.55,cl.g+.45*(1.-cavity));
  ${gronda(WALL,HEIGHT)}
  float wet=sat(rain*(.75-.35*moss)*mix(.45,1.,open)+(.35*foot+.8*ring_)*(1.-snow)+colato);
  col*=mix(vec3(1.),vec3(.47,.465,.455),max(rain*(1.-.4*moss)*mix(.45,1.,open),.9*colato));
  float sh=shade*mix(.5,1.,smoothstep(.06,.4,cavity))*(1.-.5*joint)*(1.-.7*sotto_);ao*=1.-.55*sotto_;
  float diff=sat(dot(nr,sun))*smoothstep(-.216,.056,dot(n,sun)),r=mix(rough,.24,wet*.8);
  float spec=pow(sat(dot(nr,safeNorm(sun+V))),mix(60.,8.,r));
  col*=ambientLight(nr,P)*ao+keyLight*(diff+.05*ao)*sh;
  col+=keyLight*spec*sh*(.035+.5*wet)*(1.-r*.8)*(1.-.844*snow);
  if(rain>.02&&dist<160.){
    vec3 R=reflect(-V,normalize(mix(nr,ns,.75*film)));
    col+=ambientLight(normalize(vec3(R.x,abs(R.y)+.1,R.z)),P)*(.028+.26*pow(1.-sat(dot(V,ns)),5.))*rain*(.12+.88*film)*(.45+.8*smoothstep(.35,.7,cl.r*.5+fi.g*.5))*ao;
  }
  gl_FragColor=vec4(aerial(col,P),1.);
}`

// The bank of earth and leaves in the angle between a wall and the road.
const bankVertex=/*glsl*/`
attribute vec4 bank; // height over the ground, how far out, normal x,z
uniform float snowCover;
varying vec3 P;varying vec4 vB;
void main(){
  P=position;vB=bank;
  if(bank.y>1.5){float via=smoothstep(46.,62.,distance(P.xz,cameraPosition.xz));P.y-=max(0.,bank.x)*(1.-snowCover*(1.-via))+.05*step(.99,via);} // (far off every stone wears its own)
  else P.y+=snowCover*.1*(1.-bank.y*bank.y);
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const bankFragment=soilGLSL+alpineSurface+luceGLSL+faldeGLSL+/*glsl*/`
uniform highp sampler2DArray groundMap;
uniform float groundReady,groundGain[10],damp;
varying vec3 P;varying vec4 vB;
void main(){
  vec3 V=cameraPosition-P;float dist=length(V);V/=dist;
  if(vB.y>1.5){
    // The snow on the coping: the edge crumbles, the wind has laid thin layers on top, crumbs and small hollows on its flank.
    vec3 n=normalize(vec3(vB.z,sqrt(max(.01,1.-dot(vB.zw,vB.zw))),vB.w));vec2 q=P.xz-1.2*n.xz*vB.x; // (the flank laid out flat: by its height above the sea the grain ran down it in threads)
    vec4 g=texture2D(fields,q*1.9),f=texture2D(fields,q*6.7+.3);
    // Its lower rim has crumbled away, and where it lies thin the stone looks through in patches. (Without that the rim was cut with a knife, and a thin
    // place ended in long straight points, where the smooth cover sank into the stone.)
    if(vB.x<.07*(.35*f.g+.65*g.r)-.066||(vB.y-2.)*.25<.09*(.55*g.g+.45*f.r)-.014)discard;
    float su=smoothstep(.72,.95,n.y),near_=1.-smoothstep(12.,45.,dist),orlo=1.-smoothstep(-.012,.045,vB.x);
    vec2 rel=((g.rb-.5)*mix(.3,.24,su)+(f.rb-.5)*mix(.03,.15,su)*near_+(textureLod(fields,P.xz*vec2(.42,.17)+.6,2.).rb-.5)*.3*su)*(1.-smoothstep(30.,62.,dist));
    vec3 col=neveLuce(P,normalize(n+vec3(rel.x,(1.-su)*.16*(g.g-.5),rel.y)),surfaceLight(P+n*.05,n),mix(1.,.6,orlo))*(.93+.14*f.r*near_);
    // (lumps and hollows of the flank; in the shade there is nothing else to show them)
    col*=mix(1.,.62+.76*(.55*g.b+.45*f.g),(1.-su)*(.35+.65*near_));
    gl_FragColor=vec4(aerial(col,P),1.);return;
  }
  vec4 cl=texture2D(fields,P.xz*.31),fi=texture2D(fields,P.xz*2.3),a=vec4(.1,.06,.03,.5),b=vec4(.1,.08,.06,.5);
  if(groundReady>.5){a=texture(groundMap,vec3(P.xz*.5,0.));a.rgb=mix(vec3(dot(a.rgb,vec3(.3,.59,.11))),a.rgb,.7)*vec3(.9,.84,.76)*groundGain[0];b=texture(groundMap,vec3(P.xz*.62+.3,2.));b.rgb*=groundGain[2];}
  float leafy=smoothstep(.36,.62,cl.g+.22*(forest-.5)+.2*(fi.g-.5)),up=mix(b.a,a.a,leafy);
  // it frays out towards the road, the low spots first, and dissolves with distance
  if(.62*up+.55*fi.r<max(1.7*(vB.y-.28)*(1.-.5*snowCover),1.3*smoothstep(44.,64.,dist)))discard;
  vec3 n=normalize(vec3(vB.z,1.,vB.w)),nr=normalize(n+.55*vec3(fi.g-.5,0.,fi.b-.5)+.3*vec3(cl.r-.5,0.,cl.b-.5));
  float ao=mix(.42,1.,smoothstep(0.,.55,vB.y))*(.55+.45*up);
  vec3 alb=mix(b.rgb,a.rgb,leafy)*mix(.62,1.,smoothstep(.1,.6,vB.y))*(1.-.4*damp);
  float sh=surfaceLight(P+n*.03,n),snow=snowCover*smoothstep(.1,.5,.7*n.y+.6*(cl.a-.3)+.3*fi.r);
  vec3 col=alb*(ambientLight(nr,P)*ao+keyLight*sat(dot(nr,sun))*sh*mix(ao,1.,.5));
  if(snow>.01){
    // The snow of the road, blown against the stones (neve.js): thin layers of the wind, its light. (It had the old firn of the summits, smooth and
    // golden in the sun: a strip of sand between the road's snow and the wall.)
    vec2 verso=sun.xz*inversesqrt(max(dot(sun.xz,sun.xz),1e-6)),rel=(falde(P.xz,verso,.7*length(abs(dFdx(P.xz))+abs(dFdy(P.xz))))+(cl.rb-.5)*.3)*(1.-smoothstep(20.,60.,dist));
    col=mix(col,neveLit(P,normalize(n+vec3(rel.x,0.,rel.y)),sh,mix(ao,1.,.55),0.,vec2(dot(rel,vec2(-verso.y,verso.x)),-dot(rel,verso)))*(.93+.14*fi.r),snow);
  }
  gl_FragColor=vec4(aerial(col,P),1.);
}`

// The block a wall stone is from far away: four corners of the face, four behind the
// worn edge, then the four sides. position: x,y = +-1 (+-2: the edge is off), z 2 face, 1 behind the edge, 0 back.
function blocchi(seat){
  const p=[],n=[],ix=[],put=(x,y,z,a,b,c)=>{p.push(x,y,z);n.push(a,b,c)},C=[[-1,-1],[1,-1],[1,1],[-1,1]]
  for(const [x,y] of C)put(x,y,2,0,0,1)
  for(const [x,y] of C)put(2*x,2*y,1,x*.6,y*.6,.53)
  ix.push(0,1,2,0,2,3);for(let i=0;i<4;i++){const j=(i+1)%4;ix.push(i,4+i,4+j,i,4+j,j)}
  for(let i=0;i<4;i++){const [a,b]=C[i],[c,d]=C[(i+1)%4],k=p.length/3,u=(a+c)/2,v=(b+d)/2;for(const [x,y,z] of [[a,b,1],[a,b,0],[c,d,0],[c,d,1]])put(2*x,2*y,z,u,v,.12);ix.push(k,k+1,k+2,k,k+2,k+3)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('seat',seat);g.setIndex(ix);g.boundingSphere=new T.Sphere(new T.Vector3(),1e6);return g
}

// The same stones for weak machines. Near: one look at the stone's own picture and one at
// the scan of the rock, for the two dozen that look largest. From the fourth mesh on the
// light is worked out at the corners.
const poco=/*glsl*/`
uniform mediump sampler2DArray sassiSkin;
uniform highp sampler2DArray groundMap;
uniform float groundReady,damp;
varying vec3 P,vL,vUv;
varying vec4 vO;
varying float vNew,vLivello;
varying vec3 vN;
flat varying vec3 vA,vB,vC;
flat varying vec4 vI;
flat varying vec2 vW;
float own,S;
${colore}
void main(){
  own=vI.z;S=vI.y;float cav=.5,g=1.;vec3 n=normalize(vN);
  if(passId<.5){
    vec4 pm=texture(sassiSkin,vec3(vUv.xy,vI.x));
    n=normalize(mat3(vA,vB,vC)*((pm.xyz*2.-1.+vec3(0.,1e-3,0.))/vec3(dot(vA,vA),dot(vB,vB),dot(vC,vC))));cav=pm.a;
    if(groundReady>.5){vec3 a=abs(n);g=clamp(dot(texture(groundMap,vec3((a.y>max(a.x,a.z)?P.xz:a.x>a.z?P.zy:P.xy)*.45+own,10.)).rgb,vec3(.3,.59,.11))/${rockMean[0].toFixed(3)},.35,1.9);}
  }
  gl_FragColor=vec4(colore(n,cav,vUv.z,vO.z,vI.w*g),1.);
}`
// (?sassi=2: the light of the small ones at their corners, as it was, with a second program for the same stones)
const due=/[?&]sassi=2/.test(globalThis.location?.search??'')
// (the light of light.js, asked at a corner: there is no pixel there)
const corners=common.replaceAll('gl_FragCoord','vec4(.5,.5,0.,.02)')

export class Sassi{
  constructor(shared){
    this.root=new T.Group();this.root.name='Sassi • loose stones'
    this.ready=false;this.meshes=[];this.lods=[];this.edge=120;this.shared=shared
    if(typeof document==='undefined'||typeof fetch!=='function')return
    groundUniforms(shared)
    attese++;shapes().then(q=>{this.quarry=q;this.build(q);if(!this.everywhere&&(!lite||rich)&&bins().length){this.muro=new Muro(shared,q);this.root.add(this.muro.root)}this.ready=true;this.onReady?.()}).catch(e=>console.warn('sassi',String(e))).then(()=>{attese--})
  }
  build({skin,body},caps=CAPS.map(c=>this.everywhere?c*.35:c),far=-1){
    for(let i=0;i<caps.length;i++){
      // (a list of the parapets: [mesh, so many stones, which part of it])
      const [l,cap,parte]=caps[i].length?caps[i]:[min(i,LEVELS-1),max(1,floor(caps[i]))],place=new T.InstancedBufferAttribute(new Float32Array(cap*16),16),seat=new T.InstancedBufferAttribute(new Float32Array(cap*4),4)
      place.setUsage(T.DynamicDrawUsage);seat.setUsage(T.DynamicDrawUsage)
      const shape=i=>{if(i===far)return blocchi(seat);const g=new T.BufferGeometry();g.setAttribute('position',(level(i),rows));g.setAttribute('seat',seat);g.setIndex(parte===2?cassa():parte?fronte(i):level(i));g.boundingSphere=new T.Sphere(new T.Vector3(),1e6);return g}
      const last=i===far,full=last?shape(far):shape(l),rough=last?full:shape(min(LEVELS-1,l+1))
      const uniforms={...this.shared,sassiForm:{value:body},sassiSkin:{value:skin},sassiStep:{value:1<<l},sassiBed:{value:1},sassiRiver:{value:this.everywhere?1:0},sassiEnd:{value:l<LEVELS-1?1:1e6},sassiVia:{value:parte===undefined?.84:.95},sassiEye:this.everywhere?this.shared.eyePos??this.shared.playerPos:this.eye??this.shared.playerPos,sassiBand:{value:new T.Vector3()},trapasso}
      const mat=new T.ShaderMaterial(lite?{name:'Sassi • light',uniforms,vertexShader:l>2&&due?corners+'#define VERTICI 1\n#define LUOGO luogo\nvec3 luogo;\n'+vertex:leggero+vertex,fragmentShader:l>2&&due?'varying vec3 vCol;void main(){gl_FragColor=vec4(vCol,1.);}':rich?common+sassiRicca(WALL,HEIGHT):common+'#define LUOGO P\n'+poco}:{name:'Sassi',uniforms,vertexShader:leggero+(last?'#define LONTANO 1\n':'')+vertex,fragmentShader:common+(last?'#define LONTANO 1\n':'')+fragment})
      const cast=new T.ShaderMaterial({name:'Sassi • shadow',uniforms,vertexShader:leggero+'#define OMBRA 1\n'+vertex,fragmentShader:'void main(){}',colorWrite:false,side:T.DoubleSide})
      // (the shadow passes draw everything with the wood's material: not these)
      cast.allowOverride=false
      const [m,s]=[mat,cast].map((x,i)=>{
        const o=new T.InstancedMesh(i&&!last?rough:full,last?mat:x,1)
        o.instanceMatrix=place;o.count=0;o.visible=false;o.frustumCulled=false;o.matrixAutoUpdate=o.matrixWorldAutoUpdate=false
        o.boundingSphere=new T.Sphere(new T.Vector3(),1e6);o.name=`Sassi • ${i?'shadow':'level'} ${l}`;o.layers.set(3)
        o.renderOrder=.01*i+.001*l // the near ones first: they hide the far ones
        this.root.add(o);this.meshes.push(o);return o
      })
      this.lods.push({m,s,full,rough,place,seat,cap,n:0,end:uniforms.sassiEnd,band:uniforms.sassiBand.value})
    }
  }
  begin(edge){
    if(!this.ready)return
    this.edge=edge
    // the preset's reach for stones stands for what the machine can draw
    if(!this.everywhere)quality=min(1,edge/479)
    this.guard=this.everywhere?13:8;this.wish=[]
    this.lods.forEach((o,l)=>{o.n=0;if(l<LEVELS-1)o.end.value=NEAREST*resa()*(1<<l)})
    this.from=this.lods[0].m.material.uniforms.sassiEye.value
    // small stones a weaker machine leaves out, those first that nothing lies on
    this.keep=floor(16*min(1,.3+.75*quality)-.01)
  }
  // A stretch is piled up once, beside the display thread, when it comes into reach.
  pile(e){
    const wait=this.waiting??=new Map();for(const w of wait.values())if(w[0]===e)return
    // (gathered again at once only if it lies near or nobody is moving: else the drive does that)
    const lay=(k,done)=>{const [raw,x,z]=wait.get(k)??[];wait.delete(k);if(!raw)return;raw.set(done);const p=this.from;if(hypot(raw[12]-p.x,raw[14]-p.z)<200||hypot(x-p.x,z-p.z)<.3)this.onReady?.()}
    if(this.mason===undefined)try{
      const w=this.mason=new WorkerModule.default({name:'mason'}),{of,pose,form}=this.quarry
      w.onmessage=({data})=>lay(data.k,data.e)
      w.onerror=()=>{this.mason=null;w.terminate();for(const [k,[raw]] of [...wait]){assesta(raw,this.quarry);lay(k,raw)}}
      w.postMessage({quarry:{of,pose,form}})
    }catch{this.mason=null}
    const k=this.piles=(this.piles??0)+1;wait.set(k,[e,this.from.x,this.from.z])
    if(this.mason)this.mason.postMessage({k,e});else{assesta(e,this.quarry);lay(k,e)}
  }
  // false: not ready, the caller draws its stand-in
  take(e,o,id){
    if(!this.ready)return false
    if(e[o+3]<60){
      if(e[o+3]>6){
        // (until a stretch is piled up its stones are not drawn: that is far ahead)
        this.pile(e);return true
      }else if(!this.everywhere&&nearBuilding(e[o+12],e[o+14]))return true
      else posa(e,o,id,this.quarry)
    }
    const bright=e[o+16],many=floor(abs(bright)/4);if(many>this.keep)return true
    const s=e[o+7],reach=min(this.edge,lite&&!rich&&s<.4&&!this.everywhere?25:s*SEEN*quality+6),range=hypot(e[o+12]-this.from.x,e[o+14]-this.from.z)
    if(range>reach+this.guard)return true
    if(lite){this.wish.push([range/s,e,o,reach,bright<0?bright+4*many:bright-4*many]);return true}
    const near=max(0,range-this.guard)/(s*NEAREST*quality)
    let l=s>.45?0:s>.17?1:s>.06?2:3
    while(l<LEVELS-1&&near>=1<<l)l++
    while(l<LEVELS&&this.lods[l].n>=this.lods[l].cap)l++
    if(l>=LEVELS)return true
    const d=this.lods[l],a=d.place.array,b=d.seat.array,p=16*d.n,q=4*d.n++
    for(let i=0;i<16;i++)a[p+i]=e[o+i]
    b[q]=e[o+17];b[q+1]=e[o+18];b[q+2]=reach;b[q+3]=bright<0?bright+4*many:bright-4*many
    return true
  }
  // What has broken off a stone lies round it: splinters from the size of a nut to that of a fist, half sunk in, more of them on the lower side.
  briciole(e,o){
    const all=this.scaglie??=new WeakMap();let of=all.get(e);if(!of)all.set(e,of=new Map());let c=of.get(o);if(c&&c.x===e[o+12]&&c.z===e[o+14])return c
    const s=e[o+7],fx=e[o+17],fz=e[o+18],ny=1/hypot(1,fx,fz),n=min(11,3+floor(9*s)),J=k=>{const v=Math.sin(e[o+15]*917.3+e[o+12]*3.1+k*78.233)*43758.5453;return v-floor(v)}
    c=new Float32Array(20*n)
    for(let i=0,p=0;i<n;i++,p+=20){
      const a=6.2832*J(i),r=s*(.9+.75*J(i+40)**2)+.02,x=Math.cos(a)*r+.5*fx*s*J(i+60),z=Math.sin(a)*r+.5*fz*s*J(i+60),t=.011+.05*J(i+80)**2.4*min(1,2.2*s)
      c[p]=t;c[p+1]=c[p+2]=0;c[p+3]=seatOf(J(i+100)<.62?3:J(i+100)<.85?1:4,fx*ny);c[p+7]=fz*ny;c[p+11]=e[o+11]-fx*x-fz*z;c[p+12]=e[o+12]+x;c[p+13]=c[p+11];c[p+14]=e[o+14]+z
      posa(c,p,0,this.quarry);c[p+16]=.8+.45*J(i+120)
    }
    c.x=e[o+12];c.z=e[o+14];of.set(o,c);return c
  }
  // (a strong Mac: between two surveys the stones are the same, only their distances have changed)
  rinnova(){
    const p=this.from,w=this.dove;if(!p||!w||!this.wish?.length||hypot(p.x-w.x,p.z-w.z)<PASSO)return
    for(const q of this.wish){const e=q[1],o=q[2];q[0]=hypot(e[o+12]-p.x,e[o+14]-p.z)/e[o+7]}
    for(const d of this.lods)d.n=0
    this.end()
  }
  end(){
    // Weak machines have few places (CAPS): the largest on the screen take the best ones,
    // the smallest go without.
    if(lite&&this.ready){
      if(rich)(this.dove??={x:0,z:0}).x=this.from.x,this.dove.z=this.from.z
      this.wish.sort((a,b)=>a[0]-b[0]);let l=2,left=this.everywhere?WET:WEAK-wet
      for(const [key,e,o,reach,bright] of this.wish){
        // (a strong Mac has places for all of them: the distance alone decides there, as in the full game, and a stone gets a coarser mesh when its corners have slid onto it.
        // By its place in the line a stone changed in one picture whenever another one came near)
        if(rich){const s=e[o+7],near=max(0,key*s-AGIO)/(s*NEAREST*resa());l=s>.3?1:s>.09?2:3;while(l<LEVELS-1&&near>=1<<l)l++}
        while(l<LEVELS&&this.lods[l].n>=this.lods[l].cap)l++;if(l>=LEVELS||left<8192>>2*l){if(rich)continue;break}
        left-=8192>>2*l
        const d=this.lods[l],p=16*d.n,q=4*d.n++,b=d.seat.array;for(let i=0;i<16;i++)d.place.array[p+i]=e[o+i]
        b[q]=e[o+17];b[q+1]=e[o+18];b[q+2]=reach;b[q+3]=bright
      }
      if(this.everywhere)wet=WET-left
      else if(rich){
        const d=this.lods[LEVELS-1],a=d.place.array,b=d.seat.array
        for(const [key,e,o,,bright] of this.wish){
          const s=e[o+7],range=key*s;if(s<.13||s>2.4||range>27||bright<0)continue
          const c=this.briciole(e,o);for(let i=0;i<c.length&&d.n<d.cap;i+=20){const p=16*d.n,q=4*d.n++;for(let k=0;k<16;k++)a[p+k]=c[i+k];b[q]=c[i+17];b[q+1]=c[i+18];b[q+2]=25;b[q+3]=c[i+16]}
        }
      }
    }
    for(const d of this.lods)upload(d)
  }
  // 0 main view, 1 road mirror (one mesh coarser), 2 cube map (none), 3 sun
  select(pass){
    if(rich&&pass===0)this.rinnova()
    this.muro?.select(pass)
    for(let l=0;l<this.lods.length;l++){
      const {m,s,full,rough,n}=this.lods[l]
      m.count=s.count=n
      m.geometry=pass===1?rough:full
      m.visible=n>0&&(pass===0||pass===1)
      s.visible=n>0&&pass===3&&!(lite&&!rich&&l>3)
    }
  }
}

// The parapets, stone by stone (conci.js). They stand in a line along the road, ten
// to a metre: bins of 8 m, made when they come into reach. The near ones are sorted
// into their meshes every 2.5 m, the long rest, all of the coarsest mesh, every 16 m.
const NEARBY=64,VISTA=214*WEIT,PRIMO=110*WEIT,SECONDO=330*WEIT
// How far a squared stone reaches on each side, not at its last corner but on the
// average of its lower spots: laid by that measure the stones of a wall touch here and
// there, as they do, and only their rounded corners leave the mortar bare. [low, high] along x, y, z; face: of the front half.
function squared(f,face){
  const box=[]
  for(let i=0;i<3;i++)box.push([-1,1].map(e=>{
    const a=(i+1)%3,b=(i+2)%3,big=[a,b].map(k=>{let m=0;for(let o=0;o<f.length;o+=4)m=max(m,abs(f[o+k]));return m}),best=new Float32Array(16).fill(-9)
    for(let o=0;o<f.length;o+=4){
      if(face&&i<2&&f[o+2]<0)continue
      const u=f[o+a]/big[0]*.62+.5,v=f[o+b]/big[1]*.62+.5;if(u<0||u>=1||v<0||v>=1)continue
      const k=floor(u*4)*4+floor(v*4);best[k]=max(best[k],e*f[o+i])
    }
    const l=[...best].filter(q=>q>-8).sort((p,q)=>p-q);l.length=max(1,Math.ceil(l.length*.65));return e*l.reduce((s,q)=>s+q,0)/l.length
  }))
  return box
}
export {vertex as sassiVertex,WALL}
class Muro{
  constructor(shared,quarry){
    this.root=new T.Group();this.root.name='Sassi • parapets';this.shared=shared
    this.meshes=[];this.lods=[];this.bins=new Map();this.at=null;this.far=null
    this.eye=shared.eyePos??shared.playerPos
    Sassi.prototype.build.call(this,quarry,...rich?[[[2,1100,1],[3,3400,1],[4,8200,1],[2,170],[3,420],[4,900,2]].map(([l,n,...parte])=>[l,WEIT<1?Math.ceil(.45*n):n,...parte])]:[[40,420,900,2600,1,7600],5])
    const {of,body}=quarry,form=body.image.data,V=(G+1)**2,box=k=>squared(form.subarray(4*V*k,4*V*(k+1)),k<of.coperta[0])
    // a shape for a cell so many times as wide as high: one of the four that fit it best
    const pick=kind=>{const [first,n]=of[kind],l=Array.from({length:n},(_,i)=>{const b=box(first+i);return [first+i,b,(b[0][1]-b[0][0])/(b[1][1]-b[1][0])]}),near=[1,1.4,2,2.8,4].map(a=>l.slice().sort((p,q)=>abs(Math.log(p[2]/a))-abs(Math.log(q[2]/a))).slice(0,min(n,4)))
      return kind==='coperta'?own=>l[min(n-1,floor(own*n))]:(own,a)=>{const c=near[a<1.2?0:a<1.7?1:a<2.4?2:a<3.4?3:4];return c[min(c.length-1,floor(own*c.length))]}}
    this.face=pick('concio');this.cope=pick('coperta')
    // the earth at its foot, one mesh, filled again with the bins
    const g=this.earth=new T.BufferGeometry(),many=44*165
    this.pos=new T.BufferAttribute(new Float32Array(3*many),3);this.bank=new T.BufferAttribute(new Float32Array(4*many),4);this.tri=new T.BufferAttribute(new Uint16Array(44*768),1)
    for(const a of [this.pos,this.bank,this.tri])a.setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',this.pos);g.setAttribute('bank',this.bank);g.setIndex(this.tri);g.boundingSphere=new T.Sphere(new T.Vector3(),1e6);g.setDrawRange(0,0)
    const m=this.dirt=new T.Mesh(g,new T.ShaderMaterial({name:'Sassi • earth',uniforms:shared,vertexShader:leggero+bankVertex,fragmentShader:common+bankFragment}))
    m.frustumCulled=false;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.layers.set(3);m.visible=false;m.name='Sassi • earth at the wall';this.root.add(m)
  }
  // The snow on the coping stones (conci.js), one mesh like the earth, made when the first of it falls: fine rows near by, a quarter of them from 44 m.
  neve(){
    const on=this.sotto?.length&&this.shared.snowCover?.value>.01;if(!on){if(this.cover)this.cover.geometry.setDrawRange(0,0);return}
    if(!this.cover){
      const g=new T.BufferGeometry(),n=36000,a=(l,k)=>new T.BufferAttribute(l,k).setUsage(T.DynamicDrawUsage)
      g.setAttribute('position',a(new Float32Array(3*n),3));g.setAttribute('bank',a(new Float32Array(4*n),4));g.setIndex(a(new Uint16Array(150000),1));g.boundingSphere=new T.Sphere(new T.Vector3(),1e6)
      const m=this.cover=new T.Mesh(g,this.dirt.material);m.frustumCulled=false;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.layers.set(3);m.name='Sassi • snow on the wall';this.root.add(m)
    }
    const g=this.cover.geometry,{position:p,bank:h}=g.attributes,x=g.index,e=this.eye.value;let v=0,t=0
    for(const [b,far] of this.sotto.map(b=>[b,hypot(b.x-e.x,b.z-e.z)]).sort((a,b)=>a[1]-b[1])){
      const c=b.snow===undefined?b.snow=coltre(b.k):b.snow;if(!c)continue
      const n=c.v.length/7,l=c.ix[far<(rich?48*WEIT:38)?0:far<(rich?90*WEIT:60)?1:2];if(v+n>p.count||t+l.length>x.count)break
      for(let i=0,o=0;i<n;i++,o+=7){for(let k=0;k<3;k++)p.array[3*(v+i)+k]=c.v[o+k];for(let k=0;k<4;k++)h.array[4*(v+i)+k]=c.v[o+3+k]}
      for(let i=0;i<l.length;i++)x.array[t+i]=l[i]+v
      v+=n;t+=l.length
    }
    g.setDrawRange(0,t);if(t)for(const [a,n] of [[p,3*v],[h,4*v],[x,t]]){a.clearUpdateRanges();a.addUpdateRange(0,n);a.needsUpdate=true}
  }
  bed(){
    let v=0,t=0
    for(const b of this.close){
      const f=b.foot===undefined?b.foot=piede(b.k):b.foot;if(!f)continue
      const n=f.v.length/8;if(v+n>this.pos.count||t+f.ix.length>this.tri.count)break
      for(let i=0;i<n;i++){const o=8*i;for(let k=0;k<3;k++)this.pos.array[3*(v+i)+k]=f.v[o+k];for(let k=0;k<4;k++)this.bank.array[4*(v+i)+k]=f.v[o+3+k]}
      for(let i=0;i<f.ix.length;i++)this.tri.array[t+i]=f.ix[i]+v
      v+=n;t+=f.ix.length
    }
    this.earth.setDrawRange(0,t);if(t)for(const [a,n] of [[this.pos,3*v],[this.bank,4*v],[this.tri,t]]){a.clearUpdateRanges();a.addUpdateRange(0,n);a.needsUpdate=true}
  }
  bin(k){let b=this.bins.get(k);if(b===undefined){b=conci(k,this.face,this.cope);if(b){let x=0,z=0;const n=b.length/20;for(let i=0;i<b.length;i+=20){x+=b[i+12]/n;z+=b[i+14]/n}b.x=x;b.z=z;b.k=k}this.bins.set(k,b)}return b}
  push(d,e,o,reach){
    if(d.n>=d.cap)return
    const a=d.place.array,b=d.seat.array,p=16*d.n,q=4*d.n++
    for(let i=0;i<16;i++)a[p+i]=e[o+i]
    b[q]=e[o+17];b[q+1]=e[o+18];b[q+2]=reach;b[q+3]=e[o+16]
  }
  // The light game on a strong Mac: real stones as far as one can tell them from the wall printed behind them (muretti.js); on the last metres they draw back into it.
  vicino(p){
    if(this.at&&hypot(p.x-this.at.x,p.z-this.at.z)<2.5)return
    this.at=(this.at??new T.Vector3()).copy(p);this.close=[];this.sotto=[];this.all??=bins();this.lods.forEach((d,l)=>{d.n=0;d.end.value=[PRIMO,SECONDO,1e6,PRIMO,1e6,1e6][l]}) // (a coping stone does not slide onto the fifth mesh: that one lacks the corners of its top, and the wall had teeth)
    for(const [k,x,z] of this.all){
      if(hypot(x-p.x,z-p.z)>VISTA+8)continue
      const b=this.bin(k);if(!b)continue
      if(hypot(x-p.x,z-p.z)<COLTRE){this.close.push(b);this.sotto.push(b)}
      for(let o=0;o<b.length;o+=20){
        // (3: the splinters in the gaps, as far as they are more than a few pixels. The rest: each stone ends at a place of its own, over the last quarter of the way.)
        const kind=b[o+19],away=hypot(b[o+12]-p.x,b[o+14]-p.z),far=kind===3?34*WEIT:VISTA*(1-.24*(b[o+15]*7.31%1));if(kind>3||away>far)continue
        // (PRIMO and SECONDO half widths, and the 2.5 m that the lists are old at the most: by then the corners have slid onto the coarser mesh. With 38 and 120
        // of them it happened 7 and 24 m from the eye, right beside the car)
        let l=(kind===1?3:0)+(away-3.2<PRIMO*b[o+7]?0:away-3.2<SECONDO*b[o+7]?1:2);while(l%3<2&&this.lods[l].n>=this.lods[l].cap)l++
        this.push(this.lods[l],b,o,far)
      }
    }
    for(const d of this.lods)upload(d)
    this.bed();this.neve()
  }
  update(){
    const w=this.shared.snowCover?.value>.01;if(w!==this.bianco){this.bianco=w;this.at=this.far=null}
    if(rich)return this.vicino(this.eye.value)
    const p=this.eye.value,reach=max(210,470*quality),near_=28+(NEARBY-28)*quality
    const moved=this.far?hypot(p.x-this.far.x,p.z-this.far.z):1e9
    if(moved<16&&this.q===quality&&hypot(p.x-this.at.x,p.z-this.at.z)<2.5)return
    if(moved>=16||this.q!==quality){
      // which bins are there at all: the whole road, by their middles (made once each)
      this.q=quality;this.far=(this.far??new T.Vector3()).copy(p)
      const d=this.lods[5];d.n=0;this.close=[];this.sotto=[]
      this.all??=bins()
      for(const [k,x,z] of this.all){
        const r=hypot(x-p.x,z-p.z);if(r>reach+24)continue
        const b=this.bin(k);if(!b)continue
        if(r<near_+22)this.close.push(b)
        if(r<84)this.sotto.push(b)
        if(r>near_*.72-22)for(let o=0;o<b.length;o+=20)if(b[o+19]<3)this.push(d,b,o,reach)
      }
      upload(d);this.bed();this.neve()
    }
    this.at=(this.at??new T.Vector3()).copy(p)
    for(let l=0;l<LEVELS-1;l++){const d=this.lods[l];d.n=0;d.end.value=l<LEVELS-2?NEAREST*.72*quality*(1<<l):1e6;d.band.set(near_*.72,near_,1)}
    this.lods[5].band.set(near_*.72,near_,-1)
    for(const b of this.close)for(let o=0;o<b.length;o+=20){
      if(b[o+19]>2&&hypot(b[o+12]-p.x,b[o+14]-p.z)>34*quality+6)continue
      const away=hypot(b[o+12]-p.x,b[o+14]-p.z),near=max(0,away-3.2)/(b[o+7]*NEAREST*.72*quality)
      // (the finest only for an eye that stands right before the wall, as in the photo mode)
      let l=away<3.4?0:1;while(l<LEVELS-2&&near>=1<<l)l++
      while(l<LEVELS-2&&this.lods[l].n>=this.lods[l].cap)l++
      this.push(this.lods[l],b,o,reach)
    }
    for(let l=0;l<LEVELS-1;l++)upload(this.lods[l])
  }
  select(pass){
    if(pass===0||!this.at)this.update()
    this.dirt.visible=pass===0&&this.earth.drawRange.count>0;if(this.cover)this.cover.visible=pass===0&&this.cover.geometry.drawRange.count>0
    for(let l=0;l<this.lods.length;l++){
      const {m,s,full,rough,n}=this.lods[l]
      m.count=s.count=n;m.geometry=pass===1?rough:full
      m.visible=n>0&&(pass===0||pass===1);s.visible=n>0&&pass===3&&l<4&&!rich // (there the core throws the shadow)
    }
  }
}
function upload({place,seat,n}){if(n)for(const a of [place,seat]){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}}
