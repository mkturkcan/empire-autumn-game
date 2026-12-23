// What the photographer does with its turn on the card (tools/foto.mjs starts it): every order in temp/*.json, those for the open road first.
//   {names:["neve","tornante:a,c"],w:1280,h:720,n:24,png:0,q:.92,page:[2560,1440],scale:1,suns:0,view:{...},ev:0,tag:"-4k",qs:"&lite=1"}   names as in tools/foto-list.js, after the colon the cameras (none: all)
//   {js:"...",road:"ny73",out:"x.jpg"}  code with (app,F), its answer goes into the log, reel.out into the file      {quit:1}  ends the turn
// Pictures: temp/<name>-<camera><tag>.jpg, and beside each a .json that says how it was made. Orders may come while it works; it waits LINGER s for more.
import fs from 'node:fs'
import path from 'node:path'
import {chrome,port} from './gpu.mjs'
import {prepare,kit,dead} from './film-stage.mjs'
const root=path.resolve(import.meta.dirname,'..'),home=path.join(root,'temp/'),inbox=path.join(home,'in'),out=path.join(home,'out')
const args=['--enable-gpu','--use-angle=d3d11','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--force-color-profile=srgb','--mute-audio']
const files=['src/posa.js','tools/foto-stage.js','tools/foto-list.js'].map(f=>path.join(root,f)),version=()=>'?v='+Math.round(Math.max(...files.map(f=>fs.statSync(f).mtimeMs)))
const open=async(browser,{road,w,h,qs='',errors})=>{
  const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(String(e).slice(0,300)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.addInitScript({path:path.join(import.meta.dirname,'film-clock.js')});await page.addInitScript(()=>{window.film.sound=0;try{localStorage.clear()}catch{}})
  await page.goto(`http://localhost:${process.env.PORT||await port()}/?diagnostics=1&relay=0&route=${road}${qs}`)
  await page.waitForFunction('window.app?.ready===true',null,{timeout:420000,polling:200});await page.evaluate(kit)
  await page.addStyleTag({content:'.bare #hud,.bare #overlay{visibility:hidden!important}'})
  // The camera and the list always come from the working tree, the game from the copy that is served there (only from here on: a road loads faster without).
  const base=`http://localhost:${process.env.PORT||await port()}`
  await page.route(u=>['/src/posa.js','/tools/foto-stage.js','/tools/foto-list.js'].includes(u.pathname),async r=>{
    const p=new URL(r.request().url()).pathname,three=(await (await fetch(base+p)).text()).match(/from\s*"([^"]*three[^"]*)"/)?.[1]
    await r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(root,p.slice(1)),'utf8').replace(/from 'three'/g,()=>`from "${three??'three'}"`)})
  })
  return page
}
// ---- In the page ----
const begin=async({name,v})=>{
  const {app}=window,m=await import('/tools/foto-stage.js'+v),{shots}=await import('/tools/foto-list.js'+v),{Posa}=await import('/src/posa.js'+v)
  if(!window.F||window.Fv!==v){window.F?.posa.dispose();window.F=new m.Foto(app,Posa);window.Fv=v}
  film.mute=true;await window.F.open(shots[name]);return Object.keys(shots[name].cams)
}
const one=async({name,cam,v,o})=>{
  const {shots}=await import('/tools/foto-list.js'+v),F=window.F
  const r=await F.take(shots[name].cams[cam],o),kinds=o.png?[['png','image/png'],['jpg','image/jpeg',o.q??.95]]:[['jpg','image/jpeg',o.q??.92]],get=kinds.map(([,...a])=>F.blob(...a)) // (page: the very same picture once more in the size of the page, only made smaller)
  if(o.page){const c=new OffscreenCanvas(...o.page),x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(F.r.domElement,0,0,...o.page);kinds.push(['page.jpg']);get.push(c.convertToBlob({type:'image/jpeg',quality:.93}).then(b=>b.arrayBuffer()).then(b=>new Uint8Array(b)))}
  const all=await Promise.all(get);window.reel.all=all
  return {...r,files:kinds.map(([e],i)=>[e,all[i].length]),size:[F.r.domElement.width,F.r.domElement.height],how:String(shots[name].cams[cam])}
}
export async function run(say){
  fs.mkdirSync(inbox,{recursive:true});fs.mkdirSync(out,{recursive:true})
  // (a lock that is older than 15 minutes counts as gone: tools/gpu.mjs)
  const lock=path.join(root,'temp/gpu/shared-'+process.pid),fresh=setInterval(()=>{try{if(fs.existsSync(lock)){const t=Date.now()/1e3-240;fs.utimesSync(lock,t,t)}}catch{}},5*60e3);fresh.unref()
  const jobs=[],LINGER=+(process.env.LINGER??40)*1e3;let quit=false,browser=null,page=null,road='',kind='',size='',errors=[],idle=Date.now()
  const list=async()=>(await import('./foto-list.js'+version())).shots
  const look=async()=>{
    for(const f of fs.readdirSync(inbox).filter(f=>f.endsWith('.json')).sort()){
      const file=path.join(inbox,f);let o;try{o=JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){if(Date.now()-fs.statSync(file).mtimeMs<2e3)continue;say('order not read',f,String(e).slice(0,200));fs.rmSync(file);continue}
      fs.rmSync(file);if(o.quit){quit=true;continue}
      if(o.js){jobs.push({...o,w:o.w??1280,h:o.h??720});continue}
      const all=await list();for(const n of o.names??Object.keys(all)){const [name,cams]=n.split(':');if(!all[name]){say('no shot',name);continue}jobs.push({...o,name,cams:cams?.split(','),road:all[name].road,w:o.w??1280,h:o.h??720})}
    }
  }
  const shut=async()=>{if(browser){await browser.close().catch(()=>{});browser=page=null}}
  try{
    for(;;){
      await look()
      if(!jobs.length){if(quit||Date.now()-idle>LINGER)break;await new Promise(r=>setTimeout(r,300));continue}
      let i=jobs.findIndex(j=>j.road===road&&kind===(j.qs??'')&&size===j.w+'x'+j.h);if(i<0)i=jobs.findIndex(j=>j.road===road&&kind===(j.qs??''));if(i<0)i=0
      const [j]=jobs.splice(i,1),want=j.w+'x'+j.h,t0=Date.now(),sec=()=>((Date.now()-t0)/1e3).toFixed(0)+' s'
      try{
        if(!page||j.road!==road||kind!==(j.qs??'')){await shut();errors=[];road=j.road;kind=j.qs??'';size=want;browser=await chrome({args});page=await open(browser,{road,w:j.w,h:j.h,qs:j.qs,errors});say(road,want+kind,'is open',sec())}
        else if(size!==want){await page.setViewportSize({width:j.w,height:j.h});size=want;await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[j.w,j.h],{timeout:20000,polling:100});say('now',want)}
        if(j.js){
          say(JSON.stringify(await page.evaluate(js=>new Function('app','F','return (async()=>{'+js+'})()')(window.app,window.F),j.js)))
          if(j.out){const n=await page.evaluate(()=>reel.out.length),part=[];for(let a=0;a<n;a+=24e6)part.push(Buffer.from(await page.evaluate(([a,b])=>reel.piece(a,b),[a,Math.min(n,a+24e6)]),'base64'));fs.writeFileSync(path.join(out,j.out),Buffer.concat(part))} // (what the code has put into reel.out)
          idle=Date.now();continue
        }
        const v=version(),shot=(await list())[j.name],{clip={}}=shot,build=JSON.stringify(shot.build??null),more=JSON.stringify(shot.more??{})
        const c={sky:shot.sky,weather:shot.weather,car:shot.car,from:Math.max(5,(shot.pose?.d??shot.d)-(shot.pose?0:(shot.v??0)*(shot.lead??1.2))),v:shot.pose?0:shot.v,settle:1800,traffic:shot.traffic,race:shot.race,clock:shot.clock,...clip,
          run:`await (await import('/tools/foto-stage.js${v}')).dress(app,${build},${more});`+(clip.run??'')}
        if(shot.page){
          const file=path.join(out,`${j.name}-a${j.tag??''}.jpg`);c.run='';c.page=shot.page;c.ui=1;await page.evaluate(prepare,{clip:c})
          for(let k=0;k<(shot.at??2)*60;k++)await page.evaluate(()=>film.step(1000/60))
          await page.screenshot({path:file,type:'jpeg',quality:Math.round((j.q??.93)*100)});fs.writeFileSync(file.replace(/jpg$/,'json'),JSON.stringify({when:new Date().toISOString(),...shot,cams:undefined,size:[j.w,j.h],how:'the running game, one drawing, screenshot of the page with its signs'},null,1));say(' ',path.basename(file),sec())
          await page.evaluate(()=>film.stop());idle=Date.now();continue
        }
        // (calm: the lamps of the duty cars burn steadily, as for everybody who has asked his computer for less motion)
        await page.emulateMedia({reducedMotion:shot.calm?'reduce':null})
        const p=await page.evaluate(prepare,{clip:c}),cams=await page.evaluate(begin,{name:j.name,v});say(j.name,'stands at',p.d,sec())
        if(shot.play){
          // The running game as the player has it, no photo mode: its own frames, its own camera and signs, a screenshot of the page.
          const file=path.join(out,`${j.name}-a${j.tag??''}.jpg`),r=await page.evaluate(async()=>{film.mute=false;for(let i=0;i<6;i++)await film.step(1000/60);film.mute=true;const s=app.state,c=app.game.r.domElement;return {d:+s.d.toFixed(1),v:+(s.vel*2.237).toFixed(0)+' mph',size:[c.width,c.height]}})
          await page.screenshot({path:file,type:'jpeg',quality:Math.round((j.q??.93)*100)});const {cams:_,...rest}=shot;fs.writeFileSync(file.replace(/jpg$/,'json'),JSON.stringify({when:new Date().toISOString(),...rest,ready:shot.ready&&String(shot.ready),...r,copy:'port '+(process.env.PORT??''),quality:'Cinematic',how:'the running game, no photo mode: screenshot of the page with its signs'},null,1))
          say(' ',path.basename(file),`d ${r.d} ${r.v} ${r.size.join('x')}`,sec());await page.evaluate(()=>{window.F?.close();film.stop()});idle=Date.now();continue
        }
        for(const cam of j.cams??cams){
          const t1=Date.now(),o={n:j.n??24,scale:j.scale??1,suns:j.suns??0,view:j.view??null,ev:j.ev??0,look:j.look??shot.look??{},png:!!j.png,q:j.q,page:j.page}
          const r=await page.evaluate(one,{name:j.name,cam,v,o}),got=[]
          if(!shot.ui)for(const [i,[ext,bytes]] of r.files.entries()){await page.evaluate(i=>{reel.out=reel.all[i]},i);const part=[];for(let a=0;a<bytes;a+=24e6)part.push(Buffer.from(await page.evaluate(([a,b])=>reel.piece(a,b),[a,Math.min(bytes,a+24e6)]),'base64'));got.push([ext,Buffer.concat(part)])}
          const base=path.join(out,`${j.name}-${cam}${j.tag??''}`);if(shot.ui)await page.screenshot({path:base+'.jpg',type:'jpeg',quality:Math.round((j.q??.93)*100)});else for(const [ext,b] of got)fs.writeFileSync(base+(ext==='page.jpg'?'-':'.')+ext,b)
          const {cams:_,...rest}=shot;fs.writeFileSync(base+'.json',JSON.stringify({when:new Date().toISOString(),...rest,ready:shot.ready&&String(shot.ready),camera:r.how,...r,how:undefined,copy:'port '+(process.env.PORT??''),scans:process.env.LEAN&&!process.env.FULL?'half':'full',quality:'Cinematic',drawings:o.n,shutter:shot.shutter??0,scale:o.scale,suns:o.suns,view:o.view,seconds:+((Date.now()-t1)/1e3).toFixed(1)},null,1))
          say(' ',`${j.name}-${cam}${j.tag??''}`,`d ${r.d} l ${r.l} ${r.v} fov ${r.fov} focus ${r.focus} ${r.size.join('x')} of ${r.scene.join('x')}`,((Date.now()-t1)/1e3).toFixed(1)+' s')
        }
        const e=await page.evaluate(()=>{window.F?.close();film.stop();return film.errors.splice(0)});if(e.length)say(j.name,'ERRORS',[...new Set(e)].slice(0,3).join(' | '))
      }catch(e){
        say(j.name??'js','FAILED',String(e.stack||e).slice(0,900))
        if(!page||await dead(page))await shut();else await page.evaluate(()=>{window.F?.close();window.film.stop()}).catch(()=>{})
      }
      if(errors.length)say('PAGE',[...new Set(errors.splice(0))].slice(0,4).join(' | ').slice(0,900))
      idle=Date.now()
    }
  }finally{clearInterval(fresh);await shut()}
  say('done')
}
