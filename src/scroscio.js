import * as T from 'three'
import {heading,grade} from './route.js'
import {lite,rich} from './leggero.js'
import {ventoGLSL} from './vento.js'
import {lookUp} from './lastra.js'

// Scroscio (downpour): the drops that fall from 3 to 16 m before the eye, real roads
// only (weather.js owns one, pioggia.js draws it into its layer and joins that in
// the film pass). What makes it rain instead of scratches on a film:
//
// * Sizes as in nature: many small drops and few big ones (Marshall and Palmer),
//   half a millimetre to five, each at its own speed, 3 to 9 m/s (Atlas).
// * A streak is as long as the drop falls, as seen from the car, in 1/120 s.
// * It covers what a drop covers in that time: its cross section spread over the
//   streak. So the near ones, out of focus before a lens that looks at the car, are
//   wide, soft and faint; the far ones, finer than a pixel, melt into a veil. (Taken
//   by the letter rain is all but invisible on a photograph without a light behind
//   it. The eye sees much more of it than a camera: u.rainShow says how much more.)
// * It has the colour of the light it gathers. Before a bright sky it is hardly seen,
//   before dark firs it shines, in a beam, a brake light, under a street lamp or
//   against the sun it burns.
//
// Closer than 3 m there are only a few big ones, far out of focus before a lens that looks at the
// car: broad soft breaths along the wind (a sharp one would be a scratch right across the picture). Two boxes about the eye, 16 and 32 m wide, repeat without end;
// each has the drops for its distance, the small ones close by. No buffers: a drop is its number.
// The lamps of a car in water that flies (contact-trails.js asks too).
export const lampade=/*glsl*/`
  // Head lamps on a drop: the beam before a car with its cut-off; far more of it
  // comes through a drop that hangs between the lamp and the eye.
  float beam(vec3 q,vec3 axis,vec3 toEye){
    float f=dot(q.xz,axis.xz)-2.1,x=dot(q.xz,vec2(-axis.z,axis.x))/(.8+.32*max(f,0.)),y=q.y-.64;
    if(f<0.)return 0.;
    float on=smoothstep(0.,1.5,f)*exp(-x*x)*(1.-smoothstep(-.05,.3+.035*f,y))/(1.+f*f*.006);
    float through=max(0.,dot(normalize(q-vec3(0.,.64,0.)),toEye));
    through*=through;through*=through;
    return on*(.35+5.*through*through);
  }
  // Tail and brake lamps: red, close behind the car.
  float ember(vec3 q,vec3 axis){
    q+=axis*2.25-vec3(0.,.78,0.);
    float r2=dot(q,q);
    return max(0.,-dot(q,axis))*inversesqrt(r2+1e-4)/(.22+r2);
  }
`
// Light that a drop at p throws on toward the eye, for one that covers the pixel.
export const dropLight=/*glsl*/`
  uniform float canopy,lampsOn,brakePower;
  uniform vec3 playerPos,playerDir,sun,keyLight,bounce;
  uniform vec4 cars[6],lampOutput[7],wetLampAt[8];
  uniform vec3 axes[6],wetLampTone[8];
  uniform int wetLampCount;
  float sq(float x){return x*x;}
  uvec4 pcg4d(uvec4 v){
    v=v*1664525u+1013904223u;
    v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;
    v^=v>>16u;
    v.x+=v.y*v.w;v.y+=v.z*v.x;v.z+=v.x*v.y;v.w+=v.y*v.z;
    return v;
  }
  vec4 dice(int a,int b,int c){return vec4(pcg4d(uvec4(uint(a),uint(b),uint(c),77u)))*(1./4294967296.);}
  ${lampade}
  vec3 dropLight(vec3 p,vec3 toEye){
    // Against a sun that looks in under the cloud every drop glows. Clear water: it takes little
    // of the colour of that sun (what it takes shows at its edge, see the fragments).
    float to=max(0.,-dot(toEye,sun)),to4=to*to*to*to;
    vec3 lit=mix(vec3(dot(keyLight,vec3(.3,.59,.11))),keyLight,.38)*(.08+.36*to4+2.*to4*to4*to4)*(1.-.55*canopy);
    // Lamps are strong at dusk; under a day sky, even a dark one, a drop hardly shows them.
    float dim=min(1.3,.21/(.05+dot(bounce,vec3(.3,.59,.11))));
    if(lampsOn+brakePower>.01){
      lit+=vec3(1.,.93,.8)*(beam(p-playerPos,playerDir,toEye)*(lampOutput[0].x+lampOutput[0].y)*lampsOn*1.5*dim);
      lit+=vec3(1.,.06,.025)*(ember(p-playerPos,playerDir)*(lampOutput[0].z+lampOutput[0].w)*(.04+.22*lampsOn+.8*brakePower)*dim);
      ${lite?'':/*glsl*/`for(int i=0;i<6;i++){
        vec3 q=p-cars[i].xyz;
        if(dot(q,q)>2500.)continue;
        lit+=vec3(1.,.93,.8)*(beam(q,axes[i],toEye)*(lampOutput[i+1].x+lampOutput[i+1].y)*lampsOn*1.5*dim);
        lit+=vec3(1.,.06,.025)*(ember(q,axes[i])*(lampOutput[i+1].z+lampOutput[i+1].w)*(.04+.22*lampsOn+.8*cars[i].w)*dim);
      }`}
    }
    ${lite?'':/*glsl*/`for(int i=0;i<wetLampCount;i++){
      vec3 q=wetLampAt[i].xyz-p;
      lit+=wetLampTone[i]*(wetLampAt[i].w*.5/(1.2+dot(q,q)));
    }`}
    return lit;
  }
`
const vertex=dropLight+/*glsl*/`
  uniform float clock,rain,resolutionY,under,nearest;
${lite?'':ventoGLSL}  uniform vec3 windApparent,viewerCell,windDrift,leafDrip;
  uniform vec4 windGust,shutterLens; // exposure s, iris radius m, focus m, gain
  varying vec2 at;
  varying vec4 look; // cover, depth, how much it swings, phase
  varying vec3 lit;
${lite?/*glsl*/`  varying vec2 given; // gain of the exposure as in optics.js, how hard it rains there (rainFront of pioggia.js)
  uniform sampler2D meter,gustMap;
  uniform float exposure,autoKey,keyShift,autoStrength,autoLow,autoHigh;
  uniform vec4 gustS,gustC;
  uniform vec3 rainFall;
`:''}  void main(){
    gl_Position=vec4(2.,2.,2.,1.);
    at=position.xy;look=vec4(0.);lit=vec3(0.);
    ${lite?'given=vec2(0.);':''}
    int id=gl_InstanceID,kind=id&15; // seven in 16 within 8 m, the rest far
    vec4 h=dice(id,17,4099);
    bool fat=float(id)+.5<leafDrip.x; // off the leaves: heavier, slower
    bool close=!fat&&float(id)+.5<leafDrip.x+64.; // the same few on every machine
    if(close&&nearest<2.3)return; // (not in the cabin)
    float S=close?6.:fat||kind>6?32.:16.;
    float D=fat||close?3.4+1.6*h.w:min(5.2,(kind>6?1.6:1.1)-log(1.-.985*h.w)*.4762); // mm
    float fall=fat?5.2+2.2*h.w:9.65-10.3*exp(-.6*D),loose=fat?.55:1.+.3*fract(h.w*91.7);
    vec3 offset=fract(h.xyz+(vec3(0.,-fall*clock,0.)+windDrift*loose-viewerCell)/S+.5)-.5,local=offset*S;
    float dist=length(local);
    float shell=close?smoothstep(.8,1.4,dist)*(1.-smoothstep(2.3,2.95,dist)):fat?smoothstep(2.6,4.2,dist)*(1.-smoothstep(13.,15.8,dist)):
      kind>6?smoothstep(6.6,7.8,dist)*(1.-smoothstep(13.,15.8,dist)):
      1.-smoothstep(6.6,7.8,dist);
    shell*=(close?1.:smoothstep(nearest,nearest*1.7,dist))*(1.-under)*(fat?mix(.55,1.,smoothstep(0.,.1,rain)):1.-.38*canopy);
    if(shell<.004)return;
    ${lite?'':`if(fat){
      // A squall shakes the water out of a crown: where the gust rises they come down in a burst.
      vec2 tl=ventoTL(local.xz+cameraPosition.xz);
      float hit=max(0.,ventoGust(ventoSheet(tl,-.7,0.,16.).z)-ventoGust(ventoSheet(tl,-1.7,0.,16.).z));
      if(fract(h.w*57.31+h.y*3.7)>.32+1.4*hit)return;
    }`}
    vec3 C=mat3(viewMatrix)*local;
    if(-C.z<.2)return;
    vec3 rel=vec3(windGust.x*windGust.z*.55*loose,-fall,windGust.y*windGust.z*.55*loose)-windApparent;
    // No two streaks alike: one drop shows the sky, the next the dark trees behind the car, and
    // each is in the light for a part of the time only. Most are next to nothing, few are bright.
    float glad=min(2.6,-.62*log(.004+fract(h.w*37.31+h.x*11.7))),part=.35+.95*fract(h.y*53.7+h.z*7.1);
    vec3 V=mat3(viewMatrix)*rel*shutterLens.x*part,sight=C/dist,side=cross(V,sight);
    float drawn=length(side); // metres it moves across the line of sight
    side=drawn>1e-5?side/drawn:vec3(1.,0.,0.);
    // Not through the lens: cut the end that comes too close.
    float back=.5,ahead=.5;
    if(V.z>0.)ahead=min(ahead,max(0.,(-.12-C.z)/V.z));else back=min(back,max(0.,(-.12-C.z)/max(1e-5,-V.z)));
    vec3 E=C+V*(position.y>0.?ahead:-back);
    // (sharp from the car on: only what falls before the focus melts)
    float r=.0005*D,z=-E.z,iris=shutterLens.y*sq(max(0.,1.-z/shutterLens.z)),rows=projectionMatrix[1].y*min(resolutionY,1500.),pix=z/rows;
    if(close)iris=.028*sq(1.-z/shutterLens.z);
    float w=sqrt(r*r+iris*iris+1.2*pix*pix),zc=-C.z,ic=shutterLens.y*sq(max(0.,1.-zc/shutterLens.z)),pc=zc/rows;
    if(close)ic=.028*sq(1.-zc/shutterLens.z);
    float wc=sqrt(r*r+ic*ic+1.2*pc*pc);
    float cover=3.1416*r*r/(1.066*wc*(.78*drawn*(ahead+back)+1.07*wc))*shutterLens.w*(kind>6?3.8:2.2);
    // One that comes straight at the eye is a point, and a field of points is dust, not rain.
    float line=mix(.05,1.,smoothstep(3.,14.,drawn/wc))*min(1.,sqrt(resolutionY/1500.)); // (on a small picture a thread is too wide: fainter)
    // (the close ones long, wide and next to nothing; the threads one sees hang in the middle)
    look=vec4(shell*min(close?.09:.6,min(close?.075:fat?.3:mix(.02,.36,smoothstep(2.8,6.,dist)),cover)*line*glad),zc,fat?.15:.45*smoothstep(1.,3.,D),h.x*6.2832);
    // Caps: the streak is as much longer as the drop is wide.
    vec3 dir=drawn>1e-5?cross(sight,side):vec3(0.,1.,0.);
    E+=side*w*position.x+dir*w*position.y*sign(dot(dir,V)+1e-9);
    gl_Position=projectionMatrix*vec4(E,1.);
    if(abs(gl_Position.x)>1.6*gl_Position.w||abs(gl_Position.y)>1.6*gl_Position.w)return;
    // A drop is a lens with the whole bright sky in it, not the mean of sky and ground (rainTone): before
    // dark things it is a bright thread, before the sky it hardly shows.
    lit=(dropLight(local+cameraPosition,-local/dist)*mix(.9,2.6,smoothstep(2.5,8.,dist))+mix(vec3(dot(bounce,vec3(.3,.59,.11))),bounce,.4)*1.6*(1.-.3*canopy)
      // (one in six turns a face to the low sun: before a dark rock those few are the storm)
      +keyLight*(.3*step(.84,fract(h.z*83.1))*(1.-.8*canopy)))*look.x;
${lite?/*glsl*/`    vec2 metered=textureLod(meter,vec2(.5),0.).rg,l=vec2(dot(C,gustS.xyz)+gustS.w,dot(C,gustC.xyz)+gustC.w);
    float slant=dot(sight,rainFall),burst=textureLod(gustMap,l*vec2(.0105,.0052)+vec2(.31,.17),0.).r*.62+textureLod(gustMap,l*vec2(.034,.021)+.73,0.).g*.38;
    given=vec2(exposure*clamp(exp((autoKey+keyShift-metered.r)*autoStrength),autoLow,autoHigh*(1.+.7*metered.g)),
      mix(.45,smoothstep(.36,.68,burst),smoothstep(.16,.5,sqrt(max(0.,1.-slant*slant)))));
`:''}  }
`
const fragment=/*glsl*/`
  varying vec2 at;
  varying vec4 look;
  varying vec3 lit;
  uniform highp sampler2D seen;
  uniform vec2 lens;
  uniform vec3 keyLight;
  void main(){
    // Hidden by what the last frame saw nearer.
    float a=texelFetch(seen,ivec2(gl_FragCoord.xy),0).a,z=1.-a*a*.3156167;
    if(lens.x/max(1e-6,1.-z+z*lens.x/lens.y)<look.y)discard;
    // A big drop swings while it falls, flat and tall by turns: brighter knots in its streak.
    float x=1.-at.x*at.x,shape=x*x*(1.-smoothstep(clamp(look.y*.06-.1,0.,.5),1.,abs(at.y)))*(1.+look.z*sin(at.y*4.4+look.w));
    // (a noise of half a step, or all that is fainter than 1/255 would be lost)
    float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))+look.w))-.5;
    vec3 warm=(keyLight+.002)/(dot(keyLight,vec3(.3,.59,.11))+.002);
    gl_FragColor=vec4(sqrt(lit*mix(vec3(1.),warm,.6*at.x*at.x)*max(0.,shape)*.25),max(0.,look.x*shape+grain*.0039));
  }
`
// The light game has no layer of its own for them: a target as large as the picture, cleared, filled, stored and read again, for a few threads. There they
// are drawn onto the finished picture, in the very pass that the film has just drawn (optics.js, show): each pixel becomes what the film would have
// made of its light with the drop before it. The sums are those at the end of rainSheets() in pioggia.js.
const sopra=/*glsl*/`
  varying vec2 at;
  varying vec4 look;
  varying vec3 lit;
  varying vec2 given;
  uniform highp sampler2D accumulated;
  uniform vec2 lensClip,displayPixel;
  uniform vec3 keyLight,whiteBalance;
  uniform vec4 rainTone,rainLens;
  uniform float gustK,vignette;
${lookUp}
  void main(){
    const vec3 L=vec3(.3,.59,.11);
    vec4 seen=texelFetch(accumulated,ivec2(gl_FragCoord.xy),0);
    float z=1.-seen.a*seen.a*.3156167;
    if(lensClip.x/max(1e-6,1.-z+z*lensClip.x/lensClip.y)<look.y)discard;
    // A big drop swings while it falls, flat and tall by turns: brighter knots in its streak.
    float x=1.-at.x*at.x,shape=max(0.,x*x*(1.-smoothstep(clamp(look.y*.06-.1,0.,.5),1.,abs(at.y)))*(1.+look.z*sin(at.y*4.4+look.w)));
    vec3 c=clamp(seen.rgb,vec3(0.),vec3(60.)),warm=(keyLight+.002)/(dot(keyLight,L)+.002);
    // (after the rain, off the leaves: paler, and no fronts)
    float even=smoothstep(.7,2.4,dot(c,L)/(dot(rainTone.rgb,L)+1e-4)),pour=step(.004,rainLens.w);
    float gusty=mix(1.,mix(1.,.5+.95*given.y,gustK)*(1.-.5*even),pour),a=min(.9,look.x*shape*gusty);
    vec3 d=mix(c,rainTone.rgb*mix(1.6,1.,pour),a)+lit*mix(vec3(1.),warm,.6*at.x*at.x)*(shape*gusty);
    vec2 off=gl_FragCoord.xy*displayPixel-.5;
    vec3 g=whiteBalance*(given.x*(1.033-vignette*dot(off,off)));
    gl_FragColor=vec4(max(developed(d*g,0.)-developed(c*g,0.)*(1.-a),vec3(0.)),a);
  }
`
const frame=['meter','gustMap','exposure','autoKey','keyShift','autoStrength','autoLow','autoHigh','gustS','gustC','rainFall','accumulated','lensClip','displayPixel','whiteBalance','rainTone','rainLens','gustK','vignette','plate']
// The uniforms dropLight() reads that another module may not have made yet.
export function dropUniforms(u){
  u.wetLampAt??={value:Array.from({length:8},()=>new T.Vector4())}
  u.wetLampTone??={value:Array.from({length:8},()=>new T.Vector3())}
  u.wetLampCount??={value:0}
  u.brakePower??={value:0}
  u.runPace??={value:0}
  u.rainShow??={value:34}
  return {...u,canopy:u.forest}
}
export class Scroscio{
  constructor(u){
    this.uniforms={...dropUniforms(u),windApparent:{value:new T.Vector3()},viewerCell:{value:new T.Vector3()},windDrift:{value:new T.Vector3()},
      resolutionY:{value:1},leafDrip:{value:new T.Vector3()},seen:{value:null},lens:{value:new T.Vector2(.2,6600)},nearest:{value:2.6},
      shutterLens:{value:new T.Vector4(1/85,.0085,7,3.6)}}
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,2,3,0])
    const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:lite?sopra:fragment,uniforms:this.uniforms,side:T.DoubleSide,transparent:true,
      depthTest:false,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:lite?T.OneMinusSrcAlphaFactor:T.OneFactor,
      blendSrcAlpha:lite?T.ZeroFactor:T.OneFactor,blendDstAlpha:lite?T.OneFactor:T.OneMinusSrcAlphaFactor})
    m.forceSinglePass=true
    const mesh=this.mesh=new T.Mesh(g,m)
    mesh.name='Valley rain';mesh.frustumCulled=false;mesh.layers.set(2);mesh.renderOrder=203
    this.scene=new T.Scene();this.scene.add(mesh)
    this.lastClock=0;this.inside=false
  }
  // view: the preset. Its density decides how many of the drops there are.
  update(s,cam,view){
    const u=this.uniforms,mesh=this.mesh,rate=u.rain.value,g=u.windGust.value
    const now=u.clock.value,dt=Math.min(.1,Math.max(0,now-this.lastClock)),w=u.windDrift.value
    this.lastClock=now
    w.x=(w.x+g.x*g.z*.55*dt)%2048;w.z=(w.z+g.y*g.z*.55*dt)%2048
    // Off the leaves they fall in the rain and for a while after it.
    const leaf=u.leafDrip.value
    leaf.x=u.forest.value*(1-u.snowCover.value)*(rate>.008?760*rate:520*u.damp.value)*(rich?2:lite?1:3)
    mesh.visible=rate>.008||leaf.x>60
    if(!mesh.visible)return
    const a=heading(s.d)+(s.yaw||0),b=Math.sin(a),c=Math.cos(a),v=s.vel||0,t=s.sideVel||0,p=cam.position
    u.windApparent.value.set(b*v+c*t,grade(s.d)*v,-c*v+b*t)
    u.viewerCell.value.set(p.x%32,p.y%32,p.z%32)
    const k=Math.min(2,Math.max(.6,view?.density||.87)),most=14000*k*k*(rich?.8:lite?.3:1)
    // Fewer drops are drawn a little stronger, so it rains as hard on a small machine.
    u.shutterLens.value.w=u.rainShow.value*Math.min(1.5,(56000/most)**.28)
    mesh.geometry.instanceCount=rate>.008?Math.floor(most*Math.min(1,rate*(.8+.3*g.w))):Math.ceil(leaf.x)
  }
  // The light game: what the film pass knows of the frame (optics.js), and where the eye is now, before the picture is shifted for the averaging.
  join(optics){for(const k of frame)this.uniforms[k]=optics.u[k];optics.over=this}
  aim(cam,height,live){
    this.live=live&&this.mesh.visible
    if(!this.live)return
    const c=this.eye??=Object.assign(new T.PerspectiveCamera(),{matrixAutoUpdate:false,matrixWorldAutoUpdate:false}),u=this.uniforms
    c.layers.set(2);cam.updateWorldMatrix(true,false)
    c.matrixWorld.copy(cam.matrixWorld);c.matrixWorldInverse.copy(cam.matrixWorldInverse);c.projectionMatrix.copy(cam.projectionMatrix);c.projectionMatrixInverse.copy(cam.projectionMatrixInverse)
    u.resolutionY.value=height;u.nearest.value=this.inside?1.9:2.6
  }
  paint(r){
    if(!this.live)return
    const auto=r.autoClear
    r.autoClear=false;r.render(this.scene,this.eye);r.autoClear=auto
  }
  // Into the bound layer, seen from cam; previous: the last resolved frame with its
  // depth in alpha, height: rows of the layer.
  render(r,cam,previous,height){
    if(!this.mesh.visible||!previous)return
    const u=this.uniforms
    u.seen.value=previous;u.lens.value.set(cam.near,cam.far);u.resolutionY.value=height
    u.nearest.value=this.inside?1.9:2.6 // (from the seat the bonnet begins there)
    const mask=cam.layers.mask,auto=r.autoClear
    cam.layers.set(2);r.autoClear=false
    r.render(this.scene,cam)
    r.autoClear=auto;cam.layers.mask=mask
  }
}
