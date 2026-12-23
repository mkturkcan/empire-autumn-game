// Vetture • the cars as machines, for the four-wheel model (telaio.js). Dimensions, weights, power and the speed at the redline in every gear are those of
// setup (chassis.js) and lineup (motor.js); here is what the older model did not need. The values are typical ones for the kind of car named, from
// memory of textbooks (Milliken, Race Car Vehicle Dynamics; Gillespie, Fundamentals of Vehicle Dynamics; Pacejka, Tire and Vehicle Dynamics) and data sheets; (e) marks
// an estimate of ours. Then the cars were held against published road tests of such cars and eight of them corrected: node tools/figure.mjs compare.
//
// kind     the real cars it is meant to feel like
// torque   [rpm, N m] at full throttle, at the crank
// flywheel kg m² of everything that turns with the crank (e) · drag N m of the closed engine at idle and at the redline: engine braking
// launch   rpm at which the clutch takes most when setting off · bite: how much that is, share of the highest torque (e)
// turbo    share of the torque that hangs on the pressure, rpm where the pressure is there, seconds it takes
// loss     share of the power lost between crank and wheel (rear drive 15 %, all-wheel 16 to 19 %, tyres included)
// split    front share of the drive torque · centre, front, rear: how far a differential locks: [N m always, share of the torque passing]
// hz       ride frequency front, rear · lean degrees of roll at 1 g · stiff front share of the roll stiffness: more of it, more understeer
// damp     share of critical damping in bump and rebound · stop travel in m before the rubber
// rc       roll centre heights front, rear · anti share of dive, lift and squat that the links carry
// unsprung kg at each wheel front, rear · tyre N/m of the tyre upright · roll, pitch: radius of gyration squared in m²
// mu       friction on dry asphalt at rest load, sideways and lengthwise · cs, ck slip stiffness per unit of load, 1/rad and per unit of slip, front, rear
//          (cs with the give of bushes and steering in it) · fade loss of friction per extra rest load (0.06 to 0.14)
// tail     friction of the rear tyres against the front ones: the balance at the limit. The nose must run wide first, but only just, or lifting off does nothing (e)
// brake    only the heavy ones, whose drums do not reach what the tyres could hold: most they give in g, and how fast the air fills the cylinders (20 is a pedal in oil)
// quiet    only the heavy ones: how much of its grip a key asks for and how fast, against a car: a high load wants a calm hand (e)
// hand     how fast its steering answers a key (1) · raw: how much its helps let pass, 0 .. 1: the old ones never had any, some of today like to play (e)
// snow     its winter grip against what is usual · rain: how much of what rain takes from a tyre it loses (1) (e)
// shape    how it lets go: C of the tyre formula, 1.45 usual, 1.6 holds and then falls off, 1.28 gives way early and slowly · sing: from which share of the grip
//          the tyres are heard and how loud (e) · slosh: share of the weight that is water in a tank
// cda, lift drag and lift area in m², lift front and rear, below 0 it presses down · wheel kg m² of a wheel with tyre and disc
export const vetture=[
  {kind:'911 Carrera GTS / Turbo',
    torque:[[900,260],[1500,430],[2100,565],[5200,580],[6000,592],[6500,560],[7200,480],[7850,415]],flywheel:.17,drag:[24,78],launch:3700,bite:.7,turbo:[.42,2500,.3],loss:.165,
    split:.34,centre:[45,.28],frontLock:[15,.05],rearLock:[45,.32],
    hz:[1.65,1.85],lean:2.15,stiff:.56,damp:[.36,.62],stop:.044,rc:[.05,.09],anti:[.16,.25],unsprung:[42,48],tyre:265000,roll:.31,pitch:1.42,
    hand:1.15,rain:.95,shape:1.5,raw:.15,sing:[.82,.4],tail:.95,mu:[1.26,1.23],cs:[15.5,21.5],ck:[23,25],fade:.085,cda:.64,lift:[.05,.02],wheel:[1.25,1.5]},
  {kind:'Huracan, rear-wheel drive',
    torque:[[1000,330],[2500,440],[4000,520],[6000,592],[7000,606],[8000,596],[8500,578],[8850,540]],flywheel:.13,drag:[32,112],launch:4300,bite:1.05,turbo:null,loss:.17,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[40,.3],
    hz:[1.85,2.05],lean:1.75,stiff:.5,damp:[.38,.66],stop:.04,rc:[.03,.06],anti:[.08,.14],unsprung:[40,46],tyre:280000,roll:.29,pitch:1.4,
    hand:1.3,snow:.92,rain:1.08,shape:1.55,raw:.25,sing:[.84,.42],tail:.96,mu:[1.31,1.36],cs:[17,22.5],ck:[25,27],fade:.08,cda:.76,lift:[-.16,-.3],wheel:[1.2,1.5]},
  {kind:'288 GTO, Esprit Turbo, GNX',
    torque:[[900,150],[2000,215],[3000,330],[3800,440],[5000,452],[6000,412],[6800,378],[7440,315]],flywheel:.2,drag:[20,62],launch:3900,bite:.72,turbo:[.45,3700,.7],loss:.165,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[30,.22],
    hz:[1.4,1.55],lean:3.1,stiff:.55,damp:[.27,.48],stop:.045,rc:[.05,.1],anti:[.15,.2],unsprung:[36,42],tyre:205000,roll:.34,pitch:1.4,
    hand:.9,snow:.97,rain:1.1,shape:1.38,raw:.2,sing:[.64,.5],tail:.99,mu:[.98,.92],cs:[11.5,14.5],ck:[17,18],fade:.09,cda:.66,lift:[.12,.06],wheel:[.9,1.15]},
  {kind:'Mustang GT',
    torque:[[900,330],[2000,450],[3500,525],[4900,565],[6000,538],[6600,520],[7000,488]],flywheel:.2,drag:[34,108],launch:3000,bite:1.1,turbo:null,loss:.16,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[40,.25],
    hz:[1.45,1.6],lean:2.7,stiff:.57,damp:[.3,.54],stop:.045,rc:[.05,.1],anti:[.2,.3],unsprung:[46,50],tyre:255000,roll:.34,pitch:1.55,
    hand:.95,snow:.93,rain:1.05,shape:1.42,raw:.4,sing:[.7,.46],tail:.985,mu:[1.06,1.17],cs:[13.5,17.5],ck:[21,22],fade:.09,cda:.8,lift:[.08,.05],wheel:[1.4,1.6]},
  {kind:'F-150 Raptor, Ram TRX',
    torque:[[700,520],[1500,760],[2200,905],[4000,915],[5000,810],[5500,735],[6000,640]],flywheel:.28,drag:[36,96],launch:2200,bite:.42,turbo:[.4,2300,.5],loss:.215,
    split:.4,centre:[120,.4],frontLock:[20,.05],rearLock:[120,.3],
    hz:[1.3,1.5],lean:4.4,stiff:.6,damp:[.26,.46],stop:.06,rc:[.09,.2],anti:[.15,.15],unsprung:[72,92],tyre:300000,roll:.46,pitch:2.1,
    hand:.88,snow:1.12,shape:1.34,sing:[.6,.42],tail:.98,mu:[.83,.89],cs:[8.8,11],ck:[14.5,15.5],fade:.075,cda:1.75,lift:[.12,.1],wheel:[3.6,3.8]},
  {kind:'Grand Cherokee SRT, Range Rover Sport SVR',
    torque:[[800,430],[2000,585],[3500,645],[4500,640],[5500,592],[6000,562],[6400,520]],flywheel:.24,drag:[38,120],launch:2400,bite:.75,turbo:null,loss:.19,
    split:.4,centre:[100,.4],frontLock:[20,.05],rearLock:[90,.35],
    hz:[1.4,1.55],lean:3.4,stiff:.58,damp:[.3,.52],stop:.052,rc:[.07,.13],anti:[.2,.25],unsprung:[58,62],tyre:300000,roll:.4,pitch:1.85,
    hand:.9,snow:1.03,shape:1.4,sing:[.68,.44],tail:.985,mu:[1,1.05],cs:[12.2,15.5],ck:[19,20],fade:.08,cda:1.12,lift:[.1,.08],wheel:[2.1,2.3]},
  {kind:'Charger Pursuit, all-wheel drive, with a push bar and lamps on the roof',
    torque:[[800,330],[2000,430],[3000,490],[4200,529],[5200,505],[5800,452],[6200,410]],flywheel:.21,drag:[34,104],launch:2600,bite:.55,turbo:null,loss:.225,
    split:.38,centre:[60,.35],frontLock:[10,.03],rearLock:[40,.28],
    hz:[1.5,1.65],lean:2.9,stiff:.58,damp:[.31,.55],stop:.046,rc:[.06,.11],anti:[.2,.28],unsprung:[49,53],tyre:265000,roll:.36,pitch:1.72,
    hand:.95,snow:1.12,rain:.9,shape:1.42,sing:[.68,.46],tail:.985,mu:[1,1.06],cs:[12.6,16.4],ck:[20,21],fade:.088,cda:.98,lift:[.09,.06],wheel:[1.5,1.6]},
  {kind:'GR Yaris, Lancer Evolution, Impreza STI',
    torque:[[900,130],[1800,235],[2500,350],[3000,400],[4500,406],[5500,386],[6500,328],[7200,272]],flywheel:.11,drag:[16,58],launch:4200,bite:.45,turbo:[.5,3100,.52],loss:.24,
    split:.48,centre:[70,.45],frontLock:[25,.2],rearLock:[45,.35],
    hz:[1.75,1.9],lean:2.2,stiff:.53,damp:[.34,.6],stop:.05,rc:[.06,.1],anti:[.22,.26],unsprung:[38,38],tyre:235000,roll:.29,pitch:1.26,
    hand:1.25,snow:1.2,rain:.85,shape:1.36,raw:.3,sing:[.72,.42],tail:.99,mu:[1.12,1.15],cs:[14.2,18.4],ck:[22,23],fade:.085,cda:.72,lift:[.05,-.03],wheel:[1.05,1.1]},
  {kind:'Model S Plaid, Taycan Turbo', // one gear, a motor on each axle; the closed engine is the brake that gives the energy back
    torque:[[0,1160],[4660,1160],[5300,1020],[7000,772],[9000,601],[11000,492],[13000,416],[16000,338]],flywheel:.07,drag:[30,330],launch:1400,bite:1.1,turbo:null,loss:.09,
    split:.41,centre:[0,0],frontLock:[0,.12],rearLock:[0,.25],
    hz:[1.6,1.75],lean:1.9,stiff:.55,damp:[.36,.62],stop:.042,rc:[.05,.09],anti:[.25,.35],unsprung:[52,54],tyre:300000,roll:.3,pitch:1.62,
    hand:1.05,snow:.97,sing:[.76,.36],tail:.97,mu:[1.11,1.2],cs:[15,20],ck:[23,24],fade:.09,cda:.56,lift:[.04,.02],wheel:[1.8,1.9]},
  {kind:'Mustang Boss 429, Chevelle SS 454: a live axle on leaf springs',
    torque:[[700,400],[1500,500],[2500,582],[3400,610],[4500,574],[5200,514],[5600,450]],flywheel:.31,drag:[44,118],launch:2300,bite:1,turbo:null,loss:.19,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[35,.22],
    hz:[1.1,1.22],lean:5.8,stiff:.6,damp:[.17,.29],stop:.06,rc:[.05,.22],anti:[.06,.14],unsprung:[46,76],tyre:215000,roll:.36,pitch:1.55,
    hand:.76,snow:.93,rain:1.15,shape:1.28,raw:0,sing:[.56,.58],tail:.985,mu:[.85,.83],cs:[9.4,11.8],ck:[14,14.5],fade:.1,cda:.92,lift:[.18,.12],wheel:[1.2,1.3]},
  {kind:'Bronco Raptor, Wrangler Rubicon',
    torque:[[800,300],[1700,462],[2500,552],[3500,558],[4500,492],[5600,400],[6200,330]],flywheel:.2,drag:[28,90],launch:2300,bite:.5,turbo:[.38,2200,.4],loss:.24,
    split:.44,centre:[150,.45],frontLock:[40,.15],rearLock:[140,.4],
    hz:[1.25,1.4],lean:5.2,stiff:.58,damp:[.27,.47],stop:.072,rc:[.1,.21],anti:[.12,.15],unsprung:[66,80],tyre:250000,roll:.44,pitch:1.56,
    hand:.88,snow:1.2,rain:.95,shape:1.32,sing:[.58,.36],tail:.985,mu:[.81,.86],cs:[8.8,11],ck:[13.8,14.8],fade:.08,cda:1.5,lift:[.12,.1],wheel:[3.2,3.3]},
  {kind:'plow truck, two axles, all of them driven, sand on the bed',
    torque:[[500,850],[1000,1350],[1200,1500],[1500,1482],[1800,1322],[2100,1186],[2300,1030],[2400,900]],flywheel:2.2,drag:[130,460],launch:1150,bite:.95,turbo:[.35,1200,.6],loss:.18,
    split:.4,centre:[900,.5],frontLock:[0,0],rearLock:[300,.35],
    hz:[1.6,1.85],lean:4.6,stiff:.42,damp:[.26,.44],stop:.07,rc:[.35,.6],anti:[.1,.1],unsprung:[330,560],tyre:1000000,roll:1,pitch:5.6,
    snow:1.4,rain:.9,shape:1.3,sing:[.7,.3],tail:.985,quiet:.55,brake:[.54,5.5],mu:[.66,.68],cs:[6.3,8],ck:[10,10.6],fade:.07,cda:5.4,lift:[0,0],wheel:[14,26]},
  {kind:'school bus with its engine in front',
    torque:[[500,620],[1000,1020],[1300,1085],[1600,1065],[2000,990],[2200,970],[2400,850],[2600,700]],flywheel:1.8,drag:[95,350],launch:1200,bite:.9,turbo:[.35,1300,.6],loss:.17,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[80,.12],
    hz:[1.3,1.5],lean:8,stiff:.4,damp:[.22,.36],stop:.07,rc:[.3,.55],anti:[.08,.1],unsprung:[300,520],tyre:850000,roll:.95,pitch:9.2,
    snow:1.06,shape:1.3,sing:[.6,.4],tail:.985,quiet:.55,brake:[.57,6.5],mu:[.64,.66],cs:[6.1,7.8],ck:[10,10.5],fade:.07,cda:5,lift:[0,0],wheel:[13,24]},
  {kind:'half-ton pickup of 1950 (Chevrolet 3100, Ford F-1): two live axles on leaf springs, drums, tall narrow tyres',
    torque:[[450,150],[900,214],[1400,240],[2000,236],[2600,222],[3300,197],[3800,158]],flywheel:.42,drag:[22,58],launch:1300,bite:1,turbo:null,loss:.19,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[20,.06],
    hz:[1.12,1.3],lean:6.4,stiff:.5,damp:[.12,.19],stop:.065,rc:[.24,.3],anti:[.05,.12],unsprung:[62,74],tyre:205000,roll:.42,pitch:1.75,
    hand:.7,snow:1.1,rain:.92,shape:1.26,raw:.4,sing:[.5,.5],tail:.985,brake:[.66,12],mu:[.74,.75],cs:[7.4,9.4],ck:[12,12.6],fade:.09,cda:1.45,lift:[.14,.1],wheel:[1.8,2]},
  {kind:'pumper of the fifties, 750 gallons a minute, full tank',
    torque:[[450,310],[900,425],[1400,460],[2000,446],[2600,402],[3000,366],[3400,300]],flywheel:.9,drag:[48,130],launch:1300,bite:1,turbo:null,loss:.18,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[60,.08],
    hz:[1.45,1.7],lean:4.8,stiff:.42,damp:[.24,.4],stop:.07,rc:[.32,.5],anti:[.08,.1],unsprung:[190,330],tyre:620000,roll:.8,pitch:4.2,
    snow:1.06,shape:1.3,slosh:.38,sing:[.6,.4],tail:.985,quiet:.45,brake:[.56,7],mu:[.66,.68],cs:[6.4,8.2],ck:[10,10.6],fade:.07,cda:4.2,lift:[0,0],wheel:[8,15]},
  {kind:'McLaren F1, GMA T.50, Valkyrie: twelve cylinders behind the driver, no turbo, no driven front wheels',
    torque:[[900,420],[2500,610],[4000,742],[5500,832],[6500,872],[7500,868],[8500,846],[9000,790]],flywheel:.12,drag:[42,150],launch:4500,bite:1,turbo:null,loss:.15,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[60,.38],
    hz:[2.1,2.35],lean:1,stiff:.52,damp:[.42,.72],stop:.036,rc:[.03,.05],anti:[.1,.18],unsprung:[37,42],tyre:290000,roll:.27,pitch:1.3,
    hand:1.35,snow:.88,rain:1.15,shape:1.6,raw:.3,sing:[.9,.5],tail:.955,mu:[1.42,1.43],cs:[19.5,26],ck:[28,31],fade:.075,cda:.8,lift:[-.34,-.62],wheel:[1.15,1.5]},
  {kind:'Boxster GTS, Z4 M40i, Supra: open, engine in front, a light nose',
    torque:[[900,190],[1700,400],[2200,430],[4800,432],[5600,426],[6200,384],[7000,318],[7400,270]],flywheel:.13,drag:[20,64],launch:3400,bite:.85,turbo:[.42,2000,.28],loss:.155,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[30,.25],
    hz:[1.6,1.75],lean:2.5,stiff:.56,damp:[.32,.56],stop:.045,rc:[.05,.1],anti:[.18,.26],unsprung:[38,40],tyre:235000,roll:.28,pitch:1.25,
    hand:1.25,snow:.96,raw:.35,sing:[.76,.42],tail:.965,mu:[1.13,1.21],cs:[14.4,19],ck:[22,23.5],fade:.088,cda:.7,lift:[.08,.06],wheel:[1,1.1]},
  {kind:'Model 3, Ioniq 6: electric sedan with its motor at the rear axle, half a ton of battery under the floor',
    torque:[[0,420],[5700,420],[7000,341],[9000,265],[11000,217],[13000,184],[15000,159],[17000,140]],flywheel:.05,drag:[22,150],launch:1400,bite:.85,turbo:null,loss:.09,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[0,.12],
    hz:[1.55,1.7],lean:2.4,stiff:.56,damp:[.33,.57],stop:.044,rc:[.05,.09],anti:[.22,.32],unsprung:[46,50],tyre:262000,roll:.31,pitch:1.55,
    snow:.98,sing:[.74,.34],tail:.965,mu:[.95,1],cs:[13.2,17.4],ck:[20.5,21.5],fade:.09,cda:.51,lift:[.04,.02],wheel:[1.35,1.45]},
  {kind:'Cybertruck, Rivian R1T: three tons, two motors, air springs, steering by wire',
    torque:[[0,870],[4900,870],[6500,661],[8500,506],[10500,409],[12500,344],[15000,286]],flywheel:.09,drag:[36,250],launch:1200,bite:1,turbo:null,loss:.1,
    split:.42,centre:[0,0],frontLock:[0,.1],rearLock:[0,.25],
    hz:[1.4,1.55],lean:3.2,stiff:.54,damp:[.32,.55],stop:.06,rc:[.07,.13],anti:[.2,.28],unsprung:[82,86],tyre:360000,roll:.44,pitch:2.15,
    hand:1.15,snow:1.08,shape:1.38,sing:[.64,.36],tail:.975,mu:[.87,.91],cs:[10,12.8],ck:[16,17],fade:.078,cda:1.1,lift:[.08,.06],wheel:[3.6,3.8]},
  {kind:'Model Y, Mach-E: electric crossover, two motors',
    torque:[[0,470],[5890,470],[7000,396],[9000,308],[11000,252],[13000,213],[15000,185],[17000,163]],flywheel:.06,drag:[24,170],launch:1400,bite:1,turbo:null,loss:.1,
    split:.42,centre:[0,0],frontLock:[0,.1],rearLock:[0,.15],
    hz:[1.6,1.75],lean:2.8,stiff:.56,damp:[.32,.56],stop:.048,rc:[.06,.1],anti:[.22,.3],unsprung:[50,53],tyre:275000,roll:.35,pitch:1.6,
    sing:[.72,.36],tail:.97,mu:[.99,1.02],cs:[12.4,16.2],ck:[19.5,20.5],fade:.088,cda:.62,lift:[.05,.03],wheel:[1.6,1.7]},
  {kind:'RAV4, CR-V, Forester: compact SUV, a plain four, clutch to the rear axle',
    torque:[[800,150],[1500,195],[2500,222],[3600,238],[5000,247],[6000,236],[6600,219]],flywheel:.16,drag:[20,62],launch:2000,bite:.7,turbo:null,loss:.215,
    split:.6,centre:[60,.3],frontLock:[10,.03],rearLock:[10,.04],
    hz:[1.35,1.5],lean:4,stiff:.6,damp:[.27,.47],stop:.055,rc:[.07,.14],anti:[.2,.26],unsprung:[44,44],tyre:240000,roll:.4,pitch:1.55,
    hand:.85,snow:1.08,shape:1.38,sing:[.58,.5],tail:.985,mu:[.92,1.03],cs:[10.6,13.4],ck:[17,18],fade:.085,cda:.89,lift:[.1,.08],wheel:[1.3,1.35]},
  {kind:'Silverado 2500, F-250: big V8, leaf springs that wait for a load',
    torque:[[700,430],[1500,540],[2500,598],[4000,628],[4800,604],[5200,552],[5600,490]],flywheel:.3,drag:[46,130],launch:1900,bite:.66,turbo:null,loss:.245,
    split:.4,centre:[120,.4],frontLock:[10,.03],rearLock:[90,.25],
    hz:[1.35,1.65],lean:4.6,stiff:.57,damp:[.26,.44],stop:.065,rc:[.1,.22],anti:[.1,.12],unsprung:[84,108],tyre:330000,roll:.5,pitch:2.35,
    hand:.82,snow:1.06,shape:1.32,raw:.15,sing:[.58,.42],tail:.985,mu:[.79,.9],cs:[8.3,10.4],ck:[13.4,14.2],fade:.075,cda:1.55,lift:[.12,.1],wheel:[3.7,3.9]},
  {kind:'Outback XT, V60 Cross Country: turbo flat four lying low, all four wheels, long springs',
    torque:[[800,170],[1500,290],[2000,372],[4800,376],[5600,331],[6100,285]],flywheel:.15,drag:[20,58],launch:2200,bite:.72,turbo:[.42,1900,.32],loss:.215,
    split:.45,centre:[70,.35],frontLock:[10,.03],rearLock:[10,.05],
    hz:[1.3,1.45],lean:4,stiff:.58,damp:[.26,.46],stop:.06,rc:[.06,.12],anti:[.2,.25],unsprung:[42,43],tyre:235000,roll:.37,pitch:1.62,
    hand:.9,snow:1.2,rain:.88,shape:1.38,sing:[.6,.46],tail:.985,mu:[.9,.93],cs:[10.8,13.8],ck:[17.5,18.5],fade:.085,cda:.82,lift:[.1,.07],wheel:[1.2,1.25]},
  {kind:'Camry, Accord: a four in front, and the front wheels do everything',
    torque:[[800,215],[1500,262],[2500,285],[3600,294],[5000,291],[6000,267],[6600,238]],flywheel:.15,drag:[18,58],launch:1900,bite:.6,turbo:null,loss:.17,
    split:1,centre:[0,0],frontLock:[10,.05],rearLock:[0,0],
    hz:[1.3,1.42],lean:3.5,stiff:.6,damp:[.28,.48],stop:.05,rc:[.06,.11],anti:[.22,.24],unsprung:[42,38],tyre:230000,roll:.34,pitch:1.62,
    hand:.92,shape:1.4,sing:[.6,.5],tail:.99,mu:[.93,.96],cs:[11.4,14.6],ck:[18,19],fade:.088,cda:.62,lift:[.07,.05],wheel:[1.1,1.15]},
  {kind:'M3 Competition, Giulia Quadrifoglio: a straight six with two turbines, rear drive',
    torque:[[900,220],[1700,425],[2650,550],[4500,553],[6100,548],[6600,512],[7200,458]],flywheel:.15,drag:[24,78],launch:3100,bite:1,turbo:[.5,2200,.22],loss:.145,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[45,.28],
    hz:[1.55,1.72],lean:2.6,stiff:.57,damp:[.31,.55],stop:.045,rc:[.05,.1],anti:[.2,.28],unsprung:[42,45],tyre:250000,roll:.33,pitch:1.58,
    hand:1.05,snow:.94,shape:1.42,raw:.35,sing:[.72,.44],tail:.99,mu:[1.12,1.26],cs:[14,18],ck:[21.5,23],fade:.09,cda:.72,lift:[.07,.04],wheel:[1.3,1.45]}
]
