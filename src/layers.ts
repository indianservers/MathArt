import {defaultDisplay,render,type Display} from './render.ts'
import {bySlug,type Experiment,type Params} from './registry.ts'
import type {Point,Geometry} from './math.ts'

export type ArtworkLayer={id:string;slug?:string;name:string;params:Params;sketch:Point[];visible:boolean;color:string;opacity:number;blend:'source-over'|'screen'|'lighter'}
const buffers=new WeakMap<CanvasRenderingContext2D,HTMLCanvasElement>()
export function renderArtwork(ctx:CanvasRenderingContext2D,w:number,h:number,e:Experiment,p:Params,d:Display,t:number,sketch:Point[],layers:ArtworkLayer[],opts:{transparent?:boolean;background?:string;preview?:boolean;compare?:Params;scene?:Geometry;showcase?:boolean;workspace?:boolean}={}){
  const stats=render(ctx,w,h,e,p,d,t,sketch,opts)
  if(!layers.some(layer=>layer.visible))return stats
  let canvas=buffers.get(ctx)
  if(!canvas){canvas=document.createElement('canvas');buffers.set(ctx,canvas)}
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const buffer=canvas.getContext('2d')!
  for(const layer of layers){
    if(!layer.visible)continue
    render(buffer,w,h,(layer.slug&&bySlug[layer.slug])||e,layer.params,{...d,grid:0,construction:false,palette:'Custom',custom:layer.color,customMiddle:layer.color,customEnd:defaultDisplay.customMiddle},t,layer.sketch,{transparent:true,preview:opts.preview,showcase:opts.showcase})
    ctx.save();ctx.globalAlpha=layer.opacity;ctx.globalCompositeOperation=d.scientific?'source-over':layer.blend
    ctx.drawImage(canvas,0,0);ctx.restore()
  }
  return stats
}
