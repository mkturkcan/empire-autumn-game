// Leaf atlas of the trees at true leaf scale (chioma.js, fogliame.js).
// node tools/foglie.mjs [preview.png]  ->  public/surface/foglie.png, foglie-n.png
// Every cell is a real branch: twigs, petioles and single leaves or needles
// are grown in 3D (metres), sorted by depth and drawn orthographically, with
// the light that reaches each leaf through its own spray baked per leaf. So a
// sugar maple leaf is 11 cm on the card and in the world, near and far.
// 4096 x 2560, 8 x 5 cells of 512. A row holds two species of four cells:
//   0 red oak | beech, 1 sugar | red maple, 2 paper birch | aspen,
//   3 hemlock | white pine, 4 balsam fir | bare hardwood twigs, sun flecks
// Broadleaf cells: twigs, twigs (2 x 2 single twigs of .6 m each: eight of a
//   kind, the near crowns are built of them), bough, bough (2.2 m, middle crowns).
// Conifer cells: shoots from above, shoots from the side (four strips of 64 x 16
//   cm each, tip to the right), shell from outside, a whole limb from above.
// Row 4: bare twigs (2 x 2), the sun flecks (below), bare boughs, bare boughs.
// foglie.png    R hue seed of the leaf (conifers: new growth), G albedo,
//               B wood >= .6, else senescence ramp * .4, A coverage
// foglie-n.png  RG card-space normal, B light reaching the leaf, A height
//               (needles: height of the snow that comes to lie there; whole
//               boughs: the number of each shoot, aghi.js numero)
// Sun flecks (row 4, cell 5 of foglie.png): leaves thrown on each other until
// nothing shows through, each with a number 0..1 of its own. R leaves, G whole
// clumps, B small round leaves; repeats every 448 texels inside a rim of 32.
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {deflateSync} from 'node:zlib'
import {writeFileSync,renameSync,mkdirSync,copyFileSync,rmSync} from 'node:fs'
import os from 'node:os'
import {clamp,sstep,rng,hash,vnoise,fbm,add,dot,cross,norm,rot,jit,stem,along} from './foglie-base.mjs'
import {conifer} from './foglie-aghi.mjs'

const S=512,COLS=8,ROWS=5,W=S*COLS,H=S*ROWS
const {sin,cos,abs,min,max,sqrt,atan2,PI,pow,floor,ceil,hypot,exp,round}=Math
// ---------------------------------------------------------------- blades
// Leaf space: petiole joint at the origin, tip at (0,1). {d inside distance, vein}
const tooth=(t,n)=>{const f=t*n-floor(t*n);return f<.75?f/.75:(1-f)/.25}
function ovate(x,y,p,q,wd,teeth,veinN,slope){
  if(y<=0||y>=1)return {d:-min(abs(y),abs(y-1))-abs(x),vein:0}
  const m=pow(p/(p+q),p)*pow(q/(p+q),q)
  let hw=wd*pow(y,p)*pow(1-y,q)/m
  if(teeth)hw*=1-teeth*tooth(y,veinN*2)
  const ax=abs(x),s=(y-ax*slope)*veinN,lat=abs(s-floor(s+.5))/veinN
  return {d:(hw-ax)*.85,vein:max(1-sstep(.008,.022,ax-.004*(1-y)),(1-sstep(.005,.013,lat))*.6*(1-sstep(.85,1,ax/hw)))}
}
function cone(x,y,ax,ay,bx,by,r0,r1){
  const ex=bx-ax,ey=by-ay,t=clamp(((x-ax)*ex+(y-ay)*ey)/(ex*ex+ey*ey))
  const dist=hypot(x-ax-ex*t,y-ay-ey*t)
  return [r0+(r1-r0)*t-dist,dist+(t>=1?hypot(x-bx,y-by):0)]
}
const smax=(a,b,k)=>{const h=clamp(.5+.5*(a-b)/k);return b+(a-b)*h+k*h*(1-h)}
function lobed(x,y,body,lobes,teeth,k){
  let d=-1,vein=0
  for(const [cx,cy,tx,ty,r0] of lobes){
    const [ld,ax]=cone(x,y,cx,cy,tx,ty,r0,.008)
    d=smax(d,ld,k);vein=max(vein,1-sstep(.008,.022,ax))
    const ex=tx-cx,ey=ty-cy,L=hypot(ex,ey),nx=-ey/L,ny=ex/L
    for(const [t,s,len] of teeth){
      const px=cx+ex*t,py=cy+ey*t,w=r0*(1-t)+.008*t
      d=smax(d,cone(x,y,px,py,px+(nx*s*.8+ex/L*.6)*(w+len),py+(ny*s*.8+ey/L*.6)*(w+len),w*.7,.006)[0],k*.5)
    }
  }
  if(body)d=smax(d,body[2]-hypot(x-body[0],y-body[1]),k)
  return {d:max(d,cone(x,y,0,0,0,body?body[1]:.1,.014,.012)[0]),vein}
}
const sugarLobes=[[0,.26,0,.95,.19],[0,.26,.44,.7,.16],[0,.26,-.44,.7,.16],[0,.24,.4,.2,.1],[0,.24,-.4,.2,.1]]
const redLobes=[[0,.24,0,.94,.22],[0,.24,.36,.64,.17],[0,.24,-.36,.64,.17],[0,.2,.2,.13,.07],[0,.2,-.2,.13,.07]]
// Red oak: a broad blade, widest above the middle; its sinuses reach half way
// to the rib. (Narrow lobes on a bare rib were read as fern fronds.)
const oakBlade=(x,y)=>{
  if(y<=.0||y>=1)return {d:-min(abs(y),abs(y-1))-abs(x),vein:0}
  const ax=abs(x),env=.37*pow(y,.62)*pow(1-y,.42)/(pow(.596,.62)*pow(.404,.42))
  const u=y-ax*.62,f=u*4.6+.12,s=f-floor(f),wave=pow(abs(sin(PI*s)),.55),deep=.5*sstep(.04,.2,y)*(1-sstep(.9,1,y))
  const bristle=.05*pow(1-min(1,abs(s-.5)*6),2)
  const hw=env*(1-deep*(1-wave)+bristle),rib=abs(u-(floor(f)+.5-.12)/4.6)
  return {d:(hw-ax)*.8,vein:max(1-sstep(.008,.022,ax),(1-sstep(.006,.016,rib))*.7*(1-sstep(.8,1,ax/max(hw,1e-3))))}
}
const shapes={
  sugar:(x,y)=>lobed(x,y,[0,.29,.24],sugarLobes,[[.55,1,.07],[.55,-1,.07],[.25,1,.05],[.25,-1,.05]],.05),
  red:(x,y)=>lobed(x,y,[0,.27,.24],redLobes,[[.4,1,.035],[.4,-1,.035],[.65,1,.03],[.65,-1,.03]],.03),
  oak:oakBlade,
  beech:(x,y)=>ovate(x,y,.75,.85,.27,.035,9,.85),
  birch:(x,y)=>ovate(x,y,.45,1.15,.34,.07,7,.9),
  aspen:(x,y)=>{const dy=y-.45,rho=hypot(x,dy),th=atan2(x,dy),r=(.46+.07*pow(max(0,cos(th)),6))*(1-.04*tooth(abs(th)/PI,14));return {d:max((r-rho)*.85,.012-abs(x)-(y>.1?1:0)-(y<0?1:0)),vein:max(1-sstep(.008,.022,abs(x)),(1-sstep(.008,.02,abs(abs(x)*.6-(y-.1)*.55)))*.6)}}
}
// Shape tables: 160 samples over x -.6...6, y -.05..1.05
const LN=160,tables={}
function table(sp){
  if(tables[sp])return tables[sp]
  const t=new Float32Array(LN*LN*2)
  for(let j=0;j<LN;j++)for(let i=0;i<LN;i++){const s=shapes[sp]((i/(LN-1)-.5)*1.2,j/(LN-1)*1.1-.05);t[(j*LN+i)*2]=s.d;t[(j*LN+i)*2+1]=s.vein}
  return tables[sp]=t
}

// ---------------------------------------------------------------- growth
// Card frame: x right, y from the socket to the tip, z toward the outside.
// prims: leaf {k:0,p,t,w,L,sp,seed,tone,c,fold,curl} stem {k:1,a,b,ra,rb,tone} needle {k:2,a,b,r,tip}
// species: blade length m, petiole, side angle, node step, layout, spread of the
// blades (wide: every one catches the sun at its own angle, that is what breaks a
// crown up into single lights), share of them that hang
const kinds={
  sugar:{L:.108,pet:.05,ang:.9,node:.043,opp:true,tilt:1.05,hang:.32,more:.62,fan:.92},
  red:{L:.086,pet:.046,ang:.85,node:.035,opp:true,tilt:1.1,hang:.34,more:.66,fan:.78},
  oak:{L:.134,pet:.026,ang:.95,node:.036,opp:false,tilt:1.,tuft:6,hang:.26,more:.45,fan:1.3},
  beech:{L:.086,pet:.01,ang:1.05,node:.021,opp:false,tilt:.8,hang:.2,more:.8,fan:.76},
  birch:{L:.064,pet:.022,ang:.95,node:.0175,opp:false,tilt:1.15,hang:.45,more:.74,fan:.78},
  aspen:{L:.054,pet:.04,ang:.9,node:.0195,opp:false,tilt:1.25,hang:.5,more:.64,fan:.72}
}
function leaf(out,sp,p,d,k,R,seed,c){
  const pd=norm(add(d,jit(R,.3))),e=add(p,pd,k.pet*(.6+.7*R()))
  if(k.pet>.02)out.push({k:1,a:p,b:e,ra:.0009,rb:.0008,tone:.42})
  // Blades face the light outside the crown; some hang from their stalk and show
  // an edge. Every blade is folded along its rib and curls at the tip, in October
  // more than in June: flat ones look cut out of paper.
  const hangs=R()<k.hang,t=norm(add(add(pd,jit(R,.35)),hangs?[0,-.1,-1.1*R()]:[0,0,-.14])),n=norm(add([0,hangs?.7:.24,hangs?.6:1],jit(R,k.tilt)))
  const w=norm(cross(t,n)),dry=R()
  out.push({k:0,p:e,t,w,L:k.L*(.66+.5*R()),sp,seed:clamp(seed*.4+.6*R()),tone:R(),c,fold:.12+.75*dry*dry*(.5+R()),curl:(.15+.5*dry)*(R()<.8?-1:1)})
}
// One twig of this year and last: leaves at its nodes, a tuft at the end, a few
// short side shoots. lift: how far it climbs out of the plane of the card.
function twig(out,sp,p,d,len,R,seed,shoots=true,plane=[0,0,1]){
  const k=kinds[sp],pts=stem(out,p,d,len,.0012+.0022*len,.0011,add([0,0,-.1],jit(R,.3)),R,max(3,round(len*12)))
  const c=add(along(pts,.6)[0],[0,0,-.4*len]);let side=R()<.5?1:-1
  for(let s=len*(shoots?.24+.12*R():.2);s<len-.4*k.node;s+=k.node*(.75+.6*R())){
    const t=s/len,[q,h]=along(pts,t)
    for(const sd of k.opp?[-1,1]:[side]){
      if(R()<.1)continue
      const a=k.ang*(.7+.6*R())*(1-.3*t),nd=add(rot(h,norm(add(plane,jit(R,.35))),sd*a),plane,(R()-.4)*.7)
      if(shoots&&t<.8&&R()<k.more)twig(out,sp,q,nd,(.09+.2*(1-t))*(.6+.7*R())*len/.45,R,clamp(seed*.55+.45*R()),false,plane)
      else leaf(out,sp,q,nd,k,R,seed,c)
    }
    side=-side
  }
  const [q,h]=along(pts,1)
  for(let i=0,n=k.tuft??3;i<n;i++)leaf(out,sp,q,add(rot(h,plane,((i+.5)/n-.5)*(k.tuft?2.5:1.6)),plane,(R()-.5)*.5),k,R,seed,c)
}
// A bough of two metres as it is: its leaves stand in clumps at the ends of the
// side branches, air between them, the first third is bare wood.
function bough(out,sp,R,len=2.05,lean=0){
  const seed=.25+.5*R(),fan=kinds[sp].fan,axis=stem(out,[0,.01,0],[sin(lean),cos(lean),0],len,.011,.0025,[(R()-.5)*.35,0,-.12],R,10,.3);let side=R()<.5?1:-1
  for(let s=.2*len;s<len;s+=.15*sqrt(fan)*(.7+.7*R())){
    const t=s/len,[q,h]=along(axis,t);side=R()<.2?side:-side
    const l=(.95*(1-t)+.24)*(.65+.55*R()),a=side*(.62+.42*R())*(1-.25*t),v=add(rot(h,[0,0,1],a),[0,0,(R()-.45)*.7])
    const lat=stem(out,q,v,l,.0045*(1-.5*t),.0016,[-v[0]*.12,.15,-.14],R,6,.3);let s2=R()<.5?1:-1
    for(let u=max(.12,.3*l);u<l-.05;u+=.115*fan*(.7+.7*R())){
      const [g,hh]=along(lat,u/l);s2=-s2
      twig(out,sp,g,add(rot(hh,[0,0,1],s2*(.5+.5*R())),[0,0,(R()-.4)*.8]),(.16+.24*(1-u/l))*(.75+.5*R()),R,clamp(seed*.6+.4*R()),false)
    }
    const [g,hh]=along(lat,1);twig(out,sp,g,hh,.24*(.8+.4*R()),R,clamp(seed*.6+.4*R()),false)
  }
  const [q,h]=along(axis,1);twig(out,sp,q,h,.26,R,seed,false)
}
// ---------------------------------------------------------------- cells
// Each returns a list of pictures {prims, span (m over the width), x, y, w, h
// (texels), and options of draw()}
const TWIG=.6
const hard=(sp,seed)=>i=>{
  if(i<2)return [0,1,2,3].map(j=>{
    const R=rng(seed+i*131+j*37),out=[],lean=(R()-.5)*.35
    twig(out,sp,[-lean*.12,.004,0],[sin(lean),cos(lean),0],.46+.05*R(),R,.25+.5*R())
    return {prims:out,span:TWIG,x:j%2*S/2,y:(j>>1)*S/2,w:S/2,h:S/2,margin:.12,open:true}
  })
  const R=rng(seed+i*131),out=[];bough(out,sp,R,2.05,(R()-.5)*.12)
  return [{prims:out,span:2.2,margin:.3,open:true}]
}
// Leafless hardwood twigs (snow, past peak): finer and finer forks.
function fork(out,p,d,len,r,lvl,R,n=6){
  const pts=stem(out,p,d,len,r,r*.5,jit(R,.3),R,max(3,round(len*7)),.3)
  if(lvl>0)for(let s=.22*len;s<len;s+=len/(lvl>1?n+1:n)*(.7+.6*R())){
    const t=s/len,[q,h]=along(pts,t)
    fork(out,q,add(rot(h,[0,0,1],(R()<.5?-1:1)*(.5+.42*R())),[0,0,(R()-.5)*.8]),len*(.6-.3*t)*(.7+.5*R()),r*.52,lvl-1,R,n)
  }
}
const bareCells=i=>{
  if(i===1)return [{fleck:true}]
  if(i===0)return [0,1,2,3].map(j=>{const R=rng(977+j*37),out=[],a=(R()-.5)*.3;fork(out,[-a*.1,.004,0],[sin(a),cos(a),0],.47,.0036,2,R,6);return {prims:out,span:TWIG,x:j%2*S/2,y:(j>>1)*S/2,w:S/2,h:S/2,margin:.12,open:true}})
  const R=rng(1013+i*37),out=[]
  // the bough of the middle crowns without its leaves
  const axis=stem(out,[0,.01,0],[0,1,0],2.,.0125,.003,[(R()-.5)*.35,0,-.1],R,10,.3);let side=1
  for(let s=.3;s<2.;s+=.125*(.7+.7*R())){const t=s/2.,[q,h]=along(axis,t);side=R()<.2?side:-side;fork(out,q,add(rot(h,[0,0,1],side*(.6+.4*R())),[0,0,(R()-.5)*.7]),(.92*(1-t)+.2)*(.65+.55*R()),.0056*(1-.5*t),2,R,6)}
  return [{prims:out,span:2.2,margin:.3,open:true}]
}
// Two maple leaves that stand alone, for the raked piles of the yards (real-siepi.js
// FOGLIA): in the lower corners of the first twig, where no card of a tree reaches.
const sole=(x,seed)=>{const R=rng(seed),a=(R()-.5)*.3;return {prims:[{k:1,a:[0,.004,0],b:[0,.018,0],ra:.0012,rb:.001,tone:.42},{k:0,p:[0,.016,0],t:norm([sin(a),cos(a),-.05]),w:norm([cos(a),-sin(a),0]),L:.116,sp:'sugar',seed:.45,tone:.5,c:[0,.07,-.3],fold:.12,curl:.12}],span:.15,x,y:206,w:50,h:50,margin:0,open:true,wipe:true}}
const acero=i=>i?hard('sugar',307)(i):[...hard('sugar',307)(i),sole(0,5),sole(206,9)]
const table2=[[hard('oak',101),hard('beech',211)],[acero,hard('red',401)],[hard('birch',503),hard('aspen',601)],[conifer('hemlock',701),conifer('pine',809)],[conifer('fir',907),bareCells]]

// ---------------------------------------------------------------- drawing
function draw(A,B,prims,span,o){
  // o: map(p)->[x,y,z] metres; x, y, w, h: texels of the target window
  const w0=o.w??S,hh=o.h??S,ox=o.x??0,oy=o.y??0,px=w0/span,m=o.map??(p=>p),mv=o.vec??m
  const X=p=>ox+w0*.5+p[0]*px,Y=p=>oy+hh-(o.strip?0:2)-p[1]*px
  // light through the spray: leaf area on a coarse grid, integrated toward
  // the sky, the outside and both sides
  const G=26,den=new Float32Array(G*G*G),gs=G/span
  const cellOf=q=>{const i=floor(q[0]*gs+G/2),j=floor(q[1]*gs),k=floor(q[2]*gs+G/2);return i<0||j<0||k<0||i>=G||j>=G||k>=G?-1:(k*G+j)*G+i}
  // nothing is cut off by the cell border: a leaf or shoot that would cross it
  // (or a wavy margin inside it) is not drawn, so every card ends in leaves
  const wavy=(a,b)=>.035+.05*vnoise(a*5+3,b*5)+.03*vnoise(a*13,b*13+7)
  const inside=(q,L)=>{const x=abs(q[0])/span,y=q[1]/span,yt=hh/px/span;return x+L*.5/span<.5-(o.margin??.4)*wavy(q[1],1)&&y+L*.5/span<yt-(o.margin??.4)*wavy(q[0],5)&&(o.strip?y-L*.5/span>.006:o.open?y-L*.3/span>.004:o.centre?y-L*.4/span>.03+.09*wavy(q[0],9)*8:y-L*.4/span>(.62+.5*wavy(q[0],9))*pow(max(0,x-.05),1.25)*1.35)}
  prims=prims.filter(q=>q.k===1?(q.ra>.0022&&!o.centre||inside(m(q.b),.01)):q.k===0?inside(add(m(q.p),mv(q.t),q.L*.5),q.L*.9):inside(m(q.b),0))
  const list=prims.map(q=>{
    const e={...q}
    if(q.k===0){e.p=m(q.p);e.t=mv(q.t);e.w=mv(q.w);e.c=m(q.c);e.m=add(e.p,e.t,q.L*.5)}
    else{e.a=m(q.a);e.b=m(q.b);e.m=add(e.a,add(e.b,e.a,-1),.5)}
    const c=cellOf(e.m);if(c>=0)den[c]+=q.k===0?q.L*q.L*.5:q.k===2?hypot(...add(q.b,q.a,-1))*.0011:.0002
    return e
  })
  const cellA=1/(gs*gs)
  const dirs=[[0,.35,1,1],[0,1,.35,1],[.8,.4,.5,.7],[-.8,.4,.5,.7],[0,-.5,.8,.35]].map(d=>[...norm(d),d[3]])
  for(const e of list){
    let s=0,w=0
    for(const d of dirs){
      let od=0
      for(let i=1;i<9;i++){const c=cellOf(add(e.m,d,i*.85/gs));if(c>=0)od+=den[c]/cellA}
      s+=d[3]*exp(-.62*od);w+=d[3]
    }
    e.ao=pow(s/w,1.35)
    if(o.hang){let od=0;for(let i=1;i<6;i++){const c=cellOf(add(e.m,[0,1,0],i*.7/gs));if(c>=0)od+=den[c]/cellA}e.sky=exp(-2.6*od)}
  }
  list.sort((a,b)=>a.m[2]-b.m[2])
  let zmin=1e9,zmax=-1e9;for(const e of list){zmin=min(zmin,e.m[2]);zmax=max(zmax,e.m[2])}
  const x0=ox+1,x1=ox+w0-1,y0=oy+1,y1=oy+hh-1
  const put=(x,y,a,r,g,b,nx,ny,ao,z,sky)=>{
    if(x<x0||x>=x1||y<y0||y>=y1||a<=0)return
    const k=(y*S+x)*4,old=A[k+3],na=a+old*(1-a),w=a/na
    A[k]+=(r-A[k])*w;A[k+1]+=(g-A[k+1])*w;A[k+2]+=(b-A[k+2])*w;A[k+3]=na
    B[k]+=(nx-B[k])*w;B[k+1]+=(ny-B[k+1])*w;B[k+2]+=(ao-B[k+2])*w;B[k+3]+=((sky??(z-zmin)/max(1e-6,zmax-zmin))-B[k+3])*w
  }
  const strip=(a,b,ra,rb,fn)=>{
    // projected tapered capsule; thin ones keep a minimum width and pay in alpha
    const ax=X(a),ay=Y(a),bx=X(b),by=Y(b),r0=max(.55,ra*px),r1=max(.55,rb*px),thin=min(1,(ra+rb)*px/(r0+r1)*1.25+.18)
    const ex=bx-ax,ey=by-ay,l2=max(1e-6,ex*ex+ey*ey)
    for(let y=floor(min(ay,by)-r0-1);y<=ceil(max(ay,by)+r0+1);y++)for(let x=floor(min(ax,bx)-r0-1);x<=ceil(max(ax,bx)+r0+1);x++){
      const qx=x+.5-ax,qy=y+.5-ay,t=clamp((qx*ex+qy*ey)/l2),cx=qx-ex*t,cy=qy-ey*t,d=hypot(cx,cy),r=r0+(r1-r0)*t,al=clamp(r-d+.5)*thin
      if(al>0)fn(x,y,al,t,clamp(d/r)*((cx*ey-cy*ex)>0?1:-1),ex/sqrt(l2),ey/sqrt(l2))
    }
  }
  for(const e of list){
    if(e.k===1){
      strip(e.a,e.b,e.ra,e.rb,(x,y,al,t,u,dx,dy)=>put(x,y,al,.5,e.tone*(1-.3*abs(u))+.06*vnoise(x*.4,y*.4),1,.5+.42*u*dy,.5+.42*u*dx,e.ao*.9,e.m[2],e.chi??(e.sky===undefined?undefined:e.sky*.8)))
      continue
    }
    if(e.k===2){
      const g=.5+.12*(hash(e.a[0]*97,e.a[1]*89)-.5),v=norm(add(e.b,e.a,-1))
      // needles light like the brush they stand in: normal leans outward
      const nx=.5+.45*v[0],ny=.5+.45*v[1]
      strip(e.a,e.b,e.r,e.r*.6,(x,y,al,t)=>put(x,y,al*.85,e.tip*(.35+.65*t),g*(.62+.6*t)*(.8+.35*e.ao),0,nx,ny,e.ao*(.45+.55*t),e.m[2],e.chi??e.sky))
      continue
    }
    // A blade: two halves that meet at the rib at an angle (fold), its tip bent
    // away from the plane (curl). x' = t y + b y^2 + w_half x, in leaf lengths.
    const T=table(e.sp),L=e.L*px,b3=cross(e.w,e.t),up=b3[2]<0?-1:1
    const bx=X(e.p),by=Y(e.p),tx=e.t[0]*L,ty=-e.t[1]*L,cx=b3[0]*up*e.curl*L*.5,cy=-b3[1]*up*e.curl*L*.5
    const half=[-1,1].map(s=>{const w=rot(e.w,e.t,s*e.fold*-up);return {s,w,x:w[0]*L,y:-w[1]*L}})
    // about one blade in seven is curled or shows its pale back
    const odd=hash(e.p[0]*53+1,e.p[1]*61),pale=odd>.86?1:0,val=(.68+.62*e.tone)*(odd<.1?.66:1)
    const R=L*.85,mx=bx+tx*.5+cx*.3,my=by+ty*.5+cy*.3,puff=norm(add(e.m,e.c,-1))
    // the blade shades what lies under it, a little toward the socket
    const drop=L*.1
    const solve=(qx,qy,h)=>{const det=h.x*ty-h.y*tx;if(abs(det)<L*.9)return null;let ly=0,lx=0;for(let i=0;i<3;i++){const ux=qx-cx*ly*ly,uy=qy-cy*ly*ly;lx=(ux*ty-uy*tx)/det;ly=clamp((h.x*uy-h.y*ux)/det,-.3,1.3)}return [lx,ly,det]}
    for(let y=max(y0,floor(my-R+drop));y<=min(y1-1,ceil(my+R+drop));y++)for(let x=max(x0,floor(mx-R));x<=min(x1-1,ceil(mx+R));x++){
      const o4=(y*S+x)*4;if(A[o4+3]<.05)continue
      for(const h of half){const r=solve(x+.5-bx,y+.5-by-drop,h);if(!r||r[0]*h.s<0)continue
        const fi=(r[0]/1.2+.5)*(LN-1),fj=(r[1]+.05)/1.1*(LN-1);if(fi<0||fj<0||fi>LN-1.01||fj>LN-1.01)continue
        B[o4+2]*=1-.55*sstep(-.07,.05,T[(floor(fj)*LN+floor(fi))*2]);break}
    }
    for(let y=max(y0,floor(my-R));y<=min(y1-1,ceil(my+R));y++)for(let x=max(x0,floor(mx-R));x<=min(x1-1,ceil(mx+R));x++)for(const h of half){
      const r=solve(x+.5-bx,y+.5-by,h);if(!r)continue
      const [lx,ly,det]=r;if(lx*h.s<-.004)continue
      const fi=(lx/1.2+.5)*(LN-1),fj=(ly+.05)/1.1*(LN-1)
      if(fi<0||fj<0||fi>LN-1.01||fj>LN-1.01)continue
      const i=floor(fi),j=floor(fj),u=fi-i,v=fj-j,k=(j*LN+i)*2,scale=abs(det)/max(hypot(tx,ty),hypot(h.x,h.y))
      const d=(T[k]*(1-u)+T[k+2]*u)*(1-v)+(T[k+LN*2]*(1-u)+T[k+LN*2+2]*u)*v
      const al=clamp(d*scale/.9+.5);if(al<=0)continue
      const vein=(T[k+1]*(1-u)+T[k+3]*u)*(1-v)+(T[k+LN*2+1]*(1-u)+T[k+LN*2+3]*u)*v
      const nz=fbm(lx*8+e.seed*40,ly*8),edge=1-sstep(0,.1,d)
      const ramp=clamp(.2+.4*edge+.2*ly+.35*(nz-.5)-.25*vein+.2*(e.tone-.5))
      let g=.5*val*(1+.3*(nz-.5)+.28*vein-.2*edge)
      // the pale, matt underside
      if(pale)g=g*.6+.36
      // the normal of this half at this place, a little of the roundness of its cluster
      let n=norm(cross(h.w,add(e.t,b3,up*e.curl*ly)));if(n[2]<0)n=[-n[0],-n[1],-n[2]]
      n=norm(add(n,puff,.14))
      put(x,y,al,e.seed,clamp(g),ramp*.4,clamp(.5+.5*n[0]),clamp(.5+.5*n[1]),e.ao,e.m[2]);break
    }
  }
}
// Snow on a bough seen from above: a rounded ridge along the axis and along
// every side twig, open between them. No two twigs carry the same load: some
// have shed theirs. Height 0..1, 1 on the axis.
function drift(h,prims,span,o={}){
  const w0=o.w??S,hh=o.h??S,oy=o.y??0,px=w0/span,m=o.map??(p=>p);let end=[0,0,0],load=1
  const X=p=>w0*.5+p[0]*px,Y=p=>oy+hh-(o.strip?0:2)-p[1]*px
  for(const e of prims)if(e.k===1){
    const q={...e,a:m(e.a),b:m(e.b)},main=q.tone<.27,lat=q.tone<.29
    if(lat&&!main&&hypot(q.a[0]-end[0],q.a[1]-end[1])>1e-4)load=.45+.75*hash(q.a[0]*91.7,q.a[1]*77.3)
    if(lat)end=q.b
    const wide=main?.034:lat?.024+.012*load:.013,peak=main?1:min(1,load)*(lat?1:.62),ax=X(q.a),ay=Y(q.a),bx=X(q.b),by=Y(q.b)
    const r=wide*px*(o.strip?.6:1)*(.75+.5*vnoise(ax*.09+3,ay*.09)),ex=bx-ax,ey=by-ay,l2=max(1e-6,ex*ex+ey*ey)
    for(let y=max(oy,floor(min(ay,by)-r));y<=min(oy+hh-1,ceil(max(ay,by)+r));y++)for(let x=max(0,floor(min(ax,bx)-r));x<=min(S-1,ceil(max(ax,bx)+r));x++){
      const t=clamp(((x+.5-ax)*ex+(y+.5-ay)*ey)/l2),d=hypot(x+.5-ax-ex*t,y+.5-ay-ey*t)/r;if(d>=1)continue
      const v=peak*sqrt(1-d*d),k=y*S+x;if(v>h[k])h[k]=v
    }
  }
  return h
}
// Leaves thrown on each other, newest on top, each with its own number: the ray
// of the sun through a crown ends at the leaf that number stands for.
function flecks(A){
  const N=448,rim=32,R=rng(4242),layer=(size,sp,count,stretch)=>{
    const f=new Float32Array(N*N),T=table(sp)
    for(let q=0;q<count;q++){
      const x=R()*N,y=R()*N,a=R()*6.2832,L=size*(.7+.6*R()),c=cos(a),s=sin(a),sq=stretch*(.45+.55*R()),v=R()
      for(let j=-ceil(L);j<=L;j++)for(let i=-ceil(L);i<=L;i++){
        const lx=(c*i+s*j)/L/sq,ly=(-s*i+c*j)/L+.5;if(abs(lx)>=.58||ly<=-.04||ly>=1.04)continue
        if(T[(floor((ly+.05)/1.1*(LN-1))*LN+floor((lx/1.2+.5)*(LN-1)))*2]>0)f[((floor(y+j)+N*4)%N)*N+(floor(x+i)+N*4)%N]=v
      }
    }
    return f
  }
  const a=layer(40,'sugar',5200,1),b=layer(150,'aspen',900,1.1),c=layer(30,'birch',9000,1)
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const k=((y-rim+N)%N)*N+(x-rim+N)%N,o=(y*S+x)*4;A[o]=a[k];A[o+1]=b[k];A[o+2]=c[k];A[o+3]=1}
}
function bake(row,col){
  const A=new Float32Array(S*S*4),B=new Float32Array(S*S*4),pics=table2[row][col>>2](col&3)
  for(let i=0;i<S*S;i++){B[i*4]=.5;B[i*4+1]=.55;B[i*4+2]=.5;B[i*4+3]=.5}
  if(pics[0].fleck){flecks(A);return {A,B,snow:null,flat:true}}
  for(const c of pics){if(c.wipe)for(let y=c.y;y<c.y+c.h;y++)for(let x=c.x;x<c.x+c.w;x++)A[(y*S+x)*4+3]=0;draw(A,B,c.prims,c.span,c)}
  const white=(row===3||row===4&&col<4)&&col%4===0
  if(!white)return {A,B,snow:null}
  const snow=new Float32Array(S*S);for(const c of pics)drift(snow,c.prims,c.span,c)
  return {A,B,snow}
}
// Push-pull so the mips never mix leaf edges with black.
function bleed(buf){
  const levels=[{w:S,data:buf}]
  for(let w=S;w>1;w>>=1){
    const src=levels.at(-1).data,n=w>>1,d=new Float32Array(n*n*5)
    const st=levels.length===1?4:5
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      let sw=0;const a=[0,0,0,0]
      for(const [i,j] of [[0,0],[1,0],[0,1],[1,1]]){const k=((y*2+j)*w+x*2+i)*st,wt=levels.length===1?weight[(y*2+j)*w+x*2+i]:src[k+4];for(let c=0;c<4;c++)a[c]+=src[k+c]*wt;sw+=wt}
      const k=(y*n+x)*5;for(let c=0;c<4;c++)d[k+c]=sw>0?a[c]/sw:0;d[k+4]=min(1,sw)
    }
    levels.push({w:n,data:d})
  }
  for(let l=levels.length-2;l>=0;l--){
    const {w,data}=levels[l],up=levels[l+1],st=l?5:4
    for(let y=0;y<w;y++)for(let x=0;x<w;x++){
      const k=(y*w+x)*st,a=l?data[k+4]:weight[y*w+x];if(a>=1)continue
      const u=((y>>1)*up.w+(x>>1))*5
      for(let c=0;c<4;c++)data[k+c]=data[k+c]*a+up.data[u+c]*(1-a)
      if(l)data[k+4]=1
    }
  }
}
let weight
function finish({A,B,snow}){
  weight=new Float32Array(S*S);for(let i=0;i<S*S;i++)weight[i]=A[i*4+3]
  bleed(A);bleed(B)
  if(snow)for(let i=0;i<S*S;i++)B[i*4+3]=snow[i]
  const a=new Uint8Array(S*S*4),b=new Uint8Array(S*S*4)
  for(let i=0;i<S*S*4;i++){a[i]=round(clamp(i%4===3?weight[i>>2]:A[i])*255);b[i]=round(clamp(B[i])*255)}
  let c=0;for(let i=0;i<S*S;i++)if(weight[i]>.5)c++
  return {a,b,cover:c/S/S}
}

if(!isMainThread){
  parentPort.on('message',([row,col])=>{const r=finish(bake(row,col));parentPort.postMessage({row,col,...r},[r.a.buffer,r.b.buffer])})
}else{
  const out=Buffer.alloc(W*H*4),nor=Buffer.alloc(W*H*4),jobs=[],t0=Date.now(),cover=[]
  const only=process.env.ONLY?.split(',').map(s=>s.split(':').map(Number))
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)if(!only||only.some(o=>o[0]===r&&(o[1]===undefined||o[1]===c)))jobs.push([r,c])
  const total=jobs.length
  await new Promise(done=>{
    let left=total
    for(let i=0;i<min(total,max(2,os.cpus().length-6));i++){
      const w=new Worker(new URL(import.meta.url))
      const next=()=>{const j=jobs.shift();if(j)w.postMessage(j);else w.terminate()}
      w.on('message',m=>{
        for(let y=0;y<S;y++){const o=((m.row*S+y)*W+m.col*S)*4;out.set(m.a.subarray(y*S*4,(y+1)*S*4),o);nor.set(m.b.subarray(y*S*4,(y+1)*S*4),o)}
        cover.push(`${m.row}:${m.col} ${m.cover.toFixed(2)}`)
        if(!--left)done();next()
      })
      w.on('error',e=>{console.error(e);process.exit(1)});next()
    }
  })
  const T=new Int32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c})
  const crc=b=>{let c=-1;for(let i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return (c^-1)>>>0}
  const chunk=(t,d)=>{const o=Buffer.alloc(12+d.length);o.writeUInt32BE(d.length,0);o.write(t,4,'latin1');d.copy(o,8);o.writeUInt32BE(crc(o.subarray(4,8+d.length)),8+d.length);return o}
  // row filter 1 (left) halves the size of the bled margins; the readers undo it
  const png=(file,buf,w,h)=>{
    const raw=Buffer.alloc((w*4+1)*h)
    for(let y=0;y<h;y++){const r=y*(w*4+1),o=y*w*4;raw[r]=1;for(let x=0;x<w*4;x++)raw[r+1+x]=(buf[o+x]-(x>3?buf[o+x-4]:0))&255}
    const i=Buffer.alloc(13);i.writeUInt32BE(w,0);i.writeUInt32BE(h,4);i[8]=8;i[9]=6
    // (written in temp/ and moved when complete: a server that watches the target
    // folder stops at a locked, half-written file)
    const dir=new URL('../temp/',import.meta.url),tmp=new URL('png-'+process.pid+'.tmp',dir);mkdirSync(dir,{recursive:true})
    writeFileSync(tmp,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',i),chunk('IDAT',deflateSync(raw,{level:7})),chunk('IEND',Buffer.alloc(0))]))
    // (a page that loads the old picture right now holds it for a moment)
    for(let i=0;;i++)try{renameSync(tmp,file);break}catch(e){if(i>6){copyFileSync(tmp,file);rmSync(tmp);break}Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,250)}
  }
  // OUT=<folder>/ writes the two pictures there instead (to try them out)
  const dst=process.env.OUT?new URL('file:///'+process.env.OUT.replace(/\\/g,'/').replace(/\/?$/,'/')):new URL('../public/surface/',import.meta.url)
  if(!only){png(new URL('foglie.png',dst),out,W,H);png(new URL('foglie-n.png',dst),nor,W,H)}
  if(process.argv[2]){
    // review sheet: rough October colours, lit from the upper left
    const p=Buffer.alloc(W*H*4)
    for(let i=0;i<W*H;i++){
      const row=floor(i/W/S),col=floor(i%W/S),con=row===3||row===4&&col<4,a=out[i*4+3]/255,sd=out[i*4]/255,g=out[i*4+1]/255,wd=out[i*4+2]>140
      if(row===4&&col===5){p[i*4]=out[i*4];p[i*4+1]=out[i*4+1];p[i*4+2]=out[i*4+2];p[i*4+3]=255;continue}
      const nx=nor[i*4]/127.5-1,ny=nor[i*4+1]/127.5-1,ao=nor[i*4+2]/255,nz=sqrt(max(0,1-nx*nx-ny*ny)),l=(.3+.9*max(0,-.45*nx+.55*ny+.7*nz))*ao*1.5
      const h=clamp(.42+(sd-.5)*.8);let c=con?[.1+.12*sd,.17+.16*sd,.09+.05*sd]:h<.3?[.42,.5,.14]:h<.55?[.85,.6,.12]:h<.75?[.8,.36,.08]:[.62,.14,.06]
      if(wd)c=[.32,.27,.23]
      for(let k=0;k<3;k++)p[i*4+k]=round(255*pow(clamp(.62*(1-a)*.5+a*c[k]*g*2*l),1/2.2));p[i*4+3]=255
    }
    png(process.argv[2],p,W,H)
  }
  console.log('foglie:',total,'cells',((Date.now()-t0)/1000).toFixed(1)+' s','cover',cover.sort().join('  '))
}
