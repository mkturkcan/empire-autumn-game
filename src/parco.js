// Parco (thrifty): three.js asks the browser for less, and thinks less about it. In Chrome on a Mac every WebGL call is packed, sent to another process,
// checked there and turned into Metal; and for each of 500 draws a frame three.js went through some 60 questions about the material before it sent the
// three calls that differ. Nothing here changes a picture: the same draws in the same order with the same values.
//   parco(renderer)          once, right after the renderer is made
//   parco.seen               {fast,slow}: draws by the short and the long way since the start (tools)
//   renderer.parco.on        false: everything by the long way (to compare both in one page)
// ?parco=0 leaves three.js as it is.
//
// The short way: a draw with the same material, program and camera as the one before it needs its matrices, its vertex array and the draw call. Everything
// else three.js would find unchanged. A new material, a uniform marked as changed, another target, a geometry never drawn with this program: the long way.
import * as T from 'three'

const ask=typeof location==='undefined'?null:new URLSearchParams(location.search),off=ask?.get('parco')==='0'
const {TRIANGLES,UNSIGNED_BYTE,UNSIGNED_SHORT,UNSIGNED_INT}={TRIANGLES:4,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123,UNSIGNED_INT:5125}

// The list of attributes says when one of them was exchanged: then the vertex array is written anew (by three.js, the long way). On the list and not on
// the geometry, because two geometries may share one (scocca.js); a symbol, because three.js walks through the names.
const TURN=Symbol('turn')
let patched=false
function watch(){
  if(patched)return
  patched=true
  const P=T.BufferGeometry.prototype
  for(const k of ['setAttribute','deleteAttribute','setIndex','dispose']){const own=P[k];P[k]=function(...a){this.attributes[TURN]=(this.attributes[TURN]|0)+1;return own.apply(this,a)}}
}

export function parco(r){
  if(off||r.parco)return
  watch()
  const gl=r.getContext(),direct=r.renderBufferDirect,seen=parco.seen
  let era=0 // (vertex arrays die with a lost context)
  // The vertex array that three.js believes to be bound (want) and the one that is (now). The short way binds behind its back.
  const bind=gl.bindVertexArray
  let want=null,now=null
  gl.bindVertexArray=v=>{want=v;if(v!==now){now=v;bind.call(gl,v)}}
  // (deleting the one that is bound leaves none bound)
  const drop=gl.deleteVertexArray
  gl.deleteVertexArray=v=>{if(v===now)now=null;if(v===want)want=null;drop.call(gl,v)}
  const settle=()=>{if(want!==now){now=want;bind.call(gl,now)}}
  const use=gl.useProgram
  let on=true,live=false // the last draw went through renderBufferDirect, and no program was chosen since
  gl.useProgram=p=>{live=false;use.call(gl,p)}
  // What the last draw had: material and its switches (hooks may turn them between two draws without a word), camera, program, target.
  let mat=null,version=0,cam=null,prog=null,id=-1,side=0,write=false,test=false,func=0,color=false,offset=false,factor=0,units=0,blend=0,clear=false,wired=false,inst=false,tint=false,front=false,shaded=false,target=null
  let uView=null,uNormal=null,uModel=null
  const forget=()=>{live=false}
  const note=(m,c,o)=>{
    const p=r.properties.get(m).currentProgram
    if(!p){live=false;return}
    if(p!==prog){prog=p;id=p.id;const u=p.getUniforms().map;uView=u.modelViewMatrix??null;uNormal=u.normalMatrix??null;uModel=u.modelMatrix??null}
    mat=m;version=m.version;cam=c;target=r.getRenderTarget()
    side=m.side;write=m.depthWrite;test=m.depthTest;func=m.depthFunc;color=m.colorWrite;offset=m.polygonOffset;factor=m.polygonOffsetFactor;units=m.polygonOffsetUnits;blend=m.blending;clear=m.transparent
    wired=m.wireframe===true||m.stencilWrite===true||m.alphaToCoverage===true||m.uniformsGroups?.length>0||m.clippingPlanes?.length>0 // (what is not looked after here)
    inst=o.isInstancedMesh===true;tint=inst&&o.instanceColor!==null;front=o.matrixWorld.determinant()<0;shaded=o.receiveShadow
    live=on
  }
  const same=m=>m.side===side&&m.depthWrite===write&&m.depthTest===test&&m.depthFunc===func&&m.colorWrite===color&&m.polygonOffset===offset&&m.polygonOffsetFactor===factor&&m.polygonOffsetUnits===units&&m.blending===blend&&m.transparent===clear
  // The vertex arrays of a geometry by program, as three.js made them, and what they were made of.
  const learn=(g,o)=>{
    const morph=g.morphAttributes,index=g.index
    if(morph&&(morph.position||morph.normal||morph.color))return
    if(!(index?index.isBufferAttribute:g.attributes.position)||index?.isGLBufferAttribute)return
    const a=index?.array,all=g.parcoArrays??=new Map()
    all.set(id,{vao:now,era,index,version:index?index.version:0,list:g.attributes,turn:g.attributes[TURN]|0,matrix:inst?o.instanceMatrix:null,tint:tint?o.instanceColor:null,own:g,
      type:a?a.BYTES_PER_ELEMENT===2?UNSIGNED_SHORT:a.BYTES_PER_ELEMENT===4?UNSIGNED_INT:UNSIGNED_BYTE:0,bytes:a?a.BYTES_PER_ELEMENT:0})
  }
  r.renderBufferDirect=(camera,scene,geometry,material,object,group)=>{
    if(live&&material===mat&&camera===cam&&material.version===version&&material.uniformsNeedUpdate!==true&&!wired&&object.isMesh===true&&object.isSkinnedMesh!==true&&object.isBatchedMesh!==true&&(object.isInstancedMesh===true)===inst&&object.receiveShadow===shaded){
      const a=geometry.parcoArrays?.get(id),index=geometry.index
      if(a!==undefined&&a.own===geometry&&a.era===era&&a.index===index&&a.list===geometry.attributes&&a.turn===(geometry.attributes[TURN]|0)&&(index===null||index.version===a.version)&&(!inst||object.instanceMatrix===a.matrix&&object.instanceColor===a.tint&&(a.tint!==null)===tint)&&
        same(material)&&r.getRenderTarget()===target&&object.matrixWorld.determinant()<0===front){
        // (the same sums as in WebGLRenderer.renderBufferDirect)
        const range=geometry.drawRange,position=geometry.attributes.position
        let from=range.start,to=range.start+range.count
        if(group!==null){from=Math.max(from,group.start);to=Math.min(to,group.start+group.count)}
        if(index!==null){from=Math.max(from,0);to=Math.min(to,index.count)}
        else if(position!==undefined&&position!==null){from=Math.max(from,0);to=Math.min(to,position.count)}
        const count=to-from,many=inst?object.count:geometry.isInstancedBufferGeometry===true?Math.min(geometry.instanceCount,geometry._maxInstanceCount!==undefined?geometry._maxInstanceCount:Infinity):-1
        if(count<=0||count===Infinity||many===0)return
        if(uView!==null)uView.setValue(gl,object.modelViewMatrix)
        if(uNormal!==null)uNormal.setValue(gl,object.normalMatrix)
        if(uModel!==null)uModel.setValue(gl,object.matrixWorld)
        if(a.vao!==now){now=a.vao;bind.call(gl,now)}
        if(index!==null){if(many<0)gl.drawElements(TRIANGLES,count,a.type,from*a.bytes);else gl.drawElementsInstanced(TRIANGLES,count,a.type,from*a.bytes,many)}
        else if(many<0)gl.drawArrays(TRIANGLES,from,count);else gl.drawArraysInstanced(TRIANGLES,from,count,many)
        r.info.update(count,TRIANGLES,many<0?1:many)
        seen.fast++
        return
      }
    }
    seen.slow++
    settle()
    const calls=r.info.render.calls
    direct.call(r,camera,scene,geometry,material,object,group)
    if(object.isMesh!==true||object.isSkinnedMesh===true||object.isBatchedMesh===true){live=false;return}
    note(material,camera,object)
    if(live&&!wired&&r.info.render.calls!==calls)learn(geometry,object) // (nothing drawn: no vertex array was bound for it)
  }
  // A pass begins and ends with nothing remembered; three.js starts afresh as well. After it the vertex array is the one three.js knows of:
  // others save and restore what they find (pressa.js).
  const render=r.render
  r.render=function(scene,camera){forget();render.call(r,scene,camera);forget();settle()}
  const reset=r.resetState
  r.resetState=function(){forget();reset.call(r);now=want=null}
  r.domElement.addEventListener?.('webglcontextrestored',()=>{forget();era++;now=want=null})
  r.parco={forget,get on(){return on},set on(v){on=!!v;forget()}}
}
parco.seen={fast:0,slow:0}
