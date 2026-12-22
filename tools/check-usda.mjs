// Text-level validation of exported .usda layers (no USD tooling needed).
//   node tools/check-usda.mjs <dir|file.usda>... [--table] [--quiet]
// Per layer: #usda header, upAxis Z, metersPerUnit 1, defaultPrim defined;
// balanced (), [], {} outside strings; one statement a line; prim tree with variantSet/variant
// blocks (duplicate prims outside variants fail); no NaN/inf.
// Mesh: faceVertexCounts sum = faceVertexIndices length, indices < points,
// vertex primvars sized to points, faceVarying primvars sized to indices,
// extent covers the points, GeomSubset face ids in range.
// BasisCurves: curveVertexCounts sum = points, one width per curve or one in all.
// Variants: an attribute a variant sets must not also be set on the prim
// itself, where the direct opinion would win and the variant do nothing.
// PointInstancer: protoIndices/positions/orientations/scales (and
// displayColor) lengths agree, protoIndices < prototypes, prototype targets
// exist. References and payloads: @file@ exists and its target prim (or
// defaultPrim) exists in that file; internal references resolve; relation
// and connection targets resolve inside the layer (inherits may point at a
// global class outside it, as /World/Looks/* do); every @asset@ texture
// exists. Grammar: a strict reader of the text format goes through every
// layer: names, value types and tuple sizes, metadata keys, list edits,
// separators; attributes of the usual schemas must have their right type.
// Semantics: visible Mesh / PointInstancer prims in route layers
// carry a class label. --table prints a per-route summary (Markdown).
import {readFile,readdir,stat} from 'node:fs/promises'
import path from 'node:path'

const argv=process.argv.slice(2)
const targets=argv.filter(a=>!a.startsWith('--')),table=argv.includes('--table'),quiet=argv.includes('--quiet')
if(!targets.length){console.error('usage: node tools/check-usda.mjs <dir|file.usda>... [--table] [--quiet]');process.exit(2)}
let failures=0,checked=0
const problems=new Map()
const fail=(file,msg)=>{failures++;const k=path.basename(file);problems.set(k,(problems.get(k)??0)+1);if(problems.get(k)<=8&&failures<200)console.log(`  FAIL ${path.relative(process.cwd(),file)}: ${msg}`)}

// Every number of a USD array. By hand: the layers hold tens of millions.
function numbers(s){
  const out=[],n=s.length
  for(let i=0;i<n;){
    let c=s.charCodeAt(i)
    if(c<43||c===44||c===47||c>57){if(c===110||c===105||c===78||c===73){out.push(NaN);i+=3}else i++;continue}
    const a=i;let neg=false,v=0,plain=true
    if(c===45){neg=true;c=s.charCodeAt(++i)}else if(c===43)c=s.charCodeAt(++i)
    while(c>=48&&c<=57){v=v*10+c-48;c=s.charCodeAt(++i)}
    if(c===46){let k=0;c=s.charCodeAt(++i);while(c>=48&&c<=57){v=v*10+c-48;k++;c=s.charCodeAt(++i)}if(k)v/=10**k}
    if(c===101||c===69){plain=false;c=s.charCodeAt(++i);if(c===45||c===43)c=s.charCodeAt(++i);while(c>=48&&c<=57)c=s.charCodeAt(++i)}
    if(i===a+(neg?1:0)){i=a+1;continue}
    out.push(plain?(neg?-v:v):Number(s.slice(a,i)))
  }
  return out
}
function attr(body,re){
  const m=body.match(re)
  if(!m)return null
  let i=m.index+m[0].length,depth=0,j=i
  for(;j<body.length;j++){const c=body[j];if(c==='[')depth++;else if(c===']'){depth--;if(!depth)break}}
  return body.slice(i,j+1)
}
const interp=(body,name)=>{const i=body.indexOf(name);if(i<0)return null;const m=body.slice(i,i+40000000).match(/interpolation = "(\w+)"/);return m?.[1]}

// ------------------------------------------------------------ grammar
// The text format by the book, since no USD library is at hand: kind and
// tuple size of every value type.
const TYPES=new Map(Object.entries({bool:'b',uchar:'i',int:'i',uint:'i',int64:'i',uint64:'i',half:'f',float:'f',double:'f',timecode:'f',string:'s',token:'s',asset:'a'}).map(([k,v])=>[k,[v,1]]))
for(const t of ['half','float','double','int'])for(const n of [2,3,4])TYPES.set(t+n,[t==='int'?'i':'f',n])
for(const r of ['point3','vector3','normal3','color3','color4','texCoord2','texCoord3'])for(const p of 'hfd')TYPES.set(r+p,['f',+r.at(-1)])
for(const p of 'hfd')TYPES.set('quat'+p,['f',4])
for(const n of [2,3,4])TYPES.set(`matrix${n}d`,['m',n])
// attributes of the schemas in use, with their declared type
const GPRIM='bool physics:collisionEnabled,uniform token physics:approximation,float3[] extent,uniform bool doubleSided,uniform token orientation,color3f[] primvars:displayColor,float[] primvars:displayOpacity,bool primvars:doNotCastShadows',POINTS='point3f[] points,normal3f[] normals,vector3f[] velocities'
const XF='token visibility,uniform token purpose,double3 xformOp:translate,float3 xformOp:scale,float3 xformOp:rotateXYZ,quatf xformOp:orient,float xformOp:rotateZ,uniform token[] xformOpOrder'
const LUX='float inputs:intensity,float inputs:exposure,color3f inputs:color,bool inputs:enableColorTemperature,float inputs:colorTemperature,float inputs:diffuse,float inputs:specular,bool inputs:normalize'
const SCHEMA=Object.fromEntries(Object.entries({
  Xform:'float physics:mass,point3f physics:centerOfMass,float3 physics:diagonalInertia,bool physics:rigidBodyEnabled,bool physics:kinematicEnabled',Scope:'',
  Mesh:GPRIM+','+POINTS+',int[] faceVertexCounts,int[] faceVertexIndices,uniform token subdivisionScheme,token interpolateBoundary,texCoord2f[] primvars:st',
  BasisCurves:GPRIM+','+POINTS+',int[] curveVertexCounts,float[] widths,uniform token type,uniform token basis,uniform token wrap',Points:GPRIM+','+POINTS+',float[] widths,int64[] ids',
  PointInstancer:'int[] protoIndices,point3f[] positions,quath[] orientations,float3[] scales,float3[] extent,int64[] ids,color3f[] primvars:displayColor',
  GeomSubset:'int[] indices,uniform token elementType,uniform token familyName',Cube:GPRIM+',double size',Sphere:GPRIM+',double radius',Cylinder:GPRIM+',double radius,double height,uniform token axis',Capsule:GPRIM+',double radius,double height,uniform token axis',Plane:GPRIM,
  DistantLight:LUX+',float inputs:angle',SphereLight:LUX+',float inputs:radius,bool treatAsPoint',DomeLight:LUX+',asset inputs:texture:file,token inputs:texture:format,uniform token poleAxis',
  Material:'token outputs:surface,token outputs:displacement,token outputs:mdl:surface,token outputs:mdl:displacement,token outputs:mdl:volume,float physics:staticFriction,float physics:dynamicFriction,float physics:restitution,float physics:density',
  Shader:'uniform token info:id,uniform token info:implementationSource,uniform asset info:mdl:sourceAsset,uniform token info:mdl:sourceAsset:subIdentifier',
  PhysicsScene:'vector3f physics:gravityDirection,float physics:gravityMagnitude',Camera:'float focalLength,float horizontalAperture,float verticalAperture,float2 clippingRange,float focusDistance,float fStop,token projection'
}).map(([k,v])=>[k,new Map([...v.split(','),...XF.split(',')].filter(Boolean).map(a=>{const i=a.lastIndexOf(' ');return [a.slice(i+1),a.slice(0,i)]}))]))
// inputs and outputs of the shader nodes, by their identifier
const NODE=Object.fromEntries(Object.entries({
  UsdPreviewSurface:'color3f inputs:diffuseColor,color3f inputs:emissiveColor,int inputs:useSpecularWorkflow,color3f inputs:specularColor,float inputs:metallic,float inputs:roughness,float inputs:clearcoat,float inputs:clearcoatRoughness,float inputs:opacity,float inputs:opacityThreshold,float inputs:ior,normal3f inputs:normal,float inputs:displacement,float inputs:occlusion,token outputs:surface,token outputs:displacement',
  UsdUVTexture:'asset inputs:file,float2 inputs:st,token inputs:wrapS,token inputs:wrapT,float4 inputs:fallback,float4 inputs:scale,float4 inputs:bias,token inputs:sourceColorSpace,float outputs:r,float outputs:g,float outputs:b,float outputs:a,float3 outputs:rgb',
  UsdPrimvarReader_float2:'string inputs:varname,float2 inputs:fallback,float2 outputs:result',UsdPrimvarReader_float3:'string inputs:varname,float3 inputs:fallback,float3 outputs:result',
  UsdTransform2d:'float2 inputs:in,float inputs:rotation,float2 inputs:scale,float2 inputs:translation,float2 outputs:result'
}).map(([k,v])=>[k,new Map(v.split(',').map(a=>{const i=a.lastIndexOf(' ');return [a.slice(i+1),a.slice(0,i)]}))]))
const TEXTS=new Set('doc,comment,documentation,displayName,displayGroup,kind,interpolation,colorSpace,upAxis,defaultPrim,permission,renderType,bindMaterialAs'.split(',')),NUMS=new Set('metersPerUnit,kilogramsPerUnit,timeCodesPerSecond,framesPerSecond,startTimeCode,endTimeCode,elementSize'.split(','))
const FLAGS=new Set('active,hidden,instanceable'.split(',')),DICTS=new Set('customData,customLayerData,assetInfo,clips,sdrMetadata,variants'.split(',')),EDITS=new Set('delete,add,prepend,append,reorder'.split(','))
// properties that count only where their API schema is applied
const NEEDS=[[/^material:binding/,'MaterialBindingAPI'],[/^physics:collisionEnabled$/,'PhysicsCollisionAPI'],[/^physics:approximation$/,'PhysicsMeshCollisionAPI'],[/^physics:(?:mass|centerOfMass|diagonalInertia)$/,'PhysicsMassAPI'],
  [/^physics:(?:static|dynamic)Friction$/,'PhysicsMaterialAPI'],[/^semantic:(\w+):params/,'SemanticsAPI:$1'],[/^semantics:labels:(\w+)$/,'SemanticsLabelsAPI:$1']]
function grammar(s,say){
  const n=s.length;let i=0
  const die=m=>{let l=1;for(let k=0;k<i&&k<n;k++)if(s.charCodeAt(k)===10)l++;throw new SyntaxError(`${m} at line ${l}: ${JSON.stringify(s.slice(Math.max(0,i-12),i))} > ${JSON.stringify(s.slice(i,i+36))}`)}
  const sp=()=>{for(;i<n;){const c=s.charCodeAt(i);if(c===32||c===9||c===13)i++;else if(c===35){while(i<n&&s.charCodeAt(i)!==10)i++}else return}}
  const nl=()=>{for(;;){sp();if(s.charCodeAt(i)===10)i++;else return}}
  const sep=()=>{let k=0;for(;;){sp();const c=s.charCodeAt(i);if(c===10||c===59){i++;k++}else return k}}
  const need=c=>{if(s[i]!==c)die(`${c} expected`);i++}
  const take=(re,what)=>{re.lastIndex=i;const m=re.exec(s);if(!m)die(what+' expected');i=re.lastIndex;return m[0]}
  const WORD=/[A-Za-z_]\w*/y,NAME=/[A-Za-z_]\w*(?::[A-Za-z_]\w*)*/y,PATH=/<(?:\/|(?:\.\.\/)*)?(?:[A-Za-z_]\w*(?:\{\w+=[\w|.-]*\})*(?:\/(?=[A-Za-z_])|(?<=\})(?=[A-Za-z_])|(?=[.>])))*(?:\.[A-Za-z_]\w*(?::[A-Za-z_]\w*)*)?>/y,INT=/-?\d+(?![\w.])/y,BOOL=/(?:true|false|0|1)(?!\w)/y
  const text=()=>{const q=s[i];if(q!=='"'&&q!=="'")die('string expected');if(s.startsWith(q+q+q,i)){const e=s.indexOf(q+q+q,i+3);if(e<0)die('string without end');const v=s.slice(i+3,e);i=e+3;return v}
    const a=++i;for(;i<n;i++){const c=s.charCodeAt(i);if(c===92){i++;continue}if(c===10)die('line end in a string');if(s[i]===q)return s.slice(a,i++)}die('string without end')}
  const asset=()=>{need('@');const e=s.indexOf('@',i),v=s.slice(i,e);if(e<0||/[\n@]/.test(v))die('asset path expected');i=e+1;return v}
  const number=()=>{ // -?(d+(.d*)?|.d+)(e[+-]?d+)?  inf  nan
    const a=i;let c=s.charCodeAt(i),d=0;if(c===45)c=s.charCodeAt(++i)
    if(c===105&&s.startsWith('inf',i)||c===110&&s.startsWith('nan',i)){i+=3;return}
    while(c>=48&&c<=57){d++;c=s.charCodeAt(++i)}
    if(c===46){c=s.charCodeAt(++i);while(c>=48&&c<=57){d++;c=s.charCodeAt(++i)}}
    if(d&&(c===101||c===69)){c=s.charCodeAt(++i);if(c===43||c===45)c=s.charCodeAt(++i);if(!(c>=48&&c<=57))die('exponent expected');while(c>=48&&c<=57)c=s.charCodeAt(++i)}
    if(!d||c>=65&&c<=90||c>=97&&c<=122||c===95||c===46){i=a;die('number expected')}
  }
  const atom=k=>k==='f'?number():k==='i'?take(INT,'whole number'):k==='s'?text():k==='a'?asset():take(BOOL,'true or false')
  const tuple=(k,m)=>{need('(');for(let j=0;j<m;j++){nl();if(k==='m')tuple('f',m);else atom(k);nl();if(j<m-1)need(',')}if(s[i]===',')i++;nl();need(')')}
  const one=t=>t[0]==='m'||t[1]>1?tuple(t[0],t[1]):atom(t[0])
  const list=f=>{need('[');nl();let k=0;while(s[i]!==']'){f();k++;nl();if(s[i]===','){i++;nl()}else if(s[i]!==']')die(', or ] expected')}i++;return k}
  const none=()=>{if(s.startsWith('None',i)&&!/\w/.test(s[i+4]??'')){i+=4;return true}return false}
  const path=()=>take(PATH,'path')
  const paths=()=>{if(!none())s[i]==='['?list(path):path()}
  const typeOf=()=>{const w=take(WORD,'type'),t=TYPES.get(w);if(!t)die('unknown type '+w);const many=s.startsWith('[]',i);if(many)i+=2;return [w+(many?'[]':''),t,many]}
  const value=(t,many)=>{if(!none())many?list(()=>one(t)):one(t)}
  const dict=()=>{need('{');for(;;){sep();if(s[i]==='}'){i++;return}
    if(/^dictionary\b/.test(s.slice(i,i+11))){i+=10;sp();key();sp();need('=');sp();dict()}else{const [,t,many]=typeOf();sp();key();sp();need('=');sp();value(t,many)}
    if(!sep()&&s[i]!=='}')die('line end expected')}}
  const key=()=>s[i]==='"'||s[i]==="'"?text():take(WORD,'key')
  const arc=()=>{if(s[i]==='@'){asset();if(s[i]==='<')path()}else path();sp();if(s[i]==='('){i++;for(;;){sep();if(s[i]===')'){i++;return}const w=take(WORD,'offset or scale');if(w!=='offset'&&w!=='scale')die('offset or scale expected');sp();need('=');sp();number();sep()}}}
  const meta=()=>{need('(');for(;;){sep();if(s[i]===')'){i++;return}
    if(s[i]==='"'||s[i]==="'")text();else{
      let w=take(WORD,'metadata key'),edit=false;const off=w==='delete';if(EDITS.has(w)){edit=true;sp();w=take(WORD,'metadata key')}
      sp();need('=');sp()
      if(w==='references'||w==='payload'){if(!none())s[i]==='['?list(arc):arc()}
      else if(w==='inherits'||w==='specializes')paths()
      else if(w==='apiSchemas'){const add=()=>{const v=text();if(!off)apis?.add(v)};if(!none())s[i]==='['?list(add):add()}
      else if(w==='variantSets'||w==='allowedTokens'){if(!none())s[i]==='['?list(text):text()}
      else if(w==='subLayers')list(arc)
      else if(edit)die('list edit of '+w)
      else if(TEXTS.has(w))text();else if(NUMS.has(w))number();else if(FLAGS.has(w))take(BOOL,'true or false');else if(DICTS.has(w))dict()
      else die('unknown metadata '+w)
    }
    if(!sep()&&s[i]!==')')die('line end expected')}}
  let shader=null,apis=null,uses=null
  const property=type=>{
    let w=take(NAME,'property'),custom=false,uniform=''
    if(EDITS.has(w)){sp();w=take(NAME,'property')}
    if(w==='custom'){custom=true;sp();w=take(NAME,'property')}
    if(w==='uniform'||w==='varying'){uniform=w==='uniform'?'uniform ':'';sp();w=take(NAME,'type')}
    if(w==='rel'){sp();uses?.add(take(NAME,'relationship name'));sp();if(s[i]==='='){i++;sp();paths();sp()}if(s[i]==='(')meta();return}
    const t=TYPES.get(w);if(!t)die('unknown type '+w)
    const many=s.startsWith('[]',i);if(many)i+=2
    sp();const name=take(NAME,'attribute name');uses?.add(name);let tail='';if(s[i]==='.'){i++;tail=take(WORD,'connect or timeSamples')}
    const full=uniform+w+(many?'[]':''),S=SCHEMA[type],known=S?.get(name)??(type==='Shader'&&NODE[shader]?.get(name))
    if(known&&known!==full)say(`${type}.${name} is written as ${full}, the schema has ${known}`)
    else if(!known&&!custom&&(S&&type!=='Shader'&&!/^(primvars|semantic|semantics|userProperties|ui|physx\w*):/.test(name)||type==='Shader'&&NODE[shader]))say(`${type}.${name} is in no schema and not marked custom`)
    sp();let v=null
    if(tail==='connect'){need('=');sp();paths()}
    else if(tail==='timeSamples'){need('=');sp();need('{');for(;;){nl();if(s[i]==='}'){i++;break}number();sp();need(':');sp();value(t,many);nl();if(s[i]===',')i++}}
    else if(tail)die('connect or timeSamples expected')
    else if(s[i]==='='){i++;sp();const a=i;value(t,many);if(name==='info:id')shader=s.slice(a+1,i-1)}
    sp();if(s[i]==='(')meta()
  }
  const variants=type=>{sp();text();sp();need('=');sp();need('{');for(;;){nl();if(s[i]==='}'){i++;return}const v=text();if(!/^\.?[\w|-]+$/.test(v))die('variant name '+v);sp();if(s[i]==='('){meta();sp()}body(type)}}
  const SPEC=/(def|over|class)(?=[\s"])/y
  const prim=()=>{
    const spec=take(SPEC,'def, over or class');sp();let type='';if(s[i]!=='"'){type=take(WORD,'prim type');if(!(type in SCHEMA))say('unknown prim type '+type);sp()}
    const name=text();if(!/^[A-Za-z_]\w*$/.test(name))die('prim name '+name);nl()
    const was=[shader,apis,uses];shader=null;apis=new Set();uses=new Set();if(s[i]==='('){meta();nl()}
    body(type)
    if(spec==='def')for(const u of uses)for(const [re,api] of NEEDS){const m=re.exec(u),a=m&&api.replace('$1',m[1]);if(a&&!apis.has(a))say(`${type} "${name}" uses ${u} without ${a}`)}
    ;[shader,apis,uses]=was
  }
  const body=type=>{need('{');sp();if(s[i]!=='}'&&s.charCodeAt(i)!==10)die('line end expected');for(;;){
    sep();if(s[i]==='}'){i++;return}
    if(i>=n)die('} expected')
    SPEC.lastIndex=i;if(SPEC.test(s))prim();else if(s.startsWith('variantSet ',i)){i+=10;variants(type)}else property(type)
    if(!sep()&&s[i]!=='}')die('line end expected')}}
  try{
    if(!s.startsWith('#usda 1.0'))die('header expected');nl();if(s[i]==='(')meta()
    for(;;){nl();if(i>=n)return;prim()}
  }catch(e){if(!(e instanceof SyntaxError))throw e;say(e.message)}
}

// ------------------------------------------------------------ parse
const cache=new Map()
// reference targets keep only prim paths + defaultPrim (whole trees do not fit)
async function slim(file){
  if(!cache.has(file))cache.set(file,parse(file).then(r=>({prims:new Set(r.prims.keys()),defaultPrim:r.defaultPrim})))
  return cache.get(file)
}
async function parse(file){
  const text=await readFile(file,'utf8')
  const lines=text.split('\n')
  const prims=new Map()        // plain path (variants stripped) -> {type,start,end,spec}
  const bodies=[]
  const stack=[]               // {kind:'prim'|'vset'|'variant'|'dict', path, vpath}
  const errs=[]
  let pending=null,paren=0,inTriple=false,vsetName=null
  const top=()=>{for(let i=stack.length-1;i>=0;i--)if(stack[i].kind==='prim'||stack[i].kind==='variant')return stack[i];return null}
  for(let ln=0;ln<lines.length;ln++){
    const line=lines[ln]
    if(line.includes('"""')){const n=line.split('"""').length-1;if(n%2)inTriple=!inTriple;continue}
    if(inTriple)continue
    const clean=line.replace(/"[^"]*"/g,m=>m.replace(/[(){}[\]]/g,'_')).replace(/@[^@]*@/g,'@@').replace(/<[^>]*>/g,'<>')
    const def=line.match(/^\s*(def|over|class)\s+(?:([\w:]+)\s+)?"([^"]+)"/)
    if(def&&paren===0)pending={name:def[3],type:def[2]||'',spec:def[1],line:ln}
    const vs=line.match(/^\s*variantSet\s+"([^"]+)"\s*=\s*\{/)
    const vname=!def&&!vs&&paren===0&&stack.length&&stack[stack.length-1].kind==='vset'?line.match(/^\s*"([^"]+)"\s*\{/):null
    for(const c of clean){
      if(c==='('){paren++;stack.push({kind:'paren'})}
      else if(c===')'){const o=stack.pop();paren--;if(o?.kind!=='paren')errs.push(`unbalanced ) at line ${ln+1}`)}
      else if(c==='['){stack.push({kind:'bracket'})}
      else if(c===']'){const o=stack.pop();if(o?.kind!=='bracket')errs.push(`unbalanced ] at line ${ln+1}`)}
      else if(c==='{'){
        if(paren>0){stack.push({kind:'dict'});continue}
        if(pending){
          const parent=top()
          const p=(parent?parent.path:'')+'/'+pending.name,vp=(parent?parent.vpath:'')+'/'+pending.name
          const inVariant=stack.some(s=>s.kind==='variant')
          if(prims.has(p)&&!inVariant&&!prims.get(p).inVariant&&pending.spec==='def'&&prims.get(p).spec==='def')errs.push(`duplicate prim ${p}`)
          const rec={path:p,vpath:vp,type:pending.type,spec:pending.spec,start:ln,defLine:pending.line,inVariant}
          if(!prims.has(p)||pending.spec==='def')prims.set(p,rec)
          stack.push({kind:'prim',path:p,vpath:vp,rec});pending=null
        }else if(vs)stack.push({kind:'vset',name:vs[1],path:top()?.path,vpath:top()?.vpath})
        else if(vname){const parent=top();stack.push({kind:'variant',path:parent?.path??'',vpath:(parent?.vpath??'')+`{${stack[stack.length-1].name}=${vname[1]}}`})}
        else stack.push({kind:'dict'})
      }else if(c==='}'){
        const o=stack.pop()
        if(!o||o.kind==='paren'||o.kind==='bracket')errs.push(`unbalanced } at line ${ln+1}`)
        else if(o.kind==='prim'){o.rec.end=ln;bodies.push(o.rec);if(o.rec.start===ln&&/\{\s*[^\s}]/.test(clean))errs.push(`statement without its own line in ${o.path} (line ${ln+1})`)}
      }
    }
  }
  if(stack.length)errs.push(`unclosed ${stack.map(s=>s.kind).join(',')}`)
  const dp=text.match(/defaultPrim = "([^"]+)"/)?.[1]
  return {text,lines,prims,bodies,errs,defaultPrim:dp}
}

// ------------------------------------------------------------ check
const textureCache=new Map()
async function existsFile(p){if(!textureCache.has(p))textureCache.set(p,stat(p).then(s=>s.isFile()).catch(()=>false));return textureCache.get(p)}
const routeStats=new Map()
function statsFor(file){
  const m=file.replace(/\\/g,'/').match(/export\/real\/([^/]+)\//)
  const k=m?m[1]:'(other)'
  if(!routeStats.has(k))routeStats.set(k,{route:k,layers:0,bytes:0,meshes:0,triangles:0,points:0,instancers:0,instances:0,prototypes:0,semantics:new Map(),unlabelled:0,textures:new Set(),missingTex:0,refs:0,badRefs:0,bbox:[1e9,1e9,1e9,-1e9,-1e9,-1e9],fails:0,upAxis:true,collision:0})
  return routeStats.get(k)
}
async function check(file){
  const before=failures
  const L=await parse(file)
  const {text,lines,prims,bodies}=L
  const S=statsFor(file)
  checked++;S.layers++;S.bytes+=text.length
  for(const e of L.errs)fail(file,e)
  grammar(text,m=>fail(file,m))
  const head=text.slice(0,4000)
  if(!/upAxis = "Z"/.test(head)){fail(file,'header lacks upAxis = "Z"');S.upAxis=false}
  if(!/metersPerUnit = 1\b/.test(head)){fail(file,'header lacks metersPerUnit = 1');S.upAxis=false}
  if(!L.defaultPrim)fail(file,'no defaultPrim')
  else if(!prims.has('/'+L.defaultPrim))fail(file,`defaultPrim /${L.defaultPrim} not defined`)
  if(/\b(nan|inf)\b/i.test(text.replace(/"""[\s\S]*?"""|"[^"\n]*"/g,'')))fail(file,'NaN or inf literal')
  // children ranges for own-body extraction
  const kids=new Map()
  for(const p of bodies){const parent=p.vpath.slice(0,p.vpath.lastIndexOf('/'));if(!kids.has(parent))kids.set(parent,[]);kids.get(parent).push([p.start,p.end])}
  const own=p=>{const k=(kids.get(p.vpath)||[]).sort((a,b)=>a[0]-b[0]),out=[];let i=p.start;for(const [a,b] of k){for(;i<a;i++)out.push(lines[i]);i=Math.max(i,b+1)}for(;i<=p.end;i++)out.push(lines[i]);return out.join('\n')}
  const meshFaces=new Map()
  const isRouteLayer=/export[\\/]real[\\/]/.test(file)
  // chunks stand at their own origin
  const at=/[\\/]chunks[\\/]/.test(file)?numbers(text.slice(0,6000).match(/double3 xformOp:translate = (\([^)]*\))/)?.[1]??'(0,0,0)'):[0,0,0]
  const direct=new Map(),varied=new Map()
  for(const p of bodies){
    if(/[\\/]route_[^\\/]*\.usda$/.test(file)){
      const inV=p.vpath.includes('{'),key=p.path,into=inV?varied:direct;if(!into.has(key))into.set(key,new Set())
      for(const m of own(p).matchAll(/^\s*(?:uniform |custom )?[\w:]+(?:\[\])? ([\w:.]+) =/gm))if(m[1]!=='xformOpOrder')into.get(key).add(m[1])
    }
    if(p.type==='BasisCurves'){
      const body=own(p),cnt=numbers(attr(body,/int\[\] curveVertexCounts = /)??''),pts=numbers(attr(body,/point3f\[\] points = /)??''),w=numbers(attr(body,/float\[\] widths = /)??''),sum=cnt.reduce((a,b)=>a+b,0)
      if(sum*3!==pts.length)fail(file,`${p.path} curveVertexCounts sum ${sum} != ${pts.length/3} points`)
      if(w.length!==1&&w.length!==cnt.length)fail(file,`${p.path} ${w.length} widths for ${cnt.length} curves`)
      const sem=body.match(/semantic:Semantics:params:semanticData = "([^"]+)"/)?.[1]
      if(sem)S.semantics.set(sem,(S.semantics.get(sem)??0)+cnt.length)
      else if(isRouteLayer&&!/purpose = "guide"/.test(body)){S.unlabelled++;fail(file,`${p.path} has no semantic label`)}
      continue
    }
    if(p.type==='SphereLight')S.lights=(S.lights??0)+1
    if(p.type==='Xform'&&/Vehicles\/Car_/.test(p.path)){const sem=own(p).match(/semantic:Semantics:params:semanticData = "([^"]+)"/)?.[1];if(sem)S.semantics.set(sem,(S.semantics.get(sem)??0)+1);else fail(file,`${p.path} has no semantic label`)}
    if(p.type==='Mesh'){
      const body=own(p)
      const counts=numbers(attr(body,/int\[\] faceVertexCounts = /)??'')
      const idx=numbers(attr(body,/int\[\] faceVertexIndices = /)??'')
      const pts=numbers(attr(body,/point3f\[\] points = /)??'')
      const referenced=/references|payload/.test(lines.slice(p.defLine,p.start+1).join(' '))
      if(!pts.length&&!referenced&&p.spec==='def'){fail(file,`${p.path} has no points`);continue}
      if(!pts.length)continue
      S.meshes++
      if(pts.length%3)fail(file,`${p.path} points not xyz`)
      const n=pts.length/3;S.points+=n
      const sum=counts.reduce((a,b)=>a+b,0)
      if(sum!==idx.length)fail(file,`${p.path} faceVertexCounts sum ${sum} != indices ${idx.length}`)
      if(p.spec==='def'&&!/class/.test(p.spec))S.triangles+=counts.length
      let max=-1;for(const v of idx){if(v>max)max=v;if(v<0||!Number.isInteger(v)){fail(file,`${p.path} bad index ${v}`);break}}
      if(max>=n)fail(file,`${p.path} index ${max} >= ${n} points`)
      for(const v of pts)if(!Number.isFinite(v)){fail(file,`${p.path} non-finite point`);break}
      for(const [re,k,label,key] of [[/normal3f\[\] normals = /,3,'normals','normals = '],[/texCoord2f\[\] primvars:st = /,2,'st','primvars:st = ']]){
        const a=attr(body,re)
        if(!a)continue
        const c=numbers(a).length/k,mode=interp(body,key)??'vertex'
        const want=mode==='faceVarying'?idx.length:mode==='uniform'?counts.length:mode==='constant'?1:n
        if(c!==want)fail(file,`${p.path} ${label} ${c} != ${mode} ${want}`)
      }
      const dc=attr(body,/color3f\[\] primvars:displayColor = /)
      if(dc){const c=numbers(dc).length/3;if(c!==1&&c!==n)fail(file,`${p.path} displayColor ${c} != 1 or ${n}`)}
      const ext=numbers(attr(body,/float3\[\] extent = /)??'')
      if(ext.length===6){
        for(let i=0;i<pts.length;i++){const j=i%3;if(pts[i]<ext[j]-1e-3||pts[i]>ext[j+3]+1e-3){fail(file,`${p.path} point outside extent`);break}}
        if(isRouteLayer&&/[\\/]chunks[\\/]/.test(file))for(let j=0;j<3;j++){S.bbox[j]=Math.min(S.bbox[j],ext[j]+at[j]);S.bbox[j+3]=Math.max(S.bbox[j+3],ext[j+3]+at[j])}
      }else fail(file,`${p.path} has no extent`)
      if(/PhysicsCollisionAPI/.test(lines.slice(p.defLine,p.start+1).join(' ')))S.collision++
      meshFaces.set(p.vpath,counts.length)
      const invisible=/visibility = "invisible"|purpose = "guide"/.test(body)
      const sem=body.match(/semantic:Semantics:params:semanticData = "([^"]+)"/)?.[1]
      if(sem)S.semantics.set(sem,(S.semantics.get(sem)??0)+counts.length)
      else if(isRouteLayer&&!invisible&&!/library\.usda/.test(file)&&!/^\/(Library)\/_/.test(p.path)&&!/\/Prototypes\//.test(p.path)){S.unlabelled++;fail(file,`${p.path} has no semantic label`)}
    }else if(p.type==='GeomSubset'){
      const body=own(p)
      const parent=p.vpath.slice(0,p.vpath.lastIndexOf('/'))
      const f=numbers(attr(body,/int\[\] indices = /)??'')
      const nf=meshFaces.get(parent)
      for(const v of f)if(nf!=null&&v>=nf){fail(file,`${p.path} face ${v} >= ${nf}`);break}
    }else if(p.type==='PointInstancer'){
      const body=own(p)
      const pi=numbers(attr(body,/int\[\] protoIndices = /)??'')
      const pos=numbers(attr(body,/point3f\[\] positions = /)??'').length/3
      const ori=numbers(attr(body,/quath\[\] orientations = /)??'').length/4
      const scl=numbers(attr(body,/float3\[\] scales = /)??'').length/3
      const col=attr(body,/color3f\[\] primvars:displayColor = /)
      const protos=(body.match(/rel prototypes = \[([^\]]*)\]/)?.[1].match(/<[^>]+>/g)||[])
      S.instancers++;S.instances+=pi.length;S.prototypes+=protos.length
      if(!(pi.length===pos&&pos===ori&&ori===scl))fail(file,`${p.path} lengths protoIndices ${pi.length} positions ${pos} orientations ${ori} scales ${scl}`)
      if(col&&numbers(col).length/3!==pos)fail(file,`${p.path} displayColor ${numbers(col).length/3} != ${pos}`)
      for(const v of pi)if(v>=protos.length||v<0){fail(file,`${p.path} protoIndex ${v} out of ${protos.length}`);break}
      for(const t of protos){const abs=t.startsWith('</')?t.slice(1,-1):p.path+'/'+t.slice(1,-1);if(!prims.has(abs))fail(file,`${p.path} prototype ${t} missing`)}
      const sem=body.match(/semantic:Semantics:params:semanticData = "([^"]+)"/)?.[1]
      if(sem)S.semantics.set(sem,(S.semantics.get(sem)??0)+pi.length)
      else if(isRouteLayer){S.unlabelled++;fail(file,`${p.path} instancer has no semantic label`)}
      // positions inside the route box
      if(/[\\/]chunks[\\/]/.test(file)){
        const P=numbers(attr(body,/point3f\[\] positions = /)??'')
        for(let i=0;i<P.length;i++){const j=i%3,v=P[i]+at[j];S.bbox[j]=Math.min(S.bbox[j],v);S.bbox[j+3]=Math.max(S.bbox[j+3],v)}
      }
    }
  }
  for(const [k,names] of varied)for(const n of names)if(direct.get(k)?.has(n))fail(file,`${k}.${n} is set directly and in a variant: the variant has no effect`)
  // relationship / connection targets inside the layer
  const strip=s=>s.replace(/\{[^}]*\}/g,'')
  const hasPrim=t=>{let q=t.replace(/\.(outputs|inputs):[\w:]+$/,'').replace(/\.[\w:]+$/,'');return prims.has(q)}
  let badRel=0
  for(const m of text.matchAll(/(?:rel [\w:]+|\.connect)\s*=\s*<(\/[^>]+)>/g))if(!hasPrim(strip(m[1]))){if(badRel++<3)fail(file,`target <${m[1]}> not defined in layer`)}
  // references / payloads / inherits
  for(const m of text.matchAll(/(prepend |append )?(references|payload|inherits)\s*=\s*(\[?[^\n]*)/g)){
    const kind=m[2],val=m[3]
    for(const a of val.matchAll(/(?:@([^@]+)@)?(<[^>]*>)?/g)){
      if(!a[1]&&!a[2])continue
      S.refs++
      const target=a[2]?.slice(1,-1)
      if(kind==='inherits'){continue}
      if(a[1]){
        const f=path.resolve(path.dirname(file),a[1])
        if(!await existsFile(f)){S.badRefs++;fail(file,`${kind} @${a[1]}@ missing`);continue}
        if(f.endsWith('.usda')){
          const R=await slim(f)
          const tp=target||(R.defaultPrim?'/'+R.defaultPrim:null)
          if(!tp||!R.prims.has(tp)){S.badRefs++;fail(file,`${kind} @${a[1]}@${target?'<'+target+'>':''}: target prim ${tp} not in that layer`)}
        }
      }else if(target&&!prims.has(target)){S.badRefs++;fail(file,`internal ${kind} <${target}> missing`)}
    }
  }
  // sublayers
  for(const m of text.matchAll(/subLayers = \[([^\]]*)\]/g))for(const a of m[1].matchAll(/@([^@]+)@/g))if(!await existsFile(path.resolve(path.dirname(file),a[1])))fail(file,`subLayer ${a[1]} missing`)
  // texture / asset files
  for(const m of text.matchAll(/@([^@]+\.(?:jpg|jpeg|png|hdr|exr|webp|tga))@/gi)){
    const f=path.resolve(path.dirname(file),m[1])
    S.textures.add(f)
    if(!await existsFile(f)){S.missingTex++;fail(file,`texture ${m[1]} missing`)}
  }
  S.fails+=failures-before
  if(!quiet)console.log(`  ${path.relative(process.cwd(),file).padEnd(48)} ${String(prims.size).padStart(6)} prims ${failures===before?'ok':'FAIL '+(failures-before)}`)
}

for(const t of targets){
  const s=await stat(t)
  const files=s.isDirectory()?(await readdir(t,{recursive:true})).filter(f=>f.endsWith('.usda')).map(f=>path.join(t,f)):[t]
  files.sort()
  for(const f of files)await check(f)
}
// route extents (route.json) against what the layers hold
const rows=[]
for(const S of routeStats.values()){
  let extent=null,note=''
  try{
    const r=JSON.parse(await readFile(path.join('export/real',S.route,'route.json'),'utf8'))
    extent=r.extent
    const pad=2500
    const inside=[0,1].every(j=>S.bbox[j]>=extent[j]-pad&&S.bbox[j+3]<=extent[j+3]+pad)
    note=inside?'within route box +2.5 km':'OUTSIDE route box +2.5 km'
    if(!inside){failures++;console.log(`  FAIL ${S.route}: geometry box ${S.bbox.map(v=>v.toFixed(0))} vs route ${extent}`)}
  }catch{}
  rows.push({...S,extent,note})
}
if(table){
  console.log('\n| route | layers | MB (usda) | meshes | triangles | instancers | instances | prototype refs | collision meshes | classes (labelled items) | textures (missing) | refs (bad) | units/upAxis | bbox X×Y×Z m | problems |')
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
  for(const r of rows){
    const sem=[...r.semantics].sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${v}`).join(', ')
    const b=r.bbox
    console.log(`| ${r.route} | ${r.layers} | ${(r.bytes/1048576).toFixed(0)} | ${r.meshes} | ${r.triangles} | ${r.instancers} | ${r.instances} | ${r.prototypes} | ${r.collision} | ${sem}${r.unlabelled?`; UNLABELLED ${r.unlabelled}`:''} | ${r.textures.size} (${r.missingTex}) | ${r.refs} (${r.badRefs}) | ${r.upAxis?'m, Z':'BAD'} | ${b[3]>b[0]?`${(b[3]-b[0]).toFixed(0)}×${(b[4]-b[1]).toFixed(0)}×${(b[5]-b[2]).toFixed(0)}`:'-'} ${r.note} | ${r.fails} |`)
  }
}
if(failures)console.log(`${failures} problem(s) in ${checked} layer(s)`)
else console.log(`OK: ${checked} layer(s) passed`)
process.exit(failures?1:0)
