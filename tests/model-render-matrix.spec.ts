import {expect,test} from '@playwright/test'
import {createServer,type ViteDevServer} from 'vite'
import type {AddressInfo} from 'node:net'
import {mixedCaseCount,playbackSamples,seededCaseCount} from './model-cases.ts'

let server:ViteDevServer,origin:string
test.beforeAll(async()=>{
 server=await createServer({configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:0,watch:null}})
 await server.listen()
 origin='http://127.0.0.1:'+(server.httpServer!.address() as AddressInfo).port
})
test.afterAll(async()=>{await server?.close()})

for(const [first,last] of [[0,24],[24,48],[48,64],[64,80],[80,91]]){
 test('canvas presets and endpoints for pages '+(first+1)+'–'+last,async({page},info)=>{
  test.setTimeout(240000)
  await page.goto(origin+'/package.json')
  const results=await page.evaluate(async({first,last})=>{
   let gpuDraws=0
   for(const {prototype} of [WebGLRenderingContext,WebGL2RenderingContext]){
    const draw=prototype.drawArrays
    prototype.drawArrays=function(mode,first,count){gpuDraws++;return draw.call(this,mode,first,count)}
   }
   const modulePath='/tests/model-render-matrix.ts'
   const {renderMatrix}=await import(modulePath)
   return {...renderMatrix(first,last,false),gpuDraws}
  },{first,last})
  info.annotations.push({type:'rendered configurations',description:String(results.rendered)})
  expect(results.failures).toEqual([])
  expect(results.presets).toBe((last-first)*6)
  if(first===24||first===48)expect(results.gpuDraws).toBeGreaterThan(0)
  if(last===80)expect(results.nativeThree).toBeGreaterThan(0)
 })
}

test('raster presets and slider endpoints with WebGL unavailable',async({page},info)=>{
 test.setTimeout(240000)
 await page.goto(origin+'/package.json')
 const results=await page.evaluate(async()=>{
  const original=HTMLCanvasElement.prototype.getContext
  Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(type:string,...options:unknown[]){
   return type.startsWith('webgl')?null:Reflect.apply(original,this,[type,...options])
  }})
  const modulePath='/tests/model-render-matrix.ts'
  const {renderMatrix}=await import(modulePath)
  return renderMatrix(24,56,true)
 })
 info.annotations.push({type:'CPU raster configurations',description:String(results.rendered)})
 expect(results.failures).toEqual([])
 expect(results.rendered).toBeGreaterThan(500)
})

for(const [first,last,fallback] of [[0,24,false],[24,48,false],[48,64,false],[64,72,false],[72,80,false],[80,91,false],[24,56,true]] as const){
 test('mixed playback for pages '+(first+1)+'–'+last+(fallback?' with CPU fallback':''),async({page},info)=>{
  test.setTimeout(360000)
  await page.goto(origin+'/package.json')
  const result=await page.evaluate(async({first,last,fallback})=>{
   if(fallback){
    const original=HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(type:string,...options:unknown[]){
     return type.startsWith('webgl')?null:Reflect.apply(original,this,[type,...options])
    }})
   }
   const modulePath='/tests/model-render-matrix.ts'
   const {renderMixedPlayback}=await import(modulePath)
   return renderMixedPlayback(first,last,fallback)
  },{first,last,fallback})
  info.annotations.push({type:'playback frames',description:String(result.frames)})
  expect(result.failures).toEqual([])
  if(!fallback)expect(result.cases).toBe((mixedCaseCount+seededCaseCount)*(last-first))
  else expect(result.cases).toBeGreaterThan(190)
  expect(result.frames).toBe(result.cases*(playbackSamples.length+1))
 })
}
