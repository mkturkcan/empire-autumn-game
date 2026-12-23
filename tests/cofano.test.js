// A bonnet that is pushed in: hinge and latch hold its ends, it buckles to a tent. Only when the latch has burst it stands open, and then it has no second roof.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.__route='ny23a';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const {Group,Vector4}=await import('three')
const {models}=await import('../src/fleet.js')
const {vehicleData,Motor}=await import('../src/motor.js')
const {LightRig,common}=await import('../src/light.js')
const {PanelDamage}=await import('../src/damage.js')
const {piegaGLSL}=await import('../src/scocca.js')
const rig=new LightRig({}),{acos,sin,max,min,abs,PI}=Math

// The fold as the vertex program works it out, at the middle of the car: its own lines, read as numbers.
const line=name=>{const m=piegaGLSL.match(new RegExp('[ ,]'+name+'=([^;]*?)(?=[,;](?:[A-Za-z]+=)?)'));assert(m,name+' is in the program');return m[1]}
const fold=({x:hinge,y:L,z:back,w},push=0)=>{
  const c=max(.3,min(.65,w)),b0=back*(1-.45*max(0,min(1,(abs(push)-.1)/1.2))**2*(3-2*max(0,min(1,(abs(push)-.1)/1.2))))
  const D=max(L-b0,.3*L),E=min(L,D/.87),A=c*E,B=E-A,clamp=v=>max(0,min(1,v))
  return {a:acos(clamp((A*A+D*D-B*B)/(2*A*D))),b:acos(clamp((B*B+D*D-A*A)/(2*B*D))),front:D,crest:A*sin(acos(clamp((A*A+D*D-B*B)/(2*A*D)))),L}
}
const wreck=async(file,dv,crush)=>{
  const id=models.findIndex(m=>m.file===file),d=await vehicleData(id,false)
  const car=new Motor({...d,body:d.body.clone()},rig.u,common,0),panel=new PanelDamage(car,null,new Vector4()),q=panel.scocca,fx={stay:new Group(),time:0,rails:[]},s={d:500,l:1,vel:6,speed:6,ax:0,ay:0}
  q.step(fx,s,1/60);q.strike({dv,px:.1,py:.6,pz:-2,nx:0,nz:-1,crush,severity:.8},{speed:dv,deltaV:dv,point:[.1,.6,-2],normal:[0,0,-1]})
  return {q,fx,s,lid:q.moti[2]}
}

test('The program and this test speak of the same fold',()=>{
  assert.match(piegaGLSL,/float D=max\(L-back,\.3\*L\),E=min\(L,D\/\.87\),pressed=1\.-E\/L,A=c\*E,B=E-A;/)
  assert.match(piegaGLSL,/first=min\(t,c\)\*E,second=max\(t-c,0\.\)\*E;/)
})

test('While the latch holds, the sheet rises by 45 degrees at most, and its front lies on the crushed nose',async()=>{
  let seen=0
  for(const file of ['volta','ridge','fire','farm','trooper','2','coupe','fast69','rally'])for(const dv of [8,11,13])for(const crush of [.12,.35,.6]){
    const {q,fx,s,lid}=await wreck(file,dv,crush);if(lid.state!==1)continue
    assert.equal(lid.scatto,false,file+' at '+dv+' m/s: the latch holds');seen++
    for(let i=0;i<90;i++){
      fx.time+=1/60;q.step(fx,s,1/60);const f=fold(q.uniforms.piega.value)
      assert(lid.a+f.a<=PI/4,`${file} ${dv} m/s, crush ${crush}, after ${(i/60).toFixed(2)} s: ${((lid.a+f.a)*180/PI).toFixed(0)} degrees at the hinge`)
      assert(f.b<=.9,'the front half goes down to the nose, it does not hang: '+f.b)
      assert(f.front*sin(lid.a)<.16,file+': the front edge stays down: '+(f.front*sin(lid.a)).toFixed(2))
    }
  }
  assert(seen>30,'opened bonnets: '+seen)
})

test('Burst, it flies open and hardly any fold is left: never upright with a flat half on top',async()=>{
  let open=0
  for(const file of ['volta','ridge','farm','fast69','coupe']){
    const {q,fx,s,lid}=await wreck(file,20,.6);if(lid.state!==1)continue
    assert.equal(lid.scatto,true,file+': the latch has burst');let most=0
    for(let i=0;i<120;i++){
      fx.time+=1/60;q.step(fx,s,1/60);if(lid.state!==1)break
      const f=fold(q.uniforms.piega.value);most=max(most,lid.a)
      assert(lid.a+f.a<1.5,file+': '+((lid.a+f.a)*180/PI).toFixed(0)+' degrees')
      if(lid.a>.5)assert(f.a+f.b<.78,`${file}: open at ${(lid.a*180/PI).toFixed(0)} degrees and still bent by ${((f.a+f.b)*180/PI).toFixed(0)}`)
    }
    assert(most>.35,file+': it did open: '+most);open++
  }
  assert(open>1,'burst ones: '+open)
})
