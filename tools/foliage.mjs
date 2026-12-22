// Procedural leaf atlas for the near trees (vegetation.js, arbor.js).
// node tools/foliage.mjs  ->  public/surface/foliage.png, foliage-n.png
// 2048 x 2048, 4 x 4 cells of 512. Rows: 0 oak slot (red oak | beech),
// 1 maple (sugar | red), 2 birch slot (paper birch | quaking aspen),
// 3 conifers (hemlock | balsam fir). Columns 0-1 single twig sprays (the
// twig enters at the bottom centre), columns 2-3 branch-end clumps of the
// same species for the middle distance.
// foliage.png   R per-leaf hue seed, G albedo (veins, mottling), B woody
//               twig/petiole mask, A coverage (soft, for hashed alpha)
// foliage-n.png R,G card-space normal slope, B senescence ramp (0..0.75)
//               with brown necrotic spots above 0.8, A opaque
import {deflateSync} from 'node:zlib'
import {writeFileSync,readFileSync,existsSync} from 'node:fs'

const SIZE=2048,S=512
const A=new Float32Array(SIZE*SIZE*4),B=new Float32Array(SIZE*SIZE*4)
for(let i=0;i<SIZE*SIZE;i++){B[i*4]=.5;B[i*4+1]=.5;B[i*4+2]=.4}
const {sin,cos,abs,min,max,sqrt,atan2,PI,pow,floor,hypot}=Math
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const hash=(x,y)=>{const s=sin(x*127.1+y*311.7)*43758.5453;return s-floor(s)}
function vnoise(x,y){const ix=floor(x),iy=floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy)
  const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1)
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
const fbm=(x,y)=>.5*vnoise(x,y)+.3*vnoise(x*2.1+5,y*2.1+3)+.2*vnoise(x*4.3+1,y*4.3+9)

// ---------------------------------------------------------------- shapes
// Leaf space: petiole joint at the origin, tip at (0,1), x across. Each
// shape returns {d: inside distance in leaf units, vein: 0..1, edge: 0..1}.
const tooth=(t,n)=>{const f=t*n-floor(t*n);return f<.75?f/.75:(1-f)/.25}
function ovate(x,y,p,q,W,teeth,teeth2,veinN,veinSlope){
  if(y<=0||y>=1)return {d:-min(abs(y),abs(y-1))-abs(x),vein:0,edge:1}
  const m=pow(p/(p+q),p)*pow(q/(p+q),q)
  let hw=W*pow(y,p)*pow(1-y,q)/m
  if(teeth)hw*=1-teeth*tooth(y,veinN*2)-teeth2*tooth(y,veinN*4.3)
  const d=(hw-abs(x))*.85
  const ax=abs(x)
  let vein=1-sstep(.006,.016,ax-.004*(1-y))
  const s=(y-ax*veinSlope)*veinN
  const lat=abs(s-floor(s+.5))/veinN
  vein=max(vein,(1-sstep(.0035,.009,lat))*sstep(.01,.03,ax)*(1-sstep(.85,1,ax/hw))*.7)
  return {d,vein,edge:ax/max(hw,1e-4)}
}
function polar(x,y,cy,R,lobes){
  const dy=y-cy,rho=hypot(x,dy),th=atan2(x,dy)
  const r=R(th)
  let vein=0
  for(const a of lobes){const da=abs(((th-a+PI)%(2*PI)+2*PI)%(2*PI)-PI);vein=max(vein,1-sstep(.007,.02,rho*sin(min(da,1.5))+(da>1.5?1:0)))}
  vein=max(vein,(1-sstep(.006,.016,abs(x)))*(y<cy?1:0)*(y>0?1:0))
  return {d:(r-rho)*.8,vein,edge:rho/max(r,1e-4)}
}
const bump=(d,w,p)=>pow(max(0,1-abs(d)/w),p)
// Tapered capsule (lobe, tooth) from a to b: inside distance and the
// distance to its axis (vein).
function cone(x,y,ax,ay,bx,by,r0,r1){
  const ex=bx-ax,ey=by-ay,t=clamp(((x-ax)*ex+(y-ay)*ey)/(ex*ex+ey*ey))
  const dx=x-ax-ex*t,dy=y-ay-ey*t,dist=hypot(dx,dy)
  return [r0+(r1-r0)*t-dist,dist+(t>=1?hypot(x-bx,y-by):0)]
}
const smax=(a,b,k)=>{const h=clamp(.5+.5*(a-b)/k);return b+(a-b)*h+k*h*(1-h)}
// Union of lobes, each lobe with optional side teeth. lobes: [cx,cy,tx,ty,r0]
function lobed(x,y,body,lobes,teeth,k){
  let d=-1,vein=0,edgeD=1
  for(const [cx,cy,tx,ty,r0] of lobes){
    const [ld,ax]=cone(x,y,cx,cy,tx,ty,r0,.008)
    d=smax(d,ld,k)
    vein=max(vein,1-sstep(.006,.016,ax))
    if(teeth){
      const ex=tx-cx,ey=ty-cy,L=hypot(ex,ey),nx=-ey/L,ny=ex/L
      for(const [t,s,len] of teeth){
        const px=cx+ex*t,py=cy+ey*t,w=r0*(1-t)+.008*t
        const fx=px+(nx*s*.8+ex/L*.6)*(w+len),fy=py+(ny*s*.8+ey/L*.6)*(w+len)
        d=smax(d,cone(x,y,px,py,fx,fy,w*.7,.006)[0],k*.5)
      }
    }
  }
  if(body)d=smax(d,body[2]-hypot(x-body[0],y-body[1]),k)
  // petiole into the base sinus
  const [pd]=cone(x,y,0,0,0,body?body[1]:.1,.014,.012)
  d=max(d,pd)
  return {d,vein,edge:clamp(1-d/.12)}
}
const sugarLobes=[[0,.26,0,.92,.17],[0,.26,.4,.68,.14],[0,.26,-.4,.68,.14],[0,.24,.38,.2,.09],[0,.24,-.38,.2,.09]]
const redLobes=[[0,.24,0,.94,.2],[0,.24,.36,.62,.15],[0,.24,-.36,.62,.15],[0,.2,.2,.13,.06],[0,.2,-.2,.13,.06]]
const oakLobes=[[0,.02,0,.8,.13],[0,.72,0,1,.08]]
for(const [y,l,r] of [[.2,.24,.085],[.38,.36,.1],[.56,.36,.1],[.73,.27,.085]])for(const s of [-1,1])oakLobes.push([0,y,s*l*.82,y+l*.6,r])
const shapes={
  sugar:(x,y)=>lobed(x,y,[0,.27,.2],sugarLobes,[[.55,1,.07],[.55,-1,.07],[.25,1,.05],[.25,-1,.05]],.05),
  red:(x,y)=>{
    const s=lobed(x,y,[0,.27,.22],redLobes,[[.4,1,.035],[.4,-1,.035],[.65,1,.03],[.65,-1,.03],[.2,1,.03],[.2,-1,.03]],.02)
    s.d-=.012*tooth(atan2(x,y-.3)/PI+1,22)
    return s
  },
  oak:(x,y)=>lobed(x,y,null,oakLobes,[[.88,1,.025],[.88,-1,.025]],.035),
  beech:(x,y)=>ovate(x,y,.75,.85,.27,.035,0,9,.85),
  birch:(x,y)=>ovate(x,y,.45,1.15,.33,.06,.025,7,.9),
  aspen:(x,y)=>polar(x,y,.4,th=>{
    let r=.44+.07*pow(max(0,cos(th)),6)-.06*pow(max(0,-cos(th)),2)
    return r*(1-.035*tooth(abs(th)/PI,14))},[0,.9,-.9]),
  needle:(x,y)=>{
    if(y<=0||y>=1)return {d:-.05,vein:0,edge:1}
    const hw=.065*pow(sin(PI*clamp(y*.92+.04)),.35)
    return {d:(hw-abs(x))*1,vein:1-sstep(.008,.02,abs(x)),edge:abs(x)/hw}
  }
}

// --------------------------------------------------------------- drawing
function put(ci,cj,px,py,a,r,g,b,nx,ny,ramp){
  // Painter's "over" in a straight-alpha float buffer.
  if(px<0||py<0||px>=S||py>=S||a<=0)return
  const X=cj*S+px,Y=ci*S+py,k=(Y*SIZE+X)*4
  const old=A[k+3],na=a+old*(1-a)
  const w=a/na
  A[k]+= (r-A[k])*w;A[k+1]+=(g-A[k+1])*w;A[k+2]+=(b-A[k+2])*w;A[k+3]=na
  B[k]+=(nx-B[k])*w;B[k+1]+=(ny-B[k+1])*w;B[k+2]+=(ramp-B[k+2])*w
}
// A leaf placed with its petiole joint at (bx,by) px, pointing along ang
// (0 = up in the cell, positive clockwise), length L px.
function leaf(cell,sp,bx,by,ang,L,R){
  const shape=shapes[sp],ca=cos(ang),sa=sin(ang)
  const seed=R(),tone=R(),curl=.6+.8*R(),dry=R()
  // each blade tilts on its own petiole: foreshortened across, with its own
  // normal tilt, so a spray is a 3D tuft and not a coplanar frond
  const needle=sp==='needle',fx=needle?1:.5+.5*R(),tx=needle?0:(R()-.5)*1.3,ty=needle?0:(R()-.5)*.9
  const spots=[],holes=[]
  const nSpots=sp==='needle'?0:floor(pow(R(),2.2)*(sp==='sugar'||sp==='red'?6:4))
  for(let i=0;i<nSpots;i++)spots.push([(R()-.5)*.4,.2+.65*R(),.015+.04*R()*R(),R()<.35&&(sp==='sugar'||sp==='red')])
  if(sp!=='needle'&&R()<.3)for(let i=0,n=1+floor(R()*3);i<n;i++)holes.push([(R()-.5)*.35,.25+.6*R(),.012+.03*R()])
  const bite=sp!=='needle'&&R()<.15?[(R()<.5?-1:1),.3+.5*R(),.06+.06*R()]:null
  const rad=L*1.2
  const x0=floor(bx-rad),x1=Math.ceil(bx+rad),y0=floor(by-rad),y1=Math.ceil(by+rad)
  const wx=cell[1]*7.1+bx*.013,wy=cell[0]*5.3+by*.017
  for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
    const dx=px+.5-bx,dy=by-(py+.5)
    // rotate into leaf space
    const lx=(dx*ca-dy*sa)/(L*fx),ly=(dx*sa+dy*ca)/L
    const s=shape(lx,ly)
    let d=s.d*L
    for(const h of holes)d=min(d,(hypot(lx-h[0],ly-h[1])-h[2])*L)
    if(bite)d=min(d,(hypot(lx-bite[0]*.3,ly-bite[1])-bite[2]-.12)*L)
    const a=clamp(d/1.3+.5)
    if(a<=0)continue
    const n=fbm(lx*9+seed*40,ly*9)
    // senescence: margins, tip and interveinal tissue turn first
    let ramp=clamp(.18+.42*sstep(.35,1,s.edge)+.22*ly+.35*(n-.5)-.3*s.vein+.18*(tone-.5))*.75
    let spot=0
    for(const p of spots){const q=hypot(lx-p[0],ly-p[1])/p[2];spot=max(spot,(1-sstep(.7,1.1,q))*(p[3]?1:.8))}
    const margin=dry>.88?sstep(.9,.99,s.edge)*.8:0
    spot=max(spot,margin)
    if(spot>.05)ramp=.8+.2*spot
    let g=.66+.1*(tone-.5)+.1*(n-.5)+(sp==='needle'?.0:.13*s.vein)-.06*sstep(.85,1,s.edge)
    if(spot>.05)g*=1-.35*spot
    // cupped blade, rolled dry margins, grooved veins (leaf-space slopes)
    const side=Math.sign(lx)||1
    let sx=-curl*.9*lx-.35*side*s.vein*.4+side*.5*margin
    let sy=-.25*(ly-.5)*curl
    sx+=tx;sy+=ty;g*=.9+.2*(tx*.3+ty*.4+.5)
    if(sp==='needle'){sx=-lx*6;sy=0}
    // back to card space (x right, y up)
    const cx=sx*ca+sy*sa,cy=-sx*sa+sy*ca
    put(cell[0],cell[1],px,py,a,seed,clamp(g),0,clamp(.5+cx*.5),clamp(.5+cy*.5),ramp)
  }
}
// Tapered woody stroke along a polyline.
function twig(cell,pts,w0,w1,R,tone=.32){
  let total=0
  for(let i=1;i<pts.length;i++)total+=hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])
  let run=0
  for(let i=1;i<pts.length;i++){
    const [ax,ay]=pts[i-1],[bx,by]=pts[i],len=hypot(bx-ax,by-ay)
    const ta=run/total,tb=(run+len)/total
    run+=len
    const ra=(w0+(w1-w0)*ta)*.5,rb=(w0+(w1-w0)*tb)*.5
    const x0=floor(min(ax,bx)-ra-2),x1=Math.ceil(max(ax,bx)+ra+2),y0=floor(min(ay,by)-ra-2),y1=Math.ceil(max(ay,by)+ra+2)
    for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
      const qx=px+.5-ax,qy=py+.5-ay,ex=bx-ax,ey=by-ay
      const t=clamp((qx*ex+qy*ey)/max(1e-6,ex*ex+ey*ey))
      const cx=qx-ex*t,cy=qy-ey*t,dist=hypot(cx,cy),r=ra+(rb-ra)*t
      const a=clamp((r-dist)/1.1+.5)
      if(a<=0)continue
      const across=clamp(dist/max(r,.5))*(cx*ey-cy*ex>0?1:-1)
      // normal: round twig across its axis
      const nx=-ey/len,ny=-ex/len
      put(cell[0],cell[1],px,py,a,0,tone*(1-.35*abs(across))+.05*vnoise(px*.3,py*.3),1,clamp(.5+.45*across*nx),clamp(.5-.45*across*ny),.4)
    }
  }
}
// Curved stem from (x,y) along angle a, length L, bending by bend per unit.
function stem(x,y,a,L,bend,n=8){
  const pts=[[x,y]]
  for(let i=1;i<=n;i++){a+=bend/n;x+=sin(a)*L/n;y-=cos(a)*L/n;pts.push([x,y])}
  return pts
}
const at=(pts,t)=>{const f=t*(pts.length-1),i=min(pts.length-2,floor(f)),u=f-i;return [pts[i][0]+(pts[i+1][0]-pts[i][0])*u,pts[i][1]+(pts[i+1][1]-pts[i][1])*u,atan2(pts[i+1][0]-pts[i][0],pts[i][1]-pts[i+1][1])]}

// ---------------------------------------------------------------- sprays
// Each spray is drawn about a root (x,y) heading a, scale k (1 = cell).
const sprays={
  sugar(cell,x,y,a,k,R){
    const main=stem(x,y,a,.52*S*k,(R()-.5)*.5),jobs=[],tw=[[main,5*k,2.2*k]]
    for(const [t,pet,len] of [[.3,.13,.3],[.62,.12,.3],[.97,.09,.31]]){
      const [px,py,ha]=at(main,t)
      for(const s of [-1,1]){
        const pa=ha+s*(.85+.45*R()),pl=pet*S*k*(.8+.4*R())
        const p=stem(px,py,pa,pl,s*.2*R(),3)
        tw.push([p,1.6*k,1.1*k])
        jobs.push(['sugar',p[3][0],p[3][1],pa+s*(-.25+.3*R())+(R()-.5)*.3,len*S*k*(.85+.3*R())])
      }
    }
    jobs.push(['sugar',at(main,1)[0],at(main,1)[1],at(main,1)[2]+(R()-.5)*.3,.26*S*k])
    return {jobs,tw}
  },
  red(cell,x,y,a,k,R){
    const main=stem(x,y,a,.6*S*k,(R()-.5)*.6),jobs=[],tw=[[main,4.5*k,2*k]]
    for(const t of [.25,.45,.65,.85,1]){
      const [px,py,ha]=at(main,t)
      for(const s of [-1,1]){
        const pa=ha+s*(.6+.6*R()),p=stem(px,py,pa,.1*S*k*(.7+.5*R()),s*.3,3)
        tw.push([p,1.3*k,1*k])
        jobs.push(['red',p[3][0],p[3][1],pa+(R()-.5)*.4,.22*S*k*(.8+.35*R())])
      }
    }
    return {jobs,tw}
  },
  oak(cell,x,y,a,k,R){
    const main=stem(x,y,a,.45*S*k,(R()-.5)*.4),jobs=[],tw=[[main,5.5*k,3.5*k]]
    const [tx,ty,ta]=at(main,1)
    for(let i=0,n=4+floor(R()*2);i<n;i++){
      const pa=ta+(i/(n-1)-.5)*2.9+(R()-.5)*.25
      jobs.push(['oak',tx+sin(pa)*4*k,ty-cos(pa)*4*k,pa,.33*S*k*(.8+.3*R())])
    }
    for(const t of [.35,.65]){const [px,py,ha]=at(main,t),s=R()<.5?-1:1;jobs.push(['oak',px,py,ha+s*(1+.3*R()),.3*S*k])}
    return {jobs,tw}
  },
  beech(cell,x,y,a,k,R){
    const pts=[[x,y]],jobs=[],tw=[]
    let px=x,py=y,ha=a
    for(let i=0;i<8;i++){
      const s=i%2?1:-1
      ha=a+s*.12;const l=.085*S*k
      px+=sin(ha)*l;py-=cos(ha)*l;pts.push([px,py])
      jobs.push(['beech',px,py,ha+s*(1.05+.25*R()),.25*S*k*(.75+.35*R())*(1-.25*i/8)])
    }
    tw.push([pts,4*k,1.6*k])
    const [sx,sy,sa]=at(pts,.35),side=stem(sx,sy,sa-.9,.25*S*k,.3,4)
    tw.push([side,2.5*k,1.2*k])
    for(const t of [.5,.8,1]){const [qx,qy,qa]=at(side,t);jobs.push(['beech',qx,qy,qa+(t===1?0:t<.6?-1.1:1.1),.2*S*k])}
    return {jobs,tw}
  },
  birch(cell,x,y,a,k,R){
    const main=stem(x,y,a,.65*S*k,(R()-.5)*.9,10),jobs=[],tw=[[main,3.2*k,1.2*k]]
    for(let i=0;i<9;i++){
      const t=.12+.88*i/8,[px,py,ha]=at(main,t),s=i%2?1:-1
      const spur=stem(px,py,ha+s*.9,.035*S*k,0,2)
      tw.push([spur,1.8*k,1.5*k])
      const [ex,ey]=spur[2]
      for(let j=0;j<(i%3===0?2:1);j++)jobs.push(['birch',ex,ey,ha+s*(.55+.5*R())+j*s*-.6,.19*S*k*(.8+.35*R())])
    }
    return {jobs,tw}
  },
  aspen(cell,x,y,a,k,R){
    const main=stem(x,y,a,.55*S*k,(R()-.5)*.6),jobs=[],tw=[[main,3.6*k,1.6*k]]
    for(let i=0;i<9;i++){
      const t=.15+.85*i/8,[px,py,ha]=at(main,t),s=i%2?1:-1
      const pa=ha+s*(.7+.6*R()),p=stem(px,py,pa,.1*S*k,s*.4,3)
      tw.push([p,1.1*k,.9*k])
      jobs.push(['aspen',p[3][0],p[3][1],pa+s*.3+(R()-.5)*.5,.2*S*k*(.8+.3*R())])
    }
    return {jobs,tw}
  },
  hemlock(cell,x,y,a,k,R){
    const main=stem(x,y,a,.8*S*k,(R()-.5)*.3,12),jobs=[],tw=[[main,3.5*k,1.2*k]]
    const needles=(pts,len)=>{
      for(let t=0;t<=1;t+=.017){
        const [px,py,ha]=at(pts,t)
        for(const s of [-1,1])jobs.push(['needle',px,py,ha+s*(1.35+.2*R()),len*S*k*(.75+.4*R())*(1-.35*t)])
      }
    }
    needles(main,.034)
    for(let i=0;i<11;i++){
      const t=.06+.86*i/10,[px,py,ha]=at(main,t),s=i%2?1:-1
      const br=stem(px,py,ha+s*(.85+.2*R()),(.34-.24*t)*S*k,-s*.25,6)
      tw.push([br,1.4*k,.7*k]);needles(br,.03)
      if(t<.5){const [qx,qy,qa]=at(br,.45),b2=stem(qx,qy,qa+s*.9,.08*S*k,0,3);tw.push([b2,1*k,.7*k]);needles(b2,.026)}
    }
    return {jobs,tw}
  },
  fir(cell,x,y,a,k,R){
    const main=stem(x,y,a,.8*S*k,(R()-.5)*.2,12),jobs=[],tw=[[main,4*k,1.6*k]]
    const needles=(pts,len)=>{
      for(let t=0;t<=1;t+=.014){
        const [px,py,ha]=at(pts,t)
        for(const s of [-1,1])jobs.push(['needle',px,py,ha+s*(.95+.35*R()),len*S*k*(.8+.3*R())])
        if(R()<.5)jobs.push(['needle',px,py,ha+(R()-.5)*.6,len*.7*S*k])
      }
    }
    needles(main,.06)
    for(let i=0;i<8;i++){
      const t=.1+.75*i/6,[px,py,ha]=at(main,t),s=i%2?1:-1
      const br=stem(px,py,ha+s*(.8+.15*R()),(.3-.18*t)*S*k,-s*.15,6)
      tw.push([br,2*k,1*k]);needles(br,.052)
    }
    return {jobs,tw}
  }
}
function drawSpray(cell,sp,x,y,a,k,R){
  const {jobs:all,tw}=sprays[sp](cell,x,y,a,k,R)
  // break the pinnate rows: drop some blades, swing and resize the rest
  const jobs=sp==='hemlock'||sp==='fir'?all:all.filter(()=>R()>.08).map(j=>[j[0],j[1]+(R()-.5)*2,j[2]+(R()-.5)*2,j[3]+(R()-.5)*1.1,j[4]*(.72+.5*R())])
  // shuffle leaves so overlaps vary
  for(let i=jobs.length-1;i>0;i--){const j=floor(R()*(i+1));[jobs[i],jobs[j]]=[jobs[j],jobs[i]]}
  return {jobs,tw}
}
function cellSingle(row,col,sp,seed){
  const R=rng(seed),conifer=sp==='hemlock'||sp==='fir'
  // conifers: a second, smaller spray behind the first fills the comb
  if(conifer&&sp==='fir')for(const s of [-1,1]){
    const back=drawSpray([row,col],sp,S*(.5+s*.06),S*.72,s*.42,.62,R)
    for(const j of back.jobs)leaf([row,col],j[0],j[1],j[2],j[3],j[4],R)
    for(const t of back.tw)twig([row,col],t[0],t[1],t[2],R)
  }
  if(conifer){
    const {jobs,tw}=drawSpray([row,col],sp,S*.5,S-6,0,1.02,R)
    for(const j of jobs)leaf([row,col],j[0],j[1],j[2],j[3],j[4],R)
    for(const t of tw)twig([row,col],t[0],t[1],t[2],R)
    return
  }
  // Broadleaf: a twig carrying several small leaf clusters at true leaf
  // scale (6-12 cm, birch and aspen 4-7 cm on a ~.6 m card), not one frond.
  const cell=[row,col],all=[],tws=[]
  const main=stem(S*.5,S-6,(R()-.5)*.25,.6*S,(R()-.5)*.7,9)
  tws.push([main,4,1.6])
  const n=sp==='birch'||sp==='aspen'?8:7
  for(let i=0;i<n;i++){
    const t=.14+.86*i/(n-1),[px,py,ha]=at(main,t),s=i%2?1:-1
    const a=ha+s*(.5+.8*R())*(1-.3*t)+(R()-.5)*.35
    const br=stem(px,py,a,(.05+.06*R())*S,s*.3*R(),3)
    tws.push([br,2.4,1.3])
    const {jobs,tw}=drawSpray(cell,sp,br[3][0],br[3][1],a+(R()-.5)*.5,(sp==='oak'?.34:.4)+.14*R(),R)
    // drop a few leaves so no two clusters share the frond pattern
    all.push(...jobs.filter(()=>R()<.92));tws.push(...tw)
  }
  for(let i=all.length-1;i>0;i--){const j=floor(R()*(i+1));[all[i],all[j]]=[all[j],all[i]]}
  for(const j of all)leaf(cell,j[0],j[1],j[2],j[3],j[4],R)
  for(const t of tws)twig(cell,t[0],t[1],t[2],R)
}
function cellClump(row,col,sp,seed){
  const R=rng(seed),cell=[row,col],all=[],tws=[]
  const conifer=sp==='hemlock'||sp==='fir'
  const trunk=stem(S*.5,S-4,0,.28*S,(R()-.5)*.3,5)
  tws.push([trunk,11,6])
  const n=conifer?6:7
  for(let i=0;i<n;i++){
    const t=.35+.65*i/(n-1),[px,py,ha]=at(trunk,t)
    const a=ha+(i%2?1:-1)*(.35+1.0*R())*(1-.4*t)+(R()-.5)*.3
    const br=stem(px,py,a,.08*S,0,2)
    tws.push([br,5,3.5])
    const {jobs,tw}=drawSpray(cell,sp,br[2][0],br[2][1],a,conifer?.52:.42,R)
    all.push(...jobs);tws.push(...tw)
  }
  for(let i=all.length-1;i>0;i--){const j=floor(R()*(i+1));[all[i],all[j]]=[all[j],all[i]]}
  // keep inside the cell
  for(const j of all)leaf(cell,j[0],j[1],j[2],j[3],j[4],R)
  for(const t of tws)twig(cell,t[0],t[1],t[2],R)
}
const rows=[['oak','beech'],['sugar','red'],['birch','aspen'],['hemlock','fir']]
rows.forEach((pair,r)=>pair.forEach((sp,c)=>{cellSingle(r,c,sp,101+r*17+c*5);cellClump(r,c+2,sp,503+r*13+c*7)}))
// Row 3 from the scanned conifers when tools/scan-trees.mjs has baked them:
// needle templates of pine_tree_01 (columns 0, 2) and fir_tree_01 (1, 3).
const tiles=new URL('../public/scan/lod/needle-tiles.bin',import.meta.url)
if(existsSync(tiles)){
  const t=readFileSync(tiles),n=SIZE*512*4
  for(let i=0;i<n;i+=4){
    const k=1536*SIZE*4+i
    for(let c=0;c<4;c++)A[k+c]=t[i+c]/255
    for(let c=0;c<3;c++)B[k+c]=t[n+i+c]/255
  }
  console.log('row 3 from scanned needle templates')
}
// Bleed colour and slope into the transparent texels (push-pull) so the
// GPU mip chain never mixes leaf edges with black.
function bleed(buf,channels,keep){
  let w=SIZE,levels=[{w,data:buf}]
  while(w>1){
    const src=levels.at(-1),n=w>>1,dst=new Float32Array(n*n*4)
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      let sw=0;const acc=[0,0,0]
      for(const [ox,oy] of [[0,0],[1,0],[0,1],[1,1]]){
        const k=((y*2+oy)*w+x*2+ox)*4,wt=src.data[k+3]
        for(let c=0;c<3;c++)acc[c]+=src.data[k+c]*wt
        sw+=wt
      }
      const k=(y*n+x)*4
      for(let c=0;c<3;c++)dst[k+c]=sw>0?acc[c]/sw:0
      dst[k+3]=min(1,sw)
    }
    levels.push({w:n,data:dst});w=n
  }
  for(let l=levels.length-2;l>=0;l--){
    const {w,data}=levels[l],up=levels[l+1]
    for(let y=0;y<w;y++)for(let x=0;x<w;x++){
      const k=(y*w+x)*4,a=data[k+3]
      if(a>=1)continue
      const u=((y>>1)*up.w+(x>>1))*4
      for(let c=0;c<3;c++)data[k+c]=data[k+c]*a+up.data[u+c]*(1-a)
      if(l>0)data[k+3]=1
    }
  }
}
// The bleed pass needs a weight channel: use the coverage of A for both.
const cover=new Float32Array(SIZE*SIZE)
for(let i=0;i<SIZE*SIZE;i++)cover[i]=A[i*4+3]
const bufA=new Float32Array(A),bufB=new Float32Array(B)
for(let i=0;i<SIZE*SIZE;i++)bufB[i*4+3]=cover[i]
bleed(bufA,3);bleed(bufB,3)
for(let i=0;i<SIZE*SIZE;i++){bufA[i*4+3]=cover[i];bufB[i*4+3]=1}

// ------------------------------------------------------------------ PNG
const crcTable=new Int32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c})
const crc=buf=>{let c=-1;for(const b of buf)c=crcTable[(c^b)&255]^(c>>>8);return (c^-1)>>>0}
function chunk(type,data){
  const out=Buffer.alloc(12+data.length)
  out.writeUInt32BE(data.length,0);out.write(type,4,'latin1');data.copy(out,8)
  out.writeUInt32BE(crc(out.subarray(4,8+data.length)),8+data.length)
  return out
}
function png(file,f){
  const raw=Buffer.alloc((SIZE*4+1)*SIZE)
  for(let y=0;y<SIZE;y++){
    raw[y*(SIZE*4+1)]=0
    for(let x=0;x<SIZE*4;x++)raw[y*(SIZE*4+1)+1+x]=Math.round(clamp(f[y*SIZE*4+x])*255)
  }
  const ihdr=Buffer.alloc(13)
  ihdr.writeUInt32BE(SIZE,0);ihdr.writeUInt32BE(SIZE,4);ihdr[8]=8;ihdr[9]=6
  writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]))
}
png(new URL('../public/surface/foliage.png',import.meta.url),bufA)
png(new URL('../public/surface/foliage-n.png',import.meta.url),bufB)
if(process.argv[2]){
  // Review image: a rough autumn colouring over grey.
  const prev=new Float32Array(SIZE*SIZE*4)
  for(let i=0;i<SIZE*SIZE;i++){
    const a=A[i*4+3],seed=A[i*4],g=A[i*4+1],wood=A[i*4+2],ramp=B[i*4+2]
    const h=clamp(.45+(seed-.5)*.5+(ramp-.35)*.6)
    let c=h<.3?[.5,.55,.15]:h<.55?[.9,.65,.1]:h<.75?[.88,.38,.07]:[.7,.12,.05]
    if(ramp>.8)c=[.25,.15,.07]
    if(wood>.5)c=[.35,.3,.27]
    for(let k=0;k<3;k++)prev[i*4+k]=.45*(1-a)+a*c[k]*g*1.4
    prev[i*4+3]=1
  }
  png(process.argv[2],prev)
}
console.log('foliage atlas written')
