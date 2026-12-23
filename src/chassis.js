import {lineup} from './motor.js'
import {resetRide,sampleRide} from './ride.js'
import {stepAero,stepBrakes} from './thermals.js'
import {bank,clamp,curve,grade,heading,mix,smooth,tunnelShade,LENGTH,real} from './route.js'
import {raffica} from './raffica.js'
import {assetto,passo} from './telaio.js'

const {abs,atan,atan2,cos,exp,max,min,sign,sin,sqrt,tanh}=Math
export const damp=(a,b,g,t)=>mix(a,b,1-exp(-g*t))
const GRAVITY=9.81
// Distances in metres, inertia per kg in m², redline speeds by gear in km/h.
// front and drive give the front axle's share of static weight and torque.
// aero adds vertical load in g per (m/s)², delivery is throttle lag in s.
// spring scales the body resonance, preserving the damping ratio.
export const setup=[
  {wb:2.54,radius:.352,front:.421,height:.465,inertia:1.55,drive:.34,
    nose:2.24,tail:2.274,redline:7850,gears:[72,113,159,204,248,283,318],
    corner:11.2,aero:.000143,delivery:.104,spring:1,brakes:.604,lock:.487,boost:.994},
  {wb:2.77,radius:.364,front:.438,height:.412,inertia:1.624,drive:0,
    nose:2.305,tail:2.36,redline:8850,gears:[89,132,180,228,273,313,349],
    corner:12.4,aero:.000196,delivery:.068,spring:1.115,brakes:.615,lock:.441,boost:.969},
  {wb:2.49,radius:.334,front:.484,height:.528,inertia:1.47,drive:0,
    nose:2.215,tail:2.208,redline:7440,gears:[82,133,191,243,292],
    corner:10.1,aero:.000089,delivery:.235,spring:.873,brakes:.646,lock:.524,boost:.941},
  // Generated bodies. Dimensions match tools/garage.mjs.
  {wb:2.72,radius:.36,front:.53,height:.5,inertia:1.72,drive:0,
    nose:2.38,tail:2.44,redline:7000,gears:[70,112,157,200,238,262],
    corner:11.4,aero:.000092,delivery:.142,spring:.93,brakes:.622,lock:.5,boost:.972},
  {wb:3.7,radius:.43,front:.56,height:.78,inertia:2.32,drive:.45,
    nose:2.93,tail:3.04,redline:6000,gears:[52,88,124,158,182,194],
    corner:9.6,aero:.00003,delivery:.178,spring:.79,brakes:.662,lock:.52,boost:.962},
  {wb:3.02,radius:.382,front:.55,height:.66,inertia:2.05,drive:.45,
    nose:2.46,tail:2.47,redline:6400,gears:[66,106,150,192,232,262],
    corner:10.8,aero:.00006,delivery:.158,spring:.86,brakes:.642,lock:.5,boost:.962},
  // The seven that came later: trooper, rally, volta, fast69, ridge, plow, bus. idle: rpm at rest (917 the others), stall: how far a full pedal takes a slipping
  // clutch above that (2230), motor: an electric car, how hard it pulls at the most in m/s², regen: how hard it slows down by itself.
  {wb:3.05,radius:.364,front:.54,height:.57,inertia:1.8,drive:.38,
    nose:2.684,tail:2.517,redline:6200,gears:[58,94,136,180,220,250],
    corner:11,aero:.00005,delivery:.13,spring:.92,brakes:.632,lock:.53,boost:.968},
  {wb:2.56,radius:.325,front:.59,height:.49,inertia:1.42,drive:.48,
    nose:2.07,tail:1.94,redline:7200,gears:[57,90,128,169,210,246],
    corner:11.8,aero:.00009,delivery:.13,spring:1.05,brakes:.64,lock:.57,boost:.962},
  {wb:2.93,radius:.356,front:.48,height:.44,inertia:1.76,drive:.44,
    nose:2.42,tail:2.552,redline:16000,gears:[264],
    corner:12,aero:.00005,delivery:.045,spring:1.02,brakes:.6,lock:.52,boost:1,motor:9.6,regen:1.5},
  {wb:2.74,radius:.335,front:.56,height:.51,inertia:1.68,drive:0,
    nose:2.352,tail:2.449,redline:5600,gears:[86,122,165,214],
    corner:9.8,aero:0,delivery:.15,spring:.74,brakes:.67,lock:.5,boost:.955},
  {wb:2.75,radius:.415,front:.52,height:.74,inertia:1.75,drive:.45,
    nose:2.26,tail:2.33,redline:6200,gears:[38,62,92,124,156,184],
    corner:9.4,aero:0,delivery:.19,spring:.76,brakes:.64,lock:.57,boost:.95},
  {wb:4.3,radius:.515,front:.42,height:1.25,inertia:4.9,drive:.4,
    nose:4.4,tail:3.8,redline:2400,gears:[12,19,28,40,55,73,92,112],
    corner:8.4,aero:0,delivery:.42,spring:.72,brakes:.52,lock:.64,boost:.93,idle:640,stall:760},
  {wb:5.92,radius:.52,front:.36,height:1.2,inertia:8.6,drive:0,
    nose:5.46,tail:5.297,redline:2600,gears:[18,30,46,66,88,112],
    corner:8.2,aero:0,delivery:.4,spring:.66,brakes:.5,lock:.76,boost:.93,idle:660,stall:820},
  // Orchard truck, pumper, Goshawk, Linnet.
  {wb:2.95,radius:.368,front:.55,height:.66,inertia:2,drive:0,
    nose:2.33,tail:2.6,redline:3800,gears:[23,45,80,132],
    corner:8.6,aero:0,delivery:.2,spring:.68,brakes:.7,lock:.62,boost:.945,idle:560,stall:1150},
  {wb:4.07,radius:.48,front:.42,height:1.02,inertia:3.7,drive:0,
    nose:3.2,tail:3.95,redline:3400,gears:[16,29,50,79,114],
    corner:8.2,aero:0,delivery:.3,spring:.68,brakes:.55,lock:.66,boost:.94,idle:580,stall:1000},
  {wb:2.7,radius:.355,front:.425,height:.41,inertia:1.52,drive:0,
    nose:2.38,tail:2.4,redline:9000,gears:[106,150,196,244,292,338,384],
    corner:13.4,aero:.00027,delivery:.05,spring:1.2,brakes:.6,lock:.43,boost:.975},
  {wb:2.45,radius:.335,front:.52,height:.45,inertia:1.36,drive:0,
    nose:2.14,tail:1.98,redline:7400,gears:[66,108,152,196,238,280],
    corner:11.4,aero:.00004,delivery:.12,spring:.97,brakes:.63,lock:.55,boost:.958},
  // Trillium, Shale, Keuka: one gear and a brake that feeds the battery. Then Trailside, 250 Crew, Highpeaks, and the Otsego, whose front wheels pull.
  {wb:2.875,radius:.334,front:.47,height:.45,inertia:1.7,drive:0,
    nose:2.303,tail:2.431,redline:17000,gears:[212],
    corner:11,aero:.00003,delivery:.05,spring:1,brakes:.61,lock:.54,boost:1,motor:6.1,regen:1.7},
  {wb:3.635,radius:.44,front:.5,height:.66,inertia:2.4,drive:.45,
    nose:2.64,tail:3.04,redline:15000,gears:[196],
    corner:9.8,aero:.00002,delivery:.055,spring:.92,brakes:.63,lock:.64,boost:1,motor:7.4,regen:1.5},
  {wb:2.89,radius:.356,front:.49,height:.53,inertia:1.78,drive:.46,
    nose:2.318,tail:2.489,redline:17000,gears:[214],
    corner:10.7,aero:.00003,delivery:.05,spring:.96,brakes:.61,lock:.54,boost:1,motor:6.6,regen:1.7},
  {wb:2.69,radius:.37,front:.58,height:.62,inertia:1.68,drive:.6,
    nose:2.283,tail:2.341,redline:6600,gears:[46,76,108,144,180,220],
    corner:9.6,aero:0,delivery:.17,spring:.86,brakes:.66,lock:.58,boost:.95},
  {wb:3.693,radius:.419,front:.58,height:.8,inertia:2.6,drive:.4,
    nose:2.805,tail:3.086,redline:5600,gears:[44,70,104,138,168,186],
    corner:8.8,aero:0,delivery:.19,spring:.78,brakes:.64,lock:.57,boost:.955},
  {wb:2.746,radius:.363,front:.57,height:.57,inertia:1.72,drive:.45,
    nose:2.36,tail:2.515,redline:6100,gears:[50,82,116,154,194,226],
    corner:10,aero:0,delivery:.16,spring:.86,brakes:.65,lock:.56,boost:.955},
  {wb:2.824,radius:.335,front:.6,height:.5,inertia:1.72,drive:1,
    nose:2.406,tail:2.52,redline:6600,gears:[56,92,130,170,208,240],
    corner:10.3,aero:.00002,delivery:.15,spring:.9,brakes:.67,lock:.55,boost:.955},
  // Breakneck: long and stiff, its weight almost evenly on both axles, eight short steps.
  {wb:2.857,radius:.34,front:.53,height:.48,inertia:1.68,drive:0,
    nose:2.301,tail:2.508,redline:7200,gears:[57,90,128,166,206,247,290,336],
    corner:11.6,aero:.00006,delivery:.13,spring:1,brakes:.62,lock:.52,boost:.965}
]
// How far a car reaches ahead or back of its middle, for the question whether anything stands near. (With 2.35 m for each of the first six the pickup, 2.9 m,
// was a foot deep in the rail before it was noticed, and was thrown back two times a second.)
export const mezzo=setup.map(c=>max(2.35,c.nose,c.tail))

// Upshift torque interruption in s. The V8 automatics shift quickly.
export const shiftTime=id=>[.151,.092,.243,.118,.134,.112,.138,.2,.1,.31,.17,.42,.45,.44,.5,.07,.13,.1,.1,.1,.2,.2,.12,.17,.09][id]??.126
export function setRatio(s,snap){
  const cfg=setup[s.carId]
  const gears=cfg.gears
  const speed=s.kmh
  let next=s.vel<-.08||s.reverseHold>.39?-1:clamp(s.gear,1,gears.length)
  if(s.throttle>.62||s.brake>.5)s.eager=s.time
  if(!snap&&s.manual&&!s.autopilot&&next>0){
    // The automatic clutch selects first again at a complete stop.
    // Buffer a single paddle pull through the previous torque cut. Check
    // the speed at engagement, as a locked wheel may already have recovered.
    if(speed<3.7&&s.throttle<.03&&s.brake>.09)next=1
    if(s.request&&s.shift<=0){
      const selected=next+s.request
      if(selected>=1&&selected<=gears.length){
        const fraction=speed/gears[selected-1]
        if(s.request<0&&fraction>.985)s.event('shiftLimit')
        else if(s.request<0||fraction>.13)next=selected
      }
      s.request=0
    }
  }else{
    s.request=0
    // Cruise control, or a light foot for two seconds: the highest gear that still pulls, some 1600 to 2200 rpm, as every automatic does it. More pedal wants
    // more revs, a steep way down keeps a lower gear. A full pedal, events and the rivals (they have no s.fisica) go by the points of a fast driver.
    const calm=s.fisica!=null&&!s.racing&&!s.competing&&(s.autopilot||s.time-s.eager>2)
    const sliding=s.fisica&&s.drift>.3
    if(calm&&next>0&&!sliding){
      const p=s.foot*s.foot,unit=speed*cfg.redline,z=cfg.idle?.62:1,down=(1180+1250*p)*z,up=(1620+2900*p)*z+(s.foot<.15?26000*max(0,-grade(s.d)-.03)*z:0) // (z: a diesel) (foot: the pedal over the last seconds, so that it does not hunt)
      if(snap)while(next<gears.length&&unit/gears[next]>up)next++
      else if(next<gears.length&&(unit/gears[next-1]>.8*cfg.redline||s.fisica&&s.rpm>.86*cfg.redline&&unit/gears[next-1]>.6*cfg.redline))next++ // (never up to the red line, however much pedal)
      else if(s.time-s.geared>1.3&&s.throttle>.05&&next<gears.length&&unit/gears[next]>up)next++
      if(snap||s.time-s.geared>.6)while(next>1&&unit/gears[next-1]<down&&unit/gears[next-2]<.72*cfg.redline)next--
    }else if(sliding&&next>0){ // (sliding on purpose the driven wheels turn half as fast again as the road goes by: the gear is chosen by the engine, and kept)
      if(!snap&&next===s.gear&&next<gears.length&&s.shift<=0&&s.hand<.2&&s.time-s.geared>.3&&s.rpm>.92*cfg.redline&&speed>gears[next-1]*.45)next++
      while(next>1&&speed<gears[next-2]*.62)next--
    }else{
      // (on snow a gear higher and earlier, or the wheels spin at the limiter for good: the old fastback never got beyond 54 mph)
      const slick=s.fisica&&!cfg.idle?1-.2*(s.snow||0)*(1-(s.lamps||0)):1,point=(.819+.15*s.throttle)*slick
      while(next>0&&next<gears.length&&speed>gears[next-1]*point)next++
      if(s.fisica&&!snap&&next>0&&next===s.gear&&next<gears.length&&s.shift<=0&&s.throttle>.4&&s.rpm>.96*cfg.redline&&speed>gears[next-1]*.8*slick)next++ // (wheels under power turn faster than the road goes by)
      while(next>1&&speed<gears[next-2]*(.585+.172*s.throttle)*slick)next--
    }
  }
  if(next!==s.gear&&(snap||next===-1||s.gear===-1||s.shift<=0)){
    if(!snap&&speed>12&&next>0){
      const length=next>s.gear?shiftTime(s.carId):.126
      s.shiftFrom=s.gear
      s.shift=s.shiftLength=length
      s.downshift=next<s.gear
      s.event('shift',next-s.gear)
    }
    s.gear=next
    s.geared=s.time
  }
  return speed/(s.gear===-1?cfg.motor?gears[0]:48:gears[s.gear-1])*cfg.redline
}

// Longitudinal requests are accelerations before the combined-slip constraint.
function powertrain(s,cfg,dt){
  const u=s.vel, speed=abs(u), hand=s.hand
  if(s.reverseHold>.39){
    if(s.throttle>.18||s.brake<.125||s.wrecked)s.reverseHold=0
  }else if(!s.wrecked&&s.brake>.47&&speed<.16&&s.throttle<.05&&hand<.1&&s.d>.04){
    s.reverseHold+=dt
  }else s.reverseHold=0
  s.shift=max(0,s.shift-dt)
  s.foot=damp(s.foot,s.throttle,s.throttle>s.foot?1.1:.45,dt)
  const coupled=s.setRatio(s.wrecked)
  const back=s.gear<0
  const rev=cfg.redline
  const throttle=back?(s.reverseHold>.39?s.brake:0):s.throttle
  const brake=s.wrecked ? .845:back?(s.reverseHold<.39?max(.22,s.throttle):0):s.brake
  s.brakeLight=s.wrecked?1:back?(s.throttle>.18?s.throttle:0):s.brake
  s.reverseLight=back&&!s.wrecked?1:0
  const rest=cfg.motor?0:(cfg.idle??917)/917 // (an electric motor stands still when the car does)
  const idle=rest*(917+sin(8.7*s.time)*27+sin(14.5*s.time)*14+
    s.engineDamage*(sin(31.3*s.time)*65+sin(11.9*s.time)*42))
  const clutch=cfg.motor?0:max(idle,idle+throttle*(cfg.stall??2230+hand*2290)-speed*119)
  // In a slide the driven wheels turn faster than the road goes by.
  const revFlare=s.tcs*210+hand*throttle*1248+(s.drift||0)*throttle*(1-hand)*(760+18*max(0,38-speed))
  const paddle=s.manual&&!s.autopilot&&!s.wrecked&&!back
  const match=paddle&&s.downshift&&s.shift>0?sin(Math.PI*s.shift/s.shiftLength):0
  const rpm=s.wrecked?idle:clamp(max(clutch,coupled+(rest?revFlare*min(1,rest*rest)+match*267:0)),810*rest,rev)
  s.rpm=damp(s.rpm,rpm,s.shift>0?24:14,dt)
  const load=s.rpm/rev
  const opening=paddle?max(throttle*(1-smooth(.968,1.,max(load,coupled/rev))),match*.15)
    :throttle*(1-smooth(.952,1.008,load))
  const boostLag=opening>s.driveLoad?1/cfg.delivery:20
  s.driveLoad=damp(s.driveLoad,opening,boostLag,dt)
  const shiftCut=s.shift>0?smooth(1,.77,s.shift/s.shiftLength)*smooth(.03,.59,s.shift/s.shiftLength):0
  const torque=(.735+.465*sin(clamp((load+.13)*2.522,0,Math.PI)))*cfg.boost
  const hp=s.car.power
  const power=hp*745.7*.893/s.car.weight
  // Over-boost and the hole in the air behind another car (brio.js), tuning
  // from the garage. Top speed grows with them, or neither would be felt.
  const over=s.over||0,draft=s.draft||0,top=s.car.speed+24*over+16*draft
  const coupledSpeed=cfg.gears[max(0,s.gear-1)]/3.6
  const demand=back?-s.driveLoad*5.31*smooth(11.9,10.43,speed):
    s.driveLoad*(cfg.motor?min(cfg.motor,power/max(1,speed)):power*torque/coupledSpeed)*(1-.83*shiftCut)*smooth(top+2,top-5,s.kmh)*(1+.4*over)*(s.tune?.power??1)+
    draft*throttle*smooth(17,42,speed)*.95
  const drag=(power/(s.car.speed/3.6)**3*speed*speed*.89+s.ride.wingDragN/s.car.weight)*(1-.44*draft)*(1-.2*over)
  const rolling=.129+.005*speed+s.ride.drag
  // A loaded steel rail or rubbed sidewall consumes power while contact
  // lasts. Distorted panels continue to add drag until the car is repaired.
  const scrub=s.scrape*(.34+.076*speed+(.00083+.00126*s.grinding)*speed*speed)
  const bent=s.bodyWear*(.271+.000546*speed*speed)
  const resist=drag+rolling+scrub+bent+(1-throttle)*(cfg.regen?.12+cfg.regen*smooth(0,7,speed):.373+.692*load)+hand*.29
  const force=s.wrecked?0:demand*(1-.839*brake)*(1-.454*s.engineDamage)
  const overrun=paddle?(1-throttle)*.511*load*load+smooth(1,1.049,coupled/rev)*1.71:0
  return [force,brake,resist+overrun]
}

// Forces in the wheel frame, divided by vehicle mass (m/s²). Each contact
// has its own friction circle, so a saturated inside tyre cannot borrow
// cornering force from the far side of the car. A soft casing and a lifted
// tread build cornering force more slowly as slip angle increases.
function tire(w,request,flex,slide,capacity,priority,modulation,lock){
  const grip=w.capacity=capacity*w.load*w.grip
  const raw=tanh(flex*(1-.261*w.skim-.349*(1-w.pressure)))*slide
  const reserve=priority*raw
  const limit=grip*modulation*sqrt(max(0,1-reserve*reserve))
  const x=w.fx=clamp(request,-limit,limit)
  const room=sqrt(max(0,grip*grip-x*x))
  const y=w.fy=clamp(grip*raw,-room,room)*(1-.71*lock)
  w.contactUse=sqrt(x*x+y*y)/grip
}

// Equal torque at light load. As the tyres approach saturation, distribute
// pressure and drive torque to the planted wheel, retaining the inside
// wheel's own braking and combined slip limits. The contact split excludes
// ordinary cornering weight transfer, which the yaw model already sees.
function axle(l,r,request,alpha,capacity,corner,priority,modulation,lock,braking){
  const left=l.load*l.grip,right=r.load*r.grip
  const use=smooth(.41,.881,abs(request)/(capacity*(left+right)))
  let share=mix(.5,left/(left+right),use)
  if(braking&&(l.fade||r.fade)){
    const a=share*(1-l.fade),b=(1-share)*(1-r.fade)
    share=a/(a+b)
  }
  const flex=corner*alpha,slide=1-.137*smooth(.156,.61,abs(alpha))
  tire(l,request*share,flex,slide,capacity,priority,modulation,lock)
  tire(r,request*(1-share),flex,slide,capacity,priority,modulation,lock)
  const x=l.fx+r.fx,y=l.fy+r.fy
  const shortfall=abs(request-x)
  const loss=shortfall>.01?clamp(shortfall/max(1,abs(request)),0,1):0
  const split=l.fx-r.fx-x*use*(l.load-r.load)/(l.load+r.load)
  return [x,y,loss,split,abs(x)>.001?l.fx/x:share,use]
}

export function resetChassis(s){
  Object.assign(s,{
    vel:0,sideVel:0,lat:0,yaw:0,rot:0,steer:0,slide:0,angle:0,wheel:0,
    gear:1,rpm:934,shift:0,shiftLength:0,request:0,downshift:false,driveLoad:0,throttle:0,brake:0,hand:0,reverseHold:0,
    brakeLight:0,reverseLight:0,frontWheel:0,rearWheel:0,
    pitch:0,roll:0,heave:0,shake:0,slip:0,camYaw:0,camRoll:0,lamps:0,
    ax:0,ay:0,normalG:1,abs:0,tcs:0,pitchRate:0,rollRate:0,heaveRate:0,
    scrape:0,grinding:0,damage:0,bodyWear:0,alignment:0,hitTimer:0,contact:null,wrecked:false,wreckTime:0,incident:null,
    curb:0,steerDemand:0,frontSlip:0,rearSlip:0,slipRatio:0,
    engineDamage:0,tyreDamage:[0,0,0,0],volo:null,fly:null,
    drift:0,driftSide:0,driftLean:0,driftAge:0,driftRest:0,driftPush:0,rearPull:0,over:0,draft:0,telaio:null,eager:0,geared:-9,foot:.3
  })
  resetRide(s)
}

// A slide on purpose. The handbrake with some steering starts it, in Sport
// also full power at the limit of the tyres. From then on the steering asks
// for an angle: held into the bend the tail comes out further, released it
// settles, turned against the slide it closes. The path stays with the
// tyres (stepChassis), so the car slides wide when it is too fast. Only the
// player's car does this (s.slides), rivals and the pilot never.
const slideOf=[.4,.55]
// foot: how much of the grip of the driven rear wheels full power takes at this speed (telaio.js); 0 the front wheels drive.
export function drifting(s,turn,gas,stop,speed,beta,k,limit,tour,dt,foot=1){
  if(!s.slides||s.autopilot||s.wrecked||s.volo||s.gear<0){s.driftSide=0;s.drift=damp(s.drift,0,9,dt);return 0}
  const loose=s.tune?.drift||0,free=tour&&loose<.5?0:1
  if(!s.driftSide){
    const side=sign(turn)
    // Power alone breaks the rear loose only after the tyres have been at
    // their limit for a moment, so a fast bend is never a surprise.
    // (And the key against a slide is there to end it, not to begin one the other way.)
    const pushing=free&&gas>.9&&stop<.05&&abs(s.angle)>.94&&speed>8&&speed<47&&abs(s.ay)>limit*(.83-.1*loose)&&side*beta<.035&&foot>.35
    s.driftPush=pushing?s.driftPush+dt:0
    if(side&&speed>6.5&&(s.hand>.34&&abs(turn)>.2||s.driftPush>.5-.25*loose)){
      s.driftSide=side;s.driftAge=0;s.driftRest=0;s.driftLean=.55;s.driftPush=0
    }
  }
  const side=s.driftSide
  if(side){
    s.driftAge+=dt
    const lean=turn*side
    s.driftLean=damp(s.driftLean,lean,lean<-.1?14:lean>s.driftLean?5:3.4,dt)
    // Feet off, or hands off where the road runs straight: the car closes by
    // itself. In a bend a released key only makes the angle smaller, so taps
    // hold a long slide.
    const bend=smooth(.0035,.011,k*side)
    s.driftRest=gas<.12&&s.hand<.3||lean<.12&&s.hand<.3&&(bend<.3||lean<-.3)?s.driftRest+dt:max(0,s.driftRest-3*dt)
    let widest=slideOf[free]*(1+.12*loose+.1*(s.snow||0))
    if(s.fisica)widest=min(widest,setup[s.carId].lock-.05) // (beyond its opposite lock a car on four real tyres only spins)
    const hold=s.driftLean,rest=.05+.18*bend
    const open=(hold>0?mix(rest,widest,hold):mix(rest,-.16,min(1,-hold*1.3)))*
      (1-smooth(.1,.55,s.driftRest))*(.62+.38*max(gas,s.hand))*(foot?1:1-.7*gas*(1-smooth(.1,.5,s.hand)))+(s.fisica?0:.09)*s.hand*smooth(-.2,.4,hold)
    if(speed<4.6||s.driftAge>.4&&-beta*side<.05&&open<.1||s.driftAge>.3&&-beta*side<-.06)s.driftSide=0
    s.drift=damp(s.drift,1,s.driftAge<.4?15:9,dt)
    return -side*open
  }
  s.drift=damp(s.drift,0,6.5,dt)
  if(s.drift<.002)s.drift=0
  return 0
}

// Coordinates use forward and right. Positive yaw and wheel lock turn right.
// Relative yaw rotates the body from the centreline tangent. Turning on a
// banked curve changes this tangent even with both wheels pointed straight.
export function stepChassis(s,input,dt){
  if(s.fisica)return passo(s,input,dt) // four wheels on springs, telaio.js
  const cfg=setup[s.carId],car=lineup[s.carId]
  const auto=s.autopilot,tour=s.assist==='tour'
  const pilot=auto||tour
  const hand=s.wrecked?0:clamp(+input.hand||0,0,1)
  const turn=s.wrecked?0:clamp(+input.turn||0,-1,1)
  const gas=s.wrecked?0:clamp(+input.throttle||0,0,1)
  const stop=s.wrecked ? .83:clamp(+input.brake||0,0,1)
  s.throttle=damp(s.throttle,gas,gas>s.throttle?19:31,dt)
  s.hand=damp(s.hand,hand,hand>s.hand?13:8,dt)
  s.brake=damp(s.brake,stop,26,dt)
  const u=s.vel,v=s.sideVel,r=s.rot,speed=abs(u)
  // A key is all or nothing: the wheel turns fast in town and slower at
  // speed, so that a tap is a small correction. A stick, a slider or a
  // tilted phone (input.fine) already knows how far, it goes straight there.
  const build=9.2-2.3*smooth(16,46,speed)
  s.angle=damp(s.angle,turn,auto?19:input.fine?21:turn===0?13.4:turn*s.angle<0?12.6:build,dt)
  const slope=grade(s.d)
  const incline=bank(s.d)-.00234*s.l
  const k=curve(s.d)
  const rRoad=heading(s.d)
  const cy=cos(s.yaw),sy=sin(s.yaw)
  const pitchGrade=(grade(s.d+2)-grade(s.d-2))*.25
  const vertical=clamp(1+speed*speed*pitchGrade/GRAVITY,.69,1.251)
  s.normalG=damp(s.normalG,vertical,8,dt)
  s.lamps=tunnelShade(s.d)
  const wet=s.wetness*(1-.54*s.lamps)
  // Tyres and set-up from the garage: s.tune.
  const tune=s.tune,snowy=(s.snow||0)*(1-s.lamps)
  const tread=tune?(tune.grip??1)*mix(mix(tune.dry??1,tune.wet??1,min(1,wet)),tune.snow??1,min(1,snowy)):1
  const coefficient=car.grip*(1.274-.221*wet)*(1-.03*snowy)*(1-.02*(s.storm||0))*(pilot?1.065:1)*tread
  stepAero(s,dt)
  const wingDown=s.ride.wingDownN/car.weight
  const g=GRAVITY*(s.normalG+cfg.aero*speed*speed)+wingDown
  // The moving blade is 0.67 m behind the rear axle, about 1.07 m high.
  // Its additional force changes the balance as well as total tyre load.
  const aft=wingDown*(cfg.front+.67/cfg.wb)
  const dragMoment=s.ride.wingDragN/car.weight*1.07
  const transfer=clamp((s.ax*cfg.height+dragMoment)/(cfg.wb*g),-.255,.243)
  const weightF=clamp(cfg.front-aft/g-transfer,.241,.782)
  const lateralTransfer=clamp(abs(s.ay)/GRAVITY*.035,0,.063)
  const ride=sampleRide(s,cfg,dt,speed,cy,sy,weightF,g)
  const [drive,brake,resistance]=powertrain(s,cfg,dt)
  const capacity=coefficient*g*(1-lateralTransfer)
  const front=capacity*ride.front,rear=capacity*ride.rear*(1-.14*(tune?.drift||0)),grip=front+rear
  const a=cfg.wb*(1-cfg.front),b=cfg.wb*cfg.front
  const dir=u<-.01?-1:1
  const beta=atan2(v,max(2.4,speed))
  const course=s.yaw+dir*beta
  const reverse=dir<0
  const slideTo=drifting(s,turn,gas,stop,speed,beta,k,grip,tour,dt),drift=reverse?0:s.drift
  // Sliding, the steering is there for the angle first and for the line
  // second; the car follows the road more by itself (feed below).
  const inputMax=min(speed*.887*cfg.lock/cfg.wb,grip*(pilot?1.06:1.2)/max(3,speed))*(1-.6*drift)
  const preview=curve(s.d+u*(auto ? .138:.103))
  // Timed sectors deliberately leave most of each turn to the driver.
  const feed0=auto?1:s.racing?(tour ? .281:.143):(tour ? .889:.436),feed=mix(feed0,max(feed0,tour ? .93:.8),drift)
  const rFeed=preview*u*feed/max(.82,1-s.l*preview)
  const straighten=clamp(speed*.53,.06,mix(pilot?3.92:2.89,5.2,drift))
  const headingError=clamp(course,-.47,.47)
  const aimAssist=reverse?0:(rFeed-straighten*headingError)
  // Brake balance from the garage, -1 rear to 1 front: with the pedal down a car
  // braked at the back turns in by itself, one braked at the front runs wide.
  const trail=tune?.brakes?clamp(tune.brakes*12.5,-1,1)*min(1,brake*1.5)*smooth(7,16,speed):0
  const demand=(s.angle*(1-.3*trail)+s.alignment)*inputMax*dir+(1-.727*s.hand)*aimAssist
  const most=inputMax*(1.215+.7*drift),target=clamp(demand,-most,most)
  const low=1-smooth(3,10,speed)
  // Geometric lock, slip compensation, then a stabilizing rack correction.
  const kinematic=atan(cfg.wb*target/max(.61,speed))*dir
  const slipComp=target*speed*.00176*dir
  const rateComp=clamp((target-r)*.098*dir,-.104,.104)
  const manual=s.angle*cfg.lock
  let desired=mix(kinematic+slipComp+rateComp,manual,low)
  if(drift>0){
    // The front wheels point where the car goes, plus the slip angle that
    // makes the missing side force: opposite lock by itself.
    const need=clamp((target*speed-s.rearPull)/max(.5,front),-.965,.965)
    desired=mix(desired,Math.atanh(need)/cfg.corner+atan2(v+a*r,max(5.5,speed)),drift*(1-low))
  }
  // The driver can oppose a damaged rack. A fresh tie-rod strike reaches
  // the wheels even when the wreck has no steering input.
  s.steerDemand=clamp((s.wrecked?0:desired)+ride.rack,-cfg.lock,cfg.lock)
  s.steer=damp(s.steer,s.steerDemand,19.5,dt)
  const sd=sin(s.steer),cd=cos(s.steer)
  const fwdFront=u*cd+(v+a*r)*sd
  const frontSlip=atan2(u*sd-(v+a*r)*cd,max(5.5,abs(fwdFront)))
  const rearSlip=atan2(b*r-v,max(5.5,speed))
  s.frontSlip=frontSlip
  s.rearSlip=rearSlip
  // A tyre sliding broadside with almost no forward motion uses its
  // friction to arrest lateral slip even with the brakes fully applied.
  const rolling=abs(v)>.31?min(1,speed/(.64*abs(v))):1
  const brakeDemand=brake*16.42*rolling
  const fBias=mix(cfg.brakes+(tune?.brakes||0),weightF,.536)
  const stopF=brakeDemand*fBias*(1-ride.frontFade)
  const serviceR=brakeDemand*(1-fBias)*(1-ride.rearFade)
  // Once the car slides the locked wheels are dragged along, or every turn
  // on the handbrake would end at walking pace.
  const stopR=serviceR+s.hand*11*(1-.62*drift)*rolling
  const driveF=drive*cfg.drive,driveR=drive*(1-cfg.drive)
  const priority=brake>.052 ? .78:pilot ? .93:.79
  // In a slide the power goes to the road, not into holding the tail.
  const rearPriority=mix(brake>.052 ? .968:priority,.5,drift)
  // ABS backs pressure off before lock-up, retaining a steering margin
  // under full braking. Wet surfaces need a larger margin.
  const modulation=1-brake*(.058+.074*wet)
  const [fl,fr,rl,rr]=ride.wheels
  const [fx0,fy0,lossF,splitF,shareF,frontUse]=axle(fl,fr,driveF-dir*stopF,frontSlip,
    capacity,cfg.corner,priority,modulation,0,stopF>abs(driveF))
  const [fx1,fy1,lossR,splitR,shareR,rearUse]=axle(rl,rr,driveR-dir*stopR,rearSlip,
    capacity*(1-.14*(tune?.drift||0)),cfg.corner*1.082,rearPriority*(1-s.hand),modulation,s.hand*(1-.45*drift),serviceR>abs(driveR))
  s.rearPull=fy1
  const fx=fx0*cd-fy0*sd,fy=fy0*cd+fx0*sd
  const ax=fx+fx1, ay=fy+fy1
  const groundX=-GRAVITY*(slope*cy+incline*sy)*smooth(0,1.6,speed)
  const groundY=GRAVITY*(slope*sy-incline*cy)*smooth(.37,3.5,speed)
  const longitudinal=ax+groundX-dir*resistance
  // The gusts of a storm push the car aside, the nose first.
  const wind=real&&s.storm>0&&!s.pair?raffica(s,dt,speed,cfg):s.wind=0
  const lateral=ay+groundY+wind
  // A wetter or softer right shoulder tugs the car to the right while
  // coasting. Under hard braking the higher-grip side can pull it back.
  // ABS and the steering assist damp the imbalance without removing it.
  const split=splitF*cd+splitR
  // Use only the achieved share of braking force. Drag, grade and later
  // collision impulses cannot heat the discs or introduce pad imbalance.
  const brakeF=clamp(dir*(driveF-fx0),0,stopF)
  const brakeR=clamp(dir*(driveR-fx1),0,stopR)
  const splitLimit=(ride.fadeBiasF||ride.fadeBiasR) ? .31:1.75
  const imbalance=clamp(split,-splitLimit,splitLimit)
  const roadMoment=(dir*ride.pull+imbalance*ride.track*.5)*(pilot ? .283:.555)*smooth(2,9,speed)
  const yawMoment=(a*fy-b*fy1+roadMoment)/cfg.inertia
  const stability=((pilot?3.83:2.47)+4.78*brake*(1+.55*trail))*(1-.878*s.hand)*(1-.55*(tune?.drift||0))*smooth(3,13,speed)
  const yawSafe=clamp(grip/max(6,speed),.138,2.1)
  const counter=beta*stability*(1.62+smooth(.07,.184,abs(beta))*2.21)
  const corrective=clamp((target-r)*stability+counter,-3.83,3.83)
  const spin=clamp((abs(r)-yawSafe*1.24)*5.58,0,6.6)*sign(r)
  let yawAcc=yawMoment+corrective-spin*(1-.63*s.hand)+wind*.9
  if(drift>0){
    // Turn the body until it stands at the angle asked for. The rate is the
    // one of the path plus what is missing, never more than a strong tyre.
    const turning=(u*lateral-v*longitudinal)/max(30,u*u+v*v)
    const rate=clamp(turning+(beta-slideTo)*(s.driftAge<.5?4.6:3.5),-1.9,1.9)
    yawAcc=mix(yawAcc,clamp((rate-r)*15,-9.5,9.5),drift*smooth(3.5,7,speed+abs(v)))
  }
  const maxSpin=auto ? .32:.986+.3*drift
  // Stability control arrests a developing spin before the car can face
  // backwards in this road corridor, but leaves the driven axle free to slip.
  const arrest=smooth(maxSpin*.561,maxSpin,abs(s.yaw))*smooth(.2,3,speed)
  let nextR=clamp(r+(yawAcc-sign(s.yaw)*arrest*14)*dt,-3.15,3.15)
  // Integrate momentum in the original frame, then rotate it into the
  // new body frame. An Euler approximation to the rotation added kinetic
  // energy during high-rate spins, especially at the first contact.
  const turnStep=.5*(r+nextR)*dt,c=cos(turnStep),sn=sin(turnStep)
  const ahead=u+longitudinal*dt,across=v+lateral*dt
  let nextU=ahead*c+across*sn
  let nextV=across*c-ahead*sn
  // At walking speed the longitudinal direction is governed by the clutch.
  if(u>=0&&s.gear>0&&nextU<0||u<=0&&s.gear<0&&nextU>0)nextU=0
  if(speed<.137&&gas<.01&&s.reverseHold<=.39)nextU=0
  if((s.hand>.73||hand>.78)&&speed<.31)nextU=0
  if(s.wrecked&&speed<.171||s.d===0&&nextU<0)nextU=0
  if(speed<7){
    const slowR=nextU*Math.tan(s.steer)/cfg.wb
    // At low road speed the tyres follow the rack only once lateral
    // velocity and rotation are also close to the rolling solution.
    // A broadside impact on a parked car must still slide on its tyres.
    const residual=abs(nextV-slowR*b)+.68*abs(nextR-slowR)
    const calm=(1-smooth(1.3,7,speed))*(1-smooth(.22,1.16,residual))*(1-exp(-dt*24))
    nextR=mix(nextR,slowR,calm)
    nextV=mix(nextV,slowR*b,calm)
  }
  // Static friction cancels the brake reaction of a turned, parked
  // wheel. A real lateral impact still moves the body out of this state.
  if(nextU===0&&abs(v)<.07&&abs(r)<.065)nextR=nextV=0
  nextV*=exp(-(arrest*7.3+(s.wrecked ? .14:0))*dt)
  s.vel=clamp(nextU,min(-12.1,u),max(u,(car.speed+24*(s.over||0)+16*(s.draft||0))/3.6))
  s.sideVel=clamp(nextV,-39,39)
  s.rot=nextR
  const forward=s.vel*c-s.sideVel*sn,right=s.vel*sn+s.sideVel*c
  s.lat=forward*sy+right*cy
  const progress=(forward*cy-right*sy)/(1-s.l*k)
  s.d=clamp(s.d+progress*dt,0,LENGTH)
  s.l+=s.lat*dt
  if(s.d===0&&s.vel<0)s.vel=0
  s.yaw+=.5*(r+s.rot)*dt-(heading(s.d)-rRoad)
  // Net acceleration loads the suspension. A parked car stays level.
  s.ax=damp(s.ax,clamp((forward-u)/dt,-17,13),13,dt)
  s.ay=damp(s.ay,clamp((right-v)/dt,-23,23),11,dt)
  s.slide=damp(s.slide,-beta,14,dt)
  const wheelForward=s.vel*cd+(s.sideVel+a*s.rot)*sd
  stepBrakes(s,dt,brakeF,brakeR,dir*.5*(fwdFront+wheelForward),
             dir*.5*(u+s.vel),dir*.5*(r+s.rot),cd,frontUse,rearUse,shareF,shareR)
  const frontSpeed=wheelForward/(cfg.radius-.012)*(1-.073*s.abs+cfg.drive*s.tcs*.08)
  const rearSpeed=s.vel/cfg.radius*(1-.075*s.abs+.081*s.tcs+.42*drift*s.throttle)*(1-s.hand)
  s.frontWheel=(s.frontWheel+frontSpeed*dt)%(Math.PI*2)
  s.rearWheel=(s.rearWheel+rearSpeed*dt)%(Math.PI*2)
  s.wheel=s.rearWheel
  const boost=max(lossF,lossR)
  s.abs=damp(s.abs,brake>.28&&speed>3?clamp(boost*2.6,0,1):0,23,dt)
  s.tcs=damp(s.tcs,brake<.1&&gas>.1&&s.hand<.5&&speed>.18?clamp(boost*1.6,0,1):0,15,dt)
  const slip=max(abs(rearSlip),abs(frontSlip))
  const scrub=smooth(.083,.276,slip)
  const lock=s.hand*smooth(2,18,speed)
  s.slipRatio=max(scrub,lock,s.tcs*.24,s.abs*.27)
  const motion=smooth(.3,3.5,speed+abs(v))
  s.slip=damp(s.slip,clamp(motion*(s.slipRatio+ride.shoulder*.09+s.scrape*.45),0,1),20,dt)
}

// Exact underdamped response to a held target. Contact impulses add to
// the incoming velocity. Taking extra solver steps near a collision then
// leaves the body resonance and settling time unchanged.
function spring(s,position,velocity,target,stiffness,halfDamping,rate,dt,lo,hi){
  const k=stiffness*rate*rate,decay=halfDamping*rate
  const frequency=sqrt(k-decay*decay)
  const envelope=exp(-decay*dt)
  const c=envelope*cos(frequency*dt),q=envelope*sin(frequency*dt)/frequency
  const x=s[position]-target,v=s[velocity]
  const next=target+(c+decay*q)*x+q*v
  const speed=(c-decay*q)*v-k*q*x
  s[position]=clamp(next,lo,hi)
  // A hard stop absorbs outward travel without trapping a returning spring.
  s[velocity]=(next>=hi&&speed>0||next<=lo&&speed<0)?0:speed
}

export function suspension(s,dt){
  if(s.fisica)return assetto(s,dt)
  const cfg=setup[s.carId]
  const ride=s.ride,rate=cfg.spring
  const wingG=ride.wingDownN/(s.car.weight*GRAVITY)
  // The body leans a little more than the real cars do, so that a change of
  // direction can be seen from behind. (Wheel arches: tests/wishbone.test.js.)
  const pitch=clamp(s.ax*(cfg.height*.0062)+ride.pitch+.015*wingG,-.048,.04)
  const roll=clamp(s.ay*(cfg.height*.0075)+ride.roll,-.076,.076)
  // The downforce already in the grip model compresses the suspension
  // gradually. The stiffer track car supports more load per mm of travel.
  const sink=min(.014,.013*(cfg.aero*s.vel*s.vel+wingG)/(rate*rate))
  const heave=clamp((1-s.normalG)*.067+ride.heave-sink,-.032,.024)
  spring(s,'pitch','pitchRate',pitch,338,13,rate,dt,-.075,.075)
  spring(s,'roll','rollRate',roll,302,12,rate,dt,-.126,.126)
  spring(s,'heave','heaveRate',heave,248,9.5,rate,dt,-.046,.044)
  s.camYaw=damp(s.camYaw,clamp(s.yaw-.39*s.slide,-.623,.623),7.52,dt)
  s.camRoll=damp(s.camRoll,clamp(s.ay*.00107,-.032,.032),5.41,dt)
  const scrape=s.scrape*.018*sin(s.time*62.9)
  // Above 80 km/h the camera starts to hum with the road, some millimetres:
  // tied to distance, so the pitch of the tremor rises with the speed.
  const hum=real?.006*smooth(22,62,abs(s.vel))*(.6*sin(s.d*1.9)+.4*sin(s.d*3.1+1.3)):0
  s.shake=s.damage*.064*sin(s.time*82.3)+scrape+ride.vibration+hum
}
