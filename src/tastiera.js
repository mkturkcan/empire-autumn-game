// Tastiera: the page Controls as two drawings, a keyboard and a controller, with the word for what it does on every key that does something.
// A key that is pressed lights up, and so does everything on a connected controller: the sticks move as they are moved. The words at the controller
// follow the layout of the player (leve.js). The line below the keys
// says the rest, for the key under the mouse or the last one pressed. Letters and words grow with the drawing, whose width is that of
// the page: 920 units across, 20 of them for a word, which is 11 pixels in the smallest window.
import {views} from './comandi.js'
import {segno,signs,mano} from './pulsanti.js'
import {presa,words} from './impugnatura.js'
import {held} from './pezzi.js'

const KEY=83.6,ROW=65,GAP=6,mph=(p,a,b)=>p.imperial?a+' mph':b+' km/h'
// What each key does: row, place, width, code, letter, word, the whole sentence. The gold ones drive the car.
const keys=(p,s)=>[
  [0,0,1.25,'Escape','Esc','Pause','Pause'],
  [1,.5,1,'KeyQ','Q','Look','Look left'],[1,1.5,1,'KeyW','W','Gas','Accelerate',1],[1,2.5,1,'KeyE','E','Look','Look right'],
  [1,3.5,1,'KeyR','R','Repair','Back on the road with a whole car. After a race: once more from the start'],[1,9.5,1,'KeyP','P','Photo','Photo mode: the picture stands still, the camera moves'],
  [2,.75,1,'KeyA','A','Left','Steer left',1],[2,1.75,1,'KeyS','S','Brake','Brake. Held at a stop: reverse',1],[2,2.75,1,'KeyD','D','Right','Steer right',1],
  [2,3.75,1,'KeyF','F','Screen','Full screen'],[2,4.75,1,'KeyG','G','Horn','Horn. In the State Trooper and the Pumper the siren, in the Schoolcoach the stop arm'],[2,5.75,1,'KeyH','H','Display','The picture without the display'],
  [3,0,1.25,'ShiftLeft','Shift',s.brio?'Boost':'',s.brio?'Boost. Style points fill it, the arc at the speedometer shows how much there is':'',1],
  [3,1.25,1,'KeyZ','Z','Gear −','Shift down. For this, set Transmission to Paddles'],[3,2.25,1,'KeyX','X','Gear +','Shift up. For this, set Transmission to Paddles'],
  [3,3.25,1,'KeyC','C','View','Change view: '+views.join(', ').toLowerCase()+'. After a race: the replay'],[3,4.25,1,'KeyV','V','Cruise','Cruise control: the car drives by itself'],
  [3,5.25,1,'KeyB','B','Behind','Look back'],[3,6.25,1,'KeyN','N','Song','Next song'],[3,7.25,1,'KeyM','M','Sound','Sound on or off'],
  [4,2.5,5,'Space','Space','Handbrake','Handbrake: slides the car through a tight bend.'+(s.fisica?' With a direction, off the gas at '+mph(p,'20 to 45','30 to 70')+': a turn across the road':''),1],
  [3,9,1,'ArrowUp','↑','Gas','Accelerate',1],[4,8,1,'ArrowLeft','←','Left','Steer left',1],[4,9,1,'ArrowDown','↓','Brake','Brake. Held at a stop: reverse',1],[4,10,1,'ArrowRight','→','Right','Steer right',1]
]
// The keys between them, without a word.
const blank=[[0,1.25],[0,2.25],[0,3.25],[0,4.25],[0,5.25],[0,6.25],[0,7.25],[0,8.25],[0,9.25],[1,4.5],[1,5.5],[1,6.5],[1,7.5],[1,8.5],[2,6.75],[2,7.75],[2,8.75],[4,0,1.25],[4,1.25,1.25]]
const cap=([row,x,w,code,letter,word,text,go])=>{
  const X=x*KEY,Y=row*ROW,W=w*KEY-GAP,H=ROW-GAP,m=X+W/2
  return '<g class="k'+(go?' go':'')+'" data-code="'+code+'" data-word="'+text+'"><rect x="'+X.toFixed(1)+'" y="'+Y+'" width="'+W.toFixed(1)+'" height="'+H+'" rx="9"/>'+
    '<text class="l" x="'+m.toFixed(1)+'" y="'+(Y+27)+'">'+letter+'</text><text class="w" x="'+m.toFixed(1)+'" y="'+(Y+49)+'">'+word+'</text></g>'
}
const board=(p,s)=>'<svg class="board" viewBox="-1 -1 '+(11*KEY-GAP+2).toFixed(0)+' '+(5*ROW-GAP+2)+'" aria-label="Keyboard">'+
  blank.map(([row,x,w=1])=>'<rect class="n" x="'+(x*KEY).toFixed(1)+'" y="'+row*ROW+'" width="'+(w*KEY-GAP).toFixed(1)+'" height="'+(ROW-GAP)+'" rx="9"/>').join('')+
  keys(p,s).filter(k=>k[5]).map(cap).join('')+'</svg>'

// The controller: half of the outline and its mirror image. Numbers: the buttons in the order of the browser's standard layout.
const half='M0 28H58C66 28 70 18 84 17C112 14 138 20 150 40C168 76 186 136 190 182C192 212 182 232 164 232C146 232 134 210 118 184C108 168 98 158 78 158H0'
const two=(side,d,i)=>'<path class="tr" data-pad="'+i+'"'+(side<0?' transform="scale(-1,1)"':'')+' d="'+d+'"/>'
// (the trigger behind, the bumper before it, both over the shoulder of the body)
const TRIGGER='M80 6V-10C80 -21 90 -28 104 -28C127 -28 142 -14 148 16Z',BUMPER='M58 28C59 11 71 2 87 1C118 -2 146 6 157 37L150 41C138 20 112 14 84 17C71 18 67 28 58 28Z'
const mark=(n,x,y,k)=>'<path class="m" transform="translate('+(x-12*k).toFixed(1)+' '+(y-12*k).toFixed(1)+') scale('+k+')" d="'+signs[n]+'"/>',drawn=n=>mano.kind==='sony'&&signs[n]
const disc=(i,x,y,r,t)=>'<g class="b" data-pad="'+i+'"><circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>'+(!t?'':drawn(t)?mark(t,x,y,.68):'<text x="'+x+'" y="'+(y+6.2)+'">'+segno(t)+'</text>')+'</g>'
const stick=(i,x,y)=>'<g class="s" data-pad="'+i+'" data-x="'+(i===10?0:2)+'"><circle class="r" cx="'+x+'" cy="'+y+'" r="26"/><circle class="t" cx="'+x+'" cy="'+y+'" r="17"/></g>'
// side -1 or 1, height, buttons, name, word
const label=(side,y,ids,name,word)=>'<g class="n1" data-for="'+ids+'"><text x="'+side*236+'" y="'+(y+7)+'" text-anchor="'+(side<0?'end':'start')+'">'+
  (side<0?word+'<tspan class="c" dx="9">'+segno(name)+'</tspan>':drawn(name)?'<tspan dx="27">'+word+'</tspan>':'<tspan class="c">'+segno(name)+'</tspan><tspan dx="9">'+word+'</tspan>')+'</text>'+(drawn(name)?mark(name,side*236+8,y,.8):'')+'</g>'
const line=d=>'<path class="e" d="'+d+'"/>'
function pad(p,s){
  const own=p.gearbox,low=mano.kind==='sony',left=presa.table.left // (with Paddles the bumpers shift: input.js. PlayStation: both sticks below, a touch pad between them.)
  // What a control does, in the layout of the player (impugnatura.js).
  const short={left:'Steer',right:'Steer',boost:s.brio?'Boost':'',down:own?'Gear down':s.brio?'Boost':'',up:own?'Gear up':'Look back',photo:'Photo',hud:'Display',sound:'Sound'}
  const does=(...ks)=>[...new Set(ks.flatMap(k=>presa.at(k)).map(f=>short[f]??words[f]))].filter(Boolean).join(', ')
  const stickDoes=k=>[does(k,k+1,k+2,k+3),(left>=21&&left<=22?17:21)===k?'Look round':''].filter(Boolean).join(', ')
  const cross=low?50:136,push=low?[178,206]:[74,104]
  return '<svg class="pad" viewBox="-460 -56 920 294" aria-label="Controller"><g class="body"><path d="'+half+'"/><path transform="scale(-1,1)" d="'+half+'"/></g>'+
    [-1,1].map(k=>two(k,TRIGGER,k<0?6:7)+two(k,BUMPER,k<0?4:5)).join('')+
    line('M-228 -14H-139')+line('M-228 18H-150')+line(low?'M-228 178H-150L-74 134':'M-228 74H-124')+line(low?'M-228 42V136M-228 89H-134':'M-228 128V222M-228 175H-150L-72 132')+line('M228 -14H139')+line('M228 18H150')+line('M228 46V136M228 86H142')+line('M228 178H150L74 134')+line(low?'M-44 0L-48 35':'M-34 0L-25 57')+line(low?'M44 0L48 35':'M34 0L25 57')+
    '<path class="d"'+(low?' transform="translate(-46 -48)"':'')+' d="M-58 98h12v18h18v12h-18v18h-12v-18h-18v-12h18z"/>'+(low?stick(10,-52,122):stick(10,-98,74))+stick(11,52,122)+disc(3,98,50,13,'Y')+disc(1,122,74,13,'B')+disc(0,98,98,13,'A')+disc(2,74,74,13,'X')+(low?disc(8,-49,41,5)+disc(9,49,41,5)+'<rect class="g" x="-38" y="36" width="76" height="42" rx="8"/>':disc(8,-24,66,7)+disc(9,24,66,7)+'<circle class="g" cy="44" r="10"/>')+
    '<g class="n1" data-for="8"><text x="-40" y="-32" text-anchor="middle"><tspan class="c">'+segno('View')+'</tspan></text><text x="-40" y="-9" text-anchor="middle">'+does(8)+'</text></g><g class="n1" data-for="9"><text x="40" y="-32" text-anchor="middle"><tspan class="c">'+segno('Menu')+'</tspan></text><text x="40" y="-9" text-anchor="middle">'+does(9)+'</text></g>'+
    label(-1,-14,'6','LT',does(6))+label(-1,18,'4','LB',does(4))+label(-1,push[0],'s10','Left stick',stickDoes(17))+label(-1,push[1],'10','pressed',does(10))+
    ['↑','↓','←','→'].map((sign,i)=>label(-1,cross+26*i,12+i,sign,does(12+i))).join('')+
    label(1,-14,'7','RT',does(7))+label(1,18,'5','RB',does(5))+label(1,50,'3','Y',does(3))+label(1,76,'1','B',does(1))+label(1,102,'0','A',does(0))+label(1,128,'2','X',does(2))+
    label(1,178,'s11','Right stick',stickDoes(21))+label(1,206,'11','pressed',does(11))+'</svg>'
}
const START='Press a key and see what it does'
// What the hands hold comes first.
export const tasti=app=>{
  const both=['<h2>Keyboard</h2>'+board(app.prefs,app.state)+'<p class="tell" aria-live="polite">'+START+'</p>','<h2>Controller</h2>'+pad(app.prefs,app.state)]
  // (a wheel or an old controller looks like neither: its buttons stand on the page behind "Change buttons")
  return '<div class="tasti">'+(presa.fitted?both.slice(0,1):held()?both.reverse():both).join('')+'</div>'
}

// The page is open: what is pressed lights up. Ends by itself when the page goes. (It is drawn anew when the hand goes from the controller to the keys, and
// that begins with a key that is down: it stays lit.)
let live=null
export function anima(root,app){
  const box=root.querySelector('.tasti'),tell=box?.querySelector('.tell'),before=live;before?.end();if(!tell)return
  const me=live={held:new Set(before?.held),told:before?.told??''},find=code=>box.querySelector('[data-code="'+(code==='ShiftRight'?'ShiftLeft':code)+'"]')
  const say=code=>{const g=code&&find(code);me.told=g?code:'';tell.innerHTML=g?'<b>'+g.querySelector('.l').textContent+'</b>'+g.dataset.word:START}
  const down=e=>{if(!box.isConnected){me.end();return}if(find(e.code)){me.held.add(e.code);find(e.code).classList.add('lit');say(e.code)}}
  const up=e=>{me.held.delete(e.code);find(e.code)?.classList.remove('lit')},off=()=>{for(const code of me.held)up({code})},over=e=>{const g=e.target.closest?.('.k');if(g)say(g.dataset.code)}
  const all=[['keydown',down],['keyup',up],['blur',off]]
  me.end=()=>{for(const [type,f] of all)globalThis.removeEventListener?.(type,f,true);if(live===me)live=null}
  for(const [type,f] of all)addEventListener(type,f,true)
  box.addEventListener('pointerover',over);if(me.told)say(me.told);for(const code of me.held)find(code)?.classList.add('lit')
  // The controller, picture by picture, as long as the page stands.
  const parts=[...box.querySelectorAll('[data-pad]')].map(e=>[e,e.dataset.pad,e.querySelector('.t'),+e.dataset.x]),names=[...box.querySelectorAll('[data-for]')].map(e=>[e,e.dataset.for])
  let seen='';const id=mano.id
  const look=()=>{
    if(live!==me)return
    if(!box.isConnected){me.end();return}
    if(id!==mano.id&&app.menu){me.end();app.menu.build();return}
    // (read by input.js in every picture, any device)
    const p=presa.raw,on=new Set(p?[...presa.force].flatMap((v,k)=>k<17&&v>.12?[String(k)]:[]):[]),way=a=>p?[presa.axes[a],presa.axes[a+1]]:[0,0],far=([x,y])=>Math.hypot(x,y)>.14
    for(const [,i,t,a] of parts)if(t&&far(way(a)))on.add('s'+i)
    const now=[...on,...parts.filter(q=>q[2]&&on.has('s'+q[1])).flatMap(q=>way(q[3]).map(v=>v.toFixed(2)))].join(' ')
    if(now!==seen){
      seen=now
      for(const [e,i,t,a] of parts){e.classList.toggle('lit',on.has(i));if(t){const w=way(a);t.setAttribute('transform',far(w)?'translate('+w.map(v=>(v*11).toFixed(1)).join(' ')+')':'')}}
      for(const [e,id] of names)e.classList.toggle('lit',on.has(id))
    }
    requestAnimationFrame(look)
  }
  if(app.input&&app.input.readPads!==false)requestAnimationFrame(look)
}
