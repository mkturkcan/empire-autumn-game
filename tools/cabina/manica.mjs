// The sleeve as cloth: a tube, cut a little bent like that of a jacket, drawn over an arm. The arm starts nearly straight and is bent before our eyes, so what is too much on the
// inside of the elbow lies down in folds, what is too short on the outside pulls, and the weight hangs it on the arm. At every posture that is asked for it comes to rest and is
// copied; the postures of one run belong together, fold for fold, and the game may go from one to the next.
// Threads are springs of fixed length (small steps, one pass each), corners stay out of the arm and out of each other.
//   import {manica} from './manica.mjs' → {stati: [{righe: rows of corners}]} in the frame of the elbow, millimetres: z along the forearm to the wrist, x its hinge, y out of the bend.
const {hypot,min,max,abs,sin,cos,sqrt,exp,PI,floor,atan2,round}=Math
const S=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)},tra=(x,...l)=>{if(x<=l[0][0])return l[0][1];for(let i=1;i<l.length;i++)if(x<=l[i][0]){const [a,p]=l[i-1],[b,q]=l[i];return p+(q-p)*(x-a)/(b-a)}return l[l.length-1][1]}
// stati: [{piega: bend of the elbow, giro: how far the wrist is turned against the elbow, su: where up is}], radians, in the frame above, from straight to bent.
// cruna: turn of the hand against the elbow as it was made (the round of the cloth is counted from the back of the hand)
export function manica({stati,cruna=0,L=256,S0=38,oltre=300,nt=80,ns=132,lungo=1.05,taglio=.30,largo=1,storto=.35,rigida=.06,grossa=.12,sbieco=.12,T=4.2,grip=.45,peso=1,seme=5,Hz=480,lento=1,quiet=true}={}){
  const S1=L+oltre,m=nt*ns,sv=i=>S0+(S1-S0)*i/(ns-1),dt=1/Hz
  let sd=seme;const rnd=()=>{sd=Math.imul(sd^sd>>>15,2246822519)+0x9e3779b9|0;return ((sd^sd>>>13)>>>0)/4294967296}
  // ---- the arm under it, with a shirt: half axes of the forearm every millimetre from the wrist, radius of the upper arm every millimetre from the elbow
  const A=new Float64Array(L+61),B=new Float64Array(L+61),R=new Float64Array(oltre+61)
  for(let s=0;s<A.length;s++){A[s]=tra(s-40,[-20,33],[40,33],[130,41],[200,46],[256,45]);B[s]=tra(s-40,[-20,26],[40,27],[130,36.5],[200,43],[256,45])}
  for(let t=0;t<R.length;t++)R[t]=tra(t,[0,45],[60,48],[170,54.5],[340,60])
  let piega=0,giro=0,sp=0,cp=1,sm=0,cm=1,parte=0
  const posto=(p,g)=>{piega=p;giro=g;sp=sin(p);cp=cos(p);sm=sin(p/2);cm=cos(p/2)},torsione=s=>1-S(10,235,s) // (how much of the turn of the wrist has arrived at s)
  function dist(x,y,z){
    const s=min(L,max(-20,L-z)),j=s+40|0,a=A[j],b=B[j],f=cruna+giro*torsione(s),c=cos(f),q=sin(f),u=(x*c+y*q)/a,v=(y*c-x*q)/b,mi=min(a,b),l=sqrt(u*u+v*v),oz=abs(L-z-s),d1=l>1?sqrt((l-1)*(l-1)*mi*mi+oz*oz):oz>0?oz:(l-1)*mi
    const t=min(oltre+40,max(0,-y*sp-z*cp)),ey=y+t*sp,ez=z+t*cp,d2=sqrt(x*x+ey*ey+ez*ez)-R[t|0]
    const ky=y-19*cm,kz=z+19*sm,d3=sqrt(x*x+ky*ky+kz*kz)-30 // (the bone at the outside of the elbow)
    parte=d1<d2?0:1;const h=max(0,16-abs(d1-d2))/16;return min(min(d1,d2)-h*h*4,d3)
  }
  // ---- cut and first place. The middle line and how its cross section leans: straight, round the elbow, straight
  const cerchio=s=>largo*2*PI*tra(s,[S0,37.6],[S0+40,39.8],[150,47.5],[L,55],[L+120,59.5],[S1,63]),K0=70,ln=[0,0,0]
  const linea=(s,p)=>{const t=s-L,sn=sin(p),cs=cos(p);if(t<=-K0){ln[0]=0;ln[1]=-t;ln[2]=0}else if(t>=K0){ln[0]=-sn*t;ln[1]=-cs*t;ln[2]=p}else{const x=(t+K0)/(2*K0);ln[0]=-sn*K0*x*x;ln[1]=K0*(1-x)**2-cs*K0*x*x;ln[2]=atan2(sn*x,(1-x)+cs*x)}}
  const P=new Float64Array(3*m),V=new Float64Array(3*m),Q=new Float64Array(3*m),ferma=new Uint8Array(m),at=(i,k)=>i*nt+(k%nt+nt)%nt
  const onde=Array.from({length:10},()=>[rnd()*2*PI,.015+rnd()*.05,floor(rnd()*3),.5+rnd()])
  // (sin a to the thumb, cos a out of the back of the hand: so the hand counts the round)
  const metti=(i,k,p,mosso)=>{const s=sv(i),a=2*PI*k/nt,f=cruna+giro*torsione(s)+(mosso?storto*(1-S(60,L+140,s)):0);linea(s,p);let l=cerchio(s)/(2*PI);if(mosso)for(const [ph,w,n,g] of onde)l+=.4*g*sin(ph+w*s+n*a);const u=sin(a)*l,v=cos(a)*l,y=u*sin(f)+v*cos(f),c=3*at(i,k);P[c]=u*cos(f)-v*sin(f);P[c+1]=ln[0]+y*cos(ln[2]);P[c+2]=ln[1]-y*sin(ln[2])}
  posto(stati[0].piega,stati[0].giro);for(let i=0;i<ns;i++)for(let k=0;k<nt;k++){metti(i,k,piega,true);if(i>=ns-3)ferma[at(i,k)]=1}
  // ---- threads: round and along at full strength, aslant weakly, and against sharp bends
  const a_=[],b_=[],l_=[],f_=[],filo=(a,b,l,f)=>{a_.push(3*a);b_.push(3*b);l_.push(l);f_.push(f)}
  const du=i=>cerchio(sv(i))/nt,ds=(S1-S0)/(ns-1),fuori=k=>cos(2*PI*k/nt-0)*cos(cruna)+sin(2*PI*k/nt)*sin(cruna) // (1 at the outside of the bend)
  const dv=(i,k)=>{const s=(sv(i)+sv(min(ns-1,i+1)))/2,z=exp(-(((s-L)/70)**2))/(70*sqrt(PI));return ds*(s<S0+40?1.01:lungo)+taglio*fuori(k)*cerchio(s)/(2*PI)*z*ds}
  for(let i=0;i<ns;i++)for(let k=0;k<nt;k++){const c=at(i,k),orlo=i<4
    filo(c,at(i,k+1),du(i),1);if(i+1<ns){filo(c,at(i+1,k),dv(i,k),1);const g=hypot((du(i)+du(i+1))/2,dv(i,k));filo(c,at(i+1,k+1),g,sbieco);filo(at(i,k+1),at(i+1,k),g,sbieco)}
    filo(c,at(i,k+2),2*du(i),orlo?.3:rigida);if(i+2<ns)filo(c,at(i+2,k),dv(i,k)+dv(i+1,k),orlo?.3:rigida)
    for(const [n,q,w] of [[4,.985,1],[7,.965,.8]]){filo(c,at(i,k+n),n*du(i)*q,orlo?max(.2,grossa*w):grossa*w);if(i+n<ns)filo(c,at(i+n,k),n*dv(min(ns-2,i+(n>>1)),k)*.99,grossa*w)}}
  const nf=a_.length,ord=Uint32Array.from({length:nf},(_,i)=>i);for(let i=nf-1;i>0;i--){const j=floor(rnd()*(i+1)),t=ord[i];ord[i]=ord[j];ord[j]=t}
  const FA=new Uint32Array(nf),FB=new Uint32Array(nf),FL=new Float64Array(nf),FF=new Float64Array(nf),FW=new Uint8Array(nf);for(let n=0;n<nf;n++){const o=ord[n];FA[n]=a_[o];FB[n]=b_[o];FL[n]=l_[o];FF[n]=f_[o];FW[n]=(ferma[a_[o]/3]?0:1)|(ferma[b_[o]/3]?0:2)}
  // ---- who may touch whom: a list of pairs, made anew every few steps
  const cella=T+2.6,tab=1<<15,testa=new Int32Array(tab),dopo=new Int32Array(m);let coppie=new Uint32Array(1<<20),nc=0
  const chiave=(x,y,z)=>(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))&tab-1
  function vicini(){testa.fill(-1);for(let c=0;c<m;c++){const h=chiave(floor(P[3*c]/cella),floor(P[3*c+1]/cella),floor(P[3*c+2]/cella));dopo[c]=testa[h];testa[h]=c}nc=0;const M2=cella*cella
    for(let c=0;c<m;c++){const i=c/nt|0,k=c%nt,x0=P[3*c],y0=P[3*c+1],z0=P[3*c+2],X=floor(x0/cella),Y=floor(y0/cella),Z=floor(z0/cella)
      for(let x=X-1;x<X+2;x++)for(let y=Y-1;y<Y+2;y++)for(let z=Z-1;z<Z+2;z++)for(let o=testa[chiave(x,y,z)];o>=0;o=dopo[o])if(o>c){
        const a=P[3*o]-x0,b=P[3*o+1]-y0,q=P[3*o+2]-z0;if(a*a+b*b+q*q>=M2)continue;const j=o/nt|0,e=abs(o%nt-k),u=min(e,nt-e);if(j-i<=1&&i-j<=1&&u<=1)continue
        if(2*nc+2>coppie.length){const n=new Uint32Array(2*coppie.length);n.set(coppie);coppie=n}coppie[2*nc]=3*c;coppie[2*nc+1]=3*o;nc++}}}
  // ---- time
  const cap=.3,TH=1.7,T2=T*T;let passo=0
  function corri(sec,da,al,smorza){const n=round(sec*Hz)
    for(let t=1;t<=n;t++,passo++){
      const x=al===da?1:S(0,1,t/n),p0=piega,g0=giro;posto(da.piega+(al.piega-da.piega)*x,da.giro+(al.giro-da.giro)*x)
      const su=[0,1,2].map(j=>da.su[j]+(al.su[j]-da.su[j])*x),G=-9800*peso*dt*dt/hypot(...su),gx=su[0]*G,gy=su[1]*G,gz=su[2]*G,dp=piega-p0,dg=giro-g0
      for(let c=0;c<3*m;c+=3){Q[c]=P[c];Q[c+1]=P[c+1];Q[c+2]=P[c+2];if(ferma[c/3])continue
        let a=V[c]*smorza+gx,b=V[c+1]*smorza+gy,q=V[c+2]*smorza+gz;const l=sqrt(a*a+b*b+q*q);if(l>cap){const f=cap/l;a*=f;b*=f;q*=f}P[c]+=a;P[c+1]+=b;P[c+2]+=q}
      if(dp||dg)for(let i=ns-3;i<ns;i++)for(let k=0;k<nt;k++)metti(i,k,piega,false) // (the end at the shoulder goes with the upper arm)
      if(passo%5===0)vicini()
      for(let f=0;f<nf;f++){const w=FW[f];if(!w)continue;const a=FA[f],b=FB[f],X=P[b]-P[a],Y=P[b+1]-P[a+1],Z=P[b+2]-P[a+2],l=sqrt(X*X+Y*Y+Z*Z)+1e-9
        const d=(l-FL[f])/l*FF[f]*(w===3?.5:1);if(w&1){P[a]+=X*d;P[a+1]+=Y*d;P[a+2]+=Z*d}if(w&2){P[b]-=X*d;P[b+1]-=Y*d;P[b+2]-=Z*d}}
      for(let n_=0;n_<nc;n_++){const a=coppie[2*n_],b=coppie[2*n_+1],X=P[b]-P[a],Y=P[b+1]-P[a+1],Z=P[b+2]-P[a+2],D=X*X+Y*Y+Z*Z;if(D<T2&&D>1e-8){const r=sqrt(D),s=(T-r)/r*.5
        P[a]-=X*s;P[a+1]-=Y*s;P[a+2]-=Z*s;P[b]+=X*s;P[b+1]+=Y*s;P[b+2]+=Z*s
        for(let j=0;j<3;j++){const v=(P[b+j]-Q[b+j]-P[a+j]+Q[a+j])*.12;P[a+j]+=v;P[b+j]-=v}}} // (cloth on cloth rubs)
      for(let c=0;c<3*m;c+=3){if(ferma[c/3])continue;const x0=P[c],y0=P[c+1],z0=P[c+2],d=dist(x0,y0,z0)-TH;if(d>=0)continue
        const su_=parte,h=.4,nx=dist(x0+h,y0,z0)-TH-d,ny=dist(x0,y0+h,z0)-TH-d,nz=dist(x0,y0,z0+h)-TH-d,l=sqrt(nx*nx+ny*ny+nz*nz)||1;P[c]-=nx/l*d;P[c+1]-=ny/l*d;P[c+2]-=nz/l*d
        // it sticks to the shirt, and the shirt goes with the arm
        const w=su_?0:dg*torsione(L-Q[c+2]),mx=-Q[c+1]*w,my=su_?Q[c+2]*dp:Q[c]*w,mz=su_?-Q[c+1]*dp:0;P[c]+=(Q[c]+mx-P[c])*grip;P[c+1]+=(Q[c+1]+my-P[c+1])*grip;P[c+2]+=(Q[c+2]+mz-P[c+2])*grip}
      let z=0;for(let k=0;k<nt;k++)z+=P[3*k+2];z=(L-S0-z/nt)*.02;for(let c=0;c<6*nt;c+=3)P[c+2]+=z // (the hem stays where the glove begins)
      for(let c=0;c<3*m;c++)V[c]=P[c]-Q[c]
    }
  }
  const stato=()=>{let e2=0,w=0,n=0,v=0;for(let f=0;f<nf;f++)if(FF[f]===1){const a=FA[f],b=FB[f],l=hypot(P[b]-P[a],P[b+1]-P[a+1],P[b+2]-P[a+2])/FL[f]-1;e2+=l*l;w=max(w,abs(l));n++}for(let c=0;c<3*m;c++)v+=V[c]*V[c];return `threads off by ${(100*sqrt(e2/n)).toFixed(1)} %, most ${(100*w).toFixed(0)} %, moves ${(sqrt(v/m)*Hz).toFixed(1)} mm/s, pairs ${nc}`}
  const out=[],t0=performance.now();corri(.8,stati[0],stati[0],.97)
  stati.forEach((s,j)=>{if(j)corri(max(.6,abs(s.piega-stati[j-1].piega)*4.5)*lento,stati[j-1],s,.985);corri(.7,s,s,.985);corri(.5,s,s,.94)
    out.push({...s,righe:Array.from({length:ns},(_,i)=>Array.from({length:nt},(_,k)=>[...P.subarray(3*at(i,k),3*at(i,k)+3)]))});if(!quiet)console.log((s.piega*180/PI).toFixed(0)+' deg:',stato(),((performance.now()-t0)/1000).toFixed(1)+' s')})
  return {nt,ns,s:Array.from({length:ns},(_,i)=>sv(i)),stati:out}
}
