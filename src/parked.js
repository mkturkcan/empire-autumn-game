// Parked cars in the villages. They stand off the travelled way, in the
// gaps between houses and on empty lots, on the walk-side apron between the
// lamp line (l 5.4-5.7) and the facades (l >= 8.3): all four wheels on the
// apron plane, aligned with the road and facing the traffic of their side.
// The kerb barrier (src/contact.js roadWidth, |l| < 4.7) keeps every car and
// AI line away from them, so they need no collision. A State Police cruiser
// waits at the entry of the first village of each region, facing oncoming
// traffic with its light bar flashing; a school bus stands in Lake Placid.
// Scenery only: no traffic logic. The layout is read from src/villages.js
// once the villages have loaded.
import {Motor} from './motor.js'
import {models,localTint,plateSeed,shapes,mano} from './fleet.js'
import {towns,roadPoint,heading,grade,bank,random} from './route.js'
import {villageLayout} from './villages.js'

const LANE=6.92,APRON=4.616,RISE=.037
const pavement=l=>.124+Math.max(0,Math.min(.202,(Math.abs(l)-APRON)*RISE))
const shops=new Set(['Bottega','Pane','Fiori','Luna','DuePini','Gelato','Cicli','Albergo','Alba'])
const flat=new Set(['drain','leaves'])
const indexOf=file=>models.findIndex(m=>m.file===file)
const trooper=indexOf('trooper'),bus=indexOf('bus')
const kinds=['sedan','sedan','trillium','suv','suv','crew','crew','3','4'].map(indexOf)
const lengthOf=v=>shapes[models[v]?.file]?.length??4.8

// Free stretches of apron along one side of a village: outside every house
// frontage and clear of furniture standing between the lamps and facades.
function freeSpans(a,b,side,items,plots){
  const blocked=[]
  for(const p of plots)if(Math.sign(p.l)===side&&p.d>a-20&&p.d<b+20)blocked.push([p.d-p.width*.5-.6,p.d+p.width*.5+.6])
  for(const t of items){
    if(Math.sign(t.l)!==side||flat.has(t.id)||t.d<a-20||t.d>b+20)continue
    const l=Math.abs(t.l)
    if(l>5.2&&l<8.9)blocked.push([t.d-1.6,t.d+1.6])
  }
  blocked.sort((x,y)=>x[0]-y[0])
  const free=[]
  let at=a+8
  for(const [s,e] of blocked){
    if(s>at)free.push([at,Math.min(s,b-8)])
    at=Math.max(at,e)
  }
  if(at<b-8)free.push([at,b-8])
  return free.filter(([s,e])=>e-s>0)
}
function layout(items,plots){
  const list=[]
  const rng=random(0x7a12c)
  const regionOf=d=>Math.floor(d/4000)
  const policed=new Set()
  for(const [i,[a,b]] of towns.entries()){
    let count=0
    const cap=3+Math.floor(rng()*3)
    for(const side of [1,-1]){
      const spans=freeSpans(a,b,side,items,plots)
      // Prefer the lots beside shops: clusters near stores.
      const near=([s,e])=>plots.some(p=>Math.sign(p.l)===side&&Math.abs(p.d-(s+e)*.5)<16&&items.some(t=>t.d===p.d&&shops.has(t.id)))
      spans.sort((x,y)=>(near(y)?1:0)-(near(x)?1:0))
      for(const [s,e] of spans){
        if(trooper>=0&&!policed.has(regionOf(a))&&e-s>6){
          policed.add(regionOf(a))
          // Facing oncoming traffic at the village entry.
          list.push(entry(trooper,s+3.4,side,-side,rng,true))
          continue
        }
        if(bus>=0&&i===2&&e-s>12.5&&!list.some(t=>t.variant===bus)){
          list.push(entry(bus,(s+e)*.5,side,side,rng))
          continue
        }
        let d=s+.4
        while(count<cap){
          const v=kinds[Math.floor(rng()*kinds.length)],half=lengthOf(v)*.5
          if(d+2*half>e-.4)break
          if(rng()<.75){list.push(entry(v,d+half,side,side,rng));count++}
          d+=2*half+1.1+rng()*1.6
        }
        if(count>=cap)break
      }
    }
  }
  return list.sort((x,y)=>x.d-y.d)
}
function entry(variant,d,side,sign,rng,beacon=false){
  const id=models[variant].physics
  return {id,variant,d,l:side*LANE,side,sign,yaw:(rng()-.5)*.02,tint:localTint(id,variant,Math.floor(rng()*8)),
    plate:plateSeed(d,side+3),speed:0,travel:rng()*40,steer:0,brake:0,pitch:0,roll:0,active:true,parked:true,beacon}
}
export let parked=[]

// Renderer hook: keeps lite Motors for the parked cars near the view.
export function parkedCars(scene,trafficData,u,common){
  const live=new Map(),pool=new Map()
  function release(t,car){
    car.removeFromParent()
    if(!pool.has(t.variant))pool.set(t.variant,[])
    pool.get(t.variant).push(car)
    live.delete(t)
  }
  function update(s){
    if(!parked.length){
      if(!villageLayout)return
      parked=layout(villageLayout.items,villageLayout.plots)
    }
    const ahead=Math.min(300,(u.sight?.value??400)*.7)
    for(const [t,car] of live)if(t.d<s.d-120||t.d>s.d+ahead)release(t,car)
    let lo=0,hi=parked.length
    while(lo<hi){const m=(lo+hi)>>1;if(parked[m].d<s.d-120)lo=m+1;else hi=m}
    for(let i=lo;i<parked.length&&parked[i].d<=s.d+ahead;i++){
      const t=parked[i]
      let car=live.get(t)
      if(!car){
        const data=trafficData[t.variant]
        if(!data)continue
        car=pool.get(t.variant)?.pop()??new Motor(data,u,common,t.tint)
        car.setPaint(t.tint,mano(t.variant,t.tint))
        car.traverse(o=>o.layers.set(5))
        scene.add(car)
        live.set(t,car)
        // The apron rises outward at RISE: a plane under all four wheels.
        const a=heading(t.d)+(t.sign<0?Math.PI:0)+t.yaw
        roadPoint(t.d,t.l,pavement(t.l),car.position)
        const cross=Math.atan(bank(t.d)+RISE*t.side)*t.sign
        car.rotation.set(Math.atan(grade(t.d))*t.sign,-a,cross,'YXZ')
        car.poseTraffic(t,0,false)
        car.updateMatrixWorld()
      }
      if(car.params.beacon)car.params.beacon.value=t.beacon?1:0
      if(car.params.rest)car.params.rest.value=1
    }
  }
  return {update,get list(){return parked}}
}
