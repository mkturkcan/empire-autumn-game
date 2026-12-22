import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {pressa} from '../src/pressa.js'
globalThis.location??={search:'?bc=1',href:'http://localhost/?bc=1'}
const {scalo,sgombera,stampa}=await import('../src/sgombero.js?pressed')

// A context with a memory: which texture has which format, what was drawn into which target, which blocks were sent.
function context({bptc=true}={}){
  let n=0
  const name=new Map(),gl={log:[],bound:{},view:[0,0,640,360]}
  const constant=k=>{if(!name.has(k)){name.set(k,1000+name.size)}return name.get(k)}
  for(const k of ['TEXTURE_2D','TEXTURE_2D_ARRAY','TEXTURE_BINDING_2D','TEXTURE_BINDING_2D_ARRAY','RGBA8','SRGB8_ALPHA8','RGBA','UNSIGNED_BYTE','PIXEL_UNPACK_BUFFER','PIXEL_PACK_BUFFER','PIXEL_UNPACK_BUFFER_BINDING','READ_FRAMEBUFFER','DRAW_FRAMEBUFFER','FRAMEBUFFER','READ_FRAMEBUFFER_BINDING','DRAW_FRAMEBUFFER_BINDING',
    'COLOR_ATTACHMENT0','VIEWPORT','VERTEX_SHADER','FRAGMENT_SHADER','LINK_STATUS','CURRENT_PROGRAM','VERTEX_ARRAY_BINDING','COLOR_WRITEMASK','BLEND','DEPTH_TEST','CULL_FACE','SCISSOR_TEST','STENCIL_TEST','RASTERIZER_DISCARD','RGBA32UI','RGBA_INTEGER','UNSIGNED_INT','STREAM_COPY','ACTIVE_TEXTURE','TRIANGLES',
    'TEXTURE_MIN_FILTER','TEXTURE_MAG_FILTER','NEAREST','NEAREST_MIPMAP_NEAREST'])gl[k]=constant(k)
  gl.TEXTURE0=0
  const state={[gl.VIEWPORT]:()=>gl.view,[gl.TEXTURE_BINDING_2D]:()=>gl.bound[gl.TEXTURE_2D]??null,[gl.TEXTURE_BINDING_2D_ARRAY]:()=>gl.bound[gl.TEXTURE_2D_ARRAY]??null,[gl.PIXEL_UNPACK_BUFFER_BINDING]:()=>gl.bound[gl.PIXEL_UNPACK_BUFFER]??null,
    [gl.READ_FRAMEBUFFER_BINDING]:()=>gl.read??null,[gl.DRAW_FRAMEBUFFER_BINDING]:()=>gl.draw??null,[gl.CURRENT_PROGRAM]:()=>gl.program??null,[gl.VERTEX_ARRAY_BINDING]:()=>gl.vao??null,[gl.COLOR_WRITEMASK]:()=>[true,false,true,true],[gl.ACTIVE_TEXTURE]:()=>3}
  gl.getParameter=p=>state[p]?.()
  gl.getExtension=e=>e==='EXT_texture_compression_bptc'?bptc?{COMPRESSED_RGBA_BPTC_UNORM_EXT:36492,COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:36493}:null:e==='EXT_texture_compression_rgtc'?{COMPRESSED_RED_GREEN_RGTC2_EXT:36285}:null
  for(const k of ['createTexture','createFramebuffer','createVertexArray','createBuffer','createProgram','createShader'])gl[k]=()=>({[k]:++n})
  gl.on=new Set([gl.DEPTH_TEST]);gl.isEnabled=t=>gl.on.has(t);gl.enable=t=>gl.on.add(t);gl.disable=t=>gl.on.delete(t)
  gl.bindTexture=(t,x)=>{gl.bound[t]=x};gl.bindBuffer=(t,x)=>{gl.bound[t]=x};gl.bindVertexArray=v=>{gl.vao=v};gl.useProgram=p=>{gl.program=p}
  gl.bindFramebuffer=(t,x)=>{if(t!==gl.DRAW_FRAMEBUFFER)gl.read=x;if(t!==gl.READ_FRAMEBUFFER)gl.draw=x}
  gl.viewport=(...a)=>{gl.view=a};gl.getProgramParameter=()=>true;gl.getUniformLocation=(p,k)=>k
  for(const k of ['shaderSource','compileShader','attachShader','linkProgram','texParameteri','texStorage2D','texStorage3D','framebufferTexture2D','colorMask','uniform1i','uniform2i','uniform1iv','bufferData','deleteTexture','deleteBuffer','deleteFramebuffer','generateMipmap','copyTexSubImage2D','copyTexSubImage3D'])gl[k]=()=>{}
  gl.texSubImage2D=(t,l,x,y,...a)=>gl.log.push(['pixels',gl.bound[gl.TEXTURE_2D],a.at(-1).byteLength])
  gl.texSubImage3D=()=>gl.log.push(['pixels 3D'])
  gl.drawArrays=()=>gl.log.push(['draw',gl.view[2]*gl.view[3]])
  gl.readPixels=(x,y,w,h)=>gl.log.push(['read',w*h*16])
  gl.compressedTexSubImage2D=(t,l,x,y,w,h,f,size,at)=>gl.log.push(['blocks',l,w,h,f,size,at,gl.bound[gl.TEXTURE_2D]])
  gl.compressedTexSubImage3D=(t,l,x,y,z,w,h,d,f,size,at)=>gl.log.push(['blocks',l,w,h,f,size,at,gl.bound[gl.TEXTURE_2D_ARRAY],z])
  return gl
}
test('Every shape of the press keeps its anchor in its second part and its first texel in the first',async()=>{
  const {readFileSync}=await import('node:fs'),src=readFileSync(new URL('../src/pressa.js',import.meta.url),'utf8')
  const list=n=>eval(src.match(new RegExp('const '+n+'=(\\[[^\\]]*\\])'))[1]),shapes=list('shapes'),anchors=list('anchors')
  assert.equal(shapes.length,64);assert.equal(anchors.length,64);assert.equal(new Set(shapes).size,64)
  shapes.forEach((s,i)=>{assert.equal(s&1,0,'texel 0 of shape '+i);assert.equal(s>>anchors[i]&1,1,'anchor of shape '+i)})
})
test('Without BC7 on the card nothing changes',()=>{
  assert.equal(pressa(context({bptc:false})),null)
})
test('A picture goes onto the card as blocks, every level of it, and leaves the state as it was',()=>{
  const gl=context(),port=scalo(gl),big={id:'big'},px=new Uint8Array(512*256*4)
  const t=stampa(new T.DataTexture(px,512,256));assert.equal(t.internalFormat,null) // no mip levels: as before
  t.generateMipmaps=true;stampa(t);assert.equal(t.internalFormat,'BC7')
  t.colorSpace=T.SRGBColorSpace;stampa(t);assert.equal(t.internalFormat,'BC7S');assert.equal(gl[t.internalFormat],36493)
  stampa(t,true);assert.equal(gl[t.internalFormat],36285)
  const odd=new T.DataTexture(new Uint8Array(510*257*4),510,257);odd.generateMipmaps=true;stampa(odd);assert.equal(odd.internalFormat,null)
  gl.bindTexture(gl.TEXTURE_2D,big);gl.texStorage2D(gl.TEXTURE_2D,10,gl.BC7S,512,256)
  gl.useProgram('theirs');gl.bindVertexArray('their vao');gl.bindFramebuffer(gl.FRAMEBUFFER,'their target');gl.viewport(1,2,3,4)
  gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,512,256,gl.RGBA,gl.UNSIGNED_BYTE,px)
  const blocks=gl.log.filter(l=>l[0]==='blocks');let at=0
  assert.equal(blocks.length,10)
  blocks.forEach(([,l,w,h,f,size,from,into],i)=>{
    assert.equal(l,i);assert.equal(w,Math.max(1,512>>l));assert.equal(h,Math.max(1,256>>l));assert.equal(f,36493);assert.equal(into,big)
    assert.equal(size,Math.ceil(w/4)*Math.ceil(h/4)*16);assert.equal(from,at);at+=size
  })
  assert.ok(gl.log.find(l=>l[0]==='read')[1]>=at) // every level fits into what was read back
  assert.equal(gl.program,'theirs');assert.equal(gl.vao,'their vao');assert.equal(gl.draw,'their target');assert.equal(gl.read,'their target')
  assert.deepEqual(gl.view,[1,2,3,4]);assert.deepEqual([...gl.on],[gl.DEPTH_TEST]);assert.equal(gl.bound[gl.TEXTURE_2D],big);assert.equal(gl.bound[gl.PIXEL_UNPACK_BUFFER],null)
  gl.log.length=0
  // layers of an array, one after the other
  const layers={id:'layers'};gl.bindTexture(gl.TEXTURE_2D_ARRAY,layers);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,10,gl.BC7,512,512,3)
  for(const z of [0,2])gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,z,512,512,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(512*512*4))
  assert.deepEqual([...new Set(gl.log.filter(l=>l[0]==='blocks').map(l=>l[8]))],[0,2]);assert.equal(gl.log.filter(l=>l[0]==='pixels 3D').length,0)
  port.close();gl.log.length=0
  // a scan that arrives after loading is pressed as well: its storage has blocks, pixels would not fit
  gl.bindTexture(gl.TEXTURE_2D,big);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,512,256,gl.RGBA,gl.UNSIGNED_BYTE,px)
  assert.equal(gl.log.filter(l=>l[0]==='blocks').length,10)
})
