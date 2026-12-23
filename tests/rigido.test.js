// What must not give way like sheet metal: the hoses and the ladder on the side of the pumper, and what stands inside a car behind its panels.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
globalThis.__route='ny23a';globalThis.location={search:'?lite=1&metal=1&power=2.4'}
globalThis.fetch=async path=>new Response(await readFile(new URL('../public/'+String(path).replace(/^\.\//,''),import.meta.url)))
const {models,aste}=await import('../src/fleet.js')
const {vehicleData}=await import('../src/motor.js')
const {DentSolver,contactFrame}=await import('../src/damage-core.js')
const {pezzi}=await import('../src/scocca.js')
const {ossa}=await import('../src/ossatura.js')
const body=async file=>{
  const id=models.findIndex(m=>m.file===file),d=await vehicleData(id,false),g=d.body
  return {d,id,rest:g.attributes.position.array,normal:g.attributes.normal.array,ids:g.attributes.finish.array,idx:g.index.array,front:d.front,rear:d.rear,scale:32767,variant:id,aste:aste(id)}
}

test('Struck from behind the hoses and the ladder of the pumper stay straight, only their last half metre gives way',async()=>{
  const s=await body('fire'),solver=new DentSolver(s),a=solver.position,{rest,ids}=s,tube=[]
  const ends=[-9,-9] // (the hoses hang on one side, the ladder on the other)
  for(const [a,b] of s.aste)for(let i=a;i<b;i++){tube.push(i);const k=rest[3*i]<0?0:1;ends[k]=Math.max(ends[k],rest[3*i+2])}
  assert(tube.length>1500&&Math.min(...ends)>3.5,'the hoses and the ladder are there: '+tube.length)
  for(const dv of [9,14]){
    assert(solver.strike({vero:true,nx:0,nz:1,px:.3,py:.8,pz:s.rear+1.7,D:.05*dv,severity:.8,crush:.4,grinding:0,shear:0,w:1.2,h:.8,length:1,load:dv,dv}))
    const sue=new Set(tube);let bent=0,moved=0,sheet=0;const slides=[null,null] // (each side goes by itself)
    for(const i of tube)if(ends[rest[3*i]<0?0:1]-rest[3*i+2]>.6){
      const x=a[3*i]-rest[3*i],y=a[3*i+1]-rest[3*i+1],z=a[3*i+2]-rest[3*i+2],side=rest[3*i]<0?0:1,slide=slides[side]??=z
      bent=Math.max(bent,Math.abs(x),Math.abs(y),Math.abs(z-slide));moved=Math.min(moved,z)
    }
    for(let i=0;i<ids.length/2;i++)if(ids[2*i]===0)sheet=Math.max(sheet,Math.abs(a[3*i+1]-rest[3*i+1]))
    assert(sheet>.05,'the sheet beside them does stand in folds: '+sheet)
    assert(bent<.004,'they are straight and slide as a whole: '+bent)
    assert(moved<=0&&moved>=-.2801,'by a foot at most: '+moved)
  }
})

test('Seats and dashboard of the inner structure stay below the roof and behind the glass, in the lowest car too',async()=>{
  for(const file of ['hyper','0','1','2','coupe','volta','fast69','rally','ridge','trooper','summit','roadster']){
    const s=await body(file),list=pezzi(s,file),box=list.box,{rest,idx}=s
    const c=ossa(box,s.front,s.rear,/pickup|hauler|farm/.test(file),0,rest,idx);let r;do r=c.next();while(!r.done)
    const p=r.value.attributes.position.array,m=r.value.attributes.finish.array
    // the corners of the cabin's things that lie highest, and the triangles of the body right above each of them
    const tops=[];for(let i=0;i<p.length/3;i++)if((m[2*i]===18||m[2*i]===3)&&p[3*i+1]>.62&&p[3*i+2]>-.8&&p[3*i+2]<.62&&Math.abs(p[3*i])<box.x*.7)tops.push(3*i)
    assert(tops.length>40,file+': seats and dashboard are there')
    let out=0,where=''
    for(const j of tops){
      const x=p[j],y=p[j+1],z=p[j+2];let above=false
      for(let t=0;t<idx.length&&!above;t+=3){
        const A=3*idx[t],B=3*idx[t+1],C=3*idx[t+2],d=(rest[B+2]-rest[C+2])*(rest[A]-rest[C])+(rest[C]-rest[B])*(rest[A+2]-rest[C+2]);if(Math.abs(d)<1e-9)continue
        const u=((rest[B+2]-rest[C+2])*(x-rest[C])+(rest[C]-rest[B])*(z-rest[C+2]))/d,v=((rest[C+2]-rest[A+2])*(x-rest[C])+(rest[A]-rest[C])*(z-rest[C+2]))/d
        if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6&&u*rest[A+1]+v*rest[B+1]+(1-u-v)*rest[C+1]>y)above=true
      }
      if(!above){out++;where+=[x,y,z].map(v=>v.toFixed(2)).join(',')+' '}
    }
    // (the open two-seater has no roof: there the headrests may look out)
    if(file!=='roadster')assert.equal(out,0,`${file}: ${out} of ${tops.length} corners stand outside, `+where)
  }
})

test('A lorry shows a dark frame where its tail is torn off, not the smooth plates of a car',async()=>{
  for(const [file,kind] of [['plow',1],['bus',1],['fire',1],['farm',2]]){
    const s=await body(file),box=pezzi(s,file).box,c=ossa(box,s.front,s.rear,file==='farm',kind,s.rest,s.idx);let r;do r=c.next();while(!r.done)
    const g=r.value,m=g.attributes.finish.array,p=g.attributes.position.array,of=new Set();let most=0
    for(let i=0;i<m.length;i+=2)of.add(m[i]%64)
    assert(!of.has(4)&&!of.has(5)&&!of.has(3)&&!of.has(9),file+': no bright beams, liners or lamp buckets: '+[...of])
    for(let i=0;i<p.length;i+=3){most=Math.max(most,Math.abs(p[i]));assert(p[i+2]>box.z0&&p[i+2]<box.z1,file+': inside the body')}
    assert(most<box.x*.9,file+': '+most)
  }
})

test('The rear plate of every car stays one flat board when the tail behind it is pushed in, also where it hangs high',async()=>{
  for(const file of ['volta','ridge','trooper','summit','rally','hauler','coupe','bus','plow','farm','0']){
    const s=await body(file),solver=new DentSolver(s),a=solver.position,{rest,ids}=s,plate=[]
    for(let i=0;i<ids.length/2;i++)if(ids[2*i]===12&&rest[3*i+2]>1.8&&Math.abs(rest[3*i])<=.31)plate.push(3*i)
    assert(plate.length>=8,file+': it has one')
    assert(solver.strike({vero:true,nx:0,nz:1,px:.2,py:.6,pz:s.rear+1,D:.5,severity:.8,crush:.4,grinding:0,shear:0,w:.9,h:.6,length:1,load:10,dv:10}))
    // the way of its corners fits one plane: move = a + b x + c y, in each of the three directions
    let worst=0,moved=0
    for(let k=0;k<3;k++){
      const m=[0,0,0,0,0,0],v=[0,0,0]
      for(const j of plate){const x=rest[j],y=rest[j+1],q=a[j+k]-rest[j+k];moved=Math.max(moved,Math.abs(q));m[0]++;m[1]+=x;m[2]+=y;m[3]+=x*x;m[4]+=x*y;m[5]+=y*y;v[0]+=q;v[1]+=q*x;v[2]+=q*y}
      const [n,sx,sy,xx,xy,yy]=m,A=xx-sx*sx/n,B=xy-sx*sy/n,C=yy-sy*sy/n,p=v[1]-sx*v[0]/n,r=v[2]-sy*v[0]/n,d=A*C-B*B,b=(p*C-r*B)/d,c=(r*A-p*B)/d
      for(const j of plate)worst=Math.max(worst,Math.abs(a[j+k]-rest[j+k]-(v[0]/n+b*(rest[j]-sx/n)+c*(rest[j+1]-sy/n))))
    }
    assert(moved>.03,file+': the blow reached it: '+moved);assert(worst<.003,file+': bent by '+worst)
  }
})

test('Nothing of the inner structure stands out of bonnet, wings or boot of a sound car',async()=>{
  const bad=[]
  for(const file of ['0','1','2','hyper','roadster','coupe','volta','fast69','rally','ridge','trooper','summit','hauler','farm','bus','plow','fire']){
    const s=await body(file),box=pezzi(s,file).box,{rest,idx}=s,kind=file==='farm'?2:/plow|bus|fire/.test(file)?1:0
    const c=ossa(box,s.front,s.rear,/pickup|hauler|farm/.test(file),kind,rest,idx);let r;do r=c.next();while(!r.done)
    const p=r.value.attributes.position.array
    // the highest sheet over each point of a grid of 4 cm, from the triangles themselves
    const step=.04,W=1.4,n=Math.ceil(2*W/step),m=Math.ceil((box.z1-box.z0)/step)+2,top=new Float32Array(n*m).fill(-1)
    for(let t=0;t<idx.length;t+=3){
      const [A,B,C]=[3*idx[t],3*idx[t+1],3*idx[t+2]],u=j=>(rest[j]+W)/step,v=j=>(rest[j+2]-box.z0)/step
      const x0=Math.max(0,Math.ceil(Math.min(u(A),u(B),u(C)))),x1=Math.min(n-1,Math.floor(Math.max(u(A),u(B),u(C)))),y0=Math.max(0,Math.ceil(Math.min(v(A),v(B),v(C)))),y1=Math.min(m-1,Math.floor(Math.max(v(A),v(B),v(C))))
      const d=(v(B)-v(C))*(u(A)-u(C))+(u(C)-u(B))*(v(A)-v(C));if(Math.abs(d)<1e-9)continue
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const a=((v(B)-v(C))*(x-u(C))+(u(C)-u(B))*(y-v(C)))/d,b=((v(C)-v(A))*(x-u(C))+(u(A)-u(C))*(y-v(C)))/d
        if(a>=-1e-6&&b>=-1e-6&&a+b<=1+1e-6)top[y*n+x]=Math.max(top[y*n+x],a*rest[A+1]+b*rest[B+1]+(1-a-b)*rest[C+1])
      }
    }
    let worst=0,at='',out=0,all=0
    for(let j=0;j<p.length;j+=3){
      if(p[j+1]<.55||p[j+2]>s.front+.7&&p[j+2]<s.rear-.65)continue
      const x=Math.round((p[j]+W)/step),y=Math.round((p[j+2]-box.z0)/step),h=top[y*n+x];if(!(h>.5))continue
      all++;const over=p[j+1]-h;if(over>.012){out++;if(over>worst){worst=over;at=[p[j],p[j+1],p[j+2]].map(q=>q.toFixed(2)).join(' ')}}
    }
    if(out>all*.01||worst>.1)bad.push(`${file}: ${out} of ${all} corners stand out of the skin, the worst by ${worst.toFixed(3)} at ${at}`)
  }
  assert.deepEqual(bad,[])
})
