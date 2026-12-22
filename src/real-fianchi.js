// The side walls. From a car a village is mostly seen from the side: the long
// flank of a shop, a hall, a barn, for which the map knows no window. Where a
// wall the driver can see has an empty field larger than about four by two
// metres, it gets what such walls collect in eighty years: a few odd windows,
// one of them closed up, a side door with steps and lamp, the stair to the
// flat upstairs, leaders, meters and conduits, a kitchen duct, the cellar
// hatch, gas bottles, bushes, now and then a creeper gone red.
// fianco() decides on the openings first (the same for every level of
// detail); posa() draws the rest once the wall stands.
// Used by real-buildings.js, real-dimora.js and real-luoghi.js.
import {L,C} from './real-casa.js'
import {real,roadPoint} from './route.js'
import {bordo} from './real-viali.js'
import {BROAD,FINE} from './real-siepi.js'
import {ingombra} from './ingombri.js'

const hsh=(x,k)=>{const s=Math.sin(x*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)},TAU=Math.PI*2,lerp=(a,b,t)=>a+(b-a)*t
const sty=(code,col,o={})=>({code,col,paint:0,g:-1e4,e:1e4,seed:0,...o})
const zinco=sty(C.TRIM,[.47,.48,.47]),grigio=sty(C.TRIM,[.4,.41,.4]),ferro=sty(C.DARK,[.035,.035,.036]),scuro=sty(C.DARK,[.02,.02,.021]),cemento=sty(L.CONCRETE,[.92,.9,.86])
const diLegno=c=>c<6||c===L.INSUL||c===C.LOGWALL,diPietra=c=>c>=L.BRICK&&c<=L.GRANITE
// a creeper turns from the light down: wine, crimson, scarlet, orange; olive where it is late
const toni=[[.075,.011,.017],[.125,.011,.012],[.175,.024,.012],[.2,.062,.014]],oliva=[.052,.06,.018],cespi=[[.055,.09,.035],[.07,.1,.04],[.17,.036,.035],[.2,.16,.04],[.05,.075,.045]]

// the largest rectangle (at least 3.4 x 2.05 m) without an opening
export function vuoto(u0,u1,y0,y1,busy){
  const nx=Math.max(1,Math.ceil((u1-u0)/.6)),ny=Math.max(1,Math.ceil((y1-y0)/.5)),dx=(u1-u0)/nx,dy=(y1-y0)/ny,h=new Array(nx).fill(0);let b=null
  for(let j=0;j<ny;j++){
    const y=y0+(j+.5)*dy;for(let i=0;i<nx;i++){const x=u0+(i+.5)*dx;h[i]=busy.some(q=>x>q[0]&&x<q[1]&&y>q[2]&&y<q[3])?0:h[i]+1}
    for(let i=0;i<nx;i++){let m=h[i];for(let k=i;k<nx&&m;k++){m=Math.min(m,h[k]);const w=(k-i+1)*dx,t=m*dy;if(w>=3.4&&t>=2.05&&(!b||w*t>b.A))b={A:w*t,w,h:t}}}
  }
  return b
}
// inside any mapped building (but the one whose outline is given)
let griglia=null
export function dentro(x,z,tranne){
  if(!griglia){griglia=new Map();for(const f of real?.footprints||[]){let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const [x,z] of f.p){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,z);d=Math.max(d,z)}
    for(let i=Math.floor(a/16);i<=Math.floor(b/16);i++)for(let j=Math.floor(c/16);j<=Math.floor(d/16);j++){const k=i+','+j;if(!griglia.has(k))griglia.set(k,[]);griglia.get(k).push(f.p)}}}
  for(const p of griglia.get(Math.floor(x/16)+','+Math.floor(z/16))||[]){if(p===tranne)continue;let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>z)!==(p[j][1]>z)&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;if(c)return true}
  return false
}
// The house next door stands closer than an arm's length: nobody has a window there.
export const cieco=(K,F,h,f)=>[h.u0+.1,(h.u0+h.u1)/2,h.u1-.1].some(u=>{const q=K.at(F,u,.8,0);return dentro(q[0],q[2],f.p)})
// how near the driver comes to the outside of this wall, and which of its ends
// is the street end; null when no one ever sees it
function vista(F,u,len,d){
  const x=F.ox+F.tx*u,z=F.oz+F.tz*u;let r=1e9,s=0
  for(let k=-7;k<=7;k++){const p=roadPoint(d+k*9,0,0),dx=p.x-x,dz=p.z-z,l=Math.hypot(dx,dz);if(dx*F.nx+dz*F.nz<l*.1)continue;if(l<r){r=l;s=dx*F.tx+dz*F.tz}}
  return r<75?{r,street:s<0}:null
}
function cilindro(M,x,z,y0,y1,r0,r1,S,n=9,cap=true){
  const p=(i,r,y)=>[x+Math.cos(TAU*i/n)*r,y,z+Math.sin(TAU*i/n)*r]
  for(let i=0;i<n;i++){const m=TAU*(i+.5)/n;M.face([p(i,r0,y0),p(i+1,r0,y0),p(i+1,r1,y1),p(i,r1,y1)],[i*.1,y0,i*.1+.1,y0,i*.1+.1,y1,i*.1,y1],S,[Math.cos(m),0,Math.sin(m)]);if(cap&&r1>0)M.face([p(i,r1,y1),p(i+1,r1,y1),[x,y1,z]],[0,0,1,0,.5,1],S,[0,1,0])}
}

// o: F frame of the wall, u0..u1 the stretch, floor, top, base; S its style,
// trim its trim colour, B the foundation's style; holes the openings it has;
// piani heights of the upper floors; far; M, X the meshes; K.C the opening
// context; d the road distance; uso 'bottega' | 'capannone' | 'cinema' |
// 'fienile' | 'casa'; piano flat roof (true) or not; occupato [[u0,u1,y0,y1]]
// taken by bays, chimneys, porches; luce(x,y,z,out) a lamp; insegna(M,F,u,y)
// draws a painted board of 3.4 x .9 m; barche boats laid up along the wall;
// scritta(u0,u1,y0,y1) letters painted on the bricks; veranda: this wall may
// have a porch along it; timpano: a gable end; colmo the height of the ridge
// a concrete way up to a gate whose sill stands over the ground: as long as an
// easy slope needs, its cheeks down into the earth
export function scivolo(K,M,F,u,w,floor,S){
  const A=(a,o,y)=>K.at(F,u+a,o,y),g=r=>{const q=A(0,r,0);return K.groundAt(q[0],q[2])??floor};let r=2;while(r<8&&floor-g(r)>.16*r)r+=.5
  const y=g(r);if(Math.max(floor-y,floor-g(1))<.04)return null
  const e=w/2,f=e+.08*r;M.face([A(-e,0,floor),A(e,0,floor),A(f,r,y+.03),A(-f,r,y+.03)],[0,0,w,0,w,r,0,r],S,[0,1,0])
  for(const s of [-1,1])M.face([A(s*e,0,floor),A(s*f,r,y+.03),A(s*f,r,y-.5),A(s*e,0,Math.min(g(.3),y)-.5)],[0,1,r,1,r,.5,0,0],S,[F.tx*s,0,F.tz*s])
  M.face([A(-f,r,y-.5),A(f,r,y-.5),A(f,r,y+.03),A(-f,r,y+.03)],[0,0,w,0,w,.5,0,.5],S,[F.nx,0,F.nz])
  return [A(-e,0,0),A(e,0,0),A(f,r,0),A(-f,r,0)].map(p=>[p[0],p[2]])
}
export function fianco(K,o){
  const {F,u0,u1,floor,top,base,S,holes=[],far,M,X,uso='bottega',piani=[]}=o,hs=holes.slice(),len=u1-u0,niente={holes:hs,posa(){}}
  if(len<3.4||top-floor<2.2||o.d==null)return niente
  const occ=[...holes.map(h=>[h.u0-.3,h.u1+.3,h.v0-.3,h.v1+.35]),...(o.occupato||[])]
  const spoglio=!!vuoto(u0,u1,floor,top,occ);if(!spoglio&&(uso==='casa'||uso==='fienile'||len<5))return niente
  if(uso==='edera'&&far)return niente
  const q=vista(F,(u0+u1)/2,len,o.d);if(!q)return niente
  const seed=hsh(F.ox*.0131+F.oz*.0171+u0,3)*1000,H=i=>hsh(seed,i),wood=diLegno(S.code),stone=diPietra(S.code),metal=S.code===L.METAL||S.code===L.CORR
  const P=t=>q.street?u0+t*len:u1-t*len,dir=q.street?1:-1,c0=(u0+u1)/2
  const T=sty(C.TRIM,o.trim??[.78,.77,.73]),A=(u,out,y)=>K.at(F,u,out,y),suolo=(u,out)=>{const p=A(u,out,0);return K.groundAt(p[0],p[2])??floor-.3}
  const free=(a,b,c,d)=>a>u0+.12&&b<u1-.12&&!occ.some(q=>a<q[1]&&b>q[0]&&c<q[3]&&d>q[2])
  const segna=(a,b,c,d)=>occ.push([a,b,c,d])
  // the free place nearest to t (0 at the street end, 1 at the far end)
  const posto=(t,w,c,d,reach=14)=>{for(let i=0;i<reach;i++){const u=P(t)+(i&1?-1:1)*Math.ceil(i/2)*.4;if(free(u-w/2,u+w/2,c,d)){segna(u-w/2-.06,u+w/2+.06,c,d);return u}}return null}
  // open ground beside the wall, w metres deep: no other building, not the road
  const aperto=(a,b,w)=>{for(let u=a;u<=b+.01;u+=Math.max(.5,(b-a)/6)){const p=A(u,w,0);if(dentro(p[0],p[2]))return false}return true}
  const verde=(u,w)=>{const p=A(u,w,0);return !dentro(p[0],p[2])&&!K.paved(p[0],p[2],.6)}
  const cose=[],g0=suolo(c0,.6),largo=aperto(u0+.4,u1-.4,1.7)

  // ---- openings ----------------------------------------------------------
  const foro=(u,w,v0,h,x)=>{const g={u0:u-w/2,u1:u+w/2,v0,v1:v0+h,...x};hs.push(g);segna(g.u0-.28,g.u1+.28,v0-.28,v0+h+.34);return g}
  // the stair to the flat upstairs: a landing at the upper floor, one flight
  // down along the wall, wood on wood and iron on masonry
  const ys=piani[0]
  // ---- row above row of equal windows ------------------------------------
  // No long wall stays the way it was built. In its first hundred years a stack
  // goes up outside, a stair comes down from the upper floor, a door is cut in,
  // a bath gets its small window and one opening is closed for good.
  const fila=[],lontano=[]
  if(!spoglio&&len>9.5&&(wood||stone)&&/bottega|casa|locanda/.test(uso)){
    const W=hs.filter(h=>h.kind==='win'&&!h.custom&&h.v1-h.v0>.7).sort((a,b)=>a.u0-b.u0)
    if(W.length>5)for(const h of W){const c=fila[fila.length-1];if(c&&h.u0<c.b+.42){c.b=Math.max(c.b,h.u1);c.h.push(h)}else fila.push({a:h.u0,b:h.u1,h:[h]})}
    if(!q.street)fila.reverse()
    if(fila.length>2)spezza()
  }
  function spezza(){
    const n=fila.length,prese=new Set(),zone=[],via=h=>{const i=hs.indexOf(h);if(i>=0)hs.splice(i,1)}
    const sgombra=(a,b,c=-1e9,d=1e9)=>![...(o.occupato||[]),...zone].some(q=>a<q[1]&&b>q[0]&&c<q[3]&&d>q[2])
    // the column of windows nearest to t (0 the street end, 1 the far one), and the middle of the wall between two neighbours
    const colonna=(t,va=()=>true)=>{let b=-1,e=9;for(let i=0;i<n;i++){const d=Math.abs((i+.5)/n-t),c=fila[i];if(prese.has(i)||d>=e||!va({...c,u:(c.a+c.b)/2},i))continue;e=d;b=i}if(b<0)return null;prese.add(b);const c=fila[b];return {...c,u:(c.a+c.b)/2}}
    const fra=i=>dir>0?(fila[i].b+fila[i+1].a)/2:(fila[i].a+fila[i+1].b)/2,su=c=>c.h.filter(h=>ys&&h.v0>ys-.1),giu=c=>c.h.filter(h=>!ys||h.v0<ys-.1)
    // a porch from behind the street corner to about the middle
    if(o.veranda&&wood&&len>13&&n>5){
      const m=Math.max(3,Math.round(n*(.36+.14*H(200)))),a=P(0)+dir*.85,b=fra(m-1),A0=Math.min(a,b),B0=Math.max(a,b),s=A(P(0),0,0),v=Math.min(6,bordo(s[0],s[2]))
      let ok=sgombra(A0,B0,floor,floor+3)&&aperto(A0,B0,3.2);for(let u=A0;u<=B0&&ok;u+=1.4)for(const w of [1,2.5,3.4]){const p=A(u,w,0);if(K.paved(p[0],p[2],.3)||bordo(p[0],p[2])<v)ok=false}
      if(ok){
        for(let i=0;i<m;i++)prese.add(i)
        const c=fila[1+Math.floor(H(201)*(m-2))],du=(c.a+c.b)/2;giu(c).forEach(via);hs.push({u0:du-.48,u1:du+.48,v0:floor,v1:floor+2.1,kind:'door',style:1,col:o.porta})
        zone.push([A0-.3,B0+.3,floor-3,floor+3.4]);cose.push(()=>veranda(A0,B0,du));lontano.push(()=>veranda(A0,B0,du))
      }
    }
    // the stack, where two rooms back to back had a stove each
    if(len>11&&!o.timpano&&H(202)<(n>4?.85:.45)){
      const c=colonna(.62,(c,i)=>i>0&&i<n-1&&sgombra(c.u-.9,c.u+.9));if(c){c.h.forEach(via);zone.push([c.u-1,c.u+1,-1e9,1e9]);cose.push(()=>canna(c.u));lontano.push(()=>canna(c.u))}
    }
    // the second way out: a flight on posts along the wall, or an iron fire escape
    if(ys&&largo&&ys-g0>2.2&&ys-g0<5.6&&H(203)<(n>4?.9:.75)){
      const gr=Math.round((ys-g0)/.195),run=gr*.25,ferrea=stone&&H(204)<.62,piede=u=>u-dir*(.8+run)
      const c=colonna(ferrea?.35:o.veranda?.86:.45,(c,i)=>su(c).length&&(ferrea?sgombra(c.a-.6,c.b+.6,ys-1,ys+1.2):(dir>0?c.u-u0:u1-c.u)>run+1.5&&sgombra(Math.min(piede(c.u),c.u-.8)-.1,Math.max(piede(c.u),c.u+.8)+.1,floor-1,ys+2.4)))
      if(c&&ferrea){const w=Math.max(2.7,c.b-c.a+.9);zone.push([c.u-w/2-.1,c.u+w/2+.1,ys-1,ys+1.1]);cose.push(()=>scappa(c.u,w))}
      else if(c){
        const w=su(c),land=(w[0].u0+w[0].u1)/2,foot=piede(land),e=land-dir*.8,y1=suolo(foot,.6);w.forEach(via)
        hs.push({u0:land-.46,u1:land+.46,v0:ys,v1:ys+2.04,kind:'door',style:1,col:o.porta})
        for(const h of hs.slice()){if(ys&&h.v0>ys-.1)continue;const t=((h.u0+h.u1)/2-e)/(foot-e),y=ys-(ys-y1)*t;if(t>-.1&&t<1.1&&y>h.v0-.35&&y<h.v1+.75)via(h)} // the flight would run across them
        zone.push([Math.min(land-.8,foot)-.1,Math.max(land+.8,foot)+.1,g0-1,ys+.9]);cose.push(()=>scala(land,foot,ys,y1,gr))
      }
    }
    // baths
    if(n>4)for(let k=0;k<(n>9?2:1);k++){const c=colonna(k?.75+.2*H(205):.2+.4*H(205));if(c)for(const f of [su(c),giu(c)])f.forEach((h,i)=>{if(i){via(h);return}const w=Math.min(.31,(h.u1-h.u0)/2);h.u0=c.u-w;h.u1=c.u+w;h.v0+=(h.v1-h.v0)*.42;h.shutter=null;h.style=0})}
    const nudo=h=>h.kind==='win'&&!h.custom&&h.v1-h.v0>1.1&&!zone.some(q=>h.u0<q[1]&&h.u1>q[0]&&h.v0<q[3]&&h.v1>q[2])
    if(stone){const l=hs.filter(nudo);if(l.length>4&&H(206)<.85){const h=l[Math.floor(H(207)*l.length)];h.custom=murata;h.shutter=null;if(H(208)<.35)for(const g of l)if(g!==h&&Math.abs(g.u0-h.u0)<1.6&&Math.abs(g.v0-h.v0)<.1)g.custom=murata}}
    {const l=hs.filter(h=>nudo(h)&&(h.style??0)<4&&h.v0>(ys??floor)-.1);for(let i=0;i<(n>6?3:n>3?2:1)&&l.length;i++)l[Math.floor(H(209+i)*l.length)].ac=true}
    // leaders from the eave between the columns
    if(!o.piano&&!o.timpano&&uso==='locanda')for(let i=1,m=Math.max(1,Math.round(len/8.5));i<=m;i++){const k=Math.round(i*n/m)-1,u=k<n-1?fra(k):P(1)-dir*.24;if(sgombra(u-.12,u+.12,floor-.3,top-.2)){zone.push([u-.14,u+.14,-1e9,1e9]);cose.push(()=>pluviale(u))}}
    // what the firm of 1910 had painted on its bricks, toward the street
    if(S.code===L.BRICK&&o.scritta&&H(212)<.7){
      const y0=Math.max(floor+2.1,...hs.filter(h=>!ys||h.v0<ys-.1).map(h=>h.v1))+.34,y1=Math.min(top-.3,...hs.filter(h=>ys&&h.v0>ys-.1).map(h=>h.v0-.16)),h=Math.min(1.25,y1-y0);let best=null,u=u0+.4
      if(h>.72){for(const q of [...[...(o.occupato||[]),...zone].filter(q=>q[2]<y0+h&&q[3]>y0).sort((a,b)=>a[0]-b[0]),[u1-.4,1e9]]){if(q[0]-u>(best?best[1]-best[0]:4))best=[u,q[0]];u=Math.max(u,q[1])}
        if(best){const w=Math.min(best[1]-best[0],h*9),c=dir>0?best[0]+w/2:best[1]-w/2;zone.push([c-w/2,c+w/2,y0,y0+h]);cose.push(()=>o.scritta(c-w/2,c+w/2,y0,y0+h))}}
    }
    // mended brickwork
    if(S.code===L.BRICK)for(let i=0;i<3;i++)for(let j=0;j<6;j++){
      const w=1+1.4*H(214+i),h=.6+.9*H(218+i),u=P(.06+.88*hsh(seed+j,222+i)),y=lerp(floor+.1,top-h-.4,hsh(seed+j,226+i));if(u-w/2<u0+.4||u+w/2>u1-.4||!sgombra(u-w/2-.25,u+w/2+.25,y,y+h)||hs.some(k=>u-w/2-.2<k.u1+.12&&u+w/2+.2>k.u0-.12&&y<k.v1+.3&&y+h>k.v0-.14))continue
      zone.push([u-w/2-.2,u+w/2+.2,y,y+h]);cose.push(()=>toppa(u,w,y,h,i));zone.pop();break}
    occ.length=0;occ.push(...hs.map(h=>[h.u0-.3,h.u1+.3,h.v0-.3,h.v1+.35]),...(o.occupato||[]),...zone)
  }
  // a covered walk along the side of an inn: deck, posts, rail, a low roof
  function veranda(a,b,du){
    const D=2.3,R={...(o.tetto??sty(L.SLATE,[.2,.19,.18],{paint:1})),g:-1e4,e:1e4},yt=floor+2.64,ya=floor+3.28,w=b-a,m=Math.max(3,Math.round(w/2.5)),px=i=>a+.12+(w-.24)*i/m,y=floor-.03
    const yg=Math.min(...[a,(a+b)/2,b].map(u=>suolo(u,D))),Z=sty(L.LUMBER,[.5,.46,.41],{seed:6})
    K.box(M,F,a,b,0,D,y-.14,y,Z,'flrt');if(y-yg>.34)K.box(M,F,a+.05,b-.05,.1,D-.07,yg-.3,y-.14,sty(C.LATTICE,T.col),'flr')
    M.face([A(a-.28,0,ya),A(b+.28,0,ya),A(b+.28,D+.34,yt+.1),A(a-.28,D+.34,yt+.1)],[0,2.75,w+.56,2.75,w+.56,0,0,0],R,[F.nx*.3,1,F.nz*.3])
    M.face([A(a-.28,0,yt),A(b+.28,0,yt),A(b+.28,D+.34,yt),A(a-.28,D+.34,yt)],[0,0,w,0,w,D,0,D],sty(C.TRIM,[.36,.47,.49]),[0,-1,0]) // the ceiling is sky blue, against the wasps
    K.box(M,F,a-.28,b+.28,D+.32,D+.36,yt-.05,yt+.13,T,'flrd');for(const [x,e] of [[a-.28,-1],[b+.28,1]])M.face([A(x,0,yt),A(x,D+.34,yt),A(x,D+.34,yt+.1),A(x,0,ya)],[0,0,D,0,D,.1,0,.64],T,[F.tx*e,0,F.tz*e])
    K.box(M,F,a,b,D-.19,D-.06,yt-.24,yt,T,'fbd')
    for(let i=0;i<=m;i++){const x=px(i);K.box(M,F,x-.06,x+.06,D-.185,D-.065,y,yt-.24,T,'fblr');if(!far&&X){K.box(X,F,x-.095,x+.095,D-.22,D-.03,y,y+.2,T,'fblrt');K.box(X,F,x-.09,x+.09,D-.215,D-.035,yt-.34,yt-.24,T,'fblrd');for(const s of [-1,1])if(x+s*.42>a&&x+s*.42<b)K.beam(X,A(x+s*.05,D-.125,yt-.66),A(x+s*.42,D-.125,yt-.26),.05,T,.07)}}
    if(far)return
    let sc=0;for(let i=0;i<m;i++)if(Math.abs((px(i)+px(i+1))/2-du)<Math.abs((px(sc)+px(sc+1))/2-du))sc=i
    for(let i=0;i<m;i++){if(i===sc)continue;const p=px(i)+.06,r=px(i+1)-.06;K.box(M,F,p,r,D-.16,D-.09,y+.82,y+.88,T,'fbtd');K.box(M,F,p,r,D-.15,D-.1,y+.1,y+.15,T,'fbt');if(X)for(let x=p+.1;x<r-.04;x+=.13)K.box(X,F,x-.017,x+.017,D-.142,D-.108,y+.15,y+.82,T,'fblr')}
    for(const x of [px(0),px(m)]){K.box(M,F,x-.03,x+.03,.04,D-.19,y+.82,y+.88,T,'lrt');K.box(M,F,x-.025,x+.025,.04,D-.19,y+.1,y+.15,T,'lrt');if(X)for(let p=.16;p<D-.22;p+=.13)K.box(X,F,x-.017,x+.017,p-.017,p+.017,y+.15,y+.82,T,'fblr')}
    const c=(px(sc)+px(sc+1))/2;K.steps(M,F,c,Math.min(1.7,px(sc+1)-px(sc)-.2),D,y,suolo(c,D+.8),Z,T.col,{X,room:9})
    if(X){const W=sty(C.TRIM,H(240)<.5?T.col:[.05,.1,.07]);for(let i=0;i<m;i++)if(i!==sc&&hsh(seed+i,5)>.3)for(const e of [-.45,.45]){const u=(px(i)+px(i+1))/2+e,p=.85
      K.box(X,F,u-.27,u+.27,p-.24,p+.26,y+.38,y+.42,W,'flrtd');K.box(X,F,u-.27,u+.27,p-.3,p-.26,y+.42,y+1.1,W,'fblrt');for(const k of [-.27,.24]){K.box(X,F,u+k,u+k+.03,p-.42,p+.42,y+.02,y+.06,W,'flrt');K.box(X,F,u+k,u+k+.04,p-.24,p+.3,y+.6,y+.64,W,'flrtd');for(const l of [-.22,.24])K.box(X,F,u+k,u+k+.035,p+l-.02,p+l+.02,y+.06,y+.6,W,'fblr')}}
      K.box(X,F,du-.11,du+.11,D*.5-.11,D*.5+.11,yt-.2,yt-.01,sty(C.LAMP,[1,1,1]),'fblrd')}
    o.luce?.(...A(du,D*.5,yt-.25))
  }
  // a stack outside the wall: broad below, shoulders over the ground floor, corbelled head and clay pots above the roof
  function canna(u){
    const B=stone?{...S,seed:(S.seed+40)%200}:sty(L.BRICK,[1,.9,.85],{g:g0,e:top+3}),y1=(ys??floor+2.95)-.4,y2=y1+.6,w=.72,v=.45,d=.58,e=.44,yt=o.piano?top+(o.parapetto??.5)+1.1:Math.min((o.colmo??1e9)+.6,top+3.2)
    K.box(M,F,u-w,u+w,0,d,g0-.6,y1,B,'flr')
    M.face([A(u-w,d,y1),A(u+w,d,y1),A(u+v,e,y2),A(u-v,e,y2)],[-w,y1,w,y1,v,y2,-v,y2],B,[F.nx,.6,F.nz]);for(const s of [-1,1])M.face([A(u+s*w,0,y1),A(u+s*w,d,y1),A(u+s*v,e,y2),A(u+s*v,0,y2)],[0,y1,d,y1,e,y2,0,y2],B,[F.tx*s,1,F.tz*s])
    K.box(M,F,u-v,u+v,0,e,y2,yt,B,'fblr');K.box(M,F,u-v-.05,u+v+.05,-.05,e+.05,yt,yt+.1,B,'fblrtd');K.box(M,F,u-v-.1,u+v+.1,-.1,e+.1,yt+.1,yt+.2,B,'fblrd');K.box(M,F,u-v-.12,u+v+.12,-.12,e+.12,yt+.2,yt+.28,cemento,'fblrtd')
    if(far)return
    const p=sty(C.TRIM,[.36,.15,.085]);for(const s of [-.22,.22]){const c=A(u+s,e/2,0);cilindro(M,c[0],c[2],yt+.28,yt+.66,.125,.105,p,8,false);cilindro(M,c[0],c[2],yt+.62,yt+.7,.14,.14,p,8)}
    if(X&&!o.piano)K.beam(X,A(u,.02,yt-.5),A(u,-2.4,yt-1.1),.025,ferro)
  }
  // an iron fire escape: a landing on brackets before the upper windows, a
  // ladder to the roof, the drop stair that ends out of reach
  function scappa(u,w){
    const R=ferro,a=u-w/2,b=u+w/2,d=1,y=ys+.06,hr=.98,g=suolo(u,1),dh=y-g-2.15,run=dh*.66,s=dh>.8?[dir,-dir].find(s=>{const x=(s>0?b:a)+s*run;return x>u0+.2&&x<u1-.2}):null,x0=s>0?b:a,x1=x0+(s||0)*run
    K.box(M,F,a,b,.05,d,y-.045,y,R,'flrtd')
    for(const x of [a+.2,u,b-.2]){K.beam(M,A(x,.02,y-.8),A(x,d-.1,y-.06),.04,R);K.beam(M,A(x,.02,y-.08),A(x,d-.02,y-.08),.045,R)}
    for(const x of [a,u,b])K.box(M,F,x-.018,x+.018,d-.036,d,y,y+hr,R,'fblr')
    for(const h of [.5,hr]){K.beam(M,A(a,d-.018,y+h),A(b,d-.018,y+h),.03,R);for(const x of [a,b])if(!s||x!==x0)K.beam(M,A(x,.03,y+h),A(x,d-.018,y+h),.03,R)}
    if(X)for(let x=a+.13;x<b-.05;x+=.13)K.box(X,F,x-.008,x+.008,d-.026,d-.01,y,y+hr,R,'fblr')
    if(s){
      for(const p of [.32,.88]){K.beam(M,A(x0,p,y-.05),A(x1,p,y-dh),.035,R,.13);K.beam(M,A(x0,p,y+.88),A(x1,p,y-dh+.88),.028,R);K.box(M,F,x1-.016,x1+.016,p-.016,p+.016,y-dh,y-dh+.88,R,'fblr')}
      for(let i=1,m=Math.round(dh/.21);i<=m;i++){const x=x0+(x1-x0)*(i-.5)/m,h=y-dh*i/m+.03;K.box(M,F,x-.09,x+.09,.33,.87,h-.03,h,R,'ftd'+(s>0?'r':'l'))}
    }
    const x=(s>0?a:b)-(s>0?-1:1)*.36;for(const e of [-.19,.19])K.box(M,F,x+e-.014,x+e+.014,.13,.16,y,yTop+.85,R,'fblr');if(X)for(let h=y+.3;h<yTop+.7;h+=.3)K.beam(X,A(x-.19,.145,h),A(x+.19,.145,h),.02,R)
  }
  // bricks of another batch, toothed into the old courses
  function toppa(u,w,y,h,k){
    const r=Math.max(3,Math.round(h/.225)),c=[[1.2,1.04,.92],[.76,.74,.78],[1.02,.82,.74]][k%3],Z={...S,col:S.col.map((v,i)=>Math.min(1,v*c[i]*.92)),seed:(S.seed+60)%200}
    for(let i=0;i<r;i++){const a=u-w/2-.1*Math.floor(3*hsh(seed+i,31+k)),b=u+w/2+.1*Math.floor(3*hsh(seed+i,41+k)),p=y+i*h/r,q=p+h/r,o=.01+.005*(k%4);M.face([A(a,o,p),A(b,o,p),A(b,o,q),A(a,o,q)],[a,p,b,p,b,q,a,q],Z,[F.nx,0,F.nz])}
  }
  if(spoglio&&uso!=='edera'&&ys&&largo&&/bottega|casa|locanda/.test(uso)&&len>8&&H(1)<(uso==='casa'?.3:.55)&&(wood||stone)){
    const rise=ys-g0,n=Math.round(rise/.195),run=n*.25,need=run+2.2
    if(need<len-.7&&n>8&&n<30){
      const a=Math.min(.94,Math.max((need+.4)/len,.5+.4*H(2))),land=P(a)-dir*.85,foot=land-dir*(.8+run)
      if(free(land-.75,land+.75,ys-.1,ys+2.3)){
        const y1=suolo(foot,.6);foro(land,.92,ys,2.04,{kind:'door',style:1,col:o.porta})
        segna(Math.min(land-dir*.8,foot)-.1,Math.max(land+dir*.8,foot)+.1,g0-1,ys+.9)
        cose.push(()=>scala(land,foot,ys,y1,n))
      }
    }
  }
  if(!spoglio){}
  else if(uso==='capannone'){
    // a man door, an overhead door where the wall is long
    if(len>13&&top-floor>3.5){const u=posto(.62,3.4,floor-.1,floor+3.3);if(u!=null&&aperto(u-1.6,u+1.6,4)){hs.push({u0:u-1.5,u1:u+1.5,v0:floor,v1:floor+Math.min(3,top-floor-.5),kind:'garage',style:2,col:[.66,.67,.65]});cose.push(()=>faro(u,floor+Math.min(3,top-floor-.5)+.35),()=>rampa(u,3.2))}}
    const u=posto(.3,1.3,floor-.1,floor+2.4);if(u!=null){hs.push({u0:u-.47,u1:u+.47,v0:floor,v1:floor+2.05,kind:'door',style:H(4)<.5?1:0,col:o.porta??[.55,.56,.55]});cose.push(()=>faro(u,floor+2.5),()=>gradini(u))}
  }else if(uso==='cinema'){
    const u=posto(.7,2.3,floor-.1,floor+2.6);if(u!=null){hs.push({u0:u-.92,u1:u+.92,v0:floor,v1:floor+2.1,kind:'door',style:0,col:o.porta??[.2,.05,.04]});cose.push(()=>faro(u,floor+2.6),()=>gradini(u,2.3))}
  }else if(uso==='fienile'){
    for(const t of [.22,.5,.78])if(H(5+t*10)<.75&&len>4){const u=posto(t,.95,floor+1.1,floor+2.2);if(u!=null)hs.push({u0:u-.36,u1:u+.36,v0:floor+1.25,v1:floor+2,kind:'win',style:3})}
    if(H(9)<.6){const u=posto(.62,1.2,floor-.1,floor+2.2);if(u!=null)hs.push({u0:u-.45,u1:u+.45,v0:floor,v1:floor+1.98,kind:'barn',style:3,col:S.paint?S.col:[.42,.36,.3]})}
  }else{
    const casa=uso==='casa',pt=floor+Math.min(2.62,(ys??top)-floor-.28)
    // the side door of a shop
    if(!casa&&H(6)<.72&&len>6){const u=posto(.42+.35*H(7),1.35,floor-.1,floor+2.45);if(u!=null){hs.push({u0:u-.46,u1:u+.46,v0:floor,v1:floor+2.05,kind:'door',style:H(8)<.5?1:0,col:o.porta??[.24,.25,.25]});cose.push(()=>gradini(u),()=>H(9)<.6?tettuccio(u,floor+2.42):faro(u,floor+2.45))}}
    // ground floor: storeroom lights high up, or plain sashes; one closed up.
    // Where the storey has windows already, a new one is made after them: same size, same height
    const modello=(a,b)=>holes.find(h=>h.kind==='win'&&!h.custom&&h.v0>a&&h.v0<b&&h.v1-h.v0>.7),M0=modello(floor-.1,(ys??top)-.6)
    const alto=!casa&&!M0&&H(10)<.4,w=M0?M0.u1-M0.u0:alto?.95:casa?.78:.9,h=M0?M0.v1-M0.v0:alto?.62:casa?1.25:1.5,sill=M0?M0.v0-floor:pt-h-(alto?.12:.05)-floor,n=Math.max(1,Math.round(len/(alto?3.4:3.7))),blind=stone?Math.floor(H(11)*n*1.6):-1 // (on boards a closed window looks like a frame without glass)
   
    for(let i=0;i<n;i++){
      if(H(20+i)<.16)continue
      const u=posto((i+.5)/n,w+.55,floor+sill-.25,floor+sill+h+.3,5);if(u==null)continue
      const g={u0:u-w/2,u1:u+w/2,v0:floor+sill,v1:floor+sill+h,kind:'win',style:alto?3:M0?.style??o.finestra??1,sash:o.sash,hood:M0?.hood,shutter:M0?.shutter}
      if(i===blind&&!alto)g.custom=murata;hs.push(g)
    }
    // upper floors that came without
    for(const y of piani){const m=Math.max(1,Math.round(len/3.5)),M1=modello(y-.1,y+1.7),v0=M1?M1.v0:y+.68,v1=M1?M1.v1:y+2.15,e=M1?(M1.u1-M1.u0)/2:.43;for(let i=0;i<m;i++){if(H(40+i+y%7)<.12)continue
      const u=posto((i+.5)/m,2*e+.54,v0-.23,v1+.35,4);if(u!=null)hs.push({u0:u-e,u1:u+e,v0,v1,kind:'win',style:M1?.style??o.finestra??1,sash:o.sash,ac:H(60+i)<.2,trim:o.trim,hood:M1?.hood,shutter:M1?.shutter})}}
  }
  if(far)return {holes:hs,posa(){for(const f of lontano)f()}}

  // ---- the pieces --------------------------------------------------------
  // a window closed with the wall's own stuff; its frame stays
  function murata(M,F,h,S,ctx){
    if(ctx.far)return
    const d=.05,W=stone?{...S,col:S.col.map(c=>c*.86),seed:(S.seed+90)%255}:sty(L.SHIP,S.col.map(c=>c*.9),{paint:1,seed:S.seed}),J=stone?S:T,N=[F.nx,0,F.nz],b=K.box
    M.face([K.at(F,h.u0,-d,h.v0),K.at(F,h.u1,-d,h.v0),K.at(F,h.u1,-d,h.v1),K.at(F,h.u0,-d,h.v1)],[h.u0+.4,h.v0,h.u1+.4,h.v0,h.u1+.4,h.v1,h.u0+.4,h.v1],W,N)
    for(const [u,s] of [[h.u0,1],[h.u1,-1]])M.face([K.at(F,u,0,h.v0),K.at(F,u,-d,h.v0),K.at(F,u,-d,h.v1),K.at(F,u,0,h.v1)],[0,h.v0,d,h.v0,d,h.v1,0,h.v1],J,[F.tx*s,0,F.tz*s])
    M.face([K.at(F,h.u0,0,h.v1),K.at(F,h.u1,0,h.v1),K.at(F,h.u1,-d,h.v1),K.at(F,h.u0,-d,h.v1)],[0,0,1,0,1,d,0,d],J,[0,-1,0])
    if(stone){b(M,F,h.u0-.1,h.u1+.1,0,.03,h.v1,h.v1+.22,cemento,'flrtd');b(M,F,h.u0-.08,h.u1+.08,-d,.07,h.v0-.09,h.v0,cemento,'flrtd')}
    else{b(M,F,h.u0-.1,h.u0,0,.028,h.v0-.02,h.v1,T,'flr');b(M,F,h.u1,h.u1+.1,0,.028,h.v0-.02,h.v1,T,'flr');b(M,F,h.u0-.13,h.u1+.13,0,.048,h.v1,h.v1+.14,T,'flrtd');b(M,F,h.u0-.14,h.u1+.14,-d,.065,h.v0-.05,h.v0,T,'flrtd')}
  }
  function scala(land,foot,ys,yg,n){
    const iron=stone,R=iron?ferro:H(12)<.5?sty(L.LUMBER,[.52,.47,.41]):T,D=iron?ferro:sty(L.LUMBER,[.5,.45,.39]),w=1.06,e=land-dir*.8,rise=ys-yg,step=rise/n,go=Math.abs(foot-e)/n,s=-dir
    const a=Math.min(land-.8,land+.8),b=a+1.6
    K.box(M,F,a,b,.02,w,ys-.05,ys-.01,D,'flrtd');K.box(M,F,a,b,w-.05,w,ys-.24,ys-.05,R,'fbd');for(const u of [a,b-.05])K.box(M,F,u,u+.05,.02,w,ys-.24,ys-.05,R,'lrd')
    // posts to the ground under the landing's outer corners, a brace each
    for(const u of [a+.05,b-.05]){const y=suolo(u,w);K.box(M,F,u-.05,u+.05,w-.1,w,y-.3,ys-.24,R,'fblr');K.beam(M,A(u,w-.05,ys-1),A(u,.03,ys-.26),.06,R)}
    if(n>14){const u=lerp(e,foot,.5),y=suolo(u,w);for(const p of [w-.05])K.box(M,F,u-.05,u+.05,p-.05,p+.05,y-.3,lerp(ys,yg,.5)-.12,R,'fblr')}
    for(const p of [.06,w-.03])K.beam(M,A(e,p,ys-.17),A(foot,p,yg-.02),iron?.02:.05,R,.26)
    for(let i=1;i<n;i++){const u=e+s*go*(i-.5),y=ys-step*i;K.box(M,F,u-go*.56,u+go*.56,.08,w-.05,y-.04,y,D,'ftd'+(s>0?'r':'l'))}
    // rails: up the flight and round the landing
    const o1=w-.03,hr=.94,end=land+dir*.8;K.beam(M,A(e,o1,ys+hr),A(foot,o1,yg+hr),.05,R,.07);K.beam(M,A(e,o1,ys+hr),A(end,o1,ys+hr),.05,R,.07);K.beam(M,A(end,o1,ys+hr),A(end,.05,ys+hr),.05,R,.07)
    for(const [u,y] of [[e,ys],[end,ys],[foot,yg],[lerp(e,foot,.5),lerp(ys,yg,.5)]])K.box(M,F,u-.045,u+.045,o1-.045,o1+.045,y-.2,y+hr+.06,R,'fblrt')
    if(X){
      K.beam(X,A(e,o1,ys+.1),A(end,o1,ys+.1),.04,R);const m=Math.round(1.6/.15);for(let i=1;i<m;i++){const u=lerp(e,end,i/m);K.box(X,F,u-.016,u+.016,o1-.016,o1+.016,ys+.1,ys+hr,R,'fblr')}
      const v=Math.round(Math.abs(foot-e)/.16);for(let i=1;i<v;i++){const u=lerp(e,foot,i/v),y=lerp(ys,yg,i/v);K.box(X,F,u-.016,u+.016,o1-.016,o1+.016,y+.04,y+hr,R,'fblr')}
      for(let i=1;i<7;i++){const p=lerp(.05,o1,i/7);K.box(X,F,end-.016,end+.016,p-.016,p+.016,ys,ys+hr,R,'fblr')}
    }
    tettuccio(land,ys+2.4)
    // what stands under it
    if(X&&verde(land,.6)){const u=lerp(e,foot,.22);bidone(u,.55);bidone(u-dir*.72,.55)}
  }
  function bidone(u,p){const y=suolo(u,p),c=[[.05,.13,.08],[.04,.09,.2],[.09,.09,.095],[.16,.17,.17]][Math.floor(hsh(u,7)*4)],B=sty(C.TRIM,c);K.box(X,F,u-.27,u+.27,p-.3,p+.3,y+.05,y+.95,B,'fblr');K.box(X,F,u-.31,u+.31,p-.35,p+.35,y+.95,y+1.03,{...B,neve:y+1.03},'fblrtd');for(const e of [-.24,.24])cilindro(X,A(u+e,p-.24,0)[0],A(u+e,p-.24,0)[2],y,y+.16,.09,.09,scuro,7)}
  function tettuccio(u,y){
    const p=[[0,y+.42],[.86,y]],R=o.tetto??sty(L.SLATE,[.2,.19,.18],{paint:1}),w=.82
    M.face([A(u-w,0,p[0][1]),A(u+w,0,p[0][1]),A(u+w,p[1][0],p[1][1]),A(u-w,p[1][0],p[1][1])],[0,1,2*w,1,2*w,0,0,0],{...R,g:-1e4,e:1e4},[F.nx*.4,1,F.nz*.4]);M.face([A(u-w,0,p[0][1]-.07),A(u+w,0,p[0][1]-.07),A(u+w,.84,y-.07),A(u-w,.84,y-.07)],[0,1,2*w,1,2*w,0,0,0],T,[0,-1,0])
    K.box(M,F,u-w,u+w,.83,.87,y-.1,y+.01,T,'flrd');for(const e of [-1,1]){const x=u+e*(w-.02);M.face([A(x,0,y-.07),A(x,.86,y-.07),A(x,.86,y),A(x,0,p[0][1])],[0,0,.86,0,.86,.1,0,.42],T,[F.tx*e,0,F.tz*e]);K.beam(M,A(x-e*.05,.03,y-.62),A(x-e*.05,.7,y-.08),.07,T);K.box(M,F,x-e*.05-.04,x-e*.05+.04,0,.06,y-.72,y-.05,T,'flrd')}
    if(X){K.box(X,F,u+.62,u+.74,.0,.12,y-.62,y-.38,sty(C.LAMP,[1,1,1]),'flrd');K.box(X,F,u+.6,u+.76,0,.15,y-.38,y-.34,ferro,'flrtd')}
    o.luce?.(...A(u+.68,.2,y-.5))
  }
  function gradini(u,w=1.3){const y=floor-.03,g=suolo(u,1),Z=wood?sty(L.LUMBER,[.5,.45,.39]):cemento;if(y-g<.14){K.box(M,F,u-w/2,u+w/2,0,1,g-.2,g+.05,cemento,'flrt');return}K.box(M,F,u-w/2,u+w/2,0,.95,g-.6,y,Z,'flrt');K.steps(M,F,u,w,.95,y,g,Z,wood?[.7,.69,.65]:[.07,.07,.07],{X,room:6})}
  function rampa(u,w){scivolo(K,M,F,u,w,floor,cemento)}
  function faro(u,y){if(X){K.box(X,F,u-.17,u+.17,0,.15,y,y+.2,ferro,'flrt');K.box(X,F,u-.14,u+.14,.02,.14,y-.015,y,sty(C.LAMP,[1,1,1]),'d')}o.luce?.(...A(u,.25,y-.05))}

  // ---- the fittings, drawn after the wall ---------------------------------
  const yTop=top+(o.piano?(o.parapetto??.5):-.12),pluviale=u=>{
    const Z=wood&&H(13)<.7?T:zinco,g=suolo(u,.15)
    if(o.piano){K.box(M,F,u-.16,u+.16,0,.19,top-.12,top+.16,Z,'flrtd');K.box(M,F,u-.11,u+.11,0,.13,top-.24,top-.12,Z,'flrd')}
    K.box(M,F,u-.05,u+.05,.015,.1,g+.16,o.piano?top-.2:yTop,Z,'flr');K.beam(M,A(u,.05,g+.2),A(u,.3,g+.07),.1,Z,.07)
    if(X)for(let y=g+1;y<top-.4;y+=1.75)K.box(X,F,u-.08,u+.08,0,.108,y,y+.045,Z,'flrtd')
  }
  const contatori=()=>{
    const n=piani.length&&uso!=='casa'?2+Math.floor(H(15)*2):1,w=n*.36+.7,u=posto(.66,w+.5,floor+.4,floor+2.3,26);if(u==null||!X)return
    const a=u-w/2+.12
    for(let i=0;i<n;i++){const x=a+.17+i*.36;K.box(X,F,x-.14,x+.14,0,.12,floor+.95,floor+1.42,grigio,'flrtd');const y=floor+1.22,m=8;for(let k=0;k<m;k++){const p=TAU*k/m,q=TAU*(k+1)/m,v=(t,r,out)=>A(x+Math.cos(t)*r,.12+out,y+Math.sin(t)*r);X.face([v(p,.09,0),v(q,.09,0),v(q,.08,.09),v(p,.08,.09)],[0,0,.1,0,.1,.1,0,.1],grigio,[F.tx*Math.cos((p+q)/2),Math.sin((p+q)/2),F.tz*Math.cos((p+q)/2)]);X.face([A(x,.215,y),v(p,.08,.09),v(q,.08,.09)],[0,0,1,0,1,1],sty(C.DARK,[.1,.11,.12]),[F.nx,0,F.nz])}}
    const b=a+n*.36+.22;K.box(X,F,b-.17,b+.17,0,.16,floor+.8,floor+1.5,sty(C.TRIM,[.34,.35,.35]),'flrtd');K.box(X,F,a,b,0,.07,floor+.86,floor+.92,zinco,'ftd')
    // the mast up past the eave, its cable drop; a conduit along the wall
    // (on a gable end the wall goes on above the eaves: there the mast ends on it, under the rake)
    const alto=!hs.some(h=>b+.2>h.u0-.12&&b-.2<h.u1+.12&&h.v1>floor+1.5)&&free(b-.02,b+.02,floor+2.4,top-.3),sale=alto||free(b-.05,b+.05,floor+1.5,floor+2.62),ym=o.timpano&&!o.piano?top+.1:yTop+.5
    if(alto){K.box(X,F,b-.03,b+.03,.01,.07,floor+1.5,ym,zinco,'flr');K.beam(X,A(b,.04,ym),A(b,.24,ym-.08),.075,zinco)}
    else K.box(X,F,b-.03,b+.03,.01,.07,suolo(b,.1)-.1,floor+.8,zinco,'flr') // a window above: the service comes out of the ground
    const y=floor+2.55,e=u+dir*Math.min(5,len*.45);if(len>7&&sale&&free(Math.min(u,e),Math.max(u,e),y-.03,y+.03)){if(!alto)K.box(X,F,b-.015,b+.015,0,.03,floor+1.5,y+.03,zinco,'flr');K.box(X,F,Math.min(b,e),Math.max(b,e),0,.03,y,y+.03,zinco,'ftd');K.box(X,F,e-.06,e+.06,0,.08,y-.05,y+.09,grigio,'flrtd')}
  }
  const gas=()=>{const u=posto(.8,1.1,floor-.6,floor+1.35,22);if(u==null||!X)return;const g=suolo(u,.3),G=sty(C.TRIM,[.44,.45,.43]),y=Math.max(g+.35,floor-.3);K.box(X,F,u-.17,u+.17,.1,.32,y,y+.3,G,'fblrtd');K.box(X,F,u-.12,u+.12,.32,.34,y+.14,y+.25,sty(C.TRIM,[.7,.7,.67]),'f');for(const e of [-.1,.1])K.box(X,F,u+e-.02,u+e+.02,.18,.22,e<0?g-.05:y+.3,e<0?y:y+.62,G,'fblr');cilindro(X,A(u-.3,.2,0)[0],A(u-.3,.2,0)[2],y+.32,y+.44,.09,.09,G,8);K.box(X,F,u-.32,u+.12,.18,.22,y+.36,y+.4,G,'ftbd');K.beam(X,A(u+.1,.2,y+.62),A(u+.1,0,y+.62),.04,G)
    if(K.paved(...(p=>[p[0],p[2]])(A(u,1,0)),0))for(const e of [-.55,.55])cilindro(X,A(u+e,.7,0)[0],A(u+e,.7,0)[2],g-.1,g+1,.07,.07,sty(C.TRIM,[.62,.45,.04]),8)}
  // the duct of a kitchen hood: out of the wall over the range, straight up the bare wall and well over the eave.
  // Not on a gable end (it would have to pierce the rake), and only where a kitchen is.
  const condotto=()=>{if(o.timpano&&!o.piano||!o.cucina)return;const y=floor+2.5,u=posto(.72,1.5,y-.4,top-.1,18);if(u==null)return;const Z=sty(C.TRIM,[.45,.46,.455],{seed:3}),yt=yTop+(o.piano?.75:1.15);K.box(M,F,u-.24,u+.24,.1,.46,y,yt,Z,'fblrd');K.box(M,F,u-.24,u+.24,0,.1,y,y+.5,Z,'lrtd');K.box(M,F,u-.3,u+.3,.04,.52,yt+.12,yt+.17,zinco,'fblrtd');K.box(M,F,u-.2,u+.2,.14,.42,yt,yt+.12,scuro,'fblr');if(X)for(let h=y+.9;h<yt;h+=1.15)K.box(X,F,u-.27,u+.27,.07,.49,h,h+.045,zinco,'fblrtd')}
  const bocchetta=(t,k)=>{const u=posto(t,1.1,floor+1.9,floor+2.7);if(u==null||!X)return;const y=floor+2.05,w=.26+.1*H(70+k);K.box(X,F,u-w,u+w,0,.035,y,y+.46,T,'flrtd');X.face([A(u-w+.05,.04,y+.05),A(u+w-.05,.04,y+.05),A(u+w-.05,.04,y+.41),A(u-w+.05,.04,y+.41)],[0,0,w*2,0,w*2,.36,0,.36],sty(C.SHUTTER,[.3,.31,.3]),[F.nx,0,F.nz],Math.round(w*20),4)}
  const condensatore=()=>{const u=posto(.5,1.3,floor-.4,floor+2.5,26);if(u==null||!X||!aperto(u-.5,u+.5,1.3))return;const y=suolo(u,.7),G=sty(C.TRIM,[.5,.51,.49]);K.box(X,F,u-.52,u+.52,.2,1.2,y-.12,y+.06,cemento,'flrt');K.box(X,F,u-.42,u+.42,.3,1.06,y+.06,y+.92,G,'fblrt');K.box(X,F,u-.4,u+.4,.29,1.07,y+.14,y+.82,sty(C.LATTICE,[.26,.26,.26],{seed:1}),'fblr');K.box(X,F,u-.5,u-.44,0,.05,y+.3,floor+2.4,sty(C.TRIM,S.paint?S.col.map(c=>c*.92):[.5,.5,.48]),'flr')}
  const botola=()=>{const y0=suolo(P(.3),1.5),yt=Math.min(floor-.04,y0+.85);if(yt-y0<.3||floor-y0>1.35||!aperto(P(.3)-1,P(.3)+1,1.8))return;const u=posto(.3,1.8,floor-1,floor+.35);if(u==null)return;{const p=A(u,.8,0);ingombra(p[0],p[2],.9)}const D=sty(C.DOOR,[[.2,.26,.19],[.28,.06,.045],[.24,.24,.24]][Math.floor(H(67)*3)],{seed:3}),N=[F.nx,1.2,F.nz],g=Math.min(suolo(u-.8,1.5),suolo(u,1.5),suolo(u+.8,1.5))
    for(const [a,b] of [[u-.72,u-.01],[u+.01,u+.72]])M.face([A(a,0,yt),A(b,0,yt),A(b,1.45,g+.2),A(a,1.45,g+.2)],[0,0,.71,0,.71,1.6,0,1.6],D,N,7,16)
    for(const e of [-1,1])M.face([A(u+e*.78,0,yt+.03),A(u+e*.78,1.5,g+.22),A(u+e*.78,1.5,g-.2),A(u+e*.78,0,g-.2)],[0,0,1.5,0,1.5,.4,0,.4],cemento,[F.tx*e,0,F.tz*e]);M.face([A(u-.78,1.5,g+.22),A(u+.78,1.5,g+.22),A(u+.78,1.5,g-.2),A(u-.78,1.5,g-.2)],[0,0,1.5,0,1.5,.3,0,.3],cemento,[F.nx,0,F.nz])}
  const bombole=()=>{const u=posto(.88,1.4,floor-.4,floor+1.5,22);if(u==null||!X||!aperto(u-.5,u+.5,.8))return;const W=sty(C.TRIM,[.6,.6,.57]);for(const e of [-.27,.27]){const p=A(u+e,.34,0),y=suolo(u+e,.34);K.box(X,F,u+e-.24,u+e+.24,.1,.58,y-.1,y+.05,cemento,'flrt');cilindro(X,p[0],p[2],y+.05,y+1.05,.185,.185,W,10,false);cilindro(X,p[0],p[2],y+1.05,y+1.2,.185,.08,W,10);cilindro(X,p[0],p[2],y+1.2,y+1.34,.075,.075,grigio,8)}const y=suolo(u,.3)+1.36;K.beam(X,A(u-.27,.34,y),A(u+.27,.34,y),.03,sty(C.DARK,[.3,.16,.08]));K.beam(X,A(u,.34,y),A(u,0,y+.1),.03,sty(C.DARK,[.3,.16,.08]))}
  // bushes against the foundation, not on paving
  const cespugli=()=>{const V=X?.siepi;let n=Math.round(len/2.6);for(let i=0;i<n;i++){if(H(80+i)<.3)continue;const u=P((i+.5+(H(90+i)-.5)*.5)/n),r=.34+.34*H(100+i),h=r*(1.2+.8*H(110+i));if(!verde(u,r+.75)||hs.some(g=>/door|garage|barn/.test(g.kind)&&g.v0<floor+.5&&u>g.u0-.9-r&&u<g.u1+.9+r)||occ.some(q=>q[2]<floor-.35&&u>q[0]-.2-r&&u<q[1]+.2+r))continue
      const p=A(u,r+.12,0),y=suolo(u,r+.12);ingombra(p[0],p[2],r);const col=cespi[Math.floor(H(120+(H(119)<.6?0:i))*5)],G=sty(C.CORE,col,{seed:H(130+i)*200|0});K.blob(M,p[0],y,p[2],r*.84,h*.84,G,seed+i,.14,3,7);V?.cespuglio(p[0],y,p[2],r,h,col,seed+i,H(140+i)<.3?{cells:BROAD}:{cells:FINE})}}
  // Virginia creeper: a few stems, a mat of leaves that widens upwards and
  // frays out, nothing over the glass
  const rampicante=()=>{
    const V=X?.siepi;if(!V?.k)return;const hv=Math.min(top-floor-.45,(2.6+3.4*H(151)));let wv=1.1+1.5*H(152),u=null
    for(const w of [wv,1.1,.75])for(let i=0;i<9&&u==null;i++){const p=P((.1+.7*H(150)+i*.11)%.92+.04);if(p-w*.8>u0+.05&&p+w*.8<u1-.05&&!hs.some(h=>p+w*.7>h.u0-.12&&p-w*.7<h.u1+.12&&h.v0<floor+hv)&&!(o.occupato||[]).some(q=>p+w>q[0]&&p-w<q[1])&&!occ.some(q=>p+w*.8>q[0]&&p-w*.8<q[1]&&q[2]<floor+hv&&q[3]>floor-.4)){u=p;wv=w}} // (never through a board, a meter or the air conditioner)
    if(u==null)return;const g=suolo(u,.2),tono=.5+1.6*H(153),W=sty(C.TRIM,[.12,.09,.07])
    const macchia=(x,y,k)=>Math.sin(x*1.9+k)*Math.cos(y*1.55+k*2.3)+.6*Math.sin(x*.8-y*2.6+k*4.1) // patches a good arm's length wide
    for(let k=0;k<4;k++){let x=u+(k-1.5)*.09,y=g-.05;for(let j=0;j<5;j++){const x1=x+(hsh(seed+k*7+j,1)-.5)*.5+(k-1.5)*.16,y1=y+(hv+floor-g)/5.6;if(!hs.some(h=>x1>h.u0-.12&&x1<h.u1+.12&&y1>h.v0-.1&&y1<h.v1+.1))K.beam(X,A(x,.02,y),A(x1,.02,y1),.035-.004*j,W);x=x1;y=y1}}
    const n=Math.round(hv*wv*74*V.k);for(let i=0;i<n;i++){const q=seed+i*1.31,sotto=i<n*.38,v=Math.pow(hsh(q,1),.8),r=wv*(.3+.75*v-.35*v*v)*(1+.35*Math.sin(v*9+seed)),a=(hsh(q,2)*2-1),x=u+a*Math.abs(a)**.3*r,y=lerp(g+.1,floor+hv,v)-.4*a*a*v,edge=Math.abs(a);if(x<u0+.03||x>u1-.03||y>top-.05||hsh(q,3)<edge*edge*.75||hs.some(h=>x>h.u0-.05&&x<h.u1+.05&&y>h.v0-.03&&y<h.v1+.1))continue
      const N=[F.nx+F.tx*(hsh(q,4)-.5)*.7,.25+.35*hsh(q,5),F.nz+F.tz*(hsh(q,4)-.5)*.7],l=Math.hypot(...N),d=[F.tx*(hsh(q,6)-.5)*1.1,-1,F.tz*(hsh(q,6)-.5)*1.1],m=Math.hypot(...d),L0=(sotto?.24:.15+.13*hsh(q,8))*(1.45-.45*V.k)
      // a dark mat lies on the wall, single leaves stand out over it
      const k=macchia(x,y,seed%7),t=Math.max(0,Math.min(2.999,tono+.55*k+(hsh(q,11)-.5)*.9)),j=Math.floor(t),e=(sotto?.42:.75+.5*hsh(q,12)),col=macchia(x+9,y,seed%5)+1.3*(1-v)+(hsh(q,7)-.5)*.5>1.45?oliva:toni[j].map((c,i)=>c+(toni[j+1][i]-c)*(t-j))
      V.rametto(A(x,sotto?.03:.06+.08*hsh(q,9),y),d.map(v=>v/m),N.map(v=>v/l),L0,L0*.55,BROAD[Math.floor(hsh(q,10)*BROAD.length)],col.map(c=>c*e),sotto?.4:.55+.35*v,q)}
  }
  // cast-iron stars on the ends of the tie rods in an old brick wall
  const stelle=()=>{if(!X)return;for(const y0 of piani)for(let u=u0+1.2;u<u1-.8;u+=2.6){const y=y0-.05;if(!free(u-.2,u+.2,y-.2,y+.2))continue;for(let k=0;k<10;k++){const a=TAU*k/10+Math.PI/2,b=TAU*(k+1)/10+Math.PI/2,r=k%2?.075:.19,s=k%2?.19:.075;X.face([A(u,.06,y),A(u+Math.cos(a)*r,.012,y+Math.sin(a)*r),A(u+Math.cos(b)*s,.012,y+Math.sin(b)*s)],[0,0,1,0,1,1],ferro,[F.nx,0,F.nz])}}}
  // metal halls: a darker wainscot under a drip rail, light panels under the
  // eave, posts at the corners
  const lamiera=()=>{
    const Z=sty(S.code,S.col.map(c=>c*.52),{paint:1,g:S.g,e:S.e,seed:S.seed}),yw=floor+1.05,porte=hs.filter(h=>h.v0<yw).sort((a,b)=>a.u0-b.u0);let u=u0
    for(const h of [...porte,{u0:u1,u1}]){if(h.u0-u>.15){K.box(M,F,u,h.u0-(h.kind?.1:0),0,.03,floor-.04,yw,Z,'f');K.box(M,F,u,h.u0-(h.kind?.1:0),0,.055,yw,yw+.07,T,'ftd')}u=h.u1+.1}
    for(const [a,b] of [[u0,u0+.16],[u1-.16,u1]])K.box(M,F,a,b,0,.05,floor,top,T,'flr')
    const n=Math.floor(len/3.66);if(top-floor>3)for(let i=0;i<n;i++){if(i%2===(H(160)<.5?0:1))continue;const x=P((i+.5)/n);M.face([A(x-.48,.022,top-1.25),A(x+.48,.022,top-1.25),A(x+.48,.022,top-.22),A(x-.48,.022,top-.22)],[x-.48,0,x+.48,0,x+.48,1,x-.48,1],sty(S.code,[.66,.69,.64],{paint:1,seed:S.seed}),[F.nx,0,F.nz])}
  }
  // shallow piers divide the blank side of a hall
  const lesene=()=>{const n=Math.max(2,Math.round(len/3.8)),Z={...S,col:S.col.map(c=>Math.min(1,c*1.03))};for(let i=0;i<=n;i++){const u=lerp(u0+.25,u1-.25,i/n);if(hs.some(h=>u>h.u0-.35&&u<h.u1+.35))continue;K.box(M,F,u-.25,u+.25,0,.13,base,top-.35,Z,'flrt')}K.box(M,F,u0,u1,0,.17,top-.35,top-.16,Z,'fdt');K.box(M,F,u0,u1,0,.08,floor-.05,floor+.55,{...S,col:S.col.map(c=>c*.72)},'ft')}

  return {holes:hs,posa(){
    for(const f of cose)f()
    if(uso==='capannone'){lamiera();bocchetta(.45,0);bocchetta(.8,1);contatori();for(let t=.03;t<1;t+=7.4/len)pluviale(P(Math.min(.97,t)));if(H(161)<.5)bombole();o.barche?.(F,u0,u1,A,suolo,aperto,hs,H);if(H(162)<.5)cespugli();return}
    if(uso==='edera'){rampicante();return}
    if(uso==='cinema'){lesene();bocchetta(.3,0);bocchetta(.52,1);contatori();if(H(16)<.4)condotto();if(H(163)<.4)rampicante();return}
    if(uso==='fienile'){if(X&&H(164)<.5){const u=posto(.5,3.4,floor+2.05,floor+2.5);if(u!=null){const R=sty(L.LUMBER,[.6,.54,.45]);for(const y of [2.14,2.44])K.box(X,F,u-1.6,u+1.6,.05,.09,floor+y,floor+y+.05,R,'ftdlr');for(let i=0;i<10;i++)K.box(X,F,u-1.45+i*.32,u-1.41+i*.32,.055,.085,floor+2.19,floor+2.44,R,'flr')}}if(H(165)<.35)rampicante();if(H(166)<.55)cespugli();return}
    const casa=uso==='casa'
    // a belt board with its drip cap between the floors
    if(wood&&!casa)for(const y of piani){let u=u0;for(const h of [...hs.filter(h=>h.v0<y+.1&&h.v1>y-.25).sort((a,b)=>a.u0-b.u0),{u0:u1+.12,u1}]){const e=h.u0-.12;if(e-u>.2){K.box(M,F,u,e,0,.034,y-.24,y+.02,T,'f');K.box(M,F,u,e,0,.085,y+.02,y+.06,T,'ftd')}u=h.u1+.12}}
    if(stone&&piani.length&&H(14)<.6)stelle()
    if(o.piano){for(const t of len>15?[.025,.5,.975]:[.975]){const u=Math.max(u0+.24,Math.min(u1-.24,P(t)));if(free(Math.max(u-.02,u0+.13),Math.min(u+.02,u1-.13),floor-.2,top)||t!==.5)pluviale(u)}}
    if(o.insegna&&len>7){const y=(piani[0]??top)-1.02,u=posto(.2,3.7,y-.06,y+1.0,9);if(u!=null&&y>floor+1.9&&[.5,1.2].every(w=>aperto(u-1.8,u+1.8,w)))o.insegna(M,X,F,u,y)} // (nobody letters a wall for the neighbour's)
    if(!o.servizi){contatori();if(!casa){gas();if(H(16)<.55)condotto();condensatore();bocchetta(.66,2)}}else bocchetta(.4,0)
    if(H(17)<(casa?.2:.5))botola()
    if(!casa&&H(18)<.35)bombole()
    if(largo||aperto(u0+.4,u1-.4,.9)){if(H(19)<(casa?.8:.62))cespugli();if(H(167)<(stone?fila.length?.7:.34:.2))rampicante()}
  }}
}
