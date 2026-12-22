// node tests/tiefe-check.mjs <route> <d0> <d1> : does the wide 20 m ground stay under the ground beside the road there?
globalThis.__route=process.argv[2];globalThis.document=undefined;globalThis.location={search:''};globalThis.atob??=s=>Buffer.from(s,'base64').toString('latin1')
const {real}=await import('../src/route.js'),{bankPacket}=await import('../src/rilievo.js'),{loadRealFar}=await import('../src/real-far.js'),{SINK}=await import('../src/pendio.js')
const ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)},down=l=>SINK.reduce((s,[m,a,b])=>s+m*(1-ss(a,b,l)),0)
const root=loadRealFar(new Proxy({},{get:(t,k)=>t[k]??(t[k]={value:null}),has:()=>true})),A=(()=>{let g=null;root.traverse(o=>{if(!g&&o.userData.whole)g=o.userData.whole().geometry});return g??root.children[0].geometry})().attributes,p=A.position.array,v=A.via.array,{x0,z0,step,w}=real.far
const y=(i,j)=>{const k=j*w+i;return p[3*k+1]-down(Math.abs(v[3*k]))}
const wide=(x,z)=>{const u=(x-x0)/step,q=(z-z0)/step,i=Math.floor(u),j=Math.floor(q),s=u-i,t=q-j;return s+t<=1?y(i,j)+s*(y(i+1,j)-y(i,j))+t*(y(i,j+1)-y(i,j)):y(i+1,j+1)+(1-s)*(y(i,j+1)-y(i+1,j+1))+(1-t)*(y(i+1,j)-y(i+1,j+1))}
let points=0,worst=-1e9,where=''
for(let c=Math.floor(+process.argv[3]/80)*80;c<+process.argv[4];c+=80){const q=bankPacket(c),P=q.position,U=q.uv
  for(let k=0;k<P.length/3;k++){if(Math.abs(U[2*k])>90)continue;points++;const e=wide(P[3*k],P[3*k+2])-P[3*k+1];if(e>worst){worst=e;where='d'+U[2*k+1].toFixed(0)+' l'+U[2*k].toFixed(0)}}}
console.log(JSON.stringify({points,worst:+worst.toFixed(2),where}))
