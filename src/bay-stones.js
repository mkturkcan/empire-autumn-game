// Granite boulders along the outer edge of the mapped pull-off bays,
// handed to the scanned-stone instancer (masso.js) as survey records
// (scatter.js layout, id 5): basis columns, site, tint. Built once.
import {pullOffs,apron,roadPoint,SPAN} from './route.js'
import {STRIDE} from './scatter.js'

let stones=null
export function bayStones(){
  if(stones)return stones
  const out=[]
  for(const p of pullOffs){
    if(p.type==='overlook'||p.type==='trailhead')continue
    for(let d=2*Math.ceil(p.d0/2);d<=p.d1;d+=4){
      const w=apron(d,p.side)
      if(w<1.5)continue
      const h=Math.sin(d*12.9898+p.side*78.233)*43758.5453,r=h-Math.floor(h)
      const size=.75+.55*r,top=-.00117*4.585*4.585-.01*w
      const q=roadPoint(d+r*1.4,p.side*(4.585*SPAN+w-.55),top)
      const a=new Float32Array(STRIDE),tone=.9+.2*r
      a[0]=size;a[5]=size*(.7+.3*r);a[10]=size*1.15
      a[12]=q.x;a[13]=q.y-.45*a[5];a[14]=q.z
      a[16]=a[17]=a[18]=tone;a[19]=5
      out.push(a)
    }
  }
  return stones=out
}
