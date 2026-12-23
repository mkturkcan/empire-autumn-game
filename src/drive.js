import {climate} from './climate.js'
import {servizio} from './servizio.js'
import {stepCoat} from './patina.js'
import {RailHistory} from './rails.js'
import {resetRide} from './ride.js'
import {lineup} from './motor.js'
import {clamp,heading,stageAt,STAGE,LENGTH,SPAN,real,sprints} from './route.js'
import {setup,resetChassis,setRatio,stepChassis,suspension} from './chassis.js'
import {barrierContact,vehicleContact,mechanicalDamage,WRECK_DELTA_V} from './contact.js'
import {resetTraffic,updateTraffic,cruiseControls,oltre} from './traffic.js'
import {scoreRace,warm} from './race.js'
import {fisica} from './fisica.js'

const {abs,ceil,cos,exp,max,min,sin}=Math
export const TICK=1/120
// Lights out after "get ready" plus three red lamps. Races and time trials
// hold every car on the grid until then; the clock starts at GO.
export const COUNTDOWN=4
// A course is a sprint index, a {start,finish} pair or null (the full road).
export function courseOf(course){
  if(Number.isInteger(course)&&sprints[course])return {index:course,...sprints[course]}
  if(course&&Number.isFinite(course.start)&&Number.isFinite(course.finish))
    return {index:course.index??-1,name:course.name,region:course.region,start:clamp(course.start,0,LENGTH),finish:clamp(course.finish,0,LENGTH)}
  return null
}
const emptyInput={throttle:0,brake:0,turn:0,hand:0}

// Reserve extra solver steps only when fast-moving hulls could touch.
// Even a head-on encounter then advances about 20 cm per contact test.
function subdivisions(s,dt){
  let speed=0
  const long=oltre[s.carId]
  for(const other of s.nearby){
    const far=abs(other.d-s.d),more=oltre[other.variant??other.id]||0
    if(far>10.1+long)break
    if(far>7.1+long+more)continue
    if(abs(other.l-s.l)>2.43+abs(sin(s.yaw))*(2.3+long)+abs(sin(other.yaw))*(2.3+more))continue
    speed=max(speed,abs(s.vel-other.sign*other.speed)+abs(s.lat)+abs(other.sideVel))
  }
  if(abs(s.l)>1.6)speed=max(speed,abs(s.lat)+abs(s.rot)*2.4)
  return clamp(ceil(speed*dt/.202),1,8)
}

export class Drive {
  constructor(event=()=>{}){
    this.event=event
    this.hitHistory=new Map()
    this.assist='tour'
    this.difficulty=0
    this.manual=false
    this.trafficEnabled=true
    this.wetness=1
    this.weather=null
    this.rain=0
    // Optional CPU sampler shared with the wheel spray and sound. Takes
    // (lateral metres, distance metres), returns a 0..1 standing water mask.
    this.sampleWater=null
    // The player can put the car sideways on purpose (chassis.js, drifting).
    this.slides=true
    // Which driving model carries this car: 1 four wheels on springs (telaio.js), 0 the older one. A new one starts with the next reset().
    this.fisica=fisica
    this.carId=0
    this.mode='drive'
    this.countdownLength=COUNTDOWN
    this.reset()
  }
  select(i){
    const changed=i!==this.carId
    if(changed&&this.competing&&this.started&&!this.finished)return
    if(changed&&!this.racing){
      // A replacement body keeps the road position and wheel motion.
      this.bodyWear=this.alignment=this.damage=this.hitTimer=this.scrape=this.grinding=0
      this.engineDamage=0
      this.tyreDamage=[0,0,0,0]
      this.hitHistory.clear()
      this.wrecked=false
      this.wreckTime=0
      this.incident=null
      this.contact=null
    }
    this.carId=i
    if(changed||this.lampade==null)servizio(this)
    if(this.competing&&this.race&&!this.finished)this.race.player.carId=i // (a car picked after the finish did not drive this race)
    if(changed)resetRide(this)
    this.gear=1
    this.shift=0
    this.rpm=clamp(this.setRatio(true),955,this.maxRPM)
  }
  reset(distance=0,mode=this.mode,course=null){
    if(mode!=='pair')this.pair=null
    const event=mode==='race'||mode==='trial'
    const sprint=event?courseOf(course):null
    this.course=sprint?sprint.index:-1
    this.courseName=sprint?.name??null
    this.start=sprint?sprint.start:0
    this.finishLine=sprint?sprint.finish:LENGTH
    // Sprints on real roads are timed at two gates on the way.
    this.gates=sprint&&real?[1,2].map(i=>Math.round(this.start+(this.finishLine-this.start)*i/3)):[]
    this.gateTimes=[]
    this.farthest=0;this.wrongWay=false
    const d=sprint?sprint.start:mode==='race'?0:clamp(distance,0,LENGTH)
    this.hitHistory.clear()
    this.rails=new RailHistory()
    Object.assign(this,{mode,d,l:1.38,time:0,idle:0,penalty:0,runTime:0,peak:0,
      started:false,finished:false,sector:stageAt(d),entry:d,passes:0,
      sectorTimes:[],sectorPeaks:[],legPeak:0,lastGate:0,autopilot:false,valid:d===this.start,prevHeading:heading(d),
      countdown:event?this.countdownLength:0,go:0})
    if(this.weather!=null)climate(this,this.weather,d)
    resetChassis(this)
    resetTraffic(this,d)
    this.select(this.carId)
    this.updateTraffic(0)
    this.brio?.reset()
  }
  get car(){return lineup[this.carId]}
  get maxRPM(){return setup[this.carId].redline}
  get kmh(){return abs(this.vel)*3.6}
  get timing(){return this.runTime+this.penalty}
  // Real roads count the lights down a little quicker than seconds: less waiting.
  get beat(){return real&&!this.pair?1.3:1}
  get racing(){return this.mode==='trial'}
  get competing(){return this.mode==='race'}
  recover(){
    if(this.finished)return
    this.hitHistory.clear()
    this.pair?.resetCar()
    const penalty=this.racing&&this.started&&!this.wrecked?real?2:3:0
    this.penalty+=penalty
    // Real roads: set back rolling, a crash costs seconds and not the flow.
    const speed=real&&!this.pair?clamp(this.vel,14,20):this.wrecked?0:clamp(this.vel,0,9)
    // Search backwards, never skip metres of the timed course. Stay in the forward lane, with 18 m free in front and nobody behind who would be
    // there within two seconds. Where the road is full (the start of a race) the place with the most room counts.
    const l=(this.pair?.host?-1.786:1.786)*SPAN
    const room=d=>this.nearby.reduce((least,t)=>{
      if(!t.active||abs(t.l-l)>2.57+1.3*abs(sin(t.yaw||0)))return least // (a wreck across the road reaches further)
      const ahead=t.d-d,v=max(0,t.wrecked?0:t.speed)*t.sign
      return min(least,ahead>=0?ahead-18-max(0,speed-v)*(v<0?1.4:.6):-ahead-8-max(0,v-speed)*2)
    },99)
    let d=this.d,best=-Infinity
    for(let i=0,at=d;i<24;i++,at=max(0,at-2.65)){
      const free=room(at)
      if(free>best){best=free;d=at}
      if(free>=0||at<=0)break
    }
    this.d=d
    this.l=l
    if(this.weather!=null)climate(this,this.weather,d)
    resetChassis(this)
    this.vel=speed
    this.rpm=clamp(this.setRatio(true),955,this.maxRPM)
    this.prevHeading=heading(d)
    this.passing=null
    this.nextPlan=0
    this.cruiseLane=l
    this.updateTraffic(0)
    this.back=this.runTime // (for two seconds nobody goes by: pilota.js)
    this.event('recover',{penalty})
  }
  toggleCruise(){
    if(this.racing||this.competing||this.finished||this.wrecked)return false
    this.autopilot=!this.autopilot
    this.passing=null
    this.nextPlan=0
    this.cruiseLane=this.l
    if(this.autopilot)this.valid=false
    this.event('pilot',this.autopilot)
    return this.autopilot
  }
  paddle(direction){
    if(!this.manual||this.wrecked||this.finished||this.gear<0||!this.started)return false
    if(this.autopilot)this.toggleCruise()
    if(this.request||Math.abs(direction)!==1)return false
    this.request=direction
    return true
  }
  setRatio(snap=false){return setRatio(this,snap)}
  pace(dt=TICK){return cruiseControls(this,dt)}
  updateTraffic(dt){updateTraffic(this,dt)}

  // The event's point and normal use each car's own frame, +X right, +Y up,
  // +Z rear. Normal points from body to contact. Speed is signed forward
  // speed before the impulse, closing is relative normal speed, deltaV and
  // otherDeltaV are impulse magnitudes divided by each mass, all in m/s.
  // energyJ is the kinetic energy lost by the pair, including rotation.
  // normalImpulse and tangentImpulse are in N·s. The signed tangent and
  // pre-contact slipSpeed (m/s) use local [-normal.z, 0, normal.x].
  // force is normalized for audio. "critical" fires once at deltaV >= 15 m/s.
  // side is ±1 for panning. A traffic hit has traffic=true, other references
  // the traffic body, and otherPoint/otherNormal use that body's local frame.
  // scrape marks tangential rubs, and penalty is the time actually added in
  // seconds. A critical hit includes the subsequent repair in its 8 s charge.
  // On a real road the crash itself costs the time; what is added is small.
  notifyContact(data){
    // Keep distinct cooldowns for a vehicle and the adjacent rail. When
    // squeezed between them, alternating contact callbacks must not keep
    // retriggering sparks, impact audio and time penalties every substep.
    const key=data.other??data.side
    const last=this.hitHistory.get(key)
    if(this.hitTimer>0&&!data.critical&&last&&last.until>this.time&&
       data.deltaV<max(1.3,last.deltaV*1.6))return
    for(const [target,hit] of this.hitHistory)if(hit.until<=this.time)this.hitHistory.delete(target)
    const wasWrecked=this.wrecked
    if(data.critical){
      if(this.autopilot)this.toggleCruise()
      this.wrecked=true
      this.wreckTime=0
      this.shift=0
      this.driveLoad=0
      this.throttle=0
    }
    this.contact=data
    this.brio?.contact(data)
    if(!wasWrecked)this.pair?.rail?.(data,this.time)
    this.hitTimer=data.traffic ? .42:.364
    this.hitHistory.set(key,{until:this.time+this.hitTimer,deltaV:data.deltaV})
    this.damage=max(this.damage,data.force)
    // Keep wear separate from the short camera shake. A blow near the
    // steering axle can introduce a slight pull, capped at 5% of input.
    const severity=clamp((data.deltaV-1.65)/17.8,0,.65)
    this.bodyWear+=(1-this.bodyWear)*severity
    if(data.point[2]<-.48&&abs(data.point[0])>.48){
      this.alignment=clamp(this.alignment+data.side*severity*.071,-.05,.05)
    }
    const penalize=!wasWrecked&&this.racing&&this.started&&data.deltaV>=1
    data.penalty=!penalize?0:real?data.critical?2:data.deltaV>=3?1:0:data.critical?8:data.traffic?3:1
    this.penalty+=data.penalty
    this.event('impact',data)
  }
  // Compatibility entry point for diagnostics that inject a synthetic hit.
  // Physical contacts use the hull solver, which applies both impulses first.
  impact(force,side,traffic=false){
    const deltaV=max(0,force)
    const point=[side*this.car.edge,.549,0]
    mechanicalDamage(this,this.carId,point,deltaV)
    this.notifyContact({
      force:clamp(.065+deltaV/12.3,.065,1),side,traffic,
      point,normal:[side,0,0],energyJ:.5*this.car.weight*deltaV**2,
      normalImpulse:this.car.weight*deltaV,tangentImpulse:0,slipSpeed:0,
      speed:this.vel,deltaV,other:null,otherPoint:null,otherNormal:null,
      otherDeltaV:0,scrape:false,closing:deltaV,critical:deltaV>=WRECK_DELTA_V&&!this.wrecked
    })
  }
  tick(control=emptyInput,dt=TICK){
    if(this.finished||dt<=0||!Number.isFinite(dt))return
    if(dt>TICK+1e-10){
      const count=ceil(dt/TICK-1e-10)
      for(let i=0;i<count&&!this.finished;i++)this.tick(control,dt/count)
      return
    }
    const active=control.throttle||control.brake||control.hand||abs(control.turn)>.12
    if(this.countdown>0&&(this.racing||this.competing)){
      // Held on the grid. Throttle only revs the engine, so no jump start.
      this.autopilot=false
      this.time+=dt
      this.idle=0
      this.countdown=max(0,this.countdown-dt*this.beat)
      this.vel=this.lat=this.sideVel=this.rot=0
      this.brakeLight=1
      this.rpm=clamp(this.rpm+((955+(control.throttle||0)*.62*this.maxRPM)-this.rpm)*min(1,dt*7),955,this.maxRPM)
      stepCoat(this,dt)
      this.brio?.grid(control)
      if(this.sfida?.traffic)this.updateTraffic(dt)
      if(real&&this.race)warm(this,dt)
      if(this.countdown<=0){
        this.started=true
        this.go=this.time
        this.brio?.go()
        // Rolling start (main.js sets the speed in m/s): released at pace.
        if(this.rolling>0){this.vel=this.rolling;this.rpm=clamp(this.setRatio(true),955,this.maxRPM)}
        this.event('start')
      }
      return
    }
    if(this.competing){
      this.autopilot=false
      if(!this.started&&!(control.throttle>.01)){
        this.time+=dt
        this.idle+=dt
        stepCoat(this,dt)
        return
      }
    }
    if(active&&this.autopilot)this.toggleCruise()
    if(this.autopilot)control=this.pace(dt)
    else if(this.lezione)control=this.lezione(control,this) // (the school of the phone, scuola.js: the pace comes by itself, he only steers)
    if(!this.started&&(control.throttle>.01||this.vel>.21)){
      this.started=true
      this.event('start')
    }
    this.time+=dt
    if(this.started)this.runTime+=dt
    this.idle=active?0:this.idle+dt
    this.hitTimer=max(0,this.hitTimer-dt)
    this.damage*=exp(-dt*5.7)
    this.scrape*=exp(-dt*9.71)
    this.grinding=clamp(this.grinding+(this.scrape>.33?1.31:-2.42)*dt,0,1)
    if(this.wrecked)this.wreckTime+=dt
    this.brio?.tick(control,dt)
    const count=subdivisions(this,dt)
    const h=dt/count
    for(let i=0;i<count;i++){
      const before=this.d
      // In the air or on its side the car belongs to ruzzola.js.
      const flying=this.volo&&this.fly?.(h,control)
      if(!flying)stepChassis(this,control,h)
      this.updateTraffic(h)
      for(const other of this.nearby){
        const far=abs(other.d-this.d),long=oltre[this.carId]
        if(far>5.49+3+long)break // (they stand in order of distance; a school bus reaches further than the rest)
        if(far>5.49+long+(oltre[other.variant??other.id]||0))continue
        if(!other.finished&&(!other.remote||this.pair?.solid))vehicleContact(this,other)
      }
      barrierContact(this)
      this.lat=this.vel*sin(this.yaw)+this.sideVel*cos(this.yaw)
      if(!flying)suspension(this,h)
      if(this.competing){
        scoreRace(this,before,h)
        if(this.race.player.finishTime!=null)break
      }
    }
    if(this.gates.length>this.gateTimes.length&&!this.wrecked)this.gate()
    // The car cannot turn round on the road, only reverse. Say so in an event.
    this.farthest=max(this.farthest,this.d)
    this.wrongWay=(this.racing||this.competing)&&this.vel<-.6&&this.farthest-this.d>9
    if(this.weather!=null)climate(this,this.weather,this.d)
    stepCoat(this,dt)
    this.peak=max(this.peak,this.kmh)
    this.legPeak=max(this.legPeak,this.kmh)
    this.prevHeading=heading(this.d)
    if(!this.wrecked&&this.d>=min(this.finishLine,(this.sector+1)*STAGE)){
      const split=this.timing-this.lastGate
      this.sectorTimes.push(split)
      this.sectorPeaks.push(this.legPeak)
      this.legPeak=0
      this.lastGate=this.timing
      this.sector++
      if(this.d>=this.finishLine){
        this.finished=true
        this.autopilot=false
        this.vel=this.lat=this.sideVel=this.rot=0
        this.throttle=0
        this.brake=this.brakeLight=1
        this.rpm=985
        this.gear=1
        if(this.race)this.lastPlace=this.race.place // (it decides about the next grid, race.js)
        this.brio?.finish()
        this.event('finish')
      }else if(!this.gates.length)this.event('split',split)
    }
  }
  gate(){
    const i=this.gateTimes.length,past=this.d-this.gates[i]
    if(past<0)return
    const time=this.timing-past/max(1,this.vel)
    this.gateTimes.push(time)
    this.event('gate',{i,d:this.gates[i],time})
  }
}
