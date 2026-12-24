// The menus and the race display in real Chrome, but without the game world: a
// stub draws nothing and a finished picture may lie behind. Photographs every
// page at every size, looks for text that overlaps or is cut off, and walks
// the menus with a made-up gamepad. A minute, and nothing of the GPU.
//   node tools/menu-sizes.mjs <outDir> [1280x720,...]     a size below 700 points is a phone: with touch, and its own rules for thumbs
// Env: ROADS=ny23a,whiteface (the longest names), BACK=<picture below the project folder>
//   CONTRAST=<picture>,<picture>,...: only the race display, over each of these pictures (tools/play.mjs
//   tour takes them with BACK=1): how clearly every text stands out from what lies around its letters
import {chromium} from 'playwright'
import {readFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {gpu,port} from './gpu.mjs'
const [out='temp/race/menus',list='1280x720,1920x1080,2560x1440,3840x2160,844x390,390x844']=process.argv.slice(2),sizes=list.split(',').map(s=>s.split('x').map(Number))
const roads=(process.env.ROADS||'ny23a,whiteface').split(','),back=process.env.BACK
mkdirSync(out,{recursive:true})
// The layout check is the one of play.mjs.
const play=readFileSync(fileURLToPath(new URL('./play.mjs',import.meta.url)),'utf8').replace(/\r\n/g,'\n')
const audit=Function('return '+play.slice(play.indexOf('page.evaluate(name=>{')+14,play.indexOf('\n},name)')+2))()
// The longest pace note of the six roads must leave the elevation strip free.
const note=()=>{
  const n=document.getElementById('paceNote'),b=n.querySelector('b'),was=[n.hidden,b.textContent],p=document.getElementById('profileBox').getBoundingClientRect()
  n.hidden=false;b.textContent='Right 4  ›  Left hairpin';const q=n.getBoundingClientRect();n.hidden=was[0];b.textContent=was[1]
  return q.width<50||p.width<50?['pace note or elevation strip is missing']:q.left<p.right&&q.top<p.bottom?['the pace note covers '+Math.round(p.right-q.left)+' px of the elevation strip']:[]
}
// In place of src/boot.js: the real app on a game that draws nothing (as in tests/road-menu.test.js).
const boot=`
import {Strada} from './main.js'
import {LightRig} from './light.js'
import {Glance} from './glance.js'
import {Renderer} from './renderer.js'
import {WorkTimer} from './driving-resolution.js'
import {racer,racerFor} from '/tools/racer.js'
const no=()=>{}
try{
  const a=window.app=new Strada(),world=document.getElementById('world')
  a.game={canvas:world,rig:new LightRig({}),look:new Glance(),data:{},cockpit:{repair:no},resize:no,crashes:{reset:no,impact:no},trails:{reset:no},leaves:{reset:no},nature:{density:1},draw:no,refine:no,
    setFidelity:Renderer.prototype.setFidelity,u:{...new LightRig({}).u,courseLine:{value:{set:no}}},sunCache:{},landscape:{configure:no},cubeTarget:{setSize:no},async changeCar(id){this.id=id},car:{setPaint:no,setDesign:no}}
  a.ready=true;a.workTimer=new WorkTimer({getExtension:()=>null});a.applyPrefs();a.hud.root.hidden=false
  document.getElementById('load').className='done';world.style.display='none'
  document.body.style.background='#4a4034 ${back?'url(/'+back.replace(/\\/g,'/')+') ':''}center/cover'
  window.drive=warp=>{const d=racer(racerFor('Dry'));a.robot=s=>s.countdown>0?{throttle:.6,brake:0,turn:0,hand:0}:d.controls(s,1/120);a.warp=warp}
  a.last=0;requestAnimationFrame(a.frame);window.uiReady=1
}catch(e){window.uiError=String(e.stack||e)}
`
const PORT=await port(),t0=Date.now(),bad=[],errors=[]
let road='',width=0,height=0,longest=0
// Two parts, so that a turn stays short: the menus with free driving, then a race from the lights to the replay.
const walk=part=>async page=>{
  const wait=ms=>page.waitForTimeout(ms),run=(f,x)=>page.evaluate(f,x),settled=()=>page.waitForFunction(()=>!window.app.taglio?.on&&!window.app.menu.cutting,null,{timeout:20000}).catch(()=>{}),act=async name=>{await run(n=>window.app.menu.act(n),name);await wait(60);await settled();await wait(120)}
  const title=()=>run(()=>window.app.menu.show('title')),still=()=>run(()=>{window.app.warp=1e-6})
  const shot=async name=>{
    await wait(120)
    // (on a phone long lists scroll, and there is no elevation strip)
    const phone=isPhone([width,height]);bad.push(...(await run(audit,road+' '+name)).filter(t=>!phone||!/outside the window/.test(t)));if(name==='split'&&!phone)bad.push(...(await run(note)).map(t=>road+' '+width+': '+t));await page.screenshot({type:'jpeg',quality:92,path:`${out}/${road}-${name}-${width}.jpg`})
  }
  if(part==='menus'){
    await run(()=>{const a=window.app;a.sigla.begin();a.menu.show('title')});await wait(700);await shot('title')
    for(const p of ['roads','settings','controls','routes']){await title();await act(p);await shot(p)}
    await act('course-1');await shot('course')
    // Free driving: no clock, no places, and so other shades behind the texts than in a race.
    await title();await act('driveNow');await run(()=>window.drive(6));await wait(1200);await still();return shot('free')
  }
  await run(()=>window.app.progress.learned('scuola')) // (the tutorial of a phone is in the picture of the free drive)
  await act('routes');await act('course-1')
  await run(()=>{window.app.prefs.difficulty=1;window.app.menu.act('courseRace');window.drive(1)});await wait(900);await still();await shot('lights')
  await run(()=>window.drive(12));await page.waitForFunction(()=>window.app.state.gateTimes?.length>0,null,{timeout:60000,polling:16});await still()
  // The longest text there is.
  await run(()=>window.app.hud.gate({label:'Split 1   00:21.328',big:'+12.84',note:'to D. Brennan',tone:'bad'},90));await wait(500);await shot('split')
  await run(()=>window.app.menu.show('pause'));await wait(500);await shot('pause')
  await run(()=>{window.app.menu.close();window.app.hud.splitTime=1;window.drive(12)})
  await page.waitForFunction(()=>window.app.menu.page==='finish',null,{timeout:90000,polling:50});await settled();await wait(500);await shot('finish')
  await page.keyboard.press('KeyC');await wait(1500);await shot('replay')
}
// Start page, sprint, pause, results, replay and the next sprint with the pad alone.
const pad=async page=>{
  const wait=ms=>page.waitForTimeout(ms),settled=()=>page.waitForFunction(()=>!window.app.taglio?.on&&!window.app.menu.cutting,null,{timeout:20000}).catch(()=>{}),at=async want=>{await settled();const m=await page.evaluate(()=>window.app.menu.page||'');if(m!==want)errors.push(road+', gamepad: expected page "'+(want||'driving')+'", got "'+(m||'driving')+'"')}
  await page.evaluate(()=>{
    const none=()=>({pressed:false,touched:false,value:0}),p=window.testPad={id:'Test pad',index:0,connected:true,mapping:'standard',timestamp:1,axes:[0,0,0,0],buttons:Array.from({length:17},none)}
    navigator.getGamepads=()=>[p]
    p.press=i=>{p.buttons[i]={pressed:true,touched:true,value:1};p.timestamp++;setTimeout(()=>{p.buttons[i]=none();p.timestamp++},90)}
    const a=window.app;a.robot=null;a.warp=1;a.sigla.begin();a.menu.show('title')
  })
  const press=async i=>{await page.evaluate(i=>window.testPad.press(i),i);await wait(260)},stick=async(y,axis=1)=>{await page.evaluate(([y,a])=>{window.testPad.axes[a]=y},[y,axis]);await wait(120);await page.evaluate(()=>{window.testPad.axes[0]=window.testPad.axes[1]=0});await wait(160)}
  await wait(200)
  // (the four drives come first on that page: down and across to the tile of the races)
  const on=()=>page.evaluate(()=>{const m=window.app.menu;return m.items?.[m.index]?.dataset.action}),trail=[await on()];for(const i of [13,15,15,12,15,15]){if(trail.at(-1)==='routes')break;await press(i);trail.push(await on())}if(trail.at(-1)!=='routes')errors.push(road+', gamepad: no way to the races: '+trail.join(' > '))
  await press(0);await at('routes');await press(0);await at('course');await press(1);await at('routes');await press(0);await at('course')
  await page.screenshot({type:'jpeg',quality:92,path:`${out}/${road}-pad-course.jpg`})
  await press(0);await at('');await wait(400);await press(9);await at('pause');await press(1);await at('')
  await page.evaluate(()=>window.drive(12));await page.waitForFunction(()=>window.app.menu.page==='finish',null,{timeout:90000,polling:50});await page.evaluate(()=>{window.app.robot=null;window.app.warp=1});await settled();await wait(300)
  await page.screenshot({type:'jpeg',quality:92,path:`${out}/${road}-pad-finish.jpg`})
  await press(3);await at('replay');await press(3);await at('replay');await page.screenshot({type:'jpeg',quality:92,path:`${out}/${road}-pad-replay.jpg`});await press(1);await at('finish')
  const was=await page.evaluate(()=>window.app.state.course)
  const list=await page.evaluate(()=>window.app.menu.items.map(e=>e.dataset.action)),want=list.includes('nextCourse')?'nextCourse':'quick'
  for(let i=0;i<list.length&&await on()!==want;i++)await stick(.9) // (where the player's next race is the next sprint anyway, the row on top says so)
  await press(0);await at('')
  const now=await page.evaluate(()=>window.app.state.course);if(now!==was+1)errors.push(road+', gamepad: "Next sprint" led from '+(was+1)+' to '+(now+1))
}
// Luminance contrast of every text (WCAG: 4.5 for small letters, 3 for large ones). The same frame with
// and without the letters gives their pixels; what lies within three pixels around them is the ground, shades
// included. The worst stretch of a text counts, as wide as one and a half letters.
const measure=async({a,b,k})=>{
  const read=async d=>{const i=new Image();i.src='data:image/png;base64,'+d;await i.decode();const c=new OffscreenCanvas(i.width,i.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);return x}
  const A=await read(a),B=await read(b),lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,lum=(p,i)=>.2126*lin(p[i])+.7152*lin(p[i+1])+.0722*lin(p[i+2]),out=[]
  for(const {name,x,y,w,h,size,bold} of window.marks){
    const m=Math.ceil(4*k),X=Math.max(0,Math.floor(x)-m),Y=Math.max(0,Math.floor(y)-m),W=Math.min(A.canvas.width-X,Math.ceil(w)+2*m),H=Math.min(A.canvas.height-Y,Math.ceil(h)+2*m)
    if(W<4||H<4)continue
    const p=A.getImageData(X,Y,W,H).data,q=B.getImageData(X,Y,W,H).data,la=new Float32Array(W*H),on=new Uint8Array(W*H)
    for(let i=0;i<W*H;i++){la[i]=lum(p,4*i);const d=Math.max(Math.abs(p[4*i]-q[4*i]),Math.abs(p[4*i+1]-q[4*i+1]),Math.abs(p[4*i+2]-q[4*i+2]));on[i]=d>34?la[i]<lum(q,4*i)?0:2:d>7?1:0} // darker than without the letters: their own edge, it is ground
    const step=Math.max(8,size*.9),r=Math.max(2,Math.round(3*k));let worst=99,where=0
    for(let x0=0;x0<W;x0+=step/2){
      const ink=[],ground=[],x1=Math.min(W,x0+step)
      for(let j=0;j<H;j++)for(let i=Math.floor(x0);i<x1;i++){
        const v=on[j*W+i];if(v===2){ink.push(la[j*W+i]);continue}
        if(v)continue
        let near=0;for(let dy=-r;dy<=r&&!near;dy++)for(let dx=-r;dx<=r;dx++){const ii=i+dx,jj=j+dy;if(ii>=0&&jj>=0&&ii<W&&jj<H&&on[jj*W+ii]===2){near=1;break}}
        if(near)ground.push(la[j*W+i])
      }
      if(ink.length<14*k*k||ground.length<6*k)continue // a full stop alone is no letter
      ink.sort((a,b)=>a-b);ground.sort((a,b)=>a-b)
      const I=ink[Math.floor(ink.length*.75)],G=ground[Math.floor(ground.length*.75)],c=(Math.max(I,G)+.05)/(Math.min(I,G)+.05)
      if(c<worst){worst=c;where=X+x0}
    }
    out.push({name,c:worst===99?0:+worst.toFixed(2),need:size>=24*k||bold&&size>=18.5*k?3:4.5,size:Math.round(size)})
  }
  return out
}
const contrast=pictures=>async page=>{
  const wait=ms=>page.waitForTimeout(ms),run=(f,x)=>page.evaluate(f,x)
  await run(()=>{const a=window.app;a.menu.show('title');a.prefs.difficulty=1;a.menu.act('routes');a.menu.act('course-1');a.menu.act('courseRace');window.drive(12)})
  await page.waitForFunction(()=>window.app.state.gateTimes?.length>0,null,{timeout:60000,polling:16});await run(()=>{window.app.warp=1e-6})
  await run(()=>window.app.hud.gate({label:'Split 1   00:21.328',big:'+12.84',note:'to D. Brennan',tone:'bad'},900));await wait(400)
  await run(()=>new Promise(r=>{window.app.frame=()=>{};requestAnimationFrame(()=>requestAnimationFrame(r))})) // the frame under way would hide the pace note again
  await run(()=>{
    const n=document.getElementById('paceNote');n.hidden=false;n.querySelector('b').textContent='Right 4  ›  Left 2';n.querySelector('small').textContent='198 ft'
    window.marks=[]
    const walk=document.createTreeWalker(document.getElementById('hud'),NodeFilter.SHOW_TEXT)
    while(walk.nextNode()){
      const e=walk.currentNode.parentElement,t=walk.currentNode.textContent.trim();if(!t||!e.checkVisibility({opacityProperty:true,visibilityProperty:true})||e.closest('#speed'))continue
      const g=document.createRange();g.selectNodeContents(walk.currentNode);const q=g.getBoundingClientRect(),c=getComputedStyle(e);if(q.width<2)continue
      window.marks.push({name:(e.closest('[id]')?.id||e.className||e.tagName)+' "'+t.slice(0,16)+'"',x:q.left,y:q.top,w:q.width,h:q.height,size:parseFloat(c.fontSize)*(e.closest('svg')?e.closest('svg').getBoundingClientRect().width/(e.closest('svg').viewBox.baseVal.width||1):1),bold:+c.fontWeight>=600})
    }
    const s=document.getElementById('speedFace').getBoundingClientRect();window.marks.push({name:'speed',x:s.left,y:s.top,w:s.width,h:s.height,size:s.height,bold:false})
    for(const [id,name] of [['profile','elevation strip']]){const m=document.getElementById(id).getBoundingClientRect();window.marks.push({name,x:m.left,y:m.top,w:m.width,h:m.height,size:24*innerWidth/1920,bold:false})}
    const s2=document.createElement('style');s2.textContent='.plain #hud *{color:transparent!important;-webkit-text-fill-color:transparent!important}.plain #hud :is(svg text){fill:transparent!important}.plain #hud :is(#speedFace,#map,#profile,.quick svg,.waypoint){opacity:0!important}';document.head.append(s2)
  })
  for(const f of pictures){
    await run(f=>new Promise(r=>{const i=new Image();i.onload=()=>{document.body.style.background='url('+i.src+') center/cover';requestAnimationFrame(()=>requestAnimationFrame(r))};i.onerror=r;i.src='/'+f}),f.replace(/\\/g,'/'))
    const a=(await page.screenshot({path:`${out}/contrast-${f.replace(/.*[\\/]|\.\w+$/g,'')}-${width}.png`})).toString('base64')
    await run(()=>document.documentElement.classList.add('plain'));await wait(60)
    const b=(await page.screenshot()).toString('base64');await run(()=>document.documentElement.classList.remove('plain'))
    for(const m of await run(measure,{a,b,k:width/1920}))seen.push({...m,f:f.replace(/.*[\\/]|\.\w+$/g,''),width})
  }
}
const seen=[],isPhone=size=>Math.min(...size)<700
// Small turns have to be over within 20 s: a fresh page for every road and size.
process.setMaxListeners(99)
const turn=async(size,job)=>{
  const free=await gpu('small'),t=Date.now();[width,height]=size
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-gpu']})
  try{
    const page=await browser.newPage({viewport:{width,height},...isPhone(size)?{deviceScaleFactor:2,isMobile:true,hasTouch:true}:{deviceScaleFactor:1}})
    page.on('pageerror',e=>errors.push(road+': '+String(e.stack||e).slice(0,300)))
    await page.route('**/src/boot.js*',r=>r.fulfill({contentType:'text/javascript',body:boot}))
    await page.goto(`http://localhost:${PORT}/?diagnostics=1&route=${road}`,{waitUntil:'commit'})
    await page.waitForFunction(()=>window.uiReady||window.uiError,null,{timeout:60000})
    const failed=await page.evaluate(()=>window.uiError);if(failed)throw Error(failed)
    await page.evaluate(()=>document.fonts.ready)
    await job(page)
  }catch(e){errors.push(road+', script: '+String(e.stack||e).slice(0,500))}
  finally{await browser.close();free();longest=Math.max(longest,Date.now()-t)}
}
if(process.env.CONTRAST){
  road=roads[0];const list=process.env.CONTRAST.split(',')
  for(const size of sizes)for(const picture of list)await turn(size,contrast([picture]))
  const by=new Map();for(const s of seen)(by.get(s.name)??by.set(s.name,[]).get(s.name)).push(s)
  for(const [name,l] of by){const w=l.reduce((a,b)=>b.c<a.c?b:a);console.log((w.c<w.need?'WEAK ':'     ')+name.padEnd(34),'worst',w.c.toFixed(2).padStart(6),'needs',w.need,'on',w.f,w.width,'| mean',(l.reduce((a,b)=>a+b.c,0)/l.length).toFixed(1))}
}else for(road of roads){
  if(!process.env.PADONLY)for(const size of sizes)for(const part of ['menus','race'])await turn(size,walk(part)) // (PADONLY=1: only the walk with the gamepad)
  if(!sizes.every(isPhone))await turn([1280,720],pad)
}
console.log(bad.length?'LAYOUT\n  '+[...new Set(bad)].join('\n  '):'layout clean')
console.log(errors.length?'ERRORS\n  '+[...new Set(errors)].join('\n  '):'no errors, the gamepad leads everywhere')
console.log(((Date.now()-t0)/1000).toFixed(0)+' s, longest turn '+(longest/1000).toFixed(0)+' s, pictures in '+out)
