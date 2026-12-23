// Three cars to drive, built with tools/lamiera.mjs (sheet, knife, probes) and
// the parts of tools/coach.mjs; tools/garage.mjs writes their packets.
//   rally   Kestrel RS   short all-wheel-drive hatch, box wings, roof wing
//   volta   Volta E      long electric saloon under one pane of glass
//   fast69  Stallion 69  American fastback of 1969
// All marques and badges are invented. Car frame: x right, y up, -z ahead, metres.
// Their shut lines are cut into the sheet; src/fughe.js (table `veri`) says where, for the crash.
import {Mesh,curve,smoothstep,mix,rbox,tube,sweep as sweep0,mirrorFrom,outline,wheel} from './coach.mjs'
import {Foglio,scocca,cupola,fuga,tasca,poligono,rettangolo,linea,rmax,ombre,sfoltisci,sonde,sub,add,cross,dot,norm} from './lamiera.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,atan2,round,floor,ceil}=Math

// The two outlines of a canopy: windscreen, corner, side, corner, rear window.
//   {zf,bf: middle of the windscreen and how far its ends stand back; r corner; w(z) half width; zr,br,rr}
// A curve through knots whose bending changes gently too: highlights run over it without a kink.
function liscia(knots,s=.13){
  const f=curve(knots),a=knots[0][0],b=knots.at(-1)[0],e=x=>x<a?2*f(a)-f(2*a-x):x>b?2*f(b)-f(2*b-x):f(x),n=Math.ceil((b-a)/(s/14)),T=new Float64Array(n+1),w=[-3,-2.5,-2,-1.5,-1,-.5,0,.5,1,1.5,2,2.5,3].map(k=>Math.exp(-k*k/2)),W=w.reduce((p,q)=>p+q)
  for(let i=0;i<=n;i++){const x=a+(b-a)*i/n;let v=0;w.forEach((g,k)=>v+=g*e(x+s*.5*(k-6)/2));T[i]=v/W}
  return x=>{if(x<=a)return T[0]+(T[1]-T[0])/(b-a)*n*(x-a);if(x>=b)return T[n]+(T[n]-T[n-1])/(b-a)*n*(x-b)
    const u=(x-a)/(b-a)*n,i=Math.min(n-1,Math.floor(u)),t=u-i,p=T[max(0,i-1)],q=T[i],r=T[i+1],z=T[min(n,i+2)];return q+.5*t*(r-p+t*(2*p-5*q+4*r-z+t*(3*(q-r)+z-p)))}
}
const breve=k=>liscia(k,.05)
function contorno({zf,bf,r,w,zr,br,rr},[nf,nc,ns,nr]){
  const front=x=>zf+bf*pow(x/.7,2.2),back=x=>zr-br*pow(x/.7,2.2)
  const meet=f=>{let z=f(.6);for(let k=0;k<30;k++)z=f(w(z));return [w(z),z]}
  const A=meet(front),C=meet(back),P=[],q2=(a,b,c,t)=>a.map((v,i)=>v*(1-t)**2+2*b[i]*t*(1-t)+c[i]*t*t)
  const a0=[A[0]-r,front(A[0]-r)],a1=[w(A[1]+r),A[1]+r],c0=[w(C[1]-rr),C[1]-rr],c1=[C[0]-rr,back(C[0]-rr)]
  for(let k=0;k<nf;k++){const x=a0[0]*k/nf;P.push([x,front(x)])}
  for(let k=0;k<nc;k++)P.push(q2(a0,A,a1,k/nc))
  for(let k=0;k<ns;k++){const z=mix(a1[1],c0[1],k/ns);P.push([w(z),z])}
  for(let k=0;k<nc;k++)P.push(q2(c0,C,c1,k/nc))
  for(let k=0;k<=nr;k++){const x=c1[0]*(1-k/nr);P.push([x,back(x)])}
  return P
}
// Everything a canopy needs from a few numbers. S: the tub (its T: height of the skin at x,z).
function calotta(S,Q,dens=1){
  const nn=Q.n.map(k=>max(3,round(k*dens))),b=contorno(Q.base,nn),g=contorno(Q.tetto,nn),N=b.length,xE=Q.tetto.w,yE=Q.yE
  const [wf,ws,wr]=Q.orlo,g2=contorno({...Q.tetto,zf:Q.tetto.zf+wf,zr:Q.tetto.zr-wr,w:z=>xE(z)-ws},nn)
  const tetto=(x,z)=>{const c=Q.colmo(z);return c-(c-yE(z))*pow(min(1.2,abs(x)/xE(z)),Q.pTetto??2.3)}
  const base=b.map(([x,z])=>[x,S.T(x,z),z]),gronda=g.map(([x,z])=>[x,tetto(x,z),z])
  const [nf,nc,ns,nr]=nn,iA=nf+(nc>>1),iC=nf+nc+ns+(nc>>1)
  // how much a station belongs to the windscreen, the side, the rear window
  const pesi=i=>{const f=1-smoothstep(nf-1,nf+nc,i),r=smoothstep(nf+nc+ns,nf+2*nc+ns,i);return [f,1-f-r,r]}
  const tri=(v,i)=>{const p=pesi(i);return v[0]*p[0]+v[1]*p[1]+v[2]*p[2]}
  return {...cupola({righe:Q.righe,base,gronda,angoli:[iA,iC],
    curva:i=>[tri(Q.curva.map(c=>c[0]),i),tri(Q.curva.map(c=>c[1]),i)],radice:i=>Q.radice(base[i][2],i/(N-1)),orlo:i=>hypot(g2[i][0]-g[i][0],g2[i][1]-g[i][1]),colmo:Q.colmo,tetto,
    fuori:i=>i<nf?[.01,.3,-1]:i<nf+nc?[.7,.3,-.7]:i<nf+nc+ns?[1,.2,0]:i<nf+2*nc+ns?[.7,.3,.7]:[.01,.3,1],
    normale:i=>{const [x,,z]=base[i],e=.002;return norm([-(S.T(x+e,z)-S.T(max(0,x-e),z))/(x<e?x+e:2*e),1,-(S.T(x,z+e)-S.T(x,z-e))/(2*e)])},
    dentro:i=>{const at=k=>{const x=max(0,mix(g[i][0],g2[i][0],k)),z=mix(g[i][1],g2[i][1],k);return [x,tetto(x,z),z]};return {p:at(1),t:norm(sub(at(1),at(.96)))}}},dens),tetto,base,gronda,N,nn}
}
// ------------------------------------------------------------ parts of all three
const segno=v=>v>0?1:v<0?-1:0
// A sheet f(u,v), wound and shaded towards `verso` (a direction or a function of the point).
function telo(mesh,nu,nv,f,m,{chiusa=false,verso=[0,1,0],buio}={}){
  const G=[];for(let i=0;i<=nu;i++){G[i]=[];for(let j=0;j<=nv;j++)G[i][j]=f(chiusa&&i===nu?0:i/nu,j/nv)}
  const N=G.map((r,i)=>r.map((p,j)=>{const a=G[chiusa?(i-1+nu)%nu:max(0,i-1)][j],b=G[chiusa?(i+1)%nu:min(nu,i+1)][j],c=G[i][max(0,j-1)],d=G[i][min(nv,j+1)];return cross(sub(b,a),sub(d,c))}))
  let s=0;for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const w=typeof verso==='function'?verso(G[i][j]):verso;s+=segno(dot(N[i][j],w))}
  const k=s<0?-1:1,ids=new Map(),id=(i,j,mm)=>{const q=(i*1024+j)*128+mm;let v=ids.get(q);if(v===undefined){let n=N[i][j];if(dot(n,n)<1e-20)n=N[i][j?j-1:1]??[0,1,0];v=mesh.vert(G[i][j],n.map(c=>c*k),mm);if(buio!=null)(mesh.buio??=[])[v]=buio;ids.set(q,v)}return v}
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const mm=typeof m==='function'?m((i+.5)/nu,(j+.5)/nv):m;if(mm<0)continue
    const a=id(i,j,mm),b=id(i+1,j,mm),c=id(i+1,j+1,mm),d=id(i,j+1,mm);k>0?mesh.idx.push(a,b,c,a,c,d):mesh.idx.push(a,c,b,a,d,c)}
}
const tondino=(r,k=8)=>Array.from({length:k+1},(_,i)=>{const q=2*PI*i/k;return [r*cos(q),r*sin(q)]})
const listello=(t,h,r=.0008)=>[[-.004,-h],[t-r,-h],[t,-h+r],[t,h-r],[t-r,h],[-.004,h]]
const tratto=(a,b,n=20)=>Array.from({length:n+1},(_,k)=>[mix(a[0],b[0],k/n),mix(a[1],b[1],k/n)])
const alza=(h,o)=>h&&{p:h.p.map((v,i)=>v+h.n[i]*o),n:h.n}
// The same points on both sides of the car: probe(x,y) is asked at +-x.
// A strip along a path. Its frame (along, outwards, across) never turns over, so a mirrored path lays the profile upside down: `flip` says that the path is a mirrored
// one, and the profile is mirrored with it. (Until Dec 23 only the normals were turned: they looked into the sheet on the left half of every grille bar and light
// strip, and the shadow measured along them came out a third darker, with a step in the middle of the car.) A closed profile may be listed either way round.
const sweep=(mesh,path,prof,m,{flip=false,...o}={})=>{
  const a=mesh.count,i0=mesh.idx.length,nv=prof.length,q=prof[nv-1];sweep0(mesh,path,flip?prof.map(([u,h])=>[u,-h]):prof,m,{...o,flip})
  if(nv>3&&hypot(q[0]-prof[0][0],q[1]-prof[0][1])<1e-6){let s=0
    for(let r=a;r+nv<=mesh.count;r+=nv)for(let k=0;k<3;k++){let c=0;for(let j=0;j<nv;j++)c+=mesh.pos[3*(r+j)+k]/nv;for(let j=0;j<nv;j++)s+=mesh.nor[3*(r+j)+k]*(mesh.pos[3*(r+j)+k]-c)}
    if(s<0){for(let i=3*a;i<mesh.nor.length;i++)mesh.nor[i]*=-1;for(let t=i0;t<mesh.idx.length;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}}
  return a}
function due(mesh,probe,pts,prof,m,o=0,altro={}){
  for(const s of altro.uno?[1]:[1,-1]){const path=pts.map(([x,y])=>alza(probe(s*x,y),o)).filter(Boolean);if(path.length>1)sweep(mesh,path,prof,m,{flip:s<0,...altro})}
}
// New York plate, front or rear: a black frame, blue ends (findPlates in src/motor.js looks for them).
function targa(mesh,y,z,dir,{incl=0}={}){
  const from=mesh.count
  rbox(mesh,[0,y,z],[.163,.086,.008],3,{e:.12,seg:[16,8]})
  for(const s of [-1,1])rbox(mesh,[s*.118,y,z-dir*.004],[.035,.03,.012],3,{e:.3,seg:[8,6]})
  const q=(x0,x1,o,m)=>{const a=mesh.count;for(const [x,u] of [[x0,-1],[x1,-1],[x1,1],[x0,1]])mesh.vert([x,y+u*.054,z+dir*o],[0,0,dir],m);dir>0?mesh.idx.push(a,a+1,a+2,a,a+2,a+3):mesh.idx.push(a,a+2,a+1,a,a+3,a+2)}
  q(-.21,.21,.0090,11);for(const s of [-1,1])s>0?q(.21,.258,.0094,12):q(-.258,-.21,.0094,12)
  if(incl)for(let k=from;k<mesh.count;k++)mesh.pos[k*3+2]+=(mesh.pos[k*3+1]-y)*incl
}
// Dark bowls over the wheels.
function vani(mesh,S,lite,{xi=.47}={}){
  for(const z0 of S.axles)for(const s of [-1,1]){
    const r=S.Ra+.005,y0=min(S.sotto(z0),S.sotto(z0-r*.9),S.sotto(z0+r*.9))-.003,q0=Math.asin(min(.999,(S.ya-y0)/r)),nu=lite?18:30,at=u=>{const q=mix(-q0,PI+q0,u);return [z0+r*cos(q),S.ya+r*sin(q)]}
    telo(mesh,nu,3,(u,v)=>{const [z,y]=at(u);return [s*mix(S.X(z,max(y,S.sotto(z)+.03))-.028,xi,v),y,z]},3,{verso:p=>[0,S.ya-p[1],z0-p[2]],buio:.35})
    telo(mesh,nu,3,(u,v)=>{const [z,y]=at(u);return [s*xi,mix(y,y0,v),z]},3,{verso:[s,0,0],buio:.3})
  }
}
// A round thing lying on a sheet seen from above: rows [radius, height], k = foreshortening by the slope.
const disco=(mesh,su,x,z,rows,m,{seg=24}={})=>{
  const h=su(x,z);if(!h)return;const k=max(.3,h.n[1]);telo(mesh,seg,rows.length-1,(u,v)=>{const q=2*PI*u,[r,a]=rows[round(v*(rows.length-1))],p=alza(su(x+r*cos(q),z+r*k*sin(q))??h,a);return p.p},m,{chiusa:true,verso:p=>add(sub(p,h.p).map(c=>c*2),h.n.map(c=>c*.02))})}
// A thin blade under a bumper, out from it by `out`: it takes the light that the smooth chin gives away.
function labbro(mesh,probe,{x0,y,su=.25,out=.03,th=.011,m=2,lite}){
  const f=x=>{const h=probe(min(abs(x),x0*.985),su);return h?h.p[2]:-2.2},sez=[[.22,.5],[.022,.5],[.005,.36],[0,0],[.005,-.36],[.022,-.5],[.22,-.5],[.221,0],[.22,.5]]
  telo(mesh,lite?26:56,8,(u,v)=>{const x=mix(-x0,x0,.5-.5*cos(PI*u)),q=sez[round(v*8)],k=smoothstep(1,.86,abs(x)/x0);return [x,y+q[1]*th*(.4+.6*k),f(x)-out*k+q[0]*(.3+.7*k)]},m,{verso:p=>[0,(p[1]-y)*99,p[2]<f(p[0])-out*.2?-1:-.2]})}
// Eyes of the parking aid.
const sensori=(mesh,probe,dir,L,lite)=>{if(!lite)for(const [x,y] of L)for(const s of [-1,1]){const h=probe(s*x,y),k=probe(s*(x+.01),y);if(!h||!k)continue;const pg=(k.p[2]-h.p[2])/.01*s;calice(mesh,[s*x,y,h.p[2]],[[.0118,-.002],[.0112,.0004]],3,{seg:18,dir,piega:pg});calice(mesh,[s*x,y,h.p[2]],[[.0098,-.002],[.0098,.0004],[.0092,.0011],[.0085,.0013],[.0077,.0014],[0,.0014]],0,{seg:18,dir,piega:pg})}}
// A gap between two panels. The light packets have none: four millimetres break into dashes from ten metres on, the paint draws them there (src/fughe.js).
const senza=(lite,o)=>lite?{salta:1}:fuga(o)
const taglia=(d,sotto={})=>({livelli:[{d:0,h:0,s:0}],bande:[{},{m:d,...sotto}]})
// Glass in its seal: rounded edge of the sheet, rubber, black border, glass.
const vetrata=({r=.0025,g=.007,nero=.02,h=.0035,m=1,bordo=2,guarn=3,lite}={})=>{
  if(lite)return {livelli:[{d:0,h:0,s:0},{d:-.0014,h:-h-.0005},{d:-g*.5,h:-h+.0012,s:0},{d:-g,h:-h},{d:-g-nero,h:-h}],bande:[{},{m:guarn,buio:.6},{m:guarn},{m:guarn},{m:bordo},{m}]}
  const A=[0,1,2].map(k=>{const q=70*PI/180*k/2;return {d:r*(1-sin(q)),h:-r*(1-cos(q)),s:k?tan(q):0}});A[2].s=undefined
  return {livelli:[...A,{d:-.0004,h:-h-.0015},{d:-.0012,h:-h+.0002},{d:-g*.5,h:-h+.0014,s:0},{d:-g+.0006,h:-h+.0002},{d:-g,h:-h-.0008},{d:-g-.0004,h:-h},{d:-g-nero,h:-h}],
    bande:[{},{},{},{m:3,buio:.45},{m:3,buio:.6},{m:guarn},{m:guarn},{m:3,buio:.6},{m:bordo,buio:.8},{m:bordo},{m}]}
}
// Cut the wheel openings: a rolled edge turned in to the well.
function archi(f,S,fine,{r=.006,dentro=.05,dove}={}){
  for(const za of S.axles){
    const A=[0,1,2,3].map(k=>{const q=74*PI/180*k/3;return {d:r*(1-sin(q)),h:-r*(1-cos(q)),s:k?tan(q):0}});A[3].s=undefined
    f.incidi({...fine,sd:p=>hypot(p[2]-za,p[1]-S.ya)-S.Ra,zona:p=>p[0]>.46&&abs(p[2]-za)<S.Ra+.12&&p[1]<S.ya+S.Ra+.12&&(!dove||dove(p)),asse:[1,0,0],
      livelli:[...A,{d:-.0004,h:-dentro*.4},{d:-.0008,h:-dentro}],bande:[{},{},{},{},{m:0,buio:.7},{m:3,buio:.3},{m:-1}]})
  }
}
// Mirror of a modern car: lofted from the door outwards, glass face flat, tip swept back.
function specchio(mesh,lato,{z,y,w=.112,h=.06,d=.07,out=.055,lite,piede=2,sotto=2}){
  const parts=[]
  for(const s of [-1,1]){
    const from=mesh.count,hd=lato(z,y-.02),xd=hd?hd.p[0]:.85,cx=xd+out+w,cy=y+.012,cz=z+.03,nu=lite?26:44,nv=lite?14:26
    // arm: a blade out of the door
    telo(mesh,lite?10:16,4,(u,v)=>{const q=2*PI*u,x=mix(xd-.02,cx-w*.35,v),k=mix(1.25,.85,v);return [s*x,cy-.034-.012*(1-v)+.009*k*sin(q),cz+.004+.032*k*cos(q)]},piede,{chiusa:true,verso:p=>[0,p[1]-(cy-.036),p[2]-cz]})
    const housing=mesh.count,at=(u,v)=>{
      const q=2*PI*u,ey=cos(q),ez=sin(q),V=sin(PI*(v-.5)),o=(V+1)/2,sc=pow(max(0,1-pow(abs(V),V<0?2.8:3.6)),V<0?1/2.8:1/3.6)
      const alto=h*(1-.18*pow(o,1.6))*sc,lz=ez>0?d*.34*pow(ez,.14):-d*(1-.16*o)*pow(-ez,.9)
      return [s*(cx+w*V),cy+alto*(segno(ey)*pow(abs(ey),.62)-.14*max(0,-ez))+.006*o,cz+lz*sc+.024*o*o]}
    telo(mesh,nu,nv,at,(u,v)=>{const q=2*PI*u,V=sin(PI*(v-.5));return sin(q)>.5&&abs(cos(q))<.8&&abs(V)<.93?1:sin(q)>.18?2:cos(q)<-.42?sotto:0},{chiusa:true,verso:p=>[p[0]-s*cx,p[1]-cy,p[2]-cz]})
    // indicator strip in the nose
    const luce=[];for(let k=0;k<=14;k++){const v=.42+.5*k/14,p=at(.77,v),a=at(.75,v),b=at(.79,v),n=norm([0,-(b[2]-a[2]),b[1]-a[1]]),sg=n[2]>0?-1:1;luce.push({p:add(p,n,sg*.0006),n:n.map(c=>c*sg)})}
    sweep(mesh,luce,tondino(.0022,6),13,{flip:s<0})
    parts.push({from,housing,to:mesh.count,box:mesh.bounds(housing,mesh.count)})
  }
  return parts
}
// One wiper: arm, spine and rubber on the glass. a: pivot [x,z], b: tip, both on the probe `su`.
function tergi(mesh,su,a,b,m=2){
  const h=su(a[0],a[1]),n=12,path=[];if(!h)return
  for(let k=0;k<=n;k++){const t=k/n,q=su(mix(a[0],b[0],t),mix(a[1],b[1],t));if(q)path.push(alza(q,mix(.02,.012,t)))}
  sweep(mesh,path.slice(0,8),[[0,-.007],[.006,-.006],[.0075,0],[.006,.006],[0,.007],[-.002,0],[0,-.007]],m)
  sweep(mesh,path.slice(2),[[-.009,-.0012],[-.002,-.005],[.003,-.004],[.0045,0],[.003,.004],[-.002,.005],[-.009,.0012]],3)
  rbox(mesh,[h.p[0],h.p[1]+.012,h.p[2]],[.014,.016,.014],2,{e:.8,seg:[10,6]})
}
// Exhaust: a rolled tip and a dark pipe in it.
function scarico(mesh,x,y,z0,z1,r,{m=5,lite,rot=0}={}){
  const nu=lite?18:32,rows=[[r*.98,z0],[r,z1-.02],[r,z1-.004],[r-.0012,z1],[r-.004,z1],[r-.0052,z1-.003]]
  telo(mesh,nu,rows.length-1,(u,v)=>{const q=2*PI*u,[a,z]=rows[round(v*(rows.length-1))];return [x+a*cos(q),y+a*sin(q),z+rot*a*sin(q)]},m,{chiusa:true,verso:p=>[p[0]-x,p[1]-y,.2]})
  telo(mesh,nu,2,(u,v)=>{const q=2*PI*u,a=r-.0052;return [x+a*cos(q),y+a*sin(q),mix(z1-.003,z1-.16,v)+rot*a*sin(q)]},3,{chiusa:true,verso:p=>[x-p[0],y-p[1],0],buio:.4})
  telo(mesh,nu,1,(u,v)=>{const q=2*PI*u,a=(r-.0052)*(1-v);return [x+a*cos(q),y+a*sin(q),z1-.155]},19,{chiusa:true,verso:[0,0,1],buio:.2})
}
// Shapes for the game (src/fleet.js): cabin, mirror housing, glass.
function forme(mesh,S,mir,{roof,lip,hatch,cowl,yCowl,start,end}){
  const b=mir[1].box,r=v=>+v.toFixed(3) // (measured when it was made: the thinning numbers the vertices anew)
  return {cabin:{roof,lip,glass:cowl,cowl:yCowl,start,end,hatch,shoulder:3.4},housing:[r(b.lo[0]-.004),r(b.lo[1]-.004),r(b.hi[1]+.004),r(b.lo[2]-.004),r(b.hi[2]+.004)],glass:[r(S.cinta(0)+.02),r(start+.05),r(end-.05),1.1,.4]}
}
// The two sheets of a body, and probes on them while they are still whole.
function lamiere(S,lite){
  const dens=lite?.6:1,t=scocca(S,dens),tub=new Foglio();tub.stendi(t.G,{sim:{i0:1,i1:1,j0:1,j1:1},verso:-1,m:(i,j)=>t.tag[j+1]==='sotto'?3:0})
  const c=calotta(t,S.tetto,dens),cap=new Foglio();cap.stendi(c.G,{sim:{i0:1,i1:1,j1:1},verso:-1,attr:c.attr})
  return {t,tub,c,cap,P:sonde(tub),Q:sonde(cap),fine:lite?{fine:.014,largo:.08,tol:.001}:{fine:.007,largo:.06,tol:.0004}}
}
// ------------------------------------------------------------ wheels
// Turned round the axle: rows [x, r] from one bead to the other; verso as in telo.
const tornio=(mesh,rows,m,seg,o={})=>telo(mesh,seg,rows.length-1,(u,v)=>{const q=2*PI*u,[x,r]=rows[round(v*(rows.length-1))];return [x,r*cos(q),r*sin(q)]},typeof m==='function'?(u,v)=>m(floor(v*(rows.length-1))):m,{chiusa:true,verso:[1,0,0],...o})
// The tyre. Its four grooves lie where the light game draws them (.2 and .58 of the half width); passi blocks a turn, profondo deep.
function gomma(mesh,{R,rim,hw,passi=66,profondo=.007,taglio=.3,spalla=.86,tondo:td=.012,lite,sfasa=[.0,.45,.2,.65,.1],inclina=.18}){
  const s=R-rim,su=p=>{const r=hypot(p[1],p[2])||1,k=(r-(R+rim)/2)/r;return [p[0]*.6,p[1]*k,p[2]*k]},corona=x=>R-.0045*pow(abs(x)/hw,2.6)-.0012*(abs(x)/hw)**2
  const fianco=[[hw*.80,rim-.006],[hw*.885,rim-.002],[hw*.935,rim+.006],[hw*.955,rim+.013],[hw*.958,rim+.018],[hw*.945,rim+.0225],[hw*.965,rim+s*.36],[hw*.992,rim+s*.5],[hw,rim+s*.6],[hw*.990,rim+s*.74],[hw*.965,rim+s*.86],[hw*.93,R-.0135],[hw*(spalla+.02),corona(hw*spalla)-.0032],[hw*(spalla-.02),corona(hw*spalla)-.0012]]
  const seg=lite?64:96
  for(const k of [1,-1])tornio(mesh,fianco.map(([x,r])=>[x*k,r]),6,seg,{verso:su})
  if(lite){const a=[-spalla,-.62,-.61,-.55,-.54,-.23,-.22,-.18,-.17].map(u=>u*hw),g=[0,0,1,1,0,0,1,1,0],rows=[...a.map((x,i)=>[x,corona(x)-g[i]*profondo]),...a.map((x,i)=>[-x,corona(x)-g[i]*profondo]).reverse()];tornio(mesh,rows,6,seg,{verso:su});return}
  // five ribs cut into blocks: four rows an angle step, walls nearly upright
  const nastri=[[-spalla,-.61],[-.55,-.23],[-.17,.17],[.23,.55],[.61,spalla]],righe=[];nastri.forEach(([a,b],k)=>{const e=.008;if(k)righe.push([a-e,k,1]);righe.push([a,k,0],[(a+b)/2,k,0],[b,k,0]);if(k<4)righe.push([b+e,k,1])})
  const fr=[0,1-taglio,1-taglio*.86,1-taglio*.14],na=passi*4
  telo(mesh,na,righe.length-1,(u,v)=>{
    const [xu,k,giu]=righe[round(v*(righe.length-1))],i=round(u*na)%na,p=floor(i/4),f=fr[i%4],lato=k===0||k===4,x=xu*hw
    const q=2*PI*(p+f+sfasa[k]+inclina*(xu-(nastri[k][0]+nastri[k][1])/2)*(k>2?-1:1)*8/2)/passi,buca=giu||i%4>1,r=corona(x)-(buca?profondo*(giu?1:lato?.8:.62):0)
    return [x,r*cos(q),r*sin(q)]},6,{chiusa:true,verso:su})
}
// A cast face: X(r,q) one of n equal sectors, cut with the knife (tagli), then turned round n times.
function razze(mesh,{n,r0,r1,X,m=4,tagli,nr=12,nq=9,lite}){
  const f=new Foglio(),e=.0006,at=(r,q)=>[X(r,q),r*cos(q),r*sin(q)],G=[],N=[];if(lite){nr=max(6,round(nr*.6));nq=max(5,round(nq*.6))}
  for(let i=0;i<=nr;i++){const r=mix(r0,r1,i/nr);G[i]=[];N[i]=[];for(let j=0;j<=nq;j++){const q=PI/n*(2*j/nq-1);G[i][j]=at(r,q);const a=sub(at(r+e,q),at(max(1e-4,r-e),q)),b=sub(at(r,q+e/max(r,.02)),at(r,q-e/max(r,.02)));N[i][j]=norm(cross(a,b))}}
  f.stendi(G,{normali:N,m:()=>m});const fine=lite?{fine:.006,largo:.03,tol:.0006}:{fine:.0032,largo:.022,tol:.00018}
  for(const t of tagli)f.incidi({...fine,asse:[1,0,0],...t})
  mesh.buio??=[]
  for(let k=0;k<n;k++){const c=cos(2*PI*k/n),s=sin(2*PI*k/n),ids=new Map(),id=(i,mm)=>{const q=i*128+mm;let v=ids.get(q);if(v===undefined){const p=f.P[i],w=f.N[i];v=mesh.vert([p[0],p[1]*c-p[2]*s,p[1]*s+p[2]*c],[w[0],w[1]*c-w[2]*s,w[1]*s+w[2]*c],mm);mesh.buio[v]=f.D[i];ids.set(q,v)}return v}
    for(let t=0;t<f.T.length;t+=3){const mm=f.M[t/3];mesh.idx.push(id(f.T[t],mm),id(f.T[t+1],mm),id(f.T[t+2],mm))}}
}
// Barrel, brake disc and hub behind the spokes. xf: where the face stands.
function mozzo(mesh,{rim,hw,xf,disco=.8,lite,cromo,m=4}){
  const seg=lite?32:60,dentro=p=>[.15,-p[1],-p[2]]
  tornio(mesh,[[xf-.004,rim-.0135],[-hw*.55,rim-.030],[-hw*.86,rim-.012],[-hw*.90,rim-.004]],15,seg,{verso:dentro,buio:.55})
  tornio(mesh,[[xf-.004,rim-.0165],[hw*.70,rim-.0125],[hw*.80,rim-.0105],[hw*.885,rim-.0062],[hw*.925,rim-.0005],[hw*.930,rim+.005],[hw*.915,rim+.0086],[hw*.875,rim+.0088]],cromo??m,lite?56:96,{verso:p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]}})
  // rear side of the wheel, closed and dark
  tornio(mesh,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=rim*disco,xd=-.004
  tornio(mesh,[[xd-.024,rd],[xd,rd],[xd+.0012,rd-.0015],[xd+.0012,rim*.44],[xd-.001,rim*.43],[xd+.022,rim*.41],[xd+.024,rim*.38],[xd+.024,0]],k=>k<3?17:3,lite?36:64,{verso:p=>{const r=hypot(p[1],p[2]);return [1,.3*p[1]/r,.3*p[2]/r]}})
}
// Nuts in their wells round the hub: hexagons with a domed end.
function dadi(mesh,n,pcd,x,{r=.0095,h=.012,m=5,sfasa=0,lite}={}){
  for(let k=0;k<n;k++){const q=2*PI*(k+sfasa)/n,y=pcd*cos(q),z=pcd*sin(q),e=lite?6:12
    telo(mesh,e,3,(u,v)=>{const a=2*PI*u,i=round(v*3),rr=[r,r*.97,r*.62,0][i]*(i<2&&!lite?1-.05*(1-abs(cos(3*a))):1);return [x+[0,h*.75,h*.97,h][i],y+rr*cos(a),z+rr*sin(a)]},m,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
}
// Kestrel RS: twelve slim spokes in white, gravel tyre.
// Shade in the corners, then every point that nobody would miss goes.
function finito(mesh,wm,S,track,lite){
  ombre(mesh,wm,{axles:S.axles,track,R:S.R})
  const k=lite?{pos:.00026,nor:1.05,occ:12,lungo:.2,opaco:2}:{pos:.0001,nor:S.nor??.33,occ:8,lungo:S.celle??.18,opaco:S.opaco??2.5,cupi:S.cupi??1}
  sfoltisci(mesh,k);sfoltisci(wm,k)
}
// ------------------------------------------------------------ writing, lamps, small parts
const LETTERE={A:[.7,[[0,0],[.35,1],[.7,0]],[[.13,.33],[.57,.33]]],C:[.7,[[.7,.82],[.55,1],[.15,1],[0,.82],[0,.18],[.15,0],[.55,0],[.7,.18]]],D:[.7,[[0,0],[0,1],[.45,1],[.7,.75],[.7,.25],[.45,0],[0,0]]],E:[.65,[[.65,0],[0,0],[0,1],[.65,1]],[[0,.5],[.55,.5]]],
  G:[.7,[[.7,.82],[.55,1],[.15,1],[0,.82],[0,.18],[.15,0],[.55,0],[.7,.18],[.7,.45],[.4,.45]]],H:[.7,[[0,0],[0,1]],[[.7,0],[.7,1]],[[0,.5],[.7,.5]]],W:[.95,[[0,1],[.24,0],[.475,.78],[.71,0],[.95,1]]],I:[.12,[[.06,0],[.06,1]]],K:[.68,[[0,0],[0,1]],[[.65,1],[.02,.42]],[[.22,.6],[.68,0]]],L:[.6,[[0,1],[0,0],[.6,0]]],M:[.84,[[0,0],[0,1],[.42,.3],[.84,1],[.84,0]]],N:[.7,[[0,0],[0,1],[.7,0],[.7,1]]],
  O:[.7,[[.35,0],[.55,0],[.7,.18],[.7,.82],[.55,1],[.15,1],[0,.82],[0,.18],[.15,0],[.35,0]]],R:[.7,[[0,0],[0,1],[.5,1],[.68,.86],[.68,.62],[.5,.48],[0,.48]],[[.35,.48],[.7,0]]],S:[.68,[[.66,.84],[.52,1],[.15,1],[0,.84],[0,.66],[.15,.53],[.53,.47],[.68,.34],[.68,.16],[.53,0],[.14,0],[0,.16]]],T:[.7,[[0,1],[.7,1]],[[.35,1],[.35,0]]],V:[.7,[[0,1],[.35,0],[.7,1]]],
  6:[.68,[[.64,.86],[.5,1],[.15,1],[0,.82],[0,.16],[.15,0],[.53,0],[.68,.16],[.68,.42],[.53,.56],[.15,.56],[0,.42]]],9:[.68,[[.04,.14],[.18,0],[.53,0],[.68,.18],[.68,.84],[.53,1],[.15,1],[0,.84],[0,.58],[.15,.44],[.53,.44],[.68,.58]]],7:[.68,[[0,1],[.68,1],[.25,0]]],0:[.7,[[.35,0],[.55,0],[.7,.18],[.7,.82],[.55,1],[.15,1],[0,.82],[0,.18],[.15,0],[.35,0]]],'-':[.4,[[0,.5],[.4,.5]]],
  U:[.7,[[0,1],[0,.18],[.15,0],[.55,0],[.7,.18],[.7,1]]],P:[.7,[[0,0],[0,1],[.52,1],[.7,.86],[.7,.60],[.52,.46],[0,.46]]],B:[.7,[[0,0],[0,1],[.50,1],[.66,.88],[.66,.66],[.50,.53],[0,.53]],[[.50,.53],[.7,.38],[.7,.15],[.54,0],[0,0]]],F:[.62,[[0,0],[0,1],[.62,1]],[[0,.5],[.52,.5]]],X:[.7,[[0,0],[.7,1]],[[0,1],[.7,0]]],Y:[.7,[[0,1],[.35,.48],[.7,1]],[[.35,.48],[.35,0]]],Z:[.66,[[0,1],[.66,1],[0,0],[.66,0]]],
  1:[.34,[[0,.80],[.26,1],[.26,0]]],2:[.68,[[.02,.80],[.15,1],[.53,1],[.68,.84],[.68,.62],[0,0],[.68,0]]],3:[.68,[[.02,.86],[.16,1],[.52,1],[.66,.86],[.66,.66],[.50,.53],[.24,.53]],[[.50,.53],[.68,.38],[.68,.15],[.53,0],[.15,0],[0,.15]]],4:[.7,[[.54,0],[.54,1],[0,.28],[.7,.28]]],5:[.68,[[.62,1],[.06,1],[.03,.56],[.52,.58],[.68,.42],[.68,.16],[.52,0],[.14,0],[0,.14]]],8:[.68,[[.34,.53],[.14,.53],[.03,.66],[.03,.88],[.16,1],[.52,1],[.65,.88],[.65,.66],[.54,.53],[.34,.53]],[[.14,.53],[0,.38],[0,.14],[.15,0],[.53,0],[.68,.14],[.68,.38],[.54,.53]]],'/':[.44,[[0,-.05],[.44,1.05]]]}
// Raised letters. su(x,y) gives {p,n} for a point of the line of writing (x from its middle).
function scritta(mesh,testo,h,su,m,{t=.0022,peso=.085,passo=.26,flip=false,faccia}={}){
  const w=[...testo].map(c=>c===' '?.4:LETTERE[c][0]),tot=w.reduce((a,b)=>a+b+passo,-passo);let x=-tot/2
  const k=peso*h,prof=[[-.001,-k],[t*.75,-k],[t,-k*.72],[t,k*.72],[t*.75,k],[-.001,k]]
  ;[...testo].forEach((c,i)=>{if(c!==' ')for(const s of LETTERE[c].slice(1)){const path=s.map(([u,v])=>su((x+u)*h,(v-.5)*h)).filter(Boolean);if(path.length>1)faccia==null?sweep(mesh,path,prof,m,{flip}):[[prof.slice(0,3),m],[prof.slice(2,4),faccia],[prof.slice(3),m]].forEach(([q,k])=>sweep(mesh,path,q,k,{flip}))}x+=w[i]+passo}) // (faccia: another finish on the flat top. Chrome alone is black in a dark wood)
}
// A cup turned round an axis along the car: rows [r, d], d outwards; n 2 round, more is squarer.
function calice(mesh,[x,y,z],rows,m,{dir=-1,seg=32,sx=1,sy=1,n=2,buio,piega=0}={}){
  telo(mesh,seg,rows.length-1,(u,v)=>{const q=2*PI*u+(n>2?.19*sin(8*PI*u):0),c=cos(q),s=sin(q),e=n===2?1:pow(pow(abs(c),n)+pow(abs(s),n),-1/n),[r,d]=rows[round(v*(rows.length-1))];return [x+r*sx*c*e,y+r*sy*s*e,z+dir*d+piega*r*sx*c*e]},typeof m==='function'?(u,v)=>m(floor(v*(rows.length-1)),u):m,{chiusa:true,verso:[0,0,dir],buio})
}
// A projector: black rim, bright bowl, ball of glass.
function proiettore(mesh,c,r,{lite,dir=-1,n=2,sx=1,sy=1,piega=0,m=5,palla=1}={}){
  const seg=lite?18:36
  calice(mesh,c,[[r*1.12,-.004],[r*1.10,.004],[r*1.03,.006],[r,.004]],2,{dir,seg,n,sx,sy,piega})
  calice(mesh,c,[[r,.004],[r*.9,-.008],[r*.74,-.017],[r*.60,-.021]],m,{dir,seg,n,sx,sy,piega})
  const g=[];for(let k=0;k<=(lite?3:6);k++){const a=PI/2*k/(lite?3:6);g.push([r*.60*cos(a),-.021+r*.34*sin(a)])}
  calice(mesh,c,g,palla,{dir,seg,n,sx,sy,piega})
}
// A net of six-sided cells over an opening: sd its field, su the probe, passo the width of a cell.
function rete(mesh,sd,su,[x0,x1,y0,y1],passo,{o=-.05,m=2,t=.0028,alto=.006,dir=-1}={}){
  const dx=passo,dy=passo*.866,R=passo/sqrt(3)
  const barra=(a,b)=>{const f=(q)=>sd(q[0],q[1])<.004;if(!f(a)&&!f(b))return;const p=[a,b].map(([x,y])=>alza(su(x,y),0));if(!p[0]||!p[1])return;const P=p.map(h=>({p:[h.p[0],h.p[1],h.p[2]+o*dir],n:[0,0,dir]}));sweep(mesh,P,[[-.006,-t],[0,-t],[.0015,0],[0,t],[-.006,t]],m)}
  for(let j=0,y=y0;y<=y1;y+=dy,j++)for(let x=x0+(j%2)*dx/2;x<=x1;x+=dx){
    const top=[x,y+R],tl=[x-dx/2,y+R/2],tr=[x+dx/2,y+R/2],bl=[x-dx/2,y-R/2];barra(top,tl);barra(top,tr);barra(tl,bl)}
}
// Smooth closed outline through corner points (three rounds of corner cutting).
const morbido=(pts,g=3,k=.25)=>{for(let i=0;i<g;i++)pts=pts.flatMap((a,j)=>{const b=pts[(j+1)%pts.length];return [[mix(a[0],b[0],k),mix(a[1],b[1],k)],[mix(a[0],b[0],1-k),mix(a[1],b[1],1-k)]]});return pts}
// Mirrored outline: the right half given from the middle outwards and back.
// Corners rounded by r (a curve from edge to edge), straight sides stay straight.
const tondi=(pts,r,n=5)=>pts.flatMap((b,i)=>{
  const N=pts.length,a=pts[(i+N-1)%N],c=pts[(i+1)%N],u=[a[0]-b[0],a[1]-b[1]],v=[c[0]-b[0],c[1]-b[1]],lu=hypot(...u)||1,lv=hypot(...v)||1,q=Math.acos(max(-1,min(1,(u[0]*v[0]+u[1]*v[1])/lu/lv))),t=min(r/max(.05,tan(q/2)),lu*.48,lv*.48)
  if(q>3.05)return [b];const p=[b[0]+u[0]/lu*t,b[1]+u[1]/lu*t],s=[b[0]+v[0]/lv*t,b[1]+v[1]/lv*t]
  return Array.from({length:n+1},(_,k)=>{const w=k/n,e=1-w;return [e*e*p[0]+2*e*w*b[0]+w*w*s[0],e*e*p[1]+2*e*w*b[1]+w*w*s[1]]})})
// The strip between bonnet and windscreen: from the line zr(x) back under the glass, a little lower, black.
const calata=(lin,tub,zr,xw,zl,{h=.006,m=3}={})=>lin(tub,{sd:p=>rmax(.012,(zr(p[0])-p[2])*.95,p[0]-xw,p[2]-zl),zona:p=>p[1]>.78&&p[2]<-.38&&p[2]>-1.35,livelli:[{d:.0022,h:0,s:0},{d:.0006,h:-.0012},{d:0,h:-h},{d:-.004,h:-h}],bande:[{},{},{m:3,buio:.35},{m,buio:.7},{m}]})
const doppio=pts=>[...pts,...[...pts].reverse().filter(p=>abs(p[0])>1e-6).map(([x,y])=>[-x,y])]
const t2=(Q,x,z)=>Q.sopra(x,z)?.p[1]??1.38
// An air scoop on a sheet: dark mouth in front, falling back into the panel. su(x,z): height of the sheet.
function presa(mesh,su,{x0,z0,z1,h,m=0,lite}){
  const nu=lite?16:28,nv=lite?10:18,f=(u,v)=>{const x=mix(-x0,x0,u)*mix(1,.82,v*v),e=pow(max(0,1-pow(abs(2*u-1),3.4)),1/2.2),z=mix(z0,z1,v)+.05*(1-v)*pow(abs(2*u-1),2.5);return [x,su(x,z)-.003+h*e*smoothstep(1.04,.28,v)*(1-.10*pow(1-v,6)),z]}
  telo(mesh,nu,nv,f,m,{verso:[0,1,0]})
  // lip turned in, mouth
  telo(mesh,nu,3,(u,v)=>{const a=f(u,0),k=round(v*3),b=su(a[0],a[2])-.003,H=a[1]-b;return [a[0]*[1,.995,.985,.98][k],b+H*[1,.985,.93,.90][k],a[2]+[0,-.0035,-.002,.03][k]]},m,{verso:[0,-.2,-1]})
  telo(mesh,nu,3,(u,v)=>{const a=f(u,0),b=su(a[0],a[2])-.003,H=(a[1]-b)*.90;return [a[0]*.98,b+H*(1-v),a[2]+.03+.03*v]},19,{verso:[0,0,-1],buio:.3})
}
// Half width of the rails (A pillar, edge of the roof, C pillar) seen from above.
function guide(c){
  const [nf,nc,ns]=c.nn,iA=nf+(nc>>1),iC=nf+nc+ns+(nc>>1),L=[]
  const push=(p,q,n)=>{for(let k=0;k<=n;k++)L.push([mix(p[2],q[2],k/n),mix(p[0],q[0],k/n)])}
  push(c.base[iA],c.gronda[iA],8);for(let i=iA+1;i<iC;i++)L.push([c.gronda[i][2],c.gronda[i][0]]);push(c.gronda[iC],c.base[iC],8)
  L.sort((a,b)=>a[0]-b[0])
  const f=z=>{if(z<=L[0][0])return L[0][1]+(L[0][0]-z)*(L[0][1]-L[3][1])/(L[3][0]-L[0][0]);const e=L.length-1;if(z>=L[e][0])return L[e][1]-(z-L[e][0])*(L[e-3][1]-L[e][1])/(L[e][0]-L[e-3][0]);let k=1;while(L[k][0]<z)k++;const [a,b]=[L[k-1],L[k]];return mix(a[1],b[1],(z-a[0])/(b[0]-a[0]||1))}
  return z=>{let v=0,w=0;for(let k=-6;k<=6;k++){const g=Math.exp(-k*k/9);v+=g*f(z+k*.032);w+=g}return v/w}
}
// A closed bead along points of an outline on a sheet: chrome frames.
function cornice(mesh,probe,pts,prof,m,{o=0,sposta=[0,0,0]}={}){
  const path=pts.map(([x,y])=>{const h=probe(x,y);return h&&{p:[h.p[0]+h.n[0]*o+sposta[0],h.p[1]+h.n[1]*o+sposta[1],h.p[2]+h.n[2]*o+sposta[2]],n:h.n}}).filter(Boolean)
  if(path.length>5)sweep(mesh,path,prof,m,{closed:true})
}
// For the next cars (tools/carrozze-4.mjs).
export {liscia,breve,calotta,telo,tondino,listello,tratto,alza,due,targa,vani,disco,labbro,sensori,taglia,vetrata,archi,specchio,tergi,scarico,forme,lamiere,tornio,gomma,razze,mozzo,dadi,finito,scritta,calice,proiettore,rete,morbido,tondi,calata,doppio,presa,guide,segno,cornice,senza,sweep,t2}
