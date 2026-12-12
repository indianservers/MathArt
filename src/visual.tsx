import {useEffect,useRef,useState,type CSSProperties} from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import {drawHero,render,defaultDisplay} from './render.ts'
import {laboratoryMotifs} from './phase2/motifs.ts'
import {planetaryExtensionStart,startingPlanetaryTime} from './planetary-registry.ts'
import type {Experiment,Params} from './registry.ts'

export function Formula({value}:{value:string}){
  return <div className="formula" dangerouslySetInnerHTML={{__html:katex.renderToString(value,{throwOnError:false,output:'htmlAndMathml'})}}/>
}
const previews=new Map<string,string>()
type PreviewVariant={label:string;params:Params;palette:string;thickness:number}
export const planetaryPreviews:Partial<Record<string,PreviewVariant>>={
  'earth-moon-stitching':{label:'Earth–Moon · 1 year',params:{},palette:'Aurora',thickness:2.2},
  'venus-rose':{label:'Earth–Venus · 8 years',params:{years:8,interval:10},palette:'Aurora',thickness:2.1},
  'planetary-stitching':{label:'Earth–Mars',params:{b:3,years:2,interval:11},palette:'Ocean',thickness:2.3},
  'orbital-resonance':{label:'3:2 period ratio',params:{ratio:2,years:2,interval:9},palette:'Solar',thickness:2.5},
}
export function Preview({experiment,params,className,style,variant,transparent=false}:{experiment:Experiment;params?:Params;className?:string;style?:CSSProperties;variant?:PreviewVariant;transparent?:boolean}){
  const ref=useRef<HTMLDivElement>(null)
  const [source,setSource]=useState('')
  const key=experiment.slug+JSON.stringify([params??experiment.defaults,variant,transparent])
  useEffect(()=>{
    const hit=previews.get(key)
    if(hit){setSource(hit);return}
    const element=ref.current
    if(!element)return
    let ticket=0
    const observer=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return
      observer.disconnect()
      ticket=requestAnimationFrame(()=>{
        const canvas=document.createElement('canvas')
        canvas.width=350;canvas.height=230
        const options={...defaultDisplay,zoom:transparent?.82:defaultDisplay.zoom,construction:experiment.id>=planetaryExtensionStart,palette:variant?.palette??(experiment.id===28?'Emerald':experiment.category.slug==='fractals'?'Electric':'Aurora'),thickness:variant?.thickness??defaultDisplay.thickness}
        const previewParams=variant?{...experiment.defaults,...variant.params}:params??experiment.defaults
        render(canvas.getContext('2d')!,350,230,experiment,previewParams,options,startingPlanetaryTime(experiment.slug,previewParams),[],{preview:true,transparent})
        const image=canvas.toDataURL('image/webp',.87)
        if(previews.size>260)previews.delete(previews.keys().next().value!)
        previews.set(key,image);setSource(image)
      })
    },{rootMargin:'60px'})
    observer.observe(element)
    return ()=>{observer.disconnect();cancelAnimationFrame(ticket)}
  },[key,experiment,params,variant,transparent])
  return <div ref={ref} className={'preview '+(className??'')} style={style}>{source&&<img src={source} alt="" draggable={false}/>}</div>
}
export function HeroArt({studio}:{studio?:string}={}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const canvas=ref.current!,ctx=canvas.getContext('2d')!
    let frame=0,visible=true
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    let previous=-100,still=false
    const paint=(now:number)=>{
      const reduced=media.matches||Boolean(canvas.closest('.reduced-motion'))
      if(visible&&!document.hidden&&now-previous>32){
        const box=canvas.getBoundingClientRect(),scale=Math.min(1.7,devicePixelRatio||1)
        const w=Math.max(1,Math.round(box.width*scale)),h=Math.max(1,Math.round(box.height*scale))
        const resized=canvas.width!==w||canvas.height!==h
        if(resized){canvas.width=w;canvas.height=h}
        if(!reduced||!still||resized){const time=reduced?0:now/1000;if(studio)ctx.clearRect(0,0,w,h);else drawHero(ctx,w,h,time);laboratoryMotifs(ctx,w,h,time,studio)}
        still=reduced;previous=now
      }
      if(!media.matches)frame=requestAnimationFrame(paint)
    }
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting})
    observer.observe(canvas)
    const resize=new ResizeObserver(()=>{if(media.matches)paint(performance.now()+35)})
    resize.observe(canvas)
    paint(performance.now())
    return ()=>{observer.disconnect();resize.disconnect();cancelAnimationFrame(frame)}
  },[studio])
  return <canvas ref={ref} aria-hidden="true" className="hero-art"/>
}
export function InfinityMark(){
  return <svg viewBox="0 0 76 42" className="infinity-mark" aria-hidden="true"><defs><linearGradient id="brand-gradient"><stop stopColor="#3a68ef"/><stop offset=".53" stopColor="#7356eb"/><stop offset="1" stopColor="#a43be6"/></linearGradient></defs><path d="M37 22C28 10 23 5 15 7 2 9 1 32 16 35c13 3 20-14 29-23 13-14 29-3 28 10-1 13-15 19-24 10-4-3-7-8-12-10Z" fill="none" stroke="url(#brand-gradient)" strokeWidth="6" strokeLinejoin="round"/><path d="M37 22C28 10 23 5 15 7 2 9 1 32 16 35c13 3 20-14 29-23 13-14 29-3 28 10-1 13-15 19-24 10-4-3-7-8-12-10Z" fill="none" stroke="#fff" strokeWidth="1.45" strokeLinejoin="round"/></svg>
}




