import {planetAxes,planetColors,planetEcc,planetPeriods,planets,type Display,type Params} from './data.ts'

export type Vec=[number,number,number]
export type Trace={points:Vec[];color:number;opacity:number}
export type Body={at:Vec;color:number;radius:number;label:string;kind?:'sun'|'hole'|'planet'|'marker';rotation?:number;shape?:Vec}
export type Frame={lines:Trace[];bodies:Body[];metrics:[string,string][];sun:Vec;earth:Vec;galaxy:number;galaxyCenter?:Vec;lens:number;ribbon?:Vec[][]}
const tau=2*Math.PI
const rad=Math.PI/180
const center:Vec=[0,0,0]
const add=([x,y,z]:Vec,[a,b,c]:Vec):Vec=>[x+a,y+b,z+c]
const sub=([x,y,z]:Vec,[a,b,c]:Vec):Vec=>[x-a,y-b,z-c]
const mul=([x,y,z]:Vec,a:number):Vec=>[a*x,a*y,a*z]
const sequence=(count:number,fn:(t:number)=>Vec,from=0,to=1)=>Array.from({length:count+1},(_,i)=>fn(from+(to-from)*i/count))
const ring=(radius:number,at=center)=>sequence(112,t=>add(at,[radius*Math.cos(t*tau),0,radius*Math.sin(t*tau)]))
const fmt=(value:number,places=2)=>value.toFixed(places)
const blue=0x649aff, gold=0xffac53, violet=0xb584ff
const galaxyRadius=9.5
const planetDisplayRadii=[.012,.016,.018,.014,.054,.046,.035,.034]
export const orbitalDistance=(index:number,cosmic:boolean)=>planetAxes[index]*(cosmic?.12:.34)
const line=(frame:Frame,points:Vec[],color=blue,opacity=.55)=>frame.lines.push({points,color,opacity})
const body=(frame:Frame,at:Vec,label:string,color:number,radius:number,kind:Body['kind']='marker',rotation=0,shape?:Vec)=>frame.bodies.push({at,label,color,radius,kind,rotation,shape})

export function elliptic(mean:number,e:number){
 const m=((mean%tau)+tau)%tau
 let a=e>.75?Math.PI:m
 for(let i=0;i<12;i++){
  const correction=(a-e*Math.sin(a)-m)/(1-e*Math.cos(a))
  a-=correction
  if(Math.abs(correction)<1e-13)break
 }
 return a
}
export function solarPosition(t:number,p:Params,artistic:boolean):Vec{
 const elapsed=t*225*(p.time??1)
 const theta=elapsed/225*tau*(p.galactic??1)-.62
 const amplitude=(p.amp??90)/(artistic?90:8200)*galaxyRadius*(artistic?(p.scale??1.65)*.155:1)
 return [galaxyRadius*Math.cos(theta),amplitude*Math.sin(tau*elapsed/(p.period??70)+.35),galaxyRadius*Math.sin(theta)]
}
function planetPosition(i:number,years:number,radius:number,ecc:number,tilt:number):Vec{
 const e=planetEcc[i]*ecc
 const a=elliptic(years*tau/planetPeriods[i]+i*.82,e)
 const z=radius*Math.sqrt(1-e*e)*Math.sin(a)
 return [radius*(Math.cos(a)-e),z*Math.sin(tilt),z*Math.cos(tilt)]
}
export function lensImages(beta:number,mass:number):[number,number]{
 const d=Math.hypot(beta,2*Math.sqrt(mass))
 return [(beta+d)/2,(beta-d)/2]
}
export function restrictedAcceleration(state:number[],mu:number):number[]{
 const [x,y,z,u,v,w]=state
 const a=Math.max(.0002,Math.hypot(x+mu,y,z)),b=Math.max(.0002,Math.hypot(x-1+mu,y,z))
 const m=(1-mu)/a**3,n=mu/b**3
 return [u,v,w,2*v+x-m*(x+mu)-n*(x-1+mu),-2*u+y-(m+n)*y,-(m+n)*z]
}
function lagrangePoints(mu:number):Vec[]{
 const root=(lo:number,hi:number)=>{
  const force=(x:number)=>x-(1-mu)*Math.sign(x+mu)/Math.abs(x+mu)**2-mu*Math.sign(x-1+mu)/Math.abs(x-1+mu)**2
  for(let i=0;i<65;i++){
   const mid=(lo+hi)/2
   if(force(mid)>0)hi=mid
   else lo=mid
  }
  return (lo+hi)/2
 }
 return [root(-mu+1e-8,1-mu-1e-8),root(1-mu+1e-8,3),root(-3,-mu-1e-8)].map((x):Vec=>[x,0,0])
  .concat([[.5-mu,0,Math.sqrt(3)/2],[.5-mu,0,-Math.sqrt(3)/2]])
}
let savedOrbit:{key:string;points:Vec[];l:Vec[];dt:number}|undefined
function restrictedOrbit(p:Params,mu:number){
 const key=[mu,p.trajectory,p.point,p.offset,p.vertical].join(',')
 if(savedOrbit?.key===key)return savedOrbit
 const l=lagrangePoints(mu),start=l[p.trajectory===2?3:p.point]
 // NASA/TP-20220014814, Table 3, Earth–Moon L1 northern halo.
 const halo=p.trajectory===1,dt=halo?2.760344/1800:.009
 let state=halo?[.823969,0,.053194,0,.163217,0]:[start[0]+p.offset,start[2],0,0,0,p.vertical]
 const points:Vec[]=[]
 for(let i=0;i<=1800;i++){
  points.push([state[0],state[2],state[1]])
  const radius=Math.min(Math.hypot(state[0]+mu,state[1],state[2]),Math.hypot(state[0]-1+mu,state[1],state[2]))
  if(radius<.001)break
  const subdivisions=Math.min(64,Math.max(1,Math.ceil(dt/(.24*radius**1.5))))
  const step=dt/subdivisions
  for(let k=0;k<subdivisions;k++){
   const k1=restrictedAcceleration(state,mu)
   const k2=restrictedAcceleration(state.map((x,j)=>x+k1[j]*step/2),mu)
   const k3=restrictedAcceleration(state.map((x,j)=>x+k2[j]*step/2),mu)
   const k4=restrictedAcceleration(state.map((x,j)=>x+k3[j]*step),mu)
   state=state.map((x,j)=>x+step*(k1[j]+2*k2[j]+2*k3[j]+k4[j])/6)
  }
  if(Math.hypot(...state.slice(0,3))>6)break
 }
 return savedOrbit={key,points,l,dt}
}

let savedPotential:{mu:number;curves:Vec[][]}|undefined
function potentialContours(mu:number){
 if(savedPotential?.mu===mu)return savedPotential.curves
 const curve:Vec[][]=[],levels=[1.49,1.52,1.58,1.68,1.85,2.1,2.5],step=.05
 const value=(x:number,z:number)=>.5*(x*x+z*z)+(1-mu)/Math.max(.0002,Math.hypot(x+mu,z))+mu/Math.max(.0002,Math.hypot(x-1+mu,z))
 for(let i=0;i<72;i++)for(let j=0;j<62;j++){
  const x=-1.55+i*step,z=-1.55+j*step
  const corners:Vec[]=[[x,0,z],[x+step,0,z],[x+step,0,z+step],[x,0,z+step]]
  const v=corners.map(([a,,b])=>value(a,b))
  for(const level of levels){
   const crossings:Vec[]=[]
   for(let n=0;n<4;n++){
    const next=(n+1)%4
    if((v[n]>=level)===(v[next]>=level))continue
    crossings.push(mul(add(corners[n],mul(sub(corners[next],corners[n]),(level-v[n])/(v[next]-v[n]))),6.2))
   }
   for(let n=1;n<crossings.length;n+=2)curve.push([crossings[n-1],crossings[n]])
  }
 }
 savedPotential={mu,curves:curve};return curve
}

export function makeFrame(index:number,t:number,p:Params,d:Display,artistic:boolean,selected:boolean[]):Frame{
 const f:Frame={lines:[],bodies:[],metrics:[],sun:center,earth:center,galaxy:0,lens:0}
 if(index===0||index===1){
  const cosmic=index===1
  const eccentricity=cosmic||!artistic?1:p.ecc
  const years=(s:number)=>s*(cosmic?29*(p.time??1):p.years)*p.orbital
  const sun=(s:number)=>cosmic?solarPosition(s,p,artistic):center
  const pos=(i:number,s:number)=>add(sun(s),planetPosition(i,years(s),orbitalDistance(i,cosmic),eccentricity,(p.inclination??i*.6)*rad))
  const offset=(s:number)=>!cosmic&&p.frame>0?pos(p.frame-1,s):center
  const local=(i:number,s:number)=>sub(pos(i,s),offset(s))
  f.sun=sub(sun(t),offset(t));f.earth=local(2,t);f.galaxy=cosmic&&d.galaxy?1:0
  if(cosmic){
   if(d.blackHole)body(f,center,'Sagittarius A*',0x05020a,.14,'hole')
   if(d.plane)for(const r of [4,9.5,14])line(f,ring(r),blue,.12)
   if(d.solarTrail){
    line(f,sequence(240,s=>sun(s),t-p.trail*.9,t),gold,.94)
    line(f,sequence(200,s=>sun(s),0,1),gold,.27)
   }
   if(d.wave||d.projections){
    const from=-.43,to=.57
    if(d.wave){
     f.ribbon=[]
     for(let i=0;i<19;i++){
      const mix=i/18
      const row=sequence(160,s=>{
       const [x,y,z]=sun(s),a=.7+(1-mix)*.6,edge=Math.sin(s*13)*.34
       return [a*x,y*(.18+.82*mix)+edge*(.5-mix),a*z]
      },from,to)
      f.ribbon.push(row)
      line(f,row,i%5===0?0x9dbdff:0x5377e0,i%5===0?.28:.10)
     }
    }
    if(d.projections)for(let i=0;i<=52;i++){
     const at=sun(from+(to-from)*i/52)
     line(f,[[at[0],0,at[2]],at],0x91a3ed,.19)
    }
   }
  }
  if(d.sun)body(f,f.sun,'Sun',0xffa32d,.026,'sun')
  for(let i=0;i<8;i++)if(selected[i]){
   const at=local(i,t)
   if(d.planets)body(f,at,planets[i],planetColors[i],planetDisplayRadii[i]*(cosmic?.65:1),'planet',t*14)
   if(d.planetTrails){
    line(f,sequence(cosmic?110:84,s=>local(i,s),t-p.trail*(cosmic?.42:.8),t),planetColors[i],cosmic?.56:.63)
    if(cosmic&&d.plane||!cosmic&&p.frame===0){
     const radius=orbitalDistance(i,cosmic)
     line(f,sequence(88,s=>add(f.sun,planetPosition(i,s*planetPeriods[i],radius,eccentricity,(p.inclination??i*.6)*rad))),planetColors[i],cosmic?.28:.68)
    }
   }
  }
  if(!cosmic&&d.solarTrail){
   const enabled=selected.flatMap((value,i)=>value?[i]:[])
   for(let i=1;i<enabled.length;i++)for(let j=0;j<42;j++){
    const s=t-j*p.trail/42
    line(f,[local(enabled[i-1],s),local(enabled[i],s)],i%2?blue:gold,.19)
   }
  }
  f.metrics=cosmic?[['Galactic time',fmt(t*225*p.time,1)+' Myr'],['Vertical offset',fmt(p.amp*Math.sin(tau*t*225*p.time/p.period+.35),1)+' pc'],['Scale',artistic?'Artistic exaggeration':'Distance & time compressed']]
   :[['Elapsed time',fmt(years(t),1)+' yr'],['Observer',p.frame?planets[p.frame-1]:'Sun'],['Earth semi-major axis','1.00 AU'],['Neptune semi-major axis',fmt(planetAxes[7])+' AU'],['Earth eccentricity',fmt(planetEcc[2]*eccentricity,3)]]
 }else if(index===2){
  const ratios=[1,2,1.5,4/3,2.5,29.46/11.86,2,p.numerator/p.denominator]
  const ratio=ratios[p.ratio],count=p.ratio===6?3:2
  const pos=(i:number,s:number):Vec=>{
   const theta=tau*s*9/ratio**i+i*.16,r=3+3.2*i
   return [r*Math.cos(theta),0,r*Math.sin(theta)]
  }
  if(d.sun)body(f,center,'Primary',gold,.6,'sun')
  for(let i=0;i<count;i++){
   if(d.plane)line(f,ring(3+3.2*i),i?gold:blue,.3)
   if(d.planets)body(f,pos(i,t),'Body '+(i+1),i?gold:blue,.25,'planet')
  }
  if(d.planetTrails)for(let i=0;i<125;i++){
   const s=t-p.trail*i/125
   for(let j=1;j<count;j++)line(f,[pos(j-1,s),pos(j,s)],j===1?blue:violet,.18)
  }
  f.metrics=[['Period ratio',fmt(ratio,3)],['Primary revolutions',fmt(t*9)],['Bodies',String(count)]]
 }else if(index===3){
  const rotation=p.rotation*440/p.wind
  const theta=t*tau*p.rotation
  f.galaxy=0
  if(d.sun)body(f,center,'Sun',gold,.85,'sun')
  const planet:Vec=[5.1+p.planet*.65,0,1.2],strength=Math.cbrt(p.field)
  if(d.planets)body(f,planet,planets[p.planet],planetColors[p.planet],.39,'planet')
  if(d.wave)for(let i=0;i<10;i++)line(f,sequence(110,s=>{
   const r=.9+13*s,a=theta+i*tau/10-rotation*s*6
   return [r*Math.cos(a),.38*Math.sin(a*2)*s,r*Math.sin(a)]
  }),i%2?blue:gold,.58)
  if(d.projections){
   for(let i=0;i<5;i++)line(f,sequence(50,s=>{
    const a=tau*s,r=strength*(.6+.12*i)
    return [planet[0]+r*Math.cos(a)*1.6,r*Math.sin(i)*.6,planet[2]+r*Math.sin(a)*1.2]
   }),blue,.55)
   line(f,sequence(90,s=>[planet[0]+strength*(s*10-1.8),0,planet[2]+strength*Math.sin(s*Math.PI)*1.6]),0x81eeff,.55)
   line(f,sequence(90,s=>[planet[0]+strength*(s*10-1.8),0,planet[2]-strength*Math.sin(s*Math.PI)*1.6]),0x81eeff,.55)
   if(d.planetTrails)for(const sign of [-1,1])line(f,sequence(30,s=>[planet[0]+.19*Math.cos(s*tau),sign*.34,planet[2]+.19*Math.sin(s*tau)]),0x67ffc0,.85)
  }
  f.metrics=[['Wind speed',p.wind+' km/s'],['Spiral winding',fmt(rotation)+' ×'],['Emission',p.cme?'Illustrative CME':'Steady']]
 }else if(index===4){
  const beta=(p.source-p.observer)*(.86+.14*Math.cos(t*tau)),images=lensImages(beta,p.mass)
  f.lens=d.galaxy?p.mass:0
  const theta=Math.sqrt(p.mass)
  if(d.blackHole)body(f,center,p.lens?'Massive object':'Black hole',p.lens?0x5366ac:0x090611,.76,p.lens?'planet':'hole')
  if(d.wave)line(f,ring(2.25*theta),gold,Math.abs(beta)<.1?.95:.35)
  if(d.planets&&Math.abs(beta)>=.1)images.forEach((x,i)=>body(f,[2.25*x,.05,0],'Image '+(i+1),i?blue:gold,.22,'sun'))
  if(d.projections)for(const image of images){
   line(f,[[p.observer,0,6],[image*2.25,0,0],[p.source,0,-7]],violet,.62)
  }
  if(d.sun)body(f,[p.source,0,-7],'Background source',0xfff0ca,.18,'sun')
  f.metrics=[['Einstein radius',fmt(theta)+' units'],['Source angle',fmt(beta)+' units'],['Image separation',fmt(images[0]-images[1])+' units']]
 }else if(index===5){
  const mu=p.trajectory===1?.01215058560962404:[.000003003,.01215058560962404,p.mass][p.system]
  const system=p.trajectory===1?1:p.system,o=restrictedOrbit(p,mu),scale=(point:Vec)=>mul(point,6.2)
  const n=Math.min(o.points.length-1,Math.floor(t*1800))
  if(d.sun)body(f,[-mu*6.2,0,0],['Sun','Earth','Primary'][system],gold,.47,'sun')
  if(d.planets)body(f,[(1-mu)*6.2,0,0],['Earth','Moon','Secondary'][system],blue,.24,'planet')
  if(d.projections)for(let i=0;i<5;i++)body(f,scale(o.l[i]),'L'+(i+1),0x82e5ff,.11)
  if(d.planetTrails)line(f,o.points.slice(0,n+1).map(scale),violet,.95)
  body(f,scale(o.points[n]),'Test particle',0xd4afff,.17)
  if(d.plane)for(const contour of potentialContours(mu))line(f,contour,blue,.3)
  f.metrics=[['Mass fraction',fmt(mu,6)],['Integration time',fmt(n*o.dt)+' units'],['Launch',p.trajectory===1?'L1 northern halo':p.trajectory===2?'L4 Trojan':'L'+(p.point+1)]]
 }else if(index===6){
  const a=(t*3*tau+p.phase*rad),moon:Vec=[p.distance*5.2*Math.cos(a),0,p.distance*5.2*Math.sin(a)]
  const strength=p.mass/p.distance**3,s=p.solar?.46:0
  if(d.sun&&p.solar)body(f,[10,0,0],'Sun',gold,.55,'sun')
  if(d.planets){body(f,center,'Earth',0x5cb1ff,1.05,'planet',t*16);body(f,moon,'Moon',0xcfd2dd,.25,'planet')}
  if(d.plane)line(f,ring(p.distance*5.2),blue,.31)
  if(d.wave)for(const i of [-1,0,1]){
   line(f,sequence(150,u=>{
    const angle=u*tau,r=1.23+(.15*strength*Math.cos(2*(angle-a))+.15*s*Math.cos(2*angle))*p.scale
    return [r*Math.cos(angle),i*.34,r*Math.sin(angle)]
   }),blue,.8)
  }
  if(d.projections)for(let i=0;i<16;i++){
   const u=i*tau/16,v:Vec=[Math.cos(u),0,Math.sin(u)],n:Vec=[Math.cos(a),0,Math.sin(a)]
   const effect=add(mul(sub(mul(n,3*Math.cos(u-a)),v),strength),mul(sub([3*Math.cos(u),0,0],v),s))
   const start=mul(v,1.28),end=add(start,mul(effect,.22))
   line(f,[start,end],gold,.82)
   if(Math.hypot(...effect)>.01)body(f,end,'',gold,.035)
  }
  f.metrics=[['Lunar tide strength',fmt(strength)+' ×'],['Solar tide strength',fmt(s)+' ×'],['Relative phase',fmt(((a/rad)%360+360)%360,0)+'°']]
 }else{
  if(p.frame===0){
   const rotation=t*tau*3,phase=t*tau*3/27.322
   const surface:Vec=[Math.cos(rotation)*1.43,.27,Math.sin(rotation)*1.43]
   const offset:Vec=p.observer===1?center:p.observer===2?[8,0,0]:p.observer===3?[12,0,3]:p.observer===4?[p.drift*4*t,0,0]:center
   const moon:Vec=[4.8*Math.cos(phase),0,4.8*Math.sin(phase)]
   f.earth=sub(center,offset);f.sun=sub([8,0,0],offset)
   if(d.planets){body(f,f.earth,'Earth',blue,1.42,'planet',rotation);body(f,sub(moon,offset),'Moon',0xd3dafa,.25,'planet');body(f,sub(surface,offset),'Surface marker',gold,.09)}
   if(d.sun)body(f,f.sun,'Direction to the Sun',gold,.31,'sun')
   if(d.plane)line(f,ring(4.8,f.earth),violet,.33)
   if(d.planetTrails)line(f,sequence(110,u=>{
    const a=u*tau*3,o=p.observer===4?[p.drift*4*u,0,0] as Vec:offset
    return sub([Math.cos(a)*1.43,.27,Math.sin(a)*1.43],o)
   },t-p.trail,t),blue,.81)
   if(d.solarTrail)line(f,[f.earth,f.sun],gold,.29)
   f.metrics=[['View','Planetary'],['Earth rotation',fmt(t*3,2)+' turns'],['Lunar motion',fmt(phase/rad,1)+'°']]
   return f
  }
  const sun=(s:number):Vec=>p.frame>=2?solarPosition(s,{amp:p.amp},artistic):center
  const drift=(s:number):Vec=>p.frame===3?[(s-.5)*12,0,(s-.5)*8]:center
  const earth=(s:number)=>add(sun(s),planetPosition(2,s*(p.frame>=2?11:2),p.frame>=2?1.4:4,1,.08))
  const offset=(s:number):Vec=>p.observer===1?add(drift(s),earth(s)):p.observer===2?add(drift(s),sun(s)):p.observer===3?drift(s):p.observer===4?[p.drift*4*s,0,0]:center
  const world=(s:number,i:number)=>sub(add(drift(s),i===0?sun(s):earth(s)),offset(s))
  f.sun=world(t,0);f.earth=world(t,1);f.galaxy=p.frame>=2&&d.galaxy?1:0
  f.galaxyCenter=sub(drift(t),offset(t))
  if(d.sun)body(f,f.sun,'Sun',gold,.42,'sun')
  if(d.planets){body(f,f.earth,'Earth',blue,p.frame===0?.55:.27,'planet',t*26);if(p.frame===3)body(f,[-12,2,4],'Andromeda (illustrative)',violet,.68,'sun')}
  if(d.solarTrail)line(f,sequence(180,s=>world(s,0),t-p.trail,t),gold,.67)
  if(d.planetTrails)line(f,sequence(200,s=>world(s,1),t-p.trail,t),blue,.8)
  if(d.plane)line(f,ring(p.frame>=2?galaxyRadius:4),violet,.2)
  f.metrics=[['View',['Planetary','Solar system','Galactic','Local Group'][p.frame]],['Observer',['Fixed','Earth','Sun','Galaxy','Custom'][p.observer]],['Rotation',fmt(t*720,0)+'°']]
 }
 return f
}
