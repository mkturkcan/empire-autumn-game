// The music of the game itself, played by tools/orchestra.mjs like the opening film's (tools/intro-score.mjs), on the same theme: D, A, G, E and its answer D, A, B, F sharp.
//   node tools/songs.mjs [name …]          temp/<name>.f32 and .wav, with a list of how loud every bar is
//   node tools/songs.mjs --pack [name …]   the same as public/sound/<name>.m4a (AAC from Chrome, the box from film-mp4.mjs)
// Theme: the title page and the garage. It breathes out at its end, so that it can begin again (src/audio.js).
// Cascade: for driving, 104 beats a minute.
import fs from 'node:fs'
import path from 'node:path'
import {Orchestra,RATE,Biquad,piano,celesta,bowed,cello,horns,drum,roll,side,tick,cymbal,together,measure,again,ease,clamp} from './orchestra.mjs'
const key=s=>{const m=/^([A-G])([#b]?)(\d)$/.exec(s);return 12*(+m[3]+1)+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)}
const list=s=>s.split(' ').filter(Boolean).map(key)

// A score sheet: times in beats, bars of four. slow: [[beat, how much slower from there on],…]
class Sheet{
  constructor(tempo,beats,{slow=[],seed=1}={}){
    again(seed);this.beat=60/tempo;this.slow=slow;this.o=new Orchestra(this.T(beats))
    this.desk={violins:[],seconds:[],violas:[],celli:[],basses:[]};this.solo=[];this.brass=[]
    const o=this.o;this.keys=o.stem('piano',{send:.46,gain:1.5});this.bells=o.stem('bells',{send:.66,gain:1.1});this.skins=o.stem('skins',{send:.24,gain:.9});this.metal=o.stem('metal',{send:.3,gain:.75});this.sticks=o.stem('sticks',{send:.15,gain:.8})
  }
  T(b){let t=0,at=0,k=1;for(const [from,much] of this.slow){if(b<=from)break;t+=(from-at)*k;at=from;k=much}return (t+(b-at)*k)*this.beat}
  // piano: a chord, or one note
  P(b,names,vel,len=4,ring=1.1){list(names).forEach((m,i)=>piano(this.keys,{t:this.T(b)+i*.012,midi:m,vel,len:this.T(b+len)-this.T(b),ring}))}
  // strings, one cello, horns: from beat to beat
  S(who,b,to,names,loud,more={}){for(const m of list(names))this.desk[who].push({t:this.T(b),len:this.T(to)-this.T(b),midi:m,loud,...more})}
  C(b,to,n,loud,more={}){this.solo.push({t:this.T(b),len:this.T(to)-this.T(b),midi:key(n),loud,...more})}
  H(b,to,names,loud,more={}){for(const m of list(names))this.brass.push({t:this.T(b),len:this.T(to)-this.T(b),midi:m,loud,...more})}
  B(b,n,vel,pan=0,ring=1.25){celesta(this.bells,{t:this.T(b),midi:key(n),vel,pan,ring})}
  // a melody: 'D4:2 A4:2 G4:1.5' from a beat on, given to play(b,to,note,k)
  line(b,notes,play){let t=b;notes.split(' ').filter(Boolean).forEach((x,k)=>{const [n,l]=x.split(':');if(n!=='-')play(t,t+ +l,n,k);t+=+l});return t}
  // mix: louder or softer than an orchestra sits; the rest is for together()
  finish({mix={},...more}={}){
    const {o}=this
    for(const [k,g] of [['basses',.72],['celli',.9],['violas',.92],['seconds',.92],['violins',.95]])if(this.desk[k].length)bowed(o,k,k,this.desk[k],{gain:g*(mix[k]??1),send:k==='basses'?.24:.44})
    for(const [k,g] of Object.entries(mix))if(o.stems[k]&&!this.desk[k])o.stems[k].gain*=g
    if(this.solo.length)cello(o,'cello',this.solo,{gain:1.08,send:.44})
    if(this.brass.length)horns(o,'horns',this.brass,{gain:.95})
    return together(o,{time:2.6,damp:4800,size:1.2,wet:.95,eq:[['high',30,.7],['bass',95,.7,-5],['peak',250,.8,-2],['peak',2600,.5,4],['treble',5200,.7,4.5]],...more})
  }
}

// ---- Theme ----
function theme(){
  const bar=4,n=b=>b*bar,s=new Sheet(72,n(39),{seed:19231004,slow:[[n(34),1.06],[n(35),1.12],[n(36),1.2]]})
  // Left hand of the piano: one broken chord to a bar, eighths, the first and the fifth a little stronger, now and then one left out.
  const hand=(i,names,v)=>{const m=names.split(' ');m.forEach((x,k)=>{if(x!=='-')s.P(n(i)+k*.5,x,v*(k?k===4?.86:.66:1.12),k?2.4:3.8)})}
  // Strings that lie under it. [basses, celli, violas, seconds, violins]
  const pad=(i,to,[b,c,v,w,x],loud,more={})=>{for(const [who,names,k] of [['basses',b,1],['celli',c,.96],['violas',v,.9],['seconds',w,.84],['violins',x,.8]])if(names)s.S(who,n(i),n(to),names,[].concat(loud).map(l=>l*k),{up:.55,down:.5,...more})}

  // 0 to 3: the four notes alone, then with what lies under them.
  s.P(0,'D2 D3',.36,4);s.line(0,'D4:2 A4:2 G4:2 E4:2',(a,b,x,k)=>s.P(a,x,[.46,.52,.46,.38][k],b-a+1));s.P(1,'A3',.2,2);s.P(3,'A3',.2,2);s.P(4,'D2 A2',.3,4);s.P(5,'A3',.2,2);s.P(7,'A3',.18,2)
  hand(2,'D2 A2 D3 A3 D3 A2 D3 A2',.3);hand(3,'D2 A2 D3 G3 D3 A2 E3 A2',.3);s.line(n(2),'D5:2 A4:2 G4:2 E4:2',(a,b,x,k)=>s.P(a,x,[.46,.44,.42,.36][k],b-a+.8))
  pad(2,4,['','D3','A3','',''],[.05,.26],{up:1.6})

  // 4 to 11: the theme in minor.
  const under=['D2 A2 D3 F3 A3 F3 D3 A2','C2 G2 C3 E3 G3 E3 C3 G2','Bb1 F2 Bb2 D3 A3 F3 D3 F2','F2 C3 F3 A3 C4 A3 F3 C3','G2 D3 G3 Bb3 D4 Bb3 G3 D3','F2 A2 D3 A3 D4 A3 D3 A2','E2 B2 E3 G3 B3 G3 E3 B2','A1 E2 A2 E3 A3 E3 C#3 E2']
  under.forEach((u,i)=>hand(4+i,u,.29))
  const tune='D4:2 A4:2 G4:2.5 E4:1.5 D4:2 A4:2 C5:3 A4:1 Bb4:2 A4:1 G4:1 A4:2 F4:1 E4:1 D4:2 E4:1 G4:1 C#4:1.5 E4:.5 A4:2'
  s.line(n(4),tune,(a,b,x,k)=>s.P(a,x,.5+.05*Math.sin(k*1.9),b-a+.7,1.2))
  ;[['D2','A2','F3','D4','A4'],['C2','G2','E3','C4','G4'],['Bb1','F2','D3','A3','F4'],['F2','C3','F3','A3','C5'],['G2','D3','G3','Bb3','D5'],['F2','D3','F3','A3','D5'],['E2','B2','G3','D4','B4'],['A1','E3','A3','C#4','A4']]
    .forEach((c,i)=>pad(4+i,5+i,i<4?[c[0],c[1],c[2],c[3],'']:c,[.20+.022*i,.22+.022*i]))

  // 12 to 19: the answer, one cello, in major.
  ;['D2 A2 D3 F#3 A3 F#3 D3 A2','G1 D2 G2 B2 D3 B2 G2 D2','E2 B2 E3 G3 B3 G3 E3 B2','A1 E2 A2 D3 E3 C#3 A2 E2','B1 F#2 B2 D3 F#3 D3 B2 F#2','G1 D2 G2 B2 D3 B2 G2 D2','E2 B2 E3 G3 D4 G3 E3 B2','A1 E2 A2 D3 G3 E3 C#3 E2'].forEach((u,i)=>hand(12+i,u,.25))
  const song='D4:2 A4:2 B4:2.5 A4:.5 F#4:1 G4:2 F#4:1 E4:1 D4:1 E4:1 C#4:2 D4:1.5 F#4:.5 A4:2 B4:2 D5:2 C#5:1 B4:.5 A4:.5 G4:2 F#4:1 E4:2.6'
  s.line(n(12),song,(a,b,x,k)=>s.C(a,b,x,[.56+.02*Math.min(k,12),.62+.02*Math.min(k,12)],k?{}:{up:.5}))
  ;[['D2','A2','F#3','D4','A4'],['G1','D3','B3','D4','G4'],['E2','B2','G3','D4','B4'],['A1','E3','A3','D4 C#4'.split(' ')[1],'E4'],['B1','F#3','B3','D4','F#4'],['G1','D3','B3','D4','G4'],['E2','B2','G3','D4','G4'],['A1','E3','G3','C#4','E4']]
    .forEach((c,i)=>pad(12+i,13+i,c,[.27+.016*i,.29+.018*i]))
  ;[[13.5,'D6'],[14,'B5'],[15.5,'E6'],[17.5,'F#6'],[18,'D6']].forEach(([i,x],k)=>s.B(n(i),x,.20+.02*k,k%2?.3:-.3))

  // 20 to 27: all of them. The violins have the theme, the horns the four notes at half its pace.
  const full=[['Bb1','Bb2 F3','D4','F4'],['C2','C3 G3','E4','G4'],['D2','D3 A3','F4','A4'],['F1','C3 F3','A3','C5'],['G1','D3 G3','Bb3','D5'],['Bb1','F3','Bb3 D4','F4'],['A1','E3 A3','D4','E4'],['A1','E3 A3','C#4','E4']]
  full.forEach((c,i)=>{const v=.50+.028*i;pad(20+i,21+i,[c[0],c[1],c[2],c[3],''],[v,v+.03],{up:.12,down:.2})})
  s.line(n(20),'D5:2 A5:2 G5:2.5 E5:1.5 F5:2 A5:2 C6:3 A5:1 Bb5:2 A5:1 G5:1 F5:2 D5:1 F5:1 E5:2 D5:2 C#5:2 E5:1 G5:1',(a,b,x,k)=>{const v=.56+.012*k;for(const m of [x,x.replace(/\d/,d=>d-1)])s.S('violins',a,b,m,[v,v+.03],{up:.1,down:.12})})
  s.line(n(20),'D3:4 A3:4 G3:4 E3:4 D3:4 F3:4 E3:4 E3:4',(a,b,x,k)=>s.H(a,b,x,[.36+.03*k,.42+.03*k],{up:.18,down:.2}));s.line(n(24),'Bb3:4 D4:4 A3:4 C#4:2 E4:2',(a,b,x,k)=>s.H(a,b,x,[.44+.03*k,.5+.03*k],{up:.18,down:.2}))
  ;['Bb1 F2 Bb2 D3 F3 D3 Bb2 F2','C2 G2 C3 E3 G3 E3 C3 G2','D2 A2 D3 F3 A3 F3 D3 A2','F2 C3 F3 A3 C4 A3 F3 C3','G2 D3 G3 Bb3 D4 Bb3 G3 D3','Bb1 F2 Bb2 D3 F3 D3 Bb2 F2','A1 E2 A2 D3 E3 D3 A2 E2','A1 E2 A2 C#3 E3 G3 E3 C#3'].forEach((u,i)=>hand(20+i,u,.38))
  for(let i=20;i<28;i++){
    const v=.34+.03*(i-20);drum(s.skins,'low',s.T(n(i)),{vel:v+.12});drum(s.skins,'taiko',s.T(n(i)+2.5),{vel:v*.62,pan:.2});drum(s.skins,'taiko',s.T(n(i)+3),{vel:v*.8,pan:-.2,pitch:1.06})
    if(i>23)for(let k=0;k<8;k++)tick(s.sticks,s.T(n(i)+k*.5),{vel:(k%2?.10:.17)+.01*(i-23),pan:.3-.1*(k%3)})
  }
  cymbal(s.metal,s.T(n(20)),{vel:.34,swell:1.6,ring:1.8});roll(s.skins,'timpani',s.T(n(27)),s.T(n(28))-.02,{a:.05,b:.5,rate:15,pitch:1.5});cymbal(s.metal,s.T(n(28)),{vel:.5,swell:2.2,ring:2.6})

  // 28 to 31: major, wide open.
  const wide=[['D1 D2','D3 A3','F#4','A4'],['G1','D3 G3','B3','D5'],['E1 E2','B2 G3','D4','G4'],['A1','E3 A3','D4','G4']]
  wide.forEach((c,i)=>{const v=.74-.07*i;pad(28+i,29+i,[c[0],c[1],c[2],c[3],''],i<3?[v,v-.05]:[v,.24],{up:.08,down:i<3?.3:1.4})})
  s.line(n(28),'D5:1 A5:3 B5:3 A5:1 G5:2 F#5:2 E5:4',(a,b,x,k)=>{const v=.76-.03*k;for(const m of [x,x.replace(/\d/,d=>d-1)])s.S('violins',a,b,m,k<6?[v,v-.02]:[v,.2],{up:.08,down:k<6?.25:1.5})})
  s.H(n(28),n(29),'D3 A3 D4 F#4',[.58,.46],{up:.1,down:.3});s.H(n(29),n(30),'G2 D3 B3',[.5,.4],{up:.12,down:.3});s.H(n(30),n(31),'E3 G3',[.4,.3],{up:.12,down:.3});s.H(n(31),n(32),'A2 E3',[.34,.16],{up:.12,down:.6})
  ;['D2 A2 D3 F#3 A3 F#3 D3 A2','G1 D2 G2 B2 D3 G3 D3 B2','E2 B2 E3 G3 B3 G3 E3 B2','A1 E2 A2 D3 E3 C#3 A2 E2'].forEach((u,i)=>hand(28+i,u,.38-.03*i))
  drum(s.skins,'low',s.T(n(28)),{vel:.62});drum(s.skins,'timpani',s.T(n(28)),{vel:.55});drum(s.skins,'low',s.T(n(29)),{vel:.4});drum(s.skins,'low',s.T(n(30)),{vel:.28})

  // 32 to 36: the piano is alone again, bells answer, the last chord rings out. Two bars of nothing.
  pad(32,34,['D2','A2 D3','F#3','A3',''],[.30,.16],{up:.6,down:1.2});pad(34,36.6,['D2','A2','D3','F#3','A4'],[.15,.05],{up:1,down:1.6})
  s.P(n(32),'D2 A2',.32,4);s.line(n(32),'D4:1 A4:1 B4:1 F#4:1',(a,b,x,k)=>s.P(a,x,.42-.02*k,2.5,1.3))
  s.P(n(33),'G2 D3',.27,4);s.line(n(33),'B3:1 D4:1 F#4:1 A4:1',(a,b,x,k)=>s.P(a,x,.32-.02*k,2.5,1.2));['D6','A5','B5','F#5'].forEach((x,k)=>s.B(n(33)+k+.5,x,.22-.02*k,k%2?.35:-.35,1.4))
  s.P(n(34),'D2 A2',.26,4);s.line(n(34),'D4:1 A4:1 G4:1 E4:1',(a,b,x,k)=>s.P(a,x,.34-.02*k,2.5,1.3))
  // (the pedal stays down until nothing is left of it)
  s.P(n(35),'D2 A2 D3',.27,17,1.5);s.P(n(35)+.5,'F#3',.2,16,1.5);s.P(n(35)+1,'A3',.2,16,1.5);s.P(n(35)+1.5,'D4',.21,15,1.5);s.P(n(35)+2.5,'A4',.17,14,1.5);s.B(n(35)+3.5,'D6',.13,.2,1.6)
  return s.finish({duck:t=>1-ease(s.T(n(37)),s.T(n(38)+3.5),t)})
}

// ---- Cascade ----
// Sixteenths run through it from the first bar to the last; everything else comes and goes over them, as the road does.
function cascade(){
  const bar=4,n=b=>b*bar,s=new Sheet(104,n(82),{seed:20261010})
  const Dm=[38,'D2','D3 A3','F4','A4'],Bb=[34,'Bb1','Bb2 F3','D4','F4'],F=[41,'F1','C3 F3','A3','C5'],C=[36,'C2','C3 G3','E4','G4'],Gm=[43,'G1','D3 G3','Bb3','D5'],A=[45,'A1','E3 A3','C#4','E4'],As=[45,'A1','E3 A3','D4','E4'],D=[38,'D2','D3 A3','F#4','A4'],G=[43,'G1','D3 G3','B3','D5'],Em=[40,'E2','B2 G3','D4','G4'],Bm=[35,'B1','F#3 B3','D4','F#4']
  const minor=[Dm,Dm,Bb,Bb,F,F,C,C],turn=[Gm,Gm,Bb,Bb,F,C,As,A],major=[D,D,G,G,Em,Em,As,A],rise=[Bm,Bm,G,G,D,Em,As,A]
  // Short bows: sixteenths on root, fifth and octave; loud: at the beginning and the end of the stretch.
  const run=(from,chords,loud,{who='celli',shape=[0,12,7,12,0,12,7,12,0,12,7,12,3,12,7,12],up=0,every=1}={})=>chords.forEach((c,i)=>{for(let k=0;k<16;k+=every){
    const x=(i+k/16)/chords.length,a=[1,.5,.62,.5,.84,.5,.62,.52,.94,.5,.62,.5,.86,.56,.72,.6][k],third=shape[k]===3?(key(c[3])-c[0])%12:shape[k]
    s.desk[who].push({t:s.T(n(from+i)+k*.25),len:.05,midi:c[0]+up+third,loud:clamp((loud[0]+(loud[1]-loud[0])*x)*a,.05,1),short:1})}})
  const beat=(from,to,v,{ride=0,snare=0}={})=>{for(let i=from;i<to;i++){
    drum(s.skins,'low',s.T(n(i)),{vel:v});drum(s.skins,'low',s.T(n(i)+2.5),{vel:v*.62});drum(s.skins,'taiko',s.T(n(i)+1),{vel:v*.62,pan:-.2});drum(s.skins,'taiko',s.T(n(i)+3),{vel:v*.72,pan:.2,pitch:1.05})
    if(i%4===3)[[3.25,.4],[3.5,.55],[3.75,.7]].forEach(([k,x])=>drum(s.skins,'taiko',s.T(n(i)+k),{vel:v*x,pan:.3-.2*(k%1),pitch:1.12}))
    if(ride)for(let k=0;k<16;k++)tick(s.sticks,s.T(n(i)+k*.25),{vel:ride*(k%4===0?1:k%2?.42:.66),pan:.35-.1*(k%3)})
    if(snare)for(const k of [1,3])side(s.sticks,s.T(n(i)+k),{vel:snare,pan:-.12})}}
  const pad=(from,chords,loud,{top=true,more={}}={})=>chords.forEach((c,i)=>{const x=i/chords.length,v=loud[0]+(loud[1]-loud[0])*x;for(const [who,names,k] of [['basses',c[1],1],['violas',c[2].split(' ').at(-1),.86],['seconds',c[3],.84],...top?[['violins',c[4],.8]]:[]])s.S(who,n(from+i),n(from+i+1),names,[v*k,v*k+.02],{up:.16,down:.2,...more})})
  // The piano's figure: five notes over the bar, so that it falls differently every time.
  const figure=(from,chords,v)=>chords.forEach((c,i)=>{const m=[key(c[2].split(' ')[0])+12,key(c[2].split(' ').at(-1))+12,key(c[3])+(key(c[3])<62?12:0),key(c[4])];for(let k=0;k<8;k++){const q=(i*8+k)%5,x=[m[0],m[1],m[2],m[3],m[2]][q];piano(s.keys,{t:s.T(n(from+i)+k*.5),midi:x,vel:v*(q===0?1.18:.8),len:1.2,ring:1})}})
  const violins=(from,notes,v,down=true)=>s.line(n(from),notes,(a,b,x,k)=>{for(const m of down?[x,x.replace(/\d/,d=>d-1)]:[x])s.S('violins',a,b,m,[v+.004*k,v+.004*k+.03],{up:.08,down:.12})})
  const brass=(from,notes,v)=>s.line(n(from),notes,(a,b,x,k)=>s.H(a,b,x,[v+.006*k,v+.006*k+.04],{up:.07,down:.12}))

  // 0: the engine of it. Piano figure, then the bows.
  figure(0,minor,.34);run(4,minor.slice(4),[.10,.34]);s.P(0,'D2 D3',.4,6);s.P(n(4),'F1 F2',.36,6)
  // 8: the theme on the piano over the bows.
  run(8,minor,[.34,.42]);pad(8,minor,[.16,.26],{top:false});beat(8,16,.34,{ride:.10});s.line(n(8),'D4:2 A4:2 G4:3 E4:1 D4:2 A4:2 C5:3 Bb4:1 A4:2 C5:2 A4:3 F4:1 G4:2 E4:2 C4:2 E4:2',(a,b,x,k)=>{s.P(a,x,.54,b-a+.5,1.1);s.P(a,x.replace(/\d/,d=>+d+1),.30,b-a+.5)})
  // 16: strings, horns under them.
  run(16,turn,[.42,.55]);run(16,turn,[.26,.4],{who:'violas',up:12,every:2});pad(16,turn,[.32,.46],{top:false});beat(16,24,.46,{ride:.14,snare:.14})
  violins(16,'D5:3 Bb4:1 G4:2 Bb4:2 D5:3 F5:1 D5:2 Bb4:2 C5:2 A4:1 C5:1 E5:2 C5:2 D5:4 C#5:2 E5:2',.44);brass(20,'A3:4 G3:4 A3:4 C#4:4',.36);figure(16,turn,.26)
  cymbal(s.metal,s.T(n(24)),{vel:.42,swell:1.7,ring:1.8});roll(s.sticks,'side',s.T(n(23)+2),s.T(n(24))-.02,{a:.04,b:.42,rate:24})
  // 24: the theme with everything.
  run(24,minor,[.55,.62]);run(24,minor,[.4,.5],{who:'violas',up:12});pad(24,minor,[.5,.58],{top:false});beat(24,32,.62,{ride:.2,snare:.24});violins(24,'D5:2 A5:2 G5:3 E5:1 D5:2 A5:2 C6:3 Bb5:1 A5:2 C6:2 A5:3 F5:1 G5:2 E5:2 C5:2 E5:2',.56);brass(24,'D3:4 A3:4 Bb3:4 F3:4 C4:4 A3:4 G3:4 E3:4',.44)
  // 32: it falls back to the piano and one cello, in major.
  run(32,major,[.20,.26],{every:2});figure(32,major,.30);pad(32,major,[.20,.28],{top:false});s.line(n(32),'D4:4 A4:4 B4:5 A4:1 F#4:2 G4:3 F#4:1 E4:4 D4:4 C#4:2 E4:1.8',(a,b,x,k)=>s.C(a,b,x,[.58,.66],k?{}:{up:.4}));beat(36,40,.26,{ride:.07})
  ;[[33,'F#6'],[33.5,'D6'],[35,'B5'],[35.5,'D6'],[37,'G6'],[37.5,'E6'],[39,'E6']].forEach(([i,x],k)=>s.B(n(i),x,.22,k%2?.3:-.3))
  // 40: it gathers.
  run(40,rise,[.28,.60]);run(44,rise.slice(4),[.24,.5],{who:'violas',up:12});figure(40,rise,.32);pad(40,rise,[.28,.56]);beat(40,48,.42,{ride:.15,snare:.10});s.line(n(40),'F#4:4 D4:2 F#4:2 G4:4 B4:4 A4:4 G4:4 E4:4 A4:3.8',(a,b,x,k)=>s.C(a,b,x,[.66,.74]));brass(44,'F#3:4 G3:4 A3:4 C#4:4',.44)
  roll(s.sticks,'side',s.T(n(47)),s.T(n(48))-.02,{a:.05,b:.6,rate:25});roll(s.skins,'timpani',s.T(n(47)),s.T(n(48))-.02,{a:.06,b:.6,rate:16,pitch:1.5});cymbal(s.metal,s.T(n(48)),{vel:.6,swell:2.2,ring:2.2})
  // 48: the answer, over the whole valley.
  run(48,major,[.62,.64]);run(48,major,[.46,.5],{who:'violas',up:12});pad(48,major,[.62,.62],{top:false});beat(48,56,.72,{ride:.22,snare:.28});violins(48,'D5:2 A5:2 B5:3 A5:1 G5:2 B5:2 D6:3 B5:1 G5:2 F#5:2 E5:2 G5:2 A5:4 C#6:2 A5:2',.62);brass(48,'D3:4 F#3:4 G3:4 B3:4 G3:4 E3:4 A3:4 C#4:4',.52)
  // 56: once more, higher; the horns take the four notes.
  run(56,rise,[.62,.68]);run(56,rise,[.48,.54],{who:'violas',up:12});pad(56,rise,[.62,.68],{top:false});beat(56,64,.76,{ride:.24,snare:.32});violins(56,'F#5:2 B5:2 D6:3 B5:1 B5:2 D6:2 G5:2 B5:2 A5:4 G5:2 B5:2 A5:2 D6:2 C#6:2 E6:2',.64);brass(56,'B3:4 F#3:4 D4:2 A3:2 B3:2 D4:2 F#4:4 E4:4 D4:4 C#4:4',.58)
  cymbal(s.metal,s.T(n(64)),{vel:.5,swell:1.8,ring:2.4});drum(s.skins,'timpani',s.T(n(64)),{vel:.6})
  // 64: the wide road out. The bows get fewer.
  const out=[D,D,G,G,D,D,G,D];run(64,out,[.56,.22]);pad(64,out,[.56,.24],{top:false});beat(64,68,.5,{ride:.15,snare:.1});beat(68,72,.3,{ride:.08});violins(64,'A5:4 F#5:4 B5:4 D6:4 A5:4 F#5:4 G5:4 F#5:4',.5);brass(64,'D3:4 A3:4 B3:4 G3:4',.42);figure(64,out,.30)
  // 72: home. The figure of the beginning, in major, and the last note.
  figure(72,[D,D,G,G,D],.26);run(72,[D,D],[.18,.06],{every:2});pad(72,[D,D,G,G],[.20,.10]);s.line(n(72),'D4:2 A4:2 B4:3 F#4:1 G4:4 B4:4',(a,b,x,k)=>s.P(a,x,.42-.02*k,b-a+.8,1.2))
  s.P(n(76),'D2 A2 D3',.32,23,1.5);s.P(n(76)+1,'F#3 A3',.22,22,1.5);s.P(n(76)+2,'D4',.22,21,1.5);s.P(n(76)+3,'A4',.18,20,1.5);s.B(n(77),'D6',.14,.2,1.5)
  // (three minutes of it beside an engine: less of the very low drum, the bows in front)
  return s.finish({mix:{celli:2.5,violas:1.15,skins:.62,piano:1.35,sticks:1.3},time:2,wet:.7,eq:[['high',44,.7],['bass',90,.7,-7],['peak',250,.8,-1.5],['peak',2600,.5,4.5],['treble',5200,.7,5.5]],duck:t=>1-ease(s.T(n(78)),s.T(n(81)),t)})
}
export const songs={Theme:theme,Cascade:cascade}
// How loud the finished file is. (The two songs that were there before have -11, tools/songs-pack.mjs --loud.) ride: how much of the difference between soft and loud
// a hand on the fader takes out, over seconds: on the road the engine would lie over the quiet places.
const LUFS={Theme:[-15.5,.25],Cascade:[-12.6,.5]}
export function ride(L,R,much,target){
  const step=Math.round(.25*RATE),N=L.length,loud=[],K=()=>[new Biquad('treble',1500,.71,4),new Biquad('high',38,.5)],sq=new Float64Array(Math.ceil(N/step))
  for(const x of [L,R]){const f=K();for(let i=0;i<N;i++){let v=x[i];for(const b of f)v=b.run(v);sq[Math.floor(i/step)]+=v*v/step}}
  // (three seconds round about; what is nearly silence is not lifted)
  for(let k=0;k<sq.length;k++){let s=0,n=0;for(let j=Math.max(0,k-6);j<=Math.min(sq.length-1,k+6);j++){s+=sq[j];n++}const l=-.691+10*Math.log10(s/n+1e-12);loud.push(l<target-24?0:clamp((target-l)*much,-6,8))}
  const soft=loud.map((_,k)=>{let s=0,n=0;for(let j=Math.max(0,k-4);j<=Math.min(loud.length-1,k+4);j++){s+=loud[j];n++}return s/n})
  for(let i=0;i<N;i++){const p=Math.min(soft.length-1.001,Math.max(0,i/step-.5)),k=Math.floor(p),g=10**((soft[k]+(soft[k+1]-soft[k])*(p-k))/20);L[i]*=g;R[i]*=g}
}

const root=path.resolve(import.meta.dirname,'..'),home=path.join(root,'temp/')
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(import.meta.filename)){
  fs.mkdirSync(home,{recursive:true})
  const args=process.argv.slice(2),pack=args.includes('--pack'),names=args.filter(a=>!a.startsWith('--')),want=names.length?names:Object.keys(songs)
  const {wav}=await import('./intro-sound.mjs')
  for(const name of want){
    const file=path.join(home,name+'.f32')
    if(!pack||!fs.existsSync(file)||fs.statSync(file).mtimeMs<Math.max(...['songs.mjs','orchestra.mjs'].map(f=>fs.statSync(path.join(root,'tools',f)).mtimeMs))){
      const t0=Date.now(),m=songs[name](),[goal,much]=LUFS[name],first=measure(m.L,m.R);ride(m.L,m.R,much,first.lufs);const was=measure(m.L,m.R),gain=10**((goal-was.lufs)/20)
      // (the few peaks above it are bent, not cut)
      const soft=v=>{const a=Math.abs(v);return a<.72?v:Math.sign(v)*(.72+.25*Math.tanh((a-.72)/.25))}
      for(const x of [m.L,m.R])for(let i=0;i<x.length;i++)x[i]=soft(x[i]*gain)
      const now=measure(m.L,m.R);fs.writeFileSync(file,Buffer.concat([Buffer.from(m.L.buffer),Buffer.from(m.R.buffer)]));fs.writeFileSync(path.join(home,name+'.wav'),wav(m))
      console.log(name,(m.L.length/RATE).toFixed(1)+' s',JSON.stringify(m.level),'raw',was.lufs,'peak',was.peak,' now',now.lufs,'loudest',now.loudest,'peak',now.peak,Math.round((Date.now()-t0)/1000)+' s of work\n  '+now.course.join(' '))
    }
  }
  if(pack){const {pack:lay}=await import('./songs-pack.mjs');await lay(want.map(name=>({name,file:path.join(home,name+'.f32'),to:path.join(root,'public/sound',name+'.m4a')})))}
}
