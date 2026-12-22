// Stima (estimate) • how much grass a patch of ground may carry at most, from
// the maps the processor holds anyway. The card knows it to the hand's breadth
// (habitat pass, prato.js), but asking it can hold up the page: a read-back waits
// until everything sent before has been worked off. So the processor sends what
// might grow, by a rule a little on the generous side, and every blade then looks
// at the map for itself. What this rule forgets stands too thin, never wrong.
import {real,realCover,otherRoad,ranges,towns,forests,blendAll,PAVE,RAIL} from './route.js'
import {kept} from './podere.js'

const {floor,min,max}=Math
// Classes of landCover(): wood, lawn, field, rock, water, wetland, paved, alpine.
// Share of a closed lawn, and height of the stand in m: the most prato.js gives.
const FITTO=[.64,1,.4,.62,.64,.46,1,.92],ALTO=[.75,.36,1.5,.75,1.5,1.5,.36,.52]
// The same out of reach of the light that falls in from the road, on the near map
// and on the far one (patches from 9 m on), which thins the woods once more.
const FUORI=[.42,1,.35,.46,.46,.3,.9,.92],LONTANO=[.25,1,.34,.42,.46,.28,.9,.92]
// The noise shifts the borders of the map by up to so much (cell(), prato.js).
const WARP=7
// Around houses all is mown, whatever the map says: four cells round each.
let casa=null,bosco=null
function abitato(){
  bosco=Uint8Array.from({length:Math.ceil(real.length/4)+2},(_,i)=>blendAll(4*i,forests,76)>.12)
  const c=realCover,W=c.w;casa=new Uint8Array(W*c.h)
  const ring=(i,j,n)=>{for(let b=max(0,j-n);b<=min(c.h-1,j+n);b++)casa.fill(1,b*W+max(0,i-n),b*W+min(W-1,i+n)+1)}
  for(const f of real.footprints||[]){
    let a=1e9,b=-1e9,u=1e9,v=-1e9;for(const q of f.p){a=min(a,q[0]);b=max(b,q[0]);u=min(u,q[1]);v=max(v,q[1])}
    for(let x=a;x<b+c.step;x+=c.step)for(let z=u;z<v+c.step;z+=c.step)ring(floor((min(x,b)-c.x0)/c.step),floor((min(z,v)-c.z0)/c.step),4)
  }
  if(kept)for(let k=0;k<kept.length;k++)if(kept[k])ring(k%W,floor(k/W),1)
}
// Do the crowns close round this cell?
const fitto=k=>{const v=realCover.v,W=realCover.w,a=s=>(v[k-s]>>4)+(v[k+s]>>4)+(v[k-s*W]>>4)+(v[k+s*W]>>4);return min(a(1),a(2))>41}
// Density and height together, each 0..255 (height in 1/160 m): dense + 256*tall.
export function stima(x,z,size){
  const r=size*.71,cx=x+size*.5,cz=z+size*.5
  // (Of pavement it knows the road alone: some mapped lanes are not drawn, and grass
  // grows there.)
  const near=otherRoad(cx,cz,-1e9,0,24),o=near.dist
  // Sod creeps up to the edge of the asphalt.
  if(o+r<PAVE-.05)return 0
  const c=realCover,F=o-r<32?FITTO:size<9?FUORI:LONTANO;let m=0,t=0
  if(!c){m=1;t=1.5}else{
    if(!casa)abitato()
    const wood=bosco[max(0,near.d>>2)]
    const i0=floor((x-WARP-c.x0)/c.step),i1=floor((x+size+WARP-c.x0)/c.step),j0=floor((z-WARP-c.z0)/c.step),j1=floor((z+size+WARP-c.z0)/c.step)
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      if(i<0||j<0||i>=c.w||j>=c.h){m=max(m,.64);t=max(t,.75);continue}
      // Lawn on the map under closed crowns, or among them, is the edge of a wood
      // (podere.js); so is the ground beside a road that runs through woods.
      const k=j*c.w+i,C=c.v[k]>>4,b=c.v[k]&15,q=b===1&&(C>14||wood&&(C>9||fitto(k)))||b===6&&fitto(k)?0:b
      m=max(m,casa[k]?1:F[q]);t=max(t,ALTO[q])
    }
    // The mown strip and what stands uncut behind the guide rail, tall grass up to
    // the edge of the woods; a village is mown to 30 m on both sides of its street.
    if(o-r<RAIL+5)m=max(m,.92)
    if(o-r<RAIL+16)t=max(t,.95)
    if(o-r<34&&ranges(near.d,towns,26))m=1
  }
  return min(255,Math.ceil(m*255))+256*min(255,Math.ceil(t*160))
}
// Remembers the patches of one ring: 32 x 32 of them, whichever were asked last.
export class Quadro{
  constructor(size){this.size=size;this.key=new Float64Array(1024).fill(NaN);this.val=new Uint16Array(1024)}
  at(i,j){
    const a=(i&31)*32+(j&31),k=i*65536+j
    if(this.key[a]!==k){this.key[a]=k;this.val[a]=stima(i*this.size,j*this.size,this.size)}
    return this.val[a]
  }
}
// Is all the ground round this point kept short? No weed stands there.
export function rasato(x,z){
  const c=realCover;if(!c)return false
  for(let n=0;n<5;n++){ // here and to the four corners
    const i=floor((x+(n&1?6:-6)*(n<4)-c.x0)/c.step),j=floor((z+(n&2?6:-6)*(n<4)-c.z0)/c.step);if(i<0||j<0||i>=c.w||j>=c.h)return false
    const k=j*c.w+i,q=c.v[k]&15,C=c.v[k]>>4
    if(!(kept[k]||(q===1||q===6)&&C<5))return false
  }
  return true
}
