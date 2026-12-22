// Strade • the calm streets on open water. Where the current runs together, or
// a boat passed an hour ago, a thin film holds the ripples down: smooth lanes
// some metres wide that wander for hundreds of metres along the stream, swell,
// thin out, break off and meet others. Between them the wind lies in patches.
// A tile of it, the same at its opposite edges:
//   R how calm a street makes the water, 0..1
//   G the strength of the wind in broad patches, 0..1 (mean .5)
//   B the same finer, with the fronts of the gusts on one side, 0..1
//   A the fray of all edges, 0..1 (mean .5)
// x runs along the stream, y across it (acqua.js lays it out, 1500 x 430 m).
const {floor,abs,min,max,sin,cos,exp,PI}=Math
const hash=(a,b,c)=>{let h=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(c|0,2147483647-1274126177)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296}
const smooth=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// Value noise that repeats after X by Y cells.
const vn=(x,y,X,Y,s)=>{const i=floor(x),j=floor(y),f=x-i,g=y-j,u=f*f*f*(f*(f*6-15)+10),v=g*g*g*(g*(g*6-15)+10),h=(a,b)=>hash((a%X+X)%X,(b%Y+Y)%Y,s);return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v}
const fbm=(x,y,X,Y,s,n=3)=>{let a=0,w=0,k=1;for(let i=0;i<n;i++){const q=.5**(i*.9);a+=q*vn(x*k,y*k,X*k,Y*k,s+i*17);w+=q;k*=2}return a/w}
// A line that comes back to where it began: x 0..1.
const wave=(x,s)=>{let a=0;for(let k=1;k<=4;k++)a+=(hash(k,s,3)*.8+.4)*cos(2*PI*(k*x+hash(k,s,5)))/k**1.25;return a}
export function strade(n=256,lanes=11){
  const out=new Float32Array(4*n*n),L=Array.from({length:lanes},(_,i)=>({y:(i+.8*hash(i,1,7))/lanes,a:.03+.05*hash(i,2,7),w:.006+.021*hash(i,3,7)**2.2,s:i*13+5,side:hash(i,4,7)<.5?-1:1}))
  for(let i=0;i<n;i++){
    const x=i/n,at=L.map(l=>[l.y+l.a*wave(x,l.s),l.w*2**(1.3*wave(x,l.s+1)),smooth(-.4,.7,wave(x,l.s+2))])
    for(let j=0;j<n;j++){
      const y=j/n,o=4*(j*n+i),fray=fbm(x*20,y*18,20,18,31,4);let calm=0
      for(let k=0;k<lanes;k++){
        const [c,w0,on]=at[k];if(on<=0)continue
        let d=y-c;d-=Math.round(d);d*=L[k].side
        // one bank of a street is sharp, on the other the ripples creep in
        const w=max(.0022,w0)*(.3+1.4*fray),e=(d<0?.35:1.4)*w0+.002
        calm=max(calm,on*(1-smooth(w,w+e,abs(d))))
      }
      // (A gust leans forward: its own strength pushes it along, so its front stands steep.)
      const g=fbm(x*4,y*3,4,3,71,3),q=x*9,r=y*6+.5*vn(x*9,y*6,9,6,91),b=fbm(q-1.1*fbm(q,r,9,6,101,2),r,9,6,101,3)
      out[o]=calm;out[o+1]=g;out[o+2]=b;out[o+3]=fray
    }
  }
  // Every strength of the wind takes the same share of the water: a share of
  // calm is then a plain number (soglia).
  const rank=Uint32Array.from({length:n*n},(_,i)=>i),key=new Float32Array(n*n)
  for(const c of [1,2]){
    for(let i=0;i<n*n;i++)key[i]=out[4*i+c]
    rank.sort((a,b)=>key[a]-key[b]);for(let i=0;i<n*n;i++)out[4*rank[i]+c]=(i+.5)/(n*n)
  }
  return out
}
// Half of each, added up: below which sum does a share c of the water lie?
export const soglia=c=>c<.5?Math.sqrt(c/2):1-Math.sqrt((1-c)/2)
