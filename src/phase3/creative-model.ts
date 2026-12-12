import {bySlug,experiments,type Params} from '../registry.ts'
import type {Geometry,Point} from '../math.ts'
import {defaultDisplay,render,type Display} from '../render.ts'
import {formulaModel,templates,type FormulaProject} from './formula.ts'
import {random} from '../phase2/primitives.ts'
import {validate,type Configuration} from '../storage.ts'

export const styles=['Minimal','Floral','Cosmic','Sacred geometry','Scientific','Abstract','Neon','Botanical','Geometric','Monochrome']
export const blends=['source-over','lighter','screen','multiply','overlay','difference','lighten','darken'] as const
export type Keyframe={time:number;value:number;curve:number}
export type Track={layer:string;key:string;frames:Keyframe[]}
export type CreativeLayer={
 id:string;name:string;slug:string;params:Params;sketch:Point[];formula?:FormulaProject
 x:number;y:number;size:number;rotate:number;opacity:number;glow:number;zoom:number;hue:number;palette:string;blend:typeof blends[number];visible:boolean;locked:boolean;speed:number
}
export type Artwork={version:1;name:string;seed:number;style:number;width:number;height:number;bg:number;color:string;guides:boolean;duration:number;fps:number;pingpong:boolean;layers:CreativeLayer[];tracks:Track[]}
const bound=(x:unknown,def:number,min:number,max:number)=>typeof x==='number'&&Number.isFinite(x)?Math.max(min,Math.min(max,x)):def
export const newLayer=(slug:string,preset=0,configuration?:Configuration):CreativeLayer=>{
 const model=bySlug[slug]??experiments[8]
 return {id:crypto.randomUUID(),name:model.name,slug:model.slug,params:{...model.defaults,...(configuration?.params??model.presets[preset]?.params)},sketch:configuration?.sketch??[],x:0,y:0,size:.88,rotate:0,opacity:.91,glow:1,zoom:1,hue:0,palette:configuration?.display.palette??'Aurora',blend:'screen',visible:true,locked:false,speed:1}
}
export const newArtwork=():Artwork=>({version:1,name:'Untitled composition',seed:791,style:2,width:1440,height:1080,bg:2,color:'#100c25',guides:false,duration:8,fps:30,pingpong:false,layers:[newLayer('rose-curves')],tracks:[]})
const candidate=[
 ['rose-curves','logarithmic-spiral','lemniscate'],['phyllotaxis','maurer-rose','rose-curves','kaleidoscope'],['venus-rose','lorenz','julia','tesseract'],['penrose','islamic-geometry','polygon-string-art'],['golden-ratio','lissajous','sierpinski'],
 ['clifford','wave-superposition','lissajous','voronoi'],['times-table-mandala','lorenz','truchet'],['phyllotaxis','fractal-tree','fibonacci'],['tesseract','regular-tiling','modular-multiplication'],['lemniscate','rossler','truchet'],
]
const validCandidate=candidate.map(list=>list.map(n=>n==='wave-superposition'?'superposition':n).filter(n=>bySlug[n]))
export function seededArtwork(project:Artwork,count:number):Artwork{
 const rand=random(project.seed),available=validCandidate[project.style]??validCandidate[0],kept=project.layers.filter(l=>l.locked)
 const added=Array.from({length:Math.max(0,Math.min(8,count)-kept.length)},(_,i)=>{
  const slug=available[Math.floor(rand()*available.length)],e=bySlug[slug],base=newLayer(e.slug,Math.floor(rand()*e.presets.length))
  return {...base,id:'seed-'+project.seed+'-'+i,size:.55+rand()*.42,rotate:Math.round(rand()*42-21),x:rand()*.33-.165,y:rand()*.25-.125,opacity:.48+rand()*.5,glow:.75+rand()*1.1,palette:project.style===9||project.style===4?'Monochrome':['Aurora','Ocean','Solar','Cosmic','Emerald'][Math.floor(rand()*5)]}
 })
 return {...project,layers:[...kept,...added],tracks:project.tracks.filter(t=>kept.some(l=>l.id===t.layer))}
}
export function valueBetween(keys:Keyframe[],t:number,base:number){
 if(!keys.length)return base
 const sorted=keys.slice().sort((a,b)=>a.time-b.time)
 if(t<=sorted[0].time)return sorted[0].value
 for(let i=1;i<sorted.length;i++){
  const a=sorted[i-1],b=sorted[i]
  if(t>b.time)continue
  let f=(t-a.time)/(b.time-a.time||1)
  if(a.curve===1)f*=f
  if(a.curve===2)f=1-(1-f)**2
  if(a.curve===3)f=f*f*(3-2*f)
  if(a.curve===4)f=t===b.time?1:0
  return a.value+(b.value-a.value)*f
 }
 return sorted.at(-1)!.value
}
export const trackKeys=['x','y','size','rotate','opacity','glow','zoom','hue','speed']
export function atTime(layer:CreativeLayer,tracks:Track[],time:number){
 const l={...layer,params:{...layer.params}},e=bySlug[l.slug]
 for(const track of tracks.filter(x=>x.layer===l.id)){
  if(track.key.startsWith('parameter:')){
   const id=track.key.slice(10),c=e.controls.find(v=>v.id===id)
   if(c){const raw=bound(valueBetween(track.frames,time,l.params[id]),c.value,c.min,c.max);l.params[id]=Number.isInteger(c.step)&&Number.isInteger(c.min)?Math.round(raw):raw}
  }else if(trackKeys.includes(track.key)){
   const id=track.key as 'x'|'y'|'size'|'rotate'|'opacity'|'glow'|'zoom'|'hue'|'speed'
   l[id]=valueBetween(track.frames,time,l[id])
  }
 }
 return l
}
const text=(value:unknown,fallback:string)=>typeof value==='string'?value.trim().slice(0,80)||fallback:fallback
const hex=(value:unknown,fallback:string)=>typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value)?value:fallback
export function validateFormula(raw:unknown):FormulaProject{
 if(!raw||typeof raw!=='object')throw new Error('Formula project is invalid.')
 const a=raw as FormulaProject
 if(!Number.isInteger(a.kind)||a.kind<0||a.kind>9||!Array.isArray(a.equations)||a.equations.length>3||a.equations.some(q=>typeof q!=='string'||q.length>650))throw new Error('Formula definition is invalid.')
 const params:Params=Object.create(null)
 for(const [k,v] of Object.entries(a.values??{}).slice(0,20)){
  if(/^[a-z][a-z0-9]{0,7}$/.test(k))params[k]=bound(v,1,-1000,1000)
 }
 return {kind:a.kind,template:text(a.template,'Custom formula'),equations:a.equations,values:params,min:bound(a.min,-6,-1500,1500),max:bound(a.max,6,-1500,1500),samples:Math.round(bound(a.samples,400,8,5000))}
}
export function validateArtwork(input:unknown):Artwork{
 if(!input||typeof input!=='object')throw new Error('Artwork file is invalid.')
 const raw=input as Artwork
 if(!Array.isArray(raw.layers)||raw.layers.length>8||raw.version!==1)throw new Error('Choose a MATHVERSE artwork JSON file with up to 8 layers.')
 const layers=raw.layers.map((a,i):CreativeLayer=>{
  const safe=validate({version:1,slug:a.slug,params:a.params,sketch:a.sketch}),base=newLayer(safe.slug)
  return {...base,id:'layer-'+i,name:text(a.name,base.name),params:safe.params,sketch:safe.sketch,formula:a.formula?validateFormula(a.formula):undefined,
   x:bound(a.x,0,-1,1),y:bound(a.y,0,-1,1),size:bound(a.size,1,.05,3),rotate:bound(a.rotate,0,-360,360),opacity:bound(a.opacity,1,0,1),
   glow:bound(a.glow,1,0,2),zoom:bound(a.zoom,1,.1,30),hue:bound(a.hue,0,-360,360),speed:bound(a.speed,1,0,5),palette:text(a.palette,'Aurora'),
   blend:blends.includes(a.blend)?a.blend:'source-over',visible:a.visible!==false,locked:a.locked===true}
 })
 const tracks=(Array.isArray(raw.tracks)?raw.tracks:[]).slice(0,40).flatMap(t=>{
  const index=raw.layers.findIndex(l=>l.id===t?.layer),layer=layers[index]
  if(!layer||typeof t.key!=='string'||(!trackKeys.includes(t.key)&&!(t.key.startsWith('parameter:')&&Object.hasOwn(layer.params,t.key.slice(10)))))return []
  const frames=(Array.isArray(t.frames)?t.frames:[]).slice(0,36).filter(f=>f&&typeof f==='object').map(f=>({time:bound(f.time,0,0,1),value:bound(f.value,0,-1000000,1000000),curve:Math.round(bound(f.curve,0,0,4))}))
  return [{layer:layer.id,key:t.key,frames}]
 })
 return {version:1,name:text(raw.name,'Untitled composition'),seed:Math.round(bound(raw.seed,791,1,999999999)),style:Math.round(bound(raw.style,2,0,styles.length-1)),width:Math.round(bound(raw.width,1440,320,4096)),height:Math.round(bound(raw.height,1080,320,4096)),bg:Math.round(bound(raw.bg,2,0,3)),color:hex(raw.color,'#100c25'),guides:raw.guides===true,duration:bound(raw.duration,8,1,30),fps:Math.round(bound(raw.fps,30,15,60)),pingpong:raw.pingpong===true,layers,tracks}
}
const sceneCache=new Map<string,Geometry>()
const buffers=new WeakMap<CanvasRenderingContext2D,HTMLCanvasElement[]>()
export function paintFormula(ctx:CanvasRenderingContext2D,w:number,h:number,scene:Geometry,t:number,display:Display=defaultDisplay,transparent=false){
 return render(ctx,w,h,experiments[8],experiments[8].defaults,display,t,[],{scene,transparent})
}
export function composition(ctx:CanvasRenderingContext2D,w:number,h:number,project:Artwork,clock:number,preview=false){
 const time=project.pingpong?1-Math.abs(2*clock-1):clock
 ctx.clearRect(0,0,w,h);ctx.save()
 if(project.bg===1){ctx.fillStyle=project.color;ctx.fillRect(0,0,w,h)}
 if(project.bg>=2){
  const g=ctx.createRadialGradient(w*.6,h*.45,0,w*.48,h*.55,Math.max(w,h)*.7)
  g.addColorStop(0,'#3d286b');g.addColorStop(1,project.color)
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
  if(project.bg===3){
   const rand=random(project.seed),r=Math.min(w,h)
   ctx.strokeStyle='#bfb0e73b';ctx.lineWidth=1
   for(let j=0;j<11;j++){ctx.beginPath();ctx.ellipse(w*.5,h*.5,r*(.13+j*.04),r*(.06+j*.025),.17,0,Math.PI*2);ctx.stroke()}
   ctx.fillStyle='#e5bbf7'
   for(let i=0;i<75;i++)ctx.fillRect(rand()*w,rand()*h,i%9===0?2:1,i%9===0?2:1)
  }
 }
 let targets=buffers.get(ctx);if(!targets){targets=[];buffers.set(ctx,targets)}
 const rasterLimit=preview?2:4
 let expensive=0
 for(const [i,source] of project.layers.entries()){
  if(!source.visible)continue
  const a=atTime(source,project.tracks,time),e=bySlug[a.slug],isRaster=!e.vector
  if(isRaster&&++expensive>rasterLimit)continue
  let off=targets[i];if(!off){off=document.createElement('canvas');targets[i]=off}
  const cap=preview?780:2100,ratio=Math.min(1,cap/Math.max(w,h)),targetW=Math.max(2,Math.round(w*ratio)),targetH=Math.max(2,Math.round(h*ratio))
  if(off.width!==targetW||off.height!==targetH){off.width=targetW;off.height=targetH}
  const dest=off.getContext('2d')!,palette=a.palette,view={...defaultDisplay,palette,glow:a.glow,zoom:a.zoom,construction:false}
  const phase=time===1?1:Math.min(1,Math.max(0,time*a.speed))
  if(a.formula){
   const key=JSON.stringify(a.formula)
   let scene=sceneCache.get(key)
   if(!scene){try{scene=formulaModel(a.formula)}catch{continue}
    if(sceneCache.size>=8)sceneCache.delete(sceneCache.keys().next().value!);sceneCache.set(key,scene)
   }
   paintFormula(dest,targetW,targetH,scene,phase,view,true)
  }else render(dest,targetW,targetH,e,a.params,view,phase,a.sketch,{preview,transparent:!isRaster})
  ctx.save()
  ctx.globalAlpha=bound(a.opacity,1,0,1);ctx.globalCompositeOperation=a.blend
  if(a.hue)ctx.filter='hue-rotate('+bound(a.hue,0,-360,360)+'deg)'
  ctx.translate(w*(.5+a.x),h*(.5-a.y));ctx.rotate(a.rotate*Math.PI/180)
  const size=bound(a.size,1,.05,3)
  ctx.drawImage(off,-w*size/2,-h*size/2,w*size,h*size);ctx.restore()
 }
 if(project.guides){
  ctx.strokeStyle='#fff8';ctx.setLineDash([4,7]);ctx.beginPath();ctx.rect(w*.05,h*.05,w*.9,h*.9)
  ctx.moveTo(w/2,0);ctx.lineTo(w/2,h);ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke()
 }
 ctx.restore()
}
export const initialFormula=()=>structuredClone(templates[6])
