// The keys nobody finds by himself (comandi.js): one plate at a time, the view first, all of it in less than half a minute, never where it is in the way.
import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
globalThis.__route='ny23a'
const {Comandi,steps,views}=await import('../src/comandi.js')
const {nextCorner}=await import('../src/notes.js')

// A place with nothing tight for the next 500 m, and one right before a tight bend.
const tight=d=>nextCorner(d,60)?.grade<=4,free=d=>{for(let x=d;x<d+500;x+=5)if(tight(x))return false;return true}
let easy=0,bend=0;while(easy<2e4&&!free(easy))easy+=5;while(bend<2e4&&!tight(bend))bend+=5

// As much of a display as the module touches.
const node=()=>{const set=new Set(),kids=[];return {textContent:'',innerHTML:'',children:kids,get className(){return [...set].join(' ')},set className(v){set.clear();for(const c of v.split(' ').filter(Boolean))set.add(c)},
  classList:{add:(...c)=>c.forEach(x=>set.add(x)),remove:(...c)=>c.forEach(x=>set.delete(x)),toggle:(c,on=!set.has(c))=>{on?set.add(c):set.delete(c);return on},contains:c=>set.has(c)},
  append(e){kids.push(e);e.remove=()=>kids.splice(kids.indexOf(e),1)},get firstElementChild(){return kids[0]},get lastElementChild(){return kids.at(-1)},querySelectorAll:()=>[],querySelector:()=>null}}
function game({drive=null,hints={},cruise=true,touch=false}={}){
  const plate=node(),what=node(),old=globalThis.document;what.append(node())
  plate.querySelector=q=>q==='.what'?what:null
  globalThis.document={getElementById:()=>plate,createElement:node,querySelector:()=>null}
  const state={start:easy,d:easy,time:0,vel:14,autopilot:cruise,racing:false,competing:false,sfida:null,pair:null,wrecked:false,volo:null,scrape:0,wetness:0,snow:0}
  const app={state,prefs:{camera:0},progress:{hint:k=>hints[k]||0,learned:k=>{hints[k]=(hints[k]||0)+1}},input:{values:{look:0,back:0,horn:0},keys:new Set(),controller:false},hud:{root:{hidden:false},isTouch:{matches:touch}},primi:{},ospite:drive&&{drive},taglio:{on:false}}
  const c=app.comandi=new Comandi(app),seen=[]
  const run=(seconds,each)=>{for(let i=0;i<seconds*60;i++){state.time+=1/60;state.d+=state.vel/60;each?.(state);c.tick(state);const on=c.now&&plate.classList.contains('in')?c.now.id:'';if(on!==(seen.at(-1)?.id??''))seen.push({id:on,t:state.time})}}
  return {app,c,plate,what,state,hints,seen,run,order:()=>seen.filter(x=>x.id).map(x=>x.id),end:()=>{globalThis.document=old}}
}

test('Somebody who only looks on sees five plates in half a minute, the view first, and each of them twice in his life',()=>{
  const hints={},g=game({hints});g.run(60)
  assert.deepEqual(g.order(),['view','wheel','look','back','photo'])
  assert(g.seen[0].t>1.5&&g.seen[0].t<2.2,'the first after two seconds')
  assert(g.seen.find(x=>x.id==='wheel').t<6,'how to drive before the sixth second')
  assert(g.seen.at(-1).id===''&&g.seen.at(-1).t<30,'all over at '+g.seen.at(-1).t.toFixed(1))
  for(let i=1;i<g.seen.length;i++)assert(!!g.seen[i].id!==!!g.seen[i-1].id,'never two at once')
  g.end()
  for(const [n,list] of [[2,['view','wheel','look','back','photo']],[3,[]]]){const again=game({hints});again.run(60);assert.deepEqual(again.order(),list,'drive '+n);again.end()}
})

test('What is done is known at once and never taught again, before its plate, under it, or in another drive',()=>{
  const hints={},g=game({hints})
  g.run(.5);g.app.prefs.camera=1;g.c.vista(1) // C in the first second
  assert.equal(g.what.lastElementChild.textContent,'Wide');assert(g.plate.classList.contains('done'))
  g.run(3);assert.equal(g.c.now?.id,'wheel')
  g.state.autopilot=false;g.run(.1);assert(g.c.over&&g.plate.classList.contains('done'),'a tick for the wheel');g.run(2.2)
  assert.equal(g.c.now?.id,'look');g.app.input.values.look=-1;g.run(.6);assert(g.plate.classList.contains('done'));g.app.input.values.look=0;g.run(2)
  assert.equal(g.c.now?.id,'back');g.c.fatto('back');assert.equal(g.c.now,null,'nothing under the pieces of a recovery');g.run(1)
  assert.equal(g.c.now?.id,'photo');g.c.fatto('photo');g.run(20);assert.equal(g.c.now,null)
  g.end();const again=game({hints});again.run(40);assert.deepEqual(again.order(),[]);again.end()
})

test('Every change of view says its name, in a race too, and never without the display',()=>{
  const g=game({hints:{'giro-view':1,'giro-wheel':1,'giro-look':1,'giro-back':1,'giro-photo':1}});g.state.competing=true;g.run(5);assert.deepEqual(g.order(),[])
  for(let n=1;n<5;n++){g.c.vista(n);assert.equal(g.what.lastElementChild.textContent,views[n]);assert(!g.plate.classList.contains('done'));assert.equal(g.what.children.length,2,'the last name leaves, no others')}
  g.run(1);assert(g.c.now);g.run(.6);assert.equal(g.c.now,null)
  g.app.hud.root.hidden=true;g.c.vista(0);assert.equal(g.c.now,null)
  g.end()
})

test('No plate in a race, a crash, a recovery or a bend that is his to drive; it comes back when it is quiet',()=>{
  for(const [name,set] of [['race',g=>g.state.competing=true],['trial',g=>g.state.racing=true],['event',g=>g.state.sfida={}],['two players',g=>g.state.pair={}],['wreck',g=>g.state.wrecked=true],['pieces',g=>g.app.taglio.on=true],['another hint',g=>g.app.primi.now={}],['no display',g=>g.app.hud.root.hidden=true]]){
    const g=game();set(g);g.run(12);assert.deepEqual(g.order(),[],name);g.end()
  }
  const g=game();g.run(3);assert.equal(g.order().at(-1),'view');g.app.taglio.on=true;g.run(1);assert(!g.plate.classList.contains('in'));g.app.taglio.on=false;g.run(.1)
  assert(g.c.now?.id==='view'&&g.plate.classList.contains('in'));g.end()
  // His own bend: a tight one within three seconds.
  assert(easy<2e4&&bend<2e4)
  const b=game({cruise:false});b.state.d=b.state.start=bend+30;b.run(4,s=>{s.d=bend+30});assert.deepEqual(b.order(),[]);b.end()
})

test('The siren only in the car that has one; a phone hears of what it can touch',()=>{
  const g=game({drive:{lamps:1}});g.run(60);assert.deepEqual(g.order().slice(0,3),['view','wheel','siren']);assert(g.seen.at(-1).t<30);g.end()
  const t=game({drive:{lamps:1},touch:true});t.run(60);assert.deepEqual(t.order(),['view','wheel','look','back']);t.end()
  for(const k of steps)assert(k.words.length<28&&k.time>=4&&k.time<=6)
})

test('The handbrake turn is the last thing to learn: for who drives himself, at the pace it works at, in a car that fits across the road',()=>{
  const known={'giro-view':1,'giro-wheel':1,'giro-look':1,'giro-back':1,'giro-photo':1},drive=(set,hints=known)=>{const g=game({hints:{...hints},cruise:false});Object.assign(g.state,{fisica:1,slides:true,carId:0,car:{weight:1500}},set);return g}
  const g=drive();g.run(4);assert.equal(g.c.now?.id,'turn');g.c.fatto('turn');assert(g.plate.classList.contains('done'));g.run(60);assert.deepEqual(g.order(),['turn']);assert.equal(g.hints['giro-turn'],1);g.end()
  for(const [why,set] of [['the classic model',{fisica:0}],['the bus',{car:{weight:11500}}],['the fire engine',{car:{weight:7200}}],['cruise control',{autopilot:true}],['too fast',{vel:27}],['too slow',{vel:5}]]){const n=drive(set);n.run(30);assert.deepEqual(n.order(),[],why);n.end()}
  // The right pace comes later: the plate as well.
  const l=drive({vel:27});l.run(20);l.state.vel=13;l.run(3);assert.equal(l.c.now?.id,'turn');l.end()
})
test('Hints name the button that is printed on the controller in the hands, each one another, and the workshop has a button for every hint',async()=>{
  const {impugna,segno,parola}=await import('../src/pulsanti.js'),{hints,holdPad}=await import('../src/pezzi.js')
  const input=readFileSync(new URL('../src/input.js',import.meta.url),'utf8'),shop=readFileSync(new URL('../src/officina-pagina.js',import.meta.url),'utf8')
  const list=[...shop.match(/hints\((\['compare'.*?\['back'[^\]]*\])\)/)[1].matchAll(/\['(\w+)',(?:[^,\]]|\?[^:]*:)+?,'([^']+)'\]/g)].map(m=>[m[1],m[1],m[2]]),caps=h=>[...h.matchAll(/<kbd>(.*?)<\/kbd>/g)].map(m=>m[1])
  assert.equal(list.length,5)
  try{
    holdPad(true)
    for(const [id,back,right,ok] of [['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)','B','RT','A'],['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)','Circle','R2','Cross'],
      ['54c-9cc-Wireless Controller','Circle','R2','Cross'],['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)','A','ZR','B'],['HID uncertain device','B','RT','A']]){
      impugna(id);const now=caps(hints(['back','Back','Esc']))[0];assert(now===back||now.includes('aria-label="'+back+'"'),id+' '+now);assert.equal(segno('RT'),right);assert.equal(parola('A'),ok)
      const five=caps(hints(...list));assert.equal(new Set(five).size,5,id+' '+five.join(' '))
    }
    impugna('54c-9cc-Wireless Controller');assert.equal(segno('View'),'Share')
    // What the hints say is what the buttons send (their places: input.js).
    const sends=input.match(/padButtons=\[(.*?)\]/)[1].split(',').map(x=>x.replace(/'/g,'')),letters=shop.match(/letters=\{(.*?)\}/)[1]
    for(const [place,does] of [[8,'compare'],[10,'undo'],[2,'random'],[3,'front'],[1,'back']])assert(new RegExp(sends[place]+":'"+does+"'").test(letters),does)
  }finally{impugna('');holdPad(false)}
  assert.equal(caps(hints(['back','Back','Esc']))[0],'Esc')
})

test('A notice of damage goes first: the hint in its place makes room at once and comes back afterwards',async()=>{
  const {Primi}=await import('../src/primi.js'),old=globalThis.matchMedia,known={go:1},log=[]
  globalThis.matchMedia=()=>({matches:false})
  try{
    const s={start:easy,d:easy,time:3,runTime:3,vel:14,started:true,event:(type,h)=>log.push((h.done?'-':'+')+h.id)},app={state:s,prefs:{camera:0,paceNotes:true},hud:{announce:''},input:{},progress:{data:{runs:0},hint:k=>known[k]||0,learned:k=>{known[k]=1}}},p=new Primi(app)
    const run=seconds=>{for(let i=0;i<seconds*60;i++){s.time+=1/60;s.runTime+=1/60;p.tick(s,{turn:0,brake:0,throttle:.4})}}
    run(1);assert.deepEqual(log,['+steer'])
    app.hud.announce='Wheel damage,1,0,false';run(1/60);assert.deepEqual(log,['+steer','-steer'],'gone in the same picture');assert.equal(p.now,null)
    run(12);assert.equal(log.length,2,'nothing under a notice')
    app.hud.announce='';run(4);assert.deepEqual(log,['+steer','-steer','+steer'],'and there again');assert(!known.steer)
  }finally{globalThis.matchMedia=old}
  // The look of it: hidden in the same picture, and the notice as large as the other plates on a computer.
  const hud=readFileSync(new URL('../src/hud.css',import.meta.url),'utf8'),controls=readFileSync(new URL('../src/controls.css',import.meta.url),'utf8'),code=readFileSync(new URL('../src/hud.js',import.meta.url),'utf8')
  assert.match(hud,/#hud\.warned #hint\{opacity:0;transition:none\}/);assert.match(code,/classList\.toggle\('warned',!!note\)/)
  assert.match(controls,/@media \(pointer:fine\)\{#hud #signal:not\(\[hidden\]\)\{font-size:1em/)
})
