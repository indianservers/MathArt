import {useState} from 'react'
import {BookOpen,Sparkles,Trophy} from 'lucide-react'
import {experimentPath,experiments,groups,type Experiment,type Params} from '../registry.ts'
import {Formula,Preview} from '../visual.tsx'
import {readLocal,writeLocal,type Creation} from '../storage.ts'
import type {SavedArtwork} from './art-studio.tsx'

const completionKey='challenge-completion-v3'
type Completion=Record<string,number>
const history=()=>readLocal<Completion>(completionKey,{})
export function challengeFor(e:Experiment){
 const alternatives=e.presets.flatMap((preset,index)=>e.controls.filter(c=>!c.hidden&&Math.abs(preset.params[c.id]-e.defaults[c.id])>Math.max(1e-7,c.step*.00002)).map(control=>({preset,index,control})))
 return alternatives.find(o=>!o.control.choices)??alternatives[0]
}
export function ReleaseChallenges({e,p}:{e:Experiment;p:Params}){
 const [done,setDone]=useState(history),[choice,setChoice]=useState(''),[answers,setAnswers]=useState<Record<string,string>>({})
 const set=(key:string,text:string)=>setAnswers(old=>({...old,[key]:text}))
 const a=e.slug+'-formula',b=e.slug+'-preset'
 const peers=experiments.filter(v=>v.category===e.category),alternate=peers.filter(v=>v!==e&&v.formula!==e.formula).slice(0,3),values=[e,...alternate]
 values.sort((x,y)=>(x.id*29+e.id*11)%41-(y.id*29+e.id*11)%41)
 const task=challengeFor(e)
 const conclude=(key:string,passed:boolean,success:string,fail:string)=>{
  set(key,passed?success:fail)
  if(passed){const next={...done,[key]:Date.now()};setDone(next);writeLocal(completionKey,next)}
 }
 return <div className="release-challenges">
  <h3><Trophy size={15}/> Challenges</h3>
  <section className="challenge"><h4>Identify the model {done[a]?'✓':''}</h4><p>Which equation defines {e.name}?</p>
   {values.map(alt=><label className="challenge-option" key={alt.slug}><input type="radio" name={'formula-'+e.slug} checked={choice===alt.slug} onChange={()=>setChoice(alt.slug)}/><Formula value={alt.formula}/></label>)}
   <details><summary>Hint</summary><p>{e.insight}</p></details>
   <button className="button small" disabled={!choice} onClick={()=>conclude(a,choice===e.slug,'Correct formula.','Compare the operations and variables with the equation inspector.')}>Check formula</button>
   {answers[a]&&<p role="status">{answers[a]}</p>}
  </section>
  {task&&<section className="challenge"><h4>Recreate a configuration {done[b]?'✓':''}</h4><p>Use the controls to match the {task.control.label.toLowerCase()} of the “{task.preset.name}” preset. Observe how the change affects {e.name.toLowerCase()}.</p>
    <details><summary>Hint and steps</summary><ol><li>Load “{task.preset.name}” and read the control value.</li><li>Reset the workspace, then set {task.control.label.toLowerCase()} to {task.control.choices?.[task.preset.params[task.control.id]]??Number(task.preset.params[task.control.id].toFixed(6))}.</li><li>Scrub the timeline and check the configuration.</li></ol></details>
    <button className="button small" onClick={()=>conclude(b,Math.abs(p[task.control.id]-task.preset.params[task.control.id])<=Math.min(.01,task.control.step*.51),'Parameter matches the target.','Change the highlighted parameter to the value used by the preset.')}>Check target parameter</button>
    {answers[b]&&<p role="status">{answers[b]}</p>}
   </section>}
 </div>
}
export function Challenges(){
 const done=history(),[level,setLevel]=useState(''),[studio,setStudio]=useState(''),[mode,setMode]=useState(false)
 const filtered=experiments.filter(e=>(!level||e.difficulty===level)&&(!studio||e.category.slug===studio)&&(!mode||!(done[e.slug+'-formula']&&done[e.slug+'-preset'])))
 const total=experiments.reduce((sum,e)=>sum+1+Number(!!challengeFor(e)),0)
 const dates=Object.entries(done).sort((a,b)=>b[1]-a[1]).slice(0,5)
 return <div className="release-page">
   <header className="page-hero panel"><div className="page-copy"><h1>Mathematical <em>Challenges</em></h1><p>Practice reading equations and recreating experiment configurations. Your results stay on this device.</p><div className="progress-row"><progress value={Object.keys(done).length} max={total}/><span>{Object.keys(done).length} / {total} passed</span></div></div></header>
   <div className="filters panel"><select aria-label="Challenge studio" value={studio} onChange={e=>setStudio(e.target.value)}><option value="">All studios</option>{groups.map(g=><option value={g.slug} key={g.slug}>{g.name}</option>)}</select><select aria-label="Challenge difficulty" value={level} onChange={e=>setLevel(e.target.value)}><option value="">All difficulty levels</option>{['Beginner','Intermediate','Advanced'].map(v=><option key={v}>{v}</option>)}</select><label className="inline-check">Incomplete only <input type="checkbox" checked={mode} onChange={ev=>setMode(ev.target.checked)}/></label></div>
   {dates.length>0&&<section className="panel release-panel"><h2>Recent achievements</h2><ul>{dates.map(([k,v])=><li key={k}>{experiments.find(e=>k.startsWith(e.slug+'-'))?.name??k} · {new Date(v).toLocaleDateString()}</li>)}</ul></section>}
   <div className="release-cards">{filtered.map(e=><article className="panel compact-release" key={e.slug}><Trophy size={19}/><div><h3>{e.name}</h3><p>{e.difficulty} · {Number(!!done[e.slug+'-formula'])+Number(!!done[e.slug+'-preset'])} of {challengeFor(e)?2:1} passed</p></div><a className="button small" href={experimentPath(e)+'?lesson=1'}>Open challenges</a></article>)}</div>
  </div>
}
export function Gallery({creations}:{creations:Creation[]}){
 const [art,setArt]=useState(()=>readLocal<SavedArtwork[]>('art-gallery',[]))
 const [type,setType]=useState(0)
 const [confirmation,setConfirmation]=useState('')
 return <div className="release-page"><header className="page-hero panel"><div className="page-copy"><h1>Interactive <em>Gallery</em></h1><p>Open saved artwork or start with a mathematical pattern you can edit and replay.</p><div className="actions"><a className="button primary" href="/art-studio"><Sparkles size={16}/> Create artwork</a><a className="button" href="/creations">My Creations</a></div></div></header>
  <div className="panel filters">{['My artwork','Experiment creations','Curated patterns'].map((v,i)=><button key={v} className={'button small '+(type===i?'primary':'')} onClick={()=>setType(i)}>{v}</button>)}</div>
  <div className="release-cards gallery-cards">
  {type===0&&art.map(a=><article className="panel gallery-card" key={a.id}><a href={'/art-studio?edit='+encodeURIComponent(a.id)}><img src={a.thumb} alt={a.project.name}/></a><div><h3>{a.project.name}</h3><div className="actions"><a className="button small" href={'/art-studio?edit='+encodeURIComponent(a.id)}>Edit</a><a className="button small" href={'/animation-studio?edit='+encodeURIComponent(a.id)}>Animate</a><button className="button small" onClick={()=>{if(confirmation!==a.id){setConfirmation(a.id);return}const next=art.filter(x=>x.id!==a.id);setArt(next);writeLocal('art-gallery',next);setConfirmation('')}}>{confirmation===a.id?'Confirm removal':'Remove'}</button></div></div></article>)}
  {type===1&&creations.map(a=><article className="panel gallery-card" key={a.id}><a href={experimentPath(experiments.find(e=>e.slug===a.slug)!)+'?edit='+a.id}><img src={a.thumb} alt={a.name}/></a><div><h3>{a.name}</h3><a className="button small" href={'/animation-studio?source='+encodeURIComponent(a.id)}>Animate creation</a></div></article>)}
  {type===2&&[0,9,24,34,40,48,56,64,65,72,74,78].map(i=>{const e=experiments[i];return <article className="panel gallery-card" key={e.slug}><a href={experimentPath(e)}><Preview experiment={e}/></a><div><h3>{e.name}</h3><a className="button small" href={experimentPath(e)}><BookOpen size={14}/> Explore</a></div></article>})}
  {((type===0&&!art.length)||(type===1&&!creations.length))&&<div className="panel empty"><LayersIcon/><h2>{type===0?'No compositions saved':'No experiment creations'}</h2><a className="button primary" href={type===0?'/art-studio':'/explore'}>{type===0?'Open Art Studio':'Browse experiments'}</a></div>}
  </div>
 </div>
}
function LayersIcon(){return <Sparkles size={23}/>}

