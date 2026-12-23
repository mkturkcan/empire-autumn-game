// Collisions on the real roads: the car as a body in space, what stands beside the
// road, parked cars that give way, the moment of impact, and the beam that bends.
import test from 'node:test'
import assert from 'node:assert/strict'
import {sameArray} from './uguale.mjs'
globalThis.__route='ny23a';globalThis.location={search:''}
const R=await import('../src/route.js')
const {Drive}=await import('../src/drive.js')
const {Solidi,terra}=await import('../src/solidi.js')
const {Spinta}=await import('../src/spinta.js')
const {colpo,GUARDA}=await import('../src/colpo.js')
const {RailHistory,railKind}=await import('../src/rails.js')
const {BarrierMeshes}=await import('../src/rail-repair.js')
const {roadData,corridor}=await import('../src/road.js')
const {dentro,regioni,nomi}=await import('../src/scocca.js')
const {Vetri,generi}=await import('../src/vetri.js')
const {Scintille}=await import('../src/scintille.js')
const {scrivi,voci}=await import('../src/sonic-crash.js')
const {Forme}=await import('../src/forme.js')
const {Birilli}=await import('../src/birilli.js')
const {integrate}=await import('../src/debris.js')
const {BufferAttribute,BufferGeometry,Group,Mesh,MeshBasicMaterial,Vector3}=await import('three')

const D=700,H=1/120
const via=(world,ev=()=>{})=>{
  const s=new Drive(ev),solidi=new Solidi(world);s.trafficEnabled=false;s.reset(D-30);for(const t of s.traffic)t.active=false
  s.solidi=solidi;for(let i=0;i<8;i++)solidi.update(D-30,true);s.started=true
  return {s,solidi,go(d,l,yaw,v){Object.assign(s,{d,l,yaw,vel:v,gear:2});s.setRatio(true)}}
}
const posto=(dd,l,turn,variant='sedan')=>{const p=R.roadPoint(D+dd,l,0);return {x:p.x,y:p.y,z:p.z,yaw:R.heading(D+dd)+turn,pitch:0,roll:0,variant,tint:'#a33',d:D+dd,posa:Array(16).fill(0)}}
const parla=s=>({v:Math.hypot(s.vel,s.sideVel)})

test('A trunk beside a real road stops the car where it stands, and the car comes to rest',()=>{
  const hits=[],{s,solidi,go}=via({grove:()=>[]},(k,d)=>{if(k==='impact')hits.push(d)})
  const p=R.roadPoint(D,7.4,0),y=terra(D,7.4,p.x,p.z)
  solidi.put({kind:'tree',what:'legno',x:p.x,z:p.z,r:.3,y0:y-1,y1:y+9,m:1e9,hold:Infinity,d:D})
  go(D-16,3.6,Math.atan2(3.8,16),20)
  let close=9,E=1e9
  for(let i=0;i<360;i++){
    s.tick({throttle:0,turn:0,brake:0,hand:0},H)
    assert([s.d,s.l,s.yaw,s.vel,s.sideVel,s.rot].every(Number.isFinite))
    const q=R.roadPoint(s.d,s.l,0);close=Math.min(close,Math.hypot(q.x-p.x,q.z-p.z))
    if(s.volo){const b=s.volo,e=.5*b.v.lengthSq()+9.81*b.p.y;assert(e<E+4,'no energy out of nothing');E=Math.min(E,e)}
  }
  assert(hits.length&&Math.max(...hits.map(h=>h.deltaV))>11)
  assert(close>1.25,'it never gets into the trunk: '+close.toFixed(2))
  assert(parla(s).v<6)
})
test('A parked car takes its share of the blow, slides, stops and goes home with a new start',()=>{
  const seen=[],spot=posto(0,1.6,Math.PI/2),home={...spot},next=posto(1.2,5.9,Math.PI/2+.05)
  const {s,solidi,go}=via({grove:()=>[],parked:{list:[spot,next]}},(k,d)=>{if(k==='impact'&&d.other)seen.push(d)}),fx={rivals:[]},P=new Spinta(fx,solidi,new Map())
  for(const l of [...solidi.map.values()])for(const q of l)if(q.kind==='parked')P.corpo(q)
  assert.equal(P.corpi.length,2)
  go(D-16,1.6,0,18);let fast=0,moved=0
  for(let i=0;i<600;i++){
    s.tick({throttle:0,turn:0,brake:0,hand:0},H);if(!s.volo)P.passo(H,s);P.mostra(s,H)
    const b=P.corpi.find(b=>b.spot===spot);fast=Math.max(fast,Math.hypot(b.vx,b.vz));moved=Math.hypot(spot.x-home.x,spot.z-home.z)
    assert(Number.isFinite(spot.x+spot.z+spot.yaw+spot.y))
  }
  assert(seen.length>0)
  const h=seen.reduce((a,b)=>a.deltaV>b.deltaV?a:b)
  assert(h.otherPoint&&h.otherNormal&&h.otherDeltaV>1.5)
  assert(fast>3&&fast<15,'speed after the push '+fast.toFixed(1))
  assert(moved>.6&&moved<14,'pushed by '+moved.toFixed(1))
  assert(P.corpi.every(b=>!b.sveglio),'everything stands again')
  P.rimetti()
  assert.equal(P.corpi.length,0)
  assert(Math.hypot(spot.x-home.x,spot.z-home.z)<1e-9&&spot.yaw===home.yaw)
})
test('Impact feel: off leaves the clock alone, full stops it for a moment and gives it back',()=>{
  const s={time:4,volo:null},hit={deltaV:14,normal:[0,0,-1]}
  colpo.clear();colpo.forza=0;colpo.hit(s,hit)
  assert.equal(colpo.tempo(s,1/60),1/60)
  colpo.clear();colpo.forza=1;colpo.cinema=true;colpo.hit(s,hit)
  let run=0,wall=0,first=colpo.tempo(s,1/60);assert(first<.002,'the clock stops')
  for(let i=0;i<240;i++){run+=colpo.tempo(s,1/60);wall+=1/60}
  assert(wall-run>.2&&wall-run<1.4)
  assert(Math.abs(colpo.tempo(s,1/60)-1/60)<1e-9)
  colpo.clear()
})
test('A real crash is looked at for 1.0 to 1.6 s on the wall, slow, and then the car has to be set back; a light hit interrupts nothing',()=>{
  // seconds on the wall until the car is asked back; a car that stands (volo null), or one that still flies and rolls
  const look=(dv,more={},wall=4)=>{
    const s={time:9,wrecked:dv>=15,wreckTime:0,volo:null,...more};colpo.clear();colpo.forza=more.forza??1;colpo.cinema=more.cinema??true
    colpo.hit(s,{deltaV:dv,normal:[0,0,-1],critical:dv>=15})
    let t=0,drive=0;while(t<wall){const run=colpo.tempo(s,1/60);t+=1/60;drive+=run;s.time+=run;if(s.wrecked)s.wreckTime+=run;if(colpo.dopo(s))break}
    return {t,drive,again:colpo.dopo(s)}
  }
  const light=look(15.5),hard=look(38),race=look(38,{competing:true}),trial=look(38,{racing:true}),flies=look(16,{volo:{grounded:0,level:.2}})
  assert(Math.abs(light.t-GUARDA[0])<.06,'just over the limit: '+light.t.toFixed(2));assert(Math.abs(hard.t-GUARDA[1])<.04,'the worst: '+hard.t.toFixed(2))
  assert(Math.abs(race.t-1)<.04&&Math.abs(trial.t-1)<.04,'in a race and against the clock');assert(Math.abs(flies.t-GUARDA[1])<.04,'as long as it flies one looks on')
  for(const e of [light,hard,race])assert(e.drive<e.t*.75,'slow: '+e.drive.toFixed(2)+' s of the drive in '+e.t.toFixed(2))
  assert(hard.again,'it is asked back in every tick until that is done')
  const calm=look(38,{cinema:false});assert(Math.abs(calm.t-GUARDA[1])<.04&&calm.drive>1.4,'with the slow motion switched off the time stays the same')
  assert(look(11).t>=4&&!look(11).again,'11 m/s: he drives on')
  const corner=look(13);assert(Math.abs(corner.t-GUARDA[0])<.06&&corner.again,'13 m/s, though the car would still drive: '+corner.t.toFixed(2)) // (a crash ends in the recovery)
  // a car that never was in a crash, but lies on its roof, hangs somewhere or is far out, is asked back as before
  for(const b of [{stuck:.8},{far:.3},{wedged:2.7}])assert.equal(colpo.dopo({wrecked:false,wreckTime:0,volo:{grounded:4,level:1,stuck:0,far:0,wedged:0,...b}}),true)
  assert.equal(colpo.dopo({wrecked:false,wreckTime:0,volo:{grounded:4,level:1,stuck:.2,far:0,wedged:.3}}),false)
  // two at one road have two clocks: they wait as they did
  assert.equal(colpo.dopo({pair:{},wrecked:true,wreckTime:2}),false);assert.equal(colpo.dopo({pair:{},wrecked:true,wreckTime:2.5}),true)
  colpo.clear();colpo.forza=1;colpo.cinema=true
})
test('A beam bends bay by bay to the same shape as all at once, and stands still after it has trembled',()=>{
  const material=new MeshBasicMaterial(),materials=Object.fromEntries(['hill','road','hard','stream','sign'].map(k=>[k,material]))
  let k=33;while(!railKind(k*80+40,1))k++
  const strikes=[[21,3],[23.2,2],[26,5],[31,1.4],[33.5,7]],make=()=>new Map([[k,corridor(k*80,materials,roadData(k*80))]]),paint=[.1,.3,.2]
  const one=new RailHistory(),A=make(),wearA=new BarrierMeshes()
  let time=0
  for(const [d,dv] of strikes){one.strike(k*80+d,1,dv,30,true,paint);for(let i=0;i<4;i++)wearA.apply(one,A,k,time+=1/60)}
  const hard=g=>g.get(k).getObjectByName('hard').geometry.attributes,rest=hard(A).position.array.slice()
  let shaken=0
  for(let i=0;i<100;i++){wearA.apply(one,A,k,time+=1/60);if(i>90)assert.equal(one.tremito,null)}
  for(let i=0;i<rest.length;i++)shaken=Math.max(shaken,Math.abs(rest[i]-hard(A).position.array[i]))
  assert(shaken>.0005,'it trembled')
  const two=new RailHistory();for(const [d,dv] of strikes)two.strike(k*80+d,1,dv,30,true,paint);two.tremito=null
  const B=make();new BarrierMeshes().apply(two,B,k,0)
  sameArray(hard(A).position.array,hard(B).position.array)
  sameArray(hard(A).enamel.array,hard(B).enamel.array)
  let bent=0;const base=B.get(k).getObjectByName('hard').geometry,old=roadData(k*80).find(q=>q.name==='hard').packet.position
  for(let i=0;i<old.length;i++)bent=Math.max(bent,Math.abs(old[i]-hard(A).position.array[i]))
  assert(base&&bent>.1&&bent<.6,'bent by '+bent.toFixed(2))
  assert(hard(A).normal.array.every(Number.isFinite))
})
test('Every part of a body belongs to the region its name says',()=>{
  const list=regioni('coupe',{x:.93,y0:.12,y1:1.3,z0:-2.25,z1:2.2},-1.25,1.2,.34)
  assert(list.length>=5&&list.every(r=>nomi.includes(r.name)&&r.zona))
  const at=(x,y,z)=>list.filter(r=>dentro(r.zona,x,y,z,0)>0).map(r=>r.name)
  assert(at(0,.4,-2.2).includes('muso'));assert(at(0,.4,2.15).includes('coda'))
  assert(!at(0,1.25,0).length,'the roof stays')
  // the hand's breadth of sheet between a bumper and the wheel arch goes with the bumper (left to the wing it swept across the wheel, a tongue down to the road)
  for(const x of [-.9,.9]){assert.equal(at(x,.4,-1.65)[0],'muso');assert.equal(at(x,.4,1.6)[0],'coda');assert.equal(at(x,.75,-1.65)[0],x<0?'parafL':'parafR','the wing above it stays a wing')}
  assert(!at(.3,.4,-1.65).includes('muso')&&!at(.3,.4,1.6).includes('coda'),'and nothing of the floor between the wheels')
})
test('Glass, grit and sparks: written once, in a ring that never grows',()=>{
  const U=v=>({value:v}),u={sun:U(new Vector3(0,1,0)),keyLight:U(new Vector3()),bounce:U(new Vector3()),under:U(0)},p=new Vector3(3,1,2),v=new Vector3(8,0,0),o=new Vector3(),n=new Vector3(0,1,0)
  const q=new Vetri(u,200)
  for(const kind of Object.keys(generi))q.butta(1,kind,70,p,.5,v,2,2,o,n,[.4,.4,.4])
  assert.equal(q.data.length,200*20);assert(q.used<=200&&q.data.every(Number.isFinite));assert(q.mesh.visible)
  q.update(80);assert(!q.mesh.visible,'gone after its life')
  const s=new Scintille(u,300)
  for(let i=0;i<9;i++)s.getto(2+i*.016,90,p,new Vector3(1,0,0),30,2,new Vector3(0,0,1),n,o)
  assert(s.used<=300&&s.data.every(Number.isFinite)&&s.mesh.visible)
  s.update(4.2);assert(!s.mesh.visible)
})
test('Every layer of the crash sound is a clean short buffer',()=>{
  for(const name of voci){
    const a=scrivi(name,16000);let top=0,sum=0;for(const x of a){assert(Number.isFinite(x));top=Math.max(top,Math.abs(x));sum+=x}
    assert(top>.3&&top<=1,name+' '+top);assert(Math.abs(sum/a.length)<.03,name);assert(Math.abs(a[a.length-1])<.02,name+' ends in silence')
  }
})

// a merged mesh as the houses are drawn: a mailbox on its post and, further off, the wall of a house
const scatole=list=>{
  const pos=[],info=[],idx=[]
  for(const [x,y,z,hx,hy,hz,code] of list){
    const n=pos.length/3
    for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1]){pos.push(x+a*hx,y+b*hy,z+c*hz);info.push(code,0,0,0)}
    for(const [a,b,c,d] of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])idx.push(n+a,n+b,n+c,n+a,n+c,n+d)
  }
  const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(pos),3));g.setAttribute('info',new BufferAttribute(new Uint8Array(info),4));g.setIndex(new BufferAttribute(new Uint32Array(idx),1));return new Mesh(g,new MeshBasicMaterial())
}
test('A mailbox is found in the drawn mesh, breaks off under the car, flies, and stands again after a new start',()=>{
  const L=5.6,a=R.roadPoint(D,L,0),y=terra(D,L,a.x,a.z),b=R.roadPoint(D+14,11,0),yb=terra(D+14,11,b.x,b.z)
  const mesh=scatole([[a.x,y+.5,a.z,.05,.55,.05,4],[a.x,y+1.12,a.z,.12,.12,.24,8],[b.x,yb+2,b.z,3,2.4,.15,0]]),before=mesh.geometry.index.array.slice()
  const seen=[],hits=[],{s,solidi,go}=via({grove:()=>[]},(k,d)=>{if(k==='smash')seen.push(d);if(k==='impact')hits.push(d)}),forme=new Forme(solidi,()=>[{mesh,code:'info'}])
  for(let i=0;i<40;i++)forme.step(a.x,a.z)
  const box=[...solidi.map.values()].flat().find(q=>q.kind==='cosa'),wall=[...solidi.map.values()].flat().some(q=>q.kind==='casa')
  assert(box&&wall);assert.equal(box.tris,24);assert(box.hold<Infinity&&box.m<60,box.tipo+' '+box.m)
  const U=v=>({value:v}),u={sun:U(new Vector3(0,1,0)),keyLight:U(new Vector3()),bounce:U(new Vector3()),under:U(0)}
  const stay=new Group(),fx={stay,vetri:new Vetri(u,400),time:0,distance:D,impact(){},cloud:()=>({})},B=new Birilli(fx,solidi)
  go(D-12,L-.3-Math.sin(.06)*12,.06,17)
  for(let i=0;i<120;i++){s.tick({throttle:0,turn:0,brake:0,hand:0},H);fx.time=s.time;B.step(s,H,null)}
  assert.equal(seen.length,1);assert(box.gone);assert(s.vel>14,'it costs a little speed only');assert(!s.wrecked)
  assert(stay.children.length>=1&&stay.children.every(m=>m.geometry.attributes.info))
  const real=m=>{const i=m.geometry.index.array,p=m.geometry.attributes.position.array;let n=0;for(let t=0;t<i.length;t+=3)if(i[t]!==i[t+1])n++;return n};assert.equal(stay.children.reduce((s,m)=>s+real(m),0),24,'its triangles went along')
  const now=mesh.geometry.index.array;assert(now.slice(0,72).every(i=>i===now[0]),'it left the merged mesh');assert.deepEqual(now.slice(72),before.slice(72))
  assert(stay.children.some(m=>Math.hypot(m.position.x-a.x,m.position.z-a.z)>1.5),'it flew')
  assert(stay.children.every(m=>[m.position.x,m.position.y,m.position.z].every(Number.isFinite)))
  B.restore();sameArray(mesh.geometry.index.array,before);assert(!box.gone&&!stay.children.length)
})
test('A heap of raked leaves bursts once, costs nothing, lies flat afterwards and is raked again for a new start',()=>{
  const L=5.9,a=R.roadPoint(D,L,0),y=terra(D,L,a.x,a.z),mesh=scatole([[a.x,y+.12,a.z,.45,.16,.45,47]]),before=mesh.geometry.index.array.slice()
  // its skin of leaves is a mesh of its own (U round 40); a bush beside it must stay
  const g=new BufferGeometry(),p=[],uv=[],kind=[];for(let i=0;i<8;i++){p.push(a.x+.5*Math.cos(i),y+.05+.2*(i&1),a.z+.5*Math.sin(i));uv.push(40,0);kind.push(0,0,0)}
  for(let i=0;i<4;i++){p.push(a.x+.3,y+.1+.15*i,a.z+.4);uv.push(.5,.5);kind.push(0,255,0)}
  g.setAttribute('position',new BufferAttribute(new Float32Array(p),3));g.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));g.setAttribute('info',new BufferAttribute(new Uint8Array(kind),3));g.computeBoundingSphere()
  const skin=new Mesh(g);skin.name='Shrubs and hedges';mesh.add(skin);const was=g.attributes.position.array.slice()
  const seen=[],{s,solidi,go}=via({grove:()=>[]},(k,d)=>{if(k==='smash')seen.push(d)}),forme=new Forme(solidi,()=>[{mesh,code:'info'}]);for(let i=0;i<40;i++)forme.step(a.x,a.z)
  const heap=[...solidi.map.values()].flat().find(q=>q.tipo==='mucchio');assert(heap,'found')
  const U=v=>({value:v}),u={sun:U(new Vector3(0,1,0)),keyLight:U(new Vector3()),bounce:U(new Vector3()),under:U(0)}
  const stay=new Group(),fx={stay,vetri:new Vetri(u,1400),time:0,distance:D,impact(){},cloud:()=>({}),fonti:()=>[{mesh}]},B=new Birilli(fx,solidi)
  go(D-10,L-.3-Math.sin(.06)*10,.06,15);for(let i=0;i<120;i++){s.tick({throttle:0,turn:0,brake:0,hand:0},H);fx.time=s.time;B.step(s,H,null)}
  assert.deepEqual(seen.map(e=>e.kind),['mucchio']);assert(s.vel>13,'nothing stops the car: '+s.vel);assert(fx.vetri.used>120,'leaves in the air: '+fx.vetri.used);assert(!stay.children.length)
  const q=g.attributes.position.array;for(let i=0;i<8;i++)assert(q[3*i+1]<y+.09);assert.deepEqual(q.slice(24),was.slice(24))
  B.restore();assert.deepEqual(q,was);sameArray(mesh.geometry.index.array,before);assert(!heap.gone)
})
test('Smoke and steam end up as fast as the wind',()=>{
  const p={p:new Vector3(),v:new Vector3(4,1,0),gravity:0,drag:1.6,wx:2,wz:-1};let x=0
  for(let i=0;i<600;i++)integrate(p,1/60)
  assert(Math.abs(p.v.x-2)<1e-3&&Math.abs(p.v.z+1)<1e-3)
  x=p.p.x;integrate(p,1);assert(Math.abs(p.p.x-x-2)<1e-3)
})
