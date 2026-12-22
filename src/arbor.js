// Procedural near trees for the five survey slots (scatter.js ids):
// 0 red oak / American beech, 1 sugar / red maple, 2 paper birch / quaking
// aspen, 3 eastern hemlock, 4 balsam fir / red spruce. The second species
// of a slot shares the architecture; vegetation.js swaps its leaf cell and
// bark per tree. Output keeps the habitat vertex layout (position, normal,
// uv, info) so sprigs.js still finds its terminal sockets:
//   bark  info = (slot code, ao, shade, flex)   slot code: slot*.1, birch 1
//   spray info = (2, ao, shade, flex) as six-point cards: root w 0, rib .54,
//                tip 1 (leader, >= .66 m) or .713
// The hero mesh carries the full limb > branch > twig > spray hierarchy;
// userData.middle is the shadow / reflection / middle distance version:
// structural limbs and branch-end clump cards from the same skeleton.
import * as T from 'three'
import {asset} from './asset.js'

const V=T.Vector3,{sin,cos,sqrt,abs,min,max,PI,pow,exp,floor,round}=Math
const UP=new V(0,1,0)
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
function random(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// Base heights match scatter.js (scale = h / height).
const kinds=[
  // red oak: stout bole, wide crooked limbs, rounded spreading crown
  {height:17.37,broad:true,r0:.36,bole:4.2,top:12.6,centre:[0,10.6,0],radii:[7.3,6.6,7.3],limbs:6,
   limbAngle:[.85,1.2],limbRatio:.5,wobble:.32,photo:[.05,.3,.08,0],grav:[0,.05,.12,.18],
   spacing:[0,1.05,.42],childAngle:[0,.95,.85],maxLen:[0,4.6,1.5],sprayEvery:.17,spray:[.5,.75],row:0},
  // sugar maple: clear bole, ascending scaffolds, broad dense oval crown
  {height:17.39,broad:true,r0:.3,bole:4.6,top:13.8,centre:[0,11,0],radii:[6.5,6.4,6.5],limbs:7,
   limbAngle:[.5,.95],limbRatio:.5,wobble:.18,photo:[.1,.32,.1,0],grav:[0,0,.08,.16],
   spacing:[0,.9,.38],childAngle:[0,.75,.8],maxLen:[0,4.2,1.45],sprayEvery:.15,spray:[.48,.72],row:1},
  // paper birch: slender leader to the top, light ascending branches with
  // weeping twigs, narrow airy crown
  {height:20.26,broad:true,r0:.17,bole:6.2,top:19.4,centre:[0,13.2,0],radii:[4,7.1,4],limbs:16,
   limbAngle:[.6,1.05],limbRatio:.42,wobble:.18,photo:[.04,.16,0,0],grav:[0,.04,.3,.45],
   spacing:[0,.7,.32],childAngle:[0,.8,.7],maxLen:[0,2.8,1.3],sprayEvery:.15,spray:[.48,.68],row:2,airy:true},
  // eastern hemlock: broad cone to the ground, nodding leader, drooping
  // limbs with flat two-ranked sprays
  {height:20.5,broad:false,r0:.3,base:5.4,first:1.2,whorl:.55,perWhorl:2.6,droop:.45,tipUp:-.25,coneExp:.9,
   spray:[.55,.8],sprayEvery:.17,row:3,col:0,nod:true},
  // balsam fir / red spruce: narrow regular spire with tiered whorls
  {height:14.92,broad:false,r0:.19,base:1.72,first:.3,whorl:.34,perWhorl:4.6,droop:.1,tipUp:.22,coneExp:1.12,
   spray:[.44,.68],sprayEvery:.18,row:3,col:1}
]

// Ray from p along unit d to the ellipsoid envelope (0 when outside).
function reach(k,p,d){
  const c=k.centre,r=k.radii
  const ox=(p.x-c[0])/r[0],oy=(p.y-c[1])/r[1],oz=(p.z-c[2])/r[2]
  const dx=d.x/r[0],dy=d.y/r[1],dz=d.z/r[2]
  const a=dx*dx+dy*dy+dz*dz,b=2*(ox*dx+oy*dy+oz*dz),cc=ox*ox+oy*oy+oz*oz-1
  const disc=b*b-4*a*cc
  if(disc<0)return 0
  return max(0,(-b+sqrt(disc))/(2*a))
}
const shell=(k,p)=>k.broad?Math.hypot((p.x-k.centre[0])/k.radii[0],(p.y-k.centre[1])/k.radii[1],(p.z-k.centre[2])/k.radii[2]):
  Math.hypot(p.x,p.z)/max(.3,coneR(k,p.y))
const coneR=(k,y)=>k.base*pow(clamp(1-(y-k.first)/(k.height-k.first)),k.coneExp)
function perpendicular(d){
  const a=abs(d.y)<.9?UP:new V(1,0,0)
  return new V().crossVectors(d,a).normalize()
}

// A branch: polyline with radii, flex, built by tropism and wobble.
function path(start,dir,len,r0,r1,segs,photo,grav,wobble,R,flex0,flex1){
  const pts=[start.clone()],rad=[r0],flex=[flex0]
  const d=dir.clone(),p=start.clone()
  for(let i=1;i<=segs;i++){
    const t=i/segs
    d.addScaledVector(UP,(photo-grav*t)/segs*3)
    d.x+=(R()-.5)*wobble;d.y+=(R()-.5)*wobble*.6;d.z+=(R()-.5)*wobble
    d.normalize()
    p.addScaledVector(d,len/segs)
    pts.push(p.clone());rad.push(r0+(r1-r0)*pow(t,.85));flex.push(flex0+(flex1-flex0)*t)
  }
  return {pts,rad,flex}
}
function sample(b,t){
  const f=t*(b.pts.length-1),i=min(b.pts.length-2,floor(f)),u=f-i
  const p=b.pts[i].clone().lerp(b.pts[i+1],u)
  const d=b.pts[i+1].clone().sub(b.pts[i]).normalize()
  return {p,d,r:b.rad[i]+(b.rad[i+1]-b.rad[i])*u,w:b.flex[i]+(b.flex[i+1]-b.flex[i])*u}
}
function length(b){let s=0;for(let i=1;i<b.pts.length;i++)s+=b.pts[i].distanceTo(b.pts[i-1]);return s}

function grow(slot){
  const k=kinds[slot],R=random(9127+slot*7919)
  const tubes=[],sprays=[],clumps=[]
  const leaf=(p,d,w,size,face,leader)=>sprays.push({p,d,w,size,face,leader})
  // lean, sweep, kinks and girth are per tree in vegetation.js: keep the
  // bole on the y axis
  const lean=UP.clone()
  if(k.broad){
    // Trunk: a leader that fades into the crown.
    const trunk=path(new V(0,-.75,0),lean,k.top+.75,k.r0,k.r0*.12,round(k.top/.7),0,0,.012,R,0,.22)
    trunk.order=0;tubes.push(trunk)
    const total=k.top+.75
    const branch=(p,d,len,r,order,w)=>{
      const segs=order===1?max(4,round(len/.55)):order===2?max(3,round(len/.45)):3
      const tip=max(.006,r*(order===3?.35:.22))
      const b=path(p,d,len,r,tip,segs,k.photo[order],k.grav[order],k.wobble*(order===1?.6:1),R,w,min(1,w+(order===1?.22:order===2?.3:.3)))
      b.order=order;tubes.push(b)
      const L=length(b)
      if(order<3){
        let roll=R()*6.28
        const first=order===1?.22:.18
        for(let s=first*L;s<L;s+=k.spacing[order]*(.75+.5*R())){
          const t=s/L,at=sample(b,t)
          roll+=order===1?2.4:PI*(.8+.4*R())
          const side=perpendicular(at.d).applyAxisAngle(at.d,roll)
          // outward and upward bias: crowns fill toward light
          const out=new V(at.p.x,0,at.p.z).normalize()
          const cd=at.d.clone().applyAxisAngle(side,k.childAngle[order]*(.75+.5*R())).addScaledVector(out,.25).addScaledVector(UP,.12).normalize()
          let len2=min(k.maxLen[order]*(.75+.4*R())*(1-.35*t),reach(k,at.p,cd)*(.8+.25*R()))
          if(len2<.35)continue
          branch(at.p.clone().addScaledVector(at.d,-at.r*.2),cd,len2,max(.007,at.r*(order===1?.55:.5)),order+1,at.w)
        }
      }
      // Sprays: along the twigs and the outer part of the branches.
      const from=order===3?.15:order===2?.55:.85
      for(let s=from*L;s<=L+.01;s+=k.sprayEvery*(.75+.5*R())){
        const at=sample(b,min(1,s/L))
        const side=perpendicular(at.d).applyAxisAngle(at.d,R()*6.28)
        const d=at.d.clone().applyAxisAngle(side,.5+.6*R()).addScaledVector(UP,-.15).normalize()
        const low=at.p.y<11.2
        const size=(low?k.spray[1]:k.spray[0])*(.82+.3*R())
        leaf(at.p,d,at.w,size,null,size>=.66)
      }
      if(order===3||order===2&&L<1.6){
        // Middle distance: one clump card per twig, a third larger than the
        // twig so neighbouring clumps overlap into a closed crown.
        const at=sample(b,.62)
        clumps.push({p:sample(b,.1).p,d:at.d.clone().addScaledVector(UP,.2).normalize(),size:min(3.3,(k.airy?L*.8+.4:L*1.1+.7)*1.32),w:at.w})
      }
      return b
    }
    // Scaffold limbs, low ones wide, high ones ascending.
    for(let i=0;i<k.limbs;i++){
      const f=(i+.3+.4*R())/k.limbs
      const y=k.bole+(k.top*.92-k.bole)*pow(f,1.1)
      const at=sample(trunk,(y+.75)/total)
      const az=i*2.39996+R()*.6
      const elev=k.limbAngle[1]+(k.limbAngle[0]-k.limbAngle[1])*f+(R()-.5)*.15
      const d=new V(sin(elev)*cos(az),cos(elev),sin(elev)*sin(az))
      const len=reach(k,at.p,d)*(.78+.15*R())
      branch(at.p.clone().addScaledVector(d,-at.r*.3),d,len,at.r*k.limbRatio*(k.airy?1:.95+.1*R()),1,at.w)
    }
    // The leader's crown section carries its own branches.
    for(let y=k.bole+1.2;y<k.top-.3;y+=k.airy?.6:1.3){
      const at=sample(trunk,(y+.75)/total),az=R()*6.28,elev=k.limbAngle[0]+.2*R()
      const d=new V(sin(elev)*cos(az),cos(elev),sin(elev)*sin(az))
      const len=min(k.maxLen[1]*.8,reach(k,at.p,d)*(.8+.15*R()))
      if(len>.6)branch(at.p,d,len,max(.012,at.r*.45),k.airy?2:2,at.w)
    }
    // Middle-distance crown fill: foliage masses on the envelope's outer
    // shell (more on the sunward top), so a crown seen from 40-230 m is a
    // closed, lumpy volume with a few sky holes instead of a lattice of
    // twig cards over black limbs.
    const fill=k.airy?70:95
    for(let i=0;i<fill;i++){
      const z=1-2*(i+.5)/fill,az=i*2.39996+R()*.5,rr=sqrt(1-z*z)
      const dir=new V(rr*cos(az),z*.85+.15,rr*sin(az)).normalize()
      const e=.6+.32*R()
      const p=new V(k.centre[0]+dir.x*k.radii[0]*e,k.centre[1]+dir.y*k.radii[1]*e,k.centre[2]+dir.z*k.radii[2]*e)
      if(p.y<k.bole+1.2)continue
      clumps.push({p,d:dir.clone().addScaledVector(UP,.35).normalize(),size:(k.airy?1.9:2.4)*(.8+.4*R()),w:.7,fill:true})
    }

  }else{
    const H=k.height
    const trunk=path(new V(0,-.6,0),lean,H+.6,k.r0,.012,round(H/.6),0,0,.01,R,0,.3)
    if(k.nod){
      // Hemlock: the leader nods over.
      const n=trunk.pts.length
      for(let i=n-4;i<n;i++)trunk.pts[i].x+=pow((i-(n-5))/4,2)*.55
    }
    trunk.order=0;tubes.push(trunk)
    let az=R()*6.28
    for(let y=k.first;y<H-.35;y+=k.whorl*(.8+.4*R())){
      const n=max(1,round(k.perWhorl+(R()-.5)*1.6*(k.nod?1:.4)))
      const top=(y-k.first)/(H-k.first)
      for(let j=0;j<n;j++){
        az+=k.nod?2.4+R()*.8:6.283/n+(R()-.5)*.35
        const at=sample(trunk,(y+.6)/(H+.6))
        const elev=PI*.5+k.droop*(1-top)*(.7+.6*R())-(1-k.droop)*.35*pow(top,2)-(top>.85?.5:0)
        const d=new V(sin(elev)*cos(az),cos(elev),sin(elev)*sin(az))
        const len=coneR(k,y)*(.82+.28*R())+.15
        if(len<.25)continue
        const b=path(at.p.clone().addScaledVector(d,-at.r*.4),d,len,max(.012,at.r*.32),.006,max(3,round(len/.45)),k.tipUp>0?k.tipUp:0,k.tipUp<0?-k.tipUp:0,.08,R,at.w,1)
        // low boughs sweep down to, never into, the litter
        for(const p of b.pts)p.y=max(p.y,.45+.25*R())
        b.order=1;tubes.push(b)
        const L=length(b)
        // closed stand: some of the lowest fir boughs are dead grey limbs
        if(!k.nod&&top<.2&&R()<.45*(1-top/.2))continue
        // flat secondary sprays in the bough plane
        let s0=.15*L,side=1
        const flat=new V()
        for(let s=s0;s<L;s+=.42*(.8+.4*R())){
          const q=sample(b,s/L)
          flat.crossVectors(q.d,UP).normalize().multiplyScalar(side);side=-side
          const cd=q.d.clone().multiplyScalar(.6).addScaledVector(flat,.8).addScaledVector(UP,k.nod?-.15:.05).normalize()
          const len2=(L-s)*.45+.2
          if(len2>.45){
            const b2=path(q.p,cd,len2,max(.006,q.r*.45),.004,2,0,k.nod?.2:0,.05,R,q.w,1);b2.order=2;tubes.push(b2)
            for(let u=.2;u<=1;u+=.36){const z=sample(b2,u);leaf(z.p,z.d.clone().applyAxisAngle(UP,(R()-.5)*.8).normalize(),z.w,k.spray[0]*(.8+.3*R()),UP,false)}
          }
        }
        for(let s=.1*L;s<=L;s+=k.sprayEvery*(.8+.4*R())){
          const q=sample(b,min(1,s/L))
          for(const sd of R()<.3?[-1,1,R()<.5?-1:1]:[-1,1]){
            // irregular, drooping, rolled sprays: no comb along the bough
            const d2=q.d.clone().applyAxisAngle(UP,sd*(.2+1.1*R())).addScaledVector(UP,-(k.nod?.15+.45*R():.05+.25*R())+(R()-.5)*.2).normalize()
            const face=UP.clone().applyAxisAngle(d2,(R()-.5)*1.5)
            const size=(q.p.y<11.2&&R()<.6?k.spray[1]:k.spray[0])*(.75+.35*R())
            const at=q.p.clone().add(new V(R()-.5,(R()-.6)*.6,R()-.5).multiplyScalar(.16))
            leaf(at,d2,q.w,size,face,size>=.66)
          }
        }
        // middle distance: the bough as two or three clump cards
        // Tilted toward the outside so the drooping sprays still read from
        // the side: flat cards vanished edge-on into a bare skeleton.
        for(const t of L>2.2?[.06,.36,.64]:L>1.1?[.1,.5]:[.15]){const q=sample(b,t);if(L*(1-t)>.35)clumps.push({p:q.p,d:sample(b,min(1,t+.3)).d,size:min(3,L*(1-t)*.95+.4),w:q.w,face:k.nod?null:UP})}
      }
    }
    // middle distance: needle masses filling the cone between the boughs
    for(let i=0;i<(k.nod?70:40);i++){
      const y=k.first+.5+(H-k.first-1.2)*pow(R(),.8),az=i*2.39996+R()
      const r=coneR(k,y)*(.25+.55*R())
      const p=new V(cos(az)*r,y,sin(az)*r),o=new V(cos(az),0,sin(az))
      clumps.push({p,d:o.clone().addScaledVector(UP,-.3).normalize(),size:min(2.4,.9+coneR(k,y)*.42),w:.6,sub:[[1,0,0],[1,1,0],[1,0,2]][i%3]})
    }
    // dense tip of the spire
    for(let y=H-1.4;y<H;y+=.25){const q=sample(trunk,(y+.6)/(H+.6));leaf(q.p,UP.clone().add(new V(R()-.5,0,R()-.5).multiplyScalar(.8)).normalize(),q.w,.38,null,false)}
  }
  // Surface roots radiate from the flare into the soil.
  const roots=k.broad?5:4
  for(let i=0;i<roots;i++){
    const az=i/roots*6.283+R()*.7,d=new V(cos(az),-.42-.2*R(),sin(az)).normalize()
    const b=path(new V(cos(az)*k.r0*.45,.16,sin(az)*k.r0*.45),d,.7+R()*.6,k.r0*.36,k.r0*.06,3,-.05,0,.08,R,0,0)
    b.order=0;b.root=true;tubes.push(b)
  }
  return {k,tubes,sprays,clumps}
}

// ------------------------------------------------------------ buffers
function builder(){
  const pos=[],nor=[],uv=[],info=[],idx=[]
  return {pos,nor,uv,info,idx,
    v(p,n,u,v,i){pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);uv.push(u,v);info.push(i[0],i[1],i[2],i[3]);return pos.length/3-1},
    geometry(){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('info',new T.Float32BufferAttribute(info,4))
      g.setIndex(pos.length/3<65536?new T.BufferAttribute(new Uint16Array(idx),1):new T.BufferAttribute(new Uint32Array(idx),1))
      g.computeBoundingSphere()
      return g
    }}
}
// Tapered tube with a root flare and buttress lobes on the trunk.
function tube(out,b,sides,code,k,slot,R,step=1){
  const pts=b.pts,n=pts.length,shade=.9+.18*R(),start=out.pos.length/3
  const frame=[]
  let normal=perpendicular(pts[1].clone().sub(pts[0]).normalize())
  for(let i=0;i<n;i+=step){
    const j=min(i,n-1)
    const d=(j<n-1?pts[j+1].clone().sub(pts[j]):pts[j].clone().sub(pts[j-1])).normalize()
    if(j>0&&j<n-1)d.add(pts[j].clone().sub(pts[j-1]).normalize()).normalize()
    normal.sub(d.clone().multiplyScalar(normal.dot(d))).normalize()
    frame.push({p:pts[j],d,n:normal.clone(),b:new V().crossVectors(d,normal),r:b.rad[j],w:b.flex[j]})
    if(i+step>=n&&j!==n-1)i=n-1-step
  }
  // ~80 cm scanned bark tiles: integral periods round the stem, the length scale
  // follows the local radius so the furrows never stretch up a taper
  let arc=0
  const nU=max(1,round(2*PI*b.rad[0]/.8))
  for(let i=0;i<frame.length;i++){
    const f=frame[i]
    if(i)arc+=f.p.distanceTo(frame[i-1].p)*nU/(2*PI*max(.008,(f.r+frame[i-1].r)*.5))
    const y=f.p.y
    let flare=1,lobes=0
    if(b.order===0&&!b.root){
      // flare only in the last ~25 cm above the soil
      flare=1+.5*exp(-max(0,y)/.2)+(y<0?.25:0)
      lobes=k.broad?.3*exp(-max(0,y)/.25):.18*exp(-max(0,y)/.2)
    }
    const ao=b.root?.82:b.order===0?.78+.22*smooth(-.3,1,y):.8+.2*clamp(1-b.order*.1)
    for(let s=0;s<=sides;s++){
      const a=s/sides*2*PI
      const lobe=1+lobes*pow(.5+.5*cos(a*(k.broad?5:4)+slot),3)
      const r=f.r*flare*lobe
      const dir=f.n.clone().multiplyScalar(cos(a)).addScaledVector(f.b,sin(a))
      const p=f.p.clone().addScaledVector(dir,r)
      const nn=dir.clone()
      if(flare>1.05)nn.addScaledVector(UP,.35*(flare-1)).normalize()
      out.v(p,nn,s/sides*nU,arc,[code,ao,shade,b.order===0?0:f.w*(b.order===1?.35:b.order===2?.7:1)])
    }
  }
  const ring=sides+1
  for(let i=1;i<frame.length;i++)for(let s=0;s<sides;s++){
    const a=start+(i-1)*ring+s,c=start+i*ring+s
    out.idx.push(a,c,a+1,a+1,c,c+1)
  }
}
const cellUV=(row,col)=>[col*.25,1-(row+1)*.25]
// Six-point spray card: root, mid rib and tip rows, drooping at the tip.
function card(out,c,k,slot,R,col,middle){
  const d=c.d,size=c.size
  // face the light and the outside of the crown
  const outward=new V(c.p.x,k.broad?(c.p.y-k.centre[1])*.6:1.2,c.p.z).normalize()
  const hint=(c.face||outward).clone().addScaledVector(UP,.6).addScaledVector(new V(R()-.5,R()-.5,R()-.5),.9).normalize()
  let across=new V().crossVectors(d,hint)
  if(across.lengthSq()<1e-6)across=perpendicular(d)
  across.normalize()
  let face=new V().crossVectors(across,d).normalize()
  if(face.dot(outward)<0){across.negate();face.negate()}
  const droop=(k.broad?.22:.12)*(.6+.8*R())
  const sub=c.sub,[u0,v0]=cellUV(k.row,sub?sub[2]:col)
  const mirror=R()<.5
  const e=shell(k,c.p)
  const ao=clamp(.28+.72*smooth(.3,1.02,e))*(k.broad?.8+.2*smooth(k.centre[1]-k.radii[1],k.centre[1]+k.radii[1],c.p.y):.82+.18*c.p.y/k.height)
  const shade=.88+.24*R()
  const tipW=c.leader?1:.713
  // Sprig sockets (leaders) keep the six-point bent card; the rest are quads.
  const rows=middle||!c.leader?[[0,0,0],[1,.22*droop,tipW]]:[[0,0,0],[.5,.06*droop,.54],[1,.22*droop,tipW]]
  const blend=middle?.65:.5
  for(const [t,sag,w] of rows){
    const centre=c.p.clone().addScaledVector(d,size*t).addScaledVector(UP,-size*sag*4).addScaledVector(face,-size*sag)
    for(const sd of [-1,1]){
      const p=centre.clone().addScaledVector(across,sd*size*.5*(t||sub?1:.35))
      const n=face.clone().multiplyScalar(1-blend).addScaledVector(new V(p.x,p.y-(k.broad?k.centre[1]:p.y-1),p.z).normalize(),blend).normalize()
      // a sub-cell card samples one dense quarter of the needle cell
      const u=sub?u0+.125*sub[0]+.0625+(mirror?-sd:sd)*.0615:u0+.125+(mirror?-sd:sd)*.125*(t?1:.35)*.992
      // crown-fill clumps carry ao+2 (vegetation.js drops them from bare crowns)
      out.v(p,n,u,sub?v0+.125*sub[1]+.002+t*.121:v0+.004+t*.242,[2,ao+(c.fill?2:0),shade,c.w*(t?1:.2)+w*0])
    }
  }
  // info.w keeps the layout sprigs.js reads: 0,0 | .54 | tip
  const n=rows.length*2,s=out.pos.length/3-n,info=out.info
  for(let i=0;i<n;i++)info[(s+i)*4+3]=rows[i>>1][2]
  out.idx.push(s,s+1,s+2,s+2,s+1,s+3)
  if(n===6)out.idx.push(s+2,s+3,s+4,s+4,s+3,s+5)
}

export function arbor(slot){
  const {k,tubes,sprays,clumps}=grow(slot)
  const R=random(31+slot)
  const code=slot===2?1:slot*.1
  const hero=builder(),mid=builder()
  for(const b of tubes){
    const sides=b.order===0?(b.root?7:16):b.order===1?8:b.order===2?5:3
    tube(hero,b,sides,code,k,slot,R)
    if(b.order===0&&!b.root)tube(mid,b,7,code,k,slot,R,3)
    else if(b.order===1&&b.rad[0]>(k.broad?.03:.05))tube(mid,b,3,code,k,slot,R,3)
    else if(b.order===2&&k.broad&&b.rad[0]>.045)tube(mid,b,3,code,k,slot,R,4)
  }
  const col=slot===4?1:0
  for(const c of sprays)card(hero,c,k,slot,R,col,false)
  for(const c of clumps)card(mid,c,k,slot,R,col+2,true)
  const g=hero.geometry(),m=mid.geometry()
  g.userData.middle=m
  g.userData.counts={sprays:sprays.length,clumps:clumps.length,tubes:tubes.length}
  return g
}

// Scanned conifer (tools/scan-trees.mjs, Poly Haven CC0): slot 4 balsam fir
// (fir_tree_01); slot 3 stays the generated eastern hemlock. LOD0 is the near
// tree, LOD2 the middle / shadow / reflection version. Browser only, so the
// Node tests keep the procedural conifers; any failure falls back to them.
// The Poly Haven fir is an open-grown garden tree: a 4.5 m bare bole under
// a crown as wide as half its height. Balsam fir and red spruce at 1,200 m
// are closed-stand spires (height:width ~5:1) whose tiered boughs reach the
// litter. Reshape the scan in place (interleaved stride-12 vertices, also
// tools/impostors.mjs): the crown base drops to 35 cm and every bough is
// pulled in toward a straight cone, measured against the scan's own
// per-metre crown radius so the whorls keep their relative reach.
export function spire(v,stride=12,base=2.05){
  const n=v.length/stride,top=15.17,y0=4.4,y1=.35,bins=17
  const radii=Array.from({length:bins},()=>[])
  for(let k=0;k<n;k++){const o=k*stride;if(v[o+8]>1.5){const b=min(bins-1,max(0,floor(v[o+1])));radii[b].push(Math.hypot(v[o],v[o+2]))}}
  // 92nd percentile per metre, then a running max from the top down
  // smoothed over neighbours so the scale field has no steps
  const raw=radii.map(a=>{if(!a.length)return 0;a.sort((x,y)=>x-y);return a[floor(a.length*.92)]})
  const prof=raw.map((_,i)=>{let s=0,w=0;for(let j=-1;j<=1;j++){const r=raw[i+j];if(r>0){s+=r;w++}}return w?s/w:0})
  const P=y=>{const f=clamp(y-.5,0,bins-1.001),i=floor(f),u=f-i;const a=prof[i]||prof[i+1]||1,b=prof[i+1]||a;return max(.4,a+(b-a)*u)}
  const stem=.2
  for(let k=0;k<n;k++){
    const o=k*stride,x=v[o],y=v[o+1],z=v[o+2]
    const sy=y<y0?y1/y0:(top-y1)/(top-y0)
    const ny=y<y0?y*sy:y1+(y-y0)*sy
    const t=clamp((ny-y1)/(top-y1))
    // straight cone with a sharp leader, tiered: each ~0.8 m whorl reaches
    // out at its base and the next steps back in
    const want=base*pow(1-t,1.12)*(.9+.1*sin(ny*7.85+1.2))*(1+.05*sin(ny*1.9))
    const r=Math.hypot(x,z)
    let f=1
    if(r>stem)f=(stem+(r-stem)*max(.05,(want-stem*.5)/max(.3,P(y)-stem*.5)))/r
    // only boughs: the bole keeps its girth
    if(y<y0&&v[o+8]<1.5&&r<.45)f=1
    v[o]=x*f;v[o+1]=ny;v[o+2]=z*f
    // normals: inverse-transpose of the local stretch
    const nx=v[o+3]/f,nyy=v[o+4]/sy,nz=v[o+5]/f,l=Math.hypot(nx,nyy,nz)||1
    v[o+3]=nx/l;v[o+4]=nyy/l;v[o+5]=nz/l
  }
  return v
}
function lodGeometry(buf,shape){
  // a dev server answers a missing file with its index page: check the size
  if(buf.byteLength<8)throw Error('short LOD')
  const [n,i]=new Uint32Array(buf,0,2)
  if(8+n*48+i*4!==buf.byteLength)throw Error('not a LOD file')
  const v=new Float32Array(buf,8,n*12),idx=new Uint32Array(buf,8+n*48,i)
  if(shape)spire(v)
  const g=new T.BufferGeometry(),f=new T.InterleavedBuffer(v,12)
  g.setAttribute('position',new T.InterleavedBufferAttribute(f,3,0))
  g.setAttribute('normal',new T.InterleavedBufferAttribute(f,3,3))
  g.setAttribute('uv',new T.InterleavedBufferAttribute(f,2,6))
  g.setAttribute('info',new T.InterleavedBufferAttribute(f,4,8))
  g.setIndex(new T.BufferAttribute(n<65536?Uint16Array.from(idx):idx,1))
  g.computeBoundingSphere()
  return g
}
export async function scanConifers(){
  // Opt-in (?scantrees): even reshaped by spire() the open-grown scan reads as
  // a hairy column beside the procedural spire (tiered whorls to the litter,
  // needle cells cut from the same scan), which is now the default fir.
  if(typeof document==='undefined'||globalThis.noScanTrees||!/[?&]scantrees/.test(location.search))return {}
  const get=async path=>{const r=await fetch(asset(path));if(!r.ok)throw Error(path);return lodGeometry(await r.arrayBuffer(),true)}
  const out={}
  await Promise.all([[4,'fir_tree_01']].map(async([slot,id])=>{
    try{
      const [hero,middle]=await Promise.all([get(`./scan/lod/${id}/lod0.bin`),get(`./scan/lod/${id}/lod2.bin`)])
      hero.userData.middle=middle;hero.userData.scan=id
      out[slot]=hero
    }catch(e){console.warn('scanned conifer',id,e)}
  }))
  return out
}