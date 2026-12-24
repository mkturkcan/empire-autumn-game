import {Vector3} from 'three'
import {limitView} from './photo-views.js'
import {roadPoint,ranges,tunnels,smooth,clamp,real,PAVE} from './route.js'
const aim=new Vector3(),at=new Vector3()
const {abs,atan,cos,max,min,sin,sqrt,tan,PI}=Math

// Place orbit cameras in road coordinates. Following the horizontal curve
// keeps the lens clear of guardrails around bends and below the tunnel roof.
export function orbitCamera(cam,s,carPosition,orbit){
  if(orbit.lens){orbit.lens(cam,s,carPosition);return} // the garage places its own camera (officina-pagina.js)
  const {d,l}=orbit.subject||s,aspect=cam.aspect
  if(orbit.post){
    // The replay (moviola.js): a camera on a post beside the road that turns
    // with the car, wide as it comes by, long while it is far away.
    roadPoint(orbit.post.d,orbit.post.l,orbit.post.y,cam.position)
    // (a photo finish looks at the line itself: the cars come into the picture and stand)
    if(orbit.aim){roadPoint(orbit.aim.d,orbit.aim.l,orbit.aim.y,aim);cam.lookAt(aim);cam.fov=clamp(2*atan(tan(orbit.wide/2)/aspect)*180/PI,15,62);return}
    aim.copy(carPosition);aim.y+=.55
    cam.lookAt(aim)
    const far=max(2,cam.position.distanceTo(aim))
    cam.fov=clamp(2*atan((1.75+far*.035)/far*clamp(1.42/aspect,1,2.2))*180/PI,20,66)
    if(orbit.shift)cam.setViewOffset(aspect,1,-orbit.shift*aspect*smooth(.65,1.24,aspect),0,aspect,1)
    return
  }
  // taglio.js looks at a rival on the grid with the same lens.
  if(orbit.subject){roadPoint(orbit.subject.d,orbit.subject.l,0,aim);carPosition=at.copy(aim)}
  const a=orbit.azimuth*(orbit.garage&&l<0?-1:1)
  const cross=sin(a),reach=orbit.radius*cos(orbit.pitch)
  // Real roads are narrower and wooded: rails, rock and branches start at the
  // edge line, so the lens stays inside it.
  const available=max(.182,(real?PAVE-.75:orbit.finish?7.2:4.023)+l*Math.sign(cross))
  const length=min(reach,available/max(.001,abs(cross)))
  const lift=orbit.radius*sin(orbit.pitch)
  const above=sqrt(max(0,(orbit.least??3.8)**2-length*length)) // (least: photo-views.js, for a long car)
  const station=d-length*cos(a),offset=l-length*cross
  const roof=ranges(station,tunnels,14)?4.69:9.25
  let height=.61+max(lift,above)
  if(s.nearby)for(const t of s.nearby){
    const dx=t.l-offset,dz=t.d-station
    if(!t.active||abs(dz)>3.36||abs(dx)>3.36)continue
    // Rise smoothly when a passing vehicle would touch the near plane.
    const blend=1.-smooth(2.42,3.36,sqrt(dx*dx+dz*dz))
    height=max(height,2.284*blend)
  }
  roadPoint(station,offset,min(roof,height),cam.position)
  aim.copy(carPosition)
  aim.y+=orbit.height??.71
  cam.lookAt(aim)
  const scale=orbit.radius/max(cam.position.distanceTo(aim),2.71)
  const portrait=orbit.garage&&aspect<.93
  const vertical=portrait?clamp(1.19/aspect,1.56,3.3):orbit.free?clamp(1.6/aspect,1,2.9):orbit.shift?clamp(1.73/aspect,1,1.98):clamp(1.42/aspect,1,2.4)
  cam.fov=clamp(2*atan(tan(orbit.fov*PI/360)*scale*vertical)*180/PI,17,94)
  if(portrait)cam.setViewOffset(aspect,1,0,.303,aspect,1)
  else if(orbit.shift||orbit.pan)cam.setViewOffset(aspect,1,-((orbit.shift||0)*(orbit.free?1:smooth(.65,1.24,aspect))+(orbit.pan||0))*aspect,orbit.rise||0,aspect,1) // free: the car stands in one blade of a cut (taglio.js), on a phone too
}

// A mirror sees left and right swapped. The camera of a mirror image needs the
// shifted lens (title, menus, replay) shifted to the other side: with the same
// sign the wet road had no reflections in the left third of the title.
export const flipped=v=>v?.enabled?{...v,offsetX:v.fullWidth-v.width-v.offsetX}:null

// Gesture deltas are incremental. Dropping one touch from a pinch therefore
// returns directly to orbit without jumping back to the original pointer.
export class OrbitGesture {
  points=new Map()
  start(id,x,y){
    if(this.points.size>=2)return false
    this.points.set(id,{x,y})
    return true
  }
  move(orbit,id,x,y){
    const p=this.points.get(id)
    if(!p||!orbit)return false
    const dx=x-p.x,dy=y-p.y
    if(this.points.size===2){
      let q
      for(const [key,v] of this.points)if(key!==id)q=v
      const old=max(12,Math.hypot(p.x-q.x,p.y-q.y)),now=max(12,Math.hypot(x-q.x,y-q.y))
      orbit.fov=clamp(360/PI*atan(tan(orbit.fov*PI/360)*old/now),18,72)
    }
    orbit.azimuth+=dx*.006/this.points.size
    const pitch=orbit.pitch+dy*.005/this.points.size
    orbit.pitch=orbit.seat?pitch:clamp(pitch,.014,1.42)
    limitView(orbit)
    p.x=x;p.y=y
    return true
  }
  end(id){this.points.delete(id);return !this.points.size}
  clear(){this.points.clear()}
}
