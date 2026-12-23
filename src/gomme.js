// Gomme • the tyre and what it stands on, for the four-wheel model (telaio.js).
//
// The force: Magic Formula (Pacejka) with one normalised slip for both directions, the "similarity" form of combined slip (Pacejka, Tire and Vehicle Dynamics, ch. 4).
//   sx = ck N kappa/(mux N)   sy = cs N alpha/(muy N)   s = |(sx,sy)|
//   F  = mu N sin(C atan(B s - E (B s - atan B s)))    pointing along (sx,sy), B = 1/C so that the slope at zero is the slip stiffness
// With C = 1.45, E = -0.5 the peak lies at s = 2.3 (7 to 9 degrees or 11 to 13 % on dry asphalt, less where it is slippery) and a tyre that slides
// altogether keeps about 0.76 of it, as measured on road tyres (0.7 to 0.85). Loose ground has no peak to fall from: C goes towards 1.15.
import {clamp,mix,smooth} from './route.js'
import {vetture} from './vetture.js'
const {abs,atan,exp,max,min,sin}=Math

export const PEAK=2.3,E=-.5
export const curva=(s,C=1.45)=>{const b=s/C;return sin(C*atan(b-E*(b-atan(b))))}
// The slip that gives a share y of the friction, the other way round (within 6 % up to the peak).
export const inversa=y=>{const a=min(1,abs(y)),q=a*a,p=q*q;return y<0?-a*(1+1.3*p*p):a*(1+1.3*p*p)}

// Friction against dry asphalt = 1. Published ranges for road tyres, from memory (Pacejka; Gillespie; Wallingford and others in NTSB and TRB reports on wet and winter
// roads), peak values; what is marked (e) is an estimate for a case nobody publishes.
//   wet asphalt without standing water .75 to .85, falling with speed · standing water some mm deep .5 to .6, floating .05 to .15 above 80 to 100 km/h
//   winter tyres: salted wheel track .4 to .55 (e), slush between .3 to .4, packed snow .25 to .35, ice film .1 to .2 · wet leaves .4 to .5 · wet paint .5 to .7
//   (on snow they all stand on winter tyres, so the good summer tyres of a sports car do not count there; vetture.js says whose are better: snow, rain)
//   gravel .55 to .65 · dry grass .45 to .55, wet .3 to .4
export const fondi={wet:.15,speed:.0011,rain:.045,paint:.1,edge:.1,leaves:.24,film:.05,filmSpeed:.15,float:.1,track:.43,slush:.34,berm:.29,deck:.33,gravel:.62,soak:.14,loose:.12,white:.3}

// One wheel: writes w.grip (friction, dry asphalt = 1), w.stiff (share of the slip stiffness), w.shape (C), w.skim (how far it floats).
// lane: distance from the middle in the measure of the 14 m strip; verge 0..1 beside the asphalt; loose: how deep the ground there; bear: load / load at rest.
export function suolo(s,w,lane,verge,loose,speed,bear,deck){
  const f=fondi,dry=1-s.lamps*.64,wet=s.wetness*dry,rain=s.rain||0,t=s.tune,V=vetture[s.carId]
  let mu=1,stiff=1,C=V.shape??1.45,skim=0
  if(wet>0){
    mu-=(wet*(f.wet+f.speed*speed+f.paint*w.paint)+f.rain*rain)*(V.rain??1)
    if(w.film>0){
      mu-=w.film*(f.film+f.filmSpeed*smooth(8,38,speed))
      // Water that finds no way out in time lifts the tread: deeper, faster, a light load or little pressure, all the sooner.
      if(w.film>.3){skim=smooth(.32,.95,w.film)*smooth(23,43,speed+6*(1-clamp(bear,.4,1.6))+5*(1-w.pressure));mu=mix(mu,f.float,.88*skim);stiff-=.6*skim}
    }
  }
  if(w.shoulder)mu-=w.shoulder*(f.edge+f.leaves*wet)
  if(t)mu*=mix(t.dry??1,t.wet??1,min(1,wet))
  const snow=(s.snow||0)*(1-s.lamps)
  if(snow>0){
    const rut=exp(-(((abs(lane-1.97)-.82)/.33)**2)),k=mix(mix(f.slush,mix(f.track,f.deck,deck),rut),f.berm,w.shoulder)*(t?.snow??1)*(V.snow??1)
    mu=mix(mu,k*(1.12/V.mu[1])**.8,snow);stiff=mix(stiff,.62+.18*rut,snow);C=mix(C,1.28,snow)
  }
  if(verge>0){const g=mix(f.gravel-f.soak*wet-f.loose*loose,f.white,snow);mu=mix(mu,g,verge);stiff=mix(stiff,.5,verge);C=mix(C,1.15,verge)}
  mu-=.036*w.stud*wet
  w.skim=skim;w.grip=max(.06,mu*(t?.grip??1));w.stiff=stiff;w.shape=C
}
// What a car can hold sideways on the road ahead, m/s², on plain asphalt in its lane and in this weather: for those who plan their speed (traffic.js, brio.js).
const prova={paint:0,film:0,shoulder:0,stud:0,pressure:1}
export function presa(s,speed=25){
  prova.film=.12*s.wetness+.1*(s.rain||0)
  suolo(s,prova,1.2,0,0,speed,1,0)
  return 9.81*vetture[s.carId].mu[0]*prova.grip
}
