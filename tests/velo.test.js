// Smoke has no depth: the shadows that are worked out from the depth of the picture must not lie on it.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.__route='ny23a';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const T=await import('three')
const {Veli,VELI,veliUniforms}=await import('../src/velo.js')
const {Graffio}=await import('../src/graffio.js')
const {airPass}=await import('../src/air.js')
const puffs=list=>{const a=new Float32Array(16*list.length);list.forEach(([x,y,z,r,o],k)=>{a.set([x,y,z,r],16*k);a[16*k+6]=1;a[16*k+8]=o});return a}
const camera=new T.PerspectiveCamera(50,1.7,.2,5000);camera.position.set(0,2,10);camera.updateMatrixWorld(true)

test('Any number of puffs fits into eight balls, and every one of them lies inside one',()=>{
  const v=new Veli(),list=[];let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
  for(let i=0;i<60;i++)list.push([(i%2?6:-4)+rnd()*2,1+rnd()*3,-5+rnd()*2,.3+rnd()*.7,.5])
  const n=v.raccogli(puffs(list),list.length);assert(n>1&&n<=VELI,'balls: '+n)
  for(const [x,y,z,r] of list)assert(v.palle.slice(0,n).some(b=>Math.hypot(x-b.x,y-b.y,z-b.z)+r<=b.r+1e-3),'a puff outside of all')
  assert.equal(v.raccogli(puffs([]),0),0)
  assert.equal(v.raccogli(puffs([[0,1,0,.5,.01]]),1),0,'what nobody sees does not count')
})

test('The eye sees the balls where they are, none behind it, and thick smoke hides more than thin',()=>{
  const v=new Veli(),{fumo,folto,fumi}=veliUniforms;v.mostra();assert.equal(fumi.value,0,'without a camera there is no smoke')
  v.camera=camera;v.raccogli(puffs([[0,2,0,1,.8],[0,2,30,1,.8]]),2);v.mostra()
  assert.equal(fumi.value,1);assert(Math.abs(fumo.value[0].z+10)<1e-3&&Math.abs(fumo.value[0].x)<1e-3);const thick=folto.value[0]
  v.raccogli(puffs([[0,2,0,1,.1]]),1);v.mostra();assert(folto.value[0]<thick*.7&&folto.value[0]>0)
  v.raccogli(puffs([]),0);v.mostra();assert.equal(fumi.value,0,'the smoke has gone')
})

test('Fine and wide shadows read the same smoke, the wide ones also where the fine ones are switched off',()=>{
  const g=new Graffio({sunTrace:{value:0}});assert(g.u.fumi===veliUniforms.fumi&&g.u.fumo===veliUniforms.fumo&&g.u.folto===veliUniforms.folto)
  g.velo=new Veli();g.velo.camera=camera;g.velo.raccogli(puffs([[0,2,0,1,.8]]),1)
  g.draw(null,{u:{mainColor:{value:null}}},{texture:null});assert.equal(veliUniforms.fumi.value,1)
  assert(/ao\*=libero\(positionVS\)/.test(airPass)&&/float libero\(vec3 p\)/.test(airPass))
})

test('A row of blows never lights up more than three times in any second',async()=>{
  const {CrashFX}=await import('../src/crash-fx.js')
  const fx={flare:CrashFX.prototype.flare,time:0,lit:[],flares:{spawn(){fx.lit.push(fx.time);return {p:new T.Vector3(),v:new T.Vector3()}}}},at=new T.Vector3()
  for(let i=0;i<400;i++){fx.time=i*.013;fx.flare(at,1,.4,.8,.1)}
  assert(fx.lit.length>=13,'they are not gone altogether: '+fx.lit.length)
  for(const t of fx.lit)assert(fx.lit.filter(q=>q>=t&&q<t+1).length<=3)
  fx.time=0;const n=fx.lit.length;fx.flare(at,1,.4,.8,.1);assert.equal(fx.lit.length,n+1,'a new drive begins with a clear record')
})
