// A pen for the details of buildings (infissi.js, gronde.js, minuterie.js). A point is [u,o,y]: metres along the wall, out of it and up, from the piece's own
// origin on the wall frame F. The pen may be turned, for what hangs askew or stands open.
// Edges are bevelled and carry a normal at every corner: the light runs round them, and that is what takes the look of a box away. Every writer W may be null.
const TAU=Math.PI*2
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]},dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
export const mescola=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),lerp=(a,b,t)=>a+(b-a)*t
export const scegli=(a,h)=>a[Math.min(a.length-1,Math.max(0,Math.floor(h*a.length)))]
// a plan [[x,y],...] cut into triangles (no holes; the way round does not matter)
export function orecchie(p){
  const n=p.length,I=[...p.keys()],T=[],A=(a,b,c)=>(p[b][0]-p[a][0])*(p[c][1]-p[a][1])-(p[b][1]-p[a][1])*(p[c][0]-p[a][0]);let s=0;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];s+=a[0]*b[1]-b[0]*a[1]}if(s<0)I.reverse()
  for(let g=0;I.length>3&&g<400;g++){let ok=false
    for(let i=0;i<I.length;i++){const a=I[(i+I.length-1)%I.length],b=I[i],c=I[(i+1)%I.length];if(A(a,b,c)<=1e-10)continue
      if(I.some(k=>k!==a&&k!==b&&k!==c&&A(a,b,k)>-1e-10&&A(b,c,k)>-1e-10&&A(c,a,k)>-1e-10))continue
      T.push([a,b,c]);I.splice(i,1);ok=true;break}
    if(!ok)I.splice(0,1)}
  if(I.length===3)T.push(I);return T
}
// giri: {a: turned about the upright, b: askew in the plane of the wall, c: leaning out at the top}, radians
export function penna(K,F,u=0,o=0,y=0,giri){
  let R=null
  if(giri){const {a=0,b=0,c=0}=giri,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cc=Math.cos(c),sc=Math.sin(c)
    R=([x,z,w])=>{[z,w]=[z*cc+w*sc,w*cc-z*sc];[x,w]=[x*cb-w*sb,w*cb+x*sb];return [x*ca-z*sa,z*ca+x*sa,w]}}
  const P=R?p=>{const q=R(p);return K.at(F,u+q[0],o+q[1],y+q[2])}:p=>K.at(F,u+p[0],o+p[1],y+p[2])
  const N=n=>{const q=R?R(n):n;return [F.tx*q[0]+F.nx*q[1],q[2],F.tz*q[0]+F.nz*q[1]]}
  const tri=(W,a,b,c)=>{const n=cross(sub(b[1],a[1]),sub(c[1],a[1]));if(dot(n,n)<1e-16)return;dot(n,a[2])+dot(n,b[2])+dot(n,c[2])<0?W.idx.push(a[0],c[0],b[0]):W.idx.push(a[0],b[0],c[0])}
  const v=(W,S,p,n,a,b,s)=>{const q=P(p),m=N(n);return [W.vtx(q,m,a,b,s||S),q,m]}
  // rows of [point, normal, u, v, a style of this corner's own], all equally long: the skin between them
  const rete=(W,S,righe)=>{if(!W)return
    const I=righe.map(r=>r.map(c=>v(W,S,...c)))
    for(let i=1;i<I.length;i++)for(let j=1;j<I[i].length;j++){const a=I[i-1][j-1],b=I[i-1][j],c=I[i][j],d=I[i][j-1];tri(W,a,b,c);tri(W,a,c,d)}}
  // a flat face of 3 or 4 corners, n: which side is out
  const piano=(W,S,pts,n,uv)=>{if(!W)return
    if(!uv){const l=dist(pts[0],pts[1]),h=dist(pts[pts.length-1],pts[0]);uv=pts.length>3?[0,0,l,0,l,h,0,h]:[0,0,l,0,l*.5,h]}
    W.face(pts.map(P),uv,S,N(n))}
  // a board from (u0,o0,y0) to (u1,o1,y1): its face looks out, the edges named in lati (l r t d) are bevelled by b and go back to o0; b 0: sharp, and with an n in lati no face, only edges
  const tavola=(W,S,u0,u1,o0,o1,y0,y1,b=.004,lati='lrtd')=>{if(!W||u1-u0<1e-4||y1-y0<1e-4)return
    const L=lati.includes('l'),Z=lati.includes('r'),A=lati.includes('t'),D=lati.includes('d');b=Math.min(b,(u1-u0)*.45,(y1-y0)*.45)
    const a=u0+(L?b:0),c=u1-(Z?b:0),e=y0+(D?b:0),g=y1-(A?b:0),f=[0,1,0],oz=o1-b,su=S.code===4&&y1-y0>3*(u1-u0),uv=(p,q)=>su?[q-y0,p-u0]:[p-u0,q-y0]
    const V=(p,n,q)=>v(W,S,p,n,...q),I=lati.includes('n')?null:[V([a,o1,e],f,uv(a,e)),V([c,o1,e],f,uv(c,e)),V([c,o1,g],f,uv(c,g)),V([a,o1,g],f,uv(a,g))];if(I){tri(W,I[0],I[1],I[2]);tri(W,I[0],I[2],I[3])}
    const lato=(n,i,j,p,q,up,uq)=>{const d=o1-o0,x=V([p[0],oz,p[1]],n,up(0)),y_=V([q[0],oz,q[1]],n,uq(0)),i_=b>0?I[i]:x,j_=b>0?I[j]:y_;if(b>0){tri(W,i_,j_,y_);tri(W,i_,y_,x)}
      if(oz-o0>1e-4){const x2=V([p[0],o0,p[1]],n,up(d)),y2=V([q[0],o0,q[1]],n,uq(d));tri(W,x,y_,y2);tri(W,x,y2,x2)}}
    const or=(p,q)=>d=>uv(p,q-d),ve=(p,q,s)=>d=>uv(p+s*d,q)
    if(D)lato([0,0,-1],0,1,[u0,y0],[u1,y0],or(u0,y0),or(u1,y0));if(A)lato([0,0,1],3,2,[u0,y1],[u1,y1],or(u0,y1),or(u1,y1))
    if(L)lato([-1,0,0],0,3,[u0,y0],[u0,y1],ve(u0,y0,-1),ve(u0,y1,-1));if(Z)lato([1,0,0],1,2,[u1,y0],[u1,y1],ve(u1,y0,1),ve(u1,y1,1))}
  // a section [[x,y],...] drawn along an axis: 'u' (x out, y up), 'y' (x along the wall, y out) or 'o' (x along the wall, y up), from a to b. It is listed counter-clockwise, so that
  // its outside lies to the right of the way. Corners flatter than spigolo are round. ma, mb: how far the ends run on per metre of x (1: a mitre); ta, tb: how far both shift per metre of y (a plumb cut on a slope). capi: which ends are closed ('a','b').
  const via={u:(t,x,y)=>[t,x,y],y:(t,x,y)=>[x,y,t],o:(t,x,y)=>[x,t,y]}
  const profilo=(W,S,asse,a,b,sez,{ma=0,mb=0,ta=0,tb=0,chiuso=false,capi='',tappo,spigolo=.72,giro=asse==='y',s0=0}={})=>{if(!W||Math.abs(b-a)<1e-4)return
    const m=via[asse],n=sez.length,k=chiuso?n:n-1,D=[],q=i=>sez[(i+n)%n];let l=0
    for(let i=0;i<k;i++){const p=q(i),r=q(i+1),dx=r[0]-p[0],dy=r[1]-p[1],h=Math.hypot(dx,dy)||1;D.push([dy/h,-dx/h,l,l+=h])}
    const liscio=i=>{const p=chiuso?D[(i+k-1)%k]:D[i-1],r=chiuso?D[i%k]:D[i];return p&&r&&p[0]*r[0]+p[1]*r[1]>spigolo?unit([p[0]+r[0],p[1]+r[1],0]):null}
    const E=(p,t)=>t?b+mb*p[0]+tb*p[1]:a-ma*p[0]+ta*p[1]
    for(let i=0;i<k;){let j=i+1;while(j<k&&liscio(j))j++
      const righe=[0,1].map(t=>{const r=[];for(let h=i;h<=j;h++){const p=q(h),d=(h===i||h===j||!liscio(h)?h===i?(chiuso&&i===0&&j===k&&liscio(0))||D[i]:(chiuso&&i===0&&j===k&&liscio(0))||D[j-1]:liscio(h)),z=E(p,t),s=h===i?D[i][2]:D[h-1][3];r.push([m(z,p[0],p[1]),m(0,d[0],d[1]),giro?s:z-a+s0,giro?z-a+s0:s])}return r})
      rete(W,S,righe);i=j}
    if(!tappo){const p=q(0),r=q(n-1);tappo=!chiuso&&Math.abs(p[0]-r[0])>1e-6&&Math.abs(p[1]-r[1])>1e-6?[...sez,[p[0],r[1]]]:sez} // (an open section that ends neither at the wall nor level: its corner)
    for(const [c,t] of [['a',0],['b',1]])if(capi.includes(c))for(const T of orecchie(tappo))piano(W,S,T.map(i=>m(E(tappo[i],t),tappo[i][0],tappo[i][1])),m(t?1:-1,0,0),T.flatMap(i=>tappo[i]))}
  // from one line of points A to another B, as many: flat faces between them; verso 1 or -1 says which side is out. capi: the two ends closed, their normals na, nb
  const fascia=(W,S,A,B,verso=1,capi)=>{if(!W)return
    for(let i=1;i<A.length;i++){const n=cross(sub(A[i],A[i-1]),sub(dist(B[i],A[i])>1e-6?B[i]:B[i-1],A[i-1])).map(v=>v*verso);piano(W,S,dist(B[i],B[i-1])<1e-6?[A[i-1],A[i],B[i]]:dist(A[i],A[i-1])<1e-6?[A[i],B[i],B[i-1]]:[A[i-1],A[i],B[i],B[i-1]],n)}
    if(capi)for(const [P_,n] of [[A,capi[0]],[B,capi[1]]]){const k=[0,1,2].filter(i=>i!==[0,1,2].reduce((a,b)=>Math.abs(n[b])>Math.abs(n[a])?b:a));for(const T of orecchie(P_.map(p=>[p[k[0]],p[k[1]]])))piano(W,S,T.map(i=>P_[i]),n,T.flatMap(i=>[P_[i][k[0]],P_[i][k[1]]]))}}
  // the same section along a path: su is the axis of the wall frame that its x keeps as well as it can (its y lies along x × path). Mitred at the corners;
  // curva: round along the path as well
  const condotto=(W,S,path,sez,su=[1,0,0],{chiuso=true,curva=false,capi='',spigolo=.6,r,s0=0}={})=>{if(!W)return
    const n=path.length,dir=[],n_=sez.length,k=chiuso?n_:n_-1,D=[];for(let i=1;i<n;i++)dir.push(unit(sub(path[i],path[i-1])))
    for(let i=0;i<k;i++){const p=sez[i],q=sez[(i+1)%n_],dx=q[0]-p[0],dy=q[1]-p[1],h=Math.hypot(dx,dy)||1;D.push([dy/h,-dx/h])}
    const nodo=i=>{const p=chiuso?D[(i+k-1)%k]:D[i-1]||D[i],r=chiuso?D[i%k]:D[i]||D[i-1];return p[0]*r[0]+p[1]*r[1]>spigolo?unit([p[0]+r[0],p[1]+r[1],0]):null}
    // (the section is carried round every bend by the shortest turn: so the two pieces meet corner to corner)
    const X=[],Y=[];dir.forEach((d,s)=>{if(!s){let x=sub(su,d.map(v=>v*dot(su,d)));if(dot(x,x)<1e-6)x=cross(d,[0,1,.01]);X.push(unit(x))}else{const a=dir[s-1],c=dot(a,d),h=cross(a,d),x=X[s-1],g=cross(h,x),e=c>-.999?dot(h,x)/(1+c):0;X.push(unit([0,1,2].map(i=>x[i]*c+g[i]+h[i]*e)))}Y.push(cross(X[s],d))})
    const L=[s0];for(let i=1;i<n;i++)L.push(L[i-1]+dist(path[i],path[i-1]))
    const anello=(j,s)=>{const d=dir[s],a=dir[j-1]||d,b=dir[j]||d,A=Math.max(0,j-1),B=Math.min(n-2,j),mx=unit([a[0]+b[0],a[1]+b[1],a[2]+b[2]]),k_=r?r[j]:1
      const mn=curva&&dot(a,b)>.35?q=>unit([0,1,2].map(c=>(X[A][c]+X[B][c])*q[0]+(Y[A][c]+Y[B][c])*q[1])):q=>[0,1,2].map(c=>X[s][c]*q[0]+Y[s][c]*q[1])
      const pt=q=>{const w=[0,1,2].map(c=>X[s][c]*q[0]*k_+Y[s][c]*q[1]*k_),h=-dot(w,mx)/(dot(d,mx)||1);return [0,1,2].map(c=>path[j][c]+w[c]+d[c]*h)}
      return {pt,mn}}
    for(let s=0;s<n-1;s++){const A=anello(s,s),B=anello(s+1,s)
      for(let i=0;i<k;){let j=i+1;while(j<k&&nodo(j))j++
        const tutto=chiuso&&i===0&&j===k&&nodo(0),riga=(Q,l)=>{const r=[];let c=0;for(let h=i;h<=j;h++){const p=sez[h%n_],d=h===i?tutto||D[i]:h===j?tutto||D[j-1]:nodo(h);r.push([Q.pt(p),Q.mn(d),c,l]);const q=sez[(h+1)%n_];c+=Math.hypot(q[0]-p[0],q[1]-p[1])}return r}
        rete(W,S,[riga(A,L[s]),riga(B,L[s+1])]);i=j}}
    for(const [c,j,s,g] of [['a',0,0,-1],['b',n-1,n-2,1]])if(capi.includes(c)){const Q=anello(j,s),p=sez.map(Q.pt),d=dir[s].map(v=>v*g);for(const T of orecchie(sez))piano(W,S,T.map(i=>p[i]),d,T.flatMap(i=>sez[i]))}}
  // a moulding that runs round corners at one height, mitred: pianta [[u,o],...] seen from above with the outside on its left hand (left side of a pier, its front, its right side);
  // sez [[out,up],...] as in profilo along 'u', z: the height of its zero
  const giro=(W,S,pianta,z,sez,o={})=>{if(!W)return;const [a,b]=pianta;condotto(W,S,pianta.map(([p,q])=>[p,q,z]),sez.map(([p,q])=>[p,-q]).reverse(),[a[1]-b[1],b[0]-a[0],0],{chiuso:false,spigolo:.72,...o})}
  // rings round an outline in the wall's plane (poly [[u,y],...] counter-clockwise, convex), each [how far outside it, how far out of the wall]: casings, rims, round windows
  const anelli=(W,S,poly,rings,{tondo=false}={})=>{if(!W)return
    const n=poly.length,D=poly.map((p,i)=>{const q=poly[(i+1)%n],dx=q[0]-p[0],dy=q[1]-p[1],h=Math.hypot(dx,dy)||1;return [dy/h,-dx/h]}),V=poly.map((p,i)=>{const a=D[(i+n-1)%n],b=D[i],m=unit([a[0]+b[0],a[1]+b[1],0]),k=1/Math.max(.35,m[0]*b[0]+m[1]*b[1]);return [m[0],m[1],k]}),P_=(i,d)=>[poly[i][0]+V[i][0]*V[i][2]*d,poly[i][1]+V[i][1]*V[i][2]*d]
    for(let r=1;r<rings.length;r++){const [d0,h0]=rings[r-1],[d1,h1]=rings[r],m=Math.hypot(d1-d0,h1-h0)||1,s=Math.sign(d0-d1)||1,no=Math.abs(d1-d0)/m,ni=(h1-h0)*s/m
      for(let i=0;i<n;i++){const j=(i+1)%n,N1=q=>tondo?[V[q][0]*ni,no,V[q][1]*ni]:[D[i][0]*ni,no,D[i][1]*ni],a=P_(i,d0),b=P_(j,d0),c=P_(j,d1),e=P_(i,d1),l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1e-5)continue
        rete(W,S,[[[[a[0],h0,a[1]],N1(i),0,0],[[b[0],h0,b[1]],N1(j),l,0]],[[[e[0],h1,e[1]],N1(i),0,m],[[c[0],h1,c[1]],N1(j),l,m]]])}}}
  // a round bar along a path, r one number or one per point
  const cerchio=(r,n,f=0)=>Array.from({length:n},(_,i)=>[Math.cos(TAU*(i+f)/n)*r,Math.sin(TAU*(i+f)/n)*r])
  const tubo=(W,S,path,r,n=6,o={})=>{if(!W)return;const R0=Array.isArray(r)?Math.max(...r):r;let d=unit(sub(path[path.length-1],path[0]));const su=Math.abs(d[2])>.8?[1,0,0]:[0,0,1];condotto(W,S,path,cerchio(R0,n),o.su||su,{curva:true,spigolo:-1,...o,r:Array.isArray(r)?r.map(v=>v/R0):undefined})}
  // turned round an axis through c: prof [[radius, along the axis],...]
  const tornito=(W,S,c,asse,prof,n=10)=>{if(!W)return
    {let s=0;for(let i=1;i<prof.length;i++)s+=(prof[i][1]-prof[i-1][1])*(prof[i][0]+prof[i-1][0]);if(s<0)prof=[...prof].reverse()} // (listed either way round)
    const a=unit(asse),e=unit(cross(Math.abs(a[2])>.8?[1,0,0]:[0,0,1],a)),f=cross(a,e),q=prof.filter((p,i)=>!i||Math.hypot(p[0]-prof[i-1][0],p[1]-prof[i-1][1])>1e-6),D=[]
    for(let i=1;i<q.length;i++){const dr=q[i][0]-q[i-1][0],dh=q[i][1]-q[i-1][1],m=Math.hypot(dr,dh);D.push([dh/m,-dr/m])}
    const lin=i=>D[i-1]&&D[i]&&D[i-1][0]*D[i][0]+D[i-1][1]*D[i][1]>.5?unit([D[i-1][0]+D[i][0],D[i-1][1]+D[i][1],0]):null,w=Math.max(...q.map(p=>p[0]))
    const anello=(i,d)=>{const r=[];for(let j=0;j<=n;j++){const t=TAU*j/n,x=Math.cos(t),y_=Math.sin(t),s=[0,1,2].map(k=>e[k]*x+f[k]*y_);r.push([[0,1,2].map(k=>c[k]+a[k]*q[i][1]+s[k]*q[i][0]),[0,1,2].map(k=>s[k]*d[0]+a[k]*d[1]),t*w,q[i][1]])}return r}
    for(let i=0;i<D.length;){const g=[anello(i,D[i])];let j=i+1;for(;j<D.length&&lin(j);j++)g.push(anello(j,lin(j)));g.push(anello(j,D[j-1]));rete(W,S,g);i=j}}
  // a sawn plate: plan [[x,y],...] as triangles, thick from a to b along the axis 'o' (x along the wall, y up) or 'u' (x out, y up) or 'y' (x along the wall, y out).
  // facce: a, b its two sides, o the sawn edge; c: bevel of its rim on side b
  const lastra=(W,S,asse,a,b,pts,{facce='bo',spigolo=.8,c=0,senza}={})=>{if(!W)return
    const m={u:(t,x,y)=>[t,x,y],o:(t,x,y)=>[x,t,y],y:(t,x,y)=>[x,y,t]}[asse],n=pts.length,s=Math.sign(b-a)||1;let A=0;for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n];A+=p[0]*q[1]-q[0]*p[1]}
    if(A<0)pts=[...pts].reverse();const D=pts.map((p,i)=>{const q=pts[(i+1)%n],dx=q[0]-p[0],dy=q[1]-p[1],h=Math.hypot(dx,dy)||1;return [dy/h,-dx/h]})
    const nod=i=>{const p=D[(i+n-1)%n],q=D[i%n];return p[0]*q[0]+p[1]*q[1]>spigolo?unit([p[0]+q[0],p[1]+q[1],0]):null}
    const dentro=c?pts.map((p,i)=>{const q=D[(i+n-1)%n],r=D[i],h=unit([q[0]+r[0],q[1]+r[1],0]),k=c/Math.max(.5,h[0]*r[0]+h[1]*r[1]);return [p[0]-h[0]*k,p[1]-h[1]*k]}):pts
    const T=orecchie(pts);for(const [k,t,g] of [['a',a,-s],['b',b,s]])if(facce.includes(k)){const Q=k==='b'?dentro:pts;for(const t3 of T)piano(W,S,t3.map(i=>m(t,Q[i][0],Q[i][1])),m(g,0,0),t3.flatMap(i=>Q[i]))}
    if(facce.includes('o'))for(let i=0;i<n;i++){if(senza?.(i,pts[i],pts[(i+1)%n]))continue;const j=(i+1)%n,p=pts[i],q=pts[j],np=nod(i)||D[i],nq=nod(j)||D[i],l=Math.hypot(q[0]-p[0],q[1]-p[1]),e=b-s*c
      const righe=[[[m(a,p[0],p[1]),m(0,np[0],np[1]),0,0],[m(a,q[0],q[1]),m(0,nq[0],nq[1]),l,0]],[[m(e,p[0],p[1]),m(0,np[0],np[1]),0,Math.abs(e-a)],[m(e,q[0],q[1]),m(0,nq[0],nq[1]),l,Math.abs(e-a)]]]
      if(c)righe.push([[m(b,dentro[i][0],dentro[i][1]),m(s,0,0),0,Math.abs(b-a)],[m(b,dentro[j][0],dentro[j][1]),m(s,0,0),l,Math.abs(b-a)]]);rete(W,S,righe)}}
  // A soft stain (rust under a nail, green in a corner, bare wood in the middle of a step): it lies 3 mm over the face S, has its colour at the rim and col, k strong,
  // inside. p: the middle of its upper edge, x and z: the ways across and along it (their lengths: half its width, its length), n: out of the face.
  // parete: it lies on a house wall, whose scan runs on under it: the wall's uv, u along the frame plus this offset (uoff of wall() in real-buildings.js), and the height
  const macchia=(W,S,p,x,z,n,col,k=.6,{sopra=1,taglio=.25,parete}={})=>{if(!W)return
    const s=t=>t?{...S,col:mescola(S.col,col,k*t)}:S,q=(a,b,t)=>{const r=[0,1,2].map(i=>p[i]+x[i]*a+z[i]*b+n[i]*.0031);return [r,n,...(parete==null?[a*Math.hypot(...x),b*Math.hypot(...z)]:[u+r[0]+parete,y+r[2]]),s(t)]}
    rete(W,S,[[q(-1,0,0),q(-.35,0,sopra*.8),q(.3,0,sopra),q(1,0,0)],[q(-.8,taglio,0),q(-.3,taglio,.9),q(.35,taglio,.8),q(.85,taglio,0)],[q(-.35,1,0),q(-.1,1,0),q(.12,1,0),q(.4,1,0)]])}
  // flakes where the paint has gone down to grey wood: m of them on the patch p + x·(0..1) + z·(0..1), long along x; l and h: a flake's size
  const scaglie=(W,K,p,x,z,n,seed,m,l=.05,h=.014,col=[.27,.235,.185])=>{if(!W)return;const S=K.sty(32,col),e=unit(x),f=unit(z);for(let i=0;i<m;i++){const r=k=>K.hash(seed*1.31+i*7.7,k),a=r(1),b=r(2),s=l*(.4+r(3)),t=h*(.5+.7*r(4)),c=[0,1,2].map(k=>p[k]+x[k]*a+z[k]*b+n[k]*.0031),q=(u_,v_)=>[0,1,2].map(k=>c[k]+e[k]*u_+f[k]*v_)
    piano(W,S,[q(-s*.5,0),q(s*(.3+.2*r(5)),t*.1),q(s*(.1+.4*r(6)),t),q(-s*(.2+.3*r(7)),t*(.6+.4*r(8)))],n)}}
  // how much a face looks away from the sun, 0 to 1 (north is -z, as for the algae on the roofs in real-casa.js): moss and green
  const nord=n=>Math.max(0,Math.min(1,.3-N(n)[2]*.8))
  // a fallen leaf, a hand's breadth or less, lobed and curled: 6 triangles; lying on p, turned by a, n: which way its back looks
  const foglia=(W,S,p,a,r,n=[0,0,1])=>{if(!W)return;const e=unit(cross(Math.abs(n[2])>.8?[0,1,0]:[0,0,1],n)),f=cross(n,e),x=[0,1,2].map(k=>e[k]*Math.cos(a)+f[k]*Math.sin(a)),z=cross(n,x),q=(s,t,h)=>[0,1,2].map(k=>p[k]+x[k]*s*r+z[k]*t*r+n[k]*h*r)
    const k=t=>{const h=Math.sin((a*7.3+t*12.7)*3.1)*43758.5;return h-Math.floor(h)},orlo=[];for(let i=0;i<=6;i++){const j=i%6,t=(j+(k(j)-.5)*.3)*TAU/6,l=j%2?.5+.15*k(j+9):.85+.25*k(j+9),c=Math.cos(t)*l,s=Math.sin(t)*l*.86;orlo.push([q(c,s,.03+(j%2?.02:.42*k(j+20)*(l-.3))),unit([0,1,2].map(m=>n[m]+x[m]*c*.5+z[m]*s*.5)),c*r,s*r])}
    rete(W,S,[orlo,orlo.map(()=>[q(0,0,.1),n,0,0])])}
  return {P,N,rete,macchia,scaglie,nord,fascia,giro,anelli,piano,tavola,profilo,condotto,tubo,tornito,lastra,foglia,cerchio,mano:F.tx*F.nz-F.tz*F.nx>0?1:-1}
}
export const RUGGINE=[.17,.062,.022],MUSCHIO=[.085,.1,.018]
// October on ledges, in gutters, on steps
export const FOGLIE=[[.42,.23,.03],[.33,.085,.02],[.24,.11,.035],[.27,.18,.07],[.2,.085,.03]]
// a quarter round from (x0,y0) to (x1,y1) in n pieces; k 1: hollow
export const quarto=(x0,y0,x1,y1,n=3,k=0)=>Array.from({length:n+1},(_,i)=>{const t=i/n*Math.PI/2,s=Math.sin(t),c=1-Math.cos(t);return k?[x0+(x1-x0)*c,y0+(y1-y0)*s]:[x0+(x1-x0)*s,y0+(y1-y0)*c]})
