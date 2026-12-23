// Pacing gates presentation only. The physics accumulator, controls and
// haptic events continue to run on every available animation callback.
export const frameRates=[60,30,0]
// What screens do; a measured rate close to one of these is that one.
const screens=[24,30,50,60,72,75,85,90,100,120,144,165,180,200,240,280,360]
// A picture stays for a whole number of refreshes, or the motion judders: 60 on a screen with 144 Hz showed one
// picture for two refreshes and the next for three. The rate closest to the wish, 72 there, 60 at 120, 55 at 165.
export function refreshes(hz,rate){
  if(!rate||hz<=rate*1.02)return 1
  let best=1,far=Infinity
  for(let n=1;n<=12;n++){
    const r=hz/n,off=Math.abs(Math.log(r/rate))
    if(r>=rate*(rate>40?.8:.9)&&off<far){best=n;far=off}
  }
  return best
}
export class FramePacer {
  constructor(){
    this.hz=0       // refresh rate of the screen, once 32 callbacks have shown it
    this.hold=1     // at least so many refreshes a picture: a computer that cannot hold 60 gets a steady 30 (main.js)
    this.exact=false // the screen keeps to that rate within .4 %
    this.heard=new Float64Array(32);this.order=new Float64Array(32);this.count=0;this.guess=0
    this.reset()
  }
  reset(){
    this.next=0
    this.step=0
    this.previous=null
    this.filtered=0
    this.shown=0
  }
  // (Safari calls a page 30 times a second to save power, and inside another page, as on itch.io, until the first touch: a picture for two of those would be 15.)
  every(rate){return this.hz?Math.max(this.hold>1?Math.max(1,Math.round(this.hz/32)):1,refreshes(this.hz,rate)):this.hold}
  // Pictures a second that come of the wish on this screen.
  rate(wish){return this.hz?this.hz/this.every(wish):this.hold>1?30:wish||60}
  // The quick quarter of the callbacks shows the screen, the others were waiting for work.
  listen(elapsed){
    if(!(elapsed>2.5&&elapsed<60))return
    this.heard[this.count++&31]=elapsed
    if(this.count&15||this.count<32)return
    const a=this.order;a.set(this.heard);a.sort()
    // Those near the quick third, and from their middle once more: single callbacks jitter, their mean does not.
    let ms=a[10],n=0
    for(let k=0;k<3;k++){
      let sum=0;n=0
      for(let i=0;i<32;i++)if(Math.abs(a[i]/ms-1)<.36){sum+=a[i];n++}
      ms=sum/n
    }
    if(n<12)return
    const raw=1000/ms;let hz=raw,known=false
    for(const s of screens)if(Math.abs(hz/s-1)<.035){hz=s;known=true}
    // (a rate that no screen has is a guess of a busy moment: time must not run by it)
    if(!this.hz||Math.abs(hz/this.hz-1)<.035)this.exact=known&&Math.abs(raw/hz-1)<.004
    if(this.hz&&Math.abs(hz/this.hz-1)<.035)return
    // A change counts when it is heard twice.
    if(!this.hz||this.guess&&Math.abs(hz/this.guess-1)<.035){
      this.hz=hz;this.guess=0
      // The steady 30 of a slow computer is four refreshes at 120 Hz and two at 60. Remembered from the last visit (main.js) it was two on every screen: 60 again.
      if(this.hold>1)this.hold=Math.max(2,Math.round(hz/32))
    }else this.guess=hz
  }
  // Seconds that a callback adds to the drive. A page reads the time in tenths of a millisecond, and callbacks jitter; the screen does neither: nearly a
  // whole number of refreshes is exactly that. Counted by the raw clock the steps of 1/120 s (drive.js) fell 2, 2, 1, 3 to a picture whenever the
  // remainder stood near the edge of a step, some seconds of every minute: the road jerked although no picture was late.
  seconds(ms){
    const n=Math.round(ms*this.hz/1000)
    return this.exact&&n>0&&n<8&&Math.abs(ms*this.hz/1000-n)<.3?n/this.hz:ms/1000
  }
  // Is this callback one that shows a picture (present() without noting anything down)?
  due(now,rate){return !this.hz||this.previous==null||(now-this.shown)*this.hz/1000>=this.every(rate)-.5}
  present(now,rate,cut=false){
    const step=1000/rate
    const elapsed=this.previous==null?Infinity:now-this.previous
    this.previous=now
    this.listen(elapsed)
    if(this.hz){
      const n=this.every(rate)
      // Callbacks come a little early or late, refreshes do not: half of one is the tolerance.
      if(n>1&&!cut&&elapsed<=125&&elapsed>0&&(now-this.shown)*this.hz/1000<n-.5)return false
      this.shown=now;this.step=0
      return true
    }
    this.shown=now
    if(!rate||step!==this.step||cut||elapsed>125||elapsed<=0){
      this.step=step
      this.next=now+step
      this.filtered=0
      return true
    }
    // A monitor near or below the requested cadence should never miss a
    // refresh because one timestamp happened to arrive slightly early.
    if(!this.filtered)this.filtered=elapsed
    else this.filtered+=(Math.min(elapsed,step*2.15)-this.filtered)*.152
    if(this.filtered>=step*.941){
      this.next=now+step
      return true
    }
    if(now<this.next-.7)return false
    this.next=now-this.next>=step?now+step:this.next+step
    return true
  }
}
// Intervals above 157 ms count towards the live readout, but usually
// indicate a browser pause. Pixel count alone cannot remove those stalls.
export function resolutionDelta(window,target=60){
  if(window.seconds<.59)return 0
  const factor=60/(target||60)
  const speed=window.steady/window.seconds*factor
  if(speed<38)return -.135
  if(speed<52&&window.lag>window.steady*.14)return -.071
  if(speed>58&&window.fast>window.steady*.94)return .044
  return 0
}
