// Vicinanza • how far the road is, and which stretch of it. The ground of a
// real road is drawn twice: in chunks beside the road (rilievo.js) and as one
// wide mesh of the 20 m survey grid (real-far.js). Both must agree to the
// metre on where the one ends and the other begins, so both ask here.
// One raster on the lattice of that grid, filled on first use; no DOM, runs
// in the scenery worker too.
import {real,roadPoint,sidePoint,farHeight,LENGTH,CHUNK} from './route.js'
import {Vector3} from 'three'

const {abs,ceil,floor,hypot,max,min,round}=Math
// Metres from the road at which the wide ground takes over from the chunks.
export const TAKE=150
// Chunks run on along the straight extension past both ends of the road.
const PAST=1600,REACH=240
// First and last chunk to build. Past its data the road runs on straight and
// level (route.js); where that would hang in the air there is no road and no
// chunk: beyond the summit of Whiteface stood a wall of ground 190 m high.
export const built=(()=>{
  if(!real?.far)return [-1e9,1e9]
  const p=new Vector3(),hangs=d=>{roadPoint(d,0,0,p);return p.y-farHeight(p.x,p.z)>25}
  let a=0,b=floor(real.length/CHUNK)
  while(a>-PAST/CHUNK&&!hangs((a-1)*CHUNK)&&!hangs((a-.5)*CHUNK))a--
  while((b+1)*CHUNK<LENGTH+PAST&&!hangs((b+2)*CHUNK)&&!hangs((b+1.5)*CHUNK))b++
  return [a,b]
})()
const FIRST=max(-PAST,built[0]*CHUNK),FINAL=min(LENGTH+PAST,(built[1]+1)*CHUNK)
let R=null
export function raster(){
  if(R||!real?.far)return R
  const {x0,z0,step,w,h}=real.far,away=new Float32Array(w*h).fill(1e3),at=new Float32Array(w*h).fill(-1e5),k=ceil(REACH/step),p=new Vector3()
  for(let d=FIRST;d<=FINAL;d+=5){
    roadPoint(d,0,0,p)
    const u=(p.x-x0)/step,v=(p.z-z0)/step
    for(let j=max(0,ceil(v-k));j<=min(h-1,v+k);j++)for(let i=max(0,ceil(u-k));i<=min(w-1,u+k);i++){
      const r=hypot(i-u,j-v)*step,q=j*w+i
      if(r<away[q]&&r<REACH){away[q]=r;at[q]=d}
    }
  }
  return R={x0,z0,step,w,h,away,at}
}
// The nearest point of the road: r metres away, at station d, l the same
// distance with the side as its sign. Far from any road r is 1e3.
const a=new Vector3(),b=new Vector3()
export function toRoad(x,z,out={}){
  const g=raster(),i=round((x-g.x0)/g.step),j=round((z-g.z0)/g.step)
  out.r=out.l=1e3;out.d=-1e5
  if(i<0||j<0||i>=g.w||j>=g.h)return out
  let d=g.at[j*g.w+i]
  if(d<-9e4)return out
  const far=d=>{roadPoint(d,0,0,a);return hypot(a.x-x,a.z-z)}
  let r=far(d)
  for(const s of [16,8,4,2,1,.5])for(let n=0;n<9;n++){const p=d+s>FINAL?1e9:far(d+s),m=d-s<FIRST?1e9:far(d-s);if(p<r){r=p;d+=s}else if(m<r){r=m;d-=s}else break}
  roadPoint(d,0,0,a);roadPoint(d,1,0,b)
  out.d=d;out.r=r;out.l=(b.x-a.x)*(x-a.x)+(b.z-a.z)*(z-a.z)<0?-r:r
  return out
}
// Smooth distance alone, for the seam (bilinear on the lattice).
export function away(x,z){
  const g=raster(),u=min(g.w-1.001,max(0,(x-g.x0)/g.step)),v=min(g.h-1.001,max(0,(z-g.z0)/g.step)),i=floor(u),j=floor(v),s=u-i,t=v-j,q=g.away,k=j*g.w+i
  return (q[k]*(1-s)+q[k+1]*s)*(1-t)+(q[k+g.w]*(1-s)+q[k+g.w+1]*s)*t
}
// The same without the limit of REACH: metres to the road from anywhere (past 240 m a sum of steps from point to point, some hundredths too much).
let W=null
export function distante(x,z){
  const g=raster(),{w,h,step}=g
  if(!W){
    W=g.away.slice();const s=step,t=step*Math.SQRT2
    for(let k=0;k<w*h;k++){const i=k%w;let v=W[k];if(v<REACH)continue;v=1e5;if(i)v=min(v,W[k-1]+s);if(k>=w){v=min(v,W[k-w]+s);if(i)v=min(v,W[k-w-1]+t);if(i<w-1)v=min(v,W[k-w+1]+t)}W[k]=v}
    for(let k=w*h-1;k>=0;k--){const i=k%w;let v=W[k];if(v<REACH)continue;if(i<w-1)v=min(v,W[k+1]+s);if(k<w*(h-1)){v=min(v,W[k+w]+s);if(i<w-1)v=min(v,W[k+w+1]+t);if(i)v=min(v,W[k+w-1]+t)}W[k]=v}
  }
  const a=(x-g.x0)/step,b=(z-g.z0)/step,u=min(w-1.001,max(0,a)),v=min(h-1.001,max(0,b)),i=floor(u),j=floor(v),s=u-i,t=v-j,k=j*w+i
  return (W[k]*(1-s)+W[k+1]*s)*(1-t)+(W[k+w]*(1-s)+W[k+w+1]*s)*t+hypot(a-u,b-v)*step
}
// The rows of the chunk mesh lie along world x beyond 32 m (route.js
// sidePoint). Where the road itself runs that way they fall onto each other
// and leave the slope above and below it open. True if a row passes here;
// at gets its station and offset.
const STEP=2,SPREAD=32
let rows=null
export function rowAt(x,z,near,reach,at={}){
  if(!rows){
    const n=ceil((LENGTH+2*PAST)/STEP)+1;rows={n,x:[new Float32Array(n),new Float32Array(n)],z:[new Float32Array(n),new Float32Array(n)]}
    for(let i=0;i<n;i++)for(const s of [0,1]){sidePoint(-PAST+i*STEP,s?SPREAD:-SPREAD,0,a);rows.x[s][i]=a.x;rows.z[s][i]=a.z}
  }
  if(near.r<SPREAD-1){at.d=near.d;at.l=near.l;return true}
  // a row far along the road belongs to another leg, whose own ground is
  // lowered here
  const span=40+1.2*near.r,lo=max(ceil((FIRST+PAST)/STEP),floor((near.d-span+PAST)/STEP)),hi=min(rows.n-2,floor((FINAL+PAST)/STEP)-1,ceil((near.d+span+PAST)/STEP))
  let best=1e9
  for(const s of [0,1]){
    const X=rows.x[s],Z=rows.z[s],side=s?1:-1
    for(let i=lo;i<=hi;i++){
      const p=Z[i],q=Z[i+1]
      if(p<q?z<p||z>q:z<q||z>p)continue
      const t=abs(q-p)<1e-6?0:(z-p)/(q-p),e=side*(x-X[i]-(X[i+1]-X[i])*t)
      if(e<0||e>reach-SPREAD||e>=best)continue
      best=e;at.d=-PAST+(i+t)*STEP;at.l=side*(SPREAD+e)
    }
  }
  return best<1e9
}
