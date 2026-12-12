import type {Geometry,Path,Point} from '../math.ts'
import type {Params} from '../registry.ts'
import {TAU,add,circle,frame,guide,hue,line,mark,mix,mod,mul,polar,progress,rad,range,regular,segment,spin} from './primitives.ts'
export function sieve(end:number){
 const primes=new Uint8Array(end+1)
 primes.fill(1,2)
 for(let p=2;p*p<=end;p++)if(primes[p])for(let j=p*p;j<=end;j+=p)primes[j]=0
 return primes
}
export function gcd(a:number,b:number):number{
 a=Math.abs(a);b=Math.abs(b)
 while(b)[a,b]=[b,a%b]
 return a
}
export const mapping=(count:number,k:number)=>range(count).map(i=>mod(i*k,count))
export function cycles(map:number[]){
 const status=new Int32Array(map.length),result:number[][]=[]
 for(let i=0;i<map.length;i++){
  if(status[i])continue
  let current=i
  const visit=i+1,trace:number[]=[]
  while(!status[current]){status[current]=visit;trace.push(current);current=map[current]}
  if(status[current]===visit)result.push(trace.slice(trace.indexOf(current)))
 }
 return result
}
export function ulam(count:number,ccw=true):Point[]{
 const points:Point[]=[[0,0]]
 let x=0,y=0,i=0
 const dir:Point[]=[[1,0],[0,ccw?1:-1],[-1,0],[0,ccw?-1:1]]
 while(points.length<count){
  const [dx,dy]=dir[i%4]
  for(let j=0;j<(i>>1)+1&&points.length<count;j++){x+=dx;y+=dy;points.push([x,y])}
  i++
 }
 return points
}
export function pascal(rows:number,m:number){
 const values:number[][]=[]
 for(let i=0;i<rows;i++){
  const prev=values[i-1]??[]
  values.push(range(i+1).map(j=>i===0?1:((prev[j-1]??0)+(prev[j]??0))%m))
 }
 return values
}
export function coefficient(n:number,k:number){
 let value=1n
 for(let i=1;i<=Math.min(k,n-k);i++)value=value*BigInt(n-i+1)/BigInt(i)
 return value
}
export function collatz(start:bigint,limit:number){
 const values=[start]
 while(values.length<=limit&&values.at(-1)!>1n){
  const value=values.at(-1)!
  values.push(value%2n===0n?value/2n:3n*value+1n)
 }
 return values
}
function power(a:number,b:number,n:number){
 let x=1
 while(b){if(b%2)x=x*a%n;a=a*a%n;b=Math.floor(b/2)}
 return x
}
const bigMax=(a:bigint[])=>a.reduce((v,x)=>v>x?v:x,0n)
function logarithm(value:bigint){const s=String(value);return Math.log10(Number(s.slice(0,12)))+Math.max(0,s.length-12)}
export function numbers(id:number,p:Params,t:number):Geometry {
 const paths:Path[]=[]
 if(id===40||id===46){
  const count=Math.round(p.count),k=Math.round(p.k),total=id===40?1:p.layers
  const primes=p.prime?sieve(count):undefined
  paths.push(frame())
  for(let j=0;j<total;j++){
   const radius=1-(p.spread??0)*j,angle=((p.rot??0)+(p['rot'+j]??0))*rad
   const mult=id===40?(p.mode?p.k:k):Math.round(p['k'+j]+p.sweep*t)
   const nodes=regular(count,radius,angle),target=mapping(count,mult)
   paths.push(circle(radius))
   for(let i=0;i<progress(count,t);i++)if(id===46||p.lines){
    const a=nodes[i],b=id===40&&p.mode?polar(radius,angle+TAU*target[i]/count):nodes[target[i]]
    const tone=id===46?p['hue'+j]+i/count*65:235+190*(p.color===1?target[i]/count:p.color===2?(i%12)/12:i/count)
    const blend=id===46?(['source-over','lighter','screen'] as const)[p.blend]:undefined
    paths.push(segment(a,b,hue(tone),id===46?p['alpha'+j]*.31:.29,blend))
   }
   paths.push(mark(nodes,hue(272+j*34),1.8))
   if(primes)paths.push(mark(nodes.filter((_,i)=>primes[i]),'#ffd38e',3))
   if(p.fixed&&!p.mode)paths.push(mark(nodes.filter((_,i)=>target[i]===i),'#fff3d2',4))
  }
  if(id===46)return {paths,stats:[total+' modular layers',count+' residues per layer',range(total).map(i=>'k'+(i+1)+' = '+Math.round(p['k'+i]+p.sweep*t)).join(' · ')]}
  if(p.mode)return {paths,stats:['Continuous artistic mode','Multiplier '+p.k.toFixed(2),count+' source nodes']}
  const map=mapping(count,k),components=cycles(map)
  return {paths,stats:['gcd(k, N) = '+gcd(k,count),components.length+' cycles · longest '+Math.max(...components.map(c=>c.length)),map.filter((v,i)=>v===i).length+' fixed points','k = '+k]}
 }
 if(id===41||id===43){
  const count=Math.round(p.count),start=id===41?Math.round(p.start):1,prime=sieve(start+count)
  const coordinates=id===41?ulam(count,!!p.cw):range(count).map(i=>spin(polar(Math.sqrt(i+1)*p.spacing,TAU*Math.sqrt(i+1)),p.rot*rad))
  paths.push({role:'bounds',points:coordinates})
  const total=progress(count,t),groups=[[] as Point[],[] as Point[],[] as Point[]],poly=new Set<number>()
  if(p.poly)for(let i=0;i*i<=count;i++)poly.add([0,i*i+i+41,i*i+1,i*i][p.poly])
  let primeCount=0
  for(let i=0;i<total;i++){
   if(prime[i+start])primeCount++
   if(poly.has(i+start))groups[2].push(coordinates[i])
   else if(prime[i+start]&&(id===41||p.prime))groups[1].push(coordinates[i])
   else if(p.composite)groups[0].push(coordinates[i])
  }
  if(id===41&&p.diag){
   const r=Math.ceil(Math.sqrt(count)/2)
   paths.push(guide([[-r,-r],[r,r]],'#9a6dff'),guide([[-r,r],[r,-r]],'#9a6dff'))
  }
  paths.push(mark(groups[0],'#6257b6',p.dot*.56),mark(groups[1],'#f5b4ff',p.dot+1.3),mark(groups[2],'#ffd46e',p.dot+2))
  return {paths,stats:[total+' integers',primeCount+' primes',(100*primeCount/total).toFixed(2)+'% prime density']}
 }
 if(id===42){
  const total=progress(p.rows,t),m=Math.round(p.mod),rows=pascal(total,m)
  const groups=range(m).map(()=>[] as Point[])
  paths.push({role:'bounds',points:[[-p.rows/2,-p.rows*.866],[p.rows/2,0]]})
  rows.forEach((row,i)=>row.forEach((residue,j)=>{
   const pt:Point=[j-i/2,-.866*i]
   groups[residue].push(pt)
   if(p.labels&&p.rows<=20)paths.push({role:'text',points:[pt],label:String(coefficient(i,j))})
  }))
  groups.forEach((points,i)=>paths.push(mark(points,i===0?'#382b6c':hue(248+i*137.5),p.dot*(i===0?.56:1.65))))
  return {paths,stats:[total+' rows','Modulo '+m,groups[0].length+' zero residues']}
 }
 if(id===44){
  const start=BigInt(Math.round(p.start)),path=collatz(start,p.limit)
  if(p.mode===2){
   let level=[1n],nodes=new Map<bigint,Point>([[1n,[0,0]]])
   for(let d=1;d<=progress(p.depth,t);d++){
    const edges=level.flatMap(n=>{
     const values=[n*2n]
     if(n>4n&&(n-1n)%3n===0n&&(n-1n)/3n%2n===1n)values.push((n-1n)/3n)
     return values.filter(x=>!nodes.has(x)).map(value=>({value,parent:n}))
    }).slice(0,1600)
    const next:bigint[]=[]
    for(let i=0;i<edges.length;i++){
     const {value,parent}=edges[i],pt:Point=[(i+.5)/edges.length*16-8,-d]
     if(nodes.has(value))continue
     nodes.set(value,pt);next.push(value);paths.push(segment(nodes.get(parent)!,pt,hue(234+d*10),.67))
    }
    level=next
   }
   paths.push(mark([...nodes.values()],'#dba0ff',2.8))
   return {paths,stats:[nodes.size+' unique predecessors','Root 1','Cycle edges omitted']}
  }
  if(p.mode===1){
   const seq=range(p.count).map(i=>collatz(start+BigInt(i),p.limit))
   const all=new Map<bigint,bigint>()
   for(const trail of seq.slice(0,progress(seq.length,t)))for(let i=0;i<trail.length-1;i++)all.set(trail[i],trail[i+1])
   const buckets=new Map<number,bigint[]>()
   for(const val of new Set([...all.keys(),...all.values()])){
    const depth=collatz(val,p.limit).length-1
    buckets.set(depth,[...(buckets.get(depth)??[]),val])
   }
   const xy=new Map<bigint,Point>()
   for(const [depth,nodes] of buckets){
    nodes.sort((a,b)=>a<b?-1:1)
    nodes.forEach((n,i)=>xy.set(n,[depth,Math.log2(nodes.length+1)*((i+.5)/nodes.length-.5)*13]))
   }
   for(const [a,b] of all)paths.push(segment(xy.get(a)!,xy.get(b)!,hue(logarithm(a)*60+210),.63))
   paths.push(mark([...xy.values()],'#ca9eff',2.3))
   return {paths,stats:[xy.size+' distinct values',all.size+' directed edges','Horizontal axis: steps to 1 or cap']}
  }
  if(p.mode===3){
   const seq=range(p.count).map(i=>collatz(start+BigInt(i),p.limit))
   const maxSteps=Math.max(1,...seq.map(s=>s.length-1))
   const shown=seq.slice(0,progress(seq.length,t))
   const peak=Math.max(1,...seq.map(o=>logarithm(bigMax(o))))
   paths.push(line(shown.map((s,i)=>[i,(s.length-1)/maxSteps*p.count*.55]),'#a6b8ff'),line(shown.map((s,i)=>[i,logarithm(bigMax(s))/peak*p.count*.55]),'#ffad79'))
   return {paths,stats:[shown.length+' starting values','Blue: normalized steps','Orange: normalized log peak']}
  }
  const chart=path.map((v,i):Point=>[i,logarithm(v)])
  paths.push({role:'bounds',points:chart},line(chart.slice(0,progress(chart.length,t)),'#c2a0ff',2),mark(chart.slice(0,progress(chart.length,t)),'#ffc38c',2.4))
  return {paths,stats:[(path.length-1)+' steps','Maximum '+bigMax(path).toString(),path.at(-1)===1n?'Reached 1':'Iteration limit reached','Vertical axis: log₁₀(n)']}
 }
 if(id===45){
  const m=Math.round(p.mod),a=Math.round(p.operand),nodes=regular(m,1,Math.PI/2),step=(i:number)=>[mod(i+a,m),mod(i-a,m),mod(i*a,m),power(i,a,m)][p.operation]
  const values=[mod(Math.round(p.start),m)]
  for(let j=0;j<Math.floor(p.steps*t);j++)values.push(step(values.at(-1)!))
  paths.push(frame(),circle(1),mark(nodes,'#a29dfc',4))
  if(m<=32)nodes.forEach((v,j)=>paths.push({role:'text',points:[mul(v,1.09)],label:String(j)}))
  for(let i=1;i<values.length;i++)paths.push(segment(nodes[values[i-1]],nodes[values[i]],hue(i*23+225),.42))
  paths.push(mark(nodes.filter((_,i)=>gcd(i,m)===1),'#7af6dd',3.4),mark(nodes.filter((_,i)=>step(i)===i),'#f2a6fa',6),mark([nodes[values.at(-1)!]],'#ffd191',9))
  return {paths,stats:['Residue '+values.at(-1)+' mod '+m,'Next '+step(values.at(-1)!),'Cycles '+cycles(range(m).map(step)).length,'Invertible residues '+nodes.filter((_,i)=>gcd(i,m)===1).length]}
 }
 const count=Math.round(p.count),sides=Math.round(p.sides)
 paths.push(frame())
 for(let j=0;j<p.depth;j++){
  const v=regular(sides,1-j*.13,p.rot*rad+j*.11),pts=v.flatMap((a,i)=>range(count).map(k=>mix(a,v[(i+1)%sides],k/count)))
  paths.push(guide([...v,v[0]]))
  for(let i=0;i<progress(pts.length,t);i++){
   const edge=Math.floor(i/count),k=i%count
   const index=p.rule===0?((edge+1)%sides)*count+count-k-1:p.rule===1?mod(i+Math.floor(sides/2)*count,pts.length):p.rule===2?mod(i+p.step,pts.length):mod(i*p.step,pts.length)
   paths.push(segment(pts[i],pts[index],hue(180+i/pts.length*170+j*35),.26))
  }
 }
 return {paths,stats:[sides+' sides',p.depth+' nested levels',progress(count*sides,t)*p.depth+' attempted connections']}
}
