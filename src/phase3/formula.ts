import type {Point,Path,Geometry} from '../math.ts'
import {isoMesh,type MeshModel} from './mesh.ts'
import {rk4,project3,type Vec3} from './chaos.ts'
import {hue,line,mark,polygon,range,TAU} from '../phase2/primitives.ts'
const functions:Record<string,{min:number;max:number;call:(...p:number[])=>number}>=Object.fromEntries(Object.entries({
 sin:Math.sin,cos:Math.cos,tan:Math.tan,asin:Math.asin,acos:Math.acos,atan:Math.atan,sqrt:Math.sqrt,abs:Math.abs,exp:Math.exp,log:Math.log,
 floor:Math.floor,ceil:Math.ceil,sinh:Math.sinh,cosh:Math.cosh,tanh:Math.tanh,sign:Math.sign,
 min:Math.min,max:Math.max,pow:Math.pow,mod:(a:number,b:number)=>((a%b)+b)%b,atan2:Math.atan2,
}).map(([name,call])=>[name,{min:['min','max','pow','mod','atan2'].includes(name)?2:1,max:['min','max'].includes(name)?8:['pow','mod','atan2'].includes(name)?2:1,call}]))
const variables=new Set(['x','y','z','t','u','v','theta','n'])
const constants:Record<string,number>={pi:Math.PI,e:Math.E}
type AST={type:'number';value:number}|{type:'variable';name:string}|{type:'unary';op:string;value:AST}|{type:'binary';op:string;left:AST;right:AST}|{type:'call';name:string;args:AST[]}
const precedence:Record<string,number>={'+':1,'-':1,'*':2,'/':2,'%':2,'^':4}
export const formulaFunctions=Object.keys(functions)
const tokens=(source:string)=>{
 const input=source.replaceAll('π','pi').replaceAll('θ','theta').replaceAll('−','-').replaceAll('×','*').replaceAll('÷','/')
 if(input.length>650)throw new Error('Equation exceeds 650 characters.')
 const result:string[]=[]
 const lex=/\s+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[a-z][a-z0-9_]*|[+*/%()^,=-]/iy
 let i=0
 while(i<input.length){
  lex.lastIndex=i;const found=lex.exec(input)
  if(!found)throw new Error('Unsupported character at position '+(i+1)+'.')
  if(found[0].trim())result.push(found[0].toLowerCase())
  i=lex.lastIndex
 }
 if(result.length>220)throw new Error('Equation exceeds the complexity limit.')
 return result
}
export function parseExpression(source:string){
 const parts=tokens(source),rhs=parts.indexOf('=')
 if(rhs>=0){
  const left=parts.slice(0,rhs).join('')
  if(['x','y','z','r'].includes(left))parts.splice(0,rhs+1)
  else parts[rhs]='-'
 }
 let at=0
 const parameters=new Set<string>()
 const enter=(min=0,depth=0):AST=>{
  if(depth>35)throw new Error('Expression nesting limit exceeded.')
  const next=parts[at++]
  let tree:AST
  if(next==='('){
   tree=enter(0,depth+1);if(parts[at++]!==')')throw new Error('Expected a closing parenthesis.')
  }else if(next==='+'||next==='-')tree={type:'unary',op:next,value:enter(3,depth+1)}
  else if(next&&/^[\d.]/.test(next)){
   const value=Number(next);if(!Number.isFinite(value))throw new Error('Numeric constant is outside the supported range.')
   tree={type:'number',value}
  }else if(next&&/^[a-z]/.test(next)){
   if(Object.hasOwn(functions,next)&&parts[at]==='('){
    at++;const args:AST[]=[]
    if(parts[at]!==')')do{args.push(enter(0,depth+1));if(parts[at]!==',')break;at++}while(true)
    if(parts[at++]!==')')throw new Error('Expected ”)” after '+next+'.')
    const f=functions[next]
    if(args.length<f.min||args.length>f.max)throw new Error(next+' takes '+f.min+(f.min===f.max?'':'–'+f.max)+' arguments.')
    tree={type:'call',name:next,args}
   }else{
    if(Object.hasOwn(functions,next))throw new Error(next+' must be followed by parentheses.')
    if(!variables.has(next)&&!Object.hasOwn(constants,next)){
     if(!/^[a-z][a-z0-9]{0,7}$/.test(next)||['constructor','prototype'].includes(next))throw new Error('Unsupported symbol '+next+'.')
     parameters.add(next);if(parameters.size>12)throw new Error('Use at most twelve custom parameters per equation.')
    }
    tree={type:'variable',name:next}
   }
  }else throw new Error('Expected a number, variable or function near token '+at+'.')
  for(;;){
   const next=parts[at],implied=next==='('||!!next&&/^[a-z0-9.]/.test(next),op=implied?'*':next
   const strength=Object.hasOwn(precedence,op)?precedence[op]:-1
   if(strength<min)break
   if(!implied)at++
   tree={type:'binary',op,left:tree,right:enter(strength+(op==='^'?0:1),depth+1)}
  }
  return tree
 }
 const tree=enter()
 if(at!==parts.length)throw new Error('Unexpected symbol '+parts[at]+'.')
 const evaluate=(node:AST,scope:Record<string,number>):number=>{
  if(node.type==='number')return node.value
  if(node.type==='variable')return Object.hasOwn(constants,node.name)?constants[node.name]:Object.hasOwn(scope,node.name)?scope[node.name]:variables.has(node.name)?0:1
  if(node.type==='unary')return (node.op==='-'?-1:1)*evaluate(node.value,scope)
  if(node.type==='call')return functions[node.name].call(...node.args.map(v=>evaluate(v,scope)))
  const a=evaluate(node.left,scope),b=evaluate(node.right,scope)
  switch(node.op){case '+':return a+b;case '-':return a-b;case '*':return a*b;case '/':return a/b;case '%':return a%b;default:return a**b}
 }
 const tex=(node:AST):string=>{
  if(node.type==='number')return String(node.value)
  if(node.type==='variable')return node.name==='theta'?'\\theta':node.name==='pi'?'\\pi':node.name
  if(node.type==='unary')return node.op+'{'+tex(node.value)+'}'
  if(node.type==='call')return '\\operatorname{'+node.name+'}\\left('+node.args.map(tex).join(',')+'\\right)'
  const a=tex(node.left),b=tex(node.right)
  if(node.op==='/')return '\\frac{'+a+'}{'+b+'}'
  if(node.op==='^')return '\\left('+a+'\\right)^{'+b+'}'
  return '\\left('+a+(node.op==='*'?'\\cdot ':node.op==='%'?'\\bmod ':node.op)+b+'\\right)'
 }
 return {parameters:[...parameters],evaluate:(scope:Record<string,number>={})=>evaluate(tree,scope),tex:tex(tree)}
}
export const formulaKinds=['Cartesian','Polar','Parametric 2D','Parametric 3D','Explicit surface','Parametric surface','Implicit 2D','Implicit 3D','Iterative map','ODE system'] as const
export type FormulaProject={kind:number;equations:string[];values:Record<string,number>;min:number;max:number;samples:number;template:string}
const template=(name:string,kind:number,equations:string[],values:Record<string,number>={},min=-TAU,max=TAU,samples=360):FormulaProject=>({template:name,kind,equations,values,min,max,samples})
export const templates:FormulaProject[]=[
 template('Sine wave',0,['a*sin(k*x)'],{a:1,k:1}),
 template('Damped cosine',0,['exp(-d*abs(x))*cos(k*x)'],{d:.24,k:4}),
 template('Gaussian bell',0,['a*exp(-x^2/c)'],{a:1,c:2},-4,4),
 template('Sinc diffraction',0,['sin(x)/x'],{},-16,16),
 template('Secant branches',0,['1/cos(x)'],{},-5,5),
 template('Harmonic signal',0,['sin(x)+.33*sin(3*x)+.2*sin(5*x)']),
 template('Five-petal rose',1,['a*cos(k*theta)'],{a:1,k:5},0,TAU),
 template('Eight-petal rose',1,['sin(k*theta)'],{k:4},0,TAU),
 template('Cardioid',1,['a*(1-cos(theta))'],{a:1},0,TAU),
 template('Inner-loop limaçon',1,['a+b*cos(theta)'],{a:.45,b:1},0,TAU),
 template('Golden spiral',1,['a*exp(.306349*theta)'],{a:.55},0,4*Math.PI),
 template('Archimedean spiral',1,['a+b*theta'],{a:.2,b:.16},0,8*Math.PI),
 template('Lissajous bow',2,['sin(a*t+d)','cos(b*t)'],{a:3,b:2,d:.7},0,TAU),
 template('Circle',2,['r*cos(t)','r*sin(t)'],{r:1},0,TAU),
 template('Cycloid',2,['r*(t-sin(t))','r*(1-cos(t))'],{r:1},0,4*Math.PI),
 template('Hypotrochoid',2,['cos(t)+d*cos(5*t)','sin(t)-d*sin(5*t)'],{d:.45},0,TAU),
 template('Butterfly curve',2,['sin(t)*(exp(cos(t))-2*cos(4*t)-sin(t/12)^5)','cos(t)*(exp(cos(t))-2*cos(4*t)-sin(t/12)^5)'],{},0,12*Math.PI,1000),
 template('Helix',3,['cos(t)','sin(t)','b*t'],{b:.17},-8,8),
 template('Trefoil knot',3,['(2+cos(3*t))*cos(2*t)','(2+cos(3*t))*sin(2*t)','sin(3*t)'],{},0,TAU),
 template('3D Lissajous',3,['sin(3*t+.3)','sin(4*t+.8)','sin(5*t+1.3)'],{},0,TAU),
 template('Saddle',4,['a*(x^2-y^2)'],{a:.4},-2,2,34),
 template('Radial ripples',4,['cos(k*sqrt(x^2+y^2))*exp(-.2*(x^2+y^2))'],{k:5},-3,3,42),
 template('Paraboloid',4,['b*(x^2+y^2)'],{b:.33},-2,2,30),
 template('Sphere',5,['cos(u)*sin(v/2)','sin(u)*sin(v/2)','cos(v/2)'],{},0,TAU,34),
 template('Torus surface',5,['(a+b*cos(v))*cos(u)','(a+b*cos(v))*sin(u)','b*sin(v)'],{a:1.5,b:.55},0,TAU,34),
 template('Twisted strip',5,['(1+.4*(v/pi-1)*cos(u/2))*cos(u)','(1+.4*(v/pi-1)*cos(u/2))*sin(u)','.4*(v/pi-1)*sin(u/2)'],{},0,TAU,32),
 template('Implicit heart',6,['(x^2+y^2-1)^3-x^2*y^3'],{},-1.7,1.7,110),
 template('Superellipse',6,['abs(x/a)^p+abs(y/b)^p-1'],{a:1.5,b:1,p:4},-2,2,96),
 template('Cassini ovals',6,['((x-a)^2+y^2)*((x+a)^2+y^2)-b^4'],{a:.9,b:.85},-2,2,96),
 template('Implicit sphere',7,['x^2+y^2+z^2-r^2'],{r:1.1},-1.6,1.6,24),
 template('Gyroid field',7,['sin(x)*cos(y)+sin(y)*cos(z)+sin(z)*cos(x)-c'],{c:0},-3.14,3.14,23),
 template('Clifford recurrence',8,['sin(a*y)+c*cos(a*x)','sin(b*x)+d*cos(b*y)'],{a:-1.4,b:1.6,c:1,d:.7},0,1,1500),
 template('Hénon map',8,['1-a*x^2+y','b*x'],{a:1.4,b:.3},0,1,1800),
 template('Harmonic oscillator',9,['y','-k*x','0'],{k:1},0,24,900),
 template('Lorenz differential equations',9,['s*(y-x)','x*(r-z)-y','x*y-b*z'],{s:10,r:28,b:8/3},0,30,1400),
]
export function formulaModel(project:FormulaProject):Geometry{
 const expected=[1,1,2,3,1,3,1,1,2,3][project.kind]
 if(!expected||project.equations.length!==expected)throw new Error('Enter '+(expected??1)+' equation(s) for this model.')
 const f=project.equations.map(parseExpression),p={...project.values}
 const params=[...new Set(f.flatMap(x=>x.parameters))]
 if(params.length>15)throw new Error('Use at most fifteen parameters in a project.')
 const evaluate=(i:number,s:Record<string,number>)=>f[i].evaluate({...p,...s})
 const lo=Math.min(project.min,project.max),hi=Math.max(project.min,project.max),span=hi-lo
 if(span<.00001||Math.abs(hi)+Math.abs(lo)>3000)throw new Error('Choose a finite, nonempty domain between −1,500 and 1,500.')
 const budget=Math.max(8,Math.min(5000,Math.round(project.samples))),kind=project.kind,paths:Path[]=[]
 let invalid=0
 const okay=(v:number[])=>v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e4)
 const project3d=(p:Vec3)=>project3(p,32,22,true)
 if([0,1,2,3].includes(kind)){
  let path:Point[]=[]
  function flush(){if(path.length>1)paths.push(line(path));path=[]}
  for(let i=0;i<=budget;i++){
   const t=lo+span*i/budget
   const value=kind===0?[t,evaluate(0,{x:t})]:kind===1?(()=>{const r=evaluate(0,{theta:t,t});return [r*Math.cos(t),r*Math.sin(t)]})():f.map(fn=>fn.evaluate({...p,t}))
   if(!okay(value)){invalid++;flush();continue}
   const xy=kind===3?project3d(value as Vec3):value as Point
   if(path.length&&Math.hypot(xy[0]-path.at(-1)![0],xy[1]-path.at(-1)![1])>Math.max(8,span*2))flush()
   path.push(xy)
  }
  flush()
 }else if(kind===4||kind===5||kind===7){
  let mesh:MeshModel
  if(kind===7)mesh=isoMesh(Math.min(28,budget),[lo,lo,lo],[hi,hi,hi],([x,y,z])=>evaluate(0,{x,y,z}))
  else{
   const n=Math.min(62,budget),vertices:Vec3[]=[],faces:number[][]=[]
   for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){
    const x=lo+span*i/n,y=lo+span*j/n
    vertices.push((kind===4?[x,y,evaluate(0,{x,y})]:f.map(v=>v.evaluate({...p,u:x,v:y}))) as Vec3)
   }
   for(let i=0;i<n;i++)for(let j=0;j<n;j++){const k=i*(n+1)+j,q=[k,k+n+1,k+n+2,k+1];if(q.every(i=>okay(vertices[i])))faces.push(q);else invalid++}
   mesh={vertices,faces}
  }
  const stride=Math.max(1,Math.ceil(mesh.faces.length/2450))
  const faces=mesh.faces.filter((_,i)=>i%stride===0).map((face,index)=>{
   const vertices=face.map(i=>mesh.vertices[i]),z=vertices.reduce((v,a)=>v+a[1]+.4*a[2],0)/vertices.length
   return {z,path:polygon(vertices.map(project3d),hue(200+index/Math.max(1,mesh.faces.length/stride)*125),.66,.33)}
  })
  paths.push(...faces.sort((a,b)=>a.z-b.z).map(o=>o.path))
 }else if(kind===6){
  const n=Math.min(196,budget),grid=range(n+1).map(j=>range(n+1).map(i=>evaluate(0,{x:lo+span*i/n,y:lo+span*j/n})))
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const vals=[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]]
   if(!vals.every(Number.isFinite)){invalid++;continue}
   const intersects:Point[]=[],verts:Point[]=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]]
   for(let e=0;e<4;e++){
    const next=(e+1)%4
    if((vals[e]>=0)===(vals[next]>=0))continue
    const a=verts[e],b=verts[next],frac=vals[e]/(vals[e]-vals[next])
    intersects.push([lo+span*(a[0]+(b[0]-a[0])*frac)/n,lo+span*(a[1]+(b[1]-a[1])*frac)/n])
   }
   if(intersects.length===2)paths.push(line(intersects,'#a592ff'))
   if(intersects.length===4){
    const center=evaluate(0,{x:lo+span*(i+.5)/n,y:lo+span*(j+.5)/n})
    const k=(center>=0)===(vals[0]>=0)?0:1
    paths.push(line([intersects[k],intersects[k+1]],'#a592ff'),line([intersects[(k+2)%4],intersects[(k+3)%4]],'#a592ff'))
   }
  }
 }else{
  let x=[p.x0??.1,p.y0??0,p.z0??0],pts:Point[]=[]
  for(let i=0;i<budget;i++){
   const at=lo+span*i/budget,h=span/budget
   if(kind===8)x=f.map(fn=>fn.evaluate({...p,x:x[0],y:x[1],z:x[2]??0,n:i}))
   else{
    const next=rk4(([x,y,z,clock])=>[...f.map(fn=>fn.evaluate({...p,x,y,z,t:clock})),1],[...x,at],h)
    x=next.slice(0,3)
   }
   if(!okay(x)){invalid++;break}
   pts.push(kind===8?[x[0],x[1]]:project3d(x as Vec3))
  }
  if(pts.length)paths.push(kind===8?mark(pts,'#b6a1ff',1.6):line(pts,'#c892ff',1.3))
 }
 if(!paths.length)throw new Error('No finite geometry crosses the selected domain.')
 return {paths,progressive:[0,1,2,3,9].includes(kind),stats:[paths.length.toLocaleString()+' geometric elements',...(invalid?[invalid+' invalid samples or cells omitted']:[])]}
}

