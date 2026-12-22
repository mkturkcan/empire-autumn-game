// Livello • how high the water of the small brooks stands, and which ground lies
// under it. The brooks are drawn from here (torrente.js), and the wood asks before
// a tree is planted (scatter.js, also in the scenery worker: no GPU, no DOM).
import {real,otherRoad} from './route.js'
import {suolo} from './suolo.js'
const clamp=(v,a,b)=>v<a?a:v>b?b:v
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
// Where the road was cut into the slope, the surveyed line of a brook hung
// metres over the drawn ground: set it down, always downhill.
export function settle(r){
  if((r.width??3)>=5)return r
  // (Bastion Falls is cut to the course it has: salto.js)
  const cut=r.pts.map(q=>r.name==='Spruce Creek'&&Math.hypot(q[0]-645,q[2]+5019)<58)
  // The survey cannot see a channel two metres wide: the drawn ground humps up
  // across it here and there, and the brook ran on below the lawn. Water stands
  // in every hollow until it runs over its lowest edge: from the mouth upward
  // no point lies lower than the next hump. (A bank higher than a metre is a
  // road: there it goes through the pipe.)
  const p=r.pts,n=p.length,near=p.map(q=>smooth(24,48,otherRoad(q[0],q[2],-1e9,0,48).dist)),fill=p.map(q=>q[1])
  for(let i=n-1;i>=0;i--)if(!cut[i]){
    const a=p[Math.max(0,i-1)],b=p[Math.min(n-1,i+1)],m=Math.hypot(b[0]-a[0],b[2]-a[2])||1,dx=(b[0]-a[0])/m,dz=(b[2]-a[2])/m;let g=1e9
    for(const t of [-1.2,-.6,0,.6,1.2])g=Math.min(g,suolo(p[i][0]-dz*t,p[i][2]+dx*t))
    fill[i]=Math.max(g+.14,Math.min(p[i][1],g+.27+.33*near[i]),Math.min(cut[i+1]?-1e9:fill[i+1]??-1e9,g+1.05))
  }
  let low=1e9
  return {...r,pts:p.map((q,i)=>{
    // Near the road the ground is drawn finely enough for a knee-deep brook;
    // far off a deeper one keeps it from sinking out of sight.
    const y=cut[i]?Math.min(q[1],low,suolo(q[0],q[2])+.27+.33*near[i]):Math.min(low,fill[i]);low=y
    return Math.abs(y-q[1])>.01?[q[0],y,...q.slice(2)]:q
  })}
}
// Is this ground under the water of a brook? A brook fills the hollow it lies in and
// is up to twice as wide there as on the map: birches with all their leaves stood in it.
let cells=null
export function sommerso(x,z){
  if(!real)return false
  if(!cells){
    cells=new Map()
    for(const r of real.rivers||[]){
      const half=(r.width??3)/2;if(half>4||!(r.pts?.length>2))continue
      const p=settle(r).pts
      for(let i=1;i<p.length;i++){const k=Math.floor((p[i-1][0]+p[i][0])/16)*65536+Math.floor((p[i-1][2]+p[i][2])/16);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p[i-1],p[i],(half+1.1)*(1.9+.4/half))}
    }
  }
  const i=Math.floor(x/8),j=Math.floor(z/8);let most=-1e9
  for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){
    const s=cells.get((i+a)*65536+j+b);if(!s)continue
    for(let k=0;k<s.length;k+=3){
      const A=s[k],B=s[k+1],dx=B[0]-A[0],dz=B[2]-A[2],t=clamp(((x-A[0])*dx+(z-A[2])*dz)/(dx*dx+dz*dz||1),0,1)
      if(Math.hypot(x-A[0]-dx*t,z-A[2]-dz*t)<s[k+2])most=Math.max(most,A[1]+(B[1]-A[1])*t)
    }
  }
  return most>-1e8&&suolo(x,z)<most-.02
}
