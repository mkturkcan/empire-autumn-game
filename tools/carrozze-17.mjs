// Two vehicles that came from an old kit, built anew with tools/lamiera.mjs (sheet, knife, probes) and the parts of tools/carrozze-2.mjs and carrozze-6.mjs.
//   summit   Thorne Summit GTS   performance SUV with a falling roof, supercharged V8
//   granite  Thorne Granite TR   performance crew cab pickup, V8 with two turbochargers
// Makes, names and badges are invented. Car frame: x right, y up, -z ahead, metres.
// What the class measures (published figures of large performance SUVs, 2024 to 2026: length, width, height, wheelbase, track front/rear, clearance, tyres):
//   4.93 to 5.02   1.98 to 2.02   1.68 to 1.75   2.90 to 3.00   1.68 to 1.71 / 1.67 to 1.71   .19 to .22   285/40R22 to 315/35R22
import {Mesh,rbox,tube,sweep as sweep0} from './coach.mjs'
import {Foglio,scocca,tasca,fuga,poligono,linea,rmax,sonde,add,sub,cross,norm,dot,smoothstep,mix} from './lamiera.mjs'
import {liscia,breve,calotta,telo,tondino,listello,tratto,alza,targa,disco,labbro,sensori,taglia,tergi,forme,tornio,gomma,razze,scritta as scritta0,calice,tondi,calata,doppio} from './carrozze-2.mjs'
import {dolce,viso,soffice,lamiereQ,isolinea,pari,filetto,adesivo,smin,vano,archiQ,vaniQ,vetroQ,sfuma,fugaQ,pezzo,stacca,scatola,sottocoppa,finitoQ,conca,manigliaQ,lenteQ,modulo,largoA,lama,nome,pinna,specchioQ,scaricoQ,spoiler,sotto,bollini,cassoneQ,pedaneQ,flapQ,telaioQ} from './carrozze-6.mjs'
const {abs,sqrt,max,min,PI,cos,sin,tan,hypot,pow,exp,atan2,round,floor,ceil}=Math
// Strips and letters with their normals turned outwards. (The left half of everything that due() of carrozze-2 lays on both sides had them inwards: the light
// did not show it, both sides are drawn, but its contact shadow was measured from inside, and half of the grille came out one third darker.)
const gira=(mesh,a,i0)=>{for(let i=3*a;i<mesh.nor.length;i++)mesh.nor[i]*=-1;for(let t=i0;t<mesh.idx.length;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}
const sweep=(mesh,path,prof,m,o)=>{const a=mesh.count,i0=mesh.idx.length,nv=prof.length;sweep0(mesh,path,prof,m,o);let s=0
  for(let r=a;r+nv<=mesh.count;r+=nv)for(let q=0;q<3;q++){let c=0;for(let j=0;j<nv;j++)c+=mesh.pos[3*(r+j)+q]/nv;for(let j=0;j<nv;j++)s+=mesh.nor[3*(r+j)+q]*(mesh.pos[3*(r+j)+q]-c)}
  if(s<0)gira(mesh,a,i0);return a}
// The same points on both sides of the car: probe(x,y) is asked at +-x.
const due=(mesh,probe,pts,prof,m,o=0,altro={})=>{for(const s of altro.uno?[1]:[1,-1]){const path=pts.map(([x,y])=>alza(probe(s*x,y),o)).filter(Boolean);if(path.length>1)sweep(mesh,path,prof,m,altro)}}
// (each stroke of a letter is a bit of its own: turned by its own middle)
const scritta=(mesh,...a)=>{const n0=mesh.count,i0=mesh.idx.length;scritta0(mesh,...a);let v0=n0,t0=i0;while(v0<mesh.count){let v1=v0+1,t1=t0;for(;t1<mesh.idx.length;t1+=3){const lo=min(mesh.idx[t1],mesh.idx[t1+1],mesh.idx[t1+2]);if(lo>=v1)break;v1=max(v1,mesh.idx[t1]+1,mesh.idx[t1+1]+1,mesh.idx[t1+2]+1)}
  let s=0;for(let q=0;q<3;q++){let c=0;for(let i=v0;i<v1;i++)c+=mesh.pos[3*i+q]/(v1-v0);for(let i=v0;i<v1;i++)s+=mesh.nor[3*i+q]*(mesh.pos[3*i+q]-c)}
  if(s<0){for(let i=3*v0;i<3*v1;i++)mesh.nor[i]*=-1;for(let t=t0;t<t1;t+=3){const k=mesh.idx[t+1];mesh.idx[t+1]=mesh.idx[t+2];mesh.idx[t+2]=k}}v0=v1;t0=t1}}

// ================================================================ Thorne Summit GTS
// Finishing as for the other modern cars, but the thinning may move a point by a third of a millimetre (two big bodies with much small detail).
function finito(mesh,wm,S,lite,P){
  // (along the two lines of the flank the points stay close together: with triangles of seven centimetres across a fold of a few millimetres whatever is mirrored there was torn)
  const lungo=(x,y,z,m)=>{if(m!==0&&m!==26)return .18;const l=S.cella??.058;return abs(x)<.55?l:abs(y-S.riga(z))<.026?.036:abs(y-S.sasso(z))<.022?.052:l}
  const v=globalThis.primaSfoltire;globalThis.primaSfoltire=(m,k)=>{v?.(m,k);if(!lite)Object.assign(k,{pos:.00035,nor:.60,occ:40,opaco:11,cupi:3,lungo})}
  let parti;try{parti=finitoQ(mesh,wm,S,lite,P)}finally{globalThis.primaSfoltire=v}
  // The black plastic low on the car: cared for, so half as much dust as the others wear, in clouds and in the spray of each wheel, scuffed along its lower edge.
  const caso=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-floor(s)},rum=(a,b)=>{const i=floor(a),j=floor(b),u=smoothstep(0,1,a-i),v=smoothstep(0,1,b-j);return mix(mix(caso(i,j),caso(i+1,j),u),mix(caso(i,j+1),caso(i+1,j+1),u),v)}
  for(let i=0;i<mesh.mat.length;i++){if((mesh.mat[i]&255)!==26)continue
    const x=mesh.pos[3*i],y=mesh.pos[3*i+1],z=mesh.pos[3*i+2];if(y>S.ya+.75)continue
    const n=rum(z*3.1+(x>0?7:31),y*5.3+abs(x)*3.1)*.65+rum(z*9.7+x*8.3,y*13.1)*.35,F=(mesh.occ[i]>>8)&127,o=mesh.occ[i]&255;let ruota=0;for(const za of S.axles)ruota=max(ruota,soffice(.62,.40,z-za)*soffice(.30,.36,z-za))
    mesh.occ[i]=o+256*round(min(100,F*(.10+.55*smoothstep(.30,.80,n))+30*ruota*smoothstep(.25,.75,n)));mesh.mat[i]=26+256*round(70*smoothstep(S.sotto(z)+.060,S.sotto(z)+.008,y)*(.4+.6*n))}
  return parti
}
// A projector as it looks with the lamps off: black frame with a step, bright ring, mirror bowl, a ball of glass that comes forward out of it.
function faroG(mesh,c,r,{lite,n=4.2,sx=1,sy=1,dir=-1}={}){
  const seg=lite?16:44,o={dir,seg,n,sx,sy}
  calice(mesh,c,[[r*1.46,-.050],[r*1.45,-.006],[r*1.41,-.002],[r*1.33,-.002],[r*1.31,-.004]],57,o)
  calice(mesh,c,[[r*1.31,-.004],[r*1.295,.0012],[r*1.25,.0022],[r*1.215,.0010],[r*1.205,-.003]],5,o)
  calice(mesh,c,[[r*1.205,-.003],[r*1.12,-.0085],[r*1.00,-.0145],[r*.86,-.0190],[r*.80,-.0200]],55,o)
  const g=[],k=lite?4:9;for(let i=0;i<=k;i++){const a=PI/2*i/k;g.push([r*.80*cos(a),-.0200+r*.88*sin(a)])}calice(mesh,c,g,56,{...o,n:lite?n:2.6})
}
// A marker lamp: black frame, six pillows of amber glass side by side.
function occhietto(mesh,[x,y,z],{lite}={}){
  if(lite){rbox(mesh,[x,y,z+.0050],[.0310,.0088,.0110],13,{e:.45,seg:[8,4]});return}
  rbox(mesh,[x,y,z+.0068],[.0352,.0120,.0098],2,{e:.30,seg:[20,8]})
  for(let k=0;k<6;k++)calice(mesh,[x+(k-2.5)*.0102,y,z-.0030],[[.0049,-.0030],[.0047,.0006],[.0038,.0020],[.0020,.0028],[0,.0030]],13,{seg:20,n:5,sy:1.72})
}
function summitSpec(){
  const naso=-2.455,coda=2.470,R=.382,axles=[-1.5,1.52],Ra=.417,ya=.391,quadro=2.18
  const W=dolce([[naso,.885],[-2.2,.942],[-1.9,.970],[-1.5,.980],[-1.05,.962],[-.5,.947],[0,.942],[.55,.947],[1.05,.966],[1.52,.986],[1.95,.976],[2.25,.942],[coda,.892]],.12)
  const S={naso,coda,axles,R,Ra,ya,quadro,track:.842,punta:{len:.58,n:2.75},fondo:{len:.54,n:2.7},passo:.026,fitto:.016,cella:.070}
  S.sotto=liscia([[naso,.226],[-2.3,.206],[-2.05,.196],[1.80,.196],[2.10,.236],[coda,.318]])
  S.cinta=dolce([[naso,.900],[-2.32,.948],[-2.1,.998],[-1.8,1.044],[-1.5,1.070],[-1.1,1.084],[-.6,1.091],[0,1.100],[.6,1.113],[1.1,1.128],[1.6,1.139],[2.0,1.130],[2.25,1.112],[coda,1.096]],.10)
  S.alto=dolce([[naso,.918],[-2.32,.980],[-2.1,1.036],[-1.8,1.088],[-1.5,1.119],[-1.1,1.142],[-.6,1.138],[0,1.126],[.6,1.132],[1.2,1.146],[1.7,1.153],[2.05,1.141],[2.25,1.122],[coda,1.100]],.10)
  S.cresta=2.3;S.spalla={w:z=>mix(mix(.074,.060,smoothstep(-1.25,-.6,z)),.070,smoothstep(1.2,2.0,z)),h:z=>mix(mix(.070,.064,smoothstep(-1.25,-.6,z)),.056,smoothstep(1.5,2.3,z))}
  // Shoulder line from the lamp through the handles over the rear wing to the tail light; a second one low on the doors that climbs to the rear wheel.
  S.riga=dolce([[naso,.850],[-2.1,.893],[-1.5,.930],[-.9,.945],[0,.959],[.8,.980],[1.52,1.002],[2.1,1.008],[coda,.998]],.12);S.sasso=z=>.446+.118*soffice(-1.15,1.25,z)
  const gonfio=(z,y)=>{let b=0;for(const [k,za] of axles.entries()){const d=hypot((z-za)*(k?.60:.66),(y-ya-(k?.33:.27))*(k?.92:.98));b+=(k?.027:.019)*(1-soffice(.06,.56,d))}return b}
  S.X=(z,y)=>{
    const yb=S.sotto(z),y1=S.riga(z),y2=S.sasso(z),porta=soffice(-1.16,-.46,z)*soffice(1.26,.50,z),viva=soffice(-2.30,-1.84,z)*soffice(2.47,2.22,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.12,.20,viva)*u+mix(.9,.60,viva)*u*u}
    else{const t=min(1,max(0,(y-y2)/(y1-y2))),g=y1-y
      x-=viva*.0118*(1-exp(-g/.020))                                 // the step in under the shoulder line; it does not come back out, else the doors mirror in rings
      x+=.0052*4*t*(1-t)                                             // one even crown from line to line, the same on doors and wings: whatever is mirrored runs along the car
      if(y<y2){const d=y2-y,q=min(1,d/(y2-yb));x-=porta*.024*(1-exp(-d/.034))*(1-.40*smoothstep(.08,.22,d))+.042*pow(q,2.4)}}
    return x+gonfio(z,y)}
  S.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:26,spalla:9,tetto:46}
  S.F={zona:.64,arco:.0,f:viso([[.16,.17],[.20,.105],[.24,.060],[.30,.024],[.38,.006],[.47,0],[.58,.002],[.68,.011],[.78,.027],[.86,.047],[.92,.071],[.96,.098],[.99,.133],[1.02,.186],[1.05,.265],[1.09,.42]])}
  S.B={zona:.50,arco:.0,f:viso([[.24,.17],[.30,.105],[.38,.040],[.46,.010],[.55,0],[.63,.004],[.685,.018],[.735,.046],[.80,.058],[.88,.062],[.96,.064],[1.015,.066],[1.042,.058],[1.064,.038],[1.080,.031],[1.093,.040],[1.105,.086],[1.117,.17],[1.136,.32]])}
  // Bonnet: a dome over the blower between two ridges that run from the lamps to the posts.
  S.gobba=(x,z)=>{const c=mix(.575,.420,smoothstep(-1.05,-2.2,z)),t=(x-c)/.060,d=mix(.300,.225,smoothstep(-1.05,-2.1,z)),e=soffice(-2.36,-1.80,z)*soffice(-.62,-1.08,z)
    return ((.0150*(1-soffice(-.55,1.15,t))-.0040*exp(-((t+1.3)**2)*1.1))+.0140*(1-soffice(-.5,1.1,(x-d)/.050)))*e}
  S.tetto={n:[18,10,58,18],yE:dolce([[-.42,1.590],[-.15,1.642],[.12,1.664],[.45,1.666],[.85,1.648],[1.25,1.606],[1.65,1.542],[1.95,1.482]]),
    colmo:dolce([[-.42,1.634],[-.15,1.696],[.12,1.726],[.45,1.730],[.85,1.710],[1.25,1.664],[1.65,1.594],[1.95,1.530]]),
    base:{zf:-1.075,bf:.265,r:.09,w:dolce([[-1.05,.770],[-.5,.818],[.2,.836],[.8,.824],[1.3,.790],[1.8,.728],[2.3,.650]]),zr:2.232,br:.090,rr:.14},
    tetto:{zf:-.315,bf:.125,r:.07,w:dolce([[-.40,.588],[0,.616],[.5,.618],[1.0,.600],[1.4,.574],[1.8,.540]]),zr:1.735,br:.062,rr:.095},
    curva:[[.024,.032],[.022,.028],[.012,.020]],orlo:[.12,.040,.05],radice:(z,t)=>.004+.060*smoothstep(1.35,1.90,z)*(1-smoothstep(2.10,2.18,z)),righe:{vetro:18,orlo:8,tetto:12}}
  return S
}
// Twenty-two inches: five V of milled blades that touch at the rim, black pockets between.
function ruotaSummit(S,lite){
  const w=new Mesh(),rim=.2935,hw=.1475,n=5,nq=PI/n,xf=hw*.80,r0=.082,r1=rim-.0215
  const X=(r,q)=>{const k=smoothstep(.05,rim-.010,r);return mix(xf-.046,xf+.004,pow(k,.95))-.008*smoothstep(.060,.038,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:78,profondo:.0066,taglio:.10,spalla:.90,inclina:.30})
  if(!lite){const s=S.R-rim,sp=r=>{const k=(r-rim)/s;return hw*(k<.6?mix(.965,1,min(1,max(0,(k-.36)/.24))):mix(1,.965,(k-.6)/.26))+.0002},r0=rim+s*.60
    for(const [g,t] of [[0,'CONDOR SPORT'],[PI,'295/35R22']])scritta(w,t,.0140,(x,y)=>{const r=r0+y,q=g+x/r0;return {p:[sp(r),r*cos(q),-r*sin(q)],n:[1,0,0]}},6,{t:.0011,peso:.11,passo:.34})}
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=9
  const tra=(a,b,qa,qb,rr=.006)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,rr,3))}
  const ap=r=>mix(.215,nq-.052,pow(smoothstep(.045,rim+.03,r),.92)),ms=r=>mix(.0148,.0118,(r-.07)/.20)/r
  let rl=r1;while(rl>.12&&2*(nq-ap(rl)-ms(rl))*rl<.017)rl-=.002
  const largo=tra(r0,rl,r=>-2*nq+ap(r)+ms(r),r=>-ap(r)-ms(r),.0055),stretto=tra(.118,r1,r=>-ap(r)+ms(r),r=>ap(r)-ms(r),.0065)
  const gira=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),largo2=gira(largo,-2*nq),grande=p=>min(largo(p[1],p[2]),largo2(p[1],p[2])),piccolo=p=>stretto(p[1],p[2])
  const L=lite?2:4,foro=(r,m,pr)=>({livelli:[{d:r*2.2,h:0,s:0},{d:r*1.9,h:-.0011,s:.4},...tasca({r,prof:.020,n:lite?1:3}).livelli.slice(0,L).map(l=>({...l,h:l.h-.0011})),{d:-.0030,h:-pr}],bande:[{},{m},{m},...Array(L-1).fill({m}),{m:54,buio:.75},{m:-1}]})
  razze(w,{n,r0:.034,r1:rim-.0120,X,m:53,lite,nr:17,nq:24,tagli:[{sd:grande,...foro(.0026,54,.036)},{sd:piccolo,...foro(.0030,54,.040)}]})
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.002,rim-.0135],[-hw*.40,rim-.031],[-hw*.84,rim-.014],[-hw*.90,rim-.004]],54,seg,{verso:dentro,buio:.6})
  tornio(w,[[xf-.0026,rim-.0165],[hw*.80,rim-.0130],[hw*.845,rim-.0108],[hw*.90,rim-.0062],[hw*.930,rim-.0005],[hw*.935,rim+.005],[hw*.918,rim+.0086],[hw*.875,rim+.0088]],k=>k<2?54:53,lite?56:110,{verso:fuori})
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  // discs of 410 mm, drilled, on a dark bell
  const rd=.205,xd=-.006
  tornio(w,[[xd-.036,rd],[xd-.0215,rd],[xd-.0215,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.0115,rd-.012],[xd-.0115,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.128],[xd-.001,.1265],[xd+.028,.112],[xd+.033,.104],[xd+.033,0]],k=>k<5?17:15,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  if(!lite)for(let k=0;k<96;k++){const q=2*PI*(k%16)/16+.075*(k%6)+floor(k/16)*.0655,r=.137+.0115*(k%6),y=r*cos(q),z=r*sin(q);telo(w,8,1,(u,v)=>{const a=2*PI*u;return [xd+.0016,y+.0033*(1-v)*cos(a),z+.0033*(1-v)*sin(a)]},19,{chiusa:true,verso:[1,0,0],buio:.5})}
  for(let k=0;k<5;k++){const q=2*PI*(k+.5)/5,y=.0605*cos(q),z=.0605*sin(q),x0=X(.0605,0);coppa(w,x0,y,z,[[.0155,.0003],[.0145,-.0008],[.0136,-.013],[0,-.013]],54,lite?10:18)
    telo(w,lite?6:12,3,(u,v)=>{const a=2*PI*u,i=round(v*3),rr=[.0104,.0102,.0064,0][i]*(i<2&&!lite?1-.06*(1-abs(cos(3*a))):1);return [x0-.013+[0,.0120,.0150,.0154][i],y+rr*cos(a),z+rr*sin(a)]},15,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
  const xc=X(.036,0);tornio(w,[[xc-.010,.0350],[xc+.0004,.0343],[xc+.0016,.0322],[xc+.0020,.0240],[xc+.0022,0]],k=>k<2?53:2,lite?24:44)
  if(!lite)for(const s of [-1,1])sweep(w,[[.0140,.0130],[.0010,.0045],[-.0120,.0012]].map(([y,z])=>({p:[xc+.0022,y,s*z],n:[1,0,0]})),[[-.0006,-.0024],[.0013,-.0014],[.0013,.0014],[-.0006,.0024]],5)
  if(!lite){const q=.33,r=rim-.0185;tube(w,[xf-.008,r*cos(q),r*sin(q)],[xf+.014,(r-.012)*cos(q),(r-.012)*sin(q)],.0038,3,{seg:12});tube(w,[xf+.014,(r-.012)*cos(q),(r-.012)*sin(q)],[xf+.023,(r-.0165)*cos(q),(r-.0165)*sin(q)],.0046,5,{seg:12})}
  return w
}
// A cup in the face of a wheel, open to the outside: rows [radius, depth].
const coppa=(w,x,y,z,rows,m,seg)=>telo(w,seg,rows.length-1,(u,v)=>{const q=2*PI*u,[r,d]=rows[round(v*(rows.length-1))];return [x+d,y+r*cos(q),z+r*sin(q)]},m,{chiusa:true,verso:[1,0,0],buio:.6})
// A strip along a line on both sides whose section shrinks towards its ends: k(t), t from end to end.
function sfila(mesh,probe,pts,prof,m,o,k,verso){
  for(const s of [1,-1]){const h=pts.map(([x,y])=>alza(probe(s*x,y),o)).filter(Boolean),n=h.length-1;if(n<2)continue
    const G=h.map((q,i)=>{const t=norm(sub(h[min(n,i+1)].p,h[max(0,i-1)].p)),l=norm(cross(q.n,t)),e=k(i/n);return prof.map(([a,b])=>q.p.map((v,c)=>v+q.n[c]*(a>0?a*e:a)+l[c]*b*e*s))})
    telo(mesh,n,prof.length-1,(u,v)=>G[round(u*n)][round(v*(prof.length-1))],m,{verso})}
}
// The same strip on both flanks: points [z,y].
const lungo=(mesh,P,pts,prof,m,o=0)=>{for(const s of [1,-1]){const path=pts.map(([z,y])=>alza(P.lato(z,y,s),o)).filter(Boolean);if(path.length>1)sweep(mesh,path,prof,m,{flip:s<0})}}
// Badge of Thorne on the nose: a V in a shield, bright rim, black ground.
function stemmaV(mesh,su,x,y,k,lite){
  const o=tondi([[-.030,.020],[.030,.020],[.0260,-.006],[0,-.027],[-.0260,-.006]],.0045,lite?2:4),n=o.length,rg=[[1.06,-.003],[1.05,.0018],[1.0,.0034],[.91,.0036],[.87,.0022],[.45,.0025],[0,.0026]],N=rg.length-1
  telo(mesh,n,N,(u,v)=>{const q=o[round(u*n)%n],[r,h]=rg[round(v*N)];return alza(su(x+q[0]*r*k,y+q[1]*r*k),h).p},(u,v)=>v*N<4?5:2,{chiusa:true,verso:[0,.1,-1]})
  if(!lite)nome(mesh,'V',.0285*k,(u,v)=>alza(su(u,v),.0022),x,y-.0005,5,{peso:.17,t:.0030,faccia:50})
}
// Rails on the roof: a flat blade on two long feet that comes down to the sheet at both ends.
function binari(mesh,Q,x,z0,z1,{h=.024,m=50,lite}={}){
  const n=lite?16:44
  for(const s of [-1,1]){
    const path=[];for(let k=0;k<=n;k++){const t=k/n,z=mix(z0,z1,t),e=min(t,1-t)*(z1-z0),q=Q.sopra(x(z),z);if(!q)continue;path.push({p:[s*q.p[0],q.p[1]+h*smoothstep(0,.22,e)-.004*(1-smoothstep(0,.06,e)),z],n:[0,1,0]})}
    sweep(mesh,path,lite?[[-.010,-.012],[.004,-.012],[.0095,0],[.004,.012],[-.010,.012],[-.010,-.012]]:Array.from({length:17},(_,k)=>{const q=2*PI*k/16,c=cos(q),w=sin(q),e=pow(pow(abs(c),3.2)+pow(abs(w),3.2),-1/3.2);return [.0095*c*e,.0138*w*e]}),m,{flip:s<0})
    for(const t of [.075,.5,.925]){const z=mix(z0,z1,t),q=Q.sopra(x(z),z);if(q)rbox(mesh,[s*q.p[0],q.p[1]+h*.32,z],[.0110,h*.55,t===.5?.055:.100],51,{e:.35,seg:lite?[8,4]:[16,8]})}
  }
}
export function summit({lite=false}={}){
  const S=summitSpec(),{t,tub,c,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3,FR=lite?0:.034
  const davanti=p=>p[2]<-1.6,dietro=p=>p[2]>1.85,F=fugaQ(lite,{w:.0036}),T=o=>tasca({n:n3,...o}),[za,zp]=S.axles
  // ---- wings: a painted flare round each wheel, six millimetres proud, its edge crisp; sill in grained cladding
  const anello=(p,za)=>vano(S,p[2],p[1],za,.058),fl=p=>min(anello(p,za),anello(p,zp))
  lin(tub,{sd:fl,zona:p=>p[0]>.5&&p[1]>.35&&p[1]<1.0,forza:p=>smoothstep(.385,.435,p[1]),livelli:lite?[{d:.012,h:0,s:0},{d:0,h:.0025},{d:-.012,h:.006,s:0}]:[{d:.0110,h:0,s:0},{d:.0030,h:.0002,s:-.06},{d:.0008,h:.0008,s:-.9},{d:-.0016,h:.0040,s:-.9},{d:-.0042,h:.0056,s:-.25},{d:-.0140,h:.0070,s:0}],bande:[{},{},{},{},{},{}].slice(0,lite?3:6)})
  // cladding in black plastic with a fine grain: sills and the lower edges of both bumpers in one line, it takes a hand's breadth off the height of the flank
  const bordo=p=>{const z=p[2],x=abs(p[0]);return z<0?mix(.388,mix(.306,.350,smoothstep(.53,.67,x)),smoothstep(-1.88,-2.10,z)):mix(.392,.450,smoothstep(1.86,2.10,z))+.024*smoothstep(.41,.36,x)*smoothstep(2.15,2.25,z)},soglia=p=>p[1]-bordo(p)
  lin(tub,{sd:soglia,zona:p=>p[1]>S.sotto(p[2])+.003&&p[1]<.56,forza:p=>smoothstep(0,.045,p[1]-S.sotto(p[2])),livelli:lite?[{d:.0015,h:0,s:0},{d:0,h:-.003},{d:-.0015,h:.002},{d:-.040,h:.010,s:0}]:[{d:.0105,h:0,s:0},{d:.0026,h:0,s:0},{d:.0017,h:-.0009},{d:.0012,h:-.0055},{d:-.0012,h:-.0055},{d:-.0017,h:.0008},{d:-.0038,h:.0042,s:-.6},{d:-.014,h:.0080,s:-.20},{d:-.045,h:.0110,s:0}],
    bande:lite?[{},{m:3,buio:.5},{m:26},{m:26},{m:26}]:[{},{},{},{m:3,buio:.45},{m:3,buio:.3},{m:26,buio:.6},{m:26},{m:26},{m:26},{m:26}]})
  const P=sonde(tub) // (probes on the pressed sheet, before anything is cut out of it)
  archiQ(tub,S,fine,{r:.0060,dentro:.055,m:3})
  // ---- nose: a wide grille with chevron slats under a bright brow, slim deep lamps, tall ducts for the brakes, a low mouth with the radar
  const gr=tondi(doppio([[0,.622],[.462,.622],[.500,.644],[.556,.810],[.544,.848],[.500,.866],[0,.838]]),.016),griglia=poligono(gr),bocca=poligono(tondi(doppio([[0,.298],[.500,.298],[.548,.326],[.576,.436],[.552,.462],[0,.462]]),.016))
  const tascaF=tondi([[.676,.684],[.642,.540],[.634,.404],[.670,.334],[.816,.334],[.896,.376],[.934,.474],[.926,.634],[.890,.696],[.724,.702]],.022),pod=poligono(tascaF),occhi=tondi([[.602,.888],[.586,.846],[.608,.806],[.700,.808],[.880,.828],[1.04,.848],[1.04,.916],[.880,.924],[.730,.914]],.013),faro=poligono(occhi)
  lin(tub,{sd:p=>griglia(p[0],p[1]),zona:davanti,asse:A,livelli:lite?[{d:.014,h:0,s:0},{d:.013,h:.0025},{d:.002,h:.0030,s:0},{d:0,h:0},{d:-.0005,h:-.050}]:[{d:.0175,h:0,s:0},{d:.0150,h:-.0012},{d:.0146,h:-.0045},{d:.0138,h:-.0045},{d:.0134,h:.0010},{d:.0112,h:.0038,s:-.35},{d:.0042,h:.0046,s:0},{d:.0012,h:.0028,s:1.1},{d:0,h:-.0012},{d:-.0006,h:-.058}],
    bande:lite?[{},{m:51},{m:51},{m:51},{m:51,buio:.5},{m:68,buio:.6}]:[{},{},{m:3,buio:.4},{m:3,buio:.3},{m:51,buio:.6},{m:51},{m:51},{m:51},{m:51},{m:51,buio:.40},{m:68,buio:.6}]})
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:p=>p[2]<-1.9&&p[1]<.55,asse:A,...T({r:.009,prof:.080,muro:51,m:68,buio:.4,sfondo:.55})})
  lin(tub,{sd:p=>pod(p[0],p[1]),zona:p=>p[2]<-1.70&&p[1]>.28&&p[1]<.72,asse:A,...T({r:.009,prof:.085,muro:51,m:67,buio:.55,sfondo:.62})})
  lin(tub,{sd:p=>rmax(.012,faro(p[0],p[1]),p[2]+1.950-.30*(p[1]-.88)),zona:p=>p[2]<-1.80&&p[1]>.6,...lite?T({r:.0035,prof:.050,muro:57,m:57,sfondo:.7}):lenteQ({prof:.066})})
  // chin: the painted skin ends above a black lip that carries the splitter
  lin(tub,{sd:p=>p[1]-(.262+.030*smoothstep(.62,.95,p[0])),zona:p=>p[2]<-1.93&&p[1]<.40,livelli:[{d:.0014,h:0,s:0},{d:0,h:-.0035},{d:-.0012,h:-.0060},{d:-.020,h:-.0075,s:0}],bande:[{},{m:3,buio:.6},{m:51,buio:.8},{m:51},{m:51}]})
  // ---- tail: a black band from corner to corner with the light in it, plate in the gate, reflectors, diffuser, four pipes
  const fan=tondi([[.470,1.022],[.470,.922],[.640,.914],[.800,.898],[1.04,.886],[1.04,1.026],[.880,1.030]],.013),fanale=poligono(fan),barra=poligono(doppio([[0,.922],[.4715,.922],[.4715,1.022],[0,1.022]])),lampo=p=>rmax(.016,fanale(p[0],p[1]),2.150-.30*(p[1]-.95)-p[2])
  lin(tub,{sd:lampo,zona:p=>p[2]>2.02&&p[1]>.80,...lite?T({r:.0035,prof:.022,muro:57,m:57,sfondo:.8}):lenteQ({prof:.032})})
  lin(tub,{sd:p=>barra(p[0],p[1]),zona:p=>p[2]>2.05&&p[1]>.85&&p[0]<.4715,asse:B,...T({r:.0022,prof:.0060,muro:2,m:2,buio:.75,sfondo:.95})})
  const incavo=poligono(tondi(doppio([[0,.690],[.296,.690],[.334,.726],[.334,.860],[.302,.890],[0,.890]]),.022)),catad=poligono(tondi([[.846,.560],[.836,.536],[.874,.448],[.886,.470]],.004)),uscita=poligono(tondi([[.800,.612],[.836,.494],[.860,.476],[.960,.476],[.960,.612]],.014))
  lin(tub,{sd:p=>incavo(p[0],p[1]),zona:p=>p[2]>1.9&&p[0]<.4,asse:B,...T({r:.011,prof:.028,muro:0,m:0,sfondo:.85,buio:.8})})
  lin(tub,{sd:p=>rmax(.014,uscita(p[0],p[1]),2.085+.25*(p[1]-.42)-p[2]),zona:p=>p[2]>1.98&&p[1]<.7&&p[0]>.7,...T({r:.006,prof:.045,muro:51,m:19,buio:.6,sfondo:.5})})
  const diff=poligono(tondi(doppio([[0,.10],[.770,.10],[.764,.330],[.744,.402],[.700,.428],[.404,.428],[.364,.452],[0,.452]]),.020))
  lin(tub,{sd:p=>diff(p[0],p[1]),zona:p=>p[2]>1.95&&p[1]<.6,asse:B,livelli:[{d:.0012,h:0,s:0},{d:0,h:-.004},{d:-.0014,h:-.0085},{d:-.012,h:-.0095,s:0}],bande:[{},{m:3,buio:.6},{m:51,buio:.8},{m:51},{m:51}]})
  const pozzo=poligono(tondi([[.428,.312],[.700,.312],[.722,.366],[.700,.420],[.428,.420],[.408,.366]],.046));lin(tub,{sd:p=>pozzo(p[0],p[1]),zona:p=>p[2]>1.95&&p[1]<.6&&p[0]>.3,asse:B,...T({r:.009,prof:.090,muro:2,m:19,buio:.5})})
  // ---- doors, bonnet, gate, bumper seams
  const porte=poligono(tondi([[-.905,1.5],[-.893,.92],[-.884,.62],[-.868,.44],[-.835,.250],[.905,.246],[.940,.42],[.952,.60],[1.000,.755],[1.098,.882],[1.214,.976],[1.262,1.08],[1.385,1.5]],.05))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>.6&&p[1]>.23&&p[2]>-1.05&&p[2]<1.45,...F})
  lin(tub,{sd:p=>p[2]-.165,zona:p=>p[0]>.6&&p[1]>.240&&abs(p[2]-.165)<.1,forza:p=>smoothstep(.248,.256,p[1]),...F})
  const xs=liscia([[-2.45,.665],[-2.3,.708],[-2.1,.770],[-1.9,.812],[-1.6,.834],[-1.2,.834],[-.9,.822],[-.5,.812]]),cof=p=>rmax(.12,.948-.004*smoothstep(.2,.7,p[0])-p[1],p[0]-xs(p[2])),pz=x=>-1.122+.262*(x/.78)**2
  lin(tub,{sd:cof,zona:p=>p[2]<pz(p[0])&&p[1]>.80,...F})
  calata(lin,tub,pz,.790,-.815,{m:26})
  const port=poligono(tondi(doppio([[0,.662],[.598,.662],[.652,.704],[.684,.880],[.694,1.040],[.706,1.150],[.706,1.5],[0,1.5]]),.045))
  lin(tub,{sd:p=>port(p[0],p[1]),zona:p=>p[2]>2.03&&p[1]>.6,...F})
  const retta=(z1,y1,z2,y2)=>{const l=hypot(z2-z1,y2-y1);return p=>((p[1]-y1)*(z2-z1)-(p[2]-z1)*(y2-y1))/l}
  lin(tub,{sd:retta(-1.905,.640,-1.985,.850),zona:p=>p[0]>.6&&p[1]>.56&&p[1]<.850&&p[2]>-2.12&&p[2]<-1.80,...F})
  lin(tub,{sd:retta(1.900,.640,2.190,.892),zona:p=>p[0]>.6&&p[1]>.60&&p[1]<.896&&p[2]>1.80&&p[2]<2.26,...F})
  // ---- outlet behind the front wheel, handles
  const sfogo=poligono(tondi([[-1.036,.792],[-1.056,.660],[-1.020,.572],[-.948,.580],[-.940,.796]],.012))
  lin(tub,{sd:p=>sfogo(p[2],p[1]),zona:p=>p[0]>.6&&p[2]<-.88&&p[2]>-1.12&&p[1]>.5&&p[1]<.86,asse:[1,0,0],...T({r:.004,prof:.034,muro:51,m:19,buio:.6,sfondo:.5})})
  const zM=[.010,1.000],yM=z=>S.riga(z)+.0245
  if(!lite)for(const z of zM)lin(tub,{sd:conca(z-.002,yM(z)-.003,.100,.0285),zona:p=>p[0]>.6&&abs(p[2]-z)<.18,livelli:[{d:.0025,h:0,s:0},{d:-.0015,h:-.0016,s:.85},{d:-.0110,h:-.0110,s:.75},{d:-.0225,h:-.0165,s:.25}],bande:[{},{},{buio:.85},{buio:.7},{buio:.6}]})
  // two outlets for the heat in the bonnet
  const branchia=poligono(tondi([[.335,-1.700],[.372,-1.700],[.420,-1.452],[.330,-1.452]],.012))
  lin(tub,{sd:p=>branchia(p[0],p[2]),zona:p=>p[1]>.95&&p[2]<-1.38&&p[2]>-1.78&&p[0]>.25&&p[0]<.5,asse:[0,1,0],...T({r:.0045,prof:.026,muro:51,m:19,buio:.6,sfondo:.5})})
  // ---- glass
  const zB=y=>.165+.085*(y-1.1),zC=y=>1.232+.30*(y-1.12),pinnaC=poligono(tondi([[-1.8,.9],[1.35,.9],[1.470,1.172],[1.838,1.376],[1.862,1.428],[1.770,1.85],[-1.8,1.85]],.028))
  const nera=(p,a)=>rmax(.02,pinnaC(p[2],p[1]),.030-a[0],.026-a[2],.0025-a[3]),v1=(p,a)=>rmax(.022,.054-a[0],.052-a[2],p[2]-zB(p[1])+.040,.014-a[3]),v2=(p,a)=>rmax(.022,zB(p[1])+.040-p[2],.052-a[2],(p[2]-zC(p[1]))*.958,.014-a[3]),v3=(p,a)=>rmax(.018,(zC(p[1])+.054-p[2])*.958,pinnaC(p[2],p[1])+.024,.052-a[2],.014-a[3])
  const par=(p,a)=>rmax(.05,a[0]+.034,.036-a[2],.012-a[3]),lun=(p,a)=>rmax(.05,.046-a[1],.054-a[2],.030-a[3]),lato=(p,a)=>p[0]>.3&&a[1]<.02
  const intero=cap.copia()
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<.05,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:2},{m:2}]})
  lin(cap,{sd:v1,zona:(p,a)=>lato(p,a)&&p[2]<.4,...vetroQ({lite,telaio:2})});lin(cap,{sd:v2,zona:(p,a)=>lato(p,a)&&p[2]>-.1&&p[2]<1.7,...vetroQ({lite,telaio:2})});lin(cap,{sd:v3,zona:(p,a)=>lato(p,a)&&p[2]>.9,...vetroQ({lite,telaio:2,frit:lite?0:.016})});sfuma(cap,v3,.0065,.016)
  lin(cap,{sd:par,zona:(p,a)=>p[2]<.1,...vetroQ({lite,frit:lite?0:.036})});sfuma(cap,par,.0065,.036)
  lin(cap,{sd:lun,zona:(p,a)=>p[2]>1.5&&a[1]>-.1,...vetroQ({lite,frit:lite?0:.034})});sfuma(cap,lun,.0065,.034)
  lin(cap,{sd:(p,a)=>rmax(.03,.012-a[0],.010-a[2],(p[2]-zC(p[1])-.028)*.958),zona:(p,a)=>p[0]>.3&&p[2]<1.65&&a[1]<-.05,...F});lin(cap,{sd:p=>(p[2]-zB(p[1]))*.996,zona:(p,a)=>p[0]>.3&&abs(p[2]-zB(p[1]))<.1&&a[2]>.008,...F})
  lin(cap,{sd:(p,a)=>rmax(.03,mix(p[0]-.706,.028-a[1],soffice(.004,.090,a[3])),.014-a[2]),zona:(p,a)=>p[2]>1.5&&a[1]>-.15&&a[2]>-.1,...F})
  // roof: a dark pane between the ditches
  const xd=z=>S.tetto.tetto.w(z)-.052,cielo=p=>rmax(.035,p[0]-xd(p[2])+.030,-.100-p[2]-.10*p[0]*p[0],p[2]-1.060-.05*p[0]*p[0])
  lin(cap,{sd:cielo,zona:(p,a)=>p[1]>1.5&&p[2]>-.3&&p[2]<1.3&&a[2]<-.004,...lite?{livelli:[{d:0,h:0,s:0}],bande:[{},{m:2}]}:(()=>{const g=fuga({w:.0040,r:.0022,prof:.006,n:2});return {livelli:g.livelli,bande:g.bande.map((b,i)=>i===g.bande.length-1?{m:2}:b),vero:true}})()})
  lin(cap,{sd:p=>p[0]-xd(p[2]),zona:(p,a)=>p[1]>1.45&&p[2]>-.27&&p[2]<1.74&&a[2]<-.004&&abs(p[0]-xd(p[2]))<.07,forza:p=>smoothstep(-.25,-.17,p[2])*smoothstep(1.72,1.64,p[2]),livelli:[{d:.0085,h:0,s:0},{d:.0055,h:-.0014},{d:.0048,h:-.0065},{d:-.0048,h:-.0065},{d:-.0055,h:-.0014},{d:-.0085,h:0,s:0}],bande:[{},{},{m:3,buio:.6},{m:40,buio:.55},{m:3,buio:.6},{},{}]})
  filetto(mesh,intero,nera,-.0075,(p,a)=>p[0]>.3&&a[1]<.05&&a[0]>.044&&(p[2]<1.43?a[3]<.09:p[1]<1.370),[[-.002,-.0062],[.0030,-.0058],[.0046,-.0030],[.0046,.0030],[.0030,.0058],[-.002,.0062]],50,{passo:lite?.09:.035})
  {const cam=poligono(tondi(doppio([[0,-.500],[.058,-.500],[.112,-.262],[0,-.262]]),.018));lin(cap,{sd:(p,a)=>max(cam(p[0],p[2]),.0475-a[2]),zona:p=>p[1]>1.3&&p[2]<-.2&&p[0]<.2,...taglia(2)})
    if(!lite)for(const x of [-.036,.036]){const h=Q.sopra(x,-.452);if(h)disco(mesh,Q.sopra,x,-.452,[[.0105,-.0042],[.0098,-.0036],[.0060,-.0037],[0,-.0036]],56,{seg:18})}}
  // the fuel flap is on the left only, the cover of the tow eye on the right only
  tub.raddoppia();const carico=poligono(tondi([[1.640,1.040],[1.640,.902],[1.782,.902],[1.782,1.040]],.034)),gancio=poligono(tondi([[.392,.552],[.392,.500],[.444,.500],[.444,.552]],.010))
  lin(tub,{sd:p=>carico(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.5&&p[2]<1.9&&p[1]>.80,...F})
  if(!lite)for(const d of [davanti,dietro])lin(tub,{sd:p=>gancio(p[0],p[1]-(d===davanti?.022:.055)),zona:p=>p[0]>.3&&p[0]<.52&&d(p)&&p[1]<.75&&p[1]>.45,...fuga({w:.0022,r:.0016,prof:.006,n:1})})
  const da=mesh.idx.length;tub.in(mesh,{specchio:false});const lam=[da,mesh.idx.length];cap.in(mesh);const L=!lite,Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f()
  if(L){
    stacca(mesh,lam,'lampF',[57],c=>c[2]<-1.6&&c[1]>.70,{lati:1,guscio:1});stacca(mesh,lam,'lampR',[57],c=>c[2]>1.7&&c[1]>.80,{lati:1,guscio:1,dir:1})
    stacca(mesh,lam,'grille',[2,51,68],c=>c[2]<-1.6&&c[1]>.598&&c[1]<.892&&abs(c[0])<.585,{dietro:m=>m===68?68:3,fondo:.012})
    for(const s of [-1,1]){pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.760,.862),[.125,.040,.040]),1);pezzo(mesh,'lampR',()=>scatola(mesh,s,P.dietro(.715,.955),[.150,.050,.030]),1)}
    pezzo(mesh,'under',()=>sottocoppa(mesh,S,.62,-2.28,-1.42))
  }
  // ---- parts: chevron slats and badge
  vaniQ(mesh,S,lite);sotto(mesh,S,lite,{x:.56,y:.34})
  const SL=[.6640,.7035,.7430,.7825,.8220],vi=(y,x)=>y-.024*(1-smoothstep(0,.30,x)),stecca=(y,n)=>{const x1=largoA((a,b)=>griglia(a,y),y)-.0005;return Array.from({length:n+1},(_,k)=>{const x=x1*k/n;return [x,vi(y,x)]})}
  Z('grille',()=>{for(const y of SL)due(mesh,P.davanti,stecca(y,lite?9:40),lama(.036,.0076,lite),51,-.0090)
    if(!lite)for(const y of SL)due(mesh,P.davanti,stecca(y,40).map(([x,v])=>[x,v+.0002]),[[-.0010,-.0016],[.0006,-.0014],[.0011,0],[.0006,.0014],[-.0010,.0016]],50,-.0092)},0)
  // the bright brow over the grille
  due(mesh,P.davanti,Array.from({length:(lite?10:40)+1},(_,k)=>{const x=.508*k/(lite?10:40);return [x,.8485+.0285*smoothstep(0,.500,x)]}),[[-.004,-.0046],[.0052,-.0042],[.0074,-.0022],[.0074,.0022],[.0052,.0042],[-.004,.0046]],50,.0010)
  stemmaV(mesh,P.davanti,0,.9010,1.18,lite)
  for(const y of [.340,.380,.420])due(mesh,P.davanti,tratto([0,y],[largoA(bocca,y),y],lite?6:28),lama(.030,.0062,lite),51,-.016)
  {const h=P.davanti(0,.380);rbox(mesh,[0,.380,h.p[2]+.028],[.070,.050,.012],2,{e:.18,seg:lite?[10,5]:[24,10]})} // radar behind its flat cover
  // splitter
  due(mesh,P.davanti,[...tratto([0,.246],[.62,.246],lite?8:24),...tratto([.62,.246],[.905,.268],lite?6:16).slice(1)],[[-.030,-.0050],[.020,-.0050],[.0262,-.0028],[.0270,.0004],[.0250,.0030],[.004,.0066],[-.030,.0066]],2,0)
  // ducts: two blades and an upright one in satin
  for(const y of [.430,.510,.590])due(mesh,P.davanti,tratto([largoSx(pod,y),y],[largoA2(pod,y),y+.006],lite?4:12),lama(.034,.0068,lite),51,-.022)
  sfila(mesh,P.davanti,[...tratto([.7120,.690],[.6765,.545],lite?5:12),...tratto([.6765,.545],[.6680,.420],lite?4:9).slice(1),...tratto([.6680,.420],[.7010,.3480],lite?3:7).slice(1)],[[-.044,-.0040],[-.004,-.0056],[.0026,-.0034],[.0034,.0010],[-.002,.0044],[-.044,.0040]],50,-.0010,t=>.10+.90*pow(sin(PI*pow(t,.90)),.62),[0,0,-1])
  // lamps: two square projectors, the segmented light over them, amber outside
  Z('lampF',()=>{
    for(const s of [-1,1])for(const [x,y,r] of [[.6565,.8480,.0215],[.7425,.8545,.0215]]){const h=P.davanti(s*x,y);if(h)faroG(mesh,[s*x,y,h.p[2]+.030],r,{lite,sx:1.22})}
    const orlo=x=>mix(.8790,.9020,smoothstep(.606,.740,x))+.0085*smoothstep(.74,.90,x)
    for(let k=0;k<5;k++){const x0=.612+k*.0610,x1=x0+.0535;due(mesh,P.davanti,tratto([0,0],[1,0],lite?3:9).map(([u])=>{const x=mix(x0,x1,u);return [x,orlo(x)-.0010]}),[[-.016,-.0050],[-.001,-.0048],[.0022,-.0032],[.0030,0],[.0022,.0032],[-.001,.0048],[-.016,.0050]],10,-.0090)}
    if(!lite)for(let k=0;k<6;k++){const x=.806+k*.0135,h=P.davanti(x,.866);if(h)for(const s of [-1,1])rbox(mesh,[s*x,.866,h.p[2]+.036+.003*k],[.0011,.022,.020],57,{e:.3,seg:[8,4]})}
    if(!lite)due(mesh,P.davanti,[...tratto([.612,.8165],[.700,.8190],8),...tratto([.700,.8190],[.868,.8385],12).slice(1)],[[-.030,-.0010],[-.0100,-.0016],[-.0090,0],[-.0100,.0016],[-.030,.0010]],50,-.0040)
    lungo(mesh,P,tratto([-2.172,.8425],[-1.988,.8605],lite?7:18),[[-.012,-.0052],[0,-.0046],[.0014,-.0028],[.0014,.0028],[0,.0046],[-.012,.0052]],13,-.0095)},1)
  // tail lamps
  Z('lampR',()=>{
    due(mesh,P.dietro,tratto([.4725,.9985],[.935,.9985],lite?12:34),[[-.018,-.0074],[-.0004,-.0070],[.0008,-.0058],[.0012,0],[.0008,.0058],[-.0004,.0070],[-.018,.0074]],9,-.0075)
    for(let k=0;k<5;k++){const x=.566+k*.0585;due(mesh,P.dietro,[...tratto([x,.9810],[x+.0270,.9520],lite?2:6),...tratto([x+.0270,.9520],[x+.004,.9260],lite?2:6).slice(1)],[[-.020,-.0066],[.0002,-.0062],[.0014,-.0046],[.0014,.0046],[.0002,.0062],[-.020,.0066]],8,-.0110)}
    due(mesh,P.dietro,tratto([.735,.9130],[.930,.9050],lite?5:14),[[-.010,-.0050],[.0002,-.0046],[.0012,-.0034],[.0012,.0034],[.0002,.0046],[-.010,.0050]],13,-.0112)
    due(mesh,P.dietro,tratto([.490,.9400],[.545,.9380],lite?3:6),listello(.0042,.0085,.0018),10,-.0130)
    lungo(mesh,P,tratto([2.172,.950],[2.226,.948],lite?3:7),[[-.010,-.0140],[0,-.0134],[.0014,-.0110],[.0014,.0110],[0,.0134],[-.010,.0140]],7,-.0085)
    {const y0=.880,y1=1.038,L=k=>.684+(.694-.684)*(k-.880)/.160;due(mesh,P.dietro,tratto([L(y0),y0],[L(y1),y1],lite?4:12),lite?[[-.020,-.0062],[.0002,-.0062],[-.0030,0],[.0002,.0062],[-.020,.0062]]:[[-.026,-.0064],[-.0010,-.0064],[.0003,-.0056],[.0003,-.0032],[-.0010,-.0022],[-.0120,-.0020],[-.0120,.0020],[-.0010,.0022],[.0003,.0032],[.0003,.0056],[-.0010,.0064],[-.026,.0064]],2,.0002)}},1)
  due(mesh,P.dietro,tratto([0,.9985],[.4700,.9985],lite?8:24),[[-.010,-.0074],[-.0004,-.0070],[.0008,-.0058],[.0012,0],[.0008,.0058],[-.0004,.0070],[-.010,.0074]],9,-.0040)
  nome(mesh,'THORNE',.0290,P.dietro,0,.9555,50,{passo:1.35,peso:.085,t:.0030});nome(mesh,'SUMMIT',.0265,P.dietro,-.500,.786,50,{passo:.58,peso:.125,t:.0034});nome(mesh,'GTS',.0300,P.dietro,.506,.786,50,{passo:.40,peso:.140,t:.0036})
  // plates
  const zf=P.davanti(0,.536),zr=P.dietro(0,.790);Z('plateF',()=>targa(mesh,.536,zf.p[2]-.012,-1));Z('plateR',()=>targa(mesh,.788,zr.p[2]-.016,1))
  due(mesh,P.dietro,tratto([0,.8900],[.280,.8900],lite?8:16),[[-.022,-.0050],[.004,-.0050],[.0066,-.0030],[.0070,.002],[.0046,.0048],[-.022,.0050]],2,.0010)
  // pipes and the fins of the diffuser
  for(const s of [-1,1])for(const x of [.503,.627]){const z0=P.dietro(s*x,.366)?.p[2]??2.3;Z('tip',()=>{scaricoQ(mesh,s*x,.366,z0-.16,z0+.010,.0445,{lite,sx:1.12,n:2.3});if(L)tube(mesh,[s*x,.364,z0-.14],[s*(x*.72+.10),.330,z0-.46],.030,42,{seg:14})},1)}
  for(const x of [.085,.200,.315])due(mesh,P.dietro,tratto([x,.262],[x*.985,.448],lite?4:12),[[-.030,-.0052],[.018,-.0040],[.0225,0],[.018,.0040],[-.030,.0052]],51,-.0040)
  due(mesh,P.dietro,[...tratto([.848,.594],[.874,.500],lite?4:10)],[[-.012,-.0088],[.0004,-.0086],[.0016,-.0070],[.0016,.0070],[.0004,.0086],[-.012,.0088]],7,-.0040)
  sensori(mesh,P.davanti,-1,[[.330,.545],[.600,.740]],lite);sensori(mesh,P.dietro,1,[[.265,.560],[.640,.600]],lite)
  // outlet behind the wheel: slats and a satin blade with the name of the engine
  for(const y of [.612,.648,.684,.720,.756])for(const s of [-1,1]){const path=tratto([-1.050,0],[-.944,0],lite?3:8).map(([z])=>P.lato(z,y,s)).filter(Boolean).map(h=>alza(h,-.012));if(path.length>2)sweep(mesh,path,lama(.018,.0052,lite).map(([a,b])=>[a,b]),51,{flip:s>0})}
  lungo(mesh,P,tratto([-.9478,.790],[-.9548,.584],lite?4:10),[[-.020,-.0030],[-.002,-.0036],[.0022,-.0022],[.0026,.0010],[-.001,.0030],[-.020,.0030]],50,-.0010)
  if(!lite)for(const s of [-1,1])nome(mesh,'SUPERCHARGED',.0235,(u,v)=>P.lato(-.620-s*u,v,s),0,.5060,50,{passo:.38,peso:.140,t:.0030})
  if(!lite)for(const z of [-1.635,-1.580,-1.525])due(mesh,P.sopra,tratto([.336,z],[.374+(z+1.70)*.194,z],4),lama(.016,.0042),51,-.0070)
  if(!lite)for(const s of [-1,1])for(const [x,z] of [[.300,-1.068]]){const h=P.sopra(s*x,z);if(h){rbox(mesh,[s*x,h.p[1]+.004,z],[.0095,.0055,.0110],51,{e:.5,seg:[12,6]});rbox(mesh,[s*x,h.p[1]+.0070,z+.0095],[.0042,.0016,.0022],19,{e:.3,seg:[6,4]})}}
  // mirrors, wipers, handles, rails, aerial, spoiler
  const mir=Z('mirror',()=>specchioQ(mesh,(z,y)=>P.lato(z,y),{z:-.690,y:1.128,su:.060,lite}),1)
  Z('wiperL',()=>tergi(mesh,Q.sopra,[.06,-1.050],[-.62,-.868],51));Z('wiperR',()=>tergi(mesh,Q.sopra,[.600,-.888],[-.065,-1.026],51))
  for(const z of zM)manigliaQ(mesh,(z,y)=>P.lato(z,y),z,yM(z)+.001,{lite})
  Z('rail',()=>binari(mesh,Q,z=>xd(z)+.004,-.090,1.560,{lite}),1);Z('aerial',()=>pinna(mesh,Q,1.440,{lite}))
  Z('spoiler',()=>spoiler(mesh,Q,{x0:.508,z0:1.640,z1:1.880,giu:.030,lite}))
  {const su=(x,y)=>Q.dietro(x,y),a=[];for(let k=0;k<=10;k++){const h=alza(su(mix(.012,-.395,k/10),mix(1.140,1.160,k/10)),.013);if(h)a.push(h)}
    if(a.length>5){sweep(mesh,a.slice(0,6),[[0,-.0085],[.007,-.006],[.0085,0],[.007,.006],[0,.0085],[-.003,0],[0,-.0085]],51);sweep(mesh,a.slice(2),[[-.0115,-.0014],[-.002,-.0055],[.003,-.004],[.0045,0],[.003,.004],[-.002,.0055],[-.0115,.0014]],40);rbox(mesh,[a[0].p[0],a[0].p[1],a[0].p[2]-.005],[.021,.016,.014],51,{e:.5,ey:.7,seg:lite?[8,5]:[16,9]})}}
  if(!lite){
    for(let k=0;k<12;k++)filetto(mesh,intero,p=>p[1]-(1.176+.0262*k),0,(p,a)=>p[2]>1.6&&lun(p,a)<-.042,[[0,-.00065],[.0002,0],[0,.00065]],42,{passo:.10,o:-.0033})
    bollini(mesh,Q.sopra,[-.590,-.792])
    const zc=P.dietro(0,.876).p[2];calice(mesh,[0,.8765,zc-.014],[[.0105,-.012],[.0105,.004],[.0085,.0062],[.0060,.0050]],3,{dir:1,seg:20});calice(mesh,[0,.8765,zc-.014],[[.0060,.0050],[.0035,.0066],[0,.0072]],56,{dir:1,seg:16})
    for(const s of [-1,1])rbox(mesh,[s*.115,.8855,zc-.010],[.019,.0032,.0085],45,{e:.3,seg:[10,4]})}
  const wm=ruotaSummit(S,lite)
  const parts=finito(mesh,wm,S,lite,P)
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,S.axles[1],S.axles[0],S.coda],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.730,lip:1.66,hatch:1.80,cowl:-1.045,yCowl:1.12,start:-.25,end:1.98}),luogo:[1.10,.20,1.14,-.50,1.655,.780],tergi:[[.06,1.145,-1.050,-.62,1.13,-.868],[.600,1.13,-.888,-.065,1.145,-1.026],[.012,1.140,2.200,-.395,1.160,2.160]]},rim:[.2935,.1475,5],calipers:1.18}
}
// Where an outline begins and ends at height y, seen from its middle.
const mezzo_=(sd,y)=>{let b=.5,v=9;for(let x=.45;x<1;x+=.01){const d=sd(x,y);if(d<v){v=d;b=x}}return b}
const largoSx=(sd,y)=>{let a=mezzo_(sd,y),b=.40;for(let k=0;k<22;k++){const m=(a+b)/2;sd(m,y)<0?a=m:b=m}return a}
const largoA2=(sd,y)=>{let a=mezzo_(sd,y),b=1.1;for(let k=0;k<22;k++){const m=(a+b)/2;sd(m,y)<0?a=m:b=m}return a}
// ================================================================ Thorne Granite TR
// Cab and bed are two bodies on one frame, 28 mm of air between them. What the class measures (published figures of performance crew cab pickups, 2024 to 2026):
//   5.91 to 5.96   2.03 to 2.20   1.98 to 2.05   3.69 to 3.70   1.73 to 1.87   .24 to .30   305/60R20 to 325/60R20
function graniteSpec(){
  const naso=-2.930,coda=1.035,R=.430,axles=[-1.95,1.75],Ra=.496,ya=.448,quadro=3.0,B0=1.063,B1=2.900
  const S={naso,coda,axles:[axles[0]],R,Ra,ya,quadro,track:.880,punta:{len:.34,n:4.2},fondo:{len:.046,n:4.6},passo:.030,fitto:.014}
  const T={...S,naso:B0,coda:B1,axles:[axles[1]],punta:{len:.026,n:4.2},fondo:{len:.150,n:3.8}};S.letto=T
  const W=dolce([[naso,.948],[-2.68,.973],[-2.3,.9835],[-1.95,.9865],[-1.5,.9860],[-1.1,.9850],[-.5,.9830],[.3,.9805],[1.0,.9785],[1.4,.9780],[1.75,.9775],[2.3,.9730],[B1,.9580]])
  S.sotto=dolce([[naso,.398],[-2.72,.380],[-2.54,.382],[-2.42,.425],[-1.45,.475],[0,.475],[coda,.475]]);T.sotto=dolce([[B0,.475],[1.3,.475],[2.1,.497],[2.5,.565],[B1,.645]])
  S.cinta=dolce([[naso,1.222],[-2.75,1.258],[-2.45,1.284],[-1.95,1.304],[-1.6,1.314],[-1.2,1.320],[-.1,1.326],[.5,1.331],[coda,1.335]])
  S.alto=dolce([[naso,1.250],[-2.75,1.312],[-2.45,1.350],[-1.95,1.378],[-1.6,1.392],[-1.35,1.396],[-.85,1.388],[-.1,1.376],[coda,1.360]])
  T.cinta=z=>1.422+.0055*(z-B0);T.alto=z=>T.cinta(z)+.003
  S.cresta=2.4;S.spalla={w:z=>mix(.078,.060,smoothstep(-1.75,-1.25,z)),h:z=>mix(.088,.070,smoothstep(-1.75,-1.25,z))};T.cresta=2;T.spalla={w:.032,h:.040}
  // One hard line under the handles from the lamps to the tail, one low on the doors.
  S.riga=T.riga=z=>1.142+.013*z;S.sasso=T.sasso=z=>.722+.012*z
  const X=(Q,letto)=>(z,y)=>{
    const yb=Q.sotto(z),y1=S.riga(z),y2=S.sasso(z),porta=letto?0:soffice(-1.50,-1.34,z)*soffice(1.00,.82,z),viva=soffice(-2.90,-2.66,z)*soffice(2.94,2.80,z);let x=W(z)
    if(y>y1){const u=y-y1;x-=mix(.10,letto?.125:.24,viva)*u+(letto?.12:.45)*u*u}
    else{const t=min(1,max(0,(y-y2)/(y1-y2))),g=y1-y;x-=viva*.0125*(1-exp(-g/.026))*exp(-g/.30);x+=.0050*4*t*(1-t)-.004*(1-t)
      if(y<y2){const d=y2-y,q=min(1,d/(y2-yb));x-=porta*.024*(1-exp(-d/.034))*(1-.3*smoothstep(.08,.2,d))+.030*pow(q,2.4)}}
    for(const za of axles)x+=.009*(1-soffice(.045,.285,vano(S,z,y,za,0,3.2)))*(y>ya?soffice(1.32,1.06,y):1)
    if(!letto)x+=.010*soffice(-2.46,-2.54,z)*soffice(.83,.79,y)
    return x}
  S.X=X(S,false);T.X=X(T,true)
  S.linee=T.linee=[{y:S.sasso},{y:S.riga}];S.righe={sotto:3,orlo:3,lati:27,spalla:8,tetto:46};T.righe={sotto:3,orlo:3,lati:26,spalla:5,tetto:26}
  // An upright face: the bumper stands five centimetres before it, the bonnet ends high and with a small radius.
  S.F={zona:.44,arco:.0,f:viso([[.34,.150],[.40,.095],[.46,.045],[.51,.014],[.57,.002],[.65,0],[.73,.003],[.768,.010],[.786,.020],[.800,.046],[.85,.050],[.95,.054],[1.05,.059],[1.12,.065],[1.17,.075],[1.205,.092],[1.235,.122],[1.262,.172],[1.29,.25],[1.33,.40]])}
  S.B={zona:.08,arco:.0,f:()=>0};T.F={zona:.05,arco:.0,f:()=>0}
  T.B={zona:.18,arco:.0,f:viso([[.60,.034],[.80,.0150],[.87,.0100],[.95,.0072],[1.05,.0048],[1.15,.0030],[1.25,.0018],[1.350,.0010],[1.388,.002],[1.414,.014],[1.434,.036]])}
  S.gobba=(x,z)=>.020*(1-soffice(.375,.445,x))*soffice(-2.90,-2.45,z)*soffice(-1.37,-1.75,z)
  S.tetto={n:[18,10,50,16],yE:dolce([[-.80,1.848],[-.52,1.885],[-.15,1.901],[.35,1.892],[.95,1.861]]),colmo:dolce([[-.80,1.888],[-.52,1.930],[-.15,1.951],[.35,1.942],[.95,1.911]]),
    base:{zf:-1.565,bf:.240,r:.10,w:dolce([[-1.55,.836],[-.9,.864],[.1,.872],[1.0,.866]]),zr:.982,br:.020,rr:.10},
    tetto:{zf:-.740,bf:.105,r:.08,w:dolce([[-.78,.698],[-.35,.716],[.3,.720],[.95,.712]]),zr:.900,br:.018,rr:.09},
    curva:[[.020,.028],[.018,.022],[.012,.014]],orlo:[.10,.045,.045],radice:()=>.004,righe:{vetro:18,orlo:8,tetto:12}}
  return S
}
// Twenty inches on a tall tyre: eight split spokes with milled faces, a bolted ring round them.
function ruotaGranite(S,lite){
  const w=new Mesh(),rim=.2660,hw=.1420,n=8,nq=PI/n,xf=hw*.74,r1=rim-.0430
  const X=(r,q)=>{const k=smoothstep(.05,rim-.030,r);return mix(xf-.034,xf-.002,pow(k,.9))-.012*smoothstep(.074,.050,r)}
  gomma(w,{R:S.R,rim,hw,lite,passi:58,profondo:.0125,taglio:.26,spalla:.90,inclina:.16})
  if(!lite){const s=S.R-rim,sp=r=>{const k=(r-rim)/s;return hw*(k<.6?mix(.965,1,min(1,max(0,(k-.36)/.24))):mix(1,.965,(k-.6)/.26))+.0002},r0=rim+s*.56
    for(const [g,t] of [[0,'CONDOR TRAIL'],[PI,'305/60R20']])scritta(w,t,.0215,(x,y)=>{const r=r0+y,q=g+x/r0;return {p:[sp(r),r*cos(q),-r*sin(q)],n:[1,0,0]}},6,{t:.0014,peso:.12,passo:.34})}
  const giro=(r,q)=>[r*cos(q),r*sin(q)],N=8,tra=(a,b,qa,qb,rr=.007)=>{const L=[];for(let i=0;i<=N;i++){const r=mix(a,b,i/N);L.push(giro(r,qa(r)))}for(let i=N;i>=0;i--){const r=mix(a,b,i/N);L.push(giro(r,qb(r)))}return poligono(tondi(L,rr,3))}
  const mez=r=>mix(.0225,.0330,smoothstep(.09,r1,r))/r,finestra=tra(.096,r1,r=>mez(r),r=>2*nq-mez(r),.009),fessura=tra(.116,r1-.004,r=>-mix(.0052,.0125,(r-.116)/.105)/r,r=>mix(.0052,.0125,(r-.116)/.105)/r,.0045)
  const giraA=(f,q)=>(y,z)=>f(y*cos(q)-z*sin(q),y*sin(q)+z*cos(q)),f2=giraA(finestra,2*nq),grande=p=>min(finestra(p[1],p[2]),f2(p[1],p[2])),piccolo=p=>fessura(p[1],p[2])
  const L=lite?2:4,foro=(r,m,pr,via)=>({livelli:[{d:r*2.2,h:0,s:0},{d:r*1.9,h:-.0012,s:.4},...tasca({r,prof:.020,n:lite?1:3}).livelli.slice(0,L).map(l=>({...l,h:l.h-.0012})),{d:-.0030,h:-pr}],bande:[{},{m},{m},...Array(L-1).fill({m}),{m:54,buio:.75},{m:via?-1:54,buio:.6}]})
  razze(w,{n,r0:.034,r1:rim-.0370,X,m:53,lite,nr:15,nq:20,tagli:[{sd:grande,...foro(.0030,54,.042,1)},{sd:piccolo,...foro(.0024,54,.014,0)}]})
  const seg=lite?36:72,fuori=p=>{const r=hypot(p[1],p[2]);return [1,-.4*p[1]/r,-.4*p[2]/r]},dentro=p=>[.15,-p[1],-p[2]]
  tornio(w,[[xf-.004,rim-.0380],[-hw*.40,rim-.034],[-hw*.84,rim-.014],[-hw*.90,rim-.004]],54,seg,{verso:dentro,buio:.6})
  // the ring: a black band with sixteen bolts, then the lip
  tornio(w,[[xf-.010,rim-.0385],[xf+.0062,rim-.0380],[xf+.0085,rim-.0362],[xf+.0092,rim-.0225],[xf+.0070,rim-.0205],[xf+.0040,rim-.0195]],54,lite?56:110,{verso:fuori})
  tornio(w,[[xf+.0040,rim-.0195],[hw*.86,rim-.0150],[hw*.895,rim-.0118],[hw*.925,rim-.0062],[hw*.945,rim-.0005],[hw*.948,rim+.005],[hw*.930,rim+.0086],[hw*.885,rim+.0088]],53,lite?56:110,{verso:fuori})
  if(!lite)for(let k=0;k<16;k++){const q=2*PI*(k+.5)/16,y=(rim-.0292)*cos(q),z=(rim-.0292)*sin(q);telo(w,6,2,(u,v)=>{const a=2*PI*u,i=round(v*2);return [xf+.0088+[0,.0042,.0046][i],y+[.0058,.0056,0][i]*cos(a),z+[.0058,.0056,0][i]*sin(a)]},36,{chiusa:true,verso:p=>[.6,(p[1]-y)*90,(p[2]-z)*90]})}
  tornio(w,[[-hw*.80,rim-.02],[-hw*.70,rim*.72],[-hw*.70,0]],3,lite?20:32,{verso:[-1,0,0],buio:.4})
  const rd=.186,xd=-.012
  tornio(w,[[xd-.034,rd],[xd-.0205,rd],[xd-.0205,rd-.012]],17,lite?36:72,{verso:p=>[0,p[1],p[2]]})
  tornio(w,[[xd-.0110,rd-.012],[xd-.0110,rd],[xd,rd],[xd+.0014,rd-.0016],[xd+.0014,.112],[xd-.001,.1105],[xd+.030,.1010],[xd+.034,.096],[xd+.034,0]],k=>k<5?17:15,lite?36:72,{verso:p=>{const r=hypot(p[1],p[2])||1;return [1,.3*p[1]/r,.3*p[2]/r]}})
  if(!lite)for(let k=0;k<60;k++){const q=2*PI*(k%12)/12+.105*(k%5)+floor(k/12)*.06,r=.123+.0125*(k%5),y=r*cos(q),z=r*sin(q);telo(w,7,1,(u,v)=>{const a=2*PI*u;return [xd+.0016,y+.0034*(1-v)*cos(a),z+.0034*(1-v)*sin(a)]},19,{chiusa:true,verso:[1,0,0],buio:.5})}
  for(let k=0;k<6;k++){const q=2*PI*(k+.5)/6,y=.0675*cos(q),z=.0675*sin(q),x0=X(.0675,0);coppa(w,x0,y,z,[[.0165,.0003],[.0155,-.0008],[.0146,-.010],[0,-.010]],54,lite?10:18)
    telo(w,lite?6:12,3,(u,v)=>{const a=2*PI*u,i=round(v*3),rr=[.0112,.0110,.0070,0][i]*(i<2&&!lite?1-.06*(1-abs(cos(3*a))):1);return [x0-.010+[0,.0165,.0205,.0210][i],y+rr*cos(a),z+rr*sin(a)]},15,{chiusa:true,verso:p=>[.6,(p[1]-y)*60,(p[2]-z)*60]})}
  const xc=X(.036,0);tornio(w,[[xc-.012,.0435],[xc+.012,.0425],[xc+.0165,.0390],[xc+.0180,.0300],[xc+.0185,0]],k=>k<2?53:2,lite?24:44)
  if(!lite){for(const s of [-1,1])sweep(w,[[.0165,.0155],[.0010,.0052],[-.0145,.0014]].map(([y,z])=>({p:[xc+.0185,y,s*z],n:[1,0,0]})),[[-.0006,-.0028],[.0013,-.0016],[.0013,.0016],[-.0006,.0028]],5)
    const q=.40,r=rim-.0420;tube(w,[xf-.010,r*cos(q),r*sin(q)],[xf+.017,(r-.010)*cos(q),(r-.010)*sin(q)],.0040,3,{seg:12});tube(w,[xf+.017,(r-.010)*cos(q),(r-.010)*sin(q)],[xf+.026,(r-.0145)*cos(q),(r-.0145)*sin(q)],.0048,3,{seg:12})}
  return w
}
// The Granite's own rear bumper: paint above, black grain below with two openings for the pipes, treads on top, a foothold in each corner, plate in a black recess.
function paraurtiG(mesh,{lite,Z,z=2.757,xm=.978,dz=.283}){
  const L=!lite,sg=lite?8:16,n=5.2,x0=.190,yt=.8000,piano=q=>{const x=x0+(xm-x0)*pow(sin(q),2/n);return [x,z+dz*pow(max(0,cos(q)),2/n)-.012*pow(x/xm,2)]},nor=q=>{const e=.004,a=piano(max(0,q-e)),b=piano(min(PI/2,q+e)),l=hypot(b[0]-a[0],b[1]-a[1])||1;return [-(b[1]-a[1])/l,(b[0]-a[0])/l]}
  // where the lower edge runs: up over the pipes, down again at the corner
  const giu=x=>.5850+.0260*soffice(.462,.492,x)*soffice(.792,.762,x),N=lite?22:64
  // rows: [out of the sheet, height, finish]
  const righe=[[-.070,0],[-.018,-.0040],[-.0065,0],[-.0020,.0060],[.0010,.0420],[.0010,.0500],[-.0030,.0515],[-.0030,.0545],[.0015,.0560],[.0040,.0640],[.0052,.1100],[.0034,.1660],[-.0010,.1860],[-.0090,.1980],[-.0190,.2030],[-.0205,.2010],[-.0290,.2010],[-.0310,.2045],[-.0340,.2060],[-.0700,.2085],[-.1500,.2110]],mat=[3,26,26,26,26,26,3,0,0,0,0,0,0,0,3,3,26,26,26,26]
  for(const s of [-1,1])telo(mesh,N,righe.length-1,(u,v)=>{const q=PI/2*(u<.5?.5*pow(2*u,1.9):1-.5*pow(2-2*u,1.9)),[x,zz]=piano(q),[a,b]=nor(q),k=round(v*(righe.length-1)),[o,h]=righe[k],lo=giu(x),y=k<5?lo+h:k===20?.585+h:.585+h;return [s*(x+a*o),k<5?min(y,.6345):y,zz+b*o]},(u,v)=>mat[min(mat.length-1,floor(v*(righe.length-1)+1e-6))],{verso:p=>[p[0]*.6,(p[1]-.68)*3,p[2]-z+.395]})
  for(const s of [-1,1])telo(mesh,2,10,(u,v)=>[s*(xm-.0012-.060*u),mix(.5830,.7900,v),z-.0002],(u,v)=>v<.245?26:0,{verso:[0,0,-1]});for(const s of [-1,1])telo(mesh,4,2,(u,v)=>[s*(xm-.150*u-.012),.7905+.0045*u,z+.004+.03*v],26,{verso:[0,1,0]})
  for(const s of [-1,1])telo(mesh,11,2,(u,v)=>{const [o,h]=righe[3+round(u*11)];return [s*x0,.585+h,mix(z+dz+o,z+.200,v)]},26,{verso:[-s,0,0],buio:.7})
  rbox(mesh,[0,.6900,z+.205],[x0+.0015,.1040,.046],26,{e:.14,ey:.14,seg:lite?[14,6]:[34,16]})
  const su=(x,y)=>{const a=min(1,max(0,(abs(x)-x0)/(xm-x0))),q=Math.asin(min(1,pow(a,n/2))),[,zz]=piano(q),[nx,nz]=nor(q);return {p:[x,y,zz+.0045],n:[(x<0?-1:1)*nx,0,nz]}}
  if(L){for(const s of [-1,1])for(const [x,w] of [[.300,.074],[.480,.074],[.660,.074],[.835,.070]])for(const k of [-1,0,1])rbox(mesh,[s*x,.7965,z+.205+.026*k-.02*(x>.8)],[w,.0024,.0085],40,{e:.35,seg:[8,4]})
    sensori(mesh,su,1,[[.300,.722],[.610,.722]],lite)}
  // red reflectors, low and far out, as the law wants them
  for(const s of [-1,1])due(mesh,(x,y)=>x>0===s>0||x===0?su(x,y):null,tratto([.800,.6700],[.905,.6700],lite?3:8),[[-.004,-.0100],[.0014,-.0092],[.0024,-.0060],[.0024,.0060],[.0014,.0092],[-.004,.0100]],7,-.0004)
  Z('plateR',()=>targa(mesh,.7000,z+.2595,1));for(const s of [-1,1])rbox(mesh,[s*.105,.7760,z+.250],[.020,.0070,.012],10,{e:.5,seg:[10,5]})
  Z('hitch',()=>{tube(mesh,[-.42,.505,z+.045],[.42,.505,z+.045],.034,43,{seg:sg});rbox(mesh,[0,.507,z+.165],[.037,.037,.125],43,{e:.16,seg:lite?[10,5]:[20,8]});rbox(mesh,[0,.507,z+.2902],[.026,.026,.0012],19,{e:.12,seg:[8,4]})
    if(L)for(const s of [-1,1])sweep(mesh,Array.from({length:15},(_,k)=>{const q=PI*k/14;return {p:[s*(.075+.030*sin(q)),.497+.024*cos(q),z+.190],n:[0,0,1]}}),tondino(.0055,8),42,{flip:s<0})
    if(L){rbox(mesh,[-.150,.5350,z+.215],[.030,.026,.016],3,{e:.4,seg:[14,8]});calice(mesh,[-.150,.5350,z+.231],[[.0230,-.004],[.0230,.004],[.0200,.0065],[.0165,.0050],[.0165,-.006],[0,-.006]],19,{dir:1,seg:20})}})
}
export function granite({lite=false}={}){
  const S=graniteSpec(),T=S.letto,{tub,cap,Q,fine}=lamiereQ(S,lite),mesh=new Mesh(),lin=(f,a)=>a.salta||f.incidi({...fine,...a}),A=[0,0,-1],B=[0,0,1],n3=lite?1:3,F=fugaQ(lite,{w:.0040}),TT=o=>tasca({n:n3,...o}),L=!lite
  const dens=lite?.6:1,bt=scocca(T,dens),bed=new Foglio();bed.stendi(bt.G,{sim:{i0:1,i1:1,j0:1,j1:1},verso:-1,m:(i,j)=>bt.tag[j+1]==='sotto'?3:0})
  const ZA=S.axles[0],ZP=T.axles[0],muso=p=>p[2]<-2.43,tutti={...S,cella:.076,axles:[ZA,ZP],sotto:z=>z<1.05?S.sotto(z):T.sotto(z)}
  // ---- flares, sills and the lower edge of the bumper in one piece of black plastic with a fine grain
  const fascia=(q,za,y0)=>p=>{const d=p[1]-y0(p[2]);return p[0]>.46?smin(.05,d,vano(q,p[2],p[1],za,.070,3.2)):d}
  for(const [f,q,za,y0] of [[tub,S,ZA,z=>z<ZA?.514:.556],[bed,T,ZP,z=>z<ZP?.556:.1]])lin(f,{sd:fascia(q,za,y0),zona:p=>p[1]>q.sotto(p[2])+.003&&p[1]<1.07,forza:p=>smoothstep(0,.040,p[1]-q.sotto(p[2]))*mix(1,.30,soffice(-2.52,-2.64,p[2])),
    livelli:lite?[{d:.0015,h:0,s:0},{d:0,h:-.003},{d:-.0015,h:.003},{d:-.040,h:.018,s:0}]:[{d:.0120,h:0,s:0},{d:.0027,h:0,s:0},{d:.0018,h:-.0009},{d:.0012,h:-.0060},{d:-.0012,h:-.0060},{d:-.0018,h:.0012},{d:-.0044,h:.0092,s:-.70},{d:-.014,h:.0145,s:-.24},{d:-.042,h:.0185,s:0}],
    bande:lite?[{},{m:3,buio:.5},{m:26},{m:26},{m:26}]:[{},{},{},{m:3,buio:.45},{m:3,buio:.3},{m:26,buio:.6},{m:26},{m:26},{m:26},{m:26}]})
  lin(tub,{sd:p=>1.0205-p[2],zona:p=>p[2]>.99&&p[1]<1.345,livelli:[{d:0,h:0,s:0}],bande:[{},{m:3,buio:.45}]});lin(bed,{sd:p=>p[2]-1.0725,zona:p=>p[2]<1.10&&p[1]<1.392,livelli:[{d:0,h:0,s:0}],bande:[{},{m:3,buio:.45}]})
  const P=sonde(tub),R=sonde(bed)
  archiQ(tub,S,fine,{r:.0070,dentro:.055,m:3});archiQ(bed,T,fine,{r:.0070,dentro:.055,m:3})
  // ---- nose: a wide upright grille in a black frame, tall lamps to its sides, a bumper in body colour with a mouth, pockets for the fog lamps, tow hooks
  const griglia=poligono(tondi(doppio([[0,.842],[.566,.842],[.612,.868],[.650,1.052],[.650,1.128],[.618,1.162],[0,1.162]]),.016)),faro=poligono(tondi([[.694,.852],[.900,.858],[.980,.880],[1.05,.905],[1.05,1.112],[.965,1.146],[.716,1.170],[.688,1.146]],.014))
  lin(tub,{sd:p=>p[1]-.7925,zona:p=>muso(p)&&p[2]<-2.514&&p[1]>.74&&p[1]<.84,...F})
  lin(tub,{sd:p=>griglia(p[0],p[1]),zona:muso,asse:A,livelli:lite?[{d:.022,h:0,s:0},{d:.021,h:.004},{d:.003,h:.0055,s:0},{d:0,h:0},{d:-.0005,h:-.050}]:[{d:.0265,h:0,s:0},{d:.0238,h:-.0012},{d:.0232,h:-.0050},{d:.0222,h:-.0050},{d:.0217,h:.0010},{d:.0190,h:.0056,s:-.35},{d:.0060,h:.0068,s:0},{d:.0016,h:.0040,s:1.1},{d:0,h:-.0012},{d:-.0006,h:-.056}],
    bande:lite?[{},{m:2},{m:2},{m:50},{m:2,buio:.5},{m:67,buio:.7}]:[{},{},{m:3,buio:.4},{m:3,buio:.3},{m:2,buio:.6},{m:2},{m:2},{m:50},{m:50},{m:2,buio:.45},{m:67,buio:.75}]})
  lin(tub,{sd:p=>rmax(.014,faro(p[0],p[1]),p[2]+2.590),zona:p=>p[2]<-2.43&&p[1]>.80,...lite?TT({r:.0035,prof:.060,muro:57,m:57,sfondo:.7}):lenteQ({prof:.074})})
  const bocca=poligono(tondi(doppio([[0,.546],[.386,.546],[.424,.584],[.410,.642],[0,.642]]),.014)),pod=poligono(tondi([[.660,.700],[.640,.640],[.664,.576],[.850,.584],[.905,.622],[.905,.704],[.866,.742],[.700,.738]],.018)),gancio=poligono(tondi([[.420,.414],[.514,.414],[.514,.488],[.420,.488]],.014)),slitta=poligono(tondi(doppio([[0,.40],[.262,.40],[.318,.500],[.300,.526],[0,.526]]),.012))
  lin(tub,{sd:p=>bocca(p[0],p[1]),zona:muso,asse:A,...TT({r:.010,prof:.070,muro:51,m:68,buio:.4,sfondo:.6})})
  lin(tub,{sd:p=>pod(p[0],p[1]),zona:p=>muso(p)&&p[1]<.80,asse:A,...TT({r:.008,prof:.052,muro:51,m:67,buio:.6,sfondo:.62})})
  if(L)lin(tub,{sd:p=>gancio(p[0],p[1]),zona:p=>muso(p)&&p[1]<.54,asse:A,...TT({r:.006,prof:.060,muro:3,m:3,buio:.4,sfondo:.5})})
  const presa=poligono(tondi([[.598,.434],[.846,.440],[.862,.462],[.846,.486],[.598,.484],[.580,.460]],.010))
  lin(tub,{sd:p=>presa(p[0],p[1]),zona:p=>muso(p)&&p[1]<.53,asse:A,...TT({r:.006,prof:.042,muro:26,m:67,buio:.5,sfondo:.5})})
  lin(tub,{sd:p=>slitta(p[0],p[1]),zona:p=>muso(p)&&p[1]<.60&&p[1]>S.sotto(p[2])+.002,asse:A,livelli:[{d:.0010,h:0,s:0},{d:0,h:-.004},{d:-.0008,h:.003},{d:-.0055,h:.0075,s:0}],bande:[{},{m:3,buio:.5},{m:50,buio:.8},{m:50},{m:50}]})
  // ---- bonnet, tray under the wipers, doors, vent behind the front wheel
  const xs=liscia([[-2.95,.772],[-2.72,.802],[-2.4,.826],[-2.0,.838],[-1.4,.840],[-1.0,.832]]),pz=x=>-1.618+.242*(x/.84)**2
  lin(tub,{sd:p=>rmax(.09,1.1985-.010*smoothstep(.2,.75,p[0])-p[1],p[0]-xs(p[2])),zona:p=>p[2]<pz(p[0])&&p[1]>1.05,...F})
  lin(tub,{sd:p=>rmax(.012,(pz(p[0])-p[2])*.95,p[0]-.790,p[2]+1.335),zona:p=>p[1]>1.10&&p[2]<-1.2&&p[2]>-1.68,livelli:[{d:.0022,h:0,s:0},{d:.0006,h:-.0012},{d:0,h:-.006},{d:-.004,h:-.006}],bande:[{},{},{m:3,buio:.35},{m:26,buio:.7},{m:26}]})
  const porte=poligono(tondi([[-1.416,1.7],[-1.408,1.10],[-1.396,.74],[-1.362,.516],[.862,.516],[.888,.570],[.892,1.30],[.892,1.7]],.045))
  lin(tub,{sd:p=>porte(p[2],p[1]),zona:p=>p[0]>.6&&p[1]>.486&&p[2]>-1.60&&p[2]<.98,...F})
  lin(tub,{sd:p=>p[2]+.215,zona:p=>p[0]>.6&&p[1]>.510&&abs(p[2]+.215)<.1,forza:p=>smoothstep(.512,.520,p[1]),...F})
  const sfogo=poligono(tondi([[-1.662,1.092],[-1.622,1.030],[-1.448,1.030],[-1.448,1.092]],.010))
  lin(tub,{sd:p=>sfogo(p[2],p[1]),zona:p=>p[0]>.6&&p[2]<-1.38&&p[2]>-1.74&&p[1]>.98&&p[1]<1.115,asse:[1,0,0],...TT({r:.0035,prof:.030,muro:51,m:67,buio:.6,sfondo:.6})})
  // ---- bed: gaps of the tailgate, lamps on its corners, a black band with the light between them, caps on the rails, then the opening
  const sponda=p=>rmax(.030,p[0]-.782,.858-p[1]);lin(bed,{sd:sponda,zona:p=>p[2]>2.74&&p[1]>.70,...F})
  const fan=poligono(tondi([[.802,.990],[1.10,.990],[1.10,1.360],[.802,1.360]],.014)),lampo=p=>rmax(.014,fan(p[0],p[1]),2.748-p[2]),banda=poligono(doppio([[0,1.302],[.7815,1.302],[.7815,1.360],[0,1.360]]))
  lin(bed,{sd:lampo,zona:p=>p[2]>2.64&&p[1]>.90,...lite?TT({r:.0035,prof:.022,muro:57,m:57,sfondo:.8}):lenteQ({prof:.034})})
  lin(bed,{sd:p=>banda(p[0],p[1]),zona:p=>p[2]>2.74&&p[1]>1.25&&p[1]<1.40&&p[0]<.7775,asse:B,...TT({r:.0022,prof:.0060,muro:2,m:2,buio:.75,sfondo:.95})})
  const larga=liscia(Array.from({length:14},(_,i)=>{const z=1.14+i*.12;return [z,T.X(z,1.372)-.030]}))
  lin(bed,{sd:p=>rmax(.012,p[0]-larga(p[2])+.014,1.077-p[2],1.4075-p[1]),zona:p=>p[1]>1.372,livelli:lite?[{d:.0004,h:0,s:0},{d:0,h:.003},{d:-.004,h:.004,s:0}]:[{d:.0020,h:0,s:0},{d:.0006,h:-.0020},{d:-.0002,h:-.0018},{d:-.0006,h:.0020},{d:-.0050,h:.0050,s:0}],bande:lite?[{},{m:26},{m:26},{m:26}]:[{},{},{m:3,buio:.4},{m:26,buio:.6},{m:26},{m:26}]})
  const maniT=poligono(tondi(doppio([[0,1.214],[.120,1.214],[.132,1.228],[.132,1.264],[.120,1.278],[0,1.278]]),.010));lin(bed,{sd:p=>maniT(p[0],p[1]),zona:p=>p[2]>2.74&&p[1]>1.1&&p[1]<1.295,asse:B,...TT({r:.004,prof:.024,muro:2,m:2,buio:.6,sfondo:.75})})
  const xi=.846,za=1.111,zb=2.836;lin(bed,{sd:p=>rmax(.035,p[0]-xi,za-p[2],p[2]-zb),zona:p=>p[1]>1.392,livelli:[{d:.0030,h:.0040,s:0},{d:.0008,h:.0030},{d:0,h:-.0010},{d:-.0008,h:-.030}],bande:[{},{m:26},{m:26},{m:26},{m:-1}]})
  const zM=[-.342,.758],yM=z=>S.riga(z)+.026
  if(L)for(const z of zM)lin(tub,{sd:conca(z-.002,yM(z)-.003,.108,.0315),zona:p=>p[0]>.6&&abs(p[2]-z)<.19,livelli:[{d:.0025,h:0,s:0},{d:-.0015,h:-.0016,s:.85},{d:-.0110,h:-.0110,s:.75},{d:-.0240,h:-.0175,s:.25}],bande:[{},{},{buio:.85},{buio:.7},{buio:.6}]})
  // ---- glass
  const zB=y=>-.215+.030*(y-1.332),calcio=z=>.085*soffice(.14,.70,z),pinnaC=poligono(tondi([[-2.05,1.05],[.750,1.05],[.832,1.352],[.818,1.812],[.750,2.06],[-2.05,2.06]],.045))
  const nera=(p,a)=>rmax(.02,pinnaC(p[2],p[1]),.032-a[0],.028-a[2],.0025+calcio(p[2])-a[3]),v1=(p,a)=>rmax(.026,.060-a[0],.058-a[2],p[2]-zB(p[1])+.046,.016-a[3]),v2=(p,a)=>rmax(.026,zB(p[1])+.046-p[2],.058-a[2],p[2]-.622,.016+calcio(p[2])-a[3]),v3=(p,a)=>rmax(.022,.654-p[2],pinnaC(p[2],p[1])+.030,.058-a[2],.016+calcio(p[2])-a[3])
  const par=(p,a)=>rmax(.06,a[0]+.038,.042-a[2],.014-a[3]),lun=(p,a)=>rmax(.06,.135-a[1],.118-a[2],.066-a[3]),lato=(p,a)=>p[0]>.3&&a[1]<-.02,intero=cap.copia()
  lin(cap,{sd:nera,zona:(p,a)=>p[0]>.3&&a[1]<-.01,livelli:[{d:.0008,h:0,s:0},{d:0,h:-.0012},{d:-.0006,h:-.0012}],bande:[{},{m:3,buio:.6},{m:2},{m:2}]})
  for(const [v,z0,z1] of [[v1,-9,.15],[v2,-.55,.85],[v3,.50,1.0]])lin(cap,{sd:v,zona:(p,a)=>lato(p,a)&&p[2]>z0&&p[2]<z1,...vetroQ({lite,telaio:2})})
  lin(cap,{sd:par,zona:(p,a)=>p[2]<-.3,...vetroQ({lite,frit:lite?0:.038})});sfuma(cap,par,.0065,.038)
  lin(cap,{sd:lun,zona:(p,a)=>p[2]>.75&&a[1]>-.05,...vetroQ({lite,telaio:51,frit:lite?0:.030})});sfuma(cap,lun,.0065,.030)
  lin(cap,{sd:(p,a)=>rmax(.03,.012-a[0],.010-a[2],p[2]-.885),zona:(p,a)=>p[0]>.3&&p[2]<.95&&a[1]<.02,...F});lin(cap,{sd:p=>p[2]-zB(p[1]),zona:(p,a)=>p[0]>.3&&abs(p[2]-zB(p[1]))<.1&&a[2]>.008,forza:()=>1,...F})
  const xd=z=>S.tetto.tetto.w(z)-.060
  lin(cap,{sd:p=>p[0]-xd(p[2]),zona:(p,a)=>p[1]>1.7&&p[2]>-.68&&p[2]<.90&&a[2]<-.004&&abs(p[0]-xd(p[2]))<.07,forza:p=>smoothstep(-.68,-.60,p[2])*smoothstep(.885,.80,p[2]),livelli:[{d:.0085,h:0,s:0},{d:.0055,h:-.0014},{d:.0048,h:-.0065},{d:-.0048,h:-.0065},{d:-.0055,h:-.0014},{d:-.0085,h:0,s:0}],bande:[{},{},{m:3,buio:.6},{m:40,buio:.55},{m:3,buio:.6},{},{}]})
  const tettuccio=poligono(tondi(doppio([[0,-.440],[.452,-.420],[.462,.560],[0,.572]]),.045)),mezzo=p=>rmax(.030,tettuccio(p[0],p[2]),.012-abs(p[2]-.085))
  lin(cap,{sd:mezzo,zona:(p,a)=>p[1]>1.80&&p[2]>-.50&&p[2]<.62&&p[0]<.52,livelli:lite?[{d:.0010,h:0,s:0},{d:0,h:-.0015},{d:-.0010,h:-.0010}]:[{d:.0052,h:0,s:0},{d:.0040,h:-.0010},{d:.0034,h:-.0040},{d:.0006,h:-.0040},{d:0,h:-.0008},{d:-.0008,h:.0002},{d:-.0060,h:.0006,s:0}],bande:lite?[{},{m:3,buio:.5},{m:2},{m:2}]:[{},{},{m:3,buio:.5},{m:40,buio:.45},{m:3,buio:.5},{m:2},{m:2},{m:2}]})
  filetto(mesh,intero,nera,-.0075,(p,a)=>p[0]>.3&&a[1]<-.01&&a[0]>.046&&a[3]<.052+calcio(p[2])&&p[2]<.798,[[-.002,-.0070],[.0034,-.0064],[.0052,-.0034],[.0052,.0034],[.0034,.0064],[-.002,.0070]],50,{passo:lite?.09:.035})
  // the fuel flap is on the left only; then everything goes into one mesh
  bed.raddoppia();const carico=poligono(tondi([[1.140,1.172],[1.140,1.008],[1.304,1.008],[1.304,1.172]],.030));lin(bed,{sd:p=>carico(p[2],p[1]),zona:p=>p[0]<-.6&&p[2]>1.08&&p[2]<1.37&&p[1]>.95&&p[1]<1.22,...F})
  const Z=(n,f,l)=>L?pezzo(mesh,n,f,l):f(),i0=mesh.idx.length;tub.in(mesh);const i1=mesh.idx.length;cap.in(mesh);const i2=mesh.idx.length;bed.in(mesh,{specchio:false});const i3=mesh.idx.length
  mesh.buio??=[];for(let k=0;k<mesh.count;k++){const z=mesh.pos[3*k+2],y=mesh.pos[3*k+1];if(z>.985&&z<1.115&&y<1.44&&y>.40){const f=smoothstep(.22,.80,abs(mesh.nor[3*k+2]))*(1-smoothstep(1.34,1.43,y));if(f>0)mesh.buio[k]=(mesh.buio[k]??1)*mix(1,.10,f)}}
  if(L){
    stacca(mesh,[i0,i1],'lampF',[57],c=>c[2]<-2.3&&c[1]>.80,{lati:1,guscio:1});stacca(mesh,[i2,i3],'lampR',[57],c=>c[2]>2.5&&c[1]>.9,{lati:1,guscio:1,dir:1})
    stacca(mesh,[i0,i1],'grille',[50,2,67],c=>c[2]<-2.3&&c[1]>.81&&c[1]<1.20&&abs(c[0])<.684,{dietro:m=>m===67?68:3,fondo:.012})
    for(const s of [-1,1]){pezzo(mesh,'lampF',()=>scatola(mesh,s,P.davanti(.815,1.010),[.095,.120,.045]),1);pezzo(mesh,'lampR',()=>scatola(mesh,s,R.dietro(.865,1.175),[.046,.130,.030],.040),1)}
    const st=mesh.segni??=[];for(let k=i2;k<i3;k+=3){const c=[0,1,2].map(q=>(mesh.pos[3*mesh.idx[k]+q]+mesh.pos[3*mesh.idx[k+1]+q]+mesh.pos[3*mesh.idx[k+2]+q])/3);if(!st[k/3]&&c[2]>2.80&&abs(c[0])<.7815&&c[1]>.859)st[k/3]='tailgate'}
    pezzo(mesh,'under',()=>sottocoppa(mesh,S,.62,-2.74,-1.97))
  }
  vaniQ(mesh,S,lite);vaniQ(mesh,T,lite,{xi:.655})
  const lampada=(x,y)=>P.davanti(x,y),culo=(x,y)=>R.dietro(x,y),sg=lite?8:16
  // ---- grille: the chevron of the make as studs on honeycomb, a broad bar with the name
  Z('grille',()=>{
    const yb=1.004,bar=largoA(griglia,yb)-.0005
    due(mesh,lampada,tratto([0,yb],[bar,yb],lite?9:34),[[-.042,-.018],[-.006,-.0325],[.0030,-.0290],[.0062,-.0180],[.0062,.0180],[.0030,.0290],[-.006,.0325],[-.042,.018]],2,-.0060)
    if(L)for(const d of [-.0262,.0262])due(mesh,lampada,tratto([0,yb+d],[bar-.002,yb+d],30),[[-.002,-.0020],[.0014,-.0013],[.0014,.0013],[-.002,.0020]],50,-.0018)
    scritta(mesh,'THORNE',.0350,(u,v)=>alza(lampada(-u,yb+v),.0004),50,{passo:1.25,peso:.10,t:.0036})
    if(L)for(const [r,y] of [[0,.8685],[1,.9055],[0,.9425],[0,1.0655],[1,1.1025],[0,1.1395]])for(let x=r?.0310:0;x<largoA(griglia,y)-.026;x+=.0620)for(const s of x?[-1,1]:[1]){const h=[[-.0165,.0065],[0,-.0065],[.0165,.0065]].map(([a,b])=>alza(lampada(s*x+a,y+b),-.0330)).filter(Boolean);if(h.length===3)sweep(mesh,h,[[-.021,-.0046],[.0010,-.0040],[.0034,-.0014],[.0034,.0014],[.0010,.0040],[-.021,.0046]],50)}
    else for(const y of [.8800,.9240,1.0840,1.1240])due(mesh,lampada,tratto([0,y],[largoA(griglia,y)-.02,y],6),lama(.030,.0060,1),50,-.0330)})
  // ---- lamps: two square projectors one above the other, five short segments of light down the outer edge, amber round the corner
  Z('lampF',()=>{
    for(const s of [-1,1])for(const y of [1.0780,.9500]){const h=lampada(s*.7820,y);if(h)faroG(mesh,[s*.7820,y,h.p[2]+.040],.0365,{lite,sx:1.10})}
    for(let k=0;k<5;k++){const y0=.8860+k*.0500;due(mesh,lampada,tratto([.8850,y0],[.8850,y0+.0425],lite?2:6),[[-.020,-.0078],[-.001,-.0074],[.0022,-.0048],[.0030,0],[.0022,.0048],[-.001,.0074],[-.020,.0078]],10,-.0100)}
    if(L)for(let k=0;k<4;k++)due(mesh,lampada,tratto([.7220,1.0140+.0065*(k-1.5)*2],[.8420,1.0140+.0065*(k-1.5)*2],8),[[-.030,-.0020],[-.012,-.0016],[-.0112,0],[-.012,.0016],[-.030,.0020]],57,0)
    for(let k=0;k<5;k++){const y0=.8900+k*.0490;if(lite)lungo(mesh,P,tratto([-2.640,y0],[-2.640,y0+.0400],1),[[-.016,-.0098],[0,-.0092],[.0026,0],[0,.0092],[-.016,.0098]],13,-.0100)
      else{lungo(mesh,P,tratto([-2.640,y0-.0012],[-2.640,y0+.0412],2),[[-.018,-.0112],[-.0030,-.0112],[-.0030,.0112],[-.018,.0112]],2,-.0100);for(let j=0;j<6;j++)lungo(mesh,P,tratto([-2.6490,y0+.0034+j*.00665],[-2.6310,y0+.0034+j*.00665],3),[[-.0040,-.0027],[-.0004,-.0024],[.0012,-.0013],[.0012,.0013],[-.0004,.0024],[-.0040,.0027]],13,-.0100)}}
    if(L)for(const s of [-1,1])for(let k=0;k<5;k++)for(const d of [.0105,.0320]){const y=.8860+k*.0496+d,path=[...[.9000,.9150,.9300,.9420].map(x=>P.davanti(s*x,y)),...[-2.735,-2.715,-2.695,-2.682].map(z=>P.lato(z,y,s))].filter(Boolean).filter((h,i,a)=>!i||hypot(h.p[0]-a[i-1].p[0],h.p[2]-a[i-1].p[2])>.004).map(h=>alza(h,-.0085))
      if(path.length>3){sweep(mesh,path,[[-.0150,-.0022],[-.0020,-.0020],[-.0014,-.0015],[-.0014,.0015],[-.0020,.0020],[-.0150,.0022]],57,{flip:s<0});sweep(mesh,path,[[-.0016,-.0013],[.0002,-.0010],[.0002,.0010],[-.0016,.0013]],50,{flip:s<0})}}},1)
  // ---- bumper: slats, three cells of light in each pocket with a satin edge, hooks, plate, sensors, ribs of the skid plate
  for(const y of [.576,.609])due(mesh,lampada,tratto([0,y],[largoA(bocca,y),y],lite?6:26),lama(.030,.0065,lite),51,-.0160)
  Z('fog',()=>{for(const s of [-1,1])for(let k=0;k<3;k++){const x=.716+k*.0560,h=lampada(s*x,.660);if(!h)continue;const c=[s*x,.660,h.p[2]+.020];calice(mesh,c,[[.0250,-.020],[.0247,.0005],[.0228,.0030],[.0208,.0008]],51,{seg:lite?12:28,n:4.4});calice(mesh,c,[[.0208,.0008],[.0162,-.0090],[.0122,-.0110]],5,{seg:lite?12:28,n:4.4});calice(mesh,c,[[.0122,-.0110],[.0095,-.0065],[.0050,-.0045],[0,-.0040]],10,{seg:lite?10:20,n:3})}},1)
  sfila(mesh,lampada,[...tratto([.880,.7330],[.700,.7300],lite?5:12),...tratto([.700,.7300],[.6560,.6900],lite?2:4).slice(1),...tratto([.6560,.6900],[.6440,.6350],lite?2:4).slice(1),...tratto([.6440,.6350],[.6660,.5820],lite?2:5).slice(1)],[[-.030,-.0040],[-.004,-.0056],[.0026,-.0034],[.0034,.0010],[-.002,.0044],[-.030,.0040]],50,-.0010,t=>.10+.90*pow(sin(PI*pow(t,1.10)),.62),[0,0,-1])
  Z('towhook',()=>{for(const s of [-1,1]){const h=lampada(s*.467,.451);if(!h)continue;const z=h.p[2],p=[[.422,.06],[.422,.004],[.433,-.022],[.451,-.030],[.469,-.022],[.480,.004],[.480,.06]].map(([y,d])=>({p:[s*.467,y,z+d],n:[s,0,0]}));sweep(mesh,p,tondino(.0120,lite?6:12),16)}},1)
  {const h=lampada(0,.722);Z('plateF',()=>targa(mesh,.722,h.p[2]-.012,-1))}
  due(mesh,lampada,tratto([.594,.4610],[.850,.4635],lite?4:14),lama(.030,.0056,lite),51,-.0090)
  due(mesh,lampada,tratto([.330,.4085],[.900,.4085],lite?6:26),[[-.020,-.0075],[.0040,-.0070],[.0100,-.0040],[.0110,0],[.0085,.0036],[.0020,.0050],[-.020,.0055]],40,.0005)
  if(L){for(const x of [.052,.104,.156,.208])due(mesh,lampada,tratto([x,.4220],[x*1.05,.4960],8),[[-.004,-.0085],[.0012,-.0060],[.0034,-.0030],[.0034,.0030],[.0012,.0060],[-.004,.0085]],50,.0062)
    for(const s of [-1,1])for(const [x,y] of [[.252,.5060],[.262,.4500]]){const h=P.davanti(s*x,y);if(h)calice(mesh,[s*x,y,h.p[2]-.0062],[[.0088,-.003],[.0088,.0010],[.0080,.0036],[.0046,.0046],[.0040,.0030],[0,.0030]],36,{seg:20})}}
  sensori(mesh,P.davanti,-1,[[.335,.752],[.590,.752]],lite)
  // ---- a scoop on the bonnet: a thin blade that rises from the sheet, under its edge a mesh and three amber lamps (wider than two metres: the law wants them)
  {const z0=-2.545,z1=-1.900,x0=.300,e=x=>pow(max(0,1-pow(abs(x)/x0,3.4)),1.25),H=(x,z)=>.050*(1-soffice(.06,1,(z-z0)/(z1-z0)))*e(x),righe=[[.090,-.0125,3],[.020,-.0125,3],[.0030,-.0105,0],[0,-.0060,0],[.0030,-.0015,0],[.0120,0,0],...Array.from({length:lite?5:16},(_,k)=>[null,(k+1)/(lite?5:16),0])],zq=x=>z0+.030*(x/x0)**2+.085*(x/x0)**6
    telo(mesh,lite?14:40,righe.length-1,(u,v)=>{const x=x0*sin(mix(-PI/2,PI/2,u)),r=righe[round(v*(righe.length-1))],zf=zq(x),z=r[0]===null?mix(zf+.012,z1-.10*(x/x0)**2,r[1]):zf+r[0],h=P.sopra(x,z);return [x,(h?.p[1]??1.35)+H(x,max(z,zf))+(r[0]===null?0:r[1]*e(x))+.0008,z]},(u,v)=>righe[min(righe.length-1,floor(v*(righe.length-1))+1)][2]===3||v*(righe.length-1)<1.5?3:0,{verso:p=>[0,1,-.2]})
    telo(mesh,lite?6:16,1,(u,v)=>{const x=.262*(2*u-1),z=zq(x)+.052,h=P.sopra(x,z);return [x,h.p[1]-.002+(H(x,z)-.006*e(x)+.002)*v,z]},67,{verso:[0,0,-1],buio:.7})
    for(const x of [-.120,0,.120]){const z=zq(x)+.026,h=P.sopra(x,z);if(h)occhietto(mesh,[x,h.p[1]+.0165,z-.0050],{lite})}}
  // ---- roof: aerial, brake lamp with two work lamps over the rear window
  Z('aerial',()=>pinna(mesh,Q,.700,{lite}))
  {const y=1.858,d=(a,b,h,m,o)=>due(mesh,Q.dietro,tratto([a,y],[b,y],lite?4:9),[[-.012,-h],[.001,-h+.0012],[.0022,-h+.003],[.0022,h-.003],[.001,h-.0012],[-.012,h]],m,o);d(0,.225,.0215,2,.0020);d(0,.092,.0140,8,.0042);d(.108,.208,.0140,10,.0042)}
  if(L)due(mesh,Q.dietro,tratto([.236,1.437],[.232,1.764],8),[[-.002,-.0090],[.0016,-.0072],[.0016,.0072],[-.002,.0090]],51,-.0040)
  // ---- tail lamps: a line of light down the inner edge, four chevrons one above the other, amber on top, reversing lamp below, the marker on the flank
  Z('lampR',()=>{
    due(mesh,culo,tratto([.8190,1.0080],[.8190,1.3430],lite?6:16),[[-.018,-.0076],[-.0004,-.0072],[.0008,-.0058],[.0012,0],[.0008,.0058],[-.0004,.0072],[-.018,.0076]],9,-.0075)
    for(let k=0;k<4;k++){const y=1.0640+k*.0640;due(mesh,culo,[...tratto([.8420,y-.0110],[.8745,y+.0150],lite?2:6),...tratto([.8745,y+.0150],[.9070,y-.0110],lite?2:6).slice(1)],[[-.020,-.0104],[-.0006,-.0100],[.0010,-.0084],[.0010,-.0030],[.0026,-.0022],[.0026,.0022],[.0010,.0030],[.0010,.0084],[-.0006,.0100],[-.020,.0104]],8,-.0105)}
    if(L)for(let k=0;k<17;k++){const y=1.0330+k*.0172;due(mesh,culo,tratto([.8330,y],[.9240,y],8),[[-.034,-.0012],[-.0010,-.0010],[0,0],[-.0010,.0010],[-.034,.0012]],57,-.0200)}
    due(mesh,culo,tratto([.8420,1.3340],[.9050,1.3340],lite?3:8),[[-.010,-.0070],[.0002,-.0066],[.0012,-.0050],[.0012,.0050],[.0002,.0066],[-.010,.0070]],13,-.0112)
    due(mesh,culo,tratto([.8420,1.0130],[.9050,1.0130],lite?3:8),[[-.012,-.0100],[.0004,-.0095],[.0016,-.0070],[.0016,.0070],[.0004,.0095],[-.012,.0100]],10,-.0112)
    for(const [a,b] of [[1.0300,1.1660],[1.1920,1.3200]])lungo(mesh,R,tratto([2.776,a],[2.776,b],lite?3:8),[[-.010,-.0100],[0,-.0094],[.0014,-.0070],[.0014,.0070],[0,.0094],[-.010,.0100]],7,-.0085)},1)
  // ---- tailgate: the light in the black band, name of the make under it, handle with the camera, the big name
  Z('tailgate',()=>{
    due(mesh,culo,tratto([0,1.3470],[.7760,1.3470],lite?10:34),[[-.010,-.0062],[-.0004,-.0058],[.0008,-.0046],[.0012,0],[.0008,.0046],[-.0004,.0058],[-.010,.0062]],9,-.0040)
    nome(mesh,'THORNE',.0250,culo,0,1.3205,50,{passo:1.30,peso:.105,t:.0032});scritta(mesh,'GRANITE',.0920,(u,v)=>alza(culo(u,1.1050+v),.0004),51,{passo:.78,peso:.098,t:.0046,faccia:50});nome(mesh,'TR',.0560,culo,.655,.9450,50,{passo:.30,peso:.135,t:.0036});nome(mesh,'TWIN TURBO',.0280,culo,-.590,.9300,50,{passo:.38,peso:.135,t:.0034})
    const h=culo(0,1.250);rbox(mesh,[0,1.2560,h.p[2]-.006],[.100,.0125,.0105],51,{e:.35,seg:lite?[10,5]:[24,10]});if(L){calice(mesh,[0,1.2290,h.p[2]-.016],[[.0105,-.004],[.0105,.004],[.0085,.0062],[.0060,.0050]],3,{dir:1,seg:20});calice(mesh,[0,1.2290,h.p[2]-.016],[[.0060,.0050],[.0035,.0066],[0,.0072]],56,{dir:1,seg:16})}})
  // ---- bed with its liner and eyes, rails on its sides, bumper in body colour, steps, flaps, frame, four pipes
  cassoneQ(mesh,{lite,xi,za,zb,asse:ZP,cinta:T.cinta,y:.900,vano:[.120,.156,.466]})
  Z('rail',()=>binari(mesh,{sopra:R.sopra},()=>.905,1.215,2.700,{h:.046,m:51,lite}),1)
  paraurtiG(mesh,{lite,Z,z:2.757});pedaneQ(mesh,{lite,Z,z0:-1.352,z1:.915,x:.935,y:.432});flapQ(mesh,{lite,Z,x:S.track,zA:ZA,zP:ZP,y:.392})
  telaioQ(mesh,{lite,Z,zA:ZA,zP:ZP,R:S.R,z0:-2.54,z1:2.86,y:.500})
  for(const s of [-1,1]){for(const x of [.560,.690])Z('tip',()=>{scaricoQ(mesh,s*x,.532,2.580,2.920,.0500,{lite,sx:1,n:2});tube(mesh,[s*x,.532,2.62],[s*(x*.6+.16),.545,2.20],.0360,42,{seg:sg})},1);tube(mesh,[s*.520,.545,2.24],[s*.300,.470,1.20],.036,42,{seg:sg});tube(mesh,[s*.300,.470,1.20],[s*.300,.440,-1.20],.036,42,{seg:sg});rbox(mesh,[s*.300,.440,.25],[.120,.072,.42],42,{e:.6,ey:.8,seg:lite?[12,6]:[26,12]})}
  // ---- mirrors, handles, names on the flanks, wipers, stickers
  const mir=Z('mirror',()=>specchioQ(mesh,(z,y)=>P.lato(z,y),{z:-1.140,y:1.444,w:.112,h:.122,d:.104,out:.066,su:.136,forte:1.55,lite}),1)
  for(const z of zM)manigliaQ(mesh,(z,y)=>P.lato(z,y),z,yM(z)+.001,{lite,l:.118,h:.0160,fuori:.0275})
  lungo(mesh,P,tratto([-1.6300,1.0610],[-1.4500,1.0610],lite?3:9),lama(.022,.0060,lite),50,-.0080)
  if(L)for(const s of [-1,1])nome(mesh,'TWIN TURBO V8',.0300,(u,v)=>P.lato(-1.080-s*u*1.42,v,s),0,.8060,50,{passo:.36,peso:.150,t:.0026})
  Z('wiperL',()=>tergi(mesh,Q.sopra,[.06,-1.526],[-.66,-1.362],51));Z('wiperR',()=>tergi(mesh,Q.sopra,[.62,-1.372],[-.08,-1.508],51))
  if(L)bollini(mesh,Q.sopra,[-.655,-1.305])
  const wm=ruotaGranite(S,lite),parts=finito(mesh,wm,tutti,lite,{davanti:P.davanti,dietro:R.dietro})
  return {body:mesh,wheel:wm,header:[S.track,S.R,S.R,ZP,ZA,3.040],shapes:{...lite?{}:{parts},...forme(mesh,S,mir,{roof:1.950,lip:1.887,hatch:.96,cowl:-1.56,yCowl:1.378,start:-.70,end:.85}),luogo:[1.328,-.15,.56,-1.07,1.872,.80],tergi:[[.06,1.410,-1.526,-.66,1.368,-1.362],[.62,1.378,-1.372,-.08,1.410,-1.508]]},rim:[.266,.142,8],calipers:1.10}
}
export const spec17={summit:summitSpec,granite:graniteSpec},prove17={ruotaSummit,ruotaGranite}
export const prova17=(S,d)=>lamiereQ(S,d<.8)
