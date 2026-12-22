import test from 'node:test'
import assert from 'node:assert/strict'
import {guardia,rifiuti,dubbio,svesti} from '../src/guardia.js'
import {livree} from '../src/vernice.js'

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
  const rock={name:'rock'},{gl,log}=make(()=>true,()=>{for(const t=performance.now();performance.now()-t<6;);return false}),gone=[]
  guardia(gl,p=>p.name,(p,t)=>gone.push(t))
  gl.useProgram(rock);for(let k=0;k<40;k++){gl.drawArrays(4,0,3);await frame()}
  assert.deepEqual(gone,['rock']);assert.ok(log.length>=24&&log.length<30,'tried '+log.length+' times')
})
