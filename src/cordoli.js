// Real routes: the village kerbs. Granite, five to seven feet to a stone and six
// inches high, on both sides of the main street, let down where a drive, a side
// street or a lot comes out; none along guide rails, parapets, bridges and
// pull-offs. No two stones stand quite alike: the frost has lifted one and let the
// next one sink, ploughs and rims have knocked their corners off, and the joints
// between them are open. Between
// the kerb and a sidewalk the paving runs on level: brick in the middle of a
// village, concrete outside it; before a drive it slopes to the road as an
// apron. Built here and not with the road's own fittings (road.js, in a
// worker), because only the houses know where their drives are.
import {real,roadPoint,curve,towns,bridges,ranges,apron,terrainHeight,PAVE,SPAN,clamp} from './route.js'
import {railKind} from './rails.js'
import {L,C} from './real-casa.js'
import {sty,hash} from './real-luoghi.js'
import {muro,varchi,marciapiedi,luoghi} from './luoghi-dati.js'
import {rientro,LATO} from './piazzali.js'
import {sulViale} from './real-buildings.js'

// face and back of the kerb, inner edge of the sidewalk (real-yard.js)
// the line of a top from a to b, for the snow on it (S.neve in real-buildings.js); m, n: so much lower at the ends, the cushion fades out
const cima=(a,b,m,n)=>{const x=b[0]-a[0],z=b[2]-a[2],l=1/(x*x+z*z);return p=>{const t=((p[0]-a[0])*x+(p[2]-a[2])*z)*l;return a[1]+m+(b[1]+n-a[1]-m)*t}}
const basso=h=>.08*Math.max(0,Math.min(1,(.115-h)/.07))
const FACCIA=4.35*SPAN,TERGO=FACCIA+.15,PASSO=PAVE+.9,ALTO=.13,CELLA=12,INDIETRO=PASSO-.01-FACCIA
const unisci=(v,g)=>v.sort((a,b)=>a[0]-b[0]).reduce((o,[a,b])=>{const z=o[o.length-1];if(z&&a<=z[1]+g)z[1]=Math.max(z[1],b);else o.push([a,b]);return o},[])
// the lip of an apron in the gutter: half a centimetre over the road as that lies there
const CUNETTA=-.00117*((PAVE+.02)/SPAN)**2+.006,giu=(p,m)=>[p[0],p[1]-m,p[2]]
export function* cordoli(Q){ // (in pieces: primo.js)
  const S=sty(L.GRANITE,[.285,.28,.268],{paint:1,k:.6}),calce=sty(L.CONCRETE,[.075,.07,.062],{paint:1}),lastra=sty(L.CONCRETE,[.262,.255,.236],{paint:1}),mattoni=sty(C.COTTO,[.215,.075,.046]),drive=Q.k.paved,vie=new Map()
  for(const s of real.stubs||[])for(let i=1;i<s.pts.length;i++){ // mapped side streets, their centre lines every metre and a half
    const a=s.pts[i-1],b=s.pts[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/1.5));for(let k=0;k<n;k++){const x=a[0]+(b[0]-a[0])*k/n,z=a[2]+(b[2]-a[2])*k/n,key=Math.floor(x/CELLA)*65536+Math.floor(z/CELLA);if(!vie.has(key))vie.set(key,[]);vie.get(key).push(x,z,s.w/2+1)}}
  const via=(x,z)=>{const i=Math.floor(x/CELLA),j=Math.floor(z/CELLA);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=vie.get((i+a)*65536+j+b);if(l)for(let q=0;q<l.length;q+=3)if((x-l[q])**2+(z-l[q+1])**2<l[q+2]**2)return true}return false}
  const aperto=(d,s)=>{
    if(railKind(d,s)||muro(d,s)||ranges(d,bridges,4)||apron(d,s)>.4||varchi.some(([a,b,t])=>t===s&&d>=a&&d<=b))return true
    for(const l of [1.2,2.8]){const p=roadPoint(d,s*(PAVE+l),0),x=p.x,z=p.z;if(via(x,z)||(rientro(d,s)?sulViale:drive)(x,z,.4))return true} // (drive() counts mapped bays as paved)
    return false}
  for(const s of [-1,1]){
    // where a sidewalk runs on past the last house the kerb goes with it
    const passi=marciapiedi.filter(v=>v[1]===s),ottavo=d=>Math.round(d*8),inizi=new Set(passi.map(v=>ottavo(v[0]))),fini=new Set(passi.map(v=>ottavo(v[0]+v[4]))),fatti=new Set(),tratti=unisci(passi.map(v=>[v[0],v[0]+v[4]]),30)
    const nucleo=new Map(tratti.map(t=>[t,luoghi.filter(f=>f.luogo.at[0]>t[0]-20&&f.luogo.at[0]<t[1]+20).length/(t[1]-t[0]+40)>.019]))
    for(const [a,b] of unisci([...towns.map(t=>[...t]),...passi.map(v=>[v[0],v[0]+v[4]])],1)){
      const d0=Math.max(4,Math.ceil(a)),n=Math.floor(Math.min(real.length-4,b)-d0);if(n<4)continue
      const su=[];for(let i=0;i<=n;i+=2){if(!(i&15))yield;const o=!aperto(d0+i,s);su[i]=o;if(i)su[i-1]=su[i-2]&&o}
      // metres to the nearest opening: a metre from it the kerb begins to rise
      // (and at either end of the village it comes out of the ground)
      const m=new Float32Array(n+1);for(let i=0;i<=n;i++)m[i]=su[i]&&i&&i<n?m[i-1]+1:0;for(let i=n-1;i>=0;i--)m[i]=Math.min(m[i],m[i+1]+1)
      const metri=i=>{i=clamp(i,0,n);const a=Math.floor(i),f=i-a;return f?m[a]*(1-f)+m[a+1]*f:m[a]},// (without a sidewalk behind it the turf has grown up to it: it stands lower)
      solo=i=>passi.some(v=>d0+i>=v[0]-1&&d0+i<=v[0]+v[4]+1)?1:.62,h=i=>.012+(ALTO*solo(i)-.012)*clamp((metri(i)-1)/1.5,0,1),P=(i,l,y)=>{const p=roadPoint(d0+i,s*l,y);return [p.x,p.y,p.z]},cella=i=>{const p=roadPoint(d0+i,s*FACCIA,0);return Q.cell(p.x,p.z)}
      // beside a parking lane it stands back, and swings out again before a drive
      const r=i=>{const k=rientro(d0+i,s);return k?k*clamp((metri(i)-1)/2.5,0,1)*INDIETRO:0},dietro=i=>Math.min(PASSO,TERGO+r(i)),cotta=sty(C.TAR,[.56,.56,.56])
      // cars wherever it stands back all the way, in the direction of the traffic
      const pieno=i=>i<=n&&r(i)>INDIETRO*.93
      for(let i=0;i<=n;i++){if(!pieno(i))continue;let j=i;while(pieno(j+1))j++
        const k=Math.floor((j-i-5)/6.3)+1,g=(j-i-(k-1)*6.3)/2;for(let q=0;q<k;q++){const d=d0+i+g+q*6.3+.5*(hash(d0+i+q,3)-.5),l=LATO-.06*hash(d,7),p=roadPoint(d,s*l,-.00117*(l/SPAN)**2+.004);Q.posti?.push({x:p.x,y:p.y,z:p.z,d,l:s*l,busy:.7,yaw:null,corsia:1})}
        i=j}
      for(let i=0;i<n;i++){const a=r(i),b=r(i+1);if(!a&&!b)continue
        const g=(i,l)=>P(i,l,-.00117*4.585*4.585-.01*Math.max(0,l-4.585*SPAN)+.004);cella(i).G.face([g(i,4.5*SPAN),g(i+1,4.5*SPAN),g(i+1,FACCIA+b+.03),g(i,FACCIA+a+.03)],[0,d0+i,0,d0+i+1,b,d0+i+1,a,d0+i],cotta,[0,1,0])}
      for(let i=0;i<n;){
        if(!su[i]||!su[i+1]){i++;continue}
        yield
        // long pieces where nothing changes, every metre beside an opening
        let e=1;const lungo=Math.abs(curve(d0+i))<.004?4:2,ri=r(i);while(e<lungo&&ri===r(i+e)&&ri===r(i+e+1)&&i+e<n&&su[i+e+1]!==false&&su[i+e]&&m[i]>2.4&&m[i+e]>2.4)e++
        const j=Math.min(n,i+e),c=cella(i),p=roadPoint(d0+i,s*FACCIA,0),q=roadPoint(d0+i,0,0),rx=(p.x-q.x)/FACCIA,rz=(p.z-q.z)/FACCIA,u=d0+i
        const rj=r(j),R=x=>ri+(rj-ri)*(x-i)/e,Hh=x=>h(i)+(h(j)-h(i))*(x-i)/e+.02*R(x)/INDIETRO
        // what shows in the joints: the bed of mortar behind them
        const malta={...calce,neve:cima(P(i,FACCIA,Hh(i)-.012),P(j,FACCIA,Hh(j)-.012),basso(Hh(i)),basso(Hh(j)))}
        c.D.face([P(i,FACCIA+ri+.035,-.06),P(j,FACCIA+rj+.035,-.06),P(j,FACCIA+rj+.035,Hh(j)-.018),P(i,FACCIA+ri+.035,Hh(i)-.018)],[u,0,u+e,0,u+e,.15,u,.15],malta,[-rx,0,-rz])
        c.D.face([P(i,FACCIA+ri+.035,Hh(i)-.018),P(j,FACCIA+rj+.035,Hh(j)-.018),P(j,TERGO+rj-.01,Hh(j)-.012),P(i,TERGO+ri-.01,Hh(i)-.012)],[u,0,u+e,0,u+e,.12,u,.12],malta,[0,1,0])
        for(let q=0,k=Math.max(1,Math.round(e/1.9)),w=e/k;q<k;q++){
          const K=d0+i+q*w+s*.37,H=n=>hash(K,n),J=(n,a)=>(H(n)-.5)*2*a,x0=i+q*w+.004+.005*H(1),x1=i+(q+1)*w-.004-.005*H(2)
          const alto=J(3,.005)-(H(4)>.93?.012:0),fuori=J(5,.006),gira=J(6,.005),cant=.012+.01*H(7),tono=.8+.38*H(8),caldo=J(9,.05),T={...S,col:[S.col[0]*tono*(1+caldo),S.col[1]*tono,S.col[2]*tono*(1-caldo)]}
          // along the stone: how much of its front edge has gone (a corner, a bite of the plough)
          const morso=[[x0,cant+(H(10)>.45?.02+.045*H(11):0)],[x0+.03+.07*H(12),cant],[x1-.03-.07*H(13),cant],[x1,cant+(H(14)>.45?.02+.045*H(15):0)]]
          if(H(16)>.6){const m=x0+(x1-x0)*(.3+.4*H(17)),g=.04+.1*H(18);morso.splice(2,0,[m-g,cant],[m+J(19,.03),cant+.012+.03*H(20)],[m+g,cant])}
          const F=x=>FACCIA+R(x)+fuori+gira*(2*(x-x0)/(x1-x0)-1),Y=x=>Hh(x)+alto,v=H(21)*7
          T.neve=cima(P(x0,FACCIA,Y(x0)),P(x1,FACCIA,Y(x1)),basso(Y(x0)),basso(Y(x1)))
          for(let z=0;z<morso.length-1;z++){
            const [a,A]=morso[z],[b,B]=morso[z+1],y0=Math.max(-.02,Y(a)-A),y1=Math.max(-.02,Y(b)-B)
            const p0=P(a,F(a)+.012,y0),p1=P(b,F(b)+.012,y1),q0=P(a,F(a)+.012+A*.9,Y(a)),q1=P(b,F(b)+.012+B*.9,Y(b)),t0=P(a,TERGO+R(a)+fuori,Y(a)+.008),t1=P(b,TERGO+R(b)+fuori,Y(b)+.008)
            c.D.face([P(a,F(a),-.06),P(b,F(b),-.06),p1,p0],[a+v,0,b+v,0,b+v,.15,a+v,.15],T,[-rx,0,-rz]);c.D.face([p0,p1,q1,q0],[a+v,.15,b+v,.15,b+v,.17,a+v,.17],T,[-rx,1,-rz]);c.D.face([q0,q1,t1,t0],[a+v,.17,b+v,.17,b+v,.32,a+v,.32],T,[0,1,0])}
          // (the ends show only where a run of kerb begins or stops: between two stones the mortar bed fills the joint)
          for(const [x,w] of [[x0,-1],[x1,1]]){if(w<0?q||i&&su[i-1]:q<k-1||j<n&&su[j+1])continue
            const m=w<0?morso[0][1]:morso[morso.length-1][1],o=P(x-w*.3,FACCIA,0),p=P(x,FACCIA,0);c.D.face([P(x,F(x),-.06),P(x,F(x)+.012,Y(x)-m),P(x,TERGO+R(x)+fuori,Y(x)+.008),P(x,TERGO+R(x)+fuori,-.1)],[v,0,v,.14,v+.15,.16,v+.15,0],T,[p[0]-o[0],0,p[2]-o[2]])}
          c.D.face([P(x0,TERGO+R(x0)+fuori,Y(x0)+.008),P(x1,TERGO+R(x1)+fuori,Y(x1)+.008),P(x1,TERGO+R(x1)+fuori+.01,-.12),P(x0,TERGO+R(x0)+fuori+.01,-.12)],[x0+v,.32,x1+v,.32,x1+v,.55,x0+v,.55],T,[rx,0,rz])
        }
        i=j}
      // the paving between the kerb, or the road at an opening, and the walk
      for(const passo of passi){
        const [d,,ya,yb,e,inizio,fine,ka,kb]=passo,i0=d-d0,i1=i0+e;if(i1<.02||i0>n-.02)continue // (a walk begins and ends at quarters of a metre: its last piece, half outside, was left out and there was a hole)
        fatti.add(passo);yield
        // where the walk runs out into the lawn this strip goes down with it. (It reaches a finger over the back of the stones, at their height:
        // a hand higher and flush with them there was an open black slit all along the kerb)
        const orlo=(i,y)=>{const k=ka+(kb-ka)*(i-i0)/e,p=P(i,dietro(i)-.012,y);if(k<1){const g=terrainHeight(d0+i,s*dietro(i))+.02;p[1]=g+(p[1]-g)*k}return p}
        const posa=nucleo.get(tratti.find(t=>d>=t[0]&&d<t[1]))?mattoni:lastra,Y=i=>ya+(yb-ya)*(i-i0)/e,tagli=[i0];for(let i=Math.floor(i0)+1;i<i1-.01;i++)tagli.push(i);tagli.push(i1)
        const dentro=i=>{const p=P(i,PASSO,0);p[1]=Y(i);return p},alto=i=>su[Math.floor(i)]&&su[Math.floor(i)+1]
        for(let k=0,z;k<tagli.length-1;k=z){
          const i=tagli[k],on=alto(i+.01);z=k+1;if(on)while(z<tagli.length-1&&alto(tagli[z]+.01)&&metri(i)>2.4&&metri(tagli[z+1])>2.4&&r(i)===r(tagli[z])&&r(i)===r(tagli[z+1]))z++
          const j=tagli[z],l=dietro(i),lj=dietro(j);if(Math.min(l,lj)>PASSO-.02)continue
          const a=orlo(i,h(i)+.004),b=orlo(j,h(j)+.004),S=on?posa:lastra,D=cella(i).D,o=dentro(i),fuori=[a[0]-o[0],0,a[2]-o[2]]
          cella(i).D.face([a,b,dentro(j),dentro(i)],[d0+i,l-PASSO,d0+j,lj-PASSO,d0+j,0,d0+i,0],S,[0,1,0])
          // no edge of it hangs free: the lip in the gutter has a face, and so has the edge behind a stone that the frost has let sink
          const orla=(p,q,m)=>D.face([giu(p,m),giu(q,m),q,p],[d0+i,0,d0+j,0,d0+j,m,d0+i,m],lastra,fuori)
          if(on)orla(a,b,.09)
          else{const p=P(i,PAVE+.02,CUNETTA),q=P(j,PAVE+.02,CUNETTA);D.face([p,q,b,a],[d0+i,PAVE-PASSO,d0+j,PAVE-PASSO,d0+j,lj-PASSO,d0+i,l-PASSO],S,[0,1,0]);orla(p,q,.07)}}
        // where the walk simply ends, the end of this strip
        // (and where a side street cuts it off)
        for(const [si,i,w] of [[inizio||!fini.has(ottavo(d)),i0,-1],[fine||!inizi.has(ottavo(d+e)),i1,1]])if(si&&dietro(i)<PASSO-.02){const a=orlo(i,h(i)+.004),b=dentro(i),o=P(i-w,TERGO,0),l=PASSO-TERGO
          if(!alto(i-.01*w)){const p=P(i,PAVE+.02,CUNETTA);cella(i).D.face([p,a,giu(a,.2),giu(p,.2)],[0,.2,.23,.2,.23,0,0,0],lastra,[a[0]-o[0],0,a[2]-o[2]])}
          cella(i).D.face([a,b,[b[0],b[1]-.35,b[2]],[a[0],a[1]-.35,a[2]]],[0,.35,l,.35,l,0,0,0],lastra,[a[0]-o[0],0,a[2]-o[2]])}}
      // past the cells' detail a single sloping strip carries the line on
      for(let i=0;i<n;i+=8){const j=Math.min(n,i+8);let ok=true;for(let q=i;q<=j;q++)ok&&=su[q];if(!ok)continue;const a=r(i),b=r(j);cella(i).F.face([P(i,FACCIA+a,-.02),P(j,FACCIA+b,-.02),P(j,TERGO+b,ALTO),P(i,TERGO+a,ALTO)],[0,0,8,0,8,.4,0,.4],S,[0,1,0])}
    }
    // a walk without a kerb before it, before the first metre of the route and past its last: the side toward the road
    for(const v of passi)if(!fatti.has(v)){const [d,,ya,yb,e]=v,a=roadPoint(d,s*PASSO,0),b=roadPoint(d+e,s*PASSO,0),o=roadPoint(d,0,0)
      Q.cell(a.x,a.z).D.face([[a.x,ya-.35,a.z],[b.x,yb-.35,b.z],[b.x,yb,b.z],[a.x,ya,a.z]],[d,0,d+e,0,d+e,.35,d,.35],lastra,[o.x-a.x,0,o.z-a.z])}
  }
}
