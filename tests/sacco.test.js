// The cabin after a hard blow (src/sacco.js): spent airbags, the mirror on the dash, dice of glass, the warning of an electric car; whole again with the repair.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
globalThis.__route='ny23a';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const {unpackCockpits,senzaMuso,cabinDepthGeometry,loadCockpit}=await import('../src/cockpit.js')
const {Sacco,sacchi,elettrica,SCOPPIO,CADE}=await import('../src/sacco.js')
const {models,cockpitFit}=await import('../src/fleet.js'),{conPrua}=await import('../src/prua.js'),{cabina,posto}=await import('../src/cabina.js'),{aperte,scoperta,seduta}=await import('../src/scoperta.js'),{colpo}=await import('../src/colpo.js')
const packed=gunzipSync(await readFile(new URL('../public/models/cockpit.bin',import.meta.url))),own=()=>unpackCockpits(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength)),M=own()
const {abs,atan2,hypot,max,min,PI}=Math,files=['0','1','2','coupe','hauler','summit','trooper','rally','volta','fast69','ridge','plow','bus','farm','fire','hyper','roadster','trillium','shale','keuka','suv','crew','wagon','berlina','breakneck'].filter(f=>models.some(m=>m.file===f))
// A cabin as the cockpit puts it together, without its light.
function forma(file){
  const k=models.findIndex(m=>m.file===file),id=models[k].base??0;let f=M[id]
  if(conPrua(k)){const open=aperte[file];f=cabina(file,M[id])??senzaMuso(M[id],file,open?[open[0],1,0,open[1]]:cockpitFit(k));if(open)f=scoperta(f,...open);f.cab=open?seduta(...open):posto(file)}
  return f
}
function posta(file,shape=forma(file),first=3){
  const trim=new T.ShaderMaterial(),root=new T.Group(),column=new T.Group(),body=new T.Mesh(shape.cabin,trim),wheel=new T.Mesh(shape.wheel,trim),scene=new T.Scene(),units={stoffe:{value:new Float32Array(4*162)}},gauges={avviso:null}
  for(let i=0;i<3;i++)scene.add(new T.Mesh(shape.cabin,trim))
  shape.depth??=[cabinDepthGeometry(shape.cabin)];column.position.set(shape.x,shape.y,shape.z);column.rotation.x=shape.phi;column.add(wheel);root.add(body,column)
  const car={panelDamage:{glass:{active:false,scars:Array.from({length:8},()=>new T.Vector4(0,0,0,0))}}},s={time:3,ax:0,ay:0},sacco=new Sacco({root,column,wheel,trim,units,gauges,sunMap:{scene,active:true}})
  const run=(sec,o={})=>{for(let i=0,n=Math.round(sec*60);i<n;i++){s.time+=1/60;Object.assign(s,o);sacco.update(s,car,shape,file)}}
  run(first);return {file,shape,root,column,wheel,body,trim,scene,units,gauges,car,s,sacco,run,f:sacco.forme.get(shape)}
}
const muso=(deltaV,more={})=>({point:[.1,.55,-2.2],normal:[0,0,-1],speed:18,closing:deltaV,deltaV,critical:false,...more})
const somma=a=>{let h=2166136261;for(let i=0;i<a.length;i++)h=Math.imul(h^a[i],16777619);return h>>>0}

test('A hard blow from ahead opens the bags and brings the mirror down; a light one, a scrape, a bank of grass and one from behind do not',()=>{
  colpo.clear();const p=posta('0'),{sacco,f,run}=p,before=p.root.children.length
  assert.equal(f.opera,null,'everything is ready three seconds after somebody sat down')
  for(const hit of [muso(5),muso(SCOPPIO-.2),muso(12,{scrape:true}),muso(12,{soft:true}),muso(12,{normal:[0,0,1],point:[0,.5,2.2]}),muso(12,{normal:[1,0,0],point:[.95,.5,-.2]})]){sacco.impact(hit);run(.1);assert(!sacco.attivo,JSON.stringify(hit))}
  assert.equal(p.root.children.length,before)
  sacco.impact(muso(SCOPPIO+.5));run(.02)
  assert.equal(f.volante.parent,p.column);assert.equal(f.coperchio.parent,p.wheel);assert.equal(f.passeggero.parent,p.root);assert.equal(sacco.specchio,null,'the mirror still hangs')
  sacco.impact(muso(CADE+.5));run(.02);assert.equal(f.specchio.mesh.parent,p.root)
  sacco.repair()
})
test('It stands full before the driver for an instant, then it lies on the lower half of the wheel',()=>{
  const p=posta('0'),a=p.f.volante.geometry.attributes.position.array,high=()=>{let y=-9;for(let i=1;i<a.length;i+=3)y=max(y,a[i]);return y}
  p.sacco.impact(muso(12));p.run(.1);const full=high();assert(p.sacco.spinta>.9);p.run(.9);const limp=high()
  assert(full>.24,'full '+full);assert(limp<.09,'limp '+limp);assert.equal(p.sacco.spinta,0);assert(p.sacco.fermo)
  let low=9;for(let i=1;i<a.length;i+=3)low=min(low,a[i]);assert(low<-.33&&low>-.5,'it hangs down over the rim, '+low)
  const sent=p.f.volante.geometry.attributes.position.version;p.run(.5);assert.equal(p.f.volante.geometry.attributes.position.version,sent,'at rest nothing is sent to the card any more')
})
test('Whoever sits down behind the wheel only later finds it limp',()=>{
  const p=posta('0'),a=p.f.volante.geometry.attributes.position.array;p.sacco.impact(muso(14));p.s.time+=2;p.run(.02);let y=-9;for(let i=1;i<a.length;i+=3)y=max(y,a[i]);assert(y<.09,'it stands '+y);assert.equal(p.sacco.spinta,0)
  p.s.time=.5;p.run(.02);assert(!p.sacco.attivo,'a new drive begins with a whole cabin')
})
test('Made between the pictures: a crash with the camera outside, right after the first look at the cabin, and the bag hangs there when the driver sits down',async()=>{
  const p=posta('0',forma('0'),1/60);assert(p.f.opera,'one picture is not enough for all of it');p.sacco.impact(muso(14))
  for(let i=0;i<150&&p.f.opera;i++)await new Promise(r=>setTimeout(r,40))
  assert.equal(p.f.opera,null,'nobody went on with it');p.s.time+=3;p.run(1/60);assert.equal(p.f.volante.parent,p.column);assert(p.sacco.fermo,'limp in the first picture')
  // and with no time in between: as soon as a blow waits, a picture does more than one slice
  const q=posta('0',forma('0'),1/60);q.sacco.impact(muso(14));q.s.time+=3;let n=0;while(!q.f.volante?.parent&&n<60){q.run(1/60);n++}assert(n<45,n+' pictures')
})
test('The bag goes with the wheel and swings with the car',()=>{
  const p=posta('1');p.sacco.impact(muso(12));p.run(1.5);const rest=p.f.volante.rotation.z;assert(abs(rest)<.01)
  p.wheel.rotation.z=1.2;p.run(1.5);const left=p.f.volante.rotation.z;assert(left>.25&&left<.8,'left '+left)
  p.wheel.rotation.z=-1.2;p.run(1.5);assert(abs(p.f.volante.rotation.z+left)<.01);p.wheel.rotation.z=0;p.run(1.5)
  p.run(1,{ay:7});assert(p.f.volante.rotation.z<-.05,'in a bend to the right it hangs to the left');p.run(2,{ay:0,ax:5});assert(p.f.volante.rotation.x<-.03,'away from the rim when the car pulls');p.run(2,{ax:-9});assert(p.f.volante.rotation.x<.009,'and never through the rim')
})
test('Cars from before the airbag have none, but lose their mirror',()=>{
  for(const file of files.filter(f=>!sacchi(f))){const p=posta(file);p.sacco.impact(muso(16,{critical:true}));p.run(1);assert.equal(p.f.volante,undefined,file);assert.equal(p.f.passeggero,undefined,file);if(p.f.specchio)assert.equal(p.f.specchio.mesh.parent,p.root,file)}
  assert.deepEqual(files.filter(f=>!sacchi(f)),['2','fast69','plow','bus','farm','fire','roadster'])
})
test('Twenty crashes and repairs in a row leave the cabin as it was and make nothing new',()=>{
  const p=posta('volta'),{f,sacco}=p,index=somma(p.shape.cabin.index.array),deep=somma(p.shape.depth[0].index.array),count=[p.root.children.length,p.column.children.length,p.wheel.children.length,p.scene.children.length],pieces=[f.volante,f.coperchio,f.passeggero,f.specchio.mesh,f.dadi.mesh],shapes=pieces.map(m=>m.geometry)
  for(let k=0;k<20;k++){
    p.car.panelDamage.glass.active=true;p.car.panelDamage.glass.scars[2].w=1;sacco.impact(muso(17,{critical:true}));p.run(.3+.07*k)
    assert(sacco.attivo);assert.notEqual(somma(p.shape.cabin.index.array),index);assert.notEqual(somma(p.shape.depth[0].index.array),deep)
    p.car.panelDamage.glass.active=false;p.car.panelDamage.glass.scars[2].w=0;sacco.repair();p.run(.05)
    assert(!sacco.attivo);assert.equal(somma(p.shape.cabin.index.array),index);assert.equal(somma(p.shape.depth[0].index.array),deep)
    assert.deepEqual([p.root.children.length,p.column.children.length,p.wheel.children.length,p.scene.children.length],count)
    assert([f.volante,f.coperchio,f.passeggero,f.specchio.mesh,f.dadi.mesh].every((m,i)=>m===pieces[i]&&m.geometry===shapes[i]&&m.material===p.trim));assert.equal(sacco.forme.size,1)
  }
})
test('The parts wear the paint of the cabin: the same layout of corners, and no number that belongs to the hands',()=>{
  const p=posta('ridge'),want=p.shape.cabin.attributes
  for(const m of [p.f.volante,p.f.coperchio,p.f.passeggero,p.f.specchio?.mesh,p.f.dadi?.mesh].filter(Boolean)){
    const a=m.geometry.attributes;for(const k of ['position','normal','uv','finish']){assert.equal(a[k].itemSize,want[k].itemSize,m.name+' '+k);assert.equal(a[k].array.constructor,want[k].array.constructor,m.name+' '+k);assert.equal(a[k].normalized,want[k].normalized,m.name+' '+k)}
    const f=a.finish.array;let bad=0;for(let i=0;i<f.length;i+=3)if(f[i]>=40&&f[i]<=57||f[i]===69||f[i]===18||f[i+2]!==0&&f[i+2]!==20)bad++;assert.equal(bad,0,m.name)
    for(const v of a.position.array)if(!Number.isFinite(v))assert.fail(m.name+' has a corner that is no number')
    let far=0;for(const v of m.geometry.index.array)far=max(far,v);assert(far<a.position.count,m.name)
  }
})
test('The screen of an electric car says it until the repair, the others say nothing',()=>{
  for(const file of files.filter(f=>sacchi(f))){const p=posta(file);p.sacco.impact(muso(11));p.run(.1);assert.equal(!!p.gauges.avviso,elettrica(file),file);p.sacco.repair();assert(!p.gauges.avviso)}
  assert.deepEqual(files.filter(elettrica),files.filter(f=>['volta','trillium','shale','keuka'].includes(f)))
})
test('A side window that has gone leaves its dice on its own side',()=>{
  const p=posta('coupe'),g=p.car.panelDamage.glass,d=p.f.dadi.mesh.geometry,sides=()=>{let l=0,r=0;for(let i=0;i<d.drawRange.count;i++){const x=d.attributes.position.array[3*d.index.array[i]];x<0?l++:r++}return [l,r]}
  g.active=true;g.scars[2].w=.2;p.run(.05);assert.equal(p.sacco.vetri,0,'a cracked pane stays in its frame')
  g.scars[2].w=.9;p.run(.05);assert.equal(p.f.dadi.mesh.parent,p.root);let [l,r]=sides();assert(l>600&&r===0,'left '+l+' '+r)
  g.scars[7].w=.9;p.run(.05);[l,r]=sides();assert(l>600&&r>600);g.active=false;for(const v of g.scars)v.w=0;p.sacco.repair();assert.equal(p.f.dadi.mesh.parent,null)
})
// What one sees from the seat. The edge of the cabin's own lower half, by degrees to the side; nothing that hangs or lies there may stand more than 2.5 degrees over it.
test('One second after the blow the driver sees the road and the dials, in every cabin',()=>{
  const v=new T.Vector3(),ray=new T.Ray(),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),hit=new T.Vector3()
  for(const file of files){
    const p=posta(file),fit=cockpitFit(models.findIndex(m=>m.file===file)),eye=p.shape.cab?.eye??[-.345,1.105-(fit?.[2]??0),.18],edge=new Float32Array(140).fill(-90),deg=180/PI
    const at=(v,each)=>{const x=v.x-eye[0],y=v.y-eye[1],z=v.z-eye[2];if(z<-.05)each(atan2(x,-z)*deg,atan2(y,hypot(x,z))*deg,v.y)}
    const see=(m,each)=>{m.updateWorldMatrix(true,false);const a=m.geometry.attributes.position.array;for(let i=0;i<a.length;i+=3)at(v.set(a[i],a[i+1],a[i+2]).applyMatrix4(m.matrixWorld),each)}
    // (of the cabin the edges of its triangles, some are as long as a door)
    const lines=(m,each)=>{m.updateWorldMatrix(true,false);const a=m.geometry.attributes.position.array,I=m.geometry.index.array;for(let t=0;t<I.length;t+=3)for(let j=0;j<3;j++){const i=I[t+j],k=I[t+(j+1)%3];if(i>k)continue;A.fromArray(a,3*i).applyMatrix4(m.matrixWorld);B.fromArray(a,3*k).applyMatrix4(m.matrixWorld);const n=Math.ceil(A.distanceTo(B)/.02);for(let q=0;q<=n;q++)at(v.lerpVectors(A,B,n?q/n:0),each)}}
    for(const m of [p.body,p.wheel])lines(m,(a,e,y)=>{if(y<eye[1]-.02&&abs(a)<69){const k=Math.floor(a+70);edge[k]=max(edge[k],e);if(k)edge[k-1]=max(edge[k-1],e-.4);edge[k+1]=max(edge[k+1],e-.4)}})
    p.sacco.impact(muso(17,{critical:true}));p.car.panelDamage.glass.active=true;p.car.panelDamage.glass.scars[2].w=p.car.panelDamage.glass.scars[3].w=1;p.run(1)
    for(const angle of sacchi(file)?[0,2.5,-2.5]:[0]){
      p.wheel.rotation.z=angle;p.run(1.2);let worst=-90,who=''
      for(const m of [p.f.volante,p.f.passeggero,p.f.specchio?.mesh,p.f.dadi?.mesh])if(m)see(m,(a,e)=>{if(abs(a)<60){const over=e-edge[Math.floor(a+70)];if(over>worst){worst=over;who=m.name}}})
      assert(worst<2.5,file+' at '+angle+': '+who+' stands '+worst.toFixed(1)+' degrees over the dash')
      if(!sacchi(file))continue
      // (the dials: what the wheel itself does not hide)
      let hidden=0;p.root.updateMatrixWorld(true);for(const x of [-.17,-.085,0,.085,.17])for(const y of [.81,.835,.86]){
        ray.origin.fromArray(eye);ray.direction.set(p.shape.x+x,y+(p.shape.cab?.eye?eye[1]-1.105:0)*.0,-.583).sub(ray.origin).normalize();const a=p.f.volante.geometry.attributes.position.array,I=p.f.volante.geometry.index.array;let on=false
        for(let t=0;t<I.length&&!on;t+=3){A.fromArray(a,3*I[t]).applyMatrix4(p.f.volante.matrixWorld);B.fromArray(a,3*I[t+1]).applyMatrix4(p.f.volante.matrixWorld);C.fromArray(a,3*I[t+2]).applyMatrix4(p.f.volante.matrixWorld);on=!!ray.intersectTriangle(A,B,C,false,hit)}
        if(on)hidden++
      }
      assert.equal(hidden,0,file+' at '+angle+': the bag hangs before the dials')
    }
  }
})
// A canvas that only keeps what has been written on it.
const tela=()=>{const scritto=[],c=new Proxy({scritto},{get:(o,k)=>k in o?o[k]:k==='measureText'?t=>({width:7*String(t).length,actualBoundingBoxAscent:8,actualBoundingBoxDescent:2}):k==='fillText'?t=>{scritto.push(String(t))}:/^create/.test(String(k))?()=>({addColorStop(){},setTransform(){},data:new Uint8ClampedArray(4)}):k==='getImageData'?(x,y,w,h)=>({data:new Uint8ClampedArray(4*w*h),width:w,height:h}):()=>{},set:(o,k,v)=>(o[k]=v,true)});return {width:0,height:0,style:{},getContext:()=>c,scritto}}
test('The real cockpit: a blow by way of its own impact and repair, no new program, nothing left over',async()=>{
  const before=globalThis.document;globalThis.document={createElement:tela}
  try{
    const u={eyePos:{value:new T.Vector3()},clock:{value:0},rain:{value:0},lampsOn:{value:0},crashLight:{value:new T.Vector4(0,0,0,0)}},cockpit=await loadCockpit(u),cam=new T.PerspectiveCamera(64,16/9,.077,1000),{Drive}=await import('../src/drive.js'),s=new Drive()
    const volta=models.findIndex(m=>m.file==='volta');s.select(volta);s.reset()
    const car=new T.Group();car.shell=new T.Group();car.params={paintRGB:{value:new T.Color(.75,.51,.28)}};car.data={id:models[volta].base??0,model:volta};car.panelDamage={glass:{active:false,scars:Array.from({length:8},()=>new T.Vector4(0,0,0,0))}}
    const step=n=>{for(let i=0;i<n;i++){s.time+=1/60;cockpit.update(s,cam,car)}cockpit.root.updateMatrixWorld(true)},pezzi=()=>{const l=[];cockpit.root.traverse(o=>{if(o.isMesh)l.push(o)});return l}
    step(200);const calm=pezzi(),paint=new Set(calm.map(m=>m.material))
    cockpit.impact(muso(14));step(90);const now=pezzi(),neu=now.filter(m=>!calm.includes(m)).map(m=>m.name).sort();assert.deepEqual(neu,['Fallen mirror','Spent bag of the dash','Spent bag of the wheel','Torn cover of the wheel'])
    assert(now.every(m=>paint.has(m.material)),'a paint of its own')
    cockpit.repair();step(3);const after=pezzi();assert.equal(after.length,calm.length);assert(after.every(m=>calm.includes(m)))
  }finally{if(before===undefined)delete globalThis.document;else globalThis.document=before}
})
