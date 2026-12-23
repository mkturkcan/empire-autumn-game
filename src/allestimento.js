import {Vector4} from 'three'
import {emptyOrder,emptyPlate} from './livery.js'
import {mio,Archivio,builds,coatOf,cleanOrder,decodeOrder,partsOf,plateGlyphs,rideOf,stock,tuneOf} from './officina.js'
import {montaCerchi} from './cerchi.js'
import {montaCarena,togliAla} from './carena.js'
import {lineup,colours,paint} from './motor.js'
import {livrea} from './vernice.js'

// Fits an order of the garage (officina.js) to a car: numbers into uniforms,
// wheels and added parts as meshes. Called at loading, in the garage and on the
// grid; the drive itself never comes here.

// Measures the graphics hang on: nose z, tail z, waist y, foot of the paint y |
// half width, roof y | number on the door z, y, on the bonnet z, x | sill stripe
// above the foot of the paint, size of the number on the door and on the bonnet,
// height at which stripes end on the tail | clear of the tail lamp, end on the nose.
export const misure=[
  [-2.22,2.27,.86,.15, .98,1.32, -.15,.53,-1.42,.0, .10,1,.94,.797, .23,0],
  [-2.29,2.34,.84,.14, 1.03,1.25, -.12,.53,-1.55,.0, .26,.92,.9,.81, .16,0],
  [-2.23,2.20,.83,.155,.95,1.25, -.10,.652,-1.32,.0, .13,.62,.86,.775, .12,0],
  [-2.38,2.42,.92,.235,.96,1.372, -.02,.60,-1.45,.0, .10,1,.95,.94, .30,0],
  [-2.94,2.93,1.34,.53,.99,1.95, -.76,.95,-2.20,.0, .13,1.14,1.1,.800, .16,0],
  [-2.45,2.47,1.0,.42,.98,1.73, -.38,.70,-1.60,.0, .10,1,.95,1.083, .30,0],
  // Trooper, Kestrel, Volta, Stallion 69, Ridgeback, plow, school bus
  [-2.40,2.44,.93,.20,.94,1.44, -.15,.60,-1.50,.0, .10,.95,.95,.95, .25,0],
  [-2.05,1.93,.90,.18,.91,1.41, -.15,.58,-1.35,.0, .10,.90,.85,.95, .25,0],
  [-2.39,2.53,.91,.24,.97,1.386, -.10,.56,-1.50,.0, .10,1,.95,.93, .20,0],
  [-2.28,2.44,.87,.20,.91,1.30, .10,.56,-1.30,.0, .10,1,.95,.95, .20,0],
  [-2.18,2.0,1.15,.42,.95,1.80, -.35,.80,-1.30,.0, .12,1,1,1.10, .20,0],
  [-3.20,3.80,1.70,.60,1.22,2.62, -.90,1.35,-2.40,.0, .12,1.1,1.1,1.40, .30,0],
  [-5.42,5.28,1.70,.55,1.22,3.06, -2.20,1.20,-4.30,.0, .12,1.2,1.1,1.40, .30,0],
  // orchard truck, pumper, Goshawk, Linnet
  [-2.30,2.58,1.24,.45,.945,1.82, -.05,.85,-1.40,.0, .12,1,1,1.0, .20,0],
  [-3.18,3.93,1.69,.60,1.10,2.54, -.55,1.25,-2.20,.0, .12,1.1,1.1,1.40, .30,0],
  [-2.30,2.37,.80,.17,1.02,1.13, -.10,.50,-1.55,.0, .10,.90,.90,.80, .18,0],
  [-2.10,1.95,.88,.18,.935,1.20, .05,.56,-1.25,.0, .10,.90,.90,.82, .20,0],
  // Trillium, Shale, Keuka, Trailside, 250 Crew, Highpeaks, Otsego
  [-2.20,2.38,.93,.20,.92,1.44, -.15,.60,-1.45,.0, .10,.95,.92,.95, .22,0],
  [-2.55,2.95,1.15,.45,1.01,1.79, -.45,.85,-1.75,.0, .12,1,1,1.1, .20,0],
  [-2.22,2.42,1.03,.28,.955,1.62, -.15,.68,-1.50,.0, .10,.95,.95,1.05, .22,0],
  [-2.20,2.25,1.05,.30,.93,1.69, -.15,.70,-1.45,.0, .10,.95,.95,1.05, .25,0],
  [-2.87,3.02,1.28,.45,1.0,2.0, -.75,.92,-1.95,.0, .13,1.1,1.1,1.1, .20,0],
  [-2.30,2.42,1.0,.28,.925,1.68, -.25,.66,-1.50,.0, .10,.95,.95,1.0, .25,0],
  [-2.34,2.42,.94,.20,.915,1.445, -.20,.60,-1.55,.0, .10,.95,.95,.98, .25,0],
  [-2.27,2.46,.91,.21,.96,1.389, -.15,.58,-1.50,.0, .10,1,.95,.96, .22,0], // Breakneck
]
// Share of metal in the turning face of each wheel design, and how far out its closed hub reaches.
const pieno={1:[.40,.22],2:[.46,.24],3:[.42,.24],4:[.52,.30],5:[.74,.34],6:[.66,.26],7:[.90,.50],8:[.93,.30],9:[.40,.22]}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)
export const disegnoUniforms=()=>({disegno:{value:emptyOrder().map(v=>new Vector4(...v))},targa:{value:emptyPlate().map(v=>new Vector4(...v))}})

function numeri(car,o,model){
  const p=car.params
  if(!p.disegno)Object.assign(p,disegnoUniforms())
  const d=p.disegno.value,q=misure[model]??misure[0],set=(i,...v)=>d[i]?.set(...v)
  set(0,o.design,o.numStyle?o.num:-1,o.numStyle,o.kit)
  if(o.design===15&&o.num<0)d[0].y=23 // NY-23A runs through the game's first road
  set(1,...rgb(o.a),o.tyre);set(2,...rgb(o.b),o.lamp)
  o.lip?set(3,...rgb(o.lip),1):set(3,.75,.76,.77,0)
  o.trim?set(4,...rgb(o.trim),1):set(4,0,0,0,0)
  // (the name in the lower stripe stands clear of the TURBO script on the Strale's door)
  set(5,q[0],q[1],q[2],q[3]);set(6,q[4],q[5],car.data.front,car.data.rear);set(7,q[6]-(o.design===4&&model===2?.11:0),q[7],q[8],q[9]);set(9,q[10],q[11],q[12],q[13]);set(10,q[14],q[15],0,0)
  o.rim?set(8,...rgb(o.rim),o.rimSheen):set(8,0,0,0,-1)
  // The same colours in light for the blur of a turning wheel (rolling.js).
  const m=p.mosso?.value,luce=(h,k)=>rgb(h).map(v=>.012+k*v**2.2)
  if(m){o.rim?m[0].set(...luce(o.rim,.62+.3*o.rimSheen),1):m[0].set(0,0,0,0);o.caliper?m[1].set(...luce(o.caliper,.95),1):m[1].set(0,0,0,0);const [f,h]=pieno[o.wheel]??[0,0];m[2]?.set(f,h,0,0)}
  const g=plateGlyphs(o.plate)??Array(8).fill(-1),t=p.targa.value
  // An odd number of characters is set half a step to the left (targhe.js).
  if(g[0]>=0&&o.plate.trimEnd().length%2)g[7]+=64
  t[0].set(...g.slice(0,4));t[1].set(...g.slice(4))
  // Any drawing sends the paint through veste(); 0 leaves it plain.
  p.coachFinish.value.x=(o.design||d[0].y>=0)&&(car.sa??=car.material.fragmentShader.includes('disegno['))?1:0
  livrea(car)
}
// The paint words are those of Motor.setOrder; without it the older three
// finishes and four rim colours stand in.
function lacca(car,o){
  const c=coatOf(o,car.data.model??car.data.id)
  if(car.setOrder)return car.setOrder(c)
  car.setPaint(o.paint)
  car.params.coachFinish.value.y=o.fin===3||o.fin===4?1:o.fin===2?2:0
}
export function vesti(car,order,model=car.data.model??car.data.id){
  const o=cleanOrder(order,model<lineup.length?model:0)
  lacca(car,o)
  numeri(car,o,model)
  if(car.cerchio!==o.wheel)montaCerchi(car,o.wheel)
  const lite=!!car.data.lite
  if(!lite&&model<2)togliAla(car.data.body,model,o.wing>0)
  montaCarena(car,model,lite&&model<2&&o.wing?{...o,wing:0}:o)
  car.setParts?.(partsOf(o))
  car.lift=rideOf(o,model)
  // The body only drops where Motor.pose() knows about it (lift).
  car.ordine=o
  return o
}
// What the player has ordered and earned, one for the whole game.
export function archivio(app){
  if(app.officina)return app.officina
  const b=app.officina=new Archivio(lineup.length,{staging:app.records?.offline??new URLSearchParams(location.search).get('test')==='1'})
  b.adopt(app.prefs.paints,app.prefs.designs,colours)
  return b
}
// The player's car as ordered, and everything that has to know of it: its image
// in the wet road, the way it drives, how it sounds, paint left on a rail.
export function consegna(app,order=archivio(app).orders[app.state.carId]){
  const {game,state}=app,id=state.carId,o=vesti(game.car,order,id)
  if(game.reflector)vesti(game.reflector,o,id)
  state.tune=tuneOf(o,id);mio.paint=o.paint
  state.railPaint=paint(o.paint).toArray()
  if(app.audio)app.audio.voice=o.voice
  if(game.sagoma)game.sagoma.shell=null // its own shadow is drawn anew
  game.force=true
  return o
}
// A ready-made car by its name ('Clove Runner'), a share code or an order
// {car,...}: await prendi(app,'Special Stage 82'). keep: also in the garage.
export async function prendi(app,what,keep=false){
  const b=typeof what==='string'?builds.find(b=>b.name.toLowerCase()===what.trim().toLowerCase()):null,c=!b&&typeof what==='string'?decodeOrder(what):null
  const car=b?.car??c?.car??what?.car??app.state.carId
  if(typeof what==='string'&&!b&&!c)throw Error('No such car: '+what+'. There are '+builds.map(b=>b.name).join(', '))
  const o=cleanOrder(b?{...stock(car),...b.o}:c?.order??{...stock(car),...what},car)
  if(app.state.carId!==car)await app.select(car)
  if(keep){const k=archivio(app);k.orders[car]=o;k.save()}
  return consegna(app,o)
}
// The cars of the opponents are built while a menu is open, one per idle moment:
// all five at the start of a race would be one long frame.
export function allena(app,grid){
  const g=app.game,todo=grid.filter(r=>r.order&&!g.stable?.has(r.name+r.carId)),idle=globalThis.requestIdleCallback??(f=>setTimeout(f,90))
  const next=()=>{
    if(!app.menu?.page)return // the drive has begun: the grid builds what is missing
    const r=todo.shift();if(!r||!g.racer||!g.trafficData)return
    // (a body that does not come with the start is fetched first)
    const build=()=>{g.racer({name:r.name,order:r.order,tint:r.tint,id:r.carId,variant:r.carId});idle(next)}
    g.trafficData[r.carId]?build():g.lieve(r.carId).then(build,()=>idle(next))
  }
  if(todo.length)idle(next)
}
