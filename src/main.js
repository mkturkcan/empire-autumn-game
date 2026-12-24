import {profiles,pixelBudget} from './fidelity.js'
import {Scelta} from './scelta.js'
import {machine,apparecchio} from './leggero.js'
import {showPlates} from './plates.js'
import {warmDevice} from './warmup.js'
import {primo} from './primo.js'
import {toppa} from './toppa.js'
import {sedile} from './sedile.js'
import {attesa,breath} from './attesa.js'
import {Journey} from './journey.js'
import {FramePacer,frameRates} from './pacing.js'
import {nextScale,resolutionPlan,urgentScale,Passo,WorkTimer} from './driving-resolution.js'
import {Borsa,SPESA,spesa,remember} from './borsa.js'
import {stillSamples} from './lens.js'
import {captureImpact} from './incident.js'
import {colpo} from './colpo.js'
import {premi} from './servizio.js'
import {designFor,normalizedPaint} from './livery.js'
import {SectorBook} from './sectors.js'
import {Trial,Records,Segment} from './trial.js'
import {medalTargets,medalFor,weatherPace} from './classification.js'
import {aims} from './tempi.js'
import {climate,weatherNames} from './climate.js'
import {Renderer} from './renderer.js'
import {Drive,TICK} from './drive.js'
import {lineup,colours,paint,rimessa} from './motor.js'
import {clamp,tunnelShade,sections,sprints,LENGTH,real,routeName,timeStr,roadPoint} from './route.js'
import {startPlace,sprintTitle,bestLook,clean} from './itinerary.js'
import {gridIn,parFor,wholePar} from './race.js'
import {choose,fisica,mark} from './fisica.js'
import {Input} from './input.js'
import {HUD} from './hud.js'
import {Menu} from './menu.js'
import {Duo} from './duo.js'
import {sgombrato} from './sgombero.js'
import {osserva,ritira,riserva,nome,ricordi} from './staffetta.js'
import {guardia,scoppia,svesti,rifiuti} from './guardia.js'
import {livree} from './vernice.js'
import {AudioDirector,tracks} from './audio.js'
import {Sigla,openingAt} from './sigla.js'
import {Taglio} from './taglio.js'
import {Brio} from './brio.js'
import {ripresa} from './ripresa.js'
import {Carriera,newcomer} from './carriera.js'
import {Sfide} from './sfide.js'
import {Primi} from './primi.js'
import {Comandi} from './comandi.js'
import {Scuola} from './scuola.js'
import {Moviola} from './moviola.js'
import {annota,ultimo,foto} from './cronaca.js'
import {allena,consegna,prendi} from './allestimento.js'
import {schiera} from './schiera.js'
import {lite,rich,TRIAL} from './leggero.js'
import {segna,caduta,cede} from './riserva.js'
import {CORTA} from './apparecchi.js'
import {commiato} from './commiato.js'
import {cala} from './cantina.js'
import {lineAt} from './traiettoria.js'
import {railKind} from './rails.js'
import {schermo} from './schermo.js'
import {invito,drives} from './invito.js'
import {fronte} from './fronte.js'
import {detto} from './pulsanti.js'
import {ospita,congeda,proprie,parti} from './ospite.js'

const params=new URLSearchParams(location.search)
const staging=params.get('test')==='1'
const canvas=document.getElementById('world')
const loader=document.getElementById('load')
const saveKey='empire-autumn-1'
// Rolling starts release the car at 72 km/h (45 mph); medal targets drop by
// the time a standing start loses reaching that pace (autodrive measured).
const rollingSpeed=20,rollingGain=1.6
// The remainder of a step the clock of the drive begins with: whole steps are added to it (pacing.js, seconds), so it never comes near an edge.
const PHASE=.3*TICK
const noted=new Set(['style','bank','spill','place','news','hint','boost','cut','smash','tumble','clacson'])
let chosenQuality=false
function settings(){
  const p={
    sky:0,weather:0,layout:0,difficulty:0,camera:0,car:0,assist:0,handling:0,gearbox:0,quality:0,dynamic:true,frameLimit:0,traffic:true,hands:true,imperial:true,vibration:2,padSteer:1,padDead:1,mapNorth:0,paceNotes:true,start:0,cinematic:!matchMedia('(prefers-reduced-motion: reduce)').matches,sway:matchMedia('(prefers-reduced-motion: reduce)').matches?0:2,impact:2,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,
    steering:0,reach:1,controlSize:1,contrast:1,leftPedals:false,
    muted:false,track:0,rival:0,sfx:.8,music:.38,fps:false,best:0,paints:lineup.map(c=>c.tint),designs:lineup.map(()=>designFor())
  }
  // Every road opens in the light and weather it looks best in, until the
  // player picks another there (kept per road in looks).
  p.looks={}
  if(bestLook)[p.sky,p.weather]=bestLook
  if(staging)return p
  let data
  try{data=JSON.parse(localStorage.getItem(saveKey))}catch{}
  if(!data)return p
  if(machine.failed)data.quality=0
  chosenQuality=Number.isFinite(data.quality)
  const caps={vibration:2,padSteer:2,padDead:2,steering:2,sway:2,impact:2,reach:2,controlSize:2,contrast:2,layout:1,difficulty:2,sky:2,weather:weatherNames.length-1,car:lineup.length-1,assist:1,handling:1,gearbox:1,camera:4,quality:Math.min(apparecchio.presets,profiles.length)-1,frameLimit:2,rival:2,track:tracks.length-1,mapNorth:1,start:1}
  for(const key in p){
    let value=data[key];if(key==='vibration'&&typeof value==='boolean')value=value?2:0 // (up to version 11 it was on or off)
    if(typeof value==='boolean'&&typeof p[key]==='boolean')p[key]=value
    if(typeof p[key]==='number'&&Number.isFinite(value)){
      if(key in caps)p[key]=clamp(Math.round(value),0,caps[key])
      else p[key]=clamp(value,0,key==='best'?1e6:1)
    }
  }
  if(!rimessa.includes(p.car))p.car=0 // (a car that stood behind ?garage=1)
  p.paints=p.paints.map((col,i)=>normalizedPaint(colours,col,data.paints?.[i]))
  p.designs=lineup.map((_,i)=>designFor(data.designs?.[i]))
  if(bestLook){
    const ok=v=>Array.isArray(v)&&v.length===2&&v[0]>=0&&v[0]<=caps.sky&&v[1]>=0&&v[1]<=caps.weather&&v.every(Number.isInteger)
    for(const [id,v] of Object.entries(data.looks||{}))if(ok(v))p.looks[id]=v
    ;[p.sky,p.weather]=p.looks[routeName]??bestLook
  }
  return p
}
// The browser's graphics process has died while the game was loading (too little memory, a driver that gave up): once more,
// then with the light game, then say so. Counted in the address, so that it never goes round in circles: a frame on somebody else's page may
// not be allowed to store anything.
function relaunch(){
  const u=new URL(location.href),n=Number(u.searchParams.get('lost'))||0
  if(n>1)return ''
  u.searchParams.set('lost',n+1);if(n||machine.mac)u.searchParams.set('lite',1)
  setTimeout(()=>location.replace(u.href),n?1500:700)
  return n?'The graphics driver stopped again. Starting once more with lighter graphics':'The graphics driver stopped. Starting again'
}
function fatal(e){
  console.error(e)
  loader.hidden=false;loader.className='error'
  document.getElementById('loadMessage').textContent=/webgl|context/i.test(e?.message)?
    'WebGL 2 is unavailable. Enable graphics acceleration in your browser and refresh this page.':
    'The game could not load. '+(e?.message||'Please check the game files and refresh.')
}
export class Strada {
  constructor(){
    this.prefs=settings()
    this.scelta=new Scelta(frameRates[this.prefs.frameLimit])
    this.pacer=new FramePacer()
    this.pacer.hold=this.scelta.hold(this.prefs.quality)
    this.hud=new HUD(name=>this.action(name))
    this.state=new Drive((type,data)=>this.event(type,data))
    this.state.brio=new Brio(this.state)
    this.trial=new Trial()
    this.records=new Records(staging)
    this.sectors=new SectorBook(staging)
    this.journey=new Journey(staging)
    this.progress=new Carriera(staging)
    this.sfide=new Sfide(this)
    this.primi=new Primi(this)
    this.comandi=new Comandi(this)
    this.scuola=new Scuola(this)
    this.audio=new AudioDirector(this.prefs)
    this.audio.onTrack=id=>{
      this.save()
      if(!this.menu.page)this.hud.toast('Now playing   /   '+tracks[id],3)
    }
    this.input=new Input(this)
    this.menu=new Menu(this)
    this.sigla=new Sigla(this)
    this.taglio=new Taglio(this)
    this.moviola=new Moviola(this)
    this.duo=new Duo(this,staging)
    this.hideHud=false
    this.record=false
    this.fps=0
    this.reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
    this.still=true;this.samples=0;this.saving=false
    this.step=PHASE
    this.last=0;this.lastDraw=0;this.autoScale=.88;this.cooldown=0
    this.job=null
    this.resetStats()
    this.frame=this.frame.bind(this)
    this.dirty=true
  }
  async prepare(){
    // Nothing is downloaded for a browser that cannot draw it.
    if(!staging&&real&&!machine.webgl)throw Error('No WebGL 2')
    // Files and set-up take about a tenth of the wait, linking the shader
    // programs most of it, the first frame the rest.
    const say=attesa(loader,document.getElementById('loadMessage'),!!window.__stradaFiles),report=(...a)=>{if(!this.lost)say(...a)}
    canvas.addEventListener('webglcontextlost',event=>{
      if(this.ready||commiato.gone)return
      event.preventDefault();this.lost=true;caduta()
      loader.hidden=false;loader.className=''
      const text=document.getElementById('loadMessage')
      loader.dataset.still='1'
      text.textContent=relaunch()
      if(!text.textContent){loader.className='error';text.textContent='The graphics driver stopped three times while loading. Close other tabs and programs, then try again.'}
    })
    commiato.prepara(this,()=>this.checkpoint?.())
    report(0,'Opening the route',.02)
    const game=this.game=new Renderer(canvas,v=>report(.09*v,v<.49?'Loading the landscape':'Preparing the road'))
    // A Mac: what its graphics driver refuses gives way to something shorter, or is left out; the full game gives way to the light one.
    if(machine.metal)guardia(game.r.getContext(),(p,o)=>nome(p,game.r,o)||game.r.info.programs?.find(x=>x.program===p)?.name||o||'(no name)',p=>{if(ritira(p,game.r)||svesti(livree,game.r,p))return;if(lite)scoppia(game.nature,game.r,p);else this.lighter()},riserva)
    if(machine.metal)ricordi(x=>rifiuti.push(x)) // (misurino.js: what was refused on an earlier visit stands in a player's report too)
    const trial=machine.mac&&!lite&&!staging
    if(trial)try{localStorage.setItem(TRIAL,'1')}catch{}
    // A visitor gets the opening titles. Scripts drive straight away unless
    // they ask for them (?title=1), and an invitation opens its own page.
    const titles=real&&!staging&&(params.has('title')||!navigator.webdriver&&!params.has('diagnostics')&&!location.hash)
    // A featured drive (invito.js): the world is made for its place, its weather, its light and its car from the start.
    const via=titles?invito.via:null
    if(via)ospita(this,via)
    game.from=via?via.d:titles?openingAt():0
    game.first=this.prefs.car
    await Promise.all([game.prepare(this.preset(),()=>{game.force=true;this.invalidate()}),this.trial.prepare(this.wholeBest(),staging)])
    this.hud.chart.attach(game)
    this.workTimer=new WorkTimer(game.r.getContext())
    const sample=this.audio.surfaceMaps(game.rig.u,game.r,game.funivia?.run)
      .then(()=>{this.state.sampleWater=game.trails.sample=this.audio.sonic.water})
    if(this.prefs.car)this.state.select(this.prefs.car)
    this.applyDesign()
    this.applyPrefs()
    this.state.reset(game.from)
    game.u.playerPos.value.copy(roadPoint(game.from,0,0)) // (the first picture is far off yet, but what stands near the car goes to the card before it, warmup.js)
    this.journey.begin(this.state)
    report(.1,'Preparing the light')
    // Sound, the rivals' racing line (15 ms and more) and where the rails stand (27 ms a side) now, not when the lights go out or the first car
    // comes near the edge: while the page waits for the graphics driver, and what is not through by then after it.
    const idle=staging?[]:[()=>this.audio.open(),...real?[()=>lineAt(0),()=>railKind(0,-1),()=>railKind(0,1)]:[]]
    await Promise.all([sample,warmDevice(game,(v,stage,next)=>report(.1+.85*v,stage,next==null?undefined:.1+.85*next),this.prefs.camera===4,idle)])
    report(.95,'Drawing the first view')
    if(idle.length){await breath();while(idle.length)idle.shift()()}
    const first=await primo(game.r.getContext(),()=>game.draw(this.state,0,null,true),v=>report(.95+.049*v,'Drawing the first view'))
    globalThis.__stradaBootTrace?.('first picture',first.programs,Math.round(first.ms))
    toppa(game,()=>game.draw(this.state,0,null,true))
    // (Safari on a phone tells nobody that it refuses a program, and what it was for would be missing: the first form with the short ones, then. Chrome on a Mac: guardia.js)
    if(!machine.metal){const gl=game.r.getContext();if(game.r.info.programs?.some(p=>p.program&&!gl.isContextLost()&&!gl.getProgramParameter(p.program,gl.LINK_STATUS))&&cede(CORTA))return location.reload()}
    // (whoever comes with a card gets the seat under its picture, ospite.js)
    if(machine.metal&&real&&!staging&&!invito.chosen){for(let i=0;i<9&&!sedile(game,this.state,true);i++);if(game.force)game.draw(this.state,0,null,true)}
    if(!staging&&real){if(!lite)schiera(game,()=>!this.state.started);this.taglio?.ready?.()} // the opponents' cars and the map of a start: ready before the first click
    this.samples=1;this.dirty=false
    this.hud.update(this.state,performance.now(),0)
    report(1,'Ready at '+startPlace)
    if(invito.sleeps)await invito.wakes // (the opening film still runs: the world waits, and leaves the graphics card to it)
    this.hud.root.hidden=staging&&!params.has('hud')
    if(staging)loader.hidden=true
    else{
      // (the picture of a drive that was picked meanwhile stays until its road is there: ospite.js)
      if(!invito.chosen)invito.lift()
    }
    segna('Driving') // (riserva.js)
    if(apparecchio.cellar)setTimeout(()=>cala(game.scene),3000)
    this.ready=true;game.quiet=()=>!!this.menu.page||this.sigla.on // (poi.js: the light game links the rest while nobody drives)
    game.stands=()=>Math.abs(this.state.vel||0)<.2&&!this.state.competing // (after a crash for example: poi.js, crumpled sheet on a Mac)
    // (whoever leaves for another road waits until the browser has linked what it has begun, and crumpled sheet takes longest of all, in the full game
    // minutes: begun only when somebody has driven himself for twelve seconds, there on a featured drive for four minutes, and not in the first seconds of a
    // page with a way out. Tools have it at once.)
    if(titles&&!params.has('diagnostics')){let own=0,last=0;game.unhurt=()=>{const s=this.state,t=performance.now(),m=this.menu;if(!m.page&&!this.sigla.on&&!s.autopilot&&s.vel>8)own+=Math.min(400,t-last);last=t;return own<(this.ospite&&!lite?24e4:12e3)||/^(title|roads|pause|finish)$/.test(m.page)&&t-m.since<8e3}}
    osserva(this)
    if(trial)setTimeout(()=>{if(!this.lost)try{localStorage.removeItem(TRIAL)}catch{}},15e3)
    if(params.has('gave')||machine.failed){
      this.hud.toast('The PC graphics did not run on this Mac. Back to the ones made for it.',7)
      try{localStorage.removeItem(TRIAL);const u=new URL(location.href);u.searchParams.delete('gave');history.replaceState(null,'',u)}catch{}
    }
    if(params.has('lost'))try{const u=new URL(location.href);u.searchParams.delete('lost');history.replaceState(null,'',u)}catch{}
    this.duo.ready()
    // A challenge on another road loaded this page: straight to its grid.
    const asked=titles&&Sfide.asked(params)
    if(asked)this.play(...asked)
    else if(titles&&invito.chosen)parti(this)
    else if(titles&&!this.menu.page){
      this.sigla.begin()
      this.menu.show('title',fronte.road?0:Math.min(invito.index,drives.length-1))
      if(invito.wish)this.menu.act(invito.wish)
    }
    if(machine.software&&!staging)this.hud.toast('Your browser draws without the graphics card. Turn on hardware acceleration in its settings for a smooth drive.',9)
    if(staging||import.meta.env.DEV||params.has('diagnostics')){
      Object.assign(window,{game,state:this.state,app:this,ready:true})
      if(staging)this.installStudio()
    }
    if(!staging)requestAnimationFrame(this.frame)
    const checkpoint=this.checkpoint=()=>this.state.pair?this.duo.checkpoint():this.sigla.on||this.journey.checkpoint(this.state,true)
    addEventListener('resize',()=>{this.plan=null;this.quality();game.resize();this.invalidate()})
    addEventListener('schermo',()=>{
      if(this.menu.page==='settings')this.menu.build()
    })
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)checkpoint()
      if(document.hidden&&this.state.started&&!this.menu.page&&!staging)this.menu.show('pause')
      this.audio.sleep(document.hidden)
      this.last=0
      this.clearInput()
      this.invalidate()
    })
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault()
      if(commiato.gone)return
      this.lost=true;caduta()
      this.audio.sleep(true)
      if(!this.menu.page)this.menu.show('pause')
      loader.hidden=false;loader.className='error'
      const plate=loader.querySelector('.plate')
      if(real&&plate){plate.src='./real/'+routeName+'.plate.jpg';plate.classList.add('visible')}
      document.getElementById('loadMessage').textContent='The graphics driver took a break. Your drive is saved and comes back in a moment.'
    })
    canvas.addEventListener('webglcontextrestored',()=>{
      // The scans no longer wait in main memory (sgombero.js): load again. Leaving
      // the page saves the drive.
      if(sgombrato().count)return location.reload()
      game.force=true
      this.workTimer=new WorkTimer(game.r.getContext())
      this.lost=false;this.last=0
      this.audio.sleep(false)
      loader.hidden=true
      this.invalidate()
    })
  }
  installStudio(){
    const g=this.game,s=this.state
    g.scale=1;g.nature.density=1;g.resize()
    window.show=(d=0,style='afternoon',view=0,orb=null,l=1.38,quick=false)=>{
      s.select(g.car.data.model??g.car.data.id)
      s.weather=g.rig.weather
      s.reset(d);s.l=l;s.lamps=tunnelShade(d)
      g.rig.style=style;g.camIndex=view
      this.hud.updatePrefs({...this.prefs,camera:view})
      g.force=true
      g.draw(s,0,orb)
      g.draw(s,0,orb)
      for(let i=1;i<(quick?1:Math.min(8,Number(params.get('samples'))));i++)g.refine(s,i)
      this.hud.nextMap=0
      if(!this.hud.root.hidden)this.hud.update(s,performance.now(),0)
    }
    window.garage=(what,keep)=>prendi(this,what,keep) // await garage('Clove Runner')
    window.show()
  }
  save(){
    const p=proprie(this) // (what the player has chosen: a featured drive is only a guest)
    if(bestLook&&p.looks){
      if(p.sky===bestLook[0]&&p.weather===bestLook[1])delete p.looks[routeName]
      else p.looks[routeName]=[p.sky,p.weather]
    }
    if(!staging)try{localStorage.setItem(saveKey,JSON.stringify(p))}catch{}
  }
  invalidate(){this.dirty=true}
  clearInput(){this.pacer.reset();this.input.clear();this.state.request=0;this.step=PHASE;this.last=0;this.resetStats()}
  resetStats(){this.stats={start:0,count:0,steady:0,seconds:0,fast:0,lag:0}}
  restart(distance=0,mode=this.state.mode,course=null){
    this.sigla.end()
    if(this.ospite&&!this.ospite.begins)congeda(this)
    this.moviola.clear()
    if(mode==='drive'||course==null)this.state.sfida=null
    this.state.difficulty=this.prefs.difficulty
    this.state.form=this.progress.data.form??newcomer
    this.state.rolling=this.prefs.start&&(mode==='trial'||mode==='race')?rollingSpeed:0
    this.state.fisica=choose(this.prefs.handling)
    this.state.reset(distance,mode,course)
    this.result=this.urto=null
    this.game.u?.courseLine?.value.set(this.state.start,this.state.finishLine)
    this.journey.begin(this.state)
    this.trial.start(this.state)
    this.sectors.result=null
    this.record=false
    this.game.crashes.reset();colpo.clear()
    this.hud.peer('')
    this.hud.expire(Infinity)
    this.game.trails.reset()
    this.game.leaves.reset()
    this.game.cockpit.repair?.()
    this.game.force=true
    this.hud.nextMap=0
    this.audio.bird=3
    this.menu.close()
    this.applyPrefs()
  }
  // Reference pace for a course (sprint index or -1 for the full road).
  paceTime(course){
    const pace=this.trial.pace
    if(!pace)return 0
    const c=sprints[course]
    return c?new Segment(pace,c.start,c.finish).duration:pace.duration
  }
  // Whole-road time trial best: real roads keep it with their own records.
  wholeBest(){return real?this.records.best('tour',this.discipline('trial',0)):this.prefs.best}
  // Par of a sprint (or -1, the whole road): measured where calibrated.
  par(course){return sprints[course]?parFor(course):wholePar()}
  // (with the four-wheel model measured for every car on every road, tempi.js; else from the par time)
  medalTargets(course,carId,weather=this.prefs.weather,rolling=this.prefs.start,model=fisica){
    const own=real&&model?aims(sprints[course]?course:-1,carId,weatherNames[weather],rolling):null
    if(own)return own
    const t=this.par(course)-(rolling?rollingGain:0)
    return t?medalTargets(t,carId,weatherPace(weatherNames[weather],model?carId:null)):null
  }
  // Rolling starts are quicker and keep times of their own, and so does each driving model (fisica.js).
  discipline(kind,rolling=this.prefs.start,model=fisica){return mark(rolling?kind+' rolling':kind,model)}
  // The best medal ever won on a course, in any car and weather. One that has been won stays won, whatever the targets are today.
  bestMedal(course){
    const key=sprints[course]?course:'tour'
    let best=real&&sprints[course]?this.progress.medal(routeName,course):0
    for(const model of [0,1])for(const rolling of [0,1])for(const kind of ['trial','race'])for(let w=0;w<weatherNames.length;w++)for(let c=0;c<lineup.length;c++){
      const t=this.records.best(key,this.discipline(kind,rolling,model),w,c)
      if(t)best=Math.max(best,medalFor(t,this.medalTargets(course,c,w,rolling,model)))
    }
    return best
  }
  // "Split 1   0:21.34   −0.42 s": against the best run, or in a race the
  // time behind whoever came through first.
  // Real roads: the same as one large figure. In a race against the first
  // car through, in a trial against the best run, without one just the time.
  gateInfo({i,d,time}){
    const s=this.state,label='Split '+(i+1),said=(gap,note)=>({label:label+'   '+timeStr(time),big:(gap<0?'−':'+')+Math.abs(gap).toFixed(2),note,tone:gap<0?'good':'bad'})
    if(s.race){
      const own=s.race.player.gates?.[i],first=s.race.order.filter(r=>!r.player&&r.gates?.length>i).sort((a,b)=>a.gates[i]-b.gates[i])[0]
      return own!=null&&first?said(own-first.gates[i],'to '+first.name):{label:label+'   '+timeStr(time),big:'Leading',tone:'good'}
    }
    const line=s.racing?this.trial.target(this.prefs.rival):null
    return line?said(time-line.split(d),'to your best run'):{label,big:timeStr(time)}
  }
  splitNote({i,d,time}){
    const s=this.state,line=s.racing?this.trial.target(this.prefs.rival):null
    let gap=line?time-line.split(d):null
    if(s.race){
      const own=s.race.player.gates?.[i],first=Math.min(...s.race.order.filter(r=>!r.player&&r.gates?.length>i).map(r=>r.gates[i]))
      if(own!=null&&Number.isFinite(first))gap=own-first
    }
    return 'Split '+(i+1)+'   '+timeStr(time)+(gap!=null?'   '+(gap<0?'−':'+')+Math.abs(gap).toFixed(2)+' s':s.race?'   Leading':'')
  }
  // What there is to do besides races (sfide.js): play one, name the next.
  play(id,options){return this.sfide.play(id,options)}
  next(){return this.sfide.next()}
  events(){return this.sfide.events()}
  // The time a clean run needs here today, in this car and weather.
  fair(course){return this.par(course)*(this.state.car.pace??1)*weatherPace(weatherNames[this.prefs.weather],fisica?this.state.carId:null)}
  // On the pages where a race is chosen: the dressed cars of the five opponents, one per idle moment.
  rivals(){if(real)allena(this,gridIn(this.prefs.weather===4))}
  // Start a timed course: a sprint index or -1 for the full road.
  startCourse(course,mode,sfida=null){
    const c=sprints[course]
    // The same grid again, or the very first one: no waiting about.
    this.state.countdownLength=real&&(this.lastCourse===course||!this.progress.data.runs)?3.3:4
    this.lastCourse=course
    this.state.sfida=sfida
    this.restart(c?c.start:0,mode,c?course:null)
    if(c&&real)this.state.courseName=sprintTitle(course)
    // Something to beat before there is a best run.
    this.state.targets=real&&mode==='trial'?this.medalTargets(course,this.state.carId):null
  }
  async select(id){
    const s=this.state
    this.wunsch=id
    if(id===s.carId||!rimessa.includes(id)||(s.competing||s.racing)&&s.started&&!s.finished)return // (a car that is still being built has no body yet, motor.js)
    // Two cars chosen quickly one after the other: the last one holds, whichever of their files comes in last.
    await Promise.all([this.game.model?.(id),this.game.lieve?.(id)])
    if(this.wunsch!==id)return
    await this.game.changeCar(id,this.prefs.paints[id])
    this.state.select(id)
    this.prefs.car=id
    this.applyDesign()
    this.save()
    this.invalidate()
  }
  applyDesign(){
    if(real){consegna(this,this.ospite?.order);return} // the order of the garage (officina.js), or of a featured drive
    const id=this.state.carId
    this.game.car.setPaint(this.prefs.paints[id])
    this.state.railPaint=paint(this.prefs.paints[id]).toArray()
    this.game.car.setDesign(this.prefs.designs[id])
  }
  setPaint(){
    this.applyDesign()
    this.save()
    this.invalidate()
  }
  // Pictures a second to aim at: the wish in whole refreshes of this screen (pacing.js). A screen that could
  // do more than 90 gets what it can, not a picture reduced for it.
  wanted(){
    const limit=frameRates[this.prefs.frameLimit],r=this.pacer.rate(limit)
    return Math.round(limit||r<=90?r:r/Math.ceil(r/90-.01))
  }
  // A test page may ask for any preset of the full game. The light one has its own and no other: with the ranges of the finest preset, a page that was meant to
  // show what a Mac shows had its trees whole twice as far out, and every pop-in that was measured on it was one that no Mac has.
  preset(){return lite&&staging?1:staging?this.prefs.quality:this.scelta.level(this.prefs.quality)}
  quality(){
    // Auto (0) stands for the preset that suits this computer (scelta.js).
    const g=this.game,q=this.preset()
    const rate=this.wanted()
    this.scelta.pace(rate)
    const frugal=this.scelta.frugal(this.prefs.quality)
    if(this.plan&&frugal!==!!this.plan.frugal)this.pacer.hold=this.scelta.hold(this.prefs.quality)
    if(!this.plan||q!==this.plan.profile||rate!==this.plan.rate||frugal!==!!this.plan.frugal){
      g.images?.select(q);this.scelta.sky=g.rig?.weather??2
      this.plan=resolutionPlan(profiles[q],g.canvas.clientWidth,g.canvas.clientHeight,devicePixelRatio,rate,this.scelta.room(this.prefs.quality),staging||!!globalThis.__film)
      Object.assign(this.plan,{profile:q,rate,sky:this.scelta.load,frugal})
      if(frugal)this.plan.initial=this.plan.maxScale=Math.max(this.plan.floor,.8*this.plan.initial)
      this.autoScale=this.plan.initial
      ;(this.passo??=new Passo()).reset(performance.now());this.borsa?.rest()
      this.cooldown=0
    }
    const {view,scale,mirrorScale,driving}=pixelBudget(q,this.autoScale,this.still,this.prefs.dynamic)
    const fine=staging||!!globalThis.__film||this.menu?.page==='photo'
    if(g.view!==view||g.scale!==scale||g.mirrorScale!==mirrorScale||g.adaptive!==driving||g.fine!==fine){
      this.workTimer?.reset()
      g.fine=fine
      g.setFidelity(view,scale,mirrorScale,driving)
    }
  }
  // The light game and the full one are two sets of programs and pictures (leggero.js): the page
  // loads again. pagehide has saved the drive; where nothing can be saved, the address says it.
  again(){
    this.swap=false;this.lost=true;this.save()
    loader.hidden=false;loader.className=''
    document.getElementById('loadMessage').textContent='Changing the graphics'
    let kept;try{kept=JSON.parse(localStorage.getItem(saveKey))?.quality}catch{}
    if(kept===this.prefs.quality)return location.reload()
    const u=new URL(location.href);u.searchParams.set('lite',this.prefs.quality<2?1:0);location.replace(u.href)
  }
  // The full game does not run here: the light one, now and the next time.
  lighter(){
    if(this.lost)return
    const u=new URL(location.href);u.searchParams.delete('lite');u.searchParams.set('gave',1);try{history.replaceState(null,'',u)}catch{}
    this.prefs.quality=0;this.again()
  }
  applyPrefs(){
    const p=this.prefs,g=this.game,s=this.state
    this.swap=!staging&&this.scelta.other(p.quality)
    const light=s.pair&&this.duo.setup||p
    const style=['journey','afternoon','sunset'][light.sky]
    if(g.rig.style!==style||g.rig.weather!==light.weather)g.force=true
    s.weather=g.rig.weather=light.weather
    climate(s,light.weather,s.d)
    g.rig.style=style
    g.camIndex=p.camera;g.motion=p.motion
    if(s.pair||!p.cinematic||this.reducedMotion.matches)s.incident=null
    g.cockpit.imperial=!!p.imperial
    g.cockpit.hands=p.hands
    this.quality()
    if(!s.racing&&!s.competing&&!s.pair)s.fisica=choose(p.handling) // (a timed run ends with the handling it began with)
    s.assist=['tour','sport'][p.assist] // ('off', only the brakes help, exists in telaio.js but not in the menu yet: a beginner with keys cannot hold it)
    colpo.forza=this.reducedMotion.matches?0:[0,.45,1][p.impact??2]
    colpo.cinema=!!p.cinematic&&!this.reducedMotion.matches
    s.brio.imperial=!!p.imperial
    ripresa.amount=[0,.45,1][p.sway]
    s.manual=p.gearbox===1
    if(!s.manual)s.request=0
    if(!s.competing)s.difficulty=p.difficulty
    s.trafficEnabled=p.traffic&&!s.racing&&!s.competing&&!s.pair&&!this.sigla?.on
    s.updateTraffic(0)
    this.trial.show(s,p.rival)
    this.audio.apply()
    this.hud.updatePrefs(p)
    this.hud.nextMap=0
    this.save()
    this.invalidate()
  }
  async fullscreen(){
    try{await schermo.toggle()}catch{this.hud.toast('Fullscreen is unavailable in this browser')}
    this.invalidate()
  }
  async photo(){
    if(this.saving||this.lost||this.menu.page!=='photo')return
    const {state:s,game:g}=this
    const orbit=this.menu.orbit
    const button=this.menu.root.querySelector('[data-action="download"]')
    const label=button?.innerHTML
    const name=real?clean(sections[Math.min(sections.length-1,s.sector)].name):sections[Math.min(5,s.sector)].name
    const pixels=apparecchio.photo // (3840x2160 in 16:9; a phone 1920x1080)
    this.saving=true
    if(button){button.disabled=true;button.textContent='Exposing…'}
    try{
      g.resize(pixels)
      g.draw(s,s.time,{...orbit},true)
      // One GPU submission per refresh keeps large captures responsive.
      for(let i=1;i<stillSamples(orbit,true);i++){
        await new Promise(resolve=>requestAnimationFrame(resolve))
        if(this.lost||this.menu.page!=='photo'||this.menu.orbit!==orbit||g.force)return
        g.refine(s,i)
      }
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
      if(!blob)throw new Error('Empty image')
      const a=document.createElement('a')
      a.href=URL.createObjectURL(blob)
      a.download='Empire Autumn - '+name+' - '+Date.now()+'.png'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),3000)
      this.sfide.photo(s)
    }catch(error){
      console.warn('Photo unavailable',error)
      this.hud.toast('Could not save this photo')
    }finally{
      if(button){button.disabled=false;button.innerHTML=label}
      this.saving=false
      if(!this.lost)g.resize()
      this.invalidate()
    }
  }
  action(name){
    if(this.taglio?.kind==='foto')return // (the drive is over, the photo finish stands on the screen: taglio.js listens itself)
    if(!this.ready||this.menu.page)return
    const s=this.state,p=this.prefs
    if(name==='photo'||name==='recover')this.comandi.fatto(name==='photo'?name:'back')
    if(name==='pause'||name==='photo'){
      this.audio.cue('confirm')
      this.menu.show(name)
    }
    if(name==='sound'){
      p.muted=!p.muted
      this.applyPrefs()
      this.audio.cue('tap')
    }
    if(name==='hud'){
      this.hideHud=!this.hideHud
      this.hud.root.hidden=this.hideHud
      this.hud.nextMap=0
    }
    if(name==='recover')this.rimetti()
    if(name==='upshift'||name==='downshift')s.paddle(name==='upshift'?1:-1)
    if(name==='pilot'){
      if(s.competing)this.hud.toast('Cruise is off during races')
      else if(s.racing)this.hud.toast('Cruise is off during time trials')
      else s.toggleCruise()
    }
    if(name==='camera'){
      if(s.wrecked&&s.incident){s.incident=null;this.invalidate();return}
      p.camera=(p.camera+1)%5
      this.applyPrefs()
      this.comandi.vista(p.camera)
    }
    if(name==='next'||name==='previous'){
      p.muted=false
      if(!p.music)p.music=.38
      this.audio.switchTrack((p.track+(name==='next'?1:tracks.length-1))%tracks.length)
      this.applyPrefs()
    }
    if(name==='full')this.fullscreen()
    this.invalidate()
  }
  // Back on the road, whole again: by itself after a real crash (colpo.js, dopo), with R at any time. The picture breaks into three, and between the pieces
  // the car rolls already (taglio.js, rimette).
  async rimetti(){
    const s=this.state,t=this.taglio
    if(s.finished||s.countdown>0&&(s.racing||s.competing)||!s.time&&!s.started&&!s.wrecked)return
    if(s.pair)return s.recover() // (two clocks have to agree)
    await t.rimette({sign:this.segno(),swap(){s.recover();ripresa.lontano=true}})
  }
  // The small sign on the first piece: how fast it was, what became of the car, or that it is whole again (in a trial with what that costs).
  segno(){
    const s=this.state,b=s.volo,u=this.urto,mph=this.prefs.imperial,big=(n,a,c)=>'<b>'+n+'</b><span>'+a+'<small>'+c+'</small></span>'
    if(u&&u.v>5&&s.time>=u.t&&s.time-u.t<7)return big(Math.round(u.v*(mph?2.23694:3.6)),mph?'mph':'km/h','Impact')
    const what=b&&(b.level<.2?'Rolled over':b.far>0?'Off the road':b.stuck>.4||b.wedged>1?'Stuck':'')
    if(what)return '<span>'+what+'</span>'
    return s.racing?big('+2','s','Repaired'):'<span>Repaired</span>'
  }
  event(type,data){
    if(this.sigla?.on)return // the opening drive makes no noise and keeps no score
    const {state:s,hud,game:g}=this
    this.audio.cue(type,data)
    if(noted.has(type)){this.note(type,data);return}
    if(type==='blowout')this.input.feedback.blowout()
    if(type==='atterra')this.input.feedback.land(data)
    if(type==='impact'){
      hud.expire(Infinity)
      // (the hardest blow of the last seconds: the sign of a recovery tells it)
      if(data.critical||data.deltaV>=7){const v=Math.abs(data.speed||0),u=this.urto;if(!u||s.time<u.t||s.time-u.t>4||v>u.v)this.urto={v,t:s.time}}
      if(data.critical)s.incident=captureImpact(s,data,!s.pair&&this.prefs.cinematic&&!this.reducedMotion.matches)
      this.input.feedback.impact(data)
      colpo.hit(s,data)
      g.crashes.impact(data)
      g.cockpit.impact?.(data)
      if(data.penalty>0)hud.toast((data.soft?'Off the road':'Impact')+'   +'+data.penalty+' s',1.45)
    }
    if(type==='recover'){
      this.urto=null // (told once, see segno)
      this.input.feedback.stop()
      colpo.clear()
      if(real)g.crashes.rebase(s) // everything on the car is whole again; what lies on the road stays there
      else g.crashes.reset(s)
      if(real)g.trails.stacca(s);else g.trails.reset() // (the skid marks of the crash stay, too)
      g.leaves.reset()
      g.cockpit.repair?.()
      g.force=true
      if(this.taglio.kind!=='recover')hud.toast('Car repaired'+(data?.penalty?'   +'+data.penalty+' s':''),1.55) // (else a small sign says it, see segno)
    }
    if(type==='shiftLimit')hud.toast('Too fast for that gear',1.18)
    if(type==='pilot')this.audio.cue(data?'confirm':'back')
    if(type==='gate'){if(real)hud.gate(this.gateInfo(data));else hud.toast(this.splitNote(data),3)}
    if(type==='split')hud.toast(this.sectors.notice(s,this.trial,this.prefs.rival),3)
    if(type==='finish'){
      if(s.pair){this.menu.show('duoFinish');return}
      const sprint=s.course>=0
      const key=sprint?s.course:'tour'
      const kind=real?this.discipline(s.competing?'race':'trial'):s.competing?'race':'trial'
      // Real roads: the best of this car in this weather. The ghost is the
      // best run in this weather in any car.
      const w=this.prefs.weather
      const before=real?this.records.best(key,kind,w,s.carId):this.records.best(key,kind)
      if(sprint||real){
        const ghost=real?this.trial.personal?.duration:before
        if(s.racing&&s.valid&&(!ghost||s.timing<ghost))this.record=true
      }else if(s.racing&&s.valid&&(!this.wholeBest()||s.timing<this.wholeBest())){
        this.record=true
        if(!real){this.prefs.best=s.timing;this.save()}
      }
      const time=s.timing
      const counted=s.competing?s.race?.player.finishTime!=null:s.racing&&s.valid
      const fresh=counted&&!s.sfida?.counts&&!s.sfida?.marks&&this.records.submit(key,kind,w,time,real?s.carId:null)
      const targets=this.medalTargets(s.course,s.carId)
      this.result={course:s.course,kind,time,previous:before,fresh,targets,
        medal:counted?medalFor(time,targets):0,place:s.competing?s.race.place:0}
      this.journey.finish(s)
      this.sectors.finish(s,this.trial,this.prefs.rival)
      if(s.sfida?.counts)this.record=false
      this.trial.finish(s,this.record,!staging)
      if(real)this.sfide.finish(this.result)
      const near=real&&s.competing&&!s.sfida?.marks?foto(s):null,results=()=>this.taglio.run('results',{title:this.taglio.finishTitle(),swap:()=>{this.taglio.cala();this.menu.show('finish')}})
      if(near?.margin<=.15)this.taglio.foto(near).catch(e=>console.error(e)).then(results) // (next to nothing between two cars: that moment once more)
      else results()
    }
  }
  // One effect that fails must not freeze the picture for the rest of the
  // drive: say what it was, sweep away what flies about, and draw on.
  mend(e){
    const n=this.faults=(this.faults||0)+1,c=this.game.crashes
    if(n<4||n===40)console.error(e)
    try{
      for(const k of ['sparks','fragments','parts','plumes','flares','motion'])c[k]?.clear?.()
      c.queue.length=c.rivals.length=0
      this.game.trails.reset();this.game.leaves.reset()
      if(n===12)c.reset()
    }catch(e){if(n<4)console.error(e)}
  }
  // Points, places, race news and hints (brio.js, race.js). The display shows
  // them its own way (hud.brio); without it, a line of text.
  note(type,data){
    const {hud,state:s}=this
    if(type==='style'){this.input.feedback.style(data);if(real)ripresa.answer(data);if(data.turn)this.comandi.fatto('turn')}
    if(type==='clacson')return
    if(type==='smash'||type==='tumble')return s.brio[type](data)
    if(type==='boost'||type==='cut')return
    // One message at a time. A place won is told with its points, and while a
    // hint teaches something the race news keep quiet.
    if(real&&(type==='place'&&(data.to<data.from||this.primi.now)||type==='news'&&this.primi.now&&data.tone!=='bad'))return
    if(type==='news'||type==='place'){this.busy=s.time+2.4;if(real&&this.primi.now)this.primi.drop(false,s)}
    // Free driving pays too, a little, whenever a combo is brought home.
    if(type==='bank'&&s.mode==='drive'&&real)this.progress.earn(Math.min(90,data.points/22),'Free drive')
    if(hud.brio)return hud.brio(type,data)
    if(type==='style')hud.toast(data.label+'   '+data.points+(data.times>1?'   ×'+data.times:''),1.3)
    if(type==='spill')hud.toast(data.why+'   −'+data.points,1.3)
    if(type==='news')hud.toast(data.text+(data.note?'   '+data.note:''),2.4)
    if(type==='hint'&&!data.done)hud.toast(data.text+(data.keys?.length?'   '+(this.input.controller?data.pads.map(detto):data.keys).join(' / '):''),5)
  }
  measure(now,dt){
    const f=this.stats
    // A sudden load (rain starts, the wood closes in) sheds resolution within a
    // dozen frames, not after the one-second window. A step costs nothing.
    if(this.prefs.dynamic&&this.plan?.passo){
      // (the light game on a canvas as large as the screen: picture by picture, and never because the processor is late)
      const next=this.passo.step(now,dt,this.autoScale,this.plan,this.workTimer.said,this.work||0)
      if(next!==this.autoScale){this.autoScale=next;this.quality()}
    }else if(this.prefs.dynamic){
      const quick=urgentScale(this.autoScale,this.plan,this.workTimer)
      if(quick!==this.autoScale){this.autoScale=quick;this.cooldown=now+1060;this.quality()}
    }
    const target=this.plan?.rate||60
    if(!f.start){f.start=now;return}
    f.count++
    // Include every interval in displayed FPS. Use only normal frame
    // intervals to decide whether fewer shaded pixels would actually help.
    if(dt>0&&dt<.157){
      f.steady++;f.seconds+=dt
      if(dt*target>1.32)f.lag++
      if(dt*target<1.08)f.fast++
    }
    const elapsed=now-f.start
    if(elapsed<1160)return
    this.fps=1000*f.count/elapsed
    if(this.prefs.dynamic&&now>this.cooldown&&f.seconds>.59){
      const ms=this.workTimer.cost(),v=this.game.mainTarget?.viewport
      this.game.contorni?.look(this.autoScale)
      this.scelta.sky=this.game.rig.weather
      // A strong Mac: its trees give before the picture turns soft, and take what is left over (borsa.js). Only when they have no more to give is it a matter of the machine.
      if(rich&&this.plan.passo&&!spesa.fissa){
        const was=spesa.value;spesa.value=(this.borsa??=new Borsa()).beat(was,SPESA,elapsed/1000,this.autoScale,this.plan,ms,this.fps)
        if(spesa.value!==was)remember()
      }
      const bare=!rich||spesa.value<1.02*SPESA[0]
      if(v)this.scelta.lesson(this.prefs.quality,ms,v.z*v.w/1e6,this.fps,this.work,bare)
      const next=this.plan.passo?this.autoScale:nextScale(this.autoScale,this.plan,f,target,ms)
      if(this.scelta.beat(this.pacer,this.plan,this.autoScale,ms,this.fps,bare))this.quality()
      else if(next!==this.autoScale){
        this.cooldown=now+(next>this.autoScale?3390:1060)
        this.autoScale=next
        this.quality()
      }
    }
    this.resetStats()
  }
  // Lines of light (filo.js) for the menus: fetched and compiled while the title
  // stands, and not at all on weak machines and phones.
  async wire(){
    const g=this.game
    if(this.wiring||!real||staging||!g?.r?.compileAsync||g.view.label==='Low'||this.reducedMotion.matches)return
    this.wiring=true
    try{const {Filo}=await import('./filo.js'),f=new Filo(g);await f.warm();g.filo=f}catch(e){console.warn('Without lines of light:',e)}
  }
  // A picture that stands for several refreshes (60 on a screen with 120 Hz) is made ahead: in a task of its own right after the callback, and it goes to
  // the screen at the beginning of the next beat (g.show). Drawn within the callback it appeared as soon as it was finished, after one refresh, two or
  // three, as the work of processor and card happened to end before or after a refresh of 8 ms: 60 pictures a second that did not look like it. Now both
  // together may take two refreshes and more, and every picture still stands for the same time.
  ahead(job){
    this.job=job
    if(!this.bell){const c=new MessageChannel();c.port1.onmessage=()=>this.doJob();this.bell=c.port2}
    this.bell.postMessage(0)
  }
  doJob(){const job=this.job;this.job=null;if(job&&!document.hidden&&!this.lost&&!this.saving)job()}
  frame(now){
    requestAnimationFrame(this.frame)
    if(this.job)this.doJob() // (a busy computer: its turn has not come yet, so now, before time goes on)
    if(document.hidden||this.lost||this.saving||this.prologo)return // (prologo: the opening film plays over everything, menu.js)
    const s=this.state,g=this.game,began=performance.now(),rate=frameRates[this.prefs.frameLimit]
    let deep=false
    // Settings closed with a preset of the other kind; or the title shows that this computer is slower than its name.
    if((this.swap?this.menu.page!=='settings':this.menu.page==='title'&&this.scelta.other(this.prefs.quality))&&!s.racing&&!s.competing&&!s.pair)return this.again()
    const seconds=this.last?this.pacer.seconds(now-this.last):0
    this.last=now
    g.landscape.expect?.(this.menu.page?this.menu.leads():[])
    const input=this.input.read()
    this.hud.pad=this.input.controller
    this.scuola.watch(s,now)
    if(s.pair)this.duo.tickGate()
    if(g.look.update(input,seconds,!!this.menu.page,this.reducedMotion.matches))this.invalidate()
    const parked=!s.pair&&!this.scuola.on&&!s.time&&!s.started&&!s.autopilot&&s.rain<.01&&!(s.countdown>0)&&
      !input.brake&&!input.hand&&!input.throttle&&!input.turn
    // The cards of the title page cover everything: no picture is made behind them. (The full game first learns there how fast this computer is.)
    if(this.menu.page==='title'&&!fronte.road&&this.sigla.moving&&!this.taglio?.on&&!staging&&(lite||performance.now()-this.menu.since>9e3)){this.dirty=true;return}
    const opening=this.sigla.moving,reel=!opening&&this.moviola.run(now)
    // The camera of the garage walks round the car: film, at the resolution of a still.
    const bench=!opening&&!reel&&this.menu.workbench?.moving?this.menu.workbench:null
    const still=!!this.menu.page&&!opening&&!reel&&!bench||parked&&!reel&&!bench||this.duo.locked
    const photo=this.menu.page==='photo'
    if(this.still!==(still||!!bench)||this.exposed!==photo){
      this.still=still||!!bench
      this.exposed=photo // (photo mode draws more points than the drive: quality)
      this.dirty=true
      this.fps=0
      this.resetStats()
      this.passo?.reset(now);this.borsa?.rest() // (a drive begins: the size of the picture may move quickly for some seconds)
      this.scelta.sky=g.rig.weather // (under a sky where a point costs something else a drive begins with another size: fidelity.js skyCost)
      if(still&&this.scelta.settle()||this.plan?.passo&&this.plan.sky!==this.scelta.load&&this.plan.floor<this.plan.maxScale)this.plan=null
      this.quality()
    }
    if(bench&&!still){
      if(!this.pacer.present(now,frameRates[this.prefs.frameLimit],this.dirty))return
      bench.step(Math.min(.1,(now-this.lastDraw)*.001))
    }else if(reel&&!still){
      if(!this.pacer.present(now,frameRates[this.prefs.frameLimit],this.dirty))return
      this.moviola.step(Math.min(.1,(now-this.lastDraw)*.001))
      this.measure(now,(now-this.lastDraw)*.001)
    }else if(opening&&!still){
      this.step+=clamp(seconds,0,.1)
      while(this.step>=TICK){this.step-=TICK;this.sigla.tick(TICK)}
      if(!this.pacer.present(now,frameRates[this.prefs.frameLimit],this.dirty))return
      this.sigla.step(Math.min(.1,(now-this.lastDraw)*.001))
      this.measure(now,(now-this.lastDraw)*.001)
    }else if(!still){
      if(g.waiting&&this.pacer.due(now,rate)&&this.workTimer.last(()=>g.show()))this.taglio.drawn()
      // warp and robot are for the automated checks (tools/play.mjs,
      // tools/race-check.mjs): a faster clock and a driver that isn't you.
      // (behind the closed pieces of a recovery the drive stands, clock and rivals too)
      this.step=this.taglio.fermo?0:this.step+colpo.tempo(s,clamp(seconds,0,.1))*(this.warp||1)
      while(this.step>=TICK&&!s.finished){
        this.step-=TICK
        this.hands=this.robot?this.robot(s,input):input // a robot is taught like everybody else (primi.js)
        s.tick(this.hands)
        this.moviola.tick(s)
        this.input.feedback.sample(s,TICK)
        if(s.racing)this.trial.tick(s)
        if(real&&s.competing&&annota(s,this.prefs.imperial)==='last'){this.hud.gate(ultimo(s,this.prefs.imperial));this.audio.cue('split')}
        if(colpo.dopo(s)&&!this.taglio.on)this.rimetti()
      }
      premi(s,!!this.hands?.horn||!!input.horn,clamp(seconds,0,.1)) // horn, siren, stop arm (servizio.js)
      if((this.taglio.hold||this.scuola.on)&&s.countdown>0)s.countdown=Math.max(s.countdown,this.taglio.hold||3.3) // the lights wait until everybody is introduced, and for the school
      this.journey.checkpoint(s)
      this.sfide.wander(s)
      if(!this.scuola.tick(s,this.hands??input)){
        this.primi.tick(s,this.hands??input)
        this.comandi.tick(s)
      }
      this.input.feedback.flush(now)
      if(s.racing&&!s.finished)this.trial.show(s,this.prefs.rival)
      const lamp=Math.ceil(s.countdown||0)
      if(lamp!==this.lamp){
        if(this.lamp>0&&lamp<this.lamp&&lamp<=3)this.audio.cue(lamp?'tap':'confirm')
        this.lamp=lamp
      }
      const active=!!s.pair||this.scuola.on||s.wrecked||s.autopilot||Math.abs(s.vel)>.12||s.idle<1.6||(s.racing||s.competing)&&s.started||s.countdown>0
      if(!active&&!this.dirty&&now-this.lastDraw<65)return
      // (while the car moves the next picture is on its way anyway: looking round asked for one with every refresh of the screen, twice the work at 120 Hz)
      if(!this.pacer.present(now,rate,this.dirty&&!active||s.finished))return
      deep=active&&!s.finished&&this.pacer.every(rate)>1
      if(active)this.measure(now,(now-this.lastDraw)*.001)
      else{this.fps=0;this.resetStats()}
      this.audio.update(s)
      if(!this.hud.root.hidden){
        if(s.pair&&now>=this.hud.nextMap)this.hud.peer(this.duo.status())
        this.hud.update(s,now,this.fps)
      }
    }else{
      if(!this.menu.page&&this.dirty){
        this.audio.update(s)
        if(!this.hud.root.hidden)this.hud.update(s,now,0)
      }
      this.hud.expire(now)
      if(!this.dirty){
        if(this.samples<stillSamples(this.menu.page==='photo'||this.menu.workbench?this.menu.orbit:null)||this.taglio.want)g.refine(this.menu.workbench?.scene??s,this.samples++)
        else if(g.filo?.on)g.filo.repaint()
        g.filo?.draw()
        this.taglio.drawn()
        return
      }
    }
    this.lastDraw=now
    this.dirty=false
    this.samples=1
    const film=reel&&!still?this.moviola:null,scene=film?film.state:this.menu.workbench?.scene??s
    const orbit=film?film.orbit:this.menu.page?opening?this.sigla.orbit:this.menu.orbit:this.taglio.orbit
    const hold=deep&&!orbit&&!g.blank&&!this.taglio.on&&!g.filo?.on,first=performance.now()-began
    const draw=()=>{
      const t=performance.now(),measure=!still&&this.prefs.dynamic&&this.workTimer.begin()
      try{g.draw(scene,scene.time,orbit,still,hold);this.faults=0}
      catch(e){this.mend(e)}
      finally{if(measure)this.workTimer.end()}
      if(g.late||g.precipitation?.near?.lands.again)this.dirty=true // behind closed blades a new place takes three frames (renderer.js), in a photograph the splashes one more (schizzi.js)
      if(!hold){this.workTimer.extra=0;g.filo?.draw();this.taglio.drawn()}
      this.work=(this.work||0)*.92+.08*(first+performance.now()-t) // the main thread's part of a frame, ms
    }
    if(hold)this.ahead(draw);else draw()
  }
}

async function start(){
  const release=showPlates(loader)
  try{const app=new Strada();await app.prepare();if(params.has('bench'))import('./misurino.js').then(m=>m.misurino(app));return app}finally{release()}
}
export function launch(){return start().catch(e=>{
  // An error that comes from the lost context: its handler has said what happens (prepare).
  if(document.getElementById('world')?.getContext?.('webgl2')?.isContextLost())return console.warn(e)
  fatal(e)
})}
