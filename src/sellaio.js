import * as T from 'three'
import {vestiti,pianta,cerchio} from './salotti.js'
import {vani,trame,lampade} from './stoffe.js'

// The driver's compartment on the real roads (cockpit.js): what everything is made of, as a table, and the light that really gets in.
// Every corner knows where the light of the windows comes from and how much of it arrives, past wheel, dash and driver, and what the trim around sends
// back (tools/cabina/luce.mjs follows the rays). So it falls off downwards and to the back, the vents are dark, and black stays black: in a photograph
// exposed for the road the trim shows itself mostly by what it mirrors.
// kind: 0 moulded plastic, 1 leather, 2 suede, 3 brushed metal, 4 wood, 5 carbon, 6 punched grille, 7 knurling, 8 gloss, 9 cloth, 10 rubber, 11 thread
const P=0,L=1,S=2,B=3,W=4,C=5,G=6,K=7,Y=8,Z=9,R=10,F=11
const steel=[.56,.57,.58],satin=[.4,.41,.42],dark=[.17,.175,.18],gold=[.62,.46,.27]
// [colour, kind, mirror at right angles, roughness, metal, repeats of the grain a metre]
const comune={
  0:[[.059,.0578,.0564],L,.045,.5,0,11],1:[[.05,.05,.051],P,.045,.52,0,9],2:[[.052,.050,.048],Z,.03,.92,0,24],3:[[.022,.023,.025],P,.045,.46,0,13],4:[[.045,.046,.048],P,.045,.5,0,10],
  5:[[.012,.013,.014],Y,.045,.1,0,7],6:[steel,B,.6,.3,1,7],7:[[.72,.71,.68],B,.7,.1,1,7],8:[dark,B,.2,.36,1,7],9:[[.03,.031,.033],C,.05,.2,0,7],10:[[.3,.14,.03],Y,.05,.22,0,7],
  11:[[.4,.27,.15],F,.03,.7,0,9],12:[[.4,.27,.15],F,.03,.7,0,9],13:[[.17,.078,.032],W,.045,.24,0,7],14:[[.26,.145,.072],L,.045,.5,0,9.3],15:[[.075,.071,.066],Z,.03,.95,0,26],16:[[.05,.051,.053],G,.05,.45,0,7],
  17:[[.013,.014,.015],R,.035,.7,0,13],19:[[.05,.05,.05],P,.045,.5,0,9],28:[[.8,.1,.02],Y,.05,.3,0,7],29:[satin,K,.4,.34,1,7],30:[[.021,.022,.024],P,.045,.4,0,12],31:[steel,B,.6,.2,1,7],
  32:[[.014,.015,.017],R,.035,.66,0,13],33:[[.24,.06,.02],Y,.05,.2,0,7],34:[[.7,.67,.57],Y,.05,.2,0,7],35:[[.044,.0438,.0445],L,.045,.52,0,8.6],36:[[.05,.051,.053],G,.05,.45,0,7],37:[[.04,.04,.041],L,.045,.5,0,9.3],
  38:[[.01,.011,.012],R,.03,.75,0,13],45:[[.049,.049,.0502],L,.045,.42,0,15],46:[[.053,.053,.0545],L,.045,.46,0,15],47:[[.044,.044,.0455],L,.045,.4,0,15],48:[[.28,.267,.245],F,.03,.72,0,9],49:[[.5,.49,.47],B,.55,.24,1,7],
  50:[[.024,.026,.03],Z,.03,.95,0,30],51:[[.004,.004,.004],R,.02,.95,0,13],52:[[.031,.031,.0324],L,.045,.4,0,15],57:[[.4,.35,.27],F,.03,.72,0,9],58:[gold,B,.6,.24,1,7],59:[[.27,.14,.066],L,.045,.48,0,9.3],
  60:[[.42,.2,.055],Y,.05,.3,0,7],63:[[.016,.017,.019],Y,.045,.16,0,7],64:[[.45,.44,.42],B,.5,.36,1,7],65:[[.125,.062,.029],W,.045,.3,0,7],66:[[.34,.32,.3],G,.4,.36,1,7],67:[[.04,.04,.041],S,.03,.88,0,11.5],
  68:[[.036,.036,.038],L,.045,.52,0,9.3],69:[[.038,.041,.049],Z,.03,.95,0,20],74:[[.01,.022,.1],Y,.05,.16,0,7],75:[[.2,.092,.044],L,.045,.36,0,8.9],76:[[.55,.545,.53],B,.6,.34,1,7],77:[[.5,.02,.01],Y,.05,.25,0,7],
  78:[[.008,.009,.01],R,.03,.8,0,13],79:[[.62,.61,.59],B,.7,.2,1,7],80:[[.054,.0533,.0525],L,.045,.44,0,9]
}
const falco={0:[[.046,.046,.0472],S,.03,.88,0,11],45:[[.048,.048,.0502],L,.045,.42,0,15],48:[[.45,.03,.012],F,.03,.72,0,9],60:[[.34,.02,.008],Y,.05,.3,0,7],64:[[.4,.39,.38],B,.5,.36,1,7]}
const strale={0:[[.2,.093,.043],L,.045,.48,0,11],35:[[.27,.13,.06],L,.045,.5,0,8.6],45:[[.15,.066,.031],L,.045,.44,0,15],46:[[.19,.088,.042],L,.045,.5,0,15],47:[[.11,.048,.024],L,.045,.44,0,15],48:[[.5,.3,.14],F,.03,.72,0,9],
  50:[[.045,.036,.032],Z,.03,.95,0,30],52:[[.085,.036,.017],L,.045,.42,0,15],59:[[.24,.105,.045],L,.045,.48,0,9.3],68:[[.095,.045,.022],L,.045,.52,0,9.3],69:[[.05,.032,.022],Z,.03,.95,0,20]}
// What the later cars are dressed in, by the file of the catalogue (fleet.js); all the rest as in the interior they use.
const felpa=(r,g,b)=>[[r,g,b],Z,.03,.95,0,20],pelle_=(r,g,b,rough=.48,grain=9.3)=>[[r,g,b],L,.045,rough,0,grain],vinile=(r,g,b,rough=.5)=>[[r,g,b],P,.045,rough,0,9],scamosciato=(r,g,b)=>[[r,g,b],S,.03,.88,0,11],filo=(r,g,b)=>[[r,g,b],F,.03,.72,0,9],smalto=(r,g,b)=>[[r,g,b],Y,.045,.24,0,.5],lamiera=(r,g,b)=>[[r,g,b],Y,.045,.24,0,.25],lucido=(c,rough=.14)=>[c,B,.7,rough,1,7],cucita=(r,g,b,rough=.46)=>[[r,g,b],12,.045,rough,0,25]
const guanti=(r,g,b,cucito,k=.6)=>({45:pelle_(r,g,b,.42,15),46:pelle_(r,g,b,.46,15),47:pelle_(r*k,g*k,b*k,.4,15),52:pelle_(r*k,g*k,b*k,.42,15),48:filo(...cucito)})
const vesti={
  // big American cars: brown leather and wood in one, plain cloth in the other
  hauler:{59:felpa(.075,.066,.056),14:felpa(.075,.066,.056),75:felpa(.06,.053,.045),65:vinile(.05,.049,.047,.42),69:felpa(.062,.03,.02),...guanti(.21,.125,.058,[.34,.27,.17])},
  summit:{59:pelle_(.29,.2,.115),14:pelle_(.29,.2,.115),75:pelle_(.22,.15,.085,.4),2:[[.2,.185,.16],Z,.03,.92,0,24],15:[[.19,.175,.15],Z,.03,.95,0,26],69:felpa(.05,.05,.055),...guanti(.085,.04,.022,[.2,.12,.06])},
  // on duty: black vinyl, gray cloth, a dark uniform
  trooper:{35:vinile(.036,.036,.037),0:vinile(.034,.034,.035),59:felpa(.05,.052,.056),14:felpa(.05,.052,.056),75:vinile(.045,.046,.049),65:vinile(.05,.051,.053,.44),58:[satin,B,.4,.34,1,7],69:felpa(.05,.045,.05),...guanti(.022,.022,.023,[.06,.06,.062])},
  // the rally car: suede and carbon, red thread, a racing suit
  rally:{0:scamosciato(.03,.03,.031),35:scamosciato(.034,.034,.036),80:scamosciato(.03,.03,.031),59:scamosciato(.05,.048,.048),14:scamosciato(.05,.048,.048),75:[[.03,.031,.033],C,.05,.2,0,7],65:[[.03,.031,.033],C,.05,.2,0,7],58:[[.4,.03,.02],Y,.05,.2,0,7],60:[[.45,.022,.012],Y,.05,.3,0,7],
    11:filo(.45,.03,.015),12:filo(.45,.03,.015),57:filo(.45,.03,.015),69:felpa(.22,.012,.012),...guanti(.03,.03,.031,[.48,.03,.015])},
  // the electric one: light hide, pale wood, a wheel in two grays
  volta:{0:pelle_(.105,.106,.108,.5,11),67:pelle_(.40,.385,.355,.48),36:pelle_(.038,.040,.043,.44,7.5),33:cucita(.038,.040,.043,.5),3:vinile(.05,.051,.053,.46),9:[[.36,.26,.155],W,.045,.42,0,7],10:[dark,B,.2,.36,1,7],80:pelle_(.030,.031,.033,.38,12),46:pelle_(.13,.068,.034,.46,15),35:pelle_(.075,.076,.078,.55,8.6),59:pelle_(.5,.49,.465,.5),14:pelle_(.40,.385,.355,.48),75:pelle_(.42,.41,.39,.42),68:pelle_(.36,.355,.34,.5),37:pelle_(.3,.295,.285,.5),65:[[.34,.245,.15],W,.045,.42,0,7],1:vinile(.13,.13,.13),4:vinile(.12,.12,.122),
    2:[[.34,.335,.32],Z,.03,.92,0,24],15:[[.32,.315,.3],Z,.03,.95,0,26],58:lucido([.6,.6,.61],.3),60:[[.05,.22,.3],Y,.05,.3,0,7],48:filo(.2,.19,.17),69:felpa(.15,.14,.12),...guanti(.13,.068,.034,[.36,.25,.14])},
  // 1969: brown vinyl, chrome, a rim of wood
  fast69:{67:vinile(.026,.0255,.025,.42),33:cucita(.026,.0255,.025),0:vinile(.03,.029,.028),35:vinile(.034,.033,.032,.44),45:pelle_(.15,.066,.031,.44,15),59:vinile(.17,.075,.034,.4),14:vinile(.17,.075,.034,.4),75:vinile(.13,.056,.026,.36),68:vinile(.05,.028,.018,.42),80:[[.2,.082,.03],W,.045,.18,0,7],64:lucido([.72,.71,.69],.1),76:lucido([.72,.71,.69],.12),58:lucido([.72,.71,.69],.1),69:felpa(.035,.055,.11)},
  // boxy and tough: black with tan hide, rough gloves, a canvas jacket
  ridge:{35:vinile(.055,.055,.054,.56),1:vinile(.078,.077,.074),4:vinile(.078,.077,.074),3:vinile(.026,.026,.027,.5),59:pelle_(.29,.14,.06),2:[[.3,.292,.272],Z,.03,.92,0,24],15:[[.32,.312,.292],P,.045,.6,0,9],69:felpa(.085,.078,.042),...guanti(.24,.135,.055,[.4,.3,.17])},
  // on the job: gray plastic, vinyl that can be hosed down
  plow:{35:vinile(.15,.153,.158,.58),1:vinile(.2,.204,.21,.55),3:vinile(.07,.071,.074,.5),4:vinile(.2,.203,.208),59:vinile(.09,.091,.094,.42),2:[[.2,.198,.19],Z,.03,.92,0,24],15:[[.17,.168,.16],P,.045,.6,0,9],80:vinile(.022,.022,.023,.4),0:vinile(.03,.03,.031),63:[[.02,.021,.022],Y,.045,.3,0,7],69:felpa(.62,.17,.012),...guanti(.33,.2,.085,[.5,.4,.26])},
  // 1950: painted sheet, a rim like ivory, a bench under a striped blanket; the pumper the same in red and black, with a heavy coat
  farm:{35:lamiera(.125,.18,.107),4:lamiera(.125,.18,.107),15:lamiera(.115,.166,.098),1:vinile(.022,.022,.021,.55),3:vinile(.024,.024,.023,.5),34:[[.7,.65,.52],Y,.05,.2,0,7],64:lucido([.72,.71,.69],.12),76:lucido([.72,.71,.69],.14),2:[[.19,.15,.11],Z,.03,.92,0,24],59:pelle_(.085,.04,.021,.5),14:pelle_(.085,.04,.021,.5),80:[[.62,.545,.4],Y,.045,.2,0,7],0:[[.6,.525,.385],Y,.045,.22,0,7],63:[[.03,.03,.029],Y,.045,.2,0,7],69:felpa(.17,.03,.022),...guanti(.36,.235,.115,[.5,.42,.28])},
  fire:{35:lamiera(.25,.0125,.008),4:lamiera(.25,.0125,.008),15:lamiera(.225,.011,.0075),1:vinile(.022,.022,.022,.55),3:vinile(.02,.02,.021,.5),64:lucido([.74,.73,.71],.12),76:lucido([.74,.73,.71],.14),2:[[.15,.125,.1],Z,.03,.92,0,24],59:vinile(.026,.025,.025,.36),14:vinile(.026,.025,.025,.36),80:[[.62,.545,.4],Y,.045,.2,0,7],0:[[.6,.525,.385],Y,.045,.22,0,7],69:felpa(.055,.047,.034),...guanti(.4,.27,.09,[.55,.45,.25])},
  // twelve cylinders: carbon and dark suede, thread and piping in gold
  hyper:{0:scamosciato(.034,.034,.037),80:scamosciato(.03,.03,.033),35:scamosciato(.036,.036,.04),67:scamosciato(.042,.042,.046),59:pelle_(.052,.05,.05,.44),14:pelle_(.052,.05,.05,.44),75:[[.03,.031,.033],C,.05,.18,0,7],65:[[.03,.031,.033],C,.05,.18,0,7],9:[[.03,.031,.033],C,.05,.18,0,7],58:lucido([.72,.55,.24],.24),60:[[.5,.33,.05],Y,.05,.3,0,7],11:filo(.55,.38,.09),12:filo(.55,.38,.09),57:filo(.55,.38,.09),69:felpa(.03,.032,.038),...guanti(.036,.036,.038,[.55,.38,.09])},
  // the open one: light saddle hide under the sky, a thin dark rim
  roadster:{67:pelle_(.078,.017,.013,.42),33:cucita(.074,.016,.012),63:smalto(.014,.0145,.016),0:pelle_(.05,.03,.019,.44,11),80:pelle_(.06,.034,.02,.42,9),35:pelle_(.042,.041,.041,.5,8.6),59:pelle_(.4,.235,.115,.48),14:pelle_(.4,.235,.115,.48),75:pelle_(.07,.038,.022,.42),68:pelle_(.36,.21,.1,.5),37:pelle_(.33,.19,.09,.5),65:smalto(.05,.051,.053),58:lucido([.7,.7,.7],.14),64:lucido([.7,.7,.7],.14),76:lucido([.7,.7,.7],.16),69:felpa(.34,.33,.3),...guanti(.3,.17,.078,[.48,.36,.2])},
  bus:{35:vinile(.15,.156,.148,.55),1:vinile(.2,.208,.197,.52),3:vinile(.075,.078,.075,.5),4:vinile(.19,.198,.187),59:vinile(.06,.066,.062,.4),2:[[.42,.42,.4],P,.045,.5,0,9],15:[[.36,.365,.35],P,.045,.5,0,9],80:vinile(.024,.024,.025,.36),0:vinile(.03,.03,.031),69:felpa(.026,.034,.062),...guanti(.035,.032,.03,[.1,.095,.09])}
}
// What the driver of each car wears (places 70 to 72 of the table, which no trim reads): the cloth of the sleeve (0 jacket, 1 denim, 2 knitted, 3 coat with bright bands,
// 4 uniform, 5 herringbone, 6 checked wool), where its band lies above the wrist (metres), and whether the gloves are open over the knuckles (1). Then colour of band and border.
const panni={1:[[0,0,0,0]],2:[[5,0,0,1]],hauler:[[6,0,0,0],[.012,.011,.011]],summit:[[2,0,0,0]],trooper:[[4,.078,.092,0],[.17,.115,.2],[.02,.02,.021]],rally:[[0,.074,.088,0],[.5,.48,.46],[.5,.48,.46]],volta:[[2,0,0,0]],fast69:[[1,0,0,1],[.45,.2,.05]],
  ridge:[[1,0,0,0],[.33,.25,.12]],plow:[[3,.098,.146,0],[.29,.295,.305],[.3,.4,.022]],bus:[[4,.082,.09,0],[.4,.3,.09],[.4,.3,.09]],farm:[[6,0,0,0],[.012,.011,.011]],fire:[[3,.098,.146,0],[.29,.295,.305],[.3,.4,.022]],roadster:[[2,0,0,1]],
  trillium:[[2,0,0,0]],shale:[[2,0,0,0]],keuka:[[0,0,0,0]],suv:[[2,0,0,0]],crew:[[1,0,0,0],[.45,.2,.05]],wagon:[[2,0,0,0]],berlina:[[5,0,0,0]],breakneck:[[0,.074,.088,0],[.09,.16,.3],[.09,.16,.3]]}
// (borrowed until their own are there: SALON)
for(const [file,from] of Object.entries({trillium:'volta',shale:'volta',keuka:'volta',suv:'summit',crew:'summit',wagon:'summit',berlina:'summit'}))vesti[file]??=vesti[from]
// The table of one interior: two vectors a material, as the program reads them. pelle: leather ordered in the garage (officina.js), w: ordered.
export function tessuti(out,id,trim=0,pelle=null,file=''){
  const all={...comune,...id===1?falco:id===2?strale:{},...vestiti(file)??vesti[file]}
  if(id===1&&!vestiti(file)&&!vesti[file]?.[10])all[10]=all[9] // (the backs of the paddles)
  for(const [k,[c,kind,f0,rough,metal,grain]] of Object.entries(all))out.set([...c,kind,f0,rough,metal,grain],8*k)
  // (26, a pane, has no trim: its place holds the middle line of the rim: half width, height above and below, power)
  const R={bus:.235,plow:.235,ridge:.2,farm:.215,fire:.235}[file]
  out.fill(0,160,184);for(const [k,v] of pianta(file)??[])out.set(v,4*k) // (where a salotto has its panes and lamps, stoffe.js)
  out.set(cerchio(file)??(R?[R,R,R,2]:id===1?[.166,.158,.13,3.52]:id===2?[.178,.178,.178,2]:[.171,.178,.178,2]),8*26)
  {const [a,b=[0,0,0],c=[0,0,0]]=panni[file]??panni[id]??[[0,0,0,0]];out.set([...a,...b,0,...c,0],8*70)}
  if(trim){out.set([.42,.022,.012],8*60);out.set([.3,.012,.008],8*74);out.set([.42,.03,.015],8*48)}
  if(pelle?.w>.5){const q=[pelle.x,pelle.y,pelle.z];for(const k of [59,75,14,35,...id===2?[0,45,68]:[]])out.set(q.map(v=>Math.max(v*(k===35?.62:.7),.02)),8*k)}
  return out
}
// models/abitacolo.bin (tools/cabina/impacca.mjs): named blocks; every channel as the differences from corner to corner.
export async function sciogli(buffer){
  let b=new Uint8Array(buffer)
  if(b[0]===31)b=new Uint8Array(await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  const see=new DataView(b.buffer,b.byteOffset,b.byteLength),word=o=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]),out={}
  if(word(0)!=='ABT1')throw Error('Rebuild models/abitacolo.bin with tools/cabina/impacca.mjs')
  for(let o=4;o<b.length;){const n=see.getUint32(o+4,true);out[word(o)]=b.subarray(o+8,o+8+n);o+=8+n}
  return out
}
// Which corner stands next to corner i among those before it? (impacca.mjs writes the difference from there: next door the light is nearly the same.)
export function vicini(index,n,p=null){
  const out=new Int32Array(n),d=p&&new Float64Array(n).fill(1e9);for(let i=0;i<n;i++)out[i]=i-1
  if(!d)out.fill(-1)
  for(let t=0;t<index.length;t+=3)for(let k=0;k<3;k++){
    const a=index[t+k],b=index[t+(k+1)%3],i=a>b?a:b,j=a>b?b:a;if(i===j)continue
    if(d){const l=(p[3*i]-p[3*j])**2+(p[3*i+1]-p[3*j+1])**2+(p[3*i+2]-p[3*j+2])**2;if(l<d[i]){d[i]=l;out[i]=j}}else if(j>out[i])out[i]=j
  }
  for(let i=0;i<n;i++)if(out[i]<0)out[i]=i-1
  return out
}
// Hands and wheel get more of the light of the windows than was measured (the square of this): black leather in the shade of the dash, at sunset it was
// 10 of 255 and no seam to be seen. The sun itself is not touched by it.
const vivo=1.35,byte=v=>Math.max(-127,Math.min(127,v))
// The hands (tools/cabina/mano.mjs): one right hand closed round the rim, in the frame of the wheel, the left one is its mirror image with a light of its own. Every corner knows
// up to four bones (mani.js moves them), its distance from the seam between back and palm and the way along it (uv, metres), and where it lies across the back (finish.z: 1 over
// the index finger's bone to 4 over the little finger's).
function mani(b){
  const see=new DataView(b.buffer,b.byteOffset,b.byteLength),n=see.getUint32(0,true),count=see.getUint32(4,true);let o=8
  const first=new Uint16Array(count);for(let i=0,top=0;i<count;i++,o++){const v=top-(b[o]<<8|b[o+count]);if(v===top)top++;first[i]=v}
  o+=count;const next=vicini(first,n)
  const planes=k=>{const a=new Uint8Array(n*k);for(let c=0;c<k;c++)for(let i=0;i<n;i++)a[i*k+c]=(i?a[next[i]*k+c]:0)+b[o++];return a}
  const wide=(k,scale)=>{const a=new Float32Array(n*k),m=n*k;for(let c=0,p=o;c<k;c++)for(let i=0;i<n;i++,p++){const z=b[p]<<8|b[p+m];a[i*k+c]=((i?a[next[i]*k+c]:0)+(z>>1^-(z&1)))<<16>>16}o+=2*m;for(let i=0;i<m;i++)a[i]/=scale;return a}
  const p=wide(3,32000),q=planes(2),uv=wide(2,64000),f=planes(3),os=planes(4),pe=planes(4),light=[planes(4),planes(4)],mosse=o<b.length?planes(12):new Uint8Array(12*n),idx=new Uint16Array(2*count),P=new Float32Array(6*n),N=new Int8Array(6*n),U=new Float32Array(4*n),F=new Float32Array(6*n),G=new Int8Array(8*n)
  for(let i=0;i<n;i++)if(f[3*i]===69)uv[2*i+1]*=2 // (a sleeve is longer than the 51 cm these numbers reach: mano.mjs writes half of it)
  for(let i=0;i<count;i++){const v=first[i];idx[i]=v;idx[count+(i%3===1?i+1:i%3===2?i-1:i)]=n+v}
  for(let i=0;i<n;i++){
    let x=(q[2*i]<<24>>24)/127,y=(q[2*i+1]<<24>>24)/127,z=1-Math.abs(x)-Math.abs(y);if(z<0)[x,y]=[(1-Math.abs(y))*(x<0?-1:1),(1-Math.abs(x))*(y<0?-1:1)]
    const l=127/Math.hypot(x,y,z)
    for(let s=0;s<2;s++){const j=i+s*n,k=s?-1:1;P.set([k*p[3*i],p[3*i+1],p[3*i+2]],3*j);N.set([k*x*l,y*l,z*l],3*j);U.set([uv[2*i],uv[2*i+1]],2*j);F.set([f[3*i],f[3*i+1]/63,f[3*i+2]/40],3*j);for(let c=0;c<4;c++)G[4*j+c]=byte((light[s][4*i+c]<<24>>24)*2*vivo)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3,true));g.setAttribute('uv',new T.BufferAttribute(U,2));g.setAttribute('finish',new T.BufferAttribute(F,3));g.setAttribute('luce',new T.BufferAttribute(G,4,true));g.setIndex(new T.BufferAttribute(idx,1))
  // (the ways of the sleeve's corners to the two other postures of the elbow: places, then normals; for the left arm in the mirror)
  {const m=new Int8Array(24*n);for(let i=0;i<12*n;i++){const v=mosse[i]<<24>>24;m[i]=v;m[12*n+i]=i%3?v:-v}for(let j=0;j<3;j++){const a=new Int8Array(8*n);for(let i=0;i<2*n;i++)for(let c=0;c<4;c++)a[4*i+c]=m[12*i+4*j+c];g.setAttribute('mossa'+j,new T.BufferAttribute(a,4,true))}}
  for(const [k,a,norm] of [['ossi',os,false],['pesi',pe,true]]){const all=new Uint8Array(8*n);all.set(a);all.set(a,4*n);g.setAttribute(k,new T.BufferAttribute(all,4,norm))}
  return g
}
// A rim that a hand can close round: 34 mm of hide over the ring (they came with up to 50). Its section shrinks to r metres, the spokes grow after it; tondo: the radius
// of a wheel that is a plain circle (cabina.js).
export function assottiglia(g,id,r,tondo=0){
  const p=g.attributes.position,a=p.array,f=g.attributes.finish.array,n=p.count,N=48,sum=new Float64Array(N),cnt=new Float64Array(N)
  const mid=(x,y)=>{const l=Math.hypot(x,y)||1,u=x/l,v=y/l,q=tondo?[tondo,tondo,2]:id===1?[.166,v<0?.13:.158,3.52]:id===2?[.178,.178,2]:[.171,.178,2];return [(Math.abs(u/q[0])**q[2]+Math.abs(v/q[1])**q[2])**(-1/q[2]),tondo?0:(id===1?.002:id===2?-.006:-.003)*v,l,u,v]}
  const bin=(u,v)=>(Math.floor((Math.atan2(v,u)/(2*Math.PI)+1)*N)+N)%N
  for(let i=0;i<n;i++){const [R,z,l,u,v]=mid(a[3*i],a[3*i+1]),d=Math.hypot(l-R,a[3*i+2]-z);if((f[3*i]===80||f[3*i]===0)&&d>.008&&d<.031){const k=bin(u,v);sum[k]+=d;cnt[k]++}}
  const all=sum.reduce((s,x)=>s+x,0)/Math.max(1,cnt.reduce((s,x)=>s+x,0));if(!(all>r+.0015))return g
  for(let i=0;i<n;i++){
    const [R,z,l,u,v]=mid(a[3*i],a[3*i+1]),x=l-R,w=a[3*i+2]-z,d=Math.hypot(x,w);if(d>.075||d<1e-5)continue
    const k=bin(u,v),was=cnt[k]>3?sum[k]/cnt[k]:all;let to=d<was?d*r/was:r+(d-was)*(.075-r)/(.075-was);if(f[3*i]===80&&Math.abs(d-was)<.004)to=r+(to-r)*.25
    const q=to/d,m=(R+x*q)/l;a[3*i]*=m;a[3*i+1]*=m;a[3*i+2]=z+w*q
  }
  p.needsUpdate=true;return g
}
// Gives every corner of the three interiors (or of a cab of cabina.js: its file) its light. Without the data: a plain guess from the way the corner looks.
export function illumina(models,dati,file=''){
  const hands=!file&&dati?.MANO&&mani(dati.MANO)
  models.forEach((m,i)=>{
    if(!file&&m.gloves){m.gloves.dispose();m.gloves=hands||null} // (without its data there is no hand)
    let q=dati?.[file?(file+' ').slice(0,4):'LUX'+i],from=0
    const n=q?.length/4;if(q&&n!==m.cabin.attributes.position.count+m.wheel.attributes.position.count)q=null // (another shape than the one that was measured)
    for(const k of ['cabin','wheel','gloves']){
      const g=m[k];if(!g||g.attributes.luce)continue
      const count=g.attributes.position.count,own=new Int8Array(4*count)
      if(q&&k!=='gloves'){
        const next=vicini(g.index.array,count,g.attributes.position.array)
        for(let c=0;c<4;c++)for(let j=0,o=c*n+from,s=c<3?1:2;j<count;j++)own[4*j+c]=(j?own[4*next[j]+c]:0)+(q[o+j]<<s) // (steps of two and of four)
        from+=count
        if(k==='wheel')for(let j=0;j<4*count;j++)own[j]=byte(own[j]*vivo)
      }else{
        const a=g.attributes.normal,f=g.attributes.finish
        for(let j=0;j<count;j++){const v=127*Math.sqrt(Math.max(.03,.13+.13*a.getY(j)-.08*a.getZ(j)));own.set([.3*v*a.getX(j),.75*v,-.55*v,127*Math.sqrt(.012*f.getY(j))],4*j)}
      }
      g.setAttribute('luce',new T.BufferAttribute(own,4,true))
    }
  })
}
export const interno=/*glsl*/`
  uniform vec4 stoffe[162];
  ${vani}
  #ifdef MANO
  #define CUPO .08 // between two fingers it is dark
  #else
  #define CUPO .5
  #endif
  varying vec4 giorno; // where the light of the windows comes from (car's frame) times how much of it; what the trim around sends back
  // Mirror of a dielectric or a metal at the angle c, softer where the surface is rough.
  vec3 specchia(vec3 f,float rough,float c){return f+(max(vec3(1.-rough),f)-f)*fifth(1.-c);}
  vec3 cubo(vec3 R,float rough){
    #ifdef RICCO
    R=scorre(R);
    #endif
    return textureLod(probe,R,max(0.,log2(float(textureSize(probe,0).x))-5.8+5.2*sqrt(rough))).rgb;
  }
  // Thread: x how deep in the fold, y how much of it is thread. d metres across the seam, l along it, px: a point of the picture there.
  vec2 cucitura(float d,float l,float px,bool croce){
    float fold=exp(-d*d/(4.9e-7+px*px)),row=croce?0.:abs(abs(d)-.0046),cell=.0047;
    if(croce)l-=clamp(d/.0056,-.5,.5)*.0026;
    float dash=1.-smoothstep(-px,px,abs(fract(l/cell)-.5)*cell-(croce?.00062:.0015)),wide=croce?1.-smoothstep(-px,px,abs(d)-.0028):1.-smoothstep(-px,px,row-.00042);
    return vec2(fold,mix(dash*wide,wide*(croce?.26:.62),smoothstep(.0011,.0024,px)));
  }
  #ifdef MANO
  // The hide of a glove: cut from the block, not unrolled. Its grain lies in the shape it was made in (localPos, nb) and turns with the bones (gira).
  varying vec4 gira;
  varying vec3 nb;
  varying float riga;
  uniform mat4 modelMatrix;
  vec3 torci(vec3 p,vec4 q){return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
  void guanto(int m,inout vec3 N,inout vec3 base,inout float rough,inout float force,vec3 lungoX,vec3 lungoY,vec2 orlo,vec2 costa,float px){
    force=0.;
    vec3 k=nb*nb;k*=k;k/=k.x+k.y+k.z;
    vec3 q=localPos*24.,w=localPos*5.1+.37;
    vec4 a=texture2D(hideMap,q.zy,-.5),b=texture2D(hideMap,q.xz,-.5),c=texture2D(hideMap,q.xy,-.5),d=texture2D(hideMap,w.yz,-.6),e=texture2D(hideMap,w.zx,-.6),f=texture2D(hideMap,w.yx,-.6);
    vec3 poro=k.x*vec3(0.,a.g-.5,a.r-.5)+k.y*vec3(b.r-.5,0.,b.g-.5)+k.z*vec3(c.r-.5,c.g-.5,0.);
    vec3 piega=k.x*vec3(0.,d.r-.5,d.g-.5)+k.y*vec3(e.g-.5,0.,e.r-.5)+k.z*vec3(f.g-.5,f.r-.5,0.);
    float alto=dot(k,vec3(a.b,b.b,c.b))-.742,pelo=dot(k,vec3(a.a,b.a,c.a))-.5,logoro=dot(k,vec3(d.a,e.a,f.a))-.5;
    N=safeNorm(N+mat3(modelMatrix)*torci(poro*.42+piega*.16,gira));
    base*=1.+.7*alto+.25*pelo+.22*logoro;
    rough=clamp(rough-.2*alto+.10*logoro-(m==45?.03:.0),.06,1.);
    float chiaro=1./(1.+sq(px/.0007)),s=st.x,t=abs(s),filo=0.;
    if(t<.006){ // back and palm meet: a groove, both hides round beside it, a row of stitches on each
      vec3 via=lungoX*orlo.x+lungoY*orlo.y;via*=inversesqrt(max(1.e-20,dot(via,via)));
      float g=exp(-sq(s/.00055)),h=(t-.0014)/.0007,o=exp(-h*h);
      N=safeNorm(N-via*(1.5*s/.00055*g-.6*sign(s)*h*o)*chiaro);
      base*=1.-.7*g*chiaro;
      float dash=1.-smoothstep(-px,px,abs(fract(st.y/.0031)-.5)*.0031-.00105),riga2=1.-smoothstep(-px,px,abs(t-.0025)-.0002);
      filo=mix(dash*riga2,riga2*.66,smoothstep(.0008,.002,px));
    }
    if(m==45&&riga>1.12&&riga<3.88&&s>.0055&&st.y>.010&&st.y<.058){ // three raised lines between the bones of the back
      float z=(fract(riga)-.5)*.0205,l=smoothstep(.010,.014,st.y)*(1.-smoothstep(.052,.058,st.y)),h=z/.0009;
      vec3 via=lungoX*costa.x+lungoY*costa.y;via*=inversesqrt(max(1.e-20,dot(via,via)));
      N=safeNorm(N+via*1.25*h*exp(-h*h)*l*chiaro);
      float dash=1.-smoothstep(-px,px,abs(fract(st.y/.0031)-.5)*.0031-.00105),riga2=1.-smoothstep(-px,px,abs(abs(z)-.0019)-.0002);
      filo=max(filo,mix(dash*riga2,riga2*.66,smoothstep(.0008,.002,px))*step(.3,l));
    }
    if(m==46&&s<-.003){ // inside a joint the hide lies in two or three small folds; riga says how far away the crease is (1: there, a tenth a millimetre)
      float z=(riga-1.)*.01+.0011*logoro+.0006*sin(st.x*900.),forte=smoothstep(.003,.0055,t)*chiaro;
      if(abs(z)<.008){
        vec3 via=lungoX*costa.x+lungoY*costa.y;via*=inversesqrt(max(1.e-20,dot(via,via)));
        vec3 h=vec3(z,z-.0033,z+.0030)/vec3(.0010,.0009,.0008),g=exp(-h*h)*vec3(1.,.7,.55);
        N=safeNorm(N-via*dot(h,g)*1.2*forte);
        base*=1.-.45*min(1.,g.x+g.y+g.z)*forte;rough=min(1.,rough+.12*(g.x+g.y+g.z)*forte);
      }
    }
    base=mix(base,stoffe[96].rgb,filo);rough=mix(rough,.7,filo);
    if(stoffe[140].w>.5&&m==45){ // a driving glove: the knuckles are free, and an oval on the back of the hand
      vec3 v=vec3(abs(localPos.x),localPos.yz),z=vec3(-.083,.470,-.879),a0=v-vec3(.2105,.0371,-.0172),a1=v-vec3(.2082,.0181,-.0322),a2=v-vec3(.2054,-.0044,-.0342),a3=v-vec3(.2019,-.0257,-.0339),a4=v-vec3(.2215,-.0050,.0105);
      a4-=z*clamp(dot(a4,z),-.008,.008);
      vec4 l=vec4(length(a0)-.0076,length(a1)-.0078,length(a2)-.0074,length(a3)-.0066);float e=length(a4)-.0115,d=min(min(min(l.x,l.y),min(l.z,l.w)),e);
      if(d<.0045){
        vec3 via=d==l.x?a0:d==l.y?a1:d==l.z?a2:d==l.w?a3:a4;via=localPos.x<0.?vec3(-via.x,via.yz):via;via=mat3(modelMatrix)*torci(via,gira);via=safeNorm(via-N*dot(via,N));
        float dentro=1.-smoothstep(-px*.6,px*.6,d),orlo2=(d-.0007)/.0008;
        N=safeNorm(N+via*(-.9*orlo2*exp(-orlo2*orlo2)*step(0.,d)+.35*dentro*smoothstep(-.004,0.,d)));
        // skin: a little redder where it is stretched over the bone, dark under the edge of the hide
        vec3 pelle=vec3(.47,.235,.145)*(1.+.35*alto+.3*logoro)*mix(vec3(1.),vec3(1.06,.86,.82),smoothstep(-.001,-.006,d));
        base=mix(base,pelle*mix(.3,1.,smoothstep(0.,-.0021,d)),dentro);rough=mix(rough,.52,dentro);
        base*=1.-.5*exp(-sq((d-.0016)/.0004))*chiaro;
        base=mix(base,stoffe[96].rgb,(1.-dentro)*chiaro*.55*(1.-smoothstep(-px,px,abs(d-.0027)-.0002)));
      }
    }
  }
  // The sleeve: st is its cloth laid flat, metres round the arm (.27 in all) and up from the wrist; passo: how much of it one point of the picture covers.
  // → slope of the cloth round the arm and along it
  vec2 manica(inout vec3 base,inout float rough,inout float f0,inout float force,float passo){
    vec4 A=stoffe[140];int tipo=int(A.x+.5);vec2 p=st,sl=vec2(0.);force=0.;
    vec3 banda=stoffe[141].rgb,bordo=stoffe[142].rgb;
    float pelo=texture2D(hideMap,p*9.).a-.5,largo=texture2D(hideMap,p*vec2(3.7,1.9)+.2).a-.5;
    if(tipo==2){ // knitted: columns of small v, a cuff in ribs
      vec2 c=vec2(p.x/.0045,p.y/.0036);float x=fract(c.x)-.5,ax=abs(x),y=fract(c.y+1.25*ax)-.5,f=1.-smoothstep(.3,.75,passo/.0036),polso=1.-smoothstep(.092,.095,p.y);
      sl=vec2((-(ax-.25)*2.6-y*1.1)*sign(x),-1.5*y)*f;
      base*=mix(.74,1.12-.62*smoothstep(.22,.5,abs(y))-.42*smoothstep(.13,.25,abs(ax-.25)),f)*(1.+.3*pelo+.2*largo);
      float g=p.x*6.2831853/.0075,k=polso*(1.-smoothstep(.3,.8,passo/.0075));sl.x-=.75*sin(g)*k;base*=1.-k*.32*(1.-cos(g))*.5;
      rough=.97;
    }else{
      // twill: ridges that run aslant over the cloth
      float denso=tipo==1?880.:tipo==3?520.:tipo==5?600.:tipo==6?760.:1100.,q=tipo==5?(p.y+abs(fract(p.x/.0135)-.5)*.027)*denso:(p.x+p.y*.82)*denso,f=1.-smoothstep(.22,.6,passo*denso),o=sin(q*6.2831853);
      sl=(tipo==5?vec2(fract(p.x/.0135)<.5?-1.:1.,1.):vec2(1.,.82))*cos(q*6.2831853)*(tipo==3||tipo==6?.13:tipo==0?.18:.3)*f*mix(.4,1.,smoothstep(.00022,.0006,passo));
      if(tipo==1){base*=1.+.42*o*f+.9*max(0.,largo)+.35*pelo;base+=.012*max(0.,o)*f;} // (the white weft shows between the blue, and the cloth is worn pale on its folds)
      else if(tipo==5)base*=1.+.55*o*f+.5*pelo+.2*largo;
      else base*=1.+(tipo==6?.07:.12)*o*f+.24*pelo+.16*largo;
      if(tipo==6){ // two inches of red, two of black
        vec2 e=abs(fract(p/.0675)-.5)-.25;float w=passo/.0675+.004;e=smoothstep(-w,w,e);
        base=mix(base,banda*(1.+.4*pelo),(e.x+e.y)*.5);
      }
      // where it is sewn together: on the outside of the arm, and round the hem
      float d=p.x-.0165,w=passo*.7+.0003,h=d/.0011,su=p.y-.0508;
      sl.x+=1.1*h*exp(-h*h);base*=1.-.45*exp(-sq(d/(.0006+passo)));
      float trama=smoothstep(.0009,.0022,passo),r1=1.-smoothstep(-w,w,abs(d-.0026)-.00025),r2=1.-smoothstep(-w,w,abs(d-.0084)-.00025),r3=1.-smoothstep(-w,w,abs(su)-.00025);
      float l1=1.-smoothstep(-w,w,abs(fract(p.y/.0034)-.5)*.0034-.00115),l2=1.-smoothstep(-w,w,abs(fract(p.x/.0034)-.5)*.0034-.00115);
      float punti=max(max(r1,tipo==1?r2:0.)*mix(l1,.6,trama),r3*mix(l2,.6,trama));
      base=mix(base,tipo==1?banda:base*2.1+.012,punti*(tipo==3?.0:.9));
      if(A.z>0.){ // a band, and its border
        float a=smoothstep(-w,w,p.y-A.y)*smoothstep(-w,w,A.z-p.y),b=tipo==3?smoothstep(-w,w,p.y-A.y+.013)*smoothstep(-w,w,A.z+.013-p.y):0.;
        float a2=tipo==3?smoothstep(-w,w,p.y-A.y-.125)*smoothstep(-w,w,A.z+.125-p.y):0.,b2=tipo==3?smoothstep(-w,w,p.y-A.y-.112)*smoothstep(-w,w,A.z+.138-p.y):0.;
        a=max(a,a2);b=max(b,b2);
        base=mix(mix(base,bordo*(1.+.2*pelo),b),banda*(1.+.18*pelo),a);
        if(tipo==3){vec2 g=abs(fract(mat2(.7071,-.7071,.7071,.7071)*p/.0024)-.5);base*=1.-a*.22*smoothstep(.36,.46,max(g.x,g.y))*(1.-smoothstep(.3,.8,passo/.0024));sl*=1.-.8*a;rough=mix(rough,.5,a);f0=mix(f0,.08,a);
          float z=min(abs(p.y-A.y),abs(p.y-A.z));z=min(z,min(abs(p.y-A.y-.125),abs(p.y-A.z-.125)));base*=1.-.35*exp(-sq(z/(.0008+passo)))*max(a,b);}
      }
    }
    return sl;
  }
  #endif
  void main(){
    float punto=.7*length(fwidth(ray));
    int m=surface;
    if(m>=40&&m<=44)m=m<42?4:3;
    if(m==53)m=22;
    vec3 V=-safeNorm(ray),N=safeNorm(worldNormal);
    if(dot(V,N)<0.)N=-N;
    vec3 R=reflect(-V,N);
    float nv=sat(dot(V,N)),fr=fifth(1.-nv);
    bool mia=stoffe[40].x>.5,vetroso=mia&&(m==20||m==21); // (a salotto; its screens are black glass like the rest of it, and shine from behind)
    if(!vetroso&&(m==20||m==21)){
      vec3 screen=m==20?texture2D(instruments,st,-.39).rgb:texture2D(navigation,st,-.26).rgb;
      // Painted in screen values: taken as light, black dials turned slate.
      screen=pow(screen,vec3(2.2))*(m==21?1.3:1.25);
      if(m==21){
        // By day a screen is a weak lamp beside the road. In winter the woods on the map are white.
        float hell=dot(screen,vec3(.2126,.7152,.0722)),verde=smoothstep(.02,.12,screen.g-max(screen.r,screen.b*1.06));
        screen=mix(mix(vec3(hell),screen,.56),(.2+hell*1.5)*vec3(.74,.82,.92),verde*snowCover)*mix(.56,1.,max(under,.6*dusk));
      }
      gl_FragColor=vec4(instrumentGlass(screen,m,V,N,fr),segno);
      return;
    }
    if(m==22){
      float a=texture2D(engraving,st,-.413).r;
      vec2 key=floor(st*8.);
      bool badge=key.y==7.&&key.x<5.;
      float edge=clamp(.61*fwidth(a),.078,.257),threshold=badge?.336:.263,ink=smoothstep(threshold-edge,threshold+edge,a);
      if(ink<.081)discard;
      vec3 letters=surface==53?vec3(.749,.716,.652)*(.59+.41*occ):mix(vec3(.851,.868,.866),vec3(.981,.846,.658),under*.67);
      if(modelID>1.5)letters=vec3(.881,.758,.519);
      if(badge&&surface==22)letters*=key.x==4.?.492:.817;
      if(all(equal(key,vec2(3.))))letters=vec3(1.,.254,.147);
      gl_FragColor=vec4(letters*(.79+.209*occ)*ink*mix(.45,1.,max(under,dusk)),segno);
      return;
    }
    if(m>=54&&m<=56){gl_FragColor=vec4(instrumentGlass(supplementary(m),m,V,N,fr),segno);return;}
    if(m==23){gl_FragColor=vec4(shiftStrip(),segno);return;}
    if(m==24||m==25){gl_FragColor=vec4(rear(m==25,V,N),.02);return;} // (.02: a mirror, for the resolve, reconstruct.js)
    if(m==39){gl_FragColor=vec4(.58,.972,.643,segno);return;}
    if(m==61||m==62){gl_FragColor=vec4((m==62?vec3(1.,.199,.068):modelID>1.5?vec3(.954,.86,.682):vec3(.939,.923,.852))*(.5+.2*nv),segno);return;}
    if(m>=70&&m<=73){
      float state=m==70?brakeIndicators.x:m==71?brakeIndicators.y:m==72?brakeIndicators.z:rainRate,led=smoothstep(.025,.324,state);
      vec3 lens=m==73?vec3(.373,.84,1.):m==72?vec3(1.,.181,.065):vec3(1.,.621,.165);
      vec2 p=abs(st-.5);
      float rim=smoothstep(.271,.502,length(vec2(max(0.,p.x-.395)*4.2,p.y))),line=1.-smoothstep(.012,.188,abs(st.y-.755));
      gl_FragColor=vec4(vec3(.01,.011,.012)+lens*(.027+led*.834)*(1.-.42*rim)+.083*fr+(.02+.124*led)*line,segno);
      return;
    }
    if(m==18){ // outside the windscreen the car wears its real lacquer
      vec4 bagnato=texture2D(beads,(localPos.xz+localPos.y*vec2(.287,-.468))*1.693);
      float drip=bagnato.b*max(damp,rainRate);
      vec3 A=safeNorm(cross(N,abs(N.y)<.8?vec3(0,1,0):vec3(1,0,0)));
      N=safeNorm(N+(A*(bagnato.r-.5)+cross(N,A)*(bagnato.g-.5))*drip*.72);R=reflect(-V,N);
      vec3 turnX=dFdx(R),turnY=dFdy(R);
      vec3 wing=cofano(worldPos,V,N,pow(max(paintRGB,vec3(.02)),vec3(2.2)),sunlight,mix(.25,1.,occ),sqrt(max(dot(turnX,turnX),dot(turnY,turnY))));
      gl_FragColor=vec4(max(wing*(1.-(.14+.237*bagnato.a)*smoothstep(.237,.91,bent)),vec3(.002)),segno);
      return;
    }
    vec4 tinta=vetroso?vec4(.0045,.0045,.005,8.):stoffe[2*m],modo=vetroso?vec4(.044,.05,0.,7.):stoffe[2*m+1];
    int kind=int(tinta.w+.5);
    if(kind==17){gl_FragColor=vec4(tinta.rgb*mix(.10,.95,max(under,.6*dusk)),segno);return;}
    vec3 base=tinta.rgb,trimPos=carInverse*ray+cabinEye;
    #ifdef MANO
    vec3 lungoX=cross(dFdy(ray),N),lungoY=cross(N,dFdx(ray));
    vec2 orlo=vec2(dFdx(st.x),dFdy(st.x)),alto2=vec2(dFdx(st.y),dFdy(st.y)),costa=vec2(dFdx(riga),dFdy(riga));
    #endif
    float f0=modo.x,rough=modo.y,metal=modo.z,force=kind==1||kind==12||kind==16?.42:kind==2?.24:kind==9?.5:kind==0?.26:kind==10?.2:.0;
    // Leather, wood, carbon and cloth are developed in metres by the modeller, the rest is cut from the block.
    vec2 p=kind==1||kind==2||kind==4||kind==5||kind==9||kind>=12?st:localPos.xy+localPos.z*vec2(.462,.836);
    vec4 grana=texture2D(hideMap,p*modo.w,-.3);
    float pelo=grana.a-.5,alto=grana.b-.742;
    vec3 Ng=N;
    #ifdef MANO
    if(m==45||m==46)guanto(m,N,base,rough,force,lungoX,lungoY,orlo,costa,punto);
    else if(m==69){
      vec3 giroU=lungoX*orlo.x+lungoY*orlo.y,suV=lungoX*alto2.x+lungoY*alto2.y;
      vec2 sl=manica(base,rough,f0,force,max(max(abs(orlo.x),abs(orlo.y)),max(abs(alto2.x),abs(alto2.y))));
      N=safeNorm(N-(giroU*sl.x+suV*sl.y)*inversesqrt(max(1.e-19,max(dot(giroU,giroU),dot(suV,suV)))));
    }
    R=reflect(-V,N);nv=sat(dot(V,N));
    #endif
    if(force>0.){
      // Tangents from the picture itself. Pores, and over them the slow creases of a hide that has been sat on.
      vec4 pieghe=texture2D(hideMap,p.yx*modo.w*.19+.37,-.6);
      vec3 rx=cross(dFdy(ray),N),ry=cross(N,dFdx(ray));
      vec2 dx=dFdx(p),dy=dFdy(p);
      vec3 tanU=rx*dx.x+ry*dy.x,tanV=rx*dx.y+ry*dy.y;
      float unit=inversesqrt(max(1.e-19,max(dot(tanU,tanU),dot(tanV,tanV))));
      // (a light hide shows every cell of its grain as a crack, as if it were old varnish: finer there, and half as deep)
      float liscia=kind==1?smoothstep(.035,.11,dot(tinta.rgb,vec3(.3,.6,.1))):0.;
      if(liscia>0.){grana=mix(grana,texture2D(hideMap,p*modo.w*2.6,.45),liscia);pelo=grana.a-.5;alto=grana.b-.742;}
      vec2 slope=((grana.rg-.5)+(kind==1?.2:.1)*(pieghe.rg-.5))*force*(1.-.5*liscia);
      N=safeNorm(N+(tanU*slope.x+tanV*slope.y)*unit);
      R=reflect(-V,N);nv=sat(dot(V,N));
      base*=1.+(kind==1?.8-.6*liscia:.5)*alto+(.3-.15*liscia)*pelo;
      rough=clamp(rough-.2*alto+.05*(pieghe.a-.5),.06,1.);
    }
    if((m==80||m==35)&&(kind==1||kind==2)){ // (hide and suede; a rim of wood or plastic has no seam)
      float d=1.,l=0.;vec3 across=vec3(0.);bool croce=m==80;
      if(croce){
        // The hide of the rim is drawn together on the side of the hub. Its middle line: half axes and power (tessuti writes them).
        vec4 q=stoffe[52];vec2 u=safeNorm(vec3(localPos.xy,0.)).xy;
        float r=pow(pow(abs(u.x)/q.x,q.w)+pow(abs(u.y)/(u.y<0.?q.z:q.y),q.w),-1./q.w),inner=r-length(localPos.xy);
        d=(atan(localPos.z,inner)-.72)*length(vec2(inner,localPos.z));l=atan(u.y,u.x)*r;
      }else if(dot(carInverse*Ng,vec3(0.,1.,0.))>.6&&abs(trimPos.x)<.7){
        float t=trimPos.x*1.25;d=trimPos.z+.700+.035*(1.-t*t);l=trimPos.x;across=vec3(0.,0.,1.)*carInverse;
      }
      if(abs(d)<.012){
        vec2 c=cucitura(d,l,punto,croce);
        N=safeNorm(N-across*sign(d)*.5*exp(-abs(d)/.0021));R=reflect(-V,N);nv=sat(dot(V,N));
        base=mix(base*(1.-.72*c.x),stoffe[96].rgb,c.y);rough=mix(rough,.7,c.y);
      }
    }
    if(kind==4){
      // Fibres follow the figure of the walnut, with latewood bands under a clear coat.
      vec2 figure=textureLod(fields,p*vec2(1.37,1.94),3.7).rg-.5,flow=p+vec2(.036*figure.x,.0136*figure.y+.0114*figure.x),ribbon=texture2D(fields,flow*vec2(1.088,13.3)).ba-.5;
      float phase=flow.y*198.+.754*ribbon.x+1.41*figure.y+1.227*figure.x,band=mix(.22,1.-smoothstep(.032,.197,abs(fract(phase)-.5)),1.-smoothstep(.151,.493,fwidth(phase)));
      float tone=1.+dot(figure,vec2(.849,.537))+dot(ribbon,vec2(.554,.399))+.32*(texture2D(hideMap,flow*vec2(.748,5.86)).a-.5)-(.141+.167*ribbon.y)*band;
      base*=clamp(tone,.35,1.7);base.gb*=1.+.107*figure.x-.084*band;
    }else if(kind==5){
      vec2 uv=mat2(.806,-.592,.592,.806)*p*396.,q=fract(uv);
      float across=mod(floor(uv.x)+floor(uv.y),4.),woven=sin((across<2.?q.x:q.y)*3.14159),focus=1.-smoothstep(.3,.9,length(fwidth(uv)));
      base*=mix(.9,(across<2.?.5:1.5)*(.72+.28*woven),focus);
    }else if(kind==6){
      vec2 g=st*(m==66?vec2(22.,20.):vec2(23.,20.));
      float focus=1.-smoothstep(.243,.682,max(length(dFdx(g)),length(dFdy(g))));
      g.x+=mod(floor(g.y),2.)*.5;
      float gap=mix(.309,1.-smoothstep(.194,.422,length(abs(fract(g)-.5))),focus);
      base*=1.-gap*.95;f0*=1.-gap*.96;
    }else if(kind==7){
      vec2 cut=abs(fract(vec2(p.x+p.y,p.x-p.y)*307.)-.5);
      base*=.7+.5*smoothstep(.02,.337,min(cut.x,cut.y));
    }else if(kind==3){
      float ordinate=p.y+.049*abs(p.x)+p.x*p.x*.187,line=texture2D(hideMap,vec2(p.x*.93,ordinate*31.),-.5).a+.5*texture2D(hideMap,vec2(p.x*2.1+.3,ordinate*11.),-.5).a-.75;
      base*=1.+.16*line;rough=clamp(rough+.12*line,.06,1.);
    }else if(kind==8){
      // Gloss shows every finger that has touched it, and the dust of the last week.
      // (Painted sheet, grain below one, is wiped clean: on a whole dashboard the marks looked like the skin of a snake.)
      float mano=texture2D(hideMap,p*1.7+.21).a,dita=step(1.,modo.w);
      rough=clamp(rough+.06*dita*smoothstep(.42,.8,mano),.04,1.); // (.16 and a hard edge were camouflage in the full sun of an open car)
      base+=.012*dita*smoothstep(.7,.82,texture2D(hideMap,p*31.).a);
      if(modo.w<.3){
        // The sheet of 1950 (cabina.js, antica): it was never quite flat, and on top the sun has bleached it (st.y). Where it is touched every day (st.x) the shine goes
        // first, then the paint down to the primer, at the very edge that as well. Everywhere the hairlines of keys, rings and tools; the red one is polished every week.
        vec2 q2=vec2(localPos.x+localPos.z,localPos.y-localPos.z);
        vec4 onda=texture2D(fields,q2*.61),z=texture2D(hideMap,q2*2.3+.4),w=texture2D(hideMap,q2*7.9);
        vec3 q=carInverse*N,u=safeNorm(cross(q,abs(q.x)<.7?vec3(1.,0.,0.):vec3(0.,1.,0.)));
        N=safeNorm(N+((onda.r-.5)*u+(onda.g-.5)*cross(q,u))*carInverse*.05);R=reflect(-V,N);nv=sat(dot(V,N));
        bool cura=base.r>3.*base.g;
        float usato=sat(st.x),vecchio=usato*1.25+.42*(z.a-.5)+.36*(w.a-.5),orlo2=.03+punto*9.,fondo=smoothstep(.60-orlo2,.60+orlo2,vecchio),ferro=smoothstep(.77-orlo2,.77+orlo2,vecchio),graffi=0.;
        for(int k=0;k<2;k++){
          float passo=k==0?.045:.029;vec2 g=(k==0?q2:q2.yx+.37)/passo,c=floor(g),e=fract(g)-.5;
          vec3 h=fract(sin(vec3(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3)),dot(c,vec2(419.2,371.9))))*43758.5453);
          vec2 d=vec2(cos(h.x*6.2831853),sin(h.x*6.2831853));e-=(h.yz-.5)*.4;
          float via=abs(dot(e,vec2(-d.y,d.x))+.05*sin(dot(e,d)*5.))*passo;
          graffi=max(graffi,(1.-smoothstep(.0001,.0001+punto,via))*min(1.,.00032/punto)*(1.-smoothstep(.16,.32,abs(dot(e,d))))*step(fract(h.x*17.3+h.y),.10+1.3*usato));
        }
        float sole2=sat(st.y)*(.8+.5*(onda.a-.5)),grigio=dot(base,vec3(.3,.6,.1));
        base=mix(base,mix(vec3(grigio),base,.66)*1.5+.012,sole2);rough=mix(rough,.46,sole2*.8);
        base*=1.+.10*(onda.b-.5)-.18*smoothstep(.34,.60,vecchio)*(1.-fondo);
        rough=clamp(rough+.05*(w.a-.5)+.10*smoothstep(.12,.5,vecchio),.1,1.);
        base=mix(base,cura?base*1.5+.03:vec3(.13,.075,.05),graffi*(cura?.5:.75));rough=mix(rough,.5,graffi*.6);
        base=mix(base,(cura?vec3(.16,.155,.145):vec3(.115,.056,.040))*(1.+.5*(w.a-.5)),fondo);rough=mix(rough,.58,fondo);
        base=mix(base,(cura?vec3(.50,.49,.47):vec3(.30,.285,.26))*(1.+.4*(w.a-.5)),ferro);rough=mix(rough,(cura?.28:.38)+.2*(w.b-.7),ferro);metal=mix(metal,1.,ferro);
      }
    }${trame}
    vec3 localN=carInverse*N,toSky=carInverse*R;
    // Dust settles on what lies flat.
    float su=smoothstep(.45,.96,localN.y);
    if(mia)su*=1.+1.7*sat(1.6*(1.-occ))+1.6*smoothstep(-.05,.28,texture2D(fields,trimPos.xz*2.3).b-.5)*smoothstep(-.06,-.34,trimPos.z-stoffe[40].z); // (more of it in the corners and where nobody wipes, under the glass)
    base+=su*(.004+.007*sat(.5+1.6*pelo))*(1.-metal);rough=min(1.,rough+.05*su);

    // What comes through the windows, and what the trim has kept of it.
    float much=length(giorno.xyz),fine=mix(CUPO,1.,occ);
    vec3 from=(giorno.xyz/max(much,1.e-4))*carInverse,cielo=ambientLight(from,worldPos)+keyLight*(1.-rainCloud)*max(.06,sun.y)*.17; // (half of what the panes show is land in the sun)
    float relief=max(.1,.4+.6*dot(N,from))/max(.3,.4+.6*dot(Ng,from));
    vec3 room=(cielo+keyLight*max(0.,sun.y)*sunlight*.9)*giorno.w;
    vec3 diffuse=(cielo*much*relief*1.9+room*3.4+cielo*.006)*fine; // (twice what it is: an eye, or a good camera, opens the dark a little)
    // Sun through the panes, past pillars, wheel and hands.
    vec3 toSun=carInverse*sun;
    float nl=max(dot(N,sun),0.),thru=sunlight>.003&&nl>0.?mia?sole(trimPos,toSun):glazingLight(trimPos,toSun):0.;
    if(thru>.001)thru*=sunThroughTrim(trimPos,carInverse*Ng,max(dot(Ng,sun),0.));
    float lit=sunlight*thru*.8;
    // The mirror sees the panes, unless something stands before them, or the dark room.
    float free=sat(much*1.3/(much+.07))*fine,spread=.02+.3*rough*rough;
    vec3 aperture=mia?vec3(vani(trimPos,toSky,spread)):reflectedOpenings(trimPos,toSky,spread);
    float fuori=mia?smoothstep(stoffe[40].w+.05,stoffe[40].w+.09,abs(trimPos.x-lastra[0].x)):smoothstep(.77,.86,abs(trimPos.x)),open=mix(aperture.x*free,1.,fuori); // (the arm of the mirror stands outside)
    vec3 image=cubo(R,rough)*open*mix(.76,1.,fuori)+(room*3.+cielo*.014)*(1.-open);
    // A rough face gathers from everywhere, not only from where the ray goes.
    image=mix(image,(cielo*much*2.3+room*3.4)*(.6+.4*relief),smoothstep(.08,.46,rough)*(.5+.42*metal));
    vec3 f=specchia(mix(vec3(f0),base,metal),rough,nv);
    vec3 col=base*(1.-metal)*(diffuse+keyLight*nl*lit)+image*f;
    if(lit>.001){
      vec3 H=safeNorm(sun+V);
      float a=max(.03,rough*rough);
      col+=keyLight*lit*nl*3.14159265*lobo(sat(dot(N,H)),max(nv,.001),nl,a)*specchia(mix(vec3(f0),base,metal),rough,sat(dot(V,H)));
    }
    if(kind==9||kind==2||kind==14)col+=base*.7*sq(1.-nv)*(cielo*much+keyLight*lit*.3); // (fuzz)
    float night=max(under,.407*dusk);
    if(mia){
      if(night>.004){${lampade}
      }
      if(vetroso){
        vec3 foto=pow(m==20?texture2D(instruments,st,-.39).rgb:texture2D(navigation,st,-.39).rgb,vec3(2.2)); // painted in screen values, taken as light: by day a weak lamp beside the road
        col+=foto*mix(stoffe[2*m].x,.50,night);
      }
    }else if(night>.004){
      vec3 cluster=vec3(-.345,modelID>1.5?.800:.812,-.583),centre=modelID>1.5?vec3(.084,.752,-.467):modelID>.5?vec3(.182,.733,-.509):vec3(.126,.749,-.502);
      float dialLight=panelBounce(cluster-trimPos,localN,.136),mapLight=panelBounce(centre-trimPos,localN,.079);
      vec3 light=modelID>1.5?vec3(1.,.693,.337)*(dialLight+.574*mapLight):vec3(.823,.892,.932)*dialLight+vec3(.471,.665,.733)*mapLight;
      col+=light*night*.05*(base+.03);
    }
    if(crashLight.w>0.){vec3 heat=crashLight.xyz-worldPos;col+=vec3(.921,.322,.076)*(base+.02)*crashLight.w/(2.4+dot(heat,heat));}
    gl_FragColor=vec4(max(col,vec3(.0012)),segno);
  }
`
