// The shrubs at the edge of the wood as the mirrors show them (specchietto.js, cespi): every form that stands there, about as high and as wide as it is.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.__route='ny73';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const T=await import('three')
const {Specchietto}=await import('../src/specchietto.js'),{CESPO,STRIDE,scatter}=await import('../src/scatter.js'),{cespo}=await import('../src/cespo.js')
const {roadPoint,CHUNK}=await import('../src/route.js'),{suolo}=await import('../src/suolo.js')

// Seven young trees to take the numbers from, all alike: 4 m to each side and 13.16 m high at size one (lontano.js: M0 half as wide, (M4-.84)*M5 high, M10 the size).
const HALF=4,HIGH=13.16
const wood=()=>{const W=new T.InstancedMesh(new T.BufferGeometry(),new T.MeshBasicMaterial(),7);W.instanceColor=new T.InstancedBufferAttribute(new Float32Array(21).fill(.5),3);W.seen={n:7}
  for(let i=0;i<7;i++)W.instanceMatrix.array.set([HALF,0,0,0,HIGH+.84,1,0,[0,0,16,16,16,32,32][i],0,1,1,0,0,0,0,1e6],16*i);W.count=7;return W}
// Looking back from station d: all cards {x,z,high,wide} in the mirrors.
const look=(get,d)=>{
  const at=roadPoint(d,1.4,0,new T.Vector3()),back=roadPoint(d-10,1.4,0,new T.Vector3()),cam=new T.PerspectiveCamera();cam.position.copy(at);cam.lookAt(back);cam.updateMatrixWorld()
  const g={nature:{brush:true,lontano:{beds:[1]},landscape:{grove:{has:()=>true},get:(_,k)=>get(k)}},u:{odometer:{value:d}}},list=[],own={wood:wood()}
  Specchietto.prototype.cespi.call(own,g,at,cam,list)
  const M=own.siepe.instanceMatrix.array;return {at,back,cards:Array.from({length:own.siepe.count},(_,i)=>{const o=16*i;return {x:M[o+12],z:M[o+14],high:((M[o+4]-.84)*M[o+5]-M[o+6])*M[o+10],wide:M[o]*M[o+10]}}),room:own.siepe.instanceMatrix.count}
}

test('A shrub of every form stands in the mirror, as high and as wide as its leaves reach',()=>{
  const d=2400,k=Math.floor(d/CHUNK),got=[]
  for(let form=0;form<3;form++){
    // one shrub of size one twelve metres behind the car, on a flat spot beside the road
    let p=null;for(let l=5;l<16&&!p;l+=.5){const q=roadPoint(d-12,l,0,new T.Vector3());if(Math.hypot(suolo(q.x+.8,q.z)-suolo(q.x-.8,q.z),suolo(q.x,q.z+.8)-suolo(q.x,q.z-.8))<.6)p=q}
    const a=new Float32Array(STRIDE);a[0]=a[5]=a[10]=1;a[12]=p.x;a[13]=p.y;a[14]=p.z;a[19]=CESPO+form
    const {cards}=look(n=>n===k?a:new Float32Array(0),d);assert(cards.length>0,'form '+form+' is missing in the mirror')
    const g=cespo(form),P=g.attributes.position;let high=0,wide=0;const H=[],R=[];for(let i=0;i<P.count;i++){H.push(P.getY(i));R.push(Math.hypot(P.getX(i),P.getZ(i)))}
    H.sort((x,y)=>x-y);R.sort((x,y)=>x-y);high=H[Math.floor(.9*H.length)];wide=R[Math.floor(.7*R.length)]
    got.push({...cards[0],leafHigh:high,leafWide:wide})
  }
  for(const [form,c] of got.entries()){
    assert(c.high>.6*c.leafHigh&&c.high<1.25*c.leafHigh,'form '+form+': '+c.high.toFixed(2)+' m high in the mirror, its leaves reach '+c.leafHigh.toFixed(2))
    assert(Math.abs(c.wide/got[0].wide/(c.leafWide/got[0].leafWide)-1)<.4,'form '+form+': '+c.wide.toFixed(2)+' m wide in the mirror, its leaves reach '+c.leafWide.toFixed(2)+' (the first form '+got[0].wide.toFixed(2)+' and '+got[0].leafWide.toFixed(2)+')')
  }
  assert(got[1].high>got[0].high&&got[0].high>2*got[2].high,'young trees are the highest, mounds the lowest')
})

test('Along NY 73 all shrubs that belong in the mirrors find room there',()=>{
  const rows=new Map(),get=k=>{if(!rows.has(k))rows.set(k,scatter(k));return rows.get(k)};let most=0
  for(let d=2000;d<2900;d+=100){const {cards,room}=look(get,d);most=Math.max(most,cards.length);assert(cards.length<room-1,'full at '+d+': '+cards.length)}
  assert(most>60,'there are shrubs at all: '+most)
})
