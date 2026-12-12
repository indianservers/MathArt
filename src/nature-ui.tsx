import {useState} from 'react'
import {Activity,BookOpen,Flower2,Layers3,Leaf,Network,Shell,Sigma,Sparkles} from 'lucide-react'
import {experimentPath,experiments,type Experiment} from './registry.ts'
import {Formula,Preview} from './visual.tsx'

export const natureModels=experiments.filter(model=>model.category.slug==='nature')
const icons=[Layers3,Sigma,Flower2,Leaf,Shell,Network,Shell,Activity]
const shortLabels=['Fibonacci','Golden Ratio','Sunflower','Pinecone','Logarithmic Spiral','Archimedean Spiral','Seashell','Reaction–Diffusion']

export function NatureTopics({active}:{active?:Experiment}){
 return <nav className="nature-topics" aria-label="Math in Nature experiments">
  {natureModels.map((model,index)=>{
   const Icon=icons[index]
   return <a key={model.slug} href={experimentPath(model)} aria-label={model.name} aria-current={model===active?'page':undefined} className={model===active?'selected':undefined}><Icon size={17}/>{shortLabels[index]}</a>
  })}
 </nav>
}

const tabs=['Insights','Formula','Live values'] as const

export function NatureInsight({e,stats,onCopy,onLesson}:{e:Experiment;stats:string[];onCopy:()=>void;onLesson:()=>void}){
 const [active,setActive]=useState<(typeof tabs)[number]>('Insights')
 return <section className="panel nature-insight" aria-label="Nature model information">
  <div className="nature-insight-tabs" role="group" aria-label="Nature insight tabs">
   {tabs.map(tab=><button key={tab} type="button" className="button small" aria-pressed={tab===active} onClick={()=>setActive(tab)}>{tab}</button>)}
  </div>
  <div className="nature-insight-content">
   {active==='Insights'&&<>
    <h2><Leaf size={18}/> Why it appears</h2>
    <div className="nature-note-preview"><Preview experiment={e}/><strong>{e.name}</strong></div>
    <p>{e.insight}</p>
    <button className="button primary small" onClick={onLesson}><BookOpen size={15}/> Open lesson</button>
   </>}
   {active==='Formula'&&<>
    <h2><Sigma size={18}/> Mathematical model</h2>
    <Formula value={e.formula}/>
    <button className="button small" onClick={onCopy}>Copy LaTeX</button>
   </>}
   {active==='Live values'&&<><h2><Activity size={18}/> Current values</h2><ul>{stats.map(stat=><li key={stat}>{stat}</li>)}</ul></>}
  </div>
 </section>
}

export function NatureLibrary({active}:{active:Experiment}){
 return <section className="panel nature-patterns" aria-label="Nature pattern explorations">
  <div className="section-heading"><h2><Sparkles size={18}/> Explore Natural Patterns</h2><a className="button small" href="/nature">View all</a></div>
  <div className="nature-pattern-cards">
   {natureModels.map(model=><a href={experimentPath(model)} key={model.slug} aria-current={model===active?'page':undefined} className={model===active?'selected':undefined}>
    <Preview experiment={model}/><strong>{model.name}</strong>
   </a>)}
  </div>
 </section>
}
