import * as T from 'three'
import {quad,preserveTags} from './weather.js'
import {common} from './light.js'
import {heading,roadPoint,random,smooth,tunnelShade,clamp,real} from './route.js'
import {lite,lavish} from './leggero.js'
import {scie} from './velo.js'
import {lampade} from './scroscio.js'
import {stilleVertex,stilleFragment,presta} from './stille.js'
import {setup} from './chassis.js'
import {lineup} from './motor.js'

const {sin,cos,min,max,abs,exp}=Math
const count=real?1536:1056, capacity=1040
const hazeVertex=(real?common+'uniform vec4 cars[6],lampOutput[7];uniform vec3 axes[6];uniform vec4 windGust;uniform float lampsOn,brakePower;'+lampade:'')+/*glsl*/`
  uniform float seconds;
  ${real?'uniform vec3 corsa,cassa;varying vec3 carro;':'uniform vec3 keyLight,bounce;uniform float under;'}
  uniform float lens; // lens 1: the replay camera, close to the car; spray between the two would hide it
  attribute vec4 origin,impulse,profile;
  varying vec2 uv0,noiseUV;
  varying vec4 pigment;
  varying float type,lift;
  void main(){
    ${real?`if(profile.y>7.5){ // not from a tire: a wet lip of the rock drips (stille.js)${stilleVertex}
    }`:''}
    float t=seconds-origin.w;
    float life=t/max(.01,impulse.w);
    if(life<0.||life>=1.||impulse.w<.01){gl_Position=vec4(3.,3.,3.,1.);return;}
    float size=profile.x;
    type=profile.y;
    float seed=profile.z;
    // 3 and up: the veil of fine water behind a car${real?'':'; the fraction is the light of its tail lamps in it'}.
    float veil=step(2.5,type)${real?'':',glow=(type-3.)*veil'};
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
      if(drop)pigment=vec4(light*${lite?'mix(.85,1.4,snowCover)':'1.5'},profile.w*fade*mix(1.,thin,.3)*min(1.,size*.34/w));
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
      pigment=vec4(light*shade${real?'':'+vec3(1.,.045,.02)*glow*exp(-life*3.2)'},profile.w*fade);
    }
    pigment.a*=smoothstep(.475+2.6*lens,1.311+5.*veil+(6.2-2.*veil)*lens,-P.z)*(1.-smoothstep(54.+60.*veil,88.+90.*veil,-P.z));
    ${real?`
    vec3 world=cameraPosition+P.xyz*mat3(viewMatrix),da=world-playerPos;
    carro=vec3(dot(da.xz,vec2(-playerDir.z,playerDir.x)),dot(da.xz,playerDir.xz)-cassa.z,world.y-origin.y+.05);
    // The lamps in it: red behind every car, white before it, and by far the most where the spray hangs between the lamp and the eye.
    if(pigment.a>.002&&lampsOn+brakePower+cars[0].w>.01){
      vec3 toEye=normalize(cameraPosition-world),lit=vec3(0.);
      for(int i=0;i<7;i++){
        vec4 body=i==0?vec4(playerPos,brakePower):cars[max(i-1,0)];
        vec3 q=world-body.xyz,ahead=i==0?playerDir:axes[max(i-1,0)];
        if(dot(q,q)>1600.)continue;
        float through=max(0.,dot(normalize(q),toEye));through*=through;
        lit+=vec3(1.,.93,.8)*(beam(q,ahead,toEye)*(lampOutput[i].x+lampOutput[i].y)*lampsOn*(i==0?.2:.32))+vec3(1.,.05,.02)*(ember(q,ahead)*(lampOutput[i].z+lampOutput[i].w)*(.16*lampsOn+.6*body.w)*(.4+.9*through*through));
      }
      pigment.rgb+=min(vec3(2.5),lit*min(1.3,.21/(.05+dot(bounce,vec3(.3,.59,.11)))));
    }`:''}
    gl_Position=projectionMatrix*P;
  }`
const hazeFragment=/*glsl*/`
  uniform sampler2D fields;
  varying vec2 uv0,noiseUV;
  varying vec4 pigment;
  varying float type,lift;
  ${real?'varying vec3 carro;uniform vec3 cassa;uniform vec4 ruote;uniform float rain;':''}
  void main(){
    ${real?`if(type>7.5){${stilleFragment}
    }`:''}
    float shape=1.-dot(uv0,uv0);
    if(shape<=0.)discard;
    float n=1.;
    if(type<1.5){ // (never !=2.: what is handed on to the pixels is not exactly 2 everywhere, and a crumb of snow had holes)
      vec4 field=texture2D(fields,noiseUV);
      n=.18+.86*field.r+.83*field.b;
      ${real?'bool mist=abs(type-.3)<.05;if(mist)n=mix(.25,1.55,smoothstep(.28,.72,field.r*.6+field.b*.4));':''}
      shape*=shape*smoothstep(-.02,${real?'mist?.7:.42':'.42'},lift);
      ${real?`// A card is flat. Where it ran into the side of the car or into a wheel the depth test cut it off along a straight line, and on the door lay a pane of glass. So it
      // thins out before it gets there; under the sill it goes on.
      float giro=length(vec2(min(abs(carro.y-ruote.y),abs(carro.y-ruote.z)),carro.z-ruote.w))-ruote.w;
      shape*=mix(smoothstep(-.04,.15,max(giro,abs(abs(carro.x)-ruote.x)-.13)),smoothstep(0.,.3,length(max(abs(carro.xy)-cassa.xy,0.))),smoothstep(.02,.2,carro.z));`:''}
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
    // (it darkens what it lies on. As a dark gray of its own, that took no light, it was paler than a road in deep shade)
    gl_FragColor=vec4(0.,0.,0.,rubber.z*edge*(1.-channel)*(.76+grain*.415));
  }`

// Two dynamic buffers are reused throughout the drive. New entries replace
// old ones circularly. Upload only the part touched during this simulation step.
class Pool {
  constructor(scene,u,label,n,attributes,vert,frag,order,stoff=null){
    this.limit=n
    const g=quad()
    this.g=g
    this.attributes=attributes.map(name=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(4*n),4).setUsage(T.DynamicDrawUsage)
      g.setAttribute(name,a)
      return a
    })
    const mat=stoff||new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:u,side:T.DoubleSide,...preserveTags})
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
    if(this.saved===this.cursor&&!this.whole)return
    const start=this.saved%this.limit
    const n=min(this.cursor-this.saved,this.limit)
    const head=min(n,this.limit-start)
    this.g.instanceCount=min(this.limit,this.cursor)
    for(const a of this.attributes){
      a.clearUpdateRanges()
      if(!this.whole){ // (whole: an older place has changed too, finire())
        a.addUpdateRange(start*4,head*4)
        if(head<n)a.addUpdateRange(0,(n-head)*4)
      }
      a.needsUpdate=true
    }
    this.whole=false;this.saved=this.cursor
  }
}
function footprint(){
  return {p:new T.Vector3(),across:0,depth:0,water:0,strength:0,d:0,valid:false}
}
export class ContactTrails{
  constructor(scene,u){
    u.wakeOn??={value:0} // 1 while pennacchio.js draws the water behind the cars
    u.windGust??={value:new T.Vector4(.887,.462,3.2,0)}
    this.u={...u,seconds:{value:0},lens:{value:0},corsa:{value:new T.Vector3()},cassa:{value:new T.Vector3(.95,2.4,0)},ruote:{value:new T.Vector4(.8,1.3,-1.3,.33)}}
    // Deposit rubber before reflected fire, airborne dirt and sparks.
    // These are transparent passes. A late decal otherwise cuts through
    // a nearer plume because the plume never writes the depth buffer.
    this.tracks=new Pool(scene,this.u,'Contact patches',capacity,['startEdge','endEdge','sideways','density'],tracesVertex,tracesFragment,78)
    this.spray=new Pool(scene,this.u,'Tyre mist',count,['origin','impulse','profile'],hazeVertex,hazeFragment,186)
    presta(this.spray.mesh.material)
    // The wave before the plow's blade, onda(): a ring of its own, for thousands of grains that live a third of a second would push the tires' spray out of theirs. The same
    // material, so no program more.
    if(real)this.neve=new Pool(scene,this.u,'Blade snow',2048,['origin','impulse','profile'],hazeVertex,hazeFragment,186,this.spray.mesh.material)
    this.capi=[new T.Vector3(),new T.Vector3()]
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
    this.spray.clear();this.neve?.clear()
    this.previousTime=-1
  }
  // The car stands somewhere else now (drive.js recover): its prints end where they are, and what lies on the road stays there.
  stacca(s){
    for(const f of [...this.prints,...this.solchi??[]])this.finire(f)
    this.previousTime=s.time;this.lastD=s.d
  }
  // A print runs out over its last half turn of the wheel, as it comes in over the first one (wheel()): where a car took off or stood still after a blow it ended in a
  // straight edge across the snow.
  finire(f){
    const T=this.tracks,g=T.attributes[3].array,Q=f.coda
    if(f.valid&&Q){
      let way=0
      for(let k=Q.length-1;k>=0&&way<1.1;k--){
        const [i,serial,len]=Q[k];if(T.cursor-serial>=T.limit)break
        g[4*i+1]*=smooth(0,1.1,way);way+=len;g[4*i]*=smooth(0,1.1,way);T.whole=true
      }
    }
    if(Q)Q.length=0
    f.valid=false
  }
  puff(time,p,vx,vy,vz,size,lifetime,alpha,type,ring=this.spray){
    const i=ring.allocate(time+lifetime)
    const [a,b,c]=ring.attributes
    a.setXYZW(i,p.x,p.y+.046,p.z,time)
    b.setXYZW(i,vx,vy,vz,lifetime)
    c.setXYZW(i,size,type,this.rnd(),alpha)
  }
  mark(t,old,p,dx,dz,weight,d,life){
    const [a,b,c,g]=this.tracks.attributes,i=this.tracks.allocate(t+life),Q=old.coda??=[]
    Q.push([i,this.tracks.cursor,Math.sqrt(old.p.distanceToSquared(p))]);if(Q.length>12)Q.shift()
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
      const amount=min(.89,(.07+.14*puddle)*wet*rolling+lock*.66*(1-smooth(.1,.55,wet))+.62*slush*smooth(.5,4,speed))
      const steering=rear?0:s.steer
      const w=rear?.15:.128
      const dx=cos(h+steering)*w,dz=sin(h+steering)*w
      const reach=f.p.distanceToSquared(p)
      // Keep the start of a print until the hub has travelled far enough
      // for a continuous ribbon. High-refresh displays and slow motion
      // advance by much less than a tread block per exposure.
      if(!f.valid||reach>=(player?.046:2.2)||amount<=.02&&f.strength>.02){
        f.corsa=f.valid&&reach<36?(f.corsa||0)+Math.sqrt(reach):0
        const weight=amount*smooth(-.03,1.1,f.corsa)
        if(f.valid&&reach<36&&reach>.00018&&(weight>.008||f.strength>.008)){
          this.mark(time,f,p,dx,dz,weight,d,lock*(1-wet)>.103?28:slush>.1?14:2.931)
        }
        f.across=dx;f.depth=dz;f.strength=weight;f.d=d
        f.valid=true;f.p.copy(p)
      }
    }
    if(f)f.getto=spray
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
        // (Phones and weaker Macs have no water of their own behind the cars, pennacchio.js: there the veil does it, with single fine drops in it. Each goes its own way, is no
        // brighter than the sky makes it and gone after a car's length. Thrown by the handful from one place they lay side by side like strokes of chalk.)
        if(real&&lite&&!lavish)for(let k=player?1+2.5*splash|0:0;k>0;k--){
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
    const w=this.u.windGust?.value,blow=w?w.z*.5:0,glow=real?0:min(.9,.1*this.u.lampsOn.value+.5*(s.brake||0))
    for(let n=(dt*22+rnd())|0;n>0;n--){
      const x=(rnd()-.5)*1.5,z=data.rear+.7+rnd()*.9,go=speed*(.16+.2*rnd())
      const p=roadPoint(s.d-side*(z*a+x*b),s.l+side*(x*a-z*b),.22+.4*rnd(),this.p)
      this.puff(time-rnd()*dt,p,v*go+(w?w.x*blow:0),.22+.4*rnd(),-c*go+(w?w.y*blow:0),.5+.4*rnd(),1.1+.9*rnd(),.17*much,3+glow)
    }
  }
  // The plow with its blade down (servizio.js, lama): a bow of snow to the right, crumbs that fly and powder that hangs, and behind it the lane as far as
  // the wet asphalt. Five ribbons side by side, because the road leans in a bend.
  lama(s,data,time,dt){
    const snow=(this.u.snowCover?.value??0)*(1-tunnelShade(s.d)),speed=s.vel,F=this.solchi??=Array.from({length:5},footprint)
    if(snow<.08||speed<1||!(s.lama>.6)){for(const f of F)f.valid=false;return false}
    const a=cos(s.yaw),b=sin(s.yaw),h=heading(s.d)+s.yaw,c=cos(h),v=sin(h),rnd=this.rnd,at=(x,z,y)=>roadPoint(s.d-(z*a+x*b),s.l+x*a-z*b,y,this.p)
    for(let k=0;k<5;k++){
      const f=F[k],p=at((k-2)*.53,data.front-1.2,.013),reach=f.p.distanceToSquared(p)
      if(f.valid&&reach<9)continue
      if(f.valid&&reach<60)this.mark(time,f,p,c*.285,v*.285,.86*min(1,snow*1.6),s.d,60)
      f.across=c*.285;f.depth=v*.285;f.strength=.86*min(1,snow*1.6);f.d=s.d;f.valid=true;f.p.copy(p)
    }
    const force=smooth(1,17,speed)*min(1,snow*1.5)
    for(let n=(dt*(40+230*force)+rnd())|0;n>0;n--){
      const q=rnd()*rnd(),x=1.36-q*2.1,late=rnd()*dt,p=at(x,data.front-1.95+.3*q,.12+.55*rnd()*(.5+force)),dust=rnd()<.42
      p.x-=v*speed*late;p.z+=c*speed*late
      const out=(1.4+speed*(.20+.26*rnd()))*(1-.45*q),fore=speed*(.30+.35*rnd()),up=.8+speed*(.09+.13*rnd())
      if(dust)this.puff(time-late,p,c*out*.8+v*fore,up*.55,v*out*.8-c*fore,.16+.22*rnd(),.7+.7*rnd(),(.16+.2*force)*(.6+.4*rnd()),1)
      else this.puff(time-late,p,c*out+v*fore,up,v*out-c*fore,.012+.03*rnd()*rnd()+.012*force,.45+.5*rnd(),.55+.4*rnd(),2)
    }
    if(speed>3.6)this.onda(data.front-2.08,speed,time,dt,4000*min(1,1.35*force),a,b,c,v,s)
    return true
  }
  // The wave before the blade, as the photo studio draws it (tools/foto-stage.js, wave()) with a twelfth of its grains, so they are larger, and one in five is a soft
  // tuft of fine snow that gives the wave its body. They run along the edge, climb the steel and curl over, and a third of them leaves at the right end in an arc. The
  // road is asked at both ends of the blade only.
  onda(z,speed,time,dt,many,a,b,c,v,s){
    const rnd=this.rnd,[P,Q]=this.capi,p=this.p,k=min(1,.4+speed/16)
    roadPoint(s.d-(z*a-1.36*b),s.l-1.36*a-z*b,0,P);roadPoint(s.d-(z*a+1.36*b),s.l+1.36*a-z*b,0,Q)
    for(let n=(dt*many+rnd())|0;n>0;n--){
      const arc=rnd()<.34,sort=rnd(),dust=sort<.03,tuft=sort>.8,lump=rnd()<.08,late=rnd()*dt,q=rnd(),x=arc?1.05-.4*q*q:q,on=(arc?.5:.3)*rnd()-speed*late,y=arc?.1+.95*rnd()*rnd():.05+.14*rnd()
      p.set(P.x+(Q.x-P.x)*x+v*on,P.y+(Q.y-P.y)*x+y,P.z+(Q.z-P.z)*x-c*on)
      const out=k*(arc?2.4+4.2*rnd():1.6+2.6*rnd()+1.2*q),up=k*(arc?1.3+3.1*rnd():2+2.4*rnd()+1.6*q)*(dust?.8:1),fore=speed*(arc?.88+.36*rnd():1.3+.24*rnd())
      this.puff(time-late,p,c*out+v*fore,up,v*out-c*fore,dust?.09+(arc?.2:.12)*rnd():tuft?.09+(arc?.15:.11)*rnd():lump?.07+.06*rnd():.026+.06*rnd()*rnd(),arc?.34+.3*rnd():.18+.14*rnd(),dust?.1+.12*rnd():tuft?(arc?.3:.45)+.35*rnd():1,dust?1:tuft?0:2,this.neve)
    }
  }
  // Mist has no depth. The small contact shadows between the blades of grass behind it lay on it as black dots, so velo.js has to know where it stands: three domes in
  // a row behind the car, one behind each of the two others that are nearest. Their middle lies deep under the road, what looks out is wide and a man's knee high.
  velare(s,cars,driving,dt){
    const P=this.prints,N=this.nebbia??=[0,0,0],k=min(1,dt*(1.2+.3*abs(s.vel))),put=(b,d,l,m)=>{const p=roadPoint(d,l,-4.2,this.p);b.x=p.x;b.y=p.y;b.z=p.z;b.r=6;b.hide=1.4*(1-exp(-9*m))}
    let top=0,a=null,b=null;if(driving)for(const f of P)top=max(top,f.getto||0)
    for(let j=0;j<3;j++){N[j]+=((j?N[j-1]:top)-N[j])*k;put(scie[j],s.d-(s.vel<0?-1:1)*(3+4*j),s.l,N[j])}
    for(const [c] of cars)if(abs(c.speed)>3&&abs(c.d-s.d)<45){if(!a||abs(c.d-s.d)<abs(a.d-s.d)){b=a;a=c}else if(!b||abs(c.d-s.d)<abs(b.d-s.d))b=c}
    for(const [j,c] of [[3,a],[4,b]]){const w=c&&this.wakes.get(c);if(w)put(scie[j],c.d-c.sign*4,c.l,max(w[0].getto||0,w[1].getto||0));else scie[j].hide=0}
  }
  update(s,car,cars){
    const t=s.time
    if(t<this.previousTime||t-this.previousTime>1.3||this.id!==s.carId||abs(s.d-this.lastD)>39)this.reset()
    const dt=this.previousTime<0?0:clamp(t-this.previousTime,0,.117)
    this.u.seconds.value=t
    this.u.lens.value=s.film?1:0
    if(real){ // the box of the car and its wheels, seen from the middle of the box: ahead is positive
      const c=setup[s.carId],b=lineup[s.carId],w=car.data,m=c&&b?(c.nose-c.tail)/2:0;if(c&&b)this.u.cassa.value.set(b.edge,(c.nose+c.tail)/2,m)
      if(w)this.u.ruote.value.set(w.offset,-w.front-m,-w.rear-m,w.radius||.33)
    }
    const way=heading(s.d)+(s.yaw||0)
    this.u.corsa.value.set(sin(way),0,-cos(way)).multiplyScalar(s.vel||0)
    this.previousTime=t
    this.lastD=s.d
    this.id=s.carId
    const driving=abs(s.vel)>1.11||abs(s.sideVel)>1
    if(!driving)for(const f of this.prints)if(f.valid)this.finire(f)
    if(dt>0){
      if(driving){
        const clear=real&&s.lama>.6&&this.lama(s,car.data,t,dt) // (its wheels roll on what the blade has cleared)
        for(let i=0;i<4;i++)this.wheel(s,car.data,t,dt,clear?null:this.prints[i],(i&1)?1:-1,i<2,true,0)
      }
      for(const [a,mesh] of cars){
        // (where a car stops its print ends: kept, it drew one straight dark band from there to where a crash had pushed the car, up to six metres long)
        if(abs(a.speed)<3||abs(a.d-s.d)>85){const w=real&&this.wakes.get(a);if(w)for(const f of w)if(f.valid)this.finire(f);continue}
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
    if(real)this.velare(s,cars,driving,dt)
    this.tracks.submit(t)
    this.spray.submit(t);this.neve?.submit(t)
  }
}
