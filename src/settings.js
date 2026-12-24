import {icon} from './icons.js'
import {clamp,real} from './route.js'
import {schermo} from './schermo.js'
import {lite,rich,apparecchio,lavish} from './leggero.js'
import * as rete from './staffetta.js'
import {presa} from './impugnatura.js'

export const padLabels={padSteer:['Soft','Standard','Direct'],padDead:['Small','Standard','Large'],vibration:['Off','Light','Strong']}
export const touchLabels={
  steering:['Slider','Buttons','Tilt'],
  sway:['Fixed','Calm','Full'],
  impact:['Off','Light','Full'],
  reach:['Short','Standard','Long'],
  controlSize:['Small','Medium','Large'],
  contrast:['Subtle','Standard','Strong']
}
// (an iPad calls itself a Mac)
const device=Math.min(globalThis.screen?.width||0,globalThis.screen?.height||0)>=600?'tablet':'phone'
const graphics={
  phone:'Auto finds the best picture this '+device+' can hold and corrects itself while you drive. Low draws fewer points: less heat, and the battery lasts longer.',
  mac:'Auto and Mac are the graphics made for Apple’s chips'+(lavish?', on this one with full textures, more plants and long shadows':'')+'; the size of the picture corrects itself while you drive. Those marked PC are made for PC graphics cards: a browser on a Mac usually cannot start them, and the game then comes back to Mac by itself.',
  pc:'Auto finds the best this computer can hold and corrects itself while you drive. Low is a light version of the game for older computers, tablets and phones: changing to or from it loads the road again when you leave this page.'
}
export const groups=[
  ['Video',[
    // (names on a Mac: scelta.js)
    ['quality','Graphics',graphics[apparecchio.kind]],
    ['dynamic','Adaptive resolution','Adjust resolution while driving to keep the picture moving smoothly.'],
    ['frameLimit','Frame limit','30 FPS keeps a laptop cool and its battery going. Display follows your screen’s refresh rate.'],
    ['motion','Motion blur','A short exposure: only the ground close to the car streaks at speed. The road ahead stays sharp.'],
    ['fps','Show FPS','Display the average frame rate in the corner.'],
    ['fullscreen','Fullscreen','Use the entire screen when supported by the browser. The F key switches it as well.']
  ]],
  ['Driving',[
    ['handling','Handling','Realistic: four tires that grip and let go one by one, under a body whose weight moves when you brake and turn. Classic is the lighter feel of the earlier versions. Each keeps its own best times; races and time trials change over at their next start.'],
    ['assist','Driving help','Tour holds your line, slows for a bend you would miss and keeps the tail in. Sport leaves the line to you and lets the car slide a little before it helps.'],
    ['gearbox','Transmission','Shift manually with paddles or let the gearbox choose.'],
    ['traffic','Road traffic','Add passing cars and oncoming traffic in free drive.'],
    ['rival','Time trial rival','Follow your best run or the reference car.'],
    ['start','Sprint start','Standing start from the lights, or a rolling start released at 45 mph (medal times are 1.6 s quicker).'],
    ['cinematic','Crash camera','Briefly slow down the view after a major collision.'],
    ['impact','Impact feel','How hard a collision comes across: the short freeze, the kick of the camera and the shaking. The crash itself stays the same.']
  ]],
  ['View',[
    ['camera','Camera','Choose where to sit. Cycle cameras while driving with C.'],
    ['sway','Camera movement','How far the camera swings with power, brakes and bends. Fixed holds it still.'],
    ['hands','Driver gloves','Show the driver’s hands in the cockpit.'],
    ['sky',real?'Time of day':'Lighting',real?'The sun stands where it does over this road in mid October at that hour.':'Journey changes the sun as you drive the route.'],
    ['weather','Weather','Rain and snow change visibility, track temperature and tire grip. Snow brings plowed, slushy roads.'],
    ['layout','Instruments','Minimal removes the route map and tachometer.'],
    ['mapNorth','Map','Turn the map with the car, or keep north at the top.'],
    ['paceNotes','Pace notes','Call the next corner from the road’s real curvature: 1 is the tightest, 6 nearly flat.'],
    ['imperial','Speed & distance','Use miles and mph or kilometers and km/h.']
  ]],
  ['Audio',[
    ['muted','Sound','Mute or restore the entire mix.'],
    ['sfx','Engine & road','Adjust the engine, traffic, weather and impact sounds.'],
    ['music','Music','Set the volume of the music, on the road and on the title page.'],
    ['track','Track','N switches tracks while you drive, on a controller the D-pad.']
  ]],
  ['Controller',[
    ['leve','Buttons','See which button does what and give anything another one.'],
    ['padSteer','Stick steering','Soft gives small movements more room for fast bends. Direct answers at once, for tight ones.'],
    ['padDead','Dead zone','How far the stick may rest beside its middle before the car answers. Larger for a worn stick that pulls to one side.'],
    ['vibration','Vibration','Engine, road, grip and impacts in your hands, on controllers and browsers that support it.'],
    ['accordo','Set up a wheel or older controller','For devices the browser does not recognize. Press any button on yours first, then answer a few short questions.']
  ]],
  ['Touch',[
    ['steering','Steering','Slide to steer precisely, hold the left and right buttons, or turn the phone like a wheel.'],
    ['reach','Steering travel','Short needs less thumb movement to reach full lock.'],
    ['leftPedals','Pedal side','Swap steering and pedals for left-handed driving.'],
    ['controlSize','Control size','Choose touch targets that fit your hands.'],
    ['contrast','Visibility','Set the contrast of the controls over the road.'],
    ['scuola','Practice the controls','Choose the steering again and try every control once. The car keeps an easy pace meanwhile.']
  ]]
]
export function lockReason(app,key){
  const s=app.state,event=s.racing||s.competing
  if(s.pair&&['weather','sky'].includes(key))return 'Set by host'
  if(s.pair&&['traffic','rival','cinematic'].includes(key))return 'Private drive'
  if(event&&['traffic','cinematic'].includes(key)||s.competing&&key==='rival')return s.racing?'Off in trial':'Off in race'
  if((key==='cinematic'||key==='impact')&&app.reducedMotion.matches)return 'Reduced motion'
  if(key==='reach'&&app.prefs.steering===1)return 'Not for buttons'
  if(key==='scuola'&&(s.pair||event&&s.started))return s.pair?'Private drive':'After the race'
  if(key==='motion'&&lite&&real&&!rich)return apparecchio.own||apparecchio.presets<3?'PC graphics only':'From Medium on' // (without the rich materials the short last pass of the light game smears nothing, corto.js)
  if(key==='fullscreen'&&!schermo.can)return 'Unavailable'
  if(key==='accordo'&&!presa.unknown)return 'Press a button on it'
  return ''
}
// What the graphics driver would not take runs with shorter programs (staffetta.js knows which). It is said where the graphics are chosen, only then.
const simpler='Your graphics driver refused the full version of these. Try again loads the road once more and asks it again.'
const short=l=>l.length>4?l.slice(0,3).join(', ')+' + '+(l.length-3):l.join(', ')
export const helpOf=(group,action)=>action==='riprova'?simpler:groups[group][1].find(([key])=>'set-'+key===action)?.[2]??''
export function preferenceRows(app,labels,group,less=group===0?rete.ridotti?.()??[]:[]){
  const p=app.prefs
  const tabs='<div class="settingTabs" role="group" aria-label="Settings categories">'+
    groups.map(([title],i)=>'<button data-action="tab-'+i+'" aria-pressed="'+(i===group)+'">'+title+'</button>').join('')+'</div>'
  const items=groups[group][1].map(([key,title,help])=>{
    const action='set-'+key
    const blocked=lockReason(app,key)
    let control,extra=''
    if(blocked)control='<span class="disabledReason">'+blocked+'</span>'
    else if(key==='scuola'||key==='accordo')control='<span class="end">Start</span>'
    else if(key==='leve')control='<span class="end">'+(presa.changed?'Changed':'Standard')+'</span>'
    else if(key==='sfx'||key==='music'){
      const percent=Math.round(100*p[key])
      return '<label class="row soundLevel" data-action="'+action+'"><span>'+title+'</span><input aria-label="'+title+'" type="range" min="0" max="100" step="1" value="'+percent+'" style="--volume:'+percent+'%"><output>'+percent+'%</output></label>'
    }else if(key in labels||key==='imperial'||key==='leftPedals'){
      const value=key==='quality'&&app.scelta?app.scelta.name(p.quality):key==='imperial'?p.imperial?'mph':'km/h':key==='leftPedals'?p.leftPedals?'Left':'Right':labels[key][p[key]]
      control='<span class="end options">'+icon('minus',18)+'<b>'+value+'</b>'+icon('plus',18)+'</span>'
    }else{
      const on=key==='muted'?!p.muted:key==='fullscreen'?schermo.on:!!p[key]
      control='<span class="switch" aria-hidden="true"></span>'
      extra=' role="switch" aria-checked="'+on+'"'
    }
    return '<button class="row" data-action="'+action+'"'+extra+(blocked?' aria-disabled="true"':'')+'><span>'+title+'</span>'+control+'</button>'
  })
  const wait=app.state.pair?'Private drive':app.state.racing||app.state.competing?'After the race':''
  if(less.length)items.splice(1,0,'<button class="row" data-action="riprova"'+(wait?' aria-disabled="true"':'')+'><span>Simpler shading: '+short(less)+'</span>'+(wait?'<span class="disabledReason">'+wait+'</span>':'<span class="end">Try again</span>')+'</button>')
  return tabs+'<nav class="setList" aria-label="'+groups[group][0]+'">'+items.join('')+'</nav><p class="optionHelp"></p>'
}
export function adjustVolume(menu,target,commit){
  const row=target.closest('.soundLevel')
  if(!row)return
  const app=menu.app,name=row.dataset.action.slice(4)
  const value=clamp(Math.round(Number(target.value)),0,100)
  target.style.setProperty('--volume',value+'%')
  row.querySelector('output').textContent=value+'%'
  app.prefs[name]=value/100
  app.prefs.muted=false
  menu.root.querySelector('[data-action="set-muted"]')?.setAttribute('aria-checked','true')
  app.audio.apply()
  if(commit){
    app.hud.updatePrefs(app.prefs)
    app.save()
  }
}
