import {experiments} from '../src/registry.ts'
import {defaultDisplay,render} from '../src/render.ts'
import {phase2Field} from '../src/phase2/fields.ts'
import {drawThree} from '../src/phase3/three-view.ts'
import {mixedPlaybackCases,modelCases,playbackSamples,rewindSample} from './model-cases.ts'

const raster=(id:number,p:Record<string,number>)=>[24,25,31].includes(id)||phase2Field(id,p)

export function renderMatrix(first:number,last:number,fallback:boolean){
 const canvas=document.createElement('canvas')
 canvas.width=80
 canvas.height=72
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!
 const failures:string[]=[]
 const slider=document.createElement('input')
 slider.type='range'
 let rendered=0,presets=0,visible=0,nativeThree=0
 for(const e of experiments.slice(first,last)){
  if(!fallback)for(const control of e.controls.filter(c=>!c.choices)){
   slider.min=String(control.min);slider.max=String(control.max);slider.step=String(control.step)
   for(const endpoint of [control.min,control.max]){
    slider.value=String(endpoint)
    if(Math.abs(slider.valueAsNumber-endpoint)>1e-9)failures.push(e.slug+' / '+control.id+' cannot reach '+endpoint)
   }
  }
  // Cross every preset with raster slider endpoints. For vector and mesh
  // pages the numerical matrix covers the additional cross-preset cases.
  const acrossPresets=[24,25,31,39,48,49,50,51,53].includes(e.id)
  for(const {name,kind,params} of modelCases(e,acrossPresets)){
   const isRaster=raster(e.id,params)
   if(fallback&&!isRaster)continue
   try{
    const native=e.id>=72&&e.dimension===3?drawThree(ctx,canvas.width,canvas.height,e.id,params,defaultDisplay,1):null
    if(native)nativeThree++
    else render(ctx,canvas.width,canvas.height,e,params,defaultDisplay,1,[],{transparent:true})
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
    const hasPixels=pixels.some((v,i)=>i%4===3&&v>0)
    if((isRaster||kind==='preset')&&!hasPixels)failures.push(e.slug+' / '+name+' produced no visible pixels')
    rendered++
    if(kind==='preset')presets++
    if(hasPixels)visible++
   }catch(error){failures.push(e.slug+' / '+name+': '+String(error))}
  }
 }
 return {rendered,presets,visible,nativeThree,failures}
}

export function renderMixedPlayback(first:number,last:number,fallback:boolean){
 const canvas=document.createElement('canvas')
 canvas.width=80
 canvas.height=72
 const ctx=canvas.getContext('2d',{willReadFrequently:true})!
 const failures:string[]=[]
 let cases=0,frames=0
 const fingerprint=()=>{
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
  let hash=2166136261
  for(let i=0;i<pixels.length;i++)hash=Math.imul(hash^pixels[i],16777619)
  return hash>>>0
 }
 for(const e of experiments.slice(first,last)){
  for(const {name,params} of mixedPlaybackCases(e)){
   const isRaster=raster(e.id,params)
   if(fallback&&!isRaster)continue
   cases++
   try{
    let checkpoint:number|undefined
    for(const time of [...playbackSamples,rewindSample]){
     const native=e.id>=72&&e.dimension===3
      ?drawThree(ctx,canvas.width,canvas.height,e.id,params,defaultDisplay,time)
      :null
     const stats=native??render(ctx,canvas.width,canvas.height,e,params,defaultDisplay,time,[],{transparent:true})
     if(stats?.some(text=>/NaN|\bInfinity\b/.test(text)))failures.push(e.slug+' / '+name+' @ '+time+' non-finite renderer readout')
     frames++
     if(time===rewindSample){
      const value=fingerprint()
      if(checkpoint===undefined)checkpoint=value
      else if(checkpoint!==value)failures.push(e.slug+' / '+name+' changed pixels when returning to '+rewindSample)
     }
    }
   }catch(error){failures.push(e.slug+' / '+name+': '+String(error))}
  }
 }
 return {cases,frames,failures}
}
