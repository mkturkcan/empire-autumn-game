// Vento • one wind for the whole world: crowns, grass, water, rain, leaves in
// the air, smoke, flags and sound read the same air.
//
//  1. The air. Gust fronts, lulls and turbulence are one field over time and
//     the lane across the wind (aria). It is frozen and carried along: what blows
//     at p now blew at p - s w  s/front seconds ago. So one table holds the past of
//     every place, and a gust can be seen coming.
//  2. The trees. A trunk, a limb, a stalk is a damped spring. Its answer to the
//     air of its lane is integrated once (molla, exact step) for a few natural
//     frequencies and lies in the same table. Because the air is frozen, the
//     answer travels with it: looked up at the root of a tree it is the true
//     motion of a spring that has felt this wind all the time. It leans late,
//     swings past its rest when the gust is through, and settles. No state, no
//     history, nothing to jump at a change of detail; clock still = wind still.
//  3. The land (esposizione): ridges and open water get more, hollows, the lee of
//     rock and the forest floor less, a valley turns the wind along itself. High
//     on a mountain it blows twice as hard as in the valley, and steadily (quieto).
//
// Everything is a function of place and u.clock, the same in GLSL and here. The
// light game has the air at the car for every plant (LEGGERO), but for its trees and, on
// a strong Mac, its meadow: they read a small table (VENTO_PRATO). By the air of a car
// that drives against the wind every crown swung nearly three times too fast.
//
// How to use it (real roads only; all uniforms are in LightRig.u, spread ...u):
//   JavaScript  import {vento} from './vento.js'
//     vento.speed, vento.gust            air at the camera, m/s and 0..1, every frame
//     vento.at(x,z,ground,ahead)         {speed,x,z,gust,lift} anywhere; ground: under
//                                        the trees; ahead: seconds from now (it is known)
//   GLSL  ${ventoGLSL} after `uniform float clock`; (n) = texture readings, one sampler
//     vec4 ventoAt(p)                    (1) x m/s at breast height, y gust 0..1, zw direction
//     vec2 ventoStalk(p,limp,low,late)   (1) bend of a stalk at its tip, radians
//     vec3 ventoShrub(p,flex,seed)       (1) metres for a point of a shrub, hedge or fern
//     float ventoFilo(p,sag,n)           (1) radians a hanging wire is blown out towards n
//     vec3 ventoPlume(p,age)             (1) metres smoke, dust or mist has drifted by its age
//     vec3 ventoDapple(P)                (0) where to ask a sun shadow map, so that dappled light moves
//   u.windGust (older code): xy direction, z mean speed at breast height, w gust at the car.
//   Speed never belongs inside sin(clock*speed): when it changes, the wave leaps.
//   What flaps quicker in a gust takes ventoRun, the way the air has come (metres).
import * as T from 'three'
import {real,realCover,farHeight,landCover} from './route.js'
import {lite,prati} from './leggero.js'
import {sgombera} from './sgombero.js'

const {sin,cos,exp,sqrt,abs,min,max,floor,round,pow,hypot,atan2,log2,tanh,PI}=Math
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
const step=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const mod=(a,n)=>((a%n)+n)%n
function dice(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

// The table: NT steps of DT seconds, NL lanes of LANE metres, LAYERS sheets.
// (2048 s of clock are 16 whole periods, so the clock may wrap. A solid texture,
// so the card mixes between two natural frequencies in the same reading.)
export const NT=2048,DT=1/16,PERIOD=NT*DT,NL=lite?12:32,LANE=lite?54:20,WIDTH=NL*LANE
// Natural frequencies (Hz) and damping. Trunks: along and across the wind in xy
// (zw: the slow air and what keeps twigs going). Limbs: xy the limb, zw a side
// branch on it, 1.6 times as quick, fed by the air of another lane.
const LEAFY={at:0,f:[.155,.205,.27,.36,.48],z:[.14,.13,.12,.115,.11]}
const STIFF={at:5,f:[.18,.24,.32,.43,.57],z:[.05,.05,.052,.055,.06]} // bare trees and conifers swing longer
const LIMBS={at:10,f:[.55,.72,.95,1.25,1.65],z:[.07,.07,.07,.075,.08]}
export const STALKS=15,AIR=16,LAYERS=17 // 15: tall stalks 1.05 Hz, short grass 1.9 Hz   16: the air itself
export {LEAFY,STIFF,LIMBS}
const STRATI=prati?[LEAFY.at+1,STALKS,AIR]:[LEAFY.at+1] // what the light game takes along (ventoAria): how a trunk sways; on a strong Mac how stalks do and the air besides

// Where a sheet lies in the table. The light game lays out only those it reads, 1.2 MB of 6.7.
const POSTI=lite?[...new Set([...STRATI,AIR])]:null,posto=q=>POSTI?POSTI.indexOf(q):q

// ---------------------------------------------------------------- the air
// Turbulence: octaves of periodic noise, amplitude falling with the cube root
// of their period (Kolmogorov), long ones as wide as they are long.
function turbolenza(seed){
  const out=new Float32Array(NT*NL),R=dice(seed)
  for(let o=0;o<7;o++){
    const nt=8<<o,nl=min(NL,4<<o),amp=pow(2,-o/3),g=new Float32Array(nt*nl),st=NT/nt,sl=NL/nl,W=new Float32Array(st)
    for(let i=0;i<g.length;i++)g[i]=(R()+R()+R()-1.5)*amp*1.15
    for(let s=0;s<st;s++){const x=s/st;W[s]=x*x*(3-2*x)}
    for(let y=0;y<NL;y++){
      const fy=y/sl,j=floor(fy),u=fy-j,v=u*u*(3-2*u),a=j%nl*nt,b=(j+1)%nl*nt
      for(let i=0,k=y*NT;i<nt;i++){
        const n=(i+1)%nt,p=g[a+i]*(1-v)+g[b+i]*v,q=g[a+n]*(1-v)+g[b+n]*v-p
        for(let s=0;s<st;s++)out[k++]+=p+q*W[s]
      }
    }
  }
  let m=0,q=0;for(const x of out){m+=x;q+=x*x}m/=out.length;q=sqrt(q/out.length-m*m)
  for(let i=0;i<out.length;i++)out[i]=(out[i]-m)/q
  return out
}
// Over a wood the wind does not come as noise but as sweeps: it slackens, then a
// front of fast air strikes within a second or two and dies away over ten, some
// hundred metres wide and bent back at its ends. They come in spells, and
// between the spells it is nearly calm.
function aria(){
  const u=new Float32Array(NT*NL),v=new Float32Array(NT*NL),R=dice(40127)
  const slow=turbolenza(991),fast=turbolenza(5501),side=turbolenza(7823)
  // spells: only the longest waves of the first noise
  const spell=new Float32Array(NT*NL)
  for(let y=0;y<NL;y++){
    let a=0;const k=y*NT,p=exp(-DT/9)
    for(let r=0;r<2;r++)for(let t=0;t<NT;t++){a=a*p+slow[k+t]*(1-p);spell[k+t]=a}
  }
  let sd=0;for(const x of spell)sd+=x*x;sd=sqrt(sd/spell.length)
  const wave=(t,y)=>clamp(.5+.42*spell[mod(round(y/LANE),NL)*NT+mod(round(t/DT),NT)]/sd)
  for(let n=0,tries=0;n<54&&tries<900;tries++){
    const t0=R()*PERIOD,y0=R()*WIDTH,w=wave(t0,y0)
    if(R()>w*w*1.5)continue
    n++
    const s=(.3+1.05*pow(R(),1.7))*(.45+.75*w),half=38+44*R(),rise=.45+.5*R(),fall=3.2+4.2*R(),bent=.6+.9*R(),lead=.24*s
    // the front itself, once; every lane it touches gets its share, later at the ends
    const m=round(41/DT),f=new Float32Array(m),g=new Float32Array(m)
    for(let i=0;i<m;i++){
      const x=i*DT-11,q=1/(1+exp(-x/rise*2.6))
      f[i]=s*q*exp(-max(0,x)/fall)-lead*exp(min(0,x+.8)/3.4)*(1-q)
      g[i]=s*.42*q*exp(-max(0,x)/(fall*.45))
    }
    for(let j=-floor(half*2.1/LANE);j<=half*2.1/LANE;j++){
      const y=round(y0/LANE)+j,e=(y*LANE-y0)/half,c=exp(-.72*e*e*(1+.35*e*e)),row=mod(y,NL)*NT,i0=round((t0+bent*e*e-11)/DT)
      // (the front spreads sideways where it lands)
      for(let i=0;i<m;i++){const k=row+mod(i0+i,NT);u[k]+=f[i]*c;v[k]+=g[i]*c*e}
    }
  }
  let mean=0
  for(let i=0;i<u.length;i++){
    let a=max(.07,.64+.165*spell[i]/sd+u[i]*.86+fast[i]*.33*(.45+.65*max(0,u[i])))
    if(a>1.25)a=1.25+.75*tanh((a-1.25)/.75) // (gusts reach 2.4 times the mean)
    u[i]=a;v[i]=v[i]*.8+side[i]*.27*(.4+.65*a);mean+=a
  }
  mean/=u.length
  for(let i=0;i<u.length;i++){u[i]/=mean;v[i]/=mean}
  return {u,v}
}
// x'' + 2 z w x' + w^2 x = w^2 F, stepped exactly for a force that stands still
// over one step. A run ahead of the first sample closes the loop.
// from: how many lanes off the air comes from.
function molla(F,out,at,f,z,from=0){
  const w=2*PI*f,d=w*sqrt(1-z*z),e=exp(-z*w*DT),c=e*cos(d*DT),s=e*sin(d*DT),a=c+z*w/d*s,b=s/d,g=c-z*w/d*s,h=w*w/d*s,lead=min(NT-1,round(4.6/(z*w)/DT))
  for(let l=0;l<NL;l++){
    const k=(l+from)%NL*NT;let p=F[k+NT-lead-1],x=p,v=0
    for(let n=k+NT-lead;n<k+NT;n++){const q=F[n],m=.5*(p+q),y=x-m;x=m+y*a+v*b;v=v*g-y*h;p=q}
    for(let i=0,n=k,o=l*NT*4+at;i<NT;i++,n++,o+=4){const q=F[n],m=.5*(p+q),y=x-m;x=m+y*a+v*b;v=v*g-y*h;p=q;out[o]=x}
  }
}
const calma=(s,k)=>{if(k>0){s[0]+=(1-s[0])*k;s[1]*=1-k;s[2]+=(1-s[2])*k;s[3]+=(1-s[3])*k}return s}
export const DRAG=1.7 // leaves fold up in the wind: less than the square of its speed
let tavola=null
export function table(){
  if(tavola)return tavola
  const {u,v}=aria(),N=NT*NL,data=new Float32Array(N*4*(POSTI?.length??LAYERS)),fx=new Float32Array(N),fy=new Float32Array(N),part=q=>data.subarray(posto(q)*N*4,(posto(q)+1)*N*4)
  let mean=0
  for(let i=0;i<N;i++){const s=hypot(u[i],v[i]),p=pow(s,DRAG-1);fx[i]=u[i]*p;fy[i]=v[i]*p;mean+=fx[i]}
  mean/=N;for(let i=0;i<N;i++){fx[i]/=mean;fy[i]/=mean}
  // the air: along and across (1 = mean), how far the leaves have been turned
  // over (slow), what keeps the twigs going (quick to rise, slow to die)
  const p1=exp(-DT/.7),p2=exp(-DT/.16),p3=exp(-DT/1.1),A=part(AIR)
  for(let l=0;l<NL;l++){
    const k=l*NT;let a=1,b=1
    for(let i=-256;i<NT;i++){
      const n=k+(i<0?i+NT:i),s=hypot(u[n],v[n]);a=a*p1+s*(1-p1);b=s>b?b*p2+s*(1-p2):b*p3+s*(1-p3)
      if(i>=0){A[4*n]=u[n];A[4*n+1]=v[n];A[4*n+2]=a;A[4*n+3]=b}
    }
  }
  // (the light game shows trunks only, all of one kind)
  for(const S of lite?[LEAFY]:[LEAFY,STIFF])S.f.forEach((f,i)=>{
    if(lite&&i!==1)return
    const o=part(S.at+i);molla(fx,o,0,f,S.z[i]);molla(fy,o,1,f,S.z[i])
    for(let n=0;n<4*N;n+=4){o[n+2]=A[n+2];o[n+3]=A[n+3]}
  })
  if(!lite){
    // Inside a crown the leaves tear the air to pieces: the limbs get short knocks
    // from all sides, as hard as the gust of the moment. That is what keeps them
    // heaving in their own time about the place the wind has bent them to.
    const gx=new Float32Array(N),gy=new Float32Array(N),R=dice(7177),knock=()=>(R()+R()+R()-1.5)*.62
    for(let i=0;i<N;i++){const e=hypot(fx[i],fy[i]);gx[i]=fx[i]+e*knock();gy[i]=fy[i]+e*knock()}
    LIMBS.f.forEach((f,i)=>{const o=part(LIMBS.at+i);molla(gx,o,0,f,LIMBS.z[i]);molla(gy,o,1,f,LIMBS.z[i]);molla(gx,o,2,f*1.6,.09,5);molla(gy,o,3,f*1.6,.09,5)})
  }
  if(!lite||prati){const o=part(STALKS);molla(fx,o,0,1.05,.2);molla(fy,o,1,1.05,.2);molla(fx,o,2,1.9,.24);molla(fy,o,3,1.9,.24)}
  return tavola=data
}
// One reading between its neighbours, as the card does it. q may lie between two sheets.
export function sheet(q,t,y,out=[0,0,0,0]){
  const D=table(),N=NT*NL,a=mod(t/DT-.5,NT),b=mod(y/LANE-.5,NL),i=floor(a),j=floor(b),s=a-i,r=b-j,i1=(i+1)%NT,j1=(j+1)%NL,q0=min(LAYERS-1,floor(q)),h=min(1,q-q0)
  for(let c=0;c<4;c++){
    const g=o=>(D[4*(o+j*NT+i)+c]*(1-s)+D[4*(o+j*NT+i1)+c]*s)*(1-r)+(D[4*(o+j1*NT+i)+c]*(1-s)+D[4*(o+j1*NT+i1)+c]*s)*r
    out[c]=h>0?g(posto(q0)*N)*(1-h)+g(posto(q0+1)*N)*h:g(posto(q0)*N)
  }
  return out
}

// ---------------------------------------------------------------- the land
// One texel per CELL metres of the survey: r speed against the open plain / 2,
// g what is left of it on the forest floor, ba how far the valley turns it.
const CELL=40,DIR=[.887,.462],FULL=2.6 // (the most a place can have: 255 in the map)
// Above some 1000 m the wind of the free air comes down to the ground: more of it,
// and without the lulls that the woods and hills make further down.
const altezza=y=>step(980,1400,y+(real?.datum??0)),quieto=y=>.62*step(1150,1390,y+(real?.datum??0))
function esposizione(){
  const f=real?.far
  if(!f)return {w:1,h:1,x0:0,z0:0,px:new Uint8Array([98,255,128,128])}
  const w=floor(f.w*f.step/CELL),h=floor(f.h*f.step/CELL),n=w*h,H=new Float32Array(n),C=new Float32Array(n),W=new Uint8Array(n),px=new Uint8Array(n*4),[wx,wz]=DIR
  const X=i=>f.x0+(i+.5)*CELL,Z=j=>f.z0+(j+.5)*CELL,I=(i,j)=>(j<0?0:j>=h?h-1:j)*w+(i<0?0:i>=w?w-1:i)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=X(i),z=Z(j),c=landCover(x,z),k=c&15,o=j*w+i
    H[o]=max(-2,farHeight(x,z));C[o]=k===0||k===5||k===7?(c>>4)/15:0;W[o]=realCover&&k===4?1:0
  }
  // mean over a square of 2r+1 cells, in two sweeps
  const blur=(S,r)=>{
    const A=new Float32Array(n),B=new Float32Array(n),m=2*r+1
    for(let j=0;j<h;j++){let a=0;for(let i=-r;i<=r;i++)a+=S[I(i,j)];for(let i=0;i<w;i++){A[j*w+i]=a/m;a+=S[I(i+r+1,j)]-S[I(i-r,j)]}}
    for(let i=0;i<w;i++){let a=0;for(let j=-r;j<=r;j++)a+=A[I(i,j)];for(let j=0;j<h;j++){B[j*w+i]=a/m;a+=A[I(i,j+r+1)]-A[I(i,j-r)]}}
    return B
  }
  let xx=new Float32Array(n),zz=new Float32Array(n),xz=new Float32Array(n)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const o=j*w+i,a=H[I(i+1,j)]-H[I(i-1,j)],b=H[I(i,j+1)]-H[I(i,j-1)];xx[o]=a*a;zz[o]=b*b;xz[o]=a*b}
  const wide=blur(H,8),near=blur(H,3);xx=blur(xx,6);zz=blur(zz,6);xz=blur(xz,6)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const o=j*w+i,y=H[o],ring=.55*wide[o]+.45*near[o]
    // the axis along which the land changes least: the way of the valley
    const th=.5*atan2(2*xz[o],xx[o]-zz[o])+PI/2,tx=cos(th),tz=sin(th),odd=hypot(xx[o]-zz[o],2*xz[o])/(xx[o]+zz[o]+60)
    const deep=clamp((ring-y)/45,-.6,1.2),along=tx*wx+tz*wz,turn=clamp(1.15*max(0,deep)*odd)*.85
    let dx=wx*(1-turn)+tx*(along<0?-1:1)*turn,dz=wz*(1-turn)+tz*(along<0?-1:1)*turn;const L=hypot(dx,dz)||1;dx/=L;dz/=L
    // the lee: the steepest look upwind over the land
    let lee=0,S=1-.42*deep*(1-.75*odd*abs(along))
    for(let r=1.5;r<23;r*=1.4)lee=max(lee,(H[I(round(i-wx*r),round(j-wz*r))]-y-6)/(r*CELL))
    S*=1-.72*step(.1,.52,lee)
    S*=1+clamp(1.3*((H[I(i+1,j)]-H[I(i-1,j)])*wx+(H[I(i,j+1)]-H[I(i,j-1)])*wz)/(2*CELL),-.3,.42)
    if(W[o]){let r=1;while(r<15&&W[I(round(i-wx*r),round(j-wz*r))])r++;S*=.92+.45*step(20,420,r*CELL)}
    // (behind a mountain it is less wind, not none: the air tumbles down the lee in gusts)
    if(S<1)S=.42+.58*S
    S+=(1.32+.66*S-S)*altezza(y)
    let wood=C[o];for(const a of [-.6,.6])for(const b of [-1,1])wood+=C[I(round(i+a-.4),round(j+b*.6))]
    const k=4*o
    px[k]=round(255*clamp(S/FULL,.09,1));px[k+1]=round(255*(1-.68*wood/5))
    // (cos - 1 and sin of the turn, both halved, about the middle)
    px[k+2]=round(127.5*(1+.5*(dx*wx+dz*wz-1)));px[k+3]=round(127.5*(1+(-dx*wz+dz*wx)))
  }
  return {w,h,x0:f.x0,z0:f.z0,px}
}
let mappa=null
export const land=()=>mappa??=esposizione()

// ---------------------------------------------------------------- the hour
// Mean speed over open ground, m/s: light air in the morning, a fresh afternoon,
// a slackening evening; rain brings wind, a storm squalls.
export function meanWind(style,weather,local={}){
  const day=style==='journey'?0:style==='sunset'?1:2,rain=local.rain??(weather===2||weather===5?1:0)
  if(local.storm||weather===5)return 11.5
  if(local.snow||weather===4)return [2.2,2.6,3.4][day]
  if(weather===2)return [6.2,6.8,7.6][day]
  if(weather===1)return [2.2,3.2,4.8][day]
  return [1.7,3.5,6.1][day]+(weather===0?2.2*rain:0)
}
// The fronts travel faster than the mean wind near the ground: with the air above the wood.
export const frontSpeed=U=>3.2+1.05*U

// ?vento=0 rest, ?vento=<s> frozen at that second, ?vento=off no wind in the programs (to measure its cost)
const rest=typeof location!=='undefined'?new URLSearchParams(location.search).get('vento'):null,off=rest==='off'
class Vento{
  constructor(){this.hold=null;this.dir=DIR;this.U=6.1;this.front=frontSpeed(6.1);this.shift=0;this.on=1;this.clock=0;this.x=0;this.z=0;this.o=[0,0,0,0];this.s=[0,0,0,0];this.e={k:1,floor:1,x:DIR[0],z:DIR[1]};this.a={speed:0,x:DIR[0],z:DIR[1],gust:0,lift:0};this.gust=0;this.speed=0;this.pari=0;this.prima=new Float64Array(32);this.vicini=[-1,-1]}
  uniforms(){
    if(this.u)return this.u
    const m=land(),q=new T.DataTexture(m.px,m.w,m.h,T.RGBAFormat);q.minFilter=q.magFilter=T.LinearFilter;q.wrapS=q.wrapT=T.ClampToEdgeWrapping;q.needsUpdate=true;q.name='Vento • land';sgombera(q)
    let t=null,aria=null
    // (the light game: trees, and on a strong Mac grass, feel the fronts as they come. Its sheets, STRATI, lie one over the other in a flat picture, each with one lane
    // more on either side, for the filter to go round)
    if(lite){
      const D=table(),R=NL+2,h=new Uint16Array(NT*R*4*STRATI.length)
      for(let l=0;l<STRATI.length*R;l++){const from=4*NT*(posto(STRATI[floor(l/R)])*NL+(l%R+NL-1)%NL),to=4*NT*l;for(let i=0;i<4*NT;i++)h[to+i]=T.DataUtils.toHalfFloat(D[from+i])}
      aria=new T.DataTexture(h,NT,STRATI.length*R,T.RGBAFormat,T.HalfFloatType);aria.minFilter=aria.magFilter=T.LinearFilter;aria.wrapS=T.RepeatWrapping;aria.generateMipmaps=false;aria.needsUpdate=true;aria.name='Vento • air over the grass';sgombera(aria)
    }
    if(!lite){
      const D=table(),h=new Uint16Array(D.length);for(let i=0;i<D.length;i++)h[i]=T.DataUtils.toHalfFloat(D[i])
      t=new T.Data3DTexture(h,NT,NL,LAYERS);t.type=T.HalfFloatType;t.format=T.RGBAFormat;t.minFilter=t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=T.RepeatWrapping;t.wrapR=T.ClampToEdgeWrapping;t.generateMipmaps=false;t.unpackAlignment=8;t.needsUpdate=true;t.name='Vento • air and springs'
    }
    return this.u={
      ventoTab:{value:t},...(lite?{ventoAria:{value:aria}}:{}),ventoMap:{value:q},ventoRect:{value:new T.Vector4(m.x0,m.z0,1/(m.w*CELL),1/(m.h*CELL))},
      // direction, mean speed m/s, 1 while the wind blows (0: ?vento=0, POPIN's still pictures)
      ventoA:{value:new T.Vector4(DIR[0],DIR[1],this.U,1)},
      // seconds to add to the clock, seconds per metre along the wind
      // (z: the second at which the wind is held, -1 while it runs; w: seconds since the last picture)
      ventoB:{value:new T.Vector4(0,1/this.front,-1,0)},
      // the land round the eye, for all that stands within some 100 m: speed, its
      // slope along x and z; where; and which way the air goes there
      ventoC:{value:new T.Vector4(1,0,0,0)},ventoD:{value:new T.Vector4(DIR[0],DIR[1],0,0)},
      // the air at the car: trunk along and across, slow air, what keeps twigs going
      ventoE:{value:new T.Vector4(1,0,1,1)},
      ventoOn:{value:1},
      // the three cars whose draught is felt at the roadside: xz, and their speed along x and z
      ventoScie:{value:[0,1,2].map(()=>new T.Vector4(1e5,1e5,0,0))},
      ventoRun:{value:0},
      // 0 gusts and lulls as in the valley .. 1 a wind without either
      ventoPari:{value:0},
      // for the light under the crowns: how far they stand from their mean lean just now
      // (metres, xz of the world, 12 m up), and how far limbs swing about that
      ventoOmbra:{value:new T.Vector4()}
    }
  }
  // Once a frame, before anything is drawn. eye: where the camera stood last.
  update(u,style,weather,local,time){
    const now=u.clock.value,eye=u.eyePos.value,front=frontSpeed(meanWind(style,weather,{storm:local?.storm,snow:local?.snow}))
    const cut=now===0||abs(now-this.clock)>.5||hypot(eye.x-this.x,eye.z-this.z)>60
    // Another speed of the fronts must not shift the air over the car: it is
    // held there, and slides only far away.
    if(cut)this.shift=0
    else if(front!==this.front)this.shift+=(eye.x*DIR[0]+eye.z*DIR[1])*(1/front-1/this.front)
    this.front=front
    // squalls: every minute or so the storm draws breath
    const squall=local?.storm?1+.34*sin(now*2*PI/64+1.1)*sin(now*2*PI/2048*37+.4)+.1*sin(now*2*PI/16):1,U=meanWind(style,weather,local)*squall
    this.U=cut?U:this.U+(U-this.U)*min(1,max(0,now-this.clock)*.6)
    const dt=cut?0:max(0,now-this.clock)
    this.clock=now;this.x=eye.x;this.z=eye.z
    if(rest==='0')this.on=0
    if(this.hold==null&&rest!=null&&+rest)this.hold=+rest
    if(this.hold!=null)this.shift=0
    const w=this.uniforms(),on=this.on
    w.ventoOn.value=on
    w.ventoA.value.set(DIR[0],DIR[1],this.U*on,on)
    w.ventoB.value.set(this.shift,1/front,this.hold??-1,this.hold!=null?0:dt)
    const R=36,e=this.e,k0=this.place(eye.x-R,eye.z).k,k1=this.place(eye.x+R,eye.z).k,k2=this.place(eye.x,eye.z-R).k,k3=this.place(eye.x,eye.z+R).k;this.place(eye.x,eye.z)
    w.ventoC.value.set(e.k,(k1-k0)/(2*R),(k3-k2)/(2*R),e.floor);w.ventoD.value.set(e.x,e.z,eye.x,eye.z)
    const pari=this.pari=quieto(eye.y);w.ventoPari.value=pari
    const t=this.phase(eye.x,eye.z),y=this.lane(eye.x,eye.z),s=calma(sheet(1,t,y,this.s),pari);w.ventoE.value.set(s[0],s[1],s[2],s[3])
    const a=this.at(eye.x,eye.z);this.speed=a.speed;this.gust=a.gust
    this.scie(u,eye,dt,w.ventoScie.value)
    w.ventoRun.value=cut?0:(w.ventoRun.value+a.speed*dt)%4096
    const lean=.0165*pow(this.U*e.k,1.7)*.5*on,ax=(s[0]-1)*lean,ay=s[1]*lean*1.25,cap=1/(1+hypot(ax,ay)/1.2);w.ventoOmbra.value.set((e.x*ax-e.z*ay)*cap,(e.z*ax+e.x*ay)*cap,min(.16,.0014*pow(this.U*e.k,1.6)*s[3]*on),0)
  }
  // The draught of the cars: the player and the two nearest others. How fast each one goes is read from its way
  // since the last picture, so a parked car stirs nothing; a leap (another car in the same place of the list) is no speed.
  scie(u,eye,dt,out){
    const P=u.playerPos?.value,A=u.playerDir?.value,C=u.cars?.value,X=u.axes?.value,m=this.prima,near=this.vicini;if(!P||!A)return
    let d0=3600,d1=3600;near[0]=near[1]=-1
    for(let i=-1,n=X?min(C?.length??0,9):0;i<n;i++){
      const p=i<0?P:C[i],k=3*(i+1),v=dt>0?hypot(p.x-m[k],p.z-m[k+1])/dt:0
      if(dt>0&&v<70)m[k+2]+=(v-m[k+2])*min(1,dt*8)
      m[k]=p.x;m[k+1]=p.z;if(i<0)continue
      const d=(p.x-eye.x)**2+(p.z-eye.z)**2
      if(d<d0){d1=d0;near[1]=near[0];d0=d;near[0]=i}else if(d<d1){d1=d;near[1]=i}
    }
    out[0].set(P.x,P.z,A.x*m[2]*this.on,A.z*m[2]*this.on)
    for(let j=0;j<2;j++){const i=near[j],v=i<0?0:m[3*i+5]*this.on;if(i<0)out[j+1].set(1e5,1e5,0,0);else out[j+1].set(C[i].x,C[i].z,X[i].x*v,X[i].z*v)}
  }
  // (hold: the second at which the wind stands still, null while it blows)
  phase(x,z){return (this.hold??this.clock)+this.shift-(x*DIR[0]+z*DIR[1])/this.front}
  lane(x,z){return -x*DIR[1]+z*DIR[0]}
  // The land under a point: speed against the open, share left at the ground, direction.
  place(x,z,out=this.e){
    const m=land(),a=clamp((x-m.x0)/CELL-.5,0,m.w-1.001),b=clamp((z-m.z0)/CELL-.5,0,m.h-1.001),i=floor(a),j=floor(b),s=a-i,r=b-j,p=m.px,n=4*m.w,k=j*n+4*i,i1=m.w>1?4:0,j1=m.h>1?n:0
    const A=(1-s)*(1-r)/255,B=s*(1-r)/255,C=(1-s)*r/255,D=s*r/255,g=c=>p[k+c]*A+p[k+i1+c]*B+p[k+j1+c]*C+p[k+j1+i1+c]*D
    const co=1+4*(g(2)-.5),si=2*(g(3)-.5),L=hypot(co,si)||1
    out.k=FULL*g(0);out.floor=g(1);out.x=(DIR[0]*co-DIR[1]*si)/L;out.z=(DIR[1]*co+DIR[0]*si)/L;return out
  }
  // The air at a place: speed (m/s), its direction, gust 0..1, lift: what keeps
  // twigs going (1 = mean). ground: under the trees. ahead: seconds from now.
  // (one object, used again at the next call)
  at(x,z,ground=false,ahead=0){
    const e=this.place(x,z),o=calma(sheet(AIR,this.phase(x,z)+ahead,this.lane(x,z),this.o),this.pari),k=this.U*this.on*e.k*(ground?e.floor:1),a=o[0],b=o[1],L=hypot(a,b)||1,r=this.a
    r.speed=k*L;r.x=(e.x*a-e.z*b)/L;r.z=(e.z*a+e.x*b)/L;r.gust=step(.7,1.75,o[2]);r.lift=o[3];return r
  }
}
export const vento=new Vento()

// ---------------------------------------------------------------- GLSL
// Needs `uniform float clock`. The numbers are those above. (n) = readings.
export const ventoGLSL=/*glsl*/`
#ifndef VENTO
#define VENTO
uniform vec4 ventoA,ventoB,ventoC,ventoD,ventoE,ventoRect;
uniform highp sampler2D ventoMap;
uniform float ventoPari; // how steady the air is round the eye: 0 in the valley, .62 on a summit
uniform float ventoRun; // metres of air that have run past the camera, 0..4096: sin(ventoRun*n*2 PI/4096) quickens in a gust and never leaps
// The clock of the wind (?vento=<s> stops it at that second). ventoDt: so many
// seconds back, to ask where a leaf stood one frame ago.
float ventoDt=0.;
float ventoNow(){return (ventoB.z<0.?clock:ventoB.z)-ventoDt;}
${lite?`#ifdef VENTO_PRATO
// Trees of the light game, and grass on a strong Mac, a program that sets VENTO_PRATO before this text: the sheets of STRATI out of a flat picture. (1)
uniform highp sampler2D ventoAria;
vec2 ventoTL(vec2 p){return vec2((ventoNow()+ventoB.x-dot(p,ventoA.xy)*ventoB.y)*${1/PERIOD},(p.y*ventoA.x-p.x*ventoA.y)*${1/WIDTH});}
vec4 ventoSheet(vec2 tl,float dt,float dy,float q){
  float strato=${prati?`q<${STALKS-.5}?0.:q<${STALKS+.5}?1.:2.`:'0.'};
  vec4 s=textureLod(ventoAria,vec2(tl.x+dt*${1/PERIOD},(1.+${NL}.*fract(tl.y+dy*${1/WIDTH})+${NL+2}.*strato)*${1/(STRATI.length*(NL+2))}),0.);
  return mix(s,vec4(1.,0.,1.,strato==1.?0.:1.),ventoPari);
}
#else
`:''}#ifdef VENTO_LITE
vec2 ventoTL(vec2 p){return vec2(0.);}
vec4 ventoSheet(vec2 tl,float dt,float dy,float q){return vec4(ventoE.xy,ventoE.zw);}
#else
uniform highp sampler3D ventoTab;
// The air of a place: x its moment in the table, y its lane.
vec2 ventoTL(vec2 p){
  return vec2((ventoNow()+ventoB.x-dot(p,ventoA.xy)*ventoB.y)*${1/PERIOD},(p.y*ventoA.x-p.x*ventoA.y)*${1/WIDTH});
}
// Sheet q of the table, dt seconds later, dy metres to the side. (1)
#ifdef VENTO_OFF
vec4 ventoSheet(vec2 tl,float dt,float dy,float q){return vec4(1.,0.,1.,1.);}
#else
vec4 ventoSheet(vec2 tl,float dt,float dy,float q){
  vec4 s=textureLod(ventoTab,vec3(tl+vec2(dt*${1/PERIOD},dy*${1/WIDTH}),(q+.5)*${1/LAYERS}),0.);
  // (limbs and stalks: zw is a second spring at rest in 1,0. The others: slow air and what keeps twigs going, 1 and 1)
  return mix(s,vec4(1.,0.,1.,q>${LIMBS.at-.5}&&q<${STALKS+.5}?0.:1.),ventoPari);
}
#endif
#endif
${lite?'#endif\n':''}// The land within some 100 m of the eye: x speed against the open, yz direction. (0)
vec3 ventoHere(vec2 p){return vec3(clamp(ventoC.x+dot(ventoC.yz,p-ventoD.zw),.24,${FULL}),ventoD.xy);}
// The land anywhere. x speed against the open, y what the forest floor gets of it, zw direction. (1)
vec4 ventoLand(vec2 p){
  vec4 e=textureLod(ventoMap,(p-ventoRect.xy)*ventoRect.zw,0.);
  float c=1.+4.*(e.b-.5),s=2.*(e.a-.5);
  return vec4(${FULL}*e.r,e.g,normalize(vec2(ventoA.x*c-ventoA.y*s,ventoA.y*c+ventoA.x*s)));
}
// Near the eye the first, far away the second, so that a tree and its card agree. (1)
vec3 ventoThere(vec2 p){
  vec4 e=ventoLand(p);
  return mix(ventoHere(p),vec3(e.x,e.zw),smoothstep(100.,240.,distance(p,ventoD.zw)));
}
#ifndef VENTO_LITE
uniform vec4 ventoOmbra;
// Shadow maps hold the crowns in their mean lean. Ask them for this place instead of
// p, and the light on the ground moves with the crowns: together with the gust, and
// patch by patch with the limbs. Only for what lies more than some 4 m under them. (0)
vec3 ventoDapple(vec3 p){
  vec2 a=p.xz*1.1;float t=ventoNow();
  p.xz-=ventoOmbra.xy+ventoOmbra.z*vec2(sin(t*5.1+a.x+1.7*sin(a.y*.7)),sin(t*6.3+a.y+2.1*sin(a.x*.6)));
  return p;
}
#endif
// How far a gust front is over a place, 0 lull .. 1 gust. a: slow air (z of a sheet)
float ventoGust(float a){return smoothstep(.7,1.75,a);}
// Breast height, within some 100 m of the eye: x speed m/s, y gust 0..1, zw direction. (1)
vec4 ventoAt(vec2 p){
  vec4 a=ventoSheet(ventoTL(p),0.,0.,${AIR}.);vec3 e=ventoHere(p);
  return vec4(.55*ventoA.z*e.x*length(a.xy),ventoGust(a.z),e.yz);
}
// Shrubs, hedges, ferns: metres for a point that hangs free by flex, 0 at the
// stem .. 1 on the outermost twig; seed 0..1 its own number. (1)
vec3 ventoShrub(vec2 p,float flex,float seed){
  vec4 a=ventoSheet(ventoTL(p),-.35*seed,0.,${STALKS}.);vec3 e=ventoHere(p);
  float U=.55*ventoA.z*e.x,w=floor((2.2+2.6*seed)*2048.)*(6.2831853/2048.);
  vec2 X=mix(a.xy,a.zw,seed)*(.0125*pow(U,1.7));X/=1.+length(X)*2.2;
  float s=min(.03,.0042*U*max(0.,a.z))*(sin(w*ventoNow()+seed*71.+dot(p,vec2(2.1,1.7)))+.6*sin(1.6180*w*ventoNow()+seed*37.));
  return flex*flex*vec3(e.y*X.x-e.z*X.y*1.3-e.z*s,-length(X)*.35*flex+.7*s,e.z*X.x+e.y*X.y*1.3+e.y*s);
}
// A car goes by: its nose pushes away what stands at the shoulder, the air it drags behind it flutters and
// closes again. The same push as on the grass (prato.js wake): xz of the world, 0..1, each plant has its own lever. (0)
#ifdef VENTO_LITE
vec2 ventoScia(vec2 p){return vec2(0.);}
#else
uniform vec4 ventoScie[3];
vec2 ventoScia(vec2 p){
  vec2 s=vec2(0.);
  for(int i=0;i<3;i++){
    vec2 w=ventoScie[i].zw,d=p-ventoScie[i].xy;float v=length(w);
    if(v<2.||dot(d,d)>2500.)continue;
    w/=v;
    float along=dot(d,w),trail=2.+.45*v,behind=max(0.,-2.2-along);
    vec2 off=d-w*clamp(along,-2.2-trail,2.2);
    float q=length(off),k=(1.-smoothstep(.95,2.2+.09*v,q))*exp(-behind/(.4*trail))*min(1.,v/16.);
    float shake=sin(ventoNow()*17.+behind*1.9+p.x*3.)*.35*step(.01,behind);
    s+=(off/max(q,.05)*(1.+shake)-w*.35*shake)*k;
  }
  return s;
}
#endif
// Smoke, dust, mist: how far a puff has been carried when it is age seconds old.
// It has met the air of its whole life, so a plume bends and does not swing. (1)
vec3 ventoPlume(vec2 p,float age){
  vec4 a=ventoSheet(ventoTL(p),-.5*age,0.,${AIR}.);vec3 e=ventoHere(p);
  vec2 X=a.zy*(ventoA.z*e.x*age);
  return vec3(e.y*X.x-e.z*X.y,0.,e.z*X.x+e.y*X.y);
}
// A wire, sag metres below its chord in the middle p of its span: how far it is blown
// out of the vertical towards n (level, across the wire), radians. A pendulum: 1.8 s
// to and fro at a sag of 1 m; some 20 degrees in a gust of 12 m/s. (1)
float ventoFilo(vec2 p,float sag,vec2 n){
  vec4 a=ventoSheet(ventoTL(p),0.,0.,${STIFF.at}.+clamp(${(log2(.55/STIFF.f[0])*2.405).toFixed(2)}-1.2*log2(max(sag,.05)),0.,4.));vec3 e=ventoHere(p);
  float U=ventoA.z*e.x,w=.0026*U*U*(dot(e.yz,n)*a.x+dot(vec2(-e.z,e.y),n)*a.y*1.3);
  return w/(1.+.7*abs(w));
}
// Grass and reeds: which way and how far a stalk is bent, radians at its tip
// (limp 1 for a blade of 60 cm, .3 for lawn). low 0 reeds and tall grass .. 1
// short grass; late: seconds this one lags behind. Past its rest it swings back. (1)
vec2 ventoStalk(vec2 p,float limp,float low,float late){
  vec4 a=ventoSheet(ventoTL(p),-late,0.,${STALKS}.);vec3 e=ventoHere(p);
  // (on a summit it never gets the time to stand up: it lies over by some 90 degrees, and leans even in a calm)
  vec2 X=mix(a.xy,a.zw,low)*(.038*limp*(1.+9.*ventoPari)*pow(.55*ventoA.z*e.x,1.7));
  X/=1.+length(X)*(.8-.8*ventoPari);
  return e.yz*X.x+vec2(-e.z,e.y)*(X.y*1.3);
}
${prati?`#ifdef VENTO_PRATO
// A front that goes over a meadow bows it, and it shows its paler, shining flanks; where it stands up again one looks down between the blades. gust: y of ventoAt, hc: how
// tall the stand is. Blades, tufts and the ground beyond them (lame.js, fili.js, lieve.js) take the same number.
float ventoOnda(float gust,float hc){return 1.+.6*(gust-.33)*min(1.,ventoA.z*.22)*smoothstep(.08,.3,hc);}
#endif
`:''}#endif
`.replace(/^/,(lite?'#define VENTO_LITE 1\n':'')+(off?'#define VENTO_OFF 1\n':''))

// ---------------------------------------------------------------- trees
// Needs ventoGLSL. A tree is moved by its own parts, each a spring with its own
// time: the stem leans, a limb swings from its fork, a side branch from the limb,
// a twig about its socket. Attribute `vento` (chioma2.js): x metres along the
// limb from the stem, y metres along the side branch from the limb, z number of
// the limb + how slender it is, w number of the side branch + phase of the twig.
// sp as in vTree.x: 0 red oak 1 beech 2 sugar maple 3 red maple 4 birch 5 aspen
// 6 hemlock 7 fir and spruce 8 white pine.
export const ramaGLSL=/*glsl*/`
${prati?'vec2 ventoCima=vec2(0.); // (where ventoStem has put a top last)\n':''}float ventoFlex(float sp){return sp<.5?.72:sp<1.5?.8:sp<2.5?.88:sp<3.5?1.:sp<4.5?1.2:sp<5.5?1.2:sp<6.5?.62:sp<7.5?.55:.72;}
// Where the top of a tree hm metres tall is pushed to: metres in the world, xz.
// The same number for the mesh and for the card that stands for it far away.
// land: ventoHere or ventoThere. air: z how long the gust has blown on the
// leaves, w what keeps the twigs going. (1 reading, none in the shadow maps)
vec2 ventoStem(vec2 root,float hm,float sp,float pick,float bare,vec3 land,out vec4 air){
  float U=ventoA.z*land.x;
#ifdef VENTO_OFF
  air=vec4(0.);return vec2(0.);
#endif
#ifdef DEPTH
  // (shadows: the mean lean only. The map is drawn anew every 20 m of road and
  // blended over, a swing caught in it would jump there)
  air=vec4(1.,0.,1.,1.);
#else
  float stiff=max(bare,step(5.5,sp)),f=clamp(4.4/hm*(1.+.18*stiff),.155,.57);
  air=ventoSheet(ventoTL(root),(pick-.5)*.6,(fract(pick*17.3)-.5)*12.,stiff>.5?${STIFF.at}.+clamp(log2(f*${(1/STIFF.f[0]).toFixed(4)})*2.405,0.,4.):clamp(log2(f*${(1/LEAFY.f[0]).toFixed(4)})*2.453,0.,4.));
#if defined(VENTO_LITE)&&!defined(VENTO_PRATO)
  air.xy+=air.w*.45*vec2(sin(floor(f*2048.)*(6.2831853/2048.)*ventoNow()+pick*40.),sin(floor(f*2370.)*(6.2831853/2048.)*ventoNow()+pick*71.)*.6);
#endif
#endif
  // (a crown leans 3 or 4 degrees in a gust of 12 m/s, a quarter of it at 6)
  vec2 X=air.xy*(.0165*pow(U,1.7)*pow(hm*.05,1.5)*ventoFlex(sp)*(1.-.5*bare));
  X/=1.+length(X)/(.32*hm); // (in a squall the top of a tree of 16 m goes over by two metres and more)
  return ${prati?'ventoCima=':''}land.yz*X.x+vec2(-land.z,land.y)*(X.y*1.25);
}
// Height 0 root .. 1 top: share of that push, slope of the stem.
vec2 ventoBow(float t){t=clamp(t,0.,1.15);return vec2(t*t*(1.5-.5*t),3.*t-1.5*t*t);}
// How far its leaves are turned over, for the light: 0..1.
float ventoPale(vec4 air,vec3 land,float bare){return smoothstep(2.8,10.5,ventoA.z*land.x*air.z)*(1.-bare);}
// p a point of the tree in its own frame, hub the socket it hangs on (p itself
// for wood), q the root in the world, r the turn of the tree, sc its size, rv the
// attribute, H its height in its own frame, small 0..1 how much of the fine
// motion is left at this distance. aria: x leaves turned over, y how they shake.
// (2 readings; 1 on a trunk and beyond the fine motion)
vec3 treeWind(vec3 p,vec3 hub,vec3 q,mat3 r,float sc,vec4 rv,vec4 info,vec3 face,float H,float sp,float pick,float bare,float small,out vec2 aria){
#ifdef VENTO_OFF
  aria=vec2(0.);return p;
#endif
  vec4 air;vec3 e=ventoHere(q.xz);
  vec2 D=ventoStem(q.xz,H*sc,sp,pick,bare,e,air);
  float U=ventoA.z*e.x;
  D=(vec3(D.x,0.,D.y)*r).xz/sc;
  float t=p.y/H;vec2 bow=ventoBow(t);
  vec3 d=vec3(D.x*bow.x,-bow.y/H*dot(D,p.xz)-.6*dot(D,D)*bow.x*bow.x/H,D.y*bow.x);
  aria=vec2(ventoPale(air,e,bare),U*air.w*(1.-.6*bare));
#ifndef DEPTH
#ifndef VENTO_LITE
  float time=ventoNow();
  if(small>.004){
    vec3 W=vec3(e.y,0.,e.z)*r,S=vec3(-W.z,0.,W.x);
    float P=pow(U,1.6)*small*(1.-.45*bare),h1=0.;
    if(rv.x>0.){
      // The limb: pushed across its own axis, bobbing; its end comes later than
      // its foot. Whippy ones are slow and go far, stiff ones quick and little.
      // A side branch adds its own swing, 1 to 3 Hz, and lags behind the limb.
      float thin=fract(rv.z);h1=fract(floor(rv.z)*.6180339+pick*7.13);
      float h2=fract(h1*13.7+.3);
      vec4 L=ventoSheet(ventoTL(q.xz),(h1-.5)*1.4-rv.x*.07,(h2-.5)*34.,${LIMBS.at+4}.-4.*thin);
      vec3 a=normalize(vec3(hub.x,.16*length(hub.xz)+.01,hub.z)),v=normalize(vec3(0.,1.,0.)-a*a.y);
      // (12 m/s: a limb of 6 m is bent by a foot and swings as much about it)
      float to=dot(W,a),k=.00165*P*(.5+1.1*thin)*(sp>5.5?.6:1.);
      k/=1.+k*max(0.,L.x)*1.5;
      d+=((W-a*to)*L.x+v*(1.1*L.y-.6*to*(L.x-1.))+cross(a,v)*(.5*L.y))*(k*rv.x*rv.x/(rv.x+1.5));
      float b=rv.y+(info.x>1.5&&info.x<1.9?length(p-hub):0.);
      if(b>0.){
        // (two tones a little apart: the swing comes and goes, it is no pendulum)
        float h3=fract(floor(rv.w)*.7548777+pick*3.1+h1),w3=floor((1.1+1.7*h3)*2048.)*(6.2831853/2048.),w4=floor((1.36+1.94*h3)*2048.)*(6.2831853/2048.);
        float s3=.62*air.w*(sin(w3*time+h3*57.-b*1.3)+sin(w4*time+h3*91.-b*1.3));
        k=.0036*P*(sp>5.5?.6:1.);k/=1.+k*max(0.,L.z)*1.4;
        d+=(W*(.75*L.z+.2*s3)+S*(1.3*L.w+.3*s3*(h3-.4))+vec3(0.,(L.w+.5*(L.z-1.))*(h3*2.-.8)+.4*s3,0.))*(k*b*b/(b+.3));
      }
    }
    if(sp>5.5&&t>.55){
      // the leader of a conifer whips
      float w=t*t;w*=w*w;
      float f3=floor((.8+.5*pick)*2048.)*(6.2831853/2048.);
      d.xz+=(W.xz*(air.x-1.+.5*air.w*sin(f3*time+pick*50.))+S.xz*(air.y*1.6+.35*air.w*sin(f3*1.25*time+pick*90.)))*((.0021+.0016*smoothstep(8.,16.,U))*P*w);
    }
    if(info.x>1.5&&info.w>0.){
      // The twig: turns about its socket, tip downwind, and whips. (Whole
      // boughs of the middle crowns have had their share as a side branch.)
      vec3 l=p-hub;
      float g=fract(rv.w+(info.z-.9)*36.7+pick*3.7),n=info.x<1.9?.3:1.,now=time+g*61.;
      float w1=floor((1.9+2.6*fract(g*7.7))*2048.)*(6.2831853/2048.),w2=floor((2.6+3.2*fract(g*3.3))*2048.)*(6.2831853/2048.);
      float s1=sin(w1*now),s2=sin(w2*now),s3=sin(.61*w1*now+2.*s2);
      float U1=U*small*n,lean=min(.75,.026*U1*air.w),shake=min(.34,(.004+.0115*U1)*air.w*(.55+.45*s3)*(sp>5.5?.45:1.));
      shake*=min(1.,U1*.5);
      vec3 e1=normalize(vec3(-face.z,0.,face.x)+vec3(1e-3,0.,0.)),e2=cross(face,e1);
      d+=face*(dot(l,e1*s1+e2*(.8*s2))*shake+dot(face,W)*length(l)*info.w*1.4*lean)+cross(face,l)*(shake*.6*s3);
      // leaves fold up and stream: the spray gets smaller, the crown opens to the sky
      if(sp<5.5)d-=l*(.15*n*aria.x);
    }
  }
#endif
#endif
  return p+d;
}
`
// The single leaf, in the fragment: leaves are painted thirty to a twig, each
// with a number of its own (fa.r). In the wind it flutters about its stalk, so its
// face catches the light and loses it; in a gust it turns over and shows its
// pale underside. An aspen never stands still, an oak hardly moves. The outline is
// left alone: the depth pass has cut the same one.
export const fogliaGLSL=/*glsl*/`
varying vec2 vAria;
uniform vec4 ventoB;
#ifndef FARWOOD
#ifdef EQUAL
// Where the leaf in this pixel was one picture ago because of the wind alone, in
// heights of the picture. It goes into the alpha of the picture together with the
// share of sunlight (light.js sunTag), as a half float of 2 and more; the resolve
// (reconstruct.js) looks for the past of the leaf there and not where it hangs now.
varying vec2 vMoto;
float leafTag(vec2 m,float share){
  ivec2 i=ivec2(floor(clamp(m/.00017,-35.,35.)+.5))+35;
  int k=int(clamp(share,0.,1.)*2.+.5);
  return unpackHalf2x16(uint(0x4000+k*5041+i.x*71+i.y)).x;
}
#endif
#endif
vec3 ventoFlutter(vec3 n,float seed,float sp,float crisp){
  float quiver=sp<.5?.3:sp<1.5?.55:sp<3.5?.6:sp<4.5?.85:sp<5.5?1.25:.1;
  float a=quiver*crisp*min(1.,vAria.y*.11);
  if(a<.01)return n;
  float g=fract(seed*47.3),w=floor((2.4+3.4*fract(seed*31.7))*2048.)*(6.2831853/2048.),t=(ventoB.z<0.?clock:ventoB.z)+g*37.;
  vec3 e=normalize(cross(n,vec3(.31,.83,.46)));
  float s=sin(w*t);
  return normalize(n+(e*(s+.5*sin(2.3*w*t))+cross(n,e)*cos(w*t*.73))*a);
}
// c the pigment of the upper side
vec3 ventoRovescio(vec3 c,float seed,float sp,float crisp){
  float pale=sp<.5?.4:sp<1.5?.3:sp<2.5?.5:sp<3.5?.85:sp<4.5?.55:sp<5.5?.8:.3;
  float share=.62*vAria.x;
  float on=mix(share,smoothstep(1.-share-.05,1.-share+.05,fract(seed*17.3+.13)),crisp);
  float L=dot(c,vec3(.3,.59,.11));
  return mix(c,mix(c,vec3(L)*vec3(1.08,1.02,.8),.45)*1.45+vec3(.03,.031,.026),on*pale);
}
// Under every needle of fir, hemlock and white pine run two white bands (a spruce has less of it):
// when a gust lifts the sprays a silver sheen goes over the slope.
vec3 ventoArgento(vec3 c,float sp){return c+(c*.3+vec3(.012,.0155,.0145))*(vAria.x*(sp<6.5?.55:1.));}
`
