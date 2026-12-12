import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {experiments,groups,experimentPath} from '../src/registry.ts'
import {cosmicDescription,cosmicNames,cosmicPath,cosmicSlugs,cosmicTitle} from '../src/cosmic-motion/routes.ts'
const dist=new URL('../dist/',import.meta.url)
const shell=await readFile(new URL('index.html',dist),'utf8')
const env=process.env.MATHVERSE_ORIGIN?.trim()
let origin=''
if(env){
 const url=new URL(env)
 if(url.protocol!=='https:'&&url.protocol!=='http:')throw new Error('MATHVERSE_ORIGIN must be an HTTP(S) origin.')
 origin=url.origin
}
const safe=(value)=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const pages=[
 {path:cosmicPath,name:cosmicTitle,description:cosmicDescription,links:cosmicSlugs.map((slug,i)=>[cosmicNames[i],cosmicPath+'?experiment='+slug])},
 {path:'/',name:'The Hidden Beauty of Mathematics',description:`Explore ${experiments.length} interactive experiments across ten studios. Turn mathematical equations into art, analyze geometric structures and learn by experimenting.`},
 ...groups.map(g=>({path:'/'+g.slug,name:g.name,description:g.description,links:experiments.filter(e=>e.category===g).map(e=>[e.name,experimentPath(e)])})),
 ...experiments.map(e=>({path:experimentPath(e),name:e.name,description:e.description,explanation:e.insight,formula:e.formula,links:experiments.filter(v=>e.related.includes(v.slug)).map(v=>[v.name,experimentPath(v)])})),
 ...[
  ['explore','Explore the Experiment Library','Search experiments by mathematical concept, studio, difficulty and formula.'],
  ['formula-lab','Custom Formula Lab','Visualize Cartesian, polar, parametric, implicit and differential equations using a local mathematical parser.'],
  ['art-studio','Mathematical Art Studio','Combine mathematical patterns in layers and make seeded generative art.'],
  ['animation-studio','Animation Studio','Animate mathematical parameters and artwork on a keyframed timeline.'],
  ['challenges','Mathematical Challenges','Practice using formulas and recreating experiment configurations.'],
  ['gallery','Interactive Gallery','Explore curated mathematical patterns and compositions from your browser.'],
  ['learn','Learning Centre','Explore structured mathematical paths and record your progress locally.'],
  ['about','About MATHVERSE','An interactive browser-based mathematics and artwork application.'],
 ].map(([slug,name,description])=>({path:'/'+slug,name,description})),
]
for(const page of pages){
 const title=page.name+' · MATHVERSE',desc=safe(page.description),canonical=origin?origin+page.path:'',links=page.links??groups.map(g=>[g.name,'/'+g.slug])
 const add=(property,value)=>'<meta property="'+property+'" content="'+safe(value)+'">'
 const meta=(canonical?'<link rel="canonical" href="'+safe(canonical)+'">':'')+add('og:title',title)+add('og:description',page.description)+add('og:type','website')+add('og:image',origin+'/social-preview.png')+(canonical?add('og:url',canonical):'')+'<meta name="twitter:card" content="summary_large_image">'
 const html='<main><a href="/">MATHVERSE</a><h1>'+safe(page.name)+'</h1><p>'+desc+'</p>'+(page.explanation?'<p>'+safe(page.explanation)+'</p>':'')+(page.formula?'<p>Mathematical model <code>'+safe(page.formula)+'</code></p>':'')+'<h2>Explore more</h2><ul>'+links.map(([label,path])=>'<li><a href="'+safe(path)+'">'+safe(label)+'</a></li>').join('')+'</ul><p>Powered by Indian Servers &amp; AIMER Society</p></main>'
 const output=shell.replace(/<title>[^<]*<\/title>/,'<title>'+safe(title)+'</title>').replace(/<meta name="description" content="[^"]*">/,'<meta name="description" content="'+desc+'">'+meta).replace('<div id="root"></div>','<div id="root">'+html+'</div>')
 const target=new URL(page.path==='/'?'index.html':page.path.slice(1)+'/index.html',dist)
 await mkdir(new URL('./',target),{recursive:true});await writeFile(target,output)
}
const locations=pages.map(page=>'<url><loc>'+safe(origin+page.path)+'</loc></url>').join('')
await writeFile(new URL('sitemap.xml',dist),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+locations+'</urlset>')
await writeFile(new URL('robots.txt',dist),'User-agent: *\nAllow: /\n'+(origin?'Sitemap: '+origin+'/sitemap.xml\n':''))
