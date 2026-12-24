import {clamp} from './route.js'
import {TouchDeck,tilt} from './touch.js'
import {Feedback} from './feedback.js'
import {impugna} from './pulsanti.js'
import {presa,COUNT} from './impugnatura.js'
import {avvisa} from './avviso.js'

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
const deadZone=(x,rest=.098)=>Math.sign(x)*clamp((Math.abs(x)-rest)/(1-rest),0,1)
// How far a stick may lie beside its middle and still count as let go, and what it does from there: small movements stay small, the last third gets to
// full lock (Settings, Controller).
const rests=[.045,.098,.2],curves=[x=>x*(.3+.7*x*x),x=>x*(.52+.48*x*x),x=>x*(.84+.16*x*x)],strengths=[0,.5,1]
const {PI,abs,atan2,hypot}=Math
// What a press does while driving: the names of App.action. The others are held, and read as long as they are.
const pressed=new Set(['camera','recover','photo','pause','pilot','hud','sound','previous','next'])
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
    // orbit: where the camera shall stand round the car, in radians from behind it; null when nobody asks (chase views only).
    this.values={turn:0,throttle:0,brake:0,hand:0,look:0,back:0,boost:0,horn:0,fine:false,orbit:null}
    this.moment=0
    const unlock=()=>app.audio.start()
    addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||!app.ready||e.target?.closest?.('input,textarea,select,[contenteditable]'))return
      this.hold(false)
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
      this.hold(false)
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
    // The mouse comes back as soon as it is moved (hold hides it).
    addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&(e.movementX||e.movementY))globalThis.document?.documentElement?.classList?.remove('nomouse')},{passive:true})
    // Pulled out, or its battery is empty: the drive waits. Plugged in: the hints change at once.
    presa.plugged=(p,on,mine)=>{
      if(on){if(app.ready&&(p.mapping==='standard'||presa.maps[p.id]))this.hold(true);return}
      if(!mine)return
      this.pad=null;this.pressed=[];this.feedback.attach(null)
      const driving=app.ready&&!app.menu.page&&this.controller&&!app.state?.pair&&!app.taglio?.on
      this.clear();this.hold(false)
      if(driving)app.action('pause')
    }
    if(presa.raw)this.hold(true) // (the title cards were chosen with it, invito.js)
    addEventListener('blur',()=>this.clear())
    addEventListener('contextmenu',e=>{if(e.target.closest?.('#touch'))e.preventDefault()})
  }
  clear(){
    this.feedback.stop()
    this.keys.clear()
    this.deck.clear()
    const v=this.values
    v.turn=v.throttle=v.brake=v.hand=v.look=v.back=v.boost=0
    v.fine=false;v.orbit=null
  }
  // A controller is in the player's hands, or no longer: hints, touch controls and the mouse follow (html.mano: stile.css, controls.css).
  hold(on){
    if(on)globalThis.document?.documentElement?.classList?.add('nomouse')
    if(this.controller===on)return
    this.controller=on;globalThis.document?.documentElement?.classList?.toggle('mano',on)
  }
  // One press of a button.
  press(k){
    const {app}=this,tabs=app.menu.page==='settings'||app.menu.page==='garage',photo=app.menu.page==='photo'
    if(app.taglio?.on&&app.taglio.kind!=='recover'){if(app.taglio.kind!=='foto'||k===9||!k&&performance.now()-app.taglio.since>900)app.taglio.skip();return} // any button ends a cut (but the one after a wreck: the hands are on the pedals there, X for repair counts at once)
    if(!app.audio.ac)app.audio.start()
    if(app.menu.page){
      if(app.menu.button?.(k))return
      const code=tabs&&k===4?'KeyQ':tabs&&k===5?'KeyE':photo&&k===4?'KeyF':photo&&k===5?'KeyG':padButtons[k]
      if(code)app.menu.key(code)
      return
    }
    const manual=!!app.prefs.gearbox
    for(const f of presa.at(k)){
      if(pressed.has(f))app.action(f)
      else if(manual&&(f==='up'||f==='down'))app.action(f+'shift')
    }
  }
  read(){
    const {app,values:v}=this
    v.turn=v.throttle=v.brake=v.hand=v.look=v.back=v.boost=0
    v.fine=false;v.orbit=null
    v.horn=this.keys.has('KeyG')||this.honk?1:0;this.honk=0
    const apply=type=>{
      if(type==='left')v.turn--
      else if(type==='right')v.turn++
      else if(type==='lookLeft')v.look--
      else if(type==='lookRight')v.look++
      else if(type)v[type]=1
    }
    // A denied Gamepad API in an embedded browser must not block keys.
    let g=null,list=null
    if(this.readPads)try{list=navigator.getGamepads?.()}catch{this.readPads=false}
    const now=performance.now(),dt=Math.min(.1,(now-this.moment)/1e3);this.moment=now
    if(list)g=presa.look(list,now)
    this.pad=g?.raw??null
    // A device that nobody knows yet was used: once per visit it is said where it can be set up. While that is being done, its page watches it itself.
    if(app.menu.accordo)app.menu.accordo.look(list,now)
    else if(presa.strange&&!this.told){this.told=true;avvisa('New controller','Set it up once in Settings, Controller','pad',6)}
    if(g){
      const F=g.force,p=app.prefs,manual=!!p.gearbox;impugna(this.pad.id)
      for(let k=0;k<COUNT;k++){
        const active=F[k]>(k<17?.52:.72),fresh=active&&!this.pressed[k]
        this.pressed[k]=active
        if(!fresh)continue
        this.hold(true)
        if(app.menu.listen?.(k)){this.way=null;continue} // (the page that gives a button another function waits for one)
        if(k<17||!app.menu.page&&!app.taglio?.on)this.press(k)
      }
      if(!app.menu.waiting)this.browse(app.menu.page?g:null)
      if(app.menu.page)this.stroll(g,dt)
      else{
        const rest=rests[p.padDead]??rests[1],x=g.level('right')-g.level('left'),[lx,ly]=g.glance
        // (a wheel is no thumb: it says exactly what it means)
        v.turn=g.wheel?clamp(x,-1,1):(curves[p.padSteer]??curves[1])(deadZone(x,rest))
        v.fine=v.turn!==0
        // With the automatic the gear buttons are free: one more for the boost, and one to look back.
        v.boost=g.level('boost')>.5||!manual&&g.level('down')>.5?1:0
        v.brake=deadZone(g.level('brake'));v.throttle=deadZone(g.level('gas'))
        v.hand=g.level('hand')
        if(g.level('horn')>.5)v.horn=1
        v.back=!manual&&g.level('up')>.49?1:0
        const far=hypot(lx,ly),strong=deadZone(Math.min(1,far),.16)
        if((p.camera||0)<2){
          // Behind the car the stick points to where the camera looks: aside, back, and everything between. A light push is a glance.
          if(strong){const w=atan2(lx,-ly),k=clamp((abs(w)-1.75)/.7,0,1);v.orbit=w*(strong+(1-strong)*k)}
        }else{v.look=deadZone(lx,.14);if(ly>.69)v.back=1}
        if(v.throttle||v.brake||v.hand||v.look||v.back||v.boost||v.orbit!==null||abs(v.turn)>.06)this.hold(true)
        if((v.throttle||v.brake)&&!app.audio.ac)app.audio.start()
      }
    }
    this.feedback.gain=strengths[app.prefs.vibration]??1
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
  // has to let go of it first. (In the photo mode the sticks move the camera, and a steering wheel lies where it lies: only its cross walks there, if it has one.)
  browse(g){
    if(!g){this.way=null;return}
    const x=g.axes[0],y=g.axes[1],cross=[12,13,14,15].find(i=>g.force[i]>.52),stick=!(g.wheel&&(!g.fitted||g.fitted[12]))&&this.app.menu.page!=='photo'&&Math.max(abs(x),abs(y))>.58
    const way=cross?padButtons[cross]:!stick?'':abs(y)>=abs(x)?y<0?'ArrowUp':'ArrowDown':x<0?'ArrowLeft':'ArrowRight',now=performance.now()
    if(this.way===null){if(!way)this.way='';return}
    if(way!==this.way){
      this.way=way;this.again=now+420
      if(way&&!cross){this.hold(true);this.app.menu.key(way)} // the cross itself is a button, see above
    }else if(way&&now>=this.again){this.again=now+125;if(!this.app.menu.button?.(cross,true))this.app.menu.key(way)}
  }
  // The camera of the photo mode and of the garage goes with the sticks and the triggers, as far as they are pushed (menu.js).
  stroll(g,dt){
    const d=i=>{const x=deadZone(g.axes[i],.13);return x*(.35+.65*x*x)},s=[d(0),d(1),d(2),d(3),deadZone(g.force[7],.06)-deadZone(g.force[6],.06)]
    if(s.some(x=>x)&&this.app.menu.stroll?.(s,dt))this.hold(true)
  }
}
