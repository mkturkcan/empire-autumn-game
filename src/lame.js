// Lame (blades) • real blades of grass near the camera in the light game of a strong Mac (`prati`, leggero.js). Habitat maps, tufts and colours are those of the full
// game (prato.js), the program is a fraction as long: seven corners a blade close by, four farther out (a lozenge, bent in the middle), all light worked out at the corners. The pixel does nothing,
// and nothing is cut out of it (an Apple chip loses its early depth test by `discard`). Where a blade would be much thinner than a pixel the cards of fili.js take
// over, tuft by tuft, over the last six metres.
import * as T from 'three'
import {common} from './light.js'
import {Quadro} from './stima.js'
import {PAVE} from './route.js'

// side of a patch (m); blades per square metre out to D0 (m), from there on fewer with the square of the distance; where they end; blades of a slice; from where four
// corners do; slices of either kind; tufts per square metre
const SIZE=1,RHO=3600,D0=8,OUT=[15,22],SLICE=64,CLOSE=5,CAP=[2400,6000],TUFTS=64
const f=(x,n=2)=>x.toFixed(n)
// more: fieldGLSL and wakeGLSL of prato.js (it imports this module, so it hands them over).
const vertex=more=>common+more+/*glsl*/`
attribute vec4 tile; // corner x z, side of the patch (below zero: four corners a blade), slice and as its fraction the densest spot of the patch
uniform sampler2D capM,mapA,mapB,mapD,mapE,leafM;
uniform vec4 frame,windGust,erbaView;
uniform float damp,rain;
varying vec4 vCol;
uvec3 mescola(uvec3 v){
  v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;
}
void via(){gl_Position=vec4(3.,3.,3.,1.);vCol=vec4(0.);}
void main(){
  float size=abs(tile.z),area=size*size,most=fract(tile.w)*1.0101;
  bool due=tile.z<0.;
  int m=due?4:7,b=gl_VertexID/m,k=gl_VertexID-b*m,idx=b+int(tile.w)*${SLICE};
  float side=due?k==1?-1.:k==2?1.:0.:k==6?0.:float(k&1)*2.-1.,t=due?k==0?0.:k==3?1.:.42:float(k>>1)*.33334;
  // Grass grows in tufts: blade n of a patch is leaf n/T of tuft n%T. So with the distance every tuft loses leaves and none goes as a whole.
  int nt=max(1,int(area*${TUFTS}.*min(1.,1.25*sqrt(most))+.5)),tu=idx%nt;
  uvec2 cell=uvec2(ivec2(floor(tile.xy/size+.5))+32768);
  vec3 r0=vec3(mescola(uvec3(cell,uint(idx))))*(1./4294967296.),h0=vec3(mescola(uvec3(cell,uint(tu)+1048576u)))*(1./4294967296.);
  vec3 r1=fract(r0.yzx*vec3(71.31,113.93,57.77)),r2=fract(r0.zxy*vec3(37.17,91.33,143.91));
  float rank=(float(idx)+.5)/area,ang=r0.z*6.2832,rim=sqrt(r0.x),stray=1.15/sqrt(min(${TUFTS}.,(float(tu)+.5)/area));
  vec2 away=vec2(cos(ang),sin(ang)),root=tile.xy+fract(vec2(.7548776662,.5698402910)*float(tu)+vec2(cell)*vec2(.618034,.381966)+(h0.xy-.5)*stray/size)*size+away*rim*.085,tv=root-cameraPosition.xz;
  float dist=length(tv),want=${f(RHO,1)}*most*min(1.,sq(${f(D0)}/dist))*(1.-smoothstep(${f(OUT[0])},${f(OUT[1])},dist));
  if(rank>=want){via();return;}
  vec2 uv=vec2(root.x-frame.x,frame.y-root.y)*frame.z+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.49){via();return;}
  vec4 A=textureLod(mapA,uv,0.);
  // Thin ground carries fewer tufts, not thinner ones: half of the thinning falls on whole tufts.
  float hc=A.g*1.6,part=sqrt(min(1.,A.r/max(most,.004)));
  want*=part*smoothstep(0.,.22,part*1.25-h0.y);
  if(rank>=want||hc<.02){via();return;}
  vec4 G=textureLod(capM,uv,0.);
  // (g: metres from the middle of the road in 1/32, 0 on the road itself: half of it is where the edge runs between two texels)
  if(G.g<${f(PAVE*16,1)}){via();return;}
  vec4 B=textureLod(mapB,uv,0.),D=textureLod(mapD,uv,0.),E=textureLod(mapE,uv,0.);
  // (beside the pavement the map mixes in the road, which has no colour: black blades along the edge)
  B.rgb/=max(.5,min(1.,G.g*${f(1/(PAVE*32),5)}));
  vec2 ln=D.rg*2.-1.;
  float cut=D.a,tall=smoothstep(.2,.45,hc),h1=fract(h0.x*7.31+h0.z*3.7),grow=smoothstep(0.,.45,1.-rank/want);
  // The first few of every square metre are fallen leaves that hang between the blades, the next ones stems with a seed head: both outlast the rest far out.
  float russet=smoothstep(.6,.78,A.b)*tall,leaves=mix(90.,45.,tall)*A.a*(1.-snowCover);
  bool foglia=rank<leaves,culm=!foglia&&rank<leaves+mix(9.,48.,russet)*tall;
  float dry=max(step(r1.y,sat(max(B.a+(h0.z-.5)*mix(.5,.85,tall),.05))),step(.3,snowCover));
  // Length: most blades reach the top of the stand, a skirt of short ones. New ones come up from below.
  float L=hc*mix(mix(.55,1.3,sqrt(r1.x))*mix(.82,1.2,h1),mix(.75,1.4,r1.x)*mix(.8,1.25,h1),cut)*mix(.35,1.,grow);
  if(culm){L=max(L,hc)*1.25;if(due&&side!=0.)t=.8;}
  // In snow a tuft stands six to thirteen centimetres deep in it, and the stand ends in single stalks, not along a line.
  float deep=snowCover*mix(.06,.13,h0.x);
  if(snowCover>.01&&L-deep<.03+.3*r1.z*r1.z){via();return;}
  // Half its width. One tuft in four has broad leaves (fescue, orchard grass), one in four hairs.
  float W=mix(.0026,.0022,cut)*mix(.62,1.,smoothstep(.025,.09,L))*mix(.75,1.3,r2.y)*(h1<.27?1.4:h1>.74?.7:1.);
  // How it bends, one vector in radians: outward from its tuft, with the lie of the stand, with the wind (it leans with the gust, a wave runs through, each trembles
  // for itself), away from a car that comes by, and flat where a wheel has gone.
  float aw=ang+(r2.z-.5)*2.6;
  vec2 rad=vec2(cos(aw),sin(aw)),K=ln*(.5+r1.z)*mix(1.3,.9,cut)+rad*mix(.12,1.05,r1.z*r1.z)+away*rim*mix(.75,.5,cut);
  if(culm)K*=.35;
  float blow=min(1.,windGust.z*.09)*(.55+.6*windGust.w)*mix(.35,1.3,smoothstep(.06,.5,L)),wave=dot(root,windGust.xy)*.55;
  K+=windGust.xy*blow*(.42+.3*sin(clock*2.1-wave+r2.y*1.2)+.16*sin(clock*3.7-wave*2.3+r0.y*4.))+vec2(-windGust.y,windGust.x)*blow*.1*sin(clock*6.1+r1.x*40.);
  vec2 push=wake(root,playerPos.xz,playerDir.xz,erbaWake.z);
  for(int i=0;i<6;i++)if(cars[i].x<9000.)push+=wake(root,cars[i].xz,axes[i].xz,17.)*.8;
  K+=push*2.2;
  vec3 run=orma(root);
  if(run.z>0.){K=mix(K,run.xy*(1.35+.9*r1.y)+rad*.45,run.z);L*=1.-.22*run.z;}
  float load=.7*rain+.8*snowCover+.2*damp,kap=length(K);
  vec2 dir=kap>1e-3?K/kap:rad;
  kap=min(kap*(1.+.4*load)+load*mix(.85,.22,cut),2.6)+.05;
  if(foglia){L=mix(.055,.1,r1.x);W=.4*L;kap=.7+.6*r1.y;}
  // It stands first and arches over in its upper half: a curve from upright to where the tip of an arc of that bend lies.
  vec2 su=foglia?vec2(1.,.35-.7*r2.x):vec2(.12*kap,1.),cima=foglia?vec2(1.,-.1):vec2(1.-cos(kap),sin(kap))/kap,xy=(su*t+(cima-su)*t*t)*L,tn=su+2.*t*(cima-su);
  if(foglia)xy.y+=hc*mix(mix(.4,.02,tall),mix(.95,.4,tall),r2.y);
  vec3 tang=normalize(vec3(dir.x*tn.x,tn.y,dir.y*tn.x));
  float tw=(r2.y-.5)*1.7+(r1.z-.25)*1.6*t,c=cos(tw),s=sin(tw);
  vec3 S=vec3(-dir.y*c-dir.x*s,foglia?.5*(r2.z-.5):0.,dir.x*c-dir.y*s);
  S=normalize(S-tang*dot(S,tang));
  vec3 N=cross(S,tang),sv=vec3(-tv.y,0.,tv.x)/max(dist,.01);
  // Seen on edge a blade is less than a pixel: it turns a little to the eye, a good deal farther out.
  vec3 Q=normalize(mix(S,dot(S,sv)<0.?-sv:sv,foglia?0.:mix(.3,.9,smoothstep(3.,12.,dist))));
  // Parallel-sided, then tapering to a point; the stem thin with a spindle on top; the leaf oval. Never under a pixel.
  float prof=t>.99?0.:foglia?t<.01?.25:t<.4?1.:.8:culm?t<.6?.4:1.7:t<.01?.75:t<.6?1.:.7;
  xy.y-=deep;
  float w=max(W*prof*(due?1.3:1.),(due?.8:.56)*erbaView.x*dist*(t>.99?0.:mix(1.,.8,t)));
  vec3 P=vec3(root.x+dir.x*xy.x,G.r-.012+xy.y,root.y+dir.y*xy.x)+Q*w*side;
  // Colour: that of the tuft; blades of one tuft differ little.
  float tone=mix(.76,1.24,h1)*mix(.86,1.14,r2.z);
  vec3 live=B.rgb*B.rgb*.4*mix(vec3(.72,.9,1.12),vec3(1.34,1.12,.78),h0.x),straw=strawTint(sat(A.b+(h0.y-.5)*.3),r1.z);
  // Even in a green lawn one blade in seven has turned yellow; the sheath is pale at the root, the tip dies first.
  live=mix(live,vec3(.21,.185,.05),.75*step(fract(r1.y*7.93),.25*h0.z*h0.z+.07));
  float sere=dry>.5||culm?1.:max(smoothstep(.55,1.,t)*smoothstep(.4,.95,r1.z),.55*cut*step(.99,t));
  vec3 rho=mix(live*mix(vec3(1.35,1.18,1.),vec3(1.),min(1.,t*3.)),straw,sere)*tone;
  if(culm&&t>.6)rho=mix(mix(vec3(.38,.31,.19),vec3(.27,.19,.11),h0.y),vec3(.4,.31,.22),russet)*tone;
  if(foglia){vec4 lv=textureLod(leafM,uv,0.);rho=mix(lv.a>.02?lv.rgb/lv.a:vec3(.36,.21,.07),vec3(.21,.115,.06),r2.x<.6?.9:.25*r2.y)*mix(.6,1.3,r1.y);sere=.35;}
  rho*=mix(vec3(1.),vec3(.45,.42,.44),snowCover*step(.5,sere)); // (what looks out of the snow is last summer's, grey and brown)
  rho=soak(rho,sere,damp)*(1.+.3*damp*t*t*(1.-sere));
  // Light is taken up on its way down through the stand, the more the lower the sun; clumps toward the sun cover everything below their shadow line.
  float high=xy.y/max(hc,.02),stand=sat(A.r*(.55+hc*2.2)),low=1.-min(1.,high),ao=exp(-1.55*stand*low);
  float vis=E.g*cloudShade(P)*autoShade(P)*exp(-.8*stand*low/max(.36,sun.y))*mix(.3,1.,smoothstep(-.12,.3,(xy.y-E.r*1.6)/max(hc,.04)+.1));
  // A tuft is a small dome: one flank in the sun, one in its own shade.
  vec3 dome=normalize(vec3(ln.x*.8*(1.-cut)+away.x*rim*.6,1.,ln.y*.8*(1.-cut)+away.y*rim*.6));
  vis*=mix(1.,(sat(dot(dome,sun))+.2)/(sun.y+.2),.6);
  vec3 V=normalize(cameraPosition-P),nf=dot(N,V)<0.?-N:N;
  nf=normalize(nf+S*side*.5); // folded along the midrib: one half takes the light, the other the shade
  vec3 amb=ambientLight(normalize(nf*.6+vec3(0.,.75,0.)),P)*ao,kl=keyLight*vis,H=normalize(sun+V);
  float nl=dot(nf,sun),fr=.04+.96*pow(1.-max(0.,dot(V,H)),5.);
  vec3 sole=kl*(rho*sat(nl*.88+.12)+through(rho,sere)*sat(-nl)+fr*pow(sat(abs(dot(nf,H))),22.)*mix(.55,.9,damp)*(1.-.6*rainCloud));
  vec3 col=rho*amb+sole+amb*damp*(1.-snowCover)*.3*pow(1.-abs(dot(nf,V)),5.)*t*step(.35,r2.y);
  // A collar of snow round its foot, in the shade of the hollow there, and a load on the outer half of one blade in three.
  if(snowCover>.01)col=mix(col,vec3(.755,.857,1.)*(ambientLight(vec3(0.,1.,0.),P)*mix(.75,1.,t)+keyLight*E.g*cloudShade(P)*mix(.12,.5,t)),snowCover*max(.85*smoothstep(.05,-.02,xy.y),.75*step(r2.y,.34)*smoothstep(.4,.9,t)));
  vCol=vec4(aerial(col,P),1.);
  // (what the fine contact shadows may take away: graffio.js)
  if(sunTrace>.5)vCol.a+=min(.94,dot(sole,vec3(.2126,.7152,.0722))/max(1e-4,dot(col,vec3(.2126,.7152,.0722))));
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}`
const fragment='varying vec4 vCol;\nvoid main(){gl_FragColor=vCol;}'

// The corners of a blade follow from their number alone; the triangles are the same for every slice.
function fetta(m){
  const idx=[];if(m===4)for(let b=0;b<SLICE;b++){const o=b*4;idx.push(o,o+1,o+2,o+1,o+3,o+2)}else for(let b=0;b<SLICE;b++){const o=b*m;for(let r=0;r<(m>>1)-1;r++){const a=o+2*r;idx.push(a,a+1,a+2,a+1,a+3,a+2)}idx.push(o+m-3,o+m-2,o+m-1)}
  const g=new T.InstancedBufferGeometry();g.setIndex(idx);g.boundingSphere=new T.Sphere(new T.Vector3(),1e9);return g
}
// What the card knows and the processor does not: how dense the grass really stands on every patch. Asked once after every survey (each sixteen metres of the way)
// and without waiting: the answer comes some pictures later, until then the estimate of stima.js holds, which sends seven blades in eight for nothing.
class Conta{
  constructor(){this.known=new Map();this.map=null;this.busy=false;this.epoch=this.news=0}
  async ask(r,near){
    if(this.busy||!r?.readRenderTargetPixelsAsync||this.epoch===near.epoch)return
    this.busy=true;const e=near.epoch,s=near.size,f=near.frame.toArray(),px=this.spare??new Uint8Array(s*s*4);this.spare=null
    try{await r.readRenderTargetPixelsAsync(near.bake,0,0,s,s,px,undefined,0);this.spare=this.map?.px??null;this.map={px,s,f};this.epoch=e;this.known.clear();this.news++} // (the same ground gives the same number again; what had not arrived the last time is there now)
    catch{this.epoch=e}finally{this.busy=false}
  }
  // The densest spot of a patch of this size, 0..255; -1: not known.
  most(i,j,SIZE){
    const k=(i*65536+j)*8+SIZE,a=this.known.get(k);if(a!==undefined)return a
    const m=this.map;if(!m)return -1
    const {px,s,f}=m,x=(i*SIZE-f[0])*f[2]*s+.5*s,y=(f[1]-(j+1)*SIZE)*f[2]*s+.5*s,n=SIZE*f[2]*s,x0=Math.floor(x-.5),y0=Math.floor(y-.5),x1=Math.ceil(x+n+.5),y1=Math.ceil(y+n+.5)
    if(x0<0||y0<0||x1>s||y1>s)return -1
    let v=0;for(let b=y0;b<y1;b++)for(let a=x0;a<x1;a++)v=Math.max(v,px[4*(b*s+a)])
    this.known.set(k,v);return v
  }
}
export class Lame{
  constructor(u,maps,more){
    this.da=[u,maps,more] // (for the bench of the workshop, which builds it anew with a new text)
    this.root=new T.Group();this.root.name='Prato • lame'
    this.material=new T.ShaderMaterial({uniforms:{...u,...maps},vertexShader:vertex(more),fragmentShader:fragment,side:T.DoubleSide});this.material.name='Prato lame'
    this.draws=[7,4].map((c,k)=>{
      const g=fetta(c),tile=new T.InstancedBufferAttribute(new Float32Array(CAP[k]*4),4);tile.setUsage(T.DynamicDrawUsage);g.setAttribute('tile',tile);g.instanceCount=0
      const m=new T.Mesh(g,this.material);m.name='Prato • lame '+c;m.frustumCulled=false;m.layers.set(7);m.renderOrder=2.9+k*.05;m.matrixAutoUpdate=false;this.root.add(m)
      return {m,tile,cap:CAP[k],n:0}
    })
    this.patch=new Quadro(SIZE);this.conta=new Conta();this.seen={x:1e9,z:1e9,a:9,b:9,fov:0}
    // The most that may stand in a patch whose nearest point is q quarter metres off.
    this.share=Float32Array.from({length:OUT[1]*4+8},(_,q)=>{const r=Math.max(.01,q*.25),s=Math.min(1,Math.max(0,(r-OUT[0])/(OUT[1]-OUT[0])));return Math.min(1,(D0/r)**2)*(1-s*s*(3-2*s))})
  }
  // r, near: the renderer and the fine survey of prato.js.
  update(cam,eye,r,near){
    const e=cam.matrixWorld.elements,S=this.seen,R=OUT[1],C=this.conta;C.ask(r,near)
    if(S.news===C.news&&S.fov===cam.fov&&Math.abs(eye.x-S.x)+Math.abs(eye.z-S.z)<.4&&Math.abs(e[8]-S.a)+Math.abs(e[10]-S.b)<.009)return
    S.news=C.news;S.fov=cam.fov;S.x=eye.x;S.z=eye.z;S.a=e[8];S.b=e[10]
    const fl=Math.max(.05,Math.hypot(e[8],e[10])),fx=-e[8]/fl,fz=-e[10]/fl,ta=Math.tan(cam.fov*Math.PI/360)*cam.aspect*1.06/Math.max(.3,fl),cc=1/Math.hypot(1,ta),sc=ta*cc,h=SIZE*.5,steep=Math.abs(e[9])>.55
    for(const d of this.draws)d.n=0
    for(let i=Math.floor((eye.x-R)/SIZE);i<=Math.floor((eye.x+R)/SIZE);i++)for(let j=Math.floor((eye.z-R)/SIZE);j<=Math.floor((eye.z+R)/SIZE);j++){
      const cx=(i+.5)*SIZE-eye.x,cz=(j+.5)*SIZE-eye.z
      if(!steep&&Math.abs(cx*fz-cz*fx)*cc-(cx*fx+cz*fz)*sc>SIZE*.71+.8)continue
      const ox=Math.max(0,Math.abs(cx)-h),oz=Math.max(0,Math.abs(cz)-h),near=Math.max(0,Math.sqrt(ox*ox+oz*oz)-.4),w=this.share[near*4|0]
      if(!w)continue
      let most=C.most(i,j,SIZE);if(most<0)most=this.patch.at(i,j)&255;if(!most)continue
      const slices=Math.ceil(RHO*most/255*w*SIZE*SIZE/SLICE),close=near<CLOSE,d=this.draws[close?0:1],a=d.tile.array
      for(let q=0;q<slices&&d.n<d.cap;q++){const o=d.n++*4;a[o]=i*SIZE;a[o+1]=j*SIZE;a[o+2]=close?SIZE:-SIZE;a[o+3]=q+most*.003882} // (the densest spot of the patch as the fraction)
    }
    this.verts=SLICE*(this.draws[0].n*7+this.draws[1].n*4)
    for(const d of this.draws){
      d.m.geometry.instanceCount=d.n;d.m.visible=d.n>0
      if(d.n){d.tile.clearUpdateRanges();d.tile.addUpdateRange(0,d.n*4);d.tile.needsUpdate=true}
    }
  }
}
