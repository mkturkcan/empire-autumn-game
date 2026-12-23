// The sound of a crash on the real roads, in layers: a blow felt in the chest,
// steel that folds in a row of small cracks, the high burst of glass, and after
// it the dice that keep tinkling on the road. What was hit gives its own voice:
// stone, wood, earth, tin, a pumpkin, straw, leaves. Everything is worked out as
// numbers once, one short buffer at a time, while nothing else happens; there
// are no sound files. sonic-cues.js plays the layers in the space of the car.
import {clamp,random,smooth} from './route.js'
import {quando} from './primo.js'

const {PI,abs,ceil,cos,exp,max,min,sin,tanh}=Math
const TAU=2*PI

// A struck body rings in modes: [frequency Hz, seconds to die away, strength].
function suona(o,sr,t,modes,gain=1){
  const at=ceil(t*sr)
  for(const [f,T,a] of modes){
    if(f>sr*.45)continue
    const w=TAU*f/sr,r=exp(-6.9/(T*sr)),c=2*r*cos(w),q=r*r,n=min(o.length-at,ceil(T*sr*1.05));let y=0,p=-a*gain*sin(w)
    for(let i=0;i<n;i++){const z=c*y-q*p;p=y;y=z+(i?0:a*gain*sin(w));o[at+i]+=y}
  }
}
// A grain of noise between two frequencies, with a rise and a fall in seconds.
function soffio(o,sr,r,t,lo,hi,rise,T,gain){
  const at=ceil(t*sr),n=min(o.length-at,ceil((rise+T)*sr)),a=1-exp(-TAU*hi/sr),b=1-exp(-TAU*lo/sr);let u=0,v=0,w=0
  for(let i=0;i<n;i++){
    const x=r()*2-1,s=i/sr;u+=(x-u)*a;v+=(u-v)*a;w+=(v-w)*b
    o[at+i]+=(v-w)*gain*(s<rise?s/rise:exp(-5*(s-rise)/T))
  }
}
// A falling tone with a growl in it.
function tonfo(o,sr,t,f0,f1,T,gain,drive=1){
  const at=ceil(t*sr),n=min(o.length-at,ceil(T*sr));let ph=0
  for(let i=0;i<n;i++){const s=i/sr,f=f1+(f0-f1)*exp(-s*22);ph+=TAU*f/sr;o[at+i]+=gain*tanh(drive*sin(ph))/tanh(drive)*min(1,s*400)*exp(-4.6*s/T)}
}
const ping=(r,lo,hi,T,a)=>{const f=lo*(hi/lo)**r();return [[f,T,a],[f*(1.55+.12*r()),T*.7,a*.5],[f*(2.28+.2*r()),T*.4,a*.3]]}

// name: [seconds, what to write into the buffer]
const ricette={
  botto:[1,(o,sr,r)=>{tonfo(o,sr,0,96,33,.62,.9,2.2);soffio(o,sr,r,0,20,210,.001,.2,1.9);tonfo(o,sr,.03,61,27,.8,.35,1)}],
  lamiera:[.95,(o,sr,r)=>{
    // sheet metal folds in a row of cracks, each a little lower and duller
    for(let i=0;i<46;i++){
      const u=r(),t=.004+.42*u*u,k=1-u*.75
      soffio(o,sr,r,t,380+900*r(),2600+3800*k,.0006,.012+.05*r(),.5*k)
      suona(o,sr,t,[[130+330*r(),.05+.1*r(),.16*k],[480+900*r(),.04+.09*r(),.13*k],[1500+2100*r(),.02+.05*r(),.07*k]])
    }
    tonfo(o,sr,.02,170,74,.4,.22,3)
  }],
  vetro:[1.5,(o,sr,r)=>{
    soffio(o,sr,r,0,3200,14000,.0004,.05,1.1);soffio(o,sr,r,.012,2400,12000,.003,.2,.4)
    for(let i=0;i<150;i++){const u=r(),t=.001+.5*u**3;suona(o,sr,t,ping(r,2300,9800,.012+.07*r()*r(),.06+.13*r()*(1-u)))}
    for(let i=0;i<34;i++)suona(o,sr,.12+1.1*r(),ping(r,3000,10500,.03+.09*r(),.012+.05*r()*r()))
  }],
  tintinnio:[3.4,(o,sr,r)=>{
    for(let i=0;i<120;i++){const u=r(),t=3*u*u*.98,a=(1-u)*(.02+.12*r()*r()*r());suona(o,sr,t,ping(r,2600,11500,.02+.1*r(),a));if(r()<.5)suona(o,sr,t+.03+.05*r(),ping(r,3000,11500,.03,a*.5))}
  }],
  plastica:[.6,(o,sr,r)=>{for(let i=0;i<16;i++){const t=.18*r()*r(),k=1-t*3;soffio(o,sr,r,t,600,3400,.0004,.012+.02*r(),.6*k);suona(o,sr,t,[[360+500*r(),.03+.03*r(),.2*k],[900+900*r(),.02+.02*r(),.13*k]])}}],
  tronco:[1,(o,sr,r)=>{
    tonfo(o,sr,0,150,62,.26,.8,1.6)
    for(let i=0;i<11;i++){const t=.002+.2*r()*r(),k=1-t*3.4;soffio(o,sr,r,t,700,4200,.0003,.008+.02*r(),1*k);suona(o,sr,t,[[190+240*r(),.05+.06*r(),.24*k],[620+500*r(),.025+.03*r(),.2*k]])}
    for(let i=0;i<24;i++){const t=.1+.7*r()*r();soffio(o,sr,r,t,1100,6000,.0003,.006+.01*r(),.22*(1-t))}
  }],
  sasso:[.8,(o,sr,r)=>{
    soffio(o,sr,r,0,700,7000,.0003,.035,1.3);tonfo(o,sr,0,210,92,.12,.6,1.4)
    suona(o,sr,0,[[430,.06,.2],[770,.05,.2],[1340,.035,.16],[2210,.03,.1]])
    for(let i=0;i<54;i++){const t=.03+.65*r()*r();soffio(o,sr,r,t,900,7500,.0003,.004+.012*r(),.3*(1-t*1.2)*r())}
  }],
  zolla:[.7,(o,sr,r)=>{tonfo(o,sr,0,118,47,.24,.9,1.2);soffio(o,sr,r,0,40,820,.002,.16,1.6);for(let i=0;i<26;i++)soffio(o,sr,r,.06+.5*r(),300,2600,.001,.01+.02*r(),.16*r())}],
  latta:[1.3,(o,sr,r)=>{
    soffio(o,sr,r,0,900,6500,.0003,.02,.8)
    for(const f of [286,451,694,1102,1583,2290,3170,4310])suona(o,sr,0,[[f*(.97+.06*r()),.24+.7*r(),.17*(400/f)**.35],[f*(1.008+.01*r()),.2+.5*r(),.09*(400/f)**.35]])
    for(const t of [.11,.19,.24,.38,.5]){soffio(o,sr,r,t,1200,7000,.0003,.01,.24);suona(o,sr,t,[[700+1500*r(),.12,.06],[2400+1500*r(),.08,.05]])}
  }],
  zucca:[.6,(o,sr,r)=>{tonfo(o,sr,0,190,72,.12,.9,1.2);for(let i=0;i<13;i++)soffio(o,sr,r,.004+.2*r()*r(),240+300*r(),1100+900*r(),.002,.025+.05*r(),.75);soffio(o,sr,r,.03,900,3200,.01,.2,.18)}],
  paglia:[.8,(o,sr,r)=>{tonfo(o,sr,0,92,48,.16,.5,1);for(let i=0;i<90;i++){const u=r();soffio(o,sr,r,.01+.6*u*u,1500,8000,.002,.02+.05*r(),.13*(1-u))}}],
  fronde:[1.8,(o,sr,r)=>{for(let i=0;i<230;i++){const u=r();soffio(o,sr,r,.04+1.5*u*u**.4,1700+1500*r(),6000+4000*r(),.003,.02+.06*r(),.07*(1-u*.8))}}],
  gomma:[.4,(o,sr,r)=>{tonfo(o,sr,0,240,120,.07,.8,1.3);soffio(o,sr,r,0,500,2400,.0006,.02,.6);suona(o,sr,.003,[[410,.05,.3],[655,.04,.2]])}],
  // the horn of a car whose alarm goes off: two reeds, a little out of tune
  clacson:[.44,(o,sr,r)=>{
    let y=0,z=0;const n=ceil(.4*sr),a=TAU*422/sr,b=TAU*518/sr
    for(let i=0;i<n;i++){const s=i/sr,g=smooth(0,.012,s)*(1-smooth(.36,.4,s)),x=tanh(3.2*sin(a*i)+1.1*sin(2*a*i+.6))+tanh(3*sin(b*i)+.9*sin(3*b*i));y+=(x-y)*.36;z+=(y-z)*.012;o[i]+=(y-z)*g*.5}
  }],
  vapore:[4.2,(o,sr,r)=>{
    let u=0,v=0;const n=o.length
    for(let i=0;i<n;i++){const s=i/sr,x=r()*2-1,a=.35+.1*sin(s*3.1);u+=(x-u)*a;v+=(u-v)*.12;o[i]+=(u-v)*.5*smooth(0,.12,s)*(1-smooth(2.2,4.15,s))*(1+.18*sin(s*47+3*sin(s*11)))}
  }]
}
export const voci=Object.keys(ricette)

// One buffer, softly limited to the same loudness, so that gains mean something.
export function scrivi(name,sr,seed=0x6c1){
  const [T,fn]=ricette[name],o=new Float32Array(ceil(T*sr));fn(o,sr,random(seed+name.length*977+name.charCodeAt(0)))
  let top=0;for(let i=0;i<o.length;i++)top=max(top,abs(o[i]))
  const k=1.25/max(1e-6,top),fade=ceil(.02*sr);for(let i=0;i<o.length;i++)o[i]=tanh(o[i]*k)*.95*min(1,(o.length-i)/fade)
  return o
}

// All of them before the first gesture (audio.js open), a piece at a time: afterwards they only have to be copied.
const scritte=new Map()
export async function scriviTutte(sr){for(const name of voci){await quando();if(!scritte.has(name+sr))scritte.set(name+sr,scrivi(name,sr))}}

export class Botto{
  // cues: AcousticCues (contact(key,gain,delay,pan,pitch,endPan,cutoff,tail) plays cues.contacts[key])
  constructor(cues){
    this.cues=cues;this.todo=[...voci];this.last=-9;this.heavy=-9;this.steam=null
    const next=()=>{if(this.prepara())later(next)},later=f=>typeof requestIdleCallback==='function'?requestIdleCallback(f,{timeout:4000}):setTimeout(f,60)
    if(typeof window==='object')later(next)
  }
  // Works out one buffer; false when all are there.
  prepara(name=this.todo[0]){
    const i=this.todo.indexOf(name);if(i<0)return this.todo.length>0
    this.todo.splice(i,1)
    const {ac,contacts}=this.cues,key=name+ac.sampleRate,a=scritte.get(key)||scrivi(name,ac.sampleRate),b=ac.createBuffer(1,a.length,ac.sampleRate);b.getChannelData(0).set(a);contacts[name]=b;scritte.set(key,null)
    return this.todo.length>0
  }
  suona(name,gain,delay=0,pan=0,pitch=1,endPan=pan,cutoff=0,tail=false){
    if(gain<.004)return
    if(!this.cues.contacts[name])this.prepara(name)
    this.cues.contact(name,gain,delay,pan,pitch,endPan,cutoff,tail)
  }
  // A blow as the solver reports it. True when it was played here.
  impact(data,state){
    const c=this.cues,r=c.rng,t=c.ac.currentTime,dv=data.deltaV??0,since=t-this.last,scrape=!!data.scrape
    // a rolling car hits twice a second: the stronger blow always counts
    if(since<.07&&dv<this.loud*1.4||scrape&&dv<1.6&&since<.7)return true
    this.last=c.lastHit=t;this.loud=dv
    const [px,,pz]=data.point??[0,0,0],nx=data.normal?.[0]??0,pan=clamp(px*.5+.25*nx,-.8,.8),inside=state.packet?.[14]||0,open=1-.28*inside
    const f=smooth(.3,15,dv),h=smooth(5,20,dv),what=data.what??(data.traffic?'auto':'ferro'),v=.93+.14*r(),soft=data.soft?.4:1,k=(.16+.84*f)*soft
    const steel=what==='ferro'||what==='auto'
    // in the chest first
    this.suona('botto',(.12+.95*f)*soft*(what==='road'?.8:1),0,pan*.25,1.12-.3*h+.06*r())
    if(steel||what==='road'){this.suona('lamiera',(.1+.66*f)*(scrape?.45:1)*open,.002,pan,v*(1.12-.22*h));if(what==='ferro'&&data.rail!==false&&dv<9)c.contact('rail',.3*k,.004,pan,v)}
    else if(what==='pietra'){this.suona('sasso',(.18+.5*f)*open,0,pan,v);this.suona('lamiera',.52*f*open,.006,pan,v)}
    else if(what==='legno'){this.suona('tronco',(.2+.62*f)*open,0,pan,v*(1.1-.2*h));this.suona('lamiera',.46*f*open,.008,pan,v);if(dv>3)this.suona('fronde',(.1+.24*f)*open,.09,pan*.4,.95+.1*r(),-pan*.4)}
    else if(data.ground){this.suona('zolla',(.16+.6*f)*open,0,pan*.6,v);if(dv>5)this.suona('lamiera',.3*f*open,.01,pan,v*.9)}
    if(dv>1.1&&!data.ground)this.suona('plastica',(.1+.36*f)*open,.004+.01*r(),pan,v*1.05)
    if(data.traffic&&data.otherDeltaV>2)this.suona('lamiera',.3*smooth(2,14,data.otherDeltaV)*open,.013,pan*.7,v*.82)
    // glass: the lamps from a good knock, a side window or the screen from a hard one
    const pane=abs(px)>.5&&abs(pz)<1.6?smooth(4.5,11,dv):smooth(8,19,dv),lens=abs(pz)>1.5?smooth(2.6,7,dv)*.55:0,glass=max(pane,lens)
    if(glass>.02&&!scrape){
      this.suona('vetro',.62*glass*open,.008+.012*r(),pan,.94+.16*r())
      this.suona('tintinnio',.34*glass*open,.16,pan*.5,.92+.2*r(),pan*-.5,0,true)
    }
    if(dv>4&&!scrape)for(let i=0;i<2+4*f;i++)c.contact('chips',.05+.09*f*r(),.12+.9*r()**1.3,pan+(r()-.5)*1.1,.7+.7*r())
    // the long scrape of what is left of it over the asphalt
    if(dv>9)c.contact('scuff',.16*f,.14,pan,.72+.1*r(),-pan)
    if(data.normal?.[2]<-.35&&pz<-1.2&&dv>8.5&&!data.ground)this.suona('vapore',.12+.12*f,.35,pan*.3,.9+.15*r(),pan*.3,0,true)
    if(scrape)c.contact('scuff',.1+.2*f,.004,pan,v,pan+Math.sign(data.slipSpeed||0)*.4)
    if(dv>=9)this.heavy=t
    return true
  }
  // {near: 1 beside it .. 0 far away, x: pan}
  clacson(d){if(d.near>.02)this.suona('clacson',.3*d.near**1.6,0,clamp(d.x??0,-.9,.9),d.pitch??1,clamp(d.x??0,-.9,.9),900+5200*d.near,true)}
  // Something at the roadside came off or burst: {kind, what, speed, mass, x (pan)}.
  smash(d){
    const c=this.cues,t=c.ac.currentTime;if(t-(this.lastSmash??-9)<.035)return
    this.lastSmash=t
    const r=c.rng,v=smooth(2,30,d.speed||0),m=smooth(0,90,d.mass||5),g=.22+.5*v,pan=clamp(d.x??0,-.8,.8),w=.92+.18*r()
    const voice={zucca:'zucca',paglia:'paglia',legno:'tronco',ferro:'latta',plastica:'gomma',gomma:'gomma',foglie:'fronde',pietra:'sasso',terra:'zolla',vetro:'vetro',fiore:'paglia',acqua:'zolla'}[d.what]??'plastica'
    this.suona(voice,g*(voice==='latta'?.75:1),0,pan,w*(1.16-.3*m))
    this.suona('botto',(.08+.42*m)*(.4+.6*v),0,pan*.3,1.35-.35*m)
    if(d.what==='ferro'||d.what==='legno')this.suona('plastica',.16*v,.003,pan,w)
    if(d.what==='legno'&&m>.05)c.contact('chips',.09,.1+.2*r(),pan,.55+.2*r())
    if(d.what==='acqua')this.suona('vapore',.3,.05,pan,.62,pan,0,true)
  }
}
