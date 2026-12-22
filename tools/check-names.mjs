// Every word that stands beside a real road: a list, and a picture of each board from where a driver reads it.
//   node tools/check-names.mjs <road>[,<road>...] [--out=temp/names] [--only=road|place] [--find=<text in the board>] [--from=m] [--to=m]
//                              [--style=afternoon] [--weather=3] [--list] [--max=80] [--all] [--near=1] [--pick=<text>[@metre];<text>...]
// A road may carry its own light and weather, ny23a:sunset:2 (0 changing, 1 after rain, 2 rain, 3 dry, 4 snow, 5 storm); the same road twice
// in a row stays in one page. --near=.5: from half the distance. --pick: these boards only, in this order.
// It writes <out>/<road>.md (metre, side, distance from the road, size, kind, words), <out>/<road>/*.png (each picture has exactly the pixels
// of a 4K frame at 100 %: a small window of the driver's view, not an enlargement) and <out>/<road>.jpg, the contact sheet.
// --not=<regex>: leave these out (markers). --studio: the photo studio takes the pictures (tools/studio.mjs), all roads at once and without the line.
// --list: the list only, without a browser. --all: also boards that say what an earlier one said (chevrons, bends, limits).
// The boards come from the modules themselves (one Node process per road, with a canvas that only takes notes, as in tests/insegne-check.mjs):
// the road signs from sign-sites.js and sign-layout.js, everything else from the faces with a sign code in real-buildings.js, real-luoghi.js, arredo.js.
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
const {min,max,abs,hypot,floor,round,sign}=Math
const opt=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{const [k,...v]=a.slice(2).split('=');return [k,v.join('=')||true]})),roads=(process.argv[2]??'').split(',').filter(a=>a&&!a.startsWith('--'))

if(opt.collect){ // ---- one road, in its own process
  globalThis.__route=opt.collect;globalThis.location={search:''}
  const lung=(t,f)=>t.length*.6*parseFloat(/([\d.]+)px/.exec(f)?.[1]??10),tele=[],scritte=[]
  class Penna{
    constructor(cv){Object.assign(this,{canvas:cv,m:[1,0,0,1,0,0],pila:[],font:'10px x',textAlign:'start',tav:null})}
    save(){this.pila.push([this.m.slice(),this.font,this.textAlign,this.tav])}
    restore(){const p=this.pila.pop();if(p)[this.m,this.font,this.textAlign,this.tav]=p}
    mul(a,b,c,d,e,f){const [A,B,C,D,E,F]=this.m;this.m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]}
    translate(x,y){this.mul(1,0,0,1,x,y)} scale(x,y){this.mul(x,0,0,y??x,0,0)} rotate(a){this.mul(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0)}
    setTransform(a,b,c,d,e,f){this.m=typeof a==='number'?[a,b,c,d,e,f]:[1,0,0,1,0,0]}
    area(x,y,w,h){const [a,b,c,d,e,f]=this.m,q=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([x,y])=>[a*x+c*y+e,b*x+d*y+f]),X=q.map(p=>p[0]),Y=q.map(p=>p[1]);return [min(...X),min(...Y),max(...X),max(...Y)]}
    rect(x,y,w,h){this.r=this.area(x,y,w,h)} clip(){if(this.r)this.tav={q:this.r}}
    measureText(t){return {width:lung(t,this.font),actualBoundingBoxAscent:7,actualBoundingBoxDescent:2}}
    fillText(t){let su=this.tav?.q;if(!su){const R=this.canvas.height/32,r=floor(this.m[5]/R);su=[0,r*R,this.canvas.width,r*R+R]}scritte.push({tela:this.canvas,t:String(t),su})}
    // lettering drawn as outlines (sign-font.js) tells its words this way
    parola(t){this.fillText(t)}
  }
  const muto=()=>({addColorStop(){}}),tela=()=>{const cv={width:300,height:150,style:{},toDataURL:()=>'',addEventListener(){},removeEventListener(){}};let g=null;cv.getContext=()=>g??=new Proxy(new Penna(cv),{get:(t,k)=>k in t?typeof t[k]==='function'?t[k].bind(t):t[k]:k==='getImageData'||k==='createImageData'?(a,b,w,h)=>({width:w??a,height:h??b,data:new Uint8ClampedArray((w??a)*(h??b)*4)}):muto,set:(t,k,v)=>(t[k]=v,true)});tele.push(cv);return cv}
  const cosa=t=>t==='canvas'?tela():{style:{},addEventListener(){},removeEventListener(){},setAttribute(){},appendChild(){},complete:false}
  const {real,roadPoint,heading}=await import('../src/route.js'),{loadRealBuildings}=await import('../src/real-buildings.js'),{loadLuoghi}=await import('../src/real-luoghi.js'),{presso}=await import('../src/real-viali.js'),{C}=await import('../src/real-casa.js')
  const {roadSigns}=await import('../src/sign-sites.js'),{faces}=await import('../src/sign-layout.js'),{kits}=await import('../src/sign-kits.js')
  const out=[]
  for(const s of roadSigns){const p=roadPoint(s.d,s.x);for(const [i,b] of s.boards.entries()){const f=faces[b.cell],k=kits[f.kit??b.kind],v=b.back?-1:1
    out.push({sorta:'road',d:s.d,l:+(s.x+(b.dx??0)).toFixed(1),kind:b.kind,t:f.label||f.route||b.kind+' '+b.cell,w:k.w,h:k.h,c:[p.x+(b.dx??0)*Math.cos(s.yaw),p.y+b.h,p.z+(b.dx??0)*Math.sin(s.yaw)],n:[-Math.sin(s.yaw)*v,0,Math.cos(s.yaw)*v],i})}}
  globalThis.document={createElement:cosa,createElementNS:(n,t)=>cosa(t),body:cosa('div'),head:cosa('div'),addEventListener(){}};globalThis.Image??=class{constructor(){return cosa('img')}}
  const u=new Proxy({probe:{value:null}},{get:(t,k)=>k in t?t[k]:(t[k]={value:null})}),houses=loadRealBuildings(u),places=loadLuoghi(u,houses);delete globalThis.document
  const grande=places.userData.atlas?.cv??scritte.map(s=>s.tela).sort((a,b)=>b.height*b.width-a.height*a.width)[0],AW=grande?.width??1,AH=grande?.height??1,visti=new Set(),facce=[]
  if(process.env.FULL_)console.error(opt.collect,'places atlas',AW+'x'+AH,'used to',round(max(...scritte.filter(s=>s.tela===grande).map(s=>s.su[3]))))
  const dice=(U,V,row)=>{const cu=(min(...U)+max(...U))/2,cv=(min(...V)+max(...V))/2,mie=scritte.filter(s=>s.tela===grande&&s.su[0]/AW<=cu&&s.su[2]/AW>=cu&&s.su[1]/AH<=1-cv/32&&s.su[3]/AH>=1-cv/32).map(s=>s.t)
    return mie.length&&!(min(...U)<.001&&max(...U)>.999)?[...new Set(mie)].join(' / '):scritte.filter(s=>s.tela!==grande)[31-row]?.t??''}
  for(const o of [houses,places])o.traverse(m=>{const g=m.geometry;if(!g?.attributes?.info||!g.attributes.nrm||visti.has(g)||/far|Wires|smoke|Shrub/.test(m.name))return;visti.add(g)
    m.updateWorldMatrix(true,false);const e=m.matrixWorld.elements,p=g.attributes.position,inf=g.attributes.info,no=g.attributes.nrm,uv=g.attributes.wuv,I=g.index,N=I?I.count:p.count;let prima=null
    for(let i=0;i<N;i+=3){const J=[0,1,2].map(j=>I?I.getX(i+j):i+j),c=round(inf.getX(J[0]));if(c!==C.SIGN&&c!==C.NEON)continue
      const P=J.map(q=>[p.getX(q)+e[12],p.getY(q)+e[13],p.getZ(q)+e[14]]),n=[0,1,2].map(k=>no.array[J[0]*no.itemSize+k]),l=hypot(...n)||1,V=n.map(v=>v/l),W=J.map(j=>[uv.getX(j),uv.getY(j)])
      if(prima&&prima.i===i-3&&prima.n.every((v,k)=>abs(v-V[k])<.02)&&P.some(a=>prima.P.some(b=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<.01))){prima.P.push(...P);prima.W.push(...W);prima=null;continue}
      prima={i,n:V,P:[...P],W:[...W],row:inf.getY(J[0]),neon:c===C.NEON};facce.push(prima)}})
  for(const f of facce){const c=[0,1,2].map(k=>(min(...f.P.map(p=>p[k]))+max(...f.P.map(p=>p[k])))/2),s=presso(c[0],c[2]),t=dice(f.W.map(w=>w[0]),f.W.map(w=>w[1]),f.row)
    const w=max(...f.P.flatMap(a=>f.P.map(b=>hypot(a[0]-b[0],a[2]-b[2])))),h=max(...f.P.map(p=>p[1]))-min(...f.P.map(p=>p[1]))
    if(s.d<-60||s.d>real.length+60)continue;out.push({sorta:'place',d:round(s.d),l:+s.l.toFixed(1),kind:f.neon?'lit sign':'board',t,w:+w.toFixed(2),h:+h.toFixed(2),c,n:f.n})}
  // where a driver reads it: in his lane, on the side it faces, not too flat
  for(const b of out){let best=-1e9;const v_=+(opt.near||1),far=max((b.kind==='board'||b.kind==='lit sign'?9:16)*min(1,v_*1.1),min(60,26*v_*max(b.w,b.h*.8)));for(let k=-70;k<=70;k+=2){const d=b.d+k;if(d<4||d>real.length-4)continue;const l=k<0?1.6:-1.6,p=roadPoint(d,l,1.25),v=[p.x-b.c[0],p.y-b.c[1],p.z-b.c[2]],L=hypot(...v),cs=(v[0]*b.n[0]+v[1]*b.n[1]+v[2]*b.n[2])/L,q=min(cs,.92)-abs(L-far)/far*.35-(L<6?2:0);if(q>best){best=q;b.eye=[p.x,p.y,p.z];b.from=d;b.dist=+L.toFixed(1);b.cos=+cs.toFixed(2)}}}
  out.sort((a,b)=>a.d-b.d||a.l-b.l);process.stdout.write('\n@@'+JSON.stringify(out));process.exit(0)
}

let turno=null,aperta=null // the turn on the graphics card, and the page of the road that is open
const home=path.resolve(String(opt.out||'temp/names'));fs.mkdirSync(home,{recursive:true})
const raccolte={},raccolta=id=>raccolte[id]??=JSON.parse(execFileSync(process.execPath,[import.meta.filename,'x','--collect='+id,'--near='+(opt.near||1)],{encoding:'utf8',maxBuffer:1e9,stdio:['ignore','pipe','inherit']}).split('\n@@').pop())
const errors=[],w=720,h=440,attese=[]
const chiudi=async()=>{const b=aperta?.browser;aperta=null;await b?.close()}
try{for(const voce of roads){
  const [id,stile,tempo]=voce.split(':'),coda=stile?`-${stile}${tempo??''}`:''
  let L=raccolta(id)
  const righe=L.map(b=>`| ${b.d} | ${b.l>0?'right':'left'} ${abs(b.l).toFixed(0)} | ${b.w.toFixed(2)} x ${b.h.toFixed(2)} | ${b.kind} | ${b.t.replace(/\|/g,' / ')||'(picture)'} |`)
  fs.writeFileSync(path.join(home,id+'.md'),`# ${id}: ${L.length} boards\n\n| metre | side, m from the road | size m | kind | words |\n|---|---|---|---|---|\n${[...new Set(righe)].join('\n')}\n`)
  console.log(voce,L.length,'boards,',new Set(L.map(b=>b.t)).size,'different texts ->',path.join(home,id+'.md'))
  if(opt.list)continue
  L=L.filter(b=>(!opt.only||b.sorta===opt.only)&&(!opt.find||new RegExp(opt.find,'i').test(b.t+' '+b.kind))&&b.d>=+(opt.from??-1e9)&&b.d<=+(opt.to??1e9)&&abs(b.l)<130&&b.w*b.h>.02)
  if(opt.not)L=L.filter(b=>!new RegExp(opt.not,'i').test(b.t+' '+b.kind))
  if(opt.pick)L=opt.pick.split(';').map(v=>{const [re,m]=v.split('@'),q=L.filter(b=>new RegExp(re,'i').test(b.t+' '+b.kind));if(m)q.sort((a,b)=>abs(a.d-m)-abs(b.d-m));if(!q.length)console.log('not found: '+v);return q[0]}).filter(Boolean)
  else if(!opt.all){const visto=new Set();L=L.filter(b=>{const k=b.kind+b.t;if(visto.has(k))return false;visto.add(k);return true})}
  L=L.slice(0,+(opt.max||80));if(!L.length)continue
  const dir=path.join(home,id+coda),files=[];fs.mkdirSync(dir,{recursive:true})
  if(opt.studio){
    const banco=path.resolve(import.meta.dirname,'../temp/studio'),fov=2*Math.atan(Math.tan(50*Math.PI/360)*h/2160)*180/Math.PI,nomi=[]
    for(let k=0;k*40<L.length;k++){
      const items=L.slice(k*40,k*40+40).map((b,i)=>{const f=path.join(dir,`${String(k*40+i).padStart(3,'0')}-d${b.d}.png`);fs.rmSync(f,{force:true});files.push([f,`${b.d} ${b.l>0?'R':'L'}${abs(b.l).toFixed(0)} · ${b.dist} m · ${b.t.slice(0,46)}`])
        return {d:b.from,style:String(stile||opt.style||'afternoon'),view:0,weather:+(tempo??opt.weather??3),l:b.from<b.d?1.4:-1.4,cam:{at:b.eye,to:b.c,fov},file:f.replaceAll('\\','/')}})
      const nome=`SIGNS-${id}${coda}-${process.pid}-${k}`,bozza=path.join(banco,nome+'.new');fs.writeFileSync(bozza,JSON.stringify({road:id,width:w,height:h,quality:null,qs:'',items}));fs.renameSync(bozza,path.join(banco,'in',nome+'.json'));nomi.push(path.join(banco,'out',nome+'.json'))
    }
    attese.push({id,coda,files,nomi});continue
  }
  process.env.LEAN??='1';const {gpu,port,chrome}=await import('./gpu.mjs')
  try{
    if(aperta?.id!==id){
      await chiudi();if(turno)await turno.yield();turno??=await gpu('shared')
      const PORT=await port(),browser=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']}),page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});aperta={id,browser,page,at:-1e9}
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))});page.on('pageerror',m=>errors.push(String(m).slice(0,400)))
      await page.goto(`http://localhost:${PORT}/?test=1&samples=4&route=${id}`+(process.env.QS?'&'+process.env.QS:''));await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
      await page.evaluate(async()=>{const {app,game}=window;app.prefs.quality=(await import('/src/fidelity.js')).profiles.length-1;app.prefs.dynamic=false;app.plan=null;app.quality()
        const vera=game.positionCamera.bind(game);game.positionCamera=(s,o)=>{vera(s,o);const b=window.posa;if(!b)return;const c=game.camera;c.position.set(...b.eye);c.near=.3;c.fov=b.fov;c.up.set(0,1,0);c.lookAt(...b.c);c.updateProjectionMatrix();c.updateMatrixWorld();game.u.eyePos.value.copy(c.position);game.car.visible=false}})
    }
    const {page}=aperta;aperta.at=-1e9;await page.evaluate(v=>{window.game.rig.weather=v},+(tempo??opt.weather??3))
    for(const [i,b] of L.entries()){
      const fov=2*Math.atan(Math.tan(50*Math.PI/360)*h/2160)*180/Math.PI
      await page.evaluate(async({b,fov,n,style})=>{window.posa={eye:b.eye,c:b.c,fov};for(let i=0;i<n;i++){window.show(b.from,style,0,null,b.from<b.d?1.4:-1.4);await new Promise(r=>setTimeout(r,90))}},{b,fov,n:abs(b.d-aperta.at)>260?22:abs(b.d-aperta.at)>60?9:4,style:String(stile||opt.style||'afternoon')});aperta.at=b.d
      const f=path.join(dir,`${String(i).padStart(3,'0')}-d${b.d}.png`);await page.screenshot({path:f});files.push([f,`${b.d} ${b.l>0?'R':'L'}${abs(b.l).toFixed(0)} · ${b.dist} m · ${b.t.slice(0,46)}`])}
  }catch(e){errors.push('STOPPED at '+voce+': '+String(e).slice(0,300));await chiudi()}
  foglio(id,coda,files)
}
for(const {id,coda,files,nomi} of attese){
  for(const n of nomi){const t0=Date.now();while(!fs.existsSync(n)&&Date.now()-t0<25*60e3)await new Promise(r=>setTimeout(r,1500));const r=fs.existsSync(n)?JSON.parse(fs.readFileSync(n,'utf8')):{errors:['no answer from the studio: '+n]};errors.push(...(r.errors||[]).map(String));console.log(id+coda,r.ok?'done':'NOT done',r.seconds??'','s')}
  foglio(id,coda,files.filter(([f])=>fs.existsSync(f)))
}}finally{await chiudi();turno?.()}
// the contact sheet, 24 to a page
function foglio(id,coda,files){for(let k=0;k*24<files.length;k++){const out=path.join(home,`${id}${coda}${opt.tag?'-'+opt.tag:''}${k?'-'+(k+1):''}.jpg`);execFileSync(process.execPath,['tools/sheet.mjs',out,'4','720',...files.slice(k*24,k*24+24).map(([f,l])=>f+'='+l.replace(/=/g,' '))],{stdio:'inherit'})}}
if(errors.length)console.log('ERRORS\n'+[...new Set(errors)].slice(0,8).join('\n'))
