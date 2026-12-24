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
//   rich      the light game with its full materials: leaves, bark, ground, rock, road, paint and glass as a strong machine shows them, grass of blades (leggero.js); false: the short programs
//   lavish    and with everything that costs memory or corners and hardly shows on a small screen: pictures at twice the side, a mirror sheet of the car …
//   world     what grows in the rich form (fidelity.js): how dense the wood is, metres to which trees have boughs, branches; loose stones; share of the verge; share of small plants
//   crowns    metres to which trees stand as boughs and leaves before their cards take over, and in snow (nature.js); brush: where the shrubs of the wood's edge go, from and to
//   woods     triangles all trees of a picture may take in one of their two passes: the least, what is expected of a chip of this power, the most (borsa.js)
//   ways      share of its way to which the detail of a near tree may be cut where many stand: with the fewest triangles, and how much more with the expected ones (cambio.js)
//   blades    [blades of grass to a square metre, metres from and to where they end, corners of them in a picture, cards to a square metre behind them] (lame.js, fili.js)
//   fine      share of all distances at which a tree goes over to simpler lists: the rows of the picture against those of a strong Mac (cambio.js)
//   sparse    what several reads would smooth is left to the mean of the last pictures: one size of grass tufts for each point (lieve.js)
//   litter    share of the single fallen leaves (foglie.js); feet: [trees with roots of their own, with plain ones] (radici.js)
//   stones    [places for loose stones, finest mesh first, triangles of them in a picture, of those in the river] (sassi.js)
//   presets   how many of the presets the player may choose from, Auto first; 2: the light game only
//   memory    gigabytes, where the browser does not say
//   canvas    points of the finished picture in the light game, however few the scene has; 0: as many as the scene (fidelity.js)
//   low       [share of the screen's side, points at most] for the scene of the light game
//   floor     the smallest scene while driving, as a share of the screen's side (driving-resolution.js)
//   steady    million points of the scene that must fit into a frame of 60, or a drive begins with a steady 30 (scelta.js)
//   frugal    Low means: 30 pictures a second and two thirds of the points, for the battery
//   halves    the atlases of far panoramas and buildings at half their side (surface-images.js), and the small one of the two opening films (prologo.js)
//   blocks    pictures lie on the card in blocks of 4 by 4 points (torchio.js)
//   unload    what has done its work is not kept in the page as well: lists of corners that are on the card (scarico.js), the files a road came in (deposito.js), what a piece of
//             road was made of (landscape.js), the old page when another one follows (commiato.js)
//   cellar    houses that wait for the car lie packed in the page (cantina.js); this costs a moment when they come near, and a computer has the room
//   cabin     the cockpit is there from the start; false: it comes when somebody wants to sit in it (strapuntino.js)
//   dents     the worker that bends sheet metal has everything ready from the start, and the bodies of the cars stay in the page (motor.js); false: it begins with the first blow (damage.js)
//   darkroom  picture workers at most (sviluppo.js); waiting: bytes of decoded pictures that may wait for the card before they pause (arrivi.js)
//   helper    a second worker lays out the landscape while the game loads (landscape.js)
//   prefetch  once the road is there, fetch what the others need (affina.js)
//   sharp     the atlases of the ground and the bark get the best filter the card has (renderer.js)
//   shadows   points across the three maps that roll along with the car: contact, main, wide (rullo.js)
//   mirror    lines at least of what the wet road mirrors in the light game
//   ice       points across the picture of the ice clouds in the light game (nubi.js)
//   rain      [drops in the air, places of the map of what lands, squared]; small: the light game but its rich form (rovescio.js)
//   maps      points across two small maps in the light game: where the clouds stand (nubi.js), the car's shadow on itself (sagoma.js)
//   grain     share of the side of every photographed surface in the light game (leggero.js, small)
//   houses    the houses near the road have sashes, rails and rafters; false: the plain form they have from afar (real-buildings.js)
//   ledges    how much farther apart than in the full game the trees on the big rock faces stand in the light one (strapiombo.js)
//   bodies    kinds of car that come with the start, those that are met most often; Infinity: all of them (fleet.js)
//   reach     share of the way ahead, behind and into the wood to which the light game builds its world (fidelity.js)
//   scarto    how much coarser the thinned meshes of cliffs and far land may be: what counts is their error in a picture of so many lines (fascio.js)
//   thin      a coarser level of those meshes is kept if it has fewer corners than this share of the one before (fascio.js): all levels together are a multiple of the finest
//   leave     metres past its reach at which the fine parts of a house give their room on the card back until they come near again (cambio.js); Infinity: never
//   photo     points of a picture in photo mode
//   budget    megabytes: pictures and corners on the card, arrays in the page, all of it while loading; the letters of the longest program, programs in all. What
//             the heaviest of the six roads took on December 23, 2026, and about a tenth more, as the tool weighs it: a PC with a picture of 1920 by 1080, a
//             Mac with 3456 by 2234, a phone with 2532 by 1170. 104,621 letters is the longest program known to have run on a Mac.
const shadows=(power,rich)=>rich?[4096,4096,2048]:power>=2?[2048,4096,2048]:power>.5?[1280,2560,1536]:[1280,1536,1024]
const low=power=>power<.6?[.74,1630000]:power<1.7?[.93,2200000]:[1,4100000]
const rain=small=>small?[52032,96]:[104000,128]
// The rich form of a strong Mac. (A PC gets it for tests only, ?lite=1&rich=1)
const strong={lavish:true,world:[.935,64,18.3,310,1.16,.4],crowns:[90,64],brush:[150,250],woods:power=>[1.2e6,min(4.5e6,max(2e6,1.25e6*(power||2.4))),4.5e6],ways:[.36,.24],
  blades:[4400,13,20,780e3,250],fine:1,sparse:false,litter:1,feet:[14,76],stones:[[1,560,2000,4000,11000],14e5,14e4]}
export const APPARECCHI={
  pc:{
    kind:'pc',own:'',rich:()=>false,...strong,presets:Infinity,memory:8,canvas:power=>power<.6?0:min(3700000,5e6*power),low,floor:.42,steady:.21,frugal:false,
    halves:false,blocks:false,unload:true,cellar:false,cabin:true,dents:true,darkroom:10,waiting:256*mb,helper:true,prefetch:true,sharp:true,shadows,mirror:240,ice:1024,rain,maps:[1024,1024],grain:1,houses:true,ledges:1,bodies:Infinity,reach:1,scarto:1,thin:.85,leave:Infinity,photo:8294400,
    budget:{pictures:1850,corners:500,arrays:920,loading:1700,letters:280000,programs:190},
  },
  mac:{
    kind:'mac',own:'Mac',rich:(power,memory)=>power>=2&&memory>=8,...strong,presets:Infinity,memory:8,canvas:power=>power<.6?0:min(8300000,max(3000000,5e6*power)),low,floor:.42,steady:.21,frugal:false,
    halves:false,blocks:false,unload:true,cellar:false,cabin:true,dents:true,darkroom:10,waiting:256*mb,helper:true,prefetch:true,sharp:true,shadows,mirror:240,ice:1024,rain,maps:[1024,1024],grain:1,houses:true,ledges:1,bodies:Infinity,reach:1,scarto:1,thin:.85,leave:Infinity,photo:8294400,
    budget:{pictures:2150,corners:580,arrays:680,loading:1900,letters:104621,programs:165},
  },
  // (an iPhone 13 has a power of about .28: 30 pictures a second with .7 million points of scene on a canvas of 1.3; from an iPhone 15 Pro on, about .5, it is 60)
  phone:{
    kind:'phone',own:'',rich:()=>true,lavish:false,world:[.8,48,14,170,1,.22],crowns:[42,32],brush:[60,100],woods:power=>[.15e6,min(.7e6,max(.26e6,.8e6*power)),1.1e6],ways:[.2,.16],
    blades:[1700,9,14,260e3,150],fine:.36,sparse:true,litter:.35,feet:[5,30],stones:[[1,24,120,500,1600],1.6e5,2e4],
    presets:2,memory:4,canvas:power=>min(2600000,max(1300000,2.6e6*power)),low:()=>[1,1200000],floor:.34,steady:.42,frugal:true,
    halves:true,blocks:true,unload:true,cellar:true,cabin:false,dents:false,darkroom:2,waiting:24*mb,helper:false,prefetch:false,sharp:false,shadows:power=>power>.5?[1280,2048,1536]:shadows(power),mirror:0,ice:512,rain,maps:[512,512],grain:1,houses:true,ledges:1.35,bodies:Infinity,reach:1,scarto:2,thin:.6,leave:150,photo:2073600,
    budget:{pictures:330,corners:240,arrays:500,loading:920,letters:104621,programs:155},
  },
}
// Smaller forms of a phone, for one whose browser has closed the game before (riserva.js): what differs from the column above. The first one keeps
// the rich materials with smaller pictures, fewer cars and a nearer end, the second gives them up, the last one is there to run at all.
// A Mac whose chip has no room for all of that (M1 to M5 without a Pro or Max behind it): the same materials, with numbers between those of a phone and of a strong Mac.
export const MEZZO={rich:power=>power>=.5,lavish:false,world:[.87,56,16,230,1.08,.3],crowns:[60,44],brush:[90,150],woods:power=>[.35e6,min(1.5e6,max(.5e6,.9e6*power)),2.2e6],ways:[.24,.18],
  blades:[3400,10,16,330e3,190],fine:.6,sparse:true,litter:.55,feet:[8,45],stones:[[1,90,420,1500,4200],4.5e5,5e4]}
export const FORME=[{},
  {canvas:()=>1200000,low:()=>[1,1000000],waiting:16*mb,grain:.75,bodies:9,reach:.9,photo:1500000},
  {rich:()=>false,canvas:()=>900000,low:()=>[1,700000],shadows:()=>[1024,1280,1024],waiting:8*mb,darkroom:1,grain:.5,houses:false,ledges:1.7,bodies:6,reach:.8,photo:1000000},
  {rich:()=>false,canvas:()=>600000,low:()=>[1,450000],shadows:()=>[768,1024,768],waiting:4*mb,darkroom:1,grain:.25,houses:false,ledges:2.2,bodies:3,reach:.6,photo:600000,maps:[256,256],ice:256},
]
// the first of them with the short programs (riserva.js, cede)
export const CORTA=FORME.findIndex(f=>f.rich)
// A thumb for a pointer and a screen no larger than a tablet's.
export const handheld=(coarse,width,height)=>!!coarse&&min(width,height)>0&&min(width,height)<=1100
