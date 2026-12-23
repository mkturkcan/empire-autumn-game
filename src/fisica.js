// Fisica • which driving model a car starts with: 1 four wheels on springs (telaio.js), 0 the older one on two (chassis.js). One constant for everybody,
// ?fisica=0 or 1 in the address for a comparison, and Handling in the settings (Realistic, Classic) for whoever liked the older one better. It is a property of each
// car (s.fisica): the player's follows this, the rivals keep the older, cheaper one.
import {routeName} from './route.js'
export const FISICA=1
const asked=/[?&]fisica=(\d)/.exec(globalThis.location?.search??'')?.[1]
export let fisica=+(globalThis.__fisica??asked??FISICA)
// The player's choice (0 as this version has it, 1 the classic one). A run keeps the model it began with: main.js asks at a start and, in free drive, at once.
export const choose=classic=>fisica=globalThis.__fisica==null&&asked==null?classic?0:FISICA:fisica
// How much longer the same driver needs with it than with the older model: each car on a dry road, and what rain and packed snow add for all of them, measured on
// the six roads (tools/banco-guida.mjs laps). Target times, rivals and the winner's time in the menu read it here and nowhere else.
const own=[1.045,1.04,1.12,1.07,1.025,1.075,1.06,1.05,1.05,1.1,1.05,.82,.84,.91,.84,1.03,1.06,1.025,1.03,1.03,1.015,.95,1.025,1.015,1.07]
// The heavy and the weak ones lose their time on the hills: a number for each road, and hardly any more time in snow, for they never get near what the tyres hold.
const roads=['ny23a','whiteface','ny86','ny9n','ny73','ny218'],heavy={11:[.83,1.09,.7,.72,.85,.72],12:[.81,1.1,.79,.74,.86,.75],13:[.91,1.04,.86,.875,.93,.86],14:[.85,1.11,.73,.72,.9,.74]}
export const slower=(car,wet=0,snow=0)=>(heavy[car]?.[roads.indexOf(routeName)]??own[car])*(1+.08*wet)*(1+(car===13?.16:heavy[car]?.03:.27)*snow)
// Times driven with the one are no measure for the other: each has records, ghosts and sector times of its own.
export const mark=(name,model=fisica)=>model?name+'-real':name
