import {lineup,colours} from './motor.js'
import {raceGrid} from './race.js'
import {mio} from './officina.js'
import {timeStr} from './route.js'
import {lengthLabel} from './hud.js'

// Keep finished times separate from the live distance to the leader.
// The field freezes the instant you cross. No invented times for cars behind:
// on a real road the seconds that car was behind you at that moment (race.js).
export function raceTable(s,p){
  const grid=!s.competing
  const rows=grid?[...raceGrid,{name:'You',player:true,carId:s.carId}]:s.race.order
  const first=rows[0]
  const gap=r=>{
    if(grid)return ''
    if(r===first)return r.finishTime==null?'Leader':timeStr(r.finishTime)
    if(r.out)return 'Out' // (elimination, race.js: his finish time is only a rank)
    if(r.finishTime!=null)return '+'+(r.finishTime-first.finishTime).toFixed(3)+' s'
    const d=first.d-r.d
    if(d<.05)return 'Level'
    if(r.interval!=null&&s.race.player.finishTime!=null)return '+'+(s.race.player.finishTime-first.finishTime+r.interval).toFixed(1)+' s'
    return lengthLabel(d,p.imperial)+(first.finishTime==null?'':' left')
  }
  return '<table class="lapChart places"><thead><tr><th>Pos</th><th>Driver</th><th>Car</th>'+
    (grid?'':'<th>'+(first.finishTime==null?'Gap':'Result')+'</th>')+'</tr></thead><tbody>'+
    rows.map((r,i)=>{
      const tint=r.player?p.paints[s.carId]:r.tint
      return '<tr'+(r.player?' class="playerRow"':'')+'><td>'+(i+1)+'</td><th scope="row">'+r.name+'</th>'+
        '<td><i style="--paint:'+((r.player?mio.paint:r.paint)??colours[tint][1])+'"></i>'+lineup[r.carId].name+'</td>'+
        (grid?'':'<td>'+gap(r)+'</td>')+'</tr>'
    }).join('')+'</tbody></table>'
}
export function raceResult(s){
  const r=s.race
  const pos=['Victory','2nd place','3rd place','4th place','5th place','6th place'][r.place-1]
  return '<span class="raceResult">'+pos+'</span> &nbsp; '+timeStr(s.timing)
}

// Medal targets from the route's par time (route.js), scaled by the car's
// measured pace class (lineup pace) or else its power-to-weight against the Corsa that set it and by the weather (snow
// roughly 22% slower, rain 3%). Gold asks for a near-clean committed run.
export const medalNames=['','Bronze','Silver','Gold']
export const weatherPace=name=>name==='Snow'?1.22:name==='Rain'||name==='Storm'?1.03:1
export function medalTargets(paceSeconds,carId,weather=1){
  const car=lineup[carId]||lineup[0],ref=lineup[0]
  const ratio=(ref.power/ref.weight)/Math.max(.05,car.power/car.weight)
  const f=car.pace??Math.min(1.1,Math.max(.94,ratio**.12))
  return [1.03,1.1,1.2].map(k=>Math.round(paceSeconds*k*f*weather*10)/10)
}
// 3 gold, 2 silver, 1 bronze, 0 none.
export function medalFor(time,targets){
  if(!(time>0)||!targets)return 0
  return time<=targets[0]?3:time<=targets[1]?2:time<=targets[2]?1:0
}
export function medalBadge(m,label=false){
  return m?'<i class="medal m'+m+'" title="'+medalNames[m]+'"></i>'+(label?medalNames[m]:''):''
}
