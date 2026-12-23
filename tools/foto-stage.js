// The photographer's camera (tools/foto.mjs), runs in the page of the game. One photograph is the mean of many whole drawings (src/posa.js), spread over the open
// shutter, the opening of the lens, the pixel and the sun's disc. Everything in it is the game's own scene, light and film; nothing is painted in.
//   const f=new Foto(app,Posa);await f.open(shot);await f.take(shot.cams.a,{n:64})   -> the picture stands on the canvas
// A shot (tools/foto-list.js): cams {name: f=>({eye,to,mm,f,focus,roll,shift,near})}, asked again for every drawing. mm: focal length on 36 mm film, f: stop (none: all sharp).
// Points: P and G stand on the road (G over the ground), A and S go along with the car (metres ahead of it), Q and R stay where the car was when the shutter opened,
// C is fixed to the car (right, up, ahead of its middle), B to its sprung body, K in the cabin.
import * as T from 'three'
import * as R from '/src/route.js'
import {premi,servizio,lampeggia} from '/src/servizio.js'
const {abs,atan,cos,max,min,PI,sin}=Math,V=T.Vector3
export const fovOf=mm=>2*atan(10.125/mm)*180/PI
const rest=ms=>new Promise(r=>(window.reel?.later??setTimeout)(r,ms))
// A ready-made car of the garage by its name, or the plain one, with changes of one's own.
export async function dress(app,name,more={}){
  const {builds,stock,cleanOrder}=await import('/src/officina.js'),b=builds.find(b=>b.name===name)??{car:app.state.carId,o:{}}
  if(app.state.carId!==b.car)await app.select(b.car)
  app.ospite={drive:{id:'film'},kept:{sky:app.prefs.sky,weather:app.prefs.weather,car:app.prefs.car},order:cleanOrder({...stock(b.car),...b.o,...more},b.car)};app.applyDesign()
}
export class Foto{
  constructor(app,Posa){this.app=app;this.g=app.game;this.r=app.game.r;this.L={radius:1e-5,focus:5};this.posa=new Posa(app.game);this.idle={throttle:0,brake:0,turn:0,hand:0};this.film={};const u=this.g.optics.u;for(const k of ['exposure','filmContrast','saturation','vignette','filmGrain'])this.film[k]=u[k].value}
  P=(d,l,h=0)=>R.roadPoint(d,l,h,new V())
  G=(d,l,h=0)=>{const p=R.roadPoint(d,l,0,new V());p.y=R.terrainHeight(d,l)+h;return p}
  A=(z,l,h=0)=>this.P(this.app.state.d+z,l,h)
  S=(z,l,h=0)=>this.G(this.app.state.d+z,l,h)
  Q=(z,l,h=0)=>this.G(this.d0+z,l,h)
  R=(z,l,h=0)=>this.P(this.d0+z,l,h)
  C=(x,y,z)=>new V(x,y,-z).applyQuaternion(this.g.car.quaternion).add(this.g.car.position)
  B=(x,y,z)=>new V(x,y,-z).applyMatrix4(this.g.car.shell.matrixWorld)
  K=(x,y,z)=>{const r=this.g.cockpit.root;return new V(x,y,-z).applyQuaternion(r.quaternion).add(r.position)}
  // A place in the world as metres east, up and north of a point of the road (plans: pianta.mjs (a trial script, not in this repository), x and -z of it).
  W=(d,x,h,z)=>{const p=this.P(d,0,0);return new V(p.x+x,p.y+h,p.z+z)}
  // The same with the height over the lake beside the road (basin.js).
  H=(d,x,h,z)=>{const p=this.W(d,x,0,z),y=this.g.u.lakeLevel?.value;p.y=(y>-9e3?y:R.terrainHeight(d,0)-6)+h;return p}
  // Another car of the race or on the road: right, up, ahead of its middle.
  O=(car,x,y,z)=>new V(x,y,-z).applyQuaternion(car.quaternion).add(car.position)
  move(dt){const {app}=this,s=app.state;for(let left=dt;left>1e-7;){const h=min(1/120,left);s.tick(app.robot?app.robot(s):this.idle,h);left-=h
      premi(s,!!this.shot.horn&&!this.rung,h);this.rung=true}} // (the key once: the bus puts its red lamps on and swings the stop arm out)
  // Everything that follows the drive, without a picture: spray, rain, leaves, tracks, doors.
  follow(){
    const {g,app}=this,s=app.state,o=this.orbit(0);this.switches()
    g.rig.update(s.d,s.time);g.updateCar(s,false);g.positionCamera(s,o);g.updateTraffic(s,o,false);g.rival.update(s,o,false)
    g.precipitation.update(s,g.camera,g.sceneHeight||g.mainTarget.height,g.view);g.leaves.update(s,g.camera.position);this.wave();g.trails.update(s,g.car,g.underway);g.crashes.update(s,g.car,g.trafficLookup)
    g.lampGlass.update(g.car,s,!g.cockpit.root.visible&&!g.crashes.player?.damaged);g.scene.updateMatrixWorld()
    lampeggia(g,s,min(.1,max(0,s.time-(this.lit??s.time))));this.lit=s.time // (beacons, stop arm, blade: only a lowered blade throws snow)
  }
  // The wave before the blade, denser than on a drive: the game's own grains of snow (contact-trails.js) in a pool of their own, wave: how many a second. They ride up
  // the blade and curl over; at its right end they fly off in an arc and fall beside the road.
  wave(){
    const {g,shot}=this,s=this.app.state,T=g.trails,S=T.spray,back=s.time<(this.waved??0),dt=min(.1,s.time-(this.waved??s.time));this.waved=s.time
    if(!shot.wave){if(this.onda)this.onda.mesh.visible=false;return}
    if(!this.onda)for(const o of g.scene.children.filter(o=>o.name==='Foto wave'))g.scene.remove(o) // (one of an earlier shot, whose grains would fly once more)
    const N=this.onda??=new S.constructor(g.scene,S.mesh.material.uniforms,'Foto wave',16000,['origin','impulse','profile'],S.mesh.material.vertexShader,S.mesh.material.fragmentShader,S.mesh.renderOrder);if(back)N.clear()
    if(dt>0&&s.lama>.6){
      const h=R.heading(s.d)+s.yaw,c=cos(h),v=sin(h),a=cos(s.yaw),b=sin(s.yaw),U=s.vel,rnd=T.rnd,to={spray:N,rnd}
      for(let n=(dt*shot.wave+rnd())|0;n>0;n--){
        const late=rnd()*dt,k=rnd(),arc=k<.28,lump=rnd()<.04,dust=rnd()<.003,q=rnd()
        const x=arc?1.5-1.1*q*q:-1.34+2.7*q,ahead=arc?4.05+.5*rnd():4.02+.3*rnd(),p=this.P(s.d+ahead*a-x*b,s.l+x*a+ahead*b,arc?.1+.95*rnd()*rnd():.06+.12*rnd());p.x-=v*U*late;p.z+=c*U*late
        const out=arc?2.4+4.2*rnd():1.6+2.6*rnd()+1.2*q,up=(arc?1.3+3.1*rnd():2+2.4*rnd()+1.6*q)*(dust?.8:1),fore=U*(arc?.88+.36*rnd():1.3+.24*rnd()),size=dust?(arc?.12+.2*rnd():.08+.1*rnd()):lump?.035+.05*rnd():.012+.03*rnd()*rnd()
        T.puff.call(to,s.time-late,p,c*out+v*fore,up,v*out-c*fore,size,arc?.3+.28*rnd():.18+.12*rnd(),dust?.08+.1*rnd():1,dust?1:2)
      }
    }
    N.submit(s.time);if(shot.calmo)S.mesh.visible=false
  }
  // Lamps and brake lights as the shot wants them (the physics sets both with every step). hand:1 in a shot: the driver pulls the hand brake, the rear wheels stand and smoke.
  switches(){const {shot,app}=this,s=app.state;if(shot.lamps!=null)s.lamps=shot.lamps;if(shot.brake!=null)s.brakeLight=shot.brake}
  orbit(k){return this.shot.own?null: this.shot.seat?{seat:1,x:0,y:1.1,z:.2,pitch:0,azimuth:0,fov:50,aperture:0,focus:0}:{aperture:0,focus:0,lens:cam=>this.aim(cam,k)}}
  aim(cam,k){
    const q=this.cam?.(this)??{eye:this.C(3,1.5,8),to:this.C(0,.7,0),mm:35},L=this.L
    cam.near=q.near??(this.shot.seat||q.own&&this.g.cockpit.root.visible?.05:.2);cam.clearViewOffset();if(q.own&&this.base){cam.position.copy(this.base.eye);cam.quaternion.copy(this.base.turn)}else{cam.position.copy(q.eye);cam.up.set(0,1,0);cam.lookAt(q.to)}if(q.pan)cam.rotateY(q.pan*PI/180);if(q.tilt)cam.rotateX(q.tilt*PI/180);if(q.roll)cam.rotateZ(q.roll*PI/180)
    cam.fov=q.mm?fovOf(q.mm):q.fov??(q.own&&this.base?.fov)??40;if(q.shift)cam.setViewOffset(cam.aspect,1,q.shift[0]*cam.aspect,q.shift[1],cam.aspect,1)
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    const at=q.focus??q.to??3;L.focus=typeof at==='number'?at:max(.05,-cam.worldToLocal(at.clone()).z);L.radius=q.f?(q.mm??10.125/Math.tan(cam.fov*PI/360))/2000/q.f:1e-6
    const [a,b]=this.posa.lens(k),x=a*L.radius,y=b*L.radius
    this.g.lens.origin?.copy(cam.position);cam.translateX(x);cam.translateY(y);cam.updateMatrixWorld()
    const m=cam.projectionMatrix.elements;m[8]-=m[0]*x/L.focus;m[9]-=m[5]*y/L.focus;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();this.view=q
  }
  cabin(){const {g}=this;if(this.eyeIn===undefined){this.eyeIn=null;g.cockpit.root.traverse(o=>{for(const m of [o.material].flat())this.eyeIn??=m?.uniforms?.cabinEye??null})}if(this.eyeIn)this.eyeIn.value.copy(g.camera.position).sub(g.cockpit.root.position).applyQuaternion(g.cockpit.root.quaternion.clone().invert())}
  // Drawing k of n of this very moment. The first renews all that a picture needs (shadows, clouds, mirrors, the paint's reflections), the others what moves.
  sample(k,n){
    const {g,app,posa,shot}=this,s=app.state,o=g.optics,u=g.u,self=this,orbit=this.orbit(k),proto=Object.getPrototypeOf(g).positionCamera,place=Object.hasOwn(g,'positionCamera')?g.positionCamera:null
    g.positionCamera=function(st,o){proto.call(this,st,shot.own?null:o);if(shot.own)self.base={eye:this.camera.position.clone(),turn:this.camera.quaternion.clone(),fov:this.camera.fov};self.aim(this.camera,k);this.u.eyePos.value.copy(this.camera.position);if(shot.seat)self.cabin()}
    const set=g.lens.set,sam=g.lens.sample,fin=o.finish,lat=o.lattice,lens=()=>{g.lens.radius=this.L.radius;g.lens.focus=this.L.focus}
    this.switches()
    g.lens.set=lens;g.lens.sample=cam=>{this.aim(cam,k);lens()};o.finish=()=>posa.add();o.lattice=()=>posa.place(k)
    try{
      if(!k){
        const wide=o.expose;o.expose=(cam,car,time)=>wide.call(o,cam,car,time,true,true,false,0,g.lens)
        try{g.draw(s,s.time,orbit,true)}finally{o.expose=wide}
      }else{
        if(!shot.still){
          g.rig.update(s.d,s.time);g.updateCar(s,false);g.positionCamera(s,orbit);lens();g.updateTraffic(s,orbit,false);g.rival.update(s,orbit,false)
          g.precipitation.update(s,g.camera,g.sceneHeight||g.mainTarget.height,g.view);g.leaves.update(s,g.camera.position);this.wave();g.trails.update(s,g.car,g.underway);g.crashes.update(s,g.car,g.trafficLookup)
          g.lampGlass.update(g.car,s,!g.cockpit.root.visible&&!g.crashes.player?.damaged)
        }else{g.positionCamera(s,orbit);lens()}
        g.scene.updateMatrixWorld()
        const suns=this.suns;if(suns&&k%max(1,Math.ceil(n/suns))===0)posa.sun(Math.floor(k/max(1,Math.ceil(n/suns))),suns)
        if(u.damp.value>.001&&u.snowCover.value<.5&&shot.mirror!==false){g.positionCamera(s,orbit);g.mirror(s.d,true)}
        g.nature.selectPass(0);g.visible(s.d,g.view.back,g.view.ahead);g.refine(s,k)
      }
    }finally{g.lens.set=set;g.lens.sample=sam;o.finish=fin;delete o.lattice;if(o.lattice!==lat)o.lattice=lat;if(place)g.positionCamera=place;else delete g.positionCamera}
  }
  // Time goes on without a picture.
  go(seconds){for(let i=0;i<seconds*240;i++){this.move(1/240);if(i&1)this.follow()}}
  // n drawings while the shutter is open for dt seconds.
  async expose(n,dt=0){
    const {posa,r}=this,gl=r.getContext();posa.begin(n)
    // The shutter opens and closes softly: the instants lie close together in the middle and far apart at both ends. With a hard one every edge of a short streak shows twice,
    // where it begins and where it ends. The streaks are as long to the eye as those of a hard shutter of dt.
    const soft=this.shot.hard?u=>u*dt:u=>1.414*dt*(u<.5?Math.sqrt(u/2):1-Math.sqrt((1-u)/2))
    for(let k=0;k<n;k++){
      if(k&&dt)this.move(soft((k+.5)/n)-soft((k-.5)/n))
      this.sample(k,n)
      // (the card gets its work in portions: hundreds of drawings of 8 million points in one go would look to Windows like a card that hangs)
      if(k%6===5){const y=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();for(let i=0;i<4000&&gl.clientWaitSync(y,0,0)===gl.TIMEOUT_EXPIRED;i++)await rest(1);gl.deleteSync(y)}
    }
  }
  // Car, place and light stand (film-stage.mjs prepare): the drive goes on up to the metre of the shot, and the camera is put together.
  async open(shot){
    const {app,g}=this,s=app.state;this.shot=shot;this.rung=false;this.idle.hand=shot.hand??0;servizio(s);this.cam=Object.values(shot.cams)[0];this.d0=s.d;this.suns=0
    if(shot.pose){
      const p=shot.pose;s.autopilot=false;s.vel=s.lat=s.sideVel=s.rot=0;if(p.d!=null)s.d=p.d;if(p.l!=null)s.l=p.l;s.yaw=(p.yaw??0)*PI/180
      app.robot=()=>({throttle:0,brake:p.brake??0,turn:p.turn??0,hand:1})
      for(let i=0;i<90;i++){s.tick(app.robot(s),1/120);s.vel=0;if(p.d!=null)s.d=p.d}
      this.go(p.wait??0)
    }
    // (lane: where the car drives, metres right of the middle; in snow its wheels leave the ruts at 2)
    if(shot.lane!=null)s.l=s.cruiseLane=shot.lane
    this.switches()
    await shot.ready?.(this,app,s,g)
    if(!shot.pose&&!shot.race&&shot.d!=null&&s.vel>1)for(let i=0;s.d<shot.d&&i<2400;i++){this.move(1/120);this.d0=s.d;if(i&1)this.follow()}
    else if(shot.lead)for(let i=0;i<shot.lead*120;i++){this.move(1/120);this.d0=s.d;if(i&1)this.follow()}
    this.d0=s.d
  }
  // One photograph with this camera. n drawings, scale: points of a drawing against those of the picture (each way), suns: points of the sun.
  async take(cam,{n=24,scale=1,suns=0,view=null,ev=0,look={}}={}){
    const {g,posa,app,shot}=this,s=app.state,u=g.optics.u;this.cam=cam;const before=cam(this).go;if(before)this.go(before);this.d0=s.d
    const dry=g.u.rainCloud.value<.75&&g.u.under.value<.5;this.suns=dry?suns:0
    g.setFidelity(view?this.views(view):g.view,scale,view?.mirror??max(.9,g.view.mirror||.9),false)
    this.rocks(shot.rock);const f={...this.film,...look};u.exposure.value=f.exposure*2**((shot.ev??0)+(cam(this).ev??0)+ev);for(const k of ['filmContrast','saturation','vignette','filmGrain'])u[k].value=f[k]
    for(const k of ['glow','veil','beams'])posa[k]=shot.look?.[k]??f[k]??1
    // Two trial pictures: the paint, the shadows and the eye of the camera settle, then the exposure is fixed.
    posa.fixed=false;for(let i=0;i<2;i++){g.force=!i;await this.expose(4,0);posa.develop(false)}
    posa.fixed=true;await this.expose(n,shot.shutter??0);posa.develop()
    return {d:+s.d.toFixed(1),l:+s.l.toFixed(2),v:+(s.vel*2.237).toFixed(0)+' mph',fov:+g.camera.fov.toFixed(1),focus:+this.L.focus.toFixed(2),scene:[g.mainTarget.viewport.z,g.mainTarget.viewport.w],sun:+g.u.sun.value.y.toFixed(2)}
  }
  // The finest step of the game with larger numbers, for pictures that may take a minute.
  views(o){const key=JSON.stringify(o);if(this.viewKey!==key){this.viewKey=key;this.fine={...this.g.view,...o}}return this.fine}
  // (cap: a JPG for the page of the game stays below it. All qualities are asked for at once: the canvas forgets its picture.)
  async blob(type='image/jpeg',q=.92,cap=2.95e6){const all=(type==='image/png'?[q]:[q,q-.05,q-.1,q-.16,q-.22]).map(v=>new Promise(r=>this.r.domElement.toBlob(r,type,v))),b=await Promise.all(all);return new Uint8Array(await (b.find(x=>type==='image/png'||x.size<cap)??b.at(-1)).arrayBuffer())}
  // Other cars on the road, in a line with us: {z: metres ahead (minus: behind), id, tint, l, v}. The traffic of the game drives and draws them.
  async line(cars){
    const {app,g}=this,s=app.state;await Promise.all([...new Set(cars.map(c=>c.id))].map(i=>g.lieve?.(i)))
    s.trafficEnabled=true;s.streaming=false;s.nextTrafficPlan=0;this.move(1/120);const like=s.traffic[0]??{}
    s.nextNorth=s.nextSouth=1e9;s.traffic.length=0
    for(const [i,c] of cars.entries()){const dir=c.dir??1,l=c.l??1.55*dir,v=c.v??s.vel;s.traffic.push({...like,id:c.id,variant:c.id,plate:4711+i*37,d:s.d+c.z,sign:dir,l,speed:v,desired:v,targetSpeed:v,targetLane:l,tint:c.tint??i,travel:0,brake:0,coast:0,phase:i,delay:0,passed:false,active:true,wrecked:false,sideVel:0,yaw:0,rot:0,steer:0,roll:0,pitch:0,engineDamage:0,tyreDamage:[0,0,0,0],throttle:.16})}
    this.move(1/120)
  }
  // rock: how much of the sun's glitter the wet walls beside the road keep (half dry they throw most of it, and from close up it reads as old snow).
  rocks(k){
    for(const [m,code] of this.dried??[]){m.fragmentShader=code;m.needsUpdate=true}this.dried=[];if(k==null)return
    const K=k.toFixed(3),less=[['col+=keyLight*spec*sh*(.04+.5*wet)','col+=keyLight*spec*sh*(.04+.5*wet)*'+K],['float gloss=min(','float gloss='+K+'*min('],['+keyLight*min(.35,','+keyLight*'+K+'*min(.35,']]
    this.g.scene.traverse(o=>{for(const m of [o.material].flat()){const code=m?.fragmentShader;if(typeof code!=='string'||this.dried.some(([n])=>n===m)||!less.some(([a])=>code.includes(a)))continue;this.dried.push([m,code]);m.fragmentShader=less.reduce((c,[a,b])=>c.replaceAll(a,b),code);m.needsUpdate=true}})
  }
  close(){this.rocks();if(this.onda){this.g.scene.remove(this.onda.mesh);this.onda=null}const u=this.g.optics.u;for(const k in this.film)u[k].value=this.film[k];this.undo?.();this.undo=null;this.app.ospite=null;const s=this.app.state;if(s.competing||s.racing)this.app.restart(5,'drive')} // (a guest's car brings the weather of its own drive back with it, and in a race no car can be changed)
}
