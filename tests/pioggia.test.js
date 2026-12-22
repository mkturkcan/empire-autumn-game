// Drops on the lens (src/pioggia.js): few after the rain and out by the border, never many in front of the road.
import test from 'node:test'
import assert from 'node:assert/strict'
globalThis.__route='ny23a'
const {Pioggia,BEAD,MAX}=await import('../src/pioggia.js')
const A=16/9
const lens=(seed=1)=>{
  const P=Object.create(Pioggia.prototype);let a=seed
  for(const k of BEAD)P[k]=new Float32Array(MAX)
  P.n=0;P.carry=0;P.rnd=()=>(a=(a*16807)%2147483647)/2147483647
  return P
}
const weather=(rain,speed,screen=false)=>({aspect:A,rain,speed,screen,drip:rain?0:.32,dry:rain?0:1,gust:.002})
const drive=(P,p,secs,look)=>{for(let i=0;i<secs*30;i++){P.slide(p);look?.(P,i)}}

test('after the rain: a few small beads by the border, and none of them runs while the car stands',()=>{
  for(let seed=1;seed<9;seed++){
    let sum=0,most=0
    const P=lens(seed)
    drive(P,weather(0,0),90,P=>{
      sum+=P.n;most=Math.max(most,P.n)
      for(let i=0;i<P.n;i++){const x=P.x[i]/A,y=P.y[i];assert.ok(x<.13||x>.87||y>.84,`${x} ${y}`);assert.ok(P.r[i]<.02&&!P.run[i])}
    })
    assert.ok(sum/2700<2&&most<=4,sum/2700+' '+most)
  }
})
test('in the rain the glass never fills up, and before the road it stays nearly clear',()=>{
  for(const speed of [0,15,30,60])for(const screen of [false,true]){
    let sum=0,mid=0,most=0,n=0
    const P=lens(5)
    drive(P,weather(1,speed,screen),60,(P,i)=>{
      if(i<300)return
      n++;sum+=P.n;most=Math.max(most,P.n)
      for(let k=0;k<P.n;k++){const x=P.x[k]/A-.5,y=P.y[k]-.45;if(x*x*9+y*y*9<.25)mid+=Math.PI*P.r[k]**2}
    })
    // (behind the car they are few and drawn large, out of focus, and the wind of the drive takes them off: pioggia.js)
    assert.ok(screen?sum/n>15&&sum/n<60&&most<90:speed>11?most===0:sum/n>3&&most<30,speed+' '+screen+' '+sum/n+' '+most)
    assert.ok(mid/n/(Math.PI*A/36)<.006,speed+' '+mid/n) // share of the middle ellipse under water
  }
})
test('the same place shows the same drops, so a still can be taken twice',()=>{
  const a=lens(7),b=lens(7);drive(a,weather(1,0),9);drive(b,weather(1,0),9)
  assert.equal(a.n,b.n);assert.deepEqual([...a.x],[...b.x]);assert.ok(a.n>3)
})
