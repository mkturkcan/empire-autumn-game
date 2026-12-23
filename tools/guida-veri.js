// Published figures of real cars of the same kind, for comparison in the bench. Written down from memory of road tests in US magazines (Car and Driver, MotorTrend,
// Road & Track), rounded, as ranges over several tests of that kind of car: an orientation, no exact quotation. 0-60 and quarter mile with one foot of rollout.
// Wet, snow, slalom and step figures are estimates from the usual ratios (wet asphalt about 0.8 of dry friction, packed snow 0.2 to 0.35).
// Better than memory: road tests of comparable cars, looked up on December 23, 2026, after our cars had their values. Which real car stands beside which of ours was
// fixed before the first number was read, and so was the tolerance: 10 % on times, 8 % on brakes and grip. Every figure is the mean of the tests named; some of them
// were read in the magazine itself, some only as others quote them. Braking from 70 mph is counted as 60 with (60 / 70)². null: no test found; none at all for the
// plow, the school bus, the pickup of 1950 and the fire engine. Eight of our cars lay outside in one or two figures and were corrected. node tools/figure.mjs compare prints both.
// s60 s, 0 to 60 mph · quarter s · stop ft from 60 mph · g on a skidpad
export const prove={
  0:{like:'Porsche 911 Carrera 4 GTS',s60:2.7,quarter:10.73,stop:104,g:1.07,
    by:'Car and Driver 2022 and 2025, Edmunds 2025'},
  1:{like:'Lamborghini Huracan with rear drive, STO and Tecnica',s60:2.8,quarter:10.7,stop:97,g:1.14,
    by:'MotorWeek 2021, Edmunds, MotorTrend'},
  2:{like:'Ferrari 288 GTO',s60:5,quarter:13.6,stop:129,g:null,
    by:'Car and Driver, Road & Track; the brakes from a test copied in a forum without its name'},
  3:{like:'Ford Mustang GT of 2024',s60:4.44,quarter:12.57,stop:103,g:0.97,
    by:'Edmunds, Car and Driver, MotorTrend, Consumer Reports'},
  4:{like:'Ford F-150 Raptor and Ram TRX, the middle of the two',s60:4.8,quarter:13.34,stop:149,g:0.71,
    by:'MotorWeek 2022, Edmunds 2021, Car and Driver, Cars.com 2021, MotorTrend; brakes and grip of the Raptor only'},
  5:{like:'Jeep Grand Cherokee SRT',s60:4.5,quarter:13.1,stop:121,g:0.87,
    by:'Car and Driver 2014 and 2017'},
  6:{like:'Dodge Charger Pursuit with all-wheel drive',s60:5.81,quarter:null,stop:null,g:null,
    by:'Michigan State Police 2020'},
  7:{like:'Toyota GR Yaris; side grip of the GR Corolla',s60:5.02,quarter:13.4,stop:109,g:0.98,
    by:'Carwow 2020, WhichCar 2021, Autocar, Top Gear; MotorTrend 2022, Car and Driver 2024, Edmunds 2025'},
  8:{like:'Porsche Taycan Turbo S',s60:2.55,quarter:10.54,stop:107,g:1.03,
    by:'MotorWeek 2020, Car and Driver, MotorTrend, DragTimes'},
  9:{like:'Ford Mustang Boss 429',s60:7.1,quarter:13.7,stop:null,g:null,
    by:'Car Life and Hi Performance Cars, 1969'},
  10:{like:'Ford Bronco 2.7 V6',s60:6.4,quarter:15,stop:149,g:0.71,
    by:'Car and Driver 2021, Edmunds 2021, Consumer Reports 2025'},
  15:{like:'McLaren F1, with 618 hp no real match for 1,020',s60:3.2,quarter:11.1,stop:null,g:null,
    by:'Car and Driver 1994'},
  16:{like:'BMW Z4 M40i and Porsche 718 Boxster S, the middle of the two',s60:3.84,quarter:12.2,stop:107,g:1.02,
    by:'MotorWeek 2020, Car and Driver 2017, 2020 and 2023'},
  17:{like:'Tesla Model 3 Long Range with rear drive',s60:5.05,quarter:13.4,stop:129,g:0.84,
    by:'Consumer Reports 2018, Motor Trend 2017 and 2018'},
  18:{like:'Tesla Cybertruck with two motors',s60:4,quarter:12.4,stop:null,g:0.75,
    by:'Car and Driver, Consumer Reports'},
  19:{like:'Tesla Model Y Long Range with two motors',s60:4.45,quarter:12.4,stop:118,g:0.86,
    by:'MotorTrend 2020, Consumer Reports 2025 and 2026; side grip from a report that names no test'},
  20:{like:'Toyota RAV4 with all-wheel drive',s60:8.43,quarter:16.5,stop:122,g:0.84,
    by:'Consumer Reports 2021, Edmunds 2019, Yahoo Autos; brakes and grip partly from a test copied in a forum'},
  21:{like:'Chevrolet Silverado 2500HD',s60:null,quarter:null,stop:134,g:null,
    by:'MotorTrend 2019'},
  22:{like:'Subaru Outback XT',s60:6.3,quarter:14.8,stop:127,g:0.82,
    by:'Edmunds 2025 and 2026, MotorTrend 2021'},
  23:{like:'Toyota Camry Hybrid from 2025',s60:7.43,quarter:15.1,stop:126,g:0.84,
    by:'Edmunds, Consumer Reports, Road & Track and Car and Driver 2025 (these two with all-wheel drive)'},
  24:{like:'BMW M3 and M4 with rear drive, Alfa Romeo Giulia Quadrifoglio, the middle of the two',s60:3.8,quarter:11.98,stop:106,g:1.04,
    by:'Edmunds 2025, MotorTrend and a test without its name as Bimmerlife quotes them; Car and Driver and MotorWeek 2017'}
}
export const veri=[
  {like:'all-wheel flat-six sports car of 480 to 520 hp, 911 Carrera 4 GTS / Turbo kind',s60:'2.8-3.1',s100:'6.6-7.5',quarter:'10.9-11.4',trap:'121-127',dry:'100-108',rain:'125-145',snow:'290-400 (all-season)',pad:'1.03-1.10',roll:'1.5-2.2',slalom:'71-75',over:'5-20',back:'0-10',t90:'150-260',settle:'0.4-0.8',lift:'1-4',power:'0-3',trail:'1-4',wild:'2-8',aside:'drifts right within 100-200 m'},
  {like:'rear-drive mid-engined V10 of 600 to 700 hp, Huracan kind',s60:'2.7-3.1',s100:'5.8-6.6',quarter:'10.5-10.9',trap:'131-137',dry:'92-101',rain:'120-140',snow:'300-420',pad:'1.08-1.18',roll:'1.0-1.7',slalom:'73-77',over:'5-20',back:'0-10',t90:'120-220',settle:'0.3-0.7',lift:'2-5',power:'1-4',trail:'1-4',wild:'spins',aside:'as above'},
  {like:'light turbocharged rear-drive coupe of the 80s, 300 to 400 hp, 288 GTO / Esprit Turbo kind',s60:'4.6-5.2',s100:'10-12',quarter:'12.8-13.6',trap:'107-114',dry:'125-145',rain:'150-180',snow:'320-450',pad:'0.85-0.92',roll:'2.5-4',slalom:'62-66',over:'10-30',back:'0-15',t90:'200-350',settle:'0.6-1.1',lift:'3-10',power:'spins without help',trail:'2-8',wild:'spins',aside:'as above'},
  {like:'rear-drive V8 coupe of 480 hp, Mustang GT kind',s60:'4.1-4.4',s100:'9.4-10.2',quarter:'12.4-12.8',trap:'112-116',dry:'105-115',rain:'135-155',snow:'300-420',pad:'0.94-1.00',roll:'2-3.2',slalom:'67-70',over:'8-25',back:'0-10',t90:'180-300',settle:'0.5-1.0',lift:'1-5',power:'1-4',trail:'1-4',wild:'spins',aside:'as above'},
  {like:'all-wheel off-road pickup of 450 to 700 hp, Raptor / TRX kind',s60:'4.4-5.4',s100:'11.5-14.5',quarter:'13.0-14.0',trap:'98-106',dry:'130-150',rain:'160-190',snow:'300-430',pad:'0.70-0.78',roll:'4-6',slalom:'56-60',over:'5-25',back:'0-12',t90:'280-450',settle:'0.8-1.4',lift:'0-3',power:'0-3',trail:'0-4',wild:'2-10',aside:'as above'},
  {like:'all-wheel V8 sport utility of 475 hp, Grand Cherokee SRT kind',s60:'4.4-4.9',s100:'11.0-12.5',quarter:'13.0-13.5',trap:'102-106',dry:'113-125',rain:'145-170',snow:'290-400',pad:'0.86-0.92',roll:'3-4.5',slalom:'62-66',over:'5-25',back:'0-12',t90:'220-380',settle:'0.6-1.1',lift:'0-3',power:'0-3',trail:'0-4',wild:'2-8',aside:'as above'}
]
