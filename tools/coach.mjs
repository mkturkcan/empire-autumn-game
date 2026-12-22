// Procedural coachwork for tools/garage.mjs.
// Bodies are lofted from cross-sections along z (Y up, +X right, +Z aft,
// ground at y=0). Each section is a half profile from the centre of the
// floor round the flank to the centre of the roof; the right half is
// mirrored. Wheel openings, shut lines, glass and trim are separate
// triangles with their own material id, so no triangle mixes two ids.
// Smoothing groups give soft panels with hard creases at the beltline,
// cowl, ends and openings. Parts (lamps, grille, bumpers, mirrors...)
// are superellipsoids, tubes and panels. Occlusion is ray-marched through
// a voxel copy of the finished mesh and the ground plane.

const {abs,sign,sqrt,sin,cos,min,max,PI,hypot,pow,atan2}=Math
// Light bodies for the real roads (public/models/<file>-via.car). There the
// paint shader draws every shut line and the edge of the cladding itself, sharp
// at any distance (src/fughe.js), so the grooves of a coarse lattice stay out.
export const VIA=globalThis.process?.env.VIA==='1'
export const smoothstep=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export const mix=(a,b,t)=>a+(b-a)*t

// Monotone cubic through [x,y] knots, linear outside.
export function curve(knots){
  if(typeof knots==='number')return ()=>knots
  const n=knots.length,xs=knots.map(k=>k[0]),ys=knots.map(k=>k[1])
  if(n===1)return ()=>ys[0]
  const h=[],s=[],m=new Array(n)
  for(let i=0;i<n-1;i++){h[i]=xs[i+1]-xs[i];s[i]=(ys[i+1]-ys[i])/h[i]}
  m[0]=s[0];m[n-1]=s[n-2]
  for(let i=1;i<n-1;i++){
    if(s[i-1]*s[i]<=0)m[i]=0
    else{const w1=2*h[i]+h[i-1],w2=h[i]+2*h[i-1];m[i]=(w1+w2)/(w1/s[i-1]+w2/s[i])}
  }
  return x=>{
    if(x<=xs[0])return ys[0]+s[0]*(x-xs[0])
    if(x>=xs[n-1])return ys[n-1]+s[n-2]*(x-xs[n-1])
    let i=0
    while(x>xs[i+1])i++
    const t=(x-xs[i])/h[i],t2=t*t,t3=t2*t
    return (2*t3-3*t2+1)*ys[i]+(t3-2*t2+t)*h[i]*m[i]+(-2*t3+3*t2)*ys[i+1]+(t3-t2)*h[i]*m[i+1]
  }
}

// Piecewise linear through knots with rounded corners: a box filter of
// half width r (m) turns each corner into a parabolic fillet.
export function poly(knots,r=.08){
  const lin=x=>{
    if(x<=knots[0][0])return knots[0][1]
    for(let i=1;i<knots.length;i++)if(x<=knots[i][0]){
      const [a,ya]=knots[i-1],[b,yb]=knots[i]
      return ya+(yb-ya)*(x-a)/(b-a)
    }
    return knots.at(-1)[1]
  }
  return x=>{let s=0;for(let k=0;k<8;k++)s+=lin(x-r+2*r*(k+.5)/8);return s/8}
}
// ------------------------------------------------------------------ mesh
export class Mesh{
  constructor(){this.pos=[];this.nor=[];this.mat=[];this.occ=[];this.idx=[]}
  vert(p,n,m){
    const l=hypot(n[0],n[1],n[2])||1
    this.pos.push(p[0],p[1],p[2]);this.nor.push(n[0]/l,n[1]/l,n[2]/l);this.mat.push(m);this.occ.push(255)
    return this.mat.length-1
  }
  get count(){return this.mat.length}
  append(o){
    const base=this.count
    this.pos.push(...o.pos);this.nor.push(...o.nor);this.mat.push(...o.mat);this.occ.push(...o.occ)
    for(const i of o.idx)this.idx.push(i+base)
  }
  bounds(from=0,to=this.count){
    const lo=[9,9,9],hi=[-9,-9,-9]
    for(let k=from;k<to;k++)for(let j=0;j<3;j++){lo[j]=min(lo[j],this.pos[k*3+j]);hi[j]=max(hi[j],this.pos[k*3+j])}
    return {lo,hi}
  }
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const norm=a=>{const l=hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]}

// A structured grid P[i][j] (i along the loft, j across) with a material
// and smoothing group per quad; mat<0 leaves a hole. Mirror adds the left
// half. Normals face away from the grid's interior side (`outward`).
export function grid(mesh,P,mat,group,{mirror=true}={}){
  const ni=P.length,nj=P[0].length
  const sums=new Map()
  const faceN=[]
  for(let i=0;i<ni-1;i++){
    faceN[i]=[]
    for(let j=0;j<nj-1;j++){
      const a=P[i][j],b=P[i+1][j],c=P[i+1][j+1],d=P[i][j+1]
      // d2 x d1 points out of the body for sections running bottom -> top
      // on the right-hand side, with stations running nose -> tail.
      const n=cross(sub(d,b),sub(c,a))
      faceN[i][j]=n
      if(mat[i][j]<0)continue
      const g=group[i][j]
      for(const [ii,jj] of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]]){
        const key=ii*4096+jj+'/'+g
        const s=sums.get(key)
        if(s){s[0]+=n[0];s[1]+=n[1];s[2]+=n[2]}else sums.set(key,[...n])
      }
    }
  }
  for(const side of mirror?[1,-1]:[1]){
    const verts=new Map()
    const vid=(i,j,g,m)=>{
      const key=i*4096+j+'/'+g+'/'+m
      let v=verts.get(key)
      if(v===undefined){
        const p=P[i][j],n=[...(sums.get(i*4096+j+'/'+g)??[0,1,0])]
        if(abs(p[0])<1e-6)n[0]=0
        v=mesh.vert([p[0]*side,p[1],p[2]],[n[0]*side,n[1],n[2]],m)
        verts.set(key,v)
      }
      return v
    }
    for(let i=0;i<ni-1;i++)for(let j=0;j<nj-1;j++){
      const m=mat[i][j]
      if(m<0)continue
      const n=faceN[i][j]
      if(hypot(...n)<1e-12)continue
      const g=group[i][j]
      const a=vid(i,j,g,m),b=vid(i+1,j,g,m),c=vid(i+1,j+1,g,m),d=vid(i,j+1,g,m)
      if(side>0)mesh.idx.push(a,c,b,a,d,c)
      else mesh.idx.push(a,b,c,a,c,d)
    }
  }
}

// Superellipsoid "rounded box" centred at c with half sizes h.
// e: 1 ellipsoid, ~.2 box with small radii. rot: [rx,ry,rz] radians.
export function rbox(mesh,c,h,m,{e=.3,ey=e,seg=[16,10],rot=null,faces=null}={}){
  const R=rotation(rot)
  const f=(w,p)=>sign(w)*pow(abs(w),p)
  const [nu,nv]=seg,base=mesh.count
  for(let iv=0;iv<=nv;iv++){
    const v=-PI/2+PI*iv/nv,cv=cos(v),sv=sin(v)
    for(let iu=0;iu<=nu;iu++){
      const u=-PI+2*PI*iu/nu,cu=cos(u),su=sin(u)
      const p=[h[0]*f(cv,ey)*f(cu,e),h[1]*f(sv,ey),h[2]*f(cv,ey)*f(su,e)]
      const n=[f(cv,2-ey)*f(cu,2-e)/h[0],f(sv,2-ey)/h[1],f(cv,2-ey)*f(su,2-e)/h[2]]
      const q=R(p),qn=R(n)
      mesh.vert([q[0]+c[0],q[1]+c[1],q[2]+c[2]],qn,typeof m==='function'?m(p,n):m)
    }
  }
  for(let iv=0;iv<nv;iv++)for(let iu=0;iu<nu;iu++){
    const a=base+iv*(nu+1)+iu,b=a+1,cc=a+nu+2,d=a+nu+1
    if(faces&&!faces(iu,iv))continue
    // Interpolated ids must not mix: split quads whose corners differ.
    const ms=[mesh.mat[a],mesh.mat[b],mesh.mat[cc],mesh.mat[d]]
    if(ms.some(x=>x!==ms[0])){
      const k=ms[0]
      const dup=v=>{if(mesh.mat[v]===k)return v;const i=mesh.count;mesh.pos.push(...mesh.pos.slice(v*3,v*3+3));mesh.nor.push(...mesh.nor.slice(v*3,v*3+3));mesh.mat.push(k);mesh.occ.push(255);return i}
      mesh.idx.push(a,dup(d),dup(cc),a,dup(cc),dup(b))
      continue
    }
    mesh.idx.push(a,d,cc,a,cc,b)
  }
  return base
}
function rotation(rot){
  if(!rot)return p=>p
  const [rx,ry,rz]=rot
  const cx=cos(rx),sx=sin(rx),cy=cos(ry),sy=sin(ry),cz=cos(rz),sz=sin(rz)
  return p=>{
    let [x,y,z]=p
    ;[y,z]=[y*cx-z*sx,y*sx+z*cx]
    ;[x,z]=[x*cy+z*sy,-x*sy+z*cy]
    ;[x,y]=[x*cz-y*sz,x*sz+y*cz]
    return [x,y,z]
  }
}
// Cylinder from a to b, radius r (or [r0,r1]).
export function tube(mesh,a,b,r,m,{seg=12,caps=true}={}){
  const [r0,r1]=Array.isArray(r)?r:[r,r]
  const ax=norm(sub(b,a))
  const t=abs(ax[1])<.9?norm(cross(ax,[0,1,0])):norm(cross(ax,[1,0,0]))
  const s=cross(ax,t)
  const base=mesh.count
  for(let k=0;k<=seg;k++){
    const q=2*PI*k/seg,d=[t[0]*cos(q)+s[0]*sin(q),t[1]*cos(q)+s[1]*sin(q),t[2]*cos(q)+s[2]*sin(q)]
    mesh.vert([a[0]+d[0]*r0,a[1]+d[1]*r0,a[2]+d[2]*r0],d,m)
    mesh.vert([b[0]+d[0]*r1,b[1]+d[1]*r1,b[2]+d[2]*r1],d,m)
  }
  for(let k=0;k<seg;k++){const i=base+k*2;mesh.idx.push(i,i+1,i+3,i,i+3,i+2)}
  if(caps)for(const [p,r,dir,o] of [[a,r0,-1,0],[b,r1,1,1]]){
    const c=mesh.vert(p,ax.map(v=>v*dir),m),ring=[]
    for(let k=0;k<=seg;k++){
      const q=2*PI*k/seg,d=[t[0]*cos(q)+s[0]*sin(q),t[1]*cos(q)+s[1]*sin(q),t[2]*cos(q)+s[2]*sin(q)]
      ring.push(mesh.vert([p[0]+d[0]*r,p[1]+d[1]*r,p[2]+d[2]*r],ax.map(v=>v*dir),m))
    }
    for(let k=0;k<seg;k++)dir>0?mesh.idx.push(c,ring[k],ring[k+1]):mesh.idx.push(c,ring[k+1],ring[k])
  }
  return base
}
// Flat quad a,b,c,d.
export function panel(mesh,a,b,c,d,m){
  const n=cross(sub(b,a),sub(d,a))
  const i=mesh.vert(a,n,m);mesh.vert(b,n,m);mesh.vert(c,n,m);mesh.vert(d,n,m)
  mesh.idx.push(i,i+1,i+2,i,i+2,i+3)
}
// Mirror the vertices added since `from` to the left side.
export function mirrorFrom(mesh,from){
  const to=mesh.count,base=to
  for(let k=from;k<to;k++)mesh.vert([-mesh.pos[k*3],mesh.pos[k*3+1],mesh.pos[k*3+2]],[-mesh.nor[k*3],mesh.nor[k*3+1],mesh.nor[k*3+2]],mesh.mat[k])
  const n=mesh.idx.length
  for(let t=0;t<n;t+=3){
    const a=mesh.idx[t],b=mesh.idx[t+1],c=mesh.idx[t+2]
    if(a>=from&&a<to&&b>=from&&c>=from)mesh.idx.push(a-from+base,c-from+base,b-from+base)
  }
}

// ------------------------------------------------------------------ body loft
// Station z values: uniform spacing, dense around each wheel opening, and
// exact pairs at shut lines and features.
function stations(S){
  const list=[]
  const add=(z,tag)=>{if(z>=S.nose-1e-9&&z<=S.tail+1e-9)list.push({z,tag})}
  for(let z=S.nose;z<S.tail;z+=S.step??.06)add(z)
  add(S.tail)
  // Dense stations through the rounded ends (see endShrink).
  const [rf,rr]=endRadii(S)
  for(let k=1;k<14;k++){const t=(k/14)**2;if(rf)add(S.nose+rf*t);if(rr)add(S.tail-rr*t)}
  for(const [k,za] of S.axles.entries()){
    const Ra=S.arch[k]
    for(let q=1;q<24;q++)add(za-Ra*cos(PI*q/24),'arch')
    add(za-Ra,'edgeOut');add(za-Ra+1e-4,'edgeIn');add(za+Ra-1e-4,'edgeIn');add(za+Ra,'edgeOut')
  }
  for(const z of S.features??[])add(z)
  for(const z of S.gaps??[]){add(z-.0035,'gap');add(z+.0035,'gap')}
  for(const z of S.lines??[]){add(z-.004,'line');add(z+.004,'line')}
  list.sort((a,b)=>a.z-b.z)
  const out=[]
  for(const s of list){
    const last=out[out.length-1]
    if(last&&s.z-last.z<.0015&&!s.tag?.startsWith('edge')&&!last.tag?.startsWith('edge')&&s.tag!=='gap'&&s.tag!=='line')continue
    if(last&&s.z-last.z<.0015&&s.tag==='edgeOut'&&last.tag!=='edgeIn')continue
    out.push(s)
  }
  return out
}
// Top of the wheel opening at z, or -Infinity outside it.
function archTop(S,z,tag){
  let y=-Infinity
  for(const [k,za] of S.axles.entries()){
    const Ra=S.arch[k],dz=z-za
    if(tag==='edgeOut')continue
    if(abs(dz)<Ra)y=max(y,S.archY[k]+sqrt(max(0,Ra*Ra-dz*dz)))
  }
  return y
}
// Half section at station s. Returns points and a segment tag per span.
export function section(S,z,tag){
  const W=S.W(z),yb=S.bot(z)
  const xTub=min(W-.08,S.tub)
  const yA=max(yb,archTop(S,z,tag))
  const pts=[],seg=[]
  const P=(x,y,t)=>{if(t)seg.push(t);pts.push([x,y])}
  P(0,yb)
  P(xTub*.6,yb,'under');P(xTub,yb,'under')
  P(xTub,yA,'tub')
  if(S.muscle)return muscleSection(S,z,W,yA,yb,P,pts,seg)
  const sill=y=>S.crease?(S.crease.sill??0)*(1-smoothstep(yb,yb+.3,y)):0
  P(W-.055-sill(yA),yA,'liner')
  const flare=S.flare??0
  P(W-.022+flare*.5-sill(yA+.018),yA+.018,'lip');P(W-.008+flare*.3-sill(yA+.055),yA+.055,'lip')
  if(S.kind==='bed')return bedSection(S,z,W,yA,P,pts,seg)
  if(S.crease)return creaseSection(S,z,W,yA,yb,P,pts,seg,flare)
  const belt=S.belt(z),top=S.top(z)
  const ins=S.ins(z),Wg=W-ins
  const roofTop=top,edge=S.edge(z)
  const hG=max(0,edge-belt-.05)
  const Wr=Wg-S.tumble*hG
  const y0=yA+.055,y1=belt-.045
  const K=8
  for(let k=1;k<=K;k++){
    const t=k/K,y=mix(y0,y1,t)
    P(W-.008*(1-t)*(1-t)-.004*t*t+.004*sin(PI*t)+flare*(1-t)*.3,y,'skin')
  }
  P(W-.012,belt-.02,'shoulder');P(W-.03,belt-.004,'shoulder');P(W-.05,belt,'shoulder')
  P(Wg+.012,belt+.004,'ledge')
  P(Wg,belt+.012,'gap')
  P(Wg-.004,belt+.03,'trim')
  const g0=belt+.03,g1=max(g0,edge-.03)
  for(let k=1;k<=4;k++){const t=k/4;P(mix(Wg-.004,Wr+.004,t),mix(g0,g1,t),'glass')}
  P(Wr+.002,g1+.016,'frame')
  const eY=max(g1+.016,edge)
  P(Wr,eY,'edge');P(Wr-.025,eY+.012,'edge')
  const cY=max(roofTop,eY+.012),x0=Wr-.025,RK=S.roofRows??6
  for(let k=1;k<=RK;k++){const t=k/RK,x=x0*(1-t);P(x,cY-(cY-eY-.012)*(x/x0)**2,'roof')}
  return {pts,seg}
}
// Section with a character line (S.crease): the lower flank rolls out to
// it from a tucked sill, the upper flank leans in above it and turns over
// the shoulder radius S.shoulderR. Outside the greenhouse the trim stack
// collapses, so the bonnet and boot lids sit flush with the wings.
function creaseSection(S,z,W,yA,yb,P,pts,seg,flare){
  const belt=S.belt(z),top=S.top(z),edge=S.edge(z)
  const c=S.crease,out=c.out??.01,tuck=c.tuck??.03,r=S.shoulderR??.07,sill=c.sill??0
  const k=z>S.cowl&&z<S.deck?1:.3
  const xs=W+out-tuck
  const Wg=min(W-S.ins(z),xs-r-.014)
  const hG=max(0,edge-belt-.05),Wr=Wg-S.tumble*hG
  const y0=yA+.055,yTop=belt-r
  const ys=min(yTop-.03,max(y0+.02,c.y(z)))
  const NL=S.lowerRows??5,NU=S.upperRows??3
  for(let i=1;i<=NL;i++){
    const t=i/NL,y=mix(y0,ys,t)
    P(W-.008*(1-t)*(1-t)+out*sin(PI/2*t)-sill*(1-smoothstep(yb,yb+.3,y))+flare*(1-t)*.3,y,'lower')
  }
  for(let i=1;i<=NU;i++){const t=i/NU;P(W+out-tuck*(.55*t+.45*t*t),mix(ys,yTop,t),'skin')}
  for(let i=1;i<=4;i++){const q=PI/2*i/4;P(xs-r+r*cos(q),yTop+r*sin(q),'shoulder')}
  P(Wg+.012,belt+.004*k,'ledge')
  P(Wg,belt+.012*k,'gap')
  P(Wg-.004,belt+.03*k,'trim')
  const g0=belt+.03*k,g1=max(g0,edge-.03)
  const bow=(S.glassBow??0)*(k===1?1:0)
  for(let i=1;i<=4;i++){const t=i/4;P(mix(Wg-.004,Wr+.004,t)+bow*sin(PI*t),mix(g0,g1,t),'glass')}
  P(Wr+.002,g1+.016*k,'frame')
  const eY=max(g1+.016*k,edge)
  P(Wr,eY,'edge');P(Wr-.025,eY+.012*k,'edge')
  const cY=max(top,eY+.012*k),x0=Wr-.025,RK=S.roofRows??6
  for(let i=1;i<=RK;i++){const t=i/RK,x=x0*(1-t);P(x,cY-(cY-eY-.012*k)*(x/x0)**2,'roof')}
  return {pts,seg}
}
// Sculpted coupe flank (S.muscle). Every point is a function of the
// absolute height y and station z, never of the row index, so the surface
// does not slide when a wheel opening cuts the bottom rows away, and its
// reflections run as continuous curves:
//   rocker   the sill tucks under on a quarter round (tuck, rocker height)
//   barrel   the lower flank curves out to the character line
//   conc     a concave band through the doors, fading out at the arches
//   lip      arch lips stand proud of the flank
//   upper    above the crease the flank leans in (upTuck) to the shoulder
//   glassW   glasshouse half width, giving the catwalk shelf over the haunch
// Inside the greenhouse the trim stack blends in over a few centimetres so
// the pillars meet the bonnet and the deck without a step.
function muscleX(S,z,y,ys){
  const m=S.muscle,W=S.W(z),yb=S.bot(z),out=S.crease.out
  const q=min(1,max(0,(yb+m.rocker-y)/m.rocker))
  const rock=m.tuck*(1-sqrt(max(0,1-q*q)))
  const h=min(1,max(0,(ys-y)/(ys-yb)))
  const [f,b]=S.axles
  const dw=smoothstep(f+S.arch[0],f+S.arch[0]+.4,z)*smoothstep(b-S.arch[1],b-S.arch[1]-.4,z)
  const c=min(1,max(0,(y-m.c0)/(ys-.018-m.c0)))
  const conc=m.conc*dw*sin(PI*c)**1.3
  return W+out-m.barrel*h*h-rock-conc
}
function muscleSection(S,z,W,yA,yb,P,pts,seg){
  const m=S.muscle,c=S.crease,belt=S.belt(z),top=S.top(z)
  const out=c.out,r=S.shoulderR??.07
  const gh=smoothstep(S.cowl-.12,S.cowl+.03,z)*smoothstep(S.deck+.28,S.deck-.04,z)
  // Off the greenhouse the lid edge drops onto the belt, so the deck and
  // bonnet crown from the wing line with no wall left at the shut line.
  const edge=mix(min(S.edge(z),belt+.012),S.edge(z),gh)
  const k=.3+.7*gh
  const yTop=belt-r,y0=yA+.055
  const ys=min(yTop-.03,max(y0+.02,c.y(z)))
  const X=y=>muscleX(S,z,y,ys)
  const la=smoothstep(yb+.005,yb+.06,yA)
  P(X(yA)-.05,yA,'liner')
  P(X(yA+.018)+m.lip*la-.004,yA+.018,'lip');P(X(y0)+m.lip*.35*la,y0,'lip')
  const NL=S.lowerRows??8,NU=S.upperRows??5
  for(let i=1;i<=NL;i++){const t=i/NL,y=mix(y0,ys,1-(1-t)**1.3);P(X(y),y,'lower')}
  const xs=W+out-m.upTuck
  for(let i=1;i<=NU;i++){const t=i/NU;P(W+out-m.upTuck*(.35*t+.65*t*t),mix(ys,yTop,t),'skin')}
  for(let i=1;i<=5;i++){const q=PI/2*i/5;P(xs-r+r*cos(q),yTop+r*sin(q),'shoulder')}
  const lid=xs-r-.014
  const Wg=min(lid,mix(W-S.ins(z),S.glassW(z),gh))
  const hG=max(0,edge-belt-.05),Wr=Wg-S.tumble*hG
  // Catwalk: a shelf from the shoulder to the glass, two rows so it can
  // curve up into the pillar base.
  P(mix(xs-r,Wg+.012,.5),belt+.002*k,'ledge');P(Wg+.012,belt+.004*k,'ledge')
  P(Wg,belt+.012*k,'gap')
  P(Wg-.004,belt+.03*k,'trim')
  const g0=belt+.03*k,g1=max(g0,edge-.03)
  const bow=(S.glassBow??0)*gh
  for(let i=1;i<=4;i++){const t=i/4;P(mix(Wg-.004,Wr+.004,t)+bow*sin(PI*t),mix(g0,g1,t),'glass')}
  P(Wr+.002,g1+.016*k,'frame')
  const eY=max(g1+.016*k,edge)
  P(Wr,eY,'edge');P(Wr-.025,eY+.012*k,'edge')
  const cY=max(top,eY+.012*k),x0=Wr-.025,RK=S.roofRows??6
  for(let i=1;i<=RK;i++){const t=i/RK,x=x0*(1-t);P(x,cY-(cY-eY-.012*k)*(x/x0)**2,'roof')}
  return {pts,seg}
}
function bedSection(S,z,W,yA,P,pts,seg){
  const rail=S.rail(z),floor=S.floor,wall=S.wall
  const y0=yA+.055,y1=rail-.03
  for(let k=1;k<=6;k++){const t=k/6;P(W-.008*(1-t)*(1-t)+.003*sin(PI*t),mix(y0,y1,t),'skin')}
  P(W-.012,rail-.008,'shoulder');P(W-.03,rail,'shoulder')
  P(W-wall+.008,rail,'rail');P(W-wall,rail-.012,'rail')
  P(W-wall,floor+.03,'inner');P(W-wall-.03,floor,'inner')
  const x0=W-wall-.03,ribs=S.ribs??14
  for(let k=1;k<=ribs*2;k++){
    const x=x0*(1-k/(ribs*2))
    P(x,floor+(k%2?.012:0),'floor')
  }
  return {pts,seg}
}

const groupOf={under:1,tub:2,liner:3,lip:4,lower:16,skin:5,shoulder:5,ledge:6,gap:7,trim:8,glass:9,frame:10,edge:11,roof:11,
  rail:12,inner:13,floor:14}
// Loft the body. matFn(tag,zm,ctx) gives a material per quad.
// S.endRadius (a number or [front, rear]) rounds every edge of the nose and
// tail: each section is offset inward along its own normal by a quarter
// circle profile, so the sides, bonnet and sills turn smoothly into the end
// faces instead of meeting them at a knife edge.
function endRadii(S){const r=S.endRadius??0;return Array.isArray(r)?r:[r,r]}
export function endShrink(S,z){
  const [rf,rr]=endRadii(S)
  let d=0,r=0
  if(rf&&z<S.nose+rf){d=(S.nose+rf-z)/rf;r=rf}
  if(rr&&z>S.tail-rr){d=(z-(S.tail-rr))/rr;r=rr}
  return r*(1-sqrt(max(0,1-min(1,d)*min(1,d))))
}
function offsetSection(pts,shrink){
  if(shrink<=0)return pts
  const n=pts.length
  return pts.map(([x,y],j)=>{
    let a=j,b=j
    // Normal over a span of at least 25 mm: the trim stack zig-zags over a
    // few millimetres, and a per-point normal there would throw spikes.
    do{a=max(0,a-1);b=min(n-1,b+1)}while(hypot(pts[b][0]-pts[a][0],pts[b][1]-pts[a][1])<.025&&(a>0||b<n-1))
    const tx=pts[b][0]-pts[a][0],ty=pts[b][1]-pts[a][1],l=hypot(tx,ty)||1
    const nx=x<1e-6?0:ty/l,ny=-tx/l
    return [max(0,x-shrink*nx),y-shrink*ny]
  })
}
export function loft(mesh,S,matFn){
  const st=stations(S)
  const secs=st.map(s=>section(S,s.z,s.tag))
  const nj=secs[0].pts.length
  for(const s of secs)if(s.pts.length!==nj)throw Error('section size changed')
  const P=st.map((s,i)=>offsetSection(secs[i].pts,endShrink(S,s.z)).map(([x,y])=>[x,y,s.z]))
  const seg=secs[0].seg,firstRoof=seg.indexOf('roof')
  const mat=[],group=[]
  const zones=S.creases??[]
  for(let i=0;i<st.length-1;i++){
    mat[i]=[];group[i]=[]
    const zm=(st[i].z+st[i+1].z)/2
    const zone=zones.filter(z=>zm>z).length
    for(let j=0;j<nj-1;j++){
      const tag=seg[j],yMid=(P[i][j][1]+P[i][j+1][1]+P[i+1][j][1]+P[i+1][j+1][1])/4
      const xMid=(P[i][j][0]+P[i+1][j+1][0])/2
      mat[i][j]=matFn(tag,zm,{y:yMid,x:xMid,j,i,rk:j-firstRoof,gapPair:st[i].tag==='gap'&&st[i+1].tag==='gap',line:st[i].tag==='line'&&st[i+1].tag==='line',
        edge:st[i].tag?.startsWith('edge')&&st[i+1].tag?.startsWith('edge')})
      let g=groupOf[tag]??15
      // Outside the greenhouse the bonnet and boot lid are one smooth panel
      // from the shut line to the centre, and the wing flows into its top.
      if(S.smoothLids&&(zm<S.cowl||zm>S.deck)){
        if(tag==='ledge')g=5
        if(tag==='trim'||tag==='glass'||tag==='frame'||tag==='edge')g=11
      }
      if(tag==='roof'||tag==='edge'||tag==='glass'||tag==='frame'||tag==='trim'&&g===11)g+=zone*20
      // The vertical edge face of an opening is its own panel.
      if(st[i].tag?.startsWith('edge')&&st[i+1].tag?.startsWith('edge'))g+=400
      group[i][j]=g
    }
  }
  grid(mesh,P,mat,group)
  // End caps: fan each end section to its centre line.
  for(const [i,dir] of [[0,-1],[st.length-1,1]]){
    const ring=P[i],z=st[i].z
    const yc=(ring[0][1]+ring[nj-1][1])/2
    for(const side of [1,-1]){
      const n=[0,0,dir]
      const ids=[]
      for(let j=0;j<nj;j++){
        const m=S.capMat?.(seg[min(j,nj-2)],dir,ring[j][1])??0
        ids.push(m)
      }
      for(let j=0;j<nj-1;j++){
        const m=ids[j]
        if(m<0)continue
        const a=mesh.vert([ring[j][0]*side,ring[j][1],z],n,m)
        const b=mesh.vert([ring[j+1][0]*side,ring[j+1][1],z],n,m)
        const cc=mesh.vert([0,yc,z],n,m)
        const flip=(dir*side)>0
        flip?mesh.idx.push(cc,a,b):mesh.idx.push(cc,b,a)
      }
    }
  }
  return {stations:st,P}
}
// Outer half width of the flank at height y and station z.
export function flankX(S,z,y){
  const {pts,seg}=section(S,z)
  let best=0
  for(let j=0;j<pts.length-1;j++){
    const t=seg[j]
    if(t!=='skin'&&t!=='lower'&&t!=='shoulder'&&t!=='lip')continue
    const [x0,y0]=pts[j],[x1,y1]=pts[j+1]
    if((y-y0)*(y-y1)<=0&&y1!==y0)best=max(best,mix(x0,x1,(y-y0)/(y1-y0)))
  }
  return best||S.W(z)
}

// ------------------------------------------------------------------ deform
// Apply a smooth map to positions; normals follow the inverse transpose
// of a central-difference Jacobian.
export function deform(mesh,f,from=0){
  const e=1e-3,a=[0,0,0],b=[0,0,0],J=new Array(9),o=[0,0,0]
  for(let k=from;k<mesh.count;k++){
    const x=mesh.pos[k*3],y=mesh.pos[k*3+1],z=mesh.pos[k*3+2]
    for(let c=0;c<3;c++){
      const d=[0,0,0];d[c]=e
      f(x+d[0],y+d[1],z+d[2],a);f(x-d[0],y-d[1],z-d[2],b)
      for(let r=0;r<3;r++)J[r*3+c]=(a[r]-b[r])/(2*e)
    }
    const C=[J[4]*J[8]-J[5]*J[7],J[5]*J[6]-J[3]*J[8],J[3]*J[7]-J[4]*J[6],
      J[2]*J[7]-J[1]*J[8],J[0]*J[8]-J[2]*J[6],J[1]*J[6]-J[0]*J[7],
      J[1]*J[5]-J[2]*J[4],J[2]*J[3]-J[0]*J[5],J[0]*J[4]-J[1]*J[3]]
    const nx=mesh.nor[k*3],ny=mesh.nor[k*3+1],nz=mesh.nor[k*3+2]
    const n=norm([C[0]*nx+C[1]*ny+C[2]*nz,C[3]*nx+C[4]*ny+C[5]*nz,C[6]*nx+C[7]*ny+C[8]*nz])
    mesh.nor[k*3]=n[0];mesh.nor[k*3+1]=n[1];mesh.nor[k*3+2]=n[2]
    f(x,y,z,o)
    mesh.pos[k*3]=o[0];mesh.pos[k*3+1]=o[1];mesh.pos[k*3+2]=o[2]
  }
}

// ------------------------------------------------------------------ wheels
// Lathe a tyre and rim around the X axis (+X outboard).
// One spoke of a cast wheel: a run of sections from the hub to the rim, each
// crowned on its face, with a bevelled edge and flanks that fall back into the
// dark. at(t) gives {x, r, q, w, d}: face, radius, angle, half width, depth.
function razza(mesh,at,m,{n=6,fianco=m}={}){
  const P=[],M=[],G=[],prof=w=>[[-.9,1],[-1,.0075],[-.84,.0012],[-.42,-.0007],[.42,-.0007],[.84,.0012],[1,.0075],[.9,1]].map(([b,a])=>[b*w,a])
  for(let i=0;i<=n;i++){
    const {x,r,q,w,d}=at(i/n),c=cos(q),s=sin(q)
    P.push(prof(w).map(([b,a])=>[x-(a===1?d:a),r*c-b*s,r*s+b*c]))
    if(i<n){M.push([fianco,m,m,m,m,m,fianco]);G.push([1,2,3,3,3,4,5])}
  }
  // The face must look outward.
  const a=P[0][3],b=P[1][3],c=P[1][4],nx=cross(sub(P[0][4],b),sub(c,a))[0]
  grid(mesh,nx>0?P:P.map(r=>[...r].reverse()),M,G,{mirror:false})
}
export function wheel({R,rim,width,style='alloy',spokes=6,lite=false}){
  const mesh=new Mesh(),hw=width/2
  // Traffic packets: fewer segments round the axle (the silhouette of a
  // tyre 15 m away needs no more than ~40).
  const segK=lite?.5:1
  function lathe(profile,m,seg=48,from=0,to=2*PI){
    seg=max(16,Math.round(seg*segK))
    // profile: [[x,r],...] ; normal from profile tangent.
    const base=mesh.count,n=profile.length
    for(let k=0;k<=seg;k++){
      const q=from+(to-from)*k/seg,c=cos(q),s=sin(q)
      for(let j=0;j<n;j++){
        const [x,r]=profile[j]
        const pa=profile[max(0,j-1)],pb=profile[min(n-1,j+1)]
        const tx=pb[0]-pa[0],tr=pb[1]-pa[1]
        // Outward normal: rotate the tangent (tx,tr) by -90deg in (x,r).
        const nx=tr,nr=-tx
        mesh.vert([x,r*c,r*s],[nx,nr*c,nr*s],typeof m==='function'?m(j):m)
      }
    }
    for(let k=0;k<seg;k++)for(let j=0;j<n-1;j++){
      const a=base+k*n+j,b=a+n,c2=b+1,d=a+1
      const mm=mesh.mat[a]
      if(mesh.mat[d]!==mm){
        // Duplicate the outer row with this id.
        const dup=v=>{const i=mesh.count;mesh.pos.push(...mesh.pos.slice(v*3,v*3+3));mesh.nor.push(...mesh.nor.slice(v*3,v*3+3));mesh.mat.push(mm);mesh.occ.push(255);return i}
        mesh.idx.push(a,dup(c2),b,a,dup(d),dup(c2))
      }else mesh.idx.push(a,c2,b,a,d,c2)
    }
  }
  // Tyre: bead, bulging sidewall, rounded shoulder, tread with two grooves.
  const side=R-rim
  // Rim protector bead low on the sidewall, three circumferential grooves.
  const tyre=[[hw*.86,rim-.004],[hw*.93,rim+.006],[hw*.95,rim+.014],[hw*.97,rim+side*.25],[hw,rim+side*.55],[hw*.96,R-.03],[hw*.86,R-.008],
    [hw*.7,R],[hw*.4,R],[hw*.37,R-.009],[hw*.31,R-.009],[hw*.28,R],[hw*.04,R],[hw*.02,R-.007],[-hw*.02,R-.007],[-hw*.04,R],[-hw*.28,R],[-hw*.31,R-.009],[-hw*.37,R-.009],
    [-hw*.4,R],[-hw*.7,R],[-hw*.86,R-.008],[-hw*.96,R-.03],[-hw,rim+side*.55],[-hw*.97,rim+side*.25],[-hw*.95,rim+.014],[-hw*.93,rim+.006],[-hw*.86,rim-.004]]
  // The bodies of the real roads: a rounder shoulder, its grooves drawn by the
  // shader, and half as many corners again round the outline.
  const via=style==='lega'||style==='truck'||style==='acciaio'
  if(via)lathe([[hw*.86,rim-.004],[hw*.945,rim+.009],[hw*.985,rim+side*.3],[hw,rim+side*.55],[hw*.985,rim+side*.76],[hw*.93,R-.021],[hw*.84,R-.007],[hw*.68,R-.0014],[hw*.3,R],
    [-hw*.3,R],[-hw*.68,R-.0014],[-hw*.84,R-.007],[-hw*.93,R-.021],[-hw,rim+side*.55],[-hw*.86,rim-.004]],6,lite?96:120)
  else lathe(tyre,6,64)
  // Rim barrel and lips.
  const face=hw*.78
  lathe([[-hw*.86,rim-.004],[-hw*.8,rim-.012],[-hw*.6,rim-.035],[face-.03,rim-.035]],3,48)
  const metal=style==='steel'?2:style==='chrome'?5:4
  lathe([[hw*.86,rim-.004],[hw*.9,rim-.01],[face+.006,rim-.016],[face,rim-.026]],metal,48)
  if(style==='lega'||style==='truck'){
    // Cast alloy: five pairs of spokes that lean out of the hub to the lip, or
    // the six broad ones of a pickup; nuts in their wells, a cap in the middle.
    lathe([[face-.05,rim-.03],[face-.066,.105]],3,40)
    const largo=style==='truck',coppie=largo?6:max(3,spokes/2|0),pcd=largo?.0699:.0572
    for(let k=0;k<coppie;k++)for(const j of largo?[0]:[-1,1]){
      const q=2*PI*k/coppie
      razza(mesh,t=>({r:mix(.05,rim-.009,t),q:q+j*mix(.27,.275,t),x:face-.004-.021*pow(1-t,1.6)-.007*t*t,
        w:largo?mix(.027,.0225,sin(PI*min(1,t*1.25)))+.016*pow(t,3):mix(.0145,.0118,sin(PI*min(1,t*1.4)))+.0062*pow(t,2.5),d:mix(.04,.03,t)}),4)
    }
    lathe([[face-.055,pcd+.034],[face-.034,pcd+.027],[face-.0262,pcd+.018],[face-.0245,.0385],[face-.0165,.035],[face-.0135,.03],[face-.0125,.0]],4,44)
    for(let k=0;k<(largo?6:5);k++){
      const q=2*PI*k/(largo?6:5)+(largo?PI/6:PI/5),y=pcd*cos(q),z=pcd*sin(q)
      tube(mesh,[face-.034,y,z],[face-.0238,y,z],.0128,3,{seg:10})
      tube(mesh,[face-.03,y,z],[face-.0188,y,z],.0088,5,{seg:6})
    }
    lathe([[face-.0122,.022],[face-.0119,.0]],2,24)
  }else if(style==='acciaio'){
    // Pressed steel in black: a dished disc, ventilated all round, chrome cap.
    lathe([[face-.004,rim-.024],[face-.02,rim-.05],[face-.05,rim*.7],[face-.042,rim*.5],[face-.022,rim*.38],[face-.026,.08],[face-.03,.075]],2,56)
    for(let k=0;k<14;k++){const q=2*PI*(k+.5)/14,r=rim*.665;rbox(mesh,[face-.049,r*cos(q),r*sin(q)],[.004,.017,.013],3,{e:.7,seg:[10,6],rot:[q,0,0]})}
    lathe([[face-.028,.044],[face-.012,.041],[face-.004,.032],[face,.0]],5,36)
    for(let k=0;k<5;k++){const q=2*PI*k/5+.3;tube(mesh,[face-.03,.0635*cos(q),.0635*sin(q)],[face-.012,.0635*cos(q),.0635*sin(q)],.0098,5,{seg:6})}
  }else if(style==='steel'){
    // Pressed disc with a dished centre, vent windows and a chrome cap.
    lathe([[face,rim-.026],[face-.012,rim-.045],[face-.04,rim*.72],[face-.035,rim*.5],[face-.02,rim*.36],[face-.024,.075]],2,48)
    lathe([[face-.026,.078],[face-.012,.07],[face-.004,.05],[face,.0]],5,32)
    for(let k=0;k<8;k++){
      const q=2*PI*(k+.5)/8,r=rim*.61
      rbox(mesh,[face-.036,r*cos(q),r*sin(q)],[.004,.026,.04],3,{e:.6,seg:[8,6],rot:[q,0,0]})
    }
    for(let k=0;k<6;k++){const q=2*PI*k/6;tube(mesh,[face-.026,.1*cos(q),.1*sin(q)],[face-.008,.1*cos(q),.1*sin(q)],.011,5,{seg:6})}
  }else if(style==='twin'){
    // Concave twin five-spoke: a small centre, each arm split in two and
    // stepped back toward the hub, a dark disc behind.
    lathe([[face-.06,rim-.03],[face-.07,.08]],3,40)
    lathe([[face-.03,.075],[face-.014,.066],[face-.006,.04],[face-.004,.0]],4,40)
    for(let k=0;k<spokes;k++)for(const j of [-1,1]){
      const q=2*PI*k/spokes+j*.075
      const inner=[.075,.15],outer=[.14,rim-.012]
      for(const [[r0,r1],x,w] of [[inner,face-.012,.013],[outer,face-.03,.015]]){
        const rr=(r0+r1)/2
        rbox(mesh,[x,rr*cos(q),rr*sin(q)],[.014,(r1-r0)/2+.006,w],4,{e:.35,seg:[10,6],rot:[q,0,0]})
      }
    }
    for(let k=0;k<5;k++){const q=2*PI*k/5+.63;tube(mesh,[face-.012,.045*cos(q),.045*sin(q)],[face-.002,.045*cos(q),.045*sin(q)],.007,5,{seg:6})}
  }else if(style==='multi'){
    // Concave split spokes: the hub sits 40 mm deeper than the lip, each
    // spoke pair sweeps out to the rim over a dark inner barrel.
    lathe([[face-.075,rim-.03],[face-.08,.1]],3,48)
    lathe([[face-.05,.082],[face-.038,.074],[face-.03,.05],[face-.028,.0]],4,40)
    const pairs=spokes/2|0
    for(let k=0;k<pairs;k++)for(const j of [-1,1]){
      const q=2*PI*k/pairs+j*.105,path=[]
      for(let i=0;i<=10;i++){
        const t=i/10,r=mix(.07,rim-.014,t),x=face-.044+.04*pow(t,.7)
        path.push({p:[x,r*cos(q+j*.05*t),r*sin(q+j*.05*t)],n:[1,0,0]})
      }
      const w=.0085
      sweepTo(mesh,path,[[-.016,-w],[0,-w],[.0025,-w*.55],[.0025,w*.55],[0,w],[-.016,w]],4)
    }
    for(let k=0;k<5;k++){const q=2*PI*k/5+.63;tube(mesh,[face-.036,.052*cos(q),.052*sin(q)],[face-.024,.052*cos(q),.052*sin(q)],.0075,5,{seg:6})}
  }else{
    // Recessed dark disc with spokes standing proud.
    lathe([[face-.05,rim-.03],[face-.06,.11]],3,32)
    lathe([[face-.035,.115],[face-.012,.1],[face-.004,.06],[face,.0]],style==='alloy'?4:5,32)
    for(let k=0;k<spokes;k++){
      const q=2*PI*k/spokes
      for(const [len,off] of [[rim-.13,.5]]){
        const r=.1+len*off
        rbox(mesh,[face-.022,r*cos(q),r*sin(q)],[.016,len/2+.01,.028],metal,{e:.35,seg:[10,6],rot:[q,0,0]})
      }
    }
    for(let k=0;k<6;k++){const q=2*PI*k/6+.3;tube(mesh,[face-.01,.07*cos(q),.07*sin(q)],[face+.002,.07*cos(q),.07*sin(q)],.009,5,{seg:6})}
  }
  // Brake disc and a dark hub carrier behind the spokes.
  lathe([[-.02,rim*.78],[-.02,.09],[.01,.09]],17,32)
  return mesh
}

// Open sweep for the wheel builder (defined before sweep() below).
function sweepTo(mesh,path,prof,m){return sweep(mesh,path,prof,m)}
// ------------------------------------------------------------------ occlusion
// Ray-march a coarse voxel copy of the scene geometry. Rays below the
// ground plane are blocked, giving contact shade under the sills.
// soft: sky-weighted (rays toward the zenith count most, the ground half),
// filtered wider and mapped to a gentle range, for the skin bodies.
export function occlusion(mesh,{extra=[],cell=.035,rays=40,reach=1.1,ground=true,floor=0,range=[0,mesh.count],soft=false}={}){
  const all=[mesh,...extra]
  const lo=[9,9,9],hi=[-9,-9,-9]
  for(const m of all)for(let k=0;k<m.count;k++)for(let j=0;j<3;j++){lo[j]=min(lo[j],m.pos[k*3+j]);hi[j]=max(hi[j],m.pos[k*3+j])}
  for(let j=0;j<3;j++){lo[j]-=.1;hi[j]+=.1}
  const n=[0,1,2].map(j=>Math.ceil((hi[j]-lo[j])/cell))
  const vox=new Uint8Array(n[0]*n[1]*n[2])
  const at=(x,y,z)=>{
    const i=Math.floor((x-lo[0])/cell),j=Math.floor((y-lo[1])/cell),k=Math.floor((z-lo[2])/cell)
    if(i<0||j<0||k<0||i>=n[0]||j>=n[1]||k>=n[2])return -1
    return (k*n[1]+j)*n[0]+i
  }
  for(const m of all)for(let t=0;t<m.idx.length;t+=3){
    const a=m.idx[t]*3,b=m.idx[t+1]*3,c=m.idx[t+2]*3
    if(m.mat[m.idx[t]]===1)continue // glass lets sky in
    const P=m.pos
    const e1=hypot(P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2]),e2=hypot(P[c]-P[a],P[c+1]-P[a+1],P[c+2]-P[a+2])
    const s=Math.ceil(max(e1,e2)/(cell*.5))+1
    for(let u=0;u<=s;u++)for(let v=0;v<=s-u;v++){
      const fu=u/s,fv=v/s
      const x=P[a]+(P[b]-P[a])*fu+(P[c]-P[a])*fv,y=P[a+1]+(P[b+1]-P[a+1])*fu+(P[c+1]-P[a+1])*fv,z=P[a+2]+(P[b+2]-P[a+2])*fu+(P[c+2]-P[a+2])*fv
      const id=at(x,y,z)
      if(id>=0)vox[id]=1
    }
  }
  // Fixed hemisphere directions (cosine weighted, golden spiral).
  const dirs=[]
  for(let i=0;i<rays;i++){
    const r=sqrt((i+.5)/rays),q=i*2.39996
    dirs.push([r*cos(q),r*sin(q),sqrt(1-r*r)])
  }
  const step=cell*.7
  const raw=new Float32Array(range[1]-range[0])
  for(let k=range[0];k<range[1];k++){
    const nn=[mesh.nor[k*3],mesh.nor[k*3+1],mesh.nor[k*3+2]]
    // Start one and a half cells off the skin: a ray leaving a curved panel
    // at a grazing angle otherwise re-enters the panel's own voxels, and
    // the voxel staircase prints as blotches in the paint.
    const p=[mesh.pos[k*3]+nn[0]*cell*1.5,mesh.pos[k*3+1]+nn[1]*cell*1.5,mesh.pos[k*3+2]+nn[2]*cell*1.5]
    const t=abs(nn[1])<.9?norm(cross(nn,[0,1,0])):norm(cross(nn,[1,0,0])),s=cross(nn,t)
    let open=0,wsum=0
    for(const d of dirs){
      const w=[t[0]*d[0]+s[0]*d[1]+nn[0]*d[2],t[1]*d[0]+s[1]*d[1]+nn[1]*d[2],t[2]*d[0]+s[2]*d[1]+nn[2]*d[2]]
      let hit=0
      for(let l=cell*.4;l<reach;l+=step){
        const x=p[0]+w[0]*l,y=p[1]+w[1]*l,z=p[2]+w[2]*l
        if(ground&&y<floor){hit=soft?.5:.85;break}
        const id=at(x,y,z)
        if(id<0)break
        if(vox[id]){hit=1-.35*l/reach;break}
      }
      const wt=soft?.25+.75*max(0,w[1]):1
      open+=(1-hit)*wt;wsum+=wt
    }
    raw[k-range[0]]=open/wsum
  }
  // Filter over neighbours on the same sheet (similar normal, within a
  // few centimetres) so the fixed ray set leaves no per-vertex grain.
  const r=cell*(soft?3.2:2),hash=new Map(),key=(x,y,z)=>x+','+y+','+z
  for(let k=range[0];k<range[1];k++){
    const c=key(Math.floor(mesh.pos[k*3]/r),Math.floor(mesh.pos[k*3+1]/r),Math.floor(mesh.pos[k*3+2]/r))
    let l=hash.get(c);if(!l)hash.set(c,l=[]);l.push(k)
  }
  for(let k=range[0];k<range[1];k++){
    const x=mesh.pos[k*3],y=mesh.pos[k*3+1],z=mesh.pos[k*3+2]
    const cx=Math.floor(x/r),cy=Math.floor(y/r),cz=Math.floor(z/r)
    let sum=0,wsum=0
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let q=-1;q<=1;q++){
      const l=hash.get(key(cx+i,cy+j,cz+q))
      if(l)for(const o of l){
        const d=hypot(mesh.pos[o*3]-x,mesh.pos[o*3+1]-y,mesh.pos[o*3+2]-z)
        const nd=mesh.nor[o*3]*mesh.nor[k*3]+mesh.nor[o*3+1]*mesh.nor[k*3+1]+mesh.nor[o*3+2]*mesh.nor[k*3+2]
        if(d>r||nd<.6)continue
        const w=(1-d/r)*(nd-.6)
        sum+=raw[o-range[0]]*w;wsum+=w
      }
    }
    const o=wsum>0?sum/wsum:raw[k-range[0]]
    mesh.occ[k]=soft?Math.round(255*min(1,.34+.78*pow(o,1.1))):Math.round(min(255,max(18,22+235*pow(o,.8))))
  }
}

// ================================================================== skin
// Second-generation coachwork. A body is a structured grid of stations
// (along z) by rows (round the half section, floor centre to roof centre).
// Every row is a function of absolute height or width at its station, so
// the surface is one smooth field and the grid only tessellates it:
//   floor, tub    flat floor; inside a wheel opening the tub wall and liner
//   lip           rolled edge of the sill, or of the wheel opening
//   side          tucked under at the sill, widest at S.yM, leaning in to the
//                 shoulder, with feature lines (tents) and fender flares
//                 grown out of the side round each opening
//   shoulder      a cubic roll from the side over into the top
//   ledge..roof   in the greenhouse: belt shelf, belt moulding, side glass
//                 with tumblehome and bow, DLO frame, roof side radius and a
//                 crowned roof. Off it the same rows lie on the crowned bonnet
//                 or deck, the moulding rows sinking into the lid shut groove.
// The ends close in plan along a superellipse to the centre line, so nose
// and tail are doubly curved volumes, not caps; S.noseZ/S.tailZ shape them
// in profile. Recesses (grille, intakes, lamp pockets, handle cups) are
// pushed in along the surface normal with soft walls; shut lines are real
// grooves, a station or row pair sunk 4.5 mm.
const sabs=(t,r)=>sqrt(t*t+r*r)-r
const closeCurve=(u,n)=>u>=1?1:u<=0?0:pow(1-pow(1-u,n),1/n)
export function plan(S,z){
  let c=1
  if(z<S.nose+S.endF.len)c=closeCurve((z-S.nose)/S.endF.len,S.endF.n)
  if(z>S.tail-S.endR.len)c=min(c,closeCurve((S.tail-z)/S.endR.len,S.endR.n))
  return c
}
const val=(f,z)=>typeof f==='function'?f(z):f
// Unscaled half width of the side at height y (before the plan closure).
export function sideX(S,z,y){
  const W=S.W(z),yb=S.bot(z),yM=S.yM(z),yS=S.belt(z)-val(S.shH,z)
  let x
  if(y<yM){const t=min(1.3,(yM-y)/max(.05,yM-yb));x=W-val(S.tuck,z)*pow(t,S.tuckP??2.2)}
  else{const t=min(1.2,(y-yM)/max(.04,yS-yM));x=W-val(S.lean,z)*pow(t,S.leanP??1.7)}
  for(const l of S.tents??[]){
    const yc=val(l.y,z),t=sabs(y-yc,l.r??.004)/l.w
    if(t>=1)continue
    const fade=l.z?smoothstep(l.z[0],l.z[1],z)*smoothstep(l.z[3],l.z[2],z):1
    x+=val(l.d,z)*(1-t)*(1-t)*fade
  }
  for(const [k,za] of S.axles.entries()){
    const f=S.flare?.[k]
    if(!f)continue
    const r=hypot(z-za,(y-S.archY[k])*(f.sy??1))
    x+=f.d*(1-smoothstep(S.arch[k]+f.r0,S.arch[k]+f.r1,r))*(1-smoothstep(f.y1-f.fy,f.y1,y))
  }
  return x
}
function rowCounts(S,d){
  const n=(k,m=2)=>max(m,Math.round(k*d))
  const R=S.rows??{}
  return {below:n(R.below??10,4),above:n(R.above??10,4),shoulder:n(R.shoulder??7,4),glass:n(R.glass??6,3),
    pillar:n(R.pillar??3,2),roof:n(R.roof??12,5),lid:n(R.lid??4,2)}
}
// Stations: uniform along the middle, by plan arc length round the ends,
// dense through the wheel openings, exact pairs at grooves and features.
function skinStations(S,density){
  const list=[],add=(z,tag,o)=>{if(z>=S.nose-1e-9&&z<=S.tail+1e-9)list.push({z,tag,...o})}
  const hm=(S.step??.03)/density,he=(S.endStep??.014)/density
  const zf=S.nose+S.endF.len,zr=S.tail-S.endR.len
  for(let z=zf;z<zr;z+=hm)add(z)
  add(zr)
  for(const [z0,E,dir] of [[S.nose,S.endF,1],[S.tail,S.endR,-1]]){
    const Wr=S.W(z0+dir*E.len)+.02,pts=[],s=[0]
    for(let k=0;k<=600;k++){const u=k/600;pts.push([closeCurve(u,E.n)*Wr,z0+dir*E.len*u*u])}
    for(let k=1;k<=600;k++)s.push(s[k-1]+hypot(pts[k][0]-pts[k-1][0],pts[k][1]-pts[k-1][1]))
    const N=max(4,Math.ceil(s[600]/he))
    for(let q=0,k=0;q<N;q++){
      const t=s[600]*q/N
      while(s[k+1]<t)k++
      const f=(t-s[k])/(s[k+1]-s[k]||1)
      add(mix(pts[k][1],pts[k+1][1],f),'end')
    }
  }
  for(const [k,za] of S.axles.entries()){
    const Ra=S.arch[k],q=Math.round(24*min(1.5,density))
    for(let i=1;i<q;i++)add(za-Ra*cos(PI*i/q),'arch')
    add(za-Ra,'edgeOut');add(za-Ra+1e-4,'edgeIn');add(za+Ra-1e-4,'edgeIn');add(za+Ra,'edgeOut')
  }
  for(const z of S.features??[])add(z)
  for(const [g,G] of (S.gaps??[]).entries()){
    add(G.z-.0052,'gapO',{gap:g});add(G.z-.0016,'gapI',{gap:g});add(G.z+.0016,'gapI',{gap:g});add(G.z+.0052,'gapO',{gap:g})
  }
  list.sort((a,b)=>a.z-b.z)
  const out=[],hard=t=>t&&t!=='arch'
  for(const s of list){
    const last=out[out.length-1]
    // The tail tip itself must survive (the closure is steep right at it).
    if(last&&s.z-last.z<1e-7&&abs(s.z-S.tail)<1e-9){out[out.length-1]=s;continue}
    if(last&&s.z-last.z<1e-7&&!(s.tag==='edgeIn'||last.tag==='edgeIn'))continue
    if(last&&s.z-last.z<.0035&&!hard(s.tag)&&!hard(last.tag))continue
    if(last&&s.z-last.z<.0035&&!hard(s.tag)&&hard(last.tag))continue
    if(last&&s.z-last.z<.0035&&hard(s.tag)&&!hard(last.tag)&&last.tag!=='end'){out[out.length-1]=s;continue}
    out.push(s)
  }
  return out
}
// Greenhouse weight: 1 between the cowl and the deck.
const ghOf=(S,z)=>smoothstep(S.cowl-(S.ghRamp??.12),S.cowl-.01,z)*smoothstep(S.deck+(S.ghRamp??.12),S.deck+.01,z)
// Half section at station s: points and a tag per span (span k ends at point k+1).
export function skinSection(S,s){
  const z=s.z,R=S.rowsN
  const c=plan(S,z)
  const yb=S.bot(z),yB=S.belt(z),top=S.top(z)
  const yA=max(yb,archTop(S,z,s.tag)),yL=yA+.032
  // Where the wheel opening reaches above the foot of the shoulder the side
  // starts at the arch lip. Run down to the crease and up again, the skin lay
  // folded on itself there and the hidden sheet broke through in patches: on
  // the Stallion a dark crescent over the front tyre.
  const yS0=yB-val(S.shH,z),yS=S.unfold?max(yS0,min(yB-.02,yL+.02)):yS0
  const shH=S.unfold?yB-yS:val(S.shH,z),tight=S.unfold?min(1,max(.05,(yS-yL)/.07)):1
  const X=y=>sideX(S,z,y)
  const G=s.gap!=null?S.gaps[s.gap]:null,sink=s.tag==='gapI'?.0045:0
  const sunk=(y,part)=>G&&sink&&G.part===part&&y>=val(G.y0,z)&&y<=val(G.y1,z)
  const pts=[],seg=[],rows=[]
  const P=(x,y,t)=>{if(t){seg.push(t)};pts.push([x,y])}
  const xT=min(S.tub,X(yb+.03)-.1)
  P(0,yb);P(xT*.5,yb,'floor');P(xT,yb,'floor');P(xT,yA,'tub')
  const xL=X(yL)
  P(xL-.045,yA,'liner');P(xL-.016,yA+.005,'lip');P(xL-.005,yA+.016,'lip');P(xL,yL,'lip')
  const yc0=S.crease?val(S.crease,z):(yL+yS)/2
  const yc=min(yS-.035*tight,max(yL+.035*tight,yc0))
  const side=y=>{let x=X(y);if(sunk(y,'side'))x-=sink;return x}
  for(let i=1;i<=R.below;i++){const y=mix(yL,yc-.017*tight,i/R.below);P(side(y),y,'side')}
  for(const d of [-.009,-.0035,0,.0035,.009])P(side(yc+d*tight),yc+d*tight,'side')
  for(let i=0;i<=R.above;i++){const y=mix(yc+.017*tight,yS,i/R.above);P(side(y),y,'side')}
  // Shoulder: cubic from the side tangent to the top tangent.
  const gh=ghOf(S,z)
  const x0=X(yS),dx=(X(yS)-X(yS-.01))/.01
  // (the shut line of the bonnet keeps its course over the wheel)
  const shW=val(S.shW,z),xB=(S.leggera?x0:X(yS0))-shW
  const lidTop=top,lidP=S.lidP??2
  const lidSlope=(lidTop-yB)*lidP/max(.05,xB)
  const shelf=val(S.ins,z)*gh
  const inSlope=mix(lidSlope,.08,gh)
  const t0=norm([dx,1,0]),t3=norm([-1,inSlope,0])
  const p0=[x0,yS],p3=[xB,yB]
  const p1=[p0[0]+t0[0]*shH*.6,p0[1]+t0[1]*shH*.6],p2=[p3[0]-t3[0]*shW*.55,p3[1]-t3[1]*shW*.55]
  for(let i=1;i<=R.shoulder;i++){
    const t=i/R.shoulder,u=1-t,a=u*u*u,b=3*u*u*t,cc=3*u*t*t,d=t*t*t
    const x=a*p0[0]+b*p1[0]+cc*p2[0]+d*p3[0],y=a*p0[1]+b*p1[1]+cc*p2[1]+d*p3[1]
    P(sunk(y,'side')?x-sink*(1-t):x,y,'shoulder')
  }
  // Top: lid layout and greenhouse layout, blended by gh.
  const lidY=x=>yB+(lidTop-yB)*(1-pow(min(1,max(0,x)/xB),lidP))
  const nTop=R.glass+3+R.pillar+R.roof
  const L=[],H=[]
  const lidSink=(x)=>sunk(lidY(x),'lid')?sink:0
  const cut=VIA&&S.leggera?0:.0045
  L.push([xB-.004,lidY(xB-.004)],[xB-.0085,lidY(xB-.0085)-cut],[xB-.0125,lidY(xB-.0125)-cut])
  const xl=xB-.017
  if(S.lid)L.push(...S.lid(z,xl,yB,nTop))
  else for(let k=1;k<=nTop;k++){const x=xl*(1-(k-1)/(nTop-1));L.push([x,lidY(x)-lidSink(x)])}
  const Wg=xB-shelf,crown=val(S.crown,z),eY=top-crown
  const g0=yB+.022,g1=max(g0,eY-.034),Wr=Wg-S.tumble*(g1-g0),bow=(S.glassBow??0)*gh
  H.push([Wg+.009,yB+.003],[Wg+.003,yB+.007],[Wg,yB+.016])
  for(let k=1;k<=R.glass;k++){const t=k/R.glass;H.push([mix(Wg-.003,Wr,t)+bow*sin(PI*t),mix(g0,g1,t)])}
  H.push([Wr-.002,g1+.013],[Wr-.009,max(g1+.013,eY-.007)],[Wr-.021,max(g1+.013,eY+.001)])
  const xr=Wr-.021,yr=max(g1+.013,eY+.001),pS=S.pillarS??.1
  const roofY=x=>yr+(top-yr)*(1-pow(x/xr,2))
  for(let k=1;k<=R.pillar;k++){const x=xr*(1-pS*k/R.pillar);H.push([x,roofY(x)])}
  for(let k=1;k<=R.roof;k++){const x=xr*(1-pS)*(1-k/R.roof);H.push([x,roofY(x)])}
  const tags=['ledge','gap','trim',...Array(R.glass).fill('glass'),'frame','drip','drip',...Array(R.pillar).fill('pillar'),...Array(R.roof).fill('roof')]
  for(let k=0;k<tags.length;k++)P(mix(L[k][0],H[k][0],gh),mix(L[k][1],H[k][1],gh),tags[k])
  for(const p of pts)p[0]*=c
  return {pts,seg,gh}
}
// Per-point normal of a structured grid (outward for the right half).
function gridNormals(P){
  const ni=P.length,nj=P[0].length
  return P.map((row,i)=>row.map((p,j)=>{
    const a=P[max(0,i-1)][j],b=P[min(ni-1,i+1)][j],c=P[i][max(0,j-1)],d=P[i][min(nj-1,j+1)]
    const n=cross(sub(d,c),sub(b,a))
    const l=hypot(...n)
    return l>1e-12?[n[0]/l,n[1]/l,n[2]/l]:[0,0,0]
  }))
}
// Rounded rectangle distance (2D), optional rotation and shear of x with y.
export function rrect(cx,cy,hx,hy,r,{ang=0,shear=0}={}){
  const ca=cos(ang),sa=sin(ang)
  return (x,y)=>{
    let u=x-cx,v=y-cy
    ;[u,v]=[u*ca+v*sa,-u*sa+v*ca]
    u-=shear*v
    const qx=abs(u)-hx+r,qy=abs(v)-hy+r
    return hypot(max(qx,0),max(qy,0))+min(max(qx,qy),0)-r
  }
}
// Coordinates of a point in a recess's own plane.
function featUV(f,p){
  switch(f.axis){
    case 'x':return [p[2],p[1]]
    case 'y':return [abs(p[0]),p[2]]
    default:return [abs(p[0]),p[1]]
  }
}
function featWeight(f,p,n){
  if(f.z&&(p[2]<f.z[0]||p[2]>f.z[1]))return 0
  if(f.facing){const d=f.facing(n);if(d<=0)return 0;return min(1,d)}
  return 1
}
export function featureAt(S,p,n){
  let hit=null
  for(const f of S.recesses??[]){
    if(!featWeight(f,p,n))continue
    const [u,v]=featUV(f,p),d=f.sd(u,v)
    if(d< -(f.e??.008)*.85)hit=f
  }
  return hit
}
export function skin(mesh,S,{density=1,mats}={}){
  S.rowsN=rowCounts(S,density);S.unfold=true;S.leggera=density<1
  if(VIA&&S.leggera)S.gaps=[]
  const st=skinStations(S,density)
  const secs=st.map(s=>skinSection(S,s))
  const nj=secs[0].pts.length
  for(const s of secs)if(s.pts.length!==nj)throw Error('section size changed')
  const seg=secs[0].seg
  let P=st.map((s,i)=>secs[i].pts.map(([x,y])=>[x,y,s.z]))
  // Slanted pillars: above the belt the rows near a slant station are
  // re-evaluated a little fore or aft, so a window edge on a station runs
  // along the pillar instead of straight up.
  const first=seg.indexOf('ledge')+1,lastRow=seg.lastIndexOf('pillar')+1
  if(S.slants?.length)for(let i=0;i<st.length;i++){
    const z=st[i].z
    let w=0
    for(const [zs,k,h=.3] of S.slants)w+=k*smoothstep(h,0,abs(z-zs))
    if(!w)continue
    for(let j=first;j<=lastRow;j++){
      const fade=j>seg.lastIndexOf('drip')+1?1-(j-seg.lastIndexOf('drip')-1)/(lastRow-seg.lastIndexOf('drip')):1
      const dz=w*max(0,P[i][j][1]-S.belt(z))*fade
      if(abs(dz)<1e-6)continue
      const q=skinSection(S,{z:z+dz,tag:st[i].tag}).pts[j]
      P[i][j]=[q[0],q[1],z+dz]
    }
  }
  // End profiles and plan bow.
  for(const row of P)for(const p of row){
    const [x,y,z]=p
    for(const [E,dir] of [[S.noseZ,-1],[S.tailZ,1]]){
      if(!E)continue
      const end=dir<0?S.nose:S.tail,u=(z-end)*dir/E.zone+1
      if(u<=0)continue
      const w=min(1,u)**2,Wb=S.W(end-dir*E.zone)
      p[2]+=-dir*(E.f(y)+E.bow*(1-min(1,(x/Wb)**2)))*w
    }
  }
  // Snap grid points near the rim and the floor edge of each recess onto
  // those contours (in the recess plane), so openings have clean outlines
  // and the material edge runs along the floor contour.
  const P0=P.map(r=>r.map(p=>[...p]))
  if(S.recesses?.length&&S.snap){
    const N=gridNormals(P),done=new Set()
    for(const f of S.recesses){
      if(f.add)continue
      const e=f.e??.008
      for(let i=0;i<P.length;i++)for(let j=0;j<nj;j++){
        const p=P[i][j],key=i*4096+j
        if(done.has(key)||!featWeight(f,p,N[i][j]))continue
        const [u,v]=featUV(f,p),d=f.sd(u,v)
        if(d>.03||d< -e-.03)continue
        let sp=9
        for(const [a,b] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){const q=P[a]?.[b];if(q){const l=hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]);if(l>1e-5)sp=min(sp,l)}}
        const t=abs(d)<abs(d+e)?0:-e
        if(abs(d-t)>.45*sp)continue
        const h=1e-4,gu=(f.sd(u+h,v)-f.sd(u-h,v))/(2*h),gv=(f.sd(u,v+h)-f.sd(u,v-h))/(2*h),gl=hypot(gu,gv)||1
        const du=-(d-t)*gu/gl,dv=-(d-t)*gv/gl
        const sx=p[0]<0?-1:1
        if(f.axis==='x'){p[2]+=du;p[1]+=dv}
        else if(f.axis==='y'){if(p[0]>1e-6)p[0]+=sx*du;p[2]+=dv}
        else{if(p[0]>1e-6)p[0]=max(1e-5,p[0]+sx*du);p[1]+=dv}
        done.add(key)
      }
    }
  }
  // Recesses along the surface normal.
  if(S.recesses?.length){
    const N=gridNormals(P)
    const D=P.map(r=>r.map(()=>0))
    for(const f of S.recesses)if(!f.c||f.add)for(let i=0;i<P.length;i++)for(let j=0;j<nj;j++){
      const p=P[i][j],w=featWeight(f,p,N[i][j])
      if(!w)continue
      const [u,v]=featUV(f,p),d=f.sd(u,v),e=f.e??.008
      const k=(1-smoothstep(-e,0,d))*w
      if(k>0)D[i][j]=f.add?D[i][j]+f.depth*k:max(D[i][j],f.depth*k)
    }
    for(let i=0;i<P.length;i++)for(let j=0;j<nj;j++)if(D[i][j]){
      const n=N[i][j],p=P[i][j]
      P[i][j]=[max(p[0]<1e-6?0:-1,p[0]-n[0]*D[i][j]),p[1]-n[1]*D[i][j],p[2]-n[2]*D[i][j]]
      if(p[0]<1e-6)P[i][j][0]=0
    }
  }
  // Inserted openings: the lattice is cut away over each one (any corner
  // inside the outline) and the insert's lip covers the ragged cut; lipW
  // records how far outside the outline the cut reaches.
  const hole=new Set(),trims=[]
  {
    const N=gridNormals(P)
    for(const f of S.recesses??[]){
      if(!f.c||f.add)continue
      const D=P.map(r=>r.map(p=>f.sd(...featUV(f,p))))
      let reach=0
      // A coarse (traffic) lattice would lose cells of 5 cm around every
      // opening, more than a lip can hide. Its cells are split along the
      // outline and cut MARGIN outside it, so a narrow lip covers the cut.
      if(density<1){
        const MARGIN=.006,Q=3
        for(let i=0;i<P.length-1;i++)for(let j=0;j<nj-1;j++){
          const at=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],c=at.map(([a,b])=>D[a][b])
          if(min(...c)>.09)continue
          const q=at.map(([a,b])=>P[a][b]),nq=at.map(([a,b])=>N[a][b])
          const nm=[0,1,2].map(k=>nq.reduce((a,n)=>a+n[k],0)/4),pm=[0,1,2].map(k=>q.reduce((a,p)=>a+p[k],0)/4)
          if(!featWeight(f,pm,nm))continue
          const mix4=(v,s,t)=>[0,1,2].map(k=>(v[0][k]*(1-s)+v[1][k]*s)*(1-t)+(v[3][k]*(1-s)+v[2][k]*s)*t)
          const fine=[]
          let inside=false
          for(let a=0;a<=Q;a++){fine[a]=[];for(let b=0;b<=Q;b++){
            const p=mix4(q,a/Q,b/Q),d=f.sd(...featUV(f,p))-MARGIN
            if(d<0)inside=true
            fine[a][b]={p,n:mix4(nq,a/Q,b/Q),d}
          }}
          if(!inside)continue
          const key=i*4096+j
          // Two openings share a cell: cut what the first one left.
          const old=trims.find(t=>t.key===key),polys=old?old.polys.splice(0):[]
          if(!old)for(let a=0;a<Q;a++)for(let b=0;b<Q;b++)polys.push([fine[a][b],fine[a+1][b],fine[a+1][b+1],fine[a][b+1]])
          const kept=old?old.polys:[]
          for(const poly of polys){
            const o=[]
            for(let k=0;k<poly.length;k++){
              const u=poly[k],v=poly[(k+1)%poly.length]
              const du=old?f.sd(...featUV(f,u.p))-MARGIN:u.d,dv=old?f.sd(...featUV(f,v.p))-MARGIN:v.d
              if(du>=0)o.push(u)
              if(du<0!==dv<0){const t=du/(du-dv);o.push({p:u.p.map((x,m)=>x+(v.p[m]-x)*t),n:u.n.map((x,m)=>x+(v.n[m]-x)*t),d:0})}
            }
            if(o.length>2)kept.push(o)
          }
          if(!old){hole.add(key);trims.push({key,i,j,polys:kept})}
        }
        f.lipW=.017
        continue
      }
      for(let i=0;i<P.length-1;i++)for(let j=0;j<nj-1;j++){
        const c=[D[i][j],D[i+1][j],D[i+1][j+1],D[i][j+1]]
        if(min(...c)>=0)continue
        // Facing and range by the cell as a whole (its mean normal and
        // centre), so end-cap cells spanning two faces are left alone.
        const q=[P[i][j],P[i+1][j],P[i+1][j+1],P[i][j+1]],nq=[N[i][j],N[i+1][j],N[i+1][j+1],N[i][j+1]]
        const nm=[0,1,2].map(k=>nq.reduce((a,n)=>a+n[k],0)/4),pm=[0,1,2].map(k=>q.reduce((a,p)=>a+p[k],0)/4)
        if(!featWeight(f,pm,nm))continue
        hole.add(i*4096+j);reach=max(reach,...c)

      }
      f.lipW=max(f.lipW??0,min(.06,reach+.003))
    }
  }
  const mat=[],group=[]
  const fr=seg.indexOf('pillar'),rr=seg.indexOf('roof')
  const zones=S.creases??[]
  const N0=gridNormals(P)
  for(let i=0;i<st.length-1;i++){
    mat[i]=[];group[i]=[]
    const zm=(st[i].z+st[i+1].z)/2,gh=(secs[i].gh+secs[i+1].gh)/2
    const zone=zones.filter(z=>zm>z).length
    const gi=st[i].tag==='gapI'&&st[i+1].tag==='gapI'?S.gaps[st[i].gap]:null
    const gw=!gi&&st[i].gap!=null&&st[i+1].gap!=null&&st[i].gap===st[i+1].gap
    for(let j=0;j<nj-1;j++){
      const tag=seg[j],a=P[i][j],b=P[i+1][j+1]
      const c={x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,z:zm,gh,j,i,rk:j-fr,sk:j-seg.indexOf('side'),roof:j>=rr,zone,
        edge:st[i].tag?.startsWith('edge')&&st[i+1].tag?.startsWith('edge')}
      const fp=[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2]
      c.feature=featureAt(S,fp,N0[i][j])
      let m=mats(tag,c)
      const under=m
      let g={floor:1,tub:2,liner:3,lip:4,side:5,shoulder:5,ledge:5,gap:7,trim:8,glass:9,frame:10,drip:11,pillar:11,roof:11}[tag]??15
      if(gh<.5&&(tag==='ledge'||tag==='gap'||tag==='trim'||tag==='glass'||tag==='frame'||tag==='drip'||tag==='pillar'||tag==='roof'))g=11
      if(!(VIA&&S.leggera)){
        if(gh<.5&&(tag==='gap'||tag==='trim'))g=tag==='trim'?60:61
        if(gh<.5&&tag==='glass'&&j===seg.indexOf('glass'))g=62
      }
      if(g===11||g===9||g===10)g+=zone*20
      if(c.edge)g+=400
      if(gi&&c.y>=val(gi.y0,zm)-.002&&c.y<=val(gi.y1,zm)+.002&&(tag==='side'||tag==='shoulder'||gi.part==='lid')){m=3;g+=600}
      else if(gw&&c.y>=val(S.gaps[st[i].gap].y0,zm)&&c.y<=val(S.gaps[st[i].gap].y1,zm))g+=700
      if(c.feature&&c.feature.mat!=null){m=c.feature.mat;g+=800}
      if(hole.has(i*4096+j)){const t=trims.find(t=>t.i===i&&t.j===j);if(t)t.m=VIA?under:m;m=-1}
      mat[i][j]=m;group[i][j]=g
    }
  }
  const from=mesh.count
  grid(mesh,P,mat,group)
  for(const side of [1,-1])for(const t of trims){
    if(t.m<0)continue
    const ids=new Map(),id=v=>{
      const key=v.p.map(x=>Math.round(x*2e4)).join()
      let k=ids.get(key)
      if(k===undefined)ids.set(key,k=mesh.vert([v.p[0]*side,v.p[1],v.p[2]],[v.n[0]*side,v.n[1],v.n[2]],t.m))
      return k
    }
    for(const o of t.polys){
      const v=o.map(id)
      for(let k=1;k<v.length-1;k++){
        if(v[0]===v[k]||v[k]===v[k+1]||v[0]===v[k+1])continue
        if(side>0)mesh.idx.push(v[0],v[k+1],v[k]);else mesh.idx.push(v[0],v[k],v[k+1])
      }
    }
  }
  // The undisplaced surface, for placing inserts over the recesses.
  const ghost=new Mesh()
  grid(ghost,P0,P0.slice(1).map(r=>r.slice(1).map(()=>0)),P0.slice(1).map(r=>r.slice(1).map(()=>1)))
  return {P,P0,st,seg,from,to:mesh.count,ghost}
}

// ------------------------------------------------------------------ probes
// Ray casts against triangles of a mesh range, binned on the plane across
// the ray axis. hit(axis, a, b, dir) casts along axis 0/1/2 through the
// other two coordinates (a, b) and returns the first point and its normal.
export function prober(mesh,from=0,to=mesh.count,{cell=.05,skip}={}){
  const tris=[]
  for(let t=0;t<mesh.idx.length;t+=3){
    const a=mesh.idx[t],b=mesh.idx[t+1],c=mesh.idx[t+2]
    if(a<from||a>=to)continue
    if(skip&&skip(mesh.mat[a]))continue
    tris.push(a,b,c)
  }
  const bins=[null,null,null]
  const ax=[[1,2],[0,2],[0,1]]
  function build(k){
    const [u,v]=ax[k],m=new Map()
    for(let t=0;t<tris.length;t+=3){
      let lu=9,hu=-9,lv=9,hv=-9
      for(let q=0;q<3;q++){const p=tris[t+q]*3;lu=min(lu,mesh.pos[p+u]);hu=max(hu,mesh.pos[p+u]);lv=min(lv,mesh.pos[p+v]);hv=max(hv,mesh.pos[p+v])}
      for(let i=Math.floor(lu/cell);i<=Math.floor(hu/cell);i++)for(let j=Math.floor(lv/cell);j<=Math.floor(hv/cell);j++){
        const key=i*100003+j
        let l=m.get(key);if(!l)m.set(key,l=[]);l.push(t)
      }
    }
    return m
  }
  return function hit(k,a,b,dir=1,{near=-9,far=9}={}){
    const [u,v]=ax[k]
    const m=bins[k]??(bins[k]=build(k))
    const l=m.get(Math.floor(a/cell)*100003+Math.floor(b/cell))
    let best=null,bt=dir>0?far:near
    if(!l)return null
    for(const t of l){
      const P=[tris[t],tris[t+1],tris[t+2]].map(i=>[mesh.pos[i*3],mesh.pos[i*3+1],mesh.pos[i*3+2]])
      // Barycentric in the (u,v) plane.
      const x0=P[0][u],y0=P[0][v],x1=P[1][u],y1=P[1][v],x2=P[2][u],y2=P[2][v]
      const det=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
      if(abs(det)<1e-14)continue
      const l0=((y1-y2)*(a-x2)+(x2-x1)*(b-y2))/det,l1=((y2-y0)*(a-x2)+(x0-x2)*(b-y2))/det,l2=1-l0-l1
      if(l0<-1e-9||l1<-1e-9||l2<-1e-9)continue
      const w=l0*P[0][k]+l1*P[1][k]+l2*P[2][k]
      if(dir>0?w<bt&&w>near:w>bt&&w<far){
        bt=w
        const I=[tris[t],tris[t+1],tris[t+2]]
        const n=[0,1,2].map(j=>l0*mesh.nor[I[0]*3+j]+l1*mesh.nor[I[1]*3+j]+l2*mesh.nor[I[2]*3+j])
        const p=[0,0,0];p[u]=a;p[v]=b;p[k]=w
        best={p,n:norm(n),mat:mesh.mat[I[0]]}
      }
    }
    return best
  }
}
// Sweep a profile along a path lying on a surface. path: [{p,n}] with the
// surface normal n; prof: [[out, side]] offsets along n and along the
// in-surface perpendicular (n x tangent). Smooth normals from the strip.
export function sweep(mesh,path,prof,m,{closed=false,flip=false}={}){
  const np=path.length,nv=prof.length,from=mesh.count,rows=[]
  for(let i=0;i<np;i++){
    const a=path[closed?(i-1+np)%np:max(0,i-1)].p,b=path[closed?(i+1)%np:min(np-1,i+1)].p
    const t=norm(sub(b,a)),n=path[i].n,s=norm(cross(n,t))
    rows.push(prof.map(([o,h])=>[path[i].p[0]+n[0]*o+s[0]*h,path[i].p[1]+n[1]*o+s[1]*h,path[i].p[2]+n[2]*o+s[2]*h]))
  }
  const NI=closed?np+1:np,R=i=>rows[i%np]
  for(let i=0;i<NI;i++)for(let j=0;j<nv;j++){
    const A=R(closed?(i-1+np)%np:max(0,i-1))[j],B=R(closed?(i+1)%np:min(np-1,i+1))[j]
    const C=R(i)[max(0,j-1)],D=R(i)[min(nv-1,j+1)]
    let n=cross(sub(B,A),sub(D,C))
    if(flip)n=n.map(v=>-v)
    mesh.vert(R(i)[j],n,m)
  }
  for(let i=0;i<NI-1;i++)for(let j=0;j<nv-1;j++){
    const a=from+i*nv+j
    flip?mesh.idx.push(a,a+nv+1,a+nv,a,a+1,a+nv+1):mesh.idx.push(a,a+nv,a+nv+1,a,a+nv+1,a+1)
  }
  return from
}
// Outline of a 2D distance field's zero set as a closed loop: march rays
// from the centre (fine for convex-ish shapes).
export function outline(sd,cx,cy,n=64,{reach=1.5}={}){
  const pts=[]
  for(let k=0;k<n;k++){
    const q=2*PI*k/n,dx=cos(q),dy=sin(q)
    let lo=0,hi=reach
    for(let it=0;it<40;it++){const m=(lo+hi)/2;if(sd(cx+dx*m,cy+dy*m)<0)lo=m;else hi=m}
    pts.push([cx+dx*lo,cy+dy*lo])
  }
  return pts
}
