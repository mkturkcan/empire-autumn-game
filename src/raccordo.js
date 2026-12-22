// Raccordo • where two pavings overlap, the upper one comes down to the lower. A forecourt ended as a slab six centimetres high on the side
// street, a lane three centimetres over the lot it runs onto, a lot two over the edge of the road: thin dark steps wherever asphalt meets
// asphalt. Every corner on such an edge is laid half a centimetre over what lies under it, as a paver feathers his joint; walks and
// kerbs stay as high as they are. Once while loading, on the finished meshes (calpesto.js); tests/gradini.test.js measures what is left.
import {roadPoint,apron,SPAN,PAVE} from './route.js'
import {presso} from './real-viali.js'
import {nearestD} from './real-buildings.js'
import {intera} from './primo.js'

const {floor,min,max,abs}=Math,LATO=2,ALTO=.16,E=4.585*SPAN,RIM=-.00117*4.585*4.585
const GHIAIA=39,ASFALTO=40,strada=l=>l<E?-.00117*(l/SPAN)**2:RIM-.01*(l-E)
const giro=[0,1,2,3,4,5,6,7].map(i=>[.04*Math.cos(i*Math.PI/4),.04*Math.sin(i*Math.PI/4)])
// lastre: [positions, index, x, z, geometry] of every paved mesh of the road
export const raccorda=lastre=>intera(raccordi(lastre))
export function* raccordi(lastre){ // (in pieces: primo.js)
  const griglia=new Map(),tri=[]
  for(const [P,I,ox,oz,g] of lastre){
    const info=g?.attributes.info?.array;if(!info)continue
    yield
    for(let i=0;i<I.length;i+=3){
      const k=info[4*I[i]];if(k!==ASFALTO&&k!==GHIAIA&&k!==13&&k!==57)continue
      const a=3*I[i],b=3*I[i+1],c=3*I[i+2],D=(P[b+2]-P[c+2])*(P[a]-P[c])+(P[c]-P[b])*(P[a+2]-P[c+2]);if(abs(D)<1e-6)continue
      const h=max(P[a+1],P[b+1],P[c+1])-min(P[a+1],P[b+1],P[c+1]);if(h*h>1.5*abs(D))continue // (stands upright: the side of a slab)
      const t=[P,a,b,c,D,ox,oz];tri.push(t)
      for(let u=floor((min(P[a],P[b],P[c])+ox-.05)/LATO),u1=floor((max(P[a],P[b],P[c])+ox+.05)/LATO);u<=u1;u++)for(let v=floor((min(P[a+2],P[b+2],P[c+2])+oz-.05)/LATO),v1=floor((max(P[a+2],P[b+2],P[c+2])+oz+.05)/LATO);v<=v1;v++){
        const n=u*65536+v,l=griglia.get(n);l?l.push(t):griglia.set(n,[t])}}
  }
  const alto=(t,X,Z)=>{const [P,a,b,c,D,ox,oz]=t,x=X-ox-P[c],z=Z-oz-P[c+2],p=((P[b+2]-P[c+2])*x+(P[c]-P[b])*z)/D;if(p<-1e-4)return NaN
    const q=((P[c+2]-P[a+2])*x+(P[a]-P[c])*z)/D;return q<-1e-4||p+q>1.0001?NaN:p*P[a+1]+q*P[b+1]+(1-p-q)*P[c+1]}
  let mossi=0
  for(let volta=0;volta<2;volta++){
    const nuovi=[]
    for(const [P,I,ox,oz,g] of lastre){
      const info=g?.attributes.info?.array,tint=g?.attributes.tint?.array,nrm=g?.attributes.nrm?.array;if(!info||!tint)continue
      for(let i=0,n=P.length/3;i<n;i++){
        if(!(i&1023))yield
        const k=info[4*i];if(k!==ASFALTO&&k!==GHIAIA||nrm&&nrm[4*i+1]<90)continue
        const X=P[3*i]+ox,Y=P[3*i+1],Z=P[3*i+2]+oz,l=griglia.get(floor(X/LATO)*65536+floor(Z/LATO));if(!l)continue
        const striscia=tint[4*i+3]>114&&info[4*i+2]<255 // (a street or a drive; else a lot or a forecourt)
        let sotto=-1e9;for(const t of l){const h=alto(t,X,Z);if(h<Y-.007&&h>sotto)sotto=h}
        if(striscia&&info[4*i+1]<255||nearestD(X,Z).dist<PAVE+13){const n=presso(X,Z);if(n.dist<E+.12+apron(n.d,n.l<0?-1:1)){const h=roadPoint(n.d,n.l,strada(n.dist)).y;if(h<Y-.007)sotto=max(sotto,h)}}
        if(sotto<Y-ALTO)continue
        // on the edge? (of a street the middle comes down as well, a little less)
        let bordo=false;for(const [dx,dz] of giro){let coperto=false;for(const t of l)if(abs(alto(t,X+dx,Z+dz)-Y)<.016){coperto=true;break}if(!coperto){bordo=true;break}}
        if(bordo||striscia&&Y-sotto>.014)nuovi.push(P,3*i+1,sotto+(bordo?.005:.012),g)
      }
    }
    for(let i=0;i<nuovi.length;i+=4){nuovi[i][nuovi[i+1]]=nuovi[i+2];nuovi[i+3].attributes.position.needsUpdate=true}
    mossi+=nuovi.length/4;if(!nuovi.length)break
  }
  return mossi
}
