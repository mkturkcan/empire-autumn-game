// A simple road-following driver for end-to-end checks (tools/autodrive.mjs).
// It works from the road frame of Drive: d along the centreline, l to the
// right of it, yaw relative to the tangent. Positive turn steers right.
// Steering: lane error and heading error toward a look-ahead target, plus a
// curvature feed-forward. Speed: the lowest corner speed reachable within
// braking distance over the next 220 m.
import {curve,clamp,SPAN,real} from '../src/route.js'
import {law} from '../src/pilota.js'
import {lineAt,leanAt,bendAt} from '../src/traiettoria.js'
import {presa} from '../src/gomme.js'

const {abs,sqrt,min,max,atan}=Math

// What the driver believes the road gives in each weather (a careful human).
export const racerFor=(weather='Dry')=>weather==='Snow'?{grip:5.5,decel:4}:/Rain|rain|Changing|Storm/.test(weather)?{grip:8.6,decel:7.5}:{}

// polite: shares the road the way a careful human would. Waits behind a car
// until a side is free, passes there, never closes the door on anyone.
function share(s,me,home,v){
  const cars=(s.nearby||[]).filter(t=>t.active!==false&&!t.finished&&(t.sign??1)>0&&t.d-s.d>-7-max(0,t.vel-v)&&t.d-s.d<30+v)
  if(!cars.length){me.pick=home;return [home,99]} // nobody near: back to the own lane
  const x1=1.95*SPAN,tries=[home,me.laneNow??s.l,-x1,x1]
  let best=home,score=-1e9
  for(const x of tries){
    let worth=-abs(x-home)*.4-abs(x-s.l)*.7
    for(const t of cars){
      const gap=t.d-s.d,near=2.35-abs(t.l-x)
      if(gap>-6.5&&gap<6.5&&(t.l-s.l)*(t.l-x)<0)worth-=60 // someone alongside in between
      if(near<=0)continue
      worth-=gap<6.5?50*min(1,near*2):max(0,(1.3*v+8-gap)*.12)*min(1,near*2)*(t.vel<v+1?1:.2)
    }
    if(worth>score+(x===me.pick?-.8:0)){score=worth;best=x}
  }
  me.pick=best
  let limit=99
  for(const t of cars){
    const gap=t.d-s.d
    if(gap<=2||min(abs(t.l-s.l),abs(t.l-best))>2.3)continue
    limit=min(limit,max(0,t.vel+(gap-6.2-.22*v)*1.1))
  }
  return [best,limit]
}

// Same law as the rivals (src/pilota.js), on a lane or, for line: an expert
// who uses the whole width, on the racing line.
function along(s,lane){
  // Four real tyres and a body on springs answer later than the older model: he looks further ahead and asks for less at once (searched on three roads).
  const [near,ahead,hard]=s.fisica?[.825,1.685,1.459]:s.weather===4?law.snow:law.road,t0=s.fisica?.227:.03,t1=s.fisica?.234:.15,line=lane==null
  const u=max(3,s.vel),slope=(line?leanAt(s.d+u*t1):0)+clamp(((line?lineAt(s.d+u*t0):lane)-s.l)*near/u,-.13,.13)
  const course=s.yaw+Math.atan2(s.sideVel,u),most=min(u*.17,(12.5-3*s.wetness)/u)
  const own=s.fisica?(line?(bendAt(s.d+u*t1)-curve(s.d+u*t1))*.268:0)+(s.racing?.608*curve(s.d+u*.1):0):(line?(bendAt(s.d+u*.12)-curve(s.d+u*.12))*.33:0)+(s.racing?.608*curve(s.d+u*.1):0)
  return clamp((ahead*slope+hard*(slope-course)+own*u)/most,-1,1)
}

export function racer({lane=1.2,grip=9.2,decel=8.5,top=60,wheelbase=2.6,polite=false,line=false,calm:smooth=!!real,share:part=.6,stop=.6}={}){
  const me={lane,target:0}
  me.controls=(s,dt=1/60)=>{
    const v=max(0,s.vel)
    // Pick a lane: keep right, move across to pass a car just ahead.
    const home=line?clamp(lineAt(s.d+v*.4),-1.95*SPAN,1.95*SPAN):lane
    let want=home
    let calm=99
    if(polite)[want,calm]=share(s,me,home,v)
    else for(const t of s.nearby||[]){
      const gap=t.d-s.d
      if(gap>-4&&gap<26+v*.6&&abs(t.l-want)<2.2&&(t.sign??1)>0)want=t.l>0?-1.4:1.6
    }
    // On the racing line unless somebody is in the way.
    const free=line&&abs(want-home)<.3&&(me.clear=(me.clear||0)+dt)>.4
    if(!free&&abs(want-home)>=.3)me.clear=0
    me.laneNow=me.laneNow==null||free?s.l:me.laneNow+(want-me.laneNow)*min(1,dt*1.6)
    // Speed target.
    // With four real tyres he knows what they hold in this weather and asks for a share of it (part, on the brakes stop).
    const G=s.fisica?presa(s):0,hold=G?G*part:grip,slow=G?G*stop:decel
    let target=top
    for(let i=0;i<=220;i+=4){
      const k=abs(free?bendAt(s.d+i):curve(s.d+i))
      const corner=k>1e-4?sqrt(hold/k):top
      target=min(target,sqrt(corner*corner+2*slow*max(0,i-v*.25)))
    }
    target=min(target,calm)
    me.target=target
    const ahead=max(8,v*.55)
    const k=curve(s.d+ahead*.5)
    const feed=atan(wheelbase*k)*14
    const lateral=(me.laneNow-s.l)
    const turn=clamp(feed+lateral*.22-s.yaw*2.2-(s.lat||0)*.06,-1,1)
    const deficit=target-v
    return {
      turn:free?along(s):smooth||line?along(s,me.laneNow):turn,
      throttle:clamp(.35+deficit*.4,0,1)*(abs(s.yaw)>.35?.4:1),
      brake:clamp(-deficit*.22,0,1),
      hand:0
    }
  }
  return me
}
