import type {Point} from './math.ts'
import {orbitBodies,type Params} from './registry.ts'

export const orbitShapes=['Circle','Square','Triangle','Diamond','Pentagon','Hexagon','Cross','Star','Octagon'] as const
export const orbitDashes:number[][]=[[],[7,4],[2,4],[8,3,2,3],[12,5],[5,3,1,3],[3,2,3,6],[11,3,3,3],[2,2,2,6]]
export const orbitLineNames=['solid','dashed','dotted','dash-dot','long dash','short dash-dot','paired dash','long-short dash','paired dot']

export function orbitBodyNames(id:number,p:Params){
  if(id===2){
    const bodies=Array.from({length:p.count},(_,i)=>orbitBodies[p['p'+i]])
    return [...bodies.map((name,index)=>bodies.indexOf(name)===bodies.lastIndexOf(name)?name:name+' '+(index+1)),'Sun']
  }
  if(id===3&&p.ratio<6)return ['Earth','Modeled companion','Sun']
  if(id<4)return [orbitBodies[p.a??2],orbitBodies[p.b??1],'Sun']
  if(id===4)return ['Star A','Star B','Center of mass']
  if(id===5)return ['Body 1','Body 2','Body 3','Center of mass']
  if(id===6)return ['Planet','Sun at the focus']
  return ['Apparent position']
}

export function outlineOrbitMarker(ctx:CanvasRenderingContext2D,[x,y]:Point,radius:number,index:number){
  const kind=index%orbitShapes.length
  ctx.save();ctx.setLineDash([]);ctx.beginPath()
  if(kind===0)ctx.arc(x,y,radius,0,2*Math.PI)
  else if(kind===6){
    const half=radius/3
    const pts:Point[]=[[-half,-radius],[half,-radius],[half,-half],[radius,-half],[radius,half],[half,half],[half,radius],[-half,radius],[-half,half],[-radius,half],[-radius,-half],[-half,-half]]
    pts.forEach(([dx,dy])=>ctx.lineTo(x+dx,y+dy));ctx.closePath()
  }else{
    const vertices=kind===2?3:kind===4?5:kind===5?6:kind===7?10:kind===8?8:4
    const angle=kind===1?Math.PI/4:-Math.PI/2
    for(let i=0;i<vertices;i++){
      const offset=angle+i*2*Math.PI/vertices,r=kind===7&&i%2?radius*.65:radius
      ctx.lineTo(x+r*Math.cos(offset),y+r*Math.sin(offset))
    }
    ctx.closePath()
  }
  ctx.strokeStyle='#101229';ctx.lineWidth=3;ctx.stroke()
  ctx.strokeStyle='#fff8eb';ctx.lineWidth=1.15;ctx.stroke();ctx.restore()
}

type Label={point:Point;text:string;radius:number}
type Rect={x:number;y:number;w:number;h:number}
const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.w+3&&a.x+a.w+3>b.x&&a.y<b.y+b.h+3&&a.y+a.h+3>b.y

export function drawOrbitLabels(ctx:CanvasRenderingContext2D,width:number,height:number,labels:Label[],top=22,bottom=10){
  if(width<60||height<top+bottom+24)return
  const font=Math.max(12,Math.min(17,height/29))
  ctx.save();ctx.setLineDash([]);ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.globalCompositeOperation='source-over'
  ctx.font='700 '+font+'px system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign='left'
  const markerBounds=labels.map(({point:[x,y],radius:r})=>({x:x-r,y:y-r,w:2*r,h:2*r}))
  const placed:Rect[]=[]
  for(const {point:[x,y],text,radius} of labels){
    if(x<0||y<0||x>width||y>height)continue
    const w=Math.min(width-12,ctx.measureText(text).width+12),h=font+8,gap=radius+6
    const clampRect=(left:number,above:number):Rect=>({x:Math.max(5,Math.min(width-5-w,left)),y:Math.max(top,Math.min(height-bottom-h,above)),w,h})
    const candidates:Rect[]=[]
    for(let row=0;row<=3;row++){
      const step=row*(h+4)
      candidates.push(clampRect(x+gap,y-h/2-step),clampRect(x-w-gap,y-h/2-step))
      candidates.push(clampRect(x-w/2,y-gap-h-step),clampRect(x-w/2,y+gap+step))
    }
    const free=(rect:Rect)=>!placed.some(other=>overlap(rect,other))
    const clear=(candidate:Rect)=>free(candidate)&&!markerBounds.some(other=>overlap(candidate,other))
    let rect=candidates.find(clear)
    for(let row=top;!rect&&row<=height-bottom-h;row+=h+4){
      rect=[clampRect(5,row),clampRect(width-w-5,row)].find(clear)
    }
    rect??=candidates.find(free)
    if(!rect)continue
    placed.push(rect)
    const endX=Math.min(rect.x+rect.w,Math.max(rect.x,x)),endY=Math.min(rect.y+rect.h,Math.max(rect.y,y))
    const distance=Math.hypot(endX-x,endY-y)
    const offset=Math.min(radius,distance)/Math.max(1,distance)
    ctx.beginPath();ctx.moveTo(x+(endX-x)*offset,y+(endY-y)*offset);ctx.lineTo(endX,endY)
    ctx.lineWidth=2.75;ctx.strokeStyle='#14132c';ctx.stroke()
    ctx.lineWidth=1;ctx.strokeStyle='#eee5ff';ctx.stroke()
    ctx.fillStyle='#16132e';ctx.fillRect(rect.x,rect.y,w,h)
    ctx.strokeStyle='#a9a1c9';ctx.strokeRect(rect.x+.5,rect.y+.5,w-1,h-1)
    ctx.fillStyle='#fff';ctx.fillText(text,rect.x+6,rect.y+h/2,w-12)
  }
  ctx.restore()
}
