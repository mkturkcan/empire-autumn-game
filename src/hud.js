import {icon} from './icons.js'
import {tyreMessage} from './casing.js'
import {touchLayout,setTouch} from './touch.js'
import {Chart} from './chart.js'
import {timeToRepair} from './incident.js'
import {clamp,sections,stageAt,STAGE,LENGTH,finishName,timeStr,real,altitude} from './route.js'
import {sprintInfo,roadEnds,card,heightLabel,sectionName} from './itinerary.js'
import {nextCorner,callText,urgency,tooFast} from './notes.js'
import {outlinedSpeed,dial,startAngle,sweep} from './instruments.js'
import {Lancetta} from './lancetta.js'
import {compass} from './navigation.js'
import {modelOf} from './fleet.js'
import {tasto,detto} from './pulsanti.js'
import {stacco} from './stacco.js'
export {dial}
const $=id=>document.getElementById(id)
const text=(el,v)=>{if(el.textContent!==v)el.textContent=v}
const attribute=(el,key,v)=>{if(el.getAttribute(key)!==v)el.setAttribute(key,v)}

export function lengthLabel(m,imperial=false){
  const n=Math.max(0,m)
  const long=n*(imperial?1/1609.344:.001)
  if(long<.1)return imperial?Math.ceil(n*3.28084)+' ft':Math.ceil(n)+' m'
  return long.toFixed(1)+(imperial?' mi':' km')
}
const waypoint=`<svg viewBox="0 0 24 24" fill="none" class="waypoint" aria-hidden="true">
  <path d="M12 1.65 22.35 12 12 22.35 1.65 12Z" stroke="currentColor" stroke-width="2.35"/>
  <path d="M12 8.95 15.05 12 12 15.05 8.95 12Z" fill="currentColor"/>
</svg>`

// Picture the car looking forward. Keep an individual marker even if two
// tyres fail at once and the text has switched to a count.
function axleDiagram(mask,ruptured){
  let wheels=''
  for(let i=0;i<4;i++){
    const ink=ruptured&(1<<i)?'#ff6246':mask&(1<<i)?'#ffc552':'#b0bdc0'
    wheels+='<rect x="'+(i%2?17.1:.9)+'" y="'+(i<2?3.5:18.5)+'" width="4" height="8" rx="1.25" fill="'+ink+'"/>'
  }
  return '<svg class="axle" viewBox="0 0 22 30" aria-hidden="true"><path fill="none" stroke="#dce8e7" stroke-width="1.2" stroke-linejoin="round" d="M7 25.5V6Q7 2 11 2T15 6V25.5Q15 28 11 28T7 25.5ZM7.3 10H15M7.3 21H15"/>'+wheels+'</svg>'
}

// The distance to a corner, in steps an eye can read: to the foot it was another number twenty times a second, and the page was laid out anew each time.
const nearLabel=(m,imperial)=>lengthLabel(imperial?(Math.ceil(m*.164042)*20-.5)/3.28084:Math.ceil(m/5)*5,imperial)

export class HUD{
  constructor(onAction){
    const hud=this.root=$('hud')
    if(real)hud.classList.add('real') // shades for bright skies and snow: sigla.css
    hud.innerHTML=`
      <div class="objective">
        <aside id="standing" hidden><span>Position</span><div class="rankPlate"><strong id="rank">6</strong><small id="field">/ 6</small></div><ol id="gaps" hidden><li class="front"><i></i><span></span><b></b></li><li class="rear"><i></i><span></span><b></b></li></ol></aside>
        <div class="routeUnit">
          <div class="objectiveTitle"><span id="place"></span></div>
          <div class="nextLeg">`+waypoint+`<span id="next"></span><span id="remain">4.0 km</span></div>
          <span class="trackRule"><i id="progress"></i></span>
          <div class="profile${real?' slim':''}" id="profileBox" aria-hidden="true"><canvas id="profile" width="${real?560:360}" height="${real?128:64}"></canvas><span id="height"></span></div>
          <div id="partner" hidden></div>
          <div class="now" id="now" role="status"></div>
        </div>
      </div>
      <div class="corner">
        <aside id="timer" hidden>
          <span id="discipline">Time trial</span><strong id="chrono">00:00.000</strong>
          <small id="rival"></small><small id="trail"></small><small id="penalty"></small>
        </aside>
        <div class="quick">
          <button class="tapCamera" data-hold="back" aria-label="Hold for rear view">`+icon('rear',18)+`</button>
          <button class="tapCamera" data-do="camera" aria-label="Change camera">`+icon('view',18)+`</button>
          <button data-do="sound" id="sound" aria-label="Toggle audio" title="Toggle audio (M)"></button>
          <i></i>
          <button data-do="pause" aria-label="Pause" title="Pause (Escape)">`+icon('pause',18)+`</button>
        </div>
        <div id="fps" hidden></div>
      </div>
      <div id="paceNote" hidden aria-live="off"><i></i><b></b><small></small></div>
      <div id="split" hidden role="status"><small></small><b></b><span></span></div>
      <div id="brio" aria-hidden="true"><div class="tally"><b></b><em></em><i></i></div><ul></ul></div>
      <div id="news" role="status"></div>
      <div class="navigator"><canvas id="map" width="448" height="448" aria-label="Route ahead"></canvas></div>
      <div class="instruments">
        `+dial()+`
        <span id="gear"><b>1</b></span>
        <span id="speed">0</span>
        <svg id="speedFace" viewBox="-124 -60 248 120" fill="currentColor" aria-hidden="true"></svg>
        <span id="units">km/h</span>
        <div class="assists"><span id="abs">ABS</span><span id="driveMode">Tour</span><span id="tcs">TCS</span></div>
      </div>
      <strong id="duoCount" hidden aria-live="polite"></strong>
      <div id="lights" hidden aria-live="assertive"><div class="lamps"><i></i><i></i><i></i></div><b id="lightsText"></b></div>
      <div id="hint" role="status"></div>
      <div id="guida" role="status"></div>
      <button class="signal" id="signal" aria-live="polite" data-do="recover" hidden disabled></button>
      `+touchLayout()
    this.hand=Lancetta.of(hud.querySelector('.instruments')) // (what moves with every picture, on a sheet of its own)
    this.chart=new Chart()
    this.drawMap=compass($('map'),this.chart)
    this.redline=7850
    this.showTime=0;this.nextMap=0
    this.announce=''
    this.isTouch=matchMedia('(pointer:coarse)')
    this.wideCabin=matchMedia('(min-aspect-ratio:4/3)')
    // Real roads, on a screen that has room for it: place and gaps large.
    this.roomy=matchMedia('(min-width:761px) and (min-height:551px)')
    this.mapFrame=hud.querySelector('.navigator')
    hud.querySelectorAll('button[data-do]').forEach(b=>b.onclick=()=>{onAction(b.dataset.do);b.blur()})
  }
  updatePrefs(p){
    $('sound').innerHTML=icon(p.muted?'muted':'volume',20)
    $('sound').setAttribute('aria-pressed',String(!p.muted))
    $('units').textContent=p.imperial?'mph':'km/h'
    $('fps').hidden=!p.fps
    $('paddles').hidden=!p.gearbox
    setTouch(this.root,p)
    this.imperial=p.imperial
    this.compact=p.layout===1
    this.root.classList.toggle('compact',this.compact)
    this.drawMap.northUp=!!p.mapNorth
    this.notes=!!p.paceNotes
    if(!this.notes)$('paceNote').hidden=true
    this.profileKey=null
    this.root.querySelector('.instruments').hidden=p.camera===4
    this.dialVisible=p.camera!==4
    this.nextMap=0
  }
  peer(value){
    const partner=$('partner')
    text(partner,value)
    partner.hidden=!value
    if(!value)$('duoCount').hidden=true
  }
  toast(value,seconds=2){
    text($('now'),value)
    $('now').classList.add('in')
    this.showTime=performance.now()+seconds*1000
  }
  // A timing gate: how far off the leader or the best run, in the middle of
  // the view for three seconds.
  gate({label,big,note='',tone=''},seconds=3){
    const box=$('split'),[a,b,c]=box.children
    text(a,label);text(b,big);text(c,note)
    box.className=tone;box.hidden=false
    this.splitTime=performance.now()+seconds*1000
  }
  // Who is in front and who behind, by name, with the time between.
  duel(s,race,now){
    const place=race.place
    if(this.place!==place){
      if(this.place&&s.started)this.turn($('rank'),place<this.place?1:-1,place<this.place?'#86efb9':'#ff8a63',420)
      this.place=place
    }
    if(now<this.nextGap)return
    this.nextGap=now+160
    const live=s.started&&!s.finished,[front,rear]=$('gaps').children
    $('gaps').classList.toggle('idle',!live)
    const row=(el,who,gap,alone)=>{
      const [,name,time]=el.children,on=live&&(who||alone)
      el.classList.toggle('off',!on);el.classList.toggle('alone',!who)
      text(name,on?who?who.name.replace(/^\S+ /,''):alone:'')
      text(time,on&&who?gap.toFixed(1):'')
      el.classList.toggle('close',!!(on&&who&&gap<.6))
      // Does the one behind gain on the one in front? Then the arrow beats: for or against you.
      const w=el.was??={who:null,gap:0,at:0,rate:0}
      if(w.who!==who||now-w.at>4000)Object.assign(w,{who,gap,at:now,rate:0})
      else if(now-w.at>800){w.rate=(w.gap-gap)*1000/(now-w.at);w.gap=gap;w.at=now}
      el.classList.toggle('comes',!!(on&&who&&gap<3&&w.rate>.05))
    }
    row(front,race.order[place-2],race.secondsAhead??0,'Leading')
    row(rear,race.order[place],race.secondsBehind??0)
  }
  expire(now){
    if(this.splitTime&&now>this.splitTime){$('split').hidden=true;this.splitTime=0}
    if(this.showTime&&now>this.showTime){$('now').classList.remove('in');this.showTime=0}
    if(this.newsTime&&now>this.newsTime){$('news').classList.remove('in');this.newsTime=0}
    if(this.hintId&&!this.hintTime&&this.capsOf!==!!this.pad)this.caps()
    if(this.hintTime&&now>this.hintTime){$('hint').classList.remove('in');this.hintTime=0;this.hintId=null}
    if(this.styleTime&&now>this.styleTime){
      const list=$('brio').querySelector('ul')
      this.styleTime=0
      if(now===Infinity)list.replaceChildren() // a new run begins: nothing of the old one stays
      else if(list.lastChild){list.lastChild.remove();const next=list.lastChild;if(next)this.styleTime=Math.max(now+60,next.until)}
    }
  }
  // A figure on a drum: the new one comes round from below (up) or above.
  turn(el,way,color,ms=130){
    el.animate?.([{transform:'translate3d(0,'+way*82+'%,0)',color},{transform:'none',color,offset:.55},{transform:'none'}],{duration:ms,easing:'cubic-bezier(.16,1,.3,1)'})
  }
  // What good driving earns, places, news and first hints (brio.js, race.js).
  brio(type,data){
    const now=performance.now(),box=$('brio')
    if(type==='style'){
      const list=box.querySelector('ul'),li=document.createElement('li')
      li.innerHTML='<span></span><b></b>';li.firstChild.textContent=data.label;li.lastChild.textContent='+'+data.points
      if(data.big)li.className='big'
      li.until=now+1700;list.prepend(li)
      while(list.children.length>3)list.lastChild.remove()
      li.animate?.([{opacity:0,transform:'translate3d(2.2em,0,0)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.16,1,.3,1)'})
      this.turn(box.querySelector('.tally b'),1,'#ffb52e',200)
      this.styleTime=now+1700
    }else if(type==='bank'||type==='spill'){
      text(box.querySelector('.tally b'),(type==='bank'?'+':'−')+Math.round(data.points).toLocaleString('en-US'))
      text(box.querySelector('.tally em'),type==='bank'?'':data.why)
      box.className='open '+type;this.tallyTime=now+(type==='bank'?1100:1500)
    }else if(type==='news'||type==='place'&&data.name){
      const el=$('news'),up=type==='place'?data.to<data.from:data.tone==='good'
      const who=type==='place'?data.name.replace(/^\S+ /,''):'' // (as the gaps beside the place name them)
      el.textContent=type==='place'?up?'Passed '+who:who+' takes '+data.from+(['','st','nd','rd'][data.from]??'th'):data.text
      if(data.note){const n=document.createElement('small');n.textContent=data.note;el.append(n)}
      el.style.setProperty('--tone',up?'var(--good)':type==='place'||data.tone==='bad'?'var(--bad)':'var(--gold)')
      el.classList.add('in');this.newsTime=now+2400
    }else if(type==='hint'){
      const el=$('hint')
      if(data.done){
        if(this.hintId!==data.id)return
        el.classList.toggle('done',!!data.good);this.hintTime=now+(data.good?650:1);return
      }
      this.hintId=data.id;this.hintTime=0;this.hintOf=data;this.caps()
      el.classList.remove('done');el.classList.add('in')
    }
  }
  // The keys of the hint, or the buttons while the hands hold the controller.
  caps(){
    const data=this.hintOf,pad=this.capsOf=!!this.pad,keys=(pad?data.pads?.map(tasto):this.isTouch?.matches?[]:data.keys)||[]
    $('hint').replaceChildren(...keys.map(k=>{const c=document.createElement('kbd');c.innerHTML=k;return c}),data.text)
  }
  // Points of the open combo; read from the live state, drawn when it changes.
  points(s,now){
    const b=s.brio,box=$('brio')
    if(!b)return
    if(this.tallyTime){if(now<this.tallyTime)return;this.tallyTime=0;box.className=''}
    const contest=!!s.sfida?.counts||!!b.target,run=Math.round((b.chain||0)+(b.run||0)),open=run>0||contest&&s.started&&!s.finished
    if(this.tallyOpen!==open||!open!==!box.classList.contains('open')){this.tallyOpen=open;box.classList.toggle('open',open)}
    if(open){
      const total=contest?Math.round((b.total||0)+run*(b.times||1)):run
      if(this.tallySum!==total){this.tallySum=total;text(box.querySelector('.tally b'),total.toLocaleString('en-US'))}
      const times=run>0&&b.times>1?'×'+b.times:''
      const mark=box.querySelector('.tally em');if(mark.textContent!==times){text(mark,times);if(times)this.turn(mark,1,'#fff',200)}
      const left=Math.round(100*clamp(run>0?b.left||0:0,0,1))
      if(this.tallyLeft!==left){this.tallyLeft=left;box.querySelector('.tally i').style.setProperty('--left',left/100)}
    }
    const full=Math.round(100*clamp(b.boost||0,0,1)),arc=$('boostPath')
    if(arc&&(this.charge!==full||this.burning!==b.boosting)){
      this.charge=full;this.burning=b.boosting
      attribute(arc,'stroke-dasharray',full+' 100');attribute(arc,'stroke',b.boosting?'#fff1d0':b.ready?'#ffb52e':'#b9c8bf')
      this.root.classList.toggle('boosting',!!b.boosting);this.root.classList.toggle('boostReady',!!b.ready)
    }
  }
  // Broadcast start lights: get ready, three reds, then green for GO.
  lights(s){
    const box=$('lights')
    const timed=s.racing||s.competing
    const c=s.countdown||0
    const after=s.started&&s.go?s.time-s.go:Infinity
    const show=timed&&(c>0||after<1.25)
    if(box.hidden===show)box.hidden=!show
    if(!show)return
    const n=c>3?0:c>2?1:c>1?2:c>0?3:0
    const go=c<=0
    const state=go?'go':'n'+n
    if(this.lightState===state)return
    this.lightState=state
    box.className=go?'go':''
    box.querySelectorAll('.lamps i').forEach((el,i)=>el.className=go?'go':i<n?'on':'')
    text($('lightsText'),go?'GO':n?String(4-n):'Get ready')
  }
  // Elevation strip of the sprint (or the whole road) with the car on it.
  profile(s,from,to){
    const c=$('profile'),g=c?.getContext?.('2d'),fine=real?2:1,W=c?.width/fine,H=c?.height/fine,key=from+':'+to
    if(!g)return
    if(real)g.setTransform(fine,0,0,fine,0,0)
    if(this.profileKey!==key){
      this.profileKey=key
      let lo=1e9,hi=-1e9
      const ys=[]
      for(let i=0;i<=120;i++){const y=altitude(from+(to-from)*i/120);ys.push(y);lo=Math.min(lo,y);hi=Math.max(hi,y)}
      const span=Math.max(24,hi-lo)
      this.profileShape={ys,lo,span}
    }
    const {ys,lo,span}=this.profileShape
    const px=i=>4+(W-8)*i/120,py=y=>H-6-(H-16)*(y-lo)/span
    g.clearRect(0,0,W,H)
    const f=clamp((s.d-from)/(to-from),0,1),cut=Math.round(f*120)
    g.beginPath();g.moveTo(px(0),H-2)
    ys.forEach((y,i)=>g.lineTo(px(i),py(y)));g.lineTo(px(120),H-2);g.closePath()
    g.fillStyle='#ffffff1c';g.fill()
    g.lineJoin='round'
    // A dark edge under the line: it runs across clouds and snow.
    if(real){g.beginPath();ys.forEach((y,i)=>g.lineTo(px(i),py(y)));g.lineWidth=6.4;g.strokeStyle='#04090dcc';g.stroke()}
    g.lineWidth=2.4
    g.beginPath();ys.forEach((y,i)=>g.lineTo(px(i),py(y)));g.strokeStyle=real?'#ffffffdb':'#ffffff8c';g.stroke()
    g.beginPath();ys.slice(0,cut+1).forEach((y,i)=>g.lineTo(px(i),py(y)));g.strokeStyle='#ffbf31';g.stroke()
    const y=altitude(s.d),x=4+(W-8)*f
    g.beginPath();g.arc(x,py(y),5,0,Math.PI*2);g.fillStyle='#ffbf31';g.fill();g.lineWidth=2;g.strokeStyle='#10171c';g.stroke()
    text($('height'),heightLabel(y+(real?.datum??0),this.imperial))
  }
  // Next corner from the road's curvature, called 320 m out.
  paceNote(s){
    const box=$('paceNote')
    // The start lights hang where the call goes.
    const c=this.notes&&!s.finished&&!(s.countdown>0)&&$('lights').hidden?nextCorner(s.d):null
    if(!c){if(!box.hidden)box.hidden=true;return}
    box.hidden=false
    const call=callText(c)+(c.then?'  ›  '+callText(c.then):'')
    text(box.querySelector('b'),call)
    text(box.querySelector('small'),c.distance>4?nearLabel(c.distance,this.imperial):'')
    const side=c.sign>0?'right':'left',arrow=box.querySelector('i'),near=(Math.round(urgency(c)*20)/20).toFixed(2)
    if(arrow.className!==side)arrow.className=side
    if(this.near!==near){this.near=near;box.style.setProperty('--urgency',near)} // (it moves the ground of the note by a sixth)
    // Red: too fast for this one, brake now.
    // (its own memory: it shared this.hot with the brakes further down, so neither could tell coming from going)
    const hot=tooFast(s,c,this.tight===c.start);this.tight=hot?c.start:null
    box.classList.toggle('severe',hot)
  }
  update(s,now,fps){
    const section=stageAt(s.d)
    const sprint=s.course>=0
    const dest=sprint?s.finishLine:Math.min(LENGTH,(section+1)*STAGE)
    const v=s.kmh*(this.imperial?.621371:1)
    const racing=s.competing&&s.race
    const contest=s.sfida,stageKey=sprint?'sprint'+s.course+(contest?.kind||''):section
    if(this.current!==stageKey||this.mode!==s.mode){
      this.current=stageKey;this.mode=s.mode
      // Real roads: "NY-23A · Sprint 2" heading to the sprint's real finish.
      const info=sprint&&real?sprintInfo(s.course):null
      text($('place'),info?.to?(card?.shield?(/^\d/.test(card.shield)?'NY-':'')+card.shield+stacco:'')+'Sprint '+(s.course+1):sprint?s.courseName:sectionName(section))
      text($('next'),info?.to?info.to:sprint?'Finish':sectionName(section+1)||(real?roadEnds.to:finishName))
      $('timer').hidden=!(s.racing||racing)
      $('standing').hidden=!racing
      text($('discipline'),contest?.title||(sprint?(racing?'Sprint race':'Sprint trial'):racing?'Road race':'Time trial'))
      this.aim=-1
      this.root.classList.toggle('sprint',sprint)
      this.root.classList.toggle('inEvent',!!(racing||s.racing))
      this.root.classList.toggle('gara',real&&!!(racing||s.racing))
      this.root.classList.remove('gained','lost')
      this.place=0;this.nextGap=0;this.splitTime=1;this.tallyTime=1;this.newsTime=1;this.charge=null
      this.nextMap=0
    }
    this.root.classList.toggle('rolling',s.started)
    this.expire(now)
    // Letters and bars change together, in one picture of three: whenever something of the page changes the browser goes over all of it.
    const beat=now>=this.nextMap
    if(beat){
      // The Corsa and Falco show the route on their passenger-side
      // display. Keep the HUD map on the classic car and on narrow views
      // where the in-dash display is outside the camera's field of view.
      const onDash=!this.dialVisible&&modelOf(s.carId).base!==2&&this.wideCabin.matches
      if(this.mapFrame.hidden!==onDash)this.mapFrame.hidden=onDash
      if(!this.compact&&!onDash)this.drawMap(s,dest)
      this.nextMap=now+48
      if(!this.compact)this.profile(s,sprint?s.start:0,sprint?s.finishLine:LENGTH)
      this.paceNote(s)
      text($('remain'),lengthLabel(dest-s.d,this.imperial))
      const from=sprint?s.start:section*STAGE,span=sprint?s.finishLine-s.start:STAGE
      const went='scaleX('+clamp((s.d-from)/span,.01,1).toFixed(3)+')'
      if(this.went!==went){this.went=went;$('progress').style.transform=went}
      if(!$('fps').hidden)text($('fps'),fps>0?Math.round(fps)+' FPS':'— FPS')
    }
    if(racing){
      text($('chrono'),timeStr(s.timing))
      // Distance gaps converted to time at the current pace.
      const pace=Math.max(9,s.vel),seconds=m=>(m/pace).toFixed(1)+' s'
      const first=racing.place===1
      text($('rank'),String(racing.place))
      text($('field'),'/ '+racing.total)
      $('rival').classList.toggle('ahead',first)
      const live=s.started&&!s.finished,named=real&&this.roomy.matches
      if($('gaps').hidden===named)$('gaps').hidden=!named
      if(named)this.duel(s,racing,now)
      text($('rival'),named?'':live?(first?'Leading':racing.ahead!=null?'Ahead  '+seconds(racing.ahead):''):'')
      text($('trail'),!named&&live&&racing.behind!=null?'Behind  '+seconds(racing.behind):'')
      text($('penalty'),'')
    }else if(s.racing){
      text($('chrono'),timeStr(s.timing))
      const target=s.rival,delta=target?.delta??0
      const lead=delta<-.0049
      $('rival').classList.toggle('ahead',lead)
      // A contest for points: the next medal, in points and not in seconds.
      if(contest?.targets){
        const aims=contest.targets,sum=s.brio?.total||0,got=sum>=aims[2]?3:sum>=aims[1]?2:sum>=aims[0]?1:0
        if(this.aim!==got){this.aim=got;text($('rival'),got>2?'Gold':['Bronze','Silver','Gold'][got]+'   '+aims[got].toLocaleString('en-US'))}
      }else{
        // No best run yet: the medal still within reach is the time to beat.
        const medal=!target&&s.targets?s.targets.findIndex(t=>s.timing<=t):-1
        text($('rival'),target?target.label+'   '+(s.started?(lead?'−':'+')+Math.abs(delta).toFixed(2):timeStr(target.target)):medal>=0?['Gold','Silver','Bronze'][medal]+'   '+timeStr(s.targets[medal]):'')
      }
      text($('penalty'),s.penalty?'+'+s.penalty+' s':'')
    }
    if(s.wrongWay)this.toast('Wrong way',.5)
    this.lights(s)
    this.points(s,now)
    if(this.redline!==s.maxRPM){
      this.redline=s.maxRPM
      this.root.querySelector('.rpm').outerHTML=dial(s.maxRPM)
    }
    if(this.dialVisible){
      const rpm=clamp(s.rpm/(1000*Math.ceil(s.maxRPM/1000)),0,1)
      if(!this.compact){
        // (in steps of a quarter of a degree, half a pixel at the tip: at a steady speed the dial is not painted again for every picture)
        const turn=Math.round(sweep*rpm*4)/4,hot=s.rpm>.89*s.maxRPM
        if(this.hand)this.hand.draw(turn,hot)
        else{
          attribute($('needle'),'transform','rotate('+(startAngle+turn)+' 132 132)')
          attribute($('rpmPath'),'stroke-dasharray',(turn/sweep*100).toFixed(2)+' 100')
          attribute($('rpmPath'),'stroke',hot?'#ff5a35':'#f7f5ee')
        }
      }
      const n=Math.round(v)
      if(n!==this.lastSpeed&&(beat||!(Math.abs(n-this.lastSpeed)<2))){
        this.lastSpeed=n
        text($('speed'),String(n))
        $('speedFace').innerHTML=outlinedSpeed(n)
      }
      const manual=s.manual&&!s.autopilot&&s.gear>0
      const gear=s.gear<0?'R':manual?'M'+s.gear:String(s.gear)
      if($('gear').textContent!==gear){
        // (the badge stands still, only the figure in it changes: as a whole it slid through the speed)
        const figure=$('gear').firstElementChild,way=s.gear>this.gearWas?1:-1
        text(figure,gear);if(this.gearWas!=null&&s.started)figure.animate?.([{transform:'translate3d(0,'+way*32+'%,0)',opacity:0},{transform:'none',opacity:1}],{duration:120,easing:'cubic-bezier(.16,1,.3,1)'})
        this.gearWas=s.gear
      }
      $('gear').classList.toggle('sequential',manual)
      $('gear').classList.toggle('shiftReady',manual&&s.rpm>s.maxRPM*.92)
      text($('driveMode'),s.autopilot?'Cruise':s.assist)
      $('tcs').classList.toggle('active',s.tcs>.14)
      $('abs').classList.toggle('active',s.abs>.14)
    }
    const fade=Math.max(s.ride?.frontFade??0,s.ride?.rearFade??0)
    this.hot=fade>(this.hot?.054:.124)
    const tyre=tyreMessage(s)
    const mechanical=!!(tyre||s.engineDamage>.27||s.tyreDamage?.some(w=>w>.38))
    const touch=this.isTouch.matches&&!this.pad,button=this.pad?detto('recover'):'R'
    // On the throttle and not moving: stuck against something. Say the way out, every time.
    if(!(real&&Math.abs(s.vel)<1.4&&s.throttle>.35&&s.started&&!s.finished&&!s.wrecked&&!(s.countdown>0))||s.time<this.loose)this.loose=s.time
    const stuck=s.time-this.loose>1.3
    const repair=!!(s.wrecked||stuck||tyre||mechanical&&!this.hot)
    // (real roads: the driver has the wheel again after a second, nothing to wait for)
    const note=stuck?'Stuck?':s.wrecked&&real?'':s.wrecked?'Recovering in '+Math.max(1,Math.ceil(timeToRepair(s)))+' s':
      tyre||(this.hot?'Brake temperature high':mechanical?(s.engineDamage>.27?'Engine damage':'Wheel damage'):'')
    let mask=s.ride?.burstMask||0
    if(note)for(let i=0;i<4;i++)if(s.tyreDamage?.[i]>.38||s.ride?.wheels[i]?.pressure<.81)mask|=1<<i
    const burst=s.ride?.burstMask||0
    const key=note?note+','+mask+','+burst+','+touch+','+button:''
    if(key!==this.announce){
      this.announce=key
      const el=$('signal')
      el.hidden=!note;this.root?.classList.toggle('warned',!!note) // (no hint under it: hud.css, primi.js)
      el.disabled=!repair
      if(!note){el.textContent='';el.removeAttribute('aria-label');return}
      // Only fixed HUD copy and locally computed numerical values are drawn.
      const mark=mask?axleDiagram(mask,burst):icon(this.hot&&!repair?'brake':'car',22)
      const hint=stuck?touch?'Tap: back on the road':'Press '+button+': back on the road':touch?'Tap to repair':'Press '+button+' to repair'
      el.setAttribute('aria-label',note+(repair?'. '+hint:''))
      el.classList.toggle('severe',!!burst||s.wrecked)
      el.innerHTML=mark+'<span><b>'+note+'</b>'+(repair?'<small>'+hint+'</small>':'')+'</span>'
    }
  }
}
