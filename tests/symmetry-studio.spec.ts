import {expect,test} from '@playwright/test'
import {experimentPath,experiments} from '../src/registry.ts'

test('all eight symmetry experiments share the pattern workspace',async({page})=>{
  const models=experiments.filter(model=>model.category.slug==='symmetry')
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('/symmetry')
  await expect(page.locator('.symmetry-shell .experiment-card')).toHaveCount(models.length)
  for(const model of models){
    await page.goto(experimentPath(model))
    await expect(page.getByRole('img',{name:model.name+' simulation'})).toBeVisible()
    await expect(page.getByRole('heading',{name:model.name,exact:true})).toBeVisible()
    await expect(page.getByRole('heading',{name:'Geometry Layers'})).toBeVisible()
    await expect(page.getByRole('region',{name:'Pattern Library'})).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Penrose layers, tilted view, pattern search, favorites and exports work together',async({page})=>{
  await page.goto('/experiment/penrose')
  const view=page.getByRole('group',{name:'Pattern view'})
  await view.getByRole('button',{name:'Tilted'}).click()
  await expect(view.getByRole('button',{name:'Tilted'})).toHaveAttribute('aria-pressed','true')
  await page.getByRole('checkbox',{name:'Pattern',exact:true}).uncheck()
  await page.getByRole('checkbox',{name:'Triangle divisions',exact:true}).check()
  await expect(page.getByRole('combobox',{name:'Display',exact:true})).toHaveValue('1')
  const library=page.getByRole('region',{name:'Pattern Library'})
  await library.getByRole('textbox',{name:'Search patterns'}).fill('Voronoi')
  await expect(library.getByRole('link')).toHaveCount(1)
  await library.getByRole('button',{name:'Add favorite: Voronoi Diagrams'}).click()
  await expect(library.getByRole('button',{name:'Remove favorite: Voronoi Diagrams'})).toHaveAttribute('aria-pressed','true')
  await page.getByRole('button',{name:'Properties',exact:true}).click()
  await expect(page.locator('.symmetry-notes')).toContainText('Robinson triangles')
  await page.getByRole('button',{name:'Export',exact:true}).click()
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'JSON',exact:true}).click()])
  const stream=await file.createReadStream()
  const chunks=[]
  for await(const chunk of stream)chunks.push(chunk)
  expect(JSON.parse(Buffer.concat(chunks).toString()).display).toEqual(expect.objectContaining({symmetryPattern:false,symmetryTilt:true}))
})

test('Voronoi site edits can be undone and redone, including on mobile',async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  try{
    const model=experiments.find(model=>model.slug==='voronoi')!
    await page.goto(experimentPath(model))
    const canvas=page.getByRole('img',{name:'Voronoi Diagrams simulation'})
    await expect(canvas).toBeVisible()
    await page.getByLabel('Site editing tool').selectOption('1')
    await canvas.click()
    await expect(page.locator('.canvas-caption')).toContainText('29 sites')
    await page.getByRole('button',{name:'Undo canvas edit'}).click()
    await expect(page.locator('.canvas-caption')).toContainText('28 sites')
    await page.getByRole('button',{name:'Redo canvas edit'}).click()
    await expect(page.locator('.canvas-caption')).toContainText('29 sites')
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
    await expect(page.getByRole('slider',{name:'Sites',exact:true})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  }finally{await page.close()}
})
