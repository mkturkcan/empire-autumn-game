// Little drawings for the tiles of the garage (officina-pagina.js): a wheel seen
// from the side and a painted panel, in the colours of the car that stands there.
const {sin,cos,PI,round}=Math
const p2=v=>round(v*10)/10
const at=(r,a)=>p2(24+r*sin(a))+' '+p2(24-r*cos(a))
const poly=(pts,fill,more='')=>'<path d="M'+pts.join('L')+'Z" fill="'+fill+'" '+more+'/>'
const stick=(a0,r0,a1,r1,w,c)=>'<path d="M'+at(r0,a0)+'L'+at(r1,a1)+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" stroke-linecap="round"/>'
const ring=(r,w,c)=>'<circle cx="24" cy="24" r="'+r+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>'
const disc=(r,c)=>'<circle cx="24" cy="24" r="'+r+'" fill="'+c+'"/>'
const turn=n=>Array.from({length:n},(_,i)=>i*2*PI/n)
// Wheel design id (officina.js wheels), colours of rim, lip and caliper.
export function ruota(id,rim='#b9bdc2',lip=null,pinza='#b01410'){
  const c=rim??'#b9bdc2',edge=lip??c
  let s=disc(23,'#0b0c0d')+disc(17.6,'#1b1d1f')
  s+='<path d="M'+at(9,1.1)+'A9 9 0 0 1 '+at(9,2.05)+'L'+at(15,2.05)+'A15 15 0 0 0 '+at(15,1.1)+'Z" fill="'+(pinza??'#b01410')+'"/>'
  s+=ring(17.8,id===4?4.6:id===2?3.2:2,edge)
  const reach=id===4?14.8:16.6
  if(id===0)for(const a of turn(5))s+=stick(a-.13,4,a-.16,reach,2.1,c)+stick(a+.13,4,a+.16,reach,2.1,c)
  if(id===1||id===4)for(const a of turn(5))s+=poly([at(4,a-.62),at(reach,a-.2),at(reach,a+.2),at(4,a+.62)],c)
  if(id===2)for(const a of turn(12))s+=stick(a,5,a+.52,reach,1.25,c)+stick(a,5,a-.52,reach,1.25,c)
  if(id===3)for(const a of turn(10))s+=stick(a,4,a,reach,1.9,c)
  if(id===5){s+=ring(14.2,3.4,c);for(const a of turn(8))s+=poly([at(4,a-.4),at(15,a-.17),at(15,a+.17),at(4,a+.4)],c)}
  if(id===6)for(const a of turn(18))s+=stick(a,5,a+.36,reach,1.5,c)
  if(id===7){s+=disc(15.6,c);for(const a of turn(12))s+='<circle cx="'+at(12.4,a).replace(' ','" cy="')+'" r="1.7" fill="#111"/>';s+=disc(6,'#d4d6d8')}
  if(id===8){s+=disc(16.6,c);for(const a of turn(10))s+=stick(a,9,a+.12,15.2,1.7,'#0d0e10')}
  if(id===9)for(const a of turn(6))s+=stick(a,4,a,9,2.6,c)+stick(a,8.6,a-.22,reach,1.9,c)+stick(a,8.6,a+.22,reach,1.9,c)
  s+=id===7?'':disc(4.6,c)+disc(2.1,'#111315')
  return '<svg class="offRim" viewBox="0 0 48 48" aria-hidden="true">'+s+'</svg>'
}
// A slanted panel, nose to the left, with the design in its colours.
const foglia='M0 -6L1.6 -3.2 4.2 -4 3.4 -1.4 6 .4 3 1.2 3.4 3 .5 2.4 0 5 -.5 2.4 -3.4 3 -3 1.2 -6 .4 -3.4 -1.4 -4.2 -4 -1.6 -3.2Z'
export function pannello(id,paint,a,b){
  const r=(x,y,w,h,c,m='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'" '+m+'/>',path=(d,c,w)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" fill="none"/>'
  let s=''
  if(id===1)s=r(0,10,72,8,a)+r(0,22,72,8,a)+r(0,7,72,1,b)+r(0,32,72,1,b)
  if(id===2)s=r(0,21,72,11,a)+r(0,17,72,1.6,b)+r(0,34,72,.8,b)
  if(id===3)s=r(0,13,72,5,a)+r(0,18,72,5,'#eee8da')+r(0,23,72,5,b)
  if(id===4)s=r(0,27,72,8,a)+r(0,24,72,1.2,b)+'<text x="36" y="33.6" text-anchor="middle" font-size="7.5" font-weight="700" letter-spacing="1.6" fill="'+paint+'">EMPIRE</text>'
  if(id===5)s='<path d="M6 13.5L46 15Q58 15 64 4L70 4Q62 20 48 20L6 15Z" fill="'+a+'"/>'+path('M6 17.5L48 22.500Q62 22 71 6',b,.9)
  if(id===6)s=poly(['30 40','44 0','55 0','41 40'],a)+path('M27 40L41 0M44 40L58 0',b,1.5)
  if(id===7)s=poly(['0 34','72 12','72 40','0 40'],a)+path('M0 34L72 12',b,1.6)
  if(id===8){const m='#c4702a';s=path('M0 24H34Q50 24 60 0',a,3.2)+path('M0 28.500H36Q54 28 65 0',m,3.2)+path('M0 33H38Q59 32 70 0',b,3.2)}
  if(id===9)for(let i=0;i<13;i++)for(let j=0;j<7;j++){const k=(i+(j%2)/2)/12;s+='<circle cx="'+p2(6+i*5.6+(j%2)*2.8)+'" cy="'+(2+j*6)+'" r="'+p2(3.9*k**.8)+'" fill="'+a+'"/>'}
  if(id===10)[[12,28,.7,20,a],[25,12,.85,80,b],[37,30,1,-20,a],[47,13,1.1,40,a],[58,29,1.15,120,b],[66,9,1,200,a],[53,3,.7,10,b],[69,36,.8,60,a]].forEach(([x,y,k,t,c])=>s+='<path transform="translate('+x+' '+y+') rotate('+t+') scale('+k+')" d="'+foglia+'" fill="'+c+'"/>')
  if(id===11)for(let i=0;i<7;i++)s+='<ellipse cx="'+(46-i)+'" cy="'+(17+i*.6)+'" rx="'+(4+i*8)+'" ry="'+(2.4+i*4.3)+'" fill="none" stroke="'+a+'" stroke-width="'+(i%5?.7:1.3)+'"/>'
  if(id===12)for(let i=0;i<10;i++)for(let j=0;j<4;j++)if((i+j)%2&&i>j)s+=r(72-(10-i)*6,6+j*6,6*(i>4?1:.7),6*(i>4?1:.7),a)
  if(id===13)s=r(5,13,62,1.8,a)+r(5,16.400,62,.7,a)
  if(id===14)s=poly(['0 0','22 0','12 40','0 40'],a)+path('M27 0L17 40',a,3)+path('M32.500 0L22.500 40',a,1.4)+poly(['60 0','72 0','72 40','50 40'],b)+path('M55 0L45 40',b,3)
  if(id===15)s=r(22,5,28,30,b,'rx="2"')+'<path d="M26 9h20q2 10 0 16q-2 5-10 7q-8-2-10-7q-2-6 0-16z" fill="'+a+'"/><text x="36" y="24.500" text-anchor="middle" font-size="12" font-weight="700" fill="'+b+'">23</text>'
  const clip='q'+id
  return '<svg class="offDraw" viewBox="0 0 72 40" aria-hidden="true"><clipPath id="'+clip+'"><rect width="72" height="40"/></clipPath><g clip-path="url(#'+clip+')">'+r(0,0,72,40,paint)+s+'</g></svg>'
}
