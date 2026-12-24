// Moviola: the run once more, as a film. While the player drives, the pose of
// every car is written down sixty times a second; behind the finish page it
// plays back from the lights to the flag, from posts beside the road and in
// slow camera moves past the car. Nothing is simulated twice: the renderer
// gets a stand-in for the game's state that only knows where everybody was.
import {Quaternion,Vector3} from 'three'
import {PAVE,LENGTH,clamp,smooth,real,timeStr} from './route.js'
import {sees,stake,arrivo} from './appostamento.js'
import {stacco} from './stacco.js'

const {abs,cos,exp,max,min,sign,PI}=Math
const STEP=1/60,KEEP=80,ROOM=KEEP*60        // the last 80 s are kept
const pose=['d','l','vel','yaw','rearWheel','frontWheel','steer','pitch','roll','heave','sideVel','brakeLight','throttle','hand','frontSlip','rearSlip','locked','lamps','rpm','gear','driveLoad','brake','slip']
const halted=['vel','sideVel','brakeLight','throttle','rpm','gear','brake'].map(k=>pose.indexOf(k))
const WHEELS=pose.length,ON=WHEELS+4,SIZE=ON+1,CARS=6
const WAIT=3.4,SLOW=.42,DARK=.24,LIGHT=.34   // s: past the line in slow motion first; fade out, fade in
// Wheels count from 0 to a full turn and start over.
const round=(a,b,x)=>a+(b-a>PI?b-a-2*PI:b-a< -PI?b-a+2*PI:b-a)*x
// Behind the results the film runs in the gap between two dark blades (stile.css): in the middle and farther away.
const GAP=real?.02:.17,FAR=real?1.4:1
const past={azimuth:.5,pitch:.07,radius:7.3,height:.8,fov:41,turn:.085,climb:.006,dolly:.32}
// Slow moves past the car (orbit.js): from behind, back at the nose, beside
// it, from high up. They turn to the side of the road that has more room.
const moves=[
  {azimuth:.4,pitch:.085,radius:8.2,height:.95,fov:40,turn:-.05,climb:.006,dolly:.12},
  {azimuth:2.66,pitch:.05,radius:7.6,height:.74,fov:37,turn:.05,climb:.004,dolly:-.05},
  {azimuth:1.2,pitch:.06,radius:6.7,height:.66,fov:41,turn:-.075,climb:.002,dolly:.05},
  {azimuth:.17,pitch:.19,radius:14.5,height:1.6,fov:46,turn:-.012,climb:-.009,dolly:-.28}
]

const places=['','1st','2nd','3rd','4th','5th','6th']

export class Moviola{
  constructor(app){
    this.app=app;this.film=null;this.count=0;this.half=0;this.head=0
    this.cast=null;this.list=null;this.no=0;this.t=0;this.on=false;this.orbit=null;this.out={}
    this.first=0;this.told=-1;this.rest=0
  }
  get ready(){return this.count>240}
  clear(){this.stop();this.count=this.head=this.half=0;this.cast=this.list=null}

  // Called after every tick of the clock (120 a second); every other one is kept.
  tick(s){
    if(!real||s.pair||!(s.racing||s.competing)||s.countdown>1.1||this.half++&1)return
    if(!this.count){
      this.film??=new Float32Array(ROOM*CARS*SIZE)
      this.cars=[s,...s.traffic].slice(0,CARS);this.began=this.first=s.time;this.lead=s.countdown
    }
    const f=this.film
    for(let i=0;i<this.cars.length;i++){
      const a=this.cars[i],at=(this.head*CARS+i)*SIZE,w=(a.visualRide??a.ride)?.wheels
      for(let k=0;k<pose.length;k++)f[at+k]=a[pose[k]]||0
      f[at+11]=a.brakeLight??a.brake??0
      for(let k=0;k<4;k++)f[at+WHEELS+k]=w?.[k]?.travel||0
      f[at+ON]=a.active===false?0:1
    }
    // Off its wheels (ruzzola.js) the player's car has a place and a turn of its own.
    const v=s.volo,g=this.rolls??=new Float32Array(ROOM*8),r=this.head*8
    if(v?.o&&v.q){g[r]=1;g[r+1]=v.o.x;g[r+2]=v.o.y;g[r+3]=v.o.z;g[r+4]=v.q.x;g[r+5]=v.q.y;g[r+6]=v.q.z;g[r+7]=v.q.w}
    else g[r]=0
    // The tick that ends the race also stops the car on the line (drive.js).
    // On film it keeps the speed that it had.
    if(s.finished&&this.count){
      const at=this.head*CARS*SIZE,q=(this.head+ROOM-1)%ROOM*CARS*SIZE
      for(const k of halted)f[at+k]=f[q+k]
    }
    this.head=(this.head+1)%ROOM
    if(this.count<ROOM)this.count++
    else this.began+=STEP
  }
  get length(){return max(0,this.count-1)*STEP}
  // Pose of car i at second t of the film.
  at(t,i,out={}){
    const u=clamp(t/STEP,0,this.count-1),k=min(this.count-2,Math.floor(u)),x=u-k,f=this.film
    const first=(this.head-this.count+2*ROOM)%ROOM,a=((first+k)%ROOM*CARS+i)*SIZE,b=((first+k+1)%ROOM*CARS+i)*SIZE
    if(!i)out.volo=this.loose((first+k)%ROOM*8,(first+k+1)%ROOM*8,x)
    for(let n=0;n<pose.length;n++)out[pose[n]]=n>2&&n<6?round(f[a+n],f[b+n],x):f[a+n]+(f[b+n]-f[a+n])*x
    out.gear=Math.round(out.gear)
    out.on=f[a+ON]>0&&f[b+ON]>0
    if(out.ride)for(let n=0;n<4;n++)out.ride.wheels[n].travel=f[a+WHEELS+n]+(f[b+WHEELS+n]-f[a+WHEELS+n])*x
    return out
  }

  loose(a,b,x){
    const g=this.rolls,v=this.aloft??={o:new Vector3(),q:new Quaternion(),next:new Quaternion()}
    if(!g?.[a]||!g[b])return null
    v.o.set(g[a+1]+(g[b+1]-g[a+1])*x,g[a+2]+(g[b+2]-g[a+2])*x,g[a+3]+(g[b+3]-g[a+3])*x)
    v.q.set(g[a+4],g[a+5],g[a+6],g[a+7]).slerp(v.next.set(g[b+4],g[b+5],g[b+6],g[b+7]),x)
    return v
  }
  // The stand-ins. Paint, weather and road come from the originals behind them.
  dress(){
    this.cast=this.cars.map(a=>{
      const b=Object.create(a),r=a.visualRide??a.ride
      if(r){b.ride=Object.create(r);b.ride.wheels=r.wheels.map(w=>Object.create(w));b.visualRide=b.ride}
      b.lastImpact=null;b.incident=null;b.scrape=0;b.wrecked=false;b.finished=false;b.autopilot=false
      return b
    })
    const [s,...field]=this.cast
    s.traffic=field;s.nearby=[];s.film=true // contact-trails.js: no spray in front of the lens
    // What the engine note reads besides the film: nothing left over from the last metre.
    s.curb=s.abs=s.tcs=s.shift=s.shiftLength=s.heaveRate=s.rollRate=s.pitchRate=0;s.contact=null;s.normalG=1
    this.state=s
  }
  // Who is close to the player at second t: decides which way a move looks.
  company(t){
    const me=this.at(t,0,this.out).d,n={ahead:0,behind:0}
    for(let i=1;i<this.cars.length;i++){
      const p=this.at(t,i,this.out),z=p.d-me
      if(p.on&&z>2&&z<36)n.ahead++
      if(p.on&&z< -2&&z> -36)n.behind++
    }
    return n
  }
  // Cameras on posts: appostamento.js finds a stand with a clear view, a
  // millisecond per frame. Where there is none, the shot becomes a move.
  settle(q,budget=Infinity){
    const {tp,before}=q,t0=performance.now()
    q.search??=stake({at:(t,i,o)=>this.at(t,i,o),cars:this.cars.length,from:q.from,to:q.to,t:tp,before})
    let r=null
    for(;;){
      const x=q.search.next()
      if(x.done){r=x.value;break}
      if(performance.now()-t0>budget)return
    }
    q.search=null;q.seek=false
    if(r&&r.share>.5)q.post=r
    else{q.tp=null;if(!this.ditch(q))Object.assign(q,this.pick(0,q.from,q.to-q.from))}
  }
  // In the brush, or rolling down the bank: a move would put its lens among the
  // trunks or into the slope. From over the asphalt, at the edge on that side,
  // one looks down at the car; of eight places the one that sees it longest.
  ditch(q){
    let n=0,out=0,far=0,when=q.from
    for(let t=q.from;t<q.to;t+=.1,n++){
      const p=this.at(t,0,this.out),l=abs(p.l)
      if(l>PAVE+1.4||p.volo){out++;if(l>=far){far=l;when=t}}
    }
    if(out<n*.3)return false
    const p=this.at(when,0,this.out),here=p.d,l=(sign(p.l)||1)*1.7
    let best=null
    for(const along of [-8,8,-13,13])for(const y of [2.2,3.3]){
      const d=clamp(here+along,20,LENGTH-20)
      let seen=0,k=0
      for(let t=q.from+.2;t<q.to;t+=.4,k++)if(sees(d,l,y,this.at(t,0,this.out)))seen++
      const score=seen/k-.02*y-.004*abs(along)
      if(!best||score>best.score)best={d,l,y,share:seen/k,score}
    }
    q.post=best
    return true
  }
  // The lens of a move stays inside the edge line (orbit.js). With the car on
  // the wrong side of the road it would end up on its roof, looking down: so
  // the side with more room decides, and a move that finds none is not taken.
  room(m,flip,from,span){
    let least=m.radius
    for(let u=0;u<=span;u+=.25){
      const x=Math.sin(flip*(m.azimuth+m.turn*u))
      least=min(least,max(.2,PAVE-.75+this.at(from+u,0,this.out).l*sign(x))/max(.001,abs(x)))
    }
    return least/m.radius
  }
  // Share of a move in which a rival stands between the lens and the player: one
  // that ran beside him filled half the picture with its bonnet. The lens lies
  // where orbit.js puts it; looked along is the line to just short of his car.
  hidden(m,flip,from,span){
    let n=0,bad=0
    for(let u=0;u<=span;u+=.2,n++){
      const me=this.at(from+u,0,this.out),d=me.d,l=me.l,a=flip*(m.azimuth+m.turn*u),x=Math.sin(a),pitch=m.pitch+m.climb*u,far=m.radius+m.dolly*u
      const r=min(far*cos(pitch),max(.182,PAVE-.75+l*sign(x))/max(.001,abs(x))),top=.61+max(far*Math.sin(pitch),Math.sqrt(max(0,14.44-r*r)))
      let hit=false
      for(let i=1;i<this.cars.length&&!hit;i++){
        const p=this.at(from+u,i,this.out),z=p.d-d,w=p.l-l
        if(p.on&&abs(z)<18)for(let k=0;k<1&&!hit;k+=.125){
          const q=1-k*(1-2.3/max(3,r))
          hit=abs(z+r*cos(a)*q)<2.6&&abs(w+r*x*q)<1.2&&top*q+m.height*(1-q)<1.45
        }
      }
      if(hit)bad++
    }
    return bad/n
  }
  pick(first,from,span){
    let best=null
    for(const i of [first,0,1,3,2])for(const flip of [1,-1]){
      const room=this.room(moves[i],flip,from,span)+(i===first?.12:0)-1.5*this.hidden(moves[i],flip,from,span)
      if(!best||room>best.room+.001)best={room,move:moves[i],flip}
      if(i===first&&flip===-1&&best.room>.9)return best
    }
    return best
  }
  // Seconds in the woods or rolling down a bank show trunks and no car. The
  // film stays for the moment itself and comes back when he is on the road again.
  gaps(end){
    const list=[]
    let from=-1
    for(let t=0;t<end;t+=.1){
      const p=this.at(t,0,this.out),off=abs(p.l)>PAVE+1.4||!!p.volo
      if(off){if(from<0)from=t}
      else if(from>=0){if(t-from>2.4)list.push([from+1.3,t+.1]);from=-1}
    }
    if(from>=0&&end-from>2.4)list.push([from+1.3,end])
    return list
  }
  // The cut: the start from the roadside, moves and posts in turn, the flag.
  cut(){
    const end=this.length,list=[],full=this.count<ROOM&&this.at(0,0,this.out).vel<2
    let t=0,k=0
    if(full&&end>16){
      // From just ahead of the front row: the whole field comes past.
      const front=max(...this.cars.map((_,i)=>this.at(0,i,this.out).d)),to=this.cars.length>1?5.4:4.2
      list.push({from:0,to,tp:3.2,still:true,seek:true,before:front+9-this.at(3.2,0,this.out).d});t=to
    }
    const flag=max(0,end-3.6),gaps=this.gaps(flag)
    while(flag-t>2.5){
      const gap=gaps.find(g=>g[1]>t+.05)
      if(gap&&gap[0]-t<1.2){t=min(flag,gap[1]);continue}
      const rest=(gap?gap[0]:flag)-t,span=rest<8?rest:k%2?5.4:4.8
      if(k%2)list.push({from:t,to:t+span,tp:t+span*.6,seek:true,before:0})
      else{
        const n=this.company(t+span/2),look=n.behind>n.ahead?1:n.ahead?k%4?3:0:k%4?2:0
        const q={from:t,to:t+span}
        if(!this.ditch(q))Object.assign(q,this.pick(look,t,span))
        list.push(q)
      }
      t+=span;k++
    }
    list.push({from:t,to:end,tp:end-.1,seek:true,before:7})
    return list
  }

  // Is the film running? Behind the finish page after a moment, or on its own.
  run(now){
    if(this.close)return true
    const page=this.app.menu.page,full=page==='replay'
    if(!full&&page!=='finish'||!this.ready||!full&&this.app.reducedMotion?.matches){if(this.on)this.stop();return false}
    if(!this.on)this.start(full?0:WAIT)
    return true
  }
  start(rest=0){
    this.dress();this.list??=this.cut()
    this.on=true;this.no=0;this.t=0;this.rest=rest
    this.app.game.force=true
    if(rest)this.coast(0)
    else this.frame()
  }
  // Nobody stops dead on the line: from the last pose that was written down
  // everybody rolls on in slow motion while the results come in.
  coast(x){
    const u=x*SLOW,end=this.length,far=2.6*(1-exp(-u/2.6)),calm=exp(-u/.5)
    for(let i=0;i<this.cast.length;i++){
      const l=this.at(end-.05,i,this.out).l,p=this.at(end,i,this.cast[i]),turn=p.vel/.34*far
      p.l=clamp(p.l+(p.l-l)/.05*.35*(1-exp(-u/.35)),min(p.l,1-PAVE),max(p.l,PAVE-1))
      p.d=min(LENGTH-6,p.d+p.vel*far);p.vel*=exp(-u/2.6)
      p.rearWheel+=turn;p.frontWheel+=turn
      p.rpm*=.5+.5*exp(-u/1.8)
      for(const k of ['yaw','steer','sideVel','frontSlip','rearSlip','throttle','pitch','roll','driveLoad','brake','slip'])p[k]*=calm
      p.hand=p.locked=p.brakeLight=0
    }
    this.cue(this.began+end+u)
    this.orbit={azimuth:(this.state.l<0?-1:1)*(past.azimuth+past.turn*x),pitch:past.pitch+past.climb*x,radius:(past.radius+past.dolly*x)*FAR,height:past.height,fov:past.fov,shift:GAP,film:true}
  }
  // ---- the photo finish (taglio.js, foto) ----
  // The last moment before the line once more, from a post behind it: the cars come at the lens, slower and slower, and stand as the player crosses it.
  arrive(rival,seconds=.62){
    this.dress()
    const n=this.cars.indexOf(rival),end=this.length,me=this.at(end,0,{}),him=n>0?this.at(end,n,{}):me
    this.close={...arrivo(me,him),t:max(0,end-seconds),n}
    this.on=true;this.app.game.force=true
    this.near(0)
  }
  get stands(){return !!this.close&&this.close.t>=this.length-1e-4}
  near(seconds){
    const c=this.close,end=this.length
    c.t=min(end,c.t+min(.05,seconds)*(.2+1.15*(end-c.t)))
    for(let i=0;i<this.cast.length;i++)this.at(c.t,i,this.cast[i])
    this.cue(this.began+c.t)
    this.orbit={post:c.post,aim:c.aim,wide:c.wide,shift:0,fov:40,radius:6,pitch:.1,azimuth:0,film:true}
    this.sound()
  }
  stop(){
    this.close=null
    if(!this.on)return
    this.on=false;this.rest=0;this.ear=0
    this.app.audio?.film?.(null,this.app.menu.page)
    this.shade(0)
    this.app.game.force=true;this.app.dirty=true
  }
  // Next camera (key C): on to where the next shot begins.
  skip(){if(this.on&&!this.rest)this.t=max(this.t,this.list[this.no].to-DARK)}
  shade(x){
    this.dark=max(0,x)
    const st=this.app.menu.root.style
    if(x>0)st.setProperty('--curtain',(.5-.5*cos(PI*min(1,x))).toFixed(3))
    else st.removeProperty('--curtain')
  }
  step(seconds){
    if(this.close)return this.near(seconds)
    const next=this.list.find(q=>q.seek)
    if(next)this.settle(next,1.2)
    // The film advances .05 s per picture at most, so that nothing jumps. In the dark of a cut nobody sees a jump, and a machine with few pictures
    // a second would stay black for as long as twelve of them take: there it follows the clock.
    const most=this.dark>.45?.3:.05
    if(this.rest){
      this.rest-=min(most,seconds)
      if(this.app.menu.page==='replay')this.rest=min(this.rest,DARK) // C: straight to the film
      if(this.rest>0){this.shade(1-this.rest/DARK);this.coast(WAIT-this.rest);this.sound();return}
      this.rest=0;seconds=0;this.app.game.force=true
    }
    const shot=this.list[this.no]
    // The moment a car passes a post runs at less than half speed.
    const rate=shot.tp==null||shot.still?1:1-.6*(1-smooth(.3,1.05,abs(this.t-shot.tp)))
    this.t+=min(most,seconds)*rate
    if(this.t>=shot.to-1e-4){
      this.no=(this.no+1)%this.list.length
      this.t=this.no?max(this.t,this.list[this.no].from):0
      this.app.game.force=true
    }
    const now=this.list[this.no],into=(this.t-now.from)/(now.tp==null||now.still?1:.7),left=now.to-this.t
    this.shade(max(1-into/LIGHT,1-left/DARK,0))
    this.frame()
    this.sound()
  }
  // Every camera is marked as film (renderer.js): averaged over time, with an open
  // shutter. So each cut has to set game.force, or the old picture shines through.
  frame(){
    const s=this.state,shot=this.list[this.no],t=this.t,wide=this.app.menu.page==='replay'
    if(shot.seek)this.settle(shot)
    for(let i=0;i<this.cast.length;i++)this.at(t,i,this.cast[i])
    this.cue(this.began+t)
    if(wide)this.caption(t)
    const shift=wide?0:GAP
    if(shot.post)this.orbit={post:shot.post,shift,fov:40,radius:6,pitch:.1,azimuth:0,film:true}
    else{
      const m=shot.move,u=t-shot.from
      this.orbit={azimuth:shot.flip*(m.azimuth+m.turn*u),pitch:m.pitch+m.climb*u,radius:(m.radius+m.dolly*u)*(wide?1:FAR),height:m.height,fov:m.fov,shift,film:true}
    }
  }
  // The engine from where the lens stands: fainter with distance, higher while
  // the car comes and lower once it is past. Behind the results it stays back.
  sound(){
    const {game,audio,menu}=this.app,s=this.state,eye=game.camera?.position,at=game.car?.position
    if(!audio?.film||!eye||!at)return
    const far=eye.distanceTo(at),post=!!this.orbit.post,dt=s.time-(this.heard??s.time)
    const speed=post&&this.ear&&dt>.002&&dt<.1?clamp((far-this.ear)/dt,-70,70):0
    this.away=(this.away||0)+(speed-(this.away||0))*.35
    this.ear=far;this.heard=s.time
    s.rpm*=343/(343+(post?this.away:0))
    audio.film(s,(post?1/(1+(max(0,far-5)/14)**1.25):.72)*(menu.page==='replay'?1:.38))
  }
  // Who is in the picture, and in which place the player lies.
  cue(time){
    const s=this.state
    s.time=time;s.nearby.length=0;this.place=1
    for(const b of s.traffic){
      b.time=time;b.active=b.on
      if(b.on&&abs(b.d-s.d)<=462)s.nearby.push(b)
      if(b.d>s.d||!b.on)this.place++
    }
    s.nearby.sort((a,b)=>abs(a.d-s.d)-abs(b.d-s.d))
  }
  // Place, speed and clock under the film, five times a second.
  caption(t){
    const el=document.getElementById('reelNow')
    if(!el||el.textContent&&t>=this.told&&t-this.told<.2)return
    this.told=t
    const us=this.app.prefs.imperial,clock=min(this.app.state.runTime,max(0,this.began-this.first+t-this.lead))
    el.textContent=(this.cast.length>1?places[this.place]+' of '+this.cast.length+stacco:'')+Math.round(abs(this.state.vel)*3.6*(us?.621371:1))+(us?' mph':' km/h')+stacco+timeStr(clock)
  }
}
