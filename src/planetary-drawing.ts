import type {Geometry, Path, Point} from './math.ts'

export const tau = 2*Math.PI
export const radians = Math.PI/180
export const gold = '#ffd17b'
export const blue = '#7adfff'
export const pink = '#e7a4ff'
export const polarPoint = (r:number,a:number):Point => [r*Math.cos(a),r*Math.sin(a)]
export const trace = (points:Point[], color=blue):Path => ({points,color})
export const guide = (points:Point[], color?:string):Path => ({points,color,role:'guide'})
export const disk = (center:Point,r:number,color:string,opacity=.5):Path =>
  ({points:circle(r,center),color,opacity,role:'fill',width:0})
export const dot = (center:Point,color:string,width=5):Path => ({points:[center],role:'dots',color,width})
export const label = (center:Point,text:string):Path => ({points:[center],label:text,role:'text'})
export const bodyLabel = (center:Point,text:string):Path => ({...label(center,text),bodyLabel:true})
export const bounds = (left:number,bottom:number,right:number,top:number):Path =>
  ({points:[[left,bottom],[right,top]],role:'bounds'})
export const sample = (fn:(t:number)=>Point,count=120,from=0,to=1):Point[] =>
  Array.from({length:count+1},(_,i)=>fn(from+(to-from)*i/count))
export const circle = (r:number,[x,y]:Point=[0,0]):Point[] =>
  sample(t=>[x+r*Math.cos(t*tau),y+r*Math.sin(t*tau)],72)
export const scene = (paths:Path[],...stats:string[]):Geometry => ({paths,stats})

export function eccentricAnomaly(mean:number,e:number){
  let value=mean
  for(let i=0;i<8;i++)value-=(value-e*Math.sin(value)-mean)/(1-e*Math.cos(value))
  return value
}

