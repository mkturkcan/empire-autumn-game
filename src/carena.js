import {BufferAttribute,BufferGeometry,Mesh} from 'three'
import {Forma} from './cerchi.js'

// Added bodywork from the garage: front lips, side skirts, ducktails, wings. All
// of a car's parts are one mesh in the frame of its shell (x right, y up, z aft),
// drawn with the car's own material. Built when a part is chosen, never while
// driving. Material ids: 25 the finish the player chose (gloss black, carbon,
// body colour), 24 steel, 26 textured plastic (officinaMat in livery.js).
const {PI,cos,sin,min,max,pow,hypot,abs,round}=Math
const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>min(b,max(a,v)),smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}
const KIT=25,STEEL=24,PLASTIC=26

// Where parts sit on each body, measured on the full packets, right half only.
// mento: outline of the chin [x,z] from the middle to the wheel arch, y its height
// coda: rear edge of the deck [x,y,z,height 0.2 m ahead of it]
// soglia: foot of the flank [z,x], y its height; ala: height and place of a wing
export const punti=[
  {mento:{y:.135,p:[[0,-2.25],[.2,-2.24],[.36,-2.215],[.54,-2.16],[.66,-2.11],[.75,-2.04],[.84,-1.90],[.922,-1.73],[.974,-1.562]]},
   coda:[[0,.848,2.228,.94],[.3,.846,2.224,.93],[.45,.85,2.211,.925],[.6,.857,2.19,.925],[.7,.858,2.167,.925],[.8,.852,2.125,.93],[.88,.853,2.04,.935]],
   soglia:{y:.122,p:[[-.81,.972],[-.6,.956],[-.36,.939],[-.1,.932],[.15,.934],[.39,.945],[.6,.966],[.84,.987]]},
   ala:{x:.76,y:1.20,z:2.06,base:.36,deck:.935,dz:2.0}},
  {mento:{y:.095,p:[[0,-2.32],[.2,-2.316],[.41,-2.30],[.54,-2.26],[.64,-2.205],[.74,-2.13],[.84,-2.01],[.93,-1.86],[1.008,-1.70]]},
   coda:[[0,.882,2.318,.907],[.3,.879,2.316,.903],[.45,.876,2.313,.907],[.6,.873,2.308,.911],[.7,.871,2.301,.917],[.8,.869,2.287,.92],[.88,.866,2.262,.927],[.96,.862,2.20,.935]],
   soglia:{y:.126,p:[[-.92,1.012],[-.7,.992],[-.47,.959],[-.25,.926],[0,.92],[.28,.938],[.55,.968],[.8,1.0],[1.03,1.026]]},
   ala:{x:.80,y:1.20,z:2.12,base:.40,deck:.915,dz:2.1}},
  {mento:{y:.135,p:[[0,-2.238],[.25,-2.226],[.46,-2.20],[.61,-2.165],[.70,-2.115],[.77,-2.03],[.84,-1.9],[.90,-1.72],[.955,-1.523]]},
   coda:[[0,.965,2.203,.962],[.3,.963,2.199,.96],[.45,.961,2.193,.958],[.6,.956,2.183,.953],[.7,.951,2.168,.948],[.8,.944,2.143,.941],[.86,.93,2.12,.92]],liscia:.6,
   soglia:{y:.122,p:[[-.81,.93],[-.66,.898],[-.4,.879],[-.1,.874],[.24,.877],[.54,.885],[.7,.893],[.84,.917]]},
   ala:{x:.72,y:1.20,z:2.03,base:.38,deck:.885,dz:1.96}},
  {mento:{y:.151,p:[[0,-2.371],[.25,-2.365],[.45,-2.339],[.6,-2.292],[.7,-2.24],[.835,-2.1],[.875,-1.98],[.89,-1.86],[.903,-1.74],[.909,-1.69]]},
   coda:[[0,1.05,2.386,1.048],[.15,1.038,2.376,1.047],[.3,1.024,2.36,1.043],[.45,1.009,2.34,1.035],[.6,1.004,2.3,1.025],[.7,.997,2.256,1.017],[.8,.977,2.186,1.007],[.88,.962,2.072,.99]],
   soglia:{y:.151,p:[[-.90,.886],[-.7,.862],[-.45,.848],[-.1,.839],[.2,.839],[.45,.847],[.7,.87],[.98,.904]]},
   ala:{x:.76,y:1.27,z:2.18,base:.42,deck:1.037,dz:2.12}},
  {mento:{y:.452,p:[[0,-2.90],[.37,-2.895],[.6,-2.865],[.76,-2.82],[.85,-2.78],[.92,-2.72],[.965,-2.64],[1.0,-2.54],[1.02,-2.44]]},
   coda:[[0,1.942,1.0,1.955],[.3,1.935,1.0,1.95],[.5,1.922,1.0,1.94],[.62,1.91,1.0,1.925],[.7,1.895,1.0,1.90]],tetto:.20,
   soglia:{y:.42,p:[[-1.40,1.0],[-1.2,.975],[-.8,.956],[-.3,.942],[.2,.941],[.7,.955],[1.0,.98]]},gradino:1},
  {mento:{y:.372,p:[[0,-2.43],[.25,-2.425],[.45,-2.385],[.65,-2.32],[.73,-2.285],[.81,-2.20],[.865,-2.13],[.908,-2.03],[.934,-1.928]]},
   coda:[[0,1.522,2.14,1.545],[.3,1.522,2.138,1.545],[.5,1.52,2.13,1.54],[.6,1.517,2.118,1.535],[.68,1.505,2.09,1.52]],tetto:.24,
   soglia:{y:.252,p:[[-1.08,.921],[-.8,.907],[-.4,.903],[.1,.902],[.5,.905],[.8,.914],[1.02,.929]]}},
]

// Both halves of an outline as evenly set points with their outward normals.
function contorno(half,steps){
  const full=[...half.slice(1).reverse().map(([x,...r])=>[-x,...r]),...half]
  const L=[0];for(let i=1;i<full.length;i++)L.push(L[i-1]+hypot(full[i][0]-full[i-1][0],full[i].at(-1)-full[i-1].at(-1)))
  const out=[],total=L.at(-1)
  for(let k=0;k<=steps;k++){
    const s=total*k/steps;let i=1;while(i<full.length-1&&L[i]<s)i++
    const t=(s-L[i-1])/(L[i]-L[i-1]),a=full[max(0,i-2)],b=full[i-1],c=full[i],d=full[min(full.length-1,i+1)]
    const f=j=>{const m1=(c[j]-a[j])/2,m2=(d[j]-b[j])/2,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*b[j]+(t3-2*t2+t)*m1*.8+(3*t2-2*t3)*c[j]+(t3-t2)*m2*.8}
    out.push({v:b.map((_,j)=>f(j)),u:s/total})
  }
  return out
}
function normali(line,zi,sign){ // outward in plan
  return line.map((q,i)=>{
    const a=line[max(0,i-1)].v,b=line[min(line.length-1,i+1)].v,tx=b[0]-a[0],tz=b[zi]-a[zi],l=hypot(tx,tz)||1
    return [sign*tz/l*-1,sign*tx/l]
  })
}
// A flat part cut from sheet: outline in a plane, two faces and the edge between.
function lastra(F,ring,off,m,o=1){
  const a=ring,b=ring.map(p=>[p[0]+off[0],p[1]+off[1],p[2]+off[2]])
  F.fan(a.map(p=>[...p,o]),[-off[0],-off[1],-off[2]],m,o);F.fan(b.map(p=>[...p,o]),off,m,o)
  F.nastro([a.map(p=>[...p,o*.8]),b.map(p=>[...p,o*.8])],m,{closed:true})
}
function tubo(F,a,b,r,m,seg=10,o=1){
  const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...d),t=d.map(v=>v/l),k=abs(t[1])<.9?[0,1,0]:[1,0,0]
  let u=[t[1]*k[2]-t[2]*k[1],t[2]*k[0]-t[0]*k[2],t[0]*k[1]-t[1]*k[0]];const q=hypot(...u);u=u.map(v=>v/q)
  const w=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]]
  const ring=p=>Array.from({length:seg},(_,i)=>{const c=cos(2*PI*i/seg)*r,s=sin(2*PI*i/seg)*r;return [p[0]+u[0]*c+w[0]*s,p[1]+u[1]*c+w[1]*s,p[2]+u[2]*c+w[2]*s,o]})
  const A=ring(a),B=ring(b);F.nastro([A,B],m,{closed:true,soft:true});F.fan(A,t.map(v=>-v),m,o);F.fan(B,t,m,o)
}

// Section of a wing: upper and lower skin, chord 1, nose at 0; camber downwards.
function profilo(n,{thick=.11,camber=-.055}={}){
  const up=[],low=[]
  for(let i=0;i<=n;i++){
    const x=pow(i/n,1.6),t=5*thick*(.2969*Math.sqrt(x)-.126*x-.3516*x*x+.2843*x*x*x-.1015*x*x*x*x),c=4*camber*x*(1-x)
    up.push([x,c+t]);low.push([x,c-t])
  }
  return [...up.reverse(),...low.slice(1)]
}
function ala(F,{x,y,z},{chord,angle,lite,taper=0,sweep=0,drop=0,thick,camber}){
  const sec=profilo(lite?5:14,{thick,camber}),S=[],N=lite?6:22,c=cos(angle),s=sin(angle)
  for(let i=0;i<=N;i++){
    const u=-1+2*i/N,k=1-taper*u*u,row=[]
    for(const [a,b] of sec){const A=(a-.35)*chord*k,B=b*chord*k;row.push([u*x,y-drop*u*u+B*c+A*s,z+sweep*u*u+A*c-B*s,b<0?.72:1])}
    S.push(row)
  }
  F.nastro(S,KIT,{soft:true})
}

// The ends of a skirt stand behind the wheels: no open sky in them.
const riparo=t=>mix(.12,1,smooth(.03,.27,t))*mix(.35,1,1-smooth(.88,1,t))
// The cut ends of a lip, square to the arch.
function chiudi(F,S){for(const [r,z] of [[S[0],1],[S.at(-1),1]])F.fan(r,[0,0,z],KIT)}

const parti={
  // --- Nose
  lip1(F,P,lite){
    const line=contorno(P.mento.p,lite?14:52),n=normali(line,1,-1),y=P.mento.y,S=line.map(({v,u},i)=>{
      const e=abs(2*u-1),w=mix(1,.72,smooth(.8,1,e)),p=(a,b,o)=>[v[0]+n[i][0]*a*w,y+b,v[1]+n[i][1]*a*w,o]
      return [p(-.05,.022,.5),p(.012,.016,.9),p(.031,.006),p(.036,-.003),p(.030,-.011,.8),p(-.05,-.014,.4)]
    })
    F.nastro(S,KIT,{soft:!lite});chiudi(F,S)
  },
  lip2(F,P,lite){
    const line=contorno(P.mento.p,lite?14:56),n=normali(line,1,-1),y=P.mento.y-.006,S=line.map(({v,u},i)=>{
      const e=abs(2*u-1),w=mix(1,.42,smooth(.66,1,e)),p=(a,b,o)=>[v[0]+n[i][0]*a*w,y+b,v[1]+n[i][1]*a*w,o]
      return [p(-.12,.010,.35),p(-.004,.008,.62),p(.066,.004,1),p(.0715,.0005),p(.0715,-.0055),p(.066,-.010,.7),p(-.12,-.012,.3)]
    })
    F.nastro(S,KIT);chiudi(F,S)
  },
  lip3(F,P,lite){
    parti.lip2(F,P,lite)
    const y=P.mento.y-.006,end=P.mento.p
    for(const s of [-1,1]){
      const a=end.at(-3),b=end.at(-1),out=.034
      lastra(F,[[s*(a[0]+out),y-.006,a[1]-.03],[s*(a[0]+out+.004),y+.05,a[1]+.01],[s*(b[0]+.022),y+.095,b[1]-.02],[s*(b[0]+.02),y-.006,b[1]+.005]].map(p=>p),[s*.0065,0,0],KIT)
      // dive planes on the corner of the bumper
      if(!lite)for(const [h,l,w] of [[.20,.24,.062],[.33,.19,.050]]){
        const S=[],N=8
        for(let i=0;i<=N;i++){
          const t=i/N,z=mix(b[1]-.03,b[1]-.03-l,1-t),x=mix(a[0]+.05,b[0]-.004,smooth(-.1,1.1,t)),q=y+h+.075*pow(t,1.6),d=w*(1-.5*pow(1-t,2))
          S.push([[s*(x-.05),q+.004,z,.6],[s*(x+d),q+.0035,z,1],[s*(x+d+.002),q+.013,z,1],[s*(x+d+.005),q+.012,z,1],[s*(x+d+.004),q-.002,z,.9],[s*(x-.05),q-.002,z,.5]])
        }
        F.nastro(S,KIT)
      }
    }
  },
  // --- Flanks
  skirt1(F,P,lite){
    if(P.gradino)return parti.gradino(F,P,lite)
    const line=fianco(P,lite?6:26),y=P.soglia.y
    for(const s of [-1,1])F.nastro(line.map(({x,z,t})=>{
      const e=smooth(0,.10,t)*(1-smooth(.93,1,t)),k=e*(1+.55*smooth(.55,.95,t)),q=riparo(t),p=(a,b,o=1)=>[s*(x+a*k-.004),y+b,z,o*q]
      return [p(-.03,.115,.6),p(.006,.092,.95),p(.021,.050),p(.037,.010),p(.041,-.010),p(.030,-.022,.75),p(-.06,-.018,.35)]
    }),KIT,{soft:!lite})
  },
  skirt2(F,P,lite){
    if(P.gradino)return parti.gradino(F,P,lite)
    const line=fianco(P,lite?6:26),y=P.soglia.y-.012
    for(const s of [-1,1]){
      F.nastro(line.map(({x,z,t})=>{
        const k=smooth(-.02,.14,t)*(1-smooth(.96,1.02,t)),q=riparo(t),p=(a,b,o=1)=>[s*(x+a*k-.01),y+b,z,o*q]
        return [p(-.05,.012,.4),p(.0,.010,.7),p(.068,.004),p(.073,.0005),p(.073,-.005),p(.067,-.009,.7),p(-.06,-.010,.3)]
      }),KIT)
      const q=line.at(-2),r=line[max(0,line.length-(lite?3:9))]
      lastra(F,[[s*(r.x+.054),y+.001,r.z],[s*(q.x+.058),y+.098,q.z-.05],[s*(q.x+.058),y+.105,q.z-.004],[s*(q.x+.056),y+.001,q.z]],[s*.006,0,0],KIT)
    }
  },
  gradino(F,P,lite){ // running board for the pickup: tube, treads, brackets
    const y=P.soglia.y-.10,p=P.soglia.p,z0=p[0][0]+.10,z1=p.at(-1)[0]-.02
    for(const s of [-1,1]){
      const x=s*(p[3][1]+.085),S=[]
      for(const z of [z0,z0+.06,z1-.06,z1]){const k=z===z0||z===z1?.62:1,row=[];for(const [a,b] of [[-.062,.030],[.050,.030],[.068,.016],[.068,-.012],[.050,-.026],[-.062,-.026]])row.push([x+s*a*k,y+b*k,z,b<0?.5:1]);S.push(row)}
      F.nastro(S,KIT,{closed:true});F.fan(S[0],[0,0,-1],KIT);F.fan(S.at(-1),[0,0,1],KIT)
      for(const [a,b] of [[-.92,-.52],[.18,.58]])for(let i=0;i<(lite?1:5);i++){const q=x+s*(-.045+i*.0215);F.nastro([[[q,y+.0305,a],[q+s*.0125,y+.0305,a]].flatMap(v=>[[v[0],v[1]+.0035,v[2]]]),[[q,y+.034,b],[q+s*.0125,y+.034,b]]],PLASTIC)}
      if(!lite)for(const z of [z0+.25,(z0+z1)/2,z1-.25])tubo(F,[x-s*.03,y,z],[s*(p[3][1]-.10),y+.10,z],.017,PLASTIC,8,.6)
    }
  },
  // --- Tail
  wing1(F,P,lite){
    if(P.tetto)return parti.visiera(F,P,lite)
    const line=contorno(P.coda,lite?12:44),n=normali(line,2,1),k0=P.liscia??1
    F.nastro(line.map(({v,u},i)=>{
      const e=abs(2*u-1),h=mix(1,.25,smooth(.80,1,e))*mix(.75,1,k0),fall=(v[3]-v[1])/.2,p=(a,b,o)=>[v[0]+n[i][0]*a,v[1]-a*fall*(a<0?1:.3)+b*h,v[2]+n[i][1]*a,o]
      return [p(-.085,.0015,.8),p(-.045,.008,.95),p(-.008,.025),p(.013,.034),p(.018,.031),p(.012,.010,.8),p(-.004,-.012,.5)]
    }),KIT,{soft:!lite})
  },
  wing2(F,P,lite){
    if(P.tetto)return parti.visiera(F,P,lite)
    const line=contorno(P.coda,lite?14:52),n=normali(line,2,1),H=P.liscia??1
    F.nastro(line.map(({v,u},i)=>{
      const e=abs(2*u-1),h=mix(1,.16,pow(smooth(.62,1,e),1.3))*H,fall=(v[3]-v[1])/.2,p=(a,b,o)=>[v[0]+n[i][0]*a,v[1]-a*fall*(a<0?1:.2)+b*h,v[2]+n[i][1]*a,o]
      return [p(-.205,.002,.8),p(-.150,.014,.95),p(-.095,.034),p(-.040,.062),p(.012,.092),p(.046,.108),p(.053,.105),p(.050,.094,.9),p(.026,.050,.75),p(.004,.0,.6),p(-.006,-.016,.45)]
    }),KIT,{soft:!lite})
  },
  visiera(F,P,lite){ // roof spoiler
    const line=contorno(P.coda,lite?10:34),n=normali(line,2,1),L=P.tetto
    F.nastro(line.map(({v,u},i)=>{
      const e=abs(2*u-1),w=mix(1,.7,smooth(.7,1,e)),p=(a,b,o)=>[v[0]+n[i][0]*a*w*.25,v[1]+b,v[2]+a*w,o]
      return [p(-.10,.020,.8),p(-.02,.026),p(L*.55,.020),p(L*.93,.024),p(L,.019),p(L*.98,.007,.8),p(L*.4,-.006,.6),p(-.02,-.012,.4)]
    }),KIT,{soft:!lite})
  },
  wing3(F,P,lite){
    if(!P.ala)return
    const {x,y,z,base,deck,dz}=P.ala
    ala(F,{x,y,z},{chord:.275,angle:-.13,lite,drop:.012,thick:.115,camber:-.06})
    for(const s of [-1,1]){ // end plates and two blades on the deck
      lastra(F,[[s*x,y-.105,z-.10],[s*x,y+.028,z-.145],[s*x,y+.075,z-.05],[s*x,y+.075,z+.205],[s*x,y-.062,z+.205],[s*x,y-.105,z+.10]],[s*.007,0,0],KIT)
      const q=s*base,b=deck-.012
      lastra(F,[[q-.004,b,dz-.10],[q-.004,y-.028,z-.055],[q-.004,y-.020,z+.045],[q-.004,b,dz+.075]],[.008,0,0],KIT)
      F.nastro([[[q-.028,b+.004,dz-.115],[q-.028,b+.014,dz-.105],[q+.028,b+.014,dz-.105],[q+.028,b+.004,dz-.115]],[[q-.028,b+.004,dz+.09],[q-.028,b+.014,dz+.08],[q+.028,b+.014,dz+.08],[q+.028,b+.004,dz+.09]]],KIT)
      if(!lite)for(const u of [-.07,.045])tubo(F,[q+s*.018,b+.010,dz+u],[q+s*.018,b+.018,dz+u],.0065,STEEL,6)
    }
  },
  wing4(F,P,lite){ // held from above, so that the lower skin stays clean
    if(!P.ala)return
    const {x,y,z,base,deck,dz}=P.ala,X=x+.07,Y=y+.055,Z=z+.03
    ala(F,{x:X,y:Y,z:Z},{chord:.285,angle:-.10,lite,thick:.12,camber:-.075})
    ala(F,{x:X,y:Y+.062,z:Z+.205},{chord:.105,angle:-.42,lite,thick:.11,camber:-.05})
    for(const s of [-1,1]){
      lastra(F,[[s*X,Y-.15,Z-.02],[s*X,Y-.06,Z-.135],[s*X,Y+.055,Z-.12],[s*X,Y+.12,Z+.09],[s*X,Y+.12,Z+.265],[s*X,Y-.02,Z+.265],[s*X,Y-.15,Z+.16]],[s*.0075,0,0],KIT)
      const q=s*(base-.02),b=deck-.012,N=lite?6:18,row=t=>{ // the neck: up, over and down on the nose of the foil
        const a=[dz+.035,b],c=[dz-.13,b+.22],d=[Z-.185,Y+.125],e=[Z-.045,Y+.034],f=j=>pow(1-t,3)*a[j]+3*pow(1-t,2)*t*c[j]+3*(1-t)*t*t*d[j]+t*t*t*e[j]
        const g=j=>3*(1-t)*(1-t)*(c[j]-a[j])+6*(1-t)*t*(d[j]-c[j])+3*t*t*(e[j]-d[j]),w=mix(.075,.028,smooth(0,.8,t)),l=hypot(g(0),g(1)),nz=-g(1)/l,ny=g(0)/l
        return [[q-.0045,f(1)+ny*w,f(0)+nz*w],[q+.0045,f(1)+ny*w,f(0)+nz*w],[q+.0045,f(1)-ny*w,f(0)-nz*w],[q-.0045,f(1)-ny*w,f(0)-nz*w]]
      }
      F.nastro(Array.from({length:N+1},(_,i)=>row(i/N)),KIT,{closed:true})
      if(!lite)for(const u of [-.03,.03])tubo(F,[q-.012,b+.03,dz+u],[q+.012,b+.03,dz+u],.007,STEEL,6)
    }
  },
}
function fianco(P,steps){
  const p=P.soglia.p,z0=p[0][0]-.01,z1=p.at(-1)[0]+.01
  return Array.from({length:steps+1},(_,k)=>{
    const t=k/steps,z=mix(z0,z1,t);let i=1;while(i<p.length-1&&p[i][0]<z)i++
    const u=clamp((z-p[i-1][0])/(p[i][0]-p[i-1][0]),0,1);return {t,z,x:mix(p[i-1][1],p[i][1],u*u*(3-2*u)*.4+u*.6)}
  })
}

// The merged mesh of an order; null when nothing was added.
export function kitGeometry(model,{wing=0,front=0,skirt=0},lite=false){
  const P=punti[model];if(!P||!wing&&!front&&!skirt)return null
  const F=new Forma(),list=[]
  for(const [name,k] of [['lip',front],['skirt',skirt],['wing',wing]]){
    if(!k)continue
    const start=F.i.length;parti[name+k]?.(F,P,lite)
    if(F.i.length>start)list.push({name,start,count:F.i.length-start})
  }
  if(!F.count)return null
  const n=F.count,g=new BufferGeometry(),nr=new Int16Array(3*n),faro=new Int8Array(4*n)
  for(let i=0;i<3*n;i++)nr[i]=round(clamp(F.n[i],-1,1)*32767)
  for(let i=0;i<n;i++)faro[4*i+3]=127
  g.setAttribute('position',new BufferAttribute(new Float32Array(F.p),3))
  g.setAttribute('normal',new BufferAttribute(nr,3,true))
  g.setAttribute('finish',new BufferAttribute(new Uint8Array(F.f),2))
  g.setAttribute('faro',new BufferAttribute(faro,4,true))
  g.setIndex(new BufferAttribute(new (n>65535?Uint32Array:Uint16Array)(F.i),1))
  g.computeBoundingSphere();g.userData.parti=list
  return g
}

// The wing a car left the factory with is one run of vertices in its packet.
// Empty triangles take it away; the original index is kept to bring it back.
function alaDiSerie(body,model){
  if(model>1)return null
  const p=body.attributes.position.array,f=body.attributes.finish.array,n=p.length/3,[m,y0]=model?[14,1.1]:[0,.97]
  let a=0
  while(a<n&&!(f[2*a]===m&&p[3*a+1]>y0&&p[3*a+2]>1.84&&abs(p[3*a])>.5))a++
  if(a===n)return null
  // The Corsa's assembly is counted in aero.js; the deck's own trim follows it.
  let b=a
  while(b<n&&p[3*b+1]>(model?.80:.905)&&p[3*b+1]<1.35&&p[3*b+2]>1.7)b++
  if(!model&&n>5e4)b=a+7461
  return b-a>20?[a,b]:null
}
const originali=new WeakMap()
export function togliAla(body,model,off){
  const run=alaDiSerie(body,model);if(!run)return false
  const [a,b]=run,index=body.index
  if(!originali.has(index)){if(!off)return false;originali.set(index,index.array.slice())}
  const src=originali.get(index),dst=index.array
  if((index.userData_off??false)===off)return false
  for(let t=0;t<src.length;t+=3){
    const hit=src[t]>=a&&src[t]<b
    if(hit)dst[t]=off?0:src[t],dst[t+1]=off?0:src[t+1],dst[t+2]=off?0:src[t+2]
  }
  index.userData_off=off;index.needsUpdate=true
  return true
}

export function montaCarena(car,model,order){
  const lite=!!car.data.lite,key=[model,order.wing,order.front,order.skirt,lite].join()
  if(car.kitKey===key)return car.kit??null
  car.kitKey=key
  if(car.kit){car.kit.removeFromParent();car.kit.geometry.dispose();car.kit=null}
  const g=kitGeometry(model,order,lite)
  if(g){
    const mesh=new Mesh(g,car.material);mesh.name='Garage · body kit'
    mesh.layers.mask=car.shell.layers.mask;mesh.renderOrder=car.renderOrder
    car.shell.add(mesh);car.kit=mesh
  }
  return car.kit
}
