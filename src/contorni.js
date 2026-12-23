// Contorni (outlines): four samples for every outline in the picture of a strong Mac.
//
// The scene has fewer points there than the screen (.6 to .75 of the side while driving), and a crown is hardly anything but outlines: with one sample each its
// leaves came and went from picture to picture. With four the crowns glimmer a third as much (NY-23A at 5560 m, 80 km/h, against the true picture,
// lab9.txt (a trial script, not in this repository)). The depth pass of the leaves says how many samples of a point a leaf covers (fronda.js), and their colour goes where the depth is
// equal, sample by sample.
//
// It is one target with the same textures all the time: `samples` only tells three.js which of its two framebuffers to draw into, and both are made with its
// first use. Outside the draw of the scene the target always carries the full number, whoever copies it (guardia.js: the trial draws, both kinds). A Mac should
// not go to and fro between them: Chrome's Metal layer keeps some 64 finished programs, and every change makes about fifty of them anew in one picture. So the
// picture at rest has its four samples too.
//
// It gives way by itself, for this page: when the card has no more time than for 55 % of the side for some seconds, when the driver refuses the picture or a program
// for it, and when it costs more than DEAR milliseconds. That is weighed once on every computer, in the first picture that stands (pause, menu, photo).
import {contorni as wish,machine} from './leggero.js'
import {cortoUniforms} from './corto.js'
const DEAR=4,LEAST=.55,LONG=5,KEY='empire-autumn-outlines',DRIVE=.42 // (points while driving for one at rest: .65 of the side)
const asked=/[?&]ms=/.test(globalThis.location?.search||''),read=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch{return null}},name=()=>machine.name||'?'
const tell=on=>{if(cortoUniforms.campioni)cortoUniforms.campioni.value=Number(on)} // (the last pass may sharpen more where there is less noise)
const mid=a=>[...a].sort((x,y)=>x-y)[a.length>>1]
export class Contorni{
  constructor(game){
    this.game=game;this.n=wish;this.why='';this.poco=false // (poco: one sample in the next pictures, for tests)
    const known=wish&&read()
    this.known=known?.name===name()?known.cost:null
    this.low=0;this.scales={drawn:0,asked:[],times:[[],[]]}
    if(this.known>DEAR&&!asked){this.n=0;this.why='too dear here: '+this.known+' ms'}
  }
  // The depth pass of the leaves: its cover for the samples, or in and out as ever.
  leaves(on){
    const {u,nature}=this.game
    u.quarti.value=Number(on)
    for(const m of [nature?.treePrepass,nature?.carte?.pre])if(m)m.alphaToCoverage=on
  }
  // Before the target of the scene is bound, and after the draw.
  begin(still){
    if(!this.n)return
    const {r,mainTarget:t,liscio}=this.game,ready=liscio!==false // (liscio, guardia.js: the programs are finished without samples too; until then all pictures have them)
    t.samples=this.n;r.initRenderTarget(t)
    const p=r.properties.get(t)
    if(this.seen!==p.__webglMultisampledFramebuffer){
      this.seen=p.__webglMultisampledFramebuffer
      const gl=r.getContext();r.setRenderTarget(t)
      if(!this.seen||gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE&&!gl.isContextLost())return this.stop('the driver does not take the picture')
    }
    const many=!ready||!this.poco&&!(still&&this.known===null&&this.without())
    if(!many)t.samples=0
    this.leaves(many)
    tell(many)
  }
  end(){
    if(!this.n)return
    this.game.mainTarget.samples=this.n
    this.leaves(false)
    if(this.clock){const {gl,ext}=this.clock;gl.endQuery(ext.TIME_ELAPSED_EXT);this.clock=null}
  }
  // The weighing: ten pictures of the same place with samples, ten without; the first three of each do not count. True: this one without.
  without(){
    const s=this.scales,gl=this.game.r.getContext(),ext=this.ext??=gl.getExtension('EXT_disjoint_timer_query_webgl2')||false
    if(!ext||gl.isContextLost()){this.known=0;return false}
    while(s.asked.length&&gl.getQueryParameter(s.asked[0].q,gl.QUERY_RESULT_AVAILABLE)){
      const {q,k}=s.asked.shift(),ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
      if(ms>.05&&ms<200&&!gl.getParameter(ext.GPU_DISJOINT_EXT))s.times[k].push(ms)
      gl.deleteQuery(q)
    }
    const i=s.drawn++,k=i<10?0:1
    if(i>=20){
      if(s.asked.length&&i<60)return false
      const [a,b]=s.times
      this.known=a.length>4&&b.length>4?+(DRIVE*(mid(a)-mid(b))).toFixed(2):0
      if(a.length>4&&b.length>4)try{localStorage.setItem(KEY,JSON.stringify({name:name(),cost:this.known}))}catch{}
      if(this.known>DEAR)this.dear=true
      return false
    }
    if(i%10>2){const q=gl.createQuery();if(q){gl.beginQuery(ext.TIME_ELAPSED_EXT,q);s.asked.push({q,k});this.clock={gl,ext}}}
    return k===1
  }
  // For good, on this page: the memory goes back at once, three.js makes the target anew with its next use.
  stop(why){
    if(!this.n)return
    this.n=0;this.why=why;this.leaves(false);tell(false)
    const t=this.game.mainTarget;t.samples=0;t.dispose()
    globalThis.__stradaBootTrace?.('outlines',why)
  }
  // Once a second while driving, with the size of the scene (main.js).
  look(scale){
    if(!this.n||this.game.liscio===false)return
    this.low=scale<LEAST?this.low+1:0
    if(this.low>=LONG)this.stop('no time for them: '+Math.round(scale*100)+' % of the side')
    else if(this.dear)this.stop('too dear here: '+this.known+' ms')
  }
}
