import {bySlug} from './registry.ts'
import type {Experiment,Params} from './registry.ts'
import type {Point} from './math.ts'
import type {ArtworkLayer} from './layers.ts'
import {displayColors,vectorScene,type Display} from './render.ts'

const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
type Options={width:number;height:number;background:string;transparent:boolean;formula:boolean;branding:boolean}
export function svgArtwork(e:Experiment,p:Params,d:Display,t:number,sketch:Point[],compare:Params|undefined,layers:ArtworkLayer[],o:Options){
  const {width:w,height:h}=o
  const primary=displayColors(e,d)
  const scene=vectorScene(e,p,d,t,sketch,w,h,compare)
  const gradient=primary.map((color,i)=>'<stop offset="'+i/(primary.length-1)+'" stop-color="'+color+'"/>').join('')
  const blur=Math.max(1,Math.min(w,h)/210)*d.glow
  const defs='<defs><linearGradient id="spectrum" x2="1" y2="1">'+gradient+'</linearGradient>'+(d.glow&&!d.scientific?'<filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="'+blur+'"/></filter>':'')+'</defs>'
  const lineWidth=Math.max(.68,Math.min(w,h)/420)*d.thickness
  const artwork=scene.paths.filter(path=>path.points.length>0).map(path=>{
    if(e.category.slug==='nature'&&(path.role==='text'&&d.natureLabels===false||path.role==='guide'&&path.label&&d.natureMeasurements===false))return ''
    const points=path.points.map(pt=>pt.map(v=>v.toFixed(2)).join(',')).join(' '), color=d.scientific?primary[0]:path.color??'url(#spectrum)'
    if(path.role==='text')return '<text x="'+path.points[0][0]+'" y="'+(path.points[0][1]-(path.bodyLabel?14:0))+'" text-anchor="middle" font-size="13" fill="'+(d.scientific?'#281c4f':'#f7eaff')+'">'+escape(path.label??'')+'</text>'
    if(path.role==='dots')return path.points.map(([x,y])=>'<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+(path.width??1.25)/2+'" fill="'+color+'"/>').join('')
    if(path.role==='fill')return '<polygon fill="'+color+'" fill-opacity="'+((path.opacity??.4)*(e.category.slug==='symmetry'?d.opacity:1))+'" stroke="'+color+'" stroke-width="'+(path.width??1)*lineWidth+'" points="'+points+'"/>'
    if(path.role==='body')return '<circle cx="'+path.points[0][0]+'" cy="'+path.points[0][1]+'" r="'+Math.min(w,h)*.018*(path.width??1)+'" fill="'+color+'"/>'
    if(path.role==='sector')return '<polygon fill="'+color+'" opacity="'+(path.opacity??.2)+'" points="'+points+'"/>'
    const opacity=path.role==='chord'?(path.opacity??.21)*d.opacity:path.role==='guide'?.33:.94*d.opacity
    const stroke=lineWidth*(path.width??(path.role==='chord'?.68:1))
    const shape='stroke="'+color+'" points="'+points+'" stroke-linejoin="round" stroke-linecap="round" fill="none"'
    const glow=!d.scientific&&d.glow>0&&!['guide','chord'].includes(path.role??'')?'<polyline '+shape+' stroke-width="'+stroke*3+'" opacity="'+Math.min(.7,d.glow*.28)+'" filter="url(#glow)"/>':''
    return glow+'<polyline '+shape+' stroke-width="'+stroke+'" opacity="'+opacity+'"/>'
  }).join('')
  const overlays=layers.filter(layer=>layer.visible).map(layer=>{
    const blend=layer.blend==='screen'?'screen':layer.blend==='lighter'?'plus-lighter':'normal'
    return '<g opacity="'+layer.opacity+'" style="mix-blend-mode:'+blend+'">'+vectorScene((layer.slug&&bySlug[layer.slug])||e,layer.params,{...d,construction:false},t,layer.sketch,w,h).paths.filter(path=>!path.role).map(path=>'<polyline fill="none" stroke="'+(d.scientific?primary[0]:layer.color)+'" stroke-width="'+lineWidth+'" points="'+path.points.map(pt=>pt.map(value=>value.toFixed(2)).join(',')).join(' ')+'"/>').join('')+'</g>'
  }).join('')
  const step=Math.min(w,h)/12*d.zoom,cx=w*(.5+d.x),cy=h*(.5+d.y),grid:string[]=[]
  if(d.grid===1){
    for(let x=cx%step;x<w;x+=step)grid.push('<path d="M'+x+' 0V'+h+'"/>')
    for(let y=cy%step;y<h;y+=step)grid.push('<path d="M0 '+y+'H'+w+'"/>')
  }
  if(d.grid===2)for(let i=1;i<14;i++)grid.push('<circle cx="'+cx+'" cy="'+cy+'" r="'+i*step+'"/>')
  if(d.grid)grid.push('<path d="M'+cx+' 0V'+h+' M0 '+cy+'H'+w+'"/>')
  const caption=(value:string,y:number)=>'<text x="4%" y="'+y+'%" font-family="sans-serif" font-size="'+Math.round(w*.017)+'" fill="'+(d.scientific?'#30204c':'#f7e9ff')+'">'+escape(value)+'</text>'
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'"><title>'+escape(e.name)+'</title>'+defs+(o.transparent?'':'<rect width="100%" height="100%" fill="'+o.background+'"/>')+(grid.length?'<g stroke="#a69ac8" opacity=".38" fill="none">'+grid.join('')+'</g>':'')+artwork+overlays+(o.formula?caption(e.formula,8):'')+(o.branding?caption('MATHVERSE',94):'')+'</svg>'
}



