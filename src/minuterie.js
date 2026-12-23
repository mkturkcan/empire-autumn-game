// Small things that hang on the walls of a house and stand at its door: lamps, numbers, meters, pipes, air conditioners, steps, railings, posts, sign brackets.
// Each function only draws and knows nothing of the game: ({M,X,Y},K,F,u,o,y,{…}); M is seen from 0 to 165 m, X joins it under 95 m, Y under 38 m, and what is finer lies
// on what is coarser and hides it. u: its middle along wall frame F, o: the wall's face, y: named with each. Shapes: penna.js; colours are linear.
import {L,C} from './real-casa.js'
import {penna,quarto,scegli,lerp,mescola,FOGLIE,RUGGINE,MUSCHIO} from './penna.js'
import {muschio} from './gronde.js'

const BIANCO=[.76,.75,.71],FERRO=[.03,.031,.033],OTTONE=[.36,.25,.08],ZINCO=[.42,.43,.44]
const arco=(cx,cy,r,a,b,n)=>Array.from({length:n+1},(_,i)=>{const t=lerp(a,b,i/n);return [cx+Math.cos(t)*r,cy+Math.sin(t)*r]})

// A lamp beside a door or over a barn's. y: the middle of its plate on the wall. M 0, X 30 to 70, Y 150 to 320 triangles.
//   tipo 'lanterna' carriage lantern on a scroll | 'barattolo' jelly jar in a cast base | 'collo' gooseneck with an enamelled shade (barns, shops) | 'globo' opal globe on a porcelain base
//   Its glass is C.LAMP and glows at dusk; .luce(…) gives the point the light comes from, for real-luoghi.js (luci).
export function lampada({M,X,Y},K,F,u,o,y,{tipo='lanterna',col,seed=0,sporto=.62}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*3.1,k),n=seed%200|0,I=K.sty(tipo==='collo'?C.TRIM:C.DARK,col||scegli(tipo==='collo'?[[.03,.031,.033],[.018,.055,.032],[.03,.031,.033],[.7,.69,.65],[.2,.03,.025]]:[FERRO,FERRO,[.09,.06,.03],[.2,.14,.05]],H(1)),{seed:n}),V=K.sty(C.LAMP,[1,1,1]),B=K.sty(C.TRIM,[.78,.77,.72],{seed:n})
  if(tipo==='lanterna'){
    const c=.135,z=-.05,R=(r,h,m=4)=>Array.from({length:m},(_,i)=>{const t=(i+.5)/m*Math.PI*2;return [Math.cos(t)*r,c+Math.sin(t)*r,z+h]}),anel=(W,S,r0,h0,r1,h1)=>{const A=R(r0,h0),Q=R(r1,h1);g.fascia(W,S,[...A,A[0]],[...Q,Q[0]],1)}
    if(X){anel(X,V,.058,-.1,.082,.09);anel(X,I,.115,.092,.022,.165);g.piano(X,I,R(.115,.092),[0,0,-1]);anel(X,I,.05,-.125,.068,-.098);g.piano(X,I,R(.05,-.125),[0,0,-1]);g.tavola(X,I,-.045,.045,0,.016,-.1,.12,0,'lrtd');}
    if(!Y)return
    const A=R(.063,-.1),Q=R(.087,.092);for(let i=0;i<4;i++)g.condotto(Y,I,[A[i],Q[i]],[[-.006,-.006],[.006,-.006],[.006,.006],[-.006,.006]]) // the four posts of its cage
    anel(Y,I,.121,.082,.121,.094);anel(Y,I,.121,.094,.026,.17);g.piano(Y,I,R(.121,.082),[0,0,-1]);g.tornito(Y,I,[0,c,z+.166],[0,0,1],[[.026,0],[.03,.008],[.02,.018],[.012,.026],[.016,.036],[.012,.048],[0,.056]],8)
    g.tornito(Y,I,[0,c,z-.124],[0,0,-1],[[.03,0],[.018,.01],[.012,.02],[.015,.03],[.007,.042],[0,.048]],8)
    g.tavola(Y,I,-.049,.049,0,.02,-.104,.124,.004,'lrtd');g.tornito(Y,I,[0,.02,-.075],[0,1,0],[[.007,0],[.006,.004],[0,.005]],6);g.tornito(Y,I,[0,.02,.1],[0,1,0],[[.007,0],[.006,.004],[0,.005]],6)
    g.tubo(Y,I,[[0,.01,.02],[0,.045,.055],[0,.06,.11],[0,.05,.155],[0,.075,.19],[0,.115,.19],[0,c,.165]],[.0115,.011,.0105,.0105,.0105,.0105,.0115],6) // the scroll it hangs from
    g.tubo(Y,I,[[0,.018,-.06],[0,.05,-.085],[0,.075,-.06],[0,.06,-.035],[0,.045,-.048]],[.008,.007,.006,.006,.005],5,{capi:'b'})
    return}
  if(tipo==='barattolo'){
    if(X){g.tornito(X,B,[0,0,0],[0,1,0],[[.05,0],[.045,.03],[0,.035]],8);g.condotto(X,B,[[0,.03,0],[0,.075,-.01]],[[-.02,-.02],[.02,-.02],[.02,.02],[-.02,.02]]);g.tornito(X,V,[0,.08,-.03],[0,0,-1],[[.04,-.01],[.042,.05],[.026,.1],[0,.112]],7)}
    if(!Y)return
    const Z=K.sty(C.TRIM,H(2)<.5?[.74,.735,.71]:[.36,.37,.38],{seed:n});g.tornito(Y,Z,[0,0,0],[0,1,0],[[.056,0],[.056,.01],[.05,.02],[.049,.036],[.04,.044],[.026,.047]],12);g.tubo(Y,Z,[[0,.036,.006],[0,.066,.006],[0,.082,-.006],[0,.082,-.034]],[.024,.026,.03,.034],8);g.tornito(Y,Z,[0,.08,-.026],[0,0,-1],[[.036,-.012],[.05,-.008],[.052,.012],[.047,.016],[.042,.016]],12)
    for(let i=0;i<5;i++){const t=i/5*6.283+.3,c=Math.cos(t),s=Math.sin(t);g.condotto(Y,Z,[[c*.049,.08+s*.049,-.03],[c*.05,.08+s*.05,-.08],[c*.034,.08+s*.034,-.132],[0,.08,-.148]],[[-.0025,-.0025],[.0025,-.0025],[.0025,.0025],[-.0025,.0025]])}
    return}
  if(tipo==='collo'){
    const s=sporto,r=.19,q=[[0,.0,0],[0,.07,.005],[0,s*.17,.1],[0,s*.33,.255],[0,s*.46,.337],[0,s*.64,.37],[0,s*.82,.335],[0,s*.95,.245],[0,s,.13]]
    if(X){g.condotto(X,I,q,[[-.0075,-.005],[.0075,-.005],[0,.008]]);g.tornito(X,I,[0,s,0],[0,0,1],[[r-.008,-.108],[r-.055,-.024],[.048,.04],[.028,.1]],10);g.piano(X,V,Array.from({length:4},(_,i)=>[Math.cos(i*1.571+.8)*.1,s+Math.sin(i*1.571+.8)*.1,-.03]),[0,0,-1])}
    if(!Y)return
    g.tubo(Y,I,q,.0135,8);g.tornito(Y,V,[0,s,-.036],[0,0,-1],[[.02,0],[.045,.028],[.048,.05],[.03,.08],[0,.088]],9);g.tornito(Y,B,[0,s,0],[0,0,1],[[.02,-.0331],[r-.072,-.0331],[r-.03,-.075],[r-.014,-.11]],16);g.tornito(Y,I,[0,0,0],[0,1,0],[[.055,0],[.055,.008],[.045,.016],[.018,.022]],12)
    g.tornito(Y,I,[0,s,0],[0,0,1],[[r-.004,-.112],[r+.003,-.11],[r+.003,-.1],[r-.012,-.088],[r-.045,-.018],[r-.09,.024],[.055,.052],[.036,.062],[.034,.106],[.018,.114]],18);g.tubo(Y,I,[[0,.07,.005],[0,s*.3,-.0+.02],[0,s*.62,.355]],.005,5)
    return}
  // an opal globe; pendente: it hangs from the ceiling of a porch, y is the ceiling
  if(X){g.tornito(X,B,[0,0,0],[0,1,0],[[.062,0],[.05,.04],[0,.05]],8);g.tornito(X,V,[0,.12,0],[0,1,0],[[.04,-.082],[.075,-.05],[.086,0],[.06,.062],[0,.086]],9)}
  if(Y){g.tornito(Y,B,[0,0,0],[0,1,0],[[.068,0],[.068,.012],[.056,.022],[.054,.046],[.058,.052],[.04,.06]],14);for(const k of [0,2.1,4.2])g.tornito(Y,K.sty(C.DARK,OTTONE),[Math.cos(k)*.058,.05,Math.sin(k)*.058],[Math.cos(k),0,Math.sin(k)],[[.004,0],[.006,.008],[0,.01]],5)}
}
lampada.luce=({tipo='lanterna',sporto=.62}={})=>tipo==='collo'?[sporto,-.1]:tipo==='barattolo'?[.08,-.1]:tipo==='globo'?[.12,0]:[.135,-.05] // [out, up] from (o,y)

// House number: brass, black or white figures on the casing, the door or a plate. y: their lower edge. M 0, X 0, Y about 40 triangles a figure.
const CIFRE=[ // the strokes in a box .6 wide and 1 high
  [[...arco(.3,.7,.24,0,Math.PI,5),...arco(.3,.3,.24,Math.PI,Math.PI*2,5),[.54,.7]]],[[[.12,.8],[.34,1],[.34,0]]],[[...arco(.3,.73,.23,2.8,-.5,6),[.08,.04],[.56,.04]]],[[...arco(.29,.755,.21,2.6,-1.35,5),...arco(.29,.29,.25,1.4,-2.6,6)]],[[[.44,0],[.44,1],[.05,.3],[.58,.3]]],
  [[[.52,.96],[.14,.96],[.1,.52],...arco(.3,.32,.26,1.9,-2.5,6)]],[[[.45,.98],[.2,.72],[.07,.4],...arco(.31,.28,.24,2.9,-3.1,8)]],[[[.05,.96],[.55,.96],[.22,0]]],[[...arco(.3,.75,.2,-1.57,4.71,8)],[...arco(.3,.28,.25,1.57,7.85,8)]],[[[.15,.02],[.4,.28],[.53,.6],...arco(.29,.72,.24,0,6.2,8)]]]
export function numero({M,X,Y},K,F,u,o,y,{n=12,h=.1,stile,piastra,col,seed=0,inclina=0}={}){
  if(!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+n,k),s=String(n),m=g.mano,pl=piastra??H(1)<.3,S=K.sty(C.DARK,col||(pl?[.78,.76,.7]:scegli([OTTONE,FERRO,FERRO,[.44,.45,.46]],stile??H(2)))),w=h*.105,d=h*.045,pa=h*.74,W=s.length*pa,z0=pl?.006:0
  if(pl){const P=K.sty(C.TRIM,scegli([[.012,.03,.09],[.015,.016,.018],[.02,.06,.035]],H(3)),{seed:seed%200|0});g.tavola(Y,P,-W/2-h*.3,W/2+h*.3,0,z0,-h*.28,h*1.28,.003,'lrtd');for(const a of [-1,1])g.tornito(Y,K.sty(C.DARK,OTTONE),[a*(W/2+h*.16),z0,h*.5],[0,1,0],[[.005,0],[.004,.003],[0,.004]],6)}
  ;[...s].forEach((c,i)=>{const x0=-W/2+i*pa+(pa-h*.6)/2,giu=(H(10+i)-.5)*(H(4)<.25?.02:.003);for(const t of CIFRE[+c]||[]){const p=t.map(([a,b])=>[m*(x0+a*h),z0,b*h+giu]);g.condotto(Y,S,p,[[w,0],[w*.62,d],[-w*.62,d],[-w,0]],[p[0][2]-p[1][2],0,p[1][0]-p[0][0]],{chiuso:false,spigolo:2,capi:'ab'})}})
}

const quadro=(a,b=a)=>[[-a,-b],[a,-b],[a,b],[-a,b]],smusso=(a,c,b=a)=>[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]]
// Steps in front of a porch or a door. u: their middle, o: the face they lean on, y: the ground at their foot; the floor above lies at y+n*alz. n risers, n-1 treads, ped deep.
//   tipo 'legno' two boards a tread with a round nose, painted, bare in the middle · 'pietra' split bluestone or granite, hollowed by a century of boots · 'cemento' cast, chipped
//   M 40, X 0, Y 40 to 60 a tread
export function gradini({M,X,Y},K,F,u,o,y,{w=1.2,n=4,alz=.185,ped=.28,tipo='legno',col=[.3,.31,.3],alzata=BIANCO,fianchi=true,usura,seed=0,mat}={}){
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.3,k),a=w/2,q=seed%200|0,legno=tipo==='legno',us=usura??H(1),z=i=>i*alz,e=i=>(n-i)*ped,LG=K.sty(C.TRIM,[.27,.225,.17],{seed:q})
  if(legno){
    const S=K.sty(C.TRIM,col,{seed:q,g:y}),R=K.sty(C.TRIM,alzata,{seed:q,g:y,e:1e4}),t=.045,nz=.03
    for(let i=1;i<n;i++)g.tavola(M,S,-a,a,e(i)-ped-.02,e(i)+nz,z(i)-t,z(i),0,'lrtd')
    if(M){for(let i=0;i<n;i++)g.piano(M,R,[[-a+.02,e(i+1),z(i)-(i?0:.05)],[a-.02,e(i+1),z(i)-(i?0:.05)],[a-.02,e(i+1),z(i+1)-t+.001],[-a+.02,e(i+1),z(i+1)-t+.001]],[0,1,0]);if(fianchi)for(const s of [-1,1])for(let i=1;i<n;i++){const b=i>1?z(i-1)-t:-.05,c=z(i)-t;g.piano(M,R,[[s*(a-.02),0,b],[s*(a-.02),e(i),b],[s*(a-.02),e(i),c],[s*(a-.02),0,c]],[s,0,0],[0,b,e(i),b,e(i),c,0,c])}}
    if(!Y)return
    for(let i=1;i<n;i++){const f=e(i)+nz,m=e(i)-ped*.5,d=()=>.0045+.002*H(i*7+3),h1=d(),h2=d(),V={...S,col:mescola(S.col,LG.col,.12+.2*us*H(i+30))}
      g.profilo(Y,V,'u',-a-.004,a+.004,[[f-.06,z(i)-t-.004],[f-.012,z(i)-t-.004],[f-.001,z(i)-t+.004],[f+.004,z(i)-.026],[f,z(i)-.011],[f-.01,z(i)+h1-.004],[f-.024,z(i)+h1],[m+.004,z(i)+h1],[m+.002,z(i)-.004]],{capi:'ab',spigolo:.6,s0:-9})
      g.profilo(Y,S,'u',-a-.004,a+.004,[[m-.002,z(i)-.004],[m-.004,z(i)+h2],[e(i)-ped+.004,z(i)+h2]],{s0:-9})
      g.profilo(Y,R,'u',-a+.02,a-.02,[[e(i)+.0035,z(i)-t-.03],...quarto(e(i)+.006,z(i)-t-.026,e(i)+.022,z(i)-t-.005,2,1)],{s0:-9}) // the cove under the nose
      const c=(H(i+40)-.5)*.16;g.macchia(Y,V,[c,f-.012-.0,z(i)+h1],[.2+.16*us,0,0],[0,-(f-.012-m-.012),0],[0,0,1],LG.col,.35+.5*us,{sopra:1,taglio:.5});g.scaglie(Y,K,[-a+.02,f+.0015,z(i)-.037],[w-.04,0,0],[0,0,.018],[0,1,0],seed+i*3+u,Math.round(2+7*us),.075,.012) // (the nose loses its paint first)
      g.macchia(Y,R,[(H(i+110)-.5)*w*.4,e(i+1)-.0,z(i)+.004],[w*.3,0,0],[0,0,.07],[0,1,0],[.14,.13,.1],.4)
      if(H(i+50)<.55)g.foglia(Y,K.sty(C.TRIM,scegli(FOGLIE,H(i+60))),[(H(i+70)-.5)*w*.85,e(i)-ped+.05+.1*H(i+80),z(i)+.012],H(i+90)*6,.035+.02*H(i+95))}
    return}
  const S=mat||K.sty(tipo==='pietra'?scegli([L.BLUESTONE,L.GRANITE],H(2)):L.CONCRETE,tipo==='pietra'?[1,1,1]:[.86,.84,.78],{seed:q,g:y}),liscio=tipo==='cemento'
  for(let i=1;i<n;i++)g.tavola(M,S,-a,a,-.0,e(i),i>1?z(i-1)-.012:-.1,z(i)-.012,0,'lrt')
  g.piano(M,S,[[-a,0,z(n-1)-.03],[a,0,z(n-1)-.03],[a,0,z(n)],[-a,0,z(n)]].map(([p,r,s])=>[p,r+.002,s]),[0,1,0])
  if(!Y)return
  for(let i=1;i<n;i++){const k=liscio?4:7,f=e(i),j=(p,c)=>liscio?0:(H(p*3.1+c*7.7+i*19)-.5),av=Array.from({length:k+1},(_,p)=>-a-.004+(w+.008)*p/k),cavo=p=>-(.003+.007*us)*Math.pow(Math.cos(Math.max(-1,Math.min(1,av[p]/a))*1.5),2),z0=i>1?z(i-1)-.003:-.08
    const N=(p,c,d)=>{const x=j(p+1,c)-j(p-1,c),v=[-x*.5,1,d];const m=Math.hypot(...v);return v.map(s=>s/m)},r=liscio?.012:.007
    const righe=[[z0,.012,-.15,1],[lerp(z0,z(i),.5),.018,.1,2],[z(i)-r*2.2,.012,.25,3]].map(([h,s,d,c])=>av.map((p,x)=>[[p,f+.005+(liscio?0:.006)+s*j(x,c),h],N(x,c,d),p,h]))
    righe.push(av.map((p,x)=>[[p,f-r*.5+.006*j(x,4),z(i)-.002+cavo(x)*.6],[0,.55,.83],p,z(i)+.02]),av.map((p,x)=>[[p,f-.05,z(i)-.001+cavo(x)],[0,0,1],p,z(i)+.06]),av.map(p=>[[p,Math.max(0,f-ped-.02),z(i)-.001],[0,0,1],p,z(i)+ped]));g.rete(Y,S,righe)
    for(const s of [-1,1])g.piano(Y,S,[[s*(a+.004),0,z0],[s*(a+.004),f+.004,z0],[s*(a+.004),f-.002,z(i)-.004],[s*(a+.004),0,z(i)-.002]],[s,0,0])
    // green in the corner under every riser, cushions of moss on the side the sun never sees
    const no=g.nord([0,1,0]),vd=[.1,.115,.03];if(i<n-1)g.macchia(Y,S,[(H(i+100)-.5)*w*.3,f-ped+.012,z(i)-.0],[w*.42,0,0],[0,.07+.09*no,0],[0,0,1],vd,.25+.45*no);for(let q_=0;q_<Math.round(no*7*H(i+105)+no*2);q_++){const s=H(q_*3+i*11+120);muschio(g,Y,K,[-a+.04+(w-.08)*s,f-ped+.02+.02*H(q_+i*7+130),z(i)-.0],.022+.03*H(q_+i*5+140),seed+q_+i*9)}
    if(H(i+50)<.6)g.foglia(Y,K.sty(C.TRIM,scegli(FOGLIE,H(i+60))),[(H(i+70)-.5)*w*.85,f-ped+.05+.12*H(i+80),z(i)+.0095],H(i+90)*6,.035+.02*H(i+95))}
}

// A railing of a porch or of steps, from u-l/2 to u+l/2, o its middle; y the floor at its left end, dy how far it climbs to the right end. h: the hand rail's top.
//   tipo 'quadri' square balusters | 'torniti' turned | 'piatti' flat boards sawn to a shape | 'ferro' wrought iron · montanti where a newel stands: '', 'a', 'b', 'ab' · palla a ball on them
//   M 16 and 8 a newel, X 64 a metre, Y 60, turned 480, sawn 170 a metre
export function ringhiera({M,X,Y},K,F,u,o,y,{l=2,h=.9,dy=0,tipo='quadri',col=BIANCO,passo,montanti='ab',palla,hm=h+.1,seed=0}={}){
  const m=dy/l,a=u-l/2,g=penna(K,F,a,o,y),r=dy?penna(K,F,a,o,y,{b:Math.atan(m)}):g,cb=1/Math.hypot(1,m),Lg=l/cb,H=k=>K.hash(seed+u*.9,k),q=seed%200|0,fe=tipo==='ferro',S=fe?K.sty(C.DARK,FERRO,{seed:q}):K.sty(C.TRIM,col,{seed:q}),A={...S,fine:1},st=.05,or=fe?.006:st*.9,x0=montanti.includes('a')?or:0,x1=l-(montanti.includes('b')?or:0),p=passo||(tipo==='piatti'?.118:.125)
  const corr=(W,sez,z,capi)=>r.profilo(W,S,'u',x0/cb,x1/cb,sez.map(([s,t])=>[s,t+z*cb]),{chiuso:true,ta:m,tb:m,s0:-99,capi:capi||''})
  if(fe){corr(M,quadro(.017,.0045),h-.008);corr(X,quadro(.011,.0045),.1)
    if(Y){corr(Y,[[-.017,-.009],[.017,-.009],[.022,-.004],[.022,.001],[.013,.0066],[-.013,.0066],[-.022,.001],[-.022,-.004]],h-.0068);const n=Math.max(2,Math.round((x1-x0)/.115)),d=(x1-x0)/n;for(let i=1;i<n;i++){const x=x0+d*i,b=x*m;g.condotto(Y,A,[[x,0,b+.098],[x,0,b+h-.012]],quadro(.0062));if(i%2)g.tornito(Y,A,[x,0,b+h*.52],[0,0,1],[[.007,-.03],[.0135,-.012],[.0135,.012],[.007,.03]],5)}}
  }else{
    corr(M,quadro(.029,.0225),h-.026);corr(M,quadro(.0205,.025),.105)
    if(Y){corr(Y,[[-.02,-.052],[.02,-.052],[.024,-.047],[.026,-.04],[.034,-.034],[.037,-.022],[.033,-.009],[.02,.0005],[0,.0035],[-.02,.0005],[-.033,-.009],[-.037,-.022],[-.034,-.034],[-.026,-.04],[-.024,-.047]],h-.0035);corr(Y,[[-.024,-.029],[.024,-.029],[.024,.018],[.012,.031],[-.012,.031],[-.024,.018]],.105)}
    const n=Math.max(1,Math.round((x1-x0)/p)),d=(x1-x0)/n,z0=.13,z1=h-.05
    r.scaglie(Y,K,[x0/cb+.05,-.011,(h-.0005)*cb],[(x1-x0)/cb-.1,0,0],[0,.016,0],[0,0,1],seed+u*1.3,Math.round(l*(1+4*H(9))),.09,.013) // (hands and rain take the paint off the rail)
    for(let i=0;i<n;i++){const x=x0+d*(i+.5),b=x*m
      if(tipo==='piatti'){const e=z1-z0,k=.047,v=[[-.62,0],[-.62,.1],[-1,.16],[-.9,.3],[-.4,.42],[-.4,.5],[-.95,.62],[-1,.76],[-.62,.88],[-.62,1]].map(([s,t])=>[s*k,z0+t*e]),pl=[...v.map(([s,t])=>[-s+x,t+b]),...v.map(([s,t])=>[s+x,t+b]).reverse()];g.lastra(X,A,'o',-.0105,.0105,pl,{facce:'ab'});g.lastra(Y,A,'o',-.0135,.0135,pl.map(([s,t])=>[x+(s-x)*1.06,t]),{facce:'abo'});continue}
      const t=tipo==='torniti',k=t?.0105:.0118+.003;g.condotto(X,A,[[x,0,b+z0-.001],[x,0,b+z1+.002]],quadro(k),[1,0,0],{s0:-9})
      if(Y&&t){const e=z1-z0;g.tornito(Y,A,[x,0,b+z0],[0,0,1],[[.021,0],[.021,.13*e],[.0145,.17*e],[.0185,.3*e],[.015,.6*e],[.0205,.79*e],[.0145,.84*e],[.021,.88*e],[.021,e]],5)}}
  }
  // newels
  for(const [c,x] of [['a',0],['b',l]])if(montanti.includes(c)){const b=x*m,k=fe?.0115:.046,H0=b+(fe?h+.02:hm);g.condotto(M,S,[[x,0,b-.02],[x,0,H0]],quadro(k),[1,0,0],{s0:-9,capi:fe?'b':''})
    if(fe){if(Y)g.tornito(Y,S,[x,0,H0],[0,0,1],[[.017,-.004],[.017,.006],[.012,.012],[.026,.03],[.028,.046],[.016,.066],[0,.072]],8);continue}
    const t=st+.022;for(const W of [X])if(W){const P=[[-t,-t],[t,-t],[t,t],[-t,t],[-t,-t]];g.fascia(W,S,P.map(([i,j])=>[x+i,j,H0]),P.map(([i,j])=>[x+i,j,H0+.018]),1);g.fascia(W,S,P.map(([i,j])=>[x+i,j,H0+.018]),P.map(([i,j])=>[x+i*.12,j*.12,H0+.044]),1);g.piano(W,S,P.slice(0,4).map(([i,j])=>[x+i,j,H0]),[0,0,-1])}
    if(!Y)continue
    g.condotto(Y,S,[[x,0,b-.02],[x,0,H0]],smusso(st,.005),[1,0,0],{spigolo:2,s0:-9});for(const [z,s,e] of [[H0-.022,st+.012,.022],[b+.0,st+.009,.09]])g.condotto(Y,S,[[x,0,z],[x,0,z+e]],smusso(s,.005),[1,0,0],{spigolo:2,s0:-9,capi:'ab'})
    if(palla??H(3)<.4)g.tornito(Y,S,[x,0,H0+.03],[0,0,1],[[.03,0],[.022,.014],[.03,.024],[.05,.046],[.056,.07],[.048,.096],[.028,.114],[0,.12]],12)}
}

const SPESSORE={tornita:.13,smussata:.14,toscana:.2,rastremata:.26}
// A post of a porch. y: the floor, h up to the beam. d: its thickness. M 24 to 48, X 16 to 120, Y 90 to 420 triangles.
//   tipo 'tornita' turned between square blocks (Queen Anne, 1880-1905) | 'smussata' chamfered (Italianate, 1860-80) | 'toscana' round, with a swelling (1895-1920) | 'rastremata' tapered box on a pier (Craftsman, 1910-30)
//   mensole sawn brackets at its head, towards 'l', 'r' or both · piede how high the lower square block or the pier is · muro the pier's style, else painted boards
export function colonna({M,X,Y},K,F,u,o,y,{h=2.4,tipo='tornita',d=SPESSORE[tipo],col=BIANCO,mensole='',piede,muro,seed=0,g:suolo=y}={}){
  const g=penna(K,F,u,o,y),q=seed%200|0,S=K.sty(C.TRIM,col,{seed:q,g:suolo}),a=d/2,V=(W,z0,z1,sez,opt)=>g.condotto(W,S,[[0,0,z0],[0,0,z1]],sez,[1,0,0],{spigolo:2,s0:-9,...opt}),blocco=(z0,z1,k,c=.005,W=Y)=>V(W,z0,z1,smusso(k,c),{capi:(z0>.001?'a':'')+(z1<h-.001?'b':'')})
  if(tipo==='tornita'){
    const p=piede??.86,t=h-.36,D=t-p;V(M,0,p-.02,quadro(a-.003));V(M,t+.02,h,quadro(a-.003));V(M,p-.02,t+.02,g.cerchio(.034,5),{spigolo:.2})
    if(X){g.piano(X,S,quadro(a-.003).map(([i,j])=>[i,j,p-.02]),[0,0,1]);g.piano(X,S,quadro(a-.003).map(([i,j])=>[i,j,t+.02]),[0,0,-1])}
    if(Y){blocco(0,p-.012,a+.001);blocco(t+.012,h,a+.001);blocco(.0,.1,a+.012);blocco(h-.03,h,a+.014)
      g.tornito(Y,S,[0,0,0],[0,0,1],[[a*.82,p-.012],[a*.95,p+.01],[a*.95,p+.03],[a*.7,p+.044],[a*.66,p+.06],[a*.88,p+.082],[a*.88,p+.1],[a*.62,p+.13],[a*.72,p+D*.3],[a*.84,p+D*.5],[a*.72,p+D*.72],[a*.6,t-.12],[a*.86,t-.09],[a*.86,t-.076],[a*.66,t-.058],[a*.95,t-.034],[a*.95,t-.014],[a*.82,t+.012]],12)}
  }else if(tipo==='smussata'){
    const p=piede??.8,t=h-.42,c=a*.42;V(M,p,t,smusso(a-.008,c+.002),{});V(M,0,p,quadro(a-.003));V(M,t,h,quadro(a-.003));if(X)for(const [z,n] of [[p,1],[t,-1]])g.piano(X,S,quadro(a-.003).map(([i,j])=>[i,j,z]),[0,0,n])
    if(Y){V(Y,p+.045,t-.045,smusso(a+.001,c));blocco(0,p+.0035,a+.001,.004);blocco(t-.0035,h,a+.001,.004);const A=smusso(a+.001,c),B=smusso(a+.001,.004);for(const [z0,z1,P,Q] of [[p,p+.045,B,A],[t-.045,t,A,B]])g.fascia(Y,S,[...P,P[0]].map(([i,j])=>[i,j,z0]),[...Q,Q[0]].map(([i,j])=>[i,j,z1]),1) // (lamb's tongues)
      blocco(0,.13,a+.014,.006);blocco(p-.05,p-.022,a+.012,.006);blocco(t+.03,t+.055,a+.012,.006);blocco(h-.09,h-.05,a+.014,.008);blocco(h-.05,h,a+.03,.012)}
  }else if(tipo==='toscana'){
    const R=a,r=a*.84;g.tornito(M,S,[0,0,0],[0,0,1],[[R-.006,.05],[R-.004,h*.33],[r-.006,h-.1]],10);if(X){blocco(0,.055,R+.032,0.0001,X);blocco(h-.05,h,r+.045,.0001,X)}
    if(Y){blocco(0,.058,R+.036);blocco(h-.053,h,r+.049);g.tornito(Y,S,[0,0,0],[0,0,1],[[R+.034,.056],[R+.036,.075],[R+.03,.094],[R+.012,.102],[R+.012,.112],[R+.0015,.13],[R+.0035,h*.18],[R+.0035,h*.33],[lerp(R,r,.42)+.004,h*.62],[r+.001,h-.2],[r+.012,h-.196],[r+.014,h-.186],[r+.001,h-.178],[r+.001,h-.12],[r+.012,h-.108],[r+.036,h-.064],[r+.04,h-.05]],20)}
  }else{
    const p=piede??.92,W=.2,P=muro||S,c=(z0,z1,k0,k1,St=S,wr=M)=>{const A=quadro(k0),B=quadro(k1);g.fascia(wr,St,[...A,A[0]].map(([i,j])=>[i,j,z0]),[...B,B[0]].map(([i,j])=>[i,j,z1]),1)}
    c(0,p-.06,W,W,P);c(p-.06,p,W+.035,W+.035);if(M)g.piano(M,S,quadro(W+.035).map(([i,j])=>[i,j,p]),[0,0,1]);c(p,h-.06,.128,.092);if(X){g.piano(X,S,quadro(W+.035).map(([i,j])=>[i,j,p-.06]),[0,0,-1]);c(h-.06,h,.13,.13,S,X);g.piano(X,S,quadro(.13).map(([i,j])=>[i,j,h-.06]),[0,0,-1])}
    if(Y){blocco(p-.064,p+.004,W+.039,.007);c(p+.004,h-.064,.1325,.0965,S,Y);blocco(p+.004,p+.1,.146,.006);blocco(h-.064,h,.134,.006);blocco(h-.11,h-.084,.108,.005);if(!muro){blocco(.15,p-.064,W+.004,.006);blocco(0,.15,W+.02,.006)}}
  }
  // rain splashes up and the end grain drinks it: green-grey at the foot, bare spots
  if(Y){const [k,z]=tipo==='tornita'?[a+.001,.1]:tipo==='smussata'?[a+.001,.13]:tipo==='rastremata'&&!muro?[.204,.15]:[0,0];if(k)for(const [x,o_,m] of [[1,0,[0,1,0]],[0,1,[1,0,0]],[0,-1,[-1,0,0]]]){const p=[o_*k,x*k,z+.001],w=[x*k*.8,Math.abs(o_)*k*.8,0];g.macchia(Y,S,p,w,[0,0,.16+.16*g.nord(m)],m,[.17,.17,.1],.45+.3*g.nord(m));g.scaglie(Y,K,[p[0]-w[0]+m[0]*.003,p[1]-w[1]+m[1]*.003,z+.01],[w[0]*2,w[1]*2,0],[0,0,.09],m,seed+u+o_,2,.04,.02)}}
  // sawn brackets: a quarter with a ball where the saw turned
  for(const s of [-1,1])if(mensole.includes(s<0?'l':'r')){const e=(tipo==='toscana'?a*.84:a)+.002,m=.36,b_=.42,q_=[[0,0],[m,0],[m,-.035],[m*.86,-.045],[m*.8,-.09],[m*.62,-.1],[m*.5,-.15],[m*.52,-.2],[m*.4,-.23],[m*.29,-.22],[m*.23,-.29],[m*.24,-.35],[m*.13,-.38],[.03,-b_],[0,-b_]].map(([i,j])=>[s*(e+i),h-(tipo==='rastremata'?.066:.032)+j]);g.lastra(X,S,'o',-.017,.017,q_,{facce:'abo',spigolo:.8})}
}

// The electric meter with its conduit from the weatherhead under the eave to the ground. y: the ground, h: the weatherhead. M 0, X 70, Y 420 triangles.
export function contatore({M,X,Y},K,F,u,o,y,{h=5.2,m=1.55,quadroElettrico,muro,uoff=0,seed=0}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.7,k),q=seed%200|0,Z=K.sty(C.TRIM,[.4,.41,.42],{seed:q}),T=K.sty(C.DARK,[.36,.37,.38],{seed:q}),V=K.sty(C.DARK,[.1,.105,.105]),qe=quadroElettrico??H(1)<.5
  g.tavola(X,Z,-.1,.1,0,.085,m-.19,m+.17,0,'lrtd');g.tornito(X,V,[0,.085,m],[0,1,0],[[.08,0],[.08,.06],[.045,.095],[0,.1]],8);for(const [a,b] of [[m+.17,h],[-.05,m-.19]])g.condotto(X,T,[[0,.032,a],[0,.032,b]],quadro(.0145),[1,0,0],{s0:-9});if(qe)g.tavola(X,Z,.2,.44,0,.09,m-.26,m+.16,0,'lrtd')
  if(!Y)return
  g.tavola(Y,Z,-.104,.104,0,.0885,m-.194,m+.174,.007,'lrtd');g.tavola(Y,Z,-.094,.094,.0885,.0925,m-.184,m+.105,.002,'lrtd');g.tornito(Y,Z,[0,.0885,m],[0,1,0],[[.1,0],[.1,.016],[.094,.022],[.086,.022]],18)
  g.tornito(Y,V,[0,.0885,m],[0,1,0],[[.0845,.02],[.0845,.058],[.078,.078],[.062,.0915]],18);g.tornito(Y,K.sty(C.DARK,[.42,.42,.4]),[0,.0885,m],[0,1,0],[[.062,.0915],[.05,.096],[0,.099]],18);g.piano(Y,K.sty(C.DARK,[.02,.02,.022]),[[-.034,.1885,m+.004],[.034,.1885,m+.004],[.034,.1885,m+.026],[-.034,.1885,m+.026]],[0,1,0])
  g.piano(Y,K.sty(C.TRIM,[.66,.65,.6]),[[-.04,.0958,m-.17],[.02,.0958,m-.17],[.02,.0958,m-.128],[-.04,.0958,m-.128]],[0,1,0]);g.tornito(Y,T,[.075,.0885,m-.1],[0,1,0],[[.007,0],[.007,.012],[0,.014]],6)
  for(const [a,b] of [[m+.17,h],[-.05,m-.19]])g.condotto(Y,T,[[0,.032,a],[0,.032,b]],g.cerchio(.0225,10),[1,0,0],{spigolo:.3,s0:-9})
  for(const [z,s] of [[m+.172,1],[m-.192,-1]])g.tornito(Y,T,[0,.032,z],[0,0,s],[[.032,0],[.032,.022],[.026,.03]],8);for(let z=m+.75;z<h-.3;z+=1.3){g.tavola(Y,T,-.03,.03,.0,.058,z,z+.02,.002,'lrtd');for(const s of [-1,1])g.tavola(Y,T,s*.043-.014,s*.043+.014,0,.004,z,z+.02,.001,'lrtd')}
  // the hood the wires come out of, their drip loops, the bolt that holds the drop
  g.tubo(Y,T,[[0,.032,h-.01],[0,.032,h+.05],[0,.06,h+.095],[0,.11,h+.1]],[.026,.034,.042,.036],10,{capi:'b'});const N=K.sty(C.DARK,[.02,.02,.021]);for(const i of [-1,0,1])g.tubo(Y,N,[[i*.016,.1,h+.095],[i*.03,.17,h+.03],[i*.05-.03,.2,h-.12],[-.13+i*.02,.17,h-.1],[-.2,.1+i*.012,h+.08]],.0062,5)
  g.tornito(Y,T,[-.2,0,h+.09],[0,1,0],[[.03,0],[.03,.006],[.008,.01],[.008,.12],[.016,.125],[0,.135]],7)
  g.tubo(Y,K.sty(C.DARK,[.2,.12,.05]),[[.07,.03,m-.192],[.085,.012,m-.3],[.085,.01,.25],[.1,.02,.0],[.1,.05,-.06]],.0042,4) // the ground wire
  if(qe){g.tavola(Y,Z,.196,.444,0,.0935,m-.264,m+.164,.007,'lrtd');g.tavola(Y,Z,.212,.428,.0935,.0985,m-.248,m+.148,.003,'lrtd');g.tavola(Y,T,.405,.42,.0985,.108,m-.08,m-.03,.002,'lrtd');g.condotto(Y,T,[[.1,.045,m-.12],[.2,.045,m-.12]],g.cerchio(.017,8),[0,0,1],{spigolo:.3});g.piano(Y,K.sty(C.TRIM,[.62,.45,.05]),[[.29,.1018,m+.05],[.35,.1018,m+.05],[.35,.1018,m+.1],[.29,.1018,m+.1]],[0,1,0])}
  g.macchia(Y,Z,[.03,.0942,m-.105],[.02,0,0],[0,0,-.07],[0,1,0],RUGGINE,.7);if(qe)g.macchia(Y,Z,[.412,.0985,m-.082],[.012,0,0],[0,0,-.11],[0,1,0],RUGGINE,.7)
  if(muro){g.macchia(Y,muro,[.02,0,m-.2],[.07,0,0],[0,0,-.55-.4*H(5)],[0,1,0],RUGGINE,.5,{parete:uoff});if(qe)g.macchia(Y,muro,[.37,0,m-.27],[.04,0,0],[0,0,-.3-.4*H(6)],[0,1,0],RUGGINE,.4,{parete:uoff})}
}

// An air conditioner in the lower sash. y: the sill, vano: the opening's width between the jambs, dep: how deep the sash lies. M 0, X 26, Y 190. muro: the wall's style, uoff: its offset, for the rust that ran down
export function condizionatore({M,X,Y},K,F,u,o,y,{w=.52,h=.37,vano=.8,dep=.13,sporto=.34,col=[.62,.6,.54],muro,uoff=0,seed=0}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*2.1,k),q=seed%200|0,S=K.sty(C.TRIM,col,{seed:q}),a=w/2,z=.03,B=K.sty(C.LATTICE,[.32,.32,.31],{seed:1}),P=K.sty(C.TRIM,[.7,.69,.63],{seed:q}),N=K.sty(C.DARK,[.012,.012,.012])
  g.tavola(X,S,-a,a,-dep,sporto,z,z+h,0,'lrtd');for(const s of [-1,1])g.piano(X,P,[[s*a,-dep+.075,z],[s*vano/2,-dep+.075,z],[s*vano/2,-dep+.075,z+h],[s*a,-dep+.075,z+h]],[0,1,0]);if(!Y)return
  // the cabinet's rim round its coil, seams, louvres at the sides and on top
  const e=.028;for(const [x0,x1,y0,y1,k] of [[-a-.004,-a+e,z-.004,z+h+.004,'lrtd'],[a-e,a+.004,z-.004,z+h+.004,'lrtd'],[-a+e,a-e,z+h-e,z+h+.004,'td'],[-a+e,a-e,z-.004,z+e,'td']])g.tavola(Y,S,x0,x1,sporto-.05,sporto+.008,y0,y1,.004,k)
  for(let i=1;i<10;i++){const t=lerp(z+e,z+h-e,i/10);g.profilo(Y,S,'u',-a+e-.002,a-e+.002,[[sporto+.0035,t-.004],[sporto+.0075,t-.003],[sporto+.0075,t+.002],[sporto+.0035,t+.004]])}g.tavola(Y,S,-.008,.008,sporto,sporto+.0105,z+e,z+h-e,.002,'lr') // (ribs before the fins)
  g.piano(Y,B,[[-a+e,sporto+.0035,z+e],[a-e,sporto+.0035,z+e],[a-e,sporto+.0035,z+h-e],[-a+e,sporto+.0035,z+h-e]],[0,1,0])
  for(const s of [-1,1])for(let i=0;i<7;i++){const t=z+.1+i*.034;g.piano(Y,N,[[s*(a+.0032),.05,t],[s*(a+.0032),sporto-.1,t],[s*(a+.0032),sporto-.1,t+.011],[s*(a+.0032),.05,t+.011]],[s,0,0]);g.piano(Y,S,[[s*(a+.0032),.05,t+.011],[s*(a+.0032),sporto-.1,t+.011],[s*(a+.013),sporto-.1,t+.004],[s*(a+.013),.05,t+.004]],[s*.6,0,.8])}
  g.tavola(Y,S,-a-.0045,a+.0045,-.02,.0,z-.002,z+h+.0045,.002,'lrt')
  // pleated panels to the jambs, the rail over it, two struts to the wall
  for(const s of [-1,1]){const k=7,x=i=>s*lerp(a,vano/2,i/k);for(let i=0;i<k;i++){const d0=-dep+(i%2?.092:.08),d1=-dep+(i%2?.08:.092);g.piano(Y,P,[[x(i),d0,z],[x(i+1),d1,z],[x(i+1),d1,z+h],[x(i),d0,z+h]],[0,1,0])}g.condotto(Y,K.sty(C.DARK,[.2,.2,.2]),[[s*(a-.06),sporto-.09,z-.002],[s*(a-.06),.008,z-.26]],quadro(.009,.012),[1,0,0]);g.tavola(Y,K.sty(C.DARK,[.2,.2,.2]),s*(a-.06)-.02,s*(a-.06)+.02,0,.005,z-.31,z-.24,.001,'lrtd')}
  g.tavola(Y,P,-vano/2,vano/2,-dep+.05,-dep+.1,z+h+.004,z+h+.03,.003,'td');g.macchia(Y,S,[-a*.5,sporto+.008,z+.024],[.06,0,0],[0,0,-.026],[0,1,0],RUGGINE,.8)
  if(muro)for(const x of [-a+.06,a-.06])g.macchia(Y,muro,[x,0,z-.31],[.03,0,0],[0,0,-.35-.3*H(3)],[0,1,0],RUGGINE,.5,{parete:uoff})
}

// A wrought arm that holds a shop's board across the pavement: along o, the board hangs under it, its two faces look along the wall. y: the arm. M 26, X 30, Y 330.
//   w,h the board · sporto the arm's length. insegna.faccia({…}) says where the lettering goes: {o0,o1,y0,y1,s}, s: half the board's thickness, from (u,o,y)
export function insegna({M,X,Y},K,F,u,o,y,{w=.86,h=.6,sporto=w+.28,col=[.05,.06,.055],bordo=[.34,.24,.07],tipo,seed=0}={}){
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*.77,k),I=K.sty(C.DARK,FERRO),S=K.sty(C.TRIM,col,{seed:seed%200|0}),q=insegna.faccia({w,h,sporto}),t=tipo??(H(1)<.5?0:1),s=q.s
  g.condotto(M,I,[[0,0,0],[0,sporto-.02,0]],quadro(.012),[1,0,0],{capi:'b'})
  if(M){for(const k of [-1,1])g.piano(M,S,[[k*s,q.o0,q.y0],[k*s,q.o1,q.y0],[k*s,q.o1,q.y1],[k*s,q.o0,q.y1]],[k,0,0]);for(const [a,b,n] of [[[q.o0,q.y0],[q.o0,q.y1],[0,-1,0]],[[q.o1,q.y0],[q.o1,q.y1],[0,1,0]],[[q.o0,q.y1],[q.o1,q.y1],[0,0,1]],[[q.o0,q.y0],[q.o1,q.y0],[0,0,-1]]])g.piano(M,S,[[-s,...a],[s,...a],[s,...b],[-s,...b]],n)}
  if(!Y)return
  g.condotto(Y,I,[[0,0,0],[0,sporto,0]],quadro(.0155,.0155),[1,0,0]);g.tornito(Y,I,[0,sporto,0],[0,1,0],[[.018,-.004],[.018,.008],[.012,.016],[.026,.036],[.028,.05],[.012,.075],[0,.082]],9);g.tavola(Y,I,-.032,.032,0,.009,t?-.36:-.1,t?.08:.4,.002,'lrtd');for(const z of t?[.05,-.33]:[-.07,.37])g.tornito(Y,I,[0,.009,z],[0,1,0],[[.011,0],[.01,.005],[0,.007]],6)
  if(t){const n=11,p=[];for(let i=0;i<=n;i++){const k=i/n,a=-1.57+k*4.4,r=.13*(1-.72*k);p.push([0,.17+Math.cos(a+3.14)*r*1.0-.0,-.15-Math.sin(a+3.14)*r*-1.0])}g.tubo(Y,I,[[0,.012,-.33],[0,.05,-.3],...p.slice(2)],.0085,5);g.tubo(Y,I,[[0,.012,-.3],[0,.14,-.235],[0,.3,-.1],[0,.44,-.012]],.0085,5)} // a scroll in the corner below the arm
  else{g.tubo(Y,I,[[0,.012,.36],[0,sporto*.62,.012]],.0065,5);const p=[];for(let i=0;i<=12;i++){const k=i/12,a=k*5.2,r=.085*(1-.7*k);p.push([0,.13+Math.cos(a)*r,.1+Math.sin(a)*r])}g.tubo(Y,I,p,.007,5)}
  for(const c of [q.o0+.1,q.o1-.1]){g.tubo(Y,I,[[0,c,.02],[.012,c,.0],[0,c,-.028],[-.012,c,0],[0,c,.021]],.0035,4);g.tubo(Y,I,[[.0,c-.011,-.03],[0,c,-.022],[0,c+.011,-.03],[0,c+.011,-.05],[0,c,-.06],[0,c-.011,-.05],[0,c-.011,-.031]],.0035,4)
    g.tubo(Y,I,[[0,c,q.y1+.022],[.011,c,q.y1+.012],[0,c,q.y1-.006]],.0045,4)}
  // the board's moulded rim, gilt
  const G=K.sty(C.TRIM,bordo,{seed:seed%200|0}),giro=d=>[[q.o0-.0032+d,q.y0-.0032+d],[q.o1+.0032-d,q.y0-.0032+d],[q.o1+.0032-d,q.y1+.0032-d],[q.o0-.0032+d,q.y1+.0032-d]],an=[[0,.0032,.55],[.007,.0115,.0],[.02,.0125,-.35],[.03,.0068,.35],[.036,.0055,-.7],[.041,.0032,0]].map(([d,h,m])=>[giro(d),s+h,m])
  for(const k of [-1,1])for(let r=1;r<an.length;r++)for(let i=0;i<4;i++){const j=(i+1)%4,[A,ha,m]=an[r-1],[D,hd]=an[r],v=[[0,-1],[1,0],[0,1],[-1,0]][i];g.piano(Y,G,[[k*ha,...A[i]],[k*ha,...A[j]],[k*hd,...D[j]],[k*hd,...D[i]]],[k,v[0]*m,v[1]*m])}
  for(const [a,b,n] of [[[q.o0-.0032,q.y0-.0032],[q.o0-.0032,q.y1+.0032],[0,-1,0]],[[q.o1+.0032,q.y0-.0032],[q.o1+.0032,q.y1+.0032],[0,1,0]],[[q.o0-.0032,q.y1+.0032],[q.o1+.0032,q.y1+.0032],[0,0,1]],[[q.o0-.0032,q.y0-.0032],[q.o1+.0032,q.y0-.0032],[0,0,-1]]])g.piano(Y,G,[[-s-.0032,...a],[s+.0032,...a],[s+.0032,...b],[-s-.0032,...b]],n)
}
insegna.faccia=({w=.86,h=.6,sporto=w+.28}={})=>({o0:sporto-.1-w,o1:sporto-.1,y0:-.075-h,y1:-.075,s:.019})

// Two flood lamps on a round plate with the eye that turns them on, over garage doors and at back doors since 1980. y: the plate's middle. M 0, X 16, Y 190 triangles
export function faretti({X,Y},K,F,u,o,y,{seed=0}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.7,k),S=K.sty(C.TRIM,H(1)<.6?BIANCO:[.09,.066,.05],{seed:seed%200|0});g.tornito(X,S,[0,0,0],[0,1,0],[[.05,0],[.05,.03],[0,.03]],6);if(!Y)return
  g.tornito(Y,S,[0,0,0],[0,1,0],[[.057,0],[.057,.022],[.05,.034],[0,.036]],12)
  for(const s of [-1,1]){const c=[s*.085,.1,-.03+.02*H(s+4)],d=[s*(.35+.4*H(s+6)),.8,-.75],l=Math.hypot(...d),n=d.map(v=>v/l);g.tubo(Y,S,[[s*.02,.034,0],[s*.05,.065,.004],c],.009,6);g.tornito(Y,S,c,n,[[.012,-.045],[.026,-.035],[.03,0],[.046,.055],[.05,.08],[.046,.082],[.0455,.07]],10);g.tornito(Y,K.sty(C.LAMP,[1,1,1]),c,n,[[.045,.074],[.03,.082],[0,.085]],10)}
  g.tornito(Y,S,[0,.045,-.045],[0,.55,-.84],[[.012,-.03],[.024,-.02],[.026,.02],[.021,.034]],9);g.tornito(Y,K.sty(C.DARK,[.05,.012,.014]),[0,.045,-.045],[0,.55,-.84],[[.021,.03],[.014,.043],[0,.047]],9)
}

// A satellite dish on its arm at a wall. y: the middle of its foot plate. It looks to the south-west and 34 degrees up, where the satellites stand over Texas; at a wall that does not
// see them nothing is drawn (returns false). M 0, X 44, Y 330 triangles. muro, uoff: the wall, for the rust below
export function parabola({X,Y},K,F,u,o,y,{r=.29,muro,uoff=0,seed=0}={}){
  const d=[-.57,.56,.6],a=[F.tx*d[0]+F.tz*d[2],F.nx*d[0]+F.nz*d[2],d[1]],l=Math.hypot(...a);for(let i=0;i<3;i++)a[i]/=l;if(a[1]<.12)return false;if(!X&&!Y)return true
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.3,k),S=K.sty(C.TRIM,H(1)<.7?[.56,.57,.57]:[.2,.205,.215],{seed:seed%200|0}),I=K.sty(C.DARK,[.38,.39,.4]),V=K.sty(C.DARK,[.03,.03,.032]),c=[0,.2+r*.55*Math.max(.3,Math.abs(a[0]))+.06,.42],e0=[a[1],-a[0],0],m=Math.hypot(e0[0],e0[1]),e=e0.map(v=>v/m),f=[a[1]*e[2]-a[2]*e[1],a[2]*e[0]-a[0]*e[2],a[0]*e[1]-a[1]*e[0]],s=f[2]<0?-1:1,su=f.map(v=>v*s),P=(x,z,h)=>[0,1,2].map(i=>c[i]+e[i]*x+su[i]*z+a[i]*h)
  // the bowl, hollow side to the sky: h=k*r*r
  const k=.13/r,guscio=(W,n,q,lato,d_)=>{if(!W)return;const righe=[];for(let j=0;j<=q;j++){const t=j/q*r,w=2*k*t,L_=Math.hypot(1,w);righe.push(Array.from({length:n+1},(_,i)=>{const p=i/n*6.2832,x=Math.cos(p),z=Math.sin(p);return [P(x*t,z*t*1.09,k*t*t*r+d_),[0,1,2].map(i_=>(a[i_]-(e[i_]*x+su[i_]*z)*w*r)/L_*lato),x*t,z*t]}))}g.rete(W,S,righe)}
  guscio(X,8,1,1,0);guscio(X,8,1,-1,-.004);g.tubo(X,I,[[0,.01,0],[0,c[1]-.05,.0],[0,c[1]-.03,c[2]-.02]],.016,4)
  if(!Y)return true
  guscio(Y,18,4,1,.0155);guscio(Y,18,3,-1,-.0165);{const n=18,A=[],B=[];for(let i=0;i<=n;i++){const p=i/n*6.2832,x=Math.cos(p),z=Math.sin(p),q=[0,1,2].map(j=>e[j]*x+su[j]*z);A.push([P(x*r,z*r*1.09,k*r*r*r-.0165),q,i*.1,0]);B.push([P(x*r,z*r*1.09,k*r*r*r+.0155),q,i*.1,.02])}g.rete(Y,S,[A,B])}
  g.tubo(Y,I,[[0,.0,0],[0,c[1]-.09,.0],[0,c[1]-.05,.04],[0,c[1]-.045,c[2]-.0]],.021,8);g.tavola(Y,I,-.05,.05,0,.006,-.09,.09,.002,'lrtd');for(const x of [-.034,.034])for(const z of [-.068,.068])g.tornito(Y,V,[x,.006,z],[0,1,0],[[.009,0],[.008,.006],[0,.007]],6)
  const b=P(0,-r*1.09,k*r*r*r-.01),q=P(0,-r*.62,.47);g.tubo(Y,I,[P(0,0,-.03),P(0,-r*.9,-.0),b,q],[.012,.012,.011,.01],6);{const v=[0,1,2].map(i=>P(0,0,.05)[i]-q[i]),h=Math.hypot(...v),n=v.map(x=>x/h);g.tornito(Y,S,q,n,[[0,-.071],[.02,-.07],[.03,-.06],[.03,.0],[.024,.01],[.024,.03],[.034,.045],[.034,.055],[0,.058]],9)}
  g.tubo(Y,V,[P(0,-r*.55,.44),[c[0]+.01,c[1]-.03,.06],[.012,.05,-.05],[.02,.006,-.16],[.03,.006,-.7],[.02,.006,-1.35]],.0036,4)
  if(muro)g.macchia(Y,muro,[0,0,-.09],[.05,0,0],[0,0,-.35-.4*H(4)],[0,1,0],RUGGINE,.4,{parete:uoff});return true
}
// A ladder somebody left leaning at the wall. y: the ground, h how high it reaches. M 12, X 30, Y 260 triangles. tipo 'legno' | 'alluminio' in two sections with orange caps
export function scalaPioli({M,X,Y},K,F,u,o,y,{h=3.5,piede=.24,tipo,seed=0}={}){
  const H=k=>K.hash(seed+u*1.9,k),le=(tipo??(H(1)<.5?'legno':'alluminio'))==='legno',p=penna(K,F,u,o+piede*h+.03,y,{c:-Math.atan(piede),b:(H(2)-.5)*.05}),l=h*Math.hypot(1,piede),S=K.sty(le?C.TRIM:C.DARK,le?scegli([[.33,.27,.19],[.24,.2,.155],[.3,.12,.035]],H(3)):[.42,.43,.44],{seed:seed%200|0}),R=le?.0:0,w=le?.21:.2,n=Math.floor((l-.25)/.305),v=.033+R
  for(const s of [-1,1]){const x=t=>s*(w-(le?.045*t:0));if(le){if(M)p.fascia(M,S,[[x(0)-.012,-.03,0],[x(0)-.012,.03,0],[x(0)+.012,.03,0],[x(0)+.012,-.03,0]].reverse(),[[x(1)-.012,-.03,l],[x(1)-.012,.03,l],[x(1)+.012,.03,l],[x(1)+.012,-.03,l]].reverse(),1);if(Y)p.condotto(Y,S,[[x(0),0,-.0],[x(1),0,l+.004]],smusso(.0155,.004,.0335),[1,0,0],{capi:'b',spigolo:2,s0:-9})}
    else{if(M)p.tavola(M,S,s*w-.012,s*w+.012,-.035,.035,.05,l,0,'lr');if(Y){p.tavola(Y,S,s*w-.0155,s*w+.0155,-.0385,.0385,.02,l*.62,.003,'lrt');p.tavola(Y,S,s*(w-.036)-.014,s*(w-.036)+.014,-.065,-.012,l*.5,l+.35,.003,'lrt');const O=K.sty(C.TRIM,[.5,.13,.015]);p.tavola(Y,O,s*w-.021,s*w+.021,-.044,.044,-.005,.07,.004,'lrt');p.tavola(Y,O,s*(w-.036)-.017,s*(w-.036)+.017,-.068,-.009,l+.3,l+.36,.004,'lrtd')}}}
  for(let i=0;i<n;i++){const z=.28+i*.305,b=w-(le?.045*z/l:0)-.01;if(X)p.piano(X,S,[[-b,le?.006:.012,z-.013],[b,le?.006:.012,z-.013],[b,le?.006:.012,z+.013],[-b,le?.006:.012,z+.013]],[0,1,0]);if(Y)p.tubo(Y,S,[[-b,0,z],[b,0,z]],le?[.0165,.0165]:.0175,7);if(Y&&le&&i<n-1&&H(i+20)<.4)p.macchia(Y,S,[0,.0165,z+.012],[.1,0,0],[0,0,-.02],[0,1,0],[.4,.36,.29],.5)}
}
// The garden hose on its hanger beside the tap. y: the hanger's middle, some 95 cm over the ground (terra: how far down that is). M 0, X 72, Y 900 triangles
export function gomma({X,Y},K,F,u,o,y,{terra=.95,muro,uoff=0,seed=0}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.1,k),S=K.sty(C.TRIM,scegli([[.02,.1,.04],[.025,.028,.03],[.32,.29,.2],[.02,.07,.16]],H(1)),{seed:seed%200|0}),I=K.sty(C.DARK,[.09,.1,.095]),O=K.sty(C.DARK,OTTONE),giri=4,anello=(R,cx,cz,q,n)=>Array.from({length:n+1},(_,i)=>{const t=i/n*6.2832+1.57;return [cx+Math.cos(t)*R,q,cz+Math.sin(t)*R*1.22]})
  const morbido=(p,n=5)=>p.slice(1).flatMap((b,i)=>{const a=p[i],z=p[i-1]||a.map((v,c)=>2*v-b[c]),d=p[i+2]||b.map((v,c)=>2*v-a[c]);return Array.from({length:n},(_,k)=>{const t=(k+1)/n;return a.map((v,c)=>.5*(2*v+(b[c]-z[c])*t+(2*z[c]-5*v+4*b[c]-d[c])*t*t+(3*v-z[c]-3*b[c]+d[c])*t*t*t))})}).reduce((l,q)=>(l.push(q),l),[p[0]])
  if(X)g.condotto(X,S,anello(.182,0,-.106,.062,16),quadro(.024,.007),[0,1,0],{s0:-9});if(!Y)return
  for(let i=0;i<giri;i++)g.tubo(Y,S,anello(.176+.012*(H(i+3)-.3)+(i%2)*.012,.012*(H(i+8)-.5),-.1-.012*H(i+12),.0345+i*.0205,28),.0102,6,{su:[0,1,0]})
  // the hanger: a bent sheet with two lips
  g.tavola(Y,I,-.06,.06,0,.004,-.11,.12,.002,'lrtd');g.profilo(Y,I,'u',-.075,.075,[[.0,.062],[.03,.075],[.1,.072],[.112,.08],[.118,.13],[.114,.13],[.108,.086],[.03,.082],[.0,.07]],{capi:'ab',spigolo:.8});for(const x of [-.035,.035])g.tornito(Y,O,[x,.004,.095],[0,1,0],[[.007,0],[.005,.004],[0,.005]],5)
  // the tap on its pipe, the hose screwed to it, the other end down to the grass with its nozzle
  const s=H(2)<.5?-1:1,x=s*.42,z=-.32;g.tornito(Y,O,[x,0,z],[0,1,0],[[.034,0],[.034,.006],[.014,.01],[.014,.075],[.019,.08],[.019,.11],[0,.112]],9);g.tubo(Y,O,[[x,.09,z],[x,.115,z-.015],[x,.122,z-.055]],[.012,.013,.0155],7,{capi:'b'});g.tubo(Y,O,[[x,.095,z],[x,.095,z+.045]],.0055,5);g.tornito(Y,K.sty(C.DARK,H(5)<.6?[.25,.02,.015]:FERRO),[x,.095,z+.045],[0,0,1],[[.0,-.002],[.014,-.002],[.029,.0],[.031,.006],[.029,.011],[.012,.007],[0,.009]],9)
  g.tubo(Y,S,morbido([[x,.122,z-.055],[x,.13,z-.17],[x-s*.1,.11,z-.26],[x-s*.24,.07,z-.16],[x-s*.27,.055,z+.02]]),.0102,6)
  g.tubo(Y,S,morbido([[-s*.19,.1,-.1],[-s*.2,.11,-.35],[-s*.215,.12,-terra+.2],[-s*.24,.17,-terra+.03],[-s*.34,.27,-terra+.0125],[-s*.5,.3,-terra+.0125],[-s*.6,.22,-terra+.0125]],4).map(q=>[q[0],q[1],Math.max(q[2],-terra+.0112)]),.0102,6);g.tornito(Y,O,[-s*.6,.22,-terra+.0145],[-s*.75,-.65,0],[[.0125,0],[.0145,.012],[.011,.03],[.009,.07],[.013,.085],[0,.086]],8)
  if(muro)g.macchia(Y,muro,[x,0,z-.03],[.04,0,0],[0,0,-.4],[0,1,0],[.1,.1,.06],.32,{parete:uoff})
}
// The letter box beside a door, mail looking out, the paper in its hooks. y: its lower edge, about 1.25 m. M 0, X 10, Y 250 triangles. tipo 0 sheet metal with a lid, 1 cast iron with an eagle's back
export function cassetta({X,Y},K,F,u,o,y,{tipo,seed=0}={}){
  if(!X&&!Y)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*2.1,k),n=seed%200|0,S=K.sty(H(1)<.5?C.DARK:C.TRIM,H(1)<.5?[.02,.021,.022]:scegli([[.025,.03,.032],[.4,.38,.33],[.03,.07,.045],[.25,.03,.02]],H(2)),{seed:n}),w=.19,h=.17,d=.095,O=K.sty(C.DARK,OTTONE);g.tavola(X,S,-w,w,0,d-.012,0,h,0,'lrtd');if(!Y)return
  g.tavola(Y,S,-w-.0035,w+.0035,0,d-.0085,-.0035,h-.03,.004,'lrd');for(const s of [-1,1])g.piano(Y,S,[[s*(w+.0035),0,h-.03],[s*(w+.0035),d-.0085,h-.03],[s*(w+.0035),.02,h+.045],[s*(w+.0035),0,h+.045]],[s,0,0])
  const su=.012+.02*H(3);g.profilo(Y,S,'u',-w-.009,w+.009,[[d+.003,h-.048+su*.6],[d+.007,h-.044+su*.6],[d+.002,h-.02+su*.5],[.024,h+.052],[.012,h+.058],[0,h+.058],[0,h+.051],[.02,h+.046],[d-.003,h-.024+su*.5]],{spigolo:.5,chiuso:true,capi:'ab'})
  g.tornito(Y,O,[0,d-.0085,h*.42],[0,1,0],[[.013,0],[.012,.003],[.006,.004],[0,.004]],8);g.tavola(Y,S,-.12,.12,d-.0085,d-.0045,h*.2,h*.62,.0015,'lrtd')
  // letters, a card, a catalogue
  for(let i=0;i<3;i++){const c=[[.74,.72,.66],[.62,.55,.42],[.5,.6,.68],[.7,.7,.72]][Math.floor(H(i+5)*4)],q=penna(K,F,u+(H(i+9)-.5)*.16,o+.028+i*.0135,y+h-.06,{b:(H(i+13)-.5)*.3}),l=.1+.02*H(i+17),z=.115+.03*H(i+21),P_=K.sty(C.TRIM,c);if(H(4)<.75){for(const s of [1,-1])q.piano(Y,P_,[[-l,s*.001,0],[l,s*.001,0],[l,s*.001,z],[-l,s*.001,z]],[0,s,0]);if(i===2)q.piano(Y,K.sty(C.TRIM,[.3,.05,.04]),[[l-.03,.0042,z-.034],[l-.008,.0042,z-.034],[l-.008,.0042,z-.008],[l-.03,.0042,z-.008]],[0,1,0])}}
  for(const x of [-.11,.11])g.tubo(Y,S,[[x,.03,.002],[x,.028,-.05],[x,.05,-.082],[x,.085,-.075],[x,.095,-.045]],.0038,4,{capi:'b'});if(H(6)<.55){const P_=K.sty(C.TRIM,[.56,.54,.48]);g.tornito(Y,P_,[-.17,.063,-.043],[1,0,0],[[0,0],[.028,0],[.03,.01],[.03,.33],[.028,.34],[0,.34]],9);g.tornito(Y,K.sty(C.TRIM,[.35,.1,.05]),[-.01,.063,-.043],[1,0,0],[[.0322,0],[.0322,.012]],9)}
}
// The mat before a door. o: its far edge (at the sill), y: the floor. M 0, X 2, Y 60 triangles
export function zerbino({X,Y},K,F,u,o,y,{w=.76,d=.46,seed=0}={}){
  if(!X&&!Y)return
  const H=k=>K.hash(seed+u*1.7,k),p0=K.at(F,u,o+d/2+.03,0),t=(H(1)-.5)*.14,c=Math.cos(t),s=Math.sin(t),G=K.frame(p0[0],p0[2],F.tx*c+F.nx*s,F.tz*c+F.nz*s,F.nx*c-F.tx*s,F.nz*c-F.tz*s),g=penna(K,G,0,0,y),S=K.sty(C.TRIM,scegli([[.24,.15,.065],[.2,.125,.055],[.05,.05,.052],[.13,.03,.022]],H(2)),{seed:seed%200|0}),B=K.sty(C.TRIM,H(2)<.5?[.035,.03,.026]:[.25,.2,.12]),a=w/2,b=d/2,su=[0,0,1],q=(x0,x1,o0,o1,z,k)=>g.piano(Y,k,[[x0,o0,z],[x1,o0,z],[x1,o1,z],[x0,o1,z]],su)
  if(X)g.piano(X,S,[[-a,-b,.0115],[a,-b,.0115],[a,b,.0115],[-a,b,.0115]],su);if(!Y)return
  g.lastra(Y,S,'y',0,.0165,[[-a,-b],[a,-b],[a,b],[-a,b]],{facce:'bo',c:.004,spigolo:2});for(const k of [-1,1]){q(-a+.03,a-.03,k*(b-.045)-.006,k*(b-.045)+.006,.0198,B);q(k*(a-.045)-.006,k*(a-.045)+.006,-b+.052,b-.052,.0198,B)}
  if(H(3)<.6)for(let i=0;i<7;i++){const x=(i-3)*.068,l=.024+.01*H(i+5);q(x-.006,x+.006,-l,l,.0198,B);if(i%2)q(x-.02,x+.02,l-.012,l,.0229,B);else q(x-.02,x+.02,-l,-l+.012,.0229,B)} // (WELCOME, or what is left of it)
  g.macchia(Y,S,[.02,-.08,.0165],[.2,0,0],[0,.2,0],su,[.3,.25,.17],.45);for(let i=0;i<3;i++)if(H(i+20)<.7)g.foglia(Y,K.sty(C.TRIM,scegli(FOGLIE,H(i+24))),[(H(i+28)-.5)*w,(H(i+32)-.5)*d,.022],H(i+36)*6,.035+.02*H(i+40))
}
// What leans beside a door in October: a corn broom, and by the first of November the snow shovel. y: the floor. M 0, X 16, Y 90 to 200 triangles. tipo 'scopa' · 'pala' · 'due'
export function attrezzi({X,Y},K,F,u,o,y,{tipo,seed=0}={}){
  if(!X&&!Y)return
  const H=k=>K.hash(seed+u*1.3,k),t=tipo??scegli(['scopa','pala','due'],H(1)),L_=K.sty(C.TRIM,[.42,.31,.17]);
  if(t!=='pala'){const l=1.38,q=.24,p=penna(K,F,u,o+q+.02,y,{c:-Math.asin((q-.0)/l),b:(H(2)-.5)*.12}),S=K.sty(C.TRIM,[.42,.33,.13],{seed:seed%200|0}),R=K.sty(C.TRIM,scegli([[.3,.03,.025],[.03,.09,.2],[.03,.12,.05]],H(3)));p.tubo(X,L_,[[0,0,.3],[0,0,l]],.011,4);p.piano(X,S,[[-.145,.019,0],[.145,.019,0],[.04,.019,.29],[-.04,.019,.29]],[0,1,0])
    if(Y){p.tubo(Y,L_,[[0,0,.3],[0,0,l]],[.0145,.0135],7,{capi:'b'});const A=smusso(.155,.014,.0245),B=smusso(.14,.014,.0275),D=smusso(.05,.012,.0235),E=smusso(.018,.006,.017),Z=[[0,A],[.09,B],[.26,D],[.36,E]];for(let i=1;i<4;i++)p.fascia(Y,S,[...Z[i-1][1],Z[i-1][1][0]].map(([a,b])=>[a,b,Z[i-1][0]]),[...Z[i][1],Z[i][1][0]].map(([a,b])=>[a,b,Z[i][0]]),1);for(const z of [.13,.165,.2]){const w=.122-(z-.13)*.55;for(const s of [-1,1])p.piano(Y,R,[[-w,s*.0305,z-.003],[w,s*.0305,z-.003],[w,s*.0305,z+.003],[-w,s*.0305,z+.003]],[0,s,0])}p.tornito(Y,K.sty(C.DARK,[.4,.4,.38]),[0,0,.33],[0,0,1],[[.0215,0],[.0185,.05],[.0165,.06]],8)}}
  if(t!=='scopa'){const l=1.3,q=.3,p=penna(K,F,u+(t==='due'?.42:0),o+q+.02,y,{c:-Math.asin((q-.01)/l),b:(H(4)-.5)*.1}),S=K.sty(C.TRIM,scegli([[.02,.05,.14],[.3,.035,.02],[.03,.03,.033]],H(5)),{seed:seed%200|0}),w=.23,sez=[[.035,0],[.012,.1],[0,.22],[.004,.35],[.02,.4]];if(X){p.piano(X,S,[[-w,.016,0],[w,.016,0],[w,.016,.4],[-w,.016,.4]],[0,1,0]);p.tubo(X,L_,[[0,.014,.25],[0,0,l]],.011,4)}
    if(Y){p.profilo(Y,S,'u',-w-.003,w+.003,sez.map(([a,b])=>[a+.0035,b]),{spigolo:.3});p.profilo(Y,S,'u',-w-.003,w+.003,[...sez].reverse().map(([a,b])=>[a,b]),{spigolo:.3});p.tavola(Y,K.sty(C.DARK,[.47,.48,.49]),-w,w,.034,.0415,-.004,.03,.001,'td');for(const x of [-.14,.14])p.tavola(Y,S,x-.006,x+.006,.005,.017,.06,.36,.002,'lr');p.tubo(Y,L_,[[0,.016,.2],[0,.02,.42],[0,0,l]],[.015,.0145,.013],7);p.tubo(Y,S,[[0,0,l-.02],[-.05,0,l+.03],[-.05,0,l+.1],[.05,0,l+.1],[.05,0,l+.03],[0,0,l-.02]],.0095,5)}}
}
// Boards that were put in new, a shade off from the rest, and the nails beside them that weep rust. On lap siding: the edges fall on the courses the program draws (passo, counted from height 0
// of the world). u: the patch's middle, y: about its lowest edge. M 0, X 0, Y 60 to 190 triangles. muro: the wall's style, uoff: its offset · righe 0: only the nails, over w and h
export function rattoppo({Y},K,F,u,o,y,{w=1.5,h=1,righe=2,passo=.105,muro,uoff=0,chiodi=5,seed=0}={}){
  if(!Y||!muro)return
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.7,k),y0=Math.round(y/passo)*passo-y,N=[0,1,0],lum=muro.col[0]*.3+muro.col[1]*.6+muro.col[2]*.1,k=H(1),tono=(i)=>{const c=k<.4?mescola(muro.col,[.5,.48,.44],.3):k<.7?muro.col.map(v=>Math.min(1,v*1.14)):mescola(muro.col,[.3,.275,.24],.5);return c.map(v=>Math.max(0,Math.min(1,v*(.95+.1*H(i+30)))))};void lum
  const chiodo=(x,z,q)=>{g.tornito(Y,K.sty(C.DARK,[.09,.05,.03]),[x,q,z],N,[[.0055,0],[.004,.002],[0,.0024]],5);if(H(x*7+z*3)<.7)g.macchia(Y,muro,[x,0,z-.004],[.004+.005*H(x*5),0,0],[0,0,-.07-.16*H(z*9+x)],N,RUGGINE,.75,{parete:uoff,taglio:.3})}
  for(let r=0;r<righe;r++){const l=w*(.55+.5*H(r+3)),c=(H(r+7)-.5)*(w-l*.9),a=c-l/2,b=c+l/2,z0=y0+r*passo,z1=z0+passo+.004,S={...muro,col:tono(r)},U=[u+a+uoff,y+z0,u+b+uoff,y+z0,u+b+uoff,y+z1,u+a+uoff,y+z1];g.piano(Y,S,[[a,.0095,z0],[b,.0095,z0],[b,.0038,z1],[a,.0038,z1]],[0,.998,-.055],U);g.piano(Y,S,[[a,0,z0],[b,0,z0],[b,.0095,z0],[a,.0095,z0]],[0,0,-1]);for(const [x,s] of [[a,-1],[b,1]])g.piano(Y,S,[[x,0,z0],[x,.0095,z0],[x,.0038,z1],[x,0,z1]],[s,0,0]);for(const x of [a+.03,b-.03,...(l>1?[c]:[])])g.tornito(Y,K.sty(C.DARK,[.3,.29,.27]),[x,.0085,z0+.022],[0,1,-.06],[[.005,0],[.004,.0018],[0,.002]],5)}
  for(let i=0;i<chiodi;i++){const z=Math.round((H(i+11)*(righe?h*.5:h))/passo)*passo+y0+.022+(righe?righe*passo:0);chiodo((H(i+15)-.5)*w*1.2,z,.0)}
}

// An iron fire escape on a brick building of three floors: landings under the windows, steep stairs between them, the drop ladder over the walk. y: the ground, u: its middle, o: the wall.
// piani: the landings' heights over y, w long, d deep. M 34 a landing, X 330 a landing, Y 130 a landing. muro, uoff: the wall, for what the rust has written on it
export function antincendio({M,X,Y},K,F,u,o,y,{w=2.7,d=.92,piani=[3.6,6.7],col=[.028,.03,.031],verso,muro,uoff=0,seed=0}={}){
  const g=penna(K,F,u,o,y),H=k=>K.hash(seed+u*1.1,k),q=seed%200|0,a=w/2,S=K.sty(C.DARK,col,{seed:q}),R=K.sty(C.DARK,mescola(col,RUGGINE,.7),{seed:q}),v=verso??(H(1)<.5?-1:1),N=[0,1,0],B={...S,fine:1},pal=(W,x,o_,z0,z1,r,St=S)=>g.condotto(W,St,[[x,o_,z0],[x,o_,z1]],quadro(r),[1,0,0],{s0:-9})
  piani.forEach((z,i)=>{const su=piani[i+1]!=null,giu=i>0,x0=v*(-a+.32),lz=giu?z-piani[i-1]:0,run=Math.min(w-.75,lz*.56)
    // the frame of angle iron and the two struts it hangs on
    if(M){g.tavola(M,S,-a,a,d-.05,d,z-.055,z,0,'td');for(const s of [-1,1]){g.piano(M,S,[[s*a,0,z-.055],[s*a,d,z-.055],[s*a,d,z],[s*a,0,z]],[s,0,0]);g.piano(M,S,[[s*(a-.006),0,z-.055],[s*(a-.006),d-.05,z-.055],[s*(a-.006),d-.05,z],[s*(a-.006),0,z]],[-s,0,0]);g.condotto(M,S,[[s*(a-.03),d-.04,z-.05],[s*(a-.03),.01,z-.82]],quadro(.016),[1,0,0],{s0:-9})}g.condotto(M,S,[[0,d-.04,z-.05],[0,.01,z-.82]],quadro(.016),[1,0,0],{s0:-9})}
    // flat bars one steps on; over the stair from below they leave a hole
    const buco=giu?[v*(-a+.32)+v*run-v*.15,v*(-a+.32)+v*(run-.95)].sort((p,r)=>p-r):null;if(X)for(let k=0;k<10;k++){const o_=.05+k*(d-.12)/9.5,seg=buco&&o_<.68?[[-a+.01,buco[0]],[buco[1],a-.01]]:[[-a+.01,a-.01]];for(const [p,r] of seg)if(r-p>.03)for(const s of [1,-1])g.piano(X,B,[[p,o_-.021,z-(s>0?0:.004)],[r,o_-.021,z-(s>0?0:.004)],[r,o_+.021,z-(s>0?0:.004)],[p,o_+.021,z-(s>0?0:.004)]],[0,0,s])}
    // the railing on three sides
    const h=.96,via=[[-a+.012,.02],[-a+.012,d-.02],[a-.012,d-.02],[a-.012,.02]];for(const [t,rs,rh] of [[h,.02,.007],[.5,.013,.006],[.09,.013,.006]])g.condotto(X,S,via.map(([p,r])=>[p,r,z+t]),[[-rs*.4,-rh],[rs*.4,-rh],[rs*.4,rh],[-rs*.4,rh]].map(([p,r])=>[p,r*(rs/rh)*.5]),[0,1,0],{spigolo:2,s0:-9})
    if(X){const nb=Math.round(w/.155),ns=Math.round(d/.155);for(let k=1;k<nb;k++)pal(X,lerp(-a,a,k/nb),d-.02,z,z+h,.0076,B);for(const s of [-1,1])for(let k=1;k<ns;k++)pal(X,s*(a-.012),lerp(0,d,k/ns),z,z+h,.0076,B);for(const s of [-1,1])pal(X,s*(a-.012),d-.02,z-.05,z+h+.02,.013,H(i*3+s)<.5?R:S)}
    if(Y){for(const s of [-1,1]){g.tornito(Y,S,[s*(a-.012),d-.02,z+h+.015],[0,0,1],[[.012,0],[.024,.012],[.027,.027],[.02,.044],[0,.052]],8);g.tornito(Y,S,[s*(a-.03),0,z-.83],N,[[.05,0],[.05,.008],[.018,.014],[.018,.03],[0,.032]],8)}for(let k=0;k<7;k++){const p=(H(k+i*9+40)-.5)*w*.94;g.macchia(Y,S,[p,d,z-.004],[.05+.1*H(k+50),0,0],[0,0,-.045],N,RUGGINE,.85)}
      if(muro)for(const s of [-1,0,1])g.macchia(Y,muro,[s*(a-.03),0,z-.86],[.05,0,0],[0,0,-.4-.6*H(s+i*5+60)],N,RUGGINE,.55,{parete:uoff})}
    // the stair up from the landing below
    if(giu){const zb=piani[i-1],n=Math.max(8,Math.round(lz/.215)),P=t=>[x0+v*run*t,zb+lz*t],fu=[.14,.62];for(const o_ of fu)for(const W of [M,X])if(W){const A=P(0),D=P(1),c=W===M?.0:.0;void c;if(W===M)g.condotto(M,S,[[A[0],o_,A[1]],[D[0],o_,D[1]]],[[-.006,-.055],[.006,-.055],[.006,.055],[-.006,.055]],N,{s0:-9});else g.condotto(X,S,[[A[0],o_,A[1]+.84],[D[0],o_,D[1]+.84]],quadro(.012),N,{s0:-9})}
      if(X){for(let k=1;k<n;k++){const [p,r]=P(k/n);for(const s of [1,-1])g.piano(X,S,[[p-.085,fu[0],r+s*.002],[p+.085,fu[0],r+s*.002],[p+.085,fu[1],r+s*.002],[p-.085,fu[1],r+s*.002]],[0,0,s]);g.piano(X,S,[[p-v*.085,fu[0],r-.03],[p-v*.085,fu[1],r-.03],[p-v*.085,fu[1],r+.002],[p-v*.085,fu[0],r+.002]],[-v,0,0])}for(const o_ of fu)for(const t of [.12,.5,.88]){const [p,r]=P(t);pal(X,p,o_,r,r+.84,.009)}}}
    // the ladder that is let down in need
    if(!i){const x=v*(a-.5),z0=Math.max(2.35,z-2.1),o_=d+.05;for(const s of [-1,1])g.condotto(X,S,[[x+s*.2,o_,z0],[x+s*.2,o_,z+1.05]],[[-.006,-.018],[.006,-.018],[.006,.018],[-.006,.018]],[1,0,0],{s0:-9,capi:'a'});if(X)for(let t=z0+.12;t<z+1;t+=.3)g.condotto(X,B,[[x-.2,o_,t],[x+.2,o_,t]],[[-.009,-.0055],[.009,-.0055],[0,.0105]],[0,0,1],{s0:-9})}})
}
