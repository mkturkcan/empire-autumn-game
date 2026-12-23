import {Vector4} from 'three'

// Six nearby cars share the specular road pass with the player. A traffic
// Motor can change owners, so sample its panels after crash history has been
// restored and always reset an unused (or newly repaired) slot to full light.
export const lampCount=6
const intact=new Vector4(1,1,1,1)
export function lampField(){
  return Array.from({length:lampCount+1},()=>intact.clone())
}
// Where the lamps of each of these cars sit: forward and height of the head
// lamps, back and height of the tail lamps. Measured once on every body, for a
// pickup carries them half a metre higher than a sports car, and the ones that
// pop up stand on the bonnet.
export const seats=Array.from({length:lampCount+1},()=>new Vector4(2.1,.64,2.25,.76))
// And how far from the middle they stand, front and rear, and how far their glow in the wet air reaches (bagliori.js): a hand beyond the lamp.
export const fianchi=Array.from({length:lampCount+1},()=>new Vector4(.66,.66,.25,.2))
const misure=new WeakMap()
function posto(data){
  const g=data?.body;if(!g?.attributes?.finish)return
  let v=misure.get(g)
  if(!v){
    const p=g.attributes.position.array,f=g.attributes.finish.array,n=g.attributes.position.count,top=[-9,-9],sum=[[0,0,0,0,0,0],[0,0,0,0,0,0]];let muso=-1,coda=1
    // (marker lamps on a roof stand further in than the lamps of the face)
    const lampada=i=>{const m=f[2*i],x=Math.abs(p[3*i]),z=p[3*i+2];return x<.3||x>1.1?-1:m===10&&z<muso?0:(m===8||m===9)&&z>coda?1:-1}
    for(let i=0;i<n;i++){const k=lampada(i),z=p[3*i+2];if(k===0)muso=z;else if(k===1)coda=z}
    muso+=.6;coda-=.6
    for(let i=0;i<n;i++){const k=lampada(i);if(k>=0)top[k]=Math.max(top[k],p[3*i+1])}
    for(let i=0;i<n;i++){const k=lampada(i);if(k>=0&&p[3*i+1]>top[k]-(k?.3:.15)){const s=sum[k],x=Math.abs(p[3*i]);s[0]+=p[3*i+2];s[1]+=p[3*i+1];s[2]++;s[3]+=x;s[5]=Math.max(s[5],x)}}
    const [a,b]=sum;misure.set(g,v=data.palpebre?new Vector4(1.85,.77,2.22,.67):new Vector4( // (lids: their lamps may be down at this moment)
      a[2]?-a[0]/a[2]+.04:2.1,a[2]?a[1]/a[2]:.64,b[2]?b[0]/b[2]+.04:2.25,b[2]?b[1]/b[2]:.76))
    v.fianco=new Vector4(a[2]?Math.max(a[3]/a[2],a[5]-.1):.66,b[2]?Math.max(b[3]/b[2],b[5]-.12):.66,.25,.2) // (of two side by side the outer one: between them it was a light in the air)
  }
  return v
}
export function collectLamps(field,hero,neighbours,reflection){
  const p=posto(hero?.data);if(p){seats[0].copy(p);fianchi[0].copy(p.fianco)}
  for(let i=1;i<seats.length;i++){const p=posto(neighbours[i-1]?.data);if(p){seats[i].copy(p);fianchi[i].copy(p.fianco)}}
  field[0].copy(hero.sampleLamps?.()??hero.lampHealth??intact)
  for(let i=1;i<field.length;i++){
    const car=neighbours[i-1]
    field[i].copy(car?.sampleLamps?.()??car?.lampHealth??intact)
  }
  reflection?.params.mirrorLamps?.value.copy(field[0])
}
