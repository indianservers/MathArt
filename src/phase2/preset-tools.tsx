import {useState,type ChangeEvent} from 'react'
import type {Experiment,Params} from '../registry.ts'
import {configDownload,readLocal,validate,writeLocal,type Configuration} from '../storage.ts'
import {Preview} from '../visual.tsx'

interface SavedPreset{ id:string;name:string;config:Configuration}
export function PresetTools({e,config,restore}:{e:Experiment;config:()=>Configuration;restore:(config:Configuration)=>void}){
 const key='phase2-presets-'+e.slug
 const [saved,setSaved]=useState<SavedPreset[]>(()=>readLocal(key,[]))
 const [favorites,setFavorites]=useState<string[]>(()=>readLocal(key+'-favorites',[]))
 const [name,setName]=useState(''),[message,setMessage]=useState('')
 const [rename,setRename]=useState<string|null>(null)
 const save=(next:SavedPreset[])=>{setSaved(next);writeLocal(key,next)}
 function favorite(name:string){
  const next=favorites.includes(name)?favorites.filter(n=>n!==name):[...favorites,name]
  setFavorites(next);writeLocal(key+'-favorites',next)
 }
 async function load(ev:ChangeEvent<HTMLInputElement>){
  const f=ev.target.files?.[0];ev.target.value=''
  if(!f)return
  try{
   if(f.size>2_000_000)throw new Error('The preset exceeds 2 MB.')
   const raw=JSON.parse(await f.text()),data=validate(raw.config??raw)
   if(data.slug!==e.slug)throw new Error('Choose a configuration for this experiment.')
   const title=typeof raw.name==='string'?raw.name.trim().slice(0,50)||'Imported preset':'Imported preset'
   save([...saved,{id:crypto.randomUUID(),name:title,config:data}])
   setMessage('Preset imported.')
  }catch(error){setMessage(error instanceof Error?error.message:'Import failed.')}
 }
 return <details className="preset-tools">
   <summary>Manage presets</summary>
   <div className="preset-bookmarks">{e.presets.map(item=><button key={item.name} className="button small" aria-pressed={favorites.includes(item.name)} onClick={()=>favorite(item.name)}>{favorites.includes(item.name)?'★':'☆'} {item.name}</button>)}</div>
   <form className="actions" onSubmit={ev=>{
    ev.preventDefault()
    if(!name.trim())return
    save(rename?saved.map(item=>item.id===rename?{...item,name:name.trim()}:item):[...saved,{id:crypto.randomUUID(),name:name.trim(),config:config()}])
    setName('');setRename(null)
   }}><label className="preset-name">{rename?'Rename preset':'Preset name'} <input value={name} onChange={ev=>setName(ev.target.value)} maxLength={50} required/></label><button className="button small">{rename?'Rename':'Save current preset'}</button><label className="button small import-preset">Import JSON <input type="file" accept=".json,application/json" onChange={ev=>void load(ev)} aria-label="Import preset JSON"/></label></form>
   <div className="saved-presets">{saved.map(item=><div className="saved-preset" key={item.id}>
    <Preview experiment={e} params={item.config.params}/><strong>{item.name}</strong>
    <div className="actions"><button className="button small" onClick={()=>restore(item.config)}>Load</button><button className="button small" onClick={()=>{setRename(item.id);setName(item.name)}}>Rename</button><button className="button small" onClick={()=>save([...saved,{...item,id:crypto.randomUUID(),name:(item.name+' copy').slice(0,50)}])}>Duplicate</button><button className="button small" onClick={()=>configDownload(item.config,item.name)}>Export</button><button className="button small" onClick={()=>save(saved.filter(v=>v.id!==item.id))}>Remove</button></div>
   </div>)}</div>
   {message&&<p role="status">{message}</p>}
 </details>
}
type Challenge={prompt:string;check:(p:Params)=>boolean}
const near=(a:number,b:number,t:number)=>Math.abs(a-b)<=t
const challenges:Record<number,Challenge>={
 33:{prompt:'Select Rectangle and set its aspect ratio within 0.005 of φ.',check:p=>p.mode===0&&near(p.ratio,(1+Math.sqrt(5))/2,.005)},
 34:{prompt:'Enter a divergence angle within 0.03° of the golden angle (137.507764°).',check:p=>near(p.angle,137.507764,.03)},
 36:{prompt:'Make a golden spiral. Use growth constant 2 ln(φ) / π, within 0.002.',check:p=>near(p.growth,2*Math.log((1+Math.sqrt(5))/2)/Math.PI,.002)},
 40:{prompt:'Create a cardioid-like envelope with integer multiplication by 2.',check:p=>p.mode===0&&Math.round(p.k)===2&&p.lines===1},
 42:{prompt:'Generate a modulo-2 Sierpiński-like pattern with at least 32 rows.',check:p=>p.mod===2&&p.rows>=32},
 50:{prompt:'Set equal sources at opposite X coordinates on the horizontal axis, with the same frequency, wavelength, amplitude and phase.',check:p=>p.count===2&&near(p.x0,-p.x1,.02)&&Math.abs(p.x0)>.2&&Math.abs(p.y0)<.02&&Math.abs(p.y1)<.02&&p.f0===p.f1&&p.l0===p.l1&&p.a0===p.a1&&p.p0===p.p1},
 52:{prompt:'Reconstruct a square wave with at least 15 harmonic slots.',check:p=>p.wave===0&&p.harmonics>=15},
 54:{prompt:'Set two distinct audio tones exactly 4 Hz apart.',check:p=>Math.abs(p.f1-p.f2)===4},
 59:{prompt:'Construct a 12-point star rosette.',check:p=>p.points===3},
 60:{prompt:'Build a reflected pattern with 12 rotational sectors.',check:p=>p.count===12&&p.reflect===1},
 61:{prompt:'Select the regular tessellation with exactly three polygons at every vertex.',check:p=>p.mode===2},
 62:{prompt:'Choose a regular hyperbolic tiling with square tiles and exactly five tiles at each vertex.',check:p=>p.p===4&&p.q===5},
}
export function LearningChallenge({e,p}:{e:Experiment;p:Params}){
 const key='challenge-'+e.slug,[passed,setPassed]=useState(()=>readLocal(key,false)),[feedback,setFeedback]=useState('')
 const item=challenges[e.id]
 if(!item)return null
 return <div className="challenge"><h3>Challenge {passed?'✓':''}</h3><p>{item.prompt}</p><button className="button small" onClick={()=>{
  const success=item.check(p)
  if(success){setPassed(true);writeLocal(key,true)}
  setFeedback(success?'Configuration matches the challenge.':'Adjust the configuration and check again.')
 }}>Check configuration</button>{feedback&&<p role="status">{feedback}</p>}</div>
}
