// Comandi (controls): the keys nobody finds by himself, in the first free drive. One small plate in the lower middle at a time: the view first,
// then the wheel, looking round, the way back on the road, the photo. A plate goes when it is done, or after some seconds; what is known
// never comes back (carriera.js keeps it), and all of them together stand for less than half a minute. How to drive is taught where
// it is needed (primi.js). Afterwards one thing stays: the name of the view, for a moment, whenever it is changed.
import {nextCorner,tooFast} from './notes.js'
import {icon} from './icons.js'
import {tasto} from './pulsanti.js'

const {max,min}=Math
export const views=['Chase','Wide','Hood','Bumper','Driver’s seat']
// id, words, keys, what does it on a controller (impugnatura.js: the player may have given it another button); on a phone sign, words and the button that carries it; seconds; can: in which drives at all; when: at which moments
export const steps=[
  {id:'view',words:'Change view',keys:['C'],pads:['camera'],touch:['view','Change view','[data-do=camera]'],time:6},
  {id:'wheel',words:'Drive yourself',note:'Cruise control is on',keys:['W'],pads:['gas'],touch:['','Touch a pedal to drive yourself'],time:5,when:s=>s.autopilot},
  {id:'siren',words:'Siren',keys:['G'],pads:['horn'],time:4,can:(s,app)=>!!app.ospite?.drive.lamps},
  {id:'look',words:'Look left, right, back',keys:['Q','E','B'],pads:['look'],touch:['rear','Hold to look back','.quick [data-hold=back]'],time:4.6},
  {id:'back',words:'Back on the road, repaired',keys:['R'],pads:['recover'],touch:['pause','Repair and photo mode','[data-do=pause]'],time:4.6},
  {id:'photo',words:'Photo mode',keys:['P'],pads:['photo'],time:4},
  // (the quarter turn of telaio.js: for who drives himself, at the pace at which it works, in a car that fits across the road: under 7 t on every one)
  {id:'turn',words:'Handbrake turn',note:'While you steer, off the gas',keys:['Space'],pads:['hand'],touch:['brake','Handbrake turn','[data-hold=hand]'],time:4.8,can:s=>!!s.fisica&&s.slides&&s.car?.weight<7e3,when:s=>!s.autopilot&&s.vel>9&&s.vel<20}
]
const FIRST=1.7,GAP=.45,WHOLE=28,LATE=100

export class Comandi{
  constructor(app){this.app=app;this.now=null;this.run=null;this.clock=this.rest=this.left=this.used=this.held=this.away=0;this.shown=new Set()}
  get el(){return this.box??=document.getElementById('guida')}
  known(id){const p=this.app.progress;return p.hint('giro-'+id)>0||p.hint('seen-'+id)>1}
  learn(id){
    const p=this.app.progress
    if(!p.hint('giro-'+id))p.learned('giro-'+id)
    if(id==='view'&&!p.hint('camera'))p.learned('camera') // (the same key, once in a race: primi.js)
  }
  // Every frame of a drive; costs nothing once everything is known.
  tick(s){
    if(s.start!==this.run||s.time<this.clock){this.run=s.start;this.shown.clear();this.used=this.held=0;this.all=false;this.shut();this.rest=s.time+FIRST;this.clock=s.time}
    const {app,now}=this,dt=min(.1,s.time-this.clock);this.clock=s.time
    if(now&&this.over){if((this.left-=dt)<=0)this.shut();return}
    if(this.all||!this.el)return
    if(s.racing||s.competing||s.sfida||s.pair||app.hud.root.hidden){if(now)this.shut();return}
    // Whoever does it without being told knows it.
    const v=app.input.values
    this.held=v.look||v.back||v.orbit!=null?this.held+dt:0
    if(!s.autopilot&&s.vel>3)this.fatto('wheel')
    if(this.held>.35)this.fatto('look')
    if(v.horn&&app.ospite?.drive.lamps)this.fatto('siren')
    if(this.over)return
    const calm=this.calm(s)
    if(now){
      // A bend, a blow, a message: the plate makes room, and comes back when it is quiet.
      if(!calm){this.el.classList.remove('in');if((this.away+=dt)>5)this.shut();return}
      if(this.away){this.away=0;this.left=max(this.left,2.4)}
      this.el.classList.add('in');this.used+=dt
      if(this.mode!==this.device())this.draw()
      this.lit()
      if((this.left-=dt)<=0){this.shown.add(now.id);app.progress.learned('seen-'+now.id);this.shut()}
      return
    }
    if(s.time<this.rest||!calm||!(s.vel>3||s.time>6))return
    const open=steps.filter(k=>!this.known(k.id)&&!this.shown.has(k.id)&&(!k.can||k.can(s,app))&&(k.touch||this.device()!=='touch'))
    if(!open.length||this.used>WHOLE-4||s.time>LATE){this.all=true;return}
    const next=open.find(k=>!k.when||k.when(s,app))
    if(next)this.show(next)
  }
  // Nobody reads while a bend wants his eyes. (Cruise control finds its way through the bends by itself.)
  calm(s){
    const {app}=this
    if(app.taglio?.on||app.primi?.now||app.busy>s.time||s.wrecked||s.volo||s.scrape>.39||s.time-(app.urto?.t??-9)<3)return false
    if(s.autopilot)return true
    const c=nextCorner(s.d,max(40,s.vel*3.2))
    return !(c&&c.grade<=4)&&!tooFast(s,nextCorner(s.d))
  }
  device(){const {input}=this.app;return input.controller?'pad':this.app.hud.isTouch?.matches?'touch':'keys'}
  // (while cruise control has the car, the view makes room earlier: after five seconds somebody who waits should read how to drive)
  show(k){this.now=k;this.left=k.id==='view'&&this.app.state.autopilot&&!this.known('wheel')?3.4:k.time;this.over=false;this.away=0;this.draw();this.el.classList.add('in')}
  shut(){
    if(this.now){this.now=null;this.rest=this.clock+GAP}
    this.over=false;this.away=0
    this.box?.classList.remove('in');this.ring?.classList.remove('here');this.ring=null
  }
  draw(){
    const k=this.now,el=this.el,mode=this.mode=this.device(),t=mode==='touch'?k.touch:null,cap=c=>'<kbd>'+c+'</kbd>'
    const caps=t?t[0]?cap(icon(t[0],20)):'':(mode==='pad'?k.pads.map(tasto):k.keys).map(cap).join('')
    el.className=''
    el.innerHTML=(caps?'<span class="caps">'+caps+'</span>':'')+'<span class="what"><b>'+(t?t[1]:k.words)+'</b>'+(k.note?'<small>'+k.note+'</small>':'')+'</span>'+
      (k.id==='view'?'<span class="pips">'+views.map((_,i)=>'<i'+(i===this.app.prefs.camera?' class="on"':'')+'></i>').join('')+'</span>':'')+
      '<span class="tick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4.5 12.8 5 5L19.5 7"/></svg></span>'
    this.ring?.classList.remove('here');this.ring=t?.[2]?document.querySelector('#hud '+t[2]):null;this.ring?.classList.add('here')
  }
  // The cap of a key that is held goes down.
  lit(){
    if(this.mode!=='keys')return
    const {keys}=this.app.input,list=this.el.querySelectorAll('kbd')
    this.now.keys.forEach((k,i)=>list[i]?.classList.toggle('down',keys.has(k)||keys.has('Key'+k)))
  }
  // Done: a tick, and it goes. (R and P cover the picture at once: no plate under them.)
  fatto(id){
    const known=this.known(id)
    if(!known)this.learn(id)
    if(this.now?.id!==id||this.over)return
    if(id==='back'||id==='photo')return this.shut()
    this.lit();this.el.classList.add('in','done');this.over=true;this.left=.85
    this.app.audio?.cue?.('tap')
  }
  // The view has changed: its name, and which of the five it is.
  vista(n){
    const el=this.el,first=!this.known('view')
    if(!el||this.app.hud.root.hidden)return
    if(this.now?.id!=='view'){this.shut();this.show(steps[0])}
    if(first)this.learn('view')
    const what=el.querySelector('.what'),old=what.lastElementChild,b=document.createElement('b')
    while(what.children.length>1)what.firstElementChild.remove()
    b.textContent=views[n];b.className='new';old.className='old';what.append(b)
    el.querySelectorAll('.pips i').forEach((p,i)=>p.classList.toggle('on',i===n))
    el.classList.add('in');el.classList.toggle('done',first||el.classList.contains('done'))
    this.over=true;this.left=first?1.9:1.3
  }
}
