// The rear corners of the low cars. From the chase camera, two metres up and
// close behind, their valance hid both rear tyres to the last centimetre and
// the car seemed to float. From the exhaust outward the lower edge now rises in
// one line to the arch, as the bumpers of real sports cars do, and bares the
// foot of the tyre. What lies between the edge and the belt closes up a little;
// nothing is cut, and grille and reflector keep their straight lines.
const gradino=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)}
// Half widths between which the edge rises, and how far. Not the Strale: its
// square tail ends so far out that it covers the tyre at any height of the
// sill, and carries its reflectors there. Nor the coupe: with its corners up
// the bare floor shows from the side.
export const basse={0:[.665,.955,.235],1:[.70,1.0,.225]}
export function coda({attributes:{position,normal,finish}},{rear,radius},[xa,xb,alza],{cintura=.62}={}){
  const p=position.array,m=finish.array,n=position.count,z0=rear+.72*radius,arco=radius+.03
  let base=9
  for(let i=0;i<n;i++)if(p[3*i+2]>rear+.8*radius&&Math.abs(p[3*i])>xb-.1)base=Math.min(base,p[3*i+1])
  if(!(base<cintura-.2))return
  for(let i=0;i<n;i++){
    const x=Math.abs(p[3*i]),y=p[3*i+1],z=p[3*i+2]
    if(z<=z0||x<=xa||y>=cintura)continue
    const su=alza*gradino(xa,xb,x)*gradino(z0,z0+.06,z)*Math.pow(Math.min(1,(cintura-y)/(cintura-base)),1.5)
    if(su<1e-5)continue
    // The rim of the arch stays on its circle.
    const r=Math.hypot(y-radius,z-rear),q=y+su-radius,vicino=1-gradino(arco+.02,arco+.12,r)
    p[3*i+1]=y+su
    if(vicino>0&&r>Math.abs(q))p[3*i+2]=z+vicino*(rear+Math.sqrt(r*r-q*q)-z)
    // The lip under the wing stands proud of it at the sill; up here it lies flush.
    if(y<.2)p[3*i]*=1-.04*su/alza*gradino(.9,1,x)
    // What hangs behind the skin is in its shadow.
    if(m[2*i]===3&&y<.34)m[2*i+1]=Math.min(m[2*i+1],24)
  }
  position.needsUpdate=true
}
