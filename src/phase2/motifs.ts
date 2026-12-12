import type {Point} from '../math.ts'
import {polar,regular,TAU} from './primitives.ts'
import {lorenz,project3,rk4,type Vec3} from '../phase3/chaos.ts'
import {cubeTopology,rotation4} from '../phase3/mesh.ts'

let lorenzSketch:Vec3[]|undefined
const cube=cubeTopology(4)
function getLorenzSketch(){
 if(lorenzSketch)return lorenzSketch
 const points:Vec3[]=[]
 let s=[.1,0,0]
 for(let i=0;i<2900;i++){
  s=rk4(value=>lorenz(value,{sigma:10,rho:28,beta:8/3}),s,.014)
  if(i>450&&i%2===0)points.push([s[0],s[1],s[2]-25])
 }
 lorenzSketch=points
 return points
}
export function laboratoryMotifs(ctx:CanvasRenderingContext2D,w:number,h:number,clock:number,studio?:string){
 const time=clock*.19,u=Math.min(w/790,h/340),x=(w-790*u)/2,y=(h-340*u)/2
 ctx.save();ctx.translate(x,y);ctx.scale(u,u)
 if(studio){
  const colors:Record<string,string[]>={
   curves:['#351466','#a156df','#f1d9ff'],
   spirograph:['#24145c','#655ce1','#e7d9ff'],
   nature:['#1d5c49','#74c1a5','#d6f6d2'],
   'number-theory':['#382269','#9474df','#efe0ff'],
   waves:['#1a3b6c','#6999d9','#e4faff'],
   symmetry:['#293865','#8494d4','#e4ebff'],
   chaos:['#281449','#9550c1','#f4dfff'],
   'geometry-3d':['#202659','#6862ce','#e8e8ff'],
  }
  const tones=colors[studio]??colors.symmetry
  const wash=ctx.createRadialGradient(425,167,15,425,167,320)
  wash.addColorStop(0,tones[0]);wash.addColorStop(.43,tones[1]);wash.addColorStop(.74,tones[2]+'a0');wash.addColorStop(1,tones[2]+'00')
  ctx.fillStyle=wash;ctx.fillRect(0,-100,790,530)
  for(let i=0;i<80;i++){
   const x=(i*137.4%100)/100*740+25,y=(i*31.58%100)/100*300+20
   ctx.fillStyle='rgba(255,250,255,.54)';ctx.fillRect(x,y,i%8===0?1.8:.8,i%8===0?1.8:.8)
  }
 }
 const line=(points:Point[],c:string|CanvasGradient,width=1,alpha=.64)=>{
  ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p))
  ctx.globalAlpha=alpha;ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()
 }
 if(studio==='curves'||studio==='spirograph'){
  const spiro=studio==='spirograph'
  ctx.globalCompositeOperation='lighter'
  for(let j=0;j<11;j++){
   const points:Point[]=[]
   for(let i=0;i<=360;i++){
    const angle=i/360*TAU
    const turn=angle+time*.17+j*.018
    const radius=(128-j*3)*Math.cos(5*angle)
    const x=spiro?Math.cos(turn)*89+Math.cos(17*turn)*39:Math.cos(turn)*radius
    const y=spiro?Math.sin(turn)*89-Math.sin(17*turn)*39:Math.sin(turn)*radius
    points.push([432+x,170+y])
   }
   const color=['#ff6de7','#71c6ff','#ffad99','#b980ff'][j%4]
   ctx.shadowColor=color;ctx.shadowBlur=11
   line(points,color,1.45,.58)
  }
  ctx.shadowBlur=0
  ctx.globalCompositeOperation='source-over'
 }
 if(!studio||studio==='nature'){
  const a=studio?[442,172,95]:[178,94,51],N=studio?540:150
  ctx.shadowBlur=6;ctx.shadowColor='#49eaa3'
  for(let i=0;i<N;i++){
   const [x,y]=polar(a[2]*Math.sqrt(i/N),i*2.3999632297+time)
   ctx.globalAlpha=.35+.42*i/N;ctx.fillStyle=i%11<3?'#fff3ab':'#56e697'
   ctx.beginPath();ctx.arc(a[0]+x,a[1]+y,studio?1.65:1.04,0,TAU);ctx.fill()
  }
  ctx.shadowBlur=0
 }
 if(!studio){
  const [cx,cy,r]=studio?[437,172,116]:[617,105,58],N=studio?185:99,k=studio?17:5
  ctx.globalCompositeOperation='lighter'
  for(let i=0;i<N;i++){
   const a=polar(r,TAU*i/N+time*.25),b=polar(r,TAU*((k*i)%N)/N+time*.25)
   line([[cx+a[0],cy+a[1]],[cx+b[0],cy+b[1]]],i%2?'#d279ff':'#756dff',studio?.68:.45,studio?.36:.23)
  }
  ctx.globalCompositeOperation='source-over'
 }
 if(studio==='number-theory'){
  const torus=(u:number,v:number):Point=>{
   const r=105+39*Math.cos(v)
   const x=r*Math.cos(u),y=r*Math.sin(u),z=39*Math.sin(v)
   return [440+x*.96+y*.28,161+y*.45-x*.22+z]
  }
  const spectrum=ctx.createLinearGradient(291,101,600,221)
  spectrum.addColorStop(0,'#5bbdff');spectrum.addColorStop(.43,'#b795ff')
  spectrum.addColorStop(.72,'#ea78e5');spectrum.addColorStop(1,'#ffd18e')
  ctx.globalCompositeOperation='lighter'
  ctx.shadowBlur=7;ctx.shadowColor='#9568ee'
  for(let j=0;j<20;j++){
   const v=j*TAU/20+time*.22
   line(Array.from({length:97},(_,i)=>torus(i*TAU/96,v)),spectrum,.85,.67)
  }
  for(let j=0;j<42;j++){
   const u=j*TAU/42
   line(Array.from({length:25},(_,i)=>torus(u,i*TAU/24)),spectrum,.67,.55)
  }
  ctx.shadowBlur=0
  ctx.globalCompositeOperation='source-over'
 }
 if(!studio||studio==='waves'){
  const [cx,cy,r]=studio?[432,178,127]:[517,263,77]
  for(let j=0;j<14;j++){
   const pts:Point[]=[]
   for(let i=0;i<=170;i++){
    const a=i/170*TAU,v=r*(.67+.21*Math.cos(a*5+time)+.035*j)
    pts.push([cx+Math.cos(a)*v,cy+Math.sin(a)*v*.5])
   }
   line(pts,j%3===0?'#ffb16e':'#71ddff',.78,.51)
  }
 }
 if(!studio||studio==='symmetry'){
  const [cx,cy,r]=studio?[430,177,32]:[277,263,17]
  for(let a=-3;a<=3;a++)for(let b=-2;b<=2;b++){
   const pt:Point=[cx+a*1.5*r,cy+(b+a%2*.5)*r*Math.sqrt(3)]
   const f=Math.max(.06,1-Math.hypot(a/4,b/3)),v=regular(6,r,0,pt)
   ctx.beginPath();ctx.moveTo(...v[0]);v.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath()
   ctx.globalAlpha=f*.28;ctx.fillStyle=(a+b)%3===0?'#72b5ff':'#b68fff';ctx.fill()
   ctx.globalAlpha=f*.62;ctx.strokeStyle=(a+b)%2?'#bdf9fd':'#ffd1a0';ctx.lineWidth=1.1;ctx.stroke()
   line([v[0],v[2],v[4],v[0]],'#f2daff',.8,.34*f)
  }
 }
 if(!studio||studio==='chaos'){
  const points=getLorenzSketch(),factor=studio?4.8:1.8,cx=studio?440:580,cy=studio?171:226
  for(let j=0;j<10;j++){
   const trail=points.slice(Math.floor(j*points.length/10),Math.floor((j+1)*points.length/10)+1).map(v=>{
    const [x,y]=project3(v,4+Math.sin(time*.79)*11,6,true)
    return [cx+x*factor,cy-y*factor] as Point
   })
   line(trail,j%3===0?'#ffb784':j%3===1?'#c678ff':'#76d9ff',studio?1.25:.54,studio?.82:.43)
  }
 }
 if(!studio||studio==='geometry-3d'){
  const x=studio?441:689,y=studio?168:232,zoom=studio?54:17
  const v=cube.vertices.map(vertex=>{
   const [a,b,c,w]=rotation4(vertex,[.14,0,.33+time*.45,.2,.44+time*.24,0]),multiplier=3.4/(3.4-w)
   const uv=project3([a*multiplier,b*multiplier,c*multiplier],-19,14,true)
   return [x+uv[0]*zoom,y-uv[1]*zoom] as Point
  })
  cube.edges.forEach(([a,b],i)=>line([v[a],v[b]],i%4===0?'#ffccab':i%3===0?'#7ed6ff':'#c796ff',studio?1.35:.65,studio?.88:.58))
 }
 ctx.restore()
}


