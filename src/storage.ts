import {isCurveStudio} from './curve-studios.ts'
import {bySlug,modelInputValue,type Params} from './registry.ts'
import {naturePalettes} from './phase2/nature-render.ts'
import {defaultDisplay,palettes,type Display} from './render.ts'
import type {Point} from './math.ts'
import type {ArtworkLayer} from './layers.ts'
import type {Comparison,ParameterMotion} from './phase2/studio-tools.ts'
export type Configuration={version:1;slug:string;params:Params;display:Display;time:number;sketch:Point[];compare?:Params;comparison?:Comparison;motion?:ParameterMotion;layers?:ArtworkLayer[];animation?:{speed:number;reverse:boolean;loop:boolean;morph:boolean}}
export type Creation=Configuration&{id:string;name:string;updated:number;thumb:string;collection:string}
export type Preferences={reduced:boolean;display:Display}
export const readLocal=<T,>(key:string,fallback:T):T=>{try{return JSON.parse(localStorage.getItem('mathverse-'+key)??'null')??fallback}catch{return fallback}}
export const writeLocal=(key:string,value:unknown)=>localStorage.setItem('mathverse-'+key,JSON.stringify(value))
let opening:Promise<IDBDatabase>|undefined
function database(){
  if(!opening)opening=new Promise((resolve,reject)=>{
    const request=indexedDB.open('mathverse',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('creations',{keyPath:'id'})
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>{opening=undefined;reject(request.error)}
  })
  return opening
}
async function operation<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>){
  const db=await database()
  return new Promise<T>((resolve,reject)=>{
    const tx=db.transaction('creations',mode)
    const req=run(tx.objectStore('creations'))
    tx.oncomplete=()=>resolve(req.result)
    tx.onabort=()=>reject(tx.error??new Error('Storage transaction aborted'))
    tx.onerror=()=>reject(tx.error)
  })
}
export const allCreations=()=>operation('readonly',s=>s.getAll()) as Promise<Creation[]>
export const putCreation=(entry:Creation)=>operation('readwrite',s=>s.put(entry))
export const removeCreation=(id:string)=>operation('readwrite',s=>s.delete(id))
export function validate(data:unknown):Configuration{
  if(!data||typeof data!=='object')throw new Error('The file does not contain a configuration.')
  const raw=data as Configuration
  const e=Object.hasOwn(bySlug,String(raw.slug))?bySlug[raw.slug]:undefined
  if(!e||raw.version!==1||!raw.params||typeof raw.params!=='object')throw new Error('Choose a valid MATHVERSE configuration file.')
  const bounded=(value:unknown,base:number,min:number,max:number)=>typeof value==='number'&&Number.isFinite(value)?Math.min(max,Math.max(min,value)):base
  const clean=(source:Params,model=e)=>Object.fromEntries(model.controls.map(c=>{
    const legacyPeriod=model.id===6&&c.id==='periodModel'&&typeof source.period==='number'
    const value=bounded(source[c.id],legacyPeriod?1:model.defaults[c.id],c.min,c.max)
    return [c.id,modelInputValue(c,value)]
  }))
  const display={...defaultDisplay}
  if(raw.display&&typeof raw.display==='object'){
    const d=raw.display
    if(typeof d.palette==='string'&&(Object.hasOwn(palettes,d.palette)||d.palette==='Custom'||e.category.slug==='nature'&&Object.hasOwn(naturePalettes,d.palette)))display.palette=d.palette
    for(const key of ['custom','customMiddle','customEnd'] as const)if(/^#[\da-f]{6}$/i.test(d[key]))display[key]=d[key]
    if(typeof d.fractalQuality==='number')display.fractalQuality=Math.round(bounded(d.fractalQuality,2,0,3))
    if(typeof d.smoothFractal==='boolean')display.smoothFractal=d.smoothFractal
    if(e.category.slug==='geometry-3d')for(const key of ['meshWireframe','meshNormals','meshTransparent','meshContours','meshGrid'] as const){
      if(typeof d[key]==='boolean')display[key]=d[key]
    }
    if(e.category.slug==='chaos'){
      if(typeof d.chaosTrace==='boolean')display.chaosTrace=d.chaosTrace
      if(typeof d.chaosPoints==='boolean')display.chaosPoints=d.chaosPoints
    }
    if(e.category.slug==='symmetry'){
      if(typeof d.symmetryPattern==='boolean')display.symmetryPattern=d.symmetryPattern
      if(typeof d.symmetryTilt==='boolean')display.symmetryTilt=d.symmetryTilt
    }
    if(e.category.slug==='nature'){
      if(d.natureMode&&['artistic','nature','3d'].includes(d.natureMode))display.natureMode=d.natureMode
      if(d.natureBackground&&/^#[\da-f]{6}$/i.test(d.natureBackground))display.natureBackground=d.natureBackground
      for(const key of ['natureLabels','natureMeasurements','naturePerspective','natureTransparent'] as const)if(typeof d[key]==='boolean')display[key]=d[key]
      for(const [key,min,max,fallback] of [['natureParticles',0,1,.72],['natureGrid',0,1,.26],['natureLabelSize',.7,1.8,1],['natureTrail',0,.4,.15],['natureLight',.15,2,1]] as const){
        if(typeof d[key]==='number')display[key]=bounded(d[key],fallback,min,max)
      }
    }
    display.grid=Math.round(bounded(d.grid,0,0,2))
    for(const key of ['scientific','construction','history'] as const)if(typeof d[key]==='boolean')display[key]=d[key]
    if(typeof d.orbitLabels==='boolean')display.orbitLabels=d.orbitLabels
    display.glow=bounded(d.glow,1,0,2);display.exposure=bounded(d.exposure,1,.2,2)
    display.zoom=bounded(d.zoom,1,.2,e.id===31?4:[24,25].includes(e.id)?10000:12)
    display.x=bounded(d.x,0,-5000,5000);display.y=bounded(d.y,0,-5000,5000)
    display.opacity=bounded(d.opacity,1,.05,1);display.thickness=bounded(d.thickness,1,.3,3)
  }
  const cleanSketch=(source:unknown):Point[]=>Array.isArray(source)?source.slice(0,6000).filter((p):p is Point=>Array.isArray(p)&&p.length===2&&p.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<100)): []
  const layers=Array.isArray(raw.layers)&&isCurveStudio(e.category.slug)?raw.layers.slice(0,5).filter(layer=>layer&&typeof layer==="object"&&layer.params&&typeof layer.params==="object").map((layer,i):ArtworkLayer=>{
    const candidate=typeof layer.slug==='string'&&Object.hasOwn(bySlug,layer.slug)?bySlug[layer.slug]:undefined
    const model=candidate&&isCurveStudio(candidate.category.slug)?candidate:e
    return {id:"layer-"+i,slug:model.slug,name:typeof layer.name==="string"?layer.name.slice(0,50):"Layer "+(i+1),params:clean(layer.params,model),sketch:cleanSketch(layer.sketch),visible:layer.visible!==false,color:/^#[\da-f]{6}$/i.test(layer.color)?layer.color:defaultDisplay.custom,opacity:bounded(layer.opacity,.74,0,1),blend:layer.blend==="screen"||layer.blend==="lighter"?layer.blend:"source-over"}
  }):undefined
  const second=raw.comparison&&Object.hasOwn(bySlug,String(raw.comparison.slug))?bySlug[raw.comparison.slug]:undefined
  const comparison=second&&raw.comparison?.params&&typeof raw.comparison.params==='object'?{slug:second.slug,params:clean(raw.comparison.params,second),sketch:cleanSketch(raw.comparison.sketch)}:undefined
  const mc=e.controls.find(c=>c.id===raw.motion?.parameter&&!c.hidden&&!c.choices)
  const motion=mc&&raw.motion?{parameter:mc.id,from:bounded(raw.motion.from,mc.min,mc.min,mc.max),to:bounded(raw.motion.to,mc.max,mc.min,mc.max),seconds:bounded(raw.motion.seconds,6,.5,30),curve:Math.round(bounded(raw.motion.curve,0,0,3)),pingpong:raw.motion.pingpong===true}:undefined
  return {comparison,motion,version:1,slug:e.slug,params:clean(raw.params),display,time:bounded(raw.time,1,0,1),sketch:cleanSketch(raw.sketch),layers,compare:raw.compare&&typeof raw.compare==='object'?clean(raw.compare):undefined,animation:raw.animation?{speed:bounded(raw.animation.speed,1,.25,4),reverse:raw.animation.reverse===true,loop:raw.animation.loop!==false,morph:raw.animation.morph===true}:undefined}
}
export function download(file:Blob,name:string){
  const url=URL.createObjectURL(file),a=document.createElement('a')
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function configDownload(config:Configuration,name=config.slug){download(new Blob([JSON.stringify(config,null,2)],{type:'application/json'}),name+'.json')}
