// The music of the opening film (tools/intro.mjs), played by tools/orchestra.mjs. One theme of four notes: D, A, G, E, and its answer D, A, B, F sharp. A felt
// piano finds it with the first light, one cello sings it over the summit, bells turn it upside down where the world lies upside down in the water, the horns
// drive it through the race. The crash takes everything away; two notes of the piano come back into the silence, and in the snow it is in major.
// Times in beats of 20 pictures, as the cuts lie (tools/intro-shots.js). node tools/intro-score.mjs [out.wav]: the music alone
import fs from 'node:fs'
import path from 'node:path'
import {cuts,FPS,LENGTH,events} from './intro-shots.js'
import {Orchestra,RATE,piano,celesta,bowed,cello,horns,drum,roll,side,tick,cymbal,together,measure,again,ease,clamp} from './orchestra.mjs'
const beat=20/FPS,at=Object.fromEntries(cuts.map(c=>[c.name,c.from/20])),ev=Object.fromEntries(Object.entries(events).map(([k,v])=>[k,Array.isArray(v)?v.map(x=>x/20):v/20])),END=LENGTH/20
const key=s=>{const m=/^([A-G])([#b]?)(\d)$/.exec(s);return 12*(+m[3]+1)+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)},T=b=>b*beat
export function score(){
  again(20261223)
  const o=new Orchestra(T(END)+.02),keys=o.stem('piano',{send:.52,gain:1.55}),bells=o.stem('bells',{send:.7,gain:1.2}),skins=o.stem('skins',{send:.26,gain:.92}),metal=o.stem('metal',{send:.3,gain:.8}),sticks=o.stem('sticks',{send:.16,gain:.8})
  const P=(b,names,vel,len=4,ring=1)=>names.split(' ').forEach((n,i)=>piano(keys,{t:T(b)+i*.011,midi:key(n),vel,len:T(len),ring}))
  const desk={violins:[],seconds:[],violas:[],celli:[],basses:[]},S=(who,b,to,names,loud,more={})=>{for(const n of names.split(' '))desk[who].push({t:T(b),len:T(to-b),midi:key(n),loud,...more})}
  const solo=[],C=(b,to,n,loud,more={})=>solo.push({t:T(b),len:T(to-b),midi:key(n),loud,...more}),brass=[],H=(b,to,names,loud,more={})=>{for(const n of names.split(' '))brass.push({t:T(b),len:T(to-b),midi:key(n),loud,...more})}
  const chug=[],bass=[]
  const {fanale,erba,castello,vetro,pozza,gomma,scia,griglia,ruota,duello,schianto,coda,lama,neve}=at

  // First light: the lamp opens its eye. Then the four notes.
  P(ev.lamp,'D5 A5',.24,7,1.3);P(ev.lamp+.02,'D2',.26,6,1.2)
  P(erba,'D2 D3',.42,4);P(erba,'D4',.5);P(erba+.5,'A3',.24);P(erba+1,'A4',.55);P(erba+1.5,'D4',.24);P(erba+2,'G4',.5);P(erba+2.5,'A3',.24);P(erba+3,'E4',.42);P(erba+3.5,'A3',.22)
  S('celli',erba-.3,castello,'D3',[.08,.36],{up:1.2});S('violas',erba+.4,castello,'A3',[.07,.34],{up:1.2});S('basses',erba+1,castello,'D2',[.08,.36],{up:1})
  // The summit: the answer, one cello over all strings.
  C(castello,castello+1,'D4',[.62,.7],{up:.12});C(castello+1,castello+2,'A4',[.72,.8]);C(castello+2,castello+3.5,'B4',[.86,.72]);C(castello+3.5,castello+4,'A4',[.62,.6]);C(castello+4,castello+5,'F#4',[.62,.4],{down:.7})
  const [a,b,c]=[castello,castello+2,castello+3.5]
  S('basses',a,b,'G1',.5,{up:.3});S('celli',a,b,'G2 D3',.46,{up:.3});S('violas',a,b,'B3',.40,{up:.35});S('seconds',a,b,'D4',.34,{up:.45});S('violins',a,b,'A4',[.24,.4],{up:.6})
  S('basses',b,c,'E1',.54);S('celli',b,c,'B2 E3',.48);S('violas',b,c,'G3',.44);S('seconds',b,c,'D4',.40);S('violins',b,c,'G4',.44)
  S('basses',c,vetro,'F#1',[.5,.34]);S('celli',c,vetro,'A2 D3',[.44,.3]);S('violas',c,vetro,'A3',[.40,.26]);S('seconds',c,vetro,'D4',[.36,.22]);S('violins',c,vetro,'F#4',[.40,.2])
  ;['G2','D3','B3','D4','E2','B2','G3','D4','F#2','A3'].forEach((n,i)=>P(a+i*.5,n,i%4?.24:.36,2.5));P(a,'A5',.2);P(b,'B5',.22);P(c,'F#5',.18)

  // Rain. Thunder under the cut; the piano plays while the wiper wipes and is silent while it rests.
  S('basses',vetro,pozza,'Bb1',[.46,.26],{up:.05});S('celli',vetro,pozza,'F2',[.34,.2],{up:.12});S('violas',vetro+.2,pozza,'D3',[.10,.22],{up:.6,trem:1});S('seconds',vetro+2,pozza,'A3',[.05,.18],{up:.8,trem:1})
  P(vetro,'Bb1',.44,4)
  ev.wiper.forEach((w,k)=>(k?['C4','F4','A4','C5']:['D4','F4','A4','D5']).forEach((n,i)=>P(w+i*.25,n,[.40,.32,.34,.42][i],1.6)))
  P(ev.wiper[0]+1,'F2',.3,3);P(ev.wiper[1],'A1',.36,3)
  // The world on its head, and the four notes too. The last one falls with the leaf; then nothing until the wheel.
  S('basses',pozza,ev.tire,'G1',[.34,.24],{up:.2});S('celli',pozza,ev.tire,'D3',[.24,.12],{up:.3});S('violas',pozza,ev.tire,'Bb3',[.16,.07],{up:.5});S('violins',pozza+.2,ev.tire,'D6',[.10,.05],{up:.8,bright:.45})
  ;[['D6',pozza+.35],['G5',pozza+.8],['A5',pozza+1.25],['C6',ev.leaf]].forEach(([n,t],i)=>{celesta(bells,{t:T(t),midi:key(n),vel:[.42,.38,.4,.5][i],pan:[-.3,.25,-.1,.15][i],ring:1.25});P(t+.01,n,.12,2)})
  drum(skins,'low',T(ev.tire),{vel:.95});drum(skins,'taiko',T(ev.tire)+.01,{vel:.75,pan:-.1})
  S('basses',ev.tire,gomma,'A1',[.5,.7],{up:.03})
  const eighth=.125,run=(from,to,root,loud,who='celli',shape=[0,0,7,0,12,0,7,0])=>{for(let i=0,t=from;t<to-.01;i++,t=from+i*eighth){const x=(t-from)/(to-from),k=[1,.62,.7,.92,.66,.62,.9,.68][i%8];desk[who].push({t:T(t),len:.05,midi:root+shape[i%8],loud:clamp((loud[0]+(loud[1]-loud[0])*x)*k,.05,1),short:true})}}
  run(ev.tire+.1,gomma,45,[.18,.5],'celli',[0,0,0,0,0,0,0,0])
  // The tire on wet leaves; then the car is gone, and what stays is air.
  drum(skins,'taiko',T(gomma),{vel:.85});drum(skins,'low',T(gomma),{vel:.7});run(gomma,scia,50,[.5,.86]);run(gomma,scia,38,[.5,.8],'basses',[0,0,0,0,0,0,0,0])
  ;[.25,.375,.625,.75,.875].forEach((x,i)=>drum(skins,'taiko',T(gomma+x),{vel:.4+.08*i,pan:i%2?.25:-.25,pitch:i%2?1.12:1}))
  cymbal(metal,T(ev.pass),{vel:.62,swell:.42,ring:2.2});drum(skins,'low',T(ev.pass),{vel:.8})
  H(scia,scia+2.1,'F2 C3 F3 A3',[.66,.14],{up:.16,down:.5});S('basses',scia,griglia,'F1',[.6,.3],{up:.05});S('celli',scia,griglia,'C3',[.5,.2],{up:.1});S('violas',scia,griglia,'A3',[.46,.16],{up:.1});S('seconds',scia,griglia,'C4',[.42,.12],{up:.12});S('violins',scia,griglia,'A4 F5',[.42,.10],{up:.15})
  ;['C6','A5','F5','E5','C5'].forEach((n,i)=>P(scia+.9+i*.3,n,.34-.035*i,3))

  // 3, 2, 1.
  ;[0,1,2].forEach(i=>{const t=griglia+i;drum(skins,'low',T(t),{vel:.72+.1*i});drum(skins,'taiko',T(t)+.006,{vel:.6+.1*i});H(t,t+.42,'D2 D3 A3',.62+.1*i,{up:.03,hit:1,down:.12});drum(skins,'taiko',T(t+.75),{vel:.26+.06*i,pan:.2,pitch:1.1})})
  run(griglia,ruota,50,[.2,.62],'violas',[0,0,0,0,0,0,0,0]);run(griglia,ruota,38,[.24,.66],'celli',[0,0,0,0,0,0,0,0]);S('violins',griglia+.8,ruota,'D5',[.07,.5],{up:1,trem:1});S('basses',griglia,ruota,'D2',[.3,.56],{up:.2})
  roll(sticks,'side',T(ruota-1.05),T(ruota)-.02,{a:.03,b:.7,rate:25});cymbal(metal,T(ruota),{vel:.5,swell:1.1,ring:1.1})
  // The race: 144 beats a minute under the same cuts. The horns have the theme.
  const chords=[[ruota,1,'D1',38,'D3 A3 D4','F5'],[ruota+1,1,'Bb1',34,'Bb2 F3 D4','F5'],[ruota+2,1,'G1',43,'G2 D3 Bb3','G5'],[ruota+3,1,'C2',36,'C3 G3 C4','G5'],[ruota+4,1,'A1',45,'A2 E3 A3','A5'],[duello,.75,'A1',45,'Bb2 F3 Bb3','Bb5'],[duello+.75,schianto-duello-.77,'A1',45,'A2 G3 C#4','C#6']]
  chords.forEach(([t,n,low,root,horn,top],i)=>{
    const v=.62+.045*i,last=i>4
    H(t,t+(last?n:.46),horn,v,{up:.03,hit:last?0:1,down:last?.03:.14});S('basses',t,t+n,low,v,{up:.02,down:.04});S('violins',t,t+n,top,last?[v*.8,.95]:v*.72,{up:.05,down:.05,trem:last?1:0});if(i>1)S('seconds',t,t+n,top.replace(/\d/,d=>d-1),v*.6,{up:.05,down:.05})
    run(t,t+n,root+(root<40?12:0),[v*.92,v*1.02],'violas');run(t,t+n,root<40?root:root-12,[v*.95,v],'celli')
    if(n>=.7&&!last){drum(skins,'low',T(t),{vel:.95});drum(skins,'taiko',T(t),{vel:.95,pan:-.1});if(i)cymbal(metal,T(t),{vel:.34,ring:.7})}
    for(let j=0;j<round8(n);j++){const x=[.9,0,0,.62,.4,0,.72,.34][j%8]*(i<2?.8:.95);if(j&&x)drum(skins,'taiko',T(t+j*eighth),{vel:x,pan:j%2?.3:-.3,pitch:j%8===6?1.16:j%2?1.08:1});tick(sticks,T(t+j*eighth),{vel:(j%2?.28:.5)+.05*i,pan:.35-.1*(j%3)})
      if(i>1&&j%4===2)side(sticks,T(t+j*eighth),{vel:.42+.05*i,pan:-.15})}
  })
  const lead=[['D4',0,.5],['A4',.5,1],['F4',1,1.5],['Bb4',1.5,2],['G4',2,3],['E4',3,3.5],['G4',3.5,4],['A4',4,5],['Bb4',5,5.75],['C#5',5.75,schianto-ruota-.02]];for(const [n,x,y] of lead)H(ruota+x,ruota+y,n,.74+.04*x,{up:.035,down:.05,bright:1.25})
  roll(sticks,'side',T(duello+.4),T(schianto)-.03,{a:.12,b:.95,rate:27});roll(skins,'timpani',T(duello+.5),T(schianto)-.03,{a:.1,b:.8,rate:17,pitch:1.5});cymbal(metal,T(schianto)-.02,{vel:.8,swell:1.1,ring:.02})

  // Nothing. Then two notes, over the cut into the snow.
  P(schianto+2.1,'D4',.32,5,1.3);P(schianto+3,'A4',.38,5,1.2);P(coda+.45,'B4',.44,4,1.2);P(coda+1.75,'F#4',.38,4,1.2);P(coda,'D2 A2',.34,5,1.2);P(coda+1,'D3',.22);P(coda+2.5,'G2 D3',.34,4);P(coda+3.25,'B3',.24);P(coda+4,'D4',.22)
  S('basses',coda,coda+2.5,'D2',[.16,.26],{up:.9});S('celli',coda,coda+2.5,'A2 D3',[.12,.24],{up:1});S('violas',coda+.2,coda+2.5,'F#3',[.10,.22],{up:1});S('seconds',coda+.5,coda+2.5,'E4',[.06,.18],{up:1.2});S('violins',coda+.5,coda+2.5,'A4',[.06,.18],{up:1.2})
  S('basses',coda+2.5,lama,'G1',[.26,.34]);S('celli',coda+2.5,lama,'D3',[.26,.34]);S('violas',coda+2.5,lama,'B3',[.24,.32]);S('seconds',coda+2.5,lama,'D4',[.18,.28]);S('violins',coda+2.5,lama,'F#4',[.18,.28])
  C(coda+2.5,coda+3.5,'G3',[.40,.52],{up:.4});C(coda+3.5,coda+4.5,'B3',[.54,.6]);C(coda+4.5,lama,'A3',[.56,.5]);C(lama,lama+1.5,'E4',[.62,.74]);C(lama+1.5,lama+2.25,'D4',[.74,.78]);C(lama+2.25,neve,'C#4',[.78,.9]);C(neve,neve+2,'D4',[.9,.6]);C(neve+2,neve+3.5,'D4',[.62,.5],{down:.6})
  // The plow: E minor, A, and the light breaks through.
  S('basses',lama,lama+1.5,'E1',[.36,.5]);S('celli',lama,lama+1.5,'B2 G3',[.34,.48]);S('violas',lama,lama+1.5,'D4',[.32,.46]);S('seconds',lama,lama+1.5,'G4',[.28,.42]);S('violins',lama,lama+1.5,'B4',[.28,.44])
  S('basses',lama+1.5,neve,'A1',[.5,.86],{down:.08});S('celli',lama+1.5,neve,'A2 E3',[.48,.84],{down:.08});S('violas',lama+1.5,lama+2.25,'D4',[.46,.6]);S('violas',lama+2.25,neve,'C#4',[.6,.86],{down:.08});S('seconds',lama+1.5,neve,'G4',[.44,.84],{down:.08});S('violins',lama+1.5,neve,'E5',[.46,.9],{down:.08})
  roll(skins,'timpani',T(lama+1.6),T(neve)-.02,{a:.04,b:.62,rate:16,pitch:1.5});cymbal(metal,T(neve),{vel:.72,swell:1.35,ring:2.6})
  drum(skins,'low',T(neve),{vel:.9});drum(skins,'timpani',T(neve),{vel:.8});H(neve,neve+2,'D3 A3 D4 F#4',[.66,.5],{up:.09,down:.2});H(neve+2,ev.title,'G2 D3 G3 B3',[.5,.4],{up:.1,down:.25})
  // D major. The world slows down round the car and stands; with the name the last chord.
  S('basses',neve,neve+2,'D1 D2',.8,{up:.04});S('celli',neve,neve+2,'D2 A2',.74,{up:.05});S('violas',neve,neve+2,'F#3 A3',.68,{up:.06});S('seconds',neve,neve+2,'D4 A4',.64,{up:.08})
  S('basses',neve+2,ev.title,'G1',[.7,.5]);S('celli',neve+2,ev.title,'G2 D3',[.66,.46]);S('violas',neve+2,ev.title,'B3',[.6,.42]);S('seconds',neve+2,ev.title,'D4 G4',[.58,.4])
  for(const [n,m] of [['D5','D4'],['A5','A4'],['B5','B4']].entries())S('violins',neve+n,n<2?neve+n+1:ev.title,m.join(' '),n<2?[.74,.82]:[.86,.5],{up:.07})
  P(neve,'D2 D3 A3',.62,3);P(neve+1,'A4 A5',.46,3);P(neve+2,'G1 G2 B4 B5',.5,3)
  drum(skins,'low',T(ev.title),{vel:1});drum(skins,'timpani',T(ev.title),{vel:.95});cymbal(metal,T(ev.title),{vel:.36,ring:2.6});P(ev.title,'D1 D2 A2',.7,4,1.2)
  const fade=[[0,.62],[.35,.4],[1,.05]];H(ev.title,END-1.2,'D3 A3 D4',[.5,.08],{up:.08,down:.6})
  S('basses',ev.title,END-.7,'D1 D2',fade,{up:.04,down:.7});S('celli',ev.title,END-.7,'D2 A2',fade,{up:.05,down:.7});S('violas',ev.title,END-.7,'F#3 A3',fade,{up:.07,down:.7});S('seconds',ev.title,END-.7,'D4',fade,{up:.09,down:.7});S('violins',ev.title,END-.7,'F#5 A4',fade,{up:.1,down:.7})
  ;['D4','A4','D5','F#5','A5'].forEach((n,i)=>P(ev.title+.55+i*.4,n,.36-.03*i,3,1.1))

  for(const [k,g] of [['basses',.72],['celli',.92],['violas',.92],['seconds',.92],['violins',.98]])bowed(o,k,k,desk[k],{gain:g,send:k==='basses'?.24:.44})
  cello(o,'cello',solo,{gain:1.12,send:.44});horns(o,'horns',brass,{gain:1.05})
  // (where the time stands the echo of the race falls away quickly, so that the silence is one)
  const hush=T(schianto),duck=t=>t<hush?1:1-.95*ease(hush,hush+.12,t)*(1-ease(T(schianto+1.75),T(schianto+2.05),t))
  return together(o,{time:2.6,damp:4800,size:1.2,wet:.95,duck,eq:[['high',30,.7],['bass',95,.7,-5.5],['peak',250,.8,-2],['peak',2600,.5,5],['treble',5200,.7,5.5]]})
}
const round8=n=>Math.round(n/.125)
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename)){
  const t0=Date.now(),m=score(),{wav}=await import('./intro-sound.mjs'),out=process.argv[2]??'score.wav (a trial script, not in this repository)';fs.writeFileSync(out,wav(m));fs.writeFileSync(out.replace(/wav$/,'f32'),Buffer.concat([Buffer.from(m.L.buffer),Buffer.from(m.R.buffer)]))
  console.log(out,JSON.stringify(m.level),JSON.stringify(measure(m.L,m.R)),Math.round((Date.now()-t0)/1000)+' s')
}
