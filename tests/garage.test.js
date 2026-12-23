// All cars one can drive, and those whose bodies are still being built: every table has a full row for each, every packet loads, and each drives by itself on a
// real road, dry and in snow.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
globalThis.__route='ny73';globalThis.__garage=true;globalThis.location={search:''}
const {models,shapes,modelOf,segnoOf,cockpitFit}=await import('../src/fleet.js')
const {lineup,rimessa,attesa,parseVehicle,vehicleData}=await import('../src/motor.js')
const {setup,shiftTime,mezzo}=await import('../src/chassis.js')
const {vetture}=await import('../src/vetture.js')
const {brakeSets}=await import('../src/thermals.js')
const {stock,cleanOrder,rideOf,randomOrder}=await import('../src/officina.js')
const {confini}=await import('../src/fughe.js')
const {posto,cabine}=await import('../src/cabina.js')
const {conPrua}=await import('../src/prua.js')
const {servizio,premi,modo,bagliore,muovi}=await import('../src/servizio.js')
const {Drive,TICK}=await import('../src/drive.js')
const {lap,launch,stop}=await import('../tools/guida-prove.js')

const all=[...rimessa],rows=lineup.map((_,i)=>i),later=rows.filter(i=>i>5),here=i=>!attesa.has(i),heavy=[11,12,14],root=new URL('../public/models/',import.meta.url)
// Every number in a table, however deep it lies.
function sound(v,where){
  if(typeof v==='number')assert.ok(Number.isFinite(v),where+' is '+v)
  else if(v&&typeof v==='object')for(const [k,x] of Object.entries(v))sound(x,where+'.'+k)
}
const unpack=name=>{const b=fs.readFileSync(new URL(name,root)),q=b[0]===31?zlib.gunzipSync(b):b;return q.buffer.slice(q.byteOffset,q.byteOffset+q.byteLength)}

test('Twenty-five cars stand in the list, and every table has a sound row for each',()=>{
  assert.equal(lineup.length,25);assert.deepEqual(all,rows.filter(here))
  for(const i of rows){
    const name=lineup[i].name,m=models[i]
    assert.ok(m.name===name||m.name===lineup[i].make+' '+name,'same order in both lists: '+m.name+' '+name);if(i>5)assert.ok(m.player,name+' can be driven')
    for(const [what,table] of Object.entries({lineup,setup,vetture,brakeSets})){assert.ok(table[i]!=null,name+' in '+what);sound(table[i],name+' '+what)}
    for(const k of ['weight','power','year'])assert.ok(+lineup[i][k]>0||typeof lineup[i][k]==='string',name+' '+k)
    assert.ok(shiftTime(i)>=0&&shiftTime(i)<1.2);assert.ok(mezzo[i]>=2.3&&mezzo[i]<6);assert.ok(segnoOf(i)>=0&&segnoOf(i)<32)
    assert.ok(setup[i].redline>1500&&setup[i].gears.length>=1,name+" gears")
    sound(rideOf(stock(i),i),name+' ride');sound(confini(m.file),name+' gaps')
  }
  assert.equal(new Set(later.map(segnoOf)).size,later.length,'each later body has a number of its own in the paint program')
})

test('Every packet loads, full and light, and what moves on it lies inside',()=>{
  for(const i of all)for(const lite of [false,true]){
    const file=models[i].file+(lite?'-lite':'')+'.car';if(!fs.existsSync(new URL(file,root))){assert.ok(lite&&i<6,file+' is missing');continue}
    const d=parseVehicle(unpack(file),i,lite),g=d.body,p=g.attributes.position,n=p.count
    assert.ok(n>5000,file);let top=0,bad=0;for(const v of g.index.array)top=Math.max(top,v);for(const v of p.array)if(!Number.isFinite(v))bad++
    assert.ok(top<n,file+' index');assert.equal(bad,0,file+' points')
    g.computeBoundingBox();const s=g.boundingBox
    assert.ok(s.max.z-s.min.z>3.5&&s.max.z-s.min.z<11.2&&s.max.y<3.6,file+' size')
    if(!lite)for(const [part,[a,b]] of Object.entries(shapes[models[i].file]?.parts??{}))assert.ok(a>=0&&b>a&&b<=n,file+' '+part)
  }
})

test('The seat: own interior or own cab, inside the car and in front of the driver',()=>{
  for(const i of later.filter(here)){
    const f=models[i].file,p=posto(f);assert.ok(conPrua(i),f+' shows its own bonnet')
    if(cabine[f]){sound(p,f);assert.ok(p.root[1]+p.eye[1]>1.4&&p.root[1]+p.eye[1]<2.4)}
    else{const fit=cockpitFit(i);if(fit)sound(fit,f)}
  }
})

test('A stored order cannot put a wing on a truck or a racing number on the State Trooper',()=>{
  for(const i of later){
    for(let k=0;k<30;k++){const o=randomOrder(Math.random,i);assert.equal(o.wing+o.front+o.skirt+o.kit,0,lineup[i].name)}
    const o=cleanOrder({...stock(0),wing:2,front:1,skirt:1,kit:1,num:'77'},i);assert.equal(o.wing+o.front+o.skirt+o.kit,0)
    if([6,11,12,14].includes(i))assert.equal(o.num,stock(i).num)
  }
})

test('The horn key: siren in two steps, stop arm once the bus stands, beacons of the plow, and never more than three flashes a second',()=>{
  const s={carId:6,vel:20};servizio(s);assert.equal(modo(s),0)
  const press=()=>{premi(s,true,.02);premi(s,false,.02)}
  press();assert.equal(s.sirena,1);assert.equal(modo(s),2);press();assert.equal(s.sirena,2);press();assert.equal(modo(s),0)
  s.carId=11;servizio(s);assert.equal(modo(s),3);premi(s,true,.02);assert.equal(s.clacson,1);premi(s,false,.02);assert.equal(s.clacson,0)
  s.carId=12;servizio(s);assert.equal(modo(s),0);press();assert.equal(modo(s),4);s.vel=0;premi(s,false,.02);assert.equal(modo(s),5);s.vel=6;premi(s,false,.02);assert.equal(modo(s),0)
  s.carId=14;servizio(s);assert.equal(modo(s),0);press();assert.equal(s.sirena,1);assert.equal(modo(s),6);press();assert.equal(s.sirena,2);assert.equal(modo(s),6);press();assert.equal(modo(s),0)
  s.carId=0;servizio(s);premi(s,true,.02);assert.equal(s.clacson,1)
  for(const m of [2,3,4,5,6]){
    const a=[0,0,0],b=[0,0,0];let flashes=0,on=[false,false]
    for(let t=0;t<20;t+=1/120){bagliore(m,t,a,b);[a,b].forEach((v,i)=>{const q=Math.max(...v)>.5;if(q&&!on[i])flashes++;on[i]=q})}
    assert.ok(flashes/20<=(m>4?2:3),'mode '+m+': '+(flashes/20).toFixed(2)+' flashes a second')
  }
})

test('What moves on the working cars reaches the screen: stop arm, front gate and red lamps come out together, stay and fold back, the blade goes down in snow',async()=>{
  // The card as three.js fills it (WebGLAttributes.js): only the runs noted since the last picture, then the list is empty.
  const net=globalThis.fetch;globalThis.fetch=async p=>new Response(fs.readFileSync(new URL('../public/'+String(p).replace(/^\.?\//,''),import.meta.url)))
  try{
    for(const [file,parts] of [['bus',['stop','arm']],['plow',['blade']]]){
      const id=models.findIndex(m=>m.file===file),data=await vehicleData(id,false),g=data.body,A=['position','normal'].map(k=>g.attributes[k]),card=A.map(x=>x.array.slice()),old=A.map(x=>x.version)
      const car={data,shell:{geometry:g}},s={carId:id,vel:0,snow:file==='plow'?.2:0},run=parts.map(k=>shapes[file].parts[k]);servizio(s)
      const draw=()=>A.forEach((x,i)=>{if(x.version===old[i])return;old[i]=x.version;if(!x.updateRanges.length)card[i].set(x.array);for(const r of x.updateRanges)card[i].set(x.array.subarray(r.start,r.start+r.count),r.start);x.clearUpdateRanges()})
      const same=t=>run.forEach(([a,b],k)=>A.forEach((x,i)=>{let d=0;for(let j=3*a;j<3*b;j++)d=Math.max(d,Math.abs(x.array[j]-card[i][j]));assert.equal(d,0,file+', '+parts[k]+' '+t+': the screen shows '+d.toFixed(3)+' m beside the game')}))
      const at=()=>run.map(([a,b])=>card[0].slice(3*a,3*b)),far=(u,v)=>u.map((p,k)=>{let d=0;for(let j=0;j<p.length;j++)d=Math.max(d,Math.abs(p[j]-v[k][j]));return d})
      const go=(seconds,dt,t,seen=true)=>{for(let q=0;q<seconds;q+=dt){muovi(car,s,dt);if(seen){draw();same(t)}else assert.ok(A.every(x=>x.updateRanges.length<=run.length),'the list stays short')}}
      go(.1,1/60,'at rest');const rest=at()
      for(const dt of [1/120,1/60,1/20]){
        if(file==='bus'){premi(s,true,dt);premi(s,false,dt);assert.equal(modo(s),5,'red lamps')}else s.snow=0
        go(.35,dt,'on its way');far(at(),rest).forEach((d,k)=>assert.ok(d>.05,parts[k]+' moves at once with the others: '+d))
        go(1.2,dt,'out');const out=at();far(out,rest).forEach((d,k)=>assert.ok(d>.25,parts[k]+' is out: '+d))
        if(file==='bus'){let l=9,v=9;for(let j=0;j<out[0].length;j+=3)l=Math.min(l,out[0][j]);for(let j=2;j<out[1].length;j+=3)v=Math.min(v,out[1][j]);assert.ok(l<-1.68,'the sign stands across the road: '+l);assert.ok(v<-6.5,'the gate stands ahead: '+v)}
        const n=old.join();go(3,dt,'stays');assert.equal(old.join(),n,'nothing is loaded while it stands');far(at(),out).forEach(d=>assert.equal(d,0))
        if(file==='bus'){s.vel=6;premi(s,false,dt);assert.equal(modo(s),0);s.vel=0}else s.snow=.2
        go(1.6,dt,'folds');far(at(),rest).forEach((d,k)=>assert.ok(d<1e-5,parts[k]+' is back: '+d))
      }
      // looked away while it moves: the next picture has all of it
      if(file==='bus'){premi(s,true,.02);premi(s,false,.02)}else s.snow=0;go(2,1/60,'unseen',false);draw();same('after looking back')
    }
  }finally{globalThis.fetch=net}
})

test('Every car starts, reaches its speed and stops again',()=>{
  const top={0:3.7,1:3.6,2:6,3:5,4:6,5:5.6,6:5.4,7:4.4,8:3.4,9:7.5,10:7,13:18,15:2.6,16:4.2,17:5.4,18:4.6,19:5,20:8.6,21:8,22:6.6,23:7.6,24:4.4}
  for(const fisica of [0,1])for(const i of rows){
    const slow=heavy.includes(i),a=launch(i,{fisica}),b=stop(i,slow?45:60,{fisica}),n=lineup[i].name+(fisica?' new':' old')
    if(!slow)assert.ok(a.s60>1.7&&a.s60<top[i]*1.25,n+' 0-60 '+a.s60)
    else assert.ok(a.s30>3&&a.s30<16,n+' 0-30 '+a.s30)
    assert.ok(b.ft>60&&b.ft<(slow?260:215),n+' stops in '+b.ft)
  }
})

test('Each car drives two kilometres by itself on NY-73, dry and in snow',()=>{
  for(const i of rows)for(const weather of ['dry','snow']){
    const r=lap(i,null,{fisica:1,weather,from:3000,to:5000,cap:420}),n=lineup[i].name+' '+weather
    assert.ok(r.done&&!r.wrecked,n+' arrives: '+JSON.stringify(r));assert.equal(r.hits.length,0,n+' touches nothing');assert.ok(r.wide<.25,n+' stays on the asphalt: '+r.wide)
    assert.ok(r.mph>(weather==='snow'?14:20),n+' '+r.mph)
  }
})

test('A long car keeps its distance: the bus in a queue touches nobody',()=>{
  const s=new Drive();let hits=0;s.event=k=>{if(k==='impact')hits++}
  s.trafficEnabled=true;s.weather=3;s.select(12);s.reset(3000,'drive');s.toggleCruise()
  for(let i=0;i<60/TICK;i++)s.tick()
  assert.equal(hits,0);assert.ok(s.d>3300)
})
