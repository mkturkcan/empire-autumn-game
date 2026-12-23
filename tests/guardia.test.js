import test from 'node:test'
import assert from 'node:assert/strict'
import {guardia,rifiuti,dubbio,svesti,prova} from '../src/guardia.js'
import {liscia} from '../src/generale.js'
import {livree} from '../src/vernice.js'
import {toppa} from '../src/toppa.js'
import * as T from 'three'

// A graphics driver as on a Mac: whether a program is any good shows at the first draw, and a bad one fails anew every time.
const make=(bad,slow=()=>true)=>{
  let now=null,error=0;const log=[],fail=()=>{error=1282;if(slow(now))for(const t=performance.now();performance.now()-t<60;);}
  const gl={CURRENT_PROGRAM:1,INVALID_OPERATION:1282,getParameter:()=>now,useProgram(p){now=p},getError(){const e=error;error=0;return e},isContextLost:()=>false,drawRangeElements(){},drawArraysInstanced(){},drawElementsInstanced(){},
    drawArrays(...a){log.push([now.name,...a]);if(bad(now))fail()},drawElements(...a){log.push([now.name,...a]);if(bad(now))fail()}}
  // (many pieces in one draw: the browser hands out the same object to everybody)
  const many={multiDrawElementsWEBGL(...a){log.push([now.name,...a]);if(bad(now))fail()}};gl.getExtension=n=>n==='WEBGL_multi_draw'?many:null
  return {gl,log,many,spoil(){error=1282}}
}
const frame=()=>new Promise(r=>setTimeout(r,2))

test('a program that the driver refuses is tried twice, in two pictures, and then left out',async()=>{
  const road={name:'road'},paint={name:'coachwork'},{gl,log,spoil}=make(p=>p===paint),gone=[]
  guardia(gl,p=>p.name,(p,t)=>gone.push(t))
  spoil() // (an error from before is not the fault of the first one)
  for(let picture=0;picture<4;picture++){
    gl.useProgram(road);gl.drawArrays(4,0,3);gl.drawElements(4,6,5123,0)
    gl.useProgram(paint);gl.drawArrays(4,0,3);gl.drawArrays(4,3,3)
    if(!picture){assert.ok(dubbio(paint));assert.deepEqual(gone,[],'once is not enough')}
    await frame()
  }
  assert.equal(log.filter(x=>x[0]==='road').length,8,'nothing of the good one is missing')
  assert.equal(log.filter(x=>x[0]==='coachwork').length,2,'one try to a picture, two in all')
  assert.deepEqual(gone,['coachwork']);assert.deepEqual(rifiuti,['coachwork']);assert.equal(dubbio(road),false)
})
test('draws of many pieces are watched as well, and work without that extension',async()=>{
  const rock={name:'rock'},wall={name:'wall'},{gl,log}=make(p=>p===rock),gone=[]
  guardia(gl,p=>p.name,(p,t)=>gone.push(t))
  const many=gl.getExtension('WEBGL_multi_draw') // (three.js asks for it after the guard has come)
  for(let picture=0;picture<4;picture++){
    for(const p of [wall,rock]){gl.useProgram(p);many.multiDrawElementsWEBGL(4,[3],0,5125,[0],0,1);gl.drawElements(4,3,5125,0)}
    await frame()
  }
  assert.equal(log.filter(x=>x[0]==='wall').length,8,'nothing of the good one is missing')
  assert.equal(log.filter(x=>x[0]==='rock').length,2,'one try to a picture, two in all, however it is drawn')
  assert.deepEqual(gone,['rock']);assert.equal(dubbio(wall),false)
  const poor=make(()=>false);poor.gl.getExtension=()=>null;guardia(poor.gl,p=>p.name,()=>{})
  poor.gl.useProgram(wall);poor.gl.drawArrays(4,0,3);assert.equal(poor.log.length,1)
})
test('a refused livery gives way to plain paint, for every car that wears one',()=>{
  const long={},short={},wear=()=>({defines:{LITE:1,LIVREA:1},needsUpdate:false}),a=wear(),b=wear(),r={properties:{get:()=>({currentProgram:{program:long}})}}
  livree.list.add(a).add(b)
  assert.equal(svesti(livree,r,short),false,'another program is none of its business');assert.equal(a.defines.LIVREA,1)
  assert.equal(svesti(livree,r,long),true)
  for(const m of [a,b]){assert.equal('LIVREA' in m.defines,false);assert.equal(m.needsUpdate,true)}
  assert.equal(livree.bare,true,'nobody puts one on again');livree.bare=false
})
test('one that only stumbles over its first picture goes on',async()=>{
  let early=true;const water={name:'water'},{gl,log}=make(()=>early),gone=[]
  guardia(gl,p=>p.name,(p,t)=>gone.push(t))
  gl.useProgram(water);gl.drawArrays(4,0,3);early=false;await frame()
  gl.drawArrays(4,0,3);gl.drawArrays(4,0,3)
  assert.equal(log.length,3);assert.deepEqual(gone,[]);assert.equal(dubbio(water),false)
})
test('an error that comes at once is not the compiler: nothing is left out',async()=>{
  let early=true;const rock={name:'rock'},{gl,log}=make(()=>early,()=>false),gone=[]
  guardia(gl,p=>p.name,(p,t)=>gone.push(t))
  gl.useProgram(rock);for(let k=0;k<5;k++){gl.drawArrays(4,0,3);gl.drawArrays(4,3,3);await frame()}
  early=false;gl.drawArrays(4,0,3)
  assert.equal(log.length,11,'every draw has been tried');assert.deepEqual(gone,[]);assert.equal(dubbio(rock),false)
})
test('one that is refused quickly, but costs time with every draw, is left out after a while',async()=>{
  // (a clock of its own: on a busy computer six milliseconds become sixty)
  let clock=0;performance.now=()=>clock
  const rock={name:'rock'},{gl,log}=make(()=>true,()=>{clock+=6;return false}),gone=[]
  guardia(gl,p=>p.name,(p,t)=>gone.push(t))
  try{gl.useProgram(rock);for(let k=0;k<40;k++){gl.drawArrays(4,0,3);await frame()}}finally{delete performance.now}
  assert.deepEqual(gone,['rock']);assert.ok(log.length>=24&&log.length<30,'tried '+log.length+' times')
})

// The look at the first picture (toppa.js): open(n) says how many of its points are still in the colour it was cleared with.
const picture=open=>{
  const m=()=>({defines:{EQUAL:1},depthFunc:T.EqualDepth,depthWrite:false}),n={treePrepass:{visible:true},treeColor:m(),treeParts:{fir:m()},carte:{pre:{visible:true},color:m()}}
  const gl={RGBA:1,FLOAT:2,isContextLost:()=>false,readPixels(x,y,w,h,a,b,px){const k=open(n);for(let i=0;i<w*h;i++)px.set(i<k?[1,0,1,1]:[.4,.4,.4,1],i*4)}}
  return {n,g:{nature:n,mainTarget:{viewport:new T.Vector4(0,0,1000,500)},r:{getContext:()=>gl,setClearColor(){},getRenderTarget:()=>null,setRenderTarget(){},properties:{get:()=>({})}}}}
}
const twoSteps=n=>[n.treePrepass,n.carte.pre].every(x=>x.visible)&&[n.treeColor,n.treeParts.fir,n.carte.color].every(m=>m.defines.EQUAL===1&&m.depthFunc===T.EqualDepth&&!m.depthWrite)
test('trees whose depth and colour do not meet are drawn in one step from then on',()=>{
  const {n,g}=picture(n=>n.treePrepass.visible?40:0),out=toppa(g,()=>{},true)
  assert.ok(out.now.holes>0);assert.equal(out.then.holes,0);assert.equal(out.back,undefined)
  assert.equal(n.treePrepass.visible,false);assert.equal(n.carte.pre.visible,false);assert.equal(n.treeColor.defines.EQUAL,undefined);assert.equal(n.treeColor.depthWrite,true)
})
test('a hole that stays is not the fault of the trees: they keep their two steps',()=>{
  const {n,g}=picture(()=>300),out=toppa(g,()=>{},true)
  assert.equal(out.back,1);assert.ok(twoSteps(n))
})
test('a picture without a hole changes nothing',()=>{
  const {n,g}=picture(()=>0),out=toppa(g,()=>{},true)
  assert.equal(out.then,undefined);assert.ok(twoSteps(n))
})

// Several samples for each outline of the scene (contorni.js): that picture and the plain one are two kinds, and a program is finished for each of them.
const samples=(bad,items,slow=()=>false)=>{
  let bound=null;const why=[],seen=[],{gl}=make(p=>bad(p,bound?.samples??0),slow)
  Object.assign(gl,{fenceSync:()=>({}),flush(){},getSyncParameter:()=>1,SIGNALED:1,deleteSync(){}})
  const film={samples:4,depthBuffer:true,scissor:{set(){}},dispose(){},setSize(){},clone(){return {...this}}}
  const r={getContext:()=>gl,getRenderTarget:()=>bound,setRenderTarget(t){bound=t},initRenderTarget(){},clear(){},clearDepth(){},properties:{get:m=>({currentProgram:{program:m.p}})},
    render(group){for(const o of group.children){gl.useProgram(o.material.p);seen.push(o.material.p.name+' '+bound.samples);gl.drawArrays(4,0,3)}}}
  const g={r,mainTarget:film,u:{},sky:{},contorni:{n:4,leaves(on){this.on=on},stop(w){this.n=0;film.samples=0;why.push(w)}}}
  const list=items.map(([name,rango])=>({material:{name,p:{name},visible:true},geometry:{},rango}))
  return {g,gl,why,seen,list:[...list,...list.map(o=>Object.assign(liscia(o),{rango:Math.max(1,o.rango),voluto:o.rango}))].sort((a,b)=>a.rango-b.rango)}
}
test('with samples every program of the scene is tried in both kinds of picture',async()=>{
  const {g,seen,why,list}=samples(()=>false,[['road',0],['rain',1]]);await prova(g,list)
  assert.deepEqual(seen,['road 4','rain 4','road 0','rain 0']);assert.deepEqual(why,[]);assert.equal(g.contorni.on,false)
})
test('what is refused with samples alone costs the samples, not the program, and the rest is tried without them',async()=>{
  const {g,gl,seen,why,list}=samples((p,n)=>p.name==='road'&&n===4,[['sky',0],['road',0],['rain',1]]),before=rifiuti.length;guardia(gl,p=>p.name,()=>assert.fail('nothing is given up'))
  await prova(g,list)
  assert.deepEqual(seen,['sky 4','road 4','sky 0','road 0','rain 0']);assert.deepEqual(why,['refused: road']);assert.equal(rifiuti.length,before);assert.equal(dubbio(list[1].material.p),false)
})
test('what is refused without samples as well is given up as ever',async()=>{
  const {g,gl,list}=samples(p=>p.name==='road',[['road',0]],()=>true),gone=[];guardia(gl,p=>p.name,(p,t)=>gone.push(t))
  await prova(g,list);assert.equal(g.contorni.n,0);assert.ok(dubbio(list[0].material.p));assert.deepEqual(gone,['road'],'behind the loading screen already')
  await frame();gl.useProgram(list[0].material.p);gl.drawArrays(4,0,3);assert.deepEqual(gone,['road'],'and never again')
})

// A refused program and whatever takes its place are tried behind the loading screen, one after the other: the first picture has everything in it.
const relay=(bad,items)=>{
  const now=new Map(),drawn=[],{gl}=make(bad),film={samples:0,depthBuffer:true,scissor:{set(){}},dispose(){},setSize(){},clone(){return {...this}}}
  Object.assign(gl,{fenceSync:()=>({}),flush(){},getSyncParameter:()=>1,SIGNALED:1,deleteSync(){}});let bound=null
  const r={getContext:()=>gl,getRenderTarget:()=>bound,setRenderTarget(t){bound=t},initRenderTarget(){},clear(){},clearDepth(){},properties:{get:m=>({currentProgram:{program:m.p}})},
    render(group){for(const o of group.children){gl.useProgram(o.material.p);drawn.push(o.material.p.name);gl.drawArrays(4,0,3)}}}
  return {gl,drawn,g:{r,mainTarget:film,u:{},sky:{}},list:items.map(name=>({material:{name,p:{name},visible:true},geometry:{},rango:0}))}
}
test('a refused program is tried once more at once, then its short form, and the rest goes on',async()=>{
  const {g,gl,drawn,list}=relay(p=>p.name==='paint',['road','paint','rain']),gone=[]
  guardia(gl,p=>p.name,(p,t)=>{gone.push(t);list[1].material.p={name:'paint, short'}}) // (as ritira in staffetta.js: the material goes on with another program)
  await prova(g,list);assert.deepEqual(drawn,['road','paint','paint','paint, short','rain']);assert.deepEqual(gone,['paint'])
})
test('one that nothing can take the place of does not hold up the loading screen',async()=>{
  const {g,gl,drawn,list}=relay(p=>p.name==='paint',['paint','rain']);guardia(gl,p=>p.name,()=>{});await prova(g,list)
  assert.equal(drawn.at(-1),'rain');assert.ok(drawn.filter(n=>n==='paint').length<=4)
})
test('whoever has something shorter at hand (refused) takes it after the first try',async()=>{
  const {g,gl,drawn,list}=relay(p=>p.name==='livery',['livery','rain']);let told=0;list[0].material.userData={refused(){told++}};guardia(gl,p=>p.name,()=>assert.fail('not given up'))
  await prova(g,list);assert.deepEqual(drawn,['livery','rain']);assert.equal(told,1)
})
