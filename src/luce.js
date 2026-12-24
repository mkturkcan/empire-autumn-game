// Luce: the light that goes from one thing to the next, in the full game.
//
// The materials light every shade with a mean: so much sky, so much gold of the crowns, the same on both sides of a trunk (light.js groveLight()). Here every
// point looks round itself in the picture, twelve metres far: where a neighbour stands in the way of the sky it takes the sky away, and gives back what that
// neighbour really shows. So a stem in the shade is warm on the side of a sunlit maple and dark towards the wood, the shade of the road next to a yellow bank
// is not blue, a crown has an inside, and the car stands on the road.
//
// Three walks a point through the depth of the picture (a fan of 32 bits for the half circle over the surface: what is thin lets light pass behind it), at
// 1920 points at the most, over many pictures. What it finds is a factor for the light of the shade alone. graffio.js lays it on the scene, for it knows how much of a
// colour is sun, and the sun is left as it is.
import * as T from 'three'
import {seguito} from './air.js'

// For graffio.js: what the shade at this point has to be multiplied with, less where the sun is. (x of the knobs 0: no such light, nothing is read.)
export const luceUniforms={luceMap:{value:null},luceKnobs:{value:new T.Vector4(0,.6,12,1)},luceSize:{value:new T.Vector2(1,1)}}
export const luceGLSL=/*glsl*/`
uniform sampler2D luceMap;uniform vec4 luceKnobs;uniform vec2 luceSize;uniform vec3 luceKey,luceSky;
const vec3 LU=vec3(.2126,.7152,.0722);
vec3 lume(vec4 c,vec2 uv,float m){
  if(luceKnobs.x<=0.||c.a<.1||m>260.)return vec3(1.);
  vec2 g=uv*luceSize-.5,f=fract(g),o=(floor(g)+.5)/luceSize,e=1./luceSize;
  vec4 a=textureLod(luceMap,o,0.),b=textureLod(luceMap,o+vec2(e.x,0.),0.),d=textureLod(luceMap,o+vec2(0.,e.y),0.),h=textureLod(luceMap,o+e,0.);
  // (each of the four counts by how near it lies, and by how much it is the same thing: a hundredth of the distance is)
  vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y)+.02,q=(vec4(a.a,b.a,d.a,h.a)/m-1.)*70.;
  w/=1.+q*q;
  vec3 lit=(a.rgb*w.x+b.rgb*w.y+d.rgb*w.z+h.rgb*w.w)/(w.x+w.y+w.z+w.w);
  float leaf=step(1.9735,c.a),share=leaf>0.?.42*float((int(packHalf2x16(vec2(c.a,0.))&0xffffu)-0x4000)/5041):max(0.,c.a-1.),much=luceKnobs.x*(1.-smoothstep(130.,260.,m));
  // The road and the blades of the verge do not say how much of their light is sun, and nothing farther off than forty-five metres does. There the brightness
  // tells it: sun gives five times what the shade has, and shade is blue.
  float key=dot(luceKey,LU),bright=dot(c.rgb,LU)/max(key,1e-3);
  float guess=smoothstep(mix(.018,.05,leaf),mix(.05,.14,leaf),bright)*(1.-smoothstep(1.02,1.25,c.b/max(c.r,1e-4)))*key/(key+1.2*dot(luceSky,LU));
  share=max(share,guess*(c.a>1.003?smoothstep(36.,46.,m):1.));
  // (paint mirrors what stands round it already: a third)
  if(c.a<.955){much*=.35;share=.3;}
  // What is nearly black in the picture as it is keeps half of the way to go, and nothing loses more than three quarters: on the floor of a wood one still sees leaves.
  else much*=mix(.5,1.,smoothstep(.002,.014,bright));
  lit+=.26*exp(-5.*lit);
  return mix(vec3(1.),share+(1.-share)*lit,much);
}
`
const helpers=/*glsl*/`
  uniform sampler2D fonte,luceMap,luceWas;
  uniform vec2 lucePixel,viewExtent,viewShift;
  uniform float clipNear,clipFar,framePhase,weatherRain;
  uniform vec3 upView,luceSky,luceKey,luceCrown;
  uniform vec4 luceKnobs,luceLeaf; // x: how much of it, y: thickness of things in metres, z: reach in metres, w: light thrown back; leaves: thickness of what they form, light thrown back
  float meters(float z){return clipNear/(1.-z+z*clipNear/clipFar);}
  vec3 at(vec2 st,float m){return vec3((st*2.-1.+viewShift)*viewExtent,-1.)*m;}
  float farAt(vec2 st){return meters(textureLod(zBuffer,st,0.).r);}
  float mark(vec2 st){return texelFetch(mainColor,ivec2(inScene(st)*vec2(textureSize(mainColor,0))),0).a;}
`
// A small picture of what everything shows, with all its smaller sizes: a far step reads the mean of what lies round it. The sky has no say (a: 0).
const source=helpers+/*glsl*/`
  void main(){
    vec3 c=vec3(0.);float n=0.;
    for(int i=0;i<4;i++){
      vec2 p=uv0+(vec2(float(i&1),float(i>>1))-.5)*lucePixel*.5;
      float here=step(textureLod(zBuffer,p,0.).r,.99999),a=mark(p);
      // (lamps are no light for the road at this place: lumi.js does them)
      here*=a<.39&&a>.1||abs(a-.896)<.012?0.:1.;
      c+=min(finite(textureLod(mainColor,p,0.).rgb),vec3(4.))*here;n+=here;
    }
    gl_FragColor=vec4(c*.25,n*.25);
  }
`
const gather=helpers+seguito+/*glsl*/`
  uint count(uint n){n=n-((n>>1)&0x55555555u);n=(n&0x33333333u)+((n>>2)&0x33333333u);n=(n+(n>>4))&0x0f0f0f0fu;return (n*0x01010101u)>>24;}
  void main(){
    float z=textureLod(zBuffer,uv0,0.).r,m=meters(z);
    gl_FragColor=vec4(1.,1.,1.,min(m,6e4));
    if(z>=.99999||m>260.)return; // (far slopes have their own shade)
    float tag=mark(uv0);
    if(tag<.1)return; // (the cabin too)
    vec3 P=at(uv0,m),V=-normalize(P);
    vec2 e=px*1.1;
    vec3 r=at(uv0+vec2(e.x,0.),farAt(uv0+vec2(e.x,0.)))-P,l=P-at(uv0-vec2(e.x,0.),farAt(uv0-vec2(e.x,0.))),
      t=at(uv0+vec2(0.,e.y),farAt(uv0+vec2(0.,e.y)))-P,b=P-at(uv0-vec2(0.,e.y),farAt(uv0-vec2(0.,e.y)));
    vec3 N=cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b);
    N*=inversesqrt(max(1e-20,dot(N,N)));if(dot(N,V)<0.)N=-N;
    // Leaves, needles and bark carry one mark: what has a strong colour is a leaf.
    vec4 near=textureLod(fonte,uv0,0.);
    float leaf=tag>1.9735?smoothstep(.4,.65,1.-min(near.r,min(near.g,near.b))/max(1e-4,max(near.r,max(near.g,near.b)))):0.;
    // A leaf looks to all sides, and light goes through it: it asks half for itself, half for the place where it hangs. (Not where the depth is smooth: a stem.)
    float torn=smoothstep(.6,2.5,max(abs(r.z-l.z),abs(t.z-b.z))/(2.*e.y*viewExtent.y*m));
    N=normalize(N+V*1.4*max(leaf,step(tag,.99)*step(.97,tag))*torn);
    P+=N*(.004+.0012*m);
    float span=min(.42,luceKnobs.z/(m*2.*viewExtent.y)),least=2.2*px.y/span,reach=luceKnobs.z*luceKnobs.z*1.7;
    vec2 axis=vec2(span/aspect,span);
    float s0=fract(noise(gl_FragCoord.xy)+framePhase*.61803399),s1=fract(noise(gl_FragCoord.yx*1.37+23.)+framePhase*.75487767),s2=fract(noise(gl_FragCoord.xy*1.13+71.)+framePhase*.56984029);
    float thick=mix(luceKnobs.y,luceLeaf.x,leaf)*(1.+.03*m);
    vec3 sum=vec3(0.);float open=0.,all=0.;
    for(int s=0;s<SLICES;s++){
      float phi=(float(s)+s0)*3.14159265/float(SLICES);
      vec2 w=vec2(cos(phi),sin(phi));
      vec3 D=vec3(w,0.),A=normalize(D-V*dot(D,V)),B=cross(A,V),n3=N-B*dot(N,B);
      float size=length(n3)+1e-5,n=atan(dot(n3,A),dot(n3,V));
      uint bits=0u;
      for(int side=-1;side<=1;side+=2)for(int i=0;i<STEPS;i++){
        float f=(float(i)+s1)/float(STEPS),go=least+(1.-least)*f*f;
        vec2 st=uv0+axis*w*float(side)*go;
        if(st.x<0.||st.y<0.||st.x>1.||st.y>1.)break;
        float zq=textureLod(zBuffer,st,0.).r;
        if(zq>=.99999)continue;
        vec3 Q=at(st,meters(zq)),q=Q-P,back=q+normalize(Q)*thick;
        if(dot(q,q)>reach)continue;
        vec2 a=vec2(atan(dot(q,A),dot(q,V)),atan(dot(back,A),dot(back,V)))-n;
        vec2 x=.5+.5*sin(clamp(a,-1.5707963,1.5707963));
        x=vec2(min(x.x,x.y),max(x.x,x.y));
        uint lo=uint(x.x*32.+s2),hi=uint(x.y*32.+s2),num=hi-lo;
        if(num==0u)continue;
        uint fan=(num>=32u?0xffffffffu:((1u<<num)-1u))<<lo,fresh=fan&~bits;
        if(fresh==0u)continue;
        bits|=fan;
        vec4 c=textureLod(fonte,st,clamp(log2(max(1.,f*span/(float(STEPS)*lucePixel.y))),0.,5.));
        sum+=c.rgb/max(c.a,.08)*size*float(count(fresh))*.03125;
      }
      open+=size*(1.-float(count(bits))*.03125);all+=size;
    }
    open/=all;sum/=all;
    // What the materials took for the light of the shade here.
    float ny=dot(N,upView);
    vec3 shade=luceSky*(.93+.3*ny)*mix(1.06,.66,woods)+luceCrown*.55*woods+luceKey*vec3(.058,.053,.042)*(.55-.45*ny);
    vec3 now=min(vec3(open)+mix(luceKnobs.w,luceLeaf.y,leaf)*sum/max(shade,vec3(1e-3)),vec3(8.));
    if(carry>0.){
      vec4 clip=toClip(uv0,z),prev=(tag<.39?bodyFlow:worldFlow)*clip;
      if(tag>=.39)prev=seguito(prev,clip,at(uv0,m),1.35); // (what a car takes from the road goes along with it: air.js)
      vec2 then=prev.xy/max(1e-5,prev.w)*.5+.5,rim=min(then,1.-then);
      vec4 was=textureLod(luceWas,then,0.);
      // (prev.w: how much farther away it was then)
      float gone=abs(was.a/max(1e-4,prev.w*m)-1.),keep=sampleMix>0.?carry:min(.94,carry*1.18)*(1.-smoothstep(.02,.08,gone))*step(0.,min(rim.x,rim.y));
      now=mix(now,was.rgb,keep);
    }
    gl_FragColor=vec4(now,min(m,6e4));
  }
`
// What is left of the noise: a round of eight, only from the same thing.
const calm=helpers+/*glsl*/`
  void main(){
    vec4 c=textureLod(luceMap,uv0,0.);
    gl_FragColor=c;
    if(c.a>260.)return;
    float turn=noise(gl_FragCoord.xy)*6.2831853,all=1.;vec3 s=c.rgb;
    vec2 d=vec2(cos(turn),sin(turn));
    for(int i=0;i<8;i++){
      vec4 q=textureLod(luceMap,uv0+d*lucePixel*(1.+.28*float(i)),0.);
      float e=(q.a/c.a-1.)*70.,w=1./(1.+e*e);
      s+=q.rgb*w;all+=w;
      d=vec2(-.73737*d.x-.67549*d.y,.67549*d.x-.73737*d.y);
    }
    gl_FragColor.rgb=s/all;
  }
`
export class Luce{
  // o: the camera's passes (optics.js); u: the light of the scene (light.js)
  constructor(o,u,{common,vert,scenic,geometry}){
    const U=value=>({value}),target=(mips=false)=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false,generateMipmaps:mips,minFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter,magFilter:T.LinearFilter})
    this.o=o
    this.small=target(true);this.now=target();this.was=target();this.quiet=target()
    this.knobs=luceUniforms.luceKnobs.value;this.size=luceUniforms.luceSize.value;this.leaf=new T.Vector4(2.5,.5,0,0)
    luceUniforms.luceMap.value=this.quiet.texture
    this.u={...o.u,fonte:U(this.small.texture),luceMap:U(null),luceWas:U(null),lucePixel:U(new T.Vector2()),luceSky:u.bounce,luceKey:u.keyLight,luceCrown:u.crownGlow??U(new T.Vector3()),luceKnobs:U(this.knobs),luceLeaf:U(this.leaf)}
    const make=(glsl,defines={})=>{const p=new T.Mesh(geometry,new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:this.u,defines,vertexShader:vert,fragmentShader:scenic(common+glsl)}));p.frustumCulled=false;return p}
    this.source=make(source);this.gather=make(gather,{SLICES:3,STEPS:12});this.calm=make(calm)
  }
  // much: how much of it, 0: none
  set(much){this.knobs.x=much}
  resize(w,h){
    for(const t of [this.now,this.was,this.quiet])t.setSize(w,h)
    this.small.setSize(Math.max(2,w>>1),Math.max(2,h>>1));this.size.set(w,h)
  }
  // scene: the picture as it was drawn, with its marks
  draw(r,scene){
    const {o,u}=this,cam=o.camera
    o.u.mainColor.value=scene
    u.lucePixel.value.set(1/this.small.width,1/this.small.height)
    r.setRenderTarget(this.small);r.render(this.source,cam)
    u.luceWas.value=this.was.texture;u.luceMap.value=null
    r.setRenderTarget(this.now);r.render(this.gather,cam)
    u.lucePixel.value.set(1/this.size.x,1/this.size.y);u.luceMap.value=this.now.texture
    r.setRenderTarget(this.quiet);r.render(this.calm,cam)
    const t=this.was;this.was=this.now;this.now=t
  }
}
