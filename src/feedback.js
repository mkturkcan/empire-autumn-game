import {clamp,smooth} from './route.js'

const {abs,exp,max,min}=Math

// Accumulate the sharpest part of a contact between controller updates.
// Long pulses do not queue up behind one another when the frame rate dips.
export class Feedback{
  driver=null
  weak=0
  strong=0
  weight=0
  left=0 // the two triggers, where the pad has motors in them
  right=0
  next=0
  until=0
  failed=false
  serial=0
  water=0
  attach(pad){
    const candidate=pad?.connected&&pad?.vibrationActuator
    const driver=candidate&&typeof candidate.playEffect==='function'?candidate:null
    if(driver===this.driver)return
    this.stop()
    this.driver=driver
    this.failed=false
    this.triggers=!!driver?.effects?.includes?.('trigger-rumble')
  }
  stop(){
    this.serial++
    if(this.driver&&!this.failed&&this.until){
      try{this.driver.reset?.()?.catch?.(()=>{})}catch{}
    }
    this.weak=this.strong=this.weight=this.until=this.next=this.left=this.right=0
  }
  // A close pass is felt like the slap of air it is, a place won as a knock.
  style({kind,big}){
    if(!this.driver||this.failed)return
    const kick=kind==='near'?.34:kind==='pass'?.3:kind==='launch'?.42:big?.24:0
    if(kick){this.weight=max(this.weight,kick);this.next=0}
  }
  impact(data){
    if(!this.driver||this.failed||data.scrape)return
    const hit=clamp(data.deltaV/17,.02,1)
    this.weight=max(this.weight,hit)
    this.next=0
  }
  // Down again behind a crest (brio.js).
  land({g}){if(this.driver&&!this.failed){this.weight=max(this.weight,min(.6,.2+g*1.6));this.next=0}}
  blowout(){
    if(this.driver&&!this.failed){this.weight=max(this.weight,.76);this.next=0}
  }
  sample(s,dt){
    if(!this.driver||this.failed)return
    const speed=abs(s.vel)
    const running=smooth(2,14,speed)
    const r=s.ride,w=r.wheels
    const joint=max(w[0].joint,w[1].joint,w[2].joint,w[3].joint)
    const texture=min(.136,abs(r.vibration)*42)
    const edge=min(.44,r.shoulder*.27+texture)
    // Sliding tyres grumble, unevenly, the more the wider the angle.
    const slide=(s.drift||0)*(.16+.1*Math.sin(s.time*47)+.07*Math.sin(s.time*71))
    const tire=clamp(s.slip*.347+s.scrape*.411+slide,0,.643)
    // Standing water: a dull blow as the front wheels meet it, then its drag.
    const pool=running*max(w[0].puddle,w[1].puddle)
    if(pool>this.water+.22){this.weight=max(this.weight,.5*pool*smooth(10,32,speed));this.next=0;this.water=pool}
    else this.water+=(pool-this.water)*(1-exp(-dt*4))
    const absPulse=s.abs*(.26+.23*Math.cos(s.time*84.21))
    const shift=s.shift>0&&s.shiftLength>0?smooth(.61,.92,s.shift/s.shiftLength)*(.12+s.driveLoad*.34):0
    const push=(s.over||0)*.17+(s.draft||0)*.05*(1+Math.sin(s.time*29))
    const flat=r.burstMask?.54*max(w[0].hammer,w[1].hammer,w[2].hammer,w[3].hammer):0
    const weak=running*max(joint*.433,tire,edge,s.tcs*.38,absPulse,flat,push,pool*.24,min(.26,abs(s.wind||0)*.3))
    const strong=max(shift,this.weight*.82,running*max(joint*.196,tire*.361,edge*.463,push*.6))
    this.left=max(this.left*exp(-dt*14),running*absPulse)
    this.right=max(this.right*exp(-dt*14),running*max(s.tcs*.34,shift*.8,push*.7,slide*(s.throttle||0)))
    this.weak=max(this.weak*exp(-dt*11.7),weak)
    this.strong=max(this.strong*exp(-dt*9.2),strong)
    this.weight*=exp(-dt*18.7)
  }
  flush(now){
    if(!this.driver||this.failed||now<this.next||max(this.weak,this.strong)<.046)return
    const strongMagnitude=min(.86,this.strong),weakMagnitude=min(.75,this.weak)
    this.next=now+46
    this.until=now+63
    const id=this.serial
    const fail=()=>{if(id===this.serial)this.failed=true}
    try{
      const pattern={duration:63,startDelay:0,weakMagnitude,strongMagnitude}
      if(this.triggers){pattern.leftTrigger=min(.6,this.left);pattern.rightTrigger=min(.6,this.right)}
      this.driver.playEffect(this.triggers?'trigger-rumble':'dual-rumble',pattern)?.catch?.(fail)
    }catch{fail()}
  }
}
