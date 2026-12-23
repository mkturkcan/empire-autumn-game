// Scuola (school): the first drive on a phone or a tablet. First a choice: steer with a slider, with two buttons or by turning the phone. Then every
// control is tried once where it lies. The rest of the picture goes darker, a ring shows the place, a thumb shows the movement, and the line goes when it has
// been done; nothing runs by the clock but the two lines that only give names. Until the tall pedal is held for the first time the car keeps an easy pace by
// itself, so that there is nothing to do but steer. In a race the lights wait. "Skip" ends it for good, Settings, Touch begins it again.
import {icon} from './icons.js'
import {tilt} from './touch.js'
import {clamp} from './route.js'

const {abs,min}=Math,EASY=13
const phone='<svg class="fono" viewBox="0 0 64 44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="8" width="54" height="28" rx="5.5"/><path d="M10 19v6" stroke-linecap="round"/><path d="M21 27c4-8 18-8 22 0" stroke-linecap="round" opacity=".55"/></svg>'
const ways=[
  ['Slider','Slide your thumb left and right','<span class="arte pista"><i></i><u></u></span>'],
  ['Two buttons','Hold the left or the right one','<span class="arte tasti">'+icon('left',24)+icon('arrow',24)+'</span>'],
  ['Tilt','Turn the phone like a wheel','<span class="arte giro">'+phone+'</span>']
]
// The line that asks somebody with an upright phone to turn it.
const upright=()=>globalThis.innerHeight>globalThis.innerWidth
// on: what the ring lies round; show: how the thumb moves; done: 0..1, how far this has been learned; list: names instead of something to do
const lessons={
  turn:{words:'Turn the phone sideways',note:'The road is wider that way',art:phone,other:'Stay upright',done:()=>upright()?0:1},
  steer:{on:p=>p.steering===1?['[data-hold=left]','[data-hold=right]']:p.steering===2?[]:['.handSlide'],show:p=>['slide','both',''][p.steering],
    words:p=>['Slide to steer','Hold left or right to steer','Turn the phone like a wheel'][p.steering],note:'Both ways, once',art:p=>p.steering===2?phone:'',
    done(v,m,dt){if(v.turn<-.3)m.a=min(.5,(m.a||0)+dt);if(v.turn>.3)m.b=min(.5,(m.b||0)+dt);return (m.a||0)+(m.b||0)}},
  gas:{on:()=>['[data-hold=throttle]'],show:()=>'press',words:'Hold the tall pedal to drive',note:'Slide your thumb down for less power',done(v,m,dt){if(v.throttle>.05)m.a=(m.a||0)+dt/1.3;return m.a||0}},
  brake:{on:()=>['[data-hold=brake]'],show:()=>'press',words:'The wide pedal brakes',note:'Hold it at a stop to reverse',done(v,m,dt){if(v.brake>.05)m.a=(m.a||0)+dt/.5;return m.a||0}},
  round:{on:()=>['[data-hold=boost]','[data-hold=hand]'],time:6,list:[['boost','Boost'],['brake','Handbrake, to slide']],done(v,m){if(v.boost)m.a=.5;if(v.hand)m.b=.5;return (m.a||0)+(m.b||0)}},
  top:{on:()=>['.quick'],time:7,list:[['rear','Hold to look back'],['view','Change the view'],['volume','Sound'],['pause','Menu, repair, photos']],done:(v,m)=>v.back||m.tapped?1:0}
}
const order=['turn','steer','gas','brake','round','top']
// The hints of primi.js and comandi.js that say the same.
const learns={steer:['steer','giro-wheel'],gas:['go'],brake:['brake'],round:['boost'],top:['giro-view','giro-look','giro-back']}
const chevrons='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 12 6-6 6 6M6 18.5l6-6 6 6"/></svg>'

export class Scuola{
  constructor(app){this.app=app;this.on=false;this.now=null;this.since=0;this.memo={}}
  get known(){return this.app.progress.hint('scuola')>0}
  get touch(){const {hud,input}=this.app;return !!hud.isTouch?.matches&&!input.controller}
  // Every callback of the screen: does it have to begin?
  watch(s,now){
    const {app}=this
    if(this.on||this.known&&!this.asked||!this.touch||app.menu.page||app.inviting||app.sigla?.on||app.taglio?.on||app.prologo||s.pair||s.finished||app.hud.root.hidden){if(!this.on)this.since=0;return}
    this.since||=now
    if(now-this.since>(this.asked?250:1100))this.begin()
  }
  // Settings, Touch: once more.
  again(){this.asked=true;this.since=0}
  begin(){
    const {app}=this,root=app.hud.root
    this.on=true;this.asked=false;this.list=order.filter(k=>k!=='turn'||upright());this.at=-1;this.now=null
    this.box??=this.build(root)
    this.box.hidden=false;this.choose()
    app.primi.now&&app.primi.drop(false,app.state);app.comandi.shut()
  }
  build(root){
    const box=document.createElement('div');box.id='scuola';box.setAttribute('role','dialog');box.setAttribute('aria-label','Touch controls')
    box.innerHTML='<div class="anello"><i class="pollice"></i></div>'+
      '<div class="lavagna" role="status"><span class="art"></span><span class="what"><b></b><small></small><span class="voci"></span></span><span class="tick"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4.5 12.8 5 5L19.5 7"/></svg></span><i class="corsa"></i></div>'+
      '<div class="scelta"><h2>How do you want to steer?</h2><div>'+ways.map(([name,line,art],i)=>'<button type="button" data-way="'+i+'">'+art+'<b>'+name+'</b><small>'+line+'</small></button>').join('')+'</div><p>You can change it later under Settings, Touch.</p></div>'+
      '<button type="button" class="salta">Skip</button>'
    box.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return
      if(b.dataset.way!=null)this.pick(+b.dataset.way)
      else if(b.classList.contains('salta'))this.end(false)
      else if(b.classList.contains('altro'))this.next()
    })
    root.append(box)
    this.el={ring:box.querySelector('.anello'),plate:box.querySelector('.lavagna'),art:box.querySelector('.art'),words:box.querySelector('.what b'),note:box.querySelector('.what small'),voci:box.querySelector('.voci'),bar:box.querySelector('.corsa')}
    addEventListener('resize',()=>{if(this.on)this.place()})
    // (the buttons of the top row answer to a click, which no drive hears of)
    root.querySelector('.quick')?.addEventListener('click',()=>{this.memo.tapped=true},true)
    return box
  }
  choose(){this.box.dataset.step='scelta';this.now=null;for(const b of this.box.querySelectorAll('[data-way]'))b.classList.toggle('chosen',+b.dataset.way===this.app.prefs.steering)}
  pick(way){
    const {app}=this,s=app.state
    app.prefs.steering=way;app.applyPrefs();app.save();app.audio.cue?.('confirm')
    if(way===2){tilt.asked=false;tilt.ask();this.felt=0} // (an iPhone asks only from within a click)
    // From here on the player steers. The car goes its easy pace alone, on the road that is his; on the grid it stands anyway.
    if(!s.racing&&!s.competing){s.autopilot=false;s.passing=null;s.lezione=this.pace;s.assist==='off'||(s.calm=0)}
    this.next()
  }
  pace=(c,s)=>c.throttle>.02||c.brake>.02||c.hand?c:{...c,throttle:clamp(.13+(EASY-s.vel)*.2,0,.5),brake:s.vel>EASY+5?.22:0}
  next(){
    const {app}=this,k=this.list[++this.at]
    if(this.now==='gas')app.state.lezione=null // (the pedal is his)
    if(!k)return this.end(true)
    if(this.now){const p=app.progress;for(const id of learns[this.now]||[])if(!p.hint(id))p.learned(id)}
    const l=lessons[k],p=app.prefs,{el}=this,of=v=>typeof v==='function'?v(p):v
    this.now=k;this.memo={};this.over=0;this.left=l.time||0;this.box.dataset.step=k
    el.art.innerHTML=of(l.art)||'';el.words.textContent=of(l.words)||'';el.note.textContent=l.note||''
    el.voci.innerHTML=(l.list||[]).map(([pic,name])=>'<span>'+(pic==='boost'?chevrons:icon(pic,20))+name+'</span>').join('')+(l.other?'<button type="button" class="altro">'+l.other+'</button>':'')
    el.ring.dataset.show=l.show?.(p)||'';el.plate.classList.remove('done');el.bar.style.transform='scaleX(0)'
    this.target=(l.on?.(p)||[]).map(q=>app.hud.root.querySelector(q)).filter(Boolean)
    this.place()
  }
  // The ring lies round everything that the line speaks of.
  place(){
    const r=this.el?.ring;if(!r)return
    const list=(this.target||[]).map(e=>e.getBoundingClientRect()).filter(b=>b.width)
    r.classList.toggle('in',list.length>0);if(!list.length)return
    const o=this.box.getBoundingClientRect(),x=Math.min(...list.map(b=>b.left))-o.left,y=Math.min(...list.map(b=>b.top))-o.top,X=Math.max(...list.map(b=>b.right))-o.left,Y=Math.max(...list.map(b=>b.bottom))-o.top
    const round=list.length>1||this.now==='steer'||this.now==='top'?(Y-y)/2+7:parseFloat(getComputedStyle(this.target[0]).borderRadius)+7||18
    Object.assign(r.style,{left:x-7+'px',top:y-7+'px',width:X-x+14+'px',height:Y-y+14+'px',borderRadius:round+'px'})
  }
  // Every frame of the drive. True: it has the word, nobody else gives hints.
  tick(s,v){
    if(!this.on)return false
    const {app,box,el}=this,dt=min(.1,Math.max(0,s.time-(this.clock??s.time)));this.clock=s.time
    if(s.pair||s.finished||!this.touch){this.end(false);return false}
    if(!s.racing&&!s.competing&&this.at>=0&&this.list.indexOf('gas')>=this.at&&!s.lezione&&!s.wrecked){s.autopilot=false;s.lezione=this.pace} // (another drive has begun meanwhile)
    // After a blow the picture belongs to the wreck, and in a menu to the menu.
    const away=!!(app.taglio?.on||s.wrecked||s.volo);if(away!==this.away)box.classList.toggle('away',this.away=away)
    if(away||!this.now)return true
    // A phone that never says how it is held: the slider after all.
    if(this.now==='steer'&&app.prefs.steering===2){
      if(tilt.seen){const f=el.art.firstElementChild;if(f)f.style.rotate=(tilt.lean*57.3).toFixed(1)+'deg'}
      else if(tilt.denied||(this.felt=(this.felt||0)+dt)>4){
        app.prefs.steering=0;app.applyPrefs();app.save();this.at--;this.next();el.note.textContent='This browser does not say how the phone is held';return true
      }
    }
    const l=lessons[this.now]
    if(this.over){if((this.over-=dt)<=0)this.next();return true}
    let p=l.done(v,this.memo,dt)
    box.classList.toggle('tocca',!!(v.throttle||v.brake||abs(v.turn)>.05||v.boost||v.hand||v.back))
    if(l.time){this.left-=dt;if(this.left<=0)p=1}
    el.bar.style.transform='scaleX('+(l.time?Math.max(p,1-this.left/l.time):clamp(p,0,1)).toFixed(3)+')'
    if(p>=.999){el.plate.classList.add('done');this.over=.75;app.audio.cue?.('tap')}
    return true
  }
  end(all){
    const {app}=this,p=app.progress
    this.on=false;this.now=null;this.asked=false;this.since=0;app.state.lezione=null
    if(this.box){this.box.hidden=true;this.box.dataset.step=''}
    if(!p.hint('scuola'))p.learned('scuola')
    // What has been tried here is known, and who skips it does not want to be told how to steer: primi.js and comandi.js keep the rest (the slide in a tight
    // bend, the gusts of a storm, the views).
    for(const id of all?Object.values(learns).flat():[...learns.steer,...learns.gas,...learns.brake])if(!p.hint(id))p.learned(id)
  }
}
