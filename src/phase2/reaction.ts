import type {Point} from '../math.ts'
import type {Params} from '../registry.ts'
import {random} from './primitives.ts'

export function initialField(size:number,seed:number,brush:Point[]=[],radius=.08){
 const values=new Float32Array(size*size*2),rand=random(seed)
 for(let i=0;i<values.length;i+=2)values[i]=1
 const sources:Point[]=[[0,0],...Array.from({length:7},():Point=>[rand()*1.48-.74,rand()*1.48-.74]),...brush.slice(-75)]
 sources.forEach(([x,y],i)=>{
  const r=(i<8?.095:radius)*size/2,cx=Math.round((x+1)*size/2),cy=Math.round((y+1)*size/2)
  for(let a=-Math.ceil(r);a<=r;a++)for(let b=-Math.ceil(r);b<=r;b++){
   if(a*a+b*b>r*r)continue
   const k=2*(((cy+b+size)%size)*size+(cx+a+size)%size)
   values[k]=.46+.12*rand();values[k+1]=.21+.08*rand()
  }
 })
 return values
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
export function grayScottStep(src:Float32Array,dst:Float32Array,n:number,{feed,kill,du,dv}:Params){
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*2,l=(y*n+(x+n-1)%n)*2,r=(y*n+(x+1)%n)*2,u=(((y+n-1)%n)*n+x)*2,d=(((y+1)%n)*n+x)*2
  const a=src[i],b=src[i+1],reaction=a*b*b
  dst[i]=clamp(a+du*(src[l]+src[r]+src[u]+src[d]-4*a)-reaction+feed*(1-a))
  dst[i+1]=clamp(b+dv*(src[l+1]+src[r+1]+src[u+1]+src[d+1]-4*b)+reaction-(feed+kill)*b)
 }
}
const vertex=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`
const step=`#version 300 es
precision highp float;
uniform sampler2D state;
uniform ivec2 size;
uniform vec4 model;
out vec2 next;
vec2 at(ivec2 p){return texelFetch(state,(p+size)%size,0).rg;}
void main(){
 ivec2 ij=ivec2(gl_FragCoord.xy);vec2 a=at(ij);
 vec2 lap=at(ij+ivec2(1,0))+at(ij+ivec2(-1,0))+at(ij+ivec2(0,1))+at(ij+ivec2(0,-1))-4.*a;
 float r=a.x*a.y*a.y;next=clamp(a+lap*model.xy+vec2(-r+model.z*(1.-a.x),r-(model.z+model.w)*a.y),0.,1.);
}`
const display=`#version 300 es
precision highp float;
uniform sampler2D state;
uniform ivec2 size;
uniform vec3 low;
uniform vec3 high;
uniform vec3 mid;
uniform bool scientific;
uniform float glow;
out vec4 color;
float sampleV(ivec2 p){return texelFetch(state,(p+size)%size,0).g;}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 float v=sampleV(p);
 float k=clamp(v*3.1,0.,1.);
 vec2 slope=vec2(sampleV(p+ivec2(1,0))-sampleV(p-ivec2(1,0)),sampleV(p+ivec2(0,1))-sampleV(p-ivec2(0,1)));
 vec3 normal=normalize(vec3(-slope*6.,1.));
 float illumination=.58+.42*max(0.,dot(normal,normalize(vec3(-.7,.5,.65))));
 float ridge=smoothstep(.11,.17,v)*(1.-smoothstep(.19,.25,v));
 vec3 mineral=mix(low,mid,smoothstep(.09,.48,k));
 mineral=mix(mineral,high,smoothstep(.44,.89,k));
 vec3 c=scientific?mix(vec3(.98,.98,1.),vec3(.13,.09,.26),k):mix(vec3(.012,.024,.064),mineral*illumination,smoothstep(.018,.52,k));
 if(!scientific)c+=glow*high*(.18*ridge+.17*pow(k,2.));
 color=vec4(c,1.);
}`
function program(gl:WebGL2RenderingContext,fragment:string){
 const result=gl.createProgram()!
 for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
  const shader=gl.createShader(type)!
  gl.shaderSource(shader,code);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);gl.deleteProgram(result);return null}
  gl.attachShader(result,shader);gl.deleteShader(shader)
 }
 gl.linkProgram(result)
 if(!gl.getProgramParameter(result,gl.LINK_STATUS)){gl.deleteProgram(result);return null}
 return result
}
function createGPU(){
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true})
 if(!gl||!gl.getExtension('EXT_color_buffer_float'))return null
 const simulation=program(gl,step),paint=program(gl,display)
 if(!simulation||!paint)return null
 const fbo=[gl.createFramebuffer()!,gl.createFramebuffer()!],textures=[gl.createTexture()!,gl.createTexture()!]
 return {canvas,gl,simulation,paint,fbo,textures,index:0,size:0,key:'',frame:0,
  checkpointFbo:gl.createFramebuffer()!,checkpoints:new Map<number,WebGLTexture>(),initial:new Float32Array(0)}
}
const gpuSlots:Record<'preview'|'studio',ReturnType<typeof createGPU>|undefined>={preview:undefined,studio:undefined}
type CPU={a:Float32Array;b:Float32Array;frame:number}
const cache=new Map<string,CPU>()
const rgb=(code:string)=>[1,3,5].map(i=>parseInt(code.slice(i,i+2),16)/255)
let result:HTMLCanvasElement|undefined
export function disposeReactionField(){
 const g=gpuSlots.studio
 if(!g)return
 const {gl}=g
 g.checkpoints.forEach(texture=>gl.deleteTexture(texture))
 g.textures.forEach(texture=>gl.deleteTexture(texture))
 g.fbo.forEach(framebuffer=>gl.deleteFramebuffer(framebuffer))
 gl.deleteFramebuffer(g.checkpointFbo)
 gl.deleteProgram(g.simulation)
 gl.deleteProgram(g.paint)
 gpuSlots.studio=undefined
}
export function reactionField(p:Params,t:number,brush:Point[],colors:string[],scientific:boolean,glow:number,preview:boolean){
 const n=preview?56:Math.round(p.resolution)
 const frame=Math.round((preview?Math.min(p.steps,550):p.steps)*t)
 const key=JSON.stringify([n,p.seed,p.feed,p.kill,p.du,p.dv,p.brush,brush])
 const slot=preview?'preview':'studio'
 if(gpuSlots[slot]===undefined)gpuSlots[slot]=createGPU()
 const g=gpuSlots[slot]
 if(g&&!g.gl.isContextLost()){
  const gl=g.gl,u=(pg:WebGLProgram,name:string)=>gl.getUniformLocation(pg,name)
  if(g.key!==key){
   g.checkpoints.forEach(texture=>gl.deleteTexture(texture));g.checkpoints.clear()
   g.key=key;g.frame=0;g.index=0
   if(g.size!==n){g.canvas.width=n;g.canvas.height=n;g.size=n}
   g.initial=initialField(n,p.seed,brush,p.brush)
   for(let i=0;i<2;i++){
    gl.bindTexture(gl.TEXTURE_2D,g.textures[i])
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RG32F,n,n,0,gl.RG,gl.FLOAT,i===0?g.initial:null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,g.fbo[i])
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,g.textures[i],0)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){
     gl.getExtension('WEBGL_lose_context')?.loseContext()
     gpuSlots[slot]=null;return reactionField(p,t,brush,colors,scientific,glow,preview)
    }
   }
  }
  if(g.frame>frame){
   const nearest=Math.floor(frame/48)*48,checkpoint=g.checkpoints.get(nearest)
   g.index=0;g.frame=checkpoint?nearest:0
   if(checkpoint){
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,g.checkpointFbo)
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,checkpoint,0)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,g.fbo[0])
    gl.blitFramebuffer(0,0,n,n,0,0,n,n,gl.COLOR_BUFFER_BIT,gl.NEAREST)
   }else{
    gl.bindTexture(gl.TEXTURE_2D,g.textures[0])
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,n,n,gl.RG,gl.FLOAT,g.initial)
   }
  }
  gl.viewport(0,0,n,n);gl.useProgram(g.simulation)
  gl.uniform2i(u(g.simulation,'size'),n,n);gl.uniform4f(u(g.simulation,'model'),p.du,p.dv,p.feed,p.kill)
  gl.activeTexture(gl.TEXTURE0)
  for(;g.frame<frame;g.frame++){
   gl.bindTexture(gl.TEXTURE_2D,g.textures[g.index]);g.index^=1
   gl.bindFramebuffer(gl.FRAMEBUFFER,g.fbo[g.index]);gl.drawArrays(gl.TRIANGLES,0,3)
   if(!preview&&(g.frame+1)%48===0&&!g.checkpoints.has(g.frame+1)){
    const texture=gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D,texture)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RG32F,n,n)
    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,n,n)
    g.checkpoints.set(g.frame+1,texture)
   }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(g.paint)
  gl.bindTexture(gl.TEXTURE_2D,g.textures[g.index])
  gl.uniform2i(u(g.paint,'size'),n,n);gl.uniform3fv(u(g.paint,'low'),rgb(colors[0]));gl.uniform3fv(u(g.paint,'mid'),rgb(colors[1]));gl.uniform3fv(u(g.paint,'high'),rgb(colors.at(-1)!))
  gl.uniform1i(u(g.paint,'scientific'),Number(scientific));gl.uniform1f(u(g.paint,'glow'),glow)
  gl.drawArrays(gl.TRIANGLES,0,3)
  return {canvas:g.canvas,stats:[n+' × '+n+' cells',frame+' integration steps','WebGL2 ping-pong · periodic boundary']}
 }
 let cpu=cache.get(key)
 if(!cpu||cpu.frame>frame){
  cpu={a:initialField(n,p.seed,brush,p.brush),b:new Float32Array(n*n*2),frame:0};cache.set(key,cpu)
  if(cache.size>6)cache.delete(cache.keys().next().value!)
 }
 for(;cpu.frame<frame;cpu.frame++){grayScottStep(cpu.a,cpu.b,n,p);[cpu.a,cpu.b]=[cpu.b,cpu.a]}
 result??=document.createElement('canvas')
 result.width=n;result.height=n
 const ctx=result.getContext('2d')!,image=ctx.createImageData(n,n),lo=rgb(colors[0]),hi=rgb(colors.at(-1)!)
 let min=1,max=0
 for(let i=0;i<n*n;i++){
  const y=Math.floor(i/n),x=i%n,v=cpu.a[2*((n-1-y)*n+x)+1],k=clamp(v*3.1)
  min=Math.min(min,v);max=Math.max(max,v)
  for(let j=0;j<3;j++)image.data[4*i+j]=255*(scientific?1-k*.84:.045+(lo[j]*(1-k)+hi[j]*k)*k)
  image.data[4*i+3]=255
 }
 ctx.putImageData(image,0,0)
 return {canvas:result,stats:[frame+' integration steps','v = '+min.toFixed(3)+'–'+max.toFixed(3),'CPU · '+n+' × '+n+' grid']}
}
