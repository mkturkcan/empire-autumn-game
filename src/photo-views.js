import {clamp,real,PAVE} from './route.js'
import {misure} from './allestimento.js'

// Coordinates in the sprung cabin's frame. Measures are metres. The three
// steering columns and instrument cowls don't share a height or inclination.
const wheel=[
  [-.339,1.076,.177,.331,.017,36.8],
  [-.339,1.053,.195,.352,.018,36],
  [-.342,1.051,.15,.332,.018,34]
]
const exterior=[
  {azimuth:0,pitch:.286,height:.81,radius:5.7,fov:38},
  {azimuth:-.687,pitch:.209,height:.61,radius:6.14,fov:31},
  {azimuth:2.566,pitch:.175,height:.618,radius:6.293,fov:29}
]
export const interiorFirst=exterior.length
export const photoLabels=['Chase','Three-quarter','Nose','Driver','Passenger','Steering wheel','Centre console']
export const photoCount=photoLabels.length

// Those three were set for a car of 4.5 by 1.3 m. Every other one is looked at from so far that it takes the same share of the picture (from 5.7 m the school bus
// was a yellow wall). The lens has to stay on the road (orbit.js): it takes the side where there is room, and a long one is seen more from behind or from ahead.
const {asin,cos,sin,tan,hypot,max,min,abs,sign,PI}=Math
// How far the farthest corner of a car lies from the middle of the picture (1: at its edge), for a lens at this angle beside the axis of the car.
const spread=(v,[n,t,,,w,h],R,off,ahead)=>{
  const p=v.pitch,high=v.height*h/misure[0][5],lens=[R*cos(p)*sin(off),.61+R*sin(p)-high,R*cos(p)*cos(off)],far=hypot(...lens),f=lens.map(q=>-q/far),r=[cos(off),0,-sin(off)],u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]],T=tan(v.fov*PI/360)
  let most=0
  for(const z of ahead?[-n,-t]:[t,n])for(const x of [-w,w])for(const y of [0,h]){const q=[x-lens[0],y-high-lens[1],z-lens[2]],d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],deep=d(q,f);most=max(most,deep<.5?99:max(abs(d(q,r))/1.55,abs(d(q,u)))/deep/T)}
  return most
}
function framed(v,model,l){
  const ahead=cos(v.azimuth)<0,side=sin(v.azimuth),room=(real?PAVE-.75:4.023)+abs(l),off=R=>min(asin(abs(side)),asin(min(1,room/(R*cos(v.pitch))))),size=misure[model]??misure[0]
  const want=spread(v,misure[0],v.radius,asin(abs(side)),ahead)
  let R=v.radius,top=34
  if(spread(v,size,R,off(R),ahead)>want)for(let i=0;i<22;i++){const m=(R+top)/2;if(spread(v,size,m,off(m),ahead)>want)R=m;else top=m}
  const a=abs(side)<1e-6?0:off(R)*(l<0?-1:1)
  return {...v,radius:R,height:v.height*size[5]/misure[0][5],azimuth:ahead?PI-a:a,least:3.8*R/v.radius}
}
// Keep optical settings between positions but rebuild the pose so the
// interior near plane, drag limits and eye never leak onto an outside shot.
export function photoView(index,model,from,l=0){
  const optics={aperture:from?.aperture||0,focus:from?.focus||0}
  if(index<interiorFirst)return {...framed(exterior[index],model,l),...optics,focus:optics.focus>1?0:optics.focus}
  const seat=index-interiorFirst
  const [x,y,z,pitch,azimuth,fov]=seat===0?[-.336,1.105,.219,.146,.094,57.4]:
    seat===1?[.292,1.099,.267,.394,-.602,61]:
    seat===3?[-.274,1.012,.284,.584,.469,43.5]:wheel[model]||wheel[0]
  if(seat===3&&optics.focus===0)optics.focus=3
  return {...optics,seat:seat+1,x,y,z,pitch,azimuth,fov}
}

// The camera comes closer or goes away (the stick of a controller, menu.js), but never into the car: as near as its length allows ahead and behind, and its
// width beside it.
export function dolly(orbit,model,f=1){
  const [n,t,,,w]=misure[model]??misure[0],near=1/hypot(cos(orbit.azimuth)/(max(-n,t)+.75),sin(orbit.azimuth)/(w+1.35)),was=orbit.radius
  orbit.radius=clamp(was*f,near,max(18,was));orbit.least=clamp((orbit.least??3.8)*orbit.radius/was,near,40)
}

// The lens may pan across the windscreen, side mirrors and both doors.
// Stay inside the modelled headliner and above the footwell.
export function limitView(orbit){
  if(!orbit.seat)return
  if(orbit.seat===4){
    orbit.azimuth=clamp(orbit.azimuth,.143,1.044)
    orbit.pitch=clamp(orbit.pitch,.182,.797)
    return
  }
  const side=orbit.seat===2
  orbit.azimuth=clamp(orbit.azimuth,side?-1.137:-.855,side?.863:1.168)
  orbit.pitch=clamp(orbit.pitch,-.079,.535)
}

export function seatCamera(cam,root,orbit){
  cam.near=.038
  cam.fov=clamp(orbit.fov*Math.min(1.43,Math.max(1,1.327/cam.aspect)),18,77)
  cam.position.set(orbit.x,orbit.y,orbit.z).applyQuaternion(root.quaternion).add(root.position)
  cam.rotation.set(-orbit.pitch,-orbit.azimuth,0,'YXZ')
  cam.quaternion.premultiply(root.quaternion)
  // (beside the panel of the garage: the picture moved into the part of the screen that is free)
  const aside=orbit.aside?.();if(aside)cam.setViewOffset(cam.aspect,1,-aside[0]*cam.aspect,-aside[1],cam.aspect,1)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
