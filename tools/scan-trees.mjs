// Scanned conifers (Poly Haven CC0, public/scan/model) -> compact game LODs.
// node --max-old-space-size=12000 tools/scan-trees.mjs [ids...]
// The scans carry modelled needles (millions of triangles). Wood is reduced
// by vertex clustering; the needles become alpha-tested cards: each crown
// cell is fitted with a plane (PCA of its needles) and a card in that plane,
// textured from needle templates baked from the scan itself into row 3 of
// the leaf atlas (tools/foliage.mjs reads public/scan/lod/needle-tiles.bin).
// Output, per tree: public/scan/lod/<id>/lod0.bin, lod1.bin, lod2.bin in the
// pass.bin layout ([verts, indices] u32, 12 floats per vertex: position,
// normal, uv, info; u32 indices) with the arbor.js conventions:
//   bark  info = (slot code, ao, shade, flex)  flex 0 = bole
//   card  info = (2, ao, shade, row)  row 0 root .. .713 tip
import fs from 'node:fs'

const {sqrt,abs,min,max,floor,round,atan2,PI,hypot}=Math
const root=new URL('../public/scan/',import.meta.url)
// game slot, slot code, atlas columns (single | clump), base height
const trees={
  // pine_tree_01 is converted but not placed: slot 3 is the eastern hemlock
  // (arbor.js), which takes the fir needle templates in columns 0 and 2
  pine_tree_01:{slot:3,code:.3,cols:[],height:20.5},
  fir_tree_01:{slot:4,code:.4,cols:[1,3,0,2],height:14.92}
}
const report=['fir_sapling','fir_sapling_medium','pine_sapling_medium','pine_sapling_small','tree_small_02']
const lods=[{wood:9000,cards:11000},{wood:3000,cards:4300},{wood:450,cards:720}]
function random(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

function load(id){
  const dir=new URL(`model/${id}/`,root),g=JSON.parse(fs.readFileSync(new URL(id+'.gltf',dir)))
  const bin=fs.readFileSync(new URL(g.buffers[0].uri,dir))
  const acc=i=>{
    const a=g.accessors[i],v=g.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type]
    const C={5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType]
    const off=bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0)
    if(off%C.BYTES_PER_ELEMENT)return new C(bin.buffer.slice(off,off+a.count*n*C.BYTES_PER_ELEMENT))
    return new C(bin.buffer,off,a.count*n)
  }
  // node translations only spread the variants out for display
  const node=g.nodes.find(n=>n.mesh===0)||{}
  const prims=g.meshes[node.mesh??0].primitives.map(p=>{
    const m=g.materials[p.material],name=m.name
    const pos=Float32Array.from(acc(p.attributes.POSITION))
    return {name,leaf:m.alphaMode==='BLEND'||/twig|leaves/.test(name),pos,nor:acc(p.attributes.NORMAL),
      uv:p.attributes.TEXCOORD_0!=null?acc(p.attributes.TEXCOORD_0):null,idx:acc(p.indices)}
  })
  return {g,prims}
}

// ------------------------------------------------------------------ wood
// Vertex clustering on a grid grown until the triangle budget fits.
function cluster(prims,budget){
  let cell=.01,out
  for(;;){
    const map=new Map(),cp=[],cn=[],tris=[]
    for(const p of prims){
      const key=i=>{
        const x=floor(p.pos[i*3]/cell),y=floor(p.pos[i*3+1]/cell),z=floor(p.pos[i*3+2]/cell)
        const k=x*73856093^y*19349663^z*83492791
        let c=map.get(k)
        if(c===undefined){c=cp.length/4;map.set(k,c);cp.push(0,0,0,0);cn.push(0,0,0)}
        return c
      }
      const ids=new Int32Array(p.pos.length/3).fill(-1)
      for(let i=0;i<ids.length;i++){
        const c=ids[i]=key(i)
        cp[c*4]+=p.pos[i*3];cp[c*4+1]+=p.pos[i*3+1];cp[c*4+2]+=p.pos[i*3+2];cp[c*4+3]++
        cn[c*3]+=p.nor[i*3];cn[c*3+1]+=p.nor[i*3+1];cn[c*3+2]+=p.nor[i*3+2]
      }
      const seen=new Set()
      for(let i=0;i<p.idx.length;i+=3){
        const a=ids[p.idx[i]],b=ids[p.idx[i+1]],c=ids[p.idx[i+2]]
        if(a===b||b===c||a===c)continue
        const s=[a,b,c].sort((x,y)=>x-y).join()
        if(seen.has(s))continue
        seen.add(s);tris.push(a,b,c,p.trunk?1:0)
      }
    }
    out={cp,cn,tris,cell}
    if(tris.length/4<=budget)break
    cell*=1.25
  }
  return out
}

// ----------------------------------------------------------------- cards
function eigen(c){
  // Jacobi rotation for a symmetric 3x3; returns [values, vectors(columns)]
  const a=[[c[0],c[1],c[2]],[c[1],c[3],c[4]],[c[2],c[4],c[5]]],v=[[1,0,0],[0,1,0],[0,0,1]]
  for(let it=0;it<24;it++){
    let p=0,q=1
    if(abs(a[0][2])>abs(a[p][q])){p=0;q=2}
    if(abs(a[1][2])>abs(a[p][q])){p=1;q=2}
    if(abs(a[p][q])<1e-12)break
    const th=.5*atan2(2*a[p][q],a[q][q]-a[p][p]),cs=Math.cos(th),sn=Math.sin(th)
    for(let k=0;k<3;k++){const x=a[k][p],y=a[k][q];a[k][p]=cs*x-sn*y;a[k][q]=sn*x+cs*y}
    for(let k=0;k<3;k++){const x=a[p][k],y=a[q][k];a[p][k]=cs*x-sn*y;a[q][k]=sn*x+cs*y}
    for(let k=0;k<3;k++){const x=v[k][p],y=v[k][q];v[k][p]=cs*x-sn*y;v[k][q]=sn*x+cs*y}
  }
  const vals=[a[0][0],a[1][1],a[2][2]],order=[0,1,2].sort((i,j)=>vals[j]-vals[i])
  return order.map(i=>({value:vals[i],vec:[v[0][i],v[1][i],v[2][i]]}))
}
// Needle triangles as weighted centroids.
function needles(prims){
  let n=0
  for(const p of prims)if(p.leaf)n+=p.idx.length/3
  const c=new Float32Array(n*3),w=new Float32Array(n),nn=new Float32Array(n*3),wood=new Uint8Array(n),src=[]
  let k=0
  for(const p of prims){
    if(!p.leaf)continue
    // twig stems are the large connected pieces, needles a few triangles
    const N=p.pos.length/3,par=new Int32Array(N).map((_,i)=>i)
    const f=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x}
    for(let i=0;i<p.idx.length;i+=3){const a=f(p.idx[i]),b=f(p.idx[i+1]),c=f(p.idx[i+2]);par[b]=a;par[f(c)]=a}
    const count=new Int32Array(N)
    for(let i=0;i<p.idx.length;i+=3)count[f(p.idx[i])]++
    for(let i=0;i<N;i++)par[i]=f(i)
    p.comp=par;p.big=new Uint8Array(N).map((_,i)=>count[i]>16?1:0)
    for(let i=0;i<p.idx.length;i+=3,k++){
      const a=p.idx[i]*3,b=p.idx[i+1]*3,d=p.idx[i+2]*3,P=p.pos
      const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[d]-P[a],vy=P[d+1]-P[a+1],vz=P[d+2]-P[a+2]
      const cx=uy*vz-uz*vy,cy=uz*vx-ux*vz,cz=ux*vy-uy*vx,ar=hypot(cx,cy,cz)*.5
      c[k*3]=(P[a]+P[b]+P[d])/3;c[k*3+1]=(P[a+1]+P[b+1]+P[d+1])/3;c[k*3+2]=(P[a+2]+P[b+2]+P[d+2])/3
      w[k]=ar
      const N=p.nor;nn[k*3]=N[a]+N[b]+N[d];nn[k*3+1]=N[a+1]+N[b+1]+N[d+1];nn[k*3+2]=N[a+2]+N[b+2]+N[d+2]
      wood[k]=p.big[p.comp[p.idx[i]]]?1:0
      src.push(p,i)
    }
  }
  return {c,w,nn,wood,n,src}
}
function cells(nd,size){
  const map=new Map()
  for(let i=0;i<nd.n;i++){
    const k=floor(nd.c[i*3]/size)*73856093^floor(nd.c[i*3+1]/size)*19349663^floor(nd.c[i*3+2]/size)*83492791
    let e=map.get(k);if(!e){e=[];map.set(k,e)}
    e.push(i)
  }
  const out=[]
  for(const list of map.values()){
    let W=0,m=[0,0,0]
    for(const i of list){const w=nd.w[i];W+=w;m[0]+=nd.c[i*3]*w;m[1]+=nd.c[i*3+1]*w;m[2]+=nd.c[i*3+2]*w}
    if(W<size*size*.02)continue
    m=m.map(x=>x/W)
    const cv=[0,0,0,0,0,0]
    for(const i of list){
      const w=nd.w[i],x=nd.c[i*3]-m[0],y=nd.c[i*3+1]-m[1],z=nd.c[i*3+2]-m[2]
      cv[0]+=w*x*x;cv[1]+=w*x*y;cv[2]+=w*x*z;cv[3]+=w*y*y;cv[4]+=w*y*z;cv[5]+=w*z*z
    }
    const [e1,e2,e3]=eigen(cv.map(x=>x/W))
    let a=e1.vec,nrm=e3.vec
    const out2=[m[0],0,m[2]],ol=hypot(out2[0],out2[2])||1
    if(a[0]*out2[0]+a[2]*out2[2]<0)a=a.map(x=>-x)
    if(nrm[1]*.6+(nrm[0]*out2[0]+nrm[2]*out2[2])/ol<0)nrm=nrm.map(x=>-x)
    const b=[nrm[1]*a[2]-nrm[2]*a[1],nrm[2]*a[0]-nrm[0]*a[2],nrm[0]*a[1]-nrm[1]*a[0]]
    let lo=[1e9,1e9],hi=[-1e9,-1e9]
    for(const i of list){
      const x=nd.c[i*3]-m[0],y=nd.c[i*3+1]-m[1],z=nd.c[i*3+2]-m[2]
      const s=x*a[0]+y*a[1]+z*a[2],t=x*b[0]+y*b[1]+z*b[2]
      lo[0]=min(lo[0],s);hi[0]=max(hi[0],s);lo[1]=min(lo[1],t);hi[1]=max(hi[1],t)
    }
    out.push({m,a,b,n:nrm,lo,hi,list,W})
  }
  return out
}

// --------------------------------------------------------- needle tiles
const TS=256,ATLAS=2048,ROWS=512
const tileA=new Uint8Array(ATLAS*ROWS*4),tileB=new Uint8Array(ATLAS*ROWS*4)
for(let i=0;i<ATLAS*ROWS;i++){tileB[i*4]=tileB[i*4+1]=128;tileB[i*4+2]=102;tileB[i*4+3]=255}
function bake(cell,nd,seed){
  // tile pixel origin (tx,ty) in the row-3 strip, root (inner end) at the bottom
  const R=random(seed),fA=new Float32Array(TS*TS*4),fB=new Float32Array(TS*TS*3)
  // square fit: needles keep their true proportions on every card
  const e=max(cell.hi[0]-cell.lo[0],cell.hi[1]-cell.lo[1])*1.1,ext=[e,e]
  const mid=[(cell.hi[0]+cell.lo[0])/2,(cell.hi[1]+cell.lo[1])/2]
  const proj=(x,y,z)=>{
    x-=cell.m[0];y-=cell.m[1];z-=cell.m[2]
    const s=x*cell.a[0]+y*cell.a[1]+z*cell.a[2],t=x*cell.b[0]+y*cell.b[1]+z*cell.b[2]
    return [((t-mid[1])/ext[1]+.5)*TS,(.5-(s-mid[0])/ext[0])*TS]
  }
  const L=[.3,.85,.42],ll=hypot(...L)
  for(const i of cell.list){
    const p=nd.src[i*2],j=nd.src[i*2+1],P=p.pos
    const v=[0,1,2].map(q=>proj(P[p.idx[j+q]*3],P[p.idx[j+q]*3+1],P[p.idx[j+q]*3+2]))
    let nx=nd.nn[i*3],ny=nd.nn[i*3+1],nz=nd.nn[i*3+2];const nl=hypot(nx,ny,nz)||1;nx/=nl;ny/=nl;nz/=nl
    const lum=.42+.42*abs(nx*L[0]+ny*L[1]+nz*L[2])/ll+.1*(R()-.5)
    const sx=nx*cell.b[0]+ny*cell.b[1]+nz*cell.b[2],sy=-(nx*cell.a[0]+ny*cell.a[1]+nz*cell.a[2])
    const seedv=(floor(j/12)*.618)%1,wood=nd.wood[i]
    const x0=max(0,floor(min(v[0][0],v[1][0],v[2][0]))),x1=min(TS-1,floor(max(v[0][0],v[1][0],v[2][0])))
    const y0=max(0,floor(min(v[0][1],v[1][1],v[2][1]))),y1=min(TS-1,floor(max(v[0][1],v[1][1],v[2][1])))
    if(x1<x0||y1<y0)continue
    const area=abs((v[1][0]-v[0][0])*(v[2][1]-v[0][1])-(v[2][0]-v[0][0])*(v[1][1]-v[0][1]))*.5
    const plot=(x,y,a)=>{
      const k=(y*TS+x)*4,old=fA[k+3],na=a+old*(1-a),w=a/na
      fA[k]+=(seedv-fA[k])*w;fA[k+1]+=(lum-fA[k+1])*w;fA[k+2]+=(wood-fA[k+2])*w;fA[k+3]=na
      const q=(y*TS+x)*3;fB[q]+=(sx*.5+.5-fB[q])*w;fB[q+1]+=(sy*.5+.5-fB[q+1])*w;fB[q+2]+=(.3+.2*R()-fB[q+2])*w
    }
    if((x1-x0)*(y1-y0)<=1){
      // sub-pixel needle: splat its area
      const cx=floor((v[0][0]+v[1][0]+v[2][0])/3),cy=floor((v[0][1]+v[1][1]+v[2][1])/3)
      if(cx>=0&&cy>=0&&cx<TS&&cy<TS)plot(cx,cy,min(1,area*1.6))
      continue
    }
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      let cov=0
      for(const [ox,oy] of [[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){
        const px=x+ox,py=y+oy
        const d=(a,b)=>(b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0])
        const e0=d(v[0],v[1]),e1=d(v[1],v[2]),e2=d(v[2],v[0])
        if(e0>=0&&e1>=0&&e2>=0||e0<=0&&e1<=0&&e2<=0)cov+=.25
      }
      if(cov>0)plot(x,y,cov)
    }
  }
  let cover=0;for(let i=3;i<fA.length;i+=4)cover+=fA[i]
  return {fA,fB,cover:cover/(TS*TS)}
}
function place({fA,fB},tx,ty){
  for(let y=0;y<TS;y++)for(let x=0;x<TS;x++){
    const k=(y*TS+x)*4,o=((ty+y)*ATLAS+tx+x)*4,q=(y*TS+x)*3
    for(let c=0;c<4;c++)tileA[o+c]=round(min(1,max(0,fA[k+c]))*255)
    if(fA[k+3]>0){tileB[o]=round(fB[q]*255);tileB[o+1]=round(fB[q+1]*255);tileB[o+2]=round(fB[q+2]*255)}
  }
}

// ---------------------------------------------------------------- write
function writeLod(file,wood,cardList,info){
  const V=[],I=[]
  const vert=(p,n,u,v,i)=>{V.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v,i[0],i[1],i[2],i[3]);return V.length/12-1}
  const s=info.scale,{cp,cn,tris}=wood
  const at=c=>[cp[c*4]/cp[c*4+3]*s,cp[c*4+1]/cp[c*4+3]*s,cp[c*4+2]/cp[c*4+3]*s]
  const nrm=c=>{const l=hypot(cn[c*3],cn[c*3+1],cn[c*3+2])||1;return [cn[c*3]/l,cn[c*3+1]/l,cn[c*3+2]/l]}
  const nU=max(1,round(2*PI*info.r0/.8))
  for(let i=0;i<tris.length;i+=4){
    const ps=[0,1,2].map(q=>at(tris[i+q])),trunk=tris[i+3]
    const us=ps.map(p=>(atan2(p[2],p[0])/(2*PI)+.5)*nU)
    const umax=max(...us)
    for(let q=0;q<3;q++)if(umax-us[q]>nU*.5)us[q]+=nU
    for(let q=0;q<3;q++){
      const p=ps[q],d=hypot(p[0],p[2])
      const ao=trunk?.78+.22*min(1,max(0,(p[1]+.3)/1.3)):.85
      I.push(vert(p,nrm(tris[i+q]),us[q],p[1]*nU/(2*PI*info.r0),[info.code,ao,.95,trunk?0:.05+.3*min(1,d/2.5)]))
    }
  }
  const R=random(77)
  for(const c of cardList){
    const tile=floor(R()*8),col=[1,3][tile>>2],sx=tile&1,sy=tile>>1&1
    const u0=col*.25+sx*.125+.002,v0=sy*.125+.002,du=.121,dv=.121
    const e=max(c.hi[0]-c.lo[0],c.hi[1]-c.lo[1])*1.1*s,ext=[e,e]
    const mid=[(c.hi[0]+c.lo[0])/2*s,(c.hi[1]+c.lo[1])/2*s]
    const ctr=[c.m[0]*s+c.a[0]*mid[0]+c.b[0]*mid[1],c.m[1]*s+c.a[1]*mid[0]+c.b[1]*mid[1],c.m[2]*s+c.a[2]*mid[0]+c.b[2]*mid[1]]
    if(!ctr.every(Number.isFinite)||!Number.isFinite(e)||!c.n.every(Number.isFinite))continue
    const d=hypot(ctr[0],ctr[2]),band=info.crown(ctr[1]/s)*s
    const ao=.3+.7*min(1,max(0,d/max(.3,band)))**1.3
    const out=[ctr[0]/(d||1),.6,ctr[2]/(d||1)],ol=hypot(...out)
    const n=c.n.map((x,k)=>x*.5+out[k]/ol*.5),nl=hypot(...n),N=n.map(x=>x/nl)
    const mirror=R()<.5,shade=.88+.24*R(),base=V.length/12
    for(const [t,w] of [[0,0],[1,.713]])for(const sd of [-1,1]){
      const p=ctr.map((x,k)=>x+c.a[k]*(t-.5)*ext[0]+c.b[k]*sd*.5*ext[1])
      vert(p,N,u0+((mirror?-sd:sd)*.5+.5)*du,v0+t*dv,[2,ao,shade,w])
    }
    I.push(base,base+1,base+2,base+2,base+1,base+3)
  }
  const head=new Uint32Array([V.length/12,I.length])
  fs.writeFileSync(file,Buffer.concat([Buffer.from(head.buffer),Buffer.from(new Float32Array(V).buffer),Buffer.from(new Uint32Array(I).buffer)]))
  return {tris:I.length/3,verts:V.length/12,bytes:8+V.length*4+I.length*4}
}

const ids=process.argv.slice(2).length?process.argv.slice(2):[...Object.keys(trees),...report]
fs.mkdirSync(new URL('lod/',root),{recursive:true})
for(const id of ids){
  const t0=Date.now(),{prims}=load(id)
  const tris=prims.map(p=>`${p.name} ${p.idx.length/3}`)
  console.log(id,'tris',prims.reduce((s,p)=>s+p.idx.length/3,0),tris.join(', '))
  const spec=trees[id]
  if(!spec)continue
  for(const p of prims)p.trunk=/trunk/.test(p.name)
  const nd=needles(prims)
  let top=0;for(let i=1;i<nd.n*3;i+=3)top=max(top,nd.c[i])
  const scale=spec.height/top
  // crown radius per metre band, for card ambient occlusion
  const band=new Float32Array(64)
  for(let i=0;i<nd.n;i++){const y=floor(nd.c[i*3+1]);if(y>=0&&y<64)band[y]=max(band[y],hypot(nd.c[i*3],nd.c[i*3+2]))}
  const crown=y=>band[min(63,max(0,floor(y)))]||1
  let r0=0;const trunk=prims.find(p=>p.trunk)
  for(let i=0;i<trunk.pos.length;i+=3)if(trunk.pos[i+1]<.6)r0=max(r0,hypot(trunk.pos[i],trunk.pos[i+2]))
  r0*=scale*.8
  // needle templates: dense, well-shaped cells of the finest level
  const fine=cells(nd,.32).filter(c=>c.list.length>60).sort((a,b)=>b.W-a.W)
  // bake ~40 candidates, keep the 8 best filled (no edge-on slivers)
  const cand=[];for(let i=0;i<40;i++){const c=fine[floor(i*fine.length/40)];if(c)cand.push(bake(c,nd,id.length*31+i))}
  cand.sort((a,b)=>abs(a.cover-.42)-abs(b.cover-.42))
  cand.slice(0,spec.cols.length*4).forEach((b,i)=>place(b,spec.cols[i>>2]*512+(i&1)*TS,(1-(i>>1&1))*TS))
  console.log('  template cover',cand.slice(0,spec.cols.length*4).map(b=>b.cover.toFixed(2)).join(' '))
  const dir=new URL(`lod/${id}/`,root);fs.mkdirSync(dir,{recursive:true})
  lods.forEach((L,l)=>{
    const wood=cluster(prims.filter(p=>!p.leaf),L.wood)
    let size=.2,cl
    for(;;){cl=cells(nd,size);if(cl.length<=L.cards/2)break;size*=1.15}
    const r=writeLod(new URL(`lod${l}.bin`,dir),wood,cl,{scale,code:spec.code,cols:spec.cols,crown,r0})
    console.log(`  lod${l}: ${r.tris} tris (${cl.length} cards @ ${size.toFixed(2)} m, wood grid ${wood.cell.toFixed(3)} m) ${(r.bytes/1e6).toFixed(2)} MB`)
  })
  console.log('  ',((Date.now()-t0)/1000).toFixed(1),'s scale',scale.toFixed(3),'r0',r0.toFixed(2))
}
fs.writeFileSync(new URL('lod/needle-tiles.bin',root),Buffer.concat([Buffer.from(tileA),Buffer.from(tileB)]))
