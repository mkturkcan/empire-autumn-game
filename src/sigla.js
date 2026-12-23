// Sigla (opening titles). Behind the start menu the car drives itself along
// this road's best stretch, and the camera cuts between a few long shots.
// The start page itself is in pagine.js.
import {routeName,real,LENGTH,clamp} from './route.js'
import {openings} from './itinerary.js'

const {cos,PI}=Math
// Pages that would hide the drive behind a close look at the parked car.
const parkedPages=['garage','workshop','photo']
// Pages with a list on the left and a map on the right: the camera steps back
// and the car stands small in the gap between them. Pages with one list: the car
// has what is left of the picture. Share of the width right of the middle.
const between=['routes','course','events','finish','pause'],alone={settings:.335,controls:.27,credits:.27,route:.22,lookouts:.22,standings:.22,splits:.22,race:.22,trial:.22,lobby:.22}
export const standsAt=page=>between.includes(page)?.022:alone[page]??null
// Orbit cameras (orbit.js): azimuth 0 looks along the road from behind, PI
// back at the nose. Per second: turn, climb and dolly, all very small. The shift
// keeps the car right of the menu. Always from the middle of the road and
// below the branches: nothing may come between the lens and the car.
const lenses=[
  {azimuth:.42,pitch:.105,radius:9.6,height:.95,fov:38,turn:-.011,climb:.002,dolly:.05},     // from behind, three quarters
  {azimuth:2.62,pitch:.075,radius:8.6,height:.8,fov:37,turn:.013,climb:.002,dolly:-.04},     // the nose, three quarters
  {azimuth:.62,pitch:.075,radius:8.2,height:.75,fov:41,turn:-.012,climb:.002,dolly:.03},     // low along the flank
  {azimuth:2.86,pitch:.13,radius:11.5,height:1,fov:36,turn:.009,climb:-.002,dolly:-.06},     // the nose, from farther off
  {azimuth:.22,pitch:.16,radius:13,height:1.2,fov:44,turn:-.007,climb:-.003,dolly:-.08}      // the road, the car in it
]
// Chosen on pictures of every road, one lens for each 180 m from its opening:
// the rock cut of the clove, the wall of Whiteface, the lakes beside NY-73.
const reels={ny23a:[2,1,4,3,0],whiteface:[1,3,0,1,2],ny86:[1,3,4,1,2],ny9n:[0,1,2,3,4],ny73:[4,1,4,3,4],ny218:[0,1,4,1,2]}
const shots=(reels[routeName]??[0,1,4,3,2]).map(i=>lenses[i])
const LAST=9.5,FADE=.42                    // seconds a shot stays, and its fade
const idle={throttle:0,brake:0,turn:0,hand:0}
export const openingAt=()=>real?openings[routeName]??60:0
export class Sigla{
  constructor(app){this.app=app;this.on=false;this.orbit=null}
  begin(){
    const {app}=this
    this.on=true;this.from=openingAt();this.shot=0;this.clock=0;this.aside=0;this.to=.022
    app.state.trafficEnabled=false // nobody drives between the lens and the car; main.js switches it back
    app.state.reset(this.from,'drive')
    this.roll()
    this.frameShot()
  }
  // Cruise control does the driving: right lane, other cars, no drama.
  roll(){
    const s=this.app.state
    s.autopilot=true;s.passing=null;s.nextPlan=0;s.cruiseLane=s.l
    s.vel=19;s.rpm=clamp(s.setRatio(true),955,s.maxRPM)
  }
  end(){
    if(!this.on)return
    this.on=false
    this.app.state.autopilot=false
    this.app.menu.root.style.removeProperty('--curtain')
  }
  get moving(){return this.on&&!!this.app.menu.page&&!parkedPages.includes(this.app.menu.page)}
  frameShot(){
    const s=shots[this.shot],t=this.clock,view=this.app.game?.canvas,tall=view&&view.clientWidth<.9*view.clientHeight
    // The whole car stands above the strip of the menu, right of the road's name; on an upright phone, over it.
    const k=this.aside*this.aside*(3-2*this.aside),mix=(a,b)=>a+(b-a)*k,radius=s.radius+s.dolly*t
    this.orbit={azimuth:s.azimuth+s.turn*t,pitch:s.pitch+s.climb*t,radius:mix(radius,Math.max(14,radius*1.4)),height:s.height,fov:mix(s.fov,40),shift:mix(tall?.03:.215,this.to),rise:mix(tall?.3:.13,.02),film:true}
  }
  step(seconds){
    const {app}=this,s=app.state,was=this.clock
    this.clock+=seconds
    const at=standsAt(app.menu.page),f=1-Math.exp(-4.5*seconds)
    if(at!=null)this.to=this.aside<.02?at:this.to+(at-this.to)*f
    this.aside+=((at!=null?1:0)-this.aside)*f
    if(this.clock>=LAST){
      this.clock=0;this.shot=(this.shot+1)%shots.length
      // Out of road, or stuck behind something: back to the start of the
      // stretch while the picture is dark.
      if(s.d>LENGTH-420||s.vel<4){app.state.reset(this.from,'drive');this.roll()}
      app.game.force=true
    }
    const dark=Math.max(1-this.clock/FADE,(this.clock-(LAST-FADE))/FADE,0)
    if(dark||was<FADE||was>LAST-FADE)app.menu.root.style.setProperty('--curtain',(.5-.5*cos(PI*Math.min(1,dark))).toFixed(3))
    this.frameShot()
  }
  tick(dt){this.app.state.tick(idle,dt)}
}
