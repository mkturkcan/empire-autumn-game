// The rooms of the modern cars (src/salotti.js): every row of the table builds a whole room, full and light, within its budget; each of its materials has a row
// for the program; and the light that was worked out beforehand (tools/salotti.mjs) belongs to exactly this shape.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
globalThis.__route='ny73';globalThis.__garage=true;globalThis.location={search:''}
const {piani,salotto,luogo,pianta,vestiti}=await import('../src/salotti.js')
const {tessuti,sciogli,illumina}=await import('../src/sellaio.js')
const {schermi}=await import('../src/schermi.js')
const {taglio}=await import('../src/prua.js')
const {models}=await import('../src/fleet.js')
const donors=(await import('../tools/cabina/leggi.mjs')).models()
const files=Object.keys(piani),{hypot,max,min}=Math

test('Each room is whole, within its budget, and the driver sits in it with the wheel before him',()=>{
  for(const file of files){
    const i=models.findIndex(m=>m.file===file);assert.ok(i>16,file+' is one of the modern cars')
    for(const lite of [false,true]){
      const f=salotto(file,donors[1],{lite}),name=file+(lite?' light':'');let tri=0
      for(const k of ['cabin','wheel','glass']){
        const g=f[k],n=g.attributes.position.count;tri+=g.index.count/3
        for(const a of ['position','normal','uv','finish'])for(const v of g.attributes[a].array)if(!Number.isFinite(v))assert.fail(`${name} ${k} ${a}`)
        let top=0;for(const v of g.index.array)top=max(top,v);assert.ok(top<n,name+' '+k+' index')
      }
      assert.ok(tri<(lite?52e3:92e3),`${name}: ${tri} triangles`)
    }
    const c=piani[file],p=luogo(file),reach=hypot(c.hub[0],c.hub[1]);assert.ok(reach>.42&&reach<.72,file+' wheel '+reach)
    assert.ok(c.eye[1]>c.sill+.1&&c.eye[1]<c.tetto-.12&&c.eye[1]>c.yd+.1,file+' eye');assert.ok(p.eye.every((v,j)=>Math.abs(v+p.root[j]-c.eye[j])<1e-9),file+' stands where its body wants the eye')
    assert.ok(typeof schermi[file]?.plate==='function'&&typeof schermi[file].live==='function',file+' has screens')
  }
})

test('Every material of a room has a row in the table, and no number is used that means something else to the program',()=>{
  const altro=new Set([23,35,39,45,46,47,49,50,51,52,53,54,55,56,57,61,62,66,69,70,71,72,73])
  for(const file of files){
    const T=tessuti(new Float32Array(648),1,0,null,file),own=vestiti(file),f=salotto(file,donors[1],{lite:true}),used=new Set()
    for(const k of ['cabin','wheel']){const a=f[k].attributes.finish;for(let i=0;i<a.count;i++)used.add(a.getX(i))}
    for(const m of used){if(m>=40&&m<=43)continue;assert.ok(!altro.has(m),`${file}: ${m} is taken`);if(![18,20,21,22,24,25].includes(m))assert.ok(own[m]&&T[8*m+7]>0,`${file}: material ${m} without a row`)}
    assert.equal(T[160],1);assert.ok(pianta(file).every(([k,v])=>k>=40&&k<46&&v.length===4&&v.every(Number.isFinite)))
  }
})

test('The light belongs to the shape, full and light',async()=>{
  for(const file of files)for(const lite of [false,true]){
    const at=new URL(`../public/models/salotto-${file}${lite?'-lite':''}.bin`,import.meta.url),b=fs.readFileSync(at),d=await sciogli(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),f=salotto(file,donors[1],{lite})
    assert.equal(d[(file+' ').slice(0,4)]?.length,4*(f.cabin.attributes.position.count+f.wheel.attributes.position.count),`${at.pathname.split('/').pop()}: run tools/salotti.mjs ${file} again`)
    for(const k of ['cabin','wheel'])f[k].deleteAttribute('luce');illumina([f],d,file);let sum=0;const l=f.cabin.attributes.luce;for(let i=0;i<l.count;i++)sum+=hypot(l.getX(i),l.getY(i),l.getZ(i));assert.ok(sum/l.count>.02,file+' lies in the dark')
  }
})

test('Of its own body the driver sees bonnet and wings up to the glass, but no second pair of wipers or mirrors',()=>{
  for(const file of files){
    const c=piani[file],[[y0,z0,w0]]=c.vetro,P=[],F=[],I=[],zolla=(x,y,z,m)=>{const n=P.length/3;for(const [a,b] of [[0,0],[.01,0],[0,.01]]){P.push(x+a,y,z-b);F.push(m,1)}I.push(n,n+1,n+2)}
    const front=z0-c.bow
    zolla(0,y0+.01,front-.20,0);zolla(.3,y0+.01,front-.06,0);zolla(.05,y0+.05,front-.03,51);zolla(c.specchi[0],c.specchi[1],c.specchi[2],0);zolla(0,y0-.03,z0+.4,0)
    const t=taglio({index:{array:new Uint16Array(I)},attributes:{position:{array:new Float32Array(P)},finish:{array:new Float32Array(F)}}},file)
    assert.deepEqual([...new Set([...t].map(i=>Math.floor(i/3)))],[0,1],file)
    assert.ok(w0>.5)
  }
})

test('The sign on the wheel is that of the maker: a Thorne keeps its V, every other car of an old cabin has its own, and the wheel they share stays as it is',async()=>{
  const {conStemma,marche,segni}=await import('../src/stemmi.js'),{Sala}=await import('../src/salotti.js'),{lineup:motor}=await import('../src/motor.js')
  for(const [i,m] of models.entries()){const make=motor[i]?.make;if(!m.player&&i>5||!make||['Highway Dept.','Saranac','Kinderhook'].includes(make))continue;const own=marche[m.file];assert.ok(own?segni[own]:make==='Thorne',`${m.name} (${make}) wears the V`)}
  for(const [file,base] of [['trooper',0],['coupe',0],['volta',1],['hyper',1],['fast69',2],['roadster',2]])for(const q of [1,.6]){
    const d=donors[base],before=[d.wheel.index.count,d.wheel.attributes.position.count,d.cabin.index.count],s=conStemma(d,file,new Sala(q),base),g=s.wheel,n=g.attributes.position.count,P=g.attributes.position.array,F=g.attributes.finish.array
    assert.notEqual(g,d.wheel);assert.deepEqual([d.wheel.index.count,d.wheel.attributes.position.count,d.cabin.index.count],before,file+': the shared one is whole')
    for(const a of Object.values(g.attributes)){assert.equal(a.count,n);for(const v of a.array)if(!Number.isFinite(v))assert.fail(file)}
    let top=0,vecchi=0,z=0;for(const v of g.index.array){top=max(top,v);if(v<before[1]&&[74,77].includes(F[3*v])&&hypot(P[3*v],P[3*v+1])<.016)vecchi++;if(v>=before[1]){z=max(z,P[3*v+2]);assert.equal(F[3*v+2],20,'it turns with the wheel');assert.ok(hypot(P[3*v],P[3*v+1])<.026)}}
    assert.ok(top<n);assert.equal(vecchi,0,file+': nothing is left of the V');assert.ok(z>[.047,.0435,.030][base]&&z<[.055,.052,.039][base],file+' '+z)
    if(file==='trooper')assert.equal((before[2]-s.cabin.index.count)/3,128,'no V on its loudspeakers')
  }
})

test('Stallion 69, Linnet S and Volta E have flat tops on their doors, lit like what stood there; the cabin that they share stays as it is',async()=>{
  const {ritocca}=await import('../src/ritocchi.js'),{Sala}=await import('../src/salotti.js'),b=fs.readFileSync(new URL('../public/models/abitacolo.bin',import.meta.url)),own=donors.map(d=>({...d}));illumina(own,await sciogli(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)))
  for(const [file,base,m] of [['fast69',2,67],['roadster',2,67],['volta',1,36]])for(const q of [1,.6]){
    const d=own[base],n0=d.cabin.attributes.position.count,i0=d.cabin.index.count,s=ritocca(d,file,new Sala(q)),g=s.cabin,n=g.attributes.position.count,P=g.attributes.position.array,N=g.attributes.normal.array,F=g.attributes.finish.array,I=g.index.array,e=g.attributes.normal.normalized?127:1
    assert.notEqual(g,d.cabin,file);assert.equal(d.cabin.attributes.position.count,n0);assert.equal(d.cabin.index.count,i0);assert.ok(n>n0&&(n-n0)<6000,file+': '+(n-n0)+' corners')
    for(const a of Object.values(g.attributes)){assert.equal(a.count,n);for(const v of a.array)if(!Number.isFinite(v))assert.fail(file)}
    // seen from above: the new top is level from side to side over most of its width, on both doors
    for(const lato of [-1,1]){let piano=0,tutto=0;for(let k=0;k<I.length;k+=3){const v=[I[k],I[k+1],I[k+2]];if(v[0]<n0||F[3*v[0]]!==m)continue;const [a,c,h]=v.map(j=>[P[3*j],P[3*j+2]]);if(a[0]*lato<.6||Math.abs(a[1])>.6)continue;const A=Math.abs((c[0]-a[0])*(h[1]-a[1])-(c[1]-a[1])*(h[0]-a[0]))/2;tutto+=A;if(v.every(j=>N[3*j+1]/e>.93))piano+=A}
      assert.ok(tutto>.07&&piano/tutto>.6,file+' '+lato+': '+piano+' of '+tutto+' m2 are flat')}
    const l=g.attributes.luce;assert.equal(l.count,n);let sum=0;for(let i=n0;i<n;i++)sum+=hypot(l.getX(i),l.getY(i),l.getZ(i));assert.ok(sum/(n-n0)>.02,file+': the new top lies in the dark')
    assert.ok(![...I].some(v=>v>=n))
  }
  assert.equal(ritocca(own[0],'trooper',new Sala()),own[0],'every other car keeps what it has')
})
