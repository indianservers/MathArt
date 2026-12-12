const textureSize=144
const spheres=new Map<string,HTMLCanvasElement>()
const surfaces:Record<string,number[][]>={
 Mercury:[[52,46,44],[171,155,141]],Venus:[[129,58,14],[255,227,151]],Earth:[[5,34,118],[44,160,243]],Mars:[[79,15,10],[250,133,70]],
 Jupiter:[[76,40,32],[252,216,174]],Saturn:[[113,82,47],[255,226,159]],Uranus:[[45,114,140],[168,249,238]],Neptune:[[17,28,104],[104,170,255]],
 Moon:[[42,43,51],[211,210,204]],Sun:[[188,44,4],[255,244,153]],'Blue star':[[25,82,192],[225,254,255]],
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function hash(x:number,y:number){const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)}
function noise(x:number,y:number){
 const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b)
 return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
function terrain(x:number,y:number){return .55*noise(x,y)+.29*noise(x*2.25+2,y*2.25)+.16*noise(x*5,y*5+17)}
const lunarCraters=[[-.37,-.22,.23],[.18,.29,.17],[-.13,.52,.12],[.43,-.29,.13],[-.51,.22,.09],[.08,-.42,.07],[.34,.01,.06],[.67,.17,.11]]
export function planetarySphere(name:string){
 const cached=spheres.get(name);if(cached)return cached
 const canvas=document.createElement('canvas');canvas.width=canvas.height=textureSize
 const ctx=canvas.getContext('2d')!,image=ctx.createImageData(textureSize,textureSize)
 const [dark,bright]=surfaces[name]??surfaces.Earth,star=name==='Sun'||name==='Blue star'
 for(let j=0;j<textureSize;j++)for(let i=0;i<textureSize;i++){
  const x=(i+.5)*2/textureSize-1,y=(j+.5)*2/textureSize-1,d=Math.hypot(x,y)
  if(d>=1)continue
  const z=Math.sqrt(1-d*d),u=Math.atan2(x,z),v=Math.asin(y),cloud=terrain(u*8+3,v*11+13)
  let land=terrain(u*5+7,v*6+4),lo=dark,hi=bright
  if(name==='Earth'){
   if(land>.49){lo=[18,74,44];hi=[193,168,106];land=(land-.48)*3}
   if(cloud>.61||Math.abs(y)>.87){lo=[126,165,218];hi=[248,251,255];land=cloud}
  }else if(name==='Moon'){
   land=.54+land*.31
   for(const [cx,cy,radius] of lunarCraters){
    const distance=Math.hypot(u-cx,v-cy)/radius
    if(distance<1.12)land+=distance<.82?-.22*(1-distance*.55):.17*(1-Math.abs(distance-.96)/.16)
   }
  }else if(['Venus','Jupiter','Saturn','Uranus','Neptune'].includes(name)){
   const bands=name==='Jupiter'?35:name==='Saturn'?48:19
   land=.54+.27*Math.sin(v*bands+cloud*(name==='Venus'?12:3))+.18*cloud
   if(name==='Jupiter'&&((u-.3)/.27)**2+((v-.27)/.12)**2<1){lo=[125,50,29];hi=[234,153,109]}
  }
  const light=star?.8+.23*z:Math.max(.15,.28+.73*Math.max(0,-x*.43-y*.46+z*.71))
  const rim=(1-z)**2*.5,ix=(j*textureSize+i)*4
  for(let k=0;k<3;k++)image.data[ix+k]=mix(lo[k],hi[k],land)*light+rim*bright[k]
  image.data[ix+3]=Math.min(255,(1-d)*textureSize*180)
 }
 ctx.putImageData(image,0,0);spheres.set(name,canvas);return canvas
}
export function paintPlanet(ctx:CanvasRenderingContext2D,name:string,x:number,y:number,r:number,glow=1){
 ctx.save()
 if(name==='Sun'||name==='Blue star'){
  const light=ctx.createRadialGradient(x,y,r*.35,x,y,r*(1.55+glow*.8))
  light.addColorStop(0,name==='Sun'?'#fff5be':'#bcf7ff');light.addColorStop(.47,name==='Sun'?'#ffae554d':'#56c9ff4d');light.addColorStop(1,'#ffad6200')
  ctx.fillStyle=light;ctx.beginPath();ctx.arc(x,y,r*(1.55+glow*.8),0,Math.PI*2);ctx.fill()
 }
 if(name==='Saturn'){
  ctx.save();ctx.translate(x,y);ctx.rotate(-.28)
  ctx.strokeStyle='#e9d7aa99';ctx.lineWidth=r*.24;ctx.beginPath();ctx.ellipse(0,0,r*1.62,r*.43,0,0,Math.PI*2);ctx.stroke()
  ctx.restore()
 }
 ctx.drawImage(planetarySphere(name),x-r,y-r,r*2,r*2)
 ctx.restore()
}
let sky:HTMLCanvasElement|undefined
export function paintPlanetarySky(ctx:CanvasRenderingContext2D,w:number,h:number){
 if(!sky){
  sky=document.createElement('canvas');sky.width=740;sky.height=420
  const s=sky.getContext('2d')!,data=s.createImageData(740,420)
  for(let y=0;y<420;y++)for(let x=0;x<740;x++){
   const u=x/740,v=y/420,band=v-(1.02-u*.86),dust=terrain(u*14,v*11),mist=Math.exp(-Math.pow(band/(.065+.09*dust),2))*dust**2
   const a=u-.84,b=v-.31,angle=Math.atan2(b*1.4,a),r=Math.hypot(a,b*1.4)
   const arms=(.5+.5*Math.cos(angle*2+Math.log(r+.012)*6))**5*Math.exp(-r*17)
   const k=(y*740+x)*4
   data.data[k]=4+mist*53+arms*84;data.data[k+1]=7+mist*52+arms*77;data.data[k+2]=27+mist*139+arms*128;data.data[k+3]=255
  }
  s.putImageData(data,0,0)
  for(let i=0;i<440;i++){
   const x=hash(i,12)*740,y=hash(i,39)*420,brightness=hash(i,51)
   s.fillStyle='rgba(190,214,255,'+(.13+.65*brightness)+')';s.fillRect(x,y,brightness>.96?1.55:.75,brightness>.96?1.55:.75)
   if(i%57===0){const g=s.createRadialGradient(x,y,0,x,y,9);g.addColorStop(0,'#ffead7');g.addColorStop(.24,'#9a8cff66');g.addColorStop(1,'#848aff00');s.fillStyle=g;s.fillRect(x-9,y-9,18,18)}
  }
 }
 ctx.drawImage(sky,0,0,w,h)
}
