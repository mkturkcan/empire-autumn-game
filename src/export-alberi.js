// Trees for the USD export of the real roads (export-real.js): the meshes of
// chioma.js in the forms the tree shader gives them, and their colours. The
// shader mixes every leaf from a seed, the autumn code of its tree and its
// place in the crown; USD knows pictures only. So each species is baked once
// per autumn colour, by the functions of the game itself, in four tones from
// the shaded core of a crown to its sunlit top. A leaf also passes light on:
// what the shader adds for that goes into the picture, because a plain USD
// material reflects and nothing else.
import * as T from 'three'
import {crownGLSL,chiomaFrag} from './fogliame.js'
import {aghiGLSL,posa,varieta,PINO} from './aghi.js'

const {abs,min,max,floor,round,sqrt,hypot,sin,cos,PI}=Math
const fr=x=>x-floor(x),sat=x=>min(1,max(0,x)),sstep=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}

// The meshes of nature.js by kind. Two still carry the names of an older road:
// 'Fir' is the hemlock and white pine, 'Cypress' the balsam fir and red spruce.
export const SLOTS=['Oak','Maple','Birch','Fir','Cypress']
// slot -> species, the second one shares the mesh and its row of the atlas
export const SPECIES=[['red_oak','american_beech'],['sugar_maple','red_maple'],['paper_birch','quaking_aspen'],['eastern_hemlock','eastern_white_pine'],['balsam_fir','red_spruce']]
export const speciesOf=(slot,alt)=>SPECIES[slot][alt]
// species number of the shader (vTree.x), height of the mesh, foot of the crown
const number=(slot,alt)=>slot<3?slot*2+alt:slot+3+2*alt
const HEIGHT=[17,17.4,20.3,20.5,14.9]
const NOSHADE='bool primvars:doNotCastShadows = 1 (\n                interpolation = "constant"\n            )'
const PICK=1.37 // stands for the hash of a tree where a prototype needs one
// Bark as the game draws it (vegetation.js levels every scan to its own mean,
// relief and shade take their part): scan, its linear mean, the wanted mean.
const BARK={red_oak:['bark_brown_02',[.129,.106,.064],[.096,.078,.047]],american_beech:['japanese_zelkova_bark',[.334,.238,.162],[.153,.142,.133]],
  sugar_maple:['tree_bark_03',[.287,.254,.155],[.138,.122,.075]],red_maple:['trident_maple_bark',[.078,.047,.025],[.113,.089,.071]],
  paper_birch:['sakura_bark',[.206,.144,.101],[.46,.45,.42]],quaking_aspen:['sakura_bark',[.206,.144,.101],[.325,.357,.29]],
  eastern_hemlock:['bark_willow',[.057,.038,.025],[.097,.064,.042]],eastern_white_pine:['pine_bark',[.139,.089,.054],[.1,.064,.039]],balsam_fir:['knotted_pine_bark',[.075,.059,.033],[.112,.105,.09]],red_spruce:['knotted_pine_bark',[.075,.059,.033],[.105,.082,.062]]}
const SILVER=[.3,.295,.28] // the wood of dead trees
// The air of a clear October day as the game mixes it (light.js, airReal): the
// share it lays over what lies D metres off, in green. Most of it hangs low and
// halves every 240 m of height, so a hill over the Hudson stands in more haze
// than one three times as far off at Haines Falls. A stage has no air, so far
// land and far trees carry it in their colour, in seven steps.
const denser=(a,b)=>{a=max(a/350,-1.2);b=max(b/350,-1.2);const d=b-a;return abs(d)<.03?Math.exp(-.5*(a+b)):(Math.exp(-a)-Math.exp(-b))/d}
const STEP=[.065,.105,.16,.24,.37,.52,.7]
export const airStep=(D,y0,y1)=>{
  const p=D-40*(1-Math.exp(-D/40)),g=1-Math.exp(-1.2e-5*p-.00007*denser(y0,y1)*p-.00005*min(p,350))
  let k=0;while(k<6&&g>(STEP[k]+STEP[k+1])/2)k++
  return k+1
}
// The share per channel, and the colour of the air as the surface that would look
// like it: beside the sun and away from it a dark blue, toward the sun a pale one
// (measured on the hills of NY 23A, NY 218 and NY 86). LAND: the same for ground,
// which on that side slopes away from the light; the middle one holds for all sides.
const share=k=>[.78,1,1.5].map(e=>1-(1-STEP[k-1])**e),VEIL=[[.5,.68,.95],[1.1,1.25,1.4]],LAND=[[.55,.72,1],[.9,1.1,1.4],[.85,1,1.25]]
export const inAir=(c,k,side)=>{const s=share(k);return c.map((v,j)=>min(.95,v*(1-s[j])+LAND[side][j]*s[j]))}
// How light falls on a far crown: what is left of its colour deep under others,
// what its open top gets on top of that, the curve between the two, and a dye.
// 0 like the cards close by; 1 a crown on the flat, seen down to its foot; on a
// slope only the caps show, 2 beside the sun, 3 against it, where leaves glow.
const CAPS=[null,[[.28,.62,.9],[1,1.2,1.25]],[[.08,.57,1.1],[1,1.4,1.5]],[[.12,.75,.6],[1,1.4,1.5]]]

// ---- autumn colour of a tree: hue in sixths, r browned, v one that burns
const STEPS=6
export function lookOf(slot,code,pick){
  if(code>=.4491)return 'snag'
  const q=max(0,code)*17.7778
  if(slot>2)return q>=7?'dead':'evergreen'
  if(q>=7)return 'bare'
  const h=min(1,fr(q)*1.0204),hue=round(h*STEPS),brown=floor(q)/7>.35
  return 'h'+round(hue/STEPS*100)+(brown?'r':hue>1&&fr(pick*7.31)>.87?'v':'')
}
// A tree hash that gives the shader the wanted vividness, mutedness, dry leaves.
const hash=(()=>{const memo={};return (vivid,mute,dry)=>memo[[vivid,mute,dry]]??=(()=>{let b=0,e=9;for(let i=1;i<4e3;i++){const t=i/4e3,d=abs(sstep(.8,.93,fr(t*7.31))-vivid)*3+abs(fr(t*3.77)-mute)+abs(fr(t*5.13)-dry);if(d<e){e=d;b=t}}return b})()})()
function autumn(look){
  const m=look.match(/^h(\d+)([rv]?)$/);if(!m)return {code:0,tree:.37,loss:0}
  const h=+m[1]/100,k=round(h*STEPS),r=m[2]==='r'
  return {code:((r?5:0)+min(.999,h)*.98)/17.7778,tree:m[2]==='v'?hash(1,.5,.1):hash(0,[.2,.65,.4][k%3],r?.6:.3),loss:r?.3:0}
}

// ---- baking on the graphics card
const functionOf=(name,text=crownGLSL)=>{
  const i=text.search(new RegExp('vec3 '+name+'\\('));if(i<0)throw Error('the tree shader has no '+name+' any more')
  for(let k=text.indexOf('{',i),d=0;;k++){if(text[k]==='{')d++;else if(text[k]==='}'&&!--d)return text.slice(i,k+1)}
}
// wood of bare crowns, of birch and aspen, of the rest
const STEMS=(chiomaFrag.match(/naked\?(vec3\([^)]*\)):sp>3\.5&&!conif\?(vec3\([^)]*\)):(vec3\([^)]*\))/)??[0,'vec3(.205,.175,.15)','vec3(.21,.17,.15)','vec3(.17,.145,.125)']).slice(1)
export const fragment=()=>/*glsl*/`
precision highp float;precision highp sampler2D;
uniform sampler2D atlas,relief;
uniform vec4 cell,twig; // species and bare twigs: lower left corner and size in the atlas
uniform vec4 who;       // species, autumn code, hash of the tree, leaves already down
uniform vec2 size;
uniform int what,blocks,twigFrom; // 0 colour 1 cover 2 relief; tones above each other
uniform bool far,naked,dead;
uniform vec3 airKeep,airAdd,open; // haze; light on a far crown: core, top, curve
out vec4 o;
float sat(float x){return clamp(x,0.,1.);}
${['leafHue','leafPigment'].map(n=>functionOf(n)).join('\n')}
${functionOf('aghiTinta',aghiGLSL)}
// leafLight and crownLight of fogliame.js for a leaf in the sun, as the colour
// a plain surface would need to look the same
vec3 seen(vec3 rho,float inner){
  vec3 tau=rho*mix(vec3(1.),rho/max(1e-4,max(rho.r,max(rho.g,rho.b))),.6)*.9,w=min(rho+tau,vec3(.96)),many=.55*w/(1.-.55*w);
  vec3 c=min((.45*rho*mix(.12,1.,smoothstep(.1,.72,inner))+.39*(.4+.6*inner)*w*(many+.12))/.6,vec3(.92));
  // the tone curve of the game deepens saturated colours; measured on pictures
  return .5*pow(c*vec3(1.,.88,.9)/.5,vec3(1.2));
}
vec3 colour(vec4 fa,vec4 fb,float tone,bool twigs){
  float sp=who.x,wood=smoothstep(.5,.62,fa.b),ramp=min(1.,fa.b*2.5),turned=0.,a=1.,expo=tone,top=tone,inner=naked?mix(fb.b,1.,.6):fb.b;
  if(sp>5.5){
    // needles as aghi.js mixes them; a brush of them throws back a third more toward the
    // light than a sheet of the same colour
    a=far?fb.a:tone;expo=smoothstep(0.,.7,a);
    vec3 c=aghiTinta(sp<6.5?0.:sp<7.5?2.:sp<8.5?1.:3.,fa.r,expo,far?.06:.5*(1.-smoothstep(.05,.3,tone)),who.z);
    float al=2.*fa.g;c*=mix(al*.55,al*1.08,sat(al))*(.75+.6*(far?.7:fb.b))*1.3;
    c=mix(c,mix(vec3(.1,.078,.06)*(.5+fa.g*1.3),vec3(.2,.225,.175)*(.35+fa.g*.9),smoothstep(.56,.72,fa.g)),wood);
    if(far)c*=mix(open.y>0.?.75:.42,1.,smoothstep(0.,.6,a));
    return c;
  }
  if(far){a=naked?mix(fb.a,1.,.72):fb.a;expo=smoothstep(0.,.72,a);inner=naked?.92:.8;}
  vec3 c=leafPigment(sp,who.y,fa.r,ramp,expo,top,.5,who.z,far?0.:1.,turned);
  float al=2.*fa.g;
  c*=al*(far?1.1:1.);
  c=min(c,vec3(.55));
  c=seen(c,inner);
  // In front light a crown shows what its leaves throw back, against the light
  // what they let through. One colour has to do for both: a little under the
  // glow of the second, and browned trees nearer to their rust.
  if(!far&&!naked)c=min(c*(who.y>.2?vec3(.91,1.08,.76):vec3(1.24,1.21,.84)),vec3(.95));
  vec3 stem=(naked?1.1*${STEMS[0]}:sp>3.5?${STEMS[1]}:${STEMS[2]})*(.5+fa.g)*mix(.6,1.,inner);
  c=mix(c,stem,wood);
  if(far)c*=mix(open.y>0.?.75:.42,1.,smoothstep(0.,.6,a));
  return c;
}
void main(){
  vec2 p=gl_FragCoord.xy/size;float n=float(blocks),b=min(floor(p.y*n),n-1.);
  bool twigs=int(b)>=twigFrom;
  vec4 area=twigs?twig:cell;
  vec2 c=vec2(p.x,p.y*n-b),q=vec2(.25,.25*n)/size;
  vec4 sum=vec4(0.);float cover=0.,lit=1.;
  // a crown in a far wood is a lit cap over its own shade: the more of it stands
  // above a point, the darker that is
  if(what==0&&open.y>0.){
    float over=0.;
    for(int i=0;i<4;i++){float h=c.y+(i==0?.06:i==1?.12:i==2?.19:.27);if(h<1.)over+=.25*min(1.,2.4*textureLod(atlas,area.xy+area.zw*vec2(clamp(c.x,0.,1.),h),3.).a);}
    lit=open.x+open.y*pow(max(1e-4,1.-over),open.z);
  }
  for(int i=0;i<4;i++){
    vec2 uv=area.xy+area.zw*clamp(c+q*vec2(i%2==0?-1.:1.,i<2?-1.:1.),0.,1.);
    vec4 fa=textureLod(atlas,uv,0.),fb=textureLod(relief,uv,0.);
    float tone=far?c.y:(b+.5)/float(min(blocks,twigFrom)),w=max(.004,fa.a);
    float gone=who.w*(.45+.55*tone),wood=fa.b;
    float keep=dead?step(.56,wood):wood<.5&&fa.r<gone?0.:1.;
    cover+=.25*fa.a*keep;
    if(what==0)sum+=vec4(colour(fa,fb,tone,twigs),1.)*w;
    else if(what==2){
      vec3 t=far?fb.rgb*2.-1.:vec3((fb.rg*2.-1.)*.8,0.);
      if(!far)t.z=sqrt(max(.05,1.-dot(t.xy,t.xy)));
      sum+=vec4(normalize(t),1.)*w;
    }
  }
  // a leafless crown is no sheet: only some of its twigs, as grains of 6 cm
  if(what==1&&far&&naked){float h=fract(sin(dot(floor(gl_FragCoord.xy/1.5),vec2(12.9898,78.233)))*43758.5453);cover=smoothstep(h-.08,h+.08,cover*.72);}
  // Far off, mipmaps average leaves and gaps, and a fixed cut then thins the
  // crown out: gaps among leaves are filled up to a little below the cut.
  if(what==1&&!naked&&!dead)cover=max(cover,min(far?.25:.33,.85*textureLod(atlas,area.xy+area.zw*clamp(c,0.,1.),far?2.:3.).a)*(1.-.6*who.w));
  if(what==1)o=vec4(vec3(cover),1.);
  else if(what==2)o=vec4(normalize(sum.xyz)*.5+.5,1.);
  else{vec3 k=max(sum.rgb/sum.a,vec3(0.));if(airAdd.g>0.)k=mix(k,vec3(dot(k,vec3(.3,.59,.11))),.12)*lit*airKeep+airAdd;k=min(k,vec3(.95));o=vec4(mix(k*12.92,1.055*pow(k,vec3(1./2.4))-.055,step(.0031308,k)),1.);}
}`

// ctx: g, u (usd-writer), gen, constMat, scanSet, encode, canvas, libPrims,
// protoTris, made, treeMesh, helpers {attr, triangles, vertexNormals, pick,
// sheets}, toProtoLocal, libLooks, binding, leafMaps, farMaps
export function alberi(ctx){
  const {g,U,gen,constMat,scanSet,encode,canvas,libPrims,protoTris,made,treeMesh,toProtoLocal,libLooks,binding,writeProto}=ctx,{attr,triangles,vertexNormals,pick,sheets}=ctx.helpers
  const LODS=['full','middle'],airyOf=new Set()
  let quad=null
  const paint=async(w,h,set)=>{
    if(!quad){
      const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,vertexShader:'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment(),
        uniforms:Object.fromEntries(['atlas','relief','cell','twig','who','size','what','blocks','twigFrom','far','naked','dead','airKeep','airAdd','open'].map(k=>[k,{value:null}]))})
      quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);quad.frustumCulled=false
      const s=new T.Scene();s.add(quad);quad.userData.scene=s
    }
    const v=quad.material.uniforms;for(const k in v)v[k].value=null
    const full={twig:new T.Vector4(),blocks:1,twigFrom:99,far:false,naked:false,dead:false,what:0,airKeep:new T.Vector3(1,1,1),airAdd:new T.Vector3(),open:new T.Vector3(),size:new T.Vector2(w,h),...set};for(const k in full)v[k].value=full[k]
    const r=g.r,was=r.getRenderTarget(),rt=new T.WebGLRenderTarget(w,h,{depthBuffer:false}),px=new Uint8Array(w*h*4)
    r.setRenderTarget(rt);r.render(quad.userData.scene,new T.Camera());r.readRenderTargetPixels(rt,0,0,w,h,px);r.setRenderTarget(was);rt.dispose()
    const gl=r.getContext(),pr=r.properties.get(quad.material).currentProgram?.program
    if(!pr||!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error('leaf shader: '+(pr?gl.getProgramInfoLog(pr)+gl.getAttachedShaders(pr).map(s=>gl.getShaderInfoLog(s)).join('\n'):'no program'))
    const [c,x]=canvas(w,h),d=x.createImageData(w,h);for(let y=0;y<h;y++)d.data.set(px.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4)
    x.putImageData(d,0,0);return encode(c,'image/jpeg',set.what?.92:.87)
  }
  const V4=(...a)=>new T.Vector4(...a),TWIG=V4(.5,0,.5,.2)

  // ---- colours. Near: a cell of the spray atlas in four tones, of a needle tree the four
  // cells of its row (shoots, boughs, dead twigs)
  const near=async(slot,alt,look)=>{
    const sp=speciesOf(slot,alt),key=`foglie_${look}_${sp}`;if(ctx.materials.has(key))return key
    const {code,tree,loss}=autumn(look),bare=look==='bare',dead=look==='dead',maps=ctx.leafMaps()
    const set={atlas:maps.foglie.value,relief:maps.foglieN.value,cell:bare?TWIG:V4(.5*(slot<4?alt:0),(4-slot)/5,.5,.2),twig:TWIG,who:V4(number(slot,alt),code,tree,loss),naked:bare,dead,blocks:bare?1:4,twigFrom:99}
    const w=1024,h=bare?256:1024,of=bare?'rami':sp
    return constMat(key,{diffuse:await gen(key+'.jpg',()=>paint(w,h,{...set,what:0})),opacity:await gen(`foglie_a_${of}${loss?'_rada':dead?'_secca':''}.jpg`,()=>paint(w,h,{...set,what:1})),normal:await gen(`foglie_n_${of}.jpg`,()=>paint(w,h,{...set,what:2})),
      cutout:.44,roughness:.9,sheen:0,twoSided:true,translucency:.3,subsurface:'thin leaf; the light it passes on is already in the colour',note:`leaf sprays of the game (tools/foglie.mjs), ${sp.replace(/_/g,' ')}, colours mixed by the tree shader (src/fogliame.js), four tones from the core of the crown to its top`})
  }
  // Far: the tiles of a species in the atlas of whole crowns, with their relief.
  // air: ten times the way light falls (CAPS) and the step of the haze
  const hazy=air=>{const p=floor(air/10),s=share(air%10),[open,dye]=CAPS[p]??[[0,0,0],[1,1,1]];return {airKeep:new T.Vector3(...s.map((v,j)=>(1-v)*dye[j])),airAdd:new T.Vector3(...s.map((v,j)=>v*VEIL[p===3?1:0][j])),open:new T.Vector3(...open)}}
  const farLook=async(slot,alt,look,air=0)=>{
    const sp=speciesOf(slot,alt),key=`chiome_${look}_${sp}${air?'_d'+air:''}`;if(ctx.materials.has(key))return key
    const {code,tree}=autumn(look),bare=look==='bare',maps=ctx.farMaps(),con=slot>2
    const set={atlas:maps.colour,relief:maps.normal,cell:V4(.5*alt,(7-slot-(bare?5:0))/8,.5,.125),who:V4(number(slot,alt),code,tree,0),far:true,naked:bare,...(air?hazy(air):{})},w=con?1024:768,h=con?512:384,of=sp+(bare?'_rami':'')
    return constMat(key,{diffuse:await gen(key+'.jpg',()=>paint(w,h,{...set,what:0})),opacity:await gen(`chiome_a_${of}.jpg`,()=>paint(w,h,{...set,what:1})),...(air?{}:{normal:await gen(`chiome_n_${of}.jpg`,()=>paint(w,h,{...set,what:2}))}),
      cutout:bare?.62:.34,roughness:.9,sheen:0,twoSided:true,translucency:.2,note:`whole crowns of the game, ${sp.replace(/_/g,' ')}, colours mixed by the tree shader${air?', under the air of the distance':''}`})
  }

  // ---- meshes. Bole girth of a middling tree (vegetation.js thins every stem
  // on its own).
  const slender=(P,info,slot,girth=.62)=>{
    const r0=[.36,.3,.17,.3,.3][slot],top=[12.6,13.8,19.4,20.5,20.5][slot],out=new Float32Array(P)
    for(let i=0;i<P.length/3;i++){
      const x=P[i*3],y=max(0,P[i*3+1]),z=P[i*3+2],rad=hypot(x,z),rt=r0*(1-.85*min(1,y/top))*(1+.5*Math.exp(-y/.2)),stem=info[i*4]<1.5&&info[i*4+3]<1e-4,sb=stem?sstep(.1,.6,P[i*3+1]):1
      const q=rad>1e-4?(1-girth)*min(rad,rt)/rad:0,a=x*girth+(x-x*q-x*girth)*sb,b=z*girth+(z-z*q-z*girth)*sb
      out[i*3]=a;out[i*3+2]=b
    }
    return out
  }
  // forms: '' | bare | young (a sapling) | snag4 snag7 (stem broken off at
  // that height) | v0..v15 (needle trees, aghi.js) | mat (fir dwarfed at the treeline)
  const base=(slot,alt,lod,form)=>{
    const sp=speciesOf(slot,alt),name=`Base_${sp}_${lod}${form?'_'+form:''}`;if(made.has(name))return name
    made.add(name)
    if(slot>2)return needle(slot,alt,lod,form,name)
    const gg=treeMesh[SLOTS[slot]][lod],a=gg.attributes,P0=attr(a.position,3),N=attr(a.normal,3),uv=attr(a.uv,2),info=attr(a.info,4),lato=a.lato?attr(a.lato,3):null,I=triangles(gg),n=P0.length/3
    const card=i=>info[i*4]>1.5,limb=i=>info[i*4+3]>1e-4,bare=form==='bare',young=form==='young'?.85:0,stub=/^snag/.test(form)?+form.slice(4):0,H=HEIGHT[slot],low=slot<3?.24:.02
    // a spray hangs on its socket (hub), the root of its twig
    const hub=new Float32Array(P0);if(lato)for(let i=0;i<n*3;i++)hub[i]-=lato[i]
    let P=new Float32Array(P0)
    const put=(A,i,q)=>{A[i*3]=q[0];A[i*3+1]=q[1];A[i*3+2]=q[2]}
    for(let i=0;i<n;i++){
      // sprays of a bare crown a little longer; those of a sapling full size and strewn
      if(card(i)&&lato&&(bare||young)){
        const k=bare?1.12:1+young,one=fr((info[i*4+2]-.9)*36.7+PICK),stray=young?[2.6*(fr(one*17.3)-.5),2.2*(fr(one*29.1)-.5),2.6*(fr(one*41.7)-.5)]:[0,0,0]
        for(let j=0;j<3;j++)P[i*3+j]=hub[i*3+j]+stray[j]*young+(P[i*3+j]-hub[i*3+j])*k
      }
      if(young){const side=P[i*3];P[i*3]*=1-.3*young+.035*young*side;P[i*3+2]*=1-.3*young+.035*young*side;P[i*3+1]=P[i*3+1]*(1-young)+(P[i*3+1]-3.5)*1.24*young}
    }
    P=slender(P,info,slot,young?.5:.62)
    // cards of one spray: corners that share triangles
    const boss=Int32Array.from({length:n},(_,i)=>i),root=i=>{while(boss[i]!==i)i=boss[i]=boss[boss[i]];return i},leaf=[],wood=[]
    for(let t=0;t<I.length/3;t++){
      const [p,q,r]=[I[t*3],I[t*3+1],I[t*3+2]]
      if(card(p)){leaf.push(t);const b=root(p);boss[root(q)]=b;boss[root(r)]=b}
      else if(!stub||!limb(p)&&!limb(q)&&!limb(r)&&min(P[p*3+1],P[q*3+1],P[r*3+1])<stub)wood.push(t)
    }
    if(stub)for(let i=0;i<n;i++)if(!card(i)&&P[i*3+1]>stub)P[i*3+1]=stub+.35*fr(i*.618)
    const tone=new Map(),drop=new Set()
    if(!stub){
      const sums=new Map()
      for(let i=0;i<n;i++)if(card(i)){
        const k=root(i),s=sums.get(k)??sums.set(k,{x:0,n:0,z:info[i*4+2]}).get(k),expo=sstep(0,.72,info[i*4+1]),top=sat((P[i*3+1]/H-low)/(1-low))
        s.x+=.62*expo+.38*top;s.n++
      }
      for(const [k,s] of sums){
        // which sprays the shader leaves away: hash in info.z and the tree's own
        const one=fr((s.z-.9)*36.7+PICK)
        if(bare&&one>.3||young&&one<.86*young)drop.add(k)
        tone.set(k,sat(s.x/s.n+.22*(fr(k*.7548777)-.5)))
      }
    }
    // the picture of a species holds its tones one above the other
    const st=turned(uv,P0,info,n)
    for(let i=0;i<n;i++)if(card(i)){
      const lu=fr(min(.99999,uv[i*2])*2),lv=fr(min(.99999,uv[i*2+1])*5),k=root(i)
      if(bare){st[i*2]=lu;st[i*2+1]=lv;continue}
      const b=min(3,floor((tone.get(k)??.5)*4))
      st[i*2]=lu;st[i*2+1]=(b+lv)/4
    }
    return write(name,slot,P,N??vertexNormals(P,I),st,I,wood,stub?[]:leaf.filter(t=>!drop.has(root(I[t*3]))),root)
  }
  const write=(name,slot,P,N,st,I,wood,kept,root)=>{
    const Pz=toProtoLocal(P),Nz=toProtoLocal(N)
    // Real crowns let part of the sun through to the road. A cut-out sheet is all
    // or nothing, so a share of the sprays casts no shadow: a mesh of its own.
    const share=slot<3?.85:.6,light=t=>fr(root(I[t*3])*.6180339+.31)<share,airy=kept.filter(light),solid=kept.filter(t=>!light(t))
    const skin=l=>{const f=pick(Pz,I,l,[[Nz,3],[st,2]]);return sheets(f.points,f.extra[0],f.extra[1],f.indices,.002,slot<3?[.2,.15,1]:[.3,.2,1])}
    if(airy.length){
      const f=skin(airy);airyOf.add(name)
      libPrims.push(U.mesh2(name+'_airy',{points:f.points,normals:f.normals,st:f.st,indices:f.indices,kp:1e3,kn:1e2,kt:2e3,attrs:[NOSHADE]},1).replace(/def Mesh/,'class Mesh'))
    }
    const w=pick(Pz,I,wood,[[Nz,3],[st,2]]),two=solid.length?skin(solid):{points:new Float32Array(),normals:new Float32Array(),st:new Float32Array(),indices:[]}
    const nw=w.points.length/3,join=(p,q)=>{const o=new Float32Array(p.length+q.length);o.set(p);o.set(q,p.length);return o},ix=new Uint32Array(w.indices.length+two.indices.length)
    ix.set(w.indices);two.indices.forEach((v,i)=>ix[w.indices.length+i]=v+nw)
    libPrims.push(U.mesh2(name,{points:join(w.points,two.points),normals:join(w.extra[0],two.normals),st:join(w.extra[1],two.st),indices:ix,kp:1e3,kn:1e2,kt:2e3,
      subsets:[{name:'Bark',faces:wood.map((_,i)=>i)},{name:'Leaves',faces:Array.from({length:solid.length*2},(_,i)=>wood.length+i)}]},1).replace(/def Mesh/,'class Mesh'))
    protoTris.set(name,ix.length/3+airy.length*2);return name
  }
  // round a bole u runs from 0 to 1 (vegetation.js lays it out in metres): as many turns of bark as fit
  const turned=(uv,P,info,n)=>{
    const st=new Float32Array(uv),bole=i=>info[i*4]<1.5&&info[i*4+3]<1e-4;let low=1e9,r=0,k=0
    for(let i=0;i<n;i++)if(bole(i))low=min(low,P[i*3+1])
    for(let i=0;i<n;i++)if(bole(i)&&P[i*3+1]<low+.05){r+=hypot(P[i*3],P[i*3+2]);k++}
    const m=max(1,round(2*PI*r/max(1,k)/.8));for(let i=0;i<n;i++)if(bole(i))st[i*2]*=m
    return st
  }
  // The needle trees: aghi.js puts every bough in its place. In the game a shoot turns to the
  // eye; a stage has many eyes, so here one lies in the plane of its bough and the next stands
  // across it, and a whole bough (middle mesh) is two sheets that cross.
  const needle=(slot,alt,lod,form,name)=>{
    const gg=treeMesh[SLOTS[slot]][lod],a=gg.attributes,uv=attr(a.uv,2),info=attr(a.info,4),num=attr(a.vento,4),P0=attr(a.position,3),I=triangles(gg),n=P0.length/3
    const v=form[0]==='v'?+form.slice(1):(slot-3)*8+4*alt,mat=form==='mat',stub=/^snag/.test(form)?+form.slice(4):0,card=i=>info[i*4]>1.5,limb=i=>info[i*4+3]>1e-4,cr=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]]
    const place=way=>posa(gg,slot,v,(o,s,i)=>(info[i*4]<2?way:floor(num[i*4+3]+way)%2)?cr(o,s):s,false,v,stub||99)
    const sheets=lod==='full'||stub?[place(0)]:[place(0),place(1)],P=[],N=[],st0=turned(uv,P0,info,n),st=[],J=[],wood=[],kept=[]
    sheets.forEach((q,h)=>{
      const o=h*n,at=q.pos;for(let i=0;i<n;i++){
        let x=at[i*3],y=at[i*3+1],z=at[i*3+2]
        // the stem under the ground, a pine no higher than the mesh: its foot stays
        // ice-blasted fir: no clear bole, a skirt on the ground, the side to the wind (+X) died back
        if(mat){y=max(0,y-.6)*1.2;const wide=1+.45*(1-sstep(2,10,y)),hy=sstep(.12,.45,y/15);x*=wide;z*=wide;x-=max(0,x)*.85*hy;x-=.25*hy*hy*hypot(x,z);y*=1-.12*hy}
        P.push(x,y,z);N.push(q.nor[i*3],q.nor[i*3+1],q.nor[i*3+2]);st.push(st0[i*2],st0[i*2+1])
      }
      for(let t=0;t<I.length/3;t++){
        const [i,j,k]=[I[t*3],I[t*3+1],I[t*3+2]];if(q.gone[i]||h&&!(info[i*4]<2&&card(i)))continue
        const c=J.length/3;if(card(i)){if(!stub)kept.push(c);else continue}else if(!stub||!limb(i)||at[i*3+1]<stub)wood.push(c);else continue
        J.push(i+o,j+o,k+o)
      }
    })
    // tones: the shaded core below, the open tips above (the picture has four of them)
    const boss=Int32Array.from({length:P.length/3},(_,i)=>i),root=i=>{while(boss[i]!==i)i=boss[i]=boss[boss[i]];return i},sums=new Map()
    for(const t of kept){const b=root(J[t*3]);boss[root(J[t*3+1])]=b;boss[root(J[t*3+2])]=b}
    for(let i=0;i<P.length/3;i++)if(card(i%n)){const k=root(i),s=sums.get(k)??sums.set(k,[0,0]).get(k);s[0]+=info[i%n*4+1];s[1]++}
    for(let i=0;i<P.length/3;i++)if(card(i%n)){const k=root(i),s=sums.get(k),b=min(3,floor(4*sat(s[0]/s[1]*1.25+.2*(fr(k*.7548777)-.5))));st[i*2]=fr(min(.99999,uv[i%n*2]+sheets[0].shift)*2);st[i*2+1]=(b+fr(min(.99999,uv[i%n*2+1])*5))/4}
    return write(name,slot,new Float32Array(P),new Float32Array(N),new Float32Array(st),new Uint32Array(J),wood,kept,root)
  }
  // One prototype per species, colour and form, with a "lod" variant.
  const formOf=(slot,look,pick,scale,code)=>look==='snag'?fr(pick*71.3)<.5?'snag4':'snag7':look==='bare'?'bare':slot===4&&scale<.22&&code>-.0002?'mat':slot>2?'v'+(v=>v===13?14:v&14)(varieta(slot,pick,scale,code)):scale<.5?'young':''
  const lodsOf=slot=>LODS.filter(l=>treeMesh[SLOTS[slot]]?.[l])
  const tree=async(slot,alt,look,form='')=>{
    const sp=speciesOf(slot,alt),name=`${sp}_${look}${form&&form!==look?'_'+form:''}`;if(made.has(name))return name
    made.add(name)
    const lods=lodsOf(slot),bases=lods.map(l=>base(slot,alt,l,form)),snag=look==='snag',leaf=snag?null:await near(slot,alt,look),dry=snag||look==='dead'
    const bark=scanSet(BARK[sp][0],{key:'bark_'+sp+(dry?'_dead':''),tint:BARK[sp][1].map((v,j)=>min(8,(dry?SILVER:BARK[sp][2])[j]/v)),tile:.8,disp:false}),bind=k=>`rel material:binding = <${binding(name,k)}>`
    libPrims.push(`    def Xform "${name}" (\n        kind = "component"\n        variants = {\n            string lod = "${lods[0]}"\n        }\n        prepend variantSets = "lod"\n${U.customData({species:sp,colour:look,...(form?{form}:{}),lodVariants:lods.join(',')},2)}    )\n    {\n`+
      `        variantSet "lod" = {\n${lods.map((l,i)=>`            "${l}" {\n                def Mesh "Tree" (\n                    prepend references = </Library/${bases[i]}>\n                )\n                {\n                }\n${leaf&&airyOf.has(bases[i])?`                def Mesh "Airy" (\n                    prepend references = </Library/${bases[i]}_airy>\n                )\n                {\n                }\n`:''}            }\n`).join('')}        }\n`+
      `        over "Tree" (\n            prepend apiSchemas = ["MaterialBindingAPI"]\n        )\n        {\n            over "Bark"\n            {\n                ${bind(bark)}\n            }\n${leaf?`            over "Leaves"\n            {\n                ${bind(leaf)}\n            }\n`:''}        }\n`+
      (leaf&&bases.some(b=>airyOf.has(b))?`        over "Airy" (\n            prepend apiSchemas = ["MaterialBindingAPI"]\n        )\n        {\n            ${bind(leaf)}\n        }\n`:'')+
      libLooks([bark,...(leaf?[leaf]:[])],2)+`    }\n`)
    return name
  }
  // ---- far trees: one card faces the road, which lies in +X, the other stands
  // across it. Who drives sees most trees ahead, at 45 to 85 degrees to that
  // side; there neither card is on edge, which would show as a dark strip.
  const card=async(slot,alt,look,col,air=0)=>{
    if(look==='snag'||look==='dead')look=slot<3?'bare':'evergreen'
    const sp=speciesOf(slot,alt),cols=slot<3?2:4,gx=col%cols,tall=slot===3&&alt?1+PINO:1,name=`Card_${sp}_${look}_${gx}${air?'_d'+air:''}`;if(made.has(name))return name
    made.add(name)
    // (crowns stand like domes, and leaves let the light through: whichever way the
    // sun comes, most of what one sees of them is lit. So the cards look up to it.
    // How far they lean to the road was measured on far hills. Against the sun the
    // light is painted already, and a lean would take a third of it once more (NY
    // 218): none up to haze step 2, half of it behind more air (NY 86))
    const key=await farLook(slot,alt,look,air),pts=[],st=[],nor=[],ix=[],u=[(gx+.012)/cols,(gx+.988)/cols],q=.55,side=air>32?[.1,0,.995]:air>30?[0,0,1]:air>9?[.2,0,.98]:[.3,0,.954]
    for(const back of [0,1])for(const across of [0,1]){
      const o=pts.length/3
      for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){const e=(i*2-1)*q*tall;pts.push(across?-e:0,across?0:e,j*tall-.0378*(tall-1));st.push(u[i],.012+.976*j);nor.push(...side)}
      // front sheet and back sheet, wound one way and the other
      ix.push(...(back?[o,o+2,o+1,o,o+3,o+2]:[o,o+1,o+2,o,o+2,o+3]))
    }
    // From the air two crossed cards look like folded paper. So the crown also
    // lies flat across the stem: that of a hardwood by its outline, the needles
    // of a conifer as eight-sided tiers. From below they keep the light of the cards.
    if(look!=='bare')for(const [z,r,v0,v1] of slot<3?[[.5,.5,.3,.985],[.77,.36,.3,.985]]:[[.2,.4,.08,.46],[.42,.28,.16,.5],[.64,.16,.24,.52]])for(const back of [0,1]){
      const o=pts.length/3,k=slot<3?4:8,wide=slot<3?.488:.26
      for(let i=0;i<k;i++){const a=(i+.5)/k*2*PI,e=slot<3?Math.SQRT2:1,x=cos(a)*e,y=sin(a)*e;pts.push(x*r*tall,y*r*tall,z*tall);st.push((gx+.5+x*wide)/cols,(v0+v1)/2+y*(v1-v0)/2);nor.push(...side)}
      for(let i=1;i<k-1;i++)ix.push(...(back?[o,o+i+1,o+i]:[o,o+i,o+i+1]))
    }
    writeProto(name,U.mesh2('Card',{points:pts,normals:nor,st,indices:ix,kt:1e5,kn:1e4,material:binding(name,key),attrs:[NOSHADE]},2),[key],{species:sp,impostor:1})
    protoTris.set(name,ix.length/3);return name
  }
  return {tree,card,formOf,lodsOf}
}
