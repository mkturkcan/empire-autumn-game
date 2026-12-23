// The camera of the opening film (tools/intro.mjs), runs in the page of the game. One picture of the film is the mean of many whole drawings of
// the scene: spread over the open shutter (half of a picture's time) and over the opening of the lens, each a fraction of a pixel aside. So motion blur, depth of field and
// smooth edges are true ones, for cars, leaves, snow and mirrors alike. The mean is taken in the light of the scene, before the film curve: a
// lamp out of focus stays a bright disc. Then the finishing (tools/intro-finish.js) on the same card, and the picture goes out.
//   const {Film}=await import('/tools/intro-stage.js'),f=new Film(app)
//   await f.open(shot)        car, weather, place
//   await f.picture(t)        the picture at t seconds of the shot, finished, on the canvas
import * as T from 'three'
import * as R from '/src/route.js'
import {orbitCamera} from '/src/orbit.js'
const {Spray,DROP,SHRED,POWDER,CRUMB,GLASS,STEAM}=await import('/tools/intro-spray.js'+(import.meta.url.match(/\?.*$/)?.[0]??''))
const {abs,atan,cos,exp,floor,max,min,PI,round,sign,sin,sqrt,tan}=Math,V=T.Vector3
export const clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ease=x=>{x=clamp(x);return x*x*(3-2*x)},out=x=>1-(1-clamp(x))**3
// Smooth noise in -1..1, the same for every run.
const hash=n=>{const x=sin(n*127.1+311.7)*43758.5453;return x-floor(x)}
export const noise=(t,seed=0)=>{const i=floor(t),f=t-i,u=f*f*f*(f*(f*6-15)+10);return (hash(i+seed*57.31)*(1-u)+hash(i+1+seed*57.31)*u)*2-1}
// A camera held by a person: breath, the slow drift of the arms, a little tremor. Metres and radians for amount 1.
export const hand=(t,seed=1)=>({
  x:.012*noise(t*.55,seed)+.004*noise(t*1.9,seed+1),y:.009*sin(t*1.75+seed)+.004*noise(t*2.3,seed+2),z:.01*noise(t*.5,seed+3),
  yaw:.0085*noise(t*.7,seed+4)+.0026*noise(t*2.7,seed+5)+.0007*noise(t*8.5,seed+9),pitch:.0065*noise(t*.8,seed+6)+.0024*noise(t*3.1,seed+7)+.0007*noise(t*9.1,seed+10),roll:.006*noise(t*.6,seed+8)})

const strides=new Map(),gcd=(a,b)=>b?gcd(b,a%b):a,stride=n=>{let v=strides.get(n);if(v==null){v=1;for(let i=0,b=max(1,Math.round(n*.41421356));i<n;i++){const c=b+(i%2?-1:1)*((i+1)>>1);if(c>0&&c<=n&&gcd(c,n)===1){v=c;break}}strides.set(n,v)}return v}

// A ready-made car of the garage (officina.js) for one shot.
export async function dress(app,name,more){
  const {builds,stock,cleanOrder}=await import('/src/officina.js'),b=builds.find(b=>b.name===name)??{car:app.state.carId,o:{}}
  app.ospite={drive:{id:'film'},kept:{sky:app.prefs.sky,weather:app.prefs.weather,car:app.prefs.car},order:cleanOrder({...stock(b.car),...b.o,...more},b.car)};app.applyDesign()
}
const find=(cockpit,name)=>{let u=null;cockpit.root.traverse(o=>{for(const m of [o.material].flat())u??=m?.uniforms?.[name]});return u}
export class Film{
  constructor(app,Finish){
    this.app=app;this.g=app.game;this.r=app.game.r;this.N=24;this.fps=24;this.shutter=.5
    this.lens={radius:0,focus:5}
    // (what an earlier stage has left in the scene goes: its last clouds of snow would stand before the lens for ever)
    for(const x of [...this.g.scene.children])if(/^Film /.test(x.name)){x.removeFromParent();if(x.name==='Film spray'){x.geometry.dispose();x.material.dispose()}else x.dispose?.()}
    const o=this.g.optics,wrap=o.plain??=o.expose.bind(o),self=this
    // The exposure stands still once it is found: a picture that breathes with every leaf looks like a fault of the camera.
    o.expose=function(...a){const v=wrap(...a);if(self.locked){o.u.meterRate.value=0;o.u.vistaRate.value=.06}return v}
    this.fin=new Finish(this.r,this.g)
    // The samples join as light does (the photo mode of the game takes a mean that favours bright things: dark firs that move before a bright sky stood white in it),
    // and the gray filter for the sky lies over each of them, not over their sum.
    const lens=o.passes[0].material
    if(!o.u.heaven){
      o.u.heaven={value:1};let f=lens.fragmentShader
      for(const [a,b] of [['vec3 sum=c*c;','vec3 sum=c;'],['sum+=tap*tap*weight;','sum+=tap*weight;'],['return sqrt(max(sum/coverage,vec3(0.)));','return max(sum/coverage,vec3(0.));'],['sampleRGB=sqrt(mix(sampleRGB*sampleRGB,prevRGB*prevRGB,sampleMix));','sampleRGB=mix(sampleRGB,prevRGB,sampleMix);'],
        ['vec3 sampleRGB=irisCell(raw.rgb,depth);','vec3 sampleRGB=irisCell(raw.rgb,depth)*mix(1.,heaven,1.-smoothstep(.0012,.0026,linear));']]){if(!f.includes(a))console.error('intro: the lens of the game has changed: '+a);f=f.replace(a,()=>b)}
      lens.fragmentShader='uniform float heaven;\n'+f;lens.needsUpdate=true
    }
    // What the finishing wants to know of every sample: how far out of focus, whether it is the car, whether something stands before the letters.
    this.info=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false})
    this.infoPass=this.fin.pass(`uniform sampler2D zMap,cMap;uniform vec2 clip,scale;uniform vec2 air;uniform float R,focus,one,plane;
      void main(){vec2 p=uv0*scale;float z=texture2D(zMap,p).r,D=clip.x*clip.y/(clip.y-z*(clip.y-clip.x)),coc=abs(1./D-1./focus)*R,a=texture2D(cMap,p).a;
      gl_FragColor=vec4(min(coc,60.),step(abs(a-.1),.09),step(D,plane),exp(-max(0.,D-air.x)/air.y))*one;}`,{zMap:{value:null},cMap:{value:null},clip:{value:new T.Vector2()},scale:{value:new T.Vector2()},R:{value:0},focus:{value:1},one:{value:1},plane:{value:0},air:{value:new T.Vector2(0,1e9)}})
    this.infoPass.material.blending=T.CustomBlending;this.infoPass.material.blendSrc=this.infoPass.material.blendDst=T.OneFactor;this.infoPass.material.blendSrcAlpha=this.infoPass.material.blendDstAlpha=T.OneFactor;this.infoPass.material.transparent=true
  }
  // How far each point of the picture goes from one sample to the next (for Finish.drag): the world, each car as a solid body, its wheels as they turn. Kept as a
  // mean that counts what moves fast, in hundredths of the height of the picture.
  makeFlow(){
    this.flow=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false});this.before=new Map()
    const M=n=>({value:Array.from({length:n},()=>new T.Matrix4())}),Q=n=>({value:Array.from({length:n},()=>new T.Vector4())})
    const p=this.flowPass=this.fin.pass(`uniform sampler2D zMap;uniform vec2 scale;uniform float one,aspect;uniform mat4 here,there,to[BODIES],back[BODIES];uniform vec4 low[BODIES],high[BODIES];uniform int count;
      void main(){float z=texture2D(zMap,uv0*scale).r;vec4 c=vec4(uv0*2.-1.,z*2.-1.,1.),a=here*c,b=there*c;
      for(int i=0;i<BODIES;i++){if(i>=count)break;vec4 q=to[i]*c;vec3 p=q.xyz/q.w;bool in1=low[i].w>.5?abs(p.x)<high[i].x&&length(p.yz)<high[i].y:all(greaterThan(p,low[i].xyz))&&all(lessThan(p,high[i].xyz));if(in1)b=back[i]*vec4(p,1.);}
      vec2 d=(a.xy/a.w-b.xy/b.w)*.5*vec2(aspect,1.)*100.;if(b.w<=0.||a.w<=0.)d=vec2(0.);float l=length(d);if(l>25.)d*=25./l;float w=dot(d,d)+1e-5;gl_FragColor=vec4(d*w,w,1.)*one;}`.replaceAll('BODIES','15'),
      {zMap:{value:null},scale:{value:new T.Vector2()},one:{value:1},aspect:{value:1.78},here:{value:new T.Matrix4()},there:{value:new T.Matrix4()},to:M(15),back:M(15),low:Q(15),high:Q(15),count:{value:0}})
    p.material.blending=T.CustomBlending;p.material.blendSrc=p.material.blendDst=p.material.blendSrcAlpha=p.material.blendDstAlpha=T.OneFactor;p.material.transparent=true
  }
  track(k,n){
    if(!this.flow)this.makeFlow()
    const {g,r}=this,cam=g.camera,o=g.optics,u=this.flowPass.material.uniforms,was=this.before,now=new Map(),inv=new T.Matrix4().multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse),pure=this.pure.clone(),old=this.pureBefore
    const w=o.previous.width>>1,h=o.previous.height>>1;if(this.flow.width!==w||this.flow.height!==h)this.flow.setSize(w,h)
    let c=0;const body=(m,low,high,round)=>{const e=m.matrixWorld,b=was.get(m);now.set(m,e.clone());if(!b||c>=15||!k)return;u.to.value[c].copy(e).invert().multiply(inv);u.back.value[c].multiplyMatrices(old,b);u.low.value[c].set(...low,round?1:0);u.high.value[c].set(...high,0);c++}
    const cars=[g.car,...(g.localCars??[]).filter(x=>x?.isObject3D&&x.visible&&x.data)].slice(0,3)
    const long=d=>abs(d.nose??2.4)+abs(d.tail??2.5)>6.5
    for(const x of cars){const d=x.data,w=long(d)?1.8:1.22;body(x,[-w,.035,-abs(d.nose??2.4)-.15],[w,3.7,abs(d.tail??2.5)+.15])}
    for(const x of cars)for(const m of x.rims??[]){const q=m.userData?.radius??.34;body(m,[0,0,0],[long(x.data)?.33:.21,q+.01,0],true)}
    const auto=r.autoClear;r.autoClear=false;r.setRenderTarget(this.flow)
    if(!k){const a=r.getClearColor(new T.Color()),b=r.getClearAlpha();r.setClearColor(0,0);r.clear(true,false,false);r.setClearColor(a,b)}
    else{u.zMap.value=g.mainTarget.depthTexture;u.scale.value.copy(o.u.sceneScale.value);u.one.value=1/n;u.aspect.value=cam.aspect;u.here.value.multiplyMatrices(pure,inv);u.there.value.multiplyMatrices(old,inv);u.count.value=c;r.render(this.flowPass,o.camera)}
    r.autoClear=auto;this.before=now;this.pureBefore=pure
  }
  // ---- Points ----
  P=(d,l,h=0)=>R.roadPoint(d,l,h,new V())
  // A point on the car: metres to its right, up, and ahead of its middle.
  C=(x,y,z)=>new V(x,y,-z).applyQuaternion(this.g.car.quaternion).add(this.g.car.position)
  // The same on its sprung body.
  B=(x,y,z)=>new V(x,y,-z).applyMatrix4(this.g.car.shell.matrixWorld)
  // A point in the cabin (cockpit.js): right, up, ahead of the origin of the seat's frame.
  K=(x,y,z)=>{const r=this.g.cockpit.root;return new V(x,y,-z).applyQuaternion(r.quaternion).add(r.position)}
  // The camera of the photo mode (orbit.js) for this order, as eye, direction and angle.
  orbit(o){const c=this.spare??=new T.PerspectiveCamera(50,this.g.camera.aspect,.1,1e4);c.aspect=this.g.camera.aspect;c.clearViewOffset();c.up.set(0,1,0);orbitCamera(c,this.app.state,this.g.car.position,o);return {eye:c.position.clone(),quat:c.quaternion.clone(),fov:c.fov}}
  // Another car on the road, driven by the shot: guest(0,{variant:15,l:-1.6}), then its d and speed in `act`.
  async guest(o){
    const s=this.app.state;let t=s.traffic.find(v=>v.sign>0&&!v.film)
    if(!t){(await import('/src/traffic.js')).resetTraffic(s,s.d);for(const v of s.traffic)v.active=false;t=s.traffic.find(v=>v.sign>0)}
    s.trafficEnabled=true;s.streaming=true;Object.assign(t,{active:true,yaw:0,rot:0,sideVel:0,wrecked:false,film:true,d:s.d-20,l:s.l},o)
    await this.g.lieve(t.variant??t.id);return t
  }
  // Where a point of the world that stands on the road is seen, and how tall h metres are there: for letters that stand in the picture.
  stand(p,h,W,H){const c=this.steady??this.g.camera,a=p.clone().project(c),b=p.clone().add(new V(0,h,0)).project(c),x=(a.x*.5+.5)*W,y=(.5-a.y*.5)*H,dx=(b.x*.5+.5)*W-x,dy=(.5-b.y*.5)*H-y;return {x,y,h:Math.hypot(dx,dy),tilt:Math.atan2(dx,-dy)}}
  // The wipers go by the film: parked, but once there and back in T seconds from each of the starts on.
  wiper(t,starts,T){const u=this.pane??=['phase','sweep'].map(n=>find(this.g.cockpit,n)),from=starts.find(a=>t>=a&&t<a+T),x=from==null?0:(t-from)/T;if(u[0])u[0].value=x;if(u[1])u[1].value=(1-cos(x*2*PI))/2}
  // The driver's blade on the pane (the formula of cockpit-weather.js) from its axis to its tip, in the picture; k: 0 parked .. 1 turned all the way.
  blade(k,W,H){
    const u0=this.app.state.carId>1.5?.178:.197,rail=(X,Y)=>{const u=X/.815,v=Y/.974,c=sin(PI*v);return this.K(u*(.815-u0*v),mix(.773+.058*u*u,1.331-.061*u*u,v)+.009*c,mix(1.02-.409*u*u,.19-.18*u*u,v)+.029*c)},a=.037+k*1.584
    return [rail(-.652,.012),rail(-.652+cos(a)*.892,.012+sin(a)*.892)].map(p=>{const q=p.project(this.steady??this.g.camera);return {x:(q.x*.5+.5)*W,y:(.5-q.y*.5)*H}})
  }
  // The game draws all dials of a car on 960 by 360 points, enough where they are a hand wide. Here one of them may fill a picture of 4K: the same drawing, four
  // times as fine. The shadows in the cabin three times as fine.
  dials(){
    const {app,g}=this,s=app.state,c=g.cockpit,t=c.screens?.[0],m=c.sunMap,again=at=>{const keep=s.time;s.time=at??keep;try{c.update(s,g.camera,g.car,null,0)}finally{s.time=keep}}
    if(t&&!t.fine){
      const live=t.image.getContext('2d'),W=t.image.width,H=t.image.height,k=t.fine=4,own=live.drawImage;let found=false
      live.drawImage=function(c,...a){
        if(a.length===2&&!found&&c.width===W&&c.height===H){found=true;for(const x of [c.getContext('2d'),this]){x.canvas.width=W*k;x.canvas.height=H*k;x.scale(k,k)}t.dispose();t.anisotropy=16;return}
        return a.length===2&&c.width===W*k?own.call(this,c,0,0,W,H):own.call(this,c,...a)
      }
      again(-1);again(-2) // (a clock that runs back makes it draw the plates anew: once to find them, once at the new size)
    }
    if(m&&!m.fine){m.fine=true;const size=m.target.setSize,up=m.update;m.target.setSize=function(w,h){return size.call(this,w*3,h*3)};m.update=function(...a){up.apply(this,a);if(this.active)this.u.cabinStep.value=1/this.target.width}}
    again()
  }
  // ---- One leaf of the game by itself (leaves.js: same outlines, same light): it comes down in swings onto the water at the metre d, l to the right, touches it at
  // `land` seconds, floats, and flies off with the wheel that breaks the mirror. The rings it makes: this.rings, bent into the picture by the finishing. ----
  // (a list of n leaves with the outlines and the light of the game's)
  blades(n,layer){
    const {g}=this,from=g.leaves.mesh,geo=new T.BufferGeometry();for(const k of ['position','normal','uv'])geo.setAttribute(k,from.geometry.attributes[k]);geo.setIndex(from.geometry.index);geo.setAttribute('pigment',new T.InstancedBufferAttribute(new Float32Array(4*n),4))
    const m=new T.InstancedMesh(geo,from.material,n);m.name='Film leaves';m.frustumCulled=false;m.renderOrder=12;m.layers.set(layer);g.scene.add(m);return m
  }
  leaf(t,{d,l,land=1.4,speed=.52,size=.12,kind=1,tint=[.52,.085,.03],turn=1.1,away=99}){
    const E=new T.Euler(),h=max(0,land-t),k=ease(h/.45),w=t*5.4
    const m=this.single??=this.blades(1,5),q=m.geometry.attributes.pigment,x=max(0,t-away),swing=k*.075*sin(w),rock=k*(.62*cos(w)+.12*sin(w*1.7)),nod=k*.34*sin(w*.62+1)
    const height=.004+speed*h*(1+.07*k*sin(2*w))+(x?3.1*x-4.9*x*x:.0016*exp(-1.6*max(0,t-land))*sin(17*(t-land))),drift=.012*max(0,t-land)
    q.setXYZW(0,...tint,kind);q.needsUpdate=true
    const M=new T.Matrix4().makeRotationFromEuler(E.set(atan(R.grade(d)),-R.heading(d),atan(R.bank(d)-.00234*l),'YXZ')).multiply(new T.Matrix4().makeRotationFromEuler(E.set(nod+x*9,turn*(.6*exp(-.8*max(0,t-land))+h)+x*5,rock+x*13,'YXZ')))
    const wide=[1.14,1.08,.68,.96][kind];M.scale(new V(size*wide,size*(.3+.9*k),size)).setPosition(this.P(d+drift+.25*swing+x*7,l+swing-x*1.6,height));m.setMatrixAt(0,M);m.instanceMatrix.needsUpdate=true;m.visible=true
  }
  // ---- Leaves that lie on the road and go up behind a car: n of them between the metres a and b. The air behind a car runs after it, slower and slower, and rolls up in
  // two eddies that turn against each other; a leaf goes where the air goes, sinks at a metre a second, tumbles while the wind is faster than it, and lies down again. ----
  swarm(n,a,b,{wide=4.1,size=[.075,.135],many=null}={}){
    const r=()=>this.rnd(),tints=[[.56,.2,.03],[.6,.36,.05],[.46,.075,.025],[.62,.42,.06],[.38,.05,.02],[.52,.28,.04]];if(this.flock?.count!==n){this.flock?.removeFromParent();this.flock=this.blades(n,7)}
    this.flying=Array.from({length:n},(_,i)=>{const q=many?.(r,i)??{},t=tints[floor(r()*tints.length)],shade=.8+.5*r();return {d:mix(a,b,r()**1.25),l:(r()<.5?-1:1)*wide*(r()**.8),h:0,u:0,v:0,w:0,a:r()*6.28,b:0,c:0,wa:0,wb:0,wc:0,up:0,size:mix(size[0],size[1],r()),kind:floor(r()*3.2),tint:t.map(x=>x*shade),seed:r()*100,rest:true,...q}})
    const q=this.flock.geometry.attributes.pigment;this.flying.forEach((o,i)=>q.setXYZW(i,...o.tint,o.kind));q.needsUpdate=true;this.flock.visible=true;this.settle()
  }
  blow(dt){
    const s=this.app.state,V0=s.vel,car=this.g.car.data,tail=abs(car.tail??2.2)+.05,nose=abs(car.nose??2.3),push=V0/36
    for(const o of this.flying){
      const z=o.d-s.d,x=o.l-s.l,y=o.h;let ax=0,ay=0,az=0
      if(z>-90&&z<nose+1.2){
        const T0=s.time*1.7+o.seed,n1=noise(T0*2.1,o.seed),n2=noise(T0*2.6,o.seed+7),n3=noise(T0*1.9,o.seed+13)
        if(z>-tail){const k=exp(-((abs(x)/1.25)**4))*exp(-y/.7)*ease((nose+1.2-z)/1.6);az=V0*.36*k;ax=V0*.17*k*sign(x||n1);ay=V0*.11*k*(.7+n2)}
        else{
          const back=-tail-z,u=V0*.62*(1+back/2.6)**-.74,spread=1+.055*min(back,30),k=exp(-((x/(1.35*spread))**2)-(((y-.5)/(1.3*spread))**2))
          az=u*k*(1+.45*n3);ax=u*.34*k*n1;ay=u*.44*k*(n2+.2)
          const g=9.5*push*(1+back/14)**-.7;for(const e of [-1,1]){const dx=x-e*.95*spread,dy=y-(.72+.03*min(back,40)),q=dx*dx+dy*dy,w=g*exp(-q/(2.1*spread))*sqrt(q)/(q+.3);ax+=e*w*dy/sqrt(q+1e-4)*1.;ay-=e*w*dx/sqrt(q+1e-4)}
        }
      }
      const wind=sqrt(ax*ax+ay*ay+az*az)
      if(o.rest){if(wind>2.6+1.5*hash(o.seed)){o.rest=false;o.w=max(o.w,.25*wind*(.3+.7*hash(o.seed+3)));o.wa=(hash(o.seed+4)-.5)*26;o.wb=(hash(o.seed+5)-.5)*30;o.wc=(hash(o.seed+6)-.5)*26}else continue}
      const f=9.8/(.95+.35*hash(o.seed+9)),e=1-exp(-f*dt);o.u+=(az-o.u)*e;o.v+=(ax-o.v)*e;o.w+=(ay-9.8/f-o.w)*e
      const rel=sqrt((az-o.u)**2+(ax-o.v)**2+(ay-o.w)**2),want=min(1,rel/6+wind/14+.16),turn=1-exp(-3*dt);for(const [k,j] of [['wa',4],['wb',5],['wc',6]])o[k]+=((hash(o.seed+j)-.5)*30*want-o[k])*turn
      o.d+=o.u*dt;o.l+=o.v*dt;o.h+=o.w*dt;o.a+=o.wa*dt*.5;o.b+=o.wb*dt;o.c+=o.wc*dt
      if(o.h<=0){o.h=0;if(wind<2&&o.w<=0){o.rest=true;o.u=o.v=o.w=0;o.b=PI*round(o.b/PI);o.c=2*PI*round(o.c/2/PI)}else{o.w=abs(o.w)*.25;o.u*=.9;o.v*=.9}}
    }
    this.settle()
  }
  settle(){
    const m=this.flock,A=this.mA??=new T.Matrix4(),B=this.mB??=new T.Matrix4(),E=this.eA??=new T.Euler(),S=this.vA??=new V(),wide=[1.14,1.08,.68,.96]
    for(const [i,o] of this.flying.entries()){const k=ease(o.h/.05);A.makeRotationFromEuler(E.set(atan(R.grade(o.d)),-R.heading(o.d),atan(R.bank(o.d)-.00234*o.l),'YXZ')).multiply(B.makeRotationFromEuler(E.set(o.b*k,o.a,o.c*k,'YXZ')));A.scale(S.set(o.size*wide[o.kind],o.size*(.45+.7*k),o.size)).setPosition(this.P(o.d,o.l,o.h-.00117*o.l*o.l+.004));m.setMatrixAt(i,A)}
    m.instanceMatrix.needsUpdate=true
  }
  // Where the water is stirred, and since when: [metre, right, seconds since, strength, length of a wave].
  rings(list){this.waves=list.filter(w=>w[2]>0).map(([d,l,age,much=1,long=.03])=>({at:this.P(d,l,-.00117*l*l),up:new V(0,1,0).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(atan(R.grade(d)),-R.heading(d),atan(R.bank(d)),'YXZ'))),age,much,long}))}
  // ---- What flies through the air (tools/intro-spray.js): thrown before each picture for the time until the next one ----
  rnd(){let x=this.seed??=0x3a91;x^=x<<13;x^=x>>>17;x^=x<<5;this.seed=x;return (x>>>0)/4294967296}
  // The axes of the car on the road: ahead and to its right, level.
  axes(){const s=this.app.state,h=R.heading(s.d)+(s.yaw||0);return {fx:sin(h),fz:-cos(h),rx:cos(h),rz:sin(h)}}
  // The car drives so that its left front wheel stands on the point d, l of the road t seconds from now.
  meet(d,l,t){const s=this.app.state,c=this.g.car.data;s.l=s.cruiseLane=l+(c.offsetFront??c.offset);s.d=d+c.front-s.vel*t;s.yaw=0}
  // Water in front of and beside a wheel that goes through a puddle. The speeds are a smooth pattern, so the drops hang together as sheets and threads; only the small ones stray.
  water(side,rear,n,{wide=.8,high=.42,fore=.3,much=1}={}){
    const {app,g,spray}=this,s=app.state,data=g.car.data,{fx,fz,rx,rz}=this.axes(),r=()=>this.rnd(),z=rear?data.rear:data.front,V0=s.vel,p=new V(),x=((rear?data.offset:data.offsetFront??data.offset)??.78)*side
    const depth=this.shot.depth??(s.sampleWater?s.sampleWater(s.l+x,s.d-z):1);if(!(depth>.2))return
    for(let i=0;i<n*much*Math.min(1,depth*1.6);i++){
      const late=r()/24,a=r(),b=r(),w=s.time+late,odd=.5+.5*sin(a*19+w*61+side)+.35*sin(a*43-w*97),f=.62+.38*odd,fine=r()*r()
      R.roadPoint(s.d-z+.16+(r()-.5)*.22+V0*late,s.l+x+side*(.09+.05*r()),.012,p)
      const o=side*V0*wide*(.25+.75*a)*f*(1+.1*(b-.5)),u=V0*high*(.22+.78*(1-a)**1.2)*f*(1+.14*(r()-.5)),v=V0*(fore*(1-a*.5)+.12*(r()-.5))
      const big=.0014+.0062*fine*fine+(r()<.03?.007*r():0)
      spray.throw(r()<.24?SHRED:DROP,p,rx*o+fx*v,u,rz*o+fz*v,{size:big,life:.5+.6*r(),drag:.35+.0032/big,birth:w,seed:r()})
    }
  }
  puddle(){for(const [side,n] of [[-1,2600],[1,1300]]){this.water(side,false,n);this.water(side,true,n*.7,{fore:.45,high:.5})}}
  // Snow off the blade: it runs along the steel to its right end and leaves it in a curl; powder and crumbs.
  plow(t){
    const {app,g,spray}=this,s=app.state,data=g.car.data,{fx,fz,rx,rz}=this.axes(),r=()=>this.rnd(),nose=abs(data.front)+1.75,p=new V(),V0=s.vel;s.lama=1
    for(let i=0;i<1700;i++){
      const late=r()/24,w=s.time+late,k=sqrt(r()),x=-1.55+3.2*k,up=r()**1.4,rim=up>.72||r()<.06,curl=.78+.22*sin(w*31+k*9)
      // (up: how high in the sheet a piece leaves the steel. What lies inside has no sun, the rim has all of it.)
      R.roadPoint(s.d+nose+.42*k+V0*late,s.l+x,.08+.95*k*up,p)
      const o=V0*(.10+.52*k)*curl*(.72+.5*r()),u=V0*(.05+.34*k*(.35+.65*up))*curl*(.75+.5*r()),v=V0*(.95+.28*r()),sun=rim?1.1+1.4*r():.05+.3*up*r()
      if(i%7===0)spray.throw(POWDER,p,rx*o+fx*v*.92,u*.85,rz*o+fz*v*.92,{size:.05+.17*r()*k+.03,life:.5+1.3*r(),drag:2.2+1.6*r(),birth:w,seed:r(),glow:sun})
      else{const q=r()**3;spray.throw(CRUMB,p,rx*o+fx*v,u,rz*o+fz*v,{size:.004+.03*q,life:.9+.9*r(),drag:.45+.006/(.004+.03*q),birth:w,seed:r(),spin:4+22*r(),glow:sun})}
    }
  }
  // The snow reaches the lens: clouds of it so near that nothing else is left, in the light of the sun behind them.
  whiteout(n=260){
    const {app,spray}=this,s=app.state,c=this.steady;if(!c)return;const r=()=>this.rnd(),e=c.matrixWorld.elements,{fx,fz}=this.axes(),h=tan(c.fov*PI/360),p=new V()
    for(let i=0;i<n;i++){const z=.3+.75*r()*r(),x=(r()*2.4-1.2)*z*h*c.aspect,y=(r()*2.4-1.2)*z*h;p.set(e[12]+e[0]*x+e[4]*y-e[8]*z,e[13]+e[1]*x+e[5]*y-e[9]*z,e[14]+e[2]*x+e[6]*y-e[10]*z)
      spray.throw(POWDER,p,fx*(1+3*r())+(r()-.5)*2,.5*(r()-.4),fz*(1+3*r())+(r()-.5)*2,{size:.14+.34*r()*z,life:.6+.5*r(),drag:2.4,birth:s.time+r()/24-.1,seed:r(),glow:1.6+1.6*r()})}
  }
  // How much of the picture's height one metre takes at a point of the car.
  span(p){const c=this.steady??this.g.camera;return .5/tan(c.fov*PI/360)/max(.1,p.distanceTo(c.position))}
  // Snow that a car pulls up behind it, with its tail lamps in it.
  wake(t){
    const {app,g,spray}=this,s=app.state,data=g.car.data,{fx,fz,rx,rz}=this.axes(),r=()=>this.rnd(),p=new V(),V0=s.vel,L=spray.u.lamp.value
    for(let i=0;i<130;i++){
      const late=r()/24,w=s.time+late,side=r()<.5?-1:1,rear=r()<.7,o=side*(.2+1.6*r()),u=.3+1.5*r(),v=V0*(.22+.4*r())
      R.roadPoint(s.d-(rear?data.rear:data.front)-.3+V0*late,s.l+side*((data.offset??.78)+(r()-.5)*.4),.06+.3*r(),p)
      if(i%5<3)spray.throw(POWDER,p,rx*o+fx*v,u*.7,rz*o+fz*v,{size:.07+.2*r(),life:.8+1.5*r(),drag:1.9,birth:w,seed:r(),glow:r()<.3?1:.3})
      else spray.throw(CRUMB,p,rx*o*1.4+fx*v,u*1.4,rz*o*1.4+fz*v,{size:.002+.007*r()*r(),life:.6+.6*r(),drag:1.6,birth:w,seed:r()})
    }
    for(const [i,x] of [-.55,.55].entries()){const q=this.C(x,.8,-(abs(data.tail??data.rear+1)+.12));L[i].set(q.x,q.y,q.z,this.shot.tail??.045)}
  }
  // The head lamps of the car of 1969 from forty centimetres: a filament in a mirror bowl behind ribs of glass. Hot in the middle, dim at the rim, orange while it is
  // still cold, and it shines on the ring round it. (Places and radii as in the garage's fast69.car; r is 1 at the edge of the glass.) The car's own program is changed, in this page.
  filament(){
    const mine='wheelFinish.w==16.&&vLocal.z<-2.05',A='if(m==10&&vLocal.z<=.7&&vWheel.x<0.){',B='if(m>54&&m<58&&vLocal.z<0.&&vWheel.x<0.)color+=',not='&&!('+mine+')',done=new Set()
    const lamp='if('+mine+'&&vWheel.x<0.){float ra=length(vec2(abs(vLocal.x)-.655,vLocal.y-.596))/.0885,rb=length(vec2(abs(vLocal.x)-.425,vLocal.y-.594))/.056,r=min(ra,rb),L=min(acceso,1.)*lamps*2.5;vec3 warm=mix(vec3(1.,.34,.06),vec3(1.,.79,.50),smoothstep(.03,.27,lamps));float hot=(.10+.45*exp(-1.5*r*r)+2.6*exp(-10.*r*r))*(1.-.75*smoothstep(.72,1.,r));if(r<1.03){if(m==10)color+=warm*(L*hot);else if(m>54&&m<58)color+=warm*(L*.16*hot);}else color+=warm*(L*.09*exp(-2.4*(r-1.))*(.35+.65*(1.-nv)));}\n  '
    this.g.car.traverse(o=>{for(const m of [o.material].flat()){if(!m?.fragmentShader||done.has(m))continue;const f=m.fragmentShader;if(f.includes(mine)){done.add(m);continue}if(!f.includes(A)||!f.includes(B))continue;m.fragmentShader=f.replace(B,()=>lamp+B.replace('vWheel.x<0.)','vWheel.x<0.'+not+')')).replace(A,()=>A.replace('vWheel.x<0.){','vWheel.x<0.'+not+'){'));m.needsUpdate=true;done.add(m)}})
    if(!done.size)console.error('intro: the lamps have another program now, no filament');return done.size
  }
  // Foot down: the driver steers on, but the car only gains speed.
  push(){const r=this.app.robot;this.app.robot=s=>({...(r?r(s):this.idle),throttle:1,brake:0,hand:0})}
  // The crash without the ball of fire: few sparks, much glass (the game's own pieces fly too).
  dryCrash(){const X=this.g.crashes;for(const [o,v] of [[X.scintille,.18],[X.vetri,2.5]])if(o)Object.defineProperty(o,'share',{configurable:true,get:()=>v,set(){}})}
  glass(t){
    if(this.shards)return
    this.shards=true;const {app,g,spray}=this,s=app.state,{fx,fz,rx,rz}=this.axes(),r=()=>this.rnd(),born=s.time-(this.shot.since??.11),V0=9
    const burst=(at,n,v,wide,up)=>{for(let i=0;i<n;i++){const a=r()*2*PI,q=sqrt(r())*wide,p=at.clone().add(new V((r()-.5)*.5,(r()-.5)*.24,(r()-.5)*.5)),o=cos(a)*q,k=v*(.35+.9*r()),u=sin(a)*q*.6+up*(.4+r()),m=r(),big=m<.62?.0022+.0025*r():m<.93?.0045+.006*r():.012+.03*r()*r()
      spray.throw(GLASS,p,rx*o+fx*k,u,rz*o+fz*k,{size:big,life:4,drag:.25+.0012/(.002+big),birth:born-.02*r(),seed:r(),spin:6+30*r()})}}
    burst(this.C(-.7,.62,2.15),2600,V0*.7,7,2.4);burst(this.C(.6,.62,2.15),900,V0*.6,6,2.2);burst(this.C(-.1,1.05,.75),2600,V0*1.15,4.5,3)
  }
  // ---- One shot ----
  async open(shot){
    this.shot=shot;this.locked=false;this.t=0
    const {app,g}=this,s=app.state
    g.setFidelity(g.view,shot.scale??1,g.view.mirror||.9,false)
    this.idle={throttle:0,brake:0,turn:0,hand:0}
    this.N=max(2,Math.round((shot.n??this.samples??24)*(shot.much??1)))
    if(this.single)this.single.visible=false
    this.flying=null;if(this.flock)this.flock.visible=false
    this.waves=this.shards=this.steady=this.rival=this.pane=this.cabinEye=this.lamps=this.rpm=null;this.seed=0x3a91
    ;(this.spray??=new Spray(g)).clear()
    // water: the metre of the road whose plane mirrors the world (the game takes the car's, which may be far away here).
    delete g.mirror;if(shot.water!=null)g.mirror=function(d,cut){return Object.getPrototypeOf(this).mirror.call(this,shot.water,cut)}
    // flood: so many millimetres of water more in the hollows of the road (tools/intro.mjs, props).
    if(shot.flood)Object.defineProperty(g.u.damp,'value',{configurable:true,enumerable:true,get:()=>1+shot.flood/250,set(){}})
    // gap: how far the sun looks in under a closed deck of clouds, 0 to 1 (light.js; in the game only a storm has that).
    if(shot.gap!=null)Object.defineProperty(g.rig.local,'gap',{configurable:true,enumerable:true,get:()=>shot.gap,set(){}});else if(Object.getOwnPropertyDescriptor(g.rig.local,'gap')?.get)Object.defineProperty(g.rig.local,'gap',{configurable:true,enumerable:true,writable:true,value:0})
    // rear: a shot that looks into the mirror of the cabin. Twice as wide a picture in it, and a new one for every sample.
    const map=find(g.cockpit,'rearView')?.value?.renderTarget;if(map){delete map.setSize;if(shot.rear)map.setSize=function(w,h){return Object.getPrototypeOf(this).setSize.call(this,w*2,h*2)}}
    // The lamps of the car obey the shot, not the twilight.
    const self=this;g.updateCar=function(st,shutter){
      const u=this.u,l=self.lamps,keep=[u.under.value,u.dusk.value,u.rainCloud.value,st.lamps];if(l!=null){u.under.value=u.dusk.value=u.rainCloud.value=0;st.lamps=l}
      try{return Object.getPrototypeOf(this).updateCar.call(this,st,shutter)}finally{if(l!=null){[u.under.value,u.dusk.value,u.rainCloud.value,st.lamps]=keep}}
    }
    // dim: the lamps of the other cars, so many times as strong.
    delete g.updateTraffic;if(shot.dim)g.updateTraffic=function(...a){const q=Object.getPrototypeOf(this).updateTraffic.apply(this,a);for(const c of this.localCars)if(c?.params?.acceso)c.params.acceso.value=min(1,c.params.acceso.value)*shot.dim;return q}
    this.fin.card=null;if(shot.plate){const i=new Image();i.src=shot.plate.src;await i.decode();const c=this.fin.card=new T.Texture(i);c.colorSpace=T.NoColorSpace;c.generateMipmaps=true;c.minFilter=T.LinearMipmapLinearFilter;c.needsUpdate=true}
    await shot.ready?.(this,app,s,g)
    // The drive before the first picture, with everything that breaks and flies in it.
    if(shot.lead)for(let i=0,n=Math.ceil(shot.lead*60);i<n;i++){this.expose(0,1);this.move(shot.lead/n)}
    // Settled pictures: the eye of the camera finds its exposure and keeps it.
    for(let i=0;i<3;i++){g.force=i<1;this.expose(0,1);if(!i&&shot.seat)this.dials()}
    this.locked=true
  }
  move(dt){
    const {app}=this,s=app.state
    for(let left=dt;left>1e-7;){const h=min(1/120,left);s.tick(app.robot?app.robot(s):this.idle,h);left-=h}
    if(this.rpm!=null)s.rpm=this.rpm
    if(this.flying)for(let left=dt;left>1e-7;){const h=min(1/60,left);this.blow(h);left-=h}
  }
  // The lens for sample k of n at the time t of the shot.
  aim(cam,t,k,n){
    const {shot}=this,q=shot.cam(t,this),h=hand((this.held??t)+(shot.phase??0),shot.seed??1),a=q.hand??shot.hand??1,near=q.near??.06
    cam.near=near;cam.position.copy(q.eye);cam.up.set(0,1,0)
    if(q.quat)cam.quaternion.copy(q.quat);else cam.lookAt(q.to)
    cam.translateX(h.x*a*(q.step??1));cam.translateY(h.y*a*(q.step??1));cam.rotateY(h.yaw*a);cam.rotateX(h.pitch*a);cam.rotateZ((q.roll??0)+h.roll*a)
    cam.fov=q.fov;cam.clearViewOffset();if(q.shift)cam.setViewOffset(cam.aspect,1,q.shift[0]*cam.aspect,q.shift[1],cam.aspect,1)
    cam.updateProjectionMatrix();cam.updateMatrixWorld();(this.pure??=new T.Matrix4()).multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    if(k===n>>1||!this.steady){const c=this.steady??=new T.PerspectiveCamera();c.copy(cam,false);c.updateMatrixWorld()}
    shot.pose?.(this,t)
    const L=this.lens;L.focus=typeof q.focus==='number'?q.focus:max(.05,cam.worldToLocal(q.focus.clone()).z*-1);L.radius=max(1e-5,q.iris??.004)
    // Evenly over the disc (a sunflower), and no two neighbours in time side by side: the order goes round in strides that share no divisor with n.
    const j=k*stride(n)%n,e=j*2.399963,rad=sqrt((j+.5)/n)*L.radius,x=cos(e)*rad*(q.squeeze??1),y=sin(e)*rad
    cam.translateX(x);cam.translateY(y);cam.updateMatrixWorld()
    const m=cam.projectionMatrix.elements;m[8]-=m[0]*x/L.focus;m[9]-=m[5]*y/L.focus;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    this.view=q
  }
  // Draws the moment t; k of n: the first of a picture renews shadows and mirrors, the others only what moves.
  sample(t,k,n){
    const {g,r,app}=this,s=app.state,o=g.optics,self=this
    this.spray?.update(s.time,this.gap??1/1152,g.camera,g.sceneHeight||g.mainTarget.height)
    // (from a seat the game sets up the cabin first, then the camera goes where the shot wants it)
    const orbit=this.shot.seat?{seat:1,x:0,y:1.1,z:.2,pitch:0,azimuth:0,fov:50,aperture:0,focus:0}:{aperture:0,focus:0,lens:cam=>this.aim(cam,t,k,n)},place=Object.hasOwn(g,'positionCamera')?g.positionCamera:null
    // (The game makes the projection anew after it has placed its camera, and the lens with its focus was gone: so the shot has the last word.
    // The seat of the photo mode has no driver; here his hands are on the wheel.)
    g.positionCamera=function(st,o){
      const c=this.cockpit,up=c.update,seat=self.shot.seat;if(seat&&self.shot.hands!==false){c.hands=true;c.update=(s,cam,car,photo,glance)=>up.call(c,s,cam,car,null,glance)}
      try{(place??Object.getPrototypeOf(this).positionCamera).call(this,st,o)}finally{if(seat)c.update=up}
      self.aim(this.camera,t,k,n);this.u.eyePos.value.copy(this.camera.position);if(!seat)return
      const e=self.cabinEye??=find(c,'cabinEye');if(e)e.value.copy(this.camera.position).sub(c.root.position).applyQuaternion(c.root.quaternion.clone().invert())}
    const keep=g.lens.set;g.lens.set=()=>{g.lens.radius=this.lens.radius;g.lens.focus=this.lens.focus}
    try{
      if(!k){
        const finish=o.finish;o.finish=()=>{};const wide=o.expose
        o.expose=(cam,car,time,reset,still,motion,sample,lens)=>wide(cam,car,time,true,true,false,0,g.lens)
        try{g.draw(s,s.time,orbit,true)}finally{o.finish=finish;o.expose=wide}
      }else{
        g.r.info.reset();g.rig.update(s.d,s.time);g.updateCar(s,false);g.positionCamera(s,orbit);g.lens.set()
        g.updateTraffic(s,orbit,false);g.rival.update(s,orbit,false)
        if(this.shot.air!==false){g.precipitation.update(s,g.camera,g.sceneHeight||g.mainTarget.height,g.view);g.leaves.update(s,g.camera.position);g.trails.update(s,g.car,g.underway);g.crashes.update(s,g.car,g.trafficLookup)}
        g.lampGlass.update(g.car,s,!g.cockpit.root.visible&&!g.crashes.player?.damaged)
        g.scene.updateMatrixWorld()
        this.shot.each?.(this,t)
        if(this.shot.mirror)g.mirror(s.d,true)
        if(this.shot.rear){g.visible(s.d,165,102);g.nature.selectPass(1);g.cockpit.reflect(r,g.scene,s,g.car,true,true)}
        g.u.shadeSpin.value=k*.618034%1;g.u.eyePos.value.copy(g.camera.position)
        o.expose(g.camera,g.car,s.time,false,true,false,k,g.lens)
        g.nature.selectPass(0);g.visible(s.d,g.view.back,g.view.ahead)
        r.setRenderTarget(g.mainTarget);r.render(g.scene,g.camera);g.graffio.draw(r,o,g.mainTarget)
      }
    }finally{g.lens.set=keep;if(place)g.positionCamera=place;else delete g.positionCamera}
    o.u.heaven.value=this.locked?this.heaven??1:1
    // This sample joins the mean (the way of photographs with an open lens in optics.js), without what only the last one needs.
    const [join,,,,air]=o.passes,u=o.u
    if(k===n-1)o.finish(r,true)
    else{
      u.previousAir.value=o.previousAir.texture;r.setRenderTarget(o.localAir);r.render(air,o.camera);u.localAir.value=o.localAir.texture
      u.accumulated.value=o.previous.texture;u.memory.value=o.previous.textures[1];r.setRenderTarget(o.current);r.render(join,o.camera)
      ;[o.previousAir,o.localAir]=[o.localAir,o.previousAir];[o.previous,o.current]=[o.current,o.previous]
    }
    const cam=g.camera,iu=this.infoPass.material.uniforms,H=g.sceneHeight||g.mainTarget.height
    iu.zMap.value=g.mainTarget.depthTexture;iu.cMap.value=g.mainTarget.texture;iu.clip.value.set(cam.near,cam.far);iu.scale.value.copy(u.sceneScale.value)
    iu.focus.value=this.lens.focus;iu.R.value=this.lens.radius*cam.projectionMatrix.elements[5]*1080/2;iu.one.value=1/n;iu.plane.value=this.view.plane??0;iu.air.value.set(...(this.view.air??[0,1e9])) // (blur in pixels of a picture of 1080 lines)
    const w=g.optics.previous.width>>1,h=g.optics.previous.height>>1;if(this.info.width!==w||this.info.height!==h)this.info.setSize(w,h)
    r.setRenderTarget(this.info);const auto=r.autoClear;r.autoClear=false;if(!k){const c=r.getClearColor(new T.Color()),a=r.getClearAlpha();r.setClearColor(0,0);r.clear(true,false,false);r.setClearColor(c,a)}
    r.render(this.infoPass,o.camera);r.autoClear=auto
    this.track(k,n)
  }
  // One exposure from the moment t on, dt seconds of the drive long.
  expose(t,n,dt=0,slow=1){
    // (the hand that holds the camera stands still while the shutter is open: only the travel blurs)
    this.gap=dt*slow/n;this.held=t+dt/2
    for(let k=0;k<n;k++){if(k&&dt)this.move(dt*slow/n);this.sample(t+dt*k/n,k,n)}
  }
  // The finished picture at t seconds, on the canvas. Pictures have to come in order; the drive goes on with them.
  picture(t){
    const {shot,fps}=this,open=this.shutter/fps*(shot.shutter??1),step=1/fps
    // (the clock of the drive may run slower than the film, or stand)
    const rate=typeof shot.rate==='function'?shot.rate(t):shot.rate??1
    shot.act?.(this,t);const f=typeof shot.fin==='function'?shot.fin(t,this):shot.fin;this.heaven=f?.heaven??1
    // (few: how many of the usual samples a moment needs: less where nothing moves, none where the card of the front page covers everything)
    const n=this.count=shot.few?Math.round(this.N*shot.few(t)):this.N
    if(n>0)this.expose(t,max(4,n),open,rate)
    this.finish(t)
    this.move((step-(n>0?open*(1-1/max(4,n)):0))*rate)
  }
  // Runs the drive up to the moment t without drawing.
  skip(from,to){const {shot,fps}=this;for(let i=0,n=Math.round((to-from)*fps);i<n;i++){const t=from+i/fps;shot.act?.(this,t);this.move((typeof shot.rate==='function'?shot.rate(t):shot.rate??1)/fps)}}
  finish(t){
    const {g,r}=this,o=g.optics
    this.fin.run({film:o,info:this.info.texture,flow:this.flow?.texture,t,shot:this.shot,view:this.view,stage:this,camera:g.camera,frame:Math.round(t*this.fps)})
  }
}
