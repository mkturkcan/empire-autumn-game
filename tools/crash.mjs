// Crash tests to look at: the car runs into something, the game's own physics
// and pictures go on in 60 Hz steps, a sequence of stills is taken and the
// numbers of the crash are printed.
// Usage: ROUTE=ny23a node tools/crash.mjs <outDir> <test> [<test>...]
//   test = kind@d[,key=value...]      kinds:
//     rail    whatever borders the road there (beam, parapet, rock, verge): side a v l
//     head    an oncoming car            v u (its speed) off (offset to the right, m)
//     tail    a slower car ahead         v u off
//     side    a rival beside us, pushed  v a
//     parked, tree, pole, rock, house, box, ...   the nearest solid of that kind to d
//             (src/solidi.js)            v a (angle to its face) off
//     free    just drive                 v a l side
//     film    a scene of tools/crash-scene.js as the film shows it: what=<name>, or its own keys with what=<kind>; traffic=0 with the
//             traffic switched off before, as tools/film-stage.mjs does
//     scena   no crash: lists the meshes that stand within r metres (40) of the road there
//   keys: side -1|1, a angle in degrees, v m/s, u m/s, off m, car 0..12, gas 0..1, steer -1..1,
//         cam side|game|front|top|far, t the moments in s after the first contact, split by /
//         w weather, h height and r distance of the camera, name
// Env: ROUTE, WIDTH, HEIGHT (default 1280x720), QUALITY (profile), PORT, QS, KEEP=1 keeps the single stills open in the list,
//      DRY=1 only numbers and no pictures, SHEET=0 no contact sheet
// The page is our own, in the line, with the crash programs linked while it loads (wreck=1). STUDIO=1 sends the tests to the photo studio
// (tools/studio.mjs), to a page with wreck=1 of its own; FIRST=1 before all others (only when somebody waits for the picture).
import fs from 'node:fs'
import {mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {gpu,port,chrome} from './gpu.mjs'
// The scans at half their side, as in shot.mjs; FULL=1 for the real size.
if(!process.env.FULL)process.env.LEAN??='1'
const [outArg,...tests]=process.argv.slice(2)
if(!outArg||!tests.length){console.error('usage: node tools/crash.mjs <outDir> <kind@d[,key=value...]>...');process.exit(2)}
const out=path.resolve(outArg);await mkdir(out,{recursive:true})
const viewport={width:Number(process.env.WIDTH||1280),height:Number(process.env.HEIGHT||720)},dry=!!process.env.DRY
const parse=text=>{
  const [head,...rest]=text.split(','),[kind,d]=head.split('@'),t={kind,d:Number(d||0),text}
  for(const r of rest){const [k,v]=r.split('=');t[k]=k==='t'?v.split('/').map(Number):k==='cam'||k==='name'||k==='what'||k==='style'?v:Number(v)}
  t.t??=[0,.02,.04,.08,.14,.24,.4,.7,1.1,1.8,2.6,3.6]
  t.name??=`${kind}${t.d}${t.a!=null?'-a'+t.a:''}${t.v!=null?'-v'+t.v:''}${t.car>5?'-c'+t.car:''}`
  return t
}
// ---- What runs in the page ----
const PREPARA=async q=>{
    const {app,game}=window,F=await import('/src/fidelity.js')
    app.prefs.quality=Math.min(q??99,F.profiles.length-1);app.prefs.dynamic=false;app.plan=null;app.quality()
    const T=await import('/src/route.js'),C=await import('/src/chassis.js'),K=await import('/src/contact.js')
    const G=await import('/src/suolo.js'),{terra}=await import('/src/solidi.js'),{colpo}=await import('/src/colpo.js')
    const lab=window.lab={T,C,K,G,terra,colpo,cam:null}
    // A camera of our own that looks at the car: everything else of the frame stays the game's.
    const place=game.positionCamera
    game.positionCamera=function(s,orbit){
      place.call(this,s,orbit)
      const c=lab.cam;if(!c)return
      const cam=this.camera,p=this.car.position
      if(cam.view?.enabled)cam.clearViewOffset()
      cam.position.copy(c.pos);cam.up.set(0,1,0)
      const w=c.follow??1
      cam.lookAt(c.aim.x*(1-w)+p.x*w,c.aim.y*(1-w)+p.y*w+(c.lift??.5),c.aim.z*(1-w)+p.z*w)
      cam.fov=c.fov??46;cam.updateProjectionMatrix();cam.updateMatrixWorld()
    }
  }
const AVVIA=async t=>{
      const {app,game:g,lab}=window,{T,C}=lab,s=app.state,solidi=g.crashes.solidi
      g.rig.weather=t.w??3
      const side=t.side??(t.kind==='head'||t.kind==='tail'||t.kind==='side'?1:(t.l??1)<0?-1:1)
      const rad=Math.PI/180
      // Stream the place in, at rest, seen from where the crash happens.
      if(t.car!=null&&t.car!==s.carId){s.finished=true;await app.select(t.car);s.finished=false} // (its body has to be loaded first)
      await window.still(t.d,t.style??'afternoon',0,null,1.38)
      if(t.car!=null)s.select(t.car)
      if(t.phys)s.weather=t.w??3 // (phys=1: the tyres feel the weather too, not only the picture)
      ;(await import('/tools/crash-scene.js')).pronto?.(g)
      s.assist=t.assist??'tour'
      s.wetness=[1,1,0,0][t.w??3]??0
      s.vel=t.v??25;s.started=true
      s.wrecked=false;s.incident=null;s.volo=s.fly=null;solidi?.restore()
      const altra=async f=>{let o=s.traffic.find(f);if(!o){s.trafficEnabled=true;(await import('/src/traffic.js')).resetTraffic(s,t.d);s.streaming=true;for(const v of s.traffic)v.active=false;o=s.traffic.find(f)}return o}
      for(const v of s.traffic)v.active=false
      const nose=C.setup[s.carId].nose
      let target=null,a=(t.a??20)*rad
      if(t.kind==='rail'){
        // The front corner touches after about .12 s.
        const width=lab.K.roadWidth(t.d,side,s.rails),run=nose+.12*s.vel
        s.l=side*(width-Math.sin(a)*run-.85*Math.cos(a));s.d=t.d-Math.cos(a)*run;s.yaw=side*a
        target={d:t.d,l:side*width}
      }else if(t.kind==='head'||t.kind==='tail'){
        const o=await altra(v=>t.kind==='head'?v.sign<0:v.sign>0);if(!o)return {error:'no other car on this page'}
        s.d=t.d;s.l=t.l??(t.kind==='head'?-1.6:1.6)*T.SPAN;s.yaw=(t.a??0)*rad
        const u=t.u??(t.kind==='head'?18:6),close=s.vel+(t.kind==='head'?u:-u)
        Object.assign(o,{active:true,d:t.d+Math.max(4.7,nose+2.5)+close*.14,l:s.l+(t.off??.35),yaw:0,rot:0,speed:u,sideVel:0,wrecked:false})
        s.updateTraffic(0);target={d:t.d+3,l:s.l};lab.other=o
      }else if(t.kind==='side'){
        const o=await altra(v=>v.sign>0);if(!o)return {error:'no other car on this page'}
        s.d=t.d;s.l=t.l??0;s.yaw=(t.a??6)*rad
        Object.assign(o,{active:true,d:t.d+(t.off??.4),l:s.l+2.35,yaw:0,rot:0,speed:s.vel,sideVel:0,wrecked:false})
        s.updateTraffic(0);target={d:t.d+4,l:s.l};lab.other=o
      }else if(t.kind==='free'){
        s.d=t.d;s.l=t.l??1.4;s.yaw=side*(t.a??0)*rad;target={d:t.d+s.vel*.5,l:s.l}
      }else if(solidi){
        for(let i=0;i<40;i++)solidi.update(t.d,true)
        const q=solidi.trova(t.kind,t.d,t.side)
        if(!q)return {error:'no solid of kind '+t.kind+' near '+t.d}
        // Aim the middle of the bumper (plus off) at its centre, from the road.
        const sd=Math.sign(q.l)||1;a=(t.a??25)*rad
        // From the edge of the asphalt, so that the car leaves the road by itself.
        const run=t.run??Math.min(26,Math.max(nose+q.r+.14*s.vel,(Math.abs(q.l)-(t.from??3))/Math.sin(a))),off=t.off??0
        s.d=q.d-Math.cos(a)*run-Math.sin(a)*sd*off;s.l=q.l-sd*Math.sin(a)*run+Math.cos(a)*off
        s.yaw=sd*a;target={d:q.d,l:q.l,q:{kind:q.kind,what:q.what,d:+q.d.toFixed(1),l:+q.l.toFixed(1),r:+q.r.toFixed(2),h:+(q.y1-q.y0).toFixed(2),hold:q.hold}}
      }
      s.rot=0;s.sideVel=0;s.lat=0;s.pitch=s.roll=s.heave=0;s.prevHeading=T.heading(s.d)
      s.gear=1;s.setRatio(true);s.rpm=4000
      await g.crashes.jobs.idle?.()
      const kind=t.cam??'side',V=g.camera.position.constructor
      const q=T.roadPoint(target.d,target.l,.0),h=t.h??1.5,r=t.r??7.2
      // On the road side of the thing, a little ahead of it, looking back at the nose.
      const c=lab.cam=kind==='game'?null:{pos:new V(),aim:new V(q.x,q.y,q.z),fov:t.fov??46,lift:.45,follow:t.follow??.8}
      if(c){
        const sd=Math.sign(target.l)||1,x=kind==='top'?0:kind==='front'?r*1.1:kind==='far'?-r*.4:r*.42
        const across=target.l-sd*(kind==='top'?1.2:kind==='front'?r*.35:kind==='far'?r*1.9:r*.92)
        T.roadPoint(target.d+x,Math.abs(target.l)>6?across:Math.max(-9.5,Math.min(9.5,across)),kind==='top'?9:h,c.pos)
        const floor=lab.terra(target.d+x,across,c.pos.x,c.pos.z)
        c.pos.y=Math.max(c.pos.y,floor+(kind==='top'?8:h*.7));if(Math.abs(target.l)>6){c.pos.y=floor+(kind==='top'?8:h);c.aim.y=lab.terra(target.d,target.l,c.aim.x,c.aim.z)}
      }
      lab.t=t;lab.contact=null;lab.stalls=[];lab.many=(g.r.info.programs??[]).length;lab.log=[];lab.hits=[];lab.clock=0;lab.start=s.time;lab.control={throttle:t.gas??0,turn:t.steer??0,brake:t.brake??0,hand:0}
      lab.peak={rot:0,roll:0,pitch:0,up:0,yaw:0,cpu:0,draw:0,dv:0}
      const notify=s.constructor.prototype.notifyContact
      s.notifyContact=function(data){lab.hits.push([+(this.time-(lab.contact??this.time)).toFixed(3),+data.deltaV.toFixed(2),data.scrape?'scrape':'hit',data.soft?'soft':data.traffic?'car':data.what??'rail',+data.closing.toFixed(1)]);if(!data.soft)lab.contact??=this.time;notify.call(this,data)}
      // what is only knocked over gives no contact, but a smash
      const tell=lab.tell??=s.event;s.event=function(k,x){if(k==='smash'){lab.hits.push([+(s.time-(lab.contact??s.time)).toFixed(3),0,'smash',x.kind+' '+x.what,+x.speed.toFixed(1)]);if(x.what!=='foglie'||x.kind==='mucchio')lab.contact??=s.time}return tell.call(s,k,x)}
      // One frame of the game, as main.js runs it: the clock slows down with
      // the impact, the physics always steps at 120 Hz.
      lab.frame=()=>{
        const t0=performance.now()
        lab.acc=(lab.acc||0)+lab.colpo.tempo(s,1/60)
        while(lab.acc>=1/120-1e-9){lab.acc-=1/120;s.tick(lab.control,1/120);if(lab.colpo.dopo(s)){lab.back??=+(lab.clock).toFixed(2);s.recover()}}
        const t1=performance.now();g.draw(s,s.time);const t2=performance.now()
        const all=g.r.info.programs??[];if(t2-t1>28||all.length!==lab.many)(lab.stalls??=[]).push([+(lab.contact!=null?s.time-lab.contact:-1).toFixed(2),Math.round(t2-t1),...all.slice(lab.many??all.length).map(p=>p.name||p.type||'?')]);lab.many=all.length
        lab.clock+=1/60;const p=lab.peak,abs=Math.abs,ground=T.roadPoint(s.d,s.l).y
        p.rot=Math.max(p.rot,abs(s.rot));p.yaw=Math.max(p.yaw,abs(s.yaw));p.roll=Math.max(p.roll,abs(s.volo?.roll??s.roll));p.pitch=Math.max(p.pitch,abs(s.pitch));p.up=Math.max(p.up,g.car.position.y-ground)
        p.cpu=Math.max(p.cpu,t1-t0);if(t2-t1>p.draw){p.draw=t2-t1;p.at=lab.contact!=null?+(s.time-lab.contact).toFixed(3):null}
      }
      lab.colpo.clear();lab.back=undefined
      for(let i=0;i<3;i++)g.draw(s,s.time)
      return {d:s.d,l:s.l,yaw:s.yaw,v:s.vel,target}
    }
const PASSO=async at=>{
        const {app,lab}=window,s=app.state
        for(let i=0;i<420;i++){
          if(lab.contact!=null?s.time-lab.contact>=at-.004:s.time-lab.start>1.2&&at<=0||s.time-lab.start>1.2+at)break
          lab.frame()
        }
        await window.game.crashes.jobs.idle?.()
        window.game.draw(s,s.time)
        const f=v=>+(v??0).toFixed(2)
        return {t:lab.contact!=null?+(s.time-lab.contact).toFixed(3):null,clock:f(lab.clock),v:f(s.vel),side:f(s.sideVel),rot:f(s.rot),yaw:f(s.yaw),l:f(s.l),d:f(s.d),roll:f(s.volo?.roll??s.roll),up:f(window.game.car.position.y-lab.T.roadPoint(s.d,s.l).y),wrecked:s.wrecked?1:0,volo:s.volo?1:0,wheels:s.volo?.grounded??4,rate:f(lab.colpo.rate)}
      }
const FINE=()=>{
      const {app,lab,game:g}=window,s=app.state,p=lab.peak,f=v=>+(v??0).toFixed(3),fx=g.crashes
      delete s.notifyContact
      const altri=[...fx.traffic.values(),...[...fx.parked.values()].map(panels=>({panels}))].map(({panels:p})=>{const a=p.geometry.attributes.position.array,r=p.source.rest;let m=0;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-r[i]));return {car:p.car?.data.model??p.car?.data.variant,events:p.events,shift:+m.toFixed(2),loose:p.scocca?.moti?.map((q,i)=>q.state?p.scocca.list[i].name+q.state:'').filter(Boolean).join(' '),lamps:p.lamps.active?1:0,shown:p.car?.shell.geometry===p.geometry}})
      return {altri,stalls:lab.stalls.slice(0,24),loose:fx.player?.scocca?.moti?.map((q,i)=>q.state?fx.player.scocca.list[i].name+q.state:'').filter(Boolean).join(' '),hits:lab.hits.slice(0,14),peak:Object.fromEntries(Object.entries(p).map(([k,v])=>[k,f(v)])),wear:f(s.bodyWear),engine:f(s.engineDamage),tyres:s.tyreDamage.map(f),dents:fx.player?.events??0,back:lab.back,wrecked:s.wrecked,finite:[s.d,s.l,s.yaw,s.vel,s.sideVel,s.rot].every(Number.isFinite)}
    }
const FILMA=async t=>{
    const {app,game:g,lab}=window,m=await import('/tools/crash-scene.js'),named=m.scenes[t.what],c=named?{...named}:{...t,kind:t.what}
    for(const k of Object.keys(t))if(!['kind','what','text','t','name'].includes(k)&&(k!=='d'||t.d))c[k]=t[k]
    g.rig.weather=t.w??3;lab.cam=null;lab.contact=null
    await window.still(c.from??c.d-40,t.style??'afternoon',0,null,1.38)
    const r=await m.crash(app,c);await g.crashes.jobs.idle?.()
    lab.acc=0;lab.wall=0;lab.m=m
    lab.roll=()=>{lab.acc+=lab.colpo.tempo(app.state,1/60);while(lab.acc>=1/120-1e-9){lab.acc-=1/120;const s=app.state;s.tick(app.robot(s),1/120);lab.colpo.dopo(s)}g.draw(app.state,app.state.time);lab.wall+=1/60}
    for(let i=0;i<3;i++)g.draw(app.state,app.state.time)
    return r
  }
const GIRA=async at=>{const {app,lab,game}=window;while(lab.wall<at)lab.roll();await game.crashes.jobs.idle?.();const s=app.state;game.draw(s,s.time)
  // after: s since the first contact; dent: how far any point of the body has moved (m); pitch: tail up in degrees
  const pl=game.crashes.player,a=pl?.geometry.attributes.position.array,r=pl?.source.rest;let dent=0;if(a&&r)for(let i=0;i<a.length;i++)dent=Math.max(dent,Math.abs(a[i]-r[i]))
  const hit=lab.m?.contact?.()
  return {d:+s.d.toFixed(1),l:+s.l.toFixed(2),v:+(s.vel*3.6).toFixed(0),after:hit==null?null:+(s.time-hit).toFixed(3),dent:+dent.toFixed(2),pitch:+(-(s.volo?.pitch??0)*57.3).toFixed(0),wrecked:!!s.wrecked}}
// ---- One order per test for the photo studio; the numbers come back in pieces through the console ----
const house=path.resolve(import.meta.dirname,'../temp/studio'),open=()=>{try{return Date.now()-fs.statSync(path.join(house,'alive')).mtimeMs<25e3}catch{return false}}
const quality=process.env.QUALITY!=null?Number(process.env.QUALITY):null
async function inStudio(){
  const pause=ms=>new Promise(r=>setTimeout(r,ms)),orders=[];let bad=0
  for(const [k,text] of tests.entries()){
    const t=parse(text),isFilm=t.kind==='film',files=[],items=[],base={d:t.d||0,weather:t.w??3,style:t.style??'afternoon'}
    if(isFilm)t.t=t.t.map(x=>x)
    t.t.forEach((at,i)=>{
      const file=path.join(out,t.name+'-'+String(Math.round(at*1000)).padStart(4,'0')+'.png');files.push(file)
      let js='window.app=app;window.game=game;window.still=still;'
      if(!i)js+='if(!window.lab)await ('+PREPARA+')('+quality+');'+(t.traffic===0?'{const s=app.state;s.trafficEnabled=false;for(const v of s.traffic)v.active=false}':'')+'const W=window.__crash={steps:[]};W.start=await ('+(isFilm?FILMA:AVVIA)+')('+JSON.stringify(t)+');'
      else js+='const W=window.__crash;'
      js+='if(!W.start?.error)W.steps.push(await ('+(isFilm?GIRA:PASSO)+')('+at+'))'
      items.push({...base,js,...(dry?{}:{file:file.replaceAll('\\','/')})})
    })
    items.push({...base,js:'const W=window.__crash,s=app.state,L=window.lab;if(!W.start?.error)'+(isFilm?'L.m.cut(app)':'W.end=await ('+FINE+')()')+
      ';delete s.notifyContact;if(L.tell){s.event=L.tell;L.tell=null}L.cam=null;L.colpo.clear();s.volo=s.fly=null;s.wrecked=false;s.incident=null;s.repair?.();game.crashes.reset();const x=JSON.stringify(W);for(let i=0;i*800<x.length;i++)console.error("CRASH-DATA "+i+" "+x.slice(i*800,i*800+800))'})
    const name='crash-'+process.pid+'-'+k+'.json',tmp=path.join(house,name+'.new')
    fs.writeFileSync(tmp,JSON.stringify({road:process.env.ROUTE||'ny23a',...viewport,quality,qs:[/wreck=/.test(process.env.QS||'')?'':'wreck=1',process.env.QS].filter(Boolean).join('&'),...(process.env.FIRST?{first:true}:{}),items}));fs.renameSync(tmp,path.join(house,'in',name));orders.push({t,name,files,isFilm})
  }
  console.log('studio: '+orders.length+' orders')
  for(const o of orders){
    const file=path.join(house,'out',o.name);for(let n=0;!fs.existsSync(file);n++){if(n>3600){console.log('no answer for '+o.t.name);return 1}await pause(500)}
    await pause(60);const a=JSON.parse(fs.readFileSync(file,'utf8')),parts=[],faults=[],tag=o.t.name.padEnd(20)
    for(const e of a.errors){const m=e.match(/^CRASH-DATA (\d+) ([\s\S]*)$/);if(m)parts[+m[1]]=m[2];else faults.push(e)}
    let W={steps:[]};try{W=JSON.parse(parts.join(''))}catch(e){faults.push('no numbers: '+parts.length+' pieces')}
    if(W.start?.error)console.log(o.t.name+': '+W.start.error)
    if(o.isFilm)console.log(tag,'film '+JSON.stringify(W.start).replace(/"/g,''))
    else if(W.start?.target?.q)console.log(tag,'into '+JSON.stringify(W.start.target.q).replace(/"/g,''))
    for(const s of W.steps)console.log(tag,JSON.stringify(s).replace(/["{}]/g,'').replace(/,/g,'  '))
    if(W.end)racconta(o.t,W.end)
    if(faults.length){bad=1;console.log(tag,'ERRORS: '+faults.join('\n'))}
    const list=o.files.map((f,i)=>f+'='+o.t.t[i].toFixed(2)+' s'+(W.steps[i]?', '+(o.isFilm?W.steps[i].v:(W.steps[i].v*3.6).toFixed(0))+' km/h'+(o.isFilm?', m '+W.steps[i].d:''):'')).filter((f,i)=>fs.existsSync(o.files[i]))
    if(!dry&&list.length&&process.env.SHEET!=='0')execFileSync(process.execPath,[path.resolve(import.meta.dirname,'sheet.mjs'),path.join(out,o.t.name+'.jpg'),'4','640',...list],{stdio:'ignore'})
  }
  return bad
}
function racconta(test,end){
  console.log(test.name.padEnd(20),'hits [t,dv,kind,with,closing] '+JSON.stringify(end.hits))
  if(end.stalls.length)console.log(test.name.padEnd(20),'slow draws and new programs [t,ms,names] '+JSON.stringify(end.stalls).replace(/"/g,''))
  console.log(test.name.padEnd(20),'panels',end.loose||'none',end.altri.length?'other car '+JSON.stringify(end.altri).replace(/"/g,''):'')
  console.log(test.name.padEnd(20),'peak '+JSON.stringify(end.peak).replace(/"/g,'')+` wear ${end.wear} engine ${end.engine} tyres ${end.tyres.join('/')} dents ${end.dents}${end.back!=null?' back on the road after '+end.back+' s':''}${end.finite?'':'  NOT FINITE'}`)
}
// Only with STUDIO=1. The crash programs are left out of the pages of the studio unless they are loaded with wreck=1: the first blow would hold them up for two minutes.
if(process.env.STUDIO&&!process.env.OWN&&!process.env.PROFILE&&!process.env.AMD&&!process.env.FULL&&open()&&tests.every(t=>!/^(scena|elenco)/.test(t)))process.exit(await inStudio())
// AMD=1: on the graphics built into the processor, which has a line of its own. Slow and plain, but enough to
// see whether everything works; QUALITY is 1 then.
// The scenes of the trailer: the very call the film uses, one picture every so often on the clock of the film.
async function film(page,test,errors){
  const start=await page.evaluate(FILMA,test)
  console.log(test.name.padEnd(20),'film '+JSON.stringify(start).replace(/"/g,''))
  const files=[]
  for(const at of test.t){
    const q=await page.evaluate(GIRA,at)
    if(!dry){const file=path.join(out,test.name+'-'+String(Math.round(at*1000)).padStart(4,'0')+'.png');await page.screenshot({path:file});files.push(file+'='+at.toFixed(2)+' s, '+q.v+' km/h, m '+q.d)}
  }
  await page.evaluate(()=>{window.lab.m.cut(window.app)})
  if(files.length&&process.env.SHEET!=='0')execFileSync(process.execPath,[path.resolve(import.meta.dirname,'sheet.mjs'),path.join(out,test.name+'.jpg'),'4','640',...files],{stdio:'ignore'})
}
const amd=!!process.env.AMD,PORT=await port(),errors=[]
if(amd)process.env.QUALITY??='1'
const lab=amd?await (await import('./weak.mjs')).weak({size:viewport.width+'x'+viewport.height,road:process.env.ROUTE||'ny23a',qs:'test=1&samples=1&lite='+(process.env.LITE||0)+(process.env.QS?'&'+process.env.QS:''),ready:false}):null
const free=amd?()=>{}:await gpu('shared')
const browser=amd?{close:()=>lab.close()}:await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']})
try{
  const page=lab?.page??await browser.newPage({viewport,deviceScaleFactor:1})
  page.on('console',m=>{const s=m.text();if(m.type()==='error'||m.type()==='warning'&&process.env.WARN&&!/warning X(4000|3595|4008|3557|3570)/.test(s))errors.push(s.slice(0,700))})
  page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,900)))
  if(!amd)await page.goto(`http://localhost:${PORT}/?test=1&samples=4${process.env.ROUTE?'&route='+process.env.ROUTE:''}${/wreck=/.test(process.env.QS||'')?'':'&wreck=1'}${process.env.QS?'&'+process.env.QS:''}`)
  try{await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:amd?420000:300000})}
  catch(e){console.log('the page did not load: '+[...new Set(errors)].slice(0,8).join('\n'));throw e}
  await page.addScriptTag({url:'/tools/still.js'})
  // (BEFORE=<module>: its default function gets the fresh page first, for what must be the very first crash)
  if(process.env.BEFORE)await (await import(pathToFileURL(path.resolve(process.env.BEFORE)).href)).default(page).catch(e=>console.log('BEFORE failed: '+String(e).slice(0,400)))
  await page.evaluate(PREPARA,process.env.QUALITY!=null?Number(process.env.QUALITY):null)
  for(const text of tests){
    const test=parse(text)
    if(test.kind==='scena'){
      const list=await page.evaluate(async t=>{
        const {game:g,app,lab}=window;await window.still(t.d,'afternoon',0,null,1.38)
        const o=lab.T.roadPoint(t.d,0),R=t.r??40,out=new Map(),v=new o.constructor(),path=m=>{let s=m.name||m.type;for(let p=m.parent;p&&p!==g.scene;p=p.parent)s=(p.name||p.type)+' / '+s;return s}
        g.scene.traverseVisible(m=>{
          if(!m.isMesh&&!m.isInstancedMesh)return
          const G=m.geometry,p=G.attributes.position;if(!p)return
          let n=0
          if(m.isInstancedMesh)for(let i=0;i<m.count;i++){v.fromArray(m.instanceMatrix.array,i*16+12).applyMatrix4(m.matrixWorld);if(Math.hypot(v.x-o.x,v.z-o.z)<R)n++}
          else if(G.isInstancedBufferGeometry)n=G.instanceCount
          else for(let i=0;i<p.count;i+=Math.ceil(p.count/4000)){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);if(Math.hypot(v.x-o.x,v.z-o.z)<R)n++}
          if(!n)return
          const k=path(m),e=out.get(k)||{n:0,meshes:0,tris:0,attr:Object.keys(G.attributes).join(' '),kind:m.isInstancedMesh?'instanced':G.isInstancedBufferGeometry?'gpu':'mesh'}
          e.n+=n;e.meshes++;e.tris+=(G.index?.count??p.count)/3;out.set(k,e)
        })
        return [...out].map(([k,e])=>k+'  ['+e.kind+' x'+e.meshes+', '+Math.round(e.tris)+' tris, near '+e.n+'] '+e.attr)
      },test)
      console.log('--- '+test.name+'\n'+list.join('\n'));continue
    }
    // elenco@d,r=80: what the register of solids knows there (src/forme.js reads it out of the meshes)
    if(test.kind==='elenco'){
      const r=await page.evaluate(async t=>{
        const {game:g,app,lab}=window,s=app.state,X=g.crashes.solidi;await window.still(t.d,'afternoon',0,null,1.38)
        let n=0,most=0,sum=0;const t0=performance.now()
        for(let i=0;i<6000;i++){const a=performance.now(),w=X.update(t.d,true),b=performance.now()-a;sum+=b;most=Math.max(most,b);n++;if(!w&&i>60)break}
        const seen=new Set(),out=[],q0={};for(const l of X.map.values())for(const q of l){if(seen.has(q)||q.kind!=='cosa'&&q.kind!=='casa')continue;seen.add(q);const o=(await import('/src/solidi.js')).stazione(q.x,q.z,q.d??t.d,{});if(Math.abs(o.d-t.d)>(t.r??80))continue;q0[q.kind]=(q0[q.kind]||0)+1;if(q.kind==='cosa')out.push([o.d,q.tipo+' '+q.what+' d '+o.d.toFixed(1)+' l '+o.l.toFixed(1)+' h '+(q.y1-q.g).toFixed(2)+' from '+(q.y0-q.g).toFixed(2)+' '+(q.hx?(2*q.hx).toFixed(2)+'x'+(2*q.hz).toFixed(2):'r '+q.r.toFixed(2))+' m '+q.m.toFixed(0)+' hold '+q.hold.toFixed(0)+' tris '+q.tris+' codes '+[...q.codici].map(v=>v.join(':')).join(' ')])}
        return {steps:n,most:+most.toFixed(2),mean:+(sum/n).toFixed(3),count:q0,list:out.sort((a,b)=>a[0]-b[0]).map(v=>v[1])}
      },test)
      console.log('--- '+test.name,'steps',r.steps,'longest',r.most,'ms, mean',r.mean,JSON.stringify(r.count)+'\n'+r.list.join('\n'));continue
    }
    if(test.kind==='film'){await film(page,test,errors);continue}
    const start=await page.evaluate(AVVIA,test)
    if(start.error){console.log(test.name+': '+start.error);continue}
    if(start.target?.q)console.log(test.name.padEnd(20),'into '+JSON.stringify(start.target.q).replace(/"/g,''))
    const files=[]
    // PROFILE=1: which functions hold the frame of the blow
    const cdp=process.env.PROFILE?await page.context().newCDPSession(page):null
    if(cdp){await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:400});await cdp.send('Profiler.start')}
    for(const at of test.t){
      const state=await page.evaluate(PASSO,at)
      console.log(test.name.padEnd(20),JSON.stringify(state).replace(/["{}]/g,'').replace(/,/g,'  '))
      if(!dry){const file=path.join(out,`${test.name}-${String(Math.round(at*1000)).padStart(4,'0')}.png`);await page.screenshot({path:file});files.push(`${file}=${at.toFixed(2)} s, ${(state.v*3.6).toFixed(0)} km/h`)}
    }
    if(cdp){
      const {profile}=await cdp.send('Profiler.stop'),by=new Map(),up=new Map(),node=new Map(profile.nodes.map(n=>[n.id,n]));for(const n of profile.nodes)for(const c of n.children??[])up.set(c,n.id)
      // stretches of the same leaf function, the longest ones with who called it
      const dt=profile.timeDeltas,runs=[];let last=null
      profile.samples.forEach((s,i)=>{const n=node.get(s).callFrame,k=n.functionName;if(last&&last.s===s)last.ms+=dt[i]/1000;else{last={s,k,ms:dt[i]/1000};runs.push(last)}
        if(/^\((idle|root)\)$/.test(k))return
        const chain=[];for(let q=s;q!=null&&chain.length<7;q=up.get(q)){const c=node.get(q).callFrame;if(c.functionName!=='(root)')chain.push((c.functionName||'anon')+(c.url?'@'+c.url.replace(/.*\//,'').replace(/\?.*/,'')+':'+(c.lineNumber+1):''))}
        last.chain=chain.join(' < ');by.set(last.chain,(by.get(last.chain)??0)+dt[i]/1000)})
      console.log(test.name.padEnd(20),'longest calls: '+runs.filter(r=>r.chain&&!/^\(program\)$/.test(r.k)).sort((a,b)=>b.ms-a.ms).slice(0,7).map(r=>Math.round(r.ms)+' ms '+r.chain).join('\n                     ')+'\n                     sums: '+[...by].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>Math.round(v)+' ms '+k).join('\n                     '))
    }
    const end=await page.evaluate(FINE)
    racconta(test,end)
    if(files.length&&process.env.SHEET!=='0')execFileSync(process.execPath,[path.resolve(import.meta.dirname,'sheet.mjs'),path.join(out,test.name+'.jpg'),'4','640',...files],{stdio:'ignore'})
  }
}finally{await browser.close();free()}
if(errors.length){console.log('ERRORS:\n'+[...new Set(errors)].join('\n'));process.exitCode=1}
