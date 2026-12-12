import {expect,test} from '@playwright/test'
import {experimentPath,experiments} from '../src/registry.ts'

test('Math in Nature shares the new workspace across all eight experiments',async({page})=>{
  const models=experiments.filter(model=>model.category.slug==='nature')
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('/nature')
  await expect(page.locator('.nature-shell .experiment-card')).toHaveCount(models.length)
  for(const model of models){
    await page.goto(experimentPath(model))
    await expect(page.getByRole('heading',{name:model.name,exact:true})).toBeVisible()
    await expect(page.getByRole('img',{name:model.name+' simulation'})).toBeVisible()
    await expect(page.getByRole('group',{name:'Nature insight tabs'})).toBeVisible()
    await expect(page.getByRole('region',{name:'Nature pattern explorations'})).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Sunflower angle shortcuts update the live values and preserve the learning panels',async({page})=>{
  await page.goto('/nature/phyllotaxis')
  await page.getByRole('button',{name:'120°',exact:true}).click()
  const info=page.getByRole('region',{name:'Nature model information'})
  await info.getByRole('button',{name:'Live values',exact:true}).click()
  await expect(info).toContainText('Divergence 120.000000°')
  await page.locator('.nature-stage-actions').getByRole('button',{name:'Golden angle',exact:true}).click()
  await expect(info).toContainText('Divergence 137.507764°')
  await info.getByRole('button',{name:'Formula',exact:true}).click()
  await expect(info.locator('.katex')).toBeVisible()
  await info.getByRole('button',{name:'Insights',exact:true}).click()
  await info.getByRole('button',{name:'Open lesson',exact:true}).click()
  await expect(page.locator('#nature-lesson').getByRole('heading',{name:'Try this',exact:true})).toBeVisible()
})

test('Turing brush records the clicked field position and exports the palette and sketch',async({page})=>{
  await page.setViewportSize({width:1500,height:900})
  await page.goto('/nature/turing-patterns')
  const canvas=page.getByRole('img',{name:'Turing Reaction–Diffusion simulation'})
  await expect(canvas).toBeVisible()
  const box=(await canvas.boundingBox())!
  const side=Math.min(box.width,box.height)*.89
  await canvas.click({position:{x:box.width/2+side*.23,y:box.height/2-side*.17}})
  await expect(page.getByRole('button',{name:'Undo stroke',exact:true})).toBeEnabled()
  await page.getByRole('button',{name:'Ice',exact:true}).click()
  await page.getByRole('button',{name:'Export',exact:true}).click()
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'JSON',exact:true}).click()])
  const stream=await file.createReadStream()
  const chunks=[]
  for await(const chunk of stream)chunks.push(chunk)
  const config=JSON.parse(Buffer.concat(chunks).toString())
  expect(config.display.palette).toBe('Ice')
  expect(config.sketch).toHaveLength(1)
  expect(config.sketch[0][0]).toBeCloseTo(.46,1)
  expect(config.sketch[0][1]).toBeCloseTo(.34,1)
})

test('mobile nature workspaces keep model controls and switching accessible',async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  try{
    await page.goto('/nature/fibonacci')
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
    await expect(page.getByRole('slider',{name:'Squares to draw'})).toBeVisible()
    await page.getByRole('button',{name:'Close parameters'}).click()
    await page.getByRole('navigation',{name:'Math in Nature experiments'}).getByRole('link',{name:'Pinecone Patterns'}).click()
    const group=page.getByRole('group',{name:'Natural model view'})
    await group.getByRole('button',{name:'Unwrapped',exact:true}).click()
    await expect(page.locator('.canvas-caption')).toContainText('Unwrapped angular coordinate')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  }finally{await page.close()}
})
