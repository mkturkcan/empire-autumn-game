// Scelta • which preset this computer gets, and what every drive teaches about it.
// Auto is the finest preset that holds the frame rate here with a sharp enough picture. It goes by the power of the graphics chip
// (leggero.js: its name, or a short test) and by what each preset costs (fidelity.js). Driving corrects the estimate: the size of
// the picture at once (driving-resolution.js), the preset only behind a menu or at the next start. Nothing jumps on the road.
import {profiles,automatic,frameCost,canvasCost,skyCost} from './fidelity.js'
import {machine,apparecchio,lite,lavish,forced,LIGHT} from './leggero.js'
import {costo} from './borsa.js'
import {real} from './route.js'
import {stacco} from './stacco.js'

const known=real&&machine.webgl,first=machine.light // what Auto meant when this page began
export class Scelta{
  constructor(rate=60){
    this.rate=rate||60;this.windows=[];this.auto=0;this.sky=2 // (the weather, climate.js: main.js keeps it up to date)
    if(known)this.auto=this.best()
    // Not even the smallest picture 60 times a second: begin with a steady 30.
    this.slow=known&&this.rate>45&&(lite?this.room(0)<apparecchio.steady:this.room(0,1)<.53)
    this.late=this.easy=0
  }
  best(power=machine.power){
    const w=globalThis.innerWidth||1280,h=globalThis.innerHeight||720
    return automatic({...machine,power},w,h,globalThis.devicePixelRatio||1,this.rate,lite)
  }
  // Low on a phone: 30 pictures a second and two thirds of the points, whatever the chip could do (apparecchi.js).
  frugal(q){return apparecchio.frugal&&q===1}
  // Refreshes that a picture stays, at the start of a drive with this setting (pacing.js).
  hold(q){return this.slow||this.frugal(q)?2:1}
  // The preset in force for the player's setting; 0 stays 0 where nothing is known about the machine.
  level(q){return !known?q:lite?1:q||this.auto}
  // The light game and the full one have different programs and pictures: does this setting need the other one, that is a new start?
  other(q){return known&&!forced&&!(apparecchio.presets<3&&lite)&&(q===1?!lite:q===0?lite?!first:machine.light:lite)}
  // Another frame rate is wanted.
  pace(rate){if(rate!==this.rate){this.rate=rate;if(known)this.auto=this.best()}}
  // On a Mac the light game is not the low end of anything, it is what was made for its chip, and the others say whom they are made for.
  name(q){
    const label=i=>!i||!apparecchio.own?profiles[i].label:i===1?apparecchio.own:profiles[i].label+stacco+'PC'
    return q||!known?label(q):'Auto'+stacco+label(this.auto)
  }
  // What a point costs under this weather, in rain 1.
  get load(){return skyCost[this.sky]??1}
  // What a frame costs a chip of power 1: [ms at any size, ms per million points of the scene]. In the light game with a canvas of the screen's own size
  // the last two passes no longer follow the scene.
  price(q){
    const i=this.level(q),[bare,each]=frameCost[i],most=profiles[i].output,fixed=bare+(i===1?costo():0)
    if(!most)return [fixed,each]
    const d=globalThis.devicePixelRatio||1,canvas=this.canvas=Math.min(most,(globalThis.innerWidth||1280)*(globalThis.innerHeight||720)*d*d)/1e6
    return [fixed+canvasCost*canvas,(each-canvasCost)*this.load]
  }
  // Million pixels that fit into a frame here.
  room(q,share=.8){
    if(!known)return Infinity
    const [fixed,each]=this.price(q)
    return Math.max(0,(share*1000/this.rate*machine.power-fixed)/each)
  }
  // One second of driving: what a frame cost the card (ms, 0 unknown), million pixels, frames a second, ms of the main thread.
  lesson(q,ms,pixels,fps,cpu,bare=true){
    if(!known)return
    this.cpu=cpu
    // No clock on the card (Safari, Firefox, phones): a rate below the wanted one tells the same, unless the processor is what lags.
    if(!ms){if(!(fps>4)||fps>this.rate*.93||cpu>620/fps)return;ms=1000/fps}
    // (A light sky proves a little less than it seems to: what is learned on a dry road must hold in rain as well, and nobody may begin there with a picture
    // that is too large.)
    const [fixed,each]=this.price(q),a=this.windows,power_=(fixed+each*pixels*(lite&&this.load<1?.88:1))/ms
    // Apple's chips lower their clock while there is time left, and 13 ms are 7 then: as long as the pictures come in time such a frame can only show that
    // the chip is stronger than thought. (Else a quiet drive would talk an M5 Pro down until the next start gave it the picture of an M2.)
    if(machine.mac&&power_<machine.power&&(fps>this.rate*.93||!(ms>.9*1000/this.rate)))return
    a.push(power_);if(a.length>48)a.shift()
    if(a.length>=6&&a.length%6===0||a.length===48&&(this.turn=(this.turn||0)+1)%12===0){
      // The heavy stretches count, not the easy ones.
      let power=[...a].sort((x,y)=>x-y)[Math.floor(a.length*.3)]
      // A strong Mac keeps its rich world (from a power of 2 on, leggero.js) as long as fewer points are the answer: only one that is late with nearly the
      // fewest, half of the screen's side, begins with the plain light game the next time.
      // (bare: and with the fewest trees, borsa.js)
      if(lavish&&(!bare||pixels>.3*this.canvas))power=Math.max(power,2.06)
      if(Math.abs(power/machine.power-1)>.07)machine.learn(power,lite?machine.light&&power<LIGHT*1.7:power<LIGHT*.8)
    }
  }
  // A computer that misses its rate even with the smallest picture (or because its processor is slow) shows a picture for
  // two refreshes: a steady 30 is smoother than 38 to 52. Back when there is room for the full rate again.
  // True when the beat has changed.
  // (bare: the trees have no triangles left to give, borsa.js; as long as they have, the picture stays at sixty)
  beat(pacer,plan,scale,ms,fps,bare=true){
    if(!known||!pacer.hz||plan.frugal)return false
    const rate=plan.rate
    if(pacer.hold>1){
      const f=plan.floor/scale
      this.easy=ms>0&&ms*(.5+.5*f*f)<.66*1000/Math.min(60,pacer.hz)&&!(this.cpu>11)?this.easy+1:0
      if(this.easy<8)return false
      pacer.hold=1
    }else{
      const least=bare&&scale<=plan.floor+.04,free=ms>0&&ms<.8*1000/rate
      this.late=rate>45&&fps<.88*rate&&(least||free)?this.late+1:0
      if(this.late<4)return false
      pacer.hold=Math.max(2,Math.round(pacer.hz/32))
    }
    this.late=this.easy=0
    return true
  }
  // Behind a menu: take the better preset if the drive has shown it, with a margin so that it does not go to and fro.
  settle(){
    if(!known||lite||this.windows.length<12)return false
    const up=this.best(machine.power*.87),down=this.best(machine.power*1.12),next=up>this.auto?up:down<this.auto?down:this.auto
    if(next===this.auto)return false
    this.auto=next;this.windows.length=0;return true
  }
}
