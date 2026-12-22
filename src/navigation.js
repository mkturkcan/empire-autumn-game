import {clamp,roadPoint,sidePoint,heading,LENGTH,STAGE,CHUNK,real} from './route.js'

// Map north as a road heading: the real roads' frame is turned by rot
// (tools/real-route.mjs), the fictional road's north is -Z.
const north=real?-real.rot:0
// Named places drawn on the map (real roads): villages, falls, summits,
// viewpoints and named lakes, from the survey's OpenStreetMap features.
const placeKinds=new Set(['village','town','hamlet','locality','waterfall','peak','viewpoint','cliff','bay','cape','water'])
export const labels=real?[
  ...real.landmarks.filter(p=>placeKinds.has(p.kind)).map(p=>{const v=sidePoint(p.d,p.l);return {x:v.x,z:v.z,name:p.name,town:/village|town|hamlet|locality/.test(p.kind)}}),
  // Survey features: falls, named overlooks and trailheads beside the road,
  // and peaks in sight (bearing and distance from the road at d).
  ...(real.features||[]).filter(f=>f.name&&(f.type==='waterfall'||(f.type==='peak'&&f.distance<2600)||(/overlook|trailhead/.test(f.type)&&!/^(scenic overlook|trailhead|parking|pull-off)$/i.test(f.name)))).map(f=>{
    if(f.type!=='peak'){const v=sidePoint(f.d,f.l);return {x:v.x,z:v.z,name:f.name}}
    const v=sidePoint(f.d,0),a=north+f.bearing*Math.PI/180
    return {x:v.x+f.distance*Math.sin(a),z:v.z-f.distance*Math.cos(a),name:f.name}
  }),
  ...(real.lakes||[]).filter(l=>l.name).map(l=>{const r=l.rings.find(r=>!r.hole)||l.rings[0];let x=0,z=0;for(const p of r.pts){x+=p[0];z+=p[1]}return {x:x/r.pts.length,z:z/r.pts.length,name:l.name,water:true}})
].map(p=>({...p,name:p.name.replace(/\s*\(.*\)$/,'')})) // High Falls (Main), (Mini), (Climax): one gorge, one name
 .filter((p,i,all)=>all.findIndex(q=>q.name===p.name&&Math.hypot(q.x-p.x,q.z-p.z)<300)===i)
 // Whoever comes first keeps its place on the map: villages, waters, the rest.
 .sort((a,b)=>(b.town?2:b.water?1:0)-(a.town?2:a.water?1:0)):[]

const TAU=Math.PI*2
const gold='#ffc353'
const rgb=(r,g,b,a)=>'rgba('+[r,g,b,a].join(',')+')'

// Cache the full route ribbon in world coordinates. Only the leading
// segment, waypoint and traffic dots move relative to it on each update.
function routeRibbon(lo,hi){
  const path=new Path2D()
  for(let t=lo;t<hi;t+=5){
    const p=roadPoint(t)
    path.lineTo(p.x,p.z)
  }
  const end=roadPoint(hi)
  path.lineTo(end.x,end.z)
  return path
}
function arrow(c){
  c.beginPath()
  c.moveTo(0,-12.9);c.lineTo(9.01,10.64);c.lineTo(0,6.42);c.lineTo(-9.01,10.64);c.closePath()
  c.lineWidth=3.64;c.strokeStyle='#10171cbb';c.stroke()
  c.fillStyle='#fffcf6';c.fill()
  c.beginPath();c.moveTo(0,-11.6);c.lineTo(8.3,9.52);c.lineTo(0,5.85);c.closePath()
  c.fillStyle='#b9ccdb';c.fill()
}
export function compass(canvas,chart){
  const c=canvas.getContext('2d')
  const res=canvas.width/200
  c.setTransform(res,0,0,res,0,0)
  c.lineCap=c.lineJoin='round'
  const lens=c.createLinearGradient(46,8,138,196)
  // On the real roads the disc has to carry its thin lines in front of snow and a yellow car.
  const [top,middle,foot]=real?[.8,.74,.86]:[.52,.46,.68]
  lens.addColorStop(0,rgb(17,25,30,top));lens.addColorStop(.544,rgb(17,24,28,middle));lens.addColorStop(1,rgb(9,15,19,foot))
  const bezel=c.createLinearGradient(22,0,153,196)
  bezel.addColorStop(0,'#fffdf4cb');bezel.addColorStop(.43,'#fffefa5d');bezel.addColorStop(1,'#e1e9ed48')
  let index,track
  const taken=[]
  const draw=(s,k)=>{
    const d=s.d,pos=roadPoint(d,s.l),up=!!draw.northUp,a=up?north:heading(d)+s.camYaw*.42
    const scale=.374-.093*clamp(Math.abs(s.vel)/66,0,1)
    const rc=Math.cos(a),rs=Math.sin(a)
    const tile=Math.floor(d/CHUNK)
    if(tile!==index){
      index=tile
      track=routeRibbon(tile*CHUNK-478,Math.min(LENGTH,(tile+1)*CHUNK+772))
    }
    const projection=(at,l=0)=>{
      const p=roadPoint(at,l)
      const x=p.x-pos.x,z=p.z-pos.z
      return [(x*rc+z*rs)*scale,(z*rc-x*rs)*scale]
    }
    c.clearRect(0,0,200,200)
    c.save()
    c.beginPath();c.arc(100,100,95.2,0,TAU);c.clip()
    c.fillStyle=lens;c.fillRect(0,0,200,200)
    c.translate(100,up?100:125)
    chart.paint(c,d,pos,a,scale)
    c.save()
    c.rotate(-a);c.scale(scale,scale);c.translate(-pos.x,-pos.z)
    c.strokeStyle='#11191ed6';c.lineWidth=7.6/scale;c.stroke(track)
    c.strokeStyle='#e7e8e2b6';c.lineWidth=4.88/scale;c.stroke(track)
    c.restore()
    c.beginPath()
    for(let i=0;i<111;i++){
      const t=d+i*5
      if(t>=LENGTH)break
      const [x,y]=projection(t)
      c.lineTo(x,y)
      if(y< -135)break
    }
    if(LENGTH-d<558)c.lineTo(...projection(LENGTH))
    c.lineWidth=4.73;c.strokeStyle=gold;c.stroke()
    c.lineWidth=1.98;c.strokeStyle='#ffdf86';c.stroke()
    for(const t of s.nearby){
      if(!t.active||Math.abs(t.d-d)>564)continue
      const [x,y]=projection(t.d,t.l)
      c.beginPath();c.arc(x,y,t.remote?4.3:s.competing?3.01:2.33,0,TAU)
      c.fillStyle=t.wrecked?'#ff643e':t.remote?'#71f1ee':s.competing?'#83ede0':t.sign<0?'#eadfc5':'#fafafa'
      c.strokeStyle='#12191bec';c.lineWidth=1.37;c.stroke();c.fill()
    }
    if(s.racing&&s.rival&&!s.rival.ended){
      const [x,y]=projection(s.rival.d,s.rival.l)
      c.beginPath();c.arc(x,y,3.54,0,TAU)
      c.fillStyle='#12272a';c.strokeStyle='#a5fbff';c.lineWidth=1.48;c.fill();c.stroke()
    }
    if(k-d<598){
      const [x,y]=projection(k)
      c.save();c.translate(x,y);c.rotate(Math.PI/4)
      c.fillStyle='#11191e';c.fillRect(-6,-6,12,12)
      c.fillStyle=k===LENGTH?'white':gold;c.fillRect(-4.4,-4.4,8.8,8.8)
      c.fillStyle='#11191e';c.fillRect(-1.9,-1.9,3.8,3.8)
      c.restore()
    }
    // Place names stay upright; towns brighter than features.
    if(labels.length){
      c.font='600 8.6px "Segoe UI",Arial,sans-serif';c.textAlign='center';c.lineJoin='round'
      taken.length=0
      for(const p of labels){
        const x=p.x-pos.x,z=p.z-pos.z,u=(x*rc+z*rs)*scale,v=(z*rc-x*rs)*scale,y=v+(up?0:25)
        // No name over another one. Near the rim it moves inward over its dot instead of being cut off. One that
        // is there may stay a little longer, so that it does not blink while the map turns.
        const half=(p.half??=c.measureText(p.name).width/2),room=p.on?0:5,edge=Math.sqrt(Math.max(0,(95-room)**2-(y-5)**2))-half,at=clamp(u,-edge,edge);p.on=false
        if(u*u+y*y>82*82||edge<0||Math.abs(at-u)>half||taken.some(q=>Math.abs(q[0]-at)<q[2]+half+2+room&&Math.abs(q[1]-v)<9.5+.4*room))continue
        p.on=true;taken.push([at,v,half])
        c.lineWidth=2.6;c.strokeStyle='#0d1418d0';c.strokeText(p.name,at,v-3)
        c.fillStyle=p.town?'#fff6dc':p.water?'#9fdcea':'#dfe6e2c8';c.fillText(p.name,at,v-3)
        c.beginPath();c.arc(u,v,1.6,0,TAU);c.fill()
      }
    }
    c.rotate(up?heading(d)+s.yaw-north:s.yaw-s.camYaw*.42)
    arrow(c)
    c.restore()
    c.beginPath();c.arc(100,100,95.46,0,TAU)
    c.lineWidth=1.01;c.strokeStyle=bezel;c.stroke()
    c.save();c.translate(100,100);c.rotate(north-a)
    c.beginPath()
    for(let i=1;i<16;i++){
      const t=i*TAU/16,n=i%4?2.36:4.74
      c.moveTo(Math.sin(t)*94.98,-Math.cos(t)*94.98)
      c.lineTo(Math.sin(t)*(94.98-n),-Math.cos(t)*(94.98-n))
    }
    c.strokeStyle='#fffef994';c.lineWidth=1.06;c.stroke()
    c.translate(0,-94.5);c.rotate(a-north)
    c.beginPath();c.arc(0,0,8.17,0,TAU)
    c.fillStyle='#131b20da';c.fill()
    c.lineWidth=.85;c.strokeStyle='#e6ecef95';c.stroke()
    c.fillStyle='#ffffff';c.font='600 10.1px "Segoe UI",Arial,sans-serif';c.textAlign='center'
    c.fillText('N',0,3.51)
    c.restore()
  }
  return draw
}
