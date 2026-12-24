// Taglio (cut). The screen divides along slanted cuts into two or three blades
// that slide along their own edges, hide the change of scene and open on the
// new one. Between them stands the running game: a blade is only a cover with a
// picture, so no scene is ever drawn twice.
//
//   app.taglio?.run(kind,{before,swap,until,dir})  ->  Promise, done when it is open
//     kind   start results garage car road cut open
//     before a promise to wait for behind the closed blades (scenery from the worker)
//     swap   changes the scene; called once, behind the closed blades
//     until  a promise to wait for before opening (a car that still loads)
//     dir    1 forward, -1 back
//     again  the same race once more: nobody is introduced twice
//   app.taglio?.foto(f)   two cars at the line at nearly the same moment (cronaca.js): seen once more from behind the line; `cala` takes it away again
//   app.taglio?.rimette({swap,sign})   the car comes back after a wreck or with R: the running picture itself breaks into three
//
// Only transform and opacity move, and they run on the compositor: a long frame
// of the game does not stop a blade. Any key, click or button ends the motion at
// once. Without animations (tests, reduced motion) swap() runs straight away.
import {Vector3} from 'three'
import {plateURL,roadTitle,sprintTitle,sprintInfo,bothUnits} from './itinerary.js'
import {cambio} from './staffetta.js'
import {routeName,sprints,LENGTH,real,timeStr,roadPoint} from './route.js'
import {difficultyNames} from './race.js'
import {medalNames} from './classification.js'
import {seconds} from './cronaca.js'
import {manner} from './pilota.js'
import {lineup,colours} from './motor.js'
import {drawRelief,prepareRelief,hasRelief} from './mappa.js'
import {stacco} from './stacco.js'

const {max,min,round,tan,PI}=Math
const LEAN=tan(9*PI/180)
const EASE='cubic-bezier(.16,1,.3,1)',LEAVE='cubic-bezier(.6,0,.2,1)'
const CLOSE=250,STEP=34,OPEN=330
const START=900                           // ms a start takes from the click to the open picture, when nothing has to be waited for
// Blades from left to right: where the cuts lie at half height (share of the
// width), which way each comes in, what it shows.
const plans={
  start:{at:[0,.36,.68,1],from:[-1,1,-1],show:['car','map','plate']},
  results:{at:[0,.34,.67,1],from:[1,-1,1],show:['frame','frame','frame']},
  garage:{at:[0,.5,1],from:[-1,1],show:['frame','frame']},
  car:{at:[.4,1],from:[1],show:['frame']},
  cut:{at:[0,.5,1],from:[1,-1],show:['frame','frame']},
  open:{at:[0,.34,.67,1],from:[-1,1,-1],show:['plate','plate','plate']},
  recover:{at:[0,.35,.67,1],tall:[0,.27,.77,1],from:[1,-1,1],show:['frame','frame','frame']}
}
const wait=ms=>new Promise(r=>setTimeout(r,ms))

// Where the lens stands for the first rival, the last one and the player: always over the middle of the road and nearly in line with the car. On the other side it would stand
// in the verge and climb over the car, further round the neighbour on the grid would stand in the picture. (cameras.mjs (a trial script, not in this repository) counted it through for all grids of the six roads.)
export const introduction=(i,car,l,mid)=>({azimuth:(l>0?1:-1)*[2.86,2.93,.22][i],pitch:.052,radius:[8,7.6,8][i],height:.62,fov:33,shift:mid,film:true,free:true,subject:car?{d:car.d,l:car.l,car}:null})
// Who is shown: the man on pole, the one right in front of the player on the grid (from the second place: the one behind), the player.
export const presented=order=>{
  const me=order.findIndex(o=>o.player),first=order.find(o=>!o.player),next=order[me-1]
  return [first,next&&next!==first?next:order[me+1]??order.findLast(o=>!o.player),order[me]]
}
// How each of the five drives, in the order of `manner` (pilota.js): there it is what he does, here it is what is said of him on the grid.
const ways=['By the book','Last of the late brakers','Lets the car flow','Quick and untidy','Gives nothing away']
export const wayOf=car=>ways[manner.indexOf(car?.self)]??''
export class Taglio{
  constructor(app){
    this.app=app
    this.on=false       // blades are on the screen
    this.kind=null      // which cut it is
    this.fermo=false    // the drive stands behind them (main.js makes no ticks)
    this.orbit=null     // camera of the running scene while it introduces somebody
    this.hold=0         // the lights do not run below this second while blades are closed
    this.want=null;this.count=0;this.waiting=[]
    this.moves=new Set();this.hurry=false;this.no=0
    this.root=null
  }
  get able(){return typeof window!=='undefined'&&!!window.Element?.prototype.animate&&!this.app.reducedMotion?.matches&&!document.hidden&&!this.app.plain}
  // Nodes and canvases exist before the first cut.
  build(){
    if(this.root)return
    const root=this.root=document.createElement('div')
    root.id='cut';root.hidden=true;root.setAttribute('aria-hidden','true')
    this.blades=Array.from({length:3},()=>{
      const node=document.createElement('div'),face=document.createElement('div'),rim=document.createElement('i'),shot=document.createElement('canvas'),chart=document.createElement('canvas'),pic=document.createElement('img'),tag=document.createElement('div')
      node.className='blade';face.className='face';rim.className='rim';tag.className='bladeTag';pic.alt=''
      face.append(shot,chart,pic);node.append(face,rim,tag);root.append(node)
      return {node,face,rim,shot,chart,pic,tag,view:shot}
    })
    const title=this.title=document.createElement('div')
    title.className='cutTitle';root.append(title)
    document.body.append(root)
    if(real){this.plate=new Image();this.plate.src=plateURL(routeName);this.plate.decode?.().catch(()=>{})}
    // (at a photo finish the hands are still on the wheel: the keys of driving do not end it)
    const skip=e=>{if(this.on&&(!e.repeat)&&performance.now()-this.since>120&&!(this.kind==='foto'&&/^(Key|Arrow|Shift|Control|Space)/.test(e.code||'')))this.skip()}
    addEventListener('keydown',skip,true);addEventListener('pointerdown',skip,true)
  }
  // In a quiet moment of a page: the nodes, and the map that the middle blade of a start will show.
  ready(){
    if(!real||!this.able||this.on)return
    this.build()
    const {at}=plans.start,H=innerHeight,k=min(2,devicePixelRatio||1)
    prepareRelief(routeName,round(round((at[2]-at[1])*innerWidth+LEAN*H)*k),round(H*k))
  }
  skip(){
    if(this.kind==='recover')return // (the hands are on the wheel, every key would end it)
    this.hurry=true
    for(const m of this.moves)try{m.finish()}catch{}
    for(const w of this.waiting)w.done();this.waiting=[]
  }
  // ---- the picture of the running game ----
  // main.js calls this after every drawn frame, in the same task, while the
  // drawing buffer still holds the picture.
  drawn(){
    if(this.app.game?.late)return // this frame only made scenery behind the closed blades (renderer.js), there is no picture in it
    this.count++
    if(this.want){const w=this.want;this.want=null;w()}
    if(this.waiting.length)this.waiting=this.waiting.filter(w=>this.count<w.at||(w.done(),false))
  }
  frames(n,limit=500){
    if(this.hurry)n=1
    return new Promise(done=>{const w={at:this.count+n,done};this.waiting.push(w);setTimeout(()=>{this.waiting=this.waiting.filter(x=>x!==w);done()},limit)})
  }
  // Where the player's car stands in the picture, as a share of its width.
  carAt(){
    const g=this.app.game,p=g?.car?.position
    return p?.clone&&g.camera?.isCamera?.5+.5*p.clone().project(g.camera).x:.5
  }
  // Copies the part of the picture behind each blade of the list onto it.
  freeze(list,limit=180){
    return new Promise(done=>{
      let open=true
      const copy=()=>{
        if(!open)return
        open=false
        const src=this.app.game?.canvas,W=src?.width,H=src?.height
        if(W&&H)for(const b of list){
          const k=min(1,1920/W),w=(b.x1-b.x0)*W,x=b.show==='car'?max(0,min(W-w,this.carAt()*W-w/2)):b.x0*W
          const cw=round(w*k),ch=round(H*k)
          if(b.shot.width!==cw||b.shot.height!==ch){b.shot.width=cw;b.shot.height=ch}
          try{b.shot.getContext('2d',{alpha:false}).drawImage(src,x,0,w,H,0,0,cw,ch);b.shot.hidden=false;b.pic.hidden=b.chart.hidden=true;b.view=b.shot}catch{}
        }
        done()
      }
      this.want=copy
      setTimeout(()=>{if(this.want===copy){this.want=null;open=false;done()}},limit)
    })
  }
  // ---- blades ----
  lay(kind,opts){
    const q=plans[kind],W=innerWidth,H=innerHeight,over=LEAN*H/2,p=q.tall&&H>W?{...q,at:q.tall}:q
    const list=p.show.map((show,i)=>{
      const b=this.blades[i],first=!i&&!p.at[0],last=p.at[i+1]===1
      // The box around the slanted blade; the outer ones reach past the edge.
      const x0=first?0:p.at[i]*W-over,x1=last?W:p.at[i+1]*W+over,w=x1-x0
      b.x0=x0/W;b.x1=x1/W;b.dir=p.from[i]*(opts.dir||1)
      const l=first?-2*over:0,r=last?w+2*over:w
      b.node.hidden=false
      b.node.style.cssText='left:'+x0.toFixed(1)+'px;width:'+w.toFixed(1)+'px;clip-path:polygon('+(first?l:2*over).toFixed(1)+'px 0,'+r.toFixed(1)+'px 0,'+(last?r:w-2*over).toFixed(1)+'px 100%,'+l.toFixed(1)+'px 100%)'
      // A gold edge along the cut.
      b.rim.hidden=last
      if(!last)b.rim.style.clipPath='polygon('+(w-4)+'px 0,'+w+'px 0,'+(w-2*over).toFixed(1)+'px 100%,'+(w-2*over-4).toFixed(1)+'px 100%)'
      // (the piece in the middle goes first: the gold stays with its neighbours, on both sides of the gap)
      // (its own gold is the edge above, where it falls out: hidden until then)
      if(kind==='recover'){b.rim.hidden=!first&&!last;b.rim.style.clipPath=last?'polygon('+(2*over).toFixed(1)+'px 0,'+(2*over+4).toFixed(1)+'px 0,4px 100%,0 100%)':first?b.rim.style.clipPath:'polygon(0 0,100% 0,100% 5px,0 5px)'}
      b.tag.innerHTML='';b.tag.style.cssText='left:'+(first?W*.034:over+W*.018).toFixed(0)+'px'
      b.shot.hidden=b.chart.hidden=b.pic.hidden=true;b.show=show;b.view=b.shot
      if(show==='plate'){
        if(b.pic.src!==this.plate?.src&&this.plate)b.pic.src=this.plate.src
        b.pic.hidden=false;b.view=b.pic
        b.pic.style.cssText='width:'+W+'px;height:'+H+'px;left:'+(-x0).toFixed(1)+'px'
      }else if(show==='map'){
        // Not on the canvas of the frozen pictures: that one has no transparency, the map would stand on black.
        const c=b.view=b.chart
        c.style.cssText='width:100%;height:100%';c.hidden=!opts.map||!hasRelief(routeName)
        if(!c.hidden)drawRelief(c,routeName,opts.map)
      }else b.shot.style.cssText='width:100%;height:100%'
      return b
    })
    for(let i=list.length;i<this.blades.length;i++)this.blades[i].node.hidden=true
    return list
  }
  away(b,k=1){const H=innerHeight*1.03*k;return 'translate3d('+(-b.dir*H*LEAN).toFixed(1)+'px,'+(b.dir*H).toFixed(1)+'px,0)'}
  move(node,frames,duration,delay=0,easing=EASE){
    const m=node.animate(frames,{duration:this.hurry?1:duration,delay:this.hurry?0:delay,easing,fill:'both'})
    this.moves.add(m)
    return m.finished.catch(()=>{}).then(()=>{this.moves.delete(m);return m})
  }
  shut(list){
    return Promise.all(list.map((b,i)=>{
      // The picture inside keeps drifting until the blade leaves again, however long somebody has to wait.
      b.drift=b.view.animate([{transform:'scale(1.13)',easing:'cubic-bezier(.2,.7,.3,1)'},{transform:'scale(1.07)',offset:.1,easing:'linear'},{transform:'scale(1)'}],{duration:11e3,fill:'both'})
      return this.move(b.node,[{transform:this.away(b)},{transform:'none'}],CLOSE,i*STEP)
    }))
  }
  open(list,step=STEP){
    return Promise.all(list.map((b,i)=>this.move(b.node,[{transform:'none'},{transform:this.away(b,-1)}],OPEN,i*step,LEAVE).then(()=>{b.node.hidden=true;b.drift?.cancel()})))
  }
  say(html,cls=''){
    const t=this.title
    t.className='cutTitle '+cls;t.innerHTML=html;t.hidden=!html
    if(html)this.move(t,[{opacity:0,transform:'translate3d(7vw,0,0)'},{opacity:1,transform:'none'}],CLOSE+120,70)
  }
  hush(){if(!this.title.hidden)return this.move(this.title,[{opacity:1,transform:'none'},{opacity:0,transform:'translate3d(-5vw,0,0)'}],190,0,LEAVE).then(()=>{this.title.hidden=true})}
  async run(kind,{before,swap,until,dir=1,title='',map=null,again=false}={}){
    if(this.on)this.end()
    if(!this.able||!plans[kind]){const r=swap?.();await (until||r);return}
    this.build()
    const no=++this.no,mine=()=>no===this.no
    this.on=true;this.kind=kind;this.hurry=false;this.since=performance.now()
    let swapped=false
    let meet=false
    const change=()=>{if(!swapped){swapped=true;const g=this.app.game;if(g&&this.on&&kind!=='car'){g.veiled=2;cambio(false,7e3)}const r=swap?.();until??=r?.then?r:null;if(kind==='start'&&this.on){meet=again?false:this.introducible;this.hold=3.05}}} // the lights wait until the blades open. On a first visit all long programs that are ready take over here (staffetta.js), not one by one while the picture opens.
    this.finish=change
    try{
      this.root.style.visibility='hidden';this.root.hidden=false
      const list=this.lay(kind,{dir,map}),frames=list.filter(b=>b.show==='frame'||b.show==='car')
      if(kind==='open'||kind==='results'){
        // Already covered: the loading picture, or the frozen last frame.
        if(frames.length){await this.freeze(frames);if(!mine())return}
        for(const b of list)b.node.style.transform='none'
        this.root.style.visibility=''
        if(title)this.say(title,kind)
        change()
        if(kind==='results')await this.shatter(list)
      }else{
        if(frames.length){await this.freeze(frames);if(!mine())return}
        for(const b of list)b.node.style.transform=this.away(b)
        this.root.style.visibility=''
        this.app.audio?.cue?.('whoosh')
        if(title)this.say(title,kind)
        await this.shut(list);if(!mine())return
        if(before){await this.patience(before(),mine);if(!mine())return}
        change()
      }
      await this.frames(3,2000);if(!mine())return
      if(until){
        await this.patience(until,mine);if(!mine())return
        await this.frames(2);if(!mine())return
      }
      if(meet){await this.rivals(list);if(!mine())return}
      else if(kind==='start'&&!again){
        const left=START-OPEN-2*STEP-(performance.now()-this.since)
        if(left>0&&!this.hurry){await this.frames(1e4,left);if(!mine())return}
      }
      this.hold=0;if(this.app.game)this.app.game.veiled=0
      this.hush()
      // The blades open on a drawing of the land; the real picture runs out from the car.
      const wire=this.app.game?.filo,s=this.app.state,left=s.countdown,last=left>1.9?1.12:max(0,left-.8)
      // The lights lead it: the real picture is complete just before the third one comes on, however few pictures a second the machine draws.
      // (They count faster than seconds, drive.js: by the clock on the wall the far hills were still lines at the third light.)
      if(kind==='start')wire?.wave?.({seconds:1.7,delay:.16,by:left>0?()=>(left-.12-s.countdown)/(left-.12-last):null})
      else if(kind==='results'||kind==='garage'&&dir>0)wire?.scan?.({seconds:1.05,delay:.3})
      await this.open(list)
    }finally{change();if(mine())this.end()}
  }
  // Waits; after a second it says so, under whatever title stands there.
  async patience(what,mine){
    let ready=!what
    if(ready)return
    const p=Promise.resolve(what).catch(()=>{}).then(()=>{ready=true})
    await Promise.race([p,wait(1000)])
    if(ready||!mine())return
    this.title.querySelector('.loading')||(this.title.hidden?this.say('<small class="loading">Loading</small>'):this.title.insertAdjacentHTML('beforeend','<small class="loading">Loading</small>'))
    await p
    if(mine())this.title.querySelector('.loading')?.remove()
  }
  // The car comes back. The running picture breaks along two cuts, gold runs down them, and behind it the car is set on the road again, whole. The piece in the
  // middle falls out first (downwards: the wreck in it is gone before the whole car shows, and the road ahead comes first): for a moment a split screen, the wreck on the left and on the right, between them the car that rolls again. Then the outer two give
  // way to the sides, so that the road grows from the middle outwards. The drive stands from the first cut until the gap opens, then the driver has the wheel.
  // Nobody can skip it, nine tenths of a second after the key all is free. True when it has run to its end; without animations the change is a plain one.
  async rimette({swap,sign=''}={}){
    if(this.on){if(this.kind==='recover')return false;this.end()}
    if(!this.able){swap?.();return false}
    const no=++this.no,mine=()=>no===this.no,W=innerWidth,H=innerHeight,go=(x,y)=>'translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)',along=k=>go(-H*k*LEAN,H*k)
    this.on=true;this.kind='recover';this.hurry=false;this.since=performance.now()
    let changed=false
    const change=()=>{if(!changed){changed=true;swap?.()}}
    this.finish=change
    try{
      this.build();this.root.style.visibility='hidden';this.root.hidden=false
      // (the pieces stay where they are, the picture inside jumps along the cut and comes closer: nothing shows at the rim of the screen)
      const list=this.lay('recover',{}),[left,middle,right]=list,jump=[-.021,.024,-.018].map(k=>along(k)+' scale('),ease='cubic-bezier(.55,0,.3,1)'
      this.app.invalidate?.()
      await this.freeze(list,450);if(!mine())return false
      if(list.some(b=>b.shot.hidden)){change();return false} // (no picture came: a plain change)
      for(const b of list)b.node.style.transform='none'
      left.tag.innerHTML=sign
      document.body.classList.add('rimette')
      this.fermo=true;this.root.style.visibility=''
      left.clock=left.rim.animate([{transform:along(-1)},{transform:'none',offset:.12},{transform:'none'}],{duration:1000,easing:'linear',fill:'backwards'})
      right.rim.animate([{transform:along(1)},{transform:'none'}],{duration:115,delay:30,easing:'cubic-bezier(.4,0,.3,1)',fill:'backwards'})
      const crack=Promise.all(list.map((b,i)=>{
        b.drift=b.shot.animate([{transform:jump[i]+'1)'},{transform:jump[i]+'1.12)'}],{duration:1500,delay:150,fill:'forwards'})
        return this.move(b.shot,[{transform:along(0)+' scale(1)'},{transform:jump[i]+'1.06)'}],110,40,'cubic-bezier(.2,1.5,.4,1)')
      }))
      if(sign)this.move(left.tag,[{opacity:0,transform:'translate3d(-3vw,0,0)'},{opacity:1,transform:'none'}],150,50)
      // (the first cut is on the screen before the repair begins)
      await wait(0);if(!mine())return false
      change()
      // Two pictures of the new scene behind the closed pieces: the first one is the dear one.
      await Promise.all([crack,this.frames(2,500)]);if(!mine())return false
      this.fermo=false
      // The split screen stands as long as the time allows (the clock of the animations: a film in slow motion shows the same).
      const stand=max(230,545-(+left.clock.currentTime||0))
      // (what is over grows dim, so that the eye goes to what goes on)
      for(const b of [left,right])this.move(b.shot,[{opacity:1},{opacity:.55}],240)
      middle.rim.hidden=false
      this.move(middle.node,[{transform:'none'},{transform:along(1.02)}],230,0,'cubic-bezier(.45,.02,.8,.62)').then(()=>{if(mine())middle.node.hidden=true})
      await Promise.all([
        this.move(left.node,[{transform:'none'},{transform:go(-left.x1*W-8,0)}],250,stand,ease),
        this.move(right.node,[{transform:'none'},{transform:go((1-right.x0)*W+8,0)}],250,stand+40,ease)
      ])
      return mine()
    }finally{change();if(mine())this.end()}
  }
  // The last frame breaks along the cuts, stands for a moment and lets go.
  async shatter(list){
    const y=[-.028,.034,-.024]
    await Promise.all(list.map((b,i)=>{
      const H=innerHeight*y[i],to='translate3d('+(-H*LEAN).toFixed(1)+'px,'+H.toFixed(1)+'px,0)'
      b.drift=b.shot.animate([{transform:'scale(1)'},{transform:'scale(1.05)'}],{duration:1400,easing:EASE,fill:'both'})
      return this.move(b.node,[{transform:'none'},{transform:to}],420,i*STEP).then(()=>{b.rest=to})
    }))
    if(!this.hurry)await wait(200)
  }
  end(){
    this.finish?.();this.finish=null
    this.no++;this.on=false;this.kind=null;this.fermo=false;this.hold=0;this.hurry=false;if(this.app.game)this.app.game.veiled=0
    if(this.orbit){this.orbit=null;if(this.app.game)this.app.game.force=true}
    document.body.classList.remove('staged','rimette')
    if(!this.root)return
    this.root.hidden=true
    for(const m of this.moves)try{m.cancel()}catch{}
    this.moves.clear()
    for(const w of this.waiting)w.done();this.waiting=[]
    for(const b of this.blades){for(const n of [b.node,b.face,b.shot,b.chart,b.pic,b.tag,b.rim])n.getAnimations?.().forEach(a=>a.cancel());b.tag.innerHTML=''}
    this.title.hidden=true
  }
  // ---- who else is on the grid ----
  // Two rivals and the player, one after the other, each live in his own blade
  // while the others stand still. The clock of the lights waits for it.
  get introducible(){const s=this.app.state;return s.competing&&s.countdown>0&&s.race?.order?.length>2&&!this.app.prefs.start&&!this.app.briefStart}
  async rivals(list){
    const {app}=this,s=app.state,order=s.race.order
    const cast=presented(order)
    document.body.classList.add('staged')
    this.hush()
    for(const [i,who] of cast.entries()){
      // From the second race on the lights already run while the last blade shows the own car.
      if(i===2&&app.progress?.data.runs)this.hold=2.25
      const b=list[i],car=who.car,mid=(b.x0+b.x1)/2-.5
      this.orbit=introduction(i,car,car?car.l:s.l,mid)
      app.game.force=true;app.game.veiled=2
      const place=order.indexOf(who)+1,paint=car?who.paint??colours[who.tint]?.[1]:app.officina?.orders[s.carId].paint??colours[app.prefs.paints[s.carId]]?.[1]
      b.tag.innerHTML='<b>'+place+'</b><span>'+who.name+'<small>'+lineup[who.carId].name+'</small>'+(wayOf(car)?'<em>'+wayOf(car)+'</em>':'')+'</span>'
      b.tag.style.setProperty('--paint',paint||'#fff')
      await this.frames(3,2000);if(!this.on)return
      app.audio?.cue?.('tap')
      const out=this.move(b.face,[{transform:'none'},{transform:this.away(b,-1)}],210,0,LEAVE)
      this.move(b.tag,[{opacity:0,transform:'translate3d(3vw,0,0)'},{opacity:1,transform:'none'}],240,60)
      await out;b.drift?.cancel()
      if(!this.hurry)await Promise.race([wait(i===2?330:300),this.frames(999,i===2?330:300)])
      if(!this.on)return
      // The live picture stays where it was, as a still.
      await this.freeze([b],1500)
      b.face.getAnimations().forEach(a=>a.cancel())
      if(this.hurry)break
    }
    this.orbit=null;app.game.force=true;app.game.veiled=2
    await this.frames(3,2000)
    document.body.classList.remove('staged')
  }
  // ---- photo finish ----
  // The last moment before the line once more, slower and slower (moviola.js); it stands as the player crosses it. Then who is who, and what lies between them
  // in hundredths. Enter, Esc or a click goes on. The picture stays until the results have copied it (cala).
  async foto(f){
    const {moviola:film,game:g}=this.app
    if(this.on||!this.able||!film?.ready||!g?.camera)return
    this.build()
    const no=++this.no,going=()=>no===this.no&&!this.hurry,since=performance.now()
    this.on=true;this.kind='foto';this.hurry=false;this.since=since
    document.body.classList.add('staged')
    const box=this.board??=document.body.appendChild(Object.assign(document.createElement('div'),{id:'arrivo',hidden:true}))
    box.setAttribute('aria-hidden','true')
    film.arrive(f.row.car)
    while(going()&&!film.stands&&performance.now()-since<5e3)await this.frames(1,300)
    if(going()){
      await this.frames(2)
      const s=film.state,other=film.cast[film.close?.n],at=new Vector3(),you=f.place,his=f.won?you+1:you-1
      const who=(q,n,name)=>{
        roadPoint(q.d,q.l,1.62,at).project(g.camera)
        const x=(at.x*.5+.5)*innerWidth,y=(.5-at.y*.5)*innerHeight
        return at.z<1&&x>0&&x<innerWidth&&y>0?'<div class="who'+(q===s?' you':'')+'" style="translate:'+x.toFixed(0)+'px '+y.toFixed(0)+'px"><b>'+n+'</b><span>'+name+'</span></div>':''
      }
      box.innerHTML=(other?who(other,his,f.name):'')+who(s,you,'You')+'<div class="gap'+(f.won?' good':'')+'"><small>Photo finish</small><b>'+seconds(f.margin)+'</b><span>'+(f.won?'ahead of ':'behind ')+f.name+'</span></div>'
      box.hidden=false
      for(const [i,el] of [...box.children].entries())this.move(el,[{opacity:0,transform:'translate3d(0,14px,0)'},{opacity:1,transform:'none'}],240,i*70)
      this.app.audio?.cue?.('split')
      for(const t=performance.now();going()&&performance.now()-t<1350;)await this.frames(1,200)
    }
    if(no===this.no){this.no++;this.on=false;this.kind=null;this.hurry=false}
  }
  // The photo finish gives way to the page of results.
  cala(){
    if(this.board)this.board.hidden=true
    document.body.classList.remove('staged')
    if(this.app.moviola?.close)this.app.moviola.stop()
  }
  finishTitle(){
    const s=this.app.state,p=s.competing?s.race.place:0,got=this.app.result?.medal
    return '<b>'+(p?p+['','st','nd','rd','th','th','th'][p]:got?medalNames[got]:'Finish')+'</b><small>'+timeStr(s.timing)+'</small>'
  }
  // What the menu says while the blades are closed.
  startTitle(course,mode){
    const c=sprints[course]
    if(!c)return '<b>'+roadTitle.replace(/^NY-\S+ /,'')+'</b><small>'+(mode==='race'?'Race':'Time trial')+stacco+bothUnits(LENGTH,this.app.prefs.imperial)+'</small>'
    const info=sprintInfo(course)
    return '<b>'+(info.to||sprintTitle(course))+'</b><small>'+(mode==='race'?'Race'+stacco+difficultyNames[this.app.prefs.difficulty]:'Time trial')+(info.length?stacco+bothUnits(info.length,this.app.prefs.imperial):'')+'</small>'
  }
}
