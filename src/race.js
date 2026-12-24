import {climate} from './climate.js'
import {damp,resetChassis,setRatio,setup,stepChassis,suspension} from './chassis.js'
import {barrierContact,vehicleContact} from './contact.js'
import {lineup,paint,rimessa} from './motor.js'
import {lite,lavish} from './leggero.js'
import {SPAN,clamp,curve,smooth,sprints,routeName,real,LENGTH} from './route.js'
import {think,steer,character,fumble} from './pilota.js'
import {scuderia} from './officina.js'
import {slower} from './fisica.js'
import {direct,stage} from './duello.js'

const {abs,cos,sin,max,min,sign,sqrt,PI}=Math
export const difficultyNames=['Club','Pro','Expert']
// Driver skill: Pro (1) is the full field. Club is calibrated per sprint so
// a clean autodrive lap wins by roughly 10-30 m: [dry, rain] by course.
// (Palisades and High Falls in the dry jump from "the pack holds you up" to
// a 40-100 m win; they sit safely below that edge.)
export const clubSkill=[[.55,.55],[.5,.6],[.5,.5],[.6,.6],[.35,.4],[.35,.45],
  [.45,.55],[.45,.55],[.6,.6],[.65,.65],[.03,.45],[.55,.55]]
export const skillLevels=[null,1]
// Rivals' skill on the real roads per sprint: dry, rain, snow, each as
// [Club, Pro]. Set by tools/race-tune.mjs so that the quickest rival needs
// 1.04 x par at Club (a clean run wins) and .92 x par at Pro (it takes the
// racing line and late braking). Run it again when a road or a par changes.
export const routeSkill={
  ny23a:[[[.18,.59],[.33,.65],[1.06,1.98]],[[.2,.79],[.34,.99],[1.41,2.35]],[[.25,.83],[.31,.9],[1.44,2.42]],[[.16,.61],[.27,.73],[1.23,2.2]]],
  whiteface:[[[.09,.56],[.22,.77],[1.47,2.28]],[[.29,.79],[.46,.85],[1.26,2.18]],[[.29,.81],[.41,.92],[1.39,2.24]]],
  ny86:[[[.11,.52],[.51,1.09],[1.18,2.11]],[[.02,.43],[.12,.53],[1.4,2.24]],[[.3,1.02],[.48,1.09],[1.35,2.15]],[[.26,.84],[.36,.81],[1.13,1.94]]],
  ny9n:[[[-.16,.47],[-.05,.46],[1.17,2.03]],[[0,.38],[.07,.51],[1.18,2.28]],[[.04,.38],[.12,.48],[1.26,2.11]]],
  ny73:[[[.06,.45],[.17,.56],[1.22,2.24]],[[-.09,.41],[.02,.51],[1.34,2.23]]],
  ny218:[[[.16,.65],[.29,.82],[1.35,2.24]],[[.38,1.07],[.77,1.24],[1.36,2.19]],[[.54,1.11],[.58,1.17],[1.22,2.18]]]}
// Measured pars (s) per real road: a clean committed standing-start run in
// the Corsa 6S in the dry by tools/racer.js through the real frame loop
// (node tools/autodrive.mjs with ROUTE=<id>). Sprints not listed keep the
// survey's estimate (public/real/<id>.json, tools/real-route.mjs).
export const routePars={
  ny23a:[56.1,54.6,55.8,58.4],
  whiteface:[62,59.7,59.1],
  ny86:[58.4,60.8,57.7,56.9],
  ny9n:[61,60.3,59.8],
  ny73:[61.9,59.9],
  ny218:[53.8,53.8,54.5]}
// Whole road (start to finish, gaps between scenic sprints included).
export const routeWhole={ny23a:329.9,whiteface:236,ny86:327.9,ny9n:246.3,ny73:191.1,ny218:277.2}
export function parFor(course){
  const c=sprints[course]
  if(!c)return 0
  // A re-cut road (different sprint count) falls back to the survey par.
  const m=routePars[routeName]
  return m?.length===sprints.length?m[course]:c.par
}
// Whole-road par: measured, else the sprints' pace stretched over the road.
export function wholePar(){
  if(routeWhole[routeName])return routeWhole[routeName]
  let t=0,m=0
  sprints.forEach((c,i)=>{t+=parFor(i);m+=c.finish-c.start})
  return real&&m?t*LENGTH/m:t
}
// How quick the quickest rival is, as a share of the par time. The table above
// holds 1.04 and .92; the levels lie on the line through them. Club follows
// the player from race to race instead (s.form, carriera.js): the field is as
// quick as a good day of his, never quicker while he is losing.
const clubForm=1.24,proShare=.985
const levelOf=s=>clamp(s.difficulty|0,0,2)
export const easeFor=s=>real&&levelOf(s)===0?min(1,1.04/clamp(s.form??clubForm,1.04,1.85)):1
export function skillFor(s){
  if(real)return routeSkillFor(s)
  if(s.difficulty>=1)return 1
  if(skillLevels[0]!=null)return skillLevels[0]
  const row=clubSkill[s.course]
  if(s.weather===4)return 0 // snow keeps the earlier balance (rivals within ~0.3 s)
  // Slower car classes also face a less aggressive Club pack (they need
  // the room to pass): Strale/Stallion ~0.8x, Summit ~0.55x, Granite ~0.3x.
  const slow=clamp(1-6*((lineup[s.carId]?.pace??1)-1),0,1)
  return row?row[s.weather==null||s.weather===3?0:1]*slow:0
}
function routeSkillFor(s){
  const level=levelOf(s),w=s.weather===4?2:s.weather==null||s.weather===3?0:1
  const table=routeSkill[routeName],rows=table?.length===sprints.length?table:null
  const part=level===2?1:level?(1.04-proShare)/.12:0,at=r=>r[w][0]+(r[w][1]-r[w][0])*part
  const all=rows?.map(at),mean=all?all.reduce((a,b)=>a+b)/all.length:[.15,.4,.7][level]
  // The whole road takes the mean of its sprints. Slower car classes face a
  // Club field that leaves them room to pass.
  const slow=clamp(6*((lineup[s.carId]?.pace??1)-1),0,1)
  return (all?.[s.course]??mean)-(level?0:.12*slow)
}
// The race stays together without anybody noticing: whoever is out of sight
// ahead of the player does not hurry, and in a Club race nobody runs away from
// a beginner; one far behind finds a little more. Shares of his speed.
const waits=[.17,.04,0],hurries=[.03,.022,.012]
const together=(s,t,level)=>{
  if(!(s.course>=0)||s.skill!=null)return 1 // (race-tune.mjs measures them on their own)
  const gap=s.d-t.d
  return gap<0?1-smooth(45,level?300:230,-gap)*waits[level]:1+min(1,gap/220)*hurries[level]
}
export const raceGrid=[
  {name:'J. Mercer',carId:1,tint:1},
  {name:'K. Doyle',carId:0,tint:4},
  {name:'T. Walsh',carId:2,tint:3},
  {name:'R. Hayes',carId:1,tint:2},
  {name:'D. Brennan',carId:0,tint:6}
]
// On a real road each of them has a car to his own taste, always the same one.
// One table: who drives what, the first of his list that stands in the garage (rimessa, motor.js); in snow some take another one. A weak computer keeps
// the light old bodies (each new one is a packet of two megabytes), and so do two players and the race of the day (there everybody meets the same field) and the elimination, where nobody evens the cars out (duello.js).
const cars={'J. Mercer':[1],'K. Doyle':[7],'T. Walsh':[9],'R. Hayes':[8],'D. Brennan':[0]},snowy={'T. Walsh':[10]}
const strong=!lite||lavish
for(const r of raceGrid)r.old=r.carId
let dressed=''
export function gridIn(white=false,modern=true){
  const key=real?(modern&&strong?'new':'old')+(white?' snow':''):dressed
  if(key!==dressed){
    dressed=key
    for(const r of raceGrid)r.carId=modern&&strong&&[...(white&&snowy[r.name]||[]),...cars[r.name]].find(id=>rimessa.includes(id))||(modern&&strong&&cars[r.name][0]===0?0:r.old)
    scuderia(raceGrid,routeName).forEach((o,i)=>{raceGrid[i].order=o;raceGrid[i].paint=o.paint})
  }
  return raceGrid
}
gridIn()

// Who starts where. Every sprint of a real road has another man on pole, so
// the race in front of the player is never the same; the whole road keeps the
// order above (it is printed on the page before the start).
const roadNo=Object.keys(routeSkill).indexOf(routeName)
export const slotOf=(i,course)=>real&&course>=0?(i+course*2+roadNo)%raceGrid.length:i
// Where the player stands. On Club behind everybody: five places to win. From
// Pro on in the second row, two in front and two or three who press from behind.
// Whoever has won stands at the back next time, after a fifth or sixth place
// one row further forward; always on the right of his row. The daily race is
// the same for everybody. A whole road begins at its first metre, there is no
// room behind the line: from the back, like the fictional road.
export function startPlace(s,course=s.course??-1,level=levelOf(s)){
  if(s.startFrom)return s.startFrom
  if(!real||!(sprints[course]?.start>60)||s.skill!=null)return 6
  const last=s.sfida?.daily&&course===s.course?0:s.lastPlace||0
  return clamp((level?4:6)+(last===1?2:last>4?-2:0),2,6)
}
const ROW=17.5 // metres from row to row

// Reaction time in s, throttle limit, cornering and braking acceleration
// in m/s², terminal speed in m/s. Pace depends only on the driver, road,
// surface and car. A slower player doesn't slow a clear road ahead.
const drivers=[
  {reaction:.24,power:.693,grip:7.18,brake:5.11,top:48.6,phase:1.6},
  {reaction:.17,power:.757,grip:7.37,brake:5.36,top:48.1,phase:5.8},
  {reaction:.32,power:.859,grip:7.27,brake:5.22,top:46.5,phase:3.3},
  {reaction:.36,power:.769,grip:7.48,brake:5.47,top:50.1,phase:4.7},
  {reaction:.41,power:.708,grip:7.15,brake:5.31,top:49.3,phase:.1}
]

function weather(s,t){
  if(s.weather!=null)climate(t,s.weather,t.d)
  else{
    t.rain=s.rain
    t.wetness=s.wetness
    t.cover=s.cover||0
  }
  t.sampleWater=s.sampleWater
}

// Use the same engine, tyres, gearbox, brakes, active aero and suspension
// as Drive. The speed alias exposes the ordinary traffic collision API.
class Opponent {
  constructor(s,i,level){
    const driver=this.driver=drivers[i]
    const entry=raceGrid[i]
    this.name=entry.name
    this.grid=i+1
    this.variant=this.id=this.carId=entry.carId
    this.tint=entry.tint;this.order=entry.order??null;this.paint=entry.paint
    this.car=lineup[this.id]
    // A little hatch or an old fastback on a grid of racing cars has been prepared for it: enough power and top speed to be in the fight (pilota.js).
    if(real&&this.id>5){this.tone=clamp(.33*this.car.weight/this.car.power,1,2);this.car={...this.car,speed:max(this.car.speed,this.id===10?235:260)}}
    this.railPaint=paint(this.paint??this.tint).toArray()
    const mine=startPlace(s)-1,free=slotOf(i,s.course??-1),slot=this.slot=free<mine?free:free+1
    this.side=this.side0=slot%2?1:-1
    this.low=-9;this.high=9;this.attack=null
    this.l=this.targetLane=this.lane=this.side*1.67*SPAN
    this.start=s.start??0
    this.finishLine=s.finishLine
    this.d=this.before=this.start+((mine>>1)-(slot>>1))*ROW
    this.time=this.delay=this.travel=this.commit=0
    this.repairs=0
    // At most one pending independent collision per entrant. Cars outside
    // the camera need no render-time allocation or particle simulation.
    this.lastImpact=null
    this.phase=driver.phase
    this.sign=1
    this.active=true
    this.ease=1
    this.charge=.3+.1*(i%3) // spare boost pressure, see breathe()
    this.wants=false
    this.flash=0;this.flashAt=-9
    this.said=0
    this.passed=false
    this.finished=false
    this.finishTime=null
    this.assist='tour'
    this.autopilot=true
    this.manual=false
    this.reaction=driver.reaction*(.71-.19*level)
    this.power=min(1,driver.power+(real?.34*level-.16:.217*level))
    this.desired=driver.top+(real?17*level-11:12.6*level)
    // Real roads (pilota.js): his own line, brakes, form and mistakes.
    if(real)character(this,s.raceSeed)
    this.targetSpeed=0
    this.input={throttle:0,turn:0,brake:0,hand:0}
    weather(s,this)
    resetChassis(this)
  }
  get speed(){return this.vel}
  set speed(v){this.vel=v}
  get kmh(){return abs(this.vel)*3.6}
  get maxRPM(){return setup[this.id].redline}
  setRatio(snap){return setRatio(this,snap)}
  event(){}
}

function entry(name,grid,carId,tint,d,car){
  return {name,grid,carId,tint,paint:car?.paint,d,car,player:!car,place:grid,finishTime:null}
}

export function resetRace(s){
  const level=levelOf(s),skill=s.skill??skillFor(s),ease=s.skill!=null?1:easeFor(s)
  // Rival pace follows the player's car class (the same pace factor that
  // scales the medal targets): cornering speed and throttle, so Club is
  // winnable in the pickup and Pro is as hard in the Falco as in the Corsa.
  const carPace=()=>(lineup[s.carId]?.pace??1)*(s.fisica?slower(s.carId,s.wetness||0,s.snow||0):1)
  const order=[]
  // On Club, as long as the player is new or slow, the left column gets away
  // late: two cars to pass in the first seconds, before the first bend sorts
  // everybody by skill. The better he gets, the more awake they are.
  const asleep=real&&!level&&s.course>=0&&s.skill==null&&!s.startFrom?smooth(1.1,1.5,s.form??clubForm):0
  s.traffic=[];s.back=-9
  if(real)gridIn(s.weather===4,!s.pair&&!s.sfida?.daily&&!s.sfida?.marks)
  s.l=1.67*SPAN
  for(let i=0;i<raceGrid.length;i++){
    const t=new Opponent(s,i,skill)
    t.power=min(1,t.power/carPace()**2)*(1-1.15*(1-ease))
    t.ease=ease
    if(asleep&&t.slot>1&&t.slot%2===0)t.reaction+=asleep*(t.slot>3?1.4:1.2)
    s.traffic.push(t)
    order.push(entry(t.name,t.grid,t.id,t.tint,t.d,t))
  }
  if(real)order.sort((a,b)=>a.car.slot-b.car.slot)
  const from=startPlace(s),player=entry('You',6,s.carId,null,s.d,null)
  order.splice(from-1,0,player)
  order.forEach((o,i)=>o.place=real?i+1:o.place)
  s.race={order,player,difficulty:level,skill,get carPace(){return carPace()},total:order.length,place:from,
    gap:order[0].d-s.d,ahead:0,behind:null,leaderGapTime:null,elapsed:0,nextPlan:0,
    secondsAhead:null,secondsBehind:null}
  if(real){
    s.race.from=min(...order.map(o=>o.d))-1
    for(const o of order){o.log=new Float32Array(Math.ceil((s.finishLine-s.race.from)/MARK)+2);o.marks=Math.floor((o.d-s.race.from)/MARK)}
    // The director (duello.js). Not where the rivals are measured on their own, and not in the elimination, where everybody drives for himself.
    if(s.skill==null&&!s.sfida?.marks)stage(s,fairFor(s),[1.04,proShare,.92][level]/(level?1:ease),s.form??[clubForm,1.1,1][level])
  }
}

// Look ahead far enough to brake for the next turn. Braking distance
// combines the driver's reserve, current grip and a short reaction time.
function pace(t,level){
  const p=t.driver,u=max(0,t.speed)
  const dampness=t.wetness*(1-.53*t.lamps)
  // Snow: measured player pace drops ~20% (autodrive), so the field backs off
  // further than the bare tyre coefficient suggests.
  const grip=(p.grip+2.18*level)*(1.077-(t.snow?.085:.062)*dampness-.025*t.rain-.27*(t.snow||0))
  const decel=(p.brake+2.12*level)*(1.06-(t.snow?.078:.058)*dampness-.23*(t.snow||0))
  const margin=9.7+u*.247
  let limit=t.desired*t.desired
  for(let i=0;i<=246;i+=6){
    const d=t.d+i,k=abs(curve(d))
    if(k<.001)continue
    const style=1+.049*sin(p.phase+d*.00634)+.031*sin(p.phase*2.7+d*.0184)
    limit=min(limit,grip*style/k+2*decel*max(0,i-margin))
  }
  return sqrt(limit)
}

function leadingSpeed(t){
  return t.vel*cos(t.yaw)-t.sideVel*sin(t.yaw)
}
function clearance(other){
  return 2.26+min(.95,1.58*abs(sin(other.yaw)))
}

function openSide(s,t,side,gap,leader){
  for(const row of s.race.order){
    const b=row.car||s
    if(b===t||b===leader||b.finished)continue
    const dz=b.d-t.d
    if(dz< -12-max(0,b.vel-t.vel)*1.3||dz>min(86,gap+14))continue
    if(dz< -5.3&&b.vel<2&&b.l*side<.4)continue
    if(b.l*side<-.68&&(!row.car||b.side!==side))continue
    if(abs(b.l)<.68&&dz>5.6&&abs(b.l-t.l)<2.78)continue
    return false
  }
  return true
}

function plan(s,t){
  const race=s.race,u=max(0,t.speed)
  if(real)return race.regia?think(s,t,race.skill??race.difficulty,1,t.base*t.push):think(s,t,race.skill??race.difficulty,together(s,t,race.difficulty)*t.ease)
  // Mild rubber band so a one-minute sprint stays close: up to 5% (Club)
  // or 2.5% (Pro) more pace when 220 m behind the player, less when ahead.
  // The Grand Tour keeps pure driver pace.
  const band=s.course>=0?1+clamp((s.d-t.d)/220,-1,1)*(race.difficulty?.025:.05):1
  const free=pace(t,race.skill??race.difficulty)*band/(race.carPace||1)
  let target=free,side=t.side,leader=null,gap=Infinity,close=false
  for(const row of race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-t.d
    if(dz< -45||dz>132)continue
    const margin=clearance(b)
    if(dz> -21&&dz<44)close=true
    if(dz>0&&dz<gap&&abs(t.l-b.l)<margin+.21){
      leader=b
      gap=dz
    }
  }

  // Commit before drawing alongside. The occupied lane check includes
  // approaching cars from behind and the intended side of other passers.
  if(leader&&t.time>t.commit&&t.d-t.start>34&&gap>5.7){
    const v=leadingSpeed(leader),closure=max(0,u-v)
    if(gap<min(125,40+closure*2.07)&&
        (v<free-.86||closure>1.2||leader.wrecked||leader.delay>.12)){
      const choice=abs(leader.l)>.56?-sign(leader.l):side
      if(openSide(s,t,choice,gap,leader)){
        side=choice
        t.commit=t.time+2.42
      }
    }
  }

  // On open road move from the outside entry towards the apex. When
  // someone is alongside, hold a predictable line and leave a car width.
  const apex=curve(t.d+9)*144-curve(t.d+69)*78
  // Lateral lines scale with the route width (SPAN, 1 on the fictional road).
  const line=(clamp(apex,-1,1)*1.39+.29*side)*SPAN
  const paired=close||t.d-t.start<72||t.time<t.commit
  let lane=paired?1.87*SPAN*side:line
  if(!paired&&abs(t.l)>.83)side=sign(t.l)
  let low=-2.87*SPAN,high=2.87*SPAN
  for(const row of race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-t.d
    if(dz< -10||dz>96)continue
    const v=leadingSpeed(b)
    const margin=clearance(b)
    const overlap=abs(t.l-b.l)
    if(dz<8&&dz> -9.8&&overlap>.69){
      side=sign(t.l-b.l)
      lane=side*1.9*SPAN
      t.commit=max(t.commit,t.time+.64)
      if(side>0)low=max(low,b.l+margin+.3)
      else high=min(high,b.l-margin-.3)
    }else if(dz>0&&abs(b.l)<.79&&v<free-1){
      if(side>0)low=max(low,b.l+margin+.34)
      else high=min(high,b.l-margin-.34)
    }
  }
  // Keep the entire open corridor when two cars split around a stopped
  // vehicle. Neither driver should steer back into it to make room for
  // the car passing on its far side.
  if(low<=high)lane=clamp(lane,low,high)
  lane=clamp(lane,-2.87*SPAN,2.87*SPAN)
  for(const row of race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-t.d
    if(dz<=0||dz>139)continue
    const v=leadingSpeed(b),margin=clearance(b),overlap=abs(t.l-b.l)
    const onLine=abs(lane-b.l)<margin
    if(overlap>margin+.08&&!onLine)continue
    // A following driver's service brake retains space for an emergency
    // stop, but releases progressively once a new lane is actually clear.
    const parked=1-smooth(1.6,6,v)
    const delta=dz-5.67-8.12*parked
    const stop=sqrt(max(0,max(0,v)**2+15.2*max(0,delta-u*.28)))
    const follow=max(0,v+(delta-.275*u)*.986)
    // Reserve room to steer from rest. A queued car can creep forward
    // once the other lane clears, even if the obstacle never moves.
    const room=dz-5.25-2.37*max(0,margin+.08-overlap)
    const creep=v>=0&&!onLine&&parked>0?clamp(room*.93,0,4.35)*parked:0
    target=min(target,max(creep,min(stop,follow)))
  }
  t.side=side
  t.targetSpeed=target
  t.targetLane=lane
}

function navigate(t,dt){
  t.delay=max(0,t.delay-dt)
  const u=t.speed
  const input=t.input
  t.lane=damp(t.lane,t.targetLane,3.8,dt)
  if(t.wrecked){
    t.wreckTime+=dt
    if(t.wreckTime>3.1&&abs(u)<2)t.yaw=damp(t.yaw,0,3.14,dt)
    // Repairs happen at rest where the car actually came to a stop.
    if(t.wreckTime>=5&&abs(u)<.55){
      resetChassis(t)
      t.repairs++
      t.lastImpact=null
      t.delay=.25
      t.commit=t.time+.91
    }
  }
  const lost=abs(t.yaw)>.42||abs(t.sideVel)>3.42
  const want=lost?min(8.9,t.targetSpeed):t.targetSpeed
  const deficit=want-u
  const waiting=t.time<t.reaction||t.delay>0||t.wrecked
  input.turn=real&&!lost?steer(t,dt):clamp((t.lane-t.l)*.466-t.lat*.108,-.963,.963)
  // Launch at the traction limit, then settle into each driver's own pace.
  const power=real?min(1,t.power*(t.pull??1))*(1-.22*(t.snow||0)):t.power
  const throttle=min(1,power+(1-power)*(1-smooth(42,104,t.d-t.start))+.3*(t.over||0)+.08*(t.draft||0))
  input.throttle=waiting?0:clamp(.19+deficit*.364,0,throttle)
  input.brake=waiting?(u>.1 ? .44:.25):want<.4&&u<1 ? .36:clamp(-deficit*.173,0,.91)
  input.hand=0
  if(t.surge!=null){t.kick=damp(t.kick||0,t.surge,4,dt);(t.tune??={}).power=(t.tone||1)*(1+(.56-.24*min(1,t.snow||0)+(.08+.08*min(1,t.snow||0))*(t.urge||0))*t.kick)} // (pilota.js: an attack on the player)
  if(real&&!waiting)fumble(t,input)
  stepChassis(t,input,dt)
  t.travel+=t.vel*dt
}

// The rivals live by the same rules as the player (brio.js): the hole in the
// air behind another car pulls them along and fills the spare boost pressure,
// and that is spent on a straight, to attack or to answer.
function breathe(s,t,dt){
  let hole=0
  if(!t.wrecked)for(const row of s.race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-t.d,side=abs(b.l-t.l)
    if(dz>3.4&&dz<48&&side<1.9)hole=max(hole,smooth(48,11,dz)*smooth(1.9,.8,side)*smooth(18,31,t.vel))
  }
  if(t.bold>0)hole*=1.5 // (sent forward by the director, duello.js: he has the run of it)
  t.draft+=(hole-t.draft)*(1-Math.exp(-dt*(hole>t.draft?1.5:2.4)))
  if(t.draft<.002)t.draft=0
  const burn=t.wants&&t.charge>(t.over>.2?0:.4)
  t.charge=clamp(t.charge+dt*(burn?-.3:.02+.1*t.draft),0,1)
  t.over=damp(t.over||0,burn?1:0,burn?6:4,dt)
  if(t.over<.002)t.over=0
  // Two short flashes of the main beam: let me by.
  const since=t.time-t.flashAt
  t.flash=since>=0&&since<.62&&since%.34<.17?1:0
}
// Waiting for the lights nobody sits still: each driver blips the throttle at
// his own beat and holds the revs as the last lamp comes on. Sound only.
export function warm(s,dt){
  for(const t of s.traffic){
    const beat=sin(s.time*(2.3+.41*t.grid)+t.phase*3),high=s.countdown<1.1
    const want=high?.6+.05*sin(s.time*29+t.grid):beat>.3?.16+.4*beat:0
    t.rpm=damp(t.rpm,955+want*(t.maxRPM-955),want?8:3,dt)
  }
}
// On a real road the chute is the road itself: ease off, roll on in sight.
function runOn(t,dt){
  t.vel=max(min(t.vel,14),t.vel-4.6*dt)
  const turn=t.vel/.34*dt
  t.rearWheel=(t.rearWheel+turn)%(PI*2);t.frontWheel=(t.frontWheel+turn)%(PI*2)
  t.sideVel=damp(t.sideVel,0,3,dt);t.brakeLight=0;t.locked=0
}
function runOff(t,dt){
  if(real)runOn(t,dt)
  // Let the car coast out of the visible finish chute rather than stop
  // on the line. The official distance and time are already locked.
  t.d+=max(1,t.vel)*dt
  t.travel+=t.vel*dt
  t.yaw=damp(t.yaw,0,3.6,dt)
  t.roll=damp(t.roll,0,5.2,dt)
  t.steer=damp(t.steer,0,5.2,dt)
  if(t.d>(real?min(LENGTH-10,t.finishLine+460):t.finishLine+68))t.active=false
}

// What a commentator would say, when it happens to somebody the player can
// see or is fighting with. One line at a time.
const last=name=>name.replace(/^.*\s/,'')
function news(s){
  const r=s.race
  if(!r.player||r.player.finishTime!=null)return
  // Somebody comes from behind to get by (duello.js): who, and how many seconds he still has to make good. Once for every attack.
  const h=r.regia?.hunter
  if(!h||h.d>s.d)r.called=null
  else if(r.called!==h&&h.gap>-1.6&&h.gap<-.25&&r.elapsed>9&&!s.wrecked&&say(s,r,last(h.name)+' closes in','bad','+'+(-h.gap).toFixed(1)))r.called=h
  for(const t of s.traffic){
    const gap=t.d-s.d,near=gap>-40&&gap<230
    if(t.wrecked&&!t.out){t.out=true;if(near||gap>0)say(s,r,last(t.name)+' is out of shape',gap>0?'good':'')}
    else if(!t.wrecked)t.out=false
    if(!t.tell)continue
    const what=t.tell;t.tell=''
    // Heard as well as told: his tyres, from where he is.
    if(real&&gap>-30&&gap<85&&!what.includes('gear')){
      const side=t.l-s.l,far=Math.hypot(gap,side),yaw=s.yaw||0
      s.event('scivola',{near:clamp(1-far/90,0,1),x:clamp((side*Math.cos(yaw)-gap*Math.sin(yaw))/max(6,far),-.9,.9),long:what.includes('tail')?.95:.6})
    }
    if(near&&(gap<110||!what.includes('gear')))say(s,r,last(t.name)+' '+what,gap>0?'good':'')
  }
  // The others race too: who has got past whom, where the player can see it.
  const led=r.led??=new Int8Array(25)
  for(let i=0;i<5;i++)for(let j=0;j<i;j++){
    const a=s.traffic[i],b=s.traffic[j],lead=a.d-b.d,k=i*5+j
    if(abs(lead)<5.5)continue
    const now=lead>0?1:-1,was=led[k]
    led[k]=now
    if(!was||was===now||a.wrecked||b.wrecked||r.elapsed<9)continue
    const front=lead>0?a:b,behind=lead>0?b:a
    if(behind.d-s.d>-6&&front.d-s.d<140)say(s,r,last(front.name)+' takes '+last(behind.name),'')
  }
}
function say(s,r,text,tone,note=''){
  // Once is news. The third missed gear of the same man is noise.
  const heard=r.heard??=new Set(),key=text+(note&&Math.floor(r.elapsed/14))
  if(r.elapsed-(r.told??-9)<4.5||r.elapsed<3||heard.has(key))return false
  heard.add(key);r.told=r.elapsed
  s.event('news',{text,tone,note})
  return true
}
function visible(s){
  const near=s.nearby
  near.length=0
  for(const t of s.traffic)if(t.active&&abs(t.d-s.d)<=462)near.push(t)
  near.sort((a,b)=>abs(a.d-s.d)-abs(b.d-s.d))
}

export function stepRace(s,dt){
  const r=s.race
  if(!s.started||!dt){
    if(!dt)standings(s)
    visible(s)
    return
  }
  // Rolling start: the field is released at the player's pace, no reaction lag.
  if(s.rolling>0&&!r.rolled){
    r.rolled=true
    for(const t of s.traffic){t.vel=s.rolling;t.reaction=0;t.setRatio(true)}
  }
  if(r.elapsed>=r.nextPlan){
    r.nextPlan=r.elapsed+.078
    if(r.regia)direct(s,min(.2,r.elapsed-(r.regia.at0??r.elapsed)+1e-6),o=>apart(s,r,o)),r.regia.at0=r.elapsed
    for(const row of r.order){
      if(row.player||row.finishTime!=null)continue
      weather(s,row.car)
      plan(s,row.car)
    }
  }
  const list=s.traffic
  for(const t of list){
    if(!t.active)continue
    t.before=t.d
    t.time=r.elapsed+dt
    if(t.finished)runOff(t,dt)
    else{
      if(real)breathe(s,t,dt)
      navigate(t,dt)
    }
  }
  if(real)news(s)
  // Opponents remain fully simulated even kilometres outside the camera.
  for(let i=0;i<list.length;i++){
    const t=list[i]
    if(t.finished)continue
    for(let j=0;j<i;j++){
      const b=list[j]
      if(!b.finished&&abs(t.d-b.d)<5.5)vehicleContact(b,t,false)
    }
    barrierContact(t,false,s.rails)
    suspension(t,dt)
  }
  visible(s)
}

function crossing(body,from,start,dt,line){
  const speed=max(.01,leadingSpeed(body)/(1-body.l*curve(from)))
  return start+clamp((line-from)/speed,0,dt)
}

// The gap in seconds: how long ago the car in front was where the car behind
// is now. Distance over speed would jump in every bend, and would run down to
// nothing at the line once the car in front is through. So the time each car
// goes by is kept, every 8 m.
const MARK=8
function clockIn(s,r){
  for(const o of r.order){
    const n=min(o.log.length-1,Math.floor((min((o.car||s).d,s.finishLine)-r.from)/MARK))
    while(o.marks<n)o.log[++o.marks]=r.elapsed
  }
}
function since(s,r,front,d){
  const u=(d-r.from)/MARK,k=Math.floor(u)
  if(k<0||k>front.marks||!front.log[k])return null // still among the places of the grid
  // The last mark lies up to 8 m short of the line: from there his time counts.
  const last=k===front.marks
  if(last&&front.finishTime==null)return null
  const next=last?front.finishTime:front.log[k+1],span=last?max(1e-3,(s.finishLine-r.from)/MARK-k):1
  return max(0,r.elapsed-front.log[k]-(next-front.log[k])*(u-k)/span)
}

// Seconds between a rival and the player, + ahead of him.
const apart=(s,r,o)=>{
  const t=o.car,gap=t.d-s.d,time=gap>0?since(s,r,o,s.d):since(s,r,r.player,t.d)
  return time==null?gap/max(9,s.vel):gap>0?time:-time
}
// What a clean run needs here today, in his car (as main.js fair(), without the menu's modules).
const fairFor=s=>(parFor(s.course)||wholePar())*(lineup[s.carId]?.pace??1)*(s.weather===4?1.22:s.weather===2||s.weather===5?1.03:1)*(s.fisica?slower(s.carId,s.weather===2||s.weather===5?1:0,s.weather===4?1:0):1)

// Elimination (sfide.js): at every mark whoever comes last is out. The rest of
// the field has gone by, so nobody has to dodge him.
function eliminate(s,r){
  const marks=s.sfida.marks,k=r.cut??=0,mark=marks[k]
  r.alive=r.total-k
  r.mark=mark==null?null:mark-r.player.d
  if(mark==null)return
  let past=0,tail=null
  for(const row of r.order){
    if(row.out)continue
    if((row.car||s).d>=mark)past++
    else if(!tail||(row.car||s).d<(tail.car||s).d)tail=row
  }
  if(past<r.alive-1){
    // Last, and the mark is near: say so once.
    if(r.warned!==k&&r.place===r.alive&&r.mark<260&&r.mark>40){r.warned=k;r.told=-9;r.heard?.clear();say(s,r,'Last place goes out at the mark','bad')}
    return
  }
  r.cut=k+1
  if(!tail)return
  tail.out=r.alive
  r.alive--
  const t=tail.car
  if(tail.player){tail.finishTime=r.elapsed;s.finishLine=min(s.finishLine,s.d);return}
  t.finished=true;t.finishLine=t.d;t.finishTime=tail.finishTime=1e6-tail.out
  r.told=-9
  say(s,r,last(tail.name)+' is out',r.alive>2?'':'good')
  s.event('cut',{name:tail.name,left:r.alive})
}
function byPlace(a,b){
  if(a.out||b.out)return (a.out||0)-(b.out||0)
  if(a.finishTime!=null||b.finishTime!=null){
    if(a.finishTime==null)return 1
    if(b.finishTime==null)return -1
    return a.finishTime-b.finishTime||a.grid-b.grid
  }
  return b.d-a.d||a.grid-b.grid
}
function standings(s){
  const r=s.race,order=r?.order
  if(!order)return
  for(const row of order)row.d=row.finishTime==null?clamp((row.car||s).d,0,s.finishLine):s.finishLine
  order.sort(byPlace)
  for(let i=0;i<order.length;i++)order[i].place=i+1
  const i=r.player.place-1
  r.place=i+1
  r.gap=max(0,order[0].d-r.player.d)
  r.ahead=i>0?max(0,order[i-1].d-r.player.d):null
  r.behind=i+1<r.total?max(0,r.player.d-order[i+1].d):null
  if(r.from!=null){
    clockIn(s,r)
    const pace=max(9,s.vel)
    r.secondsAhead=i>0?since(s,r,order[i-1],r.player.d)??r.ahead/pace:null
    r.secondsBehind=i+1<r.total?since(s,r,r.player,order[i+1].d)??r.behind/pace:null
    if(r.player.finishTime!=null)for(const o of order)if(o.finishTime==null)o.interval=since(s,r,r.player,o.d)
  }
}

// Commit the standings only after resolving the player and barrier
// impulses, so a last-metre contact is reflected in the result.
export function scoreRace(s,before,dt){
  const r=s.race,order=r.order
  for(const row of order){
    const t=row.car||s
    if(row.finishTime!=null)continue
    if(t.d>=s.finishLine&&!t.wrecked){
      row.finishTime=crossing(t,row.player?before:t.before,r.elapsed,dt,s.finishLine)
      if(!row.player){
        t.finished=true
        t.finishTime=row.finishTime
      }
    }
  }
  // First past each timing gate, for the gap shown there.
  if(s.gates?.length)for(const row of order){
    const t=row.car||s,gates=row.gates??=[],g=s.gates[gates.length]
    if(g!=null&&t.d>=g)gates.push(crossing(t,row.player?before:t.before,r.elapsed,dt,g))
  }
  r.elapsed+=dt
  if(s.sfida?.marks)eliminate(s,r)
  standings(s)
  if(r.player.finishTime!=null){
    r.elapsed=s.runTime=r.player.finishTime
    r.leaderGapTime=max(0,s.runTime-order[0].finishTime)
  }
  for(const t of s.traffic){
    const gain=s.d-t.d
    if(gain< -5.2)t.passed=false
    if(!t.passed&&gain>1.34&&s.d-s.start>3&&s.vel>t.speed&&abs(s.l-t.l)>1.84){
      t.passed=true
      s.passes++
      s.event('pass',abs(s.l-t.l))
    }
  }
  visible(s)
}
