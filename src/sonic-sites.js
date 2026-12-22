// Distances, stream beds, lift timing and bridge portals are shared with
// their meshes. All spatial queries happen once per game frame. The audio
// processor only gets a small set of gains, a pan and a frequency ratio.
import {altitude,clamp,creekExtent,creekHead,creekWidth,heading,noise,roadPoint,sidePoint,smooth,real,LENGTH,landCover,conifer} from './route.js'
import {vento} from './vento.js'
import {FALL,IMPACT} from './falls-site.js'
import {streamStone} from './creek.js'
import {sampleCarrier} from './funivia.js'

const {abs,cos,sin,hypot,min,max,floor}=Math
const stays=real?[]:[768,874,978,20662,20788,20914,23642,23742]

// Real roads: the surveyed water beside the road, once per 4 m station.
// For each station the nearest stream or river (edge distance, width,
// side), lake shore and waterfall (3D distance, drop). sample() reads two
// stations, so the per-frame cost is a lookup.
const STEP=4
const waterTable=real&&(()=>{
  const n=Math.ceil(LENGTH/STEP)+2,cell=40,grid=new Map()
  const put=(x,z,v)=>{const k=Math.floor(x/cell)*65536+Math.floor(z/cell);let l=grid.get(k);if(!l)grid.set(k,l=[]);l.push(v)}
  for(const r of real.rivers||[])for(const [x,y,z] of r.pts)put(x,z,{x,z,y,w:r.width||3,river:r.kind==='river'})
  for(const lake of real.lakes||[])for(const ring of lake.rings)for(const [x,z] of ring.pts)put(x,z,{x,z,lake:true})
  const t={river:new Float32Array(n),width:new Float32Array(n),rSide:new Float32Array(n),rDrop:new Float32Array(n),
    lake:new Float32Array(n),lSide:new Float32Array(n),fall:new Float32Array(n),fSide:new Float32Array(n)}
  const p=roadPoint(0)
  for(let i=0;i<n;i++){
    const d=i*STEP;roadPoint(d,0,0,p)
    const a=heading(d),rx=Math.cos(a),rz=Math.sin(a)
    let br=1e9,bw=3,bs=0,bl=1e9,ls=0,by=0
    const cx=Math.floor(p.x/cell),cz=Math.floor(p.z/cell)
    for(let u=-4;u<=4;u++)for(let v=-4;v<=4;v++){
      const list=grid.get((cx+u)*65536+cz+v);if(!list)continue
      for(const q of list){
        const dx=q.x-p.x,dz=q.z-p.z,r=Math.hypot(dx,dz)
        if(q.lake){if(r<bl){bl=r;ls=Math.sign(dx*rx+dz*rz)}}
        else{const e=Math.max(0,r-q.w*.5);if(e<br){br=e;bw=q.w;bs=Math.sign(dx*rx+dz*rz);by=p.y-q.y}}
      }
    }
    // Open water mapped in the land cover (Lake George, the Hudson).
    for(const l of [18,30,45,65,90,120,160,210,260]){
      if(l>=bl)break
      for(const side of [-1,1]){const q=sidePoint(d,side*l);if((landCover(q.x,q.z)&15)===4){bl=l;ls=side;break}}
    }
    let bf=1e9,fs=0
    for(const f of real.falls||[]){
      const dx=f.x-p.x,dz=f.z-p.z,r=Math.hypot(dx,dz,(f.top+f.bottom)*.5-p.y)
      // Louder for a taller drop: count it as nearer.
      const e=r/clamp((f.top-f.bottom)/12,.6,2.2)
      if(e<bf){bf=e;fs=Math.sign(dx*rx+dz*rz)}
    }
    Object.assign(t,{});t.river[i]=br;t.width[i]=bw;t.rSide[i]=bs;t.rDrop[i]=by;t.lake[i]=bl;t.lSide[i]=ls;t.fall[i]=bf;t.fSide[i]=fs
  }
  return t
})()
const look=(arr,d)=>{const f=clamp(d/STEP,0,arr.length-1.001),i=Math.floor(f),u=f-i;return arr[i]+(arr[i+1]-arr[i])*u}

// Convert a rope support's horizontal coordinate to the exact distance
// along the hanging rope. Each grip crosses both banks once per circuit.
function schedule(run){
  const events=[],path=run.path,period=run.cycle/run.cabins
  for(let i=1;i<run.supports.length-1;i++){
    const pole=run.supports[i]
    // See the two wheel trains on each headstock in art/funivia.py.
    const count=i===1?12:6
    let j=0
    for(let k=0;k<count;k++){
      const t=pole.t+pole.r*(2*k/(count-1)-1)
      while(path[j+5]<t)j+=4
      const f=(t-path[j+1])/(path[j+5]-path[j+1])
      const h=path[j+2]+(path[j+6]-path[j+2])*f
      const arc=path[j]+(path[j+4]-path[j])*f
      for(const side of [1,-1]){
        const position=side>0?arc:run.length-arc
        const enter=side>0?0:run.line+run.turn
        const tick=enter+run.ramp+(position-run.runout)/run.speed-run.phase
        const at=tick-period*floor(tick/period)
        const load=k===0||k===count-1?1.17:k%2?.91:1.04
        events.push({t,h,at,q:side*run.radius,load})
      }
    }
  }
  return {period,events}
}

export class Roadside{
  constructor(){
    this.stones=new Array(16)
    this.cabin={}
    this.eye=roadPoint(0)
    this.lift=null
    this.active=false
  }
  setLift(run){
    this.lift=run?{
      ...schedule(run),run,base:roadPoint(run.origin),c:cos(run.yaw),s:sin(run.yaw)
    }:null
  }
  sample(s,p,state,camera){
    const d=s.d,t=s.time||0
    const near=this.near=(1-state.tunnel)*smooth(62,6,state.speed)
    p.fill(0,41,50)
    p[44]=1
    this.active=false
    if(near<.0004)return
    const yaw=(s.camYaw??0)*(camera>=2?.87:.42)
    this.right=cos(yaw)
    this.turn=sin(yaw)
    this.v=s.vel*cos(s.yaw||0)-(s.sideVel||0)*sin(s.yaw||0)
    this.lat=s.lat||0
    const height=altitude(d)
    const forest=state.forest,bridge=state.bridge
    // Real roads: the air one hears is the air that moves the crowns (vento.js).
    const gust=real?2*vento.gust-1:noise(t*.293+d*.0187,332)
    if(forest)p[18]*=1+.22*gust*forest
    // Exposure: the fictional road's passes; on real roads open alpine
    // height above sea level (Whiteface above ~700 m).
    const pass=real?smooth(650,1250,height+real.datum):smooth(136,328,height)
    p[45]=near*(.82+.19*gust+.087*(s.rain||0))*(.614*pass*(1-.64*forest)+bridge*(.572+.379*pass))
    if(real){
      // The deep rush of a wood comes with the gust, strongest in needles; dry
      // leaves hiss from the first breath of air, wet they are heavy and dumb,
      // and in the snow they are down but for some oak and beech.
      const air=vento.speed,needles=max(0,conifer(vento.x,vento.z)),rush=smooth(1.8,15,air)
      p[45]=near*rush*(.3+.62*needles*forest+.55*pass*(1-.5*forest)+.34*bridge)
      p[115]=max(.0002,near*forest*(1-needles)*(1-.75*(s.rain||0))*(s.snow?.14:1)*smooth(1.1,11,air)*(.7+.6*vento.gust))
    }else p[115]=0

    // Sound from the shore spreads along the downhill edge. Woods and
    // buildings mask the distant wash until a gap opens up at a bridge.
    if(waterTable){this.realWater(s,p,near,forest,state);return}
    const coast=smooth(20900,23650,d)
    const lake=smooth(3700,3520,d)+smooth(7352,7480,d)*smooth(12480,12320,d)
    if(lake||coast){
      const water=max(coast,.62*smooth(95,21,height)*lake)
      const cover=1-.914*forest-.71*state.village
      const angle=.873*water*cover*smooth(.1,.284,cover)
      const point=smooth(23770,23970,d)
      p[46]=near*(angle+.18*point+.154*bridge*water)
      p[43]=-(.48+.165*point)*this.right
    }
    if(bridge){
      for(const tower of stays){
        const z=tower-d
        if(abs(z)>48)continue
        p[49]=near*bridge*smooth(48,6,abs(z))
        p[44]=1+this.v*z/(343*hypot(17,z))
        break
      }
    }
    const river=creekExtent(d)
    if(river)this.stream(s,p,river*near)
    if(this.lift&&abs(d-this.lift.run.origin)<134)this.cable(s,p)
  }
  // Real roads: the surveyed creeks, rivers, waterfalls and lake shores.
  realWater(s,p,near,forest,state){
    const t=waterTable,d=s.d
    const river=look(t.river,d),width=look(t.width,d),drop=Math.max(0,look(t.rDrop,d))
    const fall=look(t.fall,d),lake=look(t.lake,d)
    // A creek is heard within ~45 m of its edge (a river ~90 m); the road
    // high above it hears less. Falls carry ~220 m.
    const reach=width>8?90:45
    const creek=smooth(reach,3,river)*clamp(.45+width/22,.45,1.15)*smooth(60,8,drop)
    const veil=smooth(220,15,fall)
    const cover=1-.914*forest-.71*state.village
    const shore=smooth(280,18,lake)**1.5*clamp(cover,.25,1)
    if(creek>.002||veil>.002){
      const loud=creek+1.7*veil
      p[41]=near*clamp(loud,0,1.6)
      p[42]=clamp(.3+.25*(width>8)+.6*veil,0,1)
      p[43]=clamp((creek*look(t.rSide,d)+1.7*veil*look(t.fSide,d))/Math.max(.001,loud)*.6*this.right,-.7,.7)
    }
    if(shore>.002){
      p[46]=near*.8*shore
      if(!(creek>.002||veil>.002))p[43]=clamp(.55*look(t.lSide,d)*this.right,-.6,.6)
    }
  }
  stream(s,p,weight){
    const d=s.d,center=floor(d*.5)
    const width=creekWidth(d)-5.73,dx=5.73+width*.47-s.l
    const dy=altitude(d)+1.4-creekHead(d)
    const flow=clamp((creekHead(d+.571)-creekHead(d-.571))*5.04,0,1)
    // Select the strongest local whitewater from the same exposed stones
    // used for the foam. Cache one new stone per two metres of travel.
    let spray=0,radial=0,pan=0
    for(let i=center-4;i<=center+4;i++){
      let q=this.stones[i&15]
      if(q?.index!==i){
        q=this.stones[i&15]=streamStone(i)
        q.index=i
      }
      const x=q.l-s.l,z=q.d-d
      const r=hypot(x,z,dy)
      const a=smooth(9,3,abs(z))*q.r*(.38+q.height)*28/(9+r*r)
      spray+=a
      pan+=a*(x*this.right-z*this.turn)/r
      radial+=a*(this.v*z+this.lat*x)/r
    }
    const x=IMPACT-s.l,z=FALL-d
    const r=hypot(x,z,2.718)
    const veil=smooth(63,12,r)/(1+(r/19)**2)
    if(veil>0){
      const loud=veil*4.867
      spray+=loud
      pan+=loud*(x*this.right-z*this.turn)/r
      radial+=loud*(this.v*z+this.lat*x)/r
    }
    const reach=clamp(7.5/hypot(dx,dy),.51,1.58)
    const foam=clamp(.615*flow+.32*spray,0,1)
    p[41]=weight*reach*(.498+.307*foam+.035*width+.793*veil)
    p[42]=foam
    p[43]=clamp(.331*this.right+.329*pan/max(.001,spray),-.7,.7)
    p[44]=1+radial/(343*max(.001,spray))
  }
  // Coordinates use the lift's own q (across), t (uphill) and h axes.
  point(q,t,h,speedT=0,speedH=0){
    const u=q-this.q,v=t-this.t,y=h-this.h
    const x=u*this.c-v*this.s,z=u*this.s+v*this.c
    const r=this.distance=max(.01,hypot(u,v,y))
    this.pan=clamp((x*this.right-z*this.turn)/r,-.87,.87)
    this.pitch=clamp((343*r+this.v*z+this.lat*x)/(343*r+speedT*v+speedH*y),.76,1.24)
    return smooth(102,48,r)/(1+(r/24)**2)
  }
  cable(s,p){
    this.active=true
    const {base,c,s:sn,run}=this.lift
    const eye=roadPoint(s.d,s.l,1.47,this.eye).sub(base)
    this.q=eye.x*c-eye.z*sn
    this.t=-eye.x*sn-eye.z*c
    this.h=eye.y
    const angle=heading(s.d)+run.yaw
    this.c=cos(angle);this.s=sin(angle)
    let weight=0,pan=0,pitch=0,passing=0
    for(let i=1;i<run.supports.length-1;i++){
      const pole=run.supports[i]
      const a=this.point(0,pole.t,pole.h)
      weight+=a;pan+=this.pan*a;pitch+=this.pitch*a
    }
    // A cabin passing overhead contributes a shorter, moving source. Use
    // the actual carrier trajectory, including slope, for its radial speed.
    for(let i=0;i<run.cabins;i++){
      const car=sampleCarrier(run,s.time,i,this.cabin)
      if(abs(car.t-this.t)>72)continue
      const vt=car.speed*cos(car.grip)*(car.q<0?-1:1)
      const gain=this.point(car.q,car.t,car.h-2.2,vt,car.speed*sin(car.grip))
      const a=2.89*gain**4*smooth(72,29,abs(car.t-this.t))
      weight+=a;pan+=this.pan*a;pitch+=this.pitch*a;passing+=a
    }
    if(weight>.0001){
      p[43]=pan/weight
      p[44]=pitch/weight
      p[47]=min(1.35,weight*.675)*this.near
      p[48]=min(1.39,passing)*this.near
    }
  }
  rollers(prev,time,cues){
    if(!this.active||prev==null||time<=prev||time-prev>.2)return
    const {period,events}=this.lift
    for(const e of events){
      const strike=e.at+period*floor((time-e.at)/period)
      if(strike<=prev)continue
      const power=this.point(e.q,e.t,e.h)*this.near
      if(power<.013)continue
      // Most contacts are tens of metres away. Offset propagation delay
      // by the fraction of a video frame since the wheel actually passed.
      const when=max(0,this.distance/343-(time-strike))
      cues.roller(power*e.load,when,this.pan,this.pitch)
    }
  }
}
