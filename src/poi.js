// Poi (afterwards): in the light game (leggero.js) the first drive waits only for what the first picture and the first 400 m need. What lies further on
// (falls, lakes, villages), the cockpit, snow, sparks and crumpled sheet are linked behind the title and during the first metres, a few at a time. Until its
// program is there a material is simply not drawn (material.visible), so nothing ever waits for the compiler in the middle of a drive.
import * as T from 'three'
import {lite,machine} from './leggero.js'
import {prova,dubbio} from './guardia.js'
import {real,roadPoint} from './route.js'
import {pronto,attendi} from './anticipo.js'
const rare=/coachwork|glove|cockpit|Time trial|smoke|Chimney|Screen reflections|Tempered|splash|grit|Sparks|glint|Tyre mist|Snowfall|Impact glow|Sheet of|Lamp glow|reflected fire|Shell depth|Crag depth|Oche|geese|gate/i
const placed=/Stream|Lake|Falls|Scogli|Ginestra|Ginepro|^detail|^Real|^Drives|^far$|^near$|Sosta|Shrubs|Wires|Falesia|tunnel|Argine/i,REACH=400
// Crumpled sheet: until its program is linked a dented car keeps its own paint (damage.js). no: which kind a Mac's driver has refused; true is the one of a
// car with a livery, the longest program of the game. Its cars keep their paint for good then, the others get their dents all the same.
export const lamiera={ready:true,no:new Set(),wait:[],when(f){this.ready?f():this.wait.push(f)},fit(m){return this.ready&&!this.no.has(!!m.defines?.LIVREA)}}
const dent=m=>/coachwork/.test(m.name||''),queue=new Map() // material: its objects (drawn plain and in numbers it needs two programs)
let close=null
// How near to the start does each material come? Things without a sphere of their own (scattered in numbers) count as near.
function nearest(g){
  const by=new Map(),p=new T.Vector3(),c=new T.Vector3();try{const q=roadPoint(g.from||0,0);p.set(q.x,q.y,q.z)}catch{return by}
  g.scene.traverse(o=>{const m=o.material;if(!m?.isMaterial)return
    const s=o.isInstancedMesh?null:o.geometry?.boundingSphere;let d=0
    if(s&&s.radius>=0){o.updateWorldMatrix(true,false);c.copy(s.center).applyMatrix4(o.matrixWorld);d=Math.max(0,c.distanceTo(p)-s.radius)}
    if(!(by.get(m)<=d))by.set(m,d)})
  return by
}
// Leaves in the list what the first picture needs. wet, white: it rains, it snows at the start. The full game waits for everything but
// the crumpled sheet, its two dearest programs of all (?wreck=1: for that too; tests/startup.test.js).
export function dividi(g,items,interior,wet,white){
  if(globalThis.__scan==='half')return items // (the tools see everything from the first picture)
  // (on a Mac a program is finished by its first draw, which would hold up the drive: all of them now, src/guardia.js; but the paint of a race, late(), warmup.js)
  if(!lite||!real||machine.metal)return /[?&]wreck=1/.test(globalThis.location?.search??'')?items:items.filter(o=>{
    const m=o.material,late=machine.metal&&m.userData?.late;if(!dent(m)&&!late)return true
    if(!queue.has(m)){queue.set(m,[]);if(dent(m))lamiera.ready=false;else late()}
    queue.get(m).push(o);return false
  })
  close??=nearest(g)
  return items.filter(o=>{
    const m=o.material,n=o.name||m.name||''
    if(!queue.has(m)){
      if(m.visible===false||!(rare.test(n)?!(interior&&/glove|cockpit/i.test(n)||wet&&/splash|mist|Lamp glow/i.test(n)||white&&/Snowfall/i.test(n)):placed.test(n)&&close.get(m)>REACH))return true
      queue.set(m,[]);if(dent(m))lamiera.ready=false;else m.visible=false
    }
    queue.get(m).push(o);return false
  })
}
const nap=ms=>new Promise(r=>setTimeout(r,ms)),REST=7e3
// quiet(): nobody drives at the moment (a menu, the title). rest: trial draws of a Mac that the loading screen did not wait for (prova, guardia.js).
export async function poi(g,quiet=()=>false,rest=[]){
  if(!queue.size&&!rest.length){poi.ms=0;return}
  while(!g.quiet)await nap(100) // (the first frame has the processor for itself)
  poi.trials=rest.length
  for(const o of rest){ // one at a time, never while somebody drives: each may hold up the picture for a moment
    while(!quiet()||globalThis.document?.hidden)await nap(200)
    if(g.r.getContext().isContextLost())return
    await prova(g,[o]);poi.trials--;await nap(50)
  }
  if(!queue.size){poi.ms=0;return}
  if(!pronto(1))await attendi(1) // (the itch.io edition is at them already)
  const r=g.r,rank=([m,[o]])=>{const n=o.name||m.name||'';return dent(m)?9:/^detail|^Real|^Drives|^far$|^near$|Sosta/.test(n)?0:/Stream|Lake|Falls/.test(n)?1:/glove|cockpit/i.test(n)?3:2}
  const jobs=[...queue].sort((a,b)=>rank(a)-rank(b)),cores=globalThis.navigator?.hardwareConcurrency??4,t0=performance.now();let busy=0,dents=jobs.filter(([m])=>dent(m)).length,wake=()=>{}
  queue.clear();poi.left=jobs.length
  const one=async([m,list])=>{
    for(const o of list){
      const group=new T.Group(),back=r.getRenderTarget();let task;group.children=[o]
      try{globalThis.__turno=1;r.setRenderTarget(g.mainTarget);task=r.compileAsync(group,g.camera,g.scene)}finally{globalThis.__turno=0;r.setRenderTarget(back)} // (__turno: tools/itch-ask.mjs)
      await task
      // (a Mac finishes a program at its first draw, and that holds the picture up: not while somebody drives)
      if(machine.metal)for(const x of [o,...m.userData?.ways?.()??[]]){while(!(quiet()||g.stands?.())||globalThis.document?.hidden)await nap(200);if(r.getContext().isContextLost())return;await prova(g,[x])}
      const p=r.properties?.get(m)?.currentProgram;p?.getUniforms();p?.getAttributes()
      if(p&&dubbio(p.program)&&dent(m))lamiera.no.add(!!m.defines?.LIVREA) // (refused: such a car keeps its own paint)
    }
    // The graphics driver translates a linked program once more, in the background; a picture that wants it at once waits seconds for that on the
    // graphics of an office computer, none after a rest (measured by ITCH, staffetta.js). So it rests, then appears; the next one links meanwhile.
    if(lite&&!machine.metal)setTimeout(()=>shown(m),REST);else shown(m) // (a Mac: its trial draw was all)
  }
  const shown=m=>{if(!dent(m)){m.visible=true;m.userData?.ready?.();g.force=true}else if(!--dents){lamiera.ready=true;for(const f of lamiera.wait.splice(0))f()}}
  while(jobs.length||busy){
    if(r.getContext().isContextLost())return
    // The longest texts keep the graphics process from drawing for a moment while it reads them: those wait for a menu or a stop.
    const free=quiet(),held=!!g.unhurt?.(),j=busy<(free?Math.max(2,cores>>1):Math.max(1,cores>>3))?jobs.findIndex(([m])=>!(held&&dent(m))&&(free||performance.now()-t0>60e3||m.fragmentShader.length<6e4)):-1
    if(j>=0){const e=jobs.splice(j,1)[0];busy++;one(e).catch(x=>{e[0].visible=true;console.warn('poi',String(x))}).then(()=>{busy--;poi.left--;wake()});await nap(free?0:120);continue}
    await Promise.race([nap(300),new Promise(k=>{wake=k})])
  }
  poi.ms=Math.round(performance.now()-t0)
}
