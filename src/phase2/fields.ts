import type {Point} from '../math.ts'
import type {Params} from '../registry.ts'
import type {Display} from '../render.ts'
import {reactionField} from './reaction.ts'
import {fieldValue} from './waves.ts'
import {waveGPU} from './wave-gpu.ts'
import {random,range} from './primitives.ts'
let buffer:HTMLCanvasElement|undefined
const rgb=(color:string)=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))
export function phase2Field(id:number,p:Params){return [39,48,49,50,53].includes(id)||id===51&&p.view===2}
function inside(id:number,p:Params,x:number,y:number){
 if(id===48&&p.shape||id===49&&p.shape===0)return x*x+y*y<=1
 if(id===49&&p.shape===2)return Math.abs(y)<.87&&Math.abs(x)+Math.abs(y)*.58<=1
 return true
}
export function drawField(ctx:CanvasRenderingContext2D,w:number,h:number,id:number,p:Params,d:Display,t:number,sketch:Point[],colors:string[],preview:boolean){
 const side=Math.min(w,h)*.89*d.zoom,ox=(w-side)/2+d.x*w,oy=(h-side)/2+d.y*h
 if(id===39){
  const out=reactionField(p,t,sketch,colors,d.scientific,d.glow,preview)
  ctx.save()
  if(d.exposure!==1&&!d.scientific)ctx.filter='brightness('+d.exposure+')'
  ctx.drawImage(out.canvas,ox,oy,side,side)
  ctx.restore()
  return out.stats
 }
 const size=preview?104:Math.min(236,Math.max(114,Math.round(Math.min(w,h)*.48)))
 const gpu=waveGPU(id,p,t,preview?132:Math.max(2,Math.min(620,Math.round(side))),colors,d.glow,d.exposure,d.scientific)
 if(!gpu){
 buffer??=document.createElement('canvas');buffer.width=size;buffer.height=size
 const b=buffer.getContext('2d')!,data=b.createImageData(size,size)
 const base=rgb(colors[0]),high=rgb(colors.at(-1)!),cyan=rgb(colors[Math.min(1,colors.length-1)])
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=(i+.5)/size*2-1,y=1-(j+.5)/size*2,k=(j*size+i)*4
  if(!inside(id,p,x,y))continue
  const v=fieldValue(id,p,x,y,t),mag=Math.min(1,Math.abs(v)/(id===50&&p.view!==2?Math.max(1,p.count*.62):1))
  const v1=Math.pow(mag,.78),c=v<0?cyan:high
  for(let ch=0;ch<3;ch++){
   const intensity=d.scientific?249-v1*(ch===2?130:202):(11+ch*6+base[ch]*v1*.40+c[ch]*v1*v1*(.55+d.glow*.15))*d.exposure
   data.data[k+ch]=Math.min(255,intensity)
  }
  data.data[k+3]=255
 }
 b.putImageData(data,0,0)
 }
 const texture=gpu??buffer!
 ctx.save()
 if(id===48&&p.view===3){
  ctx.translate(ox+side*.5,oy+side*.5)
  ctx.transform(1.14,.10,-.17,.66,0,0)
  if(p.shape&&!d.scientific){
   const rim=side*.508,metal=ctx.createLinearGradient(-rim,-rim,rim,rim)
   metal.addColorStop(0,'#82aafa');metal.addColorStop(.35,'#423482')
   metal.addColorStop(.68,'#644cbc');metal.addColorStop(1,'#ffb381')
   ctx.save()
   ctx.fillStyle='#211542'
   ctx.beginPath();ctx.ellipse(0,side*.045,rim,rim,0,0,2*Math.PI);ctx.fill()
   ctx.fillStyle=metal
   if(d.glow){ctx.shadowColor='#b254fc';ctx.shadowBlur=side*.04*d.glow}
   ctx.beginPath();ctx.arc(0,0,rim,0,2*Math.PI);ctx.fill()
   ctx.restore()
  }
  ctx.drawImage(texture,-side/2,-side/2,side,side)
 }else{ctx.translate(ox+side*.5,oy+side*.5);ctx.drawImage(texture,-side/2,-side/2,side,side)}
 if(id===48&&(p.view===0||p.view===3)){
  const r=random(18019),candidates=range(Math.min(p.grains,preview?500:2600))
  const f=(x:number,y:number)=>fieldValue(id,p,x,y,t)
  ctx.fillStyle=d.scientific?'#1c153e':'#ffdda0'
  if(!d.scientific&&d.glow){ctx.shadowColor='#ff7e65';ctx.shadowBlur=4*d.glow}
  for(const i of candidates){
   let x=r()*2-1,y=r()*2-1
   if(!inside(id,p,x,y))continue
   for(let j=0;j<Math.floor(2+9*t);j++){
    const e=.011,f0=f(x,y),dx=f(x+e,y)-f(x-e,y),dy=f(x,y+e)-f(x,y-e)
    if(f0>.985)break
    const weight=.016/(Math.hypot(dx,dy)||1),xx=x+dx*weight,yy=y+dy*weight
    if(inside(id,p,xx,yy)&&Math.abs(xx)<=1&&Math.abs(yy)<=1){x=xx;y=yy}
   }
   const size=(i%7===0?1.7:.9)*Math.max(1,side/360)
   ctx.globalAlpha=.22+.65*f(x,y);ctx.fillRect(x*side/2,-y*side/2,size,size)
  }
 }
 if(id===50){
  ctx.fillStyle=d.scientific?'#19204b':'#fff5b4'
  ctx.strokeStyle=d.scientific?'#19204b':'#ccfbff'
  for(let i=0;i<p.count;i++){
   const x=p['x'+i]*side/2,y=-p['y'+i]*side/2
   ctx.beginPath();ctx.arc(x,y,4.8,0,2*Math.PI);ctx.fill()
   ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(x,y,9,0,2*Math.PI);ctx.stroke();ctx.globalAlpha=1
  }
 }
 ctx.restore()
}


