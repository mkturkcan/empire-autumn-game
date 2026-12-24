// Leggero: one decision before anything is loaded. A weak computer, a tablet or a phone gets the light game: short
// shader programs, small pictures, fewer plants. It holds for the whole page, because programs and textures are made
// for it: choosing a preset of the other kind loads the page again (main.js).
//   import {lite,machine} from './leggero.js'
//   #ifdef LEGGERO … #endif      in every shader that contains `common` of light.js (or start yours with `leggero`)
// For tests: ?lite=1, ?lite=0, ?power=.2 (1 is a GeForce GTX 1060), ?metal=1 (as in Chrome on a Mac).
import {APPARECCHI,FORME,MEZZO,handheld} from './apparecchi.js'
import {forma} from './riserva.js'
import {frei} from './frei.js'
const q=new URLSearchParams(globalThis.location?.search||''),num=k=>q.has(k)&&Number.isFinite(+q.get(k))?+q.get(k):null
const read=k=>{if(typeof document==='undefined')return null;try{return JSON.parse(localStorage.getItem(k))}catch{return null}},KEY='empire-autumn-machine',VERSION=3
export const TRIAL='empire-autumn-trial'
// How fast is a graphics chip? 1 is a GTX 1060; numbers from years of game tests, good to a quarter. First match counts.
const cards=[
  [/swiftshader|llvmpipe|basic render|warp|software|paravirtual/i,.02],
  // NVIDIA: 50, 40, 30, 20, 16, 10 and 9 series
  [/RTX 5090/i,12],[/RTX (4090|6000 Ada|PRO 6000)/i,9.5],[/RTX 5080/i,8],[/RTX 4080/i,7.4],[/RTX 5070 ?Ti/i,7],[/RTX 4070 ?Ti/i,6],[/RTX (5070|3090)/i,5.6],
  [/RTX (4070|3080)/i,5],[/RTX 5060 ?Ti/i,4.4],[/RTX (5060|4060 ?Ti|3070|2080 ?Ti)/i,3.9],[/RTX 3060 ?Ti/i,3.4],[/RTX (4060|5050|2080)/i,3.1],
  [/RTX (3060|2070|A4000|4050)|GTX 1080 ?Ti/i,2.6],[/RTX (2060|A3000|A2000)|GTX 1080/i,2.1],[/RTX 3050|GTX (1660|980) ?Ti|GTX 1660 S/i,1.8],[/GTX (1070|1660)|TITAN X/i,1.6],
  [/GTX 1650 S/i,1.45],[/GTX (980|1650)|RTX 2050/i,1.2],[/GTX (970|1060)/i,1],[/GTX (960|780|1050 ?Ti)|T1000|T1200/i,.65],[/GTX (950|770|1050)|MX ?(450|550|570)|T(500|600)\b/i,.5],
  [/MX ?\d|GTX \d|GT \d|Quadro/i,.3],[/RTX/i,3],[/GeForce|NVIDIA/i,1],
  // AMD: 9000 to 400 series, then what sits inside processors
  [/RX 7900 ?XTX/i,8.3],[/RX (7900|9070)/i,6.8],[/RX (69\d0|7800|6800 ?XT)/i,5.4],[/RX (9060|7700|6800)/i,4.4],[/RX (6750|6700)/i,3.4],[/RX (7600|6650|6600 ?XT)/i,2.8],
  [/RX (5700|6600)/i,2.3],[/RX (5600|Vega)|Radeon VII/i,1.8],[/RX (5500|6500|590)/i,1.15],[/RX (580|480|570|470)|Pro (580|5[67]\d\d)/i,.95],[/RX (6400|5300)|Pro 5[3-5]\d\d/i,.8],[/RX (560|460)/i,.5],
  [/8[89]0M|Strix/i,.75],[/7[68]0M|680M|Z1/i,.55],[/660M|740M|Custom GPU|vangogh/i,.42],[/Radeon.*Vega|Vega \d+ ?(Graphics|Mobile)/i,.24],[/RX \d/i,2],[/Radeon(\(TM\)|™)? ?Graphics/i,.16],[/Radeon|AMD/i,.3],
  // Intel
  [/Arc.*B5[78]0/i,3],[/Arc.*A7[57]0/i,2.1],[/Arc.*A580/i,1.8],[/Arc.*A380/i,.85],[/Arc.*1[34]0[VT]/i,.75],[/Arc/i,.6],[/Iris.*Xe/i,.36],[/Iris/i,.2],[/UHD.*7[0-9]0/i,.15],[/Intel/i,.1],
  // Apple: Safari only says "Apple GPU", then the clock decides. (M5 Pro: between a GeForce RTX 5050 and a 5060 for laptops, notebookcheck.net, 2026)
  [/Apple M\d+ Ultra/i,5],[/Apple M[5-9] Max/i,4.2],[/Apple M[34] Max/i,3.6],[/Apple M\d+ Max/i,2.6],[/Apple M[5-9] Pro/i,2.4],[/Apple M4 Pro/i,2],[/Apple M3 Pro/i,1.7],[/Apple M\d+ Pro/i,1.35],[/Apple M[5-9]/i,1.5],[/Apple M4/i,1.1],[/Apple M3/i,.95],[/Apple M2/i,.8],[/Apple M1/i,.65],
  // Phones and tablets
  [/Adreno.*8\d\d/i,.4],[/Adreno.*7[3-9]\d/i,.3],[/Adreno.*(7\d\d|6[5-9]\d)/i,.2],[/Adreno|Mali|PowerVR|Videocore|Tegra/i,.1],[/Immortalis|Xclipse/i,.25]
]
export function cardPower(name=''){
  for(const [re,v] of cards)if(re.test(name))return v*(/Laptop|Mobile|Max-Q/i.test(name)&&v>.5?.72:1)
  return 0
}
export const software=name=>/swiftshader|llvmpipe|basic render|\bwarp\b|software|paravirtual/i.test(name||'')
// What has gone to the card is forgotten by the page: 70 MB of falls, drives and hedges on ny23a that nobody reads again.
// (The light game only: after a lost context it loads anew anyway. Not for what can be knocked over, birilli.js reads that.)
function leer(){this.array=new this.array.constructor(0)}
function ganz(){const x=this.array;leer.call(this);frei(x)} // (nobody else has it: userData.sola)
export function snello(root){
  if(lite)root?.traverse(o=>{const g=o.geometry;if(!g)return;if(!g.boundingSphere)g.computeBoundingSphere()
    for(const a of [...Object.values(g.attributes),g.index])if(a?.isBufferAttribute&&!a.isInstancedBufferAttribute&&a.usage===35044&&!Object.hasOwn(a,'onUploadCallback'))a.onUpload(g.userData.sola?ganz:leer)})
  return root
}
// Below this the full programs do not reach 60 frames a second in the rain at any size worth looking at (Medium with half a million pixels, frameCost in
// fidelity.js); the light game does, with nearly all pixels of a 1080p screen. A GeForce GTX 1660 is the last one below.
export const LIGHT=1.7

// A look at the graphics chip through a context of its own, gone again at once.
function look(){
  const out={webgl:false,name:'',power:0,software:false,texture:0,halfFloat:true,floatLinear:true}
  if(typeof document==='undefined')return out
  let gl=null
  try{
    const c=document.createElement('canvas');c.width=c.height=2
    gl=c.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance'})
    if(!gl)return out
    out.texture=gl.getParameter(gl.MAX_TEXTURE_SIZE)
    if(!(out.texture>0))return out // (a stand-in for the tests)
    out.webgl=true
    const e=gl.getExtension('WEBGL_debug_renderer_info')
    out.name=String(gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'')
    // Phones and tablets: 32-bit floats can be drawn into, but neither filtered nor blended.
    out.floatLinear=!!gl.getExtension('OES_texture_float_linear')
    out.halfFloat=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))
    out.software=software(out.name)
    out.power=cardPower(out.name)
    // Names that say nothing ("Apple GPU", a hidden name): by the clock.
    if(!out.power||/Apple GPU/i.test(out.name))out.power=clock(gl)||.3
  }catch{}finally{gl?.getExtension('WEBGL_lose_context')?.loseContext()}
  return out
}
// The same small fog calculation over and over, until it takes long enough to be read from the clock. A chip that was asleep wakes up on the way.
function clock(gl){
  const S=512,sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\n'+s);gl.compileShader(o);return o},p=gl.createProgram()
  gl.attachShader(p,sh(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'))
  gl.attachShader(p,sh(gl.FRAGMENT_SHADER,`precision highp float;out vec4 o;uniform float s;void main(){vec3 p=vec3(gl_FragCoord.xy*.01,s),c=vec3(0.);
    for(int i=0;i<64;i++){p=abs(p)/dot(p,p)-vec3(.72,.58,.41);c+=exp(-abs(p.zxy)*3.);}o=vec4(c*.02,1.);}`))
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))return 0
  const t=gl.createTexture(),f=gl.createFramebuffer(),px=new Uint8Array(4)
  gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,S,S);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0)
  gl.viewport(0,0,S,S);gl.useProgram(p);const at=gl.getUniformLocation(p,'s')
  const run=n=>{const a=performance.now();for(let i=0;i<n;i++){gl.uniform1f(at,i*.013);gl.drawArrays(gl.TRIANGLES,0,3)}gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return performance.now()-a}
  run(1);const idle=Math.min(run(0),run(0),run(0));let n=2,best=0
  for(const end=performance.now()+260;performance.now()<end&&n<4096;){const ms=run(n)-idle;if(ms>3)best=Math.max(best,n/ms);if(ms<14)n*=2;else if(ms>60)break}
  return best*CLOCK
}
// Draws a millisecond that a GTX 1060 manages, as measured on the test computer (its two chips, scaled by the table above).
const CLOCK=1/14

const saved=read('empire-autumn-1'),kept=read(KEY),coarse=!!globalThis.matchMedia?.('(pointer:coarse)').matches
const pad=handheld(coarse,globalThis.screen?.width||1e4,globalThis.screen?.height||1e4)
const seen=look()
// What earlier drives have measured counts more than the table, for the same chip.
const learned=kept&&kept.v===VERSION&&kept.name===seen.name&&kept.power>0?kept.power:0
const cores=globalThis.navigator?.hardwareConcurrency||4
// A Mac. Apple's compiler gives up on the long programs of the full game, whatever the chip can do (Chrome, Dec 22, 2026; src/guardia.js), and the light
// game is known to run there: so Auto means the light one, in every browser. Safari and Firefox do not name the chip, so the system counts as well.
// metal: Chrome, Edge and the like, which say so in the name of the chip.
const metal=num('metal')??+/\bmetal\b/i.test(seen.name),mac=!!metal||/apple/i.test(seen.name)||/^(Mac|iP)/.test(globalThis.navigator?.platform||'')
// Its column in the table of machines. (Safari and Firefox do not say how much memory there is: the table does.)
// (a phone whose browser has closed the game gets the next smaller form: riserva.js)
const column=APPARECCHI[pad?'phone':mac?'mac':'pc'],memory=globalThis.navigator?.deviceMemory||column.memory,power=num('power')??(learned||seen.power)
export const apparecchio=pad?{...column,...FORME[forma(FORME.length)]}:mac&&!column.rich(power,memory)&&MEZZO.rich(power)?{...column,...MEZZO}:column
export const machine={...seen,learned:!!learned,power,cores,memory,handheld:pad,mac,metal:!!metal,
  // Somebody has asked for the full game on this Mac, and it never got as far as the road (main.js): the light one again.
  failed:mac&&!q.has('lite')&&saved?.quality>1&&!!read(TRIAL),
  // Kept for the next start: the measured power, and that this chip needs the light game.
  learn(power,light=this.light){this.power=power;this.light=light;try{localStorage.setItem(KEY,JSON.stringify({v:VERSION,name:this.name,power:+power.toFixed(3),light:!!light}))}catch{}},
  forget(){try{localStorage.removeItem(KEY)}catch{}}}
const weak=()=>mac||machine.software||machine.handheld||machine.power<LIGHT||memory<=4&&machine.power<1||!machine.halfFloat||learned&&kept.light
const staging=q.get('test')==='1',chosen=Number.isInteger(saved?.quality)?saved.quality:0
// Low is light everywhere; every higher preset is the full game, if the player asks for it; Auto goes by the machine.
machine.light=typeof document!=='undefined'&&machine.webgl&&weak()
export const forced=q.has('lite')
export const lite=typeof document==='undefined'?false:q.has('lite')?q.get('lite')!=='0':staging?false:pad||chosen===1||chosen===0&&machine.light||machine.failed
// The light game for a strong Mac (M4 Pro, M5 Pro, the Max chips): the same short programs, because Apple's compiler refuses the long ones whatever the chip can do,
// but full textures (small, texel), more plants, longer shadows and views (fidelity.js). Elsewhere a strong chip gets the full game, and Low stays small. ?rich=1, ?rich=0.
export const rich=lite&&(q.has('rich')?q.get('rich')!=='0':apparecchio.rich(machine.power,memory))
// A phone has the same programs with fewer corners, smaller pictures and nearer ends: the numbers are in the table. This is what only a strong Mac has room for.
export const lavish=rich&&apparecchio.lavish
// Leaves, needles and bark of the strong Mac with the light of the full game (fronda-ricca.js, radici.js, graffio.js). ?foglia=0: the short programs.
export const ricche=rich&&q.get('foglia')!=='0'
// Its grass: real blades near the camera (lame.js), fine cards behind them (fili.js). ?erba=0: the short cards of every other light game (ciuffi.js).
export const prati=rich&&q.get('erba')!=='0'
// Fallen leaves with a shape, a thickness and a shade of their own near the eye (foglie.js, tappeto.js) instead of painted ones only. ?foglie=0: without.
export const strewn=rich&&q.get('foglie')!=='0'
// Samples for every outline in its picture, which is drawn with fewer points than the screen has: a crown is hardly anything but outlines, and with one sample each its
// leaves came and went from picture to picture (contorni.js, fronda.js). ?ms=4: with them; one number, before the first draw: the driver finishes its programs for it.
export const contorni=rich?Math.max(0,Math.min(4,Number(q.get('ms'))||0)):0
// For shaders without `common`.
export const leggero=lite?'#define LEGGERO 1\n'+(rich?'#define RICCO 1\n':'')+(apparecchio.sparse?'#define SPARSO 1\n':''):''
// Pictures. ?scan=half: all scans at half their side, a quarter of their memory, and nothing else changed. The tools work like this (LEAN,
// tools/chrome.mjs), and so do cards with about 4 GB of their own. ?scan=full: the files as they are.
const wish=q.get('scan')||globalThis.__scan
const halved=wish?wish==='half':!staging&&typeof document!=='undefined'&&(machine.power<1.5||memory<=4)
// Seen at a flat angle a picture is read up to 16 times for one point. On a small chip that took a quarter of the light game's main picture, so there each kind
// gets what shows: letters all of it, asphalt and ground some, noise, slopes and leaves on cards next to nothing. ?filtro=0: as in the full game.
const quanto={strada:8,terra:6,grana:3,corteccia:3,rilievo:2,rumore:2,carta:2},avaro=lite&&q.get('filtro')!=='0'
export const filtro=(n,kind)=>avaro?Math.min(n,quanto[kind]??n):n
// Filter for a picture of 32-bit floats: linear, or the nearest texel where the chip cannot do better (T.LinearFilter, T.NearestFilter).
export const floatFilter=machine.floatLinear?1006:1003
// Share of the full side that a page brings: below .75 the big texture packs stay where they are (affina.js).
export const texel=lavish?1:lite||halved?.5:1
// Side of a picture in this game: small(2048) is 512 in the light one, 1024 in the rich one (two millimetres of ground: what the chase camera can show at 4K).
// 8192 stands for "as large as the file is".
export const small=(n,most=512)=>lite?Math.min(n,lavish?2*most:most*apparecchio.grain):halved?n>4096?.5:n/2:n
