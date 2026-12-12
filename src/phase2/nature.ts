import type {Geometry,Path,Point} from '../math.ts'
import type {Params} from '../registry.ts'
import {PHI,TAU,add,frame,guide,hue,line,mark,mix,mul,polar,polygon,progress,rad,range,regular,sample,spin} from './primitives.ts'

export function fibonacci(count:number,a=0,b=1){
 const values=[a,b]
 for(let i=2;i<count;i++)values.push(values[i-2]+values[i-1])
 return values.slice(0,count)
}
export const vogel=(index:number,angle:number,c=1):Point=>polar(c*Math.sqrt(index),angle*index*rad)
export const logRadius=(a:number,b:number,t:number)=>a*Math.exp(b*t)
export const archRadius=(a:number,gap:number,t:number)=>a+gap*t/TAU
const rect=(x:number,y:number,w:number,h:number):Point[]=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
const closed=(p:Point[])=>[...p,p[0]]
type Point3=[number,number,number]
function camera([x,y,z]:Point3,yaw:number,pitch:number):[Point,number]{
 const a=yaw*rad,b=pitch*rad,u=x*Math.cos(a)-y*Math.sin(a),v=x*Math.sin(a)+y*Math.cos(a)
 return [[u,z*Math.cos(b)-v*Math.sin(b)],z*Math.sin(b)+v*Math.cos(b)]
}
export function shellPoint(p:Params,u:number,v:number):Point3{
 const end=p.turns*TAU,r=p.radius*Math.exp(p.growth*(u-end))
 const rib=p.ribs===0?1:1+.07*Math.cos(p.ribs*u),q=.30*r*rib
 const [radial,vertical]=spin([q*Math.cos(v),q*p.aspect*Math.sin(v)],u*p.twist)
 return [(r+radial)*Math.cos(u),(r+radial)*Math.sin(u),p.rise*(u/end-.5)*2+vertical]
}
function fibonacciView(p:Params,t:number):Geometry{
 const paths:Path[]=[], boxes:{points:Point[];center:Point;angle:number;size:number}[]=[]
 let x=0,y=0,w=p.first,h=p.second
 const squareSeed=p.first===p.second
 if(squareSeed)boxes.push({points:rect(0,0,w,h),center:[0,0],angle:0,size:w})
 const additions=p.count-boxes.length
 for(let i=0;i<additions;i++){
  const side=i%4,len=side%2?w:h
  const bx=side===0?x+w:side===2?x-h:x
  const by=side===1?y+h:side===3?y-w:y
  const center:Point=[[bx,by+len],[bx,by],[bx+len,by],[bx+len,by+len]][side] as Point
  boxes.push({points:rect(bx,by,len,len),center,angle:(side-1)*Math.PI/2,size:len})
  if(side%2===0){w+=len;if(side===2)x-=len}else{h+=len;if(side===3)y-=len}
 }
 const convert=([a,b]:Point)=>spin([a,p.cw?-b:b],p.rot*rad)
 paths.push({role:'bounds',points:rect(x,y-(p.chart?h*.31:0),w,h*(p.chart?1.31:1)).map(convert)})
 if(p.tiles&&!squareSeed)paths.push(guide(closed(rect(0,0,p.first,p.second)).map(convert)))
 const visible=boxes.slice(0,progress(boxes.length,t))
 visible.forEach((box,i)=>{
  if(p.tiles)paths.push({...polygon(box.points.map(convert),hue(252+i*13),.24),label:'Square · side '+box.size})
  const reversed=i===0&&squareSeed
  const from=box.angle+(reversed?Math.PI/2:0),to=box.angle+(reversed?0:Math.PI/2)
  const amount=Math.min(1,Math.max(0,t*boxes.length-i))
  paths.push(line(sample(a=>convert(add(box.center,polar(box.size,a))),35,from+(to-from)*amount,from),'#ffc45e',1.8))
  if(p.labels&&box.size/Math.max(w,h)>.037)paths.push({role:'text',points:[convert(mix(box.points[0],box.points[2]))],label:String(box.size)})
 })
 if(p.chart){
  const width=w*.62,v=visible.map(o=>o.size)
  const a=v.slice(1).map((size,i):Point=>[x+i/Math.max(1,boxes.length-2)*width,y-h*.23+(size/v[i]-1.6)*h*.12]).map(convert)
  const phiY=y-h*.23+(PHI-1.6)*h*.12
  paths.push(guide([[x,phiY],[x+width,phiY]].map(pt=>convert(pt as Point))),line(a,'#fbd482'))
  if(a.length)paths.push({role:'text',points:[convert([x+width,y-h*.29])],label:'Fₙ / Fₙ₋₁ → φ'})
 }
 const seq=visible.map(o=>o.size)
 const sequence=squareSeed?seq:[p.first,...seq]
 return {paths,stats:['Squares '+seq.length,'Sequence '+sequence.slice(-5).join(', '),...(sequence.length>1?['Latest ratio '+(sequence.at(-1)!/sequence.at(-2)!).toFixed(6)]:[])]}
}
function golden(p:Params,t:number):Geometry{
 const paths:Path[]=[],angle=p.rot*rad
 if(p.mode===0){
  let x=-p.ratio/2,y=-.5,w=p.ratio,h=1
  const exact=Math.abs(p.ratio-PHI)<1e-9
  const boundary=rect(x,y,w,h)
  const frameProgress=Math.min(4,t/.08*4),edge=Math.floor(frameProgress)
  const outline=closed(boundary).slice(0,edge+1)
  if(edge<4)outline.push(mix(boundary[edge],boundary[(edge+1)%4],frameProgress-edge))
  paths.push({role:'bounds',points:rect(x-.09,y-.09,w+.14,h+.14)},line(outline,'#ffbc50',1.35))
  const tiles=Math.min(p.depth,Math.floor(Math.max(0,(t-.08)/.47)*p.depth))
  for(let i=0;i<tiles;i++){
   const size=Math.min(w,h)
   if(size<1e-6)break
   const k=i%4,wide=w>=h,xx=wide&&k>=2?x+w-size:x,yy=!wide&&k%3===1?y+h-size:y
   const corners=rect(xx,yy,size,size)
   if(p.tiles!==0){
    paths.push({...polygon(corners,hue(235+i*24),.25),label:'Square '+(i+1)+' · side '+size.toFixed(6)})
    if(size>.115)paths.push({role:'text',points:[mix(corners[0],corners[2])],label:size.toFixed(3)})
   }
   if(exact&&p.spiral!==0){
    const [center,start]=[[corners[1],Math.PI],[corners[0],Math.PI/2],[corners[3],0],[corners[2],-Math.PI/2]][k] as [Point,number]
    const amount=Math.max(0,Math.min(1,(t-.50)/.29*p.depth-i))
    if(amount>0)paths.push({...line(sample(a=>add(center,polar(size,a)),48,start-Math.PI/2*amount,start),'#ffb933',2.1),role:'trail'})
   }
   if(wide){w-=size;if(xx===x)x+=size}else{h-=size;if(yy===y)y+=size}
  }
  if(t>.81){
   paths.push({role:'guide',points:[[boundary[0][0],-.59],[boundary[1][0],-.59]],label:p.ratio.toFixed(6)+(exact?' (φ)':'')})
   paths.push({role:'guide',points:[[boundary[0][0]-.09,-.5],[boundary[0][0]-.09,.5]],label:'1.000'})
  }
 }else if(p.mode===1){
  let left:Point=[-.5,0],right:Point=[.5,0],apex:Point=[0,Math.sqrt(PHI*PHI-.25)]
  paths.push({...polygon([left,right,apex],'#f2c463',.26),label:'Golden triangle · leg/base = φ'})
  for(let i=0;i<Math.floor(p.depth*t);i++){
   const cut=mix(apex,right,1/PHI)
   paths.push(guide([left,cut],'#ffd990'))
   apex=left
   left=right
   right=cut
  }
 }else if(p.mode===4){
  const rate=2*Math.log(PHI)/Math.PI
  paths.push(line(sample(a=>polar(logRadius(.2,rate,a),a),500,p.depth*Math.PI/2),'#ecca72'))
  return {paths:paths.map(o=>({...o,points:o.points.map(pt=>spin(pt,angle))})),progressive:true,stats:['φ = '+PHI.toFixed(8),'Quarter-turn factor φ']}
 }else if(p.mode===5){
  const angle=TAU/PHI**2,rays=Math.floor(18*t)
  paths.push(frame(),line(closed(regular(180)),'#dbab62'))
  for(let i=0;i<rays;i++)paths.push(line([[0,0],polar(1,i*angle)],i%2?'#a883ff':'#ffbc52',.8))
  paths.push({...line(sample(a=>polar(.4,a),56,angle),'#ffbc52',2),role:'trail'})
  paths.push({role:'text',points:[polar(.57,angle/2)],label:'137.507764°'})
 }else{
  const v=regular(5,1,Math.PI/2)
  paths.push(polygon(v,'#36dba5',.15))
  if(p.mode===3)for(let i=0;i<progress(5,t);i++)paths.push(line([v[i],v[(i+2)%5]],'#efba6a'))
 }
 const stats=p.mode===0?['Aspect '+p.ratio.toFixed(6),'Δφ '+(p.ratio-PHI).toFixed(6),...(Math.abs(p.ratio-PHI)<1e-9?['Quarter-circle approximation']:['Width : height compared with φ'])]:p.mode===1?['Equal side / base = φ','Apex 36° · base angles 72°']:p.mode===5?['360° / φ² = 137.507764°']:['Diagonal / side = φ']
 return {paths:paths.map(o=>({...o,points:o.points.map(pt=>spin(pt,angle))})),stats}
}
export function nature(id:number,p:Params,t:number):Geometry{
 if(id===32)return fibonacciView(p,t)
 if(id===33)return golden(p,t)
 if(id===34){
  const total=Math.round(p.count),amount=progress(total,t),c=p.spacing/Math.sqrt(total)
  const pts=range(amount).map(i=>spin(vogel(i,p.angle,c),p.rot*rad))
  const paths:Path[]=[frame()]
  const bands=Array.from({length:12},()=>[] as Point[])
  pts.forEach((v,i)=>bands[Math.min(11,Math.floor(12*(p.color===1?(Math.atan2(v[1],v[0])+Math.PI)/TAU:p.color===2?Math.sqrt(i/total):i/total)))].push(v))
  bands.forEach((band,i)=>paths.push(mark(band,hue(p.color===1?28+i*9:112-i*7.5,43+i%3*7),p.dot+1)))
  const step=[0,13,21,34][p.family]
  if(step)for(const stride of [step,step===13?21:step===21?34:55])for(let i=0;i<stride;i++)paths.push(guide(pts.filter((_,j)=>j%stride===i),stride===step?'#77edbd':'#ffce73'))
  return {paths,stats:[amount+' seeds','Divergence '+p.angle.toFixed(6)+'°',...(step?['Illustrative '+step+'-step overlay']:[])]}
 }
 if(id===35){
  const paths:Path[]=[{role:'bounds',points:[[-p.radius,-p.height*.64],[p.radius,p.height*.64]]}]
  const total=Math.round(p.count),scales=range(progress(total,t)).map(i=>{
   const z=(i+.65)/(total+1.3),a=i*p.angle*rad,r=p.radius*Math.sin(Math.PI*z)**p.taper
   if(p.mode===2){
    const x=(a/TAU%1)*2-1,y=(z-.5)*p.height
    return {poly:regular(4,p.size*.58,0,[x,y]),center:[x,y] as Point,depth:i,color:hue(33+i%9*9)}
   }
   const center=camera([r*Math.cos(a),r*Math.sin(a),(z-.5)*p.height],p.yaw,p.pitch)
   const vx=Math.cos(a),vy=Math.sin(a),siz=p.size*(.45+.55*Math.sin(Math.PI*z))
   const poly=([[0,-1],[.65,-.28],[.77,.24],[0,1],[-.77,.24],[-.65,-.28]] as Point[]).map(([u,v])=>camera([r*vx-u*siz*vy+siz*.13*vx,r*vy+u*siz*vx+siz*.13*vy,(z-.5)*p.height+v*siz],p.yaw,p.pitch)[0])
   return {poly,center:center[0],depth:center[1],color:hue(32+z*109,43+Math.min(45,Math.max(0,center[1]*24+19)))}
  })
  const step=[0,8,13,21][p.family]
  if(step)for(let i=0;i<step;i++)paths.push(guide(scales.filter((_,j)=>j%step===i).map(s=>s.center),'#ffd086'))
  for(const o of [...scales].sort((a,b)=>a.depth-b.depth))paths.push(p.mode===1?line(closed(o.poly),o.color,.5):polygon(o.poly,o.color,.81,.55))
  return {paths,stats:[scales.length+' scales','Divergence '+p.angle.toFixed(3)+'°',p.mode===2?'Unwrapped angular coordinate':'Orthographic projection']}
 }
 if(id===36||id===37){
  const fn=(a:number,i=0)=>polar(id===36?logRadius(p.radius,p.growth,a):archRadius(p.radius,p.spacing,a),(id===36&&!p.cw?-a:a)+p.rot*rad+i*TAU/(p.arms??1))
  const end=p.turns*TAU
  const paths:Path[]=range(p.arms??1).map(i=>line(sample(a=>fn(a,i),p.samples??800,end),undefined,1.8))
  if(id===36){
   for(let i=1;i<(p.comparisons??1);i++)paths.push(line(sample(a=>polar(logRadius(p.radius,p.growth*(1-i*.16),a),(p.cw?a:-a)+p.rot*rad),p.samples,end),'#a181ff',.75))
   const angle=end*t,tip=fn(angle),delta=add(fn(angle+.0001),mul(tip,-1)),length=logRadius(p.radius,p.growth,angle)*.28
   paths.push(guide([[0,0],tip],'#7ddaff'),guide([add(tip,mul(delta,-length/Math.hypot(...delta))),add(tip,mul(delta,length/Math.hypot(...delta)))],'#ffd588'))
  }
  if(p.dots)for(let i=0;i<p.arms;i++)paths.push(mark(range(progress(p.dots,t)).map(j=>fn(end*j/p.dots,i)),'#ffc772',3.5))
  return {paths,progressive:true,stats:id===36?['Growth per revolution ×'+Math.exp(p.growth*TAU).toFixed(4),'Radius '+logRadius(p.radius,p.growth,end*t).toFixed(3),'Tangent angle '+(Math.atan(1/p.growth)/rad).toFixed(1)+'°']:['Radial increment '+p.spacing.toFixed(3)+' per turn','Radius '+archRadius(p.radius,p.spacing,end*t).toFixed(3),p.arms+' arms']}
 }
 const paths:Path[]=[]
 const count=Math.max(100,Math.ceil(p.turns*Math.max(36,6*p.ribs))),cols=24,end=p.turns*TAU,active=count*t
 const extent=.321*p.radius*Math.max(1,p.aspect)
 const xBound=p.radius+extent
 const yBound=p.radius*Math.abs(Math.sin(p.pitch*rad))+p.rise*Math.cos(p.pitch*rad)+extent
 paths.push({role:'bounds',points:[[-xBound,-yBound],[xBound,yBound]]})
 // Use a partial final ring so the measured section and the visible surface end at the same u.
 const mesh=range(Math.ceil(active)+1).map(i=>range(cols).map(j=>camera(shellPoint(p,end*Math.min(i,active)/count,j*TAU/cols),p.yaw,p.pitch)))
 if(p.mode===2){
  const cut=mesh.at(-1)!.map(x=>x[0])
  paths.push(polygon(cut,'#ffb467',.58,2),line(mesh.map(row=>row[0][0]),'#52e6b8'))
 }else{
  const faces:{path:Path;depth:number}[]=[]
  for(let i=1;i<mesh.length;i++)for(let j=0;j<cols;j++){
   const k=(j+1)%cols,face=[mesh[i-1][j],mesh[i-1][k],mesh[i][k],mesh[i][j]]
   const depth=face.reduce((sum,x)=>sum+x[1],0)/4
   const color=hue(145+90*j/cols+57*i/count,Math.max(29,Math.min(83,55+depth*17+14*Math.sin(j*TAU/cols))))
   faces.push({depth,path:p.mode===1?line(closed(face.map(x=>x[0])),color,.45):polygon(face.map(x=>x[0]),color,.86,.35)})
  }
  paths.push(...faces.sort((a,b)=>a.depth-b.depth).map(x=>x.path))
 }
 return {paths,stats:['Coils '+(p.turns*t).toFixed(2),'Aperture expansion ×'+Math.exp(p.growth*end*t).toFixed(3)]}
}

