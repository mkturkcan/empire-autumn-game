// The road is a triangulated ribbon. Project its surveyed vertices into
// the reflected camera, rather than spending fill on ground under the
// horizon which can never be sampled. For all w > 0, y/w takes its maximum
// at a vertex. Verify the inequality for vertices behind the camera too:
// a triangle crossing the eye plane must also satisfy y <= upper * w.
export function reflectionBand(chunks,projection,height){
  const m=projection.elements
  let upper=-1,cap=Infinity
  for(const g of chunks.values()){
    const data=g.userData.asphalt
    if(!g.visible||!data)continue
    for(let i=0;i<data.length;i+=3){
      const x=data[i],y=data[i+1],z=data[i+2]
      const w=m[3]*x+m[7]*y+m[11]*z+m[15]
      const v=m[1]*x+m[5]*y+m[9]*z+m[13]
      if(w>0){
        if(v>w*upper)upper=v/w
      }else if(v>w*cap||w===0){
        if(w===0&&v>0)return height
        if(w<0)cap=v/w
      }
    }
    if(upper>.868||cap<upper)return height
  }
  // 6.1% for the largest ripple excursion plus a conservatively rounded
  // mip footprint and camera jitter. Only the moving view needs scissoring.
  return Math.min(height,Math.max(1,Math.ceil((upper*.5+.572)*height)+40))
}

// Where across the picture anybody looks into the map. The road's program follows its own mirrored ray for 38 m (ricca.js, surface.js): the same here for both
// edges of the pavement and for the aprons beside it, stretch by stretch. out: for each of its bands of rows, from the feet of the viewer to the horizon, the
// left and the right end in 0…1, with a rim for ripples, streaks and the coarser octaves; 2, -1 where nobody looks.
const ACROSS=7
export function roadSpan(chunks,projection,eye,out,rows,rim=.035){
  const m=projection.elements,N=out.length/2,at=new Float64Array(3)
  for(let j=0;j<N;j++){out[2*j]=2;out[2*j+1]=-1}
  const spot=(p,n,i)=>{
    let x=p[i]-eye.x,y=p[i+1]-eye.y,z=p[i+2]-eye.z;const l=1/Math.sqrt(x*x+y*y+z*z+1e-9),k=2*l*(x*n[i]+y*n[i+1]+z*n[i+2])
    x=p[i]+38*(x*l-k*n[i]);y=p[i+1]+38*(y*l-k*n[i+1]);z=p[i+2]+38*(z*l-k*n[i+2])
    const w=m[3]*x+m[7]*y+m[11]*z+m[15];at[2]=w>.01?1:0
    if(at[2]){at[0]=(m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5+.5;at[1]=(m[1]*x+m[5]*y+m[9]*z+m[13])/w*.5+.5}
  }
  const wide=(j,a,b)=>{if(a<out[2*j])out[2*j]=a;if(b>out[2*j+1])out[2*j+1]=b}
  const line=(a,b,c,d)=>{
    if(b>d){let q=a;a=c;c=q;q=b;b=d;d=q}
    const j0=Math.min(N-1,Math.max(0,Math.floor(b*N))),j1=Math.min(N-1,Math.max(0,Math.floor(d*N))),k=d-b>1e-6?(c-a)/(d-b):0
    for(let j=j0;j<=j1;j++){
      const p=k?a+k*(Math.min(d,Math.max(b,j/N))-b):a,q=k?a+k*(Math.min(d,Math.max(b,(j+1)/N))-b):c
      wide(j,Math.min(p,q),Math.max(p,q))
    }
  }
  const run=(p,n,from,to,step)=>{
    let a=0,b=0,had=-1
    for(let i=from;i<to;i+=step){
      spot(p,n,3*i)
      if(had<0){if(at[2])line(at[0],at[1],at[0],at[1])}
      else if(had&&at[2])line(a,b,at[0],at[1])
      // (it goes on under the viewer: from there to his feet everything counts)
      else if(had||at[2]){const j1=Math.min(N-1,Math.max(0,Math.floor((had?b:at[1])*N)));for(let j=0;j<=j1;j++)wide(j,0,1)}
      a=at[0];b=at[1];had=at[2]
    }
  }
  for(const g of chunks.values()){
    if(!g.visible||!g.userData.asphalt)continue
    const road=g.userData.strada??=g.children.find(o=>o.name==='road'),p=road?.geometry.attributes.position.array,n=road?.geometry.attributes.normal?.array
    if(!n)return false
    const s=road.geometry.boundingSphere,off=s?Math.hypot(s.center.x-eye.x,s.center.z-eye.z)-s.radius:0;if(off>900)continue // (from there on the road mirrors nothing)
    const strip=ACROSS*rows,all=p.length/3,step=ACROSS*(off>60?5:1) // (far off every fifth row: ten metres of road are straight enough)
    run(p,n,0,strip,step);run(p,n,ACROSS-1,strip,step)
    for(let i=strip+1;i<all;i+=3)run(p,n,i,i+2,1)
  }
  // Two bands up and down, and the rim.
  const lo=[],hi=[];for(let j=0;j<N;j++){lo[j]=out[2*j];hi[j]=out[2*j+1]}
  for(let j=0;j<N;j++){
    let a=2,b=-1;for(let k=Math.max(0,j-2);k<=Math.min(N-1,j+2);k++){a=Math.min(a,lo[k]);b=Math.max(b,hi[k])}
    out[2*j]=a>1.5?2:a-rim;out[2*j+1]=a>1.5?-1:b+rim
  }
  return true
}
