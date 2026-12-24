// Rupe • the rock walls beside the real roads as ONE closed skin. The survey
// knows where a wall stands and how high it is, not how it is broken (parete.js
// has its banks). Split into loose slabs it looked like stacked crates: every
// piece had a plane of its own, and between two of them one looked into nothing.
// Here a wall is a field of depths: for every station along the road and every
// height, how far out the rock stands. Joints cut it on three scales. Between
// two joints of the great set a whole buttress stands forward or back; inside it
// blocks of two to six metres keep, by and large, to a few common planes, so
// that broad faces run on across a crack; only where the rock is shattered do
// they fall apart into fists and loaves. The rows and columns of the mesh move
// onto the joints they pass, so an edge is a line and never a staircase, and a
// step has its side, its tread and its ceiling, however deep it is. At the rim
// the rock dives under the hill (rilievo.js, skin): soil lies over it, no seam.
// Sandstone (NY-23A) uses the same mesh with level beds in place of joints.
// No DOM, runs in the scenery worker.
import {real,routeName,CHUNK,PAVE,altitude,heading,roadPoint,sidePoint,landCover,alpine,noise,smooth,clamp,mix} from './route.js'
import {lite,rich} from './leggero.js'
import {frei} from './frei.js'
import {STONE,REACH,STEP,BACK,bank,station,reach,steepness,share,clear,behind} from './parete.js'

const {abs,min,max,floor,hypot,sqrt,ceil}=Math,imul=Math.imul
// size of the blocks, depth of their steps, how readily the stone shatters, how
// round its edges are, how far its faces lean with the slope
const P={
  ny218:{size:1,deep:1,loose:.05,round:.22,lean:.55},
  ny73:{size:1.15,deep:.9,loose:-.05,round:.8,lean:.6},
  ny86:{size:1.1,deep:.85,loose:-.1,round:.9,lean:.6},
  whiteface:{size:1.3,deep:.8,loose:-.15,round:1,lean:.7},
  ny9n:{size:.8,deep:.7,loose:0,round:1,lean:.65},
  ny23a:{size:1,deep:1,loose:0,round:.35,lean:0,beds:true}
}[routeName]
const NI=480,DU=CHUNK/NI,PAD=32,NC=NI+2*PAD+1
// Rows by height above the road: a hand and a half apart where one drives past,
// coarser towards the top. Past two heights every second column ends.
// The light game (leggero.js) has every second column from the ground up and
// rows twice as far apart: a quarter of the work and of the triangles. Not so the strong Mac: there every edge of a block was one cut a foot long,
// and a recess a box of card. It has the fine mesh, 60000 triangles more in all of a picture (?roccia=0: the coarse one there too).
export const grosso=lite&&!(rich&&!/[?&]roccia=0/.test(globalThis.location?.search??''))
const H=[];let GAP=.16,J1=0,J2=0
const four=v=>4*Math.round(v/4)
export function sottile(on){
  GAP=on?.3:.16;H.length=0;for(let h=-.64;h<62;h+=h<4.6?GAP:GAP*(1+(h-4.6)/12))H.push(h)
  J1=on?0:four(H.findIndex(h=>h>8.5));J2=four(H.findIndex(h=>h>21));faces?.clear()
}
const stepOf=j=>j<J1?1:j<J2?2:4
const row=h=>h<4.6?(h+.64)/GAP:(5.24+12*Math.log(1+(h-4.6)/12))/GAP

// 0..1 from three whole numbers
const h3=(a,b,c)=>{let k=imul(a|0,0x27d4eb2d)^imul(b|0,0x165667b1)^imul(c|0,0x9e3779b1);k=imul(k^k>>>15,0x2c1b3c6d);k=imul(k^k>>>12,0x297a2d39);return ((k^k>>>15)>>>0)/4294967296}

// --- the smooth part of a wall, on a grid of two thirds by half a metre ---
// surveyed face, guide of the leaning faces, how much of a wall stands there,
// two warps that bend the joints, shattered or massive, piers and bays
const GU=2/3,GH=.5,GW=CHUNK/GU+25,CH=8
const fields=new Map()
function field(start,s){
  const key=2*start+(s>0?1:0);let f=fields.get(key)
  if(f!==undefined)return f
  if(fields.size>12)fields.delete(fields.keys().next().value)
  const B=bank(start,s)
  if(!B){fields.set(key,null);return null}
  // rows count from the road, or from the water where a river runs below it
  const at=u=>{const q=station(B,u),r=floor(q);return mix(B.alt[r],B.alt[r+1],q-r)+.1},base=B.wet?at:altitude
  const R=B.foot.length,hb=B.top-min(...B.alt)+2,kh=ceil(hb/GH)+3,a=new Float32Array(R*kh),c=new Float32Array(R*kh),g=new Float32Array(R*kh),b=new Float32Array(R*kh)
  let any=0,tall=0
  for(let r=0;r<R;r++){
    const u=start+(r-BACK)*STEP,alt=base(u);let last=B.foot[r],ok=-1,cl=1
    for(let k=0;k<kh;k++){
      const h=-1+k*GH,y=alt+h,q=reach(B,r,y),i=r*kh+k
      if(q<99){a[i]=last=max(B.foot[r],q);ok=h}else a[i]=last+(h-ok)*1.3
      if(q>=99||q>REACH+6){c[i]=0;continue}
      if(!(k&1))cl=clear(clamp(u,start,start+CHUNK-.01),s,q,B.wet)?1:0
      const t=steepness(B,u,y)
      c[i]=cl*share(B,u,y)*(1-smooth(REACH-2,REACH+6,q))
      b[i]=c[i]*behind(t)
      if(c[i]>.1){any++;tall=max(tall,h)}
    }
  }
  if(any<4){fields.set(key,null);return null}
  // the guide: the survey without its steps, two metres wide and two high
  for(let r=0;r<R;r++)for(let k=0;k<kh;k++){
    let v=0,w=0
    for(let x=-1;x<=1;x++)for(let z=-3;z<=3;z++){const p=clamp(r+x,0,R-1)*kh+clamp(k+z,0,kh-1),q=(2-abs(x))*(4-abs(z));v+=a[p]*q;w+=q}
    g[r*kh+k]=v/w
  }
  // (nodes on the seams between chunks: both sides read the same numbers there)
  const F=new Float32Array(GW*kh*CH),u0=start-12*GU
  for(let i=0;i<GW;i++){
    const u=u0+i*GU,alt=base(u),q=station(B,u),r=floor(q),t=q-r
    const w=P.beds?sidePoint(u,s*10):null,tilt=w?bedTilt(w.x,w.z):0
    for(let k=0;k<kh;k++){
      const y=alt-1+k*GH,o=(k*GW+i)*CH,p=r*kh+k,n=p+kh
      F[o]=mix(a[p],a[n],t);F[o+1]=mix(g[p],g[n],t);F[o+2]=mix(c[p],c[n],t);F[o+7]=mix(b[p],b[n],t)
      F[o+3]=1.3*noise(u*.105+s*17,y*.12)+.4*noise(u*.47,y*.52+9)
      F[o+4]=P.beds?tilt+.09*noise(u*.17,y*.5)+.05*noise(u*.6+4,y*.9):.95*noise(u*.083+40,y*.105+s*3)+.27*noise(u*.41+7,y*.6)
      F[o+5]=noise(u*.047+s*5,y*.075+2)
      F[o+6]=.8*noise(u*.062+9,y*.07+s)+.55*noise(u*.021+3,s*4)
    }
  }
  f={F,kh,u0,B,s,start,base,beds:new Map(),top:min(tall+3,H[H.length-5]),foot:u=>{const q=station(B,u),r=floor(q);return mix(B.foot[r],B.foot[r+1],q-r)}}
  fields.set(key,f);return f
}
// The eight values at a place.
let qR=0,qG=0,qC=0,qU=0,qV=0,qZ=0,qN=0,qB=0
function pick(f,u,h){
  const x=clamp((u-f.u0)/GU,0,GW-1.001),y=clamp((h+1)/GH,0,f.kh-1.001),i=floor(x),k=floor(y),a=x-i,b=y-k,F=f.F,o=(k*GW+i)*CH,p=o+CH,q=o+GW*CH,r=q+CH,w0=(1-a)*(1-b),w1=a*(1-b),w2=(1-a)*b,w3=a*b
  qR=F[o]*w0+F[p]*w1+F[q]*w2+F[r]*w3;qG=F[o+1]*w0+F[p+1]*w1+F[q+1]*w2+F[r+1]*w3;qC=F[o+2]*w0+F[p+2]*w1+F[q+2]*w2+F[r+2]*w3
  qU=F[o+3]*w0+F[p+3]*w1+F[q+3]*w2+F[r+3]*w3;qV=F[o+4]*w0+F[p+4]*w1+F[q+4]*w2+F[r+4]*w3
  qZ=F[o+5]*w0+F[p+5]*w1+F[q+5]*w2+F[r+5]*w3;qN=F[o+6]*w0+F[p+6]*w1+F[q+6]*w2+F[r+6]*w3;qB=F[o+7]*w0+F[p+7]*w1+F[q+7]*w2+F[r+7]*w3
}

// --- the joints ---
// Cells of uneven width along one line: the cell x lies in, its middle, and how
// far (signed) the nearest joint is.
let jC=0,jM=0,jD=0,jL=0
function joint(x,k,jit){
  let n=floor(x),a=n+jit*(h3(n,k,11)-.5),b
  if(x<a){n--;b=a;a=n+jit*(h3(n,k,11)-.5)}
  else{b=n+1+jit*(h3(n+1,k,11)-.5);if(x>=b){n++;a=b;b=n+1+jit*(h3(n+1,k,11)-.5)}}
  jC=n;jM=(a+b)*.5
  if(x-a<b-x){jD=a-x;jL=n}else{jD=b-x;jL=n+1}
}
// Offset of the rock at a place, without its fine relief. Leaves behind the
// distance to the nearest great and small joint along the wall (s1, s2) and up
// it (f1, f2), how wide those gape, the number of the block and how worn it is.
let s1=9,s2=9,f1=9,f2=9,oS1=0,oS2=0,oF1=0,oF2=0,id=0,worn=0
const HW=13.5,HH=10.5
// (one column runs through the same blocks for a while: their numbers are kept)
// (wide: metres between two columns there, tight: between two rows)
let wide=DU,tight=.16
let key=-1,lean=0,dip=0,WB=1,HB=1,push=0,deep=0,hue=0,cell=-1,step=0,t0=0,t1=0,sh=0,W2=1,H2=1,l2=0,d2=0,a2=0,kind=0
let c1=0,n1=0,e1=9,k1=0,c2=0,n2=0,e2=9,k2=0
function buttress(k){
  key=k
  const a=h3(k,1,21),b=h3(k,2,21),c=h3(k,3,21),d=h3(k,4,21)
  lean=(a-.5)*.84;dip=(b-.5)*.6;WB=P.size*(2.2+3.4*c*c+.6*c);HB=P.size*(1.4+2.8*d*d+.6*d);push=(h3(k,6,21)-.5)*.75*P.deep;deep=P.deep*(.3+.55*h3(k,5,21));hue=floor(16*h3(k,7,21))/16
}
function chunk(k){
  cell=k
  const r=h3(k,1,33);step=(r<.17?-1:r>.8?1:0)*deep*(r>.8?min(1,WB/3.6,HB/2.8):1);t0=(h3(k,2,33)-.5)*.11;t1=(h3(k,3,33)-.5)*.08;sh=h3(k,5,33);kind=h3(k,6,33)
  // a corner or a whole side of it has gone along an oblique joint
  const g=h3(k,13,33)*6.283,q=h3(k,14,33)*6.283,m=min(WB,HB);c1=Math.cos(g);n1=Math.sin(g);e1=m*(.04+.42*h3(k,15,33));k1=h3(k,16,33)<.62?.2+.95*h3(k,17,33)**2:0
  c2=Math.cos(q);n2=Math.sin(q);e2=m*(.12+.4*h3(k,18,33));k2=h3(k,19,33)<.45?.2+.8*h3(k,20,33):0
  W2=P.size*(.55+1.25*h3(k,7,33));H2=P.size*(.42+.95*h3(k,8,33));l2=(h3(k,9,33)-.5)*.75;d2=(h3(k,10,33)-.5)*.55;a2=P.deep*(.09+.36*h3(k,11,33))
}
function jointed(f,u,h,y){
  pick(f,u,h)
  const sd=f.s>0?0:500,U=u+qU,V=y+h+qV,Gu=qG,N=qN
  // a buttress
  const x1=(U+.2*V)/HW;joint(x1,sd+1,.9)
  const I=jC;s1=jD*HW;oS1=.6+.4*h3(jL,sd,5)
  const y1=V/HH+3.7*h3(I,sd,7);joint(y1,I*31+sd+2,.85)
  const J=jC;f1=jD*HH;oF1=.55+.45*h3(jL,I,6)
  const k=imul(I,7919)+J*104729+sd;if(k!==key)buttress(k)
  // a block in it: its joints lean and dip their own way in every buttress
  const ul=(x1-I)*HW,vl=(y1-J)*HH,q=(vl-dip*ul)/HB;joint(q,k+3,.85)
  const j=jC,dq=(q-jM)*HB;let d=jD*HB
  if(abs(d)<abs(f1)){f1=d;oF1=.9*h3(k,jL,8)}
  const p=(ul+lean*vl)/WB+7*h3(k,j,5);joint(p,k+j*13+4,.9)
  const i=jC,dp=(p-jM)*WB;d=jD*WB
  if(abs(d)<abs(s1)){s1=d;oS1=.9*h3(k+j*17,jL,9)}
  const c=imul(k,31)+i*613+j*7;if(c!==cell)chunk(c)
  // where that block sits in the survey: its own middle, not this very spot
  pick(f,u-dp,h-dq)
  const Z=clamp(.27+P.loose+1.15*qZ,0,1)
  let off=.28+.62*P.deep*(.25*N+.75*qN)+push+step+t0*dp+t1*dq
  const w1=dp*c1+dq*n1-e1,w2=dp*c2+dq*n2-e2;if(w1>0)off+=min(.95,w1*k1);if(w2>0)off+=min(.7,w2*k2)
  // (sixteen shades of buttress, sixteen of block in each)
  id=hue+.0625*h3(c,4,33);worn=h3(c,12,33)
  // shattered: the block has come apart once more
  s2=f2=9
  if(sh<.04+.96*Z&&W2>2.6*wide&&H2>2.6*tight){
    let j2=0,i2=0
    if(kind<.82){joint((dq-d2*dp)/H2+.5,c+5,.9);j2=jC;f2=jD*H2;oF2=.75*h3(c,jL,12)}
    if(kind>.18){joint((dp+l2*dq)/W2+5*h3(c,j2,13),c+j2*3+6,.95);i2=jC;s2=jD*W2;oS2=.75*h3(c+j2,jL,14)}
    const r2=h3(c+j2*57,i2,34)
    off+=r2<.17?-.7*a2:r2>.86?1.7*a2:r2>.6?a2:0
    id=hue+.0625*h3(c+j2,i2,35);worn*=.7
  }else if(WB*HB>8&&sh>.3){
    // A broad face is no single sheet either: joints of its own part it, and
    // the parts stand a finger or a hand forward or back.
    const w=(1.5+1.7*kind)*P.size;let j2=0,i2=0
    joint((dq-d2*dp)/(.8*w)+.5,c+5,.9);j2=jC;f2=jD*.8*w;oF2=.7*h3(c,jL,12)
    joint((dp+l2*dq)/w+5*h3(c,j2,13),c+j2*3+6,.95);i2=jC;s2=jD*w;oS2=.7*h3(c+j2,jL,14)
    const r2=h3(c+j2*57,i2,34)
    off+=((r2-.5)*.14+(r2>.88?.12:0))*P.deep
    id=hue+.0625*h3(c+j2,i2,35)
  }
  return P.lean*Gu+qR-P.lean*qG+off
}
// --- the beds of the Catskills ---
// Rivers laid them, and nothing in a river bed runs on: every bed swells, thins
// out and ends after five to twenty-five metres and another begins beside it; a
// flag of a hand's breadth lies next to a bench of two metres. So a cut is never
// a row of level courses. Bodies of such sandstone lie on each other with shale
// between them, red or grey, soft as earth, and that comes and goes as well: it
// crumbles back and leaves a hollow slope under the sandstone, which breaks along
// joints that lean, each bed by its own. The bodies are the same on both sides of
// the road and all the way up the clove. Base and top of the sandstone of each.
let BY=null,BT=null
function strata(){
  let lo=1e9,hi=-1e9;for(let d=0;d<=real.length;d+=40){const y=altitude(d);lo=min(lo,y);hi=max(hi,y)}
  const b=[],t=[];let y=floor(lo/50)*50-50
  for(let n=0;y<hi+95;n++){b.push(y);y+=2.4+4.8*h3(n,1,71)**1.5;t.push(y);y+=.3+.95*h3(n,4,71)**1.5}
  BY=new Float64Array(b);BT=new Float64Array(t)
}
// (the sandstone is grey, one bed in fourteen rusty red: litica.js has 4, 5, 10 and 11 for that)
const GREY=[0,3,4,5,6,9,10,11,12],shadeOf=k=>h3(k,10,74)<.07?2:GREY[floor(9*h3(k,8,74))],mud=n=>floor(3*h3(n,8,73))
// The same bodies for the far walls of the clove (strapiombo.js): from which height
// (metres of the world plus bedTilt(x,z)) each lies, 1 for shale, its shade 0..15.
export const bedTilt=(x,z)=>.5*Math.sin(x*.031+z*.017)+.45*Math.sin(z*.027-x*.013+2)
export function letti(){
  if(!P?.beds)return null;if(!BY)strata()
  const y=[],shale=[],shade=[];BY.forEach((b,n)=>{y.push(b,BT[n]);shale.push(0,1);shade.push(3+shadeOf(16*n),mud(n))})
  return {y,shale,shade}
}
// The lower and the upper face of the shale on top of body n at u.
let sLo=0,sHi=0
function contact(n,u){
  if(n<0){sLo=sHi=BY[0];return}
  const s=BY[n+1]-BT[n],c=(BT[n]+BY[n+1])/2+.34*noise(u*.06,n*7.31)+.13*noise(u*.23+3,n*3.7),t=.5*clamp(s*(mud(n)<2?.75:1)*(.5+1.5*noise(u*.085+40,n*5.3))-.09,0,1.05)
  sLo=c-t;sHi=c+t
}
// Where the beds of body n lie along one side of a chunk: its base, the tops of
// its beds (two on one height: that one has ended there), the top of the shale;
// a set for every half metre from nine metres before the chunk.
const BN=14,BW=BN+2,NB=2*(CHUNK+18)+2
const thick=K=>{const q=h3(K,1,81),r=h3(K,2,81);return q<.22?1+1.3*r:q<.62?.4+.6*r:.15+.2*r}
function beds(f,n){
  let t=f.beds.get(n);if(t)return t
  f.beds.set(n,t=new Float32Array(NB*BW))
  const S=[];let all=0;for(let i=0;i<BN&&all<1.45*(BT[n]-BY[n]);i++){const w=thick(16*n+i);S.push(w);all+=.6*w}
  const w=new Float32Array(BN)
  for(let i=0;i<NB;i++){
    const u=f.start-9+.5*i+(f.s>0?0:7000),o=i*BW;contact(n-1,u);const a=sHi;contact(n,u)
    let sum=0,k=0;for(;k<S.length;k++){const K=16*n+k;sum+=w[k]=max(0,S[k]*(.6+1.05*noise(u*clamp(.085/S[k],.03,.15)*(.75+.5*h3(K,3,81)),K*2.7+.4))-.07)}
    if(sum<.25){sum+=1-w[0];w[0]=1}
    let y=a;t[o]=a;for(k=0;k<BN;k++)t[o+k+1]=k<S.length?y+=w[k]*(sLo-a)/sum:sLo
    t[o+BN+1]=sHi
  }
  return t
}
let bi=0,bf=0
const level=(t,k)=>t[bi+k]+(t[bi+BW+k]-t[bi+k])*bf
function bed(f,u,h,y){
  if(!BY)strata()
  pick(f,u,h)
  const sd=f.s>0?0:500,yy=y+h+qV,U=u+.45*qU,Ru=qR,N=qN
  let n=0;for(let b=BY.length-2;n<b;){const m=n+b+1>>1;if(BY[m]<=yy)n=m;else b=m-1}
  const p=clamp((U-f.start+9)*2,0,NB-1.001),i=floor(p);bi=i*BW;bf=p-i
  let t=beds(f,n);if(n&&yy<level(t,0))t=beds(f,--n);else if(yy>=level(t,BN+1))t=beds(f,++n)
  let k=0,lo=level(t,0),hi=level(t,1);while(k<BN&&yy>=hi){k++;lo=hi;hi=level(t,k+1)}
  const K=16*n+k,mid=(BY[n]+BT[n])/2,T=max(.02,hi-lo)
  if(yy-lo<hi-yy){f1=lo-yy;oF1=.3+.7*h3(K,5,72)}else{f1=hi-yy;oF1=.3+.7*h3(K+1,5,72)}
  f2=9
  // the great joints go through the whole body and part it into piers, a step to
  // the side from one bed to the next
  joint((U+(h3(n,6,72)<.5?-1:1)*(.09+.17*h3(n,16,72))*(yy-mid)+(h3(K,11,72)-.5)*1.6)/5.6+9*h3(n,7,72),n*3+sd,.9)
  const m=jC;s1=jD*5.6;oS1=.5+.5*h3(jL,n,8)
  // (a body of sandstone stands upright, whatever the slope of the bank)
  pick(f,u,h+(mid-yy)*.8)
  const Z=qZ
  let off=.25+(h3(n,m,9)-.45)*.62+.4*N+.18*Ru+.82*qR+max(0,Z-.42)*1.7
  s2=9
  if(k===BN){
    // flush with the bed below it, where its own crumbs lie, hollow under the one above
    off+=min(.66,.85*T)*(.6+.6*h3(n,5,73))*smooth(-.05,1,(yy-lo)/T+.3*noise(u*.6,n*3.7))+min(.13,.3*T)*noise(u*1.7,yy*3.1)
    id=(mud(n)+h3(n,m,75))/16;worn=1
  }else{
    const W=clamp(thick(K)*(1.2+2.6*h3(K,2,74)**1.4),.75,5.2),q=(U+(h3(K,3,74)<.5?-1:1)*(.09+.18*h3(K,12,74))*(yy-mid))/W+7*h3(K,4,74);joint(q,K*7+sd+9,.95)
    s2=jD*W;oS2=.8*h3(K,jL,15)
    const r=h3(K,jC,16+sd),e=h3(K,jC,17+sd),a=(yy-lo)/T
    // each bed stands out or back, leans a little, and none of it evenly
    // (a flag of a hand's breadth cannot stand out as far as a bench)
    let o=((h3(K,6,74)-.45)*.36+.16*noise(U*.13,K*1.7))*min(1,.25+T)+(h3(K,13,74)-.5)*.2*(yy-(lo+hi)/2)+(e-.5)*.05*(q-jM)*W
    // Where a block has gone its niche is no deeper than it was high, rubble lies
    // on the floor in a slope, and one side of it has broken away as well.
    if(r<.08&&T>.34&&W<2.6*T)o+=min(.36,.06+.42*T)*smooth(-.1,.85,a+.3*noise(U*1.9,yy*2.3)-.6*max(0,(q-jM)*(e<.5?-2:2)))
    else o+=r<.18?-.15*e:.07*(e-.5)
    off+=o*smooth(.05,.28,T)
    id=(3+shadeOf(K)+e)/16;worn=h3(K,9,74)
  }
  return off
}
let zero=altitude // height of row 0 along the side that is being built
let RM,D,T,E,SU,SH,CC,HILL,OP,AO,SKY,WET,ID,OLD,ON,MK,DG,ZZ,PX,PY,PZ,SUM,MAP // (RM: 1 where earth lies, on a bench)
// The bench for all this, 18 MB, with the wider rows of the light game half of it: laid out when the first wall is built. As a rule a worker does that, and the
// page itself never needs one.
function banco(){
  const NV=NC*(H.length+6);if(D?.length>=NV)return
  const f=()=>new Float32Array(NV),b=()=>new Uint8Array(NV)
  RM=b();D=f();T=f();E=f();SU=f();SH=f();CC=f();HILL=f();OP=f();AO=f();SKY=f();WET=f();ID=b();OLD=b();ON=new Int8Array(NV);MK=b();DG=b();ZZ=b()
  PX=f();PY=f();PZ=f();SUM=new Float32Array(NV*15);MAP=new Int32Array(NV*5)
  vp=new Float32Array(3e5);vn=new Int8Array(4e5);vu=new Float32Array(2e5);va=new Uint8Array(4e5);vb=new Uint8Array(4e5)
  wp=new Int16Array(4e5);wn=new Int8Array(4e5);wu=new Int16Array(2e5);wa=new Uint8Array(4e5);wb=new Uint8Array(4e5)
}
// A second after the last wall it is handed back, in the worker and in the page: between two walls of a drive, and while a page draws its first picture, nobody needs it.
let ozio=0
function riposa(){
  clearTimeout(ozio);ozio=setTimeout(()=>{
    frei(RM,D,T,E,SU,SH,CC,HILL,OP,AO,SKY,WET,ID,OLD,ON,MK,DG,ZZ,PX,PY,PZ,SUM,MAP,vp,vn,vu,va,vb,wp,wn,wu,wa,wb)
    RM=D=T=E=SU=SH=CC=HILL=OP=AO=SKY=WET=ID=OLD=ON=MK=DG=ZZ=PX=PY=PZ=SUM=MAP=vp=vn=vu=va=vb=wp=wn=wu=wa=wb=undefined
  },1000);ozio.unref?.()
}
// Splinters: heights on a lattice of triangles and flat between them, so that a
// broken face is made of small planes that meet in edges, not of hills.
const splinter=(x,y,k)=>{
  const q=(x+y)*.366025,a=x+q,b=y+q,i=floor(a),j=floor(b),f=a-i,g=b-j,h0=h3(i,j,k),h2=h3(i+1,j+1,k)
  return f>g?h0+(h3(i+1,j,k)-h0)*(f-g)+(h2-h0)*g-.5:h0+(h3(i,j+1,k)-h0)*(g-f)+(h2-h0)*f-.5
}
// Fills the grid of one side of a chunk; returns the number of rows, 0 if none.
// The two columns (rows) on either side of a joint both move onto it, each with
// the depth of its own block: that is what makes a step stand square and its
// edges run clean, however the joint wanders through the mesh.
function relief(start,s){
  const f=field(start,s);if(!f)return 0
  const nr=min(H.length-1,4*ceil((row(f.top)+2)/4)),e=.012,block=P.beds?bed:jointed
  zero=f.base
  for(let c=0;c<NC;c++){
    const u0=start+(c-PAD)*DU,foot=f.foot(u0),y0=zero(u0)
    for(let j=0;j<=nr;j++){
      const st=stepOf(j);if((c-PAD)%st)continue
      wide=st*DU;tight=H[min(nr,j+1)]-H[min(nr-1,j)]
      const o=j*NC+c,h0=H[j];pick(f,u0,h0)
      SU[o]=u0;SH[o]=h0;E[o]=9;CC[o]=qC;ON[o]=0;OP[o]=0;HILL[o]=qR+qB
      if(qC<.015){D[o]=qR+2.4;ID[o]=128;OLD[o]=128;continue}
      const C0=qC,R0=qR,B0=qB,wu=qU,wv=qV,cu=DU*st,above=j<nr?H[j+1]-h0:.1,below=j?h0-H[j-1]:.1
      let d=block(f,u0,h0,y0),u=u0,h=h0,nS=0,nF=0,big=0,on=0,op=0
      if(abs(s1)<cu){nS=s1;big=1;op=oS1;on=nS>0?1:-1}else if(abs(s2)<cu){nS=s2;op=oS2;on=nS>0?1:-1}
      const inside=v=>v>0?v<above:-v<below
      if(j&&inside(f1)){nF=f1;big|=2;op=max(op,oF1);on+=nF>0?4:-4}else if(j&&inside(f2)){nF=f2;op=max(op,oF2);on+=nF>0?4:-4}
      if(on){
        const a=nS>0?e:nS<0?-e:0,b=nF>0?e:nF<0?-e:0
        u+=nS-a;h+=nF-b;d=block(f,u,h,y0)
        // (the joints are curved: once more, and back if that was across)
        let x=nS?(big&1?s1:s2)-a:0,z=nF?(big&2?f1:f2)-b:0
        if(abs(x)>.08)x=0;if(abs(z)>.08)z=0
        if(x*a<-e*e||z*b<-e*e){u+=2*x;h+=2*z;d=block(f,u,h,y0);u-=x;h-=z}else{u+=x;h+=z}
        // no edge is a drawn line: bites and splinters, the same for both sides
        const y=y0+h
        if(nS)u+=.13*splinter(y*1.9,u0*.21+7,s+61)+.05*noise(y*3.7,u0*.4)
        if(nF)h+=P.beds?.05*splinter(u*1.7,y0*.05+h0*.3,s+62):.1*splinter(u*1.7,y0*.05+h0*.3,s+62)+.04*noise(u*3.5,h0)
      }
      const Z=clamp(.27+P.loose+1.15*qZ,0,1),y=y0+h,U=u+wu,V=y+wv
      // the skin of the stone itself: low swells, and the planes of broken faces
      if(P.beds){const soft=id<.1875;d+=.05*noise(u*.6+s*3,V*.4)+(soft?.22:.05+.05*Z)*splinter(U*1.5,V*(soft?3.1:1.1),s+40)+(soft?.12:.035)*splinter(U*3.1+V*.3,V*(soft?5:2.2),s+50)}
      else d+=.06*noise(u*.8+s*3,y*.9)+(.08+.2*Z)*splinter(U*.52,V*.47,s+40)+(.035+.11*Z)*splinter(U*1.35+V*.3,V*1.3,s+50)
      ID[o]=256*id;OLD[o]=255*worn;ON[o]=on;OP[o]=op;ZZ[o]=255*Z
      // never as deep as the ground behind it, under the soil at the rim, never past the foot
      const most=R0+B0-1;if(C0>.5&&d>most)d=most+.5*(1-Math.exp((most-d)/.5))
      // (nor far in front of the survey: a block sits where its middle belongs, and
      // across a river that was the near shoulder, a beam of rock over the gap)
      // (and near the end of a wall it lies close: a lower edge that stood out hung free)
      const least=R0-.15-1.75*smooth(.25,.95,C0);if(d<least){const k=.1+.6*smooth(.25,.95,C0);d=least-k*(1-Math.exp((d-least)/k))}
      // (NY-218 at 2804 m: of two hollows side by side one is closed, they looked at you like a mask)
      if(real?.id==='ny218'&&s>0&&u>2802.6&&u<2804.7&&d>6.3){const q=((u-2803.6)/1)**2+((h-2.75)/1.15)**2;d=6.3+.05*noise(u*2.1,h*1.7)+(d-6.3)*smooth(.7,1,q)}
      // (it comes out of the soil with a side of its own, not as a stain on the slope)
      d+=(1-smooth(.1,.5,C0+.09*noise(u*1.1+s*5,h*1.3)))*(1.9+1.8*smooth(7,18,h)+3*smooth(24,44,h))
      const fo=foot-.45*smooth(4.6,7.5,h),room=max(.1,min(1.2,R0+.55-fo));if(d<fo+room)d=fo+room*Math.exp((d-fo-room)/room)
      // earth and leaves that have drifted against its foot
      // (in a flat fan: leaves slide from anything steeper than a roof)
      if(h<1){const b=.24+.26*noise(u*.47+9,s*2.3),q=b>.05?min(1,1-(h+.1)/b):0;if(q>0)d-=q*sqrt(q)*1.45*(b+.1)*(.85+.3*noise(u*.29+s*3,1.7))*min(1,C0*2)}
      SU[o]=u;SH[o]=h;D[o]=d
    }
  }
  // A piece that stands free on both sides and is less than a foot wide is no
  // rock: a peg on its ledge, in the snow a row of little towers, and one that
  // is a hand high a board. A slit as narrow is a crack, no deeper than a hand.
  for(let j=0;j<=nr;j++){
    const st=stepOf(j),q=j*NC,end=NC-st
    for(let c=PAD%st+st;c<end;c+=st){
      const d=D[q+c],l=D[q+c-st]-d;if(abs(l)<.09)continue
      let i=c;while(i+st<end&&abs(D[q+i+st]-d)<.07&&SU[q+i+st]-SU[q+c]<.34)i+=st
      const r=D[q+min(end,i+st)]-d;if(SU[q+i]-SU[q+c]>=.34||l*r<=0||abs(r)<.09)continue
      if(l>0){const v=d+min(l,r)-.012;for(let k=c;k<=i;k+=st)T[q+k]=v}
      else if(min(-l,-r)>.14&&SU[q+i]-SU[q+c]<.2){const v=d-min(-l,-r)+.12;for(let k=c;k<=i;k+=st)T[q+k]=v}
    }
  }
  for(let o=0,n=(nr+1)*NC;o<n;o++)if(T[o]){D[o]=T[o];T[o]=0}
  for(let j=1;j<nr;j++){
    const st=stepOf(j)
    for(let c=PAD%st;c<NC;c+=st){
      const o=j*NC+c,d=D[o],p=(j-1)*NC+at(c,j-1),l=D[p]-d;if(l<.1)continue
      let i=j,k=o;while(i+1<nr){const e=(i+1)*NC+at(c,i+1);if(abs(D[e]-d)>=.07||SH[e]-SH[o]>=.13)break;i++;k=e}
      const e=(i+1)*NC+at(c,i+1),r=D[e]-d;if(r<.1||SH[k]-SH[o]>=.13)continue
      const v=d+min(l,r)-.04;for(let m=j;m<=i;m++)T[m*NC+at(c,m)]=v
    }
  }
  for(let o=0,n=(nr+1)*NC;o<n;o++)if(T[o]){D[o]=T[o];T[o]=0}
  // A ledge is no shelf: its lip has broken away here and there and hangs, crumbs
  // and earth lie against the back of it.
  for(let j=1;j<nr-1;j++){
    const st=stepOf(j)
    for(let c=PAD%st;c<NC;c+=st){
      const o=j*NC+c;if(ON[o]<3)continue
      const q=(j+1)*NC+at(c,j+1),r=D[q]-D[o];if(r<.28||SH[q]-SH[o]>.06)continue
      const u=SU[o],a=noise(u*1.7+s*13,j*1.31),b=noise(u*4.3+s*7,j*2.7),k=min(1,r*1.4)
      SH[o]-=k*max(0,.45+.6*a+.35*b)*min(.17,.62*(SH[o]-SH[(j-1)*NC+at(c,j-1)]))
      D[o]+=k*max(0,.3*b-.55*a)*.24
      if(q%NC===c)SH[q]+=k*(.55+.45*noise(u*1.1+s*3,j*.9+4))*min(.3*r,.6*(SH[(j+2)*NC+at(c,j+2)]-SH[q]))
    }
  }
  // On a bench deeper than a step earth and rubble have gathered and lie against
  // the wall behind it, in a slope over as many rows as they are high. (One row of
  // cells across two metres of bench was a field of large flat triangles.)
  RM.fill(0,0,(nr+1)*NC)
  for(let j=1;j<nr-4;j++){
    const st=stepOf(j)
    for(let c=PAD%st;c<NC;c+=st){
      const o=j*NC+c,q=o+NC;if(at(c,j+1)!==c)continue
      const r=D[q]-D[o];if(r<.5||r>3.5||r<1.3*(SH[q]-SH[o])||min(CC[o],CC[q])<.4)continue
      const u=SU[o],b=min(1.3,.12+(.3+.2*noise(u*.7+s*5,SH[o]*.6))*r),lip=.05+.05*noise(u*2.3,SH[o]*1.9)
      let on=false
      for(let m=j+1;m<nr-1;m++){
        const i=m*NC+c;if(at(c,m)!==c)break
        const x=(SH[i]-SH[o])/b;if(x>=1)break
        const v=D[o]+r*(lip+(1-lip)*max(0,x)**.85)+.07*noise(u*1.9+m*3.1,m*.9);if(v<D[i]){D[i]=v;ON[i]=0;RM[i]=on=true}
      }
      if(on){RM[o]=1;if(ON[o]>2)ON[o]-=4}
    }
  }
  // Where both sides of a joint keep one plane it opens as a crack; a step has
  // its corner instead.
  for(let j=0;j<=nr;j++){
    const st=stepOf(j)
    for(let c=PAD%st+st;c<NC-st;c+=st){
      const o=j*NC+c,n=ON[o];if(!n)continue
      const z=n>2?1:n<-2?-1:0,x=n-4*z
      let g=9
      if(x)g=abs(D[o+x*st]-D[o])
      if(z&&j+z<=nr)g=min(g,abs(D[(j+z)*NC+PAD+(c-PAD+(stepOf(j+z)>>1)&-stepOf(j+z))]-D[o]))
      T[o]=g
    }
  }
  // (MK: open along the wall 1, up it 2)
  MK.fill(0,0,(nr+1)*NC)
  for(let j=0;j<=nr;j++){const st=stepOf(j);for(let c=PAD%st+st;c<NC-st;c+=st){
    const o=j*NC+c,n=ON[o];if(!n)continue
    const g=T[o],w=(OP[o]-.45)*smooth(-.3,.3,noise(SU[o]*.7+s*9,SH[o]*.7)),z=n>2?1:n<-2?-1:0;T[o]=0
    if(g<.17&&w>.02){MK[o]=(n-4*z?1:0)|(z?2:0);OP[o]=w*smooth(.17,.03,g)}
  }}
  // A flag or a splinter with no point inside it may open on one side only: with
  // both of its edges in a crack the whole piece lay in the crack, a black window.
  for(let j=0;j<=nr;j++){const st=stepOf(j),p=max(0,j-1),q=min(nr,j+1);for(let c=PAD%st+st;c<NC-st;c+=st){
    const o=j*NC+c;let m=MK[o];if(!m)continue
    if(m&1&&(c-PAD)/st&1&&(MK[o-st]&1&&SU[o]-SU[o-st]>.05||MK[o+st]&1&&SU[o+st]-SU[o]>.05))m&=2
    if(m&2&&j&1){const a=p*NC+at(c,p),b=q*NC+at(c,q);if(MK[a]&2&&SH[o]-SH[a]>.05||MK[b]&2&&SH[b]-SH[o]>.05)m&=1}
    T[o]=m
  }}
  // (and it gapes a finger or two: the splinters of its two sides had drawn some
  // of them apart to a black ribbon as wide as a hand)
  for(let j=0;j<=nr;j++){const st=stepOf(j);for(let c=PAD%st+st;c<NC-st;c+=st){
    const o=j*NC+c,m=T[o];if(!m)continue
    const n=ON[o],z=n>2?1:n<-2?-1:0,x=n-4*z,gap=.014+.034*OP[o]*(1+noise(SU[o]*1.3+j*.37,SH[o]*1.7))
    if(m&1&&x>0&&T[o+st]&1){const p=o+st,k=(SU[p]-SU[o]-gap)/2;if(k>0){SU[o]+=k;SU[p]-=k}}
    if(m&2&&z>0&&j<nr){const p=(j+1)*NC+at(c,j+1),k=(SH[p]-SH[o]-gap)/2;if(k>0&&T[p]&2){SH[o]+=k;if(p%NC===c)SH[p]-=k}}
  }}
  for(let o=0,n=(nr+1)*NC;o<n;o++)if(MK[o]){if(MK[o]=T[o]){D[o]+=(P.beds?.07:.11)*OP[o];E[o]=0}T[o]=0}
  // And no triangle between two joints lies in them with all three points: the
  // cell is cut the other way (DG 1: from a to d, 2: from b to e), or, where that
  // does not help, one of its points is taken out of the crack.
  DG.fill(0,0,(nr+1)*NC)
  const bad=(a,b,c)=>MK[a]&&MK[b]&&MK[c]&&abs((SU[b]-SU[a])*(SH[c]-SH[a])-(SU[c]-SU[a])*(SH[b]-SH[a]))>.012,lift=o=>{MK[o]=0;E[o]=9}
  for(let j=0;j<nr;j++){
    const st=stepOf(j),up=stepOf(j+1),q=j*NC,p=q+NC
    for(let c=PAD%up;c+up<NC;c+=up){
      const a=q+c,b=a+up,e=p+c,d=e+up
      if(up>st){const m=a+st;if(bad(a,m,e)||bad(m,d,e)||bad(m,b,d))lift(m);continue}
      const one=bad(a,b,d)||bad(a,d,e),two=bad(a,b,e)||bad(b,d,e)
      if(one&&two){
        // (a point where two joints meet stays: both lines go through it)
        const k=h3(c+start*6,j,37)<.5,v=k?[a,d,b,e]:[e,b,d,a];let o=v[0];for(const i of v)if(MK[i]===1||MK[i]===2){o=i;break}
        lift(o);DG[a]=o===a||o===d?1:2
      }else if(one)DG[a]=2
      else if(two)DG[a]=1
    }
  }
  return nr
}

// The columns a row has, at or beside column c.
const at=(c,j)=>{const st=stepOf(j);return st<2?c:PAD+(c-PAD+(st>>1)&-st)}
// Edges that stand free are the first to go: frost and the road builders' bars
// have knocked them round, here more and there less.
function weather(nr){
  for(const [reach,k,most] of [[1,.36+.34*P.round,.06+.1*P.round],[3,.02+.63*P.round,.02+.34*P.round]]){
    for(let j=0;j<=nr;j++){
      const st=stepOf(j),ja=max(0,j-reach),jb=min(nr,j+reach),l=reach*st,p=ja*NC,q=jb*NC,j0=j*NC,m=ceil(l/st)*st+st,near=v=>v>0?v<.8?v:.8:0
      for(let c=0;c<NC;c++){
        if((c-PAD)%st)continue
        const o=j0+c,d=D[o];T[o]=0;if(CC[o]<.015||c<m||c>=NC-m)continue
        const v=near(D[o-l]-d)+near(D[o+l]-d)+near(D[p+at(c,ja)]-d)+near(D[q+at(c,jb)]-d)+near(D[p+at(c-l,ja)]-d)+near(D[p+at(c+l,ja)]-d)+near(D[q+at(c-l,jb)]-d)+near(D[q+at(c+l,jb)]-d)
        // (a fresh break is sharp, an old face long since round)
        if(v>.12)T[o]=min(most,v*.125*k)*(.2+1.5*OLD[o]/255)*(.35+1.1*abs(noise(SU[o]*1.3+j*.37,H[j]*1.7+reach)))
      }
    }
    for(let o=0,n=(nr+1)*NC;o<n;o++)if(T[o]){D[o]+=T[o];T[o]=0}
  }
}
// How much of the sky and the road a spot sees past the rock around it: the
// steepest way out in eight directions. And water: from the soil at the rim it
// runs down the face in streaks, rests on ledges, drips off under a roof.
const WAY=[[1,0],[.707,.707],[0,1],[-.707,.707],[-1,0],[-.707,-.707],[0,-1],[.707,-.707]],FAR=[.17,.42,.95,2.1,4.6]
function shade(nr,start,s){
  const jt=new Int32Array(40),dc=new Int32Array(40),w=new Float32Array(40)
  for(let j=0;j<=nr;j++){
    const st=stepOf(j)
    let n=0
    for(const [x,y] of WAY)for(const r0 of FAR){
      const r=max(r0,st*DU*(r0<.3?1.01:1)),q=clamp(Math.round(row(H[j]+y*r)),0,nr),k=y&&q===j&&(j<nr&&y>0||j&&y<0)?j+Math.sign(y):q
      jt[n]=k;dc[n]=Math.round(x*r/DU);w[n]=1/max(.1,hypot(dc[n]*DU,H[k]-H[j]));n++
    }
    for(let c=0;c<NC;c++){
      if((c-PAD)%st)continue
      const o=j*NC+c,d=D[o]
      if(CC[o]<.015){AO[o]=.7;SKY[o]=1;continue}
      let sum=0,up=0
      for(let a=0,n=0;a<8;a++){
        let m=0
        for(let b=0;b<5;b++,n++){const k=jt[n],i=clamp(at(c+dc[n],k),0,NC-1),e=(d-D[k*NC+i])*w[n];if(e>m)m=e}
        const q=m*m/(1+m*m);sum+=q;if(a===2)up+=q*2;else if(a===1||a===3)up+=q
      }
      AO[o]=1-sum/8;SKY[o]=1-up/4
    }
  }
  for(let j=nr;j>=0;j--){
    const st=stepOf(j),up=min(nr,j+1),fall=Math.exp(-(H[up]-H[j])/9)
    for(let c=0;c<NC;c++){
      if((c-PAD)%st)continue
      const o=j*NC+c,p=up*NC+clamp(at(c,up),0,NC-1),C=CC[o]
      let v=0
      if(j<nr){
        const a=WET[up*NC+clamp(at(c-st,up),0,NC-1)],b=WET[p],e=WET[up*NC+clamp(at(c+st,up),0,NC-1)],q=D[p]-D[o]
        v=max(b*.8,(a+b+e)/3)*fall
        if(q<-.1)v*=smooth(.5,.1,-q)*.9+.05
        else if(q>.18){const u=start+(c-PAD)*DU;v=max(v*.75,.75*smooth(.05,.6,noise(u*.61+s*9,H[j]*.7))*smooth(.18,.5,q))}
      }
      if(C<.6){const u=start+(c-PAD)*DU;v=max(v,smooth(-.1,.6,noise(u*.23+s*31,4.4)+.5*noise(u*.9,s+7.7)))}
      WET[o]=v
    }
  }
}
// Metres to the nearest open crack, for a line the shader can draw.
function cracks(nr){
  for(let j=0;j<=nr;j++){const st=stepOf(j),z=st*DU;for(let c=PAD%st+st;c<NC;c+=st){const o=j*NC+c;let e=min(E[o],E[o-st]+z);if(j)e=min(e,E[(j-1)*NC+c]+H[j]-H[j-1]);E[o]=e}}
  for(let j=nr;j>=0;j--){const st=stepOf(j),z=st*DU;for(let c=PAD+NI+PAD-PAD%st-st;c>=0;c-=st){const o=j*NC+c;let e=min(E[o],E[o+st]+z);if(j<nr)e=min(e,E[(j+1)*NC+clamp(at(c,j+1),0,NC-1)]+H[j+1]-H[j]);E[o]=e}}
}

// --- the mesh ---
let vp,vn,vu,va,vb,nv=0
let wp,wn,wu,wa,wb // the same corners on the next coarser mesh, see verso()
export const PASSO=8 // metres: the farthest a corner may slide
const grow=(a,n)=>{if(n<a.length)return a;const b=new a.constructor(ceil(n*1.5));b.set(a);return b}
// The wall of one chunk, both sides: arrays for a mesh of its own, or null.
// lod: [first index, count] for the full mesh, every second and every fourth row
// and column of it; along the seams all three keep every row, so that chunks of
// different fineness still close.
let faces=new Map()
sottile(grosso)
export function rupe(start){
  if(!STONE)return null
  banco();riposa();nv=0
  const keep={ledges:[],chips:[],rim:[],foot:[],face:{}},parts=[],drops=[]
  for(const s of [-1,1]){
    const nr=relief(start,s);if(!nr)continue
    weather(nr);shade(nr,start,s);cracks(nr)
    place(nr,start,s);shelves(nr,start,s,keep);gocce(nr,start,s,drops)
    const first=nv,part=skin(nr,start,s);verso(nr,first,part);parts.push(part)
  }
  faces.set(start,keep);if(faces.size>48)faces.delete(faces.keys().next().value)
  if(!nv)return null
  const lod=[],n=parts.reduce((a,p)=>a+p.reduce((b,q)=>b+q.length,0),0),index=nv>65535?new Uint32Array(n):new Uint16Array(n);let k=0
  for(let l=0;l<3;l++){const a=k;for(const p of parts){index.set(p[l],k);k+=p[l].length}lod.push(a,k-a)}
  const position=vp.slice(0,3*nv),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<position.length;i++){const a=i%3,v=position[i];if(v<lo[a])lo[a]=v;if(v>hi[a])hi[a]=v}
  const center=lo.map((v,i)=>(v+hi[i])/2);let radius=0;for(let i=0;i<position.length;i+=3)radius=max(radius,hypot(position[i]-center[0],position[i+1]-center[1],position[i+2]-center[2]))
  return {position,normal:vn.slice(0,4*nv),uv:vu.slice(0,2*nv),pelle:va.slice(0,4*nv),segno:vb.slice(0,4*nv),passo:wp.slice(0,4*nv),norma2:wn.slice(0,4*nv),uv2:wu.slice(0,2*nv),pelle2:wa.slice(0,4*nv),segno2:wb.slice(0,4*nv),index,lod:new Uint32Array(lod),center:new Float32Array(center),radius,...drops.length?{stille:new Float32Array(drops)}:null}
}
const frame=new Float32Array(NC*4)
function place(nr,start,s){
  const p=roadPoint(0)
  for(let c=0;c<NC;c++){const u=start+(c-PAD)*DU,a=heading(u);roadPoint(u,0,0,p);frame[4*c]=p.x;frame[4*c+1]=p.z;frame[4*c+2]=Math.cos(a);frame[4*c+3]=Math.sin(a)}
  for(let c=PAD-4;c<=PAD+NI+4;c++){
    const u0=start+(c-PAD)*DU,y0=zero(u0)
    for(let j=0;j<=nr;j++){
      if((c-PAD)%stepOf(j))continue
      const o=j*NC+c,t=(SU[o]-u0)/DU,i=c+floor(t),f=t-floor(t),q=4*i,X=frame[q]+(frame[q+4]-frame[q])*f,Z=frame[q+1]+(frame[q+5]-frame[q+1])*f,ca=frame[q+2]+(frame[q+6]-frame[q+2])*f,sa=frame[q+3]+(frame[q+7]-frame[q+3])*f
      const l=s*D[o],L=clamp(l,-32,32)
      PX[o]=X+L*ca+l-L;PY[o]=y0+SH[o];PZ[o]=Z+L*sa
    }
  }
}
// Triangles and corners. A corner has up to five normals, one for each way a
// face can look (out, along the road both ways, up, down): so an edge stays an
// edge, only a little rounded.
function skin(nr,start,s){
  SUM.fill(0,0,(nr+1)*NC*15);MAP.fill(-1,0,(nr+1)*NC*5)
  const tris=[],see=o=>CC[o]>.03
  // A piece of the skin is drawn as part of the block its last corner belongs to,
  // and both halves of a cell must name the same one: on a step the block that
  // stands out, for it is its tread, its underside or its side; else what most of
  // the corners say. (Each half by a corner of its own: along every overhang a row
  // of saw teeth, grey sandstone in red shale.) p and q: what both halves share.
  const name=(a,b,d,e,p,q)=>{
    const i=ID[p],k=ID[q];if(i===k)return p
    const h=ID[a]!==ID[e]&&ID[b]!==ID[d],v=ID[a]!==ID[b]&&ID[e]!==ID[d]
    if(h&&v)return D[p]<=D[q]?p:q
    if(h)return(p===a||p===b)===D[a]+D[b]<=D[d]+D[e]?p:q
    if(v)return(p===a||p===e)===D[a]+D[e]<=D[b]+D[d]?p:q
    return(ID[a]===i)+(ID[b]===i)+(ID[d]===i)+(ID[e]===i)>=2?p:q
  }
  const most=(a,b,c)=>ID[b]===ID[c]?b:a,below=(m,d,e)=>ID[m]!==ID[e]&&ID[m]!==ID[d]&&2*D[m]<=D[d]+D[e],over=(m,d,e)=>ID[m]!==ID[e]&&ID[m]!==ID[d]
  // At the end of a wall its last corners lie metres behind one another (relief: two and more behind the ground, so that the skin dives into it). Where the
  // ground falls away there, a flat piece between them stood in the air like a diving board, mossy, with a black shadow under it (ny23a, 6072 m). None of those.
  const far=(a,b)=>(PX[a]-PX[b])**2+(PY[a]-PY[b])**2+(PZ[a]-PZ[b])**2>2.25
  const board=(a,b,c)=>{
    if(CC[a]>=.12||CC[b]>=.12||CC[c]>=.12||!(far(a,b)||far(b,c)||far(c,a)))return false
    const x1=PX[b]-PX[a],y1=PY[b]-PY[a],z1=PZ[b]-PZ[a],x2=PX[c]-PX[a],y2=PY[c]-PY[a],z2=PZ[c]-PZ[a],y=z1*x2-x1*z2;return abs(y)>.6*hypot(y1*z2-z1*y2,y,x1*y2-y1*x2)
  }
  const tri=(a,b,c,mine,v)=>{
    if(s>0){const q=b;b=c;c=q}
    if(v===a){a=b;b=c;c=v}else if(v===b){b=a;a=c;c=v}
    const x1=PX[b]-PX[a],y1=PY[b]-PY[a],z1=PZ[b]-PZ[a],x2=PX[c]-PX[a],y2=PY[c]-PY[a],z2=PZ[c]-PZ[a]
    const x=y1*z2-z1*y2,y=z1*x2-x1*z2,z=x1*y2-y1*x2,l=hypot(x,y,z);if(l<1e-9||board(a,b,c))return
    const q=4*(a%NC),out=-(x*frame[q+2]+z*frame[q+3])*s/l,along=(x*frame[q+3]-z*frame[q+2])/l,k=out>.5?0:abs(y/l)>abs(along)?y>0?3:4:along>0?1:2
    for(let n=0;n<3;n++){const i=15*(n?n>1?c:b:a)+3*k;SUM[i]+=x;SUM[i+1]+=y;SUM[i+2]+=z}
    if(mine)tris.push(a,b,c,k)
  }
  for(let j=0;j<nr;j++){
    const st=stepOf(j),up=stepOf(j+1),q=j*NC,p=q+NC
    if(up===st)for(let c=PAD-st;c<PAD+NI+st;c+=st){
      const a=q+c,b=a+st,e=p+c,d=e+st;if(!(see(a)||see(b)||see(e)||see(d)))continue
      const mine=c>=PAD&&c<PAD+NI,ad=ON[a]&&ON[d],be=ON[b]&&ON[e],g=DG[a]
      if(g?g<2:ad&&!be||!ad===!be&&abs(D[a]-D[d])<=abs(D[b]-D[e])){const v=name(a,b,d,e,a,d);tri(a,b,d,mine,v);tri(a,d,e,mine,v)}else{const v=name(a,b,d,e,b,e);tri(a,b,e,mine,v);tri(b,d,e,mine,v)}
    }else for(let c=PAD-up;c<PAD+NI+up;c+=up){
      if(c<PAD-4||c+up>PAD+NI+4)continue
      const a=q+c,m=a+st,b=a+up,e=p+c,d=e+up;if(!(see(a)||see(b)||see(e)||see(d)))continue
      const mine=c>=PAD&&c<PAD+NI
      if(below(m,d,e)){tri(a,m,e,mine,m);tri(m,d,e,mine,m);tri(m,b,d,mine,m)}
      else if(over(m,d,e)){tri(a,m,e,mine,e);tri(m,d,e,mine,e);tri(m,b,d,mine,d)}
      else{tri(a,m,e,mine,most(a,m,e));tri(m,d,e,mine,most(m,d,e));tri(m,b,d,mine,most(m,b,d))}
    }
  }
  const bev=.18+.3*P.round
  const vert=(o,k)=>{
    let v=MAP[5*o+k];if(v>=0)return v
    v=MAP[5*o+k]=nv++
    if(4*nv>vn.length){vp=grow(vp,3*nv+3);vn=grow(vn,4*nv+4);vu=grow(vu,2*nv+2);va=grow(va,4*nv+4);vb=grow(vb,4*nv+4)}
    let x=0,y=0,z=0
    for(let a=0;a<5;a++){const i=15*o+3*a,l=hypot(SUM[i],SUM[i+1],SUM[i+2]);if(!l)continue;const w=(a===k?1:bev)/l;x+=SUM[i]*w;y+=SUM[i+1]*w;z+=SUM[i+2]*w}
    const l=hypot(x,y,z)||1,c=o%NC,q=4*c
    vp[3*v]=PX[o];vp[3*v+1]=PY[o];vp[3*v+2]=PZ[o]
    vn[4*v]=127*x/l;vn[4*v+1]=127*y/l;vn[4*v+2]=127*z/l;vn[4*v+3]=127*frame[q+2]
    vu[2*v]=s*D[o];vu[2*v+1]=SU[o]
    va[4*v]=255*AO[o];va[4*v+1]=255*SKY[o];va[4*v+2]=255*min(1,E[o]/1.2);va[4*v+3]=255*min(1,WET[o])
    vb[4*v]=ID[o];vb[4*v+1]=127+127*frame[q+3];vb[4*v+2]=255*clamp(CC[o],0,1);vb[4*v+3]=255*clamp(SH[o]/8+.08,0,1)
    return v
  }
  const l0=new Uint32Array(tris.length/4*3);for(let i=0,n=0;i<tris.length;i+=4){const k=tris[i+3];l0[n++]=vert(tris[i],k);l0[n++]=vert(tris[i+1],k);l0[n++]=vert(tris[i+2],k)}
  const any=o=>{for(let k=0;k<5;k++)if(MAP[5*o+k]>=0)return MAP[5*o+k];return vert(o,0)}
  const out=[l0]
  for(let k=1;k<3;k++){
    const r=1<<k,list=[],t=(a,b,c,v=most(a,b,c))=>{if(board(a,b,c))return;if(s>0){const q=b;b=c;c=q}if(v===a){a=b;b=c;c=v}else if(v===b){b=a;a=c;c=v}list.push(any(a),any(b),any(c))}
    for(let j=0;j<nr;j+=r){
      const st=stepOf(j)*r,up=stepOf(j+r)*r,q=j*NC,p=(j+r)*NC
      for(let c=PAD;c<PAD+NI;c+=up){
        let v=false;for(let y=0;y<=r&&!v;y++)for(let x=0;x<=up;x+=max(1,up>>2))if(see((j+y)*NC+at(c+x,j+y))){v=true;break}
        if(!v)continue
        const a=q+c,m=a+st,b=a+up,e=p+c,d=e+up,mid=up>st
        if(c===PAD||c+up===PAD+NI){
          // along a seam every row, whatever the step
          const left=c===PAD,col=left?c:c+up,far=left?mid?m:b:mid?m:a
          if(mid){if(left){t(m,b,d);t(m,d,e)}else{t(a,m,e);t(m,d,e)}}
          else if(left)t(b,d,e);else t(a,d,e)
          for(let y=0;y<r;y++){const f=(j+y)*NC+col,g=f+NC;if(left)t(f,far,g);else t(far,f,g)}
        }else if(mid){const v=below(m,d,e)?m:over(m,d,e)?e:-1;if(v<0){t(a,m,e);t(m,d,e);t(m,b,d)}else{t(a,m,e,v);t(m,d,e,v);t(m,b,d,v===m?m:d)}}
        else if(abs(D[a]-D[d])<=abs(D[b]-D[e])){const v=name(a,b,d,e,a,d);t(a,b,d,v);t(a,d,e,v)}else{const v=name(a,b,d,e,b,e);t(a,b,e,v);t(b,d,e,v)}
      }
    }
    out.push(list)
  }
  return out
}
// Where every corner that a coarser mesh leaves out would lie on that mesh, and how the stone would look there. Before the level of a wall changes its corners
// slide there (crosta.js), so the change itself cannot be seen: it was the largest jump of a whole drive that was not a tree, a third of white at 33 m.
// First to go are those of the full mesh alone (passo.w 0), then those that only every second row has (1); the rest stays (2). Seams keep every row and never move.
function verso(nr,first,lists){
  const n=nv-first;if(!n)return
  if(4*nv>wp.length){wp=grow(wp,4*nv+4);wn=grow(wn,4*nv+4);wu=grow(wu,2*nv+2);wa=grow(wa,4*nv+4);wb=grow(wb,4*nv+4)}
  const spot=new Int32Array(n),rank=new Uint8Array(n)
  for(let i=0,e=(nr+1)*NC*5;i<e;i++){const v=MAP[i];if(v>=first)spot[v-first]=i/5|0}
  for(let k=1;k<3;k++)for(const v of lists[k])rank[v-first]=k
  for(let v=first;v<nv;v++){
    for(let i=4*v;i<4*v+3;i++)wp[i]=0;wp[4*v+3]=rank[v-first]*16383;wu[2*v]=wu[2*v+1]=0
    for(let i=4*v;i<4*v+4;i++){wn[i]=vn[i];wa[i]=va[i];wb[i]=vb[i]}
  }
  const far=v=>clamp(Math.round(v/PASSO*32767),-32767,32767),done=new Uint8Array(n)
  for(let k=1;k<3;k++){
    const l=lists[k]
    for(let t=0;t<l.length;t+=3){
      const a=l[t],b=l[t+1],c=l[t+2],oa=spot[a-first],ob=spot[b-first],oc=spot[c-first],xa=oa%NC,ya=oa/NC|0,xb=ob%NC,yb=ob/NC|0,xc=oc%NC,yc=oc/NC|0
      const area=(xb-xa)*(yc-ya)-(xc-xa)*(yb-ya);if(!area)continue
      for(let y=min(ya,yb,yc);y<=max(ya,yb,yc);y++)for(let x=min(xa,xb,xc);x<=max(xa,xb,xc);x++){
        const o=y*NC+x;let any=false;for(let q=5*o;q<5*o+5;q++)if(MAP[q]>=first&&rank[MAP[q]-first]===k-1&&!done[MAP[q]-first])any=true
        if(!any)continue
        const u=((xb-x)*(yc-y)-(xc-x)*(yb-y))/area,v=((xc-x)*(ya-y)-(xa-x)*(yc-y))/area,w=1-u-v;if(u<-1e-6||v<-1e-6||w<-1e-6)continue
        const mid=(s,i,z)=>u*s[z*a+i]+v*s[z*b+i]+w*s[z*c+i]
        for(let q=5*o;q<5*o+5;q++){
          const m=MAP[q];if(m<first||rank[m-first]!==k-1||done[m-first])continue
          done[m-first]=1
          for(let i=0;i<3;i++)wp[4*m+i]=far(mid(vp,i,3)-vp[3*m+i])
          for(let i=0;i<2;i++)wu[2*m+i]=far(mid(vu,i,2)-vu[2*m+i])
          for(let i=0;i<4;i++){wn[4*m+i]=Math.round(mid(vn,i,4));wa[4*m+i]=Math.round(mid(va,i,4));if(i)wb[4*m+i]=Math.round(mid(vb,i,4))} // (the block it is part of stays)
        }
      }
    }
  }
}
// Where a plant finds a handful of soil, and where loose stones lie.
function shelves(nr,start,s,keep){
  // (from the lowest row up: many a wall stands on a step of its own, what falls lies on that. Plants begin at the third.)
  for(let j=0;j<nr-3;j++){
    const st=stepOf(j)
    for(let c=PAD;c<PAD+NI;c+=3*st){
      const o=j*NC+at(c,j),q=(j+2)*NC+at(c,j+2);if(CC[o]<.5||!ON[o]&&!RM[o])continue
      const room=D[q]-D[o];if(room<.24)continue
      // a point of the tread as it is drawn, from its lip (0) to its back (1): on the edges of the mesh from row to row.
      // (The straight line from the lip to the back ran up to a foot over the row between them, and what lay on it hung in the air.)
      // Last its slope: a smooth face that leans back is no ledge, a loose stone needs a tread flatter than 30 degrees.
      const su=(c,i)=>{const a=j*NC+at(c,j),m=(j+1)*NC+at(c,j+1),b=(j+2)*NC+at(c,j+2),d=mix(D[a],D[b],i),v=d>D[m],p=v?m:a,e=v?b:m,t=clamp((d-D[p])/(D[e]-D[p]||1),0,1);return [mix(PX[p],PX[e],t),mix(PY[p],PY[e],t),mix(PZ[p],PZ[e],t),abs(PY[e]-PY[p])/(hypot(PX[e]-PX[p],PZ[e]-PZ[p])||1e-4)]}
      const r=h3(c+floor(start),j,s*3+91),[x,y,z]=su(c,.3+.45*r)
      if(j>1&&room>.34&&r<.7)keep.ledges.push([x,y,z,min(1.6,room)])
      if(H[j]<12)for(let n=floor(room*2+r);n>0;n--){const e=h3(c,j,n*7+s),g=h3(c,j,n*13+s),i=.1+.8*e,w=(h3(c,j,n*5+s)-.5)*.4/DU,l=floor(w),A=su(c+l,i),B=su(c+l+1,i);if(max(A[3],B[3])<.58)keep.chips.push([mix(A[0],B[0],w-l),mix(A[1],B[1],w-l),mix(A[2],B[2],w-l),(.03+.1*g**2.6)*(e<.08?2:1),j<3?1:0])}
    }
  }
  const w=NI/4+1,v=new Float32Array(w*(nr+1));for(let j=0;j<=nr;j++)for(let i=0;i<w;i++)v[j*w+i]=CC[j*NC+PAD+4*i]>.3?D[j*NC+PAD+4*i]:99
  keep.face[s]={v,w,nr,base:zero}
  // Where the soil comes out over the rock, and the foot of the face.
  let run=null
  for(let c=PAD;c<=PAD+NI;c+=4){
    let j=nr,o=0,p=0;const bare=j=>{const o=j*NC+c;return CC[o]>.3&&D[o]<HILL[o]-.12}
    while(j>1&&!bare(j))j--
    if(j<8){run=null;continue}
    let k=j;while(k>1&&bare(k-1))k--
    o=j*NC+PAD+(c-PAD&-stepOf(j));p=k*NC+PAD+(c-PAD&-stepOf(k))
    const drop=PY[o]-PY[p];if(drop<.8){run=null;continue}
    if(run&&abs(run[run.length-1][1]-PY[o])>2.2)run=null
    if(!run)keep.rim.push(run=[])
    run.push([PX[o],PY[o],PZ[o],-s*frame[4*c+2],-s*frame[4*c+3],drop])
  }
  // (the foot from below: seen from the rim it was lost behind the first ledge
  // with soil on it, and the great slab of NY-218 stood there without a stone)
  for(let c=PAD;c<=PAD+NI;c+=8){
    const bare=j=>{const o=j*NC+c;return CC[o]>.3&&D[o]<HILL[o]-.12}
    let k=1;while(k<14&&!bare(k))k++
    if(k>13)continue
    let m=k;while(m<nr&&(bare(m+1)||m+2<=nr&&bare(m+2)))m++
    if(H[m]-H[k]<.8)continue
    const q=min(k+8,nr);keep.foot.push([start+(c-PAD)*DU,s,D[q*NC+c],H[m],ZZ[q*NC+c]/255])
  }
}
// Where water lets go of the rock (stille.js): a wet lip under which the wall stands back. Eight numbers each: the place, how far the drops fall, out to the road (x, z),
// how much runs there, chance. Down to where the rock comes out again or the ground lies before it. Of all that there are the eighty best. (Under an edge that leans back
// less than twenty-five degrees the water clings to the rock and runs on: drops from there hung before the middle of a wall.)
function gocce(nr,start,s,out){
  const mine=[]
  for(let c=PAD+1;c<PAD+NI;c+=2){
    for(let j=2,free=0;j<nr&&H[j]<13;j++){
      const o=j*NC+at(c,j);if(j<free||CC[o]<.5||WET[o]<.1||h3(c+floor(start),s,71+j)<.15)continue
      const x=D[o],under=j=>{const q=j*NC+at(c,j);return min(CC[q]>.3?D[q]:99,HILL[q])},gap=min(max(under(j-1),under(j-2))-x,.8);if(gap<.05||under(j-1)-x<.45*(PY[o]-PY[(j-1)*NC+at(c,j-1)])||D[(j+1)*NC+at(c,j+1)]<x-.02)continue
      let k=j-1;while(k>0&&under(k)>x+.01)k--
      const y=PY[o]-PY[k*NC+at(c,k)];if(y<.2)continue
      mine.push([min(y,3)*sqrt(gap)*(.3+WET[o])/(1+.12*max(0,H[j])),o,y,c,j]);free=j+3
    }
  }
  mine.sort((a,b)=>b[0]-a[0]);if(mine.length>80)mine.length=80
  for(const [,o,y,c,j] of mine){
    const q=4*(o%NC),put=(n,t,k)=>out.push(mix(PX[o],PX[n],t),mix(PY[o],PY[n],t)-.01,mix(PZ[o],PZ[n],t),y,-s*frame[q+2],-s*frame[q+3],clamp(1.15*WET[o]+.5*(h3(c+k,s,5)-.5),.05,1),h3(c,s,72+k+floor(start)))
    put(o,0,0)
    // (where the edge runs on without a step two more let go along it, each on its own side)
    for(const e of [-1,1]){const n=j*NC+at(c+e,j);if(CC[n]>.5&&abs(PY[n]-PY[o])<.12&&abs(D[n]-D[o])<.1)put(n,.25+.75*h3(c,j,s+e),131*(e+2))}
  }
}
const kept=start=>{if(!faces.has(start))rupe(start);return faces.get(start)}
export const ledges=start=>STONE&&real?kept(start).ledges:[]
export const chips=start=>STONE&&real?kept(start).chips:[]
// The line where the soil ends above the rock, in runs of points half a metre
// apart: [x, y, z, level direction out to the road (x, z), metres of bare rock below].
export const rim=start=>STONE&&real?kept(start).rim:[]
// Its foot, every metre and a half: [station, side, offset, height of the face, how shattered 0..1].
export const foot=start=>STONE&&real?kept(start).foot:[]
// The rock as it is drawn: how far from the middle of the road the face stands
// at station d, side s, height y (99: no rock there).
export function faceAt(d,s,y){
  if(!STONE)return 99
  const start=CHUNK*floor(d/CHUNK),f=kept(start).face[s];if(!f)return 99
  const x=(d-start)/(4*DU),j=clamp(row(y-f.base(d)),0,f.nr-.001),i=min(f.w-2,floor(x)),k=floor(j),a=x-i,b=j-k,{v,w}=f
  const p=v[k*w+i],q=v[k*w+i+1],r=v[(k+1)*w+i],t=v[(k+1)*w+i+1];if(max(p,q,r,t)>98)return max(p,q)<98?mix(p,q,a):min(p,q,r,t)
  return mix(mix(p,q,a),mix(r,t,a),b)
}
