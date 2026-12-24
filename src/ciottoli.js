// Ciottoli • the bed of a mountain river as one repeating tile: cobbles of 4 to
// 45 cm that lie on each other, gravel between them. Red and green hold the
// slope of the stone, blue what kind of stone it is, alpha how high it stands.
// Drawn once on the processor when the page loads (about a tenth of a second).
import * as T from 'three'
import {intera} from './primo.js'
import {sgombera} from './sgombero.js'
import {frei,nur} from './frei.js'

export const SIDE=6.4,HIGH=.24 // metres: one repeat, and the height alpha 1 means

export const ciottoli=(...a)=>intera(letto(...a))
export function* letto(n=640,seed=5179){ // (in pieces: primo.js)
  const rnd=()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  const N=n*n,px=n/SIDE,high=new Float32Array(N),kind=new Float32Array(N).fill(.3)
  // Big ones first, half sunk; each next size fills the gaps and leans on them.
  for(const [count,a,b] of [[84,.13,.225],[380,.07,.13],[1700,.033,.07],[7600,.013,.033]])for(let i=0;i<count;i++){
    if(!(i%60))yield
    const r=a+(b-a)*rnd()**1.6,x=rnd()*n,y=rnd()*n,turn=rnd()*Math.PI,c=Math.cos(turn),s=Math.sin(turn),long=1+.55*rnd(),flat=.5+.3*rnd()
    const w=r*px,q=Math.ceil(w*long)+1,tone=rnd(),p2=2+1.6*rnd(),e1=.1*rnd(),f1=6.283*rnd(),e2=.07*rnd(),f2=6.283*rnd(),c1=Math.cos(f1),s1=Math.sin(f1),c2=Math.cos(f2),s2=Math.sin(f2),tip=(rnd()-.5)*.5,tilt=(rnd()-.5)*.5
    // What it rests on: a little above the lowest ground under it.
    let floor=0,m=0;for(let k=0;k<5;k++){const h=high[((Math.round(y+(k===1?w*.6:k===2?-w*.6:0))+n)%n)*n+(Math.round(x+(k===3?w*.6:k===4?-w*.6:0))+n)%n];floor+=h;m=Math.max(m,h)}
    floor/=5;if(r<.13&&m>r*(r<.033?1.1:1.7)+.012)continue
    const base=floor*.75-r*(r>.08?.34:.1)
    for(let v=-q;v<=q;v++)for(let u=-q;u<=q;u++){
      const X=(u*c+v*s)/long,Y=-u*s+v*c,l=Math.sqrt(X*X+Y*Y)||1,A=X/l,B=Y/l,C2=A*A-B*B,S2=2*A*B,edge=w*(1+e1*(S2*c1+C2*s1)+e2*((S2*A+C2*B)*c2+(C2*A-S2*B)*s2))
      if(l>=edge*1.5)continue
      const d=Math.abs(X/edge)**p2+Math.abs(Y/edge)**p2
      if(d>=1)continue
      const h=base+r*flat*(1-d)**.42*(1+tip*X/w+tilt*Y/w)*1.15,k=((Math.round(y)+v)%n+n)%n*n+((Math.round(x)+u)%n+n)%n
      if(h>high[k]){high[k]=h;kind[k]=tone}
    }
  }
  const out=new Uint8Array(4*N),step=SIDE/n
  for(let j=0;j<n;j++,j%64||(yield))for(let i=0;i<n;i++){
    const k=j*n+i,gx=(high[j*n+(i+1)%n]-high[j*n+(i+n-1)%n])/(2*step),gy=(high[(j+1)%n*n+i]-high[(j+n-1)%n*n+i])/(2*step),l=1/Math.hypot(gx,gy,1)
    out[4*k]=Math.round(255*(.5-.5*gx*l));out[4*k+1]=Math.round(255*(.5-.5*gy*l));out[4*k+2]=Math.round(255*kind[k]);out[4*k+3]=Math.round(255*Math.min(1,high[k]/HIGH))
  }
  frei(high,kind);nur(out)
  const t=new T.DataTexture(out,n,n,T.RGBAFormat,T.UnsignedByteType)
  t.name='Torrente • cobbles';t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.NoColorSpace
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
  return sgombera(t)
}
