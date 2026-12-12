import {BookOpen,Box,ChevronRight,Hash,Network,Shapes,Sigma,Sparkles} from 'lucide-react'
import {experimentPath,experiments,type Experiment,type Params} from './registry.ts'
import {Formula,Preview} from './visual.tsx'
import {gcd} from './phase2/numbers.ts'
import {useState} from 'react'
import {readLocal,writeLocal} from './storage.ts'

export const numberExperiments=experiments.filter(experiment=>experiment.category.slug==='number-theory')
const featuredOrder=['modular-multiplication','ulam-spiral','pascal-triangle','sacks-spiral','polygon-string-art']
const featuredModels=featuredOrder.map(slug=>numberExperiments.find(experiment=>experiment.slug===slug)!)
const featuredParams={count:400,k:173,prime:1}
export const numberIntroParams=(e:Experiment)=>e.id===40?{...e.defaults,...featuredParams}:e.defaults

export function NumberModels({active,featured=false}:{active?:Experiment;featured?:boolean}){
  const models=featured?featuredModels:[...featuredModels,...numberExperiments.filter(model=>!featuredOrder.includes(model.slug))]
  return <nav className="number-models" aria-label={featured?'Featured visualizations':'Number theory visualizations'}>
    {models.map(model=><a key={model.slug} href={experimentPath(model)} aria-current={model===active?'page':undefined} className={model===active?'selected':undefined}>
      <Preview experiment={model} params={numberIntroParams(model)}/><span>{model.name}</span>
    </a>)}
  </nav>
}

const insightTabs=[{name:'Insights',icon:Sparkles},{name:'Formulas',icon:Sigma},{name:'Properties',icon:Box},{name:'Notes',icon:BookOpen}] as const

export function NumberInsights({e,p,stats,selection,onLesson,onCopy}:{e:Experiment;p:Params;stats:string[];selection:string;onLesson:()=>void;onCopy:()=>void}){
  const [active,setActive]=useState<(typeof insightTabs)[number]['name']>('Insights')
  const noteKey='number-theory-note-'+e.slug
  const [note,setNote]=useState(()=>readLocal(noteKey,''))
  const modular=e.id===40&&!p.mode
  const k=Math.round(p.k),n=Math.round(p.count)
  const divisor=modular?gcd(k,n):undefined
  const modularInsight=divisor===1
    ?'Multiplication by '+k+' permutes the '+n+' residues. A permutation can contain several disjoint cycles.'
    :modular?'Each product is a multiple of '+divisor+' modulo '+n+'. Some residues feed into cycles without belonging to one.':undefined

  return <section className="panel number-insights" aria-label="Pattern insights">
    <div className="number-insight-tabs" role="group" aria-label="Pattern information">
      {insightTabs.map(({name,icon:Icon})=><button key={name} type="button" aria-pressed={active===name} onClick={()=>setActive(name)}><Icon size={15}/>{name}</button>)}
    </div>
    {active==='Insights'&&<div className="number-insight-content">
      <h2><Network size={19}/> Observed Patterns</h2>
      <p>{modularInsight??e.insight}</p>
      {selection&&<p className="number-selection" aria-live="polite">{selection}</p>}
      <div className="number-observations">{stats.map(stat=><span key={stat}>{stat}</span>)}</div>
      <div className="number-takeaway"><h3><Sparkles size={18}/> Try This</h3><p>Load “{e.presets[1].name}” and compare the pattern with the current visualization.</p></div>
    </div>}
    {active==='Formulas'&&<div className="number-insight-content"><h2><Sigma size={19}/> Mathematical model</h2><Formula value={e.formula}/><button className="button small" onClick={onCopy}>Copy LaTeX</button></div>}
    {active==='Properties'&&<div className="number-insight-content"><h2><Box size={19}/> Current properties</h2><dl>
      {modular&&<><div><dt>Modulus N</dt><dd>{n}</dd></div><div><dt>Integer multiplier</dt><dd>{k}</dd></div><div><dt>Greatest common divisor</dt><dd>{divisor}</dd></div></>}
      {stats.map(stat=><div key={stat}><dt>{stat}</dt></div>)}
    </dl></div>}
    {active==='Notes'&&<div className="number-insight-content"><h2><BookOpen size={19}/> Experiment notes</h2><label>My notes<textarea rows={5} maxLength={1600} value={note} onChange={event=>{const value=event.target.value;setNote(value);writeLocal(noteKey,value)}}/></label></div>}
    <button className="button small number-lesson" onClick={onLesson}><BookOpen size={15}/> Open lesson</button>
  </section>
}

export function NumberLearning({onLesson}:{onLesson?:()=>void}){
  const topics=[
    {label:'Modular Arithmetic',slug:'modular-clock',detail:'Residues and operations',icon:Hash},
    {label:'Prime Patterns',slug:'ulam-spiral',detail:'Read a prime spiral',icon:Sparkles},
    {label:'Binomial Coefficients',slug:'pascal-triangle',detail:'Pascal’s triangle modulo m',icon:Sigma},
    {label:'Multiplicative Structure',slug:'modular-multiplication',detail:'GCD, fixed points and cycles',icon:Shapes},
  ]
  return <section className="panel number-learning">
    {onLesson?<button className="button" onClick={onLesson}><BookOpen size={20}/> Learn More</button>:<h2><BookOpen size={20}/> Learn More</h2>}
    {topics.map(({slug,label,detail,icon:Icon})=><a key={slug} href={experimentPath(numberExperiments.find(experiment=>experiment.slug===slug)!)+'?lesson=1'}>
      <Icon size={20}/><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={15}/>
    </a>)}
  </section>
}
