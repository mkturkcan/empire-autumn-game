// Vehicle catalog. The index of an entry is its fleet (model) index: the
// key of renderer.trafficData, the STR1 file stem and the `variant` of a car.
// The first lineup.length entries are also the player lineup ids (motor.js),
// so a player car, its lite reflection, ghost and race opponent all resolve
// the same index. Older bodies keep their original tables through `donor`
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
//   livery  0 plain, 1 state trooper (dark blue, gold side stripe)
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
  {file:'coupe',name:'Stallion GT',donor:0,base:0,physics:3,engine:3,traffic:2.2,tint:2,
    warp:coupe,coach:{name:'stallion'},wheels:0,paints:[K,G,R,W,B,S,'#d99a1a',K]},
  {file:'hauler',name:'Granite TR',donor:4,base:0,physics:4,engine:3,traffic:1.5,tint:5,
    paints:[W,K,G,S,B,R,K,W],coach:{name:'pickup',options:{sport:true}},warp:{wheel:1.18,tread:1.12},wheels:1},
  {file:'summit',name:'Summit GTS',donor:4,base:0,physics:5,engine:3,traffic:2,tint:6,
    paints:[K,W,G,S,B,K,F,R],warp:summit,coach:{name:'crossover',options:{big:true}},wheels:1},
  // Original local traffic bodies.
  {file:'3',name:'Hudson Valley Wagon',donor:3,base:0,physics:0,engine:0,traffic:6,
    paints:[0,4,0,5,6,7,3,5],cylinders:4,gearing:{redline:6220,gears:[47,83,121,161,205,252]},stretch:1.126},
  {file:'4',name:'Catskill 4x4',donor:4,base:1,physics:1,engine:2,traffic:7,
    paints:[0,4,4,5,0,6,3,1],cylinders:6,gearing:{redline:6040,gears:[48,77,116,156,213,263]},stretch:1.26},
  {file:'5',name:'Adirondack Panel Van',donor:5,base:2,physics:2,engine:2,traffic:4,pace:.93,
    paints:[4,4,2,6,1,3,4,4],cylinders:4,gearing:{redline:4680,gears:[36,63,97,135,174,208]},stretch:1.013},
  // Generated traffic bodies.
  {file:'sedan',name:'Mohawk Sedan',donor:3,base:0,physics:3,engine:2,traffic:20,coach:{name:'sedan'},
    paints:[W,K,S,G,B,P,R,K],cylinders:4,gearing:{redline:6300,gears:[52,88,126,166,208,250]},stretch:1.08},
  {file:'crossover',name:'Seneca Crossover',donor:3,base:1,physics:1,engine:2,traffic:22,coach:{name:'crossover'},
    paints:[W,G,K,S,P,B,F,R],cylinders:4,gearing:{redline:6100,gears:[48,80,118,158,204,246]},stretch:1.2},
  {file:'pickup',name:'Ironwood 1500',donor:4,base:1,physics:4,engine:3,traffic:22,pace:.95,coach:{name:'pickup'},
    paints:[W,K,G,S,W,R,B,F],cylinders:8,gearing:{redline:5600,gears:[44,74,108,146,186,226]},stretch:1.32},
  {file:'trooper',name:'State Trooper',donor:3,base:0,physics:3,engine:3,traffic:3,pace:1.04,livery:1,
    coach:{name:'sedan',options:{trooper:true}},stripe:[.74,-.15],
    paints:['#141d33','#141d33','#141d33','#141d33','#141d33','#141d33','#141d33','#141d33'],
    cylinders:8,gearing:{redline:6000,gears:[54,92,132,172,214,256]},stretch:1.16},
  // Scenery only: parked in a village (src/parked.js), never in traffic.
  {file:'bus',name:'Saranac Schoolcoach',donor:4,base:1,physics:4,engine:3,traffic:0,coach:{name:'bus'},
    paints:Array(8).fill('#f0a20f'),cylinders:6,gearing:{redline:2600,gears:[22,38,56,74,92,104]},stretch:1.5},
]
// Names of the original local traffic bodies, in donor order 3..5.
export const localVehicles=models.filter(m=>m.donor>=3&&m.file===String(m.donor)).map(m=>m.name)
export const modelOf=v=>models[v]??models[0]
export const donorOf=v=>modelOf(v).donor
// Donor of the wheel and tyre mesh (player trucks borrow the Falco R wheels).
export const wheelDonor=v=>modelOf(v).wheels??modelOf(v).donor
// Bodies that are not mid- or rear-engined sports cars.
export const isLocal=v=>v>=3

// Weighted traffic choice. Keyed on the position so the variant does not
// consume the traffic random stream. `roll` keeps the old stream intact.
const pool=[]
for(const [i,m] of models.entries())if(m.traffic)pool.push([i,m.traffic])
const poolTotal=pool.reduce((a,[,w])=>a+w,0)
export function trafficVariant(roll,d,direction){
  let x=Math.imul(Math.round(d*8)^(direction>0?0x4ab08325:0x688fd9dd),0x6b43a9b5)
  x=Math.imul(x^x>>>16,0x21f0aaad)
  x=Math.imul(x^Math.floor(roll*65536),0x2c1b3c6d)
  let t=((x^x>>>15)>>>0)/4294967296*poolTotal
  for(const [i,w] of pool){if(t<w)return i;t-=w}
  return pool[pool.length-1][0]
}
// Compatibility: the variant of a car of physics class `id` at this spot.
export function variantAt(id,d,direction){
  return trafficVariant(id/3+.1,d,direction)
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
  return Promise.all(models.map((_,i)=>load(i,true)))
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
export function fitView(index,cam,v){
  const m=models[index]
  if(!m||index<3||!v)return v
  const key=index*8+cam
  let out=viewCache.get(key)
  if(out)return out
  const sh=shapes[m.file]??{},length=sh.length??4.6,height=sh.height??1.3,nose=sh.nose??2.3
  const tall=Math.max(0,height-1.2)
  if(cam<2)out={...v,z:v.z+Math.max(0,length-4.5)*.62+tall*.9,y:v.y+tall*(cam?.9:.62)}
  else if(cam===2)out={...v,z:(sh.cabin?.start??-.15)-.53,y:(sh.cabin?.cowl??Math.max(.95,height-.55))+.19}
  else if(cam===3)out={...v,z:-nose-.06,y:v.y+tall*.3}
  else out=v
  viewCache.set(key,out)
  return out
}
// Lift (m) of the eye and cabin, cabin width scale and eye drop relative to
// the dash, by vehicle class.
const seats={hauler:[.6,1.12,.05],pickup:[.6,1.12,.05],summit:[.42,1.08,.03],crossover:[.34,1.05,.03],
  sedan:[.1,1.03,0],trooper:[.1,1.03,0],coupe:[0,1.02,0],'3':[.2,1.04,0],'4':[.42,1.08,.03],'5':[.5,1.08,.03]}
export function cockpitFit(index){return index>=3?seats[models[index]?.file]??null:null}
// Generated block: per-model measurements written by tools/garage.mjs.
// BEGIN generated garage shapes
export const shapes={"coupe":{"length":4.674,"height":1.38,"nose":2.246,"tail":2.427,"cabin":{"roof":1.355,"lip":0.825,"glass":-0.55,"cowl":0.9078608067385271,"start":0.27,"end":0.95,"hatch":1.06,"shoulder":3.4},"housing":[0.844,0.855,1.013,-0.463,-0.358],"glass":[0.887,0.32,0.9,1.1,0.4]},"hauler":{"length":5.97,"height":1.985,"nose":2.985,"tail":2.986,"cabin":{"roof":1.985,"lip":1.3,"glass":-1.21,"cowl":1.5060193926687848,"start":-0.56,"end":1,"hatch":1.44,"shoulder":3.4},"housing":[0.948,1.346,1.564,-1.098,-0.985],"glass":[1.41,-0.51,0.95,1.1,0.4]},"summit":{"length":4.909,"height":1.605,"nose":2.454,"tail":2.455,"cabin":{"roof":1.66,"lip":0.9,"glass":-0.88,"cowl":1.06,"start":-0.14,"end":2.029,"hatch":1.14,"shoulder":3.4},"housing":[0.854,0.948,1.106,-0.753,-0.648],"glass":[0.995,-0.09,1.979,1.1,0.4]},"sedan":{"length":4.871,"height":1.44,"nose":2.415,"tail":2.456,"cabin":{"roof":1.44,"lip":0.76,"glass":-0.88,"cowl":0.94,"start":-0.05,"end":0.9,"hatch":1,"shoulder":3.4},"housing":[0.835,0.919,1.077,-0.773,-0.668],"glass":[0.97,0,0.85,1.1,0.4],"rim":[0.241,0.1175,10]},"crossover":{"length":4.59,"height":1.669,"nose":2.244,"tail":2.346,"cabin":{"roof":1.66,"lip":0.9,"glass":-0.88,"cowl":1.11,"start":-0.14,"end":1.9200000000000002,"hatch":1.14,"shoulder":3.4},"housing":[0.828,0.999,1.157,-0.753,-0.648],"glass":[1.045,-0.09,1.87,1.1,0.4],"rim":[0.24,0.1175,5]},"pickup":{"length":5.97,"height":1.985,"nose":2.985,"tail":2.986,"cabin":{"roof":1.985,"lip":1.3,"glass":-1.21,"cowl":1.5060193926687848,"start":-0.56,"end":1,"hatch":1.44,"shoulder":3.4},"housing":[0.932,1.346,1.564,-1.098,-0.985],"glass":[1.41,-0.51,0.95,1.1,0.4],"rim":[0.255,0.1325,6]},"trooper":{"length":5.045,"height":1.513,"nose":2.589,"tail":2.456,"cabin":{"roof":1.44,"lip":0.76,"glass":-0.88,"cowl":0.94,"start":-0.05,"end":0.9,"hatch":1,"shoulder":3.4},"housing":[0.835,0.919,1.077,-0.773,-0.668],"glass":[0.97,0,0.85,1.1,0.4],"rim":[0.216,0.1175,8]},"bus":{"length":10.726,"height":3.06,"nose":5.432,"tail":5.294,"cabin":{"roof":3.06,"lip":1.5,"glass":-3.42,"cowl":1.6908571428571426,"start":-3.12,"end":5.15,"hatch":2.9,"shoulder":3.4},"housing":[1.196,1.911,2.049,-3.094,-2.986],"glass":[1.76,-3.07,5.1,1.1,0.4],"rim":[0.286,0.145,8]}}
// END generated garage shapes
// Engine bay of the front-engined player cars (car frame, -z forward): the
// centre under the bonnet, from the measured outline. Crash fires anchor
// here (src/crash-fx.js), not on the cabin roof of a tall cab.
const frontEngine=new Set(['coupe','hauler','summit'])
export function engineBay(index){
  const m=models[index],sh=shapes[m?.file]
  if(!m||!frontEngine.has(m.file)||!sh)return null
  const cowlZ=sh.cabin?.glass??-(sh.nose-1.6),hood=sh.cabin?.cowl??sh.height*.62
  return {z:(-sh.nose+cowlZ)*.5,y:hood-.16,x:.32}
}
