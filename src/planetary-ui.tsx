import {useEffect,useId,useLayoutEffect,useRef,useState,type KeyboardEvent} from 'react'
import {createPortal} from 'react-dom'
import {Box,Orbit,ScanLine,Waypoints,Atom,Network,Compass,Workflow,Check,ChevronDown} from 'lucide-react'
import {paintPlanet} from './planetary-art.ts'
import {lunarOrbit} from './mean-orbits.ts'
import {lunarDistanceAU,lunarSiderealDays} from './planetary-registry.ts'

export const planetaryIcons=[Orbit,Waypoints,Atom,ScanLine,Box,Network,Compass,Workflow]
export function PlanetThumb({name}:{name:string}){
 const canvas=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{const c=canvas.current!,ctx=c.getContext('2d')!;ctx.clearRect(0,0,44,44);paintPlanet(ctx,name,22,22,name==='Saturn'?13:20,.3)},[name])
 return <canvas ref={canvas} className="planet-thumb" width={44} height={44} aria-hidden="true"/>
}
export function PlanetSelect({label,choices,value,onChange}:{label:string;choices:string[];value:number;onChange:(index:number)=>void}){
 const id=useId(),button=useRef<HTMLButtonElement>(null),list=useRef<HTMLDivElement>(null)
 const [active,setActive]=useState<number|null>(null)
 const [bounds,setBounds]=useState({left:0,top:0,width:0,maxHeight:0})
 const search=useRef({text:'',time:0})
 const open=active!==null
 const optionId=(index:number)=>id+'-planet-'+index
 const close=()=>setActive(null)
 const select=(index:number)=>{onChange(index);close();button.current?.focus()}
 useLayoutEffect(()=>{
  if(!open)return
  const place=()=>{
   const rect=button.current!.getBoundingClientRect()
   const below=window.innerHeight-rect.bottom-8,above=rect.top-8
   const height=Math.min(310,Math.max(below,above))
   const upwards=below<Math.min(310,choices.length*33+10)&&above>below
   const width=Math.min(window.innerWidth-16,Math.max(140,rect.width))
   setBounds({left:Math.max(8,Math.min(rect.left,window.innerWidth-width-8)),
    top:upwards?Math.max(8,rect.top-Math.min(height,list.current?.scrollHeight??height)-4):rect.bottom+4,
    width,maxHeight:height})
  }
  const outside=(event:PointerEvent)=>{
   const target=event.target as Node
   if(!button.current?.contains(target)&&!list.current?.contains(target))close()
  }
  const scroll=(event:Event)=>{if(event.target!==list.current)close()}
  place()
  document.addEventListener('pointerdown',outside,true)
  window.addEventListener('resize',place)
  window.addEventListener('scroll',scroll,true)
  return ()=>{
   document.removeEventListener('pointerdown',outside,true)
   window.removeEventListener('resize',place)
   window.removeEventListener('scroll',scroll,true)
  }
 },[open,choices.length])
 useLayoutEffect(()=>{
  if(active===null||!list.current)return
  const option=document.getElementById(optionId(active))
  if(!option)return
  const row=option.getBoundingClientRect(),menu=list.current.getBoundingClientRect()
  if(row.top<menu.top)list.current.scrollTop+=row.top-menu.top-4
  else if(row.bottom>menu.bottom)list.current.scrollTop+=row.bottom-menu.bottom+4
 },[active,bounds.maxHeight])
 const onKeyDown=(event:KeyboardEvent<HTMLButtonElement>)=>{
  const {key}=event
  if(key==='Escape'&&open){event.preventDefault();event.stopPropagation();close();return}
  if(key==='Tab'){close();return}
  if(key==='Enter'||key===' '){
   event.preventDefault()
   if(active===null)setActive(value)
   else select(active)
   return
  }
  if(['ArrowDown','ArrowUp','Home','End'].includes(key)){
   event.preventDefault()
   if(key==='Home')setActive(0)
   else if(key==='End')setActive(choices.length-1)
   else setActive(active===null?value:Math.max(0,Math.min(choices.length-1,active+(key==='ArrowDown'?1:-1))))
   return
  }
  if(key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey){
   const now=Date.now(),text=(now-search.current.time<600?search.current.text:'')+key.toLowerCase()
   search.current={text,time:now}
   const index=choices.findIndex(name=>name.toLowerCase().startsWith(text))
   if(index>=0){event.preventDefault();setActive(index)}
  }
 }
 return <div className="planet-select">
  <span className="planet-select-label" id={id+'-label'}>{label}</span>
  <button ref={button} className="planet-select-field" type="button" role="combobox" aria-labelledby={id+'-label'} aria-expanded={open}
   aria-controls={open?id+'-options':undefined} aria-activedescendant={active===null?undefined:optionId(active)}
   onBlur={close} onKeyDown={onKeyDown} onClick={()=>setActive(open?null:value)}>
   <PlanetThumb name={choices[value]}/><span>{choices[value]}</span><ChevronDown size={15}/>
  </button>
  {open&&createPortal(<div ref={list} className="planet-select-options" style={bounds} id={id+'-options'} role="listbox" aria-labelledby={id+'-label'}>
   {choices.map((name,index)=><div key={name} id={optionId(index)} className="planet-select-option" data-active={active===index} role="option" aria-selected={value===index}
    onMouseDown={event=>event.preventDefault()} onClick={()=>select(index)}>
    <PlanetThumb name={name}/><span>{name}</span>{value===index&&<Check size={15}/>}
   </div>)}
  </div>,document.body)}
 </div>
}
export function LunarCloseup({days,phase,circular}:{days:number;phase:number;circular:boolean}){
 const angle=2*Math.PI*(days/lunarSiderealDays+phase/360)
 const [x,y]=circular?[Math.cos(angle),Math.sin(angle)]:lunarOrbit(phase*Math.PI/180,1/lunarDistanceAU)(days)
 return <figure className="panel lunar-closeup">
  <div className="lunar-closeup-orbit" aria-hidden="true">
   <div className="lunar-closeup-ring" style={circular?undefined:{left:'-2.745%',height:'99.45%',top:'.275%'}}/>
   <div className="lunar-closeup-earth"><PlanetThumb name="Earth"/></div>
   <div className="lunar-closeup-moon" style={{left:(50+50*x)+'%',top:(50-50*y)+'%'}}><PlanetThumb name="Moon"/></div>
  </div>
  <figcaption><strong>Earth–Moon close-up</strong><span>Top-down view on a separate scale. Lunar semimajor axis 384,400 km. Planet icons are enlarged.</span></figcaption>
 </figure>
}
export function PlanetaryBanner({sidebar=false}:{sidebar?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const c=ref.current!,ctx=c.getContext('2d')!
  const w=c.width,h=c.height,x=sidebar?183:276,y=sidebar?190:91
  ctx.clearRect(0,0,w,h)
  const mist=ctx.createRadialGradient(x,y,0,x,y,sidebar?175:230)
  mist.addColorStop(0,'#947cffd4');mist.addColorStop(.39,'#737bdfaa');mist.addColorStop(.72,'#a791f55c');mist.addColorStop(1,'#b391ff00')
  ctx.fillStyle=mist;ctx.fillRect(0,0,w,h)
  for(let i=0;i<21;i++){
   ctx.save();ctx.translate(x-15,y+9);ctx.rotate(-.28)
   const gradient=ctx.createLinearGradient(-185,30,180,-25)
   gradient.addColorStop(0,'#92c7ff00');gradient.addColorStop(.24,'#b2ddff');gradient.addColorStop(.53,i<7?'#ffd081':'#d589ff');gradient.addColorStop(.83,'#fff3f8');gradient.addColorStop(1,'#d0c7ff00')
   ctx.strokeStyle=gradient;ctx.globalAlpha=.69-i*.022;ctx.lineWidth=i%4===0?2:.8
   ctx.shadowBlur=8;ctx.shadowColor=i<7?'#fca86e':'#9f8cff'
   ctx.beginPath();ctx.ellipse(0,0,26+i*9.2,12+i*2.32,0,0,Math.PI*2);ctx.stroke();ctx.restore()
  }
  if(sidebar){paintPlanet(ctx,'Jupiter',x,y+22,78);paintPlanet(ctx,'Saturn',35,94,12)}
  else{
   paintPlanet(ctx,'Sun',x-26,y+5,25);paintPlanet(ctx,'Earth',x+25,y-5,43)
   paintPlanet(ctx,'Jupiter',63,123,17);paintPlanet(ctx,'Mars',392,132,18)
   paintPlanet(ctx,'Venus',468,68,9);paintPlanet(ctx,'Uranus',177,45,5)
  }
 },[sidebar])
 return <canvas className={sidebar?'planetary-sidebar-art':'planetary-banner-art'} ref={ref} width={sidebar?240:530} height={sidebar?245:178} aria-hidden="true"/>
}
