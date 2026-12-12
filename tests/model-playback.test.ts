import assert from 'node:assert/strict'
import {test} from 'node:test'
import {geometry} from '../src/math.ts'
import {experiments,groups} from '../src/registry.ts'
import {fieldValue} from '../src/phase2/waves.ts'
import {rotatingSystem} from '../src/planetary-dynamics.ts'
import {lifeRLE,parseRLE,runAnt} from '../src/phase3/chaos.ts'
import {gyroid,gyroidResolution,modelFor} from '../src/phase3/mesh.ts'
import {morphParameters,parameterAt} from '../src/phase2/studio-tools.ts'
import {validate} from '../src/storage.ts'
import {mixedPlaybackCases,playbackSamples,rewindSample} from './model-cases.ts'
import {checkEquation} from './model-equations.ts'

for(const group of groups)test(group.slug+' mixed and seeded playback',t=>{
 let count=0,frames=0
 for(const e of experiments.filter(model=>model.category===group)){
  for(const {name,params} of mixedPlaybackCases(e)){
   count++
   if([24,25,31,39].includes(e.id))continue // Sampled via the raster renderer in the browser.
   let checkpoint:ReturnType<typeof geometry>|undefined
   for(const time of playbackSamples){
    frames++
    const context=e.slug+' / '+name+' @ '+time
    const scene=geometry(e.id,params,time)
    assert.ok(scene.paths.length>0,context)
    assert.ok(scene.paths.every(path=>path.points.every(p=>p?.every(Number.isFinite))&&!/NaN|Infinity/.test(path.color??'')),context+' finite paths')
    assert.ok(scene.stats?.every(s=>!/NaN|\bInfinity\b/.test(s))??true,context+' finite readouts')
    checkEquation(e.id,params,time,scene,context)
    if(e.id>=48&&e.id<=51||e.id===53){
     assert.ok(Number.isFinite(fieldValue(e.id,params,.23,-.61,time)),context+' finite field')
    }
    if(time===rewindSample)checkpoint=scene
   }
   assert.deepEqual(geometry(e.id,params,rewindSample),checkpoint,e.slug+' / '+name+' seek back to '+rewindSample)
   frames++
  }
 }
 t.diagnostic(count+' configurations · '+frames+' frame evaluations')
})

test('hyperbolic playback sweeps equal area in equal times',()=>{
 for(const impact of [.5,2.2])for(const speed of [.65,1.8])for(const side of [0,1]){
  const e=experiments[88],p={...e.defaults,impact,speed,side}
  const position=(t:number)=>geometry(e.id,p,t).paths.find(path=>path.role==='dots')!.points[0]
  const velocity=(t:number)=>[0,1].map(i=>(position(t+.00001)[i]-position(t-.00001)[i])/.00002)
  const cross=(a:number[],b:number[])=>a[0]*b[1]-a[1]*b[0]
  const target=cross(position(.5),velocity(.5))
  for(const time of [.09,.23,.61,.88])assert.ok(Math.abs(cross(position(time),velocity(time))/target-1)<2e-6)
  assert.ok(Math.abs(Math.hypot(...position(0))-3.2)<1e-8)
  assert.ok(Math.abs(Math.hypot(...position(1))-3.2)<1e-8)
 }
})

test('rotating-frame force is the gradient of the plotted potential inside the softened core',()=>{
 for(const mu of [.001,.012,.5]){
  const {potential,gradient,points}=rotatingSystem(mu),step=1e-7
  for(const [x,y] of [[1-mu+.006,.004],[-mu-.005,.003],[.2,.5]]){
   const forces=gradient(x,y)
   const approximate=[(potential(x+step,y)-potential(x-step,y))/(2*step),(potential(x,y+step)-potential(x,y-step))/(2*step)]
   approximate.forEach((force,i)=>assert.ok(Math.abs(force-forces[i])<1e-6*Math.max(1,Math.abs(force))))
  }
  for(const point of points)assert.ok(Math.hypot(...gradient(...point))<1e-9)
 }
})

test('random Life rule digits round-trip using the rule actually applied',()=>{
 const p={...experiments[70].defaults,pattern:0,birth:99331,survive:22399}
 const exported=lifeRLE(p,[])
 assert.match(exported,/rule = B13\/S23/)
 assert.equal(parseRLE(exported,p.size).length,4)
 assert.ok(geometry(70,p,.52).stats?.includes('B13/S23'))
})

test('parameter playback keeps discrete controls on the slider grid',()=>{
 const {controls,defaults}=experiments[71]
 const control=controls.find(c=>c.id==='size')!
 const from={...defaults,size:21},to={...defaults,size:181}
 assert.equal(morphParameters(controls,from,to,.011).size,23)
 assert.equal(parameterAt(control,{parameter:'size',from:21,to:181,seconds:3,curve:0,pingpong:false},.011),23)
 const stitch=validate({version:1,slug:'polygon-string-art',params:{rule:2,step:7.4}})
 assert.equal(stitch.params.step,7)
 assert.ok(geometry(47,stitch.params,.43).paths.every(path=>path.points.every(point=>point.every(Number.isFinite))))
})

test('shell twist rotates the ellipse and displays the exact current section',()=>{
 const p={...experiments[38].defaults,mode:2,turns:1,twist:1,yaw:270,pitch:0,ribs:0,aspect:2}
 const section=geometry(38,p,.25).paths.find(path=>path.role==='fill')!
 const semiaxis=.3*p.radius*Math.exp(-1.5*Math.PI*p.growth)
 assert.ok(Math.abs((section.points[0][1]-section.points[12][1])/2-semiaxis)<1e-10)
 assert.ok(Math.abs(Math.abs(section.points[6][0]-section.points[18][0])/2-2*semiaxis)<1e-10)
})

test('a high-frequency gyroid resolves the wavelength at the lowest requested resolution',()=>{
 const p={...experiments[78].defaults,domain:7,frequency:3,res:12}
 const resolution=gyroidResolution(p.domain,p.frequency,p.res)
 assert.ok(2*p.domain*p.frequency/resolution<=Math.PI/4)
 const mesh=modelFor(78,p)
 assert.match(mesh.message??'',/Grid refined/)
 const probe=mesh.vertices.filter((_,i)=>i%251===0)
 const mean=probe.reduce((total,[x,y,z])=>total+Math.abs(gyroid(3*x,3*y,3*z)-p.threshold),0)/probe.length
 assert.ok(mean<.08,String(mean))
})

test('asteroid histogram leaves off-chart survivors out of its outer bins',()=>{
 const p={...experiments[86].defaults,mass:1},scene=geometry(86,p,.42)
 assert.match(scene.stats?.join()??'',/Outside plotted semimajor-axis range [1-9]/)
 checkEquation(86,p,.42,scene,'asteroid histogram accounting')
})

test('custom ant rule turns from the current cell state and the trail starts at time zero',()=>{
 const p={...experiments[71].defaults,rule:2,ants:1,x:0,y:0,direction:0}
 const initial=runAnt(p,0),first=runAnt(p,1)
 assert.deepEqual(initial.trails,[[[0,0]]])
 assert.deepEqual(first.trails,[[[0,0],[1,0]]])
 assert.equal(first.cells.get('0,0'),1)
 const wrapped=runAnt({...p,boundary:1,size:21,x:10},1)
 assert.deepEqual(wrapped.trails,[[[10,0]],[[-10,0]]])
})
