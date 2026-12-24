// Mesh of the needle trees (aghi.js has their pattern): slot 3 hemlock and white pine in
// one buffer, the shader leaves out the half a tree does not need; slot 4 balsam fir and
// red spruce. Near: single shoots on real boughs. Middle: one ribbon for each bough with
// the picture of the same shoots. info.x: 2.4 (near) or 1.8 (middle) + .01 per side of the
// spray + .02 for dead twigs, + .04 for cones.
import {kinds,clamp,mix,add,sub,cross,norm,lerp,UP,random,builder,tube,W8,H5} from './chioma-base.js'
import {specie,ramo,palchi,forme,fusto,numero,chi as sorte} from './aghi.js'
import {rich} from './leggero.js'
import {RAMETTI,FINE} from './cambio.js'
const {sin,cos,sqrt,max,min,PI,exp,floor,ceil,round,hypot}=Math

// Needle area in cells of the crown; what a point sees of the sphere past it, and to
// which side: fine enough that a tier lies in the shade of the one above.
const vie=[];for(let i=0;i<20;i++){const z=1-2*(i+.5)/20,a=i*2.39996,r=sqrt(1-z*z);vie.push([r*cos(a),z,r*sin(a)])}
function campo(pts,m,H,h){
  const nx=ceil(2*m/h),ny=ceil((H+1.2)/h),g=new Float32Array(nx*nx*ny),at=(x,y,z)=>{const i=floor((x+m)/h),j=floor((y+.4)/h),k=floor((z+m)/h);return i<0||j<0||k<0||i>=nx||k>=nx||j>=ny?-1:(k*ny+j)*nx+i}
  for(const [p,A] of pts){const c=at(p[0],p[1],p[2]);if(c>=0)g[c]+=.5*A/(h*h*h)}
  return p=>{
    let a=0,b=[0,0,0]
    for(const d of vie){
      let od=0
      for(let t=h*1.1,s=h;t<7;t+=s,s*=1.2){const c=at(p[0]+d[0]*t,p[1]+d[1]*t,p[2]+d[2]*t);if(c>=0)od+=g[c]*s}
      const v=exp(-od);a+=v;b[0]+=d[0]*v;b[1]+=d[1]*v;b[2]+=d[2]*v
    }
    const l=hypot(...b);return {a:a/vie.length,b:l>1e-3?b.map(x=>x/l):UP}
  }
}
// place and frame on a bough, s metres from the stem: T out, N up, B = T x N
function quadro(b,s){
  const f=clamp(s/b.L)*5,i=min(4,floor(f)),u=f-i,q=b.q,tan=j=>norm(sub(q[min(5,j+1)],q[max(0,j-1)])),T=norm(lerp(tan(i),tan(i+1),u)),B=norm(cross(T,UP)),N=cross(B,T)
  return {p:add(lerp(q[i],q[i+1],u),T,s-clamp(s,0,b.L)),T,N,B}
}
export function conifer(slot){
  const k=kinds[slot],H=k.height,code=slot*.1,hero=builder(),mid=builder(),R=random(4409+slot*101)
  const ks=slot===3?[0,1]:[2],folto=[],raro=[],grossi=[],fili=[] // shoots: groups of indices, near and middle; the near wood, simpler and simpler
  const pts=[];for(let i=0,n=24;i<=n;i++){const y=-.8+(H+.8)*i/n;pts.push([0,y,0])}
  const rad=pts.map(p=>fusto(slot,p[1]))
  const alone=slot===3?null:0
  let lights=[]
  const boughsAll=[],fini=[]
  for(const kk of ks){
    const s=specie[kk],boughs=palchi[kk],pat=[0,1].map(j=>ramo(kk,j)),[Ls,Ws]=s.shoot,[Lb,Wb]=s.bough,pine=kk===1,hem=kk===0,vs=kk===2?[8,9,10,11,12,13,14,15]:[0,1,2,3].map(v=>v+4*kk)
    const low=1.35*max(...vs.map(v=>forme[v][6]))
    boughsAll.push(...boughs)
    // the shoots of a bough in tree space
    const shoots=[]
    for(const b of boughs)if(!b.moncone)for(const [i,e] of pat[b.j].el.entries()){
      const s0=b.L+e.p[0];if(s0<.06*b.L+.03)continue
      const f=quadro(b,s0),m=b.m,v=q=>add(add(f.T.map(x=>x*q[0]),f.N,q[1]),f.B,q[2]*m)
      const h=add(add(f.p,f.N,e.p[1]),f.B,e.p[2]*m)
      // (those that carry the bough on follow its bend)
      shoots.push({b,s:s0,side:Math.abs(e.p[2]),h,d:e.dritto?norm(sub(quadro(b,s0+e.l).p,h)):v(e.d),n:v(e.n),l:e.l*(pine?1:min(1,.72+.5*b.L)),q:e.q,f:e.f*m,chi:numero(i)})
    }
    const area=[];for(const e of shoots)for(const t of [.2,.5,.8])area.push([add(e.h,e.d,e.l*t),e.l*(pine?e.l*.5:Ws)*.6/3])
    const light=campo(area,slot===3?5.6:2.7,H,slot===3?.3:.19)
    lights.push(light)
    // a flattened spray from h along d, n its upper side: rows across, two corners each.
    // u0 u1 along its picture, vc half the height of its picture from the top of the cell
    // row, dv half that height; tipo 0 alive 1 dead 2 cone
    const spray=(out,ix,{h,d,n,l,w,col,u0,u1,vc,dv,f=1,tipo=0,id,sag=0,sh,s:along=0,side=0,num=0,chi=numero(num+floor(id*7)),dim=1},rows,lit=light)=>{
      const st=out.pos.length/3,g=[]
      for(const t of rows){
        const o=t?add(d.map(x=>x*l*t),[0,-1,0],sag*l*t*t):d.map(x=>x*.003),L=lit(add(h,d,l*max(.12,t))),a=clamp(L.a*dim*(t<.1?.85:1))
        for(const sg of [0,1])out.v(add(h,o),L.b,(col+u0+(u1-u0)*t)*W8,1-(s.row+vc-(sg?1:-1)*f*dv)*H5,[2.4+.01*(tipo*2+sg),a,sh,min(1,.35+.65*t)],o,n.map(x=>x*w),[along,side,id+.35,num+chi])
      }
      for(let i=1;i<rows.length;i++){const a=st+(i-1)*2;g.push(a,a+1,a+2,a+2,a+1,a+3)}
      g.chi=chi;ix.push(g)
    }
    // the wood of a limb: three or four sides
    const limb=(out,line,r0,r1,sides,b,along,dim=1,num=0,nudo=false)=>{
      const st=out.pos.length/3;let arc=0,nm=null
      line.forEach((p,i)=>{
        const t=norm(sub(line[min(line.length-1,i+1)],line[max(0,i-1)])),L=light(p),r=mix(r0,r1,i/(line.length-1));if(i)arc+=hypot(...sub(p,line[i-1]))
        nm=nm?norm(add(nm,t,-(nm[0]*t[0]+nm[1]*t[1]+nm[2]*t[2]))):norm(cross(t,Math.abs(t[1])<.9?UP:[1,0,0]));const bi=cross(t,nm)
        for(let j=0;j<=sides;j++){const a=j/sides*2*PI,q=add(nm.map(x=>x*cos(a)),bi,sin(a)),pp=add(p,q,r);out.v(pp,q,j/sides*.25,arc*1.2,[code,clamp(.4+.8*L.a)*dim,b.sh,.12+.5*i/line.length],sub(pp,b.q[0]),null,[along+arc,0,b.id+.35,num])}
      })
      for(let i=1;i<line.length;i++)for(let j=0;j<sides;j++){const a=st+(i-1)*(sides+1)+j,c=st+i*(sides+1)+j;out.idx.push(a,c,a+1,a+1,c,c+1)}
      // (the same for the shorter lists: grossi without side twigs, three sides, two pieces among the needles and three where it is bare. fili: a limb is one flat strip)
      if(rich&&out===hero&&(!num||nudo)){
        const n=line.length-1,rows=n<3||num?[0,n]:nudo?[0,ceil(n/3),ceil(2*n/3),n]:[0,ceil(n/2),n],round=sides>3?[0,sides>4?2:1,3,sides]:[0,1,2,3],ring=sides+1
        for(let i=1;i<rows.length;i++)for(let j=1;j<4;j++){const a=st+rows[i-1]*ring,c=st+rows[i]*ring,u=round[j-1],v=round[j];grossi.push(a+u,c+u,a+v,a+v,c+u,c+v)}
        if(!num){const c=st+n*ring,h=sides>>1;fili.push(st,c,st+h,st+h,c,c+h)}
      }
    }
    // The same bough near by (rich): its side branches one by one, each with the picture of a whole bough at a third of its size. A spray is built like the
    // bough it hangs on, so the picture is right, three times as fine, and each has its own slope and its own light; one ribbon of 4 m was a sheet of paper.
    // A dead bough: no needles pull it, but the snow of many winters did. It hangs more toward its end, bent this way and that, and most have lost their tip.
    const secco=(b,cuore)=>{
      const n=b.L>1.6?7:6,q=sorte(b.id*2.3,72),fin=b.L*(sorte(b.id*1.9,71)<.72?.34+.56*q:1),cala=(.05+.17*sorte(b.id*2.9,75))*b.L,line=[cuore]
      for(let i=1;i<n;i++){const t=i/(n-1),f=quadro(b,fin*t),a=.025+.03*b.L*t;line.push(add(add(add(f.p,f.N,a*(sorte(b.id*1.3+i,73)-.5)),f.B,a*(sorte(b.id*1.7+i,74)-.5)),UP,-cala*(fin*t/b.L)**2))}
      return {line,fin,cala}
    }
    const fronda=b=>{
      const foot=(h,d,n,l,j,m,i,s0,side,wide)=>{
        const q=clamp(l/(.85*Lb),.16,.5),st=mid.pos.length/3,g=[],rows=l>.62?[0,.55,1]:[0,1]
        for(const t of rows){
          const o=t?add(d.map(x=>x*l*t),UP,-.1*l*t*t):d.map(x=>x*.003),L=light(add(h,d,l*max(.15,t))),u=1-l*(1-t)/(q*Lb)*.975
          for(const sg of [0,1])mid.v(add(h,o),L.b,(s.col+2+(kk===2?0:j)+u-.012)*W8,1-(s.row+(kk===2?(j+.5-(sg?1:-1)*m*.492)/2:.5-(sg?1:-1)*m*.492))*H5,[1.8+.01*sg,clamp(L.a),b.sh,min(1,.3+.7*t)],o,n.map(x=>x*Wb*(pine?.55:hem?.56:.6)*q*wide),[s0+.5*l*t,side,b.id+.35,.25])
        }
        for(let i=1;i<rows.length;i++){const a=st+(i-1)*2;g.push(a,a+1,a+2,a+2,a+1,a+3)}
        fini.push(...g)
      }
      const F=pat[b.j].fronde,passo=pine?1:2
      for(let i=F.length-1;i>=0;i-=passo){
        const e=F[i],s0=b.L+e.p[0];if(s0<.06*b.L+.03)continue
        const f=quadro(b,s0),m=b.m,v=q=>add(add(f.T.map(x=>x*q[0]),f.N,q[1]),f.B,q[2]*m),r=sorte(b.id*1.3+i*2.7,60)
        foot(add(add(f.p,f.N,e.p[1]),f.B,e.p[2]*m),v(e.d),v(e.n),e.l*(pine?1:min(1,.72+.5*b.L))*(pine?1:1.1),r<.5?0:1,(i>>1)&1?1:-1,i,s0,Math.abs(e.p[2]),pine?1.13:hem?1.32:1.36)
      }
    }
    for(const b of boughs){
      const r0=pine?.012+.0105*b.L:hem?.009+.0085*b.L:.007+.0085*b.L
      // It begins near the axis: many stems are thinner than this one, and the sawn end of the branch stood beside them. A dead one below the crown is bare: it bends
      // this way and that, its end has broken off, and two straight pieces with an elbow were wire.
      const nudo=!b.moncone&&b.y<low,cuore=[b.q[0][0]*.3,b.q[0][1],b.q[0][2]*.3]
      if(nudo){
        const {line,fin}=secco(b,cuore)
        limb(hero,line,r0*1.15,fin<.98*b.L?r0*.42:.0035,b.L>1.6?5:4,b,0,1.35,0,true)
      }else limb(hero,b.moncone?[cuore,b.q[5]]:b.L>2.4?[cuore,...b.q.slice(1)]:b.L>1?[cuore,b.q[1],b.q[2],b.q[4],b.q[5]]:[cuore,b.q[2],b.q[3],b.q[5]],b.moncone?.016+.03*b.L:r0,b.moncone?.009:.0028,b.L>2.8?4:3,b,0)
      if(b.moncone)continue
      for(const [i,w] of pat[b.j].legni.entries()){
        const s0=b.L+w.a[0];if(s0<.1*b.L||pine&&w.ra<.0062)continue
        const f=quadro(b,s0),S=nudo&&secco(b,cuore);if(S){if(s0>.97*S.fin)continue;f.p=add(f.p,UP,-S.cala*(s0/b.L)**2)} // (on the wood that is left, and as low)
        const at=q=>add(add(add(f.p,f.T,q[0]-w.a[0]),f.N,q[1]),f.B,q[2]*b.m),A=at(w.a),B=at(w.b),D=sub(B,A),len=hypot(...D),z=k=>len*(sorte(b.id*1.7+i*3.1,k)-.5)
        // (none of them straight, no two parallel: bare on a dead bough they were a rake)
        const E=add(add(B,UP,.22*z(50)),f.T,.2*z(51));limb(hero,b.y<low?[A,add(add(lerp(A,E,.4),UP,.2*z(52)),f.T,.2*z(53)),E]:[A,E],w.ra,w.rb,3,b,s0,b.y<low?1.35:1,i+(rich&&nudo?65:1),nudo)
      }
      // the whole bough as one ribbon with its picture
      const rows=b.L>1.7?[0,.34,.67,1]:[0,.5,1],st=mid.pos.length/3,g=[]
      for(const t of rows){
        const f=quadro(b,b.L*t),o=t?sub(f.p,b.q[0]):f.T.map(x=>x*.003),L=light(add(f.p,f.T,t<.2?.12*b.L:0)),u=1-b.L*(1-t)/Lb*.975
        for(const sg of [0,1])mid.v(add(b.q[0],o),L.b,(s.col+2+(kk===2?0:b.j)+u-.012)*W8,1-(s.row+(kk===2?(b.j+.5-(sg?1:-1)*b.m*.492)/2:.5-(sg?1:-1)*b.m*.492))*H5,[1.8+.01*sg,clamp(L.a),b.sh,min(1,.2+.8*t)],o,f.N.map(x=>x*Wb*(pine?.55:hem?.56:.6)),[b.L*t,0,b.id+.35,rich&&b.L>.8?.5:0])
      }
      for(let i=1;i<rows.length;i++){const a=st+(i-1)*2;g.push(a,a+1,a+2,a+2,a+1,a+3)}
      raro.push(g)
      if(rich&&b.L>.8)fronda(b)
      // dead below the living crown: a broken limb with grey twigs, lichen hanging from them
      if(b.y<low){
        // (farther off a line each: their twigs alone would be crumbs in the air)
        // (a flat strip, tilted: at 30 m a round one is as thin and costs three times as much)
        {const st=mid.pos.length/3,S=secco(b,b.q[0]).line,line=[S[0],S[2],S[S.length-3],S[S.length-1]];let arc=0
        line.forEach((p,i)=>{const t=norm(sub(line[min(3,i+1)],line[max(0,i-1)])),w=norm(add(cross(cross(t,UP),t),norm(cross(t,UP)),i&1?.8:-.5)),r=mix(r0*1.1,.0095,i/3),L=light(p);if(i)arc+=hypot(...sub(p,line[i-1]));for(const sg of [1,-1]){const q=add(p,w,sg*r);mid.v(q,norm(add(L.b.map(x=>x*.5),UP,.8)),sg*.06+.06,arc*1.2,[code,clamp(.4+.8*L.a)*1.3,b.sh,.12+.12*i],sub(q,b.q[0]),null,[arc,0,b.id+.35,0])}})
        for(let i=0;i<3;i++){const a=st+i*2;mid.idx.push(a,a+1,a+2,a+2,a+1,a+3)}}
        // two in three still carry side twigs: a thin blade each
        if(R()<.67)for(let i=0,n=b.L>1?4:2;i<n;i++){
          const s0=b.L*(.2+.7*(i+R()*.8)/n),f=quadro(b,s0),sd=i&1?1:-1,d=norm(add(add(f.T,f.B,sd*(.5+.7*R())),UP,(R()-.7)*.8)),l=(.12+.2*R())*(pine?1.8:1)*min(1.4,.6+.4*b.L),L=light(f.p),w=norm(add(UP,f.B,R()-.5)),k0=mid.pos.length/3,S=secco(b,b.q[0]);if(s0>.95*S.fin)continue;f.p=add(f.p,UP,-S.cala*(s0/b.L)**2)
          for(const [q,o] of [[add(f.p,w,.009),.4],[add(f.p,w,-.009),.4],[add(f.p,d,l),.7]])mid.v(q,L.b,0,s0*1.2,[code,clamp(.4+.8*L.a)*.92,b.sh,o],sub(q,b.q[0]),null,[s0,0,b.id+.35,0])
          mid.idx.push(k0,k0+1,k0+2)
        }
        for(let i=0,n=pine?3:b.L>1?5:3;i<n;i++){
          const s0=b.L*(.14+.82*(i+R()*.8)/n),f=quadro(b,s0),sd=i&1?1:-1,l=.5*Ls*(pine?1.2:1),d=norm(add(add(f.T,f.B,sd*(.5+.6*R())),UP,(R()-.62)*.7)),o={h:f.p,d,n:f.N,l,w:pine?.09:Ws*.48,col:s.col+(kk===2?0:1),u0:.01,u1:.49,vc:.875,dv:.121,tipo:1,id:b.id,sh:b.sh,s:s0,num:i,f:sd,sag:.12}
          const S=secco(b,b.q[0]),via=s0<.97*S.fin;f.p=o.h=add(f.p,UP,-S.cala*(s0/b.L)**2);if(via)spray(hero,folto,o,[0,1])
          if(!pine&&R()<.6){const q=R();if(via)spray(hero,folto,{...o,h:add(f.p,d,l*.5*q),d:[0,-1,0],l:Ls*.24,w:Ls*.12,u0:.755,u1:.995,sag:0,num:i+4},[0,1])}
        }
      }
    }
    for(const [i,e] of shoots.entries()){
      const c=pine?{col:s.col+(e.q>3?1:0),u0:(e.q&1)/2+.004,u1:(e.q&1)/2+.496,vc:((e.q>>1&1)+.5)/2,dv:.246,w:.49*e.l}:{col:s.col+(e.q>2?1:0),u0:1-e.l/Ls-.004,u1:.996,vc:(e.q%3+.5)/4,dv:.121,w:Ws*.485}
      spray(hero,folto,{...e,...c,id:e.b.id,sh:e.b.sh,s:e.s,side:e.side,num:i%11,sag:pine?0:hem?.15:.09},hem&&e.l>.5||e.l>.56?[0,.5,1]:[0,1])
    }
    // Short twigs on the stem itself, between the boughs: the bole of a living spruce, fir or
    // hemlock shows in pieces only.
    if(!pine)for(let y=hem?2.6:.9,i=0,n=0;y<H-1;y+=(hem?.27:.2)*(.6+.8*R()),n++){
      while(i<boughs.length-1&&boughs[i+1].y<y)i++
      const b=boughs[i],az=R()*6.283,to=az+(R()-.5)*1.8,r=fusto(slot,y)*.55,q=floor(R()*(hem?6:3)),l=Ls*(hem?.42:.55)*(.7+.6*R())
      if(b.moncone)continue
      const e={h:[cos(az)*r,y,sin(az)*r],d:norm([cos(to),.1+.5*R(),sin(to)]),n:UP,l,w:Ws*.485,col:s.col+(q>2?1:0),u0:1-l/Ls-.004,u1:.996,vc:(q%3+.5)/4,dv:.121,id:b.id,sh:b.sh*.9,s:0,num:n%11,sag:.12}
      spray(hero,folto,e,[0,1]);if(n&1)spray(mid,raro,{...e,l:l*1.25,w:Ws*.6},[0,1])
    }
    // beard lichen in the shaded inside of the living crown, cones in the top of a spruce
    if(kk===2)for(const b of boughs){
      if(b.top<.55&&b.L>.8&&R()<.5){const f=quadro(b,b.L*(.15+.35*R()));spray(hero,folto,{h:f.p,d:[0,-1,0],n:f.T,l:.15,w:.075,col:s.col,u0:.755,u1:.995,vc:.875,dv:.121,id:b.id,sh:b.sh,s:0},[0,1])}
      if(b.top>.72&&b.top<.965)for(let i=0;i<3;i++){const f=quadro(b,b.L*(.45+.5*R()));spray(hero,folto,{h:add(f.p,f.B,(R()-.5)*.24*b.L),d:norm([(R()-.5)*.3,-1,(R()-.5)*.3]),n:f.T,l:.13,w:.065,col:s.col,u0:.505,u1:.745,vc:.875,dv:.121,tipo:2,id:b.id,sh:b.sh,s:0,num:i},[0,1])}
    }
    // the leader and the young shoots round it, the same near and far
    const id=pine?300:0;let nt=0
    const top=(y,az,up,l)=>{const d=norm([cos(az),up,sin(az)]),q=floor(R()*(pine?6:hem?6:3)),e={h:[0,y,0],d,n:norm(cross(d,[sin(az),.01,-cos(az)])),l,sh:.9+.2*R(),id,s:0,chi:numero(nt++)}
      const c=pine?{col:s.col+(q>3?1:0),u0:(q&1)/2+.004,u1:(q&1)/2+.496,vc:((q>>1&1)+.5)/2,dv:.246,w:.49*l}:{col:s.col+(q>2?1:0),u0:1-l/Ls-.004,u1:.996,vc:(q%3+.5)/4,dv:.121,w:Ws*.485*min(1,.45+l)}
      spray(hero,folto,{...e,...c},[0,1]);spray(mid,raro,{...e,...c},[0,1])}
    const rings=pine?[[.05,1.6,.33,3],[.2,.6,.36,5],[.42,.4,.38,6],[.7,.3,.4,6]]:hem?[[.62,14,.66,1],[.5,1.2,.3,3],[.75,.9,.42,4],[1.05,.7,.5,4]]:[[.44,14,.5,1],[.42,1.5,.24,4],[.2,1.7,.14,3],[.7,1.1,.32,4],[.95,.8,.38,4]]
    for(const [down,up,l,n] of rings)for(let i=0,t0=R()*6;i<n;i++)top(H-down,t0+i/n*6.283+(R()-.5)*.4,up*(.85+.3*R()),l*(.85+.3*R()))
  }
  const avg=p=>{const L=lights.map(l=>l(p));return {a:L.reduce((s,l)=>s+l.a,0)/L.length}}
  const palo=hero.idx.length
  tube(hero,{pts,rad,flex:pts.map(()=>0),order:0,verso:rich},14,code,k,avg,1);for(const l of [grossi,fili])l.push(...hero.idx.slice(palo))
  tube(mid,{pts,rad,flex:pts.map(()=>0),order:0,piede:rich},7,code,k,avg,1,2)
  // Shoots in a random order after the wood: a preset that draws fewer takes the first.
  const deal=(l,out)=>{for(let i=l.length-1;i>0;i--){const j=floor(R()*(i+1));[l[i],l[j]]=[l[j],l[i]]}out.legno=out.idx.length;for(const g of l)for(const i of g)out.idx.push(i)}
  deal(folto,hero);deal(raro,mid);if(fini.length)mid.fronde=[...mid.idx,...fini] // (a list of its own: shadows, mirrors and dense woods do without)
  // (rich: by their number, in elenchi lists of [indices, share of the shoots, from how many metres for a small tree, for a grown one]: one half stays beyond META,
  // small trees have fewer from the start, cambio.js quanti, and on its way out a tree loses the highest numbers first, resta. Firs have no side twigs)
  if(rich){
    hero.idx.length=hero.legno;folto.sort((a,b)=>a.chi-b.chi);const upto=q=>folto.flatMap(g=>g.chi<=q?g:[])
    hero.elenchi=(slot===3?[[hero.idx,.5,0,0],[grossi,.5,RAMETTI,RAMETTI],[grossi,.36,RAMETTI,RAMETTI],[grossi,.22,RAMETTI,RAMETTI],[fili,.25,RAMETTI,1e3],[fili,.12,RAMETTI,1e3]]:
      [[grossi,.5,0,0],[grossi,.36,0,0],[fili,.3,RAMETTI,24*FINE],[fili,.17,RAMETTI,24*FINE],[fili,.09,RAMETTI,24*FINE]]).map(([wood,q,...from])=>[[...wood,...upto(q)],q,...from])
    for(const g of folto)for(const i of g)hero.idx.push(i)
  }
  return {hero,mid,k,boughs:boughsAll}
}
// A preset with fewer plants draws the first of the shuffled shoots, each of them wider. The
// wood stays, and so does the picture from 20 m on (the middle mesh).
export function dirada(sets,plants,u){
  const f=plants<.999&&!rich?max(.22,plants):1 // (rich: the few trees beside the road have all of their leaves and needles)
  // (broadleaved trees lose twigs on the two lowest presets only)
  for(const id of [0,1,2,3,4]){const g=sets[id].geometry,w=g.userData.legno,t=id>2?f:rich||plants>.5?1:plants>.3?.75:.5;if(w)g.setDrawRange(0,t<1?w+floor((g.index.count-w)*t/3)*3:Infinity)}
  if(u.rado)u.rado.value=min(1.4,f**-.6-1)
}
