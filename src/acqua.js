// Acqua • the open water of the real roads. Every lake at its surveyed level,
// the Hudson and Lake George as one plane at the game's water level (y = 0),
// drawn as real surfaces with depth instead of a painted floor of the sky.
//
// The mirror is the last finished frame. Seen from the road, everything a
// lake can reflect stands farther away than the water itself, so the mirrored
// ray is followed through that frame's colour and depth (optics.js history,
// alpha = depth): the far shore, its trees and the sky line up with what
// stands above the shoreline by construction, at full resolution, and no
// second rendering of the landscape is needed. Whatever the frame does not
// hold comes from the analytic sky and the surveyed horizon.
//
// Waves are slopes with their second moments (LEAN mapping): where a pixel
// has averaged the ripples away it still knows how rough they were, which
// sets the blur of the reflection, the Fresnel term and the sun glitter.
import * as T from 'three'
import {real,farHeight,realHeight,roadPoint,LENGTH} from './route.js'
import {toRoad} from './vicinanza.js'
import {common,skyFunctions} from './light.js'
import {scanTexture} from './scan.js'
import {riverGeometry} from './real-water.js'
import {Torrente,waterline} from './torrente.js'
import {Ormeggi} from './ormeggi.js'
import {Battigia} from './battigia.js'
import {mistMaterial,mistGeometry} from './cascate.js'
import {inWater} from './guado.js'
import {Onde} from './onde.js'
import {soglia} from './strade.js'
import {lite,lavish,floatFilter} from './leggero.js'
import {peloGLSL,velaGLSL} from './pelo.js'
import {intera} from './primo.js'
import {sgombera} from './sgombero.js'
import {frei,nur} from './frei.js'

// ---- wave tile: a wind sea of random phases by inverse FFT, equal slope
// energy per octave, short-crested about the wind (+x). RG slope, BA their
// squares; unit mean square slope over the tile.
function fft(re,im,n,step,o){
  for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){const a=o+i*step,c=o+j*step;let t=re[a];re[a]=re[c];re[c]=t;t=im[a];im[a]=im[c];im[c]=t}}
  for(let len=2;len<=n;len<<=1){
    const w=2*Math.PI/len,h=len>>1
    for(let k=0;k<h;k++){
      const c=Math.cos(w*k),s=Math.sin(w*k)
      for(let i=k;i<n;i+=len){
        const a=o+i*step,b=o+(i+h)*step,x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c
        re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y
      }
    }
  }
}
export const waveTile=(...a)=>intera(onda(...a))
function* onda(n=512,lo=3.5,hi=72,seed=90417){
  const rnd=()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  const N=n*n,f=[0,1].map(()=>[new Float32Array(N),new Float32Array(N)])
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const kx=i<n/2?i:i-n,kz=j<n/2?j:j-n,k=Math.hypot(kx,kz)
    const g=Math.sqrt(-2*Math.log(1-rnd()*.999999)),p=2*Math.PI*rnd()
    if(k<lo||k>hi)continue
    const c=Math.abs(kx)/k,a=Math.sqrt(.3+.7*c*c*c*c)/k*Math.min(1,(k-lo)/2)*Math.min(1,(hi-k)/20)
    // slope = i k h: unit direction times an amplitude ~ 1/k (energy per octave constant)
    const x=g*Math.cos(p)*a,y=g*Math.sin(p)*a,q=j*n+i
    f[0][0][q]=-y*kx/k;f[0][1][q]=x*kx/k;f[1][0][q]=-y*kz/k;f[1][1][q]=x*kz/k
  }
  yield
  for(const [re,im] of f){for(let j=0;j<n;j++){fft(re,im,n,1,j*n);if(!(j&31))yield}for(let i=0;i<n;i++){fft(re,im,n,n,i);if(!(i&31))yield}}
  const sx=f[0][0],sz=f[1][0];let m=0
  for(let q=0;q<N;q++)m+=sx[q]*sx[q]+sz[q]*sz[q]
  const g=1/Math.sqrt(m/N),H=T.DataUtils.toHalfFloat,out=new Uint16Array(4*N)
  for(let q=0;q<N;q++){
    const a=sx[q]*g,b=sz[q]*g
    out[4*q]=H(a);out[4*q+1]=H(b);out[4*q+2]=H(a*a);out[4*q+3]=H(b*b)
    if(!(q&32767))yield
  }
  frei(...f.flat());nur(out)
  const t=new T.DataTexture(out,n,n,T.RGBAFormat,T.HalfFloatType)
  t.name='Acqua • waves';t.wrapS=t.wrapT=T.RepeatWrapping
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
  return sgombera(t)
}

export const acquaGLSL=peloGLSL

const vertex=/*glsl*/`
varying vec3 P;
#ifdef PLANE
  uniform vec3 eyePos;
#endif
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  #ifdef PLANE
    P=vec3(eyePos.x+position.x,0.,eyePos.z+position.z);
    // The same curvature as the far shore (real-far.js).
    P.y-=dot(position.xz,position.xz)*7.85e-8;
    // Far out the shore is drawn from 30 m cells: a hand of tide covers the
    // flat triangles that poke through.
    P.y+=${real?.id==='ny218'?'.4':'.18'}*smoothstep(260.,900.,length(position.xz));
  #endif
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
  #ifdef PLANE
    gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);
  #endif
}
`
const lakeFragment=acquaGLSL+velaGLSL+/*glsl*/`
uniform vec3 acquaTinte[2];
// Kelvin wakes: a smooth, foam-flecked track astern between two arms of
// steep little waves 19.5 degrees off the course. xy slope, z calm, w foam.
vec4 acquaWake(vec2 p){
  vec4 w=vec4(0.);
  for(int i=0;i<3;i++){
    vec4 b=acquaNavi[i];
    if(b.w<.1)continue;
    vec2 d=vec2(sin(b.z),-cos(b.z)),r=p-b.xy;
    float x=-dot(r,d),y=dot(r,vec2(-d.y,d.x)),reach=b.w*130.;
    if(x<-6.||x>reach||abs(y)>.36*x+14.)continue;
    float fade=1.-smoothstep(.25,1.,x/reach),k=max(9.81/(b.w*b.w)*1.5,.55);
    float arm=exp(-sq((abs(y)-.335*x)/(1.6+.035*x)))*fade*inversesqrt(1.+x*.012);
    float wave=cos((x*.58+abs(y)*.82)*k);
    vec2 g=(d*-.58+vec2(-d.y,d.x)*sign(y)*.82)*wave*arm*.17;
    float track=exp(-sq(y/(1.3+.022*x)))*smoothstep(-6.,2.,x);
    w+=vec4(g,track*fade,max(track*exp(-x/(b.w*16.)),arm*.45*smoothstep(.55,1.,wave)*exp(-x/(b.w*22.))));
  }
  return w;
}
// Something opaque on the water (foam, a leaf, ice): lid is how much of the
// surface it hides, top its light.
void acquaPosa(vec3 c,float a,inout vec3 top,inout float lid){
  float all=lid+a-lid*a;
  if(all>0.)top=mix(top,c,a/all);
  lid=all;
}
varying vec3 P;
#ifdef LEGGERO
// The light game: the same water in short.
void main(){
  vec3 view=cameraPosition-P;
  float range=length(view);
  vec3 v=view/max(range,.001);
  if(v.y<0.)discard;
  float depth=acquaDepth(P);
  if(depth<-.005)discard;
  float lee=smoothstep(.1,2.6,depth),breeze=acquaBreeze(P.xz,0.)*mix(.2,1.,lee);
  vec3 wv=acquaWaves(P.xz,breeze,acquaMare.w*lee);
  wv.z+=.006*rain;
#ifdef RICCO
  vec4 M=acquaSpecchio(P,v,wv.xy,wv.z,acquaGrain());
#else
  vec4 M=acquaSpecchio(P,v,wv.xy,wv.z,0.);
#endif
  float fresnel=M.a,sh=ridgeSun(P)*cloudShade(P);
  vec3 veil=aerial(vec3(0.),P),clear_=aerial(vec3(1.),P)-veil;
  vec3 day=bounce+keyLight*max(sun.y,0.)*sh,water=mix(acquaTinte[0],acquaTinte[1],1.-exp(-depth*.55))*day;
  // the ground shows through the first two feet
  vec3 through=exp(-acquaSigma*depth*2.5)*(1.-smoothstep(.1,.9,depth));
  water*=1.-through;
  vec3 glint=keyLight*acquaSole(v,wv.xy,wv.z+3.e-6,0.,P.xz,vec2(0.),vec2(0.))*sh*(1.-rainCloud);
  float lid=0.;vec3 top=vec3(0.);
  float edge=(1.-smoothstep(.05,.16,depth))*smoothstep(.45,.62,texture2D(fields,P.xz*.37+vec2(.004,.003)*clock).b);
  acquaPosa((bounce+keyLight*(.2+max(sun.y,0.))*sh)*.75,edge*.35*(1.-snowCover)*(1.-smoothstep(40.,140.,range)),top,lid);
  if(snowCover>.01)acquaPosa(vec3(.76,.8,.86)*(bounce+keyLight*(.12+max(sun.y,0.))*sh),snowCover*smoothstep(.42,.55,1.05-smoothstep(.15,2.,depth)+.5*(texture2D(fields,P.xz*.0071+.3).r-.5)),top,lid);
  vec3 mirror=acquaVela(M.rgb/max(fresnel,.001),P,range,v);
  float keep=(1.-lid)*(1.-fresnel)*.72*dot(through,vec3(.333)),wet=smoothstep(-.005,.045,depth);
  vec3 c=(1.-lid)*(mirror*fresnel+clear_*glint+(1.-fresnel)*(clear_*water+veil))+lid*(clear_*top+veil)-keep*veil;
  gl_FragColor=vec4(max(c*wet,vec3(0.)),1.-((1.-wet)+wet*keep));
}
#else
void main(){
  vec3 view=cameraPosition-P;
  float range=length(view);
  vec3 v=view/max(range,.001);
  if(v.y<0.)discard;
  float depth=acquaDepth(P);
  vec2 dx=dFdx(P.xz),dy=dFdy(P.xz);
  float foot=.5*log2(max(1.e-6,max(dot(dx,dx),dot(dy,dy))));
  // The line where water ends runs round every pebble, not along the mesh.
  float film=depth;
  if(depth<.3&&range<160.){vec4 peb=texture2D(fields,P.xz*.71),grit=texture2D(fields,P.xz*3.1+.4);film+=(.075*(peb.b-.5)+.035*(grit.g-.5))*(1.-smoothstep(60.,160.,range));}
  if(film<-.005)discard;
  float grain=acquaGrain();
  #ifdef PLANE
    // The survey ends at the water: from there a shoal of cobbles and pale
    // sand, a dozen metres wide, before the bottom drops away (battigia.js).
    float coast=60.;vec2 rb=vec2(P.x-acquaRect.x,acquaRect.y-P.z)*acquaRect.z+.5;
    if(acquaRect.z>0.&&max(abs(rb.x-.5),abs(rb.y-.5))<.49)coast=texture2D(acquaRiva,rb).r;
    vec4 shoal=vec4(.5);
    if(coast<19.){
      shoal=texture2D(fields,P.xz*.021);
      float shelf=.03+.075*coast+.0045*coast*coast+.8*(shoal.g-.5)*smoothstep(1.,7.,coast);
      depth=mix(max(.02,min(depth,shelf)),depth,smoothstep(11.,19.,coast+5.*(shoal.b-.5)));
    }
  #endif
  // ---- the surface
  float lee=smoothstep(.1,2.6,depth);          // glassy under the banks
  float breeze=acquaBreeze(P.xz,foot)*mix(.2,1.,lee),hiss=smoothstep(.6,2.3,windGust.z*breeze)*acquaMare.z;
  vec3 wv=acquaWaves(P.xz,breeze,acquaMare.w*lee);
  vec2 slope=wv.xy;float var=wv.z;
  #ifdef PLANE
    vec4 wake=acquaWake(P.xz);
    slope=slope*(1.-.75*min(1.,wake.z))+wake.xy;var*=1.-.7*min(1.,wake.z);
    // Wavelets turn to the shore and run up it.
    float beat=0.;
    if(coast<14.&&range<220.){
      vec2 e=vec2(acquaRect.z,0.),off=vec2(texture2D(acquaRiva,rb+e.xy).r-coast,coast-texture2D(acquaRiva,rb+e.yx).r);
      off/=max(length(off),.05);
      vec4 loose=texture2D(fields,P.xz*.043);
      float turn=6.2831853*clock/2048.,rise=(1.-smoothstep(3.,14.,coast))*smoothstep(0.,.5,coast)*(.012+.05*breeze)*(1.-smoothstep(60.,220.,range));
      slope+=off*rise*(cos(coast*5.3+turn*1190.+9.*loose.r)+.7*cos(coast*9.7+turn*1610.+14.*loose.g));
      beat=.30+.24*sin(turn*760.+13.*loose.b+5.*loose.r);
    }
  #endif
  if(rain>.01){
    // Rings by the hundred close by; far off the showers draw grey bands
    // over the lake, rough where it pours.
    float close=1.-smoothstep(18.,70.,range);
    vec2 q=vec2(dot(P.xz,windGust.xy),dot(P.xz,vec2(-windGust.y,windGust.x)));
    float pour=smoothstep(.36,.64,textureLod(fields,q*vec2(1./230.,1./95.)-vec2(41.,3.)*(clock/2048.),max(4.,foot+2.1)).r);
    slope+=(rainRings(P.xz,rain)+rainRings(P.xz*1.7+3.1,rain))*close;
    var+=.0052*rain*(.25+1.2*pour)*(1.-.6*close);
    hiss=max(hiss,rain);
  }
  // ---- the mirror
  vec4 M=acquaSpecchio(P,v,slope,var,grain);
  float fresnel=M.a;
  vec3 mirror=acquaVela(M.rgb/max(fresnel,.001),P,range,v);
  // The air between here and the eye: what it lets through and what it adds.
  vec3 veil=aerial(vec3(0.),P),clear_=aerial(vec3(1.),P)-veil;
  // ---- light and the column
  shadeLite=true;
  float sh=surfaceLight(P,vec3(0.,1.,0.));
  vec3 day=bounce+keyLight*max(sun.y,0.)*sh,top=vec3(0.);
  float lid=0.;
  // Brown over the shoals, then green, then the colour of the deep.
  float down_=1.-exp(-depth*.55);
  vec3 tint=mix(acquaTinte[0],acquaTinte[1],down_);
  tint=mix(tint,tint*vec3(.91,.7,.75),dusk);
  if(snowCover>.01)tint=mix(tint,vec3(.05,.062,.068),snowCover*.7);
  vec3 water=tint*day,through=vec3(0.); // through: how much of the drawn ground still shows
  if(depth<3.2&&range<${real?.water!=null?'420.':'240.'}){
    // The bed through the refracting surface: cobbles, silt and sunk leaves
    // under a net of caustics.
    vec3 n=normalize(vec3(-slope.x,1.,-slope.y)),d=refract(-v,n,.752);
    float path=depth/max(.2,-d.y);
    vec2 b=P.xz+d.xz*path;
    // (the scan is mauve; under clear water that would read as purple)
    vec3 stones=texture2D(acquaStones,b*.21).rgb*1.35;
    stones=mix(stones,stones.ggg*vec3(1.08,.98,.82),.75);
    vec4 silt=texture2D(fields,b*.061);
    vec3 bed=mix(stones,vec3(.2,.155,.09)*(.6+.8*silt.r),smoothstep(.45,.68,silt.g+.12*depth));
    bed=mix(bed,vec3(.16,.09,.035)*(.6+silt.a),smoothstep(.55,.75,silt.b)*.7);
    #ifdef PLANE
      // Cobbles at the edge, then rippled sand, weed on the deeper part.
      vec3 sand=vec3(.40,.35,.25)*(.8+.35*silt.r+.05*sin(dot(b,vec2(17.,9.))+7.*silt.b));
      bed=mix(bed,sand,smoothstep(1.2,4.5,coast+5.*(silt.g-.5)));
      bed=mix(bed,vec3(.045,.06,.025),.8*smoothstep(.5,.62,silt.a+.02*(coast-9.)));
    #endif
    float ca=texture2D(fields,b*.83+vec2(.011,.017)*clock).g,cb=texture2D(fields,b*1.07-vec2(.016,.009)*clock).b;
    float net=pow(1.-abs(ca-cb),18.);
    float sharp=(1.-smoothstep(14.,55.,range))*smoothstep(.02,.35,depth)*(.35+.65*hiss);
    vec3 down=bounce*.8*exp(-acquaSigma*depth*1.2)+keyLight*max(sun.y,0.)*sh*exp(-acquaSigma*depth/max(.45,sun.y))*mix(1.,.55+2.1*net,sharp);
    vec3 pass=exp(-acquaSigma*path);
    // The first hand's breadth shows the very ground that is drawn there, so
    // the shore has no seam: grass, stones and leaves go on into the water.
    float own=smoothstep(.1,.42,depth);
    through=pass*(1.-own);
    water=water*(1.-pass)+bed*down*pass*own;
  }
  // ---- the sun: single facets close by, a path of light far out
  float open=1.-rainCloud;
  vec3 glint=vec3(0.);
  if(open>.02&&sh>.004)glint=keyLight*acquaSole(v,slope,var+3.e-6,hiss,P.xz,dx,dy)*sh*open;
  #ifdef PLANE
    // The last wave draws a broken white line up the stones and lets it go.
    vec3 white=(bounce+keyLight*(.2+max(sun.y,0.))*sh)*vec3(.8,.84,.86);
    if(beat>0.){
      float lip=smoothstep(.17,.02,abs(coast-beat))*smoothstep(.40,.6,texture2D(fields,P.xz*1.37).b)*(1.-smoothstep(50.,140.,range));
      acquaPosa(white,lip*min(.85,.2+.6*breeze)*(1.-snowCover),top,lid);
    }
    if(wake.w>.01)acquaPosa(white,smoothstep(.75,.35,texture2D(fields,P.xz*.19).b/(.2+1.2*min(1.,wake.w)))*min(1.,wake.w*1.6)*.85,top,lid);
  #endif
  // ---- what floats: leaves in rafts where the wind has pushed them ashore,
  // a few in lanes on the open water
  float lane=texture2D(fields,vec2(dot(P.xz,windGust.xy)/260.,dot(P.xz,vec2(-windGust.y,windGust.x))/9.)).r,raft=smoothstep(.42,.66,textureLod(fields,P.xz*.017+.6,3.).g);
  #ifdef PLANE
    float crowd=(.12+.6*raft)*(1.-smoothstep(.1,1.4,coast))+.03*smoothstep(.62,.8,lane);
  #else
    float crowd=(.12+.75*raft)*(1.-smoothstep(.04,.5,depth))+.08*raft*(1.-smoothstep(.5,3.,depth))+.03*smoothstep(.62,.8,lane);
  #endif
  vec4 leaf=acquaLeaves(P.xz,crowd*(1.-snowCover)*.8,range);
  acquaPosa(leaf.rgb*(bounce*.9+keyLight*(.12+max(sun.y,0.))*sh),leaf.a,top,lid);
  if(snowCover>.01){
    // Early winter: skim ice in the shallows and coves, snow on the thicker
    // plates, steel-grey open water outside.
    vec4 sheet=texture2D(fields,P.xz*.0071+vec2(.3,.7)),crack=texture2D(fields,P.xz*.06+vec2(.6,.1));
    #ifdef PLANE
      // The big waters stay open: a collar of ice on the shallowest metre.
      float ice=smoothstep(.42,.5,1.05-smoothstep(.12,1.5,depth)*1.1+.55*(sheet.r-.5)+.2*(crack.b-.5))*snowCover;
    #else
      float ice=smoothstep(.42,.5,1.05-smoothstep(.2,3.1,depth)*.8+.55*(sheet.r-.5)+.2*(crack.b-.5))*snowCover;
    #endif
    // Wind lays the snow in drifts and sweeps the black ice between them.
    float drift=texture2D(fields,vec2(dot(P.xz,windGust.xy)*.019,dot(P.xz,vec2(-windGust.y,windGust.x))*.047)+.21).g;
    float dust=smoothstep(.47,.6,crack.g*.35+sheet.g*.25+drift*.4+.1*(1.-smoothstep(.1,.9,depth)));
    vec3 lit=bounce+keyLight*(.12+max(sun.y,0.))*sh;
    // Old cracks, healed white.
    float vein=abs(texture2D(fields,P.xz*.017+.4).r-.5);
    dust=max(dust,.55*(1.-smoothstep(.002,.007+.0009*exp2(foot),vein)));
    acquaPosa(mix(mix(vec3(.09,.12,.14)*lit,mirror*.8,.08+.6*fresnel),vec3(.8,.83,.88)*lit,dust),ice,top,lid);
  }
  // ---- all of it: light off the surface, out of the water, off what floats
  vec3 c=(1.-lid)*(mirror*fresnel+clear_*glint+(1.-fresnel)*(clear_*water+veil))+lid*(clear_*top+veil);
  float wet=smoothstep(-.005,.045,film),keep=(1.-wet)+wet*(1.-lid)*(1.-fresnel)*.72*dot(through,vec3(.333));
  // (what the drawn ground still gives arrives with its own veil)
  c-=(1.-lid)*(1.-fresnel)*veil*.72*dot(through,vec3(.333));
  gl_FragColor=vec4(max(c*wet,vec3(0.)),1.-keep);
}
#endif
`

// ---- geometry
// Rings grown by 2 m, so the drawn bank cuts the sheet and not its edge.
const grow=(ring,by)=>{
  const n=ring.length,area=ring.reduce((s,p,i)=>{const q=ring[(i+1)%n];return s+p.x*q.y-q.x*p.y},0),k=area>0?1:-1
  return ring.map((p,i)=>{
    const a=ring[(i+n-1)%n],b=ring[(i+1)%n]
    let ux=p.x-a.x,uy=p.y-a.y,vx=b.x-p.x,vy=b.y-p.y
    const l=Math.hypot(ux,uy)||1,m=Math.hypot(vx,vy)||1;ux/=l;uy/=l;vx/=m;vy/=m
    let nx=uy+vy,ny=-ux-vx;const q=Math.hypot(nx,ny)||1;nx/=q;ny/=q
    const miter=by*k/Math.max(.5,nx*uy-ny*ux)
    return new T.Vector2(p.x+nx*miter,p.y+ny*miter)
  })
}
const inRing=(p,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if(a.y>p.y!==b.y>p.y&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)c=!c}return c}
export function lakeRings(lake){
  const ring=r=>{const v=r.pts.map(([x,z])=>new T.Vector2(x,z));if(v.length>1&&v[0].distanceTo(v.at(-1))<.5)v.pop();return v}
  const holes=lake.rings.filter(r=>r.hole).map(ring)
  return lake.rings.filter(r=>!r.hole).map(ring).map(outer=>({outer,holes:holes.filter(h=>inRing(h[0],outer))}))
}
export function lakeGeometry(lake,by=0){
  const pos=[],idx=[]
  for(const {outer,holes} of lakeRings(lake)){
    const o=by?grow(outer,by):outer,hs=by?holes.map(h=>grow(h,-by)):holes,base=pos.length/3
    for(const p of [o,...hs].flat())pos.push(p.x,lake.level,p.y)
    for(const f of T.ShapeUtils.triangulateShape(o,hs))idx.push(base+f[0],base+f[2],base+f[1])
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(idx);g.computeBoundingSphere()
  return g
}
// The primary water: rings of growing radius about the eye, out to the
// horizon of the curved earth.
function planeGeometry(){
  const pos=[0,0,0],idx=[],S=96;let r=3,k=1
  for(let i=0;i<S;i++)idx.push(0,1+(i+1)%S,1+i)
  for(;r<42000;r*=1.18,k+=S){
    for(let i=0;i<S;i++){
      const a=i/S*2*Math.PI;pos.push(Math.cos(a)*r,0,Math.sin(a)*r)
      if(k>1){const p=k-S+i,q=k-S+(i+1)%S;idx.push(p,q,p+S,q,q+S,p+S)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(idx)
  return g
}

// ---- height of the ground as drawn, from above: 1 m cells round the eye.
const SPAN=1024
// The shore where no strip of the road lies yet: a band along the outline with the heights that strip will have. The sheet took it for eight metres deep
// until the strip came that passes the other side of the lake, 900 m on along the road.
function riva(lake,material){
  const pos=[],idx=[],t={},ACROSS=[-76,-60,-46,-34,-24,-16,-9,-3,3,10,20],N=ACROSS.length;let near=1e9 // (metres, below 0 in the lake: the map draws many a shore far too wide)
  for(const {pts,hole} of lake.rings){
    const ring=[],turn=pts.reduce((s,[x,z],i)=>{const [a,b]=pts[(i+1)%pts.length];return s+x*b-a*z},0)>0===!hole?1:-1;pts.forEach(([x,z],i)=>{const [a,b]=pts[(i+1)%pts.length],n=Math.ceil(Math.hypot(a-x,b-z)/8);for(let k=0;k<n;k++)ring.push([x+(a-x)*k/n,z+(b-z)*k/n])})
    const n=ring.length,o=pos.length/3;if(n<3)continue
    ring.forEach(([x,z],i)=>{
      const [a,b]=ring[(i+n-1)%n],[c,d]=ring[(i+1)%n],l=Math.hypot(c-a,d-b)||1
      for(const q of ACROSS){const X=x+(d-b)/l*q*turn,Z=z-(c-a)/l*q*turn;toRoad(X,Z,t);near=Math.min(near,t.r);pos.push(X,t.r<232?realHeight(t.d,t.l):farHeight(X,Z),Z)}
      for(let k=0,p=o+i*N,q=o+(i+1)%n*N;k<N-1;k++)idx.push(p+k,p+k+1,q+k,q+k,p+k+1,q+k+1)
    })
  }
  if(near>232)return null // (a strip never reaches it)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeBoundingSphere()
  const m=new T.Mesh(g,material);m.name='Shore of '+(lake.name||'a pond');m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;return m
}
class Fondale{
  constructor(){
    this.target=new T.WebGLRenderTarget(SPAN,SPAN,{type:T.FloatType,format:T.RedFormat,minFilter:floatFilter,magFilter:floatFilter,depthBuffer:true,generateMipmaps:false})
    this.target.texture.name='Acqua • bed survey'
    this.camera=new T.OrthographicCamera(-SPAN/2,SPAN/2,SPAN/2,-SPAN/2,1,6000)
    this.camera.up.set(0,0,-1)
    this.material=new T.ShaderMaterial({side:T.DoubleSide,
      vertexShader:'varying float h;void main(){vec4 p=modelMatrix*vec4(position,1.);h=p.y;gl_Position=projectionMatrix*(viewMatrix*p);}',
      fragmentShader:'varying float h;void main(){gl_FragColor=vec4(h,0.,0.,1.);}'})
    this.scene=new T.Scene();this.scene.matrixWorldAutoUpdate=false
    this.proxies=new WeakMap()
    this.rect=new T.Vector4()
    this.key=''
  }
  update(game,eye){
    // Only when the set of streamed chunks changes: about every 80 m.
    const key=[...game.chunks.keys()].join()
    if(key===this.key&&Math.hypot(eye.x-this.rect.x,eye.z-this.rect.y)<220)return
    this.key=key
    const cam=this.camera,x=Math.round(eye.x),z=Math.round(eye.z),r=game.r
    cam.position.set(x,eye.y+3000,z);cam.lookAt(x,0,z);cam.updateMatrixWorld()
    const list=[]
    for(const g of game.chunks.values())for(const o of g.children)if(o.name==='hill'){
      let p=this.proxies.get(o)
      if(!p){p=new T.Mesh(o.geometry,this.material);p.matrixAutoUpdate=p.matrixWorldAutoUpdate=false;this.proxies.set(o,p)}
      p.matrixWorld.copy(o.matrixWorld);list.push(p)
    }
    this.scene.children=list
    const back=r.getRenderTarget(),color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
    r.setClearColor(0x000000,1)
    r.setRenderTarget(this.target)
    const gl=r.getContext();r.clear();gl.clearBufferfv(gl.COLOR,0,[-1e4,0,0,1])
    const auto=r.autoClear;r.autoClear=false
    this.shores??=(real.lakes||[]).map(l=>riva(l,this.material)).filter(Boolean)
    const rive=this.shores.filter(({geometry:{boundingSphere:s}})=>Math.hypot(s.center.x-x,s.center.z-z)<s.radius+.7*SPAN)
    if(rive.length){this.scene.children=rive;r.render(this.scene,cam);r.clearDepth();this.scene.children=list} // (where a strip lies it counts)
    r.render(this.scene,cam)
    r.autoClear=auto
    this.scene.children=[]
    r.setRenderTarget(back);r.setClearColor(color,alpha)
    this.rect.set(x,z,1/SPAN,0)
  }
}

// ---- the horizon seen from the water, 128 azimuths: tangent of the
// elevation and distance of the highest ridge. Fills in for hills outside
// the frame.
const AZ=128
class Orizzonte{
  constructor(){
    // (half floats: an M1 or M2 cannot filter whole ones, every look would give 0)
    this.data=new Uint16Array(AZ*4);this.next=new Uint16Array(AZ*4);this.centre=new T.Vector3()
    this.texture=new T.DataTexture(this.data,AZ,1,T.RGBAFormat,T.HalfFloatType)
    this.texture.name='Acqua • horizon'
    this.texture.wrapS=T.RepeatWrapping;this.texture.minFilter=this.texture.magFilter=T.LinearFilter
    this.at=new T.Vector3(1e9,0,0);this.k=0
  }
  // A few azimuths per frame, all of them after a jump. What is seen changes when the round is complete: two centres in one ring would tear the mirror.
  // (The light game finds the far shore for its one look into the mirror by this ring. Thirty metres from its centre the shore lay ten metres off: a dark wedge
  // between a beach and its image, and with the next ring it jumped, ny73 4530 and every 30 m. So there it goes along with the car, a round in eight pictures.)
  update(eye,level,jump){
    if(jump||this.k===0&&Math.hypot(eye.x-this.at.x,eye.z-this.at.z)>(lavish?3:lite?8:30)){this.at.set(eye.x,level,eye.z);this.k=AZ}
    if(!this.k)return
    const n=jump?AZ:AZ/8,p=this.at,d=this.next,half=T.DataUtils.toHalfFloat
    for(let i=0;i<n&&this.k>0;i++){
      const k=--this.k,a=((k+.5)/AZ-.5)*2*Math.PI,sx=Math.sin(a),cz=-Math.cos(a)
      // (z: how far off the water ends, 0 where there is none; w: the end of the water behind that, where a spit of land lies in it)
      let best=0,at=400,wet=false,last=30,shore=0,next=0,again=false
      for(let r=30;r<9500;r*=1.22){
        const h=farHeight(p.x+sx*r,p.z+cz*r)-p.y
        // (What stands between the road and the water is behind the back of all that the water shows. A road 65 m above the Hudson was itself its horizon, 30 m off.)
        if(h<0&&!wet){wet=true;best=0;at=r}
        const t=(h+(r>90&&h>0?11:0))/r;if(t>best&&r<5200){best=t;at=r} // (trees stand on land only)
        if(!shore||!next){if(h>=0&&(shore?again:wet)){let a=last,b=r;for(let q=0;q<4;q++){const m=(a+b)/2;if(farHeight(p.x+sx*m,p.z+cz*m)<p.y)a=m;else b=m}if(shore)next=b;else shore=b}else if(shore&&h<0)again=true}
        last=r
      }
      if(wet&&!shore){shore=last;at=Math.max(at,last)} // (water to the end of the survey)
      if(again&&!next)next=last
      d[4*k]=half(best);d[4*k+1]=half(at);d[4*k+2]=half(shore);d[4*k+3]=half(next)
    }
    if(this.k)return
    this.data.set(d);this.centre.copy(p);this.texture.needsUpdate=true
  }
}

// ---- fog smoke: on a cold clear morning the warm lake steams. Low wisps
// that rise, lean with the wind and dissolve, only over the water near by.
const WISPS=84
class Vapore{
  constructor(uniforms){
    this.puffs=new Float32Array(WISPS*4);this.breath=new Float32Array(WISPS*3)
    this.mesh=new T.Mesh(mistGeometry(this.puffs,this.breath),mistMaterial(uniforms))
    this.mesh.name='Fog smoke';this.mesh.frustumCulled=false;this.mesh.renderOrder=140;this.mesh.layers.set(7);this.mesh.visible=false
    this.at=new T.Vector3(1e9,0,0);this.dense=0
  }
  // near: where they begin. After rain by day no ground mist lies around them, and a single
  // puff close by stood on the dark water like a white ball.
  update(eye,level,dense,near=16){
    this.mesh.visible=dense>.02&&level!=null
    if(!this.mesh.visible||Math.hypot(eye.x-this.at.x,eye.z-this.at.z)<18&&dense===this.dense&&near===this.near)return
    this.at.copy(eye);this.dense=dense;this.near=near
    const S=21,R=11,h=(a,b,c)=>{const v=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453;return v-Math.floor(v)},list=[]
    const ci=Math.round(eye.x/S),cj=Math.round(eye.z/S)
    for(let i=ci-R;i<=ci+R;i++)for(let j=cj-R;j<=cj+R;j++){
      const x=(i+h(i,j,1)-.5)*S,z=(j+h(i,j,2)-.5)*S,d=Math.hypot(x-eye.x,z-eye.z)
      // None close to the eye: a puff that fills the frame costs a lot and
      // shows nothing.
      if(d>R*S||d<near||h(i,j,3)<.34||!(real.water!=null?farHeight(x,z)<-1:inWater(x,z)))continue
      list.push([d,x,z,i,j])
    }
    list.sort((a,b)=>a[0]-b[0])
    const n=Math.min(WISPS,list.length)
    for(let k=0;k<n;k++){
      const [d,x,z,i,j]=list[k],r=3.4+6*h(i,j,4)**2
      this.puffs.set([x,level,z,-r],4*k) // (below nought: flat shreds on the water, mistMaterial)
      this.breath.set([(26+Math.round(40*h(i,j,5)))/2048,h(i,j,6),dense*(.16+.2*h(i,j,7))*Math.min(1,(R*S-d)/60,(d-near)/near)],3*k)
    }
    const g=this.mesh.geometry;g.instanceCount=n;g.attributes.puff.needsUpdate=g.attributes.breath.needsUpdate=true
  }
}

// Extinction (1/m) per road: tannin eats the blue on the Adirondack and
// Catskill waters, Lake George is among the clearest lakes of the state,
// the Hudson carries silt.
const SIGMA={ny9n:[.46,.17,.15],ny218:[1.7,1.55,1.9]}
// How each water lies on a fair afternoon (acquaMare in pelo.js): mean square
// slope in the lulls, share of the surface that lies calm, what a breeze
// raises, long waves. The Hudson runs a mile wide through its gate, Lake
// George is long and open, the small lakes stand between their hills.
const MARE={ny218:[.0009,.22,1.15,.85],ny9n:[.0005,.3,1.1,.55]},STAGNO=[.00016,.66,.72,.14]
// At which value of the wind pattern does this share of the surface lie calm?
// (The light game takes it from the common noise, mean .5, deviation .115.)
const still=c=>lite?.5+.068*Math.log(c/(1-c)):soglia(c)
// Colour that comes back out of the water: over the shoals, out of the deep.
// Tea of the spruce bogs, clear blue-green, a tide of silt.
const TINTE={ny218:[[.058,.050,.030],[.017,.030,.034]],ny9n:[[.046,.070,.052],[.0065,.027,.045]]},TE=[[.052,.032,.012],[.0085,.0105,.0085]]
// The shallowest water is a film over the ground that is drawn there.
const film={blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendEquationAlpha:T.MaxEquation,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor}
export class Acqua{
  // piano: nobody waits for it in one piece, the caller goes through this.passi (primo.js fette)
  constructor(u,piano=false){this.passi=this.posa(u);if(!piano)intera(this.passi)}
  *posa(u){
    this.u=u
    this.root=new T.Group();this.root.name='Acqua'
    this.bed=new Fondale();this.ring=new Orizzonte();this.onde=lite?null:new Onde()
    const own=this.own={
      acquaHist:{value:null},acquaVP:{value:new T.Matrix4()},acquaLens:{value:new T.Vector4(.2,6600,0,0)},
      acquaOnda:{value:yield* onda()},acquaBed:{value:this.bed.target.texture},acquaRect:{value:this.bed.rect},
      acquaRing:{value:this.ring.texture},acquaGiro:{value:this.ring.centre},acquaStones:{value:scanTexture('rocky_gravel').map},
      acquaSigma:{value:new T.Vector3(...(SIGMA[real.id]||[.66,.98,1.75]))},acquaMist:{value:0},
      acquaNavi:{value:[0,1,2].map(()=>new T.Vector4())},acquaRiva:{value:null},
      ondeTele:{value:this.onde?.tele.texture??null},
      acquaMare:{value:new T.Vector4(...(MARE[real.id]||STAGNO))},acquaFine:{value:new T.Vector2(8,14)},acquaCorre:{value:new T.Vector2()},acquaVia:{value:new T.Vector3(.03,2.1,10)},
      acquaTinte:{value:(TINTE[real.id]||TE).map(v=>new T.Vector3(...v))}
    }
    if(real.water!=null){this.riva=new Battigia(0);own.acquaRiva.value=this.riva.target.texture}
    u.windGust??={value:new T.Vector4(.887,.462,3.2,0)}
    this.uniforms={...u,...own}
    const lake=this.lake=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:common+skyFunctions+lakeFragment,uniforms:this.uniforms,side:T.DoubleSide,...film})
    lake.name='Acqua • lake'
    // What the grass keeps clear of (erba.js masks): the mapped outlines.
    this.masks=new T.Group();this.masks.name='Acqua • outlines'
    this.lakes=[]
    for(const l of real.lakes||[]){
      const m=this.add(new T.Mesh(lakeGeometry(l,2),lake),`Lake • ${l.name||'pond'} ${l.level.toFixed(1)} m`)
      m.geometry.computeBoundingBox()
      this.lakes.push({l,m,s:m.geometry.boundingSphere,b:m.geometry.boundingBox})
      const o=new T.Mesh(lakeGeometry(l),lake);o.name='Lake outline';this.masks.add(o)
      yield
    }
    // Reeds grow along slack water, not beside a mountain brook.
    for(const r of real.rivers||[])for(const slack of [true,false]){
      const g=riverGeometry(r,i=>(r.pts[i-1][1]-r.pts[i][1]<.09)===slack)
      if(g.index.count){const o=new T.Mesh(g,lake);o.name=slack?'Stream outline':'Brook outline';this.masks.add(o)}
    }
    if(real.water!=null){
      const plane=new T.ShaderMaterial({name:'Acqua • open water',defines:{PLANE:1},vertexShader:vertex,fragmentShader:common+skyFunctions+lakeFragment,uniforms:this.uniforms,side:T.DoubleSide,...film})
      this.plane=this.add(new T.Mesh(planeGeometry(),plane),'Open water')
      this.plane.frustumCulled=false
      // The same sheet for the grass: whatever lies under it is water.
      const at=new T.Vector3(),b=new T.Box3();for(let d=0;d<=LENGTH;d+=40)b.expandByPoint(roadPoint(d,0,0,at))
      const w=b.max.x-b.min.x+900,h=b.max.z-b.min.z+900,o=new T.Mesh(new T.PlaneGeometry(w,h).rotateX(-Math.PI/2).translate((b.min.x+b.max.x)/2,0,(b.min.z+b.max.z)/2),plane)
      o.name='Lake outline';this.masks.add(o)
    }
    this.masks.updateMatrixWorld(true)
    this.steam=new Vapore(this.uniforms);this.root.add(this.steam.mesh)
    if(real.water!=null&&!/[?&]torrente=0/.test(globalThis.location?.search||'')){
      this.boats=new Ormeggi(this.uniforms,waterline());own.acquaNavi.value=this.boats.navi
      this.root.add(this.boats.root)
    }
    // Rivers and falls; ?torrente=0 leaves them out (for timing).
    if(real.rivers?.length&&!/[?&]torrente=0/.test(globalThis.location?.search||'')){
      const t=new Torrente(u,this.uniforms,acquaGLSL,true);yield* t.passi;this.streams=t
      for(const m of this.streams.runs)this.add(m,m.name)
      this.root.add(this.streams.root)
    }
    this.eye=new T.Vector3(1e9,0,0);this.look=new T.Quaternion()
    this.size=0
    // A refined still renders again without an update: each sample then finds
    // the one before it, taken from the same place.
    this.sync=()=>{
      const h=this.optics?.previous
      if(h&&h.texture!==own.acquaHist.value){own.acquaHist.value=h.texture;own.acquaVP.value.copy(this.optics.oldVP);own.acquaLens.value.z=1}
    }
  }
  // After the ground, before the sky: hidden water costs no shading.
  add(m,name){m.name=name;m.layers.set(7);m.renderOrder=20;m.onBeforeRender=()=>this.sync();this.root.add(m);return m}
  // Called once per drawn frame before the exposure is set up: optics still
  // holds the last frame's matrix and image.
  // Small machines look at fewer facets and move one wave tile a frame.
  fino(view){
    if(view===this.seen||!view)return
    this.seen=view
    const a=view.air||.93;this.passo=a<1?1:3
    this.own.acquaFine.value.set(...(a<.8?[5,6]:a<1?[6,9]:a<1.2?[8,12]:[10,16]))
  }
  // The sea of the hour: at dawn the wind sleeps, at sunset it goes down.
  mare(){
    const {u,own:w}=this,[lull,calm,breath,reach]=MARE[real.id]||STAGNO,wet=u.rainCloud.value,rest=Math.max(u.dawn?.value||0,.6*u.dusk.value)*(1-wet)
    w.acquaMare.value.set(lull*(1-.55*rest),still(T.MathUtils.clamp((calm+(1-calm)*.55*rest)*(1-.35*wet),.04,.96)),breath*(1-.42*rest),reach)
    // The Hudson carries its surface along, some half a metre a second.
    if(real.id==='ny218')w.acquaCorre.value.set(.21,.42).multiplyScalar(u.clock.value)
  }
  update(game){
    const o=this.optics=game.optics,cam=game.camera,w=this.own,eye=cam.position,h=o.previous
    const cut=eye.distanceToSquared(this.eye)>64||Math.abs(cam.quaternion.dot(this.look))<.985||this.size!==h.width*h.height
    w.acquaHist.value=h.texture
    w.acquaVP.value.copy(o.oldVP)
    w.acquaLens.value.set(this.near??cam.near,cam.far,cut?0:1,0)
    this.near=cam.near
    this.eye.copy(eye);this.look.copy(cam.quaternion);this.size=h.width*h.height
    // Water within reach of the eye.
    let level=real.water!=null?0:null,best=1e9,box=null
    for(const {l,m,s,b} of this.lakes){
      const d=Math.hypot(eye.x-s.center.x,eye.z-s.center.z)-s.radius
      m.visible=d<2600
      if(d<best&&d<600&&real.water==null){best=d;level=l.level;box=b}
    }
    // The wet foot of the shore (pendio.js).
    this.u.lakeLevel.value=level??-1e4
    if(box)this.u.lakeBox.value.set((box.min.x+box.max.x)/2,(box.min.z+box.max.z)/2,(box.max.x-box.min.x)/2+8,(box.max.z-box.min.z)/2+8)
    else this.u.lakeBox.value.set(0,0,1e6,1e6)
    this.near_=level!=null
    this.mare()
    this.fino(game.view)
    if(level!=null||this.streams)this.onde?.update(game.r,this.u.clock.value,this.passo)
    this.bed.update(game,eye)
    if(this.riva?.update(game,this.bed.rect)&&this.streams){this.streams.shore=this.riva.stones;this.streams.at.x=1e9}
    this.ring.update(eye,level??eye.y-6,cut)
    this.streams?.update(game,eye)
    this.boats?.update(eye,this.u.clock.value)
    const style=game.rig.style,u=this.u
    w.acquaMist.value=Math.max(style==='journey'?.75:0,.8*u.mistLift.value)*(1-u.rainCloud.value)
    this.steam.update(eye,level,w.acquaMist.value,style==='journey'?16:55)
  }
}
export function loadAcqua(u,piano=false){
  if(!real||!(real.water!=null||real.lakes?.length||real.rivers?.length||real.falls?.length))return null
  u.lakeLevel??={value:-1e4};u.lakeBox??={value:new T.Vector4()}
  return new Acqua(u,piano)
}
