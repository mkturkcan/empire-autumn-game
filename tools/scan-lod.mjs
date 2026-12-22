// Decimate Poly Haven scan models (public/scan/model/<id>/<id>.gltf) into
// compact archives public/scan/lod/<id>.bin read by src/scan.js.
// Vertex clustering on a grid; texture coordinates are kept apart by a coarse
// UV cell, positions are not, so the skin stays closed. The cell size is searched until the triangle count is
// near the target. Usage: node tools/scan-lod.mjs [id:tris ...]
import fs from 'fs'
import path from 'path'

const ROOT='public/scan'
const defaults={boulder_01:7000,rock_07:5000,rock_09:5000,rock_moss_set_01:9000,rock_moss_set_02:9000,
  namaqualand_boulder_02:7000,tree_stump_01:6000,tree_stump_02:6000,dead_tree_trunk:7000,
  dead_tree_trunk_02:7000,root_cluster_01:8000,single_root:3000,bark_debris_01:6000,
  dry_branches_medium_01:5000,fern_02:6300,grass_medium_01:9000,grass_medium_02:8000,moss_01:300,
  shrub_02:9000,nettle_plant:8000,pine_roots:8000}
const jobs=process.argv.length>2?Object.fromEntries(process.argv.slice(2).map(a=>{const [k,v]=a.split(':');return [k,+v||defaults[k]||6000]})):defaults

const SIZE={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},COUNT={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}
function read(g,bins,i){
  const a=g.accessors[i],v=g.bufferViews[a.bufferView],buf=bins[v.buffer]
  const n=COUNT[a.type],cs=SIZE[a.componentType],stride=v.byteStride||n*cs
  const out=new Float64Array(a.count*n)
  const dv=new DataView(buf.buffer,buf.byteOffset+(v.byteOffset||0)+(a.byteOffset||0))
  for(let k=0;k<a.count;k++)for(let j=0;j<n;j++){
    const o=k*stride+j*cs
    out[k*n+j]=a.componentType===5126?dv.getFloat32(o,true):a.componentType===5125?dv.getUint32(o,true):
      a.componentType===5123?dv.getUint16(o,true):a.componentType===5121?dv.getUint8(o):dv.getInt16(o,true)
  }
  return out
}
function matrixOf(node){
  if(node.matrix)return node.matrix
  const [x,y,z,w]=node.rotation||[0,0,0,1],[sx,sy,sz]=node.scale||[1,1,1],[tx,ty,tz]=node.translation||[0,0,0]
  return [(1-2*(y*y+z*z))*sx,2*(x*y+z*w)*sx,2*(x*z-y*w)*sx,0,2*(x*y-z*w)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+x*w)*sy,0,
    2*(x*z+y*w)*sz,2*(y*z-x*w)*sz,(1-2*(x*x+y*y))*sz,0,tx,ty,tz,1]
}
function mul(a,b){const o=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[j*4+i]+=a[k*4+i]*b[j*4+k];return o}
function load(id){
  const dir=path.join(ROOT,'model',id),g=JSON.parse(fs.readFileSync(path.join(dir,id+'.gltf')))
  const bins=g.buffers.map(b=>fs.readFileSync(path.join(dir,decodeURIComponent(b.uri))))
  const P=[],N=[],U=[],I=[]
  const walk=(ni,parent)=>{
    const node=g.nodes[ni],m=mul(parent,matrixOf(node))
    if(node.mesh!=null)for(const prim of g.meshes[node.mesh].primitives){
      const base=P.length/3
      const pos=read(g,bins,prim.attributes.POSITION),nor=prim.attributes.NORMAL!=null?read(g,bins,prim.attributes.NORMAL):null
      const uv=prim.attributes.TEXCOORD_0!=null?read(g,bins,prim.attributes.TEXCOORD_0):null
      const cnt=pos.length/3
      for(let k=0;k<cnt;k++){
        const x=pos[k*3],y=pos[k*3+1],z=pos[k*3+2]
        P.push(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14])
        if(nor){const a=nor[k*3],b=nor[k*3+1],c=nor[k*3+2];N.push(m[0]*a+m[4]*b+m[8]*c,m[1]*a+m[5]*b+m[9]*c,m[2]*a+m[6]*b+m[10]*c)}else N.push(0,1,0)
        U.push(uv?uv[k*2]:0,uv?uv[k*2+1]:0)
      }
      const idx=prim.indices!=null?read(g,bins,prim.indices):Array.from({length:cnt},(_,k)=>k)
      for(const i of idx)I.push(base+i)
    }
    for(const c of node.children||[])walk(c,m)
  }
  const scene=g.scenes[g.scene||0]
  for(const ni of scene.nodes)walk(ni,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
  return {P,N,U,I}
}
// The two sides of a texture seam are different vertices at the same place. They
// are thinned as ONE point: averaged for themselves they moved apart, and every
// boulder and log stood open along its seams. Skins that look opposite ways stay
// apart, so thin things (bark, twigs) keep a front and a back.
function points({P,N,I}){
  const n=P.length/3,of=new Int32Array(n),at=new Map(),nor=[]
  for(let v=0;v<n;v++){
    const k=P[v*3]+','+P[v*3+1]+','+P[v*3+2];let q=at.get(k)
    if(q===undefined){q=nor.length/3;at.set(k,q);nor.push(0,0,0)}
    of[v]=q;for(let j=0;j<3;j++)nor[q*3+j]+=N[v*3+j]
  }
  return {of,nor}
}
// Where the planes of the faces around a cell meet (quadric error), held near the
// middle of its points: edges of rock stay edges.
function meet(q,w){
  const m=[q[0]/q[3],q[1]/q[3],q[2]/q[3]],t=q[4]+q[7]+q[9];if(!(t>0))return m
  const r=.03*t,a=q[4]+r,b=q[5],c=q[6],d=q[7]+r,e=q[8],f=q[9]+r
  // solved for the way from the middle
  const x=q[10]-(q[4]*m[0]+b*m[1]+c*m[2]),y=q[11]-(b*m[0]+q[7]*m[1]+e*m[2]),z=q[12]-(c*m[0]+e*m[1]+q[9]*m[2])
  const A=d*f-e*e,B=c*e-b*f,C=b*e-c*d,D=a*A+b*B+c*C;if(!(Math.abs(D)>1e-30))return m
  const o=[(A*x+B*y+C*z)/D,(B*x+(a*f-c*c)*y+(b*c-a*e)*z)/D,(C*x+(b*c-a*e)*y+(a*d-b*b)*z)/D],l=Math.hypot(...o),k=l>.8*w?.8*w/l:1
  return Number.isFinite(l)?m.map((v,j)=>v+o[j]*k):m
}
function cluster(mesh,cell,uvq){
  const {P,N,U,I}=mesh,{of,nor}=mesh.weld||(mesh.weld=points(mesh))
  let lo=[1e9,1e9,1e9]
  for(let k=0;k<P.length;k+=3)for(let j=0;j<3;j++)lo[j]=Math.min(lo[j],P[k+j])
  const spots=new Map(),place=[],spotOf=new Int32Array(nor.length/3).fill(-1),map=new Map(),rep=new Int32Array(P.length/3),acc=[],home=[],own=[]
  for(let v=0;v<P.length/3;v++){
    const u=of[v]
    if(spotOf[u]<0){
      const key=`${Math.floor((P[v*3]-lo[0])/cell)},${Math.floor((P[v*3+1]-lo[1])/cell)},${Math.floor((P[v*3+2]-lo[2])/cell)}`,n=[nor[u*3],nor[u*3+1],nor[u*3+2]],l=Math.hypot(...n)||1
      // (one point per cell, a second one only for what looks the other way)
      let all=spots.get(key);if(!all)spots.set(key,all=[])
      let c=all.find(o=>(o.n[0]*n[0]+o.n[1]*n[1]+o.n[2]*n[2])/l>-.25)?.c
      if(c===undefined){c=place.length;all.push({n:n.map(x=>x/l),c});place.push(new Float64Array(13))}
      spotOf[u]=c;const q=place[c];q[0]+=P[v*3];q[1]+=P[v*3+1];q[2]+=P[v*3+2];q[3]++
    }
    const key=spotOf[u]+','+Math.floor(U[v*2]*uvq)+','+Math.floor(U[v*2+1]*uvq)
    let id=map.get(key)
    if(id===undefined){id=acc.length/9;map.set(key,id);acc.push(0,0,0,0,0,0,0,0,0);home.push(spotOf[u]);own.push([0,0,0,0,0,0,0,0,0,0,9,9,-9,-9])}
    rep[v]=id
    const a=id*9
    acc[a+3]+=N[v*3];acc[a+4]+=N[v*3+1];acc[a+5]+=N[v*3+2]
    acc[a+6]+=U[v*2];acc[a+7]+=U[v*2+1];acc[a+8]++
    const o=own[id];for(let j=0;j<3;j++)o[j]+=P[v*3+j]
    o[10]=Math.min(o[10],U[v*2]);o[11]=Math.min(o[11],U[v*2+1]);o[12]=Math.max(o[12],U[v*2]);o[13]=Math.max(o[13],U[v*2+1])
  }
  const tris=[],seen=new Set()
  for(let t=0;t<I.length;t+=3){
    const a=rep[I[t]],b=rep[I[t+1]],c=rep[I[t+2]],h=[home[a],home[b],home[c]]
    if(cell>1e-6){
      const A=I[t]*3,B=I[t+1]*3,C=I[t+2]*3,u=[P[B]-P[A],P[B+1]-P[A+1],P[B+2]-P[A+2]],w=[P[C]-P[A],P[C+1]-P[A+1],P[C+2]-P[A+2]]
      const x=u[1]*w[2]-u[2]*w[1],y=u[2]*w[0]-u[0]*w[2],z=u[0]*w[1]-u[1]*w[0],l=Math.hypot(x,y,z)
      if(l>0)for(const c of new Set(h)){const q=place[c],k=1/l,d=(x*P[A]+y*P[A+1]+z*P[A+2]);q[4]+=x*x*k;q[5]+=x*y*k;q[6]+=x*z*k;q[7]+=y*y*k;q[8]+=y*z*k;q[9]+=z*z*k;q[10]+=x*d*k;q[11]+=y*d*k;q[12]+=z*d*k}
      // how the texture runs over the skin here: its gradient times the area of the face
      if(l>0){const g=[P[C]-P[B],P[C+1]-P[B+1],P[C+2]-P[B+2]],T=[I[t],I[t+1],I[t+2]],E=[g,w.map(v=>-v),u]
        for(let j=0;j<2;j++){let gx=0,gy=0,gz=0;for(let i=0;i<3;i++){const f=U[T[i]*2+j]/(2*l),e=E[i];gx+=f*(y*e[2]-z*e[1]);gy+=f*(z*e[0]-x*e[2]);gz+=f*(x*e[1]-y*e[0])}
          for(const i of [a,b,c]){const o=own[i];o[3+3*j]+=gx;o[4+3*j]+=gy;o[5+3*j]+=gz}}
        for(const i of [a,b,c])own[i][9]+=l/2}
    }
    if(h[0]===h[1]||h[1]===h[2]||h[0]===h[2])continue
    const k=[a,b,c].sort((x,y)=>x-y).join(',')
    if(seen.has(k))continue
    seen.add(k);tris.push(a,b,c)
  }
  const spot=place.map(q=>cell>1e-6?meet(q,cell):[q[0]/q[3],q[1]/q[3],q[2]/q[3]])
  for(let v=0;v<home.length;v++){
    const o=own[v],k=acc[v*9+8],q=spot[home[v]],d=[0,1,2].map(j=>q[j]-o[j]/k)
    for(let j=0;j<3;j++)acc[v*9+j]=q[j]*k
    // The point has moved from the middle of its own share: the texture moves with it, not far past what it covered.
    if(o[9]>0)for(let j=0;j<2;j++){const m=(o[12+j]-o[10+j])*.3+.002+.9*cell*Math.hypot(o[3+3*j],o[4+3*j],o[5+3*j])/o[9],w=acc[v*9+6+j]/k+(o[3+3*j]*d[0]+o[4+3*j]*d[1]+o[5+3*j]*d[2])/o[9];acc[v*9+6+j]=Math.max(o[10+j]-m,Math.min(o[12+j]+m,w))*k}
  }
  return {acc,tris}
}
for(const [id,target] of Object.entries(jobs)){
  const file=path.join(ROOT,'model',id,id+'.gltf')
  if(!fs.existsSync(file)){console.log(id,'missing');continue}
  const mesh=load(id)
  const original=mesh.I.length/3
  let ext=0
  {let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let k=0;k<mesh.P.length;k+=3)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],mesh.P[k+j]);hi[j]=Math.max(hi[j],mesh.P[k+j])};ext=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])}
  let res
  if(original<=target*1.1)res=cluster(mesh,1e-9,1e9)
  else{
    let a=ext/2000,b=ext/4
    for(let it=0;it<18;it++){
      const mid=Math.sqrt(a*b)
      res=cluster(mesh,mid,24)
      if(res.tris.length/3>target)a=mid;else b=mid
    }
    res=cluster(mesh,b,24)
  }
  const {acc,tris}=res,n=acc.length/9,m=tris.length
  const buf=Buffer.alloc(12+n*12+n*4+n*8+m*4)
  buf.writeUInt32BE(0x534c4431,0);buf.writeUInt32LE(n,4);buf.writeUInt32LE(m,8)
  let o=12
  for(let v=0;v<n;v++){const c=acc[v*9+8];for(let j=0;j<3;j++){buf.writeFloatLE(acc[v*9+j]/c,o);o+=4}}
  for(let v=0;v<n;v++){
    let x=acc[v*9+3],y=acc[v*9+4],z=acc[v*9+5];const l=Math.hypot(x,y,z)||1
    buf.writeInt8(Math.round(x/l*127),o);buf.writeInt8(Math.round(y/l*127),o+1);buf.writeInt8(Math.round(z/l*127),o+2);buf.writeInt8(0,o+3);o+=4
  }
  for(let v=0;v<n;v++){const c=acc[v*9+8];buf.writeFloatLE(acc[v*9+6]/c,o);buf.writeFloatLE(acc[v*9+7]/c,o+4);o+=8}
  for(const t of tris){buf.writeUInt32LE(t,o);o+=4}
  fs.mkdirSync(path.join(ROOT,'lod'),{recursive:true})
  fs.writeFileSync(path.join(ROOT,'lod',id+'.bin'),buf)
  console.log(id,original,'->',m/3,'tris',n,'verts',(buf.length/1024).toFixed(0)+' KiB')
}
