// Filo (wire). The bare land of the survey, its own meshes near and far, as
// contour lines and a grid, that turns into the real picture from the car
// outwards, and the car as a drawing on dark glass that fills with
// paint from nose to tail: one thin line for every edge of its panels, windows
// and lamps (filo-spigoli.js finds them in a worker), hidden lines at a third,
// and frames and waterlines only close to where the paint arrives. Both are
// drawn onto the finished picture, after the film pass and only while an effect
// runs: nothing of it is in the film program, and while driving the cost is one
// test of a flag. Lines never add up: the brightest wins (MAX), so a dense place
// stays as calm as a single line.
//   filo.wave({seconds,from})      lines everywhere, the real picture runs out from the car
//   filo.car({seconds,part})       the car turns to lines at once and fills with paint, nose first
//                                  part: undefined | 'wheels' | 'nose' | 'tail'
//   filo.scan({seconds})           a band of lines passes over the painted car (finish line, part changed)
//   filo.on                        true while something is drawn: the frame loop then draws film, not a still
//   filo.materials                 for the warm-up
// Not made on Low or on phones (main.js): every caller uses ?.
import * as T from 'three'
import {real} from './route.js'
import {SINK} from './pendio.js'
import {tono} from './largo.js'
import SpigoliWorker from './filo-worker.js?worker&inline'

const {min,max,pow,sin,PI}=Math
const ease={out:t=>1-pow(1-t,3),inout:t=>t<.5?4*t*t*t:1-pow(-2*t+2,3)/2,soft:t=>.5-.5*Math.cos(PI*t)}
const clock=()=>performance.now()/1e3
const shared=/*glsl*/`
precision highp float;
uniform sampler2D resolved;
uniform vec2 lensClip,viewExtent,viewShift;
// Distance along the view axis out of the resolved picture's alpha (optics.js).
float reach(vec2 p){
  float a=textureLod(resolved,p,0.).a,z=1.-a*a*.3156167;
  return lensClip.x/(1.-z+z*lensClip.x/lensClip.y);
}
// One anti-aliased hairline at every whole number of v; w is its half width in pixels.
float rule(float v,float w){
  float d=max(fwidth(v),1e-5),s=abs(fract(v-.5)-.5)/d;
  return (1.-smoothstep(w-.5,w+.7,s))*(1.-smoothstep(.16,.42,d));
}
float sat_(float v){return clamp(v,0.,1.);}
const vec3 NIGHT=${tono(.012,.042,.033)},PINE=${tono(.045,.165,.122)},PALE=${tono(.70,.93,.82)},GOLD=${tono(1.,.69,.19)};
`
// How far the wave has to run to reach what the real picture shows at a pixel.
const waveGLSL=/*glsl*/`
uniform mat4 lensToWorld;
uniform vec3 origin;
uniform float front,hold;
float remote(vec2 p,out float d){
  d=reach(p);
  float far=lensClip.y*.45;
  vec3 ray=vec3((p*2.-1.+viewShift)*viewExtent,-1.);
  vec3 q=(lensToWorld*vec4(ray*min(d,far),1.)).xyz;
  // the sky comes last, from the horizon up
  if(d>far)return 1500.+max(0.,normalize(mat3(lensToWorld)*ray).y)*5200.;
  return length(q.xz-origin.xz);
}
float still_(float r){return hold>.5?1.:smoothstep(-front*.03-.2,0.,r-front);}
`
// Behind the land: night, and a breath of the woods against the sky.
const landShader=/*glsl*/`
${shared}${waveGLSL}
varying vec2 vUv;
void main(){
  float d,r=remote(vUv,d),ahead=still_(r),crest=hold>.5?0.:exp(-abs(r-front)/(front*.012+.05));
  if(ahead+crest<.004)discard;
  vec3 sight=normalize(mat3(lensToWorld)*vec3((vUv*2.-1.+viewShift)*viewExtent,-1.)),c=textureLod(resolved,vUv,0.).rgb;
  float l=dot(c,vec3(.25,.65,.1));l=l/(l+.42);
  vec3 base=mix(NIGHT*.6,NIGHT*1.7,exp(-max(0.,sight.y)*4.5));
  if(d<lensClip.y*.45)base=mix(base,PINE,l*.30);
  gl_FragColor=vec4(base*ahead+GOLD*crest*.34,clamp(max(ahead,crest*.3),0.,1.));
}`
const reliefVertex=/*glsl*/`
varying vec3 P,N;
varying vec2 V;
varying float E;
#ifdef LONTANO
attribute float survey;
attribute vec3 via;
uniform vec2 terrainReach;
uniform float odometer;
#endif
void main(){
  vec3 p=(modelMatrix*vec4(position,1.)).xyz;
  V=vec2(0.);
  #ifdef LONTANO
    // makes room for the ground beside the road, as in pendio.js
    float along=survey-odometer,k=abs(along)/(along<0.?terrainReach.y:terrainReach.x),l=abs(via.x);
    p.y-=(1.-smoothstep(.72,.87,k))*(${SINK.map(([m,a,b])=>`${m}.*(1.-smoothstep(${a}.,${b}.,l))`).join('+')})+.5*(1.-smoothstep(.95,1.05,k))*(1.-smoothstep(150.,170.,l));
  #endif
  #ifdef ROAD
    V=uv;
  #endif
  vec2 r=p.xz-cameraPosition.xz;
  p.y-=dot(r,r)*7.85e-8;
  P=p;N=normal;
  vec4 e=viewMatrix*vec4(p,1.);E=-e.z;
  gl_Position=projectionMatrix*e;
}`
const reliefShader=/*glsl*/`
${shared}${waveGLSL}
uniform vec2 canvas;
uniform float datum;
varying vec3 P,N;
varying vec2 V;
varying float E;
void main(){
  vec2 uv=gl_FragCoord.xy/canvas;
  float d,real_=remote(uv,d),r=length(P.xz-origin.xz);
  float ahead=still_(real_);
  float crest=hold>.5?0.:exp(-abs(r-front)/(front*.007+.035))*step(.001,front);
  // On the real ground the lines stay a moment after the wave has passed.
  float same=1.-smoothstep(.015,.05,abs(d-E)/E),wake=hold>.5?0.:same*(1.-ahead)*smoothstep(front*.45,front,r);
  if(ahead+wake+crest<.004)discard;
  vec3 n=normalize(N);if(n.y<0.)n=-n;
  float h=P.y+datum,flat_=smoothstep(.62,.95,n.y);
  float near=1.-smoothstep(30.,80.,E),mid=smoothstep(24.,80.,E)*(1.-smoothstep(420.,1100.,E)),wide=smoothstep(380.,1000.,E);
  float ink,gold=0.;
  // Shaded like the relief of the maps, light from the upper left.
  float form=sat_(.5+.62*dot(n,normalize(vec3(-.62,.35,-.55))));
  vec3 base=mix(NIGHT*.75,PINE*1.12,form*form)*mix(1.,.72,smoothstep(300.,5000.,E));
  #ifdef ROAD
    float l=abs(V.x),w=fwidth(V.x);
    base=NIGHT*1.25;
    float edge=1.-smoothstep(.5,1.6,abs(l-3.96)/max(w,1e-4)),centre=(1.-smoothstep(.5,1.6,abs(l-.13)/max(w,1e-4)))*(1.-smoothstep(.05,.14,w))+(1.-smoothstep(.4,1.5,l/max(w,1e-4)))*smoothstep(.05,.14,w);
    ink=max(edge*.95,max(centre,rule(V.y*.1,.5)*step(l,3.96)*.34));
    gold=centre;
  #else
    float fine=rule(h,.45)*near*.42+rule(h*.2,.5)*mid*.62+rule(h*.05,.5)*wide*.6;
    float index=rule(h*.2,.65)*near+rule(h*.04,.65)*mid+rule(h*.01,.65)*wide;
    float grid=max(rule(P.x*.25,.4),rule(P.z*.25,.4))*near*.20+max(rule(P.x*.05,.4),rule(P.z*.05,.4))*mid*.20;
    ink=max(index*.95,max(fine,grid));
  #endif
  float lit=exp(-max(0.,r-front)/(front*.16+1.)); // the light of the wave runs ahead of it
  vec3 col=mix(PALE*(.62+.38*lit),GOLD,clamp(max(gold,max(crest,lit*lit*.85)),0.,1.));
  ink*=exp(-E*.00006);
  float line=ink*max(ahead,wake*.8);
  vec3 rgb=mix(base*ahead,col,line)+GOLD*crest*max(ahead,same)*.9;
  gl_FragColor=vec4(rgb,clamp(max(ahead,max(line,crest*same*.8)),0.,1.));
}`
const screenVertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
// Everything of the car lies on the same depth in all passes.
const carVertex=/*glsl*/`
invariant gl_Position;
uniform mat4 toCar;
varying vec3 vCar,vNor,vEye,vRim;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  vCar=(toCar*w).xyz;vRim=position;
  vNor=mat3(modelMatrix)*normal;
  vEye=(viewMatrix*w).xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const sweep=/*glsl*/`
uniform float front,band,filled,strength;
uniform vec2 canvas,zone;
// Still a drawing: behind the front, inside the part that changes.
float drawn(float z){return step(front,z)*smoothstep(zone.x-.04,zone.x+.04,z)*(1.-smoothstep(zone.y-.3,zone.y,z));}
`
const glassShader=/*glsl*/`
${shared}${sweep}
uniform float wheel;
varying vec3 vCar,vNor,vEye,vRim;
void main(){
  vec2 uv=gl_FragCoord.xy/canvas;
  // Something of the scene in front of the car hides it.
  if(reach(uv)<-vEye.z-.42)discard;
  float k=vCar.z-front,here=filled*drawn(vCar.z);
  float inside=step(zone.x-.05,front)*step(front,zone.y);
  float edge=(exp(-abs(k)/.010)+.30*exp(-abs(k)/.055))*inside;
  vec3 n=normalize(vNor),a=abs(n);
  float facing=abs(dot(normalize(mat3(viewMatrix)*n),normalize(-vEye)));
  // Frames, waterlines and keel lines, as on the drawing of a hull.
  float ribs,water;
  if(wheel>.5){
    float r=length(vRim.yz),turn=atan(vRim.y,vRim.z)/6.2831853*24.;
    ribs=rule(r*26.,.45);water=rule(turn,.45)*step(.05,r);
  }else{ribs=rule(vCar.z*11.,.45);water=rule(vCar.y*13.,.45);}
  float mesh=max(ribs,max(water*.72,rule(vCar.x*5.,.45)*.5));
  float close_=filled>.5?exp(-max(k,0.)*2.3)*exp(min(k,0.)*7.):exp(-abs(k)/band*2.2);
  mesh*=close_*inside*(filled>.5?.9:.8);
  // Dark glass: the light of the place stays in it, green and dim.
  vec3 c=textureLod(resolved,uv,0.).rgb;
  float l=dot(c,vec3(.25,.65,.1));l=l/(l+.55);
  vec3 glass=mix(NIGHT*.9,PINE*1.15,l*l)+PINE*(.75*pow(1.-facing,3.)+.12*max(0.,n.y));
  vec3 ink=mix(PALE,GOLD,min(1.,exp(-abs(k)*3.6)*1.1));
  float shine=min(1.,mesh+edge)*strength;
  vec3 rgb=glass*here*.97*(1.-shine)+mix(ink,GOLD*1.08,min(1.,edge))*shine;
  float cover=max(here*.97,shine);
  if(cover<.004)discard;
  gl_FragColor=vec4(rgb,cover);
}`
// An edge of the body as a strip of the screen, so many pixels wide.
const lineVertex=/*glsl*/`
${sweep}
uniform mat4 toCar;
uniform float thick;
attribute vec3 a,b;
attribute float w;
varying vec4 vLine; // pixels from the middle, place along the car, weight, distance
void main(){
  vec4 wa=modelMatrix*vec4(a,1.),wb=modelMatrix*vec4(b,1.);
  vec3 ea=(viewMatrix*wa).xyz,eb=(viewMatrix*wb).xyz;
  vec2 z=vec2((toCar*wa).z,(toCar*wb).z);
  if(max(ea.z,eb.z)>-.2||max(z.x,z.y)<front-.9){gl_Position=vec4(2.,2.,2.,1.);return;}
  // a little towards the lens: the line lies on the body, not in it
  ea*=1.-.014/length(ea);eb*=1.-.014/length(eb);
  vec4 ca=projectionMatrix*vec4(ea,1.),cb=projectionMatrix*vec4(eb,1.);
  vec2 half_=canvas*.5,d=cb.xy/cb.w*half_-ca.xy/ca.w*half_;
  float L=length(d),wide=thick+2.5;
  d=L>.01?d/L:vec2(1.,0.);
  vec4 c=mix(ca,cb,position.x);
  c.xy+=(vec2(-d.y,d.x)*position.y*wide+d*(position.x-.5)*.9)/half_*c.w;
  gl_Position=c;
  vLine=vec4(position.y*wide,mix(z.x,z.y,position.x),w,-mix(ea.z,eb.z,position.x));
}`
const lineShader=/*glsl*/`
${shared}${sweep}
uniform mat4 toCar,lensToWorld;
uniform float thick,hidden;
varying vec4 vLine;
void main(){
  vec2 uv=gl_FragCoord.xy/canvas;
  float k=vLine.y-front,on=filled>.5?drawn(vLine.y):exp(-abs(k)/band*2.2);
  on*=vLine.z*strength;
  if(on<.01)discard;
  float d=reach(uv);
  if(hidden>.5){
    // Seen through the glass only: paint that has arrived, and trees, are not transparent.
    vec3 p=(toCar*(lensToWorld*vec4(vec3((uv*2.-1.+viewShift)*viewExtent,-1.)*d,1.))).xyz;
    if(p.z<front||abs(p.x)>1.2||p.y<-.12||p.y>1.7||abs(p.z)>2.9||vLine.z<.9)discard;
    on*=.32;
  }else if(d<vLine.w-.42)discard;
  float s=abs(vLine.x),line=1.-smoothstep(thick*.5-.45,thick*.5+.65,s);
  line=max(line,.15*exp(-s*s*.32));
  vec3 ink=mix(PALE*.86,GOLD,min(1.,exp(-abs(k)*3.6)*1.1));
  gl_FragColor=vec4(ink*line*on,1.);
}`
const blending={transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,premultipliedAlpha:true}
const brightest={transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor}
const PARTS=6 // body, four wheels, the body kit
// Strips for all lines of one body: four corners, and seven numbers a line.
const corners_=new T.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,0,1,0,1,1,0]),3),pair=new T.BufferAttribute(new Uint16Array([0,1,2,2,1,3]),1)
function lineGeometry(lines){
  const g=new T.InstancedBufferGeometry(),b=new T.InstancedInterleavedBuffer(lines,7,1)
  g.setAttribute('position',corners_);g.setIndex(pair)
  g.setAttribute('a',new T.InterleavedBufferAttribute(b,3,0));g.setAttribute('b',new T.InterleavedBufferAttribute(b,3,3));g.setAttribute('w',new T.InterleavedBufferAttribute(b,1,6))
  g.instanceCount=lines.length/7
  return g
}
export class Filo{
  constructor(game){
    this.game=game
    const u=game.optics.u,view={resolved:{value:null},lensClip:u.lensClip,viewExtent:u.viewExtent,viewShift:u.viewShift}
    const own=game.u??game.rig?.u??{},wave={...view,lensToWorld:{value:game.camera.matrixWorld},origin:{value:new T.Vector3()},front:{value:0},datum:{value:real?.datum??0},hold:{value:0},canvas:{value:new T.Vector2()},
      terrainReach:own.terrainReach??{value:new T.Vector2(930,467)},odometer:own.odometer??{value:0}}
    this.wave_=wave
    this.land=new T.ShaderMaterial({name:'filo land',uniforms:wave,vertexShader:screenVertex,fragmentShader:landShader,depthTest:false,depthWrite:false,...blending})
    const relief=(name,defines)=>new T.ShaderMaterial({name,uniforms:wave,defines,vertexShader:reliefVertex,fragmentShader:reliefShader,side:T.DoubleSide,...blending})
    this.ground=relief('filo relief',{});this.road=relief('filo road',{ROAD:1});this.lontano=relief('filo far relief',{LONTANO:1})
    const hull={...view,toCar:{value:new T.Matrix4()},lensToWorld:{value:game.camera.matrixWorld},front:{value:0},band:{value:.4},filled:{value:1},strength:{value:1},zone:{value:new T.Vector2(-9,9)},canvas:{value:new T.Vector2()},thick:{value:1.2}}
    this.u=hull
    this.wheel={value:0}
    this.mould=new T.ShaderMaterial({name:'filo mould',uniforms:hull,vertexShader:carVertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',side:T.DoubleSide,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
    this.glass=new T.ShaderMaterial({name:'filo glass',uniforms:{...hull,wheel:this.wheel},vertexShader:carVertex,fragmentShader:glassShader,side:T.DoubleSide,depthWrite:false,...blending})
    this.veiled=new T.ShaderMaterial({name:'filo hidden lines',uniforms:{...hull,hidden:{value:1}},vertexShader:lineVertex,fragmentShader:lineShader,side:T.DoubleSide,depthFunc:T.GreaterDepth,...brightest})
    this.lines=new T.ShaderMaterial({name:'filo lines',uniforms:{...hull,hidden:{value:0}},vertexShader:lineVertex,fragmentShader:lineShader,side:T.DoubleSide,...brightest})
    this.materials=[this.land,this.ground,this.road,this.lontano,this.mould,this.glass,this.veiled,this.lines]
    // One triangle over the whole screen.
    const tri=new T.BufferGeometry()
    tri.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3))
    tri.setAttribute('uv',new T.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2))
    this.sheet=new T.Mesh(tri,this.land);this.sheet.frustumCulled=false
    this.scene=new T.Scene();this.scene.matrixWorldAutoUpdate=false
    this.runs={land:null,hull:null}
    this.on=false
    const blank=lineGeometry(new Float32Array(7))
    const layer=(material,order,geometry)=>Array.from({length:PARTS},()=>{const m=new T.Mesh(geometry,material);m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false;m.frustumCulled=false;m.visible=false;m.renderOrder=order;this.scene.add(m);return m})
    this.layers=[layer(this.mould,1,tri),layer(this.glass,2,tri),layer(this.veiled,3,blank),layer(this.lines,4,blank)]
    for(const m of this.layers[1])m.onBeforeRender=()=>{this.wheel.value=m.userData.wheel;this.glass.uniformsNeedUpdate=true}
    this.scene.add(this.sheet)
    this.land_=[] // stand-ins for the meshes of the ground, in the look of the drawing
    this.drawings=new WeakMap() // body geometry -> its lines, or null while the worker looks for them
  }
  // Compiled before anything asks for it: main.js calls this once the game stands.
  async warm(){
    const r=this.game.r
    if(this.ready||!r.compileAsync)return
    this.sheet.visible=true;for(const l of this.layers)for(const m of l)m.visible=true
    this.survey()
    try{await r.compileAsync(this.scene,this.game.camera);this.ready=true}catch{}
    for(const l of this.layers)for(const m of l)m.visible=false
    this.trace(this.game.car)
  }
  // The edges of a car's body and wheels, found once and beside this thread.
  trace(car){
    for(const o of [car?.shell,car?.rims?.[0],car?.kit])if(o?.geometry)this.drawing(o.geometry)
  }
  drawing(geometry){
    const known=this.drawings.get(geometry)
    if(known!==undefined)return known
    this.drawings.set(geometry,null)
    const {position,finish}=geometry.attributes,index=geometry.index
    if(!index||!position?.array||position.isInterleavedBufferAttribute)return null
    try{
      this.worker??=Object.assign(new SpigoliWorker(),{onmessage:({data})=>{const g=this.asked.get(data.id);this.asked.delete(data.id);if(g)this.drawings.set(g,lineGeometry(data.lines))}})
      const id=this.count=(this.count||0)+1
      ;(this.asked??=new Map()).set(id,geometry)
      this.worker.postMessage({id,position:position.array,index:index.array,finish:finish?.array})
    }catch{}
    return null
  }
  // The ground that is drawn now: chunks beside the road, the survey beyond them, the mountains.
  survey(){
    let n=0
    const put=(o,material,order)=>{
      const m=this.land_[n]??=(()=>{const m=new T.Mesh(o.geometry,material);m.matrixAutoUpdate=false;m.matrixWorldAutoUpdate=false;m.frustumCulled=false;this.scene.add(m);return m})()
      n++;m.geometry=o.geometry;m.material=material;m.matrixWorld.copy(o.matrixWorld);m.renderOrder=order;m.visible=true
    }
    for(const g of this.game.chunks?.values()??[])if(g.visible)for(const o of g.children)if(o.name==='hill'||o.name==='road')put(o,o.name==='road'?this.road:this.ground,.5)
    if(!this.far){this.far=[];this.game.scene?.traverse(o=>{if(o.isMesh&&/^(Skyline • 20+ m|Monti • \d+ m)/.test(o.name))this.far.push(o)})}
    for(const o of this.far)put(o,o.geometry.attributes.via?this.lontano:this.ground,.6)
    for(let i=n;i<this.land_.length;i++)this.land_[i].visible=false
  }
  // The finished still once more, without drawing the scene: the lines move over it.
  repaint(){
    const {r,camera,optics}=this.game,film=optics.film??optics.passes?.[3]
    if(!film)return
    r.setRenderTarget(null);r.render(film,camera)
  }
  start(kind,seconds,rest){
    if(!this.ready||this.game.calmOnly)return null
    this.runs[kind]={from:clock(),seconds,...rest};this.on=true
    return this
  }
  wave({seconds=1.5,delay=0,by}={}){return this.start('land',seconds,{delay,by})}
  car({seconds=.9,part,delay=0}={}){return this.start('hull',seconds,{part,filled:1,delay})}
  scan({seconds=.8,part,delay=0}={}){return this.start('hull',seconds,{part,filled:0,delay})}
  // For stills: a fixed moment of an effect, 0..1. hold(null) lets go.
  hold(kind,at,rest={}){
    if(!kind){this.runs.land=this.runs.hull=null;this.on=false;return}
    this.runs[kind]={at,seconds:1,filled:1,delay:0,...rest};this.on=true
  }
  stop(){this.hold(null)}
  get busy(){return this.on}
  // by: whoever starts it leads it (the lights of a start). It ends by itself after four times its length, should they stop for good.
  phase(run){
    if(run.at!=null)return run.at
    const t=(clock()-run.from-run.delay)/run.seconds
    return run.by?max(run.by(),t*.25):t
  }
  draw(){
    if(!this.on||!this.ready)return
    const {game}=this,r=game.r,{land,hull}=this.runs,now=game.optics.previous
    const tl=land?this.phase(land):2,th=hull?this.phase(hull):2
    if(tl>=1)this.runs.land=null
    if(th>=1)this.runs.hull=null
    if(!this.runs.land&&!this.runs.hull){this.on=false;return}
    this.land.uniforms.resolved.value=now.texture
    this.sheet.visible=!!this.runs.land
    if(this.runs.land){
      const u=this.wave_,t=max(0,tl)
      this.survey()
      r.getDrawingBufferSize(u.canvas.value)
      u.origin.value.copy(game.car.position)
      // The same share of the way on screen in the same time: distance grows by a factor per frame. The car stands painted from the start.
      u.front.value=3.4*pow(1700,ease.soft(min(1,t*.97)))
    }else if(this.land_[0]?.visible)for(const m of this.land_)m.visible=false
    const car=game.car,show=!!this.runs.hull&&car?.visible&&car.shell
    for(const l of this.layers)for(const m of l)m.visible=false
    if(show){
      const u=this.u,t=max(0,th),part=hull.part
      u.toCar.value.copy(car.matrixWorld).invert()
      r.getDrawingBufferSize(u.canvas.value)
      u.thick.value=min(2.6,max(1.15,u.canvas.value.y/820))
      const zone=part==='nose'?[-2.75,-.55]:part==='tail'?[.55,2.95]:[-2.75,2.95]
      u.zone.value.set(part==='tail'?zone[0]:-9,part==='nose'?zone[1]:9)
      u.filled.value=hull.filled;u.band.value=.55
      u.front.value=zone[0]+(zone[1]-zone[0])*(hull.filled?ease.inout(min(1,t)):t)
      u.strength.value=hull.filled?min(1,.25+12*t):min(1,8*t,8*(1-t))
      const meshes=[car.shell,...car.rims,car.kit]
      for(let i=0;i<PARTS;i++){
        const o=meshes[i]
        if(!o?.visible||!o.geometry||part==='wheels'&&(!i||i>4))continue
        const lines=this.drawing(o.geometry)
        this.layers.forEach((l,k)=>{
          const m=l[i],g=k<2?o.geometry:lines
          if(!g)return
          m.visible=true;m.geometry=g;m.matrixWorld.copy(o.matrixWorld);m.userData.wheel=i&&i<5?1:0
        })
      }
    }
    const auto=r.autoClear,target=r.getRenderTarget()
    r.autoClear=false;r.setRenderTarget(null)
    r.clearDepth()
    try{r.render(this.scene,game.camera)}finally{r.autoClear=auto;r.setRenderTarget(target)}
  }
  dispose(){this.stop();this.worker?.terminate();for(const m of this.materials)m.dispose()}
}
