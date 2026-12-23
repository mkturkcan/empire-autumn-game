// The cut in which the car comes back (src/taglio.js, rimette): the order of its steps, with a stand-in for the browser's animations.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parseHTML} from 'linkedom'

const {window,document}=parseHTML('<!doctype html><html><body><div id="hud"></div></body></html>')
const listeners=new Map()
Object.assign(globalThis,{window,document,innerWidth:1600,innerHeight:900,devicePixelRatio:1,location:{search:''},matchMedia:()=>({matches:false}),
  localStorage:{getItem:()=>null,setItem(){}},addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener(){},requestAnimationFrame:()=>{}})
globalThis.Image=function(){return document.createElement('img')}
window.HTMLCanvasElement.prototype.getContext=kind=>kind==='2d'?{drawImage(){}}:null
// Animations ten times as fast as in the browser; running: those that have not come to their end.
const running=new Set(),FAST=10
window.Element.prototype.animate=function(frames,o){
  assert(frames.length>=2&&Number.isFinite(o.duration)&&Number.isFinite(o.delay??0),'an animation with real numbers')
  for(const f of frames)assert(!/NaN|undefined/.test(JSON.stringify(f)),JSON.stringify(f))
  const born=performance.now(),a={node:this,frames,options:o,get currentTime(){return (performance.now()-born)*FAST},cancel(){a.gone=true;running.delete(a)}}
  a.finished=new Promise(done=>setTimeout(()=>{running.delete(a);done(a)},((o.duration||0)+(o.delay||0))/FAST));running.add(a)
  return a
}
window.Element.prototype.getAnimations=function(){return [...running].filter(a=>a.node===this)}
const {Taglio}=await import('../src/taglio.js')
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),until=async f=>{for(let i=0;!f();i++){assert(i<2000,'waited in vain: '+f);await sleep(1)}}
// A game that draws a picture every two milliseconds.
function stage(more={}){
  const app={game:{canvas:{width:1600,height:900}},state:{},prefs:{},audio:{cue(){}},reducedMotion:{matches:false},invalidate(){},...more},t=new Taglio(app)
  const clock=setInterval(()=>t.drawn(),2);clock.unref();return {app,t,stop:()=>clearInterval(clock)}
}

test('The car is set back once, behind closed pieces, and the wheel is free while the outer pieces still stand',async()=>{
  const {t,stop}=stage(),log=[]
  let still=t.fermo;Object.defineProperty(t,'fermo',{get:()=>still,set(v){if(v!==still)log.push(v?'stands':'rolls');still=v}})
  const done=t.rimette({sign:'<b>74</b>',swap(){log.push('back');assert(t.on&&t.fermo&&!t.root.hidden&&t.root.style.visibility!=='hidden');assert.equal(t.blades[0].tag.innerHTML,'<b>74</b>')}}).then(v=>{log.push('end '+v)})
  assert.equal(await t.rimette({swap(){log.push('twice')}}),false) // (R twice)
  await until(()=>log.includes('rolls'))
  assert(t.on&&document.body.classList.contains('rimette'),'the split screen')
  t.skip();assert(!t.hurry&&t.on,'no key ends it')
  assert.equal(await t.rimette({swap(){log.push('late')}}),false)
  await done;stop()
  assert.deepEqual(log,['stands','back','rolls','end true'])
  assert(!t.on&&!t.fermo&&t.kind===null&&t.root.hidden&&!document.body.classList.contains('rimette'))
  assert.equal(running.size,0,'nothing stays on the nodes for the next cut')
})

test('All is free nine tenths of a second after the key',async()=>{
  const {t,stop}=stage(),spans=[],own=t.move
  t.move=function(node,frames,duration,delay=0,...rest){spans.push({node,end:duration+delay,open:!this.fermo});return own.call(this,node,frames,duration,delay,...rest)}
  await t.rimette({swap(){}});stop()
  const before=Math.max(...spans.filter(s=>!s.open).map(s=>s.end)),after=Math.max(...spans.filter(s=>s.open).map(s=>s.end))
  assert(before<=200&&after<=860&&after>=500,'pieces close in '+before+' ms and leave in '+after+' ms')
})

test('Where no picture comes, or nothing may move, the car is set back plainly',async()=>{
  const {app,t,stop}=stage();stop() // (no picture is drawn)
  let n=0
  assert.equal(await t.rimette({swap(){n++}}),false);assert.equal(n,1);assert(!t.on&&!t.fermo&&t.root.hidden)
  app.reducedMotion.matches=true
  t.rimette({swap(){n++}});assert.equal(n,2,'at once');assert(!t.on)
})

test('A menu that opens in the middle of it ends it, and the car is set back all the same',async()=>{
  const {t,stop}=stage();let n=0
  const done=t.rimette({swap(){n++}})
  t.end();await done;assert.equal(n,1);assert(!t.on&&!t.fermo)
  const again=t.rimette({swap(){n++}})
  await until(()=>t.fermo)
  t.end();await again;stop();assert.equal(n,2);assert(!t.on&&!t.fermo&&t.root.hidden)
})

test('Another cut takes over from it and leaves nothing standing',async()=>{
  const {t,stop}=stage();let n=0,m=0
  const first=t.rimette({swap(){n++}});await until(()=>t.fermo)
  const second=t.run('results',{swap(){m++}});assert(!t.fermo,'the drive goes on')
  await Promise.all([first,second]);stop();assert.deepEqual([n,m],[1,1]);assert(!t.on&&!document.body.classList.contains('rimette'))
})

test('A photo finish names both cars and the margin, any key goes on, and the results find nothing left of it',async()=>{
  const {PerspectiveCamera}=await import('three'),{roadPoint}=await import('../src/route.js')
  // A film of the last moment (moviola.js) that comes to rest after twenty pictures, and a lens nine metres behind the line.
  const camera=new PerspectiveCamera(40,16/9,.2,900);roadPoint(1009,2.4,1.1,camera.position);camera.lookAt(roadPoint(999,0,.6));camera.updateMatrixWorld()
  const make=()=>{
    const me={d:1000,l:1.6},him={d:998.4,l:-1.6},log=[],{app,t,stop}=stage()
    app.game.camera=camera
    app.moviola={ready:true,close:null,n:0,state:me,cast:[me,him],arrive(car){this.close={n:1};log.push(car)},get stands(){return this.n++>20},stop(){this.close=null;log.push('film ends')}}
    return {t,stop,log,film:app.moviola,f:{won:true,margin:.043,name:'K. Doyle',place:1,row:{car:'rival'}}}
  }
  const a=make(),t0=performance.now()
  const done=a.t.foto(a.f);assert(a.t.on&&a.t.kind==='foto'&&document.body.classList.contains('staged'))
  await until(()=>a.t.board&&!a.t.board.hidden)
  assert.deepEqual([...a.t.board.querySelectorAll('.who')].map(e=>e.textContent),['2K. Doyle','1You']);assert.equal(a.t.board.querySelector('.gap').textContent,'Photo finish0.04 sahead of K. Doyle')
  for(const e of a.t.board.querySelectorAll('.who')){const [x,y]=e.getAttribute('style').match(/-?\d+/g).map(Number);assert(x>0&&x<1600&&y>0&&y<900,x+' '+y)}
  await done;assert(performance.now()-t0>1300&&!a.t.on&&a.t.kind===null);assert(a.film.close&&document.body.classList.contains('staged'),'the picture stands until the results have copied it')
  a.t.cala();assert(a.t.board.hidden&&!a.film.close&&!document.body.classList.contains('staged'));assert.deepEqual(a.log,['rival','film ends']);a.stop()
  // A key in the middle of the approach: straight on, nobody is named.
  const b=make(),t1=performance.now(),soon=b.t.foto(b.f);await sleep(12);b.t.skip();await soon
  assert(performance.now()-t1<400&&b.t.board.hidden&&!b.t.on);b.t.cala();b.stop()
  // Nothing may move: the results come at once.
  const c=make();c.t.app.reducedMotion.matches=true;await c.t.foto(c.f);assert(!c.log.length&&!c.t.on);c.stop()
})
