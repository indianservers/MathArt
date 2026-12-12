import {paintGeometryBackdrop} from './phase3/geometry-backdrop.ts'
import {meshGeometry} from './phase3/mesh.ts'
import {curveFamilies} from './curve-studios.ts'
import {lunarStitchSlug,planetaryExtensionStart} from './planetary-registry.ts'
import {paintPlanet,paintPlanetarySky} from './planetary-art.ts'
import {drawOrbitLabels,orbitBodyNames,orbitDashes,outlineOrbitMarker} from './orbit-labels.ts'
import {geometry,polar,samples,TAU,type Point,type Path,type Geometry} from './math.ts'
import {type Experiment,type Params} from './registry.ts'
import {drawFractal} from './fractals.ts'
import {drawField,phase2Field} from './phase2/fields.ts'
import {natureBackdrop,natureColors,naturePalettes,paintNature} from './phase2/nature-render.ts'
import {hasNatureDepth,paintNatureDepth} from './phase2/nature-depth.ts'
export const palettes:Record<string,string[]> = {
  Electric:['#140a48','#255eff','#b12dff','#ff9a32'],
  Viridis:['#3a0f59','#26738c','#33b480','#f4df42'],
  Fire:['#351041','#a41564','#f6531d','#ffed9d'],
  Ice:['#162952','#337eda','#78e9ff','#e5faff'],
  Aurora:['#8457ff','#47cfff','#ed80ff','#ffab6b'],
  Cosmic:['#6054ff','#377cff','#b698ff','#f1aaff'],
  Solar:['#ff552d','#ff9a3b','#ffd97a','#fff3bb'],
  Ocean:['#305fff','#27bdff','#76ffdc','#396feb'],
  Rainbow:['#8477ff','#ff77e1','#ffca74','#5bf3a6','#5acafa'],
  Monochrome:['#c8c8d6','#fff','#9191a9'],
  Emerald:['#12c975','#4febce','#b8ffac','#83ee6f'],
  Botanical:['#5937cc','#31c8af','#b472ed','#ffc56f'],
}
export type Display={natureMode?:'artistic'|'nature'|'3d';natureBackground?:string;natureParticles?:number;natureGrid?:number;natureLabelSize?:number;natureTrail?:number;natureLight?:number;natureLabels?:boolean;natureMeasurements?:boolean;naturePerspective?:boolean;natureTransparent?:boolean;meshWireframe?:boolean;meshNormals?:boolean;meshTransparent?:boolean;meshContours?:boolean;meshGrid?:boolean;orbitLabels?:boolean;chaosTrace?:boolean;chaosPoints?:boolean;symmetryPattern?:boolean;symmetryTilt?:boolean;fractalQuality?:number;smoothFractal?:boolean;palette:string;custom:string;customMiddle:string;customEnd:string;glow:number;exposure:number;grid:number;scientific:boolean;construction:boolean;history:boolean;opacity:number;thickness:number;zoom:number;x:number;y:number}
export const defaultDisplay:Display={palette:'Aurora',custom:'#ed84ff',customMiddle:'#9bd9ff',customEnd:'#ffabdc',glow:1,exposure:1,grid:0,scientific:false,construction:true,history:true,opacity:1,thickness:1,zoom:1,x:0,y:0}
export function displayColors(e:Experiment,d:Display){
  if(d.scientific)return ['#1c1749','#1c1749']
  if(d.palette==='Custom')return [d.custom,d.customMiddle,d.customEnd]
  if(e.category.slug==='nature'){
    if(d.palette==='Botanical'||d.palette==='Aurora')return natureColors(e.id)
    if(naturePalettes[d.palette])return naturePalettes[d.palette]
  }
  return palettes[d.palette]??palettes.Aurora
}
export const backdrop='#0d102b'
const sceneCache=new WeakMap<CanvasRenderingContext2D,{key:string;value:Geometry}>()
const staticGeometry=(id:number)=>id>=7&&id<=20||id===30
export function fitted(paths:Path[],w:number,h:number,d:Display,stretch=false){
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
  const bounds=paths.filter(path=>path.role==='bounds')
  for(const path of bounds.length?bounds:paths){if(path.bodyLabel||(path.role==='body'&&paths.length>1))continue
    for(const [x,y] of path.points){l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y)}
  }
  if(!Number.isFinite(l+r+b+t)){l=b=-1;r=t=1}
  const spanX=Math.max(.1,r-l),spanY=Math.max(.1,t-b)
  const s=Math.min(w/spanX,h/spanY)*.79*d.zoom
  const sx=stretch?w*.86/spanX*d.zoom:s,sy=stretch?h*.79/spanY*d.zoom:s
  return (pt:Point):Point=>{
    const x=(pt[0]-(l+r)/2)*sx+d.x*w,y=(-pt[1]+(b+t)/2)*sy+d.y*h
    return d.symmetryTilt?[w/2+x+y*.18,h/2+x*.12+y*.76]:[w/2+x,h/2+y]
  }
}
function gradient(ctx:CanvasRenderingContext2D,w:number,h:number,colors:string[],clock:number){
  const g=ctx.createLinearGradient(0,h,w,0)
  colors.forEach((_,i)=>g.addColorStop(i/(colors.length-1),colors[(i+clock)%colors.length]))
  return g
}
function atmosphere(ctx:CanvasRenderingContext2D,w:number,h:number,t:number){
  const bg=ctx.createRadialGradient(w*.56,h*.44,0,w*.53,h*.47,Math.max(w,h)*.65)
  bg.addColorStop(0,'#292051');bg.addColorStop(.52,'#151433');bg.addColorStop(1,'#080b20')
  ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
  for(let i=0;i<74;i++){
    const x=((i*137.036+11)%100)/100*w,y=((i*29.618+31)%100)/100*h
    ctx.fillStyle='rgba(213,205,255,'+(.11+.25*(.5+.5*Math.sin(i+t*TAU)))+')'
    ctx.fillRect(x,y,i%11===0?1.6:1,i%11===0?1.6:1)
  }
}
function waveAtmosphere(ctx:CanvasRenderingContext2D,w:number,h:number,t:number){
  atmosphere(ctx,w,h,t)
  const color=ctx.createLinearGradient(0,0,w,h)
  color.addColorStop(0,'#4d9cff');color.addColorStop(.48,'#ba5aff');color.addColorStop(1,'#f493ff')
  ctx.save()
  ctx.strokeStyle=color
  ctx.globalAlpha=.22
  ctx.lineWidth=Math.max(.55,w/850)
  for(let strand=0;strand<13;strand++){
    ctx.beginPath()
    for(let i=0;i<=76;i++){
      const x=i/76,y=h*(.63+Math.sin(x*TAU*1.7-t*TAU+strand*.07)*.12+(strand-6)*.012)
      if(i)ctx.lineTo(x*w,y)
      else ctx.moveTo(x*w,y)
    }
    ctx.stroke()
  }
  ctx.restore()
}
function numberAtmosphere(ctx:CanvasRenderingContext2D,w:number,h:number){
  const radius=Math.min(w,h)
  const space=ctx.createLinearGradient(0,h,w,0)
  space.addColorStop(0,'#110b36');space.addColorStop(.54,'#21124d');space.addColorStop(1,'#080c24')
  ctx.fillStyle=space;ctx.fillRect(0,0,w,h)
  const lights=[[.31,.6,'#6646f24d'],[.65,.37,'#a12af34a'],[.55,.75,'#245de646']] as const
  for(const [x,y,color] of lights){
    const light=ctx.createRadialGradient(x*w,y*h,0,x*w,y*h,radius*.68)
    light.addColorStop(0,color);light.addColorStop(1,color.slice(0,7)+'00')
    ctx.fillStyle=light;ctx.fillRect(0,0,w,h)
  }
}
const curveBackdrops=new Map<string,HTMLCanvasElement>()
function curveBackdrop(ctx:CanvasRenderingContext2D,w:number,h:number,showcase:boolean){
  const key=w+'×'+h+(showcase?' showcase':'')
  let backdrop=curveBackdrops.get(key)
  if(!backdrop){
    backdrop=document.createElement('canvas')
    backdrop.width=w;backdrop.height=h
    const paint=backdrop.getContext('2d')!
    atmosphere(paint,w,h,0)
    const ribbon=paint.createLinearGradient(0,0,w,h)
    ribbon.addColorStop(0,'#d043ff');ribbon.addColorStop(.37,'#4036d6')
    ribbon.addColorStop(.66,'#32adff');ribbon.addColorStop(1,'#ea4cff')
    paint.strokeStyle=ribbon;paint.lineWidth=Math.max(.5,w/1150)
    for(let side=0;side<2;side++)for(let strand=0;strand<36;strand++){
      paint.globalAlpha=.09+.13*(1-strand/36)
      paint.beginPath()
      for(let i=0;i<=120;i++){
        const u=i/120
        const wave=Math.sin(u*Math.PI*2.3+side*2.5)
        const drift=Math.sin(u*Math.PI+strand*.064)
        const y=h*((side===0?.10:.84)+.14*wave+.012*(strand-17)*drift)
        if(i)paint.lineTo(u*w,y)
        else paint.moveTo(0,y)
      }
      paint.stroke()
    }
    paint.globalAlpha=1
    for(const [x,y,color] of [[.15,.72,'#ff78e8'],[.43,.16,'#a866ff'],[.84,.32,'#577dff'],[.92,.81,'#fd9762']] as const){
      const glow=paint.createRadialGradient(x*w,y*h,0,x*w,y*h,h*.035)
      glow.addColorStop(0,'#ffffff');glow.addColorStop(.18,color);glow.addColorStop(1,color+'00')
      paint.fillStyle=glow;paint.fillRect(x*w-h*.04,y*h-h*.04,h*.08,h*.08)
    }
    if(showcase){
      const sample=document.createElement('canvas')
      sample.width=Math.round(w*.28);sample.height=Math.round(h*.37)
      const samplePaint=sample.getContext('2d')!
      const corners=[[.145,.26],[.85,.26],[.145,.71],[.85,.71]] as const
      for(const [i,[x,y]] of corners.entries()){
        const {experiment,label,preset}=curveFamilies[i]
        const palette=['Custom','Aurora','Aurora','Rainbow'][i]
        const params=experiment.presets[preset].params
        render(samplePaint,sample.width,sample.height,experiment,i===2?{...params,fx:2,fy:1,phase:0}:params,
          {...defaultDisplay,palette,custom:'#b947ff',customMiddle:'#ff68f0',customEnd:'#ffad78',glow:1.2,thickness:1.4,construction:false},1,[],{preview:true,transparent:true})
        paint.globalAlpha=.87
        paint.drawImage(sample,w*x-sample.width/2,h*y-sample.height/2)
        paint.globalAlpha=1
        paint.font='600 '+Math.max(10,Math.round(h*.024))+'px sans-serif'
        paint.fillStyle='#ede8ff'
        paint.textAlign='center'
        paint.fillText(label,w*x,h*(y+.174))
      }
    }
    if(curveBackdrops.size>=8)curveBackdrops.delete(curveBackdrops.keys().next().value!)
    curveBackdrops.set(key,backdrop)
  }
  ctx.drawImage(backdrop,0,0)
}
function pathVisible(path:Path,d:Display,e:Experiment){
  if(path.role==='bounds')return false
  if(path.bodyLabel)return d.orbitLabels!==false
  if(path.role==='guide')return d.construction
  const trajectory=e.id===64||e.id===66||e.id===67
  if(path.role==='dots')return !trajectory||d.chaosPoints!==false
  if(trajectory&&d.chaosTrace===false)return false
  if(e.category.slug==='symmetry'&&d.symmetryPattern===false)return false
  return d.history||path.role!=='chord'
}
const chartCoordinates=(id:number,p:Params)=>(id===64||id===66)&&p.view===4||id===67&&p.view===1
const renderGeometry=(e:Experiment,p:Params,t:number,sketch:Point[],d:Display)=>
  e.category.slug==='geometry-3d'?meshGeometry(e.id,p,t,d):geometry(e.id,p,t,sketch)
export function playbackPoints(path:Path,time:number):Point[]{
  const {points,playbackTip}=path
  if(time>=1||points.length<2)return points
  const last=(points.length-1)*Math.max(0,time),index=Math.floor(last),fraction=last-index
  if(fraction===0)return [...points.slice(0,index),playbackTip??points[index]]
  const [x,y]=points[index], [nextX,nextY]=points[index+1]
  return [...points.slice(0,index+1),playbackTip??[x+(nextX-x)*fraction,y+(nextY-y)*fraction]]
}
export function vectorScene(e:Experiment,p:Params,d:Display,t:number,sketch:Point[],w:number,h:number,compare?:Params){
  const {paths,progressive,stats}=renderGeometry(e,p,t,sketch,d)
  const combined=compare?[...geometry(e.id,compare,t,sketch).paths.filter(path=>!path.role).map(path=>({...path,color:'#62f4ce'})),...paths]:paths
  const project=fitted(e.id<4&&t<1?geometry(e.id,p,1).paths:combined,w,h,d,chartCoordinates(e.id,p))
  return {stats,paths:combined.filter(path=>pathVisible(path,d,e)).map(path=>({...path,points:(progressive&&!path.role?playbackPoints(path,t):path.points).map(project)}))}
}
export function render(ctx:CanvasRenderingContext2D,w:number,h:number,e:Experiment,p:Params,d:Display,t=1,sketch:Point[]=[],opts:{transparent?:boolean;preview?:boolean;background?:string;compare?:Params;scene?:Geometry;showcase?:boolean;workspace?:boolean}={}){
  const nature=e.category.slug==='nature'
  if(nature&&d.palette==='Scientific White')d={...d,scientific:true}
  const colors=displayColors(e,d)
  ctx.clearRect(0,0,w,h)
  if(opts.background){ctx.fillStyle=opts.background;ctx.fillRect(0,0,w,h)}
  else if(!opts.transparent){
    if(d.scientific){ctx.fillStyle='#fcfbff';ctx.fillRect(0,0,w,h)}
    else if(e.category.slug==='planetary')paintPlanetarySky(ctx,w,h)
    else if(nature)natureBackdrop(ctx,w,h,e.id,d,t)
    else if(e.id>=40&&e.id<=47)numberAtmosphere(ctx,w,h)
    else if(e.id>=48&&e.id<=55)waveAtmosphere(ctx,w,h,t)
    else if(e.id>=64&&e.id<=71)numberAtmosphere(ctx,w,h)
    else if(e.category.slug==='geometry-3d')paintGeometryBackdrop(ctx,w,h)
    else if(e.id<24&&!opts.preview)curveBackdrop(ctx,w,h,Boolean(opts.showcase&&w/h>=1.42))
    else atmosphere(ctx,w,h,t)
  }
  if([24,25,31].includes(e.id)){
    drawFractal(ctx,w,h,e.id,p,d,colors,Boolean(opts.preview))
    return
  }
  if(e.id>=32&&phase2Field(e.id,p)){
    const stats=drawField(ctx,w,h,e.id,p,d,t,sketch,colors,Boolean(opts.preview))
    return stats??geometry(e.id,p,t,sketch).stats
  }
  if(nature&&!opts.preview&&!opts.transparent&&!opts.compare&&hasNatureDepth(e.id,p,d)&&paintNatureDepth(ctx,w,h,e.id,p,d,t,colors)){
    return e.id===34?[Math.floor(p.count*t)+' seeds','Divergence '+p.angle.toFixed(6)+'°']:
      e.id===35?[Math.floor(p.count*t)+' scales','Divergence '+p.angle.toFixed(3)+'°',d.naturePerspective?'Perspective projection':'Orthographic projection']:
      ['Coils '+(p.turns*t).toFixed(2),'Aperture expansion ×'+Math.exp(p.growth*TAU*p.turns*t).toFixed(3)]
  }
  const key=JSON.stringify([e.id,p])
  const reusable=(staticGeometry(e.id)||nature)&&t===1
  let scene=opts.scene??(reusable&&sceneCache.get(ctx)?.key===key?sceneCache.get(ctx)!.value:renderGeometry(e,p,t,sketch,d))
  if(reusable&&!opts.scene)sceneCache.set(ctx,{key,value:scene})
  if(opts.compare) scene={...scene,paths:[...geometry(e.id,opts.compare,t,sketch).paths.filter(path=>!path.role).map(path=>({...path,color:'#62f4ce'})),...scene.paths]}
  const {paths,stats,progressive}=scene
  const viewPaths=e.id<4&&t<1?geometry(e.id,p,1).paths:paths
  const compactCamera=opts.workspace&&p.orbitView===1&&e.category.slug==='planetary'&&w/h<1.48
  const inset=opts.workspace&&e.id>=planetaryExtensionStart&&e.category.slug==='planetary'&&w/h<1.15
  const plot=fitted(viewPaths,w,h*(compactCamera ? .44 : inset ? .72 : 1),d,chartCoordinates(e.id,p))
  const project=(point:Point):Point=>{
    const [x,y]=plot(point)
    return [x,y+h*(compactCamera ? .43 : inset ? .15 : 0)]
  }
  if(nature){
    paintNature(ctx,w,h,e.id,p,d,t,scene,project,colors,Boolean(opts.preview))
    return stats
  }
  if(d.grid){
    const step=Math.min(w,h)/12*d.zoom
    const [cx,cy]=e.id<8?project([0,0]):[w/2+d.x*w,h/2+d.y*h]
    ctx.strokeStyle=d.scientific?'#d4cee8':'#a297e438';ctx.lineWidth=1;ctx.beginPath()
    if(d.grid===2){for(let i=1;i<14;i++){ctx.moveTo(cx+i*step,cy);ctx.arc(cx,cy,i*step,0,TAU)}}
    else {for(let x=cx%step;x<w;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,h)}for(let y=cy%step;y<h;y+=step){ctx.moveTo(0,y);ctx.lineTo(w,y)}}
    ctx.moveTo(cx,0);ctx.lineTo(cx,h);ctx.moveTo(0,cy);ctx.lineTo(w,cy);ctx.stroke()
  }
  const glow=d.scientific?0:d.glow
  const mainGradient=gradient(ctx,w,h,colors,0)
  const lineSize=Math.max(.68,Math.min(w,h)/420)*d.thickness
  ctx.save()
  ctx.lineCap='round';ctx.lineJoin='round'
  if(!d.scientific&&d.exposure>1.02)ctx.filter='brightness('+d.exposure+')'
  for(const role of ['fill','sector','guide','chord','trail',undefined,'dots','body','text'] as const){
    const candidates=paths.filter(path=>path.role===role&&path.points.length&&pathVisible(path,d,e))
    if(!candidates.length)continue
    if(role==='fill'){
      for(const path of candidates){
        if(path.points.length<3)continue
        ctx.beginPath();ctx.moveTo(...project(path.points[0]))
        for(let i=1;i<path.points.length;i++)ctx.lineTo(...project(path.points[i]))
        ctx.closePath()
        const color=d.scientific?'#66599a':path.color??mainGradient
        if(e.id===56&&path.color&&!d.scientific&&!opts.preview&&candidates.length<1800){
          const [ax,ay]=project(path.points[0]),[bx,by]=project(path.points[1])
          const facet=ctx.createLinearGradient(ax,ay,bx,by)
          facet.addColorStop(0,path.color);facet.addColorStop(.74,path.color);facet.addColorStop(1,'#6031bc')
          ctx.fillStyle=facet
        }else ctx.fillStyle=color
        ctx.globalAlpha=(path.opacity??.4)*d.opacity;ctx.fill()

        if(path.width!==0){
          ctx.strokeStyle=color;ctx.globalAlpha=.8*d.opacity;ctx.lineWidth=lineSize*(path.width??1)
          if(glow&&candidates.length<450&&!opts.preview){ctx.shadowBlur=4*glow;ctx.shadowColor=path.color??colors[0]}
          ctx.stroke();ctx.shadowBlur=0
        }
      }
      continue
    }
    if(role==='text'){
      if(!opts.preview){
        ctx.globalAlpha=.94;ctx.fillStyle=d.scientific?'#281c4f':'#f7eaff'
        const planetary=e.category.slug==='planetary'
        ctx.textAlign='center';ctx.textBaseline='middle'
        ctx.font=planetary?'700 '+Math.max(12,Math.min(17,h/29))+'px system-ui,sans-serif':'10px sans-serif'
        for(const path of candidates)if(path.label){
          const point=project(path.points[0])
          if(path.bodyLabel)point[1]-=14
          if(planetary){
            ctx.lineWidth=3;ctx.strokeStyle=d.scientific?'#fff':'#15112c'
            ctx.strokeText(path.label,...point)
          }
          ctx.fillText(path.label,...point)
        }
      }
      continue
    }
    if(role==='dots'){
      for(const path of candidates){
        const size=path.width??1.25
        ctx.fillStyle=d.scientific?'#2e2456':path.color??mainGradient
        ctx.globalAlpha=(path.opacity??(e.id<32?.38:.86))*d.opacity
        if(glow&&e.id>=32&&path.points.length<1100&&!opts.preview){ctx.shadowColor=path.color??colors[1];ctx.shadowBlur=Math.min(6,2.25*glow)}
        if(e.id===40&&!d.scientific&&glow){
          ctx.shadowColor=path.color??colors[1];ctx.shadowBlur=Math.min(9,4*glow)
        }
        for(const point of path.points){
          const [x,y]=project(point)
          if(e.id===40&&!d.scientific){
            const radius=Math.max(.7,size*.59)
            ctx.beginPath();ctx.arc(x,y,radius,0,TAU);ctx.fill()
          }
          else if(e.id<32||size<2)ctx.fillRect(x-size/2,y-size/2,size,size)
          else{ctx.beginPath();ctx.arc(x,y,size/2,0,TAU);ctx.fill()}
        }
        ctx.shadowBlur=0
      }
      continue
    }
    if(role==='body'){
      ctx.globalAlpha=1
      const labels=e.id<8&&!opts.preview?orbitBodyNames(e.id,p):[]
      const positions:{point:Point;text:string;radius:number;index:number}[]=[]
      const earth=candidates.find(body=>body.label==='Earth')
      const earthPoint=earth&&project(earth.points[0])
      const markerSize=Math.max(3,Math.min(w,h)*.018)
      const overlapsEarth=(body:Path)=>{
        if(!earthPoint||body.label!=='Moon')return false
        const [x,y]=project(body.points[0])
        return Math.hypot(x-earthPoint[0],y-earthPoint[1])<markerSize*2.1
      }
      const combinedMoon=candidates.some(overlapsEarth)
      for(const [index,body] of candidates.entries()){
        if(overlapsEarth(body))continue
        const [x,y]=project(body.points[0]),r=markerSize*(body.width??1)
        const surface=body.label??(e.id===4||e.id===5?(body.width ? undefined : body.color==='#74bcff'?'Blue star':'Sun'):e.id===6?(body.color==='#ffc566'?'Sun':'Earth'):undefined)
        if((e.id<8||e.slug===lunarStitchSlug)&&!d.scientific&&surface)paintPlanet(ctx,surface,x,y,r*(surface==='Sun'?1.48:1.2),glow)
        else {
        const g=ctx.createRadialGradient(x-r*.28,y-r*.37,0,x,y,r)
        g.addColorStop(0,'#fff8ee');g.addColorStop(.36,body.color??'#f6d0ff');g.addColorStop(1,d.scientific?'#34255f':'#393063')
        ctx.shadowBlur=glow*r*2.8;ctx.shadowColor=body.color??'#e8b3ff'
        ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()}
        const name=labels[index]??(e.slug===lunarStitchSlug&&!opts.preview?body.label:undefined)
        if(name)positions.push({point:[x,y],index,text:body===earth&&combinedMoon?'Earth & Moon':name,radius:r*(surface==='Sun'?1.48:1.2)+2})
        else if(body.label&&d.construction&&d.orbitLabels!==false&&!opts.preview){ctx.shadowBlur=0;ctx.fillStyle=d.scientific?'#312451':'#eadcff';ctx.font=Math.max(10,Math.min(15,h/39))+'px sans-serif';ctx.fillText(body.label,x+r+4,y+4)}
      }
      ctx.shadowBlur=0
      positions.forEach(({point,radius,index})=>outlineOrbitMarker(ctx,point,radius,index))
      if(d.orbitLabels!==false&&positions.length)drawOrbitLabels(ctx,w,h,positions,Math.min(h*.22,86),Math.min(h*.17,62))
      continue
    }
    const step=role==='chord'&&e.id<32?Math.max(1,Math.ceil(candidates.length/(opts.preview?230:3200))):1
    if(role==='chord'){
      ctx.globalCompositeOperation=d.scientific?'source-over':'lighter'
      for(let i=0;i<candidates.length;i+=step){
        const path=candidates[i], [a,b]=path.points.map(project)
        ctx.strokeStyle=d.scientific?'#352b6a':path.color??colors[Math.floor(i/candidates.length*12)%colors.length]
        const numberLine=e.id===40&&!d.scientific
        ctx.globalCompositeOperation=d.scientific?'source-over':path.blend??(numberLine?'screen':'lighter')
        ctx.globalAlpha=(path.opacity??(candidates.length>750?.09:.22))*d.opacity*(numberLine?1.08:1)
        ctx.lineWidth=lineSize*(numberLine?1.08:.68)
        if((numberLine||e.id===56&&candidates.length<2400&&!d.scientific)&&glow){ctx.shadowBlur=(numberLine?1.8:3.4)*glow;ctx.shadowColor=path.color??colors[1]}
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
      }
      ctx.globalCompositeOperation='source-over';ctx.shadowBlur=0
      continue
    }
    for(const [pathIndex,path] of candidates.entries()){
      const points=progressive&&!role?playbackPoints(path,t):path.points,count=points.length
      if(count<2)continue
      ctx.beginPath();ctx.moveTo(...project(points[0]))
      for(let i=1;i<count;i++)ctx.lineTo(...project(points[i]))
      ctx.strokeStyle=d.scientific?'#302550':path.color??mainGradient
      const width=lineSize*(path.width??1)
      const patterned=e.id<8&&!opts.preview&&(role==='guide'||role==='trail')
      if(patterned)ctx.setLineDash(orbitDashes[(path.orbitIndex??pathIndex)%orbitDashes.length])
      if(role==='sector'){ctx.globalAlpha=path.opacity??.2;ctx.fillStyle=path.color??mainGradient;ctx.fill();continue}
      if(role==='guide'){ctx.globalAlpha=path.color?.64:e.id<8&&!d.scientific?.72:.33;ctx.lineWidth=e.id<8&&!d.scientific?lineSize*1.35:.8;ctx.stroke();if(patterned)ctx.setLineDash([]);continue}
      if(glow>0&&candidates.length<95){
        ctx.globalCompositeOperation='lighter'
        ctx.globalAlpha=.14*glow;ctx.lineWidth=width*8;ctx.stroke()
        ctx.globalAlpha=.3*glow;ctx.lineWidth=width*3.1;ctx.stroke()
        ctx.globalCompositeOperation='source-over'
      }
      ctx.globalAlpha=.94*d.opacity*Math.min(1,d.exposure);ctx.lineWidth=width;ctx.stroke()
      if(glow&&candidates.length<10){ctx.strokeStyle='#f1e5ff';ctx.globalAlpha=.43*glow;ctx.lineWidth=Math.max(.42,width*.45);ctx.stroke()}
      if(patterned)ctx.setLineDash([])
      if(progressive&&!role&&t<1){
        const [x,y]=project(points[count-1])
        ctx.fillStyle=d.scientific?'#352868':'#fff2fe'
        ctx.shadowColor=colors[0];ctx.shadowBlur=8*glow
        ctx.beginPath();ctx.arc(x,y,2.3,0,TAU);ctx.fill();ctx.shadowBlur=0
      }
    }
  }
  ctx.restore()
  return stats
}

export function drawHero(ctx:CanvasRenderingContext2D,w:number,h:number,time:number,decoration=false){
  ctx.clearRect(0,0,w,h)
  const u=Math.min(w/790,h/340), ox=(w-790*u)/2,oy=(h-340*u)/2
  ctx.save();ctx.translate(ox,oy);ctx.scale(u,u)
  const cx=407,cy=170
  const haze=ctx.createRadialGradient(cx,cy,15,cx,cy,360)
  haze.addColorStop(0,'#302066');haze.addColorStop(.34,'#3b286fd9');haze.addColorStop(.67,'#8970dd85');haze.addColorStop(1,'#b7a7fd00')
  ctx.save();ctx.translate(cx,cy);ctx.scale(1,.75);ctx.translate(-cx,-cy);ctx.fillStyle=haze;ctx.fillRect(0,-90,790,540);ctx.restore()
  const light=(x:number,y:number,r:number,color:string)=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2)
  }
  light(524,103,140,'#c194ff90');light(300,193,115,'#477bffaa');light(610,244,101,'#5965eb70')
  const stroke=(points:Point[],color:string|CanvasGradient,width:number,alpha:number)=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha
    ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.stroke();ctx.globalAlpha=1
  }
  if(!decoration) for(let k=0;k<21;k++){
    const g=ctx.createLinearGradient(3,0,780,0);g.addColorStop(0,'#c58dfe00');g.addColorStop(.3,'#9164fa');g.addColorStop(.64,'#aaa2ff');g.addColorStop(1,'#64bdf900')
    stroke(samples(x=>[x,245+Math.sin(x/89+k*.09+time*.45)*27+Math.sin(x/46-k*.095-time*.22)*11+k*2.8],790,110),g,.65,.34)
  }
  for(let i=0;i<103;i++){
    const x=((i*137.19+13)%100)/100*772+8,y=((i*31.618+17)%100)/100*310
    const falloff=Math.max(0,1-Math.hypot((x-cx)/412,(y-cy)/258))
    ctx.globalAlpha=falloff*(.32+.46*(.5+.5*Math.sin(i+time)))
    ctx.fillStyle=i%4===0?'#ffe1ad':'#f9eaff';ctx.beginPath();ctx.arc(x,y,i%15===0?1.7:.77,0,TAU);ctx.fill()
  }
  ctx.globalAlpha=1
  const ellipse=(a:number,rx:number,ry:number,rotation=-.15):Point=>{
    const x=rx*Math.cos(a),y=ry*Math.sin(a)
    return [cx+x*Math.cos(rotation)-y*Math.sin(rotation),cy+x*Math.sin(rotation)+y*Math.cos(rotation)]
  }
  for(let i=0;i<6;i++){
    const pts=samples(a=>ellipse(a,116+i*30,44+i*10),TAU,190),g=ctx.createLinearGradient(170,130,650,230)
    g.addColorStop(0,'#a19cff');g.addColorStop(.35,'#8ecfff');g.addColorStop(.68,'#fff1ff');g.addColorStop(1,'#ffb9ee')
    stroke(pts,g,8,.085);stroke(pts,g,3,.28);stroke(pts,g,i%3===0?1.2:.72,.78)
  }
  const rose=ctx.createLinearGradient(250,115,551,195)
  rose.addColorStop(0,'#71e0ff');rose.addColorStop(.27,'#839dff');rose.addColorStop(.56,'#e56fff');rose.addColorStop(.8,'#ffa2f0');rose.addColorStop(1,'#ffd396')
  for(let i=0;i<26;i++){
    const pts=samples(a=>{const r=(131-i*1.52)*Math.cos(4*a+i*.041);return [cx+r*Math.cos(a+.23+time*.09),cy+r*Math.sin(a+.23+time*.09)*.89]},TAU,490)
    if(i===0){stroke(pts,rose,15,.11);stroke(pts,rose,6,.28)}
    stroke(pts,rose,i===0?2.5:.69,i===0?1:.38);if(i===0)stroke(pts,'#fee4ff',.76,.76)
  }
  const branch=(x:number,y:number,len:number,a:number,depth:number)=>{
    const [dx,dy]=polar(len,a),xx=x+dx,yy=y+dy
    stroke([[x,y],[xx,yy]],['#9c7dfe','#9bb9ff','#7377ee','#d986ff','#a983fe'][depth%5],Math.max(.7,len*.07),.52)
    if(depth>0){branch(xx,yy,len*.69,a+.52,depth-1);branch(xx,yy,len*.66,a-.64,depth-1)}
  }
  if(!decoration){branch(546,130,43,-1.13,7);branch(588,104,31,-.78,6);branch(518,140,29,-1.65,6)}
  light(cx,cy,37,'#ffcc72d0');light(cx,cy,12,'#fff5d4ff')
  const bodies=[{a:2.45,rx:177,ry:63,r:31,c:'#5e8cfa',d:'#21234c'},{a:.36,rx:237,ry:83,r:17,c:'#b18ef9',d:'#31235a'},{a:4.15,rx:217,ry:70,r:15,c:'#ffbc83',d:'#774b95'},{a:1.86,rx:218,ry:78,r:13,c:'#ed986e',d:'#65457f'}]
  for(const p of bodies){
    const [x,y]=ellipse(p.a+time*.2,p.rx,p.ry)
    light(x,y,p.r*1.66,p.c+'83')
    const g=ctx.createRadialGradient(x-p.r*.34,y-p.r*.42,p.r*.08,x+p.r*.13,y+p.r*.1,p.r*1.05)
    g.addColorStop(0,'#fff9ee');g.addColorStop(.24,p.c);g.addColorStop(.75,p.d);g.addColorStop(1,'#17132c')
    ctx.save();ctx.beginPath();ctx.arc(x,y,p.r,0,TAU);ctx.clip();ctx.fillStyle=g;ctx.fillRect(x-p.r,y-p.r,p.r*2,p.r*2)
    for(let i=0;i<14;i++){
      stroke(samples(z=>[x+z,y+(i-7)*p.r/6+Math.sin(z/(p.r*.2)+i*.59)*p.r*.1],2*p.r,32,-p.r),'#fff1ed',i%4===0?1.2:.45,.15)
    }
    ctx.restore();ctx.strokeStyle='#ead5ffbf';ctx.lineWidth=.7;ctx.beginPath();ctx.arc(x,y,p.r,0,TAU);ctx.stroke()
  }
  const torus=(a:number,b:number):Point=>{
    const r=46+15*Math.cos(b),x=r*Math.cos(a),y=r*Math.sin(a),z=15*Math.sin(b)
    return [647+x*.93+y*.34,251+y*.44-x*.2+z]
  }
  const mesh=ctx.createLinearGradient(590,230,704,252);mesh.addColorStop(0,'#ffb8f9');mesh.addColorStop(.55,'#ad9dff');mesh.addColorStop(1,'#95eeff')
  light(644,251,85,'#afb1ff9a')
  for(let i=0;i<18;i++)stroke(samples(a=>torus(a,i*TAU/18+time*.25),TAU,120),mesh,.9,.68)
  for(let i=0;i<36;i++)stroke(samples(b=>torus(i*TAU/36,b),TAU,48),mesh,.78,.59)
  const verts:Point[]=Array.from({length:6},(_,i)=>{const [x,y]=polar(35,i*TAU/6+time*.4);return [690+x,112+y]})
  const tops:Point[]=[[690,72],[690,152]]
  for(let i=0;i<6;i++){
    stroke([verts[i],verts[(i+1)%6]],'#eee4ff',1,.8)
    stroke([tops[i%2],verts[i],tops[1-i%2]],i%2?'#9edfff':'#ffcdfa',.9,.73)
  }
  for(let i=0;i<12;i++){
    const [x,y]=ellipse(i*TAU/12+time*.29,236,83)
    light(x,y,8,i%2?'#f8bfffbd':'#92ddffbd')
    ctx.fillStyle='#fff4ff';ctx.fillRect(x-.8,y-.8,1.6,1.6)
  }
  ctx.restore()
}
