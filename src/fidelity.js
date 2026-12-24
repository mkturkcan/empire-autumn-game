import {machine,apparecchio,rich,lavish} from './leggero.js'
// Budgets expressed in world space. Only pixel density responds to frame
// time: the view of a hillside must not change when the GPU gets busy.
// plants: how much of the undergrowth, grass, leaves and loose things is there (1 at Cinematic). On an ordinary card at 1080p triangles cost more
// than pixels, so every module that scatters something multiplies its number by it. lite: the light game (leggero.js).
// output (the light game only): pixels of the canvas, which the last two passes fill (reconstruct.js outputExtent), however few the scene has. They cost
// .8 ms per million on a chip of power 1. A Mac gets nearly its whole built-in screen from the first M1 on (more would leave the scene below half of the
// side), 4K from an M3 Pro; an old PC as many as Medium; a phone seven tenths of its side, which on 460 points to the inch nobody can tell from all (apparecchi.js).
const output=apparecchio.canvas(machine.power)
function preset(label,scale,pixels,mirror,probe,air,shadow,density,ahead,back,forest,crown,limbs,stone,verge,plants){
  const road=Math.ceil(ahead/80)
  const rear=Math.ceil(back/80)
  const sight=Math.round(ahead*.908)
  return Object.freeze({label,scale,pixels,mirror,probe,air,shadow,density,ahead,back,forest,crown,limbs,stone,verge,plants,road,rear,sight,lite:label==='Low',rich:label==='Low'&&rich,lavish:label==='Low'&&lavish,output:label==='Low'?output:0})
}
export const profiles=Object.freeze([
  //             size   pixel cap  road  cube air   sun   near    road rear wood 3D  forks rock plant  plants
  preset('Auto',   0,    2100000, 0,     256,0,    0,     .87,    930,467, 734, 57,17.5,174,  1.07,  .45),
  // (the light game on a card of its own, a GeForce GTX 1060 for one, has room for nearly all pixels of the screen; on a strong Mac, `rich`, it has the
  // world of Medium and may draw every point of a 4K screen where there is time for it)
  lavish?preset('Low',1,8300000,.5,    256,.72,  2048,  .935,   935,467, 754, 64,18.3,310,  1.16,  .4):
  rich?preset('Low',...apparecchio.low(machine.power), .56,  192,.72,  1280, apparecchio.world[0], ...[774,467, 568].map(m=>m*apparecchio.reach), ...apparecchio.world.slice(1)):
  preset('Low',    ...apparecchio.low(machine.power), .344,  192,.72,  1280,  .68, ...[774,467, 568].map(m=>m*apparecchio.reach), 43,13.2,127,   .81,  .12),
  preset('Medium', .935, 2350000, .487,  256,.935, 1792,  .935,   935,467, 754, 64,18.3,188,  1.16,  .4),
  // High preserves the old Ultra resolution and reflection budget.
  preset('High',   1,    4020000, .64,   320,1,    2304,  1.,    1088,549, 924, 81,23.5,226,  1.37,  .55),
  preset('X-High', 1.067,5120000, .763,  384,1.14, 3072,  1.18,  1250,625,1082,102,31.0,282,  1.58,  .75),
  preset('Ultra',  1.17, 6720000, .875,  512,1.28, 3840,  1.38,  1410,709,1235,126,37.5,336,  1.83,  .9),
  // High-end desktop GPUs: 1.6x supersampled 1440p / 1.41x 4K (16.5 Mpx cap;
  // measured speed on an RTX 5090: README), a 6144
  // sun atlas plus an 8192 far cascade, forest to the streaming limit (19
  // chunks), 3D crowns to 230 m, a 1024 car probe refreshed every second
  // frame, a 0.9 road mirror. Effects never shrink in motion.
  Object.freeze({...preset('Cinematic',1.6,16500000,.9,1024,1.42,6144,2,1490,690,1330,230,50,470,2.9,1),locked:true,cascade:8192})
])
// What a frame costs on a GeForce GTX 1060 (power 1 in leggero.js) on a heavy stretch in rain: [ms at any size, ms per million pixels].
// From the photo studio, all draws of NY-73 at 1500 m in rain timed one by one on an RTX 5090 (12 here), Dec 22; Low from the graphics inside a processor
// (.16), the same place, 0.1, 0.4 and 1.7 million points, and once more for the rich world of a strong Mac (in one page and in turns: its
// wood costs 8 %, ground and rock 8 to 12, the four reads of the sun map nothing one could measure).
// (canvasCost: of the light game's share per million pixels, what resolve and film take; they follow the canvas, the rest follows the scene.)
// (On the timing page, .64 in the dry and .86 in rain.)
// (In the evening, leaves, needles and rain cheaper: 6.9 ms per million points of the scene at 1500 m in rain, 4.8 on NY-23A in the dry.)
// (What does not follow the points, once more in quiet minutes, Dec 22: 11 to 18 on the small chip, which is worse at small triangles than a Mac, and a
// third of that was the sheet of the car's mirrors, specchio.js, which costs half to two thirds of it since 22:13. 4.5 lies between: a drive starts a little smaller and is
// where it belongs two to five seconds later.)
// (A phone's rich form, the small chip again, NY-218 at 4200 m in the dry: 51, 65 and 87 ms with .3, .6 and 1.2 million points on a canvas of 1.3, Dec 24.)
export const canvasCost=.8
// skyCost: what a point costs under each weather of climate.js (Changing, After rain, Rain, Dry, Snow, Storm) when it costs 1 in rain; only what was measured.
export const skyCost=Object.freeze([1,1,1,.75,1,1])
export const frameCost=Object.freeze([[23,9.6],lavish?[4.5,7.7]:rich?[4.2,6.6]:[2.5,6.4],[23,9.6],[26.5,9.6],[40,9.6],[49,9.5],[62,9.1]])
// Auto: the finest preset that leaves a fifth of the frame free while it draws at least 72 of 100 pixels of the screen
// (the finest one: all of them). `light`: this page is the light game.
export function automatic({power=1,memory=8}={},width=1280,height=720,dpr=1,rate=60,light=false){
  if(light)return 1
  const native=Math.max(.25,width*height*dpr*dpr/1e6),ms=.8*1000/(rate||60)*power
  let best=2
  for(let i=3;i<profiles.length;i++){
    const p=profiles[i],[fixed,each]=frameCost[i]
    if(fixed+each*Math.min(native,p.pixels/1e6)*(p.locked?1:.72)<=ms&&(memory>4||i<4))best=i
  }
  return best
}
// A renderer string naming a current desktop flagship class GPU.
export function highEndGPU(name=''){
  return /RTX\s*(40[789]0|50[6789]0)|RTX\s*(PRO\s*)?[56]000|RX\s*(7[89]00|90[67]0)|Radeon\s*(Pro\s*)?W7[89]00/i.test(name)&&!/Laptop|Mobile|Max-Q/i.test(name)
}
export const qualityNames=profiles.map(q=>q.label)
export function pixelBudget(index,adaptive,parked,dynamic=index===0){
  const view=profiles[index]||profiles[0]
  const ceiling=view.scale||1
  const driving=dynamic&&!parked
  const scale=driving?Math.min(ceiling,adaptive):ceiling
  // The light game keeps one size for all that hangs on the picture's: a step of the resolution moves a rectangle and makes no texture anew.
  if(view.lite)return {view,scale,mirrorScale:parked?Math.max(view.mirror,.344):view.mirror,driving}
  let mirrorScale=view.mirror||(scale>.93?.463:.354)
  if(parked&&index!==1)mirrorScale=Math.max(mirrorScale,.712)
  // A wet road only samples the low frequencies of the reflection.
  // Scale this pass separately while protecting the finest preset at rest.
  if(driving&&scale<1)mirrorScale=Math.min(mirrorScale,.219+scale*.363)
  return {view,scale,mirrorScale,driving}
}

// Cinematic on a 4K screen: 1.22 points each way while the game runs, all 1.41 (view.pixels) only where nobody waits
// for the next frame: photo mode, stills, films (renderer.js fine). A stop changes nothing: a new target would be a hitch.
export const running=12350000
export function renderPixelCap(view,fine=true){
  return view.locked&&!fine?Math.min(view.pixels,running):view.pixels
}

// Preserve automatic scaling when a dense display is already pixel-capped.
// Fixed oversampling stops at the GPU budget even on a large monitor.
export function screenScale(width,height,dpr,scale,maxPixels){
  const limit=Math.sqrt(maxPixels/(width*height))
  return Math.min(dpr*scale,limit*Math.min(1,scale))
}

// World placement, coverage and lens are independent of off-screen buffers.
// The light can cover 76 m with a 30 mm texel while the moving view is
// sub-HD. Changes are amortized at the next complete shadow publication.
export function effectPlan(view,scale,adaptive,exportPixels=0){
  const driven=adaptive&&!exportPixels&&!view.locked&&!view.lite
  const air=view.air||scale
  const detail=driven?Math.min(air,.545+scale*.471):air
  const atlas=driven&&scale<.88?Math.min(view.shadow,scale<.673?2560:3072):view.shadow
  const paint=driven&&scale<.896?Math.min(view.probe,scale<.673?224:288):view.probe
  return {detail,atlas,paint}
}

// A puddle projects a fixed patch of the world. Distance and rotation
// invalidate that projection ahead of the normal multi-frame cadence.
// Refresh one face of the body probe on a different frame. A shadow
// refresh can borrow the spare slot, unless motion forces a refresh.
export function reflectionSchedule(frame,skip,moving,busy,roadTravel,headingChange,paintTravel,roadAge,paintAge){
  if(!moving)return (Number(!skip||frame%2===0||roadTravel>1.636||headingChange>.072))|
    (Number(paintTravel>.38&&(!skip||frame%2===1||paintTravel>1.795))<<1)
  const road=roadTravel>3.1||headingChange>.052||roadAge>=4||roadAge>=3&&!busy
  const paint=paintTravel>3.77||paintTravel>.62&&(paintAge>=4||paintAge>=2&&!road&&!busy)
  return Number(road)|(Number(paint)<<1)
}
