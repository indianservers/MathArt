import {Box,Boxes,Compass,Grid2X2,Layers3,Move,Network,Rotate3D,ScanLine} from 'lucide-react'
import {experimentPath,experiments,type Experiment,type Params} from '../registry.ts'
import {Preview} from '../visual.tsx'

export const geometryModels=experiments.filter(model=>model.category.slug==='geometry-3d')
const topics=[
  {label:'Surfaces',slug:'gyroid',icon:Grid2X2},
  {label:'Manifolds',slug:'klein-bottle',icon:Layers3},
  {label:'Higher Dimensions',slug:'tesseract',icon:Boxes},
  {label:'Transformations',slug:'platonic-solids',icon:Move},
  {label:'Topology',slug:'torus-knot',icon:Network},
  {label:'Parametric Curves',slug:'lissajous-3d',icon:Rotate3D},
]

export function GeometryTopics({active}:{active?:Experiment}){
  return <nav className="geometry-topics" aria-label="Geometry topics">
    <a className="geometry-home" href="/geometry-3d"><Box size={16}/> 3D Geometry Lab</a>
    {topics.map(({slug,label,icon:Icon})=>{
      const model=geometryModels.find(experiment=>experiment.slug===slug)!
      return <a key={slug} href={experimentPath(model)} aria-current={model===active?'page':undefined} className={model===active?'selected':undefined}><Icon size={16}/>{label}</a>
    })}
  </nav>
}

export function GeometryLibrary({active}:{active:Experiment}){
  return <section className="panel geometry-library" aria-label="3D model explorations">
    <div className="section-heading"><h2><Box size={19}/> Preset Explorations</h2><a className="button small" href="/geometry-3d">View all models</a></div>
    <div className="geometry-library-cards">{geometryModels.map(model=><a key={model.slug} href={experimentPath(model)} className={model===active?'selected':undefined} aria-current={model===active?'page':undefined}>
      <Preview experiment={model}/><strong>{model.name}</strong>
    </a>)}</div>
  </section>
}

const cameraViews=[
  {label:'Front',yaw:270,pitch:0},
  {label:'Top',yaw:0,pitch:89},
  {label:'Right',yaw:0,pitch:0},
  {label:'Isometric',yaw:45,pitch:35.264},
]
export function GeometryCamera({p,change,resetRotation}:{p:Params;change:(value:Params)=>void;resetRotation:()=>void}){
  const camera=(patch:Params)=>change({...p,...patch})
  return <section className="panel geometry-camera" aria-label="Camera and rotation">
    <div className="geometry-camera-presets">
      <strong><Compass size={16}/> Camera</strong>
      <div role="group" aria-label="Camera projection">
        <button type="button" className="button small" aria-pressed={p.projection===0} onClick={()=>camera({projection:0})}><Box size={14}/> Perspective</button>
        <button type="button" className="button small" aria-pressed={p.projection===1} onClick={()=>camera({projection:1})}><ScanLine size={14}/> Orthographic</button>
      </div>
      <div role="group" aria-label="Camera presets">
        {cameraViews.map(({label,yaw,pitch})=><button key={label} type="button" className="button small" aria-pressed={p.projection===1&&p.yaw===yaw&&p.pitch===pitch&&!p.roll} onClick={()=>camera({projection:1,yaw,pitch,roll:0})}>{label}</button>)}
      </div>
    </div>
    <div className="geometry-rotation">
      <strong><Rotate3D size={16}/> Rotation</strong>
      <div>{([
        {key:'yaw',label:'Yaw',min:0,max:360},
        {key:'pitch',label:'Elevation',min:-89,max:89},
        {key:'roll',label:'Roll',min:-180,max:180},
      ] as const).map(({key,label,min,max})=><label key={key}>
        <span>{label}</span><input aria-label={'Camera '+label.toLowerCase()} type="range" min={min} max={max} step="1" value={p[key]??0}
          style={{'--range-fill':100*((p[key]??0)-min)/(max-min)+'%'} as React.CSSProperties} onChange={event=>camera({[key]:+event.target.value})}/>
        <output>{(p[key]??0).toFixed(1)}°</output>
      </label>)}</div>
      <button type="button" className="icon-button" title="Reset camera rotation" aria-label="Reset camera rotation" onClick={resetRotation}><Rotate3D size={16}/></button>
    </div>
  </section>
}

export function GeometryEmblem(){return <div className="geometry-emblem"><Box size={30}/></div>}

export function GeometryCompanions({active}:{active:Experiment}){
  const featured=['mobius-strip','torus-knot','platonic-solids','tesseract','gyroid']
  return <div className="geometry-companions" aria-label="Other 3D models">{featured.filter(slug=>slug!==active.slug).slice(0,4).map(slug=>{
    const model=geometryModels.find(experiment=>experiment.slug===slug)!
    return <a key={slug} href={experimentPath(model)} aria-label={'Explore '+model.name+' preview'}>
      <Preview experiment={model} transparent/><span>{model.name}</span>
    </a>
  })}</div>
}
