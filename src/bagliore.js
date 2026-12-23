// Bagliore: what a lens does with strong light, in the full game.
//
// No lens puts all the light of a point on one point: a few hundredths of it lie round it, most of them close by, a trace over the whole picture. Of a grey
// wall one sees nothing of that. Of the sun in a window, of wet asphalt against the light, of sky behind a black trunk one sees the glow, and it is what
// tells the eye how bright they are, for the paper has no brighter white. So the whole picture goes through six smaller ones, each half as wide, and comes back as
// their sum; the last pass (optics.js) puts a share of it in place of the sharp picture: light is moved, not added, and a grey day gets no milk.
import * as T from 'three'

const down=/*glsl*/`
  uniform sampler2D from;uniform vec2 fromPixel;
  vec3 tap(vec2 d){vec3 c=textureLod(from,uv0+d*fromPixel,0.).rgb;return FIRST>0?min(finite(c),vec3(900.)):c;}
  // one bright point must not flash as a square: the brighter a group of four, the less it counts (first step only)
  float say(vec3 c){return FIRST>0?1./(1.+.35*lum(c)*gain0):1.;}
  void main(){
    vec3 a=tap(vec2(-1.,-1.)),b=tap(vec2(1.,-1.)),c=tap(vec2(-1.,1.)),d=tap(vec2(1.,1.)),m=tap(vec2(0.)),
      l=tap(vec2(-2.,0.)),r=tap(vec2(2.,0.)),t=tap(vec2(0.,2.)),u=tap(vec2(0.,-2.)),
      lt=tap(vec2(-2.,2.)),rt=tap(vec2(2.,2.)),lu=tap(vec2(-2.,-2.)),ru=tap(vec2(2.,-2.));
    vec3 g0=(a+b+c+d)*.25,g1=(lt+t+l+m)*.25,g2=(rt+t+r+m)*.25,g3=(lu+u+l+m)*.25,g4=(ru+u+r+m)*.25;
    float w0=.5*say(g0),w1=.125*say(g1),w2=.125*say(g2),w3=.125*say(g3),w4=.125*say(g4);
    gl_FragColor=vec4((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4),1.);
  }
`
// from: the wider ring that is summed up already; own: the picture of this size. share: how much of the light goes out into the wider ones.
const up=/*glsl*/`
  uniform sampler2D from,own;uniform vec2 fromPixel;uniform float share;
  void main(){
    vec3 s=textureLod(from,uv0,0.).rgb*4.;
    vec2 e=fromPixel;
    s+=2.*(textureLod(from,uv0+vec2(e.x,0.),0.).rgb+textureLod(from,uv0-vec2(e.x,0.),0.).rgb+textureLod(from,uv0+vec2(0.,e.y),0.).rgb+textureLod(from,uv0-vec2(0.,e.y),0.).rgb);
    s+=textureLod(from,uv0+e,0.).rgb+textureLod(from,uv0-e,0.).rgb+textureLod(from,uv0+vec2(e.x,-e.y),0.).rgb+textureLod(from,uv0+vec2(-e.x,e.y),0.).rgb;
    gl_FragColor=vec4(mix(textureLod(own,uv0,0.).rgb,s/16.,share),1.);
  }
`
export class Bagliore{
  constructor(o,{common,vert,scenic,geometry}){
    this.o=o
    const U=value=>({value}),target=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
    this.steps=Array.from({length:6},target);this.sums=Array.from({length:5},target)
    this.u={...o.u,from:U(null),own:U(null),fromPixel:U(new T.Vector2()),share:U(.6)}
    // how much goes on outward at each size, from the smallest picture to the largest
    this.shares=[.42,.46,.5,.56,.62]
    const make=(glsl,defines)=>{const p=new T.Mesh(geometry,new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:this.u,defines,vertexShader:vert,fragmentShader:scenic(common+glsl)}));p.frustumCulled=false;return p}
    this.first=make(down,{FIRST:1});this.down=make(down,{FIRST:0});this.up=make(up,{})
  }
  resize(w,h){
    let a=Math.max(2,w>>1),b=Math.max(2,h>>1)
    for(let i=0;i<6;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.steps[i].setSize(a,b);if(i<5)this.sums[i].setSize(a,b)}
  }
  // picture: the resolved one (half as wide at the first step, read with steps of two points)
  draw(r,picture,w,h){
    const {u,steps,sums}=this,cam=this.o.camera
    u.from.value=picture;u.fromPixel.value.set(2/w,2/h)
    r.setRenderTarget(steps[0]);r.render(this.first,cam)
    for(let i=1;i<6;i++){const a=steps[i-1];u.from.value=a.texture;u.fromPixel.value.set(1/a.width,1/a.height);r.setRenderTarget(steps[i]);r.render(this.down,cam)}
    let wide=steps[5]
    for(let i=4;i>=0;i--){u.from.value=wide.texture;u.fromPixel.value.set(1/wide.width,1/wide.height);u.own.value=steps[i].texture;u.share.value=this.shares[4-i];r.setRenderTarget(sums[i]);r.render(this.up,cam);wide=sums[i]}
    return wide.texture
  }
}
