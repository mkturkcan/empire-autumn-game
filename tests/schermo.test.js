import test from 'node:test'
import assert from 'node:assert/strict'

// The game inside the frame of its own page, as in the itch.io package (tools/itch-zip.mjs): the page keeps the screen, the game only asks for it.
const inner=new EventTarget(),shop=new Map(),told=()=>change?.()
let change=null,screen=null,asked=0,refuse=false,active=true
const page={fullscreenEnabled:true,documentElement:{requestFullscreen(){}},addEventListener(k,f){if(k==='fullscreenchange')change=f},removeEventListener(){},get fullscreenElement(){return screen},async exitFullscreen(){screen=null;told()}}
const frame={id:'gioco',ownerDocument:page,async requestFullscreen(){asked++;if(refuse)throw TypeError('no');screen=frame;told()}}
const store={getItem:k=>shop.get(k)??null,setItem:(k,v)=>shop.set(k,String(v)),removeItem:k=>shop.delete(k)}
for(const [k,value] of Object.entries({frameElement:frame,window:globalThis,localStorage:store,sessionStorage:store,location:{search:''},focus(){},navigator:{userActivation:{get isActive(){return active}}},
  document:{querySelector:()=>null,hasFocus:()=>true},addEventListener:inner.addEventListener.bind(inner),dispatchEvent:inner.dispatchEvent.bind(inner)}))Object.defineProperty(globalThis,k,{value,configurable:true,writable:true})
const {schermo}=await import('../src/schermo.js'),{governa}=await import('../src/cornice.js')

const did=[],menu={page:'title',show(p){this.page=p;did.push('show '+p)},close(){this.page='';did.push('close')},key(c){did.push('key '+c)}}
const nap=()=>new Promise(r=>setImmediate(r)),press=async(code,more)=>{inner.dispatchEvent(Object.assign(new Event('keydown'),{code},more));await nap()}
const click=async()=>{inner.dispatchEvent(Object.assign(new Event('pointerup'),{button:0}));await nap()}
const browserLeaves=async()=>{screen=null;told();await nap()}
const shared=async()=>{asked=0;did.length=0}

test('the first click or key takes the screen, and only a plain one',async()=>{
  await press('Escape');await press('KeyR',{ctrlKey:true});await press('F5');await press('Tab')
  assert.equal(asked,0);assert.equal(schermo.on,false)
  active=false;await click();assert.equal(asked,0,'without a fresh click the browser would refuse');active=true
  refuse=true;await click();assert.equal(schermo.on,false);refuse=false
  await press('Enter');assert.equal(schermo.on,true,'refused once, asked again')
  await shared();await click();assert.equal(asked,0,'it has the screen already')
})
test('Esc on the road is a break, going on takes the screen again',async()=>{
  governa({state:{started:true},sigla:{on:false},menu});menu.page='';await shared()
  await browserLeaves();assert.deepEqual(did,['show pause']);assert.equal(schermo.on,false)
  await click();assert.equal(asked,0,'a click in the menu does not')
  menu.close();await nap();assert.equal(schermo.on,true)
  await browserLeaves();await press('Escape');await shared();menu.close();await nap()
  assert.equal(asked,0,'Esc and Esc again: on in a window')
})
test('Esc before the first metre is a break too, a click beside the game is not',async()=>{
  const app={state:{started:false},sigla:{on:false},menu:{...menu,page:''}};did.length=0
  governa(app);await press('KeyW');screen=frame;change();await browserLeaves()
  assert.equal(app.menu.page,'pause')
})
test('Esc in a menu goes one page back and does not take the screen right back',async()=>{
  await press('KeyW');menu.close();await nap();assert.equal(schermo.on,true)
  menu.page='garage';await click();await shared()
  const key=menu.key;menu.key=c=>{key(c);if(c==='Escape')menu.close()}
  await browserLeaves();menu.key=key
  assert.deepEqual(did,['key Escape','close']);assert.equal(asked,0)
  menu.page='pause';await shared();screen=frame;await browserLeaves();assert.deepEqual(did,[],'the pause stays: Esc there would start the car')
})
test('F wants a window, now and on the next visit',async()=>{
  screen=frame;menu.page='';await shared();await schermo.toggle();await nap()
  assert.equal(schermo.on,false);assert.deepEqual(did,[],'no break');assert.equal(shop.get('empire-autumn-screen'),'window')
  await press('KeyW');menu.page='pause';menu.close();await nap();assert.equal(asked,0)
  await schermo.toggle();assert.equal(schermo.on,true);assert.equal(shop.has('empire-autumn-screen'),false)
  await shared();await browserLeaves();assert.deepEqual(did,['show pause'],'and Esc is a break again')
})
test('a browser that says nothing: the game notices by itself that the screen is gone',async()=>{
  await press('KeyW');menu.page='';await shared();screen=frame;await new Promise(r=>setTimeout(r,300))
  screen=null;await new Promise(r=>setTimeout(r,300))
  assert.deepEqual(did,['show pause'])
})
test('a browser that keeps the whole screen for films (iPhone) is not asked for it',()=>{
  const own=page.documentElement;assert.equal(schermo.can,true)
  page.documentElement={};assert.equal(schermo.can,false);page.documentElement=own
  page.fullscreenEnabled=false;assert.equal(schermo.can,false);page.fullscreenEnabled=true
})
