// Shrubs, hedges, small ornamental trees and leaf piles of the yards, near
// level only. A bush is a dark core (real-yard.js, C.CORE) shingled with
// sprays from the trees' own leaf atlas (foglie.png, loaded once by
// vegetation.js): real leaves cut out of the card, so the outline is leaves
// and not a polygon. They have their own small material because a discard in
// the house shader would cost every wall its early depth test. Drawn by the
// main camera only (layer 7); the core throws the shadow.
import * as T from 'three'
import {common} from './light.js'
import {foliageMaps} from './vegetation.js'
import {ventoGLSL} from './vento.js'
import {groundUniforms} from './terreno.js'
import {lite} from './leggero.js'
import {cambioVertex,cambioFragment,trapasso,portata} from './cambio.js'

const hsh=(x,k)=>{const s=Math.sin(x*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)}
const unit=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l]}
// cells of the 8 x 5 atlas (row, column): small leaves for clipped shrubs and
// burning bush, broad ones for lilac and hydrangea, maple for the raked piles
// (single twigs stand four to a cell: one of them is taken by its seed, quarto)
export const FINE=[[2,0],[2,4],[2,1],[2,5],[0,5],[2,4]],BROAD=[[0,4],[2,0],[0,5]],ACERO=[[1,0],[1,1]]
const quarto=q=>[.25+.5*(hsh(q,45)<.5?0:1),.25+.5*(hsh(q,46)<.5?0:1),.485]
// two maple leaves that stand free in the lower corners of the first twig of cell 1,0
const FOGLIA=[[.049,.549,.094],[.451,.549,.094]]

// a red shrub in October is never one red: wine coloured inside, crimson where
// the sun gets at it, some sprays bronze and a few still green
// (and a green one is not one green: shaded twigs, young ones, some that yellow)
const misto=(c,q)=>{const h=hsh(q,61),m=(r,g,b)=>[c[0]*r,c[1]*g,c[2]*b];if(c[0]<2.4*c[1]||c[0]<.1)return c[1]>c[0]&&c[1]>c[2]?h<.22?m(.6,.66,.72):h<.62?c:h<.86?m(1.3,1.2,.85):h<.97?m(1.6,1.28,.65):m(2.3,1.4,.55):c;return h<.13?[.06,.085,.03]:h<.36?m(.45,.5,.8):h<.66?m(.85,.65,.95):h<.82?m(.75,1.6,.9):m(1.25,1.05,1)}

export class Siepi{
  // k: density, lowered for yards far from the road
  constructor(ox,oz){this.ox=ox;this.oz=oz;this.k=1;this.p=[];this.n=[];this.t=[];this.c=[];this.i=[]}
  // one spray: centre p, stem direction d, outward n, length l, half width w;
  // one: the window [u, v, size] of a single leaf inside the cell
  rametto(p,d,n,l,w,cell,col,open,seed,one=quarto(seed),flex=1){
    const roll=(hsh(seed,41)-.5)*(flex<.5?.75:1.3),a=unit([d[1]*n[2]-d[2]*n[1],d[2]*n[0]-d[0]*n[2],d[0]*n[1]-d[1]*n[0]]),cr=Math.cos(roll),sr=Math.sin(roll),k=.8+.4*hsh(seed,42)
    const s=[a[0]*cr+n[0]*sr,a[1]*cr+n[1]*sr,a[2]*cr+n[2]*sr],flip=hsh(seed,43)<.5?-1:1
    for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]){
      const m=(v-.5)*l
      this.p.push(p[0]+d[0]*m+s[0]*w*u-this.ox,p[1]+d[1]*m+s[1]*w*u,p[2]+d[2]*m+s[2]*w*u-this.oz);this.n.push(n[0],n[1],n[2])
      this.t.push((cell[1]+(one?one[0]+one[2]*.5*u*flip:.5+.485*u*flip))/8,1-(cell[0]+1)/5+(one?one[1]+one[2]*(v-.5):.01+.975*v)/5)
      // colours as square roots: 8 bits are too coarse for dark leaves
      this.c.push(...col.map(c=>Math.round(255*Math.sqrt(Math.min(1,c*k)))));this.i.push(Math.round(255*Math.max(0,Math.min(1,open))),Math.round(flex*(v?255:60)),Math.round(255*hsh(seed,44)))
    }
  }
  // a rounded bush of radius r and height h standing at y
  cespuglio(x,y,z,r,h,col,seed,{cells=FINE,l=Math.min(.52,.24+.36*r),dense=2,low=.35,round=1.78,raso=0}={}){ // (raso: clipped by hand, one round face of leaves)
    if(!this.k)return
    l*=1.5-.5*this.k;dense*=this.k
    const n=Math.ceil((5*r*h+3.1*r*r)*dense/(l*l*.62)),cy=y+h*low
    for(let i=0;i<n;i++){
      const c=1-(i+.5)/n*round,s=Math.sqrt(Math.max(0,1-c*c)),a=i*2.39996+seed*1.7,q=i+seed*3.1,j=raso?.94+.09*hsh(q,1):.86+.2*hsh(q,1),dx=s*Math.cos(a),dz=s*Math.sin(a)
      const N=unit([dx/r,c/(h*(1-low))+.12,dz/r]),up=1-N[1]*N[1],b=hsh(q,2),stand=(b<.26?1.25:b<.55?.5:.12)*(raso?.35:1)
      const t=up>.08?[-N[0]*N[1],up,-N[2]*N[1]]:[Math.cos(a*1.3),0,Math.sin(a*1.3)],tl=Math.hypot(...t)||1
      const d=unit([t[0]/tl+N[0]*stand+(hsh(q,3)-.5)*.7,t[1]/tl+N[1]*stand+(hsh(q,4)-.5)*.4,t[2]/tl+N[2]*stand+(hsh(q,5)-.5)*.7]),L=l*(.72+.56*hsh(q,6))
      this.rametto([x+dx*r*j,Math.max(y+L*.3,cy+c*h*(c>0?1-low:low)*j),z+dz*r*j],d,N,L,L*.5,cells[Math.floor(hsh(q,7)*cells.length)],raso&&hsh(q,61)>.86?col:misto(col,q),raso?.4+.55*Math.max(0,c+.7)/1.7:.3+.62*Math.max(0,c+.34)/1.34,q)
    }
  }
  // one length of clipped hedge: at(along, across, up) gives the points; ends:
  // which of its two ends stand free and want leaves too
  siepe(at,len,h,w,col,seed,out,ends=[0,0]){
    if(!this.k)return
    const a0=at(0,0,0),a1=at(len,0,0),tx=(a1[0]-a0[0])/len,tz=(a1[2]-a0[2])/len,o0=a0[0]*tx+a0[2]*tz
    // Clipped by hand: the faces swell and sink by some centimetres, the shoulder is
    // round. Four sprays in ten stand deeper in the shade, one or two stick out.
    const mano=(u,v)=>1+.09*Math.sin((o0+u)*2.9+v*2)+.06*Math.sin((o0+u)*7.1+v*6),fondo=q=>{const f=hsh(q,8);return f<.38?.62+.7*f:f<.86?.96+.08*hsh(q,9):1.08+.16*hsh(q,9)},spalla=v=>1-.3*Math.max(0,(v-.74)/.26)**2
    const FACCE=18.8*this.k
    for(const s of [0,1])if(ends[s])for(let i=0,n=Math.ceil(h*w*2*27*this.k);i<n;i++){
      const q=i*1.7+s*57+seed*5.3,e=s?1:-1,v=((i*.61803+hsh(q,1)*.12)%1)**.86,o=((i+.5)/n*2-1)*w*.95*spalla(v),l=(.3+.17*hsh(q,3))*(1.4-.4*this.k),N=unit([tx*e,.25,tz*e]),f=fondo(q)
      this.rametto(at((s?len:0)+e*(f-1)*w,o,.08+v*(h-.1)),unit([(hsh(q,4)-.5)*.9+N[0]*.35,1,(hsh(q,5)-.5)*.9+N[2]*.35]),N,l,l*.5,FINE[Math.floor(hsh(q,7)*FINE.length)],misto(col,q),(.3+.55*v)*(f<.9?.45:1),q)
    }
    for(const [e,n] of [[-1,Math.ceil(len*h*FACCE)],[1,Math.ceil(len*h*FACCE)],[0,Math.ceil(len*w*2*16*this.k)]])for(let i=0;i<n;i++){
      const q=i*1.7+e*31+seed*5.3,u=(i+.5)/n,v=((i*.61803+hsh(q,1)*.12)%1)**(e?.86:1),l=(.3+.17*hsh(q,3))*(1.4-.4*this.k),f=e?fondo(q):1,g=mano(u*len,e?v:1)
      const N=e?unit([out[0]*e,.25+.9*Math.max(0,v-.8),out[2]*e]):[0,1,0],d=e?unit([(hsh(q,4)-.5)*.9+N[0]*.35,1,(hsh(q,5)-.5)*.9+N[2]*.35]):unit([hsh(q,4)-.5,.35+.6*hsh(q,6),hsh(q,5)-.5])
      this.rametto(at(u*len,e?w*e*f*g*spalla(v):(v*2-1)*w*.86,e?.08+v*(h-.1):h*(.97+.03*g)+.03*hsh(q,2)),d,N,l,l*.5,FINE[Math.floor(hsh(q,7)*FINE.length)],misto(col,q),e?(.3+.55*v)*(f<.9?.45:1):.7+.3*hsh(q,2),q)
    }
    // What has grown since the last cut stands above the top; the foot is bare wood.
    for(let i=0,n=Math.round(len*5*this.k);i<n;i++){const q=i*2.3+seed*7.7,l=.2+.2*hsh(q,1);this.rametto(at((i+hsh(q,2))/n*len,(hsh(q,3)*2-1)*w*.8,h-.05+.22*l+.06*hsh(q,6)),unit([(hsh(q,4)-.5)*.5,1,(hsh(q,5)-.5)*.5]),unit([out[0]*(hsh(q,7)-.5),.6,out[2]*(hsh(q,7)-.5)]),l,l*.4,FINE[i%FINE.length],[col[0]*1.7,col[1]*1.4,col[2]*.8],1,q)}
    for(const e of [-1,1])for(let i=0,n=Math.round(len*4*this.k);i<n;i++){const q=i*3.1+e*11+seed*4.1,l=.42+.2*hsh(q,1);this.rametto(at((i+hsh(q,2))/n*len,e*w*(.8+.14*hsh(q,3)),l*.36),unit([(hsh(q,4)-.5)*.5,1,(hsh(q,5)-.5)*.5]),unit([out[0]*e,.1,out[2]*e]),l,l*.5,[4,4],col,.35,q)}
  }
  // one point of a surface of its own: kind and place in U (see the fragment shader)
  punta(q,n,u,v,c,open,seme,flex=0){this.p.push(q[0]-this.ox,q[1],q[2]-this.oz);this.n.push(n[0],n[1],n[2]);this.t.push(u,v);this.c.push(c[0],c[1],c[2]);this.i.push(open,flex,seme)}
  // Leaves raked together: a mound that leans, its outline uneven by a hand's width,
  // its foot running out flat into the grass. The surface is the photographed fresh fall
  // of the forest floor (U.x round 40: metres along the surface; info.x: the way from the top to the foot). On it lie single
  // leaves of true size (7 to 13 cm), most of them on the crown and at the rim; they
  // thin out over the lawn within a metre and a half.
  mucchio(x,y,z,r,h,col,seed,ground,n=190){
    if(!this.k)return
    const sacco=r<.3,s=seed*7.31,le=hsh(seed,71)*6.283,cx=Math.cos(le)*r*.26,cz=Math.sin(le)*r*.26,{sin,cos,min,max,round}=Math;h*=sacco?1:1.12
    const fino=this.k>.9,m=sacco?7:r>.75?fino?13:10:fino?10:8,giri=sacco?[0,.5,1]:r>.75?[0,.2,.42,.64,.84,1,1.12]:[0,.3,.62,.88,1.12]
    const orlo=a=>r*(1+(sacco?.3:1)*(.1*sin(2*a+s)+.08*sin(3*a+s*1.7)+.055*sin(5*a+s*2.3)+.035*sin(9*a+s*3.1)))
    const punto=(a,f)=>{const R=orlo(a);return [x+cx*(1-f)+cos(a)*R*f,z+cz*(1-f)+sin(a)*R*f]}
    // (the ground under it: the middle and its rim, straight in between)
    const g0=ground?.(x,z)??y,rim=[];for(let j=0;j<m;j++){const q=punto(j/m*6.28319,1);rim.push(ground?.(q[0],q[1])??y)}
    const sotto=(a,f)=>{const t=((a/6.28319)%1+1)%1*m,j=Math.floor(t);return g0+(rim[j%m]+(rim[(j+1)%m]-rim[j%m])*(t-j)-g0)*min(1,f)}
    const grumi=(q,w)=>.55*sin(q*10.3+s)*sin(w*9.1+s*1.3)+.45*sin(q*19+w*7+s*2.1)*sin(w*21-q*5+s)
    const alto=(a,f)=>{const [q,w]=punto(a,f);return [q,sotto(a,f)+(f>=1?.012-.5*(f-1):h*(1-f)**1.35*(1+1.3*f+.35*f*f)+(sacco?.012:.055)*grumi(q,w)*min(1,(1-f)*3)+.012),w]}
    const verso=(a,f)=>{if(f<.03)return [0,1,0];const g=min(f,.95),A=alto(a-.12,g),B=alto(a+.12,g),C=alto(a,g-.05),D=alto(a,g+.05),e=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],i=[D[0]-C[0],D[1]-C[1],D[2]-C[2]],o=unit([e[2]*i[1]-e[1]*i[2],e[0]*i[2]-e[2]*i[0],e[1]*i[0]-e[0]*i[1]]);return o[1]<0?o.map(v=>-v):o}
    const tinta=col.map(c=>round(255*Math.sqrt(min(1,c)))),seme=round(255*hsh(seed,73)),rete=giri.map(()=>[])
    for(let j=0;j<2*m;j++){let l=0,o=null;const a=j/(2*m)*6.28319;giri.forEach((f,i)=>{const q=alto(a,f);if(o)l+=Math.hypot(q[0]-o[0],q[1]-o[1],q[2]-o[2]);o=q;if((j&1)===(i&1))rete[i].push([q,verso(a,f),l*cos(a),l*sin(a)])})}
    for(let i=0;i<giri.length-1;i++)for(let j=0;j<m;j++)for(const [e,g] of i&1?[[0,0],[1,0],[1,1],[0,1]]:[[1,0],[1,1],[0,1],[0,0]]){const [q,w,c,o]=rete[i+e][(j+g)%m];this.punta(q,w,40+c,o,tinta,round(255*giri[i+e]/1.2),seme)}
    n=round(n*this.k*(sacco?1:.52))
    for(let i=0;i<n;i++){
      const q=i+seed*2.3,a=i*2.39996+seed,t=hsh(q,20),u=hsh(q,21),fuori=!sacco&&t>.68,f=fuori?1:t<.16?.4*Math.sqrt(u):t<.46?.8+.28*u:Math.sqrt(u)
      let [px,py,pz]=alto(a,min(f,1)),N=verso(a,f),l=(.07+.06*hsh(q,3)*hsh(q,6))*(.9+.15*min(1.2,r))
      if(fuori){const e=1.5*u*u+.05;px+=cos(a)*e;pz+=sin(a)*e;py=(ground?.(px,pz)??y)+.02;N=[0,1,0]}
      const o=.5,c=unit([N[0]+(hsh(q,8)-.5)*o,N[1],N[2]+(hsh(q,9)-.5)*o]),b=hsh(q,1)*6.283,t0=cos(b)*c[0]+sin(b)*c[2],d=unit([cos(b)-t0*c[0],-t0*c[1],sin(b)-t0*c[2]])
      // what lies longest in the heap has gone brown, a few fell this morning
      const k=hsh(q,10),e=k<.4?[.2,.115,.05]:k<.82?col:k<.93?[.42,.25,.05]:[.3,.075,.035]
      this.rametto([px,py+.006+.1*l,pz],d,c,l,l*.5,ACERO[0],e.map(v=>v*(.55+.6*hsh(q,5))),fuori?.9:.6+.35*(1-f),q,FOGLIA[i%2],.06)
    }
  }
  // (does this cell draw the heads? then the dome under them is leaf green near by)
  get fiorito(){return this.k>0&&!lite}
  // Chrysanthemums on the dome of real-yard.js: cards with a dozen overlapping heads each
  // (drawn in the fragment shader, U.x from 10), so that the outline is petals; between
  // and under them the lobed leaves.
  fiori(x,y,z,r,h,col,seed){
    if(!this.k||lite)return
    const {sin,cos}=Math,n=Math.ceil((5*r*h+1.9*r*r)/.0205*this.k),L=.094,alto=c=>y+h*(c>0?.4+.6*c**.8:.4+1.1*c)
    for(let i=0;i<n;i++){
      const q=i+seed*3.7,c=1-(i+.4)/n*1.37,s=Math.sqrt(Math.max(0,1-c*c)),a=i*2.39996+seed*1.3,e=1.01+.05*hsh(q,1)+.05*sin(3*a+seed)
      const N=unit([cos(a)*s/r+(hsh(q,2)-.5)*1.1,(c+.12)/h,sin(a)*s/r+(hsh(q,3)-.5)*1.1]),b=hsh(q,4)*6.283,A=unit([-sin(a)*N[1],0,cos(a)*N[1]]),B=[N[1]*A[2]-N[2]*A[1],N[2]*A[0]-N[0]*A[2],N[0]*A[1]-N[1]*A[0]]
      const k=.86+.24*hsh(q,5),t=col.map(v=>Math.round(255*Math.sqrt(Math.min(1,v*k)))),open=Math.round(255*(.34+.66*Math.min(1,Math.max(0,c+.36)/.8))),o=[x+cos(a)*s*r*e,alto(c)+.004+.012*hsh(q,6),z+sin(a)*s*r*e]
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const U=(u*cos(b)-v*sin(b))*L,V=(u*sin(b)+v*cos(b))*L;this.punta([o[0]+A[0]*U+B[0]*V,o[1]+A[1]*U+B[1]*V,o[2]+A[2]*U+B[2]*V],N,12.2+2.2*u,2.2*v,t,open,Math.round(255*hsh(q,7)))}
    }
    for(let i=0,m=Math.ceil(n*.22);i<m;i++){
      const q=i*1.9+seed*5.1,basso=i<m*.66,c=basso?.06-.4*hsh(q,1):.9*hsh(q,1),s=Math.sqrt(1-c*c),a=i*2.39996+seed,N=unit([cos(a)*s+(hsh(q,2)-.5)*.8,c+(basso?.75:.25),sin(a)*s+(hsh(q,3)-.5)*.8]),b=hsh(q,4)*6.283,t0=cos(b)*N[0]+sin(b)*N[2]
      this.rametto([x+cos(a)*s*r*1.05,Math.max(y+.015,alto(c)),z+sin(a)*s*r*1.05],unit([cos(b)-t0*N[0],-t0*N[1],sin(b)-t0*N[2]]),N,.07,.035,ACERO[0],[.045,.085,.028].map(v=>v*(.7+.7*hsh(q,5))),basso?.5:.85,q,FOGLIA[i%2],.2)
    }
  }
  // Maiden grass gone to straw, h high: blades a finger wide that rise from one tuft and bend
  // over, each with its pale midrib (U.x round 17), above them culms with feather plumes that
  // all nod to one side (U.x round 21). The farther from the root, the more the wind moves them.
  miscanto(x,y,z,h,seed){
    if(!this.k)return
    const {sin,cos,sqrt,round,min}=Math,piega=hsh(seed,81)*6.283,colori=[[.44,.31,.125],[.5,.38,.17],[.36,.25,.095],[.3,.29,.1],[.27,.15,.06]]
    // a ribbon that leaves the tuft at angle a, bent by b over its length l; giro turns it round its own axis
    const nastro=(o,a,t0,b,l,largo,kind,c,giro,chiaro,flex,seme)=>{
      const m=largo.length-1,ca=cos(a),sa=sin(a),R=[];let r=0,q=0,o1=o
      for(let i=0;i<=m;i++){
        const t=i/m,th=t0+b*t**1.25,T_=[ca*sin(th),cos(th),sa*sin(th)],U=[ca*cos(th),-sin(th),sa*cos(th)],S=[-sa*cos(giro)+U[0]*sin(giro),U[1]*sin(giro),ca*cos(giro)+U[2]*sin(giro)],w=largo[i]
        const n=[-U[0]*cos(giro)-sa*sin(giro),-U[1]*cos(giro),-U[2]*cos(giro)+ca*sin(giro)],p=[o[0]+ca*r,o[1]+q,o[2]+sa*r]
        o1=p;R.push([[p[0]-S[0]*w,p[1]-S[1]*w,p[2]-S[2]*w],[p[0]+S[0]*w,p[1]+S[1]*w,p[2]+S[2]*w],n[1]<0?n.map(v=>-v):n,t]);r+=sin(th)*l/m;q+=cos(th)*l/m
      }
      const e=t=>round(255*(chiaro[0]+(chiaro[1]-chiaro[0])*t)),f=t=>round(255*(flex[0]+(flex[1]-flex[0])*t))
      for(let i=0;i<m;i++){const [A,B,n,t]=R[i],[D,E,k,w]=R[i+1];this.punta(A,n,kind-1,t,c,e(t),seme,f(t));this.punta(B,n,kind+1,t,c,e(t),seme,f(t));this.punta(E,k,kind+1,w,c,e(w),seme,f(w));this.punta(D,k,kind-1,w,c,e(w),seme,f(w))}
      return o1
    }
    const tinta=(c,q)=>{const k=.72+.5*hsh(q,82);return c.map(v=>round(255*sqrt(min(1,v*k))))}
    for(let i=0,n=round((40+27*min(1,h))*this.k);i<n;i++){
      const q=i+seed*5.9,a=i*2.39996+seed,f=sqrt((i+.5)/n),l=h*(.62+.5*hsh(q,1)),w=.005+.0038*hsh(q,2)
      nastro([x+cos(a)*.1*h*f,y-.02,z+sin(a)*.1*h*f],a+(hsh(q,3)-.5)*.9,.04+.3*f*hsh(q,4),.3+2.5*(.25+.75*f)*hsh(q,5)**.8,l,f>.62?[w*.85,w,w*1.05,w*.85,w*.5,.0005]:f>.3?[w*.85,w*1.05,w*.95,w*.55,.0005]:[w*.85,w,w*.75,.0005],17,tinta(colori[hsh(q,6)*5|0],q),(hsh(q,7)-.5)*2.2,[.16+.2*f,1],[0,.62],round(255*hsh(q,8)))
    }
    for(let i=0,n=round((7+12*min(1,h))*this.k);i<n;i++){
      const q=i+seed*8.3+400,a=i*2.39996+seed*2,l=h*(1.02+.34*hsh(q,1)),t0=.03+.17*hsh(q,2),b=.05+.2*hsh(q,3),c=tinta(hsh(q,4)<.7?[.4,.3,.17]:[.31,.2,.115],q),s=round(255*hsh(q,5)),L=(.15+.1*hsh(q,6))*(.55+.45*min(1.2,h)),W=L*(.15+.06*hsh(q,7))
      const o=nastro([x+cos(a)*.06*h,y,z+sin(a)*.06*h],a,t0,b,l,[.0021,.0018,.0014],17,tinta([.4,.27,.11],q),1.2,[.3,1],[0,.6],s),e=piega+(hsh(q,8)-.5)*1.3
      for(const g of [.35,1.75])nastro(o,e,t0+b*.6,.75+.95*hsh(q,9),L,[W,W,W],21,c,g,[1,1],[.6,.95],s)
    }
  }
  geometry(){
    const n=this.p.length/12;if(!n)return null
    const g=new T.BufferGeometry(),ix=new Uint32Array(n*6),nn=new Int8Array(n*16),cc=new Uint8Array(n*16),ii=new Uint8Array(n*16)
    // Plain loops: with map() and from() these two lines held the loading page up for half a second.
    for(let i=0,k=0;i<n*4;i+=4){ix[k++]=i;ix[k++]=i+1;ix[k++]=i+2;ix[k++]=i;ix[k++]=i+2;ix[k++]=i+3}
    // (four bytes a corner though three are used: neither Metal nor Direct3D reads three, the driver would make a copy of every hedge)
    for(let i=0,j=0,N=this.n,c=this.c,q=this.i;j<nn.length;i+=3,j+=4)for(let k=0;k<3;k++){nn[j+k]=Math.round(N[i+k]*127);cc[j+k]=c[i+k];ii[j+k]=q[i+k]}
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('normal',new T.BufferAttribute(nn,4,true))
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(this.t),2));g.setAttribute('leaf',new T.BufferAttribute(cc,4,true));g.setAttribute('info',new T.BufferAttribute(ii,4,true))
    g.setIndex(new T.BufferAttribute(ix,1));g.computeBoundingSphere();g.boundingSphere.radius+=.3
    this.p=this.n=this.t=this.c=this.i=null;g.userData.sola=true // (nobody else has these lists: frei.js)
    return g
  }
}

const vertex=/*glsl*/`
attribute vec3 leaf,info;
uniform sampler2D fields;
uniform float clock;
uniform vec4 windGust;
uniform vec2 windPath;
uniform vec3 playerPos;
${ventoGLSL}${cambioVertex}
varying vec3 P,N,Ct,I;
varying vec2 U;
void main(){
  vec3 w=(modelMatrix*vec4(position,1.)).xyz;
  // [vento] the gusts of the grass and the crowns; a clipped hedge is stiff, its shoots are not
  w+=.42*ventoShrub(w.xz,info.y,info.z);
  P=w;N=normal;U=uv;Ct=leaf*leaf;I=info;vCambio=cambia(w);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const fragment=common+/*glsl*/`
uniform sampler2D foglie;
uniform highp sampler2DArray groundMap,groundNormal;
uniform float rain,groundReady,groundGain[10];
varying vec3 P,N,Ct,I;
varying vec2 U;
${cambioFragment}
// What the light needs to know of a leaf, a straw or a heap: colour, where its shadow is asked for (scarto off the surface, on the side of verso), the normal for the light of the sky, how much
// of that arrives, what the sun does to the colour and what it adds as gloss. One lamp at the end of main() for all three: every place that asks for light is written out by Apple's compiler
// with the whole reading of the sun maps, 35,000 letters each time.
vec3 tinta,verso,scarto,ombra,chiaro;float resta,lustro;
// The surface of a heap of raked leaves: two scans of fallen leaves at their true size, relief
// from their normals, dark where a gap goes down; at the foot the ground shows between the last ones.
void mucchio(){
  float f=I.x*1.2,ready=step(.5,groundReady);
  vec2 q=vec2(U.x-40.,U.y)*.56+I.z*vec2(7.3,3.1);
  vec4 s=texture(groundMap,vec3(q,1.),-.6);
  vec3 g=vec3(texture(groundNormal,vec3(q,1.),-.6).xy*2.-1.,0.);
#ifndef LEGGERO
  vec2 q2=vec2(-q.y,q.x)*1.09+.37;
  vec4 s2=texture(groundMap,vec3(q2,7.),-.6);float w=smoothstep(-.12,.12,s2.a-s.a+.45*(texture2D(fields,P.xz*.9+I.z).g-.52));
  vec2 g2=texture(groundNormal,vec3(q2,7.),-.6).xy*2.-1.;
  s.rgb*=groundGain[1];s=mix(s,vec4(s2.rgb*groundGain[7]*vec3(1.12,1.,.86),s2.a),w);g=mix(g,vec3(g2.y,-g2.x,0.),w);
#else
  s.rgb*=groundGain[1];
#endif
  float y=dot(s.rgb,vec3(.3,.59,.11));
  // the leaves of this tree: its colour, not the one of the forest in the scan
  vec3 hue=Ct/max(.02,dot(Ct,vec3(.3,.59,.11)));
  vec3 c=mix(Ct*(.6+.8*texture2D(fields,P.xz*3.).r),mix(s.rgb,y*hue*mix(1.,1.25,smoothstep(.1,.3,y)),.45),ready);
  float h=mix(texture2D(fields,P.xz*5.).g,s.a,ready);
  if(f>.8&&h<.25+(f-.8)*2.1)discard;
  c*=.42+.8*smoothstep(.12,.7,h);
  float wet=max(rain,.6*mistLift);c*=1.-.34*wet;
  vec3 n=normalize(N),nl=normalize(n+vec3(g.x,0.,g.y)*1.15*ready);
  float snow=snowCover*smoothstep(.5,.8,nl.y+.25*(h-.5));c=mix(c,vec3(.8,.83,.88),snow);
  float ndl=dot(nl,sun);
  vec3 V=safeNorm(cameraPosition-P),H=safeNorm(V+sun);
  tinta=c;verso=n;scarto=n*.03;ombra=nl;resta=mix(1.,.66,sat(f))*(.55+.6*smoothstep(.1,.6,h));chiaro=vec3(sat(ndl)+.1*sat(.4-ndl));
  lustro=sat(ndl)*(.012+.1*wet)*pow(sat(dot(nl,H)),mix(9.,60.,wet))*(1.-snow);
}
// Heads of a chrysanthemum, 4 cm each, one over the other on a round card: z in heads from
// its middle. Returns shade, height within the head and share of the yellow heart; x below 0: air.
vec4 fiore(vec2 z,float s,float calmo,out vec2 rilievo){
  float top=-1.;vec4 r=vec4(-1.);rilievo=vec2(0.);vec2 c=floor(z);
#ifndef LEGGERO
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 e=c+vec2(i,j);float a=fract(sin(dot(e,vec2(12.9898,78.233))+s*311.)*43758.5453),b=fract(a*57.31);
    vec2 m=e+.5+.6*(vec2(b,fract(a*91.7))-.5);if(a<top||dot(m,m)>2.5)continue;
    vec2 o=z-m;float d=length(o)/(.52+.17*b),w=atan(o.y,o.x)*8.+a*40.,fuori=mix(abs(sin(w)),.62,calmo),dentro=mix(abs(cos(w+a*3.)),.62,calmo);
    if(d<.74+.26*fuori){
      float p=d>.62+.12*dentro?fuori:dentro;top=a;rilievo=o*(d<.3?-.6:1.);
      r=vec4((.55+.55*a)*mix(.62,1.12,smoothstep(.05,.7,p))*mix(.72,1.05,smoothstep(.22,.75,d)),a,smoothstep(.27,.2,d),1.);
    }
  }
#endif
  return r;
}
// Straw and plumes of the maiden grass: a pale midrib, streaks along the blade; the plume is
// silky fingers that part from one axis and end in hairs. Farther off it is one soft shape.
void miscanto(){
  float s=I.z,open=I.x,piuma=step(19.,U.x),u=U.x-mix(17.,21.,piuma),v=U.y,a=abs(u),px=fwidth(U.x);
  vec3 c;float dietro;
  if(piuma>.5){
    float w=.07+.86*pow(v,.62)*(1.-.22*v),k=floor((u/w*.5+.5)*9.),m=(k+.5)/9.*2.-1.,r=fract(sin(k*12.9898+s*311.)*43758.5453),d=abs(u/w-m)*w;
    float lunga=.58+.3*r+.12*(1.-abs(m)),dita=.105*pow(sat((lunga-v)/.42),.65)*(.65+.7*texture2D(fields,vec2(v*1.7+s,k*.13+s*3.)).r)*(.8+.8*abs(fract(v*34.+r)-.5));
    float sagoma=.6*w*(1.-smoothstep(.5,1.,v));
    if(v>lunga||(px>.2?a>sagoma:abs(m)>1.||d>dita))discard;
    c=Ct*(.74+.5*r)*mix(.86,1.16,v);dietro=.85;
  }else{
    float riga=texture2D(fields,vec2(u*.17+s*7.,v*.35+s*3.)).g;
    c=Ct*(.62+.76*riga);c=mix(c,vec3(.16,.17,.05)*(.7+.6*s),smoothstep(.42,.05,v)*step(.45,s)*.7);
    c=mix(c,vec3(.6,.53,.36),(1.-smoothstep(.1,.3,a))*(1.-smoothstep(.15,.6,px))*.55);dietro=.4;
  }
  float wet=max(rain,.6*mistLift);c*=1.-.34*wet;
  vec3 V=normalize(cameraPosition-P),n=normalize(N);if(dot(n,V)<0.)n=-n;
  float snow=snowCover*smoothstep(.25,.7,n.y)*(.4+.6*open)*.8;c=mix(c,vec3(.8,.83,.88),snow);
  float ndl=dot(n,sun),back=sat(dot(-V,sun)*.5+.5);
  vec3 H=safeNorm(V+sun);
  tinta=c;verso=n;scarto=vec3(0.,.04,0.);ombra=normalize(n+vec3(0.,.6,0.));resta=.22+.78*open;chiaro=vec3((.12+.88*open)*(sat(ndl)*.85+.06+dietro*(.3*sat(-ndl)+.5*back*back)*(1.-.7*snow)));
  lustro=open*(.03+.12*wet)*pow(sat(dot(n,H)),mix(14.,50.,wet))*(1.-piuma)*(1.-snow);
}
void foglia(){
  vec2 uf=fwidth(U);vec3 Px=dFdx(P),Py=dFdy(P);vec2 Ux=dFdx(U),Uy=dFdy(U);
  vec4 a=texture2D(foglie,U,-1.1);
  // small mips thin the leaves out: lower the cut with them, or bushes go bald
  vec2 px=U*vec2(4096.,2560.),dx=dFdx(px),dy=dFdy(px);
  float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))-1.1);
  vec4 fi=vec4(-1.);vec2 ril=vec2(0.);bool mum=U.x>9.;
  if(mum){fi=fiore(U-vec2(12.2,0.),I.z,smoothstep(.03,.085,max(uf.x,uf.y)),ril);if(fi.x<0.)discard;a=vec4(.5,.5,0.,1.);}
  else if(a.a<mix(.46,.24,sat(lod*.25)))discard;
  vec3 n=normalize(N),V=normalize(cameraPosition-P);
  float wood=smoothstep(.5,.62,a.b),open=I.x;
  // each leaf its own shade, a few turned early
  vec3 c=Ct*(.55+.9*a.r)*2.*a.g;
  c=mix(c,c*vec3(1.5,.85,.5),smoothstep(.78,.9,a.r)*.6);
  c=mix(c,vec3(.1,.08,.065)*(.5+a.g),wood);
  if(mum){
    float lontano=smoothstep(.35,1.1,max(uf.x,uf.y));
    c=Ct*mix(fi.x,.82,lontano)*(.88+.24*fract(fi.y*7.7));c=mix(c,vec3(.36,.22,.025)*(.6+.8*fract(fi.y*31.+a.r)),fi.z*(1.-lontano)*.9);
  }
  float wet=max(rain,.6*mistLift);c*=1.-.28*wet;
  vec3 nl=normalize(n+(vec3(a.r,fract(a.r*7.3+a.g),fract(a.r*13.7+a.g*3.))-.5)*1.1);
  if(mum){float det=Ux.x*Uy.y-Ux.y*Uy.x;vec3 Tt=(Px*Uy.y-Py*Ux.y)*sign(det),Bt=(Py*Ux.x-Px*Uy.x)*sign(det);nl=normalize(n+safeNorm(Tt)*ril.x*1.5+safeNorm(Bt)*ril.y*1.5+(vec3(fi.y,fract(fi.y*7.3),fract(fi.y*13.7))-.5)*.35);}
  // it lies on the leaves that face up; those of a creeper hang and shed it
  float snow=snowCover*smoothstep(.52,.72,nl.y*.45+n.y*.6+.34*(I.z-.5))*(.45+.55*open);
  c=mix(c,vec3(.8,.83,.88),snow);
  // sun through the bush itself, as in the crowns of the trees: how open the
  // leaf stands and to which side; leaves glow when the sun is behind them
  float sv=sat(open+3.*open*(1.-open)*dot(n,sun)),ndl=dot(nl,sun),back=sat(dot(-V,sun)*.5+.5);
  vec3 hue=min(c/max(.02,dot(c,vec3(.3,.59,.11))),vec3(2.4));
  chiaro=sv*(.25+.65*sat(ndl)+mix(vec3(1.),hue,.7)*(1.-wood)*(1.-.7*snow)*(.08+.16*sat(-ndl)+.32*back*back));
  // the smooth leaves of privet and yew catch the sun one by one
  float lume=pow(sat(dot(nl,safeNorm(sun+V))),26.);
  tinta=c;verso=n;scarto=n*.06;ombra=n;resta=(.3+.7*open)*(.8+.5*a.g);lustro=sv*lume*.05*(1.-wood)*(1.-snow);
}
void main(){
  cambia();
  if(U.x>30.)mucchio();else if(U.x>15.)miscanto();else foglia();
  float sh=passId>.5?1.:surfaceLight(P+scarto,verso);
  gl_FragColor=vec4(aerial(tinta*(ambientLight(ombra,P)*resta+keyLight*sh*chiaro)+keyLight*sh*lustro,P),1.);
}`

// the mesh of one near cell, a child of the cell's near mesh; the gusts travel
// over the shrubs as over the grass (prato.js), advanced once per frame
let stoffa=null
export function siepeMesh(S,u){
  const g=S?.geometry();if(!g)return null
  if(stoffa?.u!==u){const m=siepiMaterial(u);let ora=0;stoffa={u,m,vento(){const t=u.clock.value,w=u.windGust.value,dt=Math.min(.1,t-ora);ora=t;if(!(dt>0))return
    const p=m.uniforms.windPath.value,v=dt*(2.5+1.2*w.z);p.x+=w.x*v;p.y+=w.y*v;m.uniformsNeedUpdate=true}}}
  const v=new T.Mesh(g,stoffa.m);v.name='Shrubs and hedges';v.layers.set(7);v.onBeforeRender=stoffa.vento;return v // main camera only: the core throws the shadow
}
export function siepiMaterial(u){
  u.windGust??={value:new T.Vector4(.887,.462,3.2,0)};groundUniforms(u) // (the scans of the forest floor, for the heaps)
  return new T.ShaderMaterial({name:'Real buildings / shrubs and hedges',vertexShader:vertex,fragmentShader:fragment,uniforms:{...u,trapasso,portata,foglie:foliageMaps().foglie,windPath:{value:new T.Vector2()}},side:T.DoubleSide})
}
