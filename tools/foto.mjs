// The photographer: page pictures and "beauty shots" of the game, taken with the game's own photo camera (tools/foto-stage.js), nothing painted in.
//   node tools/foto.mjs            takes a turn on the card, then every order in temp/*.json, road by road, and ends
//   Env: LEAN=1 (scans at half their side, to look for places) PORT=5180 FIRST=photo ANGLE=vulkan
// It stands in line first and reads the orders only when its turn comes: they can be written meanwhile. What it does then: tools/foto-run.mjs.
process.env.FIRST??='photo'
process.env.PORT??='5180'
process.env.ANGLE??='vulkan'
const {gpu}=await import('./gpu.mjs'),say=(...a)=>console.log(new Date().toTimeString().slice(0,8),...a)
say('in line');const free=await gpu('shared');say('my turn')
try{const {run}=await import('./foto-run.mjs?v='+Date.now());await run(say)}catch(e){say('FAILED',String(e.stack||e).slice(0,1500));process.exitCode=1}finally{free()}
process.exit()
