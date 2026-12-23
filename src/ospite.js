// Ospite (guest). A featured drive (invito.js) is a guest in the game: its
// weather, its light and its car stand in the place of the player's own for this
// one drive and nothing of it is kept. What the player has chosen waits in
// `kept`: that is what main.js saves (proprie), and it comes back with the first
// thing that is not a featured drive.
import {routeName,real,clamp} from './route.js'
import {builds,stock,cleanOrder} from './officina.js'
import {invito,nextDrive,drove,drives} from './invito.js'
import {libero} from './anticipo.js'
import {sedile} from './sedile.js'
import {fronte} from './fronte.js'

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
// On the title page, in a quiet moment: the car of the card whose road stands already. Its file is one to four megabytes, and a card should start at once.
export function prepara(app){
  const v=drives.find(v=>v.road===routeName),g=app.game,later=globalThis.requestIdleCallback
  if(v&&later&&g?.model&&v.car!==app.state.carId)later(()=>{for(const load of [g.model,g.lieve])load?.call(g,v.car)?.catch?.(()=>{})},{timeout:6000})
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
  drove(drive);fronte.turn(false) // (after it the title page lies open at the featured drives)
  // First the scenery, from the workers, then the car: the other way round this thread built all of it, and the picture stood still for three seconds.
  const there=app.menu.arrived?.(drive.d)
  if(there)await there
  app.ospite.begins=true;try{app.restart(drive.d,'drive')}finally{app.ospite.begins=false}
  app.menu.heading=null
  // (and the first picture from the driver's seat, for which there is no time once the car rolls: sedile.js)
  for(let i=0;i<40;i++){await picture();if(sedile(game,s,true)&&i>5&&!game.late&&!game.force)break}
  if(app.ospite?.drive!==drive)return // (the player went on already)
  s.calm=drive.pace;if(drive.lamps)s.lampade=1 // (the trooper's lights, without the siren: servizio.js)
  roll(s)
  if(navigator.userActivation?.hasBeenActive!==false)try{app.audio.start?.()}catch{}
  invito.lift();invito.arrived() // (the keys: comandi.js)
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
  if(!here)invito.farewell()
  invito.open(drive,{fade:app.menu.page!=='title',here})
  app.audio?.cue?.('whoosh')
  await wait(still()?0:600)
  // (the card moves on until the driver has finished what it has begun, anticipo.js: then the next page is there at once)
  if(!here){app.save();await libero(45e3);invito.leave(drive);return}
  try{await parti(app,drive)}finally{app.inviting=null}
}
export {nextDrive}
