// Spigoli (edges). The lines a draughtsman would draw of a car: borders of the
// panels, windows and lamps, and every crease; not the triangles. Runs in
// filo-worker.js beside the main thread, once for each car body.
//   spigoli(position,index,finish) -> Float32Array, 7 numbers a line: from, to, weight 0..1
const {abs,hypot,min,max,round}=Math
const CREASE=.848 // cosine of 32 degrees
// Paint, glass, lamps and trim: a change between these kinds is a real border (motor.js).
export function spigoli(position,index,finish,{crease=CREASE,least=.07,leave=[]}={}){
  const count=position.length/3,ids=new Int32Array(count),seen=new Map(),first=[]
  for(let i=0;i<count;i++){
    const j=i*3,k=((round(position[j]*12e3)+32768)*65536+round(position[j+1]*12e3)+32768)*65536+round(position[j+2]*12e3)+32768
    let id=seen.get(k)
    if(id===undefined){id=first.length;seen.set(k,id);first.push(i)}
    ids[i]=id
  }
  seen.clear()
  const n=first.length,tris=index.length/3,normal=new Float32Array(tris*3),edges=new Map(),A=[],B=[],T=[],keep=[]
  for(let t=0;t<tris;t++){
    if(leave.includes(finish[index[t*3]*2]))continue
    const i=index[t*3]*3,j=index[t*3+1]*3,k=index[t*3+2]*3
    const ax=position[j]-position[i],ay=position[j+1]-position[i+1],az=position[j+2]-position[i+2],bx=position[k]-position[i],by=position[k+1]-position[i+1],bz=position[k+2]-position[i+2]
    const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,l=hypot(x,y,z)
    if(l<1e-10)continue
    normal[t*3]=x/l;normal[t*3+1]=y/l;normal[t*3+2]=z/l
    const v=[ids[index[t*3]],ids[index[t*3+1]],ids[index[t*3+2]]],m=finish[index[t*3]*2]
    for(let e=0;e<3;e++){
      const p=v[e],q=v[(e+1)%3]
      if(p===q)continue
      const lo=min(p,q),hi=max(p,q),key=lo*n+hi,at=edges.get(key)
      if(at===undefined){edges.set(key,A.length);A.push(lo);B.push(hi);T.push(t);keep.push(1)}
      else{
        const u=T[at]
        if(u<0)continue
        const same=normal[u*3]*normal[t*3]+normal[u*3+1]*normal[t*3+1]+normal[u*3+2]*normal[t*3+2]
        keep[at]=abs(same)<crease||finish[index[u*3]*2]!==m?1:0
        T[at]=-1
      }
    }
  }
  edges.clear()
  // Lines that hang together count together: a bolt or a letter is a short one.
  const up=new Int32Array(n).map((_,i)=>i),find=i=>{while(up[i]!==i){up[i]=up[up[i]];i=up[i]}return i}
  const long=i=>{const p=first[A[i]]*3,q=first[B[i]]*3;return hypot(position[p]-position[q],position[p+1]-position[q+1],position[p+2]-position[q+2])}
  for(let i=0;i<A.length;i++)if(keep[i])up[find(A[i])]=find(B[i])
  const sum=new Float32Array(n)
  for(let i=0;i<A.length;i++)if(keep[i])sum[find(A[i])]+=long(i)
  // A gap between two panels has four edges a few millimetres apart; a pen
  // draws one line there. The longest drawing comes first, and what runs beside
  // a line that stands already is left out.
  const list=[]
  for(let i=0;i<A.length;i++)if(keep[i]&&sum[find(A[i])]>=least)list.push(i)
  list.sort((i,j)=>sum[find(A[j])]-sum[find(A[i])])
  const CELL=.012,cells=new Map(),dots=[],out=[]
  const cell=(x,y,z)=>((Math.floor(x/CELL)+512)*1024+Math.floor(y/CELL)+512)*1024+Math.floor(z/CELL)+512
  for(const i of list){
    const p=first[A[i]]*3,q=first[B[i]]*3
    const x=position[p],y=position[p+1],z=position[p+2],L=long(i)||1e-6,dx=(position[q]-x)/L,dy=(position[q+1]-y)/L,dz=(position[q+2]-z)/L
    const mx=x+dx*L/2,my=y+dy*L/2,mz=z+dz*L/2
    let beside=false
    near:for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)for(let w=-1;w<2;w++){
      const c=cells.get(cell(mx+u*CELL,my+v*CELL,mz+w*CELL))
      if(c)for(const o of c){
        const X=mx-dots[o],Y=my-dots[o+1],Z=mz-dots[o+2],d2=X*X+Y*Y+Z*Z
        if(d2>1.3e-4)continue
        const ux=dots[o+3],uy=dots[o+4],uz=dots[o+5]
        if(abs(ux*dx+uy*dy+uz*dz)<.93)continue
        const t=X*ux+Y*uy+Z*uz
        if(d2-t*t>1.4e-6){beside=true;break near}
      }
    }
    if(beside)continue
    for(let k=0,n_=max(1,Math.ceil(L/CELL));k<n_;k++){
      const f=(k+.5)/n_*L,X=x+dx*f,Y=y+dy*f,Z=z+dz*f,key=cell(X,Y,Z),o=dots.length
      dots.push(X,Y,Z,dx,dy,dz)
      const c=cells.get(key);if(c)c.push(o);else cells.set(key,[o])
    }
    const w=min(1,max(0,(sum[find(A[i])]-least)/.6))
    out.push(x,y,z,position[q],position[q+1],position[q+2],.35+.65*w*w*(3-2*w))
  }
  return new Float32Array(out)
}
