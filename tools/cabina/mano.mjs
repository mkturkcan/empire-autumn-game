// The gloved hand of the first person view, right one, on the rim. The hide is cut round the flesh of an open hand (carne.mjs) and then closed round the rim with the
// solved grip (presa.mjs, src/ossa.js): each corner stays with its bones, finds its place on the closed flesh, is pressed flat by the rim and by the next finger.
// Then seams as numbers at the corners, cuff, strap, snap, sleeve, shade between the fingers, light of the cabin.
//   node tools/cabina/mano.mjs [threads] [rays] → temp/cabina/mano.bin (impacca.mjs packs it)       import {mano} from './mano.mjs' → {pos,nor,uv,fin,ossi,pesi,idx}
import {prese,aperta,braccia,cucito,misure,scheletro,copia,qrot,qinv,qmul,qnorm,qaxis,add,sub,dot,len,norm,cross,mix,rad} from '../../src/ossa.js'
import {carne,smin} from './carne.mjs'
import {root} from './leggi.mjs'
import {manica} from './manica.mjs'
import {rughe} from './rughe.mjs'
import {stati,cruna,disfa} from './gomito.mjs'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
// The cloth of the sleeve takes a minute: kept in temp/cabina until its postures or its program change. Postures of the right hand: far over the top, up at 60 degrees, at three o'clock.
const POSTURE=[85,60,0],taglio={nt:64,ns:104,T:5,Hz:720,peso:.35,grossa:.05,lungo:1.08,storto:.45,seme:8}
function tela(S0){
  const st=stati(POSTURE),o={stati:st,cruna,S0,...taglio},key=createHash('sha1').update(JSON.stringify(o)+fs.readFileSync(path.join(root,'tools/cabina/manica.mjs'),'utf8')).digest('hex').slice(0,12),file=path.join(root,'temp/cabina/manica-'+key+'.json')
  if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify(manica(o)));return JSON.parse(fs.readFileSync(file,'utf8'))
}
const {hypot,min,max,abs,sin,cos,sqrt,exp,PI,round,floor}=Math
const S=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export function reti(f,lo,hi,h){ // surface nets on a distance in millimetres
  const n=[0,1,2].map(k=>Math.ceil((hi[k]-lo[k])/h)+1),[a,b,c]=n,val=new Float32Array(a*b*c),G=5
  for(let k=0;k<c;k+=G)for(let j=0;j<b;j+=G)for(let i=0;i<a;i+=G){
    const d=f([lo[0]+(i+G/2)*h,lo[1]+(j+G/2)*h,lo[2]+(k+G/2)*h]),far=abs(d)>h*G*1.1+4
    for(let z=k;z<min(c,k+G);z++)for(let y=j;y<min(b,j+G);y++)for(let x=i;x<min(a,i+G);x++)val[x+a*(y+b*z)]=far?d:f([lo[0]+x*h,lo[1]+y*h,lo[2]+z*h])
  }
  const cell=new Int32Array(a*b*c).fill(-1),pos=[],E=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]
  for(let k=0;k<c-1;k++)for(let j=0;j<b-1;j++)for(let i=0;i<a-1;i++){
    const v=[];let mask=0;const o=i+a*(j+b*k);for(let q=0;q<8;q++){v[q]=val[o+(q&1)+a*((q>>1&1)+b*(q>>2))];if(v[q]<0)mask|=1<<q}
    if(!mask||mask===255)continue
    let x=0,y=0,z=0,m=0;for(const [p,q] of E)if((v[p]<0)!==(v[q]<0)){const t=v[p]/(v[p]-v[q]);x+=(p&1)+((q&1)-(p&1))*t;y+=(p>>1&1)+((q>>1&1)-(p>>1&1))*t;z+=(p>>2)+((q>>2)-(p>>2))*t;m++}
    cell[o]=pos.length;pos.push([lo[0]+(i+x/m)*h,lo[1]+(j+y/m)*h,lo[2]+(k+z/m)*h])
  }
  const idx=[],quad=(p,q,r,s,flip)=>{if(p<0||q<0||r<0||s<0)return;(len(sub(pos[p],pos[r]))<len(sub(pos[q],pos[s]))?[[p,q,r],[p,r,s]]:[[p,q,s],[q,r,s]]).forEach(t=>idx.push(...flip?[t[0],t[2],t[1]]:t))}
  for(let k=1;k<c-1;k++)for(let j=1;j<b-1;j++)for(let i=1;i<a-1;i++){
    const o=i+a*(j+b*k),v=val[o]<0
    if(v!==(val[o+1]<0))quad(cell[o-a-a*b],cell[o-a*b],cell[o],cell[o-a],!v)
    if(v!==(val[o+a]<0))quad(cell[o-1-a*b],cell[o-a*b],cell[o],cell[o-1],v)
    if(v!==(val[o+a*b]<0))quad(cell[o-1-a],cell[o-a],cell[o],cell[o-1],!v)
  }
  return {pos,idx}
}
const passo=(f,p,h=.22)=>[(f([p[0]+h,p[1],p[2]])-f([p[0]-h,p[1],p[2]]))/(2*h),(f([p[0],p[1]+h,p[2]])-f([p[0],p[1]-h,p[2]]))/(2*h),(f([p[0],p[1],p[2]+h])-f([p[0],p[1],p[2]-h]))/(2*h)]
// Which bones hold a point of the open hand, and how much of it: [weights of the 19 bones, digit it belongs to (0 palm, 1 to 4 fingers, 5 thumb), how clearly]
export function tiene(p,f){
  const {B,M,osso,mani}=f,W=new Float64Array(20),ray=[],o=k=>B[k].o
  // the forearm takes over round the wrist
  const arm=S(15,-15,p[2]+.12*p[1])
  // each finger with its metacarpal, the thumb with its ball
  for(let k=1;k<5;k++)ray[k]=min(mani[k](p),osso[3+3*k](p),osso[4+3*k](p),osso[5+3*k](p))
  ray[5]=min(osso[3](p),osso[4](p),osso[5](p))
  let lo=1e9;for(let k=1;k<6;k++)lo=min(lo,ray[k])
  const m=[0],along=k=>{const i=3+3*k;return dot(sub(p,o(i)),norm(add(qrot(B.mc[k].q,[0,0,1]),qrot(B[i].q,[0,0,1]))))}
  let sum=0;for(let k=1;k<6;k++){const far=k<5?along(k):dot(sub(p,o(4)),qrot(B[4].q,[0,0,1])),c=k<5?14-12.4*S(6,24,far):13-10*S(-14,16,far);m[k]=max(0,1-(ray[k]-lo)/c)**2;sum+=m[k]}
  let best=0,who=0;for(let k=1;k<6;k++){m[k]/=sum;if(m[k]>best){best=m[k];who=k}}
  const catena=k=>{ // knuckle, middle joint, end joint: each gives way over a few millimetres, on the inside farther out
    const i=3+3*k,q=B[i].q,up=qrot(q,[0,1,0]),j=(a,b)=>dot(sub(p,o(b)),norm(add(qrot(B[a].q,[0,0,1]),qrot(B[b].q,[0,0,1])))),y=dot(sub(p,o(i)),up)
    const s1=k<5?S(-9,9,along(k)-7*S(2,-9,y)):S(-9,9,j(3,4)),s2=S(-6,6,j(i+(k<5?0:-11),k<5?i+1:5)),s3=k<5?S(-5,5,j(i+1,i+2)):0
    return [s1,s2,s3]
  }
  let out=0
  for(let k=1;k<5;k++)if(m[k]>0){const [s1,s2,s3]=catena(k),i=3+3*k,r=k<3?0:k-2;W[r]+=m[k]*(1-s1);W[i]+=m[k]*s1*(1-s2);W[i+1]+=m[k]*s1*s2*(1-s3);W[i+2]+=m[k]*s1*s2*s3;if(k===who)out=s1}
  if(m[5]>0){const z=n=>qrot(B[n].q,[0,0,1]),s0=S(-6,16,dot(sub(p,o(3)),z(3))),s1=S(-8,8,dot(sub(p,o(4)),norm(add(z(3),z(4))))),s2=S(-6.5,6.5,dot(sub(p,o(5)),norm(add(z(4),z(5)))));W[0]+=m[5]*(1-s0);W[3]+=m[5]*s0*(1-s1);W[4]+=m[5]*s0*s1*(1-s2);W[5]+=m[5]*s0*s1*s2;if(who===5)out=s1}
  // (the arch of the palm begins in the middle: ring and little metacarpal share it with the palm towards the wrist)
  const near=S(34,4,p[2]);for(const k of [1,2]){W[0]+=W[k]*near*.8;W[k]*=1-near*.8}
  for(let k=0;k<19;k++)W[k]*=1-arm;W[18]+=arm
  return [W,out>.5?who:0,out>.5?best:0,m,out]
}
const quattro=W=>{const l=[...W].map((w,i)=>[w,i]).sort((a,b)=>b[0]-a[0]).slice(0,4),s=l.reduce((a,x)=>a+x[0],0);return l.map(([w,i])=>[i,w/s])}
// From one posture to the other: the turn and the way of every bone.
export const mosse=(A,B)=>A.map((a,i)=>{const q=qmul(B[i].q,qinv(a.q));return {q,t:sub(B[i].o,qrot(q,a.o))}})
const porta=(p,w,M)=>{let x=0,y=0,z=0;for(const [i,k] of w){const v=add(qrot(M[i].q,p),M[i].t);x+=k*v[0];y+=k*v[1];z+=k*v[2]}return [x,y,z]}
// How thick the hide is, in the open hand: doubled over the knuckles, a little more over the middle joints; the cuff is lined.
const spesso=(p,f)=>{
  const {B}=f;let t=1.15
  for(let k=1;k<5;k++){const i=3+3*k,a=qrot(qinv(B[i].q),sub(p,B[i].o)),b=qrot(qinv(B[i+1].q),sub(p,B[i+1].o));if(a[1]>0)t+=1.5*S(1,.72,hypot(a[0]/9.6,(a[2]+1.5)/12.5));if(b[1]>0)t+=.55*S(1,.7,hypot(b[0]/8,b[2]/8.5))}
  const v=qrot(qinv(B[18].q),p);return t+.9*S(-6,-26,v[2])
}
// (the longest way that a corner of the sleeve may go from one posture to the other, millimetres; sellaio.js reads with the same number)
export const VIA=32
export function mano({presa=prese.corsa,h=2.5,quiet=false,corpo,dentro}={}){
  const M=misure(corpo),A=scheletro(aperta,M),guanto={stretto:[9,8]},fa=carne(A,M,guanto),t0=performance.now()
  // 1. the hide of the open hand
  const m=reti(p=>fa.d(p)-spesso(p,fa),[-84,-100,-56],[118,44,214],h),n=m.pos.length
  for(let i=0;i<n;i++)for(let r=0;r<2;r++){const p=m.pos[i],F=q=>fa.d(q)-spesso(q,fa),g=passo(F,p),l=dot(g,g)||1;m.pos[i]=add(p,g,-max(-2,min(2,F(p)))/l)}
  // (cut off below the wrist)
  const polsino=-43,keep=[];for(let i=0;i<m.idx.length;i+=3)if([0,1,2].every(k=>m.pos[m.idx[i+k]][2]>polsino-h*.9))keep.push(m.idx[i],m.idx[i+1],m.idx[i+2])
  const T=m.pos.map(p=>tiene(p,fa)),w=T.map(t=>quattro(t[0]))
  // 2. closed round the rim
  const B=scheletro(presa.posa,M),fb=carne(B,M,guanto),X=mosse(A,B),mondo=p=>add(presa.o,qrot(presa.q,p)),cerchio=p=>{const q=mondo(p);return hypot(hypot(q[0],q[1])-presa.R,q[2])-presa.r}
  const near=Array.from({length:n},()=>new Set());for(let i=0;i<keep.length;i+=3)for(let k=0;k<3;k++){near[keep[i+k]].add(keep[i+(k+1)%3]);near[keep[i+k]].add(keep[i+(k+2)%3])}
  const vic=near.map(s=>[...s]),edge=new Uint8Array(n);{const E=new Map();for(let i=0;i<keep.length;i+=3)for(let k=0;k<3;k++){const a=keep[i+k],b=keep[i+(k+1)%3],s=a<b?a+'_'+b:b+'_'+a;E.set(s,(E.get(s)??0)+1)}for(const [s,c] of E)if(c===1)for(const v of s.split('_'))edge[+v]=1}
  const spessi=m.pos.map(p=>spesso(p,fa)),dito=(k,p)=>k<5?fb.dito(3+3*k,k,p):smin(fb.osso[4](p),fb.osso[5](p),2.8),P=m.pos.map((p,i)=>porta(p,w[i],X))
  const used=new Uint8Array(n);for(const v of keep)used[v]=1
  const chiaro=T.map(t=>t[1]?S(.62,.9,t[2]):0),palmare=T.map(t=>1-t[4]) // (between two fingers nobody says where the hide belongs: it hangs from its neighbours)
  const pelle=i=>{const who=T[i][1],s=spessi[i];return p=>{
    let d;if(who)d=smin(fb.palmo(p),dito(who,p),who<5?7.5:9);else d=fb.d(p);let r=d-s
    if(who){let g=1e9;for(let k=1;k<6;k++)if(k!==who)g=min(g,dito(k,p));r=max(r,(dito(who,p)-g)*.5+.14)}
    const c=cerchio(p);if(sotto[i]&&c>-1&&c<6)r-=.85*exp(-((max(0,c-.12)/2.1)**2))*sotto[i];return max(r,.12-c)}}
  const sotto=m.pos.map((p,i)=>{let y=0;for(const [k,x] of w[i]){const v=qrot(qinv(A[k].q),sub(p,A[k].o));y+=x*v[1]}return S(-1,-5,y)})
  const F=T.map((_,i)=>used[i]?pelle(i):null)
  for(let it=0;it<26;it++){
    const Q=P.slice(),last=it>21
    for(let i=0;i<n;i++){
      if(!used[i])continue
      const v=vic[i];let c=[0,0,0];for(const j of v)c=add(c,P[j],1/v.length);const L=sub(c,P[i])
      if(edge[i]){Q[i]=P[i];continue}
      const web=T[i][1]?1-chiaro[i]:T[i][4]>.04&&T[i][3].filter(x=>x>.22).length>1?S(.04,.3,T[i][4]):0
      let p=add(P[i],L,last?.12:.42),g=passo(F[i],p),l=dot(g,g)||1,d=F[i](p),k=1-web*.93
      const rim=.12-cerchio(p);p=add(p,g,-max(-3,min(3,d))*k/max(.35,l));if(rim>0&&k<.9){const a=passo(cerchio,p);p=add(p,a,max(0,.12-cerchio(p)))}
      Q[i]=p
    }
    for(let i=0;i<n;i++)P[i]=Q[i]
  }
  dentro?.({m,P,keep,F,edge,T,w,used,A,B,fa,fb,cerchio,vic,seam:null,M})
  // 3. seams: the back and the palm of the glove meet all round the hand, along the sides of every finger. Distance to that line and way along it, both in millimetres.
  const lunghi=[0,0,0,0,M.meta[0],M.meta[0]+M.prox[0]];for(let k=1;k<5;k++)lunghi.push(M.meta[k],M.meta[k]+M.prox[k],M.meta[k]+M.prox[k]+M.media[k])
  const seam=m.pos.map((p,i)=>{let d=0,l=0;for(const [k,x] of w[i]){const q=k<19&&k>0&&k<3?A[k]:A[k],v=qrot(qinv(q.q),sub(p,q.o)),r=k===18?-1:k<3?-2.2:-.6;let z=v[2]+(lunghi[k]??0);if(k===5||k>7&&k%3===2&&k<18){const e=(k===5?M.dist[0]+M.punta[0]-14.5:M.dist[(k-5)/3]+M.punta[(k-5)/3]-12),b=k===5?10.8:8.5;if(v[2]>e)z=(lunghi[k]??0)+e+b*Math.atan2(v[2]-e,abs(v[0])+.01)}d+=x*(v[1]-r);l+=x*z}return [d,l]})
  const z_=k=>qrot(A[k].q,[0,0,1]),piano=(a,b)=>{const n=norm(add(z_(a),z_(b))),o=A[b].o;return p=>dot(sub(p,o),n)},pieghe=[null,...[1,2,3,4].map(k=>[piano(3+3*k,4+3*k),piano(4+3*k,5+3*k)]),[piano(4,5),piano(3,4)]]
  const point=m.pos.map((p,i)=>{if(seam[i][0]<0){let near=9.5;const k=T[i][1];if(k)for(const f of pieghe[k]){const d=f(p);if(abs(d)<abs(near))near=d}return 1+near/10}let u=0,s=0;const c=[1,2,3,4].map(k=>{const v=qrot(qinv(A.mc[k].q),sub(p,A.mc[k].o));return v[0]});for(let k=0;k<3;k++)if(c[k]<=0&&c[k+1]>=0){u=k+1+c[k]/(c[k]-c[k+1]);s=1}return s?u:c[0]>0?1-min(.45,c[0]/22):4+min(.45,-c[3]/22)})
  // out: metres, frame of the wheel
  const o={pos:[],nor:[],uv:[],fin:[],pun:[],ossi:[],pesi:[],mos:[],idx:[]},fermo=new Array(12).fill(0),put=(p,nn,u,v,id,occ,W,q=0,mos=fermo)=>{const a=mondo(p),b=qrot(presa.q,nn);o.pos.push(a[0]/1000,a[1]/1000,a[2]/1000);o.nor.push(...b);o.uv.push(u/1000,v/1000);o.fin.push(id,occ,0);o.pun.push(q);o.mos.push(...mos);const s=W.map(([i,x])=>[i,x]);while(s.length<4)s.push([0,0]);o.ossi.push(...s.map(x=>x[0]));o.pesi.push(...s.map(x=>x[1]));return o.pos.length/3-1}
  const N=m.pos.map(()=>[0,0,0]);for(let i=0;i<keep.length;i+=3){const [a,b,c]=[keep[i],keep[i+1],keep[i+2]],g=cross(sub(P[b],P[a]),sub(P[c],P[a]));for(const v of [a,b,c])N[v]=add(N[v],g)}
  for(let i=0;i<n;i++)N[i]=norm(N[i]);{const L=N.map((q,i)=>norm(vic[i].reduce((a,j)=>add(a,N[j],.25),q)));for(let i=0;i<n;i++)N[i]=L[i]}
  // the folds it lies in every day, with a finer net there (rughe.mjs); none where the rim or the strap holds it down
  const Z18=qrot(B[18].q,[0,0,1]),R=rughe({P:P.map((p,i)=>used[i]?p:null),N,idx:keep,quieto:p=>S(.3,2.4,cerchio(p))*(.3+.7*S(-15,-9,dot(p,Z18))),misto:(a,b,i)=>{const W=Array(19).fill(0);for(const v of [a,b])for(const [k,x] of w[v])W[k]+=x/2;w[i]=quattro(W);seam[i]=[0,1].map(k=>(seam[a][k]+seam[b][k])/2);point[i]=abs(point[a]-point[b])<.6?(point[a]+point[b])/2:point[a]}})
  const nome=new Int32Array(R.P.length).fill(-1)
  for(let i=0;i<R.P.length;i++)if(R.P[i])nome[i]=put(R.P[i],R.N[i],seam[i][0],seam[i][1],seam[i][0]>0?45:46,1,w[i],point[i])
  for(const v of R.idx)o.idx.push(nome[v])
  const count=[['hide',o.idx.length/3]],mark=s=>count.push([s,o.idx.length/3-count.reduce((a,c)=>a+c[1],0)])
  // 4. round the wrist, in the frame of the forearm: the cuff ends in a turned edge of real thickness, a strap with a snap, the sleeve of cloth.
  const I=B[18].q,arm=p=>qrot(I,p),pelo=p=>fb.d(p),fuori=(z,a,off=0)=>{const d=[sin(a),cos(a),0];let r=70;for(let k=0;k<40;k++){const q=pelo(arm([d[0]*r,d[1]*r,z]))-off;if(abs(q)<.01)break;r-=q*.9}return [[d[0]*r,d[1]*r,z],d]}
  const K=[[18,1]],ring=(rows,nt,id,uvs,W=()=>K)=>{let last=null;rows.forEach((row,i)=>{const now=row.map(([p,nn,occ],k)=>put(arm(p),arm(nn),...uvs(i,k,p),id,occ,W(p)));if(last)for(let k=0;k<nt;k++)o.idx.push(last[k],last[k+1],now[k+1],last[k],now[k+1],now[k]);last=now})}
  {const nt=72,rows=[[polsino+2.5,2.05,[0,1],.95],[polsino-1.2,2.35,[-.25,1],1],[polsino-2.6,2.15,[-.8,.6],1],[polsino-3.1,1.3,[-1,0],.75],[polsino-2.5,.45,[-.7,-.7],.4],[polsino+1,.1,[0,-1],.15],[polsino+9,0,[0,-1],.02]]
    ring(rows.map(([z,off,nz,occ])=>Array.from({length:nt+1},(_,k)=>{const [p,d]=fuori(max(z,-60),2*PI*k/nt,off);return [p,norm([d[0]*nz[1],d[1]*nz[1],nz[0]]),occ]})),nt,45,(i,k,p)=>[-6.2+i*1.5,k*2.75])}
  mark('cuff')
  { // strap over the back of the wrist
    const z0=-21,half=8.6,from=-2.15,to=1.75,rows=[];for(let a=from;a<=to+1e-6;a+=.075){const t=min(1,(a-from)/.32),k=sqrt(max(0,1-(1-t)*(1-t)))
      rows.push([[-1,.1,-1.4,.2],[-.985,1.2,-1,.7],[-.93,1.75,-.35,.95],[0,1.95,0,1],[.93,1.75,.35,.95],[.985,1.2,1,.7],[1,.1,1.4,.2]].map(([x,y,b,occ])=>{const [p,d]=fuori(z0+x*half*max(.02,k),a,2.05+y*(a<from+.01?.05:1));return [p,norm([d[0],d[1],b]),occ]}))}
    ring(rows,6,47,(i,k)=>[[-8.6,-8.5,-8,0,8,8.5,8.6][k],i*2.5])
    const [c0,d0]=fuori(z0,from+.6,3.55),c=arm(c0),nn=arm(d0),x=norm(arm([0,0,1])),y=cross(nn,x),rings=[[5.4,-.2,1.2,.4],[5.2,.8,.9,.9],[4.5,1.25,.25,1],[3.3,1.15,-.35,.6],[2.8,1.45,.5,.9],[1.5,1.9,.25,1]];let last=null
    for(const [r,z,b,occ] of rings){const row=[];for(let k=0;k<20;k++){const a=2*PI*k/20,u=add(x.map(v=>v*cos(a)),y,sin(a));row.push(put(add(add(c,u,r),nn,z),norm(add(nn,u,b)),u[0]*r,u[1]*r,49,occ,K))}if(last)for(let k=0;k<20;k++){const j=(k+1)%20;o.idx.push(last[k],last[j],row[j],last[k],row[j],row[k])}last=row}
    const top=put(add(c,nn,2),nn,0,0,49,1,K);for(let k=0;k<20;k++)o.idx.push(last[k],last[(k+1)%20],top)}
  mark('strap')
  { // the sleeve: cloth that was computed on the arm in three postures of the game (manica.mjs, gomito.mjs). Kept is the middle one; the two others as ways from there (mos), so that the
    // folds of the elbow open and close with it. Its turned opening shows its thickness, its end is closed over the shoulder.
    const S0=38,L=braccia.avanti,nt=52,St=tela(S0),S1=St.s[St.ns-1],na=St.nt,ny=St.ns-1,w3=(p,a,b,c,t)=>[0,1,2].map(j=>a[j]+.5*t*(b[j]-p[j]+t*(2*p[j]-5*a[j]+4*b[j]-c[j]+t*(3*(a[j]-b[j])+c[j]-p[j])))),indietro=qinv(presa.q)
    const teli=St.stati.map(e=>{
      let q=e.righe;{const v=q;q=v.map((r,i)=>r.map((p,k)=>i<1||i>=ny?p:[0,1,2].map(j=>.7*p[j]+.075*(v[i-1][k][j]+v[i+1][k][j]+r[(k+1)%na][j]+r[(k+na-1)%na][j]))))} // (the grain of the threads out)
      // (and at the hem, which is three cloths thick, no pinch smaller than the thickness)
      // (there and back, .6 and -.62, or the opening would grow narrow and the strap look through)
      for(let t=0;t<16;t++){const v=q;q=v.map((r,i)=>{const s=i*(S1-S0)/ny,k0=(t%2?-.62:.6)*(1-S(16,36,s));return k0===0?r:r.map((p,k)=>[0,1,2].map(j=>{const lati=(r[(k+1)%na][j]+r[(k+na-1)%na][j])/2,m=i?(lati*2+v[i-1][k][j]+v[i+1][k][j])/4:lati;return p[j]+(m-p[j])*k0}))})}
      const riga=(i,k)=>q[max(0,min(ny,i))][(k%na+na)%na],su_=(i,x)=>{const k=floor(x);return w3(riga(i,k-1),riga(i,k),riga(i,k+1),riga(i,k+2),x-k)},punto=(s,a)=>{const x=a/(2*PI)*na,y=(s-S0)/(S1-S0)*ny,i=max(0,min(ny-1,floor(y)));return w3(su_(i-1,x),su_(i,x),su_(i+1,x),su_(i+2,x),y-i)}
      const verso=(s,a)=>norm(cross(sub(punto(min(S1,s+2.4),a),punto(max(S0,s-2.4),a)),sub(punto(s,a+.05),punto(s,a-.05)))),giu=[0,-sin(e.piega),-cos(e.piega)]
      // (which way is out: the sheet has one outside all over)
      let voto=0;for(let k=0;k<24;k++){const a=2*PI*k/24;voto+=dot(verso(120,a),sub(punto(120,a),[0,0,L-120]))}const f=voto<0?-1:1
      const cima=[0,1,2].map(j=>giu[j]*(S1-L))
      // (the lining hangs from the hem toward the arm, not at right angles to every small fold: there it came out on the other side, in black teeth)
      const mezzo=[S0,S0+4,S0+20].map(s=>{let c=[0,0,0];for(let k=0;k<24;k++)c=add(c,punto(s,2*PI*k/24),1/24);return c}),dentro_=(s,a,d)=>{const p=punto(s,a),c=mezzo[s<S0+2?0:s<S0+10?1:2],r=sub(c,p),l=len(r);return add(p,r,min(.45,d/l))}
      return {e,punto,dentro_,verso:(s,a)=>verso(s,a).map(x=>x*f),spalla:(a,u)=>{const p=punto(S1,a),r=sub(p,cima),R=len(r);return [add(add(cima,r,cos(u)),giu,R*.8*sin(u)),norm(add(r.map(x=>x/R*cos(u)),giu,sin(u)*1.1))]}}
    })
    const rows=[[S0+20,-4.2,.03],[S0+4,-3.4,.12],[S0+.6,-1.9,.5],[S0,-.4,.85],[S0+.9,.8,1],[S0+3,.9,1],[S0+13.8,.8,1],[S0+15,-.3,.4],[S0+16.2,.4,.95]];for(let s=S0+21;s<S1-4;s+=s<L-80?6.4:s<L+75?4.9:s<L+130?8:15)rows.push([s,0,1]);rows.push([S1,0,1]);for(const u of [.22,.45,.68,.9,1.12,1.34,1.54])rows.push([S1,0,1,u])
    let last=null,lontano=0;rows.forEach(([s,up,occ,u],i)=>{const now=[],e=S(S0,L,s)*.35+.65*min(1,(s-S0)/(L-S0)),g=S(-96,96,s-L),W=[(1-e)*(1-g),e*(1-g),g];for(let k=0;k<=nt;k++){const a=2*PI*(k%nt)/nt
      const [B_,C_,A_]=teli.map(t=>{let p,n;if(u)[p,n]=t.spalla(a,u);else{n=t.verso(s,a);p=i<3?t.dentro_(s,a,-up):add(t.punto(s,a),n,up);if(i<=1)n=n.map(x=>-x);if(i===2||i===3)n=norm(add(n.map(x=>x*(i-2.6)),[0,0,1]))}
        const d=disfa(t.e.dq,W),w=add(t.e.gomito,qrot(t.e.q19,p));return [d.posto(w.map(x=>x/1000)).map(x=>x*1000),d.verso(qrot(t.e.q19,n))]})
      // a fold is dark at its bottom
      let deep=1;if(i>8&&s<S1-14){const t=teli[1],p0=t.punto(s,a),m=[t.punto(s-9,a),t.punto(s+9,a),t.punto(s,a-.2),t.punto(s,a+.2)].reduce((x,y)=>add(x,y,.25),[0,0,0]);deep=1-.62*max(0,min(1,(dot(sub(m,p0),t.verso(s,a))-.25)*.42))}
      const via=[...sub(B_[0],C_[0]),...sub(A_[0],C_[0]),...sub(B_[1],C_[1]),...sub(A_[1],C_[1])];for(let j=0;j<6;j++)lontano=max(lontano,abs(via[j]))
      now.push(put(qrot(indietro,sub(C_[0],presa.o)),qrot(indietro,C_[1]),k/nt*270,(u?s+40*u:s)/2,69,occ*deep,[18,19,20].map((b,j)=>[b,W[j]]).filter(x=>x[1]>.001),0,via))}
      if(last)for(let k=0;k<nt;k++)o.idx.push(last[k],last[k+1],now[k+1],last[k],now[k+1],now[k]);last=now})
    if(!quiet)console.log('sleeve: farthest way between two postures',lontano.toFixed(1),'mm')
  }
  mark('sleeve')
  for(let t=0;t<o.idx.length;t+=3){const [a,b,c]=[0,1,2].map(k=>o.idx[t+k]),p=[a,b,c].map(v=>[o.pos[3*v],o.pos[3*v+1],o.pos[3*v+2]]),g=cross(sub(p[1],p[0]),sub(p[2],p[0])),nn=[0,1,2].map(k=>o.nor[3*a+k]+o.nor[3*b+k]+o.nor[3*c+k]);if(dot(g,nn)<0)[o.idx[t+1],o.idx[t+2]]=[c,b]}
  // how the closing went: corners inside the rim, thinnest and fattest triangle against the cut
  let deep=0;for(let i=0;i<n;i++)if(used[i])deep=min(deep,cerchio(P[i]))
  if(!quiet)console.log('hand',count.map(c=>c.join(' ')).join(', '),'| corners',o.pos.length/3,'triangles',o.idx.length/3,'| deepest in the rim',deep.toFixed(2),'|',(performance.now()-t0).toFixed(0),'ms')
  o.B=B;o.presa=presa;o.P=P;return o
}
// Neighbours next to each other: the card finds its corners again, the file packs smaller.
export function ordina(o){
  const nt=o.idx.length/3,nv=o.pos.length/3,at=Array.from({length:nv},()=>[]),done=new Uint8Array(nt),seq=[]
  for(let i=0;i<o.idx.length;i++)at[o.idx[i]].push(i/3|0)
  for(let s=0;s<nt;s++){if(done[s])continue;const q=[s];done[s]=1;for(let h=0;h<q.length;h++){const t=q[h];seq.push(t);for(let k=0;k<3;k++)for(const u of at[o.idx[3*t+k]])if(!done[u]){done[u]=1;q.push(u)}}}
  const name=new Int32Array(nv).fill(-1),idx=[],from=[];for(const t of seq)for(let k=0;k<3;k++){const v=o.idx[3*t+k];if(name[v]<0){name[v]=from.length;from.push(v)}idx.push(name[v])}
  const pick=(a,k)=>from.flatMap(v=>a.slice(k*v,k*v+k));return {...o,pos:pick(o.pos,3),nor:pick(o.nor,3),uv:pick(o.uv,2),fin:pick(o.fin,3),pun:pick(o.pun,1),ossi:pick(o.ossi,4),pesi:pick(o.pesi,4),mos:pick(o.mos,12),idx}
}
if(process.argv[1]&&(await import('node:path')).resolve(process.argv[1])===(await import('node:path')).resolve(import.meta.filename)){
  const {models,inCabin,join,column,turn}=await import('./leggi.mjs'),{bake,faceSeats}=await import('./luce.mjs'),{planes,wide}=await import('./impacca.mjs'),{vicini}=await import('../../src/sellaio.js'),{tree,cast}=await import('./raggi.mjs')
  const [threads=6,rays=160]=process.argv.slice(2).map(Number),g=ordina(mano({h:+(process.env.H||2.5)})),n=g.pos.length/3,m=models()[0]
  // shade between the fingers, against the rim, under the strap: rays of 22 mm, against the hand itself and the rim
  {
    const R=g.presa.R/1000,r=g.presa.r/1000,pos=[...g.pos],idx=[...g.idx],k0=pos.length/3;for(let i=0;i<=48;i++){const a=(-50+100*i/48)*PI/180;for(let j=0;j<20;j++){const b=2*PI*j/20;pos.push((R+r*cos(b))*cos(a),(R+r*cos(b))*sin(a),r*sin(b));if(i<48){const p=k0+i*20+j,q=k0+i*20+(j+1)%20;idx.push(p,q,p+20,q,q+20,p+20)}}}
    const T=tree(Float32Array.from(pos),Uint32Array.from(idx)),K=40;let seed=7;const rnd=()=>{seed=Math.imul(seed^seed>>>15,2246822519)+0x9e3779b9|0;return ((seed^seed>>>13)>>>0)/4294967296}
    for(let i=0;i<n;i++){const N=norm(g.nor.slice(3*i,3*i+3)),P=[0,1,2].map(j=>g.pos[3*i+j]+N[j]*.00035),A=norm(abs(N[0])>.8?cross(N,[0,1,0]):cross(N,[1,0,0])),C=cross(N,A);let s=0;const f0=rnd()*6.283
      for(let k=0;k<K;k++){const z=sqrt((k+.5)/K),f=f0+k*2.39996,c=sqrt(1-z*z),D=[0,1,2].map(j=>A[j]*cos(f)*z+C[j]*sin(f)*z+N[j]*c);if(!cast(T,...P,...D,.022,true))s++}
      g.fin[3*i+1]=min(1,max(.03,g.fin[3*i+1]*(s/K)))}
  }
  const side=s=>{const pos=new Float32Array(3*n),nor=new Float32Array(3*n);for(let i=0;i<n;i++){pos.set(column(m,s*g.pos[3*i],g.pos[3*i+1],g.pos[3*i+2]),3*i);nor.set(turn(m,s*g.nor[3*i],g.nor[3*i+1],g.nor[3*i+2]),3*i)}return {pos,nor,uv:new Float32Array(2*n),fin:Float32Array.from(g.fin),idx:Uint32Array.from(g.idx)}}
  const J=join([side(1),side(-1),inCabin(m,0,m.cabin),inCabin(m,0,m.wheel,'wheel')]),keep=J.nor.slice(0,6*n);faceSeats(J);J.nor.set(keep)
  const res=await bake(J,2*n,{threads,rays}),lux=new Int8Array(8*n)
  for(let i=0;i<2*n;i++){const [x,y,z,b]=res.subarray(4*i,4*i+4),l=hypot(x,y,z),k=l>1e-9?sqrt(min(1,l))/l:0;[x*k,y*k,z*k,sqrt(min(1,max(0,b)))].forEach((v,j)=>lux[4*i+j]=round(127*v/2))}
  const head=Buffer.alloc(8);head.writeUInt32LE(n,0);head.writeUInt32LE(g.idx.length,4)
  const oct=new Int8Array(2*n);for(let i=0;i<n;i++){let [x,y,z]=g.nor.slice(3*i,3*i+3);const s=abs(x)+abs(y)+abs(z);x/=s;y/=s;z/=s;if(z<0)[x,y]=[(1-abs(y))*(x<0?-1:1),(1-abs(x))*(y<0?-1:1)];oct[2*i]=round(127*x);oct[2*i+1]=round(127*y)}
  let top=0;const code=new Int32Array(g.idx.length);g.idx.forEach((v,i)=>{code[i]=top-v;if(v===top)top++}) // (how far back from the newest corner)
  const plain=a=>{const lo=new Uint8Array(a.length),hi=new Uint8Array(a.length);a.forEach((v,i)=>{lo[i]=v&255;hi[i]=v>>8});return Buffer.concat([Buffer.from(hi.buffer),Buffer.from(lo.buffer)])}
  const next=vicini(g.idx,n)
  // (weights: bytes that add up to 255; the first one is what is left)
  const W=new Uint8Array(4*n);for(let i=0;i<n;i++){let s=0;for(let k=3;k>0;k--){W[4*i+k]=round(255*g.pesi[4*i+k]);s+=W[4*i+k]}W[4*i]=255-s}
  fs.writeFileSync(path.join(root,'temp/cabina/mano.bin'),Buffer.concat([head,plain(code),wide(Int32Array.from(g.pos,x=>round(x*32000)),3,next),planes(oct,2,next),wide(Int32Array.from(g.uv,x=>round(x*64000)),2,next),planes(Uint8Array.from(g.fin,(x,i)=>i%3===1?round(x*63):i%3===2?round(40*g.pun[i/3|0]):x),3,next),planes(Uint8Array.from(g.ossi),4,next),planes(W,4,next),planes(lux.subarray(0,4*n),4,next),planes(lux.subarray(4*n),4,next),planes(Int8Array.from(g.mos,(x,i)=>max(-127,min(127,round(i%12<6?x*127/VIA:x*63.5)))),12,next)]))
  console.log('hand',n,'corners',g.idx.length/3,'triangles each')
}
