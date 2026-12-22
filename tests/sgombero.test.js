import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {sgombera,sgombrato,scalo,peso} from '../src/sgombero.js'
import {strati} from '../src/scan.js'

test('Pixels leave main memory once they are on the card, placeholders stay',()=>{
  const small=sgombera(new T.DataTexture(new Uint8Array(4),1,1))
  small.onUpdate(small)
  assert.ok(small.image.data)
  const t=sgombera(new T.DataTexture(new Uint8Array(64*64*4),64,64)),before=sgombrato()
  t.onUpdate(t)
  assert.equal(t.image.data,null)
  assert.equal(t.image.width,64)
  assert.equal(t.source.dataReady,false) // an accidental needsUpdate sends nothing over it
  assert.equal(sgombrato().bytes-before.bytes,64*64*4)
  let ready=false
  const late=sgombera(new T.DataTexture(new Uint8Array(64*64*4),64,64),()=>ready)
  late.onUpdate(late);assert.ok(late.image.data)
  ready=true
  late.onUpdate(late);assert.equal(late.image.data,null)
})
test('Layers of an array keep the buffer they came in',()=>{
  const layers=[1,2,3].map(v=>new Uint8Array(8*8*4).fill(v)),t=strati(new T.DataArrayTexture(null,8,8,3),layers)
  const one=8*8*4
  for(let i=0;i<3;i++)assert.equal(t.image.data.subarray(i*one,(i+1)*one),layers[i])
  assert.deepEqual([...t.layerUpdates],[0,1,2])
  assert.equal(peso(t),3*one)
})
// A context that remembers its bindings and what was sent where.
function context(){
  const gl={TEXTURE_2D:1,TEXTURE_2D_ARRAY:2,RGBA8:3,SRGB8_ALPHA8:4,RGBA:5,UNSIGNED_BYTE:6,TEXTURE_BINDING_2D:7,TEXTURE_BINDING_2D_ARRAY:8,PIXEL_UNPACK_BUFFER_BINDING:9,
    READ_FRAMEBUFFER_BINDING:10,READ_FRAMEBUFFER:11,COLOR_ATTACHMENT0:12,log:[],two:null,three:null,read:'theirs',n:0}
  gl.createTexture=()=>({id:++gl.n});gl.createFramebuffer=()=>'ours';gl.deleteTexture=t=>gl.log.push(['delete',t.id]);gl.deleteFramebuffer=()=>{}
  gl.bindTexture=(t,x)=>{if(t===1)gl.two=x;else gl.three=x}
  gl.bindFramebuffer=(_,x)=>{gl.read=x};gl.framebufferTexture2D=(a,b,c,t)=>{gl.attached=t}
  gl.getParameter=p=>p===7?gl.two:p===8?gl.three:p===10?gl.read:null
  gl.texStorage2D=()=>{};gl.texStorage3D=()=>{}
  gl.texSubImage2D=(t,l,x,y,...a)=>gl.log.push(['send',gl.two.id,a.length===3?'picture':a[4].byteLength])
  gl.texSubImage3D=()=>gl.log.push(['send 3D',gl.three.id])
  gl.copyTexSubImage2D=()=>gl.log.push(['copy',gl.attached.id,gl.two.id])
  gl.copyTexSubImage3D=(t,l,x,y,z)=>gl.log.push(['copy',gl.attached.id,gl.three.id,z])
  return gl
}
test('Large pictures go through a dock and leave every binding as it was',()=>{
  const gl=context(),own=gl.texSubImage2D,port=scalo(gl)
  assert.equal(scalo(gl),port) // a second renderer on the same context changes nothing
  const big={id:'big'},px=new Uint8Array(512*512*4)
  gl.bindTexture(1,big);gl.texStorage2D(1,10,gl.SRGB8_ALPHA8,512,512)
  gl.texSubImage2D(1,0,0,0,512,512,gl.RGBA,gl.UNSIGNED_BYTE,px)
  assert.deepEqual(gl.log,[['send',1,px.byteLength],['copy',1,'big']])
  assert.equal(gl.two,big);assert.equal(gl.read,'theirs')
  gl.log.length=0
  const layers={id:'layers'}
  gl.bindTexture(2,layers);gl.texStorage3D(2,10,gl.SRGB8_ALPHA8,512,512,2)
  gl.texSubImage3D(2,0,0,0,0,512,512,2,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(2*px.length))
  assert.deepEqual(gl.log.filter(l=>l[0]==='copy'),[['copy',1,'layers',0],['copy',1,'layers',1]]) // the same dock again
  assert.equal(gl.two,big)
  gl.log.length=0
  const small={id:'small'}
  gl.bindTexture(1,small);gl.texStorage2D(1,1,gl.RGBA8,64,64)
  gl.texSubImage2D(1,0,0,0,64,64,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(64*64*4))
  assert.deepEqual(gl.log,[['send','small',64*64*4]])
  port.close()
  assert.equal(gl.scalo,null)
  assert.ok(gl.texSubImage2D===undefined||gl.texSubImage2D===own) // on a real context the prototype's own is back
})
