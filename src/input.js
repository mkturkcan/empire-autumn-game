import {clamp} from './route.js'
import {TouchDeck,tilt} from './touch.js'
import {Feedback} from './feedback.js'
import {impugna} from './pulsanti.js'

const commands={
  Escape:'pause',KeyP:'photo',KeyH:'hud',KeyC:'camera',KeyV:'pilot',
  KeyM:'sound',KeyN:'next',KeyG:'horn',KeyF:'full',KeyR:'recover',KeyX:'upshift',KeyZ:'downshift'
}
const directions={
  ArrowLeft:'left',ArrowRight:'right',ArrowUp:'throttle',ArrowDown:'brake',
  KeyW:'throttle',KeyS:'brake',KeyA:'left',KeyD:'right',Space:'hand',
  KeyQ:'lookLeft',KeyE:'lookRight',KeyB:'back',ShiftLeft:'boost',ShiftRight:'boost',KeyJ:'boost'
}
const menuKeys=new Set(['KeyG','Enter','Equal','Minus','NumpadAdd','NumpadSubtract'])
const padButtons=['Space','Escape','KeyR','KeyC',null,null,null,null,'KeyP','Escape','KeyV',null,'ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
const deadZone=x=>Math.sign(x)*clamp((Math.abs(x)-.098)/.902,0,1)
// Small movements of the stick stay small, the last third gets to full lock.
const curve=x=>x*(.52+.48*x*x)
export class Input {
  constructor(app){
    this.app=app
    this.keys=new Set()
    this.deck=new TouchDeck(app.prefs)
    this.pressed=[]
    this.pad=null
    this.feedback=new Feedback()
    this.readPads=true
    this.controller=false
    // fine: the steering comes from something that knows how far (stick,
    // slider, tilted phone), not from keys that are all or nothing.
    // horn: G, or a press on the right stick (servizio.js). honk: it was pressed since the last picture, however briefly.
    this.values={turn:0,throttle:0,brake:0,hand:0,look:0,back:0,boost:0,horn:0,fine:false}
    const unlock=()=>app.audio.start()
    addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||!app.ready||e.target?.closest?.('input,textarea,select,[contenteditable]'))return
      this.controller=false
      const code=e.code
      if(!(directions[code]||commands[code]||menuKeys.has(code)&&app.menu.page))return
      e.preventDefault()
      if(!e.repeat)unlock()
      if(app.menu.page){
        if(!e.repeat||code.startsWith('Arrow'))app.menu.key(code)
      }else if(directions[code]||code==='KeyG'){
        this.keys.add(code);if(code==='KeyG'&&!e.repeat)this.honk=1
      }else if(!e.repeat)app.action(commands[code])
    })
    addEventListener('keyup',e=>this.keys.delete(e.code))
    addEventListener('pointerdown',e=>{
      if(!app.ready)return
      this.controller=false
      unlock()
      const target=e.target.closest?.('[data-hold]')
      if(target&&!app.menu.page){
        e.preventDefault()
        this.deck.begin(e,target)
      }
    })
    // (Safari on a phone: sound may begin, and the phone be asked how it is held, when a finger is lifted, not when it comes down)
    for(const ev of ['pointerup','click'])addEventListener(ev,()=>{if(app.ready){app.audio.allow();tilt.ask()}})
    addEventListener('pointermove',e=>this.deck.move(e),{passive:true})
    for(const ev of ['pointerup','lostpointercapture','pointercancel'])addEventListener(ev,e=>this.deck.end(e.pointerId))
    addEventListener('resize',()=>this.deck.clear())
    addEventListener('gamepaddisconnected',()=>{this.pad=null;this.pressed=[];this.feedback.attach(null)})
    addEventListener('blur',()=>this.clear())
    addEventListener('contextmenu',e=>{if(e.target.closest?.('#touch'))e.preventDefault()})
  }
  clear(){
    this.feedback.stop()
    this.keys.clear()
    this.deck.clear()
    const v=this.values
    v.turn=v.throttle=v.brake=v.hand=v.look=v.back=v.boost=0
    v.fine=false
  }
  read(){
    const {app,values:v}=this
    v.turn=v.throttle=v.brake=v.hand=v.look=v.back=v.boost=0
    v.fine=false
    v.horn=this.keys.has('KeyG')||this.honk?1:0;this.honk=0
    const apply=type=>{
      if(type==='left')v.turn--
      else if(type==='right')v.turn++
      else if(type==='lookLeft')v.look--
      else if(type==='lookRight')v.look++
      else if(type)v[type]=1
    }
    let pad
    // A denied Gamepad API in an embedded browser must not block keys.
    if(this.readPads)try{pad=navigator.getGamepads?.()}catch{this.readPads=false}
    this.pad=null
    if(pad)for(const p of pad)if(p&&p.connected&&p.mapping==='standard'){
      this.pad=p;impugna(p.id)
      const val=i=>p.buttons[i]?.value||0
      for(let i=0;i<padButtons.length;i++){
        const active=val(i)>.52
        if(active&&!this.pressed[i]){
          this.controller=true
          if(app.taglio?.on&&app.taglio.kind!=='recover'){if(app.taglio.kind!=='foto'||i===9||!i&&performance.now()-app.taglio.since>900)app.taglio.skip();this.pressed[i]=true;continue} // any button ends a cut (but the one after a wreck: the hands are on the wheel; a photo finish only Start, and A after a moment)
          const tabs=app.menu.page==='settings'||app.menu.page==='garage',code=tabs&&i===4?'KeyQ':
            tabs&&i===5?'KeyE':
            app.menu.page==='photo'&&i===4?'KeyF':
            app.menu.page==='photo'&&i===5?'KeyG':
            app.prefs.gearbox&&!app.menu.page&&i===4?'KeyZ':
            app.prefs.gearbox&&!app.menu.page&&i===5?'KeyX':padButtons[i]
          if(!app.audio.ac)app.audio.start()
          if(code){
            if(app.menu.page)app.menu.key(code)
            else if(commands[code]&&i!==1)app.action(commands[code])
          }
        }
        this.pressed[i]=active
      }
      this.browse(app.menu.page?p:null)
      if(!app.menu.page){
        v.turn=curve(deadZone(p.axes[0]||0))
        v.fine=v.turn!==0
        // B is the over-boost while driving, with the automatic LB too.
        v.boost=val(1)>.5||!app.prefs.gearbox&&val(4)>.5?1:0
        v.brake=deadZone(val(6));v.throttle=deadZone(val(7))
        v.hand=val(0)
        if(val(11)>.5)v.horn=1
        v.look=deadZone(p.axes[2]||0)
        v.back=(!app.prefs.gearbox&&val(5)>.49)||(p.axes[3]||0)>.69?1:0
        if(v.throttle||v.brake||v.hand||v.look||v.back||v.boost||Math.abs(v.turn)>.06)this.controller=true
        if((v.throttle||v.brake)&&!app.audio.ac)app.audio.start()
      }
      break
    }
    this.feedback.attach(app.prefs.vibration&&this.controller&&!app.menu.page?this.pad:null)
    for(const code of this.keys){
      const way=directions[code]
      if(way==='left'||way==='right')v.fine=false
      apply(way)
    }
    this.deck.read(v)
    v.turn=clamp(v.turn,-1,1)
    v.look=clamp(v.look,-1,1)
    // Hints on an open page switch between keys and buttons at once.
    if(app.menu.page&&this.shown!==this.controller&&app.menu.page!=='lobby'){this.shown=this.controller;app.menu.build?.()}
    return v
  }
  // In a menu the left stick walks like the arrows; stick and cross repeat
  // while they are held. Whoever arrives from the race with the stick turned
  // has to let go of it first.
  browse(p){
    if(!p){this.way=null;return}
    const x=p.axes[0]||0,y=p.axes[1]||0,cross=[12,13,14,15].find(i=>p.buttons[i]?.value>.52),stick=Math.max(Math.abs(x),Math.abs(y))>.58
    const way=cross?padButtons[cross]:!stick?'':Math.abs(y)>=Math.abs(x)?y<0?'ArrowUp':'ArrowDown':x<0?'ArrowLeft':'ArrowRight',now=performance.now()
    if(this.way===null){if(!way)this.way='';return}
    if(way!==this.way){
      this.way=way;this.again=now+420
      if(way&&!cross){this.controller=true;this.app.menu.key(way)} // the cross itself is a button, see above
    }else if(way&&now>=this.again){this.again=now+(this.app.menu.page==='photo'?33:125);this.app.menu.key(way)}
  }
}
