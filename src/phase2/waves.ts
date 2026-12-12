import type {Geometry,Path,Point} from '../math.ts'
import type {Params} from '../registry.ts'
import {TAU,circle,frame,guide,hue,line,mark,mod,polar,rad,range,sample} from './primitives.ts'
export const beatFrequency=(a:number,b:number)=>Math.abs(a-b)
export const standing=(x:number,t:number,n:number,length:number,f:number,amp=1)=>amp*Math.sin(n*Math.PI*x/length)*Math.cos(TAU*f*t)
export const standingFrequency=(p:Params)=>p.velocity/(2*p.length)*(p.view===2?Math.hypot(p.mode,p.vertical):p.mode)
export const sumWaves=(values:number[])=>values.reduce((a,b)=>a+b,0)

export function targetWave(p:Params,sketch:Point[],phase:number){
 const u=mod(phase/TAU,1)
 if(p.wave===1)return p.amp*(1-4*Math.abs(u-.5))
 if(p.wave===2)return p.amp*(2*u-1)
 if(p.wave===3)return p.amp*(u<p.duty?1:-1)
 if(p.wave===4&&sketch.length>1){
  const x=2*u-1,sorted=sketch
  let lo=0,hi=sorted.length-1
  while(hi-lo>1){const mid=(lo+hi)>>1;if(sorted[mid][0]<=x)lo=mid;else hi=mid}
  const a=sorted[lo],b=sorted[hi],v=Math.min(1,Math.max(0,(x-a[0])/(b[0]-a[0]||1)))
  return p.amp*(a[1]*(1-v)+b[1]*v)
 }
 return p.amp*(u<.5?1:-1)
}
export function harmonicCoefficients(samples:number[],harmonics:number){
 const N=samples.length
 return range(harmonics+1).map(n=>{
  let cos=0,sin=0
  for(let j=0;j<N;j++){
   const a=TAU*j*n/N
   cos+=samples[j]*Math.cos(a);sin+=samples[j]*Math.sin(a)
  }
  return {a:cos/N*(n===0?1:2),b:sin/N*2}
 })
}
export function fourierData(p:Params,sketch:Point[]){
 const ordered=[...sketch].sort((a,b)=>a[0]-b[0])
 const original=(angle:number)=>targetWave(p,ordered,angle)
 const samples=range(512).map(i=>original(TAU*i/512))
 const cs=harmonicCoefficients(samples,p.harmonics)
 const value=(angle:number)=>cs.reduce((s,v,i)=>s+v.a*Math.cos(i*angle)+v.b*Math.sin(i*angle),0)
 const error=Math.sqrt(samples.reduce((s,x,i)=>s+(x-value(TAU*i/samples.length))**2,0)/samples.length)
 return {original,value,cs,error}
}
export function chladni(x:number,y:number,m:number,n:number,size:number,circular:boolean){
 if(circular){
  const r=Math.hypot(x,y)/size
  return Math.cos(m*Math.PI*r)*Math.cos(n*Math.atan2(y,x))
 }
 const a=(x+1)*Math.PI/(2*size),b=(y+1)*Math.PI/(2*size)
 return Math.cos(m*a)*Math.cos(n*b)-Math.cos(n*a)*Math.cos(m*b)
}
export function fieldValue(id:number,p:Params,x:number,y:number,t:number){
 if(id===48){
  const a=chladni(x,y,p.m,p.n,p.size,!!p.shape),b=chladni(x,y,p.m+1,p.n,p.size,!!p.shape)
  const v=(a+(b-a)*p.mix)*p.strength
  return p.view===1?v*Math.cos(TAU*t):Math.exp(-Math.abs(v)*(p.view===2?16:6))
 }
 if(id===49){
  const r=Math.hypot(x,y),theta=Math.atan2(y,x)
  let v=0
  for(let j=1;j<=p.harmonics;j++)v+=Math.cos(j*p.radial*r)*Math.cos(j*theta)*Math.cos(j*t*TAU+p.phase*rad)/j
  v*=p.amp*Math.exp(-p.damping*r)
  return p.view===1?Math.exp(-9*Math.abs(v)):v
 }
 if(id===50){
  let displacement=0,energy=0
  const groups=p.view?new Map<number,Point>():undefined
  for(let i=0;i<p.count;i++){
   const dist=Math.hypot(x-p['x'+i],y-p['y'+i]),f=p['f'+i],a=p['a'+i],phase=TAU*dist/p['l'+i]+p['p'+i]*rad
   displacement+=a*Math.sin(phase-TAU*f*t/110)
   if(groups){const c=groups.get(f)??[0,0];c[0]+=a*Math.cos(phase);c[1]+=a*Math.sin(phase);groups.set(f,c)}
  }
  if(groups)for(const [a,b] of groups.values())energy+=(a*a+b*b)/2
  return p.view===1?Math.sqrt(energy):p.view===2?Math.exp(-5*Math.sqrt(energy)):displacement
 }
 if(id===51)return p.amp*Math.sin((x+1)*Math.PI*p.mode/2)*Math.sin((y+1)*Math.PI*p.vertical/2)*Math.cos(TAU*t)
 const spacing=p.spacing,angle=p.angle*rad*(.75+.25*t),u=(x*Math.cos(angle)-y*Math.sin(angle))*p.scale+p.offset*(p.mode===4?2.5:1),v=(x*Math.sin(angle)+y*Math.cos(angle))*p.scale+(p.mode===4?p.offset:0)
 function grid(a:number,b:number){
  let distance:number
  if(p.mode===1||p.mode===4)distance=Math.hypot(a,b)
  else if(p.mode===2)distance=Math.atan2(b,a)/Math.PI
  else if(p.mode===3)distance=Math.hypot(mod(a+spacing/2,spacing)-spacing/2,mod(b+spacing/2,spacing)-spacing/2)
  else distance=a
  return Math.exp(-Math.pow((mod(distance+spacing/2,spacing)-spacing/2)/(spacing*p.width),2))
 }
 return (grid(x,y)+p.opacity*grid(u,v))/(1+p.opacity)
}
export type Tone={frequency:number;amplitude:number;phase:number}
export function tones(id:number,p:Params):Tone[]{
 if(id===54)return [{frequency:p.f1,amplitude:p.amp,phase:0},{frequency:p.f2,amplitude:p.amp*p.ratio,phase:p.phase*rad}]
 if(id===55||id===50)return range(p.count).filter(i=>id===50||p['v'+i]).map(i=>{
  const advance=id===50?TAU*Math.hypot(p['x'+i],p['y'+i])/p['l'+i]:0
  return {frequency:p['f'+i],amplitude:p['a'+i],phase:Math.PI-(p['p'+i]*rad+advance)}
 })
 return [{frequency:id===51?standingFrequency(p):p.f,amplitude:p.amp??.7,phase:0}]
}
function graph(f:(x:number)=>number,color:string,x=1,y=0,n=480):Path{
 return line(sample(a=>[a*x,y+f(a)],n,1,-1),color,1.4)
}
export function waves(id:number,p:Params,t:number,sketch:Point[]):Geometry{
 const paths:Path[]=[]
 if(id===48)return {paths:[frame()],stats:[p.m===p.n&&p.shape===0&&p.mix===0?'Equal modes: field cancels everywhere':'Modes ('+p.m+', '+p.n+')',p.shape?'Circular approximation':'Normalized square domain','Audio tone '+p.f+' Hz']}
 if(id===49)return {paths:[frame()],stats:[p.harmonics+' harmonics','Damping '+p.damping.toFixed(2),'Amplitude '+p.amp.toFixed(2)]}
 if(id===50)return {paths:[frame()],stats:[p.count+' active sources','λ₁ = '+p.l0.toFixed(2)+' domain units',p.view===1?'RMS displacement':p.view===2?'Low-amplitude contours':'Time slowed for display']}
 if(id===51){
  const f=standingFrequency(p),a=TAU*t,scale=Math.sqrt(p.length)
  if(p.view===2)return {paths:[frame()],stats:[f.toFixed(2)+' Hz model frequency','Square membrane modes '+p.mode+' × '+p.vertical,'One cycle across the timeline']}
  paths.push({role:'bounds',points:[[-scale,-2],[scale,2]]},guide([[-scale,0],[scale,0]]))
  paths.push(graph(x=>standing((x+1)*p.length/2,t/f,p.mode,p.length,f,p.amp), '#8adfff',scale))
  if(p.view===1){
   paths.push(graph(x=>.5*p.amp*Math.sin(p.mode*Math.PI*(x+1)/2+a),'#ffac87',scale),graph(x=>.5*p.amp*Math.sin(p.mode*Math.PI*(x+1)/2-a),'#d48fff',scale))
  }
  paths.push(mark(range(p.mode+1).map(i=>[(2*i/p.mode-1)*scale,0]),'#ffe3b6',5))
  paths.push(mark(range(p.mode).map(i=>[(2*(i+.5)/p.mode-1)*scale,(-1)**i*p.amp*Math.cos(a)]),'#a4e9ff',4))
  return {paths,stats:[f.toFixed(2)+' Hz model frequency',p.mode+1+' string nodes','One cycle across the timeline']}
 }
 if(id===52){
  const {original,value,cs,error}=fourierData(p,sketch)
  const angle=(x:number)=>(x+1)*Math.PI+t*TAU
  paths.push({role:'bounds',points:[[-2,-2.1*p.amp],[2,2.1*p.amp]]})
  paths.push(graph(x=>original(angle(x)),'#8a89c5',2),graph(x=>value(angle(x)),'#ffb784',2,0,750))
  if(p.terms)cs.slice(1,9).forEach(({a,b},i)=>paths.push(graph(x=>a*Math.cos((i+1)*angle(x))+b*Math.sin((i+1)*angle(x)),hue(190+16*i),2,-p.amp*1.6)))
  return {paths,stats:[p.harmonics+' harmonic slots','RMS error '+error.toFixed(4),'DC '+cs[0].a.toFixed(4)]}
 }
 if(id===53)return {paths:[frame()],stats:['Relative rotation '+(p.angle*(.75+.25*t)).toFixed(1)+'°','Grid spacing '+p.spacing.toFixed(3),'Relative scale '+p.scale.toFixed(3)]}
 const indices=range(p.count??2).filter(i=>id!==55||p['v'+i])
 const components=tones(id,p),maximum=Math.max(1,components.reduce((v,tone)=>v+tone.amplitude,0)),seconds=id===54?p.seconds:.025
 const timeAt=(x:number)=>(t+(x+1)/2)*seconds
 const value=(tone:Tone,x:number,i:number)=>{
  const spatial=id===55&&p.view===1
  const cycles=spatial?(x+1)*Math.cos(p['d'+indices[i]]*rad)/p['l'+indices[i]]-t*seconds*tone.frequency:tone.frequency*timeAt(x)
  return tone.amplitude*Math.sin(TAU*cycles+(spatial?p['p'+indices[i]]*rad:tone.phase))
 }
 const ys=(x:number)=>components.reduce((a,source,i)=>a+value(source,x,i),0)
 const bins=new Map<number,Point>()
 for(const tone of components){
  const [x,y]=bins.get(tone.frequency)??[0,0]
  bins.set(tone.frequency,[x+tone.amplitude*Math.cos(tone.phase),y+tone.amplitude*Math.sin(tone.phase)])
 }
 const spatialHz=id===55&&p.view===1?indices.map(i=>Math.abs(Math.cos(p['d'+i]*rad)/p['l'+i])*2):[]
 const graphSamples=Math.min(12000,Math.ceil(Math.max(120,...components.map(x=>x.frequency*seconds*8),...spatialHz.map(x=>x*16))))
 paths.push({role:'bounds',points:[[-2.7,-2],[2.7,2]]})
 if(id===55&&p.view===2){
  for(const [frequency,phasor] of bins){
   const x=4*(frequency/1200)-2
   paths.push(line([[x,-1],[x,-1+2*Math.hypot(...phasor)/maximum]],hue(185+frequency*.3),2))
  }
 }else{
  components.forEach((source,i)=>paths.push(graph(x=>value(source,x,i)/maximum,hue(185+47*i),2.5,0,graphSamples)))
  paths.push(graph(x=>ys(x)/maximum,'#ffd2f0',2.5,0,graphSamples))
  if(id===54){
   const [a,b]=components
   const envelope=(x:number)=>{
    const phase=TAU*(b.frequency-a.frequency)*timeAt(x)+b.phase-a.phase
    return Math.hypot(a.amplitude+b.amplitude*Math.cos(phase),b.amplitude*Math.sin(phase))/maximum
   }
   paths.push(graph(envelope,'#c370f9',2.5,0,graphSamples),graph(x=>-envelope(x),'#c370f9',2.5,0,graphSamples))
   if(p.spectrum)for(const [frequency,phasor] of bins){const x=4*frequency/1200-2;paths.push(line([[x,-1.82],[x,-1.82+Math.hypot(...phasor)/maximum*.65]],hue(184+frequency*.3),2))}
  }
 }
 return {paths,stats:id===54?[beatFrequency(p.f1,p.f2).toFixed(1)+' Hz beat',p.f1+' Hz + '+p.f2+' Hz',seconds.toFixed(3)+' s window']:[components.length+' components',p.view===2?'Frequency (horizontal)':'Signed displacement sum']}
}

