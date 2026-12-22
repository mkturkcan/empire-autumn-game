// Conta (count). The figures of the results run up to what was earned: row after
// row with a quiet tick each, the sum, the credits at the top and the bar of the
// level together with them. Only text and one custom property change, and the
// page is complete at once for whoever does not want motion.
const {min,max,round}=Math
const ROW=170,RUN=240,plain=n=>n.toLocaleString('en-US'),value=e=>+(e?.textContent.replace(/[^\d]/g,'')||0),soft=x=>1-(1-x)**3
let run=null // the count of the present result; a page that is built again in the middle of it goes on from there
export function conta(root,app){
  if(run?.result!==app.result)run={result:app.result,from:0,told:0,over:false}
  const me=run
  if(me.over)return
  const box=root.querySelector('.earn'),sum=box?.querySelector('.sum b')
  if(!sum||!app.taglio?.able)return
  const rows=[...box.querySelectorAll('li:not(.sum)')].map(li=>({li,b:li.querySelector('b')})).filter(r=>r.b),purse=root.querySelector('.driver .credits b')
  const amount=rows.map(r=>value(r.b)),all=value(sum),before=max(0,value(purse)-all),up=box.querySelector('.levelBar span:last-child'),risen=/reached/i.test(up?.textContent??''),rank=risen&&root.querySelector('.driver .level b'),above=rank?.textContent
  if(!all||!rows.length)return
  const show=(e,t)=>{if(e&&e.textContent!==t)e.textContent=t}
  const draw=t=>{
    let total=0
    for(const [i,r] of rows.entries()){
      const x=min(1,max(0,(t-i*ROW)/RUN)),n=round(amount[i]*soft(x));total+=n
      show(r.b,'+'+plain(n));r.li.style.opacity=x>0?1:0
      if(x>0&&i>=me.told){me.told=i+1;app.audio?.cue?.('tally')}
    }
    const end=t>=(rows.length-1)*ROW+RUN;if(end)total=all
    show(sum,'+'+plain(total));show(purse,plain(before+total));box.style.setProperty('--run',(total/all).toFixed(4))
    return end
  }
  // The new level is not told before the bar is full.
  box.classList.add('counting');if(risen){box.classList.add('rising');show(rank,String(app.result.level?.from??above))}
  draw(me.from?performance.now()-me.from:-1)
  const born=performance.now(),step=now=>{
    if(run!==me||!box.isConnected)return
    // The blades of the cut are still in front of it, or the block has not come in yet.
    if(!me.from&&(app.taglio.on||now-born<620))return requestAnimationFrame(step)
    me.from||=now+80
    if(!draw(now-me.from))return requestAnimationFrame(step)
    me.over=true
    if(risen){box.classList.remove('rising');show(rank,above);up.classList.add('risen');app.audio?.cue?.('level')}
  }
  requestAnimationFrame(step)
}
