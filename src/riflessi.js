import * as T from 'three'
import {lamps} from './lumi.js'
import {real,CHUNK} from './route.js'
import {lite} from './leggero.js'
import {roadSpan} from './reflection-band.js'
import {seats,fianchi} from './lamp-field.js'

// Reflections in the wet road. The planar mirror (renderer.js mirror()) used
// to redraw the whole roadside at almost display size, 2.2 ms at 4K. Nearly
// all of it stood on the screen one frame ago, so the first thing drawn into
// the mirror map is now this full-screen triangle: each texel's mirror ray is
// marched through the previous resolved frame (colour, with depth in alpha).
// Where it finds its target it writes that colour at the near plane; trees,
// houses and sky drawn afterwards fail the depth test there and only fill
// what the last frame could not see: the strip before the bumper, which
// mirrors what stands above the top edge of the picture. The road shader,
// the mips and the streaks keep working on one texture and one sampler.
// Cars are left to the geometry: they moved since, and the road ahead of
// one mirrors its nose, which the camera never saw.
// Where the ray went behind something nobody knows how thick that was. Such a
// find gets its own depth in the map, so what stands before it is drawn over it.
// (It used to count as hit up to half a metre behind a leaf: one leaf then
// filled a whole run of rays, and every crown in a pool was a set of organ pipes.)
const layer=31
const vertex=/*glsl*/`
varying vec2 at;
void main(){at=position.xy;gl_Position=vec4(position.xy,-1.,1.);}`
const fragment=/*glsl*/`
precision highp float;
uniform highp sampler2D seen;
uniform mat4 seenVP,ray,mine; // last frame's projection, the mirror rays and the map's own projection, all from the mirrored eye
uniform vec4 plane;        // road plane: normal, height above the mirrored eye
uniform vec2 lens;
uniform float phase;
uniform int bodyCount;
uniform vec4 bodies[7];    // cars from the mirrored eye, half length
uniform vec3 ways[7];
${lite?'uniform vec2 sponda[32];uniform float fasce; // the ends of the road in each band of rows (reflection-band.js)\n':''}varying vec2 at;
float eyeDepth(ivec2 p){
  float a=texelFetch(seen,p,0).a,z=1.-a*a*.3156167;
  return lens.x/max(1e-6,1.-z+z*lens.x/lens.y);
}
void main(){
  vec4 f=ray*vec4(at,1.,1.);
  vec3 dir=normalize(f.xyz);
  float rise=dot(dir,plane.xyz);
  if(rise<.0015)discard;
  float t0=plane.w/rise;
  if(t0>900.)discard;
${lite?/*glsl*/`  // Beside the road nobody looks: one read where the ray points to, for the coarser octaves at its edge, and nothing is drawn over that.
  if(fasce>.5){
    vec2 e=sponda[int(clamp((at.y*.5+.5)*32.,0.,31.))];float x=at.x*.5+.5;
    if(x<e.x||x>e.y){
      vec4 far=seenVP*vec4(dir,0.);
      gl_FragColor=vec4(min(textureLod(seen,clamp(far.xy/max(far.w,.001)*.5+.5,.002,.998),0.).rgb,vec3(40.)),1.);gl_FragDepth=0.;return;
    }
  }
`:''}  for(int i=0;i<bodyCount;i++){
    vec3 w=ways[i],o=dir*t0-bodies[i].xyz;
    vec3 a=vec3(o.x*-w.z+o.z*w.x,o.y-.95,dot(o,w)),b=vec3(dir.x*-w.z+dir.z*w.x,dir.y,dot(dir,w));
    vec3 k=(step(0.,b)*2.-1.)/max(abs(b),1e-5),n=-a*k,h=abs(k)*vec3(1.2,1.15,bodies[i].w);
    vec3 lo=n-h,hi=n+h;
    if(max(max(lo.x,lo.y),lo.z)<min(min(hi.x,hi.y),hi.z)&&min(min(hi.x,hi.y),hi.z)>0.)discard;
  }
  float noise=fract(52.9829189*fract(dot(gl_FragCoord.xy+phase*5.588,vec2(.06711056,.00583715))));
  vec4 A=seenVP*vec4(dir,0.),B=seenVP[3];
  ivec2 size=textureSize(seen,0);
  vec2 full=vec2(size);
  // Leave the road before the first test: the real surface undulates about
  // the plane, and a ray that starts under it would only find the road.
  float s=max(.15+.02*t0,(.05+.004*t0)/rise);
  float grow=pow(max(2.,700./s),1./19.),last=s*.4;
  s*=mix(1.,grow,noise);
  vec2 hit=vec2(-1.);
  float layer=1e9,way=-1.; // way: metres from the mirrored eye to an uncertain find
  bool open=true;int hidden=0;
  for(int i=0;i<20;i++){
    vec4 c=A*(t0+s)+B;
    if(c.w<=lens.x)break;
    vec2 q=c.xy/c.w*.5+.5;
    if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))break;
    float z=eyeDepth(min(ivec2(q*full),size-1)),over=c.w-z;
    float stride=abs(A.w)*(s-last);
    bool behind=over>.02+.002*z,first=open;
    if(behind)open=false;
    // Farther now than what stood behind the last free point, and that is out of
    // sight: the stride may have cleared its top edge. Whether the ray went in there
    // nobody knows, so six even steps look for it, and only then halving refines.
    bool leapt=!behind&&c.w>layer*1.002+.02;
    if(leapt||behind&&over<1.2*stride+.6+.03*z){
      float lo=last,hi=s,part=(s-last)/6.;
      bool inside=!leapt;
      for(int j=0;j<(leapt?11:7);j++){
        float m=inside?.5*(lo+hi):lo+part;
        if(!inside&&m>s-.5*part)break;
        vec4 e=A*(t0+m)+B;
        vec2 p=e.xy/e.w*.5+.5;
        if(e.w>eyeDepth(min(ivec2(p*full),size-1))){hi=m;inside=true;}else lo=m;
      }
      vec4 e=A*(t0+hi)+B;
      vec2 p=e.xy/e.w*.5+.5;
      float deep=e.w-eyeDepth(min(ivec2(p*full),size-1));
      if(deep>-.004*e.w&&deep<.09+.009*e.w){hit=p;if(!first)way=t0+hi;break;}
    }
    // Behind a wire it keeps its last free point for one step more: so the wall
    // beyond is found from every start, not from some (specks along the wires).
    hidden=behind?hidden+1:0;
    if(hidden!=1){last=s;layer=behind?1e9:z;}
    s*=grow;
    if(i==19&&open&&A.w>0.){
      // Nothing in the way: the far slopes and the sky, a direction only.
      // A ray that went behind something is left to the geometry instead:
      // through the crowns it came back with specks of bright cloud.
      vec2 p=A.xy/A.w*.5+.5;
      if(all(greaterThan(p,vec2(0.)))&&all(lessThan(p,vec2(1.)))&&eyeDepth(min(ivec2(p*full),size-1))>400.)hit=p;
    }
  }
  if(hit.x<0.)discard;
  // Hand over to the geometry along the top and bottom of the frame: a wavy seam, as if
  // the water moved, with only a little grain (all grain was a strip of noise). None at
  // the sides: driving on, what is there now stood farther in one frame ago, and a seam
  // made a darker strip of 40 pixels there.
  vec2 rim=min(hit,1.-hit),w=gl_FragCoord.xy;
  float seam=.5+.25*(sin(w.x*.21+1.7*sin(w.y*.13))+sin(w.y*.27+1.3*sin(w.x*.11)));
  if(rim.y<.034*seam+.01*noise)discard;
  // The map has fewer points than the picture it looks into: with one look for each of them a crown in a pool was a heap of single leaves, another heap in every frame.
  vec2 e=.125*vec2(dFdx(at.x),dFdy(at.y)),o=vec2(e.x,-e.y);
  vec3 c=min(textureLod(seen,hit+e,0.).rgb,vec3(40.))+min(textureLod(seen,hit-e,0.).rgb,vec3(40.))+min(textureLod(seen,hit+o,0.).rgb,vec3(40.))+min(textureLod(seen,hit-o,0.).rgb,vec3(40.));
  gl_FragColor=vec4(.25*c,1.);
  gl_FragDepth=0.;
  if(way>0.){
    // A little before the thing itself, or its own card in the geometry would lie over it.
    vec4 e=mine*vec4(dir*max(.5,way*.98-.3),1.);
    gl_FragDepth=clamp(e.z/e.w*.5+.5,0.,.99998);
  }
}`

// The eight street lamps, porches and windows that matter to the wet road
// before the car. The road shader (surface.js) draws a column for each: the
// mirror map alone dilutes a lamp glass of a few pixels to nothing.
export function wetLampUniforms(u){
  // Each car's own lamps (lamp-field.js measures them on its body): with one place for all, the columns of a pickup stood beside the lamps that one saw in the same water.
  u.lampSeats??={value:seats};u.lampSides??={value:fianchi}
  u.wetLampAt??={value:Array.from({length:8},()=>new T.Vector4())}
  u.wetLampTone??={value:Array.from({length:8},()=>new T.Vector3())}
  u.wetLampCount??={value:0}
  u.mirrorWood??={value:0}
}
const reach={window:26,porch:34,sign:34}
export function wetLamps(u,eye,dir,seen){
  const level=u.damp.value>.05&&u.snowCover.value<.5?u.lumiRect?.value.w??0:0
  if(level<.01||!lamps.length){u.wetLampCount.value=0;seen.x=NaN;return}
  if(!(Math.hypot(eye.x-seen.x,eye.z-seen.z)<4&&seen.n===lamps.length)){
    seen.x=eye.x;seen.z=eye.z;seen.n=lamps.length;seen.list=[]
    for(const a of lamps){
      const dx=a.x-eye.x,dz=a.z-eye.z,ahead=dx*dir.x+dz*dir.z,far=Math.hypot(dx,dz)
      if(far>150||ahead<-4||Math.abs(dx*dir.z-dz*dir.x)>(reach[a.kind]||40))continue
      seen.list.push([far/(a.power+.05),a])
    }
    seen.list.sort((a,b)=>a[0]-b[0]);seen.list.length=Math.min(8,seen.list.length)
  }
  let n=0
  for(const [,a] of seen.list){
    // Fade in at the end of the reach, so none pops up in the road.
    const far=Math.hypot(a.x-eye.x,a.z-eye.z),fade=Math.min(1,Math.max(0,(150-far)/40))
    u.wetLampAt.value[n].set(a.x,a.y,a.z,level*a.power*fade*9)
    u.wetLampTone.value[n++].set(a.r,a.g,a.b)
  }
  u.wetLampCount.value=n
}

export class Riflessi{
  constructor(u){
    this.u={seen:{value:null},seenVP:{value:new T.Matrix4()},ray:{value:new T.Matrix4()},mine:{value:new T.Matrix4()},plane:{value:new T.Vector4()},
      lens:{value:new T.Vector2(.2,6600)},phase:{value:0},bodyCount:{value:0},
      bodies:{value:Array.from({length:7},()=>new T.Vector4())},ways:{value:Array.from({length:7},()=>new T.Vector3(0,0,1))},
      ...lite?{sponda:{value:new Float32Array(64)},fasce:{value:0}}:{}}
    this.shared=u
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))
    const mesh=this.mesh=new T.Mesh(g,new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:this.u,
      depthFunc:T.AlwaysDepth,depthWrite:true,depthTest:true}))
    mesh.name='Screen reflections'
    mesh.frustumCulled=false
    mesh.renderOrder=-1e4
    mesh.layers.set(layer)
    mesh.visible=false
    this.eye=new T.Vector3(1e9,0,0)
    this.toMirror=new T.Matrix4()
    this.enabled=true
  }
  attach(scene,camera){scene.add(this.mesh);camera.layers.enable(layer)}
  // The picture that optics.previous holds was taken from here.
  remember(cam){this.eye.copy(cam.position);this.fov=cam.fov;this.dir=cam.getWorldDirection(this.dir??new T.Vector3())}
  // Only the road reads the map, but where a village has wet lots and drives in sight, they do as well (real-casa.js): then all of it is worked out.
  limit(g,cam,projection){
    const f=this.u.fasce;if(!f)return
    f.value=0;if(!real||!this.mesh.visible||this.whole)return
    const all=g.realBuildings?.userData.meshes??[],e=cam.position,v=cam.getWorldDirection(this.v??=new T.Vector3())
    if(this.known!==all.length){this.known=all.length;this.lots=all.filter(m=>/^Drives/.test(m.name)&&m.ball)}
    for(const {ball,r} of this.lots)for(let i=0;i<r.length;i++){
      const x=ball[4*i]-e.x,z=ball[4*i+2]-e.z,b=ball[4*i+3],l=Math.hypot(x,z);if(l-b<200&&(l<b||x*v.x+z*v.z>-b))return
    }
    if(roadSpan(g.chunks,projection,e,this.u.sponda.value,CHUNK/2+1))f.value=1
  }
  // mirror: the mirrored camera; normal and foot: the road plane; h: height
  // of the eye above it. Skipped after a cut, when the last frame is of
  // another place.
  prime(optics,cam,mirror,normal,h,cut,frame){
    wetLamps(this.shared,cam.position,cam.getWorldDirection(this.v??=new T.Vector3()),this.seen??={})
    // Pools on the road, on the presets with a sharp mirror: trunks and leaves of the near trees in it (nature.js).
    const k=this.shared
    if(k.mirrorWood)k.mirrorWood.value=real&&this.fine&&k.damp.value>.2&&k.snowCover.value<.5?1:0
    const v=this.v??=new T.Vector3()
    const near=!cut&&this.enabled&&h>.05&&this.fov!==undefined&&this.eye.distanceToSquared(cam.position)<25&&
      cam.getWorldDirection(v).dot(this.dir)>.93&&Math.abs(this.fov-cam.fov)<6
    this.mesh.visible=near
    if(!near)return
    const u=this.u,at=mirror.position
    u.seen.value=optics.previous.texture
    u.seenVP.value.copy(optics.oldVP).multiply(this.toMirror.makeTranslation(at.x,at.y,at.z))
    u.ray.value.copy(mirror.matrixWorld).setPosition(0,0,0).multiply(mirror.projectionMatrixInverse)
    u.mine.value.copy(u.ray.value).invert()
    u.plane.value.set(normal.x,normal.y,normal.z,h)
    u.lens.value.set(cam.near,cam.far)
    u.phase.value=frame%16
    const s=this.shared,b=u.bodies.value,w=u.ways.value
    let n=0
    const add=(p,d,half)=>{
      const x=p.x-at.x,y=p.y-at.y,z=p.z-at.z
      if(x*x+z*z>4e4)return
      b[n].set(x,y,z,half);w[n].copy(d);n++
    }
    add(s.playerPos.value,s.playerDir.value,2.75)
    for(let i=0;i<6;i++)add(s.cars.value[i],s.axes.value[i],3.1)
    u.bodyCount.value=n
  }
}
