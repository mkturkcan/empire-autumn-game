// Carriera (career): what a visitor has earned, on all six roads together.
// Every run that is driven pays credits; credits earned are experience too,
// and experience makes levels, which open things in the garage (officina.js
// decides which). Medals of all sprints, the tour, the challenge of the day,
// viewpoints found and hints understood are kept in the same place.
//
//   app.progress.level xp share credits      spend(n)  earn(n,label)  on(fn)
//   medal(road,course)  medals {gold,silver,bronze,of}   pay(run) -> result
import {roadCards} from './road-cards.js'

const {floor,max,min,round,sqrt}=Math
const saveKey='empire-autumn-career-1'
export const LEVELS=30
// Experience at which a level begins: the second after the first sprint, the
// third after the next, the fifth after about five, the last after six hours.
// One run never gives more than one level (pay): every one of them tells
// something new, also to somebody who wins at once.
export const xpFor=n=>n<=1?0:round((230*(n-1)+20*(n-1)**2.5)/50)*50
// Nobody knows him yet: the field of the very first race, an easy one (s.form).
export const newcomer=1.5
export const levelAt=xp=>{let n=1;while(n<LEVELS&&xp>=xpFor(n+1))n++;return n}
export const sprintCount=roadCards.reduce((n,c)=>n+c.sprints.length,0)
const placePay=[350,260,190,120,80,50],levelPay=[1,1.35,1.7]
export const tourPoints=[10,7,5,3,2,1]
const whole=(v,hi=1e9)=>Number.isFinite(v)?min(hi,max(0,round(v))):0
const fresh=()=>({v:1,xp:0,credits:0,runs:0,races:0,wins:0,medals:{},crowns:{},events:{},spots:{},hints:{},tour:null,tours:0,daily:null,form:null,last:null})
// Whatever is found in the browser's storage may be old, cut short or edited.
export function cleanCareer(d){
  const o=fresh()
  if(!d||typeof d!=='object'||d.v!==1)return o
  for(const k of ['xp','credits','runs','races','wins','tours'])o[k]=whole(d[k])
  for(const c of roadCards)for(const k of ['medals','crowns']){
    const row=d[k]?.[c.id]
    if(Array.isArray(row))o[k][c.id]=c.sprints.map((_,i)=>whole(row[i],3))
  }
  if(d.events&&typeof d.events==='object')for(const [k,v] of Object.entries(d.events).slice(0,200))if(k.length<40&&v)o.events[k]={points:whole(v.points),medal:whole(v.medal,3)}
  for(const c of roadCards)if(Array.isArray(d.spots?.[c.id]))o.spots[c.id]=d.spots[c.id].filter(n=>typeof n==='string'&&n.length<80).slice(0,60)
  if(d.hints&&typeof d.hints==='object')for(const [k,v] of Object.entries(d.hints).slice(0,40))if(k.length<20)o.hints[k]=whole(v,9)
  if(Number.isFinite(d.form))o.form=min(1.85,max(1.04,d.form))
  const t=d.tour
  if(t&&Array.isArray(t.points)&&t.points.length===6&&t.points.every(Number.isFinite))o.tour={leg:whole(t.leg,6),points:t.points.map(v=>whole(v,60)),level:whole(t.level,2)}
  if(d.daily&&typeof d.daily.day==='string')o.daily={day:d.daily.day.slice(0,10),done:!!d.daily.done,best:whole(d.daily.best),row:whole(d.daily.row)}
  if(typeof d.last==='string')o.last=d.last.slice(0,24)
  return o
}
export class Carriera{
  constructor(offline=false,store){
    this.offline=offline
    this.ears=new Set()
    try{this.store=store??globalThis.localStorage}catch{this.store=null}
    let d=null
    if(!offline)try{d=JSON.parse(this.store?.getItem(saveKey))}catch{}
    this.data=cleanCareer(d)
  }
  save(){if(!this.offline)try{this.store.setItem(saveKey,JSON.stringify(this.data))}catch{}}
  on(fn){this.ears.add(fn);return ()=>this.ears.delete(fn)}
  tell(e){for(const fn of this.ears)fn(e)}
  get xp(){return this.data.xp}
  get credits(){return this.data.credits}
  get level(){return levelAt(this.data.xp)}
  get share(){return this.shareAt(this.data.xp)}
  shareAt(xp){const n=levelAt(xp);return n>=LEVELS?1:(xp-xpFor(n))/(xpFor(n+1)-xpFor(n))}
  // Credits and experience from any source; quiet inside pay().
  earn(n,label='',most=Infinity){
    n=whole(n)
    if(!n)return 0
    const from=this.level
    this.data.xp=max(this.data.xp,min(this.data.xp+n,most));this.data.credits+=n
    this.save()
    this.tell({type:'credits',credits:this.data.credits,amount:n,label})
    if(this.level>from)this.tell({type:'level',from,to:this.level})
    return n
  }
  spend(n){
    n=whole(n)
    if(this.data.credits<n)return false
    this.data.credits-=n
    this.save()
    this.tell({type:'credits',credits:this.data.credits,amount:-n,label:''})
    return true
  }
  // Best medal of a sprint in a race or a time trial, and the highest level a
  // race there was won at (0 Club, 1 Pro, 2 Expert; -1 never).
  medal(road,course){return this.data.medals[road]?.[course]||0}
  crown(road,course){return (this.data.crowns[road]?.[course]||0)-1}
  get medals(){
    const n=[0,0,0,0]
    for(const c of roadCards)c.sprints.forEach((_,i)=>n[this.medal(c.id,i)]++)
    return {gold:n[3],silver:n[2],bronze:n[1],of:sprintCount}
  }
  award(road,course,medal){
    const c=roadCards.find(c=>c.id===road),before=this.medal(road,course)
    if(!c?.sprints[course]||medal<=before)return false
    ;(this.data.medals[road]??=c.sprints.map(()=>0))[course]=medal
    this.tell({type:'medal',road,course,medal})
    return true
  }
  won(road,course,level){
    const c=roadCards.find(c=>c.id===road)
    if(!c?.sprints[course])return
    const row=this.data.crowns[road]??=c.sprints.map(()=>0)
    row[course]=max(row[course]||0,level+1)
  }
  event(key){return this.data.events[key]??{points:0,medal:0}}
  // Pays for a run and says for what.
  //   run: {kind,road,course,place,total,level,medal,points,clean,fresh,metres,bonus:[[label,amount]..]}
  pay(run){
    const d=this.data,earned=[],add=(label,n)=>{n=round(n/5)*5;if(n>0)earned.push({label,amount:n})}
    const from=this.level,share0=this.share,long=max(.6,min(5,(run.metres||1700)/1700))
    const before=run.course>=0&&!run.event?this.medal(run.road,run.course):run.event?this.event(run.event).medal:0
    const race=run.place>0,pay=levelPay[run.level||0]
    if(run.finished!==false)add('Finish',130*long)
    if(race){
      const names=['Victory','2nd place','3rd place','4th place','5th place','6th place']
      add(names[run.place-1],placePay[run.place-1]*pay*sqrt(long))
      d.races++
      if(run.place===1)d.wins++
    }
    if(run.medal>before)add('First '+['','bronze','silver','gold'][run.medal],[0,100,180,300][run.medal]-[0,100,180,300][before]*.5)
    else if(run.medal)add(['','Bronze','Silver','Gold'][run.medal],[0,30,50,80][run.medal])
    if(run.points>20)add('Style',min(420,5.4*sqrt(run.points)))
    if(run.clean&&run.finished!==false)add('Not a scratch',60)
    if(run.fresh)add('Personal best',60)
    for(const [label,n] of run.bonus||[])add(label,n)
    const sum=earned.reduce((n,e)=>n+e.amount,0)
    d.runs++
    if(run.event){
      const e=d.events[run.event]??={points:0,medal:0}
      e.points=max(e.points,round(run.points||0));e.medal=max(e.medal,run.medal||0)
    }else if(run.course>=0)this.award(run.road,run.course,run.medal||0)
    if(race&&run.place===1&&run.course>=0)this.won(run.road,run.course,run.level||0)
    this.earn(sum,'run',from+2<=LEVELS?xpFor(from+2)-1:Infinity)
    this.save()
    return {earned,sum,medalBefore:before,level:{from,to:this.level,share0,share1:this.share}}
  }
  // How quick this player is, as a share of the par time: the Club field takes
  // its pace from it (race.js, easeFor). A win makes the next field quicker, a
  // bad day makes it wait; one race moves it most of the way.
  learn(share,place){
    if(!(share>.9&&share<3))return
    // true: the next field is easier than this one was
    const was=this.data.form??newcomer,now=min(1.85,this.data.form??share),want=min(1.85,max(1.04,share*(place===1?.985:place<=3?.995:1.02)))
    this.data.form=place<=3?min(now,now+(want-now)*.65):max(now,now+(want-now)*.75)
    this.save()
    return this.data.form>was+.008
  }
  hint(id){return this.data.hints[id]||0}
  learned(id){this.data.hints[id]=min(9,this.hint(id)+1);this.save()}
}
