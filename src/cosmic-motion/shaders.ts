export const particleVertex=`
 uniform float kind,clock,pointScale,wind,rotation,burst,lens,planet,field;
 varying vec3 vTint;
 varying float light;
 float H(float v){return fract(sin(v)*43758.5453123);}
 void main(){
  float key=position.x;
  float u=position.y;
  float v=position.z;
  float w=H(key*17.12+13.8);
  vec3 p;
  if(kind<.5){
   // Two prominent arms emerge from the ends of the bar. Gas-rich minor
   // arms and a short local spur contribute fewer visible stars.
   float r=4.4+15.6*pow(u,1.35);
   float scatter=H(key*8.23);
   float a=floor(v*4.0)*1.570796+3.65*log(r/4.4);
   float offset=(w+scatter-1.0)*(.23+.5*exp(-r*.1));
   float cloud=.58+.42*sin(r*2.3+a*3.0);
   a+=offset+.06*sin(r*1.4);
   p=vec3(r*cos(a),(H(key*2.69)-.5)*.32,r*sin(a));
   float minor=mod(floor(v*4.0),2.0);
   vTint=mix(vec3(.55,.68,1.0),vec3(.94,.81,.68),scatter);
   light=(.09+pow(w,8.0)*.52)*cloud*mix(1.0,.48,minor);
   // Offset dust lanes leave dark gaps on the inner edges of the arms.
   light*=1.0-.84*exp(-pow((offset+.065)*27.0,2.0))*cloud;
   if(v>.79){
    float x=(u*2.0-1.0)*4.65;
    float width=.22+.88*(1.0-abs(x)/4.65);
    p=vec3(x,(scatter-.5)*width*1.25,(w-.5)*width*2.0);
    vTint=mix(vec3(1.0,.69,.38),vec3(.97,.88,.73),u);
    light=(.075+pow(w,6.0)*.36)*(.8+.35*exp(-abs(x)));
   }
   if(v>.92){
    r=20.0*sqrt(u);
    a=w*6.283185;
    p=vec3(r*cos(a),(scatter-.5)*.55,r*sin(a));
    vTint=vec3(.79,.78,.72);
    light=.035+.15*pow(scatter,6.0);
   }
   if(v>.985){
    r=7.6+4.0*u;
    a=.55+3.65*log(r/9.5)+(w-.5)*.22;
    p=vec3(r*cos(a),(scatter-.5)*.22,r*sin(a));
    vTint=vec3(.65,.78,1.0);
    light=.10+.32*pow(w,7.0);
   }
  }else if(kind<1.5){
   float a=u*6.283185;
   float y=2.0*v-1.0;
   float r=32.0+w*52.0;
   p=r*vec3(cos(a)*sqrt(1.0-y*y),y,sin(a)*sqrt(1.0-y*y));
   vTint=mix(vec3(.40,.54,1.0),vec3(1.0,.84,.64),w);
   light=.26+pow(H(key*41.3),8.0)*1.7;
  }else if(kind<2.5){
   float age=fract(u+clock*(.3+wind*.0008));
   float r=.9+age*15.0;
   float a=v*6.283185+clock*rotation*6.283185-age*rotation*440.0/wind*6.0;
   if(burst>.5){
    float front=fract(clock*1.7);
    if(w>.42){r=1.0+front*14.0+(u-.5)*1.4; a=v*6.283185+clock*.9;}
   }
   p=vec3(cos(a)*r,(w-.5)*(.18+r*.13),sin(a)*r);
   vec3 magnet=vec3(5.1+planet*.65,0.,1.2);
   vec3 relative=p-magnet;
   float shell=.75*pow(field,1./3.);
   float separation=length(relative);
   if(separation<shell && separation>.00001)p=magnet+relative*(shell/separation);
   if(w>.98){
    float pole=step(.5,v)*2.-1.;
    float aurora=u*6.283185+clock*2.;
    p=magnet+vec3(cos(aurora)*.2,pole*(.33+age*.19),sin(aurora)*.2);
   }
   vTint=mix(vec3(1.0,.43,.12),vec3(.34,.68,1.0),age);
   if(w>.98)vTint=vec3(.22,1.,.61);
   light=(1.0-age*.6)*(.2+w*.85);
  }else{
   vec2 beta=(vec2(u,v)-.5)*40.0;
   float b=length(beta);
   float einstein=2.25*sqrt(max(0.0,lens));
   float theta=0.5*(b+sqrt(b*b+4.0*einstein*einstein));
   if(w>.89 && b<5.0 && lens>0.0)theta=b-theta;
   vec2 pos=beta/max(b,.001)*theta;
   p=vec3(pos.x,-3.4-w*3.0,pos.y);
   vTint=mix(vec3(.34,.57,1.),vec3(1.,.72,.58),w);
   light=.2+pow(w,5.0)*.85;
  }
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(pointScale*(.8+pow(w,9.0)*3.0)*22.0/max(8.0,-mv.z),.75,9.5);
 }`
export const particleFragment=`
 varying vec3 vTint;
 varying float light;
 void main(){
  float r=length(gl_PointCoord-.5)*2.0;
  float a=exp(-4.0*r*r)*(1.0-smoothstep(.74,1.0,r));
  gl_FragColor=vec4(vTint*(1.0+light*.45),a*light);
 }`
