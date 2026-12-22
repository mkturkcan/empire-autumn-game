import * as T from 'three'
import {lite} from './leggero.js'
// Spiragli (chinks): the holes between the leaves, seen from the sun.
//
// Under a real maple hundreds of small rounds of light lie on the road, most as wide
// as a hand: each is a hole between a few leaves, blurred by the disc of the sun. The
// crowns here are stacks of leaf sheets that close to a solid roof, so the shadow map
// needs to be told where the light comes through (sunGap() in vegetation.js). It used
// to ask a cloud noise, and that made pools of two metres with straight sides, because
// such a noise is built on a grid.
//
// This picture is a roof of leaves itself. Sprays of some fourteen leaves fall on a
// square one after the other, and every point remembers which one covered it first. So
// one picture holds every density: "covered by the first third" is a thin October
// crown with holes of all sizes, "by all of them" a dense one with pinholes. The edges
// are edges of leaves, and the square repeats without a seam.
const SIZE=lite?512:1024
export const SPAN=SIZE/90.6 // metres; a texel is 11 mm
const hash=n=>{n=Math.imul(n^n>>>15,2246822507);n=Math.imul(n^n>>>13,3266489909);return ((n^n>>>16)>>>0)/4294967296}
export function roof(size=SIZE,span=SPAN,sprays=Math.round(42.3*span*span),seed=7){
  const map=new Uint8Array(size*size).fill(255),k=size/span,W=size-1
  let n=seed*7919;const rnd=()=>hash(++n)
  // A leaf with five points, in 24 directions and three sizes: rows of texels to fill.
  const stamps=[]
  for(let s=0;s<3;s++)for(let a=0;a<24;a++){
    const R=(.05+.014*s)*k,turn=a/24*6.2832,list=[],c=Math.ceil(R*1.05)
    for(let y=-c;y<=c;y++)for(let x=-c;x<=c;x++){
      const t=Math.atan2(y,x)-turn,r=Math.hypot(x,y)
      // (short lobes toward the stalk)
      if(r<R*(.66+.34*Math.abs(Math.cos(t*2.5)))*(.82+.18*Math.cos(t)))list.push(x,y)
    }
    stamps.push(Int16Array.from(list))
  }
  const put=(x,y,v)=>{const i=(y&W)*size+(x&W);if(map[i]===255)map[i]=v}
  for(let i=0;i<sprays;i++){
    const v=Math.floor(i/sprays*254),x=rnd()*size,y=rnd()*size,a=rnd()*6.2832,dx=Math.cos(a),dy=Math.sin(a),long=(.26+.34*rnd())*k,many=10+Math.floor(rnd()*10),bend=(rnd()-.5)*.9
    // the twig ...
    for(let j=0;j<long;j++){const t=j/long,b=bend*t*t*long*.5;put(Math.round(x+dx*j-dy*b),Math.round(y+dy*j+dx*b),v)}
    // ... and its leaves, left and right in turn, the largest in the middle
    for(let j=0;j<many;j++){
      const t=(j+.6)/many,side=j&1?1:-1,b=bend*t*t*long*.5,off=side*(.015+.1*rnd())*k*(1.25-.6*t),px=x+dx*t*long-dy*(b+off),py=y+dy*t*long+dx*(b+off)
      const s=stamps[Math.min(2,Math.floor(rnd()*3))*24+(Math.floor((a+side*(1.1-.5*t)+(rnd()-.5)*.8)/6.2832*24)+48)%24],cx=Math.round(px),cy=Math.round(py)
      for(let q=0;q<s.length;q+=2)put(cx+s[q],cy+s[q+1],v)
    }
  }
  return map
}
let made=null
export function spiragli(){
  if(made)return made
  const t=new T.DataTexture(roof(),SIZE,SIZE,T.RedFormat,T.UnsignedByteType)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.unpackAlignment=1;t.needsUpdate=true
  t.name='Spiragli'
  return made={value:t}
}
