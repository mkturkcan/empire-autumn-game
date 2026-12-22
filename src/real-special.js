// Real routes: the named structures that are not ordinary buildings. The
// footprints, positions and ground are OpenStreetMap / 3DEP; the forms are
// STYLED from general knowledge of the places, not from photographs:
//   Whiteface Castle (1930s, granite quarried on the summit): a long low
//     lodge of rough-cut light-grey granite under a steep dark slate hip,
//     a squat round tower with a conical roof, arched doors and windows with
//     stone voussoirs, on a stone terrace above the parking loop.
//   Whiteface summit: the Atmospheric Sciences Research Center observatory
//     (a round grey stone tower, a metal dome, instrument masts) and the
//     round stone summit house with a railed roof deck.
//   Summit grounds (styled): the paved loop at the road's end on the
//     lidar-flat plateau before the castle, painted bays, stone guard walls,
//     and the stone stairway with a pipe handrail up the ridge to the summit.
import {L,C} from './real-casa.js'

let K=null
// other builders borrow the arches: hand them the kit first
export const adopt=k=>{K=k}
const TAU=Math.PI*2
// paint mode normalises the scan by its linear mean: dressed blocks come
// out ~1.6x the tint, so tints are about 0.6 of the wanted albedo
const granite=(col,o={})=>K.sty(L.GRANITE,col.map(v=>v*.6),{paint:1,k:.62,...o})
const dressed=(col=[.62,.62,.6])=>K.sty(L.GRANITE,col.map(v=>v*.6),{paint:1,k:.34})

// ---- arched openings: a rectangular hole in wall() that draws its own
// round head, soffit, spandrels, glazing and a ring of voussoirs
export function arch(c,w,v0,spring,o={}){
  const r=w/2
  // (alza: the same window with a higher sill, where the ground rises along the wall)
  return {u0:c-r,u1:c+r,v0,v1:spring+r,kind:o.kind||'win',alza:v=>spring-v>.35?arch(c,w,v,spring,o):null,custom:(M,F,h,S,ctx,uoff)=>drawArch(M,F,h,S,ctx,uoff,{...o,c,r,spring})}
}
function drawArch(M,F,h,S,ctx,uoff,o){
  const {at,sty}=K,{c,r,spring}=o,v0=h.v0,dep=o.depth??.42,N=8
  const door=o.kind==='door'
  const P=(a,rr,off)=>at(F,c+Math.cos(a)*rr,off,spring+Math.sin(a)*rr)
  const nF=[F.nx,0,F.nz]
  // (o.piombo: leaded church glass, all of it lit in the evening)
  const back=door?sty(C.DOOR,o.col||[.12,.075,.045],{seed:0}):o.piombo?sty(C.GLASS,o.sash||[.05,.05,.05],{seed:14,paint:1}):sty(C.GLASS,o.sash||[.14,.15,.14],{seed:1})
  const fan=door||o.piombo?back:sty(C.GLASS,o.sash||[.14,.15,.14],{seed:4})
  const w=2*r,ht=spring-v0
  if(ctx.far){
    const d=.025
    M.face([at(F,c-r,d,v0),at(F,c+r,d,v0),at(F,c+r,d,spring),at(F,c-r,d,spring)],[0,0,w,0,w,ht,0,ht],back,nF,w*10,ht*10)
    for(let k=0;k<N;k++){const a0=Math.PI*k/N,a1=Math.PI*(k+1)/N
      M.face([at(F,c,d,spring),P(a0,r,d),P(a1,r,d)],[r,ht,r+Math.cos(a0)*r,ht+Math.sin(a0)*r,r+Math.cos(a1)*r,ht+Math.sin(a1)*r],fan,nF,w*10,(ht+r)*10)}
    return
  }
  // jambs, sill, glass or door
  M.face([at(F,c-r,0,v0),at(F,c-r,-dep,v0),at(F,c-r,-dep,spring),at(F,c-r,0,spring)],[uoff,v0,uoff+dep,v0,uoff+dep,spring,uoff,spring],S,[F.tx,0,F.tz])
  M.face([at(F,c+r,0,v0),at(F,c+r,-dep,v0),at(F,c+r,-dep,spring),at(F,c+r,0,spring)],[uoff,v0,uoff+dep,v0,uoff+dep,spring,uoff,spring],S,[-F.tx,0,-F.tz])
  M.face([at(F,c-r,0,v0),at(F,c+r,0,v0),at(F,c+r,-dep,v0),at(F,c-r,-dep,v0)],[c-r+uoff,0,c+r+uoff,0,c+r+uoff,dep,c-r+uoff,dep],S,[0,1,0])
  M.face([at(F,c-r,-dep,v0),at(F,c+r,-dep,v0),at(F,c+r,-dep,spring),at(F,c-r,-dep,spring)],[0,0,w,0,w,ht,0,ht],back,nF,w*10,ht*10)
  for(let k=0;k<N;k++){
    const a0=Math.PI*k/N,a1=Math.PI*(k+1)/N,am=(a0+a1)/2
    M.face([at(F,c,-dep,spring),P(a0,r,-dep),P(a1,r,-dep)],[r,ht,r+Math.cos(a0)*r,ht+Math.sin(a0)*r,r+Math.cos(a1)*r,ht+Math.sin(a1)*r],fan,nF,w*10,(ht+r)*10)
    M.face([P(a0,r,0),P(a1,r,0),P(a1,r,-dep),P(a0,r,-dep)],[a0*r,0,a1*r,0,a1*r,dep,a0*r,dep],S,[-F.tx*Math.cos(am),-Math.sin(am),-F.tz*Math.cos(am)])
  }
  spandrels(M,F,c,r,spring,S,uoff,N,P)
  // a clapboard church has a moulded wooden casing round the arch instead
  if(o.wood){
    const T_=sty(C.TRIM,o.vous),w1=.14,o1=.055,R=r+w1,hood=r+w1+.05
    for(let k=0;k<N;k++){const a0=Math.PI*k/N,a1=Math.PI*(k+1)/N,am=(a0+a1)/2,rad=[F.tx*Math.cos(am),Math.sin(am),F.tz*Math.cos(am)]
      M.face([P(a0,r,o1),P(a0,R,o1),P(a1,R,o1),P(a1,r,o1)],[0,0,.2,0,.2,.2,0,.2],T_,nF)
      M.face([P(a0,r,0),P(a1,r,0),P(a1,r,o1),P(a0,r,o1)],[0,0,.2,0,.2,.05,0,.05],T_,rad.map(v=>-v))
      M.face([P(a0,R,.09),P(a1,R,.09),P(a1,hood,.09),P(a0,hood,.09)],[0,0,.2,0,.2,.05,0,.05],T_,nF);M.face([P(a0,hood,0),P(a1,hood,0),P(a1,hood,.09),P(a0,hood,.09)],[0,0,.2,0,.2,.09,0,.09],T_,rad);M.face([P(a0,R,o1),P(a1,R,o1),P(a1,R,.09),P(a0,R,.09)],[0,0,.2,0,.2,.05,0,.05],T_,rad.map(v=>-v))}
    for(const s of [-1,1])K.box(M,F,Math.min(c+s*r,c+s*R),Math.max(c+s*r,c+s*R),0,o1,v0,spring,T_,'flr')
    // muntins: a bar up the middle and at the spring line, two across
    if(!door){for(const y of [v0+(spring-v0)*.36,v0+(spring-v0)*.7])K.box(M,F,c-r,c+r,-dep,-dep+.035,y-.014,y+.014,T_,'ftd');K.box(M,F,c-.016,c+.016,-dep,-dep+.035,v0,spring+r,T_,'flr');K.box(M,F,c-r,c+r,-dep,-dep+.04,spring-.03,spring+.03,T_,'ftd')
      K.box(M,F,c-r-w1-.06,c+r+w1+.06,0,.12,v0-.12,v0,T_,'flrtd')}
    return
  }
  // voussoirs: dressed wedges standing a little proud, a taller keystone
  const V=dressed(o.vous||[.66,.66,.64]),n=o.n??9,o1=.05
  for(let k=0;k<n;k++){
    const g=.012,a0=Math.PI*k/n+g,a1=Math.PI*(k+1)/n-g,R=r+(k===(n>>1)?.5:.36)+(k%2?.04:0)
    const q=(a,rr,off)=>P(a,rr,off)
    M.face([q(a0,r,o1),q(a0,R,o1),q(a1,R,o1),q(a1,r,o1)],[0,0,.3,0,.3,.3,0,.3],V,nF)
    const am=(a0+a1)/2,rad=[F.tx*Math.cos(am),Math.sin(am),F.tz*Math.cos(am)]
    M.face([q(a0,R,0),q(a1,R,0),q(a1,R,o1),q(a0,R,o1)],[0,0,.3,0,.3,.05,0,.05],V,rad)
    M.face([q(a0,r,0),q(a1,r,0),q(a1,r,o1),q(a0,r,o1)],[0,0,.3,0,.3,.05,0,.05],V,rad.map(v=>-v))
    for(const [a,s] of [[a0,-1],[a1,1]])M.face([q(a,r,0),q(a,R,0),q(a,R,o1),q(a,r,o1)],[0,0,.3,0,.3,.05,0,.05],V,[-F.tx*Math.sin(a)*s,Math.cos(a)*s,-F.tz*Math.sin(a)*s])
  }
  // a projecting stone sill under windows, a worn threshold under doors
  if(!door)K.box(M,F,c-r-.12,c+r+.12,-.02,.12,v0-.14,v0,V,'flrtd')
  else K.box(M,F,c-r-.1,c+r+.1,0,.35,v0-.18,v0,V,'flrt')
}
function spandrels(M,F,c,r,spring,S,uoff,N,P){
  const {at}=K,nF=[F.nx,0,F.nz]
  const E=a=>{const x=Math.cos(a),y=Math.sin(a),m=Math.max(Math.abs(x),y)||1;return [c+x*r/m,spring+y*r/m]}
  for(let k=0;k<N;k++){
    const a0=Math.PI*k/N,a1=Math.PI*(k+1)/N,e0=E(a0),e1=E(a1)
    const p0=[c+Math.cos(a0)*r,spring+Math.sin(a0)*r],p1=[c+Math.cos(a1)*r,spring+Math.sin(a1)*r]
    M.face([at(F,p0[0],0,p0[1]),at(F,e0[0],0,e0[1]),at(F,e1[0],0,e1[1]),at(F,p1[0],0,p1[1])],[p0[0]+uoff,p0[1],e0[0]+uoff,e0[1],e1[0]+uoff,e1[1],p1[0]+uoff,p1[1]],S,nF)
  }
}

// ---- walls of rectangular parts that hide each other where they meet
function partShell(M,parts,heights,i,y0s,S,holesFor,ctx){
  const R=parts[i],top=heights[i],walls=K.partWalls(R)
  walls.forEach((w,j)=>{
    const segs=[],F=w.F
    for(let u=0;u<w.len-1e-3;u+=.5){
      const u1=Math.min(w.len,u+.5),q=K.at(F,(u+u1)/2,.3,0)
      let cover=null
      for(let m=0;m<parts.length;m++)if(m!==i&&K.inRect(parts[m],q[0],q[2]))cover=Math.max(cover??-1e9,heights[m])
      const state=cover==null?'open':cover>=top-.05?'hid':'low'
      const last=segs[segs.length-1]
      if(last&&last.state===state&&last.cover===cover)last.u1=u1;else segs.push({u0:u,u1,state,cover})
    }
    for(const s of segs){
      if(s.state==='hid')continue
      if(s.state==='low'){K.wall(M,F,s.u0,s.u1,s.cover,top,S,[],ctx,j*9.7);continue}
      K.wall(M,F,s.u0,s.u1,y0s,top,S,holesFor(w,j,s),ctx,j*9.7)
    }
    w.segs=segs
  })
  return walls
}
// a faceted round wall with continuous texture; holesFor(seg) -> holes
function roundWall(M,cx,cz,r,y0,y1,S,ctx,seg,holesFor=()=>[]){
  let uo=0
  for(let i=0;i<seg;i++){
    const a=TAU*i/seg,b=TAU*(i+1)/seg
    const x0=cx+Math.cos(a)*r,z0=cz+Math.sin(a)*r,x1=cx+Math.cos(b)*r,z1=cz+Math.sin(b)*r
    const len=Math.hypot(x1-x0,z1-z0),tx=(x1-x0)/len,tz=(z1-z0)/len,m=(a+b)/2
    let nx=tz,nz=-tx;if(nx*Math.cos(m)+nz*Math.sin(m)<0){nx=-nx;nz=-nz}
    const F=K.frame(x0,z0,tx,tz,nx,nz)
    K.wall(M,F,0,len,y0,y1,S,holesFor(i,m,len),ctx,uo)
    uo+=len
  }
}
function ringBand(M,cx,cz,r,y0,y1,S,seg){
  for(let i=0;i<seg;i++){const a=TAU*i/seg,b=TAU*(i+1)/seg,m=(a+b)/2
    const p=(t,y)=>[cx+Math.cos(t)*r,y,cz+Math.sin(t)*r]
    M.face([p(a,y0),p(b,y0),p(b,y1),p(a,y1)],[r*a,y0,r*b,y0,r*b,y1,r*a,y1],S,[Math.cos(m),0,Math.sin(m)])
    M.face([p(a,y1),p(b,y1),[cx+Math.cos(b)*(r-.3),y1,cz+Math.sin(b)*(r-.3)],[cx+Math.cos(a)*(r-.3),y1,cz+Math.sin(a)*(r-.3)]],[0,0,1,0,1,1,0,1],S,[0,1,0])
    M.face([p(a,y0),p(b,y0),[cx+Math.cos(b)*(r-.3),y0,cz+Math.sin(b)*(r-.3)],[cx+Math.cos(a)*(r-.3),y0,cz+Math.sin(a)*(r-.3)]],[0,0,1,0,1,1,0,1],S,[0,-1,0])
  }
}
function cone(M,cx,cz,r,y0,rise,S,seg,soffit){
  const ap=y0+rise,sl=Math.hypot(r,rise)
  for(let i=0;i<seg;i++){const a0=TAU*i/seg,a1=TAU*(i+1)/seg,am=(a0+a1)/2
    const q0=[cx+Math.cos(a0)*r,y0,cz+Math.sin(a0)*r],q1=[cx+Math.cos(a1)*r,y0,cz+Math.sin(a1)*r]
    M.face([q0,q1,[cx,ap,cz]],[r*a0,0,r*a1,0,r*am,sl],S,[Math.cos(am),r/rise,Math.sin(am)])
    if(soffit)M.face([q1,q0,[cx+Math.cos(a0)*soffit[0],soffit[1],cz+Math.sin(a0)*soffit[0]],[cx+Math.cos(a1)*soffit[0],soffit[1],cz+Math.sin(a1)*soffit[0]]],[0,0,1,0,1,1,0,1],soffit[2],[0,-1,0])
  }
  return ap
}
// a rough stone chimney stack with a cap
function chimney(M,x,z,tx,tz,y0,y1,S,w=.55,d=.8){
  const F=K.frame(x,z,tx,tz,-tz,tx)
  K.box(M,F,-d,d,-w,w,y0,y1,S,'fblr')
  K.box(M,F,-d-.08,d+.08,-w-.08,w+.08,y1,y1+.16,dressed([.42,.42,.4]),'fblrtd')
  K.box(M,F,-d+.25,-d+.5,-.12,.12,y1+.16,y1+.5,K.sty(C.DARK,[.1,.1,.1]),'fblr')
}

// ---- Whiteface Castle
function castle(M,f,p){
  const {frame,box,sty,at}=K,far=K.far
  const pts=p.length
  const arc=[];for(let i=0;i<pts;i++){const a=p[i],b=p[(i+1)%pts];if(Math.hypot(b[0]-a[0],b[1]-a[1])<1.4)arc.push(a,b)}
  const body=p.filter(q=>!arc.includes(q))
  const B=K.obb(body.length>3?body:p)
  const plan=(body.length>3&&K.rectangles(body,B))||[{a0:-B.hu,a1:B.hu,b0:-B.hv,b1:B.hv}]
  const parts=plan.map(r=>K.partFrame(B,r)).sort((a,b)=>b.hu*b.hv-a.hu*a.hv)
  const g0=f.g0,floor=g0+.75,base=g0-1.2
  const eaveMain=floor+5.6,eaveWing=floor+4.3
  const heights=parts.map((R,i)=>i===0?eaveMain:eaveWing)
  const stone=K.sty(L.GRANITE,[.82,.85,.9],{g:base,e:eaveMain,seed:40})
  const plinth=K.sty(L.GRANITE,[.56,.58,.62],{g:base,e:floor,seed:41})
  const slate=sty(L.SHAKE,[.085,.09,.095],{paint:1,seed:42,k:.9})
  const trim=[.3,.31,.3]
  const C_={...K,trim,sash:[.12,.13,.12],door:[.2,.12,.07],wall:stone,roof:slate,gutter:[.2,.2,.2],seed:7,base,winStyle:1}
  // the front: the main wall facing the road's end with open ground before it
  const R0=parts[0],w0=K.partWalls(R0)
  let front=0,best=-9
  w0.forEach((w,j)=>{const m=at(w.F,w.len/2,6,0),gy=K.groundAt(m[0],m[2])??floor,dx=K.end.x-m[0],dz=K.end.z-m[2],dl=Math.hypot(dx,dz)||1
    const s=(w.F.nx*dx+w.F.nz*dz)/dl-Math.max(0,gy-floor-1)*.5+(w.gable?-.2:0);if(s>best){best=s;front=j}})
  const tw=arc.length?(()=>{const cx=arc.reduce((s,q)=>s+q[0],0)/arc.length,cz=arc.reduce((s,q)=>s+q[1],0)/arc.length;return {cx,cz,r:arc.reduce((s,q)=>s+Math.hypot(q[0]-cx,q[1]-cz),0)/arc.length+.35}})():null
  const inTower=(F,u0,u1)=>{if(!tw)return false;for(let u=u0;u<=u1;u+=.3){const q=at(F,u,.5,0);if(Math.hypot(q[0]-tw.cx,q[2]-tw.cz)<tw.r+.4)return true}return false}
  const buried=(F,u)=>{const q=at(F,u,1.2,0),gy=K.groundAt(q[0],q[2]);return gy!=null&&gy>floor+1.4}
  const holesFor=i=>(w,j,s)=>{
    const holes=[],len=s.u1-s.u0
    if(len<2.4)return holes
    const isFront=i===0&&j===front,n=Math.max(1,Math.round((len-1.6)/3.3))
    let dc=isFront?(s.u0+s.u1)/2:null
    if(dc!=null&&inTower(w.F,dc-1.3,dc+1.3)){let b=null;for(let u=s.u0+2;u<s.u1-2;u+=.25)if(!inTower(w.F,u-1.5,u+1.5)&&(b==null||Math.abs(u-dc)<Math.abs(b-dc)))b=u;dc=b}
    for(let k=0;k<n;k++){
      const c=s.u0+.8+(len-1.6)*(k+.5)/n
      if(dc!=null&&Math.abs(c-dc)<1.9)continue
      if(buried(w.F,c)||inTower(w.F,c-.8,c+.8))continue
      holes.push(arch(c,1.1,floor+1.0,floor+(heights[i]-floor>5?3.3:2.75),{depth:.48}))
    }
    if(dc!=null)holes.push(arch(dc,1.9,floor,floor+2.45,{kind:'door',depth:.62,n:11}))
    return holes
  }
  const shells=parts.map((R,i)=>partShell(M,parts,heights,i,base,stone,holesFor(i),C_))
  // a darker rubble plinth course to the floor, a dressed string course
  parts.forEach((R,i)=>shells[i].forEach(w=>{for(const s of w.segs)if(s.state==='open'){
    box(M,w.F,s.u0,s.u1,0,.06,base,floor-.05,plinth,'f')
    if(!far)box(M,w.F,s.u0-.06,s.u1+.06,0,.14,floor-.08,floor+.14,dressed([.47,.47,.45]),'ftd')
    if(!far)box(M,w.F,s.u0-.04,s.u1+.04,0,.1,heights[i]-.32,heights[i]-.12,dressed([.45,.45,.43]),'ftd')}}))
  // roofs that sit on the wall plate: a steep slate hip on the lodge, a
  // gable on the lower wing with its end into the summit rock
  const pitch=1.05
  const ridge0=K.hipRoof(M,R0,eaveMain,pitch,C_,{eave:.42,maxRise:8})
  for(let i=1;i<parts.length;i++){const R=parts[i];K.gableRoof(M,R,heights[i],pitch,C_,{eave:.35,rake:.25,attic:false,maxRise:6})}
  // two big stone chimneys through the hip
  if(!far)for(const e of [-1,1]){
    const u=e*Math.max(0,R0.hu-R0.hv)*.55,x=R0.x+R0.tx*u+R0.nx*R0.hv*.25,z=R0.z+R0.tz*u+R0.nz*R0.hv*.25
    chimney(M,x,z,R0.tx,R0.tz,eaveMain,ridge0+1.3,stone)
  }
  // terrace before the front: a paved stone platform at floor level with a
  // retaining wall and a parapet with coping, a gap and steps at the door
  {
    const w=w0[front],F=w.F,dep=4.2,ext=1.2,u0=-ext,u1=w.len+ext,c=w.len/2
    const pave=K.sty(L.BLUESTONE,[.24,.24,.235],{paint:1,k:.9})
    box(M,F,u0,u1,0,dep,base,floor-.02,plinth,'flr')
    M.face([at(F,u0,0,floor-.02),at(F,u1,0,floor-.02),at(F,u1,dep,floor-.02),at(F,u0,dep,floor-.02)],[u0,0,u1,0,u1,dep,u0,dep],pave,[0,1,0])
    const gap0=c-1.3,gap1=c+1.3,cop=dressed([.48,.48,.46])
    for(const [a,b] of [[u0,gap0],[gap1,u1]]){
      box(M,F,a,b,dep-.5,dep,floor-.02,floor+.78,stone,'fblrt')
      if(!far)box(M,F,a-.05,b+.05,dep-.56,dep+.06,floor+.78,floor+.92,cop,'fblrtd')
    }
    for(const s of [u0,u1])box(M,F,s-(s<c?0:.5),s+(s<c?.5:0),0,dep,floor-.02,floor+.78,stone,s<c?'lt':'rt')
    // steps down to the loop
    const m=at(F,c,dep+.3,0),gy=K.groundAt(m[0],m[2])??g0,rise=floor-gy
    const n=Math.max(1,Math.round(rise/.17))
    for(let k=0;k<n;k++){const y=floor-.02-rise*(k+1)/n;box(M,F,gap0,gap1,dep+.3*k,dep+.3*(k+1),gy-.3,y+rise/n,pave,'flrt')}
    K.summit.front={F,len:w.len,dep,floor}
  }
  // the squat round tower: rubble to the floor, granite above, narrow
  // arched lights on two levels facing out, corbel band, conical slate roof
  if(arc.length){
    const cx=arc.reduce((s,q)=>s+q[0],0)/arc.length,cz=arc.reduce((s,q)=>s+q[1],0)/arc.length
    const r=arc.reduce((s,q)=>s+Math.hypot(q[0]-cx,q[1]-cz),0)/arc.length+.35
    const tt=eaveMain+2.6,seg=20
    const ox=cx-B.x,oz=cz-B.z,ol=Math.hypot(ox,oz)||1
    roundWall(M,cx,cz,r,base,floor,plinth,C_,seg)
    roundWall(M,cx,cz,r,floor,tt,stone,C_,seg,(i,m,len)=>{
      const out=(Math.cos(m)*ox+Math.sin(m)*oz)/ol
      if(out<.25||i%3!==0)return []
      return [arch(len/2,.62,floor+1.2,floor+2.6,{depth:.5,n:7}),arch(len/2,.48,floor+4.3,floor+5.3,{depth:.5,n:7})]
    })
    if(!far){ringBand(M,cx,cz,r+.12,floor-.08,floor+.14,dressed([.47,.47,.45]),seg);ringBand(M,cx,cz,r+.2,tt-.45,tt,dressed([.46,.46,.44]),seg)}
    const ap=cone(M,cx,cz,r+.55,tt-.25,(r+.55)*1.7,slate,seg,far?null:[r,tt-.05,sty(C.TRIM,trim)])
    if(!far){const F=frame(cx,cz,1,0,0,1);box(M,F,-.05,.05,-.05,.05,ap-.2,ap+1.2,sty(C.DARK,[.08,.08,.08]),'fblr');box(M,F,-.12,.12,-.12,.12,ap-.1,ap+.12,sty(C.DARK,[.08,.08,.08]),'fblrt')}
  }
}

// ---- summit observatory: a round grey stone tower, three storeys of
// small deep windows, a parapet, a low metal dome and instrument masts
// lowest ground just outside a round wall, so the base never floats on a slope
function ringLow(cx,cz,r){let m=1e9;for(let i=0;i<24;i++){const a=TAU*i/24,y=K.groundAt(cx+Math.cos(a)*(r+.3),cz+Math.sin(a)*(r+.3));if(y!=null)m=Math.min(m,y)}return m}
function observatory(M,f,p){
  const {frame,box,sty}=K,far=K.far
  const cx=p.reduce((s,q)=>s+q[0],0)/p.length,cz=p.reduce((s,q)=>s+q[1],0)/p.length
  const r=p.reduce((s,q)=>s+Math.hypot(q[0]-cx,q[1]-cz),0)/p.length
  const g=Math.min(f.g0,f.g1,ringLow(cx,cz,r)),floor=f.g1+.3,base=g-.8,top=floor+3*3.1+.4,seg=16
  const stone=K.sty(L.GRANITE,[.82,.85,.9],{g:base,e:top,seed:44})
  const C_={...K,trim:[.3,.3,.3],sash:[.25,.27,.28],door:[.22,.24,.25],wall:stone}
  roundWall(M,cx,cz,r,base,top,stone,C_,seg,(i,m,len)=>{
    const h=[]
    for(let s=0;s<3;s++)if((i+s)%2===0)h.push(arch(len/2,.7,floor+.9+s*3.1,floor+2.0+s*3.1,{depth:.45,n:7}))
    if(i===4)h.splice(0,1,arch(len/2,1.05,floor,floor+2.1,{kind:'door',depth:.5,col:[.2,.22,.24]}))
    return h
  })
  // parapet and coping
  ringBand(M,cx,cz,r,top,top+.9,stone,seg)
  if(!far)ringBand(M,cx,cz,r+.08,top+.9,top+1.02,dressed([.48,.48,.46]),seg)
  const deck=sty(C.ROOFING,[.24,.24,.24])
  for(let i=0;i<seg;i++){const a=TAU*i/seg,b=TAU*(i+1)/seg;M.face([[cx,top+.05,cz],[cx+Math.cos(a)*r,top+.05,cz+Math.sin(a)*r],[cx+Math.cos(b)*r,top+.05,cz+Math.sin(b)*r]],[0,0,1,0,1,1],deck,[0,1,0])}
  // the dome: a drum and a shallow metal cap on the roof deck
  const metal=sty(C.TRIM,[.6,.61,.62],{seed:5}),dr=r*.48,dy=top+.05,dh=1.6
  const ring=(rr,y)=>Array.from({length:seg+1},(_,i)=>[cx+Math.cos(TAU*i/seg)*rr,y,cz+Math.sin(TAU*i/seg)*rr])
  const rows=[[dr,dy],[dr,dy+dh],...[.2,.45,.7,.9].map(t=>[dr*Math.cos(t*Math.PI/2),dy+dh+dr*.85*Math.sin(t*Math.PI/2)])]
  for(let j=1;j<rows.length;j++){const A=ring(...rows[j-1]),Bq=ring(...rows[j])
    for(let i=0;i<seg;i++){const m=TAU*(i+.5)/seg;M.face([A[i],A[i+1],Bq[i+1],Bq[i]],[i,j,i+1,j,i+1,j+1,i,j+1],metal,[Math.cos(m),j>1?.8:0,Math.sin(m)])}}
  const tip=rows[rows.length-1];{const A=ring(...tip);for(let i=0;i<seg;i++)M.face([A[i],A[i+1],[cx,dy+dh+dr*.85,cz]],[0,0,1,0,.5,1],metal,[0,1,0])}
  if(far)return
  // a dark slot in the dome, masts, anemometer arms, a railing
  const rail=sty(C.DARK,[.1,.1,.1])
  const F=frame(cx,cz,1,0,0,1)
  box(M,F,-.25,.25,dr-.02,dr+.03,dy+.3,dy+dh+dr*.7,sty(C.DARK,[.05,.05,.05]),'f')
  const mx=r*.62
  for(const [u,v,h] of [[mx,0,7.5],[-mx*.7,mx*.7,5.2],[-mx*.5,-mx*.8,4]]){
    box(M,F,u-.05,u+.05,v-.05,v+.05,top+.05,top+h,rail,'fblr')
    for(let y=top+1.5;y<top+h;y+=1.5)box(M,F,u-.04,u+.04,v-.45,v+.45,y,y+.04,rail,'fbtd')
    box(M,F,u-.5,u+.5,v-.02,v+.02,top+h-.3,top+h-.26,rail,'fbtd')
    box(M,F,u-.09,u+.09,v-.09,v+.09,top+h-.05,top+h+.12,sty(C.TRIM,[.7,.7,.68]),'fblrt')
  }
  box(M,F,-mx*.3-.6,-mx*.3+.6,-mx*.1-.4,-mx*.1+.4,top+.05,top+.95,sty(C.TRIM,[.72,.72,.7]),'fblrt')
  const n=24
  for(let i=0;i<n;i++){const a=TAU*i/n,G=frame(cx+Math.cos(a)*(r-.2),cz+Math.sin(a)*(r-.2),-Math.sin(a),Math.cos(a),Math.cos(a),Math.sin(a))
    box(M,G,-.025,.025,-.025,.025,top+1.02,top+2.0,rail,'fblr')
    box(M,G,-r*Math.PI/n,r*Math.PI/n,-.025,.025,top+1.96,top+2.02,rail,'fbt')}
}
// the round stone summit house with a railed roof deck
function summitHouse(M,f,p){
  const {frame,box,sty}=K,far=K.far
  const cx=p.reduce((s,q)=>s+q[0],0)/p.length,cz=p.reduce((s,q)=>s+q[1],0)/p.length
  const r=p.reduce((s,q)=>s+Math.hypot(q[0]-cx,q[1]-cz),0)/p.length
  const floor=f.g1+.2,base=Math.min(f.g0,f.g1,ringLow(cx,cz,r))-.8,top=floor+3.6,seg=18
  const stone=K.sty(L.GRANITE,[.82,.85,.9],{g:base,e:top,seed:46})
  const C_={...K,trim:[.3,.3,.3],sash:[.2,.21,.2],door:[.2,.21,.22],wall:stone}
  roundWall(M,cx,cz,r,base,top,stone,C_,seg,(i,m,len)=>i%3===1?[arch(len/2,.9,floor+.9,floor+2.2,{depth:.5,n:7})]:i===6?[arch(len/2,1.2,floor,floor+2.2,{kind:'door',depth:.5})]:[])
  ringBand(M,cx,cz,r,top,top+.5,stone,seg)
  const deck=sty(C.ROOFING,[.26,.26,.25])
  for(let i=0;i<seg;i++){const a=TAU*i/seg,b=TAU*(i+1)/seg;M.face([[cx,top+.05,cz],[cx+Math.cos(a)*r,top+.05,cz+Math.sin(a)*r],[cx+Math.cos(b)*r,top+.05,cz+Math.sin(b)*r]],[0,0,1,0,1,1],deck,[0,1,0])}
  if(far)return
  ringBand(M,cx,cz,r+.06,top+.5,top+.62,dressed([.48,.48,.46]),seg)
  const rail=sty(C.DARK,[.12,.12,.12]),n=24
  for(let i=0;i<n;i++){const a=TAU*i/n,G=frame(cx+Math.cos(a)*(r-.2),cz+Math.sin(a)*(r-.2),-Math.sin(a),Math.cos(a),Math.cos(a),Math.sin(a))
    box(M,G,-.025,.025,-.025,.025,top+.62,top+1.5,rail,'fblr')
    box(M,G,-r*Math.PI/n,r*Math.PI/n,-.025,.025,top+1.46,top+1.52,rail,'fbt')}
}

export function specialStructure(M,f,k,p){
  K=k
  const name=f.name||''
  if(/castle/i.test(name))return castle(M,f,p)
  if(/observatory/i.test(name))return observatory(M,f,p)
  return summitHouse(M,f,p)
}
export const isSpecial=f=>/castle|observatory/i.test(f.name||'')

// ---- summit grounds (whiteface only). k: the building kit; cell(x,z) the
// cell meshes {D,F,G}; spots: parked-car list to fill.
export function summitGrounds(k,cell,spots){
  K=k
  const fr=K.summit.front,{at,box,sty,frame}=K
  if(!fr)return
  const {F,len,dep}=fr
  const E=K.end,gAt=(x,z)=>K.groundAt(x,z)
  // the loop: from the terrace front out to the road's end, draped on the
  // ground in 2 m cells (pavement on the lidar-flat plateau)
  const u0=-14,u1=len+6,v0=dep+1.2,v1=dep+17
  // stretch the lot toward the road end along u
  const ue=((E.x-F.ox)*F.tx+(E.z-F.oz)*F.tz),ve=((E.x-F.ox)*F.nx+(E.z-F.oz)*F.nz)
  const ua=Math.min(u0,ue-2),va=v0,vb=Math.max(v1,ve+5)
  const c0=at(F,(ua+u1)/2,(va+vb)/2,0),C0=cell(c0[0],c0[2])
  const tar=sty(C.TAR,[1,1,1]),paint=sty(C.TRIM,[.78,.77,.72])
  const step=2,nu=Math.ceil((u1-ua)/step),nv=Math.ceil((vb-va)/step)
  const H=[]
  for(let i=0;i<=nu;i++){H.push([]);for(let j=0;j<=nv;j++){const q=at(F,ua+i*step,va+j*step,0);H[i].push(gAt(q[0],q[2]))}}
  const flat=(i,j)=>{const h=[H[i][j],H[i+1][j],H[i][j+1],H[i+1][j+1]];if(h.some(v=>v==null))return false;return Math.max(...h)-Math.min(...h)<1.2&&Math.max(...h)<fr.floor+.6}
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
    if(!flat(i,j))continue
    const P=(a,b)=>{const q=at(F,ua+(i+a)*step,va+(j+b)*step,0);return [q[0],H[i+a][j+b]+.1,q[2]]}
    C0.G.face([P(0,0),P(1,0),P(1,1),P(0,1)],[0,0,2,0,2,2,0,2],tar,[0,1,0])
  }
  // a dry granite retaining wall where the cut slope rises off the paving
  // (STYLED: hides the leaf-litter cut beside the lot)
  if(!K.far){
    const wallS=K.sty(L.GRANITE,[.82,.85,.9],{seed:47}),cap=dressed([.6,.6,.58])
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
      if(!flat(i,j))continue
      for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const a=i+di,b=j+dj
        if(a>=0&&b>=0&&a<nu&&b<nv&&flat(a,b))continue
        const lo=Math.min(H[i][j],H[i+1][j+1]),q=at(F,ua+(i+.5+di*.5)*step,va+(j+.5+dj*.5)*step,0),gq=gAt(q[0]+(di*F.tx+dj*F.nx)*1.5,q[2]+(di*F.tz+dj*F.nz)*1.5)
        if(gq==null||gq<lo+1.2)continue
        const top=Math.min(gq+.3,lo+3.2),uu=ua+(i+.5+di*.5)*step,vv=va+(j+.5+dj*.5)*step
        const G=frame(...at(F,uu,vv,0).filter((_,k)=>k!==1),di?F.nx:F.tx,di?F.nz:F.tz,di*F.tx+dj*F.nx,di*F.tz+dj*F.nz)
        // (its foot at the lowest ground under it: at the end of the lot the corner hung a metre and a half in the air)
        let giu=lo;for(const u of [-1.02,0,1.02])for(const o of [0,.6]){const p=at(G,u,o,0);giu=Math.min(giu,gAt(p[0],p[2])??giu)}
        box(C0.D,G,-1.02,1.02,0,.6,Math.max(giu,lo-4)-.3,top,wallS,'fblrt')
        box(C0.D,G,-1.05,1.05,-.05,.65,top,top+.18,cap,'fblrt')
      }
    }
  }
  const ground=(u,v)=>{const q=at(F,u,v,0);return gAt(q[0],q[2])}
  // painted bays along the terrace and a row facing them across the aisle
  const bay=2.75,rows=[[v0+.4,1],[v0+11.2,-1]]
  for(const [vr,s] of rows){
    for(let u=1;u+bay<len+4;u+=bay){
      const hs=[0,bay].flatMap(du=>[0,2.5,5].map(dv=>ground(u+du,vr+s*dv))),ok=hs.every(g=>g!=null&&g<fr.floor+.2)&&Math.max(...hs)-Math.min(...hs)<.6
      if(!ok)continue
      for(const du of [0,bay]){const a=u+du,y0=ground(a,vr),y1=ground(a,vr+s*5)
        if(y0==null||y1==null||Math.abs(y1-y0)>.4)continue
        const q=[at(F,a-.06,vr,0),at(F,a+.06,vr,0),at(F,a+.06,vr+s*5,0),at(F,a-.06,vr+s*5,0)]
        C0.G.face(q.map((p,k)=>[p[0],(k<2?y0:y1)+.13,p[2]]),[0,0,.12,0,.12,5,0,5],paint,[0,1,0])}
      const m=at(F,u+bay/2,vr+s*2.6,0),gy=ground(u+bay/2,vr+s*2.6)
      if(gy!=null)spots.push({x:m[0],y:gy+.12,z:m[2],yaw:Math.atan2(F.nx*s,-F.nz*s)+(((u*7)|0)%3===0?Math.PI:0),busy:.85,lot:1})
    }
  }
  // stone guard wall along the open (valley) edge of the loop
  const wallS=K.sty(L.GRANITE,[.82,.85,.9]),cop=dressed([.46,.46,.44])
  for(let u=ua;u<u1;u+=2){
    const g0=ground(u,vb),g1=ground(u+2,vb);if(g0==null||g1==null||Math.abs(g0-fr.floor)>2||Math.abs(g1-g0)>.8)continue
    const a=at(F,u,vb,0),Cc=cell(a[0],a[2])
    for(const [M,far] of [[Cc.D,false],[Cc.F,true]]){
      const G=frame(a[0],a[2],F.tx,F.tz,F.nx,F.nz)
      const y=Math.min(g0,g1),yt=Math.max(g0,g1)+.75
      box(M,G,0,2.02,-.25,.25,y-.6,yt,wallS,far?'fbt':'fb')
      if(!far)box(M,G,-.01,2.03,-.3,.3,yt,yt+.1,cop,'fbtd')
    }
  }
  // the stairway: stone steps with a pipe handrail along the crest of the ridge, from
  // the castle's back to the summit house. Drawn as a straight line it left the crest
  // and hung over the flank in saw teeth. Now the way is searched for (the ground level
  // from side to side, few turns, no needless climb), and every step is a block of
  // masonry that goes down to the rock on both sides.
  const top=K.summit.top
  if(!top)return
  const back=K.summit.back
  const ax=back[0],az=back[1],bx=top[0],bz=top[1],L_=Math.hypot(bx-ax,bz-az),tx=(bx-ax)/L_,tz=(bz-az)/L_
  const tread=K.sty(L.BLUESTONE,[.25,.25,.245],{paint:1,k:.8}),base=K.sty(L.GRANITE,[.82,.85,.9]),rail=sty(C.DARK,[.16,.16,.15])
  const N=Math.floor(L_-1),R=14,W=2*R+1,q_=.5,h=(s,o)=>gAt(ax+tx*s-tz*o,az+tz*s+tx*o)??-1e4
  const G_=[];for(let s=0;s<=N;s++){const r=[];for(let j=-2;j<W+2;j++)r.push(h(s,(j-R)*q_));G_.push(r)}
  let cost=new Array(W).fill(1e9),via=[];cost[R]=0
  for(let s=1;s<=N;s++){const neu=new Array(W).fill(1e9),da=new Array(W).fill(R)
    for(let j=0;j<W;j++){const g=G_[s],y=g[j+2],lato=Math.max(Math.abs(g[j]-y),Math.abs(g[j+4]-y),Math.abs(g[j+1]-y)*1.5,Math.abs(g[j+3]-y)*1.5)
      for(let i=Math.max(0,j-2);i<=Math.min(W-1,j+2);i++){const c=cost[i]+3*lato*lato+.5*lato+.35*(j-i)**2+.5*Math.abs(y-G_[s-1][i+2])+.01*Math.abs(j-R);if(c<neu[j]){neu[j]=c;da[j]=i}}}
    cost=neu;via.push(da)}
  let j=Math.max(0,cost.reduce((a,c,i)=>c+.6*Math.abs(i-R)<cost[a]+.6*Math.abs(a-R)?i:a,R)),way=[j];for(let s=N-1;s>=0;s--){j=via[s][j];way.unshift(j)}
  let off=way.map(j=>(j-R)*q_);for(let k=0;k<3;k++)off=off.map((o,i)=>i&&i<N?(off[i-1]+2*o+off[i+1])/4:o)
  const P=off.map((o,s)=>[ax+tx*s-tz*o,az+tz*s+tx*o])
  // a step lies on the highest rock under it and its block ends in the lowest
  const sotto=(x,z,ex,ez,r)=>{let lo=1e9,hi=-1e9;for(const a of [-r,0,r])for(const b of [-.72,0,.72]){const g=gAt(x+ex*a-ez*b,z+ez*a+ex*b);if(g!=null){lo=Math.min(lo,g);hi=Math.max(hi,g)}}return [lo,hi]}
  const Y=P.map((p,i)=>{const n=P[Math.min(N,i+1)],m=P[Math.max(0,i-1)],l=Math.hypot(n[0]-m[0],n[1]-m[1])||1;return sotto(p[0],p[1],(n[0]-m[0])/l,(n[1]-m[1])/l,.15)[1]+.1})
  let prev=null
  for(let s=0;s<N;s++){
    const [x,z]=P[s],e=P[s+1],len=Math.hypot(e[0]-x,e[1]-z),ex=(e[0]-x)/len,ez=(e[1]-z)/len,Cc=cell(x,z),G=frame(x,z,ex,ez,-ez,ex),rise=Y[s+1]-Y[s]
    if(!(Math.abs(rise)<3)){prev=null;continue}
    const n=Math.abs(rise)<.1?1:Math.max(1,Math.round(Math.abs(rise)/.18));let giu=1e9
    for(let k=0;k<n;k++){
      const u0=k/n*len,u1=(k+1)/n*len,y=Y[s]+rise*(rise>0?k+1:k)/n,[lo]=sotto(x+ex*(u0+u1)/2,z+ez*(u0+u1)/2,ex,ez,(u1-u0)/2),yb=Math.max(y-2.6,Math.min(lo-.25,y-.3));giu=Math.min(giu,yb)
      box(Cc.D,G,u0,u1+.02,-.64,.64,yb,y-.07,base,'fblr');box(Cc.D,G,u0-.03,u1+.03,-.72,.72,y-.07,y,tread,'fblrt')
    }
    // (far away a slope for every metre: level boxes cut a saw into the outline of the ridge)
    {const a=Y[s],b=Y[s+1],q=(u,o,y)=>at(G,u,o,y);Cc.F.face([q(0,-.7,a),q(len,-.7,b),q(len,.7,b),q(0,.7,a)],[0,0,len,0,len,1.4,0,1.4],tread,[0,1,0])
    for(const o of [-.7,.7])Cc.F.face([q(0,o,giu),q(len,o,giu),q(len,o,b),q(0,o,a)],[0,giu,len,giu,len,b,0,a],base,[G.nx*o,0,G.nz*o])}
    // a post every other metre in the end of a step, a rail at the hand and one at the knee
    if(s%2===0){
      const px=x+ez*.6,pz=z-ex*.6,py=Y[s],T=frame(px,pz,ex,ez,-ez,ex);box(Cc.D,T,-.03,.03,-.03,.03,py-.4,py+1.02,rail,'fblr')
      if(prev)for(const h of [1,.52]){const d=.024,A=[prev[0],prev[1]+h,prev[2]],B=[px,py+h,pz]
        for(const w of [1,-1])Cc.D.face([[A[0],A[1]+d,A[2]],[B[0],B[1]+d,B[2]],[B[0],B[1]-d,B[2]],[A[0],A[1]-d,A[2]]],[0,0,1,0,1,1,0,1],rail,[-ez*w,0,ex*w])
        Cc.D.face([[A[0]+ez*d,A[1]+d,A[2]-ex*d],[B[0]+ez*d,B[1]+d,B[2]-ex*d],[B[0]-ez*d,B[1]+d,B[2]+ex*d],[A[0]-ez*d,A[1]+d,A[2]+ex*d]],[0,0,1,0,1,1,0,1],rail,[0,1,0])}
      prev=[px,py,pz]
    }
  }
}
