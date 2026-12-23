// Duello (duel) • the director of a race on a real road. It stands above the
// drivers of pilota.js and sees to it that there is a race to drive: somebody
// to catch, somebody who comes back, and an end that is as good as the drive
// before it. It never moves a car. All it has is what a driver could do by
// himself: how fast he dares to take a bend and how late he brakes (t.push),
// how hard he comes out of it (t.pull), when he spends his boost, whether he
// tries to get by (t.bold), and now and then a mistake. On a straight nobody in
// sight ever lifts for the player.
//
// The measure of everything is the time a clean run needs from here to there
// (reference): so 1.12 means "twelve percent slower than that", for the player
// as for each of the five, wherever they are on the road.
import {bendAt} from './traiettoria.js'
import {clamp,curve,mix,random,smooth} from './route.js'
import {gripFactor} from './pilota.js'

const {abs,ceil,exp,floor,max,min,sqrt}=Math
// What differs from level to level (Club, Pro, Expert).
//   need     how well he must drive to be given the win (merit, 0 to 1), white: on snow, where hardly anybody wins without that
//   act      the last act begins after this part of the course
//   usual    the pace of a good driver on this level: quicker counts for him, slower against him
//   sink     seconds until the field believes that he has become slower
//   grip     how much faster or slower than the player a rival in sight may be
//   last     how much slower through the bends those in front of him are in the last part, if he has earned the win
//   sight    nobody attacks him, and those in front are easier to pass, until he has got up to this place
//   rest     seconds between one attack on him and the next
//   wait     seconds he has to sit behind somebody before that one makes a mistake
//   low,high the field adapts to his pace between these shares of its own
export const regole=[
  {need:.7,white:.53,usual:1.19,sink:10,act:.58,grip:.07,last:.11,sight:3,rest:3.5,wait:2.2,low:.6,high:1.5},
  {need:.55,white:.44,usual:1.1,sink:16,act:.64,grip:.07,last:.08,sight:3,rest:3,wait:3.5,low:.7,high:1.4},
  {need:.76,white:.63,usual:1.04,sink:22,act:.68,grip:.07,last:.06,sight:4,rest:3,wait:4.5,low:.8,high:1.3}]
const STEP=8
// What the tyres of a road car hold in a bend in a fast man's hands, m/s². The driving model helps the player to more (telaio.js), whoever keeps his foot
// down all the time goes through bends at 12: what he has shown that he can do, they can do too, tyres included. Never more than MOST.
const HOLD=8.4,MOST=12.5
// Every race has its own luck, the first one after loading too.
let turns=globalThis.document?Date.now()%9973:0

// How long a clean run needs from the first metre to each place, s. A simple
// driver on the racing line, stretched to the par time of the course.
function reference(from,start,finish,par){
  const n=ceil((finish-from)/STEP)+2,v=new Float64Array(n),t=new Float64Array(n)
  for(let i=0;i<n;i++)v[i]=min(47,sqrt(7.4/max(1e-4,abs(bendAt(from+i*STEP)))))
  v[0]=min(v[0],7)
  for(let i=1;i<n;i++)v[i]=min(v[i],sqrt(v[i-1]**2+2*STEP*7.5*max(.12,1-v[i-1]/60)))
  for(let i=n-2;i>=0;i--)v[i]=min(v[i],sqrt(v[i+1]**2+2*STEP*6.5))
  for(let i=1;i<n;i++)t[i]=t[i-1]+2*STEP/(v[i]+v[i-1])
  const at=d=>{const u=clamp((d-from)/STEP,0,n-1.001),i=floor(u);return t[i]+(t[i+1]-t[i])*(u-i)},k=par/max(1,at(finish)-at(start))
  return d=>at(d)*k
}
// Whose pace it is: time that went by over time a clean run would have needed.
const watch=(d,share)=>({d,time:0,road:0,share})
function follow(w,at,d,dt,span){
  const k=exp(-dt/span)
  w.time=w.time*k+dt;w.road=w.road*k+max(0,at(d)-at(w.d));w.d=d
  if(w.time>span*.5)w.share=clamp(w.time/max(.02,w.road),.7,3)
}

// par: seconds of a clean run with this car in this weather. own: how fast the
// field is by itself (1.04, .985, .92 of it), form: how fast he usually is.
export function stage(s,par,own,form){
  const r=s.race,rule=regole[r.difficulty],at=reference(r.from,s.start,s.finishLine,par),rand=random(6151*(s.raceSeed??turns++)+31*(s.course+2)+r.difficulty)
  const expect=clamp(form,own*.72,own/rule.low*.98)
  r.regia={rule,at,par,rand,expect,form:clamp(form,.7,2)+.035,clear:min(expect,1.2),free:0,idle:0,kind:0,me:watch(s.d,expect),short:watch(s.d,expect),merit:.5,land:1,wild:.9,arc:0,hold:HOLD,luck:(rand()-.5)*.2,hits:0,slow:0,slips:0,best:r.place,won:0,lost:0,place:r.place,
    hunter:null,until:0,answers:3,stuck:0,next:7+3*rand(),clean:0,left:par,wreck:false,due:3,giving:0}
  for(const t of s.traffic){
    // Out of a bend and down a straight they pull like he does, on every level: the difference lies in the bends. (With half a throttle on Club nobody
    // could ever attack, and on the fast roads the field was gone at 165 km/h while he did 210.)
    t.might=.35*t.power+.6;t.pull=t.might/t.power;t.desired=max(t.desired,61)
    t.pace=watch(t.d,own);t.dare=t.ease||1;t.trim=0;t.own=own*(t.ease||1)*(t.car.pace??1);t.base=t.ease||1;t.push=1;t.big=0;t.gift=t.spent=false;t.gave=0;t.bold=0;t.since=0;t.revenge=0
  }
}
// Seconds between him and the player, + ahead. gap(row) comes from race.js: the
// time that really went by between the two at the same place.
export function direct(s,dt,gap){
  const r=s.race,g=r.regia
  if(!g||r.player.finishTime!=null)return
  const {rule,at}=g,white=s.snow||0,now=r.elapsed,long=s.finishLine-s.start,p=clamp((s.d-s.start)/long,0,1)
  follow(g.me,at,s.d,dt,7);follow(g.short,at,s.d,dt,2.2)
  // What to expect of him: his good moments count sooner than the bad ones. So
  // a mistake costs him something, and the field does not wait for it.
  const calm=!s.wrecked&&now>6
  // One and the same piece of road is harder or easier for everybody (snow, a climb, a row of hairpins). What it costs just now is what the five need
  // there: he is measured against that. (Against the reference alone the field ran away from him on snow, wherever the road was slow.)
  let sum=0,cars=0
  for(const t of s.traffic)if(!t.finished&&!t.wrecked&&!t.held&&!t.fluff&&abs(t.gap??9)<6){sum+=t.pace.share*t.dare/t.own;cars++}
  if(cars&&now>5)g.land+=(clamp(sum/cars,.7,2)-g.land)*(1-exp(-dt/1.5))
  const mine=g.me.share/g.land
  let block=null
  for(const t of s.traffic){const dz=t.d-s.d;if(dz>3&&dz<7+.6*s.vel&&abs(t.l-s.l)<2.3&&!t.finished&&(!block||t.d<block.d))block=t}
  g.stuck=block?g.stuck+dt:max(0,g.stuck-2*dt)
  // Right behind one of them his pace is theirs and says nothing about him: more than a tenth slower than he is on a free road they do not get for
  // that. (Somebody who followed politely made the field slower and slower, and it him, down to half speed.)
  // And as long as the race is a slow one for beginners, whoever can stay right behind them is better than that: it gets quicker until he has to drive for it.
  g.free=block?0:g.free+dt
  if(calm&&g.free>3)g.clear+=(clamp(g.short.share/g.land,.65,2.2)-g.clear)*(1-exp(-dt/6))
  if(calm){const m=clamp(mine,.65,block?max(.65,min(1.1*g.clear,g.stuck>1.5&&g.expect>1.2?.85*g.expect:9)):2.2);g.expect+=(m-g.expect)*(1-exp(-dt/(m<g.expect?mix(8,4,smooth(.96,.8,m/g.expect)*(1-white)):rule.sink)))}
  g.arc+=((s.wrecked?0:s.vel*s.vel*abs(curve(s.d)))-g.arc)*(1-exp(-dt/.45))
  g.hold=clamp(g.arc/(s.traffic[0]?gripFactor(s.traffic[0]):1),max(HOLD,g.hold-.02*dt),MOST)
  g.left=max(0,at(s.finishLine)-at(s.d))*g.expect
  const off=calm&&!block&&g.short.share>g.expect*g.land*(1.2+.1*(s.snow||0))
  if(off&&!g.off){g.slips++;g.chance=now+3.5}
  g.off=off
  if(s.wrecked&&!g.wreck)g.hits+=2
  // Whoever rams the others earns less. (contact.js keeps the last blow with every rival; the one without a number on the grid is the player)
  for(const t of s.traffic){const h=t.lastImpact;if(h&&h!==t.blow&&h.traffic&&h.otherGrid==null)g.hits+=h.deltaV>3?.6:.25;t.blow=h}
  g.wreck=s.wrecked
  // Does he brake at all? Somebody with his thumb on the key goes through whoever is in his lane: 1 as long as he has not touched the brake yet, and again
  // whenever he keeps his foot down all the time. (pilota.js: then they leave him his lane early.)
  if(s.brake>.12&&s.vel>9){g.wild=min(g.wild,.3);g.tame=now}
  else if(s.vel>12)g.wild=clamp(g.wild+dt*(s.throttle>.85?1:-1.4)/13,0,1)
  if(r.place!==g.place){if(r.place<g.place){g.won+=g.place-r.place;if(now>10&&g.answers-->0)g.next=min(g.next,now+1.5+2*g.rand())} // (whoever has just been passed comes back at once)
    else g.lost+=r.place-g.place;g.place=r.place;g.best=min(g.best,r.place)}
  // How well he is doing, from what everybody can see: his pace against what
  // was to be expected of him, blows, mistakes, bends taken cleanly, places.
  // (His time so far over the time of a clean run, measured just as his form is. Not against the five beside him: how much they differ from him is more a
  // matter of the road than of his driving, and then the road gives the win. What a wreck costs is counted once, as a blow. The .035: the form remembers his
  // better races, carriera.js.)
  if(s.wrecked)g.idle+=dt
  const so=clamp((now-g.idle)/max(1,at(s.d)-at(s.start)),.6,2.4),know=smooth(.08,.3,p),pace=know*(g.form/so-1),corners=s.brio?.count?.corner||0
  const merit=clamp(.5+clamp(pace*2.4,-.28,.28)+know*clamp((rule.usual-so)*2.2,-.16,.18)-.11*g.hits-min(.15,.03*g.slips*(60/max(45,g.par)))+min(.12,.018*corners)+clamp(.025*(g.won-g.lost),-.06,.1),0,1)
  g.merit+=(merit-g.merit)*(1-exp(-dt/2))
  const last=g.left<24||p>rule.act,need=mix(rule.need,rule.white,white),win=g.merit+g.luck>=need,climb=!last&&p>.12&&r.place>rule.sight
  g.tow=last&&win?1.5:1 // (brio.js: the hole in the air behind a car pulls him along harder)
  // Club, the last fifth, he has not run into anybody and has all but earned the win: then nobody attacks him any more, and whoever is less than a second in
  // front of him makes one small mistake. The place is still his to take.
  const kind=!r.difficulty&&last&&!win&&p>.8&&!g.hits&&g.merit+g.luck>need-.2
  const ahead=[],behind=[]
  for(const o of r.order)if(!o.player&&!o.out&&o.finishTime==null){const t=o.car;t.gap=gap(o);if(t.d>s.d)ahead.unshift(t);else behind.push(t)}
  // Where he shall end: first, or as far back as he has earned.
  // (never further back than the place up to which he is attacked: a lost race is one that was lost by a car's length, not one that was over long ago)
  g.due=win?1:min(rule.sight,2+floor((need-g.merit-g.luck)/.2))
  const enough=p>.12&&r.place>=(last?g.due:rule.sight+2) // (he has lost enough places: nobody attacks him any more)
  // One of those behind comes: at his time, or because the door stands open.
  let h=g.hunter
  if(h&&(h.finished||h.wrecked||now>g.until||h.gap<-4||last&&(win||kind)&&abs(h.d-s.d)>5)){ // (the last part belongs to whoever has earned it)
h.bold=0;g.hunter=h=null;g.next=now+rule.rest*(.7+.6*g.rand())*(.6+.4*white)+(win?1.5+1.5*white:0)}
  // Somebody else has got between them: then it is his turn.
  if(h&&h.d<s.d&&behind[0]&&behind[0]!==h&&!behind[0].wrecked){const b=behind[0];h.bold=0;b.bold=1;b.side=0;b.since=0;b.charge=max(b.charge,h.charge);g.hunter=h=b}
  if(h&&h.d>s.d){
    // Through. He stays in front for a while, then he can be had again.
    if(!h.since)h.since=now
    if(now-h.since>4.5+3*g.merit){h.bold=0;h.since=0;g.hunter=h=null;g.next=now+rule.rest*(.6+.6*g.rand())}
  }else if(h)h.since=0
  if(!h&&behind.length&&now>7&&!s.wrecked){
    const b=behind[0],open=now<(g.chance||0)&&b.gap>-2.2
    if((now>g.next&&b.gap>-2.6&&!(last&&(win||kind))&&!enough||open&&!enough&&!kind&&!(last&&win&&rule.sight<3))&&!b.wrecked){
      g.hunter=h=b;g.until=now+21-5*white;b.bold=1;b.since=0;b.side=0
      b.charge=max(b.charge,.75+.25*g.rand()) // (what he has saved for this)
    }
  }
  const press=(t,want,most=rule.grip*1.15)=>{
    // The further away, the more: nobody sees it from there.
    const far=smooth(2.2,4.5,abs(t.gap)),error=want-t.gap
    const push=clamp(error/6.5,-mix(most,.17,far),mix(most,.12,far))
    t.push+=(1+push-t.push)*(1-exp(-dt/.9))
    // What stays wrong for a long time is made good slowly.
    if(t.gap<0)t.trim*=exp(-dt/15) // (behind him they go by what he does himself, pilota.js)
    else t.trim=clamp(t.trim+clamp(error,-1.5,1.5)*dt*.006,-.2+.15*white,.14-.09*white)
  }
  ahead.forEach((t,k)=>{
    const keep=t===h
    let want
    if(last)want=k<g.due-1?(kind?.3:.55)+.7*k:-.25+.3*k
    else want=keep?.7:.05+.45*k
    // Nobody lifts for him right before his eyes. From here on it takes slipstream, boost, brakes, or a mistake of the other one.
    // (Three percent in the bends is nothing that anybody sees. Near the end, for whoever has earned it, it is more.)
    if(t.gap<.8&&!(last&&k<g.due-1))want=max(want,t.gap-(climb?.5:.2))
    t.spent=last&&win
    // Given is given: steadily slower through the bends until he is by, whatever the gap.
    if(t.spent){t.trim=max(-.3+.2*white,t.trim-dt*(.004+.006*smooth(.4,2,t.gap)));t.push+=(1-rule.last*(1+.7*(s.snow||0))-.05*smooth(1.2,3,t.gap)-.04*smooth(.8,.95,p)-t.push)*(1-exp(-dt/.8))}
    // (not earned: whoever is to end in front of him defends his place with all he has)
    else press(t,want,rule.grip*(last&&!win&&!kind&&k<g.due-1?mix(1.8,1.15,white):1.15))
    // The door he waits for: under pressure, near the end, if he has earned it.
    t.gift=last&&win||g.stuck>rule.wait
    // Still in front shortly before the end: one mistake that everybody sees.
    if(t.spent&&p>.83&&t.gap<1.4&&!t.big){t.big=1;t.fluff=null;t.due=true;t.gave=now+4}
    if(!keep&&(k===0&&t.gap<1.6||k===1&&last&&win&&t.gap<2.2)&&!t.fluff&&!t.due&&now>(t.gave||0)&&t.gift){t.due=true;t.gave=now+(last?4:7);if(!last)g.stuck=0}
    if(last&&win)t.charge=min(t.charge,.12) // (all spent)
    // (Pro and Expert, not earned: with him right behind they answer with the button, as he can)
    if(last&&!win&&k<g.due-1&&r.difficulty&&t.gap<.9){t.charge=max(t.charge,.2+.15*r.difficulty);t.revenge=max(t.revenge,t.time+.4)}
    if(kind&&!k&&!g.kind&&t.gap<1&&!t.fluff&&!t.big){g.kind=1;t.gift=t.due=true;t.gave=now+4;t.charge=min(t.charge,.12)}
  })
  behind.forEach((t,k)=>{
    const hunting=t===h,spare=last&&!win&&!kind&&k<g.due-r.place
    const want=hunting?.7:spare?.5:-.4-.6*k
    t.bold=hunting||spare?1:last&&(win||kind)?-1:0;t.urge=spare?1:0 // (not earned: now they mean it)
    if(spare)t.charge=max(t.charge,.3)
    press(t,want,hunting||spare?rule.grip*(win?1.2:1.7):rule.grip)
  })
  for(const t of s.traffic){
    if(t.finished)continue
    t.cling=g.hold;(t.tune??={}).grip=max(1,.98*g.hold/HOLD)
    follow(t.pace,at,t.d,dt,7);t.dare+=(t.base*t.push-t.dare)*(1-exp(-dt/7))
    // (On snow slower bends hardly cost any time, it is lost on the way out of them. Without a floor the whole field ends up crawling.)
    const base=clamp(t.own/g.expect*(1+t.trim),mix(rule.low,.88,white),mix(rule.high,1.06,white))
    t.base+=(base-t.base)*(1-exp(-dt/2.5))
    t.pull=(t.bold>0?1:clamp(t.might*(1+(t.spent&&t.gap>0?2.4:1.4)*(t.push-1)),.4,1))/t.power
  }
}
