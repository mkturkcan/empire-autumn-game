// What is that thing in the picture? Names the objects under given spots of a still, and what stands between them and the sun.
// Usage: ROUTE=whiteface node tools/who.mjs <spec> <x,y> [<x,y>...]   (spec as in tools/shot.mjs; x and y from 0 to 1, from the top left)
import {gpu,port,chrome} from './gpu.mjs'
// The scans at half their side, so that nine such runs fit side by side; FULL=1 for the real size (tools/chrome.mjs).
if(!process.env.FULL)process.env.LEAN??='1'
const [spec,...spots]=process.argv.slice(2)
if(!spec||!spots.length){console.error('usage: ROUTE=<id> node tools/who.mjs <d[:style[:view[:weather[:l]]]]> <x,y>...');process.exit(2)}
const [d='0',style='afternoon',view='0',weather='3',l='1.38']=spec.split(':'),free=await gpu('shared'),PORT=await port()
const browser=await chrome({args:['--enable-gpu','--mute-audio','--use-angle=d3d11','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
  await page.goto(`http://localhost:${PORT}/?test=1&samples=1`+(process.env.ROUTE?'&route='+process.env.ROUTE:''))
  await page.waitForFunction('window.ready===true&&typeof window.show==="function"',null,{timeout:420000})
  await page.addScriptTag({url:'/tools/still.js'})
  const out=await page.evaluate(async({d,style,view,weather,l,spots})=>{
    const {game}=window;game.rig.weather=weather
    await window.still(d,style,view,null,l)
    const T=await import('/node_modules/three/build/three.module.js'),cam=game.camera
    const label=o=>{const n=[];for(let p=o;p&&n.length<4;p=p.parent)if(p.name)n.push(p.name);return (n.join(' < ')||o.type+' without a name')+(o.material?.name?' ['+o.material.name+']':'')}
    const cast=(from,dir,far)=>{
      const ray=new T.Raycaster(from,dir,.05,far);ray.layers.enableAll();ray.camera=cam
      const hits=[];game.scene.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;for(let p=o;p;p=p.parent)if(!p.visible)return;try{o.raycast(ray,hits)}catch{}})
      return hits.sort((a,b)=>a.distance-b.distance)
    }
    const v=game.u.sun.value,sun=new T.Vector3(v.x,v.y,v.z).normalize(),res=[]
    for(const s of spots){
      const [x,y]=s.split(',').map(Number),far=new T.Vector3(x*2-1,1-y*2,.5).unproject(cam),from=new T.Vector3().setFromMatrixPosition(cam.matrixWorld),dir=far.sub(from).normalize()
      const hits=cast(from,dir,20000).slice(0,5),r={spot:s,seen:hits.map(h=>h.distance.toFixed(1)+' m  '+label(h.object))}
      if(hits[0]){const p=hits[0].point.clone().addScaledVector(sun,.15);r.sun=cast(p,sun,3000).slice(0,6).map(h=>h.distance.toFixed(1)+' m  '+label(h.object))}
      res.push(r)
    }
    return {sun:sun.toArray().map(q=>+q.toFixed(3)),res}
  },{d:Number(d),style,view:Number(view),weather:Number(weather),l:Number(l),spots})
  console.log('sun direction',out.sun.join(' '))
  for(const r of out.res){console.log('\nspot '+r.spot);for(const s of r.seen)console.log('  sees  '+s);for(const s of r.sun??[])console.log('  between it and the sun  '+s);if(r.sun&&!r.sun.length)console.log('  nothing between it and the sun')}
}finally{await browser.close();free()}
