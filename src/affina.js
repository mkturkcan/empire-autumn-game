// Affina: in the itch.io edition every texture starts with its small version, and the big one takes its place while the game runs,
// without a hitch and without a visible change:
//   - the picture workers fetch, decode and pack (nothing on this thread),
//   - a new texture on the card gets the pixels in strips, a few rows per frame, by way of a small dock (sgombero.js says why),
//   - when it is complete it changes places with the small one under the same three.js object,
//   - its finest levels are still held back at that moment (TEXTURE_MIN_LOD), so it looks exactly like the small one, and are let
//     in over a second and a half: the picture gets sharper like a lens being focused.
// Weak machines (leggero.js) and visitors who save data stay with the small version and never ask for the big one; a strong Mac
// (`rich`) does, up to the sizes of leggero.js: small().
import * as T from 'three'
import {pacco,key,holds,bytes,fine,foglio,sheetOf,sfoltisci,prepara,strada} from './deposito.js'
import {develop} from './sviluppo.js'
import * as Leggero from './leggero.js'
import {sgombera} from './sgombero.js'
import {parco} from './parco.js'

const link=globalThis.navigator?.connection
// ?fine=0 keeps the small version, ?fine=1 asks for the big one whatever the machine says (tools/itch-test.mjs).
const asked=/[?&]fine=([01])/.exec(globalThis.location?.search||'')?.[1]
export const wants=!!pacco&&(asked?asked==='1':(!Leggero.lite||Leggero.rich)&&(Leggero.texel??1)>.75&&!link?.saveData&&!/2g/.test(link?.effectiveType||''))
const waiting=[],loads=[],fades=[]
export const affinato={groups:0,done:0,bytes:0,got:0,failed:0,again:0,ms:0,most:0,get asleep(){return [...naps.keys()]}}
let card=null,gl=null,redraw=null,quiet=null,running=0,looping=false,begun=false

// group: {name, rank (small first), textures: [three.js textures], layers (0: a plain texture), parts: [{layer, bytes, run()}]}
// run() resolves with one Uint8Array per texture, first row at the bottom, side x side of the group.
export function enlist(group){
  if(!wants||!group.parts.length)return
  affinato.groups++;affinato.bytes+=group.parts.reduce((a,p)=>a+p.bytes,0)
  Object.assign(group,{left:group.parts.length,next:0,fresh:null});waiting.push(group)
  if(begun)feed()
  return group
}
// The job of sviluppo.js that made the small version of these textures once more, with the big files. Several names: the layers of arrays.
const maps={image:p=>[p.data],pave:p=>[p.colour,p.detail],layer:p=>[p.diff,p.nor,p.arm],bark:p=>[p.colour,p.normal]}
// The files that each of them is made of (alpha: the height, h, or the hollows, a, where all three numbers are): only those that are wanted come.
const parts={pave:['ca','na'],layer:['ch','n','a'],bark:['ca','na']}
// files: which letters each of the textures needs, where that is not as in `parts`.
export function finer(name,want,kind,job,textures,label,files=parts[kind]){
  if(!wants)return
  const of=typeof job==='function'?job:()=>job
  const list=[name].flat(),many=Array.isArray(name),title=label??name
  // which: numbers of the pictures that are wanted. later: after everything else.
  const open=(which,later)=>{
    let need=[...new Set(which.map(i=>files?.[i]??want).join(''))].join('');if(need.includes('a'))need=need.replace('h','')
    const big=list.map((n,l)=>{const j=of(l);return fine(n,need,Leggero.lite?j.max??j.size:8192)});if(!big.some(Boolean))return null
    return enlist({name:title,rank:rankOf(title)+(later?20:0),textures:which.map(i=>textures[i]),layers:many?list.length:0,parts:list.map((n,layer)=>({layer,bytes:big[layer]?.bytes??0,run:async()=>{
      const j=of(layer),p=await develop(kind,{...j,sheet:big[layer]?.sheet??await foglio(n,need)}),all=maps[kind](p)
      return {maps:which.map(i=>all[i]),side:p.width??j.size,high:p.height??j.size}
    }}))})
  }
  if(sleeps)textures.forEach((t,i)=>naps.set(t,{open,i,rank:rankOf(title),group:null,read:false,tried:false}));else open(textures.map((_,i)=>i),false)
}
// ---- Asleep ----
// The programs of the light game read fewer pictures than the loaders bring. On three roads, in five views, at six places and in six weathers a strong Mac never once
// read the slopes and the gloss of twenty house walls, the gloss of the ground, slate, bark, ferns: 40 of 98 MB to fetch, 300 on the card. So there every picture stays
// in its small version until a program reads it, and wakes when it does: one drawn picture in a few is looked at (parco.js). What so far only a trial draw behind
// the loading screen has read (rain, the cockpit, a guard rail further on) comes after everything that is in view.
const sleeps=Leggero.lite&&!parco.off,naps=new Map()
function see({uniformsList,uniforms},trial){
  if(uniformsList)for(const u of uniformsList){
    const v=uniforms[u.id]?.value;if(!v)continue
    if(v.isTexture)mark(v,trial);else if(Array.isArray(v))for(const x of v)if(x?.isTexture)mark(x,trial)
  }
}
function mark(t,trial){const n=naps.get(t);if(n)if(trial)n.tried=true;else n.read=true}
function wakeUp(){
  const now=new Map(),later=new Map(),add=(m,t,n)=>(m.get(n.open)??m.set(n.open,[]).get(n.open)).push([t,n])
  for(const [t,n] of naps)if(n.read){naps.delete(t);if(n.group)n.group.rank=n.rank;else add(now,t,n)}else if(n.tried&&!n.group)add(later,t,n)
  for(const [open,all] of now)open(all.map(([,n])=>n.i),false)
  for(const [open,all] of later){const g=open(all.map(([,n])=>n.i),true);for(const [t,n] of all)if(g)n.group=g;else naps.delete(t)}
}
let looks=0
function look(){
  requestAnimationFrame(()=>{parco.look=true;requestAnimationFrame(()=>{parco.look=false;wakeUp();setTimeout(look,++looks<12?120:600)})})
}
if(sleeps&&wants)parco.eye=see
export function begin(renderer,again,busy,speed,held){
  if(!pacco||begun)return
  begin.speed=speed;begin.held=held
  card=renderer;gl=renderer.getContext();redraw=again;quiet=busy;begun=true
  setTimeout(sfoltisci,20e3)
  // Without the big pictures the other roads are only a few megabytes more, if the line is not a phone's.
  if(!wants){if(!link?.saveData&&Leggero.apparecchio?.prefetch!==false)setTimeout(others,25e3);return}
  if(sleeps)look()
  // The first metres belong to the game: start when it has drawn for a moment.
  setTimeout(feed,900)
}
// Two or three parts on their way, and never more decoded pictures waiting than the card takes in a second.
function feed(){
  waiting.sort((a,b)=>a.rank-b.rank)
  // (a layer of the ground is 48 MB of pixels: not more than about 150 MB of them at a time)
  while(running<3&&loads.length+running<4){
    const group=waiting.find(g=>g.again?.length||g.next<g.parts.length);if(!group)break
    const part=group.again?.pop()??group.parts[group.next++];running++
    part.run().then(data=>{affinato.got+=part.bytes;loads.push({group,layer:part.layer??0,data,which:0,row:0})},e=>{
      // The worker has asked for a minute. Again later, for ten minutes: a net that was gone for a while left the whole drive blurred.
      if((part.tries=(part.tries??0)+1)<6&&!group.dead){affinato.again++;setTimeout(()=>{(group.again??=[]).push(part);if(!waiting.includes(group))waiting.push(group);feed()},2e4*part.tries);return}
      // A part that never came: the whole group stays small.
      console.warn('fine picture',group.name,String(e));affinato.failed++;group.dead=true;drop(group)
    }).finally(()=>{running--;if(group.next>=group.parts.length&&!group.again?.length){const i=waiting.indexOf(group);if(i>=0)waiting.splice(i,1)}wake();feed()})
  }
  if(!waiting.length&&!running&&!loads.length&&!fades.length&&!feed.over){feed.over=true;setTimeout(others,4000)}
}
// All sharp. The other roads now, so that a choice in the menu starts at once.
async function others(){for(const id of Object.keys(pacco.start))if(id!==strada())if(!await prepara(id))return}
function wake(){if(!looping&&(loads.length||fades.length)){looping=true;requestAnimationFrame(step)}}
const wrap={[T.RepeatWrapping]:'REPEAT',[T.ClampToEdgeWrapping]:'CLAMP_TO_EDGE',[T.MirroredRepeatWrapping]:'MIRRORED_REPEAT'}
const filter={[T.NearestFilter]:'NEAREST',[T.LinearFilter]:'LINEAR',[T.LinearMipmapLinearFilter]:'LINEAR_MIPMAP_LINEAR',[T.LinearMipmapNearestFilter]:'LINEAR_MIPMAP_NEAREST',[T.NearestMipmapLinearFilter]:'NEAREST_MIPMAP_LINEAR',[T.NearestMipmapNearestFilter]:'NEAREST_MIPMAP_NEAREST'}
// The bindings go back to what they were: three.js remembers them. These are answered by the browser itself, not by the card.
// (a small picture that has just been replaced may be one of them: it is gone, and nobody will ask for it again)
const gone=new WeakSet()
function kept(fn){
  const two=gl.getParameter(gl.TEXTURE_BINDING_2D),arr=gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),pbo=gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING)
  const flip=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),pre=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),align=gl.getParameter(gl.UNPACK_ALIGNMENT)
  if(pbo)gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
  try{return fn()}finally{
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flip);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,pre);gl.pixelStorei(gl.UNPACK_ALIGNMENT,align)
    if(pbo)gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,pbo)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindTexture(gl.TEXTURE_2D_ARRAY,gone.has(arr)?null:arr);gl.bindTexture(gl.TEXTURE_2D,gone.has(two)?null:two)
  }
}
// The page's own functions, not those that sgombero.js may have put in front of them.
const own=globalThis.WebGL2RenderingContext?.prototype
const docks=new Map();let fb=null
function dock(kind,w,h){
  const name=kind+'/'+w+'/'+h;let d=docks.get(name)
  if(!d){docks.set(name,d=gl.createTexture());gl.bindTexture(gl.TEXTURE_2D,d);own.texStorage2D.call(gl,gl.TEXTURE_2D,1,kind,w,h)}else gl.bindTexture(gl.TEXTURE_2D,d)
  return d
}
function allocate(group,side,high){
  const target=group.layers?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D,aniso=card.extensions?.get?.('EXT_texture_filter_anisotropic')
  group.side=side;group.high=high;group.target=target
  group.fresh=group.textures.map(t=>{
    const x=gl.createTexture(),kind=t.colorSpace===T.SRGBColorSpace?gl.SRGB8_ALPHA8:gl.RGBA8,levels=t.generateMipmaps?Math.floor(Math.log2(Math.max(side,high)))+1:1
    gl.bindTexture(target,x)
    if(group.layers)own.texStorage3D.call(gl,target,levels,kind,side,high,group.layers);else own.texStorage2D.call(gl,target,levels,kind,side,high)
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl[wrap[t.wrapS]]);gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl[wrap[t.wrapT]])
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl[filter[t.magFilter]]);gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl[filter[t.minFilter]])
    if(aniso&&t.anisotropy>1)gl.texParameterf(target,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(t.anisotropy,card.capabilities.getMaxAnisotropy()))
    return {x,kind,levels}
  })
}
function drop(group){if(group.fresh)for(const f of group.fresh)gl.deleteTexture(f.x);group.fresh=null;for(let i=loads.length;i--;)if(loads[i].group===group)loads.splice(i,1);const i=waiting.indexOf(group);if(i>=0)waiting.splice(i,1)}
// Some rows of one picture. Returns the bytes it has sent.
function strip(load,room){
  const {group}=load,{data}=load;if(!group.fresh)allocate(group,data.side,data.high)
  const f=group.fresh[load.which],w=group.side,pixels=data.maps[load.which],rows=Math.min(group.high-load.row,Math.max(16,Math.min(256,room/(w*4)|0)))
  const d=dock(f.kind,w,256)
  own.texSubImage2D.call(gl,gl.TEXTURE_2D,0,0,0,w,rows,gl.RGBA,gl.UNSIGNED_BYTE,pixels,load.row*w*4)
  fb??=gl.createFramebuffer();gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,d,0)
  gl.bindTexture(group.target,f.x)
  if(group.layers)gl.copyTexSubImage3D(group.target,0,0,load.row,load.layer,0,0,w,rows);else gl.copyTexSubImage2D(group.target,0,0,load.row,0,0,w,rows)
  load.row+=rows
  if(load.row>=group.high){load.row=0;data.maps[load.which]=null;load.which++}
  return rows*w*4
}
// What is under way to the card: [fence, bytes]. The browser hands pictures over through a small store of its own. With that full the next call waits until its graphics process has come
// through everything before it: 110 ms at a change of the view, and once 2.9 s in the first seconds of a drive (small AMD chip, Dec 23). So the next rows go out only when the last have arrived.
const under=[];let sent=0
function arrived(){while(under.length&&gl.getSyncParameter(under[0][0],gl.SYNC_STATUS)!==gl.UNSIGNALED){const [f,n]=under.shift();gl.deleteSync(f);sent-=n}return sent}
function change(group){
  let from=0
  group.textures.forEach((t,i)=>{
    const f=group.fresh[i];gl.bindTexture(group.target,f.x)
    if(f.levels>1)gl.generateMipmap(group.target)
    if(!card.properties.get(t).__webglTexture)card.initTexture(t)
    const p=card.properties.get(t),old=p.__webglTexture,lod=f.levels>1?Math.log2(group.side/Math.max(1,t.image?.width||group.side)):0
    gl.bindTexture(group.target,f.x);if(lod>0)gl.texParameterf(group.target,gl.TEXTURE_MIN_LOD,lod)
    p.__webglTexture=f.x;if(old){gl.deleteTexture(old);gone.add(old)}
    t.image={data:null,width:group.side,height:group.high,...group.layers?{depth:group.layers}:{}};t.source.dataReady=false
    from=Math.max(from,lod)
  })
  affinato.done++;group.fresh=null;for(const t of group.textures)naps.delete(t)
  if(from>0)fades.push({x:group.textures.map(t=>card.properties.get(t).__webglTexture),target:group.target,from,at:performance.now()})
  redraw?.()
}
const FADE=1500
let slow=0,held=0
function step(){
  looping=false
  if(gl.isContextLost())return
  const t0=performance.now()
  // The first ten seconds of fast driving belong to the driver (speed: metres a second).
  if((begin.speed?.()??0)>3&&(slow||=t0)>t0-1e4)return wake()
  // Nor while a car breaks to pieces or the lights of a race count down, for six seconds at most.
  if(begin.held?.()){if((held||=t0)>t0-6e3)return wake()}else held=0
  kept(()=>{
    for(let i=fades.length;i--;){
      const f=fades[i],k=Math.min(1,(t0-f.at)/FADE),lod=k>=1?-1000:f.from*(1-k*k*(3-2*k))
      for(const x of f.x){gl.bindTexture(f.target,x);gl.texParameterf(f.target,gl.TEXTURE_MIN_LOD,lod)}
      if(k>=1)fades.splice(i,1)
      redraw?.()
    }
    // While driving two megabytes a frame, behind the title more. Never both texture change and strips in one frame.
    let room=Math.min(quiet?.()?8e6:2e6,(quiet?.()?8e6:4e6)-arrived()),gave=0
    while(room>0&&loads.length){
      const load=loads[0]
      if(load.group.dead){loads.shift();continue}
      const n=strip(load,room);room-=n;gave+=n
      if(load.which>=load.data.maps.length){
        loads.shift()
        if(--load.group.left===0){change(load.group);room=0}
      }
      if(performance.now()-t0>(quiet?.()?5:1.6))break
    }
    if(gave){under.push([gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),gave]);sent+=gave}
  })
  const ms=performance.now()-t0;affinato.ms+=ms;affinato.most=Math.max(affinato.most,ms)
  feed()
  if(!loads.length&&!fades.length&&!waiting.length&&!running){for(const d of docks.values())gl.deleteTexture(d);docks.clear()}
  wake()
}

// ---- The loaders of three.js ask the packs as well ----
const type=n=>/\.webp$/.test(n)?'image/webp':/\.jpe?g$/.test(n)?'image/jpeg':'image/png'
if(pacco){
  const load=T.TextureLoader.prototype.load
  T.TextureLoader.prototype.load=function(url,ok,progress,fail){
    const name=key(url),sheet=sheetOf(name)
    if(!sheet&&!holds(name))return load.call(this,url,ok,progress,fail)
    const t=new T.Texture(),bad=e=>{console.warn(name,String(e));fail?.(e)}
    if(sheet){
      // Numbers in grey pictures: they come as plain bytes, first row at the bottom, so there is nothing left to turn over.
      if(sheet.stub){t.isDataTexture=true;t.flipY=false;t.image={data:new Uint8Array(sheet.stub),width:1,height:1};t.needsUpdate=true;queueMicrotask(()=>ok?.(t));return t}
      const flip=sheet.flip!==0
      foglio(name,'d').then(s=>develop('image',{sheet:s,map:'all',flip})).then(({data,width,height})=>{
        t.isDataTexture=true;t.flipY=false;t.image={data,width,height};t.needsUpdate=true
        ok?.(t);sgombera(t)
        finer(name,'d','image',{map:'all',flip},[t])
      }).catch(bad)
    }else bytes(name).then(b=>{
      const u=URL.createObjectURL(new Blob([b],{type:type(name)}))
      new T.ImageLoader(this.manager).load(u,image=>{t.image=image;t.needsUpdate=true;URL.revokeObjectURL(u);ok?.(t)},undefined,bad)
    }).catch(bad)
    return t
  }
}
// What fills the frame of the chase camera first: road, leaves, ground, bark, then the rest.
export const rankOf=name=>/asphalt_0[24]/.test(name)?0:/foglie\./.test(name)?1:/foglie-n/.test(name)?2:/ground/.test(name)?3:/chiome/.test(name)?4:/bark arrays/.test(name)?5:/^surface/.test(name)?7:/^scan\/model/.test(name)?8:/buildings/.test(name)?9:6
