// The racing line of a real road: the path between the edge lines that turns
// least, found once per road when the first race starts (about 15 ms). Out
// wide before a corner, in to the apex, out again. Rivals, the title drive
// and the checks all follow it.
//   lineAt(d)   metres right of the centreline
//   leanAt(d)   how fast that changes, m per m along the road
//   bendAt(d)   curvature of the path itself, 1/m, right-handers positive
import {curve,LENGTH,PAVE,SPAN,clamp,ranges,towns,bridges} from './route.js'

const {abs,max,min}=Math
const H=4,PAD=30              // sample spacing and run-in samples at both ends
// Room for the centre of the car: half a car plus a hand's breadth from the
// edge line; a little less in villages, where the kerb and people are close.
const reach=d=>min(2.6*SPAN,PAVE-1.42)-(ranges(d,towns,20)?.35:0)-(ranges(d,bridges,10)?.2:0)
let line=null
function relax(k,w,l,h,rounds,pull){
  // Projected over-relaxation of sum (k+l'')^2 + pull*l^2 with |l|<=w.
  const n=l.length,h2=h*h,h4=h2*h2,hess=6/h4+pull
  const bend=i=>i<1||i>n-2?0:k[i]+(l[i-1]-2*l[i]+l[i+1])/h2
  for(let r=0;r<rounds;r++){
    const back=r&1
    for(let q=2;q<n-2;q++){
      const i=back?n-1-q:q
      const g=(bend(i-1)-2*bend(i)+bend(i+1))/h2+pull*l[i]
      l[i]=clamp(l[i]-1.55*g/hess,-w[i],w[i])
    }
  }
}
export function racingLine(){
  if(line)return line
  // Coarse to fine: long corners settle at 16 m, the apex at 4 m.
  let l=null
  for(const step of [32,16,8,4]){
    const n=Math.ceil(LENGTH/step)+2*PAD*H/step+1|0,d0=-PAD*H
    const k=new Float64Array(n),w=new Float64Array(n),next=new Float64Array(n)
    for(let i=0;i<n;i++){
      const d=d0+i*step
      let s=0
      for(let j=-2;j<=2;j++)s+=curve(d+j*step/4)
      k[i]=s/5
      w[i]=reach(d)
      if(l){const u=i/2,a=min(l.length-1,Math.floor(u)),b=min(l.length-1,a+1);next[i]=clamp(l[a]+(l[b]-l[a])*(u-a),-w[i],w[i])}
    }
    relax(k,w,next,step,step>8?500:step>4?260:120,2e-9)
    l=next
  }
  const n=l.length,lean=new Float64Array(n),bend=new Float64Array(n)
  for(let i=1;i<n-1;i++)lean[i]=(l[i+1]-l[i-1])/(2*H)
  for(let i=2;i<n-2;i++){
    // The path's own radius, smoothed over 12 m as a car feels it.
    let k=0
    for(let j=-1;j<=1;j++)k+=curve(-PAD*H+(i+j)*H)+(l[i+j-1]-2*l[i+j]+l[i+j+1])/(H*H)
    k/=3
    bend[i]=k/max(.6,1-l[i]*curve(-PAD*H+i*H))
  }
  return line={l,lean,bend}
}
const read=(a,d)=>{const u=clamp(d/H+PAD,0,a.length-1.001),i=Math.floor(u);return a[i]+(a[i+1]-a[i])*(u-i)}
export const lineAt=d=>read(racingLine().l,d)
export const leanAt=d=>read(racingLine().lean,d)
export const bendAt=d=>read(racingLine().bend,d)
// How far off the line a car is, 0 on it .. 1 a metre and a half away: there
// the road's own curve counts.
export const offLine=(d,l)=>clamp((abs(l-lineAt(d))-.35)/1.2,0,1)
