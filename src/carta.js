import {real,realCover,conifer,farHeight,roadPoint,heading,clamp,smooth,LENGTH} from './route.js'
import {labels} from './navigation.js'
import {label} from './instrument-type.js'
import {routeScale} from './chart-extent.js'
import {strada,scudoNY} from './sign-font.js'

// Carta (map): the country on the navigation screen of a real road. The screen
// used to lay the fictional coast under every road, so NY-23A ran through a
// dark blue sea. The ground is now painted once from the survey the road
// itself stands on: woods green, open land olive, rock and steep slopes grey,
// shaded from the north-west like a printed map. Water is blue only where it
// was mapped. Shores, streams, side roads and houses are drawn over it as
// lines, since they have to stay sharp at every heading.

// World heading of true north; the real roads' frame is turned by rot.
export const north=real?-real.rot:0
// Canvas pixels for each pixel of the 512 x 256 layout.
export const crisp=1.5
const {floor,ceil,min,max,hypot,sin,cos,abs,PI}=Math
const cell=10,side=480,fine=crisp*routeScale,rim=6 // metres a survey cell and a tile, a tile's pixels a metre, its overlap in pixels

// Woods by their share of conifers, then by land cover class (route.js).
const broad=[94,126,70],needle=[56,94,66]
const ground=[broad,[134,148,92],[150,146,99],[143,140,133],[122,136,92],[104,128,92],[132,140,108],[144,139,121]]
const grey=[146,143,136],meadow='#566e44'
const lake={ny9n:'Lake George',ny218:'Hudson River'}[real?.id]
const pause=()=>new Promise(r=>setTimeout(r))

export async function carta(){
  if(!real||!realCover||typeof document==='undefined')return null
  const {x0,z0,w,h,v}=realCover,n=w*h
  const height=new Float32Array(n)
  let t=performance.now()
  const rest=async()=>{if(performance.now()-t>7){await pause();t=performance.now()}}
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++)height[j*w+i]=farHeight(x0+(i+.5)*cell,z0+(j+.5)*cell)
    if(j%24===0)await rest()
  }
  // Light from the north-west, half way up.
  const a=north-PI/4,lx=sin(a)*.707,lz=-cos(a)*.707,up=.707
  const px=new Float32Array(n*3),leafy=new Uint8Array(n)
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++){
      const k=j*w+i,c=v[k]&15,wood=smooth(.15,.7,(v[k]>>4)/15)
      const l=max(0,i-2),r=min(w-1,i+2),o=max(0,j-2),u=min(h-1,j+2)
      const gx=(height[j*w+r]-height[j*w+l])/((r-l)*cell),gz=(height[u*w+i]-height[o*w+i])/((u-o)*cell)
      const steep=smooth(.42,.86,hypot(gx,gz))*(c===4?0:.8)
      const s=1.5,len=hypot(gx*s,1,gz*s),shade=clamp(.3+.7*(-gx*s*lx+up-gz*s*lz)/(len*up),.6,1.26)
      leafy[k]=255*wood*(c===3||c===7?.4:1)*(1-.45*steep)
      const pine=clamp(conifer(x0+(i+.5)*cell,z0+(j+.5)*cell),0,1),bare=ground[c===0?1:c]??broad
      for(let q=0;q<3;q++){
        const leaf=broad[q]+(needle[q]-broad[q])*pine,open=bare[q]+(leaf-bare[q])*wood*(c===3||c===7?.55:1)
        px[k*3+q]=(open+(grey[q]-open)*steep)*shade
      }
    }
    if(j%24===0)await rest()
  }
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d'),im=c.createImageData(w,h)
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++){
      // One soft step to the neighbours: a cell is nine pixels wide on screen.
      const k=j*w+i,l=i?k-1:k,r=i<w-1?k+1:k,o=j?k-w:k,u=j<h-1?k+w:k
      for(let q=0;q<3;q++)im.data[k*4+q]=(px[k*3+q]*2+px[l*3+q]+px[r*3+q]+px[o*3+q]+px[u*3+q])/6
      im.data[k*4+3]=255
    }
    if(j%64===0)await rest()
  }
  c.putImageData(im,0,0)
  // Enlarged once with the good filter, so the quick one will do from then on.
  const large=document.createElement('canvas');large.width=2*w;large.height=2*h
  const f=large.getContext('2d',{alpha:false});f.imageSmoothingQuality='high';f.drawImage(canvas,0,0,2*w,2*h)
  // Where trees stand, as a mask for their crowns.
  const wood=c.createImageData(w,h)
  for(let k=0;k<n;k++)wood.data[k*4+3]=leafy[k]
  c.clearRect(0,0,w,h);c.putImageData(wood,0,0)
  await pause()
  return new Carta(large,canvas,openWater(height))
}

// From this height a wood is a carpet of round heads, ten metres each, lit
// from the same side as the hills. One square of it, repeated.
function carpet(){
  const size=132,canvas=document.createElement('canvas');canvas.width=canvas.height=size
  const c=canvas.getContext('2d');let seed=11
  const chance=()=>(seed=seed*16807%2147483647)/2147483647
  const disc=(x,y,r,tone)=>{c.fillStyle=tone;for(const u of [-size,0,size])for(const w of [-size,0,size])if(x+u>-r&&x+u<size+r&&y+w>-r&&y+w<size+r){c.beginPath();c.arc(x+u,y+w,r,0,2*PI);c.fill()}}
  const lx=sin(north-PI/4),ly=-cos(north-PI/4)
  for(let i=0;i<520;i++){
    const x=chance()*size,y=chance()*size,r=2+chance()*2
    disc(x-lx*1.3,y-ly*1.3,r,'rgba(8,24,12,.34)')
    disc(x,y,r*.8,`rgba(${chance()>.5?'176,196,118':'120,158,92'},.2)`)
  }
  return canvas
}

// How much of each cell is the big water the road runs beside (Lake George,
// the Hudson), softened so that its shore is a line and not a staircase.
function openWater(height){
  if(real.water==null)return null
  const {w,h,v}=realCover
  let a=new Float32Array(w*h)
  for(let k=0;k<a.length;k++)a[k]=(v[k]&15)===4&&height[k]<.9?1:0
  for(let step=0;step<2;step++){
    const b=new Float32Array(a.length)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const k=j*w+i,l=i?k-1:k,r=i<w-1?k+1:k,o=j?k-w:k,u=j<h-1?k+w:k
      b[k]=(a[k]*2+a[l]+a[r]+a[o]+a[u])/6
    }
    a=b
  }
  return a
}

const box=pts=>{
  let a=1e9,b=-1e9,c=1e9,d=-1e9
  for(const [x,z] of pts){a=min(a,x);b=max(b,x);c=min(c,z);d=max(d,z)}
  return [a,b,c,d]
}
const run=(path,pts,close)=>{pts.forEach(([x,z],i)=>i?path.lineTo(x,z):path.moveTo(x,z));if(close)path.closePath()}

class Carta{
  constructor(ground,woods,water){
    this.ground=ground;this.woods=woods;this.water=water;this.leaves=document.createElement('canvas');this.tiles=new Map();this.spare=[]
    const flat=p=>p.map(q=>q.length>2?[q[0],q[2]]:q)
    const shape=(kind,rings,close)=>{const path=new Path2D();for(const r of rings)run(path,r,close);return {kind,path,box:box(rings.flat())}}
    this.shapes=[
      ...(real.lakes??[]).map(l=>shape('pond',l.rings.map(r=>r.pts),true)),
      ...(real.rivers??[]).map(r=>shape(r.width>6?'river':'stream',[flat(r.pts)])),
      ...(real.stubs??[]).map(r=>shape(r.kind==='track'?'track':r.kind==='service'?'lane':/secondary|trunk|primary/.test(r.kind)?'main':'street',[flat(r.pts)])),
      ...(real.footprints??[]).map(f=>shape('house',[f.p],true))
    ]
    // Car parks and slopes with whole sentences for a name stay off the map,
    // and the four falls of one gorge are written once.
    this.names=[]
    for(const p of labels){
      const name=p.name.replace(/ \(.*\)$/,'')
      if(name.length<21&&!this.names.some(q=>q.name===name&&hypot(q.x-p.x,q.z-p.z)<900))this.names.push({...p,name})
    }
  }
  wet(x,z){
    const c=realCover,i=floor((x-c.x0)/cell),j=floor((z-c.z0)/cell)
    return i>=0&&j>=0&&i<c.w&&j<c.h&&this.water[j*c.w+i]>.9
  }
  // The map is drawn in tiles, each of them once: all its lines at every update
  // cost ten milliseconds of the graphics card, eight times a second.
  tile(i,j){
    const size=ceil(side*fine)+2*rim,canvas=this.spare.pop()??document.createElement('canvas')
    if(canvas.width!==size)canvas.width=canvas.height=size
    const c=canvas.getContext('2d',{alpha:false}),X=i*side,Z=j*side,over=rim/fine+12
    const {x0,z0,w,h}=realCover,p={}
    c.setTransform(fine,0,0,fine,rim-X*fine,rim-Z*fine)
    c.fillStyle=meadow;c.fillRect(X-over,Z-over,side+2*over,side+2*over)
    c.imageSmoothingEnabled=true
    c.drawImage(this.ground,x0,z0,w*cell,h*cell)
    // Its crowns, cut out where trees stand.
    if(this.leaves.width!==size)this.leaves.width=this.leaves.height=size
    const t=this.leaves.getContext('2d');this.carpet??=t.createPattern(carpet(),'repeat')
    t.setTransform(1,0,0,1,0,0);t.globalCompositeOperation='copy';t.fillStyle=this.carpet
    // (Tiles share the square's phase, so it runs on from one to the next.)
    const ox=((rim-X*fine)%132+132)%132,oy=((rim-Z*fine)%132+132)%132
    t.translate(ox-132,oy-132);t.fillRect(0,0,size+264,size+264)
    t.setTransform(fine,0,0,fine,rim-X*fine,rim-Z*fine);t.globalCompositeOperation='destination-in'
    t.drawImage(this.woods,x0,z0,w*cell,h*cell)
    c.save();c.setTransform(1,0,0,1,0,0);c.drawImage(this.leaves,0,0);c.restore()
    for(const k of ['sea','shore','pond','stream','river','lane','street','main','track','house'])p[k]=new Path2D()
    for(const {kind,path,box:b} of this.shapes)if(b[0]<X+side+over&&b[1]>X-over&&b[2]<Z+side+over&&b[3]>Z-over)p[kind].addPath(path)
    if(this.water)this.shoreline(p,X-over,Z-over,side+2*over)
    c.lineJoin=c.lineCap='round'
    const px=1/routeScale,line=(path,tone,width)=>{c.strokeStyle=tone;c.lineWidth=width;c.stroke(path)}
    c.fillStyle='#2f6690'
    c.fill(p.sea);line(p.shore,'#8fbcd0',1.1*px)
    line(p.stream,'#3f7fa8',max(3.2,1.5*px));line(p.river,'#2f6690',max(14,3*px))
    c.fill(p.pond,'evenodd');line(p.pond,'#8fbcd0',.9*px)
    c.setLineDash([9,7]);line(p.track,'#c9c3ac',1.1*px);c.setLineDash([])
    for(const [path,wide] of [[p.lane,2.1],[p.street,3],[p.main,4.4]])line(path,'#2a322b',(wide+1.6)*px)
    line(p.lane,'#b6b8ae',2.1*px);line(p.street,'#d9dad2',3*px);line(p.main,'#f0dfa6',4.4*px)
    c.fillStyle='#c9c2b2';c.fill(p.house)
    return canvas
  }
  // Marching squares over the cells of a tile; runs of open water in one piece.
  shoreline(p,x,z,wide){
    const {x0,z0,w,h}=realCover,a=this.water,X=i=>x0+(i+.5)*cell,Z=j=>z0+(j+.5)*cell
    const i0=max(0,floor((x-x0)/cell)-1),i1=min(w-2,ceil((x+wide-x0)/cell)),j0=max(0,floor((z-z0)/cell)-1),j1=min(h-2,ceil((z+wide-z0)/cell))
    for(let j=j0;j<=j1;j++){
      let from=-1
      const flush=i=>{if(from>=0){p.sea.rect(X(from),Z(j),(i-from)*cell,cell);from=-1}}
      for(let i=i0;i<=i1;i++){
        const k=j*w+i,n=(a[k]>.5)+(a[k+1]>.5)+(a[k+w+1]>.5)+(a[k+w]>.5)
        if(n===4){if(from<0)from=i;continue}
        if(from>=0)flush(i)
        if(!n)continue
        const f=[a[k],a[k+1],a[k+w+1],a[k+w]],at=[[X(i),Z(j)],[X(i+1),Z(j)],[X(i+1),Z(j+1)],[X(i),Z(j+1)]],poly=[],cut=[]
        for(let q=0;q<4;q++){
          const g=(q+1)%4
          if(f[q]>.5)poly.push(at[q])
          if(f[q]>.5!==f[g]>.5){const t=(.5-f[q])/(f[g]-f[q]),c=[at[q][0]+(at[g][0]-at[q][0])*t,at[q][1]+(at[g][1]-at[q][1])*t];poly.push(c);cut.push(c)}
        }
        run(p.sea,poly,true)
        for(let q=0;q+1<cut.length;q+=2){p.shore.moveTo(...cut[q]);p.shore.lineTo(...cut[q+1])}
      }
      flush(i1+1)
    }
  }
  // x,y: the car on the screen; scale: pixels a metre; a: heading up.
  paint(c,car,a,x,y,scale){
    const ca=cos(a),sa=sin(a),half=side*.71*scale,reach=900,seen=[],soon=[]
    for(let j=floor((car.z-reach)/side);j<=(car.z+reach)/side;j++)for(let i=floor((car.x-reach)/side);i<=(car.x+reach)/side;i++){
      const X=((i+.5)*side-car.x)*scale,Z=((j+.5)*side-car.z)*scale,u=x+X*ca+Z*sa,w=y+Z*ca-X*sa
      const off=max(-u,u-512,-w,w-256)-half
      if(off<0)seen.push([i,j]);else if(off<110&&!this.tiles.has(i+','+j))soon.push([off,i,j])
    }
    for(const [key,t] of this.tiles)if(hypot((t.i+.5)*side-car.x,(t.j+.5)*side-car.z)>1500){this.tiles.delete(key);this.spare.push(t.canvas)}
    const need=(i,j)=>{const key=i+','+j;let t=this.tiles.get(key);if(!t)this.tiles.set(key,t={i,j,canvas:this.tile(i,j)});return t}
    // One tile ahead of time at every update, the one that is needed first.
    if(soon.length){const [,i,j]=soon.sort((p,q)=>p[0]-q[0])[0];need(i,j)}
    c.save()
    c.fillStyle=meadow;c.fillRect(0,0,512,256)
    c.translate(x,y);c.rotate(-a);c.scale(scale,scale);c.translate(-car.x,-car.z)
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality='low'
    // Each tile reaches a little under its neighbours, so no seams show.
    const m=2/fine,wide=side+2*m
    for(const [i,j] of seen)c.drawImage(need(i,j).canvas,rim-2,rim-2,side*fine+4,side*fine+4,i*side-m,j*side-m,wide,wide)
    c.restore()
  }
  // The great water has no outline of its own in the survey. Its name goes
  // where the screen shows most of it, well ahead, and then travels with the map.
  onWater(car,a,x,y,scale,free){
    const ca=cos(a),sa=sin(a),at=(u,w)=>[car.x+((u-x)*ca-(w-y)*sa)/scale,car.z+((w-y)*ca+(u-x)*sa)/scale]
    const fits=(u,w)=>free([u-30,w-19,u+30,w+19])&&[-34,-17,0,17,34].every(i=>[-22,0,22].every(k=>this.wet(...at(u+i,w+k))))
    if(this.held){
      const X=(this.held[0]-car.x)*scale,Z=(this.held[1]-car.z)*scale,u=x+X*ca+Z*sa,w=y+Z*ca-X*sa
      if(fits(u,w))return [u,w]
    }
    let best=1e9,spot=null
    for(let u=140;u<476;u+=6)for(let w=30;w<232;w+=6){
      const off=abs(w-96)+.35*abs(u-400)
      if(off<best&&fits(u,w)){best=off;spot=[u,w]}
    }
    this.held=spot&&at(...spot)
    return spot
  }
  // Names and road shields stand upright, and leave out what would run into
  // the instructions, the compass, the car or one another.
  // left: how far the scale bar or the height profile reaches.
  write(c,s,car,a,x,y,scale,left){
    const ca=cos(a),sa=sin(a),taken=[[0,-9,232,128],[0,120,left,256],[425,-9,520,92],[x-24,y-30,x+24,y+26]]
    const place=(X,Z)=>{const u=(X-car.x)*scale,w=(Z-car.z)*scale;return [x+u*ca+w*sa,y+w*ca-u*sa]}
    const free=b=>b[0]>6&&b[1]>4&&b[2]<506&&b[3]<252&&!taken.some(t=>b[0]<t[2]&&b[2]>t[0]&&b[1]<t[3]&&b[3]>t[1])
    if(real.shield)for(let d=ceil((s.d+100)/180)*180;d<min(LENGTH,s.d+560);d+=180){
      const q=roadPoint(d),[u,w]=place(q.x,q.z),b=[u-14,w-14,u+14,w+14]
      if(free(b)){shield(c,u-13,w-13,26,real.shield);taken.push(b);break}
    }
    // The road stays legible: a name moves aside for it.
    const road=[]
    for(let d=max(0,s.d-180);d<min(LENGTH,s.d+600);d+=20){const q=roadPoint(d);road.push(place(q.x,q.z))}
    const beside=b=>free(b)&&!road.some(([u,w])=>u>b[0]-5&&u<b[2]+5&&w>b[1]-3&&w<b[3]+3)
    const say=(name,u,w,size,tone,weight)=>{label(c,name,u,w,size,'rgba(12,20,20,.8)',1150);label(c,name,u,w,size,tone,weight)}
    const open=this.water&&lake&&this.onWater(car,a,x,y,scale,free)
    if(open){
      const [u,w]=open;taken.push([u-33,w-22,u+33,w+22])
      lake.split(' ').forEach((r,i)=>say(r,u,w+(i-.5)*17.5,16,'#cfe8f5',530))
    }
    for(const town of [true,false])for(const p of this.names){
      if(!!p.town!==town||hypot(p.x-car.x,p.z-car.z)>800)continue
      const [u,w]=place(p.x,p.z),size=p.town?18:14.5,half=p.name.length*size*.27,high=size*.56,tone=p.town?'#ffffff':p.water?'#cfe8f5':'#eceadd'
      if(u<200||w<4||u>508||w>252)continue
      // Over its point, else beside it, else below it.
      const at=[[0,-size*.95],[half+7,0],[-half-7,0],[0,size*.95]].find(([du,dw])=>beside([u+du-half,w+dw-high,u+du+half,w+dw+high]))
      if(!at)continue
      taken.push([u+at[0]-half-3,w+at[1]-high-3,u+at[0]+half+3,w+at[1]+high+3])
      say(p.name,u+at[0],w+at[1],size,tone,p.town?600:530)
      c.beginPath();c.arc(u,w,2.6,0,2*PI);c.fillStyle='#10181a';c.fill();c.beginPath();c.arc(u,w,1.7,0,2*PI);c.fillStyle=tone;c.fill()
    }
  }
}

// NY route marker M1-5 as on the signs of the road: a white state shield on black.
export function shield(c,x,y,s,number){
  // (three figures stand on the wide plate, 30 by 24 inches)
  const w=s*(String(number).length>2?1.22:1);x-=(w-s)/2
  c.beginPath();c.roundRect(x,y,w,s,s*.1);c.fillStyle='#101214';c.fill()
  c.beginPath();scudoNY(c,x+w*.055,y+s*.055,w*.89,s*.89);c.fillStyle='#f4f3ec';c.fill()
  strada(c,number,x+w*.5,y+s*.505,s*(w>s?.44:.5),w*.74,'#14171a',{weight:1.08,press:.74})
}
