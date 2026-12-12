import {bySlug,experiments,experimentPath} from './registry.ts'
import {Preview} from './visual.tsx'
import {BookOpen,ChartNoAxesColumn,Grid2X2,Infinity as InfinityIcon,ScanLine,Target} from 'lucide-react'

export const fractalExperiments=experiments.filter(experiment=>experiment.category.slug==='fractals')
export const fractalColorNames=['Electric','Cosmic','Viridis','Fire','Ice'] as const

export function FractalHero(){
  const julia=bySlug.julia
  return <div className="fractal-hero-art" aria-hidden="true"><Preview experiment={julia} variant={{label:'Julia detail',params:{cx:-.745,cy:.113,iterations:125},palette:'Electric',thickness:1}}/></div>
}

export function FractalNav({slug,preset}:{slug?:string;preset?:number}){
  const deep=slug==='mandelbrot'&&preset===4
  const links=[
    {label:'Mandelbrot Set',href:experimentPath(bySlug.mandelbrot),icon:InfinityIcon,current:slug==='mandelbrot'&&!deep},
    {label:'Julia Sets',href:experimentPath(bySlug.julia),icon:ScanLine,current:slug==='julia'},
    {label:'Deep Zoom',href:experimentPath(bySlug.mandelbrot)+'?preset=4',icon:Target,current:deep},
    {label:'Fractal Gallery',href:slug?'#fractal-gallery':'#library',icon:Grid2X2,current:false},
    {label:'Analysis & Stats',href:slug?'#fractal-coordinates':experimentPath(bySlug.mandelbrot)+'#fractal-coordinates',icon:ChartNoAxesColumn,current:false},
    {label:'Learn',href:slug?'#fractal-theory':experimentPath(bySlug.mandelbrot)+'#fractal-theory',icon:BookOpen,current:false},
  ]
  return <nav className="fractal-tabs panel" aria-label="Fractal Universe navigation">
    {links.map(({href,label,icon:Icon,current})=><a key={label} href={href} className={current?'selected':undefined} aria-current={current?'page':undefined}><Icon size={16}/>{label}</a>)}
    {slug&&<label className="fractal-switch"><span>Experiment</span><select aria-label="Switch fractal experiment" value={slug} onChange={event=>window.location.assign(experimentPath(bySlug[event.target.value]))}>
      {fractalExperiments.map(experiment=><option key={experiment.slug} value={experiment.slug}>{experiment.name}</option>)}
    </select></label>}
  </nav>
}
