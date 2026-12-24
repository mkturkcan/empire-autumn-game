import {groups,helpOf,touchLabels,padLabels,adjustVolume,lockReason} from './settings.js'
import {presa,nome,COUNT} from './impugnatura.js'
import {avvisa} from './avviso.js'
import {Leve} from './leve.js'
import {Accordo,accordoPagina} from './accordo.js'
import {Lettere} from './lettere.js'
import * as rete from './staffetta.js'
import {qualityNames} from './fidelity.js'
import {difficultyNames} from './race.js'
import {raceTable,raceResult} from './classification.js'
import {apertures,focusLabels,cabinFocus} from './lens.js'
import {interiorFirst,limitView,photoCount,photoView,dolly} from './photo-views.js'
import {OrbitGesture} from './orbit.js'
import {lookouts} from './lookouts.js'
import {sections,sprints,LENGTH,STAGE,CHUNK,bridges,tunnels,altitude,clamp,timeStr,finishName,routeName,real} from './route.js'
import {sprintTitle,roadTitle,roadEnds,heightLabel,clean,skyNames} from './itinerary.js'
import {lineup,colours} from './motor.js'
import {designOptions,designFor} from './livery.js'
import {weatherNames} from './climate.js'
import {tracks} from './audio.js'
import {icon} from './icons.js'
import {row,adjust,tile,stats,hints,holdPad,topBar} from './pezzi.js'
import './carattere.js'
import {drawRelief,lightRoad} from './mappa.js'
import {standsAt} from './sigla.js'
import {conta} from './conta.js'
import * as pages from './pagine.js'
import {anima} from './tastiera.js'
import {machine,apparecchio} from './leggero.js'
import {vicino,driveOf,drives,driven,nextDrive,riposo} from './invito.js'
import {invita,congeda,ends,proprie,prepara} from './ospite.js'
import {openingAt} from './sigla.js'
import {fronte,ownOf} from './fronte.js'
import {stacco} from './stacco.js'
const $=id=>document.getElementById(id)
const {plain,go}=pages
const labels={
  ...touchLabels,...padLabels,
  layout:['Full','Minimal'],difficulty:difficultyNames,
  quality:qualityNames,frameLimit:['60 FPS','30 FPS','Display'],
  sky:skyNames,weather:weatherNames,
  camera:['Chase','Wide','Hood','Bumper','Cockpit'],
  track:tracks,mapNorth:['Heading up','North up'],start:['Standing','Rolling'],assist:['Tour','Sport'],handling:['Realistic','Classic'],gearbox:['Automatic','Paddles'],rival:real?['Best run','Best run','Off']:['Auto','Pace car','Off']
}
function drawRoute(s,imperial,bookmark){
  const c=$('routeMap').getContext('2d')
  const W=932,H=224
  c.clearRect(0,0,W,H)
  const points=[]
  // Fit the profile: the fictional road keeps its 0.343 px/m, real roads
  // climb up to 700 m and are scaled to the same box.
  let lo=1e9,hi=-1e9
  for(let i=0;i<=480;i++){const y=altitude(i*LENGTH/480);lo=Math.min(lo,y);hi=Math.max(hi,y)}
  const k=real?Math.min(1.2,130/Math.max(1,hi-lo)):.343,y0=real?160:156+.343*lo
  for(let i=0;i<=480;i++){
    const d=i*LENGTH/480
    points.push([23+i/480*(W-46),y0-(altitude(d)-lo)*k])
  }
  c.save()
  c.lineWidth=1.5
  c.strokeStyle='#ffffff21'
  for(let i=0;i<5;i++){
    c.beginPath();c.moveTo(0,40*i+26);c.lineTo(W,40*i+26);c.stroke()
  }
  c.beginPath()
  c.moveTo(23,182)
  points.forEach(([x,y])=>c.lineTo(x,y))
  c.lineTo(W-23,182);c.closePath()
  const g=c.createLinearGradient(0,31,0,H)
  g.addColorStop(0,'#ffb51256');g.addColorStop(1,'#ffb51202');c.fillStyle=g;c.fill()
  // Bars beneath the longitudinal elevation profile share the portal
  // and abutment stations of the actual road meshes.
  for(const [list,tint] of [[bridges,'#84d5eaad'],[tunnels,'#dadfda7a']]){
    c.fillStyle=tint
    for(const [a,b] of list)c.fillRect(23+a*(W-46)/LENGTH,171,(b-a)*(W-46)/LENGTH,6)
  }
  c.lineJoin='round'
  c.lineWidth=5.1
  const p=Math.round(480*s.d/LENGTH)
  for(const [color,arr] of [['#fff9',points],['#ffb512',points.slice(0,p+1)]]){
    c.strokeStyle=color;c.beginPath();arr.forEach(([x,y])=>c.lineTo(x,y));c.stroke()
  }
  for(let j=0;j<=sections.length;j++){
    const at=j<sections.length?sections[j].start:LENGTH,q=Math.round(480*at/LENGTH),[x,y]=points[q]
    c.fillStyle=q<=p?'#ffb512':'#eee';c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fill()
    c.font='21px Bahnschrift,Officina,Arial';c.textAlign='center';c.fillText((at/1000*(imperial?.621371:1)).toFixed(j===0?0:1),x,214)
  }
  if(bookmark){
    const [x,y]=points[Math.round(480*bookmark/LENGTH)]
    c.strokeStyle='#81f3e7';c.lineWidth=4
    c.beginPath();c.moveTo(x,y-12);c.lineTo(x+12,y);c.lineTo(x,y+12);c.lineTo(x-12,y);c.closePath();c.stroke()
  }
  const [x,y]=points[p]
  c.strokeStyle='#ffd854';c.lineWidth=4;c.beginPath();c.arc(x,y,12,0,Math.PI*2);c.stroke()
  c.fillStyle='#ffb512';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill()
  c.restore()
}
export class Menu {
  constructor(app){
    this.app=app
    this.root=$('overlay')
    this.index=0;this.page='';this.history=[];this.group=0
    this.root.addEventListener('input',e=>adjustVolume(this,e.target,false))
    this.root.addEventListener('change',e=>adjustVolume(this,e.target,true))
    this.root.addEventListener('keydown',e=>{
      // The global bindings ignore inputs so arrow keys operate the slider.
      if(e.target.type==='range'&&e.key==='Escape'){
        e.preventDefault()
        e.stopPropagation()
        this.act('back')
      }
    })
    this.root.addEventListener('focusin',e=>{
      const row=e.target.closest('.row,.iv-card')
      if(row&&this.items?.includes(row))this.highlight(this.items.indexOf(row),false)
    })
    // A page opens, or a list scrolls by the keys, under a mouse that only rests: the browser says "over" for the row that comes to lie there, and Enter would
    // then open that one (seen: Esc and Enter opened the photo mode instead of going on). A row is chosen by the mouse only when the hand moves.
    this.resting=riposo()
    const over=e=>{
      if(e.pointerType==='touch'||this.resting(e))return
      const b=e.target.closest('.row,.iv-card'),i=b?this.items?.indexOf(b)??-1:-1
      if(i>=0&&i!==this.index)this.highlight(i,false,false)
    }
    this.root.addEventListener('pointerover',over);this.root.addEventListener('pointermove',over,{passive:true})
    this.root.addEventListener('click',e=>{
      const button=e.target.closest('button[data-action]')
      if(button&&!button.disabled&&button.getAttribute('aria-disabled')!=='true'){
        const {action}=button.dataset
        const end=button.querySelector('.end')
        const less=end?.firstElementChild?.contains(e.target)
        if(this.page==='roads'&&this.tapped&&this.tapped!==button&&this.items?.includes(button)){this.highlight(this.items.indexOf(button));this.tapped=null;return}
        if(this.items?.includes(button))this.index=this.items.indexOf(button)
        this.act(action,less?-1:1)
        button.blur()
      }
    })
    this.gesture=new OrbitGesture()
    this.way=1
    const canDrag=()=>['photo','garage','workshop'].includes(this.page)&&!this.workbench&&!this.app.saving
    this.root.addEventListener('pointerdown',e=>{
      if(!canDrag()||e.target.closest('button,.panel,.stack,.hints'))return
      if(!this.gesture.start(e.pointerId,e.clientX,e.clientY))return
      this.root.setPointerCapture(e.pointerId)
      this.root.classList.add('dragging')
    })
    this.root.addEventListener('pointermove',e=>{
      if(canDrag()&&this.gesture.move(this.orbit,e.pointerId,e.clientX,e.clientY))this.app.invalidate()
    })
    // A finger opens a road first; the second tap drives there.
    this.root.addEventListener('pointerdown',e=>{this.tapped=e.pointerType==='touch'?this.items?.[this.index]:null},true)
    globalThis.addEventListener?.('resize',()=>{if(this.page==='roads')this.layLanes()})
    const release=e=>{
      if(this.gesture.end(e.pointerId))this.root.classList.remove('dragging')
    }
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])this.root.addEventListener(ev,release)
    this.root.addEventListener('wheel',e=>{
      if(!canDrag()||e.target.closest('.panel,.stack,.hints'))return
      e.preventDefault()
      this.zoom(e.deltaY*.034)
    },{passive:false})
  }
  zoom(step){
    if(this.app.saving)return
    this.orbit.fov=clamp(this.orbit.fov+step,18,72)
    this.app.invalidate()
  }
  // Sticks and triggers of a controller (input.js): the camera of the photo mode and of the garage goes as far as they are pushed. The right one turns round
  // the car, the left one moves the frame and comes closer, the triggers zoom. false: this page has no camera.
  stroll([x,y,turn,tilt,near],dt){
    if(this.workbench)return this.workbench.stroll(turn,tilt,near,dt)
    const o=this.orbit,photo=this.page==='photo'
    if(!photo&&this.page!=='garage'&&this.page!=='workshop'||!o||this.app.saving)return false
    if(!photo)x=y=0
    if(!x&&!y&&!turn&&!tilt&&!near)return false
    o.azimuth+=turn*dt*1.9;o.pitch+=tilt*dt*1.1
    if(o.seat)limitView(o)
    else{
      o.pitch=clamp(o.pitch,.034,1.36)
      if(photo){o.pan=clamp((o.pan||0)-x*dt*.42,-.46,.46);dolly(o,this.app.state.carId,Math.exp(y*dt*1.15))}
    }
    if(near)o.fov=clamp(o.fov*Math.exp(-near*dt*.9),18,72)
    this.app.invalidate();return true
  }
  // Buttons that mean something of their own on a page. repeat: the cross is still held.
  button(k,repeat=false){
    if(this.letters||this.page!=='photo')return false
    if(k===14||k===15){if(!repeat)this.act('front',k===15?1:-1);return true}
    if(k===12||k===13){
      const o=this.orbit
      if(!o.seat&&!this.app.saving){o.height=clamp((o.height??.71)+(k===12?.05:-.05),.1,3.4);this.app.invalidate()}
      return true
    }
    if(k===2){this.act('set-sky');return true}
    return false
  }
  // The page of the buttons waits for the one that shall do it (leve.js).
  get waiting(){return !!this.leve?.waits}
  listen(k){return !!this.leve?.take(k)}
  // The questions for a device without names (accordo.js).
  tune(id){
    if(!id)return
    this.accordo=new Accordo(id,a=>this.tuned(a),at=>this.root.querySelector('.corsa')?.style.setProperty('--at',at.toFixed(3)))
    this.go('accordo')
  }
  tuned(a){
    if(!a.done){this.app.audio.cue('tap');this.build();return}
    const good=a.keep();this.accordo=null
    if(good)this.app.input?.hold(true);else a.cancel()
    avvisa(nome(a.id),good?'Ready to drive':'No steering found, nothing was changed','pad',4)
    this.app.audio.cue(good?'confirm':'back')
    if(this.app.input)this.app.input.pressed=Array(COUNT).fill(true) // (the last button is still down: it means nothing here)
    this.back()
  }
  // A text field written with a controller (lettere.js).
  write(field,options){if(field){this.letters?.close(true);this.letters=new Lettere(field,{...options,end:()=>{this.letters=null}})}}
  show(page,select=0){
    this.asked=null;this.letters=null;this.leve?.stop()
    if(page!=='accordo'&&this.accordo){this.accordo.cancel();this.accordo=null}
    this.app.clearInput()
    this.app.audio.paused(true);if(page==='title')this.app.audio.scene?.(true)
    this.gesture.clear()
    if(this.app.taglio?.kind==='recover')this.app.taglio.end() // (a page never opens behind the pieces of a recovery)
    if(this.workbench&&page!=='garage'){this.workbench.close(true);this.workbench=null}
    if(['title','pause','finish'].includes(page))globalThis.requestIdleCallback?.(()=>{this.fetchBench();this.app.wire?.()},{timeout:4000})
    if(['title','course','events','finish'].includes(page))globalThis.requestIdleCallback?.(()=>this.app.taglio?.ready?.(),{timeout:3000})
    if(['course','race','events'].includes(page))setTimeout(()=>{if(this.page===page)this.app.rivals?.()},900) // (after the page has come to rest)
    this.page=page;this.since=performance.now()
    this.index=select;this.resting.again()
    this.root.hidden=false
    $('hud').hidden=true
    this.root.className=page+' enter'+(page==='title'&&fronte.road?' road':'')
    this.root.style.setProperty('--way',this.way);this.way=1
    if(page==='photo'){
      this.photoIndex=this.app.prefs.camera===4?interiorFirst:0
      this.orbit=photoView(this.photoIndex,this.app.state.carId,null,this.app.state.l)
    }else if(page==='garage'&&this.Bench&&real){
      this.workbench=this.bench??=new this.Bench(this.app)
      this.orbit=this.workbench.orbit
    }else if(page==='garage'||page==='workshop'){
      if(!this.orbit?.garage||this.orbit.lens)this.orbit={azimuth:.759,pitch:real?.14:.205,radius:7.78,height:.66,fov:37,shift:.193,garage:true}
    }else if(page==='finish'){
      // between the result and the table
      this.orbit=real?{azimuth:.4,pitch:.13,radius:11.4,height:.95,fov:40,shift:.02,rise:.02,finish:true}:{azimuth:-.412,pitch:.176,radius:5.72,height:1.04,fov:46,shift:.186,finish:true}
    }else if(real&&standsAt(page)!=null)this.orbit={azimuth:.34,pitch:.135,radius:11.4,height:.95,fov:40,shift:standsAt(page),rise:.02} // beside the blades of the page
    else this.orbit={azimuth:.137,pitch:.246,radius:5.89,height:.966,fov:43,shift:.194}
    // The race the big button starts: its scenery is made first (leads). On the road of a featured drive that one, as long as it has not been driven, and the
    // race after it (seen without: five seconds behind closed blades).
    if(page==='title'){
      const one=drives.find(v=>v.road===routeName)
      this.nextAt=this.startOf(this.app.next?.());this.first=[this.nextAt||sprints[0]?.start]
      if(one)this.first[driven().includes(one.id)?'push':'unshift'](one.d)
    }
    if(page==='events')this.starts=this.app.events?.().map(e=>this.startOf(e))
    if(page==='finish')this.nextAt=this.startOf(this.app.result?.next)
    this.build()
    this.chartAhead();if(page==='title')prepara(this.app)
    this.app.invalidate()
  }
  // The workshop of officina-pagina.js is fetched while the title stands; until
  // it is there (and on the fictional road) the plain garage page serves.
  fetchBench(){return this.fetching??=real?import('./officina-pagina.js').then(m=>{this.Bench=m.OfficinaPagina}).catch(()=>{this.fetching=null}):null}
  // Distances to which the next click on this page can send the car: the scenery there is made meanwhile (landscape.js).
  leads(){
    const {page}=this,s=this.app.state,start=i=>sprints[i]?.start,pick=this.items?.[this.index]?.dataset?.action??''
    if(this.heading!=null)return [this.heading]
    if(page==='finish'||page==='replay')return [this.nextAt,this.Bench?.place,s.start,start(s.course+1)].filter(Number.isFinite)
    // (title: nothing is drawn behind its cards, but behind the page one opens from there the film runs, at s.d)
    return ({title:[...this.first??[],s.d,this.Bench?.place,0],events:[this.starts?.[+pick.slice(6)]],garage:[s.d],routes:[start(pick.startsWith('course-')?+pick.slice(7):0)],course:[start(this.course??0)],race:[0],trial:[0],
      viewpoint:[lookouts[this.site]?.d],travel:[this.choice*STAGE],pause:[this.app.ospite?.drive.d??s.start,this.Bench?.place]}[page]??[]).filter(Number.isFinite)
  }
  // The small map of the HUD at those places, one tile to an idle moment.
  chartAhead(){
    const idle=globalThis.requestIdleCallback
    if(this.charting||!real||!idle)return
    const step=()=>{this.charting=!!this.page&&!!this.app.hud?.chart?.expect?.(this.leads());if(this.charting)idle(step)}
    this.charting=true;idle(step)
  }
  // Where on this road an entry of sfide.js begins; not a number: on another road.
  startOf(n){
    const {app}=this,at=n&&(n.id==='tour'?app.progress?.tour:n.id==='daily'?app.sfide?.today:n)
    return !at||at.road&&at.road!==routeName?NaN:sprints[at.course]?.start??0
  }
  go(page,select=0){
    this.history.push([this.page,this.index])
    this.show(page,select)
  }
  // The title page turns round: the featured drives, or the road the player has chosen (fronte.js).
  async turn(road){
    if(this.page!=='title'||fronte.road===road||!real||this.turning)return
    // On the road's side the film shows what the player has chosen: car, light and weather of a featured drive leave while the cards still lie over it.
    if(road&&this.app.ospite){
      this.turning=true;this.root.querySelector('.thisRoad')?.classList.add('waiting')
      try{await congeda(this.app)}catch{}finally{this.turning=false;this.root.querySelector('.thisRoad')?.classList.remove('waiting')}
      if(this.page!=='title')return
    }
    fronte.turn(road);this.root.classList.toggle('road',road)
    const card=drives.indexOf(nextDrive(driven().at(-1)))
    this.collect();this.resting.again();this.highlight(road?0:Math.max(0,card),false)
    this.app.audio.cue('whoosh');this.app.invalidate()
  }
  // Everything that can be chosen on this page, on the side of it that shows.
  collect(){
    const all=s=>Array.from(this.root.querySelectorAll(s)),off=this.page==='title'?ownOf[fronte.road?'cards':'road']:''
    if(this.page==='title')for(const k of ['road','cards'])for(const e of all(ownOf[k]))e.inert=ownOf[k]===off
    for(const e of this.items??[])e.classList.remove('selected')
    this.items=all('.row,.iv-card').filter(e=>!off||!e.closest(off))
    this.shown=null
  }
  back(){
    if(this.page==='title'){this.turn(false);return}
    if(!this.page||this.leve?.stop())return
    // Out of the garage the way one came in, from the other side.
    if(this.page==='garage'&&real&&this.app.taglio?.able&&!this.swapping){
      if(this.cutting)return
      this.cutting=true
      this.app.taglio.run('garage',{dir:-1,swap:()=>{this.swapping=true;try{this.back()}finally{this.swapping=false}}}).finally(()=>{this.cutting=false})
      return
    }
    if(this.page==='lobby')this.app.duo.closeWaiting()
    if(this.page==='duoFinish'){this.app.duo.disconnect();return}
    if(this.history.length){
      // (out of the garage one wants to drive what one has chosen: the first row there, not the one that led in)
      const [p,i]=this.history.pop(),chosen=this.page==='garage'&&(p==='finish'||p==='course')
      this.way=-1;this.show(p,chosen?0:i)
    }else if(this.page==='finish'&&real)this.go('routes')
    else if(this.page==='finish')this.app.restart()
    else this.close()
  }
  close(){
    this.asked=null
    this.workbench?.close?.();this.workbench=null
    this.app.sigla?.end()
    this.page=''
    this.history=[]
    this.root.hidden=true
    this.root.replaceChildren()
    this.app.clearInput()
    this.app.audio.scene?.(false);this.app.audio.paused(false)
    $('hud').hidden=this.app.hideHud
    this.app.invalidate()
  }
  build(){
    const {state:s,prefs:p}=this.app,{app}=this
    holdPad(app.input?.controller)
    if(this.workbench){
      this.items=[]
      if(!this.workbench.el){this.root.replaceChildren();this.workbench.open(this.root,{back:()=>this.back()})}
      else this.workbench.build() // (from the keys to the controller: other hints)
      return
    }
    this.letters=null
    const event=s.racing||s.competing,{page}=this
    const km=v=>(v*(p.imperial?.621371:1)).toFixed(1)+(p.imperial?' mi':' km'),full=km(LENGTH/1000)
    const records=app.records,own=(i,kind)=>records?.best(i,app.discipline(kind),p.weather,s.carId)||0
    const car=lineup[s.carId],mark=app.journey.option(s),coarse=matchMedia('(pointer:coarse)').matches
    const bookmark=mark?row('bookmark','Saved drive','pin',km(mark/1000)):''
    const times=s.sectorTimes.length?row('splits','Sector times','flag'):''
    const road=(real?roadTitle:'Upstate New York')+stacco+full
    const back=row('back','Back','left')
    let html=''
    if(page==='pause')html=pages.pause(this,{bookmark,times,event,coarse})
    else if(page==='title')html=pages.title(app,mark?tile({id:'bookmark',title:'Continue',pic:'pin',line:'at '+km(mark/1000),kind:'item'}):'')
    else if(page==='roads')html=pages.roads(app)
    else if(page==='routes')html=pages.routes(this)
    else if(page==='course')html=pages.course(this,labels)
    else if(page==='events')html=pages.events(app)
    else if(page==='settings')html=pages.settings(this,labels)
    else if(page==='controls')html=pages.controls(this,coarse)
    else if(page==='leve')html=(this.leve??=new Leve(this)).html(topBar(app))
    else if(page==='accordo')html=accordoPagina(this.accordo,topBar(app))
    else if(page==='garage')html=pages.garage(this)
    else if(page==='workshop')html=pages.workshop(this)
    else if(page==='finish')html=pages.finish(this,{times,km,full})
    else if(page==='photo')html=pages.photo(this,labels)
    else if(page==='replay')html=pages.replay(s)
    else if(page==='credits')html=plain(app,'','Credits and licenses','','<div class="licences">'+(this.licences??'')+'</div>',hints(['back','Back','Esc']),'wide')
    else if(page==='lobby')html=plain(app,'','Private drive','',app.duo.markup(adjust),app.duo.waiting?(app.duo.busy?'':hints(['back','Cancel','Esc'])):hints(['back','Back','Esc']),'wide')
    else if(page==='duoFinish'||page==='exitPair'){
      const done=page==='duoFinish'
      html=plain(app,'',done?(real?roadEnds.to:'Split Rock Light'):'End drive?',(done?(real?'You reached '+roadEnds.to+'.':'You reached the lighthouse.')+' Stay connected while the other car finishes, or end the drive for both cars.':'Both drivers will return to solo mode.'),
        '<div class="rows">'+(done?'':row('resume','Keep driving','resume'))+row('duo-leave','End for both','close')+'</div>',done?'':pages.backHint())
    }else if(page==='route')html=plain(app,(real?roadTitle+stacco+roadEnds.from+' → '+roadEnds.to:'Upstate New York')+stacco+full,'The route','','<canvas id="routeMap" width="932" height="224"></canvas><div class="rows">'+bookmark+
        (event?'':row('lookouts','Scenic starts','view',icon('arrow',15)))+sections.map((v,i)=>row('sector-'+i,clean(v.name),'#'+(i+1),km(v.start/1000))).join('')+
        '</div><p class="detail">'+(event?'Finish or leave the event to start from a different section.':'Choose a section to start a new drive there.')+'</p>',pages.backHint(),'wide')
    else if(page==='lookouts')html=plain(app,road,'Scenic starts','','<div class="rows">'+lookouts.map(({d,name},i)=>row('site-'+i,name,'#'+(i+1),km(d/1000))).join('')+'</div>'+(lookouts.length?'':'<p class="detail">No mapped waterfalls, summits or viewpoints lie beside this road.</p>'))
    else if(page==='viewpoint'){
      const site=lookouts[this.site]
      html=plain(app,(real?roadTitle:site.section)+stacco+km(site.d/1000),site.name,real?site.description+', '+heightLabel(Math.abs(site.l),p.imperial)+' '+(site.l<0?'left':'right')+' of the road.':site.description,'<div class="rows">'+go('siteNow','Start drive','resume')+back+'</div>')
    }else if(page==='race')html=plain(app,road,'Six cars to '+(real?roadEnds.to:finishName),real?'The whole road, '+roadEnds.from+' to '+roadEnds.to+', in one race. Lights-out start from the grid; the first car across the line wins.':'The Grand Tour: all six regions in one race. Lights-out start from the grid. The first car across the line wins. Watch for wet braking zones and slower cars in the rock cuts.',
        '<div class="rows">'+go('raceNow','Start race','chequers')+adjust('set-difficulty','Rivals',difficultyNames[p.difficulty])+back+'</div>'+raceTable(s,p),pages.backHint(),'wide')
    else if(page==='standings')html=plain(app,difficultyNames[s.race.difficulty]+stacco+(s.course>=0?sprintTitle(s.course)+stacco+km((s.finishLine-s.start)/1000):full),'Standings',s.finished?raceResult(s):timeStr(s.timing),raceTable(s,p)+'<div class="rows">'+back+'</div>',pages.backHint(),'wide')
    else if(page==='splits')html=plain(app,(s.competing?'Road race':s.racing?'Time trial':'Free drive')+stacco+car.name,'Sector times','',app.sectors.table(s,app.trial,p)+'<div class="rows">'+back+'</div>',pages.backHint(),'wide')
    else if(['restart','trial','endTrial','endRace','travel','bookmark'].includes(page)){
      const section=sections[this.choice||0]
      const [heading,text,label,action]={
        restart:['Back to the start',app.ospite?'Back to where this drive began.':'This will restart the entire route.','Restart','restartNow'],
        trial:[real?'The whole road':'One road. Six regions.','Drive all '+full+' to '+(real?roadEnds.to:finishName)+' against the clock. Traffic and cruise are off. Impacts and recoveries add time. The clock starts when the lights go green.','Start time trial','trialNow'],
        endRace:['Switch to free drive','End this race and continue from here in a repaired car.','Leave race','endRaceNow'],
        endTrial:['Switch to free drive','End this attempt and continue driving from here.',s.sfida?'Leave event':'Leave time trial','endTrialNow'],
        bookmark:[clean(sections[Math.floor(mark/STAGE)]?.name),'Pick up at '+km(mark/1000)+' in the '+car.name+'. You’ll start parked with a repaired car.','Continue drive','bookmarkNow'],
        travel:[clean(section.name),(real?roadTitle+', '+(section.start?km(section.start/1000)+' from the start':'where the road begins'):section.label)+'. Start a new drive here with your current car and paint.','Start drive','travelNow']
      }[page]
      if(real)app.trial.bring(-1,p.weather)
      const line=real?p.rival===2?null:app.trial.best:app.trial.target(p.rival)
      const rival=line===app.trial.best&&line?'Best ghost':line?(p.rival===0?'Auto':'Pace car'):'Off',best=real?own('tour','trial'):p.best
      html=plain(app,{trial:'Time trial',travel:real?'Start from here':'Travel',bookmark:'Continue'}[page]??'',heading,text,(page==='trial'?stats([['Personal best',best?timeStr(best):'—']]):'')+
        '<div class="rows">'+go(action,label,'resume')+(page==='trial'?adjust('set-rival','Rival',rival+(line?stacco+timeStr(line.duration):'')):'')+back+'</div>')
    }
    this.root.innerHTML=html
    if(page==='finish'&&real)conta(this.root,app)
    if(page==='lobby')app.duo.bind()
    if(page==='controls')anima(this.root,app)
    if(page==='route')drawRoute(s,p.imperial,mark)
    this.root.querySelectorAll('.in').forEach((e,i)=>e.style.setProperty('--i',i))
    this.items=[];this.collect()
    this.items.forEach((e,i)=>{if(!e.classList.contains('lane'))e.style.setProperty('--i',Math.min(i,14))})
    if(page==='roads')this.layLanes()
    if(page==='pause'||page==='course'||page==='finish'){
      const map=this.root.querySelector('.relief'),c=page==='course'&&sprints[this.course]
      if(map)c||page==='finish'?lightRoad(map,routeName,c?{from:c.start/LENGTH,to:c.finish/LENGTH}:{from:(s.entry||0)/LENGTH,to:1},app.reducedMotion?.matches):drawRelief(map,routeName,event?{from:s.start/LENGTH,to:s.finishLine/LENGTH,car:s.d/LENGTH}:{from:0,to:0,car:s.d/LENGTH})
    }
    // Keep headings visible on short screens when opening a page. Otherwise
    // scrolling the first action into view skips the brief above a race grid.
    this.highlight(this.index,false,this.index!==0)
  }
  // The pictures of the six strips, in pixels: as high as the window while shut,
  // the whole picture above the plate with the facts when open.
  layLanes(){
    const box=this.root.querySelector('.lanes')
    if(!box||typeof innerWidth!=='number')return
    const W=innerWidth,H=innerHeight,n=this.items.length,tall=H>W&&W<=820
    for(const e of this.items){
      const c=+e.dataset.cut||.5,img=e.querySelector('img')
      if(!img)continue
      const set=(k,v)=>e.style.setProperty(k,v),at=(x,y,k)=>'translate3d('+x.toFixed(0)+'px,'+y.toFixed(0)+'px,0) scale('+k.toFixed(4)+')'
      if(tall){
        // Bands one above the other: the picture keeps its size and moves.
        const thin=.09*H,open=H-144-(n-1)*thin,ph=open+.16*W,pw=Math.max(ph*16/9,1.05*W)
        const x=Math.min(0,Math.max(W-pw,W*.62-c*pw))
        set('--pw',pw.toFixed(0)+'px');set('--ph',(pw*9/16).toFixed(0)+'px')
        set('--shut',at(x,.02*W-.17*ph,1));set('--wide',at((W-pw)*.56,0,1))
      }else{
        const thin=.096*W,open=W-(n-1)*thin,slant=.1584*H,pw=Math.max(H*16/9,open+2*slant),ph=pw*9/16
        const u=Math.min(W/100,H/56.25),band=Math.max(226,19.6*u),f=Math.max(.74,(open+slant)/pw)
        set('--pw',pw.toFixed(0)+'px');set('--ph',ph.toFixed(0)+'px')
        set('--shut',at(Math.min(-slant,Math.max(thin-pw,thin/2-slant/2-c*pw)),(H-ph)/2,1))
        set('--wide',at((open-slant-f*pw)/2,Math.min(0,Math.max(H-band-f*ph,H-band+6-.86*f*ph)),f))
      }
      // The small card first, the sharp picture as soon as it is decoded.
      const full=img.dataset.full
      if(full&&!this.app.reducedMotion?.test){delete img.dataset.full;const i=document.createElement('img');i.src=full;(i.decode?i.decode():Promise.reject()).then(()=>{img.src=full},()=>{i.onload=()=>{img.src=full}})}
    }
  }
  // What a page shows beside its list follows the row that is selected.
  follow(b){
    this.chartAhead()
    if(!b||this.shown===b)return
    this.shown=b
    const {action,road}=b.dataset,still=this.app.reducedMotion?.matches
    if(this.page==='roads'){
      const n=this.items.length,at=this.items.indexOf(b)
      this.root.querySelector('.lanes')?.style.setProperty('--at',at)
      this.items.forEach((e,i)=>e.style.setProperty('--past',Number(i>at)))
      const map=b.querySelector('.relief');if(map&&n)lightRoad(map,road,{},still)
    }else if(this.page==='routes'&&real){
      const view=pages.briefing(this,action),map=this.root.querySelector('.relief')
      this.root.querySelector('.profileBox').innerHTML=view.profile
      this.root.querySelector('.brief').innerHTML=view.html
      if(map)lightRoad(map,routeName,view,still)
    }else if(this.page==='events'&&real){
      const view=pages.eventBrief(this,action),map=this.root.querySelector('.relief')
      if(!view)return
      this.root.querySelector('.brief').innerHTML=view.html
      if(map)lightRoad(map,view.road,view,still)
    }
  }
  highlight(i,notify=true,scroll=true){
    if(!this.items?.length)return
    const len=this.items.length
    i=(i+len)%len
    if(i!==this.index&&notify)this.app.audio.cue('tap')
    if(notify)this.resting.again()
    this.index=i
    this.items.forEach((b,k)=>b.classList.toggle('selected',k===i))
    this.follow(this.items[i])
    if(this.page==='settings'){
      const text=this.root.querySelector('.optionHelp')
      if(text)text.textContent=helpOf(this.group,this.items[i].dataset.action)
    }
    if(scroll&&this.page!=='splits'&&this.page!=='roads')this.items[i].scrollIntoView({block:'nearest',inline:'nearest'})
  }
  move(step){
    if(this.page==='photo'){
      if(this.app.saving)return
      this.orbit.pitch+=step*.055
      if(this.orbit.seat)limitView(this.orbit)
      else this.orbit.pitch=clamp(this.orbit.pitch,.034,1.36)
      this.app.invalidate()
    }else if(!this.items?.length||this.page==='splits'){
      const box=this.root.querySelector('.stack')
      if(box)box.scrollTop+=step*64
    }else this.highlight(this.index+step)
  }
  key(code){
    if(this.app.taglio?.on){this.app.taglio.skip();return}
    if(this.letters){this.letters.key(code);return}
    if(this.workbench?.key?.(code))return
    if(this.page==='accordo'){
      const to={Escape:'back',KeyS:'accordo-skip',ArrowRight:'accordo-skip',ArrowLeft:'accordo-prev',Backspace:'accordo-prev'}[code]
      if(to)this.act(to)
      return
    }
    if(this.page==='controls'&&(code==='Enter'||code==='Space')){if(!matchMedia('(pointer:coarse)').matches)this.act('leve');return}
    // Two columns: the next one as it is seen.
    if(this.page==='leve'){
      const way={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down'}[code]
      if(way){const next=vicino(this.items,this.index,way);if(next!=null)this.highlight(next);return}
    }
    if(code==='F1'&&this.page==='title')return
    if(this.page==='settings'&&(code==='KeyQ'||code==='KeyE')){
      this.act('tab-'+((this.group+groups.length+(code==='KeyQ'?-1:1))%groups.length))
      return
    }
    if(code==='Escape'||code==='KeyP'&&this.page==='photo'){this.act('back');return}
    if(this.page==='photo'&&(code==='KeyF'||code==='KeyG')){
      this.act(code==='KeyF'?'aperture':'focus');return
    }
    if(code==='KeyF'){this.app.fullscreen?.();return}
    if(code==='KeyC'&&['photo','garage','workshop'].includes(this.page)){this.act('front');return}
    if(code==='KeyC'&&this.page==='finish'){this.act('replay');return}
    if(code==='KeyR'&&this.page==='finish'&&real&&this.app.state.course>=0){this.act('retryCourse');return}
    if(this.page==='replay'){if(['KeyC','Enter','Space','ArrowRight'].includes(code))this.act('nextShot');return}
    if(code==='KeyW'&&this.page==='pause'){this.act('resume');return}
    // Roads and the tiles of the title lie side by side.
    // On the title the large cards stand over the small ones and the tiles: the next one in that direction, as it is seen.
    if(this.page==='title'){
      const way={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down'}[code],next=way&&vicino(this.items,this.index,way)
      if(next!=null){this.highlight(next);return}
      if(way&&this.root.getBoundingClientRect?.().width)return
    }
    if(['roads','title'].includes(this.page)&&/^Arrow(Left|Right)|^Key[AD]$/.test(code)){this.highlight(this.index+(/Left|A$/.test(code)?-1:1));return}
    if(code==='ArrowDown'||code==='KeyS')this.move(1)
    if(code==='ArrowUp'||code==='KeyW')this.move(-1)
    if(code==='ArrowLeft'||code==='KeyA')this.act('decrease')
    if(code==='ArrowRight'||code==='KeyD')this.act('increase')
    if(code==='Enter'||code==='Space')this.act(this.page==='photo'?'download':'select')
    if(this.page==='photo'&&(code==='Equal'||code==='NumpadAdd'))this.zoom(-2)
    if(this.page==='photo'&&(code==='Minus'||code==='NumpadSubtract'))this.zoom(2)
  }
  // Behind the closed blades: the scenery of the place they open on comes from
  // the worker (landscape.js). Built on this thread at the jump it would stop
  // the page for a second, on a busy machine for four.
  arrived(d){
    const l=this.app.game?.landscape
    if(!l?.worker||!l.around||!Number.isFinite(d))return null
    const jobs=l.around(Math.floor(d/CHUNK)),there=()=>jobs.every(j=>l[j.kind].has(j.index))
    this.heading=d
    // (as long as packets come it is worth waiting: this thread would need just as long for the rest, and stand still meanwhile)
    return there()?null:new Promise(done=>{const t=performance.now(),look=()=>{const now=performance.now();there()||!l.worker||now-Math.max(t,l.news)>5000||now-t>20000?done():setTimeout(look,30)};look()})
  }
  // Which cut belongs to an action, and what stands on it.
  cutFor(name){
    const {app}=this,s=app.state,t=app.taglio,n=sprints.length,mode=s.competing?'race':'trial'
    const start=(course,mode)=>{const c=sprints[course];return {kind:'start',at:c?c.start:0,title:t.startTitle(course,mode),map:{from:c?c.start/LENGTH:0,to:c?c.finish/LENGTH:1}}}
    const free=at=>({kind:'start',at,title:'<b>'+pages.roadName+'</b><small>Free drive</small>',map:{from:0,to:0}})
    if(!real)return null
    if(name==='courseRace'||name==='courseTrial')return start(this.course??0,name==='courseRace'?'race':'trial')
    if(name==='retryCourse')return {...start(s.course,mode),again:true}
    if(name==='nextCourse')return start((s.course+1)%n,mode)
    if(name==='raceNow'||name==='trialNow')return start(-1,name==='raceNow'?'race':'trial')
    if(name==='restartNow'&&(s.competing||s.racing))return {...start(s.course,mode),again:true}
    // (at: where act() below will put the car. The blades stay closed until the workers have made the scenery there)
    const to={driveNow:0,travelNow:this.choice*STAGE,siteNow:lookouts[this.site]?.d,bookmarkNow:app.journey.option(s),freeNow:s.course>=0?Math.floor(s.d):0,restartNow:0}
    if(name in to)return free(to[name])
    const next=name==='quick'?app.next?.():name==='nextThing'?app.result?.next:name.startsWith('event-')?app.events?.()[Number(name.slice(6))]:null
    if(next&&app.play&&!next.locked){const c=sprints[next.course];return {kind:'start',at:this.startOf(next),title:next.title==='Drive'?'<b>First race</b><small>About a minute</small>':'<b>'+next.title+'</b><small>'+(next.line||'')+'</small>',map:{from:c?c.start/LENGTH:0,to:c?c.finish/LENGTH:1},again:s.finished&&next.course===s.course&&(!next.road||next.road===routeName)}}
    if(name==='garage'&&this.page!=='workshop')return {kind:'garage',at:this.Bench?.place}
    if(name.startsWith('car-')&&Number(name.slice(4))!==s.carId)return {kind:'car'}
    return null
  }
  // Another road: its strip becomes the whole screen, the others leave along
  // the cuts. The page that loads next opens with the same picture.
  openRoad(id,leave){
    const lane=this.root.querySelector('.lane[data-road="'+id+'"]'),img=lane?.querySelector('img'),lanes=this.root.querySelector('.lanes')
    if(!this.app.taglio?.able||!img?.getBoundingClientRect||this.leaving){if(!this.leaving)leave();return}
    this.leaving=true;globalThis.dispatchEvent?.(new Event('partenza')) // (anticipo.js: nothing new for the driver from here on)
    const W=innerWidth,H=innerHeight,r=img.getBoundingClientRect(),i=this.items.indexOf(lane),big=document.createElement('img')
    big.className='roadOpen';big.alt='';big.src=img.src
    const k=Math.max(r.width/W,r.height/H)
    lanes.before(big)
    const go=(n,frames,duration,delay=0)=>n.animate(frames,{duration,delay,easing:'cubic-bezier(.3,.7,.1,1)',fill:'both'})
    go(big,[{transform:'translate3d('+(r.left+r.width/2-W/2)+'px,'+(r.top+r.height/2-H/2)+'px,0) scale('+k+')'},{transform:'none'}],480)
    this.items.forEach((e,j)=>{
      const side=j<i?-1:1,base=getComputedStyle(e).transform
      if(j===i){go(e.querySelector('.pic'),[{opacity:1},{opacity:0}],70);return}
      go(e,[{transform:base},{transform:'translate3d('+side*(.16*H)*(j<i?-1:1)*-1+'px,'+side*H*1.05+'px,0) '+base}],380,Math.abs(j-i)*18)
    })
    this.app.audio?.cue?.('whoosh')
    setTimeout(leave,430)
  }
  async act(name,step=1){
    const app=this.app,p=app.prefs,s=app.state
    const event=s.racing||s.competing
    if(this.busy||this.page==='photo'&&app.saving&&name!=='back'&&name!=='resume')return
    if(this.page==='settings'&&name==='nextTab')name='tab-'+((this.group+1)%groups.length)
    if(this.page==='settings'&&name.startsWith('tab-')){
      const index=Number(name.slice(4))
      if(groups[index]){
        this.group=index;this.index=0;this.build();app.audio.cue('tap')
      }
      return
    }
    // A featured drive, here or on its own road (ospite.js). Then the title itself, from a pause or a result.
    if(name.startsWith('drive-')){invita(app,driveOf(name.slice(6)));return}
    if(name==='restartNow'&&app.ospite&&!event){invita(app,app.ospite.drive);return}
    if(name==='title'){
      if(s.pair)return
      app.journey.checkpoint(s,true);app.restart(openingAt(),'drive');app.sigla.begin();this.show('title',driven().length?Math.max(0,drives.indexOf(nextDrive(driven().at(-1)))):0)
      return
    }
    if(name.startsWith('duo-')){
      app.audio.cue('tap')
      await app.duo.act(name.slice(4),step)
      return
    }
    if(name.startsWith('leva-')){app.audio.cue('tap');this.leve.wait(name.slice(5));return}
    if(name==='leve-plain'){presa.plain();this.index=0;this.build();app.audio.cue('confirm');return}
    if(name==='accordo-skip'||name==='accordo-prev'){if(this.accordo)name==='accordo-skip'?this.accordo.skip():this.accordo.previous();return}
    if(name==='lobby'&&(event||s.pair||!app.duo.online))return
    if(s.pair&&['set-traffic','set-sky','set-weather','set-cinematic','set-rival','garage','route','race','trial','restart','restartNow'].includes(name))return
    if(name==='select'){
      if(this.items[this.index])this.act(this.items[this.index].dataset.action,step)
      return
    }
    if(name==='increase'||name==='decrease'){
      const right=name==='increase'
      if(this.page==='garage'){
        this.act('paint-'+((p.paints[s.carId]+colours.length+(right?1:-1))%colours.length))
      }else if(this.page==='photo'){
        this.orbit.azimuth+=right?.139:-.139;limitView(this.orbit);app.invalidate()
      }else if(this.page==='lobby'&&['duo-car','duo-sector'].includes(this.items[this.index]?.dataset.action))this.act('select',right?1:-1)
      else if(this.page==='settings'&&this.items[this.index]?.dataset.action!=='riprova'||this.page==='workshop'&&this.items[this.index]?.dataset.action!=='factory')this.act('select',right?1:-1)
      else if(this.page==='trial')this.act('set-rival',right?1:-1)
      else if(this.page==='race')this.act('set-difficulty',right?1:-1)
      else if(this.page==='course'&&this.items[this.index]?.dataset.action?.startsWith('set-'))this.act('select',right?1:-1)
      return
    }
    if((name==='repairDrive'||name==='pilotDrive')&&this.page==='pause'){
      this.close()
      app.action(name==='repairDrive'?'recover':'pilot')
      return
    }
    if(name==='back'||name==='resume'){
      app.audio.cue('back')
      if(name==='back')this.back()
      else this.close()
      return
    }
    if(name==='aperture'||name==='focus'){
      if(this.page!=='photo'||app.saving||name==='focus'&&!this.orbit.aperture)return
      const n=name==='focus'?(this.orbit.seat?cabinFocus:focusLabels).length:apertures.length
      this.orbit[name]=(this.orbit[name]+step+n)%n
      this.build();app.invalidate();app.audio.cue('tap');return
    }
    if(name==='front'){
      if(this.page==='photo'){
        if(app.saving)return
        this.photoIndex=(this.photoIndex+step+photoCount)%photoCount
        this.orbit=photoView(this.photoIndex,s.carId,this.orbit,s.l)
        this.build()
      }else this.orbit.azimuth=Math.cos(this.orbit.azimuth)>0?2.385:.759
      app.invalidate();return
    }
    if(name==='download'){
      app.photo();app.audio.cue('confirm');return
    }
    if(name.startsWith('set-')){
      const key=name.slice(4)
      if(lockReason(app,key))return
      if(event&&(key==='traffic'||key==='cinematic'||key==='difficulty'&&this.page!=='course')||s.competing&&key==='rival')return
      if(key==='leve'){app.audio.cue('confirm');this.go('leve');return}
      if(key==='accordo'){app.audio.cue('confirm');this.tune(presa.unknown);return}
      if(key==='scuola'){app.scuola.again();app.audio.cue('confirm');return this.close()}
      if(key==='fullscreen'){await app.fullscreen()}
      else if(key==='sfx'||key==='music'){
        p[key]=clamp(Math.round(100*p[key]+step*5),0,100)/100
        p.muted=false
      }else if(labels[key]){
        const n=key==='quality'?Math.min(apparecchio.presets,labels[key].length):labels[key].length
        p[key]=(p[key]+step+n)%n
        // The pace car only ever drove the fictional road.
        if(real&&key==='rival'&&p.rival===1)p.rival=step<0?0:2
        if(key==='track'){app.audio.switchTrack(p.track);p.muted=false;if(!p.music)p.music=.35}
      }else if(key==='cinematic'){
        if(!event&&!app.reducedMotion.matches)p.cinematic=!p.cinematic
      }else if(key!=='traffic'||!event)p[key]=!p[key]
      app.applyPrefs()
      if(key==='vibration')app.input?.feedback?.probe(app.input.pad,[0,.5,1][p.vibration]) // (how strong that is)
      if(this.page==='title')for(const [k,t] of pages.looks(app)){const b=this.root.querySelector('.viaRoad [data-action="set-'+k+'"]>span');if(b)b.textContent=t}
      else this.build()
      app.audio.cue('tap');return
    }
    if(name==='riprova'){if(!event&&!s.pair&&rete.riprova){rete.riprova();app.again()}return} // (the shorter programs, settings.js)
    if(!this.swapping&&!this.heard)app.audio.cue('confirm')
    // A finished sprint no longer locks the car or the start (Back to routes
    // -> Change car / Grand Tour / travel must work from the results).
    if(event&&s.started&&!s.finished&&(name.startsWith('car-')||name.startsWith('paint-')||name.startsWith('order-')||['factory','repaint','garage','workshop'].includes(name)))return
    if(event&&!s.finished&&(name.startsWith('site-')||name.startsWith('sector-')||['siteNow','travelNow','bookmarkNow','race','raceNow','lookouts','trialNow'].includes(name)))return
    if(s.competing&&['trial','endTrial','endTrialNow'].includes(name))return
    if(!s.competing&&['endRace','endRaceNow','standings'].includes(name))return
    // The workshop is still on its way: the button shows that the click was heard, and the page opens as soon as it is there, if the player is
    // still waiting for it. When it cannot be fetched, the plain page serves.
    if(name==='garage'&&real&&!this.Bench&&!this.swapping&&!this.heard){
      if(this.asked)return
      const ask=this.asked={},button=this.root.querySelector('[data-action="garage"]')
      button?.classList.add('waiting')
      return this.fetchBench().then(()=>{
        button?.classList.remove('waiting')
        if(this.asked!==ask)return
        this.asked=null;this.heard=true
        try{return this.act('garage',step)}finally{this.heard=false}
      })
    }
    // Whatever changes the scene goes through a cut (taglio.js); this comes
    // back here behind the closed blades.
    if(app.taglio?.able&&!this.swapping){
      if(this.cutting)return
      const cut=this.cutFor(name)
      if(cut){
        this.cutting=true
        app.taglio.run(cut.kind,{...cut,before:()=>this.arrived(cut.at),swap:()=>{this.swapping=true;try{return this.act(name,step)}finally{this.swapping=false}}}).finally(()=>{this.cutting=false;this.heading=null})
        return
      }
    }
    if(app.ospite&&ends(name))await congeda(app)
    if(name==='quick'){if(app.play)app.play('quick');else this.go('routes');return}
    if(name==='nextThing'){const n=app.result?.next;if(n&&app.play)app.play(n.id,n);return}
    if(name.startsWith('event-')){const e=app.events?.()[Number(name.slice(6))];if(e&&!e.locked)app.play(e.id,e);else app.audio.cue('lock');return}
    // The opening film once more (prologo.js). Meanwhile nothing is drawn, heard or steered behind it, and the button that ends it does nothing else here.
    if(name==='prologo'){
      const film=await import('./prologo.js').then(m=>m.mostra()).catch(()=>null)
      if(!film)return
      app.prologo=true;app.audio.sleep?.(true)
      try{await film.end}finally{
        app.prologo=false;app.audio.sleep?.(document.hidden);app.clearInput?.();if(app.input)app.input.pressed=Array(17).fill(true)
        app.invalidate()
      }
      return
    }
    if(name==='featured'||name==='ownRoad'){this.turn(name==='ownRoad');return}
    if(name==='credits')import('./licenze.js').then(m=>{this.licences=m.licences();if(this.page==='credits')this.build()}).catch(()=>{})
    if(name==='raceNow'){app.startCourse(-1,'race');return}
    if(name==='driveNow'){app.restart(0,'drive');return}
    if(name==='replay'){if(app.moviola?.ready&&this.page==='finish')this.go('replay',this.index);return}
    if(name==='nextShot'){app.moviola?.skip();return}
    if(name.startsWith('road-')){
      const id=name.slice(5),q=new URLSearchParams(location.search)
      // (this one already: its side of the title page)
      if(id===routeName){fronte.turn(true);this.history=[];if(!app.sigla.on&&app.sigla.begin){app.restart(openingAt(),'drive');app.sigla.begin()}this.show('title')}
      else{q.set('route',id);q.set('own',1);q.delete('drive');this.openRoad(id,()=>{location.search=q.toString()})}
      return
    }
    if(name.startsWith('course-')){
      const i=Number(name.slice(7))
      if(sprints[i]){this.course=i;this.go('course')}
      return
    }
    if(name==='courseRace'||name==='courseTrial'){app.startCourse(this.course??0,name==='courseRace'?'race':'trial');return}
    if(name==='retryCourse'){app.startCourse(s.course,s.mode,s.sfida);return}
    if(name==='nextCourse'){app.startCourse((s.course+1)%sprints.length,s.mode);return}
    if(name==='endRaceNow'){app.restart(s.d,'drive');return}
    if(name.startsWith('car-')){
      const id=Number(name.slice(4))
      this.busy=true
      try{await app.select(id);this.index=id;this.build()}finally{this.busy=false}
      return
    }
    if(name==='factory'||name==='repaint'||name.startsWith('order-')){
      const id=s.carId
      if(name==='factory'){
        p.designs[id]=designFor()
        p.paints[id]=lineup[id].tint
      }else if(name==='repaint'){
        p.paints[id]=(p.paints[id]+step+colours.length)%colours.length
      }else{
        const slot=Number(name.slice(6)),n=designOptions[slot].length
        p.designs[id][slot]=(p.designs[id][slot]+step+n)%n
      }
      app.setPaint();this.build();return
    }
    if(name.startsWith('paint-')){
      p.paints[s.carId]=Number(name.slice(6))
      app.setPaint();this.build();return
    }
    if(name.startsWith('site-')){
      const i=Number(name.slice(5))
      if(Number.isInteger(i)&&lookouts[i]){this.site=i;this.go('viewpoint')}
      return
    }
    if(name==='siteNow'){
      const site=lookouts[this.site]
      if(site&&this.page==='viewpoint')app.restart(site.d,'drive')
      return
    }
    if(name.startsWith('sector-')){
      this.choice=Number(name.slice(7));this.go('travel');return
    }
    if(name==='trialNow'){app.startCourse(-1,'trial');return}
    if(name==='freeNow'){app.restart(s.course>=0?Math.floor(s.d):0,'drive');return}
    if(name==='endTrialNow'){s.mode='drive';s.sfida=null;if(s.brio)s.brio.target=null;app.trial.start(s);s.valid=false;s.penalty=0;app.applyPrefs();this.close();return}
    if(name==='restartNow'){
      if(event)app.startCourse(s.course,s.mode,s.sfida)
      else app.restart()
      return
    }
    if(name==='bookmarkNow'){
      const d=app.journey.option(s)
      if(d)app.restart(d,'drive')
      else this.back()
      return
    }
    if(name==='travelNow'){app.restart(this.choice*STAGE,'drive');return}
    if(name==='garage')this.go(name,s.carId)
    else if(name==='trial'&&s.racing)this.go('endTrial')
    else this.go(name)
  }
}
