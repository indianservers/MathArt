import * as THREE from 'three'
import type {Params} from '../registry.ts'
import type {Display} from '../render.ts'
import {shellPoint,vogel} from './nature.ts'
import {rad,TAU} from './primitives.ts'

function makeRenderer(){
 try{
  const canvas=document.createElement('canvas'),context=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!context)return null
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  renderer.setClearColor(0,0);renderer.setPixelRatio(1)
  renderer.toneMapping=THREE.ACESFilmicToneMapping
  return renderer
 }catch{return null}
}
let renderer:THREE.WebGLRenderer|null|undefined
let cached:{key:string;model:THREE.Group}|undefined
export const hasNatureDepth=(id:number,p:Params,d:Display)=>id===34&&d.natureMode==='3d'||id===35&&p.mode!==2||id===38
function free(model:THREE.Group){
 const geometry=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>()
 model.traverse(object=>{
  if(object instanceof THREE.Mesh||object instanceof THREE.Line){
   geometry.add(object.geometry)
   const material=object.material
   if(Array.isArray(material))material.forEach(item=>materials.add(item))
   else materials.add(material)
   if(object instanceof THREE.InstancedMesh)object.dispose()
  }
 })
 geometry.forEach(item=>item.dispose());materials.forEach(item=>item.dispose())
}
export function disposeNatureDepth(){
 if(cached){free(cached.model);cached=undefined}
 if(renderer){renderer.dispose();renderer=undefined}
}
const world=([x,y,z]:[number,number,number])=>new THREE.Vector3(x,z,-y)
function shellSurface(p:Params,end:number,cut:boolean){
 const uCount=Math.max(2,Math.ceil(130*end/(p.turns*TAU))),sides=40
 const range=cut?TAU*.72:TAU,vertices=[],indices=[],colors=[]
 const color=new THREE.Color()
 for(let i=0;i<=uCount;i++)for(let j=0;j<=sides;j++){
  const u=i/uCount*end,v=j/sides*range+.55
  const vtx=world(shellPoint(p,u,v))
  vertices.push(vtx.x,vtx.y,vtx.z)
  color.setHSL(.11+.56*(.5+.5*Math.sin(v+u*.49)),.54,.53+.2*Math.cos(v-u*.85))
  colors.push(color.r,color.g,color.b)
  if(i&&j){
   const a=i*(sides+1)+j
   indices.push(a,a-1,a-sides-2,a,a-sides-2,a-sides-1)
  }
 }
 const geometry=new THREE.BufferGeometry()
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 return geometry
}
function build(id:number,p:Params,d:Display,t:number,colors:string[]){
 const model=new THREE.Group(),scientific=d.scientific
 if(id===38){
  const end=p.turns*TAU*t,cut=p.mode===2||d.natureMode==='nature'
  const glass=d.natureTransparent??false
  const material=new THREE.MeshPhysicalMaterial({
   color:scientific?'#56728a':d.palette==='Botanical'||d.palette==='Aurora'?'#fff4dd':colors[2],vertexColors:!scientific,side:THREE.DoubleSide,
   metalness:.25,roughness:.31,clearcoat:.79,iridescence:scientific?0:.76,
   transparent:glass||d.opacity<.99,opacity:d.opacity*(glass?.35:1),depthWrite:!glass,wireframe:p.mode===1,
  })
  if(end>0)model.add(new THREE.Mesh(shellSurface(p,end,cut),material))
  else material.dispose()
  if(cut||glass){
   const chamber=new THREE.MeshStandardMaterial({color:'#d9af83',side:THREE.DoubleSide,metalness:.35,roughness:.48,transparent:true,opacity:d.opacity*.83})
   const rings=new THREE.LineBasicMaterial({color:scientific?'#30485a':'#ffe3a3',transparent:true,opacity:d.opacity*.8})
   const count=Math.max(1,Math.ceil(end/.56))
   for(let i=0;i<=count;i++){
    const u=i/count*end,points=Array.from({length:49},(_,j)=>world(shellPoint(p,u,TAU*j/48)))
    if(i===count&&p.mode!==2){model.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),rings));continue}
    const center=points.reduce((sum,pt)=>sum.add(pt),new THREE.Vector3()).divideScalar(points.length)
    const vertices=[...center.toArray(),...points.flatMap(point=>point.toArray())]
    const indices=Array.from({length:48},(_,j)=>[0,j+1,j+2]).flat()
    const geometry=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
    geometry.setIndex(indices);geometry.computeVertexNormals()
    model.add(new THREE.Mesh(geometry,chamber))
    model.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),rings))
   }
  }
  return model
 }
 const total=Math.round(p.count),count=Math.floor(total*t),sunflower=id===34
 const shape=sunflower?new THREE.SphereGeometry(1,10,8):new THREE.SphereGeometry(1,14,10)
 if(!sunflower){
  const vertices=shape.attributes.position
  for(let i=0;i<vertices.count;i++){
   const y=vertices.getY(i),width=1-.35*y
   vertices.setXYZ(i,vertices.getX(i)*width+.36*y*y,y,vertices.getZ(i)*width)
  }
  shape.computeVertexNormals()
  if(count){
   const growth=count/total
   const profile=Array.from({length:49},(_,i)=>{
    const f=i*growth/48
    return new THREE.Vector2(p.radius*.9*Math.sin(Math.PI*f)**p.taper,(f-.5)*p.height)
   })
   const core=new THREE.LatheGeometry(profile,42)
   model.add(new THREE.Mesh(core,new THREE.MeshStandardMaterial({
    color:scientific?'#7e93a3':'#44251a',roughness:.8,wireframe:p.mode===1,
    transparent:d.opacity<.99,opacity:d.opacity,
   })))
  }
 }
 const finish=new THREE.MeshPhysicalMaterial({
  roughness:sunflower?.47:.38,metalness:sunflower?.12:.29,clearcoat:.66,
  wireframe:!sunflower&&p.mode===1,transparent:d.opacity<.99,opacity:d.opacity,
 })
 const mesh=new THREE.InstancedMesh(shape,finish,count)
 const pose=new THREE.Object3D(),color=new THREE.Color()
 const family=sunflower?[0,13,21,34][p.family]:[0,8,13,21][p.family]
 const opposing=sunflower?(family===13?21:family===21?34:55):(family===8?13:family===13?21:34)
 const positions:THREE.Vector3[]=[]
 for(let i=0;i<count;i++){
  const f=(i+.65)/(total+1.3),a=i*(p.angle*rad)+(sunflower?p.rot*rad:0)
  if(sunflower){
   const [x,y]=vogel(i,p.angle,p.spacing/Math.sqrt(total)),z=.24*p.spacing*(1-f**1.5)
   pose.position.copy(world([x*Math.cos(p.rot*rad)-y*Math.sin(p.rot*rad),x*Math.sin(p.rot*rad)+y*Math.cos(p.rot*rad),z]))
   const size=p.spacing/Math.sqrt(total)*(.38+.12*f)*p.dot
   pose.rotation.set(.25*Math.sin(a),a,.28*Math.cos(a))
   pose.scale.set(size*.65,size*.57,size*1.32)
   const hue=p.color===1?.09+.13*(a/TAU%1):p.color===2?.19-.12*Math.sqrt(f):.2-.13*f
   color.setHSL(hue,.74,.44+.08*Math.sin(i*2.8))
  }else{
   const r=p.radius*Math.sin(Math.PI*f)**p.taper,size=p.size*(.42+.58*Math.sin(Math.PI*f))
   pose.position.copy(world([r*Math.cos(a),r*Math.sin(a),(f-.5)*p.height]))
   pose.rotation.set(0,a,0)
   pose.rotateZ(-.53);pose.scale.set(size*.38,size*1.38,size*1.07)
   color.setHSL(.065+.062*f,.52,.24+.17*Math.sin(Math.PI*f)+.047*Math.sin(i*3.6))
  }
  positions.push(pose.position.clone())
  if(scientific)color.set('#55768d')
  else if(d.palette!=='Botanical'&&d.palette!=='Aurora')color.set(colors[i%colors.length]).multiplyScalar(.78)
  pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,color)
 }
 model.add(mesh)
 if(family)for(const [stride,color] of [[family,'#5efab8'],[opposing,'#ffca70']] as const){
  const material=new THREE.LineBasicMaterial({color,transparent:true,opacity:.62})
  for(let i=0;i<stride&&i+stride<count;i++){
   const points=positions.filter((_,j)=>j%stride===i)
   model.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),material))
  }
  if(count<=stride)material.dispose()
 }
 return model
}
export function paintNatureDepth(ctx:CanvasRenderingContext2D,w:number,h:number,id:number,p:Params,d:Display,t:number,colors:string[]){
 if(w<2||h<2)return false
 if(renderer===undefined)renderer=makeRenderer()
 if(!renderer||renderer.getContext().isContextLost())return false
 const {yaw,pitch,...shape}=p
 const key=JSON.stringify([id,shape,Math.round(t*1000),d.natureMode,d.natureTransparent,d.opacity,d.scientific,d.palette,colors])
 if(cached?.key!==key){
  if(cached)free(cached.model)
  cached={key,model:build(id,p,d,t,colors)}
 }
 const scene=new THREE.Scene()
 const half=id===34?p.spacing*1.19:id===35?Math.max(p.height*.68,(p.radius+p.size)*1.23):Math.max(p.radius*1.54,p.rise*1.4+p.radius*.65)
 const aspect=w/h,view=half/(d.zoom*Math.min(aspect,1))
 const camera=d.naturePerspective?new THREE.PerspectiveCamera(37,aspect,.02,half*25):new THREE.OrthographicCamera(-view*aspect,view*aspect,view,-view,.02,half*25)
 const angle=(yaw??23)*rad,elevation=(pitch??42)*rad,distance=d.naturePerspective?view/Math.tan(18.5*rad):half*5
 camera.position.copy(world([distance*Math.sin(angle)*Math.cos(elevation),-distance*Math.cos(angle)*Math.cos(elevation),distance*Math.sin(elevation)]))
 camera.lookAt(0,0,0)
 const light=d.natureLight??1
 const keyLight=new THREE.DirectionalLight('#fff0cd',2.6*light),rim=new THREE.DirectionalLight('#7aafff',2.5*light)
 keyLight.position.set(-3,5,4);rim.position.set(3,1,-4)
 scene.add(cached.model,keyLight,rim,new THREE.HemisphereLight('#d3f2ff','#522a29',1.22*light))
 const grid=d.grid?new THREE.GridHelper(half*2.6,16,'#a3a8c9','#8194b0'):undefined
 if(grid){
  grid.position.y=id===34?-.08:-half*.74
  grid.material.transparent=true;grid.material.opacity=d.natureGrid??.26
  scene.add(grid)
 }
 const ratio=Math.min(1,1440/Math.max(w,h))
 renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false)
 renderer.render(scene,camera)
 grid?.dispose()
 ctx.drawImage(renderer.domElement,d.x*w,d.y*h,w,h)
 return true
}
