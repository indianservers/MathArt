import type {Geometry,Path,Point} from '../math.ts'
import type {Params} from '../registry.ts'
import {add,frame,guide,hue,line,mark,mix,mod,mul,polygon,progress,rad,random,range,regular,segment,TAU} from '../phase2/primitives.ts'
export type Vec3=[number,number,number]
export function lorenz([x,y,z]:number[],p:Params):Vec3{return [p.sigma*(y-x),x*(p.rho-z)-y,x*y-p.beta*z]}
export function rossler([x,y,z]:number[],p:Params):Vec3{return [-y-z,x+p.a*y,p.b+z*(x-p.c)]}
export function rk4(f:(v:number[])=>number[],x:number[],h:number){
 const f1=f(x),f2=f(x.map((v,i)=>v+h*f1[i]/2)),f3=f(x.map((v,i)=>v+h*f2[i]/2)),f4=f(x.map((v,i)=>v+h*f3[i]))
 return x.map((v,i)=>v+h*(f1[i]+2*f2[i]+2*f3[i]+f4[i])/6)
}
export function rk4Estimate(f:(v:number[])=>number[],state:number[],step:number){
 const full=rk4(f,state,step)
 const refined=rk4(f,rk4(f,state,step/2),step/2)
 const error=Math.max(...refined.map((value,i)=>Math.abs(value-full[i])/(1+Math.abs(value-state[i]))))
 return {refined,error}
}
export const clifford=([x,y]:Point,p:Params):Point=>[Math.sin(p.a*y)+p.c*Math.cos(p.a*x),Math.sin(p.b*x)+p.d*Math.cos(p.b*y)]
export const logistic=(x:number,r:number)=>r*x*(1-x)
export function pendulum([a,b,u,v]:number[],p:Params){
 const {m1,m2,l1,l2,g,damping}=p,d=a-b,s=Math.sin(d),c=Math.cos(d)
 const a11=(m1+m2)*l1*l1,a22=m2*l2*l2,a12=m2*l1*l2*c
 const b1=-m2*l1*l2*v*v*s-(m1+m2)*g*l1*Math.sin(a)
 const b2=m2*l1*l2*u*u*s-m2*l2*g*Math.sin(b)
 const det=a11*a22-a12*a12
 return [u,v,(b1*a22-b2*a12)/det-damping*u,(b2*a11-b1*a12)/det-damping*v]
}
export function energies([a,b,u,v]:number[],p:Params){
 const {m1,m2,l1,l2,g}=p
 const T=.5*(m1+m2)*l1*l1*u*u+.5*m2*l2*l2*v*v+m2*l1*l2*u*v*Math.cos(a-b)
 const U=-(m1+m2)*g*l1*Math.cos(a)-m2*g*l2*Math.cos(b)
 return [T,U,T+U]
}
export function project3([x,y,z]:Vec3,yaw:number,pitch:number,ortho=false,scale=5):Point{
 const a=yaw*rad,b=pitch*rad,u=x*Math.cos(a)-y*Math.sin(a),v=x*Math.sin(a)+y*Math.cos(a)
 const depth=v*Math.cos(b)+z*Math.sin(b),k=ortho?1:scale/Math.max(scale*.3,scale+depth)
 return [u*k,(z*Math.cos(b)-v*Math.sin(b))*k]
}
type IntegrationStop='plot limit'|'step work limit'
const trajCache=new Map<string,{data:number[][][];stop?:IntegrationStop}>()
function trajectories(id:number,p:Params){
 const key=JSON.stringify([id,p.sigma,p.rho,p.beta,p.a,p.b,p.c,p.x,p.y,p.z,p.dt,p.steps,p.count,p.epsilon,p.l1,p.l2,p.m1,p.m2,p.a1,p.a2,p.w1,p.w2,p.g,p.damping])
 const found=trajCache.get(key);if(found)return found
 const rhs=(v:number[])=>id===64?lorenz(v,p):id===66?rossler(v,p):pendulum(v,p)
 let stop:IntegrationStop|undefined
 const data=range(p.count).map(j=>{
  let v=id===67?[(p.a1+j*p.epsilon)*rad,p.a2*rad,p.w1,p.w2]:[p.x+j*p.epsilon,p.y,p.z]
  const samples=[v]
  const tolerance=1e-7
  let h=p.dt,attempts=0
  for(let i=0;i<p.steps;i++){
   const end=(i+1)*p.dt
   let elapsed=i*p.dt,stopped=false
   while(end-elapsed>p.dt*1e-10){
    const step=Math.min(h,end-elapsed)
    const {refined,error}=rk4Estimate(rhs,v,step)
    attempts++
    if(attempts>180000||step<p.dt/65536){stop='step work limit';stopped=true;break}
    if(!Number.isFinite(error)||error>tolerance){h=step/2;continue}
    if(refined.some(c=>Math.abs(c)>1e5)){stop='plot limit';stopped=true;break}
    v=refined
    elapsed+=step
    if(error<tolerance/32)h=Math.min(p.dt,h*2)
   }
   if(stopped)break
   samples.push(v)
  }
  return samples
 })
 if(trajCache.size>=4)trajCache.delete(trajCache.keys().next().value!)
 const result={data,stop};trajCache.set(key,result);return result
}
export function trajectorySeparation(id:number,p:Params){
 const {data}=trajectories(id,p)
 const length=Math.min(data[0]?.length??0,data[1]?.length??0)
 const distance=(i:number)=>Math.hypot(...data[0][i].map((value,j)=>value-data[1][i][j]))
 const samples=Array.from({length:Math.min(320,length)},(_,sample)=>{
  const index=Math.round(sample*(length-1)/Math.max(1,Math.min(320,length)-1))
  return {time:index*p.dt,distance:distance(index)}
 })
 return {initial:length?distance(0):0,samples}
}
function attractor(id:number,p:Params,t:number):Geometry{
 const {data,stop}=trajectories(id,p),paths:Path[]=[]
 const requested=Math.round(p.steps*t),index=Math.min(requested,...data.map(trace=>trace.length-1)),effective=p.steps*p.dt
 const take=(trace:number[][])=>trace.filter((_,i)=>i%Math.max(1,Math.ceil(trace.length/5200))===0)
 const stats=['t = '+(index*p.dt).toFixed(3)+' / '+effective.toFixed(2),data.length+' trajectories']
 if(data.length>1)stats.push('Separation '+Math.hypot(...data[0][index].map((v,i)=>v-data[1][index][i])).toExponential(3))
 if(stop&&index<requested)stats.push('Integration stopped at the '+stop)
 const pos=(v:number[]):Point=>{
  if(p.view===1||p.view===5)return [v[0],v[1]]
  if(p.view===2||p.view===6)return [v[0],v[2]]
  if(p.view===3)return [v[1],v[2]]
  const center=id===64?25:4
  return project3([v[0],v[1],v[2]-center],p.yaw+(t-1)*16,p.pitch,!!p.projection,id===64?90:46)
 }
 if(p.view===4){
  const trace=data[0],series=['#9a72ff','#62caff','#ffc96b']
  for(let c=0;c<3;c++){
   const full=trace.map((v,i):Point=>[i*p.dt,v[c]])
   paths.push({role:'bounds',points:full},line(full.slice(0,index+1),series[c]))
  }
  return {paths,stats:[...stats,'Violet x · cyan y · gold z']}
 }
 if(p.view===6){
  const hits:Point[]=[]
  const points=data[0]
  for(let i=1;i<=index;i++){
   const a=points[i-1],b=points[i]
   if(a[1]<0&&b[1]>=0){const f=-a[1]/(b[1]-a[1]);hits.push([a[0]+(b[0]-a[0])*f,a[2]+(b[2]-a[2])*f])}
  }
  paths.push({role:'bounds',points:take(points).map(pos)},mark(hits,'#eba3ff',p.dot+2))
  return {paths,stats:[...stats,hits.length+' positive crossings at y = 0']}
 }
 paths.push({role:'bounds',points:take(data[0]).map(pos)})
 if(p.view===0){
  const extent=id===64?20:11,floor=id===64?1:-2,step=extent/4
  for(let i=-4;i<=4;i++){
   const n=i*step
   paths.push(guide([pos([-extent,n,floor]),pos([extent,n,floor])],'#705ac0'))
   paths.push(guide([pos([n,-extent,floor]),pos([n,extent,floor])],'#705ac0'))
  }
  paths.push(guide([pos([-extent,-extent,floor]),pos([-extent,-extent,id===64?43:14])],'#9582dc'))
 }

 if(p.view===5){
  const all=take(data[0].slice(0,index+1)).map(pos)
  const grid=new Map<string,{pt:Point;count:number}>(),width=id===64?.75:.55
  for(const [x,y] of all){const i=Math.round(x/width),j=Math.round(y/width),key=i+','+j;const old=grid.get(key);if(old)old.count++;else grid.set(key,{pt:[i*width,j*width],count:1})}
  const bins=Array.from({length:10},()=>[] as Point[]),max=Math.max(1,...[...grid.values()].map(v=>v.count))
  for(const item of grid.values())bins[Math.min(9,Math.floor(10*Math.log1p(item.count)/Math.log1p(max)))].push(item.pt)
  bins.forEach((pts,i)=>paths.push(mark(pts,hue(258+i*17,45+i*4),p.dot+1+i*.34)))
  return {paths,stats:[...stats,grid.size+' occupied bins']}
 }
 for(let j=0;j<data.length;j++){
  const trace=data[j],first=Math.max(0,index-p.trail),cl=[255,194,42,314][j]
  const samples=take(trace.slice(first,index+1)),coords=samples.map(pos)
  const chunks=id===64&&p.view===0?20:12
  for(let i=0;i<chunks;i++){
   const a=Math.floor(i*(coords.length-1)/chunks),b=Math.floor((i+1)*(coords.length-1)/chunks)
   if(b<=a)continue
   const tone=id===64&&p.view===0?(samples[Math.floor((a+b)/2)][0]<0?24:202)+j*24+i%5*5:cl+i*9
   paths.push(line(coords.slice(a,b+1),hue(tone,59+i%9*1.5),j===0?1.12:.8))
  }
  paths.push(mark([pos(trace[index])],hue(cl+81,88),p.dot+2))
 }
 return {paths,stats}
}
function pendulumScene(p:Params,t:number):Geometry{
 const {data,stop}=trajectories(67,p),requested=Math.round(p.steps*t)
 const index=Math.min(requested,...data.map(trace=>trace.length-1)),paths:Path[]=[]
 const energy=energies(data[0][index],p),start=energies(data[0][0],p)
 const stats=['t = '+(index*p.dt).toFixed(2)+' s','Energy '+energy[2].toFixed(4),'Energy change '+(energy[2]-start[2]).toExponential(2)]
 if(stop&&index<requested)stats.push('Integration stopped at the '+stop)
 if(p.view===1){
  const seq=data[0].map(v=>energies(v,p))
  for(let j=0;j<3;j++){
   const points=seq.map((v,i):Point=>[i*p.dt,v[j]])
   paths.push({role:'bounds',points},line(points.slice(0,index+1),['#6bd4ff','#ffad75','#df8aff'][j]))
  }
  stats.push('Cyan kinetic · amber potential · violet total')
 }else if(p.view===2){
  const seq=data[0].map((v):Point=>[mod(v[1]+Math.PI,TAU)-Math.PI,v[3]])
  paths.push({role:'bounds',points:seq})
  for(let i=1;i<=index;i++)if(Math.abs(seq[i][0]-seq[i-1][0])<Math.PI)paths.push(segment(seq[i-1],seq[i],hue(i/Math.max(index,1)*130+210),.66))
  stats.push('θ₂ wrapped to [−π, π) · ω₂')
 }else{
  paths.push(frame(p.l1+p.l2))
  const endpoint=([a,b]:number[]):[Point,Point]=>{
   const joint:Point=[p.l1*Math.sin(a),-p.l1*Math.cos(a)]
   return [joint,add(joint,[p.l2*Math.sin(b),-p.l2*Math.cos(b)])]
  }
  data.forEach((series,j)=>{
   const color=hue(244+j*62),trail=series.slice(Math.max(0,index-1550),index+1).map(v=>endpoint(v)[1]),[pivot,tip]=endpoint(series[index])
   paths.push(line(trail,color,1.1),line([[0,0],pivot,tip],color,2.5),mark([pivot,tip],hue(241+j*60,85),7))
  })
  if(data.length>1){const a=endpoint(data[0][index])[1],b=endpoint(data[1][index])[1];stats.push('Endpoint separation '+Math.hypot(a[0]-b[0],a[1]-b[1]).toFixed(4))}
 }
 return {paths,stats}
}

export const lifePatterns:Point[][]=[
 [[0,0],[1,0],[0,1],[1,1]],[[0,0],[1,0],[2,0]],[[1,0],[2,0],[3,0],[0,1],[1,1],[2,1]],
 [[1,0],[2,1],[0,2],[1,2],[2,2]],[[1,0],[4,0],[0,1],[0,2],[4,2],[0,3],[1,3],[2,3],[3,3]],
 [[24,0],[22,1],[24,1],[12,2],[13,2],[20,2],[21,2],[34,2],[35,2],[11,3],[15,3],[20,3],[21,3],[34,3],[35,3],[0,4],[1,4],[10,4],[16,4],[20,4],[21,4],[0,5],[1,5],[10,5],[14,5],[16,5],[17,5],[22,5],[24,5],[10,6],[16,6],[24,6],[11,7],[15,7],[12,8],[13,8]],[],
]
export function parseRLE(source:string,size:number):Point[]{
 if(source.length>400000)throw new Error('RLE file is too large.')
 const rows=source.split(/\r?\n/).filter(line=>line.trim()&&!line.trim().startsWith('#'))
 const header=rows.shift()?.match(/^\s*x\s*=\s*(\d+),\s*y\s*=\s*(\d+)(?:,\s*rule\s*=\s*[B0-8/S]+)?\s*$/i)
 if(!header||+header[1]>size||+header[2]>size)throw new Error('Provide an RLE pattern that fits the current grid.')
 const data=rows.join('').replace(/\s/g,'')
 if(!/^(?:\d*[ob$])*!$/i.test(data))throw new Error('Invalid RLE cell data.')
 let x=0,y=0
 const out:Point[]=[]
 for(const m of data.matchAll(/(\d*)([ob$])/gi)){
  const n=Number(m[1]||1),c=m[2].toLowerCase()
  if(n<1||n>size)throw new Error('RLE run is outside the grid.')
  if(c==='$'){y+=n;x=0;if(y>=+header[2])throw new Error('RLE height exceeded.');continue}
  if(x+n>+header[1]||y>=+header[2])throw new Error('RLE dimensions exceeded.')
  if(c==='o')for(let i=0;i<n;i++)out.push([(x+i+.5)/size*2-1,1-(y+.5)/size*2])
  x+=n
 }
 return out
}
const digits=(n:number)=>new Set(String(Math.trunc(n)).split('').map(Number).filter(digit=>digit>=0&&digit<=8).sort((a,b)=>a-b))
const lifeRule=(birth:Set<number>,survive:Set<number>)=>'B'+[...birth].join('')+'/S'+[...survive].join('')
export function lifeStep(source:Uint8Array,size:number,wrap:boolean,birth=new Set([3]),survive=new Set([2,3]),out:Uint8Array=new Uint8Array(source.length)){
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let count=0
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
   if(i===x&&j===y)continue
   if(i>=0&&i<size&&j>=0&&j<size)count+=source[j*size+i]
   else if(wrap)count+=source[mod(j,size)*size+mod(i,size)]
  }
  const k=y*size+x;out[k]=Number((source[k]?survive:birth).has(count))
 }
 return out
}
export function lifeInitial(p:Params,sketch:Point[]){
 const n=Math.round(p.size),grid=new Uint8Array(n*n)
 const pattern=lifePatterns[p.pattern]??[],maxX=Math.max(0,...pattern.map(v=>v[0])),maxY=Math.max(0,...pattern.map(v=>v[1]))
 const x=Math.floor((n-1-maxX)/2),y=Math.floor((n-1-maxY)/2)
 for(const [a,b] of pattern)grid[(y+b)*n+x+a]=1
 for(const [a,b] of sketch){const i=Math.floor((a+1)*n/2),j=Math.floor((1-b)*n/2);if(i>=0&&j>=0&&i<n&&j<n)grid[j*n+i]^=1}
 return grid
}
export function lifeRLE(p:Params,points:Point[]){
 const n=Math.round(p.size),grid=lifeInitial(p,points)
 const rows=range(n).map(y=>{
  let s='',prev=-1,count=0
  const append=()=>{if(count)s+=(count===1?'':count)+(prev?'o':'b')}
  for(let x=0;x<n;x++){
   const next=grid[y*n+x]
   if(next===prev)count++
   else{append();prev=next;count=1}
  }
  if(prev===1)append()
  return s
 })
 while(rows.at(-1)==='')rows.pop()
 return 'x = '+n+', y = '+n+', rule = '+lifeRule(digits(p.birth),digits(p.survive))+'\n'+rows.join('$')+'!\n'
}
type Ant={x:number;y:number;direction:number}
const dirs:Point[]=[[0,1],[1,0],[0,-1],[-1,0]]
export function runAnt(p:Params,count:number){
 const cells=new Map<string,number>()
 const rule=['RL','LR','RLLR','LLRR','RRL'][p.rule]
 const half=Math.floor(p.size/2)
 const wrap=(value:number)=>mod(value+half,p.size)-half
 const initialX=(x:number)=>p.boundary===1?wrap(x):p.boundary===2?Math.min(p.size-half-1,Math.max(-half,x)):x
 const ants:Ant[]=range(p.ants).map(i=>({x:initialX(p.x+i*3),y:p.y,direction:p.direction}))
 const trails:Point[][]=[[[ants[0].x,ants[0].y]]]
 for(let step=0;step<count;step++)for(const [i,ant] of ants.entries()){
  const key=ant.x+','+ant.y,state=cells.get(key)??0
  ant.direction=mod(ant.direction+(rule[state]==='R'?1:-1),4)
  const next=(state+1)%rule.length
  if(next)cells.set(key,next);else cells.delete(key)
  const [dx,dy]=dirs[ant.direction]
  let x=ant.x+dx,y=ant.y+dy
  if(p.boundary===1){
   const nextX=wrap(x),nextY=wrap(y)
   if(i===0&&(nextX!==x||nextY!==y)&&trails.at(-1)!.length)trails.push([])
   x=nextX;y=nextY
  }
  else if(p.boundary===2&&(x< -half||x>=p.size-half||y< -half||y>=p.size-half)){x=ant.x;y=ant.y}
  ant.x=x;ant.y=y
  if(i===0&&(step%Math.max(1,Math.ceil(count/6000))===0||step===count-1))trails.at(-1)!.push([x,y])
 }
 return {cells,ants,trails}
}
export function chaosPoints(vertices:Point[],p:Params,count:number):Point[]{
 const rng=random(p.seed),pts:Point[]=[]
 let current:Point=[p.x,p.y],last=-1
 for(let i=0;i<count+13;i++){
  let j=Math.floor(rng()*vertices.length)
  while(last>=0&&(p.rule===1&&j===last||p.rule===2&&(j===mod(last-1,vertices.length)||j===mod(last+1,vertices.length))||p.rule===3&&j===mod(last-1,vertices.length)))j=Math.floor(rng()*vertices.length)
  current=mix(current,vertices[j],p.ratio)
  if(i>=13)pts.push(current)
  last=j
 }
 return pts
}
type LifeState={a:Uint8Array;b:Uint8Array;frames:number;history:number[]}
const lifeCache=new Map<string,LifeState>()
export function chaosGeometry(id:number,p:Params,t:number,sketch:Point[]):Geometry{
 if(id===64||id===66)return attractor(id,p,t)
 if(id===67)return pendulumScene(p,t)
 if(id===65){
  const count=Math.round(p.steps*t),rand=random(p.seed),limit=1+Math.max(Math.abs(p.c),Math.abs(p.d)),paths:Path[]=[frame(limit)]
  let value:Point=p.startMode?[(rand()-.5)*.002,(rand()-.5)*.002]:[p.x,p.y]
  const points:Point[]=[],hist=new Uint32Array(144*144)
  const key=([x,y]:Point)=>Math.min(143,Math.max(0,Math.floor((x+limit)/(limit*2)*144)))+144*Math.min(143,Math.max(0,Math.floor((y+limit)/(limit*2)*144)))
  for(let i=0;i<count+30;i++){value=clifford(value,p);if(i>=30){points.push(value);hist[key(value)]++}}
  const maximum=Math.max(1,...hist),bins=range(13).map(()=>[] as Point[])
  points.forEach((pt,i)=>{const v=p.color===1?i/count:p.color===2?Math.min(1,Math.hypot(...pt)/limit):Math.log1p(hist[key(pt)])/Math.log1p(maximum);bins[Math.min(12,Math.floor(v*13))].push(pt)})
  bins.forEach((bin,i)=>paths.push({role:'dots',points:bin,color:hue(240+i*13,Math.min(87,40+i*3)),width:p.dot,opacity:Math.min(.96,p.density*(.15+i*.06))}))
  return {paths,stats:[count.toLocaleString()+' plotted iterations',maximum+' visits in densest bin']}
 }
 if(id===68){
  const paths:Path[]=[],seq=[p.x]
  for(let i=0;i<p.steps+p.burn;i++)seq.push(logistic(seq.at(-1)!,p.r))
  const active=Math.round(p.steps*t),count=active+1
  const fp=p.r>0?1-1/p.r:NaN
  if(p.view===2){
   const low=Math.min(p.low,p.high),high=Math.max(p.low,p.high),samples=560
   paths.push({role:'bounds',points:[[low,0],[high,1]]})
   const points:Point[]=[]
   for(let i=0;i<progress(samples,t);i++){
    const r=low+(high-low)*i/(samples-1);let x=p.x
    for(let j=0;j<p.burn;j++)x=logistic(x,r)
    for(let j=0;j<Math.min(100,p.steps);j++){x=logistic(x,r);points.push([r,x])}
   }
   paths.push(mark(points,'#ab87ff',.9),guide([[p.r,0],[p.r,1]],'#ffbf88'))
  }else if(p.view===1){
   const points=seq.slice(p.burn,p.burn+count).map((v,i):Point=>[i/p.steps*2,v])
   paths.push({role:'bounds',points:[[0,0],[2,1]]},line(points,'#b6a2ff',1.6))
  }else{
   const curve=range(261).map((i):Point=>[i/260,logistic(i/260,p.r)])
   paths.push({role:'bounds',points:[[0,0],[1,1]]},guide([[0,0],[1,1]]),line(curve,'#b876ff',2))
   for(let i=0;i<active;i++){
    const x=seq[i],y=seq[i+1]
    paths.push(segment([x,i?x:0],[x,y],hue(i*7+188),.77),segment([x,y],[y,y],hue(i*7+188),.77))
   }
   paths.push(mark(fp>0?[[0,0],[fp,fp]]:[[0,0]],'#ffce82',5))
  }
  const start=p.view===0?0:p.burn
  const slopes=seq.slice(start,start+active)
  const exponent=slopes.reduce((sum,x)=>sum+Math.log(Math.abs(p.r*(1-2*x))),0)/active
  const estimate=active===0?'—':Number.isFinite(exponent)?exponent.toFixed(4):'−∞'
  return {paths,stats:['r = '+p.r.toFixed(3),'x = '+seq[start+active].toFixed(5),'Estimated Lyapunov '+estimate,...(fp>0?['Nonzero fixed point '+fp.toFixed(5)]:[])]}
 }
 if(id===69){
  const vertices=regular(p.vertices,1,p.rotation*rad).map((v,i)=>sketch[i]??v),count=Math.round(p.steps*t)
  const paths=[frame(),guide([...vertices,vertices[0]]),mark(chaosPoints(vertices,p,count),'#b2a0ff',p.dot),mark(vertices,'#ffd898',5)]
  return {paths,stats:[count.toLocaleString()+' points',vertices.length+' vertices','Seed '+p.seed]}
 }
 if(id===70){
  const n=Math.round(p.size),generation=Math.round(p.steps*t),birth=digits(p.birth),survive=digits(p.survive)
  const key=JSON.stringify([n,p.pattern,p.wrap,p.birth,p.survive,sketch])
  const pop=(grid:Uint8Array)=>grid.reduce((sum,v)=>sum+v,0)
  let saved=lifeCache.get(key)
  if(!saved||saved.frames>generation){
   const a=lifeInitial(p,sketch);saved={a,b:new Uint8Array(n*n),frames:0,history:[pop(a)]}
   lifeCache.set(key,saved);if(lifeCache.size>10)lifeCache.delete(lifeCache.keys().next().value!)
  }
  for(;saved.frames<generation;saved.frames++){lifeStep(saved.a,n,!!p.wrap,birth,survive,saved.b);[saved.a,saved.b]=[saved.b,saved.a];saved.history.push(pop(saved.a))}
  const {a,history}=saved
  const live:Point[]=[]
  a.forEach((v,i)=>{if(v)live.push([(i%n+.5)*2/n-1,1-(Math.floor(i/n)+.5)*2/n])})
  const paths:Path[]=[frame()]
  if(p.view===1){
   const max=Math.max(1,...history)
   paths.push(line(history.map((v,i)=>[i/Math.max(1,generation)*2-1,v/max*1.7-.85]),'#a9eaff',2))
  }else{
   if(n<=90)for(let i=0;i<=n;i++){const u=2*i/n-1;paths.push(guide([[u,-1],[u,1]]),guide([[-1,u],[1,u]]))}
   const d=.88/n
   for(const [x,y] of live)paths.push(polygon([[x-d,y-d],[x+d,y-d],[x+d,y+d],[x-d,y+d]],'#a477ff',.78,0))
  }
  return {paths,stats:['Generation '+generation,'Population '+history.at(-1),lifeRule(birth,survive)]}
 }
 const count=Math.round(p.steps*t),{cells,ants,trails}=runAnt(p,count),paths:Path[]=[]
 if(p.boundary!==0)paths.push(frame(Math.floor(p.size/2)+.5))
 if(p.view===1)for(const trail of trails)paths.push(line(trail,'#a276ff',1.45))
 else for(const [key,state] of cells){
  const [x,y]=key.split(',').map(Number),s=.47
  paths.push(polygon([[x-s,y-s],[x+s,y-s],[x+s,y+s],[x-s,y+s]],hue(210+state*56),.74,0))
 }
 paths.push(mark(ants.map(a=>[a.x,a.y]),'#ffe1a2',6))
 return {paths,stats:[count.toLocaleString()+' steps',cells.size.toLocaleString()+' non-white cells',ants.length+' ants']}
}


