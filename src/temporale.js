import * as T from 'three'
import {heading,real} from './route.js'
import {lite} from './leggero.js'
import {Fulmine} from './fulmine.js'

// Temporale (thunderstorm): lightning far off behind the cloud, the thunder that
// follows it, and the bright gap at the horizon under the deck. Driven by
// pioggia.js; the sky (nubi.js) reads the two uniforms, everything else gets the
// flash as light: bounce and mist grow for a moment, and with them the clouds,
// the wet road and every drop in the air.
//
//   u.stormGap  xy horizontal direction, z half width (radians), w strength
//   u.flash     xyz direction of the lit cloud, w strength 0..1
//
// Nobody shall be dazzled: one flash in 10 to 18 seconds, one soft swell of
// light and no flicker; a third of it, and slower, for people who asked their
// system for less motion.
const {sin,cos,min,max,exp,floor,atan2,hypot}=Math
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
const chance=n=>{const s=sin(n*127.1+311.7)*43758.5453;return s-floor(s)}
const every=14,sound=338 // seconds from cell to cell, metres of thunder in a second (8 degrees C)

// The flash that belongs to a moment: cell k of 14 s has one, 1 to 5 s after it begins.
export function strike(k){
  return {at:every*k+1+4*chance(k),aside:(chance(k+.37)-.5)*2,far:1700+4300*chance(k+.71)**1.3,power:.62+.38*chance(k+.13),height:.1+.16*chance(k+.55)}
}
// Light of a flash x seconds after it began.
export function swell(x,calm=false){
  if(x<=0||x>2.4)return 0
  return calm?.33*smooth(0,.45,x)*exp(-max(0,x-.45)*2.1):smooth(0,.11,x)*exp(-max(0,x-.11)*4.6)
}
// Pictures at rest have no time for a storm: ?flash=.8 holds one in the sky.
const held=typeof location!=='undefined'?Number(new URLSearchParams(location.search).get('flash'))||0:0

export class Temporale{
  constructor(u,scene=null){
    this.u=u
    this.bolt=scene&&real&&!lite?new Fulmine(scene):null
    u.stormGap??={value:new T.Vector4()}
    u.flash??={value:new T.Vector4()}
    this.quiet=typeof matchMedia!=='undefined'?matchMedia('(prefers-reduced-motion: reduce)'):null
    this.cell=-1;this.one=null;this.way=0
    // What the sound asks for: thunder that is due, and a number that grows with each.
    this.thunder={serial:0,power:0,far:0,pan:0};this.due=[]
  }
  // storm 0..1; gap: how far the sun has broken in; cam: where one looks.
  update(s,time,cam,storm,rain,snow){
    const u=this.u,g=u.stormGap.value,f=u.flash.value,sun=u.sun.value,deck=u.cloudShape?.value.w??0
    const l=hypot(sun.x,sun.z)||1
    g.set(sun.x/l,sun.z/l,1.1,real?(1-snow)*deck*(storm>0?1:.35*smooth(.4,.9,rain)):0)
    if(!real||storm<=0){f.w=0;this.cell=-1;this.due.length=0;this.bolt?.hide();return}
    const calm=!!this.quiet?.matches,k=floor(time/every)
    if(k!==this.cell){
      this.cell=k;this.one=strike(k)
      this.aim=false
    }
    const a=this.one
    if(!this.aim&&time>=a.at-.05){
      // Two of three stand somewhere ahead, where they are seen; none exactly over the road.
      this.aim=true
      const e=cam.matrixWorld.elements,look=atan2(-e[8],e[10]),wide=chance(k+.91)<.67?.62:2.6
      this.way=look+a.aside*wide+(a.aside<0?-.08:.08)
      if(time-a.at<.5&&s.vel!==undefined){
        const turn=this.way-look
        this.due.push({t:a.at+a.far/sound,power:a.power,far:a.far,pan:sin(turn)*.7})
      }
    }
    const h=held>0?.17:a.height,way=held>0?heading(s.d||0)+.32:this.way,c=cos(Math.asin(h))
    f.set(sin(way)*c,h,-cos(way)*c,held>0?held:storm*a.power*swell(time-a.at,calm))
    if(this.bolt){
      // Every flash nearer than 5.2 km shows its channel; the others only light their cloud.
      if(f.w>.001&&(held>0||this.aim&&a.far<5200)){
        const eye=cam.matrixWorld.elements,at={x:eye[12],y:eye[13],z:eye[14]}
        if(held>0)this.bolt.build('held '+Math.round(s.d||0),4,at,way,3000,h);else this.bolt.build(k,k,at,way,a.far,h)
        this.bolt.show(held>0?.1:time-a.at,f.w)
      }else this.bolt.hide()
    }
    if(f.w>.001){
      // Light from the cloud falls on the land as from an open sky, cold and even.
      const w=f.w*(calm?.7:1),b=u.bounce.value,m=u.mist.value,q=u.airAway?.value
      b.x+=.42*w;b.y+=.5*w;b.z+=.68*w
      m.x+=.2*w;m.y+=.25*w;m.z+=.36*w
      if(q){q.x+=.2*w;q.y+=.25*w;q.z+=.36*w}
    }
    while(this.due.length&&this.due[0].t<=time){
      const d=this.due.shift()
      if(time-d.t<1){const o=this.thunder;o.serial=o.serial%65535+1;o.power=d.power;o.far=d.far;o.pan=d.pan}
    }
  }
}
