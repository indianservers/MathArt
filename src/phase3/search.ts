import {experiments,type Experiment} from '../registry.ts'
const clean=(value:string)=>value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\\(sigma|rho|beta|theta|pi|varphi|phi|sqrt|sin|cos)/g,' $1 ').replace(/[σρβθπφϕ√]/g,c=>({σ:'sigma',ρ:'rho',β:'beta',θ:'theta',π:'pi',φ:'phi',ϕ:'phi','√':'sqrt'}[c]??c))
export function editDistance(a:string,b:string){
 let older:number[]=[]
 let last=Array.from({length:b.length+1},(_,i)=>i)
 for(let i=1;i<=a.length;i++){
  const next=[i]
  for(let j=1;j<=b.length;j++){
   next[j]=Math.min(last[j]+1,next[j-1]+1,last[j-1]+Number(a[i-1]!==b[j-1]))
   if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])next[j]=Math.min(next[j],older[j-2]+1)
  }
  older=last;last=next
 }
 return last[b.length]
}
const cached=new Map<string,{name:string;body:string;words:string[]}>()
function index(e:Experiment){
 const found=cached.get(e.slug);if(found)return found
 const name=clean(e.name+' '+e.slug),body=clean([e.description,e.formula,e.insight,e.category.name,...e.presets.map(p=>p.name),...e.controls.map(c=>c.label)].join(' '))
 const meta={name,body,words:[...new Set((name+' '+body).split(/[^a-z0-9]+/).filter(Boolean))]}
 cached.set(e.slug,meta);return meta
}
export function relevance(e:Experiment,query:string){
 const q=clean(query).trim()
 if(!q)return 1
 const {name,body,words}=index(e)
 if(name.includes(q))return 100+q.length
 if(body.includes(q))return 60+q.length
 const terms=q.split(/[^a-z0-9]+/).filter(Boolean).slice(0,10)
 if(!terms.length)return 0
 let score=0
 for(const term of terms){
  if(name.includes(term))score+=20
  else if(body.includes(term))score+=12
  else if(term.length>=4&&words.some(w=>Math.abs(term.length-w.length)<3&&editDistance(term,w)<(term.length>=7?3:2)))score+=3
  else return 0
 }
 return score
}
export const ranked=(query:string)=>experiments.map(e=>[e,relevance(e,query)] as const).filter(([,s])=>s>0).sort((a,b)=>b[1]-a[1]).map(([e])=>e)
export const commands=[
 {name:'Open Formula Lab',url:'/formula-lab',keywords:'equation custom formula'},
 {name:'Open Art Studio',url:'/art-studio',keywords:'create artwork math pattern'},
 {name:'Open Animation Studio',url:'/animation-studio',keywords:'timeline tracks keyframe animation'},
 {name:'Open Challenges',url:'/challenges',keywords:'challenge quiz lesson'},
 {name:'Open Interactive Gallery',url:'/gallery',keywords:'artwork gallery'},
 {name:'Learning Centre',url:'/learn',keywords:'classroom lesson learning'},
 {name:'Start or pause animation',action:'play',keywords:'play pause start timeline'},
 {name:'Reset timeline and camera',action:'reset',keywords:'reset restart clear view'},
 {name:'Toggle glow',action:'glow',keywords:'glow effects profile'},
 {name:'Open equation inspector',action:'equation',keywords:'formula model book'},
 {name:'Save artwork',action:'save',keywords:'save creation'},
 {name:'Export artwork',action:'export',keywords:'export download'},
 {name:'Open presentation mode',action:'present',keywords:'classroom presentation fullscreen'},
]


