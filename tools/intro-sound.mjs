// The sound of the opening film (tools/intro.mjs), made in node from the game's own synthesis: the motor, road, rain and wiper of src/engine.js,
// the knocks of src/sonic-foley.js, and what only a film needs (splash, leaves, wind, glass, plow blade, one bowed low line). No samples, no browser.
//   node tools/intro-sound.mjs [out.wav] [only=stem,stem]     → sound.wav (a trial script, not in this repository) and sound.f32 (left, then right, 48 kHz)
import fs from 'node:fs'
import path from 'node:path'
import {engineBank,MotorSynth} from '../src/engine.js'
import {makeContacts} from '../src/sonic-foley.js'
import {cuts,FPS,LENGTH,events} from './intro-shots.js'

export const RATE=48000
const {PI,sin,cos,exp,abs,min,max,sqrt,floor,round,tanh,pow}=Math
const SEC=LENGTH/FPS,N=round((SEC+.02)*RATE),clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const pole=hz=>1-exp(-2*PI*hz/RATE),rng=s=>()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}
// A line through points [[time,value],…], smooth between them.
const env=pts=>t=>{if(t<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(t<pts[i][0]){const [a,x]=pts[i-1],[b,y]=pts[i];return mix(x,y,ease(a,b,t))}return pts.at(-1)[1]}
const lin=pts=>t=>{if(t<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(t<pts[i][0]){const [a,x]=pts[i-1],[b,y]=pts[i];return mix(x,y,(t-a)/(b-a))}return pts.at(-1)[1]}
const stems={},stem=(name,send=0)=>stems[name]??={L:new Float32Array(N),R:new Float32Array(N),send}
const put=(s,i,l,r)=>{if(i>=0&&i<N){s.L[i]+=l;s.R[i]+=r}}
const at=f=>f/FPS // seconds of a frame

// ---- The game's motor, tires, rain and wipers: one car, one microphone ----
const bank=engineBank(RATE)
// c: {car,from,to,rpm,gas,speed (m/s),gear,inside,rain,wet,spray,blade (phase 0..1 of the wiper),slip,alive,level,pan,pitch} numbers or functions of the time
function motor(name,c,send=.12){
  const s=stem(name,send),m=new MotorSynth(RATE,bank),v=(x,t,d)=>x==null?d:typeof x==='function'?x(t):x,Q=128,a=new Float32Array(Q+1),b=new Float32Array(Q+1),A=a.subarray(1),B=b.subarray(1),p=new Float32Array(116)
  const from=c.from,to=c.to,warm=.35;let i=round((from-warm)*RATE),end=round(to*RATE),read=Q,air=pole(9000),lo=0,ro=0,blade=null
  for(;i<end;i++){
    const t=i/RATE,q=max(t,from)
    if(read>=Q){
      a[0]=a[Q];b[0]=b[Q];const speed=v(c.speed,q,0),rpm=v(c.rpm,q,900),gas=v(c.gas,q,.1),gear=v(c.gear,q,3)
      p.fill(0);p[0]=rpm;p[1]=gas;p[2]=v(c.load,q,gas);p[3]=speed/65;p[4]=v(c.slip,q,0);p[5]=v(c.wet,q,0);p[9]=v(c.cut,q,0);p[10]=v(c.alive,q,1);p[14]=v(c.inside,q,0);p[16]=.5;p[18]=.264;p[19]=1;p[20]=v(c.spray,q,0);p[29]=c.car;p[37]=v(c.rain,q,0);p[44]=1;p[82]=gear;p[107]=p[108]=speed/2.1
      if(c.blade){const h=c.blade(q),o=blade??h;p[40]=h<o-.5?-1:o<.5&&h>=.5?1:0;blade=h;const w=(h-o+(h<o-.5?1:0))*RATE/Q/1.177;p[38]=sin(h*2*PI)*.95*clamp(w*1.2);p[39]=.5-.5*cos(h*2*PI)}
      m.set(p);A.fill(0);B.fill(0);m.process(A,B);read-=Q
    }
    const j=floor(read),u=read-j,l=mix(a[j],a[j+1],u),r=mix(b[j],b[j+1],u);read+=v(c.pitch,q,1)
    if(t<from)continue
    const g=v(c.level,q,1)*ease(from,from+.012,t)*ease(to,to-.012,t),pan=clamp(v(c.pan,q,0),-1,1),k=v(c.air,q,0);if(k){air=pole(k);lo+=air*(l-lo);ro+=air*(r-ro)}
    put(s,i,(k?lo:l)*g*sqrt(1-pan),(k?ro:r)*g*sqrt(1+pan))
  }
}
// ---- Knocks: relays, levers, thuds ----
const contacts=makeContacts({sampleRate:RATE,currentTime:0,createBuffer(ch,n,sr){const y=new Float32Array(n);return {duration:n/sr,sampleRate:sr,getChannelData:()=>y}}})
function hit(name,key,t,{gain=.3,pan=0,pitch=1,low=12000,send=.1}={}){
  const s=stem(name,send),b=contacts[key],y=b.getChannelData(0),step=pitch*b.sampleRate/RATE,k=pole(low);let q=0,i=round(t*RATE)
  for(let d=0;d<y.length-1;d+=step,i++){const j=floor(d);q+=k*(mix(y[j],y[j+1],d-j)-q);put(s,i,q*gain*sqrt(1-pan),q*gain*sqrt(1+pan))}
}
// ---- Noise through moving filters ----
// A state-variable band pass; f: middle in Hz, q: how narrow
class Band{constructor(){this.a=this.b=0}run(x,f,q){const w=2*sin(PI*min(.22,f/RATE));this.a+=w*this.b;const h=x-this.a-this.b/q;this.b+=w*h;return this.b/q}}
function noise(name,from,to,fn,send=.2,seed=0x51f3){
  const s=stem(name,send),r=rng(seed+round(from*977)),A=new Band(),B=new Band(),i0=round(from*RATE),i1=min(N,round(to*RATE));let g=0,f=800,q=1,p=0,f2=0
  for(let i=i0;i<i1;i++){
    if((i-i0)%32===0){const o=fn(i/RATE,r);g=o.g;f=o.f;q=o.q??1;p=o.pan??0;f2=o.f2??f*1.13}
    const x=r()*2-1,y=r()*2-1;put(s,i,A.run(x,f,q)*g*(1-p),B.run(y,f2,q)*g*(1+p))
  }
}
// Many small grains: leaves, drops, snow. rate(t): how many a second; grain(r) → {f,ms,g,pan,q}
function grains(name,from,to,rate,grain,send=.18,seed=0x9a71){
  const s=stem(name,send),r=rng(seed+round(from*613));let t=from
  while(t<to){
    const n=rate(t);if(n<.5){t+=.01;continue}
    t+=-Math.log(max(1e-6,r()))/n;const o=grain(r,t),len=round(o.ms*.006*RATE),i0=round(t*RATE),k=exp(-1/(o.ms*.001*RATE));let e=1,b=new Band()
    if(o.tone){for(let i=0;i<len;i++){const y=sin(2*PI*o.f*(1-(o.bend??0)*i/len)*i/RATE)*e*min(1,i/9)*o.g;e*=k;put(s,i0+i,y*(1-o.pan),y*(1+o.pan))}}
    else for(let i=0;i<len;i++){const y=b.run(r()*2-1,o.f,o.q??1.4)*e*min(1,i/20)*o.g;e*=k;put(s,i0+i,y*(1-o.pan),y*(1+o.pan))}
  }
}
// A low body blow: a sine that falls.
function drop(name,t,{f0=90,f1=38,ms=260,g=.6,send=.1}={}){const s=stem(name,send),n=round(ms*.006*RATE),i0=round(t*RATE),k=exp(-1/(ms*.001*RATE));let ph=0,e=1;for(let i=0;i<n;i++){ph+=2*PI*(f1+(f0-f1)*exp(-i/RATE*22))/RATE;const y=sin(ph)*e*min(1,i/90)*g;e*=k;put(s,i0+i,y,y)}}
// ---- The bowed line: harmonics whose brightness follows the pressure of the bow ----
// notes: [beat, length in beats, midi, loudness, portamento s]
const beat=20/FPS,hz=m=>440*2**((m-69)/12),WAVE=new Float32Array(8193);for(let i=0;i<8193;i++)WAVE[i]=sin(i*PI/4096)
function bow(name,notes,{voices=3,partials=16,vib=.0035,pan=0,send=.42,grain=.05,seed=77}={}){
  const s=stem(name,send),r=rng(seed*7919)
  for(const [b,len,midi,loud,up=.45,down=.6,from=midi] of notes){
    const t0=b*beat,t1=(b+len)*beat,i0=round(t0*RATE),i1=min(N,round((t1+down)*RATE)),f=hz(midi),g0=hz(from)
    const ph=Array.from({length:voices},()=>r()*8192),de=Array.from({length:voices},(_,v)=>1+(v-(voices-1)/2)*.0019+(r()-.5)*.0006),B=new Band();let lp=0
    for(let i=i0;i<i1;i++){
      const t=i/RATE,x=t-t0,e=ease(0,up,x)*(1-ease(t1-t0-.05,t1-t0+down,x)),p=e*(.82+.18*sin(2*PI*.31*t+midi)),v=1+vib*ease(.5,1.6,x)*sin(2*PI*(4.7+.2*sin(t))*t),w=(g0+(f-g0)*ease(0,.22,x))*v
      let l=0,q=0
      for(let k=0;k<voices;k++){
        ph[k]=(ph[k]+w*de[k]*8192/RATE)%8192;let y=0
        for(let h=1;h<=partials;h++){if(w*h>7000)break;const body=1+.9*exp(-(((w*h-118)/46)**2))+.6*exp(-(((w*h-232)/70)**2))+.35*exp(-(((w*h-420)/110)**2));y+=WAVE[(ph[k]*h&8191)]*body*pow(h,-1.15-1.5*(1-p*loud))*(h===1?.75:1)}
        const side=voices>1?(k/(voices-1)-.5)*.9:0;l+=y*(1-side);q+=y*(1+side)
      }
      const n=B.run(r()*2-1,w*6,3)*grain*p,g=p*loud*.105/voices*1.6
      put(s,i,(l*g+n*g*4)*(1-pan),(q*g+n*g*4)*(1+pan))
    }
  }
}
// ---- A hall: eight delays that feed each other ----
function hall(L,R,{time=2.6,damp=3800,pre=.021}={}){
  const len=[1423,1687,1931,2221,2539,2791,3067,3461].map(x=>round(x*1.31)),D=len.map(n=>new Float32Array(n)),g=len.map(n=>pow(10,-3*n/RATE/time)),lp=new Float64Array(8),k=pole(damp),hp=pole(140),P=round(pre*RATE),oL=new Float32Array(N),oR=new Float32Array(N),y=new Float64Array(8);let a=0,b=0
  for(let i=0;i<N;i++){
    let x=i>=P?L[i-P]:0,z=i>=P?R[i-P]:0;a+=hp*(x-a);b+=hp*(z-b);x-=a;z-=b;let sum=0
    for(let j=0;j<8;j++){const o=D[j][i%len[j]];lp[j]+=k*(o-lp[j]);y[j]=lp[j]*g[j];sum+=y[j]}
    for(let j=0;j<8;j++)D[j][i%len[j]]=y[j]-sum*.25+(j&1?z:x)*.35
    oL[i]=y[0]+y[2]-y[4]+y[6];oR[i]=y[1]-y[3]+y[5]+y[7]
  }
  return [oL,oR]
}

// ==== The film ==== (times come from the plan of cuts, so sound and picture cannot drift apart)
const S=Object.fromEntries(cuts.map(c=>[c.name,{from:at(c.from),to:at(c.from+c.n)}])),E=Object.fromEntries(Object.entries(events).map(([k,v])=>[k,Array.isArray(v)?v.map(at):at(v)]))
function starter(c,f){const s=stem('fanale');const r=rng(5);let a=0,b=0,q=0;for(let i=round(c*RATE);i<round((f+.08)*RATE);i++){const t=i/RATE,x=t-c,load=.5+.5*sin(2*PI*8.4*x),g=ease(0,.04,x)*(1-ease(f,f+.08,t)),n=r()*2-1;a+=pole(1100)*(n-a);b+=2*PI*(150+70*(1-load)+45*a)/RATE;q+=pole(1500)*(.5*sin(b)+.3*sin(2.03*b)+.35*n*load-q);put(s,i,q*g*(.2+.22*load),q*g*(.2+.22*load))}hit('fanale','engage',c,{gain:.3,pitch:1.1})}
const parts={
  // 1 Silence, wind. A relay, a filament, a starter, eight cylinders.
  fanale(){
    const {from,to}=S.fanale,k=E.lamp,c=E.crank,f=E.fire
    noise('alba',from,S.castello.from,t=>({g:.034*ease(from,from+.9,t),f:340+70*sin(t*.9)+40*sin(t*2.1),q:1.1}),.35)
    hit('fanale','lever',k,{gain:.55,pan:-.12,pitch:.8,send:.45});hit('fanale','actuator',k+.006,{gain:.13,pan:-.1,pitch:1.4,send:.4})
    const s=stem('fanale');for(let i=round(k*RATE);i<round(to*RATE);i++){const t=i/RATE,y=(sin(2*PI*120*t)+.4*sin(2*PI*240*t)+.2*sin(2*PI*360*t))*.006*ease(k,k+.5,t)*(1-ease(f,f+.4,t));put(s,i,y,y)}
    starter(c,f)
    motor('fanale',{car:9,from:f,to,rpm:env([[f,300],[f+.12,1500],[f+.3,2500],[f+.85,880],[to,780]]),gas:env([[f,.4],[f+.16,.8],[f+.4,.1],[to,.06]]),level:env([[f,.2],[f+.1,1.5],[to,1.15]]),pan:-.05},.3)
  },
  // 2 A truck comes up out of the light and takes the whole picture.
  erba(){
    const {from,to}=S.erba,p=E.truck
    motor('erba',{car:13,from,to:to+.06,rpm:env([[from,1750],[p,2250],[to,2400]]),gas:.8,speed:15,gear:2,level:t=>2.2/(1+(abs(t-p-.35)*15/8)**1.35),pan:t=>clamp((t-p)*.8,-.35,.7),pitch:t=>1-.03*tanh((t-p-.3)*4),air:t=>mix(1500,9000,ease(from,p+.2,t))},.22)
    grains('erba',from,to,t=>60+240*ease(p-.3,p+.2,t),r=>({f:2600+4200*r(),q:1.2,ms:4+12*r(),g:.012+.03*r()*r(),pan:.2+(r()-.5)*1.5}),.2)
    noise('erba',p-.1,to,t=>({g:.3*ease(p-.1,to,t),f:520,q:.8,pan:.2}),.2)
  },
  // 3 The summit. Wind, a bus far below, the low line begins.
  castello(){
    const {from,to}=S.castello
    noise('vento',from-.02,to,t=>({g:.11*ease(from-.02,from+.5,t)*(1+.35*sin(t*1.7)),f:330+90*sin(t*.9)+50*sin(t*2.3),q:1.7,f2:380+80*sin(t*1.1)}),.5)
    motor('lontano',{car:12,from:from+.3,to,rpm:env([[from,1500],[to,1700]]),gas:.6,speed:9,level:env([[from+.3,0],[from+1.5,.055],[to,.07]]),air:520,pan:.2},.7)
  },
  // 4 Rain on the glass. The wiper is the clock of the film.
  vetro(){
    const {from,to}=S.vetro,stroke=t=>{for(const w of E.wiper){const x=(t-w)/.8333;if(x>=0&&x<1)return x}return 0}
    drop('tuono',from,{f0:70,f1:31,ms:520,g:.34,send:.6})
    motor('vetro',{car:5,from,to,rpm:t=>2350+30*sin(t*3.1),gas:.35,speed:17,gear:3,inside:1,wet:1,rain:1,blade:stroke,level:1.5},.16)
    // (the relay that makes the blade rest: it lets go, and takes hold again just before the next stroke)
    hit('gomma','lever',E.rest-.01,{gain:.2,pan:-.2,pitch:1.5,low:5200,send:.15});hit('gomma','actuator',E.wiper[1]-.07,{gain:.13,pan:-.2,pitch:1.35,low:5200,send:.15})
    for(const w of [...E.wiper,to]){
      if(w<to){noise('gomma',w,w+.44,t=>{const x=(t-w)/.42;return {g:.16*sin(PI*clamp(x))*(1+.35*sin(t*417)),f:900+900*x,q:2.4,pan:mix(.35,-.45,x)}},.1);noise('gomma',w+.44,min(to,w+.84),t=>{const x=(t-w-.44)/.4;return {g:.1*sin(PI*clamp(x))*(1+.35*sin(t*389)),f:1500-700*x,q:2.6,pan:mix(-.45,.35,x)}},.1)}
      hit('gomma','thud',w-.004,{gain:.36,pan:.1,pitch:.8,low:1800,send:.2});hit('gomma','lever',w,{gain:.16,pan:.12,pitch:.7,send:.2});drop('gomma',w,{f0:92,f1:52,ms:90,g:.26});if(w<to)hit('gomma','thud',w+.415,{gain:.2,pan:-.4,pitch:.95,low:1500})
    }
  },
  // 5 The world on its head: drops from the leaves, then the tire.
  pozza(){
    const {from,to}=S.pozza,w=E.tire
    // (the leaf touches the water: hardly a sound, and the drops hold their breath)
    drop('gocce',E.leaf,{f0:640,f1:410,ms:26,g:.05,send:.6});noise('gocce',E.leaf,E.leaf+.05,t=>({g:.05*exp(-(t-E.leaf)*70),f:2600,q:1.2}),.5)
    grains('gocce',from+.12,w-.1,t=>t>E.leaf-.35&&t<E.leaf+.7?1.2:6.5,r=>({tone:1,f:900+1500*r(),bend:-.5,ms:16+22*r(),g:.03+.05*r(),pan:(r()-.5)*1.3}),.5)
    noise('aria',from,to,t=>({g:.02,f:520+120*sin(t*1.3),q:.9}),.3)
    motor('arriva',{car:14,from,to,rpm:env([[from,1500],[w,1950],[to,2100]]),gas:.55,speed:18,wet:1,spray:env([[from,.4],[w,1],[w+.4,.3]]),level:t=>1.5/(1+(abs(t-w)*22/4.5)**1.7),pan:t=>clamp((t-w)*2.4,-.85,.85),pitch:t=>1-.055*tanh((t-w)*7),air:t=>mix(9000,2600,ease(w-.7,w-.1,t)<.5?1:0)},.12)
    for(const [d,g] of [[0,1],[.15,.8]]){
      drop('schizzo',w+d,{f0:120,f1:44,ms:120,g:.5*g});noise('schizzo',w+d,w+d+.9,t=>{const x=t-w-d;return {g:g*1.15*exp(-x*7.5)*min(1,x*90),f:2600*exp(-x*3)+500,q:.6,pan:.1+x*.4}},.25);noise('schizzo',w+d,w+d+.35,t=>{const x=t-w-d;return {g:g*.9*exp(-x*14)*min(1,x*200),f:5200,q:.5}},.2)
    }
    grains('schizzo',w+.12,to,t=>260*exp(-(t-w)*2.1),r=>({tone:r()<.4,f:1300+3400*r(),bend:-.2,ms:4+10*r(),g:.035+.07*r()*r(),pan:(r()-.5)*1.7}),.3)
  },
  // 6 A tire on wet leaves, so near that nothing else is there.
  gomma(){
    const {from,to}=S.gomma
    motor('gomma2',{car:0,from,to,rpm:env([[from,2600],[to,3900]]),gas:.9,speed:14,gear:2,wet:1,spray:.8,level:1.2,pan:-.15},.1)
    noise('gomma2',from,to,t=>({g:.62*(1+.3*sin(t*2*PI*13)),f:1500+500*sin(t*9),q:.6,pan:-.1}),.08);noise('gomma2',from,to,t=>({g:.36,f:5200,q:.7,pan:.2}),.05)
  },
  // 7 The car has gone, the leaves come after it.
  scia(){
    const {from,to}=S.scia,p=E.pass
    motor('scia',{car:7,from,to,rpm:env([[from,5600],[p+.5,6900],[to,7100]]),gas:1,speed:44,gear:4,level:t=>2.1/(1+(abs(t-p)*44/7)**1.35),pan:t=>clamp((t-p)*1.9,-.9,.75),pitch:t=>1-.125*tanh((t-p)*5.5),air:t=>t<p?mix(3000,12000,clamp(1+(t-p)*1.4)):mix(12000,1500,ease(p,p+1.6,t))},.2)
    noise('scia',p-.05,to,t=>{const x=t-p;return {g:.75*exp(-max(0,x)*2.6)*ease(-.05,.05,x),f:420+700*exp(-max(0,x)*4),q:.7,pan:clamp(x*.8,-.5,.5)}},.3)
    grains('foglie',p-.02,to+.12,t=>{const x=t-p;return 900*ease(0,.12,x)*exp(-max(0,x-.12)*.95)},r=>({f:2300+5200*r(),q:1.1,ms:5+17*r(),g:.05+.11*r()*r(),pan:(r()-.5)*1.7}),.25)
  },
  // 8 The line: motors that breathe, two relays, a third.
  griglia(){
    const {from,to}=S.griglia,go=E.relay
    for(const [car,pan,base,ph] of [[1,-.5,1050,0],[9,.45,700,.4],[15,.05,1180,.7],[2,.7,900,.15]])motor('griglia',{car,from,to:go+.02,rpm:t=>{const x=(t-from+ph)%.8333;return base*(1+2.3*ease(0,.13,x)*(1-ease(.18,.6,x)))+ease(go-.5,go,t)*2600},gas:t=>{const x=(t-from+ph)%.8333;return max(x<.18?.85:.05,ease(go-.5,go-.2,t))},level:.62,pan},.22)
    for(const t of E.lights??[]){hit('rele','lever',t,{gain:.5,pan:0,pitch:.86,send:.35});hit('rele','actuator',t+.004,{gain:.16,pitch:1.3,send:.35})}
    hit('rele','lever',go,{gain:.8,pitch:.74,send:.4});hit('rele','engage',go+.012,{gain:.5,pitch:.8,send:.3})
  },
  // 9 The wheel lets go.
  ruota(){
    const {from,to}=S.ruota
    motor('ruota',{car:1,from,to,rpm:env([[from,5200],[from+.12,7300],[to,7900]]),gas:1,speed:lin([[from,8],[to,24]]),gear:1,slip:.8,level:1.35,pan:.1},.12)
    noise('ruota',from,to,t=>({g:.36*(1+.5*sin(t*2*PI*57)),f:1050+240*(t-from),q:4.5,f2:1090+200*(t-from)}),.12);drop('ruota',from,{f0:110,f1:44,ms:140,g:.55})
  },
  // 10 Inside. Two hands on a rim, and the next gear.
  posto(){
    const {from,to}=S.posto,g=from+.44
    hit('dentro','engage',from,{gain:.5,pitch:.92});drop('dentro',from,{f0:100,f1:46,ms:110,g:.42})
    motor('posto',{car:2,from,to,rpm:env([[from,5250],[g,7050],[g+.1,4950],[to,5500]]),gas:t=>t>g-.01&&t<g+.09?.04:.95,speed:34,gear:t=>t<g+.05?2:3,inside:1,level:1.3,air:4300},.06)
    hit('posto','lever',g+.015,{gain:.42,pan:.2,pitch:.9});hit('posto','engage',g+.085,{gain:.6,pan:.1,pitch:.96});drop('posto',g+.085,{f0:88,f1:50,ms:80,g:.22})
    noise('posto',from,to,t=>({g:.26+.07*sin(t*9.7)*sin(t*3.1),f:560+90*sin(t*2.2),q:.8,pan:-.2}),.05)
  },
  // 11 Somebody grows in the mirror.
  specchio(){
    const {from,to}=S.specchio
    hit('dentro','engage',from,{gain:.5,pitch:.85});drop('dentro',from,{f0:96,f1:46,ms:110,g:.4})
    motor('dentro',{car:2,from,to,rpm:env([[from,4300],[to,5900]]),gas:.85,speed:40,gear:3,inside:1,level:1.05,air:3200},.05)
    motor('rivale',{car:15,from,to,rpm:env([[from,5200],[to,8200]]),gas:1,speed:0,level:env([[from,.1],[to,1.45]]),pan:env([[from,-.75],[to,-.3]]),pitch:1.01,air:env([[from,600],[to,4200]])},.1)
    noise('specchio',from,to,t=>({g:.3+.08*sin(t*9.7)*sin(t*3.1),f:640+90*sin(t*2.2),q:.8,pan:-.35}),.05)
  },
  // 12 The needle.
  tacho(){
    const {from,to}=S.tacho
    motor('tacho',{car:2,from,to,rpm:env([[from,5900],[to-.1,7350],[to,7300]]),gas:1,speed:48,gear:3,inside:1,level:1.5,air:6200},.08);motor('tacho',{car:15,from,to,rpm:env([[from,8200],[to,8700]]),gas:1,speed:0,level:.7,pan:-.5,air:5200},.08)
  },
  // 13 Door to door.
  duello(){
    const {from,to}=S.duello
    hit('duello','engage',from,{gain:.7,pitch:.9});hit('duello','lever',from+.006,{gain:.3});drop('duello',from,{f0:104,f1:46,ms:120,g:.55})
    motor('duello',{car:2,from,to,rpm:env([[from,5200],[to,6900]]),gas:1,speed:52,gear:4,slip:.3,level:1.25,pan:.35},.12);motor('duello',{car:4,from,to,rpm:env([[from,2700],[to,2900]]),gas:.4,speed:22,level:env([[from,.2],[to,1.6]]),pan:-.55,pitch:1.05},.12)
    noise('duello',from+.1,to,t=>{const x=(t-from-.1)/(to-from-.1);return {g:.5*ease(0,.3,x)*(1+.5*sin(t*2*PI*61)),f:980+260*x,q:5,pan:0,f2:1010+240*x}},.15) // (tires that no longer hold)
  },
  // 14 Nothing. A ringing ear, one piece of glass.
  schianto(){
    const {from,to}=S.schianto
    drop('botto',from-.012,{f0:150,f1:30,ms:210,g:.95,send:.5});hit('botto','engage',from-.012,{gain:.9,pitch:.6,send:.5});noise('botto',from-.012,from+.09,t=>({g:1.5*exp(-(t-from+.012)*46),f:1900,q:.5}),.6)
    const s=stem('orecchio',.2);for(let i=round(from*RATE);i<round((to+.3)*RATE);i++){const t=i/RATE,x=t-from,g=.0085*ease(.02,.5,x)*(1-ease(to-from-1.2,to-from+.2,x)),y=sin(2*PI*3960*t)*g;put(s,i,y,y*.7)}
    for(const [d,f,g,p] of [[.86,4310,.045,-.4],[1.32,5920,.03,.5],[1.39,7130,.018,.55],[2.18,3480,.036,.15],[2.24,5210,.02,.2]])grains('vetri',from+d,from+d+.0001,()=>1e5,()=>({tone:1,f,ms:150,g,pan:p}),.8,round(f))
  },
  // 15 Snow. An electric car leaves; only the tires are heard.
  coda(){
    const {from,to}=S.coda
    motor('coda',{car:8,from,to,rpm:env([[from,3300],[to,3600]]),gas:.3,speed:15,level:env([[from,.7],[from+1.4,.3],[to,.02]]),pan:env([[from,0],[to,.12]]),pitch:.97,air:env([[from,2600],[to,320]])},.3)
    noise('neve',from-.2,to,t=>({g:.055+.025*sin(t*1.9)*sin(t*.7),f:410+140*sin(t*.83),q:1.5,f2:470+120*sin(t*.61)}),.35)
    noise('neve',from,to,t=>({g:.2*exp(-(t-from)*1.1),f:900,q:.8}),.2)
    grains('neve',from,to,()=>130,r=>({f:5200+3600*r(),q:.9,ms:2+3*r(),g:.006+.008*r(),pan:(r()-.5)*1.8}),.1)
  },
  // 16 The blade.
  lama(){
    const {from,to}=S.lama,rough=rng(99),p=E.plow;let jag=0
    const near=t=>1/(1+(abs(t-p-.15)*15/9)**1.3)
    motor('lama',{car:11,from,to,rpm:env([[from,1500],[to,1850]]),gas:.9,speed:12,level:t=>.35+1.7*near(t),pan:env([[from,.35],[to,-.1]])},.15)
    noise('lama',from,to,t=>{jag+=(rough()-.5-jag)*.05;return {g:(.34+.5*abs(jag)*6)*(.25+1.1*near(t)),f:1250+420*jag*4+130*sin(t*31),q:4.2,f2:1890+300*jag*4,pan:-.2}},.22)
    noise('lama',from,to,t=>({g:.55*(.2+near(t)),f:190+30*sin(t*17),q:1.2,pan:-.1}),.1);noise('lama',from,to,t=>({g:.42*(.15+near(t))*(1+.4*sin(t*7.3)),f:4600+900*sin(t*3.7),q:.7,pan:-.45}),.2)
    for(let t=from+.13;t<to;t+=.09+.21*rough())hit('lama',rough()<.5?'stone':'rail',t,{gain:.05+.1*rough(),pan:-.3,pitch:.5+.3*rough(),low:3000,send:.3})
  },
  // 17 The truck comes; the world slows down round it and stands. Then the name.
  titolo(){
    const {from,to}=S.neve,z=E.still,t=E.title
    motor('arrivo',{car:10,from,to:z+.05,rpm:env([[from,2300],[z,2200]]),gas:.7,speed:18,gear:3,level:t=>1.5/(1+(abs(t-z+.2)*16/9)**1.3)*(1-ease(z-.35,z,t)),pitch:env([[from,1],[from+1.3,1],[z,.32]]),air:env([[from,1600],[z-.8,9000],[z,900]])},.2)
    noise('neve',from,to,t=>({g:(.05+.2*ease(from,z-.5,t)*(1-ease(z-.5,z,t)))*(1-ease(to-.5,to,t)),f:420+110*sin(t*.8),q:1.4,f2:470+90*sin(t*.67)}),.35)
    grains('neve',from,to-.2,()=>130,r=>({f:5200+3600*r(),q:.9,ms:2+3*r(),g:.006+.008*r(),pan:(r()-.5)*1.8}),.1)
    drop('titolo',t,{f0:86,f1:36.7,ms:520,g:.62,send:.3});hit('titolo','thud',t,{gain:.3,pitch:.62,low:900,send:.6});hit('titolo','lever',t,{gain:.12,pitch:.6,send:.6})
  },
  // The one low line. It begins on the summit, climbs through rain and race, stops for the crash, and comes home in major.
  linea(){
    const b=s=>s/beat,k=b(S.castello.from),v=b(S.vetro.from),p=b(S.pozza.from),c=b(S.gomma.from),g=b(S.griglia.from),u=b(S.ruota.from),m=b(S.specchio.from),d=b(S.duello.from),r=b(S.schianto.from),q=b(S.coda.from),l=b(S.lama.from),n=b(S.neve.from),z=b(at(LENGTH)),ti=b(E.title)
    bow('linea',[[k+.5,v-k-.5,38,.6,1.3,.5],[v,p-v,36,.55,.3,.3,38],[p,c-p,38,.5,.4,.4,36],[c,g-c,41,.66,.3,.35,38],[g,u-g,43,.62,.3,.25,41],[u,m-u,45,.74,.15,.2,43],[m,d-m,46,.78,.2,.2,45],[d,r-d-.03,50,.9,.2,.01,46]],{partials:18})
    bow('linea',[[k+.5,v-k-.5,26,.42,1.4,.5],[v,p-v,24,.42,.3,.3],[p,c-p,26,.36,.4,.4],[c,g-c,29,.46,.4,.4],[g,u-g,31,.46,.4,.3],[u,r-u-.03,34,.6,.3,.01]],{voices:2,partials:22,seed:31})
    bow('linea',[[q+1,l-q-1,38,.42,1.6,.7],[l,n-l,43,.62,.5,.5,38],[n,z-n-1.1,38,.72,.35,1.3,43]],{partials:16,seed:5})
    bow('linea',[[l,n-l,31,.46,.6,.5],[n,z-n-1.1,26,.5,.2,1.3]],{voices:2,partials:20,seed:41})
    bow('sopra',[[k+2.2,v-k-2.2,57,.3,1.2,.6],[l,n-l,59,.3,.9,.7],[n,z-n-1.3,57,.34,.6,1.4,59],[ti,z-ti-1.2,66,.26,.9,1.4],[ti,z-ti-1.2,62,.26,.7,1.4]],{vib:.0045,partials:12,send:.7,seed:9})
  }
}
export function mixdown(only){
  for(const k of Object.keys(parts))if(!only||only.includes(k))parts[k]()
  const L=new Float32Array(N),R=new Float32Array(N),sL=new Float32Array(N),sR=new Float32Array(N),sums={}
  // The silence of the crash: everything that began before it ends with it.
  const hush=S.schianto.from,back=S.coda.from-.25,free=/^(botto|orecchio|vetri)$/
  for(const [k,s] of Object.entries(stems)){let e=0;for(let i=0;i<N;i++){const t=i/RATE;if(!free.test(k)&&t>hush-.004&&t<back){s.L[i]*=1-ease(hush-.004,hush+.004,t);s.R[i]*=1-ease(hush-.004,hush+.004,t)}L[i]+=s.L[i];R[i]+=s.R[i];sL[i]+=s.L[i]*s.send;sR[i]+=s.R[i]*s.send;e+=s.L[i]**2+s.R[i]**2}sums[k]=+(10*Math.log10(e/N/2+1e-12)).toFixed(1)}
  // (the hall falls silent with it, but for what belongs to the crash)
  const dry=[sL.slice(),sR.slice()];for(let i=round(hush*RATE);i<N;i++){const t=i/RATE,g=1-ease(hush,hush+.01,t)+ease(back,back+.4,t);void g}
  const [hL,hR]=hall(dry[0],dry[1])
  for(let i=0;i<N;i++){const t=i/RATE,g=t>hush&&t<back?mix(1,.42,ease(hush,hush+.2,t)):1;L[i]+=hL[i]*g;R[i]+=hR[i]*g}
  // A limiter that looks 3 ms ahead, and the end.
  const gain=1.0,ceil=.86,look=round(.003*RATE);let e=1,peak=0,pw=0;const need=new Float32Array(N);let w=1;for(let i=N-1;i>=0;i--){const a=gain*max(abs(L[i]),abs(R[i]));w=min(1,w+1/look*.5,ceil/max(.001,a));need[i]=w}
  const rel=1-exp(-1/(.12*RATE));for(let i=0;i<N;i++){const t=i/RATE,f=ease(0,.02,t)*(1-ease(SEC-.35,SEC-.02,t));e=min(need[i],e+(1-e)*rel);L[i]*=gain*e*f;R[i]*=gain*e*f;peak=max(peak,abs(L[i]),abs(R[i]));pw+=L[i]**2+R[i]**2}
  return {L,R,stats:{seconds:+(N/RATE).toFixed(3),peak:+(20*Math.log10(peak)).toFixed(1),rms:+(10*Math.log10(pw/2/N)).toFixed(1),stems:sums}}
}
export function wav({L,R}){const b=Buffer.alloc(44+L.length*4);b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(RATE,24);b.writeUInt32LE(RATE*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(L.length*4,40);for(let i=0;i<L.length;i++){b.writeInt16LE(round(clamp(L[i],-1,1)*32767),44+i*4);b.writeInt16LE(round(clamp(R[i],-1,1)*32767),46+i*4)}return b}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename)){
  const t0=Date.now(),only=process.argv.find(a=>a.startsWith('only='))?.slice(5).split(','),out=process.argv[2]?.endsWith('.wav')?process.argv[2]:'sound.wav (a trial script, not in this repository)',m=mixdown(only)
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,wav(m));fs.writeFileSync(out.replace(/wav$/,'f32'),Buffer.concat([Buffer.from(m.L.buffer),Buffer.from(m.R.buffer)]))
  console.log(out,JSON.stringify(m.stats),Math.round((Date.now()-t0)/1000)+' s')
}
