import {ArrowUpRight,Orbit} from 'lucide-react'
import {cosmicDescription,cosmicPath,cosmicTitle} from './routes.ts'
import './launch.css'

export function CosmicLaunch(){
 return <a href={cosmicPath} className="cosmic-launch">
  <span className="cosmic-launch-art" aria-hidden="true"><Orbit size={25}/></span>
  <span><strong>{cosmicTitle}</strong><small>{cosmicDescription}</small></span><ArrowUpRight size={17} aria-hidden="true"/>
 </a>
}
