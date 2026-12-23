// Sedile (seat) • the first look from behind the wheel is made before anybody asks for it.
// The first drive says "C Change view", so almost everybody sits down within ten seconds. That one picture had to build the car's own cab (115 ms for the
// off-roader), to draw the dials, to send 3.8 MB of corners to the card and to make two targets, one for the mirrors and one for the sun in the cabin: 163 ms of the
// page's own time, 29 the second time (Dec 22, test computer, snow on NY-431). Programs were not among it, guardia.js has drawn them all. Now it
// happens where nobody can see a gap: under the picture of a card (ospite.js) and behind the loading screen of a Mac (main.js).
import {real} from './route.js'
// One piece a call, true when nothing is left. covered: nobody sees the screen, so the last piece may be a whole picture from the seat. One from outside has to follow (g.force).
export function sedile(g,s,covered=false){
  const c=g.cockpit,car=g.car,done=g.seduti??=new Set()
  if(!real||!c?.prepara||!car||g.camIndex===4||c.root.visible||done.has(car.data.model))return true
  if(!c.prepara(s,car))return false
  if(!covered)return true
  // (a new place takes up to three pictures, renderer.js: those first)
  if(g.force||g.late||g.veiled||g.look?.enabled)return false
  done.add(car.data.model)
  const was=g.camIndex
  g.camIndex=4;g.force=true
  try{g.draw(s,s.time,null)}catch(e){console.warn('sedile',String(e))}finally{g.camIndex=was;g.force=true}
  return false
}
