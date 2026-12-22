// Sassi, the shapes • every loose stone of a real road is broken here, in code.
// A stone is not a ball with noise on it. Rock comes off a wall along its
// joints, so each one starts as the space between a few planes; then the edges
// go: frost and the fall knock flat chips and shell-shaped scoops off them, a
// glacier or a river rounds what is left. Sandstone keeps its beds: they stick
// out of the sides like the pages of a wet book.
// Every shape is a radius over the sphere, laid out on an octahedral square
// (+y in the middle, the underside in the four corners). The same square is
// the mesh: G x G cells whose every second row is the next coarser mesh, so a
// stone changes its detail by sliding vertices and never by a jump; and the
// picture of its normals, five times finer than the mesh, with the hollows and
// the worn edges in alpha. No files, no DOM: runs in a worker (sassi-worker.js).
const {abs,max,min,floor,sqrt,hypot,PI,cos,sin,sign,exp,round}=Math
export const G=64,PAD=24

function random(seed){
  let a=seed>>>0
  return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
// --- noise -----------------------------------------------------------------
const PERM=new Uint8Array(1024),VAL=new Float32Array(512)
{const r=random(90210),p=Array.from({length:256},(_,i)=>i);for(let i=255;i>0;i--){const j=floor(r()*(i+1)),t=p[i];p[i]=p[j];p[j]=t}for(let i=0;i<1024;i++)PERM[i]=p[i&255];for(let i=0;i<512;i++)VAL[i]=((PERM[i]*167+13)%256)/127.5-1}
// smooth, -1..1
function worn(x,y,z){
  const i=floor(x),j=floor(y),k=floor(z);x-=i;y-=j;z-=k
  const u=x*x*(3-2*x),v=y*y*(3-2*y),w=z*z*(3-2*z),A=PERM[i&255]+(j&255),B=PERM[(i+1)&255]+(j&255),a=PERM[A]+(k&255),b=PERM[A+1]+(k&255),c=PERM[B]+(k&255),d=PERM[B+1]+(k&255)
  const p=VAL[a]+(VAL[c]-VAL[a])*u,q=VAL[b]+(VAL[d]-VAL[b])*u,r=VAL[a+1]+(VAL[c+1]-VAL[a+1])*u,s=VAL[b+1]+(VAL[d+1]-VAL[b+1])*u
  const e=p+(q-p)*v,f=r+(s-r)*v;return e+(f-e)*w
}
// flat between the points of a lattice of tetrahedra, -1..1: a broken face is
// made of small planes that meet in edges, not of hills
function split(x,y,z){
  const s=(x+y+z)/3,i=floor(x+s),j=floor(y+s),k=floor(z+s),t=(i+j+k)/6
  const a=x-i+t,b=y-j+t,c=z-k+t
  // unskewed coordinates inside the cell, sorted: weights of the four corners
  const q=(a+b+c)/3,A=a+q,B=b+q,C=c+q
  let i1=0,j1=0,k1=0,i2=0,j2=0,k2=0,hi,mi,lo
  if(A>=B){
    if(B>=C){i1=1;i2=1;j2=1;hi=A;mi=B;lo=C}
    else if(A>=C){i1=1;i2=1;k2=1;hi=A;mi=C;lo=B}
    else{k1=1;i2=1;k2=1;hi=C;mi=A;lo=B}
  }else{
    if(B<C){k1=1;j2=1;k2=1;hi=C;mi=B;lo=A}
    else if(A<C){j1=1;j2=1;k2=1;hi=B;mi=C;lo=A}
    else{j1=1;i2=1;j2=1;hi=B;mi=A;lo=C}
  }
  const h=(p,q,r)=>VAL[PERM[PERM[(i+p)&255]+((j+q)&255)]+((k+r)&255)]
  return h(0,0,0)*(1-hi)+h(i1,j1,k1)*(hi-mi)+h(i2,j2,k2)*(mi-lo)+h(1,1,1)*lo
}

// --- how the kinds are broken ------------------------------------------------
// planes: x, y, z, 1/h, side (0 top or bottom, 1.. a side that shows the beds)
const unit=v=>{const l=hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l]}
const tilt=(v,a,r)=>unit([v[0]+(r()-.5)*2*a,v[1]+(r()-.5)*2*a,v[2]+(r()-.5)*2*a])
// how far a box or an ellipsoid of these half sizes reaches along a direction
const reachBox=(n,a)=>abs(n[0])*a[0]+abs(n[1])*a[1]+abs(n[2])*a[2]
const reachEgg=(n,a)=>hypot(n[0]*a[0],n[1]*a[1],n[2]*a[2])
const ball=r=>{const y=2*r()-1,a=2*PI*r(),q=sqrt(1-y*y);return [q*cos(a),y,q*sin(a)]}

const recipe={
  // ice-worn boulder: round all over, one side or two broken off flat
  masso(r){
    const a=[1,.6+.26*r(),.72+.24*r()],soft=[],hard=[],n=9+floor(5*r()),turn=r()*6
    for(let i=0;i<n;i++){ // evenly over the ball, then pushed about
      const y=1-(2*i+1)/n,q=sqrt(1-y*y),t=i*2.39996+turn,d=tilt([q*cos(t),y,q*sin(t)],.2,r)
      soft.push([...d,1/(reachEgg(d,a)*(.8+.2*r())),0])
    }
    const breaks=floor(r()*2.7)
    for(let i=0;i<breaks;i++){const t=r()*6.283,d=unit([cos(t),.5*r()-.12,sin(t)]);hard.push([...d,1/(reachEgg(d,a)*(.6+.2*r())),0])}
    return {soft,p:3,hard,chips:breaks*7+3,chip:.965,scoop:breaks?1:0,wave:.05+.03*r(),shard:breaks?.016:.006,fine:.012,pit:.007*r(),crack:r()<.4?1:0,egg:a,round:1.04}
  },
  // broken out along the joints: three pairs of planes that are nearly square
  // to each other, corners off, every edge chipped
  blocco(r,beds){
    const a=[1,.46+.44*r(),.56+.4*r()],soft=[],hard=[],s=.2+.2*r()
    for(let i=0;i<3;i++)for(const e of [-1,1]){const v=[0,0,0];v[i]=e;const d=tilt(v,i===1?s*.6:s,r);soft.push([...d,1/(a[i]*(.86+.14*r())),i===1?0:1+i+(e>0?2:0)])}
    const cuts=3+floor(4*r())
    for(let i=0;i<cuts;i++){const v=[r()<.5?-1:1,(r()<.5?-1:1)*(.3+.9*r()),r()<.5?-1:1];if(r()<.4)v[floor(r()*3)]*=.12;const d=tilt(v,.25,r);hard.push([...d,1/(reachBox(d,a)*(.6+.24*r())),0])}
    return {soft,p:6,hard,chips:7+floor(8*r()),chip:.955,scoop:r()<.45?1:0,wave:.022,shard:.04+.03*r(),fine:.011,pit:.004,crack:floor(2.2*r()),beds:beds?.1+.12*r():0,ledge:.03+.04*r(),egg:a}
  },
  // a flag of sandstone or a sheet that came off the face
  lastra(r,beds){
    const h=beds?.13+.17*r():.24+.16*r(),a=[1,h,.62+.34*r()],soft=[],hard=[],n=5+floor(3*r()),t0=r()*6
    for(const e of [-1,1]){const d=tilt([0,e,0],.05,r);soft.push([...d,1/(h*(.9+.1*r())),0])}
    for(let i=0;i<n;i++){const t=t0+(i+.62*(r()-.5))*2*PI/n,d=unit([cos(t),.34*(r()-.5),sin(t)]);soft.push([...d,1/(reachEgg(d,a)*(.76+.22*r())),1+i%4])}
    return {soft,p:5,hard,chips:16+floor(14*r()),chip:.955,scoop:0,wave:.014,shard:.02,fine:.008,pit:.003,crack:floor(1.8*r()),beds:beds?.055+.05*r():.12,ledge:beds?.04+.05*r():.02,egg:a}
  },
  // a splinter of the blast: few planes, thin edges
  scheggia(r){
    const a=[1,.3+.2*r(),.38+.26*r()],hard=[],n=6+floor(3*r()),t0=r()*6
    for(let i=0;i<n;i++){const y=1-(2*i+1)/n,q=sqrt(1-y*y),t=i*2.39996+t0,d=tilt([q*cos(t),y,q*sin(t)],.35,r),e=unit([d[0]/a[0],d[1]/a[1],d[2]/a[2]]);hard.push([...e,1/(reachEgg(e,a)*(.6+.36*r())),0])}
    for(let i=0;i<6;i++){const v=[0,0,0];v[i>>1]=i&1?1:-1;hard.push([...v,1/a[i>>1],0])}
    return {soft:[],p:5,hard,chips:5+floor(6*r()),chip:.965,scoop:r()<.5?1:0,wave:.012,shard:.05,fine:.009,pit:0,crack:floor(1.7*r()),egg:a}
  },
  // rolled by a river
  ciottolo(r){
    const a=[1,.42+.26*r(),.66+.28*r()],soft=[],n=12,t0=r()*6
    for(let i=0;i<n;i++){const y=1-(2*i+1)/n,q=sqrt(1-y*y),t=i*2.39996+t0,d=tilt([q*cos(t),y,q*sin(t)],.1,r);soft.push([...d,1/(reachEgg(d,a)*(.9+.1*r())),0])}
    return {soft,p:2,hard:[],chips:0,chip:1,scoop:0,wave:.035,shard:0,fine:.003,pit:.002,crack:0,egg:a,round:1}
  },
  // dressed for a wall, seen from +z: a squared face that bulges, rough sides
  concio(r,beds){
    // squarish, long or very long (its corners must not be drawn out with it)
    const a=[1,[.92,.55,.36][floor(2.999*r())],.85],soft=[],hard=[]
    for(let i=0;i<2;i++)for(const e of [-1,1]){const v=[0,0,0];v[i]=e;const d=tilt(v,.09*(i?a[1]**.5:1),r);soft.push([...d,1/(a[i]*(.94+.06*r())),0])}
    soft.push([...tilt([0,0,1],.07,r),1/.77,0],[0,0,-1,1/.85,0])
    for(let i=0;i<4;i++){if(r()<.62)continue;const d=unit([i&1?1:-1,i&2?1:-1,.25*r()]);d[1]*=1/a[1];const e=unit(d);hard.push([...e,1/(reachBox(e,a)*(.8+.16*r())),0])}
    return {soft,p:5,hard,chips:5,chip:.965,turn:.3,scoop:r()<.3?1:0,nicks:12,bite:.1,wave:.045,shard:.055,fine:.012,pit:.006,crack:r()<.25?1:0,beds:beds?.3:0,ledge:.02,egg:a}
  },
  // the coping of a parapet: a long block, cut square, its edges chipped off
  coperta(r,beds){
    const a=[1,.21,.72],soft=[],hard=[]
    for(let i=0;i<3;i++)for(const e of [-1,1]){const v=[0,0,0];v[i]=e;const d=i?tilt(v,[0,.01,.03][i],r):unit([e,.02*(r()-.5),.12*(r()-.5)]);soft.push([...d,1/(a[i]*(.97+.03*r())),i===1?0:1+i])}
    return {soft,p:6,hard,chips:0,chip:.99,scoop:0,nicks:26,bite:.055,wave:.016,shard:.024,fine:.008,pit:.005,crack:r()<.3?1:0,beds:beds?.09:0,ledge:.02,egg:a}
  }
}

// --- one stone ---------------------------------------------------------------
// Directions of the picture's texels, border texels on the seams.
const grids=new Map()
function grid(N){
  let g=grids.get(N);if(g)return g
  const D=new Float32Array(3*N*N)
  for(let j=0,o=0;j<N;j++)for(let i=0;i<N;i++,o+=3){
    let u=2*i/(N-1)-1,v=2*j/(N-1)-1;const y=1-abs(u)-abs(v)
    if(y<0){const p=(1-abs(v))*(u<0?-1:1),q=(1-abs(u))*(v<0?-1:1);u=p;v=q}
    const l=1/hypot(u,y,v);D[o]=u*l;D[o+1]=y*l;D[o+2]=v*l
  }
  grids.set(N,g=D);return g
}
let P=null,M=null,F=null
export function forma(kind,seed,N=257,beds=false){
  const r=random(seed*7919+kind.length*104729+31),s=recipe[kind](r,beds),D=grid(N),W=N+2*PAD
  const soft=new Float64Array(s.soft.flat()),ns=soft.length,p=s.p,egg=s.round?s.egg.map(v=>1/(v*s.round)):null
  // chips: planes that shave an edge or a corner where the stone reaches far out
  const hard=s.hard.slice(),body=(x,y,z)=>{let m=0,h=0;for(let i=0;i<ns;i+=5){let q=(soft[i]*x+soft[i+1]*y+soft[i+2]*z)*soft[i+3];if(q>0){for(let k=0;k<p;k++)q*=q;m+=q}}if(egg){let q=hypot(x*egg[0],y*egg[1],z*egg[2]);for(let k=0;k<p;k++)q*=q;m+=q}for(const c of hard){const q=(c[0]*x+c[1]*y+c[2]*z)*c[3];if(q>h)h=q}for(let k=0;k<p;k++)m=sqrt(m);return 1/max(m,h,1e-6)}
  for(let i=0;i<s.chips;i++){
    let best=0,at=null
    for(let k=0;k<7;k++){const d=ball(r),q=body(...d)/reachEgg(d,s.egg);if(q>best){best=q;at=d}}
    const R=body(...at),n=tilt(at,s.turn??.55,r),h=R*(n[0]*at[0]+n[1]*at[1]+n[2]*at[2])*(s.chip+(1-s.chip)*1.05*sqrt(r()));if(h>.55*reachEgg(n,s.egg))hard.push([...n,1/h,0])
  }
  const cuts=new Float64Array(hard.flat()),nh=cuts.length
  // shell-shaped scoops, struck out from the edge: wide and shallow
  const scoops=[];for(let i=0;i<s.scoop;i++){let best=0,at=null;for(let k=0;k<6;k++){const d=ball(r);d[1]=abs(d[1])*.8;const q=body(...unit(d))/reachEgg(d,s.egg);if(q>best){best=q;at=unit(d)}}const R=body(...at),b=.6+1.2*r()*r(),e=R+b*(.86+.1*r());scoops.push(at[0]*e,at[1]*e,at[2]*e,b*b)}
  // a squared stone loses its edges bite by bite, where a bar or a bumper struck it
  for(let i=0;i<(s.nicks||0);i++){
    const a=s.egg,e=floor(3*r()*(a[1]<.5?.75:1)),v=a.map((q,k)=>k===e?(1.9*r()-.95)*q:(r()<.5?-1:1)*q*.98),o=unit(v.map((q,k)=>k===e?.4*(r()-.5):sign(q)*(.6+.5*r())))
    const at=unit(v),R=body(...at),b=.17+.45*r()*r(),d=b-min(.3*b,(.2+.8*r())*s.bite);scoops.push(at[0]*R+o[0]*d,at[1]*R+o[1]*d,at[2]*R+o[2]*d,b*b)
  }
  const cracks=[];for(let i=0;i<s.crack;i++){const n=i?tilt([cracks[2],.4*(r()-.5),-cracks[0]],.4,r):tilt([r()-.5,.25*(r()-.5),r()-.5].map(v=>v*2),.2,r);cracks.push(n[0],n[1],n[2],(r()-.5)*.8,.005+.008*r(),.022+.035*r(),(r()-.5)*.05,r()*9)}
  const layer=s.beds,ledge=s.ledge||0,q0=seed%61*3.7
  // The samples lie evenly on an egg of the stone's own proportions: a thin
  // slab gets as many of them on its sides as on its top.
  const ex=s.egg[0],ey=max(.3,s.egg[1]**.85),ez=s.egg[2]
  if(!P||P.length<3*W*W)P=new Float32Array(3*W*W)
  if(!F||F.length<N*N)F=new Uint8Array(N*N)
  let top=-9,low=9,wide=0
  for(let j=0,o=0;j<N;j++)for(let i=0;i<N;i++,o+=3){
    let x=D[o]*ex,y=D[o+1]*ey,z=D[o+2]*ez;const l0=1/sqrt(x*x+y*y+z*z);x*=l0;y*=l0;z*=l0
    let m=0,h=0,who=0,big=0,cut=0
    for(let k=0;k<ns;k+=5){let q=(soft[k]*x+soft[k+1]*y+soft[k+2]*z)*soft[k+3];if(q>0){if(q>big){big=q;who=k}for(let e=0;e<p;e++)q*=q;m+=q}}
    if(egg){let q=x*x*egg[0]*egg[0]+y*y*egg[1]*egg[1]+z*z*egg[2]*egg[2];for(let e=1;e<p;e++)q*=q;m+=q}
    for(let e=0;e<p;e++)m=sqrt(m)
    for(let k=0;k<nh;k+=5){const q=(cuts[k]*x+cuts[k+1]*y+cuts[k+2]*z)*cuts[k+3];if(q>h){h=q;cut=k}}
    let R=1/max(m,h),broke=h>m?1:0,ny=abs(broke?cuts[cut+1]:ns?soft[who+1]:0)
    if(scoops.length){
      const v=.2*worn(x*2.7+q0,y*2.7,z*2.7)+.09*worn(x*6.1,y*6.1+q0,z*6.1)
      for(let k=0;k<scoops.length;k+=4){const b=scoops[k]*x+scoops[k+1]*y+scoops[k+2]*z,c=scoops[k]**2+scoops[k+1]**2+scoops[k+2]**2-scoops[k+3]*(1+v*.35),e=b*b-c;if(b>0&&e>0){const t=b-sqrt(e);if(t<R){R=max(t,.74*R);broke=1;ny=.5}}}
    }
    F[o/3]=broke
    let X=x*R,Y=y*R,Z=z*R,f=1
    if(layer){
      const l=(Y+.018*worn(X*2.3+q0,Z*2.3,4.1))/layer+q0,n=floor(l),u=l-n,on=max(0,min(1,(.86-ny)*4))
      // each bed stands out or lies back on every side, and is thin or thick
      if(on>0){const a=VAL[PERM[(n&255)]+(broke?cut+40:who)%200],b=min(u,1-u)*layer;f-=on*ledge*(.5+.5*a)*(.7+.3*worn(X*3,n*1.7,Z*3));f-=on*.045*max(0,1-b/.016)*max(0,.35+worn(X*2.1+n*3.1,Y,Z*2.1))}
    }
    for(let k=0;k<cracks.length;k+=8){
      let d=cracks[k]*X+cracks[k+1]*Y+cracks[k+2]*Z-cracks[k+3]
      if(d>.08)f-=.6*cracks[k+6]
      if(abs(d)>.08)continue
      d+=.05*worn(X*2.4+cracks[k+7],Y*2.4,Z*2.4)+.014*split(X*9,Y*9,Z*9+cracks[k+7])
      const on=min(1,max(0,.35+1.6*worn(X*1.5+cracks[k+7],Y*1.5,Z*1.5))),g=1-abs(d)/(cracks[k+4]*(.7+.6*on))
      if(d>0)f-=.6*cracks[k+6]*min(1,d*12.5+.4*on)
      if(g>0)f-=cracks[k+5]*on*sqrt(g)
    }
    f+=s.wave*(worn(X*1.45+q0,Y*1.45,Z*1.45)+.5*worn(X*3.1,Y*3.1+q0,Z*3.1))
    if(s.shard)f+=s.shard*(.62*split(X*2.3+q0,Y*2.3,Z*2.3)+.34*split(X*5.2,Y*5.2+q0,Z*5.2)+.17*split(X*11.7,Y*11.7,Z*11.7+q0))
    f+=s.fine*(worn(X*8.3,Y*8.3,Z*8.3+q0)+.6*worn(X*17.9,Y*17.9+q0,Z*17.9)+.38*worn(X*37+q0,Y*37,Z*37))
    if(s.pit){const v=worn(X*13+q0,Y*13,Z*13)+.45*worn(X*27,Y*27+q0,Z*27);if(v>.45)f-=s.pit*min(1,(v-.45)*2.4)}
    R*=f;X=x*R;Y=y*R;Z=z*R
    const e=3*((j+PAD)*W+i+PAD);P[e]=X;P[e+1]=Y;P[e+2]=Z
    if(Y>top)top=Y;if(Y<low)low=Y;const c=X*X+Z*Z;if(c>wide)wide=c
  }
  // one across, whatever the recipe gave
  const k1=1/sqrt(wide);top*=k1;low*=k1
  for(let j=PAD;j<PAD+N;j++)for(let e=3*(j*W+PAD),z=e+3*N;e<z;e++)P[e]*=k1
  // over a border the square goes on at the mirrored place of the same border
  const at=(i,j)=>{if(i<0){i=-i;j=N-1-j}else if(i>=N){i=2*N-2-i;j=N-1-j}if(j<0){j=-j;i=N-1-i}else if(j>=N){j=2*N-2-j;i=N-1-i}return 3*((j+PAD)*W+i+PAD)}
  for(let j=-PAD;j<N+PAD;j++)for(let i=-PAD;i<N+PAD;i++){if(i>=0&&i<N&&j>=0&&j<N){i=N-1;continue}const a=at(i,j),b=3*((j+PAD)*W+i+PAD);P[b]=P[a];P[b+1]=P[a+1];P[b+2]=P[a+2]}
  // normals, and how hollow or how exposed a spot is, on three scales
  const map=new Uint8Array(4*N*N),scale=(N-1)/256,K=[max(1,round(2*scale)),round(7*scale),round(20*scale)],w3=3*W
  if(!M||M.length<N*N)M=new Float32Array(N*N)
  let mean=0
  for(let j=0,o=0;j<N;j++)for(let i=0;i<N;i++,o++){
    const e=3*((j+PAD)*W+i+PAD),ax=P[e+3]-P[e-3],ay=P[e+4]-P[e-2],az=P[e+5]-P[e-1],bx=P[e+w3]-P[e-w3],by=P[e+w3+1]-P[e-w3+1],bz=P[e+w3+2]-P[e-w3+2]
    let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
    const l=-1/(sqrt(nx*nx+ny*ny+nz*nz)||1);nx*=l;ny*=l;nz*=l
    let c=0
    for(let q=0;q<3;q++){
      const d=3*K[q],v=K[q]*w3,t=3*round(K[q]*.7),u=round(K[q]*.7)*w3
      let sx=0,sy=0,sz=0
      for(const a of [e+d,e-d,e+v,e-v,e+t+u,e-t+u,e+t-u,e-t-u]){sx+=P[a];sy+=P[a+1];sz+=P[a+2]}
      sx=sx/8-P[e];sy=sy/8-P[e+1];sz=sz/8-P[e+2]
      const reach=hypot(P[e+d]-P[e-d],P[e+d+1]-P[e-d+1],P[e+d+2]-P[e-d+2])+hypot(P[e+v]-P[e-v],P[e+v+1]-P[e-v+1],P[e+v+2]-P[e-v+2])+1e-5
      c+=(q<1?.8:q<2?1.2:1.3)*4*(sx*nx+sy*ny+sz*nz)/reach
    }
    M[o]=c;mean+=c
    map[4*o]=127.5+127.5*nx;map[4*o+1]=127.5+127.5*ny;map[4*o+2]=127.5+127.5*nz
  }
  mean/=N*N
  for(let o=0;o<N*N;o++)map[4*o+3]=max(0,min(255,128-150*(M[o]-mean)))
  // The mesh takes every fourth texel (every second on weak machines). A vertex
  // that would fall beside an edge moves onto it, or the outline of the stone
  // would be a saw: up to half a cell, never so far that a cell folds over.
  const step=(N-1)/G,V=G+1,form=new Float32Array(4*V*V),sx=new Int8Array(V*V),sy=new Int8Array(V*V),half=step>>1
  for(let j=1;j<G;j++)for(let i=1;i<G;i++){
    const a=j*step,b=i*step;let best=M[a*N+b]-.045,u=0,v=0
    for(let y=-half;y<=half;y++)for(let x=-half;x<=half;x++){const q=M[(a+y)*N+b+x]+.012*(abs(x)+abs(y));if(q<best){best=q;u=x;v=y}}
    sx[j*V+i]=u;sy[j*V+i]=v
  }
  for(let turn=0;turn<4;turn++){
    let bad=0
    for(let j=0;j<G;j++)for(let i=0;i<G;i++){
      const a=j*V+i,b=a+1,c=a+V,d=c+1,X=k=>k%V*step+sx[k],Y=k=>floor(k/V)*step+sy[k]
      const area=(p,q,r)=>(X(q)-X(p))*(Y(r)-Y(p))-(X(r)-X(p))*(Y(q)-Y(p))
      const same=(i<G/2)===(j<G/2)
      if((same?min(area(a,b,c),area(b,d,c)):min(area(a,b,d),area(a,d,c)))<step*step*.14){bad++;for(const k of [a,b,c,d]){sx[k]=turn>2?0:sx[k]/2;sy[k]=turn>2?0:sy[k]/2}}
    }
    if(!bad)break
  }
  // w: broken lately (1), and where in the picture the vertex went
  for(let j=0,o=0,k=0;j<V;j++)for(let i=0;i<V;i++,o+=4,k++){const a=j*step+sy[k],b=i*step+sx[k],e=3*((a+PAD)*W+b+PAD);form[o]=P[e];form[o+1]=P[e+1];form[o+2]=P[e+2];form[o+3]=F[a*N+b]+2*(sx[k]+2)+10*(sy[k]+2)}
  return {map,form,pose:pose(form)}
}

// How it lies: with y, x or z up, each [lowest, waist, highest]. Below its waist
// a stone draws in again; it is set into the ground down to there, so that no
// dark gap opens under it.
function pose(form){
  const out=[],n=form.length/4
  for(const [u,a,b] of [[1,0,2],[0,1,2],[2,0,1]]){
    const wide=new Float32Array(16),deep=new Float32Array(16).fill(9);let low=9,top=-9
    const bin=i=>(Math.atan2(form[4*i+a],form[4*i+b])/PI*8+16.5&15)
    for(let i=0;i<n;i++){const h=form[4*i+u],r=hypot(form[4*i+a],form[4*i+b]),k=bin(i);if(h<low)low=h;if(h>top)top=h;if(r>wide[k])wide[k]=r}
    for(let i=0;i<n;i++){const k=bin(i),h=form[4*i+u];if(hypot(form[4*i+a],form[4*i+b])>.95*wide[k]&&h<deep[k])deep[k]=h}
    let w=0;for(const h of deep)w+=min(h,top)/16
    out.push([low,w,top])
  }
  return out
}

// --- what lies beside which road ------------------------------------------------
// Catskill sandstone falls in flags and bedded blocks; the granite gneiss of
// Storm King was blasted into blocks and splinters; in the Adirondacks and on
// Lake George the ice left its boulders between them.
const MIX={
  ny23a:{lastra:15,blocco:13,scheggia:5,masso:6,ciottolo:5,concio:9,coperta:4,beds:true},
  ny218:{lastra:3,blocco:17,scheggia:8,masso:9,ciottolo:4,concio:14,coperta:5},
  whiteface:{lastra:4,blocco:15,scheggia:6,masso:13,ciottolo:4,concio:12,coperta:5},
  ny86:{lastra:3,blocco:13,scheggia:6,masso:15,ciottolo:7,concio:8,coperta:3},
  ny73:{lastra:3,blocco:14,scheggia:6,masso:15,ciottolo:6,concio:4,coperta:0},
  ny9n:{lastra:4,blocco:13,scheggia:5,masso:14,ciottolo:8,concio:4,coperta:0}
}
export const KINDS=['masso','blocco','lastra','scheggia','ciottolo'],ORDER=[...KINDS,'concio','coperta']
// How detriti.js writes the kind into slot 3 of a record, beside the slope of the ground.
export const seatOf=(kind,nx)=>8+4*kind+nx
// kind -> [first layer, how many]; light: the short list for weak machines
export function catalogo(route,light=false){
  const m=MIX[route]??MIX.ny73,list=[],of={}
  for(const kind of ORDER){const n=light&&m[kind]?max(2,round(m[kind]*.45)):m[kind];of[kind]=[list.length,n];for(let i=0;i<n;i++)list.push([kind,i+1,!!m.beds])}
  return {list,of}
}
