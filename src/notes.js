// Pace notes from the road's own curvature (real roads: the surveyed OSM
// centreline). Rally grades by tightest radius: 1 is the slowest corner,
// 6 nearly flat; hairpins turn through more than 140°. Built once per road.
import {curve,LENGTH,clamp} from './route.js'
import {presa} from './gomme.js'

const {abs,max,min,PI}=Math
// Upper radius (m) of each grade: hairpin/1, 2, 3, 4, 5, 6.
export const gradeRadius=[28,45,70,105,160,240]
export function gradeOf(radius){
  for(let i=0;i<gradeRadius.length;i++)if(radius<=gradeRadius[i])return i+1
  return 0
}
// Corners: runs of 4 m samples whose curvature exceeds 1/240 m, merged
// across short gaps of the same hand. sign +1 is a right-hander.
export function corners(length=LENGTH,step=4){
  const list=[]
  let run=null
  for(let d=0;d<=length;d+=step){
    // Average over 12 m so survey kinks don't read as corners.
    const k=(curve(d-6)+curve(d)+curve(d+6))/3
    const hand=k>0?1:-1
    if(abs(k)>1/gradeRadius[5]){
      if(run&&run.sign===hand&&d-run.end<=24){run.end=d;run.k=max(run.k,abs(k));run.turn+=abs(k)*step}
      else{if(run)list.push(run);run={start:d,end:d,sign:hand,k:abs(k),turn:abs(k)*step}}
    }else if(run&&d-run.end>24){list.push(run);run=null}
  }
  if(run)list.push(run)
  return list.filter(c=>c.turn>.26).map(c=>{
    const radius=1/c.k,hairpin=c.turn>140*PI/180
    return {start:c.start,end:c.end,sign:c.sign,radius:Math.round(radius),grade:hairpin?1:max(1,gradeOf(radius)||6),
      hairpin,long:c.end-c.start>110,turn:Math.round(c.turn*180/PI)}
  })
}
let cache=null
export function nextCorner(d,reach=320){
  cache??=corners()
  let lo=0,hi=cache.length
  while(lo<hi){const m=(lo+hi)>>1;if(cache[m].end<d)lo=m+1;else hi=m}
  const c=cache[lo]
  if(!c||c.start-d>reach)return null
  return {...c,distance:max(0,c.start-d),then:cache[lo+1]&&cache[lo+1].start-c.end<40?cache[lo+1]:null}
}
// "Right 3 long", "Left hairpin", "into Right 4".
export function callText(c){
  if(!c)return ''
  const hand=c.sign>0?'Right':'Left'
  const what=c.hairpin?hand+' hairpin':hand+' '+c.grade
  return what+(c.long&&!c.hairpin?' long':'')
}
export const urgency=c=>c?clamp(1-c.distance/220,0,1):0
// Too fast for the corner that is called, the brakes are needed from here on:
// the display turns the arrow red. Grip and brakes for the weather, with the
// margin of a careful driver; once red it stays red until the speed fits.
export function tooFast(s,c,was=false){
  const v=s.vel
  // (in the second half of a bend it is time for the throttle again)
  if(!c||v<9||s.d>c.start+.4*(c.end-c.start))return false
  const snow=(s.snow||0)>.4,wet=s.wetness||0
  const real=s.fisica?presa(s):0 // (four real tyres: what this car holds in this weather, gomme.js)
  const grip=real?.72*real:snow?4.7:8.6-1.2*wet,brakes=real?.48*real:snow?3:5.8-.8*wet
  return v*v>c.radius*grip*(was?1:c.distance>0?1.14:1.3)+2*brakes*max(0,c.distance-5-v*.4)
}
