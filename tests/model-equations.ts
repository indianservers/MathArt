import {meanPlanetElements} from '../src/mean-orbits.ts'
import assert from 'node:assert/strict'
import {TAU,type Geometry} from '../src/math.ts'
import {periods,radii,type Params} from '../src/registry.ts'
import {fieldValue} from '../src/phase2/waves.ts'
import {meshFaceCount,meshTrace,modelFor} from '../src/phase3/mesh.ts'
import {playbackPoints} from '../src/render.ts'

const angle=Math.PI/180
function skyProjection(p:Params,[x,y,z]:number[]){
 const azimuth=(p.cameraAzimuth??28)*angle,elevation=(p.cameraElevation??26)*angle
 return [-x*Math.sin(azimuth)+y*Math.cos(azimuth),
  z*Math.cos(elevation)-(x*Math.cos(azimuth)+y*Math.sin(azimuth))*Math.sin(elevation)]
}
function projectedOrbit(p:Params,x:number,y:number,tilt=0){
 const a=tilt*angle
 return p.orbitView===1?skyProjection(p,[x,y*Math.cos(a),y*Math.sin(a)]):[x,y*Math.cos(a)]
}
function eccentricReference(mean:number,e:number){
 let low=mean-e,high=mean+e
 for(let i=0;i<48;i++){
  const mid=(low+high)/2
  if(mid-e*Math.sin(mid)<mean)low=mid
  else high=mid
 }
 return (low+high)/2
}
function ellipseReference(elements:readonly number[],mean:number,scale:number){
 const [a,e,i,perihelion,node]=elements
 const E=eccentricReference(mean,e)
 const x=a*scale*(Math.cos(E)-e),y=a*scale*Math.sqrt(1-e*e)*Math.sin(E)
 const w=(perihelion-node)*angle,n=node*angle,inc=i*angle
 const u=x*Math.cos(w)-y*Math.sin(w),v=x*Math.sin(w)+y*Math.cos(w)
 return [u*Math.cos(n)-v*Math.cos(inc)*Math.sin(n),u*Math.sin(n)+v*Math.cos(inc)*Math.cos(n),v*Math.sin(inc)]
}
export function checkEquation(id:number,p:Params,time:number,g:Geometry,context:string){
 const near=(actual:number,expected:number)=>{
  assert.ok(Math.abs(actual-expected)<1e-7*Math.max(1,Math.abs(expected)),context+' expected '+expected+' but got '+actual)
 }
 if(id===68){
  const steps=Math.round(p.steps*time),burn=p.view===0?0:p.burn
  let x=p.x,logSlope=0
  for(let i=0;i<burn+steps;i++){
   if(i>=burn)logSlope+=Math.log(Math.abs(p.r-2*p.r*x))
   x=p.r*x*(1-x)
  }
  assert.ok(g.stats?.includes('x = '+x.toFixed(5)),context+' current iterate')
  const actual=g.stats?.find(stat=>stat.startsWith('Estimated Lyapunov '))?.slice('Estimated Lyapunov '.length)
  if(steps===0)assert.equal(actual,'—',context)
  else if(!Number.isFinite(logSlope))assert.equal(actual,'−∞',context)
  else assert.ok(Math.abs(Number(actual)-logSlope/steps)<=.000051,context+' Lyapunov estimate')
 }
 if(id<4){
  const indices=id===2?Array.from({length:p.count},(_,i)=>p['p'+i]):[p.a??2,p.b??1]
  const ratio=id===3?[[1,1],[2,1],[3,2],[5,3],[13,8],[p.numerator,p.denominator]][p.ratio]:undefined
  const phase=(i:number)=>(i===0?p.phaseA:i===1?p.phaseB:0)*angle
  const elliptical=p.orbitModel!==1
  const orbit=(index:number,theta:number)=>{
   const elements=index===8?[.002570,.0549,5.145,0,0]:meanPlanetElements[index]
   const base=elliptical?elements[0]:index===8?.002570:radii[index]
   const radius=index===1&&ratio?(elliptical?meanPlanetElements[2][0]:1)*(ratio[1]/ratio[0])**(2/3):base
   if(elliptical)return ellipseReference([radius,...elements.slice(1)],theta,p.scale)
   return [p.scale*radius*Math.cos(theta),p.scale*radius*Math.sin(theta),0]
  }
  const positions=(days:number)=>{
   const points=indices.map((index,i)=>{
    if(index===8){
     const earth=orbit(2,TAU*days/periods[2]+phase(indices.indexOf(2)))
     const delta=orbit(8,TAU*days/27.322+phase(i))
     return earth.map((value,j)=>value+delta[j])
    }
    const period=ratio&&i===1?periods[2]*ratio[1]/ratio[0]:periods[index]
    return orbit(index,TAU*days/period+phase(i))
   })
   points.push([0,0,0])
   const origin=points[id===1?p.frame-1:-1]??[0,0,0]
   return points.map(point=>{
    const relative=point.map((value,j)=>value-origin[j])
    return p.orbitView===1?skyProjection(p,relative):relative.slice(0,2)
   })
  }
  const days=p.years*periods[2]*time,points=positions(days)
  g.paths.filter(path=>path.role==='body').forEach(({points:[pos]},i)=>{
   pos.forEach((x,j)=>near(x,points[i][j]))
  })
  if(id===1){
   const chords=g.paths.filter(path=>path.role==='chord')
   const stride=Math.ceil((1+Math.floor(p.years*periods[2]/p.interval))/1400)
   for(const i of new Set([0,chords.length-1])){
    const expected=positions(i*stride*p.interval)
    chords[i].points.forEach((point,j)=>point.forEach((coordinate,k)=>near(coordinate,expected[j][k])))
   }
  }
 }
 if(id===6){
  const [x,y]=g.paths.find(path=>path.role==='body')!.points[0]
  const anomaly=eccentricReference(p.phase*angle+TAU*time,p.e)
  const expected=projectedOrbit(p,p.a*(Math.cos(anomaly)-p.e),p.a*Math.sqrt(1-p.e**2)*Math.sin(anomaly),p.tilt)
  near(x,expected[0]);near(y,expected[1])
 }
 if(id===9){
  const points=g.paths.find(path=>!path.role)!.points
  assert.equal(points.length,p.count,context)
  for(const j of [0,1,p.count-1]){
   const theta=j*p.d*angle
   near(points[j][0],Math.cos(p.n*theta)*Math.cos(theta))
   near(points[j][1],Math.cos(p.n*theta)*Math.sin(theta))
  }
 }
 if(id===20){
  const [x,y]=g.paths[0].points.at(-1)!
  near(x,p.r*p.turns*TAU)
  near(y,p.r-p.d)
 }
 if(id===7||id>=16&&id<=23){
  const path=g.paths[0],tip=playbackPoints(path,time).at(-1)!
  assert.ok(path.playbackTip,context+' exact trace head')
  tip.forEach((coordinate,i)=>near(coordinate,path.playbackTip![i]))
  if(id===7)g.paths.find(p=>p.role==='body')?.points[0].forEach((coordinate,i)=>near(tip[i],coordinate))
  if(time===0)assert.equal(playbackPoints(path,time).length,1,context+' trace starts with one point')
 }
 if(id===26)assert.equal(g.paths.length,3**Math.round(p.depth*time),context)
 if(id===27)assert.equal(g.paths[0].points.length-1,3*4**Math.round(p.depth*time),context)
 if(id===30)assert.equal(g.paths[0].points.length-1,2**Math.round(p.depth*time),context)
 if(id===38&&p.mode===2){
  const section=g.paths.find(path=>path.role==='fill')!
  const u=time*p.turns*TAU,r=p.radius*Math.exp(p.growth*(u-p.turns*TAU))
  const q=.30*r*(p.ribs?1+.07*Math.cos(p.ribs*u):1),twist=u*p.twist
  const radial=r+q*Math.cos(twist),vertical=p.rise*(2*time-1)+q*Math.sin(twist)
  const yaw=p.yaw*angle,pitch=p.pitch*angle
  near(section.points[0][0],radial*Math.cos(u+yaw))
  near(section.points[0][1],vertical*Math.cos(pitch)-radial*Math.sin(u+yaw)*Math.sin(pitch))
 }
 if(id===45){
  const modulus=BigInt(p.mod),operand=BigInt(p.operand)
  const residue=(value:bigint)=>(value%modulus+modulus)%modulus
  let value=residue(BigInt(p.start))
  for(let i=0;i<Math.floor(p.steps*time);i++){
   if(p.operation===0)value=residue(value+operand)
   if(p.operation===1)value=residue(value-operand)
   if(p.operation===2)value=residue(value*operand)
   if(p.operation===3)value=residue(value**operand)
  }
  assert.equal(g.stats?.[0],'Residue '+value+' mod '+p.mod,context)
 }
 if(id===51&&p.view===2){
  near(fieldValue(id,p,-1,.25,time),0)
  near(fieldValue(id,p,.25,1,time),0)
 }
 if(id===54){
  const a=p.amp,b=p.amp*p.ratio,scale=Math.max(1,a+b)
  const [, , ,sum,upper,lower]=g.paths
  for(const index of [0,Math.floor(sum.points.length/3),sum.points.length-1]){
   const seconds=(time+(1+sum.points[index][0]/2.5)/2)*p.seconds
   const phi=TAU*p.f1*seconds,psi=TAU*p.f2*seconds+p.phase*angle
   near(sum.points[index][1],(a*Math.sin(phi)+b*Math.sin(psi))/scale)
   const envelope=Math.hypot(a*Math.cos(phi)+b*Math.cos(psi),a*Math.sin(phi)+b*Math.sin(psi))/scale
   near(upper.points[index][1],envelope)
   near(lower.points[index][1],-envelope)
  }
 }
 if(id===50&&p.view===0){
  const x=.23,y=-.61
  let expected=0
  for(let i=0;i<p.count;i++){
   const cycles=Math.hypot(x-p['x'+i],y-p['y'+i])/p['l'+i]-p['f'+i]*time/110
   expected+=p['a'+i]*Math.sin(TAU*cycles+p['p'+i]*angle)
  }
  near(fieldValue(id,p,x,y,time),expected)
 }
 if(id===55&&p.view!==2){
  const active=Array.from({length:p.count},(_,i)=>i).filter(i=>p['v'+i])
  const normalizer=Math.max(1,active.reduce((sum,i)=>sum+p['a'+i],0))
  const waveform=g.paths.at(-1)!.points
  for(const [position,actual] of [waveform[0],waveform[Math.floor(waveform.length/3)],waveform.at(-1)!]){
   const section=p.view===1,x=section?position/2.5+1:0
   const seconds=(time+(section?0:(position/2.5+1)/2))*.025
   const expected=active.reduce((sum,i)=>sum+p['a'+i]*Math.sin(TAU*(x*Math.cos(p['d'+i]*angle)/p['l'+i]-p['f'+i]*seconds)+p['p'+i]*angle),0)
   near(actual,expected/normalizer)
  }
 }
 if(id===74){
  let d=p.p,q=p.q
  while(q)[d,q]=[q,d%q]
  const model=modelFor(id,p,time),lines=model.lines!
  assert.equal(lines.length,d,context)
  const segments=lines[0].length-1,facesPerSweep=model.faces.length/segments
  const elapsed=Math.floor(time*segments)
  const count=meshFaceCount(id,model,time)
  assert.equal(count,elapsed*facesPerSweep,context)
  assert.ok(segments>=16*Math.max(p.p,p.q)/d,context)
  const perComponent=model.vertices.length/d
  lines.forEach((points,i)=>{
   const a=TAU*p.p*time/d,b=TAU*(p.q*time/d+i/p.p)
   const radius=p.radius+p.minor*Math.cos(b)
   const expected=[radius*Math.cos(a),radius*Math.sin(a),p.minor*Math.sin(b)]
   meshTrace(id,p,points,time,i).at(-1)!.forEach((value,k)=>near(value,expected[k]))
   if(count){
    const face=model.faces[count-facesPerSweep+i*facesPerSweep/d]
    assert.ok(face.every(index=>Math.floor(index/perComponent)===i),context+' latest tube segment of component '+i)
   }
  })
 }
 if(id===76){
  const model=modelFor(id,p,time)
  assert.equal(model.vertices.length,2**p.dimension,context)
  assert.equal(model.edges?.length,p.dimension*(2**p.dimension)/2,context)
 }
 if(id===79){
  const model=modelFor(id,p,time),points=model.lines![0],visible=meshTrace(id,p,points,time)
  const expected=[p.ampX*Math.sin(TAU*p.a*time+p.phX*angle),p.ampY*Math.sin(TAU*p.b*time+p.phY*angle),p.ampZ*Math.sin(TAU*p.c*time+p.phZ*angle)]
  if(p.plane)expected[[0,2,1,0][p.plane]]=0
  visible.at(-1)!.forEach((coordinate,i)=>near(coordinate,expected[i]))
  if(!p.plane){
   const segments=points.length-1,facesPerSegment=model.faces.length/segments
   assert.ok(segments>=16*Math.max(p.a,p.b,p.c),context+' samples per period')
   assert.equal(meshFaceCount(id,model,time),Math.floor(time*segments)*facesPerSegment,context+' completed tube segments')
  }
 }
 if(id===80){
  const f=TAU*p.laps*time,r=(1-p.e*p.e)/(1+p.e*Math.cos(f))
  const theta=f+p.advance*angle*p.laps*time
  const expected=projectedOrbit(p,r*Math.cos(theta),r*Math.sin(theta))
  const marker=g.paths.find(path=>path.role==='dots')!.points[0]
  expected.forEach((coordinate,i)=>near(marker[i],coordinate))
  const trail=g.paths.filter(path=>path.role==='trail').at(-1)
  if(trail)expected.forEach((coordinate,i)=>near(trail.points.at(-1)![i],coordinate))
 }
 if(id===81){
  const moon=[Math.cos(TAU*time),Math.sin(TAU*time)]
  const phase=Math.PI+p.face*angle+p.spin*TAU*time
  const markers=g.paths.filter(path=>path.role==='dots')
  const apparent=p.face*angle+(p.spin-1)*TAU*time
  const [x,y]=[moon[0]+.19*Math.cos(phase),moon[1]+.19*Math.sin(phase)]
  if(p.orbitView){
   skyProjection(p,[x,y,0]).forEach((coordinate,i)=>near(markers.at(-1)!.points[0][i],coordinate))
  }else{
   near(markers[0].points[0][0],x-1.25)
   near(markers[0].points[0][1],y)
   assert.equal(markers.length,Math.cos(apparent)>=0?2:1,context)
  }
 }
 if(id===82){
  const mean=TAU*time,eccentric=eccentricReference(mean,p.e),tilt=p.tilt*angle,peri=p.perihelion*angle
  const anomaly=2*Math.atan2(Math.sqrt(1+p.e)*Math.sin(eccentric/2),Math.sqrt(1-p.e)*Math.cos(eccentric/2))
  const longitude=anomaly+peri
  const declination=Math.asin(Math.sin(tilt)*Math.sin(longitude))/angle
  const ra=Math.atan2(Math.cos(tilt)*Math.sin(longitude),Math.cos(longitude))
  const offset=((mean+peri-ra+5*Math.PI)%TAU-Math.PI)/angle*4
  const labels=g.paths.filter(path=>path.role==='text')
  const y=Number(labels.find(path=>path.points[0][1]===1.3)!.label)
  const x=Number(labels.find(path=>path.points[0][0]===1.05)!.label)
  const [actualX,actualY]=g.paths.find(path=>path.role==='dots')!.points[0]
  near(actualX/1.05*x,offset);near(actualY/1.3*y,declination)
 }
 if(id===83){
  const phase=(p.span?TAU:.11)*(time-.5),node=p.node*angle,tilt=p.tilt*angle
  const axial=p.distance*(Math.cos(phase+node)*Math.cos(node)+Math.sin(phase+node)*Math.cos(tilt)*Math.sin(node))
  const offset=p.distance*Math.hypot(Math.sin(phase+node)*Math.cos(tilt)*Math.cos(node)-Math.cos(phase+node)*Math.sin(node),Math.sin(phase+node)*Math.sin(tilt))
  const spread=axial*Math.tan(.267*angle),core=.2727-spread
  const expected=axial<=0||offset>=1+.2727+spread?'No solar eclipse':offset>=1+Math.abs(core)?'Partial solar eclipse':
   Math.abs(core)<1e-12?'Umbra–antumbra transition':core>0?'Total solar eclipse':'Annular solar eclipse'
  assert.equal(g.stats?.[0],expected,context)
  if(p.orbitView){
   const nodes=g.paths[5].points
   for(const [i,sign] of [-1,1].entries()){
    skyProjection(p,[sign*p.distance/60*Math.cos(node),-sign*p.distance/60*Math.sin(node),0])
     .forEach((coordinate,j)=>near(nodes[i][j],coordinate))
   }
  }
 }
 if(id===84){
  const index=Math.min(p.passes-1,Math.floor(time*p.passes))
  const cycle=periods[1]/(periods[2]-periods[1])
  const height=radii[1]*Math.sin(p.tilt*angle)*Math.sin(p.node*angle+index*cycle*TAU)
  const offset=Math.atan2(height,1-Math.sqrt(radii[1]**2-height**2))/(.267*angle)
  const passes=Math.abs(offset)<=1.029
  assert.equal(g.stats?.includes('Transit path intersects the Sun'),passes,context+' grazing classification')
  if(p.orbitView){
   const markers=g.paths.filter(path=>path.role==='dots')
   const longitude=p.node*angle+index*cycle*TAU
   const earthAngle=Math.atan2(Math.sin(longitude)*Math.cos(p.tilt*angle),Math.cos(longitude))
   const planetAngle=longitude+(time*p.passes-index-.5)*.055
   const expected=[skyProjection(p,[Math.cos(earthAngle),Math.sin(earthAngle),0]),skyProjection(p,[
    radii[1]*Math.cos(planetAngle),radii[1]*Math.sin(planetAngle)*Math.cos(p.tilt*angle),radii[1]*Math.sin(planetAngle)*Math.sin(p.tilt*angle),
   ])]
   expected.forEach((point,i)=>point.forEach((coordinate,j)=>near(markers[i+1].points[0][j],coordinate)))
  }else{
   const planet=g.paths.find(path=>path.role==='fill'&&path.color==='#130b31')!
   const meanY=planet.points.reduce((sum,point)=>sum+point[1],0)/planet.points.length
   assert.equal(Math.abs(meanY)<=1.029,passes,context+' displayed disk clears contacts')
   if(passes)near(meanY,offset)
  }
 }
 if(id===85){
  const drift=Number(g.stats?.find(s=>s.startsWith('Jacobi drift '))?.slice(13))
  assert.ok(drift<.02,context+' Jacobi drift '+drift)
 }
 if(id===86){
  const survivors=Number(g.stats?.find(s=>s.startsWith('Surviving particles '))?.split(' ')[2])
  assert.ok(Number.isInteger(survivors)&&survivors>=0&&survivors<=540,context)
  const outside=Number(g.stats?.find(s=>s.startsWith('Outside plotted semimajor-axis range '))?.split(' ').at(-1)??'0')
  const baseline=g.paths.find(path=>path.role==='guide'&&path.points.length===4)!.points[1][1]
  const shown=g.paths.filter(path=>path.role==='fill').reduce((total,path)=>total+15*path.points[1][1]/baseline,0)
  near(shown+outside,survivors)
  if(p.mass===0)assert.equal(survivors,540,context+' unperturbed belt')
 }
 if(id===87){
  const [x,y]=g.paths.filter(path=>path.role==='dots').at(-1)!.points[0]
  const axis=(1+p.target)/2,e=Math.abs(1-p.target)/(1+p.target),direction=p.target>=1?1:-1
  const anomaly=eccentricReference((direction===1?0:Math.PI)+time*Math.PI,e)
  const expected=projectedOrbit(p,direction*axis*(Math.cos(anomaly)-e),direction*axis*Math.sqrt(1-e*e)*Math.sin(anomaly))
  near(x,expected[0]);near(y,expected[1])
 }
 if(id===89){
  const brightness=Number(g.stats?.find(s=>s.startsWith('Current brightness '))?.split(' ')[2].replace('%',''))
  const separation=Math.hypot((time-.5)*10*p.speed,p.impact)
  assert.ok(brightness>=100*(1-p.radius**2)-.0051&&brightness<=100,context)
  if(separation>=1+p.radius)near(brightness,100)
  if(separation<=1-p.radius)near(brightness,Number((100*(1-p.radius*p.radius)).toFixed(2)))
 }
 if(id===90){
  const pair=(days:number)=>{
   const a=TAU*days/periods[2]+p.phaseA*angle,b=TAU*days/27.322+p.phaseB*angle
   const earth=p.orbitModel===1?[Math.cos(a),Math.sin(a),0]:ellipseReference(meanPlanetElements[2],a,1)
   const delta=p.orbitModel===1?[.002570*Math.cos(b),.002570*Math.sin(b),0]:ellipseReference([.002570,.0549,5.145,0,0],b,1)
   return [earth,earth.map((value,j)=>value+delta[j])].map(point=>p.orbitView===1?skyProjection(p,point):point.slice(0,2))
  }
  const horizon=p.years*periods[2],day=horizon*time
  const stride=Math.ceil((1+Math.floor(horizon/p.interval))/1400),step=p.interval*stride
  const chords=g.paths.filter(path=>path.role==='chord')
  const expectedCount=Math.min(Math.floor((day+1e-9)/step),Math.floor(horizon/step))+1
  assert.equal(chords.length,expectedCount,context+' elapsed connections')
  if(stride>1)assert.ok(g.stats?.includes('Displayed connections every '+step+' days'),context)
  const bodies=g.paths.filter(path=>path.role==='body')
  pair(day).forEach((point,i)=>point.forEach((value,j)=>near(bodies[i+1].points[0][j],value)))
  for(const i of new Set([0,Math.floor(chords.length/2),chords.length-1])){
   pair(i*step).forEach((point,j)=>point.forEach((value,k)=>near(chords[i].points[j][k],value)))
  }
 }
}

