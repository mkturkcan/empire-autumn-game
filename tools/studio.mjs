// The photo studio: a few loaded pages take the stills of everybody. One page per road loads the game once and serves every order that is waiting
// for that road, instead of every tool loading the whole game for itself (on Dec 22 forty jobs did so and each waited 20 minutes).
//   node tools/studio.mjs [workers]        the service, until temp/studio/stop exists
// tools/shot.mjs is its customer. An own order: a file temp/studio/in/<name>.json (write it elsewhere, then rename), the answer comes to
// temp/studio/out/<name>.json {ok,lines,errors,seconds}:
//   {"road":"ny73","width":1920,"height":1080,"quality":null,"qs":"","items":[
//     {"d":3900,"style":"afternoon","view":0,"weather":3,"l":1.38,"yaw":0,"file":"C:/…/a.png","crop":[x,y,w,h]},
//     {"d":3900,"cam":{"at":[x,y,z],"to":[x,y,z],"fov":40},"file":"…"},                     a free camera, car hidden (car:true shows it)
//     {"d":3900,"side":[ahead,right,up,yaw,pitch,fov],"file":"…"},                          the same, seen from the road at d
//     {"d":3900,"js":"code of an async function (app,game,still,item)","file":"…"},         runs instead of the still; 'await still(d,style,view,null,l)' takes it
//     {"d":3900,"burst":12,"speed":25,"file":"…"},                                          then drives on and saves 12 frames of 1/60 s as <file>-b0…
//     {"d":3900,"weather":2,"ms":["Falesia","Lettiera|Foglie",{"name":"beams","off":"code (app,game)","on":"code"}],"n":40}]}   what these parts cost the card
// The page is always loaded after the order was made, so it shows what was saved by then. Orders with js come last on a page.
import fs from 'node:fs'
import path from 'node:path'
process.env.LEAN??='1'
const {gpu,port,chrome}=await import('./gpu.mjs')
const root=path.resolve(import.meta.dirname,'..'),home=path.join(root,'temp/studio'),[box,desk,out]=['in','work','out'].map(d=>path.join(home,d))
for(const d of [box,desk,out])fs.mkdirSync(d,{recursive:true})
const WORKERS=+(process.argv[2]||3),sleep=ms=>new Promise(r=>setTimeout(r,ms)),now=()=>new Date().toTimeString().slice(0,8),say=t=>{const l=now()+' '+t;console.log(l);fs.appendFileSync(path.join(home,'studio.log'),l+'\n')}
const stop=()=>fs.existsSync(path.join(home,'stop'))
const child=!!process.env.NTH;process.setMaxListeners(0)
// What was left on the desk by a service that ended goes back into the box.
if(!child){fs.rmSync(path.join(home,'stop'),{force:true});for(const f of fs.readdirSync(home))if(/^page-/.test(f))fs.rmSync(path.join(home,f),{force:true})}
if(!child)for(const f of fs.readdirSync(desk))try{fs.renameSync(path.join(desk,f),path.join(box,f))}catch{}
const pulse=setInterval(()=>{try{fs.writeFileSync(path.join(home,'alive'),String(process.pid))}catch{}},4000);fs.writeFileSync(path.join(home,'alive'),String(process.pid))
const waiting=()=>fs.readdirSync(box).filter(f=>f.endsWith('.json')).map(f=>{try{const p=path.join(box,f),o=JSON.parse(fs.readFileSync(p,'utf8'));o.name=f;o.at=fs.statSync(p).mtimeMs;o.key=[o.road||'ny23a',o.qs||'',o.hud?'hud':''].join('|');return o}catch{return null}}).filter(Boolean)
// Two workers never load the same road at once.
const seat=k=>path.join(home,'page-'+k.replace(/[^\w=.-]+/g,'_').slice(0,80)),alive=pid=>{try{process.kill(pid,0);return true}catch(e){return e.code==='EPERM'}}
const taken=k=>{try{const p=+fs.readFileSync(seat(k),'utf8');if(p===process.pid||p&&!alive(p)){fs.rmSync(seat(k),{force:true});return false}return true}catch{return false}},sit=k=>{try{fs.writeFileSync(seat(k),String(process.pid),{flag:'wx'});return true}catch{return false}}
// The next page: the road whose orders have waited longest in sum; everybody who wants it comes along.
const claim=()=>{
  const g=new Map();for(const o of waiting()){if(!g.has(o.key))g.set(o.key,[]);g.get(o.key).push(o)}
  const best=[...g].map(([k,l])=>[k,l,l.reduce((a,o)=>a+45e3+Date.now()-o.at,0)+(l.some(o=>o.first)?1e9:0)]).filter(([k])=>!taken(k)).sort((a,b)=>b[2]-a[2])[0]
  if(!best||!sit(best[0]))return null
  const mine=best[1].filter(o=>{try{fs.renameSync(path.join(box,o.name),path.join(desk,o.name));return true}catch{return false}})
  if(mine.length)return {key:best[0],orders:mine}
  fs.rmSync(seat(best[0]),{force:true});return null
}
const answer=(o,a)=>{const t=path.join(home,o.name+'.tmp');fs.writeFileSync(t,JSON.stringify(a));fs.renameSync(t,path.join(out,o.name));fs.rmSync(path.join(desk,o.name),{force:true})}
// ---- In the page ----
const prepare=()=>{
  const {game}=window,place=game.positionCamera.bind(game)
  game.positionCamera=function(s,orbit){
    place(s,orbit);const c=window.__cam;if(!c)return;game.car.visible=!!c.car // (no camera: the game decides, the seat hides the body)
    const cam=game.camera;cam.near=.05;cam.fov=c.fov||50;if(cam.view?.enabled)cam.clearViewOffset()
    cam.position.set(...c.at);cam.up.set(0,1,0);cam.lookAt(...c.to);cam.updateProjectionMatrix();cam.updateMatrixWorld();game.u.eyePos.value.copy(cam.position)
  }
}
const take=async item=>{
  const {app,game}=window,{d=0,style='afternoon',view=0,weather=3,l=1.38,yaw=0,cam=null,side=null,q=null,js=null}=item
  app.prefs.quality=Math.min(q??99,(await import('/src/fidelity.js')).profiles.length-1)
  app.prefs.dynamic=false;app.plan=null;app.quality()
  game.rig.weather=weather;if(game.look){game.look.angle=yaw*Math.PI/180;game.look.enabled=!!yaw}
  window.__cam=cam&&{...cam,car:item.car}
  if(side){
    // ahead, right and up from the middle of the road at d; yaw to the right, pitch up, in degrees
    const {roadPoint,point}=await import('/src/route.js'),at=(e,r)=>{const p=(roadPoint||point)(e,r);return [p.x,p.y,p.z]},[a=0,r=0,u=1.5,y=0,p=0,fov=50]=side,o=at(d+a,r),f=at(d+a+2,r),h=Math.atan2(f[2]-o[2],f[0]-o[0])+y*Math.PI/180,k=Math.cos(p*Math.PI/180)
    const eye=[o[0],o[1]+u,o[2]];window.__cam={at:eye,to:[eye[0]+Math.cos(h)*k*9,eye[1]+Math.sin(p*Math.PI/180)*9,eye[2]+Math.sin(h)*k*9],fov,car:item.car}
  }
  if(js)await new (Object.getPrototypeOf(async()=>{}).constructor)('app','game','still','item',js)(app,game,window.still,item)
  else await window.still(d,style,view,null,l)
}
// What a part of the picture costs the card: driving frames in turn with everything and without one of the parts, timed by the card itself. Other
// jobs run beside it, so the lowest quarter counts. A part is a pattern for names of objects or materials, or a piece of code that switches it.
const measure=async item=>{
  const {app,game}=window,{d=0,style='afternoon',view=0,l=1.38,ms=[],n=40,speed=25}=item,s=app.state,gl=game.r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2'),info=game.r.info
  if(!ext)return ['no timer on this page']
  await window.still(d,style,view,null,l)
  const code=c=>new Function('app','game',c).bind(null,window.app,window.game),parts=[{name:'all'},...ms.map(m=>{
    if(typeof m==='object')return {name:m.name||'part',off:code(m.off||''),on:code(m.on||'')}
    const re=new RegExp(m,'i');let list=[]
    return {name:m,off(){list=[];game.scene.traverse(o=>{if((o.isMesh||o.isPoints||o.isLine)&&(re.test(o.name||'')||[o.material].flat().some(x=>re.test(x?.name||'')))){list.push([o,o.layers.mask]);o.layers.mask=0}});this.count=list.length},on(){for(const [o,k] of list)o.layers.mask=k}}
  })],auto=info.autoReset;info.autoReset=false
  const frame=()=>{s.d+=speed/60;s.time=(s.time||0)+1/60;s.vel=speed;game.draw(s,s.time)},from=s.d
  for(let i=0;i<24;i++)frame()
  for(let i=0;i<n;i++)for(const p of i%2?[...parts].reverse():parts){
    if(s.d>from+90)s.d=from
    p.off?.();const q=gl.createQuery();info.reset()
    try{gl.beginQuery(ext.TIME_ELAPSED_EXT,q);frame();gl.endQuery(ext.TIME_ELAPSED_EXT)}finally{p.on?.()}
    p.tri=(p.tri||0)+info.render.triangles/n;p.calls=(p.calls||0)+info.render.calls/n
    for(let k=0;k<600&&!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE);k++)await new Promise(r=>setTimeout(r,1))
    if(!gl.getParameter(ext.GPU_DISJOINT_EXT))(p.t??=[]).push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q)
  }
  info.autoReset=auto
  const at=(p,k)=>[...p.t||[NaN]].sort((a,b)=>a-b)[Math.floor((p.t?.length||1)*k)],[all]=parts,e=game.optics?.size||{},out=[`ms d${d} view ${view} weather ${game.rig.weather} preset ${app.prefs.quality} ${gl.drawingBufferWidth}x${gl.drawingBufferHeight}: whole frame lowest quarter ${at(all,.25).toFixed(2)} (tenth ${at(all,.1).toFixed(2)}, median ${at(all,.5).toFixed(2)}), ${(all.tri/1e6).toFixed(2)} M triangles, ${all.calls.toFixed(0)} draws`]
  for(const p of parts.slice(1))out.push(`   ${p.name}: ${(at(all,.25)-at(p,.25)).toFixed(2)} ms (tenth ${(at(all,.1)-at(p,.1)).toFixed(2)}, median ${(at(all,.5)-at(p,.5)).toFixed(2)}), ${((all.tri-p.tri)/1e3).toFixed(0)} k triangles, ${(all.calls-p.calls).toFixed(0)} draws${p.count===0?'  NOTHING of that name in the scene':''}`)
  return out
}
const lost=new Map()
const serve=async(page,o,errors)=>{
  const t0=Date.now(),lines=[],bad=[];errors.length=0
  try{
    const size={width:o.width||1920,height:o.height||1080},v=page.viewportSize();if(v.width!==size.width||v.height!==size.height){await page.setViewportSize(size);await sleep(120)}
    for(const item of o.items){
      const t=Date.now()
      try{
        await page.evaluate(take,{q:o.quality??null,...item})
        if(item.ms)lines.push(...await page.evaluate(measure,item))
        if(item.file){
          fs.mkdirSync(path.dirname(item.file),{recursive:true});const jpg=/\.jpe?g$/.test(item.file),opt=jpg?{type:'jpeg',quality:item.jpeg||90}:{}
          await page.screenshot({path:item.file,timeout:120000,...opt})
          if(item.crop)await page.screenshot({path:item.file.replace(/(\.\w+)$/,'-crop$1'),timeout:120000,...opt,clip:{x:item.crop[0],y:item.crop[1],width:item.crop[2],height:item.crop[3]}})
          lines.push(item.file+' '+(Date.now()-t)+'ms')
          for(let k=0;k<(item.burst||0);k++){
            await page.evaluate(({k,v})=>{const {app,game}=window,s=app.state;if(k===0)for(let i=0;i<30;i++){s.d+=v/60;s.time=(s.time||0)+1/60;s.vel=v;game.draw(s,s.time)}s.d+=v/60;s.time+=1/60;s.vel=v;game.draw(s,s.time)},{k,v:item.speed||25})
            await page.screenshot({path:item.file.replace(/(\.\w+)$/,`-b${k}$1`),timeout:120000,...opt})
          }
        }
      }catch(e){bad.push((item.file||item.d)+': '+String(e.stack||e).replace(/\x1b\[\d*m/g,'').slice(0,500))}
    }
  }catch(e){bad.push(String(e).slice(0,400))}
  // (the card ran out of memory and the page lost its picture: a fresh page takes this order and the rest, twice at most)
  if(/context was destroyed|reading '(prefs|quality)'/.test(bad.join(' '))||await page.evaluate(()=>!!document.getElementById('world')?.getContext('webgl2')?.isContextLost()).catch(()=>true)){lost.set(o.name,(lost.get(o.name)||0)+1);if(lost.get(o.name)<3)return false;bad.push('the page lost its graphics context three times with this order')}
  answer(o,{ok:!bad.length,lines,errors:[...bad,...new Set(errors.slice(0,12))],seconds:(Date.now()-t0)/1000})
}
const worker=async n=>{
  let browser=null,rounds=0;const mine=fs.statSync(import.meta.filename).mtimeMs
  while(!stop()){
    // This file was changed: the next worker starts with the new one.
    if(child&&fs.statSync(import.meta.filename).mtimeMs!==mine)process.exit(0)
    const job=claim();if(!job){if(browser){await browser.close();browser=null}await sleep(700);continue}
    const [road,qs,hud]=job.key.split('|'),free=await gpu('shared',20*60e3,Date.now()-3*3600e3),t0=Date.now(),errors=[]
    let page=null,left=job.orders
    try{
      // Orders that came while this one waited for its turn come along: the page is not loaded yet.
      for(const o of waiting().filter(o=>o.key===job.key))try{fs.renameSync(path.join(box,o.name),path.join(desk,o.name));left.push(o)}catch{}
      const late=o=>Math.max(...o.items.map(i=>/startCourse|restart|menu|garage\(|sigla|competing|racing|crash|workbench|duo/i.test(i.js||'')?3:i.ms?2:i.js?1:0));left.sort((a,b)=>late(a)-late(b)||a.at-b.at) // (races, menus and crashes last: they leave the page in another state)
      browser??=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']})
      page=await browser.newPage({viewport:{width:left[0].width||1920,height:left[0].height||1080},deviceScaleFactor:1})
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});page.on('pageerror',m=>errors.push(String(m.stack||m).slice(0,700)))
      // The page writes down its own start (src/warmup.js calls this), for temp/studio/trace.
      await page.addInitScript(()=>{
        const t=window.__boot=[],W=WebGL2RenderingContext.prototype,name=new WeakMap(),made=new WeakMap(),old={};let now='';globalThis.__stradaBootTrace=(k,...a)=>t.push([Math.round(performance.now()),k,...a.map(String)])
        // Which programs are made when, and which call of the graphics interface keeps the page waiting (more than .15 s)
        const wrap=(k,f)=>{old[k]=W[k];W[k]=f(W[k])}
        wrap('shaderSource',f=>function(s,c){name.set(s,(c.match(/#define SHADER_NAME (.*)/)?.[1]||'?')+' '+c.length);return f.call(this,s,c)})
        wrap('attachShader',f=>function(p,s){made.set(p,(made.get(p)||'')+name.get(s)+' | ');return f.call(this,p,s)})
        wrap('linkProgram',f=>function(p){t.push([Math.round(performance.now()),'LINK',made.get(p)]);return f.call(this,p)})
        wrap('useProgram',f=>function(p){now=p&&made.get(p)||'';return f.call(this,p)})
        for(const k of ['getProgramParameter','getProgramInfoLog','getUniformLocation','getActiveUniform','getActiveAttrib','readPixels','clientWaitSync','finish','drawElementsInstanced','drawArraysInstanced','drawElements','drawArrays','texSubImage2D','texSubImage3D','texStorage3D','generateMipmap','bufferData','compileShader','getShaderParameter'])wrap(k,f=>function(...a){const b=performance.now(),x=f.apply(this,a),e=performance.now()-b;if(e>150)t.push([Math.round(b),'WAIT',k,Math.round(e),k.startsWith('getP')||k.startsWith('getA')||k==='getUniformLocation'?made.get(a[0])||now:now]);return x})
        window.__bootEnd=()=>{for(const k in old)W[k]=old[k]}
      })
      for(let attempt=0;;attempt++){
        errors.length=0
        try{
          await page.goto(`http://localhost:${await port()}/?test=1&samples=8&route=${road}${hud?'&hud=1':''}${qs?'&'+qs:''}`,{timeout:240000})
          await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:300000,polling:300});break
        }catch(e){
          // (a file that somebody has just half saved stops the start: once more after a moment)
          say(`${n}: ${road} did not start: ${String(e).slice(0,140)} | ${[...new Set(errors)].slice(0,2).join(' | ').slice(0,400)}`);if(attempt>=2)throw e;await sleep(9000)
        }
      }
      await page.addScriptTag({path:path.join(import.meta.dirname,'still.js')});await page.evaluate(prepare)
      const story=await page.evaluate(()=>(window.__bootEnd?.(),[...window.__boot,[Math.round(performance.now()),'ready']])).catch(()=>[]);let told=''
      try{
        fs.mkdirSync(path.join(home,'trace'),{recursive:true});fs.writeFileSync(path.join(home,'trace',road+'-'+now().replaceAll(':','')+'.json'),JSON.stringify(story))
        const at=k=>((story.find(e=>e[1]===k)?.[0]??0)/1e3).toFixed(0),start={},took=[];for(const [ms,k,l] of story){if(k==='queued')start[l]=ms;if(k==='linked')took.push([(ms-start[l])/1e3,l])}
        const last=Math.max(0,...story.filter(e=>e[1]==='linked').map(e=>e[0]))/1e3;told=` (programs from ${at('ready to link')} s to ${last.toFixed(0)} s, ${took.length} of them, longest ${took.sort((a,b)=>b[0]-a[0]).slice(0,3).map(([s,l])=>l+' '+s.toFixed(0)).join(', ')}; warmed ${at('warmed')} s, ready ${at('ready')} s)`
      }catch{}
      const up=Date.now();let k=0;for(;left.length;k++){if(await serve(page,left[0],errors)===false){say(`${n}: ${road} lost its graphics context at order ${k+1}, ${left.length} orders go back in line`);for(const o of left)try{fs.renameSync(path.join(desk,o.name),path.join(box,o.name))}catch{}left=[];break}left.shift();if(k%4===3)try{fs.utimesSync(path.join(root,'temp/gpu/shared-'+process.pid),new Date(Date.now()-16e4),new Date(Date.now()-16e4))}catch{}}
      say(`${n}: ${road}${qs?'?'+qs:''} loaded in ${((up-t0)/1000).toFixed(0)} s, ${k} orders in ${((Date.now()-up)/1000).toFixed(0)} s${told}`)
    }catch(e){for(const o of left)answer(o,{ok:false,lines:[],errors:['the page did not start: '+String(e).slice(0,300),...new Set(errors.slice(0,8))],seconds:(Date.now()-t0)/1000})}
    finally{fs.rmSync(seat(job.key),{force:true});await page?.close().catch(()=>{});rounds++;if(browser){await browser.close().catch(()=>{});browser=null}free()} // (closing hands the compiled programs on, tools/chrome.mjs)
  }
  await browser?.close()
}
if(child||WORKERS===1)await worker(process.env.NTH||1)
else{
  // One process per page: the turns at the card (temp/gpu) belong to processes.
  const {spawn}=await import('node:child_process'),kids=[]
  const start=i=>{const p=spawn(process.execPath,[import.meta.filename,'1'],{stdio:'inherit',windowsHide:true,env:{...process.env,NTH:String(i)}});kids[i]=p;p.on('exit',c=>{if(!stop()){say(`worker ${i} ended (${c}), a new one starts`);setTimeout(()=>start(i),1500)}})}
  for(let i=1;i<=WORKERS;i++)start(i)
  process.on('exit',()=>{for(const k of kids)k?.kill()});for(const q of ['SIGINT','SIGTERM'])process.on(q,()=>process.exit(0))
  while(!stop())await sleep(1000)
}
clearInterval(pulse);process.exit(0)
