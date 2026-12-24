import test from 'node:test'
import assert from 'node:assert/strict'
import {Impugnatura,presa,nome,forza,funzioni,words,COUNT} from '../src/impugnatura.js'
import {Accordo,domande} from '../src/accordo.js'
import {Glance} from '../src/glance.js'
import {impugna,detto,mano} from '../src/pulsanti.js'

const XBOX='Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',SONY='DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'
const pad=(index,id=XBOX,mapping='standard',n=17,axes=4)=>({index,id,mapping,connected:true,axes:Array(axes).fill(0),buttons:Array.from({length:n},()=>({value:0}))})
const box=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),m}}

test('Of several controllers the one that moved last is held; one that only lies there never takes over',()=>{
  const g=new Impugnatura(),a=pad(0),b=pad(1,SONY),old=pad(2,'USB Keyboard','')
  a.axes[0]=.03
  g.look([a,b,null,old],10);assert(g.raw)
  b.buttons[0].value=1;g.look([a,b,old],20);assert.equal(g.raw,b);assert.equal(g.level('hand'),1)
  b.buttons[0].value=0;g.look([a,b,old],30);assert.equal(g.raw,b)
  a.axes[0]=-.9;g.look([a,b,old],40);assert.equal(g.raw,a);assert(g.level('left')>.8&&g.level('right')===0)
  // One that rests with a trigger half down (or drifts) does not come back by itself.
  b.axes[1]=.05;g.look([a,b,old],50);assert.equal(g.raw,a)
  a.connected=false;g.look([a,b],60);assert.equal(g.raw,b)
  assert.equal(g.look([],70),null);assert.equal(g.level('gas'),0)
})
test('The names of devices as a person says them',()=>{
  assert.equal(nome(XBOX),'Xbox controller');assert.equal(nome(SONY),'DualSense')
  assert.equal(nome('Logitech G29 Driving Force Racing Wheel (Vendor: 046d Product: c24f)'),'Logitech G29 Driving Force Racing Wheel')
  assert.equal(nome('046d-c294-Logitech Driving Force'),'Logitech Driving Force');assert.equal(nome(''),'Controller')
})
test('Every function has a word and a button of its own; another button swaps, and it is remembered',()=>{
  const store=box(),g=new Impugnatura(store)
  assert.deepEqual(Object.keys(words).sort(),Object.keys(funzioni).sort())
  assert.equal(new Set(Object.values(funzioni)).size,Object.keys(funzioni).length)
  assert.equal(g.give('hand',2),'recover');assert.equal(g.table.recover,funzioni.hand);assert(g.changed)
  assert.equal(g.give('hand',2),null)
  const again=new Impugnatura(store);assert.equal(again.table.hand,2);assert.equal(again.table.recover,0);assert.deepEqual(again.at(2),['hand'])
  again.plain();assert(!new Impugnatura(store).changed)
  // Nonsense in the store changes nothing.
  store.setItem('empire-autumn-pad','{"table":{"gas":99,"brake":"x","hand":-1},"maps":7}');const odd=new Impugnatura(store);assert.deepEqual(odd.table,{...funzioni});assert.deepEqual(odd.maps,{})
  store.setItem('empire-autumn-pad','{');assert.deepEqual(new Impugnatura(store).table,{...funzioni})
})
test('Steering on the right stick: the left one looks round',()=>{
  const g=new Impugnatura(),a=pad(0);g.give('left',21);g.give('right',22)
  a.axes[0]=.7;a.axes[2]=-.6;g.look([a],1);assert.deepEqual(g.glance,[.7,0]);assert(g.level('left')>.5);assert.equal(g.tasto('look'),'Left stick');assert.equal(g.tasto('steer'),'Right stick')
})

// A wheel as browsers hand it out: no names, pedals that rest at 1 and end at -1, a cross that is one axis, and pedals that say 0 until they are touched.
const WHEEL='Logitech G29 Driving Force Racing Wheel (Vendor: 046d Product: c24f)'
function ask(first=0){
  const g=pad(3,WHEEL,'',24,10);g.axes=[0,0,first,0,0,first,0,0,0,1.2857];let t=0
  const turns=[],a=new Accordo(WHEEL,x=>turns.push(x.n)),look=(ms=16)=>{t+=ms;a.look([null,g],t)},rest=()=>{for(let i=0;i<30;i++)look()}
  const sweep=(axis,to,back)=>{const from=g.axes[axis];for(let i=1;i<=12;i++){g.axes[axis]=from+(to-from)*i/12;look()}for(let i=1;i<=12;i++){g.axes[axis]=to+(back-to)*i/12;look()}rest()}
  const push=i=>{g.buttons[i].value=1;look();look();g.buttons[i].value=0;look();look()}
  const hat=v=>{g.axes[9]=v;rest();g.axes[9]=1.2857;rest()}
  return {g,a,look,rest,sweep,push,hat,turns}
}
test('A steering wheel without names: asked once, then a controller like the others',()=>{
  for(const first of [1,0]){
    presa.maps={}
    const {g,a,rest,sweep,push,hat}=ask(first);rest()
    sweep(0,-.5,.004);assert.equal(a.n,1,'left');sweep(0,.52,-.003);assert.equal(a.n,2,'right')
    sweep(2,-1,1);assert.equal(a.n,3,'accelerator');sweep(5,-1,1);assert.equal(a.n,4,'brake')
    push(0);push(1);hat(-1);hat(.142);hat(.714);hat(-.428);assert.equal(domande[a.n]?.[0],5)
    push(4);push(5);push(3);push(2);push(9);push(0);assert(a.done,'one that is taken already: there is none for the last question')
    assert(a.keep());assert(!a.map[8])
    g.axes=[0,0,1,0,0,1,0,0,0,1.2857];presa.seen.clear();presa.look([g],1);assert.equal(presa.raw,g);assert(presa.wheel)
    assert.equal(presa.level('gas'),0);assert.equal(presa.level('brake'),0);assert(Math.abs(presa.level('left')-presa.level('right'))<.02)
    g.axes[0]=-.5;g.axes[2]=-1;presa.look([g],2);assert(presa.level('left')>.98&&presa.level('gas')>.98)
    g.axes[0]=.26;g.axes[2]=0;g.axes[5]=-.5;presa.look([g],3);assert(Math.abs(presa.level('right')-.5)<.03&&Math.abs(presa.level('gas')-.5)<.01&&Math.abs(presa.level('brake')-.75)<.01)
    g.axes[9]=.142;g.buttons[4].value=1;presa.look([g],4);assert.equal(presa.force[13],1);assert.equal(presa.force[12],0);assert.equal(presa.level('up'),1)
    impugna(g.id);assert.equal(mano.kind,'xbox');assert.equal(detto('gas'),'Accelerator');assert.equal(detto('hand'),'Button 1');assert.equal(detto('steer'),'Wheel')
  }
  presa.maps={};presa.look([],9)
})
test('Setting it up again and leaving in the middle keeps the old answers; without steering nothing is kept',()=>{
  const old={left:{a:0,r:0,f:-1},right:{a:0,r:0,f:1}};presa.maps={[WHEEL]:old}
  const a=new Accordo(WHEEL);assert(!presa.maps[WHEEL]);a.skip();assert(!a.keep());a.cancel();assert.equal(presa.maps[WHEEL],old)
  // The way back: one question earlier, its answer forgotten.
  const {a:b,sweep,rest}=ask(1);rest();sweep(0,-.6,0);assert.equal(b.n,1);b.previous();assert.equal(b.n,0);assert(!b.map.left)
  // Twice the same side is no answer to the second question.
  rest();sweep(0,-.6,0);sweep(0,-.6,0);assert.equal(b.n,1);presa.maps={}
})
test('An old pad: sticks that are axes, a cross of four buttons, pedals that are buttons',()=>{
  const {g,a,rest,sweep,push}=ask(0);g.axes=[0,0,0,0];rest();sweep(0,-1,0);sweep(0,1,0);push(7);push(6);assert.deepEqual([a.map.gas,a.map.brake],[{b:7},{b:6}]);push(2);assert.deepEqual(a.map[0],{b:2})
  assert.equal(forza(g,{b:7}),0);assert.equal(forza(g,null),0);presa.maps={}
})
test('Looking round with the stick goes the short way, behind the car too, and never cuts; letting go swings back',()=>{
  const g=new Glance(),step=(o,n=40)=>{for(let i=0;i<n;i++)g.update({orbit:o,look:0,back:0},1/60)}
  step(1.4);assert(Math.abs(g.angle-1.4)<.02&&!g.rear&&!g.cut)
  step(3);assert(g.rear&&g.behind===1&&!g.cut);step(-3,3);assert(g.angle>3||g.angle<-2.9,'through the back, not round the front');step(-3);assert(Math.abs(g.angle+3)<.02)
  g.update({orbit:null,look:0,back:0},1/60);assert(!g.cut&&Math.abs(g.angle)>1.5);for(let i=0;i<90;i++)g.update({orbit:null,look:0,back:0},1/60);assert.equal(g.angle,0);assert(!g.enabled)
  // A button for the look back still cuts.
  g.update({orbit:null,look:0,back:1},1/60);assert(g.cut&&g.rear&&Math.abs(g.angle)>3)
})
test('COUNT covers the buttons and both sticks',()=>assert.equal(COUNT,25))
