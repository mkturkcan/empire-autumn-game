// Appostamento: where a camera of the replay may stand beside the road.
// From every candidate the line to the player's car is followed through the
// shot. Ground, rails, brush and rivals have to stay below it, nothing may rise close
// beside the lens, and the cars go by at arm's length or underneath. What the
// lens needs in height comes out of that; the lowest stand with the longest
// clear view wins. Boughs: over the asphalt they are kept above 3.4 m
// (franco.js), so a line that wanders far into the verge counts as blocked.
import {Vector3} from 'three'
import {PAVE,LENGTH,roadPoint,terrainHeight,heading,altitude,bank,curve,clamp,smooth} from './route.js'
import {verge} from './contact.js'

const {abs,sin,cos,max,min,sign}=Math
const LOW=.92,HIGH=2.6,CLEAR=.22           // m over the road; m of air under the line of sight
const ROOF=1.3                             // m, a rival's, with some air
const centre=new Vector3(),lens=new Vector3(),body=new Vector3(),other=new Vector3(),spot={d:0,l:0},car={},them={}

// Station and offset of a point of the world, searched from station d on.
function locate(x,z,d){
  for(let i=0;i<3;i++){
    roadPoint(d,0,0,centre)
    const a=heading(d),dx=x-centre.x,dz=z-centre.z,along=dx*sin(a)-dz*cos(a)
    spot.d=d;spot.l=dx*cos(a)+dz*sin(a)
    if(abs(along)<.2)break
    d+=along/max(.4,1-spot.l*curve(d))
  }
  return spot
}
// The top of whatever stands at (d,l), in metres of the world.
function top(d,l){
  const road=altitude(d)+bank(d)*l,out=abs(l)-PAVE
  if(out<.1)return road
  if(out>2.4)return Infinity
  const ground=terrainHeight(d,l)+.3*smooth(.3,1.5,out)
  return verge(d,sign(l))>.8?ground:max(ground,road+1.05) // a rail, a wall, rock
}

// Height over the lens' foot from which the player's car shows above rival q:
// f of the way there he covers the sight line with half his length or width.
function over(q){
  roadPoint(q.d,q.l,0,other)
  const x=body.x-lens.x,z=body.z-lens.z,far=Math.hypot(x,z),ox=other.x-lens.x,oz=other.z-lens.z,f=(ox*x+oz*z)/(far*far)
  if(f<.03||f>.96)return 0
  const a=heading(q.d),along=abs(sin(a)*x-cos(a)*z)/far,half=.95*along+2.15*Math.sqrt(max(0,1-along*along))
  return abs(ox*z-oz*x)/far>half?0:(other.y+ROOF-body.y*f)/(1-f)
}

// A car that has left the road (q, with a place of its own while it rolls): is
// the ground below the line to it from a lens over the asphalt at (d,l,y)?
export function sees(d,l,y,q){
  roadPoint(d,l,y,lens)
  if(q.volo)body.copy(q.volo.o)
  else{roadPoint(q.d,q.l,0,body);if(abs(q.l)>PAVE+.4)body.y=terrainHeight(q.d,q.l)}
  body.y+=.7
  const far=body.distanceTo(lens),parts=clamp(Math.round(far/1.3),3,14)
  if(far>42)return false
  for(let j=1;j<parts;j++){
    const f=j/parts,s=locate(lens.x+(body.x-lens.x)*f,lens.z+(body.z-lens.z)*f,d+(q.d-d)*f)
    if((abs(s.l)-PAVE>2.4?terrainHeight(s.d,s.l)+.2:top(s.d,s.l))>lens.y+(body.y-lens.y)*f)return false
  }
  return true
}

// The post of a photo finish: behind the line, at the edge of the asphalt, low, with a free view of the last metres. me and him: where the two cars are as the
// player crosses it. Of the places that see the line the one from which the two stand farthest apart. {post, aim, wide: angle over which both fit, rad}
export function arrivo(me,him){
  let best=null
  const first=max(me.d,him.d),aim={d:(me.d+him.d)/2,l:(me.l+him.l)/2,y:.62}
  for(const y of [1.05,1.55,2.2])for(const before of [8.5,10.5,13])for(const side of [1,-1]){
    const d=first+before,l=side*(PAVE-.45),turn=q=>Math.atan2(l-q.l,d-q.d),mid=turn(aim)
    if(d>LENGTH-4)continue
    let half=.12
    for(const q of [me,him])for(const u of [-2.4,2.4])for(const w of [-1,1])half=max(half,abs(Math.atan2(l-q.l-w,d-q.d-u)-mid))
    let seen=0
    for(const z of [0,-7,-15])for(const q of [me,him])if(sees(d,l,y,{d:q.d+z,l:q.l}))seen++
    const score=seen-.6*(y-1.05)+4*min(.3,abs(turn(me)-turn(him)))-.05*before
    if(!best||score>best.score)best={post:{d,l,y},aim,wide:clamp(2.3*half,.5,1.5),score}
  }
  return best
}

// at(t,i,out): pose of car i at second t of the film, car 0 is the player's.
// One candidate per step, so that the search can be spread over many frames.
// The result: {d,l,y,share}, share being the part of the shot with a clear view.
export function* stake({at,cars,from,to,t,before=0}){
  let best=null
  const p=at(t,0,car),here=p.d+before,bend=curve(clamp(here,20,LENGTH-20)),outside=abs(bend)>1/300?-sign(bend):p.l>0?-1:1
  for(const shift of [0,7,-7,14])for(const side of [outside,-outside])for(const inset of [-.34,.45,1.15]){
    const d=clamp(here+shift,20,LENGTH-20),l=side*(PAVE-inset)
    if(inset<0&&min(verge(d-3,side),verge(d,side),verge(d+3,side))<.84)continue
    const road=altitude(d)+bank(d)*l
    let low=LOW,room=9
    for(const w of [.5,1,1.5,2.1])for(const a of [-1.4,1.4])if(abs(l)+w>PAVE+.1){
      const g=top(d+a,l+side*w)
      low=max(low,(g===Infinity?altitude(d+a)+.6:g)-road+.1+.5*w)
    }
    for(let i=0;i<cars;i++)for(let u=max(from,t-2.4);u<=min(to,t+2.4);u+=.05){
      const q=at(u,i,car)
      if(q.on&&abs(q.d-d)<3.4)room=min(room,abs(q.l-l)-1.04)
    }
    if(room<.32)low=max(low,2.3) // they drive through underneath
    if(low<=HIGH){
      const needs=[],n=13
      for(let k=0;k<=n;k++){
        const u=from+.15+(to-from-.3)*k/n,q=at(u,0,car),weight=abs(u-t)<1.1?1:.5
        roadPoint(d,l,0,lens);roadPoint(q.d,q.l,.6,body)
        const far=body.distanceTo(lens),parts=clamp(Math.round(far/2.6),2,18)
        let need=far>75?Infinity:0
        for(let j=1;j<parts&&need<HIGH;j++){
          const f=j/parts,s=locate(lens.x+(body.x-lens.x)*f,lens.z+(body.z-lens.z)*f,d+(q.d-d)*f)
          need=max(need,(top(s.d,s.l)+CLEAR-body.y*f)/(1-f)-road)
        }
        for(let i=1;i<cars&&need<HIGH;i++){
          const r=at(u,i,them)
          if(r.on&&abs(r.d-q.d)<60)need=max(need,over(r)-road)
        }
        needs.push([need,weight])
      }
      const all=needs.reduce((a,b)=>a+b[1],0)
      for(let y=low;y<=HIGH;y+=.28){
        const share=needs.reduce((a,b)=>a+(b[0]<=y?b[1]:0),0)/all
        const score=share-.13*(y-LOW)-(side===outside?0:.03)-.004*abs(shift)
        if(!best||score>best.score)best={d,l,y,share,score}
      }
    }
    yield best
  }
  return best
}
