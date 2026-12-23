import {smooth,tunnelShade,real} from './route.js'

// Distance fixes each rain band to the landscape. The player can double
// back through a front, or jump to a sector without waiting for a fade.
export const weatherNames=['Changing','After rain','Rain','Dry','Snow','Storm']
export const SNOW=4,STORM=5
const front=(x,a,b,c,d)=>smooth(a,b,x)*(1-smooth(c,d,x))
// Snow under the Afternoon or Sunset sky is the morning after: broken
// cloud, a low sun and only light flurries. Journey keeps the storm.
// LightRig sets this from the sky choice so every caller agrees.
let snowClear=false
export function setSnowSky(style){snowClear=style!=='journey'}

// Storm: showers under a closed, dark deck, and between them stretches where a low
// sun looks in under the cloud while it goes on raining: one every 1900 m, some 350 m
// long, shifted per road so that they lie where the road looks toward the sun.
const looksIn={ny218:1120,ny73:350,ny23a:900,ny9n:500,ny86:1200,whiteface:700}[real?.id]??0
export function sunBreak(d){
  const f=(((d-looksIn)%1900)+1900)%1900
  return smooth(0,130,f)*(1-smooth(480,640,f))
}

// New snow on a car that stands in it: nothing to see in the first minute, a thin veil after three, after ten as much as on one that has been parked since
// yesterday (in lone flurries hardly anything). Driving off, the wind has it down in eight seconds. su: share of these ten minutes, kept per car;
// coltre: what is seen of it, the number `rest` of the paint.
const manti=new WeakMap()
export const nevica=(su,dt,speed,fall)=>Math.min(1,Math.max(0,su+dt*(Math.abs(speed)<2.2?Math.min(1,fall/.34)/600:-.12)))
export const coltre=su=>smooth(.1,1,su)
// The cars of the traffic and the race: whoever is parked has stood there all night, whoever drives has swept his car and keeps it as it is when he comes to a stop,
// before us or in a wall.
export function manto(t,ora,fall){
  let m=manti.get(t);if(!m)manti.set(t,m={su:0,ora})
  m.su=t.parked?1:nevica(m.su,Math.min(1,Math.max(0,ora-m.ora)),t.speed??0,fall);m.ora=ora
  return coltre(m.su)
}
export const coperta=t=>t.parked?1:coltre(manti.get(t)?.su??0)

export function climate(out,mode,d){
  let rain=0,cover=0,damp=1,snow=0,fall=0,gap=0
  if(mode===0){
    // Cool air gathers beneath the canopy and again on the upper climb.
    // Mist arrives before the first drops. Pavement takes longer to dry.
    rain=.867*front(d,4440,4690,4970,5310)
       +.56*front(d,5760,6010,6510,6900)
       +front(d,12370,12910,13725,14310)
       +.39*front(d,18510,18780,19150,19660)
    cover=.912*front(d,4110,4700,5150,5790)
         +.665*front(d,5530,5950,6570,7380)
         +.966*front(d,11580,12870,13750,14920)
         +.475*front(d,18020,18610,19130,19890)
    damp=1-.725*front(d,7800,9250,11450,12520)-.822*front(d,14370,16600,17900,18670)
  }else if(mode===2){
    rain=1
    cover=.974
  }else if(mode===STORM){
    rain=1
    cover=.974
    if(real){gap=sunBreak(d);rain-=.38*gap;cover-=.52*gap}
  }else if(mode===3){
    damp=0
  }else if(mode===SNOW){
    // Early winter after a fresh fall: 10-25 cm on the ground, a bright
    // overcast, ploughed and salted pavement. Flurries come in bands and
    // thicken on the upper climb; the coast is calmer.
    snow=1
    fall=.34+.4*front(d,3900,4500,5600,6400)+.5*front(d,11800,12600,14400,15200)
      +.62*front(d,15900,16500,18700,19400)+.25*front(d,21000,21600,22600,23300)
    fall=Math.min(1,fall)
    cover=.72+.2*fall
    damp=.42
    if(snowClear){fall=.05+.06*fall;cover=.16+.25*fall;damp=.3}
  }
  out.wetness=damp
  // Standing water in the low spots: full in rain, most of it still there
  // after rain, none on dry or ploughed winter roads. Pioggia shares it.
  out.puddle=snow?0:Math.min(1,.72*damp+.45*rain)
  out.rain=rain*(1-tunnelShade(d))
  out.cover=cover
  // Storm: how far the sun has broken in under the deck, and how much of the sky the
  // deck closes. In every other weather the deck and the cover are one.
  out.storm=mode===STORM?1:0
  out.gap=gap
  out.deck=mode===STORM?.974:cover
  // Ground cover and falling-snow rate. Unknown (remote) modes read as dry.
  out.snow=snow
  out.snowfall=fall*(1-tunnelShade(d))
  return out
}
