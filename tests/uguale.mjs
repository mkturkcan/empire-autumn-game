// Two big arrays, or two whole bodies, compared without printing them. When assert.deepEqual or assert.equal fails on such a pair, node writes out both sides to
// show the difference: for one car body that took 17 to 40 GB and minutes (Dec 22). Here the message only says how many numbers differ, and which is the first.
import assert from 'node:assert/strict'

export function sameArray(a,b,what=''){
  const say=t=>(what?what+': ':'')+t
  assert.ok(a&&b&&a.length!==undefined&&b.length!==undefined,say('no array'))
  if(ArrayBuffer.isView(a)&&ArrayBuffer.isView(b))assert.equal(a.constructor.name,b.constructor.name,say('another kind of array'))
  assert.equal(a.length,b.length,say('another length'))
  let n=0,first=-1;for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i])){n++;if(first<0)first=i}
  if(n)assert.fail(say(`${n} of ${a.length} numbers differ, the first at ${first}: ${a[first]} and ${b[first]}`))
}
export function sameThing(a,b,what=''){if(a!==b)assert.fail((what?what+': ':'')+'not the same object: '+name(a)+' and '+name(b))}
const name=o=>o==null?String(o):(o.constructor?.name??typeof o)+(o.name?' "'+o.name+'"':'')+(o.uuid?' '+o.uuid.slice(0,8):'')
