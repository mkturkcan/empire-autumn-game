// Parco (thrifty): three.js asks the browser for less, and thinks less about it. In Chrome on a Mac every WebGL call is packed, sent to another process,
// checked there and turned into Metal; and for each of 500 draws a frame three.js went through some 60 questions about the material before it sent the
// three calls that differ. Nothing here changes a picture: the same draws in the same order with the same values.
//   parco(renderer)          once, right after the renderer is made
//   parco.seen               {fast,slow}: draws by the short and the long way since the start (tools)
//   renderer.parco.on        false: everything by the long way (to compare both in one page)
//   parco.eye                hears what three.js knows about a material that has just been drawn (its uniformsList: what the program really reads), while
//                            parco.look is on, and for every trial draw behind the loading screen (affina.js)
// ?parco=0 leaves three.js as it is.
//
// The short way: a draw with the same material, program and camera as the one before it needs its matrices, its vertex array and the draw call. Everything
// else three.js would find unchanged. A new material, a uniform marked as changed, another target, a geometry never drawn with this program: the long way.
import * as T from 'three'
import {larghezza} from './cantina.js'

const ask=typeof location==='undefined'?null:new URLSearchParams(location.search),off=ask?.get('parco')==='0'
const {TRIANGLES,UNSIGNED_BYTE,UNSIGNED_SHORT,UNSIGNED_INT}={TRIANGLES:4,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123,UNSIGNED_INT:5125}

// The list of attributes says when one of them was exchanged: then the vertex array is written anew (by three.js, the long way). On the list and not on
// the geometry, because two geometries may share one (scocca.js); a symbol, because three.js walks through the names.
const TURN=Symbol('turn')
// A picture that did not come was gone for good: the net changed for a moment (ERR_NETWORK_CHANGED), and the far wood was missing for the whole drive. three.js
// asks once. Here it asks again, seven times within two minutes, each time after a longer pause. A name that is not there stays away.
const first=T.ImageLoader.prototype.load
T.ImageLoader.prototype.load=function(url,ok,progress,fail){
  let k=0
  const again=async e=>{
    if(k>6||/^(blob|data):/.test(url)||await fetch((this.path??'')+url,{method:'HEAD'}).then(r=>r.status===404||r.status===410,()=>false))return fail?.(e)
    setTimeout(()=>first.call(this,url,ok,progress,again),700*2**k++)
  }
  return first.call(this,url,ok,progress,again)
}

let patched=false
function watch(){
  if(patched)return
  patched=true
  const P=T.BufferGeometry.prototype
  for(const k of ['setAttribute','deleteAttribute','setIndex','dispose']){const own=P[k];P[k]=function(...a){this.attributes[TURN]=(this.attributes[TURN]|0)+1;return own.apply(this,a)}}
}

// What stands still for good. three.js makes the matrix of every object anew in every picture out of its place, turn and size: of 370 things that it renewed
// on NY 218 (the houses have a way of their own, sipario.js) 280 were lakes, falls, forest and wooded banks, a millisecond a picture where the memory is cold.
// Whatever is hung in there later is renewed as usual. (What moves among them, boats and water, moves in the vertex program.)
export function fermo(...roots){for(const r of roots)if(r){r.updateWorldMatrix(true,false);r.updateMatrixWorld(true);r.traverse(o=>{o.matrixAutoUpdate=false})}}
export function parco(r){
  if(off||r.parco)return
  watch()
  const gl=r.getContext(),direct=r.renderBufferDirect,seen=parco.seen
  // After every link three.js asks for three reports, that of the program and those of its two shaders, and each answer waits until the graphics process
  // has done all that lies before it: at a start 570 questions between the pictures on their way to the card. Of a program that links nobody reads them.
  // So the first question about such a one is answered here; whoever asks again (tools) hears the driver, and so does everybody about one that failed.
  const report=gl.getProgramInfoLog,remark=gl.getShaderInfoLog,heard=new WeakSet(),fine=new WeakSet()
  gl.getProgramInfoLog=p=>{
    if(!heard.has(p)){heard.add(p);if(gl.getProgramParameter(p,gl.LINK_STATUS)){for(const s of gl.getAttachedShaders(p)??[])fine.add(s);return ''}}
    return report.call(gl,p)
  }
  gl.getShaderInfoLog=s=>fine.delete(s)?'':remark.call(gl,s)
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
  let uView=null,uNormal=null,uModel=null,uEye=null
  // Many sides in one pass (lati below): which of them; the camera whose direction the program has, when that is not cam, for which three.js has set it up.
  let sides=null,sees=null,eye=null
  const forget=()=>{live=false}
  const note=(m,c,o)=>{
    const p=r.properties.get(m).currentProgram
    if(!p){live=false;return}
    if(p!==prog){prog=p;id=p.id;const u=p.getUniforms().map;uView=u.modelViewMatrix??null;uNormal=u.normalMatrix??null;uModel=u.modelMatrix??null;uEye=u.viewMatrix??null}
    mat=m;version=m.version;cam=eye=c;target=r.getRenderTarget()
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
    const wide=index?larghezza(index):0,all=g.parcoArrays??=new Map()
    all.set(id,{vao:now,era,index,version:index?index.version:0,list:g.attributes,turn:g.attributes[TURN]|0,matrix:inst?o.instanceMatrix:null,tint:tint?o.instanceColor:null,own:g,
      type:wide===2?UNSIGNED_SHORT:wide===4?UNSIGNED_INT:wide?UNSIGNED_BYTE:0,bytes:wide})
  }
  const draw=(camera,scene,geometry,material,object,group)=>{
    if(live&&material===mat&&(camera===cam||sides!==null)&&material.version===version&&material.uniformsNeedUpdate!==true&&!wired&&object.isMesh===true&&object.isSkinnedMesh!==true&&object.isBatchedMesh!==true&&(object.isInstancedMesh===true)===inst&&object.receiveShadow===shaded){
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
        if(camera!==eye){eye=camera;if(uEye!==null)uEye.setValue(gl,camera.matrixWorldInverse)}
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
    if(parco.eye!==null&&(trial||parco.look))parco.eye(r.properties.get(material),trial)
    if(object.isMesh!==true||object.isSkinnedMesh===true||object.isBatchedMesh===true){live=false;return}
    note(material,camera,object)
    if(live&&!wired&&r.info.render.calls!==calls)learn(geometry,object) // (nothing drawn: no vertex array was bound for it)
  }
  // The sides of a cube look from one point through the same lens; only the direction differs. Drawn side by side three.js set up program, a hundred uniforms and
  // twenty textures again for every thing on every side. So each thing is drawn for all of its sides in a row: the first as usual, the others the short way.
  //   list   [{camera,view,bit}] the sides: the camera, its corner of the target, its bit in what sees(object) gives
  //   pass   draws the scene once, with a camera that has everything in view (it only picks and sorts)
  const none=T.Object3D.prototype.onBeforeRender,gone=T.Object3D.prototype.onAfterRender
  r.renderBufferDirect=(camera,scene,geometry,material,object,group)=>{
    if(sides===null){draw(camera,scene,geometry,material,object,group);return}
    const set=sees(object),before=object.onBeforeRender!==none,after=object.onAfterRender!==gone;let open=false
    for(let i=0;i<sides.length;i++){
      const q=sides[i];if(!(set&q.bit))continue
      if(open&&after)object.onAfterRender(r,scene,q.camera,geometry,material,group) // (that of the last side is asked by three.js itself)
      open=true
      if(before)object.onBeforeRender(r,scene,q.camera,geometry,material,group)
      object.modelViewMatrix.multiplyMatrices(q.camera.matrixWorldInverse,object.matrixWorld);object.normalMatrix.getNormalMatrix(object.modelViewMatrix)
      r.state.viewport(q.view);draw(q.camera,scene,geometry,material,object,group)
    }
    // (three.js believes that the program looks where it had it look: so it does again)
    if(live&&eye!==cam){eye=cam;if(uEye!==null)uEye.setValue(gl,cam.matrixWorldInverse)}
  }
  const lati=(list,which,pass)=>{sides=list;sees=which;try{pass()}finally{sides=sees=null}}
  // A pass begins and ends with nothing remembered; three.js starts afresh as well. After it the vertex array is the one three.js knows of:
  // others save and restore what they find (pressa.js).
  const render=r.render
  // (trial: guardia.js draws every program once on a picture of 4 x 4 points)
  let trial=false
  r.render=function(scene,camera){const was=trial,t=r.getRenderTarget();trial=t!==null&&t.width<5;forget();render.call(r,scene,camera);forget();settle();trial=was}
  const reset=r.resetState
  r.resetState=function(){forget();reset.call(r);now=want=null}
  r.domElement.addEventListener?.('webglcontextrestored',()=>{forget();era++;now=want=null})
  r.parco={forget,lati,get on(){return on},set on(v){on=!!v;forget()}}
}
parco.seen={fast:0,slow:0};parco.eye=null;parco.look=false;parco.off=off
