import * as T from 'three'
import {real} from './route.js'
import {intero} from './risparmio.js'
import {lite,ricche,prati} from './leggero.js'
import {veloGLSL,veliUniforms} from './velo.js'
import {luceGLSL,luceUniforms} from './luce.js'
// Graffio (scratch): the fine end of the sun's shadow.
//
// A shadow map draws nothing thinner than its texels of two centimetres and has to
// stand a little off every surface, so the last hand's width under a leaf, a stone,
// a rail or a tyre stays bright and the things seem to float. This pass walks from
// every sunlit pixel toward the sun through the depth of the picture itself, a few
// centimetres close by and an arm's length twenty metres off, and takes the sun away
// where something stands in between: an edge as fine as a pixel, right where the
// thing touches the ground. The rest of the shadow comes from the map.
//
// Only the sun may go, not the light of the sky. So every lit material tells how much
// of its colour is sun, in the one channel that is free: alpha is 1 for a surface in
// the shade, 1.8 for one that has four fifths of its light from the sun (sunTag() in
// light.js). This pass brings it back to 1, nobody after it sees more.
//
// The same walk round the pixel gives the dark in cracks, between grass and under
// leaves, some seven centimetres wide; the wide one of half a metre is air.js.

// Lit materials end in gl_FragColor=vec4(aerial(colour,P),1.): they get the tag here,
// all of them, also those written after this one. In the light game only those that
// ask for it with #define CONTATTO, the leaves, needles and bark: its picture has fewer
// points, and on a road or on the flat pieces of a rock the few steps of this walk
// showed as dots and triangles, where the maps alone do well.
export function tagSunlight(){
  const shader=T.ShaderMaterial.prototype
  if(!real||shader.sunTagged)return
  shader.sunTagged=true
  shader.onBeforeCompile=function(s){
    if(!this.transparent&&s.fragmentShader.includes('float sunTag()')&&(!lite||s.fragmentShader.includes('#define CONTATTO')))
      s.fragmentShader=s.fragmentShader.replace(/gl_FragColor=vec4\((aerial\([^;]*\)),1\.\);/g,'gl_FragColor=vec4($1,sunTag());')
  }
}

tagSunlight() // (before anything is compiled: renderer.js loads this module first)

const fragment=/*glsl*/`
precision highp float;
precision highp sampler2D;
uniform sampler2D colour,depth;
uniform vec2 size,viewExtent,viewShift;
uniform vec3 toSun,sunTone,skyTone;
uniform float clipNear,clipFar,framePhase,steps,cracks;
${veloGLSL}${lite?'':luceGLSL}
float meters(float z){return clipNear/(1.-z+z*clipNear/clipFar);}
float farAt(ivec2 q){return meters(texelFetch(depth,clamp(q,ivec2(0),ivec2(size)-1),0).r);}
vec3 at(ivec2 q){return vec3(((vec2(q)+.5)/size*2.-1.+viewShift)*viewExtent,-1.)*farAt(q);}
bool tuft(ivec2 q){float a=texelFetch(colour,clamp(q,ivec2(0),ivec2(size)-1),0).a;return a>.9785&&a<.99;}
float noise(vec2 p){return fract(52.9829*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  ivec2 here=ivec2(gl_FragCoord.xy);
  vec4 c=texelFetch(colour,here,0);
  // Leaves carry two numbers there, from 2 up: how far the wind has moved them since the
  // last frame, which the resolve needs (reconstruct.js), and a rough share of the sun.
  bool leaf=c.a>1.9735; // (just below 2: the coverage of a thin twig, vegetation.js FILI)
  // (.977 is the glass of a lamp, reconstruct.js.) .98: tufts of grass cut out of a card (fili.js). They throw nothing: under each of them lay the straight foot of its card as a black bar.
  gl_FragColor=vec4(c.rgb,leaf?c.a:c.a>.9785?1.:c.a);
  // (below .955 stand the car and the traffic, they shade themselves)
${lite?'  if(c.a<CHI'+(prati?'||leaf&&int(packHalf2x16(vec2(c.a,0.))&0xffffu)-0x4000<3025':'')+')return; // (nor a leaf with next to no sun)\n  float z=farAt(here);':'  float z=farAt(here);\n  vec3 lit=lume(c,gl_FragCoord.xy/size,z);gl_FragColor.rgb*=lit;\n  if(c.a<CHI)return;'}
  if(z>44.)return;
  vec3 p=vec3((gl_FragCoord.xy/size*2.-1.+viewShift)*viewExtent,-1.)*z;
  float dot1=2.*viewExtent.y*z/size.y; // a pixel in metres
  // The face of the surface, from the nearer neighbour on each side.
  vec3 r=at(here+ivec2(1,0))-p,l=p-at(here-ivec2(1,0)),t=at(here+ivec2(0,1))-p,b=p-at(here-ivec2(0,1));
  vec3 n=cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b);
  n*=inversesqrt(max(1e-20,dot(n,n)));
  if(dot(n,p)>0.)n=-n;
  float seed=fract(noise(gl_FragCoord.xy)+framePhase*.68513),share=leaf?${prati?'.25':'.42'}*float((int(packHalf2x16(vec2(c.a,0.))&0xffffu)-0x4000)/${prati?3025:5041}):max(0.,c.a-1.),hid=0.;
  if(share>.04){
    float up=dot(n,toSun),reach=clamp(.05*z,.16,.7);
    // Start beyond the pixel's own surface, farther if the light only grazes it.
    float first=max(.004,dot1*clamp(.7/max(up,.1),1.5,6.));
    vec2 k=.5/viewExtent*size;
    for(int i=0;i<16;i++){
      if(float(i)>=steps)break;
      float f=(float(i)+seed)/steps;
      vec3 q=p+toSun*(first+reach*f*f);
      ivec2 s=ivec2((q.xy/-q.z-viewShift*viewExtent)*k+.5*size);
      if(s.x<0||s.y<0||s.x>=int(size.x)||s.y>=int(size.y))break;
      float gap=-q.z-farAt(s);
      if(gap>.003+.0007*z&&gap<.07+.4*reach*f*f+.02*z&&!tuft(s)){hid=1.-smoothstep(.55,1.,f);break;}
    }
    hid*=1.-smoothstep(30.,44.,z);
  }
  // Smoke is in the picture already. The dark of the leaves and the grass behind it does not belong on it: it peppered every cloud with black dots.
  float chiaro=libero(p);
  hid*=chiaro;
  // Cracks and corners.
  float dark=0.;
  if(cracks>0.&&z<30.){
    float wide=.075,span=clamp(wide/dot1,2.,56.),turn=seed*6.2831853;
    wide=span*dot1;
    vec2 u=vec2(cos(turn),sin(turn));
    for(int i=0;i<6;i++){
      ivec2 q=here+ivec2(round(u*span*(.22+.156*float(i))));
      vec3 a=at(q)-p;
      float d=dot(a,a)+1e-7,near=max(0.,dot(n,a)*inversesqrt(d)-.12)*(1.-smoothstep(.2,1.6,d/(wide*wide)));
      if(near>0.&&!tuft(q))dark+=near;
      u=vec2(-.73737*u.x-.67549*u.y,.67549*u.x-.73737*u.y);
    }
    dark=min(1.,dark*.36)*cracks*chiaro*(1.-smoothstep(16.,30.,z));
  }
  // What is left when the sun goes has the colour of the sky.
  vec3 s=share*sunTone,a=(1.-share)*skyTone;
  vec3 left=(a+s*(1.-hid))/max(a+s,vec3(1e-4));
  gl_FragColor.rgb=c.rgb*left*(1.-dark*mix(.9,.35,share*(1.-hid)))${lite?'':'*mix(vec3(1.),lit,chiaro)'};
}
`

export class Graffio{
  constructor(u){
    const U=value=>({value})
    this.rig=u
    this.u={colour:U(null),depth:U(null),size:U(new T.Vector2()),viewExtent:null,viewShift:null,toSun:null,sunTone:U(new T.Vector3()),skyTone:U(new T.Vector3()),
      clipNear:null,clipFar:null,framePhase:null,steps:U(10),cracks:U(1),...veliUniforms,...luceUniforms,luceKey:u.keyLight,luceSky:u.bounce}
    this.velo=null // the smoke of the crashes and the camera that sees it (crash-fx.js puts it here)
    this.target=new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false,type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    this.pass=new T.Mesh(g,null)
    this.pass.frustumCulled=false
  }
  // The pass itself, once the optics are there. warmup.js asks for it too: linked with all the others, not in the first picture.
  forma({u:o}){
    const u=this.u
    if(!this.pass.material){
      for(const k of ['viewExtent','viewShift','clipNear','clipFar','framePhase'])u[k]=o[k]
      u.toSun=o.lightView
      this.pass.material=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:u,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`#define CHI ${ricche?'1.003':'.99'}
`+fragment}) // (light game: whoever did not ask for it is done here)
      this.pass.material.userData.refused=()=>this.set(0,0) // (a driver that does not take it: the picture without it, not a black one, guardia.js)
    }
    return this.pass
  }
  // The share of the sun is written only while this pass runs.
  set(steps,cracks){this.rig.sunTrace.value=real&&steps?1:0;this.u.steps.value=steps;this.u.cracks.value=cracks}
  // Between the scene and the camera's own passes (optics.js), which read the result.
  draw(r,optics,scene){
    const o=optics.u,u=this.u
    this.velo?.mostra() // (the wide shadows of air.js read it too, also where this pass is off)
    if(!this.rig.sunTrace.value){o.mainColor.value=scene.texture;return}
    this.forma(optics)
    if(luceUniforms.luceKnobs.value.x>0)optics.luce.draw(r,scene.texture) // (light from one thing to the next: this pass lays it on, for it knows what is sun)
    const t=this.target,v=scene.viewport
    if(t.width!==scene.width||t.height!==scene.height)t.setSize(scene.width,scene.height)
    t.viewport.copy(v);t.scissor.copy(scene.scissor);t.scissorTest=scene.scissorTest
    u.colour.value=scene.texture;u.depth.value=scene.depthTexture;u.size.value.set(v.z,v.w)
    const k=this.rig.keyLight.value,b=this.rig.bounce.value,Y=c=>Math.max(1e-4,.2126*c.x+.7152*c.y+.0722*c.z)
    u.sunTone.value.copy(k).divideScalar(Y(k))
    u.skyTone.value.copy(b).divideScalar(Y(b)).multiplyScalar(.6).addScalar(.4)
    // (every point is written: a Mac need not fetch what stood there, risparmio.js)
    const whole=intero(r,t),auto=r.autoClear;if(whole)r.autoClear=false
    r.setRenderTarget(t);r.render(this.pass,this.camera);r.autoClear=auto
    o.mainColor.value=t.texture
  }
}
