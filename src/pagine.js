// Pagine (pages). What every menu page shows, as HTML from the parts in
// pezzi.js; menu.js decides which page stands and what a button does. The look
// is in stile.css. Nothing here reads or changes the game.
import {preferenceRows} from './settings.js'
import {difficultyNames,gridIn,slotOf,startPlace} from './race.js'
import {mio} from './officina.js'
import {raceTable,raceResult,medalFor,medalBadge,medalNames} from './classification.js'
import {racconto,linea} from './cronaca.js'
import {icon,brand} from './icons.js'
import {apertures,focusLabels,cabinFocus} from './lens.js'
import {photoLabels} from './photo-views.js'
import {lookouts} from './lookouts.js'
import {corners} from './notes.js'
import {sections,sprints,LENGTH,STAGE,bridges,tunnels,altitude,timeStr,finishName,towns,routeName,real} from './route.js'
import {card,allRoads,sprintInfo,sprintTitle,roadTitle,roadEnds,bothUnits,heightLabel,plateURL,thumbURL,clean,skyName,bestLook,bestLooks,whereabouts,position} from './itinerary.js'
import {weatherNames} from './climate.js'
import {lineup,colours,rimessa,inFila} from './motor.js'
import {designOptions,raceNumbers} from './livery.js'
import {row,adjust,tabs,swatches,tile,meter,stats,hints,medal,head,topBar,driver,held} from './pezzi.js'
import {segno} from './pulsanti.js'
import {profileSVG,hasRelief} from './mappa.js'
import {driftTargets,slalomTargets} from './sfide.js'
import {cards,phase,nextDrive,driven,film,makers,drives} from './invito.js'
import {fisica} from './fisica.js'
import {proprie} from './ospite.js'
import {fronte} from './fronte.js'
import {tasti} from './tastiera.js'
import {stacco} from './stacco.js'

const page=(kind,body,foot,top)=>'<div class="page '+kind+'">'+top+body+'<div class="foot"><p class="help"></p>'+foot+'</div></div>'
const backHint=()=>hints(['select','Select','Enter'],['back','Back','Esc'])
const shortTitle=t=>t.replace(/^NY-\S+ /,'')
export const roadName=shortTitle(roadTitle)
const big=(id,label,pic,right)=>row(id,label,pic,right).replace('class="row"','class="row big"')
const go=(id,label,pic,right)=>row(id,label,pic,right).replace('class="row"','class="row go"')

// What each sprint passes and how it drives, read from the same survey as the
// road: "Past Bastion Falls, over a bridge. 9 bends, one a hairpin."
const some=['','one','two','three','four','five','six']
function realScenery(c){
  const within=list=>list.filter(([a,b])=>b>c.start&&a<c.finish).length
  const seen=lookouts.filter(l=>l.d>=c.start&&l.d<c.finish),best=seen.filter(l=>['waterfall','viewpoint','peak'].includes(l.kind))
  const names=(best.length?best:seen).slice(0,2).map(l=>l.name),spans=within(bridges),parts=[]
  if(names.length)parts.push('past '+names.map(n=>n.replace(/^The /,'the ')).join(' and '))
  if(spans)parts.push('over '+(spans>1?some[spans]??spans:'a')+' bridge'+(spans>1?'s':''))
  if(within(tunnels))parts.push('through a rock cut')
  if(within(towns))parts.push('through a village')
  const climb=(altitude(c.finish)-altitude(c.start))/(c.finish-c.start)
  const bends=corners().filter(b=>b.end>c.start&&b.start<c.finish),n=bends.length
  const hairpins=bends.filter(b=>b.radius<=28||b.hairpin).length,tight=bends.filter(b=>b.radius<=45).length
  const first=parts.join(', ')||(climb<.055?'open forest road':''),every=n===2?'both':'all'
  return (first?first[0].toUpperCase()+first.slice(1)+'. ':'')+(climb>=.055?'Climbs '+Math.round(climb*100)+'% on average. ':'')+
    (n===1?'One bend, '+(hairpins?'a hairpin':tight?'a tight one':'a fast one')+'.':n?n+' bends'+(hairpins===n?', '+every+' hairpins':hairpins?', '+(hairpins===1?'one a hairpin':(some[hairpins]??hairpins)+' of them hairpins'):tight===n?', '+every+' tight':tight?', '+(some[tight]??tight)+' tight':bends.every(b=>b.radius>80)?', '+every+' fast':'')+'.':'Fast, with hardly a bend.')
}
export function scenery(c){
  if(real)return realScenery(c)
  const has=list=>list.some(([a,b])=>b>c.start&&a<c.finish)
  const sites=lookouts.filter(l=>l.d>=c.start&&l.d<c.finish).map(l=>l.name),parts=[]
  if(has(tunnels))parts.push('rock cuts')
  if(has(bridges))parts.push('bridges')
  if(has(towns))parts.push('a village')
  return (sites.length?sites.join(', ')+'. ':'')+(parts.length?'Expect '+parts.join(', ')+'.':'Open forest road.')
}

// New York State, longitude and latitude, clockwise from Lake Erie.
const border=[-79.76,42,-79.76,42.27,-79.35,42.49,-79.05,42.69,-78.86,42.82,-78.9,42.93,-79.02,43.07,-79.06,43.26,-78.5,43.37,-77.95,43.37,-77.6,43.26,-77.1,43.28,-76.72,43.34,-76.48,43.48,-76.2,43.56,-76.21,43.85,-76.35,44.13,-75.9,44.36,-75.48,44.71,-74.98,44.97,-74.7,45,-73.34,45.01,-73.36,44.6,-73.31,44.27,-73.43,44.03,-73.37,43.78,-73.41,43.6,-73.25,43.55,-73.28,42.86,-73.26,42.75,-73.51,42.05,-73.55,41.3,-73.48,41.21,-73.73,41.1,-73.66,41,-73.78,40.89,-73.3,40.92,-72.64,40.98,-72.25,41.16,-71.87,41.07,-72.4,40.86,-73.2,40.65,-73.95,40.57,-74.25,40.5,-74.19,40.64,-74.02,40.72,-73.91,41,-74.69,41.36,-75.05,41.6,-75.07,41.85,-75.35,42]
const east=lon=>(lon+79.95)*73.2,south=lat=>(45.2-lat)*100
const outline=(()=>{let p='';for(let i=0;i<border.length;i+=2)p+=(i?'L':'M')+east(border[i]).toFixed(0)+' '+south(border[i+1]).toFixed(0);return p+'Z'})()
// Where the road lies: the state, every road as a dot, this one lit.
export function stateMap(id){
  const dots=allRoads.map(c=>{
    const [lat,lon]=position(c.id)
    return '<circle data-road="'+c.id+'"'+(c.id===id?' class="here"':'')+' cx="'+east(lon).toFixed(0)+'" cy="'+south(lat).toFixed(0)+'" r="9"/>'
  }).join('')
  return '<svg class="stateMap" viewBox="0 0 600 480" role="img" aria-label="'+whereabouts[id]+', New York"><path d="'+outline+'"/>'+dots+'</svg>'
}
// "Afternoon 3:42 PM, after rain": what the road opens with until changed.
export const lookName=(id,sky,weather)=>skyName(id,sky)+', '+weatherNames[weather].toLowerCase()
const figures=(list,kind='')=>'<dl class="figures '+kind+'">'+list.map(([v,l])=>'<div><dt>'+l+'</dt><dd>'+v+'</dd></div>').join('')+'</dl>'
const miles=(m,imperial)=>imperial?(m/1609.344).toFixed(1)+'<small> mi</small>':(m/1000).toFixed(1)+'<small> km</small>'
const metres=(m,imperial)=>imperial?Math.round(m*3.28084).toLocaleString('en-US')+'<small> ft</small>':Math.round(m).toLocaleString('en-US')+'<small> m</small>'
const roadFacts=(c,imperial)=>[[miles(c.length,imperial),'long'],[metres(Math.max(c.climb,c.descent),imperial),c.climb>=c.descent?'climb':'descent'],[metres(c.top,imperial),'highest point']]

// The featured drives (invito.js) stay the first thing on the page, exactly where they stood while the game was loading; everything else lies beside
// the two small ones. Its races and events belong to the road that is loaded: the line above the tiles says which.
export function title(app,saved){
  const p=proprie(app),next=app.next?.(),own=lineup[p.car]??app.state.car
  const small=(id,label,pic,line)=>tile({id,title:label,pic,line,kind:'item'})
  const list=[next?tile({id:'quick',title:next.title==='Drive'?'First race':next.title,line:next.title==='Drive'?next.line.replace(/^Your first race, a/,'A'):next.line,pic:'resume',kind:'first'}):tile({id:'routes',title:'Race',line:sprints.length+' sprints or the whole road',pic:'chequers',kind:'first'})]
  if(next)list.push(small('routes','Races','chequers',sprints.length+' sprints'))
  if(app.events)list.push(small('events','Events','trophy','Drift, slalom<span class="wide">, tour</span>'))
  // (the road's own side has its button to drive already: there one chooses where to start. On a phone the line above the tiles has no room: a tile turns the page)
  list.push(small('driveNow','Free drive','road','No clock').replace('row tile','row tile cardsOnly deskOnly'),small('ownRoad','NY '+card.shield,'road','This road').replace('row tile','row tile cardsOnly handOnly'),small('route','Route map','pin','Pick a start').replace('row tile','row tile roadOnly'),small('roads','Roads',stateMap(routeName),allRoads.length+' real roads'),small('garage','Garage','car',own.name))
  if(saved)list.push(saved)
  list.push(small('settings','Settings','tune','Graphics<span class="wide">, sound</span>'),small('controls','Controls','controls','Keys<span class="wide">, controller</span>'))
  return '<div class="iv" style="'+phase()+'">'+cards(true,driven().at(-1))+'</div><div class="page title"><div class="topBar"><div class="mark">'+brand+'</div>'+driver(app)+'</div>'+ownRoad(app)+
    '<div class="titleFoot" data-n="'+(list.length-2)+'"><button class="row thisRoad fade" data-action="ownRoad"><span class="shield">'+card.shield+'</span><b>'+roadName+'</b><span>'+bothUnits(LENGTH,p.imperial)+'</span><span class="wide">'+lookName(routeName,p.sky,p.weather)+'</span>'+icon('arrow',15)+'</button>'+
      '<nav class="strip">'+list.join('')+'</nav></div>'+
    '<div class="foot"><div class="links">'+(film?'<button class="quietLink" data-action="prologo">Watch the intro</button>':'')+'<button class="quietLink" data-action="credits">Credits and licenses</button></div><p class="madeBy">'+makers+'</p>'+hints(['select','Select','Enter'])+'</div></div>'
}
// The other side of the title page (fronte.js): the road the player has chosen, over its film.
export const looks=app=>{const p=proprie(app);return [['sky',skyName(routeName,p.sky)],['weather',weatherNames[p.weather]]]}
const ownRoad=app=>{
  const p=proprie(app),[sky,weather]=looks(app).map(x=>x[1])
  return '<section class="viaRoad" aria-label="'+roadName+'"><div class="kicker">'+whereabouts[routeName]+'</div><h1'+(roadName.length>19?' class="long"':'')+'>'+roadName+'</h1>'+
    '<p class="viaWay"><span class="shield">'+card.shield+'</span>'+card.from+' → '+card.to+'</p>'+figures(roadFacts(card,p.imperial))+
    '<div class="viaAct">'+go('driveNow','Drive','resume')+row('set-sky',sky,'sun')+row('set-weather',weather,'cloud')+'</div></section>'+
    '<button class="row playlist" data-action="featured">'+icon('left')+'<span><b>Featured drives</b><small>'+drives.map((v,i)=>i?v.name.toLowerCase():v.name).join(', ')+'</small></span></button>'
}
// Six roads side by side as slanted strips; the chosen one opens. Where a strip
// is cut out of the road's picture, as a share of its width: the falls and the
// maple, the wall in the clouds, the river, the houses, the lake, the rock face.
export const strips={ny23a:.31,whiteface:.29,ny86:.86,ny9n:.14,ny73:.15,ny218:.7}
export function roads(app){
  const p=app.prefs
  return '<div class="page lanesPage"><div class="topBar"><div class="pageHead"><div class="kicker">New York State</div><h1>Choose a road</h1></div>'+driver(app)+'</div><div class="lanes" style="--n:'+allRoads.length+'">'+allRoads.map((c,i)=>
    '<button class="row lane" data-action="road-'+c.id+'" data-road="'+c.id+'" data-cut="'+(strips[c.id]??.5)+'" style="--i:'+i+'"><span class="pic"><img alt="" src="'+thumbURL(c.id)+'" data-full="'+plateURL(c.id)+'" onerror="this.remove()"></span>'+
    '<span class="laneName"><b>'+shortTitle(c.title)+'</b></span>'+
    '<span class="laneCard"><span class="laneText"><small class="kicker">'+whereabouts[c.id]+'</small><b class="show'+(shortTitle(c.title).length>24?' long':'')+'">'+shortTitle(c.title)+'</b>'+
      '<small class="ends"><span class="shield">'+c.shield+'</span>'+c.from+' → '+c.to+'</small>'+
      figures([...roadFacts(c,p.imperial),[c.sprints.length,'sprints']])+
      '<small class="laneLight">'+icon('sun',16)+'Best light: '+lookName(c.id,...bestLooks[c.id])+'</small></span>'+
      '<canvas class="relief" aria-hidden="true"></canvas>'+(c.id===routeName?'<em class="tag">You are here</em>':'')+'</span></button>').join('')+'</div>'+
    '<div class="foot"><p class="help"></p>'+hints(['select','Drive this road','Enter'],['back','Back','Esc'])+'</div></div>'
}
// Races of this road: list on the left, the true road on the right.
export function routes(menu){
  const {app}=menu,p=app.prefs,records=app.records,every=(i,kind)=>records?.best(i,app.discipline(kind))||0
  if(!real)return fictionRoutes(menu)
  let list=''
  for(const c of sprints){
    const info=sprintInfo(c.index),best=Math.min(...['trial','race'].map(k=>every(c.index,k)||Infinity))
    list+='<button class="row course" data-action="course-'+c.index+'"><span class="ordinal">'+(c.index+1)+'</span>'+
      '<span class="courseName"><span class="pair">'+(info.from?info.from+' <i class="to">→</i> '+info.to:info.title)+'</span><small>'+bothUnits(info.length,p.imperial)+(info.climb!=null?stacco+'▲ '+heightLabel(info.climb,p.imperial):'')+'</small></span>'+
      '<span class="end">'+(Number.isFinite(best)?timeStr(best):'<em>No time</em>')+medal(app.bestMedal(c.index))+'</span></button>'
  }
  const whole=k=>every('tour',k)?timeStr(every('tour',k)):bothUnits(LENGTH,p.imperial)
  list+=row('race','Whole road, race','chequers',whole('race'))+row('trial','Whole road, time trial','timer',whole('trial'))+
    (app.events?row('events','Drift, slalom and more','trophy',icon('arrow',15)):'')+row('roads','Another road','pin',allRoads.length+' real roads')
  return page('racesPage','<div class="cols"><section class="stack">'+head('<span class="shield">'+card.shield+'</span> '+roadName,'Races')+'<div class="rows">'+list+'</div></section>'+
    '<section class="viewer fade"><canvas class="relief big" aria-hidden="true"></canvas><div class="profileBox"></div><div class="brief"></div></section></div>',backHint(),topBar(app))
}
// The right side of that page for the row that is selected.
export function briefing(menu,action){
  const {app}=menu,p=app.prefs,i=/^course-/.test(action)?+action.slice(7):-1,c=sprints[i],from=c?c.start/LENGTH:0,to=c?c.finish/LENGTH:1
  const info=c&&sprintInfo(i),targets=c&&app.medalTargets?.(i,app.state.carId)
  return {from,to,ends:c?[[from,info.from],[to,info.to]]:[[0,roadEnds.from],[1,roadEnds.to]],
    profile:profileSVG(routeName,{from,to,imperial:p.imperial,ticks:sprints.slice(1).map(s=>s.start/LENGTH)}),
    html:'<p class="lead">'+(c?scenery(c):'The whole road, '+roadEnds.from+' to '+roadEnds.to+'.')+'</p>'+(targets?'<div class="medalTargets">'+targets.map((t,k)=>'<div>'+medalBadge(3-k)+'<span>'+medalNames[3-k]+'</span><b>'+timeStr(t)+'</b></div>').join('')+'</div>':'')}
}
function fictionRoutes(menu){
  const {app}=menu,p=app.prefs,records=app.records,km=v=>(v*(p.imperial?.621371:1)).toFixed(1)+(p.imperial?' mi':' km'),full=km(LENGTH/1000)
  let list=''
  sections.forEach((region,r)=>{
    list+='<div class="routeRegion"><span>'+region.name+'</span><small>'+region.label+'</small></div>'
    for(const c of sprints.filter(c=>c.region===r)){
      const best=Math.min(...['trial','race'].map(k=>records?.best(c.index,k)||Infinity)),got=k=>{const b=records?.best(c.index,k,p.weather);return b?medalFor(b,app.medalTargets?.(c.index,app.state.carId)):0}
      list+='<button class="row course" data-action="course-'+c.index+'"><span class="ordinal">'+(c.index+1)+'</span><span class="courseName">'+c.name+'<small>'+km((c.finish-c.start)/1000)+'</small></span><span class="end">'+(Number.isFinite(best)?timeStr(best):'<em>No time</em>')+medal(Math.max(got('trial'),got('race')))+'</span></button>'
    }
  })
  list+='<div class="routeRegion"><span>Road</span><small>Real roads from OpenStreetMap and USGS elevation</small></div>'
  for(const c of allRoads)list+='<button class="row course" data-action="road-'+c.id+'"><span class="courseName">'+c.title+'<small>'+bothUnits(c.length,p.imperial)+'</small></span></button>'
  list+='<div class="routeRegion"><span>Grand Tour</span><small>All six regions'+stacco+full+'</small></div>'+
    row('race','Grand Tour race','chequers',records?.best('tour','race')?timeStr(records.best('tour','race')):'')+row('trial','Grand Tour time trial','timer',p.best?timeStr(p.best):'')
  return page('sidePage','<section class="stack">'+head('Upstate New York','Race routes')+'<div class="rows">'+list+'</div></section>',backHint(),topBar(app))
}
// One sprint: what it is, how it is raced, who else starts.
// What a level means in seconds. On Club the field goes by the player's own times; on Pro and Expert it goes with him too (duello.js).
// In 219 simulated races the winner needed about 1.09 (Pro) and 1.04 (Expert) of the par time, half of them within 0.06 of that.
function rivalNote(app,i){
  const t=app.fair?.(i),share=[0,1.09,1.04][app.prefs.difficulty]
  if(!real||!(t>0))return ''
  return ' <small class="aside">'+(share?'Winner in about '+(t*share<60?Math.round(t*share)+' s':timeStr(t*share).replace(/^0/,'').replace(/\.\d+$/,'')):'Keep to your pace')+'</small>'
}
export function course(menu,labels){
  const {app}=menu,p=app.prefs,s=app.state,c=sprints[menu.course]??sprints[0],info=sprintInfo(c.index),records=app.records
  const targets=app.medalTargets?.(c.index,s.carId),pace=app.paceTime?.(c.index),car=lineup[s.carId]
  const own=kind=>(real?records?.best(c.index,app.discipline(kind),p.weather,s.carId):records?.best(c.index,kind))||0
  // Times of the older driving model stay in sight, in small: they are no measure for the new one (fisica.js).
  const past=kind=>{const t=real&&fisica?records?.best(c.index,app.discipline(kind,p.start,0),p.weather,s.carId):0;return t?'<br><small>'+timeStr(t)+' with the earlier handling</small>':''}
  const best=i=>bestLook&&[p.sky,p.weather][i]===bestLook[i]?' <em class="tag">Best here</em>':''
  const bestT=own('trial'),bestR=own('race'),km=v=>(v*(p.imperial?.621371:1)).toFixed(1)+(p.imperial?' mi':' km')
  const time=t=>t?medalBadge(medalFor(t,targets))+timeStr(t):'—' // (a race on a real road: there the place wins the medal, not the time)
  return page('coursePage','<div class="cols"><section class="stack">'+
      head((real?'<span class="shield">'+card.shield+'</span> '+roadName:sections[c.region].name)+stacco+'Sprint '+(c.index+1)+' of '+sprints.length,real&&info.to?info.to:c.name,real&&info.from?'From '+info.from:'')+
      '<p class="detail in">'+scenery(c)+'</p>'+
      '<div class="rows">'+go('courseRace','Race','chequers',real?'Six cars, first to the line':'6 cars, first to the line')+big('courseTrial','Time trial','timer','You against the clock')+
      adjust('set-difficulty','Rivals'+rivalNote(app,c.index),difficultyNames[p.difficulty])+
      adjust('set-start','Start',labels.start[p.start])+
      adjust('set-weather','Weather'+best(1),labels.weather[p.weather])+
      adjust('set-sky','Time of day'+best(0),labels.sky[p.sky])+
      row('garage','Car','',car.name+icon('arrow',15))+'</div></section>'+
    '<section class="viewer fade">'+(real&&hasRelief(routeName)?'<canvas class="relief" aria-hidden="true"></canvas><div class="profileBox">'+profileSVG(routeName,{from:c.start/LENGTH,to:c.finish/LENGTH,imperial:p.imperial,label:false})+'</div>':'')+
      figures([[real?miles(info.length,p.imperial):km((c.finish-c.start)/1000),'long'],...(info.climb!=null?[[metres(info.climb,p.imperial),'climb']]:[]),[time(bestT),'your best trial'+past('trial')],[real&&bestR?timeStr(bestR):time(bestR),'your best race'+past('race')],...(real?[]:[[pace?timeStr(pace):app.par?timeStr(app.par(c.index)):'—',pace?'Reference pace':'Par, Corsa 6S, dry']])])+
      (targets?'<div class="medalTargets">'+(real?'<h2>Time trial</h2>':'')+targets.map((t,i)=>'<div>'+medalBadge(3-i)+'<span>'+medalNames[3-i]+'</span><b>'+timeStr(t)+'</b></div>').join('')+'</div>':'')+
      '<div class="gridList"><h2>On the grid</h2><ol>'+gridIn(p.weather===4).map((r,i)=>[r.name,r.carId,r.paint??colours[r.tint][1],slotOf(i,c.index)]).concat([['You',s.carId,mio.paint??colours[p.paints[s.carId]][1],startPlace(s,c.index,p.difficulty)-1.5]]).sort((a,b)=>a[3]-b[3]).map(([name,id,hex],i)=>'<li class="rise'+(name==='You'?' you':'')+'" style="--paint:'+hex+'"><b>'+(i+1)+'</b><span>'+name+'<small>'+lineup[id].name+'</small></span></li>').join('')+'</ol></div></section></div>',
    hints(['decrease','Less','←'],['increase','More','→'],['back','Back','Esc']),topBar(app))
}
// What there is beside racing (sfide.js): the list on the left; where it is, what counts and what it takes on the right.
export function events(app){
  // What can be driven comes first; the number of an event stays the one of app.events().
  const list=(app.events?.()??[]).map((e,i)=>({...e,i})).sort((a,b)=>!!a.locked-!!b.locked)
  return page('racesPage eventsPage','<div class="cols"><section class="stack">'+head('<span class="shield">'+card.shield+'</span> '+roadName,'Events')+'<div class="rows">'+list.map(e=>
    '<button class="row course event'+(e.locked?' shut':'')+'" data-action="event-'+e.i+'">'+icon(e.locked?'lock':e.icon||'trophy')+'<span class="courseName"><span class="pair">'+e.title+'</span><small>'+(e.locked&&e.why?e.why:e.line)+'</small></span>'+
    '<span class="end">'+(e.badge?'<em class="tag">'+e.badge+'</em>':'')+(e.best?e.best+' points':'')+(e.medal!=null&&!e.locked?medal(e.medal):'')+'</span></button>').join('')+
    (list.length?'':'<p class="lead">Races and time trials are ready; more events follow with your first result.</p>')+'</div></section>'+
    '<section class="viewer fade"><canvas class="relief big" aria-hidden="true"></canvas><div class="brief"></div></section></div>',backHint(),topBar(app))
}
// The rules, as sfide.js, brio.js and race.js play them.
const rules={race:'Six cars, first to the line.',trial:'You against the clock.',
  drift:'Only slides count. Link them: each one that follows within a few seconds is worth more, and a crash loses the chain.',
  slalom:'Real traffic in both lanes. Close passes, slipstream and speed count; a crash loses the chain.',
  elimination:'Six cars. At four marks along the road the last one is out.',
  tour:'Six roads, one race on each, points for every place.'}
export function eventBrief(menu,action){
  const {app}=menu,i=/^event-/.test(action||'')?+action.slice(6):-1,e=app.events?.()[i]
  if(!e)return null
  const o=(e.id==='daily'?app.sfide?.today:e.id==='tour'?app.progress?.tour:e)??e,kind=e.id==='daily'?o.kind:e.id,road=o.road??routeName,on=allRoads.find(c=>c.id===road)??card,c=on.sprints[o.course]
  const share=v=>Math.max(0,Math.min(1,v/on.length)),from=c?share(c.start):0,to=c?share(c.finish):1
  const targets=road===routeName&&c?kind==='drift'?driftTargets(o.course):kind==='slalom'?slalomTargets(o.course):null:null
  const table=e.id==='tour'&&o.running&&o.table
  return {road,from,to,ends:c?[[from,c.from],[to,c.to]]:null,
    html:'<div class="kicker"><span class="shield">'+on.shield+'</span> '+shortTitle(on.title)+'</div><h2>'+(c?c.from+' → '+c.to:e.title)+'</h2><p class="lead">'+(e.id==='daily'?'The same for everybody today, another one tomorrow. ':'')+(rules[kind]??'')+'</p>'+
      (targets?'<div class="medalTargets">'+targets.map((v,k)=>'<div>'+medalBadge(k+1)+'<span>'+medalNames[k+1]+'</span><b>'+v.toLocaleString('en-US')+'</b></div>').reverse().join('')+'</div>':'')+
      (table?'<div class="gridList"><ol>'+table.map((r,k)=>'<li'+(r.player?' class="you"':'')+' style="--paint:'+(r.player?'var(--gold)':'#dcefe440')+'"><b>'+(k+1)+'</b><span>'+r.name+'<small>'+r.points+' points</small></span></li>').join('')+'</ol></div>':'')}
}
// How the run stands, beside the pause list.
function runNow(app){
  const s=app.state,p=app.prefs,km=v=>(v*(p.imperial?.621371:1)).toFixed(1)+'<small> '+(p.imperial?'mi':'km')+'</small>',event=s.racing||s.competing
  if(!real||!hasRelief(routeName))return ''
  const list=[]
  if(s.competing&&s.race?.place)list.push([s.race.place+'<small> of '+s.race.total+'</small>','place'])
  if(event)list.push([timeStr(s.timing),'time'])
  list.push([event?km(Math.max(0,s.finishLine-s.d)/1000):km(s.d/1000),event?'to the finish':'from '+roadEnds.from])
  return '<aside class="viewer fade"><h2>'+(s.course>=0?sprintTitle(s.course):roadName)+'</h2><canvas class="relief" aria-hidden="true"></canvas>'+figures(list)+'</aside>'
}
// The featured drive after this one, on the pages where one of them pauses or ends.
const nextUp=(app,first)=>{const v=app.ospite&&nextDrive(app.ospite.drive.id);return v?(first?go:row)('drive-'+v.id,first?v.name:'Next: '+v.name,'arrow',v.title):''}
export function pause(menu,{bookmark,times,event,coarse}){
  const {app}=menu,s=app.state
  let list
  if(s.pair)list=go('resume','Resume','resume')+(s.pair.peer.active?row('duo-regroup','Regroup','duo'):'')+row('photo','Photo mode','photo')+row('settings','Settings','tune')+row('controls','Controls','controls')+row('exitPair','End private drive','close')
  else{
    // What belongs to this moment, and no more: in a race once more from the grid, the standings and the way out; in a free drive where to go next. (The races over the whole road stand on the page Races.)
    const last=times+row('photo','Photo mode','photo')+row('settings','Settings','tune').replace('class="row','class="row apart')+row('controls','Controls','controls'),out=real?row('title','Main menu','left'):''
    list=go('resume','Resume','resume')+(event?row('restartNow',s.competing?'Restart race':s.sfida?'Start again':'Restart time trial','restart')+(s.competing?row('standings','Standings','trophy',s.race.place+' / '+s.race.total):'')+row('routes','Other races','chequers')+last+
        (s.competing?row('endRace','Leave race','road'):row('trial',s.sfida?'Leave event':'Leave time trial','road'))+out
      :nextUp(app)+row('routes','Races','chequers')+row('garage','Garage','car')+(app.duo.online?row('lobby','Private drive','duo'):'')+bookmark+row('route','Route map','pin')+last+row('restart','Restart','restart')+out)
  }
  return page('sidePage pausePage','<div class="cols"><section class="stack">'+head(real?'<span class="shield">'+card.shield+'</span> '+roadName:'Upstate New York','Paused')+'<nav class="rows">'+list+'</nav></section>'+runNow(app)+'</div>',
    coarse?hints(...(event?[]:[['pilotDrive',s.autopilot?'Stop cruise':'Cruise','V']]),['repairDrive','Repair','R']):hints(['select','Select','Enter'],['resume','Resume','Esc']),topBar(app))
}
export const settings=(menu,labels)=>page('settingsPage','<section class="sheet">'+head('','Settings')+preferenceRows(menu.app,labels,menu.group)+'</section>',
  hints(['nextTab','Category','Q / E'],['decrease','Less','←'],['increase','More','→'],['back','Back','Esc']),topBar(menu.app))
export function controls(menu,coarse){
  const {app}=menu,p=app.prefs
  // On a phone what the fingers do; else the keyboard and the controller as drawings (tastiera.js).
  if(!coarse)return page('sidePage wide controlsPage drawn','<section class="stack">'+head('','Controls')+tasti(app)+'</section>',hints(['leve','Change buttons','Enter'],['back','Back','Esc']),topBar(app))
  const slider=p.steering===0,tilted=p.steering===2
  return page('sidePage wide controlsPage','<section class="stack">'+head('','Controls')+'<div class="touchGuide">'+
      [['steer','Steer',tilted?'Turn the phone like a wheel. Hold it level to go straight.':slider?'Slide the wheel left or right. Release to center it.':'Hold either direction. Slide between the two buttons to turn.'],
      ['brake','Pedals','Press the tall pedal for power or the wide one to brake. Hold the brake at a stop to reverse. Slide down to ease off.'],
      ...(app.state.brio?[['drift','Handbrake and boost','Round buttons beside the pedals. Tap the handbrake in a tight bend to slide, hold the two arrows to boost.']]:[]),
      ['rear','Cameras','Tap the viewfinder to switch views. Hold the mirror to look behind you.'],
      ['tune','Customize','Open Settings and select Touch to move the pedals or change steering and control size.'],
      ['restart','Repair','Tap a damage warning to repair your car. You can also choose Repair from Pause.']].map(([pic,t,desc])=>'<div>'+icon(pic)+'<div><b>'+t+'</b><p>'+desc+'</p></div></div>').join('')+'</div></section>',hints(['back','Back','Esc']),topBar(app))
}
// The plain garage of the fictional road, and until officina-pagina.js stands.
export function garage(menu){
  const {app}=menu,p=app.prefs,s=app.state,car=lineup[s.carId],paint=p.paints[s.carId]
  return page('sidePage garagePage','<section class="stack">'+head((car.make??'Thorne')+stacco+car.year,car.name,car.type)+
    stats([['Power',car.power+' hp'],['Curb weight',p.imperial?(Math.round(car.weight*2.20462/10)*10).toLocaleString('en-US')+' lb':car.weight.toLocaleString('en-US')+' kg'],['Top speed',Math.round(car.speed*(p.imperial?.621371:1))+(p.imperial?' mph':' km/h')]])+
    '<div class="kicker">'+colours[paint][0]+'</div>'+swatches(colours,paint)+
    '<div class="rows carGrid">'+inFila.map(i=>row('car-'+i,lineup[i].name,'#'+(i+1),s.carId===i?icon('check'):'')).join('')+row('workshop','Customize','tune',icon('arrow',15))+'</div></section>',
    hints(['decrease','Paint','←'],['increase','Paint','→'],['front','Rotate','C'],['back','Done','Esc']),topBar(app))
}
export function workshop(menu){
  const {app}=menu,p=app.prefs,s=app.state,car=lineup[s.carId],paint=p.paints[s.carId],order=p.designs[s.carId]
  return page('sidePage garagePage','<section class="stack">'+head((car.make??'Thorne')+stacco+car.name,'Design',colours[paint][0]+(order[0]===2?' &nbsp; Nº '+raceNumbers[s.carId]:''))+swatches(colours,paint)+
    '<div class="rows">'+adjust('repaint','Color',colours[paint][0])+designOptions.map((choices,i)=>adjust('order-'+i,['Livery','Finish','Wheels'][i],choices[order[i]])).join('')+row('factory','Restore original','restart')+'</div></section>',
    hints(['decrease','Prev','←'],['increase','Next','→'],['front','Rotate','C'],['back','Done','Esc']),topBar(app))
}
// Plain pages: a heading, a few lines, a few buttons on the slanted side.
export const plain=(app,kicker,heading,lead,body,foot=backHint(),wide='')=>page('sidePage '+wide,'<section class="stack">'+head(kicker,heading,lead)+body+'</section>',foot,topBar(app))
// Results. The place or the medal first, then the numbers, then what is next.
// How the Empire Tour stands after this leg.
const tourTable=t=>'<div class="gridList rise"><h2>'+(t.place?(t.place===1?'Tour champion':'Tour, final result'):'Tour, after leg '+t.leg+' of '+t.of)+'</h2><ol>'+t.table.map((r,i)=>'<li'+(r.player?' class="you"':'')+' style="--paint:'+(r.player?'var(--gold)':'#dcefe440')+'"><b>'+(i+1)+'</b><span>'+r.name+'<small>'+r.points+(r.points===1?' point':' points')+'</small></span></li>').join('')+'</ol></div>'
// The width of a heading in letters, small words a third: the place of a race may stand large, a name has to fit the column.
const letters=t=>{const [big,small='']=t.split('<small>').map(x=>x.replace(/<[^>]*>/g,'').trim());return Math.ceil(big.length+.33*small.length)}
const headline=(parts,title)=>head('<span class="parts">'+parts.filter(Boolean).map(p=>'<span>'+p+'</span>').join('')+'</span>',title,'',letters(title))
export function finish(menu,{times,km,full}){
  const {app}=menu,p=app.prefs,s=app.state,result=app.result,race=s.competing,sprint=s.course>=0&&(race||s.racing)
  const next=result?.next,place=race?s.race.place:0,suffix=['','st','nd','rd','th','th','th'][place],rank=race?(place===1?'<span class="ace">1</span>':place)+suffix+' <small>of '+s.race.total+'</small>':''
  const replay=real&&app.moviola?.ready,after=hints(...(replay?[['replay','Watch replay','C']]:[]),...(real&&sprint?[['retryCourse','Retry','R']]:[]),['select','Select','Enter'],...(real?[['back','Back to routes','Esc']]:[]))
  const nextRow=next?go('nextThing',next.title,'resume',real&&next.id==='race'&&next.title!=='Drive'&&sprintInfo(next.course)?.to?'to '+sprintInfo(next.course).to:next.line):''
  const level=result?.level?'<div class="earn rise">'+(result.earned?.length?'<ul>'+result.earned.map(e=>'<li><span>'+e.label+'</span><b>+'+e.amount+'</b></li>').join('')+'<li class="sum"><span>Credits</span><b>+'+Number(result.sum).toLocaleString('en-US')+'</b></li></ul>':'')+
    '<div class="levelBar" style="--was:'+(result.level.share0??0).toFixed(3)+';--at:'+(result.level.to>result.level.from?1:result.level.share1??0).toFixed(3)+'"><span>Level '+result.level.from+'</span><i></i><span>'+(result.level.to>result.level.from?'Level '+result.level.to+' reached':(result.level.from+1))+'</span></div>'+
    (result.opens?.some(o=>o.contest)?'<p class="opens">Now open: '+result.opens.filter(o=>o.contest).map(o=>o.name).join(', ')+'</p>':'')+'</div>':''
  // The next race with another car: one row leads to the garage. When a new level has opened parts there, it says which.
  const parts=(result?.opens??[]).filter(o=>!o.contest),shop=parts.length?row('garage','New in the garage','tune',parts.slice(0,2).map(o=>o.name).join(', ')+(parts.length>2?' +'+(parts.length-2):'')):row('garage','Garage','car',lineup[s.carId].name)
  // How it went, in one line (cronaca.js).
  const told=real&&race&&!s.sfida?.marks?racconto(s,p.imperial):'',tale=told?'<p class="story rise">'+told+'</p>':''
  if(sprint){
    const c=sprints[s.course],targets=result?.targets,got=result?.medal||0,prev=result?.previous||0,delta=prev?(s.timing<prev?'−':'+')+Math.abs(s.timing-prev).toFixed(3)+' s':''
    const gap=race&&place>1&&s.race.leaderGapTime!=null?'+'+s.race.leaderGapTime.toFixed(3)+' s to winner':''
    const score=result?.contest?result.pointTargets:null,name=result?.title??(race?'Race':'Time trial'),speed=Math.round((s.peak||0)*(p.imperial?.621371:1))+(p.imperial?' mph':' km/h')
    // (what is missing to the next place, unless the line below says it already: then the way through the places stands there)
    const want=result?.target?.by,lacks=told&&/behind \S/.test(want??'')&&told.includes(want.split('behind ')[1])?'':want,tour=result?.tour?.table&&result.tour
    const last=real&&c.index===sprints.length-1
    // What the medal is for: in a race on a real road the place (sfide.js), else the time that had to be beaten.
    const why=!got||score?'':race&&real?['','third','second','first'][got]+' place':targets?'under '+timeStr(targets[3-got]).replace(/^0/,'').replace(/00$/,''):''
    return page('finishPage','<div class="cols"><section class="stack">'+
      headline([name,race&&difficultyNames[s.race.difficulty],sprintTitle(c.index)],race?rank:score?result.points.toLocaleString('en-US')+' <small>points</small>':got?medalNames[got]:result?.fresh?'New best':'Finish')+
      '<div class="resultTime rise"><b>'+timeStr(s.timing)+'</b>'+(got?'<span class="medalLabel">'+medalBadge(got,true)+(why?': '+why:'')+'</span>':'')+(lacks||gap&&!tale?'<small>'+(lacks||gap)+'</small>':'')+(tale&&!lacks?linea(s):'')+'</div>'+tale+
      '<div class="rise">'+stats([...(score?[['Medals',score.map((t,i)=>medalBadge(i+1)+t.toLocaleString('en-US')).reverse().join(' &nbsp; ')]]:
        [['Personal best',(delta?'<small>'+delta+'</small> ':'')+(result?.fresh?timeStr(s.timing)+' <em class="fresh">New</em>':prev?timeStr(prev):'—')],
        ...(race&&real?[['Top speed',speed]]:[['Medal targets',targets?targets.map((t,i)=>medalBadge(3-i)+timeStr(t)).join(' &nbsp; '):'—']])]),
        ...(s.gateTimes?.length===2?[['Thirds',[s.gateTimes[0],s.gateTimes[1]-s.gateTimes[0],s.timing-s.gateTimes[1]].map(t=>timeStr(t)).join(' &nbsp; ')]]:[]),
        s.racing?['Penalties','+'+s.penalty+' s']:['Overtakes',String(s.passes)]])+'</div>'+
      '<div class="rows resultActions">'+nextRow+row('retryCourse','Retry','restart')+shop+
        (next?.id==='race'&&next.course===c.index+1?'':last?row('roads','Another road','pin','That was the last sprint here'):row('nextCourse','Next sprint','arrow',real?sprintInfo(c.index+1).to:sprints[(c.index+1)%sprints.length].name))+row('routes','Back to routes','chequers')+'</div></section>'+
      '<section class="viewer">'+(race?raceTable(s,p):'')+(tour?tourTable(tour):'')+level+'</section></div>',after,topBar(app))
  }
  if(race)return page('finishPage','<div class="cols"><section class="stack">'+headline(['Race',difficultyNames[s.race.difficulty],real?roadName:finishName,full],rank)+
      '<div class="resultTime rise"><b>'+timeStr(s.timing)+'</b>'+(place>1&&!tale?'<small>+'+s.race.leaderGapTime.toFixed(3)+' s</small>':'')+(tale?linea(s):'')+'</div>'+tale+
      '<div class="rows resultActions">'+nextRow+row('restartNow','Race again','restart')+times+row('freeNow','Free drive','road')+row('photo','Photo mode','photo')+'</div></section><section class="viewer">'+raceTable(s,p)+level+'</section></div>',after,topBar(app))
  return page('finishPage','<div class="cols"><section class="stack">'+headline([s.racing?(app.record?'New personal best':'Time trial'):'Drive complete'],real?roadEnds.to:finishName)+
      '<div class="rise">'+stats([['Distance',km((LENGTH-s.entry)/1000)],['Time',timeStr(s.timing)],['Peak speed',Math.round(s.peak*(p.imperial?.621371:1))+(p.imperial?' mph':' km/h')],s.racing?['Penalties','+'+s.penalty+' s']:['Overtakes',String(s.passes)]])+'</div>'+
      '<div class="rows resultActions">'+(s.racing?'':nextUp(app,true))+(app.ospite&&!s.racing?nextRow.replace('row go','row'):nextRow)+row(app.ospite&&!s.racing?'drive-'+app.ospite.drive.id:'restartNow',s.racing?'Retry trial':'Drive again','restart')+times+(s.racing?row('freeNow','Free drive','road'):row('trialNow','Time trial','timer'))+row('photo','Photo mode','photo')+(s.racing?'':row('route','Route map','pin'))+(real?row('title','Main menu','left'):'')+'</div></section>'+
      // The road that was driven lights up on its map.
      '<section class="viewer mapped">'+(real&&hasRelief(routeName)?'<h2>'+roadName+'</h2><canvas class="relief" aria-hidden="true"></canvas><div class="profileBox">'+profileSVG(routeName,{from:(s.entry||0)/LENGTH,to:1,imperial:p.imperial,label:false})+'</div>':'')+level+'</section></div>',after,topBar(app))
}
export function photo(menu,labels){
  const {orbit}=menu,seated=!!orbit.seat,focus=seated?cabinFocus:focusLabels,pad=held(),sign=(n,pic,size)=>pad?'<kbd>'+segno(n)+'</kbd>':icon(pic,size)
  const how=pad?(seated?'<span><kbd>'+segno('Right stick')+'</kbd> Look around</span>':'<span><kbd>'+segno('Right stick')+'</kbd> Orbit</span><span><kbd>'+segno('Left stick')+'</kbd> Move</span>')+'<span><kbd>'+segno('LT')+'</kbd><kbd>'+segno('RT')+'</kbd> Zoom</span>'
    :'<span>'+(seated?'Drag to look around':'Drag to orbit')+(matchMedia('(pointer:coarse)').matches?', pinch to zoom</span>':', scroll or pinch to zoom</span>')
  return '<div class="photoFrame"><i></i><i></i><i></i><i></i></div><div class="tip"><b class="show">'+photoLabels[menu.photoIndex]+'</b><span>'+labels.sky[menu.app.prefs.sky]+'</span>'+how+'</div>'+
    '<div class="focusRing"><button data-action="aperture" aria-label="Aperture" title="Aperture (F)">'+sign('LB','iris',18)+apertures[orbit.aperture]+'</button>'+
    (orbit.aperture?'<button data-action="focus" aria-label="Focus distance" title="Focus distance (G)">'+sign('RB','view',17)+focus[orbit.focus]+'</button>':'')+'</div><div class="hints">'+
    ['front','set-sky','download','back'].map((a,i)=>'<button data-action="'+a+'">'+sign(['Y','X','A','B'][i],['view','sun','save','close'][i])+' '+['Camera','Light','Save photo','Exit'][i]+'</button>').join('')+'</div>'
}
// Nothing but the film (moviola.js) and a line that says who and where.
export const replay=s=>'<div class="reel"><b class="show">Replay</b><span>'+(s.course>=0?sprintTitle(s.course):roadTitle)+'</span><span id="reelNow"></span></div>'+hints(['nextShot','Next camera','C'],['back','Back','Esc'])
export {raceTable,raceResult,go,big,backHint,shortTitle,page}
