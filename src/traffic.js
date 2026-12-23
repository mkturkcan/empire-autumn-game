import {models,trafficVariant,raro,localTint,plateSeed} from './fleet.js'
import {presa} from './gomme.js'
import {resetRace,stepRace} from './race.js'
import {lineup,paint,rimessa} from './motor.js'
import {setup,damp} from './chassis.js'
import {barrierContact,vehicleContact} from './contact.js'
import {SPAN,LENGTH,curve,heading,random,clamp,ranges,towns} from './route.js'

const {sin,cos,min,max,abs,sqrt,atan2,hypot}=Math
const ahead=984,behind=660
// Lane offsets scale with the route width (SPAN, 1 on the fictional road).
const MIN_LANE=1.866*SPAN

// New York two-lane highways: 55 mph limit, drivers between 48 and 60 mph.
// Heavy pickups and vans run a little slower, troopers a little faster.
// Now and then somebody whom one meets seldom (fleet.js): a school bus, an old fastback, with snow on the road the plow.
function createCar(rng,d,dir,s){
  const roll=rng(),rare=s&&!s.pair&&!s.traffic.some(insolito)?raro(d,dir,s.snow||0):null,variant=rimessa.includes(rare)?rare:trafficVariant(roll,d,dir)
  const entry=models[variant],id=entry.physics
  const speed=(21.4+rng()*5.4)*(entry.pace??1)
  return {
    id,variant,plate:plateSeed(d,dir),d,sign:dir,l:dir*(1.93+rng()*.164)*SPAN,speed,tint:localTint(id,variant,Math.floor(rng()*8)),
    desired:speed,travel:0,brake:0,coast:0,phase:rng()*6.28,delay:0,passed:false,active:true,
    wrecked:false,sideVel:0,yaw:0,rot:dir*speed*curve(d),steer:0,roll:0,pitch:0,
    engineDamage:0,tyreDamage:[0,0,0,0],
    throttle:.16,targetSpeed:speed,targetLane:2.021*SPAN*dir
  }
}
// The slalom (sfide.js) wants company: a car to pass every seven seconds.
let dense=false
function spacing(rng,dir){return dense?dir===1?84+rng()*62:190+rng()*150:dir===1?334+rng()*235:460+rng()*313}
function stream(s,start){
  dense=!!s.sfida?.traffic
  const rng=s.trafficRandom=random(4631+Math.floor(start/40))
  const list=s.traffic=[]
  for(const [dir,first] of [[1,68],[-1,306]]){
    let d=start+first
    while(d<min(LENGTH+34,start+ahead)){
      list.push(createCar(rng,d,dir,s))
      d+=spacing(rng,dir)
    }
    if(start>426)list.push(createCar(rng,start-(dir===1?312:251),dir,s))
  }
  s.nextNorth=spacing(rng,1)
  s.nextSouth=spacing(rng,-1)
  s.nextTrafficPlan=0
}
export function resetTraffic(s,start){
  s.race=null
  if(s.competing)resetRace(s)
  else if(s.pair){s.traffic=[];s.streaming=false}
  else stream(s,start)
  s.nearby=[]
  s.nextPlan=0
  s.cruiseTarget=0
  s.cruiseLane=MIN_LANE
  s.passing=null
}

// One of the seldom bodies at a time is enough: they are the finest in the traffic, and a rare sight stays one.
const insolito=t=>t.variant>6&&t.variant<lineup.length&&!models[t.variant].traffic
// Maintain moving streams outside the camera and minimap. Spacing follows
// the last active car so queues stay clear beyond the draw distance.
function maintain(s){
  const list=s.traffic, rng=s.trafficRandom
  let north=-Infinity,south=-Infinity,tail=Infinity
  for(let i=list.length-1;i>=0;i--){
    const t=list[i],gap=t.d-s.d
    if(!t.active||gap>ahead+45||gap< -behind){
      t.active=false
      list.splice(i,1)
    }else if(t.sign===1){
      north=max(north,gap)
      tail=min(tail,gap)
    }else south=max(south,gap)
  }
  if(s.d+ahead<LENGTH+34){
    if(north<ahead-s.nextNorth){
      list.push(createCar(rng,s.d+ahead,1,s))
      s.nextNorth=spacing(rng,1)
    }
    if(south<ahead-s.nextSouth){
      list.push(createCar(rng,s.d+ahead,-1,s))
      s.nextSouth=spacing(rng,-1)
    }
  }
  // Trailing cars never materialize on the starting grid or feed an
  // indefinitely growing queue if the player parks in the driving lane.
  if(tail> -137&&s.d>behind&&s.vel>2&&s.d<LENGTH-70){
    list.push(createCar(rng,s.d-behind+29,1,s))
  }
}

function speedForRoute(d,start,step,end,grip,ceiling,slow=9.94){ // (slow: twice the braking it counts on)
  let target=ceiling
  for(let i=start;i<=end;i+=step){
    const k=abs(curve(d+i))
    if(k>.0011)target=min(target,sqrt(grip/k+max(0,i-18)*slow))
  }
  return target
}
// What a body is longer than others, ahead of its middle or behind it. (Only bus and plow: all others keep the distances they had.)
export const oltre=models.map(m=>['bus','plow','fire'].includes(m.file)?max(0,max(setup[m.physics].nose,setup[m.physics].tail)-2.45):0)
const lungo=t=>oltre[t.variant??t.id]??0
function follow(gap,speed,leaderSpeed){
  const safe=7.6+max(0,speed)*.72
  const stop=sqrt(max(0,(gap-5.62)*13.2+max(0,leaderSpeed)**2))
  return min(max(0,leaderSpeed+(gap-safe)*.584),stop)
}
// Drivers plan ten times per second. Kinematics and contact impulses
// still run at full simulation frequency, including during emergency stops.
function plan(s){
  const list=s.traffic
  for(const t of list){
    if(!t.active||t.wrecked)continue
    const direction=t.sign
    const radius=abs(curve(t.d+direction*22))
    const gentle=sqrt(6.78/max(.001,radius))
    const variation=2.12*sin(t.phase+t.d*.00631)
    // Villages post 30 to 35 mph. Nobody exceeds about 60 mph.
    let target=min(t.desired+variation,gentle,ranges(t.d,towns,28)?14.6:26.9)
    if(s.snow)target*=1-.22*s.snow
    let lane=2.033+.103*sin(t.phase+t.d*.0231)
    for(const lead of list){
      if(lead===t||!lead.active)continue
      let gap=(lead.d-t.d)*direction
      if(gap<=0||gap>82)continue
      gap-=lungo(lead)+lungo(t)
      const dx=abs(t.l-lead.l)-abs(sin(lead.yaw))*1.56
      if(lead.sign===direction&&dx<2.32){
        target=min(target,follow(gap,t.speed,lead.speed))
      }else if(dx<2.32){
        lane=2.792
        target=min(target,follow(gap,t.speed,0))
      }
    }
    const dp=(s.d-t.d)*direction
    const dx=abs(t.l-s.l)-abs(sin(s.yaw))*1.45
    if(dp>0&&dp<83&&dx<2.69){
      lane=2.717
      if(direction===1||s.wrecked||s.vel<1.6){
        target=min(target,follow(dp-lungo(t)-(oltre[s.carId]||0),t.speed,s.vel*direction))
      }else if(dp<55){
        target=min(target,max(0,(dp-6.2)*.586))
      }
    }else if(dp<=0&&dp>-42&&dx<3.12&&direction>0&&s.vel>t.speed+1.62){
      // Stay predictable, but leave more room to a faster touring driver.
      lane=max(lane,2.392)
    }
    // Blue light behind them: who drives ahead goes to the edge and lets it by, who comes the other way makes room too.
    if(s.sirena&&(direction===1?dp<6&&dp>-125:dp>0&&dp<105)){
      lane=2.88
      target=min(target,direction===1?dp>-62?6.4:13:12.5)
    }
    // The stop arm of the school bus is out: everybody waits, in both directions.
    if(s.fermata&&dp>-2&&dp<96)target=min(target,follow(max(0,dp-(direction===1?9:7)),t.speed,0))
    if(s.passing&&s.autopilot&&direction===1&&t.d<=s.passing.d&&t.d>s.d-12){
      // A yielding driver takes the outside of the lane and eases off.
      target=min(target,max(15.42,t.speed-1.11))
      lane=max(lane,2.426)
    }
    t.targetSpeed=target
    t.targetLane=lane*direction*SPAN
  }
}
function passCandidate(s,blocked,grip){
  // If two cars are already queued, reserve the entire group instead
  // of merging into their braking gap. Reject groups without an exit.
  let leader=blocked,count=1
  for(;;){
    let next=null
    for(const t of s.traffic){
      if(!t.active||t.sign<0||t===leader||t.d<=leader.d)continue
      if(!next||t.d<next.d)next=t
    }
    if(!next||next.d-leader.d>82)break
    if(++count>3||next.d-s.d>91)return null
    leader=next
  }
  let pace=32.4
  for(let i=0;i<304;i+=12){
    pace=min(pace,sqrt(grip/max(.001,abs(curve(s.d+i)))))
  }
  const gain=pace-min(leader.speed,15.62)
  const duration=(leader.d-s.d+22)/max(1,gain)+3.71
  const free=duration*54.2+43
  if(gain<6.4||free>766||s.l<1.3*SPAN)return null
  if(ranges(s.d,towns,252)&&!blocked.wrecked)return null
  for(const t of s.traffic){
    if(!t.active||t.sign>0||t===blocked)continue
    const gap=t.d-s.d
    if(gap>-15&&gap<free)return null
  }
  return leader
}
function cruisePlan(s){
  let target=min(ranges(s.d,towns,55)?18.9:33.92,s.calm||99) // (calm: a featured drive is for looking, ospite.js: its own speed, and nobody is overtaken)
  let limit=8.36*s.car.grip*(1-.35*(s.snow||0)*(1-(s.lamps||0))) // (on a ploughed road the tyres hold a third less: Storm King's bends in snow)
  if(s.fisica){ // (four real tyres: what they hold in this weather decides, chassis.js, telaio.js)
    const hold=presa(s)*(.87-.1*(s.snow||0))
    limit=min(limit,hold);target=speedForRoute(s.d,1,3,s.snow?250:160,limit,target,min(9.94,1.05*hold)) // (every 3 m: the corner of NY-86 at 578 m is no longer than that)
  }else target=speedForRoute(s.d,1,7,143,limit,target)
  let blocked=null
  for(const car of s.nearby){
    const gap=car.d-s.d
    if(gap>0&&gap<88&&abs(car.l-MIN_LANE)<2.36&&(car.sign===1||car.wrecked)){
      if(!blocked||gap<blocked.d-s.d)blocked=car
    }
  }
  // Reserve enough clear road for the outbound lane change, the entire
  // pass and the return to the right. A stopped car can be passed slowly.
  if(s.passing){
    if(!s.passing.active||s.passing.d<s.d-17.4)s.passing=null
  }else if(blocked&&blocked.d-s.d<39&&(blocked.wrecked||!s.calm&&s.vel>14&&s.d<LENGTH-410)){
    s.passing=passCandidate(s,blocked,limit)
  }
  if(blocked&&(!s.passing||s.l>-.74)){
    const gap=blocked.d-s.d-lungo(blocked)-(oltre[s.carId]||0)
    const margin=s.passing?(blocked.wrecked?7.2:11.2):17.2
    target=min(target,max(0,blocked.speed+(gap-margin)*.536))
    target=min(target,sqrt(max(0,(gap-8)*12+blocked.speed**2)))
  }
  s.cruiseTarget=target
}
export function cruiseControls(s,dt){
  if(s.time>=s.nextPlan){
    cruisePlan(s)
    s.nextPlan=s.time+.112
  }
  s.cruiseLane=damp(s.cruiseLane,(s.passing?-1.881:1.886)*SPAN,2.27,dt)
  const deficit=s.cruiseTarget-s.vel
  const correction=clamp((s.cruiseLane-s.l)*.466-s.lat*.108,-.963,.963)
  // A stationary obstacle needs a true stop while the passing lane is busy.
  if(s.cruiseTarget<.38&&s.vel<.85)return {turn:correction,throttle:0,brake:.32,hand:0}
  return {turn:correction,throttle:clamp(.24+deficit*.361,0,1),brake:clamp(-deficit*.178,0,.436),hand:0}
}
function moveCar(t,dt){
  const oldHeading=heading(t.d)
  const u=t.speed
  const k=curve(t.d)
  const ref=t.sign
  const cfg=setup[t.id]
  if(t.wrecked||t.delay>0){
    t.delay=max(0,t.delay-dt)
    t.brake=1
    t.throttle=0
    t.pitch=damp(t.pitch,abs(u)>2?-.023:0,7.1,dt)
    t.roll=damp(t.roll,0,6.14,dt)
    t.rot=damp(t.rot,0,t.wrecked?3.29:2.8,dt)
    // Momentum stays in world space while an uncontrolled body rotates.
    const delta=t.rot*dt,c=cos(delta),r=sin(delta)
    const speed=hypot(u,t.sideVel)
    const drag=max(0,1-(t.wrecked?9.8:5.72)*dt/max(.001,speed))
    t.speed=(u*c+t.sideVel*r)*drag
    t.sideVel=(t.sideVel*c-u*r)*drag
  }else{
    const steer=clamp((t.targetLane-t.l)*ref*.688,-1.92,1.92)
    const lateral=atan2(steer,max(3,u))
    const recovering=abs(t.yaw)>.37||abs(t.sideVel)>1.72
    const want=recovering?min(t.targetSpeed,6.9):t.targetSpeed
    const accel=clamp((want-u)*1.84,-9.6,3.94*(1-.454*(t.engineDamage||0)))
    t.speed+=dt*accel
    t.throttle=damp(t.throttle,clamp(.17+accel*.225,0,1),12,dt)
    t.pitch=damp(t.pitch,clamp(accel*.0028,-.04,.024),9.2,dt)
    t.sideVel=damp(t.sideVel,0,3.41,dt)
    t.brake=damp(t.brake,accel<-1.08||want<.1?1:0,12,dt)
    const speed=max(0,u)
    const turnLimit=min(1.636,speed*.175)
    const rate=clamp(k*ref*speed+(lateral-t.yaw)*3.76,-turnLimit,turnLimit)
    t.rot=damp(t.rot,rate,9.3,dt)
    t.steer=damp(t.steer,Math.atan(cfg.wb*rate/max(4,speed)),9.6,dt)
    t.roll=damp(t.roll,clamp(rate*speed*.0027,-.049,.049),8.43,dt)
  }
  const cy=cos(t.yaw),sy=sin(t.yaw)
  const forward=(t.speed*cy-t.sideVel*sy)*ref
  const right=(t.speed*sy+t.sideVel*cy)*ref
  t.d+=forward*dt/max(.82,1-k*t.l)
  t.l+=right*dt
  t.yaw+=t.rot*dt-(heading(t.d)-oldHeading)
  t.travel+=t.speed*dt
  if(t.d< -91||t.d>LENGTH+38)t.active=false
}
export function updateTraffic(s,dt){
  if(s.competing)return stepRace(s,dt)
  const near=s.nearby
  near.length=0
  if(s.pair){
    const t=s.pair.peer
    s.pair.step(s,dt)
    s.traffic[0]=t
    s.traffic.length=1
    if(t.active&&abs(t.d-s.d)<570)near.push(t)
    return
  }
  if(!s.sfida?.traffic&&(!s.trafficEnabled||s.racing)){
    if(s.traffic.length){
      for(const t of s.traffic)t.active=false
      s.traffic.length=0
    }
    s.passing=null
    s.streaming=false
    return
  }
  if(s.streaming===false)stream(s,s.d)
  s.streaming=true
  if(dt===0||s.time>=s.nextTrafficPlan){
    s.nextTrafficPlan=s.time+.094
    maintain(s)
    plan(s)
  }
  for(const t of s.traffic){
    if(!t.active)continue
    if(dt)moveCar(t,dt)
    const gap=t.d-s.d
    if(abs(gap)>462)continue
    for(const other of near){
      if(abs(t.d-other.d)<5.5+lungo(t)+lungo(other))vehicleContact(other,t,false)
    }
    if(!t.railPaint&&abs(t.l)>2.38)t.railPaint=paint(t.tint).toArray()
    barrierContact(t,false,s.rails)
    near.push(t)
    if(!t.passed&&t.sign>0&&gap<0&&gap>-1.9&&s.vel>t.speed&&s.started&&abs(s.l-t.l)>1.881){
      t.passed=true;s.passes++;s.event('pass',abs(s.l-t.l))
    }
  }
  near.sort((a,b)=>abs(a.d-s.d)-abs(b.d-s.d))
}
