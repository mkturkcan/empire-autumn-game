// Cronaca: what a race leaves behind to tell. While it runs, the places of the player are written down as he wins and loses them, how far he led, who sat
// close behind him and for how long, where he wrecked. From that come the call at the final mile, the photo finish and the one line on the results page
// that says how it went. It only reads what race.js counts and changes nothing. Everything it says has happened: no line without its numbers.
import {surname} from './brio.js'
import {lookouts} from './lookouts.js'

const {abs,max,min}=Math
const HOLD=.6      // s a place has to be held until it counts, side by side it flickers
const CLOSE=.6     // s: whoever is nearer than this behind him is a threat
const PHOTO=.3     // s between two cars at the line that are a photo finish
// The last call before the line: a mile on a long race, a quarter of one on a sprint. In the units of the display.
const CALLS=[[1609.344,'Final mile'],[402.336,'Final quarter mile']],METRIC=[[1000,'Final kilometer'],[400,'Final 400 m']]
const call=(s,imperial)=>(imperial?CALLS:METRIC).find(([m])=>s.finishLine-s.start>2.2*m)
// Distances as one says them.
const far=(m,imperial)=>{const f=max(3,m)*3.28084;return imperial?f<1300?(f<150?Math.round(f/10)*10:Math.round(f/50)*50).toLocaleString('en-US')+' ft':(m/1609.344).toFixed(1)+' miles':m<1000?Math.round(max(5,m)/(m<100?5:10))*(m<100?5:10)+' m':(m/1000).toFixed(1)+' km'}

export const place=n=>n+(['','st','nd','rd'][n]??'th')
export const seconds=x=>x.toFixed(x<.01?3:x<1?2:1)+' s'

const begin=(s,r)=>({grid:r.player.grid,place:r.place,seen:r.place,at:0,where:s.d,d:s.d,next:0,led:0,low:r.place,turns:[],wrecks:[],press:new Map(),called:false})
// After every tick of a race (main.js); ten times a second it looks. Returns 'last' once, when the last call is due.
export function annota(s,imperial=true){
  const r=s.race
  if(!r||!s.started||s.pair)return null
  const c=r.cronaca??=begin(s,r),end=r.player.finishTime!=null
  if(!end&&r.elapsed<c.next)return null
  const dt=min(.2,r.elapsed-c.next+.1),d=min(s.d,s.finishLine)
  c.next=r.elapsed+.1
  if(r.place===1)c.led+=max(0,d-c.d)
  c.d=d
  if(r.place!==c.seen){c.seen=r.place;c.at=r.elapsed;c.where=d}
  if(r.place!==c.place&&(end||r.elapsed-c.at>HOLD)){
    const up=r.place<c.place,o=r.order[up?r.place:r.place-2]
    c.turns.push({from:c.place,to:r.place,d:c.where,t:c.at,name:surname(o?.name)})
    c.place=r.place;c.low=max(c.low,c.place)
  }
  if(s.wrecked&&!c.down)c.wrecks.push({d,t:r.elapsed,place:c.place})
  c.down=!!s.wrecked
  const behind=r.order[r.place]
  if(behind&&!behind.out&&r.secondsBehind!=null&&r.secondsBehind<CLOSE&&!s.wrecked){const n=surname(behind.name);c.press.set(n,(c.press.get(n)||0)+dt)}
  // The final mile, on a race that is long enough to have one.
  const left=s.finishLine-d,mark=call(s,imperial)?.[0]
  if(!end&&!c.called&&left<=mark){c.called=true;if(left>mark-60)return 'last'}
  return null
}
// The call itself, in the words of the timing gates (hud.js).
export function ultimo(s,imperial=true){
  const r=s.race,first=r.place===1,o=r.order[first?1:r.place-2],gap=first?r.secondsBehind:r.secondsAhead
  return {label:call(s,imperial)?.[1]??'',big:first?'Leading':place(r.place),note:o&&gap!=null&&gap<60?(gap<.05?'level with ':gap.toFixed(1)+' s '+(first?'ahead of ':'behind '))+surname(o.name):'',tone:first?'good':''}
}

// Seconds between the player and the car next to him at the line, + behind it. Whoever comes after him gets the time that he needs for the rest of his way.
export const beside=(s,o)=>!o||o.out?null:o.finishTime!=null?s.race.player.finishTime-o.finishTime:-(s.finishLine-o.d)/max(6,o.car.vel)
// The photo finish: the nearer of the two neighbours, if he is near enough. {won: the player was first at the line, name, margin, row}
export function foto(s){
  const r=s.race
  if(!r||s.pair||r.player.finishTime==null||s.wrecked)return null
  let best=null
  for(const o of [r.order[r.place-2],r.order[r.place]]){
    const x=beside(s,o)
    if(x!=null&&abs(x)<=PHOTO&&(!best||abs(x)<best.margin))best={won:x<0,margin:abs(x),name:o.name,row:o,place:r.place}
  }
  return best
}

// The same as a line: his place over the way from the lights to the flag, first at the top; a small cross where he wrecked. One line, its beginning named (the
// end stands beside it in large letters). For the page of results; drawn in per cent, so that it fits any box.
export function linea(s){
  const r=s.race,c=r?.cronaca,n=r?.order.length
  if(!c||n<3||r.player.finishTime==null)return ''
  const x=d=>+(100*min(1,max(0,(d-s.start)/(s.finishLine-s.start)))).toFixed(2),y=p=>+(100*(p-1)/(n-1)).toFixed(2)
  let path='M0 '+y(c.grid),px=0
  for(const t of c.turns){const a=max(px,x(t.d)-1.4),b=min(100,max(a+.5,x(t.d)+1.4));path+='L'+a.toFixed(2)+' '+y(t.from)+'L'+b.toFixed(2)+' '+y(t.to);px=b}
  path+='L100 '+y(r.place)
  return '<div class="placeLine" role="img" aria-label="From '+place(c.grid)+' to '+place(r.place)+'"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="top" d="M0 0H100"/><path class="way" d="'+path+'"/></svg>'+
    '<small style="top:'+y(c.grid)+'%">'+place(c.grid)+'</small>'+c.wrecks.map(w=>'<b style="left:'+x(w.d)+'%;top:'+y(w.place)+'%">×</b>').join('')+'<i style="top:'+y(r.place)+'%"></i></div>'
}

// How it went, in one line.
export function racconto(s,imperial=true){
  const r=s.race,c=r?.cronaca
  if(!c||r.player.finishTime==null)return ''
  const long=s.finishLine-s.start,way=m=>far(m,imperial),left=t=>s.finishLine-t.d
  const ahead=r.order[r.place-2],behind=r.order[r.place],f=foto(s),up=c.turns.filter(t=>t.to<t.from),last=c.turns.at(-1)
  const at=t=>{const p=lookouts.find(p=>abs(p.d-t.d)<160);return p?' at '+p.name:''}
  const wreck=c.wrecks.at(-1),clear=behind&&!behind.out?-beside(s,behind):null
  const press=[...c.press].filter(([n,t])=>t>9&&!c.turns.some(x=>x.to>x.from&&x.name===n)).sort((a,b)=>b[1]-a[1])[0]
  if(r.place===1){
    const lead=up.findLast(t=>t.to===1),lost=c.turns.findLast(t=>t.from===1)
    const by=clear!=null&&clear<20?seconds(clear):''
    if(f)return lead&&left(lead)<700?'Passed '+lead.name+' '+way(left(lead))+' before the line and won by '+by:'Beat '+surname(f.name)+' to the line by '+by
    if(wreck&&c.low>1&&lead&&lead.t>wreck.t)return 'Wrecked'+at(wreck)+', fell back to '+place(c.turns.filter(t=>t.t>=wreck.t-1).reduce((n,t)=>max(n,t.to),wreck.place))+' and still won'+(by?' by '+by:'')
    if(lost&&lead)return 'Lost the lead to '+lost.name+at(lost)+' and took it back '+way(left(lead))+' before the line'
    if(lead&&left(lead)<long*.3)return 'Took the lead from '+lead.name+(at(lead)||' '+way(left(lead))+' before the line')+(by?' and won by '+by:'')
    if(!lead||left(lead)>long*.85)return 'Led from the start to the line'+(press?' with '+press[0]+' right behind for '+Math.round(press[1])+' s':by?', '+by+' ahead of '+surname(behind.name):'')
    return (c.grid>3?'From '+place(c.grid)+' on the grid to the front':'Took the lead from '+lead.name+at(lead))+', led the last '+way(left(lead))
  }
  const gap=ahead&&!ahead.out?beside(s,ahead):null,by=gap!=null&&gap<100?seconds(gap):'',who=surname(ahead?.name)
  const led=c.led>250?c.turns.findLast(t=>t.from===1):null
  if(f&&!f.won&&led)return 'Led for '+way(c.led)+', then lost to '+who+' by '+by
  if(f&&!f.won)return r.place===2?'Lost to '+who+' by '+by:'Lost '+place(r.place-1)+' place to '+who+' by '+by
  if(wreck&&r.place>wreck.place)return (wreck.place===1?'Wrecked in the lead':'Wrecked in '+place(wreck.place)+' place')+at(wreck)+', '+(by?by+' behind '+who+' at the line':'finished '+place(r.place))
  if(led)return 'Led for '+way(c.led)+' until '+led.name+' came past'+(at(led)||(left(led)<long*.4?' '+way(left(led))+' before the line':''))
  if(f)return 'Beat '+surname(f.name)+' to '+place(r.place)+' place by '+seconds(f.margin)
  if(last&&last.to>last.from&&left(last)<900)return 'Lost '+(last.from===1?'the lead':place(last.from)+' place')+' to '+last.name+' '+way(left(last))+' before the line'
  if(r.place<c.grid)return 'From '+place(c.grid)+' on the grid to '+place(r.place)+(by?', '+by+' behind '+who:'')
  if(press)return 'Kept '+press[0]+' behind for '+Math.round(press[1])+' s'+(by?', '+by+' off '+who:'')
  return by?by+' behind '+who+' at the line':''
}
