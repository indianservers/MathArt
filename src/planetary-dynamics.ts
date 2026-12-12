import type {Path, Point} from './math.ts'
import type {Params} from './registry.ts'
import {rk4Estimate} from './phase3/chaos.ts'
import {blue,bodyLabel,bounds,disk,dot,eccentricAnomaly,gold,guide,label,pink,scene,tau,trace,sample} from './planetary-drawing.ts'
import {orbitProjection} from './planetary-orbit-view.ts'

const coreRadius=.018
const corePotential=(r:number)=>r>=coreRadius?1/r:(3-(r/coreRadius)**2)/(2*coreRadius)
export function rotatingSystem(mu:number){
  const potential=(x:number,y:number)=>.5*(x*x+y*y)+(1-mu)*corePotential(Math.hypot(x+mu,y))+mu*corePotential(Math.hypot(x+mu-1,y))
  const gradient=(x:number,y:number):Point=>{
    const a=x+mu,b=x+mu-1
    const first=(1-mu)/Math.max(coreRadius,Math.hypot(a,y))**3
    const second=mu/Math.max(coreRadius,Math.hypot(b,y))**3
    return [x-a*first-b*second,y*(1-first-second)]
  }
  const root=(left:number,right:number):number=>{
    for(let i=0;i<45;i++){
      const mid=(left+right)/2
      if(gradient(mid,0)[0]<0)left=mid
      else right=mid
    }
    return (left+right)/2
  }
  const points:Point[]=[
    [root(-mu+coreRadius,1-mu-coreRadius),0], [root(1-mu+coreRadius,2),0], [root(-2,-mu-coreRadius),0],
    [.5-mu,Math.sqrt(3)/2], [.5-mu,-Math.sqrt(3)/2],
  ]
  return {gradient,points,potential}
}

const contourCache=new Map<number,Path[]>()
function contours(mu:number){
  const cached=contourCache.get(mu)
  if(cached)return cached
  const n=64, span=3.6
  const {potential}=rotatingSystem(mu)
  const grid=Array.from({length:n+1},(_,row)=>Array.from({length:n+1},(_,col)=>{
    const point:Point=[col*span/n-span/2,row*span/n-span/2]
    return {point,z:potential(...point)}
  }))
  const paths:Path[]=[]
  for(let row=0;row<n;row++)for(let col=0;col<n;col++){
    const a=grid[row][col],b=grid[row][col+1],c=grid[row+1][col+1],d=grid[row+1][col]
    for(const triangle of [[a,b,c],[a,c,d]])for(const level of [1.49,1.53,1.59,1.68,1.82,2,2.25,2.6,3.15]){
      const cuts:Point[]=[]
      for(let edge=0;edge<3;edge++){
        const first=triangle[edge],second=triangle[(edge+1)%3]
        if((first.z<level)===(second.z<level))continue
        const f=(level-first.z)/(second.z-first.z)
        cuts.push([first.point[0]+f*(second.point[0]-first.point[0]),first.point[1]+f*(second.point[1]-first.point[1])])
      }
      if(cuts.length===2)paths.push(guide(cuts))
    }
  }
  if(contourCache.size>=8)contourCache.delete(contourCache.keys().next().value!)
  contourCache.set(mu,paths)
  return paths
}

let lastOrbit: {key:string;points:Point[];jacobiDrift:number[];stop?:string}|undefined
export function lagrangeContours(p:Params,t:number){
  const {points,gradient,potential}=rotatingSystem(p.mu),selected=points[p.point]
  const key=JSON.stringify([p.mu,p.point,p.offset])
  if(lastOrbit?.key!==key){
    let state=[selected[0]+p.offset,selected[1],0,0]
    const path:Point[]=[[state[0],state[1]]]
    const jacobi=([x,y,vx,vy]:number[])=>2*potential(x,y)-vx*vx-vy*vy
    const initial=jacobi(state),jacobiDrift=[0],interval=.012
    let h=interval,work=0,stop:string|undefined
    const derivative=([x,y,vx,vy]:number[])=>{
      const [gx,gy]=gradient(x,y)
      return [vx,vy,gx+2*vy,gy-2*vx]
    }
    for(let step=0;step<1000;step++){
      let elapsed=0
      while(interval-elapsed>1e-12){
        const delta=Math.min(h,interval-elapsed)
        const {refined,error}=rk4Estimate(derivative,state,delta)
        if(++work>50000||delta<1e-8){stop='Integration stopped at the step work limit';break}
        if(!Number.isFinite(error)||error>1e-8){h=delta/2;continue}
        elapsed+=delta
        state=refined
        if(error<1e-8/32)h=Math.min(interval,h*2)
      }
      if(stop)break
      path.push([state[0],state[1]])
      jacobiDrift.push(Math.abs(jacobi(state)-initial))
      if(Math.max(Math.abs(state[0]),Math.abs(state[1]))>1.77){stop='Particle left the plotted region';break}
    }
    lastOrbit={key,points:path,jacobiDrift,stop}
  }
  const shown=lastOrbit.points.slice(0,Math.floor(t*1000)+1)
  const marker=shown.at(-1)!
  const {project}=orbitProjection(p)
  const lift=([x,y]:Point):Point=>project([x,y,.85*Math.log(Math.min(8,potential(x,y))/1.4)-.4])
  const surface=()=>[
    bounds(-2.8,-2,2.8,2.18),
    ...Array.from({length:23},(_,i)=>{
      const coordinate=3.6*i/22-1.8
      return [guide(sample(t=>lift([3.6*t-1.8,coordinate]),64),pink),
        guide(sample(t=>lift([coordinate,3.6*t-1.8]),64),pink)]
    }).flat(),
    ...points.flatMap((point,i)=>{
      const [x,y]=lift(point)
      return [dot([x,y],i===p.point?gold:pink,6),label([x,y+(i===1?-.14:.14)],'L'+(i+1))]
    }),
    trace(shown.map(lift),blue),dot(lift(marker),blue,7),
    label([0,-1.54],'Effective potential'),label([0,-1.86],'Log height, capped at peaks'),
  ]
  return scene(p.orbitView?surface():[
    bounds(-1.8,-1.8,1.8,1.8),...contours(p.mu),guide([[-1.8,0],[1.8,0]]),
    disk([-p.mu,0],.065,gold,.9),disk([1-p.mu,0],.032+.05*p.mu,blue,.9),
    bodyLabel([-p.mu,0],'Primary'),bodyLabel([1-p.mu,0],'Secondary'),
    ...points.flatMap(([x,y],i)=>[dot([x,y],i===p.point?gold:pink,6),label([x,y+(i===1?-.13:.13)],'L'+(i+1))]),
    trace(shown,blue),dot(marker,blue,7),
  ],'Released near L'+(p.point+1),'Rotating-frame time '+((shown.length-1)*.012).toFixed(2),
  'Jacobi drift '+lastOrbit.jacobiDrift[shown.length-1].toExponential(2),
  ...(lastOrbit.stop&&shown.length===lastOrbit.points.length?[lastOrbit.stop]:[]))
}

const jupiterAxis=5.204,solarGM=tau*tau
const beltMin=2.1,beltMax=3.45,binCount=36,particleCount=540
const timeStep=.05,stepsPerFrame=84,frameCount=151
const histogramBin=(a:number)=>Math.floor((a-beltMin)/(beltMax-beltMin)*binCount)

type BeltFrame={bins:number[];remaining:number;offChart:number}
const beltCache=new Map<string,BeltFrame[]>()
function asteroidBelt(mass:number,e:number){
  const key=JSON.stringify([mass,e]), cached=beltCache.get(key)
  if(cached)return cached
  const particles=Array.from({length:particleCount},(_,i)=>{
    const a=beltMin+(beltMax-beltMin)*(i+.5)/particleCount
    const longitude=i*2.399963229728653,ecc=.04+.12*((i*37)%101)/100
    const r=a*(1-ecc),v=Math.sqrt(solarGM*(1+ecc)/r)
    return {x:r*Math.cos(longitude),y:r*Math.sin(longitude),vx:-v*Math.sin(longitude),vy:v*Math.cos(longitude),a,active:true}
  })
  const capture=():BeltFrame=>{
    const bins=Array<number>(binCount).fill(0)
    let remaining=0,offChart=0
    for(const particle of particles)if(particle.active){
      const bin=histogramBin(particle.a)
      if(bin>=0&&bin<binCount)bins[bin]++
      else offChart++
      remaining++
    }
    return {bins,remaining,offChart}
  }
  const frames=[capture()]
  if(mass===0)return Array.from({length:frameCount},()=>frames[0])
  const perturberGM=solarGM*.0009543*mass
  const angularSpeed=Math.sqrt((solarGM+perturberGM)/jupiterAxis**3)
  for(let step=0;step<(frameCount-1)*stepsPerFrame;step++){
    const anomaly=eccentricAnomaly((step+.5)*timeStep*angularSpeed,e)
    const jx=jupiterAxis*(Math.cos(anomaly)-e),jy=jupiterAxis*Math.sqrt(1-e*e)*Math.sin(anomaly)
    const jsq=jx*jx+jy*jy
    const indirect=perturberGM/(jsq*Math.sqrt(jsq))
    const record=(step+1)%stepsPerFrame===0
    for(const q of particles)if(q.active){
      // Drift–kick–drift in heliocentric coordinates, including the Sun's acceleration.
      const x=q.x+q.vx*timeStep/2,y=q.y+q.vy*timeStep/2
      const rsq=x*x+y*y
      const invR3=solarGM/(rsq*Math.sqrt(rsq))
      const dx=jx-x,dy=jy-y
      const dsq=Math.max(.04,dx*dx+dy*dy)
      const jupiterForce=perturberGM/(dsq*Math.sqrt(dsq))
      q.vx+=timeStep*(-x*invR3+dx*jupiterForce-jx*indirect)
      q.vy+=timeStep*(-y*invR3+dy*jupiterForce-jy*indirect)
      q.x=x+q.vx*timeStep/2
      q.y=y+q.vy*timeStep/2
      if(!record)continue
      const r=Math.hypot(q.x,q.y), h=q.x*q.vy-q.y*q.vx
      const a=1/(2/r-(q.vx*q.vx+q.vy*q.vy)/solarGM)
      const eccentricity=Math.sqrt(Math.max(0,1-h*h/(solarGM*a)))
      // Use a buffer at the plotted edges so small numerical oscillations do not remove particles.
      if(!Number.isFinite(a)||a<2.02||a>3.53||a*(1-eccentricity)<1.67||a*(1+eccentricity)>4.62)q.active=false
      else q.a=a
    }
    if(record)frames.push(capture())
  }
  if(beltCache.size>=6)beltCache.delete(beltCache.keys().next().value!)
  beltCache.set(key,frames)
  return frames
}

export function resonanceGaps(p:Params,t:number){
  const frames=asteroidBelt(p.mass,p.e), index=Math.round(t*(frames.length-1))
  const initial=frames[0],current=frames[index],width=(beltMax-beltMin)/binCount
  const top=Math.max(22,...frames.flatMap(frame=>frame.bins)), height=(count:number)=>.58*count/top
  const bars=current.bins.flatMap((count,i)=>{
    const left=beltMin+i*width,right=left+width*.94
    const start=height(initial.bins[i])
    return [guide([[left,0],[left,start],[right,start],[right,0]],pink),
      {points:[[left,0],[left,height(count)],[right,height(count)],[right,0]] as Point[],role:'fill' as const,color:blue,opacity:.78,width:0}]
  })
  const resonanceGuides=([[3,'3:1'],[2.5,'5:2']] as const).flatMap(([ratio,name],i)=>{
    if(p.resonance&&p.resonance!==i+1)return []
    const a=jupiterAxis*(1+.0009543*p.mass)**(-1/3)*(1/ratio)**(2/3)
    return [guide([[a,0],[a,.68]],gold),label([a,.73],name)]
  })
  return scene([
    bounds(1.99,-.16,3.55,.9),...bars,...resonanceGuides,guide([[beltMin,0],[beltMax,0]],blue),
    label([beltMin,-.05],'2.10'),label([beltMax,-.05],'3.45'),label([2.775,-.11],'Semimajor axis (AU)'),
    label([2.775,.83],'Outline: initial · Filled: surviving'),
  ],'Elapsed years '+(index*stepsPerFrame*timeStep).toFixed(0),'Surviving particles '+current.remaining+' / '+particleCount,
  ...(current.offChart?['Outside plotted semimajor-axis range '+current.offChart]:[]))
}
