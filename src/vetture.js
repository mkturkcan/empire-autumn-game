// Vetture • the six cars as machines, for the four-wheel model (telaio.js). Dimensions, weights, power and the speed at the redline in every gear are those of
// setup (chassis.js) and lineup (motor.js); here is what the older model did not need. Nothing was looked up for this table: the values are typical ones for the
// kind of car named, known from textbooks (Milliken, Race Car Vehicle Dynamics; Gillespie, Fundamentals of Vehicle Dynamics; Pacejka, Tire and Vehicle Dynamics)
// and from data sheets; (e) marks an estimate of ours. tools/banco-guida.mjs holds the results against road tests of such cars.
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
// cda, lift drag and lift area in m², lift front and rear, below 0 it presses down · wheel kg m² of a wheel with tyre and disc
export const vetture=[
  {kind:'911 Carrera GTS / Turbo',
    torque:[[900,260],[1500,430],[2100,565],[5200,580],[6000,592],[6500,560],[7200,480],[7850,415]],flywheel:.17,drag:[24,78],launch:3700,bite:.95,turbo:[.42,2500,.24],loss:.16,
    split:.34,centre:[60,.35],frontLock:[15,.05],rearLock:[60,.38],
    hz:[1.75,1.95],lean:1.75,stiff:.56,damp:[.36,.62],stop:.04,rc:[.05,.09],anti:[.28,.35],unsprung:[42,48],tyre:265000,roll:.31,pitch:1.42,
    mu:[1.2,1.21],cs:[15.5,21.5],ck:[23,25],fade:.085,cda:.64,lift:[.05,.02],wheel:[1.25,1.5]},
  {kind:'Huracan, rear-wheel drive',
    torque:[[1000,330],[2500,440],[4000,520],[6000,592],[7000,606],[8000,596],[8500,578],[8850,540]],flywheel:.13,drag:[26,92],launch:4300,bite:1.1,turbo:null,loss:.155,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[80,.42],
    hz:[2.1,2.3],lean:1.3,stiff:.5,damp:[.38,.66],stop:.034,rc:[.03,.06],anti:[.25,.3],unsprung:[40,46],tyre:280000,roll:.29,pitch:1.4,
    mu:[1.29,1.31],cs:[17,22.5],ck:[25,27],fade:.08,cda:.76,lift:[-.16,-.3],wheel:[1.2,1.5]},
  {kind:'288 GTO, Esprit Turbo, GNX',
    torque:[[900,150],[2000,215],[3000,330],[3800,440],[5000,452],[6000,412],[6800,378],[7440,315]],flywheel:.2,drag:[20,62],launch:4100,bite:1,turbo:[.45,3500,.5],loss:.155,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[40,.25],
    hz:[1.4,1.55],lean:3.1,stiff:.55,damp:[.27,.48],stop:.045,rc:[.05,.1],anti:[.15,.2],unsprung:[36,42],tyre:205000,roll:.34,pitch:1.4,
    mu:[.98,.97],cs:[11.5,14.5],ck:[17,18],fade:.09,cda:.66,lift:[.12,.06],wheel:[.9,1.15]},
  {kind:'Mustang GT',
    torque:[[900,330],[2000,450],[3500,525],[4900,565],[6000,538],[6600,520],[7000,488]],flywheel:.2,drag:[28,84],launch:3000,bite:1.1,turbo:null,loss:.16,
    split:0,centre:[0,0],frontLock:[0,0],rearLock:[60,.32],
    hz:[1.45,1.6],lean:2.7,stiff:.57,damp:[.3,.54],stop:.045,rc:[.05,.1],anti:[.2,.3],unsprung:[46,50],tyre:255000,roll:.34,pitch:1.55,
    mu:[1.06,1.12],cs:[13.5,17.5],ck:[21,22],fade:.09,cda:.8,lift:[.08,.05],wheel:[1.4,1.6]},
  {kind:'F-150 Raptor, Ram TRX',
    torque:[[700,520],[1500,760],[2200,905],[4000,915],[5000,810],[5500,735],[6000,640]],flywheel:.28,drag:[36,96],launch:2200,bite:.8,turbo:[.4,2100,.25],loss:.19,
    split:.4,centre:[120,.4],frontLock:[20,.05],rearLock:[120,.3],
    hz:[1.3,1.5],lean:4.4,stiff:.6,damp:[.26,.46],stop:.06,rc:[.09,.2],anti:[.15,.15],unsprung:[72,92],tyre:300000,roll:.46,pitch:2.1,
    mu:[.83,.89],cs:[8.8,11],ck:[14.5,15.5],fade:.075,cda:1.75,lift:[.12,.1],wheel:[3.6,3.8]},
  {kind:'Grand Cherokee SRT, Range Rover Sport SVR',
    torque:[[800,430],[2000,585],[3500,645],[4500,640],[5500,592],[6000,562],[6400,520]],flywheel:.24,drag:[32,88],launch:2400,bite:.95,turbo:null,loss:.175,
    split:.4,centre:[100,.4],frontLock:[20,.05],rearLock:[90,.35],
    hz:[1.4,1.55],lean:3.4,stiff:.58,damp:[.3,.52],stop:.052,rc:[.07,.13],anti:[.2,.25],unsprung:[58,62],tyre:300000,roll:.4,pitch:1.85,
    mu:[1,1.05],cs:[12.2,15.5],ck:[19,20],fade:.08,cda:1.12,lift:[.1,.08],wheel:[2.1,2.3]}
]
