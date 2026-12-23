// Trombe • horns, and the siren of the trooper (servizio.js says when). Oscillators only, like everything else in here: reeds driven into a horn that has its
// own two ringing notes. Nothing exists until somebody presses the key for the first time, and what is silent is taken off the graph again.
import {modelOf} from './fleet.js'

const {max,min,sin,PI}=Math
// The notes of a horn in Hz, the notes of its bell, how loud, how rough. Two reeds a third apart, as most cars have them; three pipes on air for the trucks.
const voci={
  '0':[[415,523],[980,2300],.2,3],'1':[[440,554],[1100,2600],.2,3.4],'2':[[392,494],[820,1900],.19,2.4],
  coupe:[[349,440],[900,2150],.2,3],hauler:[[330,415],[800,2000],.22,3.4],summit:[[349,440],[900,2200],.2,3],
  trooper:[[311,392],[760,1900],.22,4],rally:[[466,587],[1250,2700],.18,3],volta:[[392,494,587],[950,2100],.15,1.6],
  fast69:[[277,349],[690,1650],.21,2.6],ridge:[[349,440],[850,2000],.2,3],
  plow:[[155.6,196,233.1],[520,1240],.3,5],bus:[[185,233.1,277.2],[600,1400],.26,4.4],
  farm:[[329],[760,1750],.18,2],fire:[[164.8,207.7],[540,1300],.27,4.6],hyper:[[466,554],[1200,2700],.18,3.2],roadster:[[415,494],[1050,2400],.18,2.8],
  trillium:[[415,523],[1050,2300],.18,2.6],shale:[[311,392],[800,1900],.21,3],keuka:[[392,494],[1000,2200],.18,2.6],suv:[[415,494],[980,2200],.19,3],
  crew:[[330,392],[780,1950],.22,3.4],wagon:[[440,523],[1000,2250],.18,2.8],berlina:[[392,494],[950,2150],.18,2.8],breakneck:[[415,520],[1100,2400],.18,2.7]
}
const curva=k=>{const c=new Float32Array(513);for(let i=0;i<513;i++)c[i]=Math.tanh((i/256-1)*k)/Math.tanh(k);return c}
export class Trombe{
  constructor(ac,dest){this.ac=ac;this.dest=dest;this.horn=this.siren=this.bell=null;this.turn=0}
  // notes: oscillators into a horn. out.gain is what is moved.
  #tubo(notes,types,[a,b],drive){
    const ac=this.ac,pre=ac.createGain(),shape=ac.createWaveShaper(),out=ac.createGain(),chain=[]
    pre.gain.value=.8/notes.length;shape.curve=curva(drive);out.gain.value=0
    const osc=notes.map((hz,i)=>{const o=ac.createOscillator();o.type=types[i%types.length];o.frequency.value=hz;o.detune.value=(i%2?5:-4);o.connect(pre);o.start();return o})
    for(const [type,hz,q,db] of [['highpass',a*.42,.7,0],['peaking',a,1.5,9],['peaking',b,1.9,7],['lowpass',b*2.1,.7,0]]){
      const f=ac.createBiquadFilter();f.type=type;f.frequency.value=hz;f.Q.value=q;f.gain.value=db;chain.push(f)
    }
    pre.connect(shape);let last=shape;for(const f of chain){last.connect(f);last=f}
    last.connect(out);out.connect(this.dest)
    return {osc,out,level:0,till:0,end(){for(const o of osc)o.stop();for(const n of [pre,shape,...chain,out])n.disconnect()}}
  }
  #muovi(v,level,seconds){
    if(!v||v.level===level)return
    v.level=level;v.out.gain.setTargetAtTime(level,this.ac.currentTime,seconds);if(!level)v.till=this.ac.currentTime+max(1.2,seconds*5)
  }
  update(s){
    const t=this.ac.currentTime,file=modelOf(s.carId).file
    // ---- the horn
    if(s.clacson){
      const [notes,bell,level,drive]=voci[file]??voci[0]
      if(this.horn&&this.horn.file!==file){this.horn.end();this.horn=null}
      if(!this.horn){this.horn=this.#tubo(notes,['sawtooth','square'],bell,drive);this.horn.file=file}
      this.#muovi(this.horn,level,file==='plow'||file==='bus'?.028:.009)
    }else this.#muovi(this.horn,0,.026)
    // ---- the siren: a wail that climbs in under two seconds and takes three to come down, or the yelp, three times a second
    if(s.sirena&&file==='fire')this.#pompa(s,t)
    else if(s.sirena){
      this.siren??=this.#tubo([700,700],['sawtooth','square'],[1150,2500],3.6)
      const dt=min(.1,max(0,t-(this.at??t)));this.at=t
      this.turn=(this.turn+dt*(s.sirena===2?3.1:.205))%1
      const p=this.turn,up=s.sirena===2?.45:.36,w=p<up?sin(p/up*PI/2):.5+.5*Math.cos((p-up)/(1-up)*PI)
      for(const [i,o] of this.siren.osc.entries())o.frequency.setTargetAtTime(640*(1530/640)**w*(i?1.004:1),t,.011)
      this.#muovi(this.siren,.17,.03)
    }else{
      // (a rotor of twenty pounds runs on for some seconds after the switch)
      if(this.siren?.rotore){this.giro=max(0,(this.giro||0)-.1*min(.1,max(0,t-(this.at??t))));this.at=t;this.#fischio(t);this.#muovi(this.siren,0,1.3)}
      else{this.#muovi(this.siren,0,.05);this.at=undefined}
      this.#muovi(this.bell,0,.4)
    }
    for(const k of ['horn','siren','bell'])if(this[k]&&!this[k].level&&t>this[k].till){this[k].end();this[k]=null}
  }
  // The siren of 1952: a motor drives a rotor with twelve holes, so the note climbs from nothing in four seconds, the driver lets go, it falls for six, he steps on
  // it again. The second press leaves the siren alone and rings the bell on the running board, two strokes and a pause.
  #fischio(t){for(const [i,o] of this.siren.osc.entries())o.frequency.setTargetAtTime(max(30,(1-(1-this.giro)**1.7)*(i===1?1.5:1)*690+30),t,.03)}
  #pompa(s,t){
    const dt=min(.1,max(0,t-(this.at??t)));this.at=t
    if(this.siren&&!this.siren.rotore){this.siren.end();this.siren=null}
    if(s.sirena===1){
      if(!this.siren){this.siren=this.#tubo([90,135,92],['sawtooth','triangle','square'],[620,1500],2.4);this.siren.rotore=true;this.giro=0;this.passo=0}
      this.passo=(this.passo+dt/9.5)%1
      this.giro=min(1,max(0,this.giro+dt*(this.passo<.42?.36*(1.08-this.giro)*2:-.105)))
      this.#fischio(t);this.#muovi(this.siren,.19,.25);this.#muovi(this.bell,0,.4)
    }else{
      if(this.siren){this.giro=max(0,(this.giro||0)-.1*dt);this.#fischio(t);this.#muovi(this.siren,0,1.3)}
      this.bell??=this.#campana()
      this.#muovi(this.bell,.2,.01)
      this.colpo=(this.colpo??1)+dt/1.5
      if(this.colpo>=1){this.colpo%=1;for(const [q,k] of [[0,1],[.36,.8]])this.bell.batti(t+q,k)}
    }
  }
  // A bell: five notes that are no harmonics of each other, each dies away in its own time.
  #campana(){
    const ac=this.ac,out=ac.createGain(),notes=[[523,.5,2.6],[1046,1,1.9],[1254,.72,1.5],[1571,.5,1],[2093,.42,.75],[2990,.22,.4]].map(([hz,k,s])=>{
      const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=hz;g.gain.value=0;o.connect(g);g.connect(out);o.start();return {o,g,k,s}})
    out.gain.value=0;out.connect(this.dest)
    return {osc:notes.map(n=>n.o),out,level:0,till:0,batti(at,k){for(const n of notes){n.g.gain.cancelScheduledValues(at);n.g.gain.setTargetAtTime(.32*n.k*k,at,.0015);n.g.gain.setTargetAtTime(0,at+.012,n.s/3.2)}},
      end(){for(const n of notes){n.o.stop();n.o.disconnect();n.g.disconnect()}out.disconnect()}}
  }
  clear(){for(const k of ['horn','siren','bell'])if(this[k]){this[k].end();this[k]=null}}
}
