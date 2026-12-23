import * as T from 'three'
import {dropLight,dropUniforms} from './scroscio.js'

// Schizzi (splashes): where the rain lands. Up to 9216 small crowns at a time, on
// everything that lies open to the sky: road, bonnet and roof, guard rails, wall
// caps, stones, leaves. Nobody has to know these surfaces: every place is taken
// from the depth of the last picture. A small float map (one texel a splash) keeps
// it: a texel whose time is up looks at up to three points of that picture, takes the
// first that faces up, and holds it, in the world or on the player's car, until the
// splash is over. All on the graphics card, nothing is read back.
//
// Made and driven by pioggia.js, real roads only. Drawn into the layer of the near
// drops, after the temporal resolve: a crown lives for five frames. Without float
// targets there is no map, and the simple splashes on the road plane stay.
const side=96
const placeVertex=/*glsl*/`void main(){gl_Position=vec4(position.xy,0.,1.);}`
const timing=/*glsl*/`
  uniform float now;
  uint pcg(uint v){uint s=v*747796405u+2891336453u,w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
  float roll(int a,int b,int c){return float(pcg(uint(a)+pcg(uint(b)+pcg(uint(c))))>>8u)*(1./16777216.);}
  // Each splash slot has its own beat: x how far this beat has come, y its number, z its length.
  vec3 beat(int n){
    float P=.15+.17*roll(n,1,2),t=now/P+roll(n,3,4),k=floor(t);
    return vec3(t-k,mod(k,1024.),P);
  }
`
const placeFragment=timing+/*glsl*/`
  uniform highp sampler2D last,depth,scene;
  uniform mat4 back,toShell; // clip of the last picture -> metres from the origin; from there -> the car's own axes
  uniform vec3 shift,eye;    // how far the origin has moved; the eye of the last picture
  uniform vec2 part,reach;   // used share of the target; nearest and farthest place
  uniform float fresh,span;  // span: tangent of half the field
  vec3 at(vec2 uv){
    vec4 p=back*vec4(uv*2.-1.,textureLod(depth,uv*part,0.).r*2.-1.,1.);
    return p.xyz/p.w;
  }
  void main(){
    ivec2 id=ivec2(gl_FragCoord.xy);
    int n=id.y*${side}+id.x;
    vec4 old=texelFetch(last,id,0);
    vec3 b=beat(n);
    // w: number of the beat and a quarter for each kind: 0 none, 1 ground, 2 the car, 3 leaves and grass
    float kind=floor(fract(old.w)*4.+.5);
    if(fresh<.5&&abs(floor(old.w)-b.y)<.5){gl_FragColor=vec4(old.xyz+(kind==2.?vec3(0.):shift),old.w);return;}
    gl_FragColor=vec4(0.,0.,0.,b.y);
    int k=int(b.y);
    for(int i=0;i<3;i++){
      vec2 uv=vec2(roll(n,k,11+i),.012+.8*pow(roll(n,k,23+i),1.25));
      if(textureLod(depth,uv*part,0.).r>=.99999)continue;
      vec3 p=at(uv);
      float d=length(p-eye);
      if(d<reach.x||d>reach.y)continue;
      float tag=textureLod(scene,uv*part,0.).a;
      if(tag>.39&&tag<.93)continue; // another car has driven on
      vec2 e=vec2(.05/(d*span));
      vec3 X=at(uv+vec2(e.x*.56,0.))-p,Y=at(uv+vec2(0.,e.y))-p;
      bool rough=max(length(X),length(Y))>.24;
      vec3 up=normalize(cross(X,Y)+1e-9);
      up*=sign(dot(up,eye-p)+1e-9);
      if(tag<.39){
        if(up.y<.35)continue;
        gl_FragColor=vec4((toShell*vec4(p,1.)).xyz,b.y+.5);return;
      }
      if(rough?roll(n,k,41+i)>.35:up.y<.62)continue;
      gl_FragColor=vec4(p,b.y+(rough?.75:.25));return;
    }
  }
`
const vertex=dropLight+timing+/*glsl*/`
  uniform highp sampler2D places;
  uniform mat4 shell;
  uniform vec3 origin;
  uniform float rain,under,resolutionY,gain,runPace;
  uniform vec4 windGust;
  varying vec2 at;
  varying vec4 look; // cover, depth, age, dice
  varying vec3 lit;
  varying float rows,tilt; // half its width in pixels; how flat a ring on the ground looks
  flat varying int sort;
  void main(){
    gl_Position=vec4(2.,2.,2.,1.);
    at=position.xy;look=vec4(0.);lit=vec3(0.);rows=tilt=1.;sort=0;
    int n=gl_InstanceID;
    vec4 a=texelFetch(places,ivec2(n%${side},n/${side}),0);
    vec3 b=beat(n);
    float kind=floor(fract(a.w)*4.+.5),big=roll(n,int(b.y),5);
    big*=big;
    float life=kind==2.?.045+.03*big:.085+.075*big,age=b.x*b.z/life;
    if(kind<.5||age>=1.||abs(floor(a.w)-b.y)>.5||roll(n,int(b.y),6)>rain*(1.-under)*(.75+.5*windGust.w))return;
    vec3 rel=kind==2.?(shell*vec4(a.xyz,1.)).xyz-cameraPosition:a.xyz+origin-cameraPosition;
    float dist=length(rel);
    // A crown is one to three centimetres high and throws its beads twice as far; from afar it
    // keeps the size of two pixels and gets fainter.
    float size=(kind==2.?.008+.012*big:kind==3.?.012+.02*big:.018+.05*big)*(.6+.5*age);
    float pix=2.*dist/(projectionMatrix[1].y*resolutionY),drawn=max(size,2.*pix);
    // What is no larger than a pixel or two is a grain of salt, not water: its light is in the breath over the road (surface.js).
    float whole=smoothstep(.55,2.1,size/pix);
    if(whole<.02)return;
    rows=drawn/pix;
    vec3 right=normalize(cross(vec3(0.,1.,0.),rel)),toEye=-rel/dist;
    // What rises is torn along by the air, on the car by its own wind.
    vec3 lean=kind==2.?-playerDir*min(2.2,runPace*.075):vec3(windGust.x,0.,windGust.y)*windGust.z*.045;
    float rise=(position.y*.5+.3)*drawn*1.5;
    vec3 P=rel+right*position.x*drawn+vec3(0.,rise,0.)+lean*(.35+.65*age)*max(0.,rise);
    sort=int(kind);tilt=1./max(.16,toEye.y);
    // (right before the lens there are only beads: a ring on an upright card, half of it under the road, looked like a bracket)
    float fade=(1.-smoothstep(22.,34.,dist))*smoothstep(1.05,1.9,dist)*(kind==3.?.7:1.)*(1.-.45*canopy);
    float own=roll(n,int(b.y),7);
    vec3 C=mat3(viewMatrix)*P;
    // The road runs under it while the shutter is open: drawn out along that way, and thinner for it.
    vec3 M=mat3(viewMatrix)*playerDir*(kind==2.?0.:runPace*.0024);
    vec2 m=M.xy-C.xy/C.z*M.z;
    float run=length(m);
    if(run>.12)m*=.12/run;
    C.xy+=m*position.y*.5;
    look=vec4(min(.5,fade*whole*gain*size*size/(drawn*drawn)*(kind==1.?.2+.42*big:.1+.42*big)*(.22+1.15*own*own))*(1.-.6*run/(run+drawn)),dist,age,own);
    // (most are faint, a few bright: all alike and in lamp light they lay on the road like salt)
    lit=dropLight(rel+cameraPosition,toEye);lit*=look.x*1.2/(1.+.35*dot(lit,vec3(.333))/max(1e-3,dot(bounce,vec3(.333))));
    gl_Position=projectionMatrix*vec4(C,1.);
    look.y=gl_Position.w;
  }
`
const fragment=/*glsl*/`
  varying vec2 at;
  varying vec4 look;
  varying vec3 lit;
  varying float rows,tilt;
  flat varying int sort;
  uniform highp sampler2D seen;
  uniform vec2 lens;
  void main(){
    float a=texelFetch(seen,ivec2(gl_FragCoord.xy),0).a,z=1.-a*a*.3156167;
    if(lens.x/max(1e-6,1.-z+z*lens.x/lens.y)<look.y*.985-.05)discard;
    // In units of its half width, the foot at the origin.
    vec2 p=vec2(at.x,(at.y*.5+.3)*1.5);
    float age=look.z;
    // What an eye catches of a drop that lands: for a moment a soft bright knot, a low burst of fine
    // water, and out of it a handful of droplets of any size, each thrown at its own angle, moment
    // and speed; the quick ones draw a thread. (A ring under evenly spread jets read as a little
    // crown on a coin.) Nothing finer than a pixel is drawn, only fainter.
    float bead=max(sort==2?.05:.042,.7/rows),faint=min(1.,.05/bead+.45),s=0.;
    if(sort==2||look.w>.6)for(int i=0;i<6;i++){
      float k=fract(sin(float(i)*7.13+look.w*91.7)*437.58)-.5,h=fract(k*97.3);
      if(sort==2){
        // On paint and glass there is no crown: a drop flattens to a disc, two or three beads fly off.
        vec2 q=(p-vec2(k*(.5+1.7*age),(.35+.8*h)*age*(1.5-1.3*age)))/bead;
        s+=.6*exp(-dot(q,q))*step(h,.45);continue;
      }
      // (with a thread to each they read as little white flowers)
      float m=fract(h*31.3+look.w);
      if(i>2&&m<.5)continue;
      vec2 q=(p-vec2(k*(.35+1.5*age),(.5+1.5*h)*age*(1.7-1.5*age)))/(bead*(.6+.9*m*m));
      s+=exp(-dot(q,q))*(.5+.5*m);
    }
    if(sort==2){
      float ring=(length(p*vec2(1.,tilt))-.2-.7*age)/max(.1,1.1/rows);
      s=s*faint+.5*exp(-ring*ring)*(1.-age);
    }else{
      // Four in ten open a low ring and throw their beads out of it; of the others one sees a short glint, no more.
      float ring=(length(p*vec2(1.,tilt))-.1-.5*age)/max(.07,1.1/rows);
      s=s*faint+(look.w>.6?.3*exp(-ring*ring)*(1.-age)*smoothstep(2.2,5.,look.y):0.); // (brighter it lay in lamp light like a small letter o)
    }
    float knot=length(p*vec2(1.,.7)-vec2(0.,.08))/max(sort==2?.2:.12,1./rows);
    s+=(sort==2?.25:look.w>.6?.4:.95)*exp(-knot*knot)*(1.-smoothstep(.05,.45,age));
    s=min(1.,s)*(1.-age*age)*smoothstep(1.,.75,abs(at.x))*smoothstep(1.,.8,at.y);
    gl_FragColor=vec4(sqrt(lit*s*.25),look.x*s);
  }
`
export class Schizzi{
  constructor(u){
    const U=value=>({value})
    this.now=U(0)
    this.place={now:this.now,last:U(null),depth:U(null),scene:U(null),back:U(new T.Matrix4()),toShell:U(new T.Matrix4()),shift:U(new T.Vector3()),
      eye:U(new T.Vector3()),part:U(new T.Vector2(1,1)),reach:U(new T.Vector2(1.2,34)),fresh:U(1),span:U(.5)}
    this.uniforms={...dropUniforms(u),now:this.now,places:U(null),shell:U(new T.Matrix4()),origin:U(new T.Vector3()),resolutionY:U(1),gain:U(1),
      seen:U(null),lens:U(new T.Vector2(.2,6600))}
    const tri=new T.BufferGeometry()
    tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    this.placer=new T.Mesh(tri,new T.ShaderMaterial({vertexShader:placeVertex,fragmentShader:placeFragment,uniforms:this.place,depthTest:false,depthWrite:false}))
    this.placer.frustumCulled=false
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,2,3,0])
    const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:this.uniforms,side:T.DoubleSide,transparent:true,
      depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
      blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor})
    m.forceSinglePass=true
    this.mesh=new T.Mesh(g,m);this.mesh.frustumCulled=false;this.mesh.name='Splashes';this.mesh.layers.enableAll()
    this.flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const map=()=>new T.WebGLRenderTarget(side,side,{type:T.FloatType,depthBuffer:false,stencilBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false})
    this.maps=[map(),map()];this.ready=null
    this.base=new T.Vector3(1e9,0,0);this.m=new T.Matrix4();this.v=new T.Vector3();this.was=new T.Vector3();this.lastTime=-1;this.many=side*side
  }
  // Choose the places. Runs before the new picture is drawn, so the scene target still
  // holds the depth of the last one; optics: its matrices. cut: that picture is of another place.
  choose(r,optics,scene,cam,car,time,inside,cut){
    this.ready??=!!r.getContext().getExtension('EXT_color_buffer_float')
    if(cut||!this.ready||!scene?.depthTexture||!optics)return this.live=false
    const p=this.place,eye=this.was,fresh=!this.live||time<this.lastTime||time-this.lastTime>.4
    this.now.value=time%4096
    // Metres from a point that follows the eye in steps: far from the start of the road floats are too coarse for a splash.
    const o=this.base,old=this.v.copy(o)
    if(o.distanceToSquared(cam.position)>250*250){o.set(Math.round(cam.position.x),Math.round(cam.position.y),Math.round(cam.position.z));p.fresh.value=1}
    else p.fresh.value=fresh?1:0
    p.shift.value.subVectors(old,o)
    p.back.value.copy(optics.oldVP).invert().premultiply(this.m.makeTranslation(-o.x,-o.y,-o.z))
    if(!this.live)eye.copy(cam.position)
    p.eye.value.subVectors(eye,o);eye.copy(cam.position)
    if(car){
      // (three moves the car just before it draws; the layer is drawn earlier)
      this.uniforms.shell.value.compose(car.position,car.quaternion,car.scale)
      p.toShell.value.copy(optics.oldBody).invert().multiply(this.m.makeTranslation(o.x,o.y,o.z))
    }
    const v=scene.viewport;p.part.value.set(v.z/scene.width,v.w/scene.height)
    p.span.value=1/cam.projectionMatrix.elements[5]
    p.reach.value.set(inside?1.5:.9,34)
    p.depth.value=scene.depthTexture;p.scene.value=scene.texture
    const [a,b]=this.maps
    p.last.value=a.texture
    r.setRenderTarget(b);r.render(this.placer,this.flat)
    this.maps=[b,a];this.uniforms.places.value=b.texture;this.uniforms.origin.value.copy(o)
    this.lastTime=time;this.live=true
    return true
  }
  // Into the bound layer of the near drops.
  render(r,cam,previous,height,density){
    if(!this.live||!previous)return
    const u=this.uniforms,k=Math.min(1,Math.max(.22,density*.5))
    u.seen.value=previous;u.lens.value.set(cam.near,cam.far);u.resolutionY.value=height
    u.gain.value=Math.min(1.5,k**-.25)
    this.mesh.geometry.instanceCount=Math.round(this.many*k)
    const auto=r.autoClear;r.autoClear=false
    r.render(this.mesh,cam)
    r.autoClear=auto
  }
}
