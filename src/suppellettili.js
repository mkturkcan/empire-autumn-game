// Real routes: street furniture. What the village, the post office and the power company put up along a street, each piece in its true size and
// built the way the real one is: cast, rolled, bolted down, repainted, leaning a little. STYLED: where things stand is not in the survey.
// Every piece is written into three meshes that add up: M from far and for the shadow, X near, Y close by. Nothing is taken away when a
// finer one comes, so what is finer lies round what is coarser. Pure: seed says how a thing looks, K.hash is the only chance there is.
import {L,C} from './real-casa.js'
import {riga,usura,css,SANS,SERIF,FAT,SLAB} from './sign-bottega.js'

const {sin,cos,hypot,max,min,floor,round,PI,abs,sqrt,atan2}=Math,TAU=PI*2
export const at=(F,u,o,y)=>[F.ox+F.tx*u+F.nx*o,y,F.oz+F.tz*u+F.nz*o]
// the frame moved to (u,o) and turned by a round the upright
export const gira=(F,u,o,a=0)=>{const p=at(F,u,o,0),c=cos(a),s=sin(a);return {ox:p[0],oz:p[2],tx:F.tx*c+F.nx*s,tz:F.tz*c+F.nz*s,nx:F.nx*c-F.tx*s,nz:F.nz*c-F.tz*s}}
const unit=v=>{const m=hypot(v[0],v[1],v[2])||1;return [v[0]/m,v[1]/m,v[2]/m]},croce=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],piu=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],mista=(a,b,k)=>[0,1,2].map(i=>a[i]+(b[i]-a[i])*k)
export const scegli=(l,h)=>l[min(l.length-1,floor(h*l.length))]

// ---- styles. SMALTO: enamelled metal with a gloss that chips and rusts; nudo: the same without paint. logoro 0..1: how worn, corner by corner
export const SM=C.SMALTO??C.TRIM
export const smalto=(K,col,o)=>({eta:K.hash((o?.seed||0)*.77+.3,5)<.67?.35:1.05,...K.sty(SM,col,{logoro:.12,...o})}),nudo=(K,col,o)=>K.sty(SM,col,{paint:C.SMALTO?1:0,logoro:.2,...o})
const ZINCO=[.42,.43,.435],GHISA=[.03,.031,.033],RUGGINE=[.16,.06,.025]
// one corner. (S.logoro travels where other codes keep the way up to the eave.)
const punta=(W,p,n,u,v,S)=>S.code===C.SIGN?W.vtx(p,n,u,v,S,0,0):W.vtx(p,n,u*(S.ku||1)+(S.du||0),v*(S.kv||1)+(S.dv||0),S,undefined,S.logoro!=null&&S.code===C.SMALTO?max(0,min(255,255*(S.logoro*(S.eta??1)+(S.nudi||0)+(S.basso?S.basso[2]*max(0,1-max(0,p[1]-S.basso[0])/S.basso[1]):0)))):undefined)

// ---- shapes
// a net of points P[j][i] with a normal at each: corners shared, the outside where the normals look. S: one style, one a row, or one a corner
export function manto(W,P,N,T,S){
  const m=P.length,n=P[0].length,i0=W.count;let s=0
  for(let j=0;j<m;j++){const Z=Array.isArray(S)?S[j]:S;for(let i=0;i<n;i++)punta(W,P[j][i],N[j][i],T[j][i][0],T[j][i][1],Array.isArray(Z)?Z[i]:Z)}
  for(let j=0;j+1<m;j++)for(let i=0;i+1<n;i++){
    const a=P[j][i],b=P[j][i+1],c=P[j+1][i],d=P[j+1][i+1],k=croce(piu(d,a,-1),piu(c,b,-1)),q=piu(piu(N[j][i],N[j+1][i+1]),piu(N[j][i+1],N[j+1][i]));s+=k[0]*q[0]+k[1]*q[1]+k[2]*q[2]}
  const same=(a,b)=>abs(a[0]-b[0])+abs(a[1]-b[1])+abs(a[2]-b[2])<1e-7
  for(let j=0;j+1<m;j++)for(let i=0;i+1<n;i++){const a=i0+j*n+i,b=a+1,c=a+n,d=c+1,A=!same(P[j][i],P[j][i+1]),B=!same(P[j+1][i],P[j+1][i+1])
    if(s>0){if(B)W.idx.push(a,d,c);if(A)W.idx.push(a,b,d)}else{if(B)W.idx.push(a,c,d);if(A)W.idx.push(a,d,b)}}
}
// flat faces of any number of corners (convex), one normal
export function piatto(W,pts,n,S,uv){const i0=W.count,k=pts.length;let s=0;for(let i=1;i+1<k;i++){const c=croce(piu(pts[i],pts[0],-1),piu(pts[i+1],pts[0],-1));s+=c[0]*n[0]+c[1]*n[1]+c[2]*n[2]}
  // (laid out by the side the face looks to)
  const h=abs(n[1])>.7?p=>[p[0],p[2]]:p=>[(p[0]*n[2]-p[2]*n[0])/(hypot(n[0],n[2])||1),p[1]]
  pts.forEach((p,i)=>{const t=uv?[uv[2*i],uv[2*i+1]]:h(p);punta(W,p,n,t[0]%64,t[1]%64,Array.isArray(S)?S[i]:S)});for(let i=1;i+1<k;i++)s>0?W.idx.push(i0,i0+i,i0+i+1):W.idx.push(i0,i0+i+1,i0+i)}
// two unit vectors square to d
const croci=(d,su)=>{let a=su||(abs(d[1])>.9?[1,0,0]:[0,1,0]);const p=unit(croce(a,d));return [p,croce(d,p)]}
// a turned piece on any axis d through c. prof: [[radius, way along d, style?],...]; where it bends gently the ring has one normal, an edge has two
export function giro(W,c,d,prof,n,S,{a0=0,a1=TAU,su,cr=0}={}){
  const [p,q]=croci(d,su),R=prof.filter((k,i)=>!i||hypot(k[0]-prof[i-1][0],k[1]-prof[i-1][1])>1e-5).map(k=>[k[0]?k[0]+cr:0,k[1]+(cr&&!k[0]?cr*.6:0),k[2]]),w=max(...R.map(k=>k[0])),Q=R.slice(1).map((k,i)=>{const r=k[0]-R[i][0],y=k[1]-R[i][1],m=hypot(r,y)||1;return [y/m,-r/m]})
  let P=[],N=[],T=[],Z=[],v=0;const giu=()=>{if(P.length>1)manto(W,P,N,T,Z);P=[];N=[];T=[];Z=[]}
  const ring=(j,k)=>{const [r,h,s]=R[j],a=[],b=[],t=[];for(let i=0;i<=n;i++){const g=a0+(a1-a0)*i/n,x=cos(g),y=sin(g),e=[0,1,2].map(m=>p[m]*x+q[m]*y);a.push([0,1,2].map(m=>c[m]+d[m]*h+e[m]*r));b.push(unit([0,1,2].map(m=>e[m]*k[0]+d[m]*k[1])));t.push([g*w,v])}P.push(a);N.push(b);T.push(t);Z.push(s||S)}
  for(let j=0;j<Q.length;j++){
    const k=Q[j],l=Q[j-1],m=Q[j+1],dolce=(a,b)=>b&&a[0]*b[0]+a[1]*b[1]>.55,h=(a,b)=>{const x=a[0]+b[0],y=a[1]+b[1],z=hypot(x,y);return [x/z,y/z]}
    if(!dolce(k,l)){giu();ring(j,k)}v+=hypot(R[j+1][0]-R[j][0],R[j+1][1]-R[j][1]);ring(j+1,dolce(k,m)?h(k,m):k)}
  giu()
}
export const SU=[0,1,0]
// upright, standing at u,o on the ground y
export const torre=(W,F,u,o,y,prof,n,S,opt)=>giro(W,at(F,u,o,y),SU,prof,n,S,opt)
// a pipe, rod or cable along points P; r one radius or one for each point; tappi: closed at its ends
export function tubo(W,P,r,n,S,{tappi=true,chiuso=false}={}){
  P=P.filter((p,i)=>!i||hypot(p[0]-P[i-1][0],p[1]-P[i-1][1],p[2]-P[i-1][2])>1e-5);const m=P.length;if(m<2)return
  const D=P.map((p,j)=>unit(piu(P[chiuso?(j+1)%m:min(m-1,j+1)],P[chiuso?(j+m-1)%m:max(0,j-1)],-1))),rr=j=>Array.isArray(r)?r[j]:r,A=[],B=[],U=[];let [p]=croci(D[0]),v=0
  const M_=chiuso?m+1:m
  for(let k=0;k<M_;k++){const j=k%m,d=D[j];p=unit(piu(p,d,-(p[0]*d[0]+p[1]*d[1]+p[2]*d[2])));const q=croce(d,p);if(k)v+=hypot(...piu(P[j],P[(k-1)%m],-1));const a=[],b=[],t=[];for(let i=0;i<=n;i++){const g=TAU*i/n,e=[0,1,2].map(x=>p[x]*cos(g)+q[x]*sin(g));a.push(piu(P[j],e,rr(j)));b.push(e);t.push([g*rr(0),v])}A.push(a);B.push(b);U.push(t)}
  manto(W,A,B,U,S)
  if(tappi&&!chiuso)for(const [j,s] of [[0,-1],[m-1,1]])piatto(W,A[j].slice(0,n),D[j].map(x=>x*s),S)
}
// a flat bar w wide along lat, h thick, bent along P
export function piattina(W,P,lat,w,h,S,{tappi=true}={}){
  const m=P.length,l=unit(lat),D=P.map((p,j)=>unit(piu(P[min(m-1,j+1)],P[max(0,j-1)],-1))),Q=D.map(d=>unit(croce(l,d))),v=[0];for(let j=1;j<m;j++)v.push(v[j-1]+hypot(...piu(P[j],P[j-1],-1)))
  const p=(j,s,t)=>piu(piu(P[j],l,s*w/2),Q[j],t*h/2),striscia=(a,b,n)=>manto(W,P.map((_,j)=>[p(j,...a),p(j,...b)]),P.map((_,j)=>[n(j),n(j)]),P.map((_,j)=>[[v[j],0],[v[j],hypot((a[0]-b[0])*w,(a[1]-b[1])*h)/2]]),S)
  striscia([-1,1],[1,1],j=>Q[j]);striscia([-1,-1],[1,-1],j=>Q[j].map(x=>-x));striscia([1,1],[1,-1],()=>l);striscia([-1,1],[-1,-1],()=>l.map(x=>-x))
  if(tappi)for(const [j,s] of [[0,-1],[m-1,1]])piatto(W,[p(j,-1,-1),p(j,1,-1),p(j,1,1),p(j,-1,1)],D[j].map(x=>x*s),S)
}
// a box with its edges taken off by b: every edge is a strip on which the light turns from one side into the next. facce as in K.box
export function cassa(W,F,u0,u1,o0,o1,y0,y1,S,b=.005,facce='fblrtd'){
  const E=[[u0,u1],[o0,o1],[y0,y1]],A=F.A,D=A?A.e:[[F.tx,0,F.tz],[F.nx,0,F.nz],[0,1,0]],pt=A?(a,c,d)=>[0,1,2].map(i=>A.c[i]+D[0][i]*a+D[1][i]*c+D[2][i]*d):(a,c,d)=>at(F,a,c,d),ha=(a,s)=>facce.includes('lrbfdt'[a*2+s]),lungo=[0,1,2].sort((a,c)=>E[c][1]-E[c][0]-E[a][1]+E[a][0])[0]
  b=min(b,...E.map(e=>(e[1]-e[0])*.49))
  // the corner (s0,s1,s2) of the box as it lies on side a
  const P=(a,s)=>{const v=[0,1,2].map(i=>E[i][s[i]]-(i===a||!ha(i,s[i])?0:(s[i]?1:-1)*b));return {p:pt(v[0],v[1],v[2]),v}},no=(a,s)=>D[a].map(x=>x*(s?1:-1)),uv=(a,v)=>{const [i,j]=[0,1,2].filter(i=>i!==a),g=i===lungo?[i,j]:[j,i];return [v[g[0]],v[g[1]]]}
  const net=(l,n,t)=>{manto(W,[[l[0].p,l[1].p],[l[2].p,l[3].p]],[[n[0],n[1]],[n[2],n[3]]],[[uv(t,l[0].v),uv(t,l[1].v)],[uv(t,l[2].v),uv(t,l[3].v)]],S)}
  for(let a=0;a<3;a++)for(let s=0;s<2;s++)if(ha(a,s)){const [i,j]=[0,1,2].filter(i=>i!==a),q=(x,y)=>{const t=[0,0,0];t[a]=s;t[i]=x;t[j]=y;return P(a,t)},n=no(a,s);net([q(0,0),q(1,0),q(0,1),q(1,1)],[n,n,n,n],a)}
  if(b<1e-4)return
  for(let a=0;a<3;a++)for(let c=a+1;c<3;c++){const e=3-a-c;for(let s=0;s<2;s++)for(let r=0;r<2;r++)if(ha(a,s)&&ha(c,r)){const q=(w,x)=>{const t=[0,0,0];t[a]=s;t[c]=r;t[e]=x;return P(w,t)};net([q(a,0),q(a,1),q(c,0),q(c,1)],[no(a,s),no(a,s),no(c,r),no(c,r)],a)}}
  for(let k=0;k<8;k++){const s=[k&1,k>>1&1,k>>2&1];if(ha(0,s[0])&&ha(1,s[1])&&ha(2,s[2])){const q=[0,1,2].map(a=>P(a,s)),n=[0,1,2].map(a=>no(a,s[a])),i0=W.count,g=croce(piu(q[1].p,q[0].p,-1),piu(q[2].p,q[0].p,-1)),z=g[0]*n[0][0]+g[1]*n[0][1]+g[2]*n[0][2]+g[0]*n[2][0]+g[1]*n[2][1]+g[2]*n[2][2]
    q.forEach((c,a)=>punta(W,c.p,n[a],...uv(a,c.v),S));z>0?W.idx.push(i0,i0+1,i0+2):W.idx.push(i0,i0+2,i0+1)}}
}
// ears off a simple polygon, as index triples
function orecchie(p){
  const n=p.length,I=[...p.keys()],A=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%n][1]-p[(i+1)%n][0]*a[1],0);if(A<0)I.reverse()
  const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),out=[]
  for(let g=0;I.length>3&&g<999;g++){let ok=false;for(let i=0;i<I.length;i++){const a=I[(i+I.length-1)%I.length],b=I[i],c=I[(i+1)%I.length];if(cr(p[a],p[b],p[c])<=1e-10)continue
    if(I.some(k=>k!==a&&k!==b&&k!==c&&cr(p[a],p[b],p[k])>-1e-12&&cr(p[b],p[c],p[k])>-1e-12&&cr(p[c],p[a],p[k])>-1e-12))continue
    out.push(a,b,c);I.splice(i,1);ok=true;break}if(!ok)break}
  if(I.length===3)out.push(...I);return out
}
// a plate cut to the outline p [[u,y],...] in the plane of F, from o0 to o1 thick, its rim rounded by b; lati: which of its faces, 'f' and 'b'
export function lastra(W,F,p,o0,o1,S,{b=0,lati='fb',u=0,y=0,vivo=.75}={}){
  const n=p.length,A=p.reduce((s,a,i)=>s+a[0]*p[(i+1)%n][1]-p[(i+1)%n][0]*a[1],0),g=A>0?1:-1,E=p.map((a,i)=>{const c=p[(i+1)%n],x=c[0]-a[0],z=c[1]-a[1],m=hypot(x,z)||1;return [z/m*g,-x/m*g]}),Q=p.map((_,i)=>{const a=E[(i+n-1)%n],c=E[i],x=a[0]+c[0],z=a[1]+c[1],m=hypot(x,z)||1;return [x/m,z/m,max(.45,m/2)]}),I=orecchie(p)
  const q=(i,k,o)=>at(F,u+p[i][0]-Q[i][0]*k/Q[i][2],o,y+p[i][1]-Q[i][1]*k/Q[i][2]),v3=([a,c],o=0)=>unit([F.tx*a+F.nx*o,c,F.tz*a+F.nz*o])
  for(const [l,o,s] of [['f',o1,1],['b',o0,-1]])if(lati.includes(l)){const i0=W.count,N=[F.nx*s,0,F.nz*s];for(let i=0;i<n;i++)punta(W,q(i,b,o),N,p[i][0],p[i][1],S);const dx=F.tx*F.nz-F.tz*F.nx>0?s:-s;for(let i=0;i<I.length;i+=3)dx>0?W.idx.push(i0+I[i],i0+I[i+1],i0+I[i+2]):W.idx.push(i0+I[i],i0+I[i+2],i0+I[i+1])}
  let w=0;for(let i=0;i<n;i++){const j=(i+1)%n,a=E[(i+n-1)%n],c=E[i],d=E[j],na=a[0]*c[0]+a[1]*c[1]>vivo?Q[i]:c,nb=c[0]*d[0]+c[1]*d[1]>vivo?Q[j]:c,m=hypot(p[j][0]-p[i][0],p[j][1]-p[i][1]),R=b?[[o1,b,1],[o1-b,0,0],[o0+b,0,0],[o0,b,-1]].filter(r=>r[2]===0||lati.includes(r[2]>0?'f':'b')):[[o1,0,0],[o0,0,0]]
    manto(W,R.map(([o,k])=>[q(i,k,o),q(j,k,o)]),R.map(r=>[v3(na,r[2]*1.6),v3(nb,r[2]*1.6)]),R.map(([o])=>[[w,o],[w+m,o]]),S);w+=m}
}
// a hexagon head with its washer, r across its corners, standing out by h along d
export function bullone(W,c,d,r,h,S,n=6,ros=true){const V={...S,nudi:.5};const [p,q]=croci(d),a=(i,k,z)=>[0,1,2].map(m=>c[m]+d[m]*z+(p[m]*cos(TAU*i/n)+q[m]*sin(TAU*i/n))*k)
  if(ros)giro(W,c,d,[[r*1.35,0],[r*1.35,max(.0032,h*.18)],[r*.9,max(.0032,h*.18)]],8,S)
  for(let i=0;i<n;i++){const e=TAU*(i+.5)/n,v=[0,1,2].map(m=>p[m]*cos(e)+q[m]*sin(e));piatto(W,[a(i,r,0),a(i+1,r,0),a(i+1,r,h),a(i,r,h)],v,[S,S,V,V])}
  piatto(W,[...Array.from({length:n},(_,i)=>a(i,r,h))],d,V)}
// a round head: rivets, carriage bolts
export const borchia=(W,c,d,r,h,S,n=7)=>giro(W,c,d,[[r,0],[r*.86,h*.55],[r*.45,h*.92],[0,h]],n,S)
// a chain or rope that hangs from a to b by sag; links as thick and thin
export function catena(W,a,b,sag,r,S,n=14,k=4){const P=[],R=[];for(let i=0;i<=n;i++){const t=i/n;P.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*sag*t*(1-t),a[2]+(b[2]-a[2])*t]);R.push(r*(i&1?1:.5))}tubo(W,P,R,k,S,{tappi:false})}
// a printed face on the plane of F, readable from its n side; r: the place in the atlas
export function stampa(W,F,u0,u1,o,y0,y1,r,S){if(!r)return;const Z=S||{code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0},[a,b]=F.tx*F.nz-F.tz*F.nx>0?[r[0],r[2]]:[r[2],r[0]];W.face([at(F,u0,o,y0),at(F,u1,o,y0),at(F,u1,o,y1),at(F,u0,o,y1)],[a,r[1]*32,b,r[1]*32,b,r[3]*32,a,r[3]*32],Z,[F.nx,0,F.nz],0,0)}
// Leaning: the same writer, but all that goes through it is pushed over by k per metre above y, toward the way (a,b) in F
export function pende(W,F,y,a,b){if(!W||!a&&!b)return W;const Q=Object.create(W),dx=F.tx*a+F.nx*b,dz=F.tz*a+F.nz*b;Q.vtx=(p,n,u,v,S,iy,iz)=>{const h=p[1]-y;return W.vtx([p[0]+dx*h,p[1],p[2]+dz*h],n,u,v,S,iy,iz)};return Q}
// Dirt washed against a foot: an uneven fillet, dark where it touches, pale where it runs out on the walk. r: a round foot, [a,b] the half sizes of a square one
export function sporco(W,K,F,u,o,r,y,seed=0,prato=0){
  const q=Array.isArray(r),B=q?[[1,.4],[1,1],[.4,1],[-.4,1],[-1,1],[-1,.4],[-1,-.4],[-1,-1],[-.4,-1],[.4,-1],[1,-1],[1,-.4]].map(([a,b])=>[a*r[0],b*r[1],abs(a)===1?a:0,abs(b)===1?b:0]):Array.from({length:14},(_,i)=>[cos(TAU*i/14)*r,sin(TAU*i/14)*r,cos(TAU*i/14),sin(TAU*i/14)]),n=B.length
  const H=(i,k)=>K.hash(seed*1.3+(i%n)*.71,k),ring=(d,z)=>Array.from({length:n+1},(_,i)=>{const [a,b,c,e]=B[i%n],m=hypot(c,e)||1,k=d(i);return at(F,u+a+c/m*k,o+b+e/m*k,y+z)}),N=Array.from({length:n+1},()=>SU),T=v=>Array.from({length:n+1},(_,i)=>[i*.05,v])
  manto(W,[ring(()=>-.003,.011),ring(i=>.006+.006*H(i,1),.0045),ring(i=>prato?.013+.024*H(i,2)**2:.011+.024*H(i,2)**2,.003)],[N,N,N],[T(0),T(.01),T(.04)],[K.sty(C.TRIM,prato?[.014,.012,.009]:[.05,.043,.034]),K.sty(C.TRIM,prato?[.026,.022,.014]:[.115,.1,.08]),K.sty(C.TRIM,prato?[.062,.055,.034]:[.25,.225,.185])])}
// leaves the wind has pushed together along l metres of an edge at o, lato: the side they lie on; the nearer the higher
export function mucchio(W,K,F,u,o,y,l,n,seed,lato=-1){for(let i=0;i<n;i++){const H=k=>K.hash(seed+i*2.9,k),t=H(1)**1.6;foglia(W,K,at(F,u+(H(2)-.5)*l,o+lato*(.012+.17*t),y+.006+.022*(1-t)*H(3)),seed+i*2.9,.034+.02*H(4),unit([.9*(H(5)-.5),1,.9*(H(6)-.5)]))}}
// both for a list of feet [u,o,r]; the leaves lie behind the first
export function posato(W,K,F,L_,y,seed,n=6,l,prato=0){for(const [i,[u,o,r]] of L_.entries())sporco(W,K,F,u,o,r,y,seed+i*3.1,prato);const [u,o,r]=L_[0],a=Array.isArray(r)?r:[r*.7,r*.92];if(n)mucchio(W,K,F,u,o-a[1],y,l||a[0]*2+.14,n,seed+11)}
// October: single leaves that the wind has laid on a thing, each a small bent card with lobes
const FOGLIE=[[.42,.23,.03],[.36,.1,.02],[.22,.1,.035],[.27,.18,.07],[.45,.3,.06],[.17,.05,.03]],LOBI=[[0,-.62],[.2,-.3],[.62,-.28],[.4,.02],[.58,.36],[.2,.3],[0,.78],[-.2,.3],[-.58,.36],[-.4,.02],[-.62,-.28],[-.2,-.3]],OVALE=[[0,-.62],[.24,-.3],[.33,.06],[.2,.46],[0,.76],[-.2,.46],[-.33,.06],[-.24,-.3]]
export function foglia(W,K,p,s,r=.045,n=SU,tinte=FOGLIE){const h=k=>K.hash(s,k),[a,b]=croci(n),g=h(1)*TAU,c=cos(g),z=sin(g),f=h(2)<.55?LOBI:OVALE,S=K.sty(C.LEAF,scegli(tinte,h(3)).map(v=>v*(.6+.45*h(4))),{seed:floor(h(7)*200)}),i0=W.count,e=.25+.5*h(5),q=(x,y)=>{const X=(x*c-y*z)*r,Y=(x*z+y*c)*r,u=(abs(x)*e*.5+y*y*.35*h(6))*r+.003;return [0,1,2].map(m=>p[m]+a[m]*X+b[m]*Y+n[m]*u)}
  punta(W,q(0,.05),n,0,0,S);for(const [x,y] of f){const t=x>0?-1:1;punta(W,q(x,y),unit(piu(n,a,t*e*.5*c)),x*r,y*r,S)}
  const m=f.length,t=croce(piu(q(...f[0]),q(0,.05),-1),piu(q(...f[1]),q(0,.05),-1)),d=t[0]*n[0]+t[1]*n[1]+t[2]*n[2]>0;for(let i=0;i<m;i++){const j=1+i,k=1+(i+1)%m;d?W.idx.push(i0,i0+j,i0+k):W.idx.push(i0,i0+k,i0+j)}}
// n of them on the rectangle u0..u1, o0..o1 at height y
export function foglie(W,K,F,u0,u1,o0,o1,y,n,s,r=.045){for(let i=0;i<n;i++){const h=k=>K.hash(s+i*3.7,k);foglia(W,K,at(F,u0+(u1-u0)*h(11),o0+(o1-o0)*h(12),y),s+i*3.7,r*(.75+.5*h(13)))}}

// a sheet of print from the caller's atlas (Atlante of real-luoghi.js); without one a thing goes without its letters
const foglio=(o,key,w,h,draw,ppm=220)=>o.atl?.put?.(key,w,h,draw,ppm)

// ---- a fire hydrant, 0.84 m high (33 1/2 inches), its big nozzle to the road (o+). Colours by district: red with white bonnet, yellow, all red; an
// older one with a taller hood. bandierina: the marker rod for the snow plough. M 44, X 560, Y 1900
const IDRANTI=[[[.36,.022,.016],[.62,.61,.57]],[[.58,.33,.012],[.62,.61,.57]],[[.36,.022,.016],[.36,.022,.016]],[[.58,.33,.012],[.03,.12,.32]],[[.3,.02,.016],[.42,.43,.42]]]
export function idrante({M,X,Y},K,F,u,o,y,{seed=0,col,cappello,bandierina=K.hash(seed,3)<.6}={}){
  const h=k=>K.hash(seed*1.31+.37,k),[c0,c1]=scegli(IDRANTI,h(1)),fuso=h(2)<.35,b=.024*(h(4)-.5),l=.03*(h(5)-.5);M=pende(M,F,y,b,l);X=pende(X,F,y,b,l);Y=pende(Y,F,y,b,l)
  const S=smalto(K,(col||c0).map(v=>v*(.8+.35*h(6))),{g:y,seed:floor(h(7)*200),logoro:.2}),B={...S,col:cappello||col||c1},piede={...S,logoro:.3,basso:[y,.13,.24]},orlo={...S,logoro:.36},hB=fuso?.05:0
  if(M){torre(M,F,u,o,y,[[.075,-.05],[.075,.53]],6,S);torre(M,F,u,o,y,[[.09,.57],[.04,.69+hB],[0,.71+hB]],6,B)}
  const corpo=[[.152,-.06,piede],[.152,.026,piede],[.15,.03,orlo],[.15,.052,orlo],[.146,.056,piede],[.1,.062,piede],[.092,.082,piede],[.092,.3],[.099,.345],[.112,.375],[.117,.43],[.112,.485],[.1,.51],[.1,.522],[.139,.527,orlo],[.141,.531,orlo],[.141,.552,orlo],[.139,.556]]
  const testa=[[.137,.557],[.14,.561],[.14,.581,{...B,logoro:.4}],[.136,.585],[.112,.588],[.108,.615],[.1,.65+hB*.6],[.078,.69+hB],[.055,.715+hB],[.046,.722+hB],[.044,.738+hB],[.056,.741+hB],[.057,.757+hB],[.048,.768+hB],[.024,.774+hB],[0,.775+hB]]
  const ug=[[0,.46-.03,.083,.075],[1,.43,.062,.07],[-1,.43,.062,.07]] // pumper nozzle to the road, two hose nozzles aside
  for(const [W,n,cr,fino] of [[X,10,0,0],[Y,20,.0032,1]])if(W){
    torre(W,F,u,o,y,fino?corpo:corpo.filter((_,i)=>![2,4,5,8,14,17].includes(i)),n,S,{cr});torre(W,F,u,o,y,fino?testa:testa.filter((_,i)=>![1,3,6,9,12].includes(i)),n,B,{cr})
    for(const [s,q,r,z] of ug){const d=s?[F.tx*s,0,F.tz*s]:[F.nx,0,F.nz],c=at(F,u,o,y+q),e=s?.1:.105,k=fino?14:8
      giro(W,piu(c,d,e-.03),d,[[r*.86,0,S],[r*.86,.045,S],[r*.98,.047,orlo],[r*.98,.058,S]],k,S,{cr})
      giro(W,piu(c,d,e+.03),d,fino?[[r*1.02,0],[r*1.05,.004],[r*1.05,.03],[r*.98,.037],[r*.55,.047],[r*.5,.0475],[0,.0475]]:[[r*1.05,0],[r*1.05,.033],[r*.5,.047],[0,.047]],k,B,{cr})
      if(fino){for(let i=0;i<4;i++){const g=TAU*(i+.5)/4,[p,t]=croci(d);const v=[0,1,2].map(m=>p[m]*cos(g)+t[m]*sin(g));tubo(W,[piu(piu(c,d,e+.034),v,r*1.02),piu(piu(c,d,e+.06),v,r*1.02)],.007,5,{...B,logoro:.2})} // lugs for the spanner
        bullone(W,piu(c,d,e+.077),d,.0215,.032,{...B,logoro:.15},5,false)
        const a=at(F,u+(s?s*.085:.075),o+(s?.055:.085),y+q-.1),z=piu(piu(c,d,e+.05),[0,-1,0],r*1.05);catena(W,a,z,.035,.0046,{...S,col:RUGGINE,logoro:.8},10,3)}}
    if(fino){const V=at(F,u,o,y),T=h(8)*TAU
      for(let i=0;i<8;i++){const g=T+TAU*i/8,e=(r,q)=>at(F,u+cos(g)*r,o+sin(g)*r,y+q),D={...B,logoro:.12};bullone(W,e(.125,.583),SU,.0125,.012,D,6,false);bullone(W,e(.125,.529),[0,-1,0],.0125,.011,D,6,false);if(i%2)bullone(W,e(.131,.057),SU,.0125,.012,{...S,logoro:.5},6,false)}
      bullone(W,[V[0],y+.773+hB,V[2]],SU,.021,.034,{...B,logoro:.15},5,false)
      // cast letters on the barrel are no more than ridges from two steps off
      for(let i=0;i<5;i++)cassa(W,gira(F,u+(i-2)*.016,o+.0905+(i===2?.0012:0),(2-i)*.17),-.0045,.0045,0,.0035,y+.2,y+.216,S,.0015,'flrtd')
      foglie(W,K,F,u-.3,u+.3,o-.28,o+.25,y+.004,3,seed+3,.05);posato(W,K,F,[[u,o,.152]],y,seed,6)
      if(bandierina){const q=at(F,u-.139,o-.05,0),z=(v,t)=>[q[0]+F.tx*t,y+v,q[2]+F.tz*t],pz=.05*(h(9)-.5)
        tubo(W,[z(.5,0),z(.56,0)],.009,6,nudo(K,ZINCO));tubo(W,[z(.56,0),z(1,pz*.4),z(1.46,pz)],[.0045,.0038,.003],5,K.sty(C.TRIM,[.62,.6,.55]))
        for(let i=0;i<5;i++)tubo(W,[z(.78+i*.14,pz*(.2+i*.18)),z(.85+i*.14,pz*(.25+i*.18))],.0078,5,K.sty(C.TRIM,[.45,.03,.02]))
        const P=[],N=[],T_=[];for(let j=0;j<2;j++){P.push([]);N.push([]);T_.push([]);for(let i=0;i<4;i++){const w=.012*sin(i*1.7+seed);P[j].push(piu(z(1.33+.12*j,pz+.003+.052*i),[F.nx,0,F.nz],w));N[j].push(unit([F.nx+F.tx*.3*cos(i*1.7+seed),0,F.nz+F.tz*.3*cos(i*1.7+seed)]));T_[j].push([i*.05,j*.12])}}
        const R=K.sty(C.TRIM,[.62,.16,.02]);manto(W,P,N,T_,R);manto(W,P,N.map(r=>r.map(v=>v.map(x=>-x))),T_,R)}}
  }
}

// ---- the blue collection box of the Postal Service: 1.29 m high, .53 wide, .61 deep, on four feet that are bolted to the walk; the pull-down
// door toward the road (o+). M 24, X 330, Y 1500
const POSTA=[.05,.064,.022] // (olive green, as such boxes were until 1955: no agency's blue, no eagle)
const latoPosta=(g,W,H)=>{g.fillStyle=css(POSTA.map(v=>v*1.12));g.fillRect(0,0,W,H);riga(g,'MAIL',SANS,W/2,H*.52,W*.84,H*.56,'#ded8bf');usura(g,W,H,.7,11)}
const orariPosta=(g,W,H)=>{g.fillStyle='#e9e6da';g.fillRect(0,0,W,H);g.fillStyle='#333b1f';g.fillRect(0,0,W,H*.2);riga(g,'MAIL',SANS,W/2,H*.1,W*.8,H*.15,'#efe9d2');riga(g,'Collection Times',SANS,W/2,H*.28,W*.8,H*.09,'#1a1a1a')
  for(let i=0;i<3;i++){const y=H*(.4+i*.12);g.strokeStyle='#8a8d90';g.lineWidth=max(1,H*.006);g.strokeRect(W*.08,y-H*.05,W*.84,H*.1);riga(g,['Mon–Fri','Saturday','Sun/Holiday'][i],SANS,W*.12,y,W*.36,H*.065,'#222','left');riga(g,['4:15 PM','11:30 AM','—'][i],SANS,W*.88,y,W*.34,H*.065,'#222','right')}
  for(let i=0;i<3;i++){g.fillStyle='rgba(30,30,30,.55)';g.fillRect(W*.1,H*(.78+i*.045),W*(.78-.12*i),H*.014)}usura(g,W,H,.6,4)}
export function cassettaPosta({M,X,Y},K,F,u,o,y,{seed=0,atl,g=y}={}){
  const h=k=>K.hash(seed*1.7+2.1,k),pe=.012*(h(1)-.5),F0=F;F=gira(F,u,o,.05*(h(2)-.5));M=pende(M,F0,y,pe,0);X=pende(X,F0,y,pe,0);Y=pende(Y,F0,y,pe,0)
  const S=smalto(K,POSTA.map((v,i)=>v*(1+.25*h(3))+.004*i*h(4)),{g,seed:floor(h(5)*200),logoro:.1}),giu={...S,logoro:.2,basso:[y,.13,.34]},V={...S,logoro:.17,basso:[y+.24,.3,.14]},nero=K.sty(C.DARK,[.01,.012,.016]),fe=nudo(K,ZINCO,{seed:9})
  // the outline from the side: straight up to the shoulder, half a barrel over it
  const w=.25,d=.29,y0=.13,ys=.985,arco=(r,n)=>Array.from({length:n+1},(_,i)=>{const a=PI*i/n;return [cos(a)*r,ys+sin(a)*r]}),lato=r=>[[r,y0],...arco(r,r>.28&&Y?14:14),[-r,y0]]
  if(M){scatola(M,F,-.235,.235,-.27,.27,y+.14,y+ys,S,'fblr');scatola(M,F,-.235,.235,-.19,.19,y+ys,y+ys+.2,S,'fblrt')}
  if(X){
    const p=lato(d),G={ox:F.ox,oz:F.oz,tx:F.nx,tz:F.nz,nx:F.tx,nz:F.tz} // (its plane: o to the right, y up, u out)
    lastra(X,G,p,-w,w,S,{b:.012,vivo:.8,y})
    for(const a of [-1,1])for(const b of [-1,1]){const e=at(F,a*(w-.03),b*(d-.04),0),R={ox:e[0],oz:e[2],tx:F.tx,tz:F.tz,nx:F.nx,nz:F.nz};scatola(X,R,a>0?.022:-.028,a>0?.028:-.022,-.03,.03,y-.02,y+.18,giu,'fblr');scatola(X,R,-.03,.03,b>0?.024:-.03,b>0?.03:-.024,y-.02,y+.18,giu,'fblr');scatola(X,R,min(0,a*.075),max(0,a*.075),-.034,.034,y-.02,y+.008,giu,'fblrt')}
    // the pull-down door over the shoulder and the big door for the carrier below it
    const po=Array.from({length:6},(_,i)=>{const a=-.05+.86*i/5;return at(F,0,cos(a)*(d+.012),y+ys+sin(a)*(d+.012))});piattina(X,po,[F.tx,0,F.tz],.4,.02,V)
    scatola(X,F,-.2,.2,d,d+.014,y+.25,y+.82,V,'flrtd');stampa(X,F,-.11,.11,d+.0265,y+.47,y+.79,foglio({atl},'posta-orari',.22,.32,orariPosta,420))
    const r=foglio({atl},'posta-lato',.42,.36,latoPosta,300);for(const s of [-1,1]){const L_={ox:F.ox+F.tx*(w+.012)*s,oz:F.oz+F.tz*(w+.012)*s,tx:-F.nx*s,tz:-F.nz*s,nx:F.tx*s,nz:F.tz*s};stampa(X,L_,-.21,.21,-.002,y+.52,y+.88,r)}stampa(X,gira(F,0,0,PI),-.21,.21,d+.0115,y+.52,y+.88,r)
  }
  if(Y){
    // the sheet is folded over at both sides: a bead that catches the light all the way round
    for(const s of [-1,1])tubo(Y,lato(d+.002).map(([a,b])=>at(F,s*(w-.001),a,y+b)),.0095,7,V,{tappi:false})
    // the handle of the drop door, its dark gap, the hinge below it
    const m=-.02,q=(a,r)=>at(F,0,cos(a)*(d+r),y+ys+sin(a)*(d+r)),T_=[F.tx,0,F.tz]
    for(const a of [-.07,.83])piattina(Y,[q(a-.012,.0145),q(a+.012,.0145)],T_,.41,.012,nero)
    tubo(Y,[[-.15,.7,.022],[-.15,.7,.058],[-.12,.7,.066],[.12,.7,.066],[.15,.7,.058],[.15,.7,.022]].map(([a,g,r])=>piu(q(g,r),T_,a)),.0085,8,{...fe,logoro:.35})
    tubo(Y,[piu(q(-.085,.021),T_,-.19),piu(q(-.085,.021),T_,.19)],.0075,7,V);for(const e of [-.17,-.06,.06,.17])borchia(Y,piu(q(.1,.0225),T_,e),unit([F.nx*cos(.1),sin(.1),F.nz*cos(.1)]),.007,.0045,V)
    // the carrier's door: folded edge, three hinges, a lock under its flap
    cassa(Y,F,-.206,.206,d+.004,d+.0205,y+.244,y+.826,V,.006,'flrtd');scatola(Y,F,-.216,.216,d,d+.0035,y+.234,y+.836,nero,'f');stampa(Y,F,-.11,.11,d+.0245,y+.47,y+.79,foglio({atl},'posta-orari',.22,.32,orariPosta,420))
    for(const e of [.32,.54,.76])tubo(Y,[at(F,-.213,d+.016,y+e-.035),at(F,-.213,d+.016,y+e+.035)],.0085,7,V)
    giro(Y,at(F,.165,d+.02,y+.55),[F.nx,0,F.nz],[[.021,0],[.021,.006],[.017,.009],[0,.0095]],12,fe);cassa(Y,F,.152,.178,d+.029,d+.034,y+.535,y+.58,V,.003,'flrtd');bullone(Y,at(F,.165,d+.033,y+.572),[F.nx,0,F.nz],.006,.004,fe,6,false)
    for(const a of [-1,1])for(const b of [-1,1]){const e=at(F,a*(w+.015),b*(d-.04),y+.008);bullone(Y,e,SU,.012,.012,{...fe,logoro:.75})
      for(const z of [.145,.165])borchia(Y,at(F,a*(w+.0005),b*(d-.04)+.014*(z>.15?1:-1),y+z),[F.tx*a,0,F.tz*a],.0065,.005,V)}
    // grout under the feet, wet leaves on its shoulder and in the lee of it
    foglie(Y,K,F,-.24,.24,-.12,.12,y+ys+d+.001-.03*0,h(6)<.6?1:0,seed+5,.045);foglie(Y,K,F,-.42,.42,-.5,.5,y+.004,3,seed+9,.05);posato(Y,K,F,[-1,1].flatMap(b=>[-1,1].map(a=>[a*(w+.0075),b*(d-.04),[.0375,.034]])),y,seed,5,.3)
    if(h(7)<.5){const r=foglio({atl},'adesivo'+floor(h(8)*3),.09,.09,[(g,W,H)=>{g.fillStyle='#d9d5c6';g.beginPath();g.ellipse(W/2,H/2,W*.48,H*.36,0,0,7);g.fill();riga(g,'PEAKS',FAT,W/2,H*.5,W*.7,H*.3,'#1f3b2a')},(g,W,H)=>{g.fillStyle='#e6e2d8';g.fillRect(0,0,W,H);g.fillStyle='rgba(120,110,95,.6)';g.fillRect(W*.5,0,W*.5,H*.6);riga(g,'YARD SALE',SANS,W*.4,H*.3,W*.7,H*.2,'#b22')},(g,W,H)=>{g.fillStyle='#2b4f86';g.beginPath();g.arc(W/2,H/2,W*.47,0,7);g.fill();g.fillStyle='#e8e4d4';for(let k=0;k<3;k++){g.beginPath();g.moveTo(W*.5,H*(.16+.17*k));g.lineTo(W*(.36-.05*k),H*(.42+.17*k));g.lineTo(W*(.64+.05*k),H*(.42+.17*k));g.fill()}g.fillRect(W*.46,H*.74,W*.08,H*.12)}][floor(h(8)*3)],520);const L_={ox:F.ox+F.tx*(w+.0155),oz:F.oz+F.tz*(w+.0155),tx:-F.nx,tz:-F.nz,nx:F.tx,nz:F.tz};stampa(Y,L_,.08,.17,0,y+.28,y+.37,r)}
  }
}

// ---- more shapes
// a smooth line through the points P, n steps between two of them
export const curva=(P,n=4)=>{const o=[],m=P.length;for(let i=0;i<m-1;i++){const a=P[max(0,i-1)],b=P[i],c=P[i+1],d=P[min(m-1,i+2)];for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;o.push(b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3)))}}o.push(P[m-1]);return o}
// plain box, with the wear at its corners as all shapes of this file (K.box would write the way up to the eave there: all rust)
export const scatola=(W,F,u0,u1,o0,o1,y0,y1,S,f='fblrtd')=>cassa(W,F,u0,u1,o0,o1,y0,y1,S,0,f)
// a bar or board from p to q, w across, h thick, its broad face to n
export function asse(W,p,q,n,w,h,S,b=.003,facce='fblrtd'){const d=piu(q,p,-1),L_=hypot(...d),e0=unit(d),e2=unit(piu(n,e0,-(n[0]*e0[0]+n[1]*e0[1]+n[2]*e0[2]))),e1=croce(e2,e0);cassa(W,{A:{c:p,e:[e0,e1,e2]}},0,L_,-w/2,w/2,-h/2,h/2,S,b,facce)}
// a cloth or sheet over u0..u1, y0..y1 of F, standing out by z(a,b), a and b 0..1; r: its print, or S its style. Both sides are drawn, r2 is on the back
export function telo(W,F,u0,u1,y0,y1,z,n,m,r,S,r2=r,lati='fb'){r2=r2||r
  const e=1e-3,q=(a,b)=>at(F,u0+(u1-u0)*a,z(a,b),y0+(y1-y0)*b),P=[],N=[],T=[],T2=[],dr=F.tx*F.nz-F.tz*F.nx>0
  for(let j=0;j<=m;j++){const p=[],k=[],t=[],t2=[];for(let i=0;i<=n;i++){const a=i/n,b=j/m;p.push(q(a,b));let g=unit(croce(piu(q(a+e,b),q(a-e,b),-1),piu(q(a,b+e),q(a,b-e),-1)));if(g[0]*F.nx+g[2]*F.nz<0)g=g.map(v=>-v);k.push(g)
    const uv=(R,s)=>R?[s?R[0]+(R[2]-R[0])*a:R[2]+(R[0]-R[2])*a,(R[1]+(R[3]-R[1])*b)*32]:[(u1-u0)*a,(y1-y0)*b];t.push(uv(r,dr));t2.push(uv(r2,!dr))}P.push(p);N.push(k);T.push(t);T2.push(t2)}
  const Z=r?{code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0}:S;if(lati.includes('f'))manto(W,P,N,T,Z);if(lati.includes('b'))manto(W,P.map((p,j)=>p.map((v,i)=>piu(v,N[j][i],-.0015))),N.map(k=>k.map(v=>v.map(x=>-x))),T2,Z)
}
// ---- what grows in pots
// painted things pale (stinto in real-casa.js takes a third of the strength out of a colour): what grows gets it beforehand
export const vivo=c=>{const l=.3*c[0]+.55*c[1]+.15*c[2];return c.map(v=>max(.003,l+(v-l)*1.5))}
export const VERDE=[[.05,.085,.022],[.035,.07,.02],[.075,.1,.025],[.1,.085,.02]],MUMS=[[.33,.03,.02],[.66,.41,.04],[.3,.07,.2],[.5,.155,.026],[.62,.57,.47]]
// a small folded leaf from p along d, l long: four faces, seen from both sides
export function fogliolina(W,p,d,n,l,w,S){const e=unit(d),s=unit(croce(n,e)),k=unit(croce(e,s)),a=p,b=piu(p,e,l),m=piu(p,e,l*.45);for(const g of [-1,1]){const c=piu(piu(m,s,g*w/2),k,w*.22),v=unit(piu(k,s,-g*.45));for(const f of [1,-1]){const i0=W.count,z=v.map(x=>x*f);punta(W,a,z,0,0,S);punta(W,b,z,l,0,S);punta(W,c,z,l/2,w/2,S);const t=croce(piu(b,a,-1),piu(c,a,-1));t[0]*z[0]+t[1]*z[1]+t[2]*z[2]>0?W.idx.push(i0,i0+1,i0+2):W.idx.push(i0,i0+2,i0+1)}}}
// a potted chrysanthemum in full bloom, p its foot: C.MUM lays the heads edge to edge on the dome its uv unrolls; close by single heads and leaves stand out of it
export function cuscino({M,X,Y},K,p,r,h,col,seed=0,{n=floor(24+800*r*r),col2=col,capo=.021,giu=0}={}){
  const H=(i,k)=>K.hash(seed*1.91+i*.613+3,k),S=K.sty(C.MUM,col,{seed:floor(H(0,1)*190)}),f0=H(0,20)*TAU,f1=H(0,21)*TAU,
    g=(a,t,z=1)=>{const s=sin(t),c=cos(t),e=(1+.075*sin(2*a+f0)+.055*sin(3*a+f1)+.04*sin(5*a+f0*2.3))*z,v=1+(.08*sin(2*a+f1*1.7)+.06*sin(3*a+f0*1.3))*min(1,s*1.5);return [p[0]+cos(a)*s*r*e,p[1]+h*(c>0?.38+.62*c**.72*v*z:.38+1.05*c),p[2]+sin(a)*s*r*e]},
    no=(a,t)=>{if(t<.06)return SU;const v=unit(croce(piu(g(a+.12,t),g(a-.12,t),-1),piu(g(a,t+.1),g(a,t-.05),-1))),o=v[0]*cos(a)*sin(t)+v[1]*(cos(t)+.15)+v[2]*sin(a)*sin(t);return o<0?v.map(x=>-x):v},
    // (the pattern of the heads is laid flat over the top and wound round the flank: unrolled in one piece it was drawn out to twice the length there)
    dome=(W,ts,lo,z,fl)=>manto(W,ts.map(t=>Array.from({length:lo+1},(_,i)=>g(TAU*(i%lo)/lo+t*.4,t,z))),ts.map(t=>Array.from({length:lo+1},(_,i)=>no(TAU*(i%lo)/lo+t*.4,t))),ts.map(t=>Array.from({length:lo+1},(_,i)=>{const a=TAU*i/lo+t*.4;return fl?[a*r,g(a,t)[1]-p[1]]:[cos(a)*r*t,sin(a)*r*t]})),S)
  if(M)dome(M,[0,1.05,1.98],6,.87)
  if(X){dome(X,[0,.62,1.12],10,1);dome(X,[1.12,1.55,1.98],10,1,1);for(let i=0;i<9;i++){const a=TAU*(i+H(i,30))/9,t=.85+.95*H(i,31),v=no(a,t);fogliolina(X,g(a,t,.97),unit([v[0]+.7*(H(i,32)-.5),v[1]*.6+.15,v[2]+.7*(H(i,33)-.5)]),SU,.05+.03*H(i,34),.032,K.sty(C.TRIM,scegli(VERDE,H(i,35))))}}
  if(!Y)return
  const tono=(c,k)=>{c=vivo(c);return [c.map((v,i)=>v*k*.45+[.035,.02,.001][i]),c.map(v=>v*k*.76),c.map(v=>v*k*.3)].map(v=>K.sty(C.TRIM,v))},A=[.68,.8,.92,1,1.1,1.22].map(k=>tono(col,k)),B=[.68,.8,.92,1,1.1,1.22].map(k=>tono(col2,k)),secco=tono([.2,.115,.05],.9),mix=i=>H(i,40)<.32?B:A
  for(let i=0;i<n;i++){const t=Math.acos(1-(i+.5)/n*(1-cos(1.76)))+.12*(H(i,4)-.5),a=i*2.39996+f0+.4*(H(i,5)-.5),v=no(a,max(.07,t)),via=H(i,6)<.07,k=[.55*(H(i,7)-.5),.3*(H(i,8)-.5),.55*(H(i,9)-.5)],q=piu(g(a,max(.07,t)),v,.004+.012*H(i,10));capolino(Y,q,unit(piu(via?piu(v,SU,-.5):v,k)),capo*(via?.72:.72+.46*H(i,11)),H(i,12)<.5?6:7,via?.7:.3+.25*H(i,13),via?secco:mix(i)[floor(H(i,14)*6)],H(i,15)*6)}
  for(let i=0;i<floor(n*.1);i++){const a=TAU*H(i,16),t=.3+1.3*H(i,17),v=no(a,t);giro(Y,piu(g(a,t),v,.012),unit(piu(v,SU,.3)),[[.0062,0],[.0052,.008],[0,.0115]],5,K.sty(C.TRIM,H(i,18)<.4?[.07,.1,.03]:col.map(x=>x*.6)))}
  for(let i=0;i<floor(12+n*.16);i++){const a=i*2.39996+1,t=.25+1.35*sqrt(H(i,19)),v=no(a,t);fogliolina(Y,piu(g(a,t),v,.002),unit([v[0]+1.1*(H(i,22)-.5),v[1]+.5*(H(i,23)-.5),v[2]+1.1*(H(i,24)-.5)]),unit(piu(v,SU,.6)),.032+.016*H(i,25),.02,K.sty(C.TRIM,scegli(VERDE,H(i,26)).map(x=>x*(.7+.7*H(i,27)))))}
  for(let i=0;i<13;i++){const a=TAU*(i+H(i,28))/13,e=[cos(a),-.3-.5*H(i,29),sin(a)];fogliolina(Y,g(a,1.62+.2*H(i,36),.98),e,SU,.04+.024*H(i,37),.024,K.sty(C.TRIM,scegli(VERDE,H(i,38))))}
  // what grows out over the rim of a basket and hangs
  for(let i=0;i<giu;i++){const a=TAU*(i+.7*H(i,50))/giu,c=cos(a),s=sin(a),l=.1+.2*H(i,51)**1.4,q0=g(a,1.3),P=[0,.3,.65,1].map(t=>[q0[0]+c*.055*sin(min(1,t*1.6)*1.57)-s*.03*(H(i,52)-.5)*t*2,q0[1]+.012*sin(t*3)-l*t**1.5,q0[2]+s*.055*sin(min(1,t*1.6)*1.57)+c*.03*(H(i,52)-.5)*t*2]);tubo(Y,P,.0024,3,K.sty(C.TRIM,[.06,.075,.025]),{tappi:false})
    for(let j=1;j<4;j++){const d=unit([c+.8*(H(i*7+j,53)-.5),-.1+.5*(H(i*7+j,54)-.5),s+.8*(H(i*7+j,55)-.5)]);capolino(Y,piu(P[j],d,.012),d,capo*(.6+.4*H(i*7+j,56)),5,.4,mix(i*3+j)[floor(H(i*7+j,57)*6)],j);for(const z of [-1,1])fogliolina(Y,mista(P[j-1],P[j],.6),unit([c*.5-s*z,-.55,s*.5+c*z]),unit([c,.4,s]),.03+.014*H(i*7+j,58),.019,K.sty(C.TRIM,scegli(VERDE,H(i*7+j,59))))}}
}
// one flower head: petals as notches in its edge, dark between them; T: colours of middle, tips and gaps
function capolino(W,c,n,r,m,z,T,g0){const [a,b]=croci(n),i0=W.count,q=[];punta(W,piu(c,n,r*.3),n,0,0,T[0]);for(let i=0;i<2*m;i++){const e=TAU*i/(2*m)+g0,k=i&1?.79:1,x=cos(e)*k,y=sin(e)*k,v=[0,1,2].map(j=>a[j]*x+b[j]*y),p=piu(piu(c,v,r),n,i&1?r*.04:-r*z);q.push(p);punta(W,p,unit(piu(n,v,.75)),x*r,y*r,T[i&1?2:1])}
  const t=croce(piu(q[0],c,-1),piu(q[1],c,-1)),d=t[0]*n[0]+t[1]*n[1]+t[2]*n[2]>0;for(let i=0;i<2*m;i++){const j=i0+1+i,k=i0+1+(i+1)%(2*m);d?W.idx.push(i0,j,k):W.idx.push(i0,k,j)}}
// a runner of ivy or sweet potato vine that hangs from p over an edge, outward along d
export function viticcio(W,K,p,d,l,seed,col=scegli(VERDE,K.hash(seed,61))){const H=k=>K.hash(seed*2.3+7,k),n=6,s=croce(d,SU),P=[];for(let i=0;i<=n;i++){const t=i/n;P.push(piu(piu(p,d,.05*sin(min(1,t*2.5)*1.57)+.02*sin(t*5+seed)),s,.035*sin(t*4+seed)).map((v,k)=>k===1?v+.02*sin(min(1,t*3)*3.14)-l*t*t*.35-l*.65*t:v))}
  tubo(W,P,.0022,3,K.sty(C.TRIM,[.07,.06,.03]),{tappi:false});for(let i=1;i<=n;i++)for(const g of i<n?[-1,1]:[0]){const e=unit([d[0]*.5+s[0]*g,-.75,d[2]*.5+s[2]*g]);fogliolina(W,P[i],e,unit([d[0],.35,d[2]]),.034+.02*H(i+g),.031+.01*H(i),K.sty(C.TRIM,col.map(v=>v*(.75+.6*H(i*3+g)))))}}
// a tuft of fountain grass, autumn coloured
export function nastro(W,P,lat,w,S){const m=P.length,l=unit(lat),D=P.map((p,j)=>unit(piu(P[min(m-1,j+1)],P[max(0,j-1)],-1))),e=j=>w/2*(1-(j/(m-1))**2*.85);for(const s of [1,-1])manto(W,P.map((p,j)=>[piu(p,l,-e(j)),piu(p,l,e(j))]),D.map(d=>{const n=unit(croce(l,d)).map(v=>v*s);return [n,n]}),P.map((_,j)=>[[0,j*.1],[w,j*.1]]),S)}
export function ciuffo(W,K,p,r,h,n,seed,col=[.2,.13,.06],spighe=.35){for(let i=0;i<n;i++){const H=k=>K.hash(seed+i*1.37,k),a=TAU*H(1),e=r*(.3+.7*H(2)),t=h*(.65+.35*H(3)),c=cos(a),s=sin(a),q=k=>[p[0]+c*e*k*k,p[1]+t*(k-.3*k*k*H(4)),p[2]+s*e*k*k],S=K.sty(C.TRIM,col.map(v=>v*(.6+.8*H(5))));nastro(W,[q(0),q(.4),q(.72),q(1)],[-s,0,c],.007,S);if(H(6)<spighe)tubo(W,[q(.78),q(.9),piu(q(1),[c*.02,.02,s*.02])],[.003,.009,.002],4,K.sty(C.TRIM,[.3,.2,.13]),{tappi:false})}}

// ---- rural mail boxes on a plank: their doors toward the road (o+), 1.05 m over it as the post office asks, the flag on the carrier's right.
// Three sizes of box, bare zinc or paint; a tube for the newspaper; the row leans. n boxes, nomi: what is painted on them. M 24+14n, X 90+85n, Y 200+330n
const BUCHE=[[.168,.222,.482,ZINCO,1],[.168,.222,.482,[.014,.015,.017],0],[.29,.335,.53,[.62,.61,.57],0],[.168,.222,.482,[.018,.055,.03],0],[.2,.262,.5,ZINCO,1],[.2,.262,.5,[.2,.026,.02],0]]
const FAMIGLIE=['VAN TASSEL','HOLLENBECK','MOORE','R. DUBOIS','RUSSO','SCHOONMAKER','THE HAINES','O’BRIEN','LAPLANTE','WINCHELL','HASBROUCK','KELLY'],GIORNALI=[['LAKE COURIER',[.62,.4,.03]],['MOUNTAIN POST',[.02,.09,.3]],['Hudson Sentinel',[.6,.58,.52]],['PENNY SHOPPER',[.42,.03,.02]]]
const volta=(w,h,n,k=0)=>{const r=w/2,p=[[-r,0],[r,0]];for(let i=0;i<=n;i++){const a=PI*i/n;p.push([cos(a)*r+k*.35*sin(a)*r,h-r+sin(a)*r*(1-k)])}return p}
export function buca({M,X,Y},K,F,u,o,y,{seed=0,atl,nome,numero}={}){
  const h=k=>K.hash(seed*2.7+.9,k),[w,H,d,col,z]=scegli(BUCHE,h(1)),a=d/2,k=h(2)<.3?.28*h(3):0,dx=F.tx*F.nz-F.tz*F.nx>0?1:-1,aperta=h(4)<.12
  const S=(z?nudo:smalto)(K,col.map(v=>v*(.85+.3*h(5))),{seed:floor(h(6)*200),logoro:.1+.36*h(7)**3}),R=smalto(K,[.36,.02,.014],{seed:floor(h(8)*200),logoro:.3})
  const G={...F,ox:F.ox+F.tx*u+F.nx*o,oz:F.oz+F.tz*u+F.nz*o}
  if(M)lastra(M,G,volta(w-.024,H-.024,3,k),-a+.012,a-.012,S,{y:y+.012,lati:'fb'})
  if(X){lastra(X,G,volta(w,H,8,k),-a,a,S,{y,b:.006,lati:aperta?'b':'fb'});if(!aperta)lastra(X,G,volta(w+.012,H+.007,8,k),a,a+.02,S,{y:y-.002,b:.007,lati:'f'})
    const su=h(9)<.3,p=[G.ox+G.tx*dx*(w/2+.006),G.oz+G.tz*dx*(w/2+.006)],L_={ox:p[0],oz:p[1],tx:G.nx,tz:G.nz,nx:G.tx*dx,nz:G.tz*dx},q=[[-.008,-.012],[.01,-.012],[.01,.1],[.038,.1],[.038,.165],[-.008,.165]].map(([e,f])=>su?[e+a*.45,f+H*.42]:[a*.45-f,H*.42+e]);lastra(X,L_,q,.001,.0045,R,{y})
    const t=foglio({atl},'num'+(numero||0),.125,.052,(g,W,H_)=>{g.fillStyle='#15171a';g.fillRect(0,0,W,H_);const c=String(numero||'').split('');c.forEach((v,i)=>{g.fillStyle='#111316';g.fillRect(W*(i+.04)/c.length,H_*.03,W*.92/c.length,H_*.94);g.strokeStyle='rgba(200,200,190,.35)';g.strokeRect(W*(i+.04)/c.length,H_*.03,W*.92/c.length,H_*.94);riga(g,v,SANS,W*(i+.5)/c.length,H_*.52,W*.7/c.length,H_*.88,i%3?'#d8d6cc':'#c9c6ba')})},460)
    if(numero&&!aperta)stampa(X,G,-.0625,.0625,a+.0305,y+H*.33,y+H*.33+.052,t)
    if(nome){const r=foglio({atl},'fam'+nome,.34,.06,(g,W,H_)=>{g.fillStyle=css(col.map(v=>v*1.05));g.fillRect(0,0,W,H_);riga(g,nome,SERIF,W/2,H_*.52,W*.94,H_*.8,col[1]>.2?'#1c1d1f':'#ded9c8');usura(g,W,H_,1,seed)},330);stampa(X,{...L_,ox:L_.ox-L_.nx*.0045,oz:L_.oz-L_.nz*.0045},-a*.75,-a*.75+.34,.0105,y+H*.12,y+H*.12+.06,r)}}
  if(Y){const V={...S,logoro:.45},f=[F.nx,0,F.nz],t=[F.tx,0,F.tz]
    // beads pressed into the sheet near both ends, the hem round the floor
    for(const e of [-a+.05,a-.035])tubo(Y,volta(w+.002,H+.001,8,k).slice(2).map(([b,c])=>at(G,b,e,y+c)),.0035,4,S,{tappi:false})
    // latch: a spring tongue on the roof, a knob on the door
    piattina(Y,curva([at(G,0,a-.06,y+H*(1-k*.5)+.003),at(G,0,a-.02,y+H*(1-k*.5)+.007),at(G,0,a+.012,y+H*(1-k*.5)+.011),at(G,0,a+.03,y+H*(1-k*.5)-.004)],3),t,.028,.0025,V);if(!aperta)tubo(Y,[at(G,0,a+.018,y+H*(1-k*.5)-.024),at(G,0,a+.042,y+H*(1-k*.5)-.02)],[.006,.0085],7,V)
    borchia(Y,at(G,dx*(w/2+.009),a*.45,y+H*.42),t.map(v=>v*dx),.009,.005,V,8)
    for(const e of [-1,1])borchia(Y,at(G,e*(w/2-.02),a+.0205,y+.012),f,.0045,.003,V,6)
    if(aperta){ // the door hangs down, the mail is still in it
      lastra(Y,{...G,ox:G.ox+G.nx*(a+.012),oz:G.oz+G.nz*(a+.012)},volta(w+.012,H+.007,8,k).map(([b,c])=>[b,-c]),-.004,.014,S,{y:y-.004,b:.005});scatola(Y,G,-w/2+.004,w/2-.004,-a+.02,a-.03,y+.004,y+.005,K.sty(C.DARK,[.02,.02,.02]),'t')
      lastra(Y,G,volta(w-.012,H-.008,8,k),a-.16,a-.155,K.sty(C.DARK,[.012,.012,.012]),{y:y+.004,lati:'f'})
      for(let i=0;i<4;i++){const e=gira(G,.008*(h(20+i)-.5),.02,.14*(h(24+i)-.5));scatola(Y,e,-.06,.06,a-.24,a-.035+.012*i,y+.008+.004*i,y+.0108+.004*i,K.sty(C.TRIM,[[.7,.69,.64],[.5,.4,.27],[.66,.67,.7],[.7,.66,.5]][i]),'flrt')}}
    if(h(11)<.5)foglie(Y,K,G,-w*.2,w*.2,-a*.7,a*.5,y+H*(1-k)+.002,1,seed+4,.04)}
}
export function cassetteRurali({M,X,Y},K,F,u,o,y,{seed=0,n=3,atl,nomi,numeri}={}){
  const h=k=>K.hash(seed*1.13+5.3,k),F0=F,l=.045*(h(1)-.5),m=.05*(h(2)-.5);F=gira(F,u,o,0);M=pende(M,F,y,l,m);X=pende(X,F,y,l,m);Y=pende(Y,F,y,l,m)
  cassetteRurali.piede=n<2?[.06,.06,.9,.35]:[.42*(.36*n-.04)+.05,.07,.9,.3];const passo=.36,w=passo*n-.04,P=K.sty(L.LUMBER,scegli([[.33,.34,.35],[.36,.37,.3],[.27,.28,.3]],h(3)),{g:y,seed:floor(h(4)*200)}),B={...P,seed:floor(h(5)*200),g:-1e4},ys=y+.985,pali=n<2?[0]:n<4?[-w*.3,w*.3]:[-w*.42,0,w*.42],fe=nudo(K,ZINCO,{logoro:.7})
  if(M){for(const p of pali)scatola(M,F,p-.032,p+.032,-.032,.032,y-.1,ys,P,'fblr');scatola(M,F,-w/2+.012,w/2-.012,-.09,.09,ys+.012,ys+.028,B,'fblrtd')}
  if(X){for(const p of pali)cassa(X,F,p-.045,p+.045,-.045,.045,y-.1,ys+(n<2?0:.0),P,.006,'fblr');cassa(X,F,-w/2,w/2,-.105,.105,ys,ys+.04,B,.004);if(n>1)for(const p of pali)for(const s of [-1,1])asse(X,at(F,p,s*.046,ys-.34),at(F,p+(p<0?1:-1)*.3,s*.046,ys-.02),[F.nx*s,0,F.nz*s],.06,.022,B,.002)}
  for(let i=0;i<n;i++){const p=-w/2+passo*(i+.5)-.02,s=seed*7.1+i*3.3+1,q=K.hash(s,40),G=gira(F,p,.03+.05*(q-.5),.07*(K.hash(s,41)-.5));buca({M,X,Y},K,G,0,0,ys+.062,{seed:s,atl,nome:nomi?.[i]??(K.hash(s,42)<.45?FAMIGLIE[(floor(h(12)*12)+i*5)%12]:null),numero:numeri?.[i]??100+floor(K.hash(s,44)*4800)})
    if(X)cassa(X,G,-.07,.07,-.2,.2,ys+.041,ys+.06,B,.002,'fblr');if(Y)for(const e of [-1,1])for(const g of [-1,1])borchia(Y,at(G,e*.071,g*.15,ys+.05),[G.tx*e,0,G.tz*e],.005,.003,fe,5)}
  // the tube for the newspaper hangs under the plank, open to the road
  if(X&&h(6)<.75){const [t,c]=scegli(GIORNALI,h(7)),g=n<2?.13:pali[0]+.24,T={...K.sty(C.TRIM,c),seed:3},yy=ys-.17
    tubo(X,[at(F,g,-.2,yy+.066),at(F,g,.2,yy+.066)],.066,10,T,{tappi:false});for(const e of [-.12,.12])scatola(X,F,g-.012,g+.012,e-.012,e+.012,yy+.128,ys,fe,'fblr')
    if(Y){tubo(Y,[at(F,g,.19,yy+.066),at(F,g,.201,yy+.066)],.0685,14,T,{tappi:false});giro(Y,at(F,g,.196,yy+.066),[F.nx,0,F.nz],[[.0675,.004],[.0605,.004],[.0595,-.3],[0,-.3]],14,K.sty(C.DARK,c.map(v=>v*.12)));
      if(h(8)<.6)giro(Y,at(F,g+.006,.05,yy+.042),[F.nx,.02,F.nz],[[0,-.1],[.031,-.09],[.033,.14],[.027,.165],[.012,.166],[0,.15]],9,K.sty(C.TRIM,[.55,.56,.55]))}
    const r=foglio({atl},'tubo'+t,.3,.07,(k,W,H)=>{k.fillStyle=css(c.map(v=>v*1.05));k.fillRect(0,0,W,H);riga(k,t,SANS,W/2,H*.52,W*.94,H*.74,c[1]>.3?'#1d2a44':'#eceadf');usura(k,W,H,1.2,3)},300);for(const s of [-1,1])stampa(X,{ox:F.ox+F.tx*(g+s*.0675),oz:F.oz+F.tz*(g+s*.0675),tx:-F.nx*s,tz:-F.nz*s,nx:F.tx*s,nz:F.tz*s},-.15,.15,.004,yy+.036,yy+.096,r)}
  if(Y){for(const p of pali){for(const e of [-.045,.045])bullone(Y,at(F,p+e*.4,e*1.35,ys+.04),SU,.009,.005,fe,6);if(h(9)<.7)for(const e of [.62,.7])giro(Y,at(F,p,.045,y+e),[F.nx,0,F.nz],[[.026,0],[.026,.004],[.021,.007],[0,.008]],12,K.sty(C.TRIM,vivo([.32,.08,.003])))
      for(let i=0;i<4;i++){const a=TAU*(i+h(30+i))/4,r=.09+.05*h(34+i);K.blob?K.blob(Y,at(F,p+cos(a)*r,sin(a)*r,0)[0],y+.012,at(F,p+cos(a)*r,sin(a)*r,0)[2],.045+.03*h(38+i),.035,K.sty(L.GRANITE,[.45,.43,.4]),seed+i,.2,3,6):0}}
    for(let i=0;i<9;i++)ciuffo(Y,K,at(F,scegli(pali,h(50+i))+.2*(h(60+i)-.5),.2*(h(70+i)-.5),y),.12,.2+.12*h(80+i),7,seed+i*9,[.13,.12,.045],.1);foglie(Y,K,F,-w/2-.1,w/2+.1,-.3,.35,y+.006,5,seed+2,.05);posato(Y,K,F,pali.map(p=>[p,0,[.045,.045]]),y,seed,3)}
}
cassetteRurali.piede=[.5,.12,.9,.4]

// ---- a village lamp: a cast post with a fluted shaft on a bell base, 4.5 m; the globe stands between 3.68 and 4.34 m. banner: [front,back] places in the
// atlas, .6 x 1.35 m on the u+ side; cesto: a basket of flowers on the other. M 60, X 520, Y 2300
// a fluted shaft: n hollows round it, from radius r0 at y0 to r1 at y1
function scanalata(W,c,y0,y1,r0,r1,n,fondo,S,k=4){const m=n*k,f=t=>-fondo*abs(sin(t*n/2))**.8,P=[],N=[],T=[];for(const [y,r] of [[y0,r0],[y1,r1]]){const a=[],b=[],t=[];for(let i=0;i<=m;i++){const g=TAU*i/m,q=r+f(g),d=(f(g+.01)-f(g-.01))/.02;a.push([c[0]+cos(g)*q,y,c[2]+sin(g)*q]);b.push(unit([cos(g)*q+sin(g)*d,(r0-r1)/(y1-y0)*q,sin(g)*q-cos(g)*d]));t.push([g*r0,y-y0])}P.push(a);N.push(b);T.push(t)}manto(W,P,N,T,S)}
// a basket on three chains, p the middle of its rim; it hangs from the hook q
const CALDI=[[.3,.028,.02],[.62,.38,.035],[.46,.13,.02],[.4,.06,.018]]
function cesto(W3,K,p,q,seed){const {M,X,Y}=W3,h=k=>K.hash(seed*3.1+.7,k),k0=floor(h(1)*4),c1=CALDI[k0],c2=CALDI[(k0+1+floor(h(2)*3))%4],C_=K.sty(C.STRAW,[.17,.105,.05],{seed:floor(h(3)*190)}),fe=smalto(K,[.012,.013,.014],{logoro:.2})
  if(X)giro(X,p,SU,[[.05,-.198],[.13,-.165],[.18,-.09],[.2,0]],12,C_);cuscino({M,X,Y},K,[p[0],p[1]-.05,p[2]],.225,.27,c1,seed+1,{n:96,col2:c2,capo:.0165,giu:11})
  if(Y){for(const [r,z] of [[.2025,0],[.166,-.12]])tubo(Y,Array.from({length:18},(_,i)=>[p[0]+cos(TAU*i/18)*r,p[1]+z,p[2]+sin(TAU*i/18)*r]),r>.2?.004:.0026,4,fe,{chiuso:true});for(let i=0;i<9;i++){const a=TAU*i/9;tubo(Y,[[.2025,0],[.183,-.09],[.133,-.168],[.05,-.201]].map(([r,z])=>[p[0]+cos(a)*r,p[1]+z,p[2]+sin(a)*r]),.0026,3,fe,{tappi:false})}
    for(let i=0;i<3;i++){const a=TAU*i/3+seed;catena(Y,[p[0]+cos(a)*.2,p[1],p[2]+sin(a)*.2],piu(q,[0,-.02,0]),.004,.0032,fe,10,3)}
    for(let i=0;i<5;i++){const a=TAU*(i+.4*h(i+9))/5;viticcio(Y,K,[p[0]+cos(a)*.18,p[1]+.02,p[2]+sin(a)*.18],[cos(a),0,sin(a)],.16+.3*h(i+20),seed+i*3,i%3?scegli(VERDE,h(30)):[.16,.19,.03])}
}
}
export function lampione({M,X,Y},K,F,u,o,y,{seed=0,atl,banner=null,cesto:fiori=0,luce=1,col}={}){
  const h=k=>K.hash(seed*1.57+4.1,k),l=.007*(h(2)-.5),m=.007*(h(3)-.5);F=gira(F,u,o,0);M=pende(M,F,y,l,m);X=pende(X,F,y,l,m);Y=pende(Y,F,y,l,m)
  const S=smalto(K,col||scegli([[.011,.012,.013],[.011,.03,.02],[.013,.013,.015]],h(1)),{g:y,seed:floor(h(4)*200),logoro:.1}),V={...S,logoro:.3},piede={...S,logoro:.3,basso:[y,.09,.26]},G=luce?K.sty(C.LAMP,[1,1,1]):K.sty(C.TRIM,[.72,.7,.62]),fe=nudo(K,ZINCO,{logoro:.6})
  if(M){torre(M,F,0,0,y,[[.15,-.05],[.12,.6],[.045,.78],[.034,3.4],[.1,3.7]],5,S);torre(M,F,0,0,y,[[.08,3.7],[.172,3.96],[.045,4.38]],5,G)}
  const palo=[[.235,-.03,piede],[.235,.026,piede],[.228,.034,V],[.205,.04,V],[.205,.085,V],[.19,.105],[.172,.12],[.16,.15],[.148,.32],[.15,.5],[.168,.53,V],[.168,.556,V],[.14,.58],[.105,.63],[.083,.7],[.079,.74],[.093,.752,V],[.095,.768,V],[.093,.784,V],[.068,.8],[.06,.84],[.047,3.24],[.066,3.26,V],[.069,3.285,V],[.066,3.31,V],[.051,3.325],[.054,3.39],[.075,3.47],[.108,3.55],[.13,3.61],[.137,3.64,V],[.137,3.67,V],[.126,3.68],[.1,3.682]]
  const globo=[[.108,3.683],[.146,3.735],[.187,3.83],[.206,3.93],[.206,4.02],[.189,4.12],[.157,4.21],[.128,4.262]],cappa=[[.146,4.254],[.151,4.262],[.149,4.274],[.118,4.312],[.078,4.336],[.04,4.35],[.03,4.366],[.028,4.385],[.041,4.4],[.044,4.416],[.034,4.434],[.014,4.452],[.009,4.475],[0,4.492]]
  if(X){torre(X,F,0,0,y,palo.filter((_,i)=>![0,2,4,7,9,12,15,17,20,23,26,28,31].includes(i)),10,S);torre(X,F,0,0,y,globo.filter((_,i)=>i%2===0||i===7),10,G);torre(X,F,0,0,y,cappa.filter((_,i)=>[0,2,4,6,9,11,13].includes(i)),10,S)
    if(banner){for(const e of [1.95,3.3]){tubo(X,[at(F,.04,0,y+e),at(F,.79,0,y+e)],.0125,6,S)}
      const bow=.03*(h(5)-.5)+.02,z=s=>(a,b)=>bow*sin(PI*b)*(.4+sin(PI*a))+.006*sin(a*8+b*5+seed)*sin(PI*b)+s*.0145*(Math.exp(-b*22)+Math.exp(-(1-b)*22))+s*.001
      telo(X,F,.13,.73,y+1.935,y+3.315,z(1),4,8,banner[0],S,null,'f');telo(X,F,.13,.73,y+1.935,y+3.315,z(-1),4,8,banner[1]||banner[0],S,null,'b')}}
  if(Y){const c=at(F,0,0,0);torre(Y,F,0,0,y,palo.filter((_,i)=>i<20||i>21),16,S,{cr:.0032});scanalata(Y,c,y+.84,y+3.245,.0705,.0565,12,.0068,S);scanalata(Y,c,y+.165,y+.488,.1655,.163,16,.008,S);torre(Y,F,0,0,y,globo,20,G,{cr:.0032});torre(Y,F,0,0,y,cappa,18,S,{cr:.0032})
    posato(Y,K,F,[[0,0,.236]],y,seed,8);for(let i=0;i<4;i++){const a=TAU*(i+.5)/4,p=at(F,cos(a)*.218,sin(a)*.218,y+.03);bullone(Y,p,SU,.017,.016,fe);tubo(Y,[p,piu(p,SU,.045)],.0085,6,fe)}
    // hand hole with its cover, screwed on; the town's outlet for the strings of lights
    const H_=gira(F,0,0,0);cassa(Y,H_,-.045,.045,.17,.176,y+.23,y+.4,V,.004,'flrtd');for(const e of [.245,.385])borchia(Y,at(F,0,.176,y+e),[F.nx,0,F.nz],.007,.004,fe,6);cassa(Y,F,-.032,.032,-.105,-.055,y+2.9,y+3.01,K.sty(C.TRIM,[.085,.09,.088]),.005);tubo(Y,[at(F,0,-.078,y+2.9),at(F,0,-.07,y+2.8),at(F,0,-.052,y+2.76)],.008,6,K.sty(C.TRIM,[.085,.09,.088]))
    if(banner)for(const e of [1.95,3.3]){giro(Y,at(F,.795,0,y+e),[F.tx,0,F.tz],[[.013,-.02],[.021,-.01],[.023,0],[.017,.014],[0,.02]],9,S);giro(Y,at(F,0,0,y+e-.02),SU,[[.0625,0],[.0695,0],[.0695,.04],[.0625,.04]],14,V);cassa(Y,F,.06,.1,-.02,.02,y+e-.024,y+e+.024,V,.004);bullone(Y,at(F,.08,.021,y+e),[F.nx,0,F.nz],.007,.005,fe);tubo(Y,[at(F,.725,.016,y+e),at(F,.745,.019,y+e+(e>2?-.03:.03)),at(F,.755,.004,y+e)],.0016,3,K.sty(C.TRIM,[.6,.6,.58]),{tappi:false})}}
  if(fiori){const p=at(F,-.43,0,y+2.4),q=at(F,-.43,0,y+2.93),b=[[-.048,2.66],[-.1,2.78],[-.2,2.93],[-.33,2.995],[-.43,2.99],[-.475,2.94],[-.46,2.895],[-.425,2.905],[-.42,2.935]].map(([a,e])=>at(F,a,0,y+e))
    if(X){tubo(X,b,.0105,5,S);tubo(X,[at(F,-.05,0,y+2.995),at(F,-.34,0,y+2.995)],.0095,5,S)}
    if(Y){giro(Y,at(F,0,0,y+2.975),SU,[[.063,0],[.069,0],[.069,.04],[.063,.04]],14,V);tubo(Y,curva([[-.06,2.72],[-.16,2.77],[-.2,2.86],[-.14,2.9],[-.1,2.86],[-.13,2.83]].map(([a,e])=>at(F,a,0,y+e)),3),.006,5,S);tubo(Y,[q,piu(q,SU,-.05)],.004,5,fe)}
    cesto({M,X,Y},K,p,q,seed+2)}
}
lampione.piede=[.23,-.23,4.4,.6];lampione.urto={tipo:'lampione',what:'ferro',m:140,hold:2100}

// ---- a bench, 1.83 m, seat 0.44 high, its back to o-. By seed: cast iron ends with varnished slats, a green one of steel straps, a heavy wooden one that
// somebody has given in memory (plate on its back). Now and then something was left on it. M 46, X 420, Y 1900
const LEGNI=[[.32,.28,.24],[.27,.29,.31],[.22,.18,.15]],TARGHE=[['IN LOVING MEMORY OF','EDITH & WARREN','who loved this view'],['GIVEN BY','THE GARDEN CLUB','2009'],['FOR GRANDPA JOE','1931 – 2014','Sit a while.'],['A GIFT OF','THE QUILTING CIRCLE','winter 2011']]
export function panchina({M,X,Y},K,F,u,o,y,{seed=0,atl,tipo}={}){
  const h=k=>K.hash(seed*2.2+8.3,k),t=tipo??(h(1)<.45?0:h(1)<.75?1:2);F=gira(F,u,o,.03*(h(2)-.5))
  const q=(a,b,c)=>at(F,a,b,y+c),f=[F.nx,0,F.nz],w=.915,W_=[F.tx,0,F.tz],N=(b,c)=>unit([F.nx*b,c,F.nz*b]),fe=nudo(K,ZINCO,{logoro:.5})
  if(t===1){ // straps bent from the edge of the seat to the top of the back
    const S=smalto(K,scegli([[.012,.055,.03],[.011,.012,.013],[.012,.03,.1]],h(4)),{g:y,seed:floor(h(5)*200),logoro:.14}),V={...S,logoro:.4},L_=curva([[.268,.385],[.262,.428],[.2,.446],[0,.428],[-.15,.42],[-.215,.47],[-.262,.62],[-.3,.8],[-.325,.862],[-.352,.85]].map(([a,b])=>q(0,a,b)),1)
    const n=23;for(let i=0;i<n;i++){const d=-w+.02+(2*w-.04)*i/(n-1),P=L_.map(p=>piu(p,W_,d));if(X){const T=P.filter((_,j)=>j%2===0||j===P.length-1),D=T.map((p,j)=>unit(piu(T[min(T.length-1,j+1)],T[max(0,j-1)],-1))),Q=D.map(e=>unit(croce(e,W_)));for(const s of [1,-1])manto(X,T.map(p=>[piu(p,W_,-.018),piu(p,W_,.018)]),Q.map(e=>{const g=e.map(v=>v*s*(e[1]+e[0]*F.nx+e[2]*F.nz>0?1:-1));return [g,g]}),T.map((_,j)=>[[0,j*.1],[.036,j*.1]]),S)}
      if(M&&i%2===0)for(const [a,b] of [[1,4],[5,8]]){const p=P[a],e=P[b],n_=unit(croce(piu(e,p,-1),W_));for(const s of [1,-1]){const g=n_.map(v=>v*s);manto(M,[[piu(p,W_,-.017),piu(p,W_,.017)],[piu(e,W_,-.017),piu(e,W_,.017)]],[[g,g],[g,g]],[[[0,0],[.03,0]],[[0,.3],[.03,.3]]],S)}}
      if(Y)piattina(Y,P,W_,.039,.0062,S)}
    if(M)for(const e of [-1,1])for(const [a,b] of [[.2,0],[-.24,0]])asse(M,q(e*.79,a,0),q(e*.79,a*.82,.4),W_,.028,.01,S,0,'fbtd')
    if(X)for(const e of [-1,1]){const g=e*.79;for(const [a,b] of [[.2,0],[-.24,0]])asse(X,q(g,a,-.01),q(g,a*.82,.4),W_,.05,.03,V,.004);asse(X,q(g,.24,.405),q(g,-.2,.392),SU,.03,.045,S,.004);tubo(X,curva([[.17,.4],[.215,.55],[.17,.64],[-.05,.645],[-.262,.63]].map(([a,b])=>q(e*.86,a,b)),3),.016,6,S);tubo(X,[q(-.8,-.247,.6),q(.8,-.247,.6)],.012,5,S)}
    if(Y)for(const e of [-1,1])for(const b of [.2,-.24]){const c=q(e*.79,b,0);K.box&&scatola(Y,{...F,ox:c[0],oz:c[2]},-.045,.045,-.045,.045,y-.01,y+.008,V,'fblrt');bullone(Y,piu(c,[W_[0]*e*.028,.008,W_[2]*e*.028]),SU,.01,.01,{...fe,logoro:.8})}
  }else{const c=scegli(LEGNI,t===2?.4+.6*h(6):h(6)),P=(i)=>K.sty(L.LUMBER,c.map(v=>v*(.82+.36*h(40+i))),{seed:floor(h(20+i)*200)}),du=i=>({...P(i),du:.7*h(60+i),dv:.3*i})
    if(t===0){
      const S=smalto(K,scegli([[.011,.012,.013],[.012,.035,.022]],h(7)),{g:y,seed:floor(h(8)*200),logoro:.2}),sed=[[.225,.436],[.147,.442],[.068,.44],[-.011,.434],[-.09,.43]],sch=[[-.19,.5],[-.214,.59],[-.238,.68],[-.262,.77],[-.286,.86]]
      sed.forEach(([a,b],i)=>{const n=N(i?-.03:.12,1);M&&asse(M,q(-w+.012,a,b),q(w-.012,a,b),n,.044,.002,P(i),0,'td');X&&asse(X,q(-w,a,b),q(w,a,b),n,.066,.023,du(i),.004,'fblrt')});sch.forEach(([a,b],i)=>{M&&asse(M,q(-w+.012,a,b),q(w-.012,a,b),N(1,.26),.044,.002,P(i+5),0,'td');X&&asse(X,q(-w,a,b),q(w,a,b),N(1,.26),.066,.023,du(i+5),.004)})
      if(M)for(const e of [-.76,.76]){asse(M,q(e,.25,0),q(e,.262,.41),W_,.02,.01,S,0,'fbtd');asse(M,q(e,-.33,0),q(e,-.15,.4),W_,.02,.01,S,0,'fbtd')}
      for(const e of [-.76,0,.76]){if(!e&&!Y)continue;const W=e?X:Y;if(!W)continue
        const bar=(P_,a,b,k,V=S)=>piattina(W,curva(P_.map(([g,z])=>q(e,g,z)),W===Y||k?3:1),W_,a,b,V)
        if(e){bar([[.27,0],[.235,.1],[.245,.24],[.27,.36],[.262,.425]],.046,.022);bar([[-.34,0],[-.27,.12],[-.19,.27],[-.14,.4],[-.185,.52],[-.245,.72],[-.302,.89]],.046,.022);bar([[.262,.424],[.15,.426],[0,.42],[-.14,.41]],.046,.02);bar([[.262,.425],[.29,.54],[.255,.635],[.12,.662],[-.05,.655],[-.225,.645]],.05,.018)}
        else bar([[.24,.424],[.15,.426],[0,.42],[-.12,.412],[-.165,.45],[-.2,.58],[-.262,.8]],.036,.01)
        if(Y&&e){ // scrolls and a rosette in the casting, feet bolted down
          for(const P_ of [[[.235,.12],[.12,.2],[.05,.3],[.1,.37],[.16,.33],[.12,.28],[.09,.31]],[[-.24,.17],[-.08,.2],[.03,.12],[-.02,.05],[-.07,.09],[-.03,.13]],[[-.19,.5],[-.05,.5],[.06,.56],[.04,.63],[-.03,.61],[0,.57]]])piattina(Y,curva(P_.map(([g,z])=>q(e,g,z)),3),W_,.03,.011,S)
          giro(Y,q(e+(e>0?.024:-.024),.275,.56),W_.map(v=>v*(e>0?1:-1)),[[.03,0],[.026,.006],[.012,.004],[.012,.009],[0,.011]],10,S)
          for(const b of [.27,-.34]){const c_=q(e,b,0);cassa(Y,{...F,ox:c_[0],oz:c_[2]},-.05,.05,-.028,.028,y-.01,y+.012,{...S,logoro:.45},.004,'fblrt');bullone(Y,piu(piu(c_,W_,e>0?.034:-.034),SU,.012),SU,.009,.009,{...fe,logoro:.85})}}
        if(Y)for(const [a,b] of sed)borchia(Y,piu(q(e,a,b),SU,.0112),SU,.0085,.0035,fe,7);if(Y)for(const [a,b] of sch){const n=N(1,.26);borchia(Y,piu(q(e,a,b),n,.0112),n,.0085,.0035,fe,7)}}
    }else{ // heavy planks, legs of 4 by 4
      for(let i=0;i<3;i++){const a=.17-.163*i,b=.432-.006*i;M&&asse(M,q(-w+.014,a,b),q(w-.014,a,b),N(-.04,1),.12,.018,P(i),0,'fbtd')}for(let i=0;i<2;i++){const a=-.232-.03*i,b=.62+.165*i;M&&asse(M,q(-w+.014,a,b),q(w-.014,a,b),N(1,.18),.12,.014,P(i+4),0,'fbtd')}if(M)for(const e of [-.68,.68]){asse(M,q(e,.19,-.05),q(e,.19,.4),W_,.06,.06,P(9),0,'fbtd');asse(M,q(e,-.2,-.05),q(e,-.29,.84),W_,.06,.06,P(10),0,'fbtd')}
      for(let i=0;i<3;i++)X&&asse(X,q(-w,.17-.163*i,.432-.006*i),q(w,.17-.163*i,.432-.006*i),N(-.04,1),.152,.045,du(i),.006);for(let i=0;i<2;i++)X&&asse(X,q(-w,-.232-.03*i,.62+.165*i),q(w,-.232-.03*i,.62+.165*i),N(1,.18),.15,.04,du(i+4),.006)
      if(X)for(const e of [-.68,.68]){asse(X,q(e,.19,-.05),q(e,.19,.408),W_,.09,.09,P(9),.006,'fblr');asse(X,q(e,-.2,-.05),q(e,-.295,.87),W_,.09,.09,P(10),.006);asse(X,q(e+.066,.24,.36),q(e+.066,-.25,.345),W_,.12,.04,P(11),.005);asse(X,q(e,.27,.655),q(e,-.262,.645),SU,.12,.035,P(12),.006);asse(X,q(e,.19,.4),q(e,.2,.64),W_,.085,.085,P(13),.005,'fblr')}
      if(Y){for(const e of [-.68,.68])for(const [a,b,n] of [[.17,.432,SU],[.007,.426,SU],[-.156,.42,SU]])for(const g of [-.03,.03])borchia(Y,piu(q(e+g,a,b),n,.0225),n,.008,.003,{...fe,logoro:.7},7)
        const r=foglio({atl},'targa'+floor(h(9)*4),.2,.085,(g,W,H)=>{const s=TARGHE[floor(h(9)*4)],q_=g.createLinearGradient(0,0,W,H);q_.addColorStop(0,'#8d6f35');q_.addColorStop(.4,'#c9a75c');q_.addColorStop(1,'#7d5f2b');g.fillStyle=q_;g.fillRect(0,0,W,H);g.strokeStyle='rgba(50,32,8,.7)';g.lineWidth=H*.02;g.strokeRect(W*.03,H*.07,W*.94,H*.86);s.forEach((v,i)=>riga(g,v,SERIF,W/2,H*[.25,.52,.78][i],W*.82,H*[.16,.24,.15][i],'#2c1c08'));usura(g,W,H,1,3)},420),n=N(1,.18),c_=piu(q(0,-.262,.785),n,.0205),A={ox:c_[0],oz:c_[2],tx:F.tx,tz:F.tz,nx:F.nx,nz:F.nz}
        asse(Y,piu(c_,W_,-.104),piu(c_,W_,.104),n,.09,.004,nudo(K,[.42,.3,.11],{logoro:.1}),.001);if(r){const s=unit(croce(W_,n)),v=(a,b)=>piu(piu(piu(c_,W_,a),s,b*(s[1]>0?1:-1)),n,.0052),dr=F.tx*F.nz-F.tz*F.nx>0,[x0,x1]=dr?[r[0],r[2]]:[r[2],r[0]],Z={code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0};manto(Y,[[v(-.1,-.0425),v(.1,-.0425)],[v(-.1,.0425),v(.1,.0425)]],[[n,n],[n,n]],[[[x0,r[1]*32],[x1,r[1]*32]],[[x0,r[3]*32],[x1,r[3]*32]]],Z)}for(const e of [-.095,.095])borchia(Y,piu(piu(c_,W_,e),n,.0022),n,.004,.002,fe,6)}
    }}
  if(Y){const s=h(12);foglie(Y,K,F,-.8,.8,-.12,.2,y+.458,3,seed+6,.045);foglie(Y,K,F,-.9,.9,-.45,.4,y+.004,4,seed+8,.05);posato(Y,K,F,(t===0?[[.76,-.34],[-.76,-.34],[.76,.27],[-.76,.27]]:t===1?[[.79,-.24],[-.79,-.24],[.79,.2],[-.79,.2]]:[[.68,-.2],[-.68,-.2],[.68,.19],[-.68,.19]]).map(([a,b])=>[a,b,t===0?[.05,.028]:[.045,.045]]),y,seed,5,.3)
    if(s<.4)bicchiere(Y,K,q(.5-.9*h(13),.1,.4555),seed);else if(s<.62){const g=gira(F,-.3+.7*h(13),.03,.4*(h(14)-.5));for(let i=0;i<3;i++)scatola(Y,g,-.15+.004*i,.15-.003*i,-.1,.1-.005*i,y+.457+.005*i,y+.461+.005*i,K.sty(C.TRIM,[.5-.03*i,.49-.03*i,.45-.02*i]),'fblrt');const r=foglio({atl},'prima0',.3,.2,prima(0),300);r&&manto(Y,[[at(g,-.142,.09,y+.4745),at(g,.142,.09,y+.4745)],[at(g,-.142,-.1,y+.4745),at(g,.142,-.1,y+.4745)]],[[SU,SU],[SU,SU]],[[[r[0],r[1]*32],[r[2],r[1]*32]],[[r[0],r[3]*32],[r[2],r[3]*32]]],{code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0})}}
}
panchina.piede=[.9,.3,.8,.5];panchina.urto={tipo:'mobile',what:'legno',m:70,hold:900}
// a paper cup somebody left behind: brown sleeve, white lid
export function bicchiere(W,K,p,seed=0){const a=K.sty(C.TRIM,[.66,.64,.59]),b=K.sty(C.TRIM,scegli([[.23,.13,.06],[.03,.1,.06],[.35,.05,.03]],K.hash(seed,91)));giro(W,p,SU,[[.028,0],[.031,.03]],12,a);giro(W,p,SU,[[.0325,.028],[.0375,.082]],12,b);giro(W,p,SU,[[.037,.082],[.039,.104],[.0415,.105],[.0415,.11],[.038,.112],[.037,.119],[.031,.1195],[.03,.116],[0,.1155]],12,K.sty(C.TRIM,[.7,.69,.66]))}
// front pages as they lie folded or look out of a news rack
const TESTATE=['The Lake Courier','Mountain Post','Hudson Sentinel','The Daily Leaf'],TITOLI=[['PEAK FOLIAGE','THIS WEEKEND'],['BRIDGE WORK','DONE BY FROST'],['BULLDOGS WIN','IN OVERTIME'],['EARLY SNOW','ON THE PEAKS']]
const prima=i=>(g,W,H)=>{g.fillStyle='#dcd8cb';g.fillRect(0,0,W,H);riga(g,TESTATE[i%4],SERIF,W/2,H*.09,W*.9,H*.12,'#161616');g.fillStyle='#333';g.fillRect(W*.04,H*.165,W*.92,H*.006);const t=TITOLI[i%4];riga(g,t[0],SERIF,W/2,H*.25,W*.9,H*.13,'#141414');riga(g,t[1],SERIF,W/2,H*.38,W*.9,H*.13,'#141414')
  const q=g.createLinearGradient(0,H*.46,0,H*.78);q.addColorStop(0,'#8fb0cf');q.addColorStop(.45,'#c9cfc8');q.addColorStop(.5,['#b5561f','#4c5e68','#2f5a35','#8b97a3'][i%4]);q.addColorStop(1,['#6b2c12','#59625c','#20402a','#e6e8ea'][i%4]);g.fillStyle=q;g.fillRect(W*.05,H*.46,W*.56,H*.33);for(let k=0;k<9;k++){g.fillStyle=['#d98a2a','#a33a17','#6f6a5e','#d9d9d4'][(i+k)%4];g.beginPath();g.arc(W*(.08+.06*k),H*(.66+.03*(k%3)),W*.035,0,7);g.fill()}
  for(let c=0;c<3;c++)for(let k=0;k<(c<2?6:17);k++){g.fillStyle='rgba(30,30,30,.6)';const y=c<2?.82:.47;g.fillRect(W*(.05+.305*c+(c===2?.03:0)),H*(y+k*.029),W*(k%6===5?.16:.265),H*.011)}}

// ---- litter: a barrel of steel straps with a bonnet, or a double cabinet of planks for trash and bottles (seed decides, tipo 0 or 1 asks for one)
// barrel .64 across, 1.14 high; cabinet 1.14 x .62 x 1.2. M 40, X 480, Y 2000
const scritta=(t,bg,ink,sotto)=>(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle=ink;g.lineWidth=max(1,H*.02);g.strokeRect(W*.03,H*.05,W*.94,H*.9);riga(g,t,SANS,W/2,H*(sotto?.38:.52),W*.86,H*(sotto?.4:.56),ink);if(sotto)riga(g,sotto,SANS,W/2,H*.74,W*.84,H*.2,ink);usura(g,W,H,1.4,t.length)}
const freccia=(g,W,H)=>{g.fillStyle='#1f5f9e';g.fillRect(0,0,W,H);g.fillStyle='#eef2f4';g.save();g.translate(W/2,H*.4);for(let k=0;k<3;k++){g.rotate(TAU/3);g.beginPath();g.moveTo(-W*.13,-H*.2);g.lineTo(W*.08,-H*.2);g.lineTo(W*.08,-H*.27);g.lineTo(W*.2,-H*.155);g.lineTo(W*.08,-H*.04);g.lineTo(W*.08,-H*.11);g.lineTo(-W*.07,-H*.11);g.closePath();g.fill()}g.restore();riga(g,'BOTTLES & CANS',SANS,W/2,H*.82,W*.86,H*.15,'#eef2f4');usura(g,W,H,1.3,5)}
const AVVISI=[(g,W,H)=>{g.fillStyle='#e9e4d2';g.fillRect(0,0,W,H);riga(g,'LOST CAT',FAT,W/2,H*.12,W*.88,H*.16,'#a11d1d');g.fillStyle='#4a4038';g.fillRect(W*.2,H*.24,W*.6,H*.38);g.fillStyle='#c98a4a';g.beginPath();g.arc(W*.5,H*.44,W*.17,0,7);g.fill();g.beginPath();g.moveTo(W*.35,H*.36);g.lineTo(W*.38,H*.25);g.lineTo(W*.46,H*.33);g.moveTo(W*.54,H*.33);g.lineTo(W*.62,H*.25);g.lineTo(W*.65,H*.36);g.fill();riga(g,'“MAPLE”',SERIF,W/2,H*.72,W*.7,H*.11,'#222');riga(g,'REWARD – ask at the store',SANS,W/2,H*.86,W*.88,H*.08,'#333');usura(g,W,H,1.6,8)},
  (g,W,H)=>{g.fillStyle='#e07b1e';g.fillRect(0,0,W,H);riga(g,'PUMPKIN',SLAB,W/2,H*.17,W*.86,H*.17,'#1d130a');riga(g,'WALK',SLAB,W/2,H*.34,W*.86,H*.2,'#1d130a');g.fillStyle='#1d130a';g.beginPath();g.ellipse(W/2,H*.58,W*.22,H*.12,0,0,7);g.fill();g.fillStyle='#ffd35a';for(const e of [-1,1]){g.beginPath();g.moveTo(W*(.5+e*.05),H*.57);g.lineTo(W*(.5+e*.13),H*.57);g.lineTo(W*(.5+e*.09),H*.51);g.fill()}g.fillRect(W*.4,H*.61,W*.2,H*.025);riga(g,'SAT. OCT 19  6 PM',SANS,W/2,H*.8,W*.88,H*.09,'#1d130a');riga(g,'VILLAGE GREEN',SANS,W/2,H*.9,W*.7,H*.07,'#1d130a');usura(g,W,H,1.5,9)},
  (g,W,H)=>{g.fillStyle='#dfe5dc';g.fillRect(0,0,W,H);g.fillStyle='#1f4a36';g.fillRect(0,0,W,H*.3);riga(g,'CHICKEN BBQ',SLAB,W/2,H*.15,W*.9,H*.17,'#f0ead2');riga(g,'FIRE COMPANY',SANS,W/2,H*.42,W*.86,H*.13,'#8c1c1c');riga(g,'Sunday, noon until gone',SERIF,W/2,H*.56,W*.86,H*.09,'#222');riga(g,'$14 adults · $8 kids',SERIF,W/2,H*.68,W*.8,H*.09,'#222');for(let i=0;i<9;i++){g.fillStyle=i%2?'#dfe5dc':'#c9cfc4';g.fillRect(W*i/9,H*.82,W/9-1,H*.18)}usura(g,W,H,1.4,3)},
  (g,W,H)=>{g.fillStyle='#e3d23a';g.fillRect(0,0,W,H);riga(g,'YARD',FAT,W/2,H*.18,W*.8,H*.24,'#17150f');riga(g,'SALE',FAT,W/2,H*.41,W*.8,H*.24,'#17150f');riga(g,'Saturday 8 to 2',SANS,W/2,H*.62,W*.84,H*.1,'#17150f');riga(g,'rain or shine',SANS,W/2,H*.74,W*.7,H*.09,'#17150f');g.fillStyle='#17150f';g.fillRect(W*.16,H*.87,W*.5,H*.035);g.beginPath();g.moveTo(W*.62,H*.82);g.lineTo(W*.86,H*.888);g.lineTo(W*.62,H*.955);g.fill();usura(g,W,H,1.6,6)},
  (g,W,H)=>{g.fillStyle='#ece9df';g.fillRect(0,0,W,H);riga(g,'FIREWOOD',SLAB,W/2,H*.13,W*.86,H*.15,'#2a2118');riga(g,'seasoned · delivered',SERIF,W/2,H*.27,W*.84,H*.09,'#2a2118');g.fillStyle='#8a5f35';for(const [a,b] of [[.32,.5],[.5,.5],[.68,.5],[.41,.4],[.59,.4]]){g.beginPath();g.arc(W*a,H*b,W*.085,0,7);g.fill()}g.fillStyle='#d9b98a';for(const [a,b] of [[.32,.5],[.5,.5],[.68,.5],[.41,.4],[.59,.4]]){g.beginPath();g.arc(W*a,H*b,W*.065,0,7);g.fill()}riga(g,'ask for Walt',SERIF,W/2,H*.68,W*.6,H*.1,'#2a2118');for(let i=0;i<8;i++)if(i!==2&&i!==5){g.fillStyle=i%2?'#ece9df':'#d3cfc2';g.fillRect(W*i/8,H*.79,W/8-1,H*.21);g.fillStyle='#777';g.fillRect(W*(i+.4)/8,H*.82,W*.02,H*.15)}else{g.fillStyle='#5b5a55';g.fillRect(W*i/8,H*.79,W/8-1,H*.21)}usura(g,W,H,1.3,2)}]
const ADESIVI=[[.13,.09,(g,W,H)=>{g.fillStyle='#e8e6de';g.fillRect(0,0,W,H);g.strokeStyle='#15171a';g.lineWidth=H*.05;g.beginPath();g.ellipse(W/2,H/2,W*.42,H*.4,0,0,7);g.stroke();riga(g,'NY',SERIF,W/2,H*.52,W*.5,H*.52,'#15171a');usura(g,W,H,1.6,2)}],[.16,.075,scritta('NO HOT ASHES','#d9b21c','#17150f')],[.1,.1,(g,W,H)=>{g.fillStyle='#2b6a46';g.fillRect(0,0,W,H);riga(g,'5¢',FAT,W/2,H*.4,W*.7,H*.5,'#ecebe2');riga(g,'BACK',SANS,W/2,H*.8,W*.7,H*.2,'#ecebe2');usura(g,W,H,1.6,4)}],[.18,.06,scritta('CARRY IT OUT','#ddd8c8','#6a3a1c')]]
// a sheet of paper on a plane, one corner torn off or curled away: r its print
export function manifesto(W,F,u,o,y,w,h,r,seed=0,storto=0){const S=r?{code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0}:{code:C.TRIM,col:[.6,.58,.5],paint:0,g:-1e4,e:1e4,seed:0},dr=F.tx*F.nz-F.tz*F.nx>0,n=4,m=5,g=[F.nx,0,F.nz],k=((seed*7.3)%1+1)%1;const uv=(a,b)=>r?[dr?r[0]+(r[2]-r[0])*a:r[2]+(r[0]-r[2])*a,(r[1]+(r[3]-r[1])*b)*32]:[a*w,b*h]
  // (torn: the cells of the corner are left out; the rest of that edge stands off)
  const cs=cos(storto),sn=sin(storto),q=(a,b)=>{const U=(a-.5)*w,V=(b-.5)*h;return at(F,u+U*cs-V*sn,o+.002+.05*max(0,a+b*.8-1.25)**1.5+.002*sin(a*9+seed),y+h/2+U*sn+V*cs)};for(let j=0;j<m;j++)for(let i=0;i<n;i++){if(k<.6&&i+j*.9>5.4+k)continue;const a=i/n,b=j/m,c=(i+1)/n,d=(j+1)/m;manto(W,[[q(a,b),q(c,b)],[q(a,d),q(c,d)]],[[g,g],[g,g]],[[uv(a,b),uv(c,b)],[uv(a,d),uv(c,d)]],S)}}
export function cestino({M,X,Y},K,F,u,o,y,{seed=0,atl,tipo}={}){
  const h=k=>K.hash(seed*1.9+6.7,k),t=tipo??(h(1)<.62?0:1),fe=nudo(K,ZINCO,{logoro:.6});cestino.piede=t?[.54,.3,1.1,.6]:[.25,-.25,1.1,.6];F=gira(F,u,o,.12*(h(2)-.5))
  if(!t){
    const l=.03*(h(3)-.5),m=.03*(h(4)-.5);M=pende(M,F,y,l,m);X=pende(X,F,y,l,m);Y=pende(Y,F,y,l,m)
    const S=smalto(K,scegli([[.011,.012,.013],[.012,.05,.03],[.05,.028,.018]],h(5)),{g:y,seed:floor(h(6)*200),logoro:.15}),V={...S,logoro:.45},n=22,prof=[[.245,.075],[.252,.16],[.258,.48],[.27,.66],[.305,.8]],nero=K.sty(C.DARK,[.014,.015,.016])
    if(M)torre(M,F,0,0,y,[[.2,.02],[.225,.78],[.24,1.0],[.1,1.1],[0,1.1]],6,S)
    if(X){torre(X,F,0,0,y,[[.215,.05],[.24,.79]],10,nero);for(let i=0;i<n;i++){const a=TAU*i/n,c=cos(a),s=sin(a),d=.021;manto(X,prof.map(([r,z])=>[at(F,c*r+s*d,s*r-c*d,y+z),at(F,c*r-s*d,s*r+c*d,y+z)]),prof.map(([r],j)=>{const g=j>2?-.45:0,v=unit([F.tx*c+F.nx*s,g,F.tz*c+F.nz*s]);return [v,v]}),prof.map(([r,z])=>[[0,z],[.042,z]]),S)}
      torre(X,F,0,0,y,[[.25,.035],[.256,.045],[.256,.08],[.25,.09]],12,V);torre(X,F,0,0,y,[[.296,.79],[.316,.796],[.316,.815],[.3,.822],[.24,.815]],14,S)
      // the bonnet: a spun dome on a neck, open toward the walk and the road
      torre(X,F,0,0,y,[[.292,.99],[.298,1.0],[.292,1.012],[.25,1.06],[.17,1.105],[.08,1.128],[0,1.134]],14,S);torre(X,F,0,0,y,[[.29,.992],[.12,1.08],[0,1.1]],12,{...nero},{});for(let i=0;i<4;i++){const a=TAU*(i+.5)/4;scatola(X,gira(F,cos(a)*.274,sin(a)*.274,-a+PI/2),-.028,.028,-.005,.005,y+.81,y+1.0,S,'fblr')}}
    if(Y){for(let i=0;i<n;i++){const a=TAU*i/n,c=cos(a),s=sin(a);piattina(Y,prof.map(([r,z])=>at(F,c*(r+.0005),s*(r+.0005),y+z)),[F.tx*-s+F.nx*c,0,F.tz*-s+F.nz*c],.0445,.007,S,{tappi:false});for(const z of [.11,.785])borchia(Y,at(F,c*(.2545+(z>.5?.0475:0)),s*(.2545+(z>.5?.0475:0)),y+z),[F.tx*c+F.nx*s,0,F.tz*c+F.nz*s],.0055,.003,V,5)}
      torre(Y,F,0,0,y,[[.246,.4],[.2475,.402],[.2475,.43],[.246,.432]],20,V)
      // the bag is folded over the rim, and full of what people had in their hands
      const sc=h(7)<.5,bc=sc?[.011,.0115,.013]:[.062,.065,.069],m=60,J=[[.262,.79],[.3,.8235],[.3178,.8245],[.3205,.81],[.323,.776],[.322,.735]],f=i=>.55*sin(i*1.7+seed)+.45*sin(i*2.9+seed*2)+.8*(h(200+i%m)-.5),P=J.map(([r,z],j)=>Array.from({length:m+1},(_,i)=>{const k=i%m,a=TAU*i/m,w=[.004,.001,.0008,.0016,.0052,.0085][j],e=r+w*(1+f(k));return at(F,cos(a)*e,sin(a)*e,y+z+(j===5?.02*sin(a*3+seed)+.012*sin(a*7+seed*3)+.012*f(k+3):j===4?.004*f(k):0))}))
      const sacco=[-.35,.0,.6].map(k=>({...smalto(K,sc?bc.map(v=>v*(1+k)):mista(bc,S.col,k>0?.0:.55).map(v=>v*(1+k*.5)),{logoro:0,seed:3}),eta:0})),i0=Y.count;P.forEach((Q,j)=>Q.forEach((p,i)=>{const n=unit(croce(piu(Q[min(m,i+1)],Q[max(0,i-1)],-1),piu(P[min(5,j+1)][i],P[max(0,j-1)][i],-1))),a=TAU*i/m,c=[F.tx*cos(a)+F.nx*sin(a),j<3?1.2:.1,F.tz*cos(a)+F.nz*sin(a)],s=n[0]*c[0]+n[1]*c[1]+n[2]*c[2]<0?-1:1;punta(Y,p,n.map(v=>v*s),a*.3,J[j][1],sacco[j<4?1:f(i%m)>.35?2:f(i%m)<-.3?0:1])}))
      {const [a,b,c]=[P[2][0],P[2][1],P[3][0]],t=croce(piu(b,a,-1),piu(c,a,-1)),d=(t[0]*(a[0]-F.ox)+t[2]*(a[2]-F.oz))>0;for(let j=0;j<5;j++)for(let i=0;i<m;i++){const a=i0+j*(m+1)+i,b=a+1,c=a+m+1,e=c+1;d?Y.idx.push(a,b,e,a,e,c):Y.idx.push(a,e,b,a,c,e)}}
      {const a=TAU*h(12),q=(r,z,e=0)=>at(F,cos(a+e)*r,sin(a+e)*r,y+z);for(const e of [-.1,.13])nastro(Y,[q(.325,.79),q(.352,.785,e*.6),q(.36,.755,e),q(.352,.72,e*1.3)],[F.tx*-sin(a)+F.nx*cos(a),0,F.tz*-sin(a)+F.nz*cos(a)],.05,sacco[1]);giro(Y,q(.322,.79),unit([F.tx*cos(a)+F.nx*sin(a),.2,F.tz*cos(a)+F.nz*sin(a)]),[[.014,0],[.019,.008],[.011,.018],[0,.02]],7,sacco[2])}
      for(let i=0;i<5;i++){const a=TAU*h(20+i),r=.13*h(25+i);if(i%2)bicchiere(Y,K,at(F,cos(a)*r,sin(a)*r,y+.76+.03*h(30+i)),seed+i);else cassa(Y,gira(F,cos(a)*r,sin(a)*r,a),-.07,.07,-.045,.045,y+.75,y+.81+.03*h(33+i),K.sty(C.TRIM,[[.5,.33,.18],[.6,.58,.52],[.45,.05,.03]][i>>1]),.006,'fblrt')}
      const q=floor(h(14)*3),r=foglio({atl},'rifiuti'+q,.22,.11,scritta(['LITTER','TRASH','KEEP IT CLEAN'][q],['#12241b','#1a1a1c','#dcd6c4'][q],['#d8d2b8','#e4e0d2','#24452f'][q],['THANK YOU','no household waste',''][q]),320);if(r){const A=gira(F,0,.263,0);cassa(Y,A,-.112,.112,-.002,.0045,y+.5,y+.612,V,.002,'flrtd');stampa(Y,A,-.106,.106,.0078,y+.505,y+.607,r)}
      foglie(Y,K,F,-.42,.42,-.4,.38,y+.004,3,seed+5,.05);posato(Y,K,F,[[0,0,.254]],y,seed,8)}
  }else{
    const c=scegli([[.12,.075,.045],[.02,.055,.035],[.2,.19,.17],[.055,.06,.066]],h(8)),S=i=>K.sty(C.TRIM,c.map(v=>v*(.85+.3*h(40+i%7))),{g:y,seed:floor(h(9)*200)}),tel=smalto(K,scegli([[.013,.014,.015],[.013,.014,.015],c.map(v=>v*.7),[.19,.195,.2]],h(20)),{g:y,seed:floor(h(21)*200),logoro:.1+.32*h(22)}),rotto=h(23)<.35?0:-1 // (the lowest slat has come off its screw at one end)
    if(M)scatola(M,F,-.54,.54,-.28,.28,y+.02,y+1.06,S(1),'fblrt')
    if(X){for(let i=0;i<7;i++){const z=y+.06+i*.132;if(i===rotto){const k=h(25)<.5?1:-1;asse(X,at(F,-.55,.304+(k<0?.012:0),z+.061-(k<0?.036:0)),at(F,.55,.304+(k>0?.012:0),z+.061-(k>0?.036:0)),[F.nx,0,F.nz],.118,.025,S(i),.004)}else cassa(X,F,-.555,.555,.29,.316,z,z+.122,S(i),.004,'flrtd');scatola(X,F,-.555,.555,-.316,-.29,z,z+.122,S(i+2),'blrtd');for(const e of [-1,1])cassa(X,F,min(e*.548,e*.574),max(e*.548,e*.574),-.285,.285,z,z+.122,S(i+4),0,e>0?'frbtd':'flbtd')}
      // the hood: sheet steel, sloped to the front, a round hole for bottles and a flap for all else
      const G={ox:F.ox,oz:F.oz,tx:F.nx,tz:F.nz,nx:F.tx,nz:F.tz};lastra(X,G,[[.33,.98],[.33,1.1],[-.05,1.27],[-.33,1.27],[-.33,.98]],-.585,.585,tel,{y,b:.007})}
    const n=unit([F.nx*.17,.38,F.nz*.17]),q=(a,b)=>at(F,a,.33-.38*b,y+1.1+.17*b)
    if(X){const s=unit(piu(q(0,1),q(0,0),-1));for(const e of [-1,1]){const r=foglio({atl},e<0?'riciclo':'rifiuti2',.32,.26,e<0?freccia:scritta('TRASH','#17191b','#e8e6dc','no household waste'),260),A={ox:F.ox+F.nx*.33,oz:F.oz+F.nz*.33,tx:F.tx,tz:F.tz,nx:F.nx,nz:F.nz};stampa(X,A,e*.28-.16,e*.28+.16,-.002,y+.46,y+.72,r);const B={ox:F.ox-F.nx*.33,oz:F.oz-F.nz*.33,tx:-F.tx,tz:-F.tz,nx:-F.nx,nz:-F.nz};stampa(X,B,e*.28-.16,e*.28+.16,-.002,y+.46,y+.72,r)}}
    if(Y){const buco=K.sty(C.DARK,[.004,.004,.005]),v=(a,b,k=0)=>piu(q(a,b),n,k)
      giro(Y,v(-.28,.5,.001),n,[[.115,0],[.115,.012],[.1,.014],[.094,.008],[.094,.003],[0,.003]].map((k,i)=>i>3?[...k,buco]:k),22,{...tel,logoro:.4})
      asse(Y,v(.13,.5,.004),v(.43,.5,.004),n,.26,.014,{...tel,logoro:.35},.004);asse(Y,v(.2,.24,.022),v(.36,.24,.022),n,.02,.018,fe,.004);for(const e of [.13,.43])tubo(Y,[v(e-.02,.83,.012),v(e+.02,.83,.012)],.009,7,fe)
      for(let i=0;i<7;i++)for(const e of [-.5,0,.5])borchia(Y,at(F,e,.316,y+.12+i*.132),[F.nx,0,F.nz],.006,.003,fe,6)
      const R_=gira(F,0,0,PI);for(const G of [F,R_])for(const e of [-.02,.02])scatola(Y,G,e*.4-.0025,e*.4+.0025,.316,.3195,y+.06,y+.97,buco,'f');for(const e of [-.5,.5])for(const z of [.24,.78])cassa(Y,R_,e-.03,e+.03,.316,.324,y+z-.035,y+z+.035,fe,.002);cassa(Y,R_,.045,.075,.316,.332,y+.52,y+.6,fe,.004);for(let j=0;j<7;j++)for(const e of [-.42,.42])borchia(Y,at(R_,e,.316,y+.12+j*.132),[R_.nx,0,R_.nz],.006,.003,fe,6)
      // paper on one side in four, stickers here and there, each where somebody happened to stand
      const primo=floor(h(10)*5);for(const [i,G] of [F,R_].entries())if(h(26+i)<.25){const k=(primo+i*2)%5,[u,z]=scegli([[0,.63],[-.28,.195],[.28,.2],[.01,.3]],h(28+i));manifesto(Y,G,u+.03*(h(30+i)-.5),.3225,y+z+.05*(h(32+i)-.5),.2,.265,foglio({atl},'avviso'+k,.22,.29,AVVISI[k],300),seed+i*5,.24*(h(34+i)-.5))}
      for(let i=0;i<3;i++){if(h(40+i)>.42)continue;const k=floor(h(44+i)*4),[w,l,f]=ADESIVI[k],r=foglio({atl},'adesivo'+k,w,l,f,300),t=.5*(h(48+i)-.5),lato=floor(h(52+i)*4),z=y+[.86,.3,.6][floor(h(56+i)*3)],G=lato<1?F:lato<2?R_:gira(F,0,0,lato<3?PI/2:-PI/2),u=lato<2?(h(60+i)<.5?-.03:.44)*(h(64+i)<.5?1:-1):.16*(h(60+i)-.5);quadro(Y,at(G,u,lato<2?.3235:.5768,z),[G.nx,0,G.nz],[G.tx*sin(t),cos(t),G.tz*sin(t)],w,l,r)}
      if(h(36)<.2)bicchiere(Y,K,at(F,(h(37)<.5?-1:1)*(.2+.27*h(38)),-.12-.14*h(39),y+1.2715),seed+3);foglie(Y,K,F,-.5,.5,-.3,-.08,y+1.2715,1+floor(h(70)*5),seed+4,.05);foglie(Y,K,F,-.7,.7,.34,.55,y+.004,4,seed+9,.05);posato(Y,K,F,[[0,0,[.556,.317]]],y,seed,10,1)}
  }
}
cestino.piede=[.25,-.25,1.1,.6];cestino.urto={tipo:'bidone',what:'latta',m:48,hold:260}

// ---- a row of newspaper boxes, their windows to o+. Coin racks of enamelled steel on a foot, between them the light plastic ones of the free papers.
// one .51 wide, 1.24 high. For each: M 14, X 120, Y 520
const TESTE=[['THE LAKE COURIER',[.02,.085,.29],'#f2f2ee','50¢'],['MOUNTAIN POST',[.36,.02,.016],'#f6f2e4','$1.00'],['HUDSON SENTINEL',[.015,.1,.055],'#f3e6b0','75¢'],['REAL ESTATE',[.6,.36,.02],'#1b2c55','FREE'],['PENNY SHOPPER',[.58,.57,.54],'#a01c1c','FREE'],['CATSKILL WHEELS',[.03,.03,.034],'#e8c23c','FREE']]
const insegna=(t,c,ink,prezzo)=>(g,W,H)=>{g.clearRect(0,0,W,H);const w=t.split(' ');if(w.length>2){riga(g,w.slice(0,-1).join(' '),SERIF,W/2,H*.27,W*.86,H*.26,ink);riga(g,w.at(-1),SERIF,W/2,H*.6,W*.86,H*.34,ink)}else{riga(g,w[0],FAT,W/2,H*.27,W*.86,H*.28,ink);riga(g,w[1]||'',FAT,W/2,H*.6,W*.86,H*.32,ink)}g.fillStyle=ink;g.fillRect(W*.07,H*.8,W*.86,H*.02);riga(g,prezzo,SANS,W/2,H*.9,W*.5,H*.12,ink)}
// lettering without a ground of its own: what is clear in the print shows the paint c
const su=c=>({code:C.SIGN,col:c.map(v=>v*.95),paint:0,g:-1e4,e:1e4,seed:0})
export function giornali({M,X,Y},K,F,u,o,y,{seed=0,n=3,atl}={}){
  giornali.piede=[.3*n-.1,.19,1.2,.6];const W3={M,X,Y},h0=k=>K.hash(seed*1.37+2.9,k),k0=floor(h0(1)*6);F=gira(F,u,o,0)
  for(let i=0;i<n;i++){const h=k=>K.hash(seed*2.9+i*5.1+1,k),j=(k0+i*(k0&1?5:1))%6,[t,c,ink,prezzo]=TESTE[j],libero=prezzo==='FREE',G=gira(F,(i-(n-1)/2)*.6+.04*(h(1)-.5),.05*(h(2)-.5),.16*(h(3)-.5)+(h(4)<.12?.25:0)),l=.02*(h(5)-.5),m=.03*(h(6)-.5),M_=pende(W3.M,G,y,l,m),X_=pende(W3.X,G,y,l,m),Y_=pende(W3.Y,G,y,l,m)
    if(W3.Y)posato(W3.Y,K,G,[[0,0,libero?[.205,.172]:[.19,.19]]],y,seed+i*7,3);const S=libero?K.sty(C.TRIM,c,{g:y,seed:floor(h(7)*200)}):smalto(K,c,{g:y,seed:floor(h(7)*200),logoro:.09}),V={...S,logoro:.3,basso:[y,.12,.24]},fe=nudo(K,ZINCO,{logoro:.3}),nero=K.sty(C.DARK,[.012,.013,.014]),r=foglio({atl},'testata'+j,.4,.2,insegna(t,c,ink,prezzo),240),p=foglio({atl},'prima'+j%4,.3,.2,prima(j),300)
    const w=libero?.21:.252,pr=libero?.19:.205
    if(!libero){
      if(M_){scatola(M_,G,-w+.014,w-.014,-pr+.014,pr-.045,y+.48,y+1.22,S,'fblrtd');scatola(M_,G,-.035,.035,-.035,.035,y,y+.48,S,'fblr')}
      if(X_){cassa(X_,G,-w,w,-pr,pr,y+.46,y+1.04,S,.012);cassa(X_,G,-w+.02,w-.02,-pr+.01,pr-.03,y+1.04,y+1.24,S,.014,'fblrt');cassa(X_,G,-.05,.05,-.05,.05,y+.02,y+.46,V,.006,'fblr');cassa(X_,G,-.19,.19,-.19,.19,y-.01,y+.022,{...S,logoro:.36,basso:[y,.1,.2]},.006,'fblrt')
        stampa(X_,G,-.14,.14,pr+.0115,y+.735,y+.735+.187,p);const A={ox:G.ox+G.nx*(pr-.03),oz:G.oz+G.nz*(pr-.03),tx:G.tx,tz:G.tz,nx:G.nx,nz:G.nz};const Z=su(c);stampa(X_,A,-.2,.02,.0115,y+1.09,y+1.2,r,Z);stampa(X_,G,-.2,.2,pr+.0115,y+.49,y+.67,r,Z);stampa(X_,gira(G,0,0,PI),-.2,.2,pr+.0115,y+.68,y+.86,r,Z)}
      if(Y_){const z0=y+.7,z1=y+.96,f=pr+.004;for(const [a,b,e,d] of [[-.215,.215,z1,z1+.034],[-.215,.215,z0-.014,z0+.02],[-.215,-.181,z0+.02,z1],[.181,.215,z0+.02,z1]])cassa(Y_,G,a,b,pr-.001,pr+.022,e,d,V,.005,'flrtd');scatola(Y_,G,-.181,.181,pr+.0032,pr+.0065,z0+.02,z1,nero,'f')
        // handle, coin slots, the plate with the price, a lock, hinges and the feet's bolts
        tubo(Y_,[[-.07,.02],[-.07,.05],[-.05,.058],[.05,.058],[.07,.05],[.07,.02]].map(([a,b])=>at(G,a,pr+b,z1+.017)),.0065,7,fe);cassa(Y_,G,.05,.19,pr-.032,pr-.012,y+1.075,y+1.2,fe,.004,'flrt');for(const e of [.08,.12,.16])scatola(Y_,G,e-.002,e+.002,pr-.012,pr-.0088,y+1.15,y+1.18,nero,'f');giro(Y_,at(G,.12,pr-.012,y+1.11),[G.nx,0,G.nz],[[.016,0],[.016,.006],[.012,.012],[0,.012]],10,fe)
        for(const e of [-1,1]){tubo(Y_,[at(G,e*.18-.03,pr+.012,z0-.018),at(G,e*.18+.03,pr+.012,z0-.018)],.008,6,fe);for(const g of [-1,1])bullone(Y_,at(G,e*.155,g*.155,y+.022),SU,.012,.01,{...fe,logoro:.85})}
        for(const e of [-w+.03,w-.03])borchia(Y_,at(G,e,pr,y+.5),[G.nx,0,G.nz],.006,.003,fe,6)
        const a=foglio({atl},'adesivo1',.09,.09,(g,W,H)=>{g.fillStyle='#e6e2d8';g.fillRect(0,0,W,H);riga(g,'YARD SALE',SANS,W*.4,H*.3,W*.7,H*.2,'#b22')},520);if(h(9)<.6)stampa(Y_,G,-.21,-.14,pr+.0035,y+.52+.05*h(10),y+.59+.05*h(10),a);foglie(Y_,K,G,-w+.05,w-.06,-pr+.03,pr-.06,y+1.2415,h(11)<.5?1:2,seed+i,.045)}
    }else{ // blown in one piece out of plastic: round shoulders, a flap with a window, a stone in its foot
      const D={ox:G.ox,oz:G.oz,tx:G.nx,tz:G.nz,nx:G.tx,nz:G.tz},prof=[[.17,0],[.19,.03],[.185,.6],[.19,.78],[.12,1.02],[.06,1.07],[-.13,1.07],[-.185,1.02],[-.19,.03],[-.17,0]]
      if(M_)scatola(M_,G,-w+.016,w-.016,-pr+.02,pr-.05,y,y+1.0,S,'fblrt');if(X_){lastra(X_,D,prof,-w,w,S,{y,b:.022,vivo:.5});stampa(X_,G,-.17,.17,pr+.0105,y+.3,y+.47,r,su(c))}
      const f=(a,b,k=0)=>at(G,a,.19-.07*b+k*.96,y+.78+.24*b+k*.28);if(Y_){const n=unit([G.nx*.96,.28,G.nz*.96]);asse(Y_,f(-.165,.5,.004),f(.165,.5,.004),n,.215,.012,V,.004);asse(Y_,f(-.13,.5,.0095),f(.13,.5,.0095),n,.15,.008,nero,.001);if(p){const e=[f(-.115,.3,.0168),f(.115,.3,.0168),f(-.115,.72,.0168),f(.115,.72,.0168)],dr=G.tx*G.nz-G.tz*G.nx>0,[x0,x1]=dr?[p[0],p[2]]:[p[2],p[0]];manto(Y_,[[e[0],e[1]],[e[2],e[3]]],[[n,n],[n,n]],[[[x0,p[1]*32],[x1,p[1]*32]],[[x0,p[3]*32],[x1,p[3]*32]]],{code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0})}
        cassa(Y_,G,-.05,.05,.196,.212,y+.79,y+.808,V,.004);for(const e of [.12,.2,.55])tubo(Y_,[at(G,-w+.02,.189,y+e),at(G,w-.02,.189,y+e)],.006,5,S,{tappi:false});foglie(Y_,K,G,-.12,.12,-.12,.02,y+1.072,1,seed+i*3,.05)}}
  }
  if(Y){foglie(Y,K,F,-n*.3-.1,n*.3+.1,-.4,.45,y+.004,3+n,seed+3,.05);if(h0(5)<.4&&n<4){const e=gira(F,n*.3+.28,.06,.4*(h0(6)-.5));for(let i=0;i<5;i++)cassa(Y,e,-.15+.006*h0(10+i),.15+.006*h0(20+i),-.1,.1,y+.004+i*.024,y+.026+i*.024,K.sty(C.TRIM,[.44,.43,.39]),.004,'fblrt');for(const s of [0,1])piattina(Y,(s?[[0,-.106,0],[0,-.106,.126],[0,.106,.126],[0,.106,0]]:[[-.158,0,0],[-.158,0,.1268],[.158,0,.1268],[.158,0,0]]).map(([a,b,c])=>at(e,a,b,y+c)),s?[e.tx,0,e.tz]:[e.nx,0,e.nz],.012,.0015,K.sty(C.TRIM,[.75,.72,.6]),{tappi:false})}}
}
giornali.piede=[.3,.22,1.2,.6];giornali.urto={tipo:'lamiera',what:'latta',m:45,hold:240}

// ---- a tub of autumn: half a whiskey barrel, a box of planks or a cast iron urn with mums, grass, runners and a small pumpkin. M 40, X 420, Y 2300
export function fioriera({M,X,Y},K,F,u,o,y,{seed=0,tipo}={}){
  const h=k=>K.hash(seed*2.6+3.1,k),t=tipo??(h(1)<.5?0:h(1)<.75?1:2);F=gira(F,u,o,TAU*h(2)*(t===1?0:1));const c=at(F,0,0,y),W3={M,X,Y};let R=.29,H=.43
  if(t===0){const leg=i=>K.sty(L.LUMBER,scegli([[.24,.2,.17],[.27,.27,.26]],h(3)).map(v=>v*(.75+.5*h(50+i))),{g:y,seed:floor(h(4)*200)}),fe=nudo(K,[.12,.1,.09],{g:y,logoro:.7}),n=16,prof=[[.242,0],[.266,.12],[.283,.26],[.291,.43]]
    if(M)torre(M,F,0,0,y,[[.225,0],[.27,.4]],7,leg(1));if(X){for(let i=0;i<n;i++){const S=leg(i%9),a=TAU*i/n,b=TAU*(i+1)/n-.012,P=[],N=[],T=[];for(const [r,z] of prof){P.push([a,b].map(g=>at(F,cos(g)*r,sin(g)*r,y+z)));N.push([a+.05,b-.05].map(g=>unit([F.tx*cos(g)+F.nx*sin(g),-.1,F.tz*cos(g)+F.nz*sin(g)])));T.push([[z,a*.28],[z,b*.28]])}manto(X,P,N,T,S)}
      torre(X,F,0,0,y,[[.291,.43],[.268,.432],[.262,.36],[0,.36]],16,leg(2));for(const [r,z] of [[.262,.075],[.294,.36]])torre(X,F,0,0,y,[[r-.012,z-.024],[r-.004,z-.022],[r+.001,z+.022],[r-.007,z+.024]].map(([a,b])=>[a+.008,b]),16,fe)}
    if(Y){torre(Y,F,0,0,y,[[.275,.195],[.2845,.197],[.288,.232],[.279,.234]],20,fe);for(const [r,z] of [[.272,.075],[.2895,.215],[.3035,.36]])for(const e of [-.012,.012])borchia(Y,at(F,cos(.4+e/r)*r,sin(.4+e/r)*r,y+z),[F.tx*cos(.4)+F.nx*sin(.4),0,F.tz*cos(.4)+F.nz*sin(.4)],.005,.003,fe,6)}
  }else if(t===1){const S=i=>K.sty(L.LUMBER,scegli([[.3,.28,.25],[.22,.2,.18]],h(5)).map(v=>v*(.8+.4*h(60+i))),{g:y,seed:floor(h(6)*200),}),a=.34;R=.3;H=.46;if(M)scatola(M,F,-a+.015,a-.015,-a+.015,a-.015,y+.02,y+.42,S(0),'fblr')
    if(X){for(let i=0;i<3;i++){const z=y+.035+i*.14;for(const [f,g] of [['f',0],['l',1],['b',2],['r',3]]){const G=gira(F,0,0,g*PI/2);cassa(X,G,-a,a,a-.022,a,z,z+.132,{...S(i*4+g),du:h(70+i*4+g)},.004,'flrtd')}}for(let g=0;g<4;g++){const G=gira(F,0,0,g*PI/2);cassa(X,G,a-.045,a+.016,a-.045,a+.016,y,y+.47,S(15+g),.006,'flrt');asse(X,at(G,-a-.03,a-.012,y+.482),at(G,a+.03,a-.012,y+.482),SU,.085,.026,S(20+g),.005)};scatola(X,F,-a+.03,a-.03,-a+.03,a-.03,y+.3,y+.4,K.sty(C.CORE,[.03,.02,.014]),'t')}
    if(Y)for(let g=0;g<4;g++){const G=gira(F,0,0,g*PI/2);for(let i=0;i<3;i++)for(const e of [-1,1])borchia(Y,at(G,e*(a-.015),a+.016,y+.1+i*.14),[G.nx,0,G.nz],.005,.0025,nudo(K,ZINCO,{logoro:.9}),6)}
  }else{const S=smalto(K,scegli([[.012,.013,.014],[.45,.44,.4],[.014,.035,.025]],h(7)),{g:y,seed:floor(h(8)*200),logoro:.3}),p=[[.2,0],[.2,.05],[.17,.062],[.105,.1],[.08,.16],[.092,.2],[.13,.225],[.2,.27],[.25,.35],[.265,.45],[.26,.5],[.29,.525],[.318,.54],[.32,.556],[.29,.556],[.262,.5],[0,.5]];R=.29;H=.54;if(M)torre(M,F,0,0,y,[[.16,0],[.07,.15],[.24,.36],[.27,.52]],6,S);if(X)torre(X,F,0,0,y,p.filter((_,i)=>![1,5,10,13].includes(i)),14,S);if(Y){torre(Y,F,0,0,y,p.slice(0,14),24,S,{cr:.0032});const c_=at(F,0,0,0);for(let i=0;i<14;i++){const a=TAU*i/14;tubo(Y,[[.215,.275],[.258,.35],[.272,.44]].map(([r,z])=>at(F,cos(a)*r,sin(a)*r,y+z)),[.003,.009,.004],4,{...S,logoro:.45},{tappi:false})}}}
  const q=(a,r,z)=>[c[0]+cos(a)*r,y+z,c[2]+sin(a)*r],a0=TAU*h(9),k=floor(h(10)*5),n=3
  for(let i=0;i<n;i++){const a=a0+TAU*i/n;cuscino(W3,K,q(a,R*.46,H-.09),R*(.56+.12*h(11+i)),.24+.05*h(14+i),MUMS[(k+i*2)%5],seed+i*4)}
  if(X)for(let i=0;i<1;i++){const a=a0+PI/3;const S=K.sty(C.PUMPKIN,[.5,.17,.03],{seed:floor(h(17)*190)}),p=q(a,R*.62,H-.045);piccola(X,p,.082,S,9,5);if(Y)piccola(Y,p,.0855,S,18,8)}
  if(Y){ciuffo(Y,K,q(0,0,H-.04),.26,.62,26,seed+2);for(let i=0;i<7;i++){const a=a0+TAU*(i+.6*h(20+i))/7;viticcio(Y,K,q(a,R*.95,H+.012),[cos(a),0,sin(a)],.14+.2*h(30+i),seed+i*5,i%2?[.16,.19,.03]:[.05,.085,.03])}
    for(let i=0;i<1;i++)cavolo(Y,K,q(a0+PI/3+(i?1:-1)*.95,R*.8,H-.01),.085,seed+i);foglie(Y,K,F,-.55,.55,-.5,.5,y+.004,5,seed+8,.05);posato(Y,K,F,[[0,0,t===0?.243:t===1?[.352,.352]:.2]],y,seed,7)}
}
fioriera.piede=[.3,-.3,.6,.6];fioriera.urto={tipo:'vaso',what:'fiore',m:80,hold:120}
// a small pumpkin lying at p (its foot), r across half
export function piccola(W,p,r,S,n=14,m=7){const P=[],N=[],T=[],g=(t,a)=>{const s=sin(t),k=1+.055*(abs(cos(a*4.5))-.5)*s;return [p[0]+cos(a)*s*r*k,p[1]+r*.74*(1-cos(t)*(1-.18*(1-s)**2)),p[2]+sin(a)*s*r*k]};for(let j=0;j<=m;j++){const t=PI*(1-j/m),a_=[],b_=[],t_=[];for(let i=0;i<=n;i++){const a=TAU*i/n,q=g(t,a);a_.push(q);let v=unit(croce(piu(g(t,a+.02),g(t,a-.02),-1),piu(g(max(.001,t-.02),a),g(min(PI-.001,t+.02),a),-1)));if(v[0]*(q[0]-p[0])+v[1]*(q[1]-p[1]-r*.7)+v[2]*(q[2]-p[2])<0)v=v.map(x=>-x);b_.push(j===0?[0,-1,0]:j===m?SU:v);t_.push([10*i/n,1-t/PI])}P.push(a_);N.push(b_);T.push(t_)}manto(W,P,N,T,S)
  tubo(W,[[p[0],p[1]+r*1.42,p[2]],[p[0]+r*.05,p[1]+r*1.62,p[2]],[p[0]+r*.2,p[1]+r*1.78,p[2]+r*.08]],[r*.15,r*.09,r*.1],n>12?6:4,{...S,code:C.TRIM,col:[.16,.13,.05]})}
// ornamental cabbage: rings of frilled leaves, cream or purple within
function cavolo(W,K,p,r,seed){const c=K.hash(seed,71)<.5?[.42,.12,.3]:[.62,.6,.44],o=[.09,.16,.1];for(let j=0;j<4;j++){const n=5+j*2,e=r*(.25+.25*j),z=.05-.012*j;for(let i=0;i<n;i++){const a=TAU*(i+.5*(j&1))/n+seed,d=[cos(a),0,sin(a)],s=[-d[2],0,d[0]],b=(x,y)=>piu(piu(piu(p,d,e*.3+x*r*.5),s,y*r*.3),SU,z+.03*x*x*(4-j)/2+.012*abs(y)),S=K.sty(C.TRIM,c.map((v,k)=>v+(o[k]-v)*(j/3)**1.2));for(const f of [1])manto(W,[[b(0,-.35),b(0,0),b(0,.35)],[b(.6,-1),b(.65,0),b(.6,1)],[b(1,-.6),b(1.08,0),b(1,.6)]],Array.from({length:3},()=>[-1,0,1].map(q=>unit(piu(piu(SU,d,-.5),s,-q*.4)).map(v=>v*f))),[[[0,0],[.02,0],[.04,0]],[[0,.05],[.02,.05],[.04,.05]],[[0,.08],[.02,.08],[.04,.08]]],S)}}}
idrante.piede=[.17,-.17,.8,.6];idrante.urto={tipo:'idrante',what:'ferro',m:90,hold:1250};cassettaPosta.piede=[.27,.3,1.25,.6];cassettaPosta.urto={tipo:'lamiera',what:'latta',m:85,hold:900};cassetteRurali.urto={tipo:'cassetta',what:'latta',m:40,hold:260}

// ---- a print on any plane: c its middle, n where it looks, su its upward side, w by h metres, r its place in the atlas
export function quadro(W,c,n,su_,w,h,r,S){if(!r||!W)return;n=unit(n);const e1=unit(piu(su_,n,-(su_[0]*n[0]+su_[1]*n[1]+su_[2]*n[2]))),e0=croce(e1,n),q=(a,b)=>piu(piu(c,e0,a*w/2),e1,b*h/2);manto(W,[[q(-1,-1),q(1,-1)],[q(-1,1),q(1,1)]],[[n,n],[n,n]],[[[r[0],r[1]*32],[r[2],r[1]*32]],[[r[0],r[3]*32],[r[2],r[3]*32]]],S||{code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0})}
// things that lie in the road follow it: quota(x,z) its height there. Without it they lie level at y
const posa=(W,quota,y)=>{if(!W||!quota)return W;const Q=Object.create(W);Q.vtx=(p,n,u,v,S,iy,iz)=>W.vtx([p[0],p[1]+quota(p[0],p[2])-y,p[2]],n,u,v,S,iy,iz);return Q}

// ---- parking meters, one or two heads on a pipe, 1.4 m; the dial to o+. M 24, X 210, Y 900
const quadrante=k=>(g,W,H)=>{g.fillStyle='#e9e7dc';g.fillRect(0,0,W,H);g.strokeStyle='#222';g.lineWidth=max(1,H*.015);for(let i=0;i<=12;i++){const a=PI*(1.08+.84*i/12),r=H*(i%3?.7:.62);g.beginPath();g.moveTo(W/2+cos(a)*r,H*.92+sin(a)*r);g.lineTo(W/2+cos(a)*H*.8,H*.92+sin(a)*H*.8);g.stroke()}
  if(k){g.fillStyle='#c4161c';g.fillRect(W*.16,H*.42,W*.68,H*.3);riga(g,'EXPIRED',SANS,W/2,H*.57,W*.6,H*.22,'#fff')}else{g.strokeStyle='#c4161c';g.lineWidth=H*.035;g.beginPath();g.moveTo(W/2,H*.92);g.lineTo(W*.36,H*.26);g.stroke();riga(g,'2 HOUR',SANS,W/2,H*.62,W*.5,H*.14,'#222')}const q=g.createLinearGradient(0,0,W,H);q.addColorStop(0,'rgba(255,255,255,.5)');q.addColorStop(.38,'rgba(255,255,255,.06)');q.addColorStop(.42,'rgba(20,30,40,.18)');q.addColorStop(1,'rgba(20,30,40,.3)');g.fillStyle=q;g.fillRect(0,0,W,H)}
export function parchimetro({M,X,Y},K,F,u,o,y,{seed=0,n=1,atl}={}){
  const h=k=>K.hash(seed*2.1+1.7,k),storto=h(1)<.2?.09:.025;F=gira(F,u,o,.24*(h(2)-.5));const l=storto*(h(3)-.5)*2,m=storto*(h(4)-.5)*2;M=pende(M,F,y,l,m);X=pende(X,F,y,l,m);Y=pende(Y,F,y,l,m)
  const c=scegli([[.2,.21,.22],[.045,.05,.055],[.02,.06,.04]],h(5)),S=smalto(K,c,{seed:floor(h(6)*200),logoro:.2}),P=nudo(K,ZINCO,{g:y,seed:floor(h(7)*200),logoro:.3}),fe=nudo(K,ZINCO,{logoro:.15}),nero=K.sty(C.DARK,[.01,.011,.013]),f=[F.nx,0,F.nz]
  if(M)torre(M,F,0,0,y,[[.02,-.05],[.02,1.1]],4,P);if(X){torre(X,F,0,0,y,[[.03,-.05],[.03,1.09]],9,P);torre(X,F,0,0,y,[[.05,-.01],[.05,.014],[.034,.03]],9,{...P,logoro:.7})}
  if(n>1&&X){tubo(X,curva([[-.125,1.16],[-.12,1.1],[-.07,1.055],[0,1.045],[.07,1.055],[.12,1.1],[.125,1.16]].map(([a,b])=>at(F,a,0,y+b)),1),.025,7,S);if(Y)giro(Y,at(F,0,0,y+1.0),SU,[[.034,0],[.036,.004],[.036,.07],[.03,.076]],12,S)}
  const cassa_=[[-.05,0],[.05,0],[.06,.014],[.062,.118],[-.062,.118],[-.06,.014]],testa=[[-.064,.116],[.064,.116],[.078,.14],...Array.from({length:9},(_,i)=>[cos(PI*i/8)*.078,.232+sin(PI*i/8)*.078]),[-.078,.14]]
  for(const e of n>1?[-.125,.125]:[0]){const G=gira(F,e,0,(e?.12*(h(8+e*8)-.5):0)),z=y+(n>1?1.16:1.09),st=k=>K.hash(seed+e*9,k)
    if(M)scatola(M,G,-.056,.056,-.03,.03,z+.012,z+.27,S,'fblrt')
    if(X){lastra(X,G,cassa_,-.052,.052,S,{y:z,b:.01});lastra(X,G,testa,-.046,.046,S,{y:z,b:.016,vivo:.6});for(const s of [1,-1])quadro(X,at(G,0,s*.0565,z+.245),[G.nx*s,0,G.nz*s],SU,.104,.074,foglio({atl},'metro'+(st(1)<.4?1:0),.104,.074,quadrante(st(1)<.4),420))}
    if(Y){for(const s of [1,-1]){const A=s>0?G:{ox:G.ox,oz:G.oz,tx:-G.tx,tz:-G.tz,nx:-G.nx,nz:-G.nz};for(const [a,b,c_,d] of [[-.06,.06,.283,.291],[-.06,.06,.2,.208],[-.06,-.052,.208,.283],[.052,.06,.208,.283]])cassa(Y,A,a,b,.045,.0615,z+c_,z+d,fe,.002,'flrtd')}
      // the slot, the handle to wind it, the round door to the coins, what it costs
      cassa(Y,G,-.03,.03,.045,.0515,z+.146,z+.19,fe,.003,'flrtd');scatola(Y,G,-.012,.012,.0515,.0547,z+.17,z+.173,nero,'f');giro(Y,at(G,.038,.046,z+.168),f,[[.013,0],[.013,.012],[.01,.016],[0,.016]],9,fe);tubo(Y,[at(G,.038,.06,z+.168),at(G,.05,.066,z+.15),at(G,.055,.066,z+.136)],[.005,.005,.006],6,fe)
      giro(Y,at(G,0,.052,z+.062),f,[[.036,0],[.036,.0035],[.032,.0055],[.01,.0055],[.009,.003],[0,.003]],16,fe);scatola(Y,G,-.0015,.0015,.0553,.0585,z+.055,z+.069,nero,'f')
      quadro(Y,at(G,0,-.0555,z+.06),f.map(v=>-v),SU,.08,.07,foglio({atl},'tariffa',.08,.07,(g,W,H)=>{g.fillStyle='#e9ebe6';g.fillRect(0,0,W,H);g.fillStyle='#15603a';g.fillRect(0,0,W,H*.3);riga(g,'2 HR LIMIT',SANS,W/2,H*.16,W*.9,H*.2,'#fff');riga(g,'25¢ = 30 MIN',SANS,W/2,H*.48,W*.88,H*.17,'#17231c');riga(g,'9 AM – 6 PM',SANS,W/2,H*.7,W*.8,H*.15,'#17231c');riga(g,'EXCEPT SUNDAY',SANS,W/2,H*.88,W*.8,H*.11,'#17231c')},460));for(const a of [-1,1])borchia(Y,at(G,a*.0615,0,z+.05),[G.tx*a,0,G.tz*a],.006,.003,fe,6)}}
  if(Y){posato(Y,K,F,[[0,0,.05]],y,seed,4);if(h(9)<.3){const p=at(F,0,.034,y+.9);manto(Y,[[at(F,-.03,.0335,y+.82),at(F,.03,.0335,y+.82)],[at(F,-.03,.0335,y+.95),at(F,.03,.0335,y+.95)]],[[f,f],[f,f]],[[[0,0],[.06,0]],[[0,.13],[.06,.13]]],K.sty(C.TRIM,[.55,.53,.46]))}}
}
parchimetro.piede=[.05,-.05,1.3,.4];parchimetro.urto={tipo:'paletto',what:'ferro',m:22,hold:420}

// ---- a bicycle as people here ride to the shop: a cruiser with mudguards and a basket. It stands along u, its middle at u,o; lean: how far it leans to o+
export function bici({M,X,Y},K,F,u,o,y,{seed=0,lean=.1}={}){
  const h=k=>K.hash(seed*3.7+2.2,k);F=gira(F,u,o,0);M=pende(M,F,y,0,lean);X=pende(X,F,y,0,lean);Y=pende(Y,F,y,0,lean)
  const S=smalto(K,scegli([[.03,.15,.17],[.3,.025,.018],[.55,.5,.38],[.02,.03,.035],[.09,.17,.07]],h(1)),{logoro:.1}),cromo=nudo(K,[.5,.51,.52],{logoro:.12}),nero=K.sty(C.DARK,[.012,.012,.013]),pelle=K.sty(C.TRIM,scegli([[.13,.05,.02],[.02,.02,.021]],h(2))),R=.33,a=-.53,b=.53,q=(x,z,s=0)=>at(F,x,s,y+z),side=[F.nx,0,F.nz]
  const ruota=(x,r,n,k=0)=>Array.from({length:n},(_,i)=>q(x+cos(TAU*i/n+k)*r,R+.02+sin(TAU*i/n+k)*r))
  if(M)for(const x of [a,b])tubo(M,ruota(x,R,9),.014,3,nero,{chiuso:true})
  if(M)for(const [p,e] of [[[a,R],[-.12,.3]],[[-.12,.3],[.36,.72]],[[-.12,.3],[-.27,.8]]])tubo(M,[q(...p),q(...e)],.011,3,S,{tappi:false})
  if(X){for(const x of [a,b])tubo(X,ruota(x,R,16),.021,5,nero,{chiuso:true});const t=(P,r,n=6)=>tubo(X,P.map(p=>q(...p)),r,n,S,{tappi:false})
    t([[-.12,.29],[-.3,.86]],.0155);t([[-.12,.29],[.1,.5],[.38,.7]],.019);t([[-.26,.72],[.1,.62],[.37,.78]],.0145);t([[.36,.84],[.39,.66]],.021);for(const s of [-.05,.05]){t([[a,R+.02,s],[-.12,.29,s*.4]],.009,5);t([[a,R+.02,s],[-.27,.74,s*.3]],.008,5);t([[.39,.66,s*.5],[.43,.52,s],[b,R+.02,s]],.0115,5)}
    const P=curva([[.21,1.0,-.33],[.27,1.02,-.29],[.37,1.0,-.14],[.36,.95,0],[.37,1.0,.14],[.27,1.02,.29],[.21,1.0,.33]].map(p=>q(...p)),2);tubo(X,P,.011,6,cromo)}
  if(Y){for(const x of [a,b]){tubo(Y,ruota(x,R-.026,28),.0095,4,cromo,{chiuso:true});tubo(Y,ruota(x,R,28),.0235,6,nero,{chiuso:true});tubo(Y,[q(x,R+.02,-.06),q(x,R+.02,.06)],.012,7,cromo);for(let i=0;i<14;i++){const g=TAU*i/14;nastro(Y,[q(x+cos(g)*.02,R+.02+sin(g)*.02,.025*(i&1?1:-1)),q(x+cos(g+.25)*(R-.03),R+.02+sin(g+.25)*(R-.03))],side,.0025,cromo)}
      // mudguards over the wheels
      const w=[],n=10,g0=x<0?.05:.35,g1=x<0?2.75:2.35;for(let i=0;i<=n;i++){const g=g0+(g1-g0)*i/n;w.push(q(x+cos(g)*(R+.042),R+.02+sin(g)*(R+.042)))}piattina(Y,w,side,.056,.003,S,{tappi:false})}
    // saddle, grips, cranks and pedals, chain guard, stand, bell and lamp
    const c=q(-.31,.93),k=gira(F,-.31,0,0);tubo(Y,[q(-.29,.84),q(-.31,.92)],.012,7,cromo);manto(Y,[[-.15,.09,-.004],[-.1,.105,.012],[0,.062,.02],[.09,.026,.018],[.135,.012,.002]].map(([x,w,z])=>[-1,-.6,0,.6,1].map(e=>at(k,x,e*w,y+.945+z-.03*abs(e)**2.5))),Array.from({length:5},()=>[-1,-.6,0,.6,1].map(e=>unit([side[0]*e*.9,1,side[2]*e*.9]))),[0,1,2,3,4].map(j=>[0,1,2,3,4].map(i=>[i*.04,j*.06])),pelle);lastra(Y,{A:null,...k},[[-.145,.895],[.13,.93],[.13,.944],[-.05,.952],[-.15,.934]],-.03,.03,nero,{y,b:.008})
    for(const s of [-1,1]){tubo(Y,[q(.2,1.0,s*.335),q(.25,1.018,s*.297)],.0165,8,pelle);const g=h(4)*3+(s>0?0:PI),e=[-.12+cos(g)*.165,.29+sin(g)*.165];tubo(Y,[q(-.12,.29,s*.05),q(-.12,.29,s*.075),q(...e,s*.085)],.0085,5,cromo);const d=at(F,e[0],s*.14,0);cassa(Y,{...F,ox:d[0],oz:d[2]},-.045,.045,-.045,.045,y+e[1]-.012,y+e[1]+.012,nero,.004)}
    giro(Y,q(-.12,.29,.052),side,[[.088,0],[.088,.004],[.07,.004],[.066,.001],[0,.001]],16,cromo);lastra(Y,F,[[-.6,.325],[-.56,.3],[-.2,.225],[-.12,.195],[-.045,.215],[-.02,.28],[-.05,.35],[-.12,.375],[-.55,.372],[-.6,.355]],.062,.068,S,{y,b:.002});tubo(Y,[q(-.2,.27,-.03),q(-.27,.1,-.07),q(-.3,.0,-.1)],.008,5,cromo);giro(Y,q(.4,.84,0),[F.tx,.05,F.tz],[[.012,0],[.04,.03],[.046,.07],[.043,.074],[0,.07]],10,cromo)
    // a basket of willow in front, with something from the market
    const G=gira(F,.58,0,0),V=K.sty(C.STRAW,[.3,.19,.09]);for(let j=0;j<5;j++){const z=y+.74+j*.045,w=.13+.011*j,d=.1+.008*j;piattina(Y,[[-d,-w],[d,-w],[d,w],[-d,w],[-d,-w]].map(([e,f])=>at(G,e,f,z)),SU,.038,.006,V,{tappi:false})}scatola(Y,G,-.1,.1,-.13,.13,y+.73,y+.735,V,'td');if(h(5)<.6)cuscino({Y,X:null},K,at(G,0,0,y+.86),.13,.17,scegli(MUMS,h(6)),seed);if(h(5)<.6){const e=at(G,0,0,y+.86);giro(Y,e,SU,[[.09,-.1],[.115,.02]],9,K.sty(C.COTTO,[.3,.11,.06]))}}
}
// ---- a bicycle rack: n hoops of pipe in a line, or one long wave; now and then somebody's bicycle leans on it. M 30n, X 150n, Y 100n + bicycle 1700
export function rastrelliera({M,X,Y},K,F,u,o,y,{seed=0,n=3,mezzo}={}){
  const h=k=>K.hash(seed*2.4+7.1,k),onda=h(1)<.4,S=onda||h(2)<.5?smalto(K,scegli([[.012,.013,.014],[.012,.05,.03],[.02,.05,.16]],h(3)),{g:y,seed:floor(h(4)*200),logoro:.26}):nudo(K,ZINCO,{g:y,seed:floor(h(4)*200),logoro:.16}),fe=nudo(K,ZINCO,{logoro:.7});F=gira(F,u,o,0);const piedi=[]
  const arco=(c,r,z,a,b,k)=>Array.from({length:k+1},(_,i)=>{const g=a+(b-a)*i/k;return [c+cos(g)*r,z+sin(g)*r]}),pt=P=>P.map(([a,b])=>at(F,a,0,y+b))
  if(onda){const p=.3,m=n*2-1,a=-p*m/2,f=k=>{let P=[[a,-.03]];for(let i=0;i<=m;i++){const c=a+p*(i+.5);if(i<m)P=P.concat(i&1?arco(c,p/2,.24,PI,TAU,k):arco(c,p/2,.72,PI,0,k))}P.push([a+p*m,-.03]);return P};if(M)tubo(M,pt(f(3)),.009,3,S,{tappi:false});if(X)tubo(X,pt(f(6)),.03,7,S,{tappi:false});piedi.push(a,a+p*m)}
  else for(let i=0;i<n;i++){const c=(i-(n-1)/2)*.95,P=k=>[[c+.3,-.03],...arco(c,.3,.56,0,PI,k),[c-.3,-.03]];if(M)tubo(M,pt(P(6)),.011,3,S,{tappi:false});if(X)tubo(X,pt(P(12)),.024,7,S,{tappi:false});piedi.push(c-.3,c+.3)}
  if(Y){for(const p of piedi){torre(Y,F,p,0,y,[[.075,0],[.075,.007],[.032,.011]],12,{...S,logoro:.06+.4*h(30+p*7)**2});for(const a of [.8,2.4,4,5.5])bullone(Y,at(F,p+cos(a)*.056,sin(a)*.056,y+.007),SU,.008,.008,fe,6,false)}
    if(h(5)<.45){ // a chain somebody left locked to it
      const c=piedi[0];const P=[];for(let i=0;i<=16;i++){const a=TAU*i/16;P.push(at(F,c+cos(a)*.05,sin(a)*.05,y+.05+.02*sin(a*2+1)))}tubo(Y,P,P.map((_,i)=>i&1?.009:.006),5,K.sty(C.TRIM,[.03,.08,.05]),{tappi:false})}
    foglie(Y,K,F,-n*.45,n*.45,-.3,.3,y+.004,4,seed+2,.05);posato(Y,K,F,piedi.map(p=>[p,0,.075]),y,seed,3)}
  if(mezzo??h(6)<.55)bici({M,X,Y},K,F,(n>1?(h(7)<.5?-1:1)*(n-1)*.475:0)*(onda?.6:1),-.14,y,{seed:seed+3,lean:.115})
}
rastrelliera.piede=[1.3,.06,.85,.25];rastrelliera.urto={tipo:'lamiera',what:'ferro',m:60,hold:1500}

// ---- iron in the road. quota(x,z): the road's height, for a street that climbs. All of it stands 10 mm over the blacktop
// a writer whose faces keep no snow (the mark a porch roof leaves in the paint flag, real-buildings.js, ombreggia): the sewer below is warm, wheels sweep the raised iron, and a
// drain is a hole. Between the lugs snow and rain stay
const nudo_=(W,k=.36)=>{if(!W)return W;const Q=Object.create(W),v=round(110*k);Q.vtx=(...a)=>{const r=W.vtx(...a),i=W.count*4-1,t=W.tint;if(t&&i>0)t[i]=t[i]>127?253-v:2+v;return r};return Q} // (an empty mesh has no tint yet: look for it after the point, not before)
// a manhole cover .61 m across in its ring: a pattern of lugs, worn bright where the wheels go. X 150, Y 900
export function tombino({M,X,Y},K,F,u,o,y,{seed=0,quota,r=.305}={}){
  const h=k=>K.hash(seed*1.9+4.4,k);F=gira(F,u,o,TAU*h(1));X=posa(X,quota,y);Y=posa(Y,quota,y);const S=nudo(K,[.12,.11,.105],{seed:floor(h(2)*200),logoro:.22}),R={...S,logoro:.12+.36*h(5)**2},c=at(F,0,0,y),nero=K.sty(C.DARK,[.004,.004,.004]),B=nudo_(X),T=nudo_(Y)
  if(X)giro(B,c,SU,[[r+.1*min(1,r*4),.001],[r+.066*min(1,r*4),.0125,R],[r+.013,.0125,R]],20,R);if(X)giro(B,c,SU,[[r+.013,.0105],[r-.001,.0105]],20,nero);if(X)giro(X,c,SU,[[r-.001,.0125],[0,.0125]],20,S)
  if(Y){const V={...S,col:[.2,.19,.18],logoro:.12},lug=(a,b,w,d,g)=>cassa(T,gira(F,a,b,g),-w,w,-d,d,y+.0126,y+.0166,V,0,'fblrt')
    if(r<.25){giro(T,c,SU,[[r*.8,.0126],[r*.78,.0162],[r*.68,.0162],[r*.66,.0126]],18,V);quadro(Y,at(F,0,0,y+.0156),SU,[F.nx,0,F.nz],r*1.1,r*.42,foglio({atl:null},'acqua',.2,.07,()=>{}));for(let i=0;i<5;i++)lug((i-2)*r*.2,0,r*.07,r*.2,0)}
    else if(h(3)<.55)for(const [r,n] of [[.265,26],[.215,21],[.165,16],[.115,11]])for(let i=0;i<n;i++){const a=TAU*(i+.5*(n&1))/n;lug(cos(a)*r,sin(a)*r,.0165,.0135,a+PI/2)}
    else for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)if(hypot(i,j)<5.3&&hypot(i,j)>1.6)lug(i*.052,j*.052,.0175,.0175,(i+j)&1?0:PI/4*0)
    if(r>.25)giro(T,c,SU,[[.288,.0126],[.288,.0166],[.28,.0166],[.28,.0126]],28,V);if(r>.25)giro(T,c,SU,[[.07,.0126],[.068,.0162],[0,.0162]],14,V);if(r>.25)for(const a of [.2,PI+.2])giro(T,at(F,cos(a)*.292,sin(a)*.292,y),SU,[[.012,.0198],[0,.0198]],7,nero);foglie(Y,K,F,-.4,.4,-.4,.4,y+.02,2,seed+2,.05)}
}
// a storm drain at the kerb: u,o its middle, grate .91 along the kerb, .61 into the road, bocca: the casting in the kerb, whose face is .36 m behind the middle. X 220, Y 550
export function caditoia({M,X,Y},K,F,u,o,y,{seed=0,quota,bocca=1}={}){
  const h=k=>K.hash(seed*2.7+3.9,k);F=gira(F,u,o-.305,0);X=posa(X,quota,y);Y=posa(Y,quota,y);const S=nudo(K,[.12,.11,.105],{seed:floor(h(2)*200),logoro:.42}),V={...S,logoro:.2},nero=K.sty(C.DARK,[.003,.003,.0035]),z=y+.0125,B=nudo_(X),T=nudo_(Y)
  if(X){scatola(nudo_(X,.9),F,-.425,.425,.035,.575,y,y+.0105,nero,'t');for(const [a,b,c,d] of [[-.46,.46,0,.035],[-.46,.46,.575,.61],[-.46,-.425,.035,.575],[.425,.46,.035,.575]])cassa(B,F,a,b,c,d,y,z+.004,{...S,logoro:.14+.36*h(6)**2},.003,'fblrt');for(let i=0;i<14;i+=2)scatola(B,F,-.398+i*.0612,-.38+i*.0612,.035,.575,y+.0105,z+.0085,V,'lrt')}
  if(Y){for(let i=1;i<14;i+=2)scatola(T,F,-.398+i*.0612,-.38+i*.0612,.035,.575,y+.0105,z+.0085,V,'lrt');for(let i=0;i<14;i++)for(const e of [.2,.39])cassa(T,F,-.38+i*.0612,-.338+i*.0612,e,e+.018,y+.0105,z+.0075,V,.001,'fbt')
    for(let i=0;i<15;i++)foglia(Y,K,at(F,-.5+h(20+i)*1.0,.02+.55*h(40+i)**2,z+.0095+.004*h(60+i)),seed+i*2.3,.05);const p=(a,b,c)=>at(F,a,b,z+c);tubo(Y,[p(-.4,.12,.016),p(-.1,.2,.02),p(.14,.17,.03),p(.3,.24,.022)],[.006,.0055,.004,.002],5,K.sty(C.TRIM,[.12,.08,.05]))}
  if(bocca){if(X)scatola(X,F,-.46,.46,-.052,0,y,z+.0035,{...S,logoro:.3},'t');F=gira(F,0,-.05,0);if(X){lastra(X,F,[[-.46,.0],[-.4,.0],[-.39,.1],[-.35,.115],[.35,.115],[.39,.1],[.4,0],[.46,0],[.46,.165],[-.46,.165]],-.02,.006,{...S,logoro:.35},{y,lati:'f',b:.005});scatola(X,F,-.4,.4,-.03,-.012,y,y+.12,nero,'f');scatola(X,F,-.46,.46,-.17,.001,y+.15,y+.165,{...S,logoro:.35},'t')}
    if(Y)for(const e of [-.2,0,.2])tubo(Y,[at(F,e,-.004,y+.01),at(F,e,-.004,y+.115)],.009,6,S,{tappi:false})}
}
// the plate with domes where a walk comes down to the street, w wide, .61 deep: yellow, brick red or bare cast iron. X 30, Y 2000
export function rampa({M,X,Y},K,F,u,o,y,{seed=0,w=1.22,quota}={}){
  const h=k=>K.hash(seed*1.6+9.2,k);F=gira(F,u,o,0);X=posa(X,quota,y);Y=posa(Y,quota,y);const ferro=h(1)<.35,S=ferro?nudo(K,[.13,.1,.085],{seed:floor(h(2)*200),logoro:.62}):smalto(K,h(1)<.75?[.52,.3,.02]:[.24,.055,.035],{seed:floor(h(2)*200),logoro:.12}),d=.305
  if(X)cassa(X,F,-w/2,w/2,-d,d,y-.02,y+.0125,S,.006,'fblrt');if(Y){const V={...S,logoro:S.logoro*.5,col:S.col.map(v=>v*1.15)},n=max(1,round(w/.066)-1),m=8;for(let i=0;i<=n;i++)for(let j=0;j<=m;j++)giro(Y,at(F,(i-n/2)*.066,(j-m/2)*.066,y+.0125),SU,[[.0155,0],[.0095,.0048],[0,.0048]],4,V,{a0:PI/4,a1:PI/4+TAU});for(const a of [-1,1])for(const b of [-1,1])giro(Y,at(F,a*(w/2-.03),b*(d-.03),y+.0125),SU,[[.012,.0008],[.009,.0035],[0,.0035]],8,nudo(K,ZINCO,{logoro:.5}));foglie(Y,K,F,-w/2,w/2,-d,d,y+.018,3,seed+4,.05)}
}

// ---- boxes of the power and telephone company, their doors to o+: a green transformer on its slab, or a cabinet of the telephone company with
// what children and concerts have stuck on it. M 24, X 260, Y 900
const avviso=(t,s,c,f='#f4f2ea')=>(g,W,H)=>{g.fillStyle=f;g.fillRect(0,0,W,H);g.fillStyle=c;g.fillRect(0,0,W,H*.36);riga(g,t,FAT,W/2,H*.19,W*.9,H*.26,c==='#e87a12'?'#111':'#fff');s.forEach((v,i)=>riga(g,v,SANS,W/2,H*(.5+i*.16),W*.88,H*.13,'#161616'));g.strokeStyle='#111';g.lineWidth=max(1,H*.02);g.strokeRect(0,0,W,H);usura(g,W,H,1.3,t.length)}
const graffito=(g,W,H)=>{g.clearRect(0,0,W,H);g.strokeStyle='rgba(16,16,20,.92)';g.lineCap='round';g.lineJoin='round';g.lineWidth=H*.06;g.beginPath();g.moveTo(W*.06,H*.7);g.bezierCurveTo(W*.1,H*.05,W*.24,H*.1,W*.2,H*.75);g.bezierCurveTo(W*.3,H*.2,W*.42,H*.2,W*.38,H*.72);g.bezierCurveTo(W*.46,H*.35,W*.6,H*.3,W*.52,H*.7);g.bezierCurveTo(W*.7,H*.75,W*.72,H*.15,W*.64,H*.1);g.moveTo(W*.6,H*.44);g.lineTo(W*.95,H*.3);g.stroke()}
// earth that the rain has splashed up a wall: its edge runs out into the paint. a..b along the face at o, from y0 up about l
function schizzo(W,K,F,a,b,o,y0,l,S,seed,col=[.085,.066,.044]){const n=max(3,round((b-a)/.09)),f=[F.nx,0,F.nz],Z=[0,.32,1],c=[1,.55,0].map(k=>({...S,col:mista(S.col,col,k),basso:null,logoro:(S.logoro||0)*(1-k)}));manto(W,Z.map((k,j)=>Array.from({length:n+1},(_,i)=>at(F,a+(b-a)*i/n,o,y0+l*k*(j?.55+.9*K.hash(seed*2.3+i,71+j):1)))),Z.map(()=>Array.from({length:n+1},()=>f)),Z.map(k=>Array.from({length:n+1},(_,i)=>[a+(b-a)*i/n,l*k])),c)}
const schizzi=(W,K,F,w,d,y0,S,seed)=>{for(let i=0;i<4;i++){const G=gira(F,0,0,i*PI/2),[a,b]=i&1?[d,w]:[w,d];if(i)schizzo(W,K,G,-a+.009,a-.009,b+.003,y0+.004,.2,S,seed+i*3)}}
export function armadio({M,X,Y},K,F,u,o,y,{seed=0,atl,tipo}={}){
  const h=k=>K.hash(seed*2.3+5.5,k),t=tipo??(h(1)<.5?0:1),fe=nudo(K,ZINCO,{logoro:.4}),f=[F.nx,0,F.nz];F=gira(F,u,o,.05*(h(2)-.5));const nero=K.sty(C.DARK,[.006,.006,.007]),B=K.sty(L.CONCRETE,[.46,.45,.42],{g:y,seed:floor(h(3)*200)})
  if(!t){const S=smalto(K,[.028,.075,.04].map(v=>v*(.8+.5*h(4))),{g:y,seed:floor(h(5)*200),logoro:.1}),V={...S,logoro:.1,basso:[y+.15,.3,.22]},w=.5,d=.42,z=y+.13
    if(M){K.box(M,F,-.62,.62,-.56,.56,y-.1,y+.115,B,'fblrt');scatola(M,F,-w+.014,w-.014,-d+.014,d-.014,z,z+.86,S,'fblrt')}
    if(X){cassa(X,F,-.64,.64,-.58,.58,y-.1,z,B,.014,'fblrt');const G={ox:F.ox,oz:F.oz,tx:F.nx,tz:F.nz,nx:F.tx,nz:F.tz};cassa(X,F,-w,w,-d,d-.02,z,z+.7,S,.01,'fblr');Y&&schizzi(Y,K,F,w,d-.02,z,S,seed);lastra(X,G,[[d+.02,.5],[d+.02,.7],[d-.1,.93],[-d-.02,.93],[-d-.02,.5]],-w-.02,w+.02,S,{y:z,b:.014});cassa(X,F,-w+.02,w-.02,d-.02,d+.004,z+.03,z+.5,V,.006,'flrtd')
      quadro(X,at(F,-.2,d+.018,z+.3),f,SU,.3,.2,foglio({atl},'avviso-hv',.3,.2,avviso('WARNING',['HIGH VOLTAGE INSIDE','Keep shrubs 10 ft away','from this side'],'#e87a12'),260))}
    if(Y){const n=floor(h(6)*9000)+1000;tubo(Y,[at(F,-w-.022,d+.022,z+.5),at(F,w+.022,d+.022,z+.5)],.005,4,V,{tappi:false});scatola(Y,F,-.0035,.0035,d+.004,d+.0072,z+.035,z+.495,nero,'f');cassa(Y,F,.02,.1,d+.004,d+.03,z+.3,z+.42,V,.004,'flrtd');tubo(Y,[[.045,.31],[.045,.335],[.052,.342],[.068,.342],[.075,.335],[.075,.31]].map(([a,b])=>at(F,a,d+.045,z+b)),.0042,6,fe);cassa(Y,F,.036,.084,d+.034,d+.056,z+.262,z+.312,nudo(K,[.42,.3,.11],{logoro:.1}),.004)
      for(const e of [-w+.06,w-.06])for(const g of [.08,.4]){tubo(Y,[at(F,e-.03,d+.012,z+g),at(F,e+.03,d+.012,z+g)],.008,6,V)}quadro(Y,at(F,.27,d+.0095,z+.16),f,SU,.24,.07,foglio({atl},'palo'+n,.24,.07,(g,W,H)=>{g.fillStyle='#e3b81a';g.fillRect(0,0,W,H);riga(g,'T '+n,SANS,W/2,H*.54,W*.86,H*.8,'#161310');usura(g,W,H,1.4,n%9)},260));foglie(Y,K,F,-w,w,-d,d-.15,z+.932,5,seed+2,.05);foglie(Y,K,F,-.85,.85,-.75,.8,y+.006,5,seed+5,.05);posato(Y,K,F,[[0,0,[.64,.58]]],y,seed,9,1.1)
      for(let i=0;i<8;i++){const a=TAU*(i+h(20+i))/8;ciuffo(Y,K,at(F,cos(a)*.72,sin(a)*.66,y),.1,.16+.12*h(30+i),6,seed+i*7,[.11,.12,.045],.08)}}
  }else{const S=smalto(K,scegli([[.21,.2,.165],[.145,.158,.155],[.115,.14,.115]],h(4)),{g:y,seed:floor(h(5)*200),logoro:.1}),V={...S,logoro:.09,basso:[y+.11,.3,.2]},w=.46,d=.27,z=y+.08
    if(M){K.box(M,F,-.52,.52,-.33,.33,y-.1,y+.065,B,'fblrt');scatola(M,F,-w+.014,w-.014,-d+.014,d-.014,z,z+1.16,S,'fblr')}
    if(X){cassa(X,F,-.54,.54,-.35,.35,y-.1,z,B,.012,'fblrt');cassa(X,F,-w,w,-d,d,z,z+1.16,S,.008,'fblr');Y&&schizzi(Y,K,F,w,d,z,S,seed);scatola(X,F,-w+.007,w-.007,d-.01,d+.0105,z+.026,z+1.134,nero,'f');lastra(X,{ox:F.ox,oz:F.oz,tx:F.nx,tz:F.nz,nx:F.tx,nz:F.tz},[[d+.03,1.14],[d+.03,1.175],[0,1.215],[-d-.03,1.175],[-d-.03,1.14]],-w-.03,w+.03,S,{y:z,b:.006,vivo:.99});for(const e of [-1,1]){const a=e<0?-w+.021:.0085,b=e<0?-.0085:w-.021;cassa(X,F,a,b,d,d+.0215,z+.041,z+1.119,V,.005,'flrtd');Y&&schizzo(Y,K,F,a+.005,b-.005,d+.0245,z+.046,.2,V,seed+e)}
      quadro(X,at(F,-.24,d+.034,z+.92),f,SU,.2,.13,foglio({atl},'tel',.2,.13,avviso('CAUTION',['FIBER OPTIC CABLE','Before digging call 811'],'#e2620f'),300))}
    if(Y){for(const e of [-1,1])for(let i=0;i<7;i++){const g=i<4?z+.12+i*.03:z+.98+(i-4)*.03,a=e<0?-w+.08:.08,p=at(F,0,0,0);asse(Y,at(F,a,d+.025,g),at(F,a+.28,d+.025,g),unit([f[0],.9,f[2]]),.022,.003,V,0,'tb');scatola(Y,F,a,a+.28,d+.02,d+.0246,g-.0095,g-.004,nero,'f')}
      cassa(Y,F,.03,.055,d+.0215,d+.035,z+.5,z+.66,nero,.003,'flrtd');piattina(Y,curva([[.035,.64],[.057,.63],[.061,.58],[.055,.52]].map(([a,b])=>at(F,.0425,d+a-.0,z+b)),2),[F.tx,0,F.tz],.018,.006,fe);for(const e of [-1,1])for(const g of [.16,.58,1.0])tubo(Y,[at(F,e*(w-.012),d+.014,z+g-.03),at(F,e*(w-.012),d+.014,z+g+.03)],.008,6,V)
      const i=floor(h(7)*5),r=foglio({atl},'avviso'+i,.22,.29,AVVISI[i],300);if(h(47)<.45)manifesto(Y,gira(F,-.24,0,.02),.12*(h(48)-.5),d+.0255,z+.36+.14*h(49),.22,.29,r,seed+1);if(h(8)<.55)quadro(Y,at(F,.24,d+.0255,z+.42),f,SU,.3,.17,foglio({atl},'tag',.3,.17,graffito,200),su(S.col));for(let k=0;k<3;k++)quadro(Y,at(F,-.4+.35*h(40+k),d+.0265,z+.3+.5*h(43+k)),f,[F.tx*.3*(h(46+k)-.5),1,F.tz*.3*(h(46+k)-.5)],.07,.07,foglio({atl},'adesivo1',.09,.09,()=>{},520))
      foglie(Y,K,F,-w,w,-d,d,z+1.2,3,seed+2,.05);foglie(Y,K,F,-.7,.7,-.55,.6,y+.006,4,seed+4,.05);posato(Y,K,F,[[0,0,[.54,.35]]],y,seed,9,.9)}
  }
}
armadio.piede=[.6,.5,1.1,.6];armadio.urto={tipo:'serbatoio',what:'ferro',m:420,hold:3600}

// ---- a transformer on a pole of radius r at u,o; it hangs on the side F.n looks to, y the lower edge of its can (about 6.4 m up). Primary fuse and lead above,
// three cables from its flank to the wires. cima: how high over y the high wire runs; giu: metres of ground wire down the pole. M 30, X 330, Y 1500
export function trasformatore({M,X,Y},K,F,u,o,y,{seed=0,r=.13,atl,cima=2.3,giu=3}={}){
  const h=k=>K.hash(seed*1.8+6.1,k),big=h(1)<.35,R=big?.25:.21,H=big?.92:.8,d=r+.11+R;F=gira(F,u,o,0);const S=smalto(K,[.33,.345,.35].map(v=>v*(.85+.3*h(2))),{seed:floor(h(3)*200),logoro:.12}),V={...S,logoro:.4},fe=nudo(K,ZINCO,{logoro:.5}),porc=smalto(K,h(4)<.5?[.1,.035,.02]:[.42,.43,.44],{logoro:0}),nero=K.sty(C.TRIM,[.016,.016,.018]),f=[F.nx,0,F.nz],t=[F.tx,0,F.tz]
  const can=[[0,0],[R*.9,0],[R*.98,.012],[R,.035],[R,H-.055],[R+.014,H-.05],[R+.014,H-.028],[R+.002,H-.024],[R+.016,H-.02],[R+.018,H-.002],[R*.9,H+.02],[R*.45,H+.04],[0,H+.044]]
  if(M)torre(M,F,0,d,y,[[R-.02,.02],[R-.02,H-.02],[0,H+.02]],7,S);if(X){torre(X,F,0,d,y,can.filter((_,i)=>![2,6,7,9,11].includes(i)),14,S);for(const z of [H*.2,H*.78])for(const e of [-1,1])cassa(X,F,e*.05-.008,e*.05+.008,r*.6,d-R+.03,y+z-.035,y+z+.035,V,.003,'fblrtd')
    if(big)for(let i=0;i<9;i++){const a=PI*(.05+.9*i/8);const p=gira(F,cos(a)*R,d+sin(a)*R,a);scatola(X,p,0,.05,-.004,.004,y+H*.16,y+H*.7,S,'fbrtd')}
    quadro(X,at(F,0,d+R+.0105,y+H*.42),f,SU,.12,.075,foglio({atl},'kva'+(big?37.5:h(5)<.5?25:15),.12,.075,(g,W,H_)=>{g.fillStyle='#d8b21c';g.fillRect(0,0,W,H_);riga(g,String(big?37.5:h(5)<.5?25:15),FAT,W/2,H_*.54,W*.86,H_*.82,'#15171a')},300))}
  // porcelain with its skirts, along any way
  const iso=(W,p,dir,l,q,n,k=10)=>{const P=[[q*.62,0]];for(let i=0;i<n;i++){const z=l*(i+.25)/n;P.push([q*.6,z],[q,z+l*.1/n],[q*.96,z+l*.3/n],[q*.58,z+l*.5/n])}P.push([q*.55,l],[0,l]);giro(W,p,dir,P,k,porc)}
  const boc=at(F,-R*.42,d-.02,y+H+.03),su_=unit([t[0]*-.18,1,t[2]*-.18]),taglio=at(F,-.32,r+.14,y+H+.62),punta_=piu(boc,su_,.3)
  if(X){if(Y)iso(Y,boc,su_,.27,.052,3,9);else iso(X,boc,su_,.27,.05,2,6);tubo(X,[at(F,-.05,r*.5,y+H+.66),at(F,-.3,r+.12,y+H+.66)],.014,5,fe)}
  if(Y){giro(Y,piu(boc,su_,.262),su_,[[.03,0],[.036,.01],[.034,.05],[.014,.062],[0,.062]],9,K.sty(C.TRIM,[.13,.13,.14]))
    // the fuse in its cut-out, tilted, with the tube that drops when it has blown; the arrester beside it
    const a=unit([f[0]*.3,1,f[2]*.3]),b=unit([f[0]*.62,1,f[2]*.62]);iso(Y,piu(taglio,a,-.13),a,.27,.04,4,8);const p0=piu(taglio,a,-.14),p1=piu(taglio,a,.16),e0=piu(p0,f,.1),e1=piu(p1,f,.07);tubo(Y,[p0,e0],.008,5,fe);tubo(Y,[p1,e1],.008,5,fe);tubo(Y,[e0,e1],.0125,8,K.sty(C.TRIM,[.2,.12,.07]));giro(Y,e1,unit(piu(e1,e0,-1)),[[.02,-.01],[.02,.02],[.012,.03],[0,.03]],8,fe);tubo(Y,curva([piu(e1,SU,.02),piu(e1,f,.03),piu(e1,SU,-.02)],2),.004,4,fe)
    iso(Y,at(F,R*.3,d-R*.7,y+H+.03),SU,.2,.04,3,8)
    tubo(Y,curva([piu(punta_,su_,.005),piu(punta_,SU,.1),piu(e0,[t[0]*-.03,-.12,t[2]*-.03]),e0],3),.0055,4,nero);tubo(Y,curva([p1,piu(p1,[t[0]*-.06,.22,t[2]*-.06]),at(F,-.16,r+.06,y+cima-.25),at(F,-.12,r*.2,y+cima)],3),.005,4,nero);tubo(Y,curva([at(F,R*.3,d-R*.7,y+H+.235),at(F,.02,d-R*.6,y+H+.36),piu(punta_,SU,.02)],4),.004,4,nero)
    // three low-voltage studs on its flank, their cables rise beside the pole and part to the wires
    for(const i of [-1,0,1]){const g=PI*.5+i*.42+PI*.0,p=at(F,cos(g)*R,d-sin(g)*R*-1,y+H*.76),n=unit([t[0]*cos(g)+f[0]*sin(g),0,t[2]*cos(g)+f[2]*sin(g)]);iso(Y,p,n,.075,.026,1,7);const q=piu(p,n,.1);cassa(Y,{ox:q[0],oz:q[2],tx:t[0],tz:t[2],nx:n[0],nz:n[2]},-.009,.009,-.03,.01,y+H*.76-.012,y+H*.76+.012,fe,.002);const z0=y+H*.76,j=i+1,W_=[[q[0],q[1],q[2]],piu(piu(q,n,.05),SU,.012)],zs=y-.2-.2*j;for(let m=1;m<=5;m++){const e=g+(PI*1.12-g)*m/5.4,l=R+.1+.022*j;W_.push(at(F,cos(e)*l,d+sin(e)*l*(m>4?.8:1),z0-.03-.055*m*(1+.1*j)-(m>3?.1*(m-3):0)))}W_.push(at(F,-r-.13-.02*j,r*.7,y+.02-.1*j),at(F,-r-.1,r+.03,zs-.12),at(F,-r*.55,r+.085,zs-.075),at(F,-.03,r+.09,zs+.006));tubo(Y,curva(W_,3),.0058,5,nero);giro(Y,at(F,0,r+.065,zs-.03),SU,[[.018,0],[.036,.004],[.036,.018],[.024,.03],[.036,.042],[.036,.056],[.018,.06]],9,porc);tubo(Y,Array.from({length:11},(_,i)=>{const e=TAU*i/10+PI*.5;return at(F,cos(e)*.031,r+.065+sin(e)*.031,zs+.003-.004*(i/10))}),.005,4,nero)}
    piattina(Y,[at(F,0,r+.004,y-.1),at(F,0,r+.004,y-.72)],t,.055,.007,fe);for(let i=0;i<4;i++)asse(Y,at(F,0,r+.0,y-.1-.2*i-.0),at(F,0,r+.105,y-.1-.2*i),SU,.04,.006,fe,.001);tubo(Y,[at(F,0,r+.065,y-.075),at(F,0,r+.065,y-.73)],.008,6,fe);for(const z of [-.16,-.62])bullone(Y,at(F,0,r+.008,y+z),f,.014,.012,fe)
    const cl=gira(F,0,d,0);cassa(Y,cl,R*.72-.02,R*.72+.03,R*.72-.02,R*.72+.03,y+H-.058,y+H-.02,fe,.003);bullone(Y,at(F,0,d+R*.99,y+.07),f,.014,.012,fe);for(const z of [H*.2,H*.78]){tubo(Y,[at(F,-.09,-r-.012,y+z),at(F,0,-r-.02,y+z),at(F,.09,-r-.012,y+z)],.008,5,fe);bullone(Y,at(F,0,-r-.018,y+z),f.map(v=>-v),.018,.014,fe)}
    // the ground wire goes down the pole under a strip of wood, stapled
    tubo(Y,curva([at(F,R*.5,d-R*.8,y+.04),at(F,r*.9,r*.9,y-.08),at(F,r*.86,r*.55,y-.4)],3),.004,4,K.sty(C.TRIM,[.2,.09,.05]));const g=unit([t[0]*.84+f[0]*.54,0,t[2]*.84+f[2]*.54]);if(giu>.5)asse(Y,piu(at(F,0,0,y-.35),g,r+.006),piu(at(F,0,0,y-giu),g,r+.012),g,.03,.016,K.sty(L.LUMBER,[.3,.28,.26]),.002,'fbtlr')}
}

// ---- small plates on their own post: parking, no parking in winter nights, the way to the municipal lot. A rolled channel with its holes, or square tube; face to o+
// 2.3 m; tipo: 0 two hours, 1 winter, 2 no parking, 3 public lot, 4 handicapped, 5 crossing. M 20, X 130, Y 560
const CARTELLI=[
  (g,W,H)=>{g.fillStyle='#f3f3ee';g.fillRect(0,0,W,H);g.strokeStyle='#17653b';g.lineWidth=W*.025;g.strokeRect(W*.05,W*.05,W*.9,H-W*.1);riga(g,'2',FAT,W*.32,H*.26,W*.4,H*.32,'#17653b');riga(g,'HOUR',SANS,W*.68,H*.26,W*.42,H*.14,'#17653b');riga(g,'PARKING',SANS,W/2,H*.5,W*.8,H*.15,'#17653b');riga(g,'8 AM – 6 PM',SANS,W/2,H*.66,W*.8,H*.1,'#17653b');g.fillStyle='#17653b';g.fillRect(W*.24,H*.82,W*.5,H*.035);for(const e of [-1,1]){g.beginPath();g.moveTo(W*(.5+e*.36),H*.837);g.lineTo(W*(.5+e*.22),H*.785);g.lineTo(W*(.5+e*.22),H*.889);g.fill()}},
  (g,W,H)=>{g.fillStyle='#f3f3ee';g.fillRect(0,0,W,H);g.strokeStyle='#b3151d';g.lineWidth=W*.025;g.strokeRect(W*.05,W*.05,W*.9,H-W*.1);['NO','PARKING','2 AM – 6 AM','NOV 1 – APR 1'].forEach((t,i)=>riga(g,t,SANS,W/2,H*[.2,.38,.58,.76][i],W*.82,H*[.17,.16,.12,.12][i],'#b3151d'))},
  (g,W,H)=>{g.fillStyle='#f3f3ee';g.fillRect(0,0,W,H);g.strokeStyle='#b3151d';g.lineWidth=W*.05;riga(g,'P',FAT,W/2,H*.3,W*.4,H*.32,'#161616');g.beginPath();g.arc(W/2,H*.29,W*.32,0,7);g.moveTo(W*.27,H*.29-W*.23);g.lineTo(W*.73,H*.29+W*.23);g.stroke();riga(g,'ANY TIME',SANS,W/2,H*.66,W*.82,H*.14,'#b3151d');riga(g,'TOW ZONE',SANS,W/2,H*.83,W*.7,H*.1,'#b3151d')},
  (g,W,H)=>{g.fillStyle='#175fa8';g.fillRect(0,0,W,H);riga(g,'P',FAT,W/2,H*.34,W*.6,H*.52,'#f4f6f8');riga(g,'PUBLIC LOT',SANS,W/2,H*.72,W*.86,H*.13,'#f4f6f8');g.fillStyle='#f4f6f8';g.fillRect(W*.3,H*.855,W*.36,H*.04);g.beginPath();g.moveTo(W*.8,H*.875);g.lineTo(W*.64,H*.81);g.lineTo(W*.64,H*.94);g.fill()},
  (g,W,H)=>{g.fillStyle='#f3f3ee';g.fillRect(0,0,W,H);g.fillStyle='#175fa8';g.fillRect(W*.16,H*.08,W*.68,W*.68);g.strokeStyle='#fff';g.lineWidth=W*.055;g.beginPath();g.arc(W*.47,H*.08+W*.45,W*.16,.2,4.6);g.moveTo(W*.46,H*.08+W*.18);g.lineTo(W*.47,H*.08+W*.4);g.lineTo(W*.62,H*.08+W*.4);g.lineTo(W*.68,H*.08+W*.56);g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(W*.455,H*.08+W*.12,W*.05,0,7);g.fill();riga(g,'RESERVED',SANS,W/2,H*.66,W*.82,H*.12,'#17653b');riga(g,'PARKING',SANS,W/2,H*.8,W*.78,H*.12,'#17653b')}]
export function segnale({M,X,Y},K,F,u,o,y,{seed=0,atl,tipo,alto=2.3}={}){
  const h=k=>K.hash(seed*2.05+8.8,k),t=(tipo??floor(h(1)*4))%5,storto=h(2)<.22?.075:.02;F=gira(F,u,o,.14*(h(3)-.5));const l=storto*(h(4)-.5)*2,m=storto*(h(5)-.5)*2;M=pende(M,F,y,l,m);X=pende(X,F,y,l,m);Y=pende(Y,F,y,l,m)
  const S=h(6)<.45?smalto(K,[.02,.07,.045],{g:y,seed:floor(h(7)*200),logoro:.3}):nudo(K,ZINCO,{g:y,seed:floor(h(7)*200),logoro:.22}),al=nudo(K,[.5,.51,.52],{logoro:.03}),fe=nudo(K,ZINCO,{logoro:.5}),w=.305,H=.457,z=y+alto-H-.04,f=[F.nx,0,F.nz],tubo_=h(6)>.75,nero=K.sty(C.DARK,[.005,.005,.006])
  if(M){scatola(M,F,-.012,.012,-.024,-.017,y,y+alto-.06,S,'fblr');scatola(M,F,-w/2+.012,w/2-.012,.0112,.0118,z+.02,z+H-.02,al,'fb')}
  if(X){if(tubo_)cassa(X,F,-.0225,.0225,-.045,0,y-.05,y+alto,S,.003,'fblrt');else lastra(X,{ox:F.ox+0,oz:F.oz,tx:F.tx,tz:F.tz,nx:F.nx,nz:F.nz},[[-.03,0],[.03,0],[.03,.001],[.03,alto],[-.03,alto],[-.03,.001]],-.006,0,S,{y,b:0})}
  if(X&&!tubo_)for(const e of [-1,1])asse(X,at(F,e*.019,-.018,y-.05),at(F,e*.019,-.018,y+alto),[F.tx*e,0,F.tz*e],.028,.004,S,0,'tdlr')
  const p=(a,b,q)=>{const n=[],v=[[1,-1],[1,1],[-1,1],[-1,-1]];v.forEach(([x,g],i)=>{for(let k=0;k<=3;k++){const s=-PI/2+PI/2*i+PI/2*k/3;n.push([x*(a/2-q)+cos(s)*q,b/2+g*(b/2-q)+sin(s)*q])}});return n}
  if(X){lastra(X,F,p(w,H,.036),.0105,.0125,al,{y:z,lati:Y?'b':'fb'});const r=foglio({atl},'cart'+t,w,H,CARTELLI[t],300);if(r){const q=p(w,H,.036),i0=X.count,dr=F.tx*F.nz-F.tz*F.nx>0,Z={code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0};const ar=orecchie(q);for(const [a,b] of q){const g=(a+w/2)/w;punta(X,at(F,a,.0128,z+b),f,dr?r[0]+(r[2]-r[0])*g:r[2]+(r[0]-r[2])*g,(r[1]+(r[3]-r[1])*b/H)*32,Z)}for(let i=0;i<ar.length;i+=3)dr?X.idx.push(i0+ar[i],i0+ar[i+1],i0+ar[i+2]):X.idx.push(i0+ar[i],i0+ar[i+2],i0+ar[i+1])}}
  if(Y){for(const e of [z+.04,z+H-.04]){giro(Y,at(F,0,.0128,e),f,[[.012,0],[.012,.0035],[.0085,.004]],9,K.sty(C.TRIM,[.6,.6,.57]));bullone(Y,at(F,0,.0165,e),f,.0085,.006,fe,6,false);tubo(Y,[at(F,0,.012,e),at(F,0,tubo_?-.062:-.05,e)],.004,5,fe);bullone(Y,at(F,0,tubo_?-.045:-.006,e),f.map(v=>-v),.009,.007,fe)}
    for(let i=0;i<30;i++){const e=y+.12+i*.072;if(e<z-.02||e>z+H+.01)giro(Y,at(F,0,.0005,e),f,[[.0052,.0025],[0,.0025]],6,nero)}
    if(h(8)<.4)quadro(Y,at(F,.05,.0072,z+.2),f.map(v=>-v),[F.tx*.2,1,F.tz*.2],.08,.08,foglio({atl},'adesivo0',.09,.09,(g,W,H_)=>{g.fillStyle='#d9d5c6';g.fillRect(0,0,W,H_);riga(g,'PEAKS',FAT,W/2,H_*.5,W*.8,H_*.3,'#1f3b2a')},520));posato(Y,K,F,[[0,-.012,[.03,.012]]],y,seed,3);for(let i=0;i<4;i++)ciuffo(Y,K,at(F,.08*(h(20+i)-.5),.08*(h(24+i)-.5),y),.07,.12+.1*h(30+i),4,seed+i*5,[.11,.12,.045],.05)}
}
segnale.piede=[.05,-.05,2.1,.35];segnale.urto={tipo:'cartello',what:'ferro',m:9,hold:190}
// One board, one tree: a style whose photo (sawn lumber, 2 m of a wall of planks) shows a single plank of it from end to end on an asse of length l, width w
const TAVOLE=[[80,826,95,150],[195,934,152,216],[390,1129,219,284],[70,855,287,353],[143,891,421,478],[181,927,857,912],[150,891,1041,1100],[955,1916,30,92],[851,1819,356,418],[896,1700,605,664],[602,1381,915,975]]
export const tavola=(K,col,l,w,s,o)=>{const t=TAVOLE[floor(K.hash(s,7)*TAVOLE.length)],m=(t[1]-t[0]-18)/600,ku=min(1,m/l);return {...K.sty(L.LUMBER,col,o),ku,kv:min(1,(t[3]-t[2]-9)/600/w),du:(t[0]+9)/600+K.hash(s,8)*max(0,m-l*ku),dv:(t[2]+t[3])/1200}}
// a cushion of w x h, thick in its middle, its four corners drawn out; c its middle, n where it looks, su its upper edge; r: a print
export function guanciale(W,c,n,su_,w,h,t,S,r){n=unit(n);const e1=unit(piu(su_,n,-(su_[0]*n[0]+su_[1]*n[1]+su_[2]*n[2]))),e0=croce(e1,n),m=7
  for(const s of [1,-1]){const f=(a,b)=>{const k=sqrt(max(0,(1-a**4)*(1-b**4)));return piu(piu(piu(c,e0,a*w/2*(1-.09*(1-b*b))),e1,b*h/2*(1-.09*(1-a*a))),n,s*t/2*k**.8)},P=[],N=[],T=[];for(let j=0;j<=m;j++){const p=[],q=[],v=[];for(let i=0;i<=m;i++){const a=sin((i/m-.5)*PI),b=sin((j/m-.5)*PI);p.push(f(a,b));let g=unit(croce(piu(f(min(1,a+.03),b),f(max(-1,a-.03),b),-1),piu(f(a,min(1,b+.03)),f(a,max(-1,b-.03)),-1)));if((g[0]*n[0]+g[1]*n[1]+g[2]*n[2])*s<0)g=g.map(x=>-x);q.push(g);v.push(r?[r[0]+(r[2]-r[0])*(a+1)/2,(r[1]+(r[3]-r[1])*(b+1)/2)*32]:[a*w/2,b*h/2])}P.push(p);N.push(q);T.push(v)}manto(W,P,N,T,r?su([.5,.5,.5]):S)}}
// Raked together: a heap of leaves with a rough back, p its middle on the ground, r wide, h high; leaves of three sizes lie and stand on it and run out around it
export function cumulo({X,Y},K,p,r,h,seed,n=70){const H=(i,k)=>K.hash(seed*1.7+i*.83,k),g=(a,t)=>{const s=1+.13*sin(a*2+seed)+.09*sin(a*5+seed*3)+.05*sin(a*9+t*7),z=(1-t**1.7)*(1+min(1,t*2.2)*(.1*sin(a*3+t*9+seed)+.08*sin(a*7+t*17)));return [p[0]+cos(a)*r*t*s,p[1]+h*z-.012,p[2]+sin(a)*r*t*s]},no=(a,t)=>{const v=unit(croce(piu(g(a+.08,t),g(a-.08,t),-1),piu(g(a,min(1,t+.05)),g(a,max(.01,t-.05)),-1)));return v[1]<0?v.map(x=>-x):v}
  if(X){const P=[],N=[],T=[],lo=17;for(const t of [1,.86,.66,.42,.18,.01]){const a_=[],b_=[],t_=[];for(let i=0;i<=lo;i++){const a=TAU*i/lo;a_.push(g(a,t));b_.push(no(a,t));t_.push([a*r*.8,t*r*1.3])}P.push(a_);N.push(b_);T.push(t_)}manto(X,P,N,T,K.sty(C.CORE,[.34,.19,.075],{seed:floor(H(0,1)*190)}))}
  if(Y)for(let i=0;i<n;i++){const a=i*2.39996+seed,o_=i>n*.72,t=o_?1+.34*H(i,2)**1.5:sqrt((i+.5)/n)*1.12,q=g(a,min(1,t)),e=o_?(t-1)*r:0,v=no(a,min(.97,t)),k=o_?.35:.95;foglia(Y,K,[q[0]+cos(a)*e,o_?p[1]+.006+.012*H(i,3):q[1]+.016+.012*H(i,3),q[2]+sin(a)*e],seed+i*2.3,[.042,.058,.08][floor(H(i,4)*3)],unit([(o_?0:v[0])+k*(H(i,5)-.5)*1.7,o_?1:v[1]+.1,(o_?0:v[2])+k*(H(i,6)-.5)*1.7]))}}

// ---- a fuel dispenser, .92 x .52 x 2.2 m, the same on both sides (o+ and o-), standing on its island at y. col: the band of the station's colour, nome: what is written
// on it, n: the pump's number. tipo 1: the old one before a country store, with wheels of figures behind glass. M 32, X 420, Y 2300
const quadrantePompa=(n,s)=>(g,W,H)=>{const p=[3.299,3.699,3.999],gal=(4+((s*7.3)%11)).toFixed(3),tot=(gal*p[0]).toFixed(2);g.fillStyle='#1c1e20';g.fillRect(0,0,W,H);g.fillStyle='#2c2f32';g.fillRect(W*.03,H*.04,W*.6,H*.5);const lcd=(x,y,w,h,t,k)=>{g.fillStyle='#93a886';g.fillRect(x,y,w,h);g.fillStyle='rgba(20,30,20,.12)';g.fillRect(x,y,w,h*.12);riga(g,t,'700 %px "Courier New", monospace',x+w*.54,y+h*.55,w*.84,h*.82,'#182218')}
  riga(g,'THIS SALE $',SANS,W*.17,H*.13,W*.24,H*.05,'#d8dade');lcd(W*.31,H*.07,W*.3,H*.13,tot);riga(g,'GALLONS',SANS,W*.17,H*.3,W*.24,H*.05,'#d8dade');lcd(W*.31,H*.24,W*.3,H*.13,gal);g.fillStyle='#3d5a86';g.fillRect(W*.06,H*.41,W*.55,H*.1);riga(g,'INSERT CARD OR PAY INSIDE',SANS,W*.335,H*.462,W*.5,H*.055,'#e9eef5')
  g.fillStyle='#8f9396';g.fillRect(W*.67,H*.05,W*.28,H*.49);g.fillStyle='#1a1b1d';g.fillRect(W*.7,H*.085,W*.22,H*.045);for(let j=0;j<4;j++)for(let i=0;i<3;i++){g.fillStyle=j===3&&i!==1?(i?'#3f7a45':'#9a3a2c'):'#dfe1e0';g.fillRect(W*(.705+.075*i),H*(.17+.085*j),W*.06,H*.062);if(j<3)riga(g,String(j*3+i+1),SANS,W*(.735+.075*i),H*(.2025+.085*j),W*.05,H*.045,'#222')}
  for(let i=0;i<3;i++){const x=W*(.045+.315*i);g.fillStyle=['#e8e6dd','#cdd2d6','#b8332a'][i];g.fillRect(x,H*.6,W*.28,H*.34);g.fillStyle='#e9b81c';g.fillRect(x+W*.015,H*.625,W*.11,H*.2);g.strokeStyle='#111';g.lineWidth=max(1,H*.008);g.strokeRect(x+W*.015,H*.625,W*.11,H*.2);riga(g,String([87,89,93][i]),FAT,x+W*.07,H*.735,W*.09,H*.12,'#111');riga(g,['REGULAR','PLUS','SUPER'][i],SANS,x+W*.2,H*.67,W*.13,H*.06,i===2?'#fff':'#222');riga(g,p[i].toFixed(2)+'⁹',SANS,x+W*.2,H*.76,W*.13,H*.085,i===2?'#fff':'#222');riga(g,'PUSH',SANS,x+W*.14,H*.885,W*.12,H*.06,i===2?'#fff':'#444')}}
const BOLLI=(g,W,H)=>{g.fillStyle='#ecebe4';g.fillRect(0,0,W,H);g.strokeStyle='#c02a1e';g.lineWidth=H*.05;g.beginPath();g.arc(W*.2,H*.5,H*.36,0,7);g.moveTo(W*.2-H*.25,H*.25);g.lineTo(W*.2+H*.25,H*.75);g.stroke();g.fillStyle='#222';g.fillRect(W*.2-H*.22,H*.46,H*.34,H*.08);riga(g,'NO SMOKING',SANS,W*.66,H*.24,W*.58,H*.2,'#c02a1e');riga(g,'STOP ENGINE',SANS,W*.66,H*.5,W*.58,H*.18,'#222');riga(g,'CONTAINS 10% ETHANOL',SANS,W*.66,H*.76,W*.58,H*.14,'#222')}
// the nozzle in its boot and the hose that hangs from the head: a where on the face, s the face's frame, y0 the island
function pistola(W,G,a,o,y,z,col,nero,met,alto=2.02){const p=(x,b,c)=>at(G,a+x,o+b,y+c);cassa(W,gira(G,a,o,0),-.06,.06,-.01,.075,y+z-.1,y+z+.17,nero,.015);const L_=[[0,.11,.2],[0,.125,.12],[.0,.115,.02]];tubo(W,L_.map(([x,b,c])=>p(x,b,z+c)),[.021,.025,.02],8,col);tubo(W,[p(0,.1,z+.21),p(0,.075,z+.245),p(0,.03,z+.24)],[.016,.013,.011],7,met);piattina(W,curva([p(0,.15,z+.16),p(0,.178,z+.08),p(0,.16,z+.0),p(0,.125,z-.01)],2),[G.tx,0,G.tz],.02,.006,nero)
  tubo(W,curva([p(0,.112,z+.03),p(.01,.118,z-.12),p(.07,.14,z-.42),p(.17,.16,z-.58),p(.27,.14,z-.4),p(.29,.09,z+.1),p(.27,.05,z+.62),p(.2,.03,alto-.03)],4),.0125,6,nero,{tappi:false})}
export function pompa({M,X,Y},K,F,u,o,y,{seed=0,atl,tipo=0,col=[.03,.12,.07],nome,n}={}){
  const h=k=>K.hash(seed*2.35+7.4,k),N_=n||1+floor(h(1)*8),nero=smalto(K,[.018,.018,.02],{logoro:.05}),met=nudo(K,[.5,.51,.52],{logoro:.1}),bianco=smalto(K,[.6,.6,.575],{logoro:.1,basso:[y+.05,.35,.35],seed:N_}),banda=smalto(K,col,{logoro:.06}),facce=[F,{...F,tx:-F.tx,tz:-F.tz,nx:-F.nx,nz:-F.nz}].map((G,i)=>({...gira(G,i?-u:u,i?-o:o,0)}));F=gira(F,u,o,0)
  if(tipo===1){ // the old one
    const c=scegli([[.33,.025,.02],[.55,.54,.5],[.03,.1,.22]],h(2)),S=smalto(K,c,{logoro:.3,basso:[y,.3,.5],seed:N_});if(M)scatola(M,F,-.28,.28,-.18,.18,y,y+1.38,S,'fblrt')
    if(X){cassa(X,F,-.31,.31,-.21,.21,y,y+.09,nero,.01,'fblrt');cassa(X,F,-.3,.3,-.2,.2,y+.09,y+.93,S,.025,'fblr');cassa(X,F,-.31,.31,-.21,.21,y+.93,y+1.4,smalto(K,[.55,.54,.5],{logoro:.15}),.03);for(const G of facce){cassa(X,G,-.27,.27,.205,.222,y+.985,y+1.345,met,.008,'flrtd');stampa(X,G,-.25,.25,.234,y+1.0,y+1.33,foglio({atl},'rulli'+N_,.5,.33,(g,W,H)=>{g.fillStyle='#e9e6da';g.fillRect(0,0,W,H);const ga=(3+h(5)*9).toFixed(1),R=(x,w,z,k)=>{const q=[...z.replace('.','')],l=w/q.length;q.forEach((t,i)=>{g.fillStyle='#17181a';g.fillRect(x+l*i+1,k,l-2,H*.2);riga(g,t,SANS,x+l*(i+.5),k+H*.105+(i===q.length-1?H*.02:0),l*.8,H*.17,'#f4f1e4')})};R(W*.36,W*.5,(ga*3.3).toFixed(2).padStart(5,'0'),H*.09);R(W*.36,W*.4,String(ga).padStart(4,'0'),H*.4);R(W*.36,W*.3,'329',H*.71);for(const [t,k] of [['SALE $',.19],['GALLONS',.5],['PRICE / GAL',.81]])riga(g,t,SANS,W*.18,H*k,W*.28,H*.09,'#222')}));stampa(X,G,-.22,.22,.2115,y+.6,y+.8,foglio({atl},'regolare',.44,.2,(g,W,H)=>{g.clearRect(0,0,W,H);riga(g,'REGULAR',SLAB,W/2,H*.35,W*.94,H*.5,c[0]>.4?'#7a1f17':'#efe9d6');riga(g,'UNLEADED',SANS,W/2,H*.79,W*.6,H*.24,c[0]>.4?'#222':'#efe9d6')}),su(c))}
      torre(X,F,0,0,y,[[.0,1.4],[.075,1.4],[.075,1.43],[.05,1.45]],12,met)}
    if(Y){for(const [i,G] of facce.entries()){cassa(Y,G,-.28,.28,.2,.206,y+.13,y+.56,S,.004,'flrtd');bullone(Y,at(G,.24,.206,y+.5),[G.nx,0,G.nz],.01,.006,met,8);stampa(Y,G,-.24,-.02,.2095,y+.42,y+.52,foglio({atl},'bolli',.22,.1,BOLLI,360));if(!i)for(const e of [-.29,.29])for(const z of [.99,1.34])borchia(Y,at(G,e*.88,.2225,y+z),[G.nx,0,G.nz],.006,.002,met,6)}
      const G=gira(F,.31,0,-PI/2),q=(a,b,z)=>at(G,a,b,y+z);cassa(Y,G,-.05,.05,0,.06,y+.72,y+1.0,nero,.012);tubo(Y,[q(0,.1,1.02),q(0,.115,.94),q(0,.1,.84)],[.02,.024,.02],8,banda);tubo(Y,[q(0,.09,1.03),q(0,.06,1.06),q(0,.02,1.05)],[.015,.012,.01],7,met);tubo(Y,curva([q(0,.1,.85),q(.02,.12,.6),q(.08,.15,.32),q(.17,.13,.24),q(.2,.08,.6),q(.14,.05,1.15),q(.05,.02,1.3)],4),.0135,6,nero,{tappi:false})}
  }else{
    if(M){scatola(M,F,-.43,.43,-.21,.21,y,y+1.72,bianco,'fblr');scatola(M,F,-.45,.45,-.23,.23,y+1.83,y+2.16,banda,'fblrtd')}
    if(X){cassa(X,F,-.46,.46,-.25,.25,y,y+.1,nero,.008,'fblrt');cassa(X,F,-.45,.45,-.235,.235,y+.1,y+1.0,bianco,.018,'fblr');cassa(X,F,-.46,.46,-.25,.25,y+1.0,y+1.72,nero,.03);for(const e of [-.41,.41])cassa(X,F,e-.035,e+.035,-.2,.2,y+1.71,y+1.82,met,.006,'fblr');cassa(X,F,-.475,.475,-.27,.27,y+1.8,y+2.2,banda,.05)
      for(const G of facce){stampa(X,G,-.41,.41,.262,y+1.04,y+1.68,foglio({atl},'testa'+N_,.82,.64,quadrantePompa(N_,seed+N_),330));const t=nome||'REGULAR · PLUS · SUPER';stampa(X,G,-.42,.42,.2825,y+1.87,y+2.13,foglio({atl},'fascia'+t+col.map(v=>v.toFixed(2)),.84,.26,(g,W,H)=>{g.clearRect(0,0,W,H);riga(g,t,nome?FAT:SANS,W/2,H*.5,W*.96,nome?H*.72:H*.42,'#f3efe2')}),su(col))}}
    if(Y){for(const [i,G] of facce.entries()){const f=[G.nx,0,G.nz];cassa(Y,G,-.41,.12,.2355,.243,y+.16,y+.94,bianco,.005,'flrtd');for(const z of [.22,.88])bullone(Y,at(G,-.36,.243,y+z),f,.009,.005,met,8);giro(Y,at(G,.06,.243,y+.58),f,[[.017,0],[.017,.006],[.012,.009],[0,.009]],10,met);for(let k=0;k<5;k++)cassa(Y,G,-.3,-.02,.2425,.248,y+.24+.035*k,y+.255+.035*k,nero,.002,'flrtd')
        stampa(Y,G,-.37,-.09,.2465,y+.72,y+.85,foglio({atl},'bolli',.22,.1,BOLLI,360));pistola(Y,G,.27,.236,y,.86,scegli([[.02,.02,.022],[.03,.2,.07],[.02,.02,.022]],h(6)).constructor===Array?K.sty(C.TRIM,h(6)<.5?[.02,.02,.022]:[.03,.17,.06]):nero,nero,met,1.98);cassa(Y,G,.17,.24,.2515,.2585+.004,y+1.0-.03,y+1.0-.005,nero,.001,'f')
        // a round plate with the pump's number over the band, the paper that sticks out of its slot, a rag of a poster
        stampa(Y,G,.3,.44,.2865,y+1.83,y+1.97,foglio({atl},'numero'+N_,.14,.14,(g,W,H)=>{g.fillStyle='#f2efe4';g.fillRect(0,0,W,H);riga(g,String(N_),FAT,W/2,H*.54,W*.7,H*.84,'#15181c')},300));if(h(7+i)<.6)piattina(Y,curva([at(G,.31,.262,y+1.38),at(G,.31,.285,y+1.375),at(G,.31,.3,y+1.35),at(G,.312,.296,y+1.31)],2),[G.tx,0,G.tz],.055,.0012,K.sty(C.TRIM,[.66,.65,.62]),{tappi:false})}
      if(h(10)<.75){const G=gira(F,-.47,0,PI/2),c=K.sty(C.TRIM,[.03,.09,.2]);cassa(Y,G,-.13,.13,.005,.15,y+.52,y+.78,c,.018,'flrd');piatto(Y,[at(G,-.115,.02,y+.74),at(G,.115,.02,y+.74),at(G,.115,.135,y+.74),at(G,-.115,.135,y+.74)],SU,K.sty(C.GLASS,[.03,.06,.1]));cassa(Y,G,-.14,.14,0,.13,y+.98,y+1.24,met,.012);piatto(Y,[at(G,-.1,.1335,y+1.02),at(G,.1,.1335,y+1.02),at(G,.1,.1335,y+1.045),at(G,-.1,.1335,y+1.045)],[G.nx,0,G.nz],nero);cassa(Y,G,-.095,.095,.075,.12,y+.925,y+.985,K.sty(C.TRIM,[.62,.63,.64]),.003);for(const [e,b] of [[-.05,.18],[.06,-.12]]){const a=at(G,e,.07,y+.62),p=at(G,e+b*.5,.1,y+1.0);tubo(Y,[a,p],.0085,6,K.sty(C.TRIM,h(11)<.5?[.02,.02,.022]:[.5,.33,.03]));}}}
  }
  if(Y){sporco(Y,K,F,0,0,tipo?[.31,.21]:[.46,.25],y,seed);foglie(Y,K,F,-.7,.7,-.5,.5,y+.004,4,seed+3,.05)}
}
pompa.piede=[.46,.25,1.7,.5];pompa.urto={tipo:'mobile',what:'latta',m:260,hold:2600}

// ---- the ice box before a store, its back to the wall (o 0): 1.9 x .8 x 2 m, two doors, the sign with snow on its letters. M 12, X 320, Y 900
const ICE=(g,W,H)=>{const s=g.createLinearGradient(0,0,0,H);s.addColorStop(0,'#eef4f8');s.addColorStop(1,'#cfe0ec');g.fillStyle=s;g.fillRect(0,0,W,H);riga(g,'ICE',FAT,W*.5,H*.55,W*.62,H*.9,'#0d3f86');g.fillStyle='#f8fbfd';const q=(x,w)=>{g.beginPath();g.moveTo(x,H*.17);for(let i=0;i<=6;i++)g.quadraticCurveTo(x+w*(i-.5)/6,H*(.06+.03*(i%2)),x+w*i/6,H*(.19+.06*((i*5)%3)));g.lineTo(x+w,H*.08);g.lineTo(x,H*.08);g.fill()};q(W*.2,W*.11);q(W*.33,W*.2);q(W*.56,W*.24);g.fillStyle='#0d3f86';g.fillRect(0,H*.94,W,H*.06);for(const [x,y,r] of [[.08,.32,.055],[.92,.3,.055],[.13,.72,.035],[.87,.74,.035]]){g.strokeStyle='#3c78b5';g.lineWidth=max(1,W*.005);for(let i=0;i<3;i++){const a=PI*i/3;g.beginPath();g.moveTo(W*x-cos(a)*W*r,H*y-sin(a)*W*r);g.lineTo(W*x+cos(a)*W*r,H*y+sin(a)*W*r);g.stroke()}}}
const PORTA_GHIACCIO=(g,W,H)=>{g.fillStyle='#e6eef4';g.fillRect(0,0,W,H);g.strokeStyle='#0d3f86';g.lineWidth=W*.02;g.strokeRect(W*.04,W*.04,W*.92,H-W*.08);riga(g,'PACKAGED ICE',FAT,W/2,H*.14,W*.84,H*.1,'#0d3f86');g.fillStyle='rgba(70,130,190,.35)';for(let i=0;i<34;i++){g.save();g.translate(W*(.16+.68*((i*.37)%1)),H*(.28+.36*((i*.61)%1)));g.rotate(i);g.fillRect(-W*.055,-W*.055,W*.11,W*.11);g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=W*.008;g.strokeRect(-W*.055,-W*.055,W*.11,W*.11);g.restore()}riga(g,'10 LB  $3.49',FAT,W/2,H*.74,W*.8,H*.1,'#b3261c');riga(g,'PLEASE PAY INSIDE',SANS,W/2,H*.86,W*.7,H*.055,'#222')}
export function ghiaccio({M,X,Y},K,F,u,o,y,{seed=0,atl,w=1.86}={}){
  const h=k=>K.hash(seed*2.05+1.8,k);F=gira(F,u,o+.05,0);const S=smalto(K,[.6,.61,.61],{logoro:.1,basso:[y+.12,.3,.28],seed:floor(h(1)*200)}),nero=K.sty(C.TRIM,[.03,.03,.032]),met=nudo(K,[.5,.51,.52],{logoro:.15}),f=[F.nx,0,F.nz],l=w/2,D=.78
  if(M)scatola(M,F,-l+.02,l-.02,.0,D-.03,y+.12,y+1.62,S,'flrt');if(X){for(const e of [-l+.08,l-.08])for(const b of [.08,D-.1])cassa(X,F,e-.035,e+.035,b-.035,b+.035,y-.02,y+.12,nero,.004,'fblr');cassa(X,F,-l,l,0,D,y+.12,y+1.65,S,.03)
    // the head with its slanting sign
    const p=[[0,1.65],[D-.06,1.65],[D-.22,2.02],[0,2.02]].map(([a,b])=>[a,b]),G=gira(F,0,0,-PI/2);for(const s of [-1,1])lastra(X,{...G,ox:F.ox,oz:F.oz},p.map(([a,b])=>[G.tx*f[0]+G.tz*f[2]>0?a:-a,b]),s*l-(s>0?.02:0),s*l+(s>0?0:.02),S,{y,b:0});const sl=unit([f[0]*.37,.16,f[2]*.37]);piatto(X,[at(F,-l,D-.06,y+1.65),at(F,l,D-.06,y+1.65),at(F,l,D-.22,y+2.02),at(F,-l,D-.22,y+2.02)],sl,S);piatto(X,[at(F,-l,0,y+2.02),at(F,l,0,y+2.02),at(F,l,D-.22,y+2.02),at(F,-l,D-.22,y+2.02)],SU,S);quadro(X,piu(at(F,0,D-.14,y+1.835),sl,.012),sl,SU,w-.1,.37,foglio({atl},'ice',1.76,.37,ICE,260))
    for(const s of [-1,1]){const a=s*(l/2-.005);cassa(X,F,a-l/2+.045,a+l/2-.045,D+.004,D+.05,y+.3,y+1.58,S,.02,'flrtd');stampa(X,F,a-.27,a+.27,D+.0615,y+.62,y+1.4,foglio({atl},'porta-ice',.54,.78,PORTA_GHIACCIO,240))}
    cassa(X,F,-l+.05,l-.05,D-.03,D+.012,y+.15,y+.27,nero,.003,'flrtd')}
  if(Y){for(const s of [-1,1]){const a=s*(l/2-.005),e=a-s*(l/2-.1);piattina(Y,curva([at(F,e,D+.05,y+.8),at(F,e,D+.085,y+.83),at(F,e,D+.09,y+.95),at(F,e,D+.085,y+1.07),at(F,e,D+.05,y+1.1)],2),[F.tx,0,F.tz],.03,.007,met);for(const z of [.42,1.46]){cassa(Y,F,a+s*(l/2-.05)-.016,a+s*(l/2-.05)+.016,D-.004,D+.044,y+z-.05,y+z+.05,met,.005);for(const c of [-.03,.03])borchia(Y,at(F,a+s*(l/2-.05),D+.044,y+z+c),f,.006,.002,met,6)}
      // frost and drops run from the rubber lip
      for(let i=0;i<5;i++)if(h(20+i+s)<.6)piatto(Y,[[0,0],[.03+.05*h(30+i),0],[.02,-.02-.05*h(40+i)]].map(([c,d])=>at(F,a-.3+.13*i+c,D+.0535,y+.33+d+.02)),f,K.sty(C.TRIM,[.7,.74,.76]))}
    for(let i=0;i<4;i++)cassa(Y,F,-l+.08,l-.08,D+.0125,D+.02,y+.163+.026*i,y+.175+.026*i,met,.001,'fdt');cassa(Y,F,-.022,.022,D+.05,D+.062,y+.93,y+.99,met,.004);tubo(Y,[at(F,-.013,D+.066,y+.935),at(F,-.013,D+.07,y+.905),at(F,.013,D+.07,y+.905),at(F,.013,D+.066,y+.935)],.004,5,met);cassa(Y,F,-.022,.022,D+.056,D+.078,y+.86,y+.905,nudo(K,[.5,.33,.09],{logoro:.1}),.004)
    tubo(Y,curva([at(F,l-.05,.05,y+.2),at(F,l+.06,.03,y+.12),at(F,l+.16,-.02,y+.3),at(F,l+.17,-.035,y+.62)],3),.007,5,nero);cassa(Y,F,l+.13,l+.21,-.05,-.005,y+.6,y+.74,K.sty(C.TRIM,[.45,.45,.43]),.006);stampa(Y,F,l*.02-.75,l*.02-.55,D+.0625,y+.36,y+.5,foglio({atl},'chiudi',.2,.14,(g,W,H)=>{g.fillStyle='#f2c51f';g.fillRect(0,0,W,H);riga(g,'KEEP DOOR',SANS,W/2,H*.32,W*.86,H*.3,'#1a1a1a');riga(g,'CLOSED',FAT,W/2,H*.68,W*.8,H*.32,'#1a1a1a')},300))
    foglie(Y,K,F,-l,l,.05,.5,y+2.026,5,seed+3,.05);foglie(Y,K,F,-l,l,.8,1.1,y+.005,5,seed+4,.05);for(const e of [-l+.08,l-.08])sporco(Y,K,F,e,D-.1,[.036,.036],y,seed+e);mucchio(Y,K,F,0,.72,y,w,9,seed+5)}
}
ghiaccio.piede=[.93,.4,1.6,.6];ghiaccio.urto={tipo:'mobile',what:'latta',m:240,hold:2200}

// ---- propane for the grill: a cage against the wall (o 0) with twenty-pound cylinders on two shelves; one place is empty. w its width. M 16, X 90 + 60 a cylinder, Y 1700
export function bombole({M,X,Y},K,F,u,o,y,{seed=0,atl,w=1.8}={}){
  const h=k=>K.hash(seed*2.75+3.1,k),c=scegli([[.52,.52,.49],[.06,.1,.2],[.3,.31,.31]],h(1)),fe=smalto(K,c,{logoro:.22,basso:[y,.2,.3],seed:floor(h(2)*200)}),l=w/2,D=.7,H=1.66,ot=nudo(K,[.5,.36,.12],{logoro:.1}),f=[F.nx,0,F.nz];F=gira(F,u,o+.05,0);const p=(a,b,z)=>at(F,a,b,y+z),n=max(2,floor((w-.08)/.335)),col=[.55,.555,.545]
  if(M){const B=K.sty(C.DARK,[.018,.018,.018]),c_=i=>(i-(n-1)/2)*(w-.1)/n;for(let r=0;r<2;r++)for(let i=0,e=-1;i<=n;i++){const c=i<n&&h(40+r*9+i)>=.14;if(c&&e<0)e=i;if(!c&&e>=0){K.box(M,F,c_(e)-.07,c_(i-1)+.07,D-.28,D-.12,y+[.135,.915][r],y+[.34,1.12][r],B,'flrt');e=-1}}scatola(M,F,-l+.01,l-.01,.01,D-.02,y+H-.025,y+H-.008,fe,'fblrtd')}
  if(X){for(const a of [-l,l])for(const b of [0,D])cassa(X,F,a-.018,a+.018,b-.018,b+.018,y-.01,y+H,fe,.003,'fblr');for(const z of [.07,.85,H])for(const b of [D])cassa(X,F,-l,l,b-.016,b+.016,y+z-.016,y+z+.016,fe,.003,'fbtd');for(const a of [-l,l])for(const z of [.07,.85,H])cassa(X,F,a-.014,a+.014,0,D,y+z-.014,y+z+.014,fe,0,'lrtd');for(const z of [.078,.858])scatola(X,F,-l+.02,l-.02,.02,D-.02,y+z-.006,y+z+.006,fe,'ftd');for(const a of [-.02,.02])cassa(X,F,a-.0145,a+.0145,D+.019,D+.045,y+.1,y+H-.03,fe,.003,'fblr')
    cassa(X,F,-l+.02,l-.02,D-.02,D+.02,y+H+.02,y+H+.34,fe,.006);stampa(X,F,-l+.05,l-.05,D+.0315,y+H+.04,y+H+.32,foglio({atl},'propano'+w.toFixed(1),w-.1,.28,(g,W,H_)=>{g.fillStyle='#f1efe6';g.fillRect(0,0,W,H_);g.fillStyle='#1d4f8f';g.fillRect(0,0,W*.2,H_);g.fillStyle='#e8892a';g.beginPath();g.moveTo(W*.1,H_*.12);g.quadraticCurveTo(W*.16,H_*.45,W*.135,H_*.72);g.quadraticCurveTo(W*.1,H_*.95,W*.065,H_*.72);g.quadraticCurveTo(W*.045,H_*.5,W*.085,H_*.42);g.fill();riga(g,'PROPANE',FAT,W*.6,H_*.36,W*.72,H_*.5,'#1d4f8f');riga(g,'TANK EXCHANGE · PAY INSIDE',SANS,W*.6,H_*.78,W*.72,H_*.22,'#b3261c')},240))
    for(let r=0;r<2;r++)for(let i=0;i<n;i++){if(h(40+r*9+i)<.14)continue;const a=(i-(n-1)/2)*(w-.1)/n,b=D-.2+.02*(h(60+r*9+i)-.5),z=y+[.084,.864][r],S=smalto(K,col.map(v=>v*(.8+.3*h(80+r*9+i))),{logoro:.25,seed:i*17+r*5});torre(X,F,a,b,z,[[.1,0],[.1,.035],[.156,.1],[.156,.27],[.13,.34],[.05,.37]],Y?14:9,S)
      if(Y){giro(Y,p(a,b,z-y+.15),SU,[[.1605,0],[.1605,.12]],14,K.sty(C.TRIM,[.05,.13,.3]));const e=TAU*h(100+r*9+i);giro(Y,at(F,a,b,z+.35),SU,[[.104,0],[.107,.05],[.107,.105],[.1,.105],[.1,0]],11,S,{a0:e+.5,a1:e+TAU-.5});tubo(Y,[at(F,a,b,z+.36),at(F,a,b,z+.425)],[.018,.014],8,ot);giro(Y,at(F,a,b,z+.43),SU,[[.012,0],[.03,.004],[.032,.018],[.02,.026],[0,.026]],10,K.sty(C.TRIM,[.03,.12,.05]));const d=[F.tx*cos(e)+F.nx*sin(e),0,F.tz*cos(e)+F.nz*sin(e)];giro(Y,at(F,a,b,z+.395),d,[[.012,0],[.012,.03],[.017,.032],[.017,.05],[0,.05]],8,ot)}}}
  if(Y){ // wire in the doors and on the sides, the lock, what it says beside it
    const t=.0045,z0=.1,z1=H-.03;for(const s of [-1,1]){const a0=s>0?.035:-l+.02,a1=s>0?l-.02:-.035,m=9;for(let i=1;i<m;i++){const a=a0+(a1-a0)*i/m;piatto(Y,[p(a-t,D+.028,z0),p(a+t,D+.028,z0),p(a+t,D+.028,z1),p(a-t,D+.028,z1)],f,fe)}for(let i=1;i<17;i++){const z=z0+(z1-z0)*i/17;piatto(Y,[p(a0,D+.0325,z-t),p(a1,D+.0325,z-t),p(a1,D+.0325,z+t),p(a0,D+.0325,z+t)],f,fe)}
      const G=[F.tx*s,0,F.tz*s];for(let i=1;i<7;i++){const b=D*i/7;piatto(Y,[p(s*(l+.012),b-t,z0),p(s*(l+.012),b+t,z0),p(s*(l+.012),b+t,z1),p(s*(l+.012),b-t,z1)],G,fe)}for(let i=1;i<17;i++){const z=z0+(z1-z0)*i/17;piatto(Y,[p(s*(l+.0165),0,z-t),p(s*(l+.0165),D,z-t),p(s*(l+.0165),D,z+t),p(s*(l+.0165),0,z+t)],G,fe)}for(const z of [.3,.85,1.4])tubo(Y,[p(s*(l-.002),D+.03,z-.05),p(s*(l-.002),D+.03,z+.05)],.011,7,fe)}
    cassa(Y,F,-.05,.05,D+.046,D+.054,y+.93,y+.97,nudo(K,ZINCO,{logoro:.4}),.002);tubo(Y,[p(-.012,D+.062,.935),p(-.012,D+.066,.905),p(.012,D+.066,.905),p(.012,D+.062,.935)],.004,5,nudo(K,[.5,.51,.52]));cassa(Y,F,-.024,.024,D+.05,D+.075,y+.855,y+.905,ot,.004)
    const e=foglio({atl},'infiammabile',.26,.26,(g,W,H_)=>{g.clearRect(0,0,W,H_);g.fillStyle='#c5281c';g.beginPath();g.moveTo(W*.5,H_*.02);g.lineTo(W*.98,H_*.5);g.lineTo(W*.5,H_*.98);g.lineTo(W*.02,H_*.5);g.fill();g.strokeStyle='#f5efe4';g.lineWidth=W*.015;g.beginPath();g.moveTo(W*.5,H_*.07);g.lineTo(W*.93,H_*.5);g.lineTo(W*.5,H_*.93);g.lineTo(W*.07,H_*.5);g.closePath();g.stroke();riga(g,'FLAMMABLE',SANS,W/2,H_*.5,W*.66,H_*.13,'#fff');riga(g,'GAS',SANS,W/2,H_*.63,W*.3,H_*.12,'#fff');g.fillStyle='#fff';g.beginPath();g.moveTo(W*.5,H_*.16);g.quadraticCurveTo(W*.6,H_*.3,W*.53,H_*.4);g.lineTo(W*.46,H_*.4);g.quadraticCurveTo(W*.42,H_*.3,W*.5,H_*.16);g.fill();riga(g,'2',SANS,W/2,H_*.82,W*.1,H_*.13,'#fff')},300);if(e){cassa(Y,F,l*.5-.15,l*.5+.15,D+.0345,D+.0385,y+1.12,y+1.42,K.sty(C.TRIM,[.6,.6,.58]),.001);stampa(Y,F,l*.5-.13,l*.5+.13,D+.0415,y+1.14,y+1.4,e,su([.6,.6,.58]));stampa(Y,F,-l*.5-.16,-l*.5+.16,D+.036,y+1.16,y+1.31,foglio({atl},'bolli',.22,.1,BOLLI,360))}
    foglie(Y,K,F,-l,l,.05,D,y+H+.0,3,seed+3,.05);mucchio(Y,K,F,0,D-.02,y,w,10,seed+5,1);for(const a of [-l,l])sporco(Y,K,F,a,D,[.019,.019],y,seed+a)}
}
bombole.piede=[.9,.36,1.6,.6];bombole.urto={tipo:'mobile',what:'ferro',m:210,hold:1500}

// ==== along the open road: what the State, the county and the telephone company have put there. o: to the driver who comes, u: to his right
const PELLE={code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0}
// a post of ribbed steel, its open side to the back: b<1 bent there by the plow, by k metres at its top
function montante({M,X,Y},K,F,y,H,S,{k=0,b=.32,w=.05}={}){
  const piega=(u,o,z)=>{const t=max(0,(z-b)/(H-b||1));return at(F,u+k*t,o+abs(k)*.35*t,y+z-abs(k)*.18*t*t)},zz=k?[-.12,b-.03,b+.04,H]:[-.12,H]
  const lista=(W,u0,u1,o0,o1,n)=>{for(const s of [1,-1])manto(W,zz.map(z=>[piega(u0,o0,z),piega(u1,o1,z)]),zz.map(()=>[0,1].map(()=>unit([F.tx*n[0]*s+F.nx*n[1]*s,0,F.tz*n[0]*s+F.nz*n[1]*s]))),zz.map(z=>[[0,z],[hypot(u1-u0,o1-o0),z]]),S)}
  if(M&&!X)lista(M,-w/2,w/2,0,0,[0,1]);else if(M)lista(M,-w/2+.008,w/2-.008,-.012,-.012,[0,1])
  if(X){lista(X,-w*.24,w*.24,0,0,[0,1]);for(const s of [-1,1]){lista(X,s*w*.24,s*w*.3,0,-.024,[s,.2]);lista(X,s*w*.3,s*w*.56,-.024,-.024,[0,1])}}
  if(Y)for(let z=.1;z<H-.02;z+=.0508)giro(Y,piega(0,.0006,z),[F.nx,0,F.nz],[[.0052,.0026],[0,.0026]],5,K.sty(C.DARK,[.004,.004,.005]))
  return piega
}
const erbaccia=(Y,K,F,y,seed,n=5,r=.07,h=.2)=>{for(let i=0;i<n;i++)ciuffo(Y,K,at(F,r*2*(K.hash(seed+i,71)-.5),r*2*(K.hash(seed+i,72)-.5),y),.07,h*(.6+.7*K.hash(seed+i,73)),4,seed+i*5,K.hash(seed+i,74)<.5?[.11,.12,.045]:[.2,.15,.07],.12)}
const catarifrangente=(c,c2)=>(g,W,H)=>{g.fillStyle=c;g.fillRect(0,0,W,H);g.strokeStyle=c2;g.lineWidth=max(1,W*.03);for(let i=-3;i<9;i++)for(const s of [1,-1]){g.beginPath();g.moveTo(W*i/5,0);g.lineTo(W*i/5+s*H,H);g.stroke()}g.strokeRect(0,0,W,H);usura(g,W,H,1.2,3)}

// ---- a delineator at the edge of the shoulder: 0 ribbed steel with a reflector plate, 1 a flat post of fibreglass, 2 the stake that shows the plow its way.
// destra 1: white, seen on the right; 0 amber. M 8, X 60, Y 500
export function delineatore(W3,K,F,u,o,y,{seed=0,atl,tipo,destra=1}={}){
  const h=k=>K.hash(seed*1.63+2.2,k),t=tipo??(h(1)<.6?0:h(1)<.86?1:2),l=.05*(h(2)-.5),m=.07*(h(3)-.5);F=gira(F,u,o,.16*(h(4)-.5));const w3={M:pende(W3.M,F,y,l,m),X:pende(W3.X,F,y,l,m),Y:pende(W3.Y,F,y,l,m)},{M,X,Y}=w3,f=[F.nx,0,F.nz],r=foglio({atl},'rifl'+(destra?1:0),.09,.2,destra?catarifrangente('#eceae0','#c9cac6'):catarifrangente('#f0a21c','#c97f10'),260),r2=foglio({atl},'rifl0',.09,.2,catarifrangente('#f0a21c','#c97f10'),260)
  if(t===0){const S=h(5)<.5?smalto(K,[.02,.06,.04],{g:y,seed:floor(h(6)*200),logoro:.16,basso:[y,.2,.2]}):nudo(K,ZINCO,{g:y,seed:floor(h(6)*200),logoro:.16}),k=h(7)<.24?.22*(h(8)-.5):0,q=montante(w3,K,F,y,1.24,S,{k}),e=(z,d)=>piu(q(0,0,z),f,d)
    if(M){for(const s of [1,-1])quadro(M,e(1.11,s>0?.004:-.03),f.map(v=>v*s),SU,.09,.2,s>0?r:r2)}
    if(X){const al=nudo(K,[.5,.51,.52],{logoro:.03}),c=q(0,.0,1.11);asse(X,piu(piu(c,SU,-.105),f,.013),piu(piu(c,SU,.105),f,.013),f,.1,.0025,al,0);quadro(X,piu(c,f,.0253),f,SU,.092,.202,r)}
    if(Y)for(const s of [-1,1])bullone(Y,piu(piu(q(0,0,1.11),SU,s*.07),f,.027),f,.0065,.005,nudo(K,ZINCO,{logoro:.6}),6,false)
  }else if(t===1){const c=scegli([[.13,.07,.035],[.62,.61,.57],[.62,.61,.57]],h(5)),S=K.sty(C.TRIM,c,{g:y,seed:floor(h(6)*200)}),B=.105,arco=(z,d)=>Array.from({length:5},(_,i)=>{const a=(i-2)/2;return at(F,a*B/2,-.02*a*a+d+.05*h(7)*(z/1.2)**2,y+z)}),nn=s=>Array.from({length:5},(_,i)=>unit([F.nx+F.tx*(i-2)*.32,0,F.nz+F.tz*(i-2)*.32]).map(v=>v*s))
    if(M)scatola(M,F,-.04,.04,-.016,-.012,y-.1,y+1.18,S,'fb')
    if(X){for(const s of [1,-1])manto(X,[-.1,.6,1.18,1.24].map((z,j)=>arco(z,s*.0018).map((p,i)=>j===3?piu(p,SU,-.012*(i-2)**2):p)),[0,1,2,3].map(()=>nn(s)),[0,.6,1.2,1.25].map(z=>[0,1,2,3,4].map(i=>[i*.026,z])),S);quadro(X,at(F,0,.012+.05*h(7)*.8,y+1.09),f,SU,.076,.2,r)}
    if(Y&&h(8)<.6)quadro(Y,at(F,0,.0066+.05*h(7)*.47,y+.82),f,SU,.052,.21,foglio({atl},'fibra',.052,.21,(g,W,H)=>{g.fillStyle='#e2620f';g.fillRect(0,0,W,H);['CAUTION','BURIED','CABLE','CALL 811'].forEach((v,i)=>riga(g,v,SANS,W/2,H*(.16+.22*i),W*.88,H*.13,'#fff'))},420))
  }else{const S=K.sty(L.LUMBER,[.4,.33,.22],{g:y,seed:floor(h(6)*200)}),A=K.sty(C.TRIM,vivo([.38,.065,.006]));
    if(M)scatola(M,F,-.014,.014,-.009,.009,y-.1,y+1.1,S,'fblr');if(X){cassa(X,F,-.019,.019,-.011,.011,y-.1,y+.98,S,.002,'fblr');cassa(intinta(X,aranc(atl,.1)),F,-.019,.019,-.011,.011,y+.98,y+1.22,A,.002,'fblrt');quadro(X,at(F,0,.0215,y+1.06),f,SU,.036,.07,r)}
    if(Y){const p=[0,.3,.7,1].map(t=>at(F,.02+.02*t,.012-.06*t,y+1.19-.24*t+.03*sin(t*6)));nastro(Y,p,[F.nx,0,F.nz],.024,K.sty(C.TRIM,vivo([.7,.1,.04])))}}
  if(Y){erbaccia(Y,K,F,y,seed+3,4);sporco(Y,K,F,0,-.01,.05,y,seed,1);foglie(Y,K,F,-.25,.25,-.2,.2,y+.012,2,seed+7,.05)}
}
delineatore.piede=[.04,-.04,1.1,.5];delineatore.urto={tipo:'palo',what:'ferro',m:3,hold:0}


// ---- the telephone company's pedestal, .95 m high, heaved by the frost, and beside it the flat post that says a cable lies here. tipo 0 square, 1 round. X 120, Y 900
export function colonnina(W3,K,F,u,o,y,{seed=0,atl,tipo,paletto=1}={}){
  const h=k=>K.hash(seed*1.81+5.9,k),t=tipo??(h(1)<.68?0:1),l=.11*(h(2)-.5),m=.09*(h(3)-.5),F0=F;F=gira(F,u,o,.4*(h(4)-.5));const M=pende(W3.M,F,y,l,m),X=pende(W3.X,F,y,l,m),Y=pende(W3.Y,F,y,l,m),f=[F.nx,0,F.nz],c=scegli([[.17,.21,.135],[.2,.2,.165],[.13,.17,.12]],h(5)),S=smalto(K,c,{g:y,seed:floor(h(6)*200),logoro:.06,basso:[y,.16,.16]}),nero=K.sty(C.DARK,[.007,.007,.008]),fe=nudo(K,ZINCO,{logoro:.5}),n=100+floor(h(7)*890),et=foglio({atl},'tp'+n%7,.1,.05,(g,W,H)=>{g.fillStyle='#d8d4c4';g.fillRect(0,0,W,H);riga(g,'TP '+(100+n%7*37),SANS,W/2,H*.54,W*.84,H*.72,'#1b1b18');usura(g,W,H,1.5,n%7)},420),av=foglio({atl},'cavo',.1,.13,avviso('CAUTION',['TELEPHONE CABLE','Before digging','call 811'],'#e2620f'),420)
  if(!t){const a=.105,b=.085,H=.96
    if(M)scatola(M,F,-a+.012,a-.012,-b+.012,b-.012,y-.05,y+H-.02,S,'fblrt')
    if(X){cassa(X,F,-a,a,-b,b,y-.08,y+H-.1,S,.012,'fblr');cassa(X,F,-a-.01,a+.01,-b-.01,b+.01,y+H-.14,y+H,S,.018,'fblrtd');quadro(X,at(F,0,b+.0105,y+.62),f,SU,.1,.13,av)}
    if(Y){schizzi(Y,K,F,a,b,y-.004,S,seed);schizzo(Y,K,F,-a+.012,a-.012,b+.003,y,.2,S,seed);scatola(Y,F,-a+.004,a-.004,b+.0005,b+.0034,y+.335,y+.342,nero,'f');cassa(Y,F,-.012,.012,b,b+.011,y+.44,y+.47,fe,.003,'flrtd');quadro(Y,at(F,0,b+.0036,y+.52),f,SU,.09,.045,et);for(const s of [-1,1])scatola(Y,F,s*(a-.018)-.0015,s*(a-.018)+.0015,b,b+.0032,y+.02,y+H-.15,nero,'f')
      foglie(Y,K,F,-a,a,-b,b,y+H+.003,1,seed+4,.05)}
  }else{const r=.135,H=.82
    if(M)torre(M,F,0,0,y,[[r-.014,-.05],[r-.014,H-.08],[.02,H-.015]],6,S)
    if(X){torre(X,F,0,0,y,[[r,-.08],[r,H-.2]],14,S);torre(X,F,0,0,y,[[r+.011,H-.2],[r+.011,H-.09],[r-.01,H-.045],[r*.55,H-.012],[0,H]],14,S,{cr:.004});quadro(X,at(F,0,r+.0105,y+.42),f,SU,.1,.13,av)}
    if(Y){torre(Y,F,0,0,y,[[r+.0032,.0],[r+.0032,.05],[r+.001,.16]].map(([a,b],i)=>[a,b,{...S,col:mista(S.col,[.085,.066,.044],[1,.6,0][i])}]),16,S);torre(Y,F,0,0,y,[[r+.0105,H-.2002],[r-.002,H-.2002]],16,nero);quadro(Y,at(F,0,r+.0034,y+.33),f,SU,.09,.045,et);cassa(Y,F,r*.72-.012,r*.72+.012,r*.72-.004,r*.72+.012,y+H-.17,y+H-.14,fe,.003);foglie(Y,K,F,-.07,.07,-.07,.07,y+H-.006,1,seed+4,.05)}}
  if(Y){sporco(Y,K,F,0,0,.14,y,seed,1);erbaccia(Y,K,F,y,seed+9,9,.17,.3);foglie(Y,K,F,-.4,.4,-.3,.4,y+.012,4,seed+6,.05)}
  if(paletto&&h(8)<.7)delineatore(W3,K,F0,u+(h(9)<.5?-1:1)*(.36+.2*h(10)),o-.05,y,{seed:floor(h(11)*200),atl,tipo:1})
}
colonnina.piede=[.12,.1,.9,.6];colonnina.urto={tipo:'cassetta',what:'plastica',m:9,hold:60}

// a stone, never round: r its half width
export function sasso(W,K,p,r,seed,S,n=6){const H=k=>K.hash(seed*2.7+1,k),a0=TAU*H(1),P=[],N=[],T=[],q=(a,t)=>{const e=1+.22*sin(a*2+a0)*sin(t)+.15*sin(a*3+a0*2+t)-.2*max(0,cos(a-a0*3)-.6),s=sin(t);return [p[0]+cos(a)*s*r*e*(1+.35*H(2)),p[1]+cos(t)*r*(.55+.3*H(3))*(1-.2*max(0,sin(a+a0))),p[2]+sin(a)*s*r*e]}
  for(const t of [0,.75,1.35,1.95]){P.push(Array.from({length:n+1},(_,i)=>q(TAU*(i%n)/n,t)));N.push(Array.from({length:n+1},(_,i)=>{const a=TAU*i/n;return unit([cos(a)*sin(t),cos(t)*1.4+.1,sin(a)*sin(t)])}));T.push(Array.from({length:n+1},(_,i)=>[r*TAU*i/n,r*t]))}manto(W,P,N,T,S)}

// ---- the end of the pipe that takes the ditch under a drive; o: out of the pipe, y: the bed of the ditch. tipo 0 corrugated steel, 1 black plastic. X 420, Y 1500
export function scolo({M,X,Y},K,F,u,o,y,{seed=0,r=.19,tipo,l=.42,dietro=.7,sassi=7}={}){
  const h=k=>K.hash(seed*2.21+3.4,k),t=tipo??(h(1)<.6?0:1),f=[F.nx,0,F.nz];F=gira(F,u,o,.14*(h(2)-.5));const S=t?K.sty(C.TRIM,[.014,.0145,.016],{g:y,seed:9}):nudo(K,ZINCO,{g:y,seed:floor(h(3)*200),logoro:.36,basso:[y,r*1.4,.55]}),c=at(F,0,0,y+r*.62),d=[F.nx,-.045,F.nz],buio=K.sty(C.DARK,[.004,.004,.004]),fango=K.sty(C.TRIM,[.06,.045,.03]),pietra=i=>K.sty(L.FIELD,scegli([[.13,.127,.118],[.095,.092,.09],[.17,.158,.135],[.115,.098,.075]],h(30+i)),{paint:1,seed:floor(h(40+i)*200)}),passo=t?.05:.034,o0=-dietro
  if(M)giro(M,c,d,[[r,o0],[r,l],[r-.01,l],[r-.01,l-.1]],7,S)
  if(X){giro(X,c,d,[[r+.004,o0],[r+.004,l]],14,S);giro(X,c,d,[[r+.004,l],[r-.006,l]],14,S);giro(X,piu(c,d,l),d.map(v=>-v),[[r-.007,0,S],[r-.008,.045,S]],12,S);giro(X,piu(c,d,l-.045),d.map(v=>-v),[[r-.0081,0],[r-.02,.05],[0,.075]],12,buio)
    {const n=16,g=(a,k)=>{const s=sin(a),b=l+.12+(s>0?.36:.34)*s*k*(1+.3*(h(140+round(a/TAU*n)%n)-.5)),w=b<l?r*.86:r*(1+.9*(b-l)/.5)*(1+.3*(h(160+round(a/TAU*n)%n)-.5));return at(F,cos(a)*w*k,b,y+.012+.012*(1-k))},V=[0,.62,1].map(k=>Array.from({length:n+1},(_,i)=>g(TAU*(i%n)/n,k)));manto(X,V,V.map(q=>q.map(()=>SU)),V.map(q=>q.map(p=>[p[0]%64,p[2]%64])),[1,1.1,.8].map(k=>({...fango,col:fango.col.map(v=>v*k)})))}
    for(let i=0;i<sassi;i++){const s=i%2?1:-1,b=l-.04-.5*h(50+i),a=s*(r+.07+.2*h(54+i));sasso(X,K,at(F,a,b,y+.03+.09*h(60+i)*(i%3)),.075+.09*h(64+i),seed+i*3,pietra(i))}}
  if(Y){const P=[];for(let z=o0+.3;z<l-.012;z+=passo)P.push([r+.0045,z],[r+(t?.021:.0145),z+passo*.5]);P.push([r+.0045,l-.004]);giro(Y,c,d,P,18,S)
    // a lip that a mower has bent; silt and leaves in the bed; small stones
    for(let i=0;i<10;i++)sasso(Y,K,at(F,(h(70+i)-.5)*r*3.4,l+.1+.75*h(80+i),y+.014),.018+.03*h(90+i),seed+i*1.9,pietra(i%4),5);foglie(Y,K,F,-r*.8,r*.8,l-.24,l+.5,y+.02,9,seed+5,.055);foglie(Y,K,F,-r*2.4,r*2.4,-.2,l+.8,y+.03,8,seed+11,.05)
    for(let i=0;i<9;i++){const s=i%2?1:-1;ciuffo(Y,K,at(F,s*(r+.12+.28*h(100+i)),l-.8*h(110+i),y+.05),.1,.2+.2*h(120+i),5,seed+i*4,h(130+i)<.5?[.12,.13,.045]:[.24,.17,.08],.2)}}
}
scolo.piede=null

// ---- road works. ARANCIO: what daylight makes glow, a year in the sun; cono, bidone, cartelloLavori stand one by one, each on its own ground
const ARANCIO=[[.4,.07,.004],[.37,.075,.008],[.35,.085,.014]]
const pezza=(atl,k,c,w=1.3)=>foglio({atl},'pezza-'+k,.2,.2,(g,W,H)=>{g.fillStyle=c;g.fillRect(0,0,W,H);usura(g,W,H,w,k.length)},150)
// a writer that lays that patch on whatever is written, wandering about in it so that no two sides are equally dirty
const intinta=(W,r)=>{if(!W||!r)return W;const Q=Object.create(W);Q.vtx=(p,n,u,v)=>W.vtx(p,n,(r[0]+r[2])/2+(r[2]-r[0])*.4*sin(u*3.1+v*1.7),((r[1]+r[3])/2+(r[3]-r[1])*.4*sin(v*2.9+u*1.3))*32,PELLE,0,0);return Q}
const ARAN=['#e8580c','#dd5a16','#cf5f22'],bianca=atl=>pezza(atl,'bianco','#dedcd2'),aranc=(atl,h)=>{const i=min(2,floor(h*3));return pezza(atl,'arancio'+i,ARAN[i])}
// a cone 71 cm high with two white collars. M 34, X 150, Y 500
export function cono(W3,K,F,u,o,y,{seed=0,atl}={}){
  const h=k=>K.hash(seed*1.39+9.2,k),l=.05*(h(2)-.5),m=.05*(h(3)-.5);F=gira(F,u,o,TAU*h(1));const M=pende(W3.M,F,y,l,m),X=pende(W3.X,F,y,l,m),Y=pende(W3.Y,F,y,l,m),A=K.sty(C.TRIM,vivo(scegli(ARANCIO,h(4))),{g:y,seed:floor(h(5)*200)}),B=K.sty(C.TRIM,[.62,.62,.59],{g:y,seed:floor(h(6)*200)}),N=K.sty(C.TRIM,[.016,.016,.017],{g:y,seed:4}),R=z=>.132-.146*(z-.034),p=(a,d,z)=>at(F,cos(a)*d,sin(a)*d,y+z)
  const ra=aranc(atl,h(4)),rb=bianca(atl),fasce=(W,e,n)=>{const a=intinta(W,ra),b=intinta(W,rb);for(const [z0,z1,w] of e?[[.034,.29],[.29,.598,1],[.598,.7]]:[[.034,.29],[.29,.392,1],[.392,.445],[.445,.598,1],[.598,.7]])torre(w?b:a,F,0,0,y,[[R(z0)-e,z0],[R(z1)-e,z1]],n,w?B:A)}
  if(M){fasce(M,.012,6);scatola(M,F,-.165,.165,-.165,.165,y,y+.022,N,'t')}
  if(X){fasce(X,0,12);torre(intinta(X,ra),F,0,0,y,[[R(.7),.7],[.03,.709],[.021,.711]],12,A);torre(X,F,0,0,y,[[.021,.711],[.018,.69],[0,.69]],12,N);const q=[[-.13,-.18],[.13,-.18],[.18,-.13],[.18,.13],[.13,.18],[-.13,.18],[-.18,.13],[-.18,-.13]],n=q.length;for(let i=0;i<n;i++){const a=q[i],b=q[(i+1)%n],v=unit([F.tx*(a[0]+b[0])+F.nx*(a[1]+b[1]),0,F.tz*(a[0]+b[0])+F.nz*(a[1]+b[1])]),s=.94;piatto(X,[at(F,...a,y),at(F,...b,y),at(F,b[0]*s,b[1]*s,y+.03),at(F,a[0]*s,a[1]*s,y+.03)],v,N);piatto(X,[at(F,a[0]*s,a[1]*s,y+.03),at(F,b[0]*s,b[1]*s,y+.03),at(F,0,0,y+.036)],SU,N)}}
  if(Y){torre(intinta(Y,ra),F,0,0,y,[[.158,.0302],[.154,.036],[.14,.041],[.1335,.05]],18,A);for(const z of [.287,.395,.442,.601])torre(intinta(Y,rb),F,0,0,y,[[R(z)+.0006,z-.003],[R(z)+.0032,z],[R(z)+.0006,z+.003]],18,B)
    // tyre marks, scrapes and the letters of the town
    for(let i=0;i<6;i++){const a=TAU*h(20+i),z=.08+.52*h(30+i),d=.04+.09*h(40+i),b=a+.5*(h(50+i)-.5),n=[F.tx*cos(a)+F.nx*sin(a),.14,F.tz*cos(a)+F.nz*sin(a)];piatto(Y,[p(a,R(z)+.0034,z),p(a+.12,R(z)+.0034,z),p(b+.1,R(z+d)+.0034,z+d),p(b,R(z+d)+.0034,z+d)],unit(n),K.sty(C.TRIM,h(60+i)<.6?[.03,.028,.027]:[.22,.1,.05]))}
    sporco(Y,K,F,0,0,[.18,.18],y,seed,0);foglie(Y,K,F,-.16,.16,-.16,.16,y+.037,1,seed+4,.045);foglie(Y,K,F,-.4,.4,-.4,.4,y+.006,2,seed+6,.05)}
}
cono.piede=[.17,.17,.5,.6];cono.urto={tipo:'cono',what:'gomma',m:3.2,hold:0}

// a barrel 92 cm high, four steps, orange and white; its foot a tyre's side wall; one in three carries a lamp. M 74, X 330, Y 900
export function bidone(W3,K,F,u,o,y,{seed=0,atl,luce}={}){
  const h=k=>K.hash(seed*1.67+3.3,k),l=.035*(h(2)-.5),m=.035*(h(3)-.5),lu=luce??h(1)<.34;F=gira(F,u,o,TAU*h(4));const M=pende(W3.M,F,y,l,m),X=pende(W3.X,F,y,l,m),Y=pende(W3.Y,F,y,l,m),A=K.sty(C.TRIM,vivo(scegli(ARANCIO,h(5))),{g:y,seed:floor(h(6)*200)}),B=K.sty(C.TRIM,[.6,.6,.57],{g:y,seed:floor(h(7)*200)}),N=K.sty(C.TRIM,[.017,.017,.018],{g:y,seed:8}),p=(a,d,z)=>at(F,cos(a)*d,sin(a)*d,y+z)
  // (each step a hand high in its own colour, the edge to the next one turned in)
  const gradi=[[.05,.23,.292,.284,A],[.23,.41,.276,.268,B],[.41,.59,.26,.252,A],[.59,.755,.244,.236,B],[.755,.88,.228,.214,A]],ra=aranc(atl,h(5)),rb=bianca(atl),in_=(W,S)=>intinta(W,S===A?ra:rb)
  if(M)for(const [a,b,r,q,S] of gradi)torre(in_(M,S),F,0,0,y,[[r-.014,a],[q-.014,b],...b>.87?[[0,.88]]:[]],7,S)
  if(X){for(const [i,[a,b,r,q,S]] of gradi.entries())torre(in_(X,S),F,0,0,y,[...i?[[gradi[i-1][3],a]]:[],[r,a+(i?.008:0)],[q,b],...i===4?[[.2,.892],[0,.895]]:[]],14,S);torre(X,F,0,0,y,[[.43,0],[.425,.05],[.4,.075],[.3,.08]],14,N)
    const n=6,P=s=>Array.from({length:n+1},(_,i)=>{const a=PI*i/n;return at(F,-cos(a)*.085,s,y+.885+sin(a)*.05)});tubo(in_(X,A),P(0),.018,5,A)
    if(lu){giro(in_(X,A),at(F,0,.0,y+1.035),[F.nx,0,F.nz],[[.0,-.045],[.075,-.04],[.092,-.026],[.092,.026],[.075,.04],[0,.045]],12,A);cassa(X,F,-.055,.055,-.035,.035,y+.885,y+.955,K.sty(C.TRIM,[.03,.03,.032]),.006,'fblrt')}}
  if(Y){for(const [i,[a,b,r,q,S]] of gradi.entries()){if(i)torre(in_(Y,S),F,0,0,y,[[r+.0032,a+.006],[r+.0034,a+.014],[r+.0008,a+.022]],22,S)}
    for(const r of [.33,.365,.4])torre(Y,F,0,0,y,[[r-.006,.0795-(r-.3)*.045+.0],[r,.0858-(r-.3)*.05],[r+.006,.079-(r-.3)*.06]],22,N)
    for(let i=0;i<7;i++){const a=TAU*h(20+i),g=gradi[floor(h(30+i)*5)],z=g[0]+.03+.06*h(40+i),d=.05*h(50+i)+.02,n=unit([F.tx*cos(a)+F.nx*sin(a),.05,F.tz*cos(a)+F.nz*sin(a)]),r=z=>g[2]+(g[3]-g[2])*(z-g[0])/(g[1]-g[0])+.0034;piatto(Y,[p(a,r(z),z),p(a+.16+.2*h(60+i),r(z),z+.01),p(a+.2,r(z+d),z+d),p(a+.04,r(z+d),z+d)],n,K.sty(C.TRIM,h(70+i)<.55?[.035,.032,.03]:[.2,.12,.07]))}
    if(lu)for(const s of [-1,1])bullone(Y,at(F,s*.04,.036,y+.92),[F.nx,0,F.nz],.007,.006,nudo(K,ZINCO,{logoro:.5}),6,false)
    sporco(Y,K,F,0,0,.43,y,seed,0);for(let i=0;i<3;i++){const a=TAU*h(80+i);foglia(Y,K,p(a,.34,.083),seed+i*2.1,.05)}foglie(Y,K,F,-.6,.6,-.6,.6,y+.006,3,seed+6,.05)}
}
bidone.piede=[.3,-.3,.9,.7];bidone.urto={tipo:'bidone',what:'plastica',m:16,hold:0}

// a warning on a folding stand: cloth 1.22 m square stood on its corner, two flags over it, a sandbag on one leg. u across the road. M 26, X 420, Y 900
const LAVORI=[['ROAD','WORK','AHEAD'],['SHOULDER','WORK',''],['BUMP','',''],['END','ROAD WORK','']]
export function cartelloLavori(W3,K,F,u,o,y,{seed=0,atl,testo=0}={}){
  const h=k=>K.hash(seed*1.23+4.4,k),{M,X,Y}=W3,T=Array.isArray(testo)?testo:LAVORI[testo%4],w=1.22,R=w*Math.SQRT1_2,z0=y+.42+R,f=[F.nx,0,F.nz];F=gira(F,u,o,.12*(h(1)-.5));f[0]=F.nx;f[2]=F.nz;const p=(a,z,d=0)=>at(F,a,d,z0+z),al=nudo(K,[.5,.51,.52],{logoro:.06}),nero=K.sty(C.DARK,[.01,.01,.011]),A=K.sty(C.TRIM,vivo([.38,.065,.006])),ra=pezza(atl,'panno','#e25210',.2)
  const r=foglio({atl},'lavori'+T.join(''),w,w,(g,W,H)=>{g.fillStyle='#ee6413';g.fillRect(0,0,W,H);g.save();g.translate(W/2,H/2);g.rotate(PI/4);const v=T.filter(Boolean),D=W*Math.SQRT2,n=v.length;v.forEach((t,i)=>{const q=(i-(n-1)/2)*D*.15,l=(D*.5-abs(q)-D*.075)*2*.86;riga(g,t,SANS,0,q,l,D*.125,'#17110c')});g.restore();g.strokeStyle='#17110c';g.lineWidth=W*.016;g.strokeRect(W*.028,H*.028,W*.944,H*.944);usura(g,W,H,.9,5)},170),vento=.035*(h(2)-.3),dr=F.tx*F.nz-F.tz*F.nx>0
  // the cloth: held at its four corners, slack between them. (a,b) 0..1 along its two edges; the sheet's own edges run up to the right and up to the left
  const telo_=(W,n,s,S)=>{const P=[],N=[],U=[],q=(a,b)=>{const x=(a-b)*R,z=(a+b-1)*R;return p(x,z,s*.0+.018+vento*sin(a*PI)*sin(b*PI)*1.6+.012*sin(a*7+b*3)*sin(a*PI)*sin(b*PI))};for(let j=0;j<=n;j++){P.push([]);N.push([]);U.push([]);for(let i=0;i<=n;i++){const a=i/n,b=j/n,t=unit(croce(piu(q(a+.01,b),q(a-.01,b),-1),piu(q(a,b+.01),q(a,b-.01),-1))),g=(t[0]*F.nx+t[2]*F.nz)*s<0?-1:1;P[j].push(s<0?piu(q(a,b),f,-.003):q(a,b));N[j].push(t.map(v=>v*g));U[j].push(S?[a*w,b*w]:dr?[r[0]+(r[2]-r[0])*a,(r[1]+(r[3]-r[1])*b)*32]:[r[0]+(r[2]-r[0])*b,(r[1]+(r[3]-r[1])*a)*32])}}manto(W,P,N,U,S||PELLE)}
  if(M){if(r)telo_(X?{...nulla,vtx(){},idx:[]}:M,1,1);const q=[p(0,-R),p(R,0),p(0,R),p(-R,0)];piatto(M,q,f.map(v=>-v),K.sty(C.TRIM,[.5,.17,.05]));if(!r)piatto(M,q,f,A);scatola(M,F,-.014,.014,-.05,-.02,y+.1,z0-R+.1,al,'fblr');for(const s of [-1,1])asse(M,at(F,s*.06,-.036+s*.038,y+.315),at(F,s*.62,-.036+s*.376,y+.032),SU,.013,.013,al,0,'fblrtd')}
  if(X){if(r)telo_(X,6,1);telo_(X,3,-1,K.sty(C.TRIM,[.42,.2,.09]));for(const [a,b] of [[p(0,-R+.02,-.012),p(0,R-.02,-.012)],[p(-R+.02,0,-.012),p(R-.02,0,-.012)]])asse(X,a,b,f,.026,.007,K.sty(C.TRIM,[.05,.05,.052]),.001)
    cassa(X,F,-.02,.02,-.055,-.017,y+.24,z0-R+.34,al,.003,'fblrt');for(const s of [-1,1])for(const g of [-1,1])asse(X,at(F,s*.03,-.036+g*.02,y+.33),at(F,s*.66,-.036+g*.4,y+.012),SU,.026,.026,al,.003)
    for(const s of [-1,1]){const O={...K.sty(C.TRIM,vivo([.3,.06,.008]),{seed:3}),neve:p=>p[1]+.025*(.5+.5*sin(p[0]*23+p[2]*17+seed))},P=[],u_=[F.tx*s*.7071,.7071,F.tz*s*.7071];for(const [i,d] of [[-.022,.029],[0,.029],[0,.007]])P.push([0,1,2,3,4].map(k=>piu(p(s*R*(1-k/4),R*k/4,d),u_,i)));for(const [a,b,n] of [[0,1,f],[1,2,u_]])manto(X,[P[a],P[b]],[0,1].map(()=>P[0].map(()=>n)),[0,.022].map(v=>P[0].map((_,k)=>[k*R*.35,v])),O)}
    // two flags on staffs, spread like ears (the cloth falls in folds along its staff: a net twisted across it has no back where the test of the signs looks for one)
    for(const s of [-1,1]){const b=p(s*.02,R-.04,-.02),t=p(s*.33,R+.6,-.03),d=unit(piu(t,b,-1));tubo(X,[b,t],.0095,6,K.sty(C.TRIM,[.6,.55,.44],{seed:5}));const g=(a,c)=>piu(piu(piu(t,d,-.4*c-.01),[F.tx*s,0,F.tz*s],.4*a),[f[0],0,f[2]],.05*sin(a*5+c*.35+seed+s)*a).map((v,i)=>i===1?v-.26*a*a-.05*a:v),P=[],N=[],U=[];for(let j=0;j<=3;j++){P.push([]);N.push([]);U.push([]);for(let i=0;i<=4;i++){const a=i/4,c=j/3,n=unit(croce(piu(g(a+.02,c),g(a-.02,c),-1),piu(g(a,c+.02),g(a,c-.02),-1))),k=n[0]*f[0]+n[2]*f[2]<0?-1:1;P[j].push(g(a,c));N[j].push(n.map(v=>v*k));U[j].push([a*.4,c*.4])}}const Z=intinta(X,ra);manto(Z,P,N,U,A);manto(Z,P.map((q,j)=>q.map((v,i)=>piu(v,N[j][i],-.002))),N.map(q=>q.map(v=>v.map(x=>-x))),U,A)}}
  if(Y){for(const s of [-1,1]){const c=[0,1,2,3,4,5,6].flatMap(i=>[0,1,2,3,4].map(k=>{const a=TAU*k/5;return at(F,s*.032+cos(a)*.017,-.036+sin(a)*.017,y+.21+(i+k/5)*.017)}));tubo(Y,c,.0028,4,nudo(K,ZINCO,{logoro:.7}))}
    cassa(Y,F,-.06,.06,-.075,.0,y+.31,y+.345,al,.003);cassa(Y,F,-.055,.055,-.07,-.004,y+.17,y+.205,al,.003);for(const [a,z] of [[0,-R+.03],[0,R-.03],[-R+.03,0],[R-.03,0]])cassa(Y,F,a-.045,a+.045,-.024,-.004,z0+z-.045,z0+z+.045,nero,.002)
    for(const s of [-1,1])for(const g of [-1,1])cassa(Y,F,s*.66-.02,s*.66+.02,-.036+g*.4-.02,-.036+g*.4+.02,y,y+.014,nero,.004,'fblrt')
    const b=at(F,.42,.16,y+.17);guanciale(Y,b,unit([.12*F.tx,1,.12*F.tz]),[F.tx,0,F.tz],.24,.44,.12,K.sty(C.TRIM,[.3,.31,.29],{g:y,seed:5}),seed);erbaccia(Y,K,F,y,seed+5,4,.4,.16);foglie(Y,K,F,-.8,.8,-.5,.6,y+.01,5,seed+4,.05)}
}
const nulla={count:0}
cartelloLavori.piede=[.6,.4,.3,.35];cartelloLavori.urto={tipo:'cartello',what:'telo',m:14,hold:0}

// what they have left for tomorrow: a heap of crushed stone with a shovel in it, two lengths of black pipe. X 330, Y 700
export function ghiaia({M,X,Y},K,F,u,o,y,{seed=0,r=1.05,h:H=.55}={}){
  const h=k=>K.hash(seed*1.11+7.7,k);F=gira(F,u,o,.3*(h(1)-.5));const S=K.sty(C.GRAVEL,[.3,.29,.27],{seed:floor(h(2)*190)}),n=16,g=(a,t,giu=0)=>{const e=1+.11*sin(a*2+seed)+.07*sin(a*5+seed*2)+.04*sin(a*9+t*4),z=max(0,1-t)**.86*(1+(.09*sin(a*3+t*6+seed)+.06*sin(a*7+t*9))*min(1,t*3));return at(F,cos(a)*r*1.25*t*e+.12*r*(1-t),sin(a)*r*t*e,y+H*z-.015-giu)},no=(a,t)=>{const v=unit(croce(piu(g(a+.1,t),g(a-.1,t),-1),piu(g(a,min(1,t+.06)),g(a,max(.0,t-.06)),-1)));return v[1]<0?v.map(x=>-x):v},R=[0,.16,.36,.58,.8,1]
  const heap=(W,R,n,giu)=>manto(W,R.map(t=>Array.from({length:n+1},(_,i)=>g(TAU*(i%n)/n,t,giu))),R.map(t=>Array.from({length:n+1},(_,i)=>t?no(TAU*i/n,t):SU)),R.map(t=>Array.from({length:n+1},(_,i)=>{const p=g(TAU*(i%n)/n,t);return [p[0]%64,p[2]%64]})),S)
  if(M)heap(M,[0,.5,.93],8,.05);if(X){heap(X,R,n);const P=K.sty(C.TRIM,[.014,.0145,.016],{g:y,seed:9});for(const [i,b] of [1.5,1.92].entries()){const c=at(F,-1.55+.25*i,r*b*.9,y+.165),d=unit([F.tx,.0,F.tz].map((v,k)=>v+[F.nx,0,F.nz][k]*.04*(i?1:-1)));giro(X,c,d,[[.155,0],[.155,2.9]],12,P);for(const [z,s] of [[.0,-1],[2.9,1]])giro(X,piu(c,d,z),d.map(v=>v*s),[[.156,0],[.139,.0],[.137,-.25,K.sty(C.DARK,[.004,.004,.004])],[0,-.26,K.sty(C.DARK,[.004,.004,.004])]],12,P)}
    const a=g(1.2,.42),t=unit([F.tx*.25+F.nx*.42,1,F.tz*.25+F.nz*.42]),l=K.sty(L.LUMBER,[.5,.36,.2]);tubo(X,[piu(a,t,.0),piu(a,t,.99)],.0165,6,l);asse(X,piu(a,t,-.24),piu(a,t,.04),unit([F.nx,-.42,F.nz]),.22,.005,nudo(K,ZINCO,{logoro:.5}),.001)}
  if(Y){const a=g(1.2,.42),t=unit([F.tx*.25+F.nx*.42,1,F.tz*.25+F.nz*.42]),b=piu(a,t,.99),s=[F.tx,-.25,F.tz],q=K.sty(C.TRIM,vivo([.5,.04,.02]));tubo(Y,[b,piu(piu(b,t,.05),s,.055),piu(piu(b,t,.13),s,.055),piu(b,t,.14),piu(piu(b,t,.13),s,-.055),piu(piu(b,t,.05),s,-.055),b],.011,5,q);tubo(Y,[piu(a,t,-.02),piu(a,t,.18)],[.024,.019],8,nudo(K,ZINCO,{logoro:.6}))
    const toni=[.5,.75,1,1.25,1.6].flatMap(k=>[[.13,.128,.122],[.12,.125,.132]].map(c=>K.sty(C.TRIM,c.map(v=>v*k))));for(let i=0;i<460;i++){const H_=k=>K.hash(seed+i*1.31,k),e=TAU*H_(1),k=sqrt(H_(2))*(i%7?1:1.32),sotto=k<.97,p=sotto?g(e,k):at(F,cos(e)*r*1.25*k,sin(e)*r*k,y+.004),m=sotto?no(e,k):SU,[a,b]=croci(m),l=.013+.026*H_(3)**2,c=H_(4)*TAU,B=[0,1,2].map(j=>{const w=c+j*TAU/3+.7*(H_(5+j)-.5),q=l*(.75+.6*H_(8+j));return piu(piu(piu(p,a,cos(w)*q),b,sin(w)*q),m,-.003)}),A=piu(piu(piu(p,m,l*(.55+.55*H_(11))),a,l*.7*(H_(12)-.5)),b,l*.7*(H_(13)-.5)),S_=toni[floor(H_(14)*10)]
      for(let j=0;j<3;j++){const q=B[j],s=B[(j+1)%3];let f=unit(croce(piu(s,q,-1),piu(A,q,-1)));const giusto=f[0]*(q[0]+s[0]-2*p[0])+f[1]*(q[1]+s[1]-2*p[1])+f[2]*(q[2]+s[2]-2*p[2])>0;if(!giusto)f=f.map(v=>-v);const i0=Y.count;punta(Y,q,f,0,0,S_);punta(Y,s,f,l,0,S_);punta(Y,A,f,l/2,l,S_);giusto?Y.idx.push(i0,i0+1,i0+2):Y.idx.push(i0,i0+2,i0+1)}}
    for(const [i,b] of [1.5,1.92].entries()){const c=at(F,-1.55+.25*i,r*b*.9,y+.165),d=unit([F.tx,.0,F.tz].map((v,k)=>v+[F.nx,0,F.nz][k]*.04*(i?1:-1)));for(const z of [.04,.12,.2,2.7,2.78,2.86])giro(Y,c,d,[[.156,z-.02],[.176,z-.006],[.176,z+.006],[.156,z+.02]],14,K.sty(C.TRIM,[.014,.0145,.016]))}
    foglie(Y,K,F,-r*1.6,r*1.6,-r*1.3,r*1.3,y+.012,9,seed+4,.05)}
}
ghiaia.piede=[1.2,-1,.5,.4]
// where they stand: name, metres along the road from the first barrel (minus: before it), metres out from the asphalt's edge, options
export const lavori=[['cartelloLavori',-150,1.35,{testo:0}],['cartelloLavori',-62,1.35,{testo:1}],...[0,1,2,3,4,5,6,7,8].map(i=>[i%3===0?'bidone':'cono',i*3.4,.38+.1*(i%2),i===0?{luce:1}:{}]),['ghiaia',13,2.6,{}],['cartelloLavori',74,1.35,{testo:3}]]

// ---- the head on the end of a W-beam, where it meets those who come: a steel face with its striped sheet, the chute behind it, the first post of wood that is meant
// to break, the cable that anchors the rail. o 0 = the rail's last edge, y the road's height there, giu the ground's. M 26, X 300, Y 700
export function testata({M,X,Y},K,F,u,o,y,{seed=0,atl,via=-1,giu=y-.12}={}){
  const h=k=>K.hash(seed*1.97+1.3,k),f=[F.nx,0,F.nz],t=[F.tx,0,F.tz];F=gira(F,u,o,.05*(h(1)-.5));const S=nudo(K,ZINCO,{g:giu,seed:floor(h(2)*200),logoro:.26,basso:[giu,.35,.12]}),B=K.sty(L.LUMBER,[.33,.31,.27],{g:giu,seed:floor(h(3)*200)}),fe=nudo(K,ZINCO,{logoro:.75}),k=h(4)<.5?.05+.06*h(5):0,l=.355,H=.62,z=y+.24
  const r=foglio({atl},'testata',l-.03,H-.05,(g,W,Q)=>{g.fillStyle='#e6b01c';g.fillRect(0,0,W,Q);g.fillStyle='#16140f';for(let i=-6;i<14;i++){const e=i*W*.62;g.beginPath();g.moveTo(0,e+W);g.lineTo(W,e);g.lineTo(W,e+W*.31);g.lineTo(0,e+W*1.31);g.closePath();g.fill()}g.fillStyle='rgba(110,105,98,.85)';for(let i=0;i<5;i++){g.save();g.translate(W*(.2+.6*((i*.37)%1)),Q*(.15+.7*((i*.61)%1)));g.rotate(.5+i);g.fillRect(-W*.16,0,W*.32,H*3+i%3);g.restore()}usura(g,W,Q,1.6,7)},260)
  // (one corner knocked back)
  const q=(a,b,d=0)=>at(F,a,.012+d-k*max(0,a*via/l*2)*max(0,b/H*1.6-.6),z+b)
  if(M){piatto(M,[q(-l/2+.01,.01,-.022),q(l/2-.01,.01,-.022),q(l/2-.01,H-.01,-.022),q(-l/2+.01,H-.01,-.022)],f,K.sty(C.TRIM,[.33,.25,.05]));piatto(M,[q(-l/2+.01,.01,-.03),q(l/2-.01,.01,-.03),q(l/2-.01,H-.01,-.03),q(-l/2+.01,H-.01,-.03)],f.map(v=>-v),S);scatola(M,F,-.06,.06,-.44,-.32,giu-.3,y+.76,B,'fblrt')}
  if(X){const g=(s,d,m)=>{const P=[],N=[],U=[];for(let j=0;j<=4;j++){P.push([]);N.push([]);U.push([]);for(let i=0;i<=3;i++){const a=(i/3-.5)*(l-m),b=m/2+(H-m)*j/4;P[j].push(q(a,b,d));N[j].push(f.map(v=>v*s));U[j].push(m>.02&&r?[F.tx*F.nz-F.tz*F.nx>0?r[0]+(r[2]-r[0])*i/3:r[2]+(r[0]-r[2])*i/3,(r[1]+(r[3]-r[1])*j/4)*32]:[a,b])}}manto(X,P,N,U,m>.02&&r?PELLE:S)};g(1,.0,0);g(-1,-.012,0);g(1,.0105,.034)
    for(const s of [-1,1]){piatto(X,[q(s*l/2,0),q(s*l/2,H),q(s*l/2,H,-.045),q(s*l/2,0,-.045)],t.map(v=>v*s),S);cassa(X,F,s*.085-.005,s*.085+.005,-.36,.0,z+.1,z+.5,S,0,'fblrtd')}cassa(X,F,-.09,.09,-.36,-.004,z+.09,z+.1,S,0,'fbtd');cassa(X,F,-.09,.09,-.36,-.004,z+.5,z+.51,S,0,'fbtd')
    for(const e of [z+.115,z+.475])cassa(X,F,via*.063-.02,via*.063+.02,-1.35,-.36,e-.022,e+.022,S,.004)
    cassa(X,F,-.07,.07,-.46,-.31,giu-.3,y+.78,B,.006,'fblrt');cassa(X,F,-.085,.085,-.475,-.295,giu-.3,giu+.06,S,.004,'fblrt');cassa(X,F,-.05,.05,-2.3,-.46,giu+.0,giu+.05,S,.004,'lrt')
    tubo(X,[at(F,0,-.28,giu+.09),at(F,-via*.03,-.5,giu+.14),at(F,-via*.05,-1.9,y+.5)],.0125,6,fe)}
  if(Y){for(const s of [-1,1])for(const e of [.05,.31,.57])bullone(Y,q(s*(l/2-.03),e,.0125),f,.009,.007,fe,6);bullone(Y,at(F,0,-.279,giu+.09),f,.021,.02,fe);bullone(Y,at(F,via*.071,-.385,y+.6),t.map(v=>v*via),.013,.012,fe);giro(Y,at(F,via*.0705,-.385,giu+.1),t.map(v=>v*via),[[.031,.0005],[0,.0005]],12,K.sty(C.DARK,[.006,.005,.005]))
    for(const e of [-.6,-.85,-1.1])for(const g of [z+.115,z+.475])bullone(Y,at(F,via*.084,e,g),t.map(v=>v*via),.008,.006,fe,6,false);for(const e of [.09,.51])tubo(Y,[at(F,-.09,-.004,z+e),at(F,.09,-.004,z+e)],.005,4,{...fe,logoro:.9})
    erbaccia(Y,K,gira(F,0,-.4),giu,seed+3,9,.24,.3);erbaccia(Y,K,gira(F,0,-1.5),giu,seed+31,8,.4,.26);sporco(Y,K,F,0,-.385,[.09,.095],giu,seed,1);foglie(Y,K,F,-.5,.5,-1.2,.4,giu+.012,7,seed+7,.055)}
}
testata.piede=[.09,.09,.7,.6];testata.urto=null

// ---- where a car has been along a rail: bare steel, a smear of its paint. o 0 = the rail's face, y the middle of its flat, h how high that is. Y 24
export function graffio({Y},K,F,u,o,y,{seed=0,l=1.7,h:H=.12}={}){
  if(!Y)return;const h=k=>K.hash(seed*1.49+8.6,k),c=scegli([[.5,.5,.48],[.03,.09,.28],[.4,.03,.02],[.02,.02,.022]],h(1));for(let i=0;i<9;i++){const a=(h(10+i)-.5)*l,m=l*(.1+.35*h(20+i)),b=(h(30+i)-.5)*H*.8,s=.02*(h(40+i)-.5),w=.0025+.009*h(50+i)**2,S=i%3?nudo(K,[.5,.51,.52],{logoro:.05,seed:3}):K.sty(C.TRIM,c);piatto(Y,[at(F,u+a-m,o+.0032+i*.0007,y+b-s),at(F,u+a,o+.0032+i*.0007,y+b-w),at(F,u+a+m,o+.0032+i*.0007,y+b+s),at(F,u+a,o+.0032+i*.0007,y+b+w)],[F.nx,0,F.nz],S)}
}

// ---- on the side wall of a shop or a house without a gas main: two propane cylinders of a hundred pounds on their pads, each with its collar and handwheel, copper pigtails
// to the regulator on the wall, a strap so that no snow slide throws them over. o 0 = the wall, y the ground; ys: the ground under each. M 28, X 330, Y 1200
const curvo=(W,F,r,a0,a1,y0,y1,q,n=6,S)=>{if(!W||!q)return;const dr=F.tx*F.nz-F.tz*F.nx>0,Z=S||{code:C.SIGN,col:[.5,.5,.5],paint:0,g:-1e4,e:1e4,seed:0},R=[y0,y1].map(z=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return at(F,sin(a)*r,cos(a)*r,z)})),N=[0,1].map(()=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [F.tx*sin(a)+F.nx*cos(a),0,F.tz*sin(a)+F.nz*cos(a)]}));manto(W,R,N,[q[1],q[3]].map(v=>Array.from({length:n+1},(_,i)=>[dr?q[0]+(q[2]-q[0])*i/n:q[2]+(q[0]-q[2])*i/n,v*32])),Z)}
// letters cut in a stencil and sprayed on something round: strokes in a square of 1 by 1, with the little bridges left at their ends
const TRATTI={P:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[1,.5,0,.5]],R:[[0,0,0,1],[0,1,1,1],[1,1,1,.5],[1,.5,0,.5],[.4,.5,1,0]],O:[[0,0,0,1],[0,1,1,1],[1,1,1,0],[1,0,0,0]],A:[[0,0,0,1],[0,1,1,1],[1,1,1,0],[0,.5,1,.5]],N:[[0,0,0,1],[0,1,1,0],[1,0,1,1]],E:[[0,0,0,1],[0,1,1,1],[0,.5,.8,.5],[0,0,1,0]]}
{const l=[[0,1,1,1],[1,1,1,.5],[1,.5,1,0],[1,0,0,0],[0,.5,0,0],[0,1,0,.5],[0,.5,1,.5]];['012345','12','01643','01623','5612','05623','054326','012','0123456','650123'].forEach((v,i)=>TRATTI[i]=[...v].map(k=>l[k]))}
export function stampino(W,F,r,testo,y,alto,passo,tratto,S){if(!W)return;const n=testo.length,dr=F.tx*F.nz-F.tz*F.nx>0?1:-1,w=passo*.66;for(let i=0;i<n;i++)for(const [a,b,c,d] of TRATTI[testo[i]]||[]){const x0=(i-(n-1)/2)*passo-w/2,p=[x0+a*w,b*alto],q=[x0+c*w,d*alto],l=hypot(q[0]-p[0],q[1]-p[1])||1,e=[(q[0]-p[0])/l,(q[1]-p[1])/l],k=tratto*.35,h=tratto/2,V=(s,m)=>{const g=s<0?p:q,A=g[0]-e[0]*k*s-e[1]*h*m,Z=g[1]-e[1]*k*s+e[0]*h*m,t=dr*A/r;return at(F,sin(t)*r,cos(t)*r,y+Z)},t=dr*(p[0]+q[0])/2/r,N=[F.tx*sin(t)+F.nx*cos(t),0,F.tz*sin(t)+F.nz*cos(t)];manto(W,[[V(-1,-1),V(1,-1)],[V(-1,1),V(1,1)]],[[N,N],[N,N]],[[[0,0],[l,0]],[[0,.01],[l,.01]]],S)}}
// verso: where the road lies, seen from the wall (sine of the angle, + toward larger u): word, number and label look there, and only there
export function gasliquido({M,X,Y},K,F,u,o,y,{seed=0,atl,n=2,ys,r=.187,verso=0}={}){
  const h=k=>K.hash(seed*1.71+5.2,k),W3={M,X,Y},fe=nudo(K,ZINCO,{logoro:.6}),rame=K.sty(C.TRIM,[.2,.085,.04],{seed:3}),ottone=nudo(K,[.4,.29,.1],{logoro:.1}),muro=.34,al=1.12,zr=y+al+.36;F=gira(F,u,o,0)
  const nome=K.sty(C.TRIM,[.2,.018,.014]),cifra=K.sty(C.TRIM,[.035,.034,.032]),r2_=foglio({atl},'gpl1',.13,.13,(g,W,H)=>{g.fillStyle='#dcdad2';g.fillRect(0,0,W,H);g.save();g.translate(W/2,H/2);g.rotate(PI/4);g.fillStyle='#b3231b';g.fillRect(-W*.33,-H*.33,W*.66,H*.66);g.strokeStyle='#efe9df';g.lineWidth=W*.02;g.strokeRect(-W*.29,-H*.29,W*.58,H*.58);g.restore();riga(g,'2.1',SANS,W/2,H*.52,W*.4,H*.2,'#f3efe6');usura(g,W,H,1.5,5)},300)
  for(let i=0;i<n;i++){const e=(i-(n-1)/2)*.55+.03*(h(10+i)-.5),y0=(ys?.[i]??y)+.045,G=gira(F,e,muro,.2*(h(14+i)-.5)),N=gira(G,0,0,-.6*Math.asin(max(-1,min(1,verso)))),l=.03*(h(18+i)-.5),m=.03*(h(22+i)-.5),A=pende(M,G,y0,l,m),B=pende(X,G,y0,l,m),D=pende(Y,G,y0,l,m),c=scegli([[.36,.36,.335],[.34,.345,.35],[.3,.305,.3]],h(26)),S=smalto(K,c,{g:y0,seed:floor(h(30+i)*200),logoro:.12,basso:[y0,.2,.38]}),V={...S,logoro:.42},H=al+.02*(h(34+i)-.5)
    if(A)torre(A,G,0,0,y0,[[r-.035,0],[r-.015,H-.13],[.068,H-.012],[.058,H+.13]],5,S)
    if(B){K.box(X,F,e-.22,e+.22,muro-.22,muro+.22,y0-.14,y0,K.sty(L.CONCRETE,[.72,.7,.66],{seed:floor(h(38+i)*200)}),'fblrt')
      torre(B,G,0,0,y0,[[r-.022,0],[r-.02,.045],[r,.075],[r,H-.12],[r-.012,H-.075],[r-.045,H-.03],[.1,H+.004],[.055,H+.016]],14,S);torre(B,G,0,0,y0,[[.034,H+.01],[.034,H+.05],[.02,H+.055],[.02,H+.1],[0,H+.105]],8,ottone)
      curvo(B,N,r+.0125,-.33,.33,y0+H*.36,y0+H*.36+.13,r2_,3)}
    if(D){ // the collar round the valve, open toward the wall; the weld; the ring it stands on; a handwheel
      const a=Array.from({length:15},(_,k)=>-2.35+4.7*k/14);for(const s of [1,-1])manto(D,[H-.018,H+.05,H+.135,H+.142].map((z,j)=>a.map(t=>at(G,sin(t)*(.098+s*.0025),cos(t)*(.098+s*.0025),y0+z-(j<1?.012:0)))),[0,0,0,0].map(()=>a.map(t=>[s*(G.tx*sin(t)+G.nx*cos(t)),0,s*(G.tz*sin(t)+G.nz*cos(t))])),[0,.07,.15,.16].map(z=>a.map(t=>[t*.1,z])),V)
      torre(D,G,0,0,y0,[[r+.0006,H*.5],[r+.0032,H*.5+.004],[r+.0032,H*.5+.012],[r+.0006,H*.5+.016]],24,V);torre(D,G,0,0,y0,[[r-.018,-.002],[r-.0155,.001],[r-.0155,.036],[r-.018,.04]],20,{...S,logoro:.75});giro(D,at(G,0,0,y0+H+.108),SU,[[.032,0],[.036,.004],[.032,.011],[.01,.012],[0,.012]],10,K.sty(C.TRIM,[.2,.02,.015]));tubo(D,[at(G,0,-.02,y0+H+.075),at(G,0,-.055,y0+H+.075)],[.014,.011],8,ottone)
      stampino(D,N,r+.0034,'PROPANE',y0+H*.6,.062,.0425,.0078,nome);stampino(D,N,r+.0034,String(floor(1000+8999*h(42+i))),y0+H*.52,.045,.036,.0065,cifra)
      // copper to the wall, with one coil that takes up the frost heave
      const p=at(G,0,-.055,y0+H+.075),q=at(F,(i-(n-1)/2)*.16,.075,zr),s=[0,1,2,3,4,5,6,7].map(k=>{const t=k/7;return p.map((v,j)=>v+(q[j]-v)*t+(j===1?.1*sin(t*PI)-.06*sin(t*TAU):0))});tubo(D,s,.0052,6,rame)
      foglie(Y,K,gira(F,e,muro),-.3,.3,-.25,.3,y0+.004,3,seed+i*7,.05);sporco(D,K,G,0,0,r-.018,y0,seed+i,0)}}
  // strap round both, regulator like a grey mushroom, the pipe that goes in at the wall
  if(X){const g=smalto(K,[.2,.205,.2],{logoro:.12});giro(X,at(F,0,.02,zr),[F.nx,0,F.nz],[[.03,0],[.03,.05],[.085,.056],[.092,.066],[.088,.078],[.045,.094],[.04,.108],[0,.112]],14,g);asse(X,at(F,-.12,.055,zr),at(F,.12,.055,zr),[F.nx,0,F.nz],.03,.03,g,.004);tubo(X,[at(F,0,.05,zr-.02),at(F,0,.05,zr-.24),at(F,0,.045,zr-.27),at(F,0,-.03,zr-.27)],.0135,7,K.sty(C.DARK,[.018,.018,.018]))}
  if(Y){const w=(n-1)*.275,z=y+.045+al*.8,k=r+.004,a=[];for(let i=0;i<=8;i++){const t=PI/2*i/8;a.push(at(F,w+sin(PI/2-t)*0+cos(PI/2-t)*k,muro+sin(PI/2-t)*k,z))}const giu=[at(F,-w-k-.03,.004,z),at(F,-w-k,muro-.02,z)],arco=s=>Array.from({length:7},(_,i)=>{const t=PI/2*i/6;return at(F,s*(w+cos(t)*k),muro+sin(t)*k,z)});nastro(Y,[...giu,...arco(-1),...arco(1).reverse(),at(F,w+k,muro-.02,z),at(F,w+k+.03,.004,z)],SU,.034,fe);for(const s of [-1,1])bullone(Y,at(F,s*(w+k+.045),.002,z),[F.nx,0,F.nz],.011,.009,fe,6)
    bullone(Y,at(F,0,.132,zr),[F.nx,0,F.nz],.012,.012,ottone,6,false);tubo(Y,[at(F,.05,.06,zr-.005),at(F,.075,.066,zr-.06)],[.014,.017],8,smalto(K,[.2,.205,.2],{logoro:.1}));for(let i=0;i<5;i++)ciuffo(Y,K,at(F,-.62+1.24*h(50+i),.12+.55*h(55+i),y),.09,.14+.12*h(60+i),6,seed+i*5,[.13,.12,.045],.08)}
}
gasliquido.piede=[.46,.2,1.2,.6]
// the gas company's meter: a cast case between two pipes, the clock with its four dials behind glass, the regulator with its vent turned down, a cock with a seal.
// o 0 = the wall, y the middle of the case, g the ground, alto: where the pipe goes into the wall. M 12, X 300, Y 900
export function gascontatore({M,X,Y},K,F,u,o,y,{seed=0,atl,g=y-.75,alto=y+.62}={}){
  const h=k=>K.hash(seed*1.33+8.1,k),c=scegli([[.25,.26,.255],[.21,.225,.235],[.3,.3,.275]],h(1)),S=smalto(K,c,{g,seed:floor(h(2)*200),logoro:.12}),T=smalto(K,scegli([[.23,.235,.23],[.34,.25,.05]],h(3)),{g,seed:floor(h(4)*200),logoro:.24,basso:[g,.12,.4]}),fe=nudo(K,ZINCO,{logoro:.6}),f=[F.nx,0,F.nz],D=.21,yt=y+.2;F=gira(F,u,o,0)
  if(M){scatola(M,F,-.105,.105,D-.07,D+.055,y-.125,y+.115,S,'fblrtd');scatola(M,F,.261,.279,D-.009,D+.009,g-.05,yt+.03,T,'fblr')}
  if(X){lastra(X,F,[[-.085,-.165],[.085,-.165],[.122,-.13],[.128,.0],[.128,.095],[.095,.145],[-.095,.145],[-.128,.095],[-.128,.0],[-.122,-.13]],D-.085,D+.075,S,{y,b:.012});lastra(X,F,[[-.09,-.12],[.09,-.12],[.1,-.03],[.09,.03],[-.09,.03],[-.1,-.03]],D+.07,D+.098,S,{y,b:.01,lati:'f'});cassa(X,F,-.066,.066,D+.07,D+.112,y+.048,y+.128,S,.006,'flrtd')
    if(Y)quadro(Y,at(F,0,D+.1155,y+.088),f,SU,.116,.064,foglio({atl},'contagas',.116,.064,(g,W,H)=>{g.fillStyle='#d8d6cb';g.fillRect(0,0,W,H);riga(g,'CUBIC FEET',SANS,W/2,H*.16,W*.5,H*.17,'#1a1a1a');for(let i=0;i<4;i++){const x=W*(.15+.235*i),q=H*.56,k=i*2.3+1;g.strokeStyle='#1a1a1a';g.lineWidth=max(1,W*.008);g.beginPath();g.arc(x,q,W*.092,0,7);g.stroke();g.beginPath();g.moveTo(x,q);g.lineTo(x+cos(k)*W*.075,q+sin(k)*W*.075);g.stroke()}usura(g,W,H,.8,3)},700))
    // riser with its cock and regulator, over the case and down into it; the other pipe up and in at the wall
    tubo(X,[at(F,.27,D,g-.06),at(F,.27,D,yt+.03),at(F,.262,D,yt+.05),at(F,.09,D,yt+.05),at(F,.078,D,yt+.035),at(F,.078,D,y+.14)],.0165,8,T);tubo(X,[at(F,-.078,D,y+.14),at(F,-.078,D,alto-.02),at(F,-.078,D-.02,alto),at(F,-.078,-.03,alto)],.0165,8,T)
    giro(X,at(F,.27,D,y-.1),f,[[.028,-.03],[.03,.02],[.07,.026],[.074,.034],[.07,.044],[.03,.056],[0,.06]],12,S)}
  if(Y){for(const s of [-1,1]){torre(Y,F,s*.078,D,y,[[.0175,.143],[.028,.146],[.028,.176],[.0175,.18]],6,fe);torre(Y,F,s*.078,D,y,[[.0175,.186],[.024,.19],[.024,.204],[.0175,.208]],8,T)}for(const [a,b] of [[.27,yt+.04],[.09,yt+.05],[-.078,alto-.02]])giro(Y,at(F,a,D,b-.03),SU,[[.0175,-.002],[.0235,.002],[.0235,.02],[.0175,.024]],8,T)
    const z=g+.3;giro(Y,at(F,.27,D,z),f,[[.024,-.022],[.024,.022],[.012,.026],[.012,.038],[0,.04]],8,fe);asse(Y,at(F,.27,D+.034,z-.004),at(F,.27,D+.034,z+.012),f,.05,.012,fe,.002);tubo(Y,[at(F,.27,D+.02,y-.16),at(F,.27,D+.02,y-.21)],[.013,.017],8,S)
    for(const [a,b] of [[-.1,.115],[.1,.115],[-.11,0],[.11,0],[-.09,-.14],[.09,-.14],[0,.128],[0,-.15]])borchia(Y,at(F,a,D+.0752,y+b),f,.0065,.004,fe,6);nastro(Y,[at(F,.285,D+.03,z+.03),at(F,.305,D+.045,z-.02),at(F,.3,D+.04,z-.075)],[F.tx*.4+F.nx,0,F.tz*.4+F.nz],.034,K.sty(C.TRIM,vivo([.36,.2,.01])))
    for(let i=0;i<4;i++)ciuffo(Y,K,at(F,.27+.18*(h(20+i)-.5),D+.1*(h(24+i)-.3),g),.07,.16+.14*h(28+i),6,seed+i*5,[.13,.12,.045],.08);sporco(Y,K,F,.27,D,.019,g,seed,1)}
}
gascontatore.piede=[.2,.09,.5,.35]
