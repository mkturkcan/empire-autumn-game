// Parking lots: their pavement, and where cars stand in them.
//
// A lot beside the road is a pull-off (route.js, pianta): the ground under it
// is graded level with the road and road.js lays its gravel bed. Here comes the
// blacktop on top, from the road's own edge out to the edge of the bed, where
// the shader lets it end ragged, two hands short, so that the crusher run looks
// out all around. A lot that lies apart, behind a lawn or a row of shops, is
// draped on the ground inside its mapped outline, corners rounded, its rim let
// down into the grass.
// Bays: square to the road where a lot is deep enough for a pickup and the
// boulders behind it, else along the far edge. No car stands with a wheel off
// the pavement.
import * as T from 'three'
import {real,roadPoint,heading,curve,apron,pullOffs,PAVE,SPAN} from './route.js'
import {groundAt,nearestD} from './real-buildings.js'
import {presso} from './real-viali.js'
import {C} from './real-casa.js'
import {corsie,smussa} from './corsie.js'

const E=4.585*SPAN,RIM=-.00117*4.585*4.585
const {min,max,abs,hypot,ceil,floor}=Math
const caso=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-floor(s)}
// height of the drawn road and its apron over the road's plane, out at |l|
const quota=l=>l<E?-.00117*(l/SPAN)**2:RIM-.01*(l-E)
const manto=(p,x)=>({code:C.TAR,col:[0,0,0].fill(.5+.2*caso(x,3)),paint:1,g:-1e4,e:1e4,seed:0,ghiaia:/gravel|dirt|unpaved|ground|compacted/.test(p.surface||'')})
export const LOTTO=255 // info.z of a lot's faces: the shader's ragged edge

// ---- lots beside the road
function striscia(cell,p){
  const {side:s,d0,d1}=p.striscia,S=manto(p,d0);if(S.ghiaia)return
  const V=new T.Vector3(),rows=[0,.3,.7,1.3,2.4,4];while(rows[rows.length-1]<p.striscia.deep+1)rows.push(rows[rows.length-1]+2.2)
  let a=null
  for(let d=d0;d<=d1;d++){
    const w=apron(d,s),L=E+w,k=1/hypot(1,(apron(d+.5,s)-apron(d-.5,s)))
    const b=rows.map(e=>{const l=max(PAVE-.1,L-e);roadPoint(d,s*l,quota(l)+(l<E?.004:e<.1?.003:.013),V);return {p:[V.x,V.y,V.z],e:min(9,(L-l)*k),l}})
    if(a)for(let i=1;i<b.length;i++){
      const P=[a[i-1],b[i-1],b[i],a[i]];if(P[0].l-P[3].l<.01&&P[1].l-P[2].l<.01)break
      const G=cell(P[0].p[0],P[0].p[2])
      // a triangle where one of the sections is narrower
      const Q=P[0].l-P[3].l<.01?[P[0],P[1],P[2]]:P[1].l-P[2].l<.01?[P[0],P[1],P[3]]:P
      const d_=q=>q===P[0]||q===P[3]?d-1:d
      G.face(Q.map(q=>q.p),Q.flatMap(q=>[q.e,d_(q)]),S,[0,1,0],1,LOTTO)}
    a=b
  }
}

// ---- lots that lie apart, and parking lanes in the villages
export const LATO=PAVE+.89-1.03 // the middle of a car beside the kerb of such a lane: its tyres 14 to 22 cm from it
// how far the kerb stands back at d: 0 not at all .. 1 the width of the lane
export const rientro=(d,s)=>{let m=0;for(const b of corsie())if(b.side===s)m=max(m,min(1,(min(d-b.d0,b.d1-d)+.5)/2.5));return m}
// signed distance to an outline, positive inside
const bordo=R=>(x,z)=>{let c=false,m=1e18;for(let i=0,j=R.length-1;i<R.length;j=i++){const a=R[j],b=R[i],ex=b[0]-a[0],ez=b[1]-a[1]
  if(a[1]>z!==b[1]>z&&x<ex*(z-a[1])/ez+a[0])c=!c
  const t=max(0,min(1,((x-a[0])*ex+(z-a[1])*ez)/(ex*ex+ez*ez||1)));m=min(m,(x-a[0]-ex*t)**2+(z-a[1]-ez*t)**2)}return c?Math.sqrt(m):-Math.sqrt(m)}
// the part of a polygon where a*x+b*z<=c
const taglia=(P,a,b,c)=>{const o=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],u=a*p[0]+b*p[1]-c,v=a*q[0]+b*q[1]-c;if(u<=0)o.push(p);if(u<0&&v>0||u>0&&v<0){const t=u/(u-v);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}return o}
function campo(cell,p){
  const S=manto(p,p.p[0][0]);if(S.ghiaia){S.code=C.GRAVEL;S.col=[.62,.6,.57]}
  let R=smussa(p.p.map(q=>[q[0],q[2]]),2.6);const V_=R.map(q=>presso(q[0],q[1])),vicino=min(...V_.map(q=>q.dist))
  // bays mapped on a village street: a parking lane, its kerb set back into the
  // paved strip (cordoli.js); as far as the verge is no higher than the road
  corsie();if(p.baia)return // (corsie.js)
  // cut off where the outline runs over the road
  if(vicino<PAVE+.1){const q=V_.reduce((a,b)=>b.dist<a.dist?b:a),h=heading(q.d),s=Math.sign(V_.reduce((a,b)=>a+b.l,0)),n=[s*Math.cos(h),s*Math.sin(h)],o=roadPoint(q.d,0,0);R=taglia(R,-n[0],-n[1],-(n[0]*o.x+n[1]*o.z+PAVE-.08));if(R.length<3)return}
  const e=bordo(R),st=2
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const q of R){x0=min(x0,q[0]);x1=max(x1,q[0]);z0=min(z0,q[1]);z1=max(z1,q[1])}
  if((x1-x0)*(z1-z0)>4e4)return
  const H=new Map(),suolo=(x,z)=>{const k=(Math.round((x-x0)*8)+512)*65536+Math.round((z-z0)*8)+512;if(!H.has(k))H.set(k,groundAt(x,z));return H.get(k)}
  // over the ground: nothing at the rim, a course of blacktop a metre in
  const alto=q=>{
    if(vicino<PAVE+.1){const o=presso(q[0],q[1]);if(o.dist<PAVE+.02)return roadPoint(o.d,o.l,quota(o.dist)+.008).y}
    const g=suolo(q[0],q[1]);return g==null?null:g+.012+.07*min(1,max(0,q[2])/1.1)}
  for(let x=x0;x<x1;x+=st){
    const col=taglia(taglia(R,1,0,x+st),-1,0,-x);if(col.length<3)continue
    for(let z=z0;z<z1;z+=st){
      let D=taglia(taglia(col,0,1,z+st),0,-1,-z);if(D.length<3)continue
      // finer along the rim, where the height falls
      const rim=e(x+st/2,z+st/2)<2.6,parts=rim?[[0,0],[1,0],[0,1],[1,1]].map(([i,j])=>{const h=st/2,X=x+i*h,Z=z+j*h;return taglia(taglia(taglia(taglia(D,1,0,X+h),-1,0,-X),0,1,Z+h),0,-1,-Z)}):[D]
      for(const P of parts){
        if(P.length<3)continue
        const V=P.map(q=>{const v=[q[0],q[1],e(q[0],q[1])];v.push(alto(v));return v});if(V.some(v=>v[3]==null))continue
        const hi=max(...V.map(v=>v[3])),lo=min(...V.map(v=>v[3]));if(hi-lo>(rim?.55:.9))continue
        const G=cell(V[0][0],V[0][1]),f=t=>G.face(t.map(v=>[v[0],v[3],v[1]]),t.flatMap(v=>[min(9,max(0,v[2])),v[1]]),S,[0,1,0],1,LOTTO)
        if(V.length<5)f(V);else for(const t of T.ShapeUtils.triangulateShape(P.map(q=>new T.Vector2(q[0],q[1])),[]))f(t.map(i=>V[i]))
      }}}
  p.campo={R,e,alto:(x,z)=>alto([x,z,e(x,z)])}
}
export function* piazzali(cell){for(const p of real.pads||[]){if(!(p.p?.length>2))continue;yield;p.striscia?striscia(cell,p):campo(cell,p)}}

// ---- bays: half a pickup with a hand's room, half its width with its mirrors
const LUNGO=2.8,LARGO=1
// along a pull-off or a lot beside the road, metres d0..d1 on side s
function bordoStrada(s,d0,d1,add){
  const dentro=(d,l)=>l>E+.2&&l<E+apron(d,s)-.2
  const sta=(d,l,sq)=>{const k=1-curve(d)*s*l;for(const u of [-1,-.5,0,.5,1])for(const v of [-1,1])if(!dentro(d+(sq?v*LARGO:u*LUNGO)/k,l+(sq?u*LUNGO:v*LARGO)))return false;return true}
  // boulders (bay-stones.js) or wheel stops (road.js) stand along a surveyed bay
  const sassi=d=>pullOffs.some(q=>q.side===s&&d>q.d0-2&&d<q.d1+3)?1.2:.35
  const largo=(d,r)=>min(apron(d-r,s),apron(d,s),apron(d+r,s))
  // the places across the lot at metre d, from the far edge in
  const traverso=d=>{const m=max(sassi(d-1),sassi(d+1)),w=largo(d,1.1),o=[];for(let l=E+w-m-LUNGO;l-LUNGO>E+.6;l-=2*LUNGO+6.4)if(sta(d,l,1))o.push(l);return o}
  for(let e=d0,fila=0;e<d1;){
    // square to the road only in a row of three or more
    const t=traverso(e+1.45);if(t.length&&(fila||traverso(e+4.35).length&&traverso(e+7.25).length)){for(const l of t)add(e+1.45,s*l,s*Math.PI/2);fila=1;e+=2.9;continue}
    fila=0
    const d=e+3.4,m=max(sassi(d-3),sassi(d),sassi(d+3)),w=largo(d,LUNGO)
    const l=E+w-m-LARGO;if(w>2*LARGO+m+.4&&sta(d,l,0)){add(d,s*l,null);e+=6.8;continue}
    e+=.8
  }
}
// {x,y,z,yaw|null: along the road,d,busy}
export function stalli(){
  const out=[],V=new T.Vector3(),calma=real?.id==='ny218'?.45:.65
  const strada=(s,d0,d1,busy)=>bordoStrada(s,d0,d1,(d,l,sq)=>{roadPoint(d,l,quota(abs(l))+.01,V);out.push({x:V.x,y:V.y,z:V.z,d,l,busy,yaw:sq==null?null:heading(d)+sq,fila:1})})
  const fatti=[]
  for(const p of real.pads||[])if(p.striscia){const {side,d0,d1}=p.striscia;fatti.push([side,d0,d1]);if(!p.sosta)strada(side,d0,d1,calma)} // (banco.js parks its own customers)
  for(const q of pullOffs)if(!fatti.some(([s,a,b])=>s===q.side&&q.d1>a&&q.d0<b))strada(q.side,q.d0-11,q.d1+11,/overlook|trailhead/.test(q.type||'')?.75:.55)
  for(const p of real.pads||[]){
    if(!p.campo)continue // (cordoli.js, which knows the drives, fills the lanes along a village kerb)
    const R=p.campo?.R||p.p.map(q=>[q[0],q[2]]),e=p.campo?.e||bordo(R)
    let b=null;for(let i=0;i<R.length;i++){const a=R[i],c=R[(i+1)%R.length],l=hypot(c[0]-a[0],c[1]-a[1]);if(!b||l>b.l)b={l,tx:(c[0]-a[0])/l,tz:(c[1]-a[1])/l}}
    const {tx,tz}=b,nx=-tz,nz=tx;let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9
    for(const q of R){const u=q[0]*tx+q[1]*tz,v=q[0]*nx+q[1]*nz;u0=min(u0,u);u1=max(u1,u);v0=min(v0,v);v1=max(v1,v)}
    const y=(x,z)=>{const n=presso(x,z);return n.dist<PAVE+.3?roadPoint(n.d,n.l,quota(n.dist)+.004,V).y:p.campo?.alto(x,z)??groundAt(x,z)}
    const sta=(x,z,ax,az,m)=>{for(const u of [-1,-.5,0,.5,1])for(const v of [-1,1])if(e(x+ax*u*LUNGO-az*v*LARGO,z+az*u*LUNGO+ax*v*LARGO)<m)return false;return true}
    // (none on a slope of more than one in eleven; few far from the road, behind
    // the trees, where nobody sees them and every one still costs its draws)
    const ripido=(x,z,ax,az)=>{const a=y(x+ax*2,z+az*2),b=y(x-ax*2,z-az*2);return a==null||b==null||abs(a-b)>.36}
    // People park in clusters, near a door or a friend: every three or four bays
    // share their luck, and the larger the lot the emptier it stands.
    const qui=out.length,metti=(x,z,yaw,busy,g)=>{const h=y(x,z),n=presso(x,z);if(h!=null&&!ripido(x,z,Math.sin(yaw),-Math.cos(yaw)))out.push({x,y:h,z,busy:busy*(n.dist<35?1:n.dist<60?.5:.2)*(.3+1.25*caso(g,u0*.13+v0*.07)),yaw,d:n.d,l:n.l})}
    const vuoto=()=>{const n=out.length-qui;for(let i=qui;i<out.length;i++)out[i].busy*=min(1,.42+9/n)}
    if(v1-v0<5.4){ // one row, along the long side
      const v=(v0+v1)/2;for(let u=u0+3.2;u<u1-2.9;u+=6.5){const x=u*tx+v*nx,z=u*tz+v*nz;if(sta(x,z,tx,tz,-.35))metti(x,z,Math.atan2(tx,-tz),calma,floor(u/13))}
      vuoto();continue}
    // double rows with an aisle between them
    for(let v=v0+LUNGO+.5,j=0;v<v1-LUNGO-.3;v+=j++%2?2*LUNGO+.4:2*LUNGO+6)for(let u=u0+1.6;u<u1-1.4;u+=2.8){const x=u*tx+v*nx,z=u*tz+v*nz;if(sta(x,z,nx,nz,.15))metti(x,z,Math.atan2(nx,-nz)+(j%2?0:Math.PI),calma,j*17+floor(u/9.8))}
    vuoto()
  }
  return out
}
