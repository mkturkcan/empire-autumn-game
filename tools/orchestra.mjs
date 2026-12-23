// A small orchestra in node: felt piano, strings, a solo cello, horns, drums, bells and the hall they play in. No samples: strings and skins are worked out,
// so what it plays belongs to the game. tools/intro-sound.mjs writes the music of the opening film with it, tools/songs.mjs the ones of the game.
//   const o=new Orchestra(seconds); piano(o.stem('piano',{send:.4}),{t:0,midi:62,vel:.5}); ... o.stems
// Times in seconds, midi 60 is middle C, loudness 0..1.
export const RATE=48000
const {PI,sin,cos,exp,abs,min,max,sqrt,floor,round,tanh,pow,log2}=Math
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const pole=hz=>1-exp(-2*PI*hz/RATE),hz=m=>440*2**((m-69)/12)
export const rng=s=>{s=(s|0)||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}}
// A line through points [[time,value],…]; smooth, or straight.
export const env=(pts,soft=true)=>t=>{if(t<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(t<pts[i][0]){const [a,x]=pts[i-1],[b,y]=pts[i];return soft?mix(x,y,ease(a,b,t)):mix(x,y,(t-a)/(b-a))}return pts.at(-1)[1]}
let seed=7;const next=()=>seed=(seed*1103515245+12345)&0x7fffffff
export const again=(s=7)=>{seed=s} // (the same music with every run)

export class Orchestra{
  constructor(seconds){this.N=round(seconds*RATE);this.stems={}}
  stem(name,{send=.3,gain=1}={}){return this.stems[name]??={L:new Float32Array(this.N),R:new Float32Array(this.N),send,gain,N:this.N}}
}
// ---- Filters ----
export class Biquad{
  constructor(kind,f,q=.707,db=0){
    const w=2*PI*min(f,RATE*.45)/RATE,c=cos(w),a=sin(w)/(2*q),A=10**(db/40);let b0,b1,b2,a0,a1,a2
    if(kind==='low'){b1=1-c;b0=b2=b1/2;a0=1+a;a1=-2*c;a2=1-a}
    else if(kind==='high'){b1=-(1+c);b0=b2=-b1/2;a0=1+a;a1=-2*c;a2=1-a}
    else if(kind==='band'){b0=a;b1=0;b2=-a;a0=1+a;a1=-2*c;a2=1-a}
    else if(kind==='peak'){b0=1+a*A;b1=-2*c;b2=1-a*A;a0=1+a/A;a1=-2*c;a2=1-a/A}
    else{const up=kind==='treble'?1:-1,s=2*sqrt(A)*a;b0=A*((A+1)+up*(A-1)*c+s);b1=-2*up*A*((A-1)+up*(A+1)*c);b2=A*((A+1)+up*(A-1)*c-s);a0=(A+1)-up*(A-1)*c+s;a1=2*up*((A-1)-up*(A+1)*c);a2=(A+1)-up*(A-1)*c-s} // treble, bass: shelves
    this.b0=b0/a0;this.b1=b1/a0;this.b2=b2/a0;this.a1=a1/a0;this.a2=a2/a0;this.x=this.y=0
  }
  run(v){const o=this.b0*v+this.x;this.x=this.b1*v-this.a1*o+this.y;this.y=this.b2*v-this.a2*o;return o}
}
export const filter=(s,list,from=0,to=s.N)=>{for(const k of ['L','R']){const f=list.map(a=>new Biquad(...a)),x=s[k];for(let i=from;i<to;i++){let v=x[i];for(const b of f)v=b.run(v);x[i]=v}}return s}
// ---- Felt piano: every partial of the string by itself, a little sharper than the one before, struck by a soft hammer; two strings that drift apart
// give the long second half of the tone. ----
export function piano(s,{t,midi,vel=.5,len=4,pan=(midi-62)/70,soft=1,ring=1}){
  const r=rng(next()),f0=hz(midi),B=7e-5*exp(.055*(midi-36)),fc=(420+2100*vel*vel+f0*.55)/soft,i0=round((t+.004*r())*RATE),end=min(s.N,round((t+len+1.6)*RATE)),n=min(26,floor(11e3/f0)),loud=.20*pow(vel,1.35)*pow(262/f0,.16)
  const L=s.L,R=s.R,off=len,rel=1/(.10+.12*clamp((72-midi)/36))/RATE,stop=round((t+off)*RATE)
  for(let k=1;k<=n;k++){
    const f=k*f0*sqrt(1+B*k*k);if(f>11e3)break
    const a=loud*abs(sin(k*PI*.121))/pow(k,.55)*exp(-f/fc)*(1+.24*(r()-.5))*2.2;if(a<2e-5)continue
    // (how long a partial rings: the higher the shorter)
    const T1=ring*(1.35*pow(262/f0,.45))/(1+f/1500+(f/4200)**2),T2=T1*4.2,m=.24+.12*r(),d=(r()-.5)*.55+.18*sin(k*2.1),side=clamp(pan+.5*(r()-.5),-1,1),gl=sqrt(.5*(1-side)),gr=sqrt(.5*(1+side))
    const w1=2*PI*f/RATE,w2=2*PI*(f+d)/RATE,c1=2*cos(w1),c2=2*cos(w2),p=.3*(r()-.5),q=2*PI*r(),e1=exp(-1/(T1*RATE)),e2=exp(-1/(T2*RATE))
    let x1=sin(p),x0=sin(p-w1),y1=sin(q),y0=sin(q-w2),g1=a*(1-m),g2=a*m,g=1
    for(let i=i0;i<end;i++){
      const j=i-i0,up=j<96?j/96:1;if(i>stop){g-=g*rel;if(g<1e-4)break}
      const v=(x1*g1+y1*g2)*up*g;L[i]+=v*gl;R[i]+=v*gr
      let z=c1*x1-x0;x0=x1;x1=z;z=c2*y1-y0;y0=y1;y1=z;g1*=e1;g2*=e2
    }
  }
  // The felt and the wood behind it.
  const a=.030*vel,k=pole(420+500*vel),h=pole(70);let lo=0,hi=0,e=1;const q=exp(-1/(.016*RATE)),wb=2*PI*(96+20*r())/RATE;let eb=1;const qb=exp(-1/(.045*RATE))
  for(let j=0;j<.25*RATE&&i0+j<end;j++){lo+=k*(r()*2-1-lo);hi+=h*(lo-hi);const v=((lo-hi)*4.5*e+.55*sin(wb*j)*eb)*a*min(1,j/40);e*=q;eb*=qb;L[i0+j]+=v*.8;R[i0+j]+=v*.8}
}
// ---- Bells: bars of steel over a wooden box ----
export function celesta(s,{t,midi,vel=.4,pan=0,ring=1}){
  const r=rng(next()),f=hz(midi),i0=round(t*RATE)
  for(const [k,a,T] of [[1,.8,1.5],[2.005,.10,.8],[2.76,.16,.34],[5.4,.07,.10],[8.93,.025,.05]]){
    const w=2*PI*f*k/RATE,q=exp(-1/(T*ring*RATE)),side=clamp(pan+.3*(r()-.5),-1,1);if(f*k>15e3)continue
    let e=a*vel*.16;const n=min(s.N-i0,round(T*ring*7*RATE));for(let j=0;j<n;j++){const v=sin(w*j)*e*min(1,j/30);e*=q;s.L[i0+j]+=v*sqrt(.5*(1-side));s.R[i0+j]+=v*sqrt(.5*(1+side))}
  }
}
// ---- Bowed strings. A bow pulls a saw out of the string; many players side by side, none quite at the same height or the same moment. ----
const blep=(p,d)=>p<d?(p/=d,p+p-p*p-1):p>1-d?(p=(p-1)/d,p*p+p+p+1):0
export const sections={
  violins:{n:12,pan:-.42,wide:.5,vib:12,low:180,body:[['high',185,.7],['peak',290,2.2,4],['peak',470,2,3],['peak',820,1.4,-2],['peak',1250,1.6,2],['peak',2700,1,4.5],['low',6200,.6]]},
  seconds:{n:10,pan:-.12,wide:.45,vib:11,low:180,body:[['high',180,.7],['peak',280,2.2,4],['peak',460,2,3],['peak',820,1.4,-2],['peak',1150,1.6,2],['peak',2400,1,3.5],['low',5200,.6]]},
  violas:{n:8,pan:.18,wide:.4,vib:11,low:120,body:[['high',120,.7],['peak',225,2.2,4],['peak',380,2,3.5],['peak',700,1.4,-1.5],['peak',1100,1.5,2],['peak',2000,1,3],['low',4300,.6]]},
  celli:{n:8,pan:.40,wide:.4,vib:10,low:58,body:[['high',58,.7],['peak',105,2,3],['peak',185,2.4,4],['peak',330,1.8,3],['peak',620,1.3,-2],['peak',1050,1.5,2],['peak',1900,1,2.5],['low',3600,.6]]},
  basses:{n:5,pan:.52,wide:.25,vib:5,low:32,body:[['high',32,.7],['peak',62,1.6,3],['peak',110,1.8,3],['peak',210,1.6,2],['peak',700,1.2,-3],['low',1900,.6]]}
}
// notes: {t,len,midi,loud (number, or [from,to], or [[share,loud],…]),up,down (seconds of swelling and fading),short (spiccato),trem,slide:[midi,seconds],bright}
export function bowed(o,name,kind,notes,{send=.42,gain=1,n:many}={}){
  const K=sections[kind],s=o.stem(name,{send,gain}),raw={L:new Float32Array(o.N),R:new Float32Array(o.N),N:o.N},voices=many??K.n
  for(const z of notes){
    const r=rng(next()),f=hz(z.midi),short=!!z.short,up=z.up??(short?.012:.22),down=z.down??(short?.09:.3),i0=round(z.t*RATE),i1=min(o.N,round((z.t+z.len+down*(short?2.4:1.2))*RATE)),bright=z.bright??1
    const L=z.loud,loud=typeof L==='number'?()=>L:Array.isArray(L[0])?x=>{for(let i=1;i<L.length;i++)if(x<=L[i][0])return mix(L[i-1][1],L[i][1],ease(L[i-1][0],L[i][0],x));return L.at(-1)[1]}:x=>mix(L[0],L[1],x)
    const V=Array.from({length:voices},(_,v)=>{const a=(r()+r()+r()-1.5)*7;return {p:r(),c:a,vr:4.9+r()*1.1,vp:r()*6.28,vd:K.vib*(.7+.6*r()),dp:r()*6.28,dr:.3+r()*.9,late:short?r()*.012:r()*.05,l:0,r:0,tr:r()*6.28,tf:11+r()*4,inc:0,amp:0,side:clamp(K.pan+K.wide*(voices>1?v/(voices-1)-.5:0)+.1*(r()-.5),-1,1)}})
    for(const v of V){v.l=sqrt(.5*(1-v.side));v.r=sqrt(.5*(1+v.side))}
    const norm=.21/sqrt(voices);let g=0,lpL=0,lpR=0,l2=0,r2=0,k=0,nz=0,nh=0,hiss=0
    for(let i=i0;i<i1;i++){
      if((i-i0)%32===0){
        const x=(i-i0)/RATE,share=clamp(x/z.len),d=loud(share)
        let e=short?ease(0,up,x)*exp(-max(0,x-up)/(.055+.05*d)):ease(0,up,x)*(1-ease(z.len-.03,z.len+down,x));g=e
        const slide=z.slide?mix(z.slide[0]-z.midi,0,ease(0,z.slide[1],x)):0
        for(const v of V){
          const y=x-v.late,w=y<0?0:1,vb=short?0:ease(.12,.9,y)*v.vd*sin(6.283*v.vr*y+v.vp),dr=4*sin(6.283*v.dr*x+v.dp)+2.5*sin(6.283*v.dr*2.7*x+v.dp*3)
          v.inc=min(.45,f*2**((slide*100+v.c+vb+dr)/1200)/RATE)
          v.amp=w*min(1,y/.02)*(z.trem?.42+.58*pow(abs(sin(PI*v.tf*x+v.tr)),.7):1)*(.92+.08*sin(6.283*(.6+v.dr)*x+v.tr))
        }
        // (the harder the bow, the brighter)
        k=pole(clamp((260+f*1.5+5600*pow(d,1.45))*bright*(short?1+1.1*exp(-x*60):1),200,15e3));hiss=(.010+.018*d)*(short?1+3*exp(-x*90):1+2.2*exp(-x*16))
        g*=pow(d,1.15)
      }
      let a=0,b=0;for(const v of V){v.p+=v.inc;if(v.p>=1)v.p-=1;const y=(2*v.p-1-blep(v.p,v.inc))*v.amp;a+=y*v.l;b+=y*v.r}
      nz+=.35*(r()*2-1-nz);nh+=.06*(nz-nh);const h=(nz-nh)*hiss*sqrt(voices)*2.6
      lpL+=k*(a+h-lpL);lpR+=k*(b+h-lpR);l2+=k*(lpL-l2);r2+=k*(lpR-r2)
      raw.L[i]+=l2*g*norm;raw.R[i]+=r2*g*norm
    }
  }
  filter(raw,K.body);for(let i=0;i<o.N;i++){s.L[i]+=raw.L[i];s.R[i]+=raw.R[i]}
  return s
}
// ---- One cello. The wood of a single instrument rings at two dozen places; when the hand vibrates, every partial runs over these hills, and that is
// what the ear takes for a living tone. notes as above, one line: each begins where the one before it ends. ----
export function cello(o,name,notes,{send=.38,gain=1,pan=.12}={}){
  const s=o.stem(name,{send,gain}),r=rng(next()),x=new Float32Array(o.N),from=notes[0].t,to=notes.at(-1).t+notes.at(-1).len+.8,i0=round(from*RATE),i1=min(o.N,round(to*RATE));let p=0,n=0,inc=0,g=0,lp=0,lq=0,k=0,jit=0,nz=0,nh=0,amp=0,want=0,h0=0,vph=0,cents=0
  for(let i=i0;i<i1;i++){
    if((i-i0)%16===0){
      const t=i/RATE;while(n+1<notes.length&&t>=notes[n+1].t)n++
      const z=notes[n],b=n?notes[n-1]:z,y=t-z.t,tied=n&&b.t+b.len>=z.t-.02,slide=tied?ease(0,z.slide??.11,y):1,m=mix(b.midi,z.midi,slide)
      const L=z.loud,d=typeof L==='number'?L:mix(L[0],L[1],ease(0,z.len,y)),up=tied?1:ease(0,z.up??.24,y),dn=1-ease(z.len-.04,z.len+(z.down??.42),y),after=n+1<notes.length&&z.t+z.len>=notes[n+1].t-.02?1:dn
      // (a new note under the same bow still has a small beginning)
      want=pow(d,1.1)*up*after*(tied?1-.34*exp(-y*22):1);vph+=16/RATE*2*PI*(5.15+.35*sin(t*1.7)+.15*sin(t*4.1))
      const deep=(z.vib??1)*ease(.10,.75,y)*(9+17*d)*(1-.35*ease(z.len*.75,z.len,y));cents=deep*sin(vph)+3*sin(t*3.3)+2*sin(t*7.9)
      inc=hz(m)*2**(cents/1200)/RATE;k=pole(clamp((420+hz(m)*2.2+4300*pow(d,1.4))*(.9+.1*sin(vph)),300,9000));h0=.022+.03*d
    }
    amp+=.0011*(want-amp)
    p+=inc*(1+jit);if(p>=1){p-=1;jit=(r()-.5)*.004}
    nz+=.4*(r()*2-1-nz);nh+=.05*(nz-nh)
    // (the hiss of the hair comes in the time of the string: loudest where it slips)
    const saw=2*p-1-blep(p,inc),v=(saw+(nz-nh)*h0*5*(.4+.6*p*p))*amp;lp+=k*(v-lp);lq+=k*(lp-lq);x[i]=lq
  }
  const wood=[[98,14,.9],[118,18,.5],[176,16,1.25],[203,20,.9],[228,20,.8],[277,16,.7],[318,18,.6],[371,18,.8],[422,16,.55],[486,18,.5],[557,18,.6],[631,16,.42],[718,18,.45],[806,18,.38],[919,18,.42],[1046,16,.44],[1190,18,.36],[1375,16,.38],[1560,16,.34],[1790,14,.34],[2050,14,.30],[2380,12,.26],[2790,10,.18],[3300,8,.12]].map(([f,q,a],i)=>({f:new Biquad('band',f,q),a:a*3.2,s:sin(i*2.4)*.35}))
  const hp=new Biquad('high',62,.7),L=sqrt(.5*(1-pan)),R=sqrt(.5*(1+pan))
  for(let i=i0;i<min(o.N,i1+RATE*.1);i++){const v=hp.run(x[i]);let a=v*.5,b=v*.5;for(const w of wood){const y=w.f.run(v)*w.a;a+=y*(1-w.s);b+=y*(1+w.s)}s.L[i]+=a*.26*L;s.R[i]+=b*.26*R}
  return s
}
// ---- Horns: the louder, the more of the high partials ----
export function horns(o,name,notes,{send=.45,gain=1,n:many=4,low=false,pan=-.25}={}){
  const s=o.stem(name,{send,gain}),raw={L:new Float32Array(o.N),R:new Float32Array(o.N),N:o.N}
  for(const z of notes){
    const r=rng(next()),f=hz(z.midi),up=z.up??.05,down=z.down??.16,i0=round(z.t*RATE),i1=min(o.N,round((z.t+z.len+down*1.3)*RATE)),V=Array.from({length:many},(_,v)=>({p:r(),c:(r()-.5)*9,late:r()*.02,a:r()*6.28,side:clamp(pan+.5*(v/(many-1||1)-.5),-1,1),inc:0,w:0})),L=z.loud,d0=t=>typeof L==='number'?L:mix(L[0],L[1],t)
    let k=0,g=0,la=0,lb=0,ma=0,mb=0
    for(let i=i0;i<i1;i++){
      if((i-i0)%32===0){const x=(i-i0)/RATE,d=d0(clamp(x/z.len)),e=ease(0,up,x)*(1-ease(z.len-.02,z.len+down,x))*(z.hit?.55+.45*exp(-x*5):1);g=e*pow(d,1.1);k=pole(clamp((f*1.1+(low?2300:3000)*pow(e*d,1.7))*(z.bright??1),120,9000));for(const v of V){v.inc=f*2**((v.c-38*exp(-max(0,x-v.late)*38)+3*sin(x*(4+v.c*.1)+v.a))/1200)/RATE;v.w=x<v.late?0:1}}
      let a=0,b=0;for(const v of V){v.p+=v.inc;if(v.p>=1)v.p-=1;const y=(2*v.p-1-blep(v.p,v.inc))*v.w;a+=y*(1-v.side);b+=y*(1+v.side)}
      la+=k*(a-la);lb+=k*(b-lb);ma+=k*(la-ma);mb+=k*(lb-mb);raw.L[i]+=tanh(ma*.5)*g*.16;raw.R[i]+=tanh(mb*.5)*g*.16
    }
  }
  filter(raw,low?[['high',45,.7],['peak',420,1.2,3],['peak',900,1.4,2],['low',4200,.6]]:[['high',90,.7],['peak',340,1.3,4],['peak',750,1.4,2],['low',3400,.6]])
  for(let i=0;i<o.N;i++){s.L[i]+=raw.L[i];s.R[i]+=raw.R[i]}
  return s
}
// ---- Drums: the modes of a skin over a barrel, that falls a little in pitch, and the stick ----
const skins={taiko:{f:74,k:[[1,1,.62],[1.52,.55,.26],[1.98,.38,.19],[2.44,.24,.13],[2.96,.18,.09],[3.62,.12,.06]],fall:.30,stick:[1500,.012,.5],drive:1.5},low:{f:47,k:[[1,1,1.05],[1.5,.42,.42],[2.0,.22,.26],[2.6,.12,.16]],fall:.34,stick:[620,.018,.34],drive:1.4},
  tom:{f:118,k:[[1,1,.34],[1.55,.5,.15],[2.1,.3,.10],[2.8,.2,.07]],fall:.2,stick:[2600,.007,.5],drive:1.3},timpani:{f:73.4,k:[[1,1,1.7],[1.5,.7,1.2],[1.98,.4,.8],[2.44,.28,.6],[2.9,.2,.45]],fall:.02,stick:[700,.012,.22],drive:1.05}}
export function drum(s,kind,t,{vel=.8,pan=0,pitch=1}={}){
  const r=rng(next()),D=skins[kind],i0=round((t+.003*(r()-.5))*RATE),f=D.f*pitch*(1+.012*(r()-.5)),n=min(s.N-i0,round(3.4*RATE)),P=D.k.map(([m,a,T])=>({m,a:a*(m>1?pow(vel,.7):1)*(1+.2*(r()-.5)),q:exp(-1/(T*RATE*(.8+.3*vel))),p:0,s:clamp(pan+.4*(r()-.5)*(m>1?1:.2),-1,1)})),[sf,st,sa]=D.stick,k=pole(sf*(.6+.9*vel)),q=exp(-1/(st*RATE));let e=1,lo=0,hi=0,quiet=0
  if(i0<0)return
  for(let j=0;j<n;j++){
    const bend=1+D.fall*vel*exp(-j/RATE*26);let a=0,b=0,top=0
    for(const m of P){m.p+=2*PI*f*m.m*bend/RATE;const y=sin(m.p)*m.a;m.a*=m.q;if(m.a>top)top=m.a;a+=y*(1-m.s);b+=y*(1+m.s)}
    lo+=k*(r()*2-1-lo);hi+=.02*(lo-hi);const c=(lo-hi)*e*sa*5*vel;e*=q;const g=vel*.42*min(1,j/20)
    s.L[i0+j]+=tanh((a+c)*D.drive*.6)*g;s.R[i0+j]+=tanh((b+c)*D.drive*.6)*g;if(top<2e-4&&e<1e-4&&++quiet>9)break
  }
}
// A roll that swells: strokes of a side drum, or of timpani.
export function roll(s,kind,from,to,{a=.05,b=.8,rate=26,pitch=1,pan=0}={}){for(let t=from,i=0;t<to;i++){const x=(t-from)/(to-from),v=mix(a,b,x*x);if(kind==='side')side(s,t,{vel:v*(i&1?.86:1),pan});else drum(s,kind,t,{vel:v*(i&1?.8:1),pitch,pan});t+=1/rate*(1+.12*sin(i*12.9898)*.5)}}
export function side(s,t,{vel=.5,pan=0}={}){
  const r=rng(next()),i0=round(t*RATE),n=min(s.N-i0,round(.22*RATE)),A=new Biquad('band',2100,.7),C=new Biquad('band',5600,.8);if(i0<0)return
  for(let j=0;j<n;j++){const x=j/RATE,w=r()*2-1,v=((A.run(w)*1.2*exp(-x*34)+C.run(w)*exp(-x*26))*1.1+(sin(2*PI*188*x)*exp(-x*42)+.5*sin(2*PI*331*x)*exp(-x*55))*.55)*vel*.30*min(1,j/12);s.L[i0+j]+=v*(1-pan);s.R[i0+j]+=v*(1+pan)}
}
// Small dry sticks and shakers.
export function tick(s,t,{vel=.4,pan=0,f=7600,ms=26}={}){const r=rng(next()),i0=round(t*RATE),n=min(s.N-i0,round(ms*.007*RATE)),A=new Biquad('high',f*.7,.8),C=new Biquad('peak',f,2,7);if(i0<0)return;for(let j=0;j<n;j++){const x=j/RATE,v=C.run(A.run(r()*2-1))*exp(-x*1e3/ms)*min(1,j/24)*vel*.12;s.L[i0+j]+=v*(1-pan);s.R[i0+j]+=v*(1+pan)}}
// A cymbal: metal, dozens of high tones that have nothing to do with each other. swell: seconds until it is loudest; then it rings.
export function cymbal(s,t,{vel=.6,swell=0,ring=2.4,low=1}={}){
  const r=rng(next()),i0=round((t-swell)*RATE),n=min(s.N-i0,round((swell+ring*2.4)*RATE)),M=Array.from({length:46},()=>{const f=(640+7800*pow(r(),1.35))*low;return {w:2*PI*f/RATE,p:r()*6.28,a:(.5+r())*(f<1500?.5:1),T:ring*(1.15-f/14e3),s:(r()-.5)*1.6}}),A=new Biquad('high',3800*low,.7),B=new Biquad('high',4300*low,.7)
  const g=vel*.0175
  for(let j=0;j<n;j++){
    if(i0+j<0)continue
    const x=j/RATE-swell,up=x<0?pow((x+swell)/swell,3.2):1;let a=0,b=0
    for(const m of M){m.p+=m.w;const y=sin(m.p)*m.a*(x>0?exp(-x/m.T*1.9):.35+.65*pow(max(0,1+x/(swell||1)),.8));a+=y*(1-m.s);b+=y*(1+m.s)}
    const h=x>0?exp(-x/ring*1.6):1;a=a*.5+A.run(r()*2-1)*7*h;b=b*.5+B.run(r()*2-1)*7*h;s.L[i0+j]+=a*up*g;s.R[i0+j]+=b*up*g
  }
}
// The hall: sixteen paths of different length that feed each other, each a little restless, so that no tone of its own is heard; the high ones die first.
export function hall(L,R,{time=2.7,damp=4600,low=120,pre=.024,size=1}={}){
  const N=L.length,len=[1423,1597,1777,1931,2113,2267,2437,2591,2791,2963,3137,3323,3541,3739,3917,4127].map(x=>round(x*size)),n=len.length,D=len.map(k=>new Float32Array(k+64)),at=new Int32Array(n),g=len.map(k=>pow(10,-3*k/RATE/time)),lp=new Float64Array(n),kd=pole(damp),kh=pole(low),P=round(pre*RATE),oL=new Float32Array(N),oR=new Float32Array(N),y=new Float64Array(n);let a=0,b=0
  // The first walls.
  const early=[[.0113,.62,-.7],[.0171,.55,.6],[.0236,.47,-.3],[.0297,.42,.8],[.0371,.36,-.85],[.0453,.31,.35],[.0561,.26,-.5],[.0683,.21,.7]].map(([t,v,s])=>[round((t*size+pre*.4)*RATE),v*.5*(1-s),v*.5*(1+s)])
  const wob=len.map((_,j)=>[.17+.061*j,j*1.7,5+j%4*2]),off=new Float64Array(n)
  for(let i=0;i<N;i++){
    let x=i>=P?L[i-P]:0,z=i>=P?R[i-P]:0;a+=kh*(x-a);b+=kh*(z-b);x-=a;z-=b;let sum=0
    if((i&31)===0)for(let j=0;j<n;j++)off[j]=wob[j][2]*(1+sin(2*PI*wob[j][0]*i/RATE+wob[j][1]))
    for(let j=0;j<n;j++){const d=D[j],m=d.length;let q=at[j]-len[j]+off[j];if(q<0)q+=m;const u=floor(q),w=q-u,o=d[u%m]*(1-w)+d[(u+1)%m]*w;lp[j]+=kd*(o-lp[j]);y[j]=lp[j]*g[j];sum+=y[j]}
    sum*=2/n
    for(let j=0;j<n;j++){D[j][at[j]]=y[j]-sum+(j&1?z:x)*.30;if(++at[j]>=D[j].length)at[j]=0}
    let l=0,r=0;for(let j=0;j<n;j++){if(j&1)r+=j&2?-y[j]:y[j];else l+=j&2?-y[j]:y[j]}
    oL[i]=l*.62;oR[i]=r*.62
    for(const [d,p,q] of early)if(i>=d){const m=(L[i-d]+R[i-d])*.5;oL[i]+=m*p*.5;oR[i]+=m*q*.5}
  }
  return [oL,oR]
}
// All stems and their hall as one pair of tracks. eq: filters for the whole; duck(t): how loud.
export function together(o,{time=2.7,damp=4600,wet=1,eq=[],size=1.15,duck}={}){
  const {N}=o,L=new Float32Array(N),R=new Float32Array(N),sL=new Float32Array(N),sR=new Float32Array(N),level={}
  for(const [k,s] of Object.entries(o.stems)){let e=0;for(let i=0;i<N;i++){const a=s.L[i]*s.gain,b=s.R[i]*s.gain;L[i]+=a;R[i]+=b;sL[i]+=a*s.send;sR[i]+=b*s.send;e+=a*a+b*b}level[k]=+(10*Math.log10(e/N/2+1e-12)).toFixed(1)}
  const [hL,hR]=hall(sL,sR,{time,damp,size}),x={L,R,N};for(let i=0;i<N;i++){L[i]+=hL[i]*wet;R[i]+=hR[i]*wet}
  if(eq.length)filter(x,eq);if(duck)for(let i=0;i<N;i+=1){const g=duck(i/RATE);L[i]*=g;R[i]*=g}
  return {L,R,level}
}
// How loud it is for an ear (ITU-R BS.1770, the whole and the loudest 0.4 s), and the highest peak.
export function measure(L,R){
  const K=()=>[new Biquad('treble',1500,.71,4),new Biquad('high',38,.5)],N=L.length,sq=new Float64Array(N);let peak=0
  for(const x of [L,R]){const f=K();for(let i=0;i<N;i++){let v=x[i];peak=max(peak,abs(v));for(const b of f)v=b.run(v);sq[i]+=v*v}}
  const w=round(.4*RATE),h=round(.1*RATE),blocks=[];let s=0;for(let i=0;i<N;i++){s+=sq[i];if(i>=w)s-=sq[i-w];if(i>=w&&i%h===0)blocks.push(s/w)}
  const lufs=v=>-.691+10*Math.log10(v+1e-12),mean=a=>a.reduce((p,c)=>p+c,0)/(a.length||1),one=blocks.filter(v=>lufs(v)>-70),gate=lufs(mean(one))-10,two=one.filter(v=>lufs(v)>gate)
  return {lufs:+lufs(mean(two)).toFixed(1),loudest:+lufs(max(...blocks)).toFixed(1),peak:+(20*Math.log10(peak+1e-9)).toFixed(1),course:blocks.filter((_,i)=>i%5===0).map(v=>round(lufs(v)))}
}
