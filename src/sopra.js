import * as T from 'three'
import {lookUp} from './lastra.js'
import {ventoGLSL} from './vento.js'
import {lite} from './leggero.js'

// Sopra (on top) • water before the lens: falling drops, splashes, the plumes behind the wheels. None of it may go through the averaging of the pictures, which wipes
// out what lives for one frame. The programs are the same on every machine, they ask behind() what stands there and end with before(); only the way in differs:
//   the light game  draws it onto the finished picture, in the very pass that the film has just drawn (optics.js show). A layer would be a target as large as the
//                   picture, cleared, filled, stored and read again. Each pixel becomes what the film would have made of its light with the water before it.
//   the full game   has that layer (pioggia.js near). Its film pass lays it over the picture before glare, lens and grain come (rainSheets in pioggia.js).
//
// What such a program takes from the film pass. (three lists a program's values at its first picture, and what comes later never arrives: hence join() before
// anything is drawn, renderer.js. For a while the drops were joined with the first shower: they fell without light and without depth, and nobody saw one.)
export const frame=['meter','gustMap','exposure','autoKey','keyShift','autoStrength','autoLow','autoHigh','gustS','gustC','accumulated','lensClip','displayPixel','whiteBalance','rainTone','rainLens','gustK','vignette','plate']
export const blend={transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,...lite?
  {blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor}:
  {blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}}
// How far the stop opens (m: what the meter has seen, optics.js). As the eye does, it makes good three quarters of what the light is short of. In deep shade, below a closed wood or in
// a gorge, a little more than that: with three quarters alone trunks, shrubs and grass were one dark mass there, and no photographer would have left it so.
export const gainGLSL=/*glsl*/`
  float gainOf(vec2 m){float d=autoKey+keyShift-m.r;return clamp(exp(d*autoStrength+.28*max(0.,d-1.35)),autoLow,autoHigh*(1.+.7*m.g));}
`
// For the corners, after dropLight (scroscio.js): the gain of the exposure at this moment, and what a drop shows of the sky.
export const moment=/*glsl*/`
  uniform float clock;
${lite?/*glsl*/`  uniform sampler2D meter;
  uniform float exposure,autoKey,keyShift,autoStrength,autoLow,autoHigh;
${gainGLSL}  float exposed(){return exposure*gainOf(textureLod(meter,vec2(.5),0.).rg);}
`:'  float exposed(){return 1.;} // (the film pass has it)\n'}  // A drop is a lens with the whole bright sky in it: before dark things a bright thread, before the sky it hardly shows.
  vec3 sky(){return mix(vec3(dot(bounce,vec3(.3,.59,.11))),bounce,.4)*(1.-.3*canopy);}
`
// How hard it rains at a place, from the eye and along its axes: the fronts that bend the trees (rainFront in pioggia.js). A sheet of rain leans with its fall, so it
// is read where its drops will land.
export const fronts=(lite?'':ventoGLSL)+/*glsl*/`
  uniform vec4 gustS,gustC;
${lite?'  uniform sampler2D gustMap;\n':''}  float front(vec3 C){
    vec2 l=vec2(dot(C,gustS.xyz)+gustS.w,dot(C,gustC.xyz)+gustC.w);
    return ${lite?'smoothstep(.36,.68,textureLod(gustMap,l*vec2(.0105,.0052)+vec2(.31,.17),0.).r*.62+textureLod(gustMap,l*vec2(.034,.021)+.73,0.).g*.38)':'ventoGust(ventoSheet(ventoTL(l),0.,0.,16.).z)'};
  }
`
// For the pixels. keyed: the program has keyLight already.
export const over=keyed=>/*glsl*/`
  uniform vec4 rainTone,rainLens;
  uniform float gustK;
${keyed?'':'  uniform vec3 keyLight;\n'}  const vec3 LUM=vec3(.3,.59,.11);
${lite?/*glsl*/`  uniform highp sampler2D accumulated;
  uniform vec2 lensClip,displayPixel;
  uniform vec3 whiteBalance;
  uniform float vignette;
${lookUp}
  vec4 behind(){return texelFetch(accumulated,ivec2(gl_FragCoord.xy),0);}
  float depthOf(float a){float z=1.-a*a*.3156167;return lensClip.x/max(1e-6,1.-z+z*lensClip.x/lensClip.y);}
  float bright(vec3 c){return smoothstep(.6,2.1,dot(c,LUM)/(dot(rainTone.rgb,LUM)+1e-4));}
  // How much of a falling drop is left to see before it: little before the sky, mist or shining water.
  float pale(vec3 c){return 1.-.93*smoothstep(.4,1.35,dot(c,LUM)/(dot(rainTone.rgb,LUM)+1e-4));}
  // c: what is there; a: how much of it the water covers, tone: with what; water: the light it throws; gain: of the exposure.
  vec4 before(vec3 c,float a,vec3 tone,vec3 water,float gain){
    c=clamp(c,vec3(0.),vec3(60.));
    vec2 off=gl_FragCoord.xy*displayPixel-.5;
    vec3 g=whiteBalance*(gain*(1.033-vignette*dot(off,off)));
    return vec4(max(developed((mix(c,tone,a)+water)*g,0.)-developed(c*g,0.)*(1.-a),vec3(0.)),a);
  }
`:/*glsl*/`  uniform highp sampler2D seen;
  uniform vec2 lens;
  vec4 behind(){return texelFetch(seen,ivec2(gl_FragCoord.xy),0);}
  float depthOf(float a){float z=1.-a*a*.3156167;return lens.x/max(1e-6,1.-z+z*lens.x/lens.y);}
  float bright(vec3 c){return 0.;} // (the film pass asks that)
  float pale(vec3 c){return 1.;}
  // Light as the root of a quarter, cover in alpha. (A noise of half a step, or all that is fainter than 1/255 would be lost.)
  vec4 before(vec3 c,float a,vec3 tone,vec3 water,float gain){
    float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+a*7.))-.5;
    return vec4(sqrt(max(water,vec3(0.))*.25),max(0.,a+grain*.0039));
  }
`}`
export class Sopra{
  constructor(){
    this.scene=new T.Scene();this.sets=[];this.also=[];this.live=false;this.inside=false
    this.eye=Object.assign(new T.PerspectiveCamera(),{matrixAutoUpdate:false,matrixWorldAutoUpdate:false});this.eye.layers.enableAll()
  }
  // Everything that is drawn here, for the warm-up (warmup.js, generale.js).
  get meshes(){const list=[];for(const s of [this.scene,...this.also.map(o=>o.scene)])s.traverse(o=>{if(o.isMesh)list.push(o)});return list}
  // Once, before anything is drawn. also: others that fly on the same picture.
  join(optics,...also){
    this.also=also.filter(Boolean);this.all=[...this.sets,...this.also.map(o=>o.uniforms)]
    for(const U of this.all){
      for(const k of frame)if(optics.u[k])U[k]=optics.u[k]
      U.seen={value:null};U.lens={value:new T.Vector2(.2,6600)}
    }
    if(lite)optics.over=this
  }
  // Where the eye is now, before the picture is shifted for the averaging; height: rows of the picture.
  look(cam,height){
    const c=this.eye
    cam.updateWorldMatrix(true,false);c.near=cam.near;c.far=cam.far
    c.matrixWorld.copy(cam.matrixWorld);c.matrixWorldInverse.copy(cam.matrixWorldInverse);c.projectionMatrix.copy(cam.projectionMatrix);c.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
    for(const U of this.all)U.resolutionY.value=height
  }
  // Into the picture or the layer that is bound.
  paint(r){
    const auto=r.autoClear
    r.autoClear=false
    for(const o of this.also)if(o.live)r.render(o.scene,this.eye)
    if(this.live)r.render(this.scene,this.eye)
    r.autoClear=auto
  }
  // The full game: into its layer. previous: the last finished picture, with its depth in alpha.
  render(r,previous){
    if(!previous)return
    for(const U of this.all){U.seen.value=previous;U.lens.value.set(this.eye.near,this.eye.far)}
    this.paint(r)
  }
}
