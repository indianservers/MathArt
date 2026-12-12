import type {Experiment,Params} from '../src/registry.ts'
import {modelInputValue} from '../src/registry.ts'
import {random} from '../src/phase2/primitives.ts'

export type ModelCase={name:string;params:Params;kind:'preset'|'default'|'endpoint'|'corner'}

export function* modelCases(experiment:Experiment,acrossPresets=true):Generator<ModelCase>{
 const {controls,defaults,presets}=experiment
 const baselines:ModelCase[]=[{name:'defaults',params:defaults,kind:'default'},...presets.map(p=>({...p,kind:'preset' as const}))]
 yield* baselines
 for(const base of acrossPresets?baselines:baselines.slice(0,1)){
  for(const control of controls){
   const values=control.choices?control.choices.map((_,i)=>i):[control.min,control.max]
   for(const value of values)yield {name:base.name+' / '+control.id+'='+value,params:{...base.params,[control.id]:value},kind:'endpoint'}
  }
 }
 for(const side of ['min','max'] as const){
  for(const slidersOnly of [true,false]){
   const active=slidersOnly?controls.filter(c=>!c.choices):controls
   yield {name:'combined '+side+(slidersOnly?' sliders':' controls'),params:{...defaults,...Object.fromEntries(active.map(c=>[c.id,c[side]]))},kind:'corner'}
  }
 }
}

export const rewindSample=.617
export const playbackSamples=[
 0,.0002,.004,.012,.024,.04,.06,.085,.113,.145,.18,.218,.258,.298,.34,.382,.424,.465,
 .505,.544,.581,rewindSample,.653,.688,.722,.754,.785,.815,.844,.873,.902,.931,.959,.988,1,
] as const
export const mixedCaseCount=12
export const seededCaseCount=16

export function* mixedPlaybackCases(experiment:Experiment){
 const {controls,defaults,id}=experiment
 const sliders=controls.filter(control=>!control.choices)
 for(let i=0;i<mixedCaseCount;i++){
  const params={...defaults}
  const pair=Math.floor(i/2),next=random(3295703+id*8933+pair*4211)
  const ordered=sliders.map(control=>({control,rank:next()})).sort((a,b)=>a.rank-b.rank)
  const split=1+(id+pair*2+3)%Math.max(1,ordered.length-1)
  ordered.forEach(({control},j)=>{
   const high=(j<split)!==(i%2===1)
   params[control.id]=high?control.max:control.min
  })
  controls.forEach((control,j)=>{
   if(control.choices)params[control.id]=(id+2*i+5*j+3+pair)%control.choices.length
  })
  yield {name:'mixed '+i,params}
 }
 for(let i=0;i<seededCaseCount;i++){
  const seed=4571039+id*12703+i*23251,next=random(seed)
  const params={...defaults}
  for(const control of controls){
   const steps=Math.round((control.max-control.min)/control.step)
   const step=Math.floor(next()*(steps+1))
   const sampled=i<seededCaseCount/2||control.choices
    ?step===0?control.min:step===steps?control.max:Number((control.min+step*control.step).toPrecision(12))
    :modelInputValue(control,control.min+(control.max-control.min)*next())
   params[control.id]=sampled
  }
  yield {name:'seed '+seed,params}
 }
}
