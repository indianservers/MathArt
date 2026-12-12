import {geometry,type Point} from './math.ts'
import type {Params} from './registry.ts'

self.onmessage=({data}:{data:{revision:number;id:number;params:Params;time:number;sketch:Point[]}})=>{
  const {revision,id,params,time,sketch}=data
  self.postMessage({revision,scene:geometry(id,params,time,sketch)})
}
