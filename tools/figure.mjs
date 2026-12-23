// Figures of all vehicles as this game's model drives them: 0 to 60 mph, quarter mile, top speed, 60 to 0, side grip, on a dry road and on ploughed snow.
//   node tools/figure.mjs [cars]          prints one line per vehicle
//   node tools/figure.mjs compare         beside the road tests of comparable real cars (tools/guida-veri.js)
//   node tools/figure.mjs write           writes src/figure-dati.js (all vehicles) for the pages and prints the table for the README
// Setting Sport: the grip of real tyres. Tour holds 10 to 15 % more. The clock of the sprint starts after the first foot, as American magazines do it.
globalThis.location??={search:''}
const {rig,lineup,TICK}=await import('./guida-prove.js'),{abs,atan2,max,min,sqrt}=Math,G=9.81,MPH=.44704,FT=.3048
// He keeps the middle of his lane, as every test driver does.
const LANE=1.25,straight=(s,more)=>({turn:max(-1,min(1,-((s.l-LANE)*.05+s.yaw+atan2(s.sideVel,max(4,s.vel))))),fine:true,...more})
export function sprint(car,o){
  const r=rig(car,o),{s}=r,out={s60:null,quarter:null,trap:null};r.line=true;s.l=LANE;let start=null,last=0
  while(r.t<150&&!(out.s60&&out.quarter)){r.step(straight(s,{throttle:1}));const v=s.vel/MPH,go=r.x-FT
    if(start==null&&go>=0)start=r.t-go/max(.1,s.vel)
    if(start!=null){if(!out.s60&&v>=60)out.s60=r.t-start-(v-60)/max(.01,v-last)*TICK;if(!out.quarter&&go>=402.336){out.quarter=r.t-start-(go-402.336)/s.vel;out.trap=v}}
    last=v}
  return out}
export function fastest(car,o){const r=rig(car,o),{s}=r;r.line=true;r.speed(lineup[car].speed/3.6*.85);let v=0;for(let i=0;i<120*200;i++){r.step({throttle:1});s.l=LANE;s.yaw=s.sideVel=0;v=max(v,s.vel)}return v/MPH}
export function halt(car,o){const r=rig(car,o),{s}=r;r.line=true;s.l=LANE;r.speed(60*MPH);for(let i=0;i<24;i++){r.step(straight(s,{throttle:.2}));s.vel=60*MPH;s.sideVel=0}const x=r.x,t=r.t;while(s.vel>.05&&r.t<t+40)r.step(straight(s,{brake:1}));return (r.x-x)/FT}
// The wheel turned slowly further and further at constant speed, the speed such that the best comes at about 150 ft radius (300 ft skidpad).
export function circle(car,o){let g=(o.weather==='snow'?.33:1)*min(1.1,lineup[car].grip)
  for(let k=0;k<3;k++){const v=sqrt(g*G*45.72),r=rig(car,o),{s}=r;r.speed(v);let ema=0,best=0;for(let i=0;i<120*10;i++){r.step({turn:min(1,i/960),fine:true,throttle:max(0,min(1,(v-s.vel)*1.2+.2))});ema+=(abs(s.telaio.ay)/G-ema)/40;if(abs(atan2(s.sideVel,max(4,s.vel)))>.1)break;if(i>60)best=max(best,ema)}g=best}
  return g}
export function figures(car){const o={fisica:1,assist:'sport'},r1=(x,n=1)=>x==null?null:+x.toFixed(n),of=weather=>{const p={...o,weather},a=sprint(car,p);return {s60:r1(a.s60),quarter:r1(a.quarter),trap:r1(a.trap,0),stop:r1(halt(car,p),0),g:r1(circle(car,p),2)}}
  return {name:lineup[car].name,top:r1(fastest(car,o),0),dry:of('dry'),snow:of('snow')}}
if(process.argv[1]?.endsWith('figure.mjs')){
  const what=process.argv[2]||'all',ids=/^[\d,]+$/.test(what)?what.split(',').map(Number):lineup.map((_,i)=>i)
  if(what==='compare'){
    const {prove}=await import('./guida-veri.js');let inside=0,all=0,cars=0
    for(const [i,p] of Object.entries(prove)){const o={fisica:1,assist:'sport',weather:'dry'},a=sprint(+i,o),own={s60:a.s60,quarter:a.quarter,stop:halt(+i,o),g:circle(+i,o)};let fits=true
      const text=[['s60','0 to 60',2,10],['quarter','quarter mile',2,10],['stop','60 to 0',0,8],['g','side grip',2,8]].map(([k,say,n,most])=>{if(p[k]==null)return say+' '+own[k].toFixed(n)+' (no test)'
        const off=(own[k]/p[k]-1)*100,good=abs(off)<=most;all++;if(good)inside++;else fits=false;return say+' '+own[k].toFixed(n)+' : '+p[k].toFixed(n)+' ('+(off>0?'+':'')+off.toFixed(1)+' %'+(good?')':', outside)')})
      if(fits)cars++;console.log(lineup[i].name.padEnd(14),text.map(t=>t.padEnd(32)).join(''),p.like)}
    console.log(inside+' of '+all+' figures within the tolerance, '+cars+' of '+Object.keys(prove).length+' cars with all of theirs')
    process.exit()
  }
  const rows=ids.map(i=>{const f=figures(i);if(what!=='write')console.log(JSON.stringify([i,f]));return f})
  if(what==='write'){
    const {writeFileSync}=await import('node:fs')
    writeFileSync(new URL('../src/figure-dati.js',import.meta.url),'// Written by tools/figure.mjs, do not edit: what the driving model gives for each vehicle in Sport. s60 s from 0 to 60 mph, quarter s and trap mph of the quarter\n// mile, top mph, stop ft from 60 mph, g to the side; dry and on ploughed snow.\nexport const figure=[\n'+rows.map(f=>'  '+JSON.stringify(f)).join(',\n')+'\n]\n')
    const g=x=>x.toFixed(2).replace(/^0/,'')
    console.log('| Vehicle | 0 to 60 mph, s | Quarter mile, s | 60 to 0 mph, ft | Side grip, g | Top speed, mph | Snow: 0 to 60, s | Snow: 60 to 0, ft | Snow: side grip, g |\n|---|---|---|---|---|---|---|---|---|')
    for(const f of rows)console.log(`| ${f.name} | ${f.dry.s60.toFixed(1)} | ${f.dry.quarter.toFixed(1)} | ${f.dry.stop} | ${g(f.dry.g)} | ${f.top} | ${f.snow.s60?.toFixed(1)??'-'} | ${f.snow.stop} | ${g(f.snow.g)} |`)
  }
}
