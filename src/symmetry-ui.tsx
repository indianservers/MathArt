import {useState} from 'react'
import {BookOpen,Box,Grid2X2,Hexagon,Layers3,Network,Search,Shapes,Sparkles,Triangle} from 'lucide-react'
import {experimentPath,experiments,type Experiment} from './registry.ts'
import {Formula,Preview} from './visual.tsx'

export const symmetryExperiments=experiments.filter(model=>model.category.slug==='symmetry')
const icons=[Shapes,Hexagon,Network,Sparkles,Layers3,Grid2X2,Box,Triangle]
const names=['Penrose Tiling','Voronoi Diagram','Delaunay Mesh','Islamic Geometric','Kaleidoscope','Regular Tessellation','Hyperbolic Tiling','Truchet Tiles']
export const symmetryIntroParams=(e:Experiment)=>e.id===56?{...e.defaults,depth:4}:e.defaults

export function SymmetryPatterns({active}:{active?:Experiment}){
  return <nav className="symmetry-pattern-types" aria-label="Pattern type">
    {symmetryExperiments.map((model,index)=>{
      const Icon=icons[index]
      return <a key={model.slug} href={experimentPath(model)} aria-current={active===model?'page':undefined} className={active===model?'selected':undefined}><Icon size={21}/><span>{names[index]}</span></a>
    })}
  </nav>
}

export function PatternLibrary({active,favorites,toggleFavorite}:{active:Experiment;favorites:string[];toggleFavorite:(slug:string)=>void}){
  const [query,setQuery]=useState('')
  const [filter,setFilter]=useState('')
  const matches=symmetryExperiments.filter((model,index)=>(!filter||model.slug===filter)&&(model.name+' '+names[index]).toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="panel symmetry-library" aria-label="Pattern Library">
    <div className="symmetry-library-heading">
      <h2><Layers3 size={19}/> Pattern Library</h2>
      <select value={filter} onChange={event=>setFilter(event.target.value)} aria-label="Filter pattern types">
        <option value="">All patterns</option>
        {symmetryExperiments.map((model,index)=><option key={model.slug} value={model.slug}>{names[index]}</option>)}
      </select>
      <label className="symmetry-search"><Search size={15}/><input aria-label="Search patterns" placeholder="Search patterns…" value={query} onChange={event=>setQuery(event.target.value)}/></label>
    </div>
    {matches.length?<div className="symmetry-library-grid">{matches.map(model=><article key={model.slug} className={model===active?'selected':undefined}>
      <a href={experimentPath(model)} aria-label={'Open '+model.name} aria-current={model===active?'page':undefined}><Preview experiment={model} params={symmetryIntroParams(model)}/><strong>{model.name}</strong></a>
      <button type="button" aria-label={(favorites.includes(model.slug)?'Remove favorite: ':'Add favorite: ')+model.name} aria-pressed={favorites.includes(model.slug)} onClick={()=>toggleFavorite(model.slug)}><Sparkles size={15} fill={favorites.includes(model.slug)?'currentColor':'none'}/></button>
    </article>)}</div>:<p className="symmetry-empty">No matching patterns. <button className="button small" onClick={()=>{setQuery('');setFilter('')}}>Clear filters</button></p>}
  </section>
}

const noteTabs=['Overview','Properties','Construction','Formulas'] as const
export function PatternNotes({e,stats,onLesson,onCopy}:{e:Experiment;stats:string[];onLesson:()=>void;onCopy:()=>void}){
  const [tab,setTab]=useState<(typeof noteTabs)[number]>('Overview')
  return <section className="panel symmetry-notes">
    <div className="section-heading"><h2><BookOpen size={18}/> Learning Notes</h2></div>
    <div className="symmetry-note-tabs" role="group" aria-label="Learning Notes sections">{noteTabs.map(name=><button key={name} className="button small" aria-pressed={tab===name} onClick={()=>setTab(name)}>{name}</button>)}</div>
    <div className="symmetry-note-content">
      {tab==='Overview'&&<><div className="symmetry-note-preview"><Preview experiment={e} params={symmetryIntroParams(e)}/><strong>{e.name}</strong></div><p>{e.insight}</p></>}
      {tab==='Properties'&&<><h3>Current pattern</h3>{stats.length>0&&<ul>{stats.map(stat=><li key={stat}>{stat}</li>)}</ul>}</>}
      {tab==='Construction'&&<><h3>Build the pattern</h3><p>{e.description}</p><p>Compare “{e.presets[0].name}” and “{e.presets[1].name}” in the preset gallery.</p></>}
      {tab==='Formulas'&&<><Formula value={e.formula}/><button className="button small" onClick={onCopy}>Copy LaTeX</button></>}
    </div>
    <button className="button small symmetry-open-lesson" onClick={onLesson}><BookOpen size={14}/> Open lesson</button>
  </section>
}
