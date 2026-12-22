import * as T from 'three'
import {quad,preserveTags} from './weather.js'
import {common} from './light.js'
import {heading,roadPoint,random,smooth,tunnelShade,clamp,real} from './route.js'
import {lite} from './leggero.js'

const {sin,cos,min,max,abs}=Math
const count=real?1536:1056, capacity=1040
const hazeVertex=(real?common:'')+/*glsl*/`
  uniform float seconds;
  ${real?'uniform vec3 corsa;':'uniform vec3 keyLight,bounce;uniform float under;'}
  uniform float lens; // lens 1: the replay camera, close to the car; spray between the two would hide it
  attribute vec4 origin,impulse,profile;
  varying vec2 uv0,noiseUV;
  varying vec4 pigment;
  varying float type,lift;
  void main(){
    float t=seconds-origin.w;
    float life=t/max(.01,impulse.w);
    if(life<0.||life>=1.||impulse.w<.01){gl_Position=vec4(3.,3.,3.,1.);return;}
    float size=profile.x;
    type=profile.y;
    float seed=profile.z;
    // 3 and up: the veil of fine water behind a car; the fraction is the
    // light of its tail lamps in it.
    float veil=step(2.5,type),glow=(type-3.)*veil;
    type=mix(type,0.,veil);
    vec3 translation=impulse.xyz*t;
    float drag=1.-life*.34;
    vec3 center=origin.xyz+translation*drag;
    float fade=(1.-life)*(1.-life*.84)*mix(1.,smoothstep(0.,.18,life),veil);
    if(type==2.)center.y-=4.9*t*t;
    if(type==1.)center.y+=t*t*.36;
    vec4 P=viewMatrix*vec4(center,1.);
    float radius=size*(1.+life*(type==1.?4.1:2.62));
    vec2 p=position.xy;
    float a=seed*117.2+(seed-.5)*life*1.73;
    float s=sin(a),c=cos(a);
    noiseUV=mat2(c,s,-s,c)*p*(.079+seed*.062)+vec2(seed,.123*seed);
    uv0=p;
    ${real?`
    // The water hangs in the light of the place: grey in the shade of trees
    // and rock (snow dust stays as bright as snow there), brightest against the sun.
    shadeLite=true;
    float sunny=staticShadow(origin.xyz+vec3(0.,.35,0.)),toSun=max(0.,dot(normalize(center-cameraPosition),sun));
    vec3 light=(bounce*mix(.56+.26*snowCover,.88,sunny)+keyLight*sunny*(.15+.4*toSun*toSun*toSun*toSun)+.02)*mix(1.,.674,under);`
    :'vec3 light=(bounce*.918+.223*keyLight+.033)*mix(1.,.674,under);'}
    ${real?`
    if(type!=1.&&veil<.5){
      // The camera runs along with the car, the water stays behind: while the
      // shutter is open each drop draws a line back down the road.
      bool drop=type==2.;
      vec3 go=impulse.xyz*drag-corsa;
      if(drop)go.y-=9.81*t;
      vec3 A=P.xyz,run=mat3(viewMatrix)*go*(drop?.0045:.013);
      if(run.z>0.)run*=min(1.,max(0.,-A.z-.35)/run.z);
      vec3 B=A+run;
      vec2 along=B.xy/max(.3,-B.z)-A.xy/max(.3,-A.z);
      float len=length(along)*max(.3,-A.z),w=drop?max(size*.34,-A.z*.0008):radius;
      along=len>1.e-4?normalize(along):vec2(0.,1.);
      P.xyz=mix(A,B,p.y*.5+.5);
      P.xy+=(vec2(along.y,-along.x)*p.x+along*p.y)*w;
      float thin=w/(w+.5*len);
      if(drop)pigment=vec4(light*${lite?'.85':'1.5'},profile.w*fade*mix(1.,thin,.3)*min(1.,size*.34/w));
      else{
        // Fine water, two or three soft strands to a card: with a finer grain
        // the cards lay over one another like the teeth of a comb.
        noiseUV=vec2(p.x*(.1+.1*seed),p.y*.07)+vec2(seed*7.3,seed*3.1);
        lift=(center.y-origin.y+.03+dot(viewMatrix[1].xyz,P.xyz-A))/w;
        pigment=vec4(light*vec3(.947,1.,1.077),min(.75,profile.w*1.7*mix(1.,thin,.7))*fade);
        type=.3;
      }
    }else`:''}
    if(type==2.){
      // Bright drops separate from the water sheet and follow a short arc.
      vec3 velocity=impulse.xyz;
      velocity.y-=t*9.81;
      vec2 dir=normalize((mat3(viewMatrix)*velocity).xy+vec2(.0001));
      P.xy+=vec2(dir.y,-dir.x)*p.x*radius*.63+dir*p.y*size*4.4;
      pigment=vec4(light*1.62,profile.w*fade);
    }else{
      vec2 spread=p*radius*vec2(1.13,.887);
      P.xy+=spread;
      // Height over the road, in radii: thin where the card would cut it.
      lift=(center.y-origin.y+.04+viewMatrix[1][0]*spread.x+viewMatrix[1][1]*spread.y)/radius;
      vec3 shade=mix(vec3(.947,1.,1.077),vec3(.846,.861,.867),type);
      pigment=vec4(light*shade+vec3(1.,.045,.02)*glow*exp(-life*3.2),profile.w*fade);
    }
    pigment.a*=smoothstep(.475+2.6*lens,1.311+5.*veil+(6.2-2.*veil)*lens,-P.z)*(1.-smoothstep(54.+60.*veil,88.+90.*veil,-P.z));
    gl_Position=projectionMatrix*P;
  }`
const hazeFragment=/*glsl*/`
  uniform sampler2D fields;
  varying vec2 uv0,noiseUV;
  varying vec4 pigment;
  varying float type,lift;
  void main(){
    float shape=1.-dot(uv0,uv0);
    if(shape<=0.)discard;
    float n=1.;
    if(type!=2.){
      vec4 field=texture2D(fields,noiseUV);
      n=.18+.86*field.r+.83*field.b;
      ${real?'bool mist=abs(type-.3)<.05;if(mist)n=mix(.25,1.55,smoothstep(.28,.72,field.r*.6+field.b*.4));':''}
      shape*=shape*smoothstep(-.02,${real?'mist?.7:.42':'.42'},lift);
    }${real&&lite?'else shape*=shape;':''}
    gl_FragColor=vec4(pigment.rgb,pigment.a*n*shape);
  }`
const tracesVertex=/*glsl*/`
  attribute vec4 startEdge,endEdge,sideways,density;
  uniform float seconds;
  varying vec3 rubber;
  void main(){
    float r=position.x;
    float f=position.y*.5+.5;
    float age=seconds-startEdge.w;
    if(age<0.||age>endEdge.w||endEdge.w<.01){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
    vec3 p=mix(startEdge.xyz,endEdge.xyz,f);
    p.xz+=mix(sideways.xy,sideways.zw,f)*r;
    float a=mix(density.x,density.y,f)*(1.-smoothstep(.12,1.,age/endEdge.w));
    rubber=vec3(r,mix(density.z,density.w,f),a);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`
const tracesFragment=/*glsl*/`
  varying vec3 rubber;
  uniform sampler2D chip;
  void main(){
    float x=rubber.x;
    float s=abs(x);
    float seam=sin(14.86*x);
    float channel=smoothstep(.72,.989,seam)*.319;
    float edge=1.-smoothstep(.71,.99,s);
    float grain=texture2D(chip,rubber.xy*vec2(.117,.149)).b;
    gl_FragColor=vec4(.036,.039,.045,rubber.z*edge*(1.-channel)*(.76+grain*.415));
  }`

// Two dynamic buffers are reused throughout the drive. New entries replace
// old ones circularly. Upload only the part touched during this simulation step.
class Pool {
  constructor(scene,u,label,n,attributes,vert,frag,order){
    this.limit=n
    const g=quad()
    this.g=g
    this.attributes=attributes.map(name=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(4*n),4).setUsage(T.DynamicDrawUsage)
      g.setAttribute(name,a)
      return a
    })
    const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:u,side:T.DoubleSide,...preserveTags})
    mat.forceSinglePass=true
    const m=this.mesh=new T.Mesh(g,mat)
    m.frustumCulled=false
    m.layers.set(7)
    m.renderOrder=order
    m.name=label
    scene.add(m)
    this.clear()
  }
  clear(){
    this.cursor=0;this.saved=0;this.expire=-1
    this.mesh.visible=false
    this.g.instanceCount=0
  }
  allocate(time){
    this.expire=max(this.expire,time)
    return this.cursor++%this.limit
  }
  submit(t){
    this.mesh.visible=this.expire>t
    if(this.saved===this.cursor)return
    const start=this.saved%this.limit
    const n=min(this.cursor-this.saved,this.limit)
    const head=min(n,this.limit-start)
    this.g.instanceCount=min(this.limit,this.cursor)
    for(const a of this.attributes){
      a.clearUpdateRanges()
      a.addUpdateRange(start*4,head*4)
      if(head<n)a.addUpdateRange(0,(n-head)*4)
      a.needsUpdate=true
    }
    this.saved=this.cursor
  }
}
function footprint(){
  return {p:new T.Vector3(),across:0,depth:0,water:0,strength:0,d:0,valid:false}
}
export class ContactTrails{
  constructor(scene,u){
    u.wakeOn??={value:0} // 1 while pennacchio.js draws the water behind the cars
    this.u={...u,seconds:{value:0},lens:{value:0},corsa:{value:new T.Vector3()}}
    // Deposit rubber before reflected fire, airborne dirt and sparks.
    // These are transparent passes. A late decal otherwise cuts through
    // a nearer plume because the plume never writes the depth buffer.
    this.tracks=new Pool(scene,this.u,'Contact patches',capacity,['startEdge','endEdge','sideways','density'],tracesVertex,tracesFragment,78)
    this.spray=new Pool(scene,this.u,'Tyre mist',count,['origin','impulse','profile'],hazeVertex,hazeFragment,186)
    this.prints=Array.from({length:4},footprint)
    this.rnd=random(75422)
    this.previousTime=-1
    this.p=new T.Vector3()
    this.wakes=new WeakMap()
    this.sample=null
  }
  reset(){
    this.wakes=new WeakMap() // the rear wheels of each car in traffic
    for(const a of this.prints)a.valid=false
    this.tracks.clear()
    this.spray.clear()
    this.previousTime=-1
  }
  puff(time,p,vx,vy,vz,size,lifetime,alpha,type){
    const i=this.spray.allocate(time+lifetime)
    const [a,b,c]=this.spray.attributes
    a.setXYZW(i,p.x,p.y+.046,p.z,time)
    b.setXYZW(i,vx,vy,vz,lifetime)
    c.setXYZW(i,size,type,this.rnd(),alpha)
  }
  mark(t,old,p,dx,dz,weight,d,life){
    const [a,b,c,g]=this.tracks.attributes,i=this.tracks.allocate(t+life)
    a.setXYZW(i,old.p.x,old.p.y,old.p.z,t)
    b.setXYZW(i,p.x,p.y,p.z,life)
    c.setXYZW(i,old.across,old.depth,dx,dz)
    g.setXYZW(i,old.strength,weight,old.d,d)
  }
  wheel(s,data,time,dt,f,sign,rear,player,traffic){
    const vel=player?s.vel:s.speed
    const speed=abs(vel)
    const side=player?1:s.sign
    const x=(data.offset+.034)*sign,z=rear?data.rear:data.front
    const a=cos(s.yaw),b=sin(s.yaw)
    const d=s.d-side*(z*a+x*b)
    const l=s.l+side*(x*a-z*b)
    const p=roadPoint(d,l,.015-.00117*l*l,this.p)
    const h=heading(d)+s.yaw
    const c=cos(h)*side,v=sin(h)*side
    const wet=(traffic?this.u.damp.value:s.wetness)*(1-.64*tunnelShade(d))
    const puddle=wet*(this.sample?.(l,d)??.28)
    const slip=player?max(s.hand*(rear?1:0),smooth(.084,.278,abs(rear?s.rearSlip:s.frontSlip)),s.scrape*.56):min(1,abs(s.sideVel)*.4+(s.locked||0)) // a rival's locked wheel (pilota.js)
    const rolling=smooth(2,15,speed)
    const lock=slip*rolling
    // Snow: tyres cut dark wet ruts through the slush between the ploughed
    // wheel tracks and throw up a fine white kick of snow behind them.
    const snow=(this.u.snowCover?.value??0)*(1-tunnelShade(d))
    const slush=snow>0?snow*(1-Math.exp(-(((abs(abs(l)-1.97)-.82)/.33)**2))):0
    const spray=rolling*((.173*wet+.637*puddle+.153*this.u.rain.value)*(1-this.u.wakeOn.value)+.3*snow+.55*slush)*(real?smooth(5,30,speed):smooth(1,31,speed))
    const smoke=lock*(1-.84*wet)*(1-.8*snow)
    // Held in a slide the rear tyres burn: the cloud is thicker, bigger, and
    // hangs over the road a while (chassis.js, drifting).
    const burn=real&&player&&rear?(s.drift||0)*smoke*smooth(5,13,speed):0
    if(f){
      const amount=min(.89,(.087+.176*puddle)*wet*rolling+lock*(.76-wet*.314)+.62*slush*smooth(.5,4,speed))
      const steering=rear?0:s.steer
      const w=rear?.15:.128
      const dx=cos(h+steering)*w,dz=sin(h+steering)*w
      const reach=f.p.distanceToSquared(p)
      // Keep the start of a print until the hub has travelled far enough
      // for a continuous ribbon. High-refresh displays and slow motion
      // advance by much less than a tread block per exposure.
      if(!f.valid||reach>=(player?.046:2.2)||amount<=.02&&f.strength>.02){
        if(f.valid&&reach<36&&reach>.00018&&(amount>.02||f.strength>.02)){
          this.mark(time,f,p,dx,dz,amount,d,lock>.103?28:slush>.1?14:2.931)
        }
        f.across=dx;f.depth=dz;f.strength=amount;f.d=d
        f.valid=true;f.p.copy(p)
      }
    }
    if(dt<=0||spray<.012&&smoke<.053)return
    const rnd=this.rnd
    // Out of a puddle comes a flat fan of drops and torn veils, little mist.
    const splash=real?smooth(.25,.75,puddle)*(1-snow):0
    const emissions=((player?1:traffic)*(rear?1:.595)*dt*((real?min(200,320*spray+30*smooth(0,.03,spray)):45+95*spray)+57*smoke+30*burn)+rnd())|0
    const back=vel>0?1:-1
    for(let i=0;i<emissions;i++){
      const lateral=sign*(.39+rnd()*(2.38+2.6*splash)+spray*1.36)*(real?.8:1)+s.sideVel*.16
      const drift=back*(.911+speed*.059+rnd()*2.46)
      const vx=c*lateral-v*drift,vz=c*drift+v*lateral
      const delay=rnd()*dt
      const jitter=vel*delay
      const ox=p.x,oz=p.z
      p.x+=sign*c*.086-v*jitter;p.z+=sign*v*.086+c*jitter
      if(splash){const q=(rnd()-.35)*.5*splash;p.x-=v*q;p.z+=c*q}
      if(spray>.011){
        const scale=real?.1+.16*spray+.12*rnd():.124+spray*.163+rnd()*.113
        const rise=.483+rnd()*(1.34-.5*splash)+.87*spray
        if(real)this.puff(time-delay,p,vx,rise,vz,scale,.34+.42*rnd(),min(.12,.02+spray*.2)*(1-0.55*splash)*(player?1:.8),0)
        else this.puff(time-delay,p,vx,rise,vz,scale,.324+.32*rnd(),(.093+spray*.187)*(player?1:1.55),0)
        // The tyre throws far more drops than puffs.
        // (The light game has no water of its own behind the cars, pennacchio.js: there the veil does it, with single fine drops in it. Each goes its own way, is no
        // brighter than the sky makes it and gone after a car's length. Thrown by the handful from one place they lay side by side like strokes of chalk.)
        if(real&&lite)for(let k=player?1+2.5*splash|0:0;k>0;k--){
          if(rnd()>.17+spray*.847)continue
          const late=rnd()*dt,j=vel*late,off=.04+.18*rnd(),out=sign*(.3+rnd()*(2.6+2.4*splash)),run=back*(.6+speed*(.03+.12*rnd())+rnd()*2.4)
          p.x=ox+sign*c*off-v*j;p.z=oz+sign*v*off+c*j
          this.puff(time-late,p,c*out-v*run,.7+rnd()*(2.2+1.3*splash),c*run+v*out,.004+.006*rnd(),.05+.11*rnd(),min(.3,.1+.25*spray),2)
        }else for(let k=player?real?4+9*splash|0:1:0;k>0;k--)if(rnd()<.17+spray*.847){
          const f=1.3+splash*rnd()*.8
          this.puff(time-delay,p,vx*f,1.23+rnd()*(2.67+1.5*splash),vz*f,.006+rnd()*(.007+.011*splash),.23+rnd()*(.276+.2*splash),min(.68,.21+spray)*(real?.55+.5*splash:1),2)
        }
      }
      if(smoke>.053){
        this.puff(time-delay,p,vx*.43,(.47+rnd()*.973)*(1-.35*burn),vz*.428,(.154+rnd()*.176)*(1+1.1*burn),(.791+.68*rnd())*(1+1.1*burn),.35*smoke*(1-.25*burn),1)
      }
      p.x=ox;p.z=oz
    }
  }
  // The air behind a car at speed is full of fine water: a veil it drags
  // along, that hangs over the lane and drifts off with the wind.
  plume(s,data,time,dt,near){
    const speed=abs(s.speed),snow=this.u.snowCover?.value??0
    if(this.u.wakeOn.value&&snow<.05)return
    const much=(this.u.damp.value*(1-snow)*(.22+.78*this.u.rain.value)+.62*snow)*(1-tunnelShade(s.d))*smooth(8,26,speed)*near
    if(much<.04)return
    const rnd=this.rnd,side=s.sign,a=cos(s.yaw),b=sin(s.yaw),h=heading(s.d)+s.yaw,c=cos(h)*side,v=sin(h)*side
    const w=this.u.windGust?.value,blow=w?w.z*.5:0,glow=min(.9,.1*this.u.lampsOn.value+.5*(s.brake||0))
    for(let n=(dt*22+rnd())|0;n>0;n--){
      const x=(rnd()-.5)*1.5,z=data.rear+.7+rnd()*.9,go=speed*(.16+.2*rnd())
      const p=roadPoint(s.d-side*(z*a+x*b),s.l+side*(x*a-z*b),.22+.4*rnd(),this.p)
      this.puff(time-rnd()*dt,p,v*go+(w?w.x*blow:0),.22+.4*rnd(),-c*go+(w?w.y*blow:0),.5+.4*rnd(),1.1+.9*rnd(),.17*much,3+glow)
    }
  }
  update(s,car,cars){
    const t=s.time
    if(t<this.previousTime||t-this.previousTime>1.3||this.id!==s.carId||abs(s.d-this.lastD)>39)this.reset()
    const dt=this.previousTime<0?0:clamp(t-this.previousTime,0,.117)
    this.u.seconds.value=t
    this.u.lens.value=s.film?1:0
    const way=heading(s.d)+(s.yaw||0)
    this.u.corsa.value.set(sin(way),0,-cos(way)).multiplyScalar(s.vel||0)
    this.previousTime=t
    this.lastD=s.d
    this.id=s.carId
    const driving=abs(s.vel)>1.11||abs(s.sideVel)>1
    if(!driving)for(const f of this.prints)f.valid=false
    if(dt>0){
      if(driving){
        for(let i=0;i<4;i++)this.wheel(s,car.data,t,dt,this.prints[i],(i&1)?1:-1,i<2,true,0)
      }
      for(const [a,mesh] of cars){
        if(abs(a.speed)<3||abs(a.d-s.d)>85)continue
        const n=.847-.436*smooth(22,76,abs(a.d-s.d))
        let w=real&&this.wakes.get(a)
        if(real&&!w)this.wakes.set(a,w=[footprint(),footprint()])
        for(const sign of [-1,1])this.wheel(a,mesh.data,t,dt,w?w[sign>0?1:0]:null,sign,true,false,n)
      }
      if(real)for(const [a,mesh] of cars){
        const off=abs(a.d-s.d)
        if(off<150&&abs(a.speed)>6)this.plume(a,mesh.data,t,dt,(1-.5*smooth(60,150,off))*(s.film?.5:1))
      }
    }
    this.tracks.submit(t)
    this.spray.submit(t)
  }
}
