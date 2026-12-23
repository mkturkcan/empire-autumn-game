// Tempi (times) • what gold, silver and bronze ask for with the four-wheel driving model. Measured for every vehicle on every sprint in dry, rain and snow
// (tempi-dati.js). Only the targets come from here: the rivals, the winner's time in the menu and what a player's form is measured against keep the older
// par times (race.js, fisica.js), or everybody who has driven before would suddenly count as slow.
import {routeName} from './route.js'
import {tempi} from './tempi-dati.js'

// Changing weather, after rain and dry count as dry, like in weatherPace (classification.js).
const kind=name=>name==='Snow'?2:name==='Rain'||name==='Storm'?1:0
// Seconds of a good clean run: a sprint, or -1 for the whole road. 0 where nobody has measured.
export function clean(course,car,weather,road=routeName){
  const q=kind(weather),t=tempi,heavy=t.own[car]
  if(!t.good[road]||!t.car[car])return 0
  if(course>=0)return t.good[road][course]*(heavy?heavy[q][road][course]:t.car[car][q])||0
  return t.whole[road]*(heavy?t.wholeOwn[car][road]:t.wholeCar[car])*t.car[car][q]/t.car[car][0]
}
// [gold, silver, bronze], in seconds. A rolling start saves everybody the same seconds, the quick one and the slow one.
export function aims(course,car,weather,rolling=0,road=routeName){
  const s=clean(course,car,weather,road),t=tempi
  if(!s)return null
  const gold=!(course>=0)?t.wholeGold:t.own[car]?t.heavyGold:t.gold[road][course][kind(weather)]
  return [gold,t.silver,t.bronze].map(k=>Math.round((s*k-(rolling?t.roll[car]:0))*10)/10)
}
