// Accordo (tuning): a steering wheel or an old controller tells the browser numbers without names. Here it is asked once, question by question, what lies
// where. Pedals may rest at 1, at -1 or, until they are touched, at 0; the small cross of a wheel is often one axis with a number for every direction:
// nothing is taken for granted, every control is watched from the question until it is let go. The answers are kept under the name of the device.
import {presa,nome} from './impugnatura.js'
import {head,hints} from './pezzi.js'
import {page} from './pagine.js'

const {abs,max,min}=Math
// What is asked, in this order. The words are for the wheel and for the pad alike. The first four are ways, the others buttons (numbers: impugnatura.js).
export const domande=[
  ['left','Steer to the left as far as you like to turn, then back to the middle'],['right','Now to the right, then back to the middle'],
  ['gas','Press the accelerator all the way, then let go'],['brake','Press the brake all the way, then let go'],
  [0,'Press the button for Select and Handbrake'],[1,'Press the button for Back and Boost'],
  [12,'Press Up on the small cross'],[13,'Press Down'],[14,'Press Left'],[15,'Press Right'],
  [5,'Press the button for Gear up'],[4,'Press the button for Gear down'],[3,'Press the button for Change view'],[2,'Press the button for Repair'],[9,'Press the button for Pause'],[8,'Press the button for Photo mode']
]
const same=(a,b)=>!!a&&!!b&&a.b===b.b&&a.a===b.a&&(a.v===b.v)&&(a.f===undefined||Math.sign(a.f-a.r)===Math.sign(b.f-b.r))
export class Accordo{
  // ready: after every answer; moved: how far the control is pushed just now, for the bar on the page.
  constructor(id,ready=()=>{},moved=()=>{}){
    Object.assign(this,{id,ready,moved,map:{},n:0,base:null,way:0,was:presa.maps[id]})
    delete presa.maps[id] // (while it is asked its buttons do nothing else)
  }
  cancel(){if(this.was)presa.maps[this.id]=this.was}
  get question(){return domande[this.n]}
  get done(){return this.n>=domande.length}
  begin(p,now){
    // What answered the last question is let go first; a control that stays where it is may do so.
    this.home??=[...p.axes]
    if(now-(this.since??-9e9)<1500&&p.axes.some((v,i)=>abs(v-this.home[i])>.2))return
    this.base=[...p.axes];this.low=[...p.axes];this.high=[...p.axes];this.last=[...p.axes];this.quiet=now
    this.down=p.buttons.map(b=>(b?.value??0)>.5);this.got=null
  }
  next(){this.n++;this.base=null;this.way=0;this.ready(this)}
  skip(){if(!this.done)this.next()}
  previous(){if(this.n){this.n--;delete this.map[this.question[0]];this.base=null;this.ready(this)}}
  // One look at the device (input.js, in every picture).
  look(list,now){
    if(this.done)return
    const p=[...list??[]].find(p=>p?.connected&&p.id===this.id);if(!p)return
    if(!this.base){this.begin(p,now);return}
    const [what]=this.question,way=typeof what==='string',A=p.axes
    let best=-1,far=.34
    for(let i=0;i<A.length;i++){
      this.low[i]=min(this.low[i],A[i]);this.high[i]=max(this.high[i],A[i])
      if(abs(A[i]-this.last[i])>.02){this.last[i]=A[i];this.quiet=now}
      const d=this.high[i]-this.low[i];if(d>far){far=d;best=i}
    }
    // (what the bar on the page shows)
    const at=best<0?0:min(1,abs(A[best]-this.base[best])/max(.35,far));if(at!==this.way)this.moved(this.way=at)
    // A button, for the pedals too: some pads have nothing else.
    for(let i=0;i<p.buttons.length;i++){
      const on=(p.buttons[i]?.value??0)>.5
      if(!on){this.down[i]=false;continue}
      if(this.down[i])continue
      this.down[i]=true
      if(best<0||!way)return this.take(what,{b:i},now)
    }
    if(best<0)return
    const rest=A[best],top=abs(this.low[best]-rest)>abs(this.high[best]-rest)?this.low[best]:this.high[best]
    if(way){
      // A way counts when it has come back and stands still: then both ends are known.
      if(now-this.quiet<320||abs(top-rest)<.34)return
      // (for the second side of the wheel the middle is known: whoever turns past it on the way back has not pressed anything)
      return this.take(what,{a:best,r:rest,f:top},now)
    }
    // A direction of the cross, or a trigger that is an axis: where it stands while it is held.
    const v=A[best],from=this.base[best]
    if(now-this.quiet<70||abs(v-from)<.34)return
    this.take(what,abs(from)>1.05||abs(v)<.95?{a:best,v}:{a:best,r:from,f:v},now)
  }
  // The answer. The same control once more means: my device has nothing for this.
  take(what,s,now){
    const way=s.a!=null&&typeof what==='string'
    const used=Object.keys(this.map).some(k=>same(this.map[k],s))
    if(what==='right'&&this.map.left&&s.a===this.map.left.a&&s.a!=null){s.r=this.map.left.r=(s.r+this.map.left.r)/2;if((s.f-s.r)*(this.map.left.f-s.r)>0){this.base=null;return}} // (the same side again)
    else if(used){if(typeof what==='number')this.next();else this.base=null;return}
    this.map[what]=s;if(way)this.home[s.a]=s.r
    this.since=now;this.next()
  }
  // Without steering it is no controller; without a cross the wheel itself walks through the menus.
  keep(){if(!this.map.left||!this.map.right)return false;presa.learn(this.id,this.map);return true}
}
export const accordoPagina=(a,top)=>page('settingsPage accordoPage','<section class="sheet">'+head(nome(a.id),'Set up controller')+
  '<p class="domanda">'+(a.question?.[1]??'')+'</p><i class="corsa" aria-hidden="true"></i><p class="detail">'+(a.n+1)+' of '+domande.length+(a.n>5?'. If yours has none, press one you have already used.':'')+'</p></section>',
  hints(['accordo-skip','Leave out','S'],...(a.n?[['accordo-prev','Previous','←']]:[]),['back','Cancel','Esc']),top)
