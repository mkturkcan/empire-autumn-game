import {BufferAttribute,BufferGeometry,DoubleSide,Matrix4,Vector3} from 'three'

// Only the rear chase cameras use the compact draw. The geometric proof
// in tools/coach-lod.mjs covers every eye inside this sloping prism.
export const chasePrism=Object.freeze({x:.58,k:.405,lo:-.59,hi:.35,near:4.91,far:10.11})

// BEGIN generated chase ranges
// Each pair gives triangles to keep, then triangles to skip.
const ranges=[
  {vertices:88810,triangles:116630,hash:3731625743,visible:102737,steps:[
    9148,4,1,1,174,4,1,1,26,12,1,1,16,1,1,4,1,1,166,4,20,32,1,1,12,1,1,2,1,1,4,1,2,1,
    154,2,16,46,1,1,8,1,1,2,1,1,4,1,1,2,140,2,8,2,12,56,1,1,6,1,1,2,1,1,4,2,140,2,
    6,2,10,64,1,1,4,1,1,2,4,1,2,1,144,2,8,34,2,1,1,32,6,1,2,1,4,2,136,2,14,32,14,1,
    1,24,1,1,6,2,4,2,136,2,4,2,8,24,28,1,1,20,1,1,4,1,5,1,151,20,36,1,1,20,160,20,42,1,
    1,16,1,1,5,1,151,17,48,16,152,2,4,1,1,16,1,1,38,24,12,2,130,1,1,2,4,1,5,1,1,24,1,1,
    14,40,146,1,2,1,5,1,2,1,1,78,12,2,134,1,1,2,4,1,5,1,1,74,16,2,132,3,13,1,1,70,17,1,
    134,1,4,1,12,1,1,66,16,4,134,1,1,4,14,1,1,60,20,4,136,4,18,1,1,54,22,2,138,1,1,2,1,1,
    18,1,1,48,24,2,1,1,140,1,1,2,22,1,1,40,28,4,1,1,138,4,26,1,1,32,32,4,138,1,1,4,1,1,
    28,1,1,22,36,4,64,16,62,1,1,4,34,1,1,8,44,2,146,1,1,2,88,2,148,2,1,1,84,4,148,4,84,4,
    148,4,1,1,82,4,148,6,1,1,76,6,150,1,1,6,76,4,154,1,1,4,1,1,74,4,156,6,72,2,160,1,1,4,
    7477,1,238,4,1,1,23,1,206,14,1,1,18,1,2,1,196,10,6,1,1,8,1,1,14,1,1,2,1,1,166,2,18,8,
    20,1,1,6,1,1,12,4,1,1,162,4,14,6,48,1,1,4,160,4,72,4,1,1,158,4,1,1,68,8,156,8,1,1,
    58,1,1,14,156,14,56,14,156,14,56,14,156,14,40,12,1,17,170,16,2,12,1,1,20,32,144,32,1,1,16,34,136,34,
    1,1,12,34,138,1,1,34,1,1,8,36,140,36,1,1,4,36,146,1,1,36,1,39,156,76,176,76,164,38,3596,1125,1,1,
    3,20,5,8,1,1,7,57,9,2,11,76,22,66,32,60,2,2,53,60,72,60,68,60,64,60,64,12,1,1,34,12,358,10,
    14,22,80,6,28,6,78,10,14,22,76,10,28,6,78,10,12,24,76,10,28,6,70,2,6,10,12,24,76,10,28,6,14,1,
    1,40,1,1,20,88,1,1,56,20,78,10,14,22,78,1,1,6,28,6,78,10,12,1,1,22,76,10,28,6,78,10,12,24,
    76,10,28,6,68,1,1,2,4,1,1,10,10,1,1,24,76,10,28,6,16,40,20,1,1,88,56,1,1,20,20,8,4,336,
    2,12,1,1,2,12,4,12,4,12,18,353,1,12,4,12,2,32,20,42,8,16,1,1,6,42,1,1,4638,2,1,1,34,2,
    1,1,10158,20,30,18,1,1,28,18,30,18,30,16,1,1,28,1,1,14,1,1,26,1,1,18,26,1,1,20,26,20,1,1,
    32,22,30,1,1,16,30,18,30,18,28,1,1,18,28,18,1,1,28,18,32,18,28,1,1,18,250,40,4,4,2,20,100,370,
    1,3,451,1,4,30,5,1,490,112,1,1,2,4,1,1,38,4,1,1,26,30,28,2,4,46,28,2,4,46,28,2,4,72,
    2,1,2,1,18,2,1,1,2,2,8,398,2,1,1,18,4,8,4,6,8,4,6,1,1,4,8,2,1,1,50,4,8,4,
    8,4,8,4,8,4,8,4,12,6,8,4,8,4,8,4,8,4,2,56,1,1,4,2,16,4,1,1,10,12,1,1,4,2,
    6,1,1,20,1,1,28,18,30,18,30,18,30,16,32,14,30,18,28,20,26,20,32,1,1,22,30,1,1,16,30,18,30,18,
    30,18,28,18,30,18,32,18,30,18,250,43,7,20,100,370,3,3,445,1,8,32,7,1,486,112,4,4,40,4,28,30,28,2,
    4,46,28,2,4,46,28,2,4,72,24,2,4,2,8,396,6,18,4,8,4,6,8,4,8,4,1,1,18,1,41,4,8,4,
    8,4,8,4,8,4,8,4,12,6,1,1,6,4,8,4,8,4,8,4,2,56,4,1,1,2,16,4,12,12,6,2,5326,2800,
    1,1,14,1,1,2,16,2,16,26,24,40,22,42,22,42,22,256,6,4,8,4,8,4,8,4,8,4,8,4,4,4,78,154,
    20,1,24,1,20,2,20,2,42,72,18,2,16,2,16,26,22,1,1,40,22,42,22,42,22,256,4,1,1,4,8,4,8,4,
    8,4,8,4,8,4,4,4,78,154,1,1,64,2,20,2,50,1,1,64,16,1,1,68,10,1,1,76,6,80,4,80,4,80,
    2,1,1,80,4,80,1,1,2,80,26827,1,17288,134,1,1,20,42,1,1,20,16,
  ]},
  {vertices:100465,triangles:125480,hash:3366601810,visible:111754,steps:[
    10000,32,130,1,3,1,1,62,138,1,1,58,17,1,124,1,1,54,18,2,108,2,16,1,1,50,130,1,2,1,16,1,1,46,
    20,4,108,4,18,1,1,40,24,2,110,1,1,2,22,1,1,32,28,2,112,2,26,1,1,24,33,1,112,1,31,1,1,12,
    41,1,112,1,2,1,36,1,1,2,40,2,114,1,1,2,80,2,116,2,198,1,2,1,76,2,120,2,76,2,120,2,1,1,
    72,2,122,1,1,2,198,1,2,1,198,1,8817,32,108,32,20,34,1,1,98,34,20,36,1,1,90,36,1,1,16,40,1,1,
    90,40,1,1,12,44,1,1,86,44,1,1,8,50,1,1,78,50,8,54,1,1,78,54,1,1,4,60,1,1,84,60,4,64,
    1,1,66,64,4,68,1,1,58,68,1,1,2496,1476,1,1,14,76,1,1,38,60,1,1,46,28,100,20,224,20,224,20,224,20,
    142,1,1,34,1,1,20,68,1,1,52,46,100,20,224,20,224,20,222,1,1,20,144,34,20,1,1,68,52,1,1,46,32,400,
    32,400,20,116,4493,1,44,2,48,2,44,1,8185,18,32,16,32,16,32,14,1,1,32,14,34,12,1,1,32,1,1,12,32,1,
    1,12,1,1,32,14,36,18,32,18,30,18,30,16,1,1,30,16,32,16,30,1,1,16,32,16,32,16,228,50,1096,16,1,1,
    14,6,1,1,24,4,1,1,36,2,1,1,70,10,1,1,4,8,1,1,6,6,1,1,8,4,1,1,10,2,1,1,13,1,
    14,1,2,1,13,1,12,1,11,1,1,4,6,1,1,4,1,1,13,1,20,12,1,1,16,4,28,2,4,24,18,4,28,4,
    2,24,18,4,28,4,2,20,2,6,2,6,3,5,2,1,1,2,1,1,2,2,1,1,2,1,2,2,1,2,2,1,2,1,
    2,2,1,1,5,1,22,36,2,1,1,6,8,4,38,13,1,8,8,2,16,2,36,1,1,8,4,4,4,2,10,4,26,2,
    28,4,8,4,6,2,4,6,8,2,40,12,4,6,8,2,70,2,64,4,44,2,10,4,8,4,6,28,10,4,6,2,2,1,
    1,2,2,1,1,4,2,32,4,6,10,1,9,4,8,2,20,1,1,6,4,6,8,2,16,20,1,1,16,1,2,1,54,4,
    1,1,2,2,12,6,1,1,89,1,20,1,1,18,30,1,1,16,32,16,32,14,34,14,34,12,36,12,34,12,34,14,34,1,
    1,18,1,1,28,1,1,18,30,18,30,16,32,16,32,16,32,16,32,16,32,16,228,50,1096,16,16,6,26,4,36,1,1,2,
    72,10,6,8,8,6,10,4,12,2,46,2,26,4,8,4,12,1,23,12,18,4,28,2,1,2,1,24,18,4,28,4,2,24,
    18,4,28,4,2,21,1,6,2,6,4,4,4,2,4,2,10,2,8,2,30,36,4,6,1,1,6,4,38,12,2,8,1,1,
    6,2,16,2,35,1,2,8,4,4,4,2,10,4,13,1,12,2,28,4,8,4,6,2,4,6,8,2,40,12,4,6,8,2,
    70,2,52,1,11,4,44,2,10,4,8,4,1,1,4,28,10,4,6,2,1,1,2,2,1,1,2,4,1,34,3,6,1,1,
    18,4,8,2,17,1,4,6,4,6,8,2,10,1,5,20,58,1,17,4,4,2,12,6,64,1,365,1,4491,5774,18,74,36,74,
    28,1,1,86,18,1,1,94,14,98,14,94,1,1,12,1,1,94,10,106,8,1,1,94,14,9,1,32,2,2,1,367,6,9,
    1,32,2,2,1,87,1048,1,5996,1,49458,4,1,1,136,8,1,1,132,12,1,1,130,14,1,1,126,16,128,1,1,10,2082,4,
    1,1,136,8,1,1,134,10,1,1,130,14,1,1,126,16,128,1,1,10,260,304,
  ]},
  {vertices:80713,triangles:122644,hash:850691723,visible:85859,steps:[
    7568,49,79,6,1,1,72,48,74,34,1,1,50,48,52,58,1,1,4,2,44,45,43,2,6,62,1,1,2,1,2,1,1,1,
    44,36,2,1,44,1,6,66,1,1,2,4,44,36,44,2,6,70,1,5,1,1,42,36,44,4,2,75,1,4,42,36,42,4,
    2,76,1,5,42,36,42,4,2,82,42,36,42,88,42,36,42,88,42,36,42,88,42,36,42,88,1,1,46,24,48,92,28,56,
    1,1,24,1,1,94,1,1,28,56,28,1,1,92,28,60,24,1,1,92,1,3,26,60,26,3,1,88,28,64,24,1,1,1,
    1,86,3,1,26,64,28,90,28,60,28,90,28,64,26,1,1,86,30,64,28,1,1,84,30,64,30,82,32,64,30,80,2,2,
    30,64,30,3,1,74,4,2,30,64,30,2,2,1,1,74,1,1,32,64,30,1,2,77,34,64,32,1,1,74,36,64,31,1,
    2,1,1,70,38,64,30,1,5,1,1,66,40,64,38,1,1,58,46,64,31,1,12,1,1,46,52,1,1,60,32,1,19,1,
    1,36,58,60,56,1,1,24,66,60,64,1,1,8,74,60,148,60,148,60,148,60,148,60,148,60,148,60,148,60,148,60,148,60,
    148,60,148,60,148,60,150,56,152,56,152,56,152,56,152,56,152,56,152,56,152,56,152,1,1,52,156,52,156,52,156,52,156,52,
    156,52,156,52,156,52,156,1,1,48,123,1,36,48,122,2,36,48,122,1,37,48,125,1,34,48,35,1,88,2,34,48,34,2,
    88,2,34,48,34,2,88,2,34,48,34,2,88,2,34,48,34,2,45,1,42,2,34,48,34,2,44,6,1,1,36,2,34,48,
    34,2,1,1,3,1,32,52,34,48,34,92,1,1,32,48,34,94,1,1,30,48,32,98,30,48,30,100,1,1,28,48,1,1,
    28,102,26,52,26,108,1,1,20,52,22,114,1,1,18,52,20,120,16,52,1,1,14,124,1,1,12,56,14,62,2704,2410,1,65,
    2,34,1,1,6,56,8,28,1,1,1,1,8,56,12,12,14,2,58,70,76,24,12,4,54,74,76,24,12,4,1,1,50,76,
    56,8,12,24,12,6,1,1,46,78,1,1,52,16,1,1,4,24,4,1,1,238,12,1,1,2,56,1,1,70,76,24,12,4,
    52,1,1,74,76,24,12,4,50,1,1,76,54,1,1,8,12,24,12,6,46,1,1,78,54,16,4,1,1,24,6,238,16,416,
    16,416,18,120,3201,1,4,4,1,13,2,4,63,37,2,2,54,44,52,44,51,45,50,48,48,46,50,48,48,48,45,1,2,48,
    44,2,1,49,2,2,1,1,36,52,2,6,36,60,36,60,36,1,1,56,38,60,2000,4,1,13,2,4,13,1,2,2,1,25,
    2,2,7,41,2,130,2,352,324,1,5,30,1,10,1,1,2,465,4,8,4,7,1,24,5,7,7,2,81,92,10,954,3236,44,
    1,1,2,42,1,1,4,42,6,42,6,40,1,1,6,38,1,1,8,44,4,44,4,92,1,1,2,44,1,1,2,44,4,44,
    4,44,4,42,1,1,4,42,6,44,4,44,214,800,4,2,117,3,430,1058,4,42,6,42,6,42,6,40,8,38,1,1,8,44,
    4,44,4,92,1,1,2,44,4,44,4,44,4,44,4,42,6,42,1,1,4,44,4,44,214,800,2,2,117,3,432,1014,5616,46,
    1,11,1,2,1,8,4,52,8,1,23,34,6,1,2,1,22,30,1,1,6,1,2,1,24,30,2,1,1,4,1,1,8,1,
    17,28,1,2,1,6,8,1,1,2,16,30,4,1,1,4,26,4,10,40,6,40,6,40,6,40,4,1,1,40,6,40,286,3,
    5,6,4,110,3,3,324,108,413,3,1476,198,244,34,2,10,2,10,4,8,4,52,32,34,32,30,36,30,4,4,28,28,4,6,
    10,2,16,30,6,4,26,4,10,40,6,40,6,40,6,40,6,40,6,40,282,1,9,5,3,114,3,3,324,108,413,3,1476,198,
    816,816,19054,1,1,10,12,1,53,1,1,1,13,1,1,10,1292,128,10628,2,26,8,1,1,3206,2,68,4,10,4,188,1,5,304,
    416,2,1,1,24,8,3208,2,1,1,66,4,10,4,188,1,7,302,416,4855,1,1,1,140,2,2,6,78,1,1,4,80,1,1,
    1,1317,4,144,1,1,1,1,2,78,6,80,4,4992,
  ]},
]
// END generated chase ranges

// Updating a Blender model without rebuilding its proof must fall back
// to full detail. Include both the actual positions and the index order.
export function coachHash(body){
  const p=body.attributes.position.array
  const words=new Uint32Array(p.buffer,p.byteOffset,p.length)
  let hash=2166136261
  for(let i=0;i<words.length;i++)hash=Math.imul(hash^words[i],16777619)
  const index=body.index.array
  for(let i=0;i<index.length;i++)hash=Math.imul(hash^index[i],16777619)
  return hash>>>0
}

const cache=new WeakMap(),views=new WeakMap()
const local=new Matrix4(),eye=new Vector3()

function subset(body,rule){
  // Copy exact source triangle runs in their original order. Vertex IDs
  // still address the paint, moving wing, seals and linkages as authored.
  const src=body.index.array,dst=new Uint32Array(3*rule.visible)
  let from=0,to=0
  for(let i=0;i<rule.steps.length;i+=2){
    const end=from+3*rule.steps[i]
    dst.set(src.subarray(from,end),to)
    to+=end-from
    from=end+3*rule.steps[i+1]
  }
  dst.set(src.subarray(from),to)
  return dst
}

function bind(owner,indices){
  const g=new BufferGeometry()
  // Share the live attribute dictionary as well as its buffers. Damage
  // can add glass or trim attributes on first contact and remove them
  // again on repair. Only the primitive index list differs here.
  g.attributes=owner.attributes
  // Cached and damage-aware shells share the same index array. Distinct
  // BufferAttributes give each owner its own GPU disposal lifetime.
  g.setIndex(new BufferAttribute(indices,1))
  g.boundingSphere=owner.boundingSphere
  g.boundingBox=owner.boundingBox
  function release(){
    owner.removeEventListener('dispose',release)
    cache.delete(owner)
    g.dispose()
  }
  owner.addEventListener('dispose',release)
  return g
}

function geometry(data,owner,indices){
  const rule=ranges[data.id],index=owner.index,position=owner.attributes.position
  if(!rule||position.count!==rule.vertices||index?.count!==3*rule.triangles)return
  let state=cache.get(owner)
  if(!state){
    state={compact:null,valid:false}
    cache.set(owner,state)
  }
  // A repaired clone receives fresh attribute revisions. Check it once
  // before allowing the short draw again, never in the steady-state loop.
  if(state.position!==position||state.index!==index||state.pv!==position.version||
     state.iv!==index.version||state.rule!==rule){
    state.valid=coachHash(owner)===rule.hash
    state.position=position;state.index=index
    state.pv=position.version;state.iv=index.version;state.rule=rule
    if(state.valid&&!state.compact)state.compact=bind(owner,indices??subset(owner,rule))
  }
  if(state.valid&&state.compact.attributes===owner.attributes)return state.compact
}

// Optional load-time preparation. Only the original STR1 owner pays
// for building the typed index array, even across vehicle changes.
export function prepareCoachView(data){
  if(data.lite||!data.body?.index)return
  return geometry(data,data.body)
}

function inChaseVolume(shell,camera){
  if(!camera?.isPerspectiveCamera||!shell.matrixWorld)return false
  const c=camera.matrixWorld.elements,s=shell.matrixWorld.elements
  // Protect against clipping a sheet ahead of the skipped detail. The
  // entire undeformed shell fits within 3.1 m of the origin.
  const dist=(c[12]-s[12])*c[8]+(c[13]-s[13])*c[9]+(c[14]-s[14])*c[10]
  if(dist<=camera.near+3.1)return false
  local.copy(shell.matrixWorld).invert()
  eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(local)
  const e=chasePrism,v=eye.y-e.k*eye.z
  return Math.abs(eye.x)<=e.x&&eye.z>=e.near&&eye.z<=e.far&&v>=e.lo&&v<=e.hi
}

// Bracket just the main render with this function and its returned
// restore callback. In particular, damage always receives the full shell.
export function beginCoachView(car,camera,eligible,panel){
  if(!eligible||!car?.visible||car.data.lite)return
  const {data,shell}=car,{material,geometry:owner}=shell
  const clone=owner!==data.body
  if(clone){
    if(panel?.car!==car||panel.damaged!==false||panel.disposed||
       panel.pristine!==data.body||panel.geometry!==owner||panel.material!==material&&panel.original!==material)return
  }else if(material!==car.material&&!(panel?.car===car&&panel.damaged===false&&!panel.disposed&&panel.material===material))return // (after a repair the car wears the sheet it came with, damage.js)
  if(!shell.visible||material.side!==DoubleSide||material.transparent||material.clippingPlanes||
     !material.depthTest||!material.depthWrite||material.alphaTest>0||material.wireframe||
     !owner.index||owner.drawRange.start||owner.drawRange.count<owner.index.count||
     !inChaseVolume(shell,camera))return
  const source=prepareCoachView(data)
  if(!source)return
  const compact=clone?geometry(data,owner,source.index.array):source
  if(!compact)return
  let view=views.get(car)
  if(view?.compact!==compact){
    view={compact,restore(){
      if(shell.geometry===compact)shell.geometry=owner
    }}
    views.set(car,view)
  }
  shell.geometry=compact
  return view.restore
}
