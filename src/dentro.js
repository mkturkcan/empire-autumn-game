// Dentro • no tree inside a house. The map of the woods and the map of the houses are two surveys, and 28 trunks of the
// six roads stood within four walls and came out through the roof. They are taken out of the finished list
// (landscape.js), so that no other tree moves: the picture, the shadows, the wind and the crash read that list.
import {real} from './route.js'
const {floor,min,max}=Math,C=40,ORLO=.5 // ORLO: a trunk is thick, half a metre round the walls counts as inside
let case_=null
const rete=()=>{
  case_=new Map()
  for(const {p} of real?.footprints||[]){
    let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(const [x,z] of p){x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z)}
    for(let a=floor((x0-ORLO)/C);a<=floor((x1+ORLO)/C);a++)for(let b=floor((z0-ORLO)/C);b<=floor((z1+ORLO)/C);b++){const k=a*65536+b,l=case_.get(k);l?l.push(p):case_.set(k,[p])}
  }
}
export function dentro(x,z){
  if(!case_)rete()
  for(const p of case_.get(floor(x/C)*65536+floor(z/C))||[]){
    let c=false
    for(let i=0,j=p.length-1;i<p.length;j=i++){
      const [ax,az]=p[i],[bx,bz]=p[j],ux=bx-ax,uz=bz-az
      if((az>z)!==(bz>z)&&x<ux*(z-az)/uz+ax)c=!c
      const t=max(0,min(1,((x-ax)*ux+(z-az)*uz)/(ux*ux+uz*uz||1))),dx=x-ax-ux*t,dz=z-az-uz*t
      if(dx*dx+dz*dz<ORLO*ORLO)return true
    }
    if(c)return true
  }
  return false
}
// items: a list of scatter.js. A tree (0 to 4) goes, and its far card (17) with it: they have one foot.
export function fuori(items,stride=20){
  let k=0
  for(let a=0;a<items.length;a+=stride){
    const id=items[a+19];if((id<5||id===17)&&dentro(items[a+12],items[a+14]))continue
    if(k<a)items.copyWithin(k,a,a+stride)
    k+=stride
  }
  return k<items.length?items.slice(0,k):items
}
