import {useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {Atom,AudioWaveform,BookOpen,Box,Braces,ChevronDown,CircleHelp,Clapperboard,Compass,Eclipse,Flower2,Folder,Globe,Hash,Heart,Hexagon,House,Image,Layers3,Leaf,Moon,Network,Orbit,Settings2,Sparkles,Sun,Triangle,Trophy,Waypoints,Workflow,Zap,type LucideIcon} from 'lucide-react'
import {experimentPath,experiments,groups,type Experiment} from './registry.ts'
import {cosmicPath,cosmicTitle} from './cosmic-motion/routes.ts'

type MenuItem={name:string;href:string;icon:LucideIcon}
const home={name:'Home',href:'/',icon:House}
const explore={name:'Explore',href:'/explore',icon:Compass}
const learning={name:'Learning Centre',href:'/learn',icon:BookOpen}
const creations={name:'My Creations',href:'/creations',icon:Layers3}
const createItems=[
  {name:'Art Studio',href:'/art-studio',icon:Sparkles},
  {name:'Animation Studio',href:'/animation-studio',icon:Clapperboard},
  {name:'Formula Lab',href:'/formula-lab',icon:Braces},
]
const learnItems=[learning,{name:'Challenges',href:'/challenges',icon:Trophy}]
const libraryItems=[
  creations,{name:'Favorites',href:'/favorites',icon:Heart},
  {name:'Collections',href:'/collections',icon:Folder},{name:'Gallery',href:'/gallery',icon:Image},
]
export const mobileLinks=[home,explore,creations,learning]

const studioIcons=[Orbit,Flower2,Sparkles,Triangle,Leaf,Hash,AudioWaveform,Hexagon,Zap,Box]
const studios=groups.map((group,index)=>({group,icon:studioIcons[index],pages:experiments.filter(e=>e.category===group)}))
const experimentIcons:Record<string,LucideIcon>={
  'venus-rose':Flower2,'earth-moon-stitching':Moon,'planetary-stitching':Waypoints,'planetary-mandala':Atom,
  'orbital-resonance':AudioWaveform,'binary-stars':Sparkles,'three-body':Network,'kepler-orbits':Compass,
  'epicyclic-motion':Workflow,'precessing-orbit-rosettes':Flower2,'tidal-locking':Moon,'analemma':Sun,
  'eclipse-shadow-lab':Eclipse,'venus-transits':Sun,'planetary-transfer-windows':Waypoints,
  'exoplanet-transit-light-curves':Globe,'fourier-series':AudioWaveform,'game-of-life':Network,
}

function NavigationLink({item,current,compact=false}:{item:MenuItem;current:boolean;compact?:boolean}){
  const {name,href,icon:Icon}=item
  return <a href={href} title={name} aria-label={compact?name:undefined} aria-current={current?'page':undefined} className={'menu-link'+(current?' current':'')}>
    <Icon className="menu-icon" aria-hidden="true"/><span className="menu-label">{name}</span>
  </a>
}

function MenuBranch({id,name,icon:Icon,open,active,compact=false,accent,onToggle,children}:{
  id:string;name:string;icon:LucideIcon;open:boolean;active:boolean;compact?:boolean;accent?:string;onToggle:()=>void;children:ReactNode
}){
  const panel='menu-'+id
  return <li style={accent?{'--menu-accent':accent} as CSSProperties:undefined}>
    <button type="button" className={'menu-link menu-disclosure'+(active?' in-section':'')} aria-controls={panel} aria-expanded={open} aria-label={compact?name:undefined} title={name} onClick={onToggle}>
      <Icon className="menu-icon" aria-hidden="true"/><span className="menu-label">{name}</span><ChevronDown className="menu-chevron" size={14} aria-hidden="true"/>
    </button>
    <ul className="submenu" id={panel} hidden={!open}>{children}</ul>
  </li>
}

export function MainNavigation({pathname,experiment,compact,drawerOpen,expand}:{pathname:string;experiment?:Experiment;compact:boolean;drawerOpen:boolean;expand:()=>void}){
  const studioSlug=experiment?.category.slug??studios.find(({group})=>pathname==='/'+group.slug)?.group.slug
  const activeMenu=studioSlug||pathname===explore.href?'explore':createItems.some(item=>item.href===pathname)?'create':learnItems.some(item=>item.href===pathname)?'learn':libraryItems.some(item=>item.href===pathname)?'library':null
  const [openMenu,setOpenMenu]=useState(activeMenu)
  const [openStudio,setOpenStudio]=useState(studioSlug)
  const nav=useRef<HTMLElement>(null)
  useLayoutEffect(()=>{
    const current=nav.current?.querySelector<HTMLElement>('[aria-current=page]')
    if(!current?.getClientRects().length)return
    const studio=current.closest<HTMLElement>('.submenu .submenu')
    for(const panel of [studio,nav.current]){
      if(!panel)continue
      const item=current.getBoundingClientRect(),bounds=panel.getBoundingClientRect()
      if(item.bottom>bounds.bottom)panel.scrollTop+=item.bottom-bounds.bottom+4
      else if(item.top<bounds.top)panel.scrollTop-=bounds.top-item.top+4
    }
  },[pathname,drawerOpen,compact])
  const link=(item:MenuItem,current=item.href===pathname)=> <li key={item.href}><NavigationLink item={item} current={current} compact={compact}/></li>
  const branch=(id:string,name:string,icon:LucideIcon,children:ReactNode)=><MenuBranch id={id} name={name} icon={icon} open={!compact&&openMenu===id} active={activeMenu===id} compact={compact} onToggle={()=>{
    setOpenMenu(!compact&&openMenu===id?null:id)
    if(compact)expand()
  }}>{children}</MenuBranch>
  return <nav ref={nav} className="main-menu" aria-label="Main navigation">
    <ul className="menu-root">
      {link(home)}
      {branch('explore','Explore',Compass,<>
        {link({...explore,name:'All experiments'})}
        {link({name:cosmicTitle,href:cosmicPath,icon:Sparkles})}
        {studios.map(({group,icon,pages})=><MenuBranch key={group.slug} id={group.slug} name={group.name} icon={icon} accent={group.color} open={openStudio===group.slug} active={studioSlug===group.slug} onToggle={()=>setOpenStudio(openStudio===group.slug?undefined:group.slug)}>
          {link({name:'Studio overview',href:'/'+group.slug,icon:Compass})}
          {pages.map(page=>link({name:page.name,href:experimentPath(page),icon:experimentIcons[page.slug]??icon},page.slug===experiment?.slug))}
        </MenuBranch>)}
      </>)}
      {branch('create','Create',Sparkles,createItems.map(item=>link(item)))}
      {branch('learn','Learn',BookOpen,learnItems.map(item=>link(item)))}
      {branch('library','Library',Layers3,libraryItems.map(item=>link(item)))}
      {link({name:'Settings',href:'/settings',icon:Settings2})}
      {link({name:'About',href:'/about',icon:CircleHelp})}
    </ul>
  </nav>
}
