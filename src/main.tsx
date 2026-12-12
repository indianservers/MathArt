import {Home} from './home.tsx'
import {Explore} from './explore.tsx'
import {NatureTopics} from './nature-ui.tsx'
import {GeometryTopics} from './phase3/geometry-ui.tsx'
import {ChaosSystems} from './phase3/chaos-ui.tsx'
import {SymmetryPatterns,symmetryIntroParams} from './symmetry-ui.tsx'
import {WaveTabs,waveIntroParams} from './wave-ui.tsx'
import {NumberLearning,NumberModels,numberIntroParams} from './number-ui.tsx'
import {FractalHero,FractalNav} from './fractal-ui.tsx'
import {isCurveStudio} from './curve-studios.ts'
import {PlanetaryBanner} from './planetary-ui.tsx'
import {CosmicLaunch} from './cosmic-motion/launch.tsx'
import {cosmicDescription,cosmicPath,cosmicTitle} from './cosmic-motion/routes.ts'
import {MainNavigation,mobileLinks} from './navigation.tsx'
import {commands,ranked,relevance} from './phase3/search.ts'
import {Suspense,lazy,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowDownToLine,ArrowRight,BookOpen,Bookmark,Box,ChevronRight,CircleHelp,Clock3,Compass,Flower2,Folder,GraduationCap,Grid2X2,Heart,Layers3,List,Menu,Orbit,Leaf,Hash,AudioWaveform,Hexagon,Orbit as OrbitIcon,PanelLeftClose,PanelLeftOpen,Play,Search,Settings2,Sparkles,Star,Triangle,WifiOff,X,Zap} from 'lucide-react'
import '@fontsource-variable/plus-jakarta-sans'
import {bySlug,experimentPath,experiments,groups,type Experiment} from './registry.ts'
import {defaultDisplay,palettes} from './render.ts'
import {renderArtwork} from './layers.ts'
import {allCreations,configDownload,putCreation,readLocal,removeCreation,validate,writeLocal,type Creation,type Preferences} from './storage.ts'
import {Formula,HeroArt,InfinityMark,Preview,planetaryPreviews} from './visual.tsx'
import './styles.css'
import './navigation.css'

const FormulaLab=lazy(()=>import('./phase3/formula-lab.tsx').then(m=>({default:m.FormulaLab})))
const ArtStudio=lazy(()=>import('./phase3/art-studio.tsx').then(m=>({default:m.ArtStudio})))
const Challenges=lazy(()=>import('./phase3/learning-tools.tsx').then(m=>({default:m.Challenges})))
const DataSettings=lazy(()=>import('./phase3/data-settings.tsx').then(m=>({default:m.DataSettings})))
const Gallery=lazy(()=>import('./phase3/learning-tools.tsx').then(m=>({default:m.Gallery})))
const Workspace=lazy(()=>import('./workspace.tsx').then(m=>({default:m.Workspace})))
const CosmicStudio=lazy(()=>import('./cosmic-motion/studio.tsx').then(m=>({default:m.CosmicStudio})))
const experimentURL=experimentPath
const featured=[experiments[0],experiments[8],experiments[16],experiments[24],experiments[34],experiments[40],experiments[48],experiments[56],experiments[64],experiments[72]]
const planetaryOrder=['venus-rose','earth-moon-stitching','planetary-stitching','planetary-mandala','orbital-resonance','epicyclic-motion','kepler-orbits','binary-stars','three-body']
type PlanetaryDiscovery={q:string;difficulty:string;dimension:string;sort:string;list:boolean;showFormulas:boolean;scrollY?:number}
const groupIcon=[Orbit,Flower2,Sparkles,Triangle,Leaf,Hash,AudioWaveform,Hexagon,OrbitIcon,Box]
type Shared={favorites:string[];recent:string[];completed:string[];toggle:(slug:string)=>void;ready:boolean}
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>}
const queryMatch=(e:Experiment,q:string)=>relevance(e,q)>0
const useLocal=<T,>(key:string,fallback:T)=>{
  const [value,setValue]=useState(()=>readLocal(key,fallback))
  const store=(next:T)=>{setValue(next);writeLocal(key,next)}
  return [value,store] as const
}
function IconGroup({index,size=22}:{index:number;size?:number}){const Icon=groupIcon[index];return <Icon size={size}/>}
function SectionHeading({icon,title,link,text='View all'}:{icon:ReactNode;title:string;link?:string;text?:string}){
  return <div className="section-heading"><h2>{icon}{title}</h2>{link&&<a className="text-link" href={link}>{text} <ArrowRight size={14}/></a>}</div>
}
function ExperimentCard({e,favorited,toggle,list=false,planetary=false,showFormula=true}:{e:Experiment;favorited:boolean;toggle:()=>void;list?:boolean;planetary?:boolean;showFormula?:boolean}){
  const preview=planetaryPreviews[e.slug]
  if(planetary)return <article className={'experiment-card planetary-card panel'+(list?' planetary-list-card':'')}>
    <a className="planetary-card-link" aria-label={'Open '+e.name} href={experimentURL(e)}>
      <div className="card-art"><Preview experiment={e} variant={preview}/>{preview&&<span className="planetary-preview-label">{preview.label}</span>}</div>
      <div className="card-copy"><h3>{e.name}</h3><p>{e.description}</p>{showFormula&&<Formula value={e.formula}/>}
        <div className="planetary-card-footer"><span>{e.difficulty}</span><span className="planetary-open">Open experiment <ArrowRight size={13}/></span></div>
      </div>
    </a>
    <button className="icon-button planetary-favorite" type="button" aria-label={(favorited?'Remove favorite: ':'Add favorite: ')+e.name} aria-pressed={favorited} onClick={toggle}><Heart size={17} fill={favorited?'currentColor':'none'}/></button>
  </article>
  return <article className={'experiment-card panel '+(list?'list-card':'')}>
    <a className="card-art" aria-label={'Open '+e.name} href={experimentURL(e)}><Preview experiment={e} params={e.category.slug==='number-theory'?numberIntroParams(e):e.category.slug==='waves'?waveIntroParams(e):e.category.slug==='symmetry'?symmetryIntroParams(e):undefined} variant={preview}/><span className="card-play"><Play size={14} fill="currentColor"/></span><span className="art-tag">{e.dimension}D</span>{preview&&<span className="planetary-preview-label">{preview.label}</span>}</a>
    <div className="card-copy"><span className="pill">{e.category.short}</span><a href={experimentURL(e)}><h3>{e.name}</h3></a><p>{e.description}</p><Formula value={e.formula}/>
    <div className="card-bottom"><span>{e.difficulty}</span><button className="icon-button" title={favorited?'Remove favorite':'Add favorite'} aria-pressed={favorited} onClick={toggle}><Heart size={17} fill={favorited?'currentColor':'none'}/></button></div></div>
  </article>
}
function CompactExperiment({e,thumbnail=true,status,lesson=false}:{e:Experiment;thumbnail?:boolean;status?:string;lesson?:boolean}){
  return <a className="compact-experiment" href={experimentURL(e)+(lesson?'?lesson=1':'')}>{thumbnail&&<Preview experiment={e}/>}<span><strong>{e.name}</strong><small>{status??e.category.short}</small></span><span className="compact-play"><Play size={12} fill="currentColor"/></span></a>
}
function Library({shared,category,onlyFavorites=false,query}:{shared:Shared;category?:typeof groups[number];onlyFavorites?:boolean;query:URLSearchParams}){
  const planetary=category?.slug==='planetary'
  const fractal=category?.slug==='fractals'
  const numberTheory=category?.slug==='number-theory'
  const waveLab=category?.slug==='waves'
  const symmetryStudio=category?.slug==='symmetry'
  const chaosStudio=category?.slug==='chaos'
  const geometryLab=category?.slug==='geometry-3d'
  const natureStudio=category?.slug==='nature'
  const restored=useRef<PlanetaryDiscovery|undefined>(planetary?history.state?.planetaryDiscovery:undefined).current
  const [q,setQ]=useState(restored?.q??query.get('q')??''),[filter,setFilter]=useState(category?.slug??''),[difficulty,setDifficulty]=useState(restored?.difficulty??''),[dimension,setDimension]=useState(restored?.dimension??'')
  const [audioOnly,setAudioOnly]=useState(false)
  const [sort,setSort]=useState(restored?.sort??query.get('sort')??'category'),[sharedList,setSharedList]=useLocal('libraryList',false)
  const [planetaryList,setPlanetaryList]=useState(restored?.list??false),[showFormulas,setShowFormulas]=useState(restored?.showFormulas??false)
  const list=planetary?planetaryList:sharedList
  const setList=planetary?setPlanetaryList:setSharedList
  const scoped=experiments.filter(e=>(!category||e.category===category)&&(!onlyFavorites||shared.favorites.includes(e.slug)))
  const showDimension=!planetary||scoped.some(e=>e.dimension!==2)
  const emptyFavorites=onlyFavorites&&!shared.favorites.length
  const searchRef=useRef<HTMLInputElement>(null)
  useLayoutEffect(()=>{
    if(planetary)history.replaceState({...history.state,planetaryDiscovery:{...history.state?.planetaryDiscovery,q,difficulty,dimension,sort,list,showFormulas}},'')
  },[planetary,q,difficulty,dimension,sort,list,showFormulas])
  useLayoutEffect(()=>{
    if(restored?.scrollY===undefined)return
    const frame=requestAnimationFrame(()=>window.scrollTo({top:restored.scrollY,behavior:'instant'}))
    return ()=>cancelAnimationFrame(frame)
  },[restored])
  const clearFilters=()=>{
    setQ('')
    setFilter(category?.slug??'')
    setDifficulty('')
    setDimension('')
    searchRef.current?.focus()
  }
  const result=scoped.filter(e=>(!audioOnly||e.id>=48&&e.id<=55&&e.id!==53)&&(!filter||e.category.slug===filter)&&(!difficulty||difficulty===e.difficulty)&&(!dimension||+dimension===e.dimension)&&queryMatch(e,q))
  if(sort==='name')result.sort((a,b)=>a.name.localeCompare(b.name))
  if(sort==='recent')result.sort((a,b)=>(shared.recent.indexOf(a.slug)+experiments.length+1)%(experiments.length+1)-(shared.recent.indexOf(b.slug)+experiments.length+1)%(experiments.length+1))
  if(planetary&&sort==='category')result.sort((a,b)=>(planetaryOrder.indexOf(a.slug)+1||a.id)-(planetaryOrder.indexOf(b.slug)+1||b.id))
  const searchLabel=planetary?'Search '+scoped.length+' planetary experiments':'Filter experiments'
  return <>
    <header className="page-hero panel">
      {!onlyFavorites&&<div className="page-art">{planetary?<PlanetaryBanner/>:fractal?<FractalHero/>:<HeroArt studio={category&&(isCurveStudio(category.slug)||groups.indexOf(category)>=4)?category.slug:undefined}/>}</div>}
      <div className="page-copy"><div className="breadcrumbs"><a href="/">Home</a><span>/</span>{category?.name??(onlyFavorites?'Favorites':'Explore')}</div>
      <h1>{category?<>{category.name.split(' ').slice(0,-1).join(' ')} <em>{category.name.split(' ').at(-1)}</em></>:onlyFavorites?'Favorites':<>Explore <em>Mathematical Beauty</em></>}</h1>
      <p>{category?.description??(onlyFavorites?'Your bookmarked experiments, available whenever you return.':'Explore interactive equations, orbital patterns, and fractal worlds. Choose a studio or search the library by name, formula, or concept.')}</p>
      {!onlyFavorites&&<div className="actions"><a className="button primary" href={category?experimentURL(scoped[0]):'#library'}><Play size={15} fill="currentColor"/>{natureStudio?'Explore Natural Patterns':geometryLab?'Open 3D Geometry Lab':chaosStudio?'Open Chaos Explorer':symmetryStudio?'Explore Patterns':waveLab?'Open Wave Lab':numberTheory?'Start Exploring':fractal?'Explore Live':category?'Open '+scoped[0].name:'Browse library'}<ArrowRight size={15}/></a><a className="button" href={planetary?'/learn?studio=planetary':'/learn'}><BookOpen size={15}/> {planetary?'Planetary lessons':'Learn by Topic'}</a>{fractal&&<a className="button" href={experimentURL(scoped[4])}><Sparkles size={15}/> Explore the Fern</a>}</div>}</div>
    </header>
    {fractal&&<FractalNav/>}
    {numberTheory&&<NumberModels featured/>}
    {waveLab&&<WaveTabs/>}
    {symmetryStudio&&<SymmetryPatterns/>}
    {chaosStudio&&<ChaosSystems/>}
    {geometryLab&&<GeometryTopics/>}
    {natureStudio&&<NatureTopics/>}
    <section id="library" className="library">
      <div className="section-heading"><h2><Box/> {onlyFavorites?'Saved experiments':'Mathematical Explorations'}</h2><span>{result.length} {result.length===1?'experiment':'experiments'}</span></div>
      {planetary&&<p className="planetary-library-meta">{category.short}{!showDimension&&' · 2D'}</p>}
      <div className={'filters panel'+(planetary?' planetary-filters':'')}>
        <label className="filter-search"><Search size={17}/><input ref={searchRef} aria-label={searchLabel} placeholder={planetary?searchLabel:'Search the library'} value={q} onChange={ev=>setQ(ev.target.value)}/></label>
        {!category&&<select aria-label="Category" value={filter} onChange={ev=>setFilter(ev.target.value)}><option value="">All studios</option>{groups.map(g=><option value={g.slug} key={g.slug}>{g.name}</option>)}</select>}
        <select aria-label="Difficulty" value={difficulty} onChange={ev=>setDifficulty(ev.target.value)}><option value="">All levels</option>{['Beginner','Intermediate','Advanced'].map(v=><option key={v}>{v}</option>)}</select>
        {showDimension&&<select aria-label="Dimension" value={dimension} onChange={ev=>setDimension(ev.target.value)}><option value="">2D and 3D</option><option value="2">2D</option><option value="3">3D</option></select>}
        <label className="inline-check audio-filter">Audio <input type="checkbox" checked={audioOnly} onChange={ev=>setAudioOnly(ev.target.checked)}/></label><select aria-label="Sort" value={sort} onChange={ev=>setSort(ev.target.value)}><option value="category">{planetary?'Recommended order':'By category'}</option><option value="name">Alphabetical</option><option value="recent">Recently viewed</option></select>
        <div className="view-toggle"><button title="Grid view" aria-pressed={!list} className={!list?'selected':''} onClick={()=>setList(false)}><Grid2X2 size={17}/></button><button title="List view" aria-pressed={list} className={list?'selected':''} onClick={()=>setList(true)}><List size={17}/></button></div>
        {planetary&&<label className="formula-toggle"><input type="checkbox" checked={showFormulas} onChange={event=>setShowFormulas(event.target.checked)}/> Show formulas</label>}
      </div>
      {result.length?<div className={'library-grid '+(list?'list-grid':'')}>{result.map(e=><ExperimentCard key={e.slug} e={e} list={list} planetary={planetary} showFormula={!planetary||showFormulas} favorited={shared.favorites.includes(e.slug)} toggle={()=>shared.toggle(e.slug)}/>)}</div>:<div className="empty panel"><Compass size={28}/><h2>{emptyFavorites?'Your favorites will appear here':'No matching experiments'}</h2><p>{emptyFavorites?'Use the heart on an experiment to bookmark it.':'Try a different search or clear the filters.'}</p>{emptyFavorites?<a className="button" href="/explore">Explore Library <ArrowRight size={15}/></a>:<button className="button" onClick={clearFilters}>Clear filters</button>}</div>}
    </section>
    {numberTheory&&<NumberLearning/>}
  </>
}
function Creations({items,save,refresh,announce}:{items:Creation[];save:(c:Creation)=>Promise<void>;refresh:()=>Promise<void>;announce:(msg:string)=>void}){
  const [q,setQ]=useState(''),[sort,setSort]=useState('date'),[collection,setCollection]=useState('')
  const [collections,setCollections]=useLocal<string[]>('collections',[])
  const [dialog,setDialog]=useState<{mode:string;item?:Creation}|null>(null),[value,setValue]=useState('')
  const input=useRef<HTMLInputElement>(null)
  const filtered=items.filter(item=>(!collection||item.collection===collection)&&item.name.toLowerCase().includes(q.toLowerCase())).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):b.updated-a.updated)
  const show=(mode:string,item?:Creation)=>{setDialog({mode,item});setValue(mode==='rename'?item?.name??'':mode==='move'?item?.collection??'':'')}
  async function importFile(file?:File){
    if(!file)return
    try{
      if(file.size>3_000_000)throw new Error('Configuration exceeds the 3 MB limit.')
      const raw=JSON.parse(await file.text()),config=validate(raw),e=bySlug[config.slug]
      const canvas=document.createElement('canvas');canvas.width=360;canvas.height=240
      renderArtwork(canvas.getContext('2d')!,360,240,e,config.params,config.display,config.time,config.sketch,config.layers??[],{preview:true,compare:config.compare})
      await save({...config,id:crypto.randomUUID(),name:typeof raw.name==='string'?raw.name.trim().slice(0,80)||e.name:e.name,updated:Date.now(),collection:'',thumb:canvas.toDataURL('image/webp',.87)})
      announce('Configuration imported.')
    }catch(error){announce(error instanceof Error?error.message:'Import failed.')}
  }
  async function submit(){
    if(!dialog)return
    const item=dialog.item,clean=value.trim()
    try{
      if(dialog.mode==='collection'){
        if(!clean||collections.includes(clean))return
        setCollections([...collections,clean]);setCollection(clean)
      }else if(item){
        if(dialog.mode==='delete'){await removeCreation(item.id);await refresh()}
        if(dialog.mode==='rename'&&clean)await save({...item,name:clean,updated:Date.now()})
        if(dialog.mode==='move')await save({...item,collection:value,updated:Date.now()})
      }
      setDialog(null)
    }catch{announce('The local library could not be updated.')}
  }
  return <>
    <header className="page-hero panel"><div className="page-copy"><h1>My <em>Creations</em></h1><p>Save, revisit, and organize the patterns you make in any studio.</p><div className="actions">
      <button className="button primary" onClick={()=>input.current?.click()}><ArrowDownToLine size={16}/> Import JSON</button>
      <button className="button" onClick={()=>show('collection')}><Folder size={16}/> New collection</button>
      <input hidden ref={input} type="file" accept=".json,application/json" onChange={ev=>{void importFile(ev.target.files?.[0]);ev.target.value=''}}/>
    </div></div></header>
    <div className="filters panel"><label className="filter-search"><Search size={16}/><input aria-label="Search creations" value={q} onChange={ev=>setQ(ev.target.value)} placeholder="Search creations"/></label>
      <select aria-label="Collection" value={collection} onChange={ev=>setCollection(ev.target.value)}><option value="">All collections</option>{collections.map(c=><option key={c}>{c}</option>)}</select>
      <select aria-label="Sort creations" value={sort} onChange={ev=>setSort(ev.target.value)}><option value="date">Latest update</option><option value="name">Name</option></select></div>
    {filtered.length?<div className="creation-grid">{filtered.map(item=><article className="panel creation" key={item.id}>
      <a className="card-art" href={experimentURL(bySlug[item.slug])+'?edit='+item.id}><img src={item.thumb} alt={item.name}/></a>
      <div className="card-copy"><h3>{item.name}</h3><p>{bySlug[item.slug].name}{item.collection?' · '+item.collection:''}</p><div className="actions">
        <button className="button small" onClick={()=>show('rename',item)}>Rename</button>
        <button className="button small" onClick={()=>{void save({...item,id:crypto.randomUUID(),name:item.name+' copy',updated:Date.now()}).catch(()=>announce('Could not duplicate creation.'))}}>Duplicate</button>
        <button className="button small" onClick={()=>show('move',item)}>Move</button>
        <button className="button small" onClick={()=>configDownload(item,item.name)}>Export JSON</button>
        <button className="button small" onClick={()=>show('delete',item)}>Delete</button>
      </div></div>
    </article>)}</div>:<div className="empty panel"><Layers3 size={28}/><h2>{items.length?'No matching creations':'Your gallery is empty'}</h2><p>Open an experiment and save a configuration to build your library.</p><a className="button" href="/explore">Choose an experiment <ArrowRight size={15}/></a></div>}
    {dialog&&<div className="modal-backdrop" onClick={()=>setDialog(null)}><form className="modal panel" onClick={ev=>ev.stopPropagation()} onSubmit={ev=>{ev.preventDefault();void submit()}}><h2>{({rename:'Rename creation',delete:'Delete creation',move:'Move to collection',collection:'Create collection'})[dialog.mode]}</h2>
      {dialog.mode==='delete'?<p>Delete “{dialog.item?.name}” from this browser?</p>:dialog.mode==='move'?<label>Collection<select value={value} onChange={ev=>setValue(ev.target.value)}><option value="">No collection</option>{collections.map(c=><option key={c}>{c}</option>)}</select></label>:<label>Name<input autoFocus required maxLength={80} value={value} onChange={ev=>setValue(ev.target.value)}/></label>}
      <div className="actions"><button type="button" className="button" onClick={()=>setDialog(null)}>Cancel</button><button className="button primary">{dialog.mode==='delete'?'Delete':'Save'}</button></div></form></div>}
  </>
}
const planetaryLessonTopics=[
  {name:'Orbital stitching and timing',slugs:['venus-rose','earth-moon-stitching','planetary-stitching','planetary-mandala','orbital-resonance']},
  {name:'Kepler’s laws and apparent motion',slugs:['kepler-orbits','epicyclic-motion']},
  {name:'Gravity and interacting bodies',slugs:['binary-stars','three-body','lagrange-point-contours','asteroid-belt-resonance-gaps']},
  {name:'Shadows and apparent motion',slugs:['tidal-locking','analemma','eclipse-shadow-lab','venus-transits','exoplanet-transit-light-curves']},
  {name:'Orbital changes and navigation',slugs:['precessing-orbit-rosettes','planetary-transfer-windows','gravity-assist-explorer']},
]
function Learning({completed,planetary=false}:{completed:string[];planetary?:boolean}){
  if(planetary)return <>
    <header className="page-hero panel"><div className="page-art"><HeroArt/></div><div className="page-copy">
      <div className="breadcrumbs"><a href="/learn">Learning Centre</a><span>/</span>Planetary lessons</div>
      <h1>Planetary <em>lessons</em></h1><p>Build orbital patterns, explore how speed varies in an ellipse, and see how gravity links the motion of multiple bodies.</p>
    </div></header>
    <div className="learning-grid">{planetaryLessonTopics.map(topic=>{
      const done=topic.slugs.filter(slug=>completed.includes(slug)).length
      return <section key={topic.name} className="panel learning-card">
        <SectionHeading icon={<Orbit/>} title={topic.name}/>
        <div className="progress-row"><progress aria-label={topic.name+' progress'} value={done} max={topic.slugs.length}/><span>{done}/{topic.slugs.length} lessons</span></div>
        {topic.slugs.map(slug=><CompactExperiment key={slug} e={bySlug[slug]} lesson status={completed.includes(slug)?'Completed':bySlug[slug].difficulty}/>)}
      </section>
    })}</div>
  </>
  return <>
    <header className="page-hero panel"><div className="page-art"><HeroArt/></div><div className="page-copy"><h1>Learning <em>Centre</em></h1><p>Work through guided experiments by studio. Open the lesson beside each simulation and record your progress locally.</p></div></header>
    <div className="learning-grid">{groups.map((group,i)=>{
      const lessons=experiments.filter(e=>e.category===group),done=lessons.filter(e=>completed.includes(e.slug)).length
      return <section className="panel learning-card" key={group.slug}><SectionHeading icon={<IconGroup index={i}/>} title={group.name}/><p>{group.description}</p><div className="progress-row"><progress value={done} max={lessons.length}/><span>{done}/{lessons.length} lessons</span></div>{lessons.map(e=><CompactExperiment key={e.slug} e={e} status={completed.includes(e.slug)?'Completed':e.difficulty}/>)}</section>
    })}</div>
  </>
}
function Settings({pref,save,ready,install,update,cache,error}:{pref:Preferences;save:(pref:Preferences)=>void;ready:boolean;install:InstallEvent|null;update:ServiceWorker|null;cache:[number,number];error:boolean}){
  return <><header className="page-hero panel"><div className="page-copy"><h1>Settings</h1><p>Choose how new experiments open on this device.</p></div></header>
    <div className="settings-grid"><section className="panel settings-panel"><SectionHeading icon={<Settings2/>} title="Display defaults"/>
      <label>Color palette<select value={pref.display.palette} onChange={e=>save({...pref,display:{...pref.display,palette:e.target.value}})}>{Object.keys(palettes).map(name=><option key={name}>{name}</option>)}</select></label>
      <label>Scientific mode<input type="checkbox" checked={pref.display.scientific} onChange={e=>save({...pref,display:{...pref.display,scientific:e.target.checked}})}/></label>
      <label>Pause decorative motion<input type="checkbox" checked={pref.reduced} onChange={e=>save({...pref,reduced:e.target.checked})}/></label>
    </section><section className="panel settings-panel"><SectionHeading icon={<WifiOff/>} title="Offline and installation"/>
      <p>{ready?'Application assets and lessons are cached for offline use.':import.meta.env.DEV?'Offline caching is available in the production build.':'Waiting for browser cache confirmation.'}</p>
      {cache[1]>0&&<div className="progress-row"><progress aria-label="Offline cache progress" value={cache[0]} max={cache[1]}/><span>{cache[0]} of {cache[1]} files</span></div>}
      {error&&<p role="status">Cache repair could not finish. Check connectivity and storage space.</p>}
      {import.meta.env.PROD&&<button className="button small" onClick={()=>navigator.serviceWorker.controller?.postMessage('repair-cache')}>Repair offline cache</button>}
      {install&&<button className="button primary" onClick={()=>void install.prompt()}><ArrowDownToLine size={16}/> Install MATHVERSE</button>}
      {update&&<button className="button" onClick={()=>update.postMessage('activate-update')}>Apply update</button>}
    </section><Suspense fallback={null}><DataSettings/></Suspense></div>
  </>
}
function App(){
  const [path,setPath]=useState(location.pathname+location.search)
  const url=new URL(path,location.origin);url.pathname=url.pathname.replace(/\/+$/,'')||'/'
  const parts=url.pathname.split('/'),candidate=Object.hasOwn(bySlug,parts[2]??'')?bySlug[parts[2]]:undefined
  const slug=parts.length===3&&candidate&&(parts[1]==='experiment'||experimentPath(candidate)===url.pathname)?candidate.slug:''
  const experiment=Object.hasOwn(bySlug,slug)?bySlug[slug]:undefined
  const category=groups.find(g=>url.pathname==='/'+g.slug)
  const [favorites,setFavorites]=useLocal<string[]>('favorites',[])
  const [recent,setRecent]=useLocal<string[]>('recent',[])
  const [completed,setCompleted]=useLocal<string[]>('complete',[])
  const [pref,setPref]=useLocal<Preferences>('preferences',{reduced:false,display:defaultDisplay})
  const [compact,setCompact]=useLocal('sidebar',false),[drawer,setDrawer]=useState(false),[search,setSearch]=useState(false),[q,setQ]=useState('')
  const navigationTrigger=useRef<HTMLButtonElement>(null),drawerClose=useRef<HTMLButtonElement>(null)
  const [ready,setReady]=useState(false),[install,setInstall]=useState<InstallEvent|null>(null),[update,setUpdate]=useState<ServiceWorker|null>(null)
  const [cache,setCache]=useState<[number,number]>([0,0]),[cacheError,setCacheError]=useState(false)
  const [creations,setCreations]=useState<Creation[]>([]),[loading,setLoading]=useState(true),[toast,setToast]=useState('')
  const toastTimer=useRef(0)
  const announce=(message:string)=>{setToast(message);clearTimeout(toastTimer.current);toastTimer.current=window.setTimeout(()=>setToast(''),3100)}
  const refresh=async()=>{setCreations((await allCreations()).filter(c=>Object.hasOwn(bySlug,c.slug)).sort((a,b)=>b.updated-a.updated))}
  const save=async(c:Creation)=>{await putCreation(c);await refresh()}
  useEffect(()=>{void refresh().catch(()=>announce('Local creation storage is unavailable.')).finally(()=>setLoading(false));return ()=>clearTimeout(toastTimer.current)},[])
  useLayoutEffect(()=>{
    const listener=(ev:MouseEvent)=>{
      const a=(ev.target as HTMLElement).closest('a')
      if(!a||!a.href||ev.defaultPrevented||ev.button!==0||ev.ctrlKey||ev.shiftKey||ev.metaKey||ev.altKey||a.target||a.download)return
      const next=new URL(a.href)
      if(next.origin!==location.origin||next.hash)return
      ev.preventDefault()
      if(next.pathname==='/planetary'&&a.hasAttribute('data-planetary-return')&&history.state?.returnToPlanetary){
        history.back()
        return
      }
      const fromPlanetary=location.pathname==='/planetary'
      if(fromPlanetary&&history.state?.planetaryDiscovery){
        history.replaceState({...history.state,planetaryDiscovery:{...history.state.planetaryDiscovery,scrollY:window.scrollY}},'')
      }
      history.pushState(fromPlanetary&&next.pathname.startsWith('/experiment/')?{returnToPlanetary:true}:null,'',next.pathname+next.search)
      setPath(next.pathname+next.search);setSearch(false);setDrawer(false);window.scrollTo(0,0)
    }
    const pop=()=>{setPath(location.pathname+location.search);setSearch(false);setDrawer(false)}
    const keys=(ev:KeyboardEvent)=>{
      if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'){ev.preventDefault();setSearch(value=>!value)}
      if(ev.key==='Escape'){
        setSearch(false);setDrawer(false)
        if(document.activeElement?.closest('.sidebar.opened'))navigationTrigger.current?.focus()
      }
    }
    document.addEventListener('click',listener);window.addEventListener('popstate',pop);window.addEventListener('keydown',keys)
    return ()=>{document.removeEventListener('click',listener);window.removeEventListener('popstate',pop);window.removeEventListener('keydown',keys)}
  },[])
  useEffect(()=>{if(drawer)drawerClose.current?.focus()},[drawer])
  const closeNavigation=()=>{setDrawer(false);navigationTrigger.current?.focus()}
  useEffect(()=>{
    if(experiment&&recent[0]!==experiment.slug)setRecent([experiment.slug,...recent.filter(s=>s!==experiment.slug)].slice(0,experiments.length))
    const pages:Record<string,string>={'/formula-lab':'Custom Formula Lab','/art-studio':'Mathematical Art Studio','/animation-studio':'Animation Studio','/challenges':'Mathematical Challenges','/gallery':'Interactive Gallery','/settings':'Settings','/learn':'Learning Centre','/explore':'Experiment Library','/creations':'My Creations','/favorites':'Favorites','/collections':'Collections','/about':'About'}
    const title=url.pathname===cosmicPath?cosmicTitle:experiment?.name??category?.name??pages[url.pathname]??'The Hidden Beauty of Mathematics'
    document.title=title+' · MATHVERSE'
    const description=url.pathname===cosmicPath?cosmicDescription:experiment?.description??category?.description??(title+' in the browser-based MATHVERSE mathematics and generative art application.')
    document.querySelector('meta[name="description"]')?.setAttribute('content',description)
  },[experiment,category,url.pathname])
  useEffect(()=>{
    const handle=(event:Event)=>{event.preventDefault();setInstall(event as InstallEvent)}
    const installed=()=>setInstall(null)
    window.addEventListener('beforeinstallprompt',handle);window.addEventListener('appinstalled',installed)
    const status=({data}:MessageEvent)=>{
      if(data?.type==='cache-progress'){
        setCache([data.completed,data.total]);setCacheError(false)
        setReady(data.completed===data.total&&!!navigator.serviceWorker.controller)
      }
      if(data?.type==='cache-error'){setCacheError(true);setReady(false)}
    }
    let previousController=navigator.serviceWorker?.controller
    const controllerChanged=()=>{
      const current=navigator.serviceWorker.controller
      if(!current)return
      if(previousController&&current!==previousController){location.reload();return}
      previousController=current
      current.postMessage('cache-status')
    }
    if(import.meta.env.PROD&&'serviceWorker'in navigator){
      navigator.serviceWorker.addEventListener('message',status)
      navigator.serviceWorker.addEventListener('controllerchange',controllerChanged)
      navigator.serviceWorker.register('/sw.js').then(registration=>{
        if(registration.waiting)setUpdate(registration.waiting)
        registration.addEventListener('updatefound',()=>{
          registration.installing?.addEventListener('statechange',()=>{if(registration.waiting)setUpdate(registration.waiting)})
        })
        void navigator.serviceWorker.ready.then(registration=>registration.active?.postMessage('cache-status'))
      }).catch(()=>setReady(false))
    }
    return ()=>{window.removeEventListener('beforeinstallprompt',handle);window.removeEventListener('appinstalled',installed);navigator.serviceWorker?.removeEventListener('message',status);navigator.serviceWorker?.removeEventListener('controllerchange',controllerChanged)}
  },[])
  const shared:Shared={favorites,recent,completed,ready,toggle:s=>setFavorites(favorites.includes(s)?favorites.filter(v=>v!==s):[...favorites,s])}
  const editID=url.searchParams.get('edit'),edit=creations.find(c=>c.id===editID&&c.slug===slug)
  const sharedConfiguration=(()=>{
    const value=url.searchParams.get('configuration')
    if(!value||value.length>10000||!experiment)return undefined
    try{const data=validate(JSON.parse(value));return data.slug===experiment.slug?data:undefined}catch{return undefined}
  })()
  const matching=(q&&!q.startsWith('>')?ranked(q):q?[]:[...recent.map(s=>bySlug[s]),...featured].filter((item,i,all)=>item&&all.indexOf(item)===i)).slice(0,7)
  const commandQuery=q.trim().replace(/^>/,'').trim().toLowerCase()
  const availableCommands=(q.startsWith('>')||!q.trim()||commands.some(c=>c.name.toLowerCase().startsWith(commandQuery)))?commands.filter(c=>(c.url||experiment)&&(!commandQuery||(c.name+' '+c.keywords).toLowerCase().includes(commandQuery))).slice(0,7):[]
  const selected=experiment?'/'+experiment.category.slug:url.pathname
  if(url.pathname===cosmicPath)return <Suspense fallback={<div className="empty panel">Opening Cosmic Motion Studio…</div>}><CosmicStudio reduced={pref.reduced}/></Suspense>
  let content:ReactNode
  if(experiment)content=editID&&loading?<div className="empty panel">Loading creation…</div>:<Suspense fallback={<div className="empty panel">Opening studio…</div>}><Workspace key={path} e={experiment} presetIndex={(isCurveStudio(experiment.category.slug)||experiment.category.slug==='fractals')&&url.searchParams.has('preset')?Number(url.searchParams.get('preset')):undefined} initial={edit??sharedConfiguration} openLesson={url.searchParams.get('lesson')==='1'} defaults={pref.display} favorite={favorites.includes(slug)} favorites={favorites} togglePatternFavorite={shared.toggle} toggleFavorite={()=>shared.toggle(slug)} save={save} announce={announce} completed={completed.includes(slug)} complete={()=>setCompleted(completed.includes(slug)?completed.filter(v=>v!==slug):[...completed,slug])}/></Suspense>
  else if(url.pathname==='/explore')content=<Explore key={path} shared={shared} query={url.searchParams}/>
  else if(category||url.pathname==='/favorites')content=<Library key={path} shared={shared} category={category} query={url.searchParams} onlyFavorites={url.pathname==='/favorites'}/>
  else if(url.pathname==='/formula-lab')content=<Suspense fallback={<div className='empty panel'>Opening Formula Lab…</div>}><FormulaLab/></Suspense>
  else if(url.pathname==='/art-studio'||url.pathname==='/animation-studio')content=<Suspense fallback={<div className='empty panel'>Opening creative workspace…</div>}><ArtStudio key={path} animation={url.pathname==='/animation-studio'} creations={creations} edit={editID} source={url.searchParams.get('source')}/></Suspense>
  else if(url.pathname==='/challenges')content=<Suspense fallback={<div className='empty panel'>Opening challenges…</div>}><Challenges/></Suspense>
  else if(url.pathname==='/gallery')content=<Suspense fallback={<div className='empty panel'>Opening gallery…</div>}><Gallery creations={creations}/></Suspense>
  else if(url.pathname==='/collections')content=<Creations items={creations} save={save} refresh={refresh} announce={announce}/>
  else if(url.pathname==='/creations')content=<Creations items={creations} save={save} refresh={refresh} announce={announce}/>
  else if(url.pathname==='/learn')content=<Learning completed={completed} planetary={url.searchParams.get('studio')==='planetary'}/>
  else if(url.pathname==='/settings')content=<Settings pref={pref} save={setPref} ready={ready} install={install} update={update} cache={cache} error={cacheError}/>
  else if(url.pathname==='/about')content=<><header className="page-hero panel"><div className="page-art"><HeroArt/></div><div className="page-copy"><h1>About <em>MATHVERSE</em></h1><p>Explore. Experiment. Create. Discover.</p></div></header><section className="panel settings-panel about"><h2>Mathematics Art &amp; Visualization</h2><p>MATHVERSE is a browser-based studio for generating art and exploring mathematical models. The application includes {experiments.length} experiments in {groups.length} studios, with editable equations, presets, and locally saved creations.</p><p>Powered by Indian Servers &amp; AIMER Society.</p><a href="/explore" className="button primary">Open the library <ArrowRight size={15}/></a></section></>
  else if(url.pathname==='/')content=<Home ready={ready} recent={recent} completed={completed} creations={creations}/>
  else content=<div className="empty panel"><CircleHelp size={28}/><h1>Experiment or page not found</h1><a className="button" href="/explore">Explore the library <ArrowRight size={16}/></a></div>
  return <div className={'app '+(selected==='/planetary'||url.searchParams.get('studio')==='planetary'?'planetary-shell ':'')+(isCurveStudio(selected.slice(1))?'curve-shell ':'')+(selected==='/fractals'?'fractal-shell ':'')+(selected==='/number-theory'?'number-shell ':'')+(selected==='/waves'?'waves-shell ':'')+(selected==='/symmetry'?'symmetry-shell ':'')+(selected==='/chaos'?'chaos-shell ':'')+(selected==='/geometry-3d'?'geometry-shell ':'')+(selected==='/nature'?'nature-shell ':'')+(url.pathname==='/explore'?'explore-shell ':'')+(url.pathname==='/'?'home-shell ':'')+(compact?'compact ':'')+(pref.reduced?'reduced-motion':'')}>
    {drawer&&<button className="nav-scrim" onClick={closeNavigation} tabIndex={-1} aria-label="Dismiss navigation"/>}
    <aside id="app-sidebar" className={'sidebar '+(drawer?'opened':'')}>
      <a className="brand" href="/" aria-label="MATHVERSE home"><InfinityMark/><span>MATHVERSE</span><small>{url.pathname==='/'?'Mathematics Art & Visualization':'The Hidden Beauty of Mathematics'}</small></a>
      <button ref={drawerClose} type="button" className="icon-button close-navigation" aria-label="Close navigation" onClick={closeNavigation}><X size={18}/></button>
      <MainNavigation key={url.pathname} pathname={url.pathname} experiment={experiment} compact={compact&&!drawer} drawerOpen={drawer} expand={()=>setCompact(false)}/>
      {(selected==='/planetary'||url.searchParams.get('studio')==='planetary')&&<PlanetaryBanner sidebar/>}<div className="sidebar-decoration" aria-hidden="true"><div/><div/><div/><div/><div/></div>
      <button className="collapse-nav" title={compact?'Expand sidebar':'Collapse sidebar'} aria-label={compact?'Expand sidebar':'Collapse sidebar'} onClick={()=>setCompact(!compact)}>{compact?<PanelLeftOpen size={17}/>:<PanelLeftClose size={17}/>}<span>Collapse sidebar</span></button>
    </aside>
    <div className="shell">
      <header className="topbar">
        <button ref={navigationTrigger} className="icon-button menu-button" aria-label="Open navigation" aria-controls="app-sidebar" aria-expanded={drawer} onClick={()=>setDrawer(true)}><Menu size={20}/></button>
        <button className="global-search" aria-label="Search Mathverse" onClick={()=>{setQ('');setSearch(true)}}><Search size={19}/><span>{url.pathname==='/'?'Search explorations, concepts, formulas, or creations…':'Search Mathverse'}</span><kbd>Ctrl K</kbd></button>
        <div className="top-actions">{update&&<button className="button small" onClick={()=>update.postMessage('activate-update')}>Update available</button>}<a href="/favorites" title="Favorites" className="round"><Heart size={17}/></a><a href="/settings" title="Settings" className="round"><Settings2 size={18}/></a></div>
      </header>
      <main id="main-content">{url.pathname==='/planetary'&&<CosmicLaunch/>}{content}</main>
      <footer><a href="/"><InfinityMark/><strong>MATHVERSE</strong></a><span className="footer-caption">Mathematics Art &amp; Visualization</span><span className="credit">Powered by <strong>Indian Servers &amp; AIMER Society</strong></span></footer>
    </div>
    <nav className="bottom-nav" aria-label="Mobile shortcuts">{mobileLinks.map(({name,href,icon:Icon})=><a href={href} key={href} aria-current={url.pathname===href?'page':undefined}><Icon size={19} aria-hidden="true"/><span>{name}</span></a>)}</nav>
    {search&&<div className="modal-backdrop" onClick={()=>setSearch(false)}><div className="modal panel search-modal" role="dialog" aria-label="Search MATHVERSE" aria-modal="true" onClick={ev=>ev.stopPropagation()}><div className="search-entry"><Search size={21}/><input autoFocus value={q} onChange={ev=>setQ(ev.target.value)} onKeyDown={ev=>{if(ev.key==='Enter')document.querySelector<HTMLElement>('.search-modal .compact-experiment,.search-modal .search-command')?.click()}} placeholder="Search experiments or creations" aria-label="Search MATHVERSE"/><button className="icon-button" title="Close search" onClick={()=>setSearch(false)}><X size={19}/></button></div>
      {matching.map(item=><CompactExperiment key={item.slug} e={item}/>)}{q.trim()&&creations.filter(c=>c.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0,4).map(c=><a key={c.id} className="compact-experiment" href={experimentURL(bySlug[c.slug])+'?edit='+c.id}><Folder size={20}/><span><strong>{c.name}</strong><small>Creation</small></span><ChevronRight size={16}/></a>)}
            {availableCommands.length>0&&<div className="command-results"><div className="eyebrow">COMMANDS</div>{availableCommands.map(cmd=>cmd.url?<a className="search-command" key={cmd.name} href={cmd.url}>{cmd.name}<ArrowRight size={14}/></a>:<button className="search-command" key={cmd.name} onClick={()=>{window.dispatchEvent(new CustomEvent('mathverse-command',{detail:cmd.action}));setSearch(false)}}>{cmd.name}<ArrowRight size={14}/></button>)}</div>}
      <a className="text-link" href={'/explore?q='+encodeURIComponent(q)}>Search the entire library <ArrowRight size={15}/></a></div></div>}
    <div className={'toast '+(toast?'visible':'')} role="status">{toast}</div>
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)










