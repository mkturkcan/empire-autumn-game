// Guardia (guard): for Chrome, Edge and all others that draw through Metal, that is on a Mac. There a program is not finished by its link but by the first
// thing that is drawn with it: Apple's compiler takes the graphics process for itself until it is done, and a program that it gives up on ("Compilation
// failed due to an interrupted connection", the long ones of the full game) is tried anew with every single draw, seconds each time. The game never got
// past its first picture (Dec 22, 2026). So
//   prova     draws every program once behind the loading screen, one at a time, on a picture of 4 x 4 points; the bar moves in between
//   guardia   asks after the first real draw of each program whether it was taken. One that is refused twice is left out from then on, and whoever
//             looks after it hears of it: the long one of a pair gives way to the short one (staffetta.js), the full game to the light one (main.js)
// For tests: ?metal=1 turns this on anywhere, ?refuse=coachwork plays a compiler that gives up on the programs of that name.
import * as T from 'three'
import {piccolo,pulisci,vera} from './generale.js'
export const rifiuti=[]
const count=new Map() // program: how often it was refused
export const dubbio=p=>count.has(p)
const DRAWS=['drawArrays','drawElements','drawRangeElements','drawArraysInstanced','drawElementsInstanced']
const MANY=['multiDrawArraysWEBGL','multiDrawElementsWEBGL','multiDrawArraysInstancedWEBGL','multiDrawElementsInstancedWEBGL']
// A compiler that gives up takes its time: its process has died and started again. An error that comes at once is another matter, a picture that is not
// there yet for example (the first shadow map): that draw is lost, the next one will do. Unless it goes on like that and costs time with every draw.
const SLOW=40,OFTEN=24,DEAR=4
const play=new URLSearchParams(globalThis.location?.search||'').get('refuse')

// name(program): what the game calls it. gone(program, name): it is given up.
export function guardia(gl,name,gone){
  const fine=new WeakSet(),wait=new Set(),hiccups=new Map(),use=gl.useProgram,like=play?new RegExp(play,'i'):null
  let now=gl.getParameter(gl.CURRENT_PROGRAM)
  gl.useProgram=p=>{now=p;return use.call(gl,p)}
  // (many pieces in one call, fascio.js and quartiere.js: the browser hands out one object for that, whoever asks)
  const md=gl.getExtension?.('WEBGL_multi_draw')
  for(const [on,k] of [...DRAWS.map(k=>[gl,k]),...md?MANY.map(k=>[md,k]):[]]){
    const own=on[k];if(!own)continue
    on[k]=(...a)=>{
      if(!now||fine.has(now))return own.apply(on,a)
      const p=now,n=count.get(p)??0
      if(n>1||wait.has(p))return
      gl.getError() // (whatever came before is not its fault)
      const t=performance.now(),mock=like?.test(name(p))
      if(!mock)own.apply(on,a)
      const e=mock?gl.INVALID_OPERATION:gl.getError()
      if(!e||gl.isContextLost()){fine.add(p);count.delete(p);return}
      const ms=performance.now()-t
      if(!mock&&ms<SLOW){
        const h=hiccups.get(p)??[0,0];h[0]++;h[1]+=ms;hiccups.set(p,h)
        globalThis.__stradaBootTrace?.('hiccup',name(p),h[0])
        if(h[0]<OFTEN||h[1]/h[0]<DEAR){if(h[0]>200)fine.add(p);return} // (asking costs a moment each time: enough)
      }
      // Not again in this picture; once more in the next one: the first could have been drawn before all its pictures were there.
      count.set(p,n+1);wait.add(p);setTimeout(()=>wait.delete(p))
      if(n){const t=name(p);rifiuti.push(t);console.warn('The graphics driver refuses the program of',t);gone(p,t)}
    }
  }
}

// Trees lay down their depth first and take their colour where the depth is equal (vegetation.js): two programs. When the driver refuses one of them, the
// other leaves a hole in the shape of a tree, and what the picture was cleared with shows through. So both give way to the one program that cuts and
// paints at once. It is there already, the mirrors use it. n: nature, p: the program that is given up; without one all pairs are given up (toppa.js).
// False: it was none of these.
export function scoppia(n,r,p=null){
  const is=m=>!p||r.properties.get(m).currentProgram?.program===p;let done=false
  for(const [pre,...list] of [[n?.treePrepass,n?.treeColor,...Object.values(n?.treeParts??{})],[n?.carte?.pre,n?.carte?.color]]){
    if(!pre?.visible||![pre,...list].some(is))continue
    pre.visible=false
    for(const m of list)if(m){delete m.defines.EQUAL;m.depthFunc=T.LessEqualDepth;m.depthWrite=true;m.needsUpdate=true}
    done=true;if(p)break
  }
  // The tree line has a program of its own (carte). If that is refused in one step as well, its blocks go with the one of the near trees, which paints cards too.
  const f=n?.filare
  if(p&&!done&&f?.depth&&is(n.carte?.color)){f.depth=f.carta=null;for(const m of f.list??[]){m.visible=false;if(m.pre)m.pre.visible=false};if(n.lontano)n.lontano.first=null;done=true}
  return done
}

// A car with a livery wears a longer paint than the others (vernice.js). True: that was the one, now it wears the plain one.
export function svesti(livree,r,p){
  if(![...livree.list].some(m=>r.properties.get(m).currentProgram?.program===p))return false
  livree.off();return true
}

const nap=ms=>new Promise(r=>setTimeout(r,ms))
let tiny=null,of=null
// items: as warmup.js gathers them. The same object, the same places for its numbers and the same kind of picture as later on the road, or Metal would
// have to finish the program a second time; but only its first triangle, and once.
// How many of them wait for the card together: a new program is asked for at once (guardia, getError) and so takes its time here; of those that are only
// drawn in another way a few go together, or each would wait for a tick of the page's clock, two seconds for all of them.
// most: after so many milliseconds what is not wanted at once (rango, generale.js) is left over. Returns that.
const FEW=6,WHILE=24,ONE={_multiDrawStarts:new Int32Array(1),_multiDrawCounts:new Int32Array([3]),_multiDrawCount:1,_multiDrawInstances:null}
export async function prova(g,items,tell=()=>{},most=Infinity){
  const r=g.r,gl=r.getContext(),group=new T.Group(),all={test:()=>true},nothing=()=>{},began=performance.now();let open=0,since=began,rest=[]
  if(of!==g.mainTarget){tiny?.dispose();of=g.mainTarget;tiny=of.clone();tiny.setSize(4,4)}
  for(let i=0;i<items.length;i++){
    const o=vera(items[i]),was=o.material.visible,back=r.getRenderTarget(),cabin=o.material.uniforms?.cabinShadow
    if(gl.isContextLost())return []
    if(o.rango&&performance.now()-began>most){rest=items.slice(i);break}
    if(cabin&&!cabin.value)cabin.value=g.u?.shadeDepth?.value??null // (the cockpit has its own shadow map only once somebody sits in it)
    const p=Object.create(o),geo=Object.create(o.geometry);geo.drawRange={start:0,count:3}
    Object.assign(p,{geometry:geo,frustumCulled:false,visible:true,layers:all,onBeforeRender:nothing,onAfterRender:nothing});p.children=[]
    if(o.isInstancedMesh)p.count=Math.min(1,o.instanceMatrix.count)
    else if(o.isBatchedMesh)Object.assign(p,ONE) // (rock faces and the far land, fascio.js: how many pieces is only known once a view has asked)
    else if(geo.isInstancedBufferGeometry)geo.instanceCount=1 // (at the start most of them count none, and none is no draw: spray, tyre marks and roots were finished only on the road)
    group.children=[p]
    // (film: the kind of picture that it is really drawn into, generale.js)
    // (refused: whoever has something shorter at hand takes it now, not after a second try in the middle of a race)
    try{o.material.visible=true;r.setRenderTarget(o.film===undefined?tiny:piccolo(r,o.film));r.render(group,g.camera);if(o.material.userData?.refused&&count.has(r.properties?.get(o.material)?.currentProgram?.program)){rifiuti.push(o.material.name);o.material.userData.refused()}}catch(e){console.warn('prova',o.name||o.material.name,String(e))}
    finally{o.material.visible=was;group.children=[];r.setRenderTarget(back);if(cabin&&cabin.value===g.u?.shadeDepth?.value)cabin.value=null}
    globalThis.__stradaBootTrace?.('drawn once',i,o.name||o.material.name||o.material.type,o.isInstancedMesh?'numbers '+o.instanceMatrix.count:'',o.geometry===g.sky.geometry?'stand-in':'',gl.isContextLost()?'LOST':gl.getError()||'')
    if(++open<FEW&&performance.now()-since<WHILE&&i<items.length-1)continue
    const s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),t=performance.now();gl.flush()
    if(s){do await nap(4);while(gl.getSyncParameter(s,gl.SYNC_STATUS)!==gl.SIGNALED&&performance.now()-t<6e4&&!gl.isContextLost());gl.deleteSync(s)}
    tell((i+1)/items.length);open=0;since=performance.now()
  }
  if(items.length>1)pulisci(r,tiny)
  return rest
}
