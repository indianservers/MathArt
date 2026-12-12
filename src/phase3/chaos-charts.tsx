import {useEffect,useRef,useState} from 'react'
import {Activity,AudioWaveform,CircleDot,ScanLine} from 'lucide-react'
import {render,type Display} from '../render.ts'
import type {Experiment,Params} from '../registry.ts'

const attractorViews=[{view:4,name:'Time series',Icon:AudioWaveform},{view:6,name:'Poincaré section',Icon:CircleDot},{view:5,name:'Visit density',Icon:Activity}]
const pendulumViews=[{view:1,name:'Energy over time',Icon:Activity},{view:2,name:'Phase portrait',Icon:ScanLine}]
function Chart({e,p,t,d,view,name,select,Icon}:{e:Experiment;p:Params;t:number;d:Display;view:number;name:string;select:(v:number)=>void;Icon:typeof Activity}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const canvas=ref.current!,ctx=canvas.getContext('2d')!,rendering=()=>render(ctx,canvas.width,canvas.height,e,{...p,view},{...d,zoom:1,x:0,y:0,glow:.48,grid:1,chaosTrace:true,chaosPoints:true},t,[],{preview:true})
  let frame=0
  const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){cancelAnimationFrame(frame);frame=requestAnimationFrame(rendering)}},{rootMargin:'50px'})
  observer.observe(canvas)
  return ()=>{observer.disconnect();cancelAnimationFrame(frame)}
 },[e,p,t,d,view])
 return <button className={'panel chaos-chart '+(p.view===view?'selected':'')} onClick={()=>select(view)} aria-pressed={p.view===view}><span><Icon size={14}/>{name}</span><canvas role="img" aria-label={name+' preview'} ref={ref} width={255} height={104}/></button>
}
export function ChaosCharts({e,p,t,d,select}:{e:Experiment;p:Params;t:number;d:Display;select:(v:number)=>void}){
 const [projection,setProjection]=useState(1)
 const attractor=e.id!==67
 const list=attractor?attractorViews:pendulumViews,clock=Math.floor(t*12)/12
 const plane=['XY','XZ','YZ'][projection-1]
 return <section className="chaos-charts" aria-label="Dynamical system analysis">
  {attractor&&<div className="chaos-phase-card">
   <Chart e={e} p={p} t={clock} d={d} select={select} view={projection} name={plane+' phase projection'} Icon={ScanLine}/>
   <div className="chaos-projection-choices" role="group" aria-label="Phase projection plane">
    {['XY','XZ','YZ'].map((label,i)=><button key={label} type="button" aria-pressed={projection===i+1} className="button small" onClick={()=>{setProjection(i+1);select(i+1)}}>{label}</button>)}
   </div>
  </div>}
  {list.map(item=><Chart key={item.view} e={e} p={p} t={clock} d={d} select={select} {...item}/>)}</section>
}
