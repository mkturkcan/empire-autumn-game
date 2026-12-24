// What the menus, HUD and results call each road and sprint. Real roads use
// the catalogue in road-cards.js (real places at both ends of every
// sprint); the fictional road keeps its own sprint names.
import {sprints,sections,routeName,real,LENGTH} from './route.js'
import {roadCards,cardFor} from './road-cards.js'
import {asset} from './asset.js'
import {skies,skyLabel,roads as places} from './meridiana.js'
import {stacco} from './stacco.js'

export const card=real?cardFor(routeName):null
// A catalogue entry describes this road only if its sprints still match the
// survey (tools/road-cards.mjs must be re-run when real-route.mjs recuts them).
const fresh=!!card&&card.sprints.length===sprints.length&&card.sprints.every((c,i)=>Math.abs(c.start-sprints[i].start)<2&&Math.abs(c.finish-sprints[i].finish)<2)
export const otherRoads=roadCards.filter(c=>c.id!==routeName)
export const allRoads=roadCards
export function sprintInfo(i){
  const c=sprints[i]
  if(!c)return null
  const e=fresh?card.sprints[i]:null
  return {index:i,from:e?.from??null,to:e?.to??null,climb:e?.climb??null,descent:e?.descent??null,
    length:c.finish-c.start,title:e?e.from+' → '+e.to:c.name,
    region:sections[c.region]?.name??''}
}
export const sprintTitle=i=>sprintInfo(i)?.title??''
export const roadTitle=real?(card?.title??real.title):'Empire Autumn grand tour'
export const roadEnds=card?{from:card.from,to:card.to}:{from:'Lake George',to:'Split Rock Light'}
export const startPlace=roadEnds.from
// Both unit systems at once: "1.8 mi  2.9 km" (imperial first when chosen).
export function bothUnits(m,imperial=true){
  const mi=(m/1609.344).toFixed(1)+' mi',km=(m/1000).toFixed(1)+' km'
  return imperial?mi+stacco+km:km+stacco+mi
}
export const heightLabel=(m,imperial)=>imperial?Math.round(m*3.28084).toLocaleString('en-US')+' ft':Math.round(m)+' m'
// Inline SVG of a road outline (north up) with optional sprint ticks.
export function outlineSVG(c,size=72,marks=true){
  if(!c)return ''
  const pts=c.outline.map(([x,y])=>(4+x*(size-8)).toFixed(1)+','+(4+y*(size-8)).toFixed(1)).join(' ')
  const at=d=>{const f=d/c.length*(c.outline.length-1),i=Math.min(c.outline.length-2,Math.floor(f)),t=f-i,a=c.outline[i],b=c.outline[i+1]
    return [4+(a[0]+(b[0]-a[0])*t)*(size-8),4+(a[1]+(b[1]-a[1])*t)*(size-8)]}
  const dots=marks?c.sprints.map((s,i)=>{const [x,y]=at(s.start);return '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(i?1.7:2.4)+'"/>'}).join('')+(()=>{const [x,y]=at(c.length);return '<rect x="'+(x-2.4).toFixed(1)+'" y="'+(y-2.4).toFixed(1)+'" width="4.8" height="4.8"/>'})():''
  return '<svg class="outline" viewBox="0 0 '+size+' '+size+'" aria-hidden="true"><polyline points="'+pts+'"/>'+dots+'</svg>'
}
// The three skies of a road by name and by the watch ("Evening sun 4:48 PM"):
// meridiana.js knows where the October sun stands over it. The fictional road
// keeps the plain names.
const plainSkies=['Journey','Afternoon','Sunset']
export const skyName=(id,i)=>skyLabel(id,skies[i])||plainSkies[i]
export const skyNames=skies.map((_,i)=>skyName(real?routeName:'',i))
// The sky and weather each road looks best in ([sky, weather] as in the
// settings), offered first until the player picks something else there. The
// hour is the best whole-road score of tools/sun-study.mjs; a wet road where
// it doubles bright leaves or sun shafts, a dry one where the view counts.
export const bestLooks={ny23a:[1,1],whiteface:[1,1],ny86:[1,3],ny9n:[0,1],ny73:[1,3],ny218:[0,3]}
export const bestLook=real?bestLooks[routeName]??[1,3]:null
// Where the opening drive starts: in that light the next half kilometre has
// the sun on hardwoods beside and ahead of the car (chosen from pictures).
export const openings={ny23a:4860,whiteface:225,ny86:6880,ny9n:7800,ny73:3990,ny218:3280}
// Where in New York each road lies: region and county, and the middle of the
// road as [latitude, longitude].
export const whereabouts={ny23a:'Catskill Mountains, Greene County',whiteface:'Adirondacks, Essex County',ny86:'Adirondacks, Essex County',ny9n:'Lake George, Warren County',ny73:'High Peaks, Essex County',ny218:'Hudson Highlands, Orange County'}
export const position=id=>[places[id].lat,places[id].lon]
export const thumbURL=id=>asset('./real/'+id+'.card.jpg')
export const plateURL=id=>asset('./real/'+id+'.plate.jpg')
export const wholeLength=LENGTH
// Survey abbreviations spelled out for the screen ("Fish Pt." -> "Fish Point"),
// and one kind of apostrophe.
export const clean=n=>typeof n==='string'?n.replace(/\bPt\.(?=\s|$)/g,'Point').replace(/\bMt\.(?=\s)/g,'Mount').replace(/'/g,'’'):n
export const sectionName=i=>clean(sections[i]?.name)
