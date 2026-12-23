// The camera of a crash sees the car: no shrub, trunk or bank between them, and it stays where it was as long as nothing is in the way.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.__route='ny73';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const {Vector3,Matrix4}=await import('three')
const {captureImpact,impactView}=await import('../src/incident.js')
const {orbitCamera}=await import('../src/orbit.js')
const {PerspectiveCamera}=await import('three')
const {varco,ostacoli,terreno,intorno}=await import('../src/varco.js')
const {CESPO,STRIDE,scatter}=await import('../src/scatter.js')
const {cespo}=await import('../src/cespo.js')
const {Solidi}=await import('../src/solidi.js')
const {roadPoint,heading,CHUNK}=await import('../src/route.js')
const {suolo}=await import('../src/suolo.js')

const wreck=(d,l,t=.5)=>{
  const s={d,l,yaw:0,wrecked:true,wreckTime:t,racing:false,competing:false,incident:null,nearby:[]},p=roadPoint(d,l,0,new Vector3());p.y=Math.max(p.y,Math.abs(l)>4?suolo(p.x,p.z,d,l):p.y)
  s.incident=captureImpact(s,{critical:true,point:[.3,.5,-2],side:1},true)
  const h=heading(d),matrixWorld=new Matrix4().makeRotationY(-h).setPosition(p);return {s,car:{position:p,matrixWorld}}
}
const place=(s,car,v)=>{const cam=new PerspectiveCamera(50,1.77,.2,1e4);orbitCamera(cam,s,car.position,v);return cam.position.clone()}
const target=car=>{const f=new Vector3(0,0,-1).transformDirection(car.matrixWorld);return {x:car.position.x,y:car.position.y,z:car.position.z,ax:f.x,az:f.z}}
const seen=(g,s,car,eye)=>ostacoli(eye,target(car),intorno(g,s,car.position.x,car.position.z))+terreno(eye,target(car))

test('On the open road the camera stands where it always stood, to the last digit',()=>{
  for(const d of [900,2400,5200]){
    const {s,car}=wreck(d,0),g={car,landscape:{grove:new Map()},nature:{brush:true}}
    const plain={...impactView(s)},v=varco(g,s,impactView(s))
    for(const k of ['azimuth','pitch','radius','height','fov'])assert.equal(v[k],plain[k],k)
  }
})

test('A shrub before the lens: it goes round or over it, glides and does not jump afterwards',()=>{
  const {s,car}=wreck(2400,0,.1),plain=place(s,car,{...impactView(s)})
  const q={x:plain.x,z:plain.z,r:1,y0:-1e3,y1:plain.y+.8};s.solidi={near:()=>[q]}
  const g={car,landscape:{grove:new Map()},nature:{brush:true}}
  let last=null,far=0
  for(let t=.1;t<1.6;t+=.02){
    s.wreckTime=t;const eye=place(s,car,varco(g,s,impactView(s)))
    assert(Math.hypot(eye.x-q.x,eye.z-q.z)>q.r+.2||eye.y>q.y1+.2,'the lens is not in the shrub at '+t.toFixed(2))
    assert(ostacoli(eye,target(car),[q])<.35,'one sees the car at '+t.toFixed(2)+': '+ostacoli(eye,target(car),[q]))
    if(last)far=Math.max(far,eye.distanceTo(last));last=eye
  }
  assert(far<.35,'no jump: '+far)
})

test('The camera knows every form of shrub, as wide and as high as its leaves reach',()=>{
  // (when the shrubs got two forms more, scatter.js, the camera went on looking for the first one and stood in the young trees)
  for(let form=0;form<3;form++){
    const g=cespo(form),P=g.attributes.position,I=g.index,A=new Vector3(),B=new Vector3(),C=new Vector3(),leaves=[]
    for(let i=0;i<I.count;i+=3){
      A.fromBufferAttribute(P,I.getX(i));B.fromBufferAttribute(P,I.getX(i+1));C.fromBufferAttribute(P,I.getX(i+2))
      const y=(A.y+B.y+C.y)/3,r=Math.hypot(A.x+B.x+C.x,A.z+B.z+C.z)/3;leaves.push({y,r,area:B.sub(A).cross(C.sub(A)).length()/2})
    }
    // below which height (within which radius) lies this share of the leaves?
    const part=(what,share)=>{let rest=share*leaves.reduce((s,x)=>s+x.area,0);return leaves.sort((x,y)=>x[what]-y[what]).find(x=>(rest-=x.area)<=0)[what]},high=part('y',.9),wide=part('r',.7)
    const a=new Float32Array(STRIDE),k=Math.floor(2400/CHUNK);a[0]=a[5]=a[10]=1;a[19]=CESPO+form
    const [q]=intorno({landscape:{grove:new Map([[k,a]])},nature:{brush:true}},{d:2400},0,0)
    assert(q,'form '+form+' is not seen at all')
    assert(Math.abs(q.y1/high-1)<.15,'form '+form+': '+q.y1+' m high for the camera, '+high.toFixed(2)+' drawn')
    assert(Math.abs(q.r/wide-1)<.15,'form '+form+': '+q.r+' m wide for the camera, '+wide.toFixed(2)+' drawn')
  }
  assert.equal(intorno({landscape:{grove:new Map([[Math.floor(2400/CHUNK),new Float32Array(STRIDE).fill(1)]])},nature:{brush:true}},{d:2400},0,0).length,0,'other plants are no shrubs')
})

test('Off the road among the trees and shrubs of NY 73 one sees the wreck nearly everywhere',()=>{
  const rows=new Map(),grove={get:k=>{if(!rows.has(k))rows.set(k,scatter(k));return rows.get(k)},has:()=>true}
  let before=0,after=0,n=0,worst=0,time=0
  // Every seven metres, 6 to 20 metres beside the middle of the road (a car can get 24 metres out). With 36 places up to 12 metres out this test once hung on
  // one single shrub, and when that stood elsewhere it measured nothing any more.
  for(let i=0;i<190;i++){
    const d=2600+i*7,l=(i%2?-1:1)*(6+i%8*2),{s,car}=wreck(d,l),g={car,landscape:{grove},nature:{brush:true}},solidi=new Solidi({grove:k=>grove.get(k)})
    for(let k=Math.floor(d/CHUNK)-1;k<=Math.floor(d/CHUNK)+1;k++)solidi.chunk(k)
    s.solidi=solidi
    const old=seen(g,s,car,place(s,car,{...impactView(s)})),t0=performance.now(),v=varco(g,s,impactView(s));time=Math.max(time,performance.now()-t0)
    const now=seen(g,s,car,place(s,car,v));n++;before+=old>1;after+=now>1;worst=Math.max(worst,now)
    assert(now<=old+1e-6,'never worse than before: '+old+' '+now)
  }
  console.log(`blocked before ${before}, now ${after} of ${n}; worst ${worst.toFixed(2)}; longest choice ${time.toFixed(1)} ms`)
  assert(before>=8,'this measures nothing: only '+before+' of '+n+' places are blocked without varco.js, look for others')
  assert(after<=before*.1,'blocked before '+before+', now '+after)
})
