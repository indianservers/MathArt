import {useEffect,useRef,useState} from 'react'
import type {Geometry,Point} from './math.ts'
import type {Params} from './registry.ts'

export function useGeometryWorker(id:number,params:Params,time:number,sketch:Point[]){
  const [result,setResult]=useState<{params:Params;time:number;sketch:Point[];scene:Geometry}>()
  type Request={params:Params;time:number;sketch:Point[];revision:number}
  const worker=useRef<Worker|undefined>(undefined)
  const inFlight=useRef<Request|undefined>(undefined)
  const pending=useRef<Request|undefined>(undefined)
  const revision=useRef(0)
  const enabled=[4,5,22,23,26,27,28,29,30].includes(id)&&typeof Worker!=='undefined'
  useEffect(()=>{
    if(!enabled)return
    let instance:Worker
    try{instance=new Worker(new URL('./geometry.worker.ts',import.meta.url),{type:'module'})}
    catch{return}
    worker.current=instance
    instance.onmessage=({data}:{data:{revision:number;scene:Geometry}})=>{
      const request=inFlight.current
      if(request?.revision===data.revision)setResult({...request,scene:data.scene})
      inFlight.current=pending.current
      pending.current=undefined
      if(inFlight.current)instance.postMessage({id,...inFlight.current})
    }
    instance.onerror=()=>{instance.terminate();worker.current=undefined;inFlight.current=undefined;pending.current=undefined}
    return ()=>{instance.terminate();worker.current=undefined;inFlight.current=undefined;pending.current=undefined}
  },[id,enabled])
  useEffect(()=>{
    if(!worker.current)return
    const request={params,time,sketch,revision:++revision.current}
    if(inFlight.current)pending.current=request
    else{inFlight.current=request;worker.current.postMessage({id,...request})}
  },[id,params,time,sketch])
  return result
}

