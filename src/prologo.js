// Prologo (prologue). The opening film: what a new visitor sees while the game loads behind it. It is made of the game's own pictures (tools/intro.mjs)
// and lies in public/intro/. It plays once in a browser and holds nothing up: any key, a click, a tap or a button of a pad ends it at once, and the
// front page (invito.js) stands there as if there had been no film. Its last picture is the one of the first card, over the whole screen: the film fades over
// it, the card goes back into its window (invito.sipario) and the name of the game flies to its place in the corner.
// Where no film can be shown (nobody wants motion, a slow line, a machine that falls behind) its picture with the two names stands there for a moment instead.
// index.html asks the same question as vuole() before the first picture (class `prologo` on <html>: dark, no cards), so that no card flashes up before the film.
import {invito,makers} from './invito.js'
import {apparecchio} from './leggero.js'

export const KEY='empire-autumn-prologo',START=2000,STALL=2000,SWAP=1200 // ms without a first picture, without a new one, and until the small film takes over, counted while the page is awake (veglia)
// The road that is built behind the film holds the page up for seconds at a time while the film plays on. Such a pause counts as one look at the clock, or the
// first look after it would take a film for dead that never had a chance.
export const veglia=(now,last)=>Math.min(Math.max(0,now-last),180)
// need: Mbit a second the line must have, for the film and for the game that loads beside it (the files run at 9.6 and 2.4).
export const files={grande:{src:'./intro/intro-1440.mp4',need:26},piccolo:{src:'./intro/intro-720.mp4',need:7}}
// The picture with the names: how long it stands (ms), and at which second of the film they come.
export const nomi={src:'./intro/names.webp',ms:2600,at:7.5}
// Where the name of the game stands in the last picture, in parts of its width and height: left, top, width (tools/intro-type.js draws it there).
export const titolo={x:.14,y:.15,w:.72}
// Film and card are both 16 by 9 and both fill the window from its middle, so the last picture lies on the card to the pixel in every shape of window; what is
// read stands within the middle three quarters, which a window of 4 by 3 still shows. A narrower one (a phone held upright) shows the whole film between black
// bars, and there the two pictures change over in a dissolve. frame: the film in a window, in pixels.
export function frame(W,H,whole=W/H<1.3){const k=(whole?Math.min:Math.max)(W/16,H/9),w=16*k,h=9*k;return {whole,x:(W-w)/2,y:(H-h)/2,w,h}}
// With the name the light goes down (tools/intro-shots.js, evening): two soft ellipses and the dark rim of the lens, as factors of light. The same shade lies on
// the card when the film goes, and lifts while the card goes into its window. at: middle, r: half width in heights of the picture, gain: what is left there.
export const sera={win:[{at:[.5,.86],r:[2.2,.5],gain:[.3,.34,.43]},{at:[.5,.12],r:[2.2,.52],gain:[.36,.43,.58]}],rim:.2}
// The shade at a place of the picture (0..1 from the lower left corner), as factors for values of the screen.
export function ombra(u,v){
  const d=(u-.5)**2+((v-.5)*.82)**2,x=Math.min(1,Math.max(0,(d-.06)/.4)),rim=1-sera.rim*x*x*(3-2*x)
  return [0,1,2].map(k=>(rim*sera.win.reduce((a,w)=>a*(1+(w.gain[k]-1)*Math.exp(-(((u-w.at[0])*16/9/w.r[0])**2+((v-w.at[1])/w.r[1])**2))),1))**(1/2.2))
}
// That shade over the card, which fills the window from its middle in every shape of it.
export function velo(){
  const c=page.createElement('canvas'),{x,y,w,h}=frame(innerWidth,innerHeight,false);c.id='prologo-sera';c.width=64;c.height=36
  const g=c.getContext('2d'),p=g?.createImageData(64,36);if(!p)return null
  for(let j=0;j<36;j++)for(let i=0;i<64;i++){const s=ombra((i+.5)/64,1-(j+.5)/36),o=(j*64+i)*4;for(let n=0;n<3;n++)p.data[o+n]=s[n]*255;p.data[o+3]=255}
  g.putImageData(p,0,0);c.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${h}px`;page.body.append(c);return c
}

// How fast the line is, as well as one can know after the first pictures of the page: from their files; without one an ordinary line.
export function linea({connection:c,resources=[]}={}){
  if(c?.saveData||/2g|3g/.test(c?.effectiveType??''))return 0
  let best=0
  for(const r of resources){const ms=r.responseEnd-r.responseStart;if(r.transferSize>4e4&&ms>0)best=Math.max(best,r.transferSize*8/1e3/Math.max(ms,1))}
  if(best)return best
  return 12 // (not c.downlink: a fresh browser says about 1.5 to 2.7 there before it has measured anything; a line that is too slow is caught by START)
}
// The file for this screen, line and machine (a small one has the road to build meanwhile), or none.
export function sceglie({width=1280,height=720,dpr=1,mbit=12,cores=8,memory=8}={}){
  if(mbit<files.piccolo.need)return null
  return cores>4&&memory>4&&Math.min(width,height*16/9)*dpr>1500&&mbit>=files.grande.need?files.grande:files.piccolo
}
// Is this file the one that is on its way already?
export const presa=(early,file)=>!!early&&!early.error&&!!early.src?.endsWith(file.src.slice(1))
// Does it play by itself? At the first visit to the front page, never for a tool, never on the way to a drive, a race or an invitation. (Where somebody wants
// no motion, the names only.) ?intro=1 plays it always, ?intro=0 never.
export function vuole({search='',hash='',webdriver=false,seen=false,hidden=false}={}){
  const q=new URLSearchParams(search),asked=q.get('intro')
  if(asked==='1')return true
  return !(asked==='0'||seen||hidden||webdriver||hash||['test','diagnostics','play','drive','bench'].some(k=>q.has(k)))
}

const page=globalThis.document,nav=globalThis.navigator,kept=()=>{try{return localStorage.getItem(KEY)}catch{return null}},keep=()=>{try{localStorage.setItem(KEY,'1')}catch{}}
const curve='cubic-bezier(.3,.7,.1,1)'
const look=`
#prologo{position:fixed;inset:0;z-index:2000;background:#000;overflow:hidden;cursor:default;outline:none}
#prologo.whole video{object-fit:contain}
#prologo.clear{background:none;pointer-events:none}
#prologo video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000 center/cover no-repeat;transition:opacity .28s linear}
#prologo.clear video{opacity:0}
#prologo.fast :is(video,.pr-names){transition-duration:.16s}
#prologo .pr-names{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .28s linear}#prologo.whole .pr-names{object-fit:contain}
#prologo.calm .pr-names{opacity:1}#prologo.clear .pr-names{opacity:0}
#prologo button{position:absolute;bottom:max(18px,3.2vmin);border:0;margin:0;padding:.5em 1.1em .42em;background:#0008;color:#f7f5ee;font:400 max(13px,1.75vmin)/1.2 Officina,Bahnschrift,"DIN Alternate","Avenir Next Condensed","Roboto Condensed",Arial,sans-serif;letter-spacing:.02em;transform:skewX(-9.6deg);cursor:pointer;opacity:0;transition:opacity .5s linear;pointer-events:none}
#prologo button.on{opacity:.82;pointer-events:auto}#prologo button.on:is(:hover,:focus-visible){opacity:1;background:#ffbf31;color:#0a1510;outline:none}
#prologo .pr-skip{right:max(18px,3.6vmin)}#prologo .pr-sound{left:max(18px,3.6vmin)}
#prologo.clear button{opacity:0!important;pointer-events:none}
#prologo .pr-name{position:absolute;left:0;top:0;transform-origin:0 0;opacity:0}
#prologo .pr-name svg{display:block;width:100%;height:auto;overflow:visible}
html.prologo-film .av-mark{visibility:hidden}
#prologo-sera{position:fixed;z-index:1999;pointer-events:none;mix-blend-mode:multiply}`

let live=null
// No film after all: what index.html asked for is not fetched to its end.
const lascia=(v=globalThis.__film)=>{if(v===globalThis.__film)globalThis.__film=null;try{v?.pause();v?.removeAttribute('src');v?.load()}catch{}}
// Plays the film over whatever stands there; the answer is a promise that ends with it. again: somebody has asked for it, from the menu. calm: the names only.
export function mostra({again=true,calm=false}={}){
  if(live||!page?.body)return live
  const c=nav?.connection,mbit=linea({connection:c,resources:globalThis.performance?.getEntriesByType?.('resource')?.filter(r=>/\.(webp|js|css)(\?|$)/.test(r.name))??[]})
  // (index.html has asked for the small film before all other files, for a browser asks for video last. A fast line gets the large one, and if that has no picture
  // after a moment, because the files of the game came first, the small one that is there already takes its place. A phone, which has the road to hold as well,
  // keeps the small one: the pictures that wait for their turn would be 100 MB there, now it is a quarter of that)
  const early=globalThis.__film??null,machine={width:innerWidth,height:innerHeight,dpr:devicePixelRatio||1,cores:nav?.hardwareConcurrency||8,memory:apparecchio.halves?4:nav?.deviceMemory||8};globalThis.__film=null
  const file=calm?null:sceglie({...machine,mbit})??(again?files.piccolo:null),mine=!!file&&presa(early,file)
  let spare=!mine&&file&&early&&!early.error?early:null;if(early&&!mine&&!spare)lascia(early)
  const root=page.documentElement
  if(!file&&!mbit){root.classList.remove('prologo');return null} // (a saver gets no picture either)
  if(!page.getElementById('prologo-look')){const s=page.createElement('style');s.id='prologo-look';s.textContent=look;page.head.append(s)}
  let film=mine?early:page.createElement('video');const box=page.createElement('div'),skip=page.createElement('button'),sound=page.createElement('button')
  box.id='prologo';box.tabIndex=-1;box.setAttribute('role','dialog');box.setAttribute('aria-label','Opening film')
  if(file&&!mine)film.src=file.src
  skip.type=sound.type='button';skip.className='pr-skip';sound.className='pr-sound';skip.textContent='Skip';sound.textContent='Sound'
  box.append(film,sound,skip);page.body.append(box);box.focus?.({preventScroll:true})
  // (black covers the page from here on, so index.html may show it again behind it: only the name of the game stays away, the film brings it)
  const front=!again&&invito.front;root.classList.add('prologo-film');root.classList.remove('prologo')
  if(front)invito.preludio?.() // (the first card stands behind the film from now on, and no key or pad reaches the cards)
  const fit=()=>box.classList.toggle('whole',frame(innerWidth,innerHeight).whole);fit();addEventListener('resize',fit)
  let over=false,begun=false,done,at=-1,idle=0,seen=performance.now(),held=null,shade=null,quiet=false,mark=null
  const end=new Promise(r=>done=r),timers=[],late=(f,ms)=>timers.push(setTimeout(f,ms)),stop=e=>{e.preventDefault?.();e.stopImmediatePropagation?.()}
  const leave=()=>{
    for(const t of timers)clearTimeout(t);clearInterval(watch);removeEventListener('keydown',key,true);removeEventListener('keyup',stop,true);removeEventListener('resize',fit)
    lascia(film);lascia(spare);spare=null
    box.remove();shade?.remove();root.classList.remove('prologo','prologo-film');live=null;done()
  }
  // how: 'film' it is through, 'names' their time is over, 'skip' somebody had enough, 'fail' it did not come. In each case the front page is there at once.
  const close=how=>{
    if(over)return
    over=true;clearInterval(watch)
    if(how!=='film'){
      let v=film.volume;const down=setInterval(()=>{v-=.12;if(v<=0){clearInterval(down);film.pause()}else film.volume=v},16)
      // (enough of it: the page stands there finished with the very next picture, and only after that is the film taken apart)
      const soft=how==='names';if(soft)box.classList.add('fast','clear');else box.style.display='none'
      root.classList.remove('prologo-film');if(front)invito.sipario?.(!soft);late(leave,190);return
    }
    // The name stays where the film has it, the picture behind it changes hands, then the name goes to its corner.
    const mark=page.querySelector('#load:not([hidden]) .av-mark svg'),{x:X,y:Y,w,h}=frame(innerWidth,innerHeight),x=X+titolo.x*w,y=Y+titolo.y*h
    let name=null
    if(front&&mark){
      name=page.createElement('div');name.className='pr-name';name.append(mark.cloneNode(true));name.style.width=titolo.w*w+'px';name.style.transform=`translate3d(${x}px,${y}px,0)`;name.style.opacity=1;box.append(name)
    }
    if(front)shade=velo()
    box.classList.add('clear')
    late(()=>{
      const go=front?invito.sipario?.():null
      shade?.animate?.([{opacity:1},{opacity:0}],{duration:620,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'})
      if(name){const r=mark.getBoundingClientRect();if(r.width&&name.animate)name.animate([{transform:`translate3d(${x}px,${y}px,0) scale(1)`},{transform:`translate3d(${r.left}px,${r.top}px,0) scale(${r.width/(titolo.w*w)})`}],{duration:620,easing:curve,fill:'forwards'})}
      late(()=>Promise.resolve(go).finally(()=>leave()),name?640:120)
    },300)
  }
  // ---- Whoever has had enough ----
  const key=e=>{if(e.ctrlKey||e.metaKey||e.altKey||/^(Shift|Control|Alt|Meta|Tab|F\d+|Audio.*|Volume.*)/.test(e.key))return;stop(e);if(e.repeat)return;if(page.activeElement===sound&&/^(Enter| )$/.test(e.key))return loud();close('skip')}
  const loud=()=>{film.muted=false;film.volume=1;sound.classList.remove('on')}
  addEventListener('keydown',key,true);addEventListener('keyup',stop,true)
  box.addEventListener('click',e=>{e.stopPropagation();if(e.target===sound)loud();else close('skip')})
  // ---- The names instead ----
  const names=()=>{
    if(over||quiet)return
    quiet=true;const p=page.createElement('img');p.className='pr-names';p.alt=makers;p.src=nomi.src;box.insertBefore(p,sound)
    p.decode().then(()=>{if(over)return;begun=true;if(!again)keep();box.classList.add('calm');sound.classList.remove('on');film.pause();late(()=>skip.classList.add('on'),600);late(()=>close('names'),nomi.ms)},()=>close('fail'))
    late(()=>{if(!box.classList.contains('calm'))close('fail')},1500)
  }
  // A machine that cannot keep up leaves pictures out: a third of the last two seconds, and the road needs it more than the film does.
  const lame=()=>{
    const q=film.getVideoPlaybackQuality?.(),t=film.currentTime;if(!q||again)return false
    if(!mark||page.hidden||t<mark.t){mark=page.hidden?null:{t,all:q.totalVideoFrames,lost:q.droppedVideoFrames};return false}
    if(t-mark.t<2)return false
    const all=q.totalVideoFrames-mark.all,lost=q.droppedVideoFrames-mark.lost;mark=null;return lost>all*.34
  }
  // ---- The film ----
  const started=()=>{if(begun||over)return;begun=true;idle=0;lascia(spare);spare=null;if(!again)keep();late(()=>skip.classList.add('on'),1500);if(film.muted)late(()=>film.muted&&sound.classList.add('on'),600)}
  const dress=v=>{
    Object.assign(v,{preload:'auto',playsInline:true,disablePictureInPicture:true,disableRemotePlayback:true});v.setAttribute('playsinline','')
    v.addEventListener('playing',()=>{if(v===film)started()});v.addEventListener('ended',()=>{if(v===film)close('film')});v.addEventListener('error',()=>{if(v===film&&!over&&!change())close('fail')})
  }
  // The small film for the large one that does not come.
  const change=()=>{if(!spare||begun)return false;const v=film;film=spare;spare=null;dress(film);v.replaceWith(film);lascia(v);idle=0;at=-1;if(live)live.film=film;run();return true}
  dress(film)
  const run=()=>film.play()?.catch?.(e=>{if(over)return;if(!film.muted&&e?.name==='NotAllowedError'){film.muted=true;run()}else if(e?.name!=='AbortError')close('fail')})
  if(file)run();else names()
  // Does it still move, and well enough? And the pads.
  const watch=setInterval(()=>{
    if(over)return
    const now=performance.now(),awake=veglia(now,seen);seen=now
    for(const p of nav?.getGamepads?.()??[]){if(!p?.connected)continue;const down=p.buttons.some(b=>b?.pressed);if(held===false&&down)return close('skip');held=down}
    if(quiet)return
    const lost=()=>begun&&film.currentTime<nomi.at?names():close('fail')
    if(page.hidden||film.currentTime!==at){at=film.currentTime;idle=0;if(begun&&lame())lost()}
    else if((idle+=awake)>(begun?STALL:spare?SWAP:START)){if(!begun&&change())return;if(begun&&film.duration-film.currentTime<.4)close('film');else lost()}
  },60)
  live={end,close,box,film};return live
}
// The first visit: index.html has set the class before the first picture; without it nothing happens here.
export function inizia(){
  const root=page?.documentElement
  if(!root)return null
  const asked=new URLSearchParams(location.search).get('intro')==='1',calm=!asked&&!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,want=vuole({search:location.search,hash:location.hash,webdriver:!!nav?.webdriver,seen:!!kept(),hidden:!!page.hidden})
  if(!want||!invito.front||invito.chosen||invito.leaving){root.classList.remove('prologo');lascia();return null}
  clearTimeout(globalThis.__prologo)
  const r=mostra({again:false,calm});if(!r&&asked)return mostra({again:true})
  return r
}
if(page?.documentElement?.classList?.contains?.('prologo'))inizia();else lascia()
