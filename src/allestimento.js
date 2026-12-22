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
  [-2.24,2.43,.89,.225,1.0,1.36, -.02,.57,-1.30,.0, .10,1,.98,.955, .32,0],
  [-2.94,2.90,1.36,.44,1.07,1.99, -.66,.93,-1.85,.0, .13,1.14,1.1,.705, .15,0],
  [-2.43,2.46,.98,.315,.96,1.58, -.38,.66,-1.60,.0, .10,.95,.95,1.083, .30,0],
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
  const c=coatOf(o)
  if(car.setOrder)return car.setOrder(c)
  car.setPaint(o.paint)
  car.params.coachFinish.value.y=o.fin===3||o.fin===4?1:o.fin===2?2:0
}
export function vesti(car,order,model=car.data.model??car.data.id){
  const o=cleanOrder(order,model<6?model:0)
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
  const g=app.game,todo=grid.filter(r=>r.order&&!g.stable?.has(r.name)),idle=globalThis.requestIdleCallback??(f=>setTimeout(f,90))
  const next=()=>{
    if(!app.menu?.page)return // the drive has begun: the grid builds what is missing
    const r=todo.shift();if(!r||!g.racer||!g.trafficData)return
    g.racer({name:r.name,order:r.order,tint:r.tint,id:r.carId,variant:r.carId});idle(next)
  }
  if(todo.length)idle(next)
}
