// Driving gloves for the first person view, grown from bones: every finger a chain of tapered capsules that closes round the rim, a palm of four
// metacarpals, thumb and heel, folded where a hand folds; then seams, welts, stitches and vents laid on that surface, a strap, and a sleeve of cloth.
// Right hand in the frame of the wheel (x to the outside, y up along the rim, z to the driver; metres); the left one is its mirror image.
//   import {glove} from './guanti.mjs'  → {pos,nor,uv,fin,idx}, or: node tools/cabina/guanti.mjs → temp/cabina/guanti.json-less preview numbers
import {root} from './leggi.mjs'
const {hypot,min,max,abs,sin,cos,sqrt,exp,PI,round,floor}=Math
const V=(x,y,z)=>[x,y,z],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>hypot(...a),norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]},mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25}
const rimR=.0235,axis=y=>sqrt(.171*.171-y*y),about=(y,deg,r,dy=0)=>{const a=deg*PI/180;return [axis(y)+r*cos(a),y+dy,r*sin(a)]}
export const wrist=V(.1965,-.046,.088),arm=norm(V(.2,-.76,.62))
// index, middle, ring, little: height on the rim, girth, angles of the joints round the rim (0 outside, 90 to the driver), reach of the tip
export const fingers=[
  {y:.0475,g:1,a:[72,0,-52,-98],r:[.0385,.0372,.0352,.0348],dy:[0,.0015,.002,.001]},
  {y:.0268,g:1.03,a:[60,-7,-58,-102],r:[.0412,.0384,.0356,.0348],dy:[0,.0004,.0005,0]},
  {y:.0060,g:.98,a:[49,-14,-64,-105],r:[.0418,.0382,.0354,.0344],dy:[0,-.0012,-.0016,-.0016]},
  {y:-.0140,g:.87,a:[38,-20,-66,-103],r:[.0398,.0366,.0340,.0332],dy:[0,-.003,-.0042,-.0046]}]
for(const f of fingers)f.j=f.a.map((a,i)=>about(f.y,a,f.r[i],f.dy[i]))
const girth=[.0122,.0113,.0102,.0092]
// thumb: from the root at the wrist over the driver's side of the rim to its inner edge
// (it lies along the rim, on the side of the driver: spread to the inside it made a duck's bill with the index finger)
export const thumb=[V(.1890,-.0290,.0750),V(.1668,.0025,.0560),V(.1575,.0335,.0390),V(.1478,.0590,.0318)],thumbR=[.0185,.0152,.0132,.0108]
const noise=(()=>{ // smooth value noise, three octaves used by hand
  const h=(x,y,z)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647);n=Math.imul(n^n>>>13,1274126177);return ((n^n>>>16)>>>0)/4294967296}
  return (x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z);let u=x-i,v=y-j,w=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w)
    const L=(a,b,t)=>a+(b-a)*t;return L(L(L(h(i,j,k),h(i+1,j,k),u),L(h(i,j+1,k),h(i+1,j+1,k),u),v),L(L(h(i,j,k+1),h(i+1,j,k+1),u),L(h(i,j+1,k+1),h(i+1,j+1,k+1),u),v),w)*2-1}
})()
const seg=(p,a,b,ra,rb)=>{const u0=b[0]-a[0],u1=b[1]-a[1],u2=b[2]-a[2],w0=p[0]-a[0],w1=p[1]-a[1],w2=p[2]-a[2],t=min(1,max(0,(w0*u0+w1*u1+w2*u2)/(u0*u0+u1*u1+u2*u2)));return hypot(w0-u0*t,w1-u1*t,w2-u2*t)-(ra+(rb-ra)*t)}
// back of the hand: away from the palm
export const knuckle=sub(fingers[3].j[0],fingers[0].j[0]),meta=norm(sub(mix(fingers[1].j[0],fingers[2].j[0],.5),wrist)),dorsal=(()=>{const n=norm(cross(knuckle,meta));return n[0]<0?n.map(x=>-x):n})(),width=norm(cross(meta,dorsal))
const root0=fingers.map((f,i)=>add(add(wrist,width,(i-1.5)*(dot(width,knuckle)>0?.0125:-.0125)),meta,.012))
// creases: a plane across a bone, how deep, how wide; only on the side s where the hide is pressed together
const creases=[]
const fold=(p0,dir,depth,w,side=null,reach=.03)=>creases.push({p:p0,d:norm(dir),depth,w,side:side&&norm(side),reach})
fingers.forEach((f,i)=>{
  const [M,P,D]=f.j,u=norm(sub(P,M)),v=norm(sub(D,P))
  fold(mix(M,P,.86),u,.0009,.0011,null,.017);fold(mix(M,P,1.),norm(add(u,v)),.0011,.0012,null,.017);fold(mix(P,D,.16),v,.0008,.0011,null,.017)
  fold(mix(P,D,.95),v,.0007,.001,null,.015)
})
{const [a,b,c,d]=thumb,u=norm(sub(c,b)),v=norm(sub(d,c));fold(mix(b,c,.8),u,.0009,.0012,null,.02);fold(mix(b,c,.97),norm(add(u,v)),.0012,.0013,null,.02);fold(mix(c,d,.16),v,.0009,.0012,null,.02);fold(mix(a,b,.88),norm(sub(b,a)),.0008,.0018,null,.026)}
for(const [s,dp] of [[.004,.0011],[.0125,.0013]])fold(add(wrist,arm,s),add(arm,dorsal,.2*sin(s*900)),dp,.0024,null,.05)
export function hand(p){ // the skin of the glove, without cuff
  let palm=9
  for(let i=0;i<4;i++){
    const f=fingers[i],[M,P]=f.j,g=girth[0]*f.g
    palm=smin(palm,seg(p,root0[i],M,.0168,g+.0012),.015)
    palm=smin(palm,seg(p,M,mix(M,P,.36),g+.0002,g-.0006),.0075) // (the web reaches a third up the first joint)
  }
  palm=smin(palm,seg(p,thumb[0],thumb[1],thumbR[0],thumbR[1]),.016) // heel of the thumb
  palm=smin(palm,seg(p,add(root0[3],dorsal,-.006),add(fingers[3].j[0],dorsal,-.004),.0165,.0125),.012) // heel of the hand
  palm=smin(palm,seg(p,wrist,add(wrist,arm,.05),.0275,.0280),.018)
  let d=palm
  for(let i=0;i<4;i++){
    const f=fingers[i],[M,P,D,E]=f.j,g=girth.map(x=>x*f.g)
    let q=seg(p,M,P,g[0]-.0004,g[1]);q=smin(q,hypot(p[0]-P[0],p[1]-P[1],p[2]-P[2])-g[1]-.0006,.004);q=smin(q,seg(p,P,D,g[1],g[2]),.003);q=smin(q,seg(p,D,E,g[2],g[3]),.003)
    q=smin(q,hypot(p[0]-M[0]-dorsal[0]*.0021,p[1]-M[1]-dorsal[1]*.0021,p[2]-M[2]-dorsal[2]*.0021)-g[0]-.0004,.008) // the knuckle
    d=min(d,smin(palm,q,.0062))
  }
  let t=seg(p,thumb[1],thumb[2],thumbR[1]-.0006,thumbR[2]);t=smin(t,seg(p,thumb[2],thumb[3],thumbR[2],thumbR[3]),.004)
  return min(d,smin(palm,t,.011))
}
export function skin(p){
  let d=hand(p)
  if(abs(d)>.006)return d
  // creases, their edges raised; and the slack of a hide a little larger than the hand
  for(const c of creases){
    const q0=p[0]-c.p[0],q1=p[1]-c.p[1],q2=p[2]-c.p[2],l=q0*q0+q1*q1+q2*q2;if(l>c.reach*c.reach)continue
    let s=q0*c.d[0]+q1*c.d[1]+q2*c.d[2];s+=.0030*noise(p[0]*55,p[1]*55,p[2]*55)
    const near=1-smooth(.55,1,sqrt(l)/c.reach),x=s/c.w;d+=near*c.depth*(exp(-x*x)-.42*exp(-(abs(x)-1.9)*(abs(x)-1.9)))
  }
  d-=.00055*noise(p[0]*62+3,p[1]*62,p[2]*62)+.0003*noise(p[0]*150,p[1]*150+9,p[2]*150)
  return d
}
export const grad=(f,p,h=.0004)=>norm([f([p[0]+h,p[1],p[2]])-f([p[0]-h,p[1],p[2]]),f([p[0],p[1]+h,p[2]])-f([p[0],p[1]-h,p[2]]),f([p[0],p[1],p[2]+h])-f([p[0],p[1],p[2]-h])])
export const project=(f,p,n=8,off=0)=>{for(let i=0;i<n;i++){const d=f(p)-off;if(abs(d)<1e-6)break;const g=grad(f,p);p=add(p,g,-d)}return p}
// Surface nets: one corner in every cell that the skin crosses.
export function nets(f,lo,hi,h){
  const n=[0,1,2].map(k=>Math.ceil((hi[k]-lo[k])/h)+1),[a,b,c]=n,val=new Float32Array(a*b*c),at=(i,j,k)=>i+a*(j+b*k)
  // coarse first: far from the skin nobody needs the exact number
  const S=4;for(let k=0;k<c;k+=S)for(let j=0;j<b;j+=S)for(let i=0;i<a;i+=S){
    const d=f([lo[0]+(min(i+S/2,a))*h,lo[1]+(min(j+S/2,b))*h,lo[2]+(min(k+S/2,c))*h]),far=abs(d)>h*S*1.35+.002
    for(let z=k;z<min(c,k+S);z++)for(let y=j;y<min(b,j+S);y++)for(let x=i;x<min(a,i+S);x++)val[at(x,y,z)]=far?d:f([lo[0]+x*h,lo[1]+y*h,lo[2]+z*h])
  }
  const cell=new Int32Array(a*b*c).fill(-1),pos=[],E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]
  for(let k=0;k<c-1;k++)for(let j=0;j<b-1;j++)for(let i=0;i<a-1;i++){
    const v=[];let mask=0;for(let q=0;q<8;q++){v[q]=val[at(i+(q&1),j+(q>>1&1),k+(q>>2))];if(v[q]<0)mask|=1<<q}
    if(!mask||mask===255)continue
    let x=0,y=0,z=0,m=0;for(const [p,q] of E)if((v[p]<0)!==(v[q]<0)){const t=v[p]/(v[p]-v[q]);x+=(p&1)+((q&1)-(p&1))*t;y+=(p>>1&1)+((q>>1&1)-(p>>1&1))*t;z+=(p>>2)+((q>>2)-(p>>2))*t;m++}
    cell[at(i,j,k)]=pos.length;pos.push([lo[0]+(i+x/m)*h,lo[1]+(j+y/m)*h,lo[2]+(k+z/m)*h])
  }
  const idx=[],quad=(p,q,r,s,flip)=>{if(p<0||q<0||r<0||s<0)return;const A=pos[p],B=pos[q],C=pos[r],D=pos[s];(len(sub(A,C))<len(sub(B,D))?[[p,q,r],[p,r,s]]:[[p,q,s],[q,r,s]]).forEach(t=>idx.push(...flip?[t[0],t[2],t[1]]:t))}
  for(let k=1;k<c-1;k++)for(let j=1;j<b-1;j++)for(let i=1;i<a-1;i++){
    const v=val[at(i,j,k)]<0
    if(v!==(val[at(i+1,j,k)]<0))quad(cell[at(i,j-1,k-1)],cell[at(i,j,k-1)],cell[at(i,j,k)],cell[at(i,j-1,k)],!v)
    if(v!==(val[at(i,j+1,k)]<0))quad(cell[at(i-1,j,k-1)],cell[at(i,j,k-1)],cell[at(i,j,k)],cell[at(i-1,j,k)],v)
    if(v!==(val[at(i,j,k+1)]<0))quad(cell[at(i-1,j-1,k)],cell[at(i,j-1,k)],cell[at(i,j,k)],cell[at(i-1,j,k)],!v)
  }
  for(let i=0;i<pos.length;i++)for(let r=0;r<2;r++){const d=f(pos[i]);pos[i]=add(pos[i],grad(f,pos[i]),-max(-h,min(h,d)))}
  return {pos,idx}
}

// Fewer triangles where the hide is smooth: edges fall in the order of the error they make (quadrics), the corners stay on the skin.
export function thin(m,goal,f){
  const n=m.pos.length,P=m.pos.map(p=>p.slice()),Q=new Float64Array(10*n),tri=[],of=Array.from({length:n},()=>new Set()),dead=new Uint8Array(n)
  for(let i=0;i<m.idx.length;i+=3){const t=[m.idx[i],m.idx[i+1],m.idx[i+2]];tri.push(t);for(const v of t)of[v].add(tri.length-1)}
  const plane=t=>{const [a,b,c]=t.map(v=>P[v]),x=cross(sub(b,a),sub(c,a)),l=len(x);return l<1e-14?null:[x[0]/l,x[1]/l,x[2]/l,-dot(x,a)/l,l/2]}
  tri.forEach(t=>{const p=plane(t);if(!p)return;const [a,b,c,d,w]=p,q=[a*a,a*b,a*c,a*d,b*b,b*c,b*d,c*c,c*d,d*d];for(const v of t)for(let k=0;k<10;k++)Q[10*v+k]+=q[k]*w})
  const err=(q,p)=>q[0]*p[0]*p[0]+2*q[1]*p[0]*p[1]+2*q[2]*p[0]*p[2]+2*q[3]*p[0]+q[4]*p[1]*p[1]+2*q[5]*p[1]*p[2]+2*q[6]*p[1]+q[7]*p[2]*p[2]+2*q[8]*p[2]+q[9]
  const heap=[],ver=new Uint32Array(n),up=i=>{while(i){const j=(i-1)>>1;if(heap[j][0]<=heap[i][0])break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j}},down=()=>{let i=0;for(;;){let j=2*i+1;if(j>=heap.length)break;if(j+1<heap.length&&heap[j+1][0]<heap[j][0])j++;if(heap[i][0]<=heap[j][0])break;[heap[i],heap[j]]=[heap[j],heap[i]];i=j}}
  const push=(a,b)=>{const q=[];for(let k=0;k<10;k++)q[k]=Q[10*a+k]+Q[10*b+k];const l=len(sub(P[a],P[b]));let best=null;for(const p of [P[a],P[b],mix(P[a],P[b],.5)]){const e=err(q,p)+1e-9*l*l*l*l*1e3+1e-6*l*l*l*.02;if(!best||e<best[0])best=[e,a,b,p,ver[a],ver[b]]}heap.push(best);up(heap.length-1)}
  const around=v=>{const s=new Set();for(const t of of[v])for(const w of tri[t])if(w!==v)s.add(w);return s}
  for(let v=0;v<n;v++)for(const w of around(v))if(v<w)push(v,w)
  let left=tri.length
  while(left>goal&&heap.length){
    const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;down()}
    const [,a,b,p,va,vb]=top;if(dead[a]||dead[b]||ver[a]!==va||ver[b]!==vb)continue
    const A=around(a),B=around(b);let shared=0;for(const v of A)if(B.has(v))shared++;if(shared!==2)continue
    let bad=false;for(const v of [a,b])for(const t of of[v]){if(tri[t].includes(a)&&tri[t].includes(b))continue;const o=plane(tri[t]);const q=tri[t].map(w=>w===v?p:P[w]),x=cross(sub(q[1],q[0]),sub(q[2],q[0])),l=len(x);if(l<1e-12||o&&dot(x,o)/l<.3){bad=true;break}}
    if(bad)continue
    P[a]=f?project(f,p,2):p;for(let k=0;k<10;k++)Q[10*a+k]+=Q[10*b+k]
    for(const t of [...of[b]]){if(tri[t].includes(a)){for(const w of tri[t])of[w].delete(t);tri[t]=null;left--}else{tri[t]=tri[t].map(w=>w===b?a:w);of[a].add(t)}}
    of[b].clear();dead[b]=1;ver[a]++;for(const v of around(a)){push(a,v)}
  }
  const name=new Int32Array(n).fill(-1),pos=[],idx=[];for(const t of tri)if(t)for(const v of t){if(name[v]<0){name[v]=pos.length;pos.push(P[v])}idx.push(name[v])}
  return {pos,idx}
}
// ---------------------------------------------------------------- what is sewn on
const norm2=(a,b)=>norm(add(a,b)),march=(base,dir,far=.045)=>{let q=add(base,dir,far);for(let i=0;i<70;i++){const d=skin(q);if(d<1e-5)break;q=add(q,dir,-d*.92)}return q}
const rim=p=>hypot(hypot(p[0],p[1])-.171,p[2])-rimR
const chain=(j,t)=>{const i=min(j.length-2,max(0,floor(t)));return mix(j[i],j[i+1],t-i)}
// ids: 45 back, 46 palm, 47 strap, 48 thread, 49 snap, 50 knit, 51 holes, 52 piping, 69 sleeve
export function glove({h=.0017,goal=11000,quiet=false}={}){
  const o={pos:[],nor:[],uv:[],fin:[],idx:[]},put=(p,n,u,v,m,occ,role=0)=>{o.pos.push(...p);o.nor.push(...n);o.uv.push(u,v);o.fin.push(m,min(1,max(0,occ)),role);return o.pos.length/3-1}
  const count=[],mark=name=>count.push([name,o.idx.length/3])
  const ao=(p,n)=>{let s=0;for(const [d,w] of [[.002,.3],[.005,.4],[.011,.34],[.02,.2]]){const q=add(p,n,d);s+=w*max(0,1-min(skin(q),rim(q)+.0006)/d)}return max(.04,1-s*.92)}
  // 1. the hide. Nobody sees what lies on the rim or deep in the sleeve.
  let m=nets(skin,[.115,-.118,-.055],[.262,.078,.160],h);const raw=m.idx.length/3
  m=thin(m,goal,skin)
  const N=m.pos.map(p=>grad(skin,p,.0007)),hidden=m.pos.map((p,i)=>rim(p)<.0012&&dot(N[i],[p[0]*(1-.171/hypot(p[0],p[1])),p[1]*(1-.171/hypot(p[0],p[1])),p[2]])<0||dot(sub(p,wrist),arm)>.052),A=m.pos.map((p,i)=>hidden[i]?.1:ao(p,N[i])),E=[meta,width,dorsal],seen=new Map()
  for(let t=0;t<m.idx.length;t+=3){
    const T=[m.idx[t],m.idx[t+1],m.idx[t+2]];if(T.every(v=>hidden[v]))continue
    const [a,b,c]=T.map(v=>m.pos[v]),g=cross(sub(b,a),sub(c,a)),w=E.map(e=>abs(dot(g,e))),k=w[2]>=w[1]*.8&&w[2]>=w[0]*.8?2:w[1]>=w[0]?1:0,[e,f]=k===2?[E[0],E[1]]:k===1?[E[0],E[2]]:[E[1],E[2]]
    for(const v of T){const key=v*4+k;let i=seen.get(key);if(i===undefined){const p=m.pos[v];i=put(p,N[v],dot(p,e)+.1*k,dot(p,f)+.07*k,45,A[v],p[1]>.0165&&p[2]<.01?7:0);seen.set(key,i)}o.idx.push(i)}
  }
  mark('hide')
  // 2. a raised seam with its thread: points on the hide with their normals
  const lay=(points,{w=.0017,up=.0007,mat=52,side=0,thread=.0022,both=false,gap=.0037,dash=.0025,role=null}={})=>{
    const P=[];for(const q of points){const l=P.at(-1);if(!l||len(sub(q,l.p))>.0018)P.push({p:q,n:grad(skin,q,.0009)})}
    if(P.length<3)return
    for(let r=0;r<2;r++)for(let i=1;i<P.length-1;i++){P[i].q=project(skin,mix(P[i].p,mix(P[i-1].p,P[i+1].p,.5),.6),3)}
    for(const a of P)if(a.q){a.p=a.q;a.n=grad(skin,a.p,.0009)}
    let run=0;P.forEach((a,i)=>{const b=P[max(0,i-1)].p,c=P[min(P.length-1,i+1)].p;a.t=norm(sub(c,b));a.s=norm(cross(a.n,a.t));run+=i?len(sub(a.p,b)):0;a.l=run})
    const R=p=>role??(p[1]>.0165&&p[2]<.01?7:0)
    if(w){
      let last=null;P.forEach((a,i)=>{
        const end=min(1,min(a.l,run-a.l)/.003),row=[[-.5,-.12,-1,.12],[-.2,1,-.42,.9],[.2,1,.42,.9],[.5,-.12,1,.12]].map(([x,y,k,oc])=>put(add(add(a.p,a.s,x*w),a.n,y*up*sqrt(end)),norm(add(a.n,a.s,k*1.1)),a.l,x*w,mat,oc*ao(a.p,a.n)+.02,R(a.p)))
        if(last)for(let k=0;k<3;k++)o.idx.push(last[k],row[k+1],row[k],last[k],last[k+1],row[k+1])
        last=row
      })
    }
    // rice grains of thread
    const at=l=>{let i=1;while(i<P.length-1&&P[i].l<l)i++;const a=P[i-1],b=P[i],t=min(1,max(0,(l-a.l)/max(1e-6,b.l-a.l)));return {p:mix(a.p,b.p,t),n:norm(mix(a.n,b.n,t)),s:norm(mix(a.s,b.s,t))}}
    if(thread)for(const d of both?[-1,1]:[side||1])for(let l=.002;l+dash<run;l+=gap){
      const rows=[0,.5,1].map((x,k)=>{const a=at(l+x*dash),c=project(skin,add(a.p,a.s,d*thread),3),n=grad(skin,c,.0009),y=k===1?.00042:.00006,ww=k===1?.00034:.0002;return [-1,0,1].map(z=>put(add(add(c,a.s,z*ww),n,z?-.00008:y),norm(add(n,a.s,z*1.3)),l+x*dash,z*ww,48,z?.45:1,R(c)))})
      for(let k=0;k<2;k++)for(let z=0;z<2;z++)o.idx.push(rows[k][z],rows[k+1][z+1],rows[k+1][z],rows[k][z],rows[k][z+1],rows[k+1][z+1])
    }
  }
  const frame=(j,t,ref)=>{const a=chain(j,max(0,t-.08)),b=chain(j,min(j.length-1.001,t+.08)),c=chain(j,t),T=norm(sub(b,a)),y=c[1],x=axis(y),B0=[c[0]-x,0,c[2]],B=norm(add(B0,T,-dot(B0,T))),S=norm(cross(T,B));return {c,B,S:S[1]<0?S.map(x=>-x):S}}
  fingers.forEach((f,i)=>{
    const J=[mix(root0[i],f.j[0],.62),...f.j]
    for(const s of [1,-1]){
      // (between two fingers the seam sinks into the gap: it follows its own finger, whatever stands beside)
      const free=i===0&&s>0||i===3&&s<0,path=[];for(let t=free?.55:1.12;t<=3.96;t+=.022){const q=frame(J,t),d=norm(add(q.S.map(x=>x*s*(free?.86:.8)),q.B,free?.62:.74)),k=max(0,t-1),r=girth[min(3,floor(k))]+(girth[min(3,floor(k)+1)]-girth[min(3,floor(k))])*(k-floor(k)),p=add(q.c,d,r*f.g+.0003);path.push(free?march(q.c,d):abs(skin(p))<.0028?project(skin,p,5):p)}
      lay(path,{side:s>0?1:-1,both:free})
    }
  })
  for(const s of [1,-1]){const J=[thumb[0],...thumb.slice(1),add(thumb[3],norm(sub(thumb[3],thumb[2])),.004)],path=[];for(let t=.75;t<=3.9;t+=.022){const q=frame(J,t);let B=norm(add(q.B,[.0,.0,1],.5)),S=norm(cross(norm(sub(chain(J,min(3.99,t+.1)),chain(J,t-.1))),B));path.push(march(q.c,norm(add(S.map(x=>x*s*.8),B,.6))))}lay(path,{side:s>0?1:-1,both:true})}
  mark('fingers')
  // three points on the back of the hand
  for(let i=0;i<3;i++){const path=[];for(let u=0;u<=1;u+=.03){const a=mix(root0[i],fingers[i].j[0],.86-.66*u),b=mix(root0[i+1],fingers[i+1].j[0],.86-.66*u);path.push(march(mix(a,b,.5),dorsal))}lay(path,{w:.0021,up:.0011,both:true,thread:.0024})}
  // keystone of the thumb, round its root
  {const path=[];for(let u=0;u<=1;u+=.025){const a=mix(fingers[0].j[0],root0[0],.12+.9*u),b=mix(thumb[1],thumb[0],u*1.05-.05);path.push(march(mix(a,b,.44+.1*sin(PI*u)),norm(add(dorsal.map(x=>x*.55),norm(add([0,0,1],meta,-.1)),.75))))}lay(path,{w:.0018,both:true})}
  mark('seams')
  // breathing holes on the backs of the first joints
  fingers.slice(0,3).forEach((f,i)=>{const J=[mix(root0[i],f.j[0],.62),...f.j];for(let r=0;r<5;r++)for(let c=-1;c<=1;c++){if(abs(c)===1&&r===4)continue
    const q=frame(J,1.3+.13*r+(c?.065:0)),d=norm(add(q.B,q.S,c*.36)),p=march(q.c,d),n=grad(skin,p,.001),x=norm(cross(n,[.3,.8,.5])),y=cross(n,x),mid=put(add(p,n,.00003),n,0,0,51,0,p[1]>.0165&&p[2]<.01?7:0),ring=[];for(let k=0;k<7;k++){const a=2*PI*k/7,e=add(x.map(v=>v*cos(a)),y,sin(a));ring.push(put(add(add(p,e,.00085),n,.00012),norm(add(n,e,-.5)),e[0]*.0008,e[1]*.0008,51,.35,p[1]>.0165&&p[2]<.01?7:0))}
    for(let k=0;k<7;k++)o.idx.push(mid,ring[k],ring[(k+1)%7])}})
  mark('holes')
  // 3. round the wrist: strap with its snap, hem, knit, sleeve. e: to the back of the hand, w: across
  const e=norm(add(dorsal,arm,-dot(dorsal,arm))),w=cross(arm,e),round_=(s,deg,dir=0)=>{const a=deg*PI/180,d=add(e.map(x=>x*cos(a)),w,sin(a));return {p:march(add(wrist,arm,s),d,.06),d}}
  const band=(s0,half,from,to,step,thick,mat,tongue)=>{let last=null;for(let a=from,l=0;a<=to+.01;a+=step,l+=step*.00055){
    const t=tongue?min(1,(a-from)/20):1,k=sqrt(max(0,1-(1-t)*(1-t))),row=[[-1,-.2,-1.4,.15],[-.97,.75,-.8,.6],[-.86,1,-.2,.95],[0,1.1,0,1],[.86,1,.2,.95],[.97,.75,.8,.6],[1,-.2,1.4,.15]].map(([x,y,b,oc])=>{const q=round_(s0+x*half*k,a),n=grad(skin,q.p,.002);return put(add(q.p,n,thick*y),norm(add(n,arm,b)),a*.00055,x*half*k,mat,oc)})
    if(last)for(let j=0;j<6;j++)o.idx.push(last[j],last[j+1],row[j+1],last[j],row[j+1],row[j]);last=row}}
  band(.0165,.0095,-86,118,6,.0021,47,true)
  for(const z of [-1,1]){const pts=[];for(let a=-70;a<=112;a+=2.4)pts.push(round_(.0165+z*.0068,a).p);const save=o.pos.length;lay(pts,{w:0,thread:.00001});for(let i=save;i<o.pos.length;i+=3){const n=norm(sub([o.pos[i],o.pos[i+1],o.pos[i+2]],add(wrist,arm,dot(sub([o.pos[i],o.pos[i+1],o.pos[i+2]],wrist),arm))));for(let k=0;k<3;k++)o.pos[i+k]+=n[k]*.0023}}
  {const q=round_(.0165,-62),n=norm(q.d),x=arm,y=cross(n,x),c=add(q.p,n,.0022),rings=[[.0052,-.0004,1.2,.3],[.0050,.0007,.9,.9],[.0043,.0011,.25,1],[.0031,.0010,-.35,.55],[.0026,.0013,.5,.9],[.0014,.0017,.25,1]];let last=null
    for(const [r,z,b,oc] of rings){const row=[];for(let k=0;k<18;k++){const a=2*PI*k/18,u=add(x.map(v=>v*cos(a)),y,sin(a));row.push(put(add(add(c,u,r),n,z),norm(add(n,u,b)),u[0]*r,u[1]*r,49,oc))}if(last)for(let k=0;k<18;k++){const j=(k+1)%18;o.idx.push(last[k],last[j],row[j],last[k],row[j],row[k])}last=row}
    const top=put(add(c,n,.0018),n,0,0,49,1);for(let k=0;k<18;k++)o.idx.push(last[k],last[(k+1)%18],top)}
  mark('strap')
  {let last=null;for(const [s,up,b,oc,mat] of [[.030,-.0003,-1.2,.2,45],[.0306,.0011,-.7,.8,45],[.032,.0015,0,1,45],[.0334,.0011,.7,.8,45],[.034,.0002,1.2,.25,45]]){const row=[];for(let k=0;k<=40;k++){const q=round_(s,k*9),n=norm(add(q.d,arm,b));row.push(put(add(q.p,q.d,up),n,k*.0045,s,mat,oc))}if(last)for(let k=0;k<40;k++)o.idx.push(last[k],last[k+1],row[k+1],last[k],row[k+1],row[k]);last=row}}
  // the sleeve: woven cloth, wider than the wrist, thrown into folds where the arm bends to the wheel
  const S0=.037,S1=.335,tube=(s,a)=>{const t=(s-S0)/(S1-S0),A=.0395+.014*t,B=.0345+.0145*t,c=cos(a),q=sin(a),r=A*B/hypot(B*q,A*c)
    const near=exp(-t*3.2),f=noise(c*1.1+4,q*1.1+s*15,s*19+a*.5)*.0062*(.4+near)+noise(c*2.1+9,q*2.1,s*40+c*2.)*.0011+.0032*near*sin(s*118+2.1*sin(a+.6)+1.2*noise(c*1.6,q*1.6,3))*(.4+.6*sin(a*.5+.4)**2)
    const d=add(e.map(x=>x*c),w,q);return add(add(wrist,arm,s),d,r+f*smooth(0,.03,s-S0)+.0006*noise(c*3,q*3,1))}
  const nt=48,rows=[[S0+.020,-.0042,.03],[S0+.004,-.0034,.12],[S0+.0006,-.0019,.5],[S0,-.0004,.85],[S0+.0009,.0008,1],[S0+.003,.0009,1],[S0+.0138,.0008,1],[S0+.0150,-.0003,.3],[S0+.0162,.0004,.95]]
  for(let s=S0+.023;s<S1;s+=.0078+.05*max(0,(s-S0-.07)))rows.push([s,0,1]);rows.push([S1,0,1])
  {let last=null;const P=rows.map(([s,up])=>Array.from({length:nt+1},(_,k)=>{const a=2*PI*k/nt,d=add(e.map(x=>x*cos(a)),w,sin(a));return add(tube(s,a),d,up)}))
    rows.forEach(([s,,oc],i)=>{const row=[];for(let k=0;k<=nt;k++){
      const u=sub(P[i][(k+1)%nt],P[i][(k+nt-1)%nt]),v=sub(P[min(rows.length-1,i+1)][k],P[max(0,i-1)][k]);let n=norm(cross(v,u));const a=2*PI*k/nt,d=add(e.map(x=>x*cos(a)),w,sin(a));if(i>2&&dot(n,d)<0)n=n.map(x=>-x);if(i<=1)n=d.map(x=>-x);if(i===2||i===3)n=norm(add(d.map(x=>x*(i-2.6)),arm,-1))
      const c=i>4?1-.7*max(0,min(1,(len(sub(mix(P[i-1][k],P[min(rows.length-1,i+1)][k],.5),add(wrist,arm,s)))-len(sub(P[i][k],add(wrist,arm,s))))*520)):1
      row.push(put(P[i][k],n,k/nt*.27,s,69,oc*c))}
      if(last)for(let k=0;k<nt;k++)o.idx.push(last[k],last[k+1],row[k+1],last[k],row[k+1],row[k]);last=row})}
  mark('sleeve')
  // every triangle turned to the side its corners look to
  for(let t=0;t<o.idx.length;t+=3){const [a,b,c]=[0,1,2].map(k=>o.idx[t+k]),p=[a,b,c].map(v=>[o.pos[3*v],o.pos[3*v+1],o.pos[3*v+2]]),g=cross(sub(p[1],p[0]),sub(p[2],p[0])),n=[0,1,2].map(k=>o.nor[3*a+k]+o.nor[3*b+k]+o.nor[3*c+k]);if(dot(g,n)<0)[o.idx[t+1],o.idx[t+2]]=[c,b]}
  if(!quiet)console.log('raw',raw,count.map(([n,t],i)=>n+' '+(t-(i?count[i-1][1]:0))).join(', '),'| corners',o.pos.length/3,'triangles',o.idx.length/3)
  return o
}
// Neighbours next to each other: the card finds its corners again, the file packs smaller.
export function order(o){
  const nt=o.idx.length/3,nv=o.pos.length/3,at=Array.from({length:nv},()=>[]),done=new Uint8Array(nt),seq=[]
  for(let i=0;i<o.idx.length;i++)at[o.idx[i]].push(i/3|0)
  for(let s=0;s<nt;s++){if(done[s])continue;const q=[s];done[s]=1;for(let h=0;h<q.length;h++){const t=q[h];seq.push(t);for(let k=0;k<3;k++)for(const u of at[o.idx[3*t+k]])if(!done[u]){done[u]=1;q.push(u)}}}
  const name=new Int32Array(nv).fill(-1),idx=[],from=[];for(const t of seq)for(let k=0;k<3;k++){const v=o.idx[3*t+k];if(name[v]<0){name[v]=from.length;from.push(v)}idx.push(name[v])}
  const pick=(a,k)=>from.flatMap(v=>a.slice(k*v,k*v+k));return {pos:pick(o.pos,3),nor:pick(o.nor,3),uv:pick(o.uv,2),fin:pick(o.fin,3),idx}
}
if(process.argv[1]&&(await import('node:path')).resolve(process.argv[1])===(await import('node:path')).resolve(import.meta.filename)){
  const fs=await import('node:fs'),path=await import('node:path'),{models,inCabin,join,column,turn}=await import('./leggi.mjs'),{bake,faceSeats}=await import('./luce.mjs'),{planes,wide}=await import('./impacca.mjs'),{vicini}=await import('../../src/sellaio.js')
  const [threads=5,rays=256]=process.argv.slice(2).map(Number),g=order(glove({h:+(process.env.H||.0017),goal:+(process.env.GOAL||9000)})),n=g.pos.length/3,m=models()[0]
  const side=s=>{const pos=new Float32Array(3*n),nor=new Float32Array(3*n);for(let i=0;i<n;i++){pos.set(column(m,s*g.pos[3*i],g.pos[3*i+1],g.pos[3*i+2]),3*i);nor.set(turn(m,s*g.nor[3*i],g.nor[3*i+1],g.nor[3*i+2]),3*i)}return {pos,nor,uv:new Float32Array(2*n),fin:Float32Array.from(g.fin),idx:Uint32Array.from(g.idx)}}
  const J=join([side(1),side(-1),inCabin(m,0,m.cabin),inCabin(m,0,m.wheel,'wheel')]),keep=J.nor.slice(0,6*n);faceSeats(J);J.nor.set(keep)
  const res=await bake(J,2*n,{threads,rays}),lux=new Int8Array(8*n)
  for(let i=0;i<2*n;i++){const [x,y,z,b]=res.subarray(4*i,4*i+4),l=hypot(x,y,z),k=l>1e-9?sqrt(min(1,l))/l:0;[x*k,y*k,z*k,sqrt(min(1,max(0,b)))].forEach((v,j)=>lux[4*i+j]=round(127*v/2))}
  const head=Buffer.alloc(8);head.writeUInt32LE(n,0);head.writeUInt32LE(g.idx.length,4)
  const oct=new Int8Array(2*n);for(let i=0;i<n;i++){let [x,y,z]=g.nor.slice(3*i,3*i+3);const s=abs(x)+abs(y)+abs(z);x/=s;y/=s;z/=s;if(z<0)[x,y]=[(1-abs(y))*(x<0?-1:1),(1-abs(x))*(y<0?-1:1)];oct[2*i]=round(127*x);oct[2*i+1]=round(127*y)}
  let top=0;const code=new Int32Array(g.idx.length);g.idx.forEach((v,i)=>{code[i]=top-v;if(v===top)top++}) // (how far back from the newest corner)
  const plain=a=>{const lo=new Uint8Array(a.length),hi=new Uint8Array(a.length);a.forEach((v,i)=>{lo[i]=v&255;hi[i]=v>>8});return Buffer.concat([Buffer.from(hi.buffer),Buffer.from(lo.buffer)])}
  const next=vicini(g.idx,n)
  fs.writeFileSync(path.join(root,'temp/cabina/guanti.bin'),Buffer.concat([head,plain(code),wide(Int32Array.from(g.pos,x=>round(x*16000)),3,next),planes(oct,2,next),wide(Int32Array.from(g.uv,x=>round(x*3000)),2,next),planes(Uint8Array.from(g.fin,(x,i)=>i%3===1?round(x*31):x),3,next),planes(lux.subarray(0,4*n),4,next),planes(lux.subarray(4*n),4,next)]))
  fs.writeFileSync(path.join(root,'temp/cabina/guanti.json'),JSON.stringify({g,lux:[...lux]}))
  console.log('gloves',n,'corners',g.idx.length/3,'triangles each hand')
}
