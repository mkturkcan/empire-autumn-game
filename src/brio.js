// Brio: what good driving is worth. Close passes, slipstream, slides, clean
// bends, crests and overtaking give points. Points that follow each other
// within a few seconds form a combo with a growing multiplier; it is banked
// when things calm down and lost in a crash. Everything also charges the
// over-boost, the one button that makes the car faster than it is.
//
// The object is state.brio itself: MENU reads the public fields every frame,
// events go out through state.event ('style','bank','spill','place').
// Nothing here allocates while nothing happens.
import {PAVE,SPAN,clamp,curve,smooth} from './route.js'
import {corners} from './notes.js'
import {presa} from './gomme.js'

const {abs,atan2,max,min,round,PI}=Math
const HOLD=4.2 // s without anything new until the combo is safe
const BURN=.27 // charge per second, a full one lasts 3.7 s
const FIRE=.12 // below this the button does nothing
const CHARGE=1/1050 // charge per point
const speedsKmh=[150,200,250],speedsMph=[100,125,150]

// The things beside the road carry Italian names (forme.js), the display speaks English.
const fallen={zucca:'Pumpkin smashed',cassetta:'Mailbox down',cartello:'Sign down',paletto:'Marker down',bidone:'Trash can down',idrante:'Hydrant down',balla:'Hay bale hit',covone:'Corn stalks down',
  recinto:'Through the fence',siepe:'Through the hedge',mucchio:'Leaf pile',vaso:'Flower pot smashed',lampione:'Lamp post down',palo:'Pole down',serbatoio:'Tank down',sasso:'Stone moved',rock:'Stone moved',finestra:'Window broken',
  porta:'Door broken',lamiera:'Sheet metal bent',tree:'Sapling down',legno:'Wood splintered',mobile:'Wood splintered'}

let bends=null
export class Brio{
  constructor(s){
    this.s=s
    this.imperial=true
    bends??=corners()
    this.reset()
  }
  // A new run: free drive, race, trial and the contests all begin here.
  reset(){
    const s=this.s
    this.total=this.chain=this.run=this.left=0
    this.times=1
    this.boost=s.racing||s.competing?.34:.25
    this.boosting=this.ready=false
    this.draft=this.angle=0
    this.target=s.sfida?.targets??null
    this.hits=0 // contacts that somebody would call one
    this.count={near:0,draft:0,drift:0,corner:0,air:0,pass:0,launch:0,speed:0}
    this.best=0 // longest combo in points
    this.slides=0 // m travelled sideways
    this.spills=0
    this.peakAngle=this.calm=this.tow=this.towed=this.sling=0
    this.off=0
    this.duel=0 // s side by side with a rival
    this.tidy=0 // m without a touch and with the wheels on the road
    this.flying=false
    this.light=0
    this.quiet=0
    this.next=-1
    this.bend=null
    this.use=0
    this.clean=true
    this.mark=0
    this.place=0;this.nextPlace=0;this.placeAt=0
    this.press=-1
    this.free=0 // s of over-boost given away by a perfect start
    this.guilty=-9 // until when a parked car that was hit keeps everything from paying
    this.tap=0 // from when the next touch of the rail in a slide counts
    for(const t of s.nearby||[])t.brioZ=undefined
  }
  // On the grid: when the throttle goes down decides about the start.
  grid(input){
    const s=this.s,on=input.throttle>.4
    if(on&&!(this.press>=0))this.press=s.countdown/(s.beat||1)
    if(!on)this.press=-1
  }
  go(){
    const lead=this.press
    this.press=-1
    if(this.s.race)this.place=this.nextPlace=this.s.race.place // places are won from the grid on
    if(lead<0||lead>1)return
    if(lead<=.42){this.free=1.25;this.style('launch','Perfect start',140,true)}
    else{this.free=.5;this.style('launch','Good start',60)}
  }
  style(kind,label,points,big=false,extra){
    const s=this.s,only=s.sfida?.counts
    if(only&&!only.includes(kind))return
    points=round(points)
    // The multiplier grows with every deed, not with every second of one.
    if(this.chain>0&&this.times<8)this.times++
    this.chain+=points
    this.left=1
    this.count[kind]=(this.count[kind]||0)+1
    this.boost=min(1,this.boost+points*CHARGE)
    s.event('style',{kind,label,points,times:this.times,big,...extra})
  }
  bank(){
    if(this.chain>0){
      const points=round(this.chain*this.times)
      this.total+=points
      this.best=max(this.best,points)
      this.s.event('bank',{points,times:this.times,total:this.total})
    }
    this.chain=0;this.times=1;this.left=0
  }
  spill(why){
    const points=round((this.chain+this.run)*this.times)
    this.chain=this.run=this.left=0;this.times=1
    this.peakAngle=this.calm=0
    this.boost=max(0,this.boost-.07)
    if(points>0){this.spills++;this.s.event('spill',{points,why})}
  }
  // What stands beside the road and gives way (colpo.js, ruzzola.js). None of
  // it costs the combo: the big hit behind it does that by itself.
  smash(x){
    if(this.quiet<=0&&this.s.time>=this.guilty)this.style('smash',fallen[x.kind]??'Something broke',min(120,22+(x.mass||0)*.5+(x.speed||0)*1.4))
    this.quiet=.12
  }
  tumble(x){
    const turns=round(x.turns||0)
    if(this.s.wrecked||this.s.time<this.guilty)return
    if(turns>=1)this.style('air',turns>1?turns+' rolls and driving on':'Rolled and driving on',200+100*min(4,turns),true)
    else if((x.air||0)>.5)this.style('air','Airborne, '+x.air.toFixed(1)+' s',60+80*min(2,x.air),x.air>1)
  }
  // Every contact of the car (Drive.notifyContact). A light touch is racing.
  contact(data){
    this.clean=false
    if(data.deltaV>=.4)this.tidy=0
    if(data.critical||data.deltaV>=.5)this.hits++
    // Somebody's car at the roadside: nothing that comes of it pays, neither the
    // hydrant it takes along nor the roll, and it costs the combo at once.
    const s=this.s,parked=data.solid?.kind==='parked'&&data.deltaV>=.5
    if(parked){
      if(s.time>=this.guilty&&this.chain+this.run<=0)s.event('news',{text:'That car was parked',tone:'bad'})
      this.guilty=s.time+7
    }
    if(data.critical||parked||data.deltaV>=(data.scrape?1.8:1.2))this.spill(parked?'Parked car':'Contact')
    // The tail brushes the rail in a slide: a mistake for everybody else, for drifters the finish.
    else if(data.scrape&&!data.other&&!data.soft&&this.angle>11&&s.time>=this.tap){this.tap=s.time+3;this.style('drift','Wall tap',70,true)}
  }
  finish(){
    if(this.run>30)this.slide()
    this.bank()
    this.boosting=false
  }
  slide(){
    const points=this.run,angle=round(this.peakAngle)
    this.run=0;this.peakAngle=this.calm=0
    // Came to rest across the road, or is just leaving it that way: the quarter turn with the hand brake (telaio.js).
    const T=this.s.telaio,turn=!!T&&abs(T.across)>.5&&abs(this.s.yaw)>.9
    if(turn)this.style('drift','Handbrake turn',points+80,true,{angle:round(abs(this.s.yaw)*180/PI),turn})
    else if(points>=30)this.style('drift','Drift '+angle+'°',points,points>320,{angle})
  }
  // Once per tick, before the car moves.
  tick(input,dt){
    const s=this.s,u=max(0,s.vel),alive=!s.wrecked&&!s.finished&&!s.autopilot
    this.power(input,dt,alive)
    this.others(dt,alive,u)
    if(!alive){
      this.angle=0
      // The autopilot earns nothing, but what was open when it took over (or fell over at the roadside since) is banked like any other combo.
      if(s.autopilot&&!s.wrecked&&!s.finished){this.run=0;if(this.chain>0&&(this.left-=dt/HOLD)<=0)this.bank()}
      return
    }
    this.sliding(dt,u)
    this.road(dt,u)
    // Speeds worth a word, each once per run.
    const speeds=this.imperial?speedsMph:speedsKmh,now=u*(this.imperial?2.23694:3.6)
    if(this.mark<speeds.length&&now>=speeds[this.mark]){
      const v=speeds[this.mark++]
      if(s.time>3)this.style('speed',v+(this.imperial?' mph':' km/h'),40+20*this.mark)
    }
    if(this.chain>0){
      // A slide or a tow in progress keeps the combo open.
      if(!(this.run>0&&this.angle>8)&&s.draft<.5)this.left-=dt/HOLD
      if(this.left<=0)this.bank()
    }
  }
  power(input,dt,alive){
    const s=this.s,wants=alive&&input.boost>.5&&s.throttle>.25&&s.hand<.5&&s.gear>0&&s.vel>2
    const burning=wants&&this.boost>(this.boosting?0:FIRE)
    if(burning!==this.boosting){this.boosting=burning;s.event('boost',burning)}
    if(burning)this.boost=max(0,this.boost-BURN*dt)
    // A trickle for everybody, so the button is never dead for long.
    else if(alive&&s.vel>14&&this.boost<.4)this.boost+=.011*dt
    this.free=max(0,this.free-dt)
    this.ready=this.boost>=FIRE
    const want=burning||this.free>0&&s.throttle>.5?1:0
    s.over+=(want-s.over)*(1-Math.exp(-dt*(want?8:4.5)))
    if(s.over<.001)s.over=0
  }
  // Slipstream, close passes, places.
  others(dt,alive,u){
    const s=this.s
    let hole=0,beside=false
    // Lanes are closer together on the narrow roads.
    const near=min(2.95,3.77*SPAN-.5)
    for(const t of s.nearby){
      const dz=t.d-s.d
      if(abs(dz)>70)break
      const sign=t.sign||1,v=sign*(t.speed||0),side=abs(t.l-s.l),was=t.brioZ
      t.brioZ=dz
      if(!alive||t.finished||t.remote)continue
      if(sign>0&&dz>3.4&&dz<48&&side<1.9&&v>13&&!t.wrecked)
        hole=max(hole,smooth(48,11,dz)*smooth(1.9,.8,side)*smooth(18,31,u))
      if(s.competing&&abs(dz)<4.6&&side<4.1&&v>12&&u>12&&!t.wrecked)beside=true
      if(was>0&&dz<=0&&was<9&&dz>-9&&s.time>1.5&&!t.wrecked){
        const closing=u-v,limit=s.competing?2.55:near
        if(side<limit&&side>1.6&&closing>(s.competing?2.5:7)&&this.quiet<=0){
          const thin=smooth(limit,1.98,side),gap=max(0,side-1.9)
          this.quiet=.12
          this.style('near',sign<0?'Close call':'Near miss',50+80*thin+(sign<0?45:0)+min(40,closing),thin>.75,{gap,side:t.l>s.l?1:-1})
        }
      }
    }
    this.quiet-=dt
    // Neither of the two gives way: worth something every few seconds.
    if(beside)this.duel+=dt
    else this.duel=min(0,this.duel+dt)
    if(this.duel>1.5){this.duel=-3.2;this.style('duel','Wheel to wheel',55)}
    hole*=s.race?.regia?.tow||1 // (the last part of a race that he has earned: duello.js)
    s.draft+=(hole-s.draft)*(1-Math.exp(-dt*(hole>s.draft?1.5:2.4)))
    if(s.draft<.002)s.draft=0
    this.draft=s.draft
    if(s.draft>(s.difficulty?.5:.36)&&alive){
      this.tow+=dt;this.sling=2.8
      if(this.tow>.8){this.tow-=2.2;this.style('draft','Slipstream',this.towed++?25:45)}
    }else{
      this.tow=0;this.sling-=dt
      if(s.draft<.1)this.towed=0
    }
    const r=s.race
    if(r&&alive&&s.started){
      // A place counts once it is held for a moment, side by side it flickers.
      if(r.place!==this.nextPlace){this.nextPlace=r.place;this.placeAt=s.runTime}
      else if(r.place!==this.place&&s.runTime>1.3&&s.runTime-this.placeAt>.45){
        const from=this.place,to=r.place
        this.place=to
        if(from&&(to<from||s.runTime>3.5)){ // (off the grid only what was won)
          const rival=r.order[to<from?to:to-2]
          s.event('place',{from,to,name:rival?.name??''})
          if(to<from)this.style('pass',(this.sling>0?'Slingshot past ':'Passed ')+surname(rival?.name),(this.sling>0?190:130)*min(2,from-to),this.sling>0)
        }
      }
    }
  }
  sliding(dt,u){
    const s=this.s
    const angle=s.drift>.4&&u>5.5?abs(atan2(s.sideVel,max(2,u)))*180/PI:0
    this.angle+=(angle-this.angle)*min(1,dt*14)
    if(angle>9){
      this.calm=0
      this.run+=min(38,angle)*min(34,u)*.2*dt
      this.slides+=u*dt
      this.peakAngle=max(this.peakAngle,min(60,angle))
      if(this.chain>0)this.left=1
    }else if(this.run>0){
      this.calm+=dt
      if(this.calm>.4)this.slide()
    }
  }
  road(dt,u){
    const s=this.s,w=s.ride.wheels
    // All four wheels beside the asphalt: the combo is gone.
    const out=min(abs(w[0].l),abs(w[1].l),abs(w[2].l),abs(w[3].l))>PAVE+.15
    this.off=out?this.off+dt:0
    // A long way without a mistake, for whoever takes it easy.
    this.tidy=out?0:this.tidy+u*dt
    const leg=this.imperial?804.7:1000
    if(this.tidy>leg){this.tidy-=leg;this.style('clean',this.imperial?'Clean half mile':'Clean kilometer',40)}
    if(this.off>.3){this.clean=false;if(this.off<.3+dt*1.5)this.spill('Off the road')}
    // Light over a crest: the suspension reaches up, the stomach too.
    this.light-=dt
    if(s.normalG<.8&&u>31&&this.light<=0){this.light=4;this.flying=true;this.style('air','Light over the crest',70)}
    // .. and down again: once per crest, heard and felt.
    if(this.flying&&(s.normalG>1.09||this.light<2)){this.flying=false;if(s.normalG>1.05)s.event('atterra',{g:s.normalG-1})}
    const k=curve(s.d)
    const limit=s.fisica?.87*presa(s):s.car.grip*(1.27-.22*s.wetness)*9.81*(1-.4*(s.snow||0))
    if(this.bend){
      const c=this.bend
      this.use=max(this.use,u*u*abs(k)/limit)
      if(s.drift>.5||max(w[0].shoulder,w[1].shoulder)>.95)this.clean=false
      if(s.d>c.end+3){
        this.bend=null
        // (on Club a tidy bend already counts for somebody who takes it with care, for a newcomer any bend that he gets round without a touch)
        if(this.clean&&this.use>(s.difficulty?.6:.42-.24*smooth(1.1,1.5,s.form??1.1))&&this.use<2&&c.turn>24){
          const full=this.use>.84
          this.style('corner',full?(c.hairpin?'Hairpin on the limit':'On the limit'):c.hairpin?'Clean hairpin':'Clean corner',45+60*smooth(.6,1,this.use)+(6-c.grade)*8,full)
        }
      }else if(s.d<c.start-20)this.bend=null
    }else{
      const i=this.find(s.d)
      if(i!==this.next){
        this.next=i
        const c=bends[i]
        if(c&&s.d>=c.start&&s.d<c.start+12){this.bend=c;this.use=0;this.clean=true}
      }
    }
  }
  // Index of the last bend that has begun.
  find(d){
    let i=this.next
    if(i<0||!bends[i]||bends[i].start>d)i=-1
    while(i+1<bends.length&&bends[i+1].start<=d)i++
    return i
  }
}
export const surname=name=>name?name.replace(/^.*\s/,''):'him'
