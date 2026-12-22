// The stage for films and pictures of the running game (tools/showreel.mjs, tools/itch-page.mjs): functions that run in the page, and a way
// to open the game with the film clock (tools/film-clock.js).
import fs from 'node:fs'
import path from 'node:path'
// ---- In the page -------------------------------------------------------------------------------------------------------------------------
// Everything that both kinds of clips and the cut need: an encoder that keeps its chunks, and pieces of the result for Node.
export const kit=()=>{
  const b64=u8=>{let t='';for(let i=0;i<u8.length;i+=32768)t+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return btoa(t)}
  window.reel={
    b64,
    async encoder(W,H,fps,mbit){
      const chunks=[],setup={codec:'avc1.640034',width:W,height:H,bitrate:mbit*1e6,framerate:fps,hardwareAcceleration:'prefer-hardware',latencyMode:'quality',avc:{format:'avc'}}
      let config=null,failed=null,n=0
      if(!(await VideoEncoder.isConfigSupported(setup)).supported)setup.hardwareAcceleration='no-preference'
      const enc=new VideoEncoder({output:(c,m)=>{const d=m?.decoderConfig;if(d?.description&&!config)config={avcC:b64(new Uint8Array(d.description.buffer??d.description)),color:d.colorSpace?.toJSON?.()??null};const b=new Uint8Array(c.byteLength);c.copyTo(b);chunks.push({b,key:c.type==='key'})},error:e=>failed=e})
      enc.configure(setup)
      return {
        async add(source){const f=new VideoFrame(source,{timestamp:Math.round(n*1e6/fps),duration:Math.round(1e6/fps)});enc.encode(f,{keyFrame:n%(fps/2)===0});f.close();n++;while(enc.encodeQueueSize>5&&!failed)await new Promise(r=>reel.later(r,2));if(failed)throw failed},
        async end(){await enc.flush();enc.close();const size=chunks.reduce((a,c)=>a+c.b.length,0),all=new Uint8Array(size);let p=0;for(const c of chunks){all.set(c.b,p);p+=c.b.length}reel.out=all;return {bytes:size,sizes:chunks.map(c=>c.b.length),keys:chunks.map(c=>c.key?1:0),config,hardware:setup.hardwareAcceleration}}
      }
    },
    later:window.film?.later??window.setTimeout.bind(window), // (the real one: while the film clock stands still, its own timers do too)
    piece:(a,b)=>b64(new Uint8Array(reel.out.buffer,reel.out.byteOffset,reel.out.byteLength).subarray(a,b))
  }
}
export const fetchOut=async(page,bytes,file)=>{const f=fs.openSync(file,'w');for(let i=0;i<bytes;i+=24e6)fs.writeSync(f,Buffer.from(await page.evaluate(([a,b])=>reel.piece(a,b),[i,Math.min(bytes,i+24e6)]),'base64'));fs.closeSync(f)}

// Sets the scene: best picture, weather, light, car, place. The clock runs normally here, so the landscape can arrive.
export const prepare=async({clip})=>{
  const {app,film}=window,s=app.state,p=app.prefs,wait=ms=>new Promise(r=>reel.later(r,ms)),{profiles}=await import('/src/fidelity.js')
  film.stop();film.mute=false;film.grab=null;delete app.game.draw;app.robot=null;app.warp=1
  if(app.primi)app.primi.all=true // (the lines for beginners, src/primi.js, are not for the film)
  Object.assign(p,{quality:profiles.length-1,dynamic:false,frameLimit:2,music:0,muted:false,weather:clip.weather??3,sky:clip.sky??1,difficulty:clip.level??0,camera:clip.view??0,cinematic:true},clip.prefs)
  if(clip.car!=null&&s.carId!==clip.car)await app.select(clip.car)
  app.applyPrefs()
  document.documentElement.classList.toggle('bare',!clip.ui)
  const {racer,racerFor}=await import('/tools/racer.js'),{weatherNames}=await import('/src/climate.js'),drive=racer({...racerFor(weatherNames[p.weather]),...clip.driver})
  const robot=st=>st.countdown>0?{throttle:.6,brake:0,turn:0,hand:0}:drive.controls(st,1/120)
  if(clip.race){
    // The same field every time (pilota.js draws a new one for every race of a page): the places in film-list.mjs count on it.
    s.raceSeed=clip.race.seed??0;s.startFrom=clip.race.from??6;app.startCourse(clip.race.course,'race');app.robot=robot
    if(clip.race.to){const to=()=>(clip.race.to<0?s.finishLine:s.start)+clip.race.to;app.warp=clip.race.warp??5;for(let i=0;i<1200&&s.d<to()-60&&!s.finished;i++)await wait(60);app.warp=1;for(let i=0;i<600&&s.d<to()&&!s.finished;i++)await wait(16)}
  }else if(clip.page){
    app.menu.show('title');await app.menu.fetchBench?.();await wait(400)
    if(clip.page!=='title'){
      // The page comes behind a cut (src/taglio.js), which takes its time: go on only when it stands.
      const there=()=>app.menu.page===clip.page&&!app.menu.cutting&&(clip.page!=='garage'||!!app.menu.workbench)
      await app.menu.act(clip.page);for(let i=0;i<160&&!there();i++)await wait(50)
      if(!there()){app.menu.show(clip.page);await wait(400)}
    }
  }
  else{app.restart(clip.from,'drive');s.trafficEnabled=!!clip.traffic;if(!clip.traffic){for(const t of s.traffic)t.active=false}}
  if(clip.run)await new Function('app','wait','return (async()=>{'+clip.run+'})()')(app,wait)
  if(!clip.race)await wait(clip.settle??5200)
  // A slide: the driver of tools/drifter.js comes up to the bend in steps of the physics, however slow the page draws; `lead` metres before it the film begins.
  if(clip.drift){
    const {drifter}=await import('/tools/drifter.js'),d=drifter(clip.drift)
    s.assist='sport';app.robot=st=>d.controls(st,1/120);s.vel=clip.v??30;s.rpm=Math.min(s.maxRPM,Math.max(955,s.setRatio(true)))
    for(let i=0;i<4800&&s.d<clip.drift.from-(clip.lead??40);i++)s.tick(d.controls(s,1/120),1/120)
  }
  // From here on time stands still. A few pictures without time let the last pieces of the landscape come in.
  film.start();film.length=film.ac?film.heard:0
  // (at least 14, and until the workers of the landscape have nothing left to do, 25 s at most)
  let whole=false;const t0=Date.now();app.game.landscape.settled().then(()=>{whole=true})
  for(let i=0;i<14||!whole&&Date.now()-t0<25e3;i++){app.dirty=true;app.game.force=true;await film.step(.001);await wait(90)}
  if(!clip.race&&!clip.page&&!clip.drift){s.autopilot=true;s.passing=null;s.nextPlan=0;s.cruiseLane=s.l;s.vel=clip.v??18;s.rpm=Math.min(s.maxRPM,Math.max(955,s.setRatio(true)))}
  // The drive clock, for what depends on it (lightning, src/temporale.js). Several numbers: play a moment at each, start at the last.
  for(const [i,at] of [clip.clock??[]].flat().entries()){s.time=at;if(i<[clip.clock].flat().length-1)for(let k=0;k<4;k++)await film.step(.04)}
  if(clip.ready)await new Function('app','s',clip.ready)(app,s)
  return {d:Math.round(s.d),sound:film.length}
}

// Opens a road with the film clock. sound: seconds of sound that the page will need, 0 for none.
export const stage=async(browser,{road,port,width,height,title=false,sound=0,errors=[]})=>{
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e).slice(0,200)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.addInitScript({path:path.join(import.meta.dirname,'film-clock.js')});await page.addInitScript(s=>{window.film.sound=s},sound)
  await page.goto(`http://localhost:${port}/?diagnostics=1&relay=0&route=${road}${title?'&title=1':''}`)
  await page.waitForFunction('window.app?.ready===true',null,{timeout:420000,polling:200});await page.evaluate(kit)
  await page.addStyleTag({content:'.bare #hud,.bare #overlay{visibility:hidden!important}'})
  return page
}

// Has the page lost its picture (Windows out of memory, driver)? Then what it shows is only the panel that says so.
export const dead=page=>page.evaluate(()=>!!document.getElementById('world')?.getContext('webgl2')?.isContextLost()||/took a break/.test(document.getElementById('loadMessage')?.textContent||'')).catch(()=>true)
