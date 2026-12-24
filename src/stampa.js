// Stampa • the parapets from afar: the same stones, printed. Every stone that conci.js has laid stands in this picture with its colour, its joints and
// the turn of its rims, twelve columns to a metre of wall, twenty-four rows from the foot to the coping. real-casa.js puts it on the core (muretti.js)
// where the real stones of sassi.js end, one here, one there: so a stone changes into its own picture, and the wall keeps its joints and its shade as far as one can see.
import * as T from 'three'
import {posati,HEIGHT} from './conci.js'
import {PIETRA} from './litica.js'
import {rich,apparecchio} from './leggero.js'
import {frei,nur} from './frei.js'
import {sgombera} from './sgombero.js'

const {min,max,floor,ceil,abs}=Math
export const COLONNE=apparecchio.fine<1?8:12,FILE=apparecchio.fine<1?16:24,BASSO=.08,ALTO=HEIGHT+.28,LARGO=4096 // (rows: ALTO metres of them, from BASSO below the road on)
const sm=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)},fr=x=>x-floor(x),mix=(a,b,k)=>a+(b-a)*k
// where each run of a wall begins in the picture, in metres
let inizi=null
const tratti=()=>inizi??=(()=>{let o=0;return posati().runs.map(([a,b,s])=>{const r=[a,b,s,o];o+=b-a;return r})})()
export function fila(d,s){for(const [a,b,k,o] of tratti())if(k===s&&d>=a-1e-3&&d<=b+1e-3)return o+d-a;return 0}
// the colour of a stone by its number, as litica.js gives it on the average of its spots
function tinta(id,out){
  const x=fr(id*7.13+.17),y=fr(id*13.71+.41),z=fr(id*29.3+.73),p=PIETRA,old=sm(p.recent-.14,p.recent+.16,.6*x+.22),dark=(.12+.5*sm(.3,1,y))*(.3+.55*old)
  for(let i=0;i<3;i++){let c=mix(p.fresh[i],p.worn[i],old);if(p.red&&z>.76)c=p.red[i]*(.8+.4*y);out[i]=mix(c,p.dark[i],dark)*(.86+.28*y)}
}
function dipingi(){
  const {laid,runs}=posati(),l=tratti();if(!runs.length)return null
  const last=l[l.length-1],many=ceil((last[3]+last[1]-last[0])*COLONNE/LARGO),H=many*FILE,q=new Float32Array(LARGO*H*4),z=new Float32Array(LARGO*H),c=[0,0,0],K=FILE/ALTO
  for(const list of laid.values())for(const [kind,d0,d1,y0,y1,s,own,,tone] of list){
    if(kind>1)continue
    const run=l.find(r=>r[2]===s&&d0>=r[0]-.01&&d1<=r[1]+.01);if(!run)continue
    // half a joint and the round of the rim are gone from its face
    const e=kind?.012:.021,x0=(run[3]+d0-run[0]+e)*COLONNE,x1=(run[3]+d1-run[0]-e)*COLONNE,b=(y0+BASSO+(kind?.0:.019))*K,t=(y1+BASSO-(kind?.012:.019))*K,mid=(b+t)/2,half=(t-b)/2
    tinta(own,c)
    for(let j=max(0,floor(b));j<min(FILE,ceil(t));j++){
      const v=min(j+1,t)-max(j,b);if(v<=0)continue
      const y=(j+.5)/K-BASSO,u=(j+.5-mid)/half,turn=sm(.35,1,abs(u))*(u<0?-1:1)*(kind&&u>0?1.3:1)
      // dark at the foot, in the shade of the coping under it, light on the upper rim
      const f=tone*(.7+.3*sm(-.05,.5,y))*(1-.3*(1-sm(0,.2,y)))*(kind?1:1-.4*sm(HEIGHT-.15,HEIGHT-.01,y))
      for(let i=floor(x0);i<ceil(x1);i++){
        const w=v*(min(i+1,x1)-max(i,x0));if(w<=0)continue
        const o=4*((floor(i/LARGO)*FILE+j)*LARGO+i%LARGO);if(o>=q.length)continue
        for(let k=0;k<3;k++)q[o+k]+=w*f*c[k];q[o+3]+=w;z[o/4]+=w*turn
      }
    }
  }
  // what is no stone is a joint: earth and lime in the dark
  const px=new Uint8Array(q.length)
  for(let o=0;o<q.length;o+=4){
    const j=max(0,1-q[o+3])
    for(let k=0;k<3;k++)px[o+k]=min(255,510*(q[o+k]+j*.1*PIETRA.worn[k])+.5)
    px[o+3]=min(255,max(0,127.5+80*z[o/4]+.5))
  }
  frei(q,z);nur(px)
  const t=new T.DataTexture(px,LARGO,H,T.RGBAFormat)
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true
  return sgombera(t)
}
// for real-casa.js. bFilaV: columns and rows to a metre as shares of the picture, the rows of one strip, how high the stones stand
export function stampaUniforms(u){
  u.bFila??={value:null};u.bFilaV??={value:new T.Vector4(0,0,0,0)}
  if(!rich||typeof document==='undefined'||u.bFila.value)return u
  const t=u.bFila.value=dipingi();if(t)u.bFilaV.value.set(COLONNE/LARGO,FILE/ALTO/t.image.height,FILE/t.image.height,ALTO)
  return u
}
export const stampaGLSL=/*glsl*/`
uniform sampler2D bFila;uniform vec4 bFilaV;
vec4 stampa(vec2 u,vec2 dx,vec2 dy){
  float x=u.x*bFilaV.x;vec2 k=vec2(fract(x),(floor(x)+clamp((u.y+${BASSO})/bFilaV.w,.03,.97))*bFilaV.z);
  return textureGrad(bFila,k,dx*bFilaV.xy*.6,dy*bFilaV.xy*.6); // (a little sharper than right: the real stones know no filter)
}`
