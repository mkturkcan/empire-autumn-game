import * as T from 'three'
import {lite,lavish} from './leggero.js'
import {sgombera} from './sgombero.js'

// Fitta (dense) • the rain between the drops one can tell apart (rovescio.js) and the showers in the landscape (veloGLSL in pioggia.js).
//
// From ten metres on there are more drops than points in the picture: over each point pass two or three in the time a shutter is open, each covers a hundredth of it.
// To draw them one by one would take millions. What an eye sees there is a fine grain, drawn out along the way the rain comes: so two sheaths stand round
// the direction in which it falls past the car, and a small picture of drops, already drawn out, is laid on them. Its rows are metres along the fall and run with it, its
// columns are lanes one point of the screen wide. The picture holds the same drops at four lengths, for the faster one drives, the longer each becomes.
export const LANES=512,ROWS=512,METRES=16,LENGTHS=[.09,.2,.42,.8]
const WIDE=lite&&!lavish?LANES/2:LANES // (phones: half as many lanes, twice as often round)
export function gocciole(w=LANES,h=ROWS){
  let a=40961;const rnd=()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
  const out=new Uint8Array(4*w*h),drops=new Float32Array(h),line=new Float32Array(h)
  for(let x=0;x<w;x++){
    // Most are next to nothing, a few are bright (as in nature: many small ones, few big ones).
    for(let y=0;y<h;y++)drops[y]=rnd()<.034?.12+2.6*rnd()**6:0
    LENGTHS.forEach((metres,c)=>{
      const n=Math.max(3,metres/METRES*h),half=Math.ceil(n/2);line.fill(0)
      for(let y=0;y<h;y++){const d=drops[y];if(d)for(let j=-half;j<=half;j++){const k=1-(j/(half+.5))**2;line[(y+j+h)%h]+=d*k*k}}
      // (the longer a drop is drawn, the less of it is on each point; the fourth root keeps some of the long threads)
      const g=.95*(LENGTHS[0]/metres)**.62
      for(let y=0;y<h;y++)out[4*(y*w+x)+c]=Math.min(255,255*(1-Math.exp(-line[y]*g)))
    })
  }
  const t=new T.DataTexture(out,w,h,T.RGBAFormat,T.UnsignedByteType)
  t.name='Fitta • drops';t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
  return sgombera(t)
}
// (made while the road loads: twelve milliseconds that nobody shall feel at the first drop)
export const prepara=()=>fittaUniforms.fitta.value??=gocciole(WIDE,ROWS)
// Which lengths: from how far a drop falls while the shutter is open.
export const fittaUniforms={fitta:{value:null},fittaLong:{value:new T.Vector4(1,0,0,0)}}
export function regola(rate,metres){
  const u=fittaUniforms
  if(rate>.004)prepara()
  const L=LENGTHS,v=u.fittaLong.value.set(0,0,0,0);let i=0
  while(i<L.length-2&&metres>L[i+1])i++
  const k=Math.min(1,Math.max(0,Math.log(metres/L[i])/Math.log(L[i+1]/L[i])));v.setComponent(i,1-k);v.setComponent(i+1,k)
}
// r: the way of the sight line, one long; far: metres to what stands there; pa: the angle of a point of the picture. Gives how much of it the drops cover.
export const fittaGLSL=/*glsl*/`
  uniform sampler2D fitta;
  uniform vec4 fittaLong;
  float fitte(vec3 r,float far,float pa){
    float ca=dot(r,rainFall);
    vec2 q=vec2(dot(r,rainSide),dot(r,rainFore));
    float sa=length(q);
    if(sa<.07||far<7.)return 0.;
    // (toward the point they come from the lanes close up, and all become one grey)
    float laps=max(4.,floor(${(.00935*LANES/WIDE).toFixed(6)}/displayPixel.y+.5)),u=(atan(q.y,q.x)*.15915494+.5)*laps,sum=0.;
    for(int i=0;i<${lite&&!lavish?1:2};i++){
      float D=i==0?${lite&&!lavish?'16.':'12.'}:28.,along=D/sa,open=smoothstep(along*.75,along*1.35,far);
      if(open<=0.)continue;
      float w=u+float(i)*.37,lap=floor(w);
      vec2 at=vec2(w,(D*ca/sa-rainLens.z)*${(1/METRES).toFixed(4)}+fract(lap*.618+float(i)*.41));
      float s=dot(textureGrad(fitta,at,vec2(laps*.15915*pa/sa,0.),vec2(0.,D*pa/(sa*sa)*${(1/METRES).toFixed(4)})),fittaLong);
      sum+=s*open*(i==0?1.:.8);
    }
    return sum*smoothstep(.07,.42,sa);
  }
`
