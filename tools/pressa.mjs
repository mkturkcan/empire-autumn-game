// The press, for tools/carrozze-1.mjs (off-roader, plow truck, school bus). The
// bodies of coach.mjs are one lofted skin, right for cars that are all curves. A
// truck, a bus, an old off-roader are built the other way: flat pressings with a
// rolled edge, hung on a frame with a gap between them. Here every panel is a
// pressing of its own: an outline on a surface, a fillet of a few millimetres
// that catches a thread of light, a flange that falls back into the dark.
// Units metres, y up, -z ahead, x right.
import {Mesh,mirrorFrom} from './coach.mjs'
const {abs,sqrt,sin,cos,min,max,PI,hypot,acos,atan2,ceil,round,tan}=Math
export const lerp=(a,b,t)=>a+(b-a)*t
export const passo=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export const piu=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const meno=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const sc=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const un=a=>{const l=hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]}
// Fineness of everything round and of every net of points: 1 for the full packet, less for the light one.
export const grana={k:1} // pari: a trace of slant, so all squares are cut the same way (a reflection then runs through without teeth). fuga: finish of the walls down in the gaps of painted sheets (19: a joint is darker than its sheet in every light)
const giri=n=>max(5,round(n*grana.k))

// ---------------------------------------------------------------- outlines
// A corner between two straight runs, rounded with R.
function curva(a,b,c,R){
  const u=[a[0]-b[0],a[1]-b[1]],v=[c[0]-b[0],c[1]-b[1]],lu=hypot(...u)||1,lv=hypot(...v)||1
  const d1=[u[0]/lu,u[1]/lu],d2=[v[0]/lv,v[1]/lv],ang=acos(max(-1,min(1,d1[0]*d2[0]+d1[1]*d2[1])))
  if(ang>PI-1e-3||ang<1e-3)return null
  const t=min(R/tan(ang/2),.495*lu,.495*lv),r=t*tan(ang/2),bis=[d1[0]+d2[0],d1[1]+d2[1]],lb=hypot(...bis)||1,h=r/sin(ang/2)
  const C=[b[0]+bis[0]/lb*h,b[1]+bis[1]/lb*h],A=[b[0]+d1[0]*t,b[1]+d1[1]*t],B=[b[0]+d2[0]*t,b[1]+d2[1]*t]
  const a0=atan2(A[1]-C[1],A[0]-C[0]);let da=atan2(B[1]-C[1],B[0]-C[0])-a0;while(da>PI)da-=2*PI;while(da<-PI)da+=2*PI
  const step=min(.36,2*acos(max(0,1-.00035/max(r,.0004))))/min(1,.35+.65*grana.k)
  return {C,r,a0,da,A,B,n:max(r<.003?1:2,ceil(abs(da)/step)),giro:-d1[0]*d2[1]+d1[1]*d2[0]>0?1:-1}
}
export function angolo(a,b,c,R){
  const q=curva(a,b,c,R);if(!q)return [{p:[b[0],b[1]],n:null}]
  return Array.from({length:q.n+1},(_,i)=>{const w=q.a0+q.da*i/q.n;return {p:[q.C[0]+q.r*cos(w),q.C[1]+q.r*sin(w)],n:[q.giro*cos(w),q.giro*sin(w)]}})
}
// Closed outline from corners [x,y,r?]: points {p,n}, n away from the inside.
export function giro(pts,{r=.012,max:lungo=.06}={}){
  let A=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];A+=a[0]*b[1]-b[0]*a[1]}
  const q=A<0?[...pts].reverse():pts,n=q.length,ang=q.map((b,i)=>angolo(q[(i+n-1)%n],b,q[(i+1)%n],b[2]??r)),out=[]
  for(let i=0;i<n;i++){
    const c=ang[i],d=ang[(i+1)%n],a=c.at(-1).p,b=d[0].p,l=hypot(b[0]-a[0],b[1]-a[1]),nn=l>1e-9?[(b[1]-a[1])/l,-(b[0]-a[0])/l]:null
    for(const o of c)if(!o.n)o.n=nn??[0,1]
    out.push(...c)
    const k=ceil(l/(lungo/min(1,.4+.6*grana.k)))
    for(let j=1;j<k;j++)out.push({p:[lerp(a[0],b[0],j/k),lerp(a[1],b[1],j/k)],n:nn})
  }
  return out.filter((o,i,L)=>{const z=L[(i+1)%L.length];return hypot(o.p[0]-z.p[0],o.p[1]-z.p[1])>1e-6})
}
export const rett=(x0,y0,x1,y1,r,o)=>giro([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],{r,...o})
export const tondo=(cx,cy,r,n=48)=>{const N=giri(n);return Array.from({length:N},(_,k)=>{const q=2*PI*k/N;return {p:[cx+r*cos(q),cy+r*sin(q)],n:[cos(q),sin(q)]}})}
export const ellisse=(cx,cy,a,b,n=56)=>{const N=giri(n);return Array.from({length:N},(_,k)=>{const q=2*PI*k/N,c=cos(q)/a,s=sin(q)/b,l=hypot(c,s);return {p:[cx+a*cos(q),cy+b*sin(q)],n:[c/l,s/l]}})}
export const stretto=(ring,d)=>ring.map(o=>({p:[o.p[0]-o.n[0]*d,o.p[1]-o.n[1]*d],n:o.n}))
// Open path with rounded corners, walked by its length: at(s) -> [x,y], exact on the arcs.
export function via(pts,{r=.05,max:lungo=.12}={}){
  const T=[];let da=[pts[0][0],pts[0][1]],L=0
  const riga=(a,b)=>{const l=hypot(b[0]-a[0],b[1]-a[1]);if(l>1e-9){T.push({a,b,l,s:L});L+=l}}
  for(let i=1;i<pts.length-1;i++){const q=curva(pts[i-1],pts[i],pts[i+1],pts[i][2]??r);if(!q)continue;riga(da,q.A);const l=q.r*abs(q.da);if(l>1e-9){T.push({...q,l,s:L});L+=l}da=q.B}
  riga(da,[pts.at(-1)[0],pts.at(-1)[1]])
  const nodi=[0];for(const t of T){const k=t.C?t.n:ceil(t.l/(lungo/grana.k));for(let j=1;j<=k;j++)nodi.push(t.s+t.l*j/k)}
  const at=s=>{let t=T[0];for(const x of T)if(x.s<=s)t=x;const f=(s-t.s)/t.l
    if(!t.C)return [lerp(t.a[0],t.b[0],f),lerp(t.a[1],t.b[1],f)];const w=t.a0+t.da*f;return [t.C[0]+t.r*cos(w),t.C[1]+t.r*sin(w)]}
  return {L,at,nodi,T}
}
export const linee=(a,b,d)=>{const n=max(1,ceil((b-a)/(d/grana.k)));return Array.from({length:n+1},(_,i)=>lerp(a,b,i/n))}
export const piano=(o,u,v)=>(a,b)=>[o[0]+u[0]*a+v[0]*b,o[1]+u[1]*a+v[1]*b,o[2]+u[2]*a+v[2]*b]

// ---------------------------------------------------------------- triangles
// Delaunay by a sweep along x. A trace of noise keeps squares from being round.
function delaunay(P){
  const n=P.length,ord=Array.from({length:n},(_,i)=>i).sort((a,b)=>P[a][0]-P[b][0]||P[a][1]-P[b][1])
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of P){x0=min(x0,p[0]);x1=max(x1,p[0]);y0=min(y0,p[1]);y1=max(y1,p[1])}
  const D=max(x1-x0,y1-y0,1e-6),cx=(x0+x1)/2,cy=(y0+y1)/2,Q=[...P,[cx-30*D,cy-20*D],[cx+30*D,cy-20*D],[cx,cy+40*D]]
  const cerchio=(a,b,c)=>{const [ax,ay]=Q[a],bx=Q[b][0]-ax,by=Q[b][1]-ay,qx=Q[c][0]-ax,qy=Q[c][1]-ay,d=2*(bx*qy-by*qx)||1e-18,b2=bx*bx+by*by,c2=qx*qx+qy*qy,ux=(qy*b2-by*c2)/d,uy=(bx*c2-qx*b2)/d;return {a,b,c,x:ax+ux,y:ay+uy,r:ux*ux+uy*uy}}
  let open=[cerchio(n,n+1,n+2)];const done=[]
  for(const i of ord){
    const [px,py]=Q[i],E=new Map(),resta=[],lato=(a,b)=>{const k=a<b?a*(n+3)+b:b*(n+3)+a;E.has(k)?E.set(k,null):E.set(k,[a,b])}
    for(const t of open){
      const dx=px-t.x;if(dx>0&&dx*dx>t.r){done.push(t);continue}
      const dy=py-t.y;if(dx*dx+dy*dy>t.r){resta.push(t);continue}
      lato(t.a,t.b);lato(t.b,t.c);lato(t.c,t.a)
    }
    for(const e of E.values())if(e)resta.push(cerchio(e[0],e[1],i))
    open=resta
  }
  return [...done,...open].filter(t=>t.a<n&&t.b<n&&t.c<n).map(t=>{const a=Q[t.a],b=Q[t.b],c=Q[t.c];return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0?[t.a,t.b,t.c]:[t.a,t.c,t.b]})
}
const dentro=(poly,x,y)=>{let s=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [ax,ay]=poly[i],[bx,by]=poly[j];if(ay>y!==by>y&&x<(bx-ax)*(y-ay)/(by-ay)+ax)s=!s}return s}
const lontano=(poly,x,y)=>{let d=1e9;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [ax,ay]=poly[j],[bx,by]=poly[i],ex=bx-ax,ey=by-ay,t=max(0,min(1,((x-ax)*ex+(y-ay)*ey)/(ex*ex+ey*ey||1)));d=min(d,hypot(x-ax-ex*t,y-ay-ey*t))}return d}
let caso=7;const rumore=()=>{caso=(caso*16807)%2147483647;return caso/2147483647-.5}
// Fills an outline with holes (rings of 2D points; the material on their left) and points inside.
function riempi(rings,punti,su,sv){
  const S=rings.map(r=>r.map(p=>[p[0]/su,p[1]/sv])),P=[],Q=[],giriQ=[]
  for(const r of S){const g=[];for(let i=0;i<r.length;i++){const a=r[(i+r.length-1)%r.length],b=r[i],c=r[(i+1)%r.length],l=hypot(c[0]-a[0],c[1]-a[1])||1,k=2e-6*(1+.5*rumore());P.push(b);g.push([b[0]+(c[1]-a[1])/l*k+b[1]*(grana.pari??0),b[1]-(c[0]-a[0])/l*k])}Q.push(...g);giriQ.push(g)}
  const n0=P.length,sk=grana.pari??0,su2=S.map(r=>{let a=9e9,b=-9e9,c=9e9,d=-9e9;for(const p of r){a=min(a,p[0]);b=max(b,p[0]);c=min(c,p[1]);d=max(d,p[1])}return [a-.5,b+.5,c-.5,d+.5]})
  for(const [u,v,q=.42] of punti){const x=u/su,y=v/sv;if(!dentro(S[0],x,y)||S.some((r,i)=>i&&dentro(r,x,y)))continue
    if(S.some((r,i)=>x>su2[i][0]&&x<su2[i][1]&&y>su2[i][2]&&y<su2[i][3]&&lontano(r,x,y)<q))continue
    P.push([x,y]);Q.push([x+rumore()*4e-6+y*sk,y+rumore()*4e-6])}
  if(Q.length<3)return null
  const E=new Set(),N=Q.length,tr=[]
  for(const [a,b,c] of delaunay(Q)){
    const x=(Q[a][0]+Q[b][0]+Q[c][0])/3,y=(Q[a][1]+Q[b][1]+Q[c][1])/3
    if(!dentro(giriQ[0],x,y)||giriQ.some((r,i)=>i&&dentro(r,x,y)))continue
    tr.push([a,b,c]);for(const [i,j] of [[a,b],[b,c],[c,a]])E.add(min(i,j)*N+max(i,j))
  }
  const rotti=[];let k=0
  S.forEach((r,g)=>{for(let i=0;i<r.length;i++){const a=k+i,b=k+(i+1)%r.length;if(!E.has(min(a,b)*N+max(a,b)))rotti.push([g,i])}k+=r.length})
  return {tr,interni:P.slice(n0).map(p=>[p[0]*su,p[1]*sv]),rotti}
}
// Frame of a surface S(u,v): point, normal towards `fuori`, unit tangents.
export function telaio(S,u,v,sg){
  const e=2e-4,p=S(u,v),tu=un(meno(S(u+e,v),S(u-e,v))),tv=un(meno(S(u,v+e),S(u,v-e))),n=un(cr(tu,tv))
  return {p,n:sg<0?[-n[0],-n[1],-n[2]]:n,tu,tv}
}
export const segno=(S,u,v,fuori)=>sc(telaio(S,u,v,1).n,fuori)<0?-1:1
// ---------------------------------------------------------------- pressings
// lastra: one pressing on the surface S(u,v). ring: its outline (giro), holes:
// outlines of openings. r: fillet, giu: how far the flange falls back, m: face,
// mb: fillet, mf: flange. us, vs: lines of points inside (folds of the surface),
// or punti: the points themselves. w: height of the face over S. dietro: material of a flat back.
// orli: rows of points beside every edge, that far in from it: the dark of the gap ends there instead of running out over the sheet.
export function lastra(mesh,S,ring,{holes=[],r=.004,giu=.018,m=0,mb=m,mf=mb===0&&grana.fuga?grana.fuga:mb,fuori=[0,1,0],us,vs,punti,maglia=.09,k=3,w=0,dietro=null,orli=null,fitte=0,angoli=null,freccia=grana.k<.8?.0016:.0005}={}){
  const mg=Array.isArray(maglia)?maglia:[maglia,maglia],K=max(1,round(k*min(1,.5+.5*grana.k))),from=mesh.count
  let R=[ring,...holes.map(h=>h.map(o=>({p:o.p,n:[-o.n[0],-o.n[1]]})).reverse())]
  const box=[1e9,-1e9,1e9,-1e9];for(const {p} of ring){box[0]=min(box[0],p[0]);box[1]=max(box[1],p[0]);box[2]=min(box[2],p[1]);box[3]=max(box[3],p[1])}
  for(let g=0;g<40;g++){let male=false;for(const q of R)for(let i=0;i<q.length&&!male;i++){const a=q[i],b=q[(i+1)%q.length],dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1];if(dx*(dx-(b.n[0]-a.n[0])*r)+dy*(dy-(b.n[1]-a.n[1])*r)<=0)male=true}if(!male)break;r*=.85} // (a fillet wider than a corner would turn inside out)
  // freccia: how far a chord may leave the surface. Where the outline runs over a fold it gets more points.
  const vola=(a,b)=>{const A=S(a[0],a[1]),B=S(b[0],b[1]),C=S((a[0]+b[0])/2,(a[1]+b[1])/2),d=meno(B,A),l=hypot(...d);return l<.004?0:hypot(...cr(d,meno(C,A)))/l}
  R=R.map(q=>{for(let g=0;g<5;g++){let n=0;const o=[];q.forEach((a,i)=>{o.push(a);const z=q[(i+1)%q.length];if(vola(a.p,z.p)>freccia){n++;const x=a.n[0]+z.n[0],y=a.n[1]+z.n[1],l=hypot(x,y)||1;o.push({p:[(a.p[0]+z.p[0])/2,(a.p[1]+z.p[1])/2],n:[x/l,y/l]})}});q=o;if(!n)break}return q})
  const su=mg[0]/grana.k,sv=mg[1]/grana.k,U=us??linee(box[0],box[1],mg[0]),W=vs??linee(box[2],box[3],mg[1]);let pp=punti?[...punti]:U.flatMap(a=>W.map(b=>[a,b])),vicine=()=>false
  // fitte: on lines that lie close together (a fold, the wall of a pressed field) a point every so many metres, right up to the edge. With wider steps than twice the way to
  // the next row Delaunay joins across the fold, and the light draws teeth there.
  if(fitte&&grana.k>.8&&!punti){
    const folte=L=>{const s=[...L].sort((a,b)=>a-b);return s.filter((x,i)=>i&&x-s[i-1]<.0095||i<s.length-1&&s[i+1]-x<.0095)},du=folte(U),dw=folte(W),da=(L,x)=>L.reduce((m,y)=>min(m,abs(x-y)),9)
    const eu=new Set(du),ew=new Set(dw),lu=linee(box[0],box[1],fitte).filter(a=>da(du,a)>fitte*.4),lw=linee(box[2],box[3],fitte).filter(b=>da(dw,b)>fitte*.4)
    pp=[...U.flatMap(a=>W.filter(b=>eu.has(a)===ew.has(b)).map(b=>eu.has(a)?[a,b,.03]:[a,b])),...dw.flatMap(b=>lu.map(a=>[a,b,.03])),...du.flatMap(a=>lw.map(b=>[a,b,.03]))]
    vicine=p=>da(dw,p[1])<fitte*.45||da(du,p[0])<fitte*.45
    // The outline gets a corner where such a line meets it, or the fold frays out before the edge.
    R=R.map(q=>q.flatMap((o,i)=>{const z=q[(i+1)%q.length],t=[];for(const [k,L] of [[0,du],[1,dw]]){const l=z.p[k]-o.p[k];if(abs(l)>.001)for(const x of L){const f=(x-o.p[k])/l;if(f*abs(l)>.0006&&(1-f)*abs(l)>.0006)t.push(f)}}
      return [o,...t.sort((a,b)=>a-b).filter((f,j)=>!j||f-t[j-1]>1e-4).map(f=>{const nx=lerp(o.n[0],z.n[0],f),ny=lerp(o.n[1],z.n[1],f),l=hypot(nx,ny)||1;return {p:[lerp(o.p[0],z.p[0],f),lerp(o.p[1],z.p[1],f)],n:[nx/l,ny/l]}})]}))
    // angoli: round corners of a pressed field, their points on arcs in place of the squares of the net
    if(angoli){pp=pp.filter(p=>!angoli.via.some(([a,b,c,d])=>p[0]>a&&p[0]<b&&p[1]>c&&p[1]<d));pp.push(...angoli.punti.map(([a,b])=>[a,b,.03]))}
  }
  if(orli&&grana.k>.8){ // (first in the list: a point of the net that lies too near to one of them is left out below)
    const righe=[],lontani=(p,d)=>R.every(q=>lontano(q.map(o=>o.p),p[0],p[1])>d)
    for(const d of orli)for(const q of R)q.forEach((o,i)=>{const z=q[(i+1)%q.length],l=hypot(z.p[0]-o.p[0],z.p[1]-o.p[1]),n=max(1,round(l/max(.05,d*2.2)));for(let j=0;j<n;j++){const t=j/n,nx=lerp(o.n[0],z.n[0],t),ny=lerp(o.n[1],z.n[1],t),ln=hypot(nx,ny)||1,p=[lerp(o.p[0],z.p[0],t)-nx/ln*d,lerp(o.p[1],z.p[1],t)-ny/ln*d,.0001];if(!vicine(p)&&lontani(p,d*.93)&&!righe.some(r=>abs(r[0]-p[0])<d*.5&&abs(r[1]-p[1])<d*.5))righe.push(p)}})
    const D=orli.at(-1)+.004;for(let i=pp.length-1;i>=0;i--)if(!lontani(pp[i],pp[i][2]===.03?.0045:D))pp.splice(i,1)
    pp.push(...righe)
  }
  let F
  for(let g_=0;g_<9;g_++){
    F=riempi(R.map(q=>q.map(o=>[o.p[0]-o.n[0]*r,o.p[1]-o.n[1]*r])),pp,su,sv)
    if(!F)break
    if(!F.rotti.length){ // and inside: the middle of every edge that still cuts through the surface
      if(g_>4)break
      const V=[...R.flatMap(q=>q.map(o=>[o.p[0]-o.n[0]*r,o.p[1]-o.n[1]*r])),...F.interni],visti=new Set(),altri=[]
      for(const t of F.tr)for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3],k=min(a,b)*V.length+max(a,b);if(visti.has(k))continue;visti.add(k);if(vola(V[a],V[b])>freccia*1.6)altri.push([(V[a][0]+V[b][0])/2,(V[a][1]+V[b][1])/2,.08])}
      if(!altri.length)break;pp.push(...altri);continue
    }
    const by=new Map();for(const [g,i] of F.rotti){if(!by.has(g))by.set(g,new Set());by.get(g).add(i)}
    R=R.map((q,g)=>by.has(g)?q.flatMap((o,i)=>{if(!by.get(g).has(i))return [o];const z=q[(i+1)%q.length],nx=o.n[0]+z.n[0],ny=o.n[1]+z.n[1],l=hypot(nx,ny)||1;return [o,{p:[(o.p[0]+z.p[0])/2,(o.p[1]+z.p[1])/2],n:[nx/l,ny/l]}]}):q)
  }
  if(!F)return from
  if(F.rotti.length)console.warn('lastra: open edge',F.rotti.length,box.map(x=>x.toFixed(2)).join(' '))
  const sg=segno(S,(box[0]+box[1])/2,(box[2]+box[3])/2,fuori),ccw=sg>0
  const passi=[];if(r>0)for(let i=0;i<=K;i++){const q=PI/2*i/K;passi.push([r*(1-sin(q)),-r*(1-cos(q)),q,mb])}else passi.push([0,0,0,m],[0,0,PI/2,mb])
  if(giu>r)passi.push([0,-giu,PI/2,mf])
  const metti=(o,[ins,h,q],mm)=>{const f=telaio(S,o.p[0]-o.n[0]*ins,o.p[1]-o.n[1]*ins,sg),c=cos(q),s=sin(q),n2=un([0,1,2].map(j=>f.tu[j]*o.n[0]+f.tv[j]*o.n[1])),n=[0,1,2].map(j=>f.n[j]*c+n2[j]*s);return mesh.vert(piu(f.p,f.n,h+w),n,mm)}
  const tri=(a,b,c)=>ccw?mesh.idx.push(a,b,c):mesh.idx.push(a,c,b),facce=[]
  for(const q of R){
    const orlo=q.map(o=>metti(o,passi[0],m));facce.push(...orlo)
    let prima=mb===m&&r>0?orlo:null,pm=mb;const n=q.length
    for(let i=1;i<passi.length;i++){
      const mm=passi[i][3]
      if(typeof mm==='function'){ // a wall in two finishes: mf(u,v) chooses by the place on the outline (dark in a gap, painted where it lies open)
        const C=new Map(),vt=(j,p,f)=>{const c=j+'/'+p+'/'+f;if(!C.has(c))C.set(c,metti(q[j],passi[p],f));return C.get(c)}
        for(let j=0;j<n;j++){const z=(j+1)%n,f=mm((q[j].p[0]+q[z].p[0])/2,(q[j].p[1]+q[z].p[1])/2),a=vt(j,i-1,f),b=vt(z,i,f);tri(a,vt(j,i,f),b);tri(a,b,vt(z,i-1,f))}
        continue
      }
      if(!prima||mm!==pm){prima=q.map(o=>metti(o,passi[r>0||i>1?i-1:1],mm));pm=mm}
      if(r===0&&i===1)continue
      const ora=q.map(o=>metti(o,passi[i],mm))
      for(let j=0;j<n;j++){const z=(j+1)%n;tri(prima[j],ora[j],ora[z]);tri(prima[j],ora[z],prima[z])}
      prima=ora
    }
  }
  for(const p of F.interni){const f=telaio(S,p[0],p[1],sg);facce.push(mesh.vert(piu(f.p,f.n,w),f.n,m))}
  for(const [a,b,c] of F.tr)tri(facce[a],facce[b],facce[c])
  if(grana.prova){ // how far the flat triangles lie from the surface they stand for
    const UV=[...R.flatMap(q=>q.map(o=>[o.p[0]-o.n[0]*r,o.p[1]-o.n[1]*r])),...F.interni],P=i=>[0,1,2].map(j=>mesh.pos[facce[i]*3+j]);let male=0,dove
    for(const [a,b,c] of F.tr){const u=(UV[a][0]+UV[b][0]+UV[c][0])/3,v=(UV[a][1]+UV[b][1]+UV[c][1])/3,s=telaio(S,u,v,sg),A=P(a),B=P(b),C=P(c),d=abs(sc(s.n,meno(piu(s.p,s.n,w),[0,1,2].map(j=>(A[j]+B[j]+C[j])/3))));if(d>male){male=d;dove=s.p}}
    if(male>grana.prova)console.warn('lastra: chord',(male*1e3).toFixed(1),'mm at',dove.map(x=>x.toFixed(2)).join(' '),'line',/carrozze-1\.mjs:(\d+)/.exec(new Error().stack)?.[1])
  }
  if(dietro!=null){
    const B=[],posa=(u,v)=>{const f=telaio(S,u,v,sg);B.push(mesh.vert(piu(f.p,f.n,w-giu),f.n.map(x=>-x),dietro))}
    for(const q of R)for(const o of q)posa(...o.p)
    for(const p of F.interni)posa(...p)
    for(const [a,b,c] of F.tr)tri(B[a],B[c],B[b])
  }
  return from
}
// A cord along an outline on a surface: seals, bezels, rails, mouldings.
// prof: [[out,up],...] from the inner side over the top to the outer one.
export function cordone(mesh,S,ring,prof,m,{fuori=[0,1,0],closed=true}={}){
  const c=ring[0].p,sg=segno(S,c[0],c[1],fuori),n=prof.length,from=mesh.count,N=ring.length,d2=(a,b)=>[b[0]-a[0],b[1]-a[1]]
  const np=prof.map((p,j)=>{const a=prof[max(0,j-1)],b=prof[min(n-1,j+1)],q=j&&hypot(...d2(a,p))<1e-7?d2(p,b):j<n-1&&hypot(...d2(p,b))<1e-7?d2(a,p):d2(a,b),l=hypot(...q)||1;return [-q[1]/l,q[0]/l]})
  const vs=ring.map(o=>{const f=telaio(S,o.p[0],o.p[1],sg),t=un([0,1,2].map(j=>f.tu[j]*o.n[0]+f.tv[j]*o.n[1]));return prof.map(([a,h],j)=>mesh.vert(piu(piu(f.p,t,a),f.n,h),[0,1,2].map(i=>t[i]*np[j][0]+f.n[i]*np[j][1]),m))})
  for(let i=0;i<(closed?N:N-1);i++)for(let j=0;j<n-1;j++){if(hypot(...d2(prof[j],prof[j+1]))<1e-7)continue;faccia(mesh,vs[i][j],vs[(i+1)%N][j],vs[(i+1)%N][j+1],vs[i][j+1])}
  return from
}
// Two triangles, turned the way their normals look.
export function faccia(mesh,a,b,c,d){
  const P=k=>[mesh.pos[k*3],mesh.pos[k*3+1],mesh.pos[k*3+2]],g=cr(meno(P(c),P(a)),meno(P(d),P(b))),q=[0,1,2].map(i=>mesh.nor[a*3+i]+mesh.nor[b*3+i]+mesh.nor[c*3+i]+mesh.nor[d*3+i])
  sc(g,q)>0?mesh.idx.push(a,b,c,a,c,d):mesh.idx.push(a,c,b,a,d,c)
}
export const mezzo=(w,h,n=6)=>Array.from({length:n+1},(_,i)=>{const q=PI*i/n;return [-w*cos(q),h*sin(q)]}) // half round, w wide each way
// ---------------------------------------------------------------- solids
export const gira=(rx=0,ry=0,rz=0)=>{const f=p=>{let [x,y,z]=p;[y,z]=[y*cos(rx)-z*sin(rx),y*sin(rx)+z*cos(rx)];[x,z]=[x*cos(ry)+z*sin(ry),-x*sin(ry)+z*cos(ry)];[x,y]=[x*cos(rz)-y*sin(rz),x*sin(rz)+y*cos(rz)];return [x,y,z]};return [f([1,0,0]),f([0,1,0]),f([0,0,1])]}
export const DRITTO=[[1,0,0],[0,1,0],[0,0,1]]
export const porta=(R,p)=>[0,1,2].map(j=>R[0][j]*p[0]+R[1][j]*p[1]+R[2][j]*p[2])
// blocco: a box with a true fillet r. h: half sizes. R: its axes. n: steps to 45 degrees.
export function blocco(mesh,c,h,r,m,{R=DRITTO,n=r>.02?3:r>.009?2:1,facce='xXyYzZ'}={}){
  n=max(1,round(n*min(1,.4+.6*grana.k)));r=min(r,...h.map(v=>v*.999));const from=mesh.count,T=Array.from({length:n+1},(_,i)=>tan(PI/4*(1-i/n)))
  const A=[0,1,2].map(a=>h[a]-r),L=[...T.map(t=>[-1,-t]),...[...T].reverse().map(t=>[1,t])]
  for(const [ax,sg,nome] of [[0,-1,'x'],[0,1,'X'],[1,-1,'y'],[1,1,'Y'],[2,-1,'z'],[2,1,'Z']]){
    if(!facce.includes(nome))continue
    const b=(ax+1)%3,d=(ax+2)%3,g=L.map(([s,t])=>L.map(([s2,t2])=>{const v=[0,0,0];v[ax]=sg;v[b]=t;v[d]=t2;const q=un(v),p=[0,0,0];p[ax]=sg*A[ax]+q[ax]*r;p[b]=s*A[b]+q[b]*r;p[d]=s2*A[d]+q[d]*r;return mesh.vert(piu(c,porta(R,p)),porta(R,q),m)}))
    for(let i=0;i<g.length-1;i++)for(let j=0;j<g.length-1;j++){const a=g[i][j],e=g[i+1][j],f=g[i+1][j+1],k=g[i][j+1];sg>0?mesh.idx.push(a,e,f,a,f,k):mesh.idx.push(a,f,e,a,k,f)}
  }
  return from
}
// tornio: turned parts. From o along the axis a; pezzi: [{p:[[r,h],...],m}], smooth
// within a piece, a hard edge between two. Outside from back to front, then in over the face.
export function tornio(mesh,o,a,pezzi,{seg=32,su=[0,1,0],arco=2*PI,da=0,forma=null}={}){
  const N=giri(seg*arco/(2*PI)),X=un(a),t=abs(sc(X,su))>.98?un(cr(X,[1,0,0])):un(cr(cr(X,su),X)),s=cr(X,t),from=mesh.count
  for(const {p,m} of pezzi){
    const n=p.length,nn=p.map((q,j)=>{const a=p[max(0,j-1)],b=p[min(n-1,j+1)],dr=b[0]-a[0],dh=b[1]-a[1],l=hypot(dr,dh)||1;return [dh/l,-dr/l]}),rows=[]
    for(let i=0;i<=N;i++){const q=da+arco*i/N,c=cos(q),z=sin(q),d=[0,1,2].map(j=>t[j]*c+s[j]*z);rows.push(p.map(([r,h],j)=>mesh.vert(piu(piu(o,d,r*(forma?forma(q,h):1)),X,h),piu(d.map(v=>v*nn[j][0]),X,nn[j][1]),m)))}
    for(let i=0;i<N;i++)for(let j=0;j<n-1;j++){const a=rows[i][j],b=rows[i+1][j],c=rows[i+1][j+1],d=rows[i][j+1];if(p[j][0]>1e-7)mesh.idx.push(a,b,c);if(p[j+1][0]>1e-7)mesh.idx.push(a,c,d)}
  }
  return from
}
// asta: a round bar from a to b with a small fillet at its ends.
export function asta(mesh,a,b,r,m,{seg=14,testa=true}={}){
  const l=hypot(...meno(b,a)),e=min(r*.3,.004)
  return tornio(mesh,a,meno(b,a),testa?[{p:[[0,0],[r-e,0]],m},{p:[[r-e,0],[r-e*.3,e*.3],[r,e],[r,l-e],[r-e*.3,l-e*.3],[r-e,l]],m},{p:[[r-e,l],[0,l]],m}]:[{p:[[r,0],[r,l]],m}],{seg})
}
// Rounds the corners of a path in space, pts [x,y,z,R?].
export function piega(pts,R=.05,passoArco=.3){
  const out=[pts[0].slice(0,3)]
  for(let i=1;i<pts.length-1;i++){
    const b=pts[i],u=meno(pts[i-1],b),v=meno(pts[i+1],b),lu=hypot(...u),lv=hypot(...v),d1=un(u),d2=un(v),ang=acos(max(-1,min(1,sc(d1,d2)))),Rr=b[3]??R
    if(ang>PI-.02||!Rr){out.push(b.slice(0,3));continue}
    const t=min(Rr/tan(ang/2),.49*lu,.49*lv),r=t*tan(ang/2),C=piu(b,un(piu(d1,d2)),r/sin(ang/2)),A=meno(piu(b,d1,t),C),B=meno(piu(b,d2,t),C),fi=PI-ang,n=max(2,ceil(fi/min(passoArco,2*acos(max(0,1-.0006/r)))*min(1,.4+.6*grana.k)))
    for(let k=0;k<=n;k++){const q=fi*k/n,sA=sin(fi-q)/sin(fi),sB=sin(q)/sin(fi);out.push(piu(C,[0,1,2].map(j=>A[j]*sA+B[j]*sB)))}
  }
  out.push(pts.at(-1).slice(0,3));return out
}
// tubo: a bar bent through pts. Round with radius r (or r(t)), or with a section:
// prof [[side,up],...] smooth, or an outline of giro() with normals of its own.
// su: where `up` of the section looks at the first point.
export function tubo(mesh,pts,r,m,{seg=12,R=.05,closed=false,caps=true,prof=null,su=null}={}){
  const P=closed?pts.map(p=>p.slice(0,3)):piega(pts,R),n=P.length,N=prof?prof.length:giri(seg),from=mesh.count
  const T=P.map((p,i)=>un(meno(P[closed?(i+1)%n:min(n-1,i+1)],P[closed?(i+n-1)%n:max(0,i-1)])))
  let u=su?un(cr(cr(T[0],su),T[0])):un(cr(T[0],abs(T[0][1])<.9?[0,1,0]:[1,0,0]));const rows=[],rag=i=>typeof r==='function'?r(i/(n-1)):r
  const spigolo=P.map((p,i)=>{if(!prof||!i||i===n-1&&!closed)return 1;const a=un(meno(p,P[(i+n-1)%n])),b=un(meno(P[(i+1)%n],p));return min(1.6,1/max(.2,sqrt((1+sc(a,b))/2)))}) // (a mitre is as long as its angle asks)
  for(let i=0;i<n;i++){
    if(i||!su)u=un(piu(u,T[i],-sc(u,T[i])))
    const w=cr(T[i],u)
    if(prof){
      const row=[],q=prof[0].p?prof:prof.map((c,j)=>{const a=prof[(j+N-1)%N],b=prof[(j+1)%N],l=hypot(b[0]-a[0],b[1]-a[1])||1;return {p:c,n:[(b[1]-a[1])/l,-(b[0]-a[0])/l]}})
      const piegaN=i&&i<n-1?un(piu(un(meno(P[i],P[i-1])),un(meno(P[i+1],P[i])),-1)):null,kw=spigolo[i]
      for(let j=0;j<=N;j++){const {p:[a,b],n:e}=q[j%N];let p=piu(w.map(v=>v*a),u,b);if(piegaN&&kw>1.0001)p=piu(p,piegaN,sc(p,piegaN)*(kw-1));row.push(mesh.vert(piu(P[i],p),piu(w.map(v=>v*e[0]),u,e[1]),m))}
      rows.push(row)
    }else rows.push(Array.from({length:N+1},(_,j)=>{const q=2*PI*j/N,d=piu(u.map(v=>v*cos(q)),w,sin(q));return mesh.vert(piu(P[i],d,rag(i)),d,m)}))
  }
  const J=N,I=closed?n:n-1,v=k=>[mesh.pos[k*3],mesh.pos[k*3+1],mesh.pos[k*3+2]]
  for(let i=0;i<I;i++)for(let j=0;j<J;j++)faccia(mesh,rows[i][j],rows[(i+1)%n][j],rows[(i+1)%n][j+1],rows[i][j+1])
  if(caps&&!closed)for(const [i,s] of [[0,-1],[n-1,1]]){const e=T[i].map(v=>v*s),c=mesh.vert(P[i],e,m),k=rows[i].map(q=>mesh.vert(v(q),e,m));for(let j=0;j<J;j++){const g=cr(meno(v(k[j]),P[i]),meno(v(k[j+1]),P[i]));sc(g,e)>0?mesh.idx.push(c,k[j],k[j+1]):mesh.idx.push(c,k[j+1],k[j])}}
  return from
}
// dado: hexagon head with its washer. d: across the flats.
export function dado(mesh,p,dir,d,h,m,{rondella=true,gira:g=0}={}){
  const X=un(dir),t=abs(X[1])<.9?un(cr(X,[0,1,0])):un(cr(X,[1,0,0])),s=cr(X,t),R=d/2/cos(PI/6)
  if(rondella)tornio(mesh,p,X,[{p:[[d*.78,0],[d*.78,h*.12],[d*.72,h*.2]],m},{p:[[d*.72,h*.2],[d*.4,h*.2]],m}],{seg:14})
  const c=k=>{const q=PI/3*k+g;return [0,1,2].map(j=>t[j]*cos(q)+s[j]*sin(q))}
  for(let k=0;k<6;k++){
    const a=c(k),b=c(k+1),n=un(piu(a,b)),A=piu(p,a,R),B=piu(p,b,R),i=mesh.vert(A,n,m);mesh.vert(B,n,m);mesh.vert(piu(B,X,h*.86),n,m);mesh.vert(piu(A,X,h*.86),n,m);mesh.idx.push(i,i+1,i+2,i,i+2,i+3)
    const sp=un(piu(n,X,.8)),j=mesh.vert(piu(A,X,h*.86),sp,m);mesh.vert(piu(B,X,h*.86),sp,m);mesh.vert(piu(piu(p,b,R*.86),X,h),X,m);mesh.vert(piu(piu(p,a,R*.86),X,h),X,m);mesh.idx.push(j,j+1,j+2,j,j+2,j+3)
    const o=mesh.vert(piu(p,X,h),X,m);mesh.vert(piu(piu(p,a,R*.86),X,h),X,m);mesh.vert(piu(piu(p,b,R*.86),X,h),X,m);mesh.idx.push(o,o+1,o+2)
  }
}
// ---------------------------------------------------------------- letters
// Block capitals as on American road vehicles, strokes on a field 0..w by 0..1.
const L=.62;export const LETTERE={
  A:[L,[[0,0],[L/2,1],[L,0]],[[.13,.27],[L-.13,.27]]],B:[L,[[0,0],[0,1],[L-.02,1,.22],[L-.02,.53,.2],[0,.53]],[[0,.53],[L,.53,.24],[L,0,.24],[0,0]]],
  C:[L,[[L,.7],[L,1,.27],[0,1,.27],[0,0,.27],[L,0,.27],[L,.3]]],D:[L,[[0,0],[0,1],[L,1,.27],[L,0,.27],[0,0]]],E:[.52,[[.52,1],[0,1],[0,0],[.52,0]],[[0,.52],[.44,.52]]],
  F:[.52,[[.52,1],[0,1],[0,0]],[[0,.52],[.44,.52]]],G:[L,[[L,.7],[L,1,.27],[0,1,.27],[0,0,.27],[L,0,.27],[L,.46],[L*.55,.46]]],H:[L,[[0,0],[0,1]],[[L,0],[L,1]],[[0,.52],[L,.52]]],
  I:[.02,[[.01,0],[.01,1]]],J:[.5,[[.5,1],[.5,0,.25],[0,0,.25],[0,.28]]],K:[L,[[0,0],[0,1]],[[L,1],[.06,.42]],[[.24,.62],[L,0]]],L:[.52,[[0,1],[0,0],[.52,0]]],
  M:[.74,[[0,0],[0,1],[.37,.3],[.74,1],[.74,0]]],N:[L,[[0,0],[0,1],[L,0],[L,1]]],O:[L,[[L/2,1],[0,1,.27],[0,0,.27],[L,0,.27],[L,1,.27],[L/2,1]]],P:[L,[[0,0],[0,1],[L,1,.25],[L,.46,.25],[0,.46]]],
  R:[L,[[0,0],[0,1],[L,1,.25],[L,.48,.25],[0,.48]],[[L*.5,.48],[L,0]]],S:[L,[[L,.74],[L,1,.25],[0,1,.25],[0,.52,.24],[L,.52,.24],[L,0,.25],[0,0,.25],[0,.26]]],
  T:[L,[[0,1],[L,1]],[[L/2,1],[L/2,0]]],U:[L,[[0,1],[0,0,.27],[L,0,.27],[L,1]]],V:[L,[[0,1],[L/2,0],[L,1]]],W:[.86,[[0,1],[.21,0],[.43,.86],[.65,0],[.86,1]]],X:[L,[[0,0],[L,1]],[[0,1],[L,0]]],Y:[L,[[0,1],[L/2,.46],[L/2,0]],[[L,1],[L/2,.46]]],
  0:[L,[[L/2,1],[0,1,.27],[0,0,.27],[L,0,.27],[L,1,.27],[L/2,1]]],1:[.3,[[0,.78],[.24,1],[.24,0]]],2:[L,[[0,.72],[0,1,.27],[L,1,.27],[L,.56,.2],[0,.06],[0,0],[L,0]]],3:[L,[[0,.78],[0,1,.24],[L,1,.24],[L,.53,.2],[.2,.53]],[[.2,.53],[L,.53,.22],[L,0,.25],[0,0,.25],[0,.24]]],
  4:[L,[[L*.78,0],[L*.78,1],[0,.3],[L,.3]]],5:[L,[[L*.94,1],[.05,1],[0,.54],[L,.6,.25],[L,0,.27],[0,0,.27],[0,.2]]],6:[L,[[L,.76],[L,1,.27],[0,1,.27],[0,0,.27],[L,0,.27],[L,.58,.25],[0,.58,.2]]],7:[L,[[0,1],[L,1],[L*.32,0]]],
  8:[L,[[L/2,1],[0,1,.25],[0,.54,.2],[L,.54,.24],[L,0,.25],[0,0,.25],[0,.54,.24],[L,.54,.2],[L,1,.25],[L/2,1]]],9:[L,[[L,.42],[0,.42,.25],[0,1,.27],[L,1,.27],[L,0,.27],[0,0,.27],[0,.24]]],
  '-':[.36,[[0,.47],[.36,.47]]],'.':[.02,[[.01,0],[.01,.02]]],"'":[.02,[[.01,1],[.01,.78]]],' ':[.3]}
// scritta: text on the surface S, its middle at [u,v], h high. dir -1: reads against u.
// penna: width of a stroke, passoL: space between letters, largo: wider or narrower (in heights).
export function scritta(mesh,S,testo,[u,v],h,{m=2,penna=.17,passoL=.2,su=.0011,dir=1,fuori=[0,1,0],largo=1}={}){
  const w=[...testo].map(c=>(LETTERE[c]??LETTERE[' '])[0]*largo),tot=w.reduce((a,b)=>a+b,0)+testo.length*penna+(testo.length-1)*passoL,from=mesh.count,e=penna/2
  let x=-tot/2+e;const sg=segno(S,u,v,fuori),P=(a,b)=>{const f=telaio(S,u+dir*a*h,v+(max(0,min(1,b))-.5)*h,sg);return mesh.vert(piu(f.p,f.n,su),f.n,m)}
  ;[...testo].forEach((c,i)=>{
    for(const t of (LETTERE[c]??[]).slice(1)){
      const q=[[t[0][0],t[0][1]]];for(let k=1;k<t.length-1;k++){if(t[k][2])for(const o of angolo(t[k-1],t[k],t[k+1],t[k][2]))q.push(o.p);else q.push([t[k][0],t[k][1]])}q.push([t.at(-1)[0],t.at(-1)[1]])
      const Q=q.map(([a,b])=>[a*largo,lerp(e,1-e,b)]),n=Q.length,chiuso=hypot(q[0][0]-q[n-1][0],q[0][1]-q[n-1][1])<1e-6,R=[]
      for(let k=0;k<n;k++){
        const a=k?Q[k-1]:chiuso?Q[n-2]:null,b=k<n-1?Q[k+1]:chiuso?Q[1]:null,dd=(p,q)=>{const l=hypot(q[0]-p[0],q[1]-p[1])||1;return [(q[0]-p[0])/l,(q[1]-p[1])/l]},d1=a?dd(a,Q[k]):null,d2=b?dd(Q[k],b):null,A=d1??d2,B=d2??d1
        let nx=-(A[1]+B[1]),ny=A[0]+B[0];const l=hypot(nx,ny)||1;nx/=l;ny/=l
        let off=e/max(.45,nx*-A[1]+ny*A[0]),px=Q[k][0],py=Q[k][1]
        if(!chiuso&&(k===0||k===n-1)&&(q[k][1]<.001||q[k][1]>.999)&&abs(A[1])>.3){const g=(k?1:-1)*e/abs(A[1]);px+=A[0]*g;py+=A[1]*g;nx=-Math.sign(A[1]);ny=0;off=e/abs(A[1])} // cut level with the line
        R.push([P(x+px+nx*off,py+ny*off),P(x+px-nx*off,py-ny*off)])
      }
      for(let k=0;k<n-1;k++){const [a,b]=R[k],[d,g]=R[k+1];sg*dir>0?mesh.idx.push(a,b,g,a,g,d):mesh.idx.push(a,g,b,a,d,g)}
    }
    x+=w[i]+penna+passoL
  })
  return from
}
// The panels that come loose in a crash, as boxes [side,x0,x1,y0,y1,z0,z1,cx,cz] in the
// sense of zona() in src/scocca.js: which of them holds a point, -1 none.
export const pezzo=(zone,x,y,z)=>{for(let k=0;k<zone.length;k++){const [s,x0,x1,y0,y1,z0,z1,cx=0,cz=0]=zone[k],u=s?x*s:abs(x);if(u>x0&&u<x1+cx*max(0,min(1,(cz-z)/1.3))&&y>y0&&y<y1&&z>z0&&z<z1)return k}return -1}
// No edge longer than L across the border of such a panel: it must not pull a triangle
// of four metres along when it flies off. Both sides of an edge are cut at the same places.
export function spezza(mesh,zone,L=.2){
  const {pos,nor}=mesh,LL=L*L,di=[],chi=v=>di[v]??=pezzo(zone,pos[v*3],pos[v*3+1],pos[v*3+2]),l2=(a,b)=>chi(a)===chi(b)?0:(pos[a*3]-pos[b*3])**2+(pos[a*3+1]-pos[b*3+1])**2+(pos[a*3+2]-pos[b*3+2])**2
  for(let g=0;g<9;g++){
    const M=new Map(),out=[],I=mesh.idx,N=mesh.count;let tagli=0
    const meta=(a,b)=>{const k=min(a,b)*N+max(a,b);let v=M.get(k);if(v==null){v=mesh.vert([0,1,2].map(j=>(pos[a*3+j]+pos[b*3+j])/2),[0,1,2].map(j=>nor[a*3+j]+nor[b*3+j]),mesh.mat[a]);M.set(k,v)}return v}
    for(let t=0;t<I.length;t+=3){
      const a=I[t],b=I[t+1],c=I[t+2],x=l2(a,b)>LL,y=l2(b,c)>LL,z=l2(c,a)>LL,n=x+y+z
      if(!n){out.push(a,b,c);continue}
      tagli++
      if(n===3){const p=meta(a,b),q=meta(b,c),r=meta(c,a);out.push(a,p,r,p,b,q,r,q,c,p,q,r)}
      else if(n===1){const [p,q,r]=x?[a,b,c]:y?[b,c,a]:[c,a,b],m=meta(p,q);out.push(p,m,r,m,q,r)}
      else{const [p,q,r]=!x?[a,b,c]:!y?[b,c,a]:[c,a,b],u=meta(q,r),v=meta(r,p);out.push(v,u,r);l2(p,u)<l2(q,v)?out.push(p,q,u,p,u,v):out.push(p,q,v,q,u,v)} // (p-q stays whole)
    }
    mesh.idx=out;if(!tagli)break
  }
}
export const specchia=(m,da)=>{const a=m.count;mirrorFrom(m,da);for(let k=da;k<a;k++)m.occ[a+k-da]=m.occ[k]} // (what a corner knows of its own shadow goes along, see alone() in minuti.mjs)
export {Mesh}
