// Cascate • every reach of the real streams that falls: Bastion Falls at the
// hairpin of NY-23A, Fawn's Leap, the Flume and High Falls on the Ausable,
// Cascade Falls above the lakes, and the nameless steps in between. The lidar
// gives the drop and its length; here it becomes ledges of wet bedrock with
// the water going over them in strands. A pattern on the water sits at its
// own fall time (tau), so it slides over the treads and accelerates at g down
// the risers.
import * as T from 'three'
import {real,otherRoad,farHeight} from './route.js'
import {common} from './light.js'
import {ventoGLSL} from './vento.js'
import {scanTexture} from './scan.js'
import {drawn} from './guado.js'
import {salto,masse,terra,plan,saltoMaterials,geometry} from './salto.js'
import {cespugli,cespugliMaterial} from './cespugli.js'
import {tronchi,posa} from './tronco.js'
import {intera} from './primo.js'
import {scendi,satt,prenota} from './cantina.js'

const hash=(a,b=0,c=0)=>{const v=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453;return v-Math.floor(v)}
const clamp=(v,a,b)=>v<a?a:v>b?b:v
const vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(a,b)=>hash(a,b,3.7);return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v}

const rockVertex=/*glsl*/`
attribute vec2 wetness;
varying vec3 P,N;varying vec2 W;
void main(){
  P=position;N=normal;W=wetness;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}
`
const rockFragment=/*glsl*/`
varying vec3 P,N;varying vec2 W;
uniform sampler2D cascRock,cascRockN,cascMoss;
uniform float damp;
void main(){
  vec3 g=normalize(N);if(!gl_FrontFacing)g=-g;
  vec3 view=cameraPosition-P;float range=length(view);vec3 v=view/max(range,.001);
  vec3 w=pow(abs(g),vec3(5.));w/=w.x+w.y+w.z;
  vec2 a=P.zy*.31,b=P.xy*.31,c=P.xz*.31;
  vec3 col=texture2D(cascRock,a).rgb*w.x+texture2D(cascRock,b).rgb*w.z+texture2D(cascRock,c).rgb*w.y;
  vec3 ta=texture2D(cascRockN,a).xyz*2.-1.,tb=texture2D(cascRockN,b).xyz*2.-1.,tc=texture2D(cascRockN,c).xyz*2.-1.;
  vec3 n=normalize(g+(vec3(0.,ta.y,ta.x)*w.x+vec3(tb.x,tb.y,0.)*w.z+vec3(tc.x,0.,tc.y)*w.y)*1.1);
  vec4 f=texture2D(fields,P.xz*.11+P.y*vec2(.17,.09)),f2=texture2D(fields,vec2(P.x+P.z,P.y*5.)*.043);
  col=regionalRock(col*1.35,P,f.a,f.b);
  // Bedding: joints between the beds are dark slots.
  float joint=smoothstep(.3,.42,abs(fract(P.y*1.55+(f.r-.5)*1.4)-.5));
  float ao=mix(1.,.5,joint*(1.-w.y))*mix(.75,1.,f2.g);
  float wet=max(1.-smoothstep(.25,1.,W.x+.7*(f.g-.5)),.7*damp);
  col*=mix(1.,.36,wet);
  float moss=smoothstep(.5,.66,f.b*.6+.45*g.y*(1.-.5*wet)+.25*(f.a-.5))*(1.-.5*snowCover)*smoothstep(.05,.45,W.x);
  col=mix(col,texture2D(cascMoss,P.xz*.4+P.y*.2).rgb*vec3(1.3,1.5,.9),moss*.8);
  float sh=surfaceLight(P,g);
  float snow=snowCover*smoothstep(.35,.7,g.y+.4*(f.a-.5))*smoothstep(.05,.5,W.x);
  col=mix(col,vec3(.8,.83,.88),snow);
  vec3 lit=col*(ambientLight(n,P)*ao+keyLight*sat(dot(n,sun))*sh);
  // The film of water: sky light at a glance, a sharp glint toward the sun.
  float gloss=wet*(1.-moss*.7)*(1.-snow);
  float fr=.03+.6*pow(1.-sat(dot(n,v)),5.);
  vec3 R=reflect(-v,n);
  lit+=gloss*fr*bounce*(.35+.65*sat(R.y*1.5+.3))*1.3;
  lit+=gloss*keyLight*sh*pow(sat(dot(R,sun)),140.)*1.6;
  gl_FragColor=vec4(aerial(lit,P),1.);
}
`
const fallVertex=/*glsl*/`
attribute vec4 fall;attribute vec3 seed;
varying vec3 P,N;varying vec4 F;varying vec3 S;
void main(){
  P=position;N=normal;F=fall;S=seed;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}
`
const fallFragment=/*glsl*/`
varying vec3 P,N;varying vec4 F;varying vec3 S; // S: seed, 0..1 to the edge, s since it landed
uniform float rain,damp;
void main(){
  vec3 view=cameraPosition-P;float range=length(view);vec3 v=view/max(range,.001);
  float u=F.x,tau=F.y,drop=F.z,riser=F.w,edge=S.y;
  float full=max(rain,.5*damp);
  // Notches in the lip hold the strands in place all the way down.
  float notch=texture2D(fields,vec2(u*.052+S.x,S.x*3.+.31)).r*.6+texture2D(fields,vec2(u*.21+S.x,.77-S.x)).b*.4;
  float run=tau-clock;
  // Bends the fine fields, so no repeat of theirs lines up across the sheet.
  float bend=texture2D(fields,vec2(u*.047+S.x*1.7,run*.0625)).r;
  float sway=(texture2D(fields,vec2(u*.31+S.x,run*.0625)).g-.5)*.13*sqrt(max(0.,drop)+.05);
  float body=texture2D(fields,vec2((u+sway)*.62+S.x+1.9*bend,run*.4375)).b;
  float lace=texture2D(fields,vec2((u+sway)*1.9+.35*body+3.1*bend,run*1.125)).a;
  float fine=texture2D(fields,vec2((u-sway)*4.7+5.3*bend,run*2.25)).a;
  // Seeds from 10 up: a nameless brook, a few threads until it rains; from
  // 20 up the great falls, broad even in a dry October.
  float famous=step(19.5,S.x);
  float have=smoothstep(.36,.62,notch+.07*famous-.1*(step(9.5,S.x)-famous)*(1.-full)+.12*full+.12*(1.-riser)+.03*sqrt(max(0.,drop))-.9*smoothstep(.58,.97,edge+.5*(bend-.5)));
  float thick=.5*body+.32*lace+.18*fine;
  // Air: clear over the lip, torn white on the way down, clearing again as
  // it slides along the next ledge.
  float air=mix(exp(-S.z*.75),1.,smoothstep(.04,.75,drop));
  // Heavy strands fall as a closed veil, thin ones tear into threads; on the
  // ledges and over the lips a closed film.
  float film=smoothstep(.03,.24,have);
  float a=mix(film,smoothstep(.29,.63,thick-.32+.52*have+.05*full)*smoothstep(.02,.2,have),riser*smoothstep(.02,.6,drop));
  float ice=0.,core=.5;vec2 lump=vec2(0.);
  if(snowCover>.01){
    // Frozen curtains hang on both sides of what still runs: columns grown
    // from drips, thick at the lip, open to the rock between their tips.
    vec2 h=vec2(u*.83+S.x,tau*.11+drop*.021),h2=vec2(u*2.7+S.x,tau*.23+drop*.05);
    float col=texture2D(fields,h).b,rib=texture2D(fields,h2).a;
    float hang=col*.6+rib*.4;
    ice=snowCover*smoothstep(.34,.45,hang+.24*(1.-have)*step(.2,notch)+.07-.045*drop-.5*smoothstep(.5,.95,edge+.6*(col-.5)))*(1.-smoothstep(.62,.8,have*thick*1.4));
    lump=vec2(texture2D(fields,h+vec2(.012,0.)).b-col,texture2D(fields,h2+vec2(.02,0.)).a-rib);
    core=hang;
    a=max(a*(1.-.5*snowCover),ice);
  }
  a=max(a,film*.9*smoothstep(160.,480.,range));
  float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+fract(clock*7.31)+shadeSpin);
  if(a<mix(.5,grain,.85))discard;
  vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
  float relief=(lace-.5)*1.4+(fine-.5)*.8;
  vec3 flat_=n,T=normalize(vec3(n.z,0.,-n.x)+1.e-4);
  n=normalize(n+vec3(relief*.5,relief*.25,-relief*.4)*(1.-ice)-T*(lump.x*7.+lump.y*4.)*ice);
  shadeLite=true;
  float sh=surfaceLight(P+vec3(0.,.1,0.),n);
  float mu=sat(dot(-v,sun));
  // Falling water is a cloud of drops: bright all round, brighter still
  // against the sun.
  vec3 key=mix(keyLight,vec3(dot(keyLight,vec3(.3,.59,.11))),.4);
  vec3 day=ambientLight(normalize(n+vec3(0.,.6,0.)),P)+key*sh*(.15+.4*sat(dot(n,sun)*.6+.4)+.24*mu*mu*mu);
  float w=smoothstep(.33,.64,thick+.46*(air-.62)+.12*have*air),away=smoothstep(160.,480.,range);
  w=mix(w,.55+.3*air,away); // the mean of what a far pixel holds
  vec3 white=day*mix(vec3(.36,.4,.41),vec3(.82,.86,.88),smoothstep(.34,.72,thick+.1*have))*(.74+.5*lace);
  float F0=.02+.98*pow(1.-sat(dot(n,v)),5.);
  // The film: dark wet rock through tea-brown water under a grazing sky.
  vec3 c=day*vec3(.07,.055,.036)*(.5+body)+bounce*F0*.8+keyLight*sh*.35*pow(sat(dot(reflect(-v,n),sun)),90.);
  c=mix(c,white,w);
  if(ice>.01){
    // Clear blue-green cores, milky ribs, powder on whatever faces up.
    vec3 glass=day*mix(vec3(.2,.31,.35),vec3(.6,.69,.74),smoothstep(.4,.62,core))+bounce*(.05+.5*F0);
    glass+=keyLight*sh*.7*pow(sat(dot(reflect(-v,n),sun)),60.);
    glass=mix(glass,day*vec3(.84,.87,.92),smoothstep(.45,.8,flat_.y+.5*(core-.5)));
    c=mix(c,glass,ice);
  }
  gl_FragColor=vec4(aerial(c,P),mix(.9,1.,ice));
}
`
const mistVertex=/*glsl*/`
attribute vec4 puff;attribute vec3 breath;
uniform vec4 windGust;
${ventoGLSL}
varying vec2 q;varying float k,life,wide;varying vec3 P;
void main(){
  life=fract(clock*breath.x+breath.y);wide=puff.w; // (below nought: steam over a lake, acqua.js)
  float w=abs(wide),r=w*(.45+.9*life);
  vec3 o=puff.xyz+ventoPlume(puff.xz,life/breath.x)*(.15*min(w,2.))+vec3(0.,(.15+.75*life)*w*.6,0.);
  vec3 right=normalize(cross(vec3(0.,1.,0.),cameraPosition-o)),up=vec3(0.,1.,0.);
  q=position.xy;P=o+(right*q.x+up*q.y*.8)*r;
  if(wide<0.)P=vec3(o.x,puff.y,o.z)+right*(2.6*q.x*r)+up*(.34*(q.y+.96)*r);
  k=breath.z*smoothstep(0.,.2,life)*(1.-smoothstep(.45,1.,life));
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}
`
const mistFragment=/*glsl*/`
uniform sampler2D acquaHist;uniform mat4 acquaVP;uniform vec4 acquaLens;
varying vec2 q;varying float k,life,wide;varying vec3 P;
void main(){
  float r=dot(q,q),w=abs(wide),a;
  if(wide<0.){
    // Steam on a lake lies in flat shreds: thickest just over the water, torn along the top, running out at both ends. (As round puffs like the spray of a fall
    // it stood on the dark lake as a row of pale balls, out of focus, ny73 5500 after rain.)
    float h=.5+.5*q.y,e=1.-q.x*q.x;
    vec2 u=vec2(q.x*.1,q.y*.045-q.x*.02)+P.xz*.0113;
    float n=.65*texture2D(fields,u+vec2(life*.045,-life*.02),2.).b+.35*texture2D(fields,u*2.7+vec2(-life*.06,life*.05)+.37,2.).g,top=mix(.3,1.,smoothstep(.36,.62,n));
    a=.92*e*e*smoothstep(0.,.36,h)*(1.-smoothstep(.14*top,top,h))*smoothstep(.3,.7,n);
  }else{
    if(r>1.)discard;
    a=(1.-r)*(1.-r)*(.35+.9*texture2D(fields,q*.06+vec2(life*.05,-life*.08)+P.xz*.009,2.).b);
  }
  vec3 v=normalize(cameraPosition-P);
  // Never a sheet before the lens: wide ones thin out from farther off.
  a*=k*smoothstep(.8+.5*w,3.+2.2*w,length(cameraPosition-P))*(1.-.6*snowCover);
  // It thins out against whatever stands behind it: the depth of the last
  // frame (acqua.js), read where this point was then.
  if(acquaLens.z>.5&&passId<.5){
    vec4 A=acquaVP*vec4(P,1.);vec2 s=A.xy/max(A.w,.01)*.5+.5;
    if(A.w>.1&&max(abs(s.x-.5),abs(s.y-.5))<.5){
      float e=textureLod(acquaHist,s,0.).a;e*=e*.3156167;
      a*=smoothstep(0.,1.,(acquaLens.y/(e*(acquaLens.y-acquaLens.x)/acquaLens.x+1.)-A.w)/(.6+.25*w));
    }
  }
  if(a<.003)discard;
  shadeLite=true;
  float mu=sat(dot(-v,sun));
  vec3 c=bounce*1.1+keyLight*staticShadow(P)*(.2+.34*mu*mu*mu);
  gl_FragColor=vec4(aerial(c*.85,P),a);
}
`

export const mistMaterial=uniforms=>new T.ShaderMaterial({name:'Cascate • mist',uniforms,vertexShader:'uniform float clock;'+mistVertex,fragmentShader:common+mistFragment,transparent:true,depthWrite:false,side:T.DoubleSide,
  blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
export function mistGeometry(puffs,breath){
  const q=new T.InstancedBufferGeometry()
  q.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));q.setIndex([0,1,2,0,2,3])
  q.setAttribute('puff',new T.InstancedBufferAttribute(puffs,4));q.setAttribute('breath',new T.InstancedBufferAttribute(breath,3))
  return q
}
// ---- the ledges
// c: a course (torrente.js), from..to: the points of one steep run.
// fall: the mapped name when these are the ledges of a real waterfall.
function ledges(c,from,to,spread,seed,fall){
  const a=Math.max(0,from-1),h0=c.L[a],hE=c.L[to]-h0,top=c.p[a][1],end=c.p[to][1],H=top-end
  const at=h=>{
    let i=a;const s=h+h0;while(i<c.n-2&&c.L[i+1]<s)i++
    const t=(s-c.L[i])/Math.max(.01,c.L[i+1]-c.L[i]),p=c.p[i],q=c.p[i+1]
    return {x:p[0]+(q[0]-p[0])*t,y:p[1]+(q[1]-p[1])*clamp(t,0,1),z:p[2]+(q[2]-p[2])*t,dx:c.D[2*i],dz:c.D[2*i+1]}
  }
  // A nameless brook hops down in low steps close to the slope; only the
  // real falls stand out from it.
  const plain=!fall&&/^(stream|creek|brook)?$/i.test(c.name||'')
  const mean=H/Math.max(3,hE),K=clamp(Math.round(H/(plain?(mean>.42?1.9:1.4):mean>.42?3.5:2)),1,40)
  const w=Array.from({length:K},(_,k)=>.3+1.5*hash(seed,k,1)**2),W=w.reduce((x,y)=>x+y,0)
  const levels=[top];let run=0;for(const v of w){run+=v;levels.push(top-H*run/W)}
  // A riser stands where the survey has come down to the next ledge, so the
  // rock is always in front of the drawn slope, never under it.
  const foot=y=>{let h=0;while(h<hE&&at(h).y>y)h+=.25;return h}
  const rows=[],pools=[],v0=1.5;let tau=0,h=-2.6
  // A steep brook never clears between two drops.
  let age=3;const calm=clamp(1.5-2.6*mean,.12,1),slab=clamp(1.9*mean-.45,0,.6)
  const row=(h,y,drop,riser,k,dt)=>{tau+=dt;age=riser?age:age+dt*calm;rows.push({h,y,drop,riser,k,tau,age})}
  row(h,top-.5,0,0,0,0);row(-.8,top-.06,0,0,0,1.2);h=-.8
  for(let k=0;k<K;k++){
    const y=levels[k],next=levels[k+1],D=y-next,edge=Math.max(h+.7,foot(next+.12*D)),n=Math.max(1,Math.ceil((edge-h)/1.3))
    // A steep bed is sloping slabs between short drops: the tread follows the
    // survey down part of the way, or from below only a stair of separate
    // white blocks is seen.
    let y1=y
    for(let i=1;i<=n;i++){const q=h+(edge-h)*i/n;y1=Math.min(y1-.05*(edge-h)/n,Math.max(at(q).y+.1,y-slab*D));row(q,y1,y-y1>.3?.5*(y-y1):0,0,k,(edge-h)/n/(v0+2.5*Math.sqrt(y-y1)))}
    const m=clamp(Math.ceil(D/.45),4,18);let last=0
    for(let i=1;i<=m;i++){const t=i/m,s=(y1-next+.1)*t,fallen=(Math.sqrt(v0*v0+19.62*s)-v0)/9.81;row(edge+.16*D*t,y1-s,s,1,k,fallen-last);last=fallen}
    h=edge+.16*D;pools.push({h,y:next,D});age=0
  }
  row(h+1.6,end-.25,0,0,K,1);row(h+3,end-.9,0,0,K,1)
  const half=c.half*spread,flank=half+(c.half>4?4.2:3)
  // Bedded, blocky rock: every layer steps in or out, joints run up the face.
  const push=(t,y)=>(vn(t*.33+seed,y*.21)-.5)*1.5+(hash(Math.floor(y*1.55+vn(t*.13,seed)*1.6),seed)-.5)*.6+(hash(Math.floor(t*.55+vn(seed,y*.3)),Math.floor(y*.7),seed)-.5)*.45
  const rock={pos:[],w:[],idx:[]},water={pos:[],f:[],s:[],idx:[]},NR=30,NW=24,sd=hash(seed,5)+(fall||/Cascade/.test(c.name||'')?20:plain?10:0)
  // Ledges tilt and break along the lip: no step runs level across.
  const gap=k=>k<0||k>=K?0:levels[k]-levels[k+1]
  const tilt=(k,t)=>k<=0||k>=K?0:(vn(t*.27+seed*1.3,k*3.7)-.5)*1.1*Math.min(2.2,gap(k),gap(k-1))+(hash(Math.floor(t*.42+vn(k,seed)),k,seed)-.5)*.34*Math.min(2,gap(k),gap(k-1))
  const front=new Float64Array(NW+1)
  rows.forEach((r,j)=>{
    const lip=r.riser?1:.35,D=gap(r.k),part=D?clamp((levels[r.k]-r.y)/Math.max(.1,D),0,1):0,warp=t=>tilt(r.k,t)*(1-part)+tilt(r.k+1,t)*part
    // The flanks run out into the drawn slope on their own side.
    const c0=at(r.h),lie=[-1,1].map(s=>Math.min(r.y,drawn(c0.x-c0.dz*flank*s,c0.z+c0.dx*flank*s)))
    for(let i=0;i<=NR;i++){
      const t=(i/NR*2-1)*flank,o=Math.abs(t)/half,q=at(r.h+push(t,r.y)*lip),dry=clamp((o-.85)/.6,0,1)
      // Flanks climb out of the water; the last column dives into the bank.
      const s=clamp((dry-.25)/.75,0,1)
      const y=(r.y+warp(t)+.5*dry*vn(t*.6+seed,r.h*.5))*(1-s)+(lie[t<0?0:1]-(i===0||i===NR?1.4:.1))*s+(vn(t*1.1,r.h*1.3+seed)-.5)*.22-.05
      rock.pos.push(q.x-q.dz*t,y,q.z+q.dx*t);rock.w.push(dry,r.riser)
      if(i&&j){const b=j*(NR+1)+i,a=b-NR-1;rock.idx.push(a-1,a,b-1,b-1,a,b)}
    }
    for(let i=0;i<=NW;i++){
      const t=(i/NW*2-1)*half,out=r.riser?.1+.3*Math.sqrt(r.drop):.05
      let far=r.h+push(t,r.y)*lip+out
      if(r.riser)far=front[i]=Math.max(far,front[i]);else front[i]=far
      const q=at(far)
      const y=r.y+warp(t)+(r.riser?.04:.09)+(vn(t*1.1,r.h*1.3+seed)-.5)*.22
      water.pos.push(q.x-q.dz*t,y,q.z+q.dx*t);water.f.push(t,r.tau,r.drop,r.riser);water.s.push(sd,Math.abs(t)/half,r.age)
      if(i&&j){const b=j*(NW+1)+i,a=b-NW-1;water.idx.push(a-1,a,b-1,b-1,a,b)}
    }
  })
  const geo=(o,extra)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(o.pos,3));for(const [n,v,s] of extra)g.setAttribute(n,new T.Float32BufferAttribute(v,s));g.setIndex(o.idx);g.computeVertexNormals();g.computeBoundingSphere();return g}
  return {rock:geo(rock,[['wetness',rock.w,2]]),water:geo(water,[['fall',water.f,4],['seed',water.s,3]]),
    pools:pools.map(p=>({...p,...(({x,z,dx,dz})=>({x,z,dx,dz}))(at(p.h+.6)),half}))}
}
// A mapped fall far from every surveyed bed: follow the slope down from it.
export function thread(f,limit){
  const pts=[];let x=f.x,z=f.z,y=farHeight(x,z),dx=0,dz=0
  for(let i=0;i<260;i++){
    pts.push([x,y+.15,z,1])
    const e=9,gx=farHeight(x+e,z)-farHeight(x-e,z),gz=farHeight(x,z+e)-farHeight(x,z-e),m=Math.hypot(gx,gz)
    if(m<.5||y<limit)break
    dx=.6*dx-gx/m*.4;dz=.6*dz-gz/m*.4;const l=Math.hypot(dx,dz)||1
    x+=dx/l*4+(hash(i,f.x)-.5)*1.2;z+=dz/l*4+(hash(i,f.z)-.5)*1.2;y=Math.min(y-.02,farHeight(x,z))
  }
  return {name:f.name,kind:'stream',width:3.2,pts}
}
// On a phone a fall lies packed until the car comes near (cantina.js): 48 MB of them on NY-23A.
const giu=g=>{g.traverse(o=>scendi(o.geometry));return satt()}
export class Cascate{
  constructor(shared,courses,piano=false){this.passi=this.posa(shared,courses);if(!piano)intera(this.passi)} // (in pieces: primo.js)
  *posa(shared,courses){
    this.root=new T.Group();this.root.name='Cascate'
    const rock=scanTexture('rock_face_04'),moss=scanTexture('mossy_rock')
    const uniforms={...shared,cascRock:{value:rock.map},cascRockN:{value:rock.normalMap},cascMoss:{value:moss.map}}
    const stone=new T.ShaderMaterial({name:'Cascate • ledges',uniforms,vertexShader:rockVertex,fragmentShader:common+rockFragment,side:T.DoubleSide})
    const water=new T.ShaderMaterial({name:'Cascate • water',uniforms,vertexShader:fallVertex,fragmentShader:common+fallFragment,side:T.DoubleSide})
    const mist=mistMaterial(uniforms)
    this.groups=[];this.pools=[];this.blocks=[]
    const add=(g,m,name,order)=>{const o=new T.Mesh(g,m);o.name=name;o.layers.set(7);o.renderOrder=order;return o}
    // The falls the road passes: their own rock and water (salto.js).
    const hero=saltoMaterials(uniforms,common),leaves=cespugliMaterial(uniforms,common)
    for(const w of plan(courses)){
      yield
      const at=w.line[w.line.length>>1],R=Math.max(...w.line.map(p=>Math.hypot(p[0]-at[0],p[2]-at[2])))+w.wide+4
      const soil=terra(at[0],at[2],R);yield
      const s=salto({...w,ground:soil});yield
      const m=masse(s),g=new T.Group();g.name='Falls';yield
      // Where it lands: the pool at its foot is white there and nowhere else.
      for(const {c,b} of w.ends){const p=c.p[b];(c.land??=new Map()).set(b,m.hits.filter(h=>h.y<p[1]+1.9&&Math.hypot(h.x-p[0],h.z-p[2])<9))}
      // Under a bridge the river draws down to the level at which it runs
      // through the notch of the first ledge.
      if(w.open){let y=0,n=1e-9;s.path[s.first].forEach((p,j)=>{if(s.notch(j)<1)return;y+=p.q*(s.plane(s.first,j)+.92*p.depth);n+=p.q});for(const {c,a} of w.ends)(c.sill??=new Map()).set(a,Math.min(y/n,c.p[a][1]-.08))}
      const rockGeo=geometry(m.rock,'orlo','umido','giunto'),waterGeo=geometry(m.water,'corso','aria','lembo')
      g.add(add(rockGeo,hero.rock,'Falls • ledges',14),add(waterGeo,hero.water,'Falls • water',21))
      // Birches and bushes over the ends of the ledges (bluestone holds soil;
      // the granite of the Ausable is bare).
      // Only where a driver comes near enough to see them.
      if((w.rock.square>.7||w.rock.ledge)&&w.line.some(p=>otherRoad(p[0],p[2],-1e9,0,40).dist<34)){const q=cespugli(s,(x,z)=>otherRoad(x,z,-1e9,0,70).dist);if(q.userData.plants)g.add(add(q,leaves,'Falls • bushes',15))}
      // (no stone larger than a fist lies loose on a bank steeper than 40 degrees: two of them hung in the slope beside Bastion Falls)
      const hangs=([x,y,z,r])=>{
        if(r<=.25||Math.abs(y-soil(x,z))>.03)return false
        const a=soil(x+.6,z),b=soil(x-.6,z),c=soil(x,z+.6),d=soil(x,z-.6)
        return Math.min(a,b,c,d)>-900&&Math.hypot(a-b,c-d)>1.01
      }
      for(const b of m.blocks)if(!hangs(b)&&otherRoad(b[0],b[2],-1e9,0).dist>8+b[3])this.blocks.push(...b)
      // Trees that high water has left across the ledges (not where there is no picture to load).
      if(w.logs&&typeof document!=='undefined')tronchi(w.logs.map(l=>posa(s,l)),p=>m.hits.some(h=>Math.hypot(h.x-p.x,h.z-p.z)<.8)?1:.25,uniforms,common,o=>{o.name='Falls • log';o.layers.set(7);o.renderOrder=16;g.add(o)})
      // Spray rises where most water lands hardest.
      const puffs=[],breath=[],from=[],foot=w.line.at(-1)[1],most=m.hits[0]?.e||1,rise=.3*(w.line[0][1]-foot)
      for(const h of m.hits){
        if(from.length>25)break
        if(h.e<most*(h.y>foot+rise?.42:.14)||w.rock.ledge&&h.y>foot+.75*rise)continue // (over a stair of ledges it hung before the rock like lamps)
        if(from.some(q=>Math.hypot(q.x-h.x,q.y-h.y,q.z-h.z)<1.3))continue
        from.push(h);const k=from.length,r=.8+1.3*Math.sqrt(h.fall)*(.7+.6*hash(k,3))
        const out=w.rock.ledge?.55*r:0;puffs.push(h.x+out*s.at(s.DX,h.s),h.y+.1,h.z+out*s.at(s.DZ,h.s),r);breath.push((34+Math.round(70*hash(k,5)))/1024,hash(k,7),Math.min(.3,.12+.3*Math.sqrt(h.e*w.half))*(w.rock.ledge?.6:1))
      }
      // A thin haze stands before the lowest steps and drifts off with the wind.
      const deep=m.hits.filter(h=>h.y<foot+3)
      for(let k=0;k<9&&deep.length;k++){const h=deep[Math.floor(hash(k,11)*Math.min(60,deep.length))];puffs.push(h.x,h.y+.6,h.z,1.6+.3*w.half*(.6+.8*hash(k,13)));breath.push((18+Math.round(22*hash(k,17)))/1024,hash(k,19),.12)}
      const q=mistGeometry(new Float32Array(puffs),new Float32Array(breath));q.boundingSphere=waterGeo.boundingSphere.clone();q.boundingSphere.radius+=6
      g.add(add(q,mist,'Falls • mist',130))
      const e=w.line.at(-1),b=w.line.at(-2),d=Math.hypot(e[0]-b[0],e[2]-b[2])||1
      this.pools.push({x:e[0],z:e[2],dx:(e[0]-b[0])/d,dz:(e[2]-b[2])/d,y:e[1],D:2,h:0,half:w.half})
      this.groups.push({g,s:waterGeo.boundingSphere,drop:w.line[0][1]-e[1]});this.root.add(g);yield giu(g)
    }
    for(const [ri,c] of courses.entries()){
      let on=-1
      for(let i=1;i<=c.n;i++){
        const steep=i<c.n&&(c.p[i-1][1]-c.p[i][1])/Math.max(.5,c.L[i]-c.L[i-1])>.19
        if(steep){if(on<0)on=i;if(i-on<14)continue}
        if(on<0)continue
        const from=on,to=Math.min(c.n-1,steep?i:i-1);on=steep?i+1:-1
        const drop=c.p[from-1][1]-c.p[to][1],mid=c.p[(from+to)>>1]
        if(drop<1.3||c.skip?.some(([a,b])=>to>a&&from<=b))continue
        const road=otherRoad(mid[0],mid[2],-1e9,0,560).dist
        if(road>(drop>12?560:260)||road<9)continue
        // Named by place: one creek can go over several mapped falls, and a
        // fall can stand on two pieces of its creek (but not on the brook
        // that joins beside it).
        const fall=(real.falls||[]).find(f=>{if(f.width>8!==c.half>4)return false;for(let j=from-1;j<=to;j++)if((c.p[j][0]-f.x)**2+(c.p[j][2]-f.z)**2<900)return true})?.name||''
        const spread=c.half>4?.92:/Bastion|Buttermilk/.test(fall)?2.6:c.name==='stream'?.95:1.3
        yield
        const l=ledges(c,from,to,spread,ri*7.31+from,fall)
        const g=new T.Group();g.name='Falls'
        g.add(add(l.rock,stone,'Falls • ledges',14),add(l.water,water,'Falls • water',21))
        // Spray where it lands.
        const puffs=[],breath=[]
        for(const p of l.pools){
          this.pools.push(p)
          if(p.D<1.5)continue
          const n=Math.min(9,2+Math.round(p.D*1.2))
          for(let k=0;k<n;k++){
            const t=((k+hash(k,p.h,ri))/n-.5)*1.5*p.half
            puffs.push(p.x-p.dz*t+p.dx*.8,p.y+.1,p.z+p.dx*t+p.dz*.8,.9+.55*p.D*(.6+.7*hash(k,p.y)));breath.push((36+Math.round(90*hash(k,p.x)))/1024,hash(k,p.z),Math.min(.3,.09+.032*p.D))
          }
        }
        if(puffs.length){
          const q=mistGeometry(new Float32Array(puffs),new Float32Array(breath))
          q.boundingSphere=l.water.boundingSphere.clone();q.boundingSphere.radius+=6
          g.add(add(q,mist,'Falls • mist',130))
        }
        this.groups.push({g,s:l.water.boundingSphere,drop});this.root.add(g);yield giu(g)
      }
    }
  }
  update(eye){for(const f of this.groups){
    const {g,s,drop}=f,far=Math.hypot(eye.x-s.center.x,eye.z-s.center.z)-240-drop*30
    g.visible=far<0
    if(!f.called&&far<150){f.called=true;g.traverse(o=>{prenota(o.geometry)})}
  }}
}
