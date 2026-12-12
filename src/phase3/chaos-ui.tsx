import {useEffect,useMemo,useRef} from 'react'
import {Activity,AudioWaveform,BookOpen,Box,ChartNoAxesColumn,ChevronRight,CircleDot,Network,Play,ScanLine,Triangle} from 'lucide-react'
import {experimentPath,experiments,type Experiment,type Params} from '../registry.ts'
import {Formula,Preview} from '../visual.tsx'
import {trajectorySeparation} from './chaos.ts'

const systems=experiments.filter(e=>e.category.slug==='chaos')
const order=['lorenz','clifford','rossler','logistic-map','double-pendulum','chaos-game','game-of-life','langtons-ant']
const icons=[Activity,Network,CircleDot,AudioWaveform,ScanLine,Triangle,Box,Play]
const systemLabels=['Lorenz Attractor','Clifford Attractor','Rössler Attractor','Logistic Map','Double Pendulum','Chaos Game','Conway’s Game of Life','Langton’s Ant']

export const hasSensitivity=(id:number)=>id===64||id===66

export function ChaosSystems({active}:{active?:Experiment}){
  return <nav className="panel chaos-systems" aria-label="Chaos systems">
    <div className="chaos-systems-heading"><Box size={19}/><span><strong>Choose a system</strong><small>Explore nonlinear dynamics</small></span></div>
    <div className="chaos-system-links">{order.map((slug,i)=>{
      const model=systems.find(e=>e.slug===slug)!
      const Icon=icons[i]
      return <a key={slug} href={experimentPath(model)} aria-current={active===model?'page':undefined} className={active===model?'selected':undefined}><Icon size={18}/>{systemLabels[i]}</a>
    })}</div>
  </nav>
}

export function ChaosOverview({e,onVisualize,onPhase}:{e:Experiment;onVisualize:()=>void;onPhase?:()=>void}){
  return <section className="panel chaos-overview">
    <div className="section-heading"><strong className="chaos-overview-title"><Activity size={18}/>{e.name}</strong></div>
    <p>{e.description}</p>
    <Formula value={e.formula}/>
    <div className="chaos-overview-links">
      <button className="button small" onClick={onVisualize}><Play size={14}/> Visualization</button>
      {onPhase&&<button className="button small" onClick={onPhase}><ScanLine size={14}/> Phase Space</button>}
      <a className="button small" href="#chaos-metrics"><ChartNoAxesColumn size={14}/> Analysis &amp; Metrics</a>
      <a className="button small" href="#chaos-education"><BookOpen size={14}/> Education &amp; Insights</a>
    </div>
  </section>
}

function SeparationPlot({samples,t}:{samples:{time:number;distance:number}[];t:number}){
  const view=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const canvas=view.current,ctx=canvas?.getContext('2d')
    if(!canvas||!ctx||samples.length<2)return
    const {width:w,height:h}=canvas
    const left=40,top=8,right=w-12,bottom=h-22
    ctx.clearRect(0,0,w,h)
    const floor=Math.floor(Math.min(...samples.map(point=>Math.log10(Math.max(point.distance,1e-12)))))
    const ceiling=Math.ceil(Math.max(...samples.map(point=>Math.log10(Math.max(point.distance,1e-12)))))
    const topExponent=Math.max(floor+1,ceiling)
    const duration=samples.at(-1)!.time||1
    ctx.font='11px sans-serif'
    ctx.textBaseline='middle'
    for(let i=0;i<=4;i++){
      const y=top+(bottom-top)*i/4,exponent=topExponent+(floor-topExponent)*i/4
      ctx.fillStyle='#786294'
      ctx.fillText('10^'+Number(exponent.toFixed(1)),2,y)
      ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.strokeStyle='#ded4f1';ctx.stroke()
    }
    const x=(time:number)=>left+time/duration*(right-left)
    const y=(distance:number)=>bottom-(Math.log10(Math.max(distance,1e-12))-floor)/(topExponent-floor)*(bottom-top)
    ctx.beginPath()
    samples.forEach((point,i)=>i?ctx.lineTo(x(point.time),y(point.distance)):ctx.moveTo(x(point.time),y(point.distance)))
    ctx.strokeStyle='#8a31e9';ctx.lineWidth=1.8;ctx.stroke()
    const current=samples[Math.min(samples.length-1,Math.round((samples.length-1)*t))]
    ctx.beginPath();ctx.arc(x(current.time),y(current.distance),3,0,Math.PI*2);ctx.fillStyle='#661ed6';ctx.fill()
    ctx.fillStyle='#654d80';ctx.fillText('0',left,bottom+12)
    const end=duration.toFixed(1)+' time units'
    ctx.fillText(end,right-ctx.measureText(end).width,bottom+12)
  },[samples,t])
  return <canvas ref={view} height={124} width={320} role="img" aria-label="Log-scale trajectory separation over simulation time"/>
}

export function ChaosAnalysis({e,p,t,stats}:{e:Experiment;p:Params;t:number;stats:string[]}){
  const sensitivity=useMemo(()=>hasSensitivity(e.id)?trajectorySeparation(e.id,p):null,[e.id,p])
  const comparison=sensitivity?.samples??[]
  const current=comparison[Math.min(comparison.length-1,Math.round((comparison.length-1)*t))]
  const growth=current&&current.time>0&&current.distance>0&&sensitivity&&sensitivity.initial>0
    ?Math.log(current.distance/sensitivity.initial)/current.time
    :undefined
  return <div className="chaos-analysis" id="chaos-metrics">
    {hasSensitivity(e.id)&&<section className="panel chaos-sensitivity">
      <div className="section-heading"><h2><Network size={17}/> Sensitivity to Initial Conditions</h2></div>
      {comparison.length>1&&current?<><p>Two trajectories start apart by Δ₀ = <strong>{sensitivity!.initial.toPrecision(3)}</strong>.</p>
        <SeparationPlot samples={comparison} t={t}/>
        <dl><div><dt>Sampled separation</dt><dd>{current.distance.toExponential(2)}</dd></div>
          {growth!==undefined&&<div><dt>Mean log growth per time unit</dt><dd>{growth.toFixed(4)}</dd></div>}</dl>
      </>:<p>Use at least two trajectories to measure their separation.</p>}
    </section>}
    <section className="panel chaos-metrics">
      <div className="section-heading"><h2><ChartNoAxesColumn size={17}/> Key Metrics</h2></div>
      <ul>{stats.map(stat=><li key={stat}>{stat}</li>)}</ul>
    </section>
  </div>
}


export function ChaosEducation({e,onLesson}:{e:Experiment;onLesson:()=>void}){
  return <section className="panel chaos-education" id="chaos-education">
    <div className="section-heading"><h2><BookOpen size={18}/> Educational Insight</h2></div>
    <div className="chaos-education-content">
      <Preview experiment={e}/>
      <p>{e.insight}</p>
      <button className="button" onClick={onLesson}>Learn More <ChevronRight size={15}/></button>
    </div>
  </section>
}
