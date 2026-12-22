import {heading,roadPoint,RAIL,clamp,real,smooth} from './route.js'

const {abs,atan,cos,exp,sin}=Math
const grigio=[.3,.29,.27]

// The worker packets are pristine. Only allocate private buffers for
// sections which have actually received a dent. Deform on the CPU so the
// normal map, paint reflections and shadow pass see the same surface.
// A rub along a rail reports a blow ten times a second: only the bays that
// changed are worked out again, their normals turn with the beam instead of
// being summed up from every triangle, and only they go to the card.
export class BarrierMeshes {
  active=new WeakMap()
  apply(history,chunks,anchor,time=0){
    // A struck beam trembles for a second, and the shiver runs along it from post to post.
    const t=history?.tremito;let wave=null
    if(t){
      t.da??=time;const age=time-t.da
      if(age<0||age>1.15){history.tremito=null;history.trema=true}
      else wave=(d,v)=>{if(v!==t.side)return 0;const x=abs(d-t.d);return x>21?0:.8*t.forza*exp(-3.1*age-.1*x)*sin(33*age-.4*x)*smooth(-.4,2.6,age*52-x)}
    }
    const still=!wave&&!history?.trema;if(history)history.trema=false
    if(!history||still&&this.last===history&&this.version===history.revision&&anchor===this.at)return
    this.last=history;this.at=anchor;this.version=history.revision
    for(const [index,group] of chunks){
      const packet=group.userData.rails
      if(!packet)continue
      const prev=this.active.get(group),version=history.revised.get(index)??0,near=wave&&abs((index+.5)*80-t.d)<58
      if(!prev&&!version&&!near||prev?.history===history&&prev.version===version&&!near&&!prev.wave)continue
      const mesh=group.getObjectByName('hard')
      const {position,normal,enamel}=mesh.geometry.attributes
      if(prev&&prev.history!==history){
        // a new drive: the rail stands as it was built
        position.array=prev.base
        normal.array=prev.normal
        enamel.array.fill(0)
        this.active.delete(group)
        for(const a of [position,normal,enamel]){a.clearUpdateRanges();a.needsUpdate=true}
        if(!version&&!near)continue
      }
      let r=this.active.get(group)
      if(!r){
        r={base:position.array,normal:normal.array,history,version:-1,bays:new Map(),fresh:true,wave:false}
        position.array=r.base.slice()
        normal.array=r.normal.slice()
        // the first time everything goes up; what follows before that has happened as well
        for(const a of [position,normal,enamel])a.clearUpdateRanges()
        position.onUpload(()=>{r.fresh=false})
        this.active.set(group,r)
      }
      const {base,normal:n,bays}=r,changed=r.version!==version;let touched=false
      r.version=version;r.wave=false
      for(let i=0;i<packet.length;i+=4){
        const d=packet[i],side=packet[i+1],start=packet[i+2],end=packet[i+3],v=side===2?1:side
        const a=history.at(d,v),b=history.at(d+2,v),wa=near?wave(d,v):0,wb=near?wave(d+2,v):0,was=bays.get(i),rings=!!(wa||wb)
        if(!a&&!b&&!rings&&was===undefined||!changed&&!rings&&!was)continue
        position.array.set(base.subarray(3*start,3*end),3*start)
        normal.array.set(n.subarray(3*start,3*end),3*start)
        enamel.array.fill(0,4*start,4*end)
        if(a||b||rings)bays.set(i,rings);else bays.delete(i)
        if(rings)r.wave=true
        touched=true
        if(!r.fresh)for(const [q,w] of [[position,3],[normal,3],[enamel,4]])q.addUpdateRange(w*start,w*(end-start))
        if(!a&&!b&&!rings)continue
        const farStart=group.userData.endNodes?.[i/4]??end
        const wood=side===2,spans=wood?16:48
        const deck=roadPoint(d,v*RAIL).y
        const far=roadPoint(d+2,v*RAIL).y
        const ba=(a?.bend??0)+wa,bb=(b?.bend??0)+wb,ha=heading(d),hb=heading(d+2),ca=cos(ha),sa=sin(ha),cb=cos(hb),sb=sin(hb)
        // how far the beam has turned at its two ends, for the light on it
        const before=(history.at(d-2,v)?.bend??0)+(near?wave(d-2,v):0),after=(history.at(d+4,v)?.bend??0)+(near?wave(d+4,v):0)
        const ta=v*atan((bb-before)*.25),tb=v*atan((after-ba)*.25),cta=cos(ta),sta=sin(ta),ctb=cos(tb),stb=sin(tb)
        for(let j=start;j<end;j++){
          // Each ribbon's first two vertices sit on the near end. The
          // remaining vertices are the cap, shoe, screws and reflectors.
          const sheet=j<start+spans
          const last=sheet?((j-start)%4>=2):j>=farStart
          const mark=last?b:a,bend=last?bb:ba
          if(!mark&&!bend)continue
          const f=3*j,c=last?cb:ca,s=last?sb:sa
          const h=base[f+1]-(last?far:deck)
          const flexible=sheet||h>.404&&h<.816
          const flex=flexible?clamp(.675+.462*h,.782,1.076):clamp(h*1.39,0,1.1)
          const roll=flexible?Math.max(0,1-Math.abs(h-.583)*5.28):0
          const shift=bend*(flex-.079*roll)
          position.array[f]+=c*v*shift
          position.array[f+1]-=(mark?.bend??0)*(.216*flex+.091*roll)
          position.array[f+2]+=s*v*shift
          const x=n[f],z=n[f+2],k=last?ctb:cta,q=last?stb:sta
          normal.array[f]=x*k-z*q;normal.array[f+2]=x*q+z*k
          if(!sheet||!mark)continue
          if(!real)enamel.setXYZW(j,...mark.paint,mark.coat)
          // on the brown box beam only the face towards the road is rubbed, down to the steel, with a trace of the car's colour
          else if((x*c+z*s)*v<-.3)enamel.setXYZW(j,.45*mark.paint[0]+.55*grigio[0],.45*mark.paint[1]+.55*grigio[1],.45*mark.paint[2]+.55*grigio[2],.62*mark.coat)
        }
      }
      if(touched||r.fresh)position.needsUpdate=normal.needsUpdate=enamel.needsUpdate=true
    }
  }
}
