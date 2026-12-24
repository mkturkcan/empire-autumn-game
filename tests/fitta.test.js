// The dense rain between the drops one can tell apart (src/fitta.js): a small picture of drops, already drawn out along their fall.
import test from 'node:test'
import assert from 'node:assert/strict'
import {gocciole,regola,prepara,fittaUniforms,LANES,ROWS,METRES,LENGTHS} from '../src/fitta.js'

const {width:W,height:H,data}=gocciole().image,at=(x,y,c)=>data[4*(((y%H+H)%H)*W+x)+c]
// how far a drop reaches along the fall: metres until the picture has forgotten where it was
const reach=c=>{
  let mean=0,square=0;const n=W*H;for(let i=c;i<data.length;i+=4){mean+=data[i];square+=data[i]**2}
  mean/=n;const all=square/n-mean**2;let far=1
  for(;far<H/2;far++){let s=0;for(let x=0;x<W;x+=3)for(let y=0;y<H;y+=3)s+=(at(x,y,c)-mean)*(at(x,y+far,c)-mean);if(s/((W/3|0)+1)/((H/3|0)+1)/all<.5)break}
  return {mean,far:far*METRES/H}
}
test('The same drops at four lengths: the longer the shutter, the longer and fainter each is, and none is a flat grey',()=>{
  assert.deepEqual([W,H],[LANES,ROWS])
  const r=LENGTHS.map((_,c)=>reach(c))
  for(let c=1;c<4;c++)assert(r[c].far>r[c-1].far*1.3,`${LENGTHS[c]} m reaches ${r[c].far} m, ${LENGTHS[c-1]} m ${r[c-1].far} m`)
  for(let c=0;c<4;c++){
    let most=0,none=0;for(let i=c;i<data.length;i+=4){most=Math.max(most,data[i]);none+=data[i]<8}
    assert(most>110,'one drop in many is bright');assert(r[c].mean>4&&r[c].mean<70,'thin as rain: '+r[c].mean);assert(none/(W*H)>.02||c>1,'air between them')
  }
})
test('It closes without a seam: the last row goes on in the first, as any two rows do',()=>{
  const step=(a,b)=>{let s=0;for(let x=0;x<W;x++)for(let c=0;c<4;c++)s+=Math.abs(at(x,a,c)-at(x,b,c));return s/W/4}
  let mean=0;for(let y=0;y<H-1;y+=7)mean+=step(y,y+1);mean/=Math.ceil((H-1)/7)
  assert(step(H-1,0)<mean*1.6,`${step(H-1,0)} at the seam, ${mean} elsewhere`)
})
test('The lengths go over into one another, and the picture is there before the first drop',()=>{
  fittaUniforms.fitta.value=null;regola(0,.3);assert.equal(fittaUniforms.fitta.value,null)
  const t=prepara();assert.equal(prepara(),t);regola(.5,.3);assert.equal(fittaUniforms.fitta.value,t)
  const w=m=>{regola(.5,m);return fittaUniforms.fittaLong.value.toArray()}
  for(let m=.02;m<3;m*=1.13){const v=w(m);assert(Math.abs(v.reduce((a,b)=>a+b)-1)<1e-9);assert(v.every(x=>x>=0&&x<=1));assert(v.filter(x=>x>0).length<3)}
  LENGTHS.forEach((m,i)=>assert(w(m)[i]>.999,m+' m'));assert(w(.02)[0]>.999);assert(w(9)[3]>.999)
})
