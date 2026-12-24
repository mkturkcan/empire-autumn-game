// After the browser has closed the game (src/riserva.js): the mark of a start, what takes it away, and which form of the phone comes next.
import test from 'node:test'
import assert from 'node:assert/strict'
import {APPARECCHI,FORME,CORTA} from '../src/apparecchi.js'

// A page of its own for every start: the module is read anew, the store stays.
let turn=0
async function page(store,{search='',hidden=false}={}){
  const on={},listen=(name,f)=>{(on[name]??=[]).push(f)}
  globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}
  globalThis.document={hidden,addEventListener:listen};globalThis.addEventListener=listen;globalThis.location={search}
  const m=await import('../src/riserva.js?'+turn++)
  return {m,fire:(name,e={})=>{for(const f of on[name]??[])f(e)},hide(v){document.hidden=v;this.fire('visibilitychange')}}
}
const N=FORME.length,kept=store=>JSON.parse(store.get('empire-autumn-riserva'))

test('A page that was left in peace begins with the full form again',async()=>{
  const store=new Map();let p=await page(store)
  assert.equal(p.m.forma(N),0);assert.equal(p.m.nota,'');p.m.segna('Planting the forest');assert.equal(kept(store).run.stage,'Planting the forest')
  p.fire('pagehide');assert.equal(kept(store).run,undefined)
  p=await page(store);assert.equal(p.m.forma(N),0)
  // in the background a phone closes whatever it likes: that is nobody's fault
  p.hide(true);assert.equal(kept(store).run,undefined);p.m.segna('Drawing the first view');assert.equal(kept(store).run,undefined)
  p=await page(store);assert.equal(p.m.forma(N),0);p.hide(true);p.hide(false);assert.ok(kept(store).run)
})
test('A page that died in front of somebody comes back smaller, says where it ended, and never goes below the last form',async()=>{
  const store=new Map();let p=await page(store,{search:'?route=whiteface'});p.m.forma(N);p.m.segna('Planting the forest')
  p=await page(store);assert.equal(p.m.forma(N),1);assert.match(p.m.nota,/Planting the forest/);assert.equal(p.m.ultima.road,'whiteface');assert.equal(p.m.ultima.form,0)
  p.m.segna('Driving');assert.equal(kept(store).run.stage,'Driving')
  p=await page(store);assert.equal(p.m.forma(N),2);assert.match(p.m.nota,/s of driving/)
  p=await page(store);assert.equal(p.m.forma(N),N-1);p.fire('pagehide')
  // the smaller form stays, for a month
  p=await page(store);assert.equal(p.m.forma(N),N-1);assert.equal(p.m.nota,'');p.fire('pagehide')
  p=await page(store);assert.equal(p.m.forma(N,Date.now()+31*864e5),0)
})
test('When the graphics process goes the page loads again by itself: that counts as well',async()=>{
  const store=new Map();let p=await page(store);p.m.forma(N);p.m.segna('Driving');p.m.caduta();p.fire('pagehide');p.hide(true);assert.ok(kept(store).run.gone) // (in the order of the browsers)
  p=await page(store);assert.equal(p.m.forma(N),1);assert.match(p.m.nota,/graphics driver stopped/)
  p.hide(true);p.m.caduta();p.fire('pagehide');p=await page(store);assert.equal(p.m.forma(N),1) // (lost in the background)
})
test('A driver that refuses a program gets the first form with the short ones, once',async()=>{
  const store=new Map(),short=CORTA;assert.ok(short>0);assert.equal(FORME[short].rich(),false)
  let p=await page(store);p.m.forma(N);p.m.segna('Driving');assert.ok(p.m.cede(short));p.fire('pagehide');p.hide(true)
  p=await page(store);assert.equal(p.m.forma(N),short);assert.match(p.m.nota,/graphics driver stopped/);assert.equal(p.m.cede(short),false);p.fire('pagehide')
  p=await page(store);assert.equal(p.m.forma(N),short)
  p=await page(store,{search:'?forma=0'});p.m.forma(N);assert.equal(p.m.cede(short),false) // (a tool)
})
test('A form by hand marks nothing, and without a store nothing breaks',async()=>{
  const store=new Map();let p=await page(store,{search:'?forma=2'});assert.equal(p.m.forma(N),2);p.m.segna('Driving');p.m.caduta();assert.equal(store.size,0)
  p=await page(store,{search:'?forma=9'});assert.equal(p.m.forma(N),N-1)
  p=await page(store);globalThis.localStorage={getItem(){throw Error('denied')},setItem(){throw Error('denied')}}
  assert.equal(p.m.forma(N),1);p.m.segna('Planting the forest');p.fire('pagehide')
  p=await page(store,{search:'?lost=1'});globalThis.localStorage={getItem(){throw Error('denied')},setItem(){throw Error('denied')}};assert.equal(p.m.forma(N),2)
})
test('Every smaller form takes less than the one before, and names nothing that the table does not have',()=>{
  const forms=FORME.map(f=>({...APPARECCHI.phone,...f}))
  for(const f of FORME)for(const k of Object.keys(f))assert.ok(k in APPARECCHI.phone,k)
  for(let i=1;i<forms.length;i++){
    const [a,b]=[forms[i-1],forms[i]]
    for(const p of [.15,.28,.5,1]){assert.ok(b.canvas(p)<a.canvas(p));assert.ok(b.low(p)[1]<a.low(p)[1]&&b.low(p)[1]<=b.canvas(p));b.shadows(p,false).forEach((n,k)=>assert.ok(n<=a.shadows(p,false)[k]))}
    for(const k of ['waiting','grain','bodies','reach','photo'])assert.ok(b[k]<a[k],k)
    assert.ok(b.darkroom<=a.darkroom)
  }
})
