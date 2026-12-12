import assert from 'node:assert/strict'
import {test} from 'node:test'
import {experiments,groups,bySlug,experimentPath} from '../src/registry.ts'
import {chaosPoints,clifford,energies,lifeInitial,lifeStep,logistic,lorenz,pendulum,rk4,rossler,runAnt,parseRLE,lifeRLE} from '../src/phase3/chaos.ts'
import {cubeTopology,gyroid,klein,lissajous,meshEdges,mobius,modelFor,platonic,rotation4,supershape,torus} from '../src/phase3/mesh.ts'
import {formulaModel,parseExpression,templates} from '../src/phase3/formula.ts'
import {validate} from '../src/storage.ts'
import {newArtwork,seededArtwork,validateArtwork,valueBetween} from '../src/phase3/creative-model.ts'
import {relevance} from '../src/phase3/search.ts'
const near=(a:number,b:number,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b)
const same=(a:number[],b:number[],tol=1e-7)=>a.forEach((value,i)=>near(value,b[i],tol))

test('phase three registry contains 91 experiments and 552 presets',()=>{
 assert.equal(experiments.length,91);assert.equal(groups.length,10)
 assert.equal(experiments.reduce((n,e)=>n+e.presets.length,0),552)
 assert.equal(experimentPath(experiments[64]),'/chaos/lorenz')
 assert.equal(experimentPath(experiments[79]),'/geometry-3d/lissajous-3d')
})
test('Lorenz, Rössler and Clifford evaluate their defining vector fields',()=>{
 const p=experiments[64].defaults,r=experiments[66].defaults,c=experiments[65].defaults
 same(lorenz([1,2,3],p),[10,23,-6])
 same(rossler([1,2,3],r),[-5,1.4,-13.9])
 same(clifford([0,0],c),[1,.7])
 near(rk4(x=>[x[0]],[1],.1)[0],Math.exp(.1),1e-7)
 const equilibrium=[Math.sqrt(p.beta*(p.rho-1)),Math.sqrt(p.beta*(p.rho-1)),p.rho-1]
 same(lorenz(equilibrium,p),[0,0,0])
})
test('pendulum energy and logistic equilibria',()=>{
 const p={...experiments[67].defaults,dt:.002},v=[1.1,.7,.01,.08]
 let state=v
 for(let i=0;i<4000;i++)state=rk4(q=>pendulum(q,p),state,p.dt)
 near(energies(state,p)[2],energies(v,p)[2],3e-5)
 let damped=v
 for(let i=0;i<1600;i++)damped=rk4(q=>pendulum(q,{...p,damping:.8}),damped,p.dt)
 assert.ok(energies(damped,p)[2]<energies(v,p)[2])
 near(logistic(0,3),0);near(logistic(2/3,3),2/3);near(logistic(.5,4),1)
})
test('cellular automata and reproducible chaos-game traces',()=>{
 const life={...experiments[70].defaults,size:45,pattern:0}
 const block=lifeInitial(life,[])
 assert.deepEqual(lifeStep(block,45,true),block)
 const line=lifeInitial({...life,pattern:1},[]),vertical=lifeStep(line,45,false)
 assert.notDeepEqual(vertical,line);assert.deepEqual(lifeStep(vertical,45,false),line)
 const restored=lifeInitial({...life,pattern:6},parseRLE(lifeRLE(life,[]),45))
 assert.deepEqual(restored,block)
 assert.throws(()=>parseRLE('x = 1000000, y = 1\n999999o!',45))
 const ant=runAnt(experiments[71].defaults,1)
 assert.equal(ant.cells.get('0,0'),1);assert.deepEqual(ant.ants[0],{x:1,y:0,direction:1})
 const verts:[[number,number],[number,number],[number,number]]=[[0,1],[-1,-1],[1,-1]]
 assert.deepEqual(chaosPoints(verts,experiments[69].defaults,30),chaosPoints(verts,experiments[69].defaults,30))
 const triangle=chaosPoints(verts,{...experiments[69].defaults,rule:2},30)
 assert.ok(verts.some(v=>Math.hypot(v[0]-triangle.at(-1)![0],v[1]-triangle.at(-1)![1])<1e-10))
 const confined=runAnt({...experiments[71].defaults,boundary:2,size:21,ants:4,x:10},8)
 assert.ok(confined.ants.every(({x,y})=>Math.max(Math.abs(x),Math.abs(y))<=10))
})
test('surface seams, Platonic topology and hypercube counts',()=>{
 same(mobius(2*Math.PI,.23,1.4,1),mobius(0,-.23,1.4,1))
 same(mobius(2*Math.PI,.23,1.4,2),mobius(0,.23,1.4,2))
 same(klein(2*Math.PI,1.1,2),klein(0,-1.1,2))
 same(torus(0,2,3,1.6,.55),torus(2*Math.PI,2,3,1.6,.55))
 for(const [i,expected] of [[4,6,4],[8,12,6],[6,12,8],[20,30,12],[12,30,20]].entries()){
  const solid=platonic(i),V=solid.vertices.length,E=meshEdges(solid.faces).length,F=solid.faces.length
  assert.deepEqual([V,E,F],expected);assert.equal(V-E+F,2)
 }
 const cube=cubeTopology(4)
 assert.deepEqual([cube.vertices.length,cube.edges.length,cube.faces.length,cube.cells.length],[16,32,24,8])
 near(Math.hypot(...rotation4([1,2,3,4],[.1,.8,.67,-.2,.4,.77])),Math.sqrt(30))
 assert.equal(modelFor(74,{...experiments[74].defaults,p:4,q:6}).lines?.length,2)
 assert.ok(supershape(.5,6,1,1,.6,2,3)>0)
 near(gyroid(Math.PI/2,0,0),1)
 const p=experiments[79].defaults
 same(lissajous(0,p),lissajous(2*Math.PI,p))
})
test('joined mesh indices express the topology shown on screen',()=>{
 const boundary=(id:number,p=experiments[id].defaults)=>{
  const {faces,vertices}=modelFor(id,p)
  const uses=new Map<string,number>()
  for(const face of faces)face.forEach((a,i)=>{
   const b=face[(i+1)%face.length],key=[Math.min(a,b),Math.max(a,b)].join(',')
   uses.set(key,(uses.get(key)??0)+1)
  })
  const edges=[...uses].filter(([,count])=>count===1).map(([edge])=>edge.split(',').map(Number))
  const seen=new Set<number>()
  let components=0
  for(const [vertex] of edges){
   if(seen.has(vertex))continue
   components++
   const pending=[vertex]
   while(pending.length){
    const next=pending.pop()!
    if(seen.has(next))continue
    seen.add(next)
    for(const [a,b] of edges){if(a===next)pending.push(b);else if(b===next)pending.push(a)}
   }
  }
  return {components,euler:vertices.length-uses.size+faces.length}
 }
 assert.deepEqual(boundary(72),{components:1,euler:0})
 assert.deepEqual(boundary(72,{...experiments[72].defaults,twists:2}),{components:2,euler:0})
 assert.deepEqual(boundary(73),{components:0,euler:0})
 assert.deepEqual(boundary(74),{components:0,euler:0})
})
test('formula parser accepts mathematics and rejects executable or oversized syntax',()=>{
 near(parseExpression('-2^2+sin(pi/2)+2x').evaluate({x:3}),3)
 near(parseExpression('2^3^2').evaluate(),512)
 near(parseExpression('max(1,min(2,3),pow(2,2))').evaluate(),4)
 near(parseExpression('mod(-7,3)').evaluate(),2)
 for(const expression of ['x.constructor','Math.sin(x)','fetch("x")','a[0]','alert(1);','('.repeat(40)+'1'+')'.repeat(40),'1+'.repeat(150)+'1','constructor(x)']){
  assert.throws(()=>parseExpression(expression),expression)
 }
 assert.ok(templates.length>=30)
 for(const template of templates){
  const model=formulaModel(template)
  assert.ok(model.paths.length>0,template.template)
  assert.ok(model.paths.every(path=>path.points.every(p=>p.every(Number.isFinite))),template.template)
 }
})
test('configuration and composition import clamp values and track interpolation',()=>{
 assert.equal(validate({version:1,slug:'lorenz',params:{sigma:700}}).params.sigma,35)
 assert.throws(()=>validate({version:1,slug:'__proto__',params:{}}))
 const a=newArtwork()
 const one=seededArtwork(a,3),two=seededArtwork(a,3)
 assert.deepEqual(one,two)
 const next=validateArtwork(JSON.parse(JSON.stringify(one)))
 assert.equal(next.layers.length,3)
 assert.equal(valueBetween([{time:0,value:0,curve:0},{time:1,value:90,curve:0}],.5,9),45)
 assert.equal(valueBetween([{time:0,value:0,curve:4},{time:1,value:90,curve:0}],1,9),90)
 assert.ok(relevance(bySlug.lorenz,'lornez')>0)
 assert.ok(relevance(bySlug['rose-curves'],'θ')>0)
})
