// Suolo • how high the ground of a real road is, as it is DRAWN. One answer for
// everybody who stands something on it: trees, cars, houses, poles, stones, grass.
//   suolo(x,z)           height at a point of the world, metres above the datum
//   suoloAt(d,l)         the same at a station and offset (l>0 right of the road)
//   suoloAt(d,l,out)     also fills out.x, out.y, out.z
//   slope(x,z)           [dy/dx, dy/dz] over one metre
//   materia(x,z,out)     what lies there: road, gravel, grass, leaves, earth, rock
// terrainHeight and realHeight (route.js) are the SURVEY: smooth ramps between
// columns 1 to 6 m apart. The mesh adds ledges, knobs, gullies and mounds to it
// (rilievo.js, up to 2 m), steps back behind rock walls (parete.js), and beyond
// 150 m hands over to the 20 m grid of the far ground (real-far.js). What asked
// the survey for its height floated over all of that, or was buried in it.
// This reads the very triangles that are drawn. Cheap enough for a few thousand
// objects per chunk (rows are cached); no DOM, runs in the scenery worker.
import {real,sidePoint,farHeight,terrainHeight,landCover,SPAN,smooth} from './route.js'
import {cuts} from './verge-ground.js'
import {bankRow,survey,short,colma,dopo,dip,COLS,EDGE,FAR,LAST} from './rilievo.js'
import {toRoad,rowAt,away,raster,TAKE} from './vicinanza.js'
import {lastrico,posato} from './lastrico.js'
import {sink} from './balze.js'

const {floor,abs,max,min}=Math
// height of a triangle over a point, or -1e9 beside it
function over(x,z,a,b,c){
  const u=b.x-a.x,v=b.z-a.z,w=c.x-a.x,t=c.z-a.z,A=u*t-w*v
  if(abs(A)<1e-9)return -1e9
  const i=((x-a.x)*t-(z-a.z)*w)/A,j=(u*(z-a.z)-v*(x-a.x))/A
  return i<-1e-5||j<-1e-5||i+j>1.00001?-1e9:a.y+i*(b.y-a.y)+j*(c.y-a.y)
}
const P=[{},{},{},{}],get=(row,j,o)=>{const p=row.pos;o.x=p[3*j];o.y=p[3*j+1];o.z=p[3*j+2];return o}
// The bank out to FAR (60 m): cells of one metre of road.
function bank(d,l,x,z){
  const s=l>0?1:-1,a=abs(l),r0=floor(d);let y=-1e9
  for(const dr of [0,-1,1,-2,2]){
    const A=bankRow(r0+dr,s),B=bankRow(r0+dr+1,s)
    let lo=1,hi=COLS-1
    while(lo<hi){const m=lo+hi>>1;if(abs(A.lat[m])<a)lo=m+1;else hi=m}
    for(let j=max(1,lo-3);j<=min(COLS-1,lo+3);j++){
      const p=get(A,j-1,P[0]),b=get(A,j,P[1]),c=get(B,j-1,P[2]),e=get(B,j,P[3])
      y=max(y,short(b,c,p,e)?max(over(x,z,p,b,c),over(x,z,b,e,c)):max(over(x,z,p,b,e),over(x,z,p,e,c)))
    }
    if(y>-1e8&&(dr<0||!dr))return y
  }
  return y
}
// The rows beyond it: cells of two metres, on the survey, dipping under the far ground.
const low=(d,s,i)=>{const p=survey(d,s,i);return {x:p.x,y:i>EDGE?p.y-dip(away(p.x,p.z)):p.y,z:p.z}}
function wideCell(d,l,x,z){
  const s=l>0?1:-1,a=abs(l),r0=2*floor(d*.5);let i=EDGE+1,y=-1e9
  while(i<LAST&&cuts[i]<a)i++
  for(const dr of [0,-2,2])for(const k of [i,i-1,i+1]){
    if(k<=EDGE||k>LAST)continue
    const p=low(r0+dr,s,k-1),b=low(r0+dr,s,k),c=low(r0+dr+2,s,k-1),e=low(r0+dr+2,s,k)
    y=max(y,over(x,z,p,b,c),over(x,z,b,e,c))
    if(y>-1e8)return y
  }
  return y
}
// The far ground (real-far.js): two triangles per cell of the 20 m grid, sunk beside the road.
function far(x,z){
  const {x0,z0,step}=real.far,u=(x-x0)/step,v=(z-z0)/step,i=floor(u),j=floor(v),s=u-i,t=v-j,h=(p,q)=>{const X=x0+p*step,Z=z0+q*step;return farHeight(X,Z)-sink(X,Z)}
  const a=h(i,j),b=h(i+1,j),c=h(i,j+1),d=h(i+1,j+1)
  return s+t<1?a+(b-a)*s+(c-a)*t:d+(c-d)*(1-s)+(b-d)*(1-t)
}
const near={},at={}
// (d,l: station and offset, if the caller knows them already. They spare the
// search, as long as no other leg of the road is nearer.)
export function suolo(x,z,d,l){
  if(!real)return 0
  const g=raster(),i=Math.round((x-g.x0)/g.step),j=Math.round((z-g.z0)/g.step)
  if(d!==undefined&&abs(l)<30&&i>=0&&j>=0&&i<g.w&&j<g.h&&abs(g.at[j*g.w+i]-d)<45){near.d=d;near.l=l;near.r=abs(l)}
  else toRoad(x,z,near)
  if(near.r>TAKE+45)return far(x,z)
  let y=-1e9
  if(dopo(x,z,near))return near.r>TAKE?max(colma(x,z),far(x,z)-.5*(1-smooth(TAKE,TAKE+20,near.r))):colma(x,z) // (past the end of the road)
  if(near.r<=cuts[0])return terrainHeight(near.d,near.l)
  // Up to 32 m the rows stand square to the road, beyond they run along world x
  // (route.js, sidePoint) and lie over each other in the bends: the top one shows.
  if(near.r<34)y=bank(near.d,near.l,x,z)
  if(near.r>=30&&rowAt(x,z,near,cuts[LAST],at)){
    if(abs(at.l)<=FAR+.01)y=max(y,bank(at.d,at.l,x,z))
    if(y<-1e8||abs(at.l)>FAR-3)y=max(y,wideCell(at.d,at.l,x,z))
  }
  if(y<-1e8)y=colma(x,z) // between the rows: the cells that fill them
  // (where the two meet the far ground is drawn half a metre lower: pendio.js, lontanoVertex)
  return near.r>TAKE?max(y,far(x,z)-.5*(1-smooth(TAKE,TAKE+20,near.r))):y
}
export function suoloAt(d,l,out={}){
  const p=sidePoint(d,l);out.x=p.x;out.z=p.z
  return out.y=real?suolo(p.x,p.z,d,l):terrainHeight(d,l)
}
export const slope=(x,z)=>[suolo(x+.5,z)-suolo(x-.5,z),suolo(x,z+.5)-suolo(x,z-.5)]
// What lies there, for dust, grip and sound. Returns 'road' (asphalt, aprons, lots
// and lanes), 'gravel' (the shoulder, the bed of a river), 'grass', 'leaves',
// 'earth' or 'rock'; out gets rock, soil, wood and hollow (0..1) as the ground is
// painted by them (pendio.js).
export function materia(x,z,out={}){
  out.rock=out.soil=out.wood=out.hollow=0
  if(!real)return 'grass'
  toRoad(x,z,near)
  if(near.r<=cuts[0]||posato(x,z)||lastrico(x,z))return 'road'
  if(!rowAt(x,z,near,cuts[LAST],at)||abs(at.l)>FAR){const k=landCover(x,z)&15;out.wood=k===0?1:k===5||k===7?.8:k===3?.3:0;return out.wood>.5?'leaves':'grass'}
  const q=bankRow(Math.round(at.d),at.l>0?1:-1),a=abs(at.l);let j=1
  while(j<COLS-1&&abs(q.lat[j])<a)j++
  if(a-abs(q.lat[j-1])<abs(q.lat[j])-a)j--
  const t=q.terra;out.hollow=max(0,t[4*j]/127.5-1);out.rock=t[4*j+1]/255;out.soil=t[4*j+2]/255;out.wood=t[4*j+3]/255
  if(out.rock>.5)return 'rock'
  if(out.hollow>.75&&out.soil>.7&&out.wood<.3||a<5.1*SPAN)return 'gravel'
  if(out.soil>.6)return 'earth'
  return out.wood<.5||a<7.1*SPAN?'grass':'leaves'
}
