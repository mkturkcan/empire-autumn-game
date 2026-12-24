// Rupestri (what grows on rock) • the light game: the wood on the ledges, in the gullies and over the foot of the big rock faces. Where a tree stands is worked out by
// strapiombo.js (seats), as for the full game; which one it is, how tall and in what colour, by the same rules as there (woodVertex: keep in step), but once, on the
// processor. What comes out are rows as the far slopes of the light game have them (semina.js), in the same tiles, with ring 8: lontano.js puts them into the one list
// that it draws, carte.js shows them as far as any crown. So they cost no program and no draw of their own.
import {hash,SIZES,TILE} from './semina.js'
import {mix as flora,kindOf,stageOf} from './miscela.js'
import {real} from './route.js'

const {floor,min,max,pow,sin,cos}=Math
const fr=x=>x-floor(x),step=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)},lerp=(a,b,t)=>a+(b-a)*t
const nx=-sin(real?.rot??0),nz=-cos(real?.rot??0),tl=real?.treeline
export const RING=8
// seats: twelve numbers a tree (strapiombo.js). foot(place): how far the rock stands out there, 9999 where there is none. shade(place): which of the three suns reach
// that spot, sixteen steps each. fields(u,v): the four noises. In pieces (primo.js).
export function* rupestri(seats,foot,shade,fields){
  const tiles=new Map()
  for(let k=0;k<seats.length;k+=12){
    if(!(k%4800))yield
    const [px,py,pz,place,dx,dy,dz,E,cf,tall,pale,spot]=seats.slice(k,k+12),out=foot(place)-.35;if(!(out<9e3))continue
    const x=px+dx*out,y=py+dy*out,z=pz+dz*out
    const s1=hash(px*.73+1.7,pz*.73+1.7),s2=hash(px*.61+9.2,pz*.61+9.2),s3=hash(px*.57+4.4,pz*.57+4.4),s4=hash(px*.67+6.1,pz*.67+6.1),north=(dx*nx+dz*nz)/max(.35,dy)
    let q=fields(px*.00213+.31,pz*.00213+.17);const ar=q[0],ag=q[1],ab=q[2],bb=fields(px*.0071+.71,pz*.0071+.43)[3]
    const cold=E+260*min(.6,max(-.6,north))
    let pine=max(.05+.8*step(.3,1.12,cf+.9*(ab-.5)+.5*(bb-.5)+.3*step(640,1080,cold)),.78*step(.66,.73,ar));if(E>1000)pine=lerp(pine,1,step(1000,1150,E))
    const ledge=1-step(.5,.8,tall);pine=lerp(pine,.76,ledge) // (what stands on a ledge is mostly spruce, pine or cedar, with a birch between)
    const con=s2<pine,cx=floor((px+90*(ar-.5))/64),cz=floor((pz+90*(ag-.5))/64),own=fr(s2*53.1)>=.5,r=fr(s1*41.3)>=.45?s4:hash(cx*1.31+7.7,cz*1.31+7.7),alto=flora?.alto
    const slot=con?E>850||s3<.45?4:3:cold>880||tall<.75||alto&&fr(s4*31.7)<alto[2]*step(alto[0],alto[1],cold)?2:kindOf(own?s3:hash(cx*1.17+2.3,cz*1.17+2.3))
    const s=fr(s3*17.3),[hue,dry]=con?[.3+.1*s,0]:stageOf(slot,r,s,fr(s2*23.7)),from=con?.3:stageOf(slot,r,0,0)[0]
    let h=max(.03,hue-.12*step(.55,.8,ag)*(1-.4*from));const brown=min(1,dry+.25*min(1,max(0,-north*1.4-.1)));if(cold>880)h=max(h,.27+.12*s)
    const level=fr(s4*47)<lerp(flora?.bare?.[0]??0,flora?.bare?.[1]??0,step(700,960,cold))?7:min(6,floor(brown*8)),code=con?0:(level+h*.98)/8*.45
    const alt=slot===0?(flora?.beech??0)>=fr(s1*31.7)?1:0:slot===1?h>=.66?1:0:slot===2&&(flora?.aspen??0)>=fr(s1*31.7)?1:0,[W,H]=SIZES[slot]
    const big=lerp(hash(cx*1.77+5.1,cz*1.77+5.1),fr(s1*91.7+s3*57.3),.65),s5=fr(s1*7.31),s6=fr(s4*91.3),white=slot===3&&fr(s3*61.7)>=.7?1:0
    let scale=(E<820?(con?.76:.66)+(con||slot>1?.6:.8)*pow(big,1.6):lerp(.95,.55,step(820,1150,E))+.2*s2)*tall*(1+.2*white)
    if(tl)scale*=(1-.55*step(tl-200,tl+30,E))*(1-.5*step(tl,tl+90,E))
    const lean=(fr(s3*37.7)-.5)*(con?.05:slot>1?.1:.08),wx=con?slot===4?1.05+.4*s1:.7+.25*s1:slot>1?.62+.5*s1:.42+.3*s1,wy=con?.85+.3*s5:slot>1?.72+.5*s5:.92+.4*s5
    const taper=con?.3*(s5-.5):slot>1?.1+1.1*s6:1.1*s6-.45,bare=code>.0004?level>6?2:fr(s1*37)>(slot===0?.6:slot===1?.5:.36)?1:0:0
    let col=floor(s4*3.999);if(con){col=floor(fr(s4*17.3)*3.999);if(slot===4&&s1>=.50013&&!col)col=1+floor(fr(s4*29.7)*2.999);col+=4*(slot===3?white:s1>=.50013?1:0)}
    const sp=slot<3?slot*2+alt:slot+3+2*white,ti=floor(x/TILE),tj=floor(z/TILE),key=ti+','+tj
    let t=tiles.get(key);if(!t)tiles.set(key,t={x:(ti+.5)*TILE,z:(tj+.5)*TILE,lo:1e9,hi:-1e9,m:[],c:[]})
    t.m.push(W*wx,taper,s1,lean*H, H,wy,0,col+8*sp+128*bare+(s6<.5?1024:0), shade(spot),RING+big*.989,scale,code, x,y,z,1e6)
    t.c.push((con?.68+.5*fr(s4*13.7):.52+.66*fr(s4*13.7))*pale,0,0)
    t.lo=min(t.lo,y);t.hi=max(t.hi,y+(H-.84)*wy*scale)
  }
  return [...tiles.values()].map(({x,z,lo,hi,m,c})=>({x,z,lo,hi,n:c.length/3,M:Float32Array.from(m),C:Float32Array.from(c)}))
}
