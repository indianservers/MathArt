import {useEffect,useRef} from 'react'
import type {Point} from './math.ts'
import {locations,quadraticEscape} from './fractals.ts'
import type {Display} from './render.ts'
import type {Params} from './registry.ts'

export function ComplexView({mode,p,d,input,update}:{mode:'orbit'|'julia';p:Params;d:Display;input:Point|null;update:(point:Point)=>void}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const c=ref.current!,ctx=c.getContext('2d')!,w=c.width,h=c.height
    ctx.fillStyle='#110e2d';ctx.fillRect(0,0,w,h)
    ctx.strokeStyle='#a997db55';ctx.lineWidth=1
    ctx.beginPath();ctx.moveTo(w/2,0);ctx.lineTo(w/2,h);ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke()
    if(mode==='julia'){
      const x=w*((p.cx+1.5)/3),y=h*((1.2-p.cy)/2.4)
      ctx.strokeStyle='#ffd1f9';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,6,0,2*Math.PI);ctx.stroke()
      ctx.fillStyle='#ffe6fa';ctx.fillRect(x-1,y-1,2,2)
      return
    }
    const location=locations[p.location]??locations[0],span=location[2]/d.zoom
    const [real,imaginary]=input??[location[0],location[1]]
    const vertices:Point[]=[[0,0]]
    quadraticEscape(0,0,real,imaginary,p.bailout,p.iterations,(x,y)=>vertices.push([x,y]))
    const radius=Math.max(2.4,span,...vertices.map(v=>Math.hypot(...v)))
    const project=([x,y]:Point):Point=>[w/2+x*h/(radius*2.2),h/2-y*h/(radius*2.2)]
    ctx.strokeStyle='#bca4ff';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(...project(vertices[0]))
    vertices.slice(1).forEach(pt=>ctx.lineTo(...project(pt)));ctx.stroke()
    ctx.fillStyle='#ffd1fc'
    for(const pt of vertices){const [x,y]=project(pt);ctx.fillRect(x-1,y-1,2,2)}
  },[mode,p,d,input])
  return <canvas className="complex-selector" aria-label={mode==='orbit'?'Orbit of the selected complex number':'Complex constant selector. Numeric controls are in Parameters.'} ref={ref} width={244} height={105}
    onPointerDown={mode==='julia'?ev=>{ev.currentTarget.setPointerCapture(ev.pointerId);const b=ev.currentTarget.getBoundingClientRect();update([(ev.clientX-b.left)/b.width,(ev.clientY-b.top)/b.height])}:undefined}
    onPointerMove={mode==='julia'?ev=>{if(!ev.currentTarget.hasPointerCapture(ev.pointerId))return;const b=ev.currentTarget.getBoundingClientRect();update([(ev.clientX-b.left)/b.width,(ev.clientY-b.top)/b.height])}:undefined}/>
}
