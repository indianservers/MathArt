import type {Geometry,Path,Point} from '../math.ts'
import type {Params} from '../registry.ts'
import type {Display} from '../render.ts'
import {PHI,TAU,hue,line,mark,polygon,progress,rad,range} from '../phase2/primitives.ts'
import {gcd} from '../phase2/numbers.ts'
import {project3,type Vec3} from './chaos.ts'

export type MeshModel={vertices:Vec3[];faces:number[][];edges?:[number,number][];lines?:Vec3[][];message?:string;open?:boolean;points?:boolean}
export const plus=(a:Vec3,b:Vec3):Vec3=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const minus=(a:Vec3,b:Vec3):Vec3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const scale=(a:Vec3,f:number):Vec3=>[a[0]*f,a[1]*f,a[2]*f]
export const dot3=(a:Vec3,b:Vec3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const cross3=(a:Vec3,b:Vec3):Vec3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const unit=(a:Vec3)=>scale(a,1/(Math.hypot(...a)||1))
export const mix3=(a:Vec3,b:Vec3,f:number)=>plus(a,scale(minus(b,a),f))
export const centroid=(points:Vec3[])=>scale(points.reduce(plus,[0,0,0]),1/Math.max(1,points.length))
export const mobius=(u:number,v:number,R:number,k:number):Vec3=>[(R+v*Math.cos(k*u/2))*Math.cos(u),(R+v*Math.cos(k*u/2))*Math.sin(u),v*Math.sin(k*u/2)]
export function klein(u:number,v:number,R:number,s=1):Vec3{
 const a=Math.sin(v),b=Math.sin(2*v),r=R+Math.cos(u/2)*a-Math.sin(u/2)*b
 return [s*r*Math.cos(u),s*r*Math.sin(u),s*(Math.sin(u/2)*a+Math.cos(u/2)*b)]
}
export function torus(t:number,p:number,q:number,R:number,r:number,phase=0):Vec3{
 const a=q*t+phase,d=R+r*Math.cos(a)
 return [d*Math.cos(p*t),d*Math.sin(p*t),r*Math.sin(a)]
}
export const lissajous=(t:number,p:Params):Vec3=>[p.ampX*Math.sin(p.a*t+p.phX*rad),p.ampY*Math.sin(p.b*t+p.phY*rad),p.ampZ*Math.sin(p.c*t+p.phZ*rad)]
const lissajousProjection=(t:number,p:Params):Vec3=>{
 const point=lissajous(TAU*t,p)
 if(p.plane)point[[0,2,1,0][p.plane]]=0
 return point
}
function torusComponent(p:Params,t:number,i:number,divisor:number){
 return torus(TAU*t,p.p/divisor,p.q/divisor,p.radius,p.minor,TAU*i/p.p)
}
export const isTubeTrace=(id:number)=>id===74||id===79
export function meshTrace(id:number,p:Params,points:Vec3[],t:number,component=0){
 if(!isTubeTrace(id))return points.slice(0,progress(points.length,t))
 const elapsed=t*(points.length-1),last=Math.floor(elapsed)
 const visible=points.slice(0,last+1)
 if(last<elapsed)visible.push(id===74?torusComponent(p,t,component,gcd(p.p,p.q)):lissajousProjection(t,p))
 return visible
}
export function meshFaceCount(id:number,model:MeshModel,t:number){
 if(!isTubeTrace(id)||!model.faces.length)return progress(model.faces.length,t)
 const segments=model.lines![0].length-1
 return Math.floor(segments*t)*(model.faces.length/segments)
}
export function supershape(phi:number,m:number,a:number,b:number,n1:number,n2:number,n3:number){
 const v=(Math.abs(Math.cos(m*phi/4)/a)**n2+Math.abs(Math.sin(m*phi/4)/b)**n3)**(-1/n1)
 return Math.max(.005,Math.min(7,Number.isFinite(v)?v:7))
}
export const gyroid=(x:number,y:number,z:number)=>Math.sin(x)*Math.cos(y)+Math.sin(y)*Math.cos(z)+Math.sin(z)*Math.cos(x)
export const gyroidResolution=(domain:number,frequency:number,requested:number)=>
 Math.max(Math.round(requested),Math.ceil(8*(2*domain)*frequency/TAU))
function parametric(uCount:number,vCount:number,fn:(u:number,v:number)=>Vec3,uSeam?:'same'|'reverse',vClosed=false,collapseFirstRing=false):MeshModel{
 const vertices:Vec3[]=[],faces:number[][]=[]
 const first=collapseFirstRing?1:0
 const columns=(vClosed?vCount:vCount+1)-first
 const index=(i:number,j:number)=>{
  if(i===uCount&&uSeam){
   i=0
   if(uSeam==='reverse')j=vCount-j
  }
  if(collapseFirstRing&&j===0)return 0
  return i*columns+(vClosed?j%vCount:j)
 }
 if(collapseFirstRing)vertices.push(fn(0,0))
 for(let i=0;i<uCount+(uSeam?0:1);i++)for(let j=first;j<columns+first;j++)vertices.push(fn(i/uCount,j/vCount))
 for(let i=0;i<uCount;i++)for(let j=0;j<vCount;j++){
  const face=[index(i,j),index(i+1,j),index(i+1,j+1),index(i,j+1)]
  faces.push(collapseFirstRing&&j===0?face.slice(1):face)
 }
 return {vertices,faces}
}
export function tube(n:number,w:number,at:(t:number)=>Vec3){
 const vCount=10
 const tangentAt=(t:number)=>{
  const h=.00002,a=at(t),before=at(t-h),after=at(t+h)
  const tangent=minus(after,before)
  if(Math.hypot(...tangent)>1e-10)return unit(tangent)
  return unit(t===1?minus(a,before):minus(after,a))
 }
 const perpendicular=(tangent:Vec3)=>unit(cross3(tangent,Math.abs(tangent[2])>.93?[0,1,0]:[0,0,1]))
 // Transport the frame along the centerline so vertical tangent crossings do not flip the mesh.
 const vertices:Vec3[]=[],faces:number[][]=[]
 const positions=range(n+1).map(i=>at(i/n))
 let current=perpendicular(tangentAt(0))
 const frames:Vec3[]=[],tangents:Vec3[]=[]
 for(let i=0;i<=n;i++){
  const tangent=tangentAt(i/n)
  const projected=minus(current,scale(tangent,dot3(current,tangent)))
  current=Math.hypot(...projected)>1e-10?unit(projected):perpendicular(tangent)
  frames.push(current);tangents.push(tangent)
 }
 const loop=Math.hypot(...minus(positions[0],positions[n]))<1e-6&&dot3(tangents[0],tangents[n])>1-1e-6
 const end=frames[n],start=frames[0]
 const correction=loop?Math.atan2(dot3(tangents[n],cross3(end,start)),dot3(end,start)):0
 for(let i=0;i<n+(loop?0:1);i++){
  const a=positions[i],normal=frames[i],binormal=cross3(tangents[i],normal)
  for(let j=0;j<vCount;j++){
   const phi=TAU*j/vCount+correction*i/n
   vertices.push(plus(a,scale(plus(scale(normal,Math.cos(phi)),scale(binormal,Math.sin(phi))),w)))
   const next=loop?(i+1)%n:i+1
   if(i<n)faces.push([i*vCount+j,next*vCount+j,next*vCount+(j+1)%vCount,i*vCount+(j+1)%vCount])
  }
 }
 return {vertices,faces,lines:[positions],open:!loop}
}
function convexFaces(vertices:Vec3[]){
 const faces:number[][]=[],seen=new Set<string>()
 for(let i=0;i<vertices.length;i++)for(let j=i+1;j<vertices.length;j++)for(let k=j+1;k<vertices.length;k++){
  const a=vertices[i],b=vertices[j],c=vertices[k],normal=unit(cross3(minus(b,a),minus(c,a)))
  if(Math.hypot(...normal)<.5)continue
  const d=vertices.map(v=>dot3(normal,minus(v,a)))
  if(d.some(v=>v>1e-6)&&d.some(v=>v< -1e-6))continue
  const outward=d.some(v=>v>1e-6)?scale(normal,-1):normal
  const face=d.flatMap((v,index)=>Math.abs(v)<1e-6?[index]:[]),key=face.join(',')
  if(seen.has(key))continue
  seen.add(key)
  const center=centroid(face.map(i=>vertices[i])),e=unit(minus(a,center)),f=cross3(outward,e)
  const angle=(i:number)=>{const v=minus(vertices[i],center);return Math.atan2(dot3(v,f),dot3(v,e))}
  faces.push(face.sort((a,b)=>angle(a)-angle(b)))
 }
 return faces
}
export function meshEdges(faces:number[][]):[number,number][]{
 const result=new Map<string,[number,number]>()
 for(const face of faces)face.forEach((a,i)=>{const b=face[(i+1)%face.length];result.set(Math.min(a,b)+','+Math.max(a,b),[a,b])})
 return [...result.values()]
}
const signs=[-1,1]
const cube=signs.flatMap(x=>signs.flatMap(y=>signs.map((z):Vec3=>[x,y,z])))
const ico=signs.flatMap(a=>signs.flatMap((b):Vec3[]=>[[0,a,b*PHI],[a,b*PHI,0],[b*PHI,0,a]]))
const initialSolids:Vec3[][]=[cube.filter(v=>v[0]*v[1]*v[2]>0),cube,[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],[...cube,...signs.flatMap(a=>signs.flatMap((b):Vec3[]=>[[0,a*PHI,b/PHI],[a*PHI,b/PHI,0],[b/PHI,0,a*PHI]]))],ico]
const solidCache=new Map<number,MeshModel>()
export function platonic(kind:number):MeshModel{
 const hit=solidCache.get(kind);if(hit)return hit
 const vertices=(initialSolids[kind]??ico).map(unit),faces=convexFaces(vertices),model={vertices,faces,edges:meshEdges(faces)}
 solidCache.set(kind,model);return model
}
export const planes=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3]] as const
export function rotation4(x:number[],angles:number[]){
 const v=[...x]
 planes.forEach(([a,b],i)=>{const theta=angles[i]??0,c=Math.cos(theta),s=Math.sin(theta),u=v[a],w=v[b];v[a]=c*u-s*w;v[b]=s*u+c*w})
 return v
}
export function cubeTopology(d:number){
 const count=1<<d,vertices=range(count).map(i=>range(4).map(k=>k<d?((i>>k)&1?1:-1):0))
 const edges:[number,number][]=[],faces:number[][]=[],cells:number[][]=[]
 for(let i=0;i<count;i++){
  for(let a=0;a<d;a++)if(!(i&(1<<a))){
   const aBit=1<<a
   edges.push([i,i|aBit])
   for(let b=a+1;b<d;b++)if(!(i&(1<<b))){const bBit=1<<b;faces.push([i,i|aBit,i|aBit|bBit,i|bBit])}
  }
 }
 if(d===4)for(let axis=0;axis<4;axis++)for(let bit=0;bit<2;bit++)cells.push(range(16).filter(i=>((i>>axis)&1)===bit))
 return {vertices,edges,faces,cells}
}
const tetrahedra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]]
const delta:Vec3[]=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]]
export function isoMesh(n:number,lo:Vec3,hi:Vec3,field:(p:Vec3)=>number):MeshModel{
 const grid=new Float32Array((n+1)**3),step:Vec3=scale(minus(hi,lo),1/n),size=n+1
 const idx=(x:number,y:number,z:number)=>(z*size+y)*size+x
 const xyz=(x:number,y:number,z:number):Vec3=>[lo[0]+x*step[0],lo[1]+y*step[1],lo[2]+z*step[2]]
 for(let z=0;z<=n;z++)for(let y=0;y<=n;y++)for(let x=0;x<=n;x++)grid[idx(x,y,z)]=field(xyz(x,y,z))
 const faces:number[][]=[],vertices:Vec3[]=[]
 let invalid=0
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const v=delta.map(([a,b,c])=>grid[idx(x+a,y+b,z+c)])
  if(v.some(a=>!Number.isFinite(a))){invalid++;continue}
  if(v.every(a=>a>=0)||v.every(a=>a<0))continue
  const coords=delta.map(([a,b,c])=>xyz(x+a,y+b,z+c))
  for(const tet of tetrahedra){
   const inside=tet.filter(i=>v[i]<0),outside=tet.filter(i=>v[i]>=0)
   if(!inside.length||!outside.length)continue
   const start=vertices.length
   for(const a of inside)for(const b of outside)vertices.push(mix3(coords[a],coords[b],v[a]/(v[a]-v[b])))
   const candidates=vertices.length-start===3?[[start,start+1,start+2]]:[[start,start+1,start+2],[start+1,start+3,start+2]]
   const dir=minus(centroid(outside.map(i=>coords[i])),centroid(inside.map(i=>coords[i])))
   for(const face of candidates){
    const [a,b,c]=face.map(i=>vertices[i])
    if(Math.hypot(...cross3(minus(b,a),minus(c,a)))<1e-10)continue
    faces.push(dot3(cross3(minus(b,a),minus(c,a)),dir)<0?face.slice().reverse():face)
   }
  }
 }
 return {vertices,faces,open:true,message:invalid?invalid+' non-finite cells omitted':undefined}
}
const meshCache=new Map<string,MeshModel>()
export function modelFor(id:number,p:Params,t=1):MeshModel{
 const key=JSON.stringify([id,Object.entries(p).filter(([k])=>!['yaw','pitch','roll','material','color','opacity','projection','spin','exposure','overlay'].includes(k)),id===76?t:1])
 const stored=meshCache.get(key);if(stored)return stored
 let model:MeshModel
 const n=Math.round(p.res),steps=n*5
 if(id===72){
  const disk=p.twists===0&&p.width===p.radius
  model=parametric(n*2,Math.max(6,Math.round(n/4)),(u,v)=>mobius(u*TAU,(v*2-1)*p.width,p.radius,p.twists),p.twists%2?'reverse':'same',false,disk)
  model.open=true
  if(p.trace===2)model.lines=[range(steps+1).map(j=>mobius(TAU*j/steps,0,p.radius,p.twists))]
  if(p.trace===1){
   const turns=p.twists%2?2:1,offsets=p.twists%2||disk?[1]:[-1,1]
   model.lines=offsets.map(sign=>range(steps*turns+1).map(j=>mobius(TAU*j/steps,p.width*sign,p.radius,p.twists)))
  }
  if(disk)model.message='Disk · inner radius is zero'
 }else if(id===73){
  const full=p.section===1?.5:1
  model=parametric(n*2,n,(u,v)=>klein(u*TAU*full,v*TAU,p.radius,p.scale),p.section===0?'reverse':undefined,true)
  model.open=p.section!==0
  if(p.section===2){model.faces=[];model.lines=range(8).map(i=>range(n*3+1).map(j=>klein(i*TAU/8,TAU*j/(n*3),p.radius,p.scale)))}
 }else if(id===74){
  const d=gcd(p.p,p.q),segments=Math.max(steps,16*Math.max(p.p,p.q)/d)
  const parts=range(d).map(i=>tube(segments,p.width,t=>torusComponent(p,t,i,d)))
  model={vertices:[],faces:[],lines:[]}
  const offsets=parts.map(part=>{
   const start=model.vertices.length
   model.vertices.push(...part.vertices);model.lines!.push(part.lines![0])
   return start
  })
  const facesPerSegment=parts[0].faces.length/segments
  for(let i=0;i<segments;i++){
   const start=i*facesPerSegment
   parts.forEach((part,j)=>{
    for(const face of part.faces.slice(start,start+facesPerSegment))model.faces.push(face.map(index=>index+offsets[j]))
   })
  }
  model.message=d+' '+(d===1?'component':'components')+' · ('+p.p+', '+p.q+')'
 }else if(id===75){
  const original=platonic(p.solid),vertices=original.vertices.map(v=>scale(v,p.scale*1.85))
  const centers=original.faces.map(face=>centroid(face.map(i=>vertices[i])))
  if(p.explode){
   const faces=original.faces.map((face,i)=>face.map(j=>plus(vertices[j],scale(unit(centers[i]),p.explode))))
   let index=0
   model={vertices:faces.flat(),faces:faces.map(f=>f.map(()=>index++)),open:true}
  }else model={vertices,faces:original.faces,edges:original.edges}
  if(p.dual===1){
   const dual=convexFaces(centers)
   model.lines=meshEdges(dual).map(([a,b])=>[centers[a],centers[b]])
  }else if(p.dual){
   const r=p.dual===2?p.scale*1.85:Math.hypot(...centers[0])
   model.lines=range(3).map(axis=>range(100).map(j=>{const v:Vec3=[0,0,0],a=j*TAU/99;v[(axis+1)%3]=r*Math.cos(a);v[(axis+2)%3]=r*Math.sin(a);return v}))
  }
  model.message='V '+original.vertices.length+' · E '+original.edges!.length+' · F '+original.faces.length+' · χ = 2'
 }else if(id===76){
  const {vertices,edges,faces,cells}=cubeTopology(p.dimension)
  const angles=['XY','XZ','XW','YZ','YW','ZW'].map((key,i)=>(p[key]+(i===2?(t-1)*70:0))*rad)
  const selected=cells[p.cell-1]
  model={vertices:vertices.map(v=>{
   const [x,y,z,w]=rotation4(v,angles),f=p.distance/(p.distance-p.strength*w)
   return [x*f,y*f,z*f]
  }),edges,faces:selected?faces.filter(face=>face.every(v=>selected.includes(v))):[],points:true,message:vertices.length+' vertices · '+edges.length+' edges · '+faces.length+' faces · '+(p.dimension===4?'8 cubical cells':p.dimension+'D stage'),open:true}
 }else if(id===77){
  const calc=(u:number,v:number):Vec3=>{
   const a=supershape(u,p.m,p.a,p.b,p.n1,p.n2,p.n3),b=supershape(v,p.vM,p.a,p.b,p.v1,p.v2,p.v3)
   return scale([a*Math.cos(u)*b*Math.cos(v),a*Math.sin(u)*b*Math.cos(v),b*Math.sin(v)],p.scale)
  }
  model=p.section?{vertices:[],faces:[],lines:[range(steps+1).map(i=>calc(TAU*i/steps-Math.PI,0))],open:true}:parametric(n*2,n,(u,v)=>calc(u*TAU-Math.PI,v*Math.PI-Math.PI/2))
 }else if(id===78){
  const d=p.domain,resolution=gyroidResolution(d,p.frequency,n)
  model=isoMesh(resolution,[-d,-d,-d],[d,d,-d+2*d*p.slice],([x,y,z])=>gyroid(x*p.frequency,y*p.frequency,z*p.frequency)-p.threshold)
  if(!model.faces.length)model.message='No level-set crossing on the sampled grid'
  else if(resolution>n)model.message='Grid refined to '+resolution+' cells per axis to resolve the wavelength'
 }else{
  const frequencies=p.plane===1?[p.a,p.b]:p.plane===2?[p.a,p.c]:p.plane===3?[p.b,p.c]:[p.a,p.b,p.c]
  const segments=Math.max(steps,Math.ceil(16*Math.max(...frequencies)))
  const at=(v:number)=>lissajousProjection(v,p)
  model=p.plane?{vertices:[],faces:[],lines:[range(segments+1).map(i=>at(i/segments))],open:true}:tube(segments,p.width,at)
  model.message=frequencies.every(Number.isInteger)?'Periodic over 2π':'One 2π interval · noninteger frequency'
 }
 if(meshCache.size>=10)meshCache.delete(meshCache.keys().next().value!)
 meshCache.set(key,model);return model
}
const contourCache=new WeakMap<MeshModel,Vec3[][]>()
export function meshContours(model:MeshModel){
 const cached=contourCache.get(model)
 if(cached)return cached
 let min=Infinity,max=-Infinity
 for(const vertex of model.vertices){min=Math.min(min,vertex[2]);max=Math.max(max,vertex[2])}
 const contours:Vec3[][]=[]
 if(max-min>1e-9)for(const level of [1,2,3,4,5].map(i=>min+(max-min)*i/6)){
  for(const face of model.faces){
   const hits:Vec3[]=[]
   for(let i=0;i<face.length;i++){
    const a=model.vertices[face[i]],b=model.vertices[face[(i+1)%face.length]]
    if((a[2]<level)===(b[2]<level))continue
    hits.push(mix3(a,b,(level-a[2])/(b[2]-a[2])))
   }
   for(let i=1;i<hits.length;i+=2)contours.push([hits[i-1],hits[i]])
  }
 }
 contourCache.set(model,contours)
 return contours
}
export function meshGeometry(id:number,p:Params,t:number,d?:Display):Geometry{
 const model=modelFor(id,p,t),paths:Path[]=[],flat=model.vertices.length?model.vertices:model.lines?.flat()??[]
 const sampleStep=Math.max(1,Math.ceil(flat.length/1500))
 const samples=flat.filter((_,i)=>i%sampleStep===0)
 const radius=Math.max(1,...samples.map(v=>Math.hypot(...v))),yaw=p.yaw+p.spin*(t-1)
 const roll=-(p.roll??0)*rad,cs=Math.cos(roll),sn=Math.sin(roll)
 const axis=(v:Vec3):Point=>{
  const [x,y]=project3(v,yaw,p.pitch,!!p.projection,Math.max(6,radius*3))
  return [x*cs-y*sn,x*sn+y*cs]
 }
 const wire=d?.meshWireframe||p.material===4
 const transparent=d?.meshTransparent||p.material===3
 paths.push({role:'bounds',points:samples.map(axis)})
 const len=meshFaceCount(id,model,t),skip=Math.max(1,Math.ceil(len/2150)),faces:{poly:Path;z:number}[]=[]
 for(let i=0;i<len;i+=skip){
  const v=model.faces[i].map(j=>model.vertices[j]),center=centroid(v),points=v.map(axis),a=Math.abs(dot3(unit(cross3(minus(v[1],v[0]),minus(v[2],v[0]))),[.45,.45,.6]))
  const color=hue(p.color+120*(i/Math.max(len,1))+(center[2]/radius)*48,45+a*27)
  faces.push({poly:wire?line([...points,points[0]],color,.5):polygon(points,color,p.opacity*(transparent?.38:.69),.3),z:center[1]*Math.cos(yaw*rad)+center[0]*Math.sin(yaw*rad)+.3*center[2]})
 }
 if((d?.meshGrid??p.overlay===1)&&flat.length){
  const floor=-radius*.95,size=radius*1.1
  for(let i=-5;i<=5;i++){
   const x=i/5*size
   paths.push({role:'guide',points:[axis([x,-size,floor]),axis([x,size,floor])],color:'#6653a7'})
   paths.push({role:'guide',points:[axis([-size,x,floor]),axis([size,x,floor])],color:'#6653a7'})
  }
 }
 paths.push(...faces.sort((a,b)=>a.z-b.z).map(q=>q.poly))
 if(model.edges)for(const [a,b] of model.edges)paths.push(line([axis(model.vertices[a]),axis(model.vertices[b])],'#9ad9ff',1.35))
 if(model.lines)model.lines.forEach((line3,i)=>{const visible=meshTrace(id,p,line3,t,i);paths.push(line(visible.map(axis),hue(p.color+90+i*35,80),1.33),mark([axis(visible.at(-1)!)],'#ffe3a0',4))})
 if((d?.meshNormals||p.overlay===3)&&model.faces.length){
  for(let i=0;i<len;i+=Math.max(1,Math.ceil(len/240))){
   const vertices=model.faces[i].map(j=>model.vertices[j]),center=centroid(vertices)
   const normal=unit(cross3(minus(vertices[1],vertices[0]),minus(vertices[2],vertices[0])))
   paths.push(line([axis(center),axis(plus(center,scale(normal,radius*.09)))],'#7ef6ff',.7))
  }
 }
 if(d?.meshContours)for(const contour of meshContours(model))paths.push(line(contour.map(axis),'#f6b8ff',.85))
 if(model.points||p.overlay===2)paths.push(mark(model.vertices.filter((_,i)=>i%Math.max(1,Math.ceil(model.vertices.length/700))===0).map(axis),'#ffc9f1',(p.dot??2)+1))
 return {paths,stats:[model.message??model.faces.length.toLocaleString()+' mesh faces',model.open?'Open geometry':'Procedural model',model.message?model.vertices.length.toLocaleString()+' sampled vertices':'Resolution '+p.res]}
}
