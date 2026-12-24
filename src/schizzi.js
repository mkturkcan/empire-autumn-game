import * as T from 'three'
import {dropLight,dropUniforms} from './scroscio.js'

// Schizzi (splashes): where the rain lands. Places by the thousand on everything that lies
// open to the sky: road, bonnet and roof, guard rails, wall caps, stones, leaves. Nobody has to
// know these surfaces: every place is taken from the depth of the last picture. A small float
// map (one texel a splash) keeps it: a texel whose time is up looks at up to three points of
// that picture, takes the first that faces up, and holds it, in the world or on the player's
// car, until the splash is over. All on the graphics card, nothing is read back.
//
// Owned by the rain (rovescio.js), which also says how a splash looks; a splash lives for five
// frames. Without float targets there is no map, and the simple splashes on the road stay.
const placeVertex=/*glsl*/`void main(){gl_Position=vec4(position.xy,0.,1.);}`
export const timing=/*glsl*/`
  uniform float now;
  uint pcg(uint v){uint s=v*747796405u+2891336453u,w=((s>>((s>>28u)+4u))^s)*277803737u;return (w>>22u)^w;}
  float roll(int a,int b,int c){return float(pcg(uint(a)+pcg(uint(b)+pcg(uint(c))))>>8u)*(1./16777216.);}
  // Each splash slot has its own beat: x how far this beat has come, y its number, z its length.
  vec3 beat(int n){
    float P=.15+.17*roll(n,1,2),t=now/P+roll(n,3,4),k=floor(t);
    return vec3(t-k,mod(k,1024.),P);
  }
`
const placeFragment=side=>timing+/*glsl*/`
  uniform highp sampler2D last,depth,scene;
  uniform mat4 back,toShell; // clip of the last picture -> metres from the origin; from there -> the car's own axes
  uniform vec3 shift,eye;    // how far the origin has moved; the eye of the last picture
  uniform vec2 part,reach;   // used share of the target; nearest and farthest place
  uniform float mine; // 1: one place in eight is looked for on the player's car alone
  uniform float fresh,span,pace,still; // span: tangent of half the field; pace: 0 the car stands, 1 it drives; still: 1 time stands, a photograph
  uniform mat4 front,fromShell; // the ways back: metres from the origin -> clip of the last picture; the car's axes -> metres from the origin
  vec3 at(vec2 uv){
    vec4 p=back*vec4(uv*2.-1.,textureLod(depth,uv*part,0.).r*2.-1.,1.);
    return p.xyz/p.w;
  }
  // Did the last picture show this place?
  bool shown(vec3 p){
    vec4 c=front*vec4(p,1.);
    if(c.w<=0.||max(abs(c.x),abs(c.y))>c.w)return false;
    float d=length(p-eye);
    return length(at(c.xy/c.w*.5+.5)-eye)>d*.95-.05;
  }
  void main(){
    ivec2 id=ivec2(gl_FragCoord.xy);
    int n=id.y*${side}+id.x;
    vec4 old=texelFetch(last,id,0);
    vec3 b=beat(n);
    // w: number of the beat and a quarter for each kind: 0 none, 1 ground, 2 the car, 3 leaves and grass
    float kind=floor(fract(old.w)*4.+.5);
    // (A splash keeps its place until its beat is over. In a photograph no beat ever ends: there the ones the camera has left behind come back where it looks now.)
    if(fresh<.5&&abs(floor(old.w)-b.y)<.5&&(still<.5||kind>.5&&shown(kind==2.?(fromShell*vec4(old.xyz,1.)).xyz:old.xyz+shift))){gl_FragColor=vec4(old.xyz+(kind==2.?vec3(0.):shift),old.w);return;}
    gl_FragColor=vec4(0.,0.,0.,b.y);
    int k=int(b.y);
    for(int i=0;i<3;i++){
      vec2 uv=vec2(roll(n,k,11+i),.012+.8*pow(roll(n,k,23+i),1.25));
      bool own=mine>.5&&(n&7)==0;
      if(own){
        // (of the whole picture the car takes a tenth: its roof had a splash here and there. What stands over it in a downpour is a fringe of them.)
        vec4 c=front*(fromShell*vec4((roll(n,k,51+i)-.5)*1.9,.55+.95*roll(n,k,57+i),(roll(n,k,63+i)-.5)*4.6,1.));
        uv=c.xy/max(c.w,1e-3)*.5+.5;
        if(c.w<.3||min(uv.x,uv.y)<.004||max(uv.x,uv.y)>.996)continue;
      }
      if(textureLod(depth,uv*part,0.).r>=.99999)continue;
      vec3 p=at(uv);
      float d=length(p-eye);
      // (as many to the square metre near the eye as farther off. At speed the near ones are out of the picture before they are over, so there may be more.)
      if(d<reach.x||d>reach.y||!own&&roll(n,k,35+i)>mix(clamp(d*sqrt(d)*.027,.12,1.),1.,pace))continue;
      float tag=textureLod(scene,uv*part,0.).a;
      if(own&&tag>.39)continue;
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
export class Schizzi{
  // side: how many, squared; mesh(uniforms): what draws them.
  constructor(u,{side,mesh}){
    const U=value=>({value})
    this.now=U(0)
    this.place={now:this.now,last:U(null),depth:U(null),scene:U(null),back:U(new T.Matrix4()),toShell:U(new T.Matrix4()),shift:U(new T.Vector3()),mine:U(0),
      eye:U(new T.Vector3()),part:U(new T.Vector2(1,1)),reach:U(new T.Vector2(1.2,34)),fresh:U(1),span:U(.5),pace:U(0),still:U(0),front:U(new T.Matrix4()),fromShell:U(new T.Matrix4())}
    this.uniforms={...dropUniforms(u),now:this.now,places:U(null),shell:U(new T.Matrix4()),origin:U(new T.Vector3()),resolutionY:U(1)}
    const tri=new T.BufferGeometry()
    tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    this.placer=new T.Mesh(tri,new T.ShaderMaterial({vertexShader:placeVertex,fragmentShader:placeFragment(side),uniforms:this.place,depthTest:false,depthWrite:false}))
    this.placer.frustumCulled=false
    this.mesh=mesh(this.uniforms)
    this.flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const map=()=>new T.WebGLRenderTarget(side,side,{type:T.FloatType,depthBuffer:false,stencilBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false})
    this.maps=[map(),map()];this.ready=null
    this.base=new T.Vector3(1e9,0,0);this.m=new T.Matrix4();this.v=new T.Vector3();this.was=new T.Vector3();this.lastTime=-1
    this.sight=new Float64Array(7);this.seen=new Float64Array(7);this.sown=new Float64Array(7);this.frozen=this.again=false
  }
  // Choose the places. Runs before the new picture is drawn, so the scene target still
  // holds the depth of the last one; optics: its matrices. anew: everything is drawn anew, perhaps into a target of another size that holds no picture yet.
  choose(r,optics,scene,cam,car,time,inside,anew){
    this.ready??=!!r.getContext().getExtension('EXT_color_buffer_float')
    const p=this.place,eye=this.was,depth=scene?.depthTexture,jump=eye.distanceToSquared(cam.position)>900 // (the last picture shows another place)
    // Time stands still: a photograph. At its beginning all are sown anew, evenly: at speed they lie closest at the lower edge of the view, and a car that
    // was stopped in the middle of it stood in a ring of them. Then they follow the camera, one picture behind: again asks for one more (main.js). Where it comes
    // to rest a step or more from the place they were sown for, they are sown for that view: close by there were too few of them.
    const frozen=time===this.lastTime,first=frozen&&!this.frozen
    const e=cam.matrixWorld.elements,s=this.sight,q=this.sown,last=this.seen;let moved=false;last.set(s)
    for(let i=0;i<7;i++){const v=i<3?e[12+i]:i<6?e[5+i]:cam.projectionMatrix.elements[5];if(Math.abs(v-s[i])>1e-4)moved=true;s[i]=v}
    const away=Math.hypot(s[0]-q[0],s[1]-q[1],s[2]-q[2])>1.2||s[3]*q[3]+s[4]*q[4]+s[5]*q[5]<.96||Math.abs(s[6]/q[6]-1)>.3
    const fresh=!this.live||frozen&&!anew&&(first||away&&!moved)||time<this.lastTime||time-this.lastTime>.4
    this.frozen=frozen;this.lastTime=time;this.again=frozen&&(first||moved)
    if(jump||!this.ready||!depth||!optics){eye.copy(cam.position);return this.live=false}
    this.now.value=time%4096
    // A target that has just got another size holds no picture yet. Nor may its depth be asked for: three gives the texture its new size when it is first
    // drawn on, and one that was read before keeps the old size for good (the photograph that a player saves came out in pieces). All stay where they are.
    if(depth.image.width!==scene.width||depth.image.height!==scene.height)return this.live
    p.still.value=frozen&&!anew?1:0
    // Metres from a point that follows the eye in steps: far from the start of the road floats are too coarse for a splash.
    const o=this.base,old=this.v.copy(o)
    if(o.distanceToSquared(cam.position)>250*250){o.set(Math.round(cam.position.x),Math.round(cam.position.y),Math.round(cam.position.z));p.fresh.value=1}
    else p.fresh.value=fresh?1:0
    if(p.fresh.value)q.set(last) // (from the last picture, so for its camera)
    p.shift.value.subVectors(old,o)
    p.back.value.copy(optics.oldVP).invert().premultiply(this.m.makeTranslation(-o.x,-o.y,-o.z))
    p.front.value.copy(p.back.value).invert()
    if(!this.live)eye.copy(cam.position)
    p.eye.value.subVectors(eye,o);eye.copy(cam.position)
    p.mine.value=car&&!inside&&car.visible!==false?1:0
    if(car){
      // (three moves the car just before it draws; the layer is drawn earlier)
      this.uniforms.shell.value.compose(car.position,car.quaternion,car.scale)
      p.toShell.value.copy(optics.oldBody).invert().multiply(this.m.makeTranslation(o.x,o.y,o.z))
      p.fromShell.value.copy(p.toShell.value).invert()
    }
    const v=scene.viewport;p.part.value.set(v.z/scene.width,v.w/scene.height)
    p.span.value=1/cam.projectionMatrix.elements[5];p.pace.value=frozen?0:Math.min(1,Math.max(0,(this.uniforms.runPace.value-4)/12))
    p.reach.value.set(inside?1.5:.9,34)
    p.depth.value=depth;p.scene.value=scene.texture
    const [a,b]=this.maps
    p.last.value=a.texture
    r.setRenderTarget(b);r.render(this.placer,this.flat)
    this.maps=[b,a];this.uniforms.places.value=b.texture;this.uniforms.origin.value.copy(o)
    return this.live=true
  }
}
