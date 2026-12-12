import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {ArrowDownToLine,ArrowLeft,ArrowUpRight,AudioWaveform,Axis3D,BookOpen,Camera,ChevronDown,CircleDot,Compass,Eclipse,Focus,Grid3X3,Info,Layers3,Maximize,Menu,Moon,Orbit,Pause,Play,RotateCcw,Search,Settings2,Sparkles,Sun,Video,Wind,X,Zap} from 'lucide-react'
import {createEngine,duration,type Settings,type Telemetry} from './engine.ts'
import {defaultDisplay,defaults,experimentData,planets,sunGlowControl,toggles,views,type Display,type Params} from './data.ts'
import {cosmicPath,cosmicTitle} from './routes.ts'
import './studio.css'

const icons=[Orbit,AudioWaveform,Layers3,Wind,Eclipse,CircleDot,Moon,Sparkles]
const tones=['#e2a667','#8e9fff','#af8afd','#ffad70','#d5a0ff','#64d9ff','#78b9ff','#c78efa']
const firstViews=[AudioWaveform,Orbit,Layers3,Axis3D]
const nav=['Explore','Experiments','Simulations','Patterns','Learn'] as const
const viewsShort=['Orbit Wave','Top View','Side View','3D View']
const quickToggles=[['plane','Orbits / plane'],['wave','Wave surface'],['planets','Planets'],['grid','Grid'],['labels','Show labels']] as const
const sceneLayers:ReadonlyArray<ReadonlyArray<keyof Display>>=[
 ['sun','planets','planetTrails','solarTrail','labels','stars','grid'],toggles.map(([key])=>key),
 ['plane','sun','planets','planetTrails','labels','stars','grid'],['galaxy','sun','planets','wave','projections','planetTrails','labels','stars','grid'],
 ['galaxy','blackHole','sun','planets','wave','projections','labels','stars','grid'],['plane','sun','planets','planetTrails','projections','labels','stars','grid'],
 ['plane','sun','planets','wave','projections','labels','stars','grid'],['galaxy','plane','sun','planets','planetTrails','solarTrail','labels','stars','grid'],
]
const layerNames:Record<number,Partial<Record<keyof Display,string>>>={
 0:{solarTrail:'Connecting stitches'},2:{sun:'Primary',planets:'Orbiting bodies',planetTrails:'Resonance pattern'},
 3:{galaxy:'Solar wind particles',wave:'Parker spiral',projections:'Magnetosphere',planetTrails:'Aurora'},
 4:{galaxy:'Lensed stars',sun:'Background source',wave:'Einstein ring',planets:'Apparent images',blackHole:'Central lens',projections:'Deflection paths'},
 5:{plane:'Potential contours',sun:'Primary',planets:'Secondary',projections:'Equilibrium points',planetTrails:'Particle path'},
 6:{plane:'Lunar orbit',wave:'Tidal bulges',planets:'Earth and Moon',projections:'Tidal vectors'},
}
const baseTelemetry:Telemetry={fps:0,particles:0,labels:[],metrics:[],mode:'Starting renderer'}
const allPlanets=planets.map(()=>true)
type Preset={name:string;index:number;params:Params;view:number;artistic:boolean;display:Display;selected:boolean[]}
const formatTime=(n:number)=>'00:'+String(Math.floor(n)).padStart(2,'0')
const validIndex=(id:string|null)=>{const index=experimentData.findIndex(e=>e.id===id);return index<0?1:index}
function loadPresets():Preset[]{
 try{const result=JSON.parse(localStorage.getItem('mathverse-cosmic-presets')??'[]');return Array.isArray(result)?result.filter(p=>experimentData[p.index]&&typeof p.name==='string'):[]}
 catch{return []}
}
function thumbnail(index:number){
 const Icon=icons[index]
 return <span className={'cosmic-thumb thumb-'+index} aria-hidden="true" style={{'--cosmic-tint':tones[index]} as CSSProperties}><Icon size={21}/></span>
}
function replaceExperiment(index:number){
 const url=new URL(location.href)
 url.searchParams.set('experiment',experimentData[index].id)
 history.pushState(history.state,'',url)
}

export function CosmicStudio({reduced=false}:{reduced?:boolean}){
 const [index,setIndex]=useState(()=>validIndex(new URLSearchParams(location.search).get('experiment')))
 const [params,setParams]=useState(()=>defaults(index)),[display,setDisplay]=useState({...defaultDisplay})
 const [selected,setSelected]=useState([...allPlanets]),[view,setView]=useState(index===0?1:0),[quality,setQuality]=useState(1)
 const [motion,setMotion]=useState(!reduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
 const [artistic,setArtistic]=useState(true),[playing,setPlaying]=useState(motion),[speed,setSpeed]=useState(1)
 const [time,setTime]=useState(.21),[telemetry,setTelemetry]=useState(baseTelemetry)
 const [sidebar,setSidebar]=useState(true),[present,setPresent]=useState(false)
 const [overlay,setOverlay]=useState<(typeof nav)[number]|'Search'|'Settings'|null>(null),[query,setQuery]=useState('')
 const [presets,setPresets]=useState(loadPresets),[presetName,setPresetName]=useState(''),[status,setStatus]=useState('')
 const [recording,setRecording]=useState(false)
 const wrapper=useRef<HTMLElement>(null),canvas=useRef<HTMLCanvasElement>(null)
 const engine=useRef<ReturnType<typeof createEngine>|null>(null),recorder=useRef<MediaRecorder|null>(null)
 const clock=useRef(.21),dirty=useRef(true)
 const settings=useRef<Settings>({index,params,display,artistic,selected,view,quality,motion})
 const playback=useRef({playing,speed,motion})
 const experiment=experimentData[index]
 const displayLabel=(key:keyof Display,name:string)=>layerNames[index]?.[key]??name
 const controls=[sunGlowControl,...experiment.controls.filter(c=>{
  if(index===0&&c.key==='ecc')return artistic
  if(index===5){
   if(params.trajectory===1)return c.key==='trajectory'
   if(c.key==='point'&&params.trajectory===2)return false
   if(c.key==='mass'&&params.system!==2)return false
  }
  if(index===7){
   if(c.key==='amp'&&params.frame<2)return false
   if(c.key==='drift'&&params.observer!==4)return false
  }
  return index!==2||params.ratio===7||c.key!=='numerator'&&c.key!=='denominator'
 })]
 const canRecord=typeof MediaRecorder!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function'

 function choose(value:number,writeHistory=true){
  if(recorder.current?.state==='recording')recorder.current.stop()
  setIndex(value);setParams(defaults(value));setView(value===0?1:0);setDisplay({...defaultDisplay});setSelected([...allPlanets])
  seek(value===1?.21:0);setOverlay(null)
  if(writeHistory)replaceExperiment(value)
 }
 function seek(value:number){
  clock.current=Math.min(1,Math.max(0,value))
  setTime(clock.current);dirty.current=true
 }
 useEffect(()=>{
  const listen=()=>choose(validIndex(new URLSearchParams(location.search).get('experiment')),false)
  window.addEventListener('popstate',listen)
  return ()=>window.removeEventListener('popstate',listen)
 },[])
 useEffect(()=>{
  document.title=experiment.name+' · '+cosmicTitle
  settings.current={index,params,display,artistic,selected,view,quality,motion}
  dirty.current=true
 },[index,params,display,artistic,selected,view,quality,motion,experiment.name])
 useEffect(()=>{playback.current={playing,speed,motion};dirty.current=true},[playing,speed,motion])
 useEffect(()=>{
  if(!canvas.current)return
  const active=createEngine(canvas.current,()=>{dirty.current=true})
  engine.current=active
  const observer=new ResizeObserver(()=>{dirty.current=true})
  observer.observe(active.canvas)
  let frame=0,last=0,rendered=0,reported=0,fps=0,frames=0
  const animate=(now:number)=>{
   const delta=last?Math.min(.08,(now-last)/1000):0
   last=now
   const {playing,speed,motion}=playback.current
   if(playing)clock.current=(clock.current+delta*speed/duration)%1
   const cap=motion?14:40
   if((playing||dirty.current||motion)&&now-rendered>=cap){
    rendered=now;frames++
    fps=reported?frames*1000/Math.max(1,now-reported):0
    const changed=dirty.current
    dirty.current=false
    const result=active.draw(clock.current,settings.current,fps)
    if(!playing&&changed||!reported||now-reported>110){
     setTelemetry(result);setTime(clock.current)
     frames=0;reported=now
    }
   }
   frame=requestAnimationFrame(animate)
  }
  frame=requestAnimationFrame(animate)
  return ()=>{
   if(recorder.current?.state==='recording')recorder.current.stop()
   cancelAnimationFrame(frame);observer.disconnect();active.dispose();engine.current=null
  }
 },[])

 function download(href:string,name:string){
  const a=document.createElement('a')
  a.href=href;a.download=name;a.click()
 }
 function capture(){
  const image=engine.current?.canvas
  if(image){download(image.toDataURL('image/png'),experiment.id+'.png');setStatus('Screenshot captured')}
 }
 function record(){
  if(recorder.current?.state==='recording'){recorder.current.stop();return}
  if(!canRecord||!engine.current)return
  const stream=engine.current.canvas.captureStream(30)
  try{
   const clip=new MediaRecorder(stream),chunks:Blob[]=[]
   recorder.current=clip
   clip.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
   clip.onstop=()=>{
    stream.getTracks().forEach(track=>track.stop());setRecording(false)
    const url=URL.createObjectURL(new Blob(chunks,{type:clip.mimeType||'video/webm'}))
    download(url,experiment.id+(clip.mimeType.includes('mp4')?'.mp4':'.webm'));setTimeout(()=>URL.revokeObjectURL(url),3000)
   }
   clip.start();setRecording(true);setPlaying(true);setOverlay(null)
  }catch{
   stream.getTracks().forEach(track=>track.stop());setStatus('Recording is unavailable in this browser')
  }
 }
 async function fullscreen(){
  try{if(document.fullscreenElement)await document.exitFullscreen();else await wrapper.current?.requestFullscreen()}
  catch{setStatus('Fullscreen is unavailable in this view')}
 }
 function savePreset(){
  const name=presetName.trim()
  if(!name)return
  const next=[...presets.filter(p=>p.name!==name),{name,index,params,view,artistic,display,selected}].slice(-20)
  try{localStorage.setItem('mathverse-cosmic-presets',JSON.stringify(next));setPresets(next);setPresetName('');setStatus('Preset saved')}
  catch{setStatus('Local preset storage is unavailable')}
 }
 function applyPreset(preset:Preset){
  choose(preset.index)
  setParams({...defaults(preset.index),...preset.params});setView(preset.view);setArtistic(preset.artistic)
  setDisplay({...defaultDisplay,...preset.display});setSelected(preset.selected??[...allPlanets])
 }
 useEffect(()=>{
  const keys=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){setOverlay(null);setPresent(false)}
   if((event.target as HTMLElement).closest('input,select,button,textarea'))return
   if(event.code==='Space'){event.preventDefault();setPlaying(value=>!value)}
   if(event.key.toLowerCase()==='r')seek(0)
   if(event.key.toLowerCase()==='f')void fullscreen()
  }
  window.addEventListener('keydown',keys)
  return ()=>window.removeEventListener('keydown',keys)
 },[])
 function toggle(key:keyof Display){setDisplay(value=>({...value,[key]:!value[key]}))}
 function panel(name:typeof overlay){
  setOverlay(value=>value===name?null:name);setQuery('')
 }
 const results=experimentData.map((item,i)=>({item,i})).filter(({item})=>!query||[item.name,item.summary].join(' ').toLowerCase().includes(query.toLowerCase()))
 const related=[(index+1)%8,(index+3)%8,(index+6)%8]
 return <section ref={wrapper} className={'cosmic-studio'+(sidebar?'':' cosmic-collapsed')+(present?' cosmic-present':'')} aria-label={cosmicTitle}>
  <header className="cosmic-header">
   <a className="cosmic-back" href="/planetary" aria-label="Back to Planetary Studio"><ArrowLeft size={17}/></a>
   <a href={cosmicPath} className="cosmic-logo"><Orbit size={31}/><strong>{cosmicTitle}</strong></a>
   <nav aria-label="Cosmic studio sections">{nav.map(item=><button key={item} className={(overlay??'Experiments')===item?'active':''} onClick={()=>item==='Experiments'?setOverlay(null):panel(item)}>{item}</button>)}</nav>
   <div className="cosmic-header-tools">
    <button className="cosmic-icon" onClick={()=>panel('Search')} aria-label="Search experiments"><Search size={19}/></button>
    <button className="cosmic-icon" onClick={fullscreen} aria-label="Fullscreen studio"><Maximize size={18}/></button>
    <button className="cosmic-icon" onClick={()=>panel('Settings')} aria-label="Studio settings"><Settings2 size={19}/></button>
   </div>
  </header>
  <aside className="cosmic-sidebar" aria-label="Cosmic experiments">
   <div className="cosmic-sidebar-title"><span><Orbit size={18}/> Experiments</span><button className="cosmic-icon" aria-label="Collapse experiment sidebar" onClick={()=>setSidebar(false)}><Menu size={16}/></button></div>
   {experimentData.map((e,i)=><button key={e.id} className={'cosmic-experiment'+(index===i?' current':'')} onClick={()=>choose(i)} aria-current={index===i?'page':undefined}>{thumbnail(i)}<span>{e.name}</span></button>)}
   <a className="cosmic-return" href="/planetary"><Orbit size={25}/><strong>Planetary Studio</strong><span>Explore orbital geometry <ArrowUpRight size={13}/></span></a>
  </aside>
  <div className="cosmic-main">
   <div className="cosmic-stage">
    {!sidebar&&<button className="cosmic-icon cosmic-expand" onClick={()=>setSidebar(true)} aria-label="Expand experiment sidebar"><Menu size={19}/></button>}
    <canvas ref={canvas} className="cosmic-canvas" aria-label={experiment.name+' simulation'} role="img"/>
    <div className="cosmic-labels" aria-hidden="true">{display.labels&&telemetry.labels.map((label,i)=><span key={label.name+i} className={label.x>80?'label-inward':undefined} style={{left:label.x+'%',top:label.y+'%','--label-color':label.color} as CSSProperties}>{label.name}</span>)}</div>
   </div>
   <div className="cosmic-playback" aria-label="Playback controls">
    <button className="cosmic-play cosmic-icon" aria-label={playing?'Pause simulation':'Play simulation'} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={23} fill="currentColor"/>:<Play size={23} fill="currentColor"/>}</button>
    <button className="cosmic-icon" title="Restart simulation" aria-label="Restart simulation" onClick={()=>seek(0)}><RotateCcw size={18}/></button>
    <span className="cosmic-time">{formatTime(time*duration)} / 00:40</span>
    <input aria-label="Playback position" type="range" min={0} max={1} step={.001} value={time} onChange={e=>seek(Number(e.target.value))}/>
    <select aria-label="Playback speed" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[.25,.5,1,1.5,2,4].map(v=><option key={v} value={v}>{v}×</option>)}</select>
    <button className="cosmic-icon" title="Presentation mode" aria-label="Presentation mode" onClick={()=>setPresent(!present)}><Focus size={18}/></button>
   </div>
   <div className="cosmic-controls">
    <section className="cosmic-panel cosmic-view" aria-label="Camera views"><h2>View</h2>
     <div className="cosmic-view-grid">{firstViews.map((Icon,i)=><button key={i} className={view===i?'active':''} aria-pressed={view===i} onClick={()=>setView(i)}><Icon size={21}/>{viewsShort[i]}</button>)}</div>
     <label className="cosmic-select">Camera <select aria-label="Camera" value={view} onChange={e=>setView(Number(e.target.value))}>{views.map((name,i)=><option value={i} key={name}>{index===1&&i===6?'Sagittarius A*':name}</option>)}</select></label>
     {index===1&&<button className="cosmic-text-button" aria-pressed={view===6} onClick={()=>{
      if(view===6){setView(0);return}
      setParams(value=>({...value,focus:0}));setDisplay(value=>({...value,blackHole:true}));setView(6)
     }}>{view===6?'Back to Milky Way':'Locate Sagittarius A*'}</button>}
     {index<=1&&<label className="cosmic-select">Focus <select aria-label="Orbital focus" value={params.focus??0} onChange={e=>{
      const focus=Number(e.target.value)
      setParams({...params,focus})
      if(focus>=2){setSelected(value=>value.map((on,i)=>i===focus-2||on));setDisplay(value=>({...value,planets:true}))}
     }}>{['Full system','Inner planets',...planets].map((name,i)=><option value={i} key={name}>{name}</option>)}</select></label>}
    </section>
    <section className="cosmic-panel cosmic-parameters" aria-label="Experiment parameters"><h2>Parameters</h2>
     <div className="cosmic-parameter-scroll">{controls.map(c=><label className="cosmic-parameter" key={c.key}><span>{c.label}</span>{c.options?<select aria-label={c.label} value={params[c.key]} onChange={e=>setParams({...params,[c.key]:Number(e.target.value)})}>{c.options.map((value,i)=><option key={value} value={i}>{value}</option>)}</select>:<>
      <input aria-label={c.label} type="range" min={c.min} max={c.max} step={c.step} value={params[c.key]} onChange={e=>setParams({...params,[c.key]:Number(e.target.value)})}/><output>{params[c.key]}{c.unit?' '+c.unit:''}</output>
     </>}</label>)}</div>
    </section>
    <section className="cosmic-panel cosmic-display" aria-label="Display settings"><h2>Display</h2>
     {quickToggles.filter(([key])=>sceneLayers[index].includes(key)).map(([key,name])=><label key={key}><input type="checkbox" checked={display[key]} onChange={()=>toggle(key)}/>{displayLabel(key,name)}</label>)}
     <button className="cosmic-text-button" onClick={()=>panel('Settings')}>More settings <ChevronDown size={13}/></button>
    </section>
   </div>
  </div>
  <aside className="cosmic-insights" aria-label="Experiment information">
   <section className="cosmic-panel"><h1>{experiment.name}</h1><h2><Info size={18}/> About this experiment</h2><p>{experiment.summary}</p>{index===1&&<p><a href="https://science.nasa.gov/resource/the-milky-way-galaxy/" target="_blank" rel="noreferrer">NASA Milky Way map</a> · <a href="https://eventhorizontelescope.org/publications/first-sagittarius-event-horizon-telescope-results-i-shadow-supermassive-black-hole" target="_blank" rel="noreferrer">Event Horizon Telescope observations</a></p>}</section>
   <section className="cosmic-panel"><h2><Zap size={18}/> Key insights</h2><ul>{experiment.insights.map(item=><li key={item}>{item}</li>)}</ul></section>
   <section className="cosmic-panel"><h2><Grid3X3 size={17}/> Live measurements</h2>
    <dl>{telemetry.metrics.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
   </section>
   <section className="cosmic-panel cosmic-related"><h2><Layers3 size={18}/> Try more</h2>{related.map(i=><button key={i} onClick={()=>choose(i)}>{thumbnail(i)}{experimentData[i].name}</button>)}</section>
   <details className="cosmic-panel cosmic-change"><summary>What changes when I move a slider?</summary><p>{experiment.change}</p></details>
  </aside>
  <footer className="cosmic-footer"><a href="/cosmic-textures/ATTRIBUTION.txt" target="_blank" rel="noopener">Planet maps by Solar System Scope</a> · Powered by <strong>Indian Servers &amp; AIMER Society</strong></footer>
  {present&&<button className="cosmic-icon cosmic-exit" aria-label="Exit presentation mode" onClick={()=>setPresent(false)}><X size={21}/></button>}
  {overlay&&<div className="cosmic-modal-wall" onClick={()=>setOverlay(null)}><div className="cosmic-panel cosmic-modal" role="dialog" aria-modal="true" aria-label={overlay} onClick={e=>e.stopPropagation()}>
    <div className="cosmic-modal-title"><h2>{overlay}</h2><button className="cosmic-icon" aria-label="Close panel" onClick={()=>setOverlay(null)}><X size={19}/></button></div>
    {(overlay==='Search'||overlay==='Explore'||overlay==='Simulations')&&<>
     {overlay==='Search'&&<label className="cosmic-search"><Search size={18}/><input autoFocus aria-label="Find an experiment" placeholder="Find an experiment" value={query} onChange={e=>setQuery(e.target.value)}/></label>}
     <div className="cosmic-modal-items">{results.map(({item,i})=><button key={item.id} onClick={()=>choose(i)}>{thumbnail(i)}<span><strong>{item.name}</strong><small>{item.summary}</small></span></button>)}{!results.length&&<p>No experiments match that search.</p>}</div>
    </>}
    {overlay==='Learn'&&<div className="cosmic-lesson"><BookOpen size={24}/><h3>{experiment.name}</h3><p>{experiment.summary}</p><code>{experiment.equation}</code><h3>What changes when you move a slider?</h3><p>{experiment.change}</p><ul>{experiment.insights.map(item=><li key={item}>{item}</li>)}</ul></div>}
    {overlay==='Patterns'&&<>
     <div className="cosmic-modal-items">{[0,1,2,7].map(i=><button key={i} onClick={()=>choose(i)}>{thumbnail(i)}{experimentData[i].name}</button>)}</div>
     <h3>Saved presets</h3><div className="cosmic-modal-items">{presets.length?presets.map(p=><button key={p.name} onClick={()=>applyPreset(p)}>{thumbnail(p.index)}{p.name}</button>):<p>No saved presets yet.</p>}</div>
     <form className="cosmic-save" onSubmit={e=>{e.preventDefault();savePreset()}}><input aria-label="Preset name" placeholder="Preset name" maxLength={45} value={presetName} onChange={e=>setPresetName(e.target.value)}/><button disabled={!presetName.trim()}>Save current preset</button></form>
    </>}
    {overlay==='Settings'&&<>
     <div className="cosmic-settings-row"><label>Rendering <select value={quality} onChange={e=>setQuality(Number(e.target.value))}>{['Low','Medium','High','Ultra'].map((q,i)=><option value={i} key={q}>{q}</option>)}</select></label>
      {[0,1,4,7].includes(index)&&<label>Scale mode <select value={artistic?'artistic':'scientific'} onChange={e=>setArtistic(e.target.value==='artistic')}><option value="artistic">Artistic</option><option value="scientific">Scientific</option></select></label>}
      <label><input type="checkbox" checked={!motion} onChange={e=>{setMotion(!e.target.checked);if(e.target.checked)setPlaying(false)}}/>Reduced motion</label></div>
     <h3>Scene layers</h3><div className="cosmic-checks">{toggles.filter(([key])=>sceneLayers[index].includes(key)).map(([key,name])=><label key={key}><input type="checkbox" checked={display[key]} onChange={()=>toggle(key)}/>{displayLabel(key,name)}</label>)}</div>
     {(index===0||index===1)&&<><h3>Individual planets</h3><div className="cosmic-checks">{planets.map((name,i)=><label key={name}><input type="checkbox" checked={selected[i]} onChange={()=>setSelected(value=>value.map((v,j)=>i===j?!v:v))}/>{name}</label>)}</div></>}
     <div className="cosmic-settings-row cosmic-capture">
      <button onClick={capture}><Camera size={16}/> Save PNG</button><button onClick={record} disabled={!canRecord}><Video size={16}/>{recording?'Stop and export':'Record video'}</button>
      <button onClick={()=>{choose(index,false);setOverlay('Settings')}}><RotateCcw size={15}/> Restore defaults</button>
     </div>
    </>}
   </div></div>}
  {recording&&<button className="cosmic-record" onClick={record}><ArrowDownToLine size={15}/> Stop recording</button>}
  <div className="cosmic-status" role="status" onClick={()=>setStatus('')}>{status}</div>
 </section>
}
