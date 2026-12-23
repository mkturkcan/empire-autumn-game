// Varco (a gap): from where one sees the wreck.
//
// The camera of a crash (incident.js) stands some six metres beside the car and knew nothing of the wood. A car that had left the road lay behind a shrub, or
// the lens stood inside one. Now three lines, to nose, middle and tail of the car, are asked for what stands in them: trunks, poles, walls and rocks
// (solidi.js), the shrubs of the wood's edge (scatter.js), the ground itself. Where they are free the camera stays exactly where it was. If not, it goes round,
// up or back to the road and draws nearer with the lens, as little as is needed.
import {PerspectiveCamera,Vector3} from 'three'
import {orbitCamera} from './orbit.js'
import {impactView} from './incident.js'
import {CHUNK} from './route.js'
import {CESPO,STRIDE} from './scatter.js'
import {suolo} from './suolo.js'
const {abs,atan,exp,floor,hypot,max,min,tan,PI}=Math
const prova=new PerspectiveCamera(),avanti=new Vector3(),lista=[]
// Points on the way from the lens to the car, and how much a thing there spoils the picture: next to the lens it hides everything, beside the car a bit of it
// (that may be the very tree it ran into).
const passi=[[0,4,.6],[.07,2.6,.4],[.16,1.8,.3],[.28,1.3,.25],[.42,1.1,.2],[.56,.8,.15],[.7,.45,.1]]

// How much stands before the car: 0 a free view. eye: the lens; car: {x,y,z, ax,az: which way it points}.
export function ostacoli(eye,car,things,enough=1e9){
  let sum=0
  for(const q of things){
    if(sum>enough)break
    let worst=0
    for(let e=-1;e<2;e++){
      const x=car.x+car.ax*1.6*e-eye.x,y=car.y+.6-eye.y,z=car.z+car.az*1.6*e-eye.z
      let most=0
      for(const [t,weight,room] of passi){
        const h=eye.y+y*t;if(h>q.y1+room||h<q.y0-room)continue
        const dx=eye.x+x*t-q.x,dz=eye.z+z*t-q.z
        const off=q.hx===undefined?hypot(dx,dz)-q.r:hypot(max(0,abs(dx*q.c+dz*q.s)-q.hx),max(0,abs(dz*q.c-dx*q.s)-q.hz))
        if(off<room)most=max(most,weight*min(1,1-off/room))
      }
      worst+=most
    }
    sum+=worst/3
  }
  return sum
}
// The ground between lens and car.
export function terreno(eye,car){
  let sum=0
  for(const [t,weight] of passi){
    const x=eye.x+(car.x-eye.x)*t,z=eye.z+(car.z-eye.z)*t,h=eye.y+(car.y+.7-eye.y)*t-suolo(x,z)
    sum=max(sum,weight*max(0,min(1,((t?.2:.6)-h)/.3)))
  }
  return sum
}
// The three forms of a shrub at size one (cespo.js: whips, young beeches and oaks, low mounds): 70 % of the leaves are nearer to the stem than LARGO, 90 % lower
// than ALTO. What sticks out farther hides nothing.
const LARGO=[.85,.75,.64],ALTO=[1.9,2.3,.7]
// What stands within reach of a wreck.
export function intorno(g,s,x,z,reach=15){
  lista.length=0
  if(s.solidi?.near)for(const q of s.solidi.near(x,z,reach))lista.push(q)
  const grove=g.landscape?.grove
  if(grove&&g.nature?.brush)for(let k=floor((s.d-reach)/CHUNK);k<=floor((s.d+reach)/CHUNK);k++){
    const a=grove.get(k);if(!a)continue
    for(let i=0;i<a.length;i+=STRIDE){
      const form=a[i+19]-CESPO;if(!(form>=0&&form<3)||hypot(a[i+12]-x,a[i+14]-z)>=reach)continue
      const w=hypot(a[i],a[i+1],a[i+2]),h=hypot(a[i+4],a[i+5],a[i+6]);lista.push({x:a[i+12],z:a[i+14],r:LARGO[form]*w,y0:a[i+13]-.3,y1:a[i+13]+ALTO[form]*h})
    }
  }
  return lista
}
// The view with a turn a, a rise p and the way k times as far (the lens is as much longer).
function volta(v,{a,p,k}){v.azimuth+=a;v.pitch=min(1.2,v.pitch+p);v.radius*=k;v.fov=360/PI*atan(tan(v.fov*PI/360)/k**.85);return v}
// All places it may choose from, the least effort first: turned by a, risen by p, k times as far, on the other side of the car.
const luoghi=[]
for(const other of [false,true])for(const a of [0,.35,-.35,.7,-.7,1.05,-1.05])for(const p of [0,.17,.36,.6])for(const k of [1,1.35,1.75])
  luoghi.push({a,p,k,other,effort:.13*abs(a)/.35+.2*p/.17+.22*(k-1)/.35+(other?.45:0)})
luoghi.sort((x,y)=>x.effort-y.effort)
const vista={}
// The best place for this moment. sides: may it change to the other side of the car?
export function scegli(s,car,things,sides=true){
  const own=s.incident.side
  let best=luoghi[0],cost=1e9
  for(const q of luoghi){
    if(q.effort>=cost)break // (whatever follows is farther off than the best is hidden)
    if(q.other&&!sides)continue
    s.incident.side=q.other?-own:own
    orbitCamera(prova,s,car,volta(Object.assign(vista,impactView(s)),q))
    let blocked=ostacoli(prova.position,car,things,(cost-q.effort)/1.6)
    if(q.effort+1.6*blocked<cost)blocked+=terreno(prova.position,car)
    if(!q.effort&&blocked<.2)break // nothing in the way of the usual one: it stays where it is
    if(q.effort+1.6*blocked<cost){cost=q.effort+1.6*blocked;best=q}
  }
  s.incident.side=own
  return best
}
// Once per picture of a crash: the view of incident.js, moved to where one sees the car.
export function varco(g,s,view){
  const v=s.incident;if(!view||view!==v||!g.car)return view
  const p=g.car.position,t=s.wreckTime
  let q=v.varco
  if(!q||t-q.asked>.2&&hypot(p.x-q.x,p.z-q.z)>.5||t<q.asked){
    avanti.set(0,0,-1).transformDirection(g.car.matrixWorld);const l=hypot(avanti.x,avanti.z)||1,car={x:p.x,y:p.y,z:p.z,ax:avanti.x/l,az:avanti.z/l}
    const best=scegli(s,car,intorno(g,s,p.x,p.z),!q||t<q.asked)
    if(!q||t<q.asked){q=v.varco={a:best.a,p:best.p,k:best.k,last:t};if(best.other)v.side=-v.side}
    q.to=best;q.asked=t;q.x=p.x;q.z=p.z
    impactView(s)
  }
  // the first place is a cut anyway; after that the camera glides
  const f=1-exp(-4*max(0,t-q.last));q.last=t
  q.a+=(q.to.a-q.a)*f;q.p+=(q.to.p-q.p)*f;q.k+=(q.to.k-q.k)*f
  return volta(v,q)
}
