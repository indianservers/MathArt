import {chromium,firefox,webkit} from 'playwright'
const base=process.env.MATHVERSE_PREVIEW??'http://127.0.0.1:4173'
const cases=[
 ['/','MATHVERSE'],
 ['/experiment/venus-rose','Rose of Venus'],
 ['/chaos/lorenz','Lorenz Attractor'],
 ['/geometry-3d/mobius-strip','Möbius Strip'],
 ['/formula-lab','Custom Formula Lab'],
 ['/animation-studio','Animation Studio'],
]
let failures=0
for(const [name,type] of Object.entries({chromium,firefox,webkit})){
 let browser
 try{
  browser=await type.launch({args:name==='chromium'?['--enable-unsafe-swiftshader']:[]})
  const context=await browser.newContext({viewport:{width:1024,height:768},reducedMotion:'reduce'})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  for(const [route,heading] of cases){
   await page.goto(base+route,{timeout:30000})
   await page.getByRole('heading',{name:heading,exact:true}).waitFor({timeout:12000})
   if(route==='/formula-lab')await page.getByText('geometric elements').waitFor({timeout:14000})
   if(route.startsWith('/chaos/')||route.startsWith('/geometry-3d/')||route.startsWith('/experiment/'))await page.locator('.viewport canvas').waitFor({timeout:16000})
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
   if(overflow)throw new Error(route+' has horizontal overflow')
  }
  if(errors.length)throw new Error(errors.join('; '))
  console.log(name+': '+cases.length+' representative routes passed')
 }catch(error){
  failures++;console.error(name+': '+(error instanceof Error?error.message:String(error)))
 }finally{await browser?.close()}
}
if(failures)process.exitCode=1
