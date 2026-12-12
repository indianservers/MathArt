import type {Geometry,Path,Point} from '../math.ts'
import type {Params} from '../registry.ts'
import type {Display} from '../render.ts'
import {add,polar,random,spin,TAU} from './primitives.ts'

export const naturePalettes:Record<string,string[]>={
 'Royal Gold':['#7151d2','#ffab32','#fff0ac'],
 'Cosmic Violet':['#4235a7','#b460ff','#f8adff'],
 'Electric Blue':['#336aff','#43dbff','#deffff'],
 'Emerald Nature':['#157557','#5dd68d','#fff09e'],
 Aurora:['#8457ff','#47cfff','#ed80ff','#ffab6b'],
 'Neon Mathematics':['#7149fa','#1efad1','#c7ff39'],
 'Scientific White':['#292554','#3c5085','#152540'],
 'Minimal Black':['#6a6b83','#b6bac9','#ffffff'],
 'Iridescent Pearl':['#568d9c','#c5a9fb','#fff0c7'],
 'Cinematic Universe':['#4b45dc','#ff8b6d','#ffda91'],
}
const identities:Record<number,{colors:string[];light:string;background:string}>={
 32:{colors:['#a85bff','#fabe57','#ffe4a2'],light:'#6235a3',background:'#0a0715'},
 33:{colors:['#6648dc','#ffac32','#fff1ad'],light:'#292870',background:'#040717'},
 34:{colors:['#337c46','#e89c21','#ffdf59'],light:'#214c36',background:'#060e13'},
 35:{colors:['#28544c','#ac6e3b','#ffc87e'],light:'#194837',background:'#060e17'},
 36:{colors:['#822ef6','#4283ff','#81f1ff'],light:'#382566',background:'#06061a'},
 37:{colors:['#267b96','#32fbd9','#e1ffff'],light:'#0f5d65',background:'#031017'},
 38:{colors:['#5c9da3','#a081b9','#ffe0aa'],light:'#304870',background:'#070a18'},
 39:{colors:['#193582','#33afa3','#ecffa2'],light:'#12405b',background:'#040d1b'},
}
export const natureColors=(id:number)=>identities[id].colors
const stars=(()=>{const rand=random(7049);return Array.from({length:540},()=>[rand(),rand(),rand(),rand()])})()
export function natureBackdrop(ctx:CanvasRenderingContext2D,w:number,h:number,id:number,d:Display,t:number){
 const theme=identities[id],light=ctx.createRadialGradient(w*.53,h*.49,0,w*.53,h*.49,Math.max(w,h)*.68)
 const base=d.natureBackground??(d.palette==='Minimal Black'?'#000000':theme.background)
 ctx.fillStyle=base;ctx.fillRect(0,0,w,h)
 light.addColorStop(0,theme.light+'af');light.addColorStop(.48,theme.light+'38');light.addColorStop(1,theme.light+'00')
 if(d.palette!=='Minimal Black'){ctx.fillStyle=light;ctx.fillRect(0,0,w,h)}
 ctx.save()
 for(let i=0;i<stars.length*(d.natureParticles??.72);i++){
  const [a,b,c,phase]=stars[i]
  ctx.globalAlpha=(.12+.51*c*c)*(.8+.2*Math.sin(TAU*(t+phase)))
  ctx.fillStyle=i%5===0?theme.colors[1]:i%3===0?theme.colors[2]:'#b4c6ff'
  const size=c>.985?2:c>.78?1.35:.7
  ctx.fillRect(a*w,b*h,size,size)
 }
 ctx.restore()
}
const cap=(x:number)=>Math.min(1,Math.max(0,x))
const seedSpriteCache=new Map<string,HTMLCanvasElement>()
function seedSprite(color:string){
 let tile=seedSpriteCache.get(color)
 if(tile)return tile
 tile=document.createElement('canvas');tile.width=tile.height=32
 const ctx=tile.getContext('2d')!,shade=ctx.createRadialGradient(11,9,1,18,18,16)
 shade.addColorStop(0,'#fffbd1');shade.addColorStop(.31,color);shade.addColorStop(.8,'#55331d');shade.addColorStop(1,'#171413')
 ctx.fillStyle=shade;ctx.beginPath();ctx.ellipse(16,16,9,15,.13,0,TAU);ctx.fill()
 if(seedSpriteCache.size>120)seedSpriteCache.clear()
 seedSpriteCache.set(color,tile)
 return tile
}
function shellOverlay(ctx:CanvasRenderingContext2D,project:(p:Point)=>Point,p:Params,t:number){
 const center:Point=[-.04,-.12],turns=TAU*1.85
 const convert=(q:Point)=>project(spin(q,p.rot*Math.PI/180))
 const reveal=cap((t-.87)/.13)
 ctx.save()
 ctx.globalAlpha=reveal*.84
 // Draw a conceptual cross-section with radial chamber walls and a growing outer whorl.
 const shell=(a:number,v:number)=>convert(add(center,polar(.75*Math.exp(.186*(a-turns))*v,a-1.72)))
 for(let band=31;band>=0;band--){
  const start=band*turns/32,end=(band+1)*turns/32
  const rim=shell(end,1),base=shell(start,.39)
  const gradient=ctx.createLinearGradient(...base,...rim)
  gradient.addColorStop(0,'#ffe1a0');gradient.addColorStop(.19,'#704749');gradient.addColorStop(.5,band%2?'#16194d':'#252e71')
  gradient.addColorStop(.79,band%2?'#425cbd':'#6e45aa');gradient.addColorStop(1,'#e1a556')
  ctx.beginPath();ctx.moveTo(...base)
  ctx.quadraticCurveTo(...shell(start+.24,.7),...shell(start,1))
  for(let i=1;i<=12;i++)ctx.lineTo(...shell(start+i*(end-start)/12,1))
  ctx.quadraticCurveTo(...shell(end+.24,.7),...shell(end,.39))
  ctx.closePath();ctx.fillStyle=gradient;ctx.fill()
  ctx.strokeStyle='#ffc985';ctx.lineWidth=.65;ctx.stroke()
 }
 ctx.restore()
}
function labeledArrow(ctx:CanvasRenderingContext2D,a:Point,b:Point,label:string,artistic:boolean){
 const theta=Math.atan2(b[1]-a[1],b[0]-a[0])
 const middle:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2]
 ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
 for(const [tip,angle] of [[a,theta],[b,theta+Math.PI]] as const){
  ctx.beginPath();ctx.moveTo(...tip)
  ctx.lineTo(...add(tip,polar(8,angle-.37)));ctx.lineTo(...add(tip,polar(8,angle+.37)));ctx.closePath();ctx.fill()
 }
 ctx.strokeStyle=artistic?'#080d20':'#fcfbff';ctx.lineWidth=6
 ctx.strokeText(label,...middle);ctx.fillText(label,...middle);ctx.lineWidth=1
}
export function paintNature(ctx:CanvasRenderingContext2D,w:number,h:number,id:number,p:Params,d:Display,t:number,scene:Geometry,project:(p:Point)=>Point,colors:string[],preview:boolean){
 const {paths,progressive}=scene
 const artistic=!d.scientific,unit=Math.max(.7,Math.min(w,h)/435)
 const warm=id===32||id===33,opacity=d.opacity
 const ink=artistic?(warm?colors[1]:colors[2]):'#153155'
 const glow=artistic?d.glow:0
 const gradient=ctx.createLinearGradient(0,h,w,0)
 colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color))
 const useModelColors=d.palette==='Botanical'||d.palette==='Aurora'
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round'
 if(artistic&&d.exposure!==1)ctx.filter='brightness('+d.exposure+')'
 const trace=(points:Point[],close=false)=>{
  ctx.beginPath()
  points.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)))
  if(close)ctx.closePath()
 }
 if(id===33&&p.mode===0&&artistic&&d.natureMode!=='artistic'){
  ctx.save();trace(paths.find(path=>path.role==='bounds')!.points,true);ctx.clip()
  shellOverlay(ctx,project,p,t);ctx.restore()
 }
 if(id===34&&artistic){
  const [x,y]=project([0,0]),[edge]=project([p.spacing,0]),r=Math.abs(edge-x)
  if(r>0){
   const bed=ctx.createRadialGradient(x,y,0,x,y,r)
   bed.addColorStop(0,'#284f29');bed.addColorStop(.25,'#3e4a1c');bed.addColorStop(.69,'#624114');bed.addColorStop(1,'#2d1a0e00')
   ctx.globalAlpha=.62*opacity;ctx.fillStyle=bed;ctx.beginPath();ctx.arc(x,y,r*Math.sqrt(t),0,TAU);ctx.fill()
  }
 }
 if(id===36&&artistic&&d.natureMode==='nature'){
  const radius=p.radius*Math.exp(p.growth*p.turns*TAU)
  const [x,y]=project([0,0]),[edge]=project([radius,0]),r=Math.abs(edge-x)
  const core=ctx.createRadialGradient(x,y,0,x,y,Math.max(1,r*.54))
  core.addColorStop(0,'#ffe4c2dd');core.addColorStop(.11,'#e394fa77');core.addColorStop(.42,'#5851e25c');core.addColorStop(1,'#6256ef00')
  ctx.globalAlpha=.64;ctx.fillStyle=core;ctx.fillRect(x-r,y-r,r*2,r*2)
  for(let i=0;i<stars.length;i++){
   const [f,scatter,brightness,phase]=stars[i],a=f*p.turns*TAU
   const q=p.radius*Math.exp(a*p.growth)*(1+(scatter-.5)*.53)
   const [u,v]=project(polar(q,(p.cw?a:-a)+p.rot*Math.PI/180+i%2*Math.PI+(phase-.5)*.5))
   ctx.globalAlpha=(.13+brightness*.54)*Math.min(1,t*1.4);ctx.fillStyle=i%11===0?'#ffccab':'#b3c7ff'
   ctx.fillRect(u,v,brightness> .95?2:1,brightness> .95?2:1)
  }
 }
 for(const path of paths){
  if(path.role!=='fill'||!path.points.length)continue
  trace(path.points,true)
  const a=project(path.points[0]),b=project(path.points[2]??path.points[1]),color=(useModelColors?path.color:undefined)??colors[0]
  if(artistic){
   const fill=ctx.createLinearGradient(...a,...b)
   fill.addColorStop(0,color);fill.addColorStop(.56,warm?'#54277f':color);fill.addColorStop(1,warm?'#171331':colors[1])
   ctx.fillStyle=fill
  }else ctx.fillStyle='#6789a5'
  ctx.globalAlpha=(path.opacity??.2)*opacity;ctx.fill()
  ctx.globalAlpha=.92*opacity
  ctx.strokeStyle=warm?ink:artistic?color:'#24435c';ctx.lineWidth=unit*(warm?1.2:.6)*d.thickness
  if(glow&&warm){ctx.shadowColor=colors[1];ctx.shadowBlur=5*glow*unit}
  ctx.stroke();ctx.shadowBlur=0
  if(warm&&artistic){
   ctx.fillStyle=colors[2]
   for(const pt of path.points){
    const [x,y]=project(pt)
    ctx.globalAlpha=.65+.3*Math.sin(t*TAU+x*.05)
    ctx.beginPath();ctx.arc(x,y,unit*2,0,TAU);ctx.fill()
   }
  }
 }
 if(!preview&&d.grid){
  const [x,y]=project([0,0]),step=Math.max(14,Math.min(w,h)*.054*d.zoom)
  ctx.globalAlpha=d.natureGrid??.26;ctx.strokeStyle=artistic?'#949fc7':'#6a8199';ctx.lineWidth=.65
  ctx.beginPath()
  if(d.grid===2){
   for(let radius=step;radius<Math.hypot(w,h);radius+=step){ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,TAU)}
  }else{
   for(let i=x%step;i<w;i+=step){ctx.moveTo(i,0);ctx.lineTo(i,h)}
   for(let i=y%step;i<h;i+=step){ctx.moveTo(0,i);ctx.lineTo(w,i)}
  }
  ctx.stroke()
 }
 if(!preview&&!artistic){
  const [x,y]=project([0,0])
  ctx.globalAlpha=.3;ctx.strokeStyle='#6a8199';ctx.lineWidth=1.2
  ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()
 }
 for(const path of paths){
  if(path.points.length<2||path.role&&path.role!=='guide'&&path.role!=='trail')continue
  if(path.role==='guide'&&(!d.construction||path.label))continue
  const {points}=path,amount=progressive&&!path.role?(points.length-1)*t:points.length-1,last=Math.floor(amount)
  const visible=points.slice(0,last+1)
  if(last+1<points.length){
   const [x,y]=points[last],next=points[last+1],f=amount-last
   visible.push([x+(next[0]-x)*f,y+(next[1]-y)*f])
  }
  trace(visible)
  const width=unit*(path.width??1)*d.thickness
  ctx.strokeStyle=artistic?(useModelColors||path.role==='guide'?path.color??gradient:warm?ink:gradient):ink
  if(path.role==='guide'){
   ctx.globalAlpha=artistic?.34:.56;ctx.lineWidth=unit*.75;ctx.stroke();continue
  }
  if(glow){
   ctx.globalAlpha=(warm?.12:.075)*glow*opacity;ctx.lineWidth=width*(warm?10:8);ctx.stroke()
   ctx.globalAlpha=(warm?.29:.21)*glow*opacity;ctx.lineWidth=width*3.1;ctx.stroke()
  }
  ctx.globalAlpha=.97*opacity;ctx.lineWidth=width;ctx.stroke()
  if(artistic){
   ctx.strokeStyle=warm?'#fff3c9':'#efffff';ctx.globalAlpha=.5*opacity;ctx.lineWidth=width*.31;ctx.stroke()
   if(visible.length>10&&(id===32||path.role==='trail'||progressive)){
    const head=t<1?visible.length-1:Math.floor((id===37?.84:.66)*visible.length)
    const tail=Math.round(visible.length*(d.natureTrail??.15))
    ctx.fillStyle=warm?'#fff4c2':'#dffffb'
    for(let n=0;n<8;n++){
     const tip=visible[Math.max(0,head-Math.round(n*tail/7))]
     const [x,y]=project(tip)
     ctx.globalAlpha=(1-n/8)*opacity;ctx.shadowColor=ink;ctx.shadowBlur=glow*12
     ctx.beginPath();ctx.arc(x,y,unit*(n===0?3:1.35),0,TAU);ctx.fill()
    }
    ctx.shadowBlur=0
   }
  }
 }
 let band=0
 for(const path of paths.filter(path=>path.role==='dots')){
  const color=useModelColors?path.color??colors[1]:colors[band++%colors.length]
  const sprite=artistic&&id===34?seedSprite(color):null
  const size=(path.width??2)*unit*(id===34?2.85:1)*Math.sqrt(d.zoom)
  ctx.globalAlpha=.95*opacity;ctx.fillStyle=artistic?color:'#234763'
  for(const point of path.points){
   const [x,y]=project(point)
   if(sprite)ctx.drawImage(sprite,x-size*.5,y-size*.5,size,size)
   else{ctx.beginPath();ctx.arc(x,y,size*.38,0,TAU);ctx.fill()}
  }
 }
 if(!preview){
  ctx.font='600 '+Math.max(9,unit*13*(d.natureLabelSize??1))+'px system-ui'
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.globalAlpha=.96
  ctx.fillStyle=artistic?'#fff4e8':'#163454'
  if(d.natureLabels!==false)for(const path of paths)if(path.role==='text'&&path.label)ctx.fillText(path.label,...project(path.points[0]))
  if(d.natureMeasurements!==false)for(const path of paths)if(path.role==='guide'&&path.label){
   ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=1
   const [a,b]=path.points.map(project)
   ctx.save()
   labeledArrow(ctx,a,b,path.label,artistic)
   ctx.restore()
  }
  const reference=id===33&&p.mode===0&&d.natureMode!=='artistic'&&t>.94?'Procedural shell illustration':
   id===36&&d.natureMode==='nature'?'Procedural spiral galaxy illustration':undefined
  if(reference&&artistic&&d.natureLabels!==false){
   ctx.globalAlpha=.64;ctx.font='500 '+Math.max(8,unit*9)+'px system-ui'
   ctx.textAlign='right';ctx.fillText(reference,w*.965,h*.963)
  }
 }
 ctx.restore()
}
export function natureHit(paths:Path[],project:(p:Point)=>Point,x:number,y:number){
 for(const path of [...paths].reverse()){
  if(path.role!=='fill'||!path.label)continue
  const corners=path.points.map(project)
  const signs=corners.map(([a,b],i)=>{const [c,d]=corners[(i+1)%corners.length];return (c-a)*(y-b)-(d-b)*(x-a)})
  if(signs.every(v=>v>=0)||signs.every(v=>v<=0))return path.label
 }
}
