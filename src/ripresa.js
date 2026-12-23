// Ripresa: the camera on the road. It hangs behind the car on springs instead
// of a rod: the car pulls away under power, comes closer and the view dips
// under braking, in a bend it drifts to the outside, leans into the bend and
// looks through it, over a crest it floats, above 80 mph wind and road shake it
// a little, behind another car the wake does, and the boost gives it a kick.
// At rest every spring is at zero and the picture is the plain one, so stills
// never change. The same springs move the driver's head (cockpit.js).
//
// It runs on the clock of the drive (s.time): slow motion slows it too, and
// a pause stops it. After a cut it starts settled.
import {PAVE,SPAN,bank,clamp,grade,heading,real,smooth,terrainHeight} from './route.js'

const {abs,atan,cos,exp,max,min,sin,sqrt,PI}=Math
// The driver's head keeps still for now: no kicks, no shake, and it leans half as much as the camera behind the car. The picture of the cabin is gathered from several
// pictures, and those do not follow a head that turns quickly: it smeared. (1 as soon as they do.)
const neck=0
const keys=['back','side','up','nod','lean','hx','hy','hz','hnod','hroll','arrivo']

export const ripresa={
  amount:1, // 1 full, .45 calm, 0 fixed (settings, reduced motion)
  time:-1,d:0,view:-1,gear:1,
  wide:0,look:0,trail:0,shaking:0,swerve:0,water:0,burn:false,
  // After a recovery (main.js, rimetti) the camera begins farther away and higher and comes in with the first second of the drive: taking off again.
  lontano:false,
  // The driver's head: metres and radians against the seat.
  head:{x:0,y:0,z:0,pitch:0,yaw:0,roll:0},
  // A push from outside (colpo.js): right, up, back in m/s.
  kick(x,y,z){this.sideV+=x;this.upV+=y;this.backV+=z;this.hxV-=x*.35;this.hyV-=y*.3;this.hzV-=z*.35},
  // What goes well is felt in the picture too (brio.js): the slap of air of a
  // close pass pushes it aside, a place won or a perfect start pulls at it.
  answer({kind,big,side}){
    const A=this.amount
    if(kind==='near'){this.sideV-=(side||0)*(big?1.5:1)*A;this.hxV-=(side||0)*.14*A*neck;this.shaking+=.45*A}
    else if(kind==='pass'){this.backV+=.9*A;this.wide+=1.1*A}
    else if(kind==='launch'){this.backV+=(big?1.3:.6)*A;this.nodV+=.03*A}
  },
  settle(s){
    for(const k of keys)this[k]=this[k+'V']=0
    this.wide=this.look=this.trail=this.shaking=this.swerve=this.water=0;this.burn=false
    this.time=s?s.time:-1
    this.gear=s?s.gear:1
    if(this.lontano)this.arrivo=this.amount
    const h=this.head
    h.x=h.y=h.z=h.pitch=h.yaw=h.roll=0
  },
  spring(k,target,hz,damping,h){
    const w=2*PI*hz,v=k+'V'
    this[v]+=((target-this[k])*w*w-2*damping*w*this[v])*h
    this[k]+=this[v]*h
  },
  // Advance to the time of the state. cut: the picture jumps anyway.
  step(s,view,cut=false){
    const dt=s.time-this.time
    if(cut||view!==this.view||dt<0||dt>.3||abs(s.d-this.d)>24||this.amount===0){
      this.settle(s)
      this.view=view;this.d=s.d
      return
    }
    this.time=s.time;this.d=s.d
    if(dt===0)return
    this.lontano=false
    const u=abs(s.vel),fast=smooth(11,45,u),A=this.amount
    const ax=clamp(s.ax||0,-13,9),ay=clamp(s.ay||0,-13,13),over=s.over||0,drift=s.drift||0
    const g=clamp((s.normalG??1)-1,-.35,.3),gust=clamp(s.wind||0,-1.4,1.4) // (raffica.js)
    // A gear change gives the head a nod: the pull is gone for a moment.
    if(s.gear!==this.gear){
      if(u>6&&s.gear>0&&this.gear>0){const up=s.gear>this.gear?1:-.7;this.backV-=.9*up*A;this.nodV-=.085*up*A;this.hzV+=.16*up*A*neck;this.hnodV-=.1*up*A*neck}
      this.gear=s.gear
    }
    // Standing water takes hold of the front wheels: a dip, to the side of the deeper one.
    const w=s.ride?.wheels,wet=w?max(w[0].puddle,w[1].puddle)*smooth(11,30,u):0
    if(wet>this.water+.22){const p=wet-this.water;this.nodV-=.17*p*A;this.backV-=1.1*p*A;this.hzV-=.22*p*A*neck;this.sideV+=(w[1].puddle-w[0].puddle)*.6*A;this.shaking+=.5*p*A;this.water=wet}
    else this.water+=(wet-this.water)*(1-exp(-dt*4))
    // The boost comes as a blow in the back, once, and then as a wide view.
    const draft=s.draft||0
    if(over>.2&&!this.burn){this.burn=true;this.backV+=1.7*A;this.nodV+=.05*A;this.hzV+=.34*A*neck;this.hnodV+=.09*A*neck;this.shaking+=.5*A}
    else if(over<.08)this.burn=false
    // (In the wake of another car nothing holds it back any more: it closes up.)
    const back=(ax>0?ax*.078:ax*.062)+over*.42-draft*.32
    const n=Math.ceil(dt/.0085-1e-6),h=dt/n
    for(let i=0;i<n;i++){
      this.spring('back',back*A,1.25,.74,h)
      this.spring('side',(-ay*.04-drift*(s.driftSide||0)*.25-gust*.2)*A,1.05,.8,h)
      this.spring('up',(-.13*fast-max(0,ax)*.014-g*.62+min(0,ax)*.006)*A,1.3,.62,h)
      this.spring('nod',(ax<0?ax*.0032:ax*.0013)*A,1.5,.66,h)
      this.spring('lean',(-ay*.0029-gust*.007)*A,.95,.72,h) // (into the bend: the car leans out of it, and against a tilted picture one sees how much)
      // The neck: quicker and shorter ways.
      this.spring('hx',(-ay*.0052-gust*.014)*A,1.9,.55,h)
      this.spring('hy',-g*.075*A,2.2,.5,h)
      this.spring('hz',clamp(ax*.0062,-.055,.05)*A,1.9,.55,h)
      this.spring('hnod',(ax<0?ax*.0021:ax*.0014)*A,1.9,.55,h)
      this.spring('hroll',-ay*(.00145+.00065*neck)*A,1.7,.6,h)
      if(this.arrivo)this.spring('arrivo',0,.62,1,h)
    }
    this.wide+=((4.4*smooth(14,47,u)+5.4*over+2.6*draft+(ax>0?ax*.17:ax*.12))*A-this.wide)*(1-exp(-dt*3.4))
    // Through the bend: where the road is in a second.
    const ahead=clamp(heading(s.d+16+u*.95)-heading(s.d),-.6,.6)*smooth(5,24,u)
    this.look+=(ahead*.13*A-this.look)*(1-exp(-dt*3.2))
    this.trail+=(clamp(heading(s.d-7)-heading(s.d),-.2,.2)*.6*A*smooth(4,16,u)-this.trail)*(1-exp(-dt*3.4))
    const rough=max(s.ride?.shoulder||0,s.volo?.6:0)*smooth(4,20,u)
    this.shaking+=((smooth(35,66,u)*.8+over*.5*fast+rough*.9+drift*.22+draft*.7*fast+min(.5,abs(gust)*.6))*A-this.shaking)*(1-exp(-dt*6))
  },
  // The two chase views. v: distance, height, tilt and angle of the lens.
  place(cam,s,at,v,rel,index){
    const {d}=s,u=abs(s.vel),speed=smooth(2,70,u),t=s.time
    const a=heading(d),g=grade(d)
    const lead=heading(d+12+speed*8)-a
    // In a slide the camera follows the way the car goes, not where it
    // points: the angle is what there is to see.
    const swing=(s.camYaw??s.yaw??0)*(.42-.2*(s.drift||0))
    const q=this.shaking
    const jitter=q?.0011*q*(sin(t*58.7)+.7*sin(t*83.1+1.7)):0
    const sway=q?.0009*q*(sin(t*49.3+.6)+.6*sin(t*71.9)+1.6*sin(t*7.7)*sin(t*3.1)):0
    // On the grid it waits low beside the car, looks past it at the others and
    // is back behind the car as the lights go out.
    const grid=s.countdown>0&&real&&this.amount>.6?smooth(.45,3.5,s.countdown):0
    let rot=a+swing+this.trail-.44*grid
    let z=max(3.4,v.z+(rel-1)*1.13+speed*.28+this.back+this.arrivo*3.1-.75*grid)
    const y=v.y+(rel-1)*.52+this.up+this.arrivo*.95-(.72+.25*(v.y-2.067))*grid
    const da=a+swing+.196*lead+this.look+sway-.3*grid
    // Between the rails and the rock: the camera does not leave the road
    // further than the shoulder. Out on the meadow it follows the car.
    let l=s.l-sin(rot-a)*z+cos(rot-a)*this.side
    const room=max(PAVE+.55,abs(s.l)-.4),over=abs(l)-room
    let shift=this.side
    if(over>0){shift-=Math.sign(l)*over;l-=Math.sign(l)*over}
    cam.position.copy(at)
    cam.position.x+=cos(rot)*shift-sin(rot)*z
    cam.position.z+=sin(rot)*shift+cos(rot)*z
    cam.position.y+=y-g*z+(s.shake||0)
    if(real&&(this.view>=0&&t>0)&&(abs(l)>PAVE-.4||s.volo)){
      const ground=terrainHeight(max(0,d-z*cos(rot-a)),l)+.75
      if(cam.position.y<ground)cam.position.y=ground
    }
    cam.fov=v.fov+(rel-1)*14+speed*(real?9:6)+this.wide
    cam.rotation.set(atan(g)-v.tilt*(1-.72*grid)+(s.pitch||0)*.32+this.nod+jitter,-da,(s.camRoll||0)+this.lean+bank(d)*.48,'YXZ')
  },
  // Bonnet and bumper: bolted to the car, only the shaking and the lens.
  mount(cam,s,at,v,rel){
    const {d}=s,speed=smooth(2,70,abs(s.vel)),t=s.time,a=heading(d),g=grade(d),q=this.shaking
    const lead=heading(d+12+speed*8)-a
    const rot=a+(s.camYaw??s.yaw??0)*.87
    const jitter=q?.0014*q*(sin(t*58.7)+.7*sin(t*83.1+1.7)):0
    const da=rot+.04*lead+this.look*.35
    cam.position.copy(at)
    cam.position.x-=sin(rot)*v.z
    cam.position.z+=cos(rot)*v.z
    cam.position.y+=v.y-g*v.z+(s.shake||0)
    cam.fov=v.fov+(rel-1)*8+speed*(real?9:6)+this.wide*.8
    cam.rotation.set(atan(g)-v.tilt+(s.pitch||0)*(.32+.5*this.amount*(s.time>0?1:0))+jitter,-da,(s.camRoll||0)-this.lean*.22+bank(d)*.48,'YXZ')
  },
  // What the seat does not hold still.
  inside(s){
    const h=this.head,q=this.shaking,t=s.time
    h.x=clamp(this.hx,-.07,.07);h.y=clamp(this.hy,-.03,.03);h.z=clamp(this.hz,-.07,.07)
    h.pitch=clamp(this.hnod,-.035,.03)+(q?.0013*q*neck*(sin(t*58.7)+.7*sin(t*83.1+1.7)):0)
    h.roll=clamp(this.hroll,-.03,.03)
    h.yaw=this.look*.8
    return h
  }
}
ripresa.settle()
