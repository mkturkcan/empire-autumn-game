// The shots of the opening film and the plan of its cuts (tools/intro.mjs, tools/intro-stage.js, tools/intro-sound.mjs, letters in tools/intro-type.js).
// A shot: clip: the scene (tools/film-stage.mjs prepare); cam(t,f): the camera at t seconds, f the stage with its points: f.P(metre of the road, metres to
// the right, up), f.C(right, up, ahead) on the car, f.K in the cabin. iris: half the opening of the lens in metres, focus: metres or a point. act(f,t): what
// happens before each picture; pose(f,t): what is set for every sample. rate: how fast the drive runs against the film. much: samples against the usual number
// (wheels and number plates near the lens stand there as separate copies otherwise). fin: the finishing (tools/intro-finish.js, plain). over / behind(x,t,W,H,f): letters.
const {place,names,numeral,name,titolo,gold,white}=await import('./intro-type.js'+(import.meta.url.match(/\?.*$/)?.[0]??''))
const {sin,cos,PI,min,max,exp,abs,tan,floor}=Math
const ease=(a,b,t)=>{const x=min(1,max(0,(t-a)/(b-a)));return x*x*(3-2*x)},mix=(a,b,k)=>a+(b-a)*k
// hold: how many pictures the first one of a shot stands, before the movement breaks loose.
// ---- The plan, in pictures of 24 a second. 20 pictures are one beat (72 a minute: one turn of the wiper); every cut lies on a beat, only the crash comes half a beat early. ----
export const FPS=24,BEAT=20
let at=0
export const cuts=[
  // silence, wind, one engine; one picture that is allowed to breathe
  ['fanale',100],['erba',80],['castello',100],
  // rain: the wiper is the clock. The world on its head is the hinge of the film.
  ['vetro',80],['pozza',80],['gomma',20],['scia',50],
  // the race
  ['griglia',60],['ruota',20],['posto',20],['specchio',40],['tacho',20],['duello',30],
  // nothing, and snow
  ['schianto',70],['coda',100],['lama',60],['neve',130]
].map(([name,n])=>{const c={name,n,from:at,hold:/^(gomma|ruota|posto|specchio|tacho|duello|lama)$/.test(name)?2:0};at+=n;return c})
export const LENGTH=at,cutAt=Object.fromEntries(cuts.map(c=>[c.name,c.from]))
// What the sound has to meet, as pictures of the whole film.
export const events={lamp:cutAt.fanale+34,crank:cutAt.fanale+54,fire:cutAt.fanale+68,truck:cutAt.erba+62,wiper:[20,60].map(x=>cutAt.vetro+x),rest:cutAt.vetro+40,leaf:cutAt.pozza+34,tire:cutAt.pozza+58,pass:cutAt.scia+8,lights:[20,40].map(x=>cutAt.griglia+x),relay:cutAt.ruota,hit:cutAt.schianto,plow:cutAt.lama+50,still:cutAt.neve+66,title:cutAt.neve+70}
const S=1/FPS

// ---- Looks. Warm light against cold shade; the shade closes to a few large shapes, no black without colour, a sky that keeps its drawing ----
const sun={paint:5,shade:.9,close:.45,deep:.088,heaven:.62,contrast:1.2,pivot:.4,tone:.42,shadow:[.74,.94,1.22],light:[1.08,1,.86],sat:1.05,lift:[.008,.012,.024]}
const snow={...sun,heaven:.8,deep:.115,close:.5,contrast:1.22,pivot:.38,tone:.58,shadow:[.66,.92,1.3],lift:[.010,.018,.036]}
const wet={...sun,heaven:.8,tone:.5,shadow:[.70,.96,1.2],light:[1.05,1,.9],sat:1}
// Snow on the lens: soft clouds that burst outward from where the sheet comes from, warm where the sun is behind them, until nothing else is left.
const bianco=(x,t,W,H)=>{
  if(t<0)return false
  const r=i=>{const v=sin(i*127.1+11.7)*43758.5453;return v-floor(v)},all=ease(0,6*S,t)
  for(let i=0;i<64;i++){
    const born=r(i)*5*S,u=t-born;if(u<0)continue;const a=r(i+100)*2*PI,k=1-exp(-u*(5+7*r(i+200))),X=W*(.36+.62*cos(a)*k*(.35+r(i+300))),Y=H*(.62+.8*sin(a)*k*(.35+r(i+400))),R=H*(.10+.42*k)*(.6+.8*r(i+500)),w=r(i+600)
    const g=x.createRadialGradient(X,Y,0,X,Y,R),c=mix(206,255,w)|0,d=mix(212,232,w)|0,b=mix(226,206,w)|0,o=.62*ease(0,2*S,u);g.addColorStop(0,'rgba('+c+','+d+','+b+','+o+')');g.addColorStop(.55,'rgba('+c+','+d+','+b+','+o*.45+')');g.addColorStop(1,'rgba('+c+','+d+','+b+',0)')
    x.fillStyle=g;x.fillRect(X-R,Y-R,2*R,2*R)
  }
  const g=x.createLinearGradient(0,0,W*.6,H);g.addColorStop(0,'rgba(247,232,212,'+.86*all+')');g.addColorStop(1,'rgba(214,220,232,'+.86*all+')');x.fillStyle=g;x.fillRect(0,0,W,H)
}
// ---- The shots ----
const dress=(name,more)=>"await (await import('/tools/intro-stage.js')).dress(app,"+JSON.stringify(name)+(more?','+JSON.stringify(more):'')+")"
const lane=l=>"s.l="+l+";s.cruiseLane="+l,crash=lead=>"return import('/tools/crash-scene.js').then(m=>m.crash(app,{...m.scenes.head,slow:1,cam:'chase',lead:"+lead+"})).then(()=>{delete app.game.positionCamera})" // (lead: seconds until the cars touch)
// Light on the flank and on the face of the car, so that its green is seen: a gap in the clouds behind the camera.
const green=(f,k=1)=>{const a=f.C(-.95,1.12,-.5),b=f.C(-.1,.98,2.2),m=f.span(a),n=f.span(b),g=(r,s,t)=>[1+r*k,1+s*k,1+t*k];return [{at:a,r:[1.25*m,.62*m],gain:g(.55,.72,.5),hard:1.2},{at:b,r:[1.05*n,.42*n],gain:g(.4,.5,.38),hard:1.2}]}
const card={azimuth:2.5,pitch:.06,radius:7.05,height:1,fov:44},push=[.045,-.07] // the picture of the first card (trial11.json (a trial script, not in this repository), neve G) and the shift of its lens: to the left and down
// The last drive: it runs, slows down between these seconds of the film, and stands at the metre of the card.
const halt={from:1.35,to:66*S,v:18,d:7085,l:1.38},gone=t=>{const a=halt.from,b=halt.to;if(t<=a)return t;if(t>=b)return a+(b-a)/2;const x=(t-a)/(b-a);return a+(b-a)*(x-x**3+x**4/2)} // (the integral of 1 - smoothstep)
// How far the electric car has got away from the camera t seconds into its shot: nothing for a moment, then up to 9 m/s.
const away=t=>{const b=1.7,x=max(0,t-.3)/b;return 9*b*(x<1?x**3-x**4/2:x-.5)}
export const shots={
  // First light above the Hudson. A lamp opens its eye.
  fanale:{road:'ny218',len:4.2,at:2.4,clip:{sky:2,weather:3,car:9,from:4520,v:0,run:dress('Drive-In')},ready:f=>f.filament(),
    act:(f,t)=>{f.lamps=.02+(f.shot.top??1.8)*ease(34*S,42*S,t)*(1-.35*ease(54*S,57*S,t)*(1-ease(66*S,70*S,t)))}, // (the starter takes its share of the current)
    cam:(t,f)=>({eye:f.C(-1.335+.04*t,.676,3.46-.05*t),to:f.C(-.635,.596,2.16),fov:22,focus:f.C(-.655,.6,2.31),iris:.014,hand:.35}),
    over:(x,t,W,H)=>place(x,t,W,H,'NY 218','Storm King Highway',{at:.42}),fin:t=>({...sun,fade:ease(.05,1.2,t)})},
  // The truck of an orchard against the sun, seen out of the grass. The camera turns with it: the grille, beside the lens the door, then the tailgate. (Aimed at a point
  // ahead of the truck it ran through that point and showed nothing but sky for a quarter of a second.)
  erba:{road:'whiteface',len:3.4,at:2,clip:{sky:2,weather:3,car:13,from:6690,v:15},
    cam:(t,f)=>{const k=ease(2.05,3,t),near=ease(1.8,2.45,t)-ease(2.65,3.3,t),to=f.C(mix(.7,.2,k),mix(1.1,1.2,k),mix(2.6,-2.3,k));return {eye:f.P(6728,4.3,.55),to,fov:34+13*near,focus:f.C(mix(.4,.9,near),.95,mix(2.3,-2.4,k)),iris:mix(.02,.008,near)}},fin:{...sun}},
  // The house on the summit, the road a thin line, the valley.
  castello:{road:'whiteface',len:4.2,at:3.6,clip:{sky:2,weather:3,car:12,from:7640,v:9},
    cam:(t,f)=>({eye:f.P(7700,40-1.2*t,30+.5*t),to:f.P(7920,82,8),fov:40,focus:300,iris:.004,hand:.5}),
    over:(x,t,W,H)=>names(x,t,W,H,{left:.485,Y:.785,size:.062}),fin:{...sun,lit:.25,win:[{at:[.72,.17],r:[1,.32],gain:[.5,.56,.7],hard:1.1}]}},
  // Rain on the glass. The blade writes the name of the road, rests for a beat, and takes it away again.
  vetro:{road:'ny73',len:3.4,at:1.2,much:2,clip:{sky:2,weather:5,car:6,from:2510,v:17},seat:1,
    ready:async f=>{f.rival=await f.guest({variant:3})},act:(f,t)=>{const s=f.app.state,g=f.rival;g.active=true;g.l=s.l+.1;g.d=s.d+15+1.6*t;g.speed=s.vel+1.6;g.brake=1},
    pose:(f,t)=>f.wiper(t,[20*S,60*S],20*S),
    cam:(t,f)=>({eye:f.K(-.36,1.14,-.05),to:f.K(-.2,1.12,1),fov:46,focus:f.K(-.3,1.12,.52),iris:.011,near:.04,hand:.5}),
    over:(x,t,W,H,f)=>{
      const a=20*S,b=60*S,T=20*S,u=t+S/4,writes=u<a+T/2,takes=u>=b
      if(u<a||u>=b+T/2)return
      if((writes||takes)&&f.blade){
        // Only what lies behind the blade (first stroke), only what lies before it (second).
        const [p,q]=f.blade((1-cos((u-(writes?a:b))/T*2*PI))/2,W,H),l=Math.hypot(q.x-p.x,q.y-p.y),X=(q.x-p.x)/l*4*W,Y=(q.y-p.y)/l*4*W,k=writes?-1:1
        x.beginPath();x.moveTo(p.x-X,p.y-Y);x.lineTo(p.x+X,p.y+Y);x.lineTo(p.x+X+Y*k,p.y+Y-X*k);x.lineTo(p.x-X+Y*k,p.y-Y-X*k);x.closePath();x.clip()
      }
      place(x,9,W,H,'NY 73','Cascade Lakes',{at:0,Y:.6,size:.05})
    },fin:{...wet}},
  // The world stands upright, but it is the water: the camera hangs head down. A leaf falls and meets its double; rings; silence. Then a wheel breaks the sky.
  pozza:{road:'ny23a',len:3.4,at:1.7,much:2,water:2292,mirror:1,flood:7,depth:1,clip:{sky:1,weather:1,car:14,from:2251,v:16,ready:lane(.8)},ready:f=>f.meet(2291.9,-.2,58*S),
    act:f=>{f.puddle()},pose:(f,t)=>{const at=[2292.3,-.42],land=34*S,hit=58*S;f.leaf(t,{d:at[0],l:at[1],land,away:hit+.03});f.rings([[...at,t-land,.11,.05],[2291.9,-.2,t-hit,.13,.11],[2293.3,-.24,t-hit-.09,.12,.16]])},
    cam:(t,f)=>({eye:f.P(2291,-.6,.16),to:f.P(2300,.35,-.62),fov:40,roll:PI,focus:4,iris:.004,hand:.5}),fin:{...wet}},
  gomma:{road:'ny23a',len:1,at:.5,much:6,clip:{sky:1,weather:1,car:0,from:5975,v:7},
    cam:(t,f)=>({eye:f.C(1.75,.16,.35),to:f.C(.95,.24,1.35),fov:32,focus:f.C(.9,.25,1.2),iris:.012,hand:.6}),fin:(t,f)=>({...wet,win:[{at:f.C(.95,.33,1.35),r:[.42,.42],gain:[1.7,1.75,1.85],hard:1.6}]})},
  // The car has gone, the leaves come after it.
  scia:{road:'ny73',len:2.5,at:1,much:1.5,clip:{sky:1,weather:3,car:7,from:392,v:36},ready:f=>f.swarm(3000,398,458,{size:[.08,.145]}),
    cam:(t,f)=>({eye:f.P(405,2.9,.32),to:f.P(440,.2,1.2),fov:34,focus:9,iris:.01}),fin:{...sun}},
  // 3, 2, 1 stand on the road behind the first row.
  griglia:{road:'ny23a',len:2.5,at:.6,dim:.62,clip:{sky:1,weather:3,car:15,race:{course:1}},
    cam:(t,f)=>({eye:f.P(2649,-.2,.42),to:f.P(2612,.3,.85),fov:24,focus:f.P(2637.4,0,.6),iris:.02,plane:19,hand:.5}),
    behind:(x,t,W,H,f)=>{
      const i=min(2,floor(t/(20*S)+1e-6)),u=t-i*20*S,b=f.board?{x:f.px.numeral[0]*W,y:f.px.numeral[1]*H,h:f.px.numeral[2]*H,tilt:0}:f.stand(f.P(2630,.15,0),2.55,W,H)
      numeral(x,u,'321'[i],{X:b.x,Y:b.y,h:b.h,tilt:b.tilt,color:i<2?white:gold,from:i%2?-1:1,travel:5*S})
    },over:(x,t,W,H)=>place(x,t,W,H,'NY 23A','Kaaterskill Clove',{at:.17}),fin:{...sun,lit:.2,cap:8,halation:.35}},
  ruota:{road:'ny23a',len:1,at:.4,much:4,clip:{sky:1,weather:3,car:1,from:3300,v:12},
    cam:(t,f)=>({eye:f.C(1.62,.2,-2.75),to:f.C(.9,.36,-1.2),fov:34,focus:f.C(.95,.3,-1.45),iris:.012,hand:.6}),fin:{...sun,ev:-.7}},
  posto:{road:'ny23a',len:1.2,at:.5,clip:{sky:1,weather:3,car:2,from:2470,v:30},seat:1,ready:f=>f.push(),
    cam:(t,f)=>({eye:f.K(-.36,1.05,-.15),to:f.K(-.6,.92,.8),fov:58,focus:.9,iris:.004,near:.04,hand:.6}),fin:{...sun}},
  // Somebody grows in the mirror.
  specchio:{road:'ny23a',len:1.8,at:1.2,much:1.5,rear:1,hands:false,clip:{sky:1,weather:3,car:2,from:3300,v:30},seat:1,
    ready:async f=>{f.rival=await f.guest({variant:15})},
    act:(f,t)=>{const s=f.app.state,g=f.rival,k=t/1.667;g.active=true;g.l=s.l-.5*(1-k)-.12;g.d=s.d-mix(36,7.4,1-(1-k)**1.35);g.speed=s.vel+9;g.flash=1},
    cam:(t,f)=>({eye:f.K(-.3,1.15,-.14),to:f.K(-.005,1.222,.24),fov:24-1.2*t,focus:f.K(-.047,1.253,.22),iris:.006,near:.04,hand:.4}),fin:{...sun}},
  tacho:{road:'ny23a',len:1,at:.5,clip:{sky:1,weather:3,car:2,from:2495,v:31},seat:1,ready:f=>f.push(),
    act:(f,t)=>{f.rpm=mix(3250,7350,min(1,t/(20*S))**.88)},
    cam:(t,f)=>({eye:f.K(-.36,1.0,.12),to:f.K(-.36,.838,.62),fov:24,focus:.5,iris:.006,near:.04,hand:.4}),fin:{...sun}},
  duello:{road:'ny23a',len:1.3,at:1.05,much:3,clip:{sky:1,weather:3,car:2,from:2940,ready:crash(1.29)},
    cam:(t,f)=>({eye:f.C(-2.6,.62,3.4),to:f.C(-.5,.6,2),fov:36,focus:f.C(-.6,.7,2.2),iris:.012,hand:.3}),fin:{...sun}},
  // The time stands. Glass in the light.
  schianto:{road:'ny23a',len:3,at:.8,clip:{sky:1,weather:3,car:2,from:2970,ready:crash(.55)},lead:.66,rate:.012,
    ready:f=>f.dryCrash(),act:(f,t)=>{f.glass(t)},
    cam:(t,f)=>({eye:f.P(3003.5-.1*t,-4.6+.16*t,.85+.02*t),to:f.P(2999.5,-1.5,.75),fov:38-.6*t,focus:f.P(2999.8,-1.6,.8),iris:.012,hand:.25}),fin:{...sun,close:.35}},
  // Snow. An electric car leaves without a sound, its light in the snow it throws up. The camera rides close behind the red bar, then lets it go.
  coda:{road:'whiteface',len:4.2,at:1.6,clip:{sky:0,weather:4,car:8,from:4300,v:15},
    act:(f,t)=>{f.wake(t)},
    cam:(t,f)=>({eye:f.C(.2*(1-ease(.3,2,t)),.74,-4.4-away(t)),to:f.C(.05,.82,-1),fov:mix(33,25,ease(.2,2.4,t)),focus:f.C(0,.8,-2.4),iris:.014,air:[14,95],hand:.6}),
    over:(x,t,W,H)=>place(x,t,W,H,'NY 431','Whiteface Memorial Highway',{at:.42}),fin:{...snow,ev:-.5,air:[.36,.44,.56]}},
  // The plow comes out of the sun and throws its snow over the lens.
  lama:{road:'whiteface',len:2.5,at:1.4,much:1.25,clip:{sky:2,weather:4,car:11,from:6688.4,v:15},
    act:(f,t)=>{f.plow(t);if(t>=48*S)f.whiteout(120)},
    cam:(t,f)=>({eye:f.P(6724,3.3,.5),to:f.C(1.2,1.1,3.5),fov:34,focus:f.C(.9,.7,4),iris:.02}),
    over:(x,t,W,H)=>bianco(x,t-49*S,W,H),fin:t=>({...snow,heaven:mix(snow.heaven,1,ease(46*S,50*S,t))})},
  // The world slows down round the car, stands, and becomes the first card of the front page. With the name the light goes down: blue snow, two lamps, white and gold.
  neve:{road:'whiteface',len:5.4,at:4.4,clip:{sky:1,weather:4,car:10,from:halt.d-halt.v*gone(9),v:halt.v,run:dress('Fire Tower')},
    rate:t=>1-ease(halt.from,halt.to,t),few:t=>t>=95*S?0:t>=halt.to?.7:1,
    act:(f,t)=>{const s=f.app.state;s.d=halt.d-halt.v*(gone(9)-gone(t));s.l=s.cruiseLane=halt.l;s.yaw=0;f.lamps=1},
    cam:(t,f)=>{const k=1-ease(0,halt.to,t);return {...f.orbit({...card,azimuth:card.azimuth+.34*k,radius:card.radius+5.5*k,pitch:card.pitch-.045*k,height:card.height-.25*k,fov:card.fov-12*k}),shift:push.map(x=>x*(1-k)),focus:f.C(0,.9,2),iris:.004*k+.0008,hand:k}},
    plate:{src:'/invito/neve-w.webp',mix:t=>ease(80*S,94*S,t)},
    over:(x,t,W,H)=>name(x,t-70*S,W,H,titolo),
    fin:(t,f)=>{const k=1-ease(1.2,80*S,t),d=ease(69*S,78*S,t);return {...snow,paint:4*k,shade:.9*k,close:.5*k,heaven:mix(1,.8,k),tone:.58*k,sat:1+.05*k,lift:snow.lift.map(x=>x*k),weave:k,vignette:.25*k+.2*d,halation:.5*k+.12*d,bloom:.35*k,contrast:1+.22*k,crisp:.25*k,grain:.02+.025*k,win:[...evening(d),...green(f)]}}}
}
for(const [k,top] of [['A',.6],['B',1],['C',1.7]])shots['fanale'+k]={...shots.fanale,top}
// (to compare: the same drive at the last light; the mirror broken by a small car)
shots.pozzaB={...shots.pozza,clip:{...shots.pozza.clip,car:16}}
shots.codaB={...shots.coda,clip:{...shots.coda.clip,sky:2}}
// The picture of the first card itself: the last moment of the last shot without letters and evening (neve.png (a trial script, not in this repository), MENU cuts the files of the page from it).
shots.card={...shots.neve,at:5,plate:null,over:null,few:null,fin:(t,f)=>({paint:0,weave:0,vignette:0,halation:0,bloom:0,contrast:1,crisp:0,grain:0,win:green(f)})}
for(const [k,gap] of [['A',0],['B',.5],['C',.9]])shots['card'+k]={...shots.card,gap}
// The light goes down: the sky most, the ground less, the lamps stay.
export const evening=d=>d>0?[{at:[.5,.86],r:[2.2,.5],gain:[mix(1,.3,d),mix(1,.34,d),mix(1,.43,d)],hard:1},{at:[.5,.12],r:[2.2,.52],gain:[mix(1,.36,d),mix(1,.43,d),mix(1,.58,d)],hard:1}]:[]
