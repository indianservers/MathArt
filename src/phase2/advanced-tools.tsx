import {bySlug,experiments,type Experiment,type Params} from '../registry.ts'
import type {Point} from '../math.ts'
import {comparisons,type Comparison,type ParameterMotion} from './studio-tools.ts'

type Props={e:Experiment;p:Params;sketch:Point[];comparison?:Comparison;motion?:ParameterMotion;setComparison:(v:Comparison|undefined)=>void;setMotion:(v:ParameterMotion|undefined)=>void;restart:()=>void}
export function AdvancedTools({e,p,sketch,comparison,motion,setComparison,setMotion,restart}:Props){
 const second=comparison?bySlug[comparison.slug]:undefined
 const numeric=e.controls.filter(c=>!c.choices&&!c.hidden)
 const current=numeric.find(c=>c.id===motion?.parameter)
 const choose=(id:string)=>{
  const c=numeric.find(c=>c.id===id)!
  setMotion({parameter:c.id,from:c.min,to:c.max,seconds:motion?.seconds??6,curve:motion?.curve??0,pingpong:motion?.pingpong??false})
 }
 return <div className="panel advanced-tools">
  <div className="advanced-heading"><strong>Parameter animator</strong><button className="button small" onClick={()=>{if(motion)setMotion(undefined);else if(numeric[0]){choose(numeric[0].id);restart()}}}>{motion?'Disable animator':'Enable animator'}</button></div>
  {motion&&current&&<div className="advanced-controls">
   <label>Parameter<select value={motion.parameter} onChange={ev=>choose(ev.target.value)}>{numeric.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
   {(['from','to','seconds'] as const).map(k=>{
    const min=k==='seconds'?.5:current.min,max=k==='seconds'?30:current.max
    return <label key={k}>{k==='seconds'?'Duration (seconds)':k==='from'?'Start value':'End value'}<input type="number" min={min} max={max} step="any" key={motion.parameter+'-'+k} defaultValue={motion[k]} onBlur={ev=>{const number=+ev.target.value,value=Math.min(max,Math.max(min,number));ev.target.value=String(value);setMotion({...motion,[k]:value})}}/></label>
   })}
   <label>Easing<select value={motion.curve} onChange={ev=>setMotion({...motion,curve:+ev.target.value})}>{['Linear','Ease in','Ease out','Ease in and out'].map((c,i)=><option key={c} value={i}>{c}</option>)}</select></label>
   <label className="inline-check">Ping-pong<input type="checkbox" checked={motion.pingpong} onChange={ev=>setMotion({...motion,pingpong:ev.target.checked})}/></label>
  </div>}
  <div className="advanced-heading"><strong>Side-by-side comparison</strong><button className="button small" onClick={()=>setComparison(comparison?undefined:{slug:e.slug,params:{...p},sketch:[...sketch]})}>{comparison?'Close comparison':'Capture current configuration'}</button></div>
  {comparison&&second&&<div className="advanced-controls">
   <label>Right experiment<select value={second.slug} onChange={ev=>{const other=bySlug[ev.target.value];setComparison({slug:other.slug,params:{...other.defaults},sketch:[]})}}>{[e,...(comparisons[e.id]??[]).map(i=>experiments[i])].map(v=><option key={v.slug} value={v.slug}>{v.name}</option>)}</select></label>
   <label>Right preset<select value="" onChange={ev=>{if(ev.target.value!=='')setComparison({...comparison,params:{...second.presets[+ev.target.value].params}})}}><option value="">Choose a preset</option>{second.presets.map((item,i)=><option key={item.name} value={i}>{item.name}</option>)}</select></label>
   <button className="button small" onClick={()=>setComparison({...comparison,params:{...second.defaults},sketch:[]})}>Reset right</button>
   {second.controls.filter(c=>!c.hidden).map(c=>{
    const value=comparison.params[c.id]??c.value,update=(v:number)=>setComparison({...comparison,params:{...comparison.params,[c.id]:v}})
    return <label key={c.id}>B · {c.label}{c.choices?<select value={value} onChange={ev=>update(+ev.target.value)}>{c.choices.map((choice,i)=><option key={choice} value={i}>{choice}</option>)}</select>:<input type="range" min={c.min} max={c.max} step={c.step} value={value} onChange={ev=>update(+ev.target.value)}/>}</label>
   })}
  </div>}
 </div>
}
