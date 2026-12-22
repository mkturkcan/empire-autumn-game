// Plays the game the way a visitor does (fresh profile, no ?test=1, real
// keys and clicks) and photographs every screen; checks each one for text
// that overlaps, leaves the window or is cut off.
// Usage: node tools/play.mjs <outDir> <scene> [<scene>...]
//   scenes: boot      loading screen and what comes after it
//           title     the opening titles, every camera shot, the road picker (needs QS=title=1)
//           menus     every menu page at every size in SIZES
//           sprint    pick a sprint, lights, race, finish, retry, next (needs PICK=<sprint index>, default 0)
//           trial     the same as a time trial, twice, to see the ghost
//           drive     free drive, pause, photo mode, garage
//           garage    the garage with the car parked at the stations in AT=<d>,<d>,...
//           path      start page to finish screen, retry, next sprint, another road, with
//                     real keys and clicks only (needs QS=title=1; NEXT=<road id>, default whiteface)
//           tour      every road in ROADS=<id>,<id>,... one after the other, a GPU turn each: title, a sprint
//                     with weather and time of day chosen by arrow keys, race, finish, replay, the next
//                     road's card (needs QS=title=1). BEST=1: in the weather and light that the road offers
//                     first; BACK=1: every race picture once more without the race display (backgrounds for
//                     tools/menu-sizes.mjs); STILL=<road>:<sky>,<weather>,<d>: one still with the third
//                     title camera; SNOW=<road>:<d>,<d>,...: the same road in snow, without the display
//           pad       the menus and a race start with a (made up) gamepad
//           display   the race display, the results and the replay at every size in SIZES (use Q=0 or 1)
// Env: ROUTE, SIZES=1920x1080,1280x720,..., Q=<graphics profile index, default 1 (Low)>,
//   WARP=<sim speed for the self-driven parts, default 6>, WEATHER, SKY, LEVEL, CAR, QS=<extra URL parameters>
import {mkdir} from 'node:fs/promises'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
const [outArg='temp/race/play',...scenes]=process.argv.slice(2)
const out=path.resolve(outArg),env=process.env
await mkdir(out,{recursive:true})
const sizes=(env.SIZES||'1920x1080').split(',').map(s=>s.split('x').map(Number))
const issues=[],findings=[],t0=Date.now(),PORT=await port()
// Others wait for the GPU: every turn takes one page, one road, a few minutes at most.
const TURN=150e3 // ms after which the next scene waits for a turn of its own
let free,browser,page,turn,here
async function open(){
  // Between two roads a timing that has waited long enough goes first.
  if(free)await free.yield();else free=await gpu('shared')
  turn=Date.now()
  browser=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']})
  page=await browser.newPage({viewport:{width:sizes[0][0],height:sizes[0][1]},deviceScaleFactor:1})
  page.on('console',m=>{if(['error','warning'].includes(m.type())&&!/X3595|X3577|X4122|X4000|GPU stall|ReadPixels|GL Driver Message/.test(m.text()))issues.push(m.type()+': '+m.text().slice(0,240))})
  page.on('pageerror',e=>issues.push('pageerror: '+String(e.stack||e).slice(0,400)))
  page.on('response',r=>{if(r.status()>=400)issues.push('HTTP '+r.status()+' '+r.url())})
}
async function close(last=true){
  await browser?.close().catch(()=>{});if(last){free?.();free=null}
  if(turn)note('turn of',((Date.now()-turn)/1000).toFixed(0)+' s');turn=0
}
const wait=ms=>page.waitForTimeout(ms),key=k=>page.keyboard.press(k)
// A cut (src/taglio.js) changes the page behind its blades and lasts most of a second.
const settled=()=>page.waitForFunction(()=>!window.app?.taglio?.on&&!window.app?.menu?.cutting,null,{timeout:20000}).catch(()=>{})
// Layout check inside the page: visible text boxes against each other, the
// window and their own clipping parents.
const audit=name=>page.evaluate(name=>{
  const W=innerWidth,H=innerHeight,list=[],bad=[]
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
  while(walk.nextNode()){
    const n=walk.currentNode,t=n.textContent.trim(),el=n.parentElement
    if(!t||!el||['SCRIPT','STYLE'].includes(el.tagName)||el.closest('[hidden],#load.done,.plate,#speed,.brand'))continue
    let o=1,clip=null
    for(let e=el;e&&e!==document.body;e=e.parentElement){const c=getComputedStyle(e);if(c.display==='none'||c.visibility==='hidden')o=0;o*=Number(c.opacity);if(!clip&&/auto|scroll|hidden|clip/.test(c.overflowY+c.overflowX)&&e.id!=='overlay'&&e.id!=='hud')clip=e}
    if(o<.05)continue
    const r=document.createRange();r.selectNodeContents(n)
    for(const b of r.getClientRects()){
      if(b.width<2||b.height<2)continue
      if(clip){const c=clip.getBoundingClientRect();if(b.bottom<c.top+2||b.top>c.bottom-2)continue
        if(b.right>c.right+1.5)bad.push('cut off "'+t.slice(0,34)+'" by '+Math.round(b.right-c.right)+' px')
        if(b.top<c.top-2||b.bottom>c.bottom+2)continue}
      if(b.right>W+1||b.left<-1||b.bottom>H+1||b.top<-1)bad.push('outside the window "'+t.slice(0,34)+'"')
      list.push({t:t.slice(0,34),el,x0:b.left,x1:b.right,y0:b.top+b.height*.2,y1:b.bottom-b.height*.2})
    }
  }
  for(let i=0;i<list.length;i++)for(let j=0;j<i;j++){
    const a=list[i],b=list[j]
    if(a.el===b.el)continue
    const x=Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),y=Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)
    if(x>2&&y>2)bad.push('"'+a.t+'" over "'+b.t+'"')
  }
  return [...new Set(bad)].slice(0,12).map(v=>name+' '+W+'x'+H+': '+v)
},name)
let n=0
const shot=async(name,{all=false}={})=>{
  for(const [w,h] of all?sizes:[sizes[0]]){
    if(all&&sizes.length>1){await page.setViewportSize({width:w,height:h});await wait(260)}
    findings.push(...await audit(name))
    const file=`${out}/${String(++n).padStart(2,'0')}-${name}${all&&sizes.length>1?'-'+w:''}.png`
    await page.screenshot({path:file})
  }
  if(all&&sizes.length>1)await page.setViewportSize({width:sizes[0][0],height:sizes[0][1]})
}
const note=(...a)=>console.log(...a)
// PLAIN=1: title and replay once more without the averaging over time (renderer.js, film), a fifth of a second later.
const twice=async name=>{
  await shot(name);if(!env.PLAIN)return
  await page.evaluate(()=>{const g=window.app.game,draw=g.draw;g.draw=(s,time,o,still)=>draw.call(g,s,time,o&&{...o,film:false},still)})
  await wait(220);await shot(name+'-plain');await page.evaluate(()=>{delete window.app.game.draw})
}
// The picture behind the race display.
const bare=async name=>{
  if(!env.BACK)return
  await page.addStyleTag({content:'.bare #hud,.bare #overlay{visibility:hidden!important}'}).catch(()=>{})
  await page.evaluate(()=>document.documentElement.classList.add('bare'))
  await page.screenshot({type:'jpeg',quality:94,path:`${out}/back-${name}.jpg`})
  await page.evaluate(()=>document.documentElement.classList.remove('bare'))
}
// The same view as in temp/race/spots.mjs: third title camera, staged page.
async function still(road,sky,weather,d){
  const p=await browser.newPage({viewport:{width:sizes[0][0],height:sizes[0][1]},deviceScaleFactor:1}),t=Date.now()
  await p.goto(`http://localhost:${PORT}/?test=1&samples=1&route=${road}`)
  await p.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:90000})
  await p.evaluate(async({q,sky,weather,d})=>{
    const a=window.app,{SPAN}=await import('/src/route.js');window.__quiet=true
    a.prefs.quality=q;a.prefs.dynamic=false;a.plan=null;a.quality();window.game.rig.weather=weather
    for(let i=0;i<18;i++){window.show(d,['journey','afternoon','sunset'][sky],0,{azimuth:.17,pitch:.175,radius:14,height:1.7,fov:47,shift:.17},1.886*SPAN);await new Promise(r=>setTimeout(r,120))}
  },{q:Number(env.Q??1),sky,weather,d})
  await p.screenshot({path:`${out}/still-${road}-${d}.png`});await p.close()
  note(road,'still at',d,'took',((Date.now()-t)/1000).toFixed(0)+' s')
}
const menu=()=>page.evaluate(()=>window.app.menu.page)
// The robot drives (tools/racer.js) with the clock running WARP times faster.
const robot=(on,warp=Number(env.WARP||6))=>page.evaluate(async({on,warp})=>{
  const {racer,racerFor}=await import('/tools/racer.js'),{weatherNames}=await import('/src/climate.js'),a=window.app
  if(!on){a.robot=null;a.warp=1;return}
  const d=racer(racerFor(weatherNames[a.prefs.weather]))
  a.robot=s=>s.countdown>0?{throttle:.6,brake:0,turn:0,hand:0}:d.controls(s,1/120);a.warp=warp
},{on,warp})
// A fresh profile on the start page of a road, on a turn of its own.
async function visit(route=env.ROUTE||'ny23a',boot=false,soft=false){
  if(turn)await close(false)
  await open();here=route
  await page.goto(`http://localhost:${PORT}/?diagnostics=1&route=${route}`+(env.QS?'&'+env.QS:''),{waitUntil:'commit'})
  if(boot){await wait(1300);await shot('loading');await wait(3000);await shot('loading-later')}
  const ready=await page.waitForFunction(()=>window.app?.ready,null,{timeout:200000,polling:100}).then(()=>true).catch(async()=>{
    note(route,'NOT READY after',((Date.now()-turn)/1000).toFixed(0)+' s:',await page.evaluate(()=>document.getElementById('loadMessage')?.textContent).catch(()=>'page gone'),'\n  '+[...new Set(issues)].join('\n  '))
    await close();if(!soft)process.exit(1)
  })
  if(!ready)return false
  note(route,'ready after',((Date.now()-turn)/1000).toFixed(1)+' s')
  await page.evaluate(({q,w,sky,level})=>{const a=window.app,p=a.prefs;p.quality=q;if(w!=null)p.weather=w;if(sky!=null)p.sky=sky;if(level!=null)p.difficulty=level;a.applyPrefs()},
    {q:Number(env.Q??1),w:env.WEATHER!=null?Number(env.WEATHER):null,sky:env.SKY!=null?Number(env.SKY):null,level:env.LEVEL!=null?Number(env.LEVEL):null})
  if(env.CAR)await page.evaluate(id=>window.app.select(id),Number(env.CAR))
  await wait(900)
  return true
}
const act=async(name,...a)=>{await page.evaluate(([name,a])=>window.app.menu.act(name,...a),[name,a]);await wait(60);await settled();await wait(350)}
const scene={
  async boot(){await shot('first-frame',{all:true});await wait(4000);await shot('first-frame-later')},
  async title(){
    await wait(2600);await shot('title',{all:true})
    // One picture out of the middle of each camera shot, and one in a cut.
    for(let i=1;i<5;i++){
      await page.evaluate(i=>{const t=window.app.sigla;t.shot=i-1;t.clock=9.3},i);await wait(i===1?330:3600);await shot('title-shot-'+i)
      if(i===1){await wait(3300);await shot('title-shot-1b')}
    }
    await act('roads');await shot('roads',{all:true})
    await key('ArrowRight');await key('ArrowDown');await wait(300);await shot('roads-keys')
    await key('Escape');await wait(300);if(await menu()!=='title')note('back from the roads page leads to',await menu())
    await act('routes');await shot('routes',{all:true});await act('back')
    await act('settings');await shot('settings',{all:true});await act('back')
    await act('garage');await shot('garage',{all:true});await act('back')
    await act('controls');await shot('controls',{all:true});await act('back')
    await act('driveNow');await wait(900);await shot('driving-off')
    note(await page.evaluate(()=>JSON.stringify({menu:window.app.menu.page,d:window.app.state.d,pilot:window.app.state.autopilot,opening:window.app.sigla.on})))
  },
  async menus(){
    if(await menu()!=='title'){if(await menu())await act('resume');await key('Escape');await wait(400)}
    const root=await menu()
    await shot(root,{all:true})
    for(const p of ['routes','garage','settings','controls',...(root==='pause'?['route','race','trial','photo']:[])]){
      await act(p);if(await menu()!==p&&!(p==='trial'))note('page',p,'did not open:',await menu())
      await shot(p,{all:true})
      if(p==='settings')for(let i=1;i<5;i++){await act('tab-'+i);await shot('settings-'+i,{all:i<4})}
      if(p==='routes'){await page.evaluate(()=>{const s=document.querySelector('#overlay .stack');if(s)s.scrollTop=1e5});await wait(200);await shot('routes-end',{all:true});await act('course-0');await shot('course',{all:true});await act('back')}
      if(p==='garage'){await act('workshop');await shot('workshop',{all:true});await act('back')}
      if(p==='route'){await act('lookouts');await shot('lookouts');await act('back')}
      await act('back')
    }
  },
  async sprint(mode='courseRace'){
    if(!await menu()){await key('Escape');await wait(300)}
    await act('routes');await act('course-'+(env.PICK||0));await shot('pick-'+mode)
    await act(mode);await wait(900);await shot('grid',{all:true})
    await wait(1900);await shot('lights')
    await robot(true,1);await wait(3300);await shot('start',{all:true})
    await wait(3000);await shot('first-seconds')
    await robot(true)
    const early=await page.waitForFunction(()=>window.app.menu.page==='finish'||window.app.state.d>(window.app.state.start+window.app.state.finishLine)/2,null,{timeout:120000,polling:50}).then(()=>1)
    await robot(true,1);await wait(400);await shot('halfway',{all:true});await robot(true)
    await page.waitForFunction(()=>window.app.menu.page==='finish',null,{timeout:120000,polling:100})
    await robot(false);await wait(900);await shot('finish',{all:true})
    note(await page.evaluate(()=>{const s=window.app.state;return 'finished '+s.timing.toFixed(2)+' s'+(s.race?', place '+s.race.place:'')+', heap '+Math.round((performance.memory?.usedJSHeapSize||0)/1e6)+' MB'}))
  },
  async trial(){
    await scene.sprint('courseTrial')
    await act('retryCourse');await wait(4200);await robot(true,1);await wait(6000);await shot('ghost');await robot(true)
    await page.waitForFunction(()=>window.app.menu.page==='finish',null,{timeout:120000,polling:100})
    await robot(false);await wait(700);await shot('finish-again')
    await act('nextCourse');await wait(1200);await shot('next')
  },
  async pad(){
    await page.evaluate(()=>{
      const none=()=>({pressed:false,touched:false,value:0}),p=window.testPad={id:'Test pad',index:0,connected:true,mapping:'standard',timestamp:1,axes:[0,0,0,0],buttons:Array.from({length:17},none)}
      navigator.getGamepads=()=>[p]
      p.press=i=>{p.buttons[i]={pressed:true,touched:true,value:1};p.timestamp++;setTimeout(()=>{p.buttons[i]=none();p.timestamp++},130)}
    })
    const press=async i=>{await page.evaluate(i=>window.testPad.press(i),i);await wait(420)},at=async want=>{await settled();const m=await menu();if(m!==want)note('pad: expected page',want||'(driving)','but it is',m||'(driving)')}
    if(!await menu()){await press(9);await at('pause')}
    await press(13);await press(12);await shot('pad-'+await menu())
    await act('routes');await shot('pad-routes');await press(13);await press(0);await at('course');await shot('pad-course')
    await press(1);await at('routes');await act('settings');await press(5);await shot('pad-settings');await press(1);await at('routes')
    await act('course-0');await press(0);await at('');await wait(700);await shot('pad-grid')
    await press(9);await at('pause');await shot('pad-pause');await press(1);await at('')
    await robot(true);await page.waitForFunction(()=>window.app.menu.page==='finish',null,{timeout:120000,polling:100});await robot(false);await wait(600);await shot('pad-finish')
    await press(3);await at('replay');await wait(900);await shot('pad-replay');await press(3);await at('replay');await press(1);await at('finish')
    // The stick walks the list, A takes "Next sprint".
    await page.evaluate(()=>{window.testPad.axes[1]=.9});await wait(120);await page.evaluate(()=>{window.testPad.axes[1]=0});await wait(200)
    await press(0);await at('');const c=await page.evaluate(()=>window.app.state.course);if(c!==1)note('pad: expected sprint 2, got',c+1)
  },
  // What a player does, with nothing but keys and clicks: a covered or dead
  // button shows up here. The robot only holds the wheel during the race.
  async path(){
    const is=async(want,step)=>{await wait(60);await settled();await wait(360);const m=await menu();if(m!==want)issues.push(`path, ${step}: expected page "${want||'driving'}", got "${m||'driving'}"`);await shot('path-'+step)}
    const click=async(action,step)=>{try{await page.locator(`#overlay [data-action="${action}"]`).first().click({timeout:4000})}catch(e){issues.push(`path, ${step}: cannot click "${action}": `+String(e.message||e).split('\n')[0].slice(0,160))}}
    const car=()=>page.evaluate(()=>{const s=window.app.state;return {d:s.d,v:s.vel,t:s.timing,course:s.course,mode:s.mode,count:s.countdown,place:s.race?.place}})
    const home=async()=>{await robot(true);await page.waitForFunction(()=>window.app.menu.page==='finish',null,{timeout:120000,polling:100});await robot(false)}
    await wait(2500);await is('title','start')
    await key('ArrowRight');await key('Enter');await is('routes','routes')
    await key('ArrowDown');await key('Enter');await is('course','sprint')
    const seen=await page.evaluate(()=>document.querySelector('#overlay h1,#overlay h2')?.textContent)
    await key('Enter');await is('','countdown')
    let c=await car();if(c.course!==1||c.mode!=='race')issues.push('path: the second sprint was chosen, but this started: '+JSON.stringify(c))
    // The lights take four seconds; pulling away with the real key.
    await page.waitForFunction(()=>window.app.state.countdown<=0,null,{timeout:20000,polling:50})
    const d0=(await car()).d;await page.keyboard.down('KeyW');await wait(3000);await page.keyboard.up('KeyW')
    c=await car();if(c.d-d0<12)issues.push('path: W held for 3 s after the lights, the car moved '+(c.d-d0).toFixed(1)+' m');note('pulled away',(c.d-d0).toFixed(0)+' m in 3 s,',(c.v*3.6).toFixed(0)+' km/h, page',seen)
    await shot('path-racing');await home();await is('finish','finish')
    c=await car();note('finish: place',c.place,'time',c.t.toFixed(2))
    await key('KeyR');await is('','retry');c=await car();if(c.course!==1||c.t>3)issues.push('path: retry did not restart the sprint: '+JSON.stringify(c))
    await key('Escape');await is('pause','pause');await click('resume','resume');await is('','resumed')
    await home();await is('finish','finish-2');await click('nextThing','next race');await is('','next-sprint')
    c=await car();if(c.course!==2)issues.push('path: next sprint started sprint '+(c.course+1)+' instead of 3')
    await key('Escape');await is('pause','pause-2');await click('routes','routes from pause');await is('routes','routes-2')
    await click('roads','another road');await is('roads','roads')
    const next=env.NEXT||'whiteface',t1=Date.now();await click('road-'+next,'road card')
    await page.waitForURL(u=>u.searchParams.get('route')===next,{timeout:15000,waitUntil:'commit'}).catch(()=>issues.push('path: the road card did not change the road, still at '+page.url()))
    await wait(1500);await shot('path-loading')
    await page.waitForFunction(()=>window.ready,null,{timeout:200000,polling:200});note('next road ready after',((Date.now()-t1)/1000).toFixed(1)+' s, page',await menu(),page.url().split('?')[1])
    await wait(3500);await shot('path-next-road')
  },
  // All roads in a row, each in another weather, light and level.
  async tour(){
    const plan={ny23a:[1,0,0,0],whiteface:[0,3,0,1],ny86:[2,3,0,0],ny9n:[1,0,0,1],ny73:[0,0,1,0],ny218:[1,3,1,1]} // sprint, steps on weather, on the time of day, on the level
    const roads=(env.ROADS||'ny23a,whiteface').split(','),say=s=>issues.push('tour, '+road+': '+s)
    let road=roads[0]
    if(here!==road||await menu()!=='title')await visit(road)
    const is=async want=>{await wait(60);await settled();await wait(320);const m=await menu();if(m!==want)say('expected page "'+(want||'driving')+'", got "'+(m||'driving')+'"')}
    const press=async(k,times=1)=>{for(let i=0;i<times;i++){await key(k);await wait(70)}}
    const until=(fn,ms=90000,arg)=>page.waitForFunction(fn,arg,{timeout:ms,polling:30}).then(()=>true).catch(()=>{say('waited in vain for '+String(fn).slice(0,90));return false})
    for(let r=0;r<roads.length;r++){
      road=roads[r]
      const [pick,wet,hour,level]=plan[road],t1=Date.now()
      await is('title');await wait(2300);await twice(road+'-title')
      await page.evaluate(()=>{const t=window.app.sigla;t.shot=2;t.clock=9.35});await wait(1900);await twice(road+'-title-2')
      await press('ArrowRight');await press('Enter');await is('routes');await press('ArrowDown',pick);await press('Enter');await is('course') // the first tile of the title drives off at once
      // Race, time trial, rivals, start, weather, time of day, car.
      await press('ArrowDown',2);await press('ArrowRight',level);await press('ArrowDown',2);await press('ArrowRight',env.BEST?0:wet);await press('ArrowDown');await press('ArrowRight',env.BEST?0:hour);await wait(1200)
      await shot(road+'-sprint')
      note(road,'sprint page:',await page.evaluate(()=>[...document.querySelectorAll('#overlay .row')].slice(2,6).map(e=>e.textContent.replace(/\s+/g,' ').trim()).join(' | ')))
      await press('ArrowUp',5);await press('Enter');await is('');await wait(1300);await shot(road+'-grid')
      const c=await page.evaluate(()=>{const s=window.app.state;return {course:s.course,mode:s.mode,weather:window.app.prefs.weather,level:s.race?.difficulty}})
      if(c.course!==pick||c.mode!=='race'||c.level!==level)say('chose sprint '+(pick+1)+', level '+level+', got '+JSON.stringify(c))
      await robot(true,1);await until(()=>window.app.state.started);await wait(3600);await shot(road+'-start');await bare(road+'-start')
      await robot(true,5);await until(()=>window.app.state.gateTimes?.length>0);await robot(true,1);await wait(450);await shot(road+'-split');await bare(road+'-split')
      await robot(true,5);await until(()=>{const s=window.app.state;return s.d>s.finishLine-130});await robot(true,1);await shot(road+'-last-metres');await bare(road+'-last-metres')
      await until(()=>window.app.menu.page==='finish',30000);await robot(false);await wait(900);await shot(road+'-finish')
      note(road,await page.evaluate(()=>{const s=window.app.state;return 'finish: place '+s.race.place+', '+s.timing.toFixed(2)+' s, '+s.race.order.map(o=>o.name.slice(0,9)+' '+(o.finishTime?.toFixed(1)??Math.round(s.finishLine-o.d)+' m')).join(', ')}))
      // The replay starts behind the results; C shows it alone.
      if(await until(()=>window.app.moviola.on&&window.app.moviola.t>1.9,15000))await shot(road+'-reel-behind')
      await press('KeyC');await is('replay')
      const heard=await page.evaluate(async()=>{const a=window.app.audio,l=[];for(let i=0;i<24;i++){l.push([Math.round(a.sonic.packet[0]),+(a.fx?.gain.value??0).toFixed(2)]);await new Promise(r=>setTimeout(r,120))}return a.ac?.state+' rpm '+l.map(x=>x[0]).join(' ')+' | volume '+l.map(x=>x[1]).join(' ')})
      note(road,'sound of the replay:',heard)
      // Every cut has to start without a history: the share of the old picture in the first frame of each shot.
      await page.evaluate(()=>{const o=window.app.game.optics,f=o.expose,l=window.cuts=[];o.expose=(...a)=>{f.apply(o,a);l.push([window.app.moviola.no,+o.u.carry.value.toFixed(2),+o.u.shutter.value.toFixed(2)])}})
      for(let i=0;i<Number(env.REEL||6);i++){
        if(!await until(i=>{const m=window.app.moviola,q=m.list?.[m.no];return m.on&&(q.tp==null?m.t>q.from+1.3:m.t>q.tp-(i%2?.45:.12))},20000,i))break
        await twice(road+'-reel-'+(i+1));await press('KeyC');await wait(420)
      }
      note(road,'replay:',await page.evaluate(()=>{const m=window.app.moviola;return m.list.length+' shots, '+m.length.toFixed(1)+' s, '+(m.film.byteLength/1e6).toFixed(1)+' MB, now shot '+m.no}))
      note(road,'old picture in the first frames after each cut, then the usual share and the open shutter:',await page.evaluate(()=>{const l=window.cuts,at=l.map((x,i)=>i&&x[0]!==l[i-1][0]?i:0).filter(Boolean),mid=k=>l.map(x=>x[k]).sort((a,b)=>a-b)[l.length>>1];delete window.app.game.optics.expose;return at.map(i=>l.slice(i,i+3).map(x=>x[1]).join('/')).join(', ')+' | '+mid(1)+' | '+mid(2)}))
      await press('Escape');await is('finish')
      const quiet=await page.evaluate(()=>new Promise(r=>setTimeout(()=>r(window.app.audio.level),300)))
      if(!(quiet<=.4))say('the replay is as loud behind the results as on its own: '+quiet)
      await press('Escape');await is('routes')
      if(await page.evaluate(()=>window.app.moviola.on||!window.app.audio.pause))say('the replay goes on behind the routes')
      note(road,'done after',((Date.now()-t1)/1000).toFixed(0)+' s')
      const [white,list]=(env.SNOW||'').split(':')
      if(white===road){
        await page.evaluate(()=>{const a=window.app;a.prefs.weather=4;a.prefs.sky=1;a.applyPrefs()})
        for(const d of list.split(',').map(Number)){await page.evaluate(d=>{const a=window.app;a.restart(d,'drive');a.menu.close?.()},d);await wait(3200);await bare(road+'-snow-'+d)}
        await page.evaluate(()=>window.app.menu.show('routes'));await wait(500)
      }
      const next=roads[r+1]??roads.find(x=>x!==road)??(road==='ny73'?'ny86':'ny73')
      await page.locator('#overlay [data-action="roads"]').first().click({timeout:4000});await is('roads')
      await page.locator('#overlay [data-action="road-'+next+'"]').first().click({timeout:4000})
      await page.waitForURL(u=>u.searchParams.get('route')===next,{timeout:15000,waitUntil:'commit'}).catch(()=>say('the card of '+next+' did not change the road'))
      const [where,look]=(env.STILL||'').split(':')
      if(where===road){await page.close();await still(road,...look.split(',').map(Number)).catch(e=>say('still: '+String(e).slice(0,200)))}
      // That the card leads there is known now; the next road gets a page and a turn of its own.
      while(roads[r+1]&&!await visit(roads[r+1],false,true)){say(roads[r+1]+' did not load, skipped');r++}
    }
  },
  // The garage with the car parked at the stations in AT: nothing may stand
  // between the lens and the car.
  async garage(){
    for(const d of (env.AT||'0').split(',').map(Number)){
      if(await menu())await act('resume')
      await page.evaluate(d=>window.app.restart(d,'drive'),d);await wait(5000)
      await key('Escape');await wait(400);await act('garage');await wait(600);await shot('garage-'+d,{all:true});await act('back')
    }
  },
  async display(){
    if(!await menu()){await key('Escape');await wait(300)}
    await act('routes');await act('course-'+(env.PICK||0));await act('courseRace');await wait(700)
    await shot('lights',{all:true})
    await robot(true,5);await page.waitForFunction(()=>window.app.state.gateTimes?.length>0,null,{timeout:120000,polling:30});await robot(true,1)
    // The longest texts there are, long enough for all sizes.
    await page.evaluate(()=>{const h=window.app.hud;h.gate({label:'Split 1   00:21.328',big:'+12.84',note:'to D. Brennan',tone:'bad'},60)});await shot('split',{all:true})
    await page.evaluate(()=>{window.app.hud.splitTime=1});await robot(true,5)
    await page.waitForFunction(()=>window.app.menu.page==='finish',null,{timeout:120000,polling:100});await robot(false);await wait(900);await shot('finish',{all:true})
    await page.waitForFunction(()=>window.app.moviola.on,null,{timeout:20000}).catch(()=>issues.push('no replay behind the results'))
    await key('KeyC');await wait(1500);await shot('replay',{all:true});await key('Escape');await wait(400)
  },
  async drive(){
    if(await menu())await act('resume')
    await wait(500);await shot('parked',{all:true})
    await page.keyboard.down('KeyW');await wait(5000);await shot('driving');await page.keyboard.up('KeyW')
    await key('KeyV');await wait(2500);await shot('cruise')
    await key('KeyP');await wait(1500);await shot('photo',{all:true});await key('Escape');await wait(300)
    await key('Escape');await wait(600);await shot('paused',{all:true})
  }
}
try{
  await visit(scenes[0]==='tour'?(env.ROADS||'ny23a').split(',')[0]:undefined,scenes.includes('boot'))
  for(const s of scenes){
    if(!scene[s]){note('no scene',s);continue}
    if(Date.now()-turn>TURN)await visit()
    await scene[s]()
  }
}
catch(e){issues.push('script: '+String(e).slice(0,400));await page.screenshot({path:out+'/failed.png'}).catch(()=>{})}
finally{await close()}
note(findings.length?'LAYOUT\n  '+[...new Set(findings)].join('\n  '):'layout clean')
note(issues.length?'ISSUES\n  '+[...new Set(issues)].join('\n  '):'console clean')
note(`${n} pictures in ${out}, ${((Date.now()-t0)/1000).toFixed(0)} s`)
