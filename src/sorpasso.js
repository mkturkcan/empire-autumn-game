// Where the centre line lets a driver pass. road.js paints it, sign-rilievo.js sets
// the NO PASSING ZONE pennants by it.
import {Vector3 as V} from 'three'
import {LENGTH,roadPoint,ranges,towns,bridges,tunnels} from './route.js'

// NYSDOT no-passing zones (MUTCD 3B.02): a direction may pass where it sees
// 900 ft (275 m) of the oncoming lane, eye and object 3.5 ft (1.07 m) up:
// the chord stays within the pavement around the bend and no crest rises
// into it. Zones shorter than 400 ft (122 m) are dropped; none in hamlets,
// on bridges or in tunnels. Bit 1 travel toward +d, bit 2 toward -d.
let passTable=null
export function passZones(){
  if(passTable)return passTable
  const n=Math.floor(LENGTH/2)+1,clear=new Uint8Array(n),reach=276,a=new V(),b=new V(),q=new V()
  for(let i=0;i<n;i++){
    const d=2*i
    if(d+reach>LENGTH)break
    roadPoint(d,0,1.07,a);roadPoint(d+reach,0,1.07,b)
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)
    let ok=len>reach*.9
    for(let s=12;ok&&s<reach;s+=12){
      roadPoint(d+s,0,0,q)
      const t=s/reach,side=Math.abs((q.x-a.x)*dz-(q.z-a.z)*dx)/len
      if(side>3.4||q.y>a.y+(b.y-a.y)*t-.15)ok=false
    }
    clear[i]=ok?1:0
  }
  const out=new Uint8Array(n),open=(d,s)=>!ranges(d,towns,30)&&!ranges(d,bridges,30)&&!ranges(d,tunnels,60)&&d>40&&d<LENGTH-40
  for(let i=0;i<n;i++){
    if(clear[i]&&open(2*i))out[i]|=1
    const j=i-reach/2
    if(j>=0&&clear[j]&&open(2*i))out[i]|=2
  }
  for(const bit of [1,2]){
    for(let i=0;i<n;){
      if(!(out[i]&bit)){i++;continue}
      let k=i;while(k<n&&out[k]&bit)k++
      if(k-i<61)for(let m=i;m<k;m++)out[m]&=~bit
      i=k
    }
  }
  return passTable=out
}
