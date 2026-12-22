// What the film shows (tools/showreel.mjs). Clips: road, sky (0 morning, 1 afternoon, 2 evening), weather (1 after rain, 2 rain, 3 dry, 4 snow, 5 storm),
// from (metres), seconds, v (m/s), then either view (0 chase, 1 wide, 2 hood, 3 bumper, 4 driver) or cam: an object that moves past the car
// (orbit.js: azimuth, pitch, radius, height, fov and turn, climb, dolly, zoom per second), 'post', a camera beside the road that follows the
// car, or {stand,look,fov}: a tripod; both points are [metre of the road, metres to the right of its middle, metres above it].
// race:{course,to} joins a race `to` metres after its start (below 0: before its finish); ui:1 films the game with menus and display, steps:[[second,'key'|'act'|'js',...]].
const front={azimuth:2.7,pitch:.07,radius:8.2,height:.8,fov:40,turn:.035},side={azimuth:1.45,pitch:.05,radius:7.6,height:.7,fov:42,turn:-.05}
const scene=name=>`return import('/tools/crash-scene.js').then(m=>m.crash(app,'${name}'))`
export const clips={
  // 0 to 8: the lake, the title
  lake:{road:'ny73',sky:1,weather:3,from:5412,seconds:4.2,v:19,view:1},
  clove:{road:'ny23a',sky:1,weather:3,from:3775,seconds:4.2,v:19,view:0},
  // 8 to 20: the race
  start:{road:'ny23a',sky:1,weather:3,ui:1,race:{course:1},seconds:7.5},
  // The race cut from the course page: three blades, the drivers, the survey drawing, the forest grows in, the lights.
  race:{road:'ny23a',sky:1,weather:1,ui:1,page:'routes',run:"app.menu.act('course-1');await wait(900)",seconds:8,steps:[[.6,'act','courseRace']]},
  finish:{road:'ny23a',sky:1,weather:1,ui:1,race:{course:1,to:-90},seconds:5},
  duel:{road:'ny23a',sky:1,weather:3,level:2,race:{course:1,to:665},seconds:4,cam:{azimuth:.5,pitch:.09,radius:7.2,height:.9,fov:50,turn:-.06}},
  rivals:{road:'ny9n',sky:1,weather:3,level:1,race:{course:1,to:340},seconds:4,cam:{azimuth:.5,pitch:.1,radius:9,height:1.3,fov:50,turn:-.04}},
  abreast:{road:'ny9n',sky:1,weather:3,level:1,race:{course:1,to:250},seconds:4,cam:{azimuth:-.3,pitch:.13,radius:9.5,height:1.4,fov:52,turn:.05}},
  drift:{road:'ny218',sky:1,weather:3,from:3590,seconds:5.6,v:33,drift:{from:3772,to:3886},cam:{azimuth:.75,pitch:.08,radius:7,height:.7,fov:50,turn:.1}},
  notch:{road:'ny86',sky:1,weather:3,from:8790,seconds:4.2,v:22,view:1},
  river:{road:'ny218',sky:2,weather:3,from:4380,seconds:5,v:16,view:0},
  white:{road:'ny218',sky:0,weather:4,from:5110,seconds:4.2,v:17,view:0},
  low:{road:'ny86',sky:1,weather:3,from:3100,seconds:3.6,v:44,view:3},
  // 20 to 28: Storm King
  wall:{road:'ny218',sky:1,weather:3,from:2752,seconds:5,v:21,view:1},
  shoe:{road:'ny218',sky:0,weather:3,from:4420,seconds:4.5,v:18,cam:{azimuth:.3,pitch:.17,radius:13.5,height:1.6,fov:46,turn:-.02,climb:-.007,dolly:-.4}},
  // 28 to 36: garage and menus (keys and pages come from MENU and GARAGE)
  garage:{road:'ny218',sky:0,weather:3,ui:1,page:'garage',seconds:6.2,
    run:"const b=app.menu.workbench,o=await import('/src/officina.js');b.stage({...b.place,style:'journey'});await b.swap(3,o.stock(3),true);b.tab=0;b.build(true);b.go('whole',true);b.touched=-1e9",
    steps:[[.05,'js',"app.menu.workbench.act('tab-1');app.game.filo?.car({seconds:.7})"],
      [.768,'js',"const b=app.menu.workbench;b.set({paint:'#7d1624',fin:1,flake:.6},false);b.build();app.game.filo?.car({seconds:.7})"],
      [1.536,'js',"const b=app.menu.workbench;b.set({paint:'#3a1745',fin:2,pearl:.85,flip:'#2f5fc4'},false);b.build();app.game.filo?.car({seconds:.7})"],
      [2.304,'js',"const b=app.menu.workbench;b.tab=3;b.set({wheel:2,rim:'#b48a3c',lip:'#d8dadd',caliper:'#b01410'},'wheel');b.build(true)"],
      [3.84,'js',"const b=app.menu.workbench;b.tab=2;b.set({design:2,a:'#cfc8b8',b:'#b48a3c'},'whole');b.build(true);app.game.filo?.car({seconds:.75})"],
      [5.376,'js',"const b=app.menu.workbench;b.tab=4;b.set({wing:2,front:1,plate:'CONCORD'},false);b.build(true);app.game.filo?.car({seconds:.6,part:'nose'})"]]},
  door:{road:'ny23a',sky:1,weather:1,ui:1,page:'title',run:"app.sigla?.begin();app.menu.show('title')",seconds:4.5,steps:[[.8,'act','garage'],[3,'js','app.game.filo?.car({seconds:.95})']]},
  roads:{road:'ny23a',sky:1,weather:1,ui:1,page:'roads',seconds:4,steps:[[.5,'key','ArrowRight'],[1.2,'key','ArrowRight'],[1.9,'key','ArrowRight']]},
  carA:{road:'ny23a',sky:1,weather:1,from:5990,seconds:3.4,v:12,cam:front},
  carB:{road:'ny9n',sky:2,weather:3,from:5480,seconds:3.4,v:16,cam:side},
  carC:{road:'whiteface',sky:0,weather:3,from:7000,seconds:3.4,v:16,cam:{...front,azimuth:-2.6,turn:-.04}},
  // 36 to 52: storm. clock: second of the drive; in 'storm' lightning strikes after 2 s, in 'dusk' its thunder arrives after 1.9 s (temporale.js)
  rain:{road:'ny73',sky:2,weather:5,from:2510,seconds:4.2,v:21,view:0},
  wipers:{road:'ny86',sky:2,weather:5,from:7110,seconds:4.2,v:20,view:4},
  storm:{road:'ny218',sky:2,weather:5,from:5050,clock:43.5,seconds:5,v:19,cam:{azimuth:.24,pitch:.12,radius:8.5,height:1.1,fov:48,turn:.03}},
  dusk:{road:'ny9n',sky:2,weather:5,from:4440,clock:[45.4,48.8],seconds:4.2,v:14,cam:{azimuth:-.4,pitch:.07,radius:7.6,height:.8,fov:44,turn:.05}},
  // 52 to 60: impact (tools/crash-scene.js sets it up, drives and films it)
  hitA:{road:'ny23a',sky:1,weather:3,from:2670,seconds:3,ready:scene('rail')},
  hitB:{road:'ny23a',sky:1,weather:3,from:2970,seconds:3,ready:scene('head')},
  // 60 to 76: snow, evening, quick cuts
  snow:{road:'whiteface',sky:1,weather:4,from:5340,seconds:4.2,v:26,view:1},
  snowlake:{road:'ny73',sky:1,weather:4,from:3830,seconds:4,v:26,view:0},
  // A gust runs up the road and through the maples (it follows the clock of the drive, src/vento.js).
  gust:{road:'ny73',sky:1,weather:3,from:372,clock:54.2,seconds:4.2,v:9,cam:{stand:[390,-4.6,1.7],look:[460,1,9],fov:44}},
  rainbow:{road:'whiteface',sky:1,weather:1,from:6712,seconds:4.2,v:20,view:0},
  evening:{road:'ny9n',sky:2,weather:3,from:3560,seconds:4.2,v:18,view:1},
  falls:{road:'ny23a',sky:2,weather:3,from:6016,seconds:2.6,v:12,view:0},
  castle:{road:'whiteface',sky:2,weather:3,from:7480,seconds:8,v:12,cam:{azimuth:.22,pitch:.12,radius:11,height:1.4,fov:44,turn:.012,dolly:.5,climb:.004}}
}
// Beats of the music; at: second of the clip where the entry starts; join 'slash': a slanted edge sweeps the picture in.
export const music={file:'Highline.mp3',bpm:78.125,from:.249,level:.8,own:.7,parts:[[0,0],[80,204]]}
export const cut=[
  {clip:'lake',beats:4,fadeIn:.8,caption:['NY-73','Cascade Lakes']},
  {clip:'clove',beats:4,word:1},
  {clip:'race',beats:8,at:.35},{clip:'duel',beats:4,join:'slash'},
  {split:['rivals','drift','low'],beats:4,open:1,at:[.3,.4,0]},
  {clip:'drift',beats:2,at:3.47},{clip:'wall',beats:4,join:'slash',caption:['NY-218','Storm King Highway']},
  {clip:'finish',beats:3,at:.4},{clip:'garage',beats:8},{split:['carA','carB','carC'],beats:3,open:2},
  {clip:'rain',beats:4,join:'slash',caption:['NY-73','High Peaks']},{clip:'wipers',beats:3},{clip:'storm',beats:4},{clip:'dusk',beats:3,at:.4,caption:['NY-9N','Bolton Landing']},{clip:'rainbow',beats:2},
  {clip:'hitA',beats:3},{clip:'hitB',beats:3},
  {clip:'snow',beats:3,join:'slash',caption:['NY-431','Whiteface Memorial Highway']},{clip:'snowlake',beats:2},{clip:'gust',beats:3},{clip:'river',beats:2,at:1},{clip:'falls',beats:2},
  {clip:'castle',beats:9,logo:1.1,fadeOut:.8} // (only the name at the end, no line under it)
]
