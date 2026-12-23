// The board of the opening film on one sheet: every shot in its order with its length and its letters, and below them the film as a line: cuts, beats, sound.
//   node tools/intro-board.mjs [out.jpg]            the board (stills from temp/, or the pictures of a take: TAKE=rough)
//   node tools/intro-board.mjs type [out.jpg]       the letters in motion, six moments of each
//   node tools/intro-board.mjs film                  the whole film from the stills, letters and cuts as they will be, for `TAKE=animatic node tools/intro.mjs cut`
// A small page without the game.
import fs from 'node:fs'
import path from 'node:path'
import {gpu,port,chrome} from './gpu.mjs'
import {cuts,LENGTH,FPS,events} from './intro-shots.js'
process.env.FIRST??='intro'
import http from 'node:http'
const root=path.resolve(import.meta.dirname,'..'),home=path.join(root,'temp/'),args=process.argv.slice(2),type=args[0]==='type',film=args[0]==='film';if(type||film)args.shift()
const out=path.resolve(args[0]??path.join(home,type?'type.jpg':'board.jpg'))
// The still that stands for a shot, until there is a take of it; notes: what happens, how the camera moves.
const notes=JSON.parse(fs.readFileSync(path.join(home,'board.json'),'utf8'))
const f32=path.join(home,'sound.f32');let peaks=[]
if(fs.existsSync(f32)){const b=fs.readFileSync(f32),a=new Float32Array(b.buffer,b.byteOffset,b.byteLength>>3),n=1600,w=Math.floor(a.length/n);for(let i=0;i<n;i++){let m=0;for(let j=i*w;j<(i+1)*w;j++)m=Math.max(m,Math.abs(a[j]));peaks.push(+m.toFixed(3))}}
const draw=async({cuts,notes,LENGTH,FPS,events,peaks,type,only,film})=>{
  await (await import('/src/carattere.js')).layType()
  const v='?v='+Date.now(),S=(await import('/tools/intro-shots.js'+v)).shots
  const html=await (await fetch('/index.html')).text(),doc=new DOMParser().parseFromString(html,'text/html');document.body.append(document.adoptNode(doc.querySelector('.av-mark')))
  const pic=async src=>{if(!src)return null;try{const i=new Image();i.src=src;await i.decode();return i}catch{return null}}
  const T=film?1280:type?480:640,H=T*9/16,cols=type?6:4,list=type?cuts.filter(c=>notes[c.name]?.type&&(!only||only.includes(c.name))):cuts,foot=type?24:64,rows=type?list.length:Math.ceil(list.length/cols),bar=type?0:250
  const c=document.createElement('canvas');c.width=cols*T+(cols+1)*8;c.height=rows*(H+foot+8)+bar+16;const x=c.getContext('2d');x.fillStyle='#0c0d0e';x.fillRect(0,0,c.width,c.height)
  const seen=new Map(),tile=async(k,X,Y,t)=>{
    const n=notes[k.name]??{},i=seen.has(k.name)?seen.get(k.name):seen.set(k.name,await pic(n.still&&(/^\//.test(n.still)?n.still:'/temp/'+n.still))).get(k.name),s=new OffscreenCanvas(T,H),y=s.getContext('2d'),push=film?1+.022*t:1
    x.save();x.beginPath();x.rect(X,Y,T,H);x.clip();x.fillStyle='#1b2024';x.fillRect(X,Y,T,H)
    if(i)x.drawImage(i,X-(push-1)*T/2,Y-(push-1)*H/2,T*push,H*push);else if(n.paint)new Function('x','W','H',n.paint)((x.translate(X,Y),x),T,H),x.translate(-X,-Y)
    const shot=S[k.name],f={board:true,px:n.px??{}}
    // The change to the picture of the page and the light that goes down, about as the finishing does it.
    if(shot?.plate){const p=seen.get('plate')??seen.set('plate',await pic(shot.plate.src)).get('plate');if(p){x.globalAlpha=shot.plate.mix(t);x.drawImage(p,X,Y,T,H);x.globalAlpha=1}}
    const fin=typeof shot?.fin==='function'?shot.fin(t):shot?.fin
    for(const w of film&&k.name!=='neve'?[]:fin?.win??[]){if(w.at.isVector3)continue;const l=new OffscreenCanvas(T,H),z=l.getContext('2d'),id=z.createImageData(T,H);for(let b=0;b<H;b++)for(let a=0;a<T;a++){const dx=(a/T-w.at[0])*T/H/w.r[0],dy=(1-b/H-w.at[1])/w.r[1],e=Math.exp(-(dx*dx+dy*dy)*(w.hard??1.4)),i=(b*T+a)*4;for(let c=0;c<3;c++)id.data[i+c]=255*Math.min(1,Math.max(0,1+(w.gain[c]-1)*e))**.4545;id.data[i+3]=255}z.putImageData(id,0,0);x.globalCompositeOperation='multiply';x.drawImage(l,X,Y);x.globalCompositeOperation='source-over'}
    for(const w of ['behind','over'])if(shot?.[w]){y.clearRect(0,0,T,H);y.save();shot[w](y,t,T,H,f);y.restore()
      if(w==='behind'&&n.front){y.save();y.globalCompositeOperation='destination-out';y.beginPath();for(const poly of n.front){poly.forEach(([a,b],j)=>y[j?'lineTo':'moveTo'](a*T,b*H));y.closePath()}y.fill();y.restore()}
      x.drawImage(s,X,Y)}
    x.restore()
  }
  // Every picture, bottom line first, to the receiver, as a take of the game would send it.
  if(film){
    const l=new OffscreenCanvas(T,H),z=l.getContext('2d',{willReadFrequently:true});z.setTransform(1,0,0,-1,0,H)
    // (every 20th only, the receiver puts copies between them; more of the title)
    for(const k of cuts){if(only&&!only.includes(k.name))continue;const step=k.name==='neve'?5:20;for(let i=0;i<k.n;i+=step){await tile(k,0,0,i/FPS);z.drawImage(c,0,0,T,H,0,0,T,H);const a=await fetch(film+'/'+k.name+'/'+i+'/'+Math.min(step,k.n-i),{method:'POST',body:z.getImageData(0,0,T,H).data});if(!a.ok)throw Error('not stored')}}
    return ''
  }
  let at=0
  for(const [i,k] of list.entries()){
    const n=notes[k.name]??{}
    if(type){for(let j=0;j<cols;j++){const t=n.type[j],X=8+j*(T+8),Y=8+i*(H+foot+8);await tile(k,X,Y,t);x.fillStyle='#8a9298';x.font='400 14px Officina';x.textAlign='left';x.fillText(k.name+'  '+t.toFixed(2)+' s',X+2,Y+H+17)}continue}
    const X=8+(i%cols)*(T+8),Y=8+Math.floor(i/cols)*(H+foot+8);await tile(k,X,Y,n.t??k.n/FPS*.6)
    x.textAlign='left';x.fillStyle='#ffbf31';x.font='600 19px Officina';x.fillText((i+1)+'  '+(k.from/FPS).toFixed(1)+' s',X+2,Y+H+22);x.fillStyle='#f7f5ee';x.fillText(k.n+' pictures  '+(k.n/FPS).toFixed(1)+' s',X+130,Y+H+22)
    x.fillStyle='#a9b0b5';x.font='400 15.5px Officina';x.fillText(n.what??'',X+2,Y+H+41);x.fillText(n.move??'',X+2,Y+H+59)
  }
  if(!type){
    // The film as a line.
    const Y=8+rows*(H+foot+8)+14,W=c.width-16,px=f=>8+f/LENGTH*W,hue={1:'#2c4a63',2:'#2f5d63',3:'#9c5a18',4:'#8fa3b5'}
    for(const k of cuts){const n=notes[k.name]??{};x.fillStyle=hue[n.act]??'#444';x.fillRect(px(k.from)+1,Y,px(k.n)-10,46);x.fillStyle='#f7f5ee';x.font='600 15px Officina';x.textAlign='left';x.save();x.beginPath();x.rect(px(k.from)+1,Y,px(k.n)-10,46);x.clip();x.fillText(k.name,px(k.from)+6,Y+19);x.font='400 13px Officina';x.fillText(String(k.n),px(k.from)+6,Y+37);x.restore()}
    for(let b=0;b*20<=LENGTH;b++){x.fillStyle=b%4?'#4a5157':'#a9b0b5';x.fillRect(px(b*20),Y+50,1.5,b%4?7:12)}
    x.fillStyle='#ffbf31';for(const [k,v] of Object.entries(events))for(const f of [v].flat()){x.fillRect(px(f)-1,Y+64,2.5,14);x.font='400 12px Officina';x.save();x.translate(px(f)+4,Y+76);x.fillText(k,0,0);x.restore()}
    const m=Y+150;x.fillStyle='#7e98a8';for(const [i,p] of peaks.entries())x.fillRect(8+i/peaks.length*W,m-p*62,W/peaks.length*.8,Math.max(1,p*124))
    x.fillStyle='#8a9298';x.font='400 14px Officina';x.textAlign='left';x.fillText('Cuts, beats (20 pictures, 72 a minute), what the sound has to meet, the sound itself. '+LENGTH+' pictures, '+(LENGTH/FPS).toFixed(1)+' s.',8,Y+230)
  }
  const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.9)),u=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)
}
let film_=null,server=null;const store=path.join(home,'take/animatic')
if(film){
  for(const k of cuts)if(!process.env.ONLY||process.env.ONLY.split(',').includes(k.name))fs.rmSync(path.join(store,k.name),{recursive:true,force:true})
  server=http.createServer((q,a)=>{a.setHeader('Access-Control-Allow-Origin','*');a.setHeader('Access-Control-Allow-Private-Network','true');if(q.method==='OPTIONS'){a.setHeader('Access-Control-Allow-Headers','*');return a.end()}
    const [name,i,n]=q.url.slice(1).split('/'),dir=path.join(store,name.replace(/\W/g,'')),no=j=>path.join(dir,String(+i+j).padStart(4,'0'));fs.mkdirSync(dir,{recursive:true});const w=fs.createWriteStream(no(0));q.pipe(w);w.on('finish',()=>{for(let j=1;j<+n;j++)fs.linkSync(no(0),no(j));a.end('ok')})})
  await new Promise(r=>server.listen(0,'127.0.0.1',r));film_='http://127.0.0.1:'+server.address().port
}
const free=await gpu('small'),PORT=await port(),browser=await chrome({args:['--force-color-profile=srgb']})
try{
  const page=await browser.newPage({viewport:{width:640,height:360},deviceScaleFactor:1});page.on('pageerror',e=>console.log('PAGE',String(e).slice(0,300)));page.on('console',m=>{if(m.type()==='error')console.log('PAGE',m.text().slice(0,200))})
  await page.goto(`http://localhost:${PORT}/tools/still.js`)
  fs.mkdirSync(path.dirname(out),{recursive:true});const pic=await page.evaluate(draw,{cuts,notes,LENGTH,FPS,events,peaks,type,film:film_,only:process.env.ONLY?.split(',')});if(film)for(const k of cuts)fs.writeFileSync(path.join(store,k.name,'size.json'),JSON.stringify({W:1280,H:720,n:k.n}));else fs.writeFileSync(out,Buffer.from(pic,'base64'));console.log(film?'pictures in '+path.relative(root,store):path.relative(root,out))
}finally{await browser.close();free();server?.close()}
