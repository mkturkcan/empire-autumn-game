// Ospite (guest). A featured drive (invito.js) is a guest in the game: its
// weather, its light and its car stand in the place of the player's own for this
// one drive and nothing of it is kept. What the player has chosen waits in
// `kept`: that is what main.js saves (proprie), and it comes back with the first
// thing that is not a featured drive.
import {routeName,real,clamp} from './route.js'
import {builds,stock,cleanOrder} from './officina.js'
import {invito,nextDrive,drove} from './invito.js'

const wait=ms=>new Promise(r=>setTimeout(r,ms)),still=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// A picture that never comes (a hidden tab draws none) does not hold anything up.
const picture=()=>Promise.race([new Promise(r=>requestAnimationFrame(r)),wait(250)])
export const proprie=app=>app.ospite?{...app.prefs,...app.ospite.kept}:app.prefs
// Before the scene is made, or when the drive begins on a road that stands already.
export function ospita(app,drive){
  const p=app.prefs,kept=app.ospite?.kept??{sky:p.sky,weather:p.weather,car:p.car},own=builds.find(b=>b.name===drive.order)
  app.ospite={drive,kept,order:cleanOrder({...stock(drive.car),...own?.o},drive.car)}
  p.sky=drive.sky;p.weather=drive.weather;p.car=drive.car
  app.journey.guest=true
}
// The guest leaves: the player's own car, weather and light.
export async function congeda(app){
  const o=app.ospite
  if(!o)return
  app.ospite=null;app.journey.guest=false;app.state.calm=0
  Object.assign(app.prefs,o.kept)
  if(o.kept.car!==app.state.carId)await app.select(o.kept.car)
  else app.applyDesign()
  app.applyPrefs();app.save()
}
// Which buttons end it: whatever begins something else, and the garage, where the player's own car stands.
export const ends=name=>/^(quick|nextThing|raceNow|trialNow|driveNow|travelNow|siteNow|bookmarkNow|freeNow|courseRace|courseTrial|garage|lobby|race|trial|routes|events|title)$|^event-/.test(name)
// The drive begins, under the picture of its card (invito.open): car and weather in place, the scenery there, a few pictures drawn, then the
// picture goes and the car rolls already. Cruise control has it until the player touches a pedal or the wheel (drive.js).
export async function parti(app,drive=invito.chosen){
  const s=app.state,{game}=app
  if(app.ospite?.drive!==drive){
    ospita(app,drive)
    if(drive.car!==s.carId)await app.select(drive.car);else app.applyDesign()
  }
  drove(drive)
  const begin=()=>{app.ospite.begins=true;try{app.restart(drive.d,'drive')}finally{app.ospite.begins=false}}
  begin()
  const there=app.menu.arrived?.(drive.d)
  app.menu.heading=null
  if(there){await there;game.force=true}
  for(let i=0;i<40;i++){await picture();if(i>5&&!game.late&&!game.force)break}
  if(app.ospite?.drive!==drive)return // (the player went on already)
  s.calm=drive.pace;roll(s)
  if(navigator.userActivation?.hasBeenActive!==false)try{app.audio.start?.()}catch{}
  invito.lift();invito.arrived()
  cue(app,drive)
}
// A line in the lower middle, large enough for a screen across the room, as long as it is true.
function line(html,ms,holds,after){
  document.querySelector('.cue')?.remove()
  const e=document.createElement('p'),from=performance.now()
  e.className='cue';e.setAttribute('role','status');e.innerHTML=html
  document.body.append(e)
  e.animate?.([{opacity:0},{opacity:1}],{duration:260,fill:'backwards'})
  const look=()=>{
    if(e.isConnected&&holds()&&performance.now()-from<ms){setTimeout(look,120);return}
    const go=()=>e.remove(),a=e.animate?.([{opacity:1},{opacity:0}],{duration:220,fill:'forwards'})
    if(a)a.onfinish=go;else go()
    after?.()
  }
  look()
}
// Eight seconds, or until somebody drives himself: the car moves by itself, and with this key it is yours. Whoever has taken it for the first
// time then reads once, and never again, the three other keys.
const TOLD='empire-autumn-keys'
function cue(app,drive){
  const touch=matchMedia('(pointer:coarse)').matches,pad=()=>app.input?.controller,here=()=>app.ospite?.drive===drive&&!app.menu.page,key=touch?'':pad()?'RT':'W'
  const told=()=>{try{return touch||!!localStorage.getItem(TOLD)}catch{return true}}
  const more=()=>{
    if(told()||app.ospite?.drive!==drive)return
    if(app.menu.page||app.state.autopilot){setTimeout(more,300);return}
    try{localStorage.setItem(TOLD,'1')}catch{}
    line((pad()?[['Y','Camera'],['View','Photo'],['Menu','Menu']]:[['C','Camera'],['P','Photo'],['Esc','Menu']]).map(([k,w])=>'<kbd>'+k+'</kbd><span>'+w+'</span>').join(''),7000,here)
  }
  line('<span>Cruise control is on.</span>'+(key?'<span>Press</span><kbd>'+key+'</kbd><span>to drive</span>':'<span>Touch a pedal to drive</span>'),8500,()=>here()&&app.state.autopilot,()=>setTimeout(more,900))
}
// 50 km/h in its lane, like the car of the opening titles (sigla.js).
export function roll(s){
  s.autopilot=true;s.passing=null;s.nextPlan=0;s.cruiseLane=s.l
  s.vel=14;s.rpm=clamp(s.setRatio(true),955,s.maxRPM)
}
// A card on the title page, or the next drive on the pages of a pause and of a finished one.
export async function invita(app,drive){
  if(!drive||!real||app.inviting||app.state.pair)return
  app.inviting=drive
  const here=drive.road===routeName
  invito.open(drive,{fade:app.menu.page!=='title',here})
  app.audio?.cue?.('whoosh')
  await wait(still()?0:600)
  if(!here){app.save();invito.leave(drive);return}
  try{await parti(app,drive)}finally{app.inviting=null}
}
export {nextDrive}
