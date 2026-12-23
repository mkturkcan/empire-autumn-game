// The rain (src/rovescio.js, sopra.js, schizzi.js, pennacchio.js) on every kind of machine. three lists the values of a program at its first picture: one that is
// joined later never arrives, without a word. In version 11 the drops near the car fell like that, without light and without depth, and nobody saw one of them.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {fileURLToPath} from 'node:url'

if(!isMainThread){
  // (which game it is is decided while the modules load, so each kind of machine gets a thread of its own. fields: the noise that the renderer makes first)
  const element=()=>({getContext:()=>null,style:{},addEventListener(){},removeEventListener(){}})
  globalThis.document={createElement:element,createElementNS:element,documentElement:{}}
  globalThis.location={search:'?route=ny73'+workerData,hostname:'localhost'}
  const T=await import('three'),{LightRig}=await import('../src/light.js'),{Rainfall}=await import('../src/weather.js'),{Pioggia}=await import('../src/pioggia.js')
  const {Optics}=await import('../src/optics.js'),{lite,rich}=await import('../src/leggero.js'),{gocce}=await import('../src/rovescio.js')
  const u=Object.assign(new LightRig({}).u,{fields:{value:null}}),scene=new T.Scene(),rain=new Rainfall(scene,u),p=new Pioggia(u,scene),optics=new Optics({texture:{},depthTexture:{}},u)
  rain.near.join(optics,p.plume)
  const own=/^(modelMatrix|modelViewMatrix|projectionMatrix|viewMatrix|normalMatrix|cameraPosition|isOrthographic)$/ // three gives these to every program
  const read=text=>[...text.replace(/\/\/.*$/gm,'').matchAll(/\buniform\s+(?:highp\s+|mediump\s+|lowp\s+)?\w+\s+([^;]+);/g)].flatMap(m=>m[1].split(',').map(n=>n.trim().replace(/\[.*$/,'')))
  const meshes=[...rain.near.meshes,rain.near.lands.placer].map(m=>{
    const M=m.material,out={name:m.name||'places',missing:[],twice:[],nothing:[],drops:m.geometry.instanceCount}
    for(const text of [M.vertexShader,M.fragmentShader]){
      const names=read(text)
      out.twice.push(...names.filter((n,i)=>names.indexOf(n)!==i))
      for(const n of names)if(!own.test(n)&&text.match(new RegExp('\\b'+n+'\\b','g')).length>1&&!M.uniforms[n])out.missing.push(n)
    }
    for(const k in M.uniforms)if(!M.uniforms[k])out.nothing.push(k)
    return out
  })
  // When are the places of the splashes chosen anew? A renderer that only writes down what it is told.
  const lands=rain.near.lands,cam=new T.PerspectiveCamera(50,1.7,.2,6600),said=[]
  cam.position.set(500,20,-300);cam.updateMatrixWorld()
  const r={getContext:()=>({getExtension:()=>({})}),setRenderTarget(){},render(){}},target={depthTexture:{image:{width:100,height:50}},texture:{},width:100,height:50,viewport:{z:100,w:50}}
  const look=(what,time,anew=false)=>{const on=lands.choose(r,optics,target,cam,null,time,false,anew);said.push([what,on,on?lands.place.fresh.value:-1,on?lands.place.still.value:-1,lands.again])}
  look('another place',1);look('its second picture',1.02);look('on the drive',1.04)
  look('a photograph',1.04);look('the same once more',1.04);cam.position.x+=4;cam.updateMatrixWorld();look('the camera goes round',1.04);look('and rests',1.04);look('the same once more',1.04)
  let draws=0;r.render=()=>draws++;target.width=200;target.height=100;look('in another size, to be saved',1.04,true);said.push(['drawn meanwhile',draws]);target.depthTexture.image={width:200,height:100}
  look('on it goes',1.06);cam.position.x+=400;cam.updateMatrixWorld();look('a restart elsewhere',1.08);look('its second picture',1.1,true)
  const t=gocce().image
  parentPort.postMessage({lite,rich,meshes,said,over:optics.over===rain.near,plume:!!p.plume,sheet:{width:t.width,height:t.height,data:t.data}})
}else{
  const run=search=>new Promise((ok,no)=>{const w=new Worker(fileURLToPath(import.meta.url),{workerData:search});w.once('message',m=>{ok(m);w.terminate()});w.once('error',no)})
  const kinds={PC:'',Mac:'&lite=1&rich=1',phone:'&lite=1&rich=0'},seen=await Promise.all(Object.values(kinds).map(run))
  Object.keys(kinds).forEach((kind,i)=>test(kind+': every value that a program of the rain asks for is there before the first picture, and is named once',()=>{
    const {lite,rich,meshes,over,plume}=seen[i]
    assert.equal(lite,kind!=='PC');assert.equal(rich,kind==='Mac')
    assert.deepEqual(meshes.map(m=>m.name).sort(),['Splashes','Valley rain','places',...plume?['Plumes','Wheel water']:[]].sort())
    assert.equal(plume,kind!=='phone')
    for(const m of meshes)assert.deepEqual([m.name,m.missing,m.twice,m.nothing],[m.name,[],[],[]])
    // the light game draws it onto the finished picture, the full game into a layer of its own
    assert.equal(over,lite)
  }))
  test('Splashes keep their places in a photograph and in the larger picture that is saved, and are chosen anew only at another place',()=>{
    for(const {said} of seen)assert.deepEqual(said,[ // (what, are there any, all anew, asks what the camera still sees, wants one more picture)
      ['another place',false,-1,-1,false],['its second picture',true,1,0,false],['on the drive',true,0,0,false],
      ['a photograph',true,1,1,true],['the same once more',true,0,1,false],['the camera goes round',true,0,1,true],['and rests',true,1,1,false],['the same once more',true,0,1,false],
      ['in another size, to be saved',true,0,1,false],['drawn meanwhile',0], // (its depth has not been drawn on yet: nobody may read it)
      ['on it goes',true,0,0,false],['a restart elsewhere',false,-1,-1,false],['its second picture',true,1,0,false]])
  })
  test('The renderer joins them in the same breath as it makes the film pass, long before anything is drawn',()=>{
    const text=fs.readFileSync(new URL('../src/renderer.js',import.meta.url),'utf8'),a=text.indexOf('this.optics=new Optics('),b=text.indexOf('this.precipitation.near?.join(this.optics,')
    assert(a>0&&b>a&&b-a<120,a+' '+b)
  })
  test('A splash bursts, flies apart and is gone, and none of it reaches the picture next to it',()=>{
    const {width:W,height:H,data}=seen[0].sheet,C=64
    assert.deepEqual([W,H],[512,256])
    for(let row=0;row<4;row++){
      const sums=[],tops=[]
      for(let col=0;col<8;col++){
        let sum=0,top=0
        for(let y=0;y<C;y++)for(let x=0;x<C;x++){
          const v=data[(row*C+y)*W+col*C+x]
          if(!x||!y||x===C-1||y===C-1)assert.equal(v,0,`edge ${row} ${col}`)
          sum+=v;if(v>40)top=Math.max(top,y)
        }
        sums.push(sum);tops.push(top)
      }
      assert(Math.max(...sums)>2*sums[7],'it fades '+sums);assert(sums[7]>0)
      assert(tops[0]<20&&Math.max(...tops)>26,'it rises '+tops)
    }
  })
}
