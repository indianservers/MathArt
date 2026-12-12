import assert from 'node:assert/strict'
import {test} from 'node:test'
import {defaultDisplay,defaults,experimentData,planets} from '../src/cosmic-motion/data.ts'
import {elliptic,lensImages,makeFrame,orbitalDistance,solarPosition} from '../src/cosmic-motion/physics.ts'

test('cosmic motion equations, bound trajectories and numerical halo close at the expected scale',()=>{
 for(const e of [0,.13,.42,.824])for(const mean of [.01,1,3,6]){
  const anomaly=elliptic(mean,e)
  assert.ok(Math.abs(anomaly-e*Math.sin(anomaly)-mean)<1e-12)
 }
 for(const beta of [-4,0,3])for(const theta of lensImages(beta,1.6))assert.ok(Math.abs(theta-1.6/theta-beta)<1e-12)
 const p=defaults(1),sun=solarPosition(.75,p,false)
 assert.ok(Math.abs(Math.hypot(sun[0],sun[2])-9.5)<1e-12)
 const halo=makeFrame(5,1,{...defaults(5),trajectory:1},defaultDisplay,true,[]).lines[0].points
 assert.equal(halo.length,1801)
 assert.ok(Math.hypot(...halo[0].map((x,i)=>x-halo.at(-1)![i]))<.003)
})

test('Orbital Harmony places the Sun at the focus of the Mercury guide',()=>{
 const selected=planets.map((_,i)=>i===0)
 for(const [factor,artistic,expected] of [[4,true,.824],[1,true,.206],[0,true,0],[4,false,.206]] as const){
  const frame=makeFrame(0,0,{...defaults(0),ecc:factor},defaultDisplay,artistic,selected)
  const distances=frame.lines[1].points.map(point=>Math.hypot(...point))
  const near=Math.min(...distances),far=Math.max(...distances)
  assert.ok(Math.abs((far-near)/(far+near)-expected)<1e-12)
 }
})

test('both solar system views preserve the same semi-major axis ratios',()=>{
 for(const cosmic of [false,true]){
  assert.ok(Math.abs(orbitalDistance(0,cosmic)/orbitalDistance(2,cosmic)-.387)<1e-12)
  assert.ok(Math.abs(orbitalDistance(7,cosmic)/orbitalDistance(2,cosmic)-30.07)<1e-12)
 }
})

test('all cosmic experiments yield finite render frames at slider extrema',()=>{
 for(let i=0;i<8;i++)for(const time of [0,.35,1]){
  const data=experimentData[i]
  const cases=[defaults(i),...data.controls.flatMap(control=>[control.min,control.max].map(value=>({...defaults(i),[control.key]:value})))]
  for(const params of cases){
   const frame=makeFrame(i,time,params,defaultDisplay,true,planets.map(()=>true))
   assert.ok(frame.bodies.length,data.id)
   assert.ok([...frame.bodies.map(b=>b.at),...frame.lines.flatMap(line=>line.points)].every(p=>p.every(Number.isFinite)),data.id)
  }
 }
})
