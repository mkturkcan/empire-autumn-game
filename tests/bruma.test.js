// The mist that carries the sunbeams (src/bruma.js): banks at their places, clear air in the villages.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
globalThis.__route='ny23a'
const {roadPoint,direction,heading,towns,LENGTH,real}=await import('../src/route.js')
const {banks,bruma,brumaAt}=await import('../src/bruma.js')
const {roadSuns,skies}=await import('../src/meridiana.js')
const suns=roadSuns(real.id,real.rot),dir=s=>({x:Math.sin(suns[s].az),z:-Math.cos(suns[s].az)})

test('about one stretch in four has the full mist, each 150 to 300 m long',()=>{
  for(const s of skies){
    const {x,z}=dir(s),list=banks(x,z),long=list.reduce((n,b)=>n+b[1]-b[0],0)/LENGTH
    assert.ok(long>.15&&long<.3,s+' '+long)
    list.forEach((b,i)=>{assert.ok(b[1]-b[0]>=150&&b[1]-b[0]<=300);if(i)assert.ok(b[0]-list[i-1][1]>200)})
    assert.deepEqual(banks(x,z),list)
  }
})
test('it swells over 60 m and more, a dry day has less, villages next to none',()=>{
  const {x,z}=dir('afternoon'),t=bruma(x,z),list=banks(x,z)
  for(const k of ['rain','dry'])for(let i=1;i<t[k].length;i++)assert.ok(Math.abs(t[k][i]-t[k][i-1])*6<=.95)
  t.rain.forEach((v,i)=>{assert.ok(v>.02&&v<=1.0001);assert.ok(t.dry[i]<=v+1e-6)})
  for(const [a,b] of towns)for(let d=a+30;d<b-30&&d<LENGTH;d+=10)if(!list.some(k=>d>k[0]-100&&d<k[1]+100))assert.ok(t.rain[d/10|0]<.25,'village '+d)
  for(const b of list)if(b[2])for(let d=b[0]+20;d<b[1]-20;d+=10)assert.ok(t.dry[Math.round(d/10)]>.97,'judged picture '+d)
})
test('the eye reads the same mist at the same place, and no step on the way',()=>{
  const cam=new T.PerspectiveCamera(),out=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3(),{x,z}=dir('afternoon')
  const at=d=>{roadPoint(d,1.5,1.3,p);cam.position.copy(p);cam.lookAt(p.add(direction(d,q)));cam.updateMatrixWorld();return brumaAt(cam,{x:x*.9,y:.4,z:z*.9},1,out).clone()}
  let old=at(100);const first=new Map()
  for(let d=101;d<4000;d++){const v=at(d);for(const k of 'xyz')assert.ok(Math.abs(v[k]-old[k])<.03,d+' '+k+' '+v[k]+' '+old[k]);if(d%50===0)first.set(d,v);old=v}
  for(const d of [3950,150,2750,350])assert.ok(at(d).distanceTo(first.get(d)??at(d))<.02,'second lap '+d)
})
