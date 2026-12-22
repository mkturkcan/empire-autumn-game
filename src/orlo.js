// Orlo • the upper edge of the rock cuts, where the forest floor breaks off.
// The rock below was taken away, the mat of roots that held the soil is still
// there: it hangs over by a hand or two, ragged, with dark soil behind it. Thick
// roots come out of it and creep down the face, thin ones hang in the air, and
// between them a curtain of hair roots. No DOM: the scenery worker builds it with
// the rock (road.js), one packet to 80 m of road; frangia.js draws it.
import {real} from './route.js'
import {rim,faceAt} from './rupe.js'
import {suolo} from './suolo.js'
import {toRoad} from './vicinanza.js'
import {Tela,clamp,mix,smooth,random,onda} from './tela.js'

const {sin,PI,hypot,max,min,abs,floor,round}=Math,TAU=2*PI
const PASSO=.17

const STRISCIANTI=false
export function orlo(start,tela){
  const runs=real?rim(start):[],rnd=random(start*31+977),{parts}=tela
  const put=tela.put.bind(tela),tube=(pts,sides,part,tone,open)=>tela.tube(pts,sides,part,tone,{open,foot:2})
  const at={}
  for(const [q,raw] of runs.entries()){
    if(raw.length<3)continue
    // The edge of the mesh is a stair; the soil draws a softer line over it.
    let P=raw.map(p=>p.slice())
    for(let k=0;k<2;k++)P=P.map((p,i)=>{if(!i||i===P.length-1)return p;const a=P[i-1],b=P[i+1];return p.map((v,j)=>j===5?v:(a[j]+2*v+b[j])/4)})
    const cum=[0];for(let i=1;i<P.length;i++)cum.push(cum[i-1]+hypot(P[i][0]-P[i-1][0],P[i][2]-P[i-1][2]))
    const L=cum.at(-1);if(L<4)continue
    const n=max(4,round(L/PASSO)),seed=q*7+start*.37,ring=[]
    toRoad(P[0][0],P[0][2],at);const side=at.l>0?1:-1
    let i=1
    const place=w=>{let j=1;while(j<cum.length-1&&cum[j]<w)j++;const t=clamp((w-cum[j-1])/max(1e-6,cum[j]-cum[j-1])),o=P[j-1].map((v,k)=>mix(v,P[j][k],t)),l=hypot(o[3],o[4])||1;o[3]/=l;o[4]/=l;return o}
    const mats=[],stand=[],posto=Array.from({length:n+1},(_,k)=>place(L*k/n))
    // How the rock stands under the edge: metres out from the line for every 8 cm down.
    // (the skin of rupe.js goes in steps; what stands out anywhere near counts, then smoothed)
    const GIU=16,DY=.08
    for(let k=0;k<=n;k++){
      const o=place(L*k/n);toRoad(o[0],o[2],at);const own=abs(at.l),f=[];let v=0
      for(let g=0;g<=GIU;g++){const a=faceAt(at.d,side,o[1]-g*DY);if(a<98)v=clamp(own-a,-.3,1.6);f.push(v)}
      stand.push(f)
    }
    for(let e=0;e<3;e++){const old=stand.map(f=>f.slice());for(let k=0;k<=n;k++)for(let g=0;g<=GIU;g++){const l=old[max(0,k-1)][g],r=old[min(n,k+1)][g],c=old[k][g];stand[k][g]=e?(l+2*c+r)/4:max(l,c,r)}}
    // Where the lip jumps from one step of the rock to the next the mat has torn: it runs out before the jump, on both
    // sides. (Drawn on over it, it stood there like folded paper, and single flaps of it like flags.)
    const lips=stand.map(f=>{let l=0;while(l<9&&f[l+1]-f[l]>.07)l++;return l}),quota=posto.map((o,k)=>o[1]-lips[k]*DY)
    const saldo=quota.map((h,k)=>1-smooth(.35,.7,max(abs(h-quota[max(0,k-1)]),abs(quota[min(n,k+1)]-h))/(L/n))),liscio=saldo.map((_,k)=>{let m=1;for(let j=-4;j<=4;j++)m=min(m,(saldo[clamp(k+j,0,n)]??1)+.3*max(0,abs(j)-1));return m})
    for(let k=0;k<=n;k++){
      const w=L*k/n,o=place(w),[x,y,z,nx,nz,drop]=o,s=w+seed,ends=smooth(0,.9,w)*smooth(0,.9,L-w)*smooth(.7,1.6,drop),f=stand[k]
      // the lip: down the rock until it falls steeper than about fifty degrees
      let lip=0;while(lip<9&&f[lip+1]-f[lip]>.07)lip++
      const lx=max(0,f[lip]),ly=-lip*DY
      // Here a thick lobe hangs far over, there the mat has torn off.
      const torn=smooth(-.75,-.35,onda(s*.31,1)+.4*onda(s*1.3,2))
      // Only along a clean edge: where the rim runs level and straight over a real drop, with the floor of the wood
      // behind it. On steps, corners and ledges in the wall the mat has long since slid off (it lay there like a rag).
      const p=posto[max(0,k-3)],r=posto[min(n,k+3)],run=hypot(r[0]-p[0],r[2]-p[2])||1,dietro=suolo(x-nx*1.4,z-nz*1.4)-y
      const full=liscio[k]*ends*torn*(1-smooth(.3,.6,abs(r[1]-p[1])/run))*smooth(.72,.92,p[3]*r[3]+p[4]*r[4])*smooth(1.1,1.9,drop)*(1-smooth(3.5,7.5,lip))*(1-smooth(.75,1.2,dietro))*smooth(-.7,-.35,dietro)
      const over=full*max(.04,.17+.15*onda(s*.55,3)+.1*onda(s*1.9,4)+.05*onda(s*5.3,5)),th=(.06+full*(.21+.13*onda(s*.42,6)+.08*onda(s*1.7,7)))*(1+.25*onda(s*4.1,8)),out=lx+over
      mats.push({x,y:y+ly,z,nx,nz,drop:drop+ly,out,th,full,w,f,lip,top:y})
      const g=a=>clamp(suolo(x-nx*a,z-nz*a),y-.35,y+1.6*a),b=.05*full-.16*(1-smooth(0,.3,full)),at2=h=>{const v=clamp(-h/DY,0,GIU),i=min(GIU-1,floor(v));return mix(f[i],f[i+1],v-i)}
      const back=h=>at2(ly+h)-.05
      const prof=[[-1.35,g(1.35)-.05],[-.75,g(.75)+.012+.3*b],[-.3,max(g(.3),y-.1)+.02+.5*b],[lx*.4,y+ly*.35+.05+b],[lx*.85,y+ly*.85+.05+b],[lx+over*.6,y+ly+.02+.6*b],[out,y+ly-.2*th],[out*.99,y+ly-.52*th],[lx+over*.72,y+ly-.95*th-.02],[mix(max(back(-1.25*th),lx*.2),lx+over*.3,.35),y+ly-1.25*th-.05],[back(-1.5*th-.1)-.06,y+ly-1.5*th-.1]]
      ring.push(prof.map(([a,h],j)=>{const r=j>4&&j<10?.022*full*onda(s*7.7+j*3.1,9):0;return [x+nx*(a+r),h+r*.6,z+nz*(a+r)]}))
    }
    const C=ring[0].length,base=tela.n
    for(let k=0;k<=n;k++)for(let j=0;j<C;j++){
      const a=ring[max(0,k-1)][j],b=ring[min(n,k+1)][j],c=ring[k][max(0,j-1)],d=ring[k][min(C-1,j+1)],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-c[0],d[1]-c[1],d[2]-c[2]]
      let N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
      const m=mats[k];if(N[0]*m.nx+N[2]*m.nz+N[1]*(j<6?1:.02)<0)N=N.map(x=>-x)
      let len=0;for(let e=1;e<=j;e++)len+=hypot(ring[k][e][0]-ring[k][e-1][0],ring[k][e][1]-ring[k][e-1][1],ring[k][e][2]-ring[k][e-1][2])
      put(ring[k][j],N,m.w,len,j<7?0:1,j<6?1:j<7?.9:j===7?.62:j===8?.4:.2,0,.5+.5*onda(m.w*.8+seed,10))
      if(k&&j&&max(m.full,mats[k-1].full)>.02){const e=base+k*C+j,f=e-C;parts[0].push(f-1,e-1,f,f,e-1,e)}
    }
    // (deep in the mat, so that nothing hangs from the air)
    const from=(m,deep)=>[m.x+m.nx*(m.out*(.35+.5*rnd())),m.y-m.th*deep,m.z+m.nz*(m.out*(.35+.5*rnd()))]
    const step=(rate,fn)=>{for(let w=rnd()/rate;w<L;w+=(.35+1.3*rnd())/rate){const m=mats[min(n,round(w/L*n))];if(m.full>.12)fn(m,w)}}
    // 1. Thick ones creep down the rock itself and end in a crack. (Left out: from the road they looked like cables.)
    if(STRISCIANTI)step(.75,(m,w)=>{
      const r0=.012+.034*rnd()**1.6,len=min(m.drop*.75,.5+2.4*rnd()**1.4),k=max(6,round(len/.13)),pts=[],dir=rnd()<.5?-1:1,tx=-m.nz,tz=m.nx,sway=.1+.35*rnd(),ph=rnd()*TAU,d=at.d,tone=rnd()
      toRoad(m.x,m.z,at);const u=at.d,edge=abs(at.l)
      for(let i=-2;i<=k;i++){
        const t=max(0,i/k),h=m.y-m.th*.45-t*len,shift=dir*sway*(t*t*.6+.12*sin(t*7+ph)),fa=faceAt(u-dir*side*shift*0,side,h),r=r0*(1-.72*t)*(i===k?.3:1)
        if(fa>98)break
        // out along the rock (to the road the offset falls), a little sunk into it
        const rock=clamp(edge-fa,-.3,2.6),off=i<0?m.out*.7-.12*-i:mix(m.out*.92,rock+r*.6,smooth(0,.25,t))
        pts.push([m.x+m.nx*off+tx*shift,h+(i<0?-i*.05:0),m.z+m.nz*off+tz*shift,max(.0025,r)])
      }
      if(pts.length<5)return
      tube(pts,6,1,tone,.85)
      // a side root or two
      for(let b=0;b<2;b++)if(rnd()<.6){const j=2+floor(rnd()*(pts.length-4)),q=[],p=pts[j],s=rnd()<.5?-1:1,l=.15+.5*rnd(),r=p[3]*.55;for(let i=0;i<=5;i++){const t=i/5;q.push([p[0]+tx*s*l*t+m.nx*.012,p[1]-l*(.25*t+.55*t*t),p[2]+tz*s*l*t+m.nz*.012,max(.0018,r*(1-.8*t))])}tube(q,4,1,tone,.8)}
    })
    // 2. Others were cut or washed out and hang free, bent by their own weight.
    step(2.1,m=>{
      const p=from(m,.75+.4*rnd()),len=.15+.75*rnd()**1.7,r0=.003+.009*rnd()**2,a=(rnd()-.5)*1.6,ph=rnd()*TAU,pts=[],k=7,out=.05+.22*rnd(),tone=rnd(),tx=-m.nz,tz=m.nx
      for(let i=0;i<=k;i++){const t=i/k,e=out*(1-(1-t)**2.2),wob=.03*len*sin(t*9+ph);pts.push([p[0]+m.nx*e+tx*(a*len*.35*t+wob),p[1]+.03*(1-t)-len*t*(.35+.65*t),p[2]+m.nz*e+tz*(a*len*.35*t+wob),max(.0012,r0*(1-.8*t))])}
      tube(pts,4,2,tone,.9)
    })
    // (stones look out of the soil under the mat)
    step(1.1,m=>{if(m.full<.3)return;const s=.018+.06*rnd()**2.2,a=m.out*(.25+.5*rnd()),t=(rnd()-.5)*.3;tela.sasso([m.x+m.nx*a-m.nz*t,m.y-m.th*(.95+.45*rnd()),m.z+m.nz*a+m.nx*t],s,rnd,.6)})
    // 3. The curtain of hair roots: a strip that the shader cuts into threads.
    tela.hair(mats.map(m=>{const s=m.w+seed,a=m.out*.82+.02,l=m.full*(.12+.3*max(0,.4+onda(s*.8,11))+.08*onda(s*3.3,12));return m===mats[n]?null:{x:m.x+m.nx*a,y:m.y-.7*m.th,z:m.z+m.nz*a,nx:m.nx,nz:m.nz,w:m.w,l}}),(q%13)*3.7,w=>.5+.5*onda((w+seed)*.9,13))
  }
}
