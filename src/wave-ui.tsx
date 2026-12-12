import {useEffect,useMemo,useRef} from 'react'
import {fourierData,tones} from './phase2/waves.ts'
import type {Point} from './math.ts'
import {AudioWaveform,BookOpen,Flower2,Layers3,Radio,Signal,SquareActivity,Triangle} from 'lucide-react'
import {experimentPath,experiments,type Experiment,type Params} from './registry.ts'
import {Preview} from './visual.tsx'

export const waveExperiments=experiments.filter(model=>model.category.slug==='waves')
const order=['chladni','cymatics','interference','fourier-series','standing-waves','beat-frequency','moire','superposition']
const families=[
  {slug:'chladni',label:'Chladni & Cymatics',icon:Flower2},
  {slug:'interference',label:'Wave Interference',icon:Radio},
  {slug:'fourier-series',label:'Fourier Series',icon:SquareActivity},
  {slug:'standing-waves',label:'Standing Waves',icon:AudioWaveform},
  {slug:'beat-frequency',label:'Beat Frequencies',icon:Signal},
]
const icons=[Flower2,Radio,Radio,SquareActivity,AudioWaveform,Signal,Layers3,Triangle]
const descriptions=['Vibration modes on a plate','Radial and angular harmonics','Superposition and fringes','Decompose and reconstruct','Nodes and antinodes','Interference of nearby tones','Fringes from overlapping grids','Add wave components']
export const waveIntroParams=(e:Experiment)=>e.id===48?{...e.defaults,shape:1,view:3,grains:1850,f:413}:e.defaults

export function WaveTabs({active}:{active?:Experiment}){
  return <nav className="wave-tabs" aria-label="Wave topics">{families.map(({slug,label,icon:Icon})=>{
    const model=waveExperiments.find(entry=>entry.slug===slug)!
    const selected=active?.slug===slug||slug==='chladni'&&active?.slug==='cymatics'
    return <a key={slug} href={experimentPath(model)} aria-current={selected?'page':undefined} className={selected?'selected':undefined}><Icon size={19}/>{label}</a>
  })}</nav>
}

export function WaveMenu({active}:{active:Experiment}){
  return <nav className="wave-menu" aria-label="Wave experiments">{order.map((slug,index)=>{
    const model=waveExperiments.find(entry=>entry.slug===slug)!
    const Icon=icons[index]
    return <a key={slug} href={experimentPath(model)} aria-label={model.name} aria-description={descriptions[index]} aria-current={model===active?'page':undefined} className={model===active?'selected':undefined}><Icon size={20}/><span><strong>{model.name}</strong><small>{descriptions[index]}</small></span></a>
  })}</nav>
}

export function WavePresets({active}:{active:Experiment}){
  return <section className="panel wave-presets"><div className="section-heading"><h2><Layers3 size={18}/> Wave Lab Presets</h2></div>
    <nav aria-label="Wave lab preset experiments">{order.map(slug=>{
      const model=waveExperiments.find(entry=>entry.slug===slug)!
      return <a key={slug} href={experimentPath(model)} aria-label={model.name+' preset experiment'} className={model===active?'selected':undefined} aria-current={model===active?'page':undefined}>
        <Preview experiment={model} params={waveIntroParams(model)}/><span>{model.name}</span>
      </a>
    })}</nav>
  </section>
}

export function WaveLessonIntro({e,onOpen}:{e:Experiment;onOpen:()=>void}){
  return <section className="panel wave-lesson-intro">
    <div className="section-heading"><h2><BookOpen size={18}/> Lesson &amp; Exploration</h2></div>
    <div className="wave-lesson-preview"><Preview experiment={e} params={waveIntroParams(e)}/><strong>{e.name}</strong></div>
    <p>{e.insight}</p>
    <button type="button" className="button primary" onClick={onOpen}><BookOpen size={15}/> Start Lesson</button>
  </section>
}

export function WaveTrace({e,p,t,sketch}:{e:Experiment;p:Params;t:number;sketch:Point[]}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const signal=useMemo(()=>{
    if(e.id===52){
      const series=fourierData(p,sketch)
      return (time:number)=>series.value(time*p.f*Math.PI*2)/Math.max(1,p.amp)
    }
    const list=tones(e.id,p)
    const max=Math.max(1,list.reduce((sum,tone)=>sum+tone.amplitude,0))
    return (time:number)=>list.reduce((sum,tone)=>sum+tone.amplitude*Math.sin(time*tone.frequency*Math.PI*2+tone.phase),0)/max
  },[e.id,p,sketch])
  useEffect(()=>{
    const view=canvas.current
    const ctx=view?.getContext('2d')
    if(!view||!ctx)return
    const {width,height}=view
    ctx.clearRect(0,0,width,height)
    ctx.beginPath()
    const sampleWindow=e.id===52?3/p.f:e.id===54?.25:.025
    for(let x=0;x<width;x++){
      const point=signal(x/width*sampleWindow+t*sampleWindow)
      const y=height/2-Math.max(-1,Math.min(1,point))*height*.38
      if(x)ctx.lineTo(x,y)
      else ctx.moveTo(x,y)
    }
    ctx.strokeStyle='#be8bff'
    ctx.shadowColor='#865dff'
    ctx.shadowBlur=6
    ctx.lineWidth=3
    ctx.stroke()
  },[e.id,p.f,t,signal])
  return <div className="wave-signal"><canvas ref={canvas} width={640} height={62} role="img" aria-label="Generated signal preview"/></div>
}
