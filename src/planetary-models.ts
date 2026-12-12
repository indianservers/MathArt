import {lunarOrbit,meanOrbit,meanPlanetElements} from './mean-orbits.ts'
import {lunarDistanceAU,lunarSiderealDays} from './planetary-registry.ts'
import {orbitalPosition,orbitSampling} from './math.ts'
import type {Path, Point} from './math.ts'
import {periods,type Params} from './registry.ts'
import {tau,radians,gold,blue,pink,polarPoint,trace,guide,disk,dot,label,bodyLabel,bounds,sample,circle,scene,eccentricAnomaly} from './planetary-drawing.ts'
import {inclinedPosition,orbitProjection,type SpatialPoint,tidalOrbitView,eclipseOrbitView,venusOrbitView,projectOrbitalGeometry,exoplanetOrbitView} from './planetary-orbit-view.ts'

export function rosettes(p:Params,t:number){
  const orbit=(lap:number):Point=>{
    const f=lap*tau
    return polarPoint((1-p.e**2)/(1+p.e*Math.cos(f)),f+lap*p.advance*radians)
  }
  const extreme=1+p.e
  const paths:Path[]=[bounds(-extreme,-extreme,extreme,extreme),disk([0,0],.045,gold,1)]
  for(let lap=0;lap<p.laps*t;lap++){
    const end=Math.min(lap+1,p.laps*t)
    paths.push(trace(sample(orbit,96,lap,end),[pink,blue,gold][lap%3]))
  }
  const repeat=Array.from({length:360},(_,i)=>i+1).find(laps=>Math.abs(p.advance*laps/360-Math.round(p.advance*laps/360))<1e-9)
  const planet=orbit(p.laps*t)
  paths.push(dot(planet,gold),bodyLabel([0,0],'Sun'),bodyLabel(planet,'Planet'))
  const result=scene(paths,'Revolutions traced '+(p.laps*t).toFixed(2),repeat?'Orientation repeats after '+repeat+' lap'+(repeat===1?'':'s'):'Orientation has no short repeat')
  return p.orbitView?projectOrbitalGeometry(result,p):result
}

export function lunarStitching(p:Params,t:number){
  const {horizon,count,stride}=orbitSampling(p)
  const circular=p.orbitModel===1
  const earth=circular
    ?(days:number):SpatialPoint=>[...orbitalPosition(1,periods[2],days,p.phaseA*radians),0]
    :meanOrbit(meanPlanetElements[2],periods[2],p.phaseA*radians)
  const offset=circular
    ?(days:number):SpatialPoint=>[...orbitalPosition(lunarDistanceAU,lunarSiderealDays,days,p.phaseB*radians),0]
    :lunarOrbit(p.phaseB*radians)
  const project=p.orbitView===1?orbitProjection(p).project:([x,y]:SpatialPoint):Point=>[x,y]
  const pair=(days:number):[Point,Point]=>{
    const base=earth(days)
    const [dx,dy,dz]=offset(days)
    return [project(base),project([base[0]+dx,base[1]+dy,base[2]+dz])]
  }
  const paths:Path[]=[
    guide(sample(days=>project(earth(days)),180,0,periods[2]),blue),
    guide(sample(days=>pair(days)[1],Math.ceil(horizon/lunarSiderealDays*32),0,horizon),pink),
  ]
  const days=horizon*t
  let visible=0
  for(let i=0;i<count&&i*p.interval<=days+1e-9;i+=stride){
    paths.push({role:'chord',points:pair(i*p.interval)})
    visible++
  }
  const [earthNow,moonNow]=pair(days)
  paths.push(
    {role:'body',points:[[0,0]],label:'Sun',color:gold,width:1.35},
    {role:'body',points:[earthNow],label:'Earth',color:blue},
    {role:'body',points:[moonNow],label:'Moon',color:'#d6d5e7',width:.65},
  )
  const result=scene(paths,days.toFixed(1)+' days',visible.toLocaleString()+' visible connection'+(visible===1?'':'s'),
    'Lunar orbital period '+lunarSiderealDays+' days',
    ...(stride>1?['Displayed connections every '+(stride*p.interval)+' days']:[]))
  return result
}

export function tidalLocking(p:Params,t:number){
  const angle=t*tau, relative=p.face*radians+(p.spin-1)*angle
  const primary:Point=[-1.25,0], moon:Point=[primary[0]+Math.cos(angle),Math.sin(angle)]
  const facing=angle+Math.PI+relative
  const marker:Point=[moon[0]+.19*Math.cos(facing),moon[1]+.19*Math.sin(facing)]
  const visible=Math.cos(relative)>=0
  return scene(p.orbitView?tidalOrbitView(p,angle,relative):[
    bounds(-2.55,-1.4,2.3,1.4),guide(circle(1,primary)),guide([primary,moon]),
    disk(primary,.26,blue,.8),disk(moon,.19,'#bcafd9',.8),dot(marker,gold),
    bodyLabel([primary[0],primary[1]+.26],'Earth'),bodyLabel([moon[0],moon[1]+.19],'Moon'),
    disk([1.37,0],.67,'#bcafd9',.75),guide([[1.37,-.67],[1.37,.67]]),
    ...(visible?[dot([1.37+.67*Math.sin(relative),0],gold,8)]:[]),
    label([-1.25,-1.26],'View above the orbit'),label([1.37,-1.02],'View from the planet'),
  ],'Moon spins '+(p.spin*t).toFixed(2),'Surface marker '+(visible?'visible':'behind the limb'))
}

export function analemma(p:Params,t:number){
  const tilt=p.tilt*radians,peri=p.perihelion*radians
  const sun=(fraction:number):Point=>{
    const mean=fraction*tau, E=eccentricAnomaly(mean,p.e)
    const longitude=Math.atan2(Math.sqrt(1-p.e*p.e)*Math.sin(E),Math.cos(E)-p.e)+peri
    const ra=Math.atan2(Math.cos(tilt)*Math.sin(longitude),Math.cos(longitude))
    const difference=mean+peri-ra
    return [Math.atan2(Math.sin(difference),Math.cos(difference))/radians*4,Math.asin(Math.sin(tilt)*Math.sin(longitude))/radians]
  }
  const all=sample(sun,365), [minutes,declination]=sun(t)
  const x=Math.ceil(Math.max(22,...all.map(point=>Math.abs(point[0]))))
  const y=Math.ceil(Math.max(25,p.tilt))
  const plot=([a,b]:Point):Point=>[1.05*a/x,1.3*b/y]
  return scene([
    bounds(-1.55,-1.72,1.55,1.59),guide([[-1.2,0],[1.2,0]]),guide([[0,-1.35],[0,1.35]]),
    guide(all.map(plot)),trace([...all.slice(0,Math.floor(t*365)+1),[minutes,declination] as Point].map(plot)),
    dot(plot([minutes,declination]),gold,7),
    label([0,-1.55],'Apparent − mean solar time (min)'),label([0,1.49],'Solar declination (°)'),label([.24,1.30],y.toFixed(0)),label([.24,-1.3],(-y).toFixed(0)),
    label([-1.05,-.14],String(-x)),label([1.05,-.14],String(x)),
  ],'Day '+(1+Math.round(364*t)),'Solar time offset '+minutes.toFixed(2)+' min','Declination '+declination.toFixed(2)+'°')
}

export function eclipseShadow(p:Params,t:number){
  const phase=(p.span?tau*(t-.5):.11*(t-.5))
  const inclination=p.tilt*radians,node=p.node*radians
  const moon=inclinedPosition(phase,inclination,node)
  const center:Point=[p.distance*moon[1],p.distance*moon[2]]
  const along=p.distance*moon[0], inFront=along>0
  const solarSlope=Math.tan(.267*radians), moonRadius=.2727
  const core=moonRadius-along*solarSlope, penumbra=moonRadius+along*solarSlope
  const offset=Math.hypot(...center)
  const kind=!inFront||offset>=1+penumbra?'No solar eclipse':
    offset>=1+Math.abs(core)?'Partial solar eclipse':Math.abs(core)<1e-12?'Umbra–antumbra transition':core>0?'Total solar eclipse':'Annular solar eclipse'
  const screen:Point=offset>2.5?[2.5*center[0]/offset,2.5*center[1]/offset]:center
  return scene(p.orbitView?eclipseOrbitView(p,moon):[
    bounds(-3,-1.72,3,1.72),guide([[-2.7,0],[2.7,0]]),guide([[0,-1.42],[0,1.42]]),
    disk([0,0],1,'#4a9eef',.7),guide(circle(1),blue),
    bodyLabel([0,1],'Earth'),
    ...(inFront?[disk(screen,penumbra,'#ad90e7',.37),guide(circle(penumbra,screen),pink),
      ...(core===0?[]:[disk(screen,Math.abs(core),core>0?'#160a39':gold,.95)]),dot(screen,pink,3)]:[]),
    label([0,-1.49],'Earth and lunar shadow · Sun-facing view'),
  ],kind,'Moon distance '+p.distance.toFixed(1)+' Earth radii','Shadow axis offset '+offset.toFixed(2)+' Earth radii')
}

const venusRadius=.723,solarAngularRadius=.267*radians,venusDiskRadius=.029
export function venusTransit(p:Params,t:number){
  const synodicYears=1/(365.256/224.701-1)
  const index=Math.min(p.passes-1,Math.floor(t*p.passes)), local=t*p.passes-index
  const longitude=(i:number)=>p.node*radians+i*synodicYears*tau
  const encounter=(i:number)=>{
    const z=inclinedPosition(longitude(i),p.tilt*radians,0,venusRadius)[2]
    const projectedRadius=Math.sqrt(venusRadius**2-z**2)
    return Math.atan2(z,1-projectedRadius)/solarAngularRadius
  }
  const contact=1+venusDiskRadius,height=encounter(index), crosses=Math.abs(height)<=contact
  const shown=Math.sign(height)*(crosses?Math.abs(height):contact+.62*Math.tanh((Math.abs(height)-contact)/4))
  const body:Point=[(local-.5)*3.65,shown]
  const row=Array.from({length:p.passes},(_,i):Path=>dot([.31*(i-(p.passes-1)/2),-1.5],i===index?pink:Math.abs(encounter(i))<=contact?gold:blue,i===index?9:5))
  return scene(p.orbitView?venusOrbitView(p,venusRadius,longitude(index),local):[
    bounds(-2.2,-1.86,2.2,1.9),disk([0,0],1,gold,.86),guide(circle(1),gold),
    guide([[-1.86,shown],[1.86,shown]],pink),disk(body,venusDiskRadius,'#130b31',1),
    bodyLabel([0,1],'Sun'),bodyLabel(body,'Venus'),
    ...row,label([0,-1.72],'Inferior conjunctions'),
  ],'Conjunction '+(index+1)+' of '+p.passes,crosses?'Transit path intersects the Sun':'Pass misses the Sun',
  'Closest offset '+Math.abs(height).toFixed(2)+' solar radii')
}

export function transferWindow(p:Params,t:number){
  const radius=p.target, axis=(1+radius)/2, days=365.256*.5*axis**1.5
  const sweeps=Math.PI*(axis/radius)**1.5
  const wrap=(angle:number)=>((angle%tau)+tau)%tau
  const ideal=wrap(Math.PI-sweeps), phase=p.mode?ideal:p.phase*radians
  const e=Math.abs(radius-1)/(radius+1), start=radius>=1?0:Math.PI
  const craft=(fraction:number):Point=>{
    const anomaly=eccentricAnomaly(start+fraction*Math.PI,e)
    const direction=start===0?1:-1
    return [direction*axis*(Math.cos(anomaly)-e),direction*axis*Math.sqrt(1-e*e)*Math.sin(anomaly)]
  }
  const arrival:Point=[-radius,0], target=polarPoint(radius,phase+t*sweeps)
  const targetArrival=polarPoint(radius,phase+sweeps)
  const miss=Math.hypot(arrival[0]-targetArrival[0],targetArrival[1])
  const earth=polarPoint(1,t*Math.PI*axis**1.5), spacecraft=craft(t)
  const result=scene([
    guide(circle(1),blue),guide(circle(radius),pink),guide(sample(craft),gold),
    trace(sample(craft,120,0,t),gold),guide([arrival,targetArrival],pink),
    disk([0,0],.04,gold,1),dot(earth,blue,7),dot(target,pink,8),dot(spacecraft,gold,7),
    bodyLabel([0,0],'Sun'),bodyLabel(earth,'Earth'),bodyLabel(target,'Target planet'),bodyLabel(spacecraft,'Spacecraft'),
  ],'Transfer day '+(days*t).toFixed(1)+' of '+days.toFixed(1),
  'Ideal target lead '+(ideal/radians).toFixed(2)+'°','Arrival miss '+miss.toFixed(3)+' AU')
  return p.orbitView?projectOrbitalGeometry(result,p):result
}

export function gravityAssist(p:Params,t:number){
  const gm=.55,sign=p.side?-1:1,axis=gm/p.speed**2,e=Math.hypot(1,p.impact/axis)
  const turn=sign*2*Math.atan(gm/(p.impact*p.speed**2))
  const incoming=-Math.PI/2, outgoing=incoming+turn
  const orientation=(incoming+outgoing)/2-sign*Math.PI/2
  const limit=Math.acosh((3.2/axis+1)/e),maxMean=e*Math.sinh(limit)-limit
  const duration=2*maxMean*Math.sqrt(axis**3/gm)
  const cos=Math.cos(orientation),sin=Math.sin(orientation)
  const craft=(fraction:number):Point=>{
    const target=maxMean*(2*fraction-1)
    let low=-limit,high=limit
    for(let i=0;i<40;i++){
      const mid=(low+high)/2
      if(e*Math.sinh(mid)-mid<target)low=mid
      else high=mid
    }
    const anomaly=(low+high)/2
    const x=axis*(e-Math.cosh(anomaly)),y=sign*p.impact*Math.sinh(anomaly)
    return [x*cos-y*sin,x*sin+y*cos]
  }
  const relativeIn=polarPoint(p.speed,incoming),relativeOut=polarPoint(p.speed,outgoing)
  const solarIn:Point=[relativeIn[0]+p.planet,relativeIn[1]],solarOut:Point=[relativeOut[0]+p.planet,relativeOut[1]]
  function arrow(base:Point,velocity:Point,color:string):Path{
    const tip:Point=[base[0]+velocity[0]*.64,base[1]+velocity[1]*.64]
    const angle=Math.atan2(velocity[1],velocity[0])
    const wing=(side:number):Point=>[tip[0]-.14*Math.cos(angle+side*.45),tip[1]-.14*Math.sin(angle+side*.45)]
    return trace([base,tip,wing(1),tip,wing(-1)],color)
  }
  const before=Math.hypot(...solarIn), after=Math.hypot(...solarOut)
  const spacecraft=craft(t)
  const trajectory=[guide(sample(craft)),trace(sample(craft,100,0,t)),dot(spacecraft,gold,8),disk([0,0],.12,pink,.9),
    bodyLabel([0,0],'Planet'),bodyLabel(spacecraft,'Spacecraft')]
  const result=scene([
    bounds(-3.65,-3.6,7.02,3.6),...trajectory,
    label([0,-3.38],'Planet-relative flyby'),
    label([5.15,2.6],'Velocity vectors'),label([5.15,2.07],'Planet frame'),
    dot([5.15,1.5],pink),arrow([5.15,1.5],relativeIn,blue),arrow([5.15,1.5],relativeOut,gold),
    label([5.15,-.3],'Sun frame'),dot([5.15,-.9],pink),
    arrow([5.15,-.9],solarIn,blue),arrow([5.15,-.9],solarOut,gold),
    label([5.15,-2.44],'Blue: incoming'),label([5.15,-2.99],'Gold: outgoing'),
  ],'Turn '+Math.abs(turn/radians).toFixed(1)+'°','Sun-frame speed '+before.toFixed(2)+' → '+after.toFixed(2),'Encounter time '+(t*duration).toFixed(2)+' / '+duration.toFixed(2))
  return p.orbitView?projectOrbitalGeometry({...result,paths:[bounds(-3.65,-3.65,3.65,3.65),...trajectory]},p):result
}

export function blockedFraction(q:number,d:number){
  if(d>=1+q)return 0
  if(d<=1-q)return q*q
  const acos=(value:number)=>Math.acos(Math.max(-1,Math.min(1,value)))
  const starAngle=acos((d*d+1-q*q)/(2*d)),planetAngle=acos((d*d+q*q-1)/(2*d*q))
  const twiceTriangle=Math.sqrt(Math.max(0,(-d+1+q)*(d+1-q)*(d-1+q)*(d+1+q)))/2
  return Math.max(0,Math.min(q*q,(starAngle+q*q*planetAngle-twiceTriangle)/Math.PI))
}

export function exoplanetTransit(p:Params,t:number){
  const halfHours=5
  const position=(f:number)=>(f-.5)*2*halfHours*p.speed
  const x=position(t)
  const chart=(f:number):Point=>[(f-.5)*4,-2.02-5*blockedFraction(p.radius,Math.hypot(position(f),p.impact))]
  const duration=2*Math.sqrt(Math.max(0,(1+p.radius)**2-p.impact**2))/p.speed
  const depth=blockedFraction(p.radius,p.impact)
  return scene(p.orbitView?exoplanetOrbitView(p,x):[
    bounds(-2.6,-3.62,2.6,2),disk([0,0],1,gold,.85),guide([[-2.15,p.impact],[2.15,p.impact]]),
    bodyLabel([0,1],'Star'),
    ...(Math.abs(x)<2.3?[disk([x,p.impact],p.radius,'#171039',1),guide(circle(p.radius,[x,p.impact]),pink),bodyLabel([x,p.impact+p.radius],'Planet')]:[]),
    guide([[-2,-2.02],[2,-2.02]]),guide([[-2,-2.02],[-2,-3.05]]),
    guide(sample(chart,160)),trace(sample(chart,120,0,t),pink),dot(chart(t),gold),
    label([0,-1.78],'Relative brightness'),label([0,-3.43],'Time (hours)'),
    label([-1.95,-3.43],'−5'),label([2,-3.43],'+5'),label([-2.3,-2.02],'100%'),label([-2.32,-3.02],'80%'),
  ],'Current brightness '+(100*(1-blockedFraction(p.radius,Math.hypot(x,p.impact)))).toFixed(2)+'%',
  'Maximum dip '+(100*depth).toFixed(2)+'%','Transit duration '+duration.toFixed(2)+' h')
}

