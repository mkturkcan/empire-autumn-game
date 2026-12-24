// Clearing out: once a texture is on the card, its pixels in main memory are dead
// weight. On a real road at the best preset that was 2.9 GB (1.7 GB of decoded
// scans, 1.1 GB of layer arrays), more than the whole drive needs otherwise.
// The browser asks for them again only if it loses the WebGL context; main.js
// reloads the page then. A texture that is redrawn later must not come here.
import {pressa} from './pressa.js'
import {arriva} from './arrivi.js'
import {freiNur} from './frei.js'
let count=0,bytes=0,press=null
export const sgombrato=()=>({count,bytes})
// Try-out switch until the pictures are compared: ?bc=1.
const wanted=/[?&]bc=1/.test(globalThis.location?.search||'')
// `settled` says whether these are the final pixels (arrays that fill layer by layer).
export function sgombera(t,settled=()=>true){
  t.onUpdate=()=>{
    const i=t.image,w=i?.width||0,h=i?.height||0
    if(w*h<=4||!settled())return
    if(i.data){bytes+=i.data.byteLength;for(const d of i.data.layers??[i.data])freiNur(d);i.data=null}
    else if(i.close){bytes+=w*h*4;t.image={width:w,height:h};i.close()}
    else return
    count++
    // An accidental needsUpdate then leaves the storage as it is, instead of
    // sending nothing over it.
    t.source.dataReady=false
  }
  arriva(t) // (up it goes, now)
  return t
}
// Sends a picture through the press (pressa.js) on its way to the card: a quarter of the
// memory. For colours and for occlusion, roughness, height; a normal map only where the
// shaders read nothing but its x and y (slope). three.js looks these names up in the context.
export function stampa(t,slope=false){
  const i=t.image,w=i?.width||0,h=i?.height||0
  if(press&&t.generateMipmaps&&t.format===1023&&t.type===1009&&w*h>=65536&&!(w%4||h%4)&&(!slope||press.formats.slope))
    t.internalFormat=slope?'BC5':t.colorSpace==='srgb'?'BC7S':'BC7'
  return t
}
// A texture filled from main memory keeps a second copy of itself there for good
// (ANGLE on D3D11: 2.7 GB on a real road at 4K). One filled by a copy on the card
// does not. While the page loads, large pictures land in a dock texture and are
// copied over from there; `close` takes the docks away again.
export function scalo(gl){
  if(!gl?.texStorage3D||gl.scalo)return gl?.scalo
  const T2=gl.TEXTURE_2D,T3=gl.TEXTURE_2D_ARRAY,plain=new Set([gl.RGBA8,gl.SRGB8_ALPHA8]),format=new WeakMap(),docks=new Map(),fb=gl.createFramebuffer()
  const own={texStorage2D:gl.texStorage2D,texStorage3D:gl.texStorage3D,texSubImage2D:gl.texSubImage2D,texSubImage3D:gl.texSubImage3D,generateMipmap:gl.generateMipmap,viewport:gl.viewport}
  let open=true,view=null
  press=wanted?pressa(gl):null
  const pressed=new Set(press?Object.values(press.formats).filter(Boolean):[])
  if(press){view=gl.getParameter(gl.VIEWPORT);gl.BC7=press.formats.linear;gl.BC7S=press.formats.srgb;gl.BC5=press.formats.slope}
  const bound=t=>gl.getParameter(t===T3?gl.TEXTURE_BINDING_2D_ARRAY:gl.TEXTURE_BINDING_2D)
  const large=(t,w,h,f,type,data)=>{
    if(!data||w*h<65536||f!==gl.RGBA||type!==gl.UNSIGNED_BYTE||gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING))return 0
    const kind=format.get(bound(t))
    return pressed.has(kind)||open&&plain.has(kind)?kind:0
  }
  // Pixels and all mip levels in a dock, from there as blocks into the texture: send gets every level.
  const stamp=(kind,w,h,unload,send)=>{
    const two=bound(T2),base=kind===press.formats.srgb?gl.SRGB8_ALPHA8:gl.RGBA8,levels=Math.floor(Math.log2(Math.max(w,h)))+1,key='press/'+base+'/'+w+'/'+h
    let dock=docks.get(key)
    if(dock)gl.bindTexture(T2,dock)
    else{
      docks.set(key,dock=gl.createTexture());gl.bindTexture(T2,dock);own.texStorage2D.call(gl,T2,levels,base,w,h)
      gl.texParameteri(T2,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_NEAREST);gl.texParameteri(T2,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    }
    unload();own.generateMipmap.call(gl,T2)
    gl.bindTexture(T2,two)
    if(!press.print(dock,kind,w,h,levels,view,send))console.warn('no press')
    if(!open)clear()
  }
  const clear=()=>{for(const t of docks.values())gl.deleteTexture(t);docks.clear();press?.rest()}
  // Bindings go back to what they were: three.js remembers them.
  const land=(kind,w,h,unload,load)=>{
    const two=bound(T2),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),key=kind+'/'+w+'/'+h
    let dock=docks.get(key)
    if(dock)gl.bindTexture(T2,dock)
    else{docks.set(key,dock=gl.createTexture());gl.bindTexture(T2,dock);own.texStorage2D.call(gl,T2,1,kind,w,h)}
    unload()
    gl.bindTexture(T2,two)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb)
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T2,dock,0)
    load()
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read)
  }
  gl.texStorage2D=(t,...a)=>{if(t===T2)format.set(bound(t),a[1]);own.texStorage2D.call(gl,t,...a)}
  gl.texStorage3D=(t,...a)=>{if(t===T3)format.set(bound(t),a[1]);own.texStorage3D.call(gl,t,...a)}
  gl.texSubImage2D=(t,level,x,y,...a)=>{
    // Either w,h,format,type,data[,offset] or format,type,picture.
    const pic=a.length===3?a[2]:null,w=pic?pic.naturalWidth||pic.width:a[0],h=pic?pic.naturalHeight||pic.height:a[1]
    const kind=t===T2&&large(t,w,h,pic?a[0]:a[2],pic?a[1]:a[3],pic||a[4])
    if(!kind)return own.texSubImage2D.call(gl,t,level,x,y,...a)
    if(pressed.has(kind))return stamp(kind,w,h,()=>own.texSubImage2D.call(gl,T2,0,0,0,...a),(l,b,c,size,at)=>gl.compressedTexSubImage2D(T2,l,0,0,b,c,kind,size,at))
    land(kind,w,h,()=>own.texSubImage2D.call(gl,T2,0,0,0,...a),()=>gl.copyTexSubImage2D(T2,level,x,y,0,0,w,h))
  }
  gl.texSubImage3D=(t,level,x,y,z,w,h,d,f,type,data,from=0)=>{
    const kind=t===T3&&ArrayBuffer.isView(data)&&data.BYTES_PER_ELEMENT===1&&large(t,w,h,f,type,data)
    if(!kind)return own.texSubImage3D.call(gl,t,level,x,y,z,w,h,d,f,type,data,from)
    if(pressed.has(kind)){for(let i=0;i<d;i++)stamp(kind,w,h,()=>own.texSubImage2D.call(gl,T2,0,0,0,w,h,f,type,data,from+i*w*h*4),(l,b,c,size,at)=>gl.compressedTexSubImage3D(T3,l,0,0,z+i,b,c,1,kind,size,at));return}
    for(let i=0;i<d;i++)land(kind,w,h,()=>own.texSubImage2D.call(gl,T2,0,0,0,w,h,f,type,data,from+i*w*h*4),()=>gl.copyTexSubImage3D(T3,level,x,y,z+i,0,0,w,h))
  }
  if(press){
    gl.viewport=(x,y,w,h)=>{view=[x,y,w,h];own.viewport.call(gl,x,y,w,h)}
    // Blocks came with their levels, and the card cannot make any out of them.
    gl.generateMipmap=t=>{if((t!==T2&&t!==T3)||!pressed.has(format.get(bound(t))))own.generateMipmap.call(gl,t)}
  }
  // A scan that arrives after the warm-up still finds the press; without one nothing stays behind.
  return gl.scalo={docks,close(){
    if(!open)return
    open=false;clear();gl.deleteFramebuffer(fb)
    if(!press){for(const k of Object.keys(own))delete gl[k];gl.scalo=null}
  }}
}
// The driver keeps a copy of everything in flight. Waiting for the card now and
// then lets it use the same staging memory again, or a loading burst leaves
// gigabytes of it behind.
export const peso=t=>{const i=t.image;return (i?.naturalWidth||i?.width||0)*(i?.naturalHeight||i?.height||0)*(i?.depth||1)*(t.type===1016?8:t.type===1015?16:4)}
export async function respiro(gl,limit=2000){
  const s=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(!s)return
  gl.flush()
  for(const t0=performance.now();performance.now()-t0<limit&&!gl.isContextLost();){
    await new Promise(r=>setTimeout(r,2))
    if(gl.getSyncParameter(s,gl.SYNC_STATUS)===gl.SIGNALED)break
  }
  gl.deleteSync(s)
}
