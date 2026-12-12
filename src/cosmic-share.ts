export type SharedCosmicView={
  view:'milky-way'|'local-group'|'solar'|'compare'
  years:number
  start:number
  follow?:string
  object?:string
  mode?:'top'|'side'|'3d'
  yaw?:number
  pitch?:number
  speed?:number
  trail?:'recent'|'full'|'off'
  paths?:boolean
  planets?:boolean
  arrows?:boolean
  magnified?:boolean
  spin?:boolean
  frozenAt?:number
  scenario?:'approach'|'wide'
  reveal?:boolean
}

const time=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100e9?value:undefined
const flag=(value:unknown)=>typeof value==='boolean'?value:undefined
const name=(value:unknown)=>typeof value==='string'&&value.length<=32?value:undefined
const angle=(value:unknown,max:number)=>typeof value==='number'&&Number.isFinite(value)?Math.max(-max,Math.min(max,value)):undefined

export function readCosmicLink(search:string):SharedCosmicView|undefined{
  const value=new URLSearchParams(search).get('cosmic')
  if(!value||value.length>1800)return
  try{
    const raw=JSON.parse(value) as SharedCosmicView
    if(!raw||!['milky-way','local-group','solar','compare'].includes(raw.view))return
    const years=time(raw.years),start=time(raw.start)
    if(years===undefined||start===undefined||start>years)return
    return {
      view:raw.view,years,start,follow:name(raw.follow),object:name(raw.object),
      mode:['top','side','3d'].includes(raw.mode??'')?raw.mode:undefined,
      yaw:angle(raw.yaw,Math.PI*2),pitch:angle(raw.pitch,1.5),
      speed:[.5,1,2,4].includes(raw.speed??0)?raw.speed:undefined,
      trail:['recent','full','off'].includes(raw.trail??'')?raw.trail:undefined,
      paths:flag(raw.paths),planets:flag(raw.planets),arrows:flag(raw.arrows),magnified:flag(raw.magnified),
      spin:flag(raw.spin),frozenAt:time(raw.frozenAt),scenario:raw.scenario==='wide'?'wide':undefined,reveal:flag(raw.reveal),
    }
  }catch{return}
}

export function cosmicLink(settings:SharedCosmicView){
  const url=new URL(location.pathname,location.origin)
  url.searchParams.set('cosmic',JSON.stringify(settings))
  return url.href
}
