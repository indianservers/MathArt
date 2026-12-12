export function paintGeometryBackdrop(ctx:CanvasRenderingContext2D,w:number,h:number){
 const bg=ctx.createLinearGradient(0,h,w,0)
 bg.addColorStop(0,'#0e102d');bg.addColorStop(.55,'#1c164a');bg.addColorStop(1,'#090d28')
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
 for(const [x,y,r,color] of [[.21,.69,.54,'#4338d45c'],[.73,.28,.43,'#932fbd5e'],[.57,.86,.45,'#2b73db44']] as const){
  const glow=ctx.createRadialGradient(x*w,y*h,0,x*w,y*h,Math.max(w,h)*r)
  glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00')
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h)
 }
 ctx.save()
 for(let i=0;i<83;i++){
  const x=((i*137.63+13)%100)/100*w,y=((i*27.157+9)%100)/100*h
  ctx.globalAlpha=i%11===0?.53:.25;ctx.fillStyle=i%6===0?'#ffbddf':'#adaaff'
  const size=i%11===0?1.6:.85
  ctx.fillRect(x,y,size,size)
 }
 ctx.restore()
}
