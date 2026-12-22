// Corsie • where cars park along the kerb of a village street: bays that the map
// draws on the road itself (real.pads). The kerb steps back there (piazzali.js,
// cordoli.js), and the white edge line stops: it ran on under the parked cars,
// half of each stood in the lane (road.js). Plain data, for the scenery worker too.
import {real,roadPoint,PAVE,SPAN} from './route.js'
import {suolo} from './suolo.js'
import {toRoad} from './vicinanza.js'
const {min,max,ceil,floor,hypot}=Math,E=4.585*SPAN,quota=l=>l<E?-.00117*(l/SPAN)**2:-.00117*4.585*4.585-.01*(l-E)
// Main Street of Bolton Landing: cars stand along the shops, the map just draws no bays there. [side,from,to]
const LUNGO_STRADA={ny9n:[[-1,4724,4832],[-1,4906,4992]]}
// an outline with its corners rounded off
export const smussa=(R,r)=>{const o=[],n=R.length;R.forEach((q,i)=>{
  const p=R[(i+n-1)%n],t=R[(i+1)%n],a=hypot(p[0]-q[0],p[1]-q[1])||1,b=hypot(t[0]-q[0],t[1]-q[1])||1,k=min(r,a*.42,b*.42)
  if(k<.3||((p[0]-q[0])*(t[0]-q[0])+(p[1]-q[1])*(t[1]-q[1]))/(a*b)<-.985){o.push(q);return}
  const A=[q[0]+(p[0]-q[0])*k/a,q[1]+(p[1]-q[1])*k/a],B=[q[0]+(t[0]-q[0])*k/b,q[1]+(t[1]-q[1])*k/b]
  for(let j=0;j<=5;j++){const u=j/5,v=1-u;o.push([v*v*A[0]+2*u*v*q[0]+u*u*B[0],v*v*A[1]+2*u*v*q[1]+u*u*B[1]])}});return o}
let lista=null
// is the verge no higher than the road where the lane would lie?
const basso=(d,s,m)=>[4.7,5.1].every(l=>{const o=roadPoint(d,s*l*SPAN,0),g=suolo(o.x,o.z);return g>-1e8&&g-o.y<quota(l*SPAN)+m})
// All of them: {side,d0,d1}. As far as the verge is no higher than the road.
export function corsie(){
  if(lista)return lista
  lista=[]
  for(const p of real?.pads||[]){if(!(p.p?.length>2)||p.striscia)continue
    const V=smussa(p.p.map(q=>[q[0],q[2]]),2.6).map(q=>toRoad(q[0],q[1],{}))
    if(!(max(...V.map(q=>q.r))<PAVE+1.7))continue
    const s=Math.sign(V[0].l),da=ceil(min(...V.map(q=>q.d))),db=floor(max(...V.map(q=>q.d))),pari=d=>basso(d,s,.012)
    let d0=0,d1=0;for(let d=da,a=da;d<=db+1;d++)if(d>db||!pari(d)){if(d-a>d1-d0){d0=a;d1=d-1}a=d+1}
    p.baia={side:s,d0,d1};if(d1-d0>9)lista.push(p.baia)}
  for(const [s,da,db] of LUNGO_STRADA[real?.id]||[])for(let d=da,a=da;d<=db+1;d++)if(d>db||!basso(d,s,.016)){if(d-1-a>11)lista.push({side:s,d0:a,d1:d-1});a=d+1}
  return lista
}
export const corsia=(d,s)=>corsie().some(b=>b.side===s&&d>b.d0-1&&d<b.d1+1)
