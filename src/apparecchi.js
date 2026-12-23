// Apparecchi: the kinds of machine this game runs on, and everything that differs between them, as numbers in one table. leggero.js finds out which one this is
// and hands its column to everybody else as `apparecchio`. No other file asks "is this a phone?" (tests/apparecchi.test.js sees to it).
//   pc     the full game from Medium on, the light one as Low
//   mac    the light game (Apple's compiler gives up on the long programs of the full one), from M4 Pro upwards in its rich form
//   phone  phones and tablets, in the browser: the light game, with pictures in blocks, and a canvas and a frame rate that the chip can hold for an hour
// New roads, cars, pictures and programs need nothing special for any of them: the rules work on whatever is there. Whether everything still fits into every
// machine says `node tools/bilancio.mjs`, which loads the roads as each of them and compares with `budget` below. (README, "Adding to the game")
const {min,max}=Math
const mb=1048576
// What the keys mean. power: of the graphics chip, 1 is a GeForce GTX 1060 (leggero.js).
//   kind      for the words in the settings (settings.js); own: what the light game is called there, where it is not the low end but what was made for this chip
//   presets   how many of the presets the player may choose from, Auto first; 2: the light game only
//   memory    gigabytes, where the browser does not say
//   canvas    points of the finished picture in the light game, however few the scene has; 0: as many as the scene (fidelity.js)
//   low       [share of the screen's side, points at most] for the scene of the light game
//   floor     the smallest scene while driving, as a share of the screen's side (driving-resolution.js)
//   steady    million points of the scene that must fit into a frame of 60, or a drive begins with a steady 30 (scelta.js)
//   frugal    Low means: 30 pictures a second and two thirds of the points, for the battery
//   halves    the atlases of far panoramas and buildings at half their side (surface-images.js)
//   blocks    pictures go up as soon as they are decoded and lie on the card in blocks of 4 by 4 points (arrivi.js, torchio.js)
//   darkroom  picture workers at most (sviluppo.js); waiting: bytes of decoded pictures that may wait for the card
//   helper    a second worker lays out the landscape while the game loads (landscape.js)
//   prefetch  once the road is there, fetch what the others need (affina.js)
//   sharp     the atlases of the ground and the bark get the best filter the card has (renderer.js)
//   shadows   points across the three maps that roll along with the car: contact, main, wide (rullo.js)
//   mirror    lines at least of what the wet road mirrors in the light game
//   ice       points across the picture of the ice clouds in the light game (nubi.js)
//   rain      [drops in the air, places of the map of what lands, squared]; small: the light game but its rich form (rovescio.js)
//   scarto    how much coarser the thinned meshes of cliffs and far land may be: what counts is their error in a picture of so many lines (fascio.js)
//   leave     metres past its reach at which the fine parts of a house give their room on the card back until they come near again (cambio.js); Infinity: never
//   photo     points of a picture in photo mode
//   budget    megabytes: pictures and corners on the card, arrays in the page, all of it while loading; the letters of the longest program, programs in all. What
//             the heaviest of the six roads took on December 23, 2026, and about a tenth more, as the tool weighs it: a PC with a picture of 1920 by 1080, a
//             Mac with 3456 by 2234, a phone with 2532 by 1170. 104,621 letters is the longest program known to have run on a Mac.
const shadows=(power,rich)=>rich?[4096,4096,2048]:power>=2?[2048,4096,2048]:power>.5?[1280,2560,1536]:[1280,1536,1024]
const low=power=>power<.6?[.74,1630000]:power<1.7?[.93,2200000]:[1,4100000]
const rain=small=>small?[52032,96]:[104000,128]
export const APPARECCHI={
  pc:{
    kind:'pc',own:'',presets:Infinity,memory:8,canvas:power=>power<.6?0:min(3700000,5e6*power),low,floor:.42,steady:.21,frugal:false,
    halves:false,blocks:false,darkroom:10,waiting:Infinity,helper:true,prefetch:true,sharp:true,shadows,mirror:240,ice:1024,rain,scarto:1,leave:Infinity,photo:8294400,
    budget:{pictures:1850,corners:500,arrays:920,loading:1700,letters:280000,programs:190},
  },
  mac:{
    kind:'mac',own:'Mac',presets:Infinity,memory:8,canvas:power=>power<.6?0:min(8300000,max(3000000,5e6*power)),low,floor:.42,steady:.21,frugal:false,
    halves:false,blocks:false,darkroom:10,waiting:Infinity,helper:true,prefetch:true,sharp:true,shadows,mirror:240,ice:1024,rain,scarto:1,leave:Infinity,photo:8294400,
    budget:{pictures:2150,corners:580,arrays:680,loading:1900,letters:104621,programs:165},
  },
  // (an iPhone 13 has a power of about .28: 30 pictures a second with .7 million points of scene on a canvas of 1.3; from an iPhone 15 Pro on, about .5, it is 60)
  phone:{
    kind:'phone',own:'',presets:2,memory:4,canvas:power=>min(2600000,max(1300000,2.6e6*power)),low:()=>[1,1200000],floor:.34,steady:.42,frugal:true,
    halves:true,blocks:true,darkroom:2,waiting:24*mb,helper:false,prefetch:false,sharp:false,shadows:power=>power>.5?[1280,2048,1536]:shadows(power),mirror:0,ice:512,rain,scarto:2,leave:150,photo:2073600,
    budget:{pictures:330,corners:240,arrays:500,loading:920,letters:104621,programs:155},
  },
}
// A thumb for a pointer and a screen no larger than a tablet's.
export const handheld=(coarse,width,height)=>!!coarse&&min(width,height)>0&&min(width,height)<=1100
