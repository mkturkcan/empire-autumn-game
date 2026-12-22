import * as T from 'three'
import {heading,grade,tunnelShade} from './route.js'
import {dropLight,dropUniforms} from './scroscio.js'

// Pennacchio (plume): the water that tyres throw up, for the car one drives and the
// six nearest. Real roads only; pioggia.js owns it and draws it into the layer of the
// near drops, so nothing smears it and it takes no part in the scene pass.
//
// Two things, as on a photograph from the car behind:
// * the plume, fine water that hangs in the air. Behind each rear tyre a narrow, dense
//   tail that widens and rises to the waist, both grow together behind the car and thin
//   out within half a second of driving. A box behind every car is marched through its
//   density. The strands in it are fixed to the place, not to the car: the car drives
//   out of them, they pass the camera, and whoever follows drives through them.
// * the drops, too heavy to hang: thrown up and outward, each a short streak.
// Neither needs a buffer: a car is its place, way, speed and how much water is on the road.
const CARS=7
const shared=/*glsl*/`
  uniform vec4 wake[${CARS}],wakeWay[${CARS}]; // speed, water 0..1, rear axle behind the centre, half track; bend 1/m, slope, metres travelled, dice
  vec3 carAt(int i){return i==0?playerPos:cars[i-1].xyz;}
  vec3 carWay(int i){return i==0?playerDir:axes[i-1];}
`
const bodyVertex=dropLight+shared+/*glsl*/`
  uniform float inside;
  varying vec3 from,ray;   // the eye in the plume's own axes: across, up, behind the rear axle; the way per metre of depth
  varying float deep;
  flat varying int who;
  flat varying vec3 room;  // half width, height, length
  void main(){
    gl_Position=vec4(2.,2.,2.,1.);from=ray=vec3(0.);deep=1.;room=vec3(1.);
    int i=who=gl_InstanceID;
    vec4 w=wake[i],k=wakeWay[i];
    if(w.y<.015||i==0&&inside>.5)return;
    vec3 at=carAt(i),way=carWay(i),side=vec3(-way.z,0.,way.x);
    float S=i==0?min(7.,1.5+w.x*.3):min(34.,3.+w.x*1.15);
    room=vec3(w.w+.4+.055*S+.5*abs(k.x)*S*S,.5+.085*S,S);
    vec3 q=vec3(position.x*2.*room.x,(position.y+.5)*room.y,(position.z+.5)*(S+.5)-.5);
    float along=-w.z-q.z;
    vec3 P=at+way*along+side*q.x+vec3(0.,q.y+k.y*along,0.),rel=cameraPosition-at;
    vec4 V=viewMatrix*vec4(P,1.);
    float a=dot(rel,way);
    from=vec3(dot(rel,side),rel.y-k.y*a,-a-w.z);
    ray=q-from;deep=-V.z;
    gl_Position=projectionMatrix*V;
  }
`
const bodyFragment=dropLight+shared+/*glsl*/`
  uniform highp sampler2D seen;
  uniform sampler2D fields;
  uniform vec2 lens;
  uniform vec4 rainSun;
  uniform float clock,steps,resolutionY,flutter;
  varying vec3 from,ray;
  varying float deep;
  flat varying int who;
  flat varying vec3 room;
  void main(){
    vec4 w=wake[who],k=wakeWay[who];
    vec3 r=ray/max(deep,1e-3),e=1./(abs(r)+1e-5)*sign(r+1e-9);
    // Enter and leave the box, and no farther than what the last picture saw there.
    vec3 a=(vec3(-room.x,0.,-.5)-from)*e,b=(vec3(room.x,room.y,room.z)-from)*e,lo=min(a,b),hi=max(a,b);
    float code=texelFetch(seen,ivec2(gl_FragCoord.xy),0).a,z=1.-code*code*.3156167;
    float t0=max(.25,max(lo.x,max(lo.y,lo.z))),t1=min(min(hi.x,min(hi.y,hi.z)),lens.x/max(1e-6,1.-z+z*lens.x/lens.y));
    if(t1<=t0)discard;
    float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+flutter));
    // The water is densest where the ray ends, on the road and behind the tyre: the steps get shorter toward it.
    float leg=1./steps,span=t1-t0,stretch=length(r),lod=log2(max(1.,t0*180./resolutionY)),sum=0.,mean=0.;
    for(int i=0;i<18;i++){
      if(float(i)>=steps)break;
      float left=1.-leg*(float(i)+.2+.6*grain),t=t1-span*left*left;
      vec3 q=from+r*t;
      float s=max(q.z,0.),x=abs(q.x-.5*k.x*q.z*q.z),grow=pow(s,.72);
      // From the foot of the tyre, flat on the road under the bumper, then up and out behind the car.
      float wide=.075+.125*grow,tall=.035+.2*pow(s,.86),c=w.w*(1.+.012*s);
      // two tails, and what the draught under the car draws into the middle
      float near=(x-c)/wide,mid=x/(c+wide),tail=exp(-near*near)+.32*smoothstep(.2,2.6,s)*exp(-mid*mid*mid*mid);
      float h=max(0.,q.y)/tall,air=tail*exp(-h*sqrt(h))/(wide*tall)*smoothstep(-.1,.25,q.z)*(.28+.72*smoothstep(.2,1.9,s));
      if(air*span<.015)continue; // (most of the box is clear air: its strands need not be read, the whole ray would give less than 1/250)
      // Torn strands that spread like a fan from the tyre. Each stands where it was thrown up, so
      // they run past the camera; how far out and how high in the tail tells them apart.
      float past=k.z-q.z,fan=(x-c)/wide,own=q.x<.5*k.x*q.z*q.z?.37:0.;
      float big=textureLod(fields,vec2(past*.09375+k.w+own,fan*.13+h*.09+own),lod*.5).g;
      float fine=textureLod(fields,vec2(past*.21875+k.w*3.-own,fan*.41+h*.23),lod*.5).r;
      float puff=textureLod(fields,vec2(past*.4375+own,q.y*.8+q.x*.6),lod).b;
      float strand=smoothstep(.32,.68,big*.42+fine*.4+puff*.18);
      air*=(.2+1.9*strand*strand)*exp(-s/max(2.,w.x*.5))*2.*left*span;
      sum+=air;mean+=air*t;
    }
    // (one looks along the tail of the car ahead, and drives in it: that one is a cloud. One's own is seen from above.)
    float veil=(who==0?.64:.76)*(1.-.3*canopy)*(1.-exp(-sum*leg*stretch*(who==0?.066:.15)*w.y));
    if(veil<.004)discard;
    float t=mean/max(sum,1e-5);
    vec3 q=from+r*t,way=carWay(who),at=carAt(who);
    float along=-w.z-q.z;
    vec3 P=at+way*along+vec3(-way.z,0.,way.x)*q.x+vec3(0.,q.y+k.y*along,0.),toEye=normalize(cameraPosition-P);
    // Fine water gives back light from all sides; a single drop hardly does.
    vec3 lit=dropLight(P,toEye)*.7+keyLight*rainSun.w*.15;
    gl_FragColor=vec4(sqrt(lit*veil*.25),veil+(grain-.5)*.0039);
  }
`
const dropsVertex=dropLight+shared+/*glsl*/`
  uniform float clock,resolutionY,own,gain,inside;
  uniform vec3 windApparent;
  varying vec2 at;
  varying vec4 look; // cover, depth, -, -
  varying vec3 lit;
  void main(){
    gl_Position=vec4(2.,2.,2.,1.);at=position.xy;look=vec4(0.);lit=vec3(0.);
    int id=gl_InstanceID,car=float(id)<own?0:1+(id-int(own))%${CARS-1};
    vec4 w=wake[car],k=wakeWay[car];
    if(w.y<.03||car==0&&inside>.5)return;
    float T=car==0?.24:.5,b=clock/T+dice(id,3,911).x,turn=floor(b),age=(b-turn)*T;
    int n=int(mod(turn,4096.));
    vec4 h=dice(id,n,77),g=dice(id,n,78);
    if(h.w>w.y*1.15)return;
    float hand=h.x<.5?-1.:1.,brisk=.35+w.x/34.,size=.0002+.0009*h.z*h.z*h.z;
    // Off the tread: a little forward with the car, up as far as the arch lets it, and out.
    vec3 u=vec3(hand*(g.w<.25?-1.2*g.w:.2+3.1*(g.w-.25))*brisk,(.4+5.4*g.z*g.z)*brisk,w.x*(.02+.2*g.y*g.y));
    float hold=.05+150.*size,left=exp(-age/hold),go=hold*(1.-left);
    vec3 q=vec3(hand*(w.w+(h.y-.5)*.24)+u.x*go,.03+.05*g.x+u.y*go-9.81*hold*(age-go),.02+.2*g.x+w.x*age-u.z*go);
    if(q.y<.005)return;
    q.x+=.5*k.x*q.z*q.z;
    vec3 way=carWay(car),side=vec3(-way.z,0.,way.x);
    float along=-w.z-q.z;
    vec3 P=carAt(car)+way*along+side*q.x+vec3(0.,q.y+k.y*along,0.),local=P-cameraPosition;
    vec3 v=side*u.x*left+way*u.z*left+vec3(0.,u.y*left-9.81*hold*(1.-left),0.)-windApparent;
    vec3 C=mat3(viewMatrix)*local,V=mat3(viewMatrix)*v*(.0008+.0016*fract(h.y*31.7));
    float dist=length(C);
    if(-C.z<.45)return;
    vec3 sight=C/dist,across=cross(V,sight);
    float drawn=length(across);
    across=drawn>1e-5?across/drawn:vec3(1.,0.,0.);
    vec3 E=C+V*(position.y>0.?.5:-.5);
    if(E.z>-.3)return;
    float zc=-C.z,iris=.0034*max(0.,1.-zc/7.),pix=zc/(projectionMatrix[1].y*resolutionY),wide=sqrt(size*size+iris*iris+1.2*pix*pix);
    float cover=3.1416*size*size/(1.066*wide*(.78*drawn+1.07*wide))*gain;
    look=vec4(min(.2,cover)*(1.-.3*canopy)*(.25+1.1*g.x*g.x)*smoothstep(.45,1.1,zc)*(1.-smoothstep(30.,55.,zc)),zc,0.,0.);
    if(look.x<.004)return;
    vec3 dir=drawn>1e-5?cross(sight,across):vec3(0.,1.,0.);
    E+=across*wide*position.x+dir*wide*position.y*sign(dot(dir,V)+1e-9);
    gl_Position=projectionMatrix*vec4(E,1.);
    lit=dropLight(P,-local/dist)*look.x*.45;
  }
`
const dropsFragment=/*glsl*/`
  varying vec2 at;
  varying vec4 look;
  varying vec3 lit;
  uniform highp sampler2D seen;
  uniform vec2 lens;
  void main(){
    float a=texelFetch(seen,ivec2(gl_FragCoord.xy),0).a,z=1.-a*a*.3156167;
    if(lens.x/max(1e-6,1.-z+z*lens.x/lens.y)<look.y)discard;
    float x=1.-at.x*at.x,shape=x*x*(1.-smoothstep(.5,1.,abs(at.y)));
    gl_FragColor=vec4(sqrt(lit*shape*.25),look.x*shape);
  }
`
export class Pennacchio{
  constructor(u,sun){
    const U=value=>({value}),four=()=>Array.from({length:CARS},()=>new T.Vector4())
    u.wakeOn??={value:0}
    this.uniforms={...dropUniforms(u),wake:U(four()),wakeWay:U(four()),inside:U(0),seen:U(null),lens:U(new T.Vector2(.2,6600)),rainSun:sun,
      steps:U(9),resolutionY:U(1),flutter:U(0),own:U(1000),gain:U(30),windApparent:U(new T.Vector3())}
    const blend={transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
      blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}
    const make=(g,vertexShader,fragmentShader,side,name)=>{
      const m=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:this.uniforms,side,...blend});m.forceSinglePass=true
      const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.name=name;mesh.layers.enableAll();return mesh
    }
    const box=new T.BoxGeometry(1,1,1),cube=new T.InstancedBufferGeometry()
    cube.setAttribute('position',box.attributes.position);cube.setIndex(box.index);cube.instanceCount=CARS
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,2,3,0])
    // (from inside the box too: only its far walls are drawn)
    this.body=make(cube,bodyVertex,bodyFragment,T.BackSide,'Plumes');this.body.renderOrder=1
    this.drops=make(g,dropsVertex,dropsFragment,T.DoubleSide,'Wheel water');this.drops.renderOrder=2
    this.scene=new T.Scene();this.scene.add(this.body,this.drops)
    this.much=new Float32Array(CARS);this.last=-1;this.live=false;this.wash=0
  }
  // s: the drive; pool: traffic -> its car; local: the cars in the order of the uniform cars[]
  update(s,car,pool,local,water){
    const U=this.uniforms,wet=U.damp.value*(1-(U.snowCover?.value??0)),rain=U.rain.value,t=s.time||0
    const dt=this.last<0||t<this.last||t-this.last>.3?-1:t-this.last;this.last=t
    this.wash=0
    if(wet<.12){this.live=false;U.wakeOn.value=0;this.last=-1;return}
    this.live=false
    for(const w of U.wake.value)w.y=0
    this.put(0,s.d,s.l,1,s.vel||0,car.data,wet,rain,dt,water)
    for(const [a,mesh] of pool){
      const i=local.indexOf(mesh);if(i<0||i>=CARS-1)continue
      this.put(i+1,a.d,a.l,a.sign,a.speed,mesh.data,wet,rain,dt,water)
      // Close behind another car its water lands on the glass.
      const gap=(a.d-s.d),off=Math.abs(a.l-s.l)
      if(gap>4&&gap<42&&off<2)this.wash=Math.max(this.wash,this.much[i+1]*(1-gap/42)*(1-off/2)*(a.sign>0?1:.4))
    }
    U.wakeOn.value=1
    const a=heading(s.d)+(s.yaw||0),b=Math.sin(a),c=Math.cos(a),v=s.vel||0,q=s.sideVel||0
    U.windApparent.value.set(b*v+c*q,grade(s.d)*v,-c*v+b*q)
  }
  put(i,d,l,sign,v,data,wet,rain,dt,water){
    const speed=Math.max(0,v),fast=Math.min(1,Math.max(0,(speed-6)/21)),much=this.much
    const aim=(1-tunnelShade(d))*fast*fast*(3-2*fast)*Math.min(1,wet*(.2+.5*rain+.75*(water?.(l,d)??.28)))
    much[i]+=(aim-much[i])*(dt<0?1:Math.min(1,dt*9))
    if(much[i]<.015)return
    this.live=true
    // (the strands belong to the place: metres along the road, in whole repeats of the noise)
    const turn=(heading(d+8)-heading(d-8))/16
    this.uniforms.wake.value[i].set(speed,much[i],Math.abs(data.rear),(data.offset??.78)+.03)
    this.uniforms.wakeWay.value[i].set(turn*sign,grade(d)*sign,((d*sign)%64+64)%64,i*.173)
  }
  render(r,cam,previous,height,density,inside){
    if(!this.live||!previous)return
    const U=this.uniforms,k=Math.min(2,Math.max(.6,density))
    U.seen.value=previous;U.lens.value.set(cam.near,cam.far);U.resolutionY.value=height;U.inside.value=inside?1:0
    U.steps.value=k>1.5?16:k>.9?11:8;U.flutter.value=(U.flutter.value+.61803)%1
    U.own.value=Math.round(1100*k);U.gain.value=(U.rainShow.value||34)*.5*Math.min(1.5,(2/k)**.4)
    this.drops.geometry.instanceCount=Math.round(1900*k)
    const auto=r.autoClear;r.autoClear=false
    r.render(this.scene,cam)
    r.autoClear=auto
  }
}
