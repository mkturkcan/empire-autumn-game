// Semina (sowing) • the light game: which tree stands on which seat of the far slopes, worked out once per tile on the processor.
// The vertex program of lontano.js did that at each of the four corners of every seat, in every picture: twenty readings and as many hashes, for bare
// rock, for water and for what stands behind the camera as well, the dearest single draw of the light game. The rules are the same, line by line
// (lontano.js main, versante.js popolo: keep in step), and so are the numbers: hashes in 32 bits as on the card, so a crown takes the stand that the
// ground below it is painted with. Written out are the nineteen numbers carte.js reads, for the trees that stand; the rest of the seats are gone.
import {mix,kindOf} from './miscela.js'
import {real,LENGTH} from './route.js'
import * as Far from './real-far.js'
import {materialImage,lettori} from './surface-images.js'
import {lite} from './leggero.js'
import {quanti,largo,ISOLE} from './fila.js'

const {floor,min,max,abs,sqrt,pow,round,sin,cos,fround}=Math
const K=fround(.1031),S=fround(33.33),fr=x=>x-floor(x),sat=x=>x<0?0:x>1?1:x,step=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)},lerp=(a,b,t)=>a+(b-a)*t
// vh of versante.js, h1 of lontano.js
export function hash(x,y){
  let a=fround(fround(x)*K),b=fround(fround(y)*K);a=fround(a-floor(a));b=fround(b-floor(b))
  const d=fround(fround(fround(a*fround(b+S))+fround(b*fround(a+S)))+fround(a*fround(a+S))),p=fround(a+d),q=fround(b+d),r=fround(fround(p+q)*p)
  return fround(r-floor(r))
}
// A picture on the processor: n channels, linear between texels. wrap: it repeats.
function lettore({data,w,h,n,wrap,flip}){
  const out=new Float64Array(n),k=1/255
  return (u,v)=>{
    let x=u*w-.5,y=(flip?1-v:v)*h-.5,i=floor(x),j=floor(y);const fx=x-i,fy=y-j
    let i1=i+1,j1=j+1
    if(wrap){i=((i%w)+w)%w;i1=i+1===w?0:i+1;j=((j%h)+h)%h;j1=j+1===h?0:j+1}
    else{i=min(w-1,max(0,i));i1=min(w-1,max(0,i1));j=min(h-1,max(0,j));j1=min(h-1,max(0,j1))}
    const a=(j*w+i)*n,b=(j*w+i1)*n,c=(j1*w+i)*n,d=(j1*w+i1)*n
    for(let e=0;e<n;e++)out[e]=((data[a+e]*(1-fx)+data[b+e]*fx)*(1-fy)+(data[c+e]*(1-fx)+data[d+e]*fx)*fy)*k
    return out
  }
}
// The picture `fields` (four noises), read when it comes (lettori, surface-images.js), by the light game only. Null until it is there.
let campi=null,asked=false
export function campo(texture){
  if(campi)return campi
  const m=texture?.image;if(!m||!(m.width>8))return null
  // (The itch.io package brings it as bare bytes, affina.js, and they are emptied once the card has them, sgombero.js. So these are its own: in version 11.4 they were the
  // same ones, and on some roads not one tree stood on the far slopes. If it was too late, once more.)
  if(ArrayBuffer.isView(m.data)&&m.data.length)return campi=lettore({data:m.data.slice(),w:m.width,h:m.height,n:m.data.length/(m.width*m.height),wrap:true,flip:texture.flipY})
  if('data' in m||!(m.close||m.nodeName)){
    if(!asked){asked=true;materialImage('fields.png').then(t=>{campo(t);t.dispose()}).catch(()=>{})}
    return null
  }
  const c=document.createElement('canvas'),w=c.width=m.width,h=c.height=m.height,g=c.getContext('2d',{willReadFrequently:true});g.drawImage(m,0,0)
  const b=typeof ImageBitmap!=='undefined'&&m instanceof ImageBitmap // (these were turned over when they were made)
  return campi=lettore({data:g.getImageData(0,0,w,h).data,w,h,n:4,wrap:true,flip:texture.flipY&&!b})
}
if(lite)lettori['fields.png']=campo
const kinds=mix&&[mix.oak,mix.maple,mix.birch].map(l=>{const sum=l.reduce((a,s)=>a+s[0],0);let t=0;return l.map(([w,s],i)=>[i===l.length-1?1:t+=w/sum,s])}),SIZES=[[17.37,19.37],[18.54,19.09],[16.42,22.58],[11.125,22.224],[8.6,16.827]]
export {SIZES}
const sr=-sin(real?.rot??0),cr=-cos(real?.rot??0),datum=real?.datum??0,least=real?.water!=null?.6:-5000,tl=real?.treeline

const isole=ISOLE.map(Number)
export const TILE=96,SIDE=14 // metres of a tile, seats along each side
const SEAT=TILE/SIDE
export class Semina{
  // land: the maps of lontano.js (maps, outland): heights, canopy, their frame. no: where no crown may stand. seats: the seats of a tile [x,z,…].
  constructor(land,no,seats,fields){
    const px=land.wood.image,nn=no.map.image
    this.land=land;this.no=no;this.seats=seats;this.fields=fields
    this.wood=lettore({data:px.data,w:px.width,h:px.height,n:4});this.vieta=lettore({data:nn.data,w:nn.width,h:nn.height,n:2})
    this.pw=1/(land.cell*px.width);this.ph=1/(land.cell*px.height)
    const q=land.height.image;this.hd=q.data;this.w=q.width;this.h=q.height;this.at=[0,0,0,0]
  }
  // The two triangles of the skyline mesh: [height with the near hillsides, without them, slope x, slope z]; lontano.js landAt
  ground(x,z){
    const {land,hd,w,h,at}=this,gx=min(w-1.001,max(0,(x-land.x0)/land.step)),gz=min(h-1.001,max(0,(z-land.z0)/land.step)),i=floor(gx),j=floor(gz),fx=gx-i,fz=gz-j,o=2*(j*w+i)
    for(let e=0;e<2;e++){
      const a=hd[o+e],b=hd[o+2+e],c=hd[o+2*w+e],d=hd[o+2*w+2+e]
      if(min(a,b,c,d)<-5000){at[e]=-9999;if(!e)at[2]=at[3]=0;continue}
      if(!e){at[2]=(b-a+d-c)*.5/land.step;at[3]=(c-a+d-b)*.5/land.step}
      at[e]=fx+fz<1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)
    }
    return at
  }
  high(x,z){
    const {land,hd,w,h}=this,gx=min(w-1.001,max(0,(x-land.x0)/land.step)),gz=min(h-1.001,max(0,(z-land.z0)/land.step)),i=floor(gx),j=floor(gz),fx=gx-i,fz=gz-j,o=2*(j*w+i)+1,a=hd[o],b=hd[o+2],c=hd[o+2*w],d=hd[o+2*w+2]
    return min(a,b,c,d)<-5000?-9999:fx+fz<1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz)
  }
  hollow(x,z){
    const {land,hd,w,h}=this,i=round((x-land.x0)/land.step),j=round((z-land.z0)/land.step),s=max(1,floor(40/land.step+.5)),H=(a,b)=>hd[2*(min(h-1,max(0,j+b))*w+min(w-1,max(0,i+a)))+1]
    const a=H(s,0),b=H(-s,0),c=H(0,s),d=H(0,-s);return min(a,b,c,d)<-5000?0:(a+b+c+d)*.25-H(0,0)
  }
  // One tile: {n, M (16 a tree), C (3), X (own number for the leaving, sink on a skyline)}
  sow(px,pz,ring){
    const F=this.fields,{seats,land,no}=this,M=[],C=[],X=[],th=hash(px*.0137+.31,pz*.0137+.31)
    for(let e=0;e<seats.length;e+=4){
      const a=seats[e],b=seats[e+1]
      let x=px+ring*(th<.25?a:th<.5?-b:th<.75?-a:b),z=pz+ring*(th<.25?b:th<.5?a:th<.75?-b:-a)
      let q=F(x*.0063+.37,z*.0063+.11);const dx=(q[0]-.5)*17,dz=(q[1]-.5)*17;x+=dx;z+=dz
      const w=this.wood((x-land.x0)*this.pw,(z-land.z0)*this.ph),road=w[0]*500,station=w[1]*LENGTH,cover=w[2],share=w[3]
      if(road<13||cover<.12)continue
      const s1=hash(x*.73+1.7,z*.73+1.7),posto=step(.05,.75,cover)*.96;if(!tl&&s1>posto)continue
      const v=this.vieta((x-no.at.x)*no.at.z,(z-no.at.y)*no.at.w),wet=v[1];if(v[0]>.5)continue
      const g=this.ground(x,z),y=g[0],y2=g[1],sx=g[2],sz=g[3],s=sx*sx+sz*sz
      if(max(y,y2)<least||wet>.4&&s<.004)continue
      if(tl){const f=F(x*isole[0]+isole[1],z*isole[0]+isole[1]);if(lerp(s1,1-step(isole[2],isole[3],.55*f[0]+.45*f[2]),step(tl-90,tl+10,y+datum))>posto)continue}
      const ny=1/sqrt(1+s)
      if(hash(x*.53+2.9,z*.53+2.9)<(Far.farLand?step(.33,.45,(1-ny)*.75+.2*(F(x*.0113+.31,z*.0113+.31)[0]-.5)):step(.46,.62,1-ny+.3*(F(x*.00564,z*.00564)[2]-.5))))continue
      const s2=hash(x*.61+9.2,z*.61+9.2),s3=hash(x*.57+4.4,z*.57+4.4),s4=hash(x*.67+6.1,z*.67+6.1),E=y+datum,north=-(sx*sr+sz*cr)
      // popolo (versante.js)
      q=F(x*.00213+.31,z*.00213+.17);const ar=q[0],ag=q[1],ab=q[2];q=F(x*.0071+.71,z*.0071+.43);const br=q[0],bg=q[1],bb=q[2],ba=q[3]
      const cavo=this.hollow(x,z),gola=step(.5,3.2,cavo),dorso=step(.5,3.2,-cavo),cold=E+260*max(-.6,min(.6,north))+90*gola+60*dorso
      let pine=.03+.88*step(.36,1.02,share+.9*(ab-.5)+.5*(ba-.5)+.3*step(640,1080,cold)+.2*gola+.12*dorso+.16*max(-.7,min(1,north*1.6)))
      pine=max(pine,.86*step(.66,.72,ar+.1*gola));if(E>1000)pine=lerp(pine,1,step(1000,1150,E))
      const band=step(560,680,cold)*step(.46,.56,bb),large=hash(floor(x/180)*.7+3.3,floor(z/180)*.7+3.3)>=.5?88:46
      const cx=floor((x+110*(ar-.5)+34*(bg-.5))/large),cz=floor((z+110*(ag-.5)+34*(bb-.5))/large)
      // which tree, and what it wears
      const con=s2<pine,own=fr(s2*53.1)>=.68?1:0,r=fr(s1*41.3)>=.72?s4:hash(cx*1.31+7.7,cz*1.31+7.7),alto=mix?.alto
      const slot=con?E>850||s3<.45?4:3:cold>880||fr(s4*77)<.8*band||alto&&fr(s4*31.7)<alto[2]*step(alto[0],alto[1],cold)?2:kindOf(own?s3:hash(cx*1.17+2.3,cz*1.17+2.3))
      const su=lerp(hash(cx*2.13+.7,cz*2.13+.7),fr(s3*17.3),.45),t=lerp(hash(cx*1.93+4.1,cz*1.93+4.1),fr(s2*23.7),.5)
      const k=slot<3?(kinds[slot].find(l=>r<l[0])??kinds[slot][kinds[slot].length-1])[1]:[.3,.4,0,0]
      let h=max(.03,lerp(k[0],k[1],su)-.12*step(.55,.8,ag)*(1-.4*k[0]));const brown=min(1,lerp(k[2],k[3],t)+.25*sat(-north*1.4-.1))
      if(cold>880)h=max(h,.27+.12*su)
      const level=fr(s4*47)<lerp(mix.bare[0],mix.bare[1],step(700,960,cold))?7:min(6,floor(brown*8)),code=con?0:(level+h*.98)/8*.45
      const alt=slot===0?mix.beech>=fr(s1*31.7)?1:0:slot===1?h>=.66?1:0:slot===2&&mix.aspen>=fr(s1*31.7)?1:0,[W,H]=SIZES[slot]
      const big=lerp(hash(cx*1.77+5.1,cz*1.77+5.1),fr(s1*91.7+s3*57.3),.65),s5=fr(s1*7.31),s6=fr(s4*91.3),tree=slot===3&&fr(s3*61.7)>=.7?1:0
      let scale=E<820?(con?.76:.66)+(con||slot>1?.6:.8)*pow(big,1.6):lerp(.95,.55,step(820,1150,E))+.2*s2
      if(tl)scale*=(1-.55*step(tl-200,tl+30,E))*(1-.5*step(tl,tl+90,E))
      scale*=1+.2*tree
      const lean=(fr(s3*37.7)-.5)*(con?.05:slot>1?.26:.12),wx=(con?slot===4?1.05+.4*s1:.7+.25*s1:slot>1?.62+.5*s1:.42+.3*s1)*(ring<1.5?1:ring<3?1.45:2.3),wy=(con?.85+.3*s5:slot>1?.72+.5*s5:.92+.4*s5)*(ring<1.5?1:ring<3?1.08:1.2)
      // (the closed fir wood of the heights: rows of several, fila.js. How many, and how many pictures wide the card is, go with it)
      const quadro=W*(.86+.3*s1)*(ring<1.5?1:ring<3?1.25:1.9),folla=slot===4&&E>850&&pine>.7?quanti(SEAT*ring,quadro*scale):0
      const taper=con?.3*(s5-.5):slot>1?.1+1.1*s6:1.1*s6-.45,bare=code>.0004?level>6?2:fr(s1*37)>(slot===0?.6:slot===1?.5:.36)?1:0:0
      let col=floor(s4*3.999)
      if(con){col=floor(fr(s4*17.3)*3.999);if(slot===4&&s1>=.50013&&!col)col=1+floor(fr(s4*29.7)*2.999);col+=4*(slot===3?tree:s1>=.50013?1:0)}
      const sp=slot<3?slot*2+alt:slot+3+2*tree,tono=lerp(hash(cx*2.7+8.8,cz*2.7+8.8),fr(s4*13.7),.5)
      // (nor do these stand on poles: some crowns reach down to their neighbours' foot)
      const sink=1.6+(con?0:slot<2?.17*s6*H:0)
      M.push(folla?quadro*largo(folla):W*wx,folla?largo(folla):taper,s1,lean*H, H,wy,sink,col+8*sp+128*bare+(s6<.5?1024:0)+2048*folla, (y<-5000?0:y2-y),ring+big*.989,scale,code, x,y<-5000?y2:y,z,station+(road<146+6*s1?0:1e6))
      C.push((con?.72+.42*tono:.62+.46*tono)*(1-.22*gola),sx,sz);X.push(s2,1.6+(.3+.22*s5)*H*wy)
    }
    return {n:X.length/2,M:Float32Array.from(M),C:Float32Array.from(C),X:Float32Array.from(X)}
  }
}
