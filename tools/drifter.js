// A driver who slides on purpose, for the film and for checks: he comes in on the outside, throws the tail out with a flick and
// the handbrake, holds 20 to 35 degrees through the bend on power, with opposite lock, and drives on straight at the end of it.
// Same signature as tools/racer.js, one call per physics step (1/120 s), in the page (app.robot) and in node:
//   const d=drifter({from:5886,to:5988});app.robot=s=>d.controls(s,1/120)
// Without from and to he slides through every bend that is worth it. side: +1 right, -1 left, else the road says it.
// angle: degrees he wants; pace: 1 = the speed the bend is made for. d.angle, d.phase and d.held tell how it goes.
import {curve,clamp,smooth,SPAN,PAVE,LENGTH,real} from '../src/route.js'
import {racer} from './racer.js'
import {presa} from '../src/gomme.js'
import {setup} from '../src/chassis.js'

const {abs,sqrt,min,max,sign,atan2,PI}=Math

// Bends with room for a slide: where they begin and end, which way, how tight on average.
export function slides({least=.5,widest=125}={}){
  const out=[]
  for(let d=120;d<LENGTH-160;){
    const k=curve(d)
    if(abs(k)<=.006){d+=2;continue}
    const a=d;let sum=0
    while(d<LENGTH-150&&abs(curve(d))>.0045&&sign(curve(d))===sign(k)){sum+=curve(d)*2;d+=2}
    const radius=(d-a)/abs(sum)
    if(abs(sum)>least&&d-a>34&&radius<widest)out.push({from:a,to:d,side:sign(k),radius,turn:abs(sum)})
  }
  return out
}
function between(from,to,side){
  let sum=0,all=0,n=0
  for(let d=from;d<to;d+=2){const k=curve(d);sum+=k*2;all+=abs(k);n++}
  side=side||sign(sum)||1
  return {from,to,side,radius:clamp((to-from)/max(.05,sum*side),18,160),turn:abs(sum)}
}

export function drifter({from,to,side,angle=27,pace=1,top=40}={}){
  const list=from==null?slides():[between(from,to??from+90,side)]
  const straight=racer({lane:1.1*SPAN,top,...(real?{grip:8.6}:{})})
  const me={phase:'drive',angle:0,held:0,bend:null,turn:0,age:0}
  // How fast into the bend: what the tyres hold in it, sliding, for the weather.
  const speedFor=(s,b)=>min(top,sqrt(b.radius*(s.fisica?presa(s)*.65:9.1*(s.snow?.5:1-.2*(s.wetness||0))))*pace)
  me.controls=(s,dt=1/120)=>{
    // (he finishes one bend before he looks at the next)
    const v=max(0,s.vel),b=me.phase==='drive'?list.find(b=>b.from>s.d-6&&b.to>s.d+2):me.bend
    const deg=b?-atan2(s.sideVel,max(2.4,v))*b.side*180/PI:0
    me.angle=deg;me.bend=b||null;me.age+=dt
    if(deg>15)me.held+=dt
    if(!b||s.wrecked){me.phase='drive';return straight.controls(s,dt)}
    const fast=speedFor(s,b),far=b.from-s.d,at=(s.d-b.from)/(b.to-b.from)
    if(me.phase==='drive'){
      // Towards the bend: on the outside, at the right speed.
      const c=straight.controls(s,dt),close=smooth(110,45,far)
      if(far<v*.42+3&&v>9){me.phase='flick';me.age=0}
      else{
        if(far<140){
          const outside=-b.side*(PAVE-(s.fisica?2.1:1.65)),e=outside*close+1.1*SPAN*(1-close)-s.l,course=s.yaw+atan2(s.sideVel,max(3,v))
          c.turn=clamp((clamp(e*.05,-.12,.12)-course)*5+curve(s.d+v*.12)*9,-1,1)
          const goal=sqrt(fast*fast+2*6.5*max(0,far-v*.42-4))
          c.brake=v>goal+.6?clamp((v-goal)*.35,.1,1):0;c.throttle=v>goal?0:1
        }
        return {hand:0,...c}
      }
    }
    // Line: from the outside to the inside third of the way in, out again at the end. e: metres he is too wide.
    const room=PAVE-1.75,line=b.side*(at<.55?-room+(room*1.25)*smooth(-.15,.55,at):room*.25-room*1.05*smooth(.55,1.1,at))
    const e=(line-s.l-s.lat*.42)*b.side
    if(me.phase==='flick'){
      if(deg>angle*.62||me.age>.75){me.phase='hold';me.age=0}
      me.turn=b.side
      return {throttle:me.age<.1?0:.35,brake:0,turn:b.side,hand:me.age>.04?1:0}
    }
    // Power holds the slide, the wheel sets its angle: more of it when he is too wide, less when he is too tight.
    // (a slide that has become slow turns tighter than the bend: close it a little before the inner edge)
    const tight=max(0,s.l*b.side+s.lat*b.side*.4-(PAVE-1.5))
    const want=(angle+clamp(e*6,-4,7)-min(20,tight*24))*(1-smooth(.86,1.02,at+v*.3/(b.to-b.from))),gas=clamp(.94+(fast-v)*.14-max(0,e-.6)*.24,.3,1)
    const wide=s.fisica?setup[s.carId].lock-.05:.54 // (what the key asks for at most, chassis.js)
    const lean=clamp(((want/57.3)/(.62+.38*gas)-.2)/(wide-.2)+(want-deg)*(s.fisica?.02:.1),-1,1)
    me.turn+=(lean*b.side-me.turn)*min(1,dt*14)
    if(at>.9&&deg<7||s.d>b.to+24||me.age>.6&&deg<3&&at>.5||v<5){me.phase='drive';me.turn=0}
    // The tail comes back before the bend is over: once more on the handbrake.
    const again=me.phase==='hold'&&at<.6&&deg<angle*.4&&me.age>.35&&v>9
    return {throttle:again?.3:gas,brake:0,turn:again?b.side:me.turn,hand:again?1:0,fine:true}
  }
  return me
}
