import {CosmicLaunch} from './cosmic-motion/launch.tsx'
import {useLayoutEffect,useRef,useState} from 'react'
import {ArrowRight,AudioWaveform,BookOpen,Bookmark,Box,ChevronRight,Clock3,Flower2,GraduationCap,Grid2X2,Hash,Heart,Hexagon,Layers3,Leaf,List,Orbit,Play,Search,Sparkles,Star,Triangle,Zap} from 'lucide-react'
import {bySlug,experimentPath,experiments,groups,type Experiment} from './registry.ts'
import {relevance} from './phase3/search.ts'
import {supportsAudio} from './phase2/audio.tsx'
import {readLocal,writeLocal} from './storage.ts'
import {Formula,HeroArt,Preview,planetaryPreviews} from './visual.tsx'

type Shelf='all'|'picks'|'bookmarks'|'recent'
type Filters={q:string;topic:string;difficulty:string;dimension:string;sort:string;audio:boolean;shelf:Shelf;collection:string;limit:number}
type Shared={favorites:string[];recent:string[];completed:string[];toggle:(slug:string)=>void}
const pageSize=8
const defaults:Filters={q:'',topic:'',difficulty:'',dimension:'',sort:'featured',audio:false,shelf:'all',collection:'',limit:pageSize}

const topics=[Orbit,Flower2,Sparkles,Triangle,Leaf,Hash,AudioWaveform,Hexagon,Orbit,Box]
const picks=['rose-curves','mandelbrot','lorenz','regular-tiling','venus-rose','torus-knot','hypotrochoid','phyllotaxis']
const collectionCards=[
 {id:'roses',title:'The Beauty of Roses',detail:'Polar curves, petals, and floral symmetry.',slugs:['rose-curves','maurer-rose','butterfly-curve','cardioid']},
 {id:'fractals',title:'Fractals Everywhere',detail:'Mandelbrot, Julia sets, and recursive forms.',slugs:['julia','mandelbrot','sierpinski','koch','fractal-tree','barnsley-fern','dragon-curve','mandelbulb']},
 {id:'chaos',title:'Chaos & Attractors',detail:'Strange attractors and nonlinear dynamics.',slugs:['lorenz','rossler','clifford','double-pendulum','logistic-map','chaos-game','game-of-life','langtons-ant']},
 {id:'tiling',title:'Tessellations & Tilings',detail:'Periodic tilings and aperiodic patterns.',slugs:['regular-tiling','penrose','voronoi','delaunay','islamic-geometry','hyperbolic-tiling','truchet']},
 {id:'planetary',title:'Orbital Geometry',detail:'Follow planets, resonances, and orbital stitches.',slugs:['venus-rose','earth-moon-stitching','planetary-stitching','planetary-mandala','orbital-resonance']},
 {id:'sound',title:'Mathematics of Sound',detail:'Explore waveforms, interference, and harmonics.',slugs:['chladni','cymatics','interference','fourier-series','standing-waves','beat-frequency']},
 {id:'nature',title:'Patterns in Nature',detail:'Grow organic spirals and cellular forms.',slugs:['phyllotaxis','fibonacci','pinecone','seashell','turing-patterns']},
 {id:'geometry',title:'Surfaces & Knots',detail:'Rotate curved surfaces and higher-dimensional forms.',slugs:['torus-knot','mobius-strip','gyroid','tesseract','platonic-solids']},
]
const paths=[
 {title:'The Geometry of Curves',topic:'curves'},
 {title:'Fractals from the Basics',topic:'fractals'},
 {title:'Chaos & Dynamical Systems',topic:'chaos'},
 {title:'Symmetry & Tessellations',topic:'symmetry'},
]

function ExploreHero(){
 const metrics=[{Icon:Box,value:experiments.length,label:'Interactive experiments'},{Icon:Layers3,value:collectionCards.length,label:'Curated collections'},{Icon:GraduationCap,value:groups.length,label:'Studio learning paths'},{Icon:Bookmark,value:experiments.reduce((sum,e)=>sum+e.presets.length,0),label:'Included presets'}]
 return <header className="panel explore-hero">
  <div className="explore-hero-art" aria-hidden="true">
   <HeroArt/>
   <div className="explore-art-fractal"><Preview experiment={bySlug.julia} variant={{label:'Spiral detail',params:{cx:-.745,cy:.113,iterations:125},palette:'Electric',thickness:1}}/></div>
   <div className="explore-art-attractor"><Preview experiment={bySlug.lorenz} transparent/></div>
   <span className="explore-equation rose">r = a cos(kθ)</span><span className="explore-equation fractal">zₙ₊₁ = zₙ² + c</span>
  </div>
  <div className="explore-hero-copy">
   <h1>Explore <em>Mathematical Beauty</em></h1>
   <p>Discover interactive experiments, equations, and visualizations. Follow a curve, zoom into a fractal, or see how simple rules create complex patterns.</p>
   <div className="actions">
    <a className="button primary" href="#library"><Play size={15} fill="currentColor"/> Browse Library <ArrowRight size={15}/></a>
    <a className="button" href="/art-studio"><Sparkles size={16}/> Create Exploration</a>
    <a className="button" href="/learn"><BookOpen size={16}/> Learn by Topic</a>
   </div>
   <div className="explore-metrics">{metrics.map(({Icon,value,label})=><div key={label}><Icon size={22}/><span><strong>{value}</strong><small>{label}</small></span></div>)}</div>
  </div>
 </header>
}

function ExploreCard({e,favorite,bookmark,onFavorite,onBookmark}:{e:Experiment;favorite:boolean;bookmark:boolean;onFavorite:()=>void;onBookmark:()=>void}){
 const href=experimentPath(e)
 return <article className="panel experiment-card explore-card">
  <a className="card-art" href={href} aria-label={'Open '+e.name}>
   <Preview experiment={e} variant={planetaryPreviews[e.slug]}/>
   <span className="card-play"><Play size={12} fill="currentColor"/></span>
  </a>
  <div className="explore-card-copy">
   <span className="pill">{e.category.short}</span>
   <a href={href}><h3>{e.name}</h3></a>
   <p>{e.description}</p>
   <Formula value={e.formula}/>
  </div>
  <div className="explore-card-footer">
   <span>{e.dimension}D <i/> {e.difficulty}</span>
   <button type="button" className="icon-button" aria-pressed={bookmark} aria-label={(bookmark?'Remove bookmark: ':'Bookmark ')+e.name} onClick={onBookmark}><Bookmark size={15} fill={bookmark?'currentColor':'none'}/></button>
   <button type="button" className="icon-button" aria-pressed={favorite} aria-label={(favorite?'Remove favorite: ':'Add favorite: ')+e.name} onClick={onFavorite}><Heart size={15} fill={favorite?'currentColor':'none'}/></button>
  </div>
 </article>
}

export function Explore({shared,query}:{shared:Shared;query:URLSearchParams}){
 const restored=useRef<Partial<Filters>|undefined>(history.state?.exploreDiscovery).current
 const [filter,setFilter]=useState<Filters>(()=>({...defaults,q:query.get('q')??'',topic:query.get('category')??'',sort:query.get('sort')??defaults.sort,...restored}))
 const [list,setList]=useState(()=>readLocal('libraryList',false))
 const [bookmarks,setBookmarks]=useState<string[]>(()=>readLocal('explore-bookmarks',[]))
 const [showCollections,setShowCollections]=useState(false)
 const searchRef=useRef<HTMLInputElement>(null)
 const {q,topic,difficulty,dimension,sort,audio,shelf,collection,limit}=filter
 const activeCollection=collectionCards.find(item=>item.id===collection)
 useLayoutEffect(()=>{
  history.replaceState({...history.state,exploreDiscovery:filter},'')
 },[filter])
 const update=(patch:Partial<Filters>)=>setFilter(old=>({...old,limit:pageSize,...patch}))
 const focusLibrary=()=>requestAnimationFrame(()=>document.getElementById('library')?.scrollIntoView({block:'start'}))
 const chooseTopic=(slug:string)=>update({topic:slug,shelf:'all',collection:''})
 const openShelf=(next:Shelf)=>{update({...defaults,shelf:next});focusLibrary()}
 const selectCollection=(id:string)=>{update({...defaults,collection:id});focusLibrary()}
 const toggleBookmark=(slug:string)=>{
  const next=bookmarks.includes(slug)?bookmarks.filter(item=>item!==slug):[...bookmarks,slug]
  setBookmarks(next);writeLocal('explore-bookmarks',next)
 }
 const setLayout=(value:boolean)=>{setList(value);writeLocal('libraryList',value)}
 const recentRank=new Map(shared.recent.map((slug,index)=>[slug,index]))
 const featuredRank=new Map(picks.map((slug,index)=>[slug,index]))
 const result=experiments.filter(e=>
  (!topic||e.category.slug===topic)&&(!activeCollection||activeCollection.slugs.includes(e.slug))
  &&(!difficulty||e.difficulty===difficulty)&&(!dimension||e.dimension===+dimension)
  &&(!audio||supportsAudio(e.id))&&(!q.trim()||relevance(e,q)>0)
  &&(shelf!=='picks'||featuredRank.has(e.slug))
  &&(shelf!=='bookmarks'||bookmarks.includes(e.slug))
  &&(shelf!=='recent'||recentRank.has(e.slug))
 ).sort((a,b)=>{
  if(sort==='name')return a.name.localeCompare(b.name)
  if(sort==='category')return a.id-b.id
  if(sort==='recent'||shelf==='recent')return (recentRank.get(a.slug)??Infinity)-(recentRank.get(b.slug)??Infinity)||a.id-b.id
  if(q.trim()){const comparison=relevance(b,q)-relevance(a,q);if(comparison)return comparison}
  return (featuredRank.get(a.slug)??Infinity)-(featuredRank.get(b.slug)??Infinity)||a.id-b.id
 })
 const recentTopic=bySlug[shared.recent[0]]?.category
 const recommended=[...new Set([
  ...experiments.filter(e=>e.category===recentTopic&&!recentRank.has(e.slug)).map(e=>e.slug),
  'maurer-rose','julia','lorenz',
 ])].slice(0,3).map(slug=>bySlug[slug])
 const collections=showCollections?collectionCards:collectionCards.slice(0,4)
 return <>
  <ExploreHero/>
  <CosmicLaunch/>
  <nav className="explore-topics" aria-label="Explore topics">
   <button type="button" aria-pressed={!topic&&shelf==='all'&&!collection} onClick={()=>chooseTopic('')}><Grid2X2 size={16}/> All Topics</button>
   {groups.map((group,index)=>{
    const Icon=topics[index]
    return <button key={group.slug} type="button" aria-pressed={topic===group.slug} onClick={()=>chooseTopic(group.slug)}><Icon size={17} style={{color:group.color}}/>{group.short}</button>
   })}
  </nav>
  <div className="explore-layout">
   <div className="explore-content">
    <section className="explore-featured" aria-labelledby="explore-collections">
     <div className="section-heading"><h2 id="explore-collections"><Star size={20}/> Featured Collections</h2><button className="text-link" aria-expanded={showCollections} onClick={()=>setShowCollections(open=>!open)}>{showCollections?'Show featured collections':'View all collections'} <ArrowRight size={14}/></button></div>
     <div className="explore-collection-grid">{collections.map(item=>{
      const sample=bySlug[item.slugs[0]]
      return <button type="button" key={item.id} className="panel explore-collection" onClick={()=>selectCollection(item.id)} aria-pressed={collection===item.id}>
       <Preview experiment={sample}/><span className="explore-collection-copy"><span className="pill">Collection</span><strong>{item.title}</strong><small>{item.detail}</small></span><ChevronRight size={15}/>
      </button>
     })}</div>
    </section>
    <section className="explore-library" id="library" aria-labelledby="explore-results">
     <div className="section-heading"><h2 id="explore-results"><Box size={19}/> {activeCollection?.title??(shelf==='picks'?'Editor’s Picks':shelf==='bookmarks'?'Bookmarked Experiments':shelf==='recent'?'Recently Viewed':'Mathematical Explorations')}</h2>
      <span aria-live="polite">{result.length} {result.length===1?'experiment':'experiments'}</span>
     </div>
     <div className="panel explore-filters">
      <label className="filter-search"><Search size={16}/><input ref={searchRef} aria-label="Filter experiments" placeholder="Find an experiment…" value={q} onChange={event=>update({q:event.target.value})}/></label>
      <select aria-label="Sort" value={sort} onChange={event=>update({sort:event.target.value})}><option value="featured">Featured</option><option value="recent">Recently viewed</option><option value="name">Alphabetical</option><option value="category">By studio</option></select>
      <select aria-label="Dimension" value={dimension} onChange={event=>update({dimension:event.target.value})}><option value="">2D and 3D</option><option value="2">2D</option><option value="3">3D</option></select>
      <select aria-label="Difficulty" value={difficulty} onChange={event=>update({difficulty:event.target.value})}><option value="">All levels</option>{['Beginner','Intermediate','Advanced'].map(level=><option key={level}>{level}</option>)}</select>
      <label className="explore-audio"><input type="checkbox" checked={audio} onChange={event=>update({audio:event.target.checked})}/> Audio only</label>
      <div className="view-toggle"><button type="button" aria-label="Grid view" aria-pressed={!list} className={!list?'selected':''} onClick={()=>setLayout(false)}><Grid2X2 size={16}/></button><button type="button" aria-label="List view" aria-pressed={list} className={list?'selected':''} onClick={()=>setLayout(true)}><List size={16}/></button></div>
      {(shelf!=='all'||activeCollection)&&<button type="button" className="button small explore-clear-shelf" onClick={()=>{update(defaults);searchRef.current?.focus()}}>Show all experiments</button>}
     </div>
     {result.length?<><div className={'explore-grid'+(list?' list':'')}>{result.slice(0,limit).map(e=><ExploreCard key={e.slug} e={e}
      favorite={shared.favorites.includes(e.slug)} bookmark={bookmarks.includes(e.slug)} onFavorite={()=>shared.toggle(e.slug)} onBookmark={()=>toggleBookmark(e.slug)}/>)}</div>
      {limit<result.length&&<button className="button explore-load" onClick={()=>update({limit:limit+pageSize})}>Show more experiments <ArrowRight size={15}/></button>}</>
      :<div className="panel empty explore-empty"><h3>{shelf==='bookmarks'?'No matching bookmarks':shelf==='recent'?'No recent experiments':'No matching experiments'}</h3><button className="button" onClick={()=>{update(defaults);searchRef.current?.focus()}}>Clear filters</button></div>}
    </section>
   </div>
   <aside className="explore-rail" aria-label="More ways to explore">
    <section className="panel explore-rail-panel"><div className="section-heading"><h2><Sparkles size={17}/> Recommended for You</h2></div>
     {recommended.map(e=><a className="explore-recommendation" key={e.slug} href={experimentPath(e)}>
      <Preview experiment={e}/><span><strong>{e.name}</strong><small>{e.category.short} · {e.difficulty}</small></span><Play size={13}/>
     </a>)}
    </section>
    <section className="panel explore-rail-panel"><div className="section-heading"><h2><BookOpen size={17}/> Curated Learning Paths</h2><a className="text-link" href="/learn">View all</a></div>
     {paths.map(path=>{
      const lessons=experiments.filter(e=>e.category.slug===path.topic)
      const completed=lessons.filter(e=>shared.completed.includes(e.slug)).length
      const next=lessons.find(e=>!shared.completed.includes(e.slug))??lessons[0]
      return <a key={path.topic} className="explore-learning-path" href={experimentPath(next)+'?lesson=1'}>
       <BookOpen size={17}/><span><strong>{path.title}</strong><small>{lessons.length} lessons · {completed} complete</small></span>
       <span className="explore-progress" style={{'--progress':completed/lessons.length*100+'%'} as React.CSSProperties}>{Math.round(completed/lessons.length*100)}%</span>
      </a>
     })}
    </section>
    <section className="panel explore-rail-panel"><div className="section-heading"><h2><Zap size={17}/> Explore More</h2></div>
     <button className="explore-rail-action" onClick={()=>openShelf('picks')}><Star size={16}/> Editor’s Picks <ChevronRight size={15}/></button>
     <button className="explore-rail-action" onClick={()=>openShelf('bookmarks')}><Bookmark size={16}/> Bookmarked <ChevronRight size={15}/></button>
     <a className="explore-rail-action" href="/favorites"><Heart size={16}/> Favorites <ChevronRight size={15}/></a>
     <button className="explore-rail-action" onClick={()=>openShelf('recent')}><Clock3 size={16}/> Recently Viewed <ChevronRight size={15}/></button>
    </section>
   </aside>
  </div>
 </>
}
