import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,Braces,Download,Layers3,Play,Pause,RotateCcw,Save} from 'lucide-react'
import type {Geometry} from '../math.ts'
import {Formula} from '../visual.tsx'
import {download,readLocal,writeLocal} from '../storage.ts'
import {formulaFunctions,formulaKinds,parseExpression,templates,type FormulaProject} from './formula.ts'
import {initialFormula,newArtwork,newLayer,paintFormula,validateFormula,type Artwork} from './creative-model.ts'
import {defaultDisplay,palettes} from '../render.ts'
const labels=[['y'],['r'],['x','y'],['x','y','z'],['z'],['x','y','z'],['F(x,y)'],['F(x,y,z)'],['x next','y next'],['dx/dt','dy/dt','dz/dt']]
const placeholders=['sin(x)','cos(5*theta)','cos(t)','sin(t)']
export function FormulaLab(){
 const [state,setState]=useState<FormulaProject>(()=>readLocal('formula-project',initialFormula()))
 const [active,setActive]=useState(0),[scene,setScene]=useState<Geometry|null>(null),[error,setError]=useState(''),[working,setWorking]=useState(false)
 const [palette,setPalette]=useState('Aurora'),[scientific,setScientific]=useState(false),[glow,setGlow]=useState(1),[animation,setAnimation]=useState(false),[clock,setClock]=useState(1),[saved,setSaved]=useState('')
 const [limits,setLimits]=useState<Record<string,[number,number,number]>>({}),[animParameter,setAnimParameter]=useState('')
 const [parameterAnimation,setParameterAnimation]=useState(false)
 const canvas=useRef<HTMLCanvasElement>(null),editor=useRef<HTMLTextAreaElement>(null),transfer=useRef<HTMLAnchorElement>(null)
 const parsed=useMemo(()=>{
  try{return {items:state.equations.map(parseExpression),error:''}}
  catch(error){return {items:[],error:error instanceof Error?error.message:'Invalid formula.'}}
 },[state.equations])
 const params=[...new Set([...parsed.items.flatMap(q=>q.parameters),...(state.kind>=8?['x0','y0',...(state.kind===9?['z0']:[])]:[])])]
 const symbols=useMemo(()=>['π','θ','sin(','cos(','sqrt(','^','abs(','mod('],[])
 const apply=(next:Partial<FormulaProject>)=>setState(old=>({...old,...next}))
 useEffect(()=>{
  if(!parameterAnimation||!animParameter)return
  const [low,high]=limits[animParameter]??[-5,5,.05],start=performance.now()
  const timer=window.setInterval(()=>{
   if(document.hidden)return
   const progress=(Math.sin((performance.now()-start)/1500)+1)/2
   setState(s=>({...s,values:{...s.values,[animParameter]:low+(high-low)*progress}}))
  },300)
  return ()=>window.clearInterval(timer)
 },[parameterAnimation,animParameter,limits])
 useEffect(()=>{
  if(parsed.error){setError(parsed.error);setWorking(false);return}
  setWorking(true)
  let worker:Worker|undefined,deadline=0
  const id=window.setTimeout(()=>{
   worker=new Worker(new URL('./formula.worker.ts',import.meta.url),{type:'module'})
   worker.onmessage=({data})=>{setScene(data.scene??null);setError(data.error??'');setWorking(false);window.clearTimeout(deadline);worker?.terminate()}
   worker.onerror=()=>{setError('The formula worker could not finish.');setWorking(false);window.clearTimeout(deadline);worker?.terminate()}
   deadline=window.setTimeout(()=>{worker?.terminate();setError('The calculation exceeded its 2.5 second budget. Reduce resolution or formula complexity.');setWorking(false)},2500)
   worker.postMessage(state)
  },115)
  return ()=>{window.clearTimeout(id);window.clearTimeout(deadline);worker?.terminate()}
 },[state,parsed.error])
 useEffect(()=>{
  if(!animation)return
  let id=0,last=performance.now()
  const frame=(now:number)=>{const dt=(now-last)/6000;last=now;if(!document.hidden)setClock(t=>(t+dt)%1);id=requestAnimationFrame(frame)}
  id=requestAnimationFrame(frame);return ()=>cancelAnimationFrame(id)
 },[animation])
 useEffect(()=>{
  const node=canvas.current!,ctx=node.getContext('2d')!
  const draw=()=>{
   const scale=Math.min(1.5,devicePixelRatio||1),w=Math.max(2,Math.round(node.clientWidth*scale)),h=Math.max(2,Math.round(node.clientHeight*scale))
   if(node.width!==w||node.height!==h){node.width=w;node.height=h}
   if(scene)paintFormula(ctx,w,h,scene,clock,{...defaultDisplay,palette,scientific,glow})
   else{ctx.fillStyle='#101029';ctx.fillRect(0,0,w,h)}
  }
  draw();const ro=new ResizeObserver(draw);ro.observe(node);return ()=>ro.disconnect()
 },[scene,palette,scientific,glow,clock])
 const save=()=>{try{writeLocal('formula-project',state);setSaved('Formula saved in this browser.')}catch{setSaved('Local storage is full.')}}
 const insert=(text:string)=>{
  const node=editor.current!
  const end=node.selectionEnd,start=node.selectionStart,idx=active
  apply({equations:state.equations.map((value,i)=>i===idx?value.slice(0,start)+text+value.slice(end):value)})
  requestAnimationFrame(()=>{node.focus();node.setSelectionRange(start+text.length,start+text.length)})
 }
 function toArt(){
  try{
   const project=readLocal<Artwork>('art-project',newArtwork())
   if(project.layers.length>=8){setSaved('Remove a layer from Art Studio before adding this formula.');return}
   const layer={...newLayer('rose-curves'),name:state.template,formula:state,palette,glow}
   writeLocal('art-project',{...project,layers:[...project.layers,layer]})
   transfer.current?.click()
  }catch{setSaved('This formula could not be added to the composition.')}
 }
 const selectKind=(kind:number)=>{
  const next=templates.find(t=>t.kind===kind)!
  setActive(0);setState(next)
 }
 return <div className="release-page">
  <header className="page-hero panel"><div className="page-copy"><h1>Custom <em>Formula Lab</em></h1><p>Write a mathematical expression and explore its graph, surface, or trajectory.</p><div className="actions">
   <button className="button primary" onClick={save}><Save size={16}/> Save formula</button>
   <button className="button" onClick={toArt} disabled={!scene||!!error}><Layers3 size={16}/> Add to Art Studio</button><a ref={transfer} href="/art-studio" hidden/>
   <button className="button" disabled={!scene||!!error} onClick={()=>{const out=document.createElement('canvas');out.width=1920;out.height=1080;paintFormula(out.getContext('2d')!,1920,1080,scene!,clock,{...defaultDisplay,palette,scientific,glow});out.toBlob(file=>{if(file)download(file,'formula.png')})}}><Download size={15}/> PNG</button>
   <button className="button" onClick={()=>download(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),'formula.json')}>JSON</button>
   <label className="button import-preset">Import formula<input type="file" accept=".json" aria-label="Import formula" onChange={async ev=>{const file=ev.target.files?.[0];ev.target.value='';if(!file)return;try{if(file.size>150000)throw new Error('Formula file exceeds 150 KB.');const data=validateFormula(JSON.parse(await file.text()));setActive(0);setState(data)}catch(error){setSaved(error instanceof Error?error.message:'Import failed.')}}}/></label>
  </div>{saved&&<p role="status">{saved}</p>}</div></header>
  <div className="release-grid formula-grid">
   <section className="panel release-panel"><div className="section-heading"><h2><Braces size={18}/> Equations</h2></div>
    <label>Visualization<select value={state.kind} onChange={e=>selectKind(+e.target.value)}>{formulaKinds.map((label,i)=><option key={label} value={i}>{label}</option>)}</select></label>
    <label>Template<select value={state.template} onChange={ev=>{const t=templates.find(v=>v.template===ev.target.value);if(t){setState(t);setActive(0);setSaved('')}}}>{!templates.some(t=>t.template===state.template)&&<option>{state.template}</option>}{templates.map(t=><option key={t.template}>{t.template}</option>)}</select></label>
    <div className="actions equation-tabs">{state.equations.map((_,i)=><button key={i} className={'button small '+(active===i?'primary':'')} onClick={()=>setActive(i)}>{labels[state.kind][i]}</button>)}</div>
    <textarea ref={editor} aria-label={'Equation '+(active+1)} spellCheck={false} maxLength={650} value={state.equations[active]??''} placeholder={placeholders[active]??'Enter an equation'} onChange={ev=>apply({equations:state.equations.map((x,i)=>active===i?ev.target.value:x)})}/>
    <div className="actions symbols">{symbols.map(text=><button className="button small" key={text} onClick={()=>insert(text)}>{text}</button>)}</div>
    <label>Insert function<select value="" onChange={ev=>{if(ev.target.value)insert(ev.target.value+'(')}}><option value="">Choose a function</option>{formulaFunctions.map(name=><option key={name}>{name}</option>)}</select></label>
    {parsed.items[active]&&<Formula value={parsed.items[active].tex}/>}
    <p className="field-hint">Use radians, ^ for powers, and x, y, z, t, θ, u, v or n as model variables.</p>
   </section>
   <section className="release-view">
    <div className="viewport formula-canvas"><canvas ref={canvas} role="img" aria-label="Formula visualization"/><div className="canvas-caption">{!error&&(scene?.stats??[]).map(stat=><span key={stat}>{stat}</span>)}</div>{error&&<div className="model-error" role="alert">{error}</div>}</div>
    <div className="panel timeline"><button title={animation?'Pause formula':'Animate formula'} className="round primary" onClick={()=>{if(!animation)setClock(0);setAnimation(!animation)}}>{animation?<Pause size={16}/>:<Play size={16}/>}</button><button title="Show full formula" className="icon-button" onClick={()=>{setAnimation(false);setClock(1)}}><RotateCcw size={15}/></button><input aria-label="Formula timeline" type="range" min="0" max="1" step=".002" value={clock} onChange={ev=>{setAnimation(false);setClock(+ev.target.value)}}/><span>{working?'Computing…':'Ready'}</span></div>
   </section>
   <aside className="panel release-panel"><div className="section-heading"><h2>Domain &amp; parameters</h2></div>
    <div className="release-fields">{(['min','max','samples'] as const).map(k=><label key={k}>{k==='samples'?'Samples':k==='min'?'Domain minimum':'Domain maximum'}<input type="number" step={k==='samples'?1:.05} value={state[k]} onChange={ev=>{if(ev.target.value)apply({[k]:+ev.target.value})}}/></label>)}</div>
    {params.map(key=>{
     const [low,high,step]=limits[key]??[-5,5,.05],value=state.values[key]??(key==='x0'?.1:key.endsWith('0')?0:1)
     const set=(v:number)=>apply({values:{...state.values,[key]:Math.max(-1000,Math.min(1000,v))}})
     return <div className="release-parameter" key={key}><label>{key}<input aria-label={key+' value'} type="number" step={step} value={+value.toFixed(5)} onChange={ev=>{if(ev.target.value)set(+ev.target.value)}}/></label><input aria-label={key+' slider'} type="range" min={Math.min(low,value)} max={Math.max(high,value)} step={step} value={value} onChange={ev=>set(+ev.target.value)}/><details><summary>Slider range</summary><div className="release-fields">{(['Min','Max','Step'] as const).map((title,i)=><label key={title}>{title}<input type="number" defaultValue={[low,high,step][i]} step=".01" onBlur={ev=>{const next:[number,number,number]=[low,high,step],x=+ev.target.value;if(Number.isFinite(x))next[i]=i===2?Math.max(.0001,x):x;if(next[0]<next[1])setLimits({...limits,[key]:next})}}/></label>)}</div></details></div>
    })}
    {params.length>0&&<><label>Animate parameter<select value={animParameter} onChange={ev=>setAnimParameter(ev.target.value)}><option value="">Choose parameter</option>{params.map(name=><option key={name}>{name}</option>)}</select></label><button disabled={!animParameter} className="button small" onClick={()=>setParameterAnimation(!parameterAnimation)}>{parameterAnimation?'Stop parameter sweep':'Sweep parameter'}</button></>}
    <label>Palette<select value={palette} onChange={ev=>setPalette(ev.target.value)}>{Object.keys(palettes).map(name=><option key={name}>{name}</option>)}</select></label>
    <label>Glow<input type="range" min="0" max="2" step=".05" value={glow} onChange={ev=>setGlow(+ev.target.value)}/></label>
    <label className="inline-check">Scientific mode<input type="checkbox" checked={scientific} onChange={ev=>setScientific(ev.target.checked)}/></label>
    <a className="text-link" href="/learn">Learning Centre <ArrowRight size={14}/></a>
   </aside>
  </div>
 </div>
}

