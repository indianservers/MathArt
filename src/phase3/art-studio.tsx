import {useEffect,useMemo,useRef,useState,type ChangeEvent,type PointerEvent as ReactPointer} from 'react'
import {ArrowDown,ArrowUp,Clapperboard,Download,Layers3,Lock,Pause,Play,Plus,Save,Shuffle,Unlock,X} from 'lucide-react'
import {bySlug,experiments} from '../registry.ts'
import {palettes} from '../render.ts'
import {download,readLocal,writeLocal,type Creation} from '../storage.ts'
import {Preview} from '../visual.tsx'
import {atTime,blends,composition,newArtwork,newLayer,seededArtwork,styles,trackKeys,validateArtwork,type Artwork,type CreativeLayer,type Keyframe,type Track} from './creative-model.ts'

export type SavedArtwork={id:string;updated:number;project:Artwork;thumb:string}
const bounds:Record<string,[number,number,number]>={x:[-1,1,.01],y:[-1,1,.01],size:[.05,3,.01],rotate:[-360,360,1],opacity:[0,1,.01],glow:[0,2,.05],zoom:[.1,12,.1],hue:[-360,360,1],speed:[0,5,.05]}
const label:Record<string,string>={x:'Position x',y:'Position y',size:'Scale',rotate:'Rotation',opacity:'Opacity',glow:'Glow',zoom:'Camera zoom',hue:'Color hue shift',speed:'Layer speed'}
const frames=['Linear','Ease in','Ease out','Ease in and out','Step']
const cropOptions=[['Square',1080,1080],['Portrait',1080,1440],['Landscape',1920,1080],['Mobile wallpaper',1080,1920],['Desktop wallpaper',2560,1440],['A4 portrait',1654,2339]] as const
const colorLabels=['Normal','Additive','Screen','Multiply','Overlay','Difference','Lighten','Darken']
const clip=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const driver=(time:number,project:Artwork)=>project.pingpong?1-Math.abs(2*time-1):time
function useArtwork(id:string|null,source:Creation|undefined){
 return useState<Artwork>(()=>{
  if(id){const saved=readLocal<SavedArtwork[]>('art-gallery',[]).find(s=>s.id===id);if(saved)return saved.project}
  if(source)return {...newArtwork(),name:source.name,layers:[newLayer(source.slug,0,source)]}
  return readLocal('art-project',newArtwork())
 })
}
export function ArtStudio({animation=false,creations,edit,source}:{animation?:boolean;creations:Creation[];edit:string|null;source:string|null}){
 const [project,setProject]=useArtwork(edit,creations.find(c=>c.id===source))
 const [selected,setSelected]=useState(project.layers[0]?.id??''),[clock,setClock]=useState(1),[playing,setPlaying]=useState(false),[loop,setLoop]=useState(true)
 const [sheet,setSheet]=useState(false),[catalog,setCatalog]=useState(''),[slug,setSlug]=useState('rose-curves'),[preset,setPreset]=useState(0),[count,setCount]=useState(4)
 const [trackKey,setTrackKey]=useState('rotate'),[frameValue,setFrameValue]=useState(0),[curve,setCurve]=useState(0)
 const [status,setStatus]=useState(''),[recording,setRecording]=useState<number|null>(null),[savedID,setSavedID]=useState(edit)
 const [quality,setQuality]=useState(1),[branding,setBranding]=useState(false)
 const canvas=useRef<HTMLCanvasElement>(null),view=useRef<HTMLDivElement>(null),recordStop=useRef<(()=>void)|null>(null)
 const pointer=useRef<{x:number;y:number;lx:number;ly:number}|null>(null)
 const active=project.layers.find(l=>l.id===selected),e=active?bySlug[active.slug]:undefined,fullClock=driver(clock,project)
 const activeTrack=project.tracks.find(t=>t.layer===selected&&t.key===trackKey)
 const sourceChoices=useMemo(()=>experiments.filter(v=>!catalog||v.name.toLowerCase().includes(catalog.toLowerCase())||v.category.name.toLowerCase().includes(catalog.toLowerCase())),[catalog])
 const adjust=(patch:Partial<Artwork>)=>setProject(old=>({...old,...patch}))
 const change=(patch:Partial<CreativeLayer>)=>setProject(old=>({...old,layers:old.layers.map(o=>o.id===selected?{...o,...patch}:o)}))
 const replace=(next:Artwork)=>{setProject(next);setSelected(next.layers[0]?.id??'');setClock(1);setPlaying(false)}
 const insert=(layer:CreativeLayer)=>{
  if(project.layers.length>=8){setStatus('A composition can contain up to eight layers.');return}
  setProject(v=>({...v,layers:[...v.layers,layer]}));setSelected(layer.id);setClock(1)
 }
 const duplicate=()=>{if(active)insert({...active,id:crypto.randomUUID(),name:(active.name+' copy').slice(0,80),locked:false})}
 const moveLayer=(delta:number)=>{
  const items=project.layers.slice(),i=items.findIndex(x=>x.id===selected),j=i+delta
  if(i<0||j<0||j>=items.length)return
  ;[items[i],items[j]]=[items[j],items[i]];adjust({layers:items})
 }
 const remove=()=>{
  if(!active||active.locked)return
  const layers=project.layers.filter(l=>l.id!==selected)
  adjust({layers,tracks:project.tracks.filter(t=>t.layer!==selected)});setSelected(layers.at(-1)?.id??'')
 }
 useEffect(()=>{
  try{writeLocal('art-project',project)}catch{setStatus('Local storage is full. Export JSON to keep your project.')}
 },[project])
 useEffect(()=>()=>{recordStop.current?.()},[])
 useEffect(()=>{
  if(!playing)return
  let frame=0,last=performance.now(),visible=true
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting})
  observer.observe(view.current!)
  const tick=(now:number)=>{
   const dt=Math.min(.12,(now-last)/1000)/project.duration;last=now
   if(!document.hidden&&visible)setClock(t=>{
    const n=t+dt;if(n>=1&&!loop){setPlaying(false);return 1}return n%1
   })
   frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
  return ()=>{cancelAnimationFrame(frame);observer.disconnect()}
 },[playing,loop,project.duration])
 useEffect(()=>{
  const c=canvas.current!,ctx=c.getContext('2d')!
  const draw=()=>{
   const w=Math.max(2,Math.round(c.clientWidth*Math.min(devicePixelRatio,1.55))),h=Math.max(2,Math.round(c.clientHeight*Math.min(devicePixelRatio,1.55)))
   if(c.width!==w||c.height!==h){c.width=w;c.height=h}
   composition(ctx,w,h,project,clock,true)
  }
  const frame=requestAnimationFrame(draw),ro=new ResizeObserver(draw);ro.observe(c)
  return ()=>{cancelAnimationFrame(frame);ro.disconnect()}
 },[project,clock])
 function newTrackPoint(){
  if(!active||active.locked)return
  const time=Math.round(fullClock*1000)/1000
  const frame={time,value:frameValue,curve}
  if(!activeTrack&&project.tracks.length>=40){setStatus('Up to 40 tracks are supported.');return}
  const next=activeTrack?{...activeTrack,frames:[...activeTrack.frames.filter(f=>f.time!==time),frame].sort((a,b)=>a.time-b.time).slice(0,36)}:{layer:selected,key:trackKey,frames:[frame]}
  adjust({tracks:[...project.tracks.filter(t=>t.layer!==selected||t.key!==trackKey),next]})
 }
 function deleteFrame(track:Track,frame:Keyframe){
  const next={...track,frames:track.frames.filter(f=>f!==frame)}
  adjust({tracks:project.tracks.map(v=>v===track?next:v).filter(t=>t.frames.length)})
 }
 function setTrack(key:string){
  setTrackKey(key)
  if(!active)return
  const model=atTime(active,project.tracks,fullClock)
  setFrameValue(key.startsWith('parameter:')?model.params[key.slice(10)]:Number(model[key as keyof CreativeLayer]))
 }
 const title=(track:Track)=>track.key.startsWith('parameter:')?bySlug[project.layers.find(l=>l.id===track.layer)?.slug??'']?.controls.find(c=>c.id===track.key.slice(10))?.label??track.key:label[track.key]
 const real=trackKey.startsWith('parameter:')?e?.controls.find(c=>c.id===trackKey.slice(10)):undefined
 const [min,max,inc]=real?[real.min,real.max,real.step]:bounds[trackKey]??[0,1,.01]
 function openImage(w:number,h:number,target:Artwork,at:number,withBrand=false){
  const out=document.createElement('canvas');out.width=w;out.height=h
  const ctx=out.getContext('2d')!;composition(ctx,w,h,target,at)
  if(withBrand){ctx.font='bold '+Math.max(14,Math.round(w*.014))+'px sans-serif';ctx.fillStyle='#ffeaff';ctx.textAlign='right';ctx.fillText('MATHVERSE',w*.97,h*.95)}
  return out
 }
 const exportPNG=()=>{
  const out=openImage(project.width,project.height,project,clock,branding)
  out.toBlob(blob=>{if(blob)download(blob,project.name+'.png');else setStatus('The requested canvas dimensions could not be exported.')})
 }
 const save=()=>{
  if(!project.name.trim()){setStatus('Give the artwork a name.');return}
  try{
   const id=savedID??crypto.randomUUID(),w=460,h=Math.min(430,Math.round(w*project.height/project.width))
   const out=openImage(w,h,project,clock)
   const items=readLocal<SavedArtwork[]>('art-gallery',[]).filter(v=>v.id!==id)
   writeLocal('art-gallery',[{id,updated:Date.now(),project,thumb:out.toDataURL('image/webp',.8)},...items].slice(0,30))
   setSavedID(id);setStatus('Artwork saved to the Gallery.')
  }catch{setStatus('Local storage is full. Export JSON to keep your project.')}
 }
 const canRecord=typeof MediaRecorder!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function'&&MediaRecorder.isTypeSupported('video/webm')
 function record(){
  if(!canRecord||recordStop.current)return
  const scale=Math.min(1,1920/project.width,1080/project.height),w=Math.round(project.width*scale),h=Math.round(project.height*scale)
  const out=openImage(w,h,project,0,branding),ctx=out.getContext('2d')!
  let frame=0,cancelled=false
  const stream=out.captureStream(project.fps),chunks:Blob[]=[]
  try{
   const session=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:[3500000,6500000,10500000][quality]})
   let lastFrame=-1
   session.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
   const stop=(discard:boolean)=>{
    cancelled=discard;cancelAnimationFrame(frame)
    if(session.state==='recording')session.stop()
    recordStop.current=null
    if(discard){setRecording(null);setStatus('Video recording canceled.')}
   }
   recordStop.current=()=>stop(true)
   session.onstop=()=>{stream.getTracks().forEach(track=>track.stop());setRecording(null);if(!cancelled&&chunks.length){download(new Blob(chunks,{type:'video/webm'}),project.name+'.webm');setStatus('Video exported.')}}
   session.onerror=()=>{setStatus('The browser encoder could not finish.');stop(true)}
   setPlaying(false);setRecording(0);session.start(500)
   const start=performance.now(),run=(now:number)=>{
    const elapsed=(now-start)/1000,pct=clip(elapsed/project.duration,0,1),index=Math.floor(elapsed*project.fps)
    if(index!==lastFrame){composition(ctx,w,h,project,pct);lastFrame=index
      if(branding){ctx.font='bold 20px sans-serif';ctx.fillStyle='#ffeaff';ctx.textAlign='right';ctx.fillText('MATHVERSE',w*.97,h*.95)}
      setRecording(pct)}
    if(pct>=1)stop(false);else frame=requestAnimationFrame(run)
   }
   frame=requestAnimationFrame(run)
  }catch{stream.getTracks().forEach(t=>t.stop());setRecording(null);setStatus('WebM recording is unavailable.')}
 }
 async function importProject(ev:ChangeEvent<HTMLInputElement>){
  const file=ev.target.files?.[0];ev.target.value='';if(!file)return
  try{if(file.size>2_000_000)throw new Error('Project exceeds the 2 MB limit.');replace(validateArtwork(JSON.parse(await file.text())));setSavedID(null);setStatus('Project imported.')}
  catch(error){setStatus(error instanceof Error?error.message:'Import failed.')}
 }
 function drag(ev:ReactPointer<HTMLCanvasElement>){
  if(!pointer.current||!active||active.locked)return
  const a=pointer.current,box=ev.currentTarget.getBoundingClientRect()
  change({x:clip(a.lx+(ev.clientX-a.x)/box.width,-1,1),y:clip(a.ly-(ev.clientY-a.y)/box.height,-1,1)})
 }
 const setSize=(key:'width'|'height',v:number)=>adjust({[key]:Math.round(clip(v,320,4096))})
 return <div className="release-page art-page">
  <header className="page-hero panel"><div className="page-copy"><h1>{animation?<>Animation <em>Studio</em></>:<>Mathematical <em>Art Studio</em></>}</h1><p>{animation?'Build keyframed motion with experiment parameters and layer tracks.':'Compose original artwork from live mathematical patterns and equations.'}</p><div className="actions">
   <button className="button primary" onClick={save}><Save size={15}/> Save artwork</button><button className="button" onClick={exportPNG}><Download size={15}/> PNG</button>
   <button className="button" onClick={()=>download(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}),project.name+'.json')}>JSON</button>
   <label className="button import-preset">Import project<input type="file" aria-label="Import artwork" accept=".json" onChange={ev=>void importProject(ev)}/></label>
   <a className="button" href={animation?'/art-studio':'/animation-studio'}><Clapperboard size={15}/> {animation?'Art Studio':'Open Animation Studio'}</a>
  </div>{status&&<p className="studio-status" role="status">{status}</p>}</div></header>
  <div className="release-grid art-grid">
   <aside className="panel release-panel"><div className="section-heading"><h2><Layers3/> Pattern library</h2></div>
    <label>Filter patterns<input value={catalog} onChange={ev=>setCatalog(ev.target.value)} placeholder="Name or studio"/></label>
    <label>Pattern<select value={slug} onChange={ev=>{setSlug(ev.target.value);setPreset(0)}}>{!sourceChoices.some(v=>v.slug===slug)&&<option value={slug}>{bySlug[slug].name}</option>}{sourceChoices.map(model=><option value={model.slug} key={model.slug}>{model.name}</option>)}</select></label>
    <label>Preset<select value={preset} onChange={ev=>setPreset(+ev.target.value)}>{bySlug[slug].presets.map((choice,i)=><option value={i} key={choice.name}>{choice.name}</option>)}</select></label>
    <button className="button primary" onClick={()=>insert(newLayer(slug,preset))}><Plus size={15}/> Add pattern</button>
    {!!creations.length&&<label>Add saved creation<select value="" onChange={ev=>{const item=creations.find(v=>v.id===ev.target.value);if(item)insert({...newLayer(item.slug,0,item),name:item.name})}}><option value="">Choose creation</option>{creations.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    <div className="panel-block"><h3>Generate composition</h3><label>Style<select value={project.style} onChange={ev=>adjust({style:+ev.target.value})}>{styles.map((name,i)=><option value={i} key={name}>{name}</option>)}</select></label>
     <label>Seed<input type="number" min="1" max="999999999" value={project.seed} onChange={ev=>adjust({seed:Math.round(clip(+ev.target.value,1,999999999))})}/></label>
     <label>Complexity<input type="range" min="1" max="8" value={count} onChange={ev=>setCount(+ev.target.value)}/></label>
     <div className="actions"><button className="button small" onClick={()=>replace(seededArtwork(project,count))}><Shuffle size={14}/> Generate</button><button className="button small" onClick={()=>replace(seededArtwork({...project,seed:project.seed%999999998+1},count))}>Next seed</button></div>
    </div>
    <div className="panel-block"><h3>Canvas</h3><label>Project name<input value={project.name} maxLength={80} onChange={ev=>adjust({name:ev.target.value})}/></label>
    <label>Canvas size<select value="" onChange={ev=>{const item=cropOptions[+ev.target.value];if(ev.target.value&&item)adjust({width:item[1],height:item[2]})}}><option value="">Choose format</option>{cropOptions.map(([name],i)=><option key={name} value={i}>{name}</option>)}</select></label>
    <div className="release-fields">{(['width','height'] as const).map(key=><label key={key}>{key==='width'?'Width':'Height'}<input key={project[key]} type="number" min="320" max="4096" defaultValue={project[key]} onBlur={ev=>setSize(key,+ev.target.value)}/></label>)}</div>
    <label>Background<select value={project.bg} onChange={ev=>adjust({bg:+ev.target.value})}>{['Transparent','Solid','Gradient','Orbital field'].map((b,i)=><option key={b} value={i}>{b}</option>)}</select></label>
    {project.bg>0&&<label>Background color<input type="color" value={project.color} onChange={ev=>adjust({color:ev.target.value})}/></label>}
    <label className="inline-check">Canvas guides<input type="checkbox" checked={project.guides} onChange={ev=>adjust({guides:ev.target.checked})}/></label></div>
   </aside>
   <section className="release-view" ref={view}>
    <div className="art-viewport"><div style={{aspectRatio:project.width+'/'+project.height,maxWidth:'100%',width:project.height>project.width?'auto':'100%',height:project.height>project.width?'100%':undefined}}><canvas ref={canvas} role="img" aria-label="Composition canvas" onPointerDown={ev=>{if(active&&!active.locked){ev.currentTarget.setPointerCapture(ev.pointerId);pointer.current={x:ev.clientX,y:ev.clientY,lx:active.x,ly:active.y}}}} onPointerMove={drag} onPointerUp={()=>{pointer.current=null}} onPointerCancel={()=>{pointer.current=null}}/></div></div>
    <div className="panel timeline">
     <button className="round primary" title={playing?'Pause composition':'Play composition'} onClick={()=>{if(!playing&&clock>=1)setClock(0);setPlaying(!playing)}}>{playing?<Pause size={17}/>:<Play size={17}/>}</button>
     <input aria-label="Composition timeline" type="range" min="0" max="1" step=".001" value={clock} onChange={ev=>{setPlaying(false);setClock(+ev.target.value)}}/><output>{(fullClock*project.duration).toFixed(2)} s</output>
     <label className="inline-check">Loop<input type="checkbox" checked={loop} onChange={ev=>setLoop(ev.target.checked)}/></label>
     <button className="button small mobile-layers" onClick={()=>setSheet(true)}>Layers</button>
    </div>
    <section className="panel release-panel keyframe-panel"><div className="section-heading"><h2><Clapperboard/> Timeline &amp; keyframes</h2></div>
    <div className="release-fields">
     <label>Duration (seconds)<input type="number" min="1" max="30" value={project.duration} onChange={ev=>{if(ev.target.value)adjust({duration:clip(+ev.target.value,1,30)})}}/></label>
     <label>Frame rate<select value={project.fps} onChange={ev=>adjust({fps:+ev.target.value})}>{[15,24,30,60].map(f=><option value={f} key={f}>{f} fps</option>)}</select></label>
     <label className="inline-check">Ping-pong<input type="checkbox" checked={project.pingpong} onChange={ev=>adjust({pingpong:ev.target.checked})}/></label>
     <label className="inline-check">Export branding<input type="checkbox" checked={branding} onChange={ev=>setBranding(ev.target.checked)}/></label>
    </div>
    {active&&<div className="release-fields keyframe-controls">
     <label>Track<select value={trackKey} onChange={ev=>setTrack(ev.target.value)}>{trackKeys.map(k=><option key={k} value={k}>{label[k]}</option>)}{!active.formula&&e?.controls.filter(c=>!c.hidden).map(c=><option value={'parameter:'+c.id} key={c.id}>{c.label}</option>)}</select></label>
     <label>Value<input aria-label="Keyframe value" type="number" min={min} max={max} step={inc} value={frameValue} onChange={ev=>setFrameValue(+ev.target.value)}/></label>
     <label>Easing<select value={curve} onChange={ev=>setCurve(+ev.target.value)}>{frames.map((f,i)=><option value={i} key={f}>{f}</option>)}</select></label>
     <button className="button small" disabled={active.locked} onClick={()=>{setFrameValue(clip(frameValue,min,max));if(frameValue>=min&&frameValue<=max)newTrackPoint();else setStatus('Keyframe value is outside this track’s range.')}}>Add keyframe</button>
    </div>}
    <div className="tracks">{project.tracks.map(track=><div className="track" key={track.layer+track.key}><span>{project.layers.find(l=>l.id===track.layer)?.name} · {title(track)}</span><div className="track-lane">{track.frames.map(f=><button key={f.time} title={'Edit '+(f.time*project.duration).toFixed(2)+' s: '+f.value} style={{left:(f.time*100)+'%'}} onClick={()=>{setSelected(track.layer);setTrackKey(track.key);setFrameValue(f.value);setCurve(f.curve);setPlaying(false);setClock(project.pingpong?f.time/2:f.time)}}>◆</button>)}</div>{track.frames.filter(f=>Math.abs(f.time-fullClock)<.001).map(f=><button key={f.time} className="icon-button" title="Delete keyframe" onClick={()=>deleteFrame(track,f)}><X size={13}/></button>)}</div>)}</div>
    {canRecord&&<div className="actions recording-tools"><label>Video quality<select value={quality} onChange={ev=>setQuality(+ev.target.value)}><option value="0">Compact</option><option value="1">Balanced</option><option value="2">High</option></select></label>{recording===null?<button className="button primary" onClick={record}>Record WebM</button>:<><progress aria-label="Recording progress" max="1" value={recording}/><button className="button" onClick={()=>recordStop.current?.()}>Cancel recording</button></>}</div>}
    </section>
   </section>
   {sheet&&<button className="sheet-scrim" aria-label="Close layers" onClick={()=>setSheet(false)}/>}
   <aside className={'panel release-panel layer-inspector '+(sheet?'mobile-open':'')}><div className="section-heading"><h2><Layers3/> Layers</h2><button className="icon-button mobile-layers" title="Close layers" onClick={()=>setSheet(false)}><X size={16}/></button></div>
    <div className="art-layers">{project.layers.map(layer=><button className={'art-layer '+(layer.id===selected?'selected':'')} key={layer.id} onClick={()=>{setSelected(layer.id);setTrackKey('rotate');setFrameValue(layer.rotate)}}><Preview experiment={bySlug[layer.slug]} params={layer.params}/><span>{layer.name}</span>{layer.locked&&<Lock size={13}/>}</button>)}</div>
    {active&&<>
     <div className="actions"><button className="icon-button" title={active.locked?'Unlock layer':'Lock layer'} onClick={()=>change({locked:!active.locked})}>{active.locked?<Lock size={15}/>:<Unlock size={15}/>}</button><button className="icon-button" title="Move layer up" disabled={active.locked} onClick={()=>moveLayer(1)}><ArrowUp size={15}/></button><button className="icon-button" title="Move layer down" disabled={active.locked} onClick={()=>moveLayer(-1)}><ArrowDown size={15}/></button><button className="button small" onClick={duplicate}>Duplicate</button><button className="icon-button" title="Remove layer" disabled={active.locked} onClick={remove}><X size={16}/></button></div>
     <label className="inline-check">Visible<input type="checkbox" checked={active.visible} onChange={ev=>change({visible:ev.target.checked})}/></label>
     <fieldset disabled={active.locked}><label>Layer name<input value={active.name} maxLength={80} onChange={ev=>change({name:ev.target.value})}/></label>
      <label>Blend mode<select value={active.blend} onChange={ev=>change({blend:ev.target.value as CreativeLayer['blend']})}>{blends.map((v,i)=><option key={v} value={v}>{colorLabels[i]}</option>)}</select></label>
      <label>Palette<select value={active.palette} onChange={ev=>change({palette:ev.target.value})}>{Object.keys(palettes).map(v=><option key={v}>{v}</option>)}</select></label>
      <div className="release-fields">{trackKeys.map(k=>{const key=k as keyof typeof bounds,value=Number(active[key as keyof CreativeLayer]);return <label key={key}>{label[key]}<input aria-label={label[key]} type="range" min={bounds[key][0]} max={bounds[key][1]} step={bounds[key][2]} value={value} onChange={ev=>change({[key]:+ev.target.value})}/></label>})}</div>
      <button className="button small" onClick={()=>change({x:0,y:0})}>Center layer</button>
      {!active.formula&&e&&<details className="panel-block"><summary>Layer parameters</summary>{e.controls.filter(c=>!c.hidden).map(c=><label key={c.id}>{c.label}{c.choices?<select value={active.params[c.id]} onChange={ev=>change({params:{...active.params,[c.id]:+ev.target.value}})}>{c.choices.map((v,i)=><option key={v} value={i}>{v}</option>)}</select>:<input type="range" min={c.min} max={c.max} step={c.step} value={active.params[c.id]} onChange={ev=>change({params:{...active.params,[c.id]:+ev.target.value}})}/>}</label>)}<button className="button small" onClick={()=>change({params:{...e.presets[(project.seed+project.layers.indexOf(active))%e.presets.length].params}})}>Apply seeded preset</button></details>}
     </fieldset>
    </>}
   </aside>
  </div>
 </div>
}
