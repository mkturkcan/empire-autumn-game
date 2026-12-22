// Child process of luoghi.test.js: builds every place, pole and parapet of one
// real road without a browser. Usage: node tests/luoghi-check.mjs <id>
globalThis.__route=process.argv[2]
const T=await import('three')
const warnings=[];console.warn=(...a)=>warnings.push(a.map(String).join(' '))
const {loadLuoghi}=await import('../src/real-luoghi.js')
const {luoghi,pali,piazza,muro}=await import('../src/luoghi-dati.js')
const {nearestD}=await import('../src/real-buildings.js')
const {real,roadPoint,PAVE}=await import('../src/route.js')
const {lamps}=await import('../src/lumi.js')
const root=loadLuoghi({},{userData:{material:new T.ShaderMaterial({uniforms:{}}),cars:[],meshes:[]}})
const {meshes,atlas}=root.userData,finite=a=>{for(const v of a)if(!Number.isFinite(v))return false;return true}
let vertices=0,broken=0,low=99
for(const m of meshes){const a=m.geometry.attributes.position.array;vertices+=a.length/3;if(!finite(a))broken++}
// conductors over the pavement hang at least as high as a truck needs
root.traverse(o=>{if(!o.name.startsWith('Wires'))return;const a=o.geometry.attributes.position.array;if(!finite(a))broken++
  for(let i=0;i<a.length;i+=6){const q=nearestD(a[i],a[i+2]);if(q.dist<PAVE)low=Math.min(low,a[i+1]-roadPoint(q.d,0,0).y)}})
const poles=pali().flatMap(v=>v.line),near=Math.min(99,...poles.map(p=>nearestD(p.x,p.z).dist))
let trees=0;for(const p of poles)if(!piazza(p.d,p.l))trees++
let masonry=0;for(const s of [-1,1])for(let d=0;d<real.length;d+=2)if(muro(d,s))masonry+=2
console.log(JSON.stringify({id:real.id,places:luoghi.length,warnings,vertices,broken,lost:atlas.full,low,poles:poles.length,near,trees,masonry,lampsOk:lamps.every(l=>[l.x,l.y,l.z].every(Number.isFinite))}))
