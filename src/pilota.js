// How the rivals drive the real roads: the racing line of traiettoria.js,
// braking for the tightest part of the path ahead, room for whoever is
// alongside, and a pass only where a car's width is free. The fictional road
// keeps the lane-based driver in race.js.
import {lineAt,leanAt,bendAt} from './traiettoria.js'
import {PAVE,SPAN,clamp,curve,smooth,mix,random} from './route.js'
import {nextCorner} from './notes.js'

const {abs,cos,sin,max,min,sign,sqrt}=Math
// Car centre limits: all four wheels on the asphalt.
const EDGE=PAVE-1.07,ROOM=EDGE-.2      // .. with someone alongside, alone
const LENGTH_M=4.75                       // nose to tail, with a little air
// .. and the faster, the further from the edge.
const roomFor=(u,t)=>ROOM-.17*smooth(24,44,u)-.09*max(0,t.self.late)-.06*ploughed(t)
const width=b=>2.2+min(.95,1.5*abs(sin(b.yaw)))
const forward=t=>t.vel*cos(t.yaw)-t.sideVel*sin(t.yaw)
// A ploughed road has its grip in the wheel tracks (ride.js), half as much
// again as in the slush between them: keep a lane there, the right one
// unless passing, and forget the racing line.
const TRACK=1.97*SPAN
const ploughed=t=>(t.snow||0)*(1-t.lamps)
const swing=t=>(1-.06*t.rain)*(1-ploughed(t))*t.self.reach
// Five people, five ways round a bend.
//   reach  share of the racing line's width he uses
//   turn   metres early (-) or late (+) into the bend; bias: off the line
//   late   +1 brakes last and hardest, -1 early and gently
//   quick, push  pace in the bends and on the straights: they even the five
//          cars out, so that each of them wins now and then
//   nerve  seconds with a car in the mirrors before he makes a mistake
//   untidy how often he makes one without any help
export const manner=[
  {reach:1,turn:0,bias:.08,late:.1,quick:.95,push:.93,nerve:15,untidy:.1},      // J. Mercer: by the book
  {reach:1,turn:5,bias:-.08,late:1,quick:.965,push:.955,nerve:11,untidy:.24},   // K. Doyle: last of the late brakers
  {reach:.93,turn:-6,bias:.16,late:-.6,quick:1.02,push:1.2,nerve:13,untidy:.16},  // T. Walsh: lets the old car flow
  {reach:1,turn:3,bias:-.04,late:.6,quick:.94,push:.905,nerve:8,untidy:.34},      // R. Hayes: quick and untidy
  {reach:.8,turn:-3,bias:.2,late:-.25,quick:1.03,push:1.12,nerve:19,untidy:.06,guard:1} // D. Brennan: gives nothing away
]
// Each race is a new day: a little faster or slower, better in other bends.
let races=0
export function character(t,seed=races++){
  const self=t.self=manner[t.grid-1],r=t.rand=random(977*t.grid+7919*seed)
  t.bias=self.bias*SPAN;t.turnIn=self.turn
  t.day=seed?r()*6.283:0
  // Those who start further back are a touch quicker: places change.
  const form=(seed?1+(r()-.5)*.016:1)*(1+.005*((t.slot??2)-2))
  t.mood=self.quick*form
  t.power=min(1,t.power*(self.push*form)**2);t.desired*=self.push*form
  t.reaction*=.75+.5*r()
  t.wall=null;t.lull=0;t.wait=0;t.tell=''
  t.fluff=null;t.press=0;t.due=false;t.seen=-1;t.patience=self.nerve*(.6+.8*r());t.slips=0;t.locked=0
}
// Nobody holds a line to the centimetre,
const waver=(t,d)=>SPAN*(.09*sin(d*.017+t.day)+.05*sin(d*.043+t.day*2.3))
// .. and after a mistake it is half a metre: out from the middle of the bend,
// back on the line fifty metres after it.
const astray=(t,d)=>{
  const e=t.fluff
  if(!e?.wide)return 0
  const c=e.c
  return -c.sign*e.wide*smooth(c.start-4,(c.start+c.end)/2+6,d)*(1-smooth(c.end+6,c.end+50,d))
}
const pathAt=(t,d,w)=>{const p=ploughed(t);return lineAt(d+t.turnIn)*w+(t.bias+waver(t,d))*(1-.75*p)+(t.half||1)*TRACK*p+astray(t,d)}
const bendOn=(d,w)=>w===1?bendAt(d):curve(d)+(bendAt(d)-curve(d))*w
// What a sensible driver asks of the tyres: a little less in the wet, three
// quarters in the wheel tracks of a ploughed road. Braking distances grow.
export const gripFactor=t=>{
  const shade=1-.53*t.lamps
  // In a storm he keeps something in hand for the gusts.
  return (1-.075*t.wetness*shade-.02*t.rain-.035*(t.storm||0)*shade)*(1-.25*(t.snow||0)*shade)
}

// Highest speed from which every bend of the next 250 m can still be made.
export function paceOn(t,level){
  const p=t.driver,u=max(0,t.speed),g=gripFactor(t),e=t.fluff
  // Diving past somebody he leaves it later still; on snow nobody does.
  const late=(t.self.late+(t.attack?.35:0))*(1-.6*ploughed(t))
  // The classic car corners slower than the others, whoever drives it, and
  // on its narrow tyres loses more to them on snow.
  const grip=max(2.4,p.grip-3.3+2.5*level)*g/(t.car.pace??1)**2/max(1,t.car.pace??1)**(law.old*ploughed(t))*mix(t.mood,min(.97,t.mood),ploughed(t))**2,brake=(p.brake-.9+2.4*level)*g*(1+.28*late)
  const margin=(5+u*.21)*(1-.16*late)-(e?.deep||0)*(4+u*.13)+(e?.early||0)*(6+u*.3)
  // Off the line (side by side, passing) the road's own curve counts for the
  // next stretch; further on the car will be back on its path.
  const w=swing(t),off=w?clamp((abs(t.l-lineAt(t.d)*w)-.35)/1.2,0,1):0
  let limit=(t.desired*mix(1,g,.5)*(1+.075*(t.over||0)+.045*(t.draft||0)))**2
  for(let i=0;i<=250;i+=5){
    const d=t.d+i
    let k=abs(bendOn(d,w))
    if(off&&i<70)k=mix(k,abs(curve(d)),off*(1-smooth(35,70,i)))
    // Kept off the line further on by somebody beside him: that bend has to be
    // driven where there is room, on the road's own radius.
    if(i<90&&t.low<=t.high){
      const y=pathAt(t,d,w),miss=max(t.low-y,y-t.high)
      if(miss>0)k=max(k,mix(k,abs(curve(d)),min(1,miss/.7)))
    }
    if(k<8e-4)continue
    // Nobody hits every corner the same: a few percent, per driver and place.
    const form=1+.035*sin(p.phase+t.day+d*.0063)+.022*sin(p.phase*2.7+t.day*1.7+d*.018)
    limit=min(limit,grip*form/k+2*brake*max(0,i-margin))
  }
  // Running wide: off the throttle until the car is back inside.
  const wide=abs(t.l)>ROOM+.12&&t.lat*t.l>0?.92-.1*(t.snow||0):1
  // Out of shape after a mistake: a little slower until he has it together.
  return sqrt(limit)*wide*(e?.wide&&t.d>(e.c.start+e.c.end)/2?.955:1)
}

// Small mistakes, always harmless: too late on the brakes and wide, too early
// on them, the tail out on the way back to the throttle, a missed gear. Some
// come by themselves, most from a car that will not go away behind; that is
// the door a player waits for. Decided once for every bend, before the
// braking for it begins. Nobody makes one beside another car, or right in
// front of one.
function slipUp(s,t,level){
  const e=t.fluff
  if(e){
    if(t.d>e.out||t.time>e.until)t.fluff=null
    return
  }
  let front=99,back=99
  for(const row of s.race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-t.d
    if(dz>0)front=min(front,dz)
    else back=min(back,-dz)
  }
  t.press=back<27?t.press+.078:max(0,t.press-.05)
  if(t.press>t.patience*(1+.5*level))t.due=true
  if(t.d-t.start<140||t.time<5||front<9||back<8.5||t.attack||s.finishLine-t.d<90)return
  const c=nextCorner(t.d,120)
  if(!c){
    // No bend to get wrong: a missed gear on the straight.
    if(t.due&&back>11&&t.vel>18){
      t.fluff={miss:1,until:t.time+.42+.2*t.rand(),out:Infinity}
      done(t)
    }
    return
  }
  if(c.start===t.seen||c.distance<30||c.radius>170)return
  t.seen=c.start
  if(!t.due&&t.rand()>t.self.untidy*(1.25-.5*level)*(1+.5*t.wetness+.4*(t.snow||0)))return
  const white=ploughed(t)>.4,pick=t.rand(),out=c.end+55,until=t.time+14
  if(back<16&&pick<.25||white&&pick<.4)t.fluff={early:.8,c,out:c.start+5,until}
  else if(pick<.72||white||front<22)t.fluff={deep:front<22?0:white?.35:1,wide:(white?.16:.5+.2*t.rand())*SPAN,c,out,until}
  else t.fluff={tail:1,c,out,until}
  done(t)
}
const done=t=>{t.due=false;t.press=0;t.slips++;t.patience=t.self.nerve*(.8+.8*t.rand())}
// .. and what a mistake does to the pedals, every tick.
export function fumble(t,input){
  const e=t.fluff
  t.locked=0
  if(!e)return
  if(e.miss)input.throttle=0
  if(e.deep>.5&&input.brake>.45)t.locked=.45
  // Told when it shows, not when it is decided.
  if(!e.told&&(e.miss||e.wide&&t.d>(e.c.start+e.c.end)/2||e.kick)){e.told=true;t.tell=e.miss?'misses a gear':e.kick?'loses the tail':'runs wide'}
  if(e.tail){
    // The tail steps out as the power comes back, and is caught.
    const from=e.c.end-6
    if(!e.kick&&t.d>from){e.kick=t.time;e.out=t.d+45}
    if(e.kick&&t.time-e.kick<.3){input.hand=.55;input.throttle=min(1,input.throttle+.2)}
  }
}

// Is the strip at offset x free of everyone but `leader` for a pass?
function free(s,t,x,gap,leader){
  if(abs(x)>EDGE)return false
  for(const row of s.race.order){
    const b=row.car||s
    if(b===t||b===leader||b.finished)continue
    const dz=b.d-t.d
    if(dz< -LENGTH_M-2-max(0,forward(b)-t.vel)*1.4||dz>gap+LENGTH_M+9)continue
    if(abs(b.l-x)<width(b)+.1)return false
  }
  return true
}

// The pace when only the strip from low to high is his.
const within=(t,level,low,high)=>{
  const a=t.low,b=t.high
  t.low=low;t.high=high
  const v=paceOn(t,level)
  t.low=a;t.high=b
  return v
}
// Taking a side early costs the racing line: through an S-bend at half the
// speed, and the car he wanted to pass is gone. Worth it from close by, or
// where the road is straight enough.
const worth=(t,level,q,x)=>within(t,level,q>0?x:-EDGE,q>0?EDGE:x)>.93*within(t,level,-EDGE,EDGE)

export function think(s,t,level,band){
  const race=s.race,u=max(0,t.speed),here=t.d
  slipUp(s,t,level)
  const mate=t.attack,off=mate?mate.b.d-here:0
  if(mate&&(t.time>mate.until||mate.b.finished||off< -LENGTH_M-1.5))t.attack=null
  else if(mate&&off>LENGTH_M+5&&(off>24+u*.3||!worth(t,level,mate.q,mate.b.l+mate.q*width(mate.b)))){
    t.attack=null;t.low=-EDGE;t.high=EDGE;t.rest=t.time+.9
  }
  const open=paceOn(t,level)*band/(race.carPace||1)
  // Off the grid everybody holds their column, then folds into the line.
  const fold=smooth(35,120,here-t.start)
  t.half=t.attack?t.attack.q:t.hold&&t.time<t.hold.until?t.hold.q:1
  const room=roomFor(u,t),w=swing(t),at=d=>clamp(mix(t.side0*1.67*SPAN,pathAt(t,d,w),fold),-room,room)
  // On snow a car drifts a foot past the line it is given: pass only where
  // that foot is still asphalt.
  const brink=EDGE-law.foot*ploughed(t)
  let low=-EDGE,high=EDGE,target=open,leader=null,gap=Infinity
  for(const row of race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-here
    if(dz< -LENGTH_M-5||dz>120)continue
    const need=width(b)+(row.car?0:.12),side=abs(t.l-b.l)
    // Someone quicker right behind: no more swinging across the road. Leave
    // him the side he has chosen and keep the other until he is by.
    if(dz<0&&dz> -LENGTH_M-5&&forward(b)>u+.7&&!t.attack&&fold>=1&&t.time>(t.hold?.until??0))t.hold={q:b.attack?.b===t?-b.attack.q:side>.7?sign(t.l-b.l):t.l<0?-1:1,until:t.time+1.6}
    // Beside, or about to be: keep to my own side of him.
    if(abs(dz)<LENGTH_M||abs(dz)<LENGTH_M+4&&side>need-.45){
      if(t.l<b.l)high=min(high,b.l-need)
      else low=max(low,b.l+need)
    }else if(dz>0&&dz<gap&&abs(at(b.d)-b.l)<need+.1){leader=b;gap=dz}
  }
  if(t.hold&&t.time<t.hold.until&&!t.attack){
    if(t.hold.q>0)low=max(low,1.25*SPAN)
    else high=min(high,-1.25*SPAN)
  }
  // Brennan's trade: he moves once, over to the side the other one is coming
  // up on, and stays there to the end of the bend. The other side is free.
  if(t.self.guard&&!t.attack&&fold>=1&&!ploughed(t)){
    if(t.wall&&t.time>t.wall.until){t.wall=null;t.lull=t.time+3.5}
    if(!t.wall&&t.time>t.lull)for(const row of race.order){
      const b=row.car||s
      if(b===t||b.finished)continue
      const dz=b.d-here
      if(dz>-LENGTH_M-3||dz<-26||forward(b)<u-.4)continue
      const q=abs(b.l-t.l)>.5?sign(b.l-t.l):sign(curve(here+40)+curve(here+65))||1
      t.wall={q,until:t.time+2.4}
      break
    }
    if(t.wall&&(!t.hold||t.time>=t.hold.until||t.hold.q===t.wall.q)){
      if(t.wall.q>0)low=max(low,.95*SPAN)
      else high=min(high,-.95*SPAN)
    }
  }
  // Faster than the car in the way: pick a side while there is still road
  // to change over. The inside of the next bend wins, then the nearer side.
  // (off the grid only past somebody who has fallen asleep there)
  if(leader&&!t.attack&&(here-t.start>40||t.time>1.3&&forward(leader)<1)&&t.time>(t.rest??0)){
    const v=forward(leader),gain=open-v,closing=u-v
    if((gain>.5||closing>1)&&gap<16+max(0,closing)*2.6+u*.25){
      const inside=sign(curve(here+gap+25)+curve(here+gap+45)),need=width(leader)+(leader===s?.3:.16)
      let best=null,cost=Infinity
      for(const q of [-1,1]){
        const x=leader.l+q*need
        if(abs(x)>brink||!free(s,t,x,gap,leader))continue
        const c=abs(x-t.l)-(q===inside?.9:0)
        if(c<cost){cost=c;best=q}
      }
      if(best&&gap>LENGTH_M+5&&!worth(t,level,best,leader.l+best*need)){best=null;t.rest=t.time+.4}
      if(best)t.attack={b:leader,q:best,until:t.time+3.4}
    }
  }
  if(t.attack){
    const {b,q}=t.attack,need=width(b)+(b===s?.3:.16),x=b.l+q*need
    if(abs(x)>brink+.12||!free(s,t,clamp(x,-EDGE,EDGE),max(0,b.d-here),b))t.attack=null
    else if(q>0)low=max(low,x)
    else high=min(high,x)
  }
  low=min(low,EDGE);high=max(high,-EDGE)
  t.low=low;t.high=high
  const lane=low<=high?clamp(at(here+u*.3),low,high):clamp(t.l,-EDGE,EDGE)
  for(const row of race.order){
    const b=row.car||s
    if(b===t||b.finished)continue
    const dz=b.d-here
    if(dz<=0||dz>139)continue
    const v=forward(b),need=width(b),side=abs(t.l-b.l)
    // Clear of the player now is not enough: he may brake earlier than I do,
    // and where I catch up with him my line may lead right across his tail.
    const meet=b===s?u>v+.5?min(60,dz*u/(u-v)):dz:0
    const onLane=abs(lane-b.l)<need-.12||meet>0&&!t.attack&&fold>=1&&abs(at(here+meet)-b.l)<need-.12
    if(side>need-.12&&!onLane)continue
    // Service brake for the car ahead, with room for his emergency stop; it
    // releases as the new lane comes clear.
    const parked=1-smooth(1.6,6,v)
    const delta=dz-LENGTH_M-.8-7.5*parked
    const stop=sqrt(max(0,max(0,v)**2+15.2*max(0,delta-u*.28)))
    const follow=max(0,v+(delta-.24*u)*.95)
    const room=dz-5.25-2.37*max(0,need+.08-side)
    const creep=v>=0&&!onLane&&parked>0?clamp(room*.93,0,4.35)*parked:0
    target=min(target,max(creep,min(stop,follow)))
  }
  // Squeezed from both sides: lift and drop back rather than lean on anyone,
  // but keep rolling: three abreast into a hairpin used to end at a standstill.
  if(low>high)target=min(target,max(5,u-2.5))
  t.targetSpeed=target
  t.targetLane=lane
  // Spare pressure: only where the road lets it out, and only for a place.
  t.wants=u>20&&open>u+(t.over>.2?.6:2.6)&&!t.fluff&&(!!t.attack||!!leader&&gap<34||t.revenge>t.time)
  // Held up by the player for a second and a half: he shows his lights.
  t.wait=leader===s&&!t.attack&&gap<17&&open>u+1.5?t.wait+.078:max(0,t.wait-.04)
  if(t.wait>1.5&&t.time-t.flashAt>6){t.wait=0;t.flashAt=t.time}
}

// Steering wheel, every tick: the angle the path will ask for by the time
// the car has answered (some hundredths of a second), plus a share of the
// distance still missing. The assist in stepChassis turns the car back
// along the road, so the same angle is asked of it again.
// Gains: position, slope, course, lead (s). Found by random search over all
// six roads; a car on snow answers later and wants a calmer hand.
// On ploughed snow: foot, the strip (m) left free along the edge when passing;
// old, how much more the classic car holds back in the bends.
export const law={road:[1.67,2.1,1.06,1.74],snow:[.78,1.89,2.25,2.69],foot:.3,old:2.5}
export function steer(t,dt){
  const [near,ahead,hard,change]=ploughed(t)>.5?law.snow:law.road
  const u=max(3,t.vel),d=t.d+t.turnIn,w=swing(t),fold=smooth(35,120,t.d-t.start)
  // The path as far as the others leave room for it. Its slope is taken from
  // the cut path too: he straightens up before he reaches his limit, instead
  // of swinging half a metre past it.
  const room=roomFor(u,t),path=x=>clamp(mix(t.side0*1.67*SPAN,pathAt(t,x,w),fold),-room,room),aim=x=>t.low<=t.high?clamp(path(x),t.low,t.high):t.targetLane
  const want=aim(t.d+u*.03),on=want===path(t.d+u*.03)?fold:0,soon=t.d+u*.15,later=t.d+u*.4
  t.lane+=(want-t.lane)*(1-Math.exp(-dt*(on?9:change)))
  const tilt=x=>(aim(x+3)-aim(x-3))/6,now=tilt(soon),next=tilt(later)
  const lead=path(later)===aim(later)?now:abs(next)<abs(now)?next:now
  const slope=lead+clamp((t.lane-t.l)*near/u,-.13,.13)
  const course=t.yaw+Math.atan2(t.sideVel,max(3,abs(t.vel)))
  const most=min(u*.17,gripFactor(t)*13.5/u)
  const turn=(ahead*slope+hard*(slope-course)+(bendAt(d+u*.12)-curve(t.d+u*.12))*w*u*on*.33)/most
  return clamp(turn,-1,1)
}
