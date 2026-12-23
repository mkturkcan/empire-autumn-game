import {BufferAttribute,BufferGeometry} from 'three'
import {wheelProfile} from './rolling.js'

// Wheels with real depth for the garage. The tyre, the brake disc and its bell
// stay those of the car; between them this module turns, sweeps and drills a new
// rim. Frame of a wheel: x outboard, hub at the origin. Built when a wheel is
// chosen, never while driving; one mesh per design, car size and detail.
// Material ids of its own: 21 face, 22 lip, 23 barrel, 24 hardware. The colours
// come from uniforms (officinaMat in livery.js), so a new colour costs nothing.
const {PI,cos,sin,min,max,pow,round,hypot,atan2,abs,sqrt}=Math
const FACE=21,LIP=22,BARREL=23,STEEL=24
const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>min(b,max(a,v)),smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)}

export class Forma{
  constructor(){this.p=[];this.n=[];this.f=[];this.i=[]}
  get count(){return this.p.length/3}
  v(p,n,m,o){
    const l=hypot(n[0],n[1],n[2])||1
    this.p.push(p[0],p[1],p[2]);this.n.push(n[0]/l,n[1]/l,n[2]/l);this.f.push(m,round(clamp(o,.02,1)*255))
    return this.count-1
  }
  // Turned about the axle. Profile [[x,r,o?]...]; corners sharper than half a
  // radian stay edges, the rest is rounded.
  tornio(prof,m,seg,{o=1,from=0,to=2*PI,crease=.5}={}){
    const L=prof.length,t=[]
    for(let j=0;j<L-1;j++){const a=prof[j],b=prof[j+1],l=hypot(b[0]-a[0],b[1]-a[1])||1;t.push([(b[0]-a[0])/l,(b[1]-a[1])/l])}
    const rows=[]
    for(let j=0;j<L-1;j++){
      for(const e of [0,1]){
        const k=j+e,near=e?t[j+1]:t[j-1],own=t[j]
        const soft=near&&own[0]*near[0]+own[1]*near[1]>cos(crease)
        const tx=soft?own[0]+near[0]:own[0],tr=soft?own[1]+near[1]:own[1]
        rows.push({x:prof[k][0],r:prof[k][1],o:prof[k][2]??o,nx:tr,nr:-tx})
      }
    }
    const base=this.count
    for(let k=0;k<=seg;k++){
      const q=from+(to-from)*k/seg,c=cos(q),s=sin(q)
      for(const w of rows)this.v([w.x,w.r*c,w.r*s],[w.nx,w.nr*c,w.nr*s],m,w.o)
    }
    const R=rows.length
    for(let k=0;k<seg;k++)for(let j=0;j<R;j+=2){
      const a=base+k*R+j,b=a+1,c=a+R,d=c+1
      this.i.push(a,b,c,b,d,c)
    }
  }
  // Sections along a path, S[i][j]=[x,y,z,o?]; facets across, smooth along.
  nastro(S,m,{o=1,soft=false,closed=false}={}){
    const I=S.length,J=S[0].length,cols=closed?J:J-1
    const facet=(i,j)=>{ // normal of the strip j at row i
      const a=S[max(0,i-1)][j%J],b=S[min(I-1,i+1)][j%J],c=S[i][j%J],d=S[i][(j+1)%J]
      const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-c[0],d[1]-c[1],d[2]-c[2]]
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=hypot(...n)||1
      return [n[0]/l,n[1]/l,n[2]/l]
    }
    for(let j=0;j<cols;j++){
      const base=this.count
      for(let i=0;i<I;i++){
        const n=facet(i,j)
        let na=n,nb=n
        if(soft){
          const p=closed?facet(i,(j+J-1)%J):j?facet(i,j-1):n,q=closed?facet(i,(j+1)%J):j<cols-1?facet(i,j+1):n
          na=[n[0]+p[0],n[1]+p[1],n[2]+p[2]];nb=[n[0]+q[0],n[1]+q[1],n[2]+q[2]]
        }
        const a=S[i][j],b=S[i][(j+1)%J]
        this.v(a,na,m,a[3]??o);this.v(b,nb,m,b[3]??o)
      }
      for(let i=0;i<I-1;i++){const a=base+2*i;this.i.push(a,a+1,a+2,a+1,a+3,a+2)}
    }
  }
  // A flat cap over a closed ring of points (convex enough for a fan).
  fan(ring,n,m,o=1){
    const c=[0,0,0];for(const q of ring)for(let j=0;j<3;j++)c[j]+=q[j]/ring.length
    const base=this.v(c,n,m,o)
    for(const q of ring)this.v(q,n,m,q[3]??o)
    for(let k=0;k<ring.length;k++)this.i.push(base,base+1+k,base+1+(k+1)%ring.length)
  }
}

const at=(q,r,s,x,o)=>{const c=cos(q),k=sin(q);return [x,r*c-s*k,r*k+s*c,o]}

// One spoke from the hub to the rim. All shapes are functions of t (0 hub, 1
// rim): face height x, half width w, depth d, bevel b, how far the middle is
// hollowed (scoop, metres) and the turn of the path about the axle.
function razza(F,q,{r0,r1,n=12,x,w,d,b=()=>.0025,scoop=()=>0,turn=()=>0,lean=0,m=FACE,shade}){
  const S=[]
  for(let i=0;i<=n;i++){
    const t=i/n,r=mix(r0,r1,t),X=x(t),W=w(t),D=d(t),B=min(b(t),W*.6),k=scoop(t),a=q+turn(t),dark=shade?shade(t):1
    const p=(s,h,o)=>at(a,r,s,X-h+lean*s,o*dark)
    const row=[p(-W,D,.34),p(-W*1.0,B,.86),p(-W+B,0,1)]
    if(k>.0004){const e=W*.5;row.push(p(-e-.0012,0,1),p(-e+.0012,k,.8),p(e-.0012,k,.8),p(e+.0012,0,1))}
    else if(k<-.0004)row.push(p(0,k,1))
    row.push(p(W-B,0,1),p(W,B,.86),p(W,D,.34))
    S.push(row)
  }
  // Rows must agree in length: a pocket that opens and closes keeps its points.
  const J=max(...S.map(r=>r.length))
  for(const r of S)while(r.length<J){const mid=r.length>>1;r.splice(mid,0,r[mid].slice())}
  F.nastro(S,m)
}
function dado(F,q,r,x,size,h,m=STEEL,lite=false){ // hex nut in its recess
  const ring=[],low=[],c=at(q,r,0,x)
  const N=lite?5:6
  for(let k=0;k<N;k++){const a=q+2*PI*k/N;ring.push([x+h,c[1]+size*cos(a),c[2]+size*sin(a),1]);low.push([x-.004,c[1]+size*cos(a),c[2]+size*sin(a),.4])}
  F.nastro([low,ring],m,{closed:true})
  F.fan(ring.map(p=>[p[0],p[1],p[2],.9]),[1,0,0],m)
}
function mozzo(F,x,{r=.034,h=.007,m=STEEL,seg=28}={}){ // centre cap with a rolled edge
  F.tornio([[x-.012,r+.0045,.5],[x+h*.35,r+.004,.85],[x+h*.6,r+.001],[x+h*.45,r-.003,.8],[x+h*.7,r-.008],[x+h,r*.42],[x+h*1.06,0]],m,seg,{crease:.7})
}
// A plate between two radii with one shaped opening per sector. It lies on a
// turned face x(r), so its normals are exact; rays from the middle of the
// opening carry it out to the border, and the sector's four corners get rays of
// their own: no gap between two sectors.
function piastra(F,{sectors,ra,rb,x,hole,edge=.007,m=FACE,n=26,rows=3,phase=0,o=1}){
  const half=PI/sectors,mid=(ra+rb)/2
  const angles=[];for(let i=0;i<n;i++)angles.push(2*PI*i/n)
  const corner=atan2(half*mid,(rb-ra)/2)
  for(const c of [corner,PI-corner,PI+corner,2*PI-corner]){let k=0;for(let i=1;i<n;i++)if(abs(angles[i]-c)<abs(angles[k]-c))k=i;angles[k]=c}
  const slope=r=>(x(r+.001)-x(r-.001))/.002
  const put=(r,a,o,n)=>{const c=cos(a),s=sin(a);return F.v([x(r),r*c,r*s],n??[1,-slope(r)*c,-slope(r)*s],m,o)}
  for(let k=0;k<sectors;k++){
    const q=phase+2*half*k,line=[]
    for(const a of [...angles,angles[0]+2*PI]){
      const h=hole(a),dr=cos(a),ds=sin(a)
      let t=9
      if(abs(dr)>1e-6)t=min(t,(rb-ra)/2/abs(dr))
      if(abs(ds)>1e-6)t=min(t,half*mid/abs(ds))
      // opening in metres about the middle, border in radius and arc
      line.push({r0:hypot(mid+h[0],h[1]),a0:atan2(h[1],mid+h[0]),r1:mid+dr*t,a1:ds*t/mid,n:[-cos(a),-sin(a)]})
    }
    const base=F.count,C=rows+1
    for(const l of line)for(let j=0;j<=rows;j++){const t=j/rows;put(mix(l.r0,l.r1,t),q+mix(l.a0,l.a1,t),j?o:o*.92)}
    for(let i=0;i<line.length-1;i++)for(let j=0;j<rows;j++){const a=base+i*C+j;F.i.push(a,a+1,a+C,a+1,a+C+1,a+C)}
    // The sheet rolls into the opening, then drops: a bevel for the light and a wall.
    const S=[[],[],[]]
    for(const l of line){
      const y=l.r0*cos(l.a0),z=l.r0*sin(l.a0),X=x(l.r0),p=(s,d,o)=>{const Y=y+l.n[0]*s,Z=z+l.n[1]*s;return at(q+atan2(Z,Y),hypot(Y,Z),0,X-d,o)}
      S[0].push(p(0,0,.95));S[1].push(p(.0018,.0016,.82));S[2].push(p(.0024,edge,.32))
    }
    F.nastro(S[0].map((_,i)=>[S[0][i],S[1][i],S[2][i]]),m)
  }
}

// L lip radius, D the outermost x of the rim, B the least x behind which the
// caliper turns. Real wheels are 8 to 12 inches wide; what the eye sees is the
// drop from the lip to the hub.
const disegni={
  // Broad five-spoke, each arm hollowed by a mill, wide where it meets the rim.
  1(F,{L,D,B,lite}){
    const n=5,xh=B+.03,end=L-.011
    for(let k=0;k<n;k++)razza(F,2*PI*k/n,{r0:.045,r1:end,n:lite?4:16,
      x:t=>mix(xh,D-.012,pow(t,1.7)),d:t=>mix(xh,D-.012,pow(t,1.7))-B+.002,
      w:t=>L*(.118+.03*(1-t)*(1-t)*4*.4+.085*pow(t,3.2)),b:()=>.0038,scoop:t=>lite?0:.0095*smooth(.2,.34,t)*(1-smooth(.8,.92,t))})
    F.tornio([[B,.079,.4],[xh-.004,.078,.9],[xh+.001,.074],[xh+.001,.03]],FACE,lite?20:40)
    for(let k=0;k<n;k++)dado(F,2*PI*(k+.5)/n,.0572,xh+.001,.0098,.006,STEEL,lite)
    mozzo(F,xh+.002,{seg:lite?12:28})
    return {lip:'thin'}
  },
  // Fifteen pairs of crossing arms in a turned dish, bolted to a stepped lip.
  2(F,{L,D,B,lite}){
    const n=lite?10:15,xh=B+.026,xr=D-.034,end=L-.036
    for(let k=0;k<n;k++)for(const s of [-1,1])razza(F,2*PI*k/n,{r0:.066,r1:end,n:lite?3:12,
      x:t=>mix(xh,xr,pow(t,1.25))-(s>0?0:.0018),d:t=>.0145-.003*t,turn:t=>s*(2*PI/n)*mix(-.1,1,t),
      w:t=>L*mix(.0155,.0185,t),b:()=>.0024,scoop:()=>lite?0:-.0018})
    F.tornio([[B,.082,.4],[xh-.002,.081,.8],[xh+.003,.077],[xh+.0035,.03]],FACE,lite?18:40)
    // the flange the arms run into, with its ring of small bolts
    F.tornio([[xr-.012,end-.004,.5],[xr+.0005,end-.0035],[xr+.0015,end+.0085],[xr+.001,L-.0235]],FACE,lite?30:72)
    if(!lite)for(let k=0;k<32;k++)dado(F,2*PI*(k+.5)/32,L-.0305,xr+.001,.0034,.0032)
    for(let k=0;k<5;k++)dado(F,2*PI*(k+.5)/5,.0572,xh+.0035,.0092,.005,STEEL,lite)
    mozzo(F,xh+.004,{r:.032,seg:lite?12:28})
    return {lip:'step',from:xr,rim:L-.0235}
  },
  // Ten knives that fall from the lip to the hub.
  3(F,{L,D,B,lite}){
    const n=10,xh=B+.014,end=L-.009
    for(let k=0;k<n;k++)razza(F,2*PI*k/n,{r0:.05,r1:end,n:lite?4:16,
      x:t=>mix(xh,D-.006,pow(t,1.9)),d:t=>mix(xh,D-.006,pow(t,1.9))-B+.004,
      w:t=>L*mix(.066,.043,smooth(0,.45,t))+L*.055*pow(t,5),b:()=>.0042,scoop:t=>lite?0:-.0032})
    F.tornio([[B-.004,.074,.35],[xh-.004,.073,.8],[xh+.001,.069],[xh+.0015,.03]],FACE,lite?20:40)
    for(let k=0;k<5;k++)dado(F,2*PI*(k+.25)/5,.0565,xh+.0015,.0095,.006,STEEL,lite)
    mozzo(F,xh+.002,{r:.031,seg:lite?12:28})
    return {lip:'thin'}
  },
  // Five flat stars deep inside a polished well.
  4(F,{L,D,B,lite}){
    const n=5,xh=B+.012,xr=B+.021,end=L-.030
    for(let k=0;k<n;k++)razza(F,2*PI*k/n+PI/2,{r0:.045,r1:end,n:lite?3:10,
      x:t=>mix(xh,xr,t),d:t=>mix(xh,xr,t)-B+.006,w:t=>L*(.165-.045*smooth(0,.6,t)+.03*pow(t,4)),b:()=>.0055,scoop:t=>lite?0:-.0045})
    F.tornio([[B-.006,.083,.35],[xh-.002,.082,.8],[xh+.0045,.076],[xh+.005,.03]],FACE,lite?20:40)
    for(let k=0;k<5;k++)dado(F,2*PI*(k+.5)/5+PI/2,.0572,xh+.005,.0098,.007,STEEL,lite)
    mozzo(F,xh+.005,{r:.034,h:.012,seg:lite?12:28})
    return {lip:'deep',from:xr-.004,rim:end}
  },
  // Eight stout arms with round-shouldered windows, cast for gravel roads.
  5(F,{L,D,B,lite}){
    const n=8,xf=D-.026,ra=.088,rb=L-.034,rm=(ra+rb)/2,h=(rb-ra)/2
    piastra(F,{sectors:n,ra:.07,rb:L-.022,x:r=>xf-.010*smooth(.62*L,.2*L,r)+.002*smooth(.8*L,L,r),edge:lite?.012:.034,n:lite?12:36,m:FACE,
      hole:a=>{ // a rounded trapezium, wide outside
        const c=cos(a),s=sin(a),w0=rm*sin(PI/n)*.6,e=3.2
        const k=1/pow(pow(abs(c)/h,e)+pow(abs(s)/w0,e),1/e),r=c*k
        return [r*.9+(rm-(.07+L-.022)/2),s*k*(1+.42*r/h)]
      }})
    // a raised rib around every window edge would be cast; a turned ring does it
    F.tornio([[xf-.008,.0905,.8],[xf-.0045,.088],[xf-.0045,.083],[xf-.0095,.08,.8]],FACE,lite?16:48)
    F.tornio([[xf-.0105,.0705],[xf-.0105,.03]],FACE,lite?12:32)
    for(let k=0;k<5;k++)dado(F,2*PI*(k+.5)/5,.0572,xf-.0105,.0102,.009,STEEL,lite)
    mozzo(F,xf-.0095,{r:.033,h:.016,seg:lite?12:28})
    return {lip:'thin',well:.024}
  },
  // A fan: curved blades that lean, a ring around them, a plain boss.
  6(F,{L,D,B,lite}){
    const n=lite?12:18,xr=D-.013,ra=.072,rb=L-.027
    for(let k=0;k<n;k++){
      const S=[],N=lite?3:9,q=2*PI*k/n
      for(let i=0;i<=N;i++){
        const t=i/N,r=mix(ra-.004,rb+.003,t),sweep=.34*pow(t,1.35),x=mix(B+.036,xr,pow(t,1.3)),chord=mix(.30,.255,t)*2*PI/n*3.1*r/1.55
        const a=q+sweep,drop=mix(.020,.028,t)
        S.push([at(a,r,-chord*.5,x-.0062,.5),at(a,r,-chord*.5,x-.0005,.95),at(a,r,-chord*.42,x,1),at(a,r,-chord*.05,x-drop*.18,.95),at(a,r,chord*.3,x-drop*.62,.72),at(a,r,chord*.5,x-drop,.42)])
      }
      F.nastro(S,FACE,{soft:true})
    }
    F.tornio([[xr-.022,rb-.0005,.4],[xr+.001,rb-.0005],[xr+.003,rb+.003],[xr+.003,L-.014],[xr-.002,L-.0125,.7]],FACE,lite?30:80)
    F.tornio([[B,.0755,.4],[B+.034,.0745,.8],[B+.038,.071],[B+.0405,.05],[B+.041,.03]],FACE,lite?18:44)
    for(let k=0;k<5;k++)dado(F,2*PI*(k+.5)/5,.0545,B+.0405,.0088,.004,STEEL,lite)
    mozzo(F,B+.041,{r:.03,seg:lite?12:28})
    return {lip:'thin'}
  },
  // Pressed steel with twelve cooling holes, chrome cap and trim ring.
  7(F,{L,D,B,lite}){
    const n=lite?8:12,ra=.52*L,rb=.87*L,xh=B+.017,crown=D-.030
    const x=r=>r>.60*L?crown-.016*smooth(.74*L,.93*L,r):mix(xh,crown,smooth(.40*L,.60*L,r))
    piastra(F,{sectors:n,ra,rb,x,edge:.008,n:lite?10:28,m:FACE,hole:a=>[.066*L*cos(a)+.018*L,.066*L*sin(a)]})
    const inner=[],outer=[]
    for(let i=0;i<=8;i++){const r=mix(.095,ra,i/8);inner.push([x(r),r])}
    for(let i=0;i<=5;i++){const r=mix(rb,L-.026,i/5);outer.push([x(r)-(i===5?.01:0),r])}
    F.tornio([[xh-.004,.06,.5],...inner],FACE,lite?20:56);F.tornio(outer,FACE,lite?24:64)
    F.tornio([[xh+.002,.1,.6],[xh+.008,.099],[xh+.012,.094],[xh+.0125,.089,.8],[xh+.0165,.085],[xh+.024,.07],[xh+.0285,.045],[xh+.030,.02],[xh+.0302,0]],LIP,lite?20:56,{crease:.8})
    return {lip:'trim'}
  },
  // Closed cover, slots only at the edge where the air should come out.
  8(F,{L,D,B,lite}){
    const n=10,ra=.56*L,rb=L-.013,rm=(ra+rb)/2,h=(rb-ra)/2
    const x=r=>D-.010-.011*sq((r-.8*L)/(.8*L))
    piastra(F,{sectors:n,ra,rb,x,edge:.006,n:lite?10:32,m:FACE,hole:a=>{
      const c=cos(a),s=sin(a),k=1/pow(pow(abs(c)/(h*.70),4)+pow(abs(s)/(L*.034),4),.25);return [c*k,s*k+c*k*.28]}})
    const inner=[];for(let i=0;i<=7;i++){const r=mix(.046,ra,i/7);inner.push([x(r),r])}
    F.tornio(inner,FACE,lite?24:72)
    // two fine turned steps catch the light on an otherwise plain disc
    if(!lite)for(const r of [.40*L,.52*L])F.tornio([[x(r)+.0001,r-.0022],[x(r)+.0013,r-.0012],[x(r)+.0013,r+.0012],[x(r)+.0001,r+.0022]],LIP,72)
    F.tornio([[x(.05)-.01,.0475,.4],[x(.05)-.001,.0465,.9],[x(.05)-.006,.044,.6],[x(.05)-.006,.02,.6]],STEEL,lite?14:36)
    dado(F,0,0,x(.05)-.006,.021,.013,STEEL,lite)
    return {lip:'thin'}
  },
  // Six arms, each splitting in two on the way out; six nuts.
  9(F,{L,D,B,lite}){
    const n=6,xh=B+.026,end=L-.010,X=t=>mix(xh,D-.011,pow(t,1.45))
    const T=r=>(r-.045)/(end-.045)
    for(let k=0;k<n;k++){
      const q=2*PI*k/n,fork=.47
      razza(F,q,{r0:.045,r1:mix(.045,end,fork+.05),n:lite?2:7,x:t=>X(t*(fork+.05)),d:t=>X(t*(fork+.05))-B+.002,w:t=>L*(.112-.022*smooth(0,.7,t)+.012*smooth(.75,1,t)),b:()=>.004,scoop:t=>lite?0:-.0025})
      for(const s of [-1,1])razza(F,q,{r0:mix(.045,end,fork-.07),r1:end,n:lite?3:10,x:t=>X(mix(fork-.07,1,t))-.0004,d:t=>X(mix(fork-.07,1,t))-B+.002,
        turn:t=>s*(.045+.215*pow(t,.92)),w:t=>L*(.052+.028*pow(t,4)),b:()=>.0036,scoop:t=>lite?0:-.002})
    }
    F.tornio([[B,.083,.4],[xh-.003,.082,.8],[xh+.0015,.078],[xh+.002,.03]],FACE,lite?18:44)
    for(let k=0;k<6;k++)dado(F,2*PI*(k+.5)/6,.060,xh+.002,.0102,.008,STEEL,lite)
    mozzo(F,xh+.002,{r:.036,h:.012,seg:lite?12:28})
    return {lip:'thin'}
  },
}
const sq=v=>v*v
const spokes={1:5,2:15,3:10,4:5,5:8,6:18,7:12,8:10,9:6}

// The rim itself: bead flange outside, the well, the inner flange.
function canale(F,{L,D,hw,lite},how){
  const seg=lite?48:88,edge=[[hw*.905,L+.0045,.6],[D-.0015,L+.0052],[D+.0012,L+.0025],[D+.0012,L-.0045],[D-.002,L-.0078]]
  const back=-hw*.88
  let start,inner
  if(how.lip==='step'){ // two polished steps down to the bolted flange
    start=[...edge,[D-.012,L-.0085],[D-.0145,L-.0165],[how.from+.004,how.rim],[how.from+.001,how.rim]];inner=how.rim
  }else if(how.lip==='deep'){
    start=[...edge,[D-.009,L-.0095],[D-.013,how.rim+.0065],[how.from+.016,how.rim+.003],[how.from+.003,how.rim]];inner=how.rim
  }else if(how.lip==='trim'){
    start=[...edge,[D-.003,L-.012],[D-.0085,L-.019],[D-.022,L-.024],[D-.045,L-.0245]];inner=L-.0245
  }else{start=[...edge,[D-.0105,L-(how.well??.0125)]];inner=L-(how.well??.0125)}
  F.tornio(start,LIP,seg,{crease:.62})
  const last=start[start.length-1][0]
  F.tornio([[last,inner,.62],[.055,L-.030,.42],[.02,L-.034,.3],[-.02,L-.034,.24],[back+.02,L-.018,.24],[back,L+.002,.3]],BARREL,lite?36:64,{crease:1.2})
}

// The light bodies, on which the opponents race, stand on tyres of eighteen sides. The same section,
// with a belly in the wall and a round shoulder, turned in forty-eight.
const GOMMA=6
export function gomma(F,source){
  const {position,finish}=source.attributes,p=position.array,f=finish.array,rings=new Map()
  for(let i=0;i<position.count;i++)if(f[2*i]===GOMMA){
    const x=p[3*i],r=hypot(p[3*i+1],p[3*i+2]),k=round(x*500)+' '+round(r*500),g=rings.get(k)??rings.set(k,{x:0,r:0,o:0,n:0}).get(k)
    g.x+=x;g.r+=r;g.o+=f[2*i+1]/255;g.n++
  }
  const s=[...rings.values()].filter(g=>g.n>9).map(g=>[g.x/g.n,g.r/g.n,g.o/g.n])
  if(s.length!==6)return false
  const foot=min(...s.map(q=>q[1]))-.05
  s.sort((a,b)=>Math.atan2(a[1]-foot,a[0])-Math.atan2(b[1]-foot,b[0])) // from the outer bead over the tread
  const [a,b,c,d,e,g]=s,on=(p,q,t,out,up)=>[mix(p[0],q[0],t)+out,mix(p[1],q[1],t)+up,mix(p[2],q[2],t)]
  const prof=[a,on(a,b,.28,.0052,0),on(a,b,.68,.0044,0),b,on(b,c,.36,.0042,.0030),on(b,c,.72,.0034,.0030),c,
    d,on(d,e,.28,-.0034,.0030),on(d,e,.64,-.0042,.0030),e,on(e,g,.32,-.0044,0),on(e,g,.72,-.0052,0),g]
  F.tornio(prof,GOMMA,48,{crease:.8})
  return true
}

// Everything of the car's own wheel that is not rim: tyre with its mould marks,
// disc, bell.
function resto(source,L,nuda=false){
  const {position,normal,finish,faro}=source.attributes,p=position.array,f=finish.array,idx=source.index.array
  const keep=i=>{const m=f[2*i],r=hypot(p[3*i+1],p[3*i+2]);if(L===0)return m!==GOMMA;return m===6&&!nuda||m===3&&r>L-.004&&abs(p[3*i])<9&&(r>L+.004||p[3*i]>0)||p[3*i]>=.0135&&p[3*i]<.0575&&r<.82*L+.012&&(m===17||m===15||m===3)}
  const map=new Int32Array(position.count).fill(-1),P=[],N=[],M=[],I=[],A=[]
  for(let t=0;t<idx.length;t+=3){
    if(!keep(idx[t])||!keep(idx[t+1])||!keep(idx[t+2]))continue
    for(let k=0;k<3;k++){
      const i=idx[t+k]
      if(map[i]<0){map[i]=P.length/3;P.push(p[3*i],p[3*i+1],p[3*i+2]);N.push(normal.getX(i),normal.getY(i),normal.getZ(i));M.push(f[2*i],f[2*i+1]);for(let k=0;k<4;k++)A.push(faro?faro.array[4*i+k]:k===3?127:0)}
      I.push(map[i])
    }
  }
  return {P,N,M,I,A}
}
export function forma(design,{L,hw,lite=false}){
  const F=new Forma(),D=hw*.985,B=lite?.058:.0715
  const how=disegni[design](F,{L,D,B,hw,lite});canale(F,{L,D,hw,lite},how)
  return F
}
const cache=new Map()
// The whole wheel for a car; design 0 is the one it was built with.
export function cerchio(data,design){
  const serie=!design||!disegni[design]
  if(serie&&!data.lite)return data.wheel
  const key=(data.model??data.id)+(data.lite?'l':'f')+design
  if(cache.has(key))return cache.get(key)
  const [L,hw]=wheelProfile(data.variant??data.id)
  const F=serie?new Forma():forma(design,{L,hw,lite:data.lite}),nuda=!!data.lite&&gomma(F,data.wheel)
  if(serie&&!nuda){cache.set(key,data.wheel);return data.wheel}
  const old=resto(data.wheel,serie?0:L,nuda),n0=old.P.length/3,n=n0+F.count
  const p=new Float32Array(3*n),nr=new Int16Array(3*n),f=new Uint8Array(2*n),faro=new Int8Array(4*n),i=new Uint32Array(old.I.length+F.i.length)
  p.set(old.P);p.set(F.p,3*n0);f.set(old.M);f.set(F.f,2*n0)
  for(let k=0;k<old.N.length;k++)nr[k]=round(clamp(old.N[k],-1,1)*32767)
  for(let k=0;k<F.n.length;k++)nr[3*n0+k]=round(clamp(F.n[k],-1,1)*32767)
  faro.set(old.A);for(let k=n0;k<n;k++)faro[4*k+3]=127 // (what the tire says of its cuts and letters: pneumatici.js)
  i.set(old.I);for(let k=0;k<F.i.length;k++)i[old.I.length+k]=F.i[k]+n0
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(p,3))
  g.setAttribute('normal',new BufferAttribute(nr,3,true))
  g.setAttribute('finish',new BufferAttribute(f,2))
  g.setAttribute('faro',new BufferAttribute(faro,4,true))
  g.setIndex(new BufferAttribute(i,1))
  g.computeBoundingSphere()
  g.name='Wheel '+design
  cache.set(key,g)
  return g
}
export function montaCerchi(car,design){
  const g=cerchio(car.data,design)
  car.cerchio=design||0
  car.razze=spokes[design]??0 // how many spokes the shutter blurs (rolling.js)
  for(const w of car.rims)w.geometry=g
  return g
}
