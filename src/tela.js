// Tela • one mesh of soil, sod, wood and hair roots for 80 m of road: the torn
// edges over the cuts (orlo.js) and the blown-over trees (ribalta.js) are sewn
// into the same one. No DOM: built in the scenery worker, drawn by frangia.js.
//   position, normal, uv (metres; wood: turns round it and metres along)
//   dati: kind (0 sod, 1 soil, 2 root, 3 hair, 4 trunk), openness, half width of
//         a root (255 = 8 cm; hair: longest thread, 255 = .6 m; trunk: species), tone
//         (5 water in the hole, 6 a stone)
const {sin,cos,PI,hypot,max,min,abs,floor,round,sqrt}=Math,TAU=2*PI
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const random=seed=>{let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const h1=i=>{const v=sin(i*127.1+11.7)*43758.5453;return v-floor(v)}
// smooth noise along a line, -1..1
export const onda=(x,k)=>{const i=floor(x),f=x-i,t=f*f*(3-2*f);return 2*mix(h1(i+k*57),h1(i+1+k*57),t)-1}
export class Tela{
  pos=[];nor=[];uv=[];dati=[]
  // what is seen from afar first: ground and trunks, thick roots, thin ones, hair
  parts=[[],[],[],[]]
  get n(){return this.pos.length/3}
  put(p,n,u,v,kind,open,r,tone){
    const l=hypot(n[0],n[1],n[2])||1;this.pos.push(p[0],p[1],p[2]);this.nor.push(round(n[0]/l*127),round(n[1]/l*127),round(n[2]/l*127),0);this.uv.push(u,v)
    this.dati.push(kind,round(255*clamp(open)),round(255*clamp(r/.08)),round(255*clamp(tone)));return this.pos.length/3-1
  }
  // A root or a trunk along points [x,y,z,radius]. shape(k,angle): factor on the radius.
  tube(pts,sides,part,tone,{open=.8,kind=2,mark,shape,cap=false,foot=0,giri=1}={}){
    const {parts}=this,first=this.n,m=pts.length-1;let nm=null,arc=0
    for(let k=0;k<=m;k++){
      const a=pts[max(0,k-1)],b=pts[min(m,k+1)],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...d)||1;for(let i=0;i<3;i++)d[i]/=l
      if(!nm)nm=abs(d[1])<.9?[-d[2],0,d[0]]:[1,0,0]
      const dt=nm[0]*d[0]+nm[1]*d[1]+nm[2]*d[2];nm=nm.map((v,i)=>v-d[i]*dt);const nl=hypot(...nm)||1;nm=nm.map(v=>v/nl)
      const bi=[d[1]*nm[2]-d[2]*nm[1],d[2]*nm[0]-d[0]*nm[2],d[0]*nm[1]-d[1]*nm[0]],p=pts[k],r=p[3]
      if(k)arc+=hypot(p[0]-pts[k-1][0],p[1]-pts[k-1][1],p[2]-pts[k-1][2])
      for(let s=0;s<=sides;s++){
        const t=s/sides*TAU,c=cos(t),q=sin(t),e=[nm[0]*c+bi[0]*q,nm[1]*c+bi[1]*q,nm[2]*c+bi[2]*q],R=r*(shape?shape(k,t,arc):1)
        this.put([p[0]+e[0]*R,p[1]+e[1]*R,p[2]+e[2]*R],e,s/sides*giri,arc,kind,open*(k<foot?.55:1),mark??r,tone)
      }
      if(k)for(let s=0;s<sides;s++){const a=first+(k-1)*(sides+1)+s,b=a+1,c=a+sides+1,e=c+1;parts[part].push(a,b,c,b,e,c)}
    }
    if(cap){const p=pts[m],q=pts[m-1],d=[p[0]-q[0],p[1]-q[1],p[2]-q[2]],c=this.put(p,d,.5,arc,kind,open,mark??p[3],tone),f=first+m*(sides+1);for(let s=0;s<sides;s++)parts[part].push(f+s,f+s+1,c)}
  }
  // A stone: a ball cut by planes of its own, blunt and angular as the ice has left them here.
  sasso(p,r,R,open=.85){
    const {parts}=this,U=5,V=8,tone=R(),cut=[],a0=R()*TAU,flat=.62+.38*R(),first=this.n
    for(let i=0;i<10;i++){const z=2*R()-1,a=R()*TAU,s=sqrt(1-z*z);cut.push([s*cos(a),z,s*sin(a),.5+.5*R()])}
    for(let i=0;i<=U;i++)for(let j=0;j<=V;j++){
      const h=PI*i/U,a=TAU*(j%V)/V+a0,e=[sin(h)*cos(a),cos(h),sin(h)*sin(a)];let k=1,n=e
      for(const c of cut){const d=e[0]*c[0]+e[1]*c[1]+e[2]*c[2];if(d>.05&&c[3]/d<k){k=c[3]/d;n=c}}
      this.put([p[0]+e[0]*k*r,p[1]+e[1]*k*r*flat,p[2]+e[2]*k*r],[n[0]*.75+e[0]*.25,(n[1]*.75+e[1]*.25)/flat,n[2]*.75+e[2]*.25],j/V*r*6,h*r,6,open,0,tone)
      if(i&&j){const q=first+i*(V+1)+j,o=q-V-1;if(i>1)parts[0].push(o-1,o,q-1);if(i<U||i===U)parts[0].push(q-1,o,q)}
    }
  }
  // A strip that the shader cuts into threads: points [x,y,z], length of the threads there, outward normal.
  hair(line,shift,tone){
    const seg=2,{parts}=this;let last=-1
    for(const o of line){
      if(!o||o.l<.05){last=-1;continue}
      let f=-1;for(let j=0;j<=seg;j++){const t=j/seg,b=.04*t*t,e=this.put([o.x+o.nx*b,o.y-o.l*t,o.z+o.nz*b],[o.nx,.25,o.nz],o.w+shift,t,3,.75,clamp(o.l/.6)*.08,tone(o.w));if(!j)f=e}
      if(last>=0)for(let j=0;j<seg;j++){const p=last+j,r=f+j;parts[3].push(p,r,p+1,p+1,r,r+1)}
      last=f
    }
  }
  pack(){
    const {pos,parts}=this;if(!pos.length)return null
    const index=new Uint32Array(parts.reduce((s,p)=>s+p.length,0)),ends=[];let o=0;for(const p of parts){index.set(p,o);o+=p.length;ends.push(o)}
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<pos.length;i++){const a=i%3,v=pos[i];if(v<lo[a])lo[a]=v;if(v>hi[a])hi[a]=v}
    const center=lo.map((v,i)=>(v+hi[i])/2);let radius=0;for(let i=0;i<pos.length;i+=3)radius=max(radius,hypot(pos[i]-center[0],pos[i+1]-center[1],pos[i+2]-center[2]))
    return {position:new Float32Array(pos),normal:new Int8Array(this.nor),uv:new Float32Array(this.uv),dati:new Uint8Array(this.dati),index,ends,center,radius}
  }
}
