// Runs in the page before the game (tools/showreel.mjs): a clock that stands still between two pictures. While it is on, the animation
// frames, longer timers, performance.now, CSS transitions and the sound all move only when film.step(ms) says so, so every picture of
// the running game with its menus and display can be taken in peace, however long it takes, and the sound fits it to the sample.
globalThis.__film=true // (the finest picture at any speed, src/fidelity.js)
;(()=>{
  const W=window,raf=W.requestAnimationFrame.bind(W),caf=W.cancelAnimationFrame.bind(W),now=performance.now.bind(performance),wait=W.setTimeout.bind(W),unwait=W.clearTimeout.bind(W),day=Date.now.bind(Date)
  const F=W.film={on:false,t:0,calls:0,frames:new Map(),real:new Map(),timers:new Map(),id:2**30,length:0,mute:false,grab:null,seen:new WeakMap(),ac:null,heard:0,errors:[],later:wait}
  let dice=1853
  Math.random=()=>{dice=dice+0x6D2B79F5|0;let t=Math.imul(dice^dice>>>15,1|dice);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  // A little time passes with every question, so that loops with a deadline end. No upper limit: at 14 ms, where it once stood still,
  // the first loop with a few milliseconds to spend after that point never ended and the page hung.
  performance.now=()=>F.on?F.t+ ++F.calls*2e-3:now()
  Date.now=()=>F.on?F.day+F.t-F.t0:day()
  W.requestAnimationFrame=f=>{
    const id=++F.id
    if(F.on)F.frames.set(id,f)
    else F.real.set(id,raf(t=>{F.real.delete(id);if(F.on)F.frames.set(id,f);else f(t)}))
    return id
  }
  W.cancelAnimationFrame=id=>{F.frames.delete(id);if(F.real.has(id)){caf(F.real.get(id));F.real.delete(id)}}
  // Short waits belong to loading and go on in real time.
  W.setTimeout=(f,ms=0,...a)=>{if(!F.on||!(ms>30)||typeof f!=='function')return wait(f,ms,...a);const id=++F.id;F.timers.set(id,{at:F.t+ms,f,a});return id}
  W.clearTimeout=id=>{if(!F.timers.delete(id))unwait(id)}
  const guard=(f,...a)=>{try{f(...a)}catch(e){F.errors.push(String(e.stack||e).slice(0,300))}}
  F.start=()=>{if(F.on)return;F.t=F.t0=now();F.day=day();F.calls=0;F.on=true}
  F.stop=()=>{
    if(!F.on)return
    F.on=false
    for(const a of document.getAnimations())if(F.seen.has(a)&&a.playState==='paused')a.play()
    for(const [,x] of F.timers)wait(()=>x.f(...x.a),Math.max(0,x.at-F.t));F.timers.clear()
    const l=[...F.frames.values()];F.frames.clear();for(const f of l)W.requestAnimationFrame(f)
  }
  F.motion=()=>{
    for(const a of document.getAnimations()){
      let x=F.seen.get(a);if(!x){x=F.t-(a.playState==='running'&&a.startTime==null?0:Math.min(17,a.currentTime||0));F.seen.set(a,x)}
      const end=a.effect?.getComputedTiming().endTime??Infinity,at=(F.t-x)*(a.playbackRate||1)
      try{if(at>=end)a.finish();else{if(a.playState!=='paused')a.pause();a.currentTime=at}}catch{}
    }
  }
  F.step=async ms=>{
    F.t+=ms;F.calls=0
    for(const [id,x] of [...F.timers].sort((a,b)=>a[1].at-b[1].at))if(x.at<=F.t){F.timers.delete(id);guard(x.f,...x.a)}
    // mute: whoever films moves the car and draws alone; grab: takes the picture before the browser clears the canvas.
    if(!F.mute){const l=[...F.frames.values()];F.frames.clear();for(const f of l)guard(f,F.t)}
    if(F.grab)guard(F.grab)
    F.motion()
    F.length+=ms/1000
    if(F.ac)await F.ac.pull(F.length)
  }
  // The sound: an offline context that renders one picture's length at a time. film.sound=seconds before the game opens its own.
  const Offline=W.OfflineAudioContext,Live=W.AudioContext
  W.AudioContext=function(o){
    if(!F.sound)return new Live(o)
    const rate=48000,ac=new Offline(2,Math.ceil(rate*F.sound),rate),hold=ac.suspend.bind(ac),go=ac.resume.bind(ac);let at=0,begun=false
    ac.resume=async()=>{};ac.suspend=async()=>{};ac.close=async()=>{};ac.createMediaElementSource=()=>ac.createGain()
    Object.defineProperty(ac,'state',{get:()=>'running'});Object.defineProperty(ac,'baseLatency',{value:0});Object.defineProperty(ac,'outputLatency',{value:0})
    ac.pull=async to=>{
      if(!begun){begun=true;const first=hold(0);ac.done=ac.startRendering();await first}
      const next=Math.min(F.sound-.01,to);if(next-at<.0027)return
      const stop=hold(next);await go();await stop;at=F.heard=ac.currentTime
    }
    ac.finish=async()=>{if(!begun)return null;await go();return ac.done}
    return F.ac=ac
  }
  W.AudioContext.prototype=Live.prototype;W.webkitAudioContext=W.AudioContext
})()
