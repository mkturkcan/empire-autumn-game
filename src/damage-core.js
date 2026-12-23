// Pure typed-array math shared by the module worker and the synchronous
// fallback. Keep this isolated from the renderer, DOM and route cache.
import {piegata} from './pieghe.js'
import {irrigidisci} from './stecche.js'
const {abs,min,max,sqrt,sin,cos,hypot,floor,ceil,round,sign,pow}=Math
const TAU=Math.PI*2
const PAGE_BITS=10
const PAGE_SIZE=1<<PAGE_BITS
export const MASK_SIZE=512
function clamp(x,a,b){return min(b,max(a,x))}
function smooth(a,b,x){
  const u=clamp((x-a)/(b-a),0,1)
  return u*u*(3-2*u)
}
export const FUGA=1.2 // (m, trattieni)
// Ease into the stop behind a rail or scuttle. A hard clamp flattens
// precisely the folds that should still be legible on a crushed corner.
// Evaluate the last fraction of remaining room on every strike so a
// lighter, later impact cannot relax a previously yielded panel.
function yieldToStop(offset,delta,limit){
  const direction=sign(delta),room=max(0,limit-offset*direction)
  const excess=abs(delta)-.826*room
  if(excess<=0)return offset+delta
  const margin=.174*room
  return offset+direction*(room-margin*margin/(margin+excess))
}
function random(seed){
  let x=seed|0
  return ()=>{
    x=x+0x6d2b79f5|0
    let t=Math.imul(x^x>>>15,1|x)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}

// One shared mask. R carries dark scored paint, G carries exposed metal,
// B is the fracture network in glass and lenses, A is the irregular wear edge.
// The texture is built without a canvas so it also works in CPU-only tests.
export function wearPixels(){
  const n=MASK_SIZE, texels=new Uint8Array(n*n*4), rand=random(0xe71d110)
  function plot(x,y,c,v){
    if(x<0||x>=n||y<0||y>=n)return
    const off=(y*n+x)*4+c
    texels[off]=max(texels[off],min(255,round(v*255)))
  }
  function streak(x,y,u,v,c,r,weight=1){
    const steps=max(1,ceil(max(abs(u-x),abs(v-y))))
    const reach=ceil(r)
    for(let i=0;i<=steps;i++){
      const a=i/steps,xp=x+(u-x)*a,yp=y+(v-y)*a
      const xx=round(xp),yy=round(yp)
      for(let j=yy-reach;j<=yy+reach;j++)for(let k=xx-reach;k<=xx+reach;k++){
        const d=(j-yp)**2+(k-xp)**2
        if(d>=(r+.46)**2)continue
        plot(k,j,c,weight*min(1,r+.46-sqrt(d)))
      }
    }
  }
  for(let j=0;j<n;j++){
    const warp=2*sin(j*.091)+4*cos(j*.043+1)
    for(let i=0;i<n;i++){
      const b=j+warp+3*sin(.033*i)+cos(i*.105+j*.07)
      const brush=.45+.21*cos(b*.21)+.083*sin(.105*i-.11*b)
         +.046*sin(.35*b+.31*i)+.092*cos(.72*b)+.285*(rand()-.5)
      plot(i,j,3,brush)
    }
  }
  for(let j=0;j<26;j++){
    const y0=(.12+rand()*.76)*n
    const x0=rand()*.48*n,span=(.28+rand()*.51)*n
    const tilt=(rand()-.5)*.092
    const width=j<9?4+rand()*12:1+rand()*2.9
    for(let i=0,k=8+floor(rand()*29);i<k;i++){
      const begin=rand()*span*.48,dy=(rand()-.5)*width*2.35
      const end=begin+rand()*(span-begin)
      const thick=rand()**3*min(3,width)+.39
      const shift=(rand()-.5)*3
      for(let x=begin;x<end;x+=12){
        const y=y0+tilt*x+dy+shift*sin(x*.016)+rand()*.42
        const fade=sin(Math.PI*(x-begin)/(end-begin))
        streak(x0+x,y,x0+x+12,y+tilt*12,0,thick+.85,.44+fade*.52)
        if(rand()<.856)streak(x0+x,y-.57,x0+x+12,y-.57+tilt*12,1,thick,.24+rand()*.91*fade)
      }
    }
  }
  // Radial primary cracks with intermittent bifurcations and concentric
  // ligaments. The hit point, not the car's UV seams, anchors this network.
  function crack(x,y,a,d,w,branch=true){
    const heading=a
    for(let k=0;k<d;){
      const step=min(d-k,4.7+rand()*11)
      a+=(heading-a)*.31+(rand()-.5)*.483
      const xx=x+cos(a)*step,yy=y+sin(a)*step
      streak(x,y,xx,yy,2,w*(1-.48*k/d),.73+rand()*.29)
      if(branch&&k>16&&rand()<.231)crack(x,y,a+(rand()<.5?-1:1)*(.452+.85*rand()),24+93*rand(),.69*w,false)
      x=xx;y=yy;k+=step
    }
  }
  for(let k=0;k<28;k++)crack(n/2,n/2,k*TAU/28+rand()*.151,n*(.15+rand()*.49),.69+rand()*.72)
  for(let j=0;j<18;j++){
    let t=rand()*TAU,r=5+rand()**2*125
    for(let k=0,steps=6+rand()*24;k<steps;k++){
      const t2=t+.11+rand()*.08,r2=r+(rand()-.5)*.18*r
      streak(n/2+r*cos(t),n/2+r*sin(t),n/2+r2*cos(t2),n/2+r2*sin(t2),2,.61,.41+rand()*.54)
      r=r2;t=t2
    }
  }
  return texels
}

// Work in the body frame for stability near the far end of the course.
// The same mapping moves adjacent panels, inset lights, aero and badges.
export function contactFrame(hit){
  const side=Math.sign(hit.side||1)
  let nx=hit.normal?.[0]??side,nz=hit.normal?.[2]??0
  const norm=hypot(nx,nz)
  if(norm<1e-5){nx=side;nz=0}
  else {nx/=norm;nz/=norm}
  const px=clamp(hit.point?.[0]??.945*nx,-1.06,1.06)
  const py=clamp(hit.point?.[1]??.566,.268,.917)
  const pz=clamp(hit.point?.[2]??2.19*nz,-2.36,2.4)
  const dv=clamp(hit.deltaV??((hit.force||0)*13.41),0,58)
  const scrape=Number(Boolean(hit.scrape))
  // Split sliding work from the energy which can actually fold a panel.
  // A fast brush against steel is an abrasive contact even if its total
  // dissipated energy is high. A slow, central shove loads both crash rails.
  const normal=max(0,hit.normalImpulse||0)
  const slip=clamp(hit.slipSpeed??(-(hit.speed||0)*nx),-190,190)
  const slide=abs(slip),closing=max(0,hit.closing??dv)
  const grip=normal?clamp(abs(hit.tangentImpulse||0)/normal/.32,0,1):1
  const grindJ=abs((hit.tangentImpulse||0)*slip)
  const energy=clamp(hit.energyJ??(.5*1450*dv*dv),0,1.5e7)
  const plastic=normal&&energy?min(energy,.5*normal*closing):energy
  const work=normal?clamp(sqrt(plastic/max(1,.5*dv*normal)),.77,1.41):1
  const load=dv*(.69+.31*work)
  const severity=smooth(.08,19.5,load)
  const graze=smooth(1,23,slide)*clamp(1.18-closing/max(2,slide)*1.57,0,1)
  const shear=max(graze*(.6+.4*grip),scrape*.83)
  const drag=shear*Math.sign(slip)
  const crush=clamp((load-.16)*.0212+severity*.093,.002,.558)*(.58+.42*abs(nz))*(1-scrape*.4)
  const grinding=clamp(shear*.49+dv*.074+.13*smooth(2900,39000,grindJ),.124,1)
  // Half-widths of the deformation field in surface tangent, vertical, and
  // contact-normal directions. A sliding guardrail reaches farther along Z.
  const w=.429+.67*severity+.43*shear+(hit.traffic?.151:.056)
  const h=.338+.381*severity+.094*grinding
  const length=.39+1.016*severity+.181*abs(nz)
  return {nx,nz,px,py,pz,dv,severity,crush,grinding,shear,w,h,length,
    load,energy,slip,drag,closing,plastic}
}

// The registration sits on two rigid supports. Its embossed characters are
// much more finely tessellated than the enamel that carries them. Fit a
// plane to the displaced country bands so the lettering stays on the plate.
// (.9: a truck and the newer cars wear theirs higher. At .58 only the lower edge of it counted, or nothing, and its holder came through the enamel.)
function plateFit({rest,ids}){
  const support=[],parts=[]
  let x=0,y=0,z=0
  for(let i=0,j=0;i<ids.length;i+=2,j+=3){
    if(ids[i]!==12||rest[j+2]<1.8||abs(rest[j])>.31||rest[j+1]>.9)continue
    support.push(j)
    x+=rest[j];y+=rest[j+1];z+=rest[j+2]
  }
  const count=support.length
  if(count<4)return null
  x/=count;y/=count;z/=count
  let xx=0,yy=0,xy=0
  for(const j of support){
    const dx=rest[j]-x,dy=rest[j+1]-y
    xx+=dx*dx;yy+=dy*dy;xy+=dx*dy
  }
  const det=xx*yy-xy*xy
  if(det<1e-8)return null
  for(let i=0;i<rest.length;i+=3){
    const dx=abs(rest[i]-x),dy=abs(rest[i+1]-y),dz=rest[i+2]-z
    if(dx>.402||dy>.138||dz<-.141||dz>.065)continue
    const blend=(1-smooth(.282,.402,dx))*(1-smooth(.077,.138,dy))*
      smooth(-.141,-.052,dz)*(1-smooth(.019,.065,dz))
    parts.push({i,blend})
  }
  return (a,touched,indices,changed)=>{
    if(!support.some(j=>touched[j/3]))return changed
    for(let k=0;k<3;k++){
      let sum=0,sx=0,sy=0
      for(const j of support){
        const v=a[j+k]-rest[j+k]
        sum+=v;sx+=v*(rest[j]-x);sy+=v*(rest[j+1]-y)
      }
      const base=sum/count,roll=(sx*yy-sy*xy)/det,pitch=(sy*xx-sx*xy)/det
      for(const {i,blend} of parts){
        const f=base+(rest[i]-x)*roll+(rest[i+1]-y)*pitch
        a[i+k]+=blend*(rest[i+k]+f-a[i+k])
        if(!touched[i/3])indices[changed++]=i/3
        touched[i/3]=1
      }
    }
    return changed
  }
}

// What lies on the sheet goes with the sheet. The dark lines of the gaps and the letters are strips with corners of their own, several times as close as those
// of the sheet below. Each corner dented for itself, they left it by up to 2.4 cm, and past the edge of a crushed panel a thin dark line hung in the air (Dec 22).
// So every such corner keeps the triangle it lies on (weights, height above it, the rest of the way) and goes where that goes.
// Hard hoses and ladders along the side of a lorry are stiff. The folds of the sheet behind them ran through them too, they hung there like garlands. Struck
// at the end, such a thing slides forward as a whole, at most by a foot, and only its last half metre gives way.
const duro=(m,y)=>m===6||m===20||m===40||m===39&&y>1.25,SCIVOLA=.28 // (rubber, wood, old rubber, and the brass at its ends)
export function tubi({rest,ids,aste}){
  const sides=[]
  for(const s of [-1,1]){
    const v=[];let z0=9,z1=-9
    // (the full body says which corners they are, a light one by what they are made of)
    const suo=aste?.length?i=>s*rest[3*i]>0:i=>duro(ids[2*i],rest[3*i+1])&&s*rest[3*i]>1.1
    for(const [a,b] of aste?.length?aste:[[0,ids.length/2]])for(let i=a;i<b;i++)if(suo(i)){v.push(i);z0=min(z0,rest[3*i+2]);z1=max(z1,rest[3*i+2])}
    if(v.length>60&&z1-z0>2)sides.push({v:Uint32Array.from(v),ends:[-1,1].map(e=>({e,z:e<0?z0:z1,at:v.filter(i=>abs(rest[3*i+2]-(e<0?z0:z1))<.08)}))})
  }
  if(!sides.length)return null
  return (a,touched,indices,n)=>{
    for(const {v,ends} of sides){
      let hit=false;for(const i of v)if(touched[i]){hit=true;break}
      if(!hit)continue
      // how far the sheet has carried each of the two ends along the car
      const [A,B]=ends.map(({at})=>at.reduce((x,i)=>x+a[3*i+2]-rest[3*i+2],0)/at.length),slide=clamp(max(0,A)+min(0,B),-SCIVOLA,SCIVOLA),ka=smooth(.01,.06,A),kb=smooth(.01,.06,-B) // (an end that was only carried along was not struck)
      for(const i of v){
        const j=3*i,qa=rest[j+2]-ends[0].z,qb=ends[1].z-rest[j+2],wa=ka*(1-smooth(.12,.55,qa)),wb=kb*(1-smooth(.12,.55,qb)),w=max(wa,wb),x=a[j]-rest[j],y=a[j+1]-rest[j+1],z=a[j+2]-rest[j+2]
        const side=max(w,smooth(.18,.32,abs(x))) // (a blow from the side does bend it where it lands)
        a[j]=rest[j]+x*side;a[j+1]=rest[j+1]+y*side;a[j+2]=rest[j+2]+slide+(z-slide)*w
        if(!touched[i]){touched[i]=1;indices[n++]=i}
      }
    }
    return n
  }
}
const STESO=.01,CELLA=.05
export function legami({rest,ids,idx}){
  const cella=(x,y,z)=>((floor(x/CELLA)+64)*512+floor(y/CELLA)+64)*1024+floor(z/CELLA)+512,celle=new Map(),strisce=[]
  for(let v=0;v<ids.length/2;v++){
    const m=ids[2*v];if(m!==3&&m!==15)continue
    const k=cella(rest[3*v],rest[3*v+1],rest[3*v+2]);strisce.push(v);if(!celle.has(k))celle.set(k,[])
  }
  if(!strisce.length)return null
  for(let i=0;i<idx.length;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2];if(ids[a/3*2]!==0||ids[b/3*2]!==0||ids[c/3*2]!==0||a===b)continue
    const x0=floor((min(rest[a],rest[b],rest[c])-STESO)/CELLA),x1=floor((max(rest[a],rest[b],rest[c])+STESO)/CELLA),y0=floor((min(rest[a+1],rest[b+1],rest[c+1])-STESO)/CELLA)
    const y1=floor((max(rest[a+1],rest[b+1],rest[c+1])+STESO)/CELLA),z0=floor((min(rest[a+2],rest[b+2],rest[c+2])-STESO)/CELLA),z1=floor((max(rest[a+2],rest[b+2],rest[c+2])+STESO)/CELLA)
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)celle.get(((x+64)*512+y+64)*1024+z+512)?.push(i)
  }
  const chi=[],dove=[],w=[0,0,0],best=[0,0,0]
  for(const v of strisce){
    const px=rest[3*v],py=rest[3*v+1],pz=rest[3*v+2];let near=STESO*STESO,at=-1
    for(const i of celle.get(cella(px,py,pz))){
      const d=vicino(rest,3*idx[i],3*idx[i+1],3*idx[i+2],px,py,pz,w);if(d<near){near=d;at=i;best[0]=w[0];best[1]=w[1];best[2]=w[2]}
    }
    if(at<0)continue
    const a=3*idx[at],b=3*idx[at+1],c=3*idx[at+2]
    if(!faccia(rest,a,b,c))continue
    const dx=px-best[0]*rest[a]-best[1]*rest[b]-best[2]*rest[c],dy=py-best[0]*rest[a+1]-best[1]*rest[b+1]-best[2]*rest[c+1],dz=pz-best[0]*rest[a+2]-best[1]*rest[b+2]-best[2]*rest[c+2],h=dx*N[0]+dy*N[1]+dz*N[2]
    chi.push(3*v,a,b,c);dove.push(best[0],best[1],best[2],h,dx-h*N[0],dy-h*N[1],dz-h*N[2])
  }
  if(!chi.length)return null
  const A=new Uint32Array(chi),B=new Float32Array(dove)
  return (p,touched,indices,changed)=>{
    for(let i=0,j=0;i<A.length;i+=4,j+=7){
      const v=A[i],a=A[i+1],b=A[i+2],c=A[i+3],seen=touched[v/3];if(!seen&&!touched[a/3]&&!touched[b/3]&&!touched[c/3]||!faccia(p,a,b,c))continue
      for(let k=0;k<3;k++)p[v+k]=B[j]*p[a+k]+B[j+1]*p[b+k]+B[j+2]*p[c+k]+B[j+3]*N[k]+B[j+4+k]
      if(!seen){touched[v/3]=1;indices[changed++]=v/3}
    }
    return changed
  }
}
const N=[0,0,0]
function faccia(p,a,b,c){
  const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=hypot(x,y,z)
  if(!(l>1e-12))return false
  N[0]=x/l;N[1]=y/l;N[2]=z/l;return true
}
// The nearest point of a triangle: its weights in w, the square of the distance comes back.
function vicino(r,a,b,c,px,py,pz,w){
  const ux=r[b]-r[a],uy=r[b+1]-r[a+1],uz=r[b+2]-r[a+2],vx=r[c]-r[a],vy=r[c+1]-r[a+1],vz=r[c+2]-r[a+2],ax=px-r[a],ay=py-r[a+1],az=pz-r[a+2]
  const d1=ux*ax+uy*ay+uz*az,d2=vx*ax+vy*ay+vz*az,uu=ux*ux+uy*uy+uz*uz,vv=vx*vx+vy*vy+vz*vz,uv=ux*vx+uy*vy+uz*vz,det=uu*vv-uv*uv
  let s=-1,t=-1;if(det>1e-16){s=(d1*vv-d2*uv)/det;t=(d2*uu-d1*uv)/det}
  if(s<0||t<0||s+t>1){ // (outside: the nearest point of the three edges)
    const e=uu>0?clamp(d1/uu,0,1):0,f=vv>0?clamp(d2/vv,0,1):0,ww=uu+vv-2*uv,g=ww>0?clamp((d2-d1+uu-uv)/ww,0,1):0
    const q=(s,t)=>(ax-s*ux-t*vx)**2+(ay-s*uy-t*vy)**2+(az-s*uz-t*vz)**2,A=q(e,0),B=q(0,f),C=q(1-g,g)
    if(A<=B&&A<=C){s=e;t=0}else if(B<=C){s=0;t=f}else{s=1-g;t=g}
  }
  w[0]=1-s-t;w[1]=s;w[2]=t
  return (ax-s*ux-t*vx)**2+(ay-s*uy-t*vy)**2+(az-s*uz-t*vz)**2
}

// The plate supports and original area normals are immutable for a given
// STR1 shell. Repairs and traffic instances reuse them, never mutable strain.
const referenceData=new WeakMap()
export function prepareDentSource(source){
  const {rest,ids,idx}=source
  const data=referenceData.get(rest)
  if(data&&data.idx===idx&&data.ids===ids)return data
  const reference=new Float32Array(rest.length)
  // Use the same typed mask when computing all facets and a local dent.
  // This keeps the first strike on the same numeric code path as loading.
  faceAreas(idx,rest,reference,new Uint8Array(rest.length/3).fill(1))
  const passi=[plateFit(source),legami(source),tubi(source),irrigidisci(source)].filter(Boolean)
  const prepared={idx,ids,reference,fit:passi.length?(a,touched,indices,n,stato)=>{for(const f of passi)n=f(a,touched,indices,n,stato);return n}:null}
  referenceData.set(rest,prepared)
  return prepared
}

// Deformation is always anchored to the original surface. Repeated contacts
// accumulate displacement, but the pressure footprint cannot crawl away from
// the panel or exceed its collapse envelope.
export class DentSolver {
  constructor(source,target,events=0){
    this.source=source
    const prepared=prepareDentSource(source)
    this.fit=prepared.fit
    const count=source.rest.length/3
    this.normals=new Float32Array(count*3)
    this.reference=prepared.reference
    this.changed=new Uint8Array(count)
    this.changedIndices=new Uint32Array(count)
    this.dirtyPages=new Uint8Array(ceil(count/PAGE_SIZE))
    this.events=events
    this.position=target?.position??source.rest.slice()
    this.normal=target?.normal??source.normal.slice()
    this.crease=target?.crease??new Float32Array(count*4)
  }
  // Head-on into something, or something into the tail, on a real road: the whole
  // end gets shorter. Sheet metal keeps its length, so what is pushed together
  // stands up in folds: two or three across the wings, one tall one in the
  // bonnet, sharp at the crease and flat in between. The front of the zone takes
  // most of it, the door gap stays where it is, and the metal wraps around the
  // tyre instead of cutting through it.
  //   f.D  how far the end is pushed in (m)      f.centro, f.largo  the middle and the
  //   half width of what hit it, across the car  f.alto  its upper edge   f.obl  tangent
  //   of the angle of a long flat thing          f.ruote  [x,z,r] of the wheels, as bent
  accartoccia(f){
    const {rest,front,rear}=this.source,a=this.position,b=this.crease,s=sign(f.nz),n=rest.length/3
    if(!this.misure){
      const m=this.misure={z0:9,z1:-9,cofano:.6,baule:.6}
      for(let j=0;j<rest.length;j+=3){if(rest[j+2]<m.z0)m.z0=rest[j+2];if(rest[j+2]>m.z1)m.z1=rest[j+2]}
      for(let j=0;j<rest.length;j+=3)if(abs(rest[j])<.5){const e=rest[j+2]-m.z0,g=m.z1-rest[j+2];if(e>.35&&e<.75&&rest[j+1]<1.4)m.cofano=max(m.cofano,rest[j+1]);if(g>.25&&g<.5&&rest[j+1]<1.5)m.baule=max(m.baule,rest[j+1])}
    }
    const M=this.misure,L=clamp(s<0?front-M.z0+.36:M.z1-rear+.36,.85,1.62),old=this.capi?.[s],deck=s<0?M.cofano:M.baule
    const q={D:min(L*.56,old?hypot(old.D,f.D):f.D),centro:f.centro??f.px,largo:f.largo??9,alto:f.alto??9,obl:f.obl||0,px:f.px,seed:old?.seed??2.756*f.px+1.9*this.events+(s>0?2.1:.6)}
    if(old){const t=old.D/(old.D+f.D);q.centro+=(old.centro-q.centro)*t*.6;q.largo=max(q.largo,old.largo*.8);q.alto=max(q.alto,old.alto*.9);q.obl*=1-t}
    ;(this.capi??={})[s]=q
    // What the paint needs to draw the same folds with sharp edges (pieghe.js).
    ;(this.segni??=[null,null])[s<0?0:1]=[q.D,q.centro,q.largo,q.alto,q.obl,q.px,q.seed,L,deck,s<0?M.z0:M.z1]
    const touched=this.changed,indices=this.changedIndices,out=[0,0,0,0,0],was=[0,0,0,0,0];touched.fill(0)
    let affected=0
    const S=q.seed,wheels=f.ruote??[]
    for(let i=0,j=0,k=0;i<n;i++,j+=3,k+=4){
      const ox=rest[j],oy=rest[j+1],oz=rest[j+2],e=s<0?oz-M.z0:M.z1-oz
      if(e>=L)continue
      piegata(q,s,L,deck,ox,oy,e,out)
      let x=a[j]+out[0],y=a[j+1]+out[1],z=a[j+2]+out[2]
      if(old){piegata(old,s,L,deck,ox,oy,e,was);x-=was[0];y-=was[1];z-=was[2]}
      for(const [wx,wz,r] of wheels){
        const side=abs(abs(x)-abs(wx));if(side>.34||x*wx<0||abs(z-wz)>r+.1)continue
        const dy=y-r,dz=z-wz,d=hypot(dy,dz),R=r+.022;if(d>=R||d<.05)continue
        const was=oz-nearest(front,rear,oz);if(hypot(oy-r,was)<r)continue
        const w=1-smooth(.15,.34,side)
        // What stood before the tyre piles up against it at its own height. (Led round it like the lip of the arch, the skin of the bumper was drawn out
        // over half the wheel: a fan of long points.) Only the lip goes round.
        if(was*s>r*.72){z+=(wz+s*sqrt(max(0,R*R-dy*dy))-z)*w}else{const t=(R-d)/d*w;y+=dy*t;z+=dz*t}
      }
      a[j]=x;a[j+1]=max(.06,y);a[j+2]=z
      touched[i]=1;indices[affected++]=i
      // scuffed where it was struck, cracked along the folds
      const face=1-smooth(.02,.34,e),wear=max(.5*face*(.55+.45*abs(sin(ox*9.1+oy*6.3+S))),.34*out[4]),crack=max(.3*out[3],.96*out[4])
      if(wear>b[k]){const su=ox*.83+.31*S,sv=oy*1.21+.4*e;b[k]=wear;b[k+2]=su*wear;b[k+3]=sv*wear}
      if(crack>b[k+1])b[k+1]=crack
    }
    if(!affected)return false
    this.tendi(s)
    this.affected=this.fit?this.fit(a,touched,indices,affected,this.stato(f)):affected
    this.events++;this.updateNormals(0)
    return true
  }
  // What the stiff parts of this one car remember (stecche.js), and the blow itself.
  stato(f){(this.memoria??={}).colpo=f;this.memoria.crease=this.crease;return this.memoria}
  // Steel folds, but it hardly stretches: two corners that are joined never end up more than a tenth further apart than they were. Without this limit one
  // corner went with the bumper and the next stayed at the wheel, and between them hung a long red point.
  tendi(s){
    const {capo,lati}=tessuto(this.source,this.misure),E=lati[s<0?0:1],a=this.position,{rest}=this.source,touched=this.changed
    for(let giro=0;giro<10;giro++){
      let mossi=0
      for(let k=0;k<E.length;k+=2){
        const i=3*E[k],j=3*E[k+1],x=a[j]-a[i],y=a[j+1]-a[i+1],z=a[j+2]-a[i+2],u=rest[j]-rest[i],v=rest[j+1]-rest[i+1],w=rest[j+2]-rest[i+2]
        const d2=x*x+y*y+z*z,most=1.1*sqrt(u*u+v*v+w*w)+.002;if(d2<=most*most)continue
        const mi=touched[E[k]],mj=touched[E[k+1]];if(!mi&&!mj)continue
        const f=(1-most/sqrt(d2))*(mi&&mj?.5:1)
        if(mi){a[i]+=x*f;a[i+1]+=y*f;a[i+2]+=z*f}if(mj){a[j]-=x*f;a[j+1]-=y*f;a[j+2]-=z*f}
        mossi++
      }
      if(mossi<8)break
    }
    for(let i=0;i<capo.length;i++)if(touched[i]&&capo[i]!==i){const j=3*i,k=3*capo[i];if(touched[capo[i]]){a[j]=a[k];a[j+1]=a[k+1];a[j+2]=a[k+2]}}
  }
  strike(f){
    if(f.vero&&abs(f.nz)>.5&&f.D>.07)return this.accartoccia(f)
    const {nx,nz,px,py,pz,severity,crush,grinding,shear,drag=0,w,h,length}=f
    const a=this.position,b=this.crease
    const {rest,ids}=this.source
    const side=abs(nx),end=abs(nz)
    const sw=1/w,sh=1/h,sl=1/length
    const phase=2.756*px+6.948*pz+3.46*this.events
    const tilt=.17*sin(phase)
    const maxX=w*abs(nz)+length*abs(nx)+.41
    const maxZ=w*abs(nx)+length*abs(nz)+.41
    const crushStrength=clamp((f.load??f.dv)*.0614,0,1)
    const collapsed=smooth(.068,.388,crush)
    const upright=(.052+.428*severity)*end
    const carCenter=this.source
    const touched=this.changed,indices=this.changedIndices,pages=this.dirtyPages
    touched.fill(0)
    let affected=0
    for(let i=0,j=0,k=0;i<this.changed.length;i++,j+=3,k+=4){
      const ox=rest[j],oy=rest[j+1],oz=rest[j+2]
      const dx=ox-px,dz=oz-pz,dy=oy-py
      if(abs(dx)>maxX||abs(dz)>maxZ||abs(dy)>h*1.64)continue
      const along=(nz*dx-nx*dz)
      const depth=nx*dx+nz*dz
      const u=(along-.29*drag*w)*sw,v=dy*sh,q=depth*sl
      const pane=ids[i*2]===1
      const d=u*u+v*v+q*q
      if(d>2.65)continue
      const travel=max(0,-q)
      const outer=1-smooth(.039,1.44,d)
      const interior=1-smooth(.04,1.86,d)
      if(outer>0){
        // A shallow rub bows the skin. Further intrusion progressively
        // kinks two opposing folds at the rail and its return flange.
        const belt=1-smooth(.005,.129,abs(dy+(.122+tilt)*along+.054*depth-.054))
        const fold=1-smooth(.012,.178,abs(along-(.52+tilt)*dy+.33*depth-.11))
        const lip=1-smooth(.004,.124,abs(depth+.39+.27*along-.18*dy))
        const flange=abs(dy-.147+.072*depth-.166*along-.051*abs(along-.08))
        const pleat=1-smooth(.003,.084,flange)
        const ribLine=depth+.699+.203*abs(along-.185)+tilt*along+.064*dy
        const rib=abs(ribLine)
        const hinge=1-smooth(.008,.231,rib)
        const trough=1-smooth(.003,.156,abs(rib-.221))
        const brace=smooth(.012,.245,abs(along))*(1-smooth(.31,1.07,abs(along)))
        // A diagonal compression web spreads out of the first rail.
        // Its contact-side flange inverts while the adjacent return lifts.
        // Keep the displacement field continuous across paint, lights and
        // brightwork, including independently tessellated trim pieces.
        const webLine=along+.521*dy+.347*depth-.121-.291*abs(dy+.593*depth+.281)
        const web=1-smooth(.003,.129,abs(webLine))
        const returnLip=1-smooth(.006,.128,abs(webLine+.168))
        const dogLeg=collapsed*(web-.627*returnLip)
        const bite=.967-.296*travel-.046*belt+collapsed*(.064*fold+.037*lip-.114*pleat+.038*brace)+.066*dogLeg
        const arch=min(abs(oz-carCenter.front),abs(oz-carCenter.rear))
        const hardPoint=(1-smooth(.24,.54,arch))*(1-smooth(.58,.942,oy))*smooth(.55,.944,abs(ox))
        const push=crush*outer*(.936+.13*outer)*bite*(1-.823*hardPoint)
        // The upward fold hinges sharply where the bonnet's inner frame
        // stops, with a shallower opposite fold on its leading edge.
        // Short-wavelength kinks come in only after the rails collapse.
        const deck=smooth(.386,.694,oy)*upright
        const apex=max(0,1-abs(ribLine+.034*dogLeg)*7.246)
        const second=1-smooth(.003,.146,abs(ribLine-.358+.166*abs(along)))
        // Below yield the sheet bows smoothly. After collapse the inner
        // frame localises the buckle to a pair of angular ridges. Keep the
        // intervening metal as almost straight facets instead of a round bulge.
        const crown=max(0,1-abs(ribLine+.026*dogLeg)*3.837)
        const valley=max(0,1-abs(ribLine-.223-.058*abs(along))*7.353)
        const cross=max(0,1-abs(depth+.497-.583*along+.07*tilt)*9.11)
        const ridge=deck*((1-collapsed)*(.368*(1-smooth(.06,.64,rib))+.682*hinge-.386*trough)+
          collapsed*(.746*crown+.859*apex-.495*valley-.165*trough+.291*second-.278*cross-.105*web))
        const lateral=(.072*u+.041*fold-.027*lip+.264*drag+.043*brace*sign(u)-.017*dogLeg)*push
        const buckle=push*(.079*lip+.073*v+ridge-.041*side-.053*belt+.077*pleat+.032*dogLeg)
        a[j]=ox+yieldToStop(a[j]-ox,nz*lateral-push*nx,.337)
        a[j+1]=oy+max(.079-oy,yieldToStop(a[j+1]-oy,buckle,buckle>0?.202:.19))
        a[j+2]=oz+yieldToStop(a[j+2]-oz,-push*nz-nx*lateral,.579)
        touched[i]=1;indices[affected++]=i
      }
      const lineV=dy/(.134+.284*severity+.047*grinding)
      const lineU=(along-.26*w*drag)/(w*(.744+.311*shear))
      const brush=1-smooth(.04,1.22,lineU*lineU+lineV*lineV+q*q*1.48)
      const strain=interior*crushStrength
      // on the real roads the lacquer stays on where nothing rubbed (f.coat)
      const wear=max(brush*grinding,(.289+.35*severity)*strain*(f.coat??1))
      if(wear>.002){
        pages[i>>PAGE_BITS]=1
        if(wear>b[k]||b[k]<.024){
          const su=pane?.5+along*.51:.43+phase*.263+along*(.892-.47*shear)
          const sv=pane?.5+(oy-.994)*1.072-.154*depth:.51+dy*(1.42+.47*shear)+.044*along+phase*.218-.943*depth
          b[k]=wear
          b[k+2]=su*wear;b[k+3]=sv*wear
        }
        // Reserve the upper band for measured strain. Pressure alone
        // dulls paint but should not strip every surface in the footprint.
        b[k+1]=max(b[k+1],.708*strain)
      }
    }
    if(!affected)return false
    this.affected=this.fit?this.fit(a,touched,indices,affected,this.stato(f)):affected
    this.events++
    this.updateNormals(crushStrength)
    return true
  }
  // No blow takes a corner more than some .9 m from its place. One that is further off all the same, or no number any more, would be drawn as a line right
  // across the road: it goes back to its place. Asked of the corners that have just moved, and of nothing else.
  trattieni(){
    const a=this.position,{rest}=this.source
    for(let at=0;at<this.affected;at++){
      const j=3*this.changedIndices[at],x=a[j]-rest[j],y=a[j+1]-rest[j+1],z=a[j+2]-rest[j+2]
      if(!(x*x+y*y+z*z<FUGA*FUGA)){a[j]=rest[j];a[j+1]=rest[j+1];a[j+2]=rest[j+2]}
    }
  }
  updateNormals(strength){
    this.trattieni()
    // Rotate the authored normals by the change in each vertex's area normal.
    // Replacing them with face averages would erase Blender bevel weighting
    // and add a visible seam where virtually undamaged panels join the fold.
    const {idx,normal,scale}=this.source
    const a=this.reference,b=this.normals,touch=this.changed
    const out=this.normal,crease=this.crease
    const plastic=smooth(.204,.726,strength)
    faceAreas(idx,this.position,b,touch)
    // On a bumper strike the vast majority of vertices stay still.
    // Include any plate vertices pulled along by a damaged mounting.
    for(let at=0;at<this.affected;at++){
      const i=this.changedIndices[at],j=3*i
      this.dirtyPages[i>>PAGE_BITS]=1
      const lengthA=sqrt(a[j]*a[j]+a[j+1]*a[j+1]+a[j+2]*a[j+2])
      const lengthB=sqrt(b[j]*b[j]+b[j+1]*b[j+1]+b[j+2]*b[j+2])
      if(lengthA<1e-10||lengthB<1e-10)continue
      const x=a[j]/lengthA,y=a[j+1]/lengthA,z=a[j+2]/lengthA
      const u=b[j]/lengthB,v=b[j+1]/lengthB,w=b[j+2]/lengthB
      const nx=normal[j],ny=normal[j+1],nz=normal[j+2]
      const cot=1+x*u+y*v+z*w
      // Reuse the two area normals already needed for lighting. Their
      // ratio measures local stretching or concertina compression, and
      // their dot measures the bend. Retain the hardest crease reached,
      // even if a second blow pushes the skin back the opposite way.
      const strain=4*i+1
      if(plastic>0&&crease[strain]>.046){
        const area=min(lengthA,lengthB)/max(lengthA,lengthB)
        const flex=2-cot+.812*(1-area)
        const split=smooth(.103,.451,flex)*smooth(.046,.27,crease[strain])*plastic
        crease[strain]=max(crease[strain],split)
      }
      if(cot<1e-5){
        const k=(nx*x+ny*y+nz*z<0?-1:1)*scale
        out[j]=u*k;out[j+1]=v*k;out[j+2]=w*k
        continue
      }
      // Rodrigues' shortest rotation, without acos or an axis allocation.
      const ax=y*w-z*v,ay=z*u-x*w,az=x*v-y*u
      const dx=ay*nz-az*ny,dy=az*nx-ax*nz,dz=ax*ny-ay*nx
      out[j]=clamp(nx+dx+(ay*dz-az*dy)/cot,-scale,scale)
      out[j+1]=clamp(ny+dy+(az*dx-ax*dz)/cot,-scale,scale)
      out[j+2]=clamp(nz+dz+(ax*dy-ay*dx)/cot,-scale,scale)
    }
  }
  // Keep the worker's snapshot complete for recovery. Only restrict the
  // attribute updates which reach the renderer. Merge single-page gaps,
  // then fall back to one full range for broad damage and small models.
  takeUploadRanges(){
    const pages=this.dirtyPages,count=this.changed.length
    let runs=null
    if(count>16384){
      runs=[]
      let total=0
      for(let i=0;i<pages.length;i++){
        if(!pages[i])continue
        const start=i*PAGE_SIZE
        while(pages[i+1]||pages[i+2])i+=pages[i+1]?1:2
        const size=min(count,(i+1)*PAGE_SIZE)-start
        total+=size
        if(runs.length>=8||total*2>count){runs=null;break}
        runs.push(start,size)
      }
    }
    pages.fill(0)
    return runs
  }
}

const nearest=(front,rear,z)=>abs(z-front)<abs(z-rear)?front:rear
// The sheet of a body as one weave: which corners lie on one spot, and the sides between the spots of its nose and of its tail.
const tessuti=new WeakMap()
function tessuto({rest,idx},{z0,z1}){
  let t=tessuti.get(rest);if(t)return t
  const n=rest.length/3,capo=new Uint32Array(n),mask=(1<<ceil(Math.log2(2*n)))-1,casa=new Int32Array(mask+1).fill(-1),K=new Int32Array(rest.length)
  for(let i=0;i<rest.length;i++)K[i]=round(rest[i]*1e4)
  for(let i=0;i<n;i++){
    const j=3*i;let h=(Math.imul(K[j],73856093)^Math.imul(K[j+1],19349663)^Math.imul(K[j+2],83492791))&mask
    for(;casa[h]>=0;h=(h+1)&mask){const q=3*casa[h];if(K[q]===K[j]&&K[q+1]===K[j+1]&&K[q+2]===K[j+2])break}
    if(casa[h]<0)casa[h]=i;capo[i]=casa[h]
  }
  const lati=[],m=(1<<ceil(Math.log2(idx.length+2)))-1
  for(const end of [0,1]){
    const out=[],A=new Int32Array(m+1).fill(-1),B=new Int32Array(m+1)
    for(let k=0;k<idx.length;k+=3){
      if((end?z1-rest[3*idx[k]+2]:rest[3*idx[k]+2]-z0)>1.9)continue
      for(let q=0;q<3;q++){
        let a=capo[idx[k+q]],b=capo[idx[k+(q+1)%3]];if(a===b)continue;if(a>b){const c=a;a=b;b=c}
        let h=(Math.imul(a,73856093)^Math.imul(b,19349663))&m;while(A[h]>=0&&(A[h]!==a||B[h]!==b))h=(h+1)&m
        if(A[h]<0){A[h]=a;B[h]=b;out.push(a,b)}
      }
    }
    lati.push(Uint32Array.from(out))
  }
  tessuti.set(rest,t={capo,lati});return t
}
function faceAreas(idx,a,n,touch){
  n.fill(0)
  for(let i=0;i<idx.length;i+=3){
    const ii=idx[i],jj=idx[i+1],kk=idx[i+2]
    if(!(touch[ii]|touch[jj]|touch[kk]))continue
    const x=ii*3,y=jj*3,z=kk*3
    const ax=a[y]-a[x],ay=a[y+1]-a[x+1],az=a[y+2]-a[x+2]
    const bx=a[z]-a[x],by=a[z+1]-a[x+1],bz=a[z+2]-a[x+2]
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
    n[x]+=nx;n[x+1]+=ny;n[x+2]+=nz
    n[y]+=nx;n[y+1]+=ny;n[y+2]+=nz
    n[z]+=nx;n[z+1]+=ny;n[z+2]+=nz
  }
}
