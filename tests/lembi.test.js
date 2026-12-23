// A loose panel takes no foreign sheet along (scocca.js). The seam between a bumper and the rest runs through triangles that belong to both. The paint of
// crumpled sheet cuts them there, every other program draws them from corner to corner: the whole paint, which a Mac wears until the other is linked, and
// the shadow map. The floor of the sports cars is one sheet of four metres that touches both bumpers: it flew off with them, a black line between two cars.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {sameArray} from './uguale.mjs'
globalThis.__route='ny23a';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
const at=path=>new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)
let kind='' // which of the packets of a model is wanted ('' the full one, -lite, -via); without a page the loader asks for the first two only
globalThis.fetch=async path=>new Response(await readFile(at(String(path).replace(/(-lite|-via)?\.car$/,kind+'.car'))))
const {Group,MeshDepthMaterial,Vector4}=await import('three')
const {models}=await import('../src/fleet.js')
const {vehicleData,Motor}=await import('../src/motor.js')
const {LightRig,common}=await import('../src/light.js')
const {PanelDamage}=await import('../src/damage.js')
const {DentSolver,contactFrame}=await import('../src/damage-core.js')
const {CrashFX}=await import('../src/crash-fx.js')
const {dentro,pezzi}=await import('../src/scocca.js')
const {lamiera}=await import('../src/poi.js')

const REACH=.25+1e-6 // (m; the border triangles of a mesh stay below it, foreign sheets begin at .3)
const packets=[]
for(let id=0;id<models.length;id++)for(kind of ['-lite','-via',''])if(existsSync(at('models/'+models[id].file+kind+'.car')))packets.push([models[id].file+(kind||' full'),await vehicleData(id,kind!=='')])
const sourceOf=d=>({rest:d.body.attributes.position.array,ids:d.body.attributes.finish.array,idx:d.body.index.array,front:d.front,rear:d.rear})
// How far the farthest corner of a triangle lies outside of a region.
const out=({rest,ids,idx},zona,i)=>Math.max(...[0,1,2].map(k=>{const v=idx[i+k];return -dentro(zona,rest[3*v],rest[3*v+1],rest[3*v+2],ids[2*v])}))

test('In every packet of the fleet the foreign sheets come last in the list of a panel, and none is lost',()=>{
  assert(packets.length>=30&&['0-lite','pickup-via','coupe full'].every(n=>packets.some(([m])=>m===n)),'every packet of every body: '+packets.length)
  let foreign=0,pulite=0
  for(const [name,d] of packets){
    const s=sourceOf(d)
    for(const p of pezzi(s,models[d.model??d.variant??d.id].file)){
      const short=p.corti??p.tri.length
      // (a panel that is a sheet of its own, with a real gap round it, comes off whole: it may reach further, but then nothing of it stays behind)
      const suo=i=>p.pulito&&s.ids[2*s.idx[i]]===0
      if(p.pulito){
        pulite++
        const key=v=>((Math.round(s.rest[3*v]*1e4)+2e4)*6e4+Math.round(s.rest[3*v+1]*1e4)+1e4)*2e5+Math.round(s.rest[3*v+2]*1e4)+1e5,mine=new Set(),list=new Set(p.full)
        for(const i of p.full)if(suo(i)){assert(out(s,p.zona,i)<.45,`${name}, ${p.name}: ${out(s,p.zona,i).toFixed(2)} m`);for(let k=0;k<3;k++)mine.add(key(s.idx[i+k]))}
        let left=0;for(let i=0;i<s.idx.length;i+=3)if(s.ids[2*s.idx[i]]===0&&s.idx[i]!==s.idx[i+1]&&!list.has(i)&&(mine.has(key(s.idx[i]))||mine.has(key(s.idx[i+1]))||mine.has(key(s.idx[i+2]))))left++
        assert.equal(left,0,`${name}, ${p.name}: ${left} triangles of its sheet stay on the car`)
      }
      p.tri.forEach((i,n)=>{if(suo(i))return;const far=out(s,p.zona,i);if(n<short)assert(far<=REACH,`${name}, ${p.name}: a sheet reaches ${far.toFixed(2)} m out of it`);else{assert(far>REACH-2e-6);foreign++}})
      assert.equal(new Set(p.tri).size,p.tri.length)
      if(p.tri.length){assert(p.full.length&&short>=p.full.length,name+', '+p.name);assert(p.full.every(i=>suo(i)||out(s,p.zona,i)<=0),'what leaves the car lies wholly inside')}
    }
  }
  assert(foreign>200,'the floors of the sports cars, the frame of the trucks: '+foreign)
  assert(pulite>40,'bonnets, lids and doors that are sheets of their own: '+pulite)
})

const rig=new LightRig({})
test('Only the paint that cuts along the gaps draws the foreign sheets with the loose piece, before and after it is linked',()=>{
  const ready=lamiera.ready
  try{
    for(const [name,d] of packets.filter(([n])=>/^(0-lite|2-lite|hauler-lite|pickup-via)$/.test(n))){
      lamiera.ready=false
      const car=new Motor({...d,body:d.body.clone()},rig.u,common,0),panel=new PanelDamage(car,null,new Vector4()),s=panel.source,shadow=new MeshDepthMaterial()
      const list=panel.scocca.parts(),whole=car.shell.geometry.index.array.slice()
      // (as the renderer does it: the hook of the object, then its range; an override material goes in there too)
      const drawn=(m,paint)=>{
        m.onBeforeRender(null,null,null,m.geometry,paint,null)
        const {start,count}=m.geometry.drawRange,a=m.geometry.index.array.slice(start,Math.min(m.geometry.index.count,start+count));m.onAfterRender(null,null,null,m.geometry,paint,null)
        return a
      }
      const far=(zona,a)=>{let f=-9;for(const v of a)f=Math.max(f,-dentro(zona,s.rest[3*v],s.rest[3*v+1],s.rest[3*v+2],s.ids[2*v]));return f}
      const blow=(z,dv)=>panel.strike({point:[.3,.5,z],normal:[0,0,Math.sign(z)],speed:12,deltaV:dv,traffic:true})
      blow(-2.2,16);blow(2.2,16)
      const open=()=>panel.scocca.moti.map((m,k)=>[list[k],m]).filter(([,m])=>m.mesh)
      assert(open().some(([p])=>p.name==='muso')&&open().some(([p])=>p.name==='coda'),name)
      for(const [p,{mesh}] of open()){
        assert.equal(mesh.material,panel.original,'the whole paint for now')
        for(const paint of [panel.original,shadow]){const a=drawn(mesh,paint);assert(a.length>0);assert(far(p.zona,a)<=REACH,`${name}, ${p.name}: ${far(p.zona,a).toFixed(2)} m`)}
        assert(far(p.zona,mesh.geometry.index.array.slice(0,Math.min(mesh.geometry.index.count,mesh.geometry.drawRange.count)))<=REACH,'between two draws as well')
        // what the piece leaves out stays with the car
        const kept=new Set();const shell=car.shell.geometry.index.array;for(let i=0;i<shell.length;i+=3)if(shell[i]!==shell[i+1])kept.add(i)
        for(const i of p.tri.subarray(p.corti))assert(kept.has(i))
      }
      // the program is there: every piece wears it, and it gets all it has to cut
      lamiera.ready=true;panel.dress()
      for(const [p,{mesh}] of open()){
        assert.equal(mesh.material,panel.material)
        assert.equal(drawn(mesh,panel.material).length,3*p.tri.length,'nothing is missing at the gap')
        assert(far(p.zona,drawn(mesh,shadow))<=REACH,'nor does its shadow grow')
      }
      panel.repair();sameArray(car.shell.geometry.index.array,whole)
      // and the same once more, with the lists that are there already
      lamiera.ready=false;blow(2.2,16)
      for(const [p,{mesh}] of open())assert(far(p.zona,drawn(mesh,mesh.material))<=REACH)
      panel.dispose();car.material.dispose()
    }
  }finally{lamiera.ready=ready}
})

test('A corner that a broken contact would throw across the road goes back to its place, and a sound dent stays as it is',()=>{
  const d=packets.find(([n])=>n==='0-lite')[1],s={...sourceOf(d),normal:d.body.attributes.normal.array,scale:32767,variant:d.variant}
  const blow=contactFrame({point:[.2,.5,-2.2],normal:[0,0,-1],speed:20,deltaV:14,traffic:true}),real={...blow,vero:true,D:.4,coat:.42,centro:.2,largo:9,alto:9,obl:0,ruote:[]}
  const gone=q=>{let m=0;for(let i=0;i<s.rest.length;i+=3){const e=Math.hypot(q[i]-s.rest[i],q[i+1]-s.rest[i+1],q[i+2]-s.rest[i+2]);if(!(e<=m))m=e}return m}
  for(const f of [blow,real]){
    const sound=new DentSolver(s);assert(sound.strike(f));const far=gone(sound.position);assert(far>.1&&far<.95,'a dent, no more: '+far)
    for(const broken of [{px:NaN,centro:NaN},{crush:NaN,centro:NaN},{nz:-1e4,D:1e5,crush:1e5},{centro:1e9,obl:1e9}]){
      const t=new DentSolver(s);t.strike({...f,...broken});assert(gone(t.position)<=1.2,JSON.stringify(broken)+' '+gone(t.position))
    }
    // straight at the guard: one corner out of bounds, one that is no number, one in its dent
    const t=new DentSolver(s);t.position[0]+=40;t.position[4]=NaN;t.position[6]+=.3;t.changedIndices.set([0,1,2]);t.affected=3;t.trattieni()
    assert.deepEqual([...t.position.slice(0,6)],[...s.rest.slice(0,6)]);assert(Math.abs(t.position[6]-s.rest[6]-.3)<1e-6)
  }
})

test('A loose piece without a place is not drawn, and one that hangs comes back to its angle',()=>{
  const [,d]=packets.find(([n])=>n==='0-lite'),car=new Motor({...d,body:d.body.clone()},rig.u,common,0),panel=new PanelDamage(car,null,new Vector4()),q=panel.scocca
  const stay=new Group(),fx={stay,time:1},s={d:500,l:1,vel:0,ax:0,ay:0};car.updateMatrixWorld(true);q.step(fx,s,.016,null)
  panel.strike({point:[.3,.5,2.2],normal:[0,0,1],speed:12,deltaV:9,traffic:true})
  const k=1,m=q.moti[k];assert.equal(m.state,1)
  m.a=NaN;q.step(fx,s,.016,null);assert(Number.isFinite(m.a)&&m.mesh.matrix.elements.every(Number.isFinite)&&Number.isFinite(m.mesh.position.x+m.mesh.quaternion.w))
  q.stacca(k,null,null);assert.equal(m.state,3);assert.equal(m.mesh.parent,stay);q.step(fx,s,.016,null);assert(m.mesh.visible)
  // the car leaves the picture: the bumper it has lost falls on, and once it lies there nobody asks for it any more
  panel.detach();const all=Object.assign(Object.create(CrashFX.prototype),{player:{},traffic:new Map(),parked:new Map([[s,panel]])}),high=m.body.p.y+=3
  assert(all.pannelli());assert.deepEqual(all.mossi,[q,s]);for(let i=0;i<60;i++)q.step(fx,s,.016,null);assert(m.body.p.y<high-.5,'it stands in the air: '+(m.body.p.y-high))
  m.body.settled=true;assert(!all.pannelli());m.body.settled=false;assert(panel.attach(car))
  m.body.v.x=NaN;q.step(fx,s,.016,null);assert(!m.mesh.visible&&m.body.settled)
  panel.dispose();car.material.dispose()
})

test('The dark lines of the gaps and the letters go where the sheet below them goes, blow after blow',()=>{
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  // the nearest point of a triangle by search (another way than the one of the solver)
  const near=(p,T)=>{
    let best=9,at=[.33,.33];for(let step=.2;step>.002;step/=3){const [a,b]=at;for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      const s=Math.min(1,Math.max(0,a+i*step)),t=Math.min(1-s,Math.max(0,b+j*step)),e=sub(p,[0,1,2].map(k=>T[0][k]*(1-s-t)+T[1][k]*s+T[2][k]*t)),q=dot(e,e);if(q<best){best=q;at=[s,t]}}}
    return [Math.sqrt(best),[1-at[0]-at[1],...at]]
  }
  let all=0
  for(const name of ['0 full','2 full','coupe-lite','sedan-lite']){
    const d=packets.find(([n])=>n===name)[1],s={...sourceOf(d),normal:d.body.attributes.normal.array,scale:32767,variant:d.variant},{rest,ids,idx}=s,t=new DentSolver(s),at=(a,v)=>[a[3*v],a[3*v+1],a[3*v+2]]
    // some strips ahead, each with the painted triangle it lies on
    const strips=[];for(let v=0;v<ids.length/2;v++)if((ids[2*v]===3||ids[2*v]===15)&&rest[3*v+2]<d.front+1.7)strips.push(v)
    const some=strips.filter((v,i)=>i%Math.ceil(strips.length/320)===0),on=[]
    for(const v of some){
      const p=at(rest,v);let best=[.006]
      for(let i=0;i<idx.length;i+=3){
        const q=[idx[i],idx[i+1],idx[i+2]];if(ids[2*q[0]]!==0||[0,1,2].some(j=>Math.min(...q.map(k=>rest[3*k+j]))>p[j]+.006||Math.max(...q.map(k=>rest[3*k+j]))<p[j]-.006))continue
        const [e,w]=near(p,q.map(k=>at(rest,k)));if(e<best[0])best=[e,w,q]
      }
      if(best[1])on.push([v,...best])
    }
    assert(on.length>20,name+': '+on.length+' corners lie on the sheet')
    for(const [x,z,dv] of [[.35,-2.2,22],[-.6,-2,14],[.1,-2.25,9]])t.strike(contactFrame({point:[x,.55,z],normal:[0,0,-1],speed:28,deltaV:dv,closing:2*dv,traffic:true}))
    let worst=0,moved=0
    for(const [v,,w,q] of on){
      const go=f=>[0,1,2].map(k=>w[0]*f(q[0])[k]+w[1]*f(q[1])[k]+w[2]*f(q[2])[k]),sheet=sub(go(k=>at(t.position,k)),go(k=>at(rest,k))),mine=sub(at(t.position,v),at(rest,v)),e=sub(mine,sheet)
      worst=Math.max(worst,Math.hypot(...e));if(Math.hypot(...sheet)>.05)moved++;assert(Number.isFinite(mine[0]+mine[1]+mine[2]))
    }
    assert(moved>10,name+': dented there: '+moved);assert(worst<.011,`${name}: a strip leaves its sheet by ${(100*worst).toFixed(1)} cm`);all+=on.length
  }
  assert(all>200)
})

test('A panel that opens takes the dark lines around it away; the repair brings every one of them back',()=>{
  let many=0
  for(const name of ['0-lite','2-lite','coupe-lite','hauler-lite','pickup-via','sedan-lite']){ // (the sedan and the pickup still have drawn gap lines; the gaps of the coupe and the hauler are cut since Dec 23)
    const d=packets.find(([n])=>n===name)[1],car=new Motor({...d,body:d.body.clone()},rig.u,common,0),panel=new PanelDamage(car,null,new Vector4()),q=panel.scocca,s=panel.source,list=q.parts()
    panel.strike({point:[.3,.5,-2.2],normal:[0,0,-1],speed:20,deltaV:18,closing:30,traffic:true})
    const open=q.moti.map((m,k)=>[list[k],m]).filter(([,m])=>m.mesh);assert(open.some(([p])=>p.name==='muso')&&open.some(([p])=>p.name==='cofano'),name)
    const shell=panel.geometry.index.array
    for(const [p,{mesh}] of open){
      const mine=new Set(p.linee);many+=p.linee.length
      for(const i of p.linee){assert.equal(s.ids[2*s.idx[i]],3);assert(shell[i]===shell[i+1]&&shell[i]===shell[i+2],`${name}, ${p.name}: the line stays with the car`)}
      for(const i of p.tri)assert(!mine.has(i),`${name}, ${p.name}: the line flies along`)
      assert.equal(mesh.geometry.index.count,3*p.tri.length)
    }
    // what is drawn stays drawn: only the lines are gone, not the grille, the bumper's black part or the badge
    let dark=0,gone=0;const taken=new Set(open.flatMap(([p])=>[...p.linee]));for(let i=0;i<s.idx.length;i+=3)if(s.ids[2*s.idx[i]]===3){dark++;if(taken.has(i))gone++}
    assert(gone<.6*dark,name+`: ${gone} of ${dark} dark triangles are gap lines`)
    panel.repair();let same=true;for(let i=0;i<s.idx.length;i++)if(panel.geometry.index.array[i]!==s.idx[i])same=false
    assert(same,name+': whole again');panel.dispose();car.material.dispose()
  }
  assert(many>250,'lines of the opened panels: '+many)
})
