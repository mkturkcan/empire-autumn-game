// Rays through the driver's compartment, for the generators beside this file: a tree of boxes over triangles, nearest and any hit.
// Everything in typed arrays, so that several threads can share one tree.
export function tree(pos,idx){ // pos: Float32Array xyz, idx: Uint32Array of corners
  const n=idx.length/3,cen=new Float32Array(3*n),lo=new Float32Array(3*n),hi=new Float32Array(3*n),order=new Uint32Array(n)
  for(let t=0;t<n;t++){
    order[t]=t
    for(let k=0;k<3;k++){
      const a=pos[3*idx[3*t]+k],b=pos[3*idx[3*t+1]+k],c=pos[3*idx[3*t+2]+k]
      lo[3*t+k]=Math.min(a,b,c);hi[3*t+k]=Math.max(a,b,c);cen[3*t+k]=(lo[3*t+k]+hi[3*t+k])/2
    }
  }
  // node: lo xyz, hi xyz | first child or first triangle, number of triangles (0: inner node)
  const box=new Float32Array(new SharedArrayBuffer(4*6*(2*n+2))),link=new Int32Array(new SharedArrayBuffer(4*2*(2*n+2)));let used=1
  const BINS=14,bn=new Int32Array(BINS),bl=new Float64Array(3*BINS),bh=new Float64Array(3*BINS),area=(l,h)=>{const x=h[0]-l[0],y=h[1]-l[1],z=h[2]-l[2];return x*y+y*z+z*x}
  const stack=[[0,0,n]]
  while(stack.length){
    const [at,from,to]=stack.pop(),l=[9e9,9e9,9e9],h=[-9e9,-9e9,-9e9],cl=[9e9,9e9,9e9],ch=[-9e9,-9e9,-9e9]
    for(let i=from;i<to;i++){const t=3*order[i];for(let k=0;k<3;k++){l[k]=Math.min(l[k],lo[t+k]);h[k]=Math.max(h[k],hi[t+k]);cl[k]=Math.min(cl[k],cen[t+k]);ch[k]=Math.max(ch[k],cen[t+k])}}
    for(let k=0;k<3;k++){box[6*at+k]=l[k]-1e-6;box[6*at+3+k]=h[k]+1e-6}
    const count=to-from;let best=count*area(l,h),axis=-1,cut=0
    if(count>4)for(let k=0;k<3;k++){
      const w=ch[k]-cl[k];if(w<1e-7)continue
      bn.fill(0);bl.fill(9e9);bh.fill(-9e9)
      for(let i=from;i<to;i++){const t=3*order[i],b=Math.min(BINS-1,Math.floor((cen[t+k]-cl[k])/w*BINS));bn[b]++;for(let j=0;j<3;j++){bl[3*b+j]=Math.min(bl[3*b+j],lo[t+j]);bh[3*b+j]=Math.max(bh[3*b+j],hi[t+j])}}
      const right=new Float64Array(BINS);let rl=[9e9,9e9,9e9],rh=[-9e9,-9e9,-9e9],rn=0
      for(let b=BINS-1;b>0;b--){for(let j=0;j<3;j++){rl[j]=Math.min(rl[j],bl[3*b+j]);rh[j]=Math.max(rh[j],bh[3*b+j])}rn+=bn[b];right[b]=rn?rn*area(rl,rh):0}
      let ll=[9e9,9e9,9e9],lh=[-9e9,-9e9,-9e9],ln=0
      for(let b=0;b<BINS-1;b++){for(let j=0;j<3;j++){ll[j]=Math.min(ll[j],bl[3*b+j]);lh[j]=Math.max(lh[j],bh[3*b+j])}ln+=bn[b];if(!ln||ln===count)continue;const c=ln*area(ll,lh)+right[b+1]+.5*area(l,h);if(c<best){best=c;axis=k;cut=cl[k]+w*(b+1)/BINS}}
    }
    let mid=from
    if(axis>=0){for(let i=from;i<to;i++)if(cen[3*order[i]+axis]<cut){const t=order[i];order[i]=order[mid];order[mid++]=t}}
    if(axis<0||mid===from||mid===to){
      if(count<=8){link[2*at]=from;link[2*at+1]=count;continue}
      let k=0;for(let j=1;j<3;j++)if(ch[j]-cl[j]>ch[k]-cl[k])k=j
      const part=order.subarray(from,to).slice().sort((a,b)=>cen[3*a+k]-cen[3*b+k]);order.set(part,from);mid=(from+to)>>1
    }
    const a=used;used+=2;link[2*at]=a;link[2*at+1]=0;stack.push([a,from,mid],[a+1,mid,to])
  }
  // The triangles in the order of the leaves: corner, two sides.
  const tri=new Float32Array(new SharedArrayBuffer(4*9*n)),name=new Uint32Array(new SharedArrayBuffer(4*n))
  for(let i=0;i<n;i++){const t=order[i],a=3*idx[3*t],b=3*idx[3*t+1],c=3*idx[3*t+2];name[i]=t;for(let k=0;k<3;k++){tri[9*i+k]=pos[a+k];tri[9*i+3+k]=pos[b+k]-pos[a+k];tri[9*i+6+k]=pos[c+k]-pos[a+k]}}
  return {box,link,tri,name}
}
const pile=new Int32Array(128)
export const hit={t:0,i:-1,u:0,v:0}
// Nearest hit up to `far` (any=true: the first one found). skip(name) → true lets a triangle through.
export function cast(T,ox,oy,oz,dx,dy,dz,far=1e9,any=false,skip=null){
  const {box,link,tri,name}=T,ix=1/dx,iy=1/dy,iz=1/dz;let top=0,at=0,best=far;hit.i=-1
  for(;;){
    const c=link[2*at+1]
    if(c){
      for(let i=link[2*at],e=i+c;i<e;i++){
        const o=9*i,e1x=tri[o+3],e1y=tri[o+4],e1z=tri[o+5],e2x=tri[o+6],e2y=tri[o+7],e2z=tri[o+8]
        const px=dy*e2z-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y-dy*e2x,det=e1x*px+e1y*py+e1z*pz
        if(det>-1e-14&&det<1e-14)continue
        const inv=1/det,tx=ox-tri[o],ty=oy-tri[o+1],tz=oz-tri[o+2],u=(tx*px+ty*py+tz*pz)*inv;if(u<0||u>1)continue
        const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,v=(dx*qx+dy*qy+dz*qz)*inv;if(v<0||u+v>1)continue
        const t=(e2x*qx+e2y*qy+e2z*qz)*inv;if(t<=1e-6||t>=best||skip&&skip(name[i]))continue
        best=t;hit.t=t;hit.i=name[i];hit.u=u;hit.v=v;if(any)return true
      }
      if(!top)break;at=pile[--top];continue
    }
    const a=link[2*at],b=a+1;let ta=-1,tb=-1
    {const o=6*a,x0=(box[o]-ox)*ix,x1=(box[o+3]-ox)*ix,y0=(box[o+1]-oy)*iy,y1=(box[o+4]-oy)*iy,z0=(box[o+2]-oz)*iz,z1=(box[o+5]-oz)*iz
      const n=Math.max(Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1),0),f=Math.min(Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1),best);if(n<=f)ta=n}
    {const o=6*b,x0=(box[o]-ox)*ix,x1=(box[o+3]-ox)*ix,y0=(box[o+1]-oy)*iy,y1=(box[o+4]-oy)*iy,z0=(box[o+2]-oz)*iz,z1=(box[o+5]-oz)*iz
      const n=Math.max(Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1),0),f=Math.min(Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1),best);if(n<=f)tb=n}
    if(ta>=0&&tb>=0){if(ta<=tb){pile[top++]=b;at=a}else{pile[top++]=a;at=b}}
    else if(ta>=0)at=a
    else if(tb>=0)at=b
    else{if(!top)break;at=pile[--top]}
  }
  return hit.i>=0
}
