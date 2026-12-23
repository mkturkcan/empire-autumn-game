// Builds the generated vehicles from the original donor packets.
//   node tools/garage.mjs            writes public/models/<file>[-lite].car
//   node tools/garage.mjs --dry      only prints the measurements
// Every body is derived from the untouched donor files 0..5, never from an
// earlier run, so the tool is idempotent. Shapes come from the `warp` field
// of each catalog entry in src/fleet.js; extras are appended per file below.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {models,warpOf} from '../src/fleet.js'
import * as designs from './coach-designs.mjs'
import {viaCars} from '../src/fughe.js'
// Every tools/carrozze-<n>.mjs there is. One that does not load at the moment is passed over with a line: nobody waits for somebody else's unfinished text.
const nuove={}
for(const f of fs.readdirSync(import.meta.dirname).filter(f=>/^carrozze-\d+\.mjs$/.test(f)).sort())try{for(const [k,v] of Object.entries(await import('./'+f)))if(typeof v==='function'&&!(k in nuove))nuove[k]=v}catch(e){console.error(f+' does not load: '+e.message)}

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const dir=path.join(root,'public','models')
const dry=process.argv.includes('--dry')
// VIA=1: only the light coach-built bodies, for the real roads, as <file>-via.car
// (src/fughe.js draws their shut lines). OUT: another folder, for a trial.
const via=process.env.VIA==='1',outDir=process.env.OUT??dir
const only=process.argv.slice(2).filter(a=>!a.startsWith('--'))
// (several people build at the same time, and a body in the making must not come into the game by somebody else's call)
if(!only.length&&!dry&&!process.env.ALL){console.error('Which bodies? node tools/garage.mjs <file> ...   (ALL=1: every one)');process.exit(2)}

// ---------------------------------------------------------------- packets
function readCar(file){
  const b=fs.readFileSync(path.join(dir,file))
  const buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length)
  const magic=new Uint32Array(buf,0,1)[0]
  if(magic!==0x31525453)throw Error(file+': donors must be STR1')
  const header=[...new Float32Array(buf,4,6)]
  let p=28
  const group=()=>{
    const [n,i]=new Uint32Array(buf,p,2);p+=8
    const v=new Int16Array(buf,p,n*8);p+=n*16
    const idx=new Uint32Array(buf,p,i);p+=i*4
    const pos=new Float64Array(n*3),nor=new Float64Array(n*3),mat=new Uint8Array(n),occ=new Uint8Array(n)
    for(let k=0;k<n;k++){
      for(let j=0;j<3;j++){pos[k*3+j]=v[k*8+j]/12000;nor[k*3+j]=v[k*8+3+j]/32000}
      mat[k]=v[k*8+6];occ[k]=v[k*8+7]
    }
    return {pos,nor,mat,occ,idx:[...idx]}
  }
  return {header,body:group(),wheel:group()}
}
function writeCar(file,car){
  let reach=0
  for(const g of [car.body,car.wheel,...(car.wheelRear?[car.wheelRear]:[])])for(const v of g.pos)reach=Math.max(reach,Math.abs(v))
  const scale=reach>2.72?Math.ceil(reach/2.72*1000)/1000:1
  const parts=[]
  const head=Buffer.alloc(scale>1?32:28)
  head.writeUInt32LE(scale>1?0x32525453:0x31525453,0)
  car.header.forEach((v,i)=>head.writeFloatLE(v,4+i*4))
  if(scale>1)head.writeFloatLE(scale,28)
  parts.push(head)
  for(const g of [car.body,car.wheel,...(car.wheelRear?[car.wheelRear]:[])]){ // (a third group: the pair of tyres on a rear axle)
    const n=g.mat.length
    const b=Buffer.alloc(8+n*16+g.idx.length*4)
    b.writeUInt32LE(n,0);b.writeUInt32LE(g.idx.length,4)
    const q=(v,s)=>Math.max(-32767,Math.min(32767,Math.round(v*s)))
    for(let k=0;k<n;k++){
      const o=8+k*16
      for(let j=0;j<3;j++){
        b.writeInt16LE(q(g.pos[k*3+j]/scale,12000),o+j*2)
        b.writeInt16LE(q(g.nor[k*3+j],32000),o+6+j*2)
      }
      b.writeInt16LE(g.mat[k],o+12);b.writeInt16LE(g.occ[k],o+14)
    }
    g.idx.forEach((v,i)=>b.writeUInt32LE(v,8+n*16+i*4))
    parts.push(b)
  }
  if(!dry)fs.writeFileSync(path.join(outDir,file),Buffer.concat(parts))
  return scale
}

// ---------------------------------------------------------------- editing
// A mutable mesh in donor space (before the warp) or final space (after).
const mesh=g=>({pos:[...g.pos],nor:[...g.nor],mat:[...g.mat],occ:[...g.occ],idx:[...g.idx]})
function dropTriangles(g,test){
  const keep=[]
  for(let t=0;t<g.idx.length;t+=3){
    const a=g.idx[t],b=g.idx[t+1],c=g.idx[t+2]
    if(!test(a,b,c))keep.push(a,b,c)
  }
  g.idx=keep
}
// Drop unused vertices, keeping vertex order (the caliper tail must stay last).
function compact(g){
  const n=g.mat.length,used=new Uint8Array(n),map=new Int32Array(n),out={pos:[],nor:[],mat:[],occ:[],idx:[]}
  for(const v of g.idx)used[v]=1
  for(let k=0,c=0;k<n;k++){
    if(!used[k])continue
    map[k]=c++
    out.pos.push(g.pos[k*3],g.pos[k*3+1],g.pos[k*3+2])
    out.nor.push(g.nor[k*3],g.nor[k*3+1],g.nor[k*3+2])
    out.mat.push(g.mat[k]);out.occ.push(g.occ[k])
  }
  out.idx=g.idx.map(v=>map[v])
  return out
}
// Full packets end with four brake calipers in rim order (see src/calipers.js).
// Split them off so they can be moved rigidly to the new hubs.
function splitCalipers(g,header){
  const [offset,radius,frontRadius,rear,front]=header
  let first=g.mat.length
  while(first){
    const i=first-1,m=g.mat[i]
    if(m!==11&&m!==15&&m!==16&&m!==17)break
    const x=g.pos[3*i],z=g.pos[3*i+2]
    const y=g.pos[3*i+1]-(z<0?frontRadius:radius),dz=z-(z<0?front:rear)
    if(Math.abs(Math.abs(x)-offset)>.116||y*y+dz*dz>.0635)break
    first--
  }
  if(first===g.mat.length)return null
  let split=g.idx.length
  while(split&&g.idx[split-1]>=first)split--
  const part={pos:g.pos.slice(first*3),nor:g.nor.slice(first*3),mat:g.mat.slice(first),occ:g.occ.slice(first),
    idx:g.idx.slice(split).map(v=>v-first),header}
  g.pos.length=first*3;g.nor.length=first*3;g.mat.length=first;g.occ.length=first;g.idx.length=split
  return part
}
function appendCalipers(g,c,header,k,kw){
  const [offset,radius,frontRadius,rear,front]=c.header
  const [o2,r2,f2,rear2,front2]=header
  // An unused painted vertex stops the decoder's backwards scan at the brakes.
  g.pos.push(0,0,0);g.nor.push(0,1,0);g.mat.push(0);g.occ.push(0)
  const base=g.mat.length
  for(let v=0;v<c.mat.length;v++){
    const x=c.pos[v*3],y=c.pos[v*3+1],z=c.pos[v*3+2],s=Math.sign(x),fr=z<0
    g.pos.push(s*o2+(x-s*offset)*kw,(fr?f2:r2)+(y-(fr?frontRadius:radius))*k,(fr?front2:rear2)+(z-(fr?front:rear))*k)
    g.nor.push(c.nor[v*3],c.nor[v*3+1],c.nor[v*3+2]);g.mat.push(c.mat[v]);g.occ.push(c.occ[v])
  }
  for(const v of c.idx)g.idx.push(v+base)
}
// Quad a,b,c,d (counter-clockwise seen from the normal side).
function quad(g,a,b,c,d,m,occ=200,n=null){
  if(!n){
    const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]]
    n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  }
  const l=Math.hypot(...n)||1
  const base=g.mat.length
  for(const p of [a,b,c,d]){g.pos.push(...p);g.nor.push(n[0]/l,n[1]/l,n[2]/l);g.mat.push(m);g.occ.push(occ)}
  g.idx.push(base,base+1,base+2,base,base+2,base+3)
}
function box(g,cx,cy,cz,hx,hy,hz,m,occ=200,faces='xXyYzZ'){
  const x0=cx-hx,x1=cx+hx,y0=cy-hy,y1=cy+hy,z0=cz-hz,z1=cz+hz
  if(faces.includes('X'))quad(g,[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],m,occ,[1,0,0])
  if(faces.includes('x'))quad(g,[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],m,occ,[-1,0,0])
  if(faces.includes('Y'))quad(g,[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],m,occ,[0,1,0])
  if(faces.includes('y'))quad(g,[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],m,occ,[0,-1,0])
  if(faces.includes('Z'))quad(g,[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],m,occ,[0,0,1])
  if(faces.includes('z'))quad(g,[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],m,occ,[0,0,-1])
}
// Warp positions; normals use the inverse transpose of a central-difference
// Jacobian (its cofactor matrix, which has the same direction).
function warpMesh(g,f){
  const e=1e-3,out=[0,0,0],a=[0,0,0],b=[0,0,0],J=new Array(9)
  for(let k=0;k<g.mat.length;k++){
    const x=g.pos[k*3],y=g.pos[k*3+1],z=g.pos[k*3+2]
    for(let c=0;c<3;c++){
      const d=[0,0,0];d[c]=e
      f(x+d[0],y+d[1],z+d[2],a);f(x-d[0],y-d[1],z-d[2],b)
      for(let r=0;r<3;r++)J[r*3+c]=(a[r]-b[r])/(2*e)
    }
    const C=[
      J[4]*J[8]-J[5]*J[7],J[5]*J[6]-J[3]*J[8],J[3]*J[7]-J[4]*J[6],
      J[2]*J[7]-J[1]*J[8],J[0]*J[8]-J[2]*J[6],J[1]*J[6]-J[0]*J[7],
      J[1]*J[5]-J[2]*J[4],J[2]*J[3]-J[0]*J[5],J[0]*J[4]-J[1]*J[3]]
    const nx=g.nor[k*3],ny=g.nor[k*3+1],nz=g.nor[k*3+2]
    const m=[C[0]*nx+C[1]*ny+C[2]*nz,C[3]*nx+C[4]*ny+C[5]*nz,C[6]*nx+C[7]*ny+C[8]*nz]
    const l=Math.hypot(...m)||1
    g.nor[k*3]=m[0]/l;g.nor[k*3+1]=m[1]/l;g.nor[k*3+2]=m[2]/l
    f(x,y,z,out)
    g.pos[k*3]=out[0];g.pos[k*3+1]=out[1];g.pos[k*3+2]=out[2]
  }
}
// Largest |x| of paint at height y near station z (final space).
function halfWidth(g,y,z,dy=.04,dz=.12){
  let w=0
  for(let k=0;k<g.mat.length;k++)
    if(Math.abs(g.pos[k*3+1]-y)<dy&&Math.abs(g.pos[k*3+2]-z)<dz)w=Math.max(w,Math.abs(g.pos[k*3]))
  return w
}
function roofTop(g,z,dz=.3){
  let t=0
  for(let k=0;k<g.mat.length;k++)
    if(Math.abs(g.pos[k*3])<.5&&Math.abs(g.pos[k*3+2]-z)<dz)t=Math.max(t,g.pos[k*3+1])
  return t
}
function bounds(g){
  const lo=[9,9,9],hi=[-9,-9,-9]
  for(let k=0;k<g.mat.length;k++)for(let j=0;j<3;j++){
    lo[j]=Math.min(lo[j],g.pos[k*3+j]);hi[j]=Math.max(hi[j],g.pos[k*3+j])
  }
  return {lo,hi}
}

// ---------------------------------------------------------------- donor edits
// Chrome model lettering on the tailgate of the local donors.
function stripLettering(g,tail){
  const hit=v=>g.mat[v]===5&&g.pos[v*3+2]>tail-.32&&Math.abs(g.pos[v*3])<.6&&g.pos[v*3+1]>.58&&g.pos[v*3+1]<.95
  dropTriangles(g,(a,b,c)=>hit(a)&&hit(b)&&hit(c))
}
// Open a load bed behind the cab, in donor space: remove the upper body
// behind `cut` and flatten what straddles the cut onto the belt line.
function cutBed(g,cut,belt){
  const P=g.pos
  // Roof rails would hang over the open bed.
  const rail=v=>(g.mat[v]===15||g.mat[v]===17||g.mat[v]===18)&&P[v*3+1]>1.45
  dropTriangles(g,(a,b,c)=>rail(a)&&rail(b)&&rail(c))
  const above=v=>P[v*3+1]>belt+.004&&P[v*3+2]>cut
  dropTriangles(g,(a,b,c)=>{
    const n=[a,b,c].filter(above).length
    if(n===3)return true
    // Straddling glass and trim would smear into the bed walls.
    return n>0&&[a,b,c].some(v=>g.mat[v]!==0)
  })
  // A body-coloured C-pillar closes the cab.
  for(let k=0;k<g.mat.length;k++)
    if(P[k*3+1]>belt-.01&&P[k*3+2]>cut-.16&&g.mat[k]!==0&&Math.abs(P[k*3])>.3)g.mat[k]=0
  for(let k=0;k<g.mat.length;k++){
    if(!above(k))continue
    if(P[k*3+1]>belt+.05&&P[k*3+2]<cut+.12)P[k*3+2]=cut
    else P[k*3+1]=belt
  }
}
// Sedan trunk: once the wagon roof is pulled down, its rear glass lies flat
// on the deck. Paint the parts that ended up below the new backlight.
function paintDeck(g,f,belt,from){
  const o=[0,0,0]
  for(let k=0;k<g.mat.length;k++){
    const m=g.mat[k]
    if(m!==1&&m!==2&&m!==17&&m!==18&&m!==15)continue
    const z=g.pos[k*3+2],y=g.pos[k*3+1]
    if(z<from||y<belt)continue
    f(g.pos[k*3],y,z,o)
    if(o[1]<f(0,belt,z,[0,0,0])[1]+.13)g.mat[k]=0
  }
}

// ---------------------------------------------------------------- extras (final space)
function addBed(g,{cut,tail,belt,floor,wall=.05}){
  // cut/tail/belt/floor are already warped.
  // The donor's rear face leans in above the bumper: find where it meets the belt.
  let back=cut
  for(let k=0;k<g.mat.length;k++){
    const y=g.pos[k*3+1]
    if(y>belt-.12&&y<belt+.01&&Math.abs(g.pos[k*3])<.5)back=Math.max(back,g.pos[k*3+2])
  }
  const zc=cut+.005,zt=back-.05
  const wOut=halfWidth(g,belt-.03,(zc+zt)/2,.05,.4)
  const wIn=wOut-wall
  const wCab=halfWidth(g,belt-.03,cut-.15,.05,.1)
  // Floor, inner walls, tailgate inner face.
  quad(g,[-wIn,floor,zt],[wIn,floor,zt],[wIn,floor,zc],[-wIn,floor,zc],3,150,[0,1,0])
  quad(g,[wIn,floor,zc],[wIn,floor,zt],[wIn,belt,zt],[wIn,belt,zc],2,150,[-1,0,0])
  quad(g,[-wIn,floor,zt],[-wIn,floor,zc],[-wIn,belt,zc],[-wIn,belt,zt],2,150,[1,0,0])
  quad(g,[wIn,floor,zt],[-wIn,floor,zt],[-wIn,belt,zt],[wIn,belt,zt],0,150,[0,0,-1])
  // Rail caps and tailgate top.
  box(g,wIn+wall/2+.004,belt+.012,(zc+zt)/2,wall/2+.008,.012,(zt-zc)/2+.01,2,210,'xXYzZ')
  box(g,-wIn-wall/2-.004,belt+.012,(zc+zt)/2,wall/2+.008,.012,(zt-zc)/2+.01,2,210,'xXYzZ')
  box(g,0,belt+.008,zt+.03,wIn,.008,.035,0,210,'YZz')
  // Tailgate outer skin above what is left of the donor's rear face.
  // Bed front wall and the back of the cab.
  quad(g,[-wIn,floor,zc+.002],[wIn,floor,zc+.002],[wIn,belt,zc+.002],[-wIn,belt,zc+.002],0,140,[0,0,1])
  // Tall tail lamps on the bed corners.
  for(const s of [-1,1]){
    const x=s*(wOut-.045)
    box(g,x,belt-.17,back-.02,.035,.15,.03,2,180,'xXYZ')
    box(g,x,belt-.17,back+.012,.028,.135,.006,8,230,'xXYZ')
  }
  return {wOut,wCab,back}
}
function cabBack(g,cut,belt){
  // Close the cab behind the rear doors: a painted wall following the
  // remaining roof section, with a small slider window.
  // Outline of the cab just ahead of the cut, sampled in height bands.
  const top=roofTop(g,cut-.2,.25),rows=[]
  for(let y=belt;y<top+.01;y+=.03){
    let w=0
    for(let k=0;k<g.mat.length;k++){
      const z=g.pos[k*3+2]
      if(z>cut+.001||z<cut-.3||Math.abs(g.pos[k*3+1]-y)>.025)continue
      w=Math.max(w,Math.abs(g.pos[k*3]))
    }
    if(w>.05)rows.push([Math.min(y,top),w])
  }
  for(let i=0;i<rows.length-1;i++){
    const [y0,w0]=rows[i],[y1,w1]=rows[i+1]
    quad(g,[-w0,y0,cut],[w0,y0,cut],[w1,y1,cut],[-w1,y1,cut],0,230,[0,0,1])
  }
  const yl=belt+.1,yh=Math.min(top-.08,belt+.34),ww=halfWidth(g,(yl+yh)/2,cut-.15,.03,.15)*.6
  if(yh>yl)quad(g,[-ww,yl,cut+.004],[ww,yl,cut+.004],[ww,yh,cut+.004],[-ww,yh,cut+.004],1,170,[0,0,1])
  return top
}
function lightBar(g,y,z,half){
  box(g,0,y+.035,z,half,.035,.14,2,220)
  for(let i=0;i<6;i++){
    const s=i<3?-1:1,x=s*(half*(.17+.29*(i%3)))
    box(g,x,y+.062,z,half*.13,.022,.118,s<0?7:12,240,'xXYzZ')
  }
  // Feet
  box(g,-half*.8,y+.004,z,.04,.01,.1,2,160,'xXzZ')
  box(g,half*.8,y+.004,z,.04,.01,.1,2,160,'xXzZ')
}
function pushBar(g,nose,y0,y1,half){
  const z=nose-.06
  box(g,0,y1,z,half,.025,.025,2,200)
  box(g,0,(y0+y1)/2,z,half,.02,.02,2,200)
  for(const s of [-1,1])box(g,s*half*.55,(y0+y1)/2,z,.025,(y1-y0)/2+.03,.025,2,200)
}

// ---------------------------------------------------------------- recipes
const recipes={
  coupe:{},
  hauler:{bed:{cut:.42,belt:1.1,floor:.68},hoodScoop:true},
  pickup:{bed:{cut:.42,belt:1.1,floor:.68}},
  summit:{},
  sedan:{deck:{belt:1.04,from:.9}},
  crossover:{},
  trooper:{deck:{belt:1.04,from:.9},lightBar:true,pushBar:true},
}

// Procedural bodies (tools/coach.mjs). Player packets keep a donor wheel
// master scaled to the design (tyre flex is calibrated on those) and the
// Falco R brake calipers.
const designCache=new Map()
// Slivers left over where cells were cut or collapsed carry normals of their
// own and flash as thin lines. Loose long ones go; a corner whose normal agrees
// with no larger face around it takes the direction of the sheet there.
function pettina(g){
  const at=i=>[g.pos[i*3],g.pos[i*3+1],g.pos[i*3+2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  const key=i=>Math.round(g.pos[i*3]*4000)+','+Math.round(g.pos[i*3+1]*4000)+','+Math.round(g.pos[i*3+2]*4000)
  const kept=[],around=new Map()
  for(let t=0;t<g.idx.length;t+=3){
    const q=[g.idx[t],g.idx[t+1],g.idx[t+2]],[a,b,c]=q.map(at),e=b.map((v,j)=>v-a[j]),f=c.map((v,j)=>v-a[j])
    const n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],area=Math.hypot(...n),long=Math.max(far(a,b),far(b,c),far(c,a))
    if(!(area>1e-12))continue
    const u=n.map(v=>v/area),high=area/long,face=Math.min(...q.map(i=>dot(u,[g.nor[i*3],g.nor[i*3+1],g.nor[i*3+2]])))
    const m=g.mat[q[0]]
    if(m===0&&long>.4&&high<.014&&face<.35)continue
    // (lips of a lamp whose top edge meets the shoulder run forward along the belt)
    if((m===0||m===2)&&long>.15&&high<.014&&Math.abs(a[0])>.7&&Math.min(a[1],b[1],c[1])>.985&&Math.max(a[1],b[1],c[1])<1.12&&Math.max(a[2],b[2],c[2])-Math.min(a[2],b[2],c[2])>.95*long)continue
    kept.push({q,u,area,high,face})
    if(high>.009)for(const i of q){const k=key(i);around.has(k)||around.set(k,[]);around.get(k).push([u,area,g.mat[i]])}
  }
  g.idx=[]
  for(const {q,u,area,high,face} of kept){
    for(let i of q){
      const m=g.mat[i],own=[g.nor[i*3],g.nor[i*3+1],g.nor[i*3+2]],near=(around.get(key(i))??[]).filter(f=>f[2]===m)
      if((m===0||m===2||m===18)&&near.length){
        const broad=high>.009&&area>4e-5
        if(broad?face<.3&&dot(own,u)<.5:!near.some(f=>dot(own,f[0])>.72)){
          const lead=broad?u:near.reduce((a,b)=>b[1]>a[1]?b:a)[0],s=[0,0,0]
          for(const [n,w] of near)if(dot(n,lead)>.7)for(let j=0;j<3;j++)s[j]+=n[j]*w
          const l=Math.hypot(...s)
          if(l>0){const k=g.mat.length;g.pos.push(g.pos[i*3],g.pos[i*3+1],g.pos[i*3+2]);g.nor.push(s[0]/l,s[1]/l,s[2]/l);g.mat.push(m);g.occ.push(g.occ[i]);i=k}
        }
      }
      g.idx.push(i)
    }
  }
}
function buildCoach(entry,lite){
  const key=entry.coach
  const ck=key.name+JSON.stringify(key.options??{})+lite
  let d=designCache.get(ck)
  if(!d){d=((key.name==='bus'&&lite?null:nuove[key.name])??designs[key.name])({...(key.options??{}),lite});designCache.set(ck,d)}
  const body=mesh(d.body),info={}
  let wheelMesh=mesh(d.wheel),header=[...d.header]
  // The light bodies of the real roads keep the wheels of their design, tucked
  // in under the arch; the donors' stood a hand's breadth out of the flank.
  if(via){
    pettina(body)
    let flank=0,half=0
    for(let k=0;k<body.mat.length;k++)if((body.mat[k]===0||body.mat[k]===18)&&Math.abs(body.pos[k*3+2]-header[4])<.4&&Math.abs(body.pos[k*3+1]-2*header[2])<.1)flank=Math.max(flank,Math.abs(body.pos[k*3]))
    for(let k=0;k<wheelMesh.mat.length;k++)half=Math.max(half,wheelMesh.pos[k*3])
    header[0]=Math.min(header[0],flank-half-.004)
  }
  else if(entry.wheels!=null){
    const w=readCar(String(entry.wheels)+(lite?'-lite':'')+'.car'),k=entry.warp?.wheel??1,kw=entry.warp?.tread??k
    wheelMesh=mesh(w.wheel)
    warpMesh(wheelMesh,(x,y,z,o)=>{o[0]=x*kw;o[1]=y*k;o[2]=z*k;return o})
    header[1]=w.header[1]*k;header[2]=w.header[2]*k
    if(!lite){
      const falco=readCar('1.car'),b=mesh(falco.body)
      appendCalipers(body,splitCalipers(b,falco.header),header,1,1)
    }
  }
  else if(d.calipers&&!lite){
    // Player coaches with their own wheels take the Falco R brakes, smaller where the rim is.
    const falco=readCar('1.car'),b=mesh(falco.body),k=d.calipers===true?1:d.calipers,n0=body.mat.length
    appendCalipers(body,splitCalipers(b,falco.header),header,k,1)
    if(d.pinze!=null)for(let i=n0;i<body.mat.length;i++)if(body.mat[i]===16||body.mat[i]===11)body.mat[i]=d.pinze // (an everyday car has no red calipers with a letter)
  }
  if(d.stripe)info.stripe=d.stripe
  return {out:{header,body,wheel:wheelMesh,wheelRear:d.wheelRear&&mesh(d.wheelRear)},info,box:bounds(body),shapes:d.shapes,rim:entry.wheels==null?d.rim:null}
}
function build(entry,lite){
  if(entry.coach)return buildCoach(entry,lite)
  const donorFile=String(entry.donor)+(lite?'-lite':'')+'.car'
  const fallback=String(entry.donor)+'-lite.car'
  const full=!lite&&fs.existsSync(path.join(dir,donorFile))
  const src=readCar(full||lite?donorFile:fallback)
  const recipe=recipes[entry.file]??{}
  const w=entry.warp??{}
  const f=warpOf(models.indexOf(entry))
  const [offset,radius,frontRadius,rear,front,tail]=src.header
  let body=mesh(src.body)
  let calipers=full?splitCalipers(body,src.header):null
  // Bodies without their own (lite donors) borrow the Falco R brakes, whose
  // hubs match the local donors' wheel size.
  if(!lite&&!calipers){
    const falco=readCar('1.car'),b=mesh(falco.body)
    calipers=splitCalipers(b,falco.header)
  }
  stripLettering(body,tail)
  // The sports donors carry a marque in the tail lamp band and a model
  // script below it: blend them into the band and the paint.
  if(entry.donor<3){
    const script=v=>{const m=body.mat[v],y=body.pos[v*3+1];return body.pos[v*3+2]>1.6&&(m===11||m===15)&&y>.5&&y<.62&&Math.abs(body.pos[v*3])<.2}
    dropTriangles(body,(a,b,c)=>script(a)&&script(b)&&script(c))
    for(let k=0;k<body.mat.length;k++){
      const m=body.mat[k],y=body.pos[k*3+1],z=body.pos[k*3+2]
      if(z<1.6||m!==11&&m!==15)continue
      if(m===11&&y>.62)body.mat[k]=3
      else if(script(k))body.mat[k]=0
    }
  }
  if(recipe.bed)cutBed(body,recipe.bed.cut,recipe.bed.belt)
  if(recipe.deck)paintDeck(body,f,recipe.deck.belt,recipe.deck.from)
  body=compact(body)
  warpMesh(body,f)
  const W=(x,y,z)=>f(x,y,z,[0,0,0])
  const info={}
  if(recipe.bed){
    const b=recipe.bed
    const r=addBed(body,{cut:W(0,b.belt,b.cut)[2],tail:W(0,.6,tail)[2],belt:W(0,b.belt,0)[1],floor:W(0,b.floor,0)[1]})
    info.cabTop=cabBack(body,W(0,b.belt,b.cut)[2],W(0,b.belt,0)[1])
    Object.assign(info,r)
  }
  const bb=bounds(body)
  if(recipe.lightBar){
    const z=W(0,1.4,.05)[2],top=roofTop(body,z)
    lightBar(body,top,z,.56)
    info.lightBar=[top,z]
  }
  if(recipe.pushBar)pushBar(body,bb.lo[2],.32,.62,.5)
  // Wheels: uniform radius scale, tread scale across.
  const k=w.wheel??1,kw=w.tread??k
  // Wheels may come from another donor of the same hub size.
  const wsrc=entry.wheels==null?src:readCar(String(entry.wheels)+(lite?'-lite':'')+'.car')
  const wheel=mesh(wsrc.wheel)
  warpMesh(wheel,(x,y,z,o)=>{o[0]=x*kw;o[1]=y*k;o[2]=z*k;return o})
  const header=[offset*(w.track??w.x??1),wsrc.header[1]*k,wsrc.header[2]*k,W(0,radius,rear)[2],W(0,frontRadius,front)[2],W(0,.6,tail)[2]]
  // Brakes move rigidly: src/calipers.js finds them within a fixed hub radius.
  if(calipers)appendCalipers(body,calipers,header,1,1)
  const out={header,body,wheel}
  const box2=bounds(body)
  return {out,info,box:box2}
}

// The older donors in the traffic had strips of black laid on the sheet for
// their panel gaps, twice as wide as a gap and broken off at every fold, and
// a second arc round the wheels. The paint shader draws the gaps now.
function spoglia(g){
  const ids=new Map(),up=[],find=a=>{while(up[a]!==a)a=up[a]=up[up[a]];return a}
  const at=i=>{const k=[0,1,2].map(j=>Math.round(g.pos[i*3+j]*12000)).join()+','+g.mat[i];if(!ids.has(k)){ids.set(k,ids.size);up.push(up.length)}return ids.get(k)}
  const pieces=new Map(),tris=[]
  for(let t=0;t<g.idx.length;t+=3){
    const q=[g.idx[t],g.idx[t+1],g.idx[t+2]],[a,b,c]=q.map(at)
    tris.push([q,a]);up[find(a)]=find(b);up[find(b)]=find(c)
  }
  for(const [q,a] of tris){
    const r=find(a),o=pieces.get(r)??{n:0,area:0,lo:[9,9,9],hi:[-9,-9,-9]};pieces.set(r,o);o.n++
    const [A,B,C]=q.map(i=>[0,1,2].map(j=>g.pos[i*3+j]))
    for(const p of [A,B,C])for(let j=0;j<3;j++){o.lo[j]=Math.min(o.lo[j],p[j]);o.hi[j]=Math.max(o.hi[j],p[j])}
    const e=B.map((v,j)=>v-A[j]),f=C.map((v,j)=>v-A[j])
    o.area+=Math.hypot(e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0])/2
  }
  g.idx=[]
  for(const [q,a] of tris){
    const o=pieces.get(find(a)),long=Math.hypot(...o.hi.map((v,j)=>v-o.lo[j])),wide=o.area/long,m=g.mat[q[0]]
    if(m===3&&long>.3&&wide<.014||m===2&&o.n===36&&long>.8&&wide<.017)continue
    // A red splinter on the rear wing, a hand's breadth away from its lamp.
    if((m===7||m===9)&&o.n<9&&o.lo[2]>1.75&&o.hi[2]<2.12&&Math.min(Math.abs(o.lo[0]),Math.abs(o.hi[0]))>.92&&o.lo[0]*o.hi[0]>0)continue
    g.idx.push(...q)
  }
  return compact(g)
}
if(via)for(const file of ['3','4','5']){
  if(only.length&&!only.includes(file))continue
  const car=readCar(file+'-lite.car'),before=car.body.idx.length/3
  car.body=spoglia(mesh(car.body))
  writeCar(file+'-via.car',car)
  console.log((file+'-via.car').padEnd(18),'triangles',before,'to',car.body.idx.length/3)
}

const shapes={},parti={}
for(const entry of models){
  if(!entry.warp&&!entry.coach)continue
  if(only.length&&!only.includes(entry.file)||via&&!viaCars.has(entry.file))continue
  const player=(models.indexOf(entry)<6||entry.player)&&!via
  for(const lite of player?[false,true]:[true]){
    if(entry.file==='bus'&&lite&&only.length)continue // (its light packet is older than its full one and stays)
    const {out,info,box,shapes:own,rim}=build(entry,lite)
    const file=entry.file+(via?'-via':lite?'-lite':'')+'.car'
    const scale=writeCar(file,out)
    const h=out.header
    console.log(file.padEnd(18),'scale',scale,'verts',out.body.mat.length,
      'len',(box.hi[2]-box.lo[2]).toFixed(2),'nose',(-box.lo[2]).toFixed(2),'tail',box.hi[2].toFixed(2),
      'width',(2*Math.max(box.hi[0],-box.lo[0])).toFixed(2),'height',box.hi[1].toFixed(2),
      'wb',(h[3]-h[4]).toFixed(3),'radius',h[1].toFixed(3),h[2].toFixed(3),'offset',h[0].toFixed(3),
      Object.keys(info).length?JSON.stringify(info,(k,v)=>typeof v==='number'?+v.toFixed(3):v):'')
    if(own?.parts)parti[entry.file]=own.parts // (runs of vertices that move or shine by themselves, in the full packet)
    if(lite!==(entry.file==='bus'))shapes[entry.file]={length:+(box.hi[2]-box.lo[2]).toFixed(3),height:+box.hi[1].toFixed(3),
      nose:+(-box.lo[2]).toFixed(3),tail:+box.hi[2].toFixed(3),...own,...(rim?{rim}:{}),...(parti[entry.file]?{parts:parti[entry.file]}:{})}
  }
}
// Record the measured outline in src/fleet.js for the crash and damage tables.
// (made alone, a body writes its own line and leaves the others)
if(!dry&&!via&&Object.keys(shapes).length){
  const fleetPath=path.join(root,'src','fleet.js')
  const src=fs.readFileSync(fleetPath,'utf8')
  const a=src.indexOf('// BEGIN generated garage shapes'),b=src.indexOf('// END generated garage shapes')
  if(a<0||b<0)throw Error('fleet.js shape markers missing')
  const line=/export const shapes=(.*)/.exec(src.slice(a,b))?.[1],body='// BEGIN generated garage shapes\nexport const shapes='+JSON.stringify({...only.length&&line?JSON.parse(line):{},...shapes})+'\n'
  const neu=src.slice(0,a)+body+src.slice(b)
  if(process.env.OUT)fs.writeFileSync(path.join(outDir,'shapes.json'),JSON.stringify(shapes,null,1)) // (a trial: its numbers must not meet the packets that the game has)
  else if(neu!==src)fs.writeFileSync(fleetPath,neu) // (unchanged: every open page would load again for nothing)
}
