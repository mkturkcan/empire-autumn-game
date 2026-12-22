// Conca • ground that belongs to two stretches of road. Round the hairpin of
// NY-23A the far columns of the stretch below reach across the hollow of
// Bastion Falls. Out there they stand fifteen metres apart, so the coarse
// ground bridges the hollow and buried its banks by up to four metres. In the
// places listed here the distant stretch gives way to the near one.
import {real,otherRoad} from './route.js'

const smooth=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)}
// centre, radius, and the stations whose ground rules there (the second one:
// the top of the falls, where columns two hundred metres from their own road
// stood as a bare mound on the uppermost ledges)
const PLACES=real?.id==='ny23a'?[{x:636,z:-5017,r:46,from:6000,to:6080},{x:687,z:-5016,r:19,from:6000,to:6080}]:[]
export const shared=PLACES.length>0
// How far the ground of station d, a metres beside its road, gives way at
// (x,z): 0 not at all, 1 altogether.
export function yields(x,z,d,a){
  let most=0
  for(const q of PLACES){
    if(d>=q.from&&d<=q.to||a<22)continue
    const e=Math.hypot(x-q.x,z-q.z);if(e>=q.r)continue
    const o=otherRoad(x,z,d,40,Math.min(a,96));if(o.dist>=a||o.d<q.from-6||o.d>q.to+6)continue
    most=Math.max(most,smooth(0,7,a-o.dist)*(1-smooth(q.r-7,q.r,e)))
  }
  return most
}
