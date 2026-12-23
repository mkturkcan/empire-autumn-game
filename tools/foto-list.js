// The photographs of the game (tools/foto.mjs): road, metre, light, weather, car, and one or more cameras for each. Read by Node and by the page, so no imports here.
// d: metre of the road when the shutter opens; v: metres a second; lead: seconds of driving before it (spray, leaves and springs are under way then); shutter: seconds.
// sky 0 morning, 1 afternoon, 2 sunset (on ny218 first light). weather 0 changing, 1 after rain, 2 rain, 3 dry, 4 snow, 5 storm. hand:1 the hand brake is pulled:
// the rear wheels stand and smoke. pose: the car stands, l metres right of the middle of the road, yaw and turned wheels. go: seconds that pass before this picture.
// own:1 the eye of the game's own camera (clip.view), with another lens if mm is given. ui:1 with the game's signs. page: a page of the menu. Cameras: tools/foto-stage.js.
const nose=f=>f.C(.55,.62,2.1)
const silver={paint:'#9ba3a8',fin:1,flake:.6,wheel:3,rim:'#2b2e33',tint:2},titanium={paint:'#626a76',fin:1,flake:.55,wheel:9,rim:'#1a1c20',tint:2}
const darkred={paint:'#6f1223',fin:1,flake:.4,wheel:3,rim:'#1a1c20',tint:2},porcelain={paint:'#d6d3cc',fin:2,flake:.3,wheel:3,rim:'#2b2e33',tint:2}
const graphite={paint:'#363c44',fin:1,flake:.55,tint:2},cherry={paint:'#8e1c12',fin:0},green={paint:'#163d27',fin:1,flake:.35}
// a line of cars through a bend, ours in the middle: metres ahead of us
const line=(...z)=>f=>f.line(z.map((z,i)=>({z,id:[0,3,2,13,10][i%5],tint:[5,2,1,0,3][i%5]})))
// The road ahead and our car on it, seen from behind over the road: one camera for a whole strip of upright pictures. c: from the right shoulder.
const along={
  a:f=>({eye:f.S(-11.5,.2,2.4),to:f.A(14,1.9,1.2),mm:22,f:8,focus:f.C(0,.7,-1.5)}),
  b:f=>({eye:f.S(-9,-.4,1.7),to:f.A(16,3.5,1.5),mm:22,f:8,focus:f.C(0,.7,-1.5)}),
  c:f=>({eye:f.S(-12,4.4,2.2),to:f.A(14,-1.4,1.2),mm:22,f:8,focus:f.C(0,.7,-1.5)})}
// A flash of lightning that stands in the sky while the shutter is open. off: radians from the direction of the road, h: sine of its height, w: strength, far: metres to it, seed: its shape.
const bolt=(off,h,w,far,seed)=>async f=>{
  const storm=f.g.pioggia?.storm;if(!storm)return
  const old=storm.update,{heading}=await import('/src/route.js')
  storm.update=function(s,time,cam,...rest){
    old.call(this,s,time,cam,...rest)
    const way=heading(s.d||0)+off,c=Math.cos(Math.asin(h)),u=this.u,b=u.bounce.value,m=u.mist.value,q=u.airAway?.value,e=cam.matrixWorld.elements
    u.flash.value.set(Math.sin(way)*c,h,-Math.cos(way)*c,w);b.x+=.42*w;b.y+=.5*w;b.z+=.68*w;m.x+=.2*w;m.y+=.25*w;m.z+=.36*w;if(q){q.x+=.2*w;q.y+=.25*w;q.z+=.36*w}
    this.bolt?.build('photograph',seed,{x:e[12],y:e[13],z:e[14]},way,far,h);this.bolt?.show(.1,w)
  }
  f.undo=()=>{storm.update=old}
}
export const shots={
  // The two strips in the text of the page (tools/itch-page.mjs cuts slanted panels out of these upright pictures): six roads with six cars, five weathers at one place.
  via1:{road:'ny23a',d:7200,sky:1,weather:3,car:9,more:{paint:'#23376b',fin:1,flake:.45,design:1,a:'#e9e3d2',wheel:1,rim:'#b9bdc2',plate:'OCT 69'},v:20,shutter:1/125,cams:along},
  via1b:{road:'ny23a',d:6010,sky:1,weather:1,car:9,more:{paint:'#23376b',fin:1,flake:.45,design:1,a:'#e9e3d2',wheel:1,rim:'#b9bdc2',plate:'OCT 69'},v:12,lamps:1,shutter:1/125,cams:along},
  via2:{road:'whiteface',d:7880,sky:0,weather:3,car:1,more:darkred,v:12,shutter:1/125,cams:along},
  via2b:{road:'whiteface',d:7520,sky:2,weather:3,car:1,more:darkred,v:15,shutter:1/125,cams:along},
  via3:{road:'ny86',d:9400,sky:1,weather:3,car:4,more:{paint:'#ded6c0',fin:0},v:20,shutter:1/125,cams:along},
  via4:{road:'ny9n',d:4700,sky:1,weather:1,car:16,more:{paint:'#6f9ab4',fin:0},v:12,shutter:1/125,cams:along},
  via5:{road:'ny73',d:4500,sky:0,weather:3,car:18,v:20,lamps:1,shutter:1/125,cams:along},
  via6:{road:'ny218',d:4520,sky:0,weather:3,car:2,more:{paint:'#a5131c',fin:0},v:18,shutter:1/125,cams:along},
  tempo3:{road:'ny73',d:5100,sky:1,weather:3,car:0,more:{paint:'#eda918',fin:0},v:20,shutter:1/125,cams:along},
  tempo1:{road:'ny73',d:5100,sky:1,weather:1,car:3,more:{paint:'#16356b',fin:1,flake:.5},v:20,lamps:1,shutter:1/125,cams:along},
  tempo2:{road:'ny73',d:5100,sky:1,weather:2,car:7,build:'Mud Season',v:20,lamps:1,shutter:1/125,cams:along},
  tempo5:{road:'ny73',d:5100,sky:2,weather:5,car:21,more:{paint:'#8a1512',fin:1,flake:.3},v:18,lamps:1,ev:-.7,shutter:1/125,ready:bolt(-.1,.3,.5,3200,4),cams:along},
  tempo5b:{road:'ny73',d:5100,sky:2,weather:5,car:21,more:{paint:'#8a1512',fin:1,flake:.3},v:18,lamps:1,ev:-.5,shutter:1/125,ready:bolt(-.16,.34,.3,2600,7),cams:along},
  tempo5c:{road:'ny73',d:5100,sky:2,weather:5,car:21,more:{paint:'#8a1512',fin:1,flake:.3},v:18,lamps:1,shutter:1/125,cams:along},
  tempo4:{road:'ny73',d:5100,sky:1,weather:4,car:10,build:'Fire Tower',v:16,lamps:1,shutter:1/125,cams:along},
  // ---- NY 86, Wilmington and the Notch ----
  sera:{road:'ny86',d:7700,sky:2,weather:3,car:20,v:20,hand:1,shutter:1/125,cams:{
    a:f=>({eye:f.S(-9.5,-2.7,.55),to:f.C(.3,.95,1),mm:35,f:5.6,focus:f.C(-.8,.8,-2)}),
    c:f=>({go:.4,eye:f.S(-9.5,-2.7,.55),to:f.C(.3,.95,1),mm:35,f:5.6,focus:f.C(-.8,.8,-2)})}},
  sera2:{road:'ny86',d:7700,sky:2,weather:3,car:13,v:15,hand:1,shutter:1/125,cams:{
    a:f=>({eye:f.S(-10.5,-2.7,.55),to:f.C(.3,1.1,1),mm:35,f:5.6,focus:f.C(-.8,.8,-2)}),
    c:f=>({go:.55,eye:f.S(-10.5,-2.7,.55),to:f.C(.3,1.1,1),mm:35,f:5.6,focus:f.C(-.8,.8,-2)})}},
  // three cars across the whole road, seen from the front with the sun behind the lens
  tre:{road:'ny86',d:5409,sky:1,weather:3,car:2,more:{paint:'#d9d7cf',fin:1,flake:.35},v:26,lead:1,lane:1.62,shutter:1/160,ready:f=>f.line([{z:1.9,id:3,tint:'#16356b',l:-.82},{z:-1.4,id:0,tint:'#a5131c',l:-3.25}]),cams:{
    a:f=>({eye:f.S(34,-.6,.55),to:f.C(-1.95,1.2,0),mm:140,f:5.6,focus:nose(f)}),
    b:f=>({eye:f.S(24,2.6,.5),to:f.C(-1.9,.85,-1),mm:85,f:5.6,focus:nose(f)}),
    c:f=>({eye:f.S(15,-5.4,.55),to:f.C(-1.6,.8,0),mm:50,f:5.6,focus:f.C(-2.4,.7,2)}),
    d:f=>({eye:f.S(30,3.4,1.5),to:f.C(-1.9,.9,-2),mm:100,f:5.6,focus:nose(f)}),
    e:f=>({eye:f.S(-10.2,-1.05,1),to:f.C(-1.95,.95,4),mm:32,f:5.6,focus:f.C(-1.7,.8,0)})}},
  tre2:{road:'ny86',d:5200,sky:1,weather:3,car:2,more:{paint:'#d9d7cf',fin:1,flake:.35},v:26,lead:1,lane:1.62,shutter:1/160,ready:f=>f.line([{z:1.9,id:3,tint:'#16356b',l:-.82},{z:-1.4,id:0,tint:'#a5131c',l:-3.25}]),cams:{
    a:f=>({eye:f.S(34,-.6,.55),to:f.C(-1.95,1.2,0),mm:140,f:5.6,focus:nose(f)}),
    b:f=>({eye:f.S(24,2.6,.5),to:f.C(-1.9,.85,-1),mm:85,f:5.6,focus:nose(f)}),
    c:f=>({eye:f.S(15,-5.4,.55),to:f.C(-1.6,.8,0),mm:50,f:5.6,focus:f.C(-2.4,.7,2)}),
    d:f=>({eye:f.S(30,3.4,1.5),to:f.C(-1.9,.9,-2),mm:100,f:5.6,focus:nose(f)}),
    e:f=>({eye:f.S(-10.2,-1.05,1),to:f.C(-1.95,.95,4),mm:32,f:5.6,focus:f.C(-1.7,.8,0)})}},
  duello:{road:'ny86',d:null,sky:1,weather:3,car:17,more:graphite,race:{course:1,to:380,warp:2},clip:{level:2},lead:.3,shutter:1/125,cams:{
    b:f=>({eye:f.A(-7.5,-2.6,.5),to:f.C(-.6,.8,4),mm:30,f:4,focus:f.C(-.6,.6,-2)}),
    d:f=>({go:.7,eye:f.A(-7.5,-2.6,.5),to:f.C(-.6,.8,4),mm:30,f:4,focus:f.C(-.6,.6,-2)}),
    e:f=>({go:.7,eye:f.A(-7.5,-2.6,.5),to:f.C(-.6,.8,4),mm:30,f:4,focus:f.C(-.6,.6,-2)}),
    g:f=>({go:.7,eye:f.A(-8.5,2.8,.5),to:f.C(.5,.8,4),mm:32,f:4,focus:f.C(.6,.6,-2)}),
    h:f=>({go:.7,eye:f.A(9,-2.6,.5),to:f.C(-.8,.75,-2),mm:35,f:4,focus:nose(f)})}},
  scuola3:{road:'ny86',d:3172,sky:0,weather:3,car:12,horn:1,lamps:1,pose:{d:3172,l:1.7,wait:2.4},shutter:1/125,cams:{
    a:f=>({eye:f.C(-4.4,1,-11.5),to:f.C(-.6,1.75,0),mm:35,f:5.6,focus:f.C(-1.2,1.4,-3)}),
    b:f=>({eye:f.C(-5,1.3,-7),to:f.C(-1.1,1.65,1.5),mm:28,f:5.6,focus:f.C(-1.4,1.5,1)}),
    c:f=>({eye:f.C(-5.2,1.2,-21),to:f.C(-.7,1.8,0),mm:80,f:4,focus:f.C(-1.2,1.4,-4)})}},
  // out of the mist of the notch (the Granite, car 4, when its new body is in: 9.1)
  nebbia:{road:'ny86',d:8760,sky:0,weather:1,car:21,more:{paint:'#15171b',fin:1,flake:.4,tint:3},v:19,lead:2,lamps:1,shutter:1/160,cams:{
    a:f=>({eye:f.S(40,-3,.5),to:f.C(-.2,1.05,0),mm:110,f:2.8,focus:f.C(.6,.9,2.6)}),
    b:f=>({eye:f.S(13.5,-3.1,.4),to:f.C(-.4,1.25,0),mm:38,f:4,focus:f.C(-.6,.9,2.6)}),
    c:f=>({eye:f.S(62,.8,.6),to:f.C(0,1.15,0),mm:170,f:4,focus:f.C(.6,.9,2.6)})}},
  scuola4:{road:'ny86',d:8750,sky:0,weather:3,car:12,horn:1,lamps:1,pose:{d:8750,l:1.7,wait:2.4},shutter:1/125,cams:{
    a:f=>({eye:f.C(-4.4,1,-11.5),to:f.C(-.6,1.75,0),mm:35,f:5.6,focus:f.C(-1.2,1.4,-3)}),
    c:f=>({eye:f.C(-5.2,1.2,-21),to:f.C(-.7,1.8,0),mm:80,f:4,focus:f.C(-1.2,1.4,-4)})}},
  mattino:{road:'ny86',d:487,sky:2,weather:1,car:0,more:silver,v:11,shutter:1/250,cams:{
    b:f=>({eye:f.P(464,-2.2,.4),to:f.C(.8,2.1,0),mm:60,f:2.8,focus:f.C(0,.8,-2)}),
    c:f=>({eye:f.P(476,-3.2,.42),to:f.C(.4,1.5,1),mm:32,f:4,focus:f.C(-.6,.8,-2)})}},
  segnale:{road:'ny86',d:9375,sky:1,weather:3,car:1,more:darkred,v:24,shutter:1/250,cams:{
    b:f=>({eye:f.P(9422,-3.5,.5),to:f.C(-.9,1.35,1.5),mm:75,f:2.8,focus:nose(f)}),
    d:f=>({eye:f.P(9418,-3.5,.5),to:f.C(-.9,1.3,1.5),mm:75,f:4,focus:nose(f)})}},
  fianco:{road:'ny86',d:4300,sky:0,weather:3,car:15,more:{paint:'#6f1223',fin:1,flake:.45,wheel:3,rim:'#1a1c20',tint:2},v:33,shutter:1/50,cams:{
    a:f=>({eye:f.A(.4,-4.7,.72),to:f.C(0,.6,0),mm:35,f:8,focus:f.C(-.9,.6,0)}),
    d:f=>({eye:f.A(1.4,-5.0,.6),to:f.C(.05,.62,.1),mm:35,f:8,focus:f.C(-.9,.6,0)})}},
  // the light bar of the Trillium at dusk: in the mist of the notch, by the lake in the rain
  barra:{road:'ny86',d:8760,sky:2,weather:1,car:17,more:{paint:'#8a1420',fin:1,flake:.4},v:19,lead:2,lamps:1,shutter:1/160,look:{veil:.6},cams:{
    a:f=>({eye:f.S(15,-3.1,.42),to:f.C(-.4,.95,0),mm:45,f:4,focus:nose(f)}),
    b:f=>({eye:f.S(-9.5,-2.8,.42),to:f.C(.3,.95,1),mm:42,f:4,focus:f.C(-.5,.8,-2.2)}),
    c:f=>({eye:f.S(34,-2.4,.5),to:f.C(-.1,.95,0),mm:100,f:3.5,focus:nose(f)})}},
  // ---- NY 9N, Bolton Landing and Lake George ----
  crepuscolo:{road:'ny9n',d:4736,sky:2,weather:2,car:13,v:9,shutter:1/125,cams:{
    d:f=>({eye:f.P(4724,3.4,.4),to:f.C(-1,1.4,0),mm:45,f:2,focus:f.C(0,.8,-2)}),
    e:f=>({eye:f.P(4724,4.2,.42),to:f.C(-1,1.4,0),mm:45,f:2.4,focus:f.C(0,.8,-2)}),
    h:f=>({eye:f.P(4724,4.2,.42),to:f.C(-1,1.62,0),mm:42,f:2.8,focus:f.C(0,.8,-2)}),
    g:f=>({eye:f.P(4723,3.9,.36),to:f.C(-1.1,1.5,0),mm:42,f:2.4,focus:f.C(0,.8,-2)})}},
  crepuscolo2:{road:'ny9n',d:4700,sky:2,weather:2,car:13,v:9,shutter:1/125,cams:{
    c:f=>({eye:f.P(4688,3.2,.4),to:f.C(-1.2,1.6,0),mm:40,f:2,focus:f.C(0,.8,-2)}),
    d:f=>({eye:f.P(4687,1.2,.38),to:f.C(1.1,1.5,0),mm:50,f:2,focus:f.C(0,.8,-2)})}},
  lampade:{road:'ny9n',d:8050,sky:2,weather:3,car:9,more:{paint:'#23376b',fin:1,flake:.45,design:1,a:'#e9e3d2',wheel:1,rim:'#b9bdc2',plate:'OCT 69'},v:21,hand:1,shutter:1/500,cams:{
    a:f=>({eye:f.Q(32,5.3,.5),to:f.C(-.25,.72,0),mm:88,f:3.5,focus:nose(f)}),
    e:f=>({eye:f.Q(24,5.0,.45),to:f.C(.4,.85,0),mm:70,f:3.5,focus:nose(f)}),
    g:f=>({eye:f.Q(28,5.1,.46),to:f.C(.2,.95,0),mm:75,f:3.5,focus:nose(f)}),
    f:f=>({eye:f.Q(24,5.0,.45),to:f.C(.25,1.0,0),mm:96,f:3.5,focus:nose(f)}),
    h:f=>({eye:f.Q(20,5.0,.42),to:f.C(.2,1.0,0),mm:92,f:4,focus:nose(f)})}},
  // (the morning sun stands to the right in front of the car here: front and right side lie in it)
  stallone:{road:'ny9n',d:8050,sky:0,weather:3,car:9,more:{paint:'#1c3a2a',fin:1,flake:.3,wheel:1,rim:'#a7abb0',plate:'OCT 69'},v:19,lead:2,shutter:1/160,cams:{
    a:f=>({eye:f.S(10.4,4.7,.5),to:f.C(.3,.85,.1),mm:44,f:4,focus:nose(f)}),
    b:f=>({eye:f.S(15,4.9,.45),to:f.C(.35,.9,0),mm:66,f:2.8,focus:nose(f)}),
    c:f=>({eye:f.S(24,3.9,.45),to:f.C(.5,1.05,0),mm:100,f:2.8,focus:nose(f)}),
    d:f=>({eye:f.C(2.5,.4,5.2),to:f.C(-.1,.78,0),mm:30,f:5.6,focus:f.C(.6,.6,2.2)}),
    e:f=>({eye:f.S(8.6,6.4,.65),to:f.C(.2,.85,0),mm:36,f:4,focus:f.C(.6,.7,2)})}},
  paese:{road:'ny9n',d:3000,sky:1,weather:1,car:14,v:12,horn:1,lamps:1,shutter:1/250,cams:{
    c:f=>({eye:f.Q(27,-3.3,.95),to:f.C(-.5,1.35,0),mm:85,f:4,focus:f.C(.3,.9,3)}),
    e:f=>({eye:f.Q(27,-1.4,.8),to:f.C(-.7,1.4,0),mm:85,f:4,focus:f.C(.3,.9,3)}),
    g:f=>({eye:f.Q(25,-2.2,.6),to:f.C(-.8,1.5,0),mm:78,f:4,focus:f.C(.3,.9,3)})}},
  barra3:{road:'ny9n',d:4912,sky:2,weather:2,car:17,more:{paint:'#8a1420',fin:1,flake:.4},v:11,lead:1.5,lamps:1,shutter:1/250,look:{veil:.6},cams:{
    a:f=>({eye:f.S(12,-3.2,.42),to:f.C(-.5,1.2,0),mm:42,f:2.8,focus:nose(f)}),
    b:f=>({eye:f.S(-10,3.1,.42),to:f.C(-.8,1.15,0),mm:42,f:2.8,focus:f.C(.4,.8,-2.2)}),
    c:f=>({eye:f.S(-10,-3.4,.42),to:f.C(.8,1.15,0),mm:42,f:2.8,focus:f.C(-.4,.8,-2.2)})}},
  // ---- NY 218, Storm King ----
  fila:{road:'ny218',d:null,sky:2,weather:3,car:16,more:cherry,race:{course:0,to:1165,warp:2},shutter:1/250,cams:{
    a:f=>({eye:f.P(2700,-38,34),to:f.P(2820,0,0),mm:32}),
    b:f=>({eye:f.P(2690,-44,46),to:f.P(2790,0,0),mm:40})}},
  fiume3:{road:'ny218',d:2780,sky:2,weather:3,car:16,more:cherry,v:15,shutter:1/250,ready:line(-18,-37,17,38,-58),cams:{
    a:f=>({eye:f.P(2700,-38,34),to:f.P(2830,0,0),mm:29.4}),
    b:f=>({eye:f.P(2694,-42,40),to:f.P(2812,0,2),mm:34})}},
  // from closer, five cars of the same drive
  fila2:{road:'ny218',d:2767,sky:2,weather:3,car:16,more:{paint:'#d6d3cc',fin:1,flake:.3},v:15,shutter:1/250,ready:f=>f.line([{z:-16,id:2,tint:'#8a1512'},{z:-28,id:0,tint:'#f2a218'},{z:17,id:3,tint:'#1f3e73'},{z:36,id:15,tint:'#a2a6ab'}]),cams:{
    b:f=>({eye:f.P(2716,-29,31),to:f.P(2789,0,0),mm:40}),
    c:f=>({eye:f.P(2712,-31,30),to:f.P(2795,0,3),mm:36}),
    d:f=>({eye:f.P(2718,-24,26),to:f.P(2800,-1,4),mm:36}),
    e:f=>({eye:f.P(2690,-44,46),to:f.P(2790,0,0),mm:60,pan:-4.7,tilt:-4.6}),
    f:f=>({eye:f.P(2697,-40,42),to:f.P(2790,0,0),mm:54,pan:-4.2,tilt:-4}),
    g:f=>({eye:f.P(2697,-40,42),to:f.P(2790,0,0),mm:54,pan:-4.4,tilt:-4.85})}},
  griglia:{road:'ny218',d:null,sky:1,weather:5,car:1,more:darkred,lamps:1,race:{course:0,from:1},shutter:1/125,ev:-.25,cams:{
    a:f=>({eye:f.C(3.2,.55,6.5),to:f.C(-1,.6,-4),mm:40,f:2.8,focus:nose(f)}),
    d:f=>({eye:f.C(2.5,.6,7.6),to:f.C(-1.3,.7,-6),mm:50,f:4,focus:nose(f)}),
    e:f=>({eye:f.C(-2.9,.55,7),to:f.C(1.1,.7,-6),mm:45,f:4,focus:f.C(-.55,.62,2.1)})}},
  posto:{road:'ny218',d:3700,sky:2,weather:3,car:16,more:green,v:20,own:1,clip:{view:4},shutter:1/100,cams:{
    a:f=>({own:1,near:.05,f:11,focus:2}),
    b:f=>({own:1,near:.05,mm:21,f:11,focus:1.6}),
    c:f=>({own:1,near:.05,mm:18,f:11,focus:1.6,tilt:-4})}},
  posto2:{road:'ny73',d:5500,sky:2,weather:3,car:2,v:20,own:1,clip:{view:4},shutter:1/100,cams:{
    a:f=>({own:1,near:.05,f:11,focus:2}),
    b:f=>({own:1,near:.05,mm:21,f:11,focus:1.6})}},
  // dusk in the rain, from the seat, through the lamps of the village
  posto3:{road:'ny9n',d:4640,sky:2,weather:2,car:2,v:13,own:1,clip:{view:4},lamps:1,shutter:1/60,cams:{
    a:f=>({own:1,near:.05,f:8,focus:3}),
    b:f=>({own:1,near:.05,mm:21,f:8,focus:3}),
    c:f=>({go:1.2,own:1,near:.05,mm:21,f:8,focus:3}),
    z:f=>({go:1.91,own:1,near:.05,mm:21,f:8,focus:3}), // (the wipers lie low, the flag is free)
    e1:f=>({go:1.66,own:1,near:.05,mm:21,f:8,focus:3}),
    e2:f=>({go:.05,own:1,near:.05,mm:21,f:8,focus:3}),
    e3:f=>({go:.05,own:1,near:.05,mm:21,f:8,focus:3}),
    e4:f=>({go:.05,own:1,near:.05,mm:21,f:8,focus:3}),
    e5:f=>({go:.05,own:1,near:.05,mm:21,f:8,focus:3}),
    e6:f=>({go:.05,own:1,near:.05,mm:21,f:8,focus:3}),
    e7:f=>({go:.05,own:1,near:.05,mm:21,f:8,focus:3})}},
  // the seat once more without the raised lamps of the Strale: along the lake at sunset, along the cliff at first light, up the mountain in snow
  posto4:{road:'ny73',d:5480,sky:2,weather:3,car:15,v:20,lead:1.5,own:1,clip:{view:4},shutter:1/200,cams:{
    a:f=>({own:1,near:.05,f:11,focus:2.5}),
    b:f=>({go:.8,own:1,near:.05,mm:21,f:11,focus:2.5})}},
  posto5:{road:'ny73',d:5480,sky:2,weather:3,car:5,v:20,lead:1.5,own:1,clip:{view:4},shutter:1/200,cams:{
    a:f=>({own:1,near:.05,f:11,focus:2.5}),
    b:f=>({go:.8,own:1,near:.05,mm:21,f:11,focus:2.5})}},
  posto6:{road:'ny218',d:2700,sky:2,weather:3,car:15,v:16,lead:1.5,own:1,clip:{view:4},shutter:1/200,cams:{
    a:f=>({own:1,near:.05,f:11,focus:2.5}),
    b:f=>({go:1.2,own:1,near:.05,f:11,focus:2.5}),
    c:f=>({go:1.2,own:1,near:.05,f:11,focus:2.5})}},
  posto7:{road:'whiteface',d:6720,sky:2,weather:4,car:10,build:'Fire Tower',v:16,lane:2,lead:2,lamps:1,own:1,clip:{view:4},shutter:1/200,cams:{
    a:f=>({own:1,near:.05,f:11,focus:2.5}),
    b:f=>({go:.9,own:1,near:.05,f:11,focus:2.5})}},
  // the Trillium in the sun, by the lake
  trillio:{road:'ny73',d:5470,sky:0,weather:3,car:17,more:{paint:'#e4e2db',fin:1,flake:.25,tint:2},v:19,lead:2,lamps:1,shutter:1/160,cams:{
    a:f=>({eye:f.S(10,-4.2,.5),to:f.C(-.3,.9,.3),mm:50,f:2.8,focus:nose(f)}),
    b:f=>({eye:f.S(16,-3.4,.45),to:f.C(-.3,.95,.2),mm:85,f:2.8,focus:nose(f)}),
    c:f=>({eye:f.S(-8.5,-4.6,.55),to:f.C(.3,.95,-.2),mm:45,f:2.8,focus:f.C(-.5,.8,-2.2)}),
    d:f=>({eye:f.S(9.5,4.4,1),to:f.C(-.2,.8,0),mm:50,f:2.8,focus:nose(f)})}},
  trillio3:{road:'ny73',d:5425,sky:0,weather:3,car:17,more:{paint:'#e4e2db',fin:1,flake:.25,tint:2},v:19,lead:2,lamps:1,shutter:1/200,cams:{
    b:f=>({eye:f.S(11,-4.4,.5),to:f.C(.34,1.0,.78),mm:60,f:2.8,focus:nose(f)}),
    e:f=>({eye:f.S(11.4,-3.6,.5),to:f.C(.34,1.0,.78),mm:60,f:2.8,focus:nose(f)}),
    g:f=>({eye:f.S(10.5,-5.2,.55),to:f.C(.34,1.0,.78),mm:60,f:2.8,focus:nose(f)}),
    a:f=>({eye:f.S(11,-4.4,.5),to:f.C(-.6,1.05,.3),mm:60,f:2.8,focus:nose(f)}),
    d:f=>({eye:f.S(10.5,4.5,.75),to:f.C(-.7,.95,0),mm:58,f:2.8,focus:nose(f)})}},
  trillio4:{road:'ny73',d:5545,sky:0,weather:3,car:17,more:{paint:'#e4e2db',fin:1,flake:.25,tint:2},v:19,lead:2,lamps:1,shutter:1/200,cams:{
    a:f=>({eye:f.S(11,-4.4,.5),to:f.C(-.6,1.05,.3),mm:60,f:2.8,focus:nose(f)}),
    d:f=>({eye:f.S(10.5,4.5,.75),to:f.C(-.7,.95,0),mm:58,f:2.8,focus:nose(f)})}},
  trillio2:{road:'ny73',d:5470,sky:2,weather:3,car:17,more:{paint:'#e4e2db',fin:1,flake:.25,tint:2},v:19,lead:2,lamps:1,shutter:1/160,cams:{
    a:f=>({eye:f.S(10,-4.2,.5),to:f.C(-.3,.9,.3),mm:50,f:2.8,focus:nose(f)}),
    c:f=>({eye:f.S(-8.5,-4.6,.55),to:f.C(.3,.95,-.2),mm:45,f:2.8,focus:f.C(-.5,.8,-2.2)}),
    e:f=>({eye:f.S(-8.5,3.6,.5),to:f.C(-.6,1,0),mm:45,f:2.8,focus:f.C(.5,.8,-2.2)})}},
  // over the hood
  cofano:{road:'whiteface',d:6930,sky:2,weather:4,car:21,more:{paint:'#7b1a16',fin:1,flake:.35},v:17,lead:2,own:1,clip:{view:2},lamps:1,shutter:1/60,cams:{
    a:f=>({own:1,near:.05,f:11,focus:4}),
    b:f=>({own:1,near:.05,mm:24,f:11,focus:4})}},
  cofano2:{road:'ny23a',d:null,sky:1,weather:3,car:3,race:{course:1,to:520,warp:3},clip:{level:2,view:2},own:1,shutter:1/60,cams:{
    a:f=>({own:1,near:.05,f:11,focus:6}),
    b:f=>({go:.8,own:1,near:.05,mm:24,f:11,focus:6}),
    c:f=>({go:.8,own:1,near:.05,mm:24,f:11,focus:6})}},
  // with the game's own signs, as a player sees them
  guida:{road:'ny218',d:2985,sky:1,weather:3,car:2,more:silver,v:19,lead:2.5,own:1,ui:1,clip:{view:0,ui:1},shutter:1/125,ready:async f=>{film.mute=false;for(let i=0;i<400&&f.app.state.d<f.shot.d;i++)await film.step(1000/60);film.mute=true},cams:{a:f=>({own:1})}},
  // (a player who knows the keys: no hint on the picture)
  guida2:{road:'ny218',d:2985,sky:1,weather:3,car:7,more:{paint:'#1f5fae',fin:1,flake:.3},v:19,lead:2.5,own:1,ui:1,play:1,clip:{view:0,ui:1},shutter:0,ready:async f=>{for(const id of ['view','wheel','siren','look','back','photo','turn'])f.app.progress.learned('giro-'+id);film.mute=false;for(let i=0;i<400&&f.app.state.d<f.shot.d;i++)await film.step(1000/60);film.mute=true},cams:{a:f=>({own:1})}},
  guida3:{road:'ny218',d:2985,sky:1,weather:3,car:2,more:{paint:'#c9ccd0',fin:1,flake:.45},v:19,lead:2.5,own:1,ui:1,play:1,clip:{view:0,ui:1},shutter:0,ready:async f=>{for(const id of ['view','wheel','siren','look','back','photo','turn'])f.app.progress.learned('giro-'+id);film.mute=false;for(let i=0;i<400&&f.app.state.d<f.shot.d;i++)await film.step(1000/60);film.mute=true},cams:{a:f=>({own:1})}},
  guida4:{road:'ny218',d:2985,sky:1,weather:3,car:16,more:{paint:'#17402c',fin:1,flake:.3},v:19,lead:2.5,own:1,ui:1,play:1,clip:{view:0,ui:1},shutter:0,ready:async f=>{for(const id of ['view','wheel','siren','look','back','photo','turn'])f.app.progress.learned('giro-'+id);film.mute=false;for(let i=0;i<400&&f.app.state.d<f.shot.d;i++)await film.step(1000/60);film.mute=true},cams:{a:f=>({own:1})}},
  officina:{road:'ny218',sky:0,weather:3,car:17,ui:1,page:'garage',at:2.5,cams:{a:null}},
  // ---- NY 73, Cascade Lakes, Keene Valley ----
  coda:{road:'ny73',d:4400,sky:2,weather:2,car:8,more:porcelain,v:25,lamps:1,shutter:1/250,cams:{
    a:f=>({eye:f.S(-8.2,.6,.5),to:f.C(.1,.75,0),mm:35,f:4,focus:f.C(0,.7,-2.2)}),
    b:f=>({eye:f.S(-10,-1.9,.38),to:f.C(.3,.8,0),mm:45,f:2.8,focus:f.C(0,.7,-2.2)}),
    d:f=>({eye:f.S(-24,.2,.5),to:f.C(.1,.8,0),mm:120,f:2.8,focus:f.C(0,.7,-2.2)})}},
  barra2:{road:'ny73',d:4400,sky:2,weather:2,car:17,more:{paint:'#8a1420',fin:1,flake:.4},v:24,lead:1.5,lamps:1,shutter:1/160,look:{veil:.6},cams:{
    a:f=>({eye:f.S(16,-3.1,.42),to:f.C(-.4,.95,0),mm:45,f:4,focus:nose(f)}),
    b:f=>({eye:f.S(-10,-1.9,.38),to:f.C(.3,.85,0),mm:45,f:4,focus:f.C(0,.7,-2.2)}),
    c:f=>({eye:f.S(-9.5,-3.1,.42),to:f.C(.4,.95,1),mm:40,f:4,focus:f.C(-.5,.8,-2.2)})}},
  ruota:{road:'ny73',d:5390,sky:2,weather:2,car:7,build:'Mud Season',v:29,lamps:1,shutter:1/80,cams:{
    c:f=>({eye:f.C(-2.3,.3,4.4),to:f.C(-.2,.62,0),mm:30,f:5.6,focus:f.C(-.7,.6,1.9)}),
    d:f=>({eye:f.C(-2.9,.26,5.6),to:f.C(.1,.72,-.4),mm:35,f:5.6,focus:f.C(-.7,.6,1.9)}),
    e:f=>({eye:f.C(-2,.34,-5.2),to:f.C(.1,.78,0),mm:30,f:5.6,focus:f.C(-.8,.5,-1.8)})}},
  ruota3:{road:'ny73',d:5390,sky:1,weather:2,car:7,build:'Mud Season',v:24,lamps:1,shutter:1/100,cams:{
    c:f=>({eye:f.C(-2.3,.42,4.4),to:f.C(-.2,.6,0),mm:30,f:5.6,focus:f.C(-.7,.6,1.9)}),
    d:f=>({eye:f.C(-2.6,.4,5),to:f.C(-.1,.66,0),mm:32,f:5.6,focus:f.C(-.7,.6,1.9)})}},
  eroe:{road:'ny73',d:1500,sky:2,weather:1,car:15,more:titanium,pose:{d:1500,l:1.3,yaw:-9,turn:-.5},lamps:1,clock:70,shutter:1/125,cams:{
    a:f=>({eye:f.S(-7.2,-2.7,.45),to:f.C(.2,.62,.3),mm:42,f:2.8,focus:f.C(-.7,.7,-2)}),
    c:f=>({eye:f.S(-7.6,-3.0,.4),to:f.C(.25,.75,.3),mm:42,f:4,focus:f.C(-.7,.7,-2),ev:.6})}},
  eroe2:{road:'ny73',d:1500,sky:2,weather:1,car:15,more:titanium,pose:{d:1500,l:1.1,yaw:-21,turn:-.5},lamps:1,clock:70,shutter:1/125,cams:{
    a:f=>({eye:f.S(-7.2,-2.9,.45),to:f.C(.1,.65,.3),mm:42,f:4,focus:f.C(-.7,.7,-2),ev:.3}),
    b:f=>({eye:f.S(-6.6,-3.6,.4),to:f.C(.1,.7,.4),mm:38,f:4,focus:f.C(-.8,.7,-1.6),ev:.3})}},
  // The steel pickup: every plane of it takes another part of the sky.
  scisto:{road:'ny73',d:1500,sky:1,weather:1,car:18,v:16,lead:2.5,lamps:1,clock:70,shutter:1/125,cams:{
    a:f=>({eye:f.S(10.2,-3.9,.62),to:f.C(-.2,1.05,.1),mm:40,f:5.6,focus:nose(f)}),
    b:f=>({eye:f.S(14,-4.6,.5),to:f.C(-.3,1.15,0),mm:58,f:4,focus:nose(f)}),
    c:f=>({eye:f.S(8.6,-5.2,.7),to:f.C(-.2,1.05,-.3),mm:32,f:5.6,focus:f.C(-.8,.9,1.8)}),
    d:f=>({eye:f.S(-9.5,-4.1,.55),to:f.C(.2,1.05,.2),mm:40,f:5.6,focus:f.C(-.8,.9,-2)}),
    e:f=>({eye:f.C(-2.3,1.3,4.9),to:f.C(-.7,1.05,1.5),mm:50,f:5.6,focus:f.C(-.9,1,2.2)})}},
  scisto2:{road:'ny73',d:4400,sky:2,weather:2,car:18,v:22,lead:1.5,lamps:1,shutter:1/160,look:{veil:.6},cams:{
    a:f=>({eye:f.S(13,-3.3,.5),to:f.C(-.3,1.15,0),mm:45,f:4,focus:nose(f)}),
    b:f=>({eye:f.S(-10.5,-2.8,.5),to:f.C(.25,1.1,0),mm:42,f:4,focus:f.C(-.4,1,-2.8)}),
    c:f=>({eye:f.S(-12.5,.5,.45),to:f.C(0,1.15,0),mm:60,f:4,focus:f.C(0,1,-2.8)}),
    e:f=>({eye:f.C(-1.8,1.4,4.3),to:f.C(-.8,1.05,2.3),mm:70,f:4,focus:f.C(-.9,1.05,2.6)})}},
  scisto3:{road:'ny73',d:5390,sky:1,weather:2,car:18,v:24,lead:1.5,lamps:1,shutter:1/125,cams:{
    a:f=>({eye:f.S(11,-3.6,.5),to:f.C(-.3,1.15,0),mm:42,f:5.6,focus:nose(f)}),
    b:f=>({eye:f.S(-9.5,-3.2,.5),to:f.C(.25,1.1,0),mm:38,f:5.6,focus:f.C(-.4,1,-2.8)})}},
  gocce:{road:'ny73',d:1500,sky:2,weather:1,car:0,more:{paint:'#f2a218',fin:0},pose:{d:1500,l:1.4,yaw:0},clock:70,shutter:1/125,cams:{
    a:f=>({eye:f.C(.3,.98,2.5),to:f.C(.1,.72,1.55),mm:85,f:5.6,focus:f.C(.12,.74,1.7)}),
    b:f=>({eye:f.C(-1.3,1.0,-2.3),to:f.C(-.5,.86,-1.5),mm:70,f:5.6,focus:f.C(-.6,.87,-1.6)}),
    c:f=>({eye:f.B(.75,1.02,2.2),to:f.B(.3,.78,1.3),mm:60,f:5.6,focus:f.B(.4,.8,1.5)})}},
  lama2:{road:'ny73',d:5080,sky:2,weather:4,car:11,v:19,lead:3,lamps:1,shutter:1/250,cams:{
    a:f=>({eye:f.S(24,-3.1,.5),to:f.C(.2,1.5,0),mm:62,f:2.8,focus:f.C(0,1,3)}),
    b:f=>({eye:f.S(15,-3,.5),to:f.C(.2,1.6,0),mm:40,f:4,focus:f.C(0,1,3)}),
    c:f=>({eye:f.S(16,4.2,.5),to:f.C(.8,1.6,0),mm:42,f:4,focus:f.C(0,1,3)})}},
  // ---- NY 23A, Kaaterskill Clove ----
  serpente:{road:'ny23a',d:6086,sky:1,weather:3,car:16,more:cherry,v:11,shutter:1/250,ready:line(-16,-31,17,35,54),cams:{
    b:f=>({eye:f.W(6040,30,70,60),to:f.W(6040,-10,-2,-40),mm:32}),
    e:f=>({eye:f.W(6040,30,70,60),to:f.W(6040,2,-2,-44),mm:36})}},
  serpente2:{road:'ny23a',d:6056,sky:1,weather:3,car:16,more:cherry,v:11,shutter:1/250,ready:line(-14,-29,-45,34,48),cams:{
    c:f=>({eye:f.W(6040,-44,36,-92),to:f.W(6040,8,0,-17),mm:32}),
    e:f=>({eye:f.W(6040,-44,42,-92),to:f.W(6040,4,2,-14),mm:36})}},
  fianchi:{road:'ny23a',d:null,sky:1,weather:3,car:0,more:{paint:'#184e8a',fin:1,flake:.5,wheel:3,rim:'#d2d5d8',tint:2,num:21},race:{course:1,to:665},clip:{level:2},shutter:1/125,cams:{
    b:f=>({eye:f.A(9,3.2,.5),to:f.C(1,.7,-1),mm:35,f:4,focus:nose(f)}),
    c:f=>({eye:f.A(24,-.4,.5),to:f.C(-.6,.75,0),mm:85,f:2.8,focus:nose(f)})}},
  // out of the morning sun, which stands low behind the car for kilometres here, over a wet road
  controluce:{road:'ny23a',d:6610,sky:0,weather:1,car:15,more:{paint:'#c9c4b8',fin:1,flake:.35,wheel:9,rim:'#1a1c20',tint:2},v:21,lead:2,lamps:1,shutter:1/160,cams:{
    a:f=>({eye:f.S(34,-3.4,.5),to:f.C(-.25,.8,0),mm:100,f:2.8,focus:nose(f)}),
    b:f=>({eye:f.S(12.5,-3.2,.42),to:f.C(-.3,.95,-.5),mm:38,f:4,focus:nose(f)}),
    c:f=>({eye:f.S(62,1.3,.7),to:f.C(0,1,0),mm:170,f:4,focus:nose(f)}),
    d:f=>({eye:f.S(27,5.4,.5),to:f.C(-.1,.85,0),mm:80,f:2.8,focus:nose(f)}),
    e:f=>({eye:f.S(27,-5.4,.5),to:f.C(-.1,.85,0),mm:80,f:2.8,focus:nose(f)})}},
  // closer: the car a third of the width
  controluce4:{road:'ny23a',d:6610,sky:0,weather:1,car:15,more:{paint:'#c9c4b8',fin:1,flake:.35,wheel:9,rim:'#1a1c20',tint:2},v:21,lead:2,lamps:1,shutter:1/160,cams:{
    a:f=>({eye:f.S(27,5.4,.5),to:f.C(-.15,.9,0),mm:128,f:4,focus:nose(f)}),
    b:f=>({eye:f.S(18.5,5.0,.45),to:f.C(-.15,.95,0),mm:90,f:3.5,focus:nose(f)}),
    c:f=>({eye:f.S(20,4.4,.5),to:f.C(-.2,1,0),mm:95,f:3.5,focus:nose(f)}),
    d:f=>({eye:f.S(20,4.4,.5),to:f.C(-.2,1,0),mm:95,f:3.5,focus:nose(f),ev:.33})}},
  controluce2:{road:'ny23a',d:4720,sky:0,weather:1,car:9,more:{paint:'#7b1a16',fin:0,design:1,a:'#e9e3d2',wheel:1,rim:'#b9bdc2',plate:'OCT 69'},v:19,lead:2,lamps:1,shutter:1/160,cams:{
    a:f=>({eye:f.S(34,-3.4,.5),to:f.C(-.25,.85,0),mm:100,f:2.8,focus:nose(f)}),
    b:f=>({eye:f.S(12.5,-3.2,.42),to:f.C(-.3,1,-.5),mm:38,f:4,focus:nose(f)}),
    c:f=>({eye:f.S(62,1.3,.7),to:f.C(0,1,0),mm:170,f:4,focus:nose(f)}),
    d:f=>({eye:f.S(27,5.4,.5),to:f.C(-.1,.9,0),mm:80,f:2.8,focus:nose(f)}),
    e:f=>({eye:f.S(27,-5.4,.5),to:f.C(-.1,.9,0),mm:80,f:2.8,focus:nose(f)})}},
  controluce3:{road:'ny23a',d:8190,sky:0,weather:1,car:16,more:green,v:19,lead:2,lamps:1,shutter:1/160,cams:{
    a:f=>({eye:f.S(34,-3.4,.5),to:f.C(-.25,.8,0),mm:100,f:2.8,focus:nose(f)}),
    b:f=>({eye:f.S(11,-3.2,.42),to:f.C(-.3,.9,-.5),mm:38,f:4,focus:nose(f)})}},
  // (the trooper with his new body only) After the Stallion through the clove, in the rain, all lamps on. (id 9, the old one, when its new body is in: version 9.1)
  fuga:{road:'ny23a',d:5260,sky:2,weather:2,car:6,lamps:1,v:20,lead:1,lane:0,calm:1,shutter:1/125,ready:f=>{f.app.state.lampade=1;return f.line([{z:9.5,id:3,tint:5,l:1.6,v:17}])},cams:{ // (lamps without the siren: for that the other would make room)
    a:f=>({eye:f.S(56,-3.3,.6),to:f.C(-.3,1,4),mm:120,f:4,focus:f.C(0,.9,2)}),
    b:f=>({eye:f.S(48,1.9,.55),to:f.C(.1,1,4),mm:120,f:4,focus:f.C(0,.9,2)}),
    // (from the car ahead: metres before its middle)
    e:f=>{const t=f.app.state.traffic[0];return {eye:f.G(t.d+19,-2.6,.45),to:f.P(t.d-4.5,1.7,.95),mm:85,f:4,focus:f.P(t.d+2,t.l,.7)}},
    g:f=>{const t=f.app.state.traffic[0];return {eye:f.G(t.d+8.5,-2.7,.38),to:f.P(t.d-5,1,1),mm:35,f:5.6,focus:f.P(t.d+2,t.l-.6,.7)}},
    h:f=>{const t=f.app.state.traffic[0];return {eye:f.G(t.d+13,-3,.42),to:f.P(t.d-4.5,1.4,1),mm:55,f:4,focus:f.P(t.d+2,t.l-.3,.7)}},
    c:f=>({go:.3,eye:f.S(-9.5,-2.9,.55),to:f.C(.5,1,4),mm:35,f:4,focus:f.C(-.5,.9,-2)}),
    d:f=>({eye:f.S(-8.5,3.3,.45),to:f.C(-.4,1.05,4),mm:32,f:4,focus:f.C(.5,.9,-2)})}},
  fuga2:{road:'ny23a',d:5260,sky:2,weather:2,car:6,lamps:1,v:20,lead:1,lane:0,calm:1,shutter:1/125,ready:f=>{f.app.state.lampade=1;return f.line([{z:8.8,id:9,tint:'#e9e3d2',l:1.6,v:17.4}])},cams:{
    a:f=>({eye:f.S(-14,-3.6,.6),to:f.C(.45,1.05,5),mm:50,f:8,focus:f.C(-.3,.9,1)}),
    b:f=>({eye:f.S(-12,-4.3,.55),to:f.C(.3,1.05,5),mm:43,f:8,focus:f.C(-.3,.9,1)}),
    c:f=>({eye:f.S(-10,-3.3,.5),to:f.C(.3,1.05,5),mm:36,f:8,focus:f.C(-.3,.9,1)})}},
  sorpasso:{road:'ny23a',d:null,sky:1,weather:3,car:2,build:'Special Stage 82',race:{course:1,to:260},shutter:1/125,cams:{
    a:f=>({eye:f.S(12,-3.2,.55),to:f.C(-.8,.6,0),mm:42,f:4,focus:nose(f)}),
    b:f=>({eye:f.S(-8,-2.9,.6),to:f.C(-.4,.7,4),mm:32,f:5.6,focus:f.C(-.6,.6,-2)}),
    c:f=>({eye:f.S(26,3.6,.6),to:f.C(-.5,.6,0),mm:100,f:2.8,focus:nose(f)}),
    d:f=>({eye:f.S(26,3.6,.5),to:f.C(-.6,.86,0),mm:96,f:5.6,focus:nose(f)}),
    e:f=>({eye:f.S(23,3.5,.5),to:f.C(-1.1,.9,0),mm:80,f:5.6,focus:nose(f)})}},
  sorpasso2:{road:'ny23a',d:null,sky:1,weather:3,car:2,build:'Special Stage 82',race:{course:1,to:260},shutter:1/125,cams:{
    a:f=>({eye:f.S(25,3.5,.45),to:f.C(-.8,.85,0),mm:100,f:5.6,focus:nose(f)}),
    b:f=>({go:.12,eye:f.S(24,3.3,.42),to:f.C(-.8,.85,0),mm:92,f:5.6,focus:nose(f)}),
    c:f=>({go:.15,eye:f.S(24,3.3,.42),to:f.C(-.8,.85,0),mm:92,f:5.6,focus:nose(f)})}},
  roccia:{road:'ny23a',d:3860,sky:1,weather:1,rock:.2,car:1,more:{paint:'#6f1223',fin:2,flake:.45,pearl:.6,flip:'#ab1e0a',wheel:3,rim:'#1a1c20',tint:2},v:18,shutter:1/250,cams:{
    a:f=>({eye:f.S(12,-3,.4),to:f.C(-.4,1.1,0),mm:35,f:4,focus:nose(f)}),
    b:f=>({eye:f.S(24,3.4,.45),to:f.C(.2,1.1,0),mm:70,f:2.8,focus:nose(f)}),
    c:f=>({eye:f.S(-8.5,-2.7,.45),to:f.C(.2,1.2,1),mm:32,f:4,focus:f.C(-.6,.7,-2)})}},
  foglie:{road:'ny23a',d:7250,sky:0,weather:3,car:2,more:silver,v:24,hand:1,shutter:1/500,cams:{
    a:f=>({eye:f.Q(46,6.1,1.1),to:f.C(0,.65,0),mm:135,f:2,focus:nose(f)}),
    b:f=>({eye:f.Q(40,-6.1,1.05),to:f.C(0,.65,0),mm:135,f:2,focus:nose(f)}),
    d:f=>({eye:f.Q(40,-6.1,1.1),to:f.C(-.2,.6,0),mm:135,f:2,focus:nose(f)}),
    e:f=>({eye:f.Q(34,-6.1,1.1),to:f.C(-.2,.6,0),mm:135,f:2,focus:nose(f)})}},
  urto2:{road:'ny23a',d:null,sky:1,weather:3,car:0,more:{paint:'#f2a218',fin:0,wheel:3,rim:'#2b2e33'},clip:{from:2970},v:26,shutter:1/1000,
    ready:async(f,app)=>{const m=await import('/tools/crash-scene.js');await m.crash(app,'head');f.undo=()=>m.cut(app);let t=0;for(let i=0;i<1200&&t<.07;i++){f.move(1/120);if(i&1)f.follow();if(m.contact())t+=1/120}},cams:{
    a:f=>({eye:f.C(-5.5,.7,4.5),to:f.C(0,.7,1.8),mm:32,f:5.6,focus:f.C(0,.7,2)}),
    b:f=>({eye:f.C(4.6,.6,4.8),to:f.C(0,.7,1.8),mm:32,f:5.6,focus:f.C(0,.7,2)}),
    c:f=>({eye:f.C(6.4,.55,5.2),to:f.C(.1,.95,2.5),mm:32,f:5.6,focus:f.C(0,.7,2)}),
    d:f=>({go:.035,eye:f.C(6.8,.5,4.4),to:f.C(.1,1,2.4),mm:32,f:5.6,focus:f.C(0,.7,2)}),
    e:f=>({go:.05,eye:f.C(6.8,.5,4.4),to:f.C(.1,1,2.4),mm:32,f:5.6,focus:f.C(0,.7,2)})}},
  // the same blow from the road side, some hundredths later: what has broken off is in the air
  urto3:{road:'ny23a',d:null,sky:1,weather:3,car:5,more:{paint:'#c4571a',fin:0},clip:{from:2970},v:26,shutter:1/1000,
    ready:async(f,app)=>{const m=await import('/tools/crash-scene.js');await m.crash(app,'head');f.undo=()=>m.cut(app);let t=0;for(let i=0;i<1200&&t<.07;i++){f.move(1/120);if(i&1)f.follow();if(m.contact())t+=1/120}},cams:{
    a:f=>({eye:f.P(3004,3.1,.55),to:f.P(3001.4,-1.6,1),mm:28,f:5.6,focus:f.P(3001,-1.5,.7)}),
    b:f=>({go:.04,eye:f.P(3004,3.1,.55),to:f.P(3001.4,-1.6,1),mm:28,f:5.6,focus:f.P(3001,-1.5,.7)}),
    c:f=>({go:.05,eye:f.P(3004,3.1,.55),to:f.P(3001.4,-1.6,1),mm:28,f:5.6,focus:f.P(3001,-1.5,.7)}),
    d:f=>({go:.07,eye:f.P(3004,3.1,.55),to:f.P(3001.4,-1.6,1),mm:28,f:5.6,focus:f.P(3001,-1.5,.7)}),
    e:f=>({go:.1,eye:f.P(3004,3.1,.55),to:f.P(3001.4,-1.6,1),mm:28,f:5.6,focus:f.P(3001,-1.5,.7)})}},
  // ---- Whiteface ----
  neve2:{road:'whiteface',d:7185,sky:2,weather:4,car:10,build:'Fire Tower',v:18,lane:2,lead:2,lamps:1,shutter:1/160,cams:{
    b:f=>({eye:f.S(17,-1.2,.5),to:f.C(-.2,1.2,0),mm:70,f:2.8,focus:f.C(0,.7,2)}),
    c:f=>({eye:f.S(9.5,-3.4,.55),to:f.C(-.2,1.1,0),mm:38,f:4,focus:nose(f)}),
    f:f=>({eye:f.S(9.5,-3.4,.55),to:f.C(-.2,1.1,0),mm:38,f:5.6,focus:nose(f),ev:.3}),
    d:f=>({eye:f.C(2.5,.55,-9),to:f.C(-.5,1.1,1),mm:55,f:4,focus:f.C(.3,.9,-2.2)}),
    e:f=>({eye:f.C(-1.9,.42,-6.2),to:f.C(.1,1.05,0),mm:32,f:4,focus:f.C(0,.8,-2)})}},
  sbuffo2:{road:'whiteface',d:1400,sky:2,weather:4,car:10,build:'Fire Tower',v:20,lane:2,lead:2,lamps:1,shutter:1/160,cams:{
    b:f=>({eye:f.C(-1.9,.42,-6.2),to:f.C(.1,1.05,0),mm:32,f:2.8,focus:f.C(0,.8,-2)}),
    c:f=>({eye:f.S(14,-3,.5),to:f.C(-.2,1.15,0),mm:55,f:2.8,focus:nose(f)})}},
  vetta:{road:'whiteface',d:7700,sky:2,weather:4,car:10,build:'Fire Tower',v:14,lamps:1,shutter:1/125,cams:{
    d:f=>({eye:f.C(1.7,.5,-6),to:f.C(.1,1.1,0),mm:32,f:4,focus:f.C(0,.9,-2.2)}),
    e:f=>({eye:f.C(2.5,.55,-9),to:f.C(-.5,1.1,1),mm:58,f:4,focus:f.C(.3,.9,-2.2)})}},
  lama:{road:'whiteface',d:6850,sky:2,weather:4,car:11,v:20,lead:2.6,lamps:1,shutter:1/250,cams:{
    a:f=>({eye:f.S(15,-3.2,.55),to:f.C(-.4,1.5,0),mm:42,f:4,focus:f.C(0,1,3)}),
    c:f=>({eye:f.S(16,4.3,.55),to:f.C(.8,1.5,0),mm:42,f:4,focus:f.C(0,1,3)}),
    d:f=>({eye:f.C(4.6,.6,8.6),to:f.C(.5,1.3,2.8),mm:31,f:4,focus:f.C(.4,1,3.6)}),
    e:f=>({eye:f.S(26,1.2,.5),to:f.C(.3,1.5,0),mm:70,f:4,focus:f.C(0,1,3)})}},
  // (the road turns the other way here: the front wheel shows its face)
  lama3:{road:'whiteface',d:6742,sky:2,weather:4,car:11,v:20,lead:2.8,lamps:1,wave:45000,shutter:1/250,cams:{
    d:f=>({eye:f.C(4.6,.6,8.6),to:f.C(.5,1.3,2.8),mm:31,f:4,focus:f.C(.4,1,3.6)}),
    g:f=>({go:.05,eye:f.C(4.6,.6,8.6),to:f.C(.5,1.35,2.8),mm:31,f:4,focus:f.C(.4,1,3.6)})}},
  lama4:{road:'whiteface',d:6700,sky:2,weather:4,car:11,v:20,lead:2.8,lamps:1,shutter:1/250,cams:{
    d:f=>({eye:f.C(4.6,.6,8.6),to:f.C(.5,1.3,2.8),mm:31,f:4,focus:f.C(.4,1,3.6)}),
    f:f=>({eye:f.C(5.3,.7,10.4),to:f.C(.9,1.3,2.2),mm:33,f:4,focus:f.C(.4,1,3.6)})}},
  acciaio:{road:'whiteface',d:6850,sky:2,weather:4,car:11,v:20,lead:2.6,lamps:1,shutter:1/250,cams:{
    a:f=>({eye:f.C(-2.7,.6,5.5),to:f.C(-.95,.6,3.1),mm:38,f:5.6,focus:f.C(-1.1,.6,3.3)}),
    b:f=>({eye:f.C(-2.4,.45,4.9),to:f.C(-1.1,.45,3.4),mm:50,f:5.6,focus:f.C(-1.3,.4,3.6)}),
    c:f=>({eye:f.C(-3.2,.7,2.6),to:f.C(-.9,.75,2.9),mm:38,f:5.6,focus:f.C(-1.1,.7,2.9)})}}
}
// casting: every car at the same place in the same light, to choose from (p3, p4 ...)
for(let id=0;id<24;id++)shots['p'+id]={road:'ny73',d:1500,sky:1,weather:1,car:id,pose:{d:1500,l:1.3,yaw:-9,turn:-.5},lamps:1,clock:70,shutter:1/125,cams:{
  a:f=>{const k=[6,10,11,12,14,21].includes(id)?1.25:1;return {eye:f.S(8.2*k,-3.1*k,.75),to:f.C(0,.72*k,.2),mm:38,f:5.6,focus:nose(f)}},
  b:f=>{const k=[6,10,11,12,14,21].includes(id)?1.25:1;return {eye:f.S(-8*k,-3.1*k,.75),to:f.C(0,.72*k,.2),mm:38,f:5.6,focus:f.C(-.6,.7,-2)}}}}
// The plow with the wave of the game itself (version 10 throws up to 4,000 grains a second), nothing added.
shots.lama5={...shots.lama3,wave:undefined}
