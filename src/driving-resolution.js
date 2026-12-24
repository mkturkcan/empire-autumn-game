// A disjoint query is optional. Read completed queries a few frames later.
// Avoid drawing any conclusions from the first throttle, a camera cut or
// a slow upload. No readPixels, sync wait or renderer-identification list.
import {resolutionDelta} from './pacing.js'
import {running} from './fidelity.js'
import {apparecchio} from './leggero.js'

const {min,max,sqrt,round}=Math
const limit=(v,a,b)=>min(b,max(a,v))
// room: million pixels a frame that this machine is thought to manage (scelta.js); the drive starts there, just below what it can hold.
export function resolutionPlan(profile,width,height,dpr,rate=60,room=Infinity,fine=true){
  const area=min(max(4,width*height*dpr*dpr),profile.pixels)
  const maxScale=profile.scale||1
  // The light game with a canvas of its own size (fidelity.js output): Passo below. f: the share of the screen's side that the scene is drawn with. From
  // half of it on the resolve makes a sharp picture; .42 is soft, but better than half the pictures (a phone, three points to one, may go lower: apparecchi.js). It begins at two thirds at most (a strong Mac
  // between .55 and three quarters: nobody should see the first seconds of a drive blurred) and finds what the card can do in seconds. A strong Mac never goes below the half:
  // what is late there for longer than that is not late because of the points.
  if(profile.output){
    const at=f=>f*sqrt(max(4,width*height*dpr*dpr)/area),floor=min(maxScale,at(profile.lavish?.5:apparecchio.floor))
    return {floor,initial:limit(min(sqrt(room*1e6/area),at(profile.lavish?.75:.67)),profile.lavish?min(maxScale,at(.55)):floor,maxScale),maxScale,cool:at(.76),passo:true}
  }
  // Keep the dynamic range on small windows and 2x displays. A 4K monitor
  // need not start a drive by shading four times the pixels of a HD screen.
  // The light game may go down to 640x360 before it drops frames.
  const floor=min(maxScale,limit(sqrt((profile.lite?230000:530000)/area),.31,.69))
  const initial=room<Infinity?limit(sqrt(room*1e6/area),floor,maxScale):
    min(maxScale,limit(sqrt((60/(rate||60))*(profile.density>1.3?905000:1170000)/area),floor,1.02))
  if(profile.locked){
    // Cinematic: give back at most the supersampling (never below native
    // display pixels) when a heavy stretch pushes GPU time past the budget.
    // World budgets are untouched (effectPlan).
    const top=min(maxScale,max(1,sqrt((fine?profile.pixels:min(profile.pixels,running))/max(4,width*height*dpr*dpr))))
    // Native pixels are the floor. The canvas stays on the display's grid all
    // the way down (renderer.js resize), so a step there is free as well.
    const floor=min(top,1)
    // Set off in the middle: the first seconds of a drive must not be the
    // slow ones, and an easy road earns the full supersample within seconds.
    const initial=min(top,1.3)
    // 11.5 ms keeps ~2 ms of spare GPU time for the 1 % worst frames
    // (forested slopes); supersampling absorbs the difference invisibly.
    return {floor,initial,maxScale:top,budgetMs:11.5}
  }
  return {floor,initial,maxScale}
}

export function nextScale(current,plan,window,target=60,gpuMs=0){
  const {floor,maxScale}=plan
  if(window.seconds<.59)return current
  let next=current
  // Leave room for compositing, the HUD and busy corners. Slow JS or OS
  // contention alone shouldn't send a powerful GPU to its resolution floor.
  const budget=plan.budgetMs||1000/(target||60)
  if(gpuMs>0&&plan.budgetMs){
    // The scene target stays allocated at its largest size and only the
    // viewport moves, so steps are free: scale continuously, with a dead band.
    // Only about half of a frame follows the pixel count (see urgentScale).
    // Aim for ~10.7 ms when shedding, and grow while the larger image would
    // stay under ~10.6 ms, so an easy road does use its budget.
    const share=.5*gpuMs
    if(gpuMs>budget)next=current*limit(sqrt(max(0,1-(gpuMs-.93*budget)/share)),.85,.985)
    else if(gpuMs<.88*budget)next=current*limit(sqrt(1+(.92*budget-gpuMs)/share),1.01,1.05)
    if(Math.abs(next-current)<.008)return current
    return limit(round(next*80)/80,floor,maxScale)
  }
  if(gpuMs>0){
    const ratio=gpuMs/budget
    const cadence=window.steady/(window.seconds*(target||60))
    if(ratio>1.003||ratio>.889&&cadence<.952){
      next=current*limit(sqrt(.80/ratio),.675,.92)
    }else if(ratio<.689&&cadence>.972){
      next=current*limit(sqrt(.755/ratio),1.065,1.25)
    }
  }else next+=resolutionDelta(window,target)
  // Very small oscillations are harder on the eyes than a steady image.
  if(Math.abs(next-current)<.032)return current
  return limit(round(next*40)/40,floor,maxScale)
}

// Between the one-second windows: three samples in a row well over budget (rain
// starts, the wood closes in) shed resolution at once, before frames are missed.
// Only about half of a 4K frame follows its pixel count (measured on ny23a: 5.3 ms
// fixed, 4.0 ms per native 4K), so a step aims through that share.
export function urgentScale(current,plan,timer){
  if(!plan?.budgetMs||current<=plan.floor)return current
  const ms=timer.surge(),over=ms-plan.budgetMs*.93
  if(ms<plan.budgetMs*1.06)return current
  const next=current*limit(sqrt(max(0,1-over/(.5*ms))),.86,.98)
  return max(plan.floor,round(next*80)/80)
}

// Passo: how large the light game draws its scene, judged picture by picture. The canvas keeps the size of the screen and a step only moves the edge of a
// rectangle (renderer.js resize), so steps may be small and come at once.
// Who is late? The card says so with its own clock, where it has one. On a Mac that clock adds up whole command buffers, and the chip lowers its speed
// while it has little to do: 13 ms there may be 7 at full speed. So a long time alone means nothing as long as every picture comes when it should.
// And a processor that is late (work: ms of the main thread for a picture) is no reason for fewer points, they are not its business.
//         One picture that takes far too long between two good ones is a program that came late, a tree that was fetched, the machine's other work: fewer
//         points would not have saved it, so it does not count. (The first fifteen seconds are full of them. A featured drive in the rain went down to
//         1613 x 907 at its eighth second for that, and stood at full size ten seconds later.)
//   down  three of the last eight pictures late (five in the first twelve seconds of a drive), and the card is the reason: at once, by as much as its time asks for, by a twelfth where it has no clock.
//         Did four such steps, half of the points, change nothing, it was not the card after all: back to where it was, and half a minute of peace,
//         then a whole one … (Two would prove nothing: a picture that takes 22 ms and one that takes 18 are equally late on a screen with 60 Hz.)
//   up    after three seconds without a late one, while the card has time left: an eightieth or two. In the first ten seconds of a drive, by which a
//         player judges the picture, after less than one and by 4 to 10 %, as long as nothing has been late (no clock: 6 %, not beyond plan.cool). There the
//         clock's word of now counts and not what it foretells: a chip that saves power is nearly busy at any size. Late again soon after that: this size is out of reach for 20 s, then for 40, for 80 …
// ms: what the card says, 0 where there is no clock at all, below 0 while it has not said anything yet: after every step it begins anew, and a third of a
// second without news is not a browser without a clock.
// plan.floor, plan.maxScale: the ends (misurino.js sets both to one value and gets it). plan.cool: from here on only while the card is hardly busy.
const LATE=1.32,LONG=2.6,SHARE=.6,ones=n=>{let k=0;for(;n;n&=n-1)k++;return k}
export class Passo {
  constructor(){this.reset(0)}
  // A new drive, a pause, another preset. (The first second is full of late programs and says nothing.)
  reset(now){this.born=now;this.bits=this.seen=this.tries=0;this.from=0;this.share=0;this.quiet=now+900;this.last=this.moved=now;this.roof=Infinity;this.until=0;this.peace=0;this.long=false;this.rest=30e3;this.pause=20e3;this.rose=-1e9}
  step(now,dt,scale,plan,ms,work){
    const {floor,maxScale}=plan,target=plan.rate||60,budget=1000/target,hold=limit(scale,floor,maxScale)
    if(hold!==scale){this.bits=this.seen=0;return hold}
    if(!(dt>0)||dt>.5||now<this.quiet)return scale
    const long=dt*target>LONG,lone=long&&!this.long;this.long=long;if(lone)return scale
    const late=dt*target>LATE;this.bits=(this.bits<<1|late)&255;this.seen++
    if(late)this.last=now
    if(this.seen<8)return scale
    if(ms<0)return scale
    const much=ones(this.bits),to=(k,why)=>{const next=limit(round(k*80)/80,floor,maxScale);if(next!==scale){this.bits=this.seen=0;this.moved=now;this.why=why}return next}
    if(much>=(now-this.born<12000?5:3)){
      // Its own clock decides; without one the main thread must have had time enough.
      const card=ms>0?ms>.86*budget:work<.62*budget
      if(!card||now<this.peace||scale<=floor)return scale
      if(now-this.rose<6000){this.roof=scale-.012;this.until=now+this.pause;this.pause=min(this.pause*2,320e3);this.rose=-1e9}
      if(ms>0){this.tries=0;return to(scale*limit(sqrt(max(0,1-(ms-.84*budget)/(SHARE*ms))),.8,.97),'late')}
      if(!this.tries||now-this.moved>4000){this.tries=0;this.from=scale;this.share=much}
      else if(this.tries>=4&&much>=this.share){this.tries=0;this.peace=now+this.rest;this.rest*=2;return to(this.from,'not the card')}
      this.tries++;return to(scale*.92,'late')
    }
    // Every picture on time, but by a hair: a little less before it is seen.
    if(ms>.95*budget&&now-this.moved>1200)return to(scale*.97,'close')
    const fresh=now-this.born<11000&&this.roof===Infinity,wait=ms>0?700:900
    if(now-this.last<(fresh?wait:3000)||now-this.moved<(fresh?wait:1500)||scale>=maxScale)return scale
    const next=min(fresh&&!(ms>0)?max(scale,min(maxScale,plan.cool??1)):maxScale,fresh?scale*(ms>0?limit(sqrt(max(0,1+(.72*budget-ms)/(SHARE*ms))),1.04,1.1):1.06):scale+(ms>0&&ms<.5*budget?.0375:.025))
    if(now<this.until&&next>this.roof)return scale
    const room=next>(plan.cool??Infinity)?.66:.84
    if(ms>0?ms*(fresh?1:1+SHARE*(next*next/(scale*scale)-1))>room*budget:work>.7*budget)return scale
    this.rose=now;this.tries=0
    return to(next,'free')
  }
}

export class WorkTimer {
  constructor(gl){
    this.gl=gl
    this.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    this.tick=0
    this.epoch=0
    this.samples=[]
    this.latest=[]
    this.queue=[]
    this.extra=this.shown=0
  }
  // A picture made ahead (main.js) gets its last pass, the one at the full size of the screen, in another task, outside begin and end. That pass is
  // measured on its own, one in forty, and its time belongs to every picture.
  last(run){
    const {gl,ext}=this,old=this.alone
    if(old&&gl.getQueryParameter(old,gl.QUERY_RESULT_AVAILABLE)){
      const ms=gl.getQueryParameter(old,gl.QUERY_RESULT)/1e6
      if(ms>.01&&ms<60)this.extra=this.extra?min(ms,this.extra*1.25):ms
      gl.deleteQuery(old);this.alone=null
    }
    const time=ext&&!this.alone&&this.shown++%40===3&&!gl.isContextLost()&&(this.alone=gl.createQuery())
    if(time)gl.beginQuery(ext.TIME_ELAPSED_EXT,time)
    try{return run()}finally{if(time)gl.endQuery(ext.TIME_ELAPSED_EXT)}
  }
  reset(){
    this.samples.length=this.latest.length=0
    this.tick=0
    this.epoch++
  }
  cost(){
    const a=this.samples
    // (Few pictures in this second: the last three count. As long as the card has a clock, a slow processor is not taken for a slow card.)
    if(a.length<3)return this.surge()
    a.sort((x,y)=>x-y)
    // A short moving maximum (85th percentile of the last 40 samples):
    // the controller sizes for the heavier frames instead of riding the
    // edge at the median, yet one cache rebuild cannot set the scale.
    const n=a.length
    const result=a[Math.min(n-1,Math.floor(n*.85))]
    a.length=0
    return result+this.extra
  }
  // For Passo: 0 no clock, or one that has been silent for a second; -1 not enough samples yet.
  get said(){return this.surge()||(!this.ext||this.tick>60?0:-1)}
  // The middle of the last three samples: one heavy refresh is not a trend.
  surge(){
    const a=this.latest
    return a.length<3?0:max(min(a[0],a[1]),min(max(a[0],a[1]),a[2]))+(this.extra||0)
  }
  begin(){
    const {gl,ext,queue}=this
    if(!ext||++this.tick<4||this.tick%2!==0)return false
    let stale=false
    while(queue.length&&gl.getQueryParameter(queue[0].query,gl.QUERY_RESULT_AVAILABLE)){
      const {query,epoch}=queue.shift()
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
        this.reset()
        stale=true
      }
      if(!stale&&epoch===this.epoch){
        const ms=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
        if(ms>.02&&ms<220){this.samples.push(ms);this.latest.push(ms)}
        if(this.samples.length>40)this.samples.shift()
        if(this.latest.length>3)this.latest.shift()
      }
      gl.deleteQuery(query)
    }
    if(queue.length>=4||gl.isContextLost())return false
    const query=gl.createQuery()
    if(!query)return false
    gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
    queue.push({query,epoch:this.epoch})
    return true
  }
  end(){this.gl.endQuery(this.ext.TIME_ELAPSED_EXT)}
}
