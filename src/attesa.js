// Attesa: the loading bar. Most of the wait is the graphics driver linking the
// shader programs, and while it works the main thread often cannot move
// anything: a bar moved by script stands still just when people begin to doubt.
// So the script only says where the bar is heading, and the compositor moves
// it. Between two pieces of news it creeps on at the pace of the last seconds,
// slower and slower towards the mark that it must not pass yet.
import {pacco,stato,ascolta} from './deposito.js'
import {segna,nota} from './riserva.js'
const {min,max,exp,abs}=Math
const clamp=(v,a,b)=>min(b,max(a,v))
const CATCH=.18            // s to make up what is missing
const PACE=.02             // of the bar a second, until there is something to go by
const STEP=.006,AGAIN=1    // less than this part of the bar is news for a new curve only after so many seconds
const beats=[0,.07,.15,.25,.4,.6,1,1.6,2.5,4,6,9,13,18,24]

// Where the bar stands t seconds after the last news.
// p: where it stood then, s: what is really done, v: pace, top: what will be
// done once the jobs in hand are.
export function creep({p,s,v,top},t){
  const b=max(p,s),room=max(0,top-b)
  return b-(b-p)*exp(-t/CATCH)+(room>1e-6?room*(1-exp(-v*t/room)):0)
}

// report(amount, text, next): what is done, 0 to 1, what is going on, and what
// will be done when the jobs in hand are (4 % more when nothing is said).
// Never back, and never 100 % before report(1).
let one=null
// When each stage of this start began (ms): avvio.js keeps the last few starts for check.html.
export const passi=[]
export function attesa(root,label,offline,now=()=>performance.now()/1e3){
  if(!pacco)return misura(root,label,offline,now)
  if(one)return one
  // The itch.io edition: half of the bar for the megabytes (deposito.js), half for the work that main.js reports. Both run at the same time.
  const push=misura(root,label,false,now),count=document.getElementById('loadBytes'),mb=v=>(v/1e6).toFixed(1)
  let own=0,text='',heard=0,late=0
  // A minute without any news: something has got stuck (no memory left?). The page goes on waiting, and offers to begin again.
  const news=()=>{clearTimeout(late);if(root.classList.contains('late')){root.classList.remove('late','again');label.textContent=say()}late=setTimeout(()=>{if(root.hidden||still()||stato.failed||root.classList.contains('done')||root.classList.contains('error'))return;root.classList.add('late','again');label.textContent='This takes unusually long. Wait, or try again'},6e4);late.unref?.()}
  const mix=v=>.5*(stato.total?stato.bytes/stato.total:0)+.5*v,say=()=>stato.failed?'The connection is gone':stato.broken?'The connection broke, trying again':stato.done?text:'Loading the road'
  const still=()=>!!root.dataset?.still // (main.js: the graphics driver has stopped, its text stays)
  const show=()=>{
    if(still())return
    root.classList.toggle('again',!!stato.failed)
    const said=stato.done||!stato.total?nota:mb(stato.bytes)+' of '+mb(stato.total)+' MB'
    if(count&&count.textContent!==said)count.textContent=said // (the same text again would be set again)
    if(stato.failed||stato.broken)label.textContent=say()
  }
  ascolta(()=>{news();const t=now();if(t-heard<.12&&!stato.failed&&!stato.done)return;heard=t;show();if(!still())push(mix(own),say())})
  return one=(amount,stage,next)=>{news();if(stage!==text){passi.push([Math.round(performance.now()),stage]);segna(stage)}own=amount;text=stage;if(still())return;push(amount>=1?1:min(.99,mix(amount)),amount>=1?stage:say(),next==null?undefined:mix(next));show()}
}
function misura(root,label,offline,now){
  // The offline copy has unpacked its files before the engine starts.
  const start=offline?.21:.03,share=v=>start+(1-start)*clamp(v,0,1)
  const fill=root.querySelector?.('#bar i'),live=!!fill?.animate&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const o={p:start,s:start,v:PACE,top:start}
  let at=now(),mark=at,done=start,pace=PACE,film=null,timer=0,films=0,aim=0
  // (on the bar and on the number beside it: on the whole screen all of it, every card, was styled anew eight times a second)
  const own=fill?.parentNode?.style??root.style,number=root.querySelector?.('.loadNumber')?.style,write=v=>{for(const s of [own,number])s?.setProperty('--loaded',String(v))}
  // At once with every piece of news: a moment later the page may be blocked.
  const hand=()=>{
    const old=film
    film=fill.animate(beats.map(b=>({offset:b/beats.at(-1),transform:'scaleX('+creep(o,b).toFixed(5)+')'})),{duration:beats.at(-1)*1e3,fill:'forwards'})
    old?.cancel()
  }
  const stop=()=>{clearInterval(timer);timer=0}
  const tick=()=>{
    if(root.hidden||root.classList.contains('error'))return stop()
    write(creep(o,now()-at))
  }
  if(live)fill.parentNode.classList.add('live')
  return (amount,text,next)=>{
    const s=share(amount),t=now(),last=amount>=1,goal=share(next??amount+.04)
    if(s<o.s)return
    if(label.textContent!==text)label.textContent=text
    // The curve that is running leads on by itself. While the card worked at the first picture the same news came eighty times a second, and a new one
    // began every time: 836 of them on NY-218 in a simulated phone, and 290 MB of dead objects behind them.
    if(!last&&films&&t-at<AGAIN&&s-o.s<STEP&&abs(goal-aim)<STEP)return
    films++;aim=goal
    // The pace of the last seconds, from the real progress alone.
    if(t-mark>.25){
      pace+=((s-done)/(t-mark)-pace)*(1-exp((mark-t)/4))
      mark=t;done=s
    }
    o.p=creep(o,t-at);at=t;o.s=s
    o.top=last?1:max(o.p,s,min(.99,goal))
    // Ahead of the truth already: hold back, but go on moving. And the way that
    // is left has to last for a while: nobody knows how long the next job takes.
    const lead=o.p>s?(o.p-s)/max(1e-6,o.top-s):0
    o.v=min(clamp(pace,.004,.08)*max(.12,(1-lead)**2),(o.top-max(o.p,s))/5)
    if(!live)return write(s)
    hand()
    if(last){write(1);stop()}
    else{
      write(o.p)
      if(!timer){timer=setInterval(tick,120);timer.unref?.()} // Node: a test may end before the bar does
    }
  }
}
// One picture on screen before something blocks the page, so that the last
// news is out. A page in the background draws none and does not wait for it.
export const breath=()=>new Promise(resolve=>{requestAnimationFrame(()=>setTimeout(resolve));setTimeout(resolve,90)})
