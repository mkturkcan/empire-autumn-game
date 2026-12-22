// Sfide (challenges): what there is to do on these roads and what comes next.
// Races and time trials belong to main.js; here are the drift contest, the
// slalom through real traffic, the elimination race, the tour over all six
// roads, the challenge of the day, what a run was worth, and the one thing to
// propose afterwards: nobody should ever stand in front of a list and wonder.
//
// While one of them runs, state.sfida says what is special about it:
//   {kind,key,title,counts,targets,traffic,marks}
//   counts   only these deeds score (brio.js)     targets  points for bronze, silver, gold
//   traffic  real traffic although the clock runs (traffic.js)
//   marks    metres at which the last car is out (race.js)
import {roadCards,cardFor} from './road-cards.js'
import {sprints,routeName,real,LENGTH,clamp} from './route.js'
import {sprintTitle} from './itinerary.js'
import {corners} from './notes.js'
import {raceGrid} from './race.js'
import {lookouts} from './lookouts.js'
import {weatherNames} from './climate.js'
import {tourPoints,levelAt,xpFor} from './carriera.js'
import {opensAt} from './officina.js'

const {abs,floor,max,min,round}=Math
const medalWord=['','bronze','silver','gold'],ordinal=['','1st','2nd','3rd','4th','5th','6th']
const shortRoad=id=>(cardFor(id)?.title??'').replace(/^NY-\S+ /,'')
const shield=id=>{const c=cardFor(id);return c?c.title.match(/^NY-\S+/)?.[0]??shortRoad(id):''}
const placeOf=(road,i)=>{const c=cardFor(road)?.sprints[i];return c?c.from+' → '+c.to:''}
// From the Hudson to the summit of Whiteface, south to north.
export const tourLegs=[['ny218',0],['ny23a',3],['ny9n',1],['ny73',1],['ny86',2],['whiteface',2]]
export const opens={race:1,trial:1,drift:1,daily:1,slalom:2,tour:2,elimination:3}
export const names={race:'Race',trial:'Time trial',drift:'Drift contest',slalom:'Traffic slalom',elimination:'Elimination',tour:'Empire Tour',daily:'Today’s challenge'}

// Metres of bend on a sprint that a car can be thrown into: what a drift
// contest there can be worth. The points were measured with a driver of keys
// (temp robot, on and off, a tenth of a second late): bronze is his first
// tidy run, gold needs slides that are linked into one another.
let bends=null
const bendsIn=c=>(bends??=corners()).filter(b=>b.end>c.start+20&&b.start<c.finish-20&&b.radius<150)
export const slideRoom=course=>{const c=sprints[course];return c?bendsIn(c).reduce((n,b)=>n+min(b.end-b.start+16,190)*clamp(1.15-b.radius/260,.55,1.05),0):0}
const tens=v=>round(v/50)*50
export function driftTargets(course){const raw=slideRoom(course)*5;return [.6,1.7,3.4].map((k,i)=>max([100,250,500][i],tens(raw*k)))}
export function slalomTargets(course){const c=sprints[course],long=((c?.finish??0)-(c?.start??0))/1000;return [260,800,2000].map(k=>tens(k*long))}
const best=f=>sprints.reduce((a,_,i)=>f(i)>f(a)?i:a,0)
let bestDrift=-1,bestSlalom=-1
export const driftCourse=()=>bestDrift<0?bestDrift=best(slideRoom):bestDrift
export const slalomCourse=()=>bestSlalom<0?bestSlalom=best(i=>(sprints[i].finish-sprints[i].start)-2.4*slideRoom(i)):bestSlalom
export const marksFor=c=>[.3,.47,.64,.81].map(k=>round(c.start+(c.finish-c.start)*k))

// The same challenge for everybody who plays on this day.
export const dayKey=(t=new Date())=>t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')
const hash=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),0x1000193);return h>>>0}
const dice=['race','drift','trial','slalom','race','elimination','drift']
// (one run pays at least 200: what is less than that is the next one)
const toGo=(level,n)=>'Level '+level+': '+(n<200?'one more race':n.toLocaleString('en-US')+' credits to earn')
const skyWords=[['Changing weather','After the rain','In the rain','Dry','In the snow','In a storm'],['changing weather','after the rain','in the rain','dry road','in the snow','in a storm']]
export function dailyFor(day=dayKey()){
  const h=hash('empire'+day),pick=(n,k)=>floor(hash(day+k)/4294967296*n)
  const road=roadCards[h%roadCards.length],kind=dice[pick(dice.length,'kind')]
  // No contest of slides in deep snow, no slalom in the dark of a downpour.
  const weathers=kind==='slalom'?[3,1]:kind==='drift'?[3,2,1]:[3,1,2,4,5]
  return {day,road:road.id,course:pick(road.sprints.length,'course'),kind,weather:weathers[pick(weathers.length,'weather')],sky:pick(3,'sky')}
}

export class Sfide{
  constructor(app){
    this.app=app
    this.today=dailyFor()
    this.home=null // light and weather of the player's own, while a challenge has its own
    this.near=-1;this.look=0
    this.refresh()
  }
  // Texts for the pages (app.progress.daily and .tour).
  refresh(){
    const {progress:p}=this.app,d=p.data,t=this.today,done=d.daily?.day===t.day&&d.daily.done
    p.daily={title:names[t.kind],line:shield(t.road)+', '+placeOf(t.road,t.course)+', '+skyWords[1][t.weather],done,best:d.daily?.day===t.day?d.daily.best:0,row:d.daily?.row||0,...t}
    const tour=d.tour,leg=tour?tour.leg:0,[road,course]=tourLegs[min(5,leg)]
    const table=[{name:'You',player:true,points:tour?.points[0]||0},...raceGrid.map((r,i)=>({name:r.name,points:tour?.points[i+1]||0}))].sort((a,b)=>b.points-a.points||(b.player?1:0)-(a.player?1:0))
    p.tour={leg,of:6,table,road,course,running:!!tour,title:'Leg '+(leg+1)+' of 6',line:shield(road)+', '+placeOf(road,course),won:d.tours}
  }
  open(id){return this.app.progress.level>=(opens[id]??1)}

  // Starts what was chosen. Another road loads first and starts it there.
  play(id,o={}){
    const {app}=this
    if(!real)return app.startCourse(o.course??0,id==='trial'?'trial':'race')
    if(id==='quick'){const n=this.next();return this.play(n.id==='quick'?'race':n.id,n)}
    if(id==='garage'||id==='events'||id==='roads'||id==='routes'){app.menu.page?app.menu.go(id):app.menu.show(id);return}
    if(id==='daily'){
      const t=this.today
      if(t.road!==routeName)return this.travel(t.road,'daily')
      return this.start(t.kind,t.course,{daily:true,weather:t.weather,sky:t.sky})
    }
    if(id==='tour'){
      const {road,course}=app.progress.tour
      if(road!==routeName)return this.travel(road,'tour')
      app.progress.data.tour??={leg:0,points:[0,0,0,0,0,0],level:app.prefs.difficulty}
      return this.start('tour',course)
    }
    if(o.road&&o.road!==routeName)return this.travel(o.road,id,o.course)
    const course=Number.isInteger(o.course)&&sprints[o.course]?o.course:id==='drift'?driftCourse():id==='slalom'?slalomCourse():0
    return this.start(id,course)
  }
  travel(road,id,course){
    const q=new URLSearchParams(location.search)
    q.set('route',road);q.set('play',id+(Number.isInteger(course)?'.'+course:''))
    this.app.save()
    location.search=q.toString()
  }
  // What the address asks for after such a journey, once.
  static asked(params){
    const m=/^(race|trial|drift|slalom|elimination|daily|tour)(?:\.(\d))?$/.exec(params.get('play')||'')
    if(!m)return null
    const q=new URLSearchParams(location.search);q.delete('play')
    try{history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}catch{}
    return [m[1],m[2]==null?{}:{course:+m[2]}]
  }
  start(kind,course,o={}){
    const {app}=this,c=sprints[course]
    if(!c)return
    let f=null
    const title=o.daily?names.daily:names[kind]
    if(kind==='drift')f={counts:['drift'],targets:driftTargets(course)}
    else if(kind==='slalom')f={counts:['near','draft','speed'],targets:slalomTargets(course),traffic:true}
    else if(kind==='elimination')f={marks:marksFor(c)}
    else if(kind==='tour'||o.daily)f={}
    if(f)Object.assign(f,{kind,title,key:kind+':'+routeName+':'+course,daily:!!o.daily})
    if(o.daily){this.home??=[app.prefs.sky,app.prefs.weather];app.prefs.sky=o.sky;app.prefs.weather=o.weather}
    app.startCourse(course,kind==='trial'||kind==='drift'||kind==='slalom'?'trial':'race',f)
  }
  // Back to the player's own light once the challenge is over.
  leave(){
    if(!this.home)return
    ;[this.app.prefs.sky,this.app.prefs.weather]=this.home
    this.home=null
  }

  // After a run: medal, pay, what was missing, what is next.
  finish(r){
    const {app}=this,s=app.state,p=app.progress,d=p.data,f=s.sfida,b=s.brio,race=s.competing,kind=f?.kind??(race?'race':'trial')
    const place=race?s.race.place:0,level=race?s.race.difficulty:0,points=b.total,bonus=[]
    const score=kind==='drift'||kind==='slalom'
    if(score)r.medal=points>=f.targets[2]?3:points>=f.targets[1]?2:points>=f.targets[0]?1:0
    else if(race)r.medal=s.course>=0&&place<=3?4-place:0
    if(f?.daily){
      const was=d.daily?.day===this.today.day?d.daily:null
      if(!was?.done&&(r.medal>0||race&&place<=3)){
        const y=new Date();y.setDate(y.getDate()-1)
        const row=d.daily?.done&&d.daily.day===dayKey(y)?(d.daily.row||1)+1:1
        d.daily={day:this.today.day,done:true,best:score?points:round(s.timing*1000),row}
        bonus.push([row>1?'Challenge, day '+row+' in a row':'Today’s challenge',350+50*min(6,row-1)])
      }else d.daily=was??{day:this.today.day,done:false,best:score?points:round(s.timing*1000),row:d.daily?.row||0}
    }
    if(kind==='tour'&&d.tour){
      const t=d.tour
      s.race.order.forEach((o,i)=>{t.points[o.player?0:raceGrid.findIndex(g=>g.name===o.name)+1]+=tourPoints[i]})
      t.leg++
      r.tour={leg:t.leg,of:6}
      if(t.leg>=6){
        const rank=1+t.points.slice(1).filter(v=>v>t.points[0]).length
        r.tour.place=rank
        bonus.push([rank===1?'Tour champion':ordinal[rank]+' in the tour',[3000,1800,1200,700,500,400][rank-1]])
        if(rank===1)d.tours++
        this.refresh();r.tour.table=p.tour.table
        d.tour=null
      }
    }
    if(!score&&kind!=='elimination'&&s.course>=0){
      const par=app.fair?.(s.course)
      this.eased=!!(race&&level===0&&par&&p.learn(s.timing/par,place))
    }
    if(score||kind==='elimination'||s.course<0)this.eased=false
    const run={kind,road:routeName,course:s.course,place,level,medal:r.medal,points,clean:!b.hits,fresh:r.fresh,metres:s.d-s.start,event:score||kind==='elimination'?f.key:null,bonus}
    const paid=p.pay(run)
    Object.assign(r,paid,{points,kind,title:f?.title??names[kind],contest:score?kind:null,pointTargets:score?f.targets:null})
    // What the new level opens: contests here, parts in the garage.
    r.opens=[]
    for(let l=r.level.from+1;l<=r.level.to;l++){
      for(const id in opens)if(opens[id]===l)r.opens.push({name:names[id],contest:id})
      r.opens.push(...opensAt(l))
    }
    r.target=this.missing(r,s,race,score,place)
    this.refresh()
    if(r.tour)r.tour.table??=p.tour.table
    r.next=this.after(run,r)
    if(kind==='tour')s.sfida=null // once more from here is an ordinary race
    this.leave()
    return r
  }
  missing(r,s,race,score,place){
    if(r.medal>=3)return null
    const name=medalWord[r.medal+1]
    if(score)return {name,by:(r.pointTargets[r.medal]-r.points).toLocaleString('en-US')+' points to '+name}
    if(race){
      if(place<2)return null
      const row=s.race.order[place-2],gap=row.finishTime!=null&&s.race.player.finishTime!=null?s.race.player.finishTime-row.finishTime:null
      return {name:ordinal[place-1],by:(gap!=null?gap.toFixed(2)+' s behind '+row.name.replace(/^\S+ /,''):'behind '+row.name.replace(/^\S+ /,''))}
    }
    const t=r.targets?.[2-r.medal]
    return t?{name,by:max(.01,r.time-t).toFixed(2)+' s to '+name}:null
  }

  // The one thing to do now. The first evening is laid out: two races, a drift
  // contest, the slalom, the tour. After that whatever is open: the challenge
  // of the day, the next leg, sprints without a medal, then without gold.
  propose(last=-1,kind=''){
    const {app}=this,p=app.progress,d=p.data,n=d.runs,race=i=>({id:'race',course:i,title:'Race',line:sprintTitle(i)})
    const fresh=sprints.findIndex((_,i)=>!p.medal(routeName,i)&&i!==last),count=sprints.length
    if(!n)return {id:'race',course:0,title:'Drive',line:'Your first race, about a minute'}
    if(n===1)return {...race((last+1)%count),title:'Next race'}
    if(n===2)return this.offer('drift')
    if(d.tour)return this.offer('tour')
    if(n===3&&this.open('slalom'))return this.offer('slalom')
    if(n===4&&this.open('tour'))return this.offer('tour')
    if(!p.daily.done&&kind!=='daily'&&n>5)return this.offer('daily')
    if(fresh>=0)return race(fresh)
    const elsewhere=roadCards.filter(c=>c.id!==routeName).map(c=>[c,c.sprints.findIndex((_,i)=>!p.medal(c.id,i))]).find(([,i])=>i>=0)
    if(elsewhere)return {id:'race',road:elsewhere[0].id,course:elsewhere[1],title:shortRoad(elsewhere[0].id),line:'New road: '+placeOf(elsewhere[0].id,elsewhere[1])}
    const gold=sprints.findIndex((_,i)=>p.medal(routeName,i)<3&&i!==last)
    if(gold>=0)return {...race(gold),title:'For gold'}
    return this.offer('tour')
  }
  offer(id){
    const {progress:p}=this.app
    if(id==='tour')return {id,title:p.tour.running?'Tour, leg '+(p.tour.leg+1)+' of 6':names.tour,line:p.tour.running?p.tour.line:'Six roads, one champion'}
    if(id==='daily')return {id,title:names.daily,line:p.daily.title+': '+p.daily.line}
    const course=id==='slalom'?slalomCourse():driftCourse()
    return {id,course,title:names[id],line:sprintTitle(course)}
  }
  next(){return this.propose()}
  after(run,r){
    // Close behind: once more is the better idea, and says why.
    if(run.kind==='race'&&run.place>1&&run.place<=4&&r.target&&this.again!==run.course&&this.app.progress.data.runs>2){
      this.again=run.course
      return {id:'race',course:run.course,title:'Revenge',line:r.target.by}
    }
    // Far behind: the same road again, and the field has learned from it.
    if(run.kind==='race'&&run.place>4&&this.again!==run.course){
      this.again=run.course
      return {id:'race',course:run.course,title:'Once more',line:this.eased?'The field takes it easier now':r.target?.by??''}
    }
    this.again=-1
    return this.propose(run.course,run.kind)
  }
  // The page "Events".
  events(){
    if(!real)return []
    const {progress:p}=this.app,list=[],add=(id,icon,line,o={})=>{const open=this.open(id);list.push({id,icon,title:names[id],line,locked:!open,why:open?'':toGo(opens[id],xpFor(opens[id])-p.xp),...o})}
    add('tour','crown',p.tour.running?p.tour.title+': '+p.tour.line:'Six roads, one race on each, points for everybody',{badge:p.tour.running?'Running':p.tour.won?'Champion':undefined})
    add('daily','calendar',p.daily.title+': '+p.daily.line,{badge:p.daily.done?'Done':undefined})
    for(const [id,icon,course] of [['drift','drift',driftCourse()],['slalom','slalom',slalomCourse()],['elimination','flag',0]]){
      const e=p.event(id+':'+routeName+':'+course)
      add(id,icon,sprintTitle(course),{course,medal:e.medal,best:e.points?e.points.toLocaleString('en-US'):undefined})
    }
    return list
  }

  // Free drive, a few times a second: viewpoints are there to be found.
  wander(s){
    if(!real||s.racing||s.competing||s.pair||!s.started||s.autopilot&&this.app.sigla?.on)return
    if(s.time-this.look<.3&&s.time>=this.look)return
    this.look=s.time
    const i=lookouts.findIndex(p=>p.d-s.d<130&&p.d-s.d>-20)
    if(i===this.near)return
    this.near=i
    if(i<0)return
    const p=this.app.progress,found=p.data.spots[routeName]??=[],spot=lookouts[i]
    if(found.includes(spot.name))return
    found.push(spot.name)
    const pad=this.app.input?.controller,thumbs=!pad&&globalThis.matchMedia?.('(pointer:coarse)').matches
    s.event('news',{text:spot.name,note:'Viewpoint '+found.length+' of '+lookouts.length+(thumbs?'':pad?', View button for a photo':', P for a photo'),tone:'good'})
    p.earn(40,spot.name)
  }
  // A picture taken at one of them.
  photo(s){
    const spot=lookouts.find(p=>abs(p.d-s.d)<170),d=this.app.progress.data
    if(!real||!spot)return
    const key='photo:'+spot.name,list=d.spots[routeName]??=[]
    if(list.includes(key))return
    list.push(key)
    this.app.progress.earn(120,spot.name)
    this.app.hud.toast(spot.name+'   +120',2.5)
  }
}
