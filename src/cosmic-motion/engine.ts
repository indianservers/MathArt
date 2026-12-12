import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {makeFrame,type Frame,type Vec} from './physics.ts'
import {particleFragment,particleVertex} from './shaders.ts'
import {planets,sunGlowControl,type Display,type Params} from './data.ts'

export type Settings={index:number;params:Params;display:Display;artistic:boolean;selected:boolean[];view:number;quality:number;motion:boolean}
const bodyNames=new Set(['Sun','Moon',...planets])
const sunGlow=(params:Params)=>Math.min(100,Math.max(0,params.sunGlow??sunGlowControl.value))/100

export type Label={name:string;x:number;y:number;color:string}
export type Telemetry={fps:number;particles:number;labels:Label[];metrics:Frame['metrics'];mode:string}
export const duration=40
const capacity=1_000_000
const qualityCaps=[42000,125000,360000,capacity]
const random=(seed:number)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const colorString=(value:number)=>'#'+value.toString(16).padStart(6,'0')
const presets:Vec[]=[[10,15,26],[0,34,.01],[0,2.2,34],[14,15,25],[7,5,10],[4,3,7],[12,12,25],[17,11,24]]

function glowTexture(){
 const image=document.createElement('canvas')
 image.width=image.height=128
 const ctx=image.getContext('2d')!
 const g=ctx.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'#fff');g.addColorStop(.13,'#ffffffe0');g.addColorStop(.35,'#ffffff62');g.addColorStop(1,'#ffffff00')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 return new THREE.CanvasTexture(image)
}
// Illustrative radio appearance of Sagittarius A*, with an asymmetric bright ring.
function galacticShadow(){
 const image=document.createElement('canvas')
 const size=128
 image.width=image.height=size
 const ctx=image.getContext('2d')!
 const pixels=ctx.createImageData(size,size)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(x+.5)/size*2-1,dy=(y+.5)/size*2-1
  const radius=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)
  const bright=.64+.26*Math.cos(angle-.9)+.10*Math.cos(3*angle+.4)
  const ring=Math.exp(-(((radius-.53)/.11)**2))*bright
  const haze=Math.exp(-(((radius-.60)/.25)**2))*.18
  const offset=4*(y*size+x)
  pixels.data[offset]=255*ring+150*haze
  pixels.data[offset+1]=184*ring+58*haze
  pixels.data[offset+2]=93*ring+21*haze+8
  pixels.data[offset+3]=255*Math.max(radius<.54?1:0,Math.min(1,ring*2+haze))
 }
 ctx.putImageData(pixels,0,0)
 return image
}
const surfaceFiles:Record<string,string>={Mercury:'mercury.jpg',Venus:'venus_atmosphere.jpg',Earth:'earth_daymap.jpg',Mars:'mars.jpg',Jupiter:'jupiter.jpg',Saturn:'saturn.jpg',Uranus:'uranus.jpg',Neptune:'neptune.jpg',Moon:'moon.jpg',Sun:'sun.jpg'}
function particleGroup(size:number,kind:number,seed:number){
 const randomValue=random(seed),buffer=new Float32Array(size*3)
 for(let i=0;i<size;i++){
  buffer[3*i]=randomValue()*10000
  buffer[3*i+1]=randomValue()
  buffer[3*i+2]=randomValue()
 }
 const geometry=new THREE.BufferGeometry()
 geometry.setAttribute('position',new THREE.BufferAttribute(buffer,3))
 const uniforms={kind:{value:kind},clock:{value:0},pointScale:{value:1},wind:{value:440},rotation:{value:1},burst:{value:0},lens:{value:0},planet:{value:2},field:{value:1}}
 const material=new THREE.ShaderMaterial({vertexShader:particleVertex,fragmentShader:particleFragment,uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})
 const points=new THREE.Points(geometry,material)
 points.frustumCulled=false
 return {geometry,material,points,uniforms}
}

export function createEngine(canvas:HTMLCanvasElement,invalidate:()=>void){
 let renderer:THREE.WebGLRenderer
 try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})}
 catch{return createFallback(canvas)}
 renderer.setClearColor(0x030615)
 renderer.toneMapping=THREE.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.1
 const scene=new THREE.Scene()
 const camera=new THREE.PerspectiveCamera(46,1,.1,185)
 const ortho=new THREE.OrthographicCamera(-18,18,12,-12,.1,185)
 const controls=new OrbitControls(camera,canvas)
 controls.addEventListener('change',invalidate)
 controls.enableDamping=true;controls.enablePan=true;controls.minDistance=3;controls.maxDistance=90
 camera.position.set(...presets[0]);controls.update()
 const renderPass=new RenderPass(scene,camera)
 const bloom=new UnrealBloomPass(new THREE.Vector2(320,240),.84,.54,.42)
 const output=new OutputPass()
 const composer=new EffectComposer(renderer)
 composer.addPass(renderPass);composer.addPass(bloom);composer.addPass(output)
 const galaxy=particleGroup(capacity,0,8944),stars=particleGroup(17000,1,37)
 const wind=particleGroup(210000,2,631),lens=particleGroup(72000,3,515)
 scene.add(galaxy.points,stars.points,wind.points,lens.points)
 const grid=new THREE.GridHelper(36,24,0x52649c,0x28375d)
 grid.position.y=-.08
 scene.add(grid)
 scene.add(new THREE.AmbientLight(0x819ace,1.15))
 const light=new THREE.PointLight(0xfff0df,3,0,0)
 light.position.set(-3,6,2);scene.add(light)
 const linePositions=new Float32Array(3*62000),lineColors=new Float32Array(3*62000)
 const lineGeo=new THREE.BufferGeometry()
 for(const [name,buffer] of [['position',linePositions],['color',lineColors]] as const)lineGeo.setAttribute(name,new THREE.BufferAttribute(buffer,3).setUsage(THREE.DynamicDrawUsage))
 const lineMat=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false})
 const curves=new THREE.LineSegments(lineGeo,lineMat)
 curves.frustumCulled=false;scene.add(curves)
 const ribbonData=new Float32Array(18*160*18)
 const ribbonGeometry=new THREE.BufferGeometry()
 const ribbonPositions=new THREE.BufferAttribute(ribbonData,3).setUsage(THREE.DynamicDrawUsage)
 ribbonGeometry.setAttribute('position',ribbonPositions)
 const ribbonMaterial=new THREE.MeshBasicMaterial({color:0x628aff,side:THREE.DoubleSide,opacity:.025,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false})
 const ribbon=new THREE.Mesh(ribbonGeometry,ribbonMaterial)
 ribbon.frustumCulled=false;scene.add(ribbon)
 const sphere=new THREE.SphereGeometry(1,48,32),glowMap=glowTexture()
 const loader=new THREE.TextureLoader(),maps=new Map<string,THREE.Texture>()
 function texture(file:string){
  const cached=maps.get(file)
  if(cached)return cached
  const map=loader.load('/cosmic-textures/'+file,invalidate,undefined,invalidate)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  maps.set(file,map)
  return map
 }
 const saturnGeometry=new THREE.RingGeometry(1.24,2.27,112,4)
 const ringPositions=saturnGeometry.getAttribute('position'),ringUV=saturnGeometry.getAttribute('uv')
 for(let i=0;i<ringPositions.count;i++)ringUV.setXY(i,(Math.hypot(ringPositions.getX(i),ringPositions.getY(i))-1.24)/1.03,.5)
 const saturnRing=new THREE.Mesh(saturnGeometry,new THREE.MeshBasicMaterial({map:texture('saturn_ring_alpha.png'),side:THREE.DoubleSide,transparent:true,depthWrite:false}))
 saturnRing.rotation.set(-Math.PI/2+.46,.15,0)
 scene.add(saturnRing)
 const markerMaterial=new THREE.MeshBasicMaterial()
 const markers=new THREE.InstancedMesh(sphere,markerMaterial,128)
 markers.frustumCulled=false;scene.add(markers)
 const markerTransform=new THREE.Object3D()
 const shadowMap=new THREE.CanvasTexture(galacticShadow())
 shadowMap.colorSpace=THREE.SRGBColorSpace
 const galacticCore=new THREE.Sprite(new THREE.SpriteMaterial({map:shadowMap,transparent:true,depthWrite:false,toneMapped:false}))
 galacticCore.scale.setScalar(.95)
 galacticCore.renderOrder=10
 scene.add(galacticCore)
 const ringGeometry=new THREE.TorusGeometry(1,.023,8,126),ringMaterial=new THREE.MeshBasicMaterial({color:0xffbb69})
 const halo=new THREE.Mesh(ringGeometry,ringMaterial)
 halo.rotation.x=Math.PI/2;scene.add(halo)
 const pool:Array<{mesh:THREE.Mesh<THREE.SphereGeometry,THREE.MeshStandardMaterial>;glow:THREE.Sprite}>=[]
 const tint=new THREE.Color(),screen=new THREE.Vector3(),destination=new THREE.Vector3(),target=new THREE.Vector3()
 const gridMaterials=Array.isArray(grid.material)?grid.material:[grid.material]
 let width=0,height=0,previousDpr=0,view=-1,index=-1,slow=0,fast=0,budget=1,previousQuality=-1,savedRibbon=''
 function draw(time:number,s:Settings,fps:number):Telemetry{
  const f=makeFrame(s.index,time,s.params,s.display,s.artistic,s.selected)
  const focusIndex=s.index<=1?(s.params.focus??0):0
  const galacticClose=s.index===1&&s.view===6
  const close=!galacticClose&&focusIndex>=2?f.bodies.find(b=>b.label===planets[focusIndex-2]):undefined
  const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight)
  const quality=s.quality
  if(quality!==previousQuality){budget=1;fast=slow=0;previousQuality=quality}
  if(s.motion&&fps>0){
   slow=fps<35?slow+1:0;fast=fps>54?fast+1:0
   if(slow>=36){budget=Math.max(.4,budget-.15);slow=0}
   if(fast>=160){budget=Math.min(1,budget+.1);fast=0}
  }
  const dpr=Math.min(window.devicePixelRatio||1,[.85,1,1.35,1.75][quality])*Math.max(.67,Math.sqrt(budget))
  if(w!==width||h!==height||dpr!==previousDpr){
   width=w;height=h;previousDpr=dpr
   renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
   composer.setPixelRatio(dpr);composer.setSize(w,h)
   camera.aspect=w/h;camera.updateProjectionMatrix()
   const half=Math.max(11,16/(w/h))
   ortho.left=-half*w/h;ortho.right=half*w/h;ortho.top=half;ortho.bottom=-half;ortho.updateProjectionMatrix()
  }
  if(s.view!==view||s.index!==index){
   view=s.view;index=s.index
   const zoom=[1,1,.86,.95,.75,.65,.72,1][index]
   controls.target.set(index===5?2.7:0,0,0)
   const direction:Vec=index===1&&view===0?[5,27,29]:presets[view]
   camera.position.set(...direction).multiplyScalar(zoom).add(controls.target)
   controls.update()
  }
  controls.enabled=!close&&(view===3||view===0)
  let active:THREE.Camera=camera
  const inner=!galacticClose&&focusIndex===1
  camera.zoom=inner?8:1;camera.updateProjectionMatrix()
  if(galacticClose||close||inner||view===1||view===2){
   const centre:Vec=close?.at??(inner?f.sun:[0,0,0])
   target.set(...centre)
   const direction:Vec=close?[8,5,13]:presets[view]
   ortho.position.set(...direction).add(target);ortho.lookAt(target)
   ortho.zoom=galacticClose?16:close?Math.max(11,16/(w/h))/(close.radius*2.9):inner?8:1
   ortho.updateProjectionMatrix();active=ortho
  }else if(view>=4){
   const focus=view===4?f.sun:view===5?f.earth:[0,0,0] as Vec
   target.set(...focus)
   const angle=time*Math.PI*2
   const path:Vec=view===7?[Math.cos(angle)*26,10+Math.sin(angle*.8)*6,Math.sin(angle)*28]:presets[view]
   destination.copy(target).add(new THREE.Vector3(...path))
   camera.position.lerp(destination,s.motion?.07:1)
   controls.target.lerp(target,s.motion?.1:1)
   camera.lookAt(controls.target)
  }else controls.update()
  active.updateMatrixWorld();renderPass.camera=active
  const galaxyCount=f.galaxy?Math.round(10000+(qualityCaps[quality]-10000)*(s.params.density??55)*budget/100):0
  const windy=s.index===3&&s.display.galaxy?Math.round(10000+Math.min(200000,qualityCaps[quality])*(s.params.density??50)*budget/100):0
  const lensCount=s.index===4&&s.display.galaxy?Math.min(72000,qualityCaps[quality]):0
  const starCount=s.display.stars?17000:0
  const fields=[[galaxy,galaxyCount],[stars,starCount],[wind,windy],[lens,lensCount]] as const
  galaxy.points.position.set(...(f.galaxyCenter??[0,0,0]))
  for(const [field,count] of fields){
   field.geometry.setDrawRange(0,count);field.points.visible=count>0
   const u=field.uniforms
   u.clock.value=time;u.pointScale.value=dpr*(w<650?.88:1.12)
   u.wind.value=s.params.wind??440;u.rotation.value=s.params.rotation??1;u.burst.value=s.params.cme??0;u.lens.value=f.lens
   u.planet.value=s.params.planet??2;u.field.value=s.params.field??1
  }
  grid.visible=s.display.grid&&!close&&!galacticClose
  curves.visible=!close&&!galacticClose
  bloom.enabled=quality>0
  bloom.strength=.77*(s.index===4&&!s.artistic?.5:1)
  const glowStrength=sunGlow(s.params)
  ribbon.visible=!!f.ribbon&&!close&&!galacticClose
  if(f.ribbon){
   const key=[s.artistic,s.params.amp,s.params.period,s.params.time,s.params.scale,s.params.galactic].join(',')
   if(key!==savedRibbon){
    savedRibbon=key
    let offset=0
    for(let i=1;i<f.ribbon.length;i++)for(let j=1;j<f.ribbon[i].length;j++){
     const a=f.ribbon[i-1][j-1],b=f.ribbon[i][j-1],c=f.ribbon[i][j],d=f.ribbon[i-1][j]
     for(const vertex of [a,b,c,a,c,d]){ribbonData.set(vertex,offset);offset+=3}
    }
    ribbonPositions.needsUpdate=true;ribbonGeometry.setDrawRange(0,offset/3)
   }
  }
  let k=0
  for(const trace of f.lines){
   tint.setHex(trace.color).multiplyScalar(trace.opacity)
   for(let i=1;i<trace.points.length&&k+6<=linePositions.length;i++){
    for(const p of [trace.points[i-1],trace.points[i]]){
     linePositions[k]=p[0];linePositions[k+1]=p[1];linePositions[k+2]=p[2]
     lineColors[k]=tint.r;lineColors[k+1]=tint.g;lineColors[k+2]=tint.b;k+=3
    }
   }
  }
  for(const key of ['position','color']){
   const attr=lineGeo.getAttribute(key) as THREE.BufferAttribute
   attr.clearUpdateRanges();attr.addUpdateRange(0,k);attr.needsUpdate=true
  }
  lineGeo.setDrawRange(0,k/3)
  const labels:Label[]=[]
  let hole:Vec|undefined,markerCount=0
  saturnRing.visible=false
  const lighting:Vec=s.index<=1?f.sun:[-3,6,2]
  light.position.set(...lighting)
  f.bodies.forEach((b,i)=>{
   if(!pool[i]){
    const mesh=new THREE.Mesh(sphere,new THREE.MeshStandardMaterial({roughness:.77}))
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}))
    pool.push({mesh,glow});scene.add(mesh,glow)
   }
   const {mesh,glow}=pool[i],m=mesh.material
   mesh.visible=b.kind!=='marker'&&(s.index!==1||b.kind!=='hole')
   mesh.position.set(...b.at);mesh.scale.setScalar(b.radius)
   if(b.kind==='marker'&&markerCount<128){
    markerTransform.position.set(...b.at);markerTransform.scale.setScalar(b.radius);markerTransform.updateMatrix()
    markers.setMatrixAt(markerCount,markerTransform.matrix);markers.setColorAt(markerCount++,tint.setHex(b.color))
   }
   mesh.rotation.y=b.rotation??0
   const file=surfaceFiles[b.label]
   const map=file?texture(file):null
   m.color.setHex(map?0xffffff:b.color);m.emissive.setHex(b.kind==='sun'?(map?0xffffff:b.color):0)
   m.emissiveIntensity=b.kind==='sun'?(map?.35+.85*glowStrength:.5+2.2*glowStrength):0
   if(m.map!==map){m.map=map;m.emissiveMap=b.kind==='sun'?map:null;m.needsUpdate=true}
   if(b.label==='Saturn'){
    saturnRing.visible=true;saturnRing.position.copy(mesh.position);saturnRing.scale.setScalar(b.radius)
   }
   glow.visible=b.kind==='marker'||(b.kind==='sun'&&glowStrength>0)
   glow.material.color.setHex(b.color);glow.material.opacity=b.kind==='sun'?.9*glowStrength:.3
   glow.position.copy(mesh.position);glow.scale.setScalar(b.radius*7)
   if(b.kind==='hole')hole=b.at
   if(s.display.labels&&bodyNames.has(b.label)&&(!close||b===close)){
    screen.copy(mesh.position).project(active)
    if(screen.z>0&&screen.z<1&&Math.abs(screen.x)<.95&&Math.abs(screen.y)<.9)labels.push({
     name:b.label,x:(screen.x*.5+.5)*100,y:(.5-screen.y*.5)*100,color:colorString(b.color),
    })
   }
  })
  markers.count=markerCount;markers.instanceMatrix.needsUpdate=true
  if(markers.instanceColor)markers.instanceColor.needsUpdate=true
  for(let i=f.bodies.length;i<pool.length;i++){pool[i].mesh.visible=false;pool[i].glow.visible=false}
  halo.visible=Boolean(hole)&&s.index!==1
  if(hole){halo.position.set(...hole);halo.rotation.set(Math.PI/2+.24,0,.52);halo.scale.setScalar(s.index===4?1.07:.89)}
  galacticCore.visible=s.index===1&&hole!==undefined
  if(galacticCore.visible&&hole)galacticCore.position.set(...hole)
  composer.render()
  return {fps,particles:galaxyCount+windy+lensCount+starCount,labels,metrics:f.metrics,mode:'WebGL'}
 }
 return {
  canvas,draw,
  dispose(){
   controls.dispose()
   for(const f of [galaxy,stars,wind,lens]){f.geometry.dispose();f.material.dispose()}
   for(const {mesh,glow} of pool){mesh.material.dispose();glow.material.dispose()}
   grid.geometry.dispose();gridMaterials.forEach(m=>m.dispose())
   sphere.dispose();lineGeo.dispose();lineMat.dispose();glowMap.dispose()
   saturnGeometry.dispose();saturnRing.material.dispose();maps.forEach(map=>map.dispose())
   markers.dispose();markerMaterial.dispose();ribbonGeometry.dispose();ribbonMaterial.dispose()
   ringGeometry.dispose();ringMaterial.dispose();galacticCore.material.dispose();shadowMap.dispose()
   bloom.dispose();output.dispose();composer.dispose();renderer.dispose()
  },
 }
}

function createFallback(canvas:HTMLCanvasElement){
 const ctx=canvas.getContext('2d')
 const shadow=galacticShadow()
 return {
  canvas,draw(time:number,s:Settings,fps:number):Telemetry{
   const w=Math.max(2,canvas.clientWidth),h=Math.max(2,canvas.clientHeight)
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   const f=makeFrame(s.index,time,s.params,s.display,s.artistic,s.selected),labels:Label[]=[]
   if(ctx){
    ctx.fillStyle='#030615';ctx.fillRect(0,0,w,h)
    const galacticClose=s.index===1&&s.view===6
    const scale=Math.min(w/40,h/28)*(galacticClose?16:1)
    const angle=s.view===3||s.view===7?time*1.7:.25
    const project=([x,y,z]:Vec)=>[w/2+scale*(x*Math.cos(angle)+z*Math.sin(angle)),h/2-scale*(s.view===1?z:y-z*.42)]
    if(s.display.stars){const rng=random(773);for(let i=0;i<460;i++){ctx.fillStyle='rgba(150,176,255,'+(rng()*.64)+')';ctx.fillRect(rng()*w,rng()*h,1,1)}}
    if(f.galaxy){
     const rng=random(321)
     for(let i=0;i<8800;i++){
      const u=rng(),v=rng(),w=rng(),arm=Math.floor(v*4)
      const r=4.4+15.6*u**1.35,a=arm*Math.PI/2+3.65*Math.log(r/4.4)+(w-.5)*.4
      const bar=(u*2-1)*4.65
      const at:Vec=v>.9
       ?[20*Math.sqrt(u)*Math.cos(w*Math.PI*2),0,20*Math.sqrt(u)*Math.sin(w*Math.PI*2)]
       :v>.76?[bar,0,(w-.5)*(2-Math.abs(bar)*.33)]:[r*Math.cos(a),0,r*Math.sin(a)]
      const [x,y]=project(at)
      ctx.fillStyle=v>.9?'#c5bdab22':v>.76?'#ffd6a76a':arm%2?'#b2c8ed30':'#a5c7f85c'
      ctx.fillRect(x,y,1,1)
     }
    }
    if(!galacticClose)for(const line of f.lines){
     ctx.strokeStyle=colorString(line.color);ctx.globalAlpha=line.opacity;ctx.lineWidth=1
     ctx.beginPath();line.points.forEach((p,i)=>{const [x,y]=project(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.stroke()
    }
    ctx.globalAlpha=1
    const glowStrength=sunGlow(s.params)
    for(const b of f.bodies){
     const [x,y]=project(b.at),color=colorString(b.color),r=Math.max(2,b.radius*scale)
     if(s.index===1&&b.kind==='hole'){
      const size=Math.max(11,.95*scale)
      ctx.drawImage(shadow,x-size/2,y-size/2,size,size)
      continue
     }
     ctx.shadowColor=color;ctx.shadowBlur=b.kind==='sun'?30*glowStrength:4
     ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0
     if(s.display.labels&&bodyNames.has(b.label))labels.push({name:b.label,x:x/w*100,y:y/h*100,color})
    }
   }
   return {fps,particles:(f.galaxy?8800:0)+(s.display.stars?460:0),labels,metrics:f.metrics,mode:'Canvas fallback'}
  },dispose() {},
 }
}
