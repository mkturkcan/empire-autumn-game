// The letters of the opening film (tools/intro-shots.js draws them into the picture, tools/intro-board.mjs shows them alone).
// Two faces, both the game's own (src/carattere.js): Empire, slanted, for what is big; Officina for what is small and exact.
// Few things, each of them made for its picture: the name of the road where a drive begins, one line of names on the mountain, three numerals that stand
// on the road behind the cars, the name of the game. Everything moves on the beat and is over before it is noticed.
const {sin,cos,PI,min,max,exp,abs,pow,round}=Math
export const white='#f7f5ee',gold='#ffbf31',slant=Math.tan(9.6*PI/180)
export const clamp=(x,a=0,b=1)=>min(b,max(a,x)),ease=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)},out=(a,b,t,p=4)=>1-pow(1-clamp((t-a)/(b-a)),p),mix=(a,b,k)=>a+(b-a)*k
// (small type moves on twos, as drawn films do; the big letters move with every picture)
// One axis for all that is read: far enough in that a window of 4 by 3 still shows it whole (the film fills the window, src/prologo.js).
export const axis=.14
export const twos=t=>round(t*12)/12

export const line=(x,H,text,X,Y,{size=.024,weight=600,alpha=1,color=white,align='left',track=.012,face='Officina'}={})=>{
  x.font=weight+' '+size*H+'px '+face;x.letterSpacing=track*size*H+'px';x.textAlign=align;x.textBaseline='alphabetic';x.globalAlpha=alpha;x.fillStyle=color;x.fillText(text,X,Y);x.globalAlpha=1
}
const width=(x,H,text,{size=.024,weight=600,track=.012,face='Officina'}={})=>{x.font=weight+' '+size*H+'px '+face;x.letterSpacing=track*size*H+'px';return x.measureText(text).width}

// ---- Where we are: two strokes of the centre line of the road, then its number and its name ----
export function place(x,t,W,H,number,name,{at=.3,X=axis,Y=.852,size=.029,alpha=1}={}){
  const u=twos(t)-at;if(u<0)return
  const h=size*H,cap=h*.7,left=X*W,base=Y*H,bar=h*.115,gap=h*.13,up=out(0,.25,u,3),go=out(.083,.5,u,4)
  x.save();x.globalAlpha=alpha;x.fillStyle=gold
  // the bars grow out of the ground, in the slant of the name of the game
  for(let i=0;i<2;i++){const l=left+i*(bar+gap),H1=cap*1.36*up,y0=base+cap*.18;x.beginPath();x.moveTo(l,y0);x.lineTo(l+bar,y0);x.lineTo(l+bar+H1*slant,y0-H1);x.lineTo(l+H1*slant,y0-H1);x.closePath();x.fill()}
  // the words come out from behind them
  const from=left+2*bar+gap+cap*.62,a=width(x,H,number,{size}),b=width(x,H,name,{size,weight:400}),all=a+h*.62+b
  x.beginPath();x.rect(from-h*.05,base-h*1.2,(all+h*.4)*go,h*1.7);x.clip();const s=(go-1)*h*1.1
  line(x,H,number,from+s,base,{size,alpha});line(x,H,name,from+a+h*.62+s,base,{size,weight:400,alpha});x.restore()
}

// ---- The two names. One reads: A game by Mehmet Kerem Turkcan and Katherine Rodriguez ----
// left: where the lines begin, Y: foot of the first name, size: of the names. at: when each of the three lines begins to rise.
export function names(x,t,W,H,{at=[.29,.46,.83],off=99,left=axis,Y=.8,size=.052,alpha=1}={}){
  const h=size*H,rows=[[['A game by',400,.74]],[['Mehmet Kerem Turkcan',600,1]],[['and ',400,1],['Katherine Rodriguez',600,1]]],feet=[Y*H-h*1.26,Y*H,Y*H+h*1.2]
  for(const [i,row] of rows.entries()){
    const u=t-at[i];if(u<=0)continue
    const k=out(0,.42,u,5),a=alpha*ease(0,.12,u)*(1-ease(off,off+.3,t));let l=left*W
    x.save();x.beginPath();x.rect(l-h,feet[i]-h*.98,W,h*1.28);x.clip()
    for(const [text,weight,scale] of row){const o={size:size*scale,weight,track:.012,alpha:a};line(x,H,text,l,feet[i]+(1-k)*h*1.05,o);l+=width(x,H,text,o)}
    x.restore()
  }
}

// ---- A numeral that stands on the road. board: its foot and its size on the screen, {x,y,h} in pixels, tilt of the road in radians ----
export function numeral(x,t,text,{X,Y,h,tilt=0,color=gold,from=1,alpha=1,travel=.21}={}){
  // It arrives from the side within five pictures, each of them the mean of eight, and never quite stands still.
  const n=t<travel?8:1,creep=1+.012*t
  for(let i=0;i<n;i++){
    const u=t+i/n/48,k=out(0,travel,u,3.2),dx=from*(1-k)*h*2.1
    x.save();x.translate(X+dx,Y);x.rotate(tilt);x.scale(creep,creep);x.font='800 '+h/.7+'px Empire';x.letterSpacing='0px';x.textAlign='center';x.textBaseline='alphabetic'
    if(n>1)x.globalCompositeOperation='lighter' // (light adds up: the mean of all of them)
    x.globalAlpha=alpha/n;x.fillStyle=color;x.fillText(text,0,0);x.restore()
  }
}

// ---- The name of the game ----
// As the page draws it (index.html, .av-mark): the same outlines, so that the change to the page cannot be seen. x, y, w in parts of the picture.
export const titolo={x:axis,y:.15,w:1-2*axis}
let mark=null
const outlines=()=>mark??=[...document.querySelectorAll('.av-mark svg path')].map(p=>[new Path2D(p.getAttribute('d')),p.getAttribute('fill')])
export const setMark=list=>{mark=list.map(([d,f])=>[new Path2D(d),f])}
// t: seconds since it begins. EMPIRE comes from the left, AUTUMN from the right, along the slant of the letters; they meet on the beat.
export function name(x,t,W,H,{x:X,y:Y,w}=titolo,{travel=.25,shine=true}={}){
  if(t<0)return
  const k=w*W/929,n=t<travel?10:1,parts=outlines()
  for(let i=0;i<n;i++){
    const u=t+i/n/48,g=out(0,travel,u,3.4),dx=(1-g)*W*.62
    for(const [j,[p,c]] of parts.entries()){x.save();if(n>1)x.globalCompositeOperation='lighter';x.globalAlpha=(n>1?ease(0,.07,t):1)/n;x.translate(X*W+8*k+(j?dx:-dx),Y*H);x.scale(k,k);x.fillStyle=c;x.fill(p);x.restore()}
  }
  // One light runs over it, once.
  if(shine&&t>travel+.1&&t<travel+1.3){
    const s=(t-travel-.1)/1.2,q=mix(-.25,1.25,s*s*(3-2*s))*929,g=x.createLinearGradient(q-120,0,q+120,0);g.addColorStop(0,'#fff0');g.addColorStop(.5,'#fffc');g.addColorStop(1,'#fff0')
    x.save();x.translate(X*W+8*k,Y*H);x.scale(k,k);x.transform(1,0,-slant,1,60*slant,0);x.beginPath();x.rect(q-120-20,-10,280,140);x.restore();x.save();x.beginPath()
    for(const [p] of parts){x.save();x.translate(X*W+8*k,Y*H);x.scale(k,k);x.clip(p);x.transform(1,0,-slant,1,60*slant,0);x.fillStyle=g;x.globalAlpha=.55;x.fillRect(q-120,-10,240,140);x.restore()}x.restore()
  }
}
