// Crash scenes for films and checks: sets one up in the running game, drives the
// car into it by itself and films it with a camera of its own. In the page:
//   const m=await import('/tools/crash-scene.js')
//   await m.crash(app,'head')            a scene by its name (scenes below)
//   await m.crash(app,{kind:'rail',d:2700,side:1,a:16,v:32,cam:'side'})
//   m.cut(app)                           gives wheel, clock and camera back
// For tools/film-stage.mjs: {from: scene.from, ready:"return import('/tools/crash-scene.js').then(m=>m.crash(app,'head'))"}.
// kind   rail, head, tail, side, or whatever the register knows (src/solidi.js):
//        tree, rock, zucca, covone, balla, cassetta, cartello, recinto, ...
// d side the place: metre of the road, -1 left or 1 right
// a v    angle in degrees and speed in m/s   u  speed of the other car   off  m to the right
// lead   s of run-up before the first contact, as far as the road is wide enough
// cam    chase (the game's own); side, low, front, far, top stand at the place and turn after the car (r and h distance and
//        height, x m ahead of the contact); track drives along beside its nose and looks back at the corner that rubs
// slow   rate of the clock from a tenth before the contact, for slowFor s of the drive; 1 leaves it to the game
// press  s after the contact in which the driver keeps leaning on what he hit, with turn and push (the gas)
import * as R from '/src/route.js'
import {setup} from '/src/chassis.js'
import {roadWidth} from '/src/contact.js'
import {stazione,terra} from '/src/solidi.js'
import {colpo} from '/src/colpo.js'
import {Vector3} from 'three'

const {abs,cos,max,min,sign,sin}=Math,rad=Math.PI/180
export const scenes={
  // NY 23A, Haines Falls to Palenville: the oncoming pickup, seen from the edge of the road
  // (the camera waits at the place and turns after the cars only from the blow on: in the run-up there is a spruce in the way)
  head:{from:2970,kind:'head',d:3000,v:26,u:18,off:.35,lead:.55,cam:'side',r:8.6,x:2.4,wait:2.35,follow:1,fov:45,slow:.2,slowFor:.34},
  // a long scrape along the beam guard rail: seen from behind over the beam, from ahead over the beam, from ahead outside it
  rail:{from:2670,kind:'rail',d:2700,side:1,a:13,v:33,lead:.7,cam:'track',x:-5.7,cl:.98,h:1.1,look:2.2,at:.72,fov:46,slow:.5,slowFor:1,press:1.5},
  rail2:{from:2670,kind:'rail',d:2700,side:1,a:13,v:33,lead:.7,cam:'track',x:5.4,cl:1.02,h:1.02,look:1,at:.45,fov:46,slow:.5,slowFor:1,press:1.5},
  rail3:{from:2670,kind:'rail',d:2700,side:1,a:13,v:33,lead:.7,cam:'track',x:4.4,cl:2.1,h:1.12,look:.9,at:.35,fov:48,slow:.5,slowFor:1,press:1.5},
  // corn shocks and pumpkins in front of a house
  shocks:{from:620,kind:'covone',d:651,side:-1,a:15,v:23,lead:.8,cam:'front',x:10,cl:.6,h:1,fov:40,slow:.35,slowFor:1.1}
}

let live=null
export function cut(app){
  if(!live)return
  if(live.place)live.g.positionCamera=live.place;else delete live.g.positionCamera
  colpo.tempo=live.tempo;colpo.dopo=live.dopo;app.robot=live.robot;delete live.s.notifyContact
  live.s.trafficEnabled=live.traffico
  live=null
}
export const contact=()=>live?.contact??null
// The loose panels of every body are sorted while a drive is calm (crash-fx.js ordina); a scene that starts at once has to do it first.
export const pronto=g=>{for(let i=0;i<6000&&g.crashes?.ordina&&!g.crashes.sorted;i++)g.crashes.ordina(g)}
export async function crash(app,what){
  pronto(app.game??window.game)
  cut(app)
  const t={lead:.9,a:18,v:28,slow:1,slowFor:1.1,stay:true,...(typeof what==='string'?scenes[what]:what)},s=app.state,g=app.game,X=g.crashes
  const nose=setup[s.carId].nose
  s.autopilot=false;s.passing=null;s.wrecked=false;s.incident=null;s.volo=s.fly=null;s.repair?.();X.solidi?.restore();colpo.clear()
  for(const v of s.traffic)v.active=false
  const side=t.side??(t.kind==='head'||t.kind==='tail'?-1:1),pair=t.kind==='head'||t.kind==='tail'
  // Pose at the first contact, on the straight line that leads there.
  let D=t.d,L=t.l??(t.kind==='head'?-1.6:1.6)*R.SPAN,a=pair?(t.yaw??0)*rad:side*t.a*rad,goal={d:t.d,l:L}
  if(t.kind==='rail'){
    const w=roadWidth(t.d,side,s.rails);goal.l=side*w
    L=side*(w-sin(abs(a))*nose-.85*cos(a));D=t.d-cos(a)*nose
  }else if(!pair){
    for(let i=0;i<900;i++)if(!X.solidi.update(t.d,true)&&i>200)break
    const q=X.solidi.trova(t.kind,t.d,t.side);if(!q)throw Error('nothing of the kind '+t.kind+' near '+t.d)
    const o=sign(q.l)||1;a=o*t.a*rad;goal={d:q.d,l:q.l,what:q.what}
    D=q.d-cos(a)*(nose+min(.5,q.r))-sin(a)*(t.off??0);L=q.l-sin(a)*(nose+min(.5,q.r))+cos(a)*(t.off??0)
  }
  const h=R.heading(D)+a,ux=sin(h),uz=-cos(h),P=R.roadPoint(D,L),at={d:0,l:0},Q=new Vector3()
  // As long a run-up as the asphalt has room for. With another car both follow their lanes.
  let lead=t.lead
  if(!pair)for(;lead>.12;lead-=.04){stazione(P.x-ux*t.v*lead,P.z-uz*t.v*lead,D-t.v*lead*cos(a),at);if(abs(at.l)<=R.PAVE-1)break}
  else{at.d=D-t.v*lead;at.l=L}
  s.d=at.d;s.l=at.l;s.yaw=pair?a:h-R.heading(at.d);s.vel=t.v;s.sideVel=s.rot=s.lat=s.pitch=s.roll=s.heave=0
  s.prevHeading=R.heading(s.d);s.started=true;s.gear=1;s.setRatio(true);s.rpm=min(s.maxRPM??8000,max(2600,s.rpm||0))
  let o=null
  const traffico=s.trafficEnabled
  if(pair){
    // (a film switches the traffic off: then the other car was taken off the road again at once, and nothing was hit)
    s.trafficEnabled=true;const f=v=>t.kind==='head'?v.sign<0:v.sign>0;o=s.traffic.find(f)
    if(!o){(await import('/src/traffic.js')).resetTraffic(s,t.d);for(const v of s.traffic)v.active=false;o=s.traffic.find(f)}
    s.streaming=true // (else the next step would fill the road anew, without this car)
    const u=t.u??(t.kind==='head'?18:6),close=t.v+(t.kind==='head'?u:-u)
    Object.assign(o,{active:true,d:s.d+4.7+close*lead,l:L+(t.off??.35),yaw:0,rot:0,speed:u,sideVel:0,wrecked:false});s.updateTraffic(0);o.u=u
  }
  const hold=live={s,g,place:Object.hasOwn(g,"positionCamera")?g.positionCamera:null,tempo:colpo.tempo,dopo:colpo.dopo,robot:app.robot,contact:null,close:!pair,o,traffico}
  const notify=s.constructor.prototype.notifyContact
  s.notifyContact=function(data){if(!data.soft&&hold.contact==null){hold.contact=this.time}return notify.apply(this,arguments)}
  // The driver: straight on along the line, hands off after the blow, then the brakes.
  app.robot=st=>{
    const since=hold.contact==null?-1:st.time-hold.contact
    if(pair)st.trafficEnabled=true
    if(since<0){
      if(pair){st.l+=(L-st.l)*.2;st.yaw+=(a-st.yaw)*.2;if(o&&!o.wrecked){o.speed=o.u;o.l+=(L+(t.off??.35)-o.l)*.2;o.yaw*=.8;o.rot*=.8}}
      else{
        R.roadPoint(st.d,st.l,0,Q);const run=(Q.x-P.x)*ux+(Q.z-P.z)*uz
        if(run<-.3){stazione(P.x+ux*run,P.z+uz*run,st.d,at);st.l+=(at.l-st.l)*.3;st.yaw+=(h-R.heading(st.d)-st.yaw)*.3}
      }
      st.rot*=.8;st.sideVel*=.8
      return {throttle:t.gas??.55,brake:0,turn:0,hand:0}
    }
    if(since<(t.press??0))return {throttle:t.push??.6,brake:0,turn:side*(t.turn??.2),hand:0}
    return {throttle:0,brake:since>(t.brake??.9)?.55:0,turn:t.press?0:t.turn??0,hand:0}
  }
  // The clock: slow from a tenth of a second before the contact.
  const dist=st=>pair?(o?abs(o.d-st.d)-4.7:1e3)/max(1,t.v+(t.kind==='head'?o.u:-o.u)):(-((Q.x-P.x)*ux+(Q.z-P.z)*uz))/max(1,t.v)
  colpo.tempo=function(st,dt){
    let k=1
    if(t.slow<1){const since=hold.contact==null?-dist(st):st.time-hold.contact;k=since<-.1?1:since<t.slowFor?t.slow:min(1,t.slow+(since-t.slowFor)*1.6);if(k<1){hold.tempo.call(colpo,st,dt);colpo.rate=k;return dt*k}}
    return hold.tempo.call(colpo,st,dt)
  }
  if(t.stay)colpo.dopo=st=>{hold.dopo.call(colpo,st);return false}
  // The camera: beside the place, turning after the car.
  if(t.cam&&t.cam!=='chase'){
    const k=t.cam,sd=pair?-sign(goal.l)||1:sign(goal.l)||1,r=t.r??7.4,q=R.roadPoint(goal.d,goal.l),aim=new Vector3(q.x,q.y,q.z),pos=new Vector3()
    const x=t.x??(k==='top'?0:k==='front'?r*1.1:k==='far'?-r*.5:r*.42),l=goal.l-sd*(k==='top'?1.2:k==='front'?r*.35:k==='far'?r*1.7:r*.92),H=t.h??(k==='low'?.34:k==='top'?9:k==='far'?2:1.25)
    const across=t.cl??(abs(goal.l)>6?l:max(-9.5,min(9.5,l)));R.roadPoint(goal.d+x,across,0,pos);pos.y=max(terra(goal.d+x,across,pos.x,pos.z)+H,k==='low'?-1e9:pos.y+H*.6)
    const T0=new Vector3(),A0=new Vector3(),side1=pair?(t.off??.35)<0?-1:1:sign(goal.l)||1;let soft=null
    if(k==='track')g.positionCamera=function(st,orbit){
      Object.getPrototypeOf(this).positionCamera.call(this,st,orbit)
      const cam=this.camera,ahead=t.x??5.2,out=t.cl??-1.15,H=t.h??.82
      R.roadPoint(st.d+ahead,st.l+side1*out,H,T0);R.roadPoint(st.d+(t.look??1.2),st.l+side1*(t.at??.75),.5,A0)
      // it drives along the road, not with every twitch of the car
      if(!soft||soft.distanceTo(T0)>12)soft=T0.clone();else{const f=1-Math.exp(-7*max(.0001,this.lastTrack!=null?st.time-this.lastTrack:.016));R.roadPoint(st.d+ahead,0,0,cam.position);const l0=(T0.x-cam.position.x),z0=(T0.z-cam.position.z),l1=soft.l0??l0,z1=soft.z0??z0;soft.l0=l1+(l0-l1)*f;soft.z0=z1+(z0-z1)*f;soft.set(cam.position.x+soft.l0,T0.y,cam.position.z+soft.z0)}
      this.lastTrack=st.time
      if(cam.view?.enabled)cam.clearViewOffset()
      cam.position.copy(soft);cam.up.set(0,1,0);cam.lookAt(A0);cam.fov=t.fov??58;colpo.camera(cam,0)
      cam.updateProjectionMatrix();cam.updateMatrixWorld();this.u.eyePos?.value.copy(cam.position)
    }
    else g.positionCamera=function(st,orbit){
      Object.getPrototypeOf(this).positionCamera.call(this,st,orbit)
      const cam=this.camera,p=this.car.position,w=t.follow??.8
      if(cam.view?.enabled)cam.clearViewOffset()
      cam.position.copy(pos);cam.up.set(0,1,0);T0.copy(aim).lerp(p,w)
      // two cars: both stay in the picture once they are close
      if(o){R.roadPoint(o.d,o.l,0,A0);const m=max(0,1-A0.distanceTo(p)/11);T0.lerp(A0,.5*m*(2-m))}
      if(t.wait){const k=hold.contact==null?0:min(1,(st.time-hold.contact)*4);R.roadPoint(goal.d+t.wait,goal.l,0,A0);T0.lerp(A0,1-k*k*(3-2*k))}
      cam.lookAt(T0.x,T0.y+(t.lift??.5),T0.z)
      cam.fov=t.fov??(k==='far'?34:44);colpo.camera(cam,0)
      cam.updateProjectionMatrix();cam.updateMatrixWorld();this.u.eyePos?.value.copy(cam.position)
    }
  }
  app.dirty=true
  return {start:Math.round(s.d),lead:+lead.toFixed(2),goal}
}
