// Balze • where the big rock faces stand, and how far the ground steps back
// behind them. The faces themselves are drawn by strapiombo.js from sheets cut
// out of the lidar (tools/balze.mjs). The ground beyond the road's edge is a grid of
// 6 to 20 m: at a cliff it cuts every corner by metres, in front of the rock.
//   sink(x,z)   metres that the ground lies lower at a point of the world
// The table is in the road's own file (real/<id>.json, field balze): page and
// scenery worker have it with the first call. No DOM, no three.
import {real,realURL,roadPoint} from './route.js'
import {base64} from './base64.js'

// (for tests a page can ask for them where they are off: ?balze=1. Its worker hears of it through the address of the road file)
if(real&&typeof document!=='undefined'&&/[?&]balze=1/.test(location.search))(globalThis.__strade??={})[real.id]=new URL('real/'+real.id+'.json?balze=1',location.href).href
const asked=()=>{try{return /[?&]balze=1/.test(realURL(real.id))}catch{return false}} // (tests in Node have no address)
export const live=!!real?.balze&&(['ny73','ny86','ny23a','ny218'].includes(real.id)||asked())
let table
function read(){
  const b=live?real.balze:null;if(!b)return null
  const raw=base64(b.sink),d=new Uint8Array(b.w*b.h)
  // rows of nodes: line, first node, how many, then depths in half metres
  for(let p=0;p<raw.length;){
    const k=(raw[p]|raw[p+1]<<8)*b.w+(raw[p+2]|raw[p+3]<<8),n=raw[p+4];p+=5
    d.set(raw.subarray(p,p+n),k);p+=n
  }
  return {x0:b.x0,z0:b.z0,k:1/b.step,w:b.w,h:b.h,d}
}
// Where the waterfalls bring their own rock (salto.js): no face stands there and no
// ground steps back. [x, z, metres]
const falls={ny23a:[[655,-5021,34],[-691,-3655,30]]}[real?.id]??[]
// Past the last metre of its survey a road runs on straight (route.js). On NY 86 a spur of the Notch stands there, and its faces hung over the
// asphalt like a torn arch: they open for it. [from, to, metres to each side]
const passo=(([a,b,r]=[])=>{if(!r)return null;const p=roadPoint(a),q=roadPoint(b),l=Math.hypot(q.x-p.x,q.z-p.z);return {x:p.x,z:p.z,u:(q.x-p.x)/l,v:(q.z-p.z)/l,l,r}})({ny86:[12560,12900,15]}[real?.id])
// 0 at such a place .. 1 from eight metres outside it
export function clear(x,z){
  let k=1;for(const [a,b,r] of falls)k=Math.min(k,(Math.hypot(x-a,z-b)-r)/8)
  if(passo){const a=x-passo.x,b=z-passo.z,t=Math.min(passo.l,Math.max(0,a*passo.u+b*passo.v));k=Math.min(k,(Math.hypot(a-t*passo.u,b-t*passo.v)-passo.r)/8)}
  return k<0?0:k
}
export function sink(x,z){
  if(table===undefined)table=read()
  if(!table)return 0
  const {w,h,d}=table,u=(x-table.x0)*table.k,v=(z-table.z0)*table.k,i=Math.floor(u),j=Math.floor(v)
  if(i<0||j<0||i>=w-1||j>=h-1)return 0
  const k=j*w+i,a=d[k],b=d[k+1],c=d[k+w],e=d[k+w+1]
  if(!(a|b|c|e))return 0
  const s=u-i,t=v-j
  return .5*((a+(b-a)*s)*(1-t)+(c+(e-c)*s)*t)*clear(x,z)
}
