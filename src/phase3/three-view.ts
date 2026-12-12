import {paintGeometryBackdrop} from './geometry-backdrop.ts'
import * as THREE from 'three'
import type {Display} from '../render.ts'
import type {Params} from '../registry.ts'
import {modelFor,centroid,isTubeTrace,meshContours,meshFaceCount,meshTrace,type MeshModel} from './mesh.ts'
import type {Vec3} from './chaos.ts'
import {rad} from '../phase2/primitives.ts'

function triangleIndices(model:MeshModel){
 const list:number[]=[]
 for(const face of model.faces)for(let i=1;i<face.length-1;i++)list.push(face[0],face[i],face[i+1])
 return list
}
const facesAndEdges=new WeakMap<MeshModel,{geometry:THREE.BufferGeometry;edge:THREE.BufferGeometry|null}>()
const activeModels:MeshModel[]=[]
function setup(model:MeshModel){
 const old=facesAndEdges.get(model);if(old)return old
 const g=new THREE.BufferGeometry(),points=model.vertices.length?model.vertices:model.lines?.flat()??[]
 g.setAttribute('position',new THREE.Float32BufferAttribute(model.vertices.flat(),3))
 if(model.faces.length){g.setIndex(triangleIndices(model));g.computeVertexNormals()}
 const c=centroid(points),r=Math.max(.01,...points.filter((_,i)=>i%18===0).map(v=>Math.hypot(v[0]-c[0],v[1]-c[1],v[2]-c[2])))
 const colors=points.map(v=>new THREE.Color().setHSL(.58+.2*v[2]/r+.09*v[0]/r,.92,.55+.07*Math.sin(v[1]/r*3)))
 if(model.vertices.length===colors.length)g.setAttribute('color',new THREE.Float32BufferAttribute(colors.flatMap(c=>[c.r,c.g,c.b]),3))
 const explicit=model.edges??(!model.faces.length?[]:undefined)
 const edge=explicit?.length?new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(explicit.flatMap(([a,b])=>[...model.vertices[a],...model.vertices[b]]),3)):null
 const value={geometry:g,edge}
 facesAndEdges.set(model,value);activeModels.push(model)
 if(activeModels.length>7){const old=activeModels.shift()!,data=facesAndEdges.get(old);data?.geometry.dispose();data?.edge?.dispose();facesAndEdges.delete(old)}
 return value
}
function makeRenderer(){
 try{
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping
  return renderer
 }catch{return null}
}
let renderer:THREE.WebGLRenderer|null|undefined
const theme=new THREE.Color(0x090b20)
export function drawThree(ctx:CanvasRenderingContext2D,w:number,h:number,id:number,p:Params,d:Display,t:number,options:{transparent?:boolean;background?:string}={}){
 if(renderer===undefined)renderer=makeRenderer()
 if(!renderer||renderer.getContext().isContextLost())return null
 const model=modelFor(id,p,t),mesh=setup(model),scene=new THREE.Scene(),solid=mesh.geometry
 const vertices=model.vertices.length?model.vertices:model.lines?.flat()??[]
 const min=new THREE.Vector3(Infinity,Infinity,Infinity),max=new THREE.Vector3(-Infinity,-Infinity,-Infinity)
 for(const v of vertices)for(let k=0;k<3;k++){min.setComponent(k,Math.min(min.getComponent(k),v[k]));max.setComponent(k,Math.max(max.getComponent(k),v[k]))}
 const center=vertices.length?min.clone().add(max).multiplyScalar(.5):new THREE.Vector3()
 const radius=vertices.length?Math.max(.4,min.distanceTo(max)*.47):1
 const view=d.scientific?6:p.material,tint=new THREE.Color().setHSL(p.color/360,.91,.63)
 const distance=radius*(p.projection?3.2:3.05),azimuth=(p.yaw+p.spin*(t-1))*rad,elev=p.pitch*rad
 const cam=p.projection?new THREE.OrthographicCamera(-radius*w/h,radius*w/h,radius,-radius,.01,distance*14):new THREE.PerspectiveCamera(36,w/h,.01,distance*14)
 cam.position.copy(center).addScaledVector(new THREE.Vector3(Math.cos(azimuth)*Math.cos(elev),Math.sin(azimuth)*Math.cos(elev),Math.sin(elev)),distance)
 cam.up.set(0,0,1);cam.lookAt(center);cam.rotateZ((p.roll??0)*rad);cam.zoom=d.zoom;cam.updateProjectionMatrix()
 cam.setViewOffset(w,h,-d.x*w,-d.y*h,w,h)
 const exportFrame=options.background!==undefined||options.transparent
 const maxRenderSize=Math.min(renderer.capabilities.maxTextureSize,exportFrame?4096:2300)
 const quality=Math.min(1,maxRenderSize/Math.max(w,h))
 const rw=Math.max(2,Math.round(w*quality)),rh=Math.max(2,Math.round(h*quality))
 if(renderer.domElement.width!==rw||renderer.domElement.height!==rh)renderer.setSize(rw,rh,false)
 renderer.setClearColor(d.scientific?0xf9f8ff:theme,0);renderer.toneMappingExposure=p.exposure*d.exposure
 scene.add(new THREE.HemisphereLight(0xdde5ff,0x574084,2))
 const light=new THREE.DirectionalLight(0xffdaed,3),rim=new THREE.PointLight(0x56bbff,11*radius**2,0,2),warm=new THREE.DirectionalLight(0xffb871,1.3)
 light.position.copy(center).add(new THREE.Vector3(radius,-radius,radius*2))
 rim.position.copy(center).add(new THREE.Vector3(-radius,radius,radius*1.35))
 warm.position.copy(center).add(new THREE.Vector3(0,-radius,-radius))
 scene.add(light,rim,warm)
 const temporary:({dispose:()=>void})[]=[]
 if(model.faces.length){
  const material=new THREE.MeshPhysicalMaterial({
   color:view===0||view===5||view===7?0xffffff:view===6?0x5a5787:tint,vertexColors:view===0||view===5||view===7,
   roughness:view===1?.24:view===6?.78:.35,metalness:view===1?.7:view===0?.34:.08,iridescence:view===0?1:0,
   iridescenceIOR:1.42,iridescenceThicknessRange:[100,465],clearcoat:view===0||view===1?.95:.24,
   emissive:view===2||view===4?tint:0x000000,emissiveIntensity:view===2?.75+d.glow*.55:view===4?.42:0,
   side:THREE.DoubleSide,wireframe:view===4||!!d.meshWireframe,transparent:view===3||!!d.meshTransparent||p.opacity<.99,opacity:p.opacity*(view===3||d.meshTransparent?.43:1),
   flatShading:id===72||id===73,
   depthWrite:view!==3&&!d.meshTransparent,
  })
  solid.setDrawRange(0,isTubeTrace(id)?6*meshFaceCount(id,model,t):Math.max(3,3*Math.floor((solid.index?.count??0)*t/3)))
  scene.add(new THREE.Mesh(solid,material));temporary.push(material)
 }
 if(mesh.edge){
  const material=new THREE.LineBasicMaterial({color:d.scientific?0x382759:0xa7d6ff,opacity:p.opacity,transparent:p.opacity<1})
  scene.add(new THREE.LineSegments(mesh.edge,material));temporary.push(material)
 }
 for(const [i,points] of (model.lines??[]).entries()){
  const c=new THREE.Color().setHSL((p.color+70+i*26)%360/360,.98,.74),visible=meshTrace(id,p,points,t,i)
  const geometry=new THREE.BufferGeometry().setFromPoints(visible.map(v=>new THREE.Vector3(...v))),material=new THREE.LineBasicMaterial({color:c})
  scene.add(new THREE.Line(geometry,material));temporary.push(material,geometry)
  const head=visible.at(-1)
  if((isTubeTrace(id)||visible.length>6)&&head){
   const geo=new THREE.SphereGeometry(radius*.022,10,7),mat=new THREE.MeshBasicMaterial({color:0xffe9aa}),ball=new THREE.Mesh(geo,mat)
   ball.position.set(...head);scene.add(ball);temporary.push(geo,mat)
  }
 }
 if(model.points||p.overlay===2){
  const material=new THREE.PointsMaterial({color:d.scientific?0x482e74:0xffb8ff,size:(p.dot??2)*radius*.024})
  scene.add(new THREE.Points(solid,material));temporary.push(material)
 }
 if(d.meshGrid??p.overlay===1){
  const helper=new THREE.GridHelper(radius*2.8,12,d.scientific?0x9f8fbc:0x6265a6,d.scientific?0xdad5ef:0x302961)
  helper.rotation.x=Math.PI/2;helper.position.z=vertices.length?min.z-radius*.06:-1
  const axes=new THREE.AxesHelper(radius*.65)
  scene.add(axes,helper);temporary.push(axes,helper)
 }
 if((p.overlay===3||d.meshNormals)&&solid.getAttribute('normal')){
  const positions=solid.getAttribute('position'),normals=solid.getAttribute('normal'),coords:number[]=[]
  for(let i=0;i<positions.count;i+=Math.max(1,Math.ceil(positions.count/400))){
   const v=new THREE.Vector3().fromBufferAttribute(positions,i),n=new THREE.Vector3().fromBufferAttribute(normals,i)
   coords.push(...v,...v.clone().addScaledVector(n,radius*.09))
  }
  const geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(coords,3)),mat=new THREE.LineBasicMaterial({color:0x7ef6ff})
  scene.add(new THREE.LineSegments(geo,mat));temporary.push(geo,mat)
 }
 if(d.meshContours&&model.faces.length){
  const contours=meshContours(model)
  const geo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(contours.flat(2),3))
  const mat=new THREE.LineBasicMaterial({color:0xffb7f0,depthTest:false,transparent:true,opacity:.85})
  const lines=new THREE.LineSegments(geo,mat);lines.renderOrder=2;scene.add(lines);temporary.push(geo,mat)
 }
 renderer.render(scene,cam)
 ctx.clearRect(0,0,w,h)
 if(!options.transparent){
  if(d.scientific||options.background){ctx.fillStyle=options.background??'#f9f8ff';ctx.fillRect(0,0,w,h)}
  else paintGeometryBackdrop(ctx,w,h)
 }
 ctx.drawImage(renderer.domElement,0,0,w,h)
 temporary.forEach(item=>item.dispose())
 return [model.message??model.faces.length.toLocaleString()+' faces','WebGL · '+(p.projection?'Orthographic':'Perspective'),d.scientific?'Scientific surface':'Procedural geometry']
}
export const hasTriangles=(model:MeshModel)=>model.faces.length>0
export function meshFile(model:MeshModel,format:string){
 const verts=model.vertices,index=triangleIndices(model)
 if(!verts.length||!verts.every(p=>p.every(Number.isFinite)))throw new Error('The model has no exportable vertices.')
 if(format==='obj'){
  const text=['# MATHVERSE procedural geometry',...verts.map(v=>'v '+v.join(' ')),...model.faces.map(f=>'f '+f.map(i=>i+1).join(' ')),...(model.edges??[]).map(([i,j])=>'l '+(i+1)+' '+(j+1))]
  return new Blob([text.join('\n')],{type:'text/plain'})
 }
 if(format==='stl'){
  if(!index.length)throw new Error('STL requires triangle faces.')
  const b=new ArrayBuffer(84+50*index.length/3),dv=new DataView(b)
  dv.setUint32(80,index.length/3,true)
  for(let i=0;i<index.length;i+=3){
   const a=new THREE.Vector3(...verts[index[i]]),c=new THREE.Vector3(...verts[index[i+1]]),d=new THREE.Vector3(...verts[index[i+2]])
   const n=c.clone().sub(a).cross(d.clone().sub(a)).normalize()
   ;[...n,...a,...c,...d].forEach((v,j)=>dv.setFloat32(84+i/3*50+j*4,v,true))
  }
  return new Blob([b],{type:'model/stl'})
 }
 const xyz=new Float32Array(verts.flat()),primitive=index.length?index:(model.edges??[]).flat(),indices=new Uint32Array(primitive),bytes=xyz.byteLength+indices.byteLength
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
 for(const vertex of verts)for(let i=0;i<3;i++){min[i]=Math.min(min[i],vertex[i]);max[i]=Math.max(max[i],vertex[i])}
 const binary=new Uint8Array(bytes);binary.set(new Uint8Array(xyz.buffer));binary.set(new Uint8Array(indices.buffer),xyz.byteLength)
 const mode=index.length?4:indices.length?1:0
 const gltf={
  asset:{version:'2.0',generator:'MATHVERSE'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
  meshes:[{primitives:[{attributes:{POSITION:0},...(indices.length?{indices:1}:{}),mode,material:0}]}],
  materials:[{name:'Mathematical surface',doubleSided:true,pbrMetallicRoughness:{baseColorFactor:[.43,.25,.92,1],metallicFactor:.22,roughnessFactor:.4}}],
  buffers:[{byteLength:bytes,uri:undefined as string|undefined}],
  bufferViews:[{buffer:0,byteOffset:0,byteLength:xyz.byteLength,target:34962},...(indices.length?[{buffer:0,byteOffset:xyz.byteLength,byteLength:indices.byteLength,target:34963}]:[])],
  accessors:[{bufferView:0,componentType:5126,count:verts.length,type:'VEC3',min,max},...(indices.length?[{bufferView:1,componentType:5125,count:indices.length,type:'SCALAR'}]:[])],
 }
 if(format==='gltf'){
  let str=''
  for(let i=0;i<binary.length;i+=24576)str+=String.fromCharCode(...binary.subarray(i,i+24576))
  gltf.buffers[0].uri='data:application/octet-stream;base64,'+btoa(str)
  return new Blob([JSON.stringify(gltf)],{type:'model/gltf+json'})
 }
 const json=new TextEncoder().encode(JSON.stringify(gltf)),padded=(json.length+3)&~3,all=new ArrayBuffer(28+padded+bytes),view=new DataView(all),out=new Uint8Array(all)
 view.setUint32(0,0x46546c67,true);view.setUint32(4,2,true);view.setUint32(8,out.length,true);view.setUint32(12,padded,true);view.setUint32(16,0x4e4f534a,true)
 out.fill(32,20,20+padded);out.set(json,20)
 view.setUint32(20+padded,bytes,true);view.setUint32(24+padded,0x004e4942,true);out.set(binary,28+padded)
 return new Blob([all],{type:'model/gltf-binary'})
}




