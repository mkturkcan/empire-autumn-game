// The film of the game: play/EmpireAutumn-trailer.mp4. Two steps, so that the cut can change without filming again:
//   1. Clips (tools/film-list.mjs, clips): single shots, rendered picture by picture into temp/showreel/<name>.h264, with the game's own sound.
//      "drive" clips use the game's cameras or move past the car; "ui" clips film the running game with menus and display (tools/film-clock.js).
//   2. The cut (film-list.mjs, cut): puts them together on the beat of the music, with slanted split screens, names of the places and the title.
// Usage: node tools/showreel.mjs            film every clip, then cut
//   LOOK=1        three pictures of every clip on one sheet (temp/showreel/look.jpg, SHEET=name for another), no film; MARKS=.1,.2,... other moments of clips that are not in the cut
//   ONLY=a,b      film these clips again, then cut;  NOCUT=1: only film (several of these can run side by side)
//   CUT=1         only cut;  PROOF=1: a sheet with a picture every half second of the cut (temp/showreel/proof.jpg), no film
//   Env: WIDTH=2560 HEIGHT=1440 FPS=60 SUB=4 SHUTTER=.3 MBIT=40 OUT=<file>
// Everything is encoded by Chrome (WebCodecs); tools/film-mp4.mjs writes the file. Music: "Highline" from Strada (public/sound).
import fs from 'node:fs'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
import {mp4} from './film-mp4.mjs'
import {clips,cut,music} from './film-list.mjs'
import {kit,fetchOut,prepare,stage,dead} from './film-stage.mjs'
const root=path.resolve(import.meta.dirname,'..'),dir=path.join(root,'temp/showreel'),env=(k,v)=>+(process.env[k]??v)
const opt={W:env('WIDTH',2560),H:env('HEIGHT',1440),fps:env('FPS',60),sub:env('SUB',4),shutter:env('SHUTTER',.3),mbit:env('MBIT',40),raw:env('RAW',110)}
// When each clip is seen in the film: start, middle and end of that piece, for the trial sheet.
opt.moments=Object.fromEntries(Object.entries(clips).map(([n,c])=>{
  const e=cut.find(e=>e.clip===n||e.split?.includes(n));if(!e)return [n,(process.env.MARKS?.split(',').map(Number)??[.12,.5,.88]).map(q=>q*c.seconds)]
  const a=e.split?[e.at??0].flat()[e.split.indexOf(n)]??0:e.at??0,l=e.beats*60/music.bpm;return [n,[a+.06,a+l/2,a+l-.06]]
}))
const look=!!process.env.LOOK,sheetName=(process.env.SHEET||'look')+'.jpg',only=process.env.ONLY?.split(','),args=['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--force-color-profile=srgb']
fs.mkdirSync(dir,{recursive:true})
const say=(...a)=>console.log(new Date().toTimeString().slice(0,8),...a)

// ---- In the page ---------------------------------------------------------------------------------------------------------------------------
// A clip without menus: moves the car itself, several pictures per frame over a part of the frame's time, as a film camera does.
const film=async({clip,opt,sheet})=>{
  const {app,film}=window,s=app.state,g=app.game,{W,H,fps,sub,shutter}=opt,cam=clip.cam,N=Math.round(clip.seconds*fps),idle={throttle:0,brake:0,turn:0,hand:0}
  let post=null
  if(cam==='post'){
    const {stake}=await import('/src/appostamento.js'),from=s.d,v=clip.v??18,search=stake({at:(t,i,out)=>{out.d=from+v*t;out.l=s.l;return out},cars:1,from:0,to:clip.seconds,t:clip.seconds*(clip.near??.6)})
    let r;do r=search.next();while(!r.done);post=r.value;if(!post)throw Error('no place for the camera')
  }
  let lens=null
  if(cam?.stand){
    const {roadPoint}=await import('/src/route.js'),V=g.camera.position.constructor,to=new V(),eye=new V();roadPoint(...cam.stand,eye);roadPoint(...cam.look,to)
    lens={aperture:0,focus:0,lens:c=>{c.position.copy(eye);c.up.set(0,1,0);c.lookAt(to);c.fov=cam.fov;c.clearViewOffset();c.updateProjectionMatrix()}}
  }
  const orbit=t=>lens?lens:post?{post}:cam&&typeof cam==='object'?{azimuth:cam.azimuth+(cam.turn||0)*t,pitch:cam.pitch+(cam.climb||0)*t,radius:cam.radius+(cam.dolly||0)*t,height:cam.height,fov:cam.fov+(cam.zoom||0)*t,shift:cam.shift}:null
  const out=new OffscreenCanvas(W,H),x=out.getContext('2d',{alpha:false});x.imageSmoothingQuality='high'
  film.mute=true
  const enc=sheet?null:await reel.encoder(W,H,fps,opt.raw),from=film.length;let clock=0,k=0,at0=0
  const move=t=>{while(t-clock>1e-6){const dt=Math.min(1/120,t-clock);s.tick(app.robot?app.robot(s):idle,dt);clock+=dt}}
  const pictures=[]
  film.grab=()=>{g.draw(s,s.time,orbit(clock));x.globalAlpha=1/(k+1);x.drawImage(g.r.domElement,0,0,W,H)}
  const marks=sheet?opt.moments[opt.name].map(t=>Math.max(1,Math.min(N-1,Math.round(t*fps)))):null
  for(let f=0;f<N;f++){
    const at=f/fps,show=!sheet||marks.some(m=>f>m-14&&f<=m)
    for(k=0;k<(show?sheet?1:sub:0);k++){const t=at+k*shutter/fps/sub;move(t);app.audio.update(s);await film.step((t-at0)*1000);at0=t}
    if(!show)move(at)
    if(sheet){if(marks.includes(f)){const c=new OffscreenCanvas(853,480);c.getContext('2d').drawImage(out,0,0,853,480);pictures.push(reel.b64(new Uint8Array(await (await c.convertToBlob({type:'image/jpeg',quality:.9})).arrayBuffer())))}}
    else await enc.add(out)
    if(f%3===0)await new Promise(r=>reel.later(r,0)) // room for the scenery's workers
  }
  film.grab=null;film.mute=false
  const r=sheet?{pictures}:await enc.end()
  film.stop();return {...r,from,to:film.length,end:Math.round(s.d),errors:film.errors.splice(0)}
}

// ---- Node: one page per road ---------------------------------------------------------------------------------------------------------------
const names=Object.keys(clips).filter(n=>!only||only.includes(n))
const filmRoad=async(road,mine=names.filter(n=>clips[n].road===road),turn=0)=>{
  const free=await gpu('shared'),PORT=await port(),browser=await chrome({args})
  const left=new Set(mine),seconds=mine.reduce((a,n)=>a+clips[n].seconds,0)+6,errors=[],sheet={}
  try{
    // Filmed at 4K and scaled down; clips with menus at the size of the film.
    let lost=false
    for(const ui of [false,true]){
      const list=mine.filter(n=>!!clips[n].ui===ui);if(!list.length||lost)continue
      const page=await stage(browser,{road,port:PORT,...(look?{width:1920,height:1080}:ui?{width:opt.W,height:opt.H}:{width:3840,height:2160}),title:ui,sound:look?0:seconds,errors});say(road,'is open')
      const heard=[]
      for(const name of list){
        const clip=clips[name],t0=Date.now()
        try{
          const p=await page.evaluate(prepare,{clip});say(name,'stands at',p.d,'m after',Math.round((Date.now()-t0)/1000),'s');const r=ui?await filmUI(page,browser,clip,name):await page.evaluate(film,{clip,opt:{...opt,name},sheet:look})
          if(lost=await dead(page))throw Error('the page lost its picture')
          left.delete(name);if(look)sheet[name]=r.pictures
          else{
            if(!ui)await fetchOut(page,r.bytes,path.join(dir,name+'.h264'))
            heard.push([name,r.from,r.to]);const {pictures,...meta}=r;fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify({...meta,W:opt.W,H:opt.H,fps:opt.fps,seconds:clip.seconds}))
          }
          say(`${name}: ${road} from ${p.d} to ${r.end} m, ${Math.round((Date.now()-t0)/1000)} s${look?'':`, ${(r.bytes/1e6).toFixed(0)} MB, ${r.hardware}`}${r.errors?.length?' ERRORS '+[...new Set(r.errors)].slice(0,2).join(' | '):''}`)
        }catch(e){say(name,road,'FAILED',String(e.stack||e).slice(0,400));lost||=await dead(page);if(lost)break;await page.evaluate(()=>window.film.stop()).catch(()=>{})}
      }
      // The sound of the whole page, cut into the clips.
      if(heard.length&&!look){
        const n=await page.evaluate(async()=>{const b=await window.film.ac?.finish();if(!b)return 0;const l=b.getChannelData(0),r=b.getChannelData(1),o=new Int16Array(l.length*2);for(let i=0;i<l.length;i++){o[2*i]=Math.max(-1,Math.min(1,l[i]))*32767;o[2*i+1]=Math.max(-1,Math.min(1,r[i]))*32767}reel.out=o;return o.byteLength}).catch(e=>{say(road,'no sound:',String(e).slice(0,200));return 0})
        if(n){
          const file=path.join(dir,'sound-'+road+'.pcm');await fetchOut(page,n,file);const all=fs.readFileSync(file)
          for(const [name,a,b] of heard)fs.writeFileSync(path.join(dir,name+'.pcm'),all.subarray(Math.round(a*48000)*4,Math.round(b*48000)*4))
          fs.rmSync(file)
        }
      }
      await page.close()
    }
  }catch(e){say(road,'FAILED',String(e.stack||e).slice(0,400))}
  finally{await browser.close();free()}
  // (what is missing, on a new page)
  if(left.size)if(turn<2){say(road,'again for',[...left].join(', '));Object.assign(sheet,await filmRoad(road,[...left],turn+1))}else process.exitCode=1
  if(errors.length)say(road,'ERRORS',[...new Set(errors)].slice(0,4).join(' | '))
  return sheet
}
// A clip with menus and display: the real page, one browser picture per step, encoded in a page of its own.
const filmUI=async(page,browser,clip,name)=>{
  const {W,H,fps}=opt,N=Math.round(clip.seconds*fps),steps=[...(clip.steps||[])].sort((a,b)=>a[0]-b[0]),cdp=await page.context().newCDPSession(page),marks=(opt.moments?.[name]??[.12,.5,.88].map(q=>q*clip.seconds)).map(t=>Math.max(1,Math.min(N-1,Math.round(t*fps)))),pictures=[]
  let desk=null
  if(!look){desk=await browser.newPage({viewport:{width:320,height:200},deviceScaleFactor:1});await desk.goto(new URL('/tools/still.js',page.url()).href);await desk.evaluate(kit);await desk.evaluate(async o=>{window.enc=await reel.encoder(o.W,o.H,o.fps,o.raw)},{...opt})}
  const from=await page.evaluate(()=>film.length);let busy=Promise.resolve()
  for(let f=0;f<N;f++){
    while(steps.length&&steps[0][0]<=f/fps+1e-6){
      const [,what,...a]=steps.shift()
      if(what==='key')await page.keyboard.press(a[0]);else if(what==='down')await page.keyboard.down(a[0]);else if(what==='up')await page.keyboard.up(a[0])
      else if(what==='act')await page.evaluate(a=>{window.app.menu.act(...a)},a);else if(what==='js')await page.evaluate(code=>{new Function('app','s',code)(window.app,window.app.state)},a[0])
    }
    await page.evaluate(ms=>film.step(ms),1000/fps)
    if(look&&!marks.includes(f))continue
    const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:look?88:97,optimizeForSpeed:true})
    if(look){pictures.push(data);continue}
    await busy;busy=desk.evaluate(async d=>{const b=await createImageBitmap(await (await fetch('data:image/jpeg;base64,'+d)).blob());await window.enc.add(b);b.close()},data)
  }
  await busy
  let r={pictures};if(desk){r=await desk.evaluate(()=>window.enc.end());await fetchOut(desk,r.bytes,path.join(dir,name+'.h264'));await desk.close()}
  const e=await page.evaluate(()=>{film.stop();return {to:film.length,end:Math.round(app.state.d),errors:film.errors.splice(0)}})
  return {...r,from,...e}
}

// ---- The cut -------------------------------------------------------------------------------------------------------------------------------
const edit=async({cut,meta,opt,seconds,beat,proof})=>{
  const {W,H,fps,mbit}=opt,u=H/1440,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),out=x=>1-(1-clamp(x))**4,ease=x=>{x=clamp(x);return x*x*(3-2*x)}
  const c=new OffscreenCanvas(W,H),x=c.getContext('2d',{alpha:false}),SL=Math.tan(12*Math.PI/180)*H
  // A player hands out the pictures of one clip in order.
  const open=async(name,from)=>{
    const m=meta[name],data=new Uint8Array(await (await fetch('/film/'+name+'.h264')).arrayBuffer()),at=[0];for(const n of m.sizes)at.push(at.at(-1)+n)
    const q=[];let failed=null,next=Math.floor(from*m.fps);while(next>0&&!m.keys[next])next--
    const dec=new VideoDecoder({output:f=>q.push(f),error:e=>failed=e}),bin=atob(m.config.avcC),avcC=Uint8Array.from(bin,ch=>ch.charCodeAt(0))
    dec.configure({codec:'avc1.640034',codedWidth:m.W,codedHeight:m.H,description:avcC,hardwareAcceleration:'prefer-hardware'})
    const N=m.sizes.length
    return {async frame(t){
      const want=clamp(Math.floor(t*m.fps+1e-4),0,N-1),stamp=Math.round(want*1e6/m.fps)
      for(;;){
        while(q.length>1&&q[1].timestamp<=stamp+2)q.shift().close()
        if(q.length&&q[0].timestamp>=stamp-2||q.length&&next>=N&&dec.decodeQueueSize===0)return q[0]
        if(failed)throw failed
        if(next<N&&q.length+dec.decodeQueueSize<10){dec.decode(new EncodedVideoChunk({type:m.keys[next]?'key':'delta',timestamp:Math.round(next*1e6/m.fps),data:data.subarray(at[next],at[next+1])}));next++;if(next===N)dec.flush().catch(()=>{});continue}
        await new Promise(r=>reel.later(r,1))
      }
    },close(){for(const f of q)f.close();try{dec.close()}catch{}}}
  }
  // The word mark in the letters of the game (src/carattere.js), w wide, its middle at X, Y.
  const mark=(g,w,X,Y,white,gold=white)=>{g.save();g.textAlign='left';g.textBaseline='alphabetic';g.font='800 100px Empire';const a=g.measureText('EMPIRE ').width,b=g.measureText('AUTUMN').width,k=w/(a+b);g.translate(X-w/2,Y+35*k);g.scale(k,k);g.fillStyle=white;g.fillText('EMPIRE',0,0);g.fillStyle=gold;g.fillText('AUTUMN',a,0);g.restore()}
  const caption=([shield,name],t,length)=>{
    const a=out((t-.18)/.5)*(1-ease((t-(length-.42))/.3));if(a<=0)return
    x.save();x.globalAlpha=a;x.textBaseline='middle';const X=92*u-(1-a)*46*u,Y=H-112*u
    x.font=`800 ${34*u}px Empire`;const w=x.measureText(shield).width+30*u
    x.shadowColor='#000a';x.shadowBlur=20*u;x.fillStyle='#fafaf7';x.beginPath();x.roundRect(X,Y-23*u,w,46*u,7*u);x.fill();x.shadowBlur=0;x.fillStyle='#12161a';x.fillText(shield,X+13*u,Y+1*u)
    x.shadowBlur=20*u;x.fillStyle='#fafaf7';x.font=`600 ${40*u}px Officina`;x.fillText(name,X+w+20*u,Y+2*u);x.restore()
  }
  // Slanted panel between two edges, given at half height.
  const panel=(a,b,draw)=>{x.save();x.beginPath();x.moveTo(a+SL/2,0);x.lineTo(b+SL/2,0);x.lineTo(b-SL/2,H);x.lineTo(a-SL/2,H);x.closePath();x.clip();draw();x.restore()}
  const cover=(f,dx=0,zoom=1)=>{const w=W*zoom,h=H*zoom;x.drawImage(f,(W-w)/2+dx,(H-h)/2,w,h)}
  const edge=(X,w,colour)=>{x.fillStyle=colour;x.beginPath();x.moveTo(X-w/2+SL/2,0);x.lineTo(X+w/2+SL/2,0);x.lineTo(X+w/2-SL/2,H);x.lineTo(X-w/2-SL/2,H);x.closePath();x.fill()}
  // Every entry with its place in time.
  let clock=0;const list=cut.map(e=>{const l=e.beats*beat,q={...e,from:clock,to:clock+l,length:l};clock+=l;return q})
  const enc=proof?null:await reel.encoder(W,H,fps,mbit),N=Math.round(seconds*fps),sheet=[],players=new Map()
  const start=(e,i)=>Array.isArray(e.at)?e.at[i]??0:e.at??0
  const get=async(e,i)=>{const key=list.indexOf(e)+':'+i;if(!players.has(key))players.set(key,await open((e.split||[e.clip])[i],start(e,i)));return players.get(key)}
  const time=(e,i,t)=>start(e,i)+Math.max(0,t)*(e.rate??1)
  const paint=async(e,t)=>{
    if(e.split){
      const n=e.split.length,frames=[];for(let i=0;i<n;i++)frames.push(await (await get(e,i)).frame(time(e,i,t)))
      x.fillStyle='#0a0f0d';x.fillRect(0,0,W,H)
      // Panels fly in one after the other; at the end the chosen one opens to the full picture.
      const grow=e.open!=null?ease((t-(e.length-.42))/.42):0,edges=[];for(let i=0;i<=n;i++)edges.push(i===0?-SL:i===n?W+SL:W*i/n)
      if(e.open!=null)for(let i=0;i<=n;i++)edges[i]+=((i<=e.open?-SL:W+SL)-edges[i])*grow
      for(let i=0;i<n;i++){
        const p=out((t-i*.09)/.5),a=edges[i],b=edges[i+1];if(p<=0||b-a<1)continue
        const mid=(clamp(a,0,W)+clamp(b,0,W))/2,shift=(mid-W/2)*(1-(i===e.open?grow:0)),dir=i%2?1:-1
        panel(a,b,()=>{x.save();x.translate(0,(1-p)*H*dir);cover(frames[i],shift*(e.pan??.82),1.02);x.restore()})
      }
      for(let i=1;i<n;i++){const p=out((t-i*.09)/.5);if(p>0&&edges[i]>-SL/2&&edges[i]<W+SL/2)edge(edges[i],7*u*p,'#0a0f0d')}
    }else{
      const f=await (await get(e,0)).frame(time(e,0,t)),zoom=1+(e.push??0)*t
      if(e.word){
        // The title: the film runs inside the letters, then they open.
        const g=clamp((t-(e.length-.75))/.75),k=1+g*g*g*34;x.fillStyle='#070b09';x.fillRect(0,0,W,H)
        const m=new OffscreenCanvas(W,H),y=m.getContext('2d');y.save();y.translate(W*.5,H*.5);y.scale(k,k);y.translate(-W*.5,-H*.5);mark(y,W*.76,W*.5,H*.5,'#fff');y.restore()
        y.globalCompositeOperation='source-in';y.drawImage(f,0,0,W,H);x.globalAlpha=ease(t/.25);x.drawImage(m,0,0);x.globalAlpha=1;if(g>.8){x.globalAlpha=(g-.8)/.2;x.drawImage(f,0,0,W,H);x.globalAlpha=1}
      }else cover(f,0,zoom)
    }
    if(e.caption)caption(e.caption,t,e.length)
  }
  for(let n=0;n<N;n++){
    const t=n/fps;if(proof&&n%(fps/2))continue
    let i=list.findIndex(e=>t<e.to-1e-6);if(i<0)i=list.length-1
    const e=list[i],local=t-e.from
    // Players of finished entries make room.
    for(const [k,p] of players)if(+k.split(':')[0]<i-1){p.close();players.delete(k)}
    const before=list[i-1],T=.36
    if(e.join==='slash'&&before&&local<T){
      // A slanted edge with a line of gold sweeps the new picture in.
      const p=ease(local/T),X=W+SL-(W+2*SL)*p
      await paint(before,before.length+local);x.save();x.beginPath();x.moveTo(X+SL/2,0);x.lineTo(W+2*SL,0);x.lineTo(W+2*SL,H);x.lineTo(X-SL/2,H);x.closePath();x.clip();await paint(e,local);x.restore()
      edge(X,16*u,'#ffbf31')
    }else await paint(e,local)
    const dark=Math.max(e.fadeIn?1-ease(local/e.fadeIn):0,e.fadeOut?ease((local-(e.length-e.fadeOut))/e.fadeOut):0)
    if(e.logo){const a=ease((local-e.logo)/.7);if(a>0){x.save();x.globalAlpha=a*(1-ease((local-(e.length-.5))/.45));x.shadowColor='#000b';x.shadowBlur=46*u;mark(x,W*.5,W*.5,H*.5,'#fafaf7','#ffbf31');x.restore()}}
    if(dark>0){x.fillStyle=`rgba(0,0,0,${dark})`;x.fillRect(0,0,W,H)}
    if(proof){const s=new OffscreenCanvas(512,288);s.getContext('2d').drawImage(c,0,0,512,288);sheet.push([t.toFixed(1),reel.b64(new Uint8Array(await (await s.convertToBlob({type:'image/jpeg',quality:.86})).arrayBuffer()))])}
    else await enc.add(c)
  }
  for(const p of players.values())p.close()
  return proof?{sheet}:await enc.end()
}
// The sound: music, with the clips' own sound underneath. Returns AAC.
// parts: [[beat of the film, beat of the music], ...], where the music jumps to another place, always on a beat.
const mix=async({cut,seconds,beat,file,from,level,own,parts})=>{
  const rate=48000,buf=await new OfflineAudioContext(2,1,rate).decodeAudioData(await (await fetch(file)).arrayBuffer()),ctx=new OfflineAudioContext(2,Math.ceil(seconds*rate),rate),g=ctx.createGain(),limit=ctx.createDynamicsCompressor()
  limit.threshold.value=-3;limit.ratio.value=12;limit.attack.value=.002;limit.release.value=.12;limit.connect(ctx.destination)
  g.connect(limit);g.gain.setValueAtTime(0,0);g.gain.linearRampToValueAtTime(level,.25);g.gain.setValueAtTime(level,seconds-2.2);g.gain.linearRampToValueAtTime(0,seconds-.04)
  for(const [i,[f,m]] of parts.entries()){
    const s=ctx.createBufferSource(),v=ctx.createGain(),t0=f*beat,t1=i<parts.length-1?parts[i+1][0]*beat:seconds,X=.014,a=Math.max(0,t0-X);s.buffer=buf;s.connect(v).connect(g)
    v.gain.setValueAtTime(i?0:1,a);v.gain.linearRampToValueAtTime(1,t0+X*(i?1:0)+1e-3);if(t1<seconds){v.gain.setValueAtTime(1,t1-X);v.gain.linearRampToValueAtTime(0,t1+X)}
    s.start(a,Math.max(0,from+m*beat-(t0-a)),t1-a+X)
  }
  let clock=0
  for(const e of cut){
    const l=e.beats*beat,list=e.split||[e.clip]
    for(const [i,name] of list.entries()){
      const gain=(e.sound??1)*own/Math.sqrt(list.length);if(!gain)continue
      const r=await fetch('/film/'+name+'.pcm').catch(()=>null);if(!r?.ok)continue
      const pcm=new Int16Array(await r.arrayBuffer()),n=pcm.length>>1;if(n<100)continue
      const b=ctx.createBuffer(2,n,rate),L=b.getChannelData(0),R=b.getChannelData(1);for(let k=0;k<n;k++){L[k]=pcm[2*k]/32768;R[k]=pcm[2*k+1]/32768}
      const s=ctx.createBufferSource(),v=ctx.createGain(),at=Array.isArray(e.at)?e.at[i]??0:e.at??0,pan=ctx.createStereoPanner();s.buffer=b;s.playbackRate.value=e.rate??1;pan.pan.value=list.length>1?(i/(list.length-1)-.5)*1.2:0
      s.connect(v).connect(pan).connect(limit);v.gain.setValueAtTime(0,clock);v.gain.linearRampToValueAtTime(gain,clock+.05);v.gain.setValueAtTime(gain,Math.max(clock+.06,clock+l-.07));v.gain.linearRampToValueAtTime(0,clock+l+.05);s.start(clock,at,(l+.06)*(e.rate??1))
    }
    clock+=l
  }
  const pcm=await ctx.startRendering(),chunks=[];let asc=null,peak=0;for(const q of pcm.getChannelData(0))peak=Math.max(peak,Math.abs(q))
  const enc=new AudioEncoder({output:(c,m)=>{const d=m?.decoderConfig?.description;if(d&&!asc)asc=[...new Uint8Array(d.buffer??d)];const b=new Uint8Array(c.byteLength);c.copyTo(b);chunks.push(b)},error:e=>{throw e}})
  enc.configure({codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate:192000})
  for(let i=0;i<pcm.length;i+=8192){const n=Math.min(8192,pcm.length-i),d=new Float32Array(n*2);for(let c=0;c<2;c++)d.set(pcm.getChannelData(c).subarray(i,i+n),c*n);const a=new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i*1e6/rate),data:d});enc.encode(a);a.close()}
  await enc.flush();return {asc,rate,peak,frames:chunks.map(c=>reel.b64(c))}
}

if(!process.env.CUT&&!process.env.PROOF){
  const roads=[...new Set(names.map(n=>clips[n].road))],sheets={}
  for(const r of roads)Object.assign(sheets,await filmRoad(r))
  if(look){
    const free=await gpu('small'),browser=await chrome({args})
    try{
      const l=Object.entries(sheets).filter(([,p])=>p?.length),page=await browser.newPage({viewport:{width:2559,height:480*Math.max(1,l.length)}})
      await page.setContent(`<body style="margin:0;background:#111;font:700 24px sans-serif;color:#fff">${l.map(([n,p])=>`<div style="position:relative;height:480px;white-space:nowrap">${p.map(j=>`<img src="data:image/jpeg;base64,${j}" style="width:853px;height:480px">`).join('')}<b style="position:absolute;left:8px;top:6px;text-shadow:0 0 6px #000">${n}</b></div>`).join('')}`)
      await page.waitForTimeout(500);await page.screenshot({path:path.join(dir,sheetName),type:'jpeg',quality:86});say('temp/showreel/'+sheetName)
    }finally{await browser.close();free()}
  }
}
if(!look&&!process.env.NOCUT){
  const free=await gpu('shared'),browser=await chrome({args}),PORT=await port()
  try{
    const page=await browser.newPage({viewport:{width:2560,height:1440}});for(const [who,on] of [[page,'close'],[page,'crash'],[page,'pageerror'],[page,'console']])who.on(on,e=>process.env.SAY&&say(on,String(e?.text?.()??e).slice(0,200)));const beat=60/music.bpm,seconds=cut.reduce((a,e)=>a+e.beats*beat,0),used=[...new Set(cut.flatMap(e=>e.split||[e.clip]))]
    const missing=used.filter(n=>!fs.existsSync(path.join(dir,n+'.json')));if(missing.length)throw Error('clips missing: '+missing.join(', '))
    const meta=Object.fromEntries(used.map(n=>[n,JSON.parse(fs.readFileSync(path.join(dir,n+'.json')))]))
    await page.route('**/film/*',r=>{const f=path.join(dir,path.basename(new URL(r.request().url()).pathname));/* (through the server: Chrome's control channel ends at 100 MB) */return fs.existsSync(f)?r.continue({url:`http://localhost:${PORT}/${path.relative(root,f).replaceAll('\\','/')}`}):r.fulfill({status:404,body:''})})
    await page.goto(`http://localhost:${PORT}/sound/Highline.mp3`).catch(()=>{});await page.evaluate(kit);await page.evaluate(async()=>{await (await import('/src/carattere.js')).layType()})
    const t0=Date.now(),v=await page.evaluate(edit,{cut,meta,opt,seconds,beat,proof:!!process.env.PROOF})
    if(process.env.PROOF){
      const cols=6;await page.setViewportSize({width:cols*512,height:Math.ceil(v.sheet.length/cols)*288})
      await page.goto('about:blank') // (the page with the music never reports that it has loaded)
      await page.setContent(`<body style="margin:0;background:#111;font:700 18px sans-serif;color:#fff;line-height:0">${v.sheet.map(([t,j])=>`<span style="position:relative;display:inline-block"><img src="data:image/jpeg;base64,${j}"><b style="position:absolute;left:6px;top:14px;text-shadow:0 0 5px #000">${t}</b></span>`).join('')}`)
      await page.waitForTimeout(400);await page.screenshot({path:path.join(dir,'proof.jpg'),type:'jpeg',quality:86});say('temp/showreel/proof.jpg',seconds.toFixed(1)+' s')
    }else{
      const raw=path.join(dir,'film.h264');await fetchOut(page,v.bytes,raw)
      const a=await page.evaluate(mix,{cut,seconds,beat,file:'/sound/'+music.file,from:music.from,level:music.level,own:music.own,parts:music.parts||[[0,0]]})
      const file=mp4({video:{data:fs.readFileSync(raw),sizes:v.sizes,keys:v.keys,avcC:Buffer.from(v.config.avcC,'base64'),color:v.config.color},audio:{...a,frames:a.frames.map(f=>Buffer.from(f,'base64'))},W:opt.W,H:opt.H,fps:opt.fps})
      const to=path.resolve(root,process.env.OUT||'play/EmpireAutumn-trailer.mp4');fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,file)
      say(`${path.relative(root,to)}: ${seconds.toFixed(1)} s, ${(file.length/1e6).toFixed(0)} MB, ${cut.length} cuts, sound peak ${a.peak.toFixed(2)}, cut in ${((Date.now()-t0)/1000).toFixed(0)} s`)
    }
  }catch(e){say('CUT FAILED',String(e.stack||e).slice(0,600));process.exitCode=1}
  finally{await browser.close();free()}
}
process.exit()
