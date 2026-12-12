import type {Control,Experiment,Params} from '../registry.ts'
import type {Point} from '../math.ts'
import {renderArtwork,type ArtworkLayer} from '../layers.ts'
import type {Display} from '../render.ts'

export type ParameterMotion={parameter:string;from:number;to:number;seconds:number;curve:number;pingpong:boolean}
export type Comparison={slug:string;params:Params;sketch:Point[]}
export const comparisons:Record<number,number[]>={32:[36],36:[32,37],37:[36],41:[43],43:[41],57:[58],58:[57],61:[62],62:[61],54:[55],55:[54],64:[66],66:[64],72:[73],73:[72]}
function animatedValue(control:Control,raw:number){
 const discrete=Number.isInteger(control.min)&&Number.isInteger(control.step)
 const value=discrete?control.min+control.step*Math.round((raw-control.min)/control.step):raw
 return Math.max(control.min,Math.min(control.max,value))
}
export function morphParameters(controls:Control[],from:Params,to:Params,t:number):Params{
 if(t===0)return from
 if(t===1)return to
 return Object.fromEntries(controls.map(c=>{
  const a=from[c.id],b=to[c.id]
  const value=c.choices||c.id==='birth'||c.id==='survive'?(t<.5?a:b):a===b?a:animatedValue(c,a+(b-a)*t)
  return [c.id,value]
 }))
}
export function parameterAt(c:Control,motion:ParameterMotion,time:number){
 let t=motion.pingpong?1-Math.abs(time*2-1):time
 if(motion.curve===1)t*=t
 if(motion.curve===2)t=1-(1-t)**2
 if(motion.curve===3)t=t*t*(3-2*t)
 const raw=motion.from+(motion.to-motion.from)*t
 return animatedValue(c,raw)
}
type ComparisonSide={e:Experiment;p:Params;sketch:Point[];layers:ArtworkLayer[]}
const views=new WeakMap<CanvasRenderingContext2D,[HTMLCanvasElement,HTMLCanvasElement]>()
export function renderComparison(ctx:CanvasRenderingContext2D,w:number,h:number,primary:ComparisonSide,secondary:ComparisonSide,d:Display,t:number,preview=false){
 let c=views.get(ctx)
 if(!c){c=[document.createElement('canvas'),document.createElement('canvas')];views.set(ctx,c)}
 const stacked=w/h<1.05
 const width=Math.max(1,stacked?w:Math.floor(w/2)),height=Math.max(1,stacked?Math.floor(h/2):h)
 ctx.clearRect(0,0,w,h)
 let stats:string[]|void
 for(const [index,side] of [primary,secondary].entries()){
  const panel=c[index]
  if(panel.width!==width||panel.height!==height){panel.width=width;panel.height=height}
  const values=renderArtwork(panel.getContext('2d')!,width,height,side.e,side.p,d,t,side.sketch,side.layers,{preview})
  if(index===0)stats=values
  const x=stacked?0:index*width,y=stacked?index*height:0
  ctx.drawImage(panel,x,y);ctx.fillStyle=d.scientific?'#fff':'#1a133bd9';ctx.fillRect(x+5,y+5,width-10,23)
  ctx.fillStyle=d.scientific?'#211445':'#f4ecff';ctx.font='bold 11px sans-serif'
  ctx.fillText((index===0?'A · ':'B · ')+side.e.name,x+10,y+21,width-20)
 }
 ctx.fillStyle='#b486f8'
 if(stacked)ctx.fillRect(0,height-1,w,2);else ctx.fillRect(width-1,0,2,h)
 return stats!
}

