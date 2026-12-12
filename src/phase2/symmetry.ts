import Delaunator from 'delaunator'
import type {Geometry,Path,Point} from '../math.ts'
import type {Params} from '../registry.ts'
import {PHI,TAU,add,circle,cross,dot,frame,guide,hue,line,mark,mix,mod,mul,norm,polar,polygon,progress,rad,random,range,regular,sample,segment,spin,sub} from './primitives.ts'
interface Triangle {a:Point;b:Point;c:Point}
export function circumcircle(a:Point,b:Point,c:Point){
 const u=sub(b,a),v=sub(c,a),d=2*cross(u,v)
 if(d===0)return null
 const uu=dot(u,u),vv=dot(v,v)
 const relative:Point=[(uu*v[1]-vv*u[1])/d,(u[0]*vv-v[0]*uu)/d]
 return {center:add(a,relative),r2:dot(relative,relative)}
}
export function delaunay(points:Point[]):Triangle[]{
 if(points.length<3)return []
 const {triangles}=Delaunator.from(points)
 const result:Triangle[]=[]
 for(let i=0;i<triangles.length;i+=3){
  const a=points[triangles[i]],b=points[triangles[i+1]],c=points[triangles[i+2]]
  result.push(cross(sub(b,a),sub(c,a))<0?{a,b:c,c:b}:{a,b,c})
 }
 return result
}
export const square:Point[]=[[-1,-1],[1,-1],[1,1],[-1,1]]
export function voronoi(sites:Point[],bounds=square){
 return sites.map((p,i)=>{
  let poly=bounds.slice()
  for(let j=0;j<sites.length&&poly.length;j++){
   if(i===j)continue
   const q=sites[j],normal=sub(q,p),offset=(dot(q,q)-dot(p,p))/2
   if(norm(normal)<1e-10){if(j<i)return [];continue}
   const next:Point[]=[]
   for(let k=0;k<poly.length;k++){
    const a=poly[k],b=poly[(k+1)%poly.length],fa=dot(normal,a)-offset,fb=dot(normal,b)-offset,inside=fa<=1e-10
    if(inside)next.push(a)
    if(inside!==(fb<=1e-10))next.push(mix(a,b,fa/(fa-fb)))
   }
   poly=next
  }
  return poly
 })
}
export function measure(points:Point[]){
 let area=0,x=0,y=0
 points.forEach((a,i)=>{const b=points[(i+1)%points.length],z=cross(a,b);area+=z;x+=(a[0]+b[0])*z;y+=(a[1]+b[1])*z})
 return {area:Math.abs(area/2),center:(Math.abs(area)<1e-10?points[0]??[0,0]:[x/(3*area),y/(3*area)]) as Point}
}
export function seedPoints(p:Params,sketch:Point[],boundary:number){
 const rand=random(p.seed)
 const inside=(a:Point)=>boundary===2?norm(a)<.95:boundary===1?Math.abs(a[1])<.82&&Math.abs(a[0])+Math.abs(a[1])*.58<.96:true
 if(sketch.length)return sketch.filter(inside).slice(0,90)
 return range(p.count).map(i=>{
  if(p.dist===1)return polar(.78*Math.sqrt((i+.5)/p.count),i*Math.PI*(3-Math.sqrt(5)))
  if(p.dist===2){
   const n=Math.ceil(Math.sqrt(p.count))
   return [((i%n+(rand()-.5)*.6+.5)/n*2-1)*.76,((Math.floor(i/n)+(rand()-.5)*.6+.5)/n*2-1)*.76] as Point
  }
  let a:Point
  do{a=[rand()*1.9-.95,rand()*1.9-.95]}while(!inside(a))
  return a
 })
}
type Robinson=[number,Point,Point,Point]
export function penrose(depth:number,seed:number):Robinson[]{
 let tris:Robinson[]=seed===0?range(10).map(i=>{
  let b=polar(1,(2*i-1)*Math.PI/10),c=polar(1,(2*i+1)*Math.PI/10)
  if(i%2===0)[b,c]=[c,b]
  return [0,[0,0],b,c]
 }):[[seed-1,[0,0],polar(1,0),polar(1,seed===1?Math.PI/5:3*Math.PI/5)]]
 for(let d=0;d<depth;d++)tris=tris.flatMap(([type,a,b,c]):Robinson[]=>{
  if(type===0){const p=mix(a,b,1/PHI);return [[0,c,p,b],[1,p,c,a]]}
  const q=mix(b,a,1/PHI),r=mix(b,c,1/PHI)
  return [[1,r,c,a],[1,q,r,b],[0,r,q,a]]
 })
 return tris
}
function pointKey(p:Point){return p.map(n=>Math.round(n*1e6)).join(',')}
function edgeKey(a:Point,b:Point){return [pointKey(a),pointKey(b)].sort().join('/')}
export const validHyperbolic=(p:number,q:number)=>(p-2)*(q-2)>4
type Geodesic={center:Point;r:number}|{normal:Point}
export function geodesic(a:Point,b:Point):Geodesic{
 const d=cross(a,b)
 if(Math.abs(d)<1e-9){
  const v=norm(a)>norm(b)?a:b
  return {normal:mul([-v[1],v[0]],1/(norm(v)||1))}
 }
 const u=(1+dot(a,a))/2,v=(1+dot(b,b))/2
 const center:Point=[(u*b[1]-v*a[1])/d,(a[0]*v-b[0]*u)/d]
 return {center,r:Math.sqrt(Math.max(0,dot(center,center)-1))}
}
export function reflect(point:Point,axis:Geodesic):Point{
 if('normal'in axis)return sub(point,mul(axis.normal,2*dot(axis.normal,point)))
 const v=sub(point,axis.center)
 return add(axis.center,mul(v,axis.r**2/dot(v,v)))
}
export function arc(a:Point,b:Point):Point[]{
 const g=geodesic(a,b)
 if('normal'in g)return [a,b]
 const u=sub(a,g.center),v=sub(b,g.center),start=Math.atan2(u[1],u[0])
 const delta=Math.atan2(cross(u,v),dot(u,v))
 return sample(t=>add(g.center,polar(g.r,t)),Math.abs(delta)>.05?Math.ceil(Math.abs(delta)*20)+3:3,start+delta,start)
}
const hyperbolicTileLimit=1650
export function hyperbolic(p:number,q:number,depth:number,angle=0):{vertices:Point[];level:number}[]{
 if(!validHyperbolic(p,q))return []
 const c=1/(Math.tan(Math.PI/p)*Math.tan(Math.PI/q)),r=Math.sqrt((c-1)/(c+1))
 const initial=regular(p,r,angle)
 const tiles=[{vertices:initial,level:0}]
 const identity=(vertices:Point[])=>vertices.map(v=>pointKey(v)).sort().join(';')
 const seen=new Set([identity(initial)])
 for(let i=0;i<tiles.length&&tiles.length<hyperbolicTileLimit;i++){
  const {vertices,level}=tiles[i]
  if(level>=depth)continue
  for(let j=0;j<p&&tiles.length<hyperbolicTileLimit;j++){
   const axis=geodesic(vertices[j],vertices[(j+1)%p])
   const next=vertices.map(v=>reflect(v,axis)),key=identity(next)
   if(next.some(v=>norm(v)>=.999998)||seen.has(key))continue
   seen.add(key);tiles.push({vertices:next,level:level+1})
  }
 }
 return tiles
}
export function translateDisk(z:Point,a:Point):Point{
 const numerator=add(z,a),denominator:Point=[1+dot(a,z),cross(a,z)],div=dot(denominator,denominator)
 return [dot(numerator,denominator)/div,cross(denominator,numerator)/div]
}
export const tilingAngle=(n:number)=>(n-2)*180/n
export function kaleidoscope(source:Point[],count:number,mirror:boolean,angle=0){
 return range(count).flatMap(i=>{const a=i*TAU/count+angle,rotated=source.map(p=>spin(p,a));return mirror?[rotated,source.map(([x,y])=>spin([x,-y],a))]:[rotated]})
}
export const truchetOrientations=(size:number,seed:number,prob:number)=>{const rand=random(seed);return range(size*size).map(()=>Number(rand()<prob))}
export function symmetry(id:number,p:Params,t:number,sketch:Point[]):Geometry{
 const paths:Path[]=[frame()]
 if(id===56){
  const depth=Math.max(1,Math.round(p.depth*t)),tris=penrose(depth,p.seed)
  const rotation=p.rot*rad
  const base=new Map<string,number>()
  tris.forEach(([, ,b,c])=>{const key=edgeKey(b,c);base.set(key,(base.get(key)??0)+1)})
  const verts=new Map<string,Point>(),edges=new Map<string,[Point,Point]>()
  for(const [type,a,b,c] of tris){
   const points=[a,b,c].map(v=>spin(v,rotation))
   points.forEach(v=>verts.set(pointKey(v),v))
   const angle=Math.atan2(a[1],a[0])
   const warm=type===1&&Math.sin(angle*5)>-.1
   const tone=warm?316+Math.abs(Math.sin(angle*3))*81:220+Math.sin(angle*3)*43+(type===1?21:0)
   paths.push(polygon(points,hue(tone,warm?66:60),.72,0))
   const [x,y,z]=points
   edges.set(edgeKey(x,y),[x,y]);edges.set(edgeKey(x,z),[x,z])
   if(p.mode||base.get(edgeKey(b,c))!==2)edges.set(edgeKey(y,z),[y,z])
  }
  for(const [a,b] of edges.values())paths.push(segment(a,b,'#e4cdff',.78))
  if(p.vertices)paths.push(mark([...verts.values()],'#fff0c7',3))
  return {paths,stats:[depth+' deflations',tris.length+' Robinson triangles',[...base.values()].filter(n=>n===2).length+' paired bases']}
 }
 if(id===57||id===58){
  const domain=p.boundary===1?regular(6):p.boundary===2?regular(64):square
  const raw=seedPoints(p,sketch,p.boundary??0)
  let sites=raw.slice(0,progress(raw.length,t))
  let cells=voronoi(sites,domain)
  if(id===57)for(let i=0;i<p.relax;i++){sites=cells.map((cell,k)=>cell.length?measure(cell).center:sites[k]);cells=voronoi(sites,domain)}
  const tris=id===58||p.view===2?delaunay(sites):[]
  if(id===57||p.dual)cells.forEach((cell,i)=>{
   paths.push(polygon(cell,hue(215+i*31),id===58?.11:.46))
   if(p.view===1&&cell.length)for(let k=1;k<8;k++){
    const r=k*.095,curve=sample(angle=>add(sites[i],polar(r,angle)),72)
    const inside=(v:Point)=>cell.every((a,j)=>cross(sub(cell[(j+1)%cell.length],a),sub(v,a))>=-.00001)
    for(let j=1;j<curve.length;j++)if(inside(curve[j-1])&&inside(curve[j]))paths.push(segment(curve[j-1],curve[j],'#b2e9ff',.37))
   }
  })
  for(const [i,{a,b,c}] of tris.entries()){
   if(id===58)paths.push(polygon([a,b,c],hue(181+i*20),.24))
   for(const [u,v] of [[a,b],[b,c],[c,a]])paths.push(segment(u,v,'#b7e6ff',.74))
   if(p.circles){
    const circ=circumcircle(a,b,c)
    if(circ&&Number.isFinite(circ.r2))paths.push(circle(Math.sqrt(circ.r2),circ.center))
   }
  }
  if(p.vertices)paths.push(mark(sites,'#ffddad',4.4))
  if(id===57){
   const areas=cells.filter(c=>c.length).map(cell=>measure(cell).area)
   return {paths,stats:[areas.length+' cells',sites.length+' sites',areas.length?'Area range '+Math.min(...areas).toFixed(3)+'–'+Math.max(...areas).toFixed(3):'No cells']}
  }
  const areas=tris.map(({a,b,c})=>Math.abs(cross(sub(b,a),sub(c,a)))/2)
  return {paths,stats:[tris.length+' triangles',sites.length+' sites',areas.length?'Smallest area '+Math.min(...areas).toFixed(4):'No non-collinear triangles']}
 }
 if(id===59){
  const points=[6,8,10,12,16][p.points],k=Math.min(p.step,Math.floor((points-1)/2)),span=p.tiles*1.05
  paths[0]=frame(span)
  for(let i=0;i<progress(p.tiles*p.tiles,t);i++){
   const center:Point=[2.06*(i%p.tiles-(p.tiles-1)/2),2.06*(Math.floor(i/p.tiles)-(p.tiles-1)/2)]
   const v=regular(points,p.radius,p.rot*rad,center),inner=regular(points,p.radius*.63,p.rot*rad+Math.PI/points,center)
   if(p.guides)paths.push(circle(p.radius,center),guide([...inner,inner[0]],'#86cfde'))
   paths.push(polygon(inner,hue(211+i*36),.25))
   for(let j=0;j<points;j++){
    paths.push(segment(v[j],v[(j+k)%points],hue(35+(j%3)*35+i*14),.77))
    if(p.interlace)paths.push(segment(mix(v[j],v[(j+k)%points],.36),mix(v[j],v[(j+k)%points],.64),'#ffecc4',.94))
   }
  }
  return {paths,stats:[points+' points per rosette','Star step '+k,progress(p.tiles*p.tiles,t)+' completed rosettes']}
 }
 if(id===60){
  const source=sketch.length>1?sketch:sample(a=>polar(.32+.08*Math.cos(18*a)+a*.48,a*.83),85,1)
  const strokes=kaleidoscope(source,p.count,!!p.reflect,(p.rot+p.spin*t)*rad)
 if(p.axes&&p.reflect)for(let j=0;j<p.count;j++){
  const endpoint=polar(1,j*Math.PI/p.count+(p.rot+p.spin*t)*rad)
  paths.push(guide([mul(endpoint,-1),endpoint],'#665bc4'))
 }
  strokes.forEach((pts,i)=>paths.push(p.brush?mark(pts,hue(198+i*13),p.width*2.3):line(pts,hue(197+i*13),p.width*1.2)))
  return {paths,stats:[p.count+' rotations',strokes.length+' copies',p.reflect?'Reflection enabled':'Rotations only']}
 }
 if(id===61){
  const shape=[3,4,6][p.mode],size=p.scale,tiles:Point[][]=[],extent=Math.ceil(2.4/size)
  for(let i=-extent;i<=extent;i++)for(let j=-extent;j<=extent;j++){
   if(shape===4){const a:Point=[i*size,j*size];tiles.push(square.map(v=>add(a,mul(v,size/2))))}
   if(shape===6){const a:Point=[1.5*size*i,Math.sqrt(3)*size*(j+(i%2)*.5)];tiles.push(regular(6,size,0,a))}
   if(shape===3){
    const a:Point=[size*(i+j/2),size*Math.sqrt(3)*j/2],b=add(a,[size,0]),c=add(a,[size/2,Math.sqrt(3)*size/2]),d=add(b,[size/2,Math.sqrt(3)*size/2])
    tiles.push([a,b,c],[b,d,c])
   }
  }
  const visible=tiles.map(o=>o.map(pt=>add(spin(pt,p.rot*rad),[p.dx,p.dy]))).filter(tile=>tile.some(([x,y])=>Math.abs(x)<=1.25&&Math.abs(y)<=1.25))
  const count=progress(visible.length,t)
  for(let i=0;i<count;i++){
   const tile=visible[i],a=measure(tile).center,color=hue(210+(p.color===0?norm(a)*149:p.color===1?i%2*140:Math.floor(a[1]/size)*32))
   paths.push(polygon(tile,color,.54,p.edges?1:0))
   if(p.vertices)paths.push(mark(tile,'#ffeac7',3))
  }
  const alpha=tilingAngle(shape)
  return {paths,stats:[count+' tiles',alpha+'° interior angle',360/alpha+' meet at each vertex','Vertex sum 360°']}
 }
 if(id===62){
  const pCount=Math.round(p.p),qCount=Math.round(p.q)
  if(!validHyperbolic(pCount,qCount))return {paths:[frame(),circle(1)],stats:['Invalid hyperbolic pair','Choose (p − 2)(q − 2) > 4']}
  const depth=Math.round(p.depth*t),tiles=hyperbolic(pCount,qCount,depth,p.rot*rad)
  for(const tile of tiles){
   const v=tile.vertices.map(z=>translateDisk(z,[p.dx,p.dy])),points=v.flatMap((a,j)=>arc(a,v[(j+1)%v.length]).slice(0,-1))
   const angle=Math.atan2(v[0][1],v[0][0])
   paths.push(polygon(points,hue(220+(p.color===0?tile.level*31:p.color===1?angle*40:tile.level%2*125)),.43,.65))
  }
  paths.push(circle(1))
  const reachedDepth=Math.max(...tiles.map(tile=>tile.level))
  return {paths,stats:['{'+pCount+', '+qCount+'}',tiles.length+' tiles · reached depth '+reachedDepth,(360/qCount).toFixed(1)+'° intrinsic interior angle',...(tiles.length===hyperbolicTileLimit?['Tile limit reached']:[])]}
 }
 const N=Math.round(p.size),angles=truchetOrientations(N,p.seed,p.prob)
 const size=2*p.scale/N
 for(const [x,y] of sketch){
  const col=Math.floor(x/size+N/2),row=Math.floor(y/size+N/2)
  if(col>=0&&row>=0&&col<N&&row<N)angles[row*N+col]^=1
 }
 const arcs:{points:Point[];color:string;id:number}[]=[]
 for(let i=0;i<progress(N*N,t);i++){
  const center:Point=[(i%N+.5-N/2)*size,(Math.floor(i/N)+.5-N/2)*size]
  const a=angles[i]*Math.PI/2,fn=(pt:Point)=>add(center,mul(spin(pt,a),size))
  if(p.grid)paths.push(guide([...square,square[0]].map(pt=>fn(mul(pt,.5))),'#55497f'))
  if(p.mode===1)paths.push(line([fn([-.5,-.5]),fn([.5,.5])],hue(194+i%5*22),1.5))
  else if(p.mode===2)paths.push(polygon([[-.5,-.5],[.5,-.5],[-.5,.5]].map(v=>fn(v as Point)),hue(197+i%7*15),.66))
  else for(let j=0;j<2;j++){
   const s=j===0?1:-1,corner:Point=[.5*s,.5*s],offset=j===0?Math.PI:0
   const pts=p.mode===3?[fn([0,.5*s]),fn([.18*s,.18*s]),fn([.5*s,0])]:sample(t=>fn(add(corner,polar(.5,t))),17,offset+Math.PI/2,offset)
   arcs.push({points:pts,color:p.mode===4?(j?'#78e4fa':'#ffae82'):hue(232+i%13*8),id:arcs.length})
  }
 }
 const matches=new Map<string,number[]>(),highlight=new Set<number>()
 if(p.trace&&arcs.length){
  for(const a of arcs)for(const pt of [a.points[0],a.points.at(-1)!]){
   const k=pointKey(pt);matches.set(k,[...(matches.get(k)??[]),a.id])
  }
  const queue=[Math.floor(arcs.length/2)]
  while(queue.length){
   const i=queue.pop()!
   if(highlight.has(i))continue
   highlight.add(i)
   const pts=arcs[i].points
   for(const p of [pts[0],pts.at(-1)!])queue.push(...(matches.get(pointKey(p))??[]))
  }
 }
 for(const a of arcs)paths.push(line(a.points,highlight.has(a.id)?'#ffdd9e':a.color,highlight.has(a.id)?2.7:1.35))
 return {paths,stats:[progress(N*N,t)+' placed tiles','Seed '+p.seed,...(p.trace&&arcs.length?[highlight.size+' connected segments']:[])]}
}

