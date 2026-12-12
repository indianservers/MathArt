import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {Pause,Play,RotateCcw} from 'lucide-react'
import {planets,periods,radii,venusConjunctionYears} from './registry.ts'
import {orbitalPosition,TAU,type Point} from './math.ts'
import {cosmicLink,type SharedCosmicView} from './cosmic-share.ts'
import {createPortal} from 'react-dom'
import {drawOrbitLabels} from './orbit-labels.ts'

export type CosmicFrame='sun'|'milky-way'|'local-group'
type SpacePoint=[number,number,number]
type CameraMode='top'|'side'|'3d'
type Camera={mode:CameraMode;yaw:number;pitch:number}
export const cosmicFrames:CosmicFrame[]=['sun','milky-way','local-group']
export const cosmicFrameNames:Record<CosmicFrame,string>={sun:'Sun','milky-way':'Milky Way','local-group':'Local Group'}
const galacticOrbitYears=230
const million=1e6
const galacticPeriod=galacticOrbitYears*million
const groupSpan=1000*million
const solarSpan=8
type Trail='recent'|'full'|'off'
type MotionLayers={paths:boolean;planets:boolean;arrows:boolean;trail:Trail}
const defaultLayers:MotionLayers={paths:true,planets:true,arrows:false,trail:'full'}
type SharedClock={years:number;setYears:(years:number)=>void}
type ObjectMark={name:string;point:Point}
type Scenario='approach'|'wide'
type VisualOptions={selected?:string;spinAngle?:number;scenario?:Scenario;showLabels?:boolean}
export const formatCosmicTime=(years:number)=>years>=10000
  ?(years/million).toLocaleString('en-US',{maximumFractionDigits:4})+' million years'
  :years.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' Earth years'
const planetColors=['#b5a99d','#eec890','#7fbcff','#f59175','#e7b793','#f0d889','#88e0e2','#809fff']
const galaxies=[
  {name:'Milky Way',color:'#a896ff',origin:[-.65,.33,.08],travel:[.32,-.21,-.03]},
  {name:'Andromeda',color:'#f8b8de',origin:[.62,-.24,.23],travel:[-.31,.18,-.09]},
  {name:'Triangulum',color:'#7ce0e4',origin:[.7,.57,-.25],travel:[-.18,-.17,.07]},
] as const
const origin:SpacePoint=[0,0,0]
const topCamera:Camera={mode:'top',yaw:0,pitch:0}
const orbitStart=-Math.PI*.22
const solarPoint=(t:number):SpacePoint=>[Math.cos(orbitStart+t*TAU),Math.sin(orbitStart+t*TAU),0]
function galaxyPoint(galaxy:typeof galaxies[number],t:number,scenario:Scenario='approach'):SpacePoint{
  const [x,y,z]=galaxy.origin,[vx,vy,vz]=galaxy.travel
  const wide=scenario==='wide'&&galaxy.name!=='Triangulum'
  return [x+vx*t,y+(wide?-vy*1.2:vy)*t,z+(wide?vz*-.7:vz)*t]
}

function projection(w:number,h:number,scale:number,camera:Camera,target:SpacePoint){
  const pitch=camera.mode==='side'?Math.PI/2:camera.mode==='3d'?camera.pitch:0
  const yaw=camera.mode==='3d'?camera.yaw:0
  return ([px,py,pz]:SpacePoint):Point=>{
    const x=px-target[0],y=py-target[1],z=pz-target[2]
    const u=x*Math.cos(yaw)-y*Math.sin(yaw),v=x*Math.sin(yaw)+y*Math.cos(yaw)
    const depth=v*Math.sin(pitch)+z*Math.cos(pitch)
    const perspective=camera.mode==='3d'?1/(1+depth*.14):1
    return [w/2+u*scale*perspective,h/2-(v*Math.cos(pitch)-z*Math.sin(pitch))*scale*perspective]
  }
}

function Plot({label,description,draw,className,rotate,inspect}:{label:string;description:string;draw:(ctx:CanvasRenderingContext2D,w:number,h:number)=>ObjectMark[]|void;className?:string;rotate?:(x:number,y:number)=>void;inspect?:(name:string)=>void}){
  const ref=useRef<HTMLCanvasElement>(null)
  const drag=useRef<{id:number;x:number;y:number}|null>(null)
  const pointerStart=useRef<Point|undefined>(undefined)
  const marks=useRef<ObjectMark[]>([])
  const [size,setSize]=useState({width:0,height:0})
  useEffect(()=>{
    const node=ref.current!
    const observer=new ResizeObserver(([{contentRect}])=>setSize({width:contentRect.width,height:contentRect.height}))
    observer.observe(node)
    return ()=>observer.disconnect()
  },[])
  useEffect(()=>{
    const node=ref.current!,ctx=node.getContext('2d')
    if(!ctx||!size.width||!size.height)return
    const scale=Math.min(window.devicePixelRatio||1,2)
    const width=Math.round(size.width*scale),height=Math.round(size.height*scale)
    if(node.width!==width||node.height!==height){node.width=width;node.height=height}
    ctx.setTransform(scale,0,0,scale,0,0)
    marks.current=draw(ctx,size.width,size.height)??[]
  },[draw,size])
  return <canvas ref={ref} className={className} data-rotatable={rotate?true:undefined} role="img" aria-label={label} aria-describedby={description}
    onPointerDown={event=>{
      pointerStart.current=[event.clientX,event.clientY]
      if(!rotate||event.button!==0||drag.current)return
      event.currentTarget.setPointerCapture(event.pointerId);drag.current={id:event.pointerId,x:event.clientX,y:event.clientY}
    }}
    onPointerMove={event=>{if(!rotate||drag.current?.id!==event.pointerId)return;rotate(event.clientX-drag.current.x,event.clientY-drag.current.y);drag.current={id:event.pointerId,x:event.clientX,y:event.clientY}}}
    onLostPointerCapture={event=>{if(drag.current?.id===event.pointerId)drag.current=null}}
    onClick={event=>{
      if(!inspect)return
      const start=pointerStart.current
      if(start&&Math.hypot(event.clientX-start[0],event.clientY-start[1])>7)return
      const bounds=event.currentTarget.getBoundingClientRect()
      let nearest:ObjectMark|undefined,distance=18
      for(const mark of marks.current){
        const candidate=Math.hypot(event.clientX-bounds.left-mark.point[0],event.clientY-bounds.top-mark.point[1])
        if(candidate<distance){distance=candidate;nearest=mark}
      }
      if(nearest)inspect(nearest.name)
    }}/>
}

function starfield(ctx:CanvasRenderingContext2D,w:number,h:number){
  const glow=ctx.createRadialGradient(w*.45,h*.48,0,w*.45,h*.48,Math.max(w,h)*.7)
  glow.addColorStop(0,'#211943');glow.addColorStop(1,'#090b21')
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h)
  for(let i=0;i<105;i++){
    ctx.fillStyle=i%9===0?'#dbcaff88':'#9a96d244'
    ctx.fillRect((i*129.719%100)/100*w,(i*57.963%100)/100*h,i%9===0?1.5:1,i%9===0?1.5:1)
  }
}

function dot(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color:string){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
}


function trace(ctx:CanvasRenderingContext2D,segments:number,point:(fraction:number)=>Point){
  ctx.beginPath();ctx.moveTo(...point(0))
  for(let i=1;i<=segments;i++)ctx.lineTo(...point(i/segments))
  ctx.stroke()
}
function arrow(ctx:CanvasRenderingContext2D,from:Point,to:Point){
  const direction=Math.atan2(to[1]-from[1],to[0]-from[0])
  if(Math.hypot(to[0]-from[0],to[1]-from[1])<.1)return
  ctx.beginPath();ctx.moveTo(...from);ctx.lineTo(...to)
  ctx.moveTo(to[0]-6*Math.cos(direction-.55),to[1]-6*Math.sin(direction-.55))
  ctx.lineTo(...to);ctx.lineTo(to[0]-6*Math.cos(direction+.55),to[1]-6*Math.sin(direction+.55));ctx.stroke()
}
function motionTrail(ctx:CanvasRenderingContext2D,trail:Trail,start:number,end:number,point:(time:number)=>Point){
  if(trail==='off'||end<=start)return
  const segments=trail==='recent'?10:12
  const recentStart=trail==='recent'?Math.max(start,end-.12):start
  for(let index=0;index<segments;index++){
    ctx.globalAlpha=.18+.82*(index+1)/segments
    trace(ctx,8,f=>point(recentStart+(end-recentStart)*(index+f)/segments))
  }
  ctx.globalAlpha=1
}
function highlight(ctx:CanvasRenderingContext2D,x:number,y:number){
  ctx.strokeStyle='#fff6c8';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,12,0,TAU);ctx.stroke()
}
const shapes=['circle','square','triangle','diamond'] as const
function marker(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,kind:number){
  if(kind%4===0){dot(ctx,x,y,r,color);return}
  const vertices=kind%4===2?3:4
  const angle=kind%4===1?Math.PI/4:-Math.PI/2
  ctx.fillStyle=color;ctx.beginPath()
  for(let index=0;index<vertices;index++){
    const a=angle+index*TAU/vertices
    ctx.lineTo(x+r*Math.cos(a),y+r*Math.sin(a))
  }
  ctx.closePath();ctx.fill()
}
function spinGlyph(ctx:CanvasRenderingContext2D,x:number,y:number,angle:number,r:number){
  ctx.strokeStyle='#fff2bd';ctx.lineWidth=1
  ctx.beginPath();ctx.arc(x,y,r,angle,angle+4.8);ctx.stroke()
  const tip=angle+4.8
  arrow(ctx,[x+r*Math.cos(tip-.34),y+r*Math.sin(tip-.34)],[x+r*Math.cos(tip),y+r*Math.sin(tip)])
}
function galacticOrbit(ctx:CanvasRenderingContext2D,w:number,h:number,t:number,camera=topCamera,follow='Galactic center',reveal=false,layers=defaultLayers,trailStart=0,visual:VisualOptions={}):ObjectMark[]{
  starfield(ctx,w,h)
  const sun=solarPoint(t),r=Math.min(w,h)*.31
  const project=projection(w,h,r,camera,follow==='Galactic center'?origin:sun)
  const [x,y]=project(origin)
  const core=ctx.createRadialGradient(x,y,0,x,y,r*.9)
  core.addColorStop(0,'#fdf0cc');core.addColorStop(.12,'#d8a2ff77');core.addColorStop(1,'#a379ff00')
  ctx.fillStyle=core;ctx.fillRect(x-r,y-r,r*2,r*2)
  for(let arm=0;arm<4;arm++){
    for(let thread=-3;thread<=3;thread++){
      ctx.strokeStyle=thread===0?'#c3acff50':'#864ed329'
      ctx.lineWidth=thread===0?2:1
      trace(ctx,72,f=>{
        const a=arm*Math.PI/2+5.2*f+thread*.075,d=.08+1.34*f
        return project([d*Math.cos(a),d*Math.sin(a),0])
      })
    }
  }
  if(layers.paths){
    ctx.strokeStyle=visual.selected==='Sun'?'#ffce79':'#e6a968a0';ctx.lineWidth=visual.selected==='Sun'?2:1.2;ctx.setLineDash([5,5])
    trace(ctx,100,f=>project(solarPoint(f)));ctx.setLineDash([])
    ctx.strokeStyle='#ffce79';ctx.lineWidth=2
    motionTrail(ctx,layers.trail,Math.max(trailStart,t-1),t,f=>project(solarPoint(f)))
  }
  const [sx,sy]=project(sun)
  if(layers.arrows){ctx.strokeStyle='#ffce79';ctx.lineWidth=1.5;arrow(ctx,[sx,sy],project(solarPoint(t+.04)))}
  ctx.shadowColor='#ffc46f';ctx.shadowBlur=13;dot(ctx,sx,sy,6,'#ffdea0');ctx.shadowBlur=0
  marker(ctx,x,y,5,'#d6bfff',3)
  if(visual.spinAngle!==undefined)spinGlyph(ctx,sx,sy,visual.spinAngle,15)
  if(reveal||follow!=='Galactic center'||visual.selected==='Sun')highlight(ctx,sx,sy)
  if(visual.selected==='Galactic center')highlight(ctx,x,y)
  if(visual.showLabels!==false)drawOrbitLabels(ctx,w,h,[{text:'Sun',point:[sx,sy],radius:13},{text:'Galactic center',point:[x,y],radius:9}])
  return [{name:'Sun',point:[sx,sy]},{name:'Galactic center',point:[x,y]}]
}

function solarInset(ctx:CanvasRenderingContext2D,w:number,h:number,years:number,followEarth=false,paths=true,trueScale=false,visual:VisualOptions={}):ObjectMark[]{
  starfield(ctx,w,h)
  const outer=Math.min(w,h)*.43
  const orbitRadius=(radius:number)=>outer*(trueScale?radius/radii[7]:.14+.86*Math.log1p(radius)/Math.log1p(radii[7]))
  const positions=planets.map((_,i)=>orbitalPosition(orbitRadius(radii[i]),periods[i],years*periods[2]%periods[i],i*1.17))
  const [fx,fy]=followEarth?positions[2]:[0,0]
  const x=w/2-fx,y=h/2+fy
  if(paths)planets.forEach((name,i)=>{
    ctx.strokeStyle=visual.selected===name?planetColors[i]:'#cfc0ff48';ctx.lineWidth=visual.selected===name?1.8:1
    ctx.beginPath();ctx.arc(x,y,orbitRadius(radii[i]),0,TAU);ctx.stroke()
  })
  ctx.shadowColor='#ffc46f';ctx.shadowBlur=9;dot(ctx,x,y,5,'#ffdf99');ctx.shadowBlur=0
  if(visual.spinAngle!==undefined)spinGlyph(ctx,x,y,visual.spinAngle,12)
  if(visual.selected==='Sun')highlight(ctx,x,y)
  const marks=planets.map((name,i):ObjectMark=>{
    const [px,py]=positions[i]
    marker(ctx,x+px,y-py,i===4||i===5?4:3,planetColors[i],i+1)
    if(visual.selected===name||(followEarth&&i===2))highlight(ctx,x+px,y-py)
    return {name,point:[x+px,y-py]}
  })
  const all:ObjectMark[]=[{name:'Sun',point:[x,y]},...marks]
  if(visual.showLabels!==false)drawOrbitLabels(ctx,w,h,all.filter(mark=>mark.name==='Sun'||mark.name===visual.selected||(followEarth&&mark.name==='Earth')).map(({name,point})=>({text:name,point,radius:13})))
  return all
}

function localGroup(ctx:CanvasRenderingContext2D,w:number,h:number,t:number,camera:Camera,follow:string,reveal:boolean,layers:MotionLayers,trailStart:number,visual:VisualOptions={}):ObjectMark[]{
  starfield(ctx,w,h)
  const extent=Math.min(w*.52,h*.65)
  const followed=galaxies.find(galaxy=>galaxy.name===follow)
  const projectAt=(time:number)=>projection(w,h,extent,camera,followed?galaxyPoint(followed,time,visual.scenario):origin)
  const [ox,oy]=projectAt(t)(origin)
  ctx.strokeStyle='#bda2ff30';ctx.lineWidth=1;ctx.setLineDash([3,5])
  ctx.beginPath();ctx.moveTo(ox,18);ctx.lineTo(ox,h-18)
  ctx.moveTo(18,oy);ctx.lineTo(w-18,oy);ctx.stroke();ctx.setLineDash([])
  dot(ctx,ox,oy,2,'#bda2ff')
  const plotted=galaxies.map(galaxy=>{
    const {name,color}=galaxy
    const pointAt=(time:number)=>projectAt(time)(galaxyPoint(galaxy,time,visual.scenario))
    const current=pointAt(t)
    ctx.strokeStyle=color;ctx.lineWidth=visual.selected===name?2.4:1.5
    if(layers.paths){
      ctx.setLineDash(name==='Andromeda'?[7,4]:name==='Triangulum'?[2,5]:[4,5])
      trace(ctx,24,f=>pointAt(trailStart+f));ctx.setLineDash([])
      motionTrail(ctx,layers.trail,trailStart,t,pointAt)
    }
    if(layers.arrows)arrow(ctx,current,pointAt(t+.25))
    return {name,color,current}
  })
  const marks=plotted.map(({name,color,current:[x,y]},index):ObjectMark=>{
    ctx.shadowColor=color;ctx.shadowBlur=15;marker(ctx,x,y,7,color,index);ctx.shadowBlur=0
    if(visual.spinAngle!==undefined)spinGlyph(ctx,x,y,visual.spinAngle+index,15)
    const marked=follow===name||visual.selected===name||(reveal&&name==='Milky Way')
    if(marked)highlight(ctx,x,y)
    return {name,point:[x,y]}
  })
  if(visual.showLabels!==false)drawOrbitLabels(ctx,w,h,marks.map(({name,point})=>({text:name,point,radius:14})))
  return marks
}

function usePlayback(active:boolean,{years,setYears}:SharedClock,span:number,initialStart=0,initialSpeed=1){
  const [rangeStart,setStart]=useState(initialStart),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(initialSpeed)
  const start=years<rangeStart||years>rangeStart+span?Math.floor(years/span)*span:rangeStart
  const progress=useRef(years)
  useLayoutEffect(()=>{progress.current=years},[years])
  useEffect(()=>{if(active&&start!==rangeStart)setStart(start)},[active,start,rangeStart])
  const seek=(next:number)=>{setPlaying(false);setYears(start+next*span)}
  const fit=()=>{setPlaying(false);setStart(Math.floor(years/span)*span)}
  const playFromHere=()=>{setStart(years);setPlaying(true)}
  useEffect(()=>{
    if(!active){setPlaying(false);return}
    if(!playing)return
    let nextFrame=0,last=0
    const tick=(now:number)=>{
      const dt=last?Math.min(now-last,80):0
      last=now
      if(!document.hidden){
        progress.current=Math.min(start+span,progress.current+dt*span*speed/12000)
        setYears(progress.current)
      }
      if(progress.current===start+span){setPlaying(false);return}
      nextFrame=requestAnimationFrame(tick)
    }
    nextFrame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(nextFrame)
  },[active,playing,speed,span,start,setYears])
  const t=Math.max(0,Math.min(1,(years-start)/span))
  return {t,playing,seek,speed,setSpeed,start,span,fit,playFromHere,toggle:()=>{
    if(!playing&&t===1){progress.current=start;setYears(start)}
    setPlaying(!playing)
  }}
}

function Transport({playback,elapsed,label='Reference frame timeline'}:{playback:ReturnType<typeof usePlayback>;elapsed:string;label?:string}){
  const {t,playing,seek,toggle,speed,setSpeed}=playback
  return <div className="cosmic-transport">
    <button className="round primary" aria-label={playing?'Pause motion':'Play motion'} onClick={toggle}>{playing?<Pause size={17}/>:<Play size={17}/>}</button>
    <button className="icon-button" aria-label="Restart motion" onClick={()=>seek(0)}><RotateCcw size={16}/></button>
    <input aria-label={label} aria-valuetext={elapsed} type="range" min="0" max="1" step=".002" value={t} style={{'--range-fill':(t*100)+'%'} as CSSProperties} onChange={event=>seek(+event.target.value)}/>
    <output aria-live="off">{elapsed}</output>
    <select aria-label="Reference frame playback speed" value={speed} onChange={event=>setSpeed(+event.target.value)}>{[.5,1,2,4].map(value=><option key={value} value={value}>{value}×</option>)}</select>
  </div>
}

type LegendItem={name:string;color:string;shape:number}
const planetLegend=planets.map((name,index)=>({name,color:planetColors[index],shape:index+1}))
const sunLegend=[{name:'Sun',color:'#ffdf99',shape:0},{name:'Galactic center',color:'#d6bfff',shape:3}]
const galaxyLegend=galaxies.map(({name,color},index)=>({name,color,shape:index}))
const objectDescriptions:Record<string,string>={
  Sun:'Star at the center of the solar system. Its galactic orbit carries the planets with it.',
  'Galactic center':'The reference point for the Sun’s modeled orbit around the Milky Way.',
  'Milky Way':'Our galaxy. The Local Group plot shows its model motion relative to neighboring galaxies.',
  Andromeda:'A neighboring spiral galaxy in the Local Group. Its path here depends on the chosen illustration.',
  Triangulum:'A neighboring spiral galaxy in the Local Group, shown with an illustrative path.',
}
function Legend({items,object,onInspect,label}:{items:LegendItem[];object:string;onInspect:(name:string)=>void;label:string}){
  return <ul className="cosmic-legend" aria-label={label}>{items.map(({name,color,shape})=><li key={name}>
    <button type="button" aria-pressed={object===name} onClick={()=>onInspect(name)}>
      <i aria-hidden="true" data-shape={shapes[shape%shapes.length]} style={{background:color}}/>{name}
    </button>
  </li>)}</ul>
}
function ObjectInspector({object,reference,onClose}:{object:string;reference:string;onClose:()=>void}){
  const index=planets.indexOf(object)
  return <section className="cosmic-inspector" aria-label="Object inspection">
    <div><h3>{object}</h3><button className="button small" onClick={onClose}>Clear selection</button></div>
    <p>{index>=0?'Planet orbiting the Sun. Its model orbital radius is '+radii[index]+' AU and its orbital period is '+periods[index]+' Earth days.':objectDescriptions[object]}</p>
    <p>Reference frame · {reference}</p>
  </section>
}
function ShareView({settings}:{settings:SharedCosmicView}){
  const [link,setLink]=useState(''),[copied,setCopied]=useState(false)
  return <div className="cosmic-share">
    <button className="button small" onClick={async()=>{
      const url=cosmicLink(settings)
      setLink(url);setCopied(false)
      try{await navigator.clipboard.writeText(url);setCopied(true)}catch{/* The visible link is available for manual copying. */}
    }}>Share view</button>
    {link&&<label>View link <input readOnly value={link} onFocus={event=>event.target.select()}/></label>}
    {link&&<span role="status">{copied?'View link copied.':'Select the view link to copy it.'}</span>}
  </div>
}

function TimelineLandmarks({playback,milky}:{playback:ReturnType<typeof usePlayback>;milky:boolean}){
  const {start,span,seek,fit,playFromHere}=playback
  const interval=span/4
  const first=Math.floor(start/interval)+1
  const markers=Array.from({length:4},(_,i)=>(first+i)*interval).filter(year=>year<=start+span)
  const names=milky?['Orbit complete','Quarter orbit','Half orbit','Three-quarter orbit']:['Model milestone','Quarter interval','Midpoint snapshot','Three-quarter interval']
  return <div className="cosmic-landmarks">
    <div className="cosmic-landmark-actions">
      <button className="button small" onClick={fit}>Fit timeline to view</button>
      {milky&&<button className="button primary small" onClick={playFromHere}>Play one solar orbit</button>}
    </div>
    <div className="cosmic-landmark-track" aria-hidden="true">{markers.map(year=><i key={year} style={{left:((year-start)/span*100)+'%'}}/>)}</div>
    <div className="cosmic-landmark-actions" role="group" aria-label="Timeline landmarks">
      {markers.map(year=><button key={year} className="button small" onClick={()=>seek((year-start)/span)}>{names[Math.round(year/interval)%4]} · {formatCosmicTime(year)}</button>)}
    </div>
  </div>
}

export function CosmicView({frame,active,reveal,clock,initial,controlsTarget,detailsTarget,showLabels,labelControl}:{frame:Exclude<CosmicFrame,'sun'>;active:boolean;reveal:boolean;clock:SharedClock;initial?:SharedCosmicView;controlsTarget:HTMLDivElement|null;detailsTarget:HTMLDivElement|null;showLabels:boolean;labelControl:ReactNode}){
  const milky=frame==='milky-way'
  const span=milky?galacticPeriod:groupSpan
  const playback=usePlayback(active,clock,span,initial?.start,initial?.speed)
  const {start}=playback
  const {years}=clock
  const [layers,setLayers]=useState<MotionLayers>({
    paths:initial?.paths??true,planets:initial?.planets??true,arrows:initial?.arrows??!milky,trail:initial?.trail??'full',
  })
  const [distanceScale,setDistanceScale]=useState(initial?.magnified===false?'true':'magnified')
  const inset=milky&&distanceScale==='magnified'
  const followOptions=milky?['Galactic center','Sun','Earth']:['Group origin',...galaxies.map(galaxy=>galaxy.name)]
  const objects=milky?[...sunLegend,...planetLegend]:galaxyLegend
  const [follow,setFollow]=useState(followOptions.find(value=>value===initial?.follow)??followOptions[0])
  const [camera,setCamera]=useState<Camera>({mode:initial?.mode??'top',yaw:initial?.yaw??-.4,pitch:initial?.pitch??.7})
  const [object,setObject]=useState(objects.find(item=>item.name===initial?.object)?.name??'')
  const [scenario,setScenario]=useState<Scenario>(initial?.scenario??'approach')
  const [spin,setSpin]=useState(initial?.spin??false)
  const [frozenAt,setFrozenAt]=useState(initial?.frozenAt)
  const [reducedChoice,setReduced]=useState<boolean|undefined>(undefined)
  const [systemReduced,setSystemReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{
    const preference=matchMedia('(prefers-reduced-motion: reduce)')
    const update=()=>setSystemReduced(preference.matches)
    preference.addEventListener('change',update)
    return ()=>preference.removeEventListener('change',update)
  },[])
  const reduced=reducedChoice??(systemReduced||document.querySelector('.reduced-motion')!==null)
  const [optionsOpen,setOptionsOpen]=useState(()=>!matchMedia('(max-width:700px)').matches)
  const [compact,setCompact]=useState(()=>matchMedia('(max-width:700px)').matches)
  useEffect(()=>{
    const query=matchMedia('(max-width:700px)')
    const update=()=>setCompact(query.matches)
    query.addEventListener('change',update)
    return ()=>query.removeEventListener('change',update)
  },[])
  const rotate=(dx:number,dy:number)=>setCamera(previous=>({
    ...previous,yaw:(previous.yaw+dx*.012)%TAU,pitch:Math.max(-1.5,Math.min(1.5,previous.pitch+dy*.012)),
  }))
  if(!active)return null
  const positionTime=frozenAt??years
  const visual:VisualOptions={selected:object,scenario,showLabels,spinAngle:spin?(reduced?0:playback.t*TAU*5):undefined}
  const reference=milky?'Milky Way':'Local Group'
  const elapsed=formatCosmicTime(years)+' / '+formatCosmicTime(start+span)
  const andromeda=galaxyPoint(galaxies[1],positionTime/span,scenario),milkyWay=galaxyPoint(galaxies[0],positionTime/span,scenario)
  const separation=Math.hypot(...andromeda.map((value,index)=>value-milkyWay[index]))*1.8
  const info:ReactNode=milky
    ?<>The main plot uses a simplified circular galactic orbit of about 230 million years. The orbit and trail stay in galactic coordinates when the camera follows the Sun or Earth. <a href="https://science.nasa.gov/sun/facts/">NASA Sun facts</a></>
    :<>The crosshair marks an arbitrary group origin. The paths show illustrative relative motion with constant model velocities over a model time scale. Following a galaxy subtracts its position from each sample, so that galaxy stays fixed in the selected frame. <a href="https://science.nasa.gov/universe/galaxies/large-scale-structures/">NASA on the Local Group</a></>
  const controls=<section className="panel cosmic-view cosmic-settings-rail" aria-label="View controls">
    <h2>View controls</h2>
    <p className="cosmic-model">{milky?'Illustrative circular orbit':'Illustrative encounter scenario'}{!milky&&' · '+(scenario==='wide'?'Wide pass':'Closer approach')}</p>
    {reveal&&<p className="cosmic-reveal">{milky?'The ring marks the Sun and its solar system.':'The ring marks our galaxy, the Milky Way.'}</p>}
    <div className="cosmic-camera">
      <label>{milky?'Camera follows':'Frame origin'} <select value={follow} onChange={event=>setFollow(event.target.value)}>
        {(milky?['Galactic center','Sun','Earth']:['Group origin',...galaxies.map(galaxy=>galaxy.name)]).map(target=><option key={target}>{target}</option>)}
      </select></label>
      <div className="cosmic-projections" role="group" aria-label="Camera view">
        {(['top','side','3d'] as const).map((mode,index)=><button key={mode} className="button small" aria-pressed={camera.mode===mode} onClick={()=>setCamera(previous=>({...previous,mode}))}>{['Top','Side','3D'][index]}</button>)}
      </div>
      {camera.mode==='3d'&&<div className="cosmic-rotation" role="group" aria-label="Rotate 3D view">
        <span>Drag the map or rotate</span>
        <button className="button small" aria-label="Rotate left" onClick={()=>rotate(-18,0)}>←</button>
        <button className="button small" aria-label="Rotate right" onClick={()=>rotate(18,0)}>→</button>
        <button className="button small" aria-label="Tilt up" onClick={()=>rotate(0,-18)}>↑</button>
        <button className="button small" aria-label="Tilt down" onClick={()=>rotate(0,18)}>↓</button>
      </div>}
    </div>
    <details className="cosmic-options" open={optionsOpen} onToggle={event=>setOptionsOpen(event.currentTarget.open)}>
      <summary>Motion and display settings</summary>
      <div className="cosmic-camera" role="group" aria-label="Motion overlays">
      {labelControl}
      <label><input type="checkbox" checked={spin} onChange={event=>setSpin(event.target.checked)}/> {milky?'Sun spin':'Galaxy spin'}</label>
      <label><input type="checkbox" checked={frozenAt===undefined} onChange={event=>setFrozenAt(event.target.checked?undefined:years)}/> {milky?'Sun travel':'Galaxy travel'}</label>
      <label><input type="checkbox" checked={reduced} onChange={event=>setReduced(event.target.checked)}/> Reduce motion</label>
      <label><input type="checkbox" checked={layers.paths} onChange={event=>setLayers({...layers,paths:event.target.checked})}/> {milky?'Sun’s galactic path':'Galaxy paths'}</label>
      <label><input type="checkbox" checked={layers.arrows} onChange={event=>setLayers({...layers,arrows:event.target.checked})}/> Velocity arrows</label>
      {inset&&<label><input type="checkbox" checked={layers.planets} onChange={event=>setLayers({...layers,planets:event.target.checked})}/> Planet orbits</label>}
      <label>Trail length <select value={layers.trail} onChange={event=>setLayers({...layers,trail:event.target.value as Trail})}>
        <option value="full">Full path</option><option value="recent">Recent trail</option><option value="off">Off</option>
      </select></label>
      {!milky&&<label>Encounter scenario <select value={scenario} onChange={event=>setScenario(event.target.value==='wide'?'wide':'approach')}><option value="approach">Closer approach</option><option value="wide">Wide pass</option></select></label>}
      {milky&&<label>Distance scale <select value={distanceScale} onChange={event=>setDistanceScale(event.target.value)}><option value="magnified">Magnified inset</option><option value="true">True-scale view</option></select></label>}
      </div>
      <p className="cosmic-reveal">Spin arrows are schematic. Disable travel to hold positions while the clock and spin controls remain available.</p>
    </details>
    <p className="cosmic-reveal">{milky?'Model orbit radius · 26,000 light-years':'Illustrative Milky Way–Andromeda separation · '+separation.toFixed(2)+' million light-years'}</p>
    {milky&&!inset&&<p className="cosmic-reveal">Planetary orbits are too small to resolve at galactic scale. Object markers remain visible.</p>}
    {inset&&follow==='Earth'&&<p className="cosmic-reveal">Earth is centered in the inset. At galactic scale, the camera follows the solar system’s position.</p>}
  </section>
  const details=<section className="panel cosmic-view cosmic-details-rail" aria-label="View details">
      {inset&&<aside className="cosmic-inset" aria-labelledby="cosmic-inset-heading">
        <h3 id="cosmic-inset-heading">Planets orbiting the moving Sun</h3>
        <Plot label="Eight planets orbiting the Sun" description="cosmic-inset-note" draw={(ctx,w,h)=>solarInset(ctx,w,h,positionTime,follow==='Earth',layers.planets,false,visual)} className="cosmic-inset-map" inspect={setObject}/>
        <p id="cosmic-inset-note">Magnified inset with compressed orbit spacing in astronomical units (AU). Positions use the same elapsed time as the galactic plot. Playback skips many planetary revolutions per frame.</p>
        <Legend items={planetLegend} object={object} onInspect={setObject} label="Planet legend"/>
      </aside>}
    <Legend items={milky?sunLegend:galaxyLegend} object={object} onInspect={setObject} label={milky?'Galactic orbit legend':'Galaxy legend'}/>
    {object&&<ObjectInspector object={object} reference={reference} onClose={()=>setObject('')}/>}
    <details className="cosmic-summary">
      <summary>Text summary</summary>
      <p>{reference} frame · {camera.mode==='3d'?'3D':camera.mode==='top'?'Top':'Side'} view · tracking {follow}. Shared time is {formatCosmicTime(years)}.</p>
      <p>{frozenAt===undefined?'Travel is on.':'Positions are held at '+formatCosmicTime(frozenAt)+'.'} {spin?(reduced?'Spin arrows are static.':'Spin arrows are animated during playback.'):'Spin is off.'}</p>
      <p>{milky?'The Sun is '+(positionTime/galacticPeriod%1*100).toFixed(1)+'% through its modeled galactic orbit.':'The modeled Milky Way–Andromeda separation is '+separation.toFixed(2)+' million light-years.'} {object&&object+' is selected.'}</p>
    </details>
    <ShareView settings={{view:frame,years,start,follow,object,...camera,...layers,speed:playback.speed,magnified:inset,spin,frozenAt,scenario,reveal}}/>
    <p id="cosmic-explanation" className="cosmic-explanation">{info}</p>
  </section>
  return <section id="cosmic-view" className="cosmic-view cosmic-stage" aria-labelledby="cosmic-view-heading">
    <div className="viewport cosmic-viewport">
      <Plot label={milky?'Sun orbiting the Milky Way’s galactic center':'Milky Way, Andromeda, and Triangulum moving relative to one another'} description="cosmic-explanation"
        draw={(ctx,w,h)=>milky?galacticOrbit(ctx,w,h,positionTime/span,camera,follow,reveal,layers,start/span,visual):localGroup(ctx,w,h,positionTime/span,camera,follow,reveal,layers,start/span,visual)}
        className="cosmic-map" rotate={camera.mode==='3d'?rotate:undefined} inspect={setObject}/>
      <header className="cosmic-canvas-heading"><h2 id="cosmic-view-heading">{milky?'The Sun’s galactic orbit':'Galaxies in motion'}</h2><span className="canvas-badge">{reference} frame</span></header>
    </div>
    <Transport playback={playback} elapsed={elapsed}/>
    <TimelineLandmarks playback={playback} milky={milky}/>
    {compact||!controlsTarget?controls:createPortal(controls,controlsTarget)}
    {compact||!detailsTarget?details:createPortal(details,detailsTarget)}
  </section>
}

function comparisonOrbit(ctx:CanvasRenderingContext2D,w:number,h:number,years:number,start:number,showLabels:boolean){
  galacticOrbit(ctx,w,h,years/galacticPeriod,topCamera,'Galactic center',false,defaultLayers,start/galacticPeriod,{showLabels})
  const r=Math.min(w,h)*.31
  const project=projection(w,h,r,topCamera,origin)
  const [x,y]=project(solarPoint(start/galacticPeriod))
  const enlargedDisplacement=(f:number):Point=>{
    const cycle=f*(years-start)/galacticPeriod
    const offset=2*r*Math.sin(cycle*Math.PI)*1e6
    const direction=orbitStart+start/galacticPeriod*TAU+cycle*Math.PI+Math.PI/2
    return [x+offset*Math.cos(direction),y-offset*Math.sin(direction)]
  }
  ctx.strokeStyle='#8ce8ef';ctx.lineWidth=2
  trace(ctx,24,enlargedDisplacement)
  if(years>start){const [px,py]=enlargedDisplacement(1);dot(ctx,px,py,3,'#8ce8ef')}
}

export function CosmicComparison({clock,initial,showLabels,labelControl}:{clock:SharedClock;initial?:SharedCosmicView;showLabels:boolean;labelControl:ReactNode}){
  const playback=usePlayback(true,clock,solarSpan,initial?.start??clock.years,initial?.speed)
  const {start}=playback
  return <section className="cosmic-view cosmic-comparison cosmic-stage" aria-labelledby="cosmic-comparison-heading">
    <div className="viewport cosmic-viewport cosmic-comparison-viewport">
    <header className="cosmic-canvas-heading"><h2 id="cosmic-comparison-heading">Compare reference frames</h2><span className="canvas-badge">Same eight Earth years</span></header>
    <div className="cosmic-comparison-plots">
      <section><h3>Sun frame</h3><Plot label="Planetary motion over eight Earth years" description="cosmic-comparison-note" draw={(ctx,w,h)=>solarInset(ctx,w,h,clock.years,false,true,false,{showLabels})} className="cosmic-map"/></section>
      <section><h3>Milky Way frame</h3><Plot label="Galactic motion over the same eight Earth years" description="cosmic-comparison-note" draw={(ctx,w,h)=>comparisonOrbit(ctx,w,h,clock.years,start,showLabels)} className="cosmic-map"/></section>
    </div>
    </div>
    <Transport playback={playback} elapsed={(clock.years-start).toFixed(2)+' of 8 Earth years'} label="Shared comparison timeline"/>
    <div className="cosmic-camera">{labelControl}</div>
    <p className="cosmic-reveal">Shared time · {formatCosmicTime(clock.years)}</p>
    <p id="cosmic-comparison-note" className="cosmic-explanation">Both panels show the Sun over the same eight years. It stays at the origin in the Sun frame, where the planets use compressed orbit spacing. The cyan trail in the Milky Way frame magnifies the Sun’s displacement by 1,000,000× against its full galactic orbit.</p>
    <ShareView settings={{view:'compare',years:clock.years,start,speed:playback.speed}}/>
  </section>
}

export function SolarEpochView({clock,returnToExperiment,initial,showLabels}:{clock:SharedClock;returnToExperiment:()=>void;initial?:SharedCosmicView;showLabels:boolean}){
  const playback=usePlayback(true,clock,solarSpan,initial?.start??clock.years,initial?.speed)
  const [trueScale,setTrueScale]=useState(initial?.magnified!==true)
  const [paths,setPaths]=useState(initial?.paths??true)
  const solarLegend=[sunLegend[0],...planetLegend]
  const [object,setObject]=useState(solarLegend.find(item=>item.name===initial?.object)?.name??'')
  const nextCycle=(Math.floor(playback.start/venusConjunctionYears)+1)*venusConjunctionYears
  return <section className="panel cosmic-view" aria-labelledby="solar-epoch-heading">
    <header className="cosmic-view-head"><h2 id="solar-epoch-heading">Solar system at the shared time</h2><span>Sun frame · AU</span></header>
    <p id="solar-epoch-note" className="cosmic-explanation">The shared time is beyond this experiment’s duration. This snapshot uses repeating model orbits. Planet marker sizes are enlarged for visibility.</p>
    <div className="cosmic-camera">
      <label>Distance scale <select value={trueScale?'true':'magnified'} onChange={event=>setTrueScale(event.target.value==='true')}><option value="true">True orbit spacing</option><option value="magnified">Magnified inner orbits</option></select></label>
      <label><input type="checkbox" checked={paths} onChange={event=>setPaths(event.target.checked)}/>Planet orbits</label>
      <button className="button small" onClick={returnToExperiment}>Use experiment time in all views</button>
    </div>
    <Plot label="Planetary orbits at the shared simulation time" description="solar-epoch-note" draw={(ctx,w,h)=>solarInset(ctx,w,h,clock.years,false,paths,trueScale,{selected:object,showLabels})} className="cosmic-map" inspect={setObject}/>
    <Transport playback={playback} elapsed={(clock.years-playback.start).toFixed(2)+' of 8 Earth years'}/>
    <div className="cosmic-landmark-actions">
      <button className="button small" onClick={playback.fit}>Fit timeline to view</button>
      {nextCycle<=playback.start+playback.span&&<button className="button small" onClick={()=>playback.seek((nextCycle-playback.start)/playback.span)}>Earth–Venus relative-angle cycle</button>}
    </div>
    <Legend items={solarLegend} object={object} onInspect={setObject} label="Solar system legend"/>
    {object&&<ObjectInspector object={object} reference="Sun" onClose={()=>setObject('')}/>}
    <ShareView settings={{view:'solar',years:clock.years,start:playback.start,speed:playback.speed,paths,object,magnified:!trueScale}}/>
  </section>
}
