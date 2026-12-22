import * as T from 'three'

// A CPU plan for the static shadow atlas. During a drive the light moves
// relatively rarely. Split a refresh over successive frames, publishing
// the light matrix and comparison texture only after all parts are valid.
// Camera cuts and photographs can always request one complete update.
export function sizeForLight(scale){
  return scale<.693?1280:scale<.835?1536:scale<.935?1792:2048
}
export function shadowTarget(){
  const depth=new T.DepthTexture(2,2,T.UnsignedIntType)
  depth.compareFunction=T.LessEqualCompare
  depth.magFilter=depth.minFilter=T.LinearFilter
  return new T.WebGLRenderTarget(2,2,{
    depthTexture:depth,depthBuffer:true,format:T.RedFormat,
    generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter
  })
}
// Nobody reads the colour of a shadow map, yet three.js gives every target one:
// 126 MB of red bytes on the best preset. Once the storage stands, it goes again.
export function bareShadow(r,target){
  r.initRenderTarget?.(target)
  const p=r.properties?.get(target),fb=p?.__webglFramebuffer
  if(!fb||p.bare===fb)return target
  const gl=r.getContext()
  r.state.bindFramebuffer(gl.FRAMEBUFFER,fb)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,null,0)
  gl.deleteTexture(r.properties.get(target.texture).__webglTexture)
  p.bare=fb
  return target
}
export class SunCache{
  constructor(){
    this.maps=[shadowTarget(),shadowTarget()]
    this.write=0
    this.pending=false
    // Strips per refresh. Half of a 6144 map under a low sun takes 3 to 5 ms, and
    // in 3 % of the frames that alone made the 1 % low: Cinematic takes quarters
    // with a calm frame between them (renderer.js).
    this.parts=2
    this.part=0
    this.rest=false
    this.vp=new T.Matrix4()
    this.published=-1
  }
  // busy: another heavy refresh already runs in this frame. Both halves can
  // wait a little; the limits below still force them in time.
  begin(d,mark,scale,time,force,still,busy=false){
    this.now=time
    const shift=Math.abs(d-mark)
    const target=this.maps[this.write]
    const width=this.resolution||sizeForLight(scale),height=width*5/8
    const fine=this.parts>2,behind=Math.abs(d-this.anchor)
    // Four strips and their calm frames take up to 10 m at full speed.
    const reset=force||shift>(fine&&this.pending?34:26)||width!==target.width&&this.pending||this.pending&&behind>(fine?12:4.4)
    if(!reset&&!this.pending&&shift<=(busy?22.5:19.65))return null
    if(!reset&&this.pending&&(busy||this.rest)&&behind<(fine?5:2.6)){this.rest=false;return null}
    this.blend=!reset
    if(!this.pending||reset){
      this.pending=!reset&&!still
      this.anchor=d
      this.phase=time
      target.setSize(width,height)
      this.first=true
      this.part=0
    }else{
      this.pending=++this.part<this.parts-1
      this.first=false
    }
    this.rest=fine&&this.pending
    const divided=this.pending||!this.first
    target.scissorTest=divided
    const strip=width/this.parts
    target.scissor.set(divided?strip*this.part:0,0,divided?strip:width,height)
    this.target=target
    return this
  }
  // A new atlas covers the same world with its edge moved about 20 m.
  // Retain the previous comparison texture for a brief overlap. Once it
  // is needed for writing, no shader may still refer to that allocation.
  advance(u,d,time,writing){
    const age=(time-this.published+2048)%2048
    const span=Math.abs(d-this.origin)
    const t=Math.min(1,Math.max(age/.205,(span-9)/9))
    const ended=writing||!this.active||t>=1
    u.shadeHistory.value=ended?0:1-t*t*(3-2*t)
    if(ended){
      this.active=false
      u.shadeLast.value=u.shadeDepth.value
    }
  }
  complete(u){
    if(this.pending)return false
    this.write=1-this.write
    this.active=!!this.blend&&this.published>=0&&!!u.shadeDepth.value&&
      u.shadePixel.value===1/this.target.width
    this.published=this.now
    this.origin=this.anchor
    u.shadeLast.value=this.active?u.shadeDepth.value:this.target.depthTexture
    u.shadeLastVP.value.copy(this.active?u.shadeVP.value:this.vp)
    u.shadeHistory.value=this.active?1:0
    u.shadePixel.value=1/this.target.width
    u.shadeDepth.value=this.target.depthTexture
    u.shadeVP.value.copy(this.vp)
    return true
  }
}
