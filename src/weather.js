import * as T from 'three'
import {random,heading,grade,real} from './route.js'
import {Scroscio} from './scroscio.js'
import {lite,rich} from './leggero.js'

// Rain of the fictional road; the real roads have scroscio.js. It is integrated in
// world space. A periodic field around the eye keeps the number of drops bounded
// regardless of road length. The near field is empty to avoid drops in the
// cabin or a distracting full-frame white flash.
const vertex=/*glsl*/`
  uniform float clock,rain,dusk,resolutionY,under,canopy,lampsOn;
  uniform vec3 windApparent,viewerCell,windDrift,playerPos,playerDir;
  uniform vec4 windGust,cars[6],lampOutput[7];
  uniform vec3 axes[6];
  attribute vec4 seed;
  varying vec2 uv0;
  varying float intensity,depth;
  varying vec3 lit;
  const vec3 dimensions=vec3(32.,16.,32.);
  // Headlight on a drop: the beam ahead of a car with its cut-off, and far
  // more of it when it comes from behind the drop toward the eye.
  float beam(vec3 w,vec3 car,vec3 axis,float power){
    vec3 q=w-car;
    float f=dot(q.xz,axis.xz)-2.1,x=dot(q.xz,vec2(-axis.z,axis.x))/(.8+.32*max(f,0.)),y=q.y-.64;
    if(f<0.)return 0.;
    float on=smoothstep(0.,1.5,f)*exp(-x*x)*(1.-smoothstep(-.05,.3+.035*f,y))/(1.+f*f*.006);
    float through=max(0.,dot(normalize(q-vec3(0.,.64,0.)),normalize(cameraPosition-w)));
    through*=through;through*=through;
    return power*on*(.35+5.*through*through);
  }
  void main(){
    float size=fract(seed.x*84.227);
    // [pioggia] Gusts lean the fall: horizontal drift is integrated on the
    // CPU (windDrift) so a change of wind never jumps the field.
    float lean=windGust.z*.55;
    vec3 dropV=vec3(windGust.x*(lean+size*.52),-8.5-seed.w*3.13,windGust.y*(lean+size*.52));
    float loose=1.+size*.3;
    vec3 offset=fract((seed.xyz+vec3(0.,dropV.y*clock,0.)+windDrift*loose-viewerCell)/dimensions+.5)-.5;
    vec3 local=offset*dimensions;
    float dist=length(local);
    vec3 rel=dropV-windApparent;
    vec3 viewVelocity=mat3(viewMatrix)*rel;
    vec3 center=mat3(viewMatrix)*local;
    vec3 sight=normalize(center);
    vec3 axis=cross(viewVelocity,sight);axis*=inversesqrt(max(1.e-10,dot(axis,axis)));
    // A drop is a millimetre or two across and draws its streak in about a
    // hundredth of a second. Below a pixel it keeps the pixel's width and
    // gives up cover instead.
    vec3 trace=viewVelocity*(.0052+size*.0036);
    float pix=2.*max(.5,-center.z)/(projectionMatrix[1].y*resolutionY);
    float bodyWidth=.0008+.0011*size*size,width=max(bodyWidth,pix*.62);
    float fade=(1.-smoothstep(9.,15.8,dist))*smoothstep(1.1,2.6,dist);
    float strength=mix(.16,.42,size)*(.7+.3*rain);
    intensity=fade*strength*sqrt(bodyWidth/width)*(1.-canopy*.162)*(1.-under);
    depth=-center.z;
    lit=vec3(0.);
    if(lampsOn>.01&&fade>0.){
      vec3 w=local+cameraPosition;
      float sum=beam(w,playerPos,playerDir,lampOutput[0].x+lampOutput[0].y);
      for(int i=0;i<6;i++){
        vec3 o=cars[i].xyz-w;
        if(dot(o,o)<2500.)sum+=beam(w,cars[i].xyz,axes[i],lampOutput[i+1].x+lampOutput[i+1].y);
      }
      lit=vec3(1.,.93,.8)*sum*lampsOn*intensity*2.2;
    }
    vec3 eye=center+trace*position.y+axis*width*position.x;
    gl_Position=projectionMatrix*vec4(eye,1.);
    uv0=position.xy;
  }
`
const fragment=/*glsl*/`
  varying vec2 uv0;
  varying float intensity,depth;
  varying vec3 lit;
  uniform vec3 mist;
  void main(){
    float taper=(1.-smoothstep(.3,1.,abs(uv0.x)))*(1.-uv0.y*uv0.y);
    float cover=max(0.,intensity*taper);
    gl_FragColor=vec4(mist*.819+.348,cover);
  }
`

// The main buffer carries velocity categories in alpha. Translucent passes
// must leave those tags untouched or the paint acquires a trailing halo.
export const preserveTags={
  transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,
  blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
}
export function quad(){
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  g.setIndex([0,1,2,2,3,0])
  return g
}
export class Rainfall{
  constructor(scene,u){
    u.windGust??={value:new T.Vector4(.887,.462,3.2,0)}
    // Snow weather shares this hook: the renderer keeps one precipitation.
    this.snow=new Snowfall(scene,u)
    if(real){
      // Real roads: the drops go into a layer of their own that the film pass
      // joins after the temporal resolve, which wipes out most of a streak that
      // lives for one frame. The old road keeps them in the scene.
      this.near=new Scroscio(u);this.own=this.near.scene;this.mesh=this.near.mesh
      return
    }
    const g=quad(),rnd=random(45642)
    this.capacity=17736
    const seeds=new Float32Array(this.capacity*4)
    for(let i=0;i<seeds.length;i+=4){
      seeds[i]=rnd()*32
      seeds[i+1]=rnd()*16
      seeds[i+2]=rnd()*32
      seeds[i+3]=rnd()
    }
    g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
    this.uniforms={...u,canopy:u.forest,windApparent:{value:new T.Vector3()},viewerCell:{value:new T.Vector3()},resolutionY:{value:1},windDrift:{value:new T.Vector3()}}
    this.lastClock=0
    const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
      uniforms:this.uniforms,side:T.DoubleSide,...preserveTags})
    m.forceSinglePass=true
    const mesh=this.mesh=new T.Mesh(g,m)
    mesh.layers.set(2)
    mesh.name='Valley rain'
    mesh.frustumCulled=false
    mesh.renderOrder=203
    scene.add(mesh)
  }
  update(s,cam,h,view){
    this.snow.update(s,cam,h)
    if(this.near)return this.near.update(s,cam,view)
    const u=this.uniforms,mesh=this.mesh,rate=u.rain.value
    // [pioggia] integrate the gusting wind; showers thicken in the gusts.
    const g=u.windGust.value,now=u.clock.value,dt=Math.min(.1,Math.max(0,now-this.lastClock))
    this.lastClock=now
    u.windDrift.value.x=(u.windDrift.value.x+g.x*g.z*.55*dt)%(32*64)
    u.windDrift.value.z=(u.windDrift.value.z+g.y*g.z*.55*dt)%(32*64)
    mesh.visible=rate>.008
    if(!mesh.visible)return
    const a=heading(s.d)+s.yaw,b=Math.sin(a),c=Math.cos(a),v=s.vel||0,t=s.sideVel||0
    u.windApparent.value.set(b*v+c*t,grade(s.d)*v,-c*v+b*t)
    const p=cam.position
    u.viewerCell.value.set(p.x%32,p.y%16,p.z%32)
    u.resolutionY.value=h
    mesh.geometry.instanceCount=Math.floor(this.capacity*Math.min(1,rate*(.86+.22*g.w)))
  }
  render(r,cam,previous,height){this.near?.render(r,cam,previous,height)}
}

// Snow is a soft disc per flake in two periodic world-space boxes around the
// eye: a dense near layer with real parallax and a sparse far layer that
// reads as depth in the snow fog. Flakes fall slowly, drift with the wind and
// wobble; the apparent motion of a fast car stretches them into short
// streaks over a nominal exposure, keeping the flake's energy constant.
const snowVertex=/*glsl*/`
  uniform float clock,snowfall,dusk,resolutionY,under,canopy,near,lampGlow,brakePower;
  uniform vec2 entra;
  uniform vec3 windApparent,viewerCell,dimensions,playerPos,playerDir,vento,corso;
  attribute vec4 seed;
  varying vec2 uv0;
  varying vec3 lume;
  varying float intensity;
  varying vec2 forma;
  void main(){
    // Wet October snow falls in clumps: many of half a centimetre, a few as big as a coin; those sink fastest.
    float size=fract(seed.x*84.227),ph=seed.w*6.2832;size*=size;
    vec3 own=vec3(.34*sin(ph*3.),-.62-.75*size,.34*cos(ph*5.));
    vec3 drift=vec3(sin(clock*(1.1+.6*size)+ph),.25*sin(clock*(1.7+.4*size)+ph*2.),cos(clock*(.83+.5*size)+ph*1.7))*(.3-.12*size);
    vec3 local=(fract((seed.xyz+own*clock+corso+drift-viewerCell)/dimensions+.5)-.5)*dimensions;
    vec3 vel=own+vento,w=local+cameraPosition;
    // Behind a moving car the air is torn along: flakes whirl after it, drawn in over the lane.
    vec2 q=w.xz-playerPos.xz;float back=-dot(q,playerDir.xz),side=dot(q,vec2(-playerDir.z,playerDir.x)),v=length(windApparent);
    float wake=smoothstep(1.2,3.,back)*exp(-max(0.,back-3.)/(2.+.32*v))*exp(-side*side/(1.4+.16*max(0.,back)))*(1.-smoothstep(1.,3.2,w.y-playerPos.y))*min(1.,v*.07);
    if(wake>.01){
      float t=clock*5.+ph;
      local+=wake*vec3(.62*sin(t*1.3+seed.y*3.),.45*sin(t*1.7+seed.x*2.),.62*cos(t*1.1+seed.z*3.));
      vel=mix(vel,windApparent*.72+3.*vec3(cos(t*1.3),cos(t*1.7),-sin(t*1.1)),.8*wake);
    }
    float dist=length(local);
    // (at speed no longer exposed than the rest of the film, scia.js; it comes in from 15 to 33 mph)
    float going=smoothstep(6.7,15.,length(windApparent));
    vec3 center=mat3(viewMatrix)*local,trace=mat3(viewMatrix)*(vel-windApparent)*mix(.012,.006,going);
    float radius=.0055+.0125*size;
    float pix=max(.3,-center.z)/(projectionMatrix[1].y*resolutionY);
    // (the lens is set on the car: what drifts past in front of it is a pale soft disc)
    float blur=.011*max(0.,1.-dist*.32);
    float r=max(radius+blur,pix*1.05);
    // (in perspective: what comes toward the eye flies apart from the point ahead. Without that every flake was drawn along its own small drift, and at 40 mph they crossed one
    // another. Never longer than 60 rows of 1080: longer ones read as rain)
    vec2 t=trace.xy-going*center.xy*trace.z/min(center.z,-.3);
    t*=mix(1.,min(1.,.111*max(.3,-center.z)/(projectionMatrix[1].y*max(length(t),1.e-5))),going);
    float len=length(t);
    vec2 along=len>1.e-5?t/len:vec2(0.,1.),across=vec2(-along.y,along.x);
    vec2 offs=across*r*position.x+along*(r+.5*len)*position.y;
    float h=dimensions.x*.5;
    float fade=(1.-smoothstep(.72*h,.97*h,dist))*smoothstep(entra.x,entra.y,dist);
    // It comes in veils: a gust carries more, the lull after it less.
    vec2 g=(w.xz-vento.xz*clock*.6)*.05;
    float veil=.62+.5*sin(g.x*1.3+2.*sin(g.y*.7+clock*.05))*sin(g.y*1.1-clock*.07)+.3*sin(g.x*3.1+g.y*2.3);
    // (far off one drawn flake stands for the many around it)
    float energy=max(.42*(radius/r),(radius/r)*(radius/r)*r/(r+.5*len));
    intensity=fade*min(1.,energy*mix(3.2,2.3,near))*(.6+.4*size)*clamp(veil+.35*step(.5,near),.25,1.1)*(1.-under)*(1.-canopy*.25);
    // (out of focus it is round)
    forma=near>.5?vec2(ph,radius/(radius+1.6*blur)*r/(r+1.4*len)):vec2(0.);
    // the beam of the head lamps and the red of the tail lamps stand in it
    float fore=-back,rr=side*side+sq_(w.y-playerPos.y-.55);
    lume=vec3(1.,.9,.72)*lampGlow*(smoothstep(1.8,4.,fore)*exp(-rr/(.5+.035*fore*fore))*exp(-max(0.,fore)*.06))*1.1
        +vec3(1.,.05,.02)*lampGlow*(.18+.5*brakePower)*(smoothstep(1.9,2.4,back)*exp(-max(0.,back-2.)*.9)*exp(-side*side*.6)*exp(-abs(w.y-playerPos.y-.75)*1.6));
    gl_Position=projectionMatrix*vec4(center+vec3(offs,0.),1.);
    uv0=position.xy;
  }
`.replace('sq_(w.y-playerPos.y-.55)','(w.y-playerPos.y-.55)*(w.y-playerPos.y-.55)')
const snowFragment=/*glsl*/`
  varying vec2 uv0;
  varying vec3 lume;
  varying float intensity;
  varying vec2 forma;
  uniform vec3 mist,bounce,keyLight;
  void main(){
    float r=length(uv0);
    // several crystals hooked into each other: no two outlines alike
    if(forma.y>0.){float a=atan(uv0.y,uv0.x+(r<1.e-4?1.e-3:0.)),k=forma.x;r*=1.+forma.y*(.13*sin(a*2.+k*7.)+.1*sin(a*3.+k*13.)+.05*sin(a*7.+k*29.));}
    float disc=1.-smoothstep(.1,.95,r);
    vec3 c=bounce*1.18+keyLight*.32+mist*.18+lume;
    gl_FragColor=vec4(c,max(0.,intensity*disc));
  }
`
export class Snowfall{
  constructor(scene,u){
    // three boxes one inside the other: at the lens, over the lane, between here and the far trees (the light game: two, on a strong machine all three)
    this.layers=(rich?[[16,9,16,14000,1,.16,.5],[40,18,40,16000,0,5.2,7.6],[96,40,96,12000,0,14,19]]:lite?[[20,11,20,7000,1,.16,.5],[84,34,84,8000,0,7,10]]:[[16,9,16,19000,1,.16,.5],[40,18,40,26000,0,5.2,7.6],[96,40,96,19000,0,14,19]]).map(([x,y,z,count,near,...from],k)=>{
      const g=quad(),rnd=random(73021+k*977)
      const seeds=new Float32Array(count*4)
      for(let i=0;i<seeds.length;i+=4){
        seeds[i]=rnd()*x;seeds[i+1]=rnd()*y;seeds[i+2]=rnd()*z;seeds[i+3]=rnd()
      }
      g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
      const uniforms={...u,canopy:u.forest,near:{value:near},dimensions:{value:new T.Vector3(x,y,z)},
        windApparent:{value:new T.Vector3()},viewerCell:{value:new T.Vector3()},resolutionY:{value:1},vento:{value:new T.Vector3()},corso:{value:new T.Vector3()},entra:{value:new T.Vector2(...from)}}
      const m=new T.ShaderMaterial({vertexShader:snowVertex,fragmentShader:snowFragment,
        uniforms,side:T.DoubleSide,...preserveTags})
      m.forceSinglePass=true
      const mesh=new T.Mesh(g,m)
      mesh.layers.set(2)
      mesh.name=near?'Snowfall near':'Snowfall far'
      mesh.frustumCulled=false
      mesh.renderOrder=203
      mesh.visible=false
      scene.add(mesh)
      return {mesh,uniforms,count,dims:[x,y,z]}
    })
    this.mesh=this.layers[0].mesh
  }
  update(s,cam,h){
    const rate=this.layers[0].uniforms.snowfall.value
    const a=heading(s.d)+(s.yaw||0),b=Math.sin(a),c=Math.cos(a),v=s.vel||0,t=s.sideVel||0
    // the common wind carries them (vento.js), harder in a gust; its way is summed up, or a change of the wind would tear all flakes along
    const p=cam.position,L=this.layers[0].uniforms,W=L.windGust?.value,now=L.clock.value,dt=Math.min(.1,Math.max(0,now-(this.ora??now))),f=W?W.z*(.5+.45*W.w):1.4
    this.ora=now
    for(const {mesh,uniforms:u,count,dims} of this.layers){
      const q=u.corso.value;u.vento.value.set((W?W.x:.887)*f,0,(W?W.y:.462)*f)
      q.x=(q.x+u.vento.value.x*dt)%dims[0];q.z=(q.z+u.vento.value.z*dt)%dims[2]
      mesh.visible=rate>.008
      if(!mesh.visible)continue
      if(u.near.value)u.entra.value.set(...cam.near<.1?[1.05,1.7]:[.16,.5]) // (from the seat: none this side of the glass, at 60 mph they stood in the cabin as pale smears)
      u.windApparent.value.set(b*v+c*t,grade(s.d)*v,-c*v+b*t)
      u.viewerCell.value.set(p.x%dims[0],p.y%dims[1],p.z%dims[2])
      u.resolutionY.value=h
      mesh.geometry.instanceCount=Math.floor(count*Math.min(1,rate))
    }
  }
}
