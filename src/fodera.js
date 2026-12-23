// Fodera • the inner side of a bonnet or a boot lid: the pressed frame along its border, ribs with their holes, the felt between them (or over everything, as in the
// dearer cars), hinge arms, striker, struts, the hose of the washer, stickers. Every car has one without a new body: its outline comes from the lid's own
// triangles, once per model. It hangs from the corners of the outer sheet, so it is dented, pushed together and buckled with it (scocca.js), and the paint of
// the structure under the panels draws it (ossatura.js): no program more. A real bonnet that stands open after a blow shows this side first; it was a black hole.
import * as T from 'three'
const {abs,acos,ceil,cos,floor,hypot,max,min,sin,PI}=Math
const clamp=(x,a,b)=>max(a,min(b,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t
const P=.0125,W=1.06
// What lies under there. nuda: a painted sheet with ribs and nothing else, as in trucks and in old cars; piena: felt over the ribs, only the frame shows; campi: felt
// between the ribs.
export const stile=(file,name)=>/^(farm|fire|bus|plow|ridge|fast69)$/.test(file)?'nuda':name==='baule'||/^([0-2]|hyper|roadster|volta|trillium|keuka|berlina)$/.test(file)?'piena':'campi'

// The skin over the plan: for every cell the triangle on top. p: the piece (scocca.js), hz: where its hinge is.
function pianta({rest,ids,idx},{tri,corti,center,half},piatto){
  const z0=center.z-half.z-.1,nx=ceil(2*W/P),nz=ceil((2*half.z+.2)/P),quota=new Float32Array(nx*nz).fill(-9),chi=new Int32Array(nx*nz).fill(-1)
  for(let t=0;t<corti;t++){
    const i=tri[t],m=ids[2*idx[i]];if(m!==0&&m!==2&&m!==18)continue
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2],ux=rest[b]-rest[a],uy=rest[b+1]-rest[a+1],uz=rest[b+2]-rest[a+2],vx=rest[c]-rest[a],vy=rest[c+1]-rest[a+1],vz=rest[c+2]-rest[a+2]
    const ny=uz*vx-ux*vz;if(ny<piatto*hypot(uy*vz-uz*vy,ny,ux*vy-uy*vx))continue
    const xa=(rest[a]+W)/P-.5,xb=(rest[b]+W)/P-.5,xc=(rest[c]+W)/P-.5,za=(rest[a+2]-z0)/P-.5,zb=(rest[b+2]-z0)/P-.5,zc=(rest[c+2]-z0)/P-.5,d=(zb-zc)*(xa-xc)+(xc-xb)*(za-zc);if(abs(d)<1e-6)continue
    const a0=max(0,ceil(min(xa,xb,xc)-.35)),a1=min(nx-1,floor(max(xa,xb,xc)+.35)),b0=max(0,ceil(min(za,zb,zc)-.35)),b1=min(nz-1,floor(max(za,zb,zc)+.35)),e=.35/Math.sqrt(abs(d)+.1)
    for(let q=b0;q<=b1;q++)for(let v=a0;v<=a1;v++){
      const l=((zb-zc)*(v-xc)+(xc-xb)*(q-zc))/d,k=((zc-za)*(v-xc)+(xa-xc)*(q-zc))/d;if(l<-e||k<-e||l+k>1+e)continue
      const y=l*rest[a+1]+k*rest[b+1]+(1-l-k)*rest[c+1],o=q*nx+v;if(y>quota[o]){quota[o]=y;chi[o]=i}
    }
  }
  // the area of the lid: covered, or between covered cells both ways (a scoop, a badge, a slot)
  const area=new Uint8Array(nx*nz),da=new Int16Array(nx).fill(-1),fa=new Int16Array(nx).fill(-1)
  for(let q=0;q<nz;q++)for(let v=0;v<nx;v++)if(chi[q*nx+v]>=0){if(da[v]<0)da[v]=q;fa[v]=q}
  for(let q=0;q<nz;q++){let l=-1,r=-1;for(let v=0;v<nx;v++)if(chi[q*nx+v]>=0){if(l<0)l=v;r=v}if(l>=0)for(let v=l;v<=r;v++)if(da[v]>=0&&q>=da[v]&&q<=fa[v])area[q*nx+v]=1}
  // how far from its border (m)
  const via=new Float32Array(nx*nz),at=(q,v)=>q<0||v<0||q>=nz||v>=nx?0:via[q*nx+v]
  for(let q=0;q<nz;q++)for(let v=0;v<nx;v++)if(area[q*nx+v])via[q*nx+v]=min(at(q-1,v)+1,at(q,v-1)+1,at(q-1,v-1)+1.4,at(q-1,v+1)+1.4)
  for(let q=nz-1;q>=0;q--)for(let v=nx-1;v>=0;v--)if(area[q*nx+v])via[q*nx+v]=min(via[q*nx+v],at(q+1,v)+1,at(q,v+1)+1,at(q+1,v+1)+1.4,at(q+1,v-1)+1.4)
  for(let o=0;o<via.length;o++)via[o]*=P
  // every cell round it knows the nearest one that has skin
  let bordo=[];for(let o=0;o<chi.length;o++)if(chi[o]>=0)bordo.push(o)
  for(let r=0;r<14&&bordo.length;r++){const next=[];for(const o of bordo){const v=o%nx;for(const [k,ok] of [[o-1,v>0],[o+1,v<nx-1],[o-nx,o>=nx],[o+nx,o+nx<chi.length]])if(ok&&chi[k]<0){chi[k]=chi[o];quota[k]=quota[o];next.push(k)}}bordo=next}
  return {z0,nx,nz,quota,chi,via}
}
const tavole=new WeakMap(),cantieri=new WeakMap()
// Once per model: corners in the plan with their depth under the skin, what they hang from, triangles, finishes. subito false: a slice of the work, undefined until
// the last one; null: this lid gets none.
export function modello(file,name,source,p,subito=true){
  let t=tavole.get(source.rest);if(!t)tavole.set(source.rest,t={});if(name in t)return t[name]
  if(!(p.corti>40))return t[name]=null
  let c=cantieri.get(source.rest);if(c?.name!==name)cantieri.set(source.rest,c={name,giri:costruisci(file,name,source,p)})
  let r;do r=c.giri.next();while(subito&&!r.done)
  if(!r.done)return undefined
  cantieri.delete(source.rest);return t[name]=r.value
}
function* costruisci(file,name,source,p){
  const {rest,idx}=source,{z0,nx,nz,quota,chi,via}=pianta(source,p,stile(file,name)==='nuda'?.6:.35),come=stile(file,name)
  yield
  const lontano=(x,z)=>{const a=clamp((x+W)/P-.5,0,nx-1.001),b=clamp((z-z0)/P-.5,0,nz-1.001),i=floor(a),j=floor(b),s=a-i,t=b-j,o=j*nx+i;return mix(mix(via[o],via[o+1],s),mix(via[o+nx],via[o+nx+1],s),t)}
  const alto=(x,z)=>{const a=clamp((x+W)/P-.5,0,nx-1.001),b=clamp((z-z0)/P-.5,0,nz-1.001),i=floor(a),j=floor(b),s=a-i,t=b-j,o=j*nx+i,q=[quota[o],quota[o+1],quota[o+nx],quota[o+nx+1]];return min(...q)<-5?max(...q):mix(mix(q[0],q[1],s),mix(q[2],q[3],s),t)}
  // the middle of the lid, and its border seen from there
  let most=0,sum=0,mz=0;for(let o=0;o<via.length;o++)if(via[o]>0){sum++;mz+=z0+(floor(o/nx)+.5)*P;if(via[o]>most)most=via[o]}
  if(sum*P*P<.12||most<.12)return null
  mz/=sum
  const giro=d=>{
    const N=120,R=[];for(let k=0;k<=N;k++){const a=PI*k/N;let r=9;for(const s of [-1,1]){let q=0;while(q<1.4&&lontano(s*q*sin(a),mz-q*cos(a))>=d)q+=.006;r=min(r,q)}R.push([r*sin(a),mz-r*cos(a)])}
    let L=R.concat(R.slice(1,-1).reverse().map(([x,z])=>[-x,z]))
    const passo=(L,step)=>{const out=[];let left=0;for(let k=0;k<L.length;k++){const a=L[k],b=L[(k+1)%L.length],l=hypot(b[0]-a[0],b[1]-a[1]);while(left<l){const t=left/l;out.push([mix(a[0],b[0],t),mix(a[1],b[1],t)]);left+=step}left-=l}return out}
    L=passo(L,.02);for(let r=0;r<9;r++)L=L.map((q,k)=>{const a=L[(k+L.length-1)%L.length],b=L[(k+1)%L.length];return [.25*(a[0]+b[0])+.5*q[0],.25*(a[1]+b[1])+.5*q[1]]})
    return passo(L,.034)
  }
  const X=[],Z=[],G=[],F=[],I=[]
  const punto=(x,z,giu,m,aria)=>{X.push(x);Z.push(z);G.push(giu);F.push(m,255*aria);return X.length-1}
  // a profile [sideways, depth] drawn along a line [x, z, deeper by]; sideways counts to the inside of a closed line
  const striscia=(path,profilo,m,aria,chiusa=false)=>{
    const n=path.length,k=profilo.length,o=X.length
    path.forEach(([x,z,giu=0],i)=>{
      const a=path[chiusa?(i+n-1)%n:max(0,i-1)],b=path[chiusa?(i+1)%n:min(n-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)||1
      for(const [u,d] of profilo)punto(x-dz/l*u,z+dx/l*u,d+giu,m,aria)
    })
    for(let i=0;i<(chiusa?n:n-1);i++)for(let j=0;j<k-1;j++){const a=o+i*k+j,b=o+(i+1)%n*k+j;I.push(a,a+1,b+1,a,b+1,b)}
  }
  const disco=(x,z,rx,rz,giu,m,aria,giro=0,n=10)=>{const o=punto(x,z,giu,m,aria),c=cos(giro),s=sin(giro);for(let k=0;k<n;k++){const a=2*PI*k/n,u=rx*cos(a),v=rz*sin(a);punto(x+u*c-v*s,z+u*s+v*c,giu,m,aria)}for(let k=0;k<n;k++)I.push(o,o+1+k,o+1+(k+1)%n)}
  const tubo=(path,r,m,aria,k=6)=>{
    const o=X.length,n=path.length
    path.forEach(([x,z,giu],i)=>{const a=path[max(0,i-1)],b=path[min(n-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz),lx=l>1e-4?-dz/l:1,lz=l>1e-4?dx/l:0;for(let j=0;j<k;j++){const w=2*PI*j/k;punto(x+lx*r*cos(w),z+lz*r*cos(w),giu+r*sin(w),m,aria)}})
    for(let i=0;i<n-1;i++)for(let j=0;j<k;j++){const a=o+i*k+j,b=o+i*k+(j+1)%k;I.push(a,b,b+k,a,b+k,a+k)}
  }
  const linea=(a,b,step=.034,piega=()=>0)=>{const n=max(2,ceil(hypot(b[0]-a[0],b[1]-a[1])/step));return Array.from({length:n+1},(_,k)=>[mix(a[0],b[0],k/n),mix(a[1],b[1],k/n),piega(k/n)])}
  const quadro=(x,z,a,b,giu,m,aria)=>{const o=punto(x-a,z-b,giu,m,aria);punto(x+a,z-b,giu,m,aria);punto(x+a,z+b,giu,m,aria);punto(x-a,z+b,giu,m,aria);I.push(o,o+1,o+2,o,o+2,o+3)}

  const L=giro(.05);yield
  const avanti_=L.reduce((a,q)=>abs(q[0])<.04&&q[1]<a[1]?q:a,[0,9]),zf=avanti_[1],[xc,zc]=L.reduce((a,q)=>q[0]+1.2*q[1]>a[0]+1.2*a[1]?q:a,[-9,-9]),[xd,zd]=L.reduce((a,q)=>q[0]-1.2*q[1]>a[0]-1.2*a[1]?q:a,[-9,9])
  // (the rear edge of most is curved: how far back the lid reaches at x)
  const orlo=x=>{let z=zc+.05;while(z>mz&&lontano(x,z)<.012)z-=.006;return z}
  const largo=z=>{let w=0;for(const [x,q] of L)if(abs(q-z)<.03&&x>w)w=x;return w}
  // the frame along the border: a flat flange, inside it the pressed rim (GARAGE-4: 40 mm wide, 14 deep)
  striscia(L,[[-.040,.0025],[-.024,.005],[-.018,.020],[.019,.022],[.026,.009],[.034,.007]],13,.55,true)
  let c=0;for(let k=0;k<L.length;k++){const [x,z]=L[k];if(++c%5===0&&hypot(x,z-zf)>.13){const b=L[(k+1)%L.length];disco(x-.0,z,.017,.009,.0238,3,.12,Math.atan2(b[1]-z,b[0]-x))}}
  // ribs: from the catch to the corners at the hinges, one across
  const costa=(path,h=.02,w=1)=>{striscia(path,[[-.034*w,.006],[-.026*w,.0075],[-.021*w,h],[.021*w,h],[.026*w,.0075],[.034*w,.006]],13,.55);for(let k=5;k<path.length-4;k+=5){const [x,z]=path[k],b=path[k+1];disco(x,z,.02*w,.011*w,h+.0012,3,.12,Math.atan2(b[1]-z,b[0]-x))}}
  const zt=mix(zf,zc,.56),xt=largo(zt)
  if(come==='nuda'){for(const s of [-1,1])costa(linea([s*.2*min(1,xd/.5),zf],[s*.62*xc,zc]));costa(linea([-xt,zt],[xt,zt]),.017)}
  else{for(const s of [-1,1])costa(linea([s*.055,zf+.02],[s*(xc-.02),zc-.03]));if(come==='campi')costa(linea([-xt,zt],[xt,zt]),.017,.8)}
  // the sheet behind them, or the felt
  const f2=.04,na=ceil(2*W/f2),nb=ceil(nz*P/f2),id=new Int32Array((na+1)*(nb+1)).fill(-1),feltro=come==='nuda'?13:12
  for(let j=0;j<=nb;j++)for(let i=0;i<=na;i++){
    const x=(i-na/2)*f2,z=z0+j*f2,d=lontano(x,z);if(d<(come==='piena'?.066:.04))continue
    // (over the ribs it lies like a blanket, thin at its border)
    id[j*(na+1)+i]=punto(x,z,come==='piena'?.0225+.012*smooth(.066,.1,d):come==='nuda'?.005:.009,feltro,.5)
  }
  for(let j=0;j<nb;j++)for(let i=0;i<na;i++){const a=id[j*(na+1)+i],b=id[j*(na+1)+i+1],d=id[(j+1)*(na+1)+i],e=id[(j+1)*(na+1)+i+1];if(a>=0&&b>=0&&d>=0&&e>=0)I.push(a,b,e,a,e,d)}
  yield
  if(feltro===12){
    // its border is a rolled hem, and clips hold it
    const H=giro(come==='piena'?.075:.082);if(come==='piena')striscia(H,[[-.007,.0235],[-.004,.0295],[.003,.031],[.009,.029]],12,.42,true)
    const g=come==='piena'?.0355:.0105;for(let k=0;k<H.length;k+=max(4,floor(H.length/12))){const q=H[k],t=.05/max(.05,hypot(q[0],q[1]-mz));disco(q[0]*(1-t),mix(q[1],mz,t),.012,.012,g,3,.5);disco(q[0]*(1-t),mix(q[1],mz,t),.005,.005,g+.002,18,.5,0,6)}
  }
  // the striker on its plate, two bolts
  if(name==='cofano'){
    const zs=zf+.012;quadro(0,zs,.052,.028,.0262,4,.6);for(const s of [-1,1])disco(s*.038,zs,.0075,.0075,.0285,10,.6,0,6)
    tubo([[-.024,zs,.024],[-.024,zs,.05],[-.02,zs,.066],[-.008,zs,.074],[.008,zs,.074],[.02,zs,.066],[.024,zs,.05],[.024,zs,.024]],.0045,4,.65)
    tubo([[.075,zs+.004,.025],[.078,zs-.012,.04],[.074,zs-.03,.05],[.06,zs-.04,.052]],.004,4,.6)
  }else{tubo([[-.02,zc-.004,.024],[-.02,zc-.004,.055],[0,zc-.004,.066],[.02,zc-.004,.055],[.02,zc-.004,.024]],.0045,4,.65)}
  // hinge arms: from the frame's corners back over the axis and down to the body (a boot lid's go forward)
  for(const s of [-1,1]){
    const bz=name==='cofano',za=bz?zc-.15:mix(zf,zc,.3),zb=bz?zc+.105:zf-.09,x0=s*((bz?xc:xd)-.045),braccio=linea([x0,za],[x0+s*.012,zb],.022,t=>.05*smooth(.55,1,t))
    striscia(braccio,[[-.017,.0245],[-.017,.0305],[.017,.0305],[.017,.0245]],11,.6)
    for(const t of [.1,.38]){const q=[x0,mix(za,zb,t)];disco(q[0],q[1],.0085,.0085,.0325,4,.6,0,6)}
  }
  // gas struts along the sides, their lower ends torn off the body; a truck and an old car have a rod for that
  if(come!=='nuda')for(const s of name==='cofano'?[-1,1]:[]){
    const a=[s*(largo(mix(zf,zc,.86))+.004),mix(zf,zc,.86)],b=[s*(largo(mix(zf,zc,.3))-.03),mix(zf,zc,.3)],m=[mix(a[0],b[0],.52),mix(a[1],b[1],.52)]
    tubo(linea([a[0],a[1]],m,.03,()=>.041).map(q=>[q[0],q[1],q[2]]),.0095,3,.6);tubo(linea(m,b,.03,()=>.041).map(q=>[q[0],q[1],q[2]]),.004,9,.6);disco(b[0],b[1],.009,.009,.047,4,.6)
  }else if(name==='cofano')tubo(linea([-xd*.8,zf+.03],[xd*.8,zf+.02],.03,()=>.032).map(q=>[q[0],q[1],q[2]]),.0035,4,.6)
  // hose of the washer to its two jets, a sticker with the numbers of the engine, a yellow one at the catch
  if(name==='cofano'){
    if(come!=='nuda'){const n=16,l=[];for(let k=0;k<=n;k++){const x=mix(-xc+.09,xc*.42,k/n);l.push([x,orlo(x)-.1+.012*sin(k*1.9),.03+.01*(1-min(1,k/3))])}tubo(l,.0032,7,.55,5);for(const s of [-1,1])disco(s*xc*.42,orlo(xc*.42)-.1,.011,.008,.03,3,.5)}
    const g=come==='piena'?.0362:come==='nuda'?.0062:.0102,x=-.27*min(1,xc/.6),z=mix(zf,zt,.55)
    quadro(x,z,.062,.034,g,8,.55);for(let r=0;r<6;r++)quadro(x-.006-.012*((r*7)%3),z-.022+r*.0085,.045-.006*((r*5)%4),.0014,g+.0006,3,.5)
    quadro(.2*min(1,xd/.5),zf+.008,.034,.012,.0262,14,.6);for(const r of [0,1])quadro(.2*min(1,xd/.5)+.006,zf+.004+r*.008,.022,.0013,.0268,3,.5)
  }
  // what every corner hangs from: three corners of the skin and their shares, its height there and which way the sheet looks
  yield
  const n=X.length,A=new Uint32Array(3*n),B=new Float32Array(3*n),R=new Float32Array(3*n),N=new Float32Array(3*n)
  for(let v=0;v<n;v++){
    const x=X[v],z=Z[v],o=clamp(floor((z-z0)/P),0,nz-1)*nx+clamp(floor((x+W)/P),0,nx-1),i=chi[o]<0?p.tri[0]:chi[o],a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const d=(rest[b+2]-rest[c+2])*(rest[a]-rest[c])+(rest[c]-rest[b])*(rest[a+2]-rest[c+2]);let l=((rest[b+2]-rest[c+2])*(x-rest[c])+(rest[c]-rest[b])*(z-rest[c+2]))/d,k=((rest[c+2]-rest[a+2])*(x-rest[c])+(rest[a]-rest[c])*(z-rest[c+2]))/d,m=1-l-k
    if(!(min(l,k,m)>-.25)){l=clamp(l,0,1)||0;k=clamp(k,0,1)||0;m=clamp(m,0,1)||0;const q=l+k+m||1;l/=q;k/=q;m=1-l-k}
    A.set([a,b,c],3*v);B.set([l,k,m],3*v)
    const h=.035,gx=(alto(x+h,z)-alto(x-h,z))/(2*h),gz=(alto(x,z+h)-alto(x,z-h))/(2*h),q=1/hypot(gx,1,gz)
    N.set([-gx*q,q,-gz*q],3*v);R.set([x,l*rest[a+1]+k*rest[b+1]+m*rest[c+1],z],3*v)
  }
  return {rest,n,A,B,R,N,giu:new Float32Array(G),finish:new Uint8Array(F),index:n<65536?new Uint16Array(I):new Uint32Array(I)}
}
// Where the corners are now. pos: the corners of the crumpled body, piega and piegaX: how the bonnet is buckled (scocca.js, piegaGLSL: the same sum), or null.
export function appendi({rest,n,A,B,R,N,giu},pos,piega,piegaX,out){
  for(let v=0;v<n;v++){
    const j=3*v,a=A[j],b=A[j+1],c=A[j+2],l=B[j],k=B[j+1],m=B[j+2],x=R[j],y=R[j+1],z=R[j+2],g=giu[v]
    const dx=l*(pos[a]-rest[a])+k*(pos[b]-rest[b])+m*(pos[c]-rest[c]),dy=l*(pos[a+1]-rest[a+1])+k*(pos[b+1]-rest[b+1])+m*(pos[c+1]-rest[c+1]),dz=l*(pos[a+2]-rest[a+2])+k*(pos[b+2]-rest[b+2])+m*(pos[c+2]-rest[c+2])
    let ny=N[j+1],nz=N[j+2]
    if(!piega){out[j]=x+dx-N[j]*g;out[j+1]=y+dy-ny*g;out[j+2]=z+dz-nz*g;continue}
    const back=piega.z*(1-.45*smooth(.1,1.3,abs(x-piegaX.x))),L=piega.y,q=clamp(piega.w+piegaX.y*x,.3,.65),s=(piega.x-z)/L,D=max(L-back,.3*L),E=min(L,D/.87),pressed=1-E/L,Aa=q*E,Bb=E-Aa
    const ca=clamp((Aa*Aa+D*D-Bb*Bb)/(2*Aa*D),0,1),cb=clamp((Bb*Bb+D*D-Aa*Aa)/(2*Bb*D),0,1),al=acos(ca),be=acos(cb),t=max(s,0),over=smooth(q-.035,q+.035,t),first=min(t,q)*E,second=max(t-q,0)*E
    const vicino=1-smooth(0,.3,abs(t-q)),wave=.018*min(1,back*4)*sin(x*11+t*9)*vicino,pleat=.05*pressed*smooth(.02,.25,t)*(1-smooth(.93,1,t)),run=t*25+1.5*sin(x*2.7)
    const w=al+(-be-al)*over,cw=cos(w),sw=sin(w),n1=ny*cw-nz*sw,n2=ny*sw+nz*cw,h=g*(1-.55*vicino*min(1,back*5)*(abs(t-q)<.04?1-abs(t-q)/.04:0)) // (the ribs are squashed where it buckles)
    out[j]=x+.7*dx-N[j]*h;out[j+1]=y+.3*dy+first*sin(al)-second*sin(be)+wave+pleat*sin(run)-n1*h;out[j+2]=(s<0?z:piega.x-first*cos(al)-second*cos(be))+.12*dz-n2*h
  }
  return out
}
// One lid of one wreck.
export class Fodera{
  constructor(tavola,tela,name){
    const g=this.geometry=new T.BufferGeometry();this.t=tavola
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*tavola.n),3).setUsage(T.DynamicDrawUsage));g.setAttribute('normal',new T.BufferAttribute(new Int16Array(3*tavola.n),3,true));g.setAttribute('finish',new T.BufferAttribute(tavola.finish,2));g.setIndex(new T.BufferAttribute(tavola.index,1))
    g.boundingSphere=new T.Sphere(new T.Vector3(0,.9,0),3.4)
    this.mesh=new T.Mesh(g,tela);this.mesh.name='Lining of '+name;this.mesh.frustumCulled=false;this.v=-1;this.z=-1
  }
  // Follows the sheet: after a blow, and as long as it buckles.
  segui(pos,piega,piegaX){
    const z=piega?piega.z+7*piega.w+31*piegaX.x+piegaX.y:0,ferma=z===this.vista;this.vista=z;if(this.v===pos.version&&(z===this.z||!ferma&&abs(z-this.z)<.02))return // (while the sheet buckles every two centimetres, and once more when it has come to rest)
    this.v=pos.version;this.z=z;const a=this.geometry.attributes.position;appendi(this.t,pos.array,piega,piegaX,a.array);a.needsUpdate=true
  }
  dispose(){this.geometry.dispose()}
}
