// Shared by the crowns of the hardwoods (chioma.js) and the conifers (conifere.js):
// measures of the species, forms, light field, wood, cards.
import * as T from 'three'

const {sin,cos,sqrt,abs,min,max,PI,pow,exp,floor,round,hypot,atan2}=Math
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const mix=(a,b,t)=>a+(b-a)*t
export function random(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const len=a=>hypot(a[0],a[1],a[2])
export const norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]}
export const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
export const rot=(v,k,a)=>{const c=cos(a),s=sin(a),x=cross(k,v),d=dot(k,v)*(1-c);return [v[0]*c+x[0]*s+k[0]*d,v[1]*c+x[1]*s+k[1]*d,v[2]*c+x[2]*s+k[2]*d]}
export const UP=[0,1,0]
export const jit=(R,k)=>[(R()-.5)*2*k,(R()-.5)*2*k,(R()-.5)*2*k]

// Base heights, bole radius and top match arbor.js / vegetation.js (scatter.js
// scales by height, the shader thins the bole about its axis).
export const kinds=[
  // red oak, beech: stout bole, wide crooked limbs, broad rounded crown
  {height:17.37,broad:true,r0:.36,bole:3.9,top:12.6,centre:[0,10.5,0],radii:[7.2,6.5,7.2],puffs:46,puff:[1.35,2.05],flat:.66,droop:.35,row:0,crook:.3,dense:1,leafy:.2},
  // sugar, red maple: clear bole, ascending limbs, full oval crown in layers
  {height:17.39,broad:true,r0:.3,bole:4.1,top:13.8,centre:[0,10.8,0],radii:[6.3,6.5,6.3],puffs:50,puff:[1.2,1.9],flat:.6,droop:.42,row:1,crook:.18,dense:1.15,leafy:.2},
  // paper birch, aspen: slender leader to the top, narrow airy crown
  {height:20.26,broad:true,r0:.17,bole:5.2,top:19.4,centre:[0,11.7,0],radii:[3.9,8.1,3.9],puffs:46,puff:[.85,1.35],flat:.8,droop:.62,row:2,crook:.2,dense:.8,leafy:.15,airy:true},
  // eastern hemlock: broad soft cone, nodding leader, drooping flat sprays
  {height:20.5,r0:.3,base:4.9,first:2.1,whorl:.5,per:3.2,exp:.85,row:3,nod:true,sag:.3,dense:.5},
  // balsam fir, red spruce: narrow spire in tiers, tips turned up
  {height:14.92,r0:.19,base:1.93,first:.35,whorl:.33,per:5,exp:1.12,row:4,sag:.12,dense:1.1}
]
// White pine is grown from the hemlock's limbs: the crown moves up the bole,
// limbs level out and carry their plumes in open, uneven tiers, widest in the
// lower third, and a few of them reach far out of the outline.
// Keep in step with pineForm in fogliame.js.
export function pineForm(x,y,z,stem=false){
  if(stem)return [x,y,z]
  const H=20.5,t=clamp((y-2.1)/18.4),arm=hypot(x,z),az=atan2(z,x)
  const f=min(2.3,max(.5,(3.1+1.25*smooth(0,.28,t)-3.8*pow(t,1.55))/(4.9*pow(max(.02,1-t),.85))))*(1+.3*sin(az*2+floor(t*7)*2.1)+.18*sin(az*3+floor(t*7)*1.3))
  return [x*f,H*.36+y*.64+.7*smooth(.75,1,t)+arm*(.1+.16*sin(az*5+floor(t*9)*2.4)**2)*(1-t*.6),z*f]
}
// Four habits from one fir, so that no two neighbours are the same spire: slim
// balsam fir, broad uneven spruce, spruce with hanging boughs, a gappy veteran
// that leans to its light. v 0..3; width at the foot, unevenness, droop, bias.
// Keep in step with firForm in fogliame.js.
export const habits=[[1,.1,-.03,.08],[1.2,.2,.05,.15],[1.32,.15,.3,.08],[1.1,.32,.13,.28]]
export function firForm(x,y,z,v){
  const [wide,rough,droop,bias]=habits[v],t=clamp(y/14.92),arm=hypot(x,z),c=arm>1e-4?x/arm:1,s=arm>1e-4?z/arm:0
  const a=y*2.3+v*2.1,b=y*5.3+v*4.7,w=v*1.9
  const f=max(.3,mix(wide,1,t)*(1+rough*(.6*(sin(a)*c+cos(a)*s)+.4*(sin(b)*(c*c-s*s)-cos(b)*2*s*c))+bias*(c*cos(w)+s*sin(w))))
  return [x*f,y>.3?max(.12,y-droop*arm*arm*f*(1-.75*t)):y,z*f]
}
export const coneR=(k,y)=>k.base*pow(clamp(1-(y-k.first)/(k.height-k.first)),k.exp)

// ---------------------------------------------------------------- light
// Foliage density on a grid, marched along 14 directions: mean visibility and
// first moment of the opening.
const dirs=[];for(let i=0;i<14;i++){const z=1-2*(i+.5)/14,a=i*2.39996,r=sqrt(1-z*z);dirs.push([r*cos(a),z,r*sin(a)])}
export function lightField(density,lo,hi,n=34){
  const s=[(hi[0]-lo[0])/n,(hi[1]-lo[1])/n,(hi[2]-lo[2])/n],g=new Float32Array(n*n*n)
  for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++)g[(k*n+j)*n+i]=density([lo[0]+(i+.5)*s[0],lo[1]+(j+.5)*s[1],lo[2]+(k+.5)*s[2]])
  return p=>{
    let a=0,b=[0,0,0]
    for(const d of dirs){
      let od=0
      for(let t=.18,h=.3;t<9;t+=h,h*=1.22){
        const i=floor((p[0]+d[0]*(t+h*.5)-lo[0])/s[0]),j=floor((p[1]+d[1]*(t+h*.5)-lo[1])/s[1]),k=floor((p[2]+d[2]*(t+h*.5)-lo[2])/s[2])
        if(i<0||j<0||k<0||i>=n||j>=n||k>=n)continue
        od+=g[(k*n+j)*n+i]*h
      }
      const v=exp(-od);a+=v;b=add(b,d,v)
    }
    return {a:a/14,b:len(b)>1e-3?norm(b):UP}
  }
}

// ---------------------------------------------------------------- wood
export function curve(p0,p1,out,R,crook,segs){
  // leaves along `out`, arrives rising a little; crooked, never kinked
  const L=len(sub(p1,p0)),c1=add(p0,out,L*.42),c2=add(p1,[0,-1,0],L*.16),pts=[p0]
  let off=[0,0,0]
  for(let i=1;i<=segs;i++){
    const t=i/segs,a=lerp(p0,c1,t),b=lerp(c1,c2,t),c=lerp(c2,p1,t)
    off=add(off,jit(R,crook*L/segs*.35))
    pts.push(add(lerp(lerp(a,b,t),lerp(b,c,t),t),off,sin(t*PI)))
  }
  return pts
}
export function builder(){
  const pos=[],nor=[],uv=[],info=[],idx=[],lato=[],asse=[],vento=[]
  return {pos,info,idx,lato,vento,
    // sprays also carry their offset from the socket and their face (turned)
    // w (attribute vento, for the wind): metres along the wood from the trunk (a side
    // branch and its twigs: where they leave the limb) | metres along the side branch
    // (a twig: at its socket) | number of the limb + slenderness in the fraction |
    // number of the side branch + phase of the twig in the fraction
    v(p,n,u,v,i,l,d,w){vento.push(w?w[0]:0,w?w[1]:0,w?w[2]:0,w?w[3]:0);pos.push(p[0],p[1],p[2]);nor.push(n[0],n[1],n[2]);uv.push(u,v);info.push(i[0],i[1],i[2],i[3]);lato.push(l?l[0]:0,l?l[1]:0,l?l[2]:0);asse.push(d?d[0]:0,d?d[1]:0,d?d[2]:0);return pos.length/3-1},
    geometry(){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('info',new T.Float32BufferAttribute(info,4))
      g.setAttribute('lato',new T.Float32BufferAttribute(lato,3));g.setAttribute('asse',new T.Float32BufferAttribute(asse,3));g.setAttribute('vento',new T.Float32BufferAttribute(vento,4))
      g.setIndex(pos.length/3<65536?new T.BufferAttribute(new Uint16Array(idx),1):new T.BufferAttribute(new Uint32Array(idx),1))
      g.computeBoundingSphere()
      return g
    }}
}
// (b.skin(point): normal of the wood a limb grows out of and how much of it counts
// there, so the light runs over the joint.)
// Tapered tube. Bark lies ~.8 m per repeat. Order 0 is the bole: never quite round,
// swollen where a limb leaves it (b.knots: height, bearing, radius of each). Its
// foot widens in the vertex shader, along the ground as it lies there (colletto
// in fogliame.js): every tree stands at its own depth in its own slope.
export function tube(out,b,sides,code,k,light,shade,step=1){
  const n=b.pts.length,ids=[]
  if(b.forca)ids.push(0) // (it grows out of another limb: the ring at the fork stays)
  for(let i=b.forca?1:0;i<n;i+=step)ids.push(i)
  if(ids.at(-1)!==n-1){if(ids.length>2&&n-1-ids.at(-1)<step*.5)ids[ids.length-1]=n-1;else ids.push(n-1)}
  if(b.piede)ids.splice(1,1,1,2,3) // (at the foot every ring: there the stem widens, vegetation.js)
  // (of the rings that a middle mesh leaves out one comes back where the limb runs off the straight line by more than this share of its thickness)
  if(b.tondo)for(let q=ids.length-1;q;q--){
    const i=ids[q-1],j=ids[q],u=sub(b.pts[j],b.pts[i]);let best=-1,far=b.tondo
    for(let h=i+1;h<j;h++){const v=sub(b.pts[h],b.pts[i]),e=len(sub(v,u.map(x=>x*clamp(dot(u,v)/max(1e-9,dot(u,u))))))/b.rad[h];if(e>far){far=e;best=h}}
    if(best>0)ids.splice(q,0,best)
  }
  // (b.on: where another tube ended, the bark runs on over the joint)
  let nm=b.on?.nm??null,arc=b.on?.arc??0
  const nU=max(1,round(2*PI*b.rad[0]/.8)),ring=sides+1,start=out.pos.length/3
  ids.forEach((j,q)=>{
    const a=b.pts[max(0,j-1)],c=b.pts[min(n-1,j+1)],d=norm(sub(c,a)),p=b.pts[j],r=b.rad[j]
    nm=nm?norm(sub(nm,d.map(x=>x*dot(nm,d)))):norm(cross(d,abs(d[1])<.9?UP:[1,0,0]))
    const bi=cross(d,nm)
    // (the bole of the middle mesh counts the rings it leaves out as well: its bark is that of the near one, point for point)
    if(q)for(let h=b.piede?ids[q-1]+1:j;h<=j;h++){const o=b.piede?h-1:ids[q-1];arc+=len(sub(b.pts[h],b.pts[o]))*nU/(2*PI*max(.008,(b.rad[h]+b.rad[o])*.5))}
    const y=p[1],base=b.order===0,knots=base?(b.knots??[]).filter(o=>abs(o[0]-y)<.7):[]
    // (b.nodo: how far a point is from the wood this limb grows on, in its radii. At the joint a limb has a collar, and it is dark there: without both it was a pipe
    // set on a pipe)
    const L=light?light(p):{a:.6},via=b.nodo?.(p)??9,ao=(b.root?.8:base&&y<1?.78+.22*smooth(-.3,1,y):clamp(.3+1.25*L.a,.3,1))*mix(.5,1,smooth(.9,2.6,via)),collo=1+.32*smooth(2.1,1,via)
    for(let s=0;s<=sides;s++){
      const t=s/sides*2*PI,dir=add(nm.map(x=>x*cos(t)),bi,sin(t));let rr=r*collo,buio=1
      if(base&&sides>5){const az=atan2(dir[2],dir[0]);rr*=1+.05*sin(az*2+y*.35+k.row)+.035*sin(az*3-y*.6+k.row*2.3)+.02*sin(az*5+y*1.7);for(const o of knots){rr+=o[2]*.55*exp(-(((y-o[0]+.06)/.24)**2))*max(0,cos(az-o[1]))**3;buio*=1-min(.42,2.6*o[2])*exp(-(((y-o[0]+.1)/(.16+1.3*o[2]))**2))*max(0,cos(az-o[1]))**4}}
      const at=add(p,dir,rr),skin=b.skin?.(at)
      out.v(at,skin?norm(lerp(dir,skin[0],skin[1])):dir,s/sides*(base?1:nU),arc,[code,ao*buio,shade,base?0:b.flex[j]],null,[rr,b.rad[0],0],b.vento?.[j]) // (its radius and that of the limb at its foot: FILI, vegetation.js)
    }
  })
  for(let i=1;i<ids.length;i++)for(let s=0;s<sides;s++){const a=start+(i-1)*ring+s,c=start+i*ring+s;out.idx.push(a,c,a+1,a+1,c,c+1)}
  // (The near bole becomes the middle one on its way there. Every corner knows how far it has to that surface: every second one, and every second ring above the
  // foot, lies on the line between its neighbours, on the two triangles as they are cut below. vegetation.js)
  if(b.verso)for(let i=0;i<n;i++)for(let s=0;s<=sides;s++){
    const up=i>3&&i&1&&i<n-1,by=s&1;if(!up&&!by)continue
    const P=(i,s)=>{const k=(start+i*ring+s)*3;return [out.pos[k],out.pos[k+1],out.pos[k+2]]},half=(a,b)=>lerp(a,b,.5),me=P(i,s)
    let to
    if(!up)to=half(P(i,s-1),P(i,s+1))
    else{
      const y0=b.pts[i-1][1],t=clamp((b.pts[i][1]-y0)/max(1e-4,b.pts[i+1][1]-y0))
      if(!by)to=lerp(P(i-1,s),P(i+1,s),t)
      else{const a=P(i-1,s-1),e=P(i-1,s+1),c=P(i+1,s-1),f=P(i+1,s+1);to=t<=.5?add(add(a,sub(e,a),.5),sub(c,a),t):add(add(f,sub(c,f),.5),sub(e,f),1-t)}
    }
    const k=(start+i*ring+s)*3;for(let c=0;c<3;c++)out.lato[k+c]=to[c]-me[c]
  }
  ;(out.canne??=[]).push([start,sides,ids.length,b.rad[0]])
  return {nm,arc}
}
// (tondo: tubes of that radius and more keep all their sides)
// The middle mesh as it is seen from sixty metres on: the same corners, half of the triangles. A limb thinner than three points of the picture is left out,
// the others get three sides and half of their rings, a bough of needles bends once. b: the builder of that mesh, fine: the thinnest limb that stays (radius, m).
export function lontana(b,fine,tondo=1e9){
  const I=b.idx,out=[]
  // wood: the tubes, by their rings
  const wood=new Set()
  for(const [st,sides,n,r] of b.canne??[]){
    const ring=sides+1;for(let i=0;i<n*ring;i++)wood.add(st+i)
    if(r<fine)continue
    const round=r>=tondo?[...Array(ring).keys()]:sides>6?[0,2,4,6,sides].filter((x,i,l)=>!i||x>l[i-1]):sides===5?[0,2,3,5]:sides===4?[0,1,3,4]:[...Array(ring).keys()],rows=[];for(let i=0;i<n;i+=2)rows.push(i);if(rows.at(-1)!==n-1){if(rows.length>1&&n%2===0&&n>3)rows.pop();rows.push(n-1)}
    for(let i=1;i<rows.length;i++)for(let s=1;s<round.length;s++){const a=st+rows[i-1]*ring,c=st+rows[i]*ring,u=round[s-1],v=round[s];out.push(a+u,c+u,a+v,a+v,c+u,c+v)}
  }
  out.legno=out.length
  // strips and cards: runs of a, a+1, a+2, a+2, a+1, a+3, each row two corners on
  for(let i=0;i<I.length;){
    const a=I[i];if(wood.has(a)){i+=3;continue}
    if(I[i+3]!==a+2||I[i+5]!==a+3){i+=3;continue} // (a single blade: a dead twig as thick as a finger)
    let rows=1;while(I[i+rows*6]===a+rows*2&&I[i+rows*6+5]===a+rows*2+3)rows++
    const on=b.info[a*4]<1.5||rows<3?[0,rows]:[0,rows-1,rows]
    for(let k=1;k<on.length;k++){const p=a+on[k-1]*2,q=a+on[k]*2;out.push(p,p+1,q,q,p+1,q+1)}
    i+=rows*6
  }
  return out
}
// The near leaf tree as it is sent from nine metres on: the same corners, half of the triangles. Rings that lie on the line between their neighbours are left out
// (within tol metres). A twig with three sides does without the one that looks up: its outline is that of the three corners, and nobody stands above it. A spray
// is two triangles without its fold, which the vertex program has opened by then (cambio.js PIEGA). out.lieve: farther off (within poco metres), a twig as two blades
// of one piece. out.foglie: the leaves alone, and out.rade: of them the twigs whose number is no higher than fino, for a crown that is thinning out (cambio.js resta).
export function snella(b,tol,poco){
  const I=b.idx,P=b.pos,wood=new Set(),out=[],foglie=[],lieve=[],rade=[.72,.47,.25].map(fino=>Object.assign([],{fino}))
  for(const [st,sides,n] of b.canne??[]){
    const ring=sides+1,C=[];for(let i=0;i<n;i++){const c=[0,0,0];for(let s=0;s<sides;s++)for(let k=0;k<3;k++)c[k]+=P[(st+i*ring+s)*3+k]/sides;C.push(c)}
    for(let i=0;i<n*ring;i++)wood.add(st+i)
    const rows=tol=>{
      const keep=[0,n-1],cut=(i,j)=>{
        if(j-i<2)return
        const u=sub(C[j],C[i]),l=max(1e-9,dot(u,u));let far=0,at=-1
        for(let h=i+1;h<j;h++){const v=sub(C[h],C[i]),e=len(sub(v,u.map(x=>x*clamp(dot(u,v)/l))));if(e>far){far=e;at=h}}
        if(far>tol){keep.push(at);cut(i,at);cut(at,j)}
      }
      if(sides>9)for(let i=1;i<n-1;i++)keep.push(i);else cut(0,n-1)
      return keep.sort((x,y)=>x-y)
    }
    let top=-1;if(sides===3){let h=-1e9;for(let s=0;s<3;s++){let y=0;for(let i=0;i<n;i++)y+=P[(st+i*ring+s)*3+1]+P[(st+i*ring+s+1)*3+1]-2*C[i][1];if(y>h){h=y;top=s}}}
    for(const [to,keep] of [[out,rows(tol)],[lieve,rows(poco)]])for(let q=1;q<keep.length;q++)for(let s=0;s<sides;s++)if(s!==top){const a=st+keep[q-1]*ring+s,c=st+keep[q]*ring+s;to.push(a,c,a+1,a+1,c,c+1)}
  }
  for(let i=0;i<I.length;){
    const a=I[i];if(wood.has(a)){i+=3;continue}
    const folded=I[i+6]===a+1,two=folded?[a,a+2,a+3,a+3,a+2,a+5]:[a,a+1,a+2,a+2,a+1,a+3];i+=folded?12:6
    out.push(...two);foglie.push(...two)
    const t=b.vento[a*4+3]%1;for(const l of rade)if(t<=l.fino)l.push(...two)
  }
  out.foglie=foglie;out.lieve=[...lieve,...foglie];out.rade=rade
  return out
}
// A spruce that lies as a mat, seen from afar: every second bough of the middle mesh as one piece, by so much wider, and no wood. g: that mesh. A geometry of its
// own (the widths are other ones), with the same attributes.
export function stuoia(g,wider){
  const I=g.index.array,A=g.attributes,at=[],idx=[]
  for(let i=0;i<I.length;){
    const a=I[i],x=A.info.getX(a),strip=x>1.79&&x<1.83&&I[i+3]===a+2;let rows=1
    if(!strip){i+=3;continue}
    while(I[i+rows*6]===a+rows*2&&I[i+rows*6+5]===a+rows*2+3)rows++
    if(!(Math.floor(A.vento.getZ(a)+.0001)&1)){const s=at.length;at.push(a,a+1,a+rows*2,a+rows*2+1);idx.push(s,s+1,s+2,s+2,s+1,s+3)}
    i+=rows*6
  }
  const o=new T.BufferGeometry()
  for(const k in A){const n=A[k].itemSize,l=new Float32Array(at.length*n);at.forEach((v,i)=>{for(let c=0;c<n;c++)l[i*n+c]=A[k].getComponent(v,c)*(k==='asse'?wider:1)});o.setAttribute(k,new T.BufferAttribute(l,n))}
  o.setIndex(new T.BufferAttribute(new Uint16Array(idx),1));o.boundingBox=g.boundingBox;o.boundingSphere=g.boundingSphere
  return o
}
// ---------------------------------------------------------------- foliage
// cell (row,col) of the 8 x 5 atlas; [u0,v0,du,dv] of the part used.
export const W8=1/8,H5=1/5
// A spray seen edge-on squashes its leaves into brush strokes. In the wood the
// leaves of a twig face every way, so there each spray swings about its socket
// toward the eye until it stands at most ~50 deg oblique. One that comes round
// to its other face sheds its leaves first: nothing flips in sight.
// o: offset from the socket, f: face of the spray, v: to the eye, k: how much
// (0 near the eye). Returns [offset, leaves left 0..1]. Keep in step with
// turnedGLSL in fogliame.js.
export function turned(o,f,v,k=1){
  let c=dot(f,v);if(c<0){f=f.map(x=>-x);c=-c}
  const t=Math.acos(min(1,c)),r=t<.45?t:.45+(t-.45)*.4,a=(t-r)*k,ax=cross(f,v),L=len(ax);if(a<1e-3||L<1e-3)return [o,1]
  const n=ax.map(x=>x/L),q=cross(n,o),d=dot(n,o)*(1-cos(a))
  return [o.map((x,i)=>x*cos(a)+q[i]*sin(a)+n[i]*d),1-k*smooth(1.26,1.5,t)]
}
// A flat needle bough seen from the side is a line, and a tier of them plates on
// a pole. It dips its upper side toward the eye, as its hanging shoots would
// show; always the upper side, so there is nothing to flip.
export function dipped(o,f,v,k=1){
  if(f[1]<0)f=f.map(x=>-x)
  const t=Math.acos(max(-1,min(1,dot(f,v)))),a=.66*smooth(.45,1.3,t)*(1-smooth(1.9,2.6,t))*k,ax=cross(f,v),L=len(ax);if(a<1e-3||L<1e-3)return o
  const n=ax.map(x=>x/L),q=cross(n,o),d=dot(n,o)*(1-cos(a))
  return o.map((x,i)=>x*cos(a)+q[i]*sin(a)+n[i]*d)
}
// A card from p along d. wide/long in metres, face the side that looks out.
// base, tip: width at the socket and at the far end; sag bends the leader. grumo: the middle of its leaf mass: the light turns round that as well, not only
// round the whole crown, or a maple is one even ball.
export function card(out,c,light,R){
  const d=c.d,L=c.long,w=c.wide??L
  let across=norm(cross(d,c.face));if(!isFinite(across[0])||len(cross(d,c.face))<1e-3)across=norm(cross(d,abs(d[1])<.9?UP:[1,0,0]))
  const face=cross(across,d),flip=c.flip??R()<.5
  const [row,col,u0=0,v0=0,du=1,dv=1]=c.cell
  // fold: the leaves on both sides of a twig hang like a roof. Folded along the middle
  // no card is ever a plane: from any side one half shows its leaves.
  const fold=c.fold??0,sides=fold?[-1,0,1]:[-1,1],cf=Math.cos(fold),sf=Math.sin(fold)
  const leader=c.leader,rows=leader?[[0,0,0],[.5,.06,.54],[1,.24,1]]:[[0,0,0],[1,.2,.713]]
  const shade=c.shade??(.9+.2*R()),k=sides.length,s=out.pos.length/3
  for(const [t,bow,wt] of rows){
    const m=add(add(c.p,d,L*t),add([0,-1,0],face,-.35),L*bow*(c.sag??.3))
    const taper=t===0?c.base??.8:t===1?c.tip??1:1,hw=w*.5*taper,q=light(m)
    // near the socket the spray sits inside its mass
    const a=q.a*(c.dim??1)*(t===0?c.root??.8:1)
    for(const sd of sides){
      const p=add(add(m,across,sd*hw*cf),face,-Math.abs(sd)*hw*sf),b=c.grumo?norm(add(q.b,norm(sub(p,c.grumo)),.8)):q.b,nn=norm(add(b,sd?add(face.map(x=>x*cf),across,sd*sf):face,c.round??.25))
      const f=(flip?-sd:sd)*taper
      const x=u0+du*(.5+f*.496),y=v0+dv*(.004+.992*t)
      out.v(p,nn,(col+x)*W8,1-(row+1)*H5+y*H5,[c.kind??2,a,shade,wt],sub(p,c.p),face,c.vento)
    }
  }
  for(let r=1;r<rows.length;r++)for(let i=1;i<k;i++){const a=s+(r-1)*k+i-1,b=a+k;out.idx.push(a,a+1,b,b,a+1,b+1)}
}

// Roots that run out over the ground: y here is the height above the ground, the
// vertex shader lays them on it (vento.w -1 marks them); the end dips in.
export function roots(out,k,code,R){
  for(let i=0,n=k.broad?6:5;i<n;i++){
    const a0=i/n*6.283+(R()-.5)*.8,L=(k.broad?2.6:2.2)*k.r0*(.7+.9*R())+.25,bend=(R()-.5)*1.1,big=.55+.45*R(),pts=[],m=6
    let p=[cos(a0)*k.r0*.55,0,sin(a0)*k.r0*.55]
    for(let j=0;j<=m;j++){const t=j/m,a=a0+bend*t*t;pts.push([p[0],k.r0*(.42*big*pow(1-t,1.6)-.05-.26*t*t),p[2]]);p=[p[0]+cos(a)*L/m,0,p[2]+sin(a)*L/m]}
    tube(out,{pts,rad:pts.map((_,j)=>k.r0*big*(.4*pow(1-j/m,1.25)+.05)),flex:pts.map(()=>0),order:1,root:true,vento:pts.map(()=>[0,0,0,-1])},6,code,k,null,1)
  }
}
