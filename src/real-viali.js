// Drives and lanes: strips laid on the ground in short sections, crowned a
// little, with ragged edges, their mouths flared square onto the road they
// join, no wider in a village than the opening in the kerb (cordoli.js).
// Mailboxes.
//
// The strips carry their edge for the shader (platz.js, codes GRAVEL and
// TAR with the paint flag): U.x is the distance to the nearer edge, U.y runs
// along, info.z is the half width in 5 cm steps, info.y the way to the edge of
// the pavement they run onto (stendi).
import {real,roadPoint,heading,terrainHeight,apron,PAVE,SPAN,ranges,towns,bridges,mix,smooth} from './route.js'
import {nearestD,groundAt} from './real-buildings.js'
import {C,L} from './real-casa.js'
import {posa,posato,lastrico,corso} from './lastrico.js'
import {pali} from './luoghi-dati.js'
import {signAt} from './sign-sites.js'
import {lite} from './leggero.js'

const caso=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)}
const P0={x:0,y:0,z:0}
// the route seen from a point: how far along, how far out (signed)
export function presso(x,z){
  let d=nearestD(x,z).d
  for(let i=0;i<3;i++){const p=roadPoint(d,0,0),a=heading(d);d+=(x-p.x)*Math.sin(a)-(z-p.z)*Math.cos(a)}
  const p=roadPoint(d,0,0),ox=p.x,oz=p.z,q=roadPoint(d,1,0),l=(x-ox)*(q.x-ox)+(z-oz)*(q.z-oz)
  return {d,l,dist:Math.abs(l)}
}
// metres from a point to the white edge line (past the road's ends: to the end)
export function bordo(x,z){
  const n=nearestD(x,z).dist;if(n>PAVE+22)return n-PAVE-3
  const q=presso(x,z);if(q.d>=0&&q.d<=real.length)return q.dist-PAVE
  const p=roadPoint(q.d<0?0:real.length,0,0);return Math.hypot(x-p.x,z-p.z)-PAVE
}
// An aerial outline is a roof's: the porch, the eaves and the steps lie under
// it. So lower than 4 m nothing of a building comes nearer to the edge line
// than its outline does, and never nearer than 1.2 m; past six metres the
// steps may stand out. 0: the road is too far off to matter.
export function limite(f){
  if(f.limite!=null)return f.limite
  const p=f.p;let m=99,x=0,z=0,r=0;for(const q of p){x+=q[0]/p.length;z+=q[1]/p.length}for(const q of p)r=Math.max(r,Math.hypot(q[0]-x,q[1]-z))
  if(nearestD(x,z).dist-r<PAVE+14)p.forEach((a,i)=>{const b=p[(i+1)%p.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])));for(let j=0;j<n;j++)m=Math.min(m,bordo(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n))})
  return f.limite=m>11?0:Math.max(1.2,Math.min(6,m))
}
// from a point along n: how far until the edge line is nearer than lim
// (negative: how far back to stand clear). The distance to a line changes no
// faster than one walks, so every step is as long as the room that is left
function passo(x,z,nx,nz,lim,max){
  let o=0,v=bordo(x,z)-lim
  if(v<-.06){for(let i=0;i<20&&v<-.04&&o>-6;i++){o+=Math.min(-.05,v);v=bordo(x+nx*o,z+nz*o)-lim}return o}
  while(o<max){o+=Math.max(.1,v);v=bordo(x+nx*o,z+nz*o)-lim;if(v<-.06)return Math.max(0,o-.1)}
  return max
}
// the same for a stretch u0..u1 of a wall
export function avanti(F,u0,u1,lim,max=12){
  if(!lim)return max
  const n=Math.max(1,Math.ceil((u1-u0)/1.5));let r=max
  for(let i=0;i<=n;i++){const u=u0+(u1-u0)*i/n;r=Math.min(r,passo(F.ox+F.tx*u,F.oz+F.tz*u,F.nx,F.nz,lim,r))}
  return r
}
// The plan's rectangles (in the frame of its box B), every side that looks at
// the road from close by set back until `serve` metres are free in front of
// it for steps, eaves and shrubs. The side that faces the road goes first; the
// flanks are measured along what is left of them and need little room, or a
// corner that is already gone would cost the house its width as well
export function ritira(rects,B,f,serve=1.35){
  const lim=limite(f);if(!lim)return rects
  const out=rects.map(r=>({...r}))
  out.forEach((r,i)=>{
  const ca=(r.a0+r.a1)/2,cb=(r.b0+r.b1)/2,cx=B.x+ca*B.c-cb*B.s,cz=B.z+ca*B.s+cb*B.c,rp=roadPoint(presso(cx,cz).d,0,0),rx=rp.x-cx,rz=rp.z-cz,rl=Math.hypot(rx,rz)||1
  const lati=[['a1',1],['a0',-1],['b1',1],['b0',-1]].map(([k,s])=>[k,s,((k[0]==='a'?B.c:-B.s)*rx+(k[0]==='a'?B.s:B.c)*rz)*s/rl]).sort((a,b)=>b[2]-a[2]),pieno=serve
  for(const [k,s,vista] of lati){
    if(vista<-.6)continue
    const lungo=k[0]==='a',n0=lungo?r.b0:r.a0,n1=lungo?r.b1:r.a1,m=Math.max(1,Math.ceil((n1-n0)/1.5)),serve=vista>.45?pieno:Math.min(pieno,.6);let v=serve
    for(let j=0;j<=m;j++){const t=n0+(n1-n0)*j/m,a=lungo?r[k]:t,b=lungo?t:r[k],a1=lungo?a+s*.4:a,b1=lungo?b:b+s*.4
      if(rects.some((q,h)=>h!==i&&a1>q.a0-.05&&a1<q.a1+.05&&b1>q.b0-.05&&b1<q.b1+.05))continue // another wing stands there
      v=Math.min(v,passo(B.x+a*B.c-b*B.s,B.z+a*B.s+b*B.c,(lungo?B.c:-B.s)*s,(lungo?B.s:B.c)*s,lim,serve))}
    if(v<serve-.05)r[k]-=s*Math.min(serve-v,(lungo?r.a1-r.a0:r.b1-r.b0)*.45)
  }})
  const v=out.filter(r=>r.a1-r.a0>1.2&&r.b1-r.b0>1.2);return v.length?v:out
}
// the mapped side street nearest to a point: foot, direction, half width
const vie=()=>real.stubs?.filter(s=>s.kind!=='service'&&s.kind!=='track')||[]
function piede(x,z){
  let b=null
  for(const s of vie())for(let i=1;i<s.pts.length;i++){
    const p=s.pts[i-1],q=s.pts[i],ex=q[0]-p[0],ez=q[2]-p[2],m=ex*ex+ez*ez;if(m<.01)continue
    const t=Math.max(0,Math.min(1,((x-p[0])*ex+(z-p[2])*ez)/m)),fx=p[0]+ex*t,fz=p[2]+ez*t,e=Math.hypot(x-fx,z-fz)
    if(!b||e<b.dist){const h=Math.sqrt(m);b={x:fx,z:fz,dist:e,tx:ex/h,tz:ez/h,hw:s.w/2}}}
  return b
}
const cordolo=d=>ranges(d,towns)&&!ranges(d,bridges)
// The mouth, from lateral la (where the strip arrives, half width w) to the
// edge of the pavement: sections {a,b} of ready points, left and right.
// k: how far the strip slides along the road per metre outwards, or the station of its middle as a function of l
// It ends at the edge line, on the crown of the road, where the shader draws one
// joint; of a gravel drive (ghiaia) loose stones lie a step further in.
const quota=l=>-.00117*Math.min(4.585,l/SPAN)**2
function bocca(d,s,la,w,largo,k,ghiaia){
  const out=[];if(cordolo(d))largo=Math.min(largo,w>2?1.4:.6)
  for(const l of [la,PAVE+1.9,PAVE+1.2,PAVE+.65,PAVE+.25,...(lite?[PAVE-.12]:ghiaia?[PAVE-.3*SPAN,PAVE-1.4]:[PAVE-.3*SPAN])]){if(l>la+.01)continue
    const f=(la-l)/Math.max(.5,la-PAVE),h=w+largo*f*f,at=dv=>{
      const D=(k.call?k(l):d+(l-la)*k)+dv,p=roadPoint(D,s*l,0),x=p.x,y=p.y,z=p.z,g=terrainHeight(D,s*l)
      return [x,l<4.585*SPAN?y+quota(l)+.005:g+.06,z]}
    const q={a:at(-h),m:at(0),b:at(h),h,r:l-PAVE}
    // A wide mouth is a straight line over a road that rises and falls: where it would stand above the road between its three points it is let in.
    if(l<4.585*SPAN&&h>2){let su=0;for(const e of [-1,1])for(const t of [.25,.5,.75])su=Math.max(su,q.m[1]+((e<0?q.a:q.b)[1]-q.m[1])*t-at(e*h*t)[1]);if(su>.003)for(const e of ['a','m','b'])q[e][1]-=su}
    out.push(q)}
  // no plant of the survey stays standing in it (landscape.js)
  posa([...out.map(q=>q.a),...out.map(q=>q.b).reverse()].map(p=>[p[0],p[2]]))
  return out
}
// An edge that lies on the pavement of another lane, mouth or lot is none: no
// grass comes up there. A point a third of a metre beyond it tells.
const altrui=(q,m)=>{const x=q[0]-m[0],z=q[2]-m[2],l=Math.hypot(x,z)||1,X=q[0]+x/l*.35,Z=q[2]+z/l*.35;return posato(X,Z)||presso(X,Z).dist>PAVE+8&&lastrico(X,Z)?4:0}
// lay the sections: {a,m,b} left edge, middle, right edge, h half width, r metres to the edge of the pavement it runs onto
const lungi=q=>q.r==null?255:Math.max(2,Math.min(254,Math.round((q.r+1.6)*40)))
const mezza=(q,f)=>Math.min(254,Math.round((q.h+f)*20)) // half width in 5 cm steps; the middle of the strip carries exactly this (yellow line)
function stendi(cell,S,secs){
  const o=secs.map(q=>[altrui(q.a,q.m),altrui(q.b,q.m)])
  let u=0
  for(let i=1;i<secs.length;i++){
    const p=secs[i-1],q=secs[i],m=Math.hypot(q.m[0]-p.m[0],q.m[2]-p.m[2]);if(m<.02)continue
    const G=cell(p.m[0],p.m[2])
    for(const [e,v,w] of [[0,p.a,q.a],[1,p.b,q.b]]){const f=o[i-1][e],g=o[i][e],n=G.count,a=mezza(p,f),b=mezza(q,g);G.face([v,p.m,q.m,w],[f,u,a/20,u,b/20,u+m,g,u+m],S,[0,1,0],1,Math.max(a,b))
      if(G.count===n+4){const I=G.info;I[n*4+1]=I[n*4+5]=lungi(p);I[n*4+9]=I[n*4+13]=lungi(q);I[n*4+2]=I[n*4+6]=a;I[n*4+10]=I[n*4+14]=b}}
    u+=m}
}
// One even run of heights over the sections. The mouth lies on the survey, the street on the ground as it is drawn: where they
// met stood a step of 4 cm, and from a car's height that looks like a bend in the yellow line. The ends on the road stay, and
// nothing goes lower than a finger over the ground.
function liscia(secs){
  const n=secs.length,s=[0],fermo=q=>q.r<.3;for(let i=1;i<n;i++)s[i]=s[i-1]+Math.hypot(secs[i].m[0]-secs[i-1].m[0],secs[i].m[2]-secs[i-1].m[2])
  for(const [e,giu,su] of [['a',.01,.012],['b',.01,.012],['m',.03,1]]){
    const y=secs.map(q=>q[e][1]),lo=y.map((v,i)=>v-(secs[i].r<2?.035:giu)) // (a gentle lip at the road)
    const hi=y.map(v=>v+su) // (the edges hardly rise: beside them lie walks and forecourts)
    for(let k=0;k<16;k++){let p=y[0];for(let i=1;i<n-1;i++){const v=y[i],u=s[i+1]-s[i-1];if(!fermo(secs[i])&&u>.01)y[i]=Math.min(hi[i],Math.max(lo[i],(v+(p*(s[i+1]-s[i])+y[i+1]*(s[i]-s[i-1]))/u)/2));p=v}}
    for(let i=1;i<n-1;i++)if(!fermo(secs[i]))secs[i][e][1]=e==='m'?Math.max(y[i],(secs[i].a[1]+secs[i].b[1])/2+.012):y[i]}
  return copri(secs)
}
// Between two sections, and between the middle and an edge, the ground can stand higher than at them: there it came through the
// asphalt as a round island of grass. The corners round such a place are lifted until it is covered, as far as one sees it from the road.
function copri(secs){
  const vicino=secs.map(q=>presso(q.m[0],q.m[2]).dist<75)
  for(let giro=0;giro<3;giro++){
    let ancora=false
    for(let i=1;i<secs.length;i++){
      const p=secs[i-1],q=secs[i];if(!vicino[i]||q.r<.3||p.r<.3)continue
      for(const e of ['a','b'])for(const t of [.12,.5,.88])for(const w of [.06,.36,.68,.97]){
        const c=[(1-t)*(1-w),(1-t)*w,t*(1-w),t*w],P=[p[e],p.m,q[e],q.m];let x=0,y=0,z=0;for(let k=0;k<4;k++){x+=c[k]*P[k][0];y+=c[k]*P[k][1];z+=c[k]*P[k][2]}
        const g=groundAt(x,z),manca=g==null?0:g+.012-y;if(manca<.002)continue
        const u=Math.min(.5,manca)/(c[0]*c[0]+c[1]*c[1]+c[2]*c[2]+c[3]*c[3]);for(let k=0;k<4;k++)P[k][1]+=u*c[k];ancora=true}
    }
    if(!ancora)break
  }
  return secs
}
// Where a street turns sharper than it is wide, or comes into its mouth at a slant, two sections cross on the inner side: there the asphalt
// lay folded over itself, up to 13 cm high, and stuck out into the grass as a hard corner. That edge now waits until the middle is past.
// (from each mouth outwards, for the mouth stays as it is)
function spiana(secs,testa,coda){
  // (and where a section lies on the first one of the mouth it goes: two heights at one place were a step across the lane)
  const doppia=(i,j)=>Math.hypot(secs[i].m[0]-secs[j].m[0],secs[i].m[2]-secs[j].m[2])<.4
  while(testa&&secs.length-coda-testa>1&&doppia(testa-1,testa))secs.splice(testa,1)
  while(coda&&secs.length-coda-testa>1&&doppia(secs.length-coda,secs.length-coda-1))secs.splice(secs.length-coda-1,1)
  const passa=(i,j)=>{const p=secs[i],q=secs[j],v=secs[2*j-i]||q,x=v.m[0]-p.m[0],z=v.m[2]-p.m[2],m=Math.hypot(x,z)
    for(const e of ['a','b'])if((q[e][0]-p[e][0])*x+(q[e][2]-p[e][2])*z<.02*m)q[e]=p[e]} // (one and the same point: it has one height)
  const n=secs.length,meta=testa&&coda?(testa+n-coda)>>1:testa?n:0
  for(let i=Math.max(1,testa);i<meta;i++)passa(i-1,i)
  for(let i=Math.min(n-2,n-1-coda);i>=meta;i--)passa(i+1,i)
  return secs}
const suolo=(x,z,h)=>{const g=groundAt(x,z);return g==null?null:[x,g+h,z]}
// one section across the direction t, its edges uneven by up to e
function sezione(x,z,tx,tz,h,e,seed){
  const l=h+e*(caso(seed,1)-.5),r=h+e*(caso(seed,2)-.5),a=suolo(x+tz*l,z-tx*l,.045),b=suolo(x-tz*r,z+tx*r,.045),m=suolo(x,z,.08)
  if(!a||!b||!m)return null
  m[1]=Math.max(m[1],(a[1]+b[1])/2+.02);return {a,b,m,h}
}
// A drive from s along n (the way out of the garage) to the street in one
// gentle bend. o: {route, seed, hw, S, cell, urta(x,z): is something there}.
// Returns {linea, fine (where it meets the verge), dir (towards the road)}.
export function viale(s,n,o){
  const hw=o.hw||1.5
  let M,N,end=null,d=0,side=1
  if(o.route){
    const e=presso(s[0],s[1]);d=e.d;side=Math.sign(e.l)||1
    // the mouth is laid beside the poles and signs of the verge, not round them
    if(o.scarto==null){
      const b=hw+(o.largo??1.35)+.3,urto=q=>{for(let k=-6;k<=6;k+=2){const t=2*Math.round(q/2)+k;if(Math.abs(t-q)<b&&signAt(t)?.side===side)return true}return pali().some(v=>v.line.some(p=>p.l*side>0&&Math.abs(p.d-q)<b&&Math.abs(p.l)<e.dist))}
      for(const k of [0,.8,-.8,1.6,-1.6,2.4,-2.4,3.2,-3.2,4,-4,4.8,-4.8])if(!urto(d+k)){const v=viale(s,n,{...o,scarto:k});if(v)return v}
      return viale(s,n,{...o,scarto:0})
    }
    d+=o.scarto
    if(d<4||d>real.length-4||e.dist<PAVE+2.2)return null
    const la=Math.min(PAVE+2.6,e.dist-.8),p=roadPoint(d,side*la,0),mx=p.x,mz=p.z,q=roadPoint(d,side*(la+1),0)
    M=[mx,mz];N=[q.x-mx,q.z-mz];end=bocca(d,side,la,hw,o.largo??1.35,0,o.S.code===C.GRAVEL)
  }else{
    const e=piede(s[0],s[1]);if(!e||e.dist<e.hw+2)return null
    N=[(s[0]-e.x)/e.dist,(s[1]-e.z)/e.dist];M=[e.x+N[0]*(e.hw+1.8),e.z+N[1]*(e.hw+1.8)];end=[]
    for(const [l,h] of [[1.8,hw],[1,hw+.3],[.3,hw+.85],[-.15,hw+1.3]]){const x=e.x+N[0]*(e.hw+l),z=e.z+N[1]*(e.hw+l),q=sezione(x,z,-N[0],-N[1],h,0,1);if(!q)return null;q.r=l-.03;end.push(q)}
  }
  const dx=M[0]-s[0],dz=M[1]-s[1],len=Math.hypot(dx,dz);if(len<1.2||len>70)return null
  // a car cannot leave square to the front where the street lies to the side
  const dritto=(n[0]*dx+n[1]*dz)/len<.45,n0=dritto?[dx/len,dz/len]:n
  const prova=k=>{
    const c1=[s[0]+n0[0]*len*k,s[1]+n0[1]*len*k],c2=[M[0]+N[0]*len*k,M[1]+N[1]*len*k],m=Math.max(2,Math.ceil(len/1.3)),secs=[]
    for(let i=0;i<=m;i++){
      const t=i/m,u=1-t,B=j=>u*u*u*s[j]+3*u*u*t*c1[j]+3*u*t*t*c2[j]+t*t*t*M[j],D=j=>3*u*u*(c1[j]-s[j])+6*u*t*(c2[j]-c1[j])+3*t*t*(M[j]-c2[j])
      const x=B(0),z=B(1);let tx=D(0),tz=D(1);const h=Math.hypot(tx,tz)||1;tx/=h;tz/=h
      for(const e of [-hw,0,hw])if(i&&o.urta(x+tz*e,z-tx*e))return null
      const q=sezione(x,z,tx,tz,hw,i&&i<m?o.sfrangia??.14:0,o.seed+i*3.7);if(!q)return null
      secs.push(q)}
    return secs}
  const secs=prova(.36)||prova(.12);if(!secs)return null
  // the last section of the bend and the first of the mouth are the same line
  if(end.length>1){const a=secs[secs.length-1],b=end[0],w=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]);if(w(a.a,b.a)>w(a.a,b.b))for(const e of end){const t=e.a;e.a=e.b;e.b=t}
    secs.pop()}
  if(o.route)stendi(o.cell,o.S,liscia([...secs,...end]));else capi.push({cell:o.cell,S:o.S,secs:[...secs,...end],dir:[-N[0],-N[1]]})
  const linea=secs.map(q=>[q.m[0],q.m[1],q.m[2]]);linea.push(end[0].m)
  return {linea,dir:[-N[0],-N[1]],d,side,fine:o.route?(p=>[p.x,p.z])({...roadPoint(d,side*(PAVE+1.5),0)}):[M[0],M[1]]}
}

// A mapped lane or street: the map's line at its own heights, cut where it
// runs over the route's pavement and flared onto the edge it reaches.
// (laid by stendiVie when all of them are known)
const attesa=[],capi=[]
// the middles of the streets with a yellow line, for the tests (viali-check.mjs): no kink in it
export const gialle=[]
// the end of a walk at a side street: its last edge a, b at length l
export const capo=c=>{capi.push(c)}
export function stendiVie(){
  const vie=attesa.splice(0),Q=[]
  for(const [,,s] of vie)for(let i=1;i<s.length;i++)Q.push([s[i-1].a,s[i-1].b,s[i].b,s[i].a])
  const dentro=(q,x,z)=>{let c=false;for(let i=0,j=3;i<4;j=i++){const a=q[i],b=q[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])c=!c}return c}
  // Near a crossing a street lies as its mouth wants it, not where the map
  // has it: drives and walks are led on to its edge as drawn.
  for(const c of capi.splice(0)){
    const e=c.secs?c.secs[c.secs.length-1]:c,[dx,dz]=c.dir,vicini=Q.filter(q=>Math.abs(q[0][0]-e.a[0])<12&&Math.abs(q[0][2]-e.a[2])<12)
    const va=p=>{for(let t=0;t<3.4;t+=.1)if(vicini.some(q=>dentro(q,p[0]+dx*t,p[2]+dz*t)))return t&&t+.08;return 0}
    const ta=va(e.a),tb=va(e.b),oltre=(p,t,h)=>{const x=p[0]+dx*t,z=p[2]+dz*t;return [x,(groundAt(x,z)??p[1]-h)+h,z]},lungo=Math.max(ta,tb)>.12
    if(c.secs){
      if(lungo){const a=oltre(e.a,ta,.045),b=oltre(e.b,tb,.045),m=oltre(e.m,(ta+tb)/2,.08);m[1]=Math.max(m[1],(a[1]+b[1])/2+.02);for(const q of c.secs)if(q.r!=null)q.r+=(ta+tb)/2;c.secs.push({a,b,m,h:e.h,r:-.18})}
      stendi(c.cell,c.S,c.secs)
    }else if(lungo){
      const a=oltre(e.a,ta,.055),b=oltre(e.b,tb,.055),w=Math.hypot(e.b[0]-e.a[0],e.b[2]-e.a[2])
      c.G.face([e.a,e.b,b,a],[0,c.l,w,c.l,w,c.l+tb,0,c.l+ta],c.S,[0,1,0]);posa([e.a,e.b,b,a].map(p=>[p[0],p[2]]))}
  }
  for(const q of vie)stendi(...q)
}
// The stop bar: 18 inches of white across the lane that comes in, from its middle to a foot from the edge, five feet back
// from the edge of the road. Cut out of the sections of the mouth, so it lies on the street as that is drawn. Coming in one keeps
// right: on the right side of the road that is the edge further on.
const BIANCO={code:C.TRIM,col:[.66,.65,.6],g:-1e4,e:1e4,seed:3}
// (every bar laid: its end by the edge of the street, the way on to that edge, the way out; arredo.js sets the STOP sign beside it)
export const barre=[]
// no bar where no stop sign can stand: a corner inside another street, a wall, the gate of West Point
const senza=[['ny86',581,1],['ny218',614,-1],['ny218',6377,-1]]
function barra(cell,secs,s){
  const at=(r,u)=>{for(let i=1;i<secs.length;i++){const p=secs[i-1],q=secs[i];if(q.r>r)continue;const t=(p.r-r)/(p.r-q.r||1),h=p.h+(q.h-p.h)*t,k=Math.min(1,(u<0?h+u:u)/h),e=s>0?'b':'a',P=v=>v.m.map((m,j)=>m+(v[e][j]-m)*k),a=P(p),b=P(q);return {p:a.map((v,j)=>v+(b[j]-v)*t+(j===1?.008:0)),w:k*h}}}
  const a=at(1.98,.14),b=at(1.98,-.3),c=at(1.52,-.3),d=at(1.52,.14);if(!a||!b||!c||!d||b.w-a.w<1.2)return
  {const n=(p,q)=>{const x=p[0]-q[0],z=p[2]-q[2],m=Math.hypot(x,z)||1;return [x/m,z/m]};barre.push([(b.p[0]+c.p[0])/2,(b.p[2]+c.p[2])/2,...n(b.p,a.p),...n(b.p,c.p)])}
  const w=b.w-a.w;cell(a.p[0],a.p[2]).face([a.p,b.p,c.p,d.p],[0,0,w,0,w,.46,0,.46],BIANCO,[0,1,0])
}
const grande=s=>/primary|secondary|tertiary/.test(s.kind)
export function via(cell,s,S){
  if(!lite&&S.code===C.TAR&&grande(s)&&s.w>5.4)S={...S,col:[S.col[0],S.col[1],1]} // (has a double yellow line: platz.js)
  const hw=s.w/2,strada=s.kind!=='service'&&s.kind!=='track',e=strada?.1:.2,raggio=strada?3.4:1.7,la=PAVE+(strada?4.4:3)
  const {pts}=corso(s)
  const V=pts.map(p=>{return presso(p[0],p[2])})
  // a pull-off or a lot beside the road (piazzali.js) is pavement already: a lane ends just inside its edge
  const lotto=o=>{const w=o.d<1||o.d>real.length-1?0:apron(o.d,Math.sign(o.l));return w>1?.335*SPAN+w-.4:0},fuori=V.map(o=>o.dist>=PAVE+lotto(o)),innesto=k=>k>=0&&k<pts.length&&!fuori[k]&&lotto(V[k])>0
  // Past its two ends the road runs on straight and level, whatever the map
  // says: a lane there lies on the ground as it is drawn, and is left out
  // where that leaves only a steep bank between it and the road.
  const oltre=o=>o.d<1||o.d>real.length-1,scarto=pts.map(()=>false)
  for(let i=0;i<pts.length;i++){
    const li=k=>k<pts.length&&oltre(V[k])&&V[k].dist<=18;if(!li(i))continue
    let j=i,m=0,g=groundAt(pts[i][0],pts[i][2]);for(;li(j+1);j++){const h=groundAt(pts[j+1][0],pts[j+1][2]);if(h!=null&&g!=null)m=Math.max(m,Math.abs(h-g)/Math.max(.4,Math.hypot(pts[j+1][0]-pts[j][0],pts[j+1][2]-pts[j][2])));g=h}
    if(m>.45)scarto.fill(true,i,j+1);i=j}
  // No highway goes down a bank: where the survey shows one, a bridge carried it (US 9W over NY 218 at 9900). It ends on top,
  // or its asphalt hung down the slope like two spears.
  if(/trunk|motorway/.test(s.kind)){const g=pts.map(p=>groundAt(p[0],p[2]));for(let i=0;i<pts.length;i++){const a=Math.max(0,i-2),b=Math.min(pts.length-1,i+2);if(Math.abs((g[a]??0)-(g[b]??0))>.16*Math.hypot(pts[a][0]-pts[b][0],pts[a][2]-pts[b][2]))scarto[i]=true}}
  const lon=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]),gira=c=>{const t=c.a;c.a=c.b;c.b=t}
  // one section across the line at point i
  const taglio=i=>{
    const [x,y,z]=pts[i],o=V[i],p=pts[Math.max(0,i-1)],q=pts[Math.min(pts.length-1,i+1)],m=Math.hypot(q[0]-p[0],q[2]-p[2])||1,tx=(q[0]-p[0])/m,tz=(q[2]-p[2])/m
    // on the ground; the map's own height only where a bank or a bridge carries it
    const f=(t,r)=>{const X=x+tz*t,Z=z-tx*t,g=groundAt(X,Z);return [X,g==null?y+.1:y<g+r||oltre(o)&&o.dist<48?g+r:mix(g+r,y+.1,smooth(.8,1.8,y-g)),Z]}
    const a=f(hw+e*(caso(x,1)-.5),.045),b=f(-hw-e*(caso(z,2)-.5),.045),c=f(0,.08);c[1]=Math.max(c[1],(a[1]+b[1])/2+.02)
    return {a,b,m:c,h:hw}}
  for(let i=0;i<pts.length;){
    if(!fuori[i]||scarto[i]){i++;continue}
    let j=i;while(j+1<pts.length&&fuori[j+1]&&!scarto[j+1])j++
    // this stretch i..j lies off the pavement; which of its ends reach it?
    let a=i,b=j,A=null,B=null
    const tocca=(k,out)=>out>=0&&out<pts.length&&!fuori[out]&&!scarto[out]||V[k].dist<PAVE+2.2&&(k===0||k===pts.length-1)
    const imbocca=(k,dir)=>{// walk away from the road to where the flare begins
      if(lotto(V[k])>0||innesto(k-dir))return null
      let n=k;while(n!==(dir>0?j:i)&&V[n].dist<la)n+=dir
      if(V[n].dist<la-.6)return null
      const o=V[n],c=V[k],t=o.dist-c.dist
      // The mouth goes on the way the street comes, or line and edge would have a kink where the flare begins: along its
      // tangent in the world, for the road itself may turn just here. Where the two run almost side by side (under 17
      // degrees) that meets the road nowhere near, and the mean slope since the edge does.
      const lato=Math.sign(o.l)||1,[x0,,z0]=pts[n],P=pts[n+dir]??pts[n],Q=pts[n-dir]??pts[n],m=Math.hypot(P[0]-Q[0],P[2]-Q[2])||1,tx=(P[0]-Q[0])/m,tz=(P[2]-Q[2])/m
      let seno=1;const segue=l=>{let D=o.d;for(let i=0;i<8;i++){const c=roadPoint(D,lato*l,0),e=roadPoint(D+1,lato*l,0),v=(e.x-c.x)*tz-(e.z-c.z)*tx;seno=Math.abs(v);if(seno<.3)return NaN;D-=((c.x-x0)*tz-(c.z-z0)*tx)/v}return D}
      const K=t>.4?Math.max(-1.3,Math.min(1.3,(o.d-c.d)/t)):0,D=segue(la),bene=Math.abs(D-o.d)<12&&Math.abs(segue(PAVE-.3*SPAN)-o.d)<20&&(segue(la),true)
      const secs=bene?bocca(D,lato,la,hw/seno,raggio,segue,S.code===C.GRAVEL):bocca(o.d-(o.dist-la)*K,lato,la,hw*Math.hypot(1,K),raggio,K,S.code===C.GRAVEL)
      if(!bene)secs[0].r=Math.min(secs[0].r,2.9) // (the yellow line begins behind the bend)
      // (the bar comes last, on the final heights; unisci may have turned the sections round)
      const rif=secs[0].a,sbarra=S.code===C.TAR&&(grande(s)||/residential|unclassified/.test(s.kind)&&caso(o.d,5)>.3)&&!senza.some(([r,d,s])=>r===real.id&&s===lato&&Math.abs(d-o.d)<8)
      return {n,secs,fine:()=>{if(sbarra)barra(cell,secs,secs[0].a===rif?lato:-lato)}}}
    if(tocca(i,i-1)){A=imbocca(i,1);if(A)a=A.n}
    if(tocca(j,j+1)){B=imbocca(j,-1);if(B)b=B.n}
    if(!A&&innesto(a-1))a--
    if(!B&&innesto(b+1))b++
    const secs=[];for(let k=a;k<=b;k++)secs.push(taglio(k))
    const unisci=(v,m)=>{if(lon(v.a,m[0].a)>lon(v.a,m[0].b))m.forEach(gira);return m}
    if(secs.length){
      const testa=A?unisci(secs[0],A.secs).slice().reverse():[],coda=B?unisci(secs[secs.length-1],B.secs):[]
      const tutte=liscia(spiana([...testa,...secs,...coda],testa.length,coda.length));A?.fine();B?.fine();attesa.push([cell,S,tutte]);if(S.col[2]===1)gialle.push(tutte.map(q=>q.m))}
    i=j+1}
}

// A mailbox on its post beside the road: a barrel-topped steel box a forearm
// long, its door to the road, a red flag; sometimes a paper tube below.
export function cassetta(M,k,x,z,y,dir,seed){
  const {frame,box,at,sty}=k,F=frame(x,z,-dir[1],dir[0],dir[0],dir[1]),H=i=>caso(seed,i)
  const legno=H(1)<.7,palo=legno?sty(L.LUMBER,[.62,.52,.4],{seed:7}):sty(C.TRIM,[.07,.07,.07]),a=legno?.05:.03
  const col=[[.02,.02,.02],[.02,.02,.02],[.42,.43,.44],[.42,.43,.44],[.04,.1,.06],[.6,.59,.56],[.22,.05,.04]][Math.floor(H(2)*7)],S=sty(C.DARK,col),t=y+1.06,w=.085,h=.13;S.neve=t+h+w
  box(M,F,-a,a,-.05-a,-.05+a,y-.2,t,palo,'fblr')
  box(M,F,-a*.8,a*.8,-.26,.2,t-.06,t,palo,'fblrd')
  if(legno){const p=at(F,0,-.05,t-.42),q=at(F,0,.17,t-.06);k.beam(M,p,q,.05,palo)}
  box(M,F,-w,w,-.27,.21,t,t+h,S,'fblr')
  const N=6,arco=i=>{const g=Math.PI*i/N;return [Math.cos(g)*w,t+h+Math.sin(g)*w]}
  for(let i=0;i<N;i++){const [u0,y0]=arco(i),[u1,y1]=arco(i+1),m=Math.PI*(i+.5)/N,nu=Math.cos(m),ny=Math.sin(m)
    M.face([at(F,u0,-.27,y0),at(F,u0,.21,y0),at(F,u1,.21,y1),at(F,u1,-.27,y1)],[0,0,.48,0,.48,.05,0,.05],S,[F.tx*nu,ny,F.tz*nu])
    for(const [v,e] of [[.21,1],[-.27,-1]])M.face([at(F,0,v,t+h),at(F,u0,v,y0),at(F,u1,v,y1)],[0,0,.05,0,.05,.05],S,[F.nx*e,0,F.nz*e])}
  // the door stands a finger proud and has a pull; the flag, mostly down
  box(M,F,-w-.006,w+.006,.21,.222,t,t+h,S,'flrt');box(M,F,-.02,.02,.222,.24,t+h-.02,t+h,sty(C.DARK,[.5,.5,.5]),'fblrtd')
  const su=H(3)<.25,rosso=sty(C.TRIM,[.42,.03,.025]);su?box(M,F,w,w+.012,.05,.075,t+.05,t+.27,rosso,'fblrt'):box(M,F,w,w+.012,-.14,.075,t+.05,t+.075,rosso,'fblrtd')
  box(M,F,w,w+.012,su?.03:-.14,su?.1:-.08,su?t+.22:t+.05,su?t+.28:t+.11,rosso,'fblrtd')
  if(H(4)<.3){const T_=sty(C.TRIM,[[.05,.12,.3],[.45,.08,.05],[.55,.5,.12]][Math.floor(H(5)*3)]),b=t-.2;for(const e of [-.09,.08])box(M,F,e,e+.01,-.24,.18,b,b+.13,T_,'fblr');for(const e of [0,.13])box(M,F,-.09,.09,-.24,.18,b+e,b+e+.01,T_,'fblrtd')}
}
