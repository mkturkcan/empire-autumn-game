// Primi metri (first metres): the controls, taught while they are needed. One
// short line at a time, with the keys of whatever the player holds; it goes
// away the moment he does it, and once done it never comes back. Whoever knows
// already never sees it: doing the thing before the line appears counts too.
import {nextCorner,tooFast} from './notes.js'

const {abs,max}=Math
// id, text, keys, what does it on a controller (impugnatura.js), touch; when it helps, what counts as done, from which run on
const steps=[
  {id:'go',text:'Full throttle as the lights go out',keys:['W','↑'],pads:['gas'],touch:'The tall pedal, as the lights go out',
    when:s=>s.countdown>0&&s.countdown<3.3||!s.started&&!(s.countdown>0)&&s.time>.6,done:(s,i)=>s.started&&i.throttle>.5&&s.vel>4},
  {id:'steer',text:'Steer',keys:['A','D'],pads:['steer'],touch:'Steer with your left thumb',
    when:s=>s.started&&s.runTime>2.2&&s.vel>9,done:(s,i,m)=>(m.turned+=abs(i.turn)>.25?1:0)>45},
  {id:'brake',text:'Brake when the arrow turns red',plain:'Brake before the bend',keys:['S','↓'],pads:['brake'],touch:'Arrow red? The wide pedal brakes',
    when:s=>s.vel>13&&tooFast(s,nextCorner(s.d,240)),done:(s,i,m)=>(m.braked+=i.brake>.4&&s.vel>13?1:0)>14},
  {id:'boost',text:'Boost on the straight',keys:['Shift'],pads:['boost'],touch:'Boost: the round button',
    when:s=>s.brio?.boost>.42&&s.vel>22&&s.runTime>9&&clear(s),done:s=>!!s.brio?.boosting},
  {id:'slide',from:1,text:'Tap in a tight bend to slide',keys:['Space'],pads:['hand'],touch:'Tap the handbrake in a tight bend to slide',
    when:s=>{const c=s.vel>12&&s.vel<30&&nextCorner(s.d,60);return !!c&&c.radius<60&&c.turn>50},done:s=>s.drift>.6&&s.brio?.angle>9},
  // (only in a storm, raffica.js)
  {id:'wind',text:'Gusts: steer against the wind',keys:['A','D'],pads:['steer'],touch:'Gusts: steer against the wind',
    when:s=>abs(s.wind||0)>.45&&s.vel>15,done:(s,i,m)=>(m.held+=abs(s.wind||0)>.35&&i.turn*s.wind<-.1?1:0)>30},
  {id:'camera',from:2,text:'Another view',keys:['C'],pads:['camera'],touch:'',
    when:s=>s.runTime>12&&s.vel>15&&clear(s),done:(s,i,m)=>m.view!==m.view0}
]
const clear=s=>{const c=nextCorner(s.d,110);return !c||c.radius>160}
const SHOW=6.5,PAUSE=2.6

export class Primi{
  constructor(app){this.app=app;this.memo={turned:0,braked:0,held:0,view:0,view0:0};this.now=null;this.until=this.rest=0;this.shown=new Set();this.run=null}
  // Every frame while driving; costs nothing once everything is known.
  tick(s,input){
    const {progress:p,prefs}=this.app
    if(this.all||s.pair||s.autopilot||s.finished||s.wrecked)return this.now&&this.drop(false,s)
    const m=this.memo
    // A new run: what was not understood last time may come again.
    if(s.start!==this.run||s.time<this.clock){this.run=s.start;this.shown.clear();m.turned=0;m.view0=prefs.camera;if(this.now)this.drop(false,s)}
    this.clock=s.time;m.view=prefs.camera
    // A notice of damage stands in the same place and goes first (hud.js): the hint makes room at once and comes back when the notice has gone.
    const warned=!!this.app.hud?.announce
    if(warned&&this.now){const h=this.now;this.drop(false,s);this.shown.delete(h.id)}
    let left=0
    for(const h of steps){
      if(p.hint(h.id))continue
      left++
      if(h.done(s,input,m)){p.learned(h.id);if(this.now===h)this.drop(true,s);continue}
      if(this.now||s.time<this.rest||this.shown.has(h.id)||p.data.runs<(h.from||0)||!h.when(s))continue
      // One message on the screen at a time: race news first, then the hint.
      if(warned||this.app.busy>s.time||this.app.comandi?.now)continue
      const touch=matchMedia('(pointer:coarse)').matches&&!this.app.input.controller
      this.shown.add(h.id)
      if(touch&&!h.touch)continue
      this.now=h;this.until=s.time+SHOW
      s.event('hint',{id:h.id,text:h.plain&&!prefs.paceNotes?h.plain:touch?h.touch:h.text,keys:touch?[]:h.keys,pads:touch?[]:h.pads,done:false})
    }
    if(!left)this.all=true
    if(this.now&&s.time>this.until&&!(this.now.id==='go'&&!s.started))this.drop(false,s)
  }
  drop(done,s){
    const h=this.now
    this.now=null;this.rest=s.time+PAUSE
    s.event('hint',{id:h.id,text:h.text,keys:h.keys,pads:h.pads,done:true,good:done})
  }
}
