import assert from 'node:assert/strict'
import {test} from 'node:test'
import {compareGravityDrift,geometry} from '../src/math.ts'
import {bulbDistance,quadraticEscape} from '../src/fractals.ts'
import {experiments,groups} from '../src/registry.ts'
import {grayScottStep,initialField} from '../src/phase2/reaction.ts'
import {fieldValue} from '../src/phase2/waves.ts'
import {meshEdges,modelFor,tube} from '../src/phase3/mesh.ts'
import {clifford} from '../src/phase3/chaos.ts'
import {modelCases} from './model-cases.ts'
import {checkEquation} from './model-equations.ts'


for(const group of groups)test(group.slug+' presets, endpoints and combined extremes',t=>{
 let cases=0,evaluations=0
 for(const e of experiments.filter(e=>e.category===group)){
  for(const c of e.controls.filter(c=>!c.choices)){
   const count=(c.max-c.min)/c.step
   assert.ok(Math.abs(count-Math.round(count))<1e-5,e.slug+' / '+c.id+' maximum reachable on slider')
  }
  for(const {name,params:p,kind} of modelCases(e)){
   cases++
   const context=e.slug+' / '+name
   for(const time of kind==='endpoint'?[.37,1]:[0,.37,1]){
    evaluations++
    if(e.id===24||e.id===25){
     for(const [x,y] of [[0,0],[-2,0],[2,0],[.3,.7]]){
      const orbit=e.id===24?quadraticEscape(0,0,x,y,p.bailout,p.iterations):quadraticEscape(x,y,p.cx,p.cy,p.bailout,p.iterations)
      assert.equal(orbit.escaped,orbit.magnitudeSquared>p.bailout**2,context)
      assert.ok(orbit.iteration<=p.iterations,context)
     }
     continue
    }
    if(e.id===31){
     assert.equal(Math.abs(bulbDistance(0,0,0,p.power,p.iterations)),0,context)
     assert.ok(bulbDistance(0,0,2,p.power,p.iterations)>0,context)
     assert.ok(Number.isFinite(bulbDistance(.3,.4,.5,p.power,p.iterations)),context)
     continue
    }
    const g=geometry(e.id,p,time)
    assert.ok(g.paths.length,context)
    assert.ok(g.paths.every(path=>path.points.every(point=>point?.every(Number.isFinite))&&!/NaN|Infinity/.test(path.color??'')),context+' finite geometry and colors')
    assert.ok(g.stats?.every(s=>!/NaN|\bInfinity\b/.test(s))??true,context+' finite readouts')
    checkEquation(e.id,p,time,g,context)
    if(e.id>=48&&e.id<=51||e.id===53){
     for(const [x,y] of [[0,0],[.25,-.75],[1,1],[-1,0]]){
      assert.ok(Number.isFinite(fieldValue(e.id,p,x,y,time)),context+' finite field')
     }
    }
    if(e.id===39&&time===1){
     const state=initialField(p.resolution,p.seed,[[.9,.9]],p.brush),next=new Float32Array(state.length)
     grayScottStep(state,next,p.resolution,p)
     assert.ok(next.every(x=>x>=0&&x<=1),context+' normalized concentrations')
    }
   }
  }
 }
 t.diagnostic(cases+' parameter cases · '+evaluations+' time samples')
})

test('massive close encounters refine the time step without a numerical escape',()=>{
 const experiment=experiments[5],p=Object.fromEntries(experiment.controls.map(c=>[c.id,c.max]))
 const [result]=compareGravityDrift(experiment.id,p,1)
 assert.equal(result.escaped,false)
 assert.ok(result.elapsed>.1)
 assert.ok(result.drift<.01)
 assert.ok(result.workLimited)
})
test('short undamped pendulum conserves energy at the largest requested step',()=>{
 const p={...experiments[67].defaults,l1:.2,l2:.2,m1:.1,m2:5,g:24,w1:6,w2:-6,dt:.02,steps:600}
 const result=geometry(67,p)
 assert.equal(result.stats?.[0],'t = 12.00 s')
 const drift=Number(result.stats?.find(s=>s.startsWith('Energy change '))?.slice(14))
 assert.ok(Math.abs(drift)<.01,String(drift))
})
test('degenerate width and stationary centerline keep their stated geometry',()=>{
 const p={...experiments[72].defaults,radius:.65,width:.65,twists:0}
 const disk=modelFor(72,p)
 assert.equal(disk.lines?.length,1)
 assert.equal(disk.vertices.length-meshEdges(disk.faces).length+disk.faces.length,1)
 const profile=tube(60,.2,u=>[Math.cos(u*2*Math.PI),0,0])
 for(let i=0;i<profile.vertices.length;i+=10){
  const vertex=profile.vertices[i],center=profile.lines![0][i/10]
  assert.ok(Math.abs(Math.hypot(...vertex.map((v,j)=>v-center[j]))-.2)<1e-8)
 }
})
test('Clifford coordinates select the exact origin unless seeded mode is requested',()=>{
 const p={...experiments[65].defaults,x:0,y:0,steps:500}
 let expected:[number,number]=[0,0]
 for(let i=0;i<31;i++)expected=clifford(expected,p)
 const points=geometry(65,p,1/p.steps).paths.flatMap(path=>path.role==='dots'?path.points:[])
 assert.deepEqual(points,[expected])
 assert.notDeepEqual(geometry(65,{...p,startMode:1},1/p.steps).paths,geometry(65,p,1/p.steps).paths)
})
test('strictly empty gyroid slices and diverging fern maps report their limits',()=>{
 const p={...experiments[78].defaults,frequency:.45,threshold:1.4,domain:1,slice:.05}
 assert.match(modelFor(78,p).message??'',/No level-set crossing/)
 const fern={...experiments[28].defaults,weight:.95,f10:2,f11:2,f12:2,f14:2,cross1:1,points:50000}
 assert.match(geometry(28,fern).stats?.join()??'',/stopped outside the plotting range/)
})
