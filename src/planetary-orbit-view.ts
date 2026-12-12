import type {Geometry, Path, Point} from './math.ts'
import type {Params} from './registry.ts'
import {blue,bodyLabel,bounds,disk,dot,gold,guide,label,pink,radians,sample,tau,trace} from './planetary-drawing.ts'

export type SpatialPoint = [number,number,number]

export function inclinedPosition(angle:number,tilt:number,node=0,radius=1):SpatialPoint{
  const along=Math.cos(angle+node)*radius
  const across=Math.sin(angle+node)*radius
  return [along*Math.cos(node)+across*Math.cos(tilt)*Math.sin(node),
    -along*Math.sin(node)+across*Math.cos(tilt)*Math.cos(node),across*Math.sin(tilt)]
}

export function orbitProjection(p:Params,radius=1){
  const azimuth=(p.cameraAzimuth??28)*radians, elevation=(p.cameraElevation??26)*radians
  const ca=Math.cos(azimuth),sa=Math.sin(azimuth),ce=Math.cos(elevation),se=Math.sin(elevation)
  const project=([x,y,z]:SpatialPoint):Point=>[-x*sa+y*ca,-(x*ca+y*sa)*se+z*ce]
  const depth=([x,y,z]:SpatialPoint)=>ce*(x*ca+y*sa)+z*se
  const apparentLine=(points:SpatialPoint[],color?:string)=>guide(points.map(project),color)
  const circle=(radius:number,tilt=0,node=0,color?:string)=>
    guide(sample(t=>project(inclinedPosition(t*tau,tilt,node,radius)),128),color)
  const reference:Path[]=[
    bounds(-radius*1.48,-radius*1.18,radius*1.48,radius*1.18),
    circle(radius),apparentLine([[-radius,0,0],[radius,0,0]]),
    apparentLine([[0,-radius,0],[0,radius,0]]),
  ]
  return {project,depth,reference,apparentLine,circle}
}

export function tidalOrbitView(p:Params,angle:number,relative:number):Path[]{
  const view=orbitProjection(p,1.08), {project}=view
  const moon=inclinedPosition(angle,0), marker=angle+Math.PI+relative
  const facing:SpatialPoint=[moon[0]+.19*Math.cos(marker),moon[1]+.19*Math.sin(marker),0]
  return [
    ...view.reference,view.circle(1,0,0,blue),view.apparentLine([[0,0,0],moon]),
    dot(project([0,0,0]),blue,15),dot(project(moon),pink,12),
    bodyLabel(project([0,0,0]),'Earth'),bodyLabel(project(moon),'Moon'),
    trace([project(moon),project(facing)],gold),dot(project(facing),gold,5),
    label([0,-1.04],'Gold marks the same lunar longitude'),
  ]
}

export function eclipseOrbitView(p:Params,direction:SpatialPoint):Path[]{
  const view=orbitProjection(p,1.12), {project}=view
  const node=p.node*radians, tilt=p.tilt*radians, radius=p.distance/60
  const moon:SpatialPoint=[direction[0]*radius,direction[1]*radius,direction[2]*radius]
  const planeProjection:SpatialPoint=[moon[0],moon[1],0]
  const ground:SpatialPoint=[0,moon[1],moon[2]]
  const source:SpatialPoint=[1.48,0,0]
  const nodePoint=inclinedPosition(-node,tilt,node,radius)
  return [
    ...view.reference,view.circle(radius,tilt,node,blue),
    view.apparentLine([[-nodePoint[0],-nodePoint[1],0],nodePoint],pink),
    view.apparentLine([moon,planeProjection],blue),view.apparentLine([[1.55,0,0],[0,0,0]],gold),
    ...(moon[0]>0?[trace([project(moon),project(ground)],pink)]:[]),
    dot(project(source),gold,9),dot(project([0,0,0]),blue,15),dot(project(moon),pink,8),
    bodyLabel(project(source),'Sun'),bodyLabel(project([0,0,0]),'Earth'),bodyLabel(project(moon),'Moon'),
    label([0,-.95],'Pink line across orbit: lunar nodes'),
    label([0,-1.24],'Gold: direction of sunlight'),
  ]
}

export function venusOrbitView(p:Params,radius:number,encounterAngle:number,frame:number):Path[]{
  const view=orbitProjection(p,1), {project}=view
  const conjunction=inclinedPosition(encounterAngle,p.tilt*radians,0,radius)
  const earth=inclinedPosition(Math.atan2(conjunction[1],conjunction[0]),0)
  const venus=inclinedPosition(encounterAngle+(frame-.5)*.055,p.tilt*radians,0,radius)
  const foot:SpatialPoint=[venus[0],venus[1],0]
  return [
    ...view.reference,view.circle(1,0,0,blue),view.circle(radius,p.tilt*radians,0,pink),
    view.apparentLine([earth,[0,0,0]],gold),view.apparentLine([venus,foot],pink),
    dot(project([0,0,0]),gold,13),dot(project(earth),blue,10),dot(project(venus),pink,8),
    bodyLabel(project([0,0,0]),'Sun'),bodyLabel(project(earth),'Earth'),bodyLabel(project(venus),'Venus'),
  ]
}

export function projectOrbitalGeometry(geometry:Geometry,p:Params,tilt=0):Geometry{
  const {project}=orbitProjection(p)
  const cos=Math.cos(tilt*radians),sin=Math.sin(tilt*radians)
  const transform=([x,y]:Point):Point=>project([x,y*cos,y*sin])
  const paths=geometry.paths.map(path=>{
    if(path.role==='bounds'&&path.points.length===2){
      const [[left,bottom],[right,top]]=path.points
      return {...path,points:([[left,bottom],[right,bottom],[right,top],[left,top]] as Point[]).map(transform)}
    }
    return {...path,points:path.points.map(transform),playbackTip:path.playbackTip&&transform(path.playbackTip)}
  })
  return {...geometry,paths}
}

export function exoplanetOrbitView(p:Params,position:number):Path[]{
  const {project,depth,apparentLine}=orbitProjection(p)
  const star:SpatialPoint=[0,0,0]
  const planet:SpatialPoint=[1.5,position,p.impact]
  const bodies=[{center:star,radius:1,color:gold,name:'Star'}]
  if(Math.abs(position)<=2.35)bodies.push({center:planet,radius:p.radius,color:pink,name:'Planet'})
  bodies.sort((a,b)=>depth(a.center)-depth(b.center))
  return [
    bounds(-2.7,-1.95,2.7,2.1),
    ...bodies.flatMap(({center,radius,color,name})=>{
      const [x,y]=project(center)
      return [disk([x,y],radius,color,1),bodyLabel([x,y+radius],name)]
    }),
    apparentLine([[1.5,-2.4,p.impact],[1.5,2.4,p.impact]],pink),
    apparentLine([[0,0,0],[2.65,0,0]],blue),
    ...(bodies.length===2?[apparentLine([[0,position,p.impact],[2.65,position,p.impact]],blue)]:[]),
    label([0,-1.48],'Blue: toward the observer'),
    label([0,-1.82],'Schematic depth'),
  ]
}
