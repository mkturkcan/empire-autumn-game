// Posa (exposure): one photograph out of many whole drawings of the scene, up to 256 of them. Each has its own place within the pixel, its own point on the
// lens, its own point of the sun's disc, and its own instant where something moves. What a single drawing has to guess (soft edges, what lies out of focus,
// half shadows, the dark in corners, the glare of a lamp) comes out of the mean by itself.
// The mean is taken in the light of the scene, before the film: a lamp out of focus stays a bright disc. The game's own last passes (scatter, film) then run once.
//   const posa=new Posa(game);posa.begin(64)
//   for each drawing k: posa.sun(k) now and then, the scene goes into game.mainTarget with optics.expose() before it, then posa.add() in place of optics.finish()
//   posa.develop()          the mean so far, on the canvas (as often as one likes)
//   posa.end()              gives the memory back
// Nothing of this exists, no program and no sheet, before the first Posa is made.
import * as T from 'three'
const {cos,floor,max,min,round,sin,sqrt}=Math,TURN=2.399963229728653 // (the golden angle)
const gcd=(a,b)=>b?gcd(b,a%b):a
// A step through 0..n-1 that meets every one and lets no two neighbours in time lie side by side.
const stride=(n,k)=>{let s=max(1,round(n*k));while(gcd(s,n)>1)s++;return s}
// From even numbers 0..1 to places under a tent two pixels wide: what a fine grained film has, neither steps nor rings.
const tent=u=>u<.5?sqrt(2*u)-1:1-sqrt(2-2*u)
const PACK=16 // so many drawings are added up before they go to the large sum: half floats hold ten bits, and a small number added to a large one would be lost
const join=/*glsl*/`
  uniform float patchSize;
  // One drawing stands for a patch of the lens, the smaller the more there are. A straight mean, unlike irisCell() of optics.js.
  vec3 patchOf(vec3 c,float depth){
    float r=abs((1.-depth)*aperture.x+aperture.y)*patchSize;
    if(r<=.5)return c;
    vec2 go=px*min(r,17.),way=aperture.zw;vec3 sum=c;float parts=1.;
    for(int i=1;i<=16;i++){
      float f=float(i)/16.;vec2 at=uv0+go*way*sqrt(f);
      float apart=(depth-textureLod(zBuffer,inScene(at),0.).x)*aperture.x*patchSize,w=1.-smoothstep(.31,1.05,abs(apart)/r);
      sum+=min(finite(textureLod(mainColor,inScene(at),0.).rgb),vec3(400.))*w;parts+=w;
      way=mat2(-.737369,.67549,-.67549,-.737369)*way;
    }
    return sum/parts;
  }
  void main(){
    memo=vec4(0.);
    vec4 raw=texture2D(mainColor,inScene(uv0));raw.rgb=min(finite(raw.rgb),vec3(400.));
    float depth=texture2D(zBuffer,inScene(uv0)).r,mask=raw.a;
    if(raw.a>1.9735&&raw.a<1.9995){
      // (a twig thinner than its pixel: reconstruct.js)
      vec4 back=vec4(0.);
      for(int k=0;k<8;k++){vec4 s=texture2D(mainColor,inScene(uv0+(vec2((k<4?k:k+1)%3,(k<4?k:k+1)/3)-1.)*px));if(s.a<1.9735||s.a>1.9995)back+=vec4(finite(s.rgb),1.);}
      if(back.a>0.)raw.rgb=mix(back.rgb/back.a,raw.rgb,clamp((raw.a-1.975)*43.478,0.,1.));
    }
    float code=encodeDepth(depth);
    vec3 c=patchOf(raw.rgb,depth),near=nearby(uv0,code);
    // From here on what the last pass of the game (optics.js develop()) does with the air close by, for this drawing alone.
    c*=1.-near.x*mix(.94,.7,smoothstep(.07,.24,lum(c)*gain0))*(1.-.7*kino.x); // (kino: luce.js does a part of it in the full game)
    c*=1.+near.z*mix(vec3(.62,.4,.2),vec3(.3),weatherRain)*(1.-inside)*(1.-.4*dusk)*step(.39,mask)*(1.-kino.x);
    float far=(1.-smoothstep(.004,.008,abs(mask-.97)))*(1.-smoothstep(.028,.042,code)),d=length((uv0-lightUV.xy)*vec2(aspect,1.));
    float beam=beamKnee(near.y)*(.112+.78*woods)*(1.-.25*dusk+.4*dawn)*(1.-far)*(1.-smoothstep(.397,.764,code))*(1.-smoothstep(.3,.62,weatherRain))*(1.+.6*wetAir*(1.-weatherRain));
    beam*=mix(mix(.25,1.,smoothstep(.045,.11,code)),.35*woods*woods*exp(-d*3.5),1.-smoothstep(.0003,.003,code));
    c+=veilTone(c,sunHue)*beam;
    gl_FragColor=vec4(c,code);
  }`
const flat='void main(){gl_Position=vec4(position.xy,0.,1.);}'
const added={depthWrite:false,depthTest:false,transparent:true,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor}
export class Posa{
  constructor(g){
    this.g=g;this.r=g.r;const o=this.o=g.optics,u=v=>({value:v}),shape=o.passes[0].geometry
    const sheet=()=>new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    this.few=sheet();this.many=sheet();this.shine=sheet()
    const mesh=m=>{const p=new T.Mesh(shape,m);p.frustumCulled=false;return p}
    // (the head of the open lens pass brings all that join() asks for; the light game makes that pass when it is needed)
    const lens=(o.photo??=o.lens?.())??o.passes[0],{vertexShader,fragmentShader,defines}=lens.material,bright=o.passes[1].material
    this.joins=mesh(new T.ShaderMaterial({...added,defines,vertexShader,fragmentShader:(head=>head+(/uniform vec3 kino;/.test(head)?'':'\nuniform vec3 kino;')+join)(fragmentShader.slice(0,fragmentShader.lastIndexOf('void main'))),uniforms:{...o.u,patchSize:u(1)}}))
    this.shines=mesh(new T.ShaderMaterial({...added,defines:bright.defines,vertexShader:bright.vertexShader,fragmentShader:bright.fragmentShader,uniforms:o.u}))
    this.packs=mesh(new T.ShaderMaterial({...added,vertexShader:flat,fragmentShader:`uniform sampler2D few;void main(){gl_FragColor=texelFetch(few,ivec2(gl_FragCoord.xy),0)/${PACK}.;}`,uniforms:{few:u(this.few.texture)}}))
    this.means=mesh(new T.ShaderMaterial({depthWrite:false,depthTest:false,vertexShader:flat,fragmentShader:`uniform sampler2D few,many;uniform vec2 share;layout(location=1) out highp vec4 memo;
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);gl_FragColor=texelFetch(many,p,0)*share.x+texelFetch(few,p,0)*share.y;memo=vec4(0.);}`,uniforms:{few:u(this.few.texture),many:u(this.many.texture),share:u(new T.Vector2())}}))
    this.shone=mesh(new T.ShaderMaterial({depthWrite:false,depthTest:false,vertexShader:flat,fragmentShader:'uniform sampler2D heap;uniform float share;void main(){gl_FragColor=texelFetch(heap,ivec2(gl_FragCoord.xy),0)*share;}',uniforms:{heap:u(this.shine.texture),share:u(1)}}))
    // (what the lens itself spreads over the picture: less of it is a lens with a hood. glow: bagliore.js, veil: the bright haze round the sun, beams: its rays)
    this.hood=mesh(new T.ShaderMaterial({...added,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.SrcAlphaFactor,vertexShader:flat,fragmentShader:'uniform vec2 share;void main(){gl_FragColor=vec4(vec3(share.x),share.y);}',uniforms:{share:u(new T.Vector2(1,1))}}))
    this.glow=this.veil=this.beams=1
    this.tone=new T.Color();this.k=0;this.n=this.step=1;this.fixed=false
  }
  wipe(t){const {r}=this,c=r.getClearColor(this.tone).clone(),a=r.getClearAlpha();r.setRenderTarget(t);r.setClearColor(0,0);r.clear(true,false,false);r.setClearColor(c,a)}
  // n drawings are to come.
  begin(n){
    const {o}=this,{width:w,height:h}=o.current,{width:a,height:b}=o.light
    for(const t of [this.few,this.many])if(t.width!==w||t.height!==h)t.setSize(w,h)
    if(this.shine.width!==a||this.shine.height!==b)this.shine.setSize(a,b)
    this.k=0;this.n=max(1,n);this.step=stride(this.n,.41421356);this.wipe(this.many);this.wipe(this.shine)
    this.joins.material.uniforms.patchSize.value=4.9/sqrt(this.n)
    this.r.setRenderTarget(null)
  }
  // The point on the lens for drawing k, on a disc of radius 1: a sunflower, its seeds in an order in which none follows its neighbour.
  // (r2 = k*.618 with the angle k*137.5 degrees would be one single arm of a spiral: the two add up to a constant.)
  lens(k){const j=k*this.step%this.n,r=sqrt((j+.5)/this.n),a=j*TURN;return [cos(a)*r,sin(a)*r]}
  // Its place in the pixel, in points of the scene (which may have more of them than the picture).
  place(k){const u=this.o.u,w=u.displayPixel.value.x/u.px.value.x;return [tent((k*.7548776662+.5)%1)*w,tent((k*.569840291+.5)%1)*w]}
  // The sun is a disc, half a degree wide. Every few drawings the shadows come from another point of it: half shadows as wide as they are, and the edge of a car's
  // shadow goes with the car. j of m.
  sun(j,m){
    const {g}=this,{u}=g,s=u.sun.value,keep=s.clone(),r=.00466*sqrt((j+.5)/m),a=j*TURN,x=new T.Vector3(s.z,0,-s.x).normalize(),y=new T.Vector3().crossVectors(s,x).normalize(),d=g.drawnAt
    s.addScaledVector(x,cos(a)*r).addScaledVector(y,sin(a)*r).normalize()
    try{
      if(g.rullo){if(g.rullo.update(g,d,true,false))g.lightMark=d}
      else{
        const q=g.sunCache.begin(d,g.lightMark,g.scale,u.clock.value,true,true,false);g.sunCache.advance(u,d,u.clock.value,!!q);if(q)g.shadow(q)
        if(g.lunga)g.lunga.update(g,d,true,false)
      }
    }finally{s.copy(keep);this.r.setRenderTarget(null)}
  }
  // The scene of one drawing stands in game.mainTarget: its share of the picture, and of the light that spills in the lens.
  add(){
    const {o,r}=this,u=o.u,air=o.passes[4],auto=r.autoClear,carry=u.carry.value
    u.carry.value=0;u.previousAir.value=o.previousAir.texture;r.setRenderTarget(o.localAir);r.render(air,o.camera);u.carry.value=carry;u.localAir.value=o.localAir.texture
    if(this.k%PACK===0)this.wipe(this.few)
    r.autoClear=false
    r.setRenderTarget(this.few);r.render(this.joins,o.camera)
    r.setRenderTarget(this.shine);r.render(this.shines,o.camera)
    if(++this.k%PACK===0){r.setRenderTarget(this.many);r.render(this.packs,o.camera)}
    r.autoClear=auto;r.setRenderTarget(null)
  }
  // The picture as it is so far. fixed: the eye keeps the exposure it has found.
  develop(show=true){
    const {o,r}=this,u=o.u,n=max(1,this.k),scatter=o.passes[2]
    o.plate?.update(r,o.camera)
    this.means.material.uniforms.share.value.set(PACK/n,this.k%PACK?1/n:0)
    r.setRenderTarget(o.current);r.render(this.means,o.camera)
    u.accumulated.value=o.current.texture;u.memory.value=o.current.textures[1]??null
    if(!this.fixed){
      const [now,last]=o.meters;u.meterRate.value=u.vistaRate.value=1;u.meterHistory.value=now.texture
      r.setRenderTarget(last);r.render(o.meterPass,o.camera);o.meters=[last,now];u.meter.value=last.texture
    }
    this.shone.material.uniforms.share.value=1/n
    r.setRenderTarget(o.light);r.render(this.shone,o.camera)
    r.setRenderTarget(o.scatter);r.render(scatter,o.camera)
    if(this.veil!==1||this.beams!==1){this.hood.material.uniforms.share.value.set(this.veil,this.beams);const auto=r.autoClear;r.autoClear=false;r.render(this.hood,o.camera);r.autoClear=auto}
    if(u.kino)u.kino.value.y*=this.glow
    // What the lens spreads (bagliore.js), from the finished mean: the sheet of the picture before this one would shine through otherwise.
    if(u.kino?.value.y>0&&o.bagliore)u.lente.value=o.bagliore.draw(r,o.current.texture,o.current.width,o.current.height)
    // (the last pass leaves the air close by alone where the lens is open: it is in the mean already)
    if(!(u.aperture.value.x>0))u.aperture.value.x=1e-9
    u.jitter.value.set(0,0,0,0);u.shutter.value=0
    if(show)o.show(r)
    ;[o.previous,o.current]=[o.current,o.previous]
    r.setRenderTarget(null)
  }
  end(){for(const t of [this.few,this.many,this.shine])t.setSize(2,2)}
  dispose(){for(const t of [this.few,this.many,this.shine])t.dispose();for(const p of [this.joins,this.shines,this.packs,this.means,this.shone,this.hood])p.material.dispose()}
}
// While the shutter is open everybody rolls on for that moment from where he stood: way, wheels and clock, no physics. roll(0) puts all back as it was.
const rolling=s=>{
  const all=[s,...new Set([...(s.nearby??[]),...(s.traffic??[])])].filter(c=>c===s||c.active&&!c.remote).map(c=>({c,d:c.d,l:c.l,front:c.frontWheel,rear:c.rearWheel,travel:c.travel})),clock=s.time
  return t=>{
    s.time=clock+t
    for(const {c,d,l,front,rear,travel} of all){
      const v=c.vel??c.speed??0,w=c===s?s.sideVel||0:0,y=c===s?s.yaw||0:0
      c.d=d+(c.sign??1)*(v*cos(y)-w*sin(y))*t;c.l=l+(v*sin(y)+w*cos(y))*t
      if(front!=null)c.frontWheel=front+v/.343*t
      if(rear!=null)c.rearWheel=rear+v/.343*(1-(c.hand||0))*t
      if(travel!=null)c.travel=travel+v*t
    }
  }
}
// "Long exposure" of photo mode: the picture that stands on the screen, once more as the mean of so many drawings as this computer makes in `time` seconds.
// The game has the size of the picture already (game.resize). shutter: seconds that it stays open, 0: the world stands still. tell(share) runs the bar; stop() is asked
// before every drawing. -> how many there were, 0 if it was stopped.
export async function longExposure(g,s,orbit,{shutter=0,least=32,most=256,time=12,tell,stop}={}){
  const {optics:o,lens,u,r}=g,gl=r.getContext(),posa=new Posa(g),{finish}=o,roll=rolling(s),moves=shutter>0&&!s.pair,rest=()=>new Promise(requestAnimationFrame)
  const wet=u.damp.value>.001&&u.snowCover.value<.5,suns=u.rainCloud.value<.75&&u.under.value<.5?24:0
  // (until the card has really made what it was told to: only then does a watch say something)
  const ready=async()=>{const y=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();for(let i=0;i<2000&&gl.clientWaitSync(y,0,0)===gl.TIMEOUT_EXPIRED;i++)await rest();gl.deleteSync(y)}
  const from=(cam,k)=>{
    cam.updateProjectionMatrix();if(!lens.radius)return
    const [a,b]=posa.lens(k),x=a*lens.radius,y=b*lens.radius,m=cam.projectionMatrix.elements
    cam.position.copy(lens.origin);cam.translateX(x);cam.translateY(y);cam.updateMatrixWorld()
    m[8]-=m[0]*x/lens.focus;m[9]-=m[5]*y/lens.focus;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  }
  const one=(k,n)=>{
    o.lattice=()=>posa.place(k);if(moves)roll(shutter*k/n)
    if(!k)return g.draw(s,s.time,{...orbit},true)
    if(moves){ // (tracks, spray and leaves stay where they are: their clocks do not run backwards afterwards)
      g.rig.update(s.d,s.time);g.updateCar(s,false);g.positionCamera(s,orbit);lens.set(g.camera,g.car,orbit,g.cockpit);g.updateTraffic(s,orbit,false);g.rival.update(s,orbit,false)
      g.precipitation.update(s,g.camera,g.sceneHeight||g.mainTarget.height,g.view);g.scene.updateMatrixWorld()
    }
    const each=Math.ceil(n/max(1,suns))
    if(suns&&k%each===0)posa.sun(k/each,suns)
    if(wet){from(g.camera,k);g.nature.selectPass(0);g.mirror(s.d,true)}
    g.nature.selectPass(0);g.visible(s.d,g.view.back,g.view.ahead);g.refine(s,k)
  }
  o.finish=()=>posa.add();lens.sample=from
  try{
    // The first drawing makes much anew, the next four say how long one takes.
    posa.begin(5);one(0,5);await ready();let t=performance.now();for(let k=1;k<5;k++)one(k,5)
    await ready();t=(performance.now()-t)/4
    const n=16*min(most/16,max(least/16,round(time*1000/t/16))),every=max(1,floor(12/t))
    posa.begin(n)
    for(let k=0;k<n;k++){
      if(stop?.())return 0
      one(k,n);tell?.((k+1)/n)
      if(k<n-1&&(k===7||(k+1)%32===0))posa.develop() // (one sees the picture get better)
      if(k%every===every-1)await rest()
      if(k%8===7)await ready()
    }
    await ready();posa.develop() // (whoever saves it asks for the file in the same breath: the canvas forgets its picture with the next frame)
    return n
  }finally{roll(0);delete o.finish;if(o.finish!==finish)o.finish=finish;delete o.lattice;delete lens.sample;posa.dispose()}
}
