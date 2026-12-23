import {Vector4} from 'three'
import {prese,agi,braccia,snodo,cucito,misure,scheletro,copia,qmul,qrot,qinv,qaxis,add,sub,dot,len,norm,cross,rad} from './ossa.js'

// Mani (hands) • where the driver's two hands are, what every bone of them does, and when they let go. Both are worked out as right hands in the frame of the wheel (z to the
// driver), millimetres; the left one sees the world in a mirror. The vertex program (cockpit.js, MANO) moves the hide with the bones that come out of here.
//
// A hand holds a place of the rim and goes with it. When its arm comes to the end of what is comfortable, it opens, finger by finger, lifts off, goes over the rim in an arc
// and closes again, the thumb last, while the other one holds. Never both. If the wheel runs faster than hands can follow, the rim slides through the one that holds.
const {sin,cos,abs,min,max,sqrt,asin,acos,atan2,exp,hypot,floor,PI}=Math
const S=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)},giro=a=>a-2*PI*Math.round(a/(2*PI))
export const OSSA=21 // the 19 bones of ossa.js, the forearm at the elbow, where the sleeve does not turn with the hand, and the upper arm
const BASSO=-68*rad,ALTO=71*rad,OLTRE=9*rad // comfortable from here to there round the rim (three o'clock is 0); so much farther before the rim slides. (The upper hand
// goes back first: so no arm crosses the dials, and the lower one, with its elbow at the ribs, lets the rim slide for a moment.)
export const PRESA=.3 // seconds for one change of grip; off the rim it is for two thirds of them, a quarter of a second at the most (at .4 to .62 a hand hung beside a wheel that was straight again)
// Index and middle finger with their pads behind a paddle (bends of the four joints, solved), for the first wheel and for the wide one.
const TIRA=[[[46,-1.5,3,1.5],[39.5,0,31,17]],[[43,-.7,4,2.2],[31.5,1.3,44,24]]]
// Middle line of the three rims, metres (the same curves as in cockpit-hands.js); wide: how much larger the wheel is.
function cerchio(id,a,wide,tondo){
  const u=cos(a),v=sin(a);let x,y,z
  if(tondo)return [(171+1000*wide)*u,(171+1000*wide)*v,0] // (the wheels of cabina.js)
  if(id===1){const h=v<0?.135:.149,r=(abs(u/.166)**3.52+abs(v/h)**3.52)**(-1/3.52);x=r*u;y=r*v+(v<0?.008:.015)*v*v;z=.002*v}
  else{y=.178*v;if(id===0&&y<-.126)y=-.126-(1-exp((y+.126)/.018))*.018;x=(id===0?.171:.178)*u;z=(id===0?-.003:-.006)*v}
  const k=1+wide/hypot(x,y,z);return [x*k*1000,y*k*1000,z*k*1000]
}
const tratto=(id,a,wide,tondo)=>{const p=cerchio(id,a+.15,wide,tondo),q=cerchio(id,a-.15,wide,tondo);return atan2(p[1]-q[1],p[0]-q[0])-PI/2} // (which way the rim runs under four fingers)
// Between two fingers of time: open 0 to 1. Fingers follow one another, the thumb goes first and comes last.
const apre=(u,f)=>f===4?min(S(0,.17,u),1-S(.83,1,u)):min(S(.03*f,.2+.03*f,u),1-S(.71+.035*f,.86+.035*f,u))
// Bend of the elbow, in degrees, in the three postures in which the cloth of the sleeve was computed (tools/cabina/gomito.mjs): far over the top, up at 60 degrees, at three o'clock.
export const PIEGHE=[17.2,38.9,62.9]
export function makeMani(){
  const ossa=new Float32Array(2*OSSA*8),gripShade=new Vector4(1,1,1,1),gomiti=new Vector4(),M=misure(),bind=scheletro(prese.corsa.posa,M),Q0=bind.map(b=>qinv(qmul(prese.corsa.q,b.q))),O0=bind.map(b=>add(prese.corsa.o,qrot(prese.corsa.q,b.o)))
  {const c=cucito(prese.corsa,bind);Q0.push(qinv(c.avanti),qinv(c.sopra));O0.push(c.e,c.e)}
  const mani=[0,1].map(()=>({phi:0,u:-1,th:0,da:0,a:0,verso:0,casa:true,lift:0,molle:0,tira:0,dopo:0,leva:0,lungo:1,torna:false,cambio:-1,fermo:9,era:true,spinto:0})) // phi: place on the rim; u: 0 to 1 while it changes its grip; th: angle round the wheel
  let tempo=NaN,prima=0,calmo=0,svelto=0,chi=''
  const comodo=(h,a,alto)=>{ // where a hand would be that had followed slowly from the middle
    let phi=alto;for(let n=0;n<6;n++){if(phi+a>ALTO)phi=4*rad-a;else if(phi+a<BASSO)phi=24*rad-a;else break}
    h.phi=phi;h.u=-1;h.atteso=false;h.th=phi+a;h.casa=abs(phi-alto)<1e-6;h.lift=0;h.molle=0;h.torna=false;h.cambio=-1;h.fermo=9
  }
  function posa({id=0,file='',angolo=0,tempo:t=0,largo=0,alto=0,spalla=[190,-57,545],vita=true,leve=null,spinta=0}={}){
    const nome=prese[file]?file:file==='plow'?'bus':['corsa','falco','strale'][id],P=prese[nome],E=agi[nome],dt=t-tempo,rate=dt>1e-4?(angolo-prima)/dt:0
    if(!(dt>=0&&dt<.25)||nome!==chi||dt===0&&angolo!==prima){for(let k=0;k<2;k++)comodo(mani[k],k?-angolo:angolo,alto);calmo=0;svelto=0}
    else if(dt>0){
      svelto+=(rate-svelto)*(1-exp(-dt/.05));calmo=abs(svelto)<.25?calmo+dt:0
      for(let k=0;k<2;k++){
        const h=mani[k],a=k?-angolo:angolo,w=k?-svelto:svelto
        if(h.u>=0){
          const passo=dt/PRESA/h.lungo*(1+(1.25-h.lungo)*min(1,abs(svelto)/8))
          // The wheel turns back: before the hand is off, it closes again where it is; on its way it looks once more where it had better go, so that it need not start again at once.
          if(h.u<.15&&h.spinto*w<-.2&&h.th<ALTO-.1&&h.th>BASSO+.1)h.torna=true
          h.u=h.torna?max(0,h.u-passo):min(1,h.u+passo)
          if(h.cambio<0&&h.u<.5&&!h.torna){
            const home=alto+a+w*(.84-h.u)*PRESA*h.lungo;if(h.casa?home<BASSO+.1||home>ALTO-.1:home>BASSO+.35&&home<ALTO-.35){h.casa=!h.casa;h.cambio=h.u;if(!h.casa)h.verso=w>0?4*rad:24*rad}
          }
          if(h.u<.17){h.th=h.phi+a;h.da=h.th}else if(h.u<.84){
            const meta=c=>c?alto+a:h.verso,q=h.cambio<0?1:S(h.cambio,.84,h.u),goal=meta(h.casa)*q+(q<1?meta(!h.casa)*(1-q):0),x=S(.12,.84,h.u);h.th=h.da+(goal-h.da)*x
          }else{if(h.atteso){h.phi=h.casa?alto:h.verso-a;h.atteso=false}h.th=h.phi+a}
          if(h.u>=1){h.u=-1;h.fermo=0}else if(h.torna&&h.u<=0){h.u=-1;h.torna=false;h.atteso=false;h.casa=h.era;h.fermo=0}
        }else{
          h.fermo+=dt;h.th=h.phi+a;const over=max(0,h.th-ALTO-OLTRE)-max(0,BASSO-OLTRE-h.th);if(over){h.phi-=over;h.th-=over;if(abs(h.phi-alto)>.03)h.casa=false} // (what has slid is not at home, even if no other grip follows)
          h.molle+=(min(1,abs(over)*30)-h.molle)*(1-exp(-dt/.06))
        }
      }
      if(mani[0].u<0&&mani[1].u<0){
        let best=-1,most=0
        for(let k=0;k<2;k++){const h=mani[k],w=k?-svelto:svelto,ahead=h.th+w*.05,need=max(ahead-ALTO,(BASSO-ahead)*.5);if(need>most&&h.fermo>.05&&(ahead>ALTO?w>=-.2:w<=.2)){most=need;best=k}}
        // (a hand that stands elsewhere goes home as soon as home is in reach)
        if(best<0)for(let k=0;k<2;k++){const h=mani[k],a=k?-angolo:angolo,w=k?-svelto:svelto,home=alto+a,back=home+w*.35;if(!h.casa&&h.fermo>.2&&home>BASSO+.25&&home<ALTO-.25&&back>BASSO+.15&&back<ALTO-.15&&(calmo>.3||abs(h.th-home)>.5&&(h.th-home)*w>=0)){best=k;break}}
        if(best>=0){
          const h=mani[best],a=best?-angolo:angolo,w=best?-svelto:svelto,home=alto+a+w*PRESA*.9
          h.u=0;h.da=h.th;h.atteso=true;h.era=h.casa;h.cambio=-1;h.torna=false;h.spinto=most?w:0;h.casa=home>BASSO+.3&&home<ALTO-.3;h.verso=w>0||w===0&&h.th>0?4*rad:24*rad;h.lungo=1+.25*S(.7,2,abs((h.casa?home:h.verso)-h.th)) // (a long way takes longer)
        }
      }
    }
    // A paddle is pulled (x: left, y: right): the fingers are behind it as long as it moves and a moment longer.
    for(let k=0;k<2;k++){
      const h=mani[k],l=h.leva=leve?(k?leve.x:leve.y):0,vicina=h.u<0&&abs(h.th)<.6;h.dopo=l>.02?.16:max(0,h.dopo-max(0,dt||0))
      if(dt>0&&dt<.25)h.tira+=((h.dopo>0&&vicina?1:0)-h.tira)*(1-exp(-dt/.028));else h.tira=l>.02&&vicina?1:0
    }
    tempo=t;prima=angolo;chi=nome
    for(let k=0;k<2;k++)scrivi(k,mani[k],k?-angolo:angolo,P,E,{id,largo,tondo:!!prese[file]||file==='plow'||largo!==0,alto,spalla,t,vita,spinta})
  }
  function scrivi(k,h,a,P,E,o){
    const u=h.u,volo=u>=0?S(.13,.36,u)*(1-S(.62,.84,u)):0;h.lift=volo
    // the relief of the wrist, from the table
    const g=min(25.999,max(0,h.th/rad/10+13)),i=floor(g),f=g-i,e=[0,1,2].map(j=>{const p=E[max(0,i-1)][j],q=E[i][j],r=E[i+1][j],s=E[min(26,i+2)][j];return q+.5*f*(r-p+f*(2*p-5*q+4*r-s+f*(3*(q-r)+s-p)))})
    const phi=h.th-a,C=cerchio(o.id,phi,o.largo,o.tondo),turn=a+tratto(o.id,phi,o.largo,o.tondo),z=qaxis(0,0,1,turn),t=qmul(z,qmul(qaxis(0,1,0,e[0]*rad),qaxis(1,0,0,e[1]*rad)))
    const c=add(qrot(qaxis(0,0,1,a),C),qrot(z,[0,10,0])),q=qmul(t,P.q);let w=add(c,qrot(t,[P.o[0]-P.R,P.o[1]-10,P.o[2]]))
    // it lifts off to the outside and to the driver
    if(volo){const y=qrot(q,[0,1,0]);w=add(add(w,y,23*volo),[qrot(z,[1,0,0])[0]*9*volo,qrot(z,[1,0,0])[1]*9*volo,13*volo])}
    // An airbag throws it off, to the outside and back to the driver.
    if(o.spinta>0)w=add(w,[qrot(z,[1,0,0])[0]*76*o.spinta,qrot(z,[1,0,0])[1]*76*o.spinta,92*o.spinta])
    const p=copia(P.posa),tap=o.vita&&u<0?vivo(o.t,k):null
    for(let d=0;d<4;d++){const s=max(u>=0?apre(u,3-d):max(.1*h.molle,tap&&d<2&&h.tira<.01?tap[d]:0),.75*o.spinta),x=p.dita[d];x[0]-=(x[0]*.62-(d>1?4:0))*s;x[1]+=[3,1,-1,-3][d]*s;x[2]-=x[2]*.62*s;x[3]-=x[3]*.6*s}
    if(h.tira>.002){const s=S(0,1,h.tira)*(1-S(.35,.6,abs(h.th))),y=TIRA[o.id===1?1:0];for(let d=0;d<2;d++){const x=p.dita[d];for(let i=0;i<4;i++)x[i]+=(y[d][i]-x[i])*s;x[0]+=6.4*h.leva*s}}
    {const s=max(u>=0?apre(u,4):.1*h.molle,.8*o.spinta),x=p.pollice;x[0]-=4*s;x[1]+=13*s;x[3]-=(x[3]+6)*s*.6;x[5]-=(x[5]+4)*s}
    // shoulder, elbow, wrist: two bones of fixed length
    let sp=o.spalla,to=sub(w,sp),L=len(to);const v=to.map(x=>x/L),far=braccia.sopra+braccia.avanti-6;if(L>far){sp=add(sp,v,L-far);L=far}
    const A=(braccia.sopra**2-braccia.avanti**2+L*L)/(2*L),H=sqrt(max(0,braccia.sopra**2-A*A)),giu=norm(add([.25,-1,0],v,-dot([.25,-1,0],v))),lato=cross(giu,v),el=add(add(add(sp,v,A),giu,H*cos(e[2]*rad)),lato,H*sin(e[2]*rad)),dir=norm(sub(w,el)),l=qrot(qinv(q),dir)
    p.polso=[-asin(max(-1,min(1,l[1])))/rad,atan2(l[0],l[2])/rad]
    const B=scheletro(p,M);h.polso=p.polso;h.gomito=el;h.q=q;h.o=w
    // Every bone as a turn and a way since the hand was made, written as a dual quaternion: so nothing collapses where a sleeve is wrung or a joint bends.
    {const [a,b,c]=PIEGHE,x=acos(max(-1,min(1,dot(norm(sub(el,sp)),dir))))/rad;gomiti.setComponent(2*k,min(1.1,max(0,(b-x)/(b-a))));gomiti.setComponent(2*k+1,min(1.4,max(0,(x-b)/(c-b))))} // (how far the folds have opened, or closed)
    const g2=snodo(el,sp,dir),base=2*OSSA*4*k,s=k?-1:1
    for(let j=0;j<OSSA;j++){
      const r=j<19?qmul(q,B[j].q):j===19?g2.avanti:g2.sopra,at=j<19?add(w,qrot(q,B[j].o)):el,R=qmul(r,Q0[j]),T=sub(at,qrot(R,O0[j])),b=base+8*j
      const x=R[0],y=s*R[1],zz=s*R[2],ww=R[3],tx=s*T[0]/2000,ty=T[1]/2000,tz=T[2]/2000
      ossa[b]=x;ossa[b+1]=y;ossa[b+2]=zz;ossa[b+3]=ww;ossa[b+4]=tx*ww+ty*zz-tz*y;ossa[b+5]=ty*ww+tz*x-tx*zz;ossa[b+6]=tz*ww+tx*y-ty*x;ossa[b+7]=-(tx*x+ty*y+tz*zz)
    }
    const away=1+1.5*volo;gripShade.setComponent(2-2*k,(k?-1:1)*C[0]/1000*away);gripShade.setComponent(3-2*k,C[1]/1000*away)
  }
  function release(){gripShade.setScalar(1)}
  return {uniforms:{ossa:{value:ossa},gripShade:{value:gripShade},gomiti:{value:gomiti}},posa,release,mani,bind}
}
// A finger taps on the rim now and then: index and middle finger, twice or three times, never at the same moment on both sides.
const caso=n=>{let x=Math.imul(n^n>>>15,2246822519);x=Math.imul(x^x>>>13,3266489917);return ((x^x>>>16)>>>0)/4294967296}
function vivo(t,k){
  const n=floor(t/9),c=caso(2*n+k+11),s=t-9*n-1-6*caso(5*n+k);if(c>.33||s<0||s>1)return null
  const one=x=>x<0||x>1?0:sin(PI*x)**2;return [.3*(one(s/.22)+one((s-.27)/.22)+(c<.15?one((s-.54)/.22):0)),.22*(one((s-.05)/.22)+one((s-.32)/.22))]
}
