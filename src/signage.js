import {CanvasTexture,SRGBColorSpace} from 'three'
import {real} from './route.js'
import {lite,lavish,small} from './leggero.js'
import {kits} from './sign-kits.js'
import {atlasSize,atlas,faces,deerCell,tunnelCell,shortRun} from './sign-layout.js'
import {stampa} from './sign-ny.js'
import {gothic} from './sign-type.js'

const white='#f3f2ea',ink='#111315',yellow='#f2b70f',green='#0d5f39',brown='#4e321b',routed='#eab53a',shieldBlack='#16181a'

function box(c,x,y,w,h,r,fill){
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  c.fillStyle=fill
  c.fill()
}
function polygon(c,points,fill){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath()
  c.fillStyle=fill
  c.fill()
}
function frame(c,{w,h,r},d,fill){
  box(c,d,d,w-2*d,h-2*d,Math.max(.003,r-d),fill)
}
// Highway sheeting after a few Adirondack winters: road film low on the
// face, a faint sun-bleached top edge and a scatter of grit and salt.
function grime(c,{w,h},seed){
  let s=seed*9301+49297
  const rnd=()=>(s=(s*16807)%2147483647)/2147483647
  c.save()
  for(let i=0;i<14;i++){
    const t=i/14
    c.fillStyle='rgba(58,48,36,'+(.05*t*t).toFixed(3)+')'
    c.fillRect(0,h*(.55+.45*t),w,h*.04)
  }
  c.fillStyle='rgba(255,255,255,.035)'
  c.fillRect(0,0,w,h*.12)
  for(let i=0;i<90;i++){
    const x=rnd()*w,y=rnd()*h,size=(.002+.005*rnd())*Math.max(w,h)
    c.fillStyle=rnd()<.7?'rgba(40,34,26,.10)':'rgba(255,255,250,.08)'
    c.fillRect(x,y,size,size*(.6+rnd()))
  }
  for(let i=0;i<5;i++){
    const x=rnd()*w
    c.fillStyle='rgba(50,42,30,.045)'
    c.fillRect(x,h*rnd()*.4,w*.006,h*(.3+.5*rnd()))
  }
  c.restore()
}

function diamond(c,D,d,r,fill){
  const a=D/2,k=d*Math.SQRT2
  c.beginPath()
  c.moveTo(a,k)
  c.arcTo(D-k,a,a,D-k,r)
  c.arcTo(a,D-k,k,a,r)
  c.arcTo(k,a,a,k,r)
  c.arcTo(a,k,D-k,a,r)
  c.closePath()
  c.fillStyle=fill
  c.fill()
}
function deer(c){
  // W11-3 leaping white-tailed deer, facing the direction of travel.
  c.fillStyle=ink;c.strokeStyle=ink
  c.beginPath();c.ellipse(470,520,150,62,-.18,0,Math.PI*2);c.fill()
  polygon(c,[[560,480],[640,372],[672,388],[612,520]],ink)
  c.beginPath();c.ellipse(676,372,46,24,.42,0,Math.PI*2);c.fill()
  polygon(c,[[700,378],[742,398],[736,410],[690,398]],ink)
  c.lineCap='round';c.lineJoin='round'
  c.lineWidth=15
  c.beginPath()
  c.moveTo(650,350);c.lineTo(630,284);c.lineTo(600,262)
  c.moveTo(632,296);c.lineTo(660,262)
  c.moveTo(636,316);c.lineTo(606,300)
  c.moveTo(664,350);c.lineTo(684,286);c.lineTo(716,270)
  c.moveTo(682,298);c.lineTo(704,262)
  c.stroke()
  c.lineWidth=30
  c.beginPath()
  c.moveTo(585,540);c.lineTo(650,600);c.lineTo(728,612)
  c.moveTo(560,552);c.lineTo(612,628);c.lineTo(690,660)
  c.moveTo(372,540);c.lineTo(300,600);c.lineTo(236,690)
  c.moveTo(400,560);c.lineTo(352,640);c.lineTo(292,720)
  c.stroke()
  polygon(c,[[330,482],[290,440],[300,470],[322,500]],ink)
}
function warning(c,sheet,cell){
  const D=sheet.w
  diamond(c,D,0,sheet.r,yellow)
  diamond(c,D,.011,sheet.r*.8,ink)
  diamond(c,D,.03,sheet.r*.55,yellow)
  c.scale(D/1000,D/1000)
  if(cell===deerCell){
    c.translate(500,500);c.scale(1.08,1.08);c.translate(-488,-490)
    deer(c)
  }else if(cell===3){
    // W8-14 falling rocks: scree leaves the cut on the right and lands
    // on the shoulder.
    c.translate(500,500);c.scale(1.12,1.12);c.translate(-505,-540)
    polygon(c,[[559,364],[758,710],[471,710],[564,641],[587,589],
      [538,542],[556,489],[537,421]],ink)
    polygon(c,[[452,374],[504,386],[496,435],[451,448],[419,409]],ink)
    polygon(c,[[392,497],[433,510],[449,559],[397,593],[350,567],[352,526]],ink)
    polygon(c,[[282,649],[330,631],[378,668],[360,711],[263,711],[252,681]],ink)
    polygon(c,[[427,644],[457,622],[502,644],[467,679],[431,677]],ink)
  }else{
    c.lineCap='butt';c.lineJoin='round'
    c.strokeStyle=ink
    c.beginPath()
    if(cell===2){
      // W1-5 winding road.
      c.translate(500,500);c.scale(1.1,1.1);c.translate(-506,-502)
      c.lineWidth=74
      c.moveTo(389,714);c.lineTo(389,694)
      c.arcTo(389,646,623,566,63)
      c.arcTo(623,566,500,477,55)
      c.arcTo(500,477,500,415,62)
      c.lineTo(500,415)
      c.stroke()
      polygon(c,[[407,435],[500,290],[593,435]],ink)
    }else{
      // W1-2 curve.
      c.translate(500,500);c.scale(1.22,1.22);c.translate(-500,-552)
      c.lineWidth=72
      c.moveTo(395,714);c.lineTo(395,609)
      c.bezierCurveTo(395,526,432,488,523,488)
      c.stroke()
      polygon(c,[[502,395],[626,488],[502,581]],ink)
    }
  }
}

function advisory(c,sheet,speed){
  const {w,h}=sheet
  frame(c,sheet,0,yellow)
  frame(c,sheet,.008,ink)
  frame(c,sheet,.02,yellow)
  gothic(c,speed,w/2,.165,.19,.36,ink,{weight:700})
  gothic(c,'MPH',w/2,.345,.075,.3,ink,{weight:700})
}
function limit(c,sheet,speed){
  const {w}=sheet
  frame(c,sheet,0,white)
  frame(c,sheet,.01,ink)
  frame(c,sheet,.022,white)
  gothic(c,'SPEED',w/2,.135,.085,.46,ink,{weight:600})
  gothic(c,'LIMIT',w/2,.265,.085,.46,ink,{weight:600})
  gothic(c,speed,w/2,.51,.25,.46,ink,{weight:700})
}

function distance(c,sheet,text,cell){
  const {w,h}=sheet
  const park=cell>=tunnelCell(0)&&cell<shortRun
  const ground=park?brown:yellow,face=park?routed:ink
  frame(c,sheet,0,ground)
  frame(c,sheet,.008,face)
  frame(c,sheet,.019,ground)
  if(park)gothic(c,text,w/2+.003,h/2+.003,.12,.5,'#2a1a0d',{weight:700})
  gothic(c,text,w/2,h/2,.12,.52,face,{weight:700})
}

function tunnel(c,sheet,label=''){
  // Adirondack Park routed-plank style: chocolate stain, chrome yellow.
  const {w,h}=sheet
  frame(c,sheet,0,brown)
  frame(c,sheet,.024,routed)
  frame(c,sheet,.038,brown)
  for(let i=0;i<9;i++){
    c.fillStyle='rgba(20,10,4,'+(.05+.04*(i%3))+')'
    c.fillRect(.04,.05+i*.093,w-.08,.006)
  }
  const line=(text,y,size)=>{
    gothic(c,text,w/2+.004,y+.004,size,.74,'#24160a',{weight:700})
    gothic(c,text,w/2,y,size,.74,routed,{weight:700})
  }
  if(label){const [t,u]=label.split('|');line(t,.3,.13);line(u,.6,.13);return}
  line('TUNNEL',.18,.15)
  line('TURN ON',.47,.095)
  line('HEADLIGHTS',.66,.095)
}

function shield(c,x,y,s,number){
  box(c,x,y,s,s,s*.06,shieldBlack)
  c.beginPath()
  c.moveTo(x+s*.13,y+s*.12)
  c.lineTo(x+s*.87,y+s*.12)
  c.lineTo(x+s*.87,y+s*.5)
  c.quadraticCurveTo(x+s*.87,y+s*.8,x+s*.5,y+s*.92)
  c.quadraticCurveTo(x+s*.13,y+s*.8,x+s*.13,y+s*.5)
  c.closePath()
  c.fillStyle=white
  c.fill()
  gothic(c,number,x+s*.5,y+s*.43,s*.3,s*.62,ink,{weight:700})
}
// I-5 place-name board at a village limit: white legend on green.
function place(c,sheet,name){
  const {w,h}=sheet
  frame(c,sheet,0,green)
  frame(c,sheet,.022,white)
  frame(c,sheet,.04,green)
  gothic(c,name,w/2,h/2,.3,w-.3,white,{weight:600})
}
function destination(c,sheet,name,route){
  const {w,h}=sheet
  frame(c,sheet,0,green)
  frame(c,sheet,.022,white)
  frame(c,sheet,.04,green)
  shield(c,.17,.19,.49,route)
  const split=name.lastIndexOf(' ')
  if(name.length>13&&split>0){
    gothic(c,name.slice(0,split),.84,h/2-.15,.17,1.42,white,{weight:600,align:'left'})
    gothic(c,name.slice(split+1),.84,h/2+.13,.17,1.42,white,{weight:600,align:'left'})
  }else gothic(c,name,.84,h/2,.2,1.46,white,{weight:600,align:'left'})
  polygon(c,[[2.456,.701],[2.456,.397],[2.308,.441],[2.518,.157],
    [2.728,.441],[2.58,.397],[2.58,.701]],white)
}

// The real roads: the plates of sign-ny.js, 480 pixels to the metre; on Low 180,
// which a 1080 line picture still needs from 7 m on.
function stampaNY(){
  const cn=document.createElement('canvas'),k=lavish?.7:lite?.35:small(atlas.w)/atlas.w;cn.width=atlas.w*k;cn.height=atlas.h*k
  stampa(cn.getContext('2d',{alpha:false}),k)
  const t=new CanvasTexture(cn);t.name='Signs · New York State';t.colorSpace=SRGBColorSpace;t.anisotropy=lite&&!lavish?4:16;return t
}
export function signage(){
  if(real)return stampaNY()
  const cn=document.createElement('canvas')
  cn.width=cn.height=atlasSize
  const c=cn.getContext('2d',{alpha:false})
  // Continue the dominant sheeting into the gutters so the lower mips of
  // a plate never pick up its neighbour.
  c.fillStyle=white;c.fillRect(0,0,atlasSize,atlasSize)
  for(const {cell,kind,x,y,width,height,label,pad,route} of [...new Set(faces)].filter(Boolean)){
    const sheet=kits[kind],{w,h}=sheet
    c.save()
    const park=kind==='distance'&&cell>=tunnelCell(0)&&cell<shortRun
    c.fillStyle=kind==='speed'?white:kind==='direction'?green:kind==='tunnel'||park?brown:yellow
    c.fillRect(x,y,width,height)
    c.translate(x+pad,y+pad)
    c.scale((width-2*pad)/w,(height-2*pad)/h)
    c.save()
    if(kind==='chevron'){
      frame(c,sheet,0,yellow)
      polygon(c,[[.07,.07],[.235,.07],[.395,.305],[.235,.54],[.07,.54],[.23,.305]],ink)
    }else if(kind==='warning')warning(c,sheet,cell)
    else if(kind==='speed')limit(c,sheet,label)
    else if(kind==='advisory'&&route){
      // NY route marker M1-5: black square, white state-route shield.
      frame(c,sheet,0,shieldBlack)
      shield(c,0,0,sheet.w,route)
    }
    else if(kind==='advisory')advisory(c,sheet,label)
    else if(kind==='distance')distance(c,sheet,label,cell)
    else if(kind==='tunnel')tunnel(c,sheet,label)
    else if(!route)place(c,sheet,label)
    else destination(c,sheet,label,route)
    c.restore()
    grime(c,sheet,cell+1)
    c.restore()
  }
  const t=new CanvasTexture(cn)
  t.name='Signs · NYSDOT retroreflective sheeting'
  t.anisotropy=8
  return t
}
