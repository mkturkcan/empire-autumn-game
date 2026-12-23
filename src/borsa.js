// Borsa, the purse: how many triangles the trees of a picture may take on this very Mac (cambio.js spesa, grove-view.js affolla). That number was reckoned, never
// measured there, so every drive measures it. Passo (driving-resolution.js) draws fewer points when the card is late, picture by picture. Corners cost time as well, so trees
// and points share it: below soft() of the screen's side the trees give, and the fewer they have left the smaller the picture may be. They give before the picture
// goes down to its floor and before the drive goes down to thirty pictures a second (scelta.js). Trees change their form nearer to the car then, never at one blow: the share creeps.
//   less   two seconds running with a picture smaller than that; at once and by a quarter where pictures come late or the floor is reached
//   more   eight seconds running with a picture ROOM larger than that and none late, back to what the strength of the chip lets one expect. Beyond that, as far as the last
//          of the three ends, only at the full size and when the card's own clock says that more than a third of its time is left.
//          What has to be taken back soon after that is out of reach for a minute, then for two, then for four …
import {machine,rich} from './leggero.js'
const KEY='empire-autumn-trees',fissa=1e6*+(new URLSearchParams(globalThis.location?.search??'').get('spesa')??0)
// The least (a picture has as many triangles then as one of version 11 had, in which every Mac was driven until December 2026), what is expected of this chip, the most.
// fissa: ?spesa=2.2, in millions, for tests; no drive changes that one. The next visit begins half way between what is expected and what the last drive ended with.
export const SPESA=[1.2e6,Math.min(4.5e6,Math.max(2e6,1.25e6*(machine.power||2.4))),4.5e6],spesa={value:fissa||begin(SPESA,remembered()),fissa:!!fissa}
export function begin([least,fair,most],last){return last>0?Math.min(most,Math.max(least,Math.sqrt(fair*last))):fair}
function remembered(){if(!rich)return 0;try{const k=JSON.parse(localStorage.getItem(KEY));return k?.name===machine.name?+k.value||0:0}catch{return 0}}
export function remember(){try{localStorage.setItem(KEY,JSON.stringify({name:machine.name,value:Math.round(spesa.value)}))}catch{}}
// ms that these trees cost a chip of power 1 beyond the least of them (fidelity.js frameCost counts the least): .78 of 3.36 ms on an RTX 5090, power 12, NY-218 at 4200 m
export const costo=()=>rich?TREES*Math.max(0,spesa.value-SPESA[0])/1e6:0
const TREES=5.2,EASY=8,SOON=15,ROOM=.13,DEAF=8
export const soft=(value,[least,fair])=>.58+.14*Math.min(1,Math.max(0,(value-least)/(fair-least)))
export class Borsa {
  constructor(){this.at=this.poor=this.easy=0;this.roof=Infinity;this.until=0;this.pause=60;this.rose=-1e9;this.deaf=DEAF}
  // Another drive, a pause: what was learned stays, half a judgement does not. (The first seconds are full of programs and trees that come late, and Passo is still
  // looking for its size: they count only where the picture is down at its floor.)
  rest(){this.poor=this.easy=0;this.deaf=DEAF}
  // After every second or so of driving. ends: [least, expected, most]; ms: what the card says of a picture, 0 where it says nothing. Returns what the trees may take.
  beat(value,ends,seconds,scale,plan,ms,fps){
    const [least,fair,most]=ends,rate=plan.rate||60,full=plan.maxScale,late=fps<.93*rate,now=this.at+=seconds,side=scale/full,edge=soft(value,ends)
    if((this.deaf-=seconds)>0&&scale>plan.floor+.04)return value
    if(side<edge){
      this.easy=0
      const hard=late||scale<=plan.floor+.04
      if(value<=least||(this.poor+=seconds)<(hard?1:2))return value
      this.poor=0
      if(now-this.rose<SOON){this.roof=value;this.until=now+this.pause;this.pause=Math.min(960,2*this.pause);this.rose=-1e9}
      return Math.max(least,value*(hard?.75:.88))
    }
    this.poor=0
    const free=!late&&(value<fair?side>=edge+ROOM:value<most&&side>=.985&&ms>0&&ms<640/rate)
    if(!free){this.easy=0;return value}
    if((this.easy+=seconds)<EASY)return value
    this.easy=0
    const next=Math.min(value<fair?fair:most,1.12*value)
    if(now<this.until&&next>=this.roof)return value
    this.rose=now
    return next
  }
}
