// Staffetta (relay): the first drive starts on short shader programs, and the long ones take over when the graphics driver has linked them.
// On a first visit the browser has none of them yet, and Microsoft's compiler, which Chrome, Edge and Firefox use on Windows, needs up to half a
// minute for the longest: its time grows with the square of a program, so a third of the text is done in a tenth of the time.
//   short   either a text of its own (material.userData.corta: road, slopes and far ground of lieve.js), or the same text as the light
//           game reads it (LEGGERO: a dark room behind the glass, no drops on the paint), with the insides of a few dear functions left out
//           (`stand` below: bark, lamps, the soft edge of a shadow). Colours, light and shapes stay the same.
//   swap    the material stays, only its program changes. At a cut of the opening titles, a change of camera, in a menu, while the car stands:
//           nobody sees it. If none of these comes while somebody drives, a strong machine lets one take over every two seconds, and the temporal
//           filter blends each over ten frames; a weak one changes nothing on the road, not even at the start line, and keeps the short ones
//           for good when the picture has stood still twice.
// Programs from the browser's cache are there in a moment: then all of this happens behind the loading screen and nobody meets a short one.
// Tools and tests see the long programs from the start (navigator.webdriver); ?relay=1 turns this on for them, ?relay=0 off for everybody,
// ?relay=short stays on the short ones, to look at them.
import * as T from 'three'
import {real} from './route.js'
import './graffio.js' // (first: it marks the share of the sun in every program, the short ones too)
import {lite,machine} from './leggero.js'
import {anticipo,pronto,attendi,corsie,parte,conta} from './anticipo.js'

const q=new URLSearchParams(globalThis.location?.search||''),asked=q.get('relay')
export const relay=typeof document!=='undefined'&&!!real&&(asked!=null?asked!=='0':q.get('test')!=='1'&&(!globalThis.navigator?.webdriver||q.has('title')))
// Above this many letters a program is worth a short one.
const LONG=86e3,SOME=4e4
const dear=s=>s.length>LONG||s.length>SOME&&(s.match(/\bsurfaceLight\(/g)?.length??0)>=3 // (each call copies the whole shadow filter into the program)
// What stands in for a function: [its type, the parameters that the text needs, the first lines of its body]; 0 is a body that returns nothing or
// zero, of whatever type. A name that is not there changes nothing, and one that has got another type or other parameters since keeps its own body.
const stand={
  // light and air (light.js): one look into the shadow map, no lamps, no strips of cloud on the slopes
  softCoverage:['float','atlas,s','return texture(atlas,s);'],autoShade:['float','','return 1.;'],lampLight:0,beamLight:0,mistStrips:0,
  // a trunk with one look at its bark (vegetation.js)
  scorza:['vec3','P,N,metri,sp,pick,ao,vis',`vec3 w_=normalize(N),k_=texture(barkC,vec3(metri*1.25+floor(pick*89.)*.31,sp<.5?0.:sp<1.5?1.:sp<2.5?2.:sp<3.5?3.:sp<5.5?4.:sp<6.5?5.:sp<7.5?7.:6.)).rgb;
    if(sp>3.5&&sp<5.5)k_=mix(vec3(.07,.06,.055),sp<4.5?vec3(.68,.65,.6):vec3(.37,.39,.3),smoothstep(.5,1.,dot(k_,vec3(.3,.59,.11))*10.));
    shadeLite=true;return k_*(.42+.5*ao)*(ambientLight(w_,P)+keyLight*(sat(dot(w_,sun))+.094)*surfaceLight(P,w_)*vis);`],
  // the car: dark glass, plain wheels, dry paint (motor.js, coach…)
  cabinView:['vec3','','return vec3(.012,.013,.015);'],cabinParts:0,abitacolo:['vec3','','return vec3(.016);'],farWindow:['vec3','','return vec3(.02);'],glove:0,
  forgedParts:0,radialTyre:['vec3','c,ambient,shade','return c*(ambient+.2*keyLight*shade);'],brakeSteel:['vec3','c,light','return c*light;'],archLiner:['vec3','c,ambient','return c*ambient*.4;'],
  rollingSurface:['vec3','c,m,ambient,reflection,shade','return c*(ambient+.3*keyLight*shade)+reflection*(m==4||m==13||m==16||m==17?.3:.02);'],
  acquaViva:0,platelets:0,maple:0,fallen:['vec4','shaded','shaded=0.;return vec4(0.);'],raceNumeral:['float','','return 1.;'],
  // its damage (crash-…, damage.js)
  damagedOptics:0,craze:['vec3','colour','return colour;'],markedSurface:['vec3','c','return c;']
}
const zero={void:'return;',float:'return 0.;',int:'return 0;',bool:'return false;',vec2:'return vec2(0.);',vec3:'return vec3(0.);',vec4:'return vec4(0.);'}

const head=/^([ \t]*)(void|float|vec[234]|mat[234]|int|bool)\s+(\w+)\s*\(([^)]*)\)\s*\{/gm
// The same text, the insides left out. Null when there is nothing to leave out.
export function shorten(full){
  let cuts=0
  let text=full.replace(head,(all,_,type,name,args)=>{
    const s=Object.hasOwn(stand,name)?stand[name]:null
    if(s===null)return all
    const body=s===0?/\bout\b/.test(args)?null:zero[type]:s[0]===type&&s[1].split(',').every(p=>!p||new RegExp('\\b'+p+'\\s*(,|$)').test(args))?s[2]:null
    if(!body)return all
    cuts++;return all+body
  })
  // (the stripes and numbers of a car are there from the first picture on: in the light game only a car that wears some has them in its program, vernice.js)
  if(!lite&&text.includes('LEGGERO')){cuts++;text='#define LEGGERO 1\n'+(text.includes('LIVREA')?'#define LIVREA 1\n':'')+text}
  if(text!==plain(text)){cuts++;text=plain(text)}
  return cuts?text:null
}
// The light game of a strong Mac (leggero.js): its short form is what the light game draws on every other computer, half as long. (The corners stay with the
// long text: depth and colour of the trees are two programs that have to meet.)
const plain=text=>lite?text.replaceAll('#define RICCO 1\n',''):text
// On a Mac (guardia.js) the full game stays on the short ones. In the light one a family gives way whose long one this browser has refused, alone and also on
// later visits. It is known by its text: after an update it is asked once more.
const REFUSED='empire-autumn-refused'
let memory={};if(machine.metal)try{const o=JSON.parse(localStorage.getItem(REFUSED));if(o?.ua===navigator.userAgent)memory=o.list??{}}catch{}
const sign=text=>{let h=5381;for(let i=0;i<text.length;i++)h=h*33^text.charCodeAt(i);return text.length+'.'+(h>>>0).toString(36)}
const kept=Object.keys(memory).length>0
// For a report (misurino.js): what was refused on an earlier visit and still holds. (Not the whole list: what an older version of the game was refused stays in it,
// but nothing here has that text any more.)
let dillo=null;const vecchi=[]
export const ricordi=f=>{dillo=f;for(const x of vecchi)f(x)}
// The light game on a Mac has the long ones from the start, each drawn once behind the loading screen (guardia.js). There a program is finished by its first draw and
// not by its link. The long ones took over while the title or a menu was open, and what stood nowhere in that picture (rock, brook, lake, the other cars) was
// finished in the first pictures of the race after it: ten on ny73, up to half a second each (Dec 22, 2026). The short ones wait for the case that this driver
// refuses a long one (ritira); from then on this browser starts with them.
const whole=relay&&lite&&machine.metal&&asked==null
// One family: all materials with the same text, and with the same short one where that is a text of its own. (The bank beside the road and the far land are one long
// program, pendio.js, but two short ones. Under one name the land across the Hudson wore the one of the bank, which ends 900 m off: it was not there at all.)
// out: the long program has taken over.
// stay: remain on the short ones (scelta.js, for a machine that already misses its frame rate with them).
const families=new Map(),stage={on:relay,over:!relay,began:false,ready:false,stay:asked==='short'||machine.metal&&!lite,ms:0,long:0,left:0,swaps:[]}
export const staffetta=stage
let enlist=null
// (the paint is one text and up to three programs: body, glass and what wears a livery, veli.js. Whichever is refused gives way alone, the others keep theirs)
const twice={livery:new Map(),glass:new Map()},sort=m=>m.defines?.LIVREA?'livery':m.defines?.VETRI?'glass':'',marked=(text,k)=>{let t=twice[k].get(text);if(!t)twice[k].set(text,t=text+'\n// '+k);return t}
function family(m){
  if(!stage.on||m.userData.intera||typeof m.fragmentShader!=='string'||Object.hasOwn(m,'onBeforeCompile'))return null
  const own=m.userData.corta,k=whole?sort(m):'',name=own?own+m.fragmentShader:k?marked(m.fragmentShader,k):m.fragmentShader
  let f=families.get(name)
  if(f===undefined){
    const short=stage.over&&!whole?null:own?plain(own):dear(m.fragmentShader)?shorten(m.fragmentShader):null
    const was=whole&&kept&&short?memory[sign(name)]:'';if(was){vecchi.push(was);dillo?.(was)}
    f=short?{full:m.fragmentShader,key:name,short,own:!!own,out:whole&&!was,materials:new Set(),variants:new Map(),eye:/\babitacolo\(/.test(m.fragmentShader)?0:/^(trees|carte|radici)/i.test(m.name)?1:2}:null
    families.set(name,f)
  }
  return f
}
const corta=m=>{const f=family(m);return f&&!f.out?f:null}
export const isShort=m=>!!corta(m)
export const riserva=m=>!!(whole&&family(m)?.out) // (guardia.js: something shorter is still at hand)
if(relay){
  // three.js asks every material for its key, and hands out the text once per key: here the short one goes in. The material keeps the long one.
  const P=T.ShaderMaterial.prototype,mark=P.onBeforeCompile
  P.customProgramCacheKey=function(){return Object.hasOwn(this,'onBeforeCompile')?this.onBeforeCompile.toString():corta(this)?'corta':''}
  P.onBeforeCompile=function(p,r){
    const f=corta(this)
    if(f)p.fragmentShader=f.short
    mark.call(this,p,r)
    if(!f){if(whole)family(this)?.materials.add(this);return}
    f.materials.add(this)
    const kind=+!!p.instancing+'/'+ +!!p.instancingColor+'/'+JSON.stringify(this.defines??0)+'/'+this.side+this.transparent+(this.vertexShader.length)
    if(!f.variants.has(kind)){const v={m:this,instanced:!!p.instancing,colour:!!p.instancingColor};f.variants.set(kind,v);enlist?.(f,v)}
  }
}
// The short program does not link (somebody has renamed something): then the long one, at once.
export function rinuncia(m){const f=corta(m);if(!f)return false;console.warn('no short program for',m.name||f.full.length);f.out=true;for(const x of f.materials)x.needsUpdate=true;return true}

// ---- The long ones, behind the title and the first metres ----
const point=new T.BufferGeometry();point.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3))
function twin(v){
  const t=new T.ShaderMaterial();for(const k of Object.keys(v.m))if(!/^(uuid|version|_listeners|userData|name)$/.test(k))t[k]=v.m[k]
  t.userData={intera:true};t.name=v.m.name
  const o=v.instanced?new T.InstancedMesh(point,t,1):new T.Mesh(point,t);if(v.colour)o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3),3)
  o.frustumCulled=false;return o
}
const nap=ms=>new Promise(r=>setTimeout(r,ms)),cores=()=>globalThis.navigator?.hardwareConcurrency??4
// How many side by side. The browser opens another road only when the driver is through with all that this page has begun, and one of these takes up to half
// a minute. So never more than two (a Mac: guardia.js), and none after a click that leaves (parte). On a page with a way out (bivio: since when the title,
// the roads, a pause or a finish stands there) the click mostly comes in the first seconds: until then none, later one at a time, in the full game none
// at all on the title page. A weak machine: none while somebody drives.
const CALM=5e3
let driving=()=>false,bivio=()=>null,guest=()=>q.has('drive'),stays=()=>!guest(),game=null
// The light game, behind the loading screen of a drive that has been chosen: what the eye misses first is finished before the curtain opens, the car (glass,
// wheels and paint are one program, the longest of all: 5 to 7 s on a fast processor) and the trunks. The car begins beside the first programs of the start if
// there are eight threads, the trunks when all of the start's own are under way (warmup.js), and the curtain waits for them at most so long. Not behind the front
// page: there the next click may be another road, which would have to wait for them.
const CURTAIN=3e3
let early=0,finish=null,wake=()=>{} // early: 1 the car, 2 the trunks too
const chosen=()=>guest()||!!document.getElementById('load')?.classList.contains('open')
// all: the start has given out everything of its own.
export function anzi(g,all){
  if(early){if(all&&early<2){early=2;wake()}return}
  if(!lite||whole||!stage.on||stage.began||stage.stay||parte()||!chosen())return
  if(all||cores()>=8&&[...families.values()].some(f=>f?.eye===0&&f.variants.size)){early=all?2:1;begin(g)}
}
const lanes=()=>{
  if(parte())return 0
  if(early)return Math.max(1,cores()>>2)
  if(driving())return lite?0:Math.max(1,Math.min(2,cores()>>3))
  const since=bivio();return since===null?2:performance.now()-since<CALM?0:1
}
export async function rincorsa(g){
  if(whole){game=g;stage.ready=stage.over=true;return}
  if(!stage.on||stage.stay){early=0;return}
  if(!stage.began){early=lite&&chosen()?2:0;begin(g)}
  const f=finish;finish=null;await f?.()
}
function begin(g){
  stage.began=true;game=g
  const r=g.r,jobs=[],t0=performance.now();let busy=0,big=0,done=0,first=0,slowest=0,running=false,ring=()=>{};wake=()=>ring()
  const heavy=j=>j.f.own||j.f.full.length>15e4
  // What fills the picture first: road and ground, then the player's car and all others, of each the shorter ones first. The time of one grows with the square
  // of its length (a few seconds, or half a minute for road and slopes): so on a featured drive, where the next road is one click away, the length alone
  // counts, and the first two of all are the shortest, whether the browser remembers them or not.
  let probing=true
  // (The light game: by what the eye misses, `eye`.)
  const weight=j=>lite?(probing&&!early?0:j.f.eye*1e6)+j.f.full.length:(probing||guest()||j.f.own?0:1e6)+(j.v.m.defines?.LITE!=null?5e5:0)+j.f.full.length
  const run=async({f,v})=>{
    const o=twin(v),group=new T.Group(),t=performance.now();group.children=[o]
    const back=r.getRenderTarget();let task
    // (__turno: tools/itch-ask.mjs tells by it which programs come later)
    try{globalThis.__turno=2;r.setRenderTarget(g.mainTarget);task=conta(r.compileAsync(group,g.camera,g.scene))}finally{globalThis.__turno=0;r.setRenderTarget(back)}
    await task;slowest=Math.max(slowest,performance.now()-t)
    // Reading its uniforms makes the first picture with it wait; so do that between two pictures.
    const p=r.properties?.get(o.material)?.currentProgram;p?.getUniforms();p?.getAttributes();(f.twins??=[]).push(o.material)
    done++;if(--f.left===0)f.ready=performance.now()
  }
  const drain=async()=>{
    running=true;stage.ready=false
    // Somebody is at them already (anticipo.js, itch.io edition): when that is through, all of them come out of the browser's memory.
    // (in the light game what is not drawn yet, poi.js, goes on while somebody drives)
    while(jobs.length||busy){
      if(!early&&!pronto(2)){const pace=setInterval(()=>corsie(lite&&!pronto(1)?Math.max(lanes(),Math.min(4,driving()?cores()>>3:cores()>>1),1):lanes()),500);await attendi(2);clearInterval(pace)}
      if(r.getContext().isContextLost())return
      // (the heaviest, road, slopes, paint and its crumpled form, half a minute and more each: one at a time, and on a featured drive not in the first minute and a half)
      const i=busy<lanes()?jobs.findIndex(j=>early?j.f.eye<early:!heavy(j)||!big&&stays()):-1
      if(i>=0){const j=jobs.splice(i,1)[0],b=heavy(j);busy++;if(b)big++;run(j).catch(e=>console.warn('relay',String(e))).then(()=>{busy--;if(b)big--;if(j.f.eye<2)first--;stage.left--;ring()});await nap(0);continue}
      await Promise.race([new Promise(k=>{ring=k}),nap(400)])
    }
    running=false;stage.ready=true;stage.ms=performance.now()-t0
  }
  // (also for those that come later: a car that is seen for the first time)
  enlist=(f,v)=>{f.left=(f.left??0)+1;f.ready=0;if(f.eye<2)first++;stage.left++;stage.long++;jobs.push({f,v});jobs.sort((a,b)=>weight(a)-weight(b));if(!running)drain()}
  running=true;for(const f of families.values())if(f&&!f.out)for(const v of f.variants.values())enlist(f,v)
  drain()
  finish=async()=>{
    const drive=!!early
    if(early){early=2;wake()
      for(const t=performance.now();first>0&&!parte()&&performance.now()-t<CURTAIN;await nap(20));early=0;ring()}
    // From the browser's cache they are there at once (10 to 40 ms each): stay behind the loading screen as long as one comes after the other. When not
    // even one of the first two is back in a moment, the browser has none of them, and nobody waits.
    const from=performance.now(),count=()=>done+anticipo.n[1]+anticipo.n[2],start=count()
    // (One of the first ones took longer than a second: it has none, the curtain opens.)
    if(!drive||slowest<1200)for(let seen=start,t=from;!stage.ready&&performance.now()-t<(seen>start?500:250)&&performance.now()-from<6000;await nap(20))if(count()>seen){seen=count();t=performance.now()}
    probing=false;jobs.sort((a,b)=>weight(a)-weight(b))
    if(stage.ready||drive)cambio()
  }
}
// A linked program is not ready to be drawn. The graphics driver translates it once more, in the background, and the first picture with it waits
// for that: on the graphics of an office computer .8 to 3 s right after the link, 6 to 30 ms eight seconds later. So each of them rests first.
// Where the processor has no time for that, seven seconds are not enough: a picture that stands still after a change makes the rest three times as long.
const REST=7e3
let more=1,falls=0,turn=0
// Those that are ready take over, in the next picture. One: only one family (a weak machine never more). rest: ms since its link.
export function cambio(one,rest=0){
  if(!stage.on||stage.over||rest&&stage.stay)return 0
  const now=performance.now();let n=0
  for(const f of families.values())if(f?.ready&&!f.out&&now-f.ready>=rest*more){f.out=true;n++;for(const m of f.materials)m.needsUpdate=true;if(one||lite&&rest)break}
  if(n){if(game)game.force=true;turn=rest?now:0;stage.swaps.push([Math.round(performance.now()),n])}
  if(stage.ready&&![...families.values()].some(f=>f&&!f.out))stage.over=true // (the twins stay: a material that nobody has seen yet, crumpled sheet, still needs their program)
  return n
}
// Called once the game runs: looks for moments in which nobody sees a change, and then lets one after the other take over, one a picture.
export function osserva(app){
  if(!stage.on)return
  driving=()=>!app.menu.page&&!app.sigla.on
  let came=0
  guest=()=>{if(!app.ospite)came=0;else came||=performance.now();return !!app.ospite}
  stays=()=>!guest()||performance.now()-came>9e4
  // (the tools want them all, wherever they look: itch-ask.mjs)
  bivio=()=>{
    const {page,since=0}=app.menu
    if(q.has('diagnostics')||!page)return null
    return /^(title|roads|routes|race|events|course)$/.test(page)?lite||machine.metal?since:Infinity:/^(pause|finish)$/.test(page)?since:null
  }
  let shot=app.sigla.shot,view=app.prefs.camera,page=app.menu.page,moved=0,cut=-1e4,last=0
  const look=()=>{
    if(stage.over)return
    requestAnimationFrame(look)
    const now=performance.now(),took=now-last;last=now
    if(stage.stay)return
    if(turn){if(took>(lite?250:120)){more=Math.min(27,more*3);turn=0;if(++falls>1&&lite)stage.stay=true}else if(now-turn>600)turn=0}
    if(app.sigla.on&&app.sigla.shot!==shot||app.prefs.camera!==view||app.menu.page!==page)cut=now
    shot=app.sigla.shot;view=app.prefs.camera;page=app.menu.page
    const way=driving()
    if(lite&&(way||turn))return
    // A cut, a menu, a car that stands.
    if(now-cut<450||!way&&!app.sigla.on||way&&Math.abs(app.state.vel)<.4){cambio(true,REST);moved=0}
    // Somebody who only drives: a strong machine lets one take over every two seconds, until a picture stumbles over it. A weak one stays as it is.
    else if(way&&!stage.rough){
      if(moved&&now-moved<300){if(took>45)stage.rough=true}
      else if(now-moved>2000&&cambio(true,REST+4e3))moved=now
    }
  }
  requestAnimationFrame(look)
}
// The driver has refused this program: if it is one of the long ones, its short one goes on, for good. (r: behind the loading screen nobody has said yet who draws.)
export function ritira(program,r=game?.r){
  const P=r?.properties;if(!P)return false
  for(const f of families.values())if(f?.out&&[...f.materials].some(m=>P.get(m)?.currentProgram?.program===program&&family(m)===f)){
    f.out=false;f.ready=0;if(!whole)stage.stay=true;for(const m of f.materials)m.needsUpdate=true
    memory[sign(f.key)]=(f.title??'?')+' ('+new Date().toISOString().slice(0,10)+')';try{localStorage.setItem(REFUSED,JSON.stringify({ua:navigator.userAgent,list:memory}))}catch{}
    return true
  }
  return false
}
// What to call a program that has no name of its own: by its family. (short: in its short form)
const titolo=(f,m,o)=>f.eye===0?(/Crumpled/.test(m.name)?'Crumpled coachwork':'Car paint')+(sort(m)?', '+sort(m):''):m.name||o||'letters '+f.full.length
// (o: the object it is tried with, for materials without a name: guardia.js)
export function nome(program,r=game?.r,o=''){
  for(const f of families.values())for(const m of f?.materials??[])if(r?.properties.get(m)?.currentProgram?.program===program&&family(m)===f){f.title??=titolo(f,m,o);return f.title+(f.out?'':', short')}
  return ''
}
// For the tools (?relay=1): back to the short ones and forth again, to compare; what is short, what is under way.
export function mostra(short){for(const f of families.values())if(f){f.out=!short;for(const m of f.materials)m.needsUpdate=true}if(game)game.force=true}
// The settings name what runs with a simpler program for good, and let one ask for the long ones again (menu, under Picture quality).
const parola=f=>{const n=[...f.materials].map(m=>m.name).find(Boolean)??'';return f.eye===0?'cars':f.eye===1?'trees':/building|siding|roof/i.test(n)?'houses':/water|lake|river|torrente|acqua/i.test(n)?'water':/snow/i.test(n)?'snow':/\bsotto\(/.test(f.full)?'road':'ground'}
export function ridotti(){
  const out=new Set();if(whole)for(const f of families.values())if(f&&!f.out)out.add(parola(f))
  return ['houses','cars','trees','ground','road','water','snow'].filter(x=>out.has(x))
}
export function riprova(){try{localStorage.removeItem(REFUSED)}catch{}}
export const lista=()=>[...families.values()].filter(Boolean).map(f=>[[...f.materials].map(m=>m.name).find(Boolean)??'',f.full.length,f.short.length,f.variants.size,f.left??-1,f.out])
