// Upstate New York overlays for lettering baked into the landmark atlases.
// Each canvas covers the same UV window as its atlas band; transparent texels
// keep the Blender paint. Premultiplied so filtered edges never darken.
import * as T from 'three'
import {tunnels} from './route.js'

const sans='Bahnschrift,"Roboto Condensed","Arial Narrow",Arial,sans-serif'
const serif='"Rockwell","Clarendon","Georgia","Times New Roman",serif'

function sheet(w,h){
  const cn=document.createElement('canvas')
  cn.width=w;cn.height=h
  return [cn,cn.getContext('2d')]
}
function texture(cn,name){
  const t=new T.CanvasTexture(cn)
  t.premultiplyAlpha=true
  t.anisotropy=4
  t.name=name
  return t
}
function fit(c,text,font,x,y,maxW,size,colour,align='center'){
  c.font=size+'px '+font
  const w=c.measureText(text).width
  c.save();c.translate(x,y);if(w>maxW)c.scale(maxW/w,1)
  c.fillStyle=colour;c.textAlign=align;c.textBaseline='middle';c.fillText(text,0,0);c.restore()
}
function speckle(c,x,y,w,h,seed,count=120){
  let s=seed*7919+17
  const r=()=>(s=(s*16807)%2147483647)/2147483647
  for(let i=0;i<count;i++){
    c.fillStyle=r()<.6?'rgba(30,24,16,.10)':'rgba(255,255,255,.06)'
    c.fillRect(x+r()*w,y+r()*h,1+2*r(),1+2*r())
  }
  for(let i=0;i<14;i++){
    const t=i/14
    c.fillStyle='rgba(50,40,28,'+(.06*t*t).toFixed(3)+')'
    c.fillRect(x,y+h*(.6+.4*t),w,h*.03+1)
  }
}
function plate(c,x,y,w,h,r,fill){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
}
const feet=m=>Math.round(m*3.28084/10)*10+' FT'

// Split Rock Light: atlas tiles 3 (roof), 9 (overlook plaque), 14 (station
// board). The canvas is the whole 4 x 4 atlas at half resolution.
export function lighthouseBoards(){
  const n=256,[cn,c]=sheet(4*n,4*n)
  // Standing-seam steel roof in oxide red.
  let x=3*n,y=0
  c.fillStyle='#7b2419';c.fillRect(x,y,n,n)
  for(let i=0;i<8;i++){
    const sx=x+i*n/8
    c.fillStyle='rgba(255,220,200,.16)';c.fillRect(sx,y,3,n)
    c.fillStyle='rgba(0,0,0,.22)';c.fillRect(sx+3,y,3,n)
  }
  speckle(c,x,y,n,n,3,260)
  // Overlook plaque: New York historic-marker blue with gold letters.
  x=n;y=2*n
  c.fillStyle='#1f3c78';c.fillRect(x,y,n,n)
  c.strokeStyle='#e7c24a';c.lineWidth=5;c.strokeRect(x+8,y+8,n-16,n-16)
  fit(c,'SCENIC OVERLOOK',sans,x+n/2,y+44,206,20,'#e7c24a')
  fit(c,'SPLIT ROCK',serif,x+n/2,y+104,214,46,'#f2e2a0')
  fit(c,'LIGHT',serif,x+n/2,y+152,214,46,'#f2e2a0')
  fit(c,'LAKE CHAMPLAIN · 15 MI',sans,x+n/2,y+210,206,20,'#e7c24a')
  speckle(c,x,y,n,n,9,90)
  // Station board on the keeper's house.
  x=2*n;y=3*n
  c.fillStyle='#f0ebdc';c.fillRect(x,y,n,n)
  c.strokeStyle='#1d3140';c.lineWidth=6;c.strokeRect(x+10,y+10,n-20,n-20)
  fit(c,'SPLIT ROCK',serif,x+n/2,y+82,214,44,'#1d3140')
  fit(c,'LIGHT STATION',serif,x+n/2,y+134,214,32,'#1d3140')
  fit(c,'1838',serif,x+n/2,y+194,160,34,'#1d3140')
  speckle(c,x,y,n,n,14,90)
  return texture(cn,'Split Rock Light · lettering')
}

// Bridge name plates. Atlas row 2 (cells 8-11, 384 px) holds three plates
// per cell, column major. Canvas covers that band only.
const bridgeNames=[
  ['NORTHWEST BAY BROOK',712],['INDIAN BROOK',2896],['KAATERSKILL CREEK',5896],
  ['CHUBB RIVER',8936],['W BR AUSABLE RIVER',11304],['AUSABLE RIVER',14104],
  ['WHITEFACE BROOK',17832],['WHITE BROOK',19712],['BOQUET RIVER',20600],
  ['BARBER BROOK',22520],['SPLIT ROCK BROOK',23592]
]
// The atlas plates (column major: Alba, Fonti, Bosco | San Luca, Vento,
// Rocca | Aquile, Ferro, Gabbiani | Torre, Stella, date) follow the survey
// order of the eleven spans; the twelfth carries the construction date.
export function bridgePlates(bridges){
  const cell=384,[cn,c]=sheet(4*cell,cell)
  const lengthOf=i=>bridges[i]?bridges[i][1]-bridges[i][0]:0
  for(let k=0;k<12;k++){
    const x=Math.floor(k/3)*cell+4,y=4+4+(k%3)*125
    const w=376,h=118
    // Fill the plate rectangle completely, green with a white border.
    plate(c,x,y-1,w,h+2,8,'#1a6b45')
    c.strokeStyle='#f4f2ea';c.lineWidth=4
    c.beginPath();c.roundRect(x+7,y+6,w-14,h-12,7);c.stroke()
    const j=k<11?k:-1
    if(j<0){
      fit(c,'BUILT 1934',serif,x+w/2,y+h/2,300,40,'#f4f2ea')
    }else{
      fit(c,bridgeNames[j][0],sans,x+w/2,y+44,w-40,38,'#f4f2ea')
      fit(c,'BRIDGE · '+feet(lengthOf(j)),sans,x+w/2,y+86,w-80,22,'#f4f2ea')
    }
    speckle(c,x,y,w,h,k+31,50)
  }
  return texture(cn,'Bridge plates · NYSDOT')
}

// Tunnel portal plates, exit and emergency panels: atlas bottom row
// (cells 12-15, 512 px). Canvas covers that 2048 x 512 band.
const tunnelNames=['TONGUE MOUNTAIN','KAATERSKILL','HUNTER NOTCH','PLACID','STILL BROOK',
  'NOTCH ROCK','WHITEFACE','LOST POND','SPLIT ROCK','BOQUET']
export function tunnelPlates(){
  const cell=512,[cn,c]=sheet(4*cell,cell)
  const slot=(col,k)=>[col*cell+8,8+5+k*124,496,114]
  const portal=(x,y,w,h)=>{
    // Simple tunnel pictogram in a white square, like the original layout.
    plate(c,x+14,y+14,h-28,h-28,6,'#f4f2ea')
    c.fillStyle='#174a33'
    c.beginPath();c.moveTo(x+26,y+h-20);c.lineTo(x+26,y+52);c.arc(x+14+(h-28)/2,y+52,(h-28)/2-12,Math.PI,0);c.lineTo(x+h-26,y+h-20);c.closePath();c.fill()
    c.fillStyle='#f4f2ea'
    c.beginPath();c.moveTo(x+h/2-4,y+44);c.lineTo(x+h/2+4,y+44);c.lineTo(x+h/2+16,y+h-20);c.lineTo(x+h/2-16,y+h-20);c.closePath();c.fill()
  }
  for(let i=0;i<10;i++){
    const [x,y,w,h]=slot(Math.floor(i/4),i%4)
    plate(c,x,y,w,h,8,'#1a6b45')
    c.strokeStyle='#f4f2ea';c.lineWidth=4
    c.beginPath();c.roundRect(x+6,y+6,w-12,h-12,7);c.stroke()
    portal(x,y,w,h)
    const [a,b]=tunnels[i]
    fit(c,tunnelNames[i],sans,x+h+(w-h)/2,y+46,w-h-24,44,'#f4f2ea')
    fit(c,'TUNNEL  ·  '+feet(b-a),sans,x+h+(w-h)/2,y+90,w-h-60,22,'#f4f2ea')
    speckle(c,x,y,w,h,i+51,50)
  }
  // Exit sign (green) and emergency phone (blue), US style.
  let [x,y,w,h]=slot(2,2)
  plate(c,x,y,w,h,8,'#0f7a45')
  c.strokeStyle='#f4f2ea';c.lineWidth=4;c.beginPath();c.roundRect(x+6,y+6,w-12,h-12,7);c.stroke()
  fit(c,'EXIT',sans,x+w/2-30,y+h/2+2,200,70,'#f4f2ea')
  c.fillStyle='#f4f2ea'
  c.beginPath();c.moveTo(x+w-150,y+h/2-8);c.lineTo(x+w-80,y+h/2-8);c.lineTo(x+w-80,y+h/2-28);c.lineTo(x+w-36,y+h/2);c.lineTo(x+w-80,y+h/2+28);c.lineTo(x+w-80,y+h/2+8);c.lineTo(x+w-150,y+h/2+8);c.closePath();c.fill()
  ;[x,y,w,h]=slot(2,3)
  plate(c,x,y,w,h,8,'#1f4d8c')
  c.strokeStyle='#f4f2ea';c.lineWidth=4;c.beginPath();c.roundRect(x+6,y+6,w-12,h-12,7);c.stroke()
  fit(c,'EMERGENCY PHONE',sans,x+w/2,y+h/2+2,w-60,48,'#f4f2ea')
  // Cell 15: the four 240 px panels. Replace the SOS 112 card and the
  // monogram medallion; keep the fan and the hazard stripes.
  const quad=k=>[3*cell+12+(k%2)*248,12+Math.floor(k/2)*248,240,240]
  ;[x,y,w,h]=quad(0)
  c.fillStyle='#f2f0e8';c.fillRect(x,y,w,h)
  c.fillStyle='#1f4d8c';c.fillRect(x,y,w,64)
  fit(c,'CALL',sans,x+w/2,y+34,200,40,'#f2f0e8')
  fit(c,'911',sans,x+w/2,y+128,200,82,'#1f4d8c')
  c.fillStyle='#1f4d8c';for(let i=0;i<3;i++)c.fillRect(x+30,y+178+i*14,w-60-i*30,5)
  ;[x,y,w,h]=quad(2)
  c.fillStyle='#3b3f42';c.fillRect(x,y,w,h)
  c.strokeStyle='#c9cdcf';c.lineWidth=6;c.beginPath();c.arc(x+w/2,y+h/2,w/2-14,0,Math.PI*2);c.stroke()
  fit(c,'NYSDOT',sans,x+w/2,y+h/2-18,170,38,'#d8dcde')
  fit(c,'1964',sans,x+w/2,y+h/2+30,120,30,'#d8dcde')
  return texture(cn,'Tunnel plates · NYSDOT')
}
