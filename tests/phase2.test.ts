import assert from 'node:assert/strict'
import {test} from 'node:test'
import {experiments,experimentPath,groups} from '../src/registry.ts'
import {fibonacci,vogel,logRadius,archRadius} from '../src/phase2/nature.ts'
import {grayScottStep,initialField} from '../src/phase2/reaction.ts'
import {mapping,gcd,cycles,sieve,pascal,coefficient,collatz,ulam} from '../src/phase2/numbers.ts'
import {beatFrequency,fourierData,harmonicCoefficients,standing,standingFrequency,tones,waves,sumWaves,fieldValue} from '../src/phase2/waves.ts'
import {arc,circumcircle,delaunay,geodesic,hyperbolic,kaleidoscope,measure,penrose,reflect,square,symmetry,tilingAngle,truchetOrientations,validHyperbolic,voronoi} from '../src/phase2/symmetry.ts'
import {geometry} from '../src/math.ts'
import type {Point} from '../src/math.ts'
const near=(a:number,b:number,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
test('91 routes across ten studios retain the original Phase 1 paths',()=>{
 assert.equal(groups.length,10)
 assert.equal(new Set(experiments.map(experimentPath)).size,91)
 assert.equal(experimentPath(experiments[0]),'/experiment/venus-rose')
 assert.equal(experimentPath(experiments[63]),'/symmetry/truchet')
 for(const g of groups)assert.equal(experiments.filter(e=>e.category===g).length,g.slug==='planetary'?19:8)
})
test('Fibonacci ratios, Vogel points and both radial growth laws',()=>{
 const F=fibonacci(25)
 assert.deepEqual(F.slice(0,9),[0,1,1,2,3,5,8,13,21])
 near(F[24]/F[23],(1+Math.sqrt(5))/2)
 const p=vogel(16,137.507764,.5)
 near(Math.hypot(...p),2)
 near(Math.cos(Math.atan2(p[1],p[0])),Math.cos(137.507764*Math.PI/180*16))
 near(logRadius(2,.21,1+2*Math.PI)/logRadius(2,.21,1),Math.exp(.42*Math.PI))
 near(archRadius(.7,1.2,7+2*Math.PI)-archRadius(.7,1.2,7),1.2)
 for(const preset of experiments[32].presets){
  const arcs=geometry(32,preset.params).paths.filter(path=>!path.role)
  arcs.slice(1).forEach((arc,i)=>arc.points[0].forEach((coord,j)=>near(coord,arcs[i].points.at(-1)![j])))
 }
})
test('golden rectangle arcs meet and the logarithmic spiral grows by φ per quarter turn',()=>{
 const p=experiments[33].defaults,phi=(1+Math.sqrt(5))/2
 const scene=geometry(33,p)
 const tiles=scene.paths.filter(path=>path.role==='fill')
 assert.equal(tiles.length,p.depth)
 tiles.forEach((tile,i)=>near(Math.hypot(tile.points[0][0]-tile.points[1][0],tile.points[0][1]-tile.points[1][1]),phi**-i))
 const arcs=scene.paths.filter(path=>path.role==='trail')
 assert.equal(arcs.length,p.depth)
 arcs.slice(1).forEach((arc,i)=>arc.points[0].forEach((coord,j)=>near(coord,arcs[i].points.at(-1)![j])))
 assert.equal(geometry(33,{...p,ratio:1.5}).paths.filter(path=>path.role==='trail').length,0)
 const logarithmic=geometry(33,{...p,mode:4,depth:1}).paths[0].points
 near(Math.hypot(...logarithmic.at(-1)!)/Math.hypot(...logarithmic[0]),phi)
})
test('Gray–Scott preserves its homogeneous equilibrium and diffuses seeded fields deterministically',()=>{
 const p=experiments[39].defaults,n=24
 const blank=new Float32Array(n*n*2)
 for(let i=0;i<blank.length;i+=2)blank[i]=1
 const out=new Float32Array(blank.length)
 grayScottStep(blank,out,n,p);assert.deepEqual(out,blank)
 const input=initialField(n,44)
 assert.deepEqual(input,initialField(n,44))
 grayScottStep(input,out,n,p);assert.notDeepEqual(out,input)
 assert.ok(out.every(v=>v>=0&&v<=1))
})
test('residue mappings, primes, exact coefficients and bounded Collatz',()=>{
 assert.deepEqual(mapping(7,3),[0,3,6,2,5,1,4])
 assert.deepEqual(cycles(mapping(7,3)).map(x=>x.length),[1,6])
 assert.equal(gcd(174,400),2)
 assert.deepEqual(Array.from(sieve(19)).flatMap((v,i)=>v?[i]:[]),[2,3,5,7,11,13,17,19])
 assert.deepEqual(ulam(7),[[0,0],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]])
 assert.deepEqual(pascal(5,3)[4],[1,1,0,1,1])
 assert.equal(coefficient(100,50),100891344545564193334812497256n)
 const path=collatz(27n,500)
 assert.equal(path.length-1,111);assert.equal(path.at(-1),1n)
 assert.deepEqual(collatz(3n,2),[3n,10n,5n])
})
test('harmonic projection, standing nodes, beat frequency and interference',()=>{
 const series=harmonicCoefficients(Array.from({length:128},(_,i)=>Math.cos(i*2*Math.PI/128)+.25*Math.sin(i*4*Math.PI/128)),4)
 near(series[1].a,1);near(series[2].b,.25)
 const p=experiments[52].defaults
 assert.ok(fourierData({...p,harmonics:30},[]).error<fourierData({...p,harmonics:1},[]).error)
 assert.equal(beatFrequency(440,444),4)
 assert.equal(sumWaves([1,2,-3]),0)
 for(let i=0;i<=5;i++)near(standing(i*3/5,.7,5,3,120),0)
 const model={...experiments[50].defaults,x1:experiments[50].defaults.x0,p1:180}
 near(fieldValue(50,model,.3,.1,.05),0)
 near(fieldValue(50,{...model,view:1},.3,.1,.05),0)
})
test('membrane pitch, beat envelope and spectra agree with their wave equations',()=>{
 const membrane={...experiments[51].defaults,view:2,mode:3,vertical:4,length:2,velocity:100}
 near(standingFrequency(membrane),125)
 near(tones(51,membrane)[0].frequency,125)
 for(const [x,y] of [[-1,.7],[1,.7],[.3,-1],[.3,1],[-1/3,.7]])near(fieldValue(51,membrane,x,y,.1),0)
 const beat=waves(54,{...experiments[54].defaults,f1:100,f2:102,phase:0,seconds:.5},.5,[])
 near(beat.paths[4].points[0][1],0)
 near(beat.paths[4].points.at(-1)![1],0)
 const spectrum=waves(55,{...experiments[55].defaults,view:2,count:2,f0:180,f1:180,a0:1,a1:1,p0:0,p1:180},0,[])
 assert.equal(spectrum.paths.length,2)
 near(spectrum.paths[1].points[1][1],-1)
})
test('Voronoi half-planes and Delaunay empty-circumdisk invariant',()=>{
 const v:Point[]=[[-.5,0],[.5,0],[.18,.65],[0,-.7],[-.62,.57]]
 const cells=voronoi(v)
 near(cells.reduce((s,cell)=>s+measure(cell).area,0),measure(square).area)
 cells.forEach((cell,i)=>cell.forEach(([x,y])=>v.forEach(([a,b])=>assert.ok(Math.hypot(x-v[i][0],y-v[i][1])<=Math.hypot(x-a,y-b)+1e-7))))
 const ts=delaunay(v)
 assert.ok(ts.length>=3)
 for(const {a,b,c} of ts){
  const cc=circumcircle(a,b,c)!
  for(const point of v)assert.ok((point[0]-cc.center[0])**2+(point[1]-cc.center[1])**2>=cc.r2-1e-7)
 }
 assert.equal(delaunay([[0,0],[1,0],[-.5,0]]).length,0)
 assert.equal(delaunay([[-1,0],[0,1e-6],[1,0],[1,0]]).length,1)
})
test('genuine tiling geometry and deterministic symmetry',()=>{
 assert.equal(penrose(0,0).length,10)
 assert.equal(penrose(1,0).length,20)
 assert.equal(penrose(2,0).length,50)
 assert.deepEqual([3,4,6].map(n=>360/tilingAngle(n)),[6,4,3])
 assert.equal(validHyperbolic(6,3),false)
 assert.equal(validHyperbolic(7,3),true)
 const tiles=hyperbolic(7,3,2)
 assert.ok(tiles.length>8)
 const [a,b]=tiles[0].vertices,g=geodesic(a,b)
 assert.ok('center' in g)
 near(Math.hypot(...g.center)**2-g.r**2,1)
 near(Math.hypot(...reflect(a,g).map((n,i)=>n-a[i])),0)
 assert.ok(arc(a,b).every(v=>Math.hypot(...v)<1))
 const copies=kaleidoscope([[.8,.1],[.3,.2]],12,true)
 assert.equal(copies.length,24)
 copies.forEach(row=>near(Math.hypot(...row[0]),Math.hypot(.8,.1)))
 const p={...experiments[60].defaults,count:5,rot:11,spin:36,reflect:1,axes:1}
 const axes=symmetry(60,p,.5,[[.8,.1],[.3,.2]]).paths.filter(path=>path.role==='guide')
 near(Math.atan2(axes[0].points[1][1],axes[0].points[1][0]),29*Math.PI/180)
 near(Math.atan2(axes[1].points[1][1],axes[1].points[1][0]),65*Math.PI/180)
 const t=truchetOrientations(11,24,.5)
 assert.deepEqual(t,truchetOrientations(11,24,.5));assert.notDeepEqual(t,truchetOrientations(11,25,.5))
})

