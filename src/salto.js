// Salto • the waterfalls the road passes close by: Bastion Falls at the
// hairpin of NY-23A, High Falls and the Flume on the Ausable, Fawn's Leap and
// the roadside cascades. Two steps, both done once at load:
//   1. The rock. The surveyed bed is cut into its beds, thin flags between
//      thick ones, each with its own broken front edge, so the face is a stair
//      of ledges, noses and recesses.
//   2. The water. The creek is let down over exactly that rock: on every ledge
//      it spreads and leaves by the lowest places of the lip, falls in an arc,
//      lands, turns white and runs on. Thick strands, thin veils and dry dark
//      rock are where they are because of the ledge above them.
// The shader only moves a pattern along the seconds the water has travelled.
import * as T from 'three'
import {real,otherRoad,groundPoint,bridges,CHUNK,PAVE} from './route.js'
import {bankGrid,COLS} from './rilievo.js'
import {cuts} from './verge-ground.js'
import {lite} from './leggero.js'
import {groundUniforms} from './terreno.js'
import {Elenco,corto} from './elenco.js'

const {abs,min,max,floor,hypot,sqrt,exp}=Math,mix_=(a,b,t)=>a+(b-a)*t
const hash=(a,b=0,c=0)=>{const v=Math.sin(a*12.9898+b*78.233+c*37.719)*43758.5453;return v-floor(v)}
const clamp=(v,a,b)=>v<a?a:v>b?b:v
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
const vn=(x,y)=>{const i=floor(x),j=floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(a,b)=>hash(a,b,3.7);return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v}
const G=9.81

// How the rock of a road breaks: bed thickness (thin, thick, share of thick
// ones), width of the joint blocks, how far fronts stand out of line, how far
// a bed may lie back under the one above, warp of the beds, lean of the faces,
// how far the ledges climb the banks.
// slot: how deep the water has cut its own channel, and how wide it is as a
// share of the bed; dip: tilt of the beds across the fall. square: how far
// the fronts keep to two sets of joints, `joint` metres apart across the creek
// and `along` metres along it; bite: share of joint blocks that are gone;
// join: share of the blocks that stand flush with the bed below, one higher
// drop instead of two steps. soft: share of the thin beds that are shale; the
// weather takes them back under the sandstone above.
// ledge: beds that broke back together make one drop: its least and greatest
// height, and how rare the high ones are. hollow: how far the beds under such a
// lip have been washed out.
export const ROCK={
  flags:{thin:[.09,.3],thick:[.4,.85],share:.3,soft:.55,joint:1.9,step:.3,wander:1.7,under:.3,warp:.1,round:0,slot:[.12,.8],dip:.015,lean:.05,climb:2.3,square:.24,along:1.9,bite:.2,join:.2,ledge:[.4,3.4,1.9],hollow:.42},
  // A brook down a steep wood: no stair, but a gully full of broken stone that
  // keeps to the slope, and boulders the water has to find its way round.
  brook:{thin:[.07,.2],thick:[.26,.5],share:.25,soft:.3,joint:.85,step:.55,wander:.9,under:.12,warp:.3,round:0,slot:[.3,.7],dip:.05,lean:.35,climb:.7,square:.2,along:.8,bite:.3,join:.12,rough:1},
  // Fawn's Leap: one great ledge with a narrow gate in it.
  leap:{thin:[.2,.95],thick:[2.6,3.6],share:.3,soft:.45,joint:1.7,step:.3,wander:1.5,under:.22,warp:.1,round:0,slot:[1.5,.36],dip:.02,lean:.06,climb:.5,square:.95,along:2.3,bite:.2,join:.3},
  gneiss:{thin:[.25,1.],thick:[1.3,3.],share:.55,joint:2.5,step:1.1,wander:2.3,under:.06,warp:1.15,round:1,slot:[1.3,.34],dip:.12,lean:.4,climb:1.4,square:.45,along:2.4,bite:.16,join:.5},
  // Low falls of the river: broken ledges, no single wall.
  sill:{thin:[.14,.55],thick:[.6,1.3],share:.42,joint:1.9,step:1.15,wander:2.7,under:.06,warp:.85,round:1,slot:[.8,.32],dip:.1,lean:.5,climb:1,square:.42,along:2.1,bite:.24,join:.3}
}

// The stage of a fall. line: [x,y,z] water surface points down the creek;
// half: half width of the water; wide: half width of bare rock; ground(x,z):
// height of the ground as drawn; Q: discharge in m3/s.
export function salto({line,half,wide,ground,open=false,Q=.45,rock=ROCK.flags,climb=rock.climb,seed=1,grain=.21,steps,massi}){
  if(lite)grain*=1.7 // (a third of the triangles for small machines)
  // ---- the course, smoothed, a row every quarter metre
  const n=line.length,L=[0]
  for(let i=1;i<n;i++)L.push(L[i-1]+hypot(line[i][0]-line[i-1][0],line[i][2]-line[i-1][2]))
  const len=L[n-1],STEP=.25,N=Math.ceil(len/STEP)+1,X=new Float64Array(N),Z=new Float64Array(N),Y=new Float64Array(N)
  for(let k=0,i=0;k<N;k++){
    const s=min(len,k*STEP);while(i<n-2&&L[i+1]<s)i++
    const t=(s-L[i])/max(.01,L[i+1]-L[i]);X[k]=line[i][0]+(line[i+1][0]-line[i][0])*t;Y[k]=line[i][1]+(line[i+1][1]-line[i][1])*t;Z[k]=line[i][2]+(line[i+1][2]-line[i][2])*t
  }
  const blur=(a,r,times)=>{for(let q=0;q<times;q++){const b=a.slice();for(let k=1;k<N-1;k++){let s=0,w=0;for(let j=-r;j<=r;j++){const m=k+j;if(m<0||m>=N)continue;s+=b[m];w++}a[k]=s/w}}}
  blur(X,10,3);blur(Z,10,3);blur(Y,3,2)
  for(let k=1;k<N;k++)Y[k]=min(Y[k],Y[k-1]-.002)
  // The last metres dive under the pool the fall ends in.
  for(let k=0;k<N;k++)Y[k]-=1.7*smooth(len-2.6,len-.4,k*STEP)
  const DX=new Float64Array(N),DZ=new Float64Array(N)
  for(let k=0;k<N;k++){const a=max(0,k-6),b=min(N-1,k+6),x=X[b]-X[a],z=Z[b]-Z[a],m=hypot(x,z)||1;DX[k]=x/m;DZ[k]=z/m}
  const at=(a,s)=>{const f=clamp(s/STEP,0,N-1.001),i=floor(f);return a[i]+(a[i+1]-a[i])*(f-i)}
  // ---- the smooth face the beds are cut from
  const slot=(s,t)=>exp(-(((t-(vn(s*.085+seed*1.7,5.5)-.5)*half*.9)/(half*rock.slot[1]))**2))
  const NT=Math.round(2*wide/grain)+1,TT=j=>(j/(NT-1)*2-1)*wide
  // No ledge comes near the pavement.
  const beside=line.some(p=>otherRoad(p[0],p[2],-1e9,0,32).dist<wide+PAVE+6)
  const face=Array.from({length:NT},(_,j)=>{
    const t=TT(j),a=abs(t),out=new Float64Array(N)
    for(let k=0;k<N;k++){
      const s=k*STEP,x=X[k]-DZ[k]*t,z=Z[k]+DX[k]*t,h=ground(x,z),g=h<-900?Y[k]-1:max(h,Y[k]-7)
      // In the bed the rock lies just under the water; beside it the ledges
      // climb with the bank, a hand in front of it, and sink into it at the rim.
      const bed=Y[k]-.12+.05*max(0,a-half*.8)**1.5,rim=smooth(wide-2.6,wide,a+2.6*(vn(s*.21+seed,t>0?7.3:1.9)-.5))
      const sink=smooth(len-3,len-.5,s)
      out[k]=(max(bed,min(g+.22,Y[k]+climb)-2.2*sink)-rock.slot[0]*slot(s,t))*(1-rim)+(min(bed,g)-1.1)*rim+rock.wander*.55*(vn(s*.23+seed*3.1,t*.27)-.5)
      if(beside)out[k]-=3.5*(1-smooth(PAVE+2,PAVE+5,otherRoad(x,z,-1e9,0,16).dist))
    }
    for(let k=1;k<N;k++)out[k]=min(out[k],out[k-1]-.001)
    return out
  })
  // ---- the beds: tops from high to low, the same across the whole face
  const top=max(...face.map(f=>f[0])),foot=min(...face.map(f=>f[N-1])),E=[top+.05]
  const own=[] // own[k]: how the ledge of bed k is built: 0 massive, 1 slabs, 2 shale under a cap
  if(rock.ledge)for(let g=0,e=top;e>foot-.3&&E.length<400;g++){
    // Hard sandstone on soft shale: a cap, and under it one thick bank, some
    // slabs, or a hand of red shale that crumbles away. No two are alike.
    const want=min(4,steps?.[g]??rock.ledge[0]+(rock.ledge[1]-rock.ledge[0])*hash(g,seed,151)**rock.ledge[2]),h=hash(g,seed,153),kind=want<.5?1:h<.36?0:h<.68?1:2,to=e-want
    const put=d=>{e-=d;E.push(e);own.push(kind)}
    put(min(want,kind===0?want*(.45+.4*hash(g,seed,155)):.16+want*(.12+.3*hash(g,seed,155))))
    for(let i=0;e-to>.07&&i<40;i++){const q=hash(i,g,seed+157),d=kind===0?.3+.8*q:kind===1?.13+.36*q*q:.05+.11*q;put(e-to-d<.08?e-to:d)}
  }
  else for(let k=0,e=top;e>foot-.3&&k<400;k++){
    const big=hash(k,seed,11)<rock.share&&(rock.share>.5||hash(k-1,seed,11)>=rock.share),r=big?rock.thick:rock.thin
    e-=r[0]+(r[1]-r[0])*hash(k,seed,13)**1.3;E.push(e)
  }
  const K=E.length-1
  // cap[k], sole[k]: first and last bed of the ledge that bed k belongs to.
  const LED=rock.ledge,cap=Int16Array.from({length:K},(_,k)=>k),sole=cap.slice()
  if(LED)for(let k=0,g=0;k<K;g++){
    const want=min(4,steps?.[g]??LED[0]+(LED[1]-LED[0])*hash(g,seed,151)**LED[2]);let e=k
    while(e<K-1&&E[k]-E[e+1]<want-.04)e++
    for(let i=k;i<=e;i++){cap[i]=k;sole[i]=e}
    k=e+1
  }
  // Every lip has one low place where most of the water leaves it, now on this
  // side, now on that one, never farther off than the ledge above lets it run.
  const gola=[];if(LED)for(let k=0,p=0,d=hash(seed,91)<.5?-1:1;k<K;k=sole[k]+1){
    const h=hash(k,seed,93),tall=E[k]-E[sole[k]+1];p=clamp(p+d*(1.1+2.3*h),-half*.66,half*.66);d=p>half*.45?-1:p<-half*.45?1:h>.3?-d:d
    // (one deep notch, one or two lesser ones beside it, none of them where the last ledge had its own)
    const a=hash(k,seed,99),b=hash(k,seed,101),g=min(1,.45+.5*tall),N=[[p,.2+.34*hash(k,seed,95)**1.6,(.2+.2*hash(k,seed,97))*g]]
    N.push([clamp(p-d*(1.1+1.9*a)*half/4.6,-half*.78,half*.78),.15+.3*b*b,(.1+.2*hash(k,seed,103))*g])
    if(a>.42)N.push([clamp(p+d*(1.3+1.7*b)*half/4.6,-half*.74,half*.74),.12+.22*a,(.06+.19*hash(k,seed,105))*g])
    for(let i=k;i<=sole[k];i++)gola[i]=N
  }
  // front[k][j]: how far down the creek the face of bed k stands in column j;
  // lip[k][j]: the height of its edge over the plane of the bed.
  const front=[],lip=[],wall=[],joints=[],A=rock.along,soft=E.map((e,k)=>LED?own[k]===2&&k>cap[k]:k>0&&k<K-1&&e-E[k+1]<.62&&hash(k,seed,19)<(rock.soft||0)&&!(hash(k-1,seed,19)<(rock.soft||0)&&E[k-1]-e<.62))
  // Beside the water the banks under a lip have broken down in steps: each stands out past the one above, block by block. Only where the
  // creek falls free is the face one wall. (Without this a high ledge stood there like a row of crates.)
  const dry=(c,j)=>{const t=TT(j),p=gola[c].map(n=>n[0]);return smooth(2.1,3.2,max(min(...p)-t,t-max(...p)))}
  // Pieces of the lip itself are gone there, so its edge is no straight line.
  const manca=(c,j)=>LED&&sole[c]>c?dry(c,j)*1.5*hash(floor(TT(j)/(1+1.1*hash(c,seed,195))+9*hash(c,seed,196)),c,seed+197)**1.7:0
  const scala=(k,j)=>{
    const c=cap[k];if(!LED||k<=c)return 0
    const t=TT(j),tall=E[c]-E[sole[k]+1],a=dry(c,j);if(a<.02||tall<.8)return 0
    const b=floor(t/(.7+.8*hash(k,seed,191))+9*hash(k,seed,192)),g=(E[c]-E[k])/tall
    return a*min(tall,2.8)*.66*g*(.3+.95*hash(b,k,seed+193))*smooth(.2,.62,vn(t*.27+c*1.7,seed+12.3)+.2)
  }
  for(let k=0;k<K;k++){
    const F=new Float64Array(NT),H=new Float64Array(NT),crest=new Float64Array(NT),thick=E[k]-E[k+1],unit=floor(k/3+hash(floor(k/3),seed))
    for(let j=0;j<NT;j++){
      const f=face[j],level=(LED?E[sole[k]+1]+.06:E[k+1]+thick*.08)+.02+rock.dip*TT(j)
      let a=0,b=N-1;while(b-a>1){const m=(a+b)>>1;if(f[m]>level)a=m;else b=m}
      crest[j]=f[0]<=level?0:f[N-1]>level?len:(a+clamp((f[a]-level)/max(1e-6,f[a]-f[b]),0,1))*STEP
    }
    // Two sets of joints cut the bed into blocks; most of them run through all
    // the beds. A front stands on a joint, so an edge goes across or along the
    // creek and never follows the slope like a contour line.
    const set=LED?cap[k]:hash(k,seed,71)<.3?k+40:floor((k+3*hash(1,seed,72))/6),ps=hash(set,seed,79),
      // The thicker the bed the wider its joints: through a thick one runs
      // only every second or third.
      many=LED?1+.35*(E[cap[k]]-E[sole[k]+1]):rock.soft?thick>.8?3:thick>.42?2:1:1,pt=5*hash(set,seed,73)/many,J=rock.joint*(.7+1.1*hash(set,seed,75)**1.5)*many,
      // (no two blocks of the same width)
      jx=Float64Array.from({length:NT},(_,j)=>TT(j)/J+pt+(LED?.62*(vn(TT(j)/J*.85+set*7.1,seed+.5)-.5)*2*.6+(k>cap[k]?(own[k]?.9:.34)*(hash(k,seed,107)-.5):0):0)),cen=new Map()
    for(let j=0;j<NT;j++){const b=floor(jx[j]),c=cen.get(b)||[0,0];c[0]+=TT(j);c[1]++;cen.set(b,c)}
    joints.push([pt,ps,set,J,jx])
    for(let j=0;j<NT;j++){
      const t=TT(j)
      let s=crest[j]
      if(rock.square&&s>0&&s<len){
        const b=floor(jx[j]),cb=cen.get(b),tc=cb[0]/cb[1],c=crest[clamp(Math.round((tc/wide+1)*.5*(NT-1)),0,NT-1)],p=ps+.24*hash(b,set,seed+5)
        let q=(Math.ceil(c/A-p)+p)*A+(hash(b,set,seed+9)-.5)*.5*(t-tc)
        // A block is gone, but only where rock and not earth lies under it.
        if(LED?hash(b,cap[k],seed+21)<rock.bite*.6||k<cap[k]+2&&hash(b+.5*floor(t/J*1.7),cap[k],seed+24)<rock.bite*1.7:hash(b,k,seed+21)<rock.bite){const e=q-A*(.45+.55*hash(b,LED?cap[k]:k,seed+22)),m=clamp((q+e)/2,0,len);if(ground(at(X,m)-at(DZ,m)*t,at(Z,m)+at(DX,m)*t)<E[(k<cap[k]+2?k:sole[k])+1]-.05)q=e}
        s+=(clamp(q,0,len)-s)*rock.square
        // Corners are knocked off, seldom the same bit twice.
        // (in pieces a foot and a half wide, each broken at its own place: one smooth curve over all beds made boxes of the ledges)
        const o=7*hash(k,seed,184),c_=floor(t/.46+o),e=abs((LED?(c_+.5-o)*.46:t)-tc)/J;s-=smooth(.27,.5,e)*(.04+.42*hash(b+(t>tc?.5:0),k,seed+23)**2.2+(LED?.5*hash(c_,k,seed+185)**1.6:0))
      }
      // Joints cut the front into blocks that stand out or have dropped away;
      // a joint often runs through several beds.
      const bend=.5*vn(t*.6,k*.37+seed),one=hash(floor(t/rock.joint+bend+hash(k,seed)*7),k,seed),all=hash(floor(t/(rock.joint*2.1)+bend*.5+hash(unit,seed)*5),unit,seed+3)
      F[j]=min(len,s+rock.step*(one-.5)+rock.step*1.5*(all-.5)+(vn(t*1.7+k*3.1,seed)-.5)*.2+(vn(t*4.3,k*1.7+seed)-.5)*.11)
      if(LED)F[j]=max(0,F[j]-.4*min(1,thick*3)*hash(floor(t/(.55+.65*hash(k,seed,181))+9*hash(k,seed,182)+bend),k,seed+183)**2.6)
      // The lip of a ledge is its hardest bed and stands out over the hollow.
      if(LED)F[j]=min(len,F[j]+2.3*vn(t*.17+set*3.1,seed+2.2)**1.6) // (it stands out in lobes)
      if(LED&&sole[k]>cap[k]){const g=(E[cap[k]]-E[k])/max(.3,E[cap[k]]-E[sole[k]+1]);F[j]+=k===cap[k]?.1+.34*vn(t*.45+set*1.9,seed+8.8):-rock.hollow*[.3,.8,1.35][own[k]]*(.35+1.1*vn(t*.36+k*.23,seed+set))*(1-.75*g*g)}
      if(LED)F[j]=clamp(F[j]+(k===cap[k]?-manca(k,j):scala(k,j)),0,len)
      H[j]=rock.dip*t+rock.slot[0]*(rock.square?.12:.45)*(.5-slot(s,t))+rock.warp*(vn(t*.33+seed,k*.21)-.5)+.075*(vn(t*1.15,k*2.3+seed)-.5)+.05*(hash(floor(t/rock.joint*1.3+bend+k*.61),k,seed+5)-.5)+.02*(vn(t*4.1,k*.9)-.5)
      if(LED){const N=gola[k];H[j]+=.018*min(4,abs(t-N[0][0]));for(const [p,w,d] of N)H[j]-=d*exp(-(((t-p)/w)**2))}
    }
    front.push(F);lip.push(H)
  }
  // The bank reaches in over the stair in lobes; each step ends near that line,
  // and its outer strides sink into the hillside block by block until the
  // ground closes over them, so no side of the stair ever stands free.
  // ends[k]: how far a step goes each way. sunk[k][j]: 0 out in the open, 1
  // under the earth.
  const ends=[],sunk=[new Float32Array(NT)],hill=(s,t)=>ground(at(X,s)-at(DZ,s)*t,at(Z,s)+at(DX,s)*t)
  for(let k=1;k<K;k++){
    const F=front[k],pt=joints[k][0],J=joints[k][3]
    ends[k]=[-1,1].map(s=>{
      const h=hash(k,seed+s,61),a=half*1.02+(wide-half*1.02)*clamp(.12+.95*vn(E[k]*.46+seed*3.3,s*5.1)+.12*(h-.5),0,1)
      // The great ledges run on into the hillside until it has closed over them.
      if(LED){const c=cap[k];return s*(half*1.5+(wide-1-half*1.5)*clamp(.3+.85*vn(E[c]*.31+seed*3.3,s*5.1)+.1*(h-.5),0,1))}
      // It breaks off at a joint.
      let far=max(half*.9,s*(Math.round(s*a/J+pt)-pt)*J)
      // Where it stands less than a foot out of the bank, earth has covered it:
      // no blade of rock runs out over the slope.
      let out=half*.9;for(let j=(NT-1)>>1;j>=0&&j<NT;j+=s){const t=TT(j);if(E[k]+lip[k][j]-ground(at(X,F[j])-at(DZ,F[j])*t,at(Z,F[j])+at(DX,F[j])*t)>.3)out=max(out,s*t)}
      return s*min(far,out)
    })
  }
  // No step reaches more than a stride past the one that carries it, unless
  // the bank does: slabs do not stand out in the air.
  for(let k=K-2;k>0;k--)for(const i of [0,1]){
    const s=i?1:-1,F=front[k],J=(j=>clamp(j,0,NT-1)),e=abs(ends[k][i])
    for(let t=abs(ends[k+1][i])+.45;t<e;t+=.2)if(hill(F[J(Math.round((s*t/wide+1)*.5*(NT-1)))]-.4,s*t)<E[k+1]-.3){ends[k][i]=s*max(half*.9,t);break}
  }
  for(let k=1;k<K;k++){
    const F=front[k],end=ends[k],S_=sunk[k]=new Float32Array(NT),cell=min(joints[k][3],1.15),memo=new Map()
    // Upstream of the front the hill rises over the bed: how far back is that?
    const back=j=>{const t=TT(j),y=E[k]+lip[k][j]+.16;let s=F[j];for(let n=0;n<48&&s>0&&ground(at(X,s)-at(DZ,s)*t,at(Z,s)+at(DX,s)*t)<y;n++)s-=.2;return max(0,s)}
    for(let j=0;j<NT;j++){
      const t=TT(j),i=t<0?0:1,e=abs(end[i]),deep=LED?e-half*1.05:1.6+1.5*vn(E[k]*.8,i*7.3+seed),from=max(half*.9,e-deep),sh=LED?.37*cap[k]:.37*k,b=floor(t/cell+sh),tc=(b+.5-sh)*cell
      if(abs(t)<=from)continue
      const w=S_[j]=abs(t)>e?1:LED?clamp(max(0,(mix_(abs(t),abs(tc),.6)-from)/(e-from))**.85*1.05+.2*(hash(b,cap[k],seed+77)-.5)+.12*(hash(b,k,seed+78)-.5),0,1):clamp(1.1*smooth(from,e+.15,abs(tc))+.4*(hash(b,k,seed+77)-.5),0,1)
      if(LED){if(w<1)F[j]-=(F[j]-back(j))*w;else F[j]=min(F[j],back(j))}
      else if(w<1){if(!memo.has(b)){const c=clamp(Math.round((tc/wide+1)*.5*(NT-1)),0,NT-1);memo.set(b,F[c]-back(c))}F[j]-=memo.get(b)*w}
      else F[j]=min(F[j],back(j))
    }
  }
  if(LED)for(let k=0;k<K;k++)for(const i of [-1,1]){
    let run=0
    for(let j=(NT-1)>>1;j>=0&&j<NT;j+=i){
      const t=TT(j),s=front[k][j];if(abs(t)<half*1.05)continue
      run=E[k]+lip[k][j]<hill(s,t)+.12?run+grain:run>1.4?99:0
      if(run>1.4){let e=s;for(let n=0;n<40&&e>0&&hill(e,t)<E[k]+lip[k][j]+.3;n++)e-=.25;front[k][j]=max(0,e);if(k<K)sunk[k][j]=1}
    }
  }
  // A bed that stands higher than the river above the fall has long been cut
  // through by it (seen from a bridge the water would have to climb).
  if(open)for(let k=0;k<K&&E[k]>Y[0]+.1;k++){
    const F=front[k],in_=j=>abs(TT(j)-half*.2*(vn(seed,k*2.3)-.5))<half*(.42+.22*vn(j*.23,seed+k));let n=0,m=0
    for(let j=0;j<NT;j++)if(in_(j)){n++;m+=F[j]<=.35}
    if(m<n*.5)for(let j=0;j<NT;j++)if(in_(j))F[j]=min(F[j],-.5)
  }
  // Blocks that stand flush with the bed below: from the bottom up, so that
  // three and four beds can make one drop.
  for(let k=K-2;k>=0;k--){
    const [pt,,set,J]=joints[k],F=front[k],low=front[k+1],wide_=1+floor(2.4*hash(k,seed,63))
    for(let j=0;j<NT;j++){
      const g=floor((floor(TT(j)/J+pt)+floor(9*hash(set,seed,65)))/wide_)
      if(sunk[k][j]<.15&&!(LED&&sole[k]!==k)&&hash(g,k,seed+67)<rock.join&&low[j]<len-.3&&low[j]-F[j]<A*1.7)F[j]=max(F[j],low[j]-.03)
    }
  }
  for(let k=0;k<K;k++){
    const F=front[k],H=lip[k]
    // Never deeper under the bed above than the rock can carry.
    if(k)for(let j=0;j<NT;j++){
      if(soft[k])F[j]=min(F[j],front[k-1][j]-.08-.5*vn(TT(j)*.42+k*3.3,seed+k)**1.4)
      F[j]=max(F[j],front[k-1][j]-(soft[k]?.6:rock.under*(hash(k,seed,17)<.6?1:.25)))
    }
    // Under the lip nothing stands out as far as the lip does, or the falling
    // water would be punched full of square holes; only the last bed may, as an
    // apron it breaks on.
    if(LED&&k>cap[k]){const C=front[cap[k]],g=(E[cap[k]]-E[k])/max(.3,E[cap[k]]-E[sole[k]+1]),c=cap[k];for(let j=0;j<NT;j++){const t=TT(j);F[j]=min(F[j],C[j]-.1+max(1.25*scala(k,j)+manca(c,j),k===sole[k]&&g>.45?1.1*smooth(.52,.8,vn(t*.31+c*2.3,seed+4.4)):0))}}
    // Where the hill covers the edge or comes close to it, no water gets through.
    const high=F.map((s,j)=>{const t=TT(j);return ground(at(X,s)-at(DZ,s)*t,at(Z,s)+at(DX,s)*t)-E[k]-H[j]}),r=Math.ceil(.5/grain)
    wall.push(high.map((h,j)=>{let m=h;for(let i=-r;i<=r;i++)m=max(m,(high[j+i]??9)-.12*abs(i));return .6*max(0,m+.06)+1.2*(LED?smooth(.6,1,sunk[k][j]):sunk[k][j])}))
  }
  // Water, frost and falling stone have rounded the blocks: hardly a corner is
  // still square, and no two are worn alike. (The same for all beds, so none
  // comes to stand out from under the one above.)
  if(LED){
    const r=clamp(Math.round(.62/grain),1,4),turn=Array.from({length:NT},(_,j)=>smooth(.1,.5,vn(TT(j)*.9+seed*1.3,seed+6.1))*1)
    for(let k=0;k<K;k++){const F=front[k],o=F.slice(),w_=.35+.65*vn(cap[k]*1.7,seed+9.3);for(let j=0;j<NT;j++){let s=0,w=0;for(let i=-r;i<=r;i++){const c=j+i;if(c<0||c>=NT)continue;const g=1-abs(i)/(r+1);s+=o[c]*g;w+=g}F[j]=o[j]+(s/w-o[j])*turn[j]*w_}}
    const sl=Array.from({length:NT},(_,j)=>(.25+.75*vn(TT(j)*.8+seed*2.7,seed+4.9)**2)*grain/.25)
    for(let k=0;k<K;k++){const F=front[k];for(let j=1;j<NT;j++)F[j]=min(F[j],F[j-1]+sl[j]);for(let j=NT-2;j>=0;j--)F[j]=min(F[j],F[j+1]+sl[j+1])}
    for(let k=1;k<K;k++)for(let j=0;j<NT;j++)F_(k,j)
    function F_(k,j){const c=cap[k];if(k>c)front[k][j]=min(front[k][j],front[c][j]-.06+max(1.25*scala(k,j)+manca(c,j),k===sole[k]?1.1:0))}
  }
  // The foot of each face stands out a little, but never past the next edge.
  const base=front.map((F,k)=>F.map((s,j)=>min(s+rock.lean*(E[k]-E[k+1])*(.5+hash(j>>4,k,29)),max(s,(front[k+1]?.[j]??1e9)-.14))))
  const plane=(k,j)=>E[k]+(k<K?lip[k][j]:0)
  // ---- the water: discharge per metre of width, bed by bed
  const dt=2*wide/(NT-1),flow=[],q0=new Float64Array(NT)
  // The course begins on the first bed that the bed of the creek reaches.
  const mid=(NT-1)>>1,first=max(0,front.findIndex((F,k)=>F[mid]>.3&&(!open||E[k]<=Y[0]+.1)))
  // (Below a bridge one sees how the river comes in: only through the notch.)
  const notch=j=>!open||!first||front[first-1][j]<=.35?1:.02
  {let sum=0;for(let j=0;j<NT;j++){const t=TT(j);q0[j]=exp(-((t/(half*(LED?.5:.72)))**4))*(.5+vn(t*.8+seed,4.4))*notch(j);sum+=q0[j]*dt}for(let j=0;j<NT;j++)q0[j]*=Q/sum}
  let q=q0
  const path=[]       // path[k][j]: how the water passes bed k: s, y, v and time at the lip
  // (Under a bridge the sheet begins beneath the river, not beside its end.)
  let state=Array.from({length:NT},()=>({s0:open?-1.6:0,y0:E[first]+.05,v:.7,vy:0,tau:0,air:0,free:false}))
  for(let k=first;k<K;k++){
    const F=front[k],H=lip[k],row=new Array(NT)
    // Which columns touch this ledge, and how long is it there?
    const land=state.map((w,j)=>{
      if(!w.free)return {hit:0,s:min(w.s0,F[j]),v:w.v}
      const y=plane(k,j),fall=max(0,w.y0-y),t=(sqrt(w.vy*w.vy+2*G*fall)-w.vy)/G,s=max(w.s0+w.v*t,base[k-1][j]+.04+.3*rock.round)
      return s<F[j]-.01?{hit:1,s,t,fall,v:.42*w.v+.12*sqrt(2*G*fall)}:{hit:-1,s,t,fall}
    })
    // On the ledge it spreads and looks for the low places of the edge. (The
    // tilt of the beds is left out: the water has cut its way across it.)
    const out=new Float64Array(NT)
    for(let j=0;j<NT;j++){
      if(q[j]<1e-6)continue
      if(land[j].hit<0){out[j]+=q[j];continue}
      const ell=clamp(F[j]-land[j].s,0,6),r=.1+.75*ell,m=Math.ceil(2.2*r/dt),h0=.35*(q[j]*q[j]/G)**(1/3)+.007
      let w=0;const W=[]
      for(let i=-m;i<=m;i++){const c=j+i;if(c<0||c>=NT||land[c].hit<0&&i){W.push(0);continue}const g=exp(-((i*dt/r)**2)-(H[c]-H[j]-rock.dip*i*dt+.05*clamp(F[c]-F[j],-2,2)+wall[k][c])/h0);W.push(g);w+=g}
      for(let i=-m;i<=m;i++)if(W[i+m])out[j+i]+=q[j]*W[i+m]/w
    }
    for(let j=0;j<NT;j++){
      const w=state[j],l=land[j],p=row[j]={from:w,land:l,q:q[j],out:out[j]}
      if(l.hit<0){p.next=w;continue}
      const h=(out[j]*out[j]/G)**(1/3),ell=max(0,F[j]-l.s),speed=clamp(.5*l.v+.6*sqrt(G*max(.004,h)),.22,3.2)
      const arrive=w.tau+(l.t||0),air=l.hit?clamp(w.air*.5+.35*sqrt(l.fall)*1.4,0,1):w.air
      p.depth=max(.006,h);p.arrive=arrive;p.air=air;p.speed=speed;p.leave=arrive+ell/speed
      p.next={k,s0:F[j],y0:plane(k,j)+p.depth*.7,v:speed*.85+.12,vy:0,tau:p.leave,air:air*exp(-ell/speed*1.1),free:true}
    }
    // One sheet leaves the lip: what flows beside a thick strand is drawn along
    // by it. (Column by column the fall spread into sails.)
    {const v=row.map(p=>p.next.v),m=Math.ceil(1.1/dt);for(let j=0;j<NT;j++){const n=row[j].next;if(n.k!==k)continue;let s=0,w=0;for(let i=-m;i<=m;i++){const c=row[j+i];if(!c||c.next.k!==k||abs(F[j+i]-F[j])>.5)continue;const g=exp(-((i*dt/.55)**2))*(out[j+i]+1e-5);s+=v[j+i]*g;w+=g}n.v=w?s/w:n.v}}
    path[k]=row;state=row.map(p=>p.next);q=out;flow.push(out)
  }
  // The outermost blocks have slumped: each lies with its top a hand or two
  // above the slope, on its own level, instead of ending square in the air.
  const settle=(k,j,x,z,y)=>{
    const w=LED?0:sunk[k]?.[j]||0;if(w<=.02)return y
    const g=ground(x,z),cell=min(joints[k][3],1.15),top=g+.1+.5*hash(floor(TT(j)/cell+.37*k),k,seed+97)
    return g>-900&&y>top?y+(top-y)*smooth(.1,.7,w):y
  }
  return {cap,own,Q,massi,open,notch,soft,joints,ends,sunk,settle,rock,ground,N,NT,K,first,len,X,Y,Z,DX,DZ,at,TT,E,front,base,lip,plane,path,flow,wide,half,seed,face,STEP}
}
// ---- the solved fall as triangles
export function masse(S){
  const {NT,K,first,front,base,lip,plane,path,at,X,Z,DX,DZ,TT,wide,half,seed,E}=S,dt=2*wide/(NT-1)
  const up=s=>S.open&&s<0?s:0,wx=(s,t)=>at(X,s)-at(DZ,s)*t+DX[0]*up(s),wz=(s,t)=>at(Z,s)+at(DX,s)*t+DZ[0]*up(s)
  // How wet the rock is: under and beside the running water, and where it
  // splashes. Also the places the spray rises from.
  const wet=[],hits=[]
  for(let k=0;k<K;k++){
    const a=new Float64Array(NT),row=path[k]
    if(row)for(let j=0;j<NT;j++){
      const p=row[j];a[j]+=smooth(.0004,.006,p.out)
      if(p.land.hit>0){const e=p.q*p.land.fall;a[j]+=min(1.5,e*40);if(e>.004)hits.push({k,j,e:e*dt,s:p.land.s,y:plane(k,j),fall:p.land.fall,t:TT(j)})}
    }
    const b=new Float64Array(NT),R=Math.ceil((S.rock.ledge?2.2:1.3)/dt)
    for(let j=0;j<NT;j++){let s=0,w=0;for(let i=-R;i<=R;i++){const c=j+i;if(c<0||c>=NT)continue;const g=exp(-((i*dt/(S.rock.ledge?1.05:.62))**2));s+=a[c]*g;w+=g}b[j]=max(min(1,a[j]),min(1,1.25*s/w))}
    // It drips on to the beds below; out at the ends they dry.
    if(k)for(let j=0;j<NT;j++)b[j]=max(b[j],wet[k-1][j]*(.93-.3*smooth(half*.75,half*1.5,abs(TT(j)))))
    wet.push(b)
  }
  const liste=()=>{const o={i:new Elenco(Uint32Array)};for(const k of 'pnabc')o[k]=new Elenco(Float32Array);return o},R=liste(),W={...liste(),lembo:true}
  // rows: one strip as [[x,y,z],...] per row; normals within a strip only, so
  // every edge of a bed stays sharp.
  // gap: columns where the front jumps by a joint. No surface is averaged
  // across a jump, and water (open) leaves it free.
  const strip=(O,rows,A,B,gap,open,C)=>{
    const m=rows.length,base=O.p.length/3,NT=rows[0].length,cut=j=>open&&gap?.[j],from=[],to=[]
    // Where a sheet of water is torn, its shader must know how near the edge is.
    if(O.lembo){let s=0;for(let j=0;j<NT;j++){if(j&&cut(j))s=j;from[j]=s}s=NT-1;for(let j=NT-1;j>=0;j--){to[j]=s;if(cut(j))s=j-1}}
    for(let r=0;r<m;r++)for(let j=0;j<NT;j++){
      const P=rows[r][j],u=rows[r][gap?.[j]&&!gap[j+1]?j:max(0,j-1)],v=rows[r][gap?.[j+1]&&!gap[j]?j:min(NT-1,j+1)],a=rows[max(0,r-1)][j],b=rows[min(m-1,r+1)][j]
      const tx=v[0]-u[0],ty=v[1]-u[1],tz=v[2]-u[2],sx=b[0]-a[0],sy=b[1]-a[1],sz=b[2]-a[2]
      let nx=ty*sz-tz*sy,ny=tz*sx-tx*sz,nz=tx*sy-ty*sx;const l=hypot(nx,ny,nz)
      if(l>1e-7){nx/=l;ny/=l;nz/=l}else{nx=0;ny=1;nz=0}
      const f=A(r,j),h=B(r,j)
      O.p.push(P[0],P[1],P[2]);O.n.push(nx,ny,nz);O.a.push(f[0],f[1],f[2],f[3]);O.b.push(h[0],h[1],h[2],h[3]);if(O.lembo)O.c.push(open?A(r,from[j])[0]:-99,open?A(r,to[j])[0]:99,from[j]*.137%1);else if(C){const q=C(r,j);O.c.push(q[0],q[1],clamp(P[1]-S.ground(P[0],P[2]),-1,4))}
      if(r&&j&&!(open&&gap?.[j])){const e=base+r*NT+j,f=e-NT;const q=O.a.a;if(O.lembo&&max(q[4*e+3],q[4*e-1],q[4*f+3],q[4*f-1])<2e-5)continue;O.i.push(f-1,f,e-1,e-1,f,e)}
    }
  }
  const jumps=e=>front.map(F=>{const g=new Uint8Array(NT+1);for(let j=1;j<NT;j++)g[j]=abs(F[j]-F[j-1])>e?1:0;return g}),gaps=jumps(.42),rips=jumps(.2)
  // The survey cannot follow every ledge: where the drawn hill would stand out
  // of a step near the water, the bedrock swells over it.
  const swell=(k,j,x,z,y)=>{
    const w=(1-smooth(half*1.2,half*1.75,abs(TT(j))))*(1-min(1,4*S.sunk[k][j]));if(w<=0)return y
    const g=S.ground(x,z);if(g<=y-.06||g>=y+1.7)return y
    // (Flags break off bed by bed there too: small steps, no blanket of stone.)
    let h=g+.07-y;if(S.rock.ledge){const d=.2+.16*hash(k,7.7);h=Math.max(h,Math.ceil(h/d+.9*(vn(x*1.1,z*1.1)-.5))*d)}
    return y+h*w
  }
  // Place in blocks: a joint runs wherever one of the two is a whole number.
  const block=(k,j,s)=>{const [,ps,set,,jx]=S.joints[k],x=jx[j];return [x,s/S.rock.along-ps-.24*hash(floor(x),set,seed+5)]}
  // Above .6 it is shale (flags only; gneiss takes the whole range).
  // The river that runs up to an open fall is seen from a bridge: the beds that
  // stand higher than its water begin with a face of their own under it, and
  // where they are worn away it finds a notch. The current has rounded them,
  // joint block by joint block, each as far as it held.
  const {open}=S,UP=Array.from({length:NT},(_,j)=>{const t=TT(j)/1.9+seed;return 2.1+2.3*hash(floor(t+.35*vn(t*1.7,seed)),seed%97,71)+.6*vn(t*2.3,seed%89)}),gone=[],reach=front.map((F,k)=>{
    if(!open||k>=first)return F
    const g=gone[k]=Uint8Array.from(F,s=>s<=.35?1:0);if(!g.includes(0))return F.map((s,j)=>-UP[j])
    return F.map((s,j)=>{if(!g[j])return s;for(let i=1;;i++){if(g[j-i]===0)return F[j-i];if(g[j+i]===0)return F[j+i]}})
  })
  const tone=k=>{const h=S.rock.ledge?.7*hash(S.cap[k],seed,25)+.3*hash(k,seed,23):hash(k,seed,23);return S.rock.round?.999*h:S.soft[k]?.62+.37*h:.56*h}
  const mean=a=>{let s=0;for(const v of a)s+=v;return s/a.length},dir=s=>Math.atan2(at(DZ,s),at(DX,s))
  for(let k=0;k<K;k++){
    const F=reach[k],H=k?reach[k-1]:null
    // the tread of bed k, from the foot of the face above it to its own lip
    const lost=gone[k],back=j=>open&&!(H&&front[k-1][j]>.35)?-UP[j]:H?H[j]:F[j]-1.6
    {
      const run=H||open?mean(F.map((f,j)=>abs(f-back(j)))):1,m=clamp(Math.ceil(run/(S.rock.ledge?.33:.42)),1,S.rock.ledge?16:9),rows=[]
      for(let r=0;r<=m;r++){
        const u=r/m,row=[]
        for(let j=0;j<NT;j++){
          const t=TT(j),a=back(j),s=a+(F[j]-a)*u,mid=4*u*(1-u),L=abs(F[j]-a)
          const y=plane(k,j)+mid*min(.09,L*.12)*(vn(t*1.4+k,s*1.4)-.62)-S.rock.round*.16*smooth(.5,1,u)**2-(open&&s<0?k<first?2.7*(-s/UP[j])**2.3:.5*smooth(.4,UP[j],-s):0)-(lost?.[j]?9:0)
          const x=wx(s,t),z=wz(s,t);row.push([x,S.settle(k,j,x,z,swell(k,j,x,z,y)),z])
        }
        rows.push(row)
      }
      strip(R,rows,(r,j)=>{const a=back(j),L=abs(F[j]-a);return [L*(1-r/m),H?max(0,L*r/m-base[k-1][j]+a):9,1,F[j]>=a?1:-1]},(r,j)=>[wet[k][j],TT(j)/wide,dir(F[j]),tone(k)+2*S.rock.round],null,false,(r,j)=>{const a=back(j);return block(k,j,a+(F[j]-a)*r/m)})
    }
    // its face, down to the tread of the next bed
    {
      const thick=E[k]-E[k+1],m=clamp(Math.ceil(thick/.36),1,6),rows=[]
      for(let r=0;r<=m;r++){
        const u=r/m,row=[]
        for(let j=0;j<NT;j++){
          const t=TT(j),x0=wx(F[j],t),z0=wz(F[j],t),sink=lost?.[j]?9:0,y0=S.settle(k,j,x0,z0,swell(k,j,x0,z0,plane(k,j)))-S.rock.round*.16-sink,y1=(k+1<K?S.settle(k+1,j,x0,z0,plane(k+1,j)):E[k+1])-sink,bulge=4*u*(1-u)*min(.13,thick*.13)*(vn(t*2.1+k*1.7,u*2+k)-.55)+S.rock.round*.22*smooth(0,.5,u)
          const s=F[j]+bulge+(lost?.[j]?0:(base[k][j]-F[j])*u)
          row.push([wx(s,t),y0+(y1-y0)*u,wz(s,t)])
        }
        rows.push(row)
      }
      strip(R,rows,(r,j)=>{const h=plane(k,j)-(k+1<K?plane(k+1,j):E[k+1]);return [h*r/m,h*(1-r/m),0,1]},(r,j)=>[wet[k][j],TT(j)/wide,dir(F[j]),tone(k)+2*S.rock.round],gaps[k],false,(r,j)=>[block(k,j,0)[0],.5])
    }
  }
  // ---- the water
  // Where each column of falling water comes down.
  const low=[];for(let k=K-1;k>=first;k--)low[k]=path[k].map((p,j)=>p.land.hit<0&&k<K-1?low[k+1][j]:plane(k,j))
  const soften=a=>{const b=new Float64Array(NT),R=Math.ceil(.6/dt);for(let j=0;j<NT;j++){let s=0,w=0;for(let i=-R;i<=R;i++){const c=j+i,g=exp(-((i*dt/.26)**2));w+=g;if(c>=0&&c<NT)s+=a[c]*g}b[j]=s/w}return b}
  // Over a ledge most of the water leaves by its notches: each throws one tongue,
  // narrow and clear where it bends over the edge, wider and white below it,
  // torn into clots at last. thin[k][j]: what is left between them on lip k.
  const thin=[],nastro=(rows,A,B,C)=>{
    const m=rows.length,n=rows[0].length,base=W.p.length/3
    for(let r=0;r<m;r++)for(let j=0;j<n;j++){
      const P=rows[r][j],u=rows[r][max(0,j-1)],v=rows[r][min(n-1,j+1)],a=rows[max(0,r-1)][j],b=rows[min(m-1,r+1)][j],tx=v[0]-u[0],ty=v[1]-u[1],tz=v[2]-u[2],sx=b[0]-a[0],sy=b[1]-a[1],sz=b[2]-a[2]
      let nx=ty*sz-tz*sy,ny=tz*sx-tx*sz,nz=tx*sy-ty*sx;const l=hypot(nx,ny,nz)||1
      W.p.push(P[0],P[1],P[2]);W.n.push(nx/l,ny/l,nz/l);W.a.push(...A(r,j));W.b.push(...B(r,j));W.c.push(...C(r,j))
      if(r&&j){const e=base+r*n+j,f=e-n;W.i.push(f-1,f,e-1,e-1,f,e)}
    }
  }
  if(S.rock.ledge)for(let k=first;k<K-1;k++){
    const row=path[k],q=new Float64Array(NT);let sum=0;for(let j=0;j<NT;j++)if(row[j].next.k===k){q[j]=row[j].out;sum+=q[j]*dt}
    const left=thin[k]=Float64Array.from(q,v=>min(v*.4,.03));if(sum<.004)continue
    const Q=q.map((v,j)=>.5*v+.25*((q[j-1]??0)+(q[j+1]??0))),tops=[];for(let j=1;j<NT-1;j++)if(Q[j]>1e-4&&Q[j]>=Q[j-1]&&Q[j]>Q[j+1])tops.push(j)
    // two crests with hardly a dip between them are one tongue
    for(let i=1;i<tops.length;){const [a,b]=[tops[i-1],tops[i]];let v=1e9;for(let j=a;j<=b;j++)v=min(v,Q[j]);if((b-a)*dt<.5||v>.72*min(Q[a],Q[b]))tops.splice(Q[a]>Q[b]?i:i-1,1);else i++}
    tops.forEach((jt,i)=>{
      const ends=[-1,1].map(d=>{const o=tops[i+d];let j=jt,m=jt;while(j>0&&j<NT-1&&(o==null||j!==o)&&Q[j]>.06*Q[jt]){j+=d;if(Q[j]<Q[m])m=j}return m})
      let w=0,c=0,v=0;for(let j=ends[0];j<=ends[1];j++){w+=q[j];c+=q[j]*TT(j)}if(w*dt<max(.004,.02*sum))return
      c/=w;for(let j=ends[0];j<=ends[1];j++)v+=q[j]*(TT(j)-c)**2
      const jc=clamp(Math.round((c/wide+1)*.5*(NT-1)),0,NT-1),from=row[jc].next;if(from.k!==k)return
      let to=null;for(let e=k+1;e<K;e++){const p=path[e][jc];if(p.from.k!==k)break;if(p.land.hit>0){to=[p.land.s,plane(e,jc),e];break}}
      const deep=at(S.Y,S.len-3)+.04;let basin=false;if(!to&&from.y0>deep+.3){to=[from.s0+from.v*sqrt(2*(from.y0-deep)/G),deep,K-1];basin=true}else if(to&&to[1]<deep+.5)basin=true
      if(abs(c)>half*.98)return
      const id=hash(k,i,seed+201),y1=to?to[1]:from.y0-1.2,drop=from.y0-y1;if(drop<.24||S.ground(wx(from.s0+.2,c),wz(from.s0+.2,c))>plane(k,jc)+.05||to&&S.ground(wx(to[0]+.3,c),wz(to[0]+.3,c))>y1+.35)return
      const hw=clamp(1.1*sqrt(v/w),.07,.95),Qi=w*dt,T1=sqrt(2*drop/G),sway=(id-.5)*.5,m=clamp(Math.ceil(drop/.17)+2,4,20),n=12,s0=front[k][jc],bulk=min(.2,.4*hw);let rim_=-1e9;for(let e=-Math.round(.6/dt);e<=Math.round(.6/dt);e++)rim_=max(rim_,plane(k,clamp(jc+e,0,NT-1))-.1*abs(e*dt));const top_=min(from.y0,rim_),drop_=top_-y1
      const film=Q[jt]<.999*max(...tops.map(j=>Q[j]))&&hash(k,i,seed+211)<.62?.7+.3*hash(k,i,seed+213):.38*hash(k,i,seed+215)**2,hl=min(hw,.08+.3*sqrt(Qi)),wid=t=>hl+(hw-hl)*min(1,t/max(.35,T1))**1.4+(hw*.3+.08+.22*hash(k,i,seed+203))*t,rows=[],info=[]
      // Now and then a fallen flag leans under the lip: there the water does not
      // fall, it slides down over it in a thin sheet.
      const room=to&&!basin?front[to[2]][jc]-to[0]:0,lean=to&&drop>.4&&drop<1.35&&room>.4*drop+.25&&hash(k,i,seed+205)<.5,sE=lean?to[0]+min(room-.15,.25+.42*drop):0,ws=max(.5,hw*1.5+.25)*(1+.5*hash(k,i,seed+207)),tilt=(hash(k,i,seed+209)-.5)*.5
      const slab=(u,x)=>[s0-.1+(sE-s0+.1)*u,top_-.14+(y1+.02-top_+.14)*u**1.12+tilt*.4*x*(.3+u)-.34*abs(x)**7+.09*(vn(x*2.3+id*9,u*3.1+k)-.5)+.05*(vn(x*5.1,u*7+id*5)-.5)]
      if(lean){
        const r_=[];for(let r=0;r<=9;r++){const u=min(1,r/8),l=[];for(let j=0;j<=10;j++){const x=j/5-1,[q_,y]=slab(u,x),t=c+x*ws*(.62+.38*u+.12*vn(u*4+id*3,j>5?2.2:7.7));l.push([wx(q_+(r>8?.05:0),t),y-(r>8?.5:0),wz(q_+(r>8?.05:0),t)])}r_.push(l)}
        strip(R,r_,()=>[.5,.6,.55,1],(r,j)=>[1-.35*abs(j/5-1)**3,(c+(j/5-1)*ws)/wide,dir(s0),.5*id+.05],null,false,(r,j)=>[.5+.02*j,.5])
      }
      for(let r=0;r<=m;r++){
        const lip=r<2,f=lip?0:drop*((r-1)/(m-1))**1.35,t=sqrt(2*f/G),b=wid(t),line=[],nums=[]
        for(let j=0;j<=n;j++){
          const x=(j/n*2-1)*1.7,u=c+x*b+sway*t,g=max(0,1-x*x),jj=clamp(Math.round((u/wide+1)*.5*(NT-1)),0,NT-1)
          // (round in front like a jet, its sides hang back)
          const bow=bulk*g*smooth(0,.16,t)+.05,s=lip?s0-(r?0:.3):s0+from.v*t*(.82+.18*g)+bow,y=lip?max(top_-.05*(1-g)-(r?.03:0),min(plane(k,jj)+.015,top_+.03)):top_-.02-f*drop_/drop
          if(lean&&!lip){const v=(r-1)/(m-1),b_=hl+(ws*(.5+.3*v)-hl)*smooth(-.1,.75,v),X_=x*b_/ws,[q_,y_]=slab(v,clamp(X_,-1,1));line.push([wx(q_+.02,c+X_*ws),y_+.035+.05*g*(1-v),wz(q_+.02,c+X_*ws)]);nums.push([x,from.tau+1.6*sqrt(drop/G)*2*v,.42*f,Qi/(2*b_)]);continue}
          line.push([wx(s,u),y,wz(s,u)]);nums.push([x,from.tau+t,lip?(r?-.02:-.3):f,Qi/(2*b)])
        }
        rows.push(line);info.push([b,nums,drop-f])
      }
      nastro(rows,(r,j)=>info[r][1][j],(r,j)=>[clamp(from.air+.5*sqrt(max(0,drop-info[r][2])),0,1),info[r][2],3,2*floor(16*id)],(r)=>[info[r][0],id,film])
      for(let j=max(0,ends[0]);j<=ends[1];j++)left[j]*=.25
      if(!to)return
      // Where it strikes: a white burst that stands a moment before the rock, and
      // a splash that runs out from it over the ledge.
      const b=wid(T1),force=min(1,.35+.5*sqrt(drop*Qi))*(1-.75*film),ke=to[2],sl=lean?sE:to[0],yl=to[1],tl=lean?c:c+sway*T1,soft_=lean?.55:1,h=(.3+.42*sqrt(drop))*(.6+.8*min(1,Qi*1.6))*soft_*(basin?1.45:1),w_=((lean?ws*.95:b*1.35)+.2+.16*drop*soft_)*(basin?1.4:1),far=max(sl+.1+bulk*.6,!basin&&front[ke][jc]-sl<1.1?front[ke][jc]+.07:0)
      nastro([0,1,2,3,4].map(r=>Array.from({length:7},(_,j)=>{const x=j/3-1,y=(r-1)/3;return [wx(far+.12*y+.08*(1-x*x),tl+x*w_),yl+y*h,wz(far+.12*y+.08*(1-x*x),tl+x*w_)]})),(r,j)=>[j/3-1,from.tau+T1,(4-r)/3,Qi],()=>[1,0,4,2*floor(16*id)],()=>[force,id,0])
    })
  }
  // A fall that passes several beds is one curtain: its pattern changes only
  // where most of the water has touched down.
  let own=2*floor(16*hash(first,seed,53))
  for(let k=first;k<K;k++){
    const row=path[k],up=k>first?j=>min(row[j].from.y0,plane(k-1,j)+row[j].from.free*.05):j=>row[j].from.y0
    if(k>first){
      let hit=0,all=1e-9;for(const p of path[k-1]){all+=p.q;if(p.land.hit>=0)hit+=p.q}
      if(hit/all>.5)own=2*floor(16*hash(k,seed,53))
      // Falling water stands in three veils, one before the other: a film that
      // clings to the rock, the main strands, and threads thrown farther out.
      const Q=soften(row.map((p,j)=>thin[p.from.k]?thin[p.from.k][j]:p.q)),m=clamp(Math.ceil((E[k-1]-E[k])/.3),1,6);let tall=0
      const fan=S.rock.round?null:row.map((_,j)=>{let s=0,w=1e-9;const R=Math.ceil(1.6/dt);for(let i=-R;i<=R;i++){const c=j+i;if(c<0||c>=NT)continue;const g=exp(-((i*dt/.6)**2))*Q[c]**1.5;s+=g*TT(c);w+=g}const c=s/w;return w>1e-7?clamp(.34*(TT(j)-c),-.3,.3)+.5*(vn(c*.8+(row[j].from.k||0)*7.7,seed+1.3)-.5):0})
      for(let j=0;j<NT;j++)if(Q[j]>.004)tall=max(tall,row[j].from.y0-low[k][j])
      for(const lay of tall>.5&&!lite?S.rock.ledge?[0,1]:[0,1,2]:[1]){
        const rows=[],T_=[],speed=lay===0?.45:lay===2?1.32:1
        for(let r=0;r<=m;r++){
          const line=[],times=[]
          for(let j=0;j<NT;j++){
            const w=row[j].from,y1=plane(k,j)+(row[j].land.hit>0?.03:0),ya=min(w.y0,up(j)),y=ya+(y1-ya)*r/m,fall=max(0,w.y0-y),t=sqrt(2*fall/G),h=clamp((plane(k-1,j)-y)/max(.05,E[k-1]-E[k]),0,1)
            // Every notch of the lip throws its strand another way.
            const fold=.66+.68*vn(TT(j)*(lay===2?3.3:2.2)+lay*9.7,(w.k||0)*1.31+seed),s=max(w.s0+w.v*speed*fold*t,front[k-1][j]+(base[k-1][j]-front[k-1][j])*h+(.03+.02*lay+.3*S.rock.round)*h)
            const tt=TT(j)+(fan?fan[j]*t*(lay===2?1.5:1):0);line.push([wx(s,tt),y,wz(s,tt)]);times.push([t,fall,y-low[k][j]])
          }
          rows.push(line);T_.push(times)
        }
        // (What fell from a lip farther up is torn where that lip is, not by the beds it passes.)
        const tear=Uint8Array.from({length:NT+1},(_,j)=>{if(!j||j>=NT)return 0;const a=row[j].from.k??-1,b=row[j-1].from.k??-1;return a!==b?1:rips[a<0?k-1:a][j]}),end=rows[m];for(let j=1;j<NT;j++)if(hypot(end[j][0]-end[j-1][0],end[j][2]-end[j-1][2])>.62)tear[j]=1
        strip(W,rows,(r,j)=>{const w=row[j].from,[t,fall]=T_[r][j];return [TT(j),w.tau+t,fall,Q[j]*(S.Q>2?2:1)]},(r,j)=>{const w=row[j].from,[,fall,above]=T_[r][j];return [clamp(w.air+.62*sqrt(fall),0,1),above,lay,own]},tear,true)
      }
    }
    let longest=0;for(let j=0;j<NT;j++)if(row[j].land.hit>=0)longest=max(longest,front[k][j]-row[j].land.s)
    const m=clamp(Math.ceil(longest/(S.rock.ledge?.33:.4)),1,S.rock.ledge?14:9)
    const run=(r,j,lim=front[k][j])=>{const p=row[j],l=p.land;if(l.hit<0)return [l.s,plane(k,j),0,0];const u=r/m,ell=max(0,lim-l.s),s=l.s+ell*u;return [s,(brim?min(plane(k,j)+p.depth*(1-.3*u),max(brim[j],plane(k,j)+.02)):plane(k,j)+p.depth*(1-.3*u))+.012-(open&&s<0?.6*smooth(0,1.6,-s):0),ell*u/p.speed,u]}
    // Water that shoots past this bed does not lie on it.
    const some=Uint8Array.from({length:NT+1},(_,j)=>j&&j<NT&&(gaps[k][j]||(row[j].land.hit<0)!==(row[j-1].land.hit<0))?1:0)
    const brim=S.rock.ledge?Float64Array.from({length:NT},(_,j)=>{let m=-1e9;for(let i=-Math.round(.6/dt);i<=Math.round(.6/dt);i++)m=max(m,plane(k,clamp(j+i,0,NT-1))-.08*abs(i*dt));return m+.03}):null
    const lay=(cols,lims)=>{
      const rows=[],dry=[];for(let r=0;r<=m;r++)rows.push(cols.map((j,i)=>{const [s,y]=run(r,j,lims?.[i]),x=wx(s,TT(j)),z=wz(s,TT(j)),e=plane(k,j),up=swell(k,j,x,z,e)-e;dry.push(1-smooth(.1,.38,up));return [x,y+min(up,.4),z]})) // (where the rock swells over the hill, the water runs over the swelling)
      strip(W,rows,(r,i)=>{const j=cols[i],p=row[j],[,,age,u]=run(r,j,lims?.[i]);return [TT(j),p.land.hit<0?0:p.arrive+age,0,p.land.hit<0?0:(p.q+(p.out-p.q)*u)*dry[r*cols.length+i]]},
        (r,i)=>{const p=row[cols[i]],[,,age]=run(r,cols[i],lims?.[i]);return p.land.hit<0?[0,9,0,own+1]:[p.air*exp(-1.1*age),age,p.land.hit>0?min(1.6,sqrt(p.land.fall)*(.5+9*p.q)):0,own+1]},lims?null:some,!lims)
    }
    lay(Array.from({length:NT},(_,j)=>j))
    for(let j=1;j<NT;j++)if(gaps[k][j]&&row[j].land.hit>=0&&row[j-1].land.hit>=0){const e=min(front[k][j],front[k][j-1]);if(e-max(row[j].land.s,row[j-1].land.s)>.1)lay([j-1,j],[e,e])}
  }
  // Blocks that came down: a heap at the foot, single ones along the sides
  // and on the wider ledges. x, y, z, radius, how upright, way of the water.
  const blocks=[],len=S.len,pool=at(S.Y,len-3),put=(s,t,r,i)=>{
    const past=max(0,s-len),x=wx(s,t)+at(DX,s)*past,z=wz(s,t)+at(DZ,s)*past,g=S.ground(x,z),j=clamp(Math.round((t/wide+1)*.5*(NT-1)),0,NT-1)
    let y=-1e9,run=0
    for(let k=first;k<K;k++)if(front[k][j]>s){y=S.settle(k,j,x,z,plane(k,j));run=path[k][j].out;if(front[k][j]-s<r*(S.rock.ledge?.9:.5))return;const e=S.rock.ledge?Math.ceil(r*.9/dt):0;for(let i=-e;i<=e;i++)run=max(run,path[k][clamp(j+i,0,NT-1)].out);break}
    // A big one stands beside the current, a small one may lie in it.
    if(s<len-3&&r>.24&&run>.03&&!(S.rock.rough&&r>.42))return
    y=max(y,g<-900?-1e9:g);if(s>len-2.5)y=max(y,pool-.35)
    // It must lie on something: two thirds of its foot on rock or earth.
    if(S.rock.ledge&&r>.25){let bare=0;for(let i=0;i<6;i++){const a=i*1.0472,u=s+.7*r*Math.cos(a),v=t+.7*r*Math.sin(a),jj=clamp(Math.round((v/wide+1)*.5*(NT-1)),0,NT-1),X_=wx(u,v),Z_=wz(u,v);let top=S.ground(X_,Z_);for(let k=first;k<K;k++)if(front[k][jj]>u){top=max(top,plane(k,jj));break}if(u>len-2.5)top=max(top,pool-.35);if(top<y-.1)bare++}if(bare>2)return}
    if(y>-1e8)blocks.push([x,y,z,r,.45+.55*hash(i,seed,37),at(DX,s),at(DZ,s),s>len-3?.8:0])
  }
  const heap=half>3?1:.55
  for(let k=max(1,first);k<K;k++)for(const e of [0,1]){
    const h=hash(k,e,seed+81),t=S.ends[k][e],j=clamp(Math.round((t/wide+1)*.5*(NT-1)),0,NT-1)
    if(h<.8)put(front[k][clamp(j+(e?-2:2),0,NT-1)]-.25-.5*hash(k,e,seed+83),t+(e?-1:1)*.4*(hash(k,e,seed+85)-.45),(.2+.62*hash(k,e,seed+87)**2.2)*heap,k*2+e+400)
  }
  for(let k=0,n=14+half*6;k<n;k++){const a=hash(k,seed,31),b=hash(k,seed,32),c=hash(k,seed,33);put(len-4+(4+2.4*half)*a,(b*2-1)*(half*1.25+1.5)*(1.25-.5*a),(.2+1.05*c*c*c+.2*c)*heap,k)}
  for(let k=0,n=min(110,len*wide*.17);k<n;k++){const a=hash(k,seed,41),b=hash(k,seed,42),c=hash(k,seed,43);put(1+a*(len-4),(b*2-1)*(wide-1),(.12+.8*c**5+.2*c*c)*heap,k+50)}
  // What high water has brought down lies at the foot, some of it as big as a car.
  for(let k=0;k<(S.massi||0);k++){const a=hash(k,seed,131),b=hash(k,seed,133),c=hash(k,seed,135);put(len-7+15*a,(b*2-1)*(4+5.5*a),.65+1.25*c*c,k+900)}
  if(S.rock.rough)for(let k=0,n=min(90,len*1.1);k<n;k++){const a=hash(k,seed,141),b=hash(k,seed,143),c=hash(k,seed,145);put(.5+a*(len-1.5),(b*2-1)*(half*1.05+.4),.44+.75*c*c*c,k+1200)}
  hits.sort((a,b)=>b.e-a.e)
  return {rock:R,water:W,blocks,hits:hits.map(h=>({...h,x:wx(h.s,h.t),z:wz(h.s,h.t)}))}
}

// ---- how it looks
const rockVertex=/*glsl*/`
attribute vec4 orlo,umido;attribute vec3 giunto;
varying vec3 P,N,Q;varying vec4 A,B;varying vec3 J;
void main(){
  P=position;N=normal;A=orlo;B=umido;J=giunto;Q=P-cameraPosition;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}
`
// A: metres to the lip, metres to the inner corner, 1 tread 0 face, side up.
// B: wetness, place across -1..1, direction of the fall, a number per bed.
// J: place in blocks, across and along; a joint at every whole number. Third:
// metres above the ground.
const rockFragment=/*glsl*/`
varying vec3 P,N,Q;varying vec4 A,B;varying vec3 J;
uniform sampler2D cascRock,cascRockN,cascMoss;
uniform float damp,rain;
${real?'uniform highp sampler2DArray groundMap;\nuniform float groundReady,groundGain[10];':''}
void main(){
  vec3 g=normalize(N);if(!gl_FrontFacing)g=-g;
  // The side of a block that stands out carries the normal of its front: there
  // the triangle itself tells which way it looks.
  vec3 gn=cross(dFdx(Q),dFdy(Q));float gg=dot(gn,gn);
  if(gg>1.e-22){gn*=inversesqrt(gg);if(dot(gn,Q)>0.)gn=-gn;g=normalize(mix(g,gn,smoothstep(.75,.45,dot(g,gn))));}
  // Gneiss is worn round, bluestone breaks square.
  float worn=step(1.5,B.w),bed=B.w-2.*worn;
  vec3 view=cameraPosition-P;float range=length(view);vec3 v=view/max(range,.001);
  float tread=smoothstep(.3,.7,A.z);
  vec3 out_=vec3(cos(B.z),0.,sin(B.z));
  vec4 f=texture2D(fields,P.xz*.23+P.y*vec2(.31,.17)),f2=texture2D(fields,vec2(dot(P.xz,vec2(-out_.z,out_.x))*.09,P.y*1.7+bed*3.));
  // The lips are chipped and worn round: the edge catches the light.
  float lip=1.-smoothstep(0.,mix(.03+.17*f.b*f.b,.3+.2*f.b,worn),A.x);
  g=normalize(mix(g,normalize(vec3(0.,1.,0.)+out_),.75*lip));
  vec3 w=pow(abs(g),vec3(5.));w/=w.x+w.y+w.z;
  vec2 a=P.zy*.42+bed*.7,b=P.xy*.42+bed*.7,c=P.xz*.42+bed*.7;
  vec3 col=texture2D(cascRock,a).rgb*w.x+texture2D(cascRock,b).rgb*w.z+texture2D(cascRock,c).rgb*w.y;
  vec3 ta=texture2D(cascRockN,a).xyz*2.-1.,tb=texture2D(cascRockN,b).xyz*2.-1.,tc=texture2D(cascRockN,c).xyz*2.-1.;
  float close=1.-smoothstep(20.,90.,range);
  vec3 n=normalize(g+(vec3(0.,ta.y,ta.x)*w.x+vec3(tb.x,tb.y,0.)*w.z+vec3(tc.x,0.,tc.y)*w.y)*(.5+.6*close));
  float shale=step(.6,bed)*(1.-worn),tone=shale>.5?(bed-.62)*2.7:bed*1.78;
  col=regionalRock(col*1.25,P,f.a,f.b)*mix(mix(.74+1.05*tone,.56+.5*tone,shale),1.2+.3*bed,worn);
  // Joints: open cracks along the edges of the blocks, some of them healed.
  vec2 jc=J.xy+(f.rg-.5)*.09,jw=fwidth(J.xy)*1.7,jd=abs(fract(jc+.5)-.5)*1.7,ji=floor(jc+.5),jb=floor(jc);
  vec2 has=vec2(step(mix(.58,.3,tread),hash21(vec2(ji.x*1.7+3.,bed*57.))),step(.25,hash21(vec2(ji.y+jb.x*3.1,bed*91.+7.)))*tread);
  float gape=.006+.03*f.b*f.b;
  vec2 cr=has*(1.-smoothstep(vec2(gape),vec2(gape)+max(jw,vec2(.025)),jd))*min(vec2(1.),1.6*gape/max(jw,vec2(1.e-4)));
  float crack=max(cr.x,cr.y)*.7*(1.-.6*worn),seam=max(has.x*exp(-jd.x/.09),has.y*exp(-jd.y/.09))*(1.-.4*worn);
  col*=(.88+.24*hash21(jb+vec2(bed*31.,7.)))*(1.-.6*crack);
  // The beds of the Clove as they stand in the road cuts beside: grey and
  // tan sandstone, every third or so of red shale.
  col=mix(col,dot(col,vec3(.3,.59,.11))*mix(mix(vec3(.94,1.,1.02),vec3(1.24,1.01,.74),smoothstep(.25,.75,.75*tone+.25*f.a)),mix(vec3(1.62,.86,.6),vec3(1.1,1.02,.84),smoothstep(.55,.8,tone)),shale),.9*(1.-worn));
  // Fine lamination in the face of a bed.
  col*=mix(1.,.62+.7*f2.r,(1.-tread)*(.8-.5*worn));
  // A broad face shows the beds it is built of, each a little darker or browner than the next, with open seams between some of them, and the
  // stains that have run down over all.
  float face_=(1.-tread)*(1.-worn);
  if(face_>.02){
    float u=dot(P.xz,vec2(-out_.z,out_.x)),y=P.y*2.3+(f2.g-.5)*.7+(texture2D(fields,vec2(u*.031,P.y*.05)).r-.5)*1.6,k=floor(y),z=abs(fract(y)-.5)*2.,r=hash21(vec2(k,3.7)),aa=fwidth(y)*2.;
    float seam_=step(.38,r)*smoothstep(.8-min(aa,.5),.97,z)*(1.-smoothstep(.35,1.1,aa)),streak=smoothstep(.5,.74,texture2D(fields,vec2(u*.29,P.y*.035)).b);
    col*=mix(1.,(.66+.62*r)*(1.-.62*seam_)*(1.-.42*streak),face_);
    col=mix(col,col*vec3(1.2,.97,.74),face_*step(.62,hash21(vec2(k,9.1)))*.8);
  }
  float ao=(1.-.66*exp(-A.y/.13)*(1.-.35*tread))*(A.w<0.?.3:1.)*(1.-.7*crack);
  float wet=clamp(max(smoothstep(.12,.62,B.x+.5*(f.g-.5)),.75*damp),0.,1.);
  // Algae stain the drip lines nearly black.
  col*=mix(1.,.46-.16*smoothstep(.45,.7,f2.g),wet);
  float dry=1.-smoothstep(.04,.4,B.x),rim=smoothstep(.45,.95,abs(B.y));
  // The hillside creeps over the ends of the ledges: soil and needles a hand
  // deep on the treads, hanging a little over the edges, moss along its rim.
  float bank=smoothstep(.33,.5,abs(B.y))*(1.-smoothstep(.1,.45,B.x)),over=J.z-.45*tread-.6*(f.b-.5)-.4*(f.a-.5);
  float earth=bank*(1.-smoothstep(.08,.5,over)),fringe=bank*(1.-smoothstep(.4,1.3,over));
  col=mix(col,mix(vec3(.055,.035,.021),vec3(.15,.092,.046),.55*f2.g+.45*f.r),earth);
  n=normalize(mix(n,normalize(g+vec3(0.,1.2,0.)),.7*earth));wet*=1.-.8*earth;
  float moss=smoothstep(.5,.64,f.b*.55+.34*tread+.3*rim*dry-.12+.24*fringe-.2*earth+.13*seam*dry+.3*(f.a-.5))*(1.-.6*wet)*(1.-.6*snowCover);
  col=mix(col,texture2D(cascMoss,P.xz*.5+P.y*.2).rgb*vec3(1.05,1.2,.75),moss*.85);
  // Leaves lie on the ledges, thickest in the corner under the next one and
  // caught in the cracks.
  float crowd=tread*(1.-snowCover)*(1.-.75*smoothstep(.35,.9,B.x))*(.13+.55*exp(-A.y/.18)+.5*seam+.3*rim);
  crowd=max(crowd,(.78*earth+.25*fringe)*(1.-snowCover));
  ${real?`// On the earth that creeps over the ends lies what lies on the bank beside it, by the same scan. (Single leaves, one in every square of a grid, were rows of
  // yellow ticks on flat orange steps; ny23a 6054.)
  if(earth>.02&&groundReady>.5&&range<240.){
    vec3 px=dFdx(P),py=dFdy(P),k3=abs(g);bool top=k3.y>.6,est=k3.x>k3.z;
    vec2 u=top?P.xz:est?P.zy:P.xy,ux=top?px.xz:est?px.zy:px.xy,uy=top?py.xz:est?py.zy:py.xy;
    vec4 l=textureGrad(groundMap,vec3(u*.5+.37,1.),ux*.5,uy*.5);vec3 lc=l.rgb*groundGain[1];
    lc=mix(vec3(dot(lc,vec3(.3,.59,.11))),lc,.52)*mix(vec3(.36,.31,.27),vec3(.74,.66,.56),smoothstep(.36,.66,.55*f.r+.45*f2.g))*(.55+.75*smoothstep(.2,.75,l.a));
    float k=sat((earth-.5+.8*(l.a-.5)+.5*(f.a-.5)+.5*(f2.b-.5))*5.+.5)*(1.-snowCover);col=mix(col,lc,k);n=normalize(mix(n,g,.5*k));crowd*=1.-smoothstep(.1,.5,earth);
  }`:''}
  col=mix(col,vec3(.3,.165,.055),.6*crowd*smoothstep(50.,90.,range));
  // (On a side that looks across the creek they are laid out along it.)
  vec2 sd=vec2(-out_.z,out_.x);sd=abs(dot(g.xz,sd))>abs(dot(g.xz,out_.xz))?out_.xz:sd;
  vec2 q=(w.y>.5?P.xz:vec2(dot(P.xz,sd),P.y))*8.5,id=floor(q);float h=hash21(id+.71);
  if(h<crowd&&range<90.){
    vec2 e=fract(q)-.5-(vec2(hash21(id+3.1),hash21(id+8.2))-.5)*.5;float s=h*391.;e=mat2(cos(s),sin(s),-sin(s),cos(s))*e;
    float k=hash21(id+5.3),leaf=1.-smoothstep(.75,1.,length(e*vec2(1.,1.5+k))/(.26+.14*k)+.18*sin(atan(e.y,e.x)*5.));
    vec3 hue=k<.28?vec3(.4,.08,.03):k<.62?vec3(.48,.22,.045):k<.88?vec3(.46,.34,.08):vec3(.2,.12,.06);
    col=mix(col,hue*mix(1.,.55,wet),leaf);
  }
  float sh=surfaceLight(P,g);
  float snow=snowCover*smoothstep(.35,.7,g.y+.4*(f.a-.5))*(1.-smoothstep(.3,.7,B.x));
  col=mix(col,vec3(.8,.83,.88),snow);
  vec3 lit=col*(ambientLight(n,P)*ao+keyLight*sat(dot(n,sun))*sh*mix(.6,1.,ao));
  // The film of water: the sky at a glance, a hard glint toward the sun.
  // Rough rock and a wooded glen: only half the mirror of still water.
  float gloss=wet*(1.-moss*.6)*(1.-snow)*ao,fr=.045+.36*pow(1.-sat(dot(n,v)),4.);
  vec3 R=reflect(-v,n);
  lit+=gloss*fr*mix(bounce,vec3(dot(bounce,vec3(.3,.59,.11))),.5)*(.22+.8*sat(R.y*1.2+.1));
  lit+=gloss*keyLight*sh*(pow(sat(dot(R,sun)),220.)*.5+pow(sat(dot(R,sun)),24.)*.03);
  gl_FragColor=vec4(aerial(lit,P),1.);
}
`
// How the water tears: x opacity, y white, z how thick a strand is here. In
// plain floats, so the preview on the CPU can run the very same lines.
export const velo=/*glsl*/`
vec3 veils(float u,float run,float drop,float above,float q,float air,float lay,float own,float rim){
  float high=drop+above,h=drop/max(high,.05);
  float sway=(texture2D(fields,vec2(u*.31+own*.21,run*.0625)).g-.5)*.26*sqrt(drop);
  float U=u+sway+lay*.37;
  // The lip is worn into channels: broad streams, narrow ones and single
  // threads side by side, which part and join again on their way down.
  float broad=texture2D(fields,vec2(U*.15+own*.37,.29+own*.11+lay*.23+.03*h)).g;
  float held=texture2D(fields,vec2(U*.53+own*.137,.37+own*.23+lay*.19+.055*h)).r;
  float thread=texture2D(fields,vec2(U*1.25+own*.31,.61+own*.17+.05*h)).b;
  float body=texture2D(fields,vec2(U*.71+own*.11,run*.4375)).b;
  float lace=texture2D(fields,vec2(U*1.9+.23*body,run*1.125)).a;
  float fine=texture2D(fields,vec2(U*4.7+.31,run*2.25)).a;
  float n=.3*broad+.27*held+.17*thread+.11*body+.1*lace+.05*fine;
  // It breaks over the lip and again where it strikes; between the two it
  // is torn and lets the rock show. Toward its sides it thins out.
  float lip=exp(-drop/.09),foot=exp(-above/(.1+.11*min(high,3.))),side=smoothstep(0.,(.1+.5*held)*mix(1.,.25,smoothstep(.08,.35,q)),rim);
  float C=(1.-exp(-q/.06))*mix(mix(.96,.8,smoothstep(.1,.8,drop))-.26*smoothstep(.8,3.2,drop),1.12,max(lip,foot))*side;
  // (A whole river in one jet stays nearly closed.)
  C+=.34*smoothstep(.14,.5,q)*side;
  C*=lay<.5?.7:lay>1.5?.5*smoothstep(.2,.8,drop):1.;
  // Threads run in front of each other: even a full stream is streaked.
  float d=n-.5+.3*(C-.52),streak=smoothstep(.36,.62,.5*thread+.3*lace+.2*body),thick=clamp(.15+d/.17,0.,1.)*mix(.58,1.,streak);
  float a=smoothstep(-.035,.075,d)*(.42+.54*thick)*smoothstep(0.,.05+.12*lace,rim)*smoothstep(.0004,.006,q)*mix(.4,1.,smoothstep(.02,.06,q));
  // The faster it falls the more it is drawn out: after three metres a strand is
  // a row of beads and clots with air between them.
  float bead=texture2D(fields,vec2(U*3.1+.7,run*.83)).a,far=smoothstep(.9,3.4,drop)*(1.-.65*smoothstep(.12,.5,q));
  a*=mix(1.,smoothstep(.34,.6,.45*bead+.3*lace+.25*fine+.16*(thick-.5)),.88*far);
  // Drops thrown up at the foot, a glassy film at the lip.
  float spray=foot*smoothstep(.015,.2,q)*side*(.2+.5*lace);
  float film=smoothstep(.003,.03,q)*.4*side*lip*(lay>.5&&lay<1.5?1.:0.);
  // What clings to the rock between the strands: a dark running skin.
  if(lay<.5)film=max(film,smoothstep(.0006,.012,q)*(.03+.3*smoothstep(.42,.72,.6*thread+.4*body))*smoothstep(0.,.5,rim));
  a=max(max(a,film),spray)*smoothstep(-.04,.02+.5*lace*min(1.,.35*high),above);
  // Water that has come down a ledge before is white from the lip on.
  float torn=smoothstep(.12,.45,air),white=clamp((.2+1.1*air)*(.6+.5*thick+.3*max(foot,lip*torn))*mix(smoothstep(-.02,.35,drop),1.,torn),0.,1.);
  return vec3(a,white,clamp(thick*(.76+.32*max(lip*torn,foot))+.22*max(foot,lip*torn),0.,1.));
}
// One tongue: x across it, -1..1 and the loose drops beyond; b half its width in metres.
vec3 lingua(float x,float b,float run,float drop,float above,float q,float air,float id,float film){
  float U=x*b+id*13.7,torn=smoothstep(.15,1.9,drop)*(1.-.4*smoothstep(.35,1.3,q)),fall=max(0.,drop);
  float way=(texture2D(fields,vec2(id*3.1,run*.3125)).b-.5)*min(1.,fall*.8);
  // The lip combs it into a few ropes that keep their place; between them it is thin.
  float rope=texture2D(fields,vec2(U*.8+.2*way,id+.05*fall)).g-.5;
  float line=texture2D(fields,vec2(U*2.1+.1*way+id,run*.3125)).b;
  float fold=texture2D(fields,vec2(U*.9+.3*way,run*.75)).b;
  float clot=texture2D(fields,vec2(U*1.15+.22*fold,run*.875)).a;
  float fine=texture2D(fields,vec2(U*3.3+.2*clot,run*2.25)).a;
  float X=x+way*1.1,core=1.-X*X,n=mix(.6*line+.25*fold+.15*fine,.34*fold+.38*clot+.28*fine,.2+.8*torn)-.5;
  // Whole and smooth where it bends over the edge; then its sides fray, and at
  // last it is a string of clots with the rock behind it.
  float D=core*mix(1.2,.78,torn)+rope*mix(1.1,2.5,torn)+n*mix(1.5,4.,torn)-mix(.12,.2,torn);
  float foot=exp(-above/(.1+.09*min(2.5,drop+above))),all=drop+above,lip=1.-smoothstep(0.,min(.34,.4*all),fall);
  float a=smoothstep(0.,mix(.42,.3,torn),D)*mix(.94,.9,torn);
  // Drops fly beside it.
  float loose=torn*smoothstep(1.65,.7,abs(x))*(.05+.4*smoothstep(.5,.75,.6*fine+.4*clot));
  a=max(a,loose);a=max(a,foot*smoothstep(1.5,.3,abs(x))*(.3+.7*clot));
  a*=smoothstep(-.3,-.03,drop)*mix(1.,.62+.38*smoothstep(-.1,.8,core),torn)*(1.-.38*lip);
  float white=clamp((smoothstep(-.02,min(.5,.55*all),fall)*.85+.3*air)*(.7+.5*clot)+.5*foot,0.,1.);
  a*=mix(1.,.2+.5*smoothstep(.45,.7,.6*line+.4*clot),film);white*=mix(1.,.45,film);
  return vec3(clamp(a,0.,1.),white,clamp(.2+.4*D+1.3*n+.9*rope+.3*foot-.25*lip,0.,1.));
}
// Where it strikes: drops thrown out and up from one spot. x, y from the middle, 1 at the rim.
vec3 spruzzo(float x,float y,float force,float id){
  float r=length(vec2(x,y<0.?y*2.7:y)),w=atan(x,y+.45)*.159;
  float p=texture2D(fields,vec2(w*3.+id*7.3,r*.2-clock*.625)).a,h=texture2D(fields,vec2(w*8.+id*3.1,r*.45-clock*1.1875)).a,l=texture2D(fields,vec2(id*5.3+x*.21,clock*.4375+y*.1)).b;
  float D=(1.-r)*1.25*(.75+.5*l)+(.55*p+.45*h-.5)*2.1-.3;
  return vec3(smoothstep(-.15,1.1,D)*(.28+.42*force)*smoothstep(1.,.45,r),1.,clamp(.45+.5*D,0.,1.));
}
vec3 sheets(float u,float run,float age,float hit,float q,float air,float own,float rim){
  float body=texture2D(fields,vec2(u*.55+own*.13,run*.34375)).b;
  float lace=texture2D(fields,vec2(u*1.4+.4*body,run*.875)).a;
  float fine=texture2D(fields,vec2(u*3.7+.2,run*1.75)).a;
  float draw=texture2D(fields,vec2(u*2.7+.3*body+own*.21,run*.19)).a;
  float n=.24*body+.24*lace+.36*draw+.16*fine;
  // White where it lands; from there it runs off dark and clear, with quick
  // streaks of foam drawn out along its way.
  float side=smoothstep(0.,.08+.4*body,rim),deep=smoothstep(.04,.3,q);
  float W=clamp((1.05*min(1.,hit)*exp(-age*mix(2.6,1.3,deep))+.24*air*exp(-age*.7)+.1*deep)*side,0.,.86);
  float d=n-.5+.42*(W-.5),thick=clamp(.1+d/.18,0.,1.);
  float foam=smoothstep(-.03,.09,d)*smoothstep(0.,.012,q)*smoothstep(0.,.12+.5*lace,rim);
  float a=max(foam*(.42+.5*thick),smoothstep(.0015,.02,q)*side*smoothstep(0.,.35,rim)*(.2+.12*lace+.5*deep));
  return vec3(a,foam*(.6+.4*thick),clamp(.4+d/.24,0.,1.));
}
`
const waterVertex=/*glsl*/`
attribute vec4 corso,aria;attribute vec3 lembo;
varying vec3 P,N,L;varying vec4 A,B;
void main(){
  P=position;N=normal;A=corso;B=aria;L=lembo;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(P-cameraPosition),1.);
}
`
// A: metres across, seconds travelled, metres fallen since the last ledge,
// discharge per metre. B: air in it, seconds since it landed, how hard, 1 on
// a ledge 0 in the air (plus twice the number of its ledge). L: from where to
// where (metres across) this piece of water reaches.
const waterFragment=/*glsl*/`
varying vec3 P,N,L;varying vec4 A,B;
uniform float rain,damp;
void main(){
  vec3 view=cameraPosition-P;float range=length(view);vec3 v=view/max(range,.001);
  float full=max(rain,.5*damp),q=A.w*(1.+2.2*full);
  if(q<2.e-5)discard;
  float own=floor(B.w*.5+.01),u=A.x,run=A.y-clock,drop=A.z,ledge=step(.5,B.w-2.*own),away=smoothstep(80.,300.,range),air=clamp(B.x,0.,1.),lay=B.z;
  float rim=lay>2.5?.5:min(u-L.x,L.y-u);
  vec3 w=lay>3.5?spruzzo(u,L.z>.5?drop:1.-drop,L.x,L.y):lay>2.5?lingua(u,L.x,run,drop,B.y,q,air,L.y,L.z):ledge>.5?sheets(u,run,B.y,B.z,q,air,own,rim):veils(u,run,drop,B.y,q,air,lay,own,rim);
  float a=w.x,white=w.y,thick=w.z;
  // Far off a pixel holds the mean of all this.
  float cover=1.-exp(-q/.045),far=ledge>.5?.3+.4*min(1.,B.z)*exp(-B.y*2.)+.25*air:lay<.5?.3:lay>3.5?.3:lay>2.5?.72*smoothstep(1.5,.5,abs(u)):lay>1.5?.16:.62;
  a=mix(a,cover*far,away);white=mix(white,.45+.45*air,away);thick=mix(thick,.55,away);
  if(ledge>.5)a*=smoothstep(.015,.16,abs(dot(normalize(N),v)));
  if(a<.01)discard;
  if(lay>2.5)u=u*L.x+L.y*13.7;
  float lace=texture2D(fields,vec2(u*1.9,run*1.125)).a,body=texture2D(fields,vec2(u*.62,run*.4375)).b,fine=texture2D(fields,vec2(u*4.7,run*2.25)).a;
  vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
  vec3 T=normalize(vec3(n.z,0.,-n.x)+1.e-4);
  vec3 m=normalize(n+T*(lace-.5)*1.1+T*(body-.5)*.9+vec3(0.,(fine-.5)*.7,0.));
  shadeLite=true;
  float sh=surfaceLight(P+n*.06,n),mu=sat(dot(-v,sun));
  vec3 key=mix(keyLight,vec3(dot(keyLight,vec3(.3,.59,.11))),.4);
  // Falling water is a cloud of drops: bright all round, brighter against
  // the sun; its own strands shade it.
  vec3 day=ambientLight(normalize(m+vec3(0.,.5,0.)),P)*(.7+.35*thick)+key*sh*(.11+.46*sat(dot(m,sun)*.65+.35)+.2*mu*mu*mu);
  // Threads in front of threads: the white is never one flat tone.
  vec3 foamy=day*(lay>2.5?mix(vec3(.3,.345,.365),mix(vec3(1.,1.02,1.03),vec3(.5,.63,.57),lay<3.5?.75*step(.5,fract(L.y*7.31))*smoothstep(1.9,.15,drop)*smoothstep(1.,.2,abs(A.x)):0.),thick):mix(vec3(.32,.36,.37),vec3(.88,.9,.91),thick)*mix(mix(.46,1.1,smoothstep(.36,.62,.55*lace+.45*fine)),.88,.7*away));
  float F0=.02+.98*pow(1.-sat(dot(m,v)),5.);
  vec3 R=reflect(-v,m);
  vec3 glass=day*vec3(.06,.047,.03)+mix(bounce,vec3(dot(bounce,vec3(.3,.59,.11))),.4)*min(F0,mix(.4,.2,ledge))*(.2+.8*sat(R.y+.1))+keyLight*sh*.6*pow(sat(dot(R,sun)),110.);
  vec3 c=mix(glass,foamy,white);
  float ice=0.;
  if(snowCover>.01){
    // Frost: the thin veils stand as ribbed curtains, the strands still run.
    float rib=texture2D(fields,vec2(u*2.3,A.y*.21+drop*.05)).a*.45+texture2D(fields,vec2(u*.71,A.y*.09)).b*.55;
    ice=snowCover*(1.-smoothstep(.45,.85,cover))*smoothstep(.0,.05,cover)*smoothstep(.36,.46,rib+.1)*smoothstep(0.,.12,rim+.3*rib-.1);
    vec3 pane=day*mix(vec3(.22,.33,.37),vec3(.66,.74,.79),smoothstep(.42,.6,rib))+bounce*(.04+.4*F0);
    pane=mix(pane,day*vec3(.84,.87,.92),smoothstep(.5,.85,n.y));
    c=mix(c,pane,ice);a=max(a,ice*.96);
  }
  gl_FragColor=vec4(aerial(c,P),sat(a));
}
`
// ---- the ground as it is drawn (rilievo.js), from above, half a metre fine
export function terra(X,Z,R){
  const S=.5,N=Math.round(2*R/S)+1,h=new Float32Array(N*N).fill(-1e4),o=otherRoad(X,Z,-1e9,0,400)
  const put=(ax,ay,az,bx,by,bz,cx,cy,cz)=>{
    const x0=min(ax,bx,cx),x1=max(ax,bx,cx),z0=min(az,bz,cz),z1=max(az,bz,cz)
    if(x1<X-R||x0>X+R||z1<Z-R||z0>Z+R)return
    const D=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(abs(D)<1e-9)return
    for(let i=max(0,Math.ceil((x0-X+R)/S));i<=min(N-1,floor((x1-X+R)/S));i++)for(let j=max(0,Math.ceil((z0-Z+R)/S));j<=min(N-1,floor((z1-Z+R)/S));j++){
      const x=X-R+i*S,z=Z-R+j*S,u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/D,v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/D,w=1-u-v
      if(u<-1e-6||v<-1e-6||w<-1e-6)continue
      const y=u*ay+v*by+w*cy;if(y>h[j*N+i])h[j*N+i]=y
    }
  }
  // Round a hairpin the far columns of the next chunk can reach over the place.
  const fans=c=>{for(let d=c*CHUNK;d<=(c+1)*CHUNK;d+=CHUNK/2)for(const s of [-1,1])for(const l of [12,45,90,150]){const p=groundPoint(d,s*l);if(hypot(p.x-X,p.z-Z)<R+30)return true}}
  for(let c=max(0,floor((o.d-R-80)/CHUNK));c<=floor((o.d+R+80)/CHUNK);c++){
    if((c<floor((o.d-R)/CHUNK)||c>floor((o.d+R)/CHUNK))&&!fans(c))continue
    const g=bankGrid(c*CHUNK)
    for(const {s,pos:p} of g.sides){
      const t=(a,b,c)=>put(p[3*a],p[3*a+1],p[3*a+2],p[3*b],p[3*b+1],p[3*b+2],p[3*c],p[3*c+1],p[3*c+2])
      for(let r=0;r<CHUNK;r++)for(let j=1;j<COLS;j++){const k=(r+1)*COLS+j;t(k-1,k,k+COLS-1);t(k,k+COLS,k+COLS-1)}
      for(let d=c*CHUNK;d<(c+1)*CHUNK;d+=2)for(let i=16;i<cuts.length-1&&cuts[i]<o.dist+R;i++){
        const a=g.vertex(d,s,i),b=g.vertex(d,s,i+1),e=g.vertex(d+2,s,i),f=g.vertex(d+2,s,i+1)
        put(a.x,a.y,a.z,b.x,b.y,b.z,e.x,e.y,e.z);put(b.x,b.y,b.z,f.x,f.y,f.z,e.x,e.y,e.z)
      }
    }
  }
  return (x,z)=>{
    const fx=clamp((x-X+R)/S,0,N-1.001),fz=clamp((z-Z+R)/S,0,N-1.001),i=floor(fx),j=floor(fz),a=fx-i,b=fz-j,k=j*N+i
    const y=(h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+N]*(1-a)+h[k+N+1]*a)*b
    return y<-5e3?-1e3:y
  }
}
// ---- which falls: those the road passes. A fall that the map gives in
// pieces is named here once, by height and place on its creek.
const WHOLE={
  ny23a:[{bed:'Spruce Creek',y:[327.2,303.7],at:[645,-5019],r:52,half:4.6,wide:20,massi:26,climb:4.2,grain:.25,Q:1.5,seed:3,steps:[.5,.8,.45,1.1,2.7,.7,3.1,1.3,.45,.35,1.2,3.3,.6,2.3,1.5,.8,1.6],logs:[[312.4,5.2,309.3,-3.2,.2]]},
    {bed:'Kaaterskill Creek',y:[145.75,137.7],at:[-691,-3655],r:26,half:6.6,wide:10.7,Q:3,rock:'leap',seed:8}],
  ny86:[{bed:'West Branch Ausable River',y:[146.6,136],at:[250.7,-6512],r:26,half:6.6,wide:11.5,Q:3.4,seed:5}]
}
export function plan(courses){
  const water=typeof location==='undefined'?1:clamp(+new URLSearchParams(location.search).get('falls')||1,.02,4) // (&falls=.06: a dry October)
  const out=[],kind=real.id==='ny23a'?ROCK.flags:ROCK.gneiss,flow=new Map()
  for(const w of WHOLE[real.id]||[]){
    const parts=[]
    for(const c of courses){
      if(c.name!==w.bed)continue
      const on=c.p.map(p=>p[1]<=w.y[0]&&p[1]>=w.y[1]&&hypot(p[0]-w.at[0],p[2]-w.at[1])<w.r),a=on.indexOf(true),b=on.lastIndexOf(true)
      if(a>=0)parts.push({c,a,b})
    }
    if(!parts.length)continue
    flow.set(w.bed,w.Q)
    const line=[];for(const p of parts.flatMap(({c,a,b})=>c.p.slice(a,b+1)).sort((p,q)=>q[1]-p[1]))if(!line.length||hypot(line.at(-1)[0]-p[0],line.at(-1)[2]-p[2])>1.2)line.push(p)
    for(const {c,a,b} of parts){(c.skip??=[]).push([a,b]);if(c.half<=4&&b<c.n-3)c.heap=b}
    out.push({...w,Q:(w.Q??.45)*water,line,rock:w.rock?ROCK[w.rock]:kind,ends:parts})
  }
  // Every other steep run within sight of the road: rapids of less than two
  // metres stay with the ledges of cascate.js.
  courses.forEach((c,ri)=>{
    const near=c.p.map(p=>otherRoad(p[0],p[2],-1e9,0,90).dist),steep=i=>(c.p[i-1][1]-c.p[i][1])/max(.5,c.L[i]-c.L[i-1])>.19&&near[i]>9.5&&near[i-1]>9.5
    for(let i=1;i<c.n;i++){
      if(!steep(i))continue
      let from=i-1,to=i
      // A flat step of up to 7 m belongs to the same fall.
      for(let j=i+1;j<c.n&&near[j]>9.5&&c.L[j]-c.L[from]<64&&c.L[j]-c.L[to]<=8;j++)if(steep(j))to=j
      i=to
      for(const [a,b] of c.skip||[])if(from>=a&&from<b)from=b
      if(from>=to)continue
      const drop=c.p[from][1]-c.p[to][1]
      // Right below a great fall of a brook lie its boulders (torrente.js), not another ledge.
      if(c.heap!=null&&from>=c.heap&&c.L[from]-c.L[c.heap]<14&&drop<4.8)continue
      // (A run may start where the last one ended: a long fall comes in parts.)
      if(drop<1.25||min(...near.slice(from,to+1))>62||c.skip?.some(([a,b])=>to>a&&from<b))continue
      const a=max(0,from-1),b=min(c.n-1,near[to+1]>9.5?to+1:to),big=c.half>4,at=otherRoad(c.p[a][0],c.p[a][2],-1e9,0,90)
      ;(c.skip??=[]).push([a,b])
      const half=big?c.half*.82:c.half*1.05
      // open: right below a bridge of the road one looks down on how the river comes in
      out.push({open:big&&at.dist<30&&bridges.some(([m,n])=>at.d>m-15&&at.d<n+15),ends:[{c,a,b}],line:c.p.slice(a,b+1),half,wide:half*(big?1.45:1.5)+(big?1.2:1.9),Q:water*(flow.get(c.name)??half*(big?.42:.085)),rock:big?drop<5&&kind===ROCK.gneiss?ROCK.sill:kind:kind===ROCK.flags?ROCK.brook:kind,seed:ri*3.7+from,grain:big?.23:.25})
    }
  })
  return out
}
export function saltoMaterials(uniforms,common){
  if(real)groundUniforms(uniforms)
  const rock=new T.ShaderMaterial({name:'Salto • rock',uniforms,vertexShader:rockVertex,fragmentShader:common+rockFragment,side:T.DoubleSide})
  // Blended, so a veil lets the rock through without grain. The alpha of the
  // frame stays as it is (it carries the depth).
  const water=new T.ShaderMaterial({name:'Salto • water',uniforms,vertexShader:waterVertex,fragmentShader:common+velo+waterFragment,side:T.DoubleSide,transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
  return {rock,water}
}
export function geometry(M,a,b,c){
  const g=new T.BufferGeometry(),n=M.p.length/3
  const put=(name,list,k)=>g.setAttribute(name,new T.BufferAttribute(list.fine(),k))
  put('position',M.p,3);put('normal',M.n,3);put(a,M.a,4);put(b,M.b,4);if(c)put(c,M.c,3)
  g.setIndex(new T.BufferAttribute(corto(M.i.fine(),n),1));g.computeBoundingSphere();g.userData.sola=true // (nobody else has these lists: scarico.js)
  return g
}
