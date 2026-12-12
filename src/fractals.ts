import type {Display} from './render.ts'
import type {Params} from './registry.ts'
export const locations=[[-.52,0,3.35],[-.747,.101,.18],[.28,0,.22],[-1.75,0,.075],[-.74364389,.13182590,.007],[-1.251,.035,.08]]
const sources = {
 vertex:'attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}',
 fragment:`
 precision highp float;
 uniform vec2 size, center, constantC;
 uniform vec4 settings;
 uniform vec3 colors[4];
 uniform vec3 camera;
 uniform float exposure, glow;
 uniform bool scientific, julia, bulb, smoothColor;
 float de(vec3 c) {
   vec3 z=c; float dr=1., r=0., power=settings.z;
   for(int i=0;i<=18;i++){
     r=length(z);
     if(r>4.||float(i)>=settings.y)break;
     float theta=(r==0.?0.:acos(clamp(z.z/r,-1.,1.)))*power;
     float phi=(dot(z.xy,z.xy)==0.?0.:atan(z.y,z.x))*power;
     dr=power*pow(r,power-1.)*dr+1.;
     z=pow(r,power)*vec3(sin(theta)*cos(phi),sin(theta)*sin(phi),cos(theta))+c;
   }
   return .5*log(max(r,.00001))*r/dr;
 }
 vec3 ramp(float x){
   float s=fract(x)*4.;
   if(s<1.)return mix(colors[0],colors[1],s);
   if(s<2.)return mix(colors[1],colors[2],s-1.);
   if(s<3.)return mix(colors[2],colors[3],s-2.);
   return mix(colors[3],colors[0],s-3.);
 }
 void main(){
   vec2 q=(gl_FragCoord.xy-.5*size)/size.y;
   vec3 bg=scientific?vec3(.984,.977,1.):vec3(.035,.025,.105);
   if(bulb){
     float yaw=camera.x, pitch=camera.y;
     vec3 eye=4.2*vec3(cos(pitch)*cos(yaw),sin(pitch),cos(pitch)*sin(yaw));
     vec3 f=normalize(-eye),r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
     vec3 ray=normalize(f+(q.x+center.x)*settings.x*r+(q.y+center.y)*settings.x*u);
     float dist=0.; vec3 p=eye; bool hit=false;
     for(int j=0;j<105;j++){
       if(float(j)>settings.w||dist>7.5)break;
       p=eye+ray*dist;float d=de(p);
       if(d<.0015){hit=true;break;}
       dist+=max(.001,d*.75);
     }
     if(!hit){float halo=exp(-8.*dot(q,q));gl_FragColor=vec4(bg+(scientific?vec3(0.):vec3(.055,.035,.122)*halo*glow),1.);return;}
     vec2 e=vec2(.003,0);
     vec3 norm=normalize(vec3(de(p+e.xyy)-de(p-e.xyy),de(p+e.yxy)-de(p-e.yxy),de(p+e.yyx)-de(p-e.yyx)));
     float lig=.25+.6*max(0.,dot(norm,normalize(vec3(-.4,.8,.6))))+.36*pow(1.-max(0.,dot(norm,-ray)),2.);
     vec3 col=ramp(length(p)*1.15+p.y*.29);
     float edge=pow(1.-max(0.,dot(norm,-ray)),3.);
     gl_FragColor=vec4(mix(bg,col*lig*camera.z*exposure+(scientific?vec3(0.):.22*glow*edge*col),.95),1.);return;
   }
   vec2 z=julia?q*settings.x+center:vec2(0.), c=julia?constantC:q*settings.x+center;
   float n=0., m=dot(z,z), trap=1.;
   for(int i=0;i<500;i++){
     if(m>settings.z*settings.z||n>=settings.y)break;
     z=vec2(z.x*z.x-z.y*z.y,2.*z.x*z.y)+c;
     m=dot(z,z);
     vec2 offset=z-vec2(.23,.07);
     trap=min(trap,abs(dot(offset,offset)-.49));
     n+=1.;
   }
   if(m<=settings.z*settings.z){gl_FragColor=vec4(scientific?vec3(.09,.07,.16):vec3(.018,.013,.049),1.);return;}
   float k=smoothColor?n+1.-log2(max(.06,log2(sqrt(max(m,1.1))))):n;
   float signal=clamp((k+1.)*.063,.025,1.);
   vec3 c1=ramp(k*.050+.06);
   vec3 col=scientific?mix(bg,vec3(.25,.14,.4),signal):mix(bg,c1,pow(signal,.83)*.86);
   if(!scientific){
     vec3 flare=mix(vec3(.02,.24,.52),vec3(.48,.17,.05),pow(.5+.5*sin(k*.23),4.));
     col+=settings.w*flare*(pow(max(0.,sin(k*.36)),6.)*signal+exp(-21.*trap)*smoothstep(1.,9.,n)*.75);
   }
   gl_FragColor=vec4(col*exposure,1.);
 }` }
let engine:{canvas:HTMLCanvasElement;gl:WebGLRenderingContext;program:WebGLProgram}|undefined
let unavailable=false
function init(){
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:true,antialias:false})
  if(!gl)return
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();engine=undefined})
  canvas.addEventListener('webglcontextrestored',()=>{unavailable=false})
  const program=gl.createProgram()
  if(!program)return
  for(const [source,type] of [[sources.vertex,gl.VERTEX_SHADER],[sources.fragment,gl.FRAGMENT_SHADER]] as const){
    const shader=gl.createShader(type)
    if(!shader)return
    gl.shaderSource(shader,source);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return
  gl.useProgram(program)
  const buffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW)
  const attr=gl.getAttribLocation(program,'p')
  gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0)
  return {gl,canvas,program}
}
const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
const cpuCanvas=()=>document.createElement('canvas')
export function quadraticEscape(x:number,y:number,cx:number,cy:number,radius:number,limit:number,onStep?:(x:number,y:number)=>void){
  const radiusSquared=radius*radius
  let iteration=0,magnitudeSquared=x*x+y*y
  while(iteration<limit&&magnitudeSquared<=radiusSquared){
    const next=x*x-y*y+cx
    y=2*x*y+cy;x=next
    magnitudeSquared=x*x+y*y
    iteration++
    onStep?.(x,y)
  }
  return {iteration,magnitudeSquared,escaped:magnitudeSquared>radiusSquared}
}
export function bulbDistance(x:number,y:number,z:number,power:number,limit:number){
  let zx=x,zy=y,zz=z,derivative=1,radius=0
  for(let i=0;i<=limit;i++){
    radius=Math.hypot(zx,zy,zz)
    if(radius>4||i===limit)break
    const theta=(radius===0?0:Math.acos(Math.max(-1,Math.min(1,zz/radius))))*power
    const phi=Math.atan2(zy,zx)*power,r=radius**power
    derivative=power*radius**(power-1)*derivative+1
    zx=r*Math.sin(theta)*Math.cos(phi)+x
    zy=r*Math.sin(theta)*Math.sin(phi)+y
    zz=r*Math.cos(theta)+z
  }
  return .5*Math.log(Math.max(radius,.00001))*radius/derivative
}
let cpu:HTMLCanvasElement|undefined
const scratchCache=new Map<string,HTMLCanvasElement>()
export function drawFractal(ctx:CanvasRenderingContext2D,w:number,h:number,id:number,p:Params,d:Display,palette:string[],preview:boolean){
  const julia=id===25, bulb=id===31
  const location=locations[p.location]??locations[0]
  const span=(bulb?.78:julia?2.55:location[2])/d.zoom
  const cx=(bulb||julia?0:location[0])-d.x*span*w/h,cy=(bulb||julia?0:location[1])+d.y*span
  const limit=preview?Math.min(p.iterations,bulb?8:65):p.iterations
  const resolution=bulb?(preview?120:[0,320,640,1040][p.quality]):preview?320:([560,960,1600,4096][d.fractalQuality??3]??4096)
  const ratio=Math.min(1,resolution/Math.max(w,h))
  const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio))
  if(!engine&&!unavailable){engine=init();unavailable=!engine}
  if(engine){
    const {canvas,gl,program}=engine
    canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height)
    const u=(key:string)=>gl.getUniformLocation(program,key)
    gl.uniform2f(u('size'),width,height);gl.uniform2f(u('center'),cx,cy)
    gl.uniform2f(u('constantC'),p.cx??0,p.cy??0)
    gl.uniform3f(u('camera'),(p.yaw??0)*Math.PI/180,(p.pitch??0)*Math.PI/180,p.lighting??1)
    gl.uniform1f(u('exposure'),d.exposure);gl.uniform1f(u('glow'),d.glow)
    gl.uniform4f(u('settings'),span,limit,bulb?p.power:p.bailout,bulb?(preview?54:p.quality*30):d.glow)
    gl.uniform3fv(u('colors[0]'),new Float32Array(Array.from({length:4},(_,i)=>rgb(palette[i%palette.length])).flat()))
    gl.uniform1i(u('smoothColor'),Number(d.smoothFractal!==false));gl.uniform1i(u('scientific'),Number(d.scientific));gl.uniform1i(u('julia'),Number(julia));gl.uniform1i(u('bulb'),Number(bulb))
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    ctx.drawImage(canvas,0,0,w,h)
    return
  }
  const scale=Math.min(1,(bulb?166:preview?175:Math.min(1150,resolution))/Math.max(w,h)),cw=Math.max(1,Math.round(w*scale)),ch=Math.max(1,Math.round(h*scale))
  const key=JSON.stringify([id,p,d,cw,ch,palette])
  const saved=scratchCache.get(key)
  if(saved){ctx.drawImage(saved,0,0,w,h);return}
  cpu=cpu??cpuCanvas();cpu.width=cw;cpu.height=ch
  const c2=cpu.getContext('2d')!,image=c2.createImageData(cw,ch),colors=palette.map(rgb)
  const yaw=(p.yaw??0)*Math.PI/180,pitch=(p.pitch??0)*Math.PI/180
  const forward=[-Math.cos(pitch)*Math.cos(yaw),-Math.sin(pitch),-Math.cos(pitch)*Math.sin(yaw)]
  const right=[Math.sin(yaw),0,-Math.cos(yaw)],up=[right[1]*forward[2]-right[2]*forward[1],right[2]*forward[0]-right[0]*forward[2],right[0]*forward[1]-right[1]*forward[0]]
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){
    const qx=(x+.5-cw/2)/ch*span+cx,qy=(ch/2-y-.5)/ch*span+cy
    let n=0,mag=0,signal=0,shade=1,trap=1,ridge=0
    let interior=false
    if(bulb){
      const ray=forward.map((f,i)=>f+qx*right[i]+qy*up[i]),length=Math.hypot(...ray)
      let dist=0
      for(let j=0;j<=(preview?54:p.quality*30)&&dist<=7.5;j++){
        const [a,b,c]=ray.map((v,i)=>-4.2*forward[i]+dist*v/length)
        const de=bulbDistance(a,b,c,p.power,limit)
        if(de<.0015){n=7+b*7+dist;signal=.85;shade=(Math.max(.17,1-j/61)+(!d.scientific?d.glow*.08:0))*p.lighting;break}
        dist+=Math.max(.001,de*.75)
      }
    }else{
      const ca=julia?p.cx:qx,cb=julia?p.cy:qy
      const orbit=quadraticEscape(julia?qx:0,julia?qy:0,ca,cb,p.bailout,limit,d.glow>0&&!d.scientific
        ?(a,b)=>{trap=Math.min(trap,Math.abs((a-.23)**2+(b-.07)**2-.49))}
        :undefined)
      n=orbit.iteration;mag=orbit.magnitudeSquared;interior=!orbit.escaped
      if(orbit.escaped&&!d.scientific)ridge=d.glow*Math.exp(-21*trap)*Math.max(0,Math.min(1,(n-1)/8))*.63
      if(orbit.escaped){if(d.smoothFractal!==false)n=n+1-Math.log2(Math.max(.06,Math.log2(Math.sqrt(mag))));signal=Math.min(1,Math.max(.04,(n+1)*.079))**.75}
    }
    const ix=(y*cw+x)*4
    const t=((n*.05%1+1)%1)*colors.length, color=colors[Math.floor(t)%colors.length],next=colors[(Math.floor(t)+1)%colors.length]
    for(let z=0;z<3;z++){
      const bg=d.scientific?(interior?.12:.98):[.024,.016,.068][z]
      image.data[ix+z]=255*(bg*(1-signal)+(color[z]+(next[z]-color[z])*(t%1))*signal*shade+ridge*[.04,.22,.48][z])*d.exposure
    }
    image.data[ix+3]=255
  }
  c2.putImageData(image,0,0)
  const cache=cpuCanvas();cache.width=cw;cache.height=ch;cache.getContext('2d')!.drawImage(cpu,0,0);scratchCache.set(key,cache)
  if(scratchCache.size>12)scratchCache.delete(scratchCache.keys().next().value!)
  ctx.drawImage(cpu,0,0,w,h)
}

