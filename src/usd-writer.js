// Minimal USDA (text USD) writer for the Isaac Sim export. Pure JS: used in
// the page by src/export.js and in Node by tools/export-usd.mjs (vehicles).
// Coordinates handed to it are already Z-up metres.

const f3=v=>Number.isFinite(v)?(Math.abs(v)<5e-5?0:+v.toFixed(4)):0
const tuple=(a,i,n)=>{let s='(';for(let j=0;j<n;j++)s+=(j?', ':'')+f3(a[i+j]);return s+')'}
// Long arrays without blanks, rounded to 1/k: the text of a road is mostly
// these. Rounding by hand is several times faster than toFixed.
export function arr(a,n,k=1e4){
  const m=a.length/n|0,out=new Array(m),r=v=>{v=Math.round(v*k)/k;return v-v===0?v||0:0}
  if(n===3)for(let i=0,o=0;i<m;i++,o+=3)out[i]='('+r(a[o])+','+r(a[o+1])+','+r(a[o+2])+')'
  else if(n===2)for(let i=0,o=0;i<m;i++,o+=2)out[i]='('+r(a[o])+','+r(a[o+1])+')'
  else for(let i=0;i<m;i++){let t='('+r(a[i*n]);for(let j=1;j<n;j++)t+=','+r(a[i*n+j]);out[i]=t+')'}
  return '['+out.join(',')+']'
}
export const ints=a=>'['+Array.prototype.join.call(a,',')+']'
const threes=n=>'['+(n?'3'+',3'.repeat(n-1):'')+']'
export const ident=s=>{
  let t=String(s).normalize('NFKD').replace(/[^A-Za-z0-9_]+/g,'_').replace(/^_+|_+$/g,'')
  if(!t||/^[0-9]/.test(t))t='_'+t
  return t
}
export function header({defaultPrim,doc='',upAxis='Z',extra=''}){
  return `#usda 1.0
(
    defaultPrim = "${defaultPrim}"
    doc = """${doc.replace(/"/g,"'")}"""
    metersPerUnit = 1
    upAxis = "${upAxis}"${extra}
)

`
}
const pad=n=>'    '.repeat(n)

// Semantic class label (Replicator / Isaac synthetic data) and collision.
function schemas(o){
  const list=[]
  if(o.semantic)list.push('"SemanticsAPI:Semantics"')
  if(o.collision)list.push('"PhysicsCollisionAPI"','"PhysicsMeshCollisionAPI"')
  if(o.materialBound)list.push('"MaterialBindingAPI"')
  return list.length?` (\n${pad(o.depth)}    prepend apiSchemas = [${list.join(', ')}]\n${pad(o.depth)})`:''
}
function extras(o,d){
  let s=''
  if(o.semantic)s+=`${pad(d)}string semantic:Semantics:params:semanticType = "class"\n${pad(d)}string semantic:Semantics:params:semanticData = "${o.semantic}"\n`
  if(o.collision)s+=`${pad(d)}bool physics:collisionEnabled = 1\n${pad(d)}uniform token physics:approximation = "none"\n`
  if(o.material)s+=`${pad(d)}rel material:binding = <${o.material}>\n`
  return s
}

// mesh: points (xyz), indices (triangles), optional normals (per vertex),
// st (uv per vertex), colors (rgb per vertex), subsets [{name,faces,material}].
export function mesh(name,m,depth=1){
  const o={...m,depth,materialBound:!!(m.material||m.subsets?.length)}
  const tris=m.indices.length/3
  let ext=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
  for(let i=0;i<m.points.length;i+=3)for(let j=0;j<3;j++){
    const v=m.points[i+j];if(v<ext[j])ext[j]=v;if(v>ext[j+3])ext[j+3]=v
  }
  if(!m.points.length)ext=[0,0,0,0,0,0]
  const d=depth+1
  let s=`${pad(depth)}def Mesh "${ident(name)}"${schemas(o)}\n${pad(depth)}{\n`
  s+=`${pad(d)}uniform bool doubleSided = ${m.doubleSided===false?0:1}\n`
  s+=`${pad(d)}float3[] extent = [${tuple(ext,0,3)}, ${tuple(ext,3,3)}]\n`
  s+=`${pad(d)}int[] faceVertexCounts = ${threes(tris)}\n`
  s+=`${pad(d)}int[] faceVertexIndices = ${ints(m.indices)}\n`
  s+=`${pad(d)}point3f[] points = ${arr(m.points,3)}\n`
  if(m.normals)s+=`${pad(d)}normal3f[] normals = ${arr(m.normals,3)} (\n${pad(d)}    interpolation = "vertex"\n${pad(d)})\n`
  if(m.st)s+=`${pad(d)}texCoord2f[] primvars:st = ${arr(m.st,2)} (\n${pad(d)}    interpolation = "vertex"\n${pad(d)})\n`
  if(m.colors)s+=`${pad(d)}color3f[] primvars:displayColor = ${arr(m.colors,3)} (\n${pad(d)}    interpolation = "${m.colors.length===3?'constant':'vertex'}"\n${pad(d)})\n`
  s+=`${pad(d)}uniform token subdivisionScheme = "none"\n`
  s+=extras(o,d)
  for(const g of m.subsets||[]){
    s+=`\n${pad(d)}def GeomSubset "${ident(g.name)}" (\n${pad(d)}    prepend apiSchemas = ["MaterialBindingAPI"]\n${pad(d)})\n${pad(d)}{\n`
    s+=`${pad(d+1)}uniform token elementType = "face"\n${pad(d+1)}uniform token familyName = "materialBind"\n`
    s+=`${pad(d+1)}int[] indices = ${ints(g.faces)}\n${pad(d+1)}rel material:binding = <${g.material}>\n${pad(d)}}\n`
  }
  return s+`${pad(depth)}}\n`
}

// UsdPreviewSurface. diffuse: [r,g,b] constant, 'displayColor' (primvar), or
// {file} texture (alpha used for opacity when cutout is set).
export function material(path,name,{diffuse=[.5,.5,.5],roughness=.7,metallic=0,opacity=1,cutout=0,emissive=null,normal=null,clearcoat=0,roughnessMap=null},depth=1){
  const id=ident(name),base=`${path}/${id}`,d=depth+1
  let s=`${pad(depth)}def Material "${id}"\n${pad(depth)}{\n`
  s+=`${pad(d)}token outputs:surface.connect = <${base}/Surface.outputs:surface>\n`
  s+=`${pad(d)}def Shader "Surface"\n${pad(d)}{\n`
  const e=d+1
  s+=`${pad(e)}uniform token info:id = "UsdPreviewSurface"\n`
  if(Array.isArray(diffuse))s+=`${pad(e)}color3f inputs:diffuseColor = (${diffuse.map(f3).join(', ')})\n`
  else if(diffuse==='displayColor')s+=`${pad(e)}color3f inputs:diffuseColor.connect = <${base}/Tint.outputs:result>\n`
  else s+=`${pad(e)}color3f inputs:diffuseColor.connect = <${base}/Albedo.outputs:rgb>\n`
  s+=roughnessMap?`${pad(e)}float inputs:roughness.connect = <${base}/Rough.outputs:r>\n`:`${pad(e)}float inputs:roughness = ${f3(roughness)}\n`
  s+=`${pad(e)}float inputs:metallic = ${f3(metallic)}\n`
  if(clearcoat)s+=`${pad(e)}float inputs:clearcoat = ${f3(clearcoat)}\n`
  if(emissive)s+=`${pad(e)}color3f inputs:emissiveColor = (${emissive.map(f3).join(', ')})\n`
  if(cutout&&diffuse.file){
    s+=`${pad(e)}float inputs:opacity.connect = <${base}/Albedo.outputs:a>\n${pad(e)}float inputs:opacityThreshold = ${f3(cutout)}\n`
  }else if(opacity<1)s+=`${pad(e)}float inputs:opacity = ${f3(opacity)}\n`
  if(normal)s+=`${pad(e)}normal3f inputs:normal.connect = <${base}/Normal.outputs:rgb>\n`
  s+=`${pad(e)}token outputs:surface\n${pad(d)}}\n`
  const reader=`${pad(d)}def Shader "UV"\n${pad(d)}{\n${pad(e)}uniform token info:id = "UsdPrimvarReader_float2"\n${pad(e)}string inputs:varname = "st"\n${pad(e)}float2 outputs:result\n${pad(d)}}\n`
  const texture=(n,file,raw)=>`${pad(d)}def Shader "${n}"\n${pad(d)}{\n${pad(e)}uniform token info:id = "UsdUVTexture"\n${pad(e)}asset inputs:file = @${file}@\n`+
    `${pad(e)}float2 inputs:st.connect = <${base}/UV.outputs:result>\n${pad(e)}token inputs:wrapS = "repeat"\n${pad(e)}token inputs:wrapT = "repeat"\n`+
    (raw==='normal'||raw===true?`${pad(e)}token inputs:sourceColorSpace = "raw"\n${pad(e)}float4 inputs:scale = (2, 2, 2, 1)\n${pad(e)}float4 inputs:bias = (-1, -1, -1, 0)\n`:
     raw==='data'?`${pad(e)}token inputs:sourceColorSpace = "raw"\n${pad(e)}float4 inputs:scale = (${f3(roughnessMap?.scale??1)}, 1, 1, 1)\n`:`${pad(e)}token inputs:sourceColorSpace = "sRGB"\n`)+
    `${pad(e)}float3 outputs:rgb\n${pad(e)}float outputs:a\n${pad(e)}float outputs:r\n${pad(d)}}\n`
  if(diffuse.file||normal||roughnessMap){
    s+=reader
    if(diffuse.file)s+=texture('Albedo',diffuse.file,false)
    if(normal)s+=texture('Normal',normal,'normal')
    if(roughnessMap)s+=texture('Rough',roughnessMap.file,'data')
  }
  if(diffuse==='displayColor')s+=`${pad(d)}def Shader "Tint"\n${pad(d)}{\n${pad(e)}uniform token info:id = "UsdPrimvarReader_float3"\n${pad(e)}string inputs:varname = "displayColor"\n${pad(e)}float3 outputs:result\n${pad(d)}}\n`
  return s+`${pad(depth)}}\n`
}

// Per-instance transforms: positions xyz, orientations as quaternions
// (w,x,y,z), scales xyz, colors rgb. Prototypes is USDA text of the
// prototype prims placed under <name>/Prototypes.
export function instancer(name,{prototypes,protoNames,protoIndices,positions,orientations,scales,colors,semantic},depth=1){
  const d=depth+1
  let s=`${pad(depth)}def PointInstancer "${ident(name)}"${semantic?` (\n${pad(depth)}    prepend apiSchemas = ["SemanticsAPI:Semantics"]\n${pad(depth)})`:''}\n${pad(depth)}{\n`
  s+=`${pad(d)}rel prototypes = [${protoNames.map(n=>`<Prototypes/${ident(n)}>`).join(', ')}]\n`
  s+=`${pad(d)}int[] protoIndices = ${ints(protoIndices)}\n`
  s+=`${pad(d)}point3f[] positions = ${arr(positions,3)}\n`
  const q=[];for(let i=0;i<orientations.length;i+=4)q.push(`(${[0,1,2,3].map(j=>f3(orientations[i+j])).join(', ')})`)
  s+=`${pad(d)}quath[] orientations = [${q.join(', ')}]\n`
  s+=`${pad(d)}float3[] scales = ${arr(scales,3)}\n`
  if(colors)s+=`${pad(d)}color3f[] primvars:displayColor = ${arr(colors,3)} (\n${pad(d)}    interpolation = "vertex"\n${pad(d)})\n`
  if(semantic)s+=`${pad(d)}string semantic:Semantics:params:semanticType = "class"\n${pad(d)}string semantic:Semantics:params:semanticData = "${semantic}"\n`
  s+=`\n${pad(d)}def Scope "Prototypes"\n${pad(d)}{\n${prototypes}${pad(d)}}\n`
  return s+`${pad(depth)}}\n`
}

export function xform(name,body,depth=1,{translate,rotateXYZ,scale,kind,references,payload,instanceable}={}){
  const d=depth+1
  const meta=[]
  if(kind)meta.push(`kind = "${kind}"`)
  if(instanceable)meta.push('instanceable = true')
  if(references)meta.push(`prepend references = ${references}`)
  if(payload)meta.push(`prepend payload = ${payload}`)
  let s=`${pad(depth)}def Xform "${ident(name)}"${meta.length?` (\n${meta.map(m=>pad(d)+m).join('\n')}\n${pad(depth)})`:''}\n${pad(depth)}{\n`
  const ops=[]
  if(translate){s+=`${pad(d)}double3 xformOp:translate = (${translate.map(f3).join(', ')})\n`;ops.push('"xformOp:translate"')}
  if(rotateXYZ){s+=`${pad(d)}float3 xformOp:rotateXYZ = (${rotateXYZ.map(f3).join(', ')})\n`;ops.push('"xformOp:rotateXYZ"')}
  if(scale){s+=`${pad(d)}float3 xformOp:scale = (${scale.map(f3).join(', ')})\n`;ops.push('"xformOp:scale"')}
  if(ops.length)s+=`${pad(d)}uniform token[] xformOpOrder = [${ops.join(', ')}]\n`
  return s+body+`${pad(depth)}}\n`
}
export const scope=(name,body,depth=1)=>`${'    '.repeat(depth)}def Scope "${ident(name)}"\n${'    '.repeat(depth)}{\n${body}${'    '.repeat(depth)}}\n`

// Game space is Y-up (x right, y up, z toward the viewer). USD here is
// Z-up: (x, y, z) -> (x, -z, y), a proper rotation of +90 degrees about X.
export function toZup(src,out=new Float32Array(src.length),origin=[0,0,0]){
  for(let i=0;i<src.length;i+=3){
    const x=src[i]-origin[0],y=src[i+1]-origin[1],z=src[i+2]-origin[2]
    out[i]=x;out[i+1]=-z;out[i+2]=y
  }
  return out
}

// ------------------------------------------------- real-route export (v2)
// Semantic labels in both Isaac schemas: the legacy SemanticsAPI instances
// (semantic:<name>:params:semanticType/Data, read by Replicator) and the
// Isaac 4.5+ UsdSemantics LabelsAPI (semantics:labels:<taxonomy>).
// sem: [[type, data], ...] e.g. [['class','vegetation.tree'],['species','red_oak']]
export function semSchemas(sem){
  if(!sem?.length)return []
  const list=sem.map((_,i)=>`"SemanticsAPI:${i?'Semantics_'+i:'Semantics'}"`)
  for(const t of new Set(sem.map(s=>s[0])))list.push(`"SemanticsLabelsAPI:${t}"`)
  return list
}
export function semAttrs(sem,d){
  if(!sem?.length)return ''
  let s=''
  sem.forEach(([type,data],i)=>{const n=i?'Semantics_'+i:'Semantics';s+=`${pad(d)}string semantic:${n}:params:semanticType = "${type}"\n${pad(d)}string semantic:${n}:params:semanticData = "${data}"\n`})
  const by=new Map();for(const [t,v] of sem){if(!by.has(t))by.set(t,[]);by.get(t).push(v)}
  for(const [t,v] of by)s+=`${pad(d)}token[] semantics:labels:${t} = [${v.map(x=>`"${x}"`).join(', ')}]\n`
  return s
}
const q=s=>String(s).replace(/\\/g,'/').replace(/"/g,"'")
export function customData(o,d){
  const e=Object.entries(o||{}).filter(([,v])=>v!=null)
  if(!e.length)return ''
  const val=v=>typeof v==='number'?(Number.isInteger(v)?`int`:`double`):typeof v==='boolean'?'bool':Array.isArray(v)?(v.length===3?'double3':v.length===2?'double2':'double[]'):'string'
  const lit=v=>typeof v==='number'?(Number.isInteger(v)?v:+v.toFixed(6)):typeof v==='boolean'?(v?1:0):Array.isArray(v)?(v.length<=3?'('+v.map(x=>+(+x).toFixed(6)).join(', ')+')':'['+v.map(x=>+(+x).toFixed(6)).join(', ')+']'):`"${q(v)}"`
  return `${pad(d)}customData = {\n${e.map(([k,v])=>`${pad(d+1)}${val(v)} ${k} = ${lit(v)}`).join('\n')}\n${pad(d)}}\n`
}
// Mesh v2. m: points, indices (triangles), normals (vertex), st (vertex) or
// stFV (faceVarying, one uv per index), colors (vertex|constant), sem,
// collision ('none' | 'convexHull' | ...), physMaterial (path), material,
// subsets [{name,faces,material}], visibility, purpose, doubleSided, data
// (customData), attrs (raw lines), kind; kp, kn, kt, kc: steps per unit the
// points, normals, uvs and colours are rounded to (points .1 mm by default).
export function mesh2(name,m,depth=1){
  const apis=[...semSchemas(m.sem)]
  if(m.collision)apis.push('"PhysicsCollisionAPI"','"PhysicsMeshCollisionAPI"')
  if(m.material||m.physMaterial||m.subsets?.length)apis.push('"MaterialBindingAPI"')
  const d=depth+1
  let ext=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]
  for(let i=0;i<m.points.length;i+=3)for(let j=0;j<3;j++){const v=m.points[i+j];if(v<ext[j])ext[j]=v;if(v>ext[j+3])ext[j+3]=v}
  if(!m.points.length)ext=[0,0,0,0,0,0]
  if(m.kp)ext=ext.map((v,j)=>(j<3?Math.floor(v*m.kp):Math.ceil(v*m.kp))/m.kp)   // of the rounded points
  let s=`${pad(depth)}def Mesh "${ident(name)}"${apis.length?` (\n${pad(depth)}    prepend apiSchemas = [${apis.join(', ')}]\n${m.data?customData(m.data,depth+1):''}${pad(depth)})`:m.data?` (\n${customData(m.data,depth+1)}${pad(depth)})`:''}\n${pad(depth)}{\n`
  s+=`${pad(d)}uniform bool doubleSided = ${m.doubleSided?1:0}\n`
  s+=`${pad(d)}float3[] extent = [${tuple(ext,0,3)}, ${tuple(ext,3,3)}]\n`
  s+=`${pad(d)}int[] faceVertexCounts = ${threes(m.indices.length/3)}\n`
  s+=`${pad(d)}int[] faceVertexIndices = ${ints(m.indices)}\n`
  s+=`${pad(d)}point3f[] points = ${arr(m.points,3,m.kp)}\n`
  if(m.normals)s+=`${pad(d)}normal3f[] normals = ${arr(m.normals,3,m.kn??1e3)} (\n${pad(d)}    interpolation = "vertex"\n${pad(d)})\n`
  if(m.st)s+=`${pad(d)}texCoord2f[] primvars:st = ${arr(m.st,2,m.kt)} (\n${pad(d)}    interpolation = "vertex"\n${pad(d)})\n`
  if(m.stFV)s+=`${pad(d)}texCoord2f[] primvars:st = ${arr(m.stFV,2,m.kt??1e3)} (\n${pad(d)}    interpolation = "faceVarying"\n${pad(d)})\n`
  if(m.colors)s+=`${pad(d)}color3f[] primvars:displayColor = ${arr(m.colors,3,m.kc??1e3)} (\n${pad(d)}    interpolation = "${m.colors.length===3?'constant':'vertex'}"\n${pad(d)})\n`
  s+=`${pad(d)}uniform token subdivisionScheme = "none"\n`
  if(m.visibility)s+=`${pad(d)}token visibility = "${m.visibility}"\n`
  if(m.purpose)s+=`${pad(d)}uniform token purpose = "${m.purpose}"\n`
  s+=semAttrs(m.sem,d)
  if(m.collision)s+=`${pad(d)}bool physics:collisionEnabled = 1\n${pad(d)}uniform token physics:approximation = "${m.collision===true?'none':m.collision}"\n`
  if(m.material)s+=`${pad(d)}rel material:binding = <${m.material}>\n`
  if(m.physMaterial)s+=`${pad(d)}rel material:binding:physics = <${m.physMaterial}> (\n${pad(d)}    bindMaterialAs = "weakerThanDescendants"\n${pad(d)})\n`
  if(m.attrs)s+=m.attrs.map(a=>pad(d)+a+'\n').join('')
  for(const g of m.subsets||[]){
    if(!g.faces.length)continue
    s+=`\n${pad(d)}def GeomSubset "${ident(g.name)}" (\n${pad(d)}    prepend apiSchemas = ["MaterialBindingAPI"]\n${pad(d)})\n${pad(d)}{\n`
    s+=`${pad(d+1)}uniform token elementType = "face"\n${pad(d+1)}uniform token familyName = "materialBind"\n`
    s+=`${pad(d+1)}int[] indices = ${ints(g.faces)}\n${g.material?`${pad(d+1)}rel material:binding = <${g.material}>\n`:''}${pad(d)}}\n`
  }
  return s+`${pad(depth)}}\n`
}

// Shared PBR material (written once into export/materials/scans.usda):
// UsdPreviewSurface for any USD renderer plus an MDL OmniPBR shader for
// Omniverse RTX (outputs:mdl:surface). Texture paths relative to the layer.
// spec: diffuse, normal (OpenGL +Y), orm (AO/rough/metal), rough (single
// channel roughness, used when there is no orm), opacity (texture, its r),
// cutout (opacity threshold), alphaFromDiffuse, disp (+dispScale m),
// tint [r,g,b] (diffuse multiplier), roughness/metallic constants, ior,
// sheen (0..1, share of the usual 4 % mirror: 0 for grass, leaves, soil),
// twoSided, translucency (customData hint), note.
export function pbr(path,name,sp,depth=1){
  const id=ident(name),base=`${path}/${id}`,d=depth+1,e=d+1
  const tint=sp.tint??[1,1,1]
  let s=`${pad(depth)}def Material "${id}" (\n${customData({source:sp.note,twoSided:!!sp.twoSided,translucency:sp.translucency??null,tileMetres:sp.tile??null,subsurfaceHint:sp.subsurface??null},depth+1)}${pad(depth)})\n${pad(depth)}{\n`
  s+=`${pad(d)}token outputs:surface.connect = <${base}/Preview.outputs:surface>\n`
  s+=`${pad(d)}token outputs:mdl:surface.connect = <${base}/OmniPBR.outputs:out>\n`
  s+=`${pad(d)}token outputs:mdl:displacement.connect = <${base}/OmniPBR.outputs:out>\n${pad(d)}token outputs:mdl:volume.connect = <${base}/OmniPBR.outputs:out>\n`
  // --- UsdPreviewSurface
  s+=`${pad(d)}def Shader "Preview"\n${pad(d)}{\n${pad(e)}uniform token info:id = "UsdPreviewSurface"\n`
  if(sp.diffuse)s+=`${pad(e)}color3f inputs:diffuseColor.connect = <${base}/Albedo.outputs:rgb>\n`
  else s+=`${pad(e)}color3f inputs:diffuseColor = (${(sp.color??[.5,.5,.5]).map(f3).join(', ')})\n`
  if(sp.orm)s+=`${pad(e)}float inputs:roughness.connect = <${base}/ORM.outputs:g>\n${pad(e)}float inputs:metallic.connect = <${base}/ORM.outputs:b>\n${pad(e)}float inputs:occlusion.connect = <${base}/ORM.outputs:r>\n`
  else if(sp.rough)s+=`${pad(e)}float inputs:roughness.connect = <${base}/Rough.outputs:r>\n${pad(e)}float inputs:metallic = ${f3(sp.metallic??0)}\n`
  else s+=`${pad(e)}float inputs:roughness = ${f3(sp.roughness??.8)}\n${pad(e)}float inputs:metallic = ${f3(sp.metallic??0)}\n`
  if(sp.normal)s+=`${pad(e)}normal3f inputs:normal.connect = <${base}/Normal.outputs:rgb>\n`
  if(sp.opacity)s+=`${pad(e)}float inputs:opacity.connect = <${base}/Opacity.outputs:r>\n`
  else if(sp.alphaFromDiffuse)s+=`${pad(e)}float inputs:opacity.connect = <${base}/Albedo.outputs:a>\n`
  else if(sp.opacityValue!=null)s+=`${pad(e)}float inputs:opacity = ${f3(sp.opacityValue)}\n`
  if(sp.cutout)s+=`${pad(e)}float inputs:opacityThreshold = ${f3(sp.cutout)}\n`
  const k=.2*Math.sqrt(sp.sheen??1),ior=sp.ior??(sp.sheen!=null?(1+k)/(1-k):null)
  if(ior)s+=`${pad(e)}float inputs:ior = ${f3(ior)}\n`
  if(sp.disp)s+=`${pad(e)}float inputs:displacement.connect = <${base}/Height.outputs:r>\n`
  s+=`${pad(e)}token outputs:surface\n${pad(e)}token outputs:displacement\n${pad(d)}}\n`
  const files=sp.diffuse||sp.normal||sp.orm||sp.rough||sp.opacity||sp.disp
  if(files)s+=`${pad(d)}def Shader "UV"\n${pad(d)}{\n${pad(e)}uniform token info:id = "UsdPrimvarReader_float2"\n${pad(e)}string inputs:varname = "st"\n${pad(e)}float2 outputs:result\n${pad(d)}}\n`
  const tex=(n,file,space,scale,bias,outs)=>`${pad(d)}def Shader "${n}"\n${pad(d)}{\n${pad(e)}uniform token info:id = "UsdUVTexture"\n${pad(e)}asset inputs:file = @${file}@\n`+
    `${pad(e)}float2 inputs:st.connect = <${base}/UV.outputs:result>\n${pad(e)}token inputs:wrapS = "repeat"\n${pad(e)}token inputs:wrapT = "repeat"\n${pad(e)}token inputs:sourceColorSpace = "${space}"\n`+
    (scale?`${pad(e)}float4 inputs:scale = (${scale.map(f3).join(', ')})\n`:'')+(bias?`${pad(e)}float4 inputs:bias = (${bias.map(f3).join(', ')})\n`:'')+
    outs.map(o=>`${pad(e)}${o.length>1?'float3':'float'} outputs:${o}\n`).join('')+`${pad(d)}}\n`
  if(sp.diffuse)s+=tex('Albedo',sp.diffuse,'sRGB',[tint[0],tint[1],tint[2],1],null,['rgb','a'])
  if(sp.normal)s+=tex('Normal',sp.normal,'raw',[2,2,2,1],[-1,-1,-1,0],['rgb'])
  if(sp.orm)s+=tex('ORM',sp.orm,'raw',null,null,['r','g','b'])
  else if(sp.rough)s+=tex('Rough',sp.rough,'raw',null,null,['r'])
  if(sp.opacity)s+=tex('Opacity',sp.opacity,'raw',null,null,['r'])
  if(sp.disp){const k=sp.dispScale??.02;s+=tex('Height',sp.disp,'raw',[k,k,k,1],[-k/2,-k/2,-k/2,0],['r'])}
  // --- MDL OmniPBR (Omniverse RTX). Same files; ORM packs AO, roughness,
  // metallic as Poly Haven's arm maps do.
  s+=`${pad(d)}def Shader "OmniPBR"\n${pad(d)}{\n${pad(e)}uniform token info:implementationSource = "sourceAsset"\n${pad(e)}uniform asset info:mdl:sourceAsset = @OmniPBR.mdl@\n${pad(e)}uniform token info:mdl:sourceAsset:subIdentifier = "OmniPBR"\n`
  const A=(type,n,v)=>s+=`${pad(e)}${type} inputs:${n} = ${v}\n`
  const asset=(n,file,space)=>s+=`${pad(e)}asset inputs:${n} = @${file}@ (\n${pad(e)}    colorSpace = "${space}"\n${pad(e)})\n`
  if(sp.diffuse){asset('diffuse_texture',sp.diffuse,'sRGB');A('color3f','diffuse_tint',`(${tint.map(f3).join(', ')})`)}
  else A('color3f','diffuse_color_constant',`(${(sp.color??[.5,.5,.5]).map(f3).join(', ')})`)
  if(sp.normal)asset('normalmap_texture',sp.normal,'raw')
  if(sp.orm){A('bool','enable_ORM_texture',1);asset('ORM_texture',sp.orm,'raw');A('float','reflection_roughness_texture_influence',1);A('float','metallic_texture_influence',1);A('float','ao_to_diffuse',1)}
  else if(sp.rough){asset('reflectionroughness_texture',sp.rough,'raw');A('float','reflection_roughness_texture_influence',1);A('float','metallic_constant',f3(sp.metallic??0))}
  else{A('float','reflection_roughness_constant',f3(sp.roughness??.8));A('float','metallic_constant',f3(sp.metallic??0))}
  if(ior)A('float','specular_level',f3(Math.min(1,.5*((ior-1)/(ior+1))**2/.04)))
  if(sp.opacity||sp.alphaFromDiffuse||sp.opacityValue!=null){
    A('bool','enable_opacity',1)
    if(sp.opacity){A('bool','enable_opacity_texture',1);asset('opacity_texture',sp.opacity,'raw');A('int','opacity_mode',1)}
    else if(sp.alphaFromDiffuse){A('bool','enable_opacity_texture',1);asset('opacity_texture',sp.diffuse,'raw');A('int','opacity_mode',0)}
    else A('float','opacity_constant',f3(sp.opacityValue))
    if(sp.cutout)A('float','opacity_threshold',f3(sp.cutout))
  }
  s+=`${pad(e)}token outputs:out\n${pad(d)}}\n`
  return s+`${pad(depth)}}\n`
}
// PhysX material (PhysicsMaterialAPI): friction and restitution.
export function physMaterial(name,{staticFriction,dynamicFriction,restitution=0},depth=1,meta=''){
  const d=depth+1
  return `${pad(depth)}def Material "${ident(name)}" (\n${pad(depth)}    prepend apiSchemas = ["PhysicsMaterialAPI"]\n${meta}${pad(depth)})\n${pad(depth)}{\n`+
    `${pad(d)}float physics:staticFriction = ${f3(staticFriction)}\n${pad(d)}float physics:dynamicFriction = ${f3(dynamicFriction)}\n${pad(d)}float physics:restitution = ${f3(restitution)}\n${pad(depth)}}\n`
}
// PointInstancer v2: prototypes are given as ready USDA text (children of
// <name>/Prototypes) plus their names; ids (int64) for stable instance ids.
export function instancer2(name,{prototypes,protoNames,protoIndices,positions,orientations,scales,colors,sem,data},depth=1){
  const d=depth+1,apis=semSchemas(sem)
  let s=`${pad(depth)}def PointInstancer "${ident(name)}"${apis.length||data?` (\n${apis.length?`${pad(depth)}    prepend apiSchemas = [${apis.join(', ')}]\n`:''}${data?customData(data,depth+1):''}${pad(depth)})`:''}\n${pad(depth)}{\n`
  s+=`${pad(d)}rel prototypes = [${protoNames.map(n=>`<Prototypes/${ident(n)}>`).join(', ')}]\n`
  s+=`${pad(d)}int[] protoIndices = ${ints(protoIndices)}\n`
  s+=`${pad(d)}point3f[] positions = ${arr(positions,3,1e3)}\n`
  s+=`${pad(d)}quath[] orientations = ${arr(orientations,4)}\n`
  s+=`${pad(d)}float3[] scales = ${arr(scales,3,1e3)}\n`
  if(colors)s+=`${pad(d)}color3f[] primvars:displayColor = ${arr(colors,3)} (\n${pad(d)}    interpolation = "vertex"\n${pad(d)})\n`
  s+=semAttrs(sem,d)
  s+=`\n${pad(d)}def Scope "Prototypes"\n${pad(d)}{\n${prototypes}${pad(d)}}\n`
  return s+`${pad(depth)}}\n`
}
// Bundle of thin round lines (wires): one width, in metres, per line.
export function curves(name,{lines,widths,sem,material},depth=1){
  const d=depth+1,apis=[...semSchemas(sem),...(material?['"MaterialBindingAPI"']:[])],all=[];let e=[1e9,1e9,1e9,-1e9,-1e9,-1e9]
  for(const l of lines)for(let i=0;i<l.length;i++){all.push(l[i]);const j=i%3;if(l[i]<e[j])e[j]=l[i];if(l[i]>e[j+3])e[j+3]=l[i]}
  return `${pad(depth)}def BasisCurves "${ident(name)}"${apis.length?` (\n${pad(depth)}    prepend apiSchemas = [${apis.join(', ')}]\n${pad(depth)})`:''}\n${pad(depth)}{\n`+
    `${pad(d)}uniform token type = "linear"\n${pad(d)}float3[] extent = [${tuple(e,0,3)}, ${tuple(e,3,3)}]\n${pad(d)}int[] curveVertexCounts = ${ints(lines.map(l=>l.length/3))}\n${pad(d)}point3f[] points = ${arr(all,3,1e3)}\n`+
    `${pad(d)}float[] widths = [${widths.map(f3).join(',')}] (\n${pad(d)}    interpolation = "uniform"\n${pad(d)})\n${semAttrs(sem,d)}${material?`${pad(d)}rel material:binding = <${material}>\n`:''}${pad(depth)}}\n`
}
// A prim that only pulls in another layer's prim (reference or payload).
export function arc(type,name,{reference,payload,inherits,instanceable,variants,kind,body='',data},depth=1){
  const meta=[]
  if(kind)meta.push(`kind = "${kind}"`)
  if(instanceable)meta.push('instanceable = true')
  if(inherits)meta.push(`prepend inherits = ${inherits}`)
  if(reference)meta.push(`prepend references = ${reference}`)
  if(payload)meta.push(`prepend payload = ${payload}`)
  if(variants)meta.push(`variants = {\n${Object.entries(variants).map(([k,v])=>`${pad(depth+2)}string ${k} = "${v}"`).join('\n')}\n${pad(depth+1)}}`)
  const cd=data?customData(data,depth+1):''
  return `${pad(depth)}def ${type?type+' ':''}"${ident(name)}"${meta.length||cd?` (\n${meta.map(m=>pad(depth+1)+m).join('\n')}${meta.length?'\n':''}${cd}${pad(depth)})`:''}\n${pad(depth)}{\n${body}${pad(depth)}}\n`
}
// Proper rotation taking game (x right, y up, z south) into a Z-up frame
// turned by rot about the vertical: x' = cr x - sr z, y' = -sr x - cr z,
// z' = y. rot = 0 gives toZup above. Used for points, normals, frames.
export function frame(rot,origin=[0,0,0]){
  const c=Math.cos(rot),s=Math.sin(rot)
  const point=(src,out=new Float32Array(src.length))=>{
    for(let i=0;i<src.length;i+=3){const x=src[i]-origin[0],y=src[i+1]-origin[1],z=src[i+2]-origin[2];out[i]=c*x-s*z;out[i+1]=-s*x-c*z;out[i+2]=y}
    return out
  }
  const vector=(src,out=new Float32Array(src.length))=>{
    for(let i=0;i<src.length;i+=3){const x=src[i],y=src[i+1],z=src[i+2];out[i]=c*x-s*z;out[i+1]=-s*x-c*z;out[i+2]=y}
    return out
  }
  // 4x4 column-major (three.js elements) of the linear part plus translation.
  const matrix=[c,-s,0,0, 0,0,1,0, -s,-c,0,0, -(c*origin[0]-s*origin[2]),-(-s*origin[0]-c*origin[2]),-origin[1],1]
  return {point,vector,matrix,c,s}
}
