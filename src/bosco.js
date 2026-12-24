// Pressed beech leaves, fir needles and loose mineral flakes. The incoming
// data are normal slopes, elevation and pigment indices, never display RGB.
import * as T from 'three'
import {binary} from './asset.js'
import {sgombera} from './sgombero.js'
import {frei,nur} from './frei.js'

export function parseBosco(buf){
  const h=new DataView(buf)
  if(h.getUint32(0)!==0x424f5331)throw Error('Missing floor strata')
  const w=h.getUint16(4,true),v=h.getUint16(6,true),layers=h.getUint16(8,true)
  if(w!==512||v!==512||layers!==2||w*v*layers*4+12!==buf.byteLength)
    throw Error('Wrong forest floor dimensions')
  const map=new T.DataArrayTexture(new Uint8Array(buf,12),w,v,layers)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.anisotropy=4
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.name='Bosco / Ghiaia • beds'
  map.needsUpdate=true
  return sgombera(map)
}
export async function boscoData(){
  const resource=await binary('./surface/bosco.bin')
  if(!resource.ok)throw Error('Missing forest floor')
  const file=await resource.arrayBuffer(),map=parseBosco(file),d=map.image.data
  if(d){map.image.data=d.slice();frei(file);nur(map.image.data)} // (without its head: then the picture alone has it)
  return map
}

// Project the bed along two slanted axes to keep a usable horizontal
// footprint even on steep cuts. A small parallax correction is only
// affordable and visible for the first few metres on both banks.
export const grainGLSL=/*glsl*/`
uniform highp sampler2DArray bosco;
vec4 bedGrains(vec3 p,vec3 n,vec3 view,vec2 warp,float dist,float layer,out vec3 bend){
  vec3 u=vec3(.937,.436,.278);
  vec3 v=vec3(-.278,.16,.937);
  vec2 tex=.574713*vec2(dot(p,u),dot(p,v))+warp;
  vec2 dx=dFdx(tex),dy=dFdy(tex);
  u-=n*dot(u,n);
  v-=n*dot(v,n);
  vec4 crest=textureGrad(bosco,vec3(tex,layer),dx,dy);
  float nearWeight=1.-smoothstep(4.,12.5,dist);
  if(nearWeight>.001){
    vec2 shift=vec2(dot(u,view),dot(v,view))*(.011/ max(.288,dot(n,view)));
    tex+=shift*((crest.b-.46)*nearWeight);
    vec4 resolved=textureGrad(bosco,vec3(tex,layer),dx,dy);
    crest=mix(crest,resolved,.744);
  }
  bend=(crest.x-.5)*u+(crest.y-.5)*v;
  return crest;
}
`

// The one autumn palette: near sprays and impostors (vegetation.js, per-tree
// scatter.js fallCode) and the far hillside canopy (fallMosaic, crinale.js
// fallCanopy) draw the same classes in the same shares, so the forest has
// no colour seam where the trees end and the terrain carries the canopy.
export const fallHueGLSL=/*glsl*/`
vec3 autumnHue(float h){
  // Field albedos of October canopy, a little below paint-chip chroma:
  // lime, gold (birch, beech, sugar maple), orange, scarlet, crimson.
  vec3 c=mix(vec3(.44,.5,.15),vec3(.8,.62,.13),smoothstep(.08,.3,h));
  c=mix(c,vec3(.79,.4,.1),smoothstep(.38,.62,h));
  c=mix(c,vec3(.64,.16,.07),smoothstep(.63,.84,h));
  return mix(c,vec3(.44,.08,.07),smoothstep(.85,1.,h));
}
`
export const fallMosaicGLSL=fallHueGLSL+/*glsl*/`
vec3 oakRust(float h){return mix(mix(vec3(.52,.3,.11),vec3(.43,.19,.08),h),autumnHue(h),.3);}
// One crown of the mosaic: r picks the class, s varies it. past/green/pine
// are the stand's shares of bare, late-green and conifer crowns.
vec3 fallCrown(float r,float s,float past,float green,float pine){
  if(r<pine)return mix(vec3(.11,.17,.1),vec3(.15,.2,.11),s)*.62;
  r=(r-pine)/max(.001,1.-pine);
  if(r<past)return mix(vec3(.31,.27,.24),vec3(.36,.29,.22),s);
  if(r<past+green)return autumnHue(.04+.14*s);
  r=(r-past-green)/max(.001,1.-past-green);
  if(r<.45)return autumnHue(.28+.16*s);
  if(r<.7)return autumnHue(.48+.16*s);
  if(r<.92)return oakRust(.42+.24*s);
  return autumnHue(.7+.25*s);
}
vec3 fallMean(float past,float green,float pine){
  vec3 leaf=.45*autumnHue(.36)+.25*autumnHue(.56)+.22*oakRust(.54)+.08*autumnHue(.82);
  vec3 c=mix(mix(leaf,autumnHue(.11),green/max(.001,1.-past)),vec3(.33,.28,.23),past);
  return mix(c,vec3(.13,.185,.105)*.62,pine);
}
// Far canopy: ~7 m crowns on a warped grid (no lattice shows), each its own
// class, domed and shadowed in the gaps between crowns, resolving to the
// stand mean where a crown falls under a few pixels.
vec3 fallMosaic(vec2 xz,float past,float green,float pine,vec3 sunDir){
  vec2 g=xz*.14+(texture2D(fields,xz*.019+vec2(.41,.83)).rg-.5)*2.4;
  vec2 id=floor(g),f=fract(g)-.5;
  float r=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453),s=fract(r*71.37+.31);
  float rad=length(f+.12*(vec2(s,fract(s*9.1))-.5));
  float dome=(1.-.6*smoothstep(.3,.56,rad))*(1.+.45*dot(f,normalize(sunDir.xz+1e-4)));
  float w=1.-smoothstep(.25,.75,length(fwidth(g)));
  return mix(fallMean(past,green,pine)*.86,fallCrown(r,s,past,green,pine)*dome,w);
}
`
export const forestGLSL=grainGLSL+/*glsl*/`
// Botanical indices follow the duff height. Unbroken gravel and moss
// strands stay on the same sediment layer as the surface shading.
void duff(inout vec3 col,inout vec3 slope,vec3 p,vec3 normal,vec3 view,
          vec4 mass,vec4 cut,float dist,float forestCover,float weight){
  vec3 stones,stems;
  vec4 mica=bedGrains(p,normal,view,(mass.ba-.5)*.19,dist,1.,stones);
  vec4 bark=bedGrains(p,normal,view,(mass.ga-.5)*.19,dist,0.,stems);
  // October: the pressed blades are this season's maple, birch and oak
  // fall over darker older duff; the cupped hollows hold bronze bracken.
  float warm=smoothstep(.47,.72,bark.a);
  float cup=1.-smoothstep(.078,.207,bark.a);
  float loam=smoothstep(.243,.596,bark.a)*(1.-warm);
  vec3 oldLeaf=mix(vec3(.3,.13,.055),vec3(.62,.4,.12),sat(1.47*mass.r-.23));
  oldLeaf=mix(oldLeaf,vec3(.5,.11,.05),smoothstep(.62,.8,mass.b)*.7);
  vec3 fern=mix(vec3(.2,.12,.05),vec3(.42,.27,.1),mass.g);
  vec3 clay=mix(vec3(.176,.144,.097),vec3(.398,.328,.221),cut.g);
  vec3 litter=mix(vec3(.136,.117,.072),clay,loam);
  litter=mix(litter,fern,cup);
  litter=mix(litter,oldLeaf,warm);
  // A cool, sun-bleached edge on a few of the cleft faces.
  vec3 mineral=mix(vec3(.198,.175,.138),vec3(.462,.469,.443),mica.a);
  mineral*=.86+.25*mass.b;
  vec3 pigment=mix(mineral,litter,forestCover);
  float height=mix(mica.b-.504,bark.b-.456,forestCover);
  float intensity=mix(.427,.468,forestCover);
  vec3 base=mix(col,pigment,intensity);
  vec3 pigmentHi=base*(1.+1.027*height)+max(0.,height)*vec3(.08,.071,.061);
  col=mix(col,pigmentHi,weight);
  slope+=mix(stones,stems,forestCover)*weight*1.34;
}
`
