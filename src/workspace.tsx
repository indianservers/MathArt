import {natureHit,naturePalettes} from './phase2/nature-render.ts'
import {disposeNatureDepth,hasNatureDepth} from './phase2/nature-depth.ts'
import {disposeReactionField} from './phase2/reaction.ts'
import {NatureInsight,NatureLibrary,NatureTopics} from './nature-ui.tsx'
import {GeometryCamera,GeometryCompanions,GeometryEmblem,GeometryLibrary,GeometryTopics,geometryModels} from './phase3/geometry-ui.tsx'
import {ChaosAnalysis,ChaosEducation,ChaosOverview,ChaosSystems,hasSensitivity} from './phase3/chaos-ui.tsx'
import {PatternLibrary,PatternNotes,SymmetryPatterns,symmetryIntroParams} from './symmetry-ui.tsx'
import {WaveLessonIntro,WaveMenu,WavePresets,WaveTabs,WaveTrace,waveIntroParams} from './wave-ui.tsx'
import {NumberInsights,NumberLearning,NumberModels,numberIntroParams} from './number-ui.tsx'
import {FractalHero,FractalNav,fractalColorNames,fractalExperiments} from './fractal-ui.tsx'
import {curveFamilies,curveLayerColors,isCurveStudio} from './curve-studios.ts'
import {startingPlanetaryTime} from './planetary-registry.ts'
import {LunarCloseup,PlanetaryBanner,PlanetSelect,PlanetThumb,planetaryIcons} from './planetary-ui.tsx'
import {CosmicComparison,CosmicView,SolarEpochView,cosmicFrameNames,cosmicFrames,formatCosmicTime,type CosmicFrame} from './cosmic-views.tsx'
import {readCosmicLink} from './cosmic-share.ts'
import {orbitBodyNames,orbitLineNames,orbitShapes} from './orbit-labels.ts'
import {ChaosCharts} from './phase3/chaos-charts.tsx'
import {ReleaseChallenges} from './phase3/learning-tools.tsx'
import {drawThree,meshFile} from './phase3/three-view.ts'
import {modelFor} from './phase3/mesh.ts'
import {lifeRLE,parseRLE} from './phase3/chaos.ts'
import {regular,rad} from './phase2/primitives.ts'
import {Fragment,useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent as PE,type CSSProperties} from 'react'
import {Activity,Leaf,ArrowRight,AudioWaveform,BookOpen,Box,Camera,Flower2,Infinity as InfinityIcon,Palette,Image as ImageIcon,ChevronDown,Download,Expand,Grid2X2,Hash,Heart,Hexagon,Hand,MousePointer2,Shapes,Triangle,Layers3,Minus,Pause,Play,Plus,Redo2,RotateCcw,Save,Settings2,Shuffle,SkipBack,SkipForward,Sparkles,Undo2} from 'lucide-react'
import {lunarStitchSlug} from './planetary-registry.ts'
import {bySlug,experimentPath,experiments,modelInputValue,pairKeys,orbitBodies,moonIndex,periods,venusConjunctionYears as conjunctionYears,type Experiment,type Params} from './registry.ts'
import {fitted,palettes,type Display} from './render.ts'
import {locations} from './fractals.ts'
import {lessons} from './lessons.ts'
import {svgArtwork} from './svg-export.ts'
import {renderArtwork,type ArtworkLayer} from './layers.ts'
import {useGeometryWorker} from './useGeometryWorker.ts'
import type {Point} from './math.ts'
import {configDownload,download,readLocal,writeLocal,type Configuration,type Creation} from './storage.ts'
import {ComplexView} from './complex-view.tsx'
import {Formula,HeroArt,Preview} from './visual.tsx'
import {SoundPanel,makeWaveFile,supportsAudio} from './phase2/audio.tsx'
import {AdvancedTools} from './phase2/advanced-tools.tsx'
import {LearningChallenge,PresetTools} from './phase2/preset-tools.tsx'
import {morphParameters,parameterAt,renderComparison,type Comparison,type ParameterMotion} from './phase2/studio-tools.ts'
import {compareGravityDrift,geometry,gravitySteps,keplerPeriod,keplerSweep,orbitSampling} from './math.ts'
import {seedPoints} from './phase2/symmetry.ts'
import {sieve,ulam} from './phase2/numbers.ts'

type Props={e:Experiment;initial?:Configuration&Partial<Creation>;openLesson?:boolean;presetIndex?:number;defaults:Display;favorite:boolean;favorites:string[];togglePatternFavorite:(slug:string)=>void;toggleFavorite:()=>void;save:(data:Creation)=>Promise<void>;announce:(message:string)=>void;complete:()=>void;completed:boolean}
const mandelbrotMap={label:'Entire set',params:{},palette:'Electric',thickness:1}
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
const orbitRotationSpeeds=[15,30,60,120]
const bodyLabelsPreference='planetary-body-labels'
const orbitCameraPresets=[
  {name:'Top',azimuth:0,elevation:90},
  {name:'Side',azimuth:90,elevation:0},
  {name:'Isometric',azimuth:45,elevation:35.264},
]
const cosmicTour=[
  {title:'Start with the planets',prompt:'In the Sun view, the planets move around a common center. Notice which body stays fixed.'},
  {title:'Follow the moving Sun',prompt:'The Sun now draws a path around the galactic center. Find the planet inset and watch Earth travel with the Sun.'},
  {title:'Find the Milky Way',prompt:'The highlighted Milky Way is now one galaxy among its neighbors. Compare its path with Andromeda’s.'},
]
export function Workspace({e,initial,openLesson=false,presetIndex,defaults,favorite,favorites,togglePatternFavorite,toggleFavorite,save,announce,complete,completed}:Props){
  const [sharedView]=useState(()=>e.id<4?readCosmicLink(window.location.search):undefined)
  const [frame,setFrame]=useState<CosmicFrame>(sharedView?.view==='milky-way'||sharedView?.view==='local-group'?sharedView.view:'sun')
  const [cosmicYears,setCosmicYears]=useState(sharedView?.years??0)
  const [extendedSolar,setExtendedSolar]=useState(sharedView?.view==='solar')
  const [cosmicControls,setCosmicControls]=useState<HTMLDivElement|null>(null)
  const [cosmicDetails,setCosmicDetails]=useState<HTMLDivElement|null>(null)
  const [solarSnapshotOpen,setSolarSnapshotOpen]=useState(sharedView?.view==='solar')
  const sunScroll=useRef<number|undefined>(undefined)
  const [compareFrames,setCompareFrames]=useState(sharedView?.view==='compare'),[revealFrame,setRevealFrame]=useState(sharedView?.reveal===true)
  const [tourStep,setTourStep]=useState<number|null>(null)
  const frameSelector=useRef<HTMLDivElement>(null)
  const fractal=e.category.slug==='fractals'
  const numberTheory=e.category.slug==='number-theory'
  const waveLab=e.category.slug==='waves'
  const symmetryStudio=e.category.slug==='symmetry'
  const chaosStudio=e.category.slug==='chaos'
  const geometryLab=e.category.slug==='geometry-3d'
  const natureStudio=e.category.slug==='nature'
  const [geometryTab,setGeometryTab]=useState<'Parameters'|'Shading'|'Display'>('Parameters')
  const [geometryPan,setGeometryPan]=useState(false)
  const [geometryCompanions,setGeometryCompanions]=useState(()=>e.slug==='gyroid')
  const continuousChaos=hasSensitivity(e.id)||e.id===67
  const baseParams=symmetryStudio?symmetryIntroParams(e):numberTheory?numberIntroParams(e):waveLab?waveIntroParams(e):e.defaults
  const [wavePanel,setWavePanel]=useState<'controls'|'equation'>('controls')
  const escapeTime=e.id===24||e.id===25
  const studioDefaults=fractal?{...defaults,palette:defaults.palette==='Aurora'?'Electric':defaults.palette,fractalQuality:2}:natureStudio&&defaults.palette==='Aurora'?{...defaults,palette:'Botanical',grid:e.id===33?1:0}:e.id===56?{...defaults,zoom:2.12}:defaults
  const planetary=e.category.slug==='planetary'
  const [p,setP]=useState<Params>({...baseParams,...(presetIndex===undefined?undefined:e.presets[presetIndex]?.params),...(e.id===6&&initial?.params.periodModel===undefined&&typeof initial?.params.period==='number'?{periodModel:1}:undefined),...initial?.params}),[display,setD]=useState({...studioDefaults,...initial?.display})
  const [bodyLabels,setBodyLabels]=useState(()=>planetary?readLocal<boolean|undefined>(bodyLabelsPreference,undefined):undefined)
  const d=useMemo(()=>typeof bodyLabels==='boolean'?{...display,orbitLabels:bodyLabels}:display,[display,bodyLabels])
  const [t,setT]=useState(initial?.time??startingPlanetaryTime(e.slug,p)),time=useRef(t)
  const [playing,setPlaying]=useState(false),[speed,setSpeed]=useState(initial?.animation?.speed??1),[reverse,setReverse]=useState(initial?.animation?.reverse??false),[loop,setLoop]=useState(initial?.animation?.loop??true)
  const [comparison,setComparison]=useState<Comparison|undefined>(initial?.comparison),[motion,setMotion]=useState<ParameterMotion|undefined>(initial?.motion)
  const [classroom,setClassroom]=useState(()=>new URLSearchParams(window.location.search).get("present")==="1"),[note,setNote]=useState(""),[gridCell,setGridCell]=useState("")
  const [toolsOpen,setToolsOpen]=useState(false),[directMode,setDirectMode]=useState(true),[siteTool,setSiteTool]=useState(0),[numberInfo,setNumberInfo]=useState("")
  const interacting=useRef<number|null>(null)
  const second=comparison?bySlug[comparison.slug]:undefined
  const [editedPair,setEditedPair]=useState("hue0-1")
  const [layers,setLayers]=useState<ArtworkLayer[]>(initial?.layers??[])
  const [past,setPast]=useState<Params[]>([]),[future,setFuture]=useState<Params[]>([])
  const [sketch,setSketch]=useState<Point[]>(initial?.sketch??[]),[compare,setCompare]=useState<Params|undefined>(initial?.compare)
  const [patternUndo,setPatternUndo]=useState<Point[][]>([])
  const [patternRedo,setPatternRedo]=useState<Point[][]>([])
  const [previousSketch,setPreviousSketch]=useState<Point[]|null>(null),[orbitTrace,setOrbitTrace]=useState(false)
  const [natureHover,setNatureHover]=useState<string>(),[natureSelection,setNatureSelection]=useState<string>()
  const [naturePan,setNaturePan]=useState(false)
  const naturePointerStart=useRef<Point|undefined>(undefined)
  useEffect(()=>()=>{
    if(e.id===39)disposeReactionField()
    if(e.id===34||e.id===35||e.id===38)disposeNatureDepth()
  },[e.id])
  const [canvasSize,setCanvasSize]=useState<[number,number]>([1,1])
  const [stats,setStats]=useState<string[]>([]),[cursor,setCursor]=useState<Point|null>(null),[drawMode,setDrawMode]=useState([23,39,52,60].includes(e.id))
  const [left,setLeft]=useState(true),[right,setRight]=useState(()=>openLesson||!isCurveStudio(e.category.slug)),[mobile,setMobile]=useState(false),[lesson,setLesson]=useState(openLesson)
  const [actionsOpen,setActionsOpen]=useState(false)
  const [parametersExpanded,setParametersExpanded]=useState(false)
  const [driftComparison,setDriftComparison]=useState<{params:Params;time:number;results:ReturnType<typeof compareGravityDrift>}>()
  const actionsToggle=useRef<HTMLButtonElement>(null)
  const parametersToggle=useRef<HTMLButtonElement>(null)
  const parameterSheet=useRef<HTMLElement>(null)
  const [bookmarks,setBookmarks]=useState(()=>readLocal<{id:string;name:string;display:Display;params:Params}[]>("bookmarks-"+e.slug,[]))
  const [modal,setModal]=useState(''),[name,setName]=useState(initial?.name??e.name),[savedId,setSavedId]=useState(initial?.id)
  const [exportWidth,setExportWidth]=useState(1920),[customWidth,setCustomWidth]=useState(1800),[customHeight,setCustomHeight]=useState(1200),[aspect,setAspect]=useState('16:9'),[paper,setPaper]=useState('#0d102b')
  const [transparent,setTransparent]=useState(false),[includeGlow,setIncludeGlow]=useState(true),[includeGrid,setIncludeGrid]=useState(true),[includeFormula,setIncludeFormula]=useState(false),[brand,setBrand]=useState(false)
  const [recording,setRecording]=useState(false),[morph,setMorph]=useState(initial?.animation?.morph??false)
  const canvas=useRef<HTMLCanvasElement>(null),area=useRef<HTMLDivElement>(null),visible=useRef(true)
  const pointers=useRef(new Map<number,Point>()),draft=useRef<Point[]>([]),recorder=useRef<MediaRecorder|null>(null)
  const cameraFrame=useRef<number|null>(null)
  const cancelCameraTransition=()=>{
    if(cameraFrame.current!==null)cancelAnimationFrame(cameraFrame.current)
    cameraFrame.current=null
  }
  useEffect(()=>cancelCameraTransition,[])
  const computed=useGeometryWorker(e.id,p,t,sketch)
  const availablePairs=pairKeys.filter(([a,b])=>a<p.count&&(b<p.count||b===8))
  const selectedPair=availablePairs.find(([a,b])=>editedPair==='hue'+a+'-'+b)??availablePairs[0]
  const pairId=selectedPair?'hue'+selectedPair.join('-'):''
  const orbitViewAvailable=Object.hasOwn(e.defaults,'orbitView')
  const orbitCamera=orbitViewAvailable&&p.orbitView===1
  const [autoRotate,setAutoRotate]=useState(false)
  const [rotationSpeed,setRotationSpeed]=useState(30)
  useEffect(()=>{
    if(!orbitCamera||!autoRotate)return
    let frame=0,previous:number|undefined
    const rotate=(now:number)=>{
      const elapsed=previous===undefined?0:Math.min(now-previous,50)
      previous=now
      if(elapsed&&!document.hidden&&cameraFrame.current===null&&pointers.current.size===0){
        setP(params=>({...params,cameraAzimuth:(params.cameraAzimuth+rotationSpeed*elapsed/1000)%360}))
      }
      frame=requestAnimationFrame(rotate)
    }
    frame=requestAnimationFrame(rotate)
    return ()=>cancelAnimationFrame(frame)
  },[orbitCamera,autoRotate,rotationSpeed])
  const orbitViewKeys=['orbitView','cameraAzimuth','cameraElevation']
  const moonSlot=e.id===1?[p.a,p.b].indexOf(moonIndex):
    e.id===2?Array.from({length:p.count},(_,i)=>p['p'+i]).indexOf(moonIndex):e.slug===lunarStitchSlug?1:-1
  const availableControls=e.controls.filter(c=>!c.hidden&&(!['cameraAzimuth','cameraElevation'].includes(c.id)||orbitCamera)&&(e.id!==6||c.id!=='period'||p.periodModel===1)&&(e.id!==3||!['numerator','denominator'].includes(c.id)||p.ratio===5)&&(e.id!==2||(!/^p[0-7]$/.test(c.id)||+c.id[1]<p.count)&&(!['pairA','pairB'].includes(c.id)||p.network===4)))
  const priority=['f','strength','m','n','shape','view','size','grains','mix']
  const chaosInitialIds=new Set(['x','y','z','a1','a2','w1','w2','epsilon'])
  const chaosSimulationIds=new Set(['dt','steps','burn','trail','count','dot','view','projection','yaw','pitch'])
  const chaosCore=chaosStudio?availableControls.filter(c=>!chaosInitialIds.has(c.id)&&!chaosSimulationIds.has(c.id)):[]
  const chaosInitial=chaosStudio?availableControls.filter(c=>chaosInitialIds.has(c.id)):[]
  const chaosSimulation=chaosStudio?availableControls.filter(c=>chaosSimulationIds.has(c.id)):[]
  const shadingControls=['material','opacity','exposure','color']
  const geometryViewControls=['spin','overlay']
  const geometryCameraControls=['yaw','pitch','roll','projection']
  const geometryControls=geometryLab?availableControls.filter(control=>geometryTab==='Shading'?shadingControls.includes(control.id):geometryTab==='Display'?geometryViewControls.includes(control.id):![...shadingControls,...geometryViewControls,...geometryCameraControls].includes(control.id)):[]
  const controls=geometryLab?geometryControls:e.id===48?[...availableControls].sort((a,b)=>priority.indexOf(a.id)-priority.indexOf(b.id)):chaosStudio?[...chaosCore,...chaosInitial,...chaosSimulation]:availableControls
  const firstNumberOption=numberTheory?controls.find(c=>c.choices)?.id:undefined
  const mesh=e.id>=72&&e.dimension===3
  const [gpuView,setGpuView]=useState<typeof import("./phase3/three-view.ts")>()
  useEffect(()=>{if(!mesh)return;let active=true;void import("./phase3/three-view.ts").then(module=>{if(active)setGpuView(module)}).catch(()=>undefined);return ()=>{active=false}},[mesh])
  const raster=!e.vector&&e.id!==28,maxZoom=e.id===31?4:[24,25].includes(e.id)?10000:12
  const seek=(v:number)=>{time.current=clamp(v,0,1);setT(time.current)}
  const style=<K extends keyof Display>(k:K,v:Display[K])=>setD(old=>({...old,[k]:v}))
  const resetView=()=>{cancelCameraTransition();setD(old=>({...old,x:0,y:0,zoom:1}))}
  const checkpoint=()=>{cancelCameraTransition();setPast(list=>[...list.slice(-39),p]);setFuture([])}
  const change=(value:Params)=>{checkpoint();setP(value)}
  const transitionOrbitCamera=(azimuth:number,elevation:number,fit=false)=>{
    setAutoRotate(false)
    checkpoint()
    const startYaw=p.cameraAzimuth,startPitch=p.cameraElevation
    const turn=((azimuth-startYaw+540)%360)-180
    const start=performance.now()
    const duration=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:420
    const interpolate=(from:number,to:number,progress:number)=>from+(to-from)*progress
    const frame=(now:number)=>{
      const fraction=duration?clamp((now-start)/duration,0,1):1
      const eased=fraction*fraction*(3-2*fraction)
      setP(old=>({...old,
        cameraAzimuth:fraction===1?azimuth:(startYaw+turn*eased+360)%360,
        cameraElevation:fraction===1?elevation:interpolate(startPitch,elevation,eased),
      }))
      if(fit)setD(old=>({...old,x:d.x*(1-eased),y:d.y*(1-eased),zoom:fraction===1?1:interpolate(d.zoom,1,eased)}))
      cameraFrame.current=fraction<1?requestAnimationFrame(frame):null
    }
    if(duration)cameraFrame.current=requestAnimationFrame(frame)
    else frame(start)
  }

  const preset=(value:Params,keepOrbitView=true)=>{change(orbitViewAvailable&&keepOrbitView?{...value,orbitView:p.orbitView,cameraAzimuth:p.cameraAzimuth,cameraElevation:p.cameraElevation}:value);setSketch([]);if(natureStudio)setPreviousSketch(null);if(symmetryStudio){setPatternUndo([]);setPatternRedo([])}resetView();seek(startingPlanetaryTime(e.slug,value))}
  const playback=()=>{if(!playing&&((!reverse&&t===1)||(reverse&&t===0)))seek(reverse?1:0);setPlaying(!playing)}
  const [visualOpen,setVisualOpen]=useState(true)
  const orbitNames=planetary&&e.id<8?orbitBodyNames(e.id,p):[]
  const showCosmic=!classroom&&(frame!=='sun'||compareFrames)
  const showFrameViews=planetary&&e.id<4&&!classroom
  const nextFrame=cosmicFrames[cosmicFrames.indexOf(frame)+1] as CosmicFrame|undefined
  const clock={years:cosmicYears,setYears:setCosmicYears}
  const leaveSolar=()=>{
    sunScroll.current=window.scrollY
    if(!extendedSolar)setCosmicYears(time.current*p.years)
  }
  useLayoutEffect(()=>{
    if(showCosmic||sunScroll.current===undefined)return
    window.scrollTo({top:sunScroll.current,behavior:'instant'})
    sunScroll.current=undefined
  },[showCosmic])
  const syncSolar=()=>{
    const outside=cosmicYears>p.years
    setExtendedSolar(outside)
    setSolarSnapshotOpen(false)
    if(!outside)seek(cosmicYears/p.years)
  }
  const selectFrame=(selected:CosmicFrame,reveal=false)=>{
    if(frame===selected&&!compareFrames)return
    if(frame==='sun'&&!showCosmic)leaveSolar()
    if(selected==='sun')syncSolar()
    setPlaying(false);setMobile(false);setActionsOpen(false)
    setCompareFrames(false);setRevealFrame(reveal);setFrame(selected)
  }
  const goToTourStep=(step:number)=>{
    setPlaying(false)
    setTourStep(step)
    selectFrame(cosmicFrames[step],step>0)
  }
  const curveStudio=isCurveStudio(e.category.slug)
  const [showcase,setShowcase]=useState(()=>e.slug==='hypotrochoid'&&!initial)
  const [gallery,setGallery]=useState<'current'|'all'>('current')
  const [layerSource,setLayerSource]=useState(e.slug)
  const studioExperiments=experiments.filter(v=>v.category===e.category)
  const rose=e.slug==='venus-rose'
  const stitching=rose||e.slug===lunarStitchSlug
  const venusTransits=e.slug==='venus-transits'
  const conjunctionIndex=venusTransits?Math.min(p.passes-1,Math.floor(t*p.passes)):0
  const backLabel=stitching?'Previous connection':venusTransits?'Previous conjunction':'Step back'
  const forwardLabel=stitching?'Next connection':venusTransits?'Next conjunction':'Step forward'
  const orbit=e.id<4||stitching?orbitSampling(p):undefined
  const gravity=e.id===4||e.id===5
  const sweep=e.id===6?keplerSweep(p):undefined
  const tickSpacing=rose?Math.max(1,Math.ceil(p.years/10)):1
  const yearTicks=rose?Array.from({length:Math.floor(p.years/tickSpacing)},(_,index)=>(index+1)*tickSpacing):[]
  const timelineValue=orbit?(t*p.years).toFixed(2)+' of '+p.years.toFixed(2)+' Earth years':
    gravity?(Math.round(t*gravitySteps)*p.dt).toFixed(2)+' of '+(gravitySteps*p.dt).toFixed(2)+' requested time units':
    e.id===6?(t*keplerPeriod(p)).toFixed(1)+' of '+keplerPeriod(p).toFixed(1)+' days':
    e.id===7?(t*4*p.revolution).toFixed(2)+' of '+(4*p.revolution).toFixed(2)+' revolutions':
    continuousChaos?(Math.round(t*p.steps)*p.dt).toFixed(2)+' / '+(p.steps*p.dt).toFixed(2)+' time units':
    chaosStudio&&e.id===70?'Generation '+Math.round(p.steps*t):
    e.id===68&&p.view===2?Math.round(t*100)+'% of parameter sweep':
    chaosStudio?'Step '+Math.round(p.steps*t):
    venusTransits?'Pass '+(conjunctionIndex+1)+' / '+p.passes:
    Math.round(t*100)+'%'
  const pauseAt=(value:number)=>{setPlaying(false);seek(value)}
  const stepTimeline=(direction:number)=>{
    if(stitching&&orbit){
      const interval=p.interval*orbit.stride/orbit.horizon
      const sample=t/interval
      const next=direction>0?Math.floor(sample+1e-9)+1:Math.ceil(sample-1e-9)-1
      pauseAt(next*interval)
      return
    }
    if(venusTransits){
      pauseAt((clamp(conjunctionIndex+direction,0,p.passes-1)+.5)/p.passes)
      return
    }
    pauseAt(t+direction*(e.id===70?1/Math.max(1,p.steps):.01))
  }
  const closeParameters=()=>{
    setMobile(false)
    parametersToggle.current?.focus({preventScroll:true})
  }
  const watchFormation=()=>{
    seek(0)
    style('history',true)
    setReverse(false)
    setLoop(false)
    setPlaying(true)
  }
  const focusZoom=(factor:number,ax=0,ay=0)=>setD(old=>{
    const zoom=clamp(old.zoom*factor,.2,maxZoom),f=zoom/old.zoom
    return {...old,zoom,x:old.x*f+ax*(1-f),y:old.y*f+ay*(1-f)}
  })
  useEffect(()=>{
    const io=new IntersectionObserver(([entry])=>{visible.current=entry.isIntersecting})
    io.observe(area.current!)
    const node=canvas.current!
    const wheel=(ev:WheelEvent)=>{
      ev.preventDefault()
      const b=node.getBoundingClientRect()
      focusZoom(Math.exp(-ev.deltaY*.0017),(ev.clientX-b.left)/b.width-.5,(ev.clientY-b.top)/b.height-.5)
    }
    node.addEventListener('wheel',wheel,{passive:false})
    return ()=>{io.disconnect();node.removeEventListener('wheel',wheel);if(recorder.current?.state==='recording')recorder.current.stop()}
  },[maxZoom])
  useEffect(()=>{
    if(!playing)return
    let frame=0,last=0
    const tick=(now:number)=>{
      const dt=Math.min(now-(last||now),90);last=now
      if(visible.current&&!document.hidden){
        let value=time.current+dt*speed/(motion?1000*motion.seconds:12500)*(reverse?-1:1)
        if(value>1||value<0){if(loop)value=(value+1)%1;else setPlaying(false)}
        seek(value)
      }
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[playing,speed,reverse,loop,motion])
  useEffect(()=>{
    const node=canvas.current!,ctx=node.getContext('2d')!
    const draw=()=>{
      if(natureStudio&&document.hidden)return
      const scale=Math.min(devicePixelRatio||1,natureStudio&&!playing?2:1.65),w=Math.max(1,Math.round(node.clientWidth*scale)),h=Math.max(1,Math.round(node.clientHeight*scale))
      if(node.width!==w||node.height!==h){node.width=w;node.height=h;if(fractal)setCanvasSize([w,h])}
      const animationControl=motion&&e.controls.find(c=>c.id===motion.parameter)
      const animated=motion&&animationControl?{...p,[motion.parameter]:parameterAt(animationControl,motion,t)}:p
      const interpolated=morph&&compare?morphParameters(e.controls,compare,p,t):animated
      const reflect=(value:number,min:number,max:number)=>value<min?2*min-value:value>max?2*max-value:value
      const autoAnimate=playing&&!motion&&!morph
      const model=autoAnimate&&e.id===25?{
        ...p,cx:reflect(p.cx+.068*Math.sin(t*Math.PI*2),-1.5,1.5),cy:reflect(p.cy+.04*(Math.cos(t*Math.PI*2)-1),-1.2,1.2),
      }:autoAnimate&&e.id===31?{...p,yaw:p.yaw+t*360}:
        !motion&&!morph&&classroom&&natureStudio&&hasNatureDepth(e.id,p,d)?{...p,yaw:((p.yaw??23)+t*80)%360}:interpolated
      const display=playing&&e.id===24?{...d,zoom:Math.min(maxZoom,d.zoom*2**(3*t))}:d
      const current=!motion&&!morph&&computed?.params===p&&computed.sketch===sketch&&(playing||computed.time===t)?computed:undefined
      const rendered=mesh&&!comparison?gpuView?.drawThree(ctx,w,h,e.id,model,display,t):null
      const result=rendered??(comparison&&second?renderComparison(ctx,w,h,{e,p:model,sketch,layers},{e:second,p:comparison.params,sketch:comparison.sketch,layers:[]},display,t):renderArtwork(ctx,w,h,e,model,display,current?.time??t,sketch,layers,{compare:morph?undefined:compare,scene:current?.scene,showcase,workspace:true}))
      const fields=result??(e.id===24?['Zoom '+display.zoom.toFixed(2)+'×','Bookmark '+(p.location+1)]:e.id===25?['Zoom '+display.zoom.toFixed(2)+'×','c = '+model.cx.toFixed(3)+' + ('+model.cy.toFixed(3)+')i']:[])
      setStats(old=>old.join('|')===fields.join('|')?old:fields)
      if(draft.current.length>1){
        const side=Math.min(w,h)*.89*d.zoom
        ctx.beginPath()
        draft.current.forEach(([x,y],i)=>{
          const [a,b]=e.id===39?[(.5+d.x)*w+x*side/2,(.5+d.y)*h-y*side/2]:[(x*.46+.5)*w,(.5-y*.46)*h]
          if(i)ctx.lineTo(a,b)
          else ctx.moveTo(a,b)
        })
        ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.stroke()
      }
    }
    const frame=requestAnimationFrame(draw),observer=new ResizeObserver(draw);observer.observe(node)
    if(natureStudio)document.addEventListener('visibilitychange',draw)
    return ()=>{cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',draw)}
  },[p,d,t,e,sketch,compare,playing,maxZoom,computed,morph,layers,comparison,second,motion,mesh,gpuView,showcase,classroom,natureStudio])
  const patternCheckpoint=()=>{
    setPatternUndo(history=>[...history.slice(-29),sketch])
    setPatternRedo([])
  }
  const restorePattern=(direction:'undo'|'redo')=>{
    const history=direction==='undo'?patternUndo:patternRedo
    if(!history.length)return
    setSketch(history.at(-1)!)
    if(direction==='undo'){
      setPatternUndo(history.slice(0,-1))
      setPatternRedo(next=>[...next,sketch])
    }else{
      setPatternRedo(history.slice(0,-1))
      setPatternUndo(next=>[...next,sketch])
    }
    setPlaying(false);seek(1)
  }
  const coordinates=(ev:PE):Point=>{
    const b=ev.currentTarget.getBoundingClientRect()
    const x=ev.clientX-b.left-b.width/2,y=ev.clientY-b.top-b.height/2
    if(symmetryStudio&&d.symmetryTilt){
      const determinant=.76-.18*.12
      return [.5+(x*.76-y*.18)/determinant/b.width,.5+(y-x*.12)/determinant/b.height]
    }
    return [.5+x/b.width,.5+y/b.height]
  }
  const drawPoint=([x,y]:Point):Point=>{
    if(e.id!==39)return [(x-.5)/.46,(.5-y)/.46]
    const node=canvas.current!,width=node.clientWidth,height=node.clientHeight
    const size=Math.min(width,height)*.89*d.zoom
    return [(x-.5-d.x)*2*width/size,(.5-y+d.y)*2*height/size]
  }
  const inBrushBounds=([x,y]:Point)=>e.id!==39||Math.abs(x)<=1&&Math.abs(y)<=1
  const direct=[41,50,57,58,63,69,70].includes(e.id)&&directMode&&!comparison
  function modelPoint([x,y]:Point,field=false):Point{
    const width=canvas.current!.clientWidth,height=canvas.current!.clientHeight
    const size=Math.min(width,height)*(field?.89:.79)*d.zoom
    return [clamp((x-.5-d.x)*2*width/size,-.99,.99),clamp((.5-y+d.y)*2*height/size,-.99,.99)]
  }
  const inspectNature=([x,y]:Point)=>{
    if(e.id!==32&&e.id!==33)return
    const node=canvas.current!,w=node.clientWidth,h=node.clientHeight
    const {paths}=geometry(e.id,p,t,sketch)
    return natureHit(paths,fitted(paths,w,h,d),x*w,y*h)
  }
  const down=(ev:PE<HTMLCanvasElement>)=>{
    ev.currentTarget.setPointerCapture(ev.pointerId)
    const point=coordinates(ev);pointers.current.set(ev.pointerId,point)
    if(direct&&pointers.current.size===1){
      const [x,y]=modelPoint(point,e.id===50)
      if(e.id===70){
        const ix=Math.max(0,Math.min(p.size-1,Math.floor((x+1)*p.size/2))),iy=Math.max(0,Math.min(p.size-1,Math.floor((1-y)*p.size/2)))
        setPreviousSketch(sketch);setGridCell(ix+','+iy);setSketch([...sketch,[(ix+.5)*2/p.size-1,1-(iy+.5)*2/p.size]].slice(-6000) as Point[])
        setPlaying(false);seek(0)
      }else if(e.id===69){
        const vertices=regular(p.vertices,1,p.rotation*rad).map((v,i)=>sketch[i]??v)
        const closest=vertices.findIndex(([a,b])=>Math.hypot(a-x,b-y)<.17)
        if(closest>=0){interacting.current=closest;setPreviousSketch(sketch);setSketch(vertices)}
      }else if(e.id===41){
        const node=canvas.current!,points=ulam(Math.round(p.count),!!p.cw)
        const project=fitted([{role:'bounds',points}],node.clientWidth,node.clientHeight,d)
        let closest=Infinity,chosen=-1
        points.forEach((cell,i)=>{const [xx,yy]=project(cell),distance=Math.hypot(xx-point[0]*node.clientWidth,yy-point[1]*node.clientHeight);if(distance<closest){closest=distance;chosen=i}})
        if(chosen>=0&&closest<19){
          const value=Math.round(p.start)+chosen,prime=sieve(value)[value]
          let v=value
          const factors=[]
          for(let i=2;i*i<=v;i++)while(v%i===0){factors.push(i);v/=i}
          if(v>1)factors.push(v)
          setNumberInfo(prime?value+' is prime':value===1?'1 is neither prime nor composite':value+' = '+factors.join(' × '))
        }
      }else if(e.id===63){
        const rawWidth=canvas.current!.clientWidth,rawHeight=canvas.current!.clientHeight
        const s=Math.min(rawWidth,rawHeight)*.79*d.zoom
        const pt:Point=[(point[0]-.5-d.x)*2*rawWidth/s,(.5-point[1]+d.y)*2*rawHeight/s]
        if(Math.abs(pt[0])<=p.scale&&Math.abs(pt[1])<=p.scale){patternCheckpoint();setSketch([...sketch,pt].slice(-1500))}
      }else if(e.id===50){
        const nearest=Array.from({length:p.count},(_,i)=>i).sort((a,b)=>Math.hypot(x-p['x'+a],y-p['y'+a])-Math.hypot(x-p['x'+b],y-p['y'+b]))[0]
        if(nearest!==undefined&&Math.hypot(x-p['x'+nearest],y-p['y'+nearest])<.22){checkpoint();interacting.current=nearest}
      }else{
        const points=seedPoints(p,sketch,p.boundary??0)
        const nearby=points.findIndex(([a,b])=>Math.hypot(x-a,y-b)<.105)
        if(siteTool===1&&points.length<90){patternCheckpoint();setSketch([...points,[x,y]])}
        else if(siteTool===2&&nearby>=0&&points.length>3){patternCheckpoint();setSketch(points.filter((_,i)=>i!==nearby))}
        else if(siteTool===0&&nearby>=0){patternCheckpoint();interacting.current=nearby;setSketch(points)}
      }
      return
    }
    if(natureStudio&&pointers.current.size===1)naturePointerStart.current=point
    if(orbitCamera&&pointers.current.size===1)checkpoint()
    if(drawMode&&pointers.current.size===1){
      const start=drawPoint(point)
      if(inBrushBounds(start)){setPlaying(false);draft.current=[start]}
    }
  }
  const move=(ev:PE<HTMLCanvasElement>)=>{
    const next=coordinates(ev),old=pointers.current.get(ev.pointerId)
    if([24,25].includes(e.id))setCursor(next)
    if(!old){
      if(e.id===32||e.id===33)setNatureHover(inspectNature(next))
      return
    }
    const other=[...pointers.current].find(([id])=>id!==ev.pointerId)?.[1]
    pointers.current.set(ev.pointerId,next)
    if(other){
      draft.current=[]
      const before=Math.hypot(old[0]-other[0],old[1]-other[1])
      if(before>.001)focusZoom(Math.hypot(next[0]-other[0],next[1]-other[1])/before,(next[0]+other[0])/2-.5,(next[1]+other[1])/2-.5)
      setD(v=>({...v,x:v.x+(next[0]-old[0])/2,y:v.y+(next[1]-old[1])/2}))
    }else if(direct){
      const index=interacting.current
      if(e.id===70){
        const [x,y]=modelPoint(next),i=Math.floor((x+1)*p.size/2),j=Math.floor((1-y)*p.size/2),cell=i+','+j
        if(cell!==gridCell){setGridCell(cell);setSketch(values=>[...values,[(i+.5)*2/p.size-1,1-(j+.5)*2/p.size]].slice(-6000) as Point[])}
      }else if(index!==null){
        const [x,y]=modelPoint(next,e.id===50)
        if(e.id===50)setP(values=>({...values,['x'+index]:clamp(x,-.95,.95),['y'+index]:clamp(y,-.95,.95)}))
        else setSketch(values=>values.map((p,i)=>i===index?[x,y]:p))
      }
    }else if(drawMode&&draft.current.length<6000){
      const point=drawPoint(next)
      if(!inBrushBounds(point))return
      draft.current.push(point)
      if(!inBrushBounds(drawPoint(old)))return
      const node=canvas.current!,ctx=node.getContext('2d')!
      ctx.beginPath();ctx.moveTo(old[0]*node.width,old[1]*node.height);ctx.lineTo(next[0]*node.width,next[1]*node.height)
      ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke()
    }else if(orbitCamera){
      setP(v=>({...v,
        cameraAzimuth:(v.cameraAzimuth+360*(next[0]-old[0])+360)%360,
        cameraElevation:clamp(v.cameraElevation+180*(next[1]-old[1]),-90,90),
      }))
    }else if((natureStudio&&!naturePan&&hasNatureDepth(e.id,p,d))||[31,64,66].includes(e.id)||mesh&&!geometryPan)setP(v=>({...v,yaw:(v.yaw+480*(next[0]-old[0])+360)%360,pitch:clamp(v.pitch+200*(next[1]-old[1]),-80,80)}))
    else if(!drawMode)setD(v=>({...v,x:v.x+next[0]-old[0],y:v.y+next[1]-old[1]}))
  }
  const up=(ev:PE<HTMLCanvasElement>)=>{
    const start=naturePointerStart.current
    if(start&&pointers.current.size===1&&(e.id===32||e.id===33)){
      const point=coordinates(ev)
      if(Math.hypot(point[0]-start[0],point[1]-start[1])<.008)setNatureSelection(inspectNature(point))
    }
    naturePointerStart.current=undefined
    pointers.current.delete(ev.pointerId);interacting.current=null
    if(draft.current.length>2||(e.id===39&&draft.current.length)){if(symmetryStudio)patternCheckpoint();setPreviousSketch(sketch);setSketch(e.id===39?[...sketch,...draft.current.filter((_,i)=>i%12===0)].slice(-75):draft.current);seek(1)}
    draft.current=[]
  }
  const config=():Configuration=>({version:1,slug:e.slug,params:p,display:d,time:t,sketch,compare,comparison,motion,layers,animation:{speed,reverse,loop,morph}})
  async function saveCurrent(){
    if(!name.trim())return
    const thumb=document.createElement('canvas');thumb.width=360;thumb.height=240
    if(comparison&&second)renderComparison(thumb.getContext('2d')!,360,240,{e,p,sketch,layers},{e:second,p:comparison.params,sketch:comparison.sketch,layers:[]},d,t,true)
    else renderArtwork(thumb.getContext('2d')!,360,240,e,p,d,t,sketch,layers,{preview:true,compare})
    const id=savedId??crypto.randomUUID()
    try{await save({...config(),name:name.trim(),id,updated:Date.now(),thumb:thumb.toDataURL('image/webp',.86),collection:initial?.collection??''});setSavedId(id);setModal('');announce('Creation saved.')}
    catch{announce('Creation could not be saved.')}
  }
  async function share(){
    const url=new URL(experimentPath(e),window.location.origin),value=config()
    const text=JSON.stringify({...value,sketch:[],layers:undefined})
    if(text.length>10000){configDownload(value);return}
    url.searchParams.set('configuration',text)
    try{await navigator.clipboard.writeText(url.toString());announce(value.sketch.length?'Parameter link copied. Use JSON to include your drawing.':'Experiment link copied.')}
    catch{configDownload(value)}
  }
  function exportFile(format:string){
    if(format==='rle'){
      download(new Blob([lifeRLE(p,sketch)],{type:'text/plain'}),e.slug+'.rle');return
    }
    if(['glb','gltf','obj','stl'].includes(format)){
      try{download(gpuView!.meshFile(modelFor(e.id,p,t),format),e.slug+'.'+format)}
      catch(error){announce(error instanceof Error?error.message:'Mesh export failed.')}
      return
    }
    if(format==='wav'){download(makeWaveFile(e.id,p,sketch),e.slug+'.wav');return}
    if(format==='csv'){
      const model=geometry(e.id,p,t,sketch),lines=['path,index,x,y']
      model.paths.filter(path=>path.role!=='bounds').forEach((path,i)=>path.points.forEach(([x,y],j)=>lines.push([i,j,x,y].join(','))))
      download(new Blob([lines.join('\n')],{type:'text/csv'}),e.slug+'.csv');return
    }
    if(format==='json'){configDownload(config());return}
    const [a,b]=aspect.split(':').map(Number),w=exportWidth||customWidth,h=exportWidth?Math.round(w*b/a):customHeight
    const view={...d,fractalQuality:undefined,grid:includeGrid?d.grid:0,glow:includeGlow?d.glow:0}
    if(format==='svg'){
      const artwork=svgArtwork(e,p,view,t,sketch,compare,layers,{width:w,height:h,transparent,background:paper,formula:includeFormula,branding:brand})
      download(new Blob([artwork],{type:'image/svg+xml'}),e.slug+'.svg')
      return
    }
    const out=document.createElement('canvas');out.width=w;out.height=h
    const ctx=out.getContext('2d')!
    if(comparison&&second)renderComparison(ctx,w,h,{e,p,sketch,layers},{e:second,p:comparison.params,sketch:comparison.sketch,layers:[]},view,t)
    else if(!mesh||!gpuView?.drawThree(ctx,w,h,e.id,p,view,t,{transparent,background:paper}))renderArtwork(ctx,w,h,e,p,view,t,sketch,layers,{transparent,background:transparent?undefined:paper,compare})
    ctx.font=Math.round(w*.018)+'px sans-serif';ctx.fillStyle='#f4eaff'
    if(includeFormula)ctx.fillText(e.formula,w*.04,h*.08,w*.92)
    if(brand)ctx.fillText('MATHVERSE',w*.04,h*.94)
    out.toBlob(blob=>{if(blob)download(blob,e.slug+'.png');else announce('The browser could not export that image size.')})
  }
  const canRecord=typeof MediaRecorder!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function'&&MediaRecorder.isTypeSupported('video/webm')
  function record(){
    if(recording){recorder.current?.stop();return}
    const stream=canvas.current!.captureStream(30),chunks:Blob[]=[]
    try{
      const session=new MediaRecorder(stream,{mimeType:'video/webm'});recorder.current=session
      session.ondataavailable=event=>{if(event.data.size)chunks.push(event.data)}
      session.onstop=()=>{stream.getTracks().forEach(track=>track.stop());setRecording(false);if(chunks.length)download(new Blob(chunks,{type:'video/webm'}),e.slug+'.webm')}
      session.start();setRecording(true);if(!playing)playback()
    }catch{stream.getTracks().forEach(track=>track.stop());announce('WebM recording could not start.')}
  }
  const location=locations[p.location]??locations[0]
  const fractalZoom=playing&&e.id===24?Math.min(maxZoom,d.zoom*2**(3*t)):d.zoom
  const coordinateSpan=(e.id===24?location[2]:2.55)/fractalZoom
  const surfaceRatio=canvasSize[0]/canvasSize[1]
  const fractalCenter=[(e.id===24?location[0]:0)-d.x*coordinateSpan*surfaceRatio,(e.id===24?location[1]:0)+d.y*coordinateSpan]
  const complexLabel=(value:number[])=>value[0].toFixed(8)+(value[1]<0?' − ':' + ')+Math.abs(value[1]).toFixed(8)+'i'
  const cursorText=!numberTheory&&(!fractal||escapeTime)&&cursor&&canvas.current?(()=>{
    const span=(e.id===24?location[2]:2.55)/fractalZoom
    const x=(e.id===24?location[0]:0)+(cursor[0]-.5-d.x)*span*(fractal?surfaceRatio:canvas.current.width/canvas.current.height)
    const y=(e.id===24?location[1]:0)-(cursor[1]-.5-d.y)*span
    return [x,y] as Point
  })():null
  useEffect(()=>{
    const command=(event:Event)=>{
      const action=(event as CustomEvent<string>).detail
      if(action==='play')playback()
      if(action==='reset'){seek(0);setPlaying(false);resetView()}
      if(action==='glow')style('glow',d.glow?0:1)
      if(action==='equation')setRight(true)
      if(action==='save'||action==='export')setModal(action)
      if(action==='present')setClassroom(true)
    }
    window.addEventListener('mathverse-command',command)
    return ()=>window.removeEventListener('mathverse-command',command)
  },[playing,t,reverse,d.glow])
  useEffect(()=>{
    const key=(ev:KeyboardEvent)=>{
      if((ev.target as HTMLElement).closest('input,select,textarea,button,[contenteditable]')||ev.ctrlKey||ev.metaKey||ev.altKey)return
      if(ev.key.toLowerCase()==='p'){setClassroom(x=>!x);return}
      if(!classroom)return
      if(ev.code==='Space'){ev.preventDefault();playback()}
      if(ev.key==='Escape')setClassroom(false)
      if(ev.key==='ArrowRight'){ev.preventDefault();setPlaying(false);seek(t+.01)}
      if(ev.key==='ArrowLeft'){ev.preventDefault();setPlaying(false);seek(t-.01)}
    }
    window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key)
  },[classroom,t,playing,reverse])
  const rangeFill=(value:number,min:number,max:number)=>planetary||curveStudio||fractal||numberTheory||waveLab||symmetryStudio||chaosStudio||geometryLab||natureStudio?{'--range-fill':((value-min)/(max-min)*100)+'%'} as CSSProperties:undefined
  const paletteChoices=[...new Set([...Object.keys(palettes),...(natureStudio?Object.keys(naturePalettes):[]),'Custom'])]
  const selectPalette=(palette:string)=>natureStudio?
    setD(old=>({...old,palette,scientific:palette==='Scientific White'})):style('palette',palette)
  const visualProfile=<>
            <label>Visual profile<select aria-label="Visual profile" value={d.scientific?'scientific':d.glow>1.35?'cinematic':'artistic'} onChange={ev=>setD(old=>({...old,scientific:ev.target.value==='scientific',glow:ev.target.value==='scientific'?0:ev.target.value==='cinematic'?1.8:1,exposure:ev.target.value==='cinematic'?1.13:1}))}><option value="scientific">Scientific</option><option value="artistic">Artistic</option><option value="cinematic">Cinematic</option></select></label>
            <label>Palette<select aria-label="Palette" value={d.palette} onChange={ev=>selectPalette(ev.target.value)}>{paletteChoices.map(value=><option key={value}>{value}</option>)}</select></label>
            {!curveStudio&&d.palette==='Custom'&&<>{(['custom','customMiddle','customEnd'] as const).map((key,i)=><label key={key}>Gradient stop {i+1}<input type="color" value={d[key]??defaults[key]} onChange={ev=>style(key,ev.target.value)}/></label>)}</>}
  </>
  const showBodyLabels=d.orbitLabels!==false
  const labelControl=<label><input type="checkbox" checked={showBodyLabels} onChange={ev=>{
    const visible=ev.target.checked
    setBodyLabels(visible)
    try{writeLocal(bodyLabelsPreference,visible)}catch{/* Storage can be unavailable. */}
  }}/> Show body labels</label>
  const visualOptions=<>
            {!raster&&<><label>Grid<select value={d.grid} onChange={ev=>style('grid',+ev.target.value)}><option value="0">Off</option><option value="1">Cartesian</option><option value="2">Polar</option></select></label>
            <label>Construction guides<input type="checkbox" checked={d.construction} onChange={ev=>style('construction',ev.target.checked)}/></label></>}
            <label>Scientific mode<input type="checkbox" checked={d.scientific} onChange={ev=>style('scientific',ev.target.checked)}/></label>
            {(e.id<4||stitching)&&<label>Historical lines<input type="checkbox" checked={d.history} onChange={ev=>style('history',ev.target.checked)}/></label>}
  </>
  const visualSettings=<div className="display-settings">
    {!planetary&&<><h3><Sparkles size={15}/> Appearance</h3>{visualProfile}</>}
            <label>Glow<input type="range" min="0" max="2" step=".05" value={d.glow} style={rangeFill(d.glow,0,2)} onChange={ev=>style('glow',+ev.target.value)}/></label>
            <label>Exposure<input type="range" min=".2" max="2" step=".05" value={d.exposure} style={rangeFill(d.exposure,.2,2)} onChange={ev=>style('exposure',+ev.target.value)}/></label>
            {!raster&&<><label>Line opacity<input type="range" min=".05" max="1" step=".05" value={d.opacity} style={rangeFill(d.opacity,.05,1)} onChange={ev=>style('opacity',+ev.target.value)}/></label>
            <label>Line thickness<input type="range" min=".3" max="3" step=".05" value={d.thickness} style={rangeFill(d.thickness,.3,3)} onChange={ev=>style('thickness',+ev.target.value)}/></label></>}
    {natureStudio&&<>
      <label>Background color<input type="color" value={d.natureBackground??'#040717'} onChange={ev=>style('natureBackground',ev.target.value)}/></label>
      <label>Particle density<input type="range" min="0" max="1" step=".05" value={d.natureParticles??.72} onChange={ev=>style('natureParticles',+ev.target.value)}/></label>
      <label>Playback speed<select aria-label="Appearance playback speed" value={speed} onChange={ev=>setSpeed(+ev.target.value)}>{[.25,.5,1,1.5,2,4].map(value=><option key={value} value={value}>{value}×</option>)}</select></label>
      {!raster&&<>
        <label>Grid opacity<input type="range" min="0" max="1" step=".05" value={d.natureGrid??.26} onChange={ev=>style('natureGrid',+ev.target.value)}/></label>
        <label>Label size<input type="range" min=".7" max="1.8" step=".05" value={d.natureLabelSize??1} onChange={ev=>style('natureLabelSize',+ev.target.value)}/></label>
        <label>Show labels<input type="checkbox" checked={d.natureLabels!==false} onChange={ev=>style('natureLabels',ev.target.checked)}/></label>
        {e.id===33&&<label>Show measurements<input type="checkbox" checked={d.natureMeasurements!==false} onChange={ev=>style('natureMeasurements',ev.target.checked)}/></label>}
      </>}
      {[32,33,36,37].includes(e.id)&&<label>Trail length<input type="range" min="0" max=".4" step=".01" value={d.natureTrail??.15} onChange={ev=>style('natureTrail',+ev.target.value)}/></label>}
      {[34,35,38].includes(e.id)&&<>
        <label>Lighting<input type="range" min=".15" max="2" step=".05" value={d.natureLight??1} onChange={ev=>style('natureLight',+ev.target.value)}/></label>
        <label>Camera<select value={d.naturePerspective?'perspective':'orthographic'} onChange={ev=>style('naturePerspective',ev.target.value==='perspective')}><option value="orthographic">Orthographic</option><option value="perspective">Perspective</option></select></label>
      </>}
      {e.id===38&&<label>Transparent shell<input type="checkbox" checked={d.natureTransparent??false} onChange={ev=>style('natureTransparent',ev.target.checked)}/></label>}
    </>}
    {planetary?<>{labelControl}<details className="visual-more"><summary>More visual settings</summary>{visualProfile}{visualOptions}</details></>:visualOptions}
  </div>
  const addCurveLayer=()=>{
    const model=bySlug[layerSource]??e
    if(layers.length>=5)return
    setLayers([...layers,{
      id:crypto.randomUUID(),slug:model.slug,name:model.name,
      params:{...(model===e?p:model.defaults)},sketch:model===e?[...sketch]:[],
      visible:true,color:curveLayerColors[layers.length],opacity:.74,blend:'screen',
    }])
  }
  const curveLayers=<section className="panel curve-layer-panel">
    <div className="section-heading"><h2><Layers3 size={19}/> Layers</h2>
      <button type="button" className="button small" disabled={layers.length>=5} onClick={addCurveLayer}><Plus size={14}/> Add Layer</button>
    </div>
    <div className="layer-editor">
      <div className="curve-base-layer"><Flower2 size={18}/><strong>{e.name}</strong><span>Base</span></div>
      <label className="curve-layer-source">Layer source<select value={layerSource} onChange={event=>setLayerSource(event.target.value)}>
        <option value={e.slug}>Capture current curve</option>
        {curveFamilies.filter(family=>family.slug!==e.slug).map(family=><option key={family.slug} value={family.slug}>{family.label}</option>)}
      </select></label>
            {layers.map((layer,index)=>{
              const updateLayer=(patch:Partial<ArtworkLayer>)=>setLayers(list=>list.map(item=>item.id===layer.id?{...item,...patch}:item))
              return <div className="layer-row" key={layer.id}>
                <input aria-label={'Layer '+(index+1)+' visibility'} type="checkbox" checked={layer.visible} onChange={ev=>updateLayer({visible:ev.target.checked})}/>
                <input aria-label={'Layer '+(index+1)+' name'} value={layer.name} onChange={ev=>updateLayer({name:ev.target.value.slice(0,50)})}/>
                <input aria-label={'Layer '+(index+1)+' color'} type="color" value={layer.color} onChange={ev=>updateLayer({color:ev.target.value})}/>
                <button className="icon-button" title={'Remove '+layer.name} onClick={()=>setLayers(layers.filter(item=>item.id!==layer.id))}>×</button>
                <select aria-label={layer.name+' blending'} value={layer.blend} onChange={ev=>updateLayer({blend:ev.target.value as ArtworkLayer['blend']})}><option value="source-over">Normal</option><option value="screen">Screen</option><option value="lighter">Add</option></select>
                <input aria-label={layer.name+' opacity'} type="range" min="0" max="1" step=".05" value={layer.opacity} onChange={ev=>updateLayer({opacity:+ev.target.value})}/>
              </div>
            })}
    </div>
  </section>
  const curvePalette=<section className="panel curve-palette">
    <button className="section-toggle" aria-expanded={visualOpen} onClick={()=>setVisualOpen(!visualOpen)}><Palette size={18}/> Color Palette <ChevronDown size={16}/></button>
    {visualOpen&&<div className="curve-palette-body">
      <div className="curve-gradient" style={{background:'linear-gradient(90deg,'+(d.palette==='Custom'?[d.custom,d.customMiddle,d.customEnd]:palettes[d.palette]??palettes.Aurora).join(',')+')'}}/>
      <div className="curve-swatches" aria-label="Palette presets">{Object.entries(palettes).map(([name,colors])=>
        <button key={name} type="button" title={name} aria-label={name+' palette'} aria-pressed={d.palette===name} style={{background:'linear-gradient(135deg,'+colors.join(',')+')'}} onClick={()=>style('palette',name)}/>
      )}<button type="button" aria-label="Custom palette" aria-pressed={d.palette==='Custom'} onClick={()=>style('palette','Custom')}><Palette size={16}/></button></div>

      {d.palette==='Custom'&&<div className="curve-gradient-stops">{(['custom','customMiddle','customEnd'] as const).map((key,i)=><label key={key}>Stop {i+1}<input type="color" value={d[key]} onChange={event=>style(key,event.target.value)}/></label>)}</div>}
      <details className="curve-more"><summary>Display settings</summary><label className="curve-showcase">Showcase backdrop <input type="checkbox" checked={showcase} onChange={event=>setShowcase(event.target.checked)}/></label>{visualSettings}</details>
    </div>}
  </section>
  const fractalTools=fractal&&<>
    <section className="panel fractal-palettes">
      <div className="section-heading"><h2><Palette size={18}/> Color Schemes</h2></div>
      <div className="fractal-colors">{fractalColorNames.map(name=>
        <button key={name} type="button" aria-pressed={!d.scientific&&d.palette===name} onClick={()=>setD(old=>({...old,palette:name,scientific:false}))}>
          <i style={{background:'linear-gradient(125deg,'+palettes[name].join(',')+')'}}/>{name}
        </button>
      )}</div>
      <details className="fractal-more"><summary>Advanced color settings</summary>{visualSettings}</details>
    </section>
    <section className="panel fractal-quality">
      <div className="section-heading"><h2><Layers3 size={18}/> {raster?'Render Quality':'Display'}</h2></div>
      {escapeTime&&<div className="fractal-quality-buttons" aria-label="Render quality">{['Draft','Balanced','High','Ultra'].map((name,i)=>
        <button type="button" key={name} className="button small" aria-pressed={(d.fractalQuality??2)===i} onClick={()=>style('fractalQuality',i)}>{name}</button>
      )}</div>}
      {e.id===31&&<label>Render quality<select aria-label="Mandelbulb quality" value={p.quality} onChange={event=>change({...p,quality:+event.target.value})}><option value="1">Draft</option><option value="2">Balanced</option><option value="3">High</option></select></label>}
      <div className="fractal-quality-options">
        {escapeTime&&<label><input type="checkbox" checked={d.smoothFractal!==false} onChange={event=>style('smoothFractal',event.target.checked)}/> Smooth coloring</label>}
        <label><input type="checkbox" checked={d.glow>0} onChange={event=>style('glow',event.target.checked?studioDefaults.glow||1:0)}/> Glow</label>
        {!raster&&<label><input type="checkbox" checked={d.grid>0} onChange={event=>style('grid',event.target.checked?1:0)}/> Grid</label>}
      </div>
    </section>
    <section className="panel fractal-coordinates" id="fractal-coordinates">
      <div className="section-heading"><h2><Settings2 size={18}/> {escapeTime?'Coordinates & Info':'View & Stats'}</h2></div>
      <dl>
        {escapeTime&&<div><dt>Center</dt><dd>{complexLabel(fractalCenter)}</dd></div>}
        {escapeTime&&cursorText&&<div><dt>Cursor</dt><dd>{complexLabel(cursorText)}</dd></div>}
        {e.id===25&&<div><dt>Julia constant</dt><dd>{complexLabel([p.cx,p.cy])}</dd></div>}
        <div><dt>Zoom</dt><dd>{(fractalZoom*(e.id===24?locations[0][2]/location[2]:1)).toFixed(2)}×</dd></div>
        {escapeTime&&<div><dt>Pixel scale</dt><dd>{(coordinateSpan/canvasSize[1]).toExponential(2)} units/pixel</dd></div>}
        {!escapeTime&&stats.map(stat=><div key={stat}><dt>{stat}</dt></div>)}
      </dl>
      {escapeTime&&<button type="button" className="button small" onClick={()=>navigator.clipboard.writeText(complexLabel(fractalCenter)).then(()=>announce('Center copied.'),()=>announce('Clipboard access is unavailable.'))}>Copy center</button>}
    </section>
    <section className="panel fractal-export">
      <div className="section-heading"><h2><Camera size={18}/> Snapshot &amp; Export</h2></div>
      <div className="actions">
        <button className="button primary small" onClick={takeSnapshot}><Camera size={14}/> Snapshot</button>
        <button className="button small" onClick={()=>setModal('export')}><Download size={14}/> Export options</button>
        <button className="button small" onClick={()=>void share()}>Share link</button>
      </div>
    </section>
  </>
  function takeSnapshot(){canvas.current?.toBlob(file=>{if(file)download(file,e.slug+'.png')})}
  const zoomPreset=e.id===24?p.location:4
  const zoomModel=bySlug.mandelbrot
  const juliaModel=bySlug.julia
  const mapSpan=locations[0][2]
  const mapScale=coordinateSpan/mapSpan
  const mapX=.5+(fractalCenter[0]-locations[0][0])/(mapSpan*350/230)
  const mapY=.5-fractalCenter[1]/mapSpan
  const mapHalfWidth=mapScale*surfaceRatio*230/700
  const mapBounds={
    left:clamp(mapX-mapHalfWidth,0,1)*100+'%',
    right:(1-clamp(mapX+mapHalfWidth,0,1))*100+'%',
    top:clamp(mapY-mapScale/2,0,1)*100+'%',
    bottom:(1-clamp(mapY+mapScale/2,0,1))*100+'%',
  }
  const zoomArtwork=zoomModel.presets[zoomPreset||4]??zoomModel.presets[4]
  const fractalDiscover=fractal&&<>
    <section className="panel fractal-discover"><div className="section-heading"><h2><Sparkles size={18}/> {e.id===25?'Mandelbrot Set':'Julia Sets'}</h2></div>
      <a href={experimentPath(e.id===25?zoomModel:juliaModel)} className="fractal-discover-link">
        <Preview experiment={e.id===25?zoomModel:juliaModel}/>
        <span>{e.id===25?'Explore the set':'Explore complex constants'} <ArrowRight size={13}/></span>
      </a>
    </section>
    <section className="panel fractal-discover"><div className="section-heading"><h2><Expand size={18}/> Deep Zoom</h2></div>
      <a className="fractal-zoom-art" href={experimentPath(zoomModel)+'?preset='+(zoomPreset||4)} aria-label={'Explore '+zoomArtwork.name}>
        <Preview experiment={zoomModel} params={zoomArtwork.params}/><Play size={16} fill="currentColor"/>
      </a>
      <label className="fractal-zoom-select">Zoom preset<select value={zoomPreset} onChange={event=>{
        const index=+event.target.value
        if(e.id===24)preset(zoomModel.presets[index].params)
        else window.location.assign(experimentPath(zoomModel)+'?preset='+index)
      }}>{zoomModel.presets.map((entry,index)=><option key={entry.name} value={index}>{entry.name}</option>)}</select></label>
      {e.id!==24&&<a href={experimentPath(zoomModel)+'?preset=4'} className="fractal-deep-link">Open spiral detail <ArrowRight size={13}/></a>}
    </section>
  </>
  const fractalLibrary=fractal&&<section className="panel fractal-library" id="fractal-gallery">
      <div className="section-heading"><h2><Layers3 size={19}/> Fractal Library</h2><a className="button small" href="/fractals">View all</a></div>
      <div className="fractal-library-grid">{fractalExperiments.filter(model=>model!==e).map(model=><a className="preset" key={model.slug} href={experimentPath(model)}>
        <Preview experiment={model}/><span className="preset-title">{model.name}</span>
      </a>)}</div>
    </section>
  const openNumberLesson=()=>{
    setRight(true)
    setLesson(true)
    requestAnimationFrame(()=>document.getElementById('number-theory-lesson')?.scrollIntoView({block:'start'}))
  }
  useEffect(()=>{
    if(numberTheory&&openLesson){
      const frame=requestAnimationFrame(()=>document.getElementById('number-theory-lesson')?.scrollIntoView({block:'start'}))
      return ()=>cancelAnimationFrame(frame)
    }
  },[numberTheory,openLesson])
  const openChaosLesson=()=>{
    setRight(true)
    setLesson(true)
    requestAnimationFrame(()=>document.getElementById('chaos-lesson')?.scrollIntoView({block:'nearest'}))
  }
  const selectChaosView=(view:number)=>{
    setPlaying(false)
    if(Object.hasOwn(p,'view'))change({...p,view})
    area.current?.scrollIntoView({block:'nearest'})
  }
  const openSymmetryLesson=()=>{
    setRight(true)
    setLesson(true)
    requestAnimationFrame(()=>document.getElementById('symmetry-lesson')?.scrollIntoView({block:'nearest'}))
  }
  const copySymmetryFormula=()=>navigator.clipboard.writeText(e.formula).then(()=>announce('LaTeX copied.'),()=>announce('Clipboard access is unavailable.'))
  const geometryLayers=symmetryStudio&&<section className="panel symmetry-layers">
    <div className="section-heading"><h2><Layers3 size={18}/> Geometry Layers</h2></div>
    <label><Layers3 size={15}/> Pattern<input type="checkbox" checked={d.symmetryPattern!==false} onChange={event=>style('symmetryPattern',event.target.checked)}/></label>
    {e.id===56&&<label><Triangle size={15}/> Triangle divisions<input type="checkbox" checked={Boolean(p.mode)} onChange={event=>change({...p,mode:Number(event.target.checked)})}/></label>}
    {e.id===58&&<label><Hexagon size={15}/> Circumcircles<input type="checkbox" checked={Boolean(p.circles)&&d.construction} onChange={event=>{change({...p,circles:Number(event.target.checked)});if(event.target.checked)style('construction',true)}}/></label>}
    {e.id===59&&<label><Hexagon size={15}/> Construction circles<input type="checkbox" checked={Boolean(p.guides)&&d.construction} onChange={event=>{change({...p,guides:Number(event.target.checked)});if(event.target.checked)style('construction',true)}}/></label>}
    {e.id===60&&<label><Hexagon size={15}/> Mirror axes<input type="checkbox" checked={Boolean(p.axes&&p.reflect)&&d.construction} disabled={!p.reflect} onChange={event=>{change({...p,axes:Number(event.target.checked)});if(event.target.checked)style('construction',true)}}/></label>}
    {e.id===61&&<label><Hexagon size={15}/> Tile borders<input type="checkbox" checked={Boolean(p.edges)} onChange={event=>change({...p,edges:Number(event.target.checked)})}/></label>}
    {e.id===62&&<label><Hexagon size={15}/> Disk boundary<input type="checkbox" checked={d.construction} onChange={event=>style('construction',event.target.checked)}/></label>}
    {e.id===63&&<label><Hexagon size={15}/> Tile boundaries<input type="checkbox" checked={Boolean(p.grid)&&d.construction} onChange={event=>{change({...p,grid:Number(event.target.checked)});if(event.target.checked)style('construction',true)}}/></label>}
    {e.id===57&&<label><Shapes size={15}/> Delaunay dual<input type="checkbox" checked={p.view===2} onChange={event=>change({...p,view:event.target.checked?2:0})}/></label>}
    {e.id===58&&<label><Shapes size={15}/> Voronoi dual<input type="checkbox" checked={Boolean(p.dual)} onChange={event=>change({...p,dual:Number(event.target.checked)})}/></label>}
    {e.controls.some(control=>control.id==='vertices')&&<label><Sparkles size={15}/> {e.id===57||e.id===58?'Seed points':'Vertex markers'}<input type="checkbox" checked={Boolean(p.vertices)} onChange={event=>change({...p,vertices:Number(event.target.checked)})}/></label>}
    <label>Pattern opacity<input type="range" min=".05" max="1" step=".05" value={d.opacity} style={rangeFill(d.opacity,.05,1)} onChange={event=>style('opacity',+event.target.value)}/></label>
  </section>
  const openWaveLesson=()=>{
    setRight(true)
    setLesson(true)
    requestAnimationFrame(()=>document.getElementById('wave-lesson')?.scrollIntoView({block:'nearest'}))
  }
  const setChladniMode=(sand:boolean)=>{
    change({...p,view:sand?(p.shape?3:0):1})
    if(!playing)seek(sand?1:0)
  }
  const waveFormula=e.id===48
    ? (p.shape
      ? String.raw`C_{m,n}=\cos(m\pi r/L)\cos(n\theta),\quad r=\sqrt{x^2+y^2}`
      : String.raw`C_{m,n}=\cos(ma)\cos(nb)-\cos(na)\cos(mb),\quad (a,b)=\pi(x+1,y+1)/(2L)`)
      +(p.mix?String.raw`,\quad F=A[(1-\mu)C_{m,n}+\mu C_{m+1,n}]`:String.raw`,\quad F=AC_{m,n}`)
      +(p.view===1?String.raw`,\quad u=F\cos(2\pi t)`:'')
    :e.formula
  const copyWaveFormula=()=>navigator.clipboard.writeText(waveFormula).then(()=>announce('LaTeX copied.'),()=>announce('Clipboard access is unavailable.'))
  const toggleFullscreen=()=>{
    const action=document.fullscreenElement?document.exitFullscreen():area.current?.requestFullscreen?.()
    if(action)void action.catch(()=>announce('Fullscreen is unavailable.'))
    else announce('Fullscreen is unavailable.')
  }
  const copyNumberFormula=()=>navigator.clipboard.writeText(e.formula).then(()=>announce('LaTeX copied.'),()=>announce('Clipboard access is unavailable.'))
  const resetGeometryCamera=()=>{
    setPlaying(false)
    pauseAt(1)
    setGeometryPan(false)
    change({...p,yaw:baseParams.yaw,pitch:baseParams.pitch,roll:baseParams.roll??0,projection:baseParams.projection})
    resetView()
  }
  const hasGeometryFaces=geometryLab&&modelFor(e.id,p,t).faces.length>0
  const geometrySurfaceOptions=geometryLab&&<section className="panel geometry-surface-options">
    <div className="section-heading"><h2><Layers3 size={18}/> Surface Options</h2></div>
    <div className="geometry-surface-toggles">
      {([
        {key:'meshWireframe',label:'Wireframe',Icon:Grid2X2,implied:p.material===4},
        {key:'meshNormals',label:'Show normals',Icon:Activity,implied:p.overlay===3},
        {key:'meshTransparent',label:'Transparent',Icon:Layers3,implied:p.material===3},
        {key:'meshContours',label:'Contours',Icon:Shapes,implied:false},
      ] as const).map(({key,label,Icon,implied})=><label key={key}>
        <Icon size={16}/><span>{label}</span><input type="checkbox" disabled={!hasGeometryFaces} checked={Boolean(d[key])||implied} onChange={event=>{
          const enabled=event.target.checked
          if(!enabled&&implied){
            if(key==='meshNormals')change({...p,overlay:0})
            else change({...p,material:0})
          }
          style(key,enabled)
        }}/>
      </label>)}
    </div>
  </section>
  const openNatureLesson=()=>{
    setRight(true)
    setLesson(true)
    requestAnimationFrame(()=>document.getElementById('nature-lesson')?.scrollIntoView({block:'nearest'}))
  }
  const copyNatureFormula=()=>navigator.clipboard.writeText(e.formula).then(()=>announce('LaTeX copied.'),()=>announce('Clipboard access is unavailable.'))
  const natureActions=natureStudio&&<div className="panel nature-stage-actions">
    <strong><Leaf size={16}/>{e.name}</strong>
    <div>
      {e.id===32&&<button className="button small" aria-pressed={Boolean(p.chart)} onClick={()=>change({...p,chart:Number(!p.chart)})}>Ratio chart</button>}
      {e.id===33&&<button className="button small" onClick={()=>preset(e.presets[0].params)}>Golden rectangle</button>}
      {e.id===34&&<>
        <button className="button small" aria-pressed={p.angle===e.defaults.angle} onClick={()=>change({...p,angle:e.defaults.angle})}>Golden angle</button>
        <button className="button small" aria-pressed={p.angle===120} onClick={()=>change({...p,angle:120})}>120°</button>
      </>}
      {[35,38].includes(e.id)&&<div role="group" aria-label="Natural model view">
        {(e.controls.find(control=>control.id==='mode')?.choices??[]).map((label,index)=><button key={label} className="button small" aria-pressed={p.mode===index}
          onClick={()=>{setPlaying(false);change({...p,mode:index});seek(1)}}>{label}</button>)}
      </div>}
      {e.id===36&&<button className="button small" onClick={()=>preset(e.presets[0].params)}>Golden spiral</button>}
      {e.id===37&&<button className="button small" aria-pressed={p.arms===2} onClick={()=>change({...p,arms:p.arms===2?1:2})}>Double spiral</button>}
      {e.id===39&&<>
        <button className="button small" aria-pressed={drawMode} onClick={()=>setDrawMode(!drawMode)}>{drawMode?'Painting':'Pan canvas'}</button>
        <button className="button small" disabled={!previousSketch} onClick={()=>{setSketch(previousSketch??[]);setPreviousSketch(null)}}>Undo stroke</button>
        <button className="button small" disabled={!sketch.length} onClick={()=>{setPreviousSketch(sketch);setSketch([])}}>Clear brush marks</button>
      </>}
      <button className="button small" onClick={()=>{resetView();setClassroom(true);setReverse(false);setLoop(false);setSpeed(1);seek(0);setPlaying(true)}}><Play size={14}/> Play presentation</button>
    </div>
  </div>
  const modelInspector=<aside className="panel inspector" id={fractal?"fractal-theory":numberTheory?"number-theory-lesson":waveLab?"wave-lesson":symmetryStudio?"symmetry-lesson":chaosStudio?"chaos-lesson":geometryLab?"geometry-lesson":natureStudio?"nature-lesson":undefined}><button className="section-toggle" aria-expanded={right} onClick={()=>setRight(!right)}><BookOpen size={18}/> {natureStudio?'Lesson & Exploration':geometryLab?'Equation':chaosStudio?'Lesson & Exploration':symmetryStudio?'Lesson & Exploration':waveLab?'Learning Notes':numberTheory?'Learning Notes':fractal?'About & Theory':curveStudio?'Model & Lesson':'Equations & Model'} <ChevronDown size={16}/></button>
        {right&&<div className="inspector-body">
          {!geometryLab&&<div className="eyebrow">MATHEMATICAL MODEL</div>}<Formula value={waveLab?waveFormula:e.formula}/>
          <button className="button small" onClick={()=>navigator.clipboard.writeText(waveLab?waveFormula:e.formula).then(()=>announce('LaTeX copied.'),()=>announce('Clipboard access is unavailable.'))}>Copy LaTeX</button>
          {e.id===25&&<><div className="eyebrow">DRAG TO SET COMPLEX CONSTANT</div><ComplexView mode="julia" p={p} d={d} input={null} update={([x,y])=>setP(prev=>({...prev,cx:clamp(x*3-1.5,-1.5,1.5),cy:clamp(1.2-y*2.4,-1.2,1.2)}))}/></>}
          {e.id===24&&<><button className="button small" onClick={()=>setOrbitTrace(!orbitTrace)}>{orbitTrace?"Hide orbit trace":"Trace cursor orbit"}</button>{orbitTrace&&<ComplexView mode="orbit" p={p} d={d} input={cursorText} update={()=>undefined}/>}</>}
          {raster&&<div className="view-bookmarks"><div className="eyebrow">SAVED VIEWS</div><button className="button small" onClick={()=>setModal('bookmark')}>Save current view</button>
            {bookmarks.map(view=><div key={view.id} className="bookmark-row"><button className="button small" onClick={()=>{change({...e.defaults,...view.params});setD({...defaults,...view.display});seek(1)}}>{view.name}</button>
            <button className="icon-button small" title={'Remove '+view.name} onClick={()=>{const next=bookmarks.filter(v=>v.id!==view.id);setBookmarks(next);writeLocal('bookmarks-'+e.slug,next)}}>×</button></div>)}</div>}
          {!waveLab&&supportsAudio(e.id)&&<SoundPanel id={e.id} p={p} sketch={sketch}/>}
          {(!geometryLab||lesson)&&<div className="insight"><Sparkles size={17}/><h3>Why it appears</h3><p>{e.insight}</p></div>}
          <button className="button lesson-toggle" onClick={()=>setLesson(!lesson)}><BookOpen size={15}/> {lesson?'Hide lesson':'Open lesson'}</button>
          {lesson&&<div className="lesson-content">{lessons[e.id]&&<><h3>What the variables mean</h3><p>{lessons[e.id].variables}</p><h3>Application</h3><p>{lessons[e.id].application}</p><h3>Model detail</h3><p>{lessons[e.id].distinction}</p></>}<h3>Try this</h3><ol><li>Load “{e.presets[0].name}”.</li><li>Change {e.controls[0].label.toLowerCase()} and scrub the timeline.</li><li>Load “{e.presets[1].name}” and compare the two results.</li></ol>{e.id>=32&&<LearningChallenge e={e} p={p}/>}<ReleaseChallenges e={e} p={p}/><h3>Related experiments</h3>{e.related.map(slug=><a href={experimentPath(bySlug[slug])} key={slug}>{bySlug[slug].name} <ArrowRight size={13}/></a>)}<button className="button primary small" onClick={complete}>{completed?'Mark incomplete':'Mark complete'}</button></div>}
        </div>}
      </aside>
  const transport=<div className={'timeline panel'+(planetary?' planetary-timeline':'')+(rose?' rose-timeline':'')}>
          {stitching&&<button className="button primary watch-rose" onClick={watchFormation}>Watch it form</button>}
          <button className="round primary play-control" onClick={playback} title={playing?'Pause':'Play'}>{playing?<Pause size={17}/>:<Play size={17} fill="currentColor"/>}</button>
          <button className="icon-button" aria-label={planetary?'Restart playback':'Restart'} title={planetary?'Restart playback':'Restart'} onClick={()=>pauseAt(0)}><RotateCcw size={17}/></button>
          <button className={venusTransits?"icon-button":"icon-button desktop-step"} aria-label={backLabel} title={backLabel} onClick={()=>stepTimeline(-1)}><SkipBack size={16}/></button>
          <button className={venusTransits?"icon-button":"icon-button desktop-step"} aria-label={forwardLabel} title={forwardLabel} onClick={()=>stepTimeline(1)}><SkipForward size={16}/></button>
          <div className="timeline-track">
            <input aria-label="Timeline" aria-valuetext={timelineValue} type="range" min="0" max="1" step=".001" value={t} style={rangeFill(t,0,1)} onChange={ev=>pauseAt(+ev.target.value)}/>
            {rose&&<div className="year-ticks" aria-hidden="true">
              {yearTicks.map(year=><span key={year} style={{left:(year/p.years*100)+'%'}}>{year}y</span>)}
              {conjunctionYears<=p.years&&<i className="conjunction-tick" style={{left:(conjunctionYears/p.years*100)+'%'}}/>}
            </div>}
          </div>
          <output aria-live="off">{timelineValue}</output><select aria-label="Animation speed" value={speed} onChange={ev=>setSpeed(+ev.target.value)}>{[.25,.5,1,1.5,2,4].map(v=><option key={v} value={v}>{v}×</option>)}</select>
          {rose&&conjunctionYears<=p.years&&<div className="timeline-landmark"><button className="button small" onClick={()=>pauseAt(conjunctionYears/p.years)}>First mean synodic cycle · {conjunctionYears.toFixed(2)} years</button></div>}
        </div>
  return <div className={'studio '+(classroom?'classroom':'')} data-studio={e.category.slug} data-cosmic-frame={showCosmic?frame:undefined}>
    {classroom&&<div className="panel classroom-bar"><strong>{e.name}</strong><select aria-label="Related experiment" value="" onChange={ev=>{if(ev.target.value)window.location.assign(ev.target.value+'?present=1')}}><option value="">Related experiments</option>{e.related.map(s=><option key={s} value={experimentPath(bySlug[s])}>{bySlug[s].name}</option>)}</select><button className="button" onClick={()=>{seek(0);setPlaying(false);resetView()}}>Reset demonstration</button><button className="button" onClick={()=>setClassroom(false)}>Exit presentation</button></div>}
    <div className="breadcrumbs"><a href="/">Home</a><span>/</span><a href={'/'+e.category.slug} data-planetary-return={planetary?true:undefined}>{e.category.name}</a><span>/</span>{e.name}</div>
    <header className="studio-head panel">{natureStudio&&<div className="nature-header-art"><HeroArt studio="nature"/></div>}{chaosStudio&&<div className="chaos-header-art"><HeroArt studio="chaos"/></div>}{symmetryStudio&&<div className="symmetry-header-art"><HeroArt studio="symmetry"/></div>}{waveLab&&<div className="wave-header-art"><HeroArt studio="waves"/></div>}{numberTheory&&<div className="number-header-art"><HeroArt studio="number-theory"/></div>}{fractal&&<FractalHero/>}{planetary&&<PlanetaryBanner/>}<div className="studio-identity">{natureStudio&&<div className="nature-emblem"><Leaf size={30}/></div>}{geometryLab&&<GeometryEmblem/>}{chaosStudio&&<div className="chaos-emblem"><Activity size={30}/></div>}{symmetryStudio&&<div className="symmetry-emblem"><Hexagon size={31}/></div>}{waveLab&&<div className="wave-emblem"><AudioWaveform size={32}/></div>}{numberTheory&&<div className="number-emblem"><Hash size={29}/></div>}{curveStudio&&<div className="curve-emblem"><Flower2 size={33}/></div>}{planetary&&<div className="planetary-emblem"><PlanetThumb name="Saturn"/></div>}<div><h1>{natureStudio?<>Math in <em>Nature</em></>:geometryLab?<>3D Geometry <em>Lab</em></>:chaosStudio?<>Chaos <em>Explorer</em></>:symmetryStudio?<>Symmetry &amp; <em>Tessellation</em> Studio</>:waveLab?<>Waves &amp; Sound <em>Lab</em></>:numberTheory?<>Number Theory <em>Visualizer</em></>:fractal?<>Fractal <em>Universe</em></>:curveStudio?<>Curves &amp; Spirograph <em>Studio</em></>:planetary&&e.name.includes(' ')?<>{e.name.slice(0,e.name.lastIndexOf(' '))} <em>{e.name.slice(e.name.lastIndexOf(' ')+1)}</em></>:e.name}</h1><div className={curveStudio||fractal||numberTheory||waveLab||symmetryStudio||chaosStudio||geometryLab||natureStudio?"curve-experiment-summary":undefined}>{(curveStudio||fractal||numberTheory||waveLab||symmetryStudio||chaosStudio||geometryLab||natureStudio)&&<h2>{e.name}</h2>}<p>{e.description}</p></div></div></div><div className="studio-action-group" onBlur={event=>{
      if(!event.currentTarget.contains(event.relatedTarget))setActionsOpen(false)
    }} onKeyDown={event=>{
      if(event.key==='Escape'&&actionsOpen){setActionsOpen(false);actionsToggle.current?.focus()}
    }}>
      {planetary&&<button ref={actionsToggle} className="button planetary-action-toggle" aria-expanded={actionsOpen} aria-controls="studio-actions" onClick={()=>setActionsOpen(open=>!open)}>Actions <ChevronDown size={15}/></button>}
      <div id="studio-actions" className="actions" data-open={actionsOpen} onClick={()=>{if(actionsOpen){setActionsOpen(false);actionsToggle.current?.focus()}}}>
      {symmetryStudio&&<button className="button primary" onClick={()=>area.current?.scrollIntoView({block:'center'})}><Play size={15} fill="currentColor"/> Explore Patterns</button>}
      <button className="button" onClick={()=>{const available=e.presets.filter(v=>Object.keys(v.params).some(key=>v.params[key]!==p[key]));const choices=available.length?available:e.presets;preset(choices[Math.floor(Math.random()*choices.length)].params)}}><Shuffle size={16}/> {symmetryStudio?"Surprise Pattern":"Randomize"}</button>
      <button className="button" onClick={()=>{setAutoRotate(false);preset(baseParams,false);setD(studioDefaults);setCompare(undefined);setLayers([]);setMorph(false);setMotion(undefined);setComparison(undefined);setPlaying(false);setShowcase(e.slug==='hypotrochoid')}}><RotateCcw size={16}/> {planetary?'Restore defaults':'Reset'}</button>
      <button className="button" onClick={toggleFavorite} aria-pressed={favorite} title="Favorite"><Heart size={17} fill={favorite?'currentColor':'none'}/>{planetary&&<span className="planetary-action-label">Favorite</span>}</button>
      <button className={curveStudio||symmetryStudio?"button":"button primary"} onClick={()=>setModal('save')}><Save size={16}/> Save</button>
      {geometryLab&&<button className="button" onClick={()=>void share()}>Share</button>}
      <button className={geometryLab?"button primary":"button"} aria-label="Export" onClick={()=>{
        if(geometryLab){setExportWidth(3840);setAspect('16:9')}
        setModal('export')
      }}><Download size={16}/> Export{geometryLab&&<span aria-hidden="true"> (4K)</span>}</button>
      {numberTheory&&<>
        <button className="button" onClick={()=>void share()}>Share</button>
        <button className="button" onClick={toggleFullscreen}><Expand size={15}/> Full Screen</button>
        <button className="button primary number-start" onClick={playback}>{playing?<Pause size={16}/>:<Play size={16} fill="currentColor"/>} {playing?'Pause':'Start Exploring'}</button>
      </>}
      {(curveStudio||fractal)&&<button className="button primary" onClick={playback}>{playing?<Pause size={16}/>:<Play size={16} fill="currentColor"/>} {playing?'Pause animation':'Animate'}</button>}
    </div></div></header>
    {natureStudio?<NatureTopics active={e}/>:geometryLab?<GeometryTopics active={e}/>:chaosStudio?<ChaosSystems active={e}/>:symmetryStudio?null:waveLab?<WaveTabs active={e}/>:numberTheory?null:fractal?<FractalNav slug={e.slug} preset={e.id===24?p.location:undefined}/>:curveStudio?<nav className="experiment-tabs curve-tabs" aria-label="Curve families">
      {curveFamilies.map(({experiment,label},i)=>{
        const Icon=[Flower2,Sparkles,InfinityIcon,AudioWaveform,Flower2][i]
        return <a key={experiment.slug} className={experiment===e?'selected':''} aria-current={experiment===e?'page':undefined} href={experimentPath(experiment)}><Icon size={18}/>{label}</a>
      })}
      <label className="curve-experiment-picker"><span>Experiment</span><select aria-label="Switch curve experiment" value={experimentPath(e)} onChange={event=>window.location.assign(event.target.value)}>
        {['curves','spirograph'].map(slug=><optgroup key={slug} label={slug==='curves'?'Curves & Roses':'Spirograph Studio'}>
          {experiments.filter(model=>model.category.slug===slug).map(model=><option key={model.slug} value={experimentPath(model)}>{model.name}</option>)}
        </optgroup>)}
      </select></label>
    </nav>:<nav className="experiment-tabs" aria-label="Category experiments">{studioExperiments.map(v=><a key={v.slug} className={v===e?'selected':''} aria-current={v===e?'page':undefined} href={experimentPath(v)}>{planetary&&(()=>{const Icon=planetaryIcons[v.id]??planetaryIcons[0];return <Icon size={16}/>})()}{v.name}</a>)}</nav>}
    {planetary&&<label className="planetary-switcher">Switch experiment
      <select value={experimentPath(e)} onChange={event=>window.location.assign(event.target.value)}>
        {studioExperiments.map(v=><option key={v.slug} value={experimentPath(v)}>{v.name}</option>)}
      </select>
    </label>}
    {showFrameViews&&<div className="cosmic-navigation">
      <div ref={frameSelector} className="panel cosmic-selector" role="group" aria-label="View from">
        <span>View from</span>
        {cosmicFrames.map(option=><button type="button" key={option} aria-pressed={!compareFrames&&frame===option} onClick={()=>{setTourStep(null);selectFrame(option)}}>{option==='sun'&&e.id===1&&p.frame>0?'Planet '+(p.frame===1?'A':'B'):cosmicFrameNames[option]}</button>)}
      </div>
      <div className="cosmic-navigation-actions">
        <button type="button" className="button small cosmic-zoom" disabled={!nextFrame} onClick={()=>{
          if(!nextFrame)return
          setTourStep(null)
          selectFrame(nextFrame,true)
          requestAnimationFrame(()=>frameSelector.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true]')?.focus({preventScroll:true}))
        }}><Expand size={14}/> {nextFrame?'Zoom out to '+cosmicFrameNames[nextFrame]:'Zoom out'}</button>
        <button type="button" className="button small" aria-pressed={compareFrames} onClick={()=>{
          setTourStep(null)
          setPlaying(false);setMobile(false);setActionsOpen(false)
          if(!showCosmic)leaveSolar()
          if(compareFrames&&frame==='sun')syncSolar()
          setCompareFrames(!compareFrames)
        }}><Layers3 size={14}/> Compare frames</button>
        <button type="button" className="button small" aria-expanded={tourStep!==null} onClick={()=>tourStep===null?goToTourStep(0):setTourStep(null)}>Guided tour</button>
      </div>
    </div>}
    {showFrameViews&&tourStep!==null&&<section className="panel cosmic-tour" aria-label="Guided tour">
      <div aria-live="polite"><h2>{cosmicTour[tourStep].title}</h2><p>{cosmicTour[tourStep].prompt}</p></div>
      <div className="cosmic-landmark-actions">
        {tourStep>0&&<button className="button small" onClick={()=>goToTourStep(tourStep-1)}>Previous stop</button>}
        {tourStep<cosmicTour.length-1&&<button className="button primary small" onClick={()=>goToTourStep(tourStep+1)}>Next stop</button>}
        <button className="button small" onClick={()=>setTourStep(null)}>{tourStep===cosmicTour.length-1?'Finish tour':'Close tour'}</button>
      </div>
    </section>}
    <div className={'workspace '+(showCosmic?'cosmic-workspace ':'')+(!left?'no-left ':'')+(!right&&!curveStudio&&!fractal&&!numberTheory&&!waveLab&&!symmetryStudio&&!chaosStudio&&!geometryLab&&!natureStudio?'no-right':'')}>
      {mobile&&(!planetary||parametersExpanded)&&<button className="sheet-scrim" onClick={closeParameters} aria-label="Dismiss parameters"/>}
      {waveLab&&!classroom&&<aside className="panel wave-sidebar"><WaveMenu active={e}/>
        <div className="wave-quick-actions"><h2><Play size={15}/> Quick Actions</h2>
          <div className="actions">
            <button className="button small" disabled={playing} onClick={playback}><Play size={14}/> Run</button>
            <button className="button small" disabled={!playing} onClick={()=>setPlaying(false)}><Pause size={14}/> Pause</button>
            <button className="button small" onClick={()=>{preset(baseParams,false);setD(studioDefaults);setPlaying(false)}}><RotateCcw size={14}/> Reset view</button>
          </div>
        </div>
      </aside>}
      {chaosStudio&&!classroom&&<div className="chaos-overview-column"><ChaosOverview e={e} onVisualize={()=>selectChaosView(0)} onPhase={continuousChaos?()=>selectChaosView(e.id===67?2:1):undefined}/></div>}
      <div className={natureStudio?"nature-controls-column":geometryLab?"geometry-controls-column":chaosStudio?"chaos-controls-column":fractal?"fractal-middle":waveLab?"wave-control-column":symmetryStudio?"symmetry-parameters":"parameter-wrapper"}>{fractalDiscover}
      {symmetryStudio&&!classroom&&<section className="panel symmetry-types">
        <div className="section-heading"><h2><Hexagon size={18}/> Pattern Type</h2></div><SymmetryPatterns active={e}/>
      </section>}
      <aside ref={parameterSheet} hidden={showCosmic} id="workspace-parameters" className={'panel parameters '+(mobile?'mobile-open ':'')+(parametersExpanded?'parameters-expanded':'')} aria-label="Parameters" onKeyDown={event=>{
        if(event.key==='Escape'&&mobile)closeParameters()
      }}>
        {geometryLab&&<div className="geometry-tabs" role="group" aria-label="Geometry settings tabs">
          {(['Parameters','Shading','Display'] as const).map(tab=><button key={tab} type="button" className="button small" aria-pressed={geometryTab===tab} onClick={()=>{setGeometryTab(tab);setLeft(true)}}>{tab}</button>)}
        </div>}
        {numberTheory&&<div className="number-visualization">
          <h2><Layers3 size={17}/> Visualization</h2>
          <select aria-label="Switch number theory visualization" value={experimentPath(e)} onChange={event=>window.location.assign(event.target.value)}>
            {studioExperiments.map(model=><option key={model.slug} value={experimentPath(model)}>{model.name}</option>)}
          </select>
        </div>}
        {waveLab&&<div className="wave-control-tabs" role="group" aria-label="Wave control sections">
          <button className="button small" aria-pressed={wavePanel==='controls'} onClick={()=>{setWavePanel('controls');setLeft(true)}}><Settings2 size={15}/> Controls</button>
          <button className="button small" aria-pressed={wavePanel==='equation'} onClick={()=>setWavePanel('equation')}><AudioWaveform size={15}/> Equation</button>
        </div>}
        <div className="parameter-heading">
          <button className="section-toggle" aria-label={mobile?'Close parameters':undefined} onClick={()=>mobile?closeParameters():setLeft(!left)}><Settings2 size={18}/> {natureStudio?"Pattern Controls":geometryLab?"Surface Controls":chaosStudio?"System Parameters":numberTheory?"Core Parameters":escapeTime?"Iteration Controls":"Parameters"} <ChevronDown size={16}/></button>
          {planetary&&mobile&&<button className="button small sheet-size" aria-expanded={parametersExpanded} onClick={()=>setParametersExpanded(expanded=>!expanded)}>{parametersExpanded?'Compact sheet':'Expand sheet'}</button>}
        </div>
        {waveLab&&wavePanel==='equation'&&<div className="parameter-content wave-control-equation">
          <Formula value={waveFormula}/><button className="button small" onClick={copyWaveFormula}>Copy LaTeX</button>
        </div>}
        {left&&(!waveLab||wavePanel==='controls')&&<div className="parameter-content">
          {geometryLab&&geometryTab==='Parameters'&&<label className="geometry-model-select">Surface
            <select aria-label="Choose 3D model" value={e.slug} onChange={event=>window.location.assign(experimentPath(bySlug[event.target.value]))}>
              {geometryModels.map(model=><option key={model.slug} value={model.slug}>{model.name}</option>)}
            </select>
          </label>}
          {geometryLab&&geometryTab==='Display'&&<>
            <label className="geometry-display-grid"><input type="checkbox" checked={d.meshGrid??p.overlay===1} onChange={event=>style('meshGrid',event.target.checked)}/> Floor grid</label>
            <label className="geometry-display-grid geometry-companion-toggle"><input type="checkbox" checked={geometryCompanions} onChange={event=>setGeometryCompanions(event.target.checked)}/> Show model previews</label>
          </>}
          {!numberTheory&&!chaosStudio&&!geometryLab&&<div className="label-row"><span>{e.category.name}</span><span>{controls.length} controls</span></div>}
          {controls.map(c=><Fragment key={c.id}>
            {chaosStudio&&c===chaosInitial[0]&&<h3 className="chaos-control-heading"><Activity size={14}/> Initial Conditions</h3>}
            {chaosStudio&&c===chaosSimulation[0]&&<h3 className="chaos-control-heading"><Settings2 size={14}/> Simulation</h3>}{firstNumberOption===c.id&&<h3 className="number-options-heading"><Hash size={15}/> Number Theory Options</h3>}<div className={'parameter'+((numberTheory||waveLab||symmetryStudio||natureStudio)&&c.choices?.join('|')==='Off|On'?' number-checkbox':'')}>
            {(numberTheory||waveLab||symmetryStudio||natureStudio)&&c.choices?.join('|')==='Off|On'?<label>{c.label}<input type="checkbox" checked={Boolean(p[c.id])} onChange={event=>change({...p,[c.id]:Number(event.target.checked)})}/></label>:e.id===2&&['pairA','pairB'].includes(c.id)?<label>{c.label}
              <select value={p[c.id]} onChange={event=>change({...p,[c.id]:+event.target.value})}>
                {p[c.id]>p.count&&<option value={p[c.id]} disabled>Choose an active planet</option>}
                {Array.from({length:p.count},(_,index)=><option key={index} value={index+1}>{orbitBodies[p['p'+index]]} (planet {index+1})</option>)}
              </select>
            </label>:c.choices?(planetary&&c.choices.every(name=>orbitBodies.includes(name))?
              <PlanetSelect label={c.label} choices={c.choices} value={p[c.id]} onChange={value=>change({...p,[c.id]:value})}/>:
              <label>{c.label}<select aria-label={natureStudio?c.label:undefined} value={p[c.id]} onChange={event=>change({...p,[c.id]:+event.target.value})}>{c.choices.map((name,i)=><option key={name} value={i}>{name}</option>)}</select></label>):<>
              <label htmlFor={'range-'+c.id}>{c.label}</label><input aria-label={c.label+' value'} type="number" min={c.min} max={c.max} step={c.step} value={+p[c.id].toFixed(7)} onChange={event=>{if(event.target.value!=='')change({...p,[c.id]:modelInputValue(c,+event.target.value)})}}/>
              <input id={'range-'+c.id} type="range" min={c.min} max={c.max} step={c.step} value={p[c.id]} style={rangeFill(p[c.id],c.min,c.max)} onPointerDown={checkpoint} onKeyDown={event=>{
                if(planetary&&(event.key==='Home'||event.key==='End')){
                  event.preventDefault()
                  change({...p,[c.id]:event.key==='Home'?c.min:c.max})
                }else if(/^(Arrow|Home$|End$|PageUp$|PageDown$)/.test(event.key))checkpoint()
              }} onChange={event=>{cancelCameraTransition();setP({...p,[c.id]:+event.target.value})}}/>
            </>}
          </div></Fragment>)}
          {e.id===2&&p.network===4&&p.pairA===p.pairB&&<p className="pair-help">Choose two different planets to draw a connection.</p>}
          {e.id===2&&<div className="display-settings">
            <h3>Connection colors</h3><label>Pair<select value={pairId} onChange={ev=>setEditedPair(ev.target.value)}>{availablePairs.map(([a,b])=><option key={a+'-'+b} value={'hue'+a+'-'+b}>{orbitBodies[p['p'+a]]} · {b===8?'Sun':orbitBodies[p['p'+b]]}</option>)}</select></label>
            <label>Custom hue<input type="range" min="0" max="359" value={Math.max(0,p[pairId]??0)} onPointerDown={checkpoint} onChange={ev=>setP({...p,[pairId]:+ev.target.value})}/></label>
            <button className="button small" onClick={()=>change({...p,[pairId]:-1})}>Restore pair color</button>
          </div>}
          {numberTheory?<><div className="display-settings number-line-style">
            <label>Line opacity<input type="range" min=".05" max="1" step=".05" value={d.opacity} style={rangeFill(d.opacity,.05,1)} onChange={event=>style('opacity',+event.target.value)}/></label>
            <label>Line thickness<input type="range" min=".3" max="3" step=".05" value={d.thickness} style={rangeFill(d.thickness,.3,3)} onChange={event=>style('thickness',+event.target.value)}/></label>
          </div><details className="number-display"><summary>Appearance &amp; grid</summary>{visualProfile}{visualOptions}
            <label>Glow<input type="range" min="0" max="2" step=".05" value={d.glow} style={rangeFill(d.glow,0,2)} onChange={event=>style('glow',+event.target.value)}/></label>
            <label>Exposure<input type="range" min=".2" max="2" step=".05" value={d.exposure} style={rangeFill(d.exposure,.2,2)} onChange={event=>style('exposure',+event.target.value)}/></label>
          </details></> :chaosStudio?<details className="chaos-appearance"><summary>Appearance</summary>{visualSettings}</details>:symmetryStudio?<details className="symmetry-appearance"><summary>Advanced Options</summary>{visualSettings}</details>:waveLab?<details className="wave-appearance"><summary>Appearance</summary>{visualSettings}</details>:natureStudio?<details className="nature-appearance"><summary>Appearance</summary>{visualSettings}</details>:geometryLab?(geometryTab==='Display'?<details className="geometry-appearance"><summary>Render settings</summary>{visualSettings}</details>:null):!planetary&&!curveStudio&&!fractal&&visualSettings}
        </div>}
        {chaosStudio&&continuousChaos&&<div className="chaos-trajectory-toggles">
          <label><input type="checkbox" checked={d.chaosTrace!==false} onChange={event=>style('chaosTrace',event.target.checked)}/> Show trajectories</label>
          <label><input type="checkbox" checked={d.chaosPoints!==false} onChange={event=>style('chaosPoints',event.target.checked)}/> Show points</label>
        </div>}
        {waveLab&&supportsAudio(e.id)&&<SoundPanel id={e.id} p={p} sketch={sketch} waveLab/>}
        {numberTheory&&<div className="number-desktop-transport"><h3><Play size={14}/> Animation</h3>{transport}</div>}
      </aside>
      {planetary&&e.id<4&&<div className="cosmic-controls-slot" ref={setCosmicControls}/>}
      {geometryLab&&modelInspector}
      {geometrySurfaceOptions}
      </div>
      <section className="viewer-column">
        {planetary&&e.id<4&&<>
          <CosmicView frame="milky-way" active={showFrameViews&&!compareFrames&&frame==='milky-way'} reveal={revealFrame} clock={clock} initial={sharedView?.view==='milky-way'?sharedView:undefined} controlsTarget={cosmicControls} detailsTarget={cosmicDetails} showLabels={showBodyLabels} labelControl={labelControl}/>
          <CosmicView frame="local-group" active={showFrameViews&&!compareFrames&&frame==='local-group'} reveal={revealFrame} clock={clock} initial={sharedView?.view==='local-group'?sharedView:undefined} controlsTarget={cosmicControls} detailsTarget={cosmicDetails} showLabels={showBodyLabels} labelControl={labelControl}/>
          {showFrameViews&&compareFrames&&<CosmicComparison clock={clock} initial={sharedView?.view==='compare'?sharedView:undefined} showLabels={showBodyLabels} labelControl={labelControl}/>}
        </>}
        <div className="sun-stage-content" hidden={showCosmic}>
        {!classroom&&natureActions}
        {symmetryStudio&&<div className="panel symmetry-stage-header">
          <div className="symmetry-history">
            <button className="icon-button" aria-label="Undo canvas edit" title="Undo canvas edit" disabled={!patternUndo.length} onClick={()=>restorePattern('undo')}><Undo2 size={16}/></button>
            <button className="icon-button" aria-label="Redo canvas edit" title="Redo canvas edit" disabled={!patternRedo.length} onClick={()=>restorePattern('redo')}><Redo2 size={16}/></button>
          </div>
          <strong><Sparkles size={16}/>{e.name}</strong><output className="symmetry-zoom" aria-label="Pattern zoom">{Math.round(d.zoom*100)}%</output>
          <div className="symmetry-view-mode" role="group" aria-label="Pattern view">
            <button className="button small" aria-pressed={!d.symmetryTilt} onClick={()=>style('symmetryTilt',false)}>2D</button>
            <button className="button small" aria-pressed={!!d.symmetryTilt} onClick={()=>style('symmetryTilt',true)}>Tilted</button>
          </div>
        </div>}
        {waveLab&&<div className="panel wave-stage-heading">
          <strong><AudioWaveform size={17}/>{e.id===48?e.name+' · ('+p.m+', '+p.n+')':e.name}</strong>
          {e.id===48&&<div className="wave-mode-buttons" role="group" aria-label="Chladni display">
            <button className="button small" aria-pressed={p.view===0||p.view===3} onClick={()=>setChladniMode(true)}>Sand Pattern</button>
            <button className="button small" aria-pressed={p.view===1} onClick={()=>setChladniMode(false)}>Vibration Field</button>
          </div>}
        </div>}
        <div className={waveLab?"wave-stage-body":"simulation-wrapper"}><div className="viewport" ref={area} data-orbit-camera={orbitCamera||undefined}>
          <canvas ref={canvas} aria-label={e.name+' simulation'} aria-describedby={planetary?'orbit-canvas-description':undefined} role="img" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={()=>{pointers.current.clear();draft.current=[]}} onPointerLeave={()=>{setCursor(null);setNatureHover(undefined)}}/>
          {geometryLab&&geometryCompanions&&!classroom&&<GeometryCompanions active={e}/>}
          {geometryLab&&<div className="geometry-scene-label"><Box size={15}/><strong>{e.name}</strong></div>}
          {chaosStudio&&<div className="chaos-canvas-status"><i className={playing?'running':undefined}/><span><strong>{e.name}</strong><small>{playing?'Running simulation':'Paused simulation'}</small></span></div>}
          {numberTheory&&<div className="number-canvas-title"><strong>{e.name}</strong><Formula value={e.formula}/></div>}
          {fractal&&<div className="fractal-canvas-label"><strong>{e.name}</strong><span>{escapeTime?"zₙ₊₁ = zₙ² + c":e.dimension+"D fractal"}</span></div>}
          <div className="canvas-toolbar">
            <div className="canvas-tools">
              {geometryLab&&<>
                <button aria-label="Rotate model" title="Rotate model" aria-pressed={!geometryPan} onClick={()=>setGeometryPan(false)}><MousePointer2 size={16}/></button>
                <button aria-label="Pan model" title="Pan model" aria-pressed={geometryPan} onClick={()=>setGeometryPan(true)}><Hand size={16}/></button>
                <button aria-label="Reset camera" title="Reset camera" onClick={resetGeometryCamera}><RotateCcw size={15}/></button>
              </>}
              {symmetryStudio&&[57,58,60,63].includes(e.id)&&<button aria-label={e.id===60?'Draw pattern':'Edit pattern'} aria-pressed={e.id===60?drawMode:directMode} onClick={()=>e.id===60?setDrawMode(true):setDirectMode(true)}><MousePointer2 size={16}/></button>}
              {symmetryStudio&&[57,58,60,63].includes(e.id)&&<button aria-label="Pan pattern" aria-pressed={e.id===60?!drawMode:!directMode} onClick={()=>e.id===60?setDrawMode(false):setDirectMode(false)}><Hand size={16}/></button>}
              <button aria-label="Zoom in" title="Zoom in" onClick={()=>{cancelCameraTransition();focusZoom(1.3)}}><Plus size={16}/></button><button aria-label="Zoom out" title="Zoom out" onClick={()=>{cancelCameraTransition();focusZoom(1/1.3)}}><Minus size={16}/></button>
              <button aria-label="Fit view" title="Fit view" onClick={resetView}><RotateCcw size={15}/></button>
              {!raster&&<button aria-label="Toggle grid" title="Toggle grid" aria-pressed={geometryLab?(d.meshGrid??p.overlay===1):d.grid>0} onClick={()=>geometryLab?style('meshGrid',!(d.meshGrid??p.overlay===1)):style('grid',d.grid?0:1)}><Grid2X2 size={15}/></button>}
              <button aria-label="Fullscreen" title="Fullscreen" onClick={toggleFullscreen}><Expand size={15}/></button>
              {(planetary||curveStudio||fractal||numberTheory||waveLab||symmetryStudio||chaosStudio||geometryLab||natureStudio)&&<button aria-label="Download canvas snapshot" title="Download canvas snapshot" onClick={takeSnapshot}><Camera size={15}/></button>}
            </div>
            {natureStudio&&<div className="canvas-badge nature-canvas-mode">
              <select aria-label="Canvas display mode" value={d.scientific?'scientific':d.natureMode??(e.id===33?'nature':'artistic')} onChange={ev=>{
                const value=ev.target.value
                setD(old=>({...old,scientific:value==='scientific',palette:old.palette==='Scientific White'&&value!=='scientific'?'Botanical':old.palette,natureMode:value==='scientific'?'artistic':value as Display['natureMode']}))
              }}>
                <option value="artistic">Artistic</option><option value="scientific">Scientific</option>
                {[33,36,38].includes(e.id)&&<option value="nature">Nature</option>}
                {e.id===34&&<option value="3d">3D</option>}
              </select>
              {hasNatureDepth(e.id,p,d)&&<>
                <button title={naturePan?'Rotate model':'Pan model'} aria-label={naturePan?'Rotate model':'Pan model'} aria-pressed={naturePan} onClick={()=>setNaturePan(!naturePan)}>{naturePan?<MousePointer2 size={14}/>:<Hand size={14}/>}</button>
                <button title="Reset camera" aria-label="Reset camera" onClick={()=>{setP(old=>({...old,yaw:e.defaults.yaw,pitch:e.defaults.pitch}));resetView()}}><RotateCcw size={14}/></button>
              </>}
              {!hasNatureDepth(e.id,p,d)&&Object.hasOwn(e.defaults,'rot')&&<button title="Rotate by 15°" aria-label="Rotate by 15°" onClick={()=>change({...p,rot:(p.rot+15)%360})}><RotateCcw size={14}/></button>}
              <details className="nature-canvas-options">
                <summary title="Canvas options" aria-label="Canvas options"><Settings2 size={14}/></summary>
                <div>
                  {!raster&&<>
                    <label><input type="checkbox" checked={d.construction} onChange={ev=>style('construction',ev.target.checked)}/> Construction guides</label>
                    <label><input type="checkbox" checked={d.natureLabels!==false} onChange={ev=>style('natureLabels',ev.target.checked)}/> Labels</label>
                  </>}
                  {e.id===33&&<label><input type="checkbox" checked={d.natureMeasurements!==false} onChange={ev=>style('natureMeasurements',ev.target.checked)}/> Measurements</label>}
                  <label>Background <input type="color" aria-label="Canvas background" value={d.natureBackground??'#040717'} onChange={ev=>style('natureBackground',ev.target.value)}/></label>
                  <label>Palette <select aria-label="Canvas palette" value={d.palette} onChange={ev=>selectPalette(ev.target.value)}>
                    {paletteChoices.map(name=><option key={name}>{name}</option>)}
                  </select></label>
                </div>
              </details>
            </div>}
            {curveStudio&&canRecord&&<button className="curve-record" onClick={record} aria-pressed={recording} title={recording?'Stop recording':'Record WebM'}><i/> {recording?'Stop':'REC'}</button>}
            {planetary?<div className="planetary-view-controls">
              {orbitViewAvailable&&<div className="canvas-badge planetary-dimension" role="group" aria-label="Canvas view">
                <button type="button" aria-pressed={!orbitCamera} onClick={()=>{if(orbitCamera){setAutoRotate(false);change({...p,orbitView:0})}}}>2D</button>
                <button type="button" aria-pressed={orbitCamera} onClick={()=>{if(!orbitCamera)change({...p,orbitView:1})}}>3D</button>
              </div>}
              <label className="canvas-badge planetary-mode"><i/>{!orbitViewAvailable&&'2D · '}<select aria-label="Canvas display mode" value={d.scientific?'scientific':'artistic'} onChange={event=>style('scientific',event.target.value==='scientific')}><option value="artistic">Artistic</option><option value="scientific">Scientific</option></select></label>
            </div>:natureStudio?null:<span className="canvas-badge"><i/>{e.dimension}D · {d.scientific?'Scientific':'Artistic'}</span>}
            {orbitCamera&&<div className="canvas-badge planetary-camera" role="group" aria-label="3D camera">
              {orbitCameraPresets.map(({name,azimuth,elevation})=><button key={name} type="button"
                aria-pressed={p.cameraAzimuth===azimuth&&p.cameraElevation===elevation}
                onClick={()=>transitionOrbitCamera(azimuth,elevation)}>{name}</button>)}
              <button type="button" onClick={()=>transitionOrbitCamera(e.defaults.cameraAzimuth,e.defaults.cameraElevation,true)}>Reset Camera</button>
            </div>}
            {orbitCamera&&<div className="canvas-badge planetary-auto-rotate" role="group" aria-label="Camera rotation">
              <button type="button" aria-pressed={autoRotate} onClick={()=>setAutoRotate(!autoRotate)}>Auto Rotate</button>
              <label>Speed <select aria-label="Camera rotation speed" value={rotationSpeed} onChange={event=>setRotationSpeed(+event.target.value)}>
                {orbitRotationSpeeds.map(speed=><option key={speed} value={speed}>{speed}°/s</option>)}
              </select></label>
            </div>}
          </div>
          {e.id===24&&!classroom&&<button className="fractal-map" type="button" aria-label="Reset to entire Mandelbrot set" title="Reset to entire set" onClick={()=>{change({...p,location:0});resetView();setPlaying(false)}}>
            <Preview experiment={zoomModel} variant={mandelbrotMap}/><span style={mapBounds}/>
          </button>}
          {classroom&&note&&<div className="classroom-note">{note}</div>}<div className="canvas-caption">{numberInfo&&<span>{numberInfo}</span>}{cursorText&&<span>Cursor {cursorText[0].toFixed(5)}, {cursorText[1].toFixed(5)}i</span>}{(natureHover||natureSelection)&&<span>{natureHover??natureSelection}</span>}{stats.map(stat=><span key={stat}>{stat}</span>)}</div>
          {[23,39,52,60].includes(e.id)&&!symmetryStudio&&!natureStudio&&<div className="draw-tools"><button onClick={()=>setDrawMode(!drawMode)}>{drawMode?'Drawing':'Panning'}</button><button disabled={!previousSketch} onClick={()=>{setSketch(previousSketch??[]);setPreviousSketch(null)}}>Undo stroke</button><button disabled={!sketch.length} onClick={()=>{setPreviousSketch(sketch);setSketch([])}}>Clear stroke</button></div>}
        </div>
          {waveLab&&!classroom&&supportsAudio(e.id)&&<WaveTrace e={e} p={p} t={t} sketch={sketch}/>}
        </div>
        {planetary&&<p className="canvas-gesture-hint">{orbitCamera?'Drag to rotate · Pinch to zoom':'Drag to pan · Pinch to zoom'}</p>}
        {geometryLab&&!classroom&&<GeometryCamera p={p} change={change} resetRotation={resetGeometryCamera}/>}
        {numberTheory?<div className="number-mobile-transport">{transport}</div>:transport}
        {moonSlot>=0&&<LunarCloseup circular={p.orbitModel===1} days={t*p.years*periods[2]} phase={moonSlot===0?p.phaseA:moonSlot===1?p.phaseB:0}/>}
        {showFrameViews&&!showCosmic&&extendedSolar&&<details className="panel orbit-accessibility" open={solarSnapshotOpen} onToggle={event=>setSolarSnapshotOpen(event.currentTarget.open)}>
          <summary>Shared time · {formatCosmicTime(cosmicYears)}</summary>
          {solarSnapshotOpen&&<SolarEpochView clock={clock} initial={sharedView?.view==='solar'?sharedView:undefined} showLabels={showBodyLabels} returnToExperiment={()=>{
            setCosmicYears(time.current*p.years);setExtendedSolar(false);setSolarSnapshotOpen(false)
          }}/>}
        </details>}
        {planetary&&<details className="panel orbit-accessibility">
          <summary>{orbitNames.length?'Orbit legend and text summary':'Diagram text summary'}</summary>
          <p id="orbit-canvas-description">{e.description} {moonSlot>=0?'Orbital distances use the model’s true proportions. Planet markers are enlarged. ':''}{orbitNames.length?'Bodies shown: '+orbitNames.join(', ')+'. ':''}{stats.join('. ')}{stats.length?'.':''}</p>
          {orbitNames.length>0&&<ul>{orbitNames.map((name,index)=>{
            const hasPath=e.id===1&&p.frame>0?index!==p.frame-1:e.id<6&&index<orbitNames.length-1
            return <li key={index}>
              <span aria-hidden="true">{['○','□','△','◇','⬠','⬡','✚','☆','⯃'][index%orbitShapes.length]}</span>
              <strong>{name}</strong><span>{orbitShapes[index%orbitShapes.length]}{hasPath?', '+orbitLineNames[index%orbitShapes.length]+' path':''}</span>
            </li>
          })}</ul>}
        </details>}
        {classroom&&<div className="classroom-formula"><Formula value={e.formula}/><label>Annotations <input maxLength={180} value={note} onChange={ev=>setNote(ev.target.value)} placeholder="Add a note for the class"/></label></div>}
        <div className="studio-mini-toolbar">
          {!classroom&&<><button className="button small" title="Presentation mode (P)" onClick={()=>setClassroom(true)}>Present</button><button className="button small" onClick={()=>void share()}>Share</button></>}
          {!classroom&&mesh&&!geometryLab&&<><select aria-label="Camera preset" value="" onChange={ev=>{if(ev.target.value==='')return;const [yaw,pitch]=ev.target.value.split(',').map(Number);change({...p,yaw,pitch})}}><option value="">Camera preset</option><option value="270,0">Front</option><option value="0,0">Side</option><option value="0,89">Top</option><option value="45,35.264">Isometric</option></select></>}
          {e.id===70&&<><label className="button small import-preset">Import RLE<input type="file" aria-label="Import RLE" accept=".rle,text/plain" onChange={async ev=>{const file=ev.target.files?.[0];ev.target.value='';if(!file)return;try{if(file.size>400000)throw new Error('RLE file exceeds 400 KB.');const cells=parseRLE(await file.text(),p.size);change({...p,pattern:6});setSketch(cells);setPlaying(false);seek(0)}catch(error){announce(error instanceof Error?error.message:'RLE import failed.')}}}/></label><button className="button small" onClick={()=>exportFile('rle')}>Export RLE</button><button disabled={!previousSketch} className="button small" onClick={()=>{setSketch(previousSketch??[]);setPreviousSketch(null);seek(0)}}>Undo cell edit</button></>}
          {symmetryStudio&&e.id===60&&<button className="button small" disabled={!sketch.length} onClick={()=>{patternCheckpoint();setSketch([])}}>Clear stroke</button>}
          {!symmetryStudio&&[41,50,57,58,63,69,70].includes(e.id)&&<button className="button small" onClick={()=>setDirectMode(!directMode)}>{directMode?'Edit canvas':'Pan canvas'}</button>}
          {[57,58].includes(e.id)&&directMode&&<><select aria-label="Site editing tool" value={siteTool} onChange={ev=>setSiteTool(+ev.target.value)}><option value="0">Drag sites</option><option value="1">Add site</option><option value="2">Delete site</option></select><button className="button small" onClick={()=>{patternCheckpoint();setSketch([])}} disabled={!sketch.length}>Reset sites</button></>}
          <button ref={parametersToggle} className="button mobile-settings" aria-controls="workspace-parameters" aria-expanded={mobile} onClick={()=>{
            setLeft(true);setParametersExpanded(false);setMobile(true)
            if(planetary){
              area.current?.scrollIntoView({block:'start'})
              requestAnimationFrame(()=>parameterSheet.current?.querySelector('button')?.focus({preventScroll:true}))
            }
          }}><Settings2 size={15}/> Parameters</button>
          <button className="button small" disabled={!past.length} onClick={()=>{cancelCameraTransition();setFuture([p,...future]);setP(past.at(-1)!);setPast(past.slice(0,-1))}}><Undo2 size={15}/> Undo</button>
          <button className="button small" disabled={!future.length} onClick={()=>{cancelCameraTransition();setPast([...past,p]);setP(future[0]);setFuture(future.slice(1))}}><Redo2 size={15}/> Redo</button>
          {!raster&&e.id>=7&&e.id<=23&&<button className="button small" aria-pressed={Boolean(compare)} onClick={()=>setCompare(compare?undefined:{...p})}><Layers3 size={15}/> {compare?'Remove comparison':'Compare curve'}</button>}
          {compare&&e.id>=7&&e.id<=23&&<button className="button small" aria-pressed={morph} onClick={()=>setMorph(!morph)}>{morph?'Disable parameter animation':'Animate parameters'}</button>}
          {e.id>=32&&<button className="button small" onClick={()=>setToolsOpen(!toolsOpen)}><Settings2 size={14}/> Animation &amp; comparison</button>}
          <button className="button small" onClick={()=>setReverse(!reverse)}><ArrowRight size={14}/> {reverse?'Reverse':'Forward'}</button>
          <label className="small loop">Loop <input type="checkbox" checked={loop} onChange={ev=>setLoop(ev.target.checked)}/></label>
        </div>
        {sweep&&<section className="panel orbital-reading" aria-label="Equal areas in equal times">
          <h3>Equal areas in equal times</h3>
          <p>The Sun sits at the labeled focus. {p.e===0?'The circular orbit has constant speed.':'The planet moves faster through A near the Sun and slower through B farther away.'}</p>
          <dl><div><dt><i className="wedge-a"/>A · Near the Sun</dt><dd>{sweep.days.toFixed(2)} days · {sweep.area.toFixed(4)} square units</dd></div>
            <div><dt><i className="wedge-b"/>B · Far from the Sun</dt><dd>{sweep.days.toFixed(2)} days · {sweep.area.toFixed(4)} square units</dd></div></dl>
          {p.tilt!==0&&<p>Areas are measured in the orbital plane. Inclination changes how the wedges look on screen.</p>}
        </section>}
        {gravity&&<details className="panel orbital-reading">
          <summary>What is absolute drift?</summary>
          <p>Absolute drift is the amount total energy differs from its starting value. The model uses normalized units. Energy is measured in mass × distance² ÷ time², and the time step is measured in model time units.</p>
          <p>Compare the current maximum step with half that step over the same target duration. Both runs use shorter steps for close motion. A run can stop at the distance cutoff or integration work limit.</p>
          <button className="button small" onClick={()=>{setPlaying(false);setDriftComparison({params:p,time:t,results:compareGravityDrift(e.id,p,t)})}}>Compare time steps</button>
          {driftComparison?.params===p&&driftComparison.time===t&&<dl aria-label="Energy drift comparison">{driftComparison.results.map(entry=><div key={entry.step}><dt>Step {entry.step.toPrecision(3)}</dt><dd>{entry.drift.toExponential(2)} energy units at {entry.elapsed.toFixed(3)} time units{entry.escaped?' · distance cutoff':entry.workLimited?' · work limit':''}</dd></div>)}</dl>}
        </details>}
        {e.id>=32&&toolsOpen&&<AdvancedTools e={e} p={p} sketch={sketch} comparison={comparison} motion={motion} setComparison={setComparison} setMotion={setMotion} restart={()=>seek(0)}/>}
        {fractal&&modelInspector}
        </div>
      </section>
      <div className="inspector-stack">{numberTheory&&<NumberInsights e={e} p={p} stats={stats} selection={numberInfo} onLesson={openNumberLesson} onCopy={copyNumberFormula}/>}
      {natureStudio&&<><NatureInsight e={e} stats={stats} onCopy={copyNatureFormula} onLesson={openNatureLesson}/>
        {e.id===39&&<section className="panel nature-swatches"><div className="section-heading"><h2><Palette size={18}/> Field Colors</h2></div>
          <div>{['Botanical','Aurora','Emerald','Fire','Ice'].map(name=>
            <button key={name} type="button" aria-pressed={!d.scientific&&d.palette===name} onClick={()=>setD(old=>({...old,palette:name,scientific:false}))}>
              <i style={{background:'linear-gradient(125deg,'+palettes[name].join(',')+')'}}/>{name}
            </button>
          )}</div>
        </section>}
        {lesson&&modelInspector}
      </>}
      {chaosStudio&&<ChaosAnalysis e={e} p={p} t={t} stats={stats}/>}
      {symmetryStudio&&<>{geometryLayers}<PatternNotes e={e} stats={stats} onLesson={openSymmetryLesson} onCopy={copySymmetryFormula}/>{lesson&&modelInspector}</>}
      {waveLab&&<><WaveLessonIntro e={e} onOpen={openWaveLesson}/>{lesson&&modelInspector}
        <section className="panel wave-values"><div className="section-heading"><h2><AudioWaveform size={16}/> Current Values</h2></div>
          <ul>{stats.map(stat=><li key={stat}>{stat}</li>)}</ul>
        </section>
      </>}
      {fractalTools}{fractalLibrary}{curveStudio&&<>{curveLayers}{curvePalette}</>}{!fractal&&!numberTheory&&!waveLab&&!symmetryStudio&&!chaosStudio&&!geometryLab&&!natureStudio&&modelInspector}
      {planetary&&<section className="panel planetary-visual"><button className="section-toggle" aria-expanded={visualOpen} onClick={()=>setVisualOpen(!visualOpen)}><Settings2 size={18}/> Visual Options <ChevronDown size={16}/></button>{visualOpen&&visualSettings}</section>}
      {planetary&&e.id<4&&<div className="cosmic-details-slot" ref={setCosmicDetails}/>}

    </div>
        {waveLab&&!classroom&&<section className="panel wave-live-equation">
        <div className="section-heading"><h2><AudioWaveform size={18}/> Live Equation</h2><button className="button small" onClick={copyWaveFormula}>Copy LaTeX</button></div>
        <Formula value={waveFormula}/>
      </section>}
    </div>
    {!classroom&&[64,66,67].includes(e.id)&&<ChaosCharts e={e} p={p} t={t} d={d} select={selectChaosView}/>}
    {chaosStudio&&!classroom&&<><ChaosEducation e={e} onLesson={openChaosLesson}/>{lesson&&modelInspector}</>}
    {natureStudio&&!classroom&&<NatureLibrary active={e}/>}
    {geometryLab&&!classroom&&<GeometryLibrary active={e}/>}
    {symmetryStudio&&!classroom&&<PatternLibrary active={e} favorites={favorites} toggleFavorite={togglePatternFavorite}/>}
    {waveLab&&!classroom&&<WavePresets active={e}/>}
    {numberTheory&&!classroom&&<NumberModels active={e}/>} 
    {numberTheory&&!classroom&&<div className="number-learning-area"><NumberLearning onLesson={openNumberLesson}/>{lesson&&modelInspector}</div>}
    <div hidden={showCosmic} className={curveStudio?'curve-gallery-layout':fractal?'fractal-galleries':numberTheory?'number-presets':undefined}>
    {curveStudio&&<section className="panel curve-formula"><div className="section-heading"><h2><strong aria-hidden="true">ƒₓ</strong> Formula</h2><button className="button small" onClick={()=>navigator.clipboard.writeText(e.formula).then(()=>announce('LaTeX copied.'),()=>announce('Clipboard access is unavailable.'))}>Copy formula</button></div><Formula value={e.formula}/></section>}
    <section className="panel preset-panel" id={fractal?"fractal-presets":undefined}><div className="section-heading"><h2>{curveStudio?<ImageIcon size={19}/>:<Layers3 size={19}/>} Preset Gallery</h2>{curveStudio?<div className="curve-gallery-filters"><button className="button small" aria-pressed={gallery==='current'} onClick={()=>setGallery('current')}>This experiment</button><button className="button small" aria-pressed={gallery==='all'} onClick={()=>setGallery('all')}>All families</button></div>:<span>Choose a starting configuration</span>}</div>
      {planetary&&<p className="preset-guide">Settings shown are changes from the experiment defaults.</p>}
      <div className={'preset-grid'+(e.presets.length===7?' seven-presets':'')}>{curveStudio&&gallery==='all'?curveFamilies.map(({experiment,preset:index})=>{
        const entry=experiment.presets[index]
        return <a className="preset" key={experiment.slug} href={experimentPath(experiment)+'?preset='+index}>
          <Preview experiment={experiment} params={entry.params}/><span className="preset-title">{entry.name}</span>
        </a>
      }):e.presets.map(entry=>{
        const active=Object.keys(entry.params).every(key=>orbitViewAvailable&&orbitViewKeys.includes(key)||entry.params[key]===p[key])
        const changes=planetary?e.controls.filter(control=>!control.hidden&&entry.params[control.id]!==e.defaults[control.id]):[]
        return <button key={entry.name} className={'preset '+(active?'active':'')} aria-pressed={active} onClick={()=>preset(entry.params)}>
          <Preview experiment={e} params={entry.params}/><span className="preset-title">{entry.name}</span>
          {planetary&&<><span className="preset-changes">{changes.length?changes.map(control=><span key={control.id}>{control.label} → {control.choices?.[entry.params[control.id]]??entry.params[control.id]}</span>):'Default settings'}</span>{active&&<span className="preset-active">Active</span>}</>}
        </button>
      })}</div>
      {e.id>=32&&<PresetTools e={e} config={config} restore={value=>{change(value.params);setSketch(value.sketch);setD(value.display);setComparison(value.comparison);setMotion(value.motion);seek(value.time)}}/>}
    </section>
    </div>

    {modal==='bookmark'&&<div className="modal-backdrop" onClick={()=>setModal('')}><form className="modal panel" onClick={ev=>ev.stopPropagation()} onSubmit={ev=>{
      ev.preventDefault()
      const bookmarkName=String(new FormData(ev.currentTarget).get('bookmark')??'').trim()
      if(!bookmarkName)return
      const next=[...bookmarks,{id:crypto.randomUUID(),name:bookmarkName,params:p,display:d}].slice(-24)
      setBookmarks(next);writeLocal('bookmarks-'+e.slug,next);setModal('');announce('View bookmarked.')
    }}><h2>Save fractal view</h2><label>View name<input name="bookmark" autoFocus required maxLength={50}/></label><div className="actions"><button type="button" className="button" onClick={()=>setModal('')}>Cancel</button><button className="button primary">Save view</button></div></form></div>}
    {modal==='save'&&<div className="modal-backdrop" onClick={()=>setModal('')}><form className="modal panel" onClick={ev=>ev.stopPropagation()} onSubmit={ev=>{ev.preventDefault();void saveCurrent()}}><h2>Save creation</h2><label>Creation name<input autoFocus value={name} onChange={ev=>setName(ev.target.value)} maxLength={80} required/></label><div className="actions"><button type="button" className="button" onClick={()=>setModal('')}>Cancel</button><button className="button primary"><Save size={15}/> Save creation</button></div></form></div>}
    {modal==='export'&&<div className="modal-backdrop" onClick={()=>setModal('')}><section className="modal panel" onClick={ev=>ev.stopPropagation()} aria-label="Export Studio"><h2>Export Studio</h2>{mesh&&<p className="export-note">Mesh files contain procedural geometry. Inspect manifoldness, self-intersections, and thickness before 3D printing.</p>}<div className="export-settings">
      <label>Resolution<select value={exportWidth} onChange={ev=>setExportWidth(+ev.target.value)}>{[960,1920,2560,3840,0].map(v=><option key={v} value={v}>{v===0?'Custom dimensions':v===1920?'1080p (16:9)':v===2560?'1440p (16:9)':v===3840?'4K (16:9)':v+' px wide'}</option>)}</select></label>
      {exportWidth===0&&<><label>Width px<input type="number" min="320" max="4096" defaultValue={customWidth} onBlur={ev=>{const v=clamp(+ev.target.value,320,4096);ev.target.value=String(v);setCustomWidth(Math.round(v))}}/></label><label>Height px<input type="number" min="320" max="4096" defaultValue={customHeight} onBlur={ev=>{const v=clamp(+ev.target.value,320,4096);ev.target.value=String(v);setCustomHeight(Math.round(v))}}/></label></>}
      {exportWidth!==0&&<label>Aspect ratio<select value={aspect} onChange={ev=>setAspect(ev.target.value)}>{['16:9','4:3','1:1','3:4'].map(v=><option key={v}>{v}</option>)}</select></label>}
      {!raster&&<><label>Background<input type="color" value={paper} onChange={ev=>setPaper(ev.target.value)}/></label><label>Transparent<input type="checkbox" checked={transparent} onChange={ev=>setTransparent(ev.target.checked)}/></label><label>Include grid<input type="checkbox" checked={includeGrid} onChange={ev=>setIncludeGrid(ev.target.checked)}/></label></>}
      <label>Include glow<input type="checkbox" checked={includeGlow} onChange={ev=>setIncludeGlow(ev.target.checked)}/></label>
      <label>Include formula<input type="checkbox" checked={includeFormula} onChange={ev=>setIncludeFormula(ev.target.checked)}/></label>
      <label>Include branding<input type="checkbox" checked={brand} onChange={ev=>setBrand(ev.target.checked)}/></label>
    </div><div className="actions"><button className="button primary" onClick={()=>exportFile('png')}>PNG</button>{e.vector&&!comparison&&<button className="button" onClick={()=>exportFile('svg')}>SVG</button>}<button className="button" onClick={()=>exportFile('json')}>JSON</button>{supportsAudio(e.id)&&<button className="button" onClick={()=>exportFile('wav')}>WAV</button>}{e.id>=32&&e.vector&&<button className='button' onClick={()=>exportFile('csv')}>CSV</button>}{mesh&&gpuView&&!comparison&&modelFor(e.id,p,t).vertices.length>0&&<>{['glb','gltf','obj',...(modelFor(e.id,p,t).faces.length?['stl']:[])].map(format=><button key={format} className="button" onClick={()=>exportFile(format)}>{format.toUpperCase()}</button>)}</>}{canRecord&&<button className="button" onClick={record}>{recording?'Stop recording':'Record WebM'}</button>}<button className="button" onClick={()=>setModal('')}>Close</button></div></section></div>}
  </div>
}
