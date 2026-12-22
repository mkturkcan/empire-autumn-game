// Where the signs of the real roads stand, and which. For both directions: a
// driver meets the signs of the oncoming lane from behind, on their posts.
//   speed limits     OpenStreetMap, maxspeed of the pieces of the road; where
//                    the map has none there is no sign
//   miles            log miles of the state routes, measured from the sign
//   reference marks  route, region and county, tenths of a mile (every 0.2)
//   warnings         from the surveyed curves: ball bank speed v = sqrt(.2 g R)
//   no passing       where the yellow line closes (sorpasso.js)
import {real,roadPoint,heading,bridges,towns,forests,tunnels,ranges,apron,terrainHeight,pullOffs,curve,RAIL,LENGTH,clamp} from './route.js'
import {socketHeight} from './verge-ground.js'
import {railKind} from './rails.js'
import {passZones} from './sorpasso.js'
import {cella,impacca,parco} from './sign-ny.js'
import {faces} from './sign-layout.js'
import {kits} from './sign-kits.js'
import tavole,{rocce} from './cartelli-dati.js'

const {abs,min,max,PI,sin,cos,atan2,sqrt,floor,round,sign}=Math,MI=1609.344
const H=(d,k)=>{const v=sin(d*12.9898+k*78.233)*43758.5453;return v-floor(v)}
const limiti={ny23a:[[2520,35],[7864,55],[10584,40],[1e9,30]],whiteface:[[1e9,25]],ny9n:[[3400,40],[6028,30],[7828,45],[1e9,55]],ny73:[[1e9,55]]}[real?.id]
const limite=d=>limiti?.find(z=>d<z[0])[1]
// places on the way and beyond, in metres of our road (negative: behind the start)
const luoghi={
  ny23a:{'Catskill':-12660,'Palenville':700,'Haines Falls':8502,'Tannersville':11619,'Hunter':17850},
  ny9n:{'Lake George':-11080,'Bolton Landing':4902,'Hague':34200,'Ticonderoga':49650},
  ny86:{'Wilmington':579,'Lake Placid':20050,'Saranac Lake':35500},
  ny73:{'Keene':-4150,'Lake Placid':18700,'Saranac Lake':34150},
  ny218:{'Cornwall-on-Hudson':300,'West Point':9920,'Highland Falls':14700},
  whiteface:{'Whiteface Castle':8000}}[real?.id]
// at which metre, for which direction, which names
const miglia={
  ny23a:[[1230,1,'Haines Falls','Tannersville','Hunter'],[8760,1,'Tannersville','Hunter'],[7720,-1,'Palenville','Catskill'],[10380,-1,'Haines Falls','Palenville']],
  ny9n:[[420,1,'Bolton Landing','Ticonderoga'],[6180,1,'Hague','Ticonderoga'],[9120,-1,'Bolton Landing','Lake George'],[4380,-1,'Lake George']],
  ny86:[[1120,1,'Lake Placid','Saranac Lake'],[9000,1,'Lake Placid','Saranac Lake'],[12300,-1,'Wilmington']],
  ny73:[[260,1,'Lake Placid','Saranac Lake'],[5240,1,'Lake Placid','Saranac Lake'],[7200,-1,'Keene']],
  ny218:[[1880,1,'West Point','Highland Falls'],[9400,-1,'Cornwall-on-Hudson']],
  whiteface:[[240,1,'Whiteface Castle']]}[real?.id]
const paesi={ny23a:[['Palenville',500,1180],['Haines Falls',8340,8690],['Tannersville',10440,0]],ny9n:[['Bolton Landing',4530,5380]],ny86:[['Wilmington',0,960]],ny218:[['Cornwall-on-Hudson',0,1700]]}[real?.id]
const acque={ny23a:[['Kaaterskill Creek',2079,2122],['Kaaterskill Creek',3643,3693],['Spruce Creek',6046,6064]],ny86:[['West Branch Ausable River',140,229],['West Branch Ausable River',3668,3731]],ny9n:[['Finkle Brook',5606,5618],['Indian Brook',8664,8678]]}[real?.id]
const nomi={ny23a:{1590:'HARDING ROAD|TRAILHEAD'},ny86:{9890:'COPPERAS POND|TRAILHEAD'},ny73:{6620:'CASCADE MOUNTAIN|TRAILHEAD'}}[real?.id]??{}
const verso={ny23a:['WEST','EAST'],ny9n:['NORTH','SOUTH'],ny86:['WEST','EAST'],ny73:['WEST','EAST'],ny218:['SOUTH','NORTH']}[real?.id]
// first and second row of the reference markers, and the log mile of our metre d
const cippi={ny23a:['1301',d=>26.28-(d-663)/MI],whiteface:['1201',d=>d/MI],ny73:['1201',d=>15.9+d/MI],ny218:['8301',d=>10.81-d/MI]}[real?.id]

export function rilievo(stations,suVia){
  const vicino=(d,s,pad)=>{for(let i=d-pad;i<=d+pad;i+=2){const r=stations.get(i);if(r&&r.side===s)return true}return false}
  const paese=d=>!!ranges(d,towns,20)
  const roccia=(d,s,l)=>(rocce[real.id]||[]).some(([a,b,v,f])=>v===s&&d>a-3&&d<b+3&&l>f-.3) // would the edge of a plate touch the wall?
  // boards from the top down, the first one is the sign itself: [kind, words, {mirror, back}]
  function posa(d0,s,v,lista,{reach=60,pad=10,giu=.5}={}){
    const B=lista.map(([k,t,o])=>({cell:cella(k,t),...o})),F=B.map(b=>faces[b.cell]),K=F.map(f=>kits[f.kit]),W=max(...K.map(k=>k.w)),posts=F.reduce((a,f)=>f.posts.length>a.length||f.posts.length===a.length&&f.w>a.w?Object.assign(f.posts.slice(),{w:f.w}):a,Object.assign([0],{w:0})).slice()
    d0=2*round(d0/2)
    for(let i=0;i<=reach;i+=2)for(const e of i?[-v*i,v*i*giu*2]:[0]){
      const d=2*round((d0+e)/2)
      if(d<10||d>LENGTH-10||stations.has(d)||vicino(d,s,pad)||ranges(d,bridges,3)||ranges(d,tunnels,11)||apron(d,s)>.1||apron(d+4,s)>.1||apron(d-4,s)>.1)continue
      const rail=railKind(d,s)||railKind(d-2,s)||railKind(d+2,s)
      for(const o of rail||paese(d)?[.42]:[.98,.6,.42]){
        const x=s*(RAIL+(posts.length>1?max(o,.3)+W/2-.1:o+max(0,W/2-.45))),p=roadPoint(d,x),y=l=>terrainHeight(d,l)-roadPoint(d,l).y,g=[y(x-W/2),y(x),y(x+W/2),y(x+s*(W/2+.35))]
        if(W>.5&&roccia(d,s,abs(x)+W/2))continue
        if(max(...g)>.95||min(...g)<-2.4||posts.some(dx=>{const q=roadPoint(d,x+dx);return suVia(q.x,q.z,.35)}))continue
        // turned toward the lane it speaks to, and no two posts quite alike
        const L=lista[0][0]==='chevron'?22:34,a=heading(d)+(v<0?PI:0),ap=roadPoint(d-v*L,v*1.53),rel=atan2(p.x-ap.x,ap.z-p.z)-a,yaw=a+clamp(atan2(sin(rel),cos(rel))*.8,-.4,.4)+(H(d,1)-.5)*.07
        const base=posts.map(dx=>socketHeight(d,x,yaw,dx)),lift=max(0,max(...base)-.236)
        let Y=(lista[0][0]==='marker'?1.08:paese(d)?2.1:1.55)+lift
        for(let n=B.length;n--;){if(B[n].back)continue;const h=K[n].h;B[n].h=Y+h/2;Y+=h+.03}
        for(const b of B)if(b.back)b.h=B[b.back-1].h
        const t=B[0],T=K[0],top=t.h+(T.rombo?T.h*.37+.05:/pennone/.test(F[0].kit)?T.h*.31+.05:T.h/2-.02),z=max(...K.map(k=>k.z))
        B.forEach((b,n)=>{b.kind=F[n].kind;b.mirror=!!b.mirror;const u=H(d,20+n);if(!B.some(q=>q.back)&&F[n].w>.4&&u<.66){b.label=cella('sticker',u<.5?'0':u<.6?'1':'2');b.lx=(H(d,31)<.5?-1:1)*min(.17,F[n].w*.3);b.ly=posts.length>1?0:(H(d,32)-.6)*F[n].h*.4}})
        const site={ny:true,d,side:s,verso:v,x,yaw,boards:B,h:B[0].h,half:W/2,posts,base,top:[top],z,dietro:z+.0396+.0028,lean:(H(d,2)-.5)*.046,tip:(H(d,3)-.5)*.034,seed:H(d,4)}
        stations.set(d,site);return site
      }
    }
    return null
  }
  // a trail board stands there: chevrons and the name of a brook make room for it
  const vieta=(d,s,r=9)=>(tavole[real.id]||[]).some(([k,b,t])=>k!=='tavoli'&&t===s&&abs(b-d)<r)
  // ---- what the map knows to the metre comes first
  if(real.id==='ny86'){
    posa(568,1,1,[['stop',''],['allway','']],{reach:14});posa(592,-1,-1,[['stop',''],['allway','']],{reach:14});posa(440,1,1,[['warning','stopahead']]);posa(740,-1,-1,[['warning','stopahead']])
    posa(486,1,1,[['route','431'],['arrow','>']]);posa(5560,1,1,[['park','WHITEFACE MTN|SKI CENTER|>']])
  }
  if(real.id==='ny23a'){for(const [d,s] of [[2460,1],[2976,-1],[5346,-1]])posa(d,s,s,[['nopark','NO|PARKING|MAY 1|THROUGH|OCT 15']],{reach:40});posa(8420,1,1,[['park','NORTH-SOUTH LAKE|CAMPGROUND|>']])}
  for(const [n,a,b] of paesi||[])for(const [d,v] of [[a,1],[b,-1]])if(d)posa(d,v,v,parco==='catskill'&&d>900?[['header',String(faces[cella('place',n)].w/.0254)],['place',n]]:[['place',n]],{reach:90,pad:16})
  for(const [n,a,b] of acque||[])for(const [d,v] of [[a-16,1],[b+16,-1]])if(!vieta(d,v,16))posa(d,v,v,[['stream',n]],{reach:40})
  // ---- speed limits, where they change and again on the way
  let da=0;for(const [a_,n] of limiti||[]){
    const a=min(a_,LENGTH),segno=n===55?['statelimit','55']:['speed',String(n)],passo=n===55?3600:1700
    for(let d=da+(da?6:46);d<a-300;d+=passo)posa(d,1,1,[segno],{reach:80})
    for(let d=a-(a<LENGTH?6:60);d>da+300;d-=passo)posa(d,-1,-1,[segno],{reach:80})
    da=a
  }
  for(const p of pullOffs){
    if(p.type==='pulloff'&&p.name!=='Parking')continue
    const t=nomi[p.d0]??(p.type==='overlook'?'SCENIC|OVERLOOK':p.type==='trailhead'?'TRAILHEAD|PARKING':'PARKING|AREA')
    if(p.side>0)posa(p.d0-78,1,1,[['park',t]]);else{posa(p.d0-78,1,1,[['park',t+'|<']]);posa(p.d1+78,-1,-1,[['park',t]])}
  }
  for(const [d,v,...L] of miglia||[]){
    const at=2*round(d/2),t=L.map(n=>n+':'+max(1,round(abs(luoghi[n]-at)/MI))).join('|'),main=['mileage',t]
    posa(d,v,v,parco==='catskill'?[['header',String(faces[cella('mileage',t)].w/.0254)],main]:[main],{reach:140,pad:16})
  }
  // ---- route markers behind the start, the villages and the bigger junctions
  const dopo=[70],prima=[]
  for(const [,,b] of paesi||[])if(b)dopo.push(b+120)
  for(const s of real.stubs||[]){if(!/primary|secondary|tertiary|trunk/.test(s.kind))continue;const [x,,z]=s.pts[0];let best=1e9,at=0;for(let d=0;d<LENGTH;d+=8){const p=roadPoint(d),e=(p.x-x)**2+(p.z-z)**2;if(e<best){best=e;at=d}}if(best<900){dopo.push(at+80);prima.push(at-80)}}
  for(const [L,v] of [[dopo.sort((a,b)=>a-b),1],[prima.sort((a,b)=>b-a),-1]]){let u=-1e9;for(const d of L)if(abs(d-u)>900&&d>20&&d<LENGTH-60){const n=verso?.[v>0?0:1];if(posa(d,v,v,[...n?[['cardinal',n]]:[],['route',real.shield]]))u=d}}
  // ---- curves. The survey's heading over 36 m, so that one kink is no bend.
  const k_=d=>(heading(min(LENGTH,d+18))-heading(max(0,d-18)))/36,C=[]
  for(let d=20;d<LENGTH-20;d+=2){const k=k_(d),s=abs(k)<1/230?0:sign(k),c=C.at(-1);if(!s)continue;if(c&&c.s===s&&d-c.b<18){c.b=d;c.k=max(c.k,abs(k));c.t+=abs(k)*2}else C.push({s,a:d,b:d,k:abs(k),t:abs(k)*2})}
  const alto={ny86:[568,592]}[real.id]||[],bends=C.filter(c=>c.t>.26&&!alto.some(d=>d>c.a-45&&d<c.b+45)).map(c=>({...c,v:clamp(5*floor(sqrt(9.81*.2/c.k)*2.237/5),10,50)}))
  const libera=d=>limite(d)??(real.id==='ny218'?40:55)
  // chevrons on the outside, back to back on one post, spaced by the speed (MUTCD 2C.09); not in
  // front of a trail board, and none in a bend where the main road has to stop anyway
  for(const c of bends){
    if(libera(c.a)-c.v<(real.id==='whiteface'?8:15)||ranges((c.a+c.b)/2,towns,3))continue
    const s=c.s>0?-1:1,step=c.v<=15?12:c.v<=30?24:36,n=max(1,round((c.b-c.a)/step)),m=(c.a+c.b)/2
    for(let i=0;i<=n;i++)if(!vieta(m+(i-n/2)*step,s))posa(m+(i-n/2)*step,s,1,[['chevron','',{mirror:s>0}],['chevron','',{mirror:s<0,back:1}]],{reach:6,pad:6})
  }
  for(const v of [1,-1]){
    const L=v>0?bends:[...bends].reverse(),da=c=>v>0?c.a:c.b,a=c=>v>0?c.b:c.a
    for(let i=0;i<L.length;){
      let j=i;while(j+1<L.length&&(da(L[j+1])-a(L[j]))*v<130)j++
      const G=L.slice(i,j+1),lim=libera(da(G[0])),lento=min(...G.map(c=>c.v))
      if(lim-lento>=(real.id==='whiteface'?8:10)&&!paese(da(G[0]))){
        const c=G[0],destra=c.s*v>0,lungo=abs(a(G.at(-1))-da(c)),strette=G.length===2&&G[0].s!==G[1].s,tipo=G.length>2?'winding':strette?(lento<=30?'reverseturn':'reversecurve'):c.t>2.3?'hairpin':lento<=30?'turn':'curve'
        const mi=lungo/MI,sotto=G.length>2&&mi>.45?['distance','NEXT '+(mi<.75?'1/2 MILE':mi<1.25?'1 MILE':round(mi)+' MILES')]:['advisory',String(lento)]
        posa(da(c)-v*(lim>40?120:80),v,v,[['warning',tipo,{mirror:!destra}],sotto],{reach:70,giu:0})
        // inside a long winding stretch the slow ones are announced once more
        if(G.length>2)for(const q of G.slice(1))if(q.v<=20&&q.t>.8)posa(da(q)-v*70,v,v,[['warning',q.t>2.3?'hairpin':'turn',{mirror:q.s*v<0}],['advisory',String(q.v)]],{reach:30,giu:0,pad:26})
      }
      i=j+1
    }
  }
  // ---- FALLEN ROCKS (W8-14) before the stretches under the cliffs, for both directions
  for(const [d,s] of {ny23a:[[3310,1],[5880,-1]],ny86:[[8060,1],[10460,-1]],ny73:[[2470,1],[5650,-1]],ny218:[[3450,1],[5560,-1]],whiteface:[[4060,1],[7020,-1]]}[real.id]||[])posa(d,s,s,[['warning','rocks']],{reach:110,pad:16})
  // ---- NO PASSING ZONE: a pennant on the left of whoever may no longer pass
  const z=passZones()
  for(const [bit,v] of [[1,1],[2,-1]])for(let i=1;i<z.length;i++){const d=2*i,x=v>0?z[i-1]&bit&&!(z[i]&bit):!(z[i-1]&bit)&&z[i]&bit;if(x)posa(d,-v,v,[['pennant','']],{reach:20})}
  // ---- deer, where the road runs through long woods
  let ult=-1e9;for(const [a,b] of forests){if(b-a<240)continue;const m=2*round((a+b)/4);if(m-ult<1500)continue;const v=H(m,9)<.6?1:-1;if(abs(curve(m))<.004&&posa(m,v,v,[['warning','deer',{mirror:H(m,10)<.4}]],{reach:120,pad:30}))ult=m}
  // ---- reference markers, on the right, every 0.2 mile of the State's log
  if(cippi){const [r,f]=cippi;let u=round(f(0)*5);for(let d=0;d<LENGTH;d+=2){const n=round(f(d)*5);if(n===u)continue;u=n;posa(d,1,1,[['marker',real.shield+'|'+r+'|'+(1000+n*2)]],{reach:24,pad:3})}}
  impacca()
}
