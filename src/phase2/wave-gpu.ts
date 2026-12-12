import type {Params} from '../registry.ts'
import {rad,range} from './primitives.ts'
const vertex=`#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`
const fragment=`#version 300 es
precision highp float;
uniform float size, time, glow, exposure;
uniform int model, mode, shape, count;
uniform vec4 options, extra;
uniform vec4 sources[4];
uniform vec2 sound[4];
uniform vec3 first, accent, warm;
uniform bool scientific;
out vec4 color;
const float PI=3.14159265359;
const float TAU=6.28318530718;
float chladni(vec2 v,float m,float n){
 if(shape==1)return cos(m*PI*length(v)/options.z)*cos(n*(dot(v,v)==0.?0.:atan(v.y,v.x)));
 vec2 a=(v+1.)*PI/(2.*options.z);
 return cos(m*a.x)*cos(n*a.y)-cos(n*a.x)*cos(m*a.y);
}
float grid(vec2 v){
 float spacing=options.z;
 float d=v.x;
 if(shape==1||shape==4)d=length(v);
 if(shape==2)d=dot(v,v)==0.?0.:atan(v.y,v.x)/PI;
 if(shape==3)d=length(mod(v+spacing*.5,spacing)-spacing*.5);
 float dist=mod(d+spacing*.5,spacing)-spacing*.5;
 float normalized=dist/(spacing*options.w);
 return exp(-normalized*normalized);
}
float evaluate(vec2 v){
 if(model==48){
  float f=mix(chladni(v,options.x,options.y),chladni(v,options.x+1.,options.y),extra.x)*options.w;
  return mode==1?f*cos(time*TAU):exp(-abs(f)*(mode==2?16.:6.));
 }
 if(model==49){
  float r=length(v),a=r==0.?0.:atan(v.y,v.x),f=0.;
  for(int j=1;j<=12;j++){
   if(j>count)break;
   float k=float(j);
   f+=cos(k*options.x*r)*cos(k*a)*cos(k*time*TAU+options.z)/k;
  }
  f*=options.y*exp(-options.w*r);
  return mode==1?exp(-9.*abs(f)):f;
 }
 if(model==50){
  float displacement=0.,energy=0.;
  vec2 z[4];
  for(int i=0;i<4;i++){
   if(i>=count)break;
   vec4 s=sources[i];
   float a=TAU*distance(v,s.xy)/s.w+sound[i].y;
   z[i]=s.z*vec2(cos(a),sin(a));
   displacement+=s.z*sin(a-TAU*sound[i].x*time/110.);
   energy+=dot(z[i],z[i])*.5;
   for(int j=0;j<i;j++)if(sound[j].x==sound[i].x)energy+=dot(z[i],z[j]);
  }
  float rms=sqrt(max(0.,energy));
  return mode==1?rms:mode==2?exp(-5.*rms):displacement;
 }
 if(model==51)return options.z*sin((v.x+1.)*PI*options.x/2.)*sin((v.y+1.)*PI*options.y/2.)*cos(time*TAU);
 float angle=options.x*(.75+.25*time);
 vec2 u=vec2(cos(angle)*v.x-sin(angle)*v.y,sin(angle)*v.x+cos(angle)*v.y)*extra.x+vec2(options.y*(shape==4?2.5:1.),shape==4?options.y:0.);
 return (grid(v)+extra.y*grid(u))/(1.+extra.y);
}
void main(){
 vec2 v=gl_FragCoord.xy/size*2.-1.;
 if(((model==48&&shape==1)||(model==49&&shape==0))&&length(v)>1.){color=vec4(0.);return;}
 if(model==49&&shape==2&&(abs(v.y)>.87||abs(v.x)+.58*abs(v.y)>1.)){color=vec4(0.);return;}
 float f=evaluate(v),m=pow(min(1.,abs(f)/(model==50&&mode!=2?max(1.,float(count)*.62):1.)),.78);
 vec3 c=f<0.?accent:warm;
 vec3 rgb=scientific?vec3(.98)-m*vec3(.79,.79,.51):(vec3(.043,.066,.089)+first*m*.40+c*m*m*(.55+.15*glow))*exposure;
 color=vec4(rgb,1.);
}`
function create(){
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2',{alpha:true,preserveDrawingBuffer:true,premultipliedAlpha:false})
 if(!gl)return null
 const program=gl.createProgram()!
 for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
  const shader=gl.createShader(type)!
  gl.shaderSource(shader,source);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);gl.deleteProgram(program);return null}
  gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null}
 return {gl,canvas,program,uniforms:new Map<string,WebGLUniformLocation|null>()}
}
let engine:ReturnType<typeof create>|undefined
const rgb=(color:string)=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255)
export function waveGPU(id:number,p:Params,t:number,size:number,colors:string[],glow:number,exposure:number,scientific:boolean){
 if(engine===undefined)engine=create()
 if(!engine||engine.gl.isContextLost())return null
 const {gl,program,canvas,uniforms}=engine
 if(canvas.width!==size||canvas.height!==size){canvas.width=size;canvas.height=size}
 gl.viewport(0,0,size,size);gl.useProgram(program)
 const u=(name:string)=>{if(!uniforms.has(name))uniforms.set(name,gl.getUniformLocation(program,name));return uniforms.get(name)!}
 gl.uniform1i(u('model'),id);gl.uniform1i(u('mode'),p.view??0);gl.uniform1i(u('shape'),id===53?p.mode:p.shape??0)
 gl.uniform1i(u('count'),id===49?p.harmonics:p.count??0);gl.uniform1i(u('scientific'),Number(scientific))
 gl.uniform1f(u('size'),size);gl.uniform1f(u('time'),t);gl.uniform1f(u('glow'),glow);gl.uniform1f(u('exposure'),exposure)
 gl.uniform3fv(u('first'),rgb(colors[0]));gl.uniform3fv(u('accent'),rgb(colors[1]));gl.uniform3fv(u('warm'),rgb(colors.at(-1)!))
 if(id===48){gl.uniform4f(u('options'),p.m,p.n,p.size,p.strength);gl.uniform4f(u('extra'),p.mix,0,0,0)}
 else if(id===49)gl.uniform4f(u('options'),p.radial,p.amp,p.phase*rad,p.damping)
 else if(id===50){
  gl.uniform4fv(u('sources[0]'),range(4).flatMap(i=>[p['x'+i],p['y'+i],p['a'+i],p['l'+i]]))
  gl.uniform2fv(u('sound[0]'),range(4).flatMap(i=>[p['f'+i],p['p'+i]*rad]))
 }else if(id===51)gl.uniform4f(u('options'),p.mode,p.vertical,p.amp,0)
 else{gl.uniform4f(u('options'),p.angle*rad,p.offset,p.spacing,p.width);gl.uniform4f(u('extra'),p.scale,p.opacity,0,0)}
 gl.drawArrays(gl.TRIANGLES,0,3)
 return canvas
}

