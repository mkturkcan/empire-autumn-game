// Static world export for NVIDIA Isaac Sim (USDA) and glTF (GLB).
// Loaded on demand only: tools/export-usd.mjs imports it into a game page
// opened with ?test=1, where the frame loop is idle and window.show() drives
// the streaming.
//
// Looks are baked from the game's own shaders. Each mesh is rendered with
// its live material through orthographic box projections, with the sun
// switched off and a unit ambient term, so the shader's albedo lands in an
// atlas. The game's shaders work in display-referred values (no sRGB encode
// on output), so the baked bytes are written as-is and tagged sRGB.
// Normal and roughness maps are derived from the baked albedo.
import * as T from 'three'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
import {roadPoint,heading,bank,curve,sprints,sections,tunnels,bridges,towns,LENGTH,PAVE,RAIL} from './route.js'
import {lookouts} from './lookouts.js'
import * as U from './usd-writer.js'

const sleep=ms=>new Promise(r=>setTimeout(r,ms))
export const SEASONS={3:{key:'fall',label:'Fall'},2:{key:'rain',label:'Rain'},4:{key:'snow',label:'Snow'}}

// ----------------------------------------------------------------- helpers
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d',{willReadFrequently:true})]}
const encode=(cn,type='image/jpeg',q=.9)=>new Promise(res=>cn.toBlob(b=>b.arrayBuffer().then(x=>res(new Uint8Array(x))),type,q))
const toLinear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4
const linear=c=>c.map(toLinear)
const sstep=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const mixv=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const tag=v=>String(v).replace('-','m')
function copyAttr(a,n=a?.itemSize){
  if(!a)return null
  const out=new Float32Array(a.count*n)
  for(let i=0;i<a.count;i++){out[i*n]=a.getX(i);if(n>1)out[i*n+1]=a.getY(i);if(n>2)out[i*n+2]=a.getZ(i);if(n>3)out[i*n+3]=a.getW(i)}
  return out
}
function worldPositions(mesh){
  mesh.updateWorldMatrix(true,false)
  const p=copyAttr(mesh.geometry.attributes.position,3),m=mesh.matrixWorld,v=new T.Vector3()
  if(!m.equals(new T.Matrix4()))for(let i=0;i<p.length;i+=3){v.set(p[i],p[i+1],p[i+2]).applyMatrix4(m);p[i]=v.x;p[i+1]=v.y;p[i+2]=v.z}
  return p
}
function indexOf(g){
  const n=g.index?Math.min(g.index.count,g.drawRange.count===Infinity?g.index.count:g.index.count):g.attributes.position.count
  if(g.index)return Uint32Array.from(g.index.array.subarray(0,n))
  return Uint32Array.from({length:n},(_,i)=>i)
}
// Smooth vertex normals from the triangles (works for packed formats too).
function vertexNormals(P,I){
  const N=new Float32Array(P.length)
  for(let t=0;t<I.length;t+=3){
    const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3
    const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2]
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
    for(const k of [a,b,c]){N[k]+=nx;N[k+1]+=ny;N[k+2]+=nz}
  }
  for(let i=0;i<N.length;i+=3){const l=Math.hypot(N[i],N[i+1],N[i+2])||1;N[i]/=l;N[i+1]/=l;N[i+2]/=l}
  return N
}

// --------------------------------------------------------- autumn palette
// JS twin of autumnHue/autumnLeaf in vegetation.js. Like the game, these
// work on raw texture bytes and produce display-referred values.
function autumnHue(h){
  let c=mixv([.5,.52,.14],[.88,.68,.1],sstep(.08,.3,h))
  c=mixv(c,[.86,.42,.08],sstep(.38,.62,h))
  c=mixv(c,[.72,.15,.055],sstep(.63,.84,h))
  return mixv(c,[.5,.065,.07],sstep(.85,1,h))
}
// [bucket, tint] of a tree's autumn code, or evergreen.
function autumnBucket(code,snow){
  if(!(code>=.0004))return ['evergreen',null]
  if(snow)return ['bare',[.3,.27,.27]]
  const q=code*17.7778,brown=Math.floor(q)/7,h=Math.min(1,(q-Math.floor(q))*1.0204)
  const hq=Math.round(h*4)/4,bq=brown>.35?1:0
  let c=autumnHue(hq)
  c=mixv(c,mixv([.52,.3,.11],[.43,.19,.08],hq),bq*.82)
  const L=c[0]*.3+c[1]*.59+c[2]*.11
  c=mixv(c,[L*1.08,L*.97,L*.82],.13)
  return ['h'+Math.round(hq*100)+(bq?'r':''),c]
}
function imageCanvas(texture,w,h){
  const image=texture.image,[cn,c]=canvas(w||image.width,h||image.height)
  if(texture.flipY===false){c.translate(0,cn.height);c.scale(1,-1)}
  c.drawImage(image,0,0,cn.width,cn.height)
  return cn
}
// Colour bleed: transparent texels take the colour of the nearest opaque
// ones, so mip-mapping and filtering never pull in black halos.
function bleed(d,W,H,passes=12,solid=a=>a>96){
  const a=d.data,known=new Uint8Array(W*H)
  for(let i=0;i<W*H;i++)known[i]=solid(a[i*4+3])?1:0
  for(let p=0;p<passes;p++){
    const next=known.slice()
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=y*W+x
      if(known[i])continue
      let r=0,g=0,b=0,n=0
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const xx=x+dx,yy=y+dy
        if(xx<0||yy<0||xx>=W||yy>=H)continue
        const j=yy*W+xx
        if(known[j]){r+=a[j*4];g+=a[j*4+1];b+=a[j*4+2];n++}
      }
      if(n){a[i*4]=r/n;a[i*4+1]=g/n;a[i*4+2]=b/n;next[i]=1}
    }
    known.set(next)
  }
  let r=0,g=0,b=0,n=0
  for(let i=0;i<W*H;i++)if(known[i]){r+=a[i*4];g+=a[i*4+1];b+=a[i*4+2];n++}
  if(n)for(let i=0;i<W*H;i++)if(!known[i]){a[i*4]=r/n;a[i*4+1]=g/n;a[i*4+2]=b/n}
}
// Foliage atlas recoloured like autumnLeaf(), with colour bled under the
// cut-out. tint=null keeps the original colours.
function tintedAtlas(texture,tint,{norm=2.65,mask=true,size=1024}={}){
  const cn=imageCanvas(texture,size,size),c=cn.getContext('2d',{willReadFrequently:true})
  const d=c.getImageData(0,0,cn.width,cn.height),a=d.data
  if(tint)for(let i=0;i<a.length;i+=4){
    const r=a[i]/255,g=a[i+1]/255,b=a[i+2]/255
    const L=r*.3+g*.59+b*.11
    const k=mask?sstep(.03,.09,g-b)*(1-sstep(.035,.1,r-g)):1
    a[i]=Math.min(255,(r+(tint[0]*L*norm-r)*k)*255)
    a[i+1]=Math.min(255,(g+(tint[1]*L*norm-g)*k)*255)
    a[i+2]=Math.min(255,(b+(tint[2]*L*norm-b)*k)*255)
  }
  bleed(d,cn.width,cn.height,16)
  c.putImageData(d,0,0)
  return cn
}
// Snow-season crowns: the game keeps only a lattice of thin dark limbs
// (vegetation.js); thin the leaf atlas to the contour lines of a value noise.
function bareAtlas(texture,size=1024){
  const cn=imageCanvas(texture,size,size),c=cn.getContext('2d',{willReadFrequently:true})
  const d=c.getImageData(0,0,size,size),a=d.data
  const h=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)}
  const vn=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy)
    return (h(ix,iy)*(1-u)+h(ix+1,iy)*u)*(1-v)+(h(ix,iy+1)*(1-u)+h(ix+1,iy+1)*u)*v}
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4
    if(a[i+3]<118){a[i+3]=0;continue}
    const X=x/size*36,Y=y/size*52
    const lat=vn(X,Y)+.5*vn(X*2.3+.31,Y*2.3)-.25
    if(Math.abs(lat-.5)>.11){a[i+3]=0;continue}
    const L=(a[i]*.3+a[i+1]*.55+a[i+2]*.15)/255
    let col=[.2,.17,.16].map(v=>v*(.85+.3*L))
    if(vn(X*3.1,Y*3.1)>.72)col=mixv(col,[.8,.83,.88],.45)
    a[i]=col[0]*255*1.3;a[i+1]=col[1]*255*1.3;a[i+2]=col[2]*255*1.3;a[i+3]=255
  }
  bleed(d,size,size,16)
  c.putImageData(d,0,0)
  return cn
}
// The bark texture is packed data (grooves rg, relief b, tone a): bake the
// albedo, a tangent normal map from the grooves, and roughness.
function barkMaps(texture,birch=false,snow=false){
  const src=imageCanvas(texture),W=src.width,H=src.height
  const s=src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data
  const [ca,a]=canvas(W,H),[cnn,n]=canvas(W,H)
  const A=a.createImageData(W,H),N=n.createImageData(W,H)
  for(let i=0;i<s.length;i+=4){
    const t=s[i+3]/255,rel=1+.79*(s[i+2]/255-.48)
    let col=birch?mixv([.169,.146,.136],[.702,.681,.637],sstep(.217,.441,s[i+2]/255+.307*(t-.55))):mixv([.213,.179,.146],[.393,.346,.281],t)
    col=col.map(v=>Math.min(1,v*rel*1.15))
    if(snow)col=mixv(col,[.8,.82,.86],.18)
    A.data[i]=col[0]*255;A.data[i+1]=col[1]*255;A.data[i+2]=col[2]*255;A.data[i+3]=255
    const gx=(s[i]/255-.5)*(birch?.49:1.287),gy=(s[i+1]/255-.5)*(birch?.49:1.287),l=Math.hypot(gx,gy,1)
    N.data[i]=(gx/l*.5+.5)*255;N.data[i+1]=(gy/l*.5+.5)*255;N.data[i+2]=(1/l*.5+.5)*255;N.data[i+3]=255
  }
  a.putImageData(A,0,0);n.putImageData(N,0,0)
  return {albedo:ca,normal:cnn}
}
// Tangent-space normal and roughness maps derived from a baked albedo.
function derivedMaps(albedo,{strength=2,rough=.8,vary=.25,scale=.5,wet=1}={}){
  const W=Math.max(4,Math.round(albedo.width*scale)),H=Math.max(4,Math.round(albedo.height*scale))
  const [small,sc]=canvas(W,H);sc.drawImage(albedo,0,0,W,H)
  const d=sc.getImageData(0,0,W,H).data,L=new Float32Array(W*H)
  for(let i=0;i<W*H;i++)L[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11)/255
  const [cn,c]=canvas(W,H),[cr,r]=canvas(W,H)
  const N=c.createImageData(W,H),R=r.createImageData(W,H)
  const at=(x,y)=>L[Math.min(H-1,Math.max(0,y))*W+Math.min(W-1,Math.max(0,x))]
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x
    const dx=(at(x+1,y-1)+2*at(x+1,y)+at(x+1,y+1))-(at(x-1,y-1)+2*at(x-1,y)+at(x-1,y+1))
    // Image rows grow downward while texture v grows upward.
    const dy=(at(x-1,y-1)+2*at(x,y-1)+at(x+1,y-1))-(at(x-1,y+1)+2*at(x,y+1)+at(x+1,y+1))
    const nx=-dx*strength,ny=-dy*strength,l=Math.hypot(nx,ny,1)
    N.data[i*4]=(nx/l*.5+.5)*255;N.data[i*4+1]=(ny/l*.5+.5)*255;N.data[i*4+2]=(1/l*.5+.5)*255;N.data[i*4+3]=255
    const g=Math.max(.04,Math.min(1,(rough+vary*(.45-L[i]))*wet))*255
    R.data[i*4]=R.data[i*4+1]=R.data[i*4+2]=g;R.data[i*4+3]=255
  }
  c.putImageData(N,0,0);r.putImageData(R,0,0)
  return {normal:cn,rough:cr}
}

// ------------------------------------------------------------------ baker
const AX=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(v=>new T.Vector3(...v))
class Baker{
  constructor(g){
    this.g=g;this.r=g.r
    this.cam=new T.OrthographicCamera(-1,1,1,-1,.1,10);this.cam.layers.set(30)
    this.rt=null
  }
  neutral(on){
    const u=this.g.u
    const set=(k,v)=>{const x=u[k]?.value;if(!x)return;if(x.isColor)x.setRGB(v,v,v);else x.set(v,v,v)}
    if(on){
      this.saved={}
      for(const k of ['keyLight','bounce'])this.saved[k]=u[k]?.value?.clone()
      this.savedLamps=u.lampsOn?.value
      set('keyLight',0);set('bounce',1)
      if(u.lampsOn)u.lampsOn.value=0
      // Cars print contact shadows and lamp pools onto the road (surface.js
      // localLight): park traffic far away for the bake.
      this.savedCars=u.cars?.value?.map(v=>v.clone())
      u.cars?.value?.forEach(v=>v.set(1e4,0,1e4,0))
    }else{
      for(const k of ['keyLight','bounce'])if(this.saved[k])u[k].value.copy(this.saved[k])
      if(u.lampsOn)u.lampsOn.value=this.savedLamps
      this.savedCars?.forEach((v,i)=>u.cars.value[i].copy(v))
    }
  }
  // parts: [{mesh, P (world xyz), idx, top?}] -> atlas canvas plus, per
  // part, split vertices {src (orig vertex), st, indices}.
  bake(parts,{density=30,maxSize=2048,pad=3,at=null,near=at,eye=null}={}){
    const groups=[]
    const v=new T.Vector3()
    for(const part of parts){
      const P=part.P,I=part.idx,axis=new Uint8Array(I.length/3)
      for(let t=0;t<I.length;t+=3){
        if(part.top){axis[t/3]=2;continue}
        const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3
        const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2]
        const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],m=n.map(Math.abs)
        const k=m[0]>=m[1]&&m[0]>=m[2]?0:m[1]>=m[2]?1:2
        axis[t/3]=k*2+(n[k]<0?1:0)
      }
      // Group by projection axis and by 14 m depth slab along it: the
      // game's aerial perspective (haze, valley mist) grows with the
      // camera's distance and height above a surface, so the bake camera
      // stays within ~15 m of what it captures.
      // ...and into 64 m tiles across it, so no texel is far from the
      // (centred) bake camera.
      const basis=AX.map((A,a)=>{
        const Z=A.clone(),up=a===2||a===3?new T.Vector3(0,0,-1):new T.Vector3(0,1,0)
        const X=new T.Vector3().crossVectors(up,Z).normalize(),Y=new T.Vector3().crossVectors(Z,X)
        return {X,Y,Z}
      })
      const slabs=new Map()
      for(let t=0;t<axis.length;t++){
        const a=axis[t],{X,Y,Z}=basis[a]
        let x=0,y=0,z=0
        for(let j=0;j<3;j++){const q=I[t*3+j]*3;v.set(P[q],P[q+1],P[q+2]);x+=v.dot(X);y+=v.dot(Y);z+=v.dot(Z)}
        const key=a+':'+Math.floor(z/3/14)+':'+Math.floor(x/3/64)+':'+Math.floor(y/3/64)
        if(!slabs.has(key))slabs.set(key,[])
        slabs.get(key).push(t)
      }
      for(const [key,tris] of slabs){
        const a=+key.split(':')[0]
        const {X,Y,Z}=basis[a]
        let b=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity]
        for(const t of tris)for(let j=0;j<3;j++){
          const q=I[t*3+j]*3;v.set(P[q],P[q+1],P[q+2])
          const x=v.dot(X),y=v.dot(Y),z=v.dot(Z)
          b=[Math.min(b[0],x),Math.max(b[1],x),Math.min(b[2],y),Math.max(b[3],y),Math.min(b[4],z),Math.max(b[5],z)]
        }
        if(b[1]-b[0]<.02)b[1]=b[0]+.02
        if(b[3]-b[2]<.02)b[3]=b[2]+.02
        groups.push({part,a,tris,X,Y,Z,b})
      }
    }
    // Shelf packing at the highest density that fits.
    let rho=density,W=0,H=0
    for(let attempt=0;attempt<40;attempt++){
      const order=[...groups].sort((p,q)=>(q.b[3]-q.b[2])-(p.b[3]-p.b[2]))
      let x=0,y=0,row=0,ok=true;W=0
      for(const g of order){
        g.w=Math.max(2*pad+2,Math.ceil((g.b[1]-g.b[0])*rho)+2*pad)
        g.h=Math.max(2*pad+2,Math.ceil((g.b[3]-g.b[2])*rho)+2*pad)
        if(g.w>maxSize||g.h>maxSize){ok=false;break}
        if(x+g.w>maxSize){x=0;y+=row;row=0}
        g.x=x;g.y=y;x+=g.w;row=Math.max(row,g.h);W=Math.max(W,x)
      }
      H=y+row
      if(ok&&H<=maxSize)break
      rho*=.85
    }
    W=Math.ceil(W/4)*4;H=Math.ceil(H/4)*4
    // Render.
    const r=this.r
    if(!this.rt||this.rt.width<W||this.rt.height<H){
      this.rt?.dispose()
      this.rt=new T.WebGLRenderTarget(Math.max(W,1024),Math.max(H,1024),{type:T.HalfFloatType,depthBuffer:true})
    }
    const rt=this.rt,cam=this.cam
    const prevTarget=r.getRenderTarget(),prevAuto=r.autoClear,prevColor=r.getClearColor(new T.Color()),prevAlpha=r.getClearAlpha()
    r.autoClear=false
    rt.scissorTest=false;rt.viewport.set(0,0,rt.width,rt.height)
    r.setRenderTarget(rt)
    r.setClearColor(new T.Color(-1,-1,-1),1);r.clear(true,true,false)
    this.neutral(true)
    // Shaders fade detail by route distance from the player (odometer) and
    // by distance from playerPos: centre both on what is being baked.
    const u=this.g.u,keep={odometer:u.odometer?.value,player:u.playerPos?.value?.clone()}
    if(at!=null){
      if(u.odometer)u.odometer.value=at
      // 60 m off the centreline: shader fades still see the player close by,
      // but the player car's contact shadow is not printed into the road.
      if(u.playerPos&&near>-1e4)u.playerPos.value.copy(roadPoint(Math.max(0,Math.min(LENGTH,near)),60))
    }
    if(eye&&u.playerPos)u.playerPos.value.copy(eye)
    const added=[]
    for(const g of groups){
      const m=g.part.mesh
      if(!m.parent){this.g.scene.add(m);added.push(m)}
      const b=g.b
      // Camera centred over the rect: shaders measure haze from it.
      const cx=(b[0]+b[1])/2,cy=(b[2]+b[3])/2
      cam.left=b[0]-cx;cam.right=b[1]-cx;cam.bottom=b[2]-cy;cam.top=b[3]-cy;cam.near=.5;cam.far=b[5]-b[4]+1.5
      cam.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(g.X,g.Y,g.Z))
      cam.position.copy(g.Z).multiplyScalar(b[5]+1).addScaledVector(g.X,cx).addScaledVector(g.Y,cy)
      cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
      rt.viewport.set(g.x+pad,g.y+pad,g.w-2*pad,g.h-2*pad);rt.scissor.copy(rt.viewport);rt.scissorTest=true
      r.setRenderTarget(rt)
      r.clearDepth()
      m.layers.enable(30)
      const frustum=m.frustumCulled;m.frustumCulled=false
      r.render(this.g.scene,cam)
      m.layers.disable(30);m.frustumCulled=frustum
    }
    for(const m of added)m.removeFromParent()
    if(u.odometer)u.odometer.value=keep.odometer
    if(keep.player)u.playerPos.value.copy(keep.player)
    this.neutral(false)
    rt.scissorTest=false
    const half=new Uint16Array(W*H*4)
    r.readRenderTargetPixels(rt,0,0,W,H,half)
    r.setRenderTarget(prevTarget);r.autoClear=prevAuto;r.setClearColor(prevColor,prevAlpha)
    const [cn,c]=canvas(W,H),img=c.createImageData(W,H),out=img.data
    const h2f=T.DataUtils.fromHalfFloat
    const stats=this.stats={empty:0,over:0,n:W*H,max:0}
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const s=((H-1-y)*W+x)*4,o=(y*W+x)*4
      const R=h2f(half[s])
      if(!(R>-.5)){out[o+3]=0;stats.empty++;continue}
      if(R>.98)stats.over++;if(R>stats.max)stats.max=R
      out[o]=Math.min(255,Math.max(0,R)*255);out[o+1]=Math.min(255,Math.max(0,h2f(half[s+1]))*255)
      out[o+2]=Math.min(255,Math.max(0,h2f(half[s+2]))*255);out[o+3]=255
    }
    bleed(img,W,H,6,a=>a>0)
    for(let i=3;i<out.length;i+=4)out[i]=255
    c.putImageData(img,0,0)
    // Split vertices per projection and compute their st.
    const results=parts.map(()=>({src:[],st:[],indices:[]}))
    for(const g of groups){
      const res=results[parts.indexOf(g.part)],P=g.part.P,I=g.part.idx,map=new Map(),b=g.b
      const iw=g.w-2*pad,ih=g.h-2*pad
      for(const t of g.tris)for(let j=0;j<3;j++){
        const o=I[t*3+j]
        let k=map.get(o)
        if(k==null){
          k=res.src.length;map.set(o,k);res.src.push(o)
          v.set(P[o*3],P[o*3+1],P[o*3+2])
          const x=(v.dot(g.X)-b[0])/(b[1]-b[0]),y=(v.dot(g.Y)-b[2])/(b[3]-b[2])
          res.st.push((g.x+pad+x*iw)/W,(g.y+pad+y*ih)/H)
        }
        res.indices.push(k)
      }
    }
    return {canvas:cn,W,H,rho,parts:results}
  }
}

// -------------------------------------------------------------- corridor
class Corridor{
  constructor(d0,d1,pad){
    this.cells=new Map();this.cell=32
    for(let d=Math.max(-200,d0-pad);d<=Math.min(LENGTH+200,d1+pad);d+=4){
      const p=roadPoint(d),k=this.key(p.x,p.z)
      if(!this.cells.has(k))this.cells.set(k,[])
      this.cells.get(k).push([p.x,p.z,d])
    }
  }
  key(x,z){return Math.floor(x/this.cell)+','+Math.floor(z/this.cell)}
  near(x,z,reach){
    const r=Math.ceil(reach/this.cell),cx=Math.floor(x/this.cell),cz=Math.floor(z/this.cell)
    let best=null,bd=reach*reach
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
      for(const [px,pz,d] of this.cells.get((cx+i)+','+(cz+j))||[]){
        const q=(px-x)**2+(pz-z)**2
        if(q<bd){bd=q;best={d,dist:Math.sqrt(q)}}
      }
    }
    return best
  }
}

const skip=/rain|snow|mist|crash|contact|tyre|glass and panel|smoke|sparks|glow|depth|canopy|gloves|cockpit|compartment|lamp covers|timing gate|time trial|road strips|on the wing|gabbiano|aquila reale|crinale|leaves/i
const chunkName=/^Strada • (-?\d+) m$/
function category(name){
  const n=name.toLowerCase()
  if(/bridge|viaduct|ponti/.test(n))return ['Bridges','bridge',{rough:.85,vary:.2,strength:2.5}]
  if(/tunnel|galleria/.test(n))return ['Tunnels','tunnel',{rough:.85,vary:.2,strength:2.5}]
  if(/lago|isola|shore|riva|bank/.test(n))return ['Shore','terrain',{rough:.92,vary:.1,strength:3}]
  if(/cascata|falls|creek|brook/.test(n))return ['Waterfalls','terrain',{rough:.85,vary:.2,strength:3}]
  if(/stone|pietra|rock|falesia/.test(n))return ['Rock','rock',{rough:.82,vary:.2,strength:4}]
  return ['Buildings','building',{rough:.75,vary:.25,strength:2}]
}
const treeName=/^(oak|maple|birch|fir|cypress)$/i
const rockName=/rock|scree|pietra|falesia|scogli|scaglia|ciottolo|macigno/i
const groundTint={Fern:[.67,.45,.17,2.15],Grass:[.65,.56,.37,1.95],Wildflower:[.65,.56,.37,1.95],Spurge:[.7,.55,.3,2.1],
  Shrub:[.6,.42,.22,2.2],'Leaf litter':null}

// ------------------------------------------------------------------ export
export async function exportRange(app,{d0,d1,slug,title,weather=3,sky='afternoon',emit,log=console.log,step=100,reach=600,glb=true}){
  const g=app.game,s=app.state,u=g.u
  const season=SEASONS[weather]??SEASONS[3],snow=weather===4,rain=weather===2
  const wet=rain?.45:1
  app.prefs.weather=weather;app.prefs.sky=['journey','afternoon','sunset'].indexOf(sky)
  app.applyPrefs?.()
  g.rig.weather=weather
  let shownAt=d0
  const show=async(d,n=3)=>{shownAt=d;for(let i=0;i<n;i++){window.show(d,sky,0,null,1.38);await sleep(40)}}
  await show(d0,6)
  const origin=roadPoint(d0).toArray()
  const Z=a=>U.toZup(a,new Float32Array(a.length),origin)
  const corridor=new Corridor(d0,d1,reach+50)
  const inRange=(x,z,r=reach)=>{const n=corridor.near(x,z,r);return n&&n.d>=d0-r*.5&&n.d<=d1+r*.5?n:null}
  const baker=new Baker(g)
  const files={}
  const write=async(name,data)=>{files[name]=typeof data==='string'?data.length:data.byteLength;await emit(name,data)}
  const glbItems=[],glbMaps=new Map()
  // Write a baked atlas (+derived maps) and return the material options.
  const looks=async(name,albedo,opt={})=>{
    const a=await encode(albedo,'image/jpeg',.9)
    await write(`textures/${name}_a.jpg`,a)
    const {normal,rough}=derivedMaps(albedo,{...opt,wet:(opt.wet??1)*wet})
    await write(`textures/${name}_n.jpg`,await encode(normal,'image/jpeg',.92))
    await write(`textures/${name}_r.jpg`,await encode(rough,'image/jpeg',.9))
    if(glb)glbMaps.set(name,{albedo:new Blob([a],{type:'image/jpeg'}),rough:(opt.rough??.8)*wet})
    return {diffuse:{file:`../textures/${name}_a.jpg`},normal:`../textures/${name}_n.jpg`,roughnessMap:{file:`../textures/${name}_r.jpg`},metallic:opt.metallic??0}
  }
  // Paths in chunk/structure files are one folder down.
  const top=m=>JSON.parse(JSON.stringify(m).replaceAll('../textures/','./textures/'))

  // ------------------------------------------------------------- sky dome
  log('  sky dome')
  {
    const W=2048,H=1024
    const src=g.sky.material
    const mat=new T.ShaderMaterial({uniforms:src.uniforms,vertexShader:`void main(){gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:src.fragmentShader.replace('varying vec3 vDir;','uniform vec2 eqSize;').replace('vec3 d=normalize(vDir);',
        // Equirect, +Z (USD up) at the top, u=0.5 facing USD +X, u
        // increasing toward +Y. USD (X,Y,Z) = game (x,-z,y).
        `vec2 e=gl_FragCoord.xy/eqSize;float lon=(e.x-.5)*6.2831853,lat=(e.y-.5)*3.1415927;
         vec3 du=vec3(cos(lat)*cos(lon),cos(lat)*sin(lon),sin(lat));
         vec3 d=normalize(vec3(du.x,du.z,-du.y));`),depthTest:false,depthWrite:false})
    mat.uniforms={...src.uniforms,eqSize:{value:new T.Vector2(W,H)}}
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat),scene=new T.Scene();scene.add(quad)
    const rt=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType,depthBuffer:false})
    const r=g.r,prev=r.getRenderTarget()
    const camPos=new T.Vector3().copy(roadPoint(d0)).add(new T.Vector3(0,40,0))
    const cam=new T.PerspectiveCamera();cam.position.copy(camPos);cam.updateMatrixWorld()
    r.setRenderTarget(rt);r.render(scene,cam);r.setRenderTarget(prev)
    const half=new Uint16Array(W*H*4);r.readRenderTargetPixels(rt,0,0,W,H,half);rt.dispose()
    // Radiance RGBE, rows top to bottom.
    const head=`#?RADIANCE\n# Empire Autumn sky (${sky}, ${season.label})\nFORMAT=32-bit_rle_rgbe\n\n-Y ${H} +X ${W}\n`
    const out=new Uint8Array(head.length+W*H*4)
    for(let i=0;i<head.length;i++)out[i]=head.charCodeAt(i)
    const h2f=T.DataUtils.fromHalfFloat
    const [pv,pc]=canvas(W/2,H/2),preview=pc.createImageData(W/2,H/2)
    let o=head.length
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const s=((H-1-y)*W+x)*4
      const c=[h2f(half[s]),h2f(half[s+1]),h2f(half[s+2])].map(v=>Math.min(24,Math.max(0,v||0)))
      const m=Math.max(c[0],c[1],c[2])
      if(m<1e-32){out[o++]=0;out[o++]=0;out[o++]=0;out[o++]=0}
      else{
        const e=Math.ceil(Math.log2(m)+1e-9),f=256/2**e
        out[o++]=Math.min(255,c[0]*f);out[o++]=Math.min(255,c[1]*f);out[o++]=Math.min(255,c[2]*f);out[o++]=e+128
      }
      if(!(x&1)&&!(y&1)){const p=((y>>1)*(W/2)+(x>>1))*4;preview.data[p]=Math.min(255,c[0]*255);preview.data[p+1]=Math.min(255,c[1]*255);preview.data[p+2]=Math.min(255,c[2]*255);preview.data[p+3]=255}
    }
    pc.putImageData(preview,0,0)
    await write('textures/sky.hdr',out)
    await write('textures/sky_preview.jpg',await encode(pv))
  }

  // ------------------------------------------------- stream + harvest + bake
  const chunks=new Map(),statics=new Map(),species=new Map()
  // What the live scene had in range against what went into the files.
  const coverage={instances:{},structures:{live:0,exported:0,skipped:[]},chunkParts:{}},liveSeen=new Map(),cabinSeen=new Set()
  const carRoot=g.car
  // Player car, traffic (Motor groups own .rims), cockpit and the sky box.
  const isCar=o=>{if(o===g.sky)return true;for(let p=o;p;p=p.parent)if(p===carRoot||p.rims||/verona/i.test(p.name))return true;return false}
  const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true}
  const chunkFiles=[],staticFiles=[]
  const bakeChunk=async(v,group)=>{
    const parts={}
    for(const c of group.children)if(c.isMesh&&['road','hill','hard','sign','stream'].includes(c.name))parts[c.name]=c
    for(const k in parts)coverage.chunkParts[k]=(coverage.chunkParts[k]??0)+1
    let body='',mats=''
    const root=`/C_${tag(v)}`
    const mesh=(name,m,opt)=>{body+=U.mesh(name,{...m,...opt},1)}
    // The creek beside the road (High Falls): its surface with plain water.
    if(parts.stream){
      const P=worldPositions(parts.stream),idx=indexOf(parts.stream.geometry)
      mesh('Creek',{points:Z(P),normals:U.toZup(vertexNormals(P,idx)),indices:idx,material:root+'/Looks/Creek',semantic:'water'})
      mats+=U.material(root+'/Looks','Creek',{diffuse:snow?linear([.5,.55,.6]):linear([.035,.06,.05]),roughness:snow?.4:.04,opacity:snow?1:.8},1)
    }
    // Road: top-down at ~2 cm/px.
    if(parts.road){
      const P=worldPositions(parts.road),idx=indexOf(parts.road.geometry)
      const b=baker.bake([{mesh:parts.road,P,idx,top:true}],{density:48,maxSize:4096,at:v+40})
      const name=`road_${tag(v)}`
      mats+=U.material(root+'/Looks','Asphalt',await looks(name,b.canvas,{rough:.95,vary:.15,strength:3}),1)
      const r=b.parts[0],pts=new Float32Array(r.src.length*3)
      r.src.forEach((o,i)=>pts.set(P.subarray(o*3,o*3+3),i*3))
      mesh('Pavement',{points:Z(pts),normals:U.toZup(vertexNormals(pts,r.indices)),st:r.st,indices:r.indices,material:root+'/Looks/Asphalt',semantic:'road',collision:true})
      glbItems.push({name:'Road '+v,points:pts,indices:r.indices,st:r.st,map:name})
    }
    // Hill: near band (|l| <= 46 m) at ~4 cm/px, the rest at ~0.5 m/px.
    if(parts.hill){
      const hill=parts.hill,P=worldPositions(hill),I=indexOf(hill.geometry),uv=copyAttr(hill.geometry.attributes.uv,2)
      const near=[],far=[]
      for(let t=0;t<I.length;t+=3){
        const l=Math.min(Math.abs(uv[I[t]*2]),Math.abs(uv[I[t+1]*2]),Math.abs(uv[I[t+2]*2]))
        ;(l<=46?near:far).push(I[t],I[t+1],I[t+2])
      }
      for(const [key,list,density,maxSize] of [['near',near,26,2048],['far',far,2.2,2048]]){
        if(!list.length)continue
        // The far band takes the game's distant canopy colour (reach ~0.85
        // of terrainReach.x, past the fade but before the discard).
        const reachX=u.terrainReach?.value?.x??930
        const b=baker.bake([{mesh:hill,P,idx:Uint32Array.from(list),top:true}],{density,maxSize,at:key==='near'?v+40:v+40-.85*reachX,near:v+40})
        const name=`hill_${key}_${tag(v)}`
        mats+=U.material(root+'/Looks','Ground_'+key,await looks(name,b.canvas,{rough:.93,vary:.12,strength:key==='near'?4:2}),1)
        const r=b.parts[0],pts=new Float32Array(r.src.length*3)
        r.src.forEach((o,i)=>pts.set(P.subarray(o*3,o*3+3),i*3))
        mesh('Hill_'+key,{points:Z(pts),normals:U.toZup(vertexNormals(pts,r.indices)),st:r.st,indices:r.indices,material:root+'/Looks/Ground_'+key,semantic:'terrain',collision:true})
        glbItems.push({name:`Hill ${key} ${v}`,points:pts,indices:r.indices,st:r.st,map:name})
      }
    }
    // Guardrails, posts, kerbs and walls: box projection.
    if(parts.hard){
      const P=worldPositions(parts.hard),idx=indexOf(parts.hard.geometry)
      const b=baker.bake([{mesh:parts.hard,P,idx}],{density:40,maxSize:2048,at:v+40})
      const name=`roadside_${tag(v)}`
      mats+=U.material(root+'/Looks','Roadside',{...await looks(name,b.canvas,{rough:.55,vary:.3,strength:2}),metallic:.35},1)
      const r=b.parts[0],pts=new Float32Array(r.src.length*3)
      r.src.forEach((o,i)=>pts.set(P.subarray(o*3,o*3+3),i*3))
      mesh('Roadside',{points:Z(pts),normals:U.toZup(vertexNormals(pts,r.indices)),st:r.st,indices:r.indices,material:root+'/Looks/Roadside',semantic:'guardrail',collision:true})
      glbItems.push({name:'Roadside '+v,points:pts,indices:r.indices,st:r.st,map:name,metal:.35})
    }
    // Signs: the game's sign atlas on the printed faces, galvanised hardware.
    if(parts.sign){
      const gg=parts.sign.geometry,P=worldPositions(parts.sign),idx=indexOf(gg),tone=copyAttr(gg.attributes.tone,3),uv=copyAttr(gg.attributes.uv,2)
      const plate=[],hw=[]
      for(let t=0;t<idx.length/3;t++)(tone[idx[t*3]*3+2]===0?plate:hw).push(t)
      mesh('Signs',{points:Z(P),normals:U.toZup(vertexNormals(P,idx)),st:uv,indices:idx,semantic:'sign',
        subsets:[{name:'Plate',faces:plate,material:root+'/Looks/SignFace'},{name:'Hardware',faces:hw,material:root+'/Looks/Hardware'}]})
      mats+=U.material(root+'/Looks','SignFace',{diffuse:{file:'../textures/signs.png'},roughness:.4},1)+
        U.material(root+'/Looks','Hardware',{diffuse:linear([.62,.63,.64]),roughness:.4,metallic:.8},1)
      glbItems.push({name:'Signs '+v,points:P,indices:idx,st:uv,map:'signs'})
    }
    const file=`chunks/c_${tag(v)}.usda`
    await write(file,U.header({defaultPrim:'C_'+tag(v),doc:`${title}: road chunk at ${v} m`})+
      `def Xform "C_${tag(v)}" (\n    kind = "component"\n)\n{\n${body}    def Scope "Looks"\n    {\n${mats}    }\n}\n`)
    chunkFiles.push([v,file])
  }
  const bakeStatic=async(name,mesh)=>{
    const [cat,semantic,opt]=category(name)
    const P=worldPositions(mesh)
    let idx=indexOf(mesh.geometry)
    if(/Lago \//.test(name)&&mesh.geometry.attributes.finish){
      // The lake basin: drop its camera-facing tree cards (kind > 10) and
      // the parts the hill strips cover along the exported road.
      const f=mesh.geometry.attributes.finish,keep=[]
      for(let t=0;t<idx.length;t+=3){
        let ok=true
        for(let j=0;j<3&&ok;j++){
          const i=idx[t+j]
          if(f.getW(i)*255>10.5)ok=false
          else{const n=corridor.near(P[i*3],P[i*3+2],470);if(n&&n.d>d0-100&&n.d<d1+100)ok=false}
        }
        if(ok)keep.push(idx[t],idx[t+1],idx[t+2])
      }
      if(!keep.length)return
      idx=Uint32Array.from(keep)
    }
    const big=Math.max(...['x','y','z'].map(k=>{let a=Infinity,b=-Infinity;for(let i='xyz'.indexOf(k);i<P.length;i+=3){a=Math.min(a,P[i]);b=Math.max(b,P[i])}return b-a}))
    let cx=0,cz=0;for(let i=0;i<P.length;i+=3){cx+=P[i];cz+=P[i+2]}
    const station=corridor.near(cx/(P.length/3),cz/(P.length/3),3000)?.d??(d0+d1)/2
    const b=baker.bake([{mesh,P,idx,top:semantic==='terrain'&&big>200}],{density:big>200?6:30,maxSize:2048,at:station})
    const id=`s${staticFiles.length}`,root='/'+id.toUpperCase()
    const r=b.parts[0],pts=new Float32Array(r.src.length*3)
    r.src.forEach((o,i)=>pts.set(P.subarray(o*3,o*3+3),i*3))
    const mat=await looks(id,b.canvas,opt)
    const file=`structures/${id}.usda`
    await write(file,U.header({defaultPrim:id.toUpperCase(),doc:`${title}: ${name}`})+
      `def Xform "${id.toUpperCase()}" (\n    kind = "component"\n)\n{\n    custom string empireAutumn:source = "${name.replace(/"/g,"'")}"\n`+
      U.mesh(U.ident(name).slice(-60),{points:Z(pts),normals:U.toZup(vertexNormals(pts,r.indices)),st:r.st,indices:r.indices,material:root+'/Looks/Surface',semantic,
        collision:semantic!=='terrain'||big<200?true:true},1)+
      `    def Scope "Looks"\n    {\n${U.material(root+'/Looks','Surface',mat,2)}    }\n}\n`)
    staticFiles.push([id.toUpperCase(),file,cat])
    glbItems.push({name,points:pts,indices:r.indices,st:r.st,map:id})
  }
  const signsAtlas=u.signs?.value?.image?imageCanvas(u.signs.value):null
  if(signsAtlas){
    await write('textures/signs.png',await encode(signsAtlas,'image/png'))
    if(glb)glbMaps.set('signs',{albedo:new Blob([await encode(signsAtlas,'image/png')],{type:'image/png'}),rough:.4})
  }
  for(let d=Math.max(0,d0-60);d<=Math.min(LENGTH,d1+60);d+=step){
    await show(d)
    g.scene.updateMatrixWorld(true)
    const pending=[]
    g.scene.traverse(o=>{
      const m=o.name.match(chunkName)
      if(m){
        const v=+m[1]
        if(v+80<d0-20||v>d1+20||chunks.has(v)||!visible(o))return
        let inStrips=false
        for(let p=o.parent;p;p=p.parent)if(/road strips/i.test(p.name))inStrips=true
        if(inStrips)return
        chunks.set(v,true);pending.push(()=>bakeChunk(v,o))
        return
      }
      if(!o.isMesh||o.isInstancedMesh||isCar(o)||statics.has(o.uuid)||!visible(o))return
      let hidden=false
      for(let p=o.parent;p;p=p.parent)if(p.name&&chunkName.test(p.name)||/road strips|crash|compartment|timing/i.test(p.name))hidden=true
      if(hidden||!o.geometry?.attributes?.position)return
      const gg=o.geometry
      if(!gg.boundingSphere)gg.computeBoundingSphere()
      const c=gg.boundingSphere.center.clone().applyMatrix4(o.matrixWorld)
      if(!inRange(c.x,c.z,Math.min(reach,260)+gg.boundingSphere.radius))return
      let name=o.name||'',p=o.parent
      while(p&&p!==g.scene){if(p.name)name=p.name+' / '+name;p=p.parent}
      statics.set(o.uuid,true);coverage.structures.live++
      if(skip.test(o.name)){coverage.structures.skipped.push(/crinale/i.test(name)?name+' (written as terrain.usda)':name);return}
      coverage.structures.exported++
      pending.push(()=>bakeStatic(name||'mesh',o))
    })
    g.scene.traverse(o=>{
      if(!o.isInstancedMesh||!o.count||!visible(o))return
      const key=o.name.replace(/ middle$/,'')
      if(skip.test(o.name)&&!/tree line/i.test(o.name)){
        // Effects (falling leaves, birds, crag depth passes): counted, not exported.
        if(isCar(o))return
        let ls=liveSeen.get(key);if(!ls)liveSeen.set(key,ls=new Set())
        const m=new T.Matrix4()
        for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,m);m.premultiply(o.matrixWorld)
          const x=m.elements[12],z=m.elements[14]
          if(inRange(x,z,reach))ls.add(Math.round(x*4)+','+Math.round(z*4))
        }
        coverage.instances[key]={live:ls.size,exported:0,skipped:true}
        return
      }
      if(/^Aquile \/ car\./.test(o.name)){
        // Gondola cabins: one species per livery, the nearest LOD as the
        // prototype; a cabin is the same whichever LOD batch drew it.
        const L=o.geometry.attributes.livery,H=o.geometry.attributes.hanger,m=new T.Matrix4()
        const near=/near$/.test(o.name)
        for(let i=0;i<o.count;i++){
          const col=[L.getX(i),L.getY(i),L.getZ(i)],hang=[H.getX(i),H.getY(i),H.getZ(i),H.getW(i)]
          const k='Gondola cabin '+col.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('')
          let sp=species.get(k)
          if(!sp)species.set(k,sp={name:k,mesh:o,near,livery:col,hanger:hang,seen:new Set(),mats:[],colors:[],codes:[],extra:[]})
          else if(near&&!sp.near)Object.assign(sp,{mesh:o,near,livery:col,hanger:hang})
          if(cabinSeen.has(hang[3]))continue
          o.getMatrixAt(i,m);m.premultiply(o.matrixWorld)
          if(!inRange(m.elements[12],m.elements[14],reach))continue
          cabinSeen.add(hang[3])
          sp.mats.push(m.clone());sp.codes.push(0);sp.extra.push([0,0,0,1]);sp.colors.push(1,1,1)
        }
        return
      }
      let sp=species.get(key)
      if(!sp)species.set(key,sp={name:key,mesh:o,seen:new Set(),mats:[],colors:[],codes:[],extra:[]})
      const m=new T.Matrix4(),w=new T.Matrix4()
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m)
        const e=m.elements
        // The fourth row carries shader data: [2].w is the autumn code,
        // [1].w the poster tile.
        let code=e[11];if(code>.5)code-=1
        const extra=[e[3],e[7],e[11],e[15]]
        e[3]=e[7]=e[11]=0;e[15]=1
        w.multiplyMatrices(o.matrixWorld,m)
        const x=w.elements[12],y=w.elements[13],z=w.elements[14]
        const k=Math.round(x*4)+','+Math.round(z*4)
        if(sp.seen.has(k)||!inRange(x,z,reach))continue
        sp.seen.add(k)
        sp.mats.push(w.clone());sp.codes.push(code);sp.extra.push(extra)
        const col=new T.Color(1,1,1)
        if(o.instanceColor)o.getColorAt(i,col)
        sp.colors.push(col.r,col.g,col.b)
      }
    })
    for(const job of pending)await job()
    log(`  ${d} m: ${chunks.size} chunks, ${staticFiles.length} structures, ${[...species.values()].reduce((a,b)=>a+b.mats.length,0)} instances`)
  }

  // ------------------------------------------------------ distant terrain
  await show((d0+d1)/2)
  let far='',farMat=''
  const crinale=g.scene.children.find(o=>o.name.startsWith('Crinale'))
  if(crinale){
    const gg=crinale.geometry,sv=copyAttr(gg.attributes.survey,1),P=worldPositions(crinale)
    const I=indexOf(gg),keep=[]
    for(let t=0;t<I.length;t+=3){
      // The hill strips own the ground along the exported road; the game
      // buries the ridge there too.
      const ok=[0,1,2].every(j=>{const i=I[t+j];return sv[i]>d0-3000&&sv[i]<d1+3000&&(sv[i]<d0-60||sv[i]>d1+60)})
      if(ok)keep.push(I[t],I[t+1],I[t+2])
    }
    if(keep.length){
      const b=baker.bake([{mesh:crinale,P,idx:Uint32Array.from(keep),top:true}],{density:1,maxSize:4096,at:-1e6})
      const r=b.parts[0],pts=new Float32Array(r.src.length*3)
      r.src.forEach((o,i)=>{pts.set(P.subarray(o*3,o*3+3),i*3);pts[i*3+1]-=.528})
      farMat=U.material('/Terrain/Looks','Highland',top(await looks('distant',b.canvas,{rough:.95,vary:.1,strength:1.5})),2)
      far=U.mesh('DistantTerrain',{points:Z(pts),normals:U.toZup(vertexNormals(pts,r.indices)),st:r.st,indices:r.indices,material:'/Terrain/Looks/Highland',semantic:'terrain',collision:true},2)
      glbItems.push({name:'Distant terrain',points:pts,indices:r.indices,st:r.st,map:'distant'})
    }
  }
  await write('terrain.usda',U.header({defaultPrim:'Terrain',doc:title+' / distant ridges'})+
    U.xform('Terrain',far+U.scope('Looks',farMat,1),0,{kind:'component'}))

  // ---------------------------------------------------------- vegetation
  let veg='',vegLooks='',library=''
  const C=new T.Matrix4().makeRotationX(Math.PI/2),Ci=C.clone().invert()
  const pos=new T.Vector3(),q=new T.Quaternion(),sc=new T.Vector3()
  const botany=u.botany?.value?.image?u.botany.value:null
  const treeline=u.treeline?.value?.image?u.treeline.value:null
  const leafAtlas=new Map(),cardAtlas=new Map(),posterAtlas=new Map()
  const vegMaps={}
  const addMap=async(name,cn,type='image/png')=>{
    const data=await encode(cn,type,.9)
    await write(`textures/${name}`,data);vegMaps[name]=new Blob([data],{type})
  }
  if(u.bark?.value?.image){
    for(const birch of [false,true]){
      const m=barkMaps(u.bark.value,birch,snow),k=birch?'bark_birch':'bark'
      await addMap(k+'_a.jpg',m.albedo,'image/jpeg');await addMap(k+'_n.jpg',m.normal,'image/jpeg')
    }
  }
  // 3D trees near the road; posters elsewhere skip spots taken by a 3D tree.
  const treeSpots=new Set()
  for(const sp of species.values())if(treeName.test(sp.name))for(const w of sp.mats)treeSpots.add(Math.round(w.elements[12]/4)+','+Math.round(w.elements[14]/4))
  const plans=[]
  for(const sp of species.values()){
    if(!sp.mats.length)continue
    const id=U.ident(sp.name),gg=sp.mesh.geometry
    const uv=copyAttr(gg.attributes.uv,2),info=copyAttr(gg.attributes.info,4),idx=indexOf(gg)
    const plan={sp,id,uv,info,idx,semantic:rockName.test(sp.name)?'rock':sp.livery?'gondola':'vegetation',groups:new Map(),colors:[]}
    const vc=i=>[0,1,2].map(j=>Math.min(1.3,sp.colors[i*3+j]))
    if(/tree line/i.test(sp.name)&&treeline){
      plan.kind='poster'
      sp.mats.forEach((w,i)=>{
        const x=w.elements[12],z=w.elements[14]
        let taken=false
        for(let a=-1;a<=1&&!taken;a++)for(let b=-1;b<=1;b++)if(treeSpots.has((Math.round(x/4)+a)+','+(Math.round(z/4)+b))){taken=true;break}
        if(taken)return
        // Near the road the game shows real trees and fades the posters
        // out; a flat card at 5-40 m reads as black and white facets.
        const nr=corridor.near(x,z,50);if(nr&&nr.dist<45)return
        const tile=Math.round(sp.extra[i][1]),[key,tint]=autumnBucket(sp.codes[i],snow)
        if(!posterAtlas.has(key))posterAtlas.set(key,tint)
        const gk=key+'_t'+tile
        if(!plan.groups.has(gk))plan.groups.set(gk,[])
        plan.groups.get(gk).push(i)
      })
      plans.push(plan);continue
    }
    if(treeName.test(sp.name)&&info&&uv&&botany&&u.bark?.value?.image){
      plan.kind='tree';plan.birch=/birch/i.test(sp.name)
      plan.bark=[];plan.leaf=[]
      for(let t=0;t<idx.length/3;t++)(info[idx[t*3]*4]<1.5?plan.bark:plan.leaf).push(t)
      sp.mats.forEach((w,i)=>{
        const [key,tint]=autumnBucket(sp.codes[i],snow)
        if(!leafAtlas.has(key))leafAtlas.set(key,tint)
        if(!plan.groups.has(key))plan.groups.set(key,[])
        plan.groups.get(key).push(i)
        const c=tint?tint.map(v=>v*.62):[.09,.13,.05]
        plan.colors.push(...c.map((v,j)=>v*vc(i)[j]))
      })
    }else if(sp.name in groundTint&&uv&&botany){
      if(snow&&!/litter/i.test(sp.name)&&!/fern/i.test(sp.name)){}
      plan.kind='card'
      const t=groundTint[sp.name]
      cardAtlas.set(id,t)
      plan.groups.set(id,sp.mats.map((_,i)=>i))
      const c=t?t.slice(0,3).map(v=>v*.5):[.3,.16,.07]
      sp.mats.forEach((_,i)=>plan.colors.push(...c.map((v,j)=>v*vc(i)[j])))
    }else{
      plan.kind='baked'
      plan.groups.set(id,sp.mats.map((_,i)=>i))
      sp.mats.forEach((_,i)=>plan.colors.push(...vc(i)))
    }
    plans.push(plan)
  }
  for(const [key,tint] of leafAtlas){
    await addMap(`leaves_${key}.png`,key==='bare'?bareAtlas(botany):tintedAtlas(botany,tint))
    vegLooks+=U.material('/Vegetation/Looks','Leaves_'+key,{diffuse:{file:`./textures/leaves_${key}.png`},cutout:key==='bare'?.62:.42,roughness:.6},2)
  }
  if(!leafAtlas.has('evergreen')&&botany){
    await addMap('leaves_evergreen.png',tintedAtlas(botany,null))
    vegLooks+=U.material('/Vegetation/Looks','Leaves_evergreen',{diffuse:{file:'./textures/leaves_evergreen.png'},cutout:.42,roughness:.6},2)
  }
  for(const [key,tint] of posterAtlas){
    await addMap(`posters_${key}.png`,tintedAtlas(treeline,tint,{size:2048}))
    vegLooks+=U.material('/Vegetation/Looks','Posters_'+key,{diffuse:{file:`./textures/posters_${key}.png`},cutout:key==='bare'?.6:.45,roughness:.7},2)
  }
  for(const [id,t] of cardAtlas){
    const cn=tintedAtlas(botany,t&&t.slice(0,3),{norm:t?.[3],mask:false})
    if(snow){
      // Winter: dead brown stems (desaturate + darken), then a light dusting.
      const c=cn.getContext('2d');c.globalCompositeOperation='source-atop'
      c.filter='saturate(.3) brightness(.95) sepia(.4)';c.drawImage(cn,0,0);c.filter='none'
      c.fillStyle='rgba(225,228,236,.22)';c.fillRect(0,0,cn.width,cn.height)
    }
    await addMap(`cards_${id}.png`,cn)
    vegLooks+=U.material('/Vegetation/Looks','Cards_'+id,{diffuse:{file:`./textures/cards_${id}.png`},cutout:.42,roughness:.7},2)
  }
  // Rocks and other solid plants: bake one prototype with its live shader.
  for(const plan of plans)if(plan.kind==='baked'){
    const {sp}=plan,gg=sp.mesh.geometry
    const im=new T.InstancedMesh(gg,sp.mesh.material,1)
    // Prototype: the instance nearest the streamed position, so shaders
    // that sample the local soil map (riva-roots.js) find their ground.
    const here=roadPoint(shownAt)
    let i0=0,best=Infinity
    sp.mats.forEach((m,i)=>{const e=m.elements,q=(e[12]-here.x)**2+(e[14]-here.z)**2;if(q<best){best=q;i0=i}})
    const w=sp.mats[i0].elements,M=new T.Matrix4().makeTranslation(w[12],w[13],w[14])
    // The fourth row is shader data (fade range, phase, tints): keep it, as
    // the game draws it, or newer plants collapse to their root.
    const ex=sp.extra[i0];M.elements[3]=ex[0];M.elements[7]=ex[1];M.elements[11]=ex[2];M.elements[15]=ex[3]??1
    im.setMatrixAt(0,M);im.instanceMatrix.needsUpdate=true
    if(sp.livery){
      // Slot 0 of the shared cabin attributes carries this livery and rig.
      gg.attributes.livery.setXYZ(0,...sp.livery);gg.attributes.livery.needsUpdate=true
      gg.attributes.hanger.setXYZW(0,...sp.hanger);gg.attributes.hanger.needsUpdate=true
    }
    if(sp.mesh.instanceColor)im.setColorAt(0,new T.Color(1,1,1))
    const P=copyAttr(gg.attributes.position,3);for(let i=0;i<P.length;i+=3){P[i]+=w[12];P[i+1]+=w[13];P[i+2]+=w[14]}
    let b
    try{b=baker.bake([{mesh:im,P,idx:plan.idx}],{density:96,maxSize:1024,at:corridor.near(w[12],w[14],3000)?.d??(d0+d1)/2,eye:new T.Vector3(w[12],w[13],w[14])})}catch(e){log('  bake failed '+sp.name+': '+e.message)}
    im.dispose?.()
    if(b&&baker.stats.empty>=baker.stats.n*.995){
      // The live shader draws nothing of it: in snow, leafy shoots and low
      // undergrowth are gone or buried (sprigs.js, sottobosco.js). Drop it.
      log('  empty bake '+sp.name+(snow?' (buried or leafless in snow: dropped)':''))
      if(snow){plan.kind='buried';plan.groups.clear();coverage.instances[sp.name]={live:sp.mats.length,exported:0,kind:'buried or leafless in snow'};continue}
      b=null
    }
    if(!b){plan.kind='plain';continue}
    const r=b.parts[0]
    plan.baked={src:r.src,st:r.st,indices:Uint32Array.from(r.indices)}
    const opt=plan.semantic==='rock'?{rough:.85,vary:.25,strength:2}:{rough:.85,vary:.15,strength:2}
    if(plan.semantic==='rock'&&!snow){
      // The game lights rock with a warm bounce the neutral bake leaves out;
      // under a blue dome alone it reads cold. Warm the albedo slightly.
      const c=b.canvas.getContext('2d',{willReadFrequently:true}),im2=c.getImageData(0,0,b.canvas.width,b.canvas.height),a=im2.data
      // The crag shaders also lift faces by their own ambient term; the
      // neutral bake comes out about a third darker than the game.
      for(let i=0;i<a.length;i+=4){const L=(a[i]+a[i+1]+a[i+2])/3;a[i]=Math.min(255,(a[i]*.75+L*.25)*1.45);a[i+1]=Math.min(255,(a[i+1]*.75+L*.25)*1.36);a[i+2]=Math.min(255,(a[i+2]*.75+L*.25)*1.24)}
      c.putImageData(im2,0,0)
    }
    const mat=await looks('veg_'+plan.id,b.canvas,opt)
    vegLooks+=U.material('/Vegetation/Looks','Baked_'+plan.id,top(mat),2)
  }
  for(const plan of plans){
    const {sp,id,uv,idx}=plan,gg=sp.mesh.geometry
    const keys=[...plan.groups.keys()]
    if(!keys.length)continue
    let protos=''
    const P=[],O=[],S=[],I=[],cols=[]
    if(plan.kind==='poster'){
      // Crossed cards, 1 m wide and 1 m tall, base at the origin; the
      // instance scale carries the poster's width and height.
      for(const key of keys){
        const [bucket,t]=key.split('_t'),tile=+t
        const gx=tile%4,gy=4-Math.floor(tile*.25)
        const cu=x=>(gx+x*.987+.0065)*.25,cv=y=>(gy+y*.987+.0065)*.2
        const pts=[-.5,0,0,.5,0,0,.5,0,1,-.5,0,1,0,-.5,0,0,.5,0,0,.5,1,0,-.5,1]
        const st=[cu(0),cv(0),cu(1),cv(0),cu(1),cv(1),cu(0),cv(1),cu(0),cv(0),cu(1),cv(0),cu(1),cv(1),cu(0),cv(1)]
        protos+=U.mesh(`${id}_${key}`,{points:pts,st,indices:[0,1,2,0,2,3,4,5,6,4,6,7],material:'/Vegetation/Looks/Posters_'+bucket},4)
      }
      keys.forEach((key,k)=>{
        for(const i of plan.groups.get(key)){
          const e=sp.mats[i].elements,ex=sp.extra[i]
          const width=Math.hypot(e[0],e[1],e[2]),height=Math.hypot(e[4],e[5],e[6]),drop=.84*Math.hypot(e[8],e[9],e[10])
          const yaw=((e[12]*12.9898+e[14]*78.233)%6.283)
          P.push(e[12]-origin[0],-(e[14]-origin[2]),e[13]-drop-origin[1])
          O.push(Math.cos(yaw/2),0,0,Math.sin(yaw/2));S.push(width,width,height);I.push(k)
          cols.push(...(autumnBucket(sp.codes[i],snow)[1]??[.1,.14,.07]).map(v=>v*.6))
          void ex
        }
      })
      coverage.instances[sp.name]={live:sp.mats.length,exported:I.length,kind:'poster',note:'posters under a 3D tree are dropped'}
      veg+=U.instancer('Far trees',{prototypes:protos,protoNames:keys.map(k=>id+'_'+k),protoIndices:I,positions:P,orientations:O,scales:S,colors:cols,semantic:'vegetation'},1)
      plan.glb={keys}
      continue
    }
    const pts=U.toZup(copyAttr(gg.attributes.position,3))
    let nrm=gg.attributes.normal?U.toZup(copyAttr(gg.attributes.normal,3)):null
    if(nrm&&plan.semantic==='rock'){
      // Low-poly rocks carry per-face normals; the game hides the facets
      // with detail shading. Weld by position for smooth vertex normals,
      // or sun-facing and averted faces read as white and black slabs.
      const acc=new Map(),key=i=>pts.slice(i*3,i*3+3).map(v=>Math.round(v*500)).join(',')
      for(let i=0;i<nrm.length/3;i++){const k=key(i),a=acc.get(k)??[0,0,0];a[0]+=nrm[i*3];a[1]+=nrm[i*3+1];a[2]+=nrm[i*3+2];acc.set(k,a)}
      nrm=nrm.slice()
      for(let i=0;i<nrm.length/3;i++){const a=acc.get(key(i)),l=Math.hypot(...a)||1;nrm[i*3]=a[0]/l;nrm[i*3+1]=a[1]/l;nrm[i*3+2]=a[2]/l}
    }
    if(plan.kind==='tree'){
      library+=U.mesh(id,{points:pts,normals:nrm,st:uv,indices:idx,subsets:[
        {name:'Bark',faces:plan.bark,material:`/Vegetation/Looks/${plan.birch?'BirchBark':'Bark'}`},
        {name:'Leaves',faces:plan.leaf,material:'/Vegetation/Looks/Leaves_evergreen'}]},2)
      for(const key of keys)protos+=`                def "${id}_${key}" (\n                    prepend references = </Vegetation/Library/${id}>\n                )\n                {\n`+
        `                    over "Leaves"\n                    {\n                        rel material:binding = </Vegetation/Looks/Leaves_${key}>\n                    }\n                }\n`
    }else if(plan.kind==='card')protos=U.mesh(id+'_'+keys[0],{points:pts,normals:nrm,st:uv,indices:idx,material:'/Vegetation/Looks/Cards_'+id},4)
    else if(plan.kind==='baked'){
      const bk=plan.baked,p2=new Float32Array(bk.src.length*3),n2=nrm?new Float32Array(bk.src.length*3):null
      bk.src.forEach((o,i)=>{p2.set(pts.subarray(o*3,o*3+3),i*3);if(n2)n2.set(nrm.subarray(o*3,o*3+3),i*3)})
      protos=U.mesh(id+'_'+keys[0],{points:p2,normals:n2,st:bk.st,indices:bk.indices,material:'/Vegetation/Looks/Baked_'+id,collision:plan.semantic==='rock'},4)
    }else protos=U.mesh(id+'_'+keys[0],{points:pts,normals:nrm,colors:[.3,.28,.25],indices:idx,material:'/Vegetation/Looks/Tinted'},4)
    keys.forEach((key,k)=>{
      for(const i of plan.groups.get(key)){
        const m=new T.Matrix4().multiplyMatrices(C,sp.mats[i]).multiply(Ci)
        m.decompose(pos,q,sc)
        P.push(pos.x-origin[0],pos.y+origin[2],pos.z-origin[1]);O.push(q.w,q.x,q.y,q.z);S.push(sc.x,sc.y,sc.z);I.push(k)
        cols.push(...plan.colors.slice(i*3,i*3+3))
      }
    })
    coverage.instances[sp.name]={live:sp.mats.length,exported:I.length,kind:plan.kind}
    veg+=U.instancer(sp.name,{prototypes:protos,protoNames:keys.map(k=>id+'_'+k),protoIndices:I,
      positions:P,orientations:O,scales:S,colors:cols,semantic:plan.semantic},1)
  }
  if(vegMaps['bark_a.jpg'])vegLooks+=
    U.material('/Vegetation/Looks','Bark',{diffuse:{file:'./textures/bark_a.jpg'},normal:'./textures/bark_n.jpg',roughness:.9},2)+
    U.material('/Vegetation/Looks','BirchBark',{diffuse:{file:'./textures/bark_birch_a.jpg'},normal:'./textures/bark_birch_n.jpg',roughness:.8},2)
  vegLooks+=U.material('/Vegetation/Looks','Tinted',{diffuse:'displayColor',roughness:.85},2)
  await write('vegetation.usda',U.header({defaultPrim:'Vegetation',doc:title+' / instanced vegetation and rocks'})+
    U.xform('Vegetation',veg+`    class "Library"\n    {\n${library}    }\n`+U.scope('Looks',vegLooks,1),0,{kind:'component'}))

  // ------------------------------------------------- lane markings, water
  let marks=''
  {
    const lines=[['CentreLine_L',-.115,.112,'Yellow'],['CentreLine_R',.115,.112,'Yellow'],['EdgeLine_L',-3.937,.116,'White'],['EdgeLine_R',3.937,.116,'White']]
    const p=new T.Vector3()
    for(const [name,x,w,col] of lines){
      const pts=[],idx=[];let n=0
      for(let d=d0;d<=d1+.01;d+=2){
        for(const s of [-1,1]){roadPoint(d,x+s*w/2,.004,p);pts.push(p.x,p.y,p.z)}
        if(n)idx.push(2*n-2,2*n-1,2*n,2*n,2*n-1,2*n+1)
        n++
      }
      marks+=U.mesh(name,{points:Z(Float32Array.from(pts)),indices:Uint32Array.from(idx),material:'/Markings/Looks/'+col+'Paint',semantic:'lane_marking'},1)
    }
  }
  await write('markings.usda',U.header({defaultPrim:'Markings',doc:title+' / lane markings (4 mm proud, retroreflective paint)'})+
    U.xform('Markings',marks+U.scope('Looks',
      U.material('/Markings/Looks','YellowPaint',{diffuse:linear(snow?[.75,.62,.3]:[.84,.65,.21]),roughness:.45*wet+.1},2)+
      U.material('/Markings/Looks','WhitePaint',{diffuse:linear([.85,.84,.8]),roughness:.45*wet+.1},2),1),0,{kind:'component'}))
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
  for(let d=d0;d<=d1;d+=20){const p=roadPoint(d);minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z)}
  const padW=1500,waterY=u.waterLevel?.value??0
  const wp=Float32Array.from([minX-padW,waterY,minZ-padW,maxX+padW,waterY,minZ-padW,maxX+padW,waterY,maxZ+padW,minX-padW,waterY,maxZ+padW])
  await write('water.usda',U.header({defaultPrim:'Water',doc:title+' / lake surface'})+
    U.xform('Water',U.mesh('LakeSurface',{points:Z(wp),indices:Uint32Array.from([0,2,1,0,3,2]),material:'/Water/Looks/Lake',semantic:'water'},1)+
      U.scope('Looks',U.material('/Water/Looks','Lake',{diffuse:snow?linear([.55,.6,.66]):linear([.05,.1,.12]),roughness:snow?.35:.03,opacity:snow?1:.88},2),1),0,{kind:'component'}))

  // ---------------------------------------------------------- route + stage
  const route={units:'metres',upAxis:'Z',originGame:origin,season:season.key,sky,
    note:'USD point = (x - ox, -(z - oz), y - oy) from game coordinates (Y-up). d is distance along the centreline. heading is the game yaw; USD yaw about +Z = -heading.',
    range:[d0,d1],width:{pavement:2*PAVE,rails:2*RAIL,lanes:2,laneWidth:3.6},
    sprints:sprints.filter(c=>c.finish>d0&&c.start<d1).map(c=>({...c,startPoint:[...Z(roadPoint(c.start).toArray())],finishPoint:[...Z(roadPoint(c.finish).toArray())]})),
    sections:sections.map(x=>({name:x.name,label:x.label,start:x.start})),
    tunnels:tunnels.filter(([a,b])=>b>d0&&a<d1),bridges:bridges.filter(([a,b])=>b>d0&&a<d1),towns:towns.filter(([a,b])=>b>d0&&a<d1),
    lookouts:lookouts.filter(l=>l.d>=d0&&l.d<=d1),centreline:[]}
  const curvePts=[],dir=new T.Vector3()
  for(let d=d0;d<=d1+.01;d+=2){
    const p=[...Z(roadPoint(d).toArray())]
    const a=roadPoint(d+.5),b=roadPoint(Math.max(0,d-.5));dir.subVectors(a,b).normalize()
    route.centreline.push({d:+d.toFixed(1),p:p.map(v=>+v.toFixed(3)),forward:[dir.x,-dir.z,dir.y].map(v=>+v.toFixed(4)),
      heading:+heading(d).toFixed(5),bank:+bank(d).toFixed(5),curvature:+curve(d).toFixed(6)})
    curvePts.push(...p)
  }
  const sun=u.sun.value,key=u.keyLight.value,bounce=u.bounce?.value
  const sd=new T.Vector3(sun.x,-sun.z,sun.y).normalize()
  const mist=u.mist?.value
  for(const sp of species.values())coverage.instances[sp.name]??={live:sp.mats.length,exported:0,kind:'dropped'}
  {
    const v=Object.values(coverage.instances).filter(x=>!x.skipped)
    coverage.total={live:v.reduce((a,b)=>a+b.live,0),exported:v.reduce((a,b)=>a+b.exported,0)}
    log(`  coverage: ${coverage.total.exported}/${coverage.total.live} instances, ${coverage.structures.exported}/${coverage.structures.live} structures`+
      Object.entries(coverage.instances).filter(([,x])=>!x.skipped&&x.exported<x.live*.5&&x.kind!=='poster'&&!/^buried/.test(x.kind)).map(([k,x])=>`; LOW ${k} ${x.exported}/${x.live}`).join(''))
  }
  route.coverage=coverage
  route.lighting={sun:[sd.x,sd.y,sd.z],sunColour:[key.x,key.y,key.z],bounce:bounce?[bounce.x??bounce.r,bounce.y??bounce.g,bounce.z??bounce.b]:null,
    mist:mist?[mist.x??mist.r,mist.y??mist.g,mist.z??mist.b]:null,haze:.00082+(u.forest?.value??0)*.00197+(u.rainCloud?.value??0)*.00581}
  await write('route.json',JSON.stringify(route))
  // DistantLight shines along its -Z axis. Aim it from the sun (Z-up).
  // USD rotateXYZ applies X first, i.e. three's 'ZYX' order.
  const aim=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),sd)
  const e=new T.Euler().setFromQuaternion(aim,'ZYX')
  const deg=r=>r*180/Math.PI
  const peak=Math.max(key.x,key.y,key.z)
  const lights=`    def Scope "Lights"
    {
        def DistantLight "Sun" (
            prepend apiSchemas = ["ShadowAPI"]
        )
        {
            float inputs:angle = 0.53
            color3f inputs:color = (${[key.x,key.y,key.z].map(v=>(v/peak).toFixed(4)).join(', ')})
            float inputs:intensity = ${rain?900:snow?2200:3000}
            float3 xformOp:rotateXYZ = (${[e.x,e.y,e.z].map(v=>deg(v).toFixed(3)).join(', ')})
            uniform token[] xformOpOrder = ["xformOp:rotateXYZ"]
        }
        def DomeLight "Sky"
        {
            float inputs:intensity = 1000
            asset inputs:texture:file = @./textures/sky.hdr@
            token inputs:texture:format = "latlong"
            uniform token poleAxis = "Z"
        }
    }
`
  const ref=(n,f)=>`    def Xform "${n}" (\n        prepend references = @./${f}@\n    )\n    {\n    }\n`
  const load=(n,f)=>`        def Xform "${n}" (\n            prepend payload = @./${f}@\n        )\n        {\n        }\n`
  const stage=U.header({defaultPrim:'World',doc:`${title} (${season.label}, ${sky}). Exported from EMPIRE AUTUMN (MIT, adapted from Strada by Leonxlnx). Range ${d0}-${d1} m along the route.`,
    extra:`\n    customLayerData = {\n        string empireAutumn:range = "${d0}-${d1}"\n        string empireAutumn:season = "${season.key}"\n        string empireAutumn:sky = "${sky}"\n        double3 empireAutumn:gameOrigin = (${origin.map(v=>v.toFixed(3)).join(', ')})\n    }`})+
`def Xform "World" (
    kind = "assembly"
)
{
    def Scope "Chunks"
    {
${chunkFiles.sort((a,b)=>a[0]-b[0]).map(([v,f])=>load('C_'+tag(v),f)).join('')}    }
    def Scope "Structures"
    {
${staticFiles.map(([id,f])=>load(id,f)).join('')}    }
${ref('Terrain','terrain.usda')}${ref('Markings','markings.usda')}${ref('Water','water.usda')}    def Xform "Vegetation" (
        prepend payload = @./vegetation.usda@
    )
    {
    }
    def BasisCurves "RouteCentreline" (
        prepend apiSchemas = ["SemanticsAPI:Semantics"]
    )
    {
        uniform token type = "linear"
        int[] curveVertexCounts = [${curvePts.length/3}]
        point3f[] points = ${U.arr(curvePts,3)}
        float[] widths = [0.2] (
            interpolation = "constant"
        )
        color3f[] primvars:displayColor = [(1, 0.55, 0.1)]
        string semantic:Semantics:params:semanticType = "class"
        string semantic:Semantics:params:semanticData = "route"
        uniform token visibility = "invisible"
    }
${lights}
    def PhysicsScene "PhysicsScene"
    {
        vector3f physics:gravityDirection = (0, 0, -1)
        float physics:gravityMagnitude = 9.81
    }
}
`
  await write(`${slug}.usda`,stage)

  // ---------------------------------------------------------- glTF
  if(glb){
    log('  glb')
    const scene=new T.Scene()
    const tex=async(blob,size=1024,repeat=false)=>{
      const bmp=await createImageBitmap(blob)
      const k=Math.min(1,size/Math.max(bmp.width,bmp.height))
      const [cn,c]=canvas(Math.max(4,Math.round(bmp.width*k)),Math.max(4,Math.round(bmp.height*k)))
      c.drawImage(bmp,0,0,cn.width,cn.height);bmp.close()
      const t=new T.CanvasTexture(cn);t.colorSpace=T.SRGBColorSpace;t.userData.mimeType=blob.type
      if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
      return t
    }
    const mats=new Map()
    const matFor=async(key,metal=0)=>{
      if(mats.has(key))return mats.get(key)
      const m=glbMaps.get(key)
      const mat=new T.MeshStandardMaterial({name:key,map:m?await tex(m.albedo,key.startsWith('road')?2048:1024):null,roughness:m?.rough??.8,metalness:metal,side:T.DoubleSide})
      mats.set(key,mat);return mat
    }
    const shift=new T.Matrix4().makeTranslation(-origin[0],-origin[1],-origin[2])
    for(const it of glbItems){
      const geo=new T.BufferGeometry()
      const p=Float32Array.from(it.points);for(let i=0;i<p.length;i+=3){p[i]-=origin[0];p[i+1]-=origin[1];p[i+2]-=origin[2]}
      geo.setAttribute('position',new T.BufferAttribute(p,3))
      geo.setAttribute('uv',new T.BufferAttribute(Float32Array.from(it.st),2))
      geo.setIndex(new T.BufferAttribute(Uint32Array.from(it.indices),1))
      geo.computeVertexNormals()
      const mesh=new T.Mesh(geo,await matFor(it.map,it.metal||0));mesh.name=it.name;scene.add(mesh)
    }
    {
      const geo=new T.PlaneGeometry(maxX-minX+2*padW,maxZ-minZ+2*padW).rotateX(-Math.PI/2)
      const w=new T.Mesh(geo,new T.MeshStandardMaterial({name:'Lake',color:snow?0x9aa4ae:0x0d1c22,roughness:snow?.35:.04,metalness:0}))
      w.position.set((minX+maxX)/2-origin[0],waterY-origin[1],(minZ+maxZ)/2-origin[2]);w.name='Lake';scene.add(w)
    }
    const vt=async(name,size=1024,repeat=true)=>vegMaps[name]?tex(vegMaps[name],size,repeat):null
    const barks=vegMaps['bark_a.jpg']?await Promise.all(['bark','bark_birch'].map(async k=>new T.MeshStandardMaterial({name:k,map:await vt(k+'_a.jpg'),roughness:.9}))):null
    const leafMats=new Map()
    for(const key of leafAtlas.keys())leafMats.set(key,new T.MeshStandardMaterial({name:'Leaves '+key,map:await vt(`leaves_${key}.png`,1024,false),alphaTest:key==='bare'?.62:.42,side:T.DoubleSide,roughness:.6}))
    for(const plan of plans){
      const {sp,idx}=plan,gg=sp.mesh.geometry
      if(plan.kind==='poster'){
        for(const key of plan.glb?.keys??[]){
          const [bucket,t]=key.split('_t'),tile=+t,gx=tile%4,gy=4-Math.floor(tile*.25)
          const cu=x=>(gx+x*.987+.0065)*.25,cv=y=>(gy+y*.987+.0065)*.2
          const geo=new T.BufferGeometry()
          geo.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0,0,0,-.5,0,0,.5,0,1,.5,0,1,-.5],3))
          geo.setAttribute('uv',new T.Float32BufferAttribute([cu(0),cv(0),cu(1),cv(0),cu(1),cv(1),cu(0),cv(1),cu(0),cv(0),cu(1),cv(0),cu(1),cv(1),cu(0),cv(1)],2))
          geo.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);geo.computeVertexNormals()
          if(!mats.has('poster_'+bucket))mats.set('poster_'+bucket,new T.MeshStandardMaterial({name:'Posters '+bucket,map:await vt(`posters_${bucket}.png`,2048,false),alphaTest:.45,side:T.DoubleSide,roughness:.7}))
          const list=plan.groups.get(key),im=new T.InstancedMesh(geo,mats.get('poster_'+bucket),list.length)
          list.forEach((i,k)=>{
            const e=sp.mats[i].elements
            const width=Math.hypot(e[0],e[1],e[2]),height=Math.hypot(e[4],e[5],e[6]),drop=.84*Math.hypot(e[8],e[9],e[10])
            const yaw=((e[12]*12.9898+e[14]*78.233)%6.283)
            im.setMatrixAt(k,new T.Matrix4().compose(new T.Vector3(e[12]-origin[0],e[13]-drop-origin[1],e[14]-origin[2]),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),new T.Vector3(width,height,width)))
          })
          im.name='Far trees '+key;scene.add(im)
        }
        continue
      }
      const geo=new T.BufferGeometry()
      let material
      if(plan.kind==='baked'){
        const bk=plan.baked,P0=copyAttr(gg.attributes.position,3),p2=new Float32Array(bk.src.length*3)
        bk.src.forEach((o,i)=>p2.set(P0.subarray(o*3,o*3+3),i*3))
        geo.setAttribute('position',new T.BufferAttribute(p2,3));geo.setAttribute('uv',new T.BufferAttribute(Float32Array.from(bk.st),2))
        geo.setIndex(new T.BufferAttribute(bk.indices,1));geo.computeVertexNormals()
        if(plan.semantic==='rock'){
          // Same welded normals as the USD prototype.
          const n=geo.attributes.normal.array,acc=new Map(),key=i=>Math.round(p2[i*3]*500)+','+Math.round(p2[i*3+1]*500)+','+Math.round(p2[i*3+2]*500)
          for(let i=0;i<n.length/3;i++){const k=key(i),a=acc.get(k)??[0,0,0];a[0]+=n[i*3];a[1]+=n[i*3+1];a[2]+=n[i*3+2];acc.set(k,a)}
          for(let i=0;i<n.length/3;i++){const a=acc.get(key(i)),l=Math.hypot(...a)||1;n[i*3]=a[0]/l;n[i*3+1]=a[1]/l;n[i*3+2]=a[2]/l}
        }
        material=await matFor('veg_'+plan.id)
      }else{
        geo.setAttribute('position',new T.BufferAttribute(copyAttr(gg.attributes.position,3),3))
        if(gg.attributes.normal)geo.setAttribute('normal',new T.BufferAttribute(copyAttr(gg.attributes.normal,3),3))
        if(plan.uv)geo.setAttribute('uv',new T.BufferAttribute(plan.uv,2))
        if(plan.kind==='tree'){
          const tri=f=>f.flatMap(t=>[idx[t*3],idx[t*3+1],idx[t*3+2]])
          const b=tri(plan.bark),l=tri(plan.leaf)
          geo.setIndex([...b,...l]);geo.addGroup(0,b.length,0);geo.addGroup(b.length,l.length,1)
        }else geo.setIndex(new T.BufferAttribute(idx,1))
        if(!gg.attributes.normal)geo.computeVertexNormals()
        if(plan.kind==='card'){
          if(!mats.has('card_'+plan.id))mats.set('card_'+plan.id,new T.MeshStandardMaterial({name:'Cards '+plan.id,map:await vt(`cards_${plan.id}.png`,1024,false),alphaTest:.42,side:T.DoubleSide,roughness:.7}))
          material=mats.get('card_'+plan.id)
        }else if(plan.kind!=='tree')material=new T.MeshStandardMaterial({name:'Tinted '+plan.id,color:0x5a554e,roughness:.85})
      }
      for(const [key,list] of plan.groups){
        const m=plan.kind==='tree'?[barks[plan.birch?1:0],leafMats.get(key)]:material
        const im=new T.InstancedMesh(geo,m,list.length)
        list.forEach((i,k)=>im.setMatrixAt(k,new T.Matrix4().multiplyMatrices(shift,sp.mats[i])))
        im.name=sp.name+(plan.groups.size>1?' '+key:'');scene.add(im)
      }
    }
    const out=await new GLTFExporter().parseAsync(scene,{binary:true,maxTextureSize:2048})
    await write(`${slug}.glb`,new Uint8Array(out))
  }
  return {files,origin,chunks:chunkFiles.length,statics:staticFiles.length,species:[...species.values()].map(s=>[s.name,s.mats.length])}
}

// In-game reference frame for the side-by-side check: chase camera at d.
export async function referenceView(app,{d,sky='afternoon',weather=3,origin}){
  const g=app.game
  g.rig.weather=weather
  for(let i=0;i<30;i++){window.show(d,sky,0,null,1.38);await sleep(120)}
  const cam=g.camera
  cam.updateMatrixWorld()
  const p=cam.getWorldPosition(new T.Vector3()),q=cam.getWorldQuaternion(new T.Quaternion())
  return {position:[p.x-origin[0],p.y-origin[1],p.z-origin[2]],quaternion:q.toArray(),fov:cam.fov,aspect:cam.aspect}
}

