import {useState} from 'react'
import {ArrowDownToLine,ArrowRight,AudioWaveform,BookOpen,Bookmark,Box,ChartNoAxesColumn,ChevronRight,Flame,Flower2,GraduationCap,Hash,Hexagon,Infinity as InfinityIcon,Orbit,Play,Sparkles,Star,Triangle,Zap} from 'lucide-react'
import {bySlug,experimentPath,experiments,groups} from './registry.ts'
import {readLocal,type Creation} from './storage.ts'
import type {SavedArtwork} from './phase3/art-studio.tsx'
import {Formula,HeroArt,Preview,planetaryPreviews} from './visual.tsx'
import {CosmicLaunch} from './cosmic-motion/launch.tsx'

const topics=[
 {slug:'planetary',label:'Planetary Geometry',Icon:Orbit,color:'#a33dea'},
 {slug:'curves',label:'Curves & Roses',Icon:Flower2,color:'#de37a4'},
 {slug:'fractals',label:'Fractals',Icon:Triangle,color:'#5335d9'},
 {slug:'number-theory',label:'Number Theory',Icon:Hash,color:'#d97332'},
 {slug:'waves',label:'Waves',Icon:AudioWaveform,color:'#3452dd'},
 {slug:'symmetry',label:'Symmetry',Icon:Hexagon,color:'#008b9d'},
 {slug:'chaos',label:'Chaos',Icon:Orbit,color:'#d9397e'},
 {slug:'geometry-3d',label:'3D Geometry',Icon:Box,color:'#8541d9'},
]
const features=['epitrochoid','venus-rose','julia','lorenz']
const learning=[
 {title:'The Mandelbrot Set',slug:'mandelbrot'},
 {title:'Rose Curves & Polar Graphs',slug:'rose-curves'},
 {title:'Mathematics of Orbits',slug:'venus-rose'},
]
const patterns=[
 {slug:'rose-curves',title:'k = 5 Rose'},
 {slug:'julia',title:'Julia Set'},
 {slug:'lorenz',title:'Lorenz Attractor'},
]
const launch=[
 {href:'/formula-lab',name:'Graph Plotter',Icon:AudioWaveform},
 {href:'/geometry-3d',name:'3D Grapher',Icon:Box},
 {href:'/fractals',name:'Fractal Lab',Icon:Orbit},
 {href:'/curves',name:'Curve Studio',Icon:Flower2},
 {href:'/chaos',name:'Chaos Explorer',Icon:Sparkles},
]
const rose={label:'Five-petal rose',params:{k:5},palette:'Aurora',thickness:2.5}

function Heading({Icon,title,href,label='View All'}:{Icon:typeof Star;title:string;href?:string;label?:string}){
 return <div className="section-heading"><h2><Icon/>{title}</h2>{href&&<a className="text-link" href={href} aria-label={label+' · '+title}>{label} <ArrowRight size={14}/></a>}</div>
}

export function Home({ready,recent,completed,creations}:{ready:boolean;recent:string[];completed:string[];creations:Creation[]}){
 const [selection,setSelection]=useState(0)
 const feature=bySlug[features[selection]]
 const saved=[
  ...creations.filter(item=>bySlug[item.slug]).map(item=>({
   ...item,href:experimentPath(bySlug[item.slug])+'?edit='+encodeURIComponent(item.id),
  })),
  ...readLocal<SavedArtwork[]>('art-gallery',[]).map(item=>({
   id:'art-'+item.id,name:item.project.name,thumb:item.thumb,updated:item.updated,href:'/art-studio?edit='+encodeURIComponent(item.id),
  })),
 ].sort((a,b)=>b.updated-a.updated)
 return <>
  <section className="hero panel">
   <div className="hero-illustration" aria-hidden="true">
    <HeroArt/>
    <Preview className="home-hero-fractal" experiment={bySlug.julia} variant={{label:'Spiral detail',params:{cx:-.745,cy:.113,iterations:125},palette:'Electric',thickness:1}}/>
    <span className="floating-equation eq-rose">r = a cos(kθ)</span><span className="floating-equation eq-fractal">z<sub>n+1</sub> = z<sub>n</sub>² + c</span>
    <span className="floating-equation eq-sphere">x² + y² + z² = 1</span><span className="floating-equation eq-wave">y = sin(nx)</span>
   </div>
   <div className="hero-copy">
    <h1>MATH<span>VERSE</span></h1>
    <h2>Explore. Experiment. Create. Discover.</h2>
    <p>An interactive mathematics art and visualization platform where equations become art, concepts become experiences, and mathematics comes to life.</p>
    <div className="actions hero-actions">
     <a className="button primary" href="/explore"><Play size={16} fill="currentColor"/> Start Exploring <ArrowRight size={16}/></a>
     <a className="button" href="/art-studio"><Sparkles size={18}/> Create Visualization</a>
    </div>
    <div className="hero-metrics">
     <div><Box size={25}/><span><strong>{experiments.length}</strong><small>Interactive<br/>Explorations</small></span></div>
     <div><Zap size={24}/><span>{ready?'Offline ready':'Works offline'}</span></div>
     <a href="/learn"><GraduationCap size={25}/><span>Learn<br/>by Doing</span></a>
     <div><InfinityIcon size={27}/><span>Math<br/>× Art</span></div>
    </div>
   </div>
  </section>

  <nav className="categories home-topics" aria-label="Explore by topic">
   {topics.map(({slug,label,Icon,color})=><a key={slug} className={'category home-topic-'+slug} href={'/'+slug}>
    <span className="category-icon" style={{color}}><Icon size={27}/></span><span>{label}</span><ChevronRight size={16} className="category-chevron"/>
   </a>)}
  </nav>

  <CosmicLaunch/>
  <div className="home-grid">
   <section className="home-feature">
    <Heading Icon={Star} title="Featured Explorations" href="/explore"/>
    <div className="feature panel">
     <a className="feature-preview card-art" href={experimentPath(feature)} aria-label={'Open '+feature.name}>
      <Preview key={feature.slug} experiment={feature} variant={planetaryPreviews[feature.slug]??(feature.slug==='epitrochoid'?{label:'Orbital spirograph',params:{R:5,r:1,d:6},palette:'Aurora',thickness:2.7}:undefined)}/>
      <span className="card-play"><Play size={16} fill="currentColor"/></span>
     </a>
     <div className="feature-copy" aria-live="polite">
      <div className="pills"><span className="pill">Featured</span><span className="pill chill">Interactive</span></div>
      <a href={experimentPath(feature)}><h3>{feature.slug==='epitrochoid'?'Orbital Spirograph':feature.name}</h3></a>
      <p>{feature.description}</p><Formula value={feature.formula}/>
     </div>
     <div className="feature-dots" role="group" aria-label="Featured experiment picker">
      {features.map((slug,i)=><button key={slug} type="button" aria-label={i===0?'Orbital Spirograph':bySlug[slug].name} aria-pressed={i===selection} onClick={()=>setSelection(i)}/>)}
     </div>
    </div>
   </section>
   <section>
    <Heading Icon={BookOpen} title="Continue Learning" href="/learn"/>
    <div className="continue-panel panel">
     {learning.map(({title,slug})=>{
      const item=bySlug[slug],lessons=experiments.filter(e=>e.category===item.category)
      const done=lessons.filter(e=>completed.includes(e.slug)).length
      const next=recent.map(key=>bySlug[key]).find(e=>e?.category===item.category&&!completed.includes(e.slug))??[item,...lessons].find(e=>!completed.includes(e.slug))??item
      return <a key={slug} className="compact-experiment home-lesson" href={experimentPath(next)+'?lesson=1'}>
       <Preview experiment={item} variant={planetaryPreviews[slug]??(slug==='rose-curves'?rose:undefined)}/>
       <span><strong>{title}</strong><span className="home-lesson-progress"><progress aria-label={title+' progress'} value={done} max={lessons.length}/><small>{Math.round(done/lessons.length*100)}%</small></span></span>
       <span className="compact-play"><Play size={12} fill="currentColor"/></span>
      </a>
     })}
    </div>
   </section>
   <section>
    <Heading Icon={Flame} title="Patterns to Discover" href="/explore"/>
    <div className="pattern-panel panel">{patterns.map(({slug,title})=>{
     const item=bySlug[slug]
     return <a key={slug} href={experimentPath(item)}><Preview experiment={item} variant={slug==='rose-curves'?rose:undefined}/><strong>{title}</strong><small>{item.category.short}</small></a>
    })}</div>
   </section>
   <section className="panel quick-panel home-quick">
    <Heading Icon={Zap} title="Quick Launch"/>
    <p>Open a tool and start creating instantly.</p>
    <div className="launch-grid">{launch.map(({href,name,Icon},i)=><a key={href} className={'home-launch-'+i} href={href}><Icon size={24}/>{name}</a>)}</div>
   </section>
   <section className="panel quick-panel home-saved">
    <Heading Icon={Bookmark} title="Saved Creations" href="/gallery" label="View Gallery"/>
    {saved.length?<div className="recent-strip">{saved.slice(0,saved.length>5?4:5).map(item=><a key={item.id} href={item.href} title={item.name} aria-label={'Edit '+item.name}><img src={item.thumb} alt=""/></a>)}{saved.length>5&&<a className="home-more-saved" href="/gallery" aria-label={'View '+(saved.length-4)+' more creations'}><img src={saved[4].thumb} alt=""/><strong>+{saved.length-4}</strong></a>}</div>:
     <div className="home-empty-saved"><Bookmark size={23}/><span>Save a visualization to find it here.</span><a href="/art-studio" className="text-link">Start creating <ArrowRight size={14}/></a></div>}
   </section>
   <section className="panel quick-panel home-glance">
    <Heading Icon={ChartNoAxesColumn} title="At a Glance"/>
    <div className="home-stat-grid">
     <a href="/explore"><Box size={23}/><span><strong>{experiments.length}</strong><small>Interactive Explorations</small></span></a>
     <a href="/learn"><GraduationCap size={24}/><span><strong>{groups.length}</strong><small>Learning Paths</small></span></a>
     <a href="/settings"><ArrowDownToLine size={23}/><span><strong>Offline</strong><small>{ready?'Ready':'Setup'}</small></span></a>
    </div>
   </section>
  </div>
 </>
}
