// The Strale's eyelids. By day its lamps lie under their lids, flush with the
// bonnet; rain, snow, dusk and a tunnel bring them up in most of a second. The
// packet has them raised. The paint, the car's shadow on itself and the one on
// the road all read one position buffer, so the lids move in there: three
// thousand points while they move, nothing at all otherwise.
const Y=.79,Z=-1.363,GIRO=.64,GIU=.03,TEMPO=.8
export function palpebre(g){
  const position=g.attributes.position,p=position.array,ix=g.index.array,n=p.length/3
  // The pods are sheets of their own: no triangle joins them to the bonnet.
  const su=new Int32Array(n);for(let i=0;i<n;i++)su[i]=i
  const capo=i=>{while(su[i]!==i)i=su[i]=su[su[i]];return i}
  const davanti=i=>p[3*i+2]<-1.2
  for(let i=0;i<ix.length;i+=3)if(davanti(ix[i])){const a=capo(ix[i]),b=capo(ix[i+1]);su[a]=b;su[capo(ix[i+2])]=b}
  const fuori=new Set()
  for(let i=0;i<n;i++){const x=Math.abs(p[3*i]),y=p[3*i+1],z=p[3*i+2];if(x<.44||x>.765||y<.59||y>.9||z<-1.86||z>-1.3605)fuori.add(capo(i))}
  const L=[];for(let i=0;i<n;i++)if(davanti(i)&&!fuori.has(capo(i)))L.push(i)
  if(L.length<60)return null
  const list=Int32Array.from(L),rest=new Float32Array(list.length*2),runs=[]
  list.forEach((i,k)=>{rest[2*k]=p[3*i+1];rest[2*k+1]=p[3*i+2]
    const r=runs[runs.length-1];if(r&&i-r[1]<400)r[1]=i;else runs.push([i,i])})
  // y and z of point k with the lid at e (0 shut .. 1 up)
  const qui=new Float32Array(2),prima=new Float32Array(2)
  const giro=(e,y0,z0,o)=>{const q=e*e*(3-2*e),a=(1-q)*GIRO,c=Math.cos(a),s=Math.sin(a),y=y0-Y,z=z0-Z;o[0]=Y+y*c+z*s-(1-q)*GIU;o[1]=Z+z*c-y*s}
  const posto=(e,k,o)=>giro(e,rest[2*k],rest[2*k+1],o)
  const manda=a=>{a.clearUpdateRanges();for(const [a0,a1] of runs)a.addUpdateRange(3*a0,3*(a1-a0+1));a.needsUpdate=true}
  let aperto=1,ora=0,visto=1
  // A struck car, and the player's from the start, wears a copy of this packet
  // (damage.js) with dents of its own. The lids of the copy take the same step,
  // on top of its dents; what its solver has written since is read off again.
  const copie=new WeakMap()
  const letto=q=>{
    let best=0,least=1e9
    for(let j=0;j<=20;j++){let sum=0;for(let k=0;k<list.length;k+=7){posto(j/20,k,qui);sum+=Math.abs(q[3*list[k]+1]-qui[0])}if(sum<least){least=sum;best=j/20}}
    return best
  }
  const segue=mesh=>{
    const a=mesh.attributes.position,q=a.array
    let c=copie.get(mesh);if(!c)copie.set(mesh,c={e:-1,v:-1})
    if(c.v===a.version&&c.e===aperto)return
    if(c.v!==a.version){c.e=letto(q);if(Math.abs(c.e-aperto)<.03)c.e=aperto}
    if(c.e!==aperto){
      for(let k=0;k<list.length;k++){const i=3*list[k];posto(c.e,k,prima);posto(aperto,k,qui);q[i+1]+=qui[0]-prima[0];q[i+2]+=qui[1]-prima[1]}
      manda(a);c.e=aperto;const r=mesh.attributes.restPoint;if(r?.array===p)manda(r)
    }
    c.v=a.version
  }
  // The clear panes over the lamps are a mesh of their own (lamp-glass.js): they
  // hung in the air where the lamps had been.
  const vetri=new WeakMap()
  const vetro=pane=>{
    const a=pane.attributes.position,q=a.array;let v=vetri.get(pane)
    if(!v){const i=[],r=[];for(let k=0;k<a.count;k++)if(q[3*k+2]<0){i.push(k);r.push(q[3*k+1],q[3*k+2])}vetri.set(pane,v={i,r:Float32Array.from(r),e:1})}
    if(v.e===aperto)return
    for(let k=0;k<v.i.length;k++){giro(aperto,v.r[2*k],v.r[2*k+1],qui);q[3*v.i[k]+1]=qui[0];q[3*v.i[k]+2]=qui[1]}
    a.needsUpdate=true;v.e=aperto
  }
  // light: 0 by day .. 1 full beam (the lamps uniform of every car); mesh: the body that is drawn.
  return Object.assign((light,mesh=g)=>{
    const now=performance.now(),dt=now-ora,meta=light>(aperto>.5?.05:.1)?1:0;ora=now
    if(aperto!==meta)aperto=dt>400?meta:meta?Math.min(1,aperto+dt/1e3/TEMPO):Math.max(0,aperto-dt/1e3/TEMPO)
    if(aperto!==visto){
      for(let k=0;k<list.length;k++){const i=3*list[k];posto(aperto,k,qui);p[i+1]=qui[0];p[i+2]=qui[1]}
      manda(position);visto=aperto
    }
    if(mesh!==g)segue(mesh)
  },{vetro})
}
