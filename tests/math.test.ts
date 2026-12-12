import assert from 'node:assert/strict'
import {test} from 'node:test'
import {experiments,periods,venusConjunctionYears} from '../src/registry.ts'
import {quadraticEscape} from '../src/fractals.ts'
import {dft,fourierPoint,gearPoint,geometry,gravitySteps,keplerSweep,orbitalPosition,petalCount,resample,snowStats,triangleStats,type Point} from '../src/math.ts'
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,String(a)+' is not close to '+b)
test('all experiments have distinct valid presets and routes',()=>{
  assert.equal(experiments.length,91)
  assert.equal(new Set(experiments.map(x=>x.slug)).size,91)
  for(const e of experiments){
    assert.ok(e.presets.length>=6,e.name)
    assert.equal(new Set(e.presets.map(p=>JSON.stringify(p.params))).size,e.presets.length,e.name)
    for(const {params} of e.presets)for(const c of e.controls){
      assert.ok(params[c.id]>=c.min&&params[c.id]<=c.max,e.name+' / '+c.id)
    }
  }
})
test('orbital positions and Venus chords use weekly real positions',()=>{
  const p=orbitalPosition(2,20,5)
  close(p[0],0);close(p[1],2)
  const {paths}=geometry(0,{...experiments[0].defaults,orbitModel:1})
  const lines=paths.filter(path=>path.role==='chord')
  const years=experiments[0].defaults.years
  assert.ok(years>8)
  close(years/venusConjunctionYears,10)
  assert.equal(lines.length,Math.floor(years*periods[2]/7)+1)
  close(lines[1].points[0][0],Math.cos(2*Math.PI*7/365.256))
  close(lines[1].points[1][1],.723*Math.sin(2*Math.PI*7/224.701))
})
test('Venus Rose keeps the same framing as its 3D camera tilts',()=>{
  for(const orbitModel of [0,1]){
    const params={...experiments[0].defaults,orbitModel,orbitView:1}
    const top=geometry(0,{...params,cameraElevation:90},.4)
    const tilted=geometry(0,{...params,cameraElevation:10},.4)
    const frame=top.paths.find(path=>path.role==='bounds')
    assert.ok(frame)
    assert.deepEqual(tilted.paths.find(path=>path.role==='bounds'),frame)
    const topOrbit=top.paths.find(path=>path.role==='guide')!
    const tiltedOrbit=tilted.paths.find(path=>path.role==='guide')!
    assert.notDeepEqual(topOrbit.points,tiltedOrbit.points)
    topOrbit.points.forEach(([x],i)=>close(tiltedOrbit.points[i][0],x))
    assert.deepEqual(tilted.stats,top.stats)
  }
})
test('polar rose parity',()=>{
  assert.equal(petalCount(5),5);assert.equal(petalCount(4),8);assert.equal(petalCount(2.75),null)
})
test('stitching translates each sample and all current bodies in both planet frames',()=>{
  const params={...experiments[1].defaults,a:7,b:1,phaseA:70,phaseB:30}
  const heliocentric=geometry(1,params,.354).paths
  const chords=heliocentric.filter(path=>path.role==='chord')
  const bodies=heliocentric.filter(path=>path.role==='body')
  const sameTranslation=(point:Point,absolute:Point,origin:Point)=>{
    close(point[0],absolute[0]-origin[0])
    close(point[1],absolute[1]-origin[1])
  }
  for(const frame of [1,2]){
    const relative=geometry(1,{...params,frame},.354).paths
    const current=relative.filter(path=>path.role==='body')
    assert.deepEqual(current.map(path=>path.label),['Neptune','Venus','Sun'])
    current.forEach((path,i)=>sameTranslation(path.points[0],bodies[i].points[0],bodies[frame-1].points[0]))
    const stitches=relative.filter(path=>path.role==='chord')
    assert.equal(stitches.length,chords.length)
    stitches.forEach((stitch,i)=>stitch.points.forEach((point,j)=>sameTranslation(point,chords[i].points[j],chords[i].points[frame-1])))
  }
})
test('gravity displays the moving mass-weighted center',()=>{
  const params={...experiments[5].defaults,m0:1.4,offset:.18}
  const t=.2
  const bodies=geometry(5,params,t).paths.filter(path=>path.role==='body')
  const masses=[params.m0,1,1],total=params.m0+2
  const center=bodies.at(-1)!
  assert.equal(center.label,'Center of mass')
  assert.ok(center.points[0][0]>params.x0*(params.m0-1)/total)
  for(const axis of [0,1]){
    const average=bodies.slice(0,3).reduce((sum,body,i)=>sum+body.points[0][axis]*masses[i]/total,0)
    close(center.points[0][axis],average)
  }
  const initial=geometry(5,params,0).paths.at(-1)!.points[0]
  const vx=(params.m0*(params.vx0+params.offset)+params.vx1+params.vx2)/total
  close(center.points[0][0],initial[0]+vx*Math.round(t*gravitySteps)*params.dt)
})
test('Kepler sweeps have equal orbital-plane areas and projected areas scale with inclination',()=>{
  const params={...experiments[6].defaults,e:.94,tilt:70}
  const sectors=geometry(6,params).paths.filter(path=>path.role==='sector')
  const areas=sectors.map(({points})=>points.slice(1).reduce((area,[x,y],i)=>area+(points[i][0]*y-points[i][1]*x)/2,0))
  const expected=keplerSweep(params).area*Math.cos(params.tilt*Math.PI/180)
  for(const area of areas)assert.ok(Math.abs(area-expected)/expected<.004)
  const near=geometry(6,params,0).paths.find(path=>path.role==='body')!.points[0]
  close(near[0],params.a*(1-params.e))
})
test('Fourier analysis reconstructs every sample with all terms',()=>{
  const path:Point[]=[[0,0],[2,0],[1,2]]
  const points=resample(path,32),h=dft(points)
  points.forEach(([x,y],i)=>{const actual=fourierPoint(h,2*Math.PI*i/32);close(x,actual[0]);close(y,actual[1])})
})
test('rolling circle cusp and known astroid point',()=>{
  assert.deepEqual(gearPoint(4,1,1,0,false),[4,0])
  const astroid=gearPoint(4,1,1,Math.PI/4,false)
  close(astroid[0],Math.SQRT2);close(astroid[1],Math.SQRT2)
  assert.deepEqual(gearPoint(2,1,1,0,true),[2,0])
})
test('recursive counts match the generated geometry',()=>{
  const gasket=geometry(26,{depth:4})
  assert.equal(gasket.paths.length,81)
  assert.equal(triangleStats(4).area,.75**4)
  const snow=geometry(27,{depth:3})
  assert.equal(snow.paths[0].points.length-1,snowStats(3).segments)
  assert.equal(geometry(30,{depth:7}).paths[0].points.length-1,128)
  assert.deepEqual(geometry(30,{depth:1}).paths[0].points,[[0,0],[1,0],[1,-1]])
  const points=snow.paths[0].points
  const area=points.slice(1).reduce((sum,[x,y],i)=>sum+(points[i][0]*y-points[i][1]*x)/2,0)
  close(area/(3*Math.sqrt(3)/4),snowStats(3).area)
})
test('quadratic escape uses a strict radius and includes the last iterate',()=>{
  assert.deepEqual(quadraticEscape(0,0,-2,0,2,25),{iteration:25,magnitudeSquared:4,escaped:false})
  assert.deepEqual(quadraticEscape(0,0,2,0,2,2),{iteration:2,magnitudeSquared:36,escaped:true})
  assert.equal(quadraticEscape(3,0,0,0,2,16).iteration,0)
})
test('Fay butterfly samples its stated radial profile including rotation',()=>{
  const p={...experiments[10].defaults,a:1.3,b:1.7,phase:30,resolution:301}
  const points=geometry(10,p).paths[0].points
  assert.equal(points.length,p.resolution)
  const angle=Math.PI*6, radius=p.a*(Math.E-p.b+1)
  close(points[150][0],radius*Math.cos(angle+Math.PI/6))
  close(points[150][1],radius*Math.sin(angle+Math.PI/6))
})
test('all vector presets produce finite geometry',()=>{
  for(const e of experiments)for(const {name,params} of e.presets){
    if([24,25,31].includes(e.id))continue
    const model=geometry(e.id,params)
    assert.ok(model.paths.length,e.name+' '+name)
    assert.ok(model.paths.every(path=>path.points.every(point=>point.every(Number.isFinite))),e.name+' '+name)
  }
})



test('new planetary models expose the predicted outcomes when parameters or playback change',()=>{
  const outcome=(slug:string,params:Record<string,number>,t:number)=>{
    const e=experiments.find(entry=>entry.slug===slug)!
    return geometry(e.id,{...e.defaults,...params},t).stats!
  }
  assert.ok(outcome('precessing-orbit-rosettes',{advance:120},1).includes('Orientation repeats after 3 laps'))
  assert.ok(outcome('tidal-locking',{spin:1},.5).includes('Surface marker visible'))
  assert.ok(outcome('tidal-locking',{spin:0},.5).includes('Surface marker behind the limb'))
  assert.ok(outcome('eclipse-shadow-lab',{node:0,distance:55},.5).includes('Total solar eclipse'))
  assert.ok(outcome('eclipse-shadow-lab',{node:0,distance:64},.5).includes('Annular solar eclipse'))
  assert.ok(outcome('venus-transits',{node:45},.5/6).includes('Pass misses the Sun'))
  assert.ok(outcome('planetary-transfer-windows',{mode:1,target:.723},1).includes('Arrival miss 0.000 AU'))
  assert.ok(outcome('exoplanet-transit-light-curves',{radius:.2,impact:0},.5).includes('Current brightness 96.00%'))
  assert.ok(outcome('exoplanet-transit-light-curves',{radius:.2,impact:1.4},.5).includes('Maximum dip 0.00%'))
  assert.ok(outcome('asteroid-belt-resonance-gaps',{mass:0},1).includes('Surviving particles 540 / 540'))
  for(const side of [0,1]){
    const speeds=outcome('gravity-assist-explorer',{side},1)[1].match(/\d+\.\d+/g)!.map(Number)
    assert.equal(Math.sign(speeds[1]-speeds[0]),side?-1:1)
  }
})

test('legacy lunar magnification cannot distort the Earth–Moon distance',()=>{
  for(const [slug,params] of [
    ['planetary-stitching',{a:2,b:8,frame:0}],
    ['planetary-mandala',{p0:2,p1:8,count:2}],
    ['earth-moon-stitching',{}],
  ] as const){
    const model=experiments.find(e=>e.slug===slug)!
    for(const time of [0,.25,.5,1]){
      const bodies=geometry(model.id,{...model.defaults,...params,magnification:140,orbitModel:1} as Record<string,number>,time).paths
      const [earth,moon]=['Earth','Moon'].map(name=>bodies.find(path=>path.label===name)!.points[0])
      close(Math.hypot(earth[0]-moon[0],earth[1]-moon[1]),.002570)
      assert.ok(Math.abs(Math.hypot(...moon)-1)<=.002570+1e-10)
    }
  }
})

test('Earth–Moon stitching follows Earth and grows by the selected interval',()=>{
  const moon=experiments.find(e=>e.slug==='earth-moon-stitching')!
  const p={...moon.defaults,phaseB:0,magnification:140,orbitModel:1}
  const initial=geometry(moon.id,p,0).paths
  const endpoints=initial.find(path=>path.role==='chord')!.points
  close(endpoints[0][0],1)
  close(endpoints[1][0]-endpoints[0][0],.002570)
  const day=geometry(moon.id,p,1/periods[2])
  assert.equal(day.paths.filter(path=>path.role==='chord').length,2)
  const tips=day.paths.filter(path=>path.role==='body')
  close(Math.hypot(tips[1].points[0][0]-tips[2].points[0][0],tips[1].points[0][1]-tips[2].points[0][1]),.002570)
  assert.deepEqual(tips.map(path=>path.label),['Sun','Earth','Moon'])
})

test('resonance ratios move the companion to the matching Keplerian orbit',()=>{
  const model=experiments[3]
  for(const [ratio,n,d] of [[0,1,1],[1,2,1],[2,3,2],[3,5,3],[4,13,8],[5,7,4]]){
    const p={...model.defaults,orbitModel:1,ratio,numerator:n,denominator:d}
    const bodies=geometry(model.id,p,0).paths.filter(path=>path.role==='body')
    close(Math.hypot(...bodies[1].points[0])/Math.hypot(...bodies[0].points[0]),(d/n)**(2/3))
  }
  const measured=geometry(model.id,{...model.defaults,ratio:6})
  assert.ok(measured.stats?.includes('Venus semimajor axis 0.723 AU'))
})
