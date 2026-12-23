// Colpo • the moment of a blow, and what comes after. The clock stops for a few
// frames, a big one goes on in slow motion, the camera is thrown along the force
// and shivers; then the drive goes on, with the dents. After a real crash (grave),
// or when the car lies on its roof, hangs in a tree or went too far out, one sees
// it happen, and then the car stands on the road again, whole and rolling
// (drive.js recover, crash-fx.js rebase; the cut between is taglio.js).
// The strength is a setting: 1 full, .45 light, 0 off.
import {clamp,smooth} from './route.js'
import {ripresa} from './ripresa.js'

const {abs,exp,hypot,max,min,sin}=Math
// How long one looks on after a real crash, s on the wall: just over the limit, and the worst. Against the clock and in a race always the first.
export const GUARDA=[1,1.6]
// A real crash: 15 m/s in one blow (contact.js, the car is a wreck), or 12 within about a second (a corner caught: several blows, none of them that hard;
// the driver sat before the wreck for four seconds), or driven into something at more than 45 mph.
export const GRAVE={somma:12,urto:20}
const quota=(s,cinema)=>!cinema?0:s.racing||s.competing?.4:1

export const colpo={
  forza:1,cinema:true,
  fermo:0,                        // s left of the hit stop
  lento:0,basso:1,eta:0,          // slow motion: its length, its lowest rate, its age
  rate:1,                         // what the clock of the drive makes of a second now
  trema:0,spinta:0,t:0,lx:0,ly:0,lz:0,twist:0,
  prima:-9,forte:0,
  dal:null,duro:0,                // when the crash was that one looks at now (t), and how hard
  grave:false,somma:0,quando:0,   // a real crash though no single blow made a wreck of it; the blows of the last second, and when the last of them was (drive time)
  clear(){this.dal=null;this.duro=this.somma=0;this.grave=false;this.fermo=this.lento=this.trema=this.spinta=this.twist=0;this.rate=1;this.prima=-9;this.forte=0},
  // Seconds of the drive in dt seconds on the wall. Once per frame, before the ticks.
  tempo(s,dt){
    const real=dt
    let run=0
    this.t+=real
    if(this.fermo>0){const h=min(this.fermo,dt);this.fermo-=h;dt-=h;run=h*.03}
    this.rate=1
    if(dt>0){
      if(this.lento>0){
        this.eta+=dt
        const x=this.eta/this.lento
        this.rate=x>=1?1:this.basso+(1-this.basso)*smooth(.3,1,x)
        if(x>=1)this.lento=0
      }
      run+=dt*this.rate
    }else this.rate=.03
    if(this.trema){this.trema*=exp(-real*(3.1+2.4*this.trema));if(this.trema<.004)this.trema=0}
    if(this.spinta){this.spinta*=exp(-real*7.5);if(abs(this.spinta)<.003)this.spinta=0}
    if(this.twist){this.twist*=exp(-real*5);if(abs(this.twist)<.0004)this.twist=0}
    return run
  },
  // A contact as the solver reports it (drive.js notifyContact).
  hit(s,data){
    const A=this.forza,dv=data.deltaV||0
    if(!data.scrape&&!data.soft&&!data.ground&&dv>=3){
      this.somma=this.somma*exp(-1.2*max(0,s.time-this.quando))+dv;this.quando=s.time
      if(this.somma>=GRAVE.somma||(data.closing||0)>=GRAVE.urto&&dv>=5)this.grave=true
    }
    if(data.critical||this.grave){this.duro=max(this.duro,dv,this.grave?this.somma:0);this.dal??=this.t}
    if(!A||data.soft&&dv<3)return
    if(data.scrape){this.trema=max(this.trema,min(.3,.05+.035*dv)*A);return}
    if(dv<.9)return
    // Of a row of blows (a car that rolls) only the ones that top the last count in full.
    const since=s.time-this.prima,again=since<.5&&since>=0?smooth(.8,2,dv/max(.5,this.forte)):1
    const big=smooth(1.5,16,dv)
    this.trema=min(1.15,max(this.trema,(.16+.95*big)*A))
    this.spinta=max(this.spinta,(.1+.9*big)*A*again)
    // The lens has mass: it goes on where the car is stopped.
    const [nx,ny,nz]=data.normal,k=min(9,.5*dv)*A*again,f=max(.2,hypot(nx,nz))
    ripresa.kick(nx/f*k*.8,(data.ground?-.42:.16)*k,nz/f*k)
    this.twist=clamp(this.twist+nx*.05*big*A*again,-.07,.07)
    this.lx=nx;this.ly=ny;this.lz=nz
    if(again<.05)return
    this.prima=s.time;this.forte=dv
    if(s.pair)return // two clocks have to agree
    if(dv>2.4)this.fermo=max(this.fermo,(.018+.066*big)*A*(.35+.65*again))
    const slow=dv>=8.5?quota(s,this.cinema)*A*(data.ground?.6:1):0
    if(slow>0){
      // (a real crash stays slow until it is cut away)
      const h=smooth(8.5,19,dv),long=data.critical||this.grave?this.guarda(s)+.25:(.42+.95*h)*slow
      if(!this.lento||long>this.lento-this.eta){this.lento=long;this.eta=0;this.basso=1-(.52+.3*h)*min(1,.6+slow*.4)}
    }
  },
  // After Renderer.positionCamera has put the lens where it belongs.
  camera(cam,index){
    const q=this.trema
    if(!q&&!this.spinta&&!this.twist)return false
    const t=this.t,a=q*q*(index>=2?.45:1)
    const n=(f,p)=>sin(t*f+p)*.6+sin(t*f*1.73+p*2.1)*.4
    const e=cam.matrixWorld.elements
    const x=.13*a*n(97,.3),y=.11*a*n(113,1.9)
    cam.position.x+=e[0]*x+e[4]*y;cam.position.y+=e[1]*x+e[5]*y;cam.position.z+=e[2]*x+e[6]*y
    cam.rotation.z+=.03*a*n(71,4.1)+this.twist
    cam.rotation.x+=.013*a*n(89,2.7);cam.rotation.y+=.012*a*n(83,.9)
    cam.fov-=6.5*this.spinta*(index>=2?.5:1)
    return true
  },
  guarda(s){return GUARDA[0]+(GUARDA[1]-GUARDA[0])*(s.racing||s.competing?0:smooth(16,34,this.duro))},
  // Once per tick: what becomes of the car. True when it has to be set back, and then in every tick until that is done (drive.js recover).
  dopo(s){
    const b=s.volo
    if(s.pair)return s.wrecked&&s.wreckTime>2.4
    if(!s.wrecked&&!this.grave)this.dal=null
    else{
      this.dal??=this.t
      // (the clock on the wall; where nobody winds it, in a test or behind a tool, the time of the drive)
      if(max(this.t-this.dal,s.wrecked?s.wreckTime:s.time-this.quando)>=(b&&!(b.grounded>2)?GUARDA[1]:this.guarda(s)))return true
    }
    return !!b&&(b.stuck>.75||b.far>.2||b.wedged>2.6)
  }
}
