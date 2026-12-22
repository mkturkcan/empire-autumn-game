// The stones of a heap (src/sassi-posa.js): every one lies on the ground or on a stone laid
// before it, none stands on its narrow end, and the big ones carry the small ones.
import test from 'node:test'
import assert from 'node:assert/strict'
import {forma,KINDS,G,seatOf} from '../src/sassi-forme.js'
import {assesta} from '../src/sassi-posa.js'

const V=(G+1)**2,of={},pose=[],list=[]
KINDS.forEach(kind=>{of[kind]=[list.length,3];for(let i=1;i<4;i++)list.push([kind,i])})
const form=new Float32Array(4*V*list.length)
list.forEach(([kind,seed],k)=>{const f=forma(kind,seed,33,false);form.set(f.form,4*V*k);pose[k]=f.pose})
let a=7;const rnd=()=>{a=a*16807%2147483647;return a/2147483647}
// ninety stones thrown onto two square metres of a slope of one in five, the big ones first
const slope=.2,ny=1/Math.hypot(1,slope),N=90,rows=new Float32Array(20*N)
for(let i=0;i<N;i++){const s=.42*(1-i/N)**1.6+.05,x=1.4*rnd()+100,z=1.4*rnd()-50,y=30+slope*(x-100),o=20*i
  rows.set([s,0,0,seatOf(1+i%3+5,-slope*ny),0,s,0,0,0,0,s,y,x,y,z,1,1,1,1,9],o)}
assesta(rows,{of,pose,form})
const stones=Array.from({length:N},(_,i)=>{
  const o=20*i,p=[],L=4*V*(rows[o+3]-64);let lo=1e9,hi=-1e9,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9
  for(let j=0;j<=G;j+=8)for(let k=0;k<=G;k+=8){const f=L+4*(j*(G+1)+k),q=[0,1,2].map(c=>rows[o+12+c]+rows[o+c]*form[f]+rows[o+4+c]*form[f+1]+rows[o+8+c]*form[f+2]);p.push(q);lo=Math.min(lo,q[1]);hi=Math.max(hi,q[1]);x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);z0=Math.min(z0,q[2]);z1=Math.max(z1,q[2])}
  return {p,lo,hi,wide:Math.max(x1-x0,z1-z0)}
})
// the surface of a stone right below a point, by its own triangles
const below=(w,x,y,z)=>{let best=-1e9;for(let j=0;j<8;j++)for(let i=0;i<8;i++)for(const t of [[0,9,1],[1,9,10],[0,10,1],[0,9,10]]){const [A,B,C]=t.map(k=>w.p[j*9+i+k]),D=(B[0]-A[0])*(C[2]-A[2])-(C[0]-A[0])*(B[2]-A[2]);if(Math.abs(D)<1e-9)continue
  const u=((x-A[0])*(C[2]-A[2])-(C[0]-A[0])*(z-A[2]))/D,v=((B[0]-A[0])*(z-A[2])-(x-A[0])*(B[2]-A[2]))/D;if(u<0||v<0||u+v>1)continue;best=Math.max(best,A[1]+u*(B[1]-A[1])+v*(C[1]-A[1]))}return best}

test('no stone of a heap hangs in the air',()=>{
  const hang=stones.filter((m,i)=>{let gap=1e9;for(const [x,y,z] of m.p){if(y>(m.lo+m.hi)/2)continue;gap=Math.min(gap,y-(30+slope*(x-100)));for(let k=0;k<i;k++){const Y=below(stones[k],x,y,z);if(Y>-1e8&&Y<=m.hi)gap=Math.min(gap,y-Y)}}return gap>.02})
  assert.ok(hang.length<=1,`${hang.length} of ${N} hang`)
})
test('none stands higher than it is wide, and all are finite',()=>{
  assert.ok(rows.every(Number.isFinite));assert.deepEqual(stones.map((m,i)=>m.hi-m.lo>1.05*m.wide?i:-1).filter(i=>i>=0),[])
})
test('some lie on others and say so, and the first ones laid do not',()=>{
  const on=Array.from({length:N},(_,i)=>rows[20*i+16]<0);assert.equal(on[0],false);assert.ok(on.filter(Boolean).length>N*.3,`${on.filter(Boolean).length} lie on others`)
})
