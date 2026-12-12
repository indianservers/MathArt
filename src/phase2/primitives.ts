import type {Point,Path} from '../math.ts'
export const TAU=2*Math.PI
export const PHI=(1+Math.sqrt(5))/2
export const rad=Math.PI/180
export const polar=(r:number,a:number):Point=>[r*Math.cos(a),r*Math.sin(a)]
export const add=(a:Point,b:Point):Point=>[a[0]+b[0],a[1]+b[1]]
export const sub=(a:Point,b:Point):Point=>[a[0]-b[0],a[1]-b[1]]
export const mul=(p:Point,k:number):Point=>[p[0]*k,p[1]*k]
export const mix=(a:Point,b:Point,k=.5)=>add(a,mul(sub(b,a),k))
export const dot=(a:Point,b:Point)=>a[0]*b[0]+a[1]*b[1]
export const norm=(p:Point)=>Math.hypot(...p)
export const cross=(a:Point,b:Point)=>a[0]*b[1]-a[1]*b[0]
export const spin=(p:Point,a:number):Point=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)]
export const mod=(a:number,n:number)=>((a%n)+n)%n
export const range=(count:number)=>Array.from({length:Math.max(0,Math.round(count))},(_,i)=>i)
export const sample=(f:(t:number)=>Point,n=180,end=TAU,start=0):Point[]=>range(n+1).map(i=>f(start+(end-start)*i/n))
export const regular=(n:number,r=1,offset=0,center:Point=[0,0]):Point[]=>range(n).map(i=>add(center,polar(r,offset+i*TAU/n)))
export const frame=(r=1):Path=>({role:'bounds',points:[[-r,-r],[r,r]]})
export const hue=(value:number,light=67)=>'hsl('+mod(value,360).toFixed(2)+' 86% '+light+'%)'
export const line=(points:Point[],color?:string,width?:number):Path=>({points,color,width})
export const segment=(a:Point,b:Point,color?:string,opacity?:number,blend?:Path['blend']):Path=>({role:'chord',points:[a,b],color,opacity,blend})
export const polygon=(points:Point[],color:string,opacity=.35,width=1):Path=>({role:'fill',points,color,opacity,width})
export const guide=(points:Point[],color?:string):Path=>({role:'guide',points,color})
export const circle=(r:number,c:Point=[0,0]):Path=>guide(sample(t=>add(c,polar(r,t)),100))
export const mark=(points:Point[],color?:string,width=2):Path=>({role:'dots',points,color,width})
export function random(seed:number){
 let x=seed>>>0
 return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
}
export const progress=(count:number,t:number)=>Math.min(count,Math.max(1,Math.ceil(count*t)))
