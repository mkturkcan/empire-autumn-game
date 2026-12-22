// The far crowns (src/lontano.js) stand on the ground that is drawn: the
// skyline grid, and over it the ridge ribbon and the hillsides beside the car.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {crownGround,Horizon,inSight} from '../src/lontano.js'
import {crownGLSL} from '../src/fogliame.js'

// a 5 x 5 grid of 50 m cells: a plane rising 1 m in 10 to the east
const plane={x0:0,z0:0,step:50,w:5,h:5},heights=Int16Array.from({length:25},(_,k)=>(k%5)*50)
const at=(g,a,x,z)=>a[Math.round(z/g.step)*g.w+Math.round(x/g.step)]
const sheet=(x0,x1,z0,z1,y)=>({pos:Float32Array.from([x0,y,z0,x1,y,z0,x0,y,z1,x1,y,z1]),rows:2,columns:2,drop:0})

test('half the grid step keeps the slope of the mesh',()=>{
  const g=crownGround(plane,heights,null)
  assert.equal(g.w,9);assert.equal(g.step,25)
  for(const x of [0,25,75,100,175,200])for(const z of [0,25,150,200])assert.ok(Math.abs(at(g,g.hgt,x,z)-x*.1)<1e-4,`${x},${z}`)
})
test('crowns rise onto a ribbon that covers the sunk grid, and only there',()=>{
  const g=crownGround(plane,heights,sheet(40,160,40,160,60))
  assert.ok(Math.abs(at(g,g.hgt,100,100)-60)<1e-3)
  assert.ok(Math.abs(at(g,g.hgt,0,0))<1e-4);assert.ok(Math.abs(at(g,g.hgt,200,200)-20)<1e-4)
})
test('a ribbon below the grid changes nothing',()=>{
  const g=crownGround(plane,heights,sheet(40,160,40,160,-30))
  assert.ok(Math.abs(at(g,g.hgt,100,100)-10)<1e-4)
})
test('near hillsides lift only the near layer',()=>{
  const g=crownGround(plane,heights,null,[sheet(40,160,40,160,45)])
  assert.ok(Math.abs(at(g,g.near,100,100)-45)<1e-3);assert.ok(Math.abs(at(g,g.hgt,100,100)-10)<1e-4)
})
test('cells without survey stay empty',()=>{
  const h=Int16Array.from(heights);h[12]=-32768
  const g=crownGround(plane,h,null)
  assert.equal(at(g,g.hgt,100,100),-9999);assert.equal(at(g,g.hgt,125,100),-9999);assert.ok(at(g,g.hgt,0,0)>-1)
})

// a plain with a ridge 300 m high from x = 900 to 1200, and high ground behind it.
// Only land that fills a whole tile may hide anything: a narrow wall never does.
const land=(ground,w=41,h=9)=>{
  const g={x0:0,z0:0,step:50,w,h},v=Int16Array.from({length:w*h},(_,k)=>ground((k%w)*50)*10)
  const top=crownGround(g,v,null),box=[0,0,(w-1)*50,(h-1)*50]
  return new Horizon(top,box,100,()=>true)
}
const field=map=>[50,150,250,350].flatMap(z=>Array.from({length:19},(_,i)=>[i*100+50,z,Math.hypot(i*100+30,z-250),100,map,1])).sort((a,b)=>a[2]-b[2])
const shown=map=>new Set(inSight(field(map),20,4,250).filter(t=>t[1]===250).map(t=>t[0]))
test('a ridge hides the crowns behind it, never those before it or on it',()=>{
  const s=shown(land(x=>x>=900&&x<=1200?300:0))
  for(const x of [50,150,450,850,950,1050,1150])assert.ok(s.has(x),'lost '+x)
  for(const x of [1450,1550,1850])assert.ok(!s.has(x),'kept '+x)
})
test('high ground that looks over the ridge stays',()=>{
  const s=shown(land(x=>x>=900&&x<=1200?300:x>=1600?900:0))
  for(const x of [1650,1750])assert.ok(s.has(x),'lost '+x)
  assert.ok(!s.has(1450))
  assert.ok(shown(land(x=>x===1000?300:0)).has(1450),'a wall thinner than a tile hid something')
})
test('an open plain hides nothing, and treeless tiles are not drawn',()=>{
  assert.equal(shown(land(()=>0)).size,19)
  const g={x0:0,z0:0,step:50,w:41,h:9},bare=new Horizon(crownGround(g,new Int16Array(41*9),null),[0,0,2000,400],100,()=>false)
  assert.equal(inSight(field(bare),20,4,250).length,0)
})
// A fragment shader that reads a varying its vertex shader does not declare
// fails to link: then the whole far forest is gone, without any message in node.
// What the compiler sees of a program with these names defined.
const seen=(text,...on)=>{
  const open=[],out=[]
  for(const l of text.split('\n')){
    const m=l.match(/^\s*#\s*(ifdef|ifndef|if|elif|else|endif)\b\s*(.*?)\s*(?:\/\/.*)?$/)
    if(!m){if(open.every(Boolean))out.push(l);continue}
    const [,k,x]=m,is=()=>Function('return '+x.replace(/defined\s*\(?\s*(\w+)\s*\)?/g,(_,n)=>on.includes(n)).replace(/\b[A-Za-z_]\w*\b/g,n=>n==='true'||n==='false'?n:'0'))()
    if(k==='endif')open.pop()
    else if(k==='else')open.push(!open.pop())
    else if(k==='elif')open.push(!open.pop()&&!!is())
    else open.push(k==='ifdef'?on.includes(x):k==='ifndef'?!on.includes(x):!!is())
  }
  return out.join('\n')
}
test('the far crowns write every varying their shading reads',()=>{
  const read=f=>fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8')
  const names=s=>[...s.matchAll(/^\s*varying\s+\w+\s+([^;]+);/gm)].flatMap(m=>m[1].split(',').map(x=>x.trim()))
  const veg=read('vegetation.js'),shared=veg.slice(veg.indexOf('const varying=')),far=veg.slice(veg.indexOf('export function farWoodMaterial'))
  const wanted=new Set([...names(shared.slice(0,shared.indexOf('`',shared.indexOf('`')+1))),...names(seen(crownGLSL,'FARWOOD','CHIOMA','RAMI2')),...names(far.slice(0,far.indexOf('\n}\n')))])
  const text=read('lontano.js'),written=new Set(names(text))
  assert.ok(wanted.size>=6,'found the shading')
  for(const n of wanted){
    assert.ok(written.has(n),n+' is not declared in lontano.js')
    assert.match(text,new RegExp('\\b'+n+'\\s*='),n+' is never set')
  }
})
