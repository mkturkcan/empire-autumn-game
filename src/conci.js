// Conci • the stones of a parapet, laid one by one the way a mason lays them:
// the row that lags behind gets the next stone, now and then one goes through two
// rows, no joint stands over another, the beds rise and fall a little. Then the
// coping, whole blocks with open joints, no two equally high; one in thirty has
// been pushed out of line, one in ninety is gone. Drawn by sassi.js as real stones
// in front of the core that muretti.js builds. Where a wall runs is surveyed
// (rails.js, luoghi-dati.js), its masonry is STYLED after photographs.
// No DOM, no three: a record is what sassi.js draws, 20 numbers a stone.
import {real,roadPoint,RAIL} from './route.js'
import {muro} from './luoghi-dati.js'
import {suolo} from './suolo.js'
import {rich} from './leggero.js'

const {min,max,abs,floor,hypot,sin,cos,round}=Math
// H height of the wall below its coping, n rows, w shortest and longest stone,
// gap half a joint, out how far a face may stand proud, two: share of stones
// through two rows, cope: length and height of the coping stones, tone: spread
const STILE={
  // granite and gneiss rubble in mortar, 1922
  ny218:{H:.72,n:4,w:[.14,.62],gap:.006,out:.05,two:.24,cope:[.4,1.4,.135,.18],tone:1},
  // the anorthosite they blasted out of the road itself, 1930s
  whiteface:{H:.5,n:3,w:[.18,.78],gap:.008,out:.07,two:.3,cope:[.5,1.3,.13,.23],tone:.8},
  ny23a:{H:.72,n:7,w:[.16,.66],gap:.004,out:.03,two:.22,cope:[.6,1.3,.1,.14],tone:.9},
  ny86:{H:.72,n:3,w:[.36,.82],gap:.005,out:.028,two:0,cope:[.8,1.4,.15,.17],tone:.5}
}[real?.id]
// The strong Mac shows every joint: its rubble is sorted as a mason sorts it, the big ones below (grow: how much higher the lowest row is than the
// middle one, and how much lower the topmost), and sizes that differ by four.
if(rich&&STILE)Object.assign(STILE,{ny23a:{n:6,w:[.15,.74],gap:-.004,out:.034,two:.3,grow:.42},ny218:{gap:0,grow:.26},whiteface:{gap:0,grow:.2}}[real.id])
export const INNER=RAIL-.22,OUTER=RAIL+.32,HEIGHT=STILE?.H??.72
// the faces of the stones stand about here, the core lies behind them
export const RECESS=.01,FRONT=.09
const random=seed=>{let a=seed>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
// six tones of the same quarry: black gneiss, grey, grey, pinkish, pale, almost white
const TONES=[.56,.74,.86,1,1.2,1.5],toneOf=v=>TONES[v<.12?0:v<.32?1:v<.56?2:v<.78?3:v<.93?4:5]
export const STEP=8 // metres of road in a bin

// [kind, d0, d1, y0, y1, side, own number, turn, tone] kind 0 face, 1 coping, 2 end,
// 3 a pinning: the splinter a mason drives into the gap where stones meet, 4 the mortar
// between two coping stones
let laid=null
const runs=[]
function lay(){
  if(laid)return laid
  laid=new Map()
  if(!STILE)return laid
  const {H,n,w,two,cope,tone,grow=0}=STILE,put=q=>{const k=floor((q[1]+q[2])/2/STEP);let l=laid.get(k);if(!l)laid.set(k,l=[]);l.push(q)}
  for(const s of [-1,1])for(let d=0;d+2<=real.length;){
    if(!muro(d,s)){d+=2;continue}
    const a=d;while(d+2<=real.length&&muro(d,s))d+=2
    const tetto=[];runs.push([a,d,s,tetto]) // (tetto: its coping stones, one after the other)
    const b=d,rnd=random(a*31+s*7+5),tint=()=>1+(toneOf(rnd())-1)*tone
    const bed=(k,x)=>k<=0?-.12:k>=n?H:H*(k/n*(1+grow*(1-k/n))+.2/n*(1+grow*(1-2*k/n))*(sin(x*.71+k*3.7+s*2)*.6+sin(x*1.93+k*8.1)*.4))
    const next=new Float64Array(n).fill(a),last=Array(n).fill(null)
    for(;;){
      let k=0;for(let i=1;i<n;i++)if(next[i]<next[k])k=i
      let x=next[k],lo=k,m=1;if(x>=b-.02)break
      if(rnd()<two){
        const o=k>0&&(rnd()<.5||k===n-1)?k-1:k+1
        if(o<n&&next[o]-x<.09){lo=min(k,o);m=2;x=next[o];if(last[k])last[k][2]=x}
      }
      let l=(w[0]+(w[1]-w[0])*rnd()**1.5)*(grow?1.2-.5*k/n:1);if(m===2)l=max(l*.9,.24)
      let e=x+l
      for(const o of [lo-1,lo+m])if(o>=0&&o<n&&abs(next[o]-e)<.055)e=next[o]+.075
      if(b-e<w[0])e=b
      const c=(x+e)/2,q=[0,x,e,bed(lo,c),bed(lo+m,c),s,rnd(),floor(rnd()*4),tint()]
      put(q)
      if(e<b&&rnd()<.42){const s0=.035+.05*rnd(),y=bed(rnd()<.5?lo:lo+m,e);if(y>.03&&y<H-.03)put([3,e-s0*(.6+rnd()),e+s0*(.6+rnd()),y-s0*.7,y+s0*.7,s,rnd(),floor(rnd()*4),tint()])}
      for(let i=lo;i<lo+m;i++){next[i]=e;last[i]=q}
    }
    for(let x=a;x<b-.02;){
      let e=x+cope[0]+(cope[1]-cope[0])*rnd()**1.25;if(b-e<cope[0])e=b
      const h=cope[2]+(cope[3]-cope[2])*rnd()**1.4,crack=e-x>.75&&rnd()<.09?x+(e-x)*(.3+.4*rnd()):0
      {
        // (one in eleven of the long ones has cracked through, its halves have settled apart;
        // none is missing: the core would show as a smooth box)
        const own=rnd(),t=floor(rnd()*4),c=tint();tetto.push([x,e,H+h,own])
        if(crack){put([1,x,crack-.006,H-.012,H+h,s,own,t,c]);put([1,crack+.006,e,H-.016,H+h-.006,s,(own+.37)%1,t,c])}else put([1,x,e,H-.01,H+h,s,own,t,c])
        if(e<b-.1)put([4,e-.055-.03*rnd(),e+.055+.03*rnd(),H-.03,H+h*(.6+.25*rnd()),s,rnd(),0,1])
      }
      x=e
    }
    // the ends are faced too
    for(const [x,o] of [[a,-1],[b,1]])for(let k=0;k<n;k++){
      const cut=.2+.6*rnd(),two=rnd()<.7
      for(const [u,v] of two?[[0,cut],[cut,1]]:[[0,1]])put([2,x,x,bed(k,x),bed(k+1,x),s,rnd(),floor(rnd()*4),tint(),u,v,o])
    }
  }
  return laid
}
// all stones and the runs of wall they stand in, for the picture of them (stampa.js)
export const posati=()=>({laid:lay(),runs})
// [bin, x, z] of every bin that has stones; empty where the road has no such wall
let all=null
export const bins=()=>all??=STILE?[...lay().keys()].map(k=>{const p=roadPoint((k+.5)*STEP,0,0);return [k,p.x,p.z]}):[]

// What the wind and the plough have pushed against the wall on the road side: a low
// bank of earth, sand and leaves in the angle, here a finger high, there a hand.
// Rows of five points every quarter metre: x,y,z, height, how far out, normal x,z.
const AWAY=[-.03,.06,.17,.33,.55],DOWN=[1,.7,.33,.09,-.12]
export function piede(k){
  lay();const v=[],ix=[],x0=k*STEP
  for(const [a,b,s] of runs){
    const from=max(a,x0),to=min(b,x0+STEP);if(to-from<.2)continue
    const n=round((to-from)/.25),base=v.length/8
    for(let i=0;i<=n;i++){
      const d=from+(to-from)*i/n,q=.5+.5*sin(d*.83+s*2)*.6+.5*sin(d*2.17+1.3*s)*.4,e=min(1,min(d-a,b-d)*2+.15),t=(.025+.12*q*q)*e,w=(.55+.75*(.5+.5*sin(d*1.31+4*s)))*(.6+.4*e)
      const c=roadPoint(d,s*INNER,0),h=roadPoint(d,s*(INNER-1),0),X=h.x-c.x,Z=h.z-c.z,L=1/hypot(X,Z)
      const g=(u)=>{const x=c.x+X*L*u,z=c.z+Z*L*u,y=suolo(x,z);return y>-1e8&&abs(y-c.y)<.6?y:c.y+(h.y-c.y)*u},g0=g(.12),g1=g(.55*w)
      for(let j=0;j<5;j++){
        const u=AWAY[j]*w,m=j?(DOWN[j-1]-DOWN[j])/(AWAY[j]-AWAY[j-1])*t/w:.4
        v.push(c.x+X*L*u,g0+(g1-g0)*max(0,min(1,(u-.12)/max(.05,.55*w-.12)))+DOWN[j]*t,c.z+Z*L*u,DOWN[j]*t,j/4,X*L*m,Z*L*m,d)
      }
    }
    for(let i=0;i<n;i++)for(let j=0;j<4;j++){const p=base+i*5+j,q=p+5;s<0?ix.push(p,p+1,q,q,p+1,q+1):ix.push(p,q,p+1,q,q+1,p+1)}
  }
  return ix.length?{v:new Float32Array(v),ix:new Uint16Array(ix)}:null
}

// The snow on the coping: one soft cover over all its stones, not a lid on each. It creeps over the edge, lies thick on one stretch and is blown thin on the
// next, sinks a little over the joints; here and there a piece has slid off. Rows of thirteen points every eighth of a metre:
// x,y,z, metres over the stone, 2 + four times how thick it lies in this row, x and z of the normal.
const ACROSS=[-.94,-1,-.975,-.9,-.74,-.42,0,.42,.74,.9,.975,1,.94],R=ACROSS.length,DOME=ACROSS.map((u,j)=>j===0||j===R-1?0:abs(u)===1?.14:(1-abs(u)**2.6)**.5)
const sorte=(i,k)=>{const v=sin(i*127.1+k*311.7)*43758.5453;return v-floor(v)},soft=(x,k)=>{const i=floor(x),f=x-i,u=f*f*(3-2*f);return sorte(i,k)*(1-u)+sorte(i+1,k)*u}
export function coltre(k){
  lay();const v=[],ix=[[],[],[]],x0=k*STEP,N=16,from=x0-1
  for(const [a,b,s,tetto] of runs){
    const lo=max(a,x0),hi=min(b,x0+STEP);if(hi-lo<.2)continue
    // the stones under it, every sixteenth of a metre: front edge, back edge, top (as conci lays them)
    const n=(STEP+2)*N,f=[new Float64Array(n),new Float64Array(n),new Float64Array(n)],J=(h,i)=>{const v=sin(h*917.3+i*78.233)*43758.5453;return v-floor(v)-.5}
    for(let i=0,q=0;i<n;i++){
      const d=max(a+.01,min(b-.01,from+i/N));while(q<tetto.length-1&&tetto[q][1]<d)q++
      const [d0,d1,top,own]=tetto[q],loose=J(own,1)>.467,t=(d-(d0+d1)/2)*(s>0?-1:1),l=(INNER+OUTER)/2+.03*J(own,7)+(loose?-.06*J(own,8):0)-t*(loose?.12:.022)*J(own,2),deep=(OUTER-INNER+.1+.05*J(own,6))/2
      f[0][i]=l-deep;f[1][i]=l+deep;f[2][i]=top+t*(J(own,9)>.41?.075:.014)*J(own,3)
    }
    const mild=(q,r)=>{for(let w=0;w<2;w++){const o=new Float64Array(n);for(let i=0;i<n;i++){let z=0;for(let j=-r;j<=r;j++)z+=q[max(0,min(n-1,i+j))];o[i]=z/(2*r+1)}q=o}return q}
    const most=(q,r,w)=>q.map((_,i)=>{let z=q[i];for(let j=-r;j<=r;j++){const e=q[max(0,min(n-1,i+j))];if((e-z)*w>0)z=e}return z}) // (the foremost edge within a hand of each place: where one stone stands back behind the next, snow bridges the corner)
    const front=mild(most(f[0],2,-1),2),back=mild(most(f[1],2,1),2),near_=mild(most(f[2],1,1),1),wide=mild(f[2],5),at=(q,d)=>{const x=max(0,min(n-1.001,(d-from)*N)),i=floor(x);return q[i]+(q[i+1]-q[i])*(x-i)}
    const rows=round((hi-lo)*12),P=[],G=[]
    for(let i=-1;i<=rows+1;i++){
      const d=lo+i/12,g=max(a,min(b,d)),e=min(1,max(0,min(g-a,b-g)/.18)),end=(1-(1-e)**2)**.5,z=s*17.3+a
      // where the wind takes it, and the pieces that slid off
      const bare=max(0,min(1,(soft(d*.27+z,1)-.56)*4.5)),c=floor(d/5),m=(c+.2+.6*sorte(c,s+7))*5,w=.12+.2*sorte(c,s+8),gone=sorte(c,s+9)<.16?max(0,min(1,(abs(d-m)-w)/.09)):1,lies=end*(.25+.75*gone*gone*(3-2*gone))
      const thick=(.078+.05*soft(d*.41+z,2)+.018*(soft(d*1.7+z,3)-.5)+.02*(soft(d*4.3+z,11)-.5))*(1-.42*bare)*lies,c0=roadPoint(d,0,0),h=roadPoint(d,s,0),X=h.x-c0.x,Z=h.z-c0.z,lee=X*.887+Z*.462,lean=.42*lee+.3*(soft(d*.19+z,4)-.5) // (lee: 1 the storm came over the road and fell behind the wall, -1 the other way; neve.js, BUFERA)
      const creep=.03+.03*(soft(d*.83+z,5)-.5)+.022*(soft(d*2.7+z,6)-.5)+.026*(soft(d*5.9+z,12)-.5),A=at(front,g)-creep+.08*bare*max(.2,lee)*(1-.5*soft(d*1.3+z,7))+.05*(1-gone),B=at(back,g)+.014+.03*(soft(d*.71+z,8)-.5)-.08*bare*max(.2,-lee),y=at(near_,g),Y=max(at(wide,g),y-.012),drop=.05+.03*soft(d*1.9+z,9)**2+.012*(soft(d*5.1+z,10)-.5);G.push(2+4*thick)
      for(let j=0;j<R;j++){const u=ACROSS[j],q=DOME[j],l=A+(B-A)*(u+1)/2,r=q*q,over=j===0||j===R-1?-drop:(Y-y)*r+thick*q*max(.45,1+lean*u);P.push(c0.x+X*l,roadPoint(d,s*l,0).y+y+over,c0.z+Z*l,over)}
    }
    const base=v.length/7,p=(i,j)=>4*((i+1)*R+j)
    for(let i=0;i<=rows;i++)for(let j=0;j<R;j++){
      const o=p(i,j),c=p(i-1,j),q=p(i+1,j),l=p(i,max(0,j-1)),r=p(i,min(R-1,j+1)),ax=P[q]-P[c],ay=P[q+1]-P[c+1],az=P[q+2]-P[c+2],bx=P[r]-P[l],by=P[r+1]-P[l+1],bz=P[r+2]-P[l+2]
      let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;const L=(s>0?-1:1)/(hypot(nx,ny,nz)||1);nx*=L;ny*=L;nz*=L
      v.push(P[o],P[o+1],P[o+2],P[o+3],G[i+1],nx,nz)
    }
    // three lists: every row, every second, every fourth with half the points across
    for(const [w,step,cols] of [[0,1,ACROSS.map((_,j)=>j)],[1,2,ACROSS.map((_,j)=>j)],[2,4,[1,3,5,7,9,11]]])for(let i=0;i<rows;i+=step)for(let j=0;j<cols.length-1;j++){const p=base+i*R+cols[j],r=base+i*R+cols[j+1],q=p+step*R,t=r+step*R;s>0?ix[w].push(p,r,q,q,r,t):ix[w].push(p,q,r,q,t,r)}
  }
  return v.length?{v:new Float32Array(v),ix:ix.map(l=>new Uint16Array(l))}:null
}

// The records of one bin. face, cope: the shapes to use, [layer, box]; box is
// [low, high] of the shape along its x, y, z.
const X=[0,0,0],Y=[0,0,0],Z=[0,0,0],cross=(a,b,o)=>{o[0]=a[1]*b[2]-a[2]*b[1];o[1]=a[2]*b[0]-a[0]*b[2];o[2]=a[0]*b[1]-a[1]*b[0]},norm=a=>{const l=1/hypot(a[0],a[1],a[2]);a[0]*=l;a[1]*=l;a[2]*=l}
export function conci(k,face,cope){
  const list=lay().get(k);if(!list)return null
  const out=new Float32Array(20*list.length),J=(h,i)=>{const v=sin(h*917.3+i*78.233)*43758.5453;return v-floor(v)-.5}
  let o=0
  for(const [kind,d0,d1,y0,y1,s,own,turn,tint,u=0,v=0,way=0] of list){
    const d=(d0+d1)/2,p=roadPoint(d-.4,0,0),q=roadPoint(d+.4,0,0)
    // x along the wall, z out of its face
    X[0]=q.x-p.x;X[1]=q.y-p.y;X[2]=q.z-p.z;norm(X)
    if(s>0)for(let i=0;i<3;i++)X[i]=-X[i]
    Y[0]=0;Y[1]=1;Y[2]=0;cross(X,Y,Z);norm(Z)
    if(kind===2){const t=[...X],w=(s>0?-1:1)*way;for(let i=0;i<3;i++){X[i]=-w*Z[i];Z[i]=w*t[i]}}
    cross(Z,X,Y);norm(Y)
    // a hand's skill: a degree or two out of true; a pushed stone more
    const loose=kind===1&&J(own,1)>.467,a=(loose?.12:.022)*J(own,2),b=(kind===1?J(own,9)>.41?.075:.014:kind>3?0:.05)*J(own,3)
    for(let i=0;i<3;i++){const x=X[i],z=Z[i];X[i]=x*cos(a)+z*sin(a);Z[i]=z*cos(a)-x*sin(a)}
    for(let i=0;i<3;i++){const x=X[i],y=Y[i];X[i]=x*cos(b)+y*sin(b);Y[i]=y*cos(b)-x*sin(b)}
    const g=STILE.gap*(.5+1.5*(J(own,4)+.5)**2),h=y1-y0-2*g*(kind===1?.2:1)
    let w,deep,l,at=d,mid=(y0+y1)/2,front
    if(kind===1){w=d1-d0+(J(own,5)>.38?-.02:.012);deep=OUTER-INNER+.1+.05*J(own,6);l=(INNER+OUTER)/2+.03*J(own,7)+(loose?-.06*J(own,8):0);front=0}
    else if(kind!==2){w=d1-d0-2*g;deep=.22;front=FRONT;l=INNER+FRONT-(kind>3?.03:kind?-.004:.012)-STILE.out*(J(own,6)+.5)**2.2*(kind?kind>3?.2:.3:1);if(kind>3)front=-FRONT}
    else{w=(v-u)*(OUTER-INNER)-2*g;deep=.22;front=FRONT;l=INNER+(OUTER-INNER)*(u+v)/2;at=d-way*(FRONT-.012-STILE.out*(J(own,6)+.5)**2.2)}
    // a tall stone is a long one set upright; turned by quarters or halves, a dozen
    // shapes are many more (a coping stone keeps its top)
    const t=kind===1?turn&2:h>w*1.05?turn|1:h>w*.8?turn:turn&2,[layer,box]=kind===1?cope(own,1):face(own,t&1?h/w:w/h)
    const c=roadPoint(at,s*l,mid),S=kind===1?.36*w:.55*Math.sqrt(max(.01,w*h))
    let A=X,B=Y,sa=1,sb=1,wa=w,hb=h
    if(t===1){A=Y;B=X;sb=-1;wa=h;hb=w}else if(t===2){sa=sb=-1}else if(t===3){A=Y;B=X;sa=-1;wa=h;hb=w}
    if(kind===1&&t===2){sb=1} // (half a turn about the upright: x and z change sign)
    const zs=kind===1&&t===2?-1:1
    const ka=wa/(box[0][1]-box[0][0]),kb=hb/(box[1][1]-box[1][0]),kc=kind===1?deep/(box[2][1]-box[2][0]):FRONT/box[2][1]
    const ma=(box[0][0]+box[0][1])/2*ka,mb=(box[1][0]+box[1][1])/2*kb,mc=kind===1?(box[2][0]+box[2][1])/2*kc:0
    for(let i=0;i<3;i++){
      const a_=A[i]*sa,b_=B[i]*sb,c_=Z[i]*zs
      out[o+i]=a_*ka;out[o+4+i]=b_*kb;out[o+8+i]=c_*kc
      out[o+12+i]=(i===0?c.x:i===1?c.y:c.z)-a_*ma-b_*mb-c_*mc
    }
    out[o+3]=64+layer;out[o+7]=S;out[o+11]=roadPoint(d,s*(INNER-.25),0).y-.03;out[o+15]=own
    // for the shader: half the length of a coping stone, or how far in front the face stands
    out[o+16]=tint;out[o+17]=kind===1?w/2:0;out[o+18]=front;out[o+19]=kind
    o+=20
  }
  return out
}
