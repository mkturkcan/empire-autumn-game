// Impugnatura (grip): whatever the player holds, read as one controller. The browser knows the common ones and puts their buttons into one order
// ("standard"). A steering wheel or an old pad comes as numbers without names: accordo.js asks once which is which, and from then on it is a controller
// like the others. On top lies the table that says which button does what; the player can change it (leve.js). The game asks here for functions, never
// for buttons, and so do the hints on the screen.
import {avvisa} from './avviso.js'

const {abs,hypot,max,min}=Math
const KEY='empire-autumn-pad'
// The controls of a controller, one number each: 0 to 16 the buttons in the browser's order, then the two sticks, each of their four directions.
export const nomi=['A','B','X','Y','LB','RB','LT','RT','View','Menu','Left stick press','Right stick press','D-pad up','D-pad down','D-pad left','D-pad right','Home',
  'Left stick left','Left stick right','Left stick up','Left stick down','Right stick left','Right stick right','Right stick up','Right stick down']
export const COUNT=nomi.length
// What can be done while driving, and the control it has until the player says otherwise. The names are those of App.action, where there is one.
export const funzioni={left:17,right:18,gas:7,brake:6,hand:0,boost:1,down:4,up:5,camera:3,recover:2,photo:8,pause:9,pilot:10,horn:11,hud:12,sound:13,previous:14,next:15}
export const words={left:'Steer left',right:'Steer right',gas:'Accelerate',brake:'Brake, reverse',hand:'Handbrake',boost:'Boost',down:'Gear down',up:'Gear up',camera:'Change view',recover:'Repair',photo:'Photo mode',pause:'Pause',pilot:'Cruise control',horn:'Horn, siren',hud:'Display on, off',sound:'Sound on, off',previous:'Previous song',next:'Next song'}
// With the automatic the two gear buttons are free for something else.
export const wordOf=(f,manual)=>manual?words[f]:{down:'Boost, second button',up:'Look back'}[f]??words[f]

const wheels=/wheel|driving force|\bg(25|27|29|920|923)\b|\bt(80|128|150|248|300|500|818|-?gt)\b|\btmx\b|\bts-?(pc|xw)\b|fanatec|\bcsl\b|clubsport|moza|simagic|simucube/i
const known=[[/0ce6|0df2|dualsense/i,'DualSense'],[/05c4|09cc|0ba0|dualshock/i,'DualShock 4'],[/2009|pro controller/i,'Switch Pro Controller'],[/2006|2007|200e|joy-?con/i,'Joy-Con'],[/045e|xbox|xinput/i,'Xbox controller']]
// The name of a device as a person would say it: the browsers write the maker's numbers and the word STANDARD into it.
export function nome(id=''){
  const own=!wheels.test(id)&&known.find(([re])=>re.test(id))?.[1]
  return own||id.replace(/\((?=[^)]*(vendor|standard|product))[^)]*\)|\bvendor:?.*$|\b(extended|standard) gamepad\b|^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/gi,'').replace(/\s+/g,' ').trim().slice(0,40)||'Controller'
}
// One control of a device without names: a button, a way of an axis from where it rests to where it ends, or one place of an axis (the small cross of a wheel).
export const forza=(p,s)=>!s?0:s.b!=null?p.buttons[s.b]?.value||0:s.v!=null?+(abs((p.axes[s.a]??9)-s.v)<.12):max(0,min(1,((p.axes[s.a]||0)-s.r)/(s.f-s.r)))

export class Impugnatura{
  raw=null       // what the browser hands out, for the motors in it
  strange=null   // a device without names that was just used
  unknown=null   // the last one of those: its name, for the row in the settings
  axes=[0,0,0,0]
  force=new Float64Array(COUNT)
  seen=new Map()
  constructor(store=null){
    this.store=store;this.maps={};this.table={...funzioni}
    try{
      const d=JSON.parse(store?.getItem(KEY)||'{}')
      if(d.maps&&typeof d.maps==='object')this.maps=d.maps
      for(const f in funzioni)if(Number.isInteger(d.table?.[f])&&d.table[f]>=0&&d.table[f]<COUNT)this.table[f]=d.table[f]
    }catch{}
  }
  save(){try{this.store?.setItem(KEY,JSON.stringify({maps:this.maps,table:this.table}))}catch{}}
  // Several can be connected (and some keyboards say they are one): the one that moved last is the one that is held.
  look(list,now=globalThis.performance?.now?.()??0){
    let pick=null,when=-1;this.strange=null
    for(const p of list??[]){
      if(!p?.connected||!p.buttons)continue
      const named=p.mapping==='standard',map=named?null:this.maps[p.id]
      let memo=this.seen.get(p.index),h=7,down=0
      p.buttons.forEach((b,i)=>{if((b?.value??0)>.5){h=h*31+i|0;down++}})
      p.axes?.forEach((x,i)=>{const q=Math.round((x||0)*2.4);if(q)h=h*37+i*8+q|0})
      if(!memo)this.seen.set(p.index,memo={h,at:0,down})
      if(memo.h!==h){memo.h=h;memo.at=now||1}
      if(!named&&!map){if(down>memo.down){this.strange=p;this.unknown=p.id}memo.down=down;continue}
      if(!named)this.unknown=p.id // (one that is set up already may be set up again)
      memo.down=down
      if(memo.at>when){pick=p;when=memo.at}
    }
    this.raw=pick;this.last=pick?.index??this.last
    if(!pick){this.force.fill(0);this.axes.fill(0);return null}
    const F=this.force,A=this.axes,map=pick.mapping==='standard'?null:this.maps[pick.id]
    this.fitted=map // (pulsanti.js: its buttons have numbers, no names)
    if(map){
      for(let i=0;i<17;i++)F[i]=forza(pick,map[i])
      F[7]=max(F[7],forza(pick,map.gas));F[6]=max(F[6],forza(pick,map.brake))
      A[0]=forza(pick,map.right)-forza(pick,map.left);A[1]=A[2]=A[3]=0
    }else{
      for(let i=0;i<17;i++)F[i]=pick.buttons[i]?.value||0
      for(let i=0;i<4;i++)A[i]=pick.axes?.[i]||0
    }
    for(let i=0;i<4;i++){F[17+2*i]=max(0,-A[i]);F[18+2*i]=max(0,A[i])}
    this.wheel=wheels.test(pick.id)
    return this
  }
  level(f){return this.force[this.table[f]]}
  at(k){return Object.keys(funzioni).filter(f=>this.table[f]===k)}
  // The stick that does not steer looks round.
  get glance(){const s=this.table.left,free=s>=21&&s<=22?0:2;return [this.axes[free],this.axes[free+1]]}
  // What a hint calls it. look: the whole stick; steer: likewise, where a stick steers.
  tasto(f){
    const m=this.fitted
    if(m){
      const k=this.table[f==='steer'?'left':f]
      if(this.wheel&&(k===17||k===18))return f==='steer'?'Wheel':k===17?'Wheel left':'Wheel right'
      if(f==='steer')return 'Left stick'
      if(k===7&&m.gas||k===6&&m.brake)return k===7?'Accelerator':'Brake pedal'
      if(m[k]?.b!=null)return 'Button '+(m[k].b+1)
    }
    if(f==='look'){const s=this.table.left;return s>=21&&s<=22?'Left stick':'Right stick'}
    if(f==='steer'){const s=this.table.left;return s>=17?s<21?'Left stick':'Right stick':nomi[s]+' '+nomi[this.table.right]}
    return nomi[this.table[f]]??f
  }
  // Another control for a function. Two functions on one button would both happen: the one that had it gets the old one of the other.
  give(f,k){
    const old=this.table[f],had=this.at(k).filter(g=>g!==f)
    if(old===k)return null
    this.table[f]=k;for(const g of had)this.table[g]=old
    this.save();return had[0]??null
  }
  get changed(){return Object.keys(funzioni).some(f=>this.table[f]!==funzioni[f])}
  plain(){this.table={...funzioni};this.save()}
  learn(id,map){this.maps[id]=map;this.save()}
  forget(id){delete this.maps[id];this.save()}
}
const store=(()=>{try{return globalThis.localStorage??null}catch{return null}})()
export const presa=new Impugnatura(store)

// Plugged in, pulled out: said once, on every page, also before the game is there.
globalThis.addEventListener?.('gamepadconnected',e=>{
  const p=e.gamepad;if(!p)return
  const ready=p.mapping==='standard'||presa.maps[p.id]
  if(ready)avvisa(nome(p.id),'Connected','pad')
  presa.plugged?.(p,true)
})
globalThis.addEventListener?.('gamepaddisconnected',e=>{
  const p=e.gamepad,mine=!!p&&(presa.raw?.index===p.index||presa.last===p.index)
  presa.seen.delete(p?.index)
  if(mine)avvisa(nome(p.id),'Disconnected','pad')
  presa.plugged?.(p,false,mine)
})
