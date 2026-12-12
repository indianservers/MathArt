import {lunarOrbit,meanOrbit,meanPlanetElements} from './mean-orbits.ts'
import {chaosGeometry} from './phase3/chaos.ts'
import {meshGeometry} from './phase3/mesh.ts'
import {phase2Geometry} from './phase2/geometry.ts'
import {orbitBodies,moonIndex,radii,periods, type Params} from './registry.ts'
import {lunarDistanceAU,lunarSiderealDays,planetaryExtensions,planetaryExtensionStart} from './planetary-registry.ts'
import {orbitProjection,projectOrbitalGeometry,type SpatialPoint} from './planetary-orbit-view.ts'
import {planetaryModels} from './planetary-model-map.ts'
export type Point=[number,number]
export type Path={points:Point[]; playbackTip?:Point;role?:'guide'|'trail'|'chord'|'dots'|'body'|'sector'|'fill'|'bounds'|'text';opacity?:number;blend?:'source-over'|'lighter'|'screen';label?:string;bodyLabel?:boolean;color?:string;width?:number;orbitIndex?:number}
export type Geometry={paths:Path[]; progressive?:boolean; stats?:string[]}
export const TAU=Math.PI*2
const rad=Math.PI/180
export const polar=(r:number,t:number):Point=>[r*Math.cos(t),r*Math.sin(t)]
const sub=(a:Point,b:Point):Point=>[a[0]-b[0],a[1]-b[1]]
const sum=(a:Point,b:Point):Point=>[a[0]+b[0],a[1]+b[1]]
const mul=(a:Point,s:number):Point=>[a[0]*s,a[1]*s]
const norm=(a:Point)=>Math.hypot(...a)
const mix=(a:Point,b:Point,t=.5):Point=>sum(a,mul(sub(b,a),t))
export const samples=(fn:(t:number)=>Point,end=TAU,count=720,start=0)=>Array.from({length:count+1},(_,i)=>fn(start+(end-start)*i/count))
const circle=(r:number,c:Point=[0,0]):Path=>({points:samples(t=>sum(c,polar(r,t)),TAU,100),role:'guide'})
export const orbitalPosition=(r:number,period:number,days:number,phase=0)=>polar(r,TAU*days/period+phase)
export function orbitSampling(p:Params){
  const horizon=p.years*periods[2],count=Math.floor(horizon/p.interval)+1
  return {horizon,count,stride:Math.ceil(count/1400)}
}
export const petalCount=(k:number)=>Number.isInteger(k)?Math.abs(k)*(k%2===0?2:1):null
const butterflyRadius=(a:number,b:number)=>Math.exp(Math.cos(a))-b*Math.cos(4*a)+Math.sin(a/12)**5
export const gearPoint=(R:number,r:number,d:number,t:number,outside:boolean):Point=>{
  const a=R+(outside?r:-r)
  return sum(polar(a,t),mul(polar(d,(outside?1:-1)*a*t/r),outside?-1:1))
}
export const triangleStats=(n:number)=>({count:3**n,area:.75**n})
export const snowStats=(n:number)=>({segments:3*4**n,perimeter:(4/3)**n,area:1.6-.6*(4/9)**n})
const seeded=(seed:number)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const colors=['#74bcff','#ffc07b','#b390ff','#ff749b','#e9a2fd','#75ffe2','#a8cfff','#8f8fff']
export function resample(input:Point[], count=128):Point[]{
  if(input.length<2)return Array.from({length:count},()=>input[0]??[0,0])
  const path=[...input,input[0]], cumulative=[0]
  for(let i=1;i<path.length;i++)cumulative.push(cumulative[i-1]+norm(sub(path[i],path[i-1])))
  let j=1
  return Array.from({length:count},(_,i)=>{
    const t=cumulative.at(-1)!*i/count
    while(cumulative[j]<t)j++
    return mix(path[j-1],path[j],(t-cumulative[j-1])/(cumulative[j]-cumulative[j-1]||1))
  })
}
type Harmonic={k:number;value:Point;amplitude:number}
export function dft(points:Point[]):Harmonic[]{
  return points.map((_,i)=>{
    const k=i>points.length/2?i-points.length:i
    const value=mul(points.reduce<Point>((acc,[x,y],j)=>{
      const a=-TAU*k*j/points.length
      return sum(acc,[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)])
    },[0,0]),1/points.length)
    return {k,value,amplitude:norm(value)}
  }).sort((a,b)=>b.amplitude-a.amplitude)
}
export function fourierPoint(harmonics:Harmonic[],t:number):Point {
  return harmonics.reduce((acc,{k,value})=>{
    const [x,y]=value
    return sum(acc,[x*Math.cos(k*t)-y*Math.sin(k*t),x*Math.sin(k*t)+y*Math.cos(k*t)])
  },[0,0] as Point)
}
function target(shape:number):Point[]{
  if(shape===1||shape===5) return Array.from({length:shape===1?10:4},(_,i)=>polar(shape===1&&i%2?.42:1,i*TAU/(shape===1?10:4)+Math.PI/2))
  return samples(t=>{
    if(shape===0)return [Math.sin(t)**3,(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/16]
    if(shape===3)return polar(butterflyRadius(t,2)/4,t)
    if(shape===4)return [Math.cos(t),.55*Math.sin(4*t)]
    return [Math.cos(t),.65*Math.sin(2*t)]
  },shape===3?6*TAU:TAU,256)
}
function orbits(id:number,p:Params,t:number):Geometry {
  const indices=id===2?Array.from({length:p.count},(_,i)=>p['p'+i]):[p.a??2,p.b??1]
  const ratios=[[1,1],[2,1],[3,2],[5,3],[13,8],[p.numerator,p.denominator]]
  const ratio=ratios[p.ratio]
  const cycles=indices.map((i,j)=>id===3&&j===1&&ratio?periods[2]*ratio[1]/ratio[0]:i===moonIndex?lunarSiderealDays:periods[i])
  const relative=id===1?p.frame-1:-1
  const phase=indices.map((_,i)=>(i===0?p.phaseA:i===1?p.phaseB:0)*rad)
  const elliptical=p.orbitModel!==1
  const modeledAxes=indices.map((index,i)=>id===3&&i===1&&ratio
    ?(elliptical?meanPlanetElements[2][0]:radii[2])*Math.pow(cycles[1]/cycles[0],2/3)
    :index===moonIndex?lunarDistanceAU:elliptical?meanPlanetElements[index][0]:radii[index])
  const earthPhase=phase[indices.indexOf(2)]??0
  const motion=(index:number,length:number,period:number,start:number)=>{
    if(elliptical){
      if(index===moonIndex)return lunarOrbit(start,p.scale)
      const [,eccentricity,inclination,perihelion,node]=meanPlanetElements[index]
      return meanOrbit([length,eccentricity,inclination,perihelion,node],period,start,p.scale)
    }
    return (days:number):SpatialPoint=>[...orbitalPosition(length*p.scale,period,days,start),0]
  }
  const earthMotion=motion(2,elliptical?meanPlanetElements[2][0]:radii[2],periods[2],earthPhase)
  const motions=indices.map((index,i)=>motion(index,modeledAxes[i],cycles[i],phase[i]))
  const project=p.orbitView===1?orbitProjection(p).project:([x,y]:SpatialPoint):Point=>[x,y]
  const positionAt=(i:number,days:number):SpatialPoint=>{
    if(i===indices.length)return [0,0,0]
    const [x,y,z]=motions[i](days)
    if(indices[i]!==moonIndex)return [x,y,z]
    const [earthX,earthY,earthZ]=earthMotion(days)
    return [earthX+x,earthY+y,earthZ+z]
  }
  const positionInFrame=(i:number,days:number):Point=>{
    const [x,y,z]=positionAt(i,days)
    const [ox,oy,oz]=relative<0?[0,0,0]:positionAt(relative,days)
    return project([x-ox,y-oy,z-oz])
  }
  const positions=(days:number)=>indices.concat(-1).map((_,i)=>positionInFrame(i,days))
  const connections:[number,number][]=[]
  if(id===2){
    for(let i=0;i<indices.length;i++){
      if(p.network===0&&i+1<indices.length)connections.push([i,i+1])
      if(p.network===1)for(let j=i+1;j<indices.length;j++)connections.push([i,j])
      if(p.network===2)connections.push([i,-1])
      if(p.network===3&&i>0)connections.push([0,i])
    }
    if(p.network===4&&p.pairA!==p.pairB&&Math.max(p.pairA,p.pairB)<=indices.length)connections.push([p.pairA-1,p.pairB-1])
  }else connections.push([0,1])
  const {horizon,count,stride}=orbitSampling(p)
  const lunarSegments=Math.min(4096,Math.max(100,Math.ceil(16*horizon/lunarSiderealDays)))
  const paths:Path[]=[]
  if(id===0&&p.orbitView===1){
    // Fit to the orbits' maximum distance from the Sun, independent of camera angle.
    const extent=p.scale*Math.max(...modeledAxes.map((axis,i)=>
      axis*(elliptical?1+meanPlanetElements[indices[i]][1]:1)))
    paths.push({role:'bounds',points:[[-extent,-extent],[extent,extent]]})
  }
  for(let i=0;i<=indices.length;i++){
    if(i===relative||(relative<0&&i===indices.length))continue
    const lunar=indices[relative]===moonIndex||indices[i]===moonIndex
    const span=relative<0&&!lunar?cycles[i]:horizon
    const segments=lunar?lunarSegments:Math.min(4096,Math.max(100,Math.ceil(16*span/Math.min(cycles[relative]??Infinity,cycles[i]??Infinity))))
    paths.push({role:'guide',orbitIndex:i,points:samples(day=>positionInFrame(i,day),span,segments)})
  }
  const days=horizon*t
  for(let i=0;i<count&&i*p.interval<=days+1e-9;i+=stride){
    const points=positions(i*p.interval)
    for(const [a,b] of connections){
      const low=b<0?a:Math.min(a,b),high=b<0?8:Math.max(a,b),hue=p['hue'+low+'-'+high]
      paths.push({role:'chord',points:[points[a],points[b<0?indices.length:b]],color:id===2?(hue>=0?'hsl('+hue+' 89% 72%)':colors[(a+2*b+16)%colors.length]):undefined})
    }
  }
  const current=positions(days)
  paths.push(...indices.map((index,i):Path=>({role:'body',points:[current[i]],color:index===moonIndex?'#d6d5e7':colors[index],label:orbitBodies[index],width:index===moonIndex?.65:undefined})))
  paths.push({role:'body',points:[current[indices.length]],color:'#ffdd83',width:relative<0?1.35:.85,label:'Sun'})
  const visible=paths.filter(x=>x.role==='chord').length
  const stats=[(days/periods[2]).toFixed(3)+' Earth years · '+days.toFixed(0)+' days',visible.toLocaleString()+' visible connection'+(visible===1?'':'s')]
  if(id===3){
    const relativeRate=1/cycles[1]-1/cycles[0]
    stats.push(relativeRate===0?'Equal periods · no synodic cycle':'Synodic period '+(1/Math.abs(relativeRate)).toFixed(2)+' days')
    const orientation=elliptical?meanPlanetElements[1][3]-meanPlanetElements[2][3]:0
    stats.push('Mean longitude difference '+(((days*relativeRate*360+(phase[1]-phase[0])/rad+orientation)%360+360)%360).toFixed(1)+'°')
    stats.push((ratio?'Companion':'Venus')+' semimajor axis '+modeledAxes[1].toFixed(3)+' AU')
  }
  if(indices.includes(moonIndex)&&p.interval>horizon)stats.push('Connection interval exceeds duration')
  if(stride>1)stats.push('Showing one in '+stride+' samples · '+(stride*p.interval)+' days apart')
  return {paths,stats}
}
export const gravitySteps=1800
const gravityWorkLimit=24000
function gravity(id:number,p:Params,t:number,substeps=1){
  const binary=id===4, masses=binary?[p.massA,p.massB]:[p.m0,p.m1,p.m2]
  const total=masses.reduce((a,b)=>a+b,0),G=binary?p.gravity:1,eps=.012
  const position:Point[]=binary?[[-p.separation*masses[1]/total,0],[p.separation*masses[0]/total,0]]:masses.map((_,i)=>[p['x'+i],p['y'+i]])
  const velocity:Point[]=binary?[[0,-p.velocity*masses[1]/total],[0,p.velocity*masses[0]/total]]:masses.map((_,i)=>[p['vx'+i]+(i===0?p.offset:0),p['vy'+i]])
  const acceleration=()=>position.map((a,i)=>position.reduce<Point>((acc,b,j)=>{
    if(i===j)return acc
    const r=sub(b,a)
    return sum(acc,mul(r,G*masses[j]/(norm(r)**2+eps**2)**1.5))
  },[0,0]))
  const energy=()=>position.reduce((acc,a,i)=>acc+.5*masses[i]*norm(velocity[i])**2-position.slice(i+1).reduce((s,b,j)=>s+G*masses[i]*masses[i+j+1]/Math.hypot(norm(sub(b,a)),eps),0),0)
  const centerOfMass=(vectors:Point[])=>vectors.reduce<Point>((s,a,i)=>sum(s,mul(a,masses[i]/total)),[0,0])
  const initialCenter=centerOfMass(position),centerVelocity=centerOfMass(velocity)
  const centerAt=(elapsed:number)=>sum(initialCenter,mul(centerVelocity,elapsed))
  const histories=position.map(a=>[a]),initial=energy(),steps=Math.round(t*gravitySteps)*substeps
  const maxStep=p.dt/substeps
  let elapsed=0,work=0,refined=false
  let a=acceleration(),encounter=false,escaped=false
  for(let step=0;step<steps&&!escaped&&work<gravityWorkLimit;step++){
    const end=(step+1)*maxStep
    while(end-elapsed>maxStep*1e-10&&!escaped&&work<gravityWorkLimit){
      let dt=end-elapsed
      for(let i=0;i<masses.length;i++)for(let j=i+1;j<masses.length;j++){
        const distance=norm(sub(position[i],position[j])),speed=norm(sub(velocity[i],velocity[j]))
        if(distance<1e-12&&speed<1e-12)continue
        const softened=Math.hypot(distance,eps)
        const dynamicalTime=Math.sqrt(softened**3/(G*(masses[i]+masses[j])))
        dt=Math.min(dt,.04*dynamicalTime,.04*softened/speed)
      }
      if(dt<end-elapsed-maxStep*1e-10)refined=true
      position.forEach((r,i)=>{position[i]=sum(sum(r,mul(velocity[i],dt)),mul(a[i],.5*dt**2))})
      const next=acceleration()
      velocity.forEach((v,i)=>velocity[i]=sum(v,mul(sum(a[i],next[i]),.5*dt)))
      a=next
      elapsed+=dt
      work++
      if(position.some((r,i)=>position.some((s,j)=>i!==j&&norm(sub(r,s))<.05)))encounter=true
      escaped=position.some(r=>norm(sub(r,centerAt(elapsed)))>30)
    }
    position.forEach((r,i)=>histories[i].push(r))
  }
  const finalEnergy=energy(),drift=Math.abs(finalEnergy-initial)
  const workLimited=!escaped&&work===gravityWorkLimit&&elapsed<steps*maxStep-maxStep*1e-10
  const scene:Geometry={paths:[...histories.map((points,i):Path=>({role:'trail',points:points.slice(-(p.trail??1800)),color:colors[i]})),...position.map((point,i):Path=>({role:'body',points:[point],color:colors[i]})),{role:'body',points:[centerAt(elapsed)],color:'#ffffff',width:.35,label:'Center of mass'}],stats:['Elapsed '+elapsed.toFixed(3)+' time units','Energy '+finalEnergy.toFixed(5)+' · absolute drift '+drift.toExponential(2),...(encounter?['Close encounter · softened potential']:[]),...(refined?['Shorter steps used during close motion']:[]),...(escaped?['Stopped at the 30-unit distance cutoff']:[]),...(workLimited?['Stopped at the integration work limit']:[]),...(drift>.05?['Numerical drift detected · reduce the time step']:[])]}
  return {scene,drift,elapsed,escaped,workLimited}
}
export function compareGravityDrift(id:number,p:Params,t:number){
  return [1,2].map(substeps=>{
    const {drift,elapsed,escaped,workLimited}=gravity(id,p,t,substeps)
    return {step:p.dt/substeps,drift,elapsed,escaped,workLimited}
  })
}
const keplerSweepAngle=.5
export function keplerPeriod(p:Params){return p.periodModel===0?periods[2]*p.a**1.5:p.period}
export function keplerSweep(p:Params){
  return {
    days:keplerPeriod(p)*keplerSweepAngle/TAU,
    area:.5*p.a**2*Math.sqrt(1-p.e**2)*keplerSweepAngle,
  }
}
export function geometry(id:number,p:Params,t=1,sketch:Point[]=[]):Geometry {
  if(id>=4&&id<7&&p.orbitView===1){
    const tilt=id===6?p.tilt:0
    const planar=geometry(id,{...p,orbitView:0,...(id===6?{tilt:0}:{})},t,sketch)
    return projectOrbitalGeometry(planar,p,tilt)
  }
  const planetarySlug=planetaryExtensions[id-planetaryExtensionStart]?.[0]
  if(planetarySlug)return planetaryModels[planetarySlug as keyof typeof planetaryModels](p,t)
  if(id>=72)return meshGeometry(id,p,t)
  if(id>=64)return chaosGeometry(id,p,t,sketch)
  if(id>=32)return phase2Geometry(id,p,t,sketch)
  const phase=(p.phase??0)*rad, trace=(points:Point[]):Path=>({points})
  if(id<=3)return orbits(id,p,t)
  if(id<=5)return gravity(id,p,t).scene
  if(id===6){
    const f=(m:number):Point=>{
      let low=m-p.e,high=m+p.e
      for(let i=0;i<42;i++){
        const mid=(low+high)/2
        if(mid-p.e*Math.sin(mid)<m)low=mid
        else high=mid
      }
      const E=(low+high)/2
      return [p.a*(Math.cos(E)-p.e),p.a*Math.sqrt(1-p.e*p.e)*Math.sin(E)*Math.cos(p.tilt*rad)]
    }
    const at=phase+t*TAU, pos=f(at),period=keplerPeriod(p)
    const wedges:Path[]=[0,Math.PI].flatMap((mid,i)=>{
      const edge=keplerSweepAngle/2
      return [
        {role:'sector',points:[[0,0],...samples(f,mid+edge,64,mid-edge),[0,0]],color:i===0?'#68cbff':'#eaa5ff',opacity:.32},
        {role:'text',points:[mul(f(mid),.7)],label:i===0?'A':'B'},
      ]
    })
    return {paths:[trace(samples(f)),...wedges,{role:'body',points:[pos],color:'#8ecaff'},{role:'body',points:[[0,0]],color:'#ffc566'}],stats:['Elapsed '+(t*period).toFixed(1)+' days','Orbital speed '+(TAU/period*p.a*Math.sqrt(2*p.a/norm([pos[0],pos[1]/Math.cos(p.tilt*rad)])-1)).toFixed(4)+' AU/day']}
  }
  if(id===7){
    const center=(a:number)=>polar(p.R,a*p.revolution), f=(a:number)=>sum(center(a),polar(p.r,a*p.frequency+phase))
    const a=t*4*TAU,pos=f(a)
    const velocity=sum(polar(p.R*p.revolution,a*p.revolution+Math.PI/2),polar(p.r*p.frequency,a*p.frequency+phase+Math.PI/2))
    const angularNumerator=pos[0]*velocity[1]-pos[1]*velocity[0]
    const direction=norm(pos)<1e-10?'Undefined bearing at the origin':Math.abs(angularNumerator)<1e-10?'Stationary bearing':angularNumerator<0?'Retrograde':'Prograde'
    return {paths:[{points:samples(f,4*TAU,1600),playbackTip:pos},circle(p.R),circle(p.r,center(a)),{role:'body',points:[pos],color:'#ffd58c'}],progressive:true,stats:[direction]}
  }
  if(id===8)return {paths:[trace(samples(a=>polar(p.a*(p.sine?Math.sin:Math.cos)(p.k*a+phase),a),TAU*(Number.isInteger(p.k)?1:4),1800))],progressive:true,stats:[petalCount(p.k)===null?'Fractional frequency':petalCount(p.k)+' petals']}
  if(id===9)return {paths:[{points:samples(a=>polar(Math.cos(p.n*a),a)),role:'guide'},trace(Array.from({length:p.count},(_,i)=>polar(Math.cos(p.n*i*p.d*rad),i*p.d*rad)))],progressive:true}
  if(id===10)return {paths:[trace(samples(a=>polar(p.a*butterflyRadius(a,p.b),a+phase),6*TAU,p.resolution-1))],progressive:true}
  if(id===11)return {paths:[trace(samples(a=>[p.a*Math.sin(p.fx*a+phase),p.b*Math.sin(p.fy*a)],TAU,1600))],progressive:true}
  if(id===12){
    const osc=(i:number,a:number)=>p['a'+i]*Math.exp(-a*p['d'+i])*Math.sin(a*p['f'+i]+p['p'+i]*rad)
    return {paths:[trace(samples(a=>[osc(0,a)+osc(1,a),osc(2,a)+osc(3,a)],130,3600))],progressive:true}
  }
  if(id===13||id===14)return {paths:[trace(samples(a=>polar(id===13?p.a*(1-Math.cos(a-phase)):p.a+p.b*Math.cos(a),a)))],progressive:true}
  if(id===15)return {paths:[0,Math.PI].map(offset=>trace(samples(a=>polar(p.a*Math.sqrt(Math.max(0,Math.cos(a*2))),a+offset+phase),Math.PI/4,360,-Math.PI/4))),progressive:true}
  if(id>=16&&id<=19){
    const outside=id%2===1, d=id>=18?p.r:p.d, k=(p.R+(outside?p.r:-p.r))/p.r
    let turns=1
    while(turns<30&&Math.abs(k*turns-Math.round(k*turns))>1e-6)turns++
    const end=TAU*turns, a=end*t, center=polar(p.R+(outside?p.r:-p.r),a)
    const segments=Math.ceil(turns*Math.max(360,24*Math.abs(k)))
    const pen=gearPoint(p.R,p.r,d,a,outside)
    return {paths:[{points:samples(a=>gearPoint(p.R,p.r,d,a,outside),end,segments),playbackTip:pen},circle(p.R),circle(p.r,center),{role:'guide',points:[center,pen]}],progressive:true,stats:['Radius ratio '+(p.R/p.r).toFixed(4),turns===30&&Math.abs(k*turns-Math.round(k*turns))>1e-6?'30 turns sampled':turns+' turns to close']}
  }
  if(id===20){
    const f=(a:number):Point=>[p.r*a-p.d*Math.sin(a),p.r-p.d*Math.cos(a)],a=TAU*p.turns*t
    return {paths:[{points:samples(f,TAU*p.turns,1300),playbackTip:f(a)},{role:'guide',points:[[0,0],[p.r*TAU*p.turns,0]]},circle(p.r,[p.r*a,p.r])],progressive:true}
  }
  if(id===21){
    const vectors=(a:number)=>Array.from({length:p.count},(_,i)=>polar(p['r'+i],p['f'+i]*a+p['p'+i]*rad))
    let center:Point=[0,0]
    const guides=vectors(t*TAU).flatMap((v,i)=>{
      const last=center;center=sum(center,v)
      return p['v'+i]?[{...circle(norm(v),last),color:'hsl('+p['h'+i]+' 90% 72%)'},{role:'guide' as const,points:[last,center],color:'hsl('+p['h'+i]+' 90% 72%)'}]:[]
    })
    return {paths:[{points:samples(a=>vectors(a).reduce(sum,[0,0]),TAU,1800),playbackTip:center},...guides],progressive:true}
  }
  if(id===22||id===23){
    const source=resample(sketch.length>2?sketch:target(p.shape)), terms=dft(source).slice(0,p.harmonics)
    let center=terms.find(term=>term.k===0)?.value??[0,0]
    const guides=terms.filter(term=>term.k!==0).flatMap(term=>{
      const last=center
      center=sum(center,fourierPoint([term],t*TAU))
      if(term.amplitude===0)return []
      return [circle(term.amplitude,last),{role:'guide' as const,points:[last,center]}]
    })
    const error=Math.sqrt(source.reduce((s,v,i)=>s+norm(sub(v,fourierPoint(terms,TAU*i/source.length)))**2,0)/source.length)
    return {paths:[{points:samples(a=>fourierPoint(terms,a),TAU,650),playbackTip:center},{role:'guide',points:[...source,source[0]]},...guides],progressive:true,stats:['RMS reconstruction error '+error.toFixed(4),terms.length+' Fourier components']}
  }
  if(id===26){
    const d=Math.round(p.depth*t), stats=triangleStats(d)
    const paths:Path[]=[]
    const divide=(a:Point,b:Point,c:Point,i:number)=>{
      if(i===0){paths.push({points:[a,b,c,a]});return}
      divide(a,mix(a,b),mix(a,c),i-1);divide(mix(a,b),b,mix(b,c),i-1);divide(mix(a,c),mix(b,c),c,i-1)
    }
    divide(polar(1,TAU/4),polar(1,TAU*7/12),polar(1,TAU*11/12),d)
    return {paths,stats:[stats.count+' triangles',(stats.area*100).toFixed(2)+'% remaining area','Depth '+d+' · Dimension '+(Math.log(3)/Math.log(2)).toFixed(4)]}
  }
  if(id===27){
    let points=[polar(1,TAU/4),polar(1,TAU*7/12),polar(1,TAU*11/12)];points.push(points[0])
    const d=Math.round(p.depth*t),stats=snowStats(d)
    for(let k=0;k<d;k++){
      const next:Point[]=[]
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],l=mix(a,b,1/3),r=mix(a,b,2/3),v=sub(r,l)
        next.push(a,l,sum(l,[.5*v[0]+Math.sqrt(3)/2*v[1],.5*v[1]-Math.sqrt(3)/2*v[0]]),r)
      }
      next.push(points.at(-1)!);points=next
    }
    return {paths:[trace(points)],stats:[stats.segments+' edges','Perimeter '+stats.perimeter.toFixed(3)+' × initial','Area '+stats.area.toFixed(3)+' × initial']}
  }
  if(id===28){
    const rand=seeded(p.seed), points:Point[]=[]
    let x=0,y=0
    const count=Math.round(p.points*t)
    let truncated=false
    for(let i=0;i<count;i++){
      const u=rand(), split=(1-p.weight-.01)/2, j=u<.01?0:u<.01+p.weight?1:u<.01+p.weight+split?2:3
      const [a,b,d,e,f]=Array.from({length:5},(_,k)=>p['f'+j+k])
      ;[x,y]=[(j===1?p.growth+(a-.85):a)*x+(j===1?-p.bend+(b+.04):b)*y+e,(j===1?p.bend+(p.cross1-.04):p['cross'+j])*x+(j===1?p.growth+(d-.85):d)*y+f]
      if(!Number.isFinite(x+y)||Math.abs(x)+Math.abs(y)>1000){truncated=true;break}
      points.push([x,y])
    }
    return {paths:[{role:'dots',points}],stats:truncated?['Trace stopped outside the plotting range after '+points.length+' points']:undefined}
  }
  if(id===29){
    const rand=seeded(p.seed),paths:Path[]=[]
    const branch=(start:Point,size:number,angle:number,level:number)=>{
      if(paths.length>=10000)return
      const end=sum(start,polar(size,angle))
      paths.push({points:[start,end],width:Math.max(.35,p.thickness*size*2),role:'trail'})
      if(level>0&&paths.length<10000)for(let i=0;i<p.branches;i++)branch(end,size*p.ratio,angle+(i-(p.branches-1)/2)*p.angle*2/(p.branches-1)*rad+(rand()-.5)*p.variation*rad,level-1)
    }
    branch([0,-1],.83,Math.PI/2,Math.round(p.depth*t))
    return {paths,stats:[paths.length.toLocaleString()+' branches',...(paths.length===10000?['Branch limit reached']:[])]}
  }
  if(id===30){
    const turns:number[]=[],d=Math.round(p.depth*t)
    for(let i=0;i<d;i++){const reverse=turns.slice().reverse().map(x=>-x);turns.push(1,...reverse)}
    const points:Point[]=[[0,0],[1,0]]
    const directions:Point[]=[[1,0],[0,1],[-1,0],[0,-1]]
    let heading=0
    turns.forEach(turn=>{heading=(heading-turn+4)%4;points.push(sum(points.at(-1)!,directions[heading]))})
    return {paths:[trace(points)],stats:[(points.length-1).toLocaleString()+' segments']}
  }
  return {paths:[]}
}




