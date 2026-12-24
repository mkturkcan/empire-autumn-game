// Pulsanti: what is printed on the controller in the player's hands. The browser counts the buttons by their place, number 0 is the lowest of the four on
// the right: Xbox prints an A there, PlayStation a cross, Nintendo a B. Every hint and the page Controls ask here, by the Xbox name.
import {presa} from './impugnatura.js'

const makers=[[/054c|\b54c-|dualsense|dualshock|playstation/i,'sony'],[/057e|\b57e-|nintendo|joy-?con|pro controller/i,'nintendo']]
const names={
  sony:{LB:'L1',RB:'R1',LT:'L2',RT:'R2',LS:'L3',RS:'R3','Left stick press':'L3','Right stick press':'R3',View:'Create',Menu:'Options'},
  nintendo:{A:'B',B:'A',X:'Y',Y:'X',LB:'L',RB:'R',LT:'ZL',RT:'ZR',View:'−',Menu:'+'}
}
// The four signs of PlayStation, drawn (24 wide): few fonts have them, and none of them the right way.
export const signs={A:'M5.5 5.5l13 13M18.5 5.5l-13 13',B:'M12 4.4a7.6 7.6 0 1 0 .01 0z',X:'M5.4 5.4h13.2v13.2h-13.2z',Y:'M12 4.2l8.4 14.6h-16.8z'}
const spoken={A:'Cross',B:'Circle',X:'Square',Y:'Triangle'}
export const mano={kind:'xbox',id:''}
// The controller that is held just now (input.js, in every picture: it only compares).
export function impugna(id=''){
  if(id===mano.id)return
  mano.id=id;mano.kind=makers.find(([re])=>re.test(id))?.[1]??'xbox'
  names.sony.View=/\b0?(5c4|9cc|ba0)\b|dualshock/i.test(id)?'Share':'Create'
}
// (a device without names, set up by the player: its buttons have the numbers the browser gives them)
const order=['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS']
const own=n=>{
  const s=presa.fitted?.[order.indexOf(n)]
  return s?.b!=null?'Button '+(s.b+1):names[mano.kind]?.[n]??n
}
const whole=n=>names[mano.kind]?.[n]
// For a page: a sign or a word. For a line of plain text: always a word.
export const segno=n=>whole(n)?whole(n):mano.kind==='sony'&&!presa.fitted&&signs[n]?'<svg class="sign" viewBox="0 0 24 24" role="img" aria-label="'+spoken[n]+'"><path d="'+signs[n]+'"/></svg>':n.split(' ').map(own).join(' ')
export const parola=n=>whole(n)??(mano.kind==='sony'&&!presa.fitted&&spoken[n]||n.split(' ').map(own).join(' '))
// The button that does something, whatever layout the player has made (impugnatura.js, funzioni): as a sign, as a word.
export const tasto=f=>segno(presa.tasto(f)),detto=f=>parola(presa.tasto(f))
