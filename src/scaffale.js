// Scaffale (shelf): a pack of pictures of one size, the kinds of ground or of bark, that fills up on the card. Its full place is there from the first layer on, and each layer goes
// into it as soon as it is decoded. All of them together were two hundred megabytes of the page before the first went up.
//   const p=scaffale(renderer,w,h,layers,{srgb});p.strato(z,bytes) …;p.fine(texture)      false: the card has gone (then: p.via())
// A phone has a shelf of blocks instead, with the same three handles (torchio.js, pila).
const KEEP=['TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER','TEXTURE_WRAP_S','TEXTURE_WRAP_T','TEXTURE_WRAP_R']
export function scaffale(r,w,h,d,{srgb=false}={}){
  const gl=r.getContext(),T3=gl.TEXTURE_2D_ARRAY,levels=Math.floor(Math.log2(Math.max(w,h)))+1;let x=null
  // (three.js remembers what is bound: it finds it again)
  const apart=f=>{
    if(gl.isContextLost())return false
    const was=gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY),pbo=gl.getParameter(gl.PIXEL_UNPACK_BUFFER_BINDING);if(pbo)gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null)
    try{f();return true}finally{gl.bindTexture(T3,was);if(pbo)gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,pbo)}
  }
  // (gl's own functions, not those of its prototype: sgombero.js may have put a way round the second copy of Windows in front of them)
  const strato=(z,bytes)=>apart(()=>{
    if(!x){x=gl.createTexture();gl.bindTexture(T3,x);gl.texStorage3D(T3,levels,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,w,h,d)}else gl.bindTexture(T3,x)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4)
    gl.texSubImage3D(T3,0,0,0,z,w,h,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  })
  // three.js sets the texture up with a single point; then its place is taken by the one that is full.
  const fine=t=>{
    if(!x)return false
    t.image={data:new Uint8Array(4),width:1,height:1,depth:1};t.source.dataReady=true;t.onUpdate=null;t.needsUpdate=true;r.initTexture(t)
    const p=r.properties.get(t),old=p.__webglTexture,many=r.extensions.get('EXT_texture_filter_anisotropic')
    if(!apart(()=>{
      gl.bindTexture(T3,old);const was=KEEP.map(k=>gl.getTexParameter(T3,gl[k])),n=many?gl.getTexParameter(T3,many.TEXTURE_MAX_ANISOTROPY_EXT):0
      gl.bindTexture(T3,x);KEEP.forEach((k,i)=>gl.texParameteri(T3,gl[k],was[i]));if(n>1)gl.texParameterf(T3,many.TEXTURE_MAX_ANISOTROPY_EXT,n)
      if(t.generateMipmaps)gl.generateMipmap(T3)
    }))return false
    p.__webglTexture=x;x=null;gl.deleteTexture(old);t.image={data:null,width:w,height:h,depth:d};t.source.dataReady=false;return true
  }
  return {strato,fine,via(){if(x)gl.deleteTexture(x);x=null}}
}
