// Vedute • where the road looks out over the water. Behind the wall of the
// Storm King Highway the ground falls away at forty degrees, and what holds on
// to the bare rock is low oak. A forest tree of seventeen metres there hid the
// Hudson from all but 3 of 400 places on that road. Along the cliffs and at
// the overlooks of the survey the crowns therefore stay under the line of
// sight from the car over the wall: no tree is gone, they are as small as the
// rock lets them be, and one sees the river over them. (No GPU and no DOM: the
// scenery worker asks here, scatter.js.)
import {real,roadPoint} from './route.js'
// From and to (m of road), side of the water. The overlooks: 2797, 4531, 4620, 5003.
const OPEN={ny218:[[2690,2890,-1],[4310,4810,-1],[4860,5240,-1],[5370,5740,-1]]}[real?.id]||[]
// How high (y) the top of a tree at station d and offset l may stand.
export function tetto(d,l){
  let top=1e9
  for(const [a,b,side] of OPEN){
    if(l*side<4)continue
    const off=Math.max(0,a-d,d-b)
    if(off<40)top=Math.min(top,roadPoint(d,0,0).y+.2-.3*(Math.abs(l)-6)+.02*off*off)
  }
  return top
}
