// No thread from a struck car to the middle of the picture (vernice.js coachVertex, damage.js). The paint hides a few corners: the old lettering on the
// tail of the sports cars, the wide plates of the others. It asked where a corner stands NOW, so a hit from behind hid one corner of a triangle and left
// its neighbour, and hidden corners went to the middle of the picture: a dark red line from that car to the player's, who is always there.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
globalThis.__route='ny23a';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
const at=path=>new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)
let kind=''
globalThis.fetch=async path=>new Response(await readFile(at(String(path).replace(/(-lite|-via)?\.car$/,kind+'.car'))))
const {Vector4}=await import('three')
const {models}=await import('../src/fleet.js')
const {vehicleData,Motor}=await import('../src/motor.js')
const {LightRig,common}=await import('../src/light.js')
const {PanelDamage}=await import('../src/damage.js')
const {coachVertex}=await import('../src/vernice.js')

// The questions that hide a corner, read from the text of a vertex program and turned into functions: m the material of the corner, w the number of the
// body, P the place the program asks about, which is either where the corner stands or (restPoint) where it stood on the sound car.
function questions(text){
  const place=/#define FERMO (\w+)/.exec(text)?.[1]??'position',list=[]
  for(const [,ask] of text.matchAll(/^\s*if\((.+)\)(fuori=1\.|gl_Position=vec4\(0\.,0\.,-2\.,1\.\));/gm)){
    if(ask==='fuori>.5')continue
    const js=ask.replace(/finish\.x/g,'m').replace(/wheelFinish\.w/g,'w').replace(/\b(?:fermo|position)\.([xyz])/g,(_,c)=>'P['+'xyz'.indexOf(c)+']').replace(/\babs\(/g,'Math.abs(')
    list.push({ask:Function('m','w','P','return '+js),rest:/\bfermo\b/.test(ask)&&place==='restPoint',ids:[...ask.matchAll(/finish\.x==(\d+)/g)].map(e=>+e[1])})
  }
  return list
}
// (the paint of the real roads is put on in a page only; here the one step that matters is made by hand)
const paint=car=>{const m=car.shell.material;if(!/\bfaro\b/.test(m.vertexShader))m.vertexShader=coachVertex(m.vertexShader);return car}
const rig=new LightRig({}),blows=[[.1,1,9],[-.6,1,26],[.3,1,17],[.5,-1,22]]
const packets=[]
for(let id=0;id<models.length;id++)for(kind of ['-lite','-via',''])if(existsSync(at('models/'+models[id].file+kind+'.car')))packets.push([models[id].file+(kind||' full'),await vehicleData(id,kind!=='')])

test('A dent never hides one corner of a triangle and leaves its neighbour, in any packet of the fleet',()=>{
  assert(packets.length>=30,'every packet of every body: '+packets.length)
  let hidden=0,crossing=0
  for(const [name,d] of packets){
    const car=paint(new Motor({...d,body:d.body.clone()},rig.u,common,0)),panel=new PanelDamage(car,null,new Vector4()),{rest,ids,idx}=panel.source,w=car.params.wheelFinish.value.w
    const crumpled=questions(panel.material.vertexShader),whole=questions(car.shell.material.vertexShader)
    assert(crumpled.length>=2&&whole.length>=2,'the questions are still found in the text of the programs')
    const P=()=>panel.geometry.attributes.position.array,about=new Set([...crumpled,...whole].flatMap(q=>q.ids)),tris=[]
    for(let i=0;i<idx.length;i+=3)if([0,1,2].some(k=>about.has(ids[2*idx[i+k]])))tris.push(i)
    const asks=(list,v,now)=>list.some(q=>{const p=q.rest?rest:now;return q.ask(ids[2*v],w,[p[3*v],p[3*v+1],p[3*v+2]])})
    const torn=(list,now)=>{const out=[];for(const i of tris){const h=[0,1,2].map(k=>asks(list,idx[i+k],now)),n=h.filter(Boolean).length;if(n===3)hidden++;if(n%3)out.push([i,h])}return out}
    assert.equal(torn(whole,rest).length,0,name+': on the sound car hidden and shown triangles share no corner')
    for(const [x,end,dv] of blows.filter((_,i)=>w<2.5||i%2)){ // (the lettering that is hidden by its height stands on the three sports cars only)
      panel.strike({point:[x,.5,2.2*end],normal:[0,0,end],speed:20,deltaV:dv,closing:dv*1.8,traffic:true})
      const now=P(),bad=torn(crumpled,now)
      assert.equal(bad.length,0,`${name}, after a hit of ${dv} m/s at the ${end>0?'tail':'nose'}: ${bad.length} triangles lose one corner`)
      // The whole paint has no other place to ask on a dented body (a Mac that has not linked the crumpled one yet). What is torn there must end inside the car.
      for(const [i,h] of torn(whole,now)){crossing++
        for(let k=0;k<3;k++)if(!h[k]){const v=idx[i+k],far=Math.hypot(now[3*v],now[3*v+1]-.55,now[3*v+2]-1.4);assert(far<1.3,`${name}: a sliver of ${far.toFixed(2)} m`)}}
    }
    panel.dispose();car.material.dispose()
  }
  assert(hidden>1000&&crossing>0,'there is something to hide, and dents do move it across the borders: '+hidden+', '+crossing)
})

test('Hidden corners go to a place inside the car, by the last statement of the crumpled paint',async()=>{
  const [,d]=packets.find(([n])=>n==='0-lite'),car=paint(new Motor({...d,body:d.body.clone()},rig.u,common,0)),panel=new PanelDamage(car,null,new Vector4())
  for(const text of [car.shell.material.vertexShader,panel.material.vertexShader]){
    assert(!/gl_Position=vec4\(/.test(text),'a fixed place in the picture belongs to no car')
    assert(/#define NASCOSTO projectionMatrix\*\(modelViewMatrix\*vec4\(/.test(text))
  }
  // The springing of a fresh dent and the hinges add to the place of a corner: whatever they add, the hiding comes after it.
  const text=panel.material.vertexShader,main=text.slice(text.lastIndexOf('void main'))
  assert.equal(text.match(/void\s+main\s*\(/g).length,1)
  assert.match(main,/^void main\(\)\{\s*\w+\(\);\s*#ifdef NASCOSTO\s*if\(fuori>\.5\)gl_Position=NASCOSTO;\s*#endif\s*\}\s*$/)
  assert(text.lastIndexOf('gl_Position')>text.lastIndexOf('gl_Position+='))
  panel.dispose();car.material.dispose()
})

test('A car that has stopped draws no tyre mark to where a crash pushes it',async()=>{
  const {Scene}=await import('three'),{ContactTrails}=await import('../src/contact-trails.js'),{Drive}=await import('../src/drive.js')
  const s=new Drive();s.reset(300);s.l=1.4;s.vel=0;s.wetness=.8;rig.u.damp.value=.8
  const trails=new ContactTrails(new Scene(),rig.u),mark=trails.mark,other={id:3,variant:3,sign:1,d:312,l:1.4,speed:12,sideVel:0,yaw:0,steer:0},data=packets.find(([n])=>n==='coupe-lite')[1],drawn=[]
  trails.mark=function(time,old,p,...more){drawn.push(old.p.distanceTo(p));return mark.call(this,time,old,p,...more)}
  const go=(seconds,speed)=>{for(let i=0;i<seconds*60;i++){other.speed=speed;other.d+=speed/60;s.time+=1/60;trails.update(s,{data},[[other,{data}]])}}
  s.time=1;go(1,12);assert(drawn.length>3&&Math.max(...drawn)<2.5,'a car on a wet road leaves its mark, piece by piece')
  go(1,0);drawn.length=0
  other.d+=4;go(.5,9) // (rammed: four metres on before it is fast enough to leave a mark again)
  assert(drawn.length>1);assert(Math.max(...drawn)<2.5,'the longest piece: '+Math.max(...drawn).toFixed(2)+' m')
  rig.u.damp.value=0
})
