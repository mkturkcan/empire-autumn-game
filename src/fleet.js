// Vehicle catalog. The index of an entry is its fleet (model) index: the
// key of renderer.trafficData, the STR1 file stem and the `variant` of a car.
// The first lineup.length entries are also the player lineup ids (motor.js),
// so a player car, its lite reflection, ghost and race opponent all resolve
// the same index. Nobody but this file counts on a number behind them: look a
// body up by its file (indexOf). Older bodies keep their original tables through `donor`
// (0..5 = the original Blender exports). Generated bodies come from
// tools/garage.mjs, which deforms a donor packet with `warp` and appends the
// missing parts. Nothing here may import three: the audio bank uses it too.
//
//   file    stem of public/models/<file>.car and <file>-lite.car
//   donor   original export whose per-variant tables (wheels, glass, crash
//           hull, exhaust) apply after warping
//   base    sports cabin, cockpit and instrument set (0..2) for the player
//   physics lineup/setup index used for mass, footprint and steering
//   engine  sound bank (0 flat six, 1 V10, 2 V6, 3 V8)
//   traffic relative share in road traffic (0 = never)
//   pace    speed factor of a traffic driver
//   player  a car of the garage from the seventh on: its full packet is made too (the first six have theirs)
//   livery  0 plain, 1 state trooper (dark blue, gold side stripe)
import {apparecchio} from './leggero.js'
// Donor-space knots of the generated bodies (see warpOf below). Wheel arches
// keep a constant slope equal to the wheel scale, so tyres stay centred.
// Traffic paint: the colour mix of North American roads (white, black,
// greys and silver dominate; dark blue, red, green; bright colours rare).
const W='#dcdcd8',P='#e4e1d8',K='#121417',G='#4b5058',S='#a2a6ab',B='#1c2c4a',R='#8a1b1d',F='#24392c'
const coupe={wheel:1.04,tread:1.04,x:.98,track:.98,
  z:[[-2.3,-2.48],[-1.702,-1.8],[-1.452,-1.55],[-1.202,-1.3],[-.952,-1.05],[-.702,-.8],
    [.838,.92],[1.088,1.17],[1.338,1.42],[1.588,1.67],[1.838,1.92],[2.3,2.45]],
  y:[[0,0],[.5,.5],[.8,.82],[1,1.04],[1.32,1.38]],
  bumps:[{x:0,z:-1.75,rx:1.5,rz:.8,h:.06,above:.5},{x:0,z:-1.55,rx:.3,rz:.62,h:.03,above:.62}]}
// Tyre half-width must stay under the casing limit of .17 m (src/flex.js).
const hauler={wheel:1.22,tread:1.12,x:1.06,track:1.06,
  z:[[-2.33,-2.86],[-1.837,-2.494],[-1.577,-2.177],[-1.317,-1.86],[-1.057,-1.543],[-.797,-1.226],
    [.933,1.186],[1.193,1.503],[1.453,1.82],[1.713,2.137],[1.973,2.454],[2.38,3.02]],
  y:[[0,0],[.5,.61],[.85,1.07],[1.1,1.37],[1.715,2.0]]}
const pickup={wheel:1.15,tread:1.15,x:1,track:1,
  z:[[-2.33,-2.84],[-1.837,-2.458],[-1.577,-2.159],[-1.317,-1.86],[-1.057,-1.561],[-.797,-1.262],
    [.933,1.222],[1.193,1.521],[1.453,1.82],[1.713,2.119],[1.973,2.418],[2.38,3]],
  y:[[0,0],[.5,.575],[.85,1.0],[1.1,1.29],[1.715,1.93]]}
const summit={wheel:1.05,tread:1.08,x:1,track:1.02,
  z:[[-2.33,-2.48],[-1.837,-2.046],[-1.577,-1.773],[-1.317,-1.5],[-1.057,-1.227],[-.797,-.954],
    [.933,.974],[1.193,1.247],[1.453,1.52],[1.713,1.793],[1.973,2.066],[2.38,2.5]],
  y:[[0,0],[.5,.525],[.85,.88],[1.1,1.13],[1.715,1.7]],
  bumps:[{x:0,z:-1.75,rx:.36,rz:.42,h:.03,above:.9}]}
const sedan={wheel:.97,tread:.97,x:.94,track:.95,
  z:[[-2.26,-2.4],[-1.702,-1.845],[-1.452,-1.6025],[-1.202,-1.36],[-.952,-1.1175],[-.702,-.875],
    [.838,.975],[1.088,1.2175],[1.338,1.46],[1.588,1.7025],[1.838,1.945],[2.29,2.43]],
  y:[[0,0],[.5,.485],[.8,.776],[1.04,1.02],[1.55,1.46]],
  droop:{belt:1.04,from:.45,to:2.05,keep:.1}}
const crossover={wheel:1.05,tread:1.05,x:.95,track:.96,
  z:[[-2.26,-2.31],[-1.702,-1.765],[-1.452,-1.5025],[-1.202,-1.24],[-.952,-.9775],[-.702,-.715],
    [.838,.875],[1.088,1.1375],[1.338,1.4],[1.588,1.6625],[1.838,1.925],[2.29,2.37]],
  y:[[0,0],[.5,.525],[.8,.85],[1.04,1.12],[1.55,1.66]]}
export const models=[
  {file:'0',name:'Corsa 6S',donor:0,base:0,physics:0,engine:0,traffic:1.2,tint:0},
  {file:'1',name:'Falco R',donor:1,base:1,physics:1,engine:1,traffic:.8,tint:1},
  {file:'2',name:'Strale 82',donor:2,base:2,physics:2,engine:2,traffic:1,tint:3},
  // Player additions. Full and lite packets are both generated.
  {file:'coupe',name:'Stallion GT',donor:3,base:0,physics:3,engine:3,traffic:2.2,tint:6,
    coach:{name:'stallion'},paints:[K,G,R,W,B,S,'#d99a1a',K]},
  {file:'hauler',name:'Granite TR',segno:30,donor:4,base:0,physics:4,engine:3,traffic:1.5,tint:5,
    paints:[W,K,G,S,B,R,K,W],coach:{name:'granite'}},
  {file:'summit',name:'Summit GTS',donor:4,base:0,physics:5,engine:3,traffic:2,tint:6,
    paints:[K,W,G,S,B,K,F,R],coach:{name:'summit'}},
  // More for the garage. They stand here, before the other bodies of the traffic, because the number of a player's car and of its body is one and the same.
  // segno is the number the paint programs know a body by (wheelFinish.w): those that were here before keep the one they had.
  // tardi: its packets come when somebody chooses the car or one of them is to drive by, never with the start.
  // raro: how many of a hundred cars on the road (raro below)
  {file:'trooper',name:'State Trooper',segno:12,donor:3,base:0,physics:6,engine:3,traffic:3,pace:1.04,livery:0,player:true,
    coach:{name:'trooper'},
    paints:Array(8).fill('#141d33'),
    cylinders:8,gearing:{redline:6000,gears:[54,92,132,172,214,256]},stretch:1.16},
  {file:'rally',chiaro:true,name:'Kestrel RS',segno:14,donor:3,base:0,physics:7,engine:4,traffic:0,raro:1.4,pace:1.05,player:true,rims:'#ecebe6',tardi:true,coach:{name:'rally'},
    paints:['#1f5fae',W,'#c8321a',K,S,'#d8b21c',G,W],cylinders:4,gearing:{redline:6600,gears:[50,84,122,164,206,240]},stretch:1.05},
  {file:'volta',name:'Volta E',segno:15,donor:3,base:1,physics:8,engine:5,traffic:0,raro:2.6,player:true,tardi:true,coach:{name:'volta'},
    paints:[W,K,'#8c1a20',S,G,B,W,'#3d5a4a'],cylinders:6,gearing:{redline:5200,gears:[262]},stretch:1},
  {file:'fast69',name:'Stallion 69',segno:16,donor:3,base:2,physics:9,engine:6,traffic:0,raro:.6,pace:.97,player:true,tardi:true,coach:{name:'fast69'},
    paints:['#8a1512','#e9e3d2','#123a24',K,'#d9a21c','#1f3e73',S,'#c4571a'],cylinders:8,gearing:{redline:4800,gears:[70,102,140,186]},stretch:1.12},
  {file:'ridge',name:'Ridgeback',segno:17,donor:4,base:0,physics:10,engine:2,traffic:0,raro:2.4,pace:.97,player:true,tardi:true,coach:{name:'ridge'},
    paints:['#77805f','#c9b48d',W,K,G,'#a5401c',S,'#2d4a63'],cylinders:6,gearing:{redline:5400,gears:[40,66,98,132,162,186]},stretch:1.24},
  {file:'plow',name:'Tug Hill Plow',segno:18,donor:4,base:0,physics:11,engine:7,traffic:0,pace:.72,player:true,tardi:true,coach:{name:'plow'},
    paints:Array(8).fill('#d9600f'),cylinders:6,gearing:{redline:2300,gears:[13,20,30,43,59,78,98,114]},stretch:1.6},
  // Parked in a village (src/parked.js) and now and then on the road.
  {file:'bus',name:'Saranac Schoolcoach',segno:13,donor:4,base:0,physics:12,engine:7,traffic:0,raro:1.2,pace:.84,player:true,tardi:true,coach:{name:'bus'},
    paints:Array(8).fill('#f0a20f'),cylinders:6,gearing:{redline:2600,gears:[22,38,56,74,92,104]},stretch:1.5},
  // Version 8: the farm truck of an orchard, the pumper of the same village, a car with twelve cylinders behind the driver, an open two-seater.
  {file:'farm',flake:0,sheen:.3,name:'Kinderhook Half-Ton',segno:19,donor:4,base:2,physics:13,engine:8,traffic:0,raro:1,pace:.84,player:true,tardi:true,coach:{name:'farm'},
    paints:['#6f8566','#7d3a2c','#48606c','#8a7d5c','#6f8566','#3f4f3c','#8c8a80','#6f8566'],cylinders:6,gearing:{redline:3500,gears:[21,41,74,126]},stretch:1.35},
  {file:'fire',flake:0,sheen:0,name:'Kinderhook Pumper',segno:20,donor:4,base:2,physics:14,engine:9,traffic:0,raro:.5,pace:.8,player:true,tardi:true,coach:{name:'fire'},
    paints:Array(8).fill('#9b1410'),cylinders:6,gearing:{redline:3100,gears:[15,27,46,74,108]},stretch:1.5},
  {file:'hyper',rims:'#3a3d41',rimSheen:.55,name:'Goshawk 12',segno:21,donor:1,base:1,physics:15,engine:10,traffic:0,raro:.3,pace:1.1,player:true,tardi:true,coach:{name:'hyper'},
    paints:['#7f8d99','#b8420f',K,W,'#1b3d63','#c9a227','#7f8d99',R],cylinders:10,gearing:{redline:8200,gears:[104,148,194,242,290,338,384]},stretch:.95},
  {file:'roadster',rims:'#c6cace',rimSheen:.55,name:'Linnet S',segno:22,donor:3,base:2,physics:16,engine:11,traffic:0,raro:1.6,pace:1.02,player:true,tardi:true,coach:{name:'roadster'},
    paints:['#6d97ad',R,W,'#24392c',S,'#c8a24a',B,'#8a1512'],cylinders:6,gearing:{redline:6600,gears:[62,102,146,190,232,268]},stretch:1.02},
  // Version 9: cars of today, as one meets them on every road. Three electric ones of the house of Volta, then a compact SUV, a full-size pickup, an all-wheel
  // wagon and a mid-size sedan. (traffic: Trillium, Trailside and 250 Crew belong to the ordinary traffic, the last two in the place of the older crossover and pickup; raro: those that still stand behind ?garage=1)
  {file:'trillium',rims:'#4b4e52',rimSheen:.5,name:'Volta Trillium',segno:23,donor:3,base:1,physics:17,engine:12,traffic:10,player:true,coach:{name:'trillium'},
    paints:['#e9ebec','#0d0e10','#3a3e43','#1d3a63','#8a1420','#b9bdc1','#2a3b33','#8f7f70'],cylinders:6,gearing:{redline:5200,gears:[212]},stretch:1},
  {file:'shale',rims:'#17181a',rimSheen:.35,flake:0,name:'Volta Shale',segno:24,donor:4,base:1,physics:18,engine:13,traffic:0,raro:.7,pace:.98,player:true,tardi:true,coach:{name:'shale'},
    paints:['#a9acad','#1a1b1d','#a9acad','#d8dadb','#a9acad','#5a4a3a','#22344c','#a9acad'],kinds:['steel','film','steel','film','steel','film','film','steel'],cylinders:6,gearing:{redline:5200,gears:[196]},stretch:1.15},
  {file:'keuka',rims:'#35383c',rimSheen:.5,name:'Volta Keuka',segno:25,donor:3,base:1,physics:19,engine:14,traffic:0,raro:3.5,player:true,tardi:true,coach:{name:'keuka'},
    paints:['#1d3a63','#e9ebec','#0d0e10','#3a3e43','#8a1420','#b9bdc1','#2a3b33','#8f7f70'],cylinders:6,gearing:{redline:5200,gears:[214]},stretch:1.08},
  {file:'suv',name:'Mohawk Trailside',segno:26,donor:4,base:0,physics:20,engine:15,traffic:20,player:true,coach:{name:'suv'},
    paints:['#8d1018','#16325e','#5c6167','#e7e8e5','#0b0c0e','#a7abaf','#1f3b2d','#7f8d99'],cylinders:4,gearing:{redline:5800,gears:[46,76,108,144,180,220]},stretch:1.16},
  {file:'crew',name:'Ironwood 250 Crew',segno:27,donor:4,base:0,physics:21,engine:16,traffic:20,pace:.96,player:true,coach:{name:'crew'},
    paints:[R,W,K,G,S,B,'#4a5a4c',P],cylinders:8,gearing:{redline:5000,gears:[44,70,104,138,168,186]},stretch:1.34},
  {file:'wagon',name:'Mohawk Highpeaks',segno:28,donor:3,base:0,physics:22,engine:17,traffic:0,raro:3,player:true,tardi:true,coach:{name:'wagon'},
    paints:['#2f4a3d',W,G,S,'#5a3b28',B,K,'#8c9aa0'],cylinders:4,gearing:{redline:5400,gears:[50,82,116,154,194,226]},stretch:1.12},
  {file:'berlina',name:'Mohawk Otsego',segno:29,donor:3,base:0,physics:23,engine:18,traffic:0,raro:3.5,player:true,tardi:true,coach:{name:'berlina'},
    paints:['#a9afb4',W,K,G,R,B,'#6e7f86',P],cylinders:4,gearing:{redline:5800,gears:[56,92,130,170,208,240]},stretch:1.05},
  // Version 10: the sports coupe of the house of Thorne, a straight six and two turbines.
  {file:'breakneck',name:'Breakneck',segno:31,donor:3,base:0,physics:24,engine:19,traffic:0,raro:.9,player:true,tardi:true,coach:{name:'breakneck'},
    paints:['#1b3a63','#e7e8e5','#0d0e10','#8a1420','#5c6167','#c8c9c6','#2f4a3d','#d9a521'],cylinders:6,gearing:{redline:6400,gears:[57,90,128,166,206,247,290,336]},stretch:1.05},
  // Original local traffic bodies.
  {file:'3',segno:6,name:'Hudson Valley Wagon',donor:3,base:0,physics:0,engine:0,traffic:6,
    paints:[0,4,0,5,6,7,3,5],cylinders:4,gearing:{redline:6220,gears:[47,83,121,161,205,252]},stretch:1.126},
  {file:'4',segno:7,name:'Catskill 4x4',donor:4,base:1,physics:1,engine:2,traffic:7,
    paints:[0,4,4,5,0,6,3,1],cylinders:6,gearing:{redline:6040,gears:[48,77,116,156,213,263]},stretch:1.26},
  {file:'5',segno:8,name:'Adirondack Panel Van',donor:5,base:2,physics:2,engine:2,traffic:4,pace:.93,
    paints:[4,4,2,6,1,3,4,4],cylinders:4,gearing:{redline:4680,gears:[36,63,97,135,174,208]},stretch:1.013},
  // Generated traffic bodies.
  {file:'sedan',segno:9,name:'Mohawk Sedan',donor:3,base:0,physics:3,engine:2,traffic:14,coach:{name:'sedan'},
    paints:[W,K,S,G,B,P,R,K],cylinders:4,gearing:{redline:6300,gears:[52,88,126,166,208,250]},stretch:1.08},
  {file:'crossover',segno:10,name:'Seneca Crossover',donor:3,base:1,physics:1,engine:2,traffic:0,tardi:true,coach:{name:'crossover'},
    paints:[W,G,K,S,P,B,F,R],cylinders:4,gearing:{redline:6100,gears:[48,80,118,158,204,246]},stretch:1.2},
  {file:'pickup',segno:11,name:'Ironwood 1500',donor:4,base:1,physics:4,engine:3,traffic:0,tardi:true,pace:.95,coach:{name:'pickup'},
    paints:[W,K,G,S,W,R,B,F],cylinders:8,gearing:{redline:5600,gears:[44,74,108,146,186,226]},stretch:1.32},
]
// Names of the original local traffic bodies, in donor order 3..5.
export const localVehicles=models.filter(m=>m.donor>=3&&m.file===String(m.donor)).map(m=>m.name)
export const modelOf=v=>models[v]??models[0]
// What is stiff along the flanks of a full body, as ranges of its corners: the pumper's hoses and its ladder (damage-core.js, tubi).
export const aste=v=>['suction1','suction2','ladder'].map(k=>shapes[modelOf(v).file]?.parts?.[k]).filter(Boolean)
export const indexOf=file=>models.findIndex(m=>m.file===file)
export const segnoOf=v=>models[v]?.segno??v
const PLOW=indexOf('plow')
export const donorOf=v=>modelOf(v).donor
// Donor of the wheel and tyre mesh (player trucks borrow the Falco R wheels).
export const wheelDonor=v=>modelOf(v).wheels??modelOf(v).donor
// Bodies that are not mid- or rear-engined sports cars.
export const isLocal=v=>v>=3

// Weighted traffic choice. Keyed on the position so the variant does not
// consume the traffic random stream. `roll` keeps the old stream intact.
const pool=[]
for(const [i,m] of models.entries())if(m.traffic)pool.push([i,m.traffic])
const posto=v=>v===4?4:segnoOf(v) // (the Granite got its number with its second body, much later)
const voll=[...pool].sort((a,b)=>b[1]-a[1]).slice(0,apparecchio.bodies).map(q=>q[0]);if(voll.length<pool.length)pool.splice(0,pool.length,...pool.filter(q=>voll.includes(q[0]))) // (a small machine: those that are met most often)
pool.sort((a,b)=>posto(a[0])-posto(b[0])) // (the order they once had in the list: whoever knows a road meets the same cars there)
const poolTotal=pool.reduce((a,[,w])=>a+w,0)
export function trafficVariant(roll,d,direction){
  let x=Math.imul(Math.round(d*8)^(direction>0?0x4ab08325:0x688fd9dd),0x6b43a9b5)
  x=Math.imul(x^x>>>16,0x21f0aaad)
  x=Math.imul(x^Math.floor(roll*65536),0x2c1b3c6d)
  let t=((x^x>>>15)>>>0)/4294967296*poolTotal
  for(const [i,w] of pool){if(t<w)return i;t-=w}
  return pool[pool.length-1][0]
}
// The bodies that one meets seldom. A second look at the same place decides, so the others stay who they were. The plow comes out when there is snow
// on the road, and then it is no rare sight. null: nobody special.
const rari=models.map((m,i)=>[i,m.raro??0]).filter(q=>q[1])
export function raro(d,direction,snow=0){
  let x=Math.imul(Math.round(d*8)^(direction>0?0x2f6b1d49:0x51c3a7e3),0x9e3779b1)
  x=Math.imul(x^x>>>15,0x85ebca6b);x=Math.imul(x^x>>>13,0xc2b2ae35)
  let t=((x^x>>>16)>>>0)/4294967296*100
  if(snow>.5){if(t<4.5)return PLOW;t-=4.5}
  for(const [i,w] of rari){if(t<w)return i;t-=w}
  return null
}
// Compatibility: the variant of a car of physics class `id` at this spot.
export function variantAt(id,d,direction){
  return trafficVariant(id/3+.1,d,direction)
}
// What a paint of the catalogue is made of, where it is not lacquer: 'steel' or 'film' (kinds, beside paints).
export function mano(variant,tint){
  const m=modelOf(variant)
  return m.kinds?.[m.paints.indexOf(tint)]
}
export function localTint(id,variant,base){
  const map=modelOf(variant).paints
  return map?map[base%map.length]:base
}
// A per-car registration seed, stable along the road.
export function plateSeed(d,direction){
  let x=Math.imul(Math.round(d*16)^(direction>0?0x1b873593:0x5bd1e995),0x85ebca6b)
  x=Math.imul(x^x>>>13,0xc2b2ae35)
  return ((x^x>>>16)>>>0)%999983
}
export const fleetKey=t=>t.variant??t.id
export function fetchFleet(load){
  return Promise.all(models.map((m,i)=>m.tardi||apparecchio.bodies<Infinity&&!voll.includes(i)?undefined:load(i,true))) // (the late ones: lieve() in renderer.js)
}

// --- Shape warps shared by tools/garage.mjs and the per-variant tables ---
// A warp maps donor model space (Y up, +Z aft, metres) to the new body.
// z and y use monotone cubic interpolation through [from,to] knots, so
// panels bend smoothly. x scales by `x`, plus `taper` per metre above `waist`.
function pchip(knots){
  const n=knots.length,xs=knots.map(k=>k[0]),ys=knots.map(k=>k[1])
  const h=[],s=[],m=new Array(n)
  for(let i=0;i<n-1;i++){h[i]=xs[i+1]-xs[i];s[i]=(ys[i+1]-ys[i])/h[i]}
  m[0]=s[0];m[n-1]=s[n-2]
  for(let i=1;i<n-1;i++){
    if(s[i-1]*s[i]<=0)m[i]=0
    else{
      const w1=2*h[i]+h[i-1],w2=h[i]+2*h[i-1]
      m[i]=(w1+w2)/(w1/s[i-1]+w2/s[i])
    }
  }
  const f=x=>{
    if(x<=xs[0])return [ys[0]+s[0]*(x-xs[0]),s[0]]
    if(x>=xs[n-1])return [ys[n-1]+s[n-2]*(x-xs[n-1]),s[n-2]]
    let i=0
    while(x>xs[i+1])i++
    const t=(x-xs[i])/h[i],t2=t*t,t3=t2*t
    const v=(2*t3-3*t2+1)*ys[i]+(t3-2*t2+t)*h[i]*m[i]+(-2*t3+3*t2)*ys[i+1]+(t3-t2)*h[i]*m[i+1]
    const dv=((6*t2-6*t)*ys[i]+(3*t2-4*t+1)*h[i]*m[i]+(-6*t2+6*t)*ys[i+1]+(3*t2-2*t)*h[i]*m[i+1])/h[i]
    return [v,dv]
  }
  return f
}
const warps=new Map()
const smoothstep=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// Optional terms, all in donor space:
//   droop  {belt,from,to,keep}: above the belt the cabin height scales from
//          1 at z=from to keep at z=to, turning a wagon roof into a fastback
//   bumps  [{x,z,rx,rz,h,above}]: a raised dome on panels above `above`
export function warpOf(v){
  const w=modelOf(v).warp
  if(!w)return null
  let f=warps.get(w)
  if(!f){
    const fz=w.z?pchip(w.z):z=>[z,1],fy=w.y?pchip(w.y):y=>[y,1]
    const sx=w.x??1,taper=w.taper??0,waist=w.waist??1,droop=w.droop,bumps=w.bumps??[]
    f=(x,y,z,out=[0,0,0])=>{
      let yd=y
      if(droop&&y>droop.belt){
        const g=1-(1-droop.keep)*smoothstep(droop.from,droop.to,z)
        yd=droop.belt+(y-droop.belt)*g
      }
      for(const b of bumps){
        const r=((x-b.x)/b.rx)**2+((z-b.z)/b.rz)**2
        if(r<1)yd+=b.h*(1-r)*(1-r)*smoothstep(b.above,b.above+.06,y)
      }
      const Y=fy(yd)[0],Z=fz(z)[0]
      out[0]=x*(sx-taper*Math.max(0,yd-waist));out[1]=Y;out[2]=Z
      return out
    }
    warps.set(w,f)
  }
  return f
}
// Uniform wheel scale and tread width scale of a generated body.
export function wheelScale(v){const w=modelOf(v).warp;return [w?.wheel??1,w?.tread??w?.wheel??1]}
// Warp a scalar measured on one axis (other coordinates at rest).
export function warpY(v,y){const f=warpOf(v);return f?f(0,y,0)[1]:y}
export function warpZ(v,z){const f=warpOf(v);return f?f(0,0,z)[2]:z}
export function warpX(v,x,y=0){const f=warpOf(v);return f?f(x,y,0)[0]:x}
// Camera fit per body. The default chase, hood and bumper views were set
// for the 4.5 m supercars; longer and taller bodies move them back and up,
// and the cockpit of a truck or SUV sits higher (seating H-point) with a
// wider cabin. Returns the view unchanged for the original three.
const viewCache=new Map()
// Bus and plow: the camera looks over the roof at the road from thirty metres ahead. The bonnet view stands at the foot of the windscreen.
const viste={bus:[{z:13.3,y:4.85,tilt:.176},{z:17,y:6.3,tilt:.222},{z:-3.74,y:1.96}],plow:[{z:10.5,y:4.4,tilt:.178},{z:13.8,y:5.7,tilt:.226},{z:-1.98,y:2.05}],fire:[{z:9.6,y:3.9,tilt:.172},{z:12.7,y:5.1,tilt:.22}]}
export function fitView(index,cam,v){
  const m=models[index]
  if(!m||index<3||!v)return v
  const key=index*8+cam
  let out=viewCache.get(key)
  if(out)return out
  const sh=shapes[m.file]??{},length=sh.length??4.6,height=sh.height??1.3,nose=sh.nose??2.3
  const tall=Math.max(0,height-1.2)
  if(viste[m.file]?.[cam])out={...v,...viste[m.file][cam]}
  else if(cam<2)out={...v,z:v.z+Math.max(0,length-4.5)*.62+tall*.9,y:v.y+tall*(cam?.9:.62)}
  else if(cam===2){
    // (behind the foot of a flat windshield its black rim filled the lower third of the picture: there the camera stands a hand before the glass, on the bonnet)
    const z=(sh.cabin?.start??-.15)-.53,foot=sh.cabin?.glass
    out={...v,z:foot!==undefined&&z-foot>.18?foot-.12:z,y:(sh.cabin?.cowl??Math.max(.95,height-.55))+.19}
  }
  else if(cam===3)out={...v,z:-nose-.06,y:v.y+tall*.3}
  else out=v
  viewCache.set(key,out)
  return out
}
// Lift (m) of the eye and cabin, cabin width scale and eye drop relative to
// the dash, by vehicle class.
// (and how far the seat stands from that of the first three along the car, + to the rear)
const seats={rally:[.095,1,0,-.08],volta:[0,1.05,0,.02],fast69:[-.025,.99,0,.2],ridge:[.395,1.05,.03,-.16],plow:[1.015,1.2,.08,-1.16],bus:[1.015,1.2,.08,-2.78],
  farm:[.325,1.05,.02,-.1],fire:[.805,1.1,.04,-.5],hyper:[-.12,1.04,0,-.16],roadster:[-.045,1.04,0,.02],
  trillium:[.1,1.03,0,0],shale:[.395,1.12,.04,-.36],keuka:[.24,1.05,.02,.01],suv:[.32,1.05,.03,-.02],crew:[.525,1.13,.05,-.39],wagon:[.25,1.04,.02,0],berlina:[.1,1.04,0,0],breakneck:[.03,1,0,0],
  hauler:[.54,1.13,.05,-.49],pickup:[.6,1.12,.05],coupe:[0,1.02,0,.2],summit:[.42,1.08,.03],crossover:[.34,1.05,.03],
  sedan:[.1,1.03,0],trooper:[.1,1.03,0],'3':[.2,1.04,0],'4':[.42,1.08,.03],'5':[.5,1.08,.03]}
export function cockpitFit(index){return index>=3?seats[models[index]?.file]??null:null}
// Whoever drives, seen through the glass (persona.js): middle of the head in the car's frame, as high as the eye of the seat view but in front of the post behind
// the door (the seat view stands a hand farther back, to see more of the dash), and what is on the head: 0 nobody (he is part of the model), 1 as they come, 2 cap and sunglasses, 3 helmet. In traffic everybody comes as he is, in a race with a helmet.
const teste={'0':[-.355,1.10,.17,3],'1':[-.355,1.065,.14,3],'2':[-.355,1.075,.14,3],coupe:[-.37,1.10,.10,1],hauler:[-.42,1.58,-.35,2],summit:[-.37,1.32,-.08,1],trooper:[-.37,1.19,0,2],
  rally:[-.36,1.18,.12,3],volta:[-.37,1.14,-.02,1],fast69:[-.35,1.10,.30,2],ridge:[-.37,1.49,.08,1],plow:[-.55,2.11,-.86,2],bus:[-.60,2.11,-2.40,1],farm:[-.37,1.42,.10,2],fire:[-.42,1.90,-.25,2],
  hyper:[-.36,.935,.08,3],roadster:[0,0,0,0],trillium:[-.37,1.15,-.02,1],shale:[-.40,1.45,-.17,1],keuka:[-.37,1.28,0,1],suv:[-.37,1.335,0,1],crew:[-.42,1.57,-.25,2],wagon:[-.37,1.25,-.08,1],
  berlina:[-.37,1.17,-.03,1],breakneck:[-.37,1.10,.02,1],'5':[-.37,1.40,-.06,1],crossover:[-.37,1.33,-.10,1],pickup:[-.38,1.66,-.20,2]}
// luogo: belt line and seat back of fughe.js, for a body without a row
export function testa(index,luogo,lite){
  const [x,y,z,che]=teste[models[index]?.file]??[-.37,(luogo?.[0]||.98)+.205,(luogo?.[1]||.12)-.18,1]
  return [x,y,z,lite?Math.min(che,1):che]
}
// Generated block: per-model measurements written by tools/garage.mjs.
// BEGIN generated garage shapes
export const shapes={"breakneck":{"length":4.809,"height":1.423,"nose":2.301,"tail":2.508,"cabin":{"roof":1.388,"lip":1.33,"glass":-0.955,"cowl":0.93,"start":-0.06,"end":1.11,"hatch":1.86,"shoulder":3.4},"housing":[0.891,0.788,0.951,-0.658,-0.508],"glass":[0.899,-0.01,1.06,1.1,0.4],"cofano":[0.622,0.77,0.053,0.46],"luogo":[0.905,0.3,0.98,-0.46,1.32,0.7],"tergi":[[0.06,0.945,-0.958,-0.58,0.925,-0.76],[0.565,0.927,-0.784,-0.065,0.945,-0.93]],"rim":[0.2687,0.13,5],"parts":{"aerial":[89946,90118],"grille":[90118,91637],"lampFL":[91637,94598],"lampFR":[94598,97540],"lampRL":[97540,100003],"lampRR":[100003,102462],"mirrorL":[102462,104309],"mirrorR":[104309,106158],"plateF":[106158,106398],"plateR":[106398,106637],"spoiler":[106637,106873],"tipL":[106873,107789],"tipR":[107789,108705],"under":[108705,108882],"wiperL":[108882,109082],"wiperR":[109082,109284]}},"coupe":{"length":4.836,"height":1.38,"nose":2.408,"tail":2.427,"parts":{"aerial":[87929,88092],"grille":[88092,101435],"lampFL":[101435,105412],"lampFR":[105412,109389],"lampRL":[109389,111485],"lampRR":[111485,113574],"mirrorL":[113574,117120],"mirrorR":[117120,120671],"plateF":[120671,120915],"plateR":[120915,121154],"spoiler":[121154,121532],"tipL":[121532,122550],"tipR":[122550,123568],"under":[123568,123762],"wiperL":[123762,124472],"wiperR":[124472,125162]},"cabin":{"roof":1.372,"lip":1.28,"glass":-0.68,"cowl":0.965,"start":0,"end":0.9,"hatch":1.86,"shoulder":3.4},"housing":[0.838,0.924,1.044,-0.507,-0.381],"glass":[0.945,0.05,0.85,1.1,0.4],"rim":[0.2755,0.1375,5]},"hauler":{"length":5.988,"height":1.985,"nose":2.94,"tail":3.048,"cabin":{"roof":1.95,"lip":1.887,"glass":-1.56,"cowl":1.378,"start":-0.7,"end":0.85,"hatch":0.96,"shoulder":3.4},"housing":[0.966,1.325,1.57,-1.229,-1.071],"glass":[1.347,-0.65,0.8,1.1,0.4],"luogo":[1.328,-0.15,0.56,-1.07,1.872,0.8],"tergi":[[0.06,1.41,-1.526,-0.66,1.368,-1.362],[0.62,1.378,-1.372,-0.08,1.41,-1.508]],"rim":[0.266,0.142,8],"parts":{"aerial":[105443,105694],"flapFL":[105694,105835],"flapFR":[105835,105976],"flapRL":[105976,106128],"flapRR":[106128,106278],"fogL":[106278,107079],"fogR":[107079,107880],"grille":[107880,111480],"hitch":[111480,112205],"lampFL":[112205,115775],"lampFR":[115775,119334],"lampRL":[119334,121191],"lampRR":[121191,123036],"mirrorL":[123036,124830],"mirrorR":[124830,126627],"plateF":[126627,126866],"plateR":[126866,127103],"railL":[127103,127850],"railR":[127850,128597],"stepL":[128597,129775],"stepR":[129775,130953],"tailgate":[130953,136535],"tipL":[136535,137551],"tipR":[137551,138568],"towhookL":[138568,138659],"towhookR":[138659,138750],"under":[138750,139192],"wiperL":[139192,139394],"wiperR":[139394,139595]}},"summit":{"length":4.948,"height":1.729,"nose":2.474,"tail":2.474,"cabin":{"roof":1.73,"lip":1.66,"glass":-1.045,"cowl":1.12,"start":-0.25,"end":1.98,"hatch":1.8,"shoulder":3.4},"housing":[0.944,1.05,1.213,-0.773,-0.623],"glass":[1.12,-0.2,1.93,1.1,0.4],"luogo":[1.1,0.2,1.14,-0.5,1.655,0.78],"tergi":[[0.06,1.145,-1.05,-0.62,1.13,-0.868],[0.6,1.13,-0.888,-0.065,1.145,-1.026],[0.012,1.14,2.2,-0.395,1.16,2.16]],"rim":[0.2935,0.1475,5],"parts":{"aerial":[100658,100901],"grille":[100901,104006],"lampFL":[104006,106335],"lampFR":[106335,108676],"lampRL":[108676,110414],"lampRR":[110414,112143],"mirrorL":[112143,113809],"mirrorR":[113809,115476],"plateF":[115476,115715],"plateR":[115715,115952],"railL":[115952,116621],"railR":[116621,117287],"spoiler":[117287,117790],"tipL":[117790,118632],"tipR":[118632,119475],"under":[119475,119667],"wiperL":[119667,119872],"wiperR":[119872,120070]}},"sedan":{"length":4.871,"height":1.44,"nose":2.415,"tail":2.456,"cabin":{"roof":1.44,"lip":0.76,"glass":-0.88,"cowl":0.94,"start":-0.05,"end":0.9,"hatch":1,"shoulder":3.4},"housing":[0.835,0.919,1.077,-0.773,-0.668],"glass":[0.97,0,0.85,1.1,0.4],"rim":[0.241,0.1175,10]},"crossover":{"length":4.59,"height":1.669,"nose":2.244,"tail":2.346,"cabin":{"roof":1.66,"lip":0.9,"glass":-0.88,"cowl":1.11,"start":-0.14,"end":1.9200000000000002,"hatch":1.14,"shoulder":3.4},"housing":[0.828,0.999,1.157,-0.753,-0.648],"glass":[1.045,-0.09,1.87,1.1,0.4],"rim":[0.24,0.1175,5]},"pickup":{"length":5.97,"height":1.985,"nose":2.985,"tail":2.986,"cabin":{"roof":1.985,"lip":1.3,"glass":-1.21,"cowl":1.5060193926687848,"start":-0.56,"end":1,"hatch":1.44,"shoulder":3.4},"housing":[0.932,1.346,1.564,-1.098,-0.985],"glass":[1.41,-0.51,0.95,1.1,0.4],"rim":[0.255,0.1325,6]},"trooper":{"length":5.197,"height":1.969,"nose":2.681,"tail":2.517,"cabin":{"roof":1.464,"lip":1.405,"glass":-0.905,"cowl":1.01,"start":-0.05,"end":0.95,"hatch":1.1,"shoulder":3.4},"housing":[0.888,0.916,1.075,-0.693,-0.543],"glass":[0.974,0,0.9,1.1,0.4],"luogo":[0.975,0.2,0.98,-0.46,1.4,0.735],"tergi":[[0.06,1.02,-0.92,-0.575,1.09,-0.752],[0.565,1.08,-0.768,-0.07,1.03,-0.896]],"rim":[0.2432,0.1175,8],"parts":{"aerial":[109477,111045],"bar":[111045,132384],"grille":[132384,134345],"lampFL":[134345,137542],"lampFR":[137542,140729],"lampRL":[140729,142710],"lampRR":[142710,144688],"mirrorL":[144688,146626],"mirrorR":[146626,148567],"plateR":[148567,148820],"pushbar":[148820,154693],"spoiler":[154693,155089],"spot":[155089,156564],"tipL":[156564,157024],"tipR":[157024,157484],"under":[157484,157748],"wiperL":[157748,157950],"wiperR":[157950,158153],"beacons":[111045,132384]}},"bus":{"length":10.819,"height":3.15,"nose":5.522,"tail":5.297,"cabin":{"roof":3.06,"lip":2.95,"glass":-3.42,"cowl":1.69,"start":-3.12,"end":5.15,"hatch":5.1,"shoulder":3.4},"housing":[0.7,0.92,1.15,-5.24,-5.1],"glass":[1.78,2.45,5.1000000000000005,1.1,0.4],"offsetFront":1.02,"mirrorsAt":[-3.7,-3.44],"luogo":[1.8,-2.3,4.72,-3.12,2.93,1.12],"tergi":[[0.86,1.752,-3.391,0.64,-1.52,0.3,1],[-0.86,1.752,-3.391,0.64,1.52,-0.3,-1]],"pezzi":{"muso":[0,-9,9,-9,0.765,-9,-5],"coda":[0,-9,9,-9,0.79,4.84,9],"cofano":[0,-9,0.95,1.196,1.8,-5.225,-3.447,-0.27,-3.447],"baule":[0,-9,0.4365,0.973,2.592,5.09,9],"portaR":[1,0.9,9,0.64,2.371,-3.289,-2.565],"parafL":[-1,0.66,9,0.68,1.32,-5.215,-3.345],"parafR":[1,0.66,9,0.68,1.32,-5.215,-3.345]},"parts":{"plateF":[179692,179800],"flapRL":[185642,186123],"flapRR":[194666,195146],"tipL":[204159,204496],"plateR":[205367,205475],"frameL":[208119,210652],"mirrorL":[210652,211714],"frameR":[211714,214276],"mirrorR":[214276,215340],"stop":[215943,218553],"arm":[218553,219598]},"rim":[0.2858,0.14,5]},"rally":{"length":4.06,"height":1.545,"nose":2.115,"tail":1.945,"cabin":{"roof":1.418,"lip":1.36,"glass":-0.92,"cowl":0.965,"start":-0.25,"end":1.34,"hatch":1.7,"shoulder":3.4},"housing":[0.81,0.938,1.062,-0.638,-0.523],"glass":[0.955,-0.2,1.29,1.1,0.4],"rim":[0.226,0.1075,12],"parts":{"grille":[71272,81174],"lip":[81174,81501],"lampFR":[81501,85136],"fogR":[85298,86187],"lampFL":[86187,89821],"fogL":[89983,90872],"plateF":[90872,91106],"plateR":[91106,91339],"lampRR":[92495,94089],"lampRL":[94714,96308],"mirrorL":[96466,100261],"mirrorR":[100261,104051],"tipR":[104051,104408],"flapFR":[104637,105530],"flapRR":[105530,106703],"tipL":[106703,107063],"flapFL":[107292,108184],"flapRL":[108184,109358],"under":[109358,110018],"wiperL":[112466,112661],"wiperR":[112661,112849],"spoiler":[113843,115153],"aerial":[115153,115253]}},"volta":{"length":4.972,"height":1.38,"nose":2.42,"tail":2.552,"parts":{"aerial":[86649,86800],"barF":[86800,87638],"barR":[87638,89969],"grille":[89969,99559],"lampFL":[99559,103329],"lampFR":[103329,107101],"lampRL":[107101,107943],"lampRR":[107943,108777],"mirrorL":[108777,112169],"mirrorR":[112169,115576],"plateF":[115576,115815],"plateR":[115815,116054],"under":[116054,116298],"wiperL":[116298,117011],"wiperR":[117011,117701]},"cabin":{"roof":1.386,"lip":1.33,"glass":-1,"cowl":0.915,"start":-0.02,"end":1.1,"hatch":2,"shoulder":3.4},"housing":[0.878,0.93,1.047,-0.759,-0.635],"glass":[0.926,0.03,1.05,1.1,0.4],"rim":[0.262,0.125,5]},"fast69":{"length":4.795,"height":1.296,"nose":2.35,"tail":2.445,"cabin":{"roof":1.298,"lip":1.25,"glass":-0.6,"cowl":0.925,"start":0.05,"end":0.86,"hatch":1.66,"shoulder":3.4},"housing":[0.849,0.887,0.985,-0.392,-0.311],"glass":[0.889,0.1,0.81,1.1,0.4],"luogo":[0.9,0.5,1.15,-0.15,1.25,0.64],"rim":[0.2,0.1125,5],"parts":{"aerial":[127092,127301],"barF":[127301,130263],"barR":[130263,133009],"cap":[133009,136097],"grille":[136097,152868],"lampFL":[152868,161295],"lampFR":[161295,169722],"lampRL":[169722,172424],"lampRR":[172424,175125],"lip":[175125,176422],"mirrorL":[176422,177433],"mirrorR":[177433,178446],"plateF":[178446,178732],"plateR":[178732,179114],"scoop":[179114,180523],"slats":[180523,184870],"tipL":[184870,185634],"tipR":[185634,186398],"wiperL":[186398,187085],"wiperR":[187085,187750]}},"ridge":{"length":4.625,"height":1.925,"nose":2.295,"tail":2.33,"cabin":{"roof":1.8,"lip":1.76,"glass":-0.66,"cowl":1.19,"start":-0.47,"end":1.93,"hatch":1.98,"shoulder":3.4},"housing":[0.52,0.77,1.02,-2.18,-2.04],"glass":[1.2,1.7,1.92,1.1,0.4],"luogo":[1.222,0.36,1.16,-0.42,1.73,0.775],"tergi":[[-0.3,1.152,-0.667,0.45,1.42,-0.18,-1],[0.25,1.152,-0.667,0.45,1.42,-0.18,-1]],"pezzi":{"muso":[0,-9,9,-9,0.692,-9,-1.93],"coda":[0,-9,9,-9,0.657,1.82,9],"cofano":[0,-9,0.7005,1.1,1.3,-2.0895,-0.768],"baule":[0,-9,0.7435,0.66,1.729,1.93,9],"portaL":[-1,0.7,9,0.613,1.729,-0.629,0.2925],"portaR":[1,0.7,9,0.613,1.729,-0.629,0.2925],"parafL":[-1,0.7005,9,0.6,1.125,-2.034,-0.629],"parafR":[1,0.7005,9,0.6,1.125,-2.034,-0.629]},"rim":[0.216,0.143,8],"parts":{"roofbar":[122182,127945],"mirrorR":[19330,20652],"lampRR":[22000,25764],"flapFR":[27372,27685],"flapRR":[27685,27999],"mirrorL":[45032,46350],"lampRL":[47678,51443],"flapFL":[53050,53363],"flapRL":[53363,53677],"grille":[55182,59142],"lampFR":[59142,63307],"lampFL":[63307,67469],"spare":[83994,106965],"plateR":[107461,107667],"plateF":[110934,111138],"rack":[113854,122182],"tipR":[141273,141853],"aerial":[141853,142459]}},"plow":{"length":8.243,"height":3.469,"nose":4.427,"tail":3.816,"cabin":{"roof":2.62,"lip":2.55,"glass":-1.63,"cowl":1.72,"start":-1.43,"end":-0.42,"hatch":-0.41,"shoulder":3.4},"housing":[0.76,0.92,1.12,-3.14,-3.02],"glass":[1.76,2.4,-0.45,1.1,0.4],"offsetFront":1.02,"mirrorsAt":[-1.62,-1.36],"luogo":[1.76,-0.74,-0.5,-1.36,2.5,0.93],"tergi":[[-0.4,1.752,-1.617,0.62,-1.36,1.05,1],[0.46,1.752,-1.617,0.62,-1.36,1.05,1]],"pezzi":{"muso":[0,-9,9,-9,9,-9,-3.21],"coda":[0,-9,9,-9,1.244,3.262,9],"cofano":[0,-9,0.876,1.206,1.85,-3.06,-1.65,-0.29,-1.65],"baule":[0,-9,1.105,1.244,2.085,3.2,9],"portaL":[-1,0.9,9,0.98,2.458,-1.5165,-0.648],"portaR":[1,0.9,9,0.98,2.458,-1.5165,-0.648],"parafL":[-1,0.57,9,0.68,1.32,-3.09,-1.538],"parafR":[1,0.57,9,0.68,1.32,-3.09,-1.538]},"rim":[0.2858,0.14,5],"parts":{"beacons":[183565,184871],"blade":[184871,205594],"boxR":[33984,36245],"boxL":[44285,46774],"grille":[53811,56504],"flapFR":[59354,59608],"lampFR":[60577,62262],"plowR":[62957,65612],"flapFL":[68391,68645],"lampFL":[69618,71305],"plowL":[72001,74658],"plateF":[76899,77091],"mirrorR":[83285,85447],"mirrorL":[91653,93806],"tipR":[112536,112828],"board1":[119326,119542],"board2":[119542,119758],"board3":[119758,119974],"board4":[119974,120190],"board5":[120190,120406],"board6":[120406,120622],"board7":[133503,133719],"board8":[133719,133935],"board9":[133935,134151],"board10":[134151,134367],"board11":[134367,134583],"board12":[134583,134799],"ladderL":[152771,153597],"spreader":[163232,170856],"lampRR":[170856,172634],"flapRR":[173081,173885],"lampRL":[173885,175663],"flapRL":[176111,176915],"plateR":[177011,177199],"markerL":[192841,193776],"markerR":[198101,199036]}},"roadster":{"length":4.127,"height":1.223,"nose":2.143,"tail":1.984,"cabin":{"roof":1.215,"lip":0.95,"glass":-0.42,"cowl":0.925,"start":0,"end":0.1,"hatch":1.1,"shoulder":3.4},"housing":[0.828,0.905,1.013,-0.403,-0.279],"glass":[0.883,0.05,0.05,1.1,0.4],"aperta":1,"pilota":[31812,33276],"rim":[0.236,0.1125,5],"parts":{"driver":[85618,92791]}},"hyper":{"length":4.781,"height":1.198,"nose":2.381,"tail":2.4,"cabin":{"roof":1.133,"lip":0.885,"glass":-1.02,"cowl":0.775,"start":-0.15,"end":0.8,"hatch":1.8,"shoulder":3.4},"housing":[0.912,0.881,0.978,-0.727,-0.618],"glass":[0.797,-0.1,0.75,1.1,0.4],"rim":[0.262,0.145,5],"parts":{"lampFR":[63372,66357],"lampFL":[66513,69488],"grille":[69795,79176],"lip":[79176,79627],"plateF":[81660,81889],"plateR":[81889,82120],"lampRR":[82642,83591],"lampRL":[83591,84540],"tipR":[93518,93847],"tipL":[93847,94176],"spoiler":[109756,111588],"mirrorL":[111588,115154],"mirrorR":[115154,118725],"wiper":[118725,118910],"under":[120610,120878]}},"farm":{"length":4.929,"height":1.824,"nose":2.327,"tail":2.602,"cabin":{"roof":1.79,"lip":1.62,"glass":-0.6,"cowl":1.24,"start":-0.43,"end":0.64,"hatch":0.71,"shoulder":3.4},"housing":[0.58,0.69,0.91,-2.185,-2.03],"glass":[1.24,1.58,0.72,1.1,0.4],"mirrorsAt":[-0.47,-0.35],"luogo":[1.24,0.42,0.6,-0.5,1.76,0.76],"tergi":[[0.445,1.252,-0.62,0.3,-1.36,0.1,1],[-0.445,1.252,-0.62,0.3,1.36,-0.1,-1]],"pezzi":{"muso":[0,-9,9,-9,0.6,-9,-2.19],"coda":[0,-9,9,-9,0.73,2.53,9],"cofano":[0,-9,0.557,0.793,1.3,-2.095,-0.803,-0.045,-0.8],"baule":[0,-9,0.655,0.655,1.105,2.4485,2.53],"portaL":[-1,0.62,9,0.503,1.608,-0.462,0.447],"portaR":[1,0.62,9,0.503,1.608,-0.462,0.447],"parafL":[-1,0.512,0.96,0.395,1.03,-2.19,-0.5465],"parafR":[1,0.512,0.96,0.395,1.03,-2.19,-0.5465]},"rim":[0.2032,0.085,8],"parts":{"mirrorR":[6496,7131],"mirrorL":[14281,14916],"grille":[21796,25313],"lampFR":[35698,37663],"lampFL":[43892,45860],"plateF":[51384,51492],"plateR":[51588,51836],"lampRR":[53449,54752],"lampRL":[57130,58433],"board1":[59815,59911],"board2":[60151,60247],"board3":[60487,60583],"board4":[60823,60919],"board5":[61159,61255],"board6":[61495,61591],"board7":[61831,61927],"board8":[62167,62263],"crate1":[65949,68453],"crate2":[68453,70957],"crate3":[70957,73461],"crate4":[73461,75965],"apples":[75965,84933],"tipL":[100709,101148]}},"fire":{"length":7.149,"height":2.54,"nose":3.195,"tail":3.954,"cabin":{"roof":2.3205999999999998,"lip":2.1268000000000002,"glass":-1.1039999999999999,"cowl":1.6936,"start":-0.9101999999999999,"end":0.30959999999999993,"hatch":0.3893999999999999,"shoulder":3.4},"housing":[0.71,1,1.25,-2.96,-2.77],"glass":[1.6936,2.0812,0.4007999999999999,1.1,0.4],"offsetFront":0.9,"mirrorsAt":[-0.9558,-0.819],"luogo":[1.6936,0.05879999999999996,0.26399999999999996,-0.99,2.2863999999999995,0.8664],"tergi":[[0.5073,1.70728,-1.1268,0.34199999999999997,-1.36,0.1,1],[-0.5073,1.70728,-1.1268,0.34199999999999997,1.36,-0.1,-1]],"pezzi":{"muso":[0,-9,9,-9,0.79,-9,-3.075],"coda":[0,-9,9,-9,0.585,3.515,9],"cofano":[0,-9,0.63498,1.1840199999999999,1.762,-2.8083,-1.33542,-0.05129999999999999,-1.3319999999999999],"baule":[0,-9,0.4175,0.7425,1.3425,3.4819999999999998,3.56],"portaL":[-1,0.707,9,0.85342,2.11312,-0.94668,0.08957999999999994],"portaR":[1,0.707,9,0.85342,2.11312,-0.94668,0.08957999999999994],"parafL":[-1,0.615,1.12,0.6,1.385,-2.99,-0.925],"parafR":[1,0.615,1.12,0.6,1.385,-2.99,-0.925]},"rim":[0.2858,0.105,5],"parts":{"mirrorR":[6734,7372],"mirrorL":[14784,15422],"grille":[22466,26681],"beacon":[54666,57228],"lampFR":[34130,36153],"lampFL":[40899,42922],"plateF":[49477,49585],"bell":[49585,52000],"siren":[52000,54666],"capR":[58751,61101],"capL":[73223,75574],"lampRR":[104419,108945],"lampRL":[119359,123885],"hose1":[135022,141961],"hose2":[141961,146952],"hose3":[146952,153372],"plateR":[159064,159268],"ladder":[159864,164352],"suction1":[165429,169428],"suction2":[169428,173425],"tipL":[195610,195954]}},"suv":{"length":4.616,"height":1.682,"nose":2.282,"tail":2.335,"cabin":{"roof":1.677,"lip":1.62,"glass":-1,"cowl":1.09,"start":-0.25,"end":1.98,"hatch":2.03,"shoulder":3.4},"housing":[0.885,1.012,1.175,-0.723,-0.573],"glass":[1.09,-0.2,1.93,1.1,0.4],"cofano":[0.674,0.778,0.045,0.404],"luogo":[1.085,0.17,1.1,-0.5,1.6,0.735],"tergi":[[0.06,1.115,-1.004,-0.59,1.1,-0.838],[0.575,1.1,-0.856,-0.065,1.115,-0.98],[0.015,1.205,2.14,-0.335,1.225,2.13]],"rim":[0.256,0.1175,5],"parts":{"aerial":[94196,94462],"fogL":[94462,95537],"fogR":[95537,96611],"grille":[96611,99514],"lampFL":[99514,102704],"lampFR":[102704,105884],"lampRL":[105884,108103],"lampRR":[108103,110320],"mirrorL":[110320,112190],"mirrorR":[112190,114059],"plateF":[114059,114299],"plateR":[114299,114538],"railL":[114538,115339],"railR":[115339,116137],"spoiler":[116137,116695],"tipL":[116695,117121],"tipR":[117121,117547],"under":[117547,117768],"wiperL":[117768,117973],"wiperR":[117973,118177]}},"trillium":{"length":4.734,"height":1.436,"nose":2.303,"tail":2.431,"cabin":{"roof":1.441,"lip":1.378,"glass":-1.005,"cowl":0.945,"start":-0.09,"end":1.12,"hatch":1.92,"shoulder":3.4},"housing":[0.854,0.964,1.08,-0.729,-0.618],"glass":[0.945,-0.04,1.07,1.1,0.4],"luogo":[0.945,0.42,1.15,-0.55,1.395,0.715],"tergi":[[-0.52,0.985,-0.945,0.66,84,-6,1],[0.02,0.968,-1.02,0.5,80,-8,1]],"rim":[0.2545,0.1175,5],"parts":{"under":[87500,87781],"lampFR":[88300,92120],"lampFL":[92271,96101],"grille":[96425,97608],"plateF":[98153,98381],"plateR":[98381,98611],"lampRR":[99139,101222],"lampRL":[101354,103432],"mirrorL":[103871,107843],"mirrorR":[107843,111818],"wiper":[111818,112012]}},"shale":{"length":5.681,"height":1.788,"nose":2.642,"tail":3.04,"cabin":{"roof":1.79,"lip":1.7,"glass":-1.6,"cowl":1.348,"start":-0.98,"end":0.9,"hatch":2.9,"shoulder":3.4},"housing":[0.963,1.181,1.348,-1.058,-0.949],"glass":[1.13,-0.93,0.85,1.1,0.4],"luogo":[1.15,0.24,1.02,-0.95,1.735,0.8],"tergi":[[-0.7,1.341,-1.655,1.15,84,-2,1]],"rim":[0.2545,0.14,6],"parts":{"barF":[60095,62846],"barR":[62969,64441],"lampFR":[64555,66163],"lampFL":[66356,67966],"grille":[68221,68462],"plateF":[68914,69175],"plateR":[69175,69436],"tonneau":[69857,73022],"mirrorL":[74889,75682],"mirrorR":[75682,76475],"wiper":[76475,76761],"under":[77480,77842]}},"crew":{"length":5.892,"height":1.973,"nose":2.805,"tail":3.086,"cabin":{"roof":1.938,"lip":1.875,"glass":-1.46,"cowl":1.36,"start":-0.6,"end":0.95,"hatch":1.06,"shoulder":3.4},"housing":[0.953,1.313,1.558,-1.129,-0.971],"glass":[1.33,-0.55,0.9,1.1,0.4],"cofano":[0.762,0.829,0.025,0.298],"luogo":[1.312,-0.05,0.66,-0.97,1.86,0.8],"tergi":[[0.06,1.392,-1.426,-0.66,1.35,-1.262],[0.62,1.36,-1.272,-0.08,1.392,-1.408]],"rim":[0.266,0.1375,6],"parts":{"aerial":[88637,88903],"bedbox":[88903,90458],"flapFL":[90458,90620],"flapFR":[90620,90782],"flapRL":[90782,90950],"flapRR":[90950,91118],"fogL":[91118,91848],"fogR":[91848,92577],"grille":[92577,95594],"hitch":[95594,96108],"lampFL":[96108,99936],"lampFR":[99936,103762],"lampRL":[103762,105590],"lampRR":[105590,107417],"mirrorL":[107417,109377],"mirrorR":[109377,111333],"plateF":[111333,111573],"plateR":[111573,111812],"stepL":[111812,112941],"stepR":[112941,114070],"tailgate":[114070,117282],"tipR":[117282,117780],"towhookL":[117780,117871],"towhookR":[117871,117962],"under":[117962,118267],"wiperL":[118267,118472],"wiperR":[118472,118675]}},"wagon":{"length":4.882,"height":1.652,"nose":2.371,"tail":2.512,"cabin":{"roof":1.632,"lip":1.575,"glass":-1.015,"cowl":1.005,"start":-0.12,"end":2,"hatch":2.06,"shoulder":3.4},"housing":[0.893,0.926,1.089,-0.743,-0.593],"glass":[1.006,-0.07,1.95,1.1,0.4],"luogo":[1.01,0.17,1.12,-0.5,1.555,0.735],"tergi":[[0.06,1.03,-1.018,-0.59,1.01,-0.838],[0.575,1.012,-0.862,-0.065,1.03,-0.99],[0.015,1.12,2.27,-0.335,1.14,2.26]],"rim":[0.2433,0.1125,5],"parts":{"aerial":[95770,96035],"fogL":[96035,96928],"fogR":[96928,97822],"grille":[97822,101822],"lampFL":[101822,104591],"lampFR":[104591,107358],"lampRL":[107358,109289],"lampRR":[109289,111208],"mirrorL":[111208,113071],"mirrorR":[113071,114939],"plateF":[114939,115178],"plateR":[115178,115417],"rackbars":[115417,116183],"railL":[116183,116984],"railR":[116984,117784],"spoiler":[117784,118337],"tipR":[118337,118814],"under":[118814,119025],"wiperL":[119025,119228],"wiperR":[119228,119430]}},"keuka":{"length":4.818,"height":1.65,"nose":2.318,"tail":2.499,"cabin":{"roof":1.654,"lip":1.548,"glass":-1.08,"cowl":1.062,"start":-0.06,"end":1.68,"hatch":2.31,"shoulder":3.4},"housing":[0.898,1.078,1.206,-0.776,-0.661],"glass":[1.056,-0.01,1.63,1.1,0.4],"luogo":[1.055,0.5,1.2,-0.6,1.596,0.765],"tergi":[[-0.54,1.102,-1.018,0.7,84,-6,1],[0.03,1.085,-1.094,0.52,80,-8,1]],"rim":[0.267,0.1275,5],"parts":{"under":[94059,94340],"barF":[94863,98222],"lampFR":[98461,101418],"lampFL":[101581,104540],"grille":[104868,106286],"plateF":[106934,107164],"plateR":[107164,107396],"barR":[108152,111254],"lampRR":[111453,111846],"lampRL":[111913,112306],"mirrorL":[113101,116858],"mirrorR":[116858,120611],"wiper":[120611,120795]}},"berlina":{"length":4.925,"height":1.472,"nose":2.406,"tail":2.52,"cabin":{"roof":1.443,"lip":1.385,"glass":-1.07,"cowl":0.972,"start":-0.22,"end":1.04,"hatch":1.88,"shoulder":3.4},"housing":[0.9,0.834,0.997,-0.773,-0.623],"glass":[0.945,-0.17,0.99,1.1,0.4],"luogo":[0.945,0.14,1,-0.56,1.375,0.72],"tergi":[[0.06,0.985,-1.073,-0.6,0.965,-0.868],[0.585,0.967,-0.892,-0.065,0.985,-1.045]],"rim":[0.256,0.1175,5],"parts":{"aerial":[92032,92298],"grille":[92298,95918],"lampFL":[95918,99182],"lampFR":[99182,102455],"lampRL":[102455,104810],"lampRR":[104810,107161],"mirrorL":[107161,109006],"mirrorR":[109006,110854],"plateF":[110854,111094],"plateR":[111094,111333],"tipL":[111333,111715],"tipR":[111715,112097],"under":[112097,112280],"wiperL":[112280,112483],"wiperR":[112483,112685]}}}
// END generated garage shapes
// Engine bay of the front-engined player cars (car frame, -z forward): the
// centre under the bonnet, from the measured outline. Crash fires anchor
// here (src/crash-fx.js), not on the cabin roof of a tall cab.
const frontEngine=new Set(['coupe','hauler','summit','trooper','rally','volta','fast69','ridge','plow','bus','farm','fire','roadster','trillium','shale','keuka','suv','crew','wagon','berlina','breakneck'])
export function engineBay(index){
  const m=models[index],sh=shapes[m?.file]
  if(!m||!frontEngine.has(m.file)||!sh)return null
  const cowlZ=sh.cabin?.glass??-(sh.nose-1.6),hood=sh.cabin?.cowl??sh.height*.62
  return {z:(-sh.nose+cowlZ)*.5,y:hood-.16,x:.32}
}
