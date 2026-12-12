import {expect,test} from '@playwright/test'
import {experiments,experimentPath} from '../src/registry.ts'

test('Fractal Universe renders every experiment and a linked library',async({page})=>{
  test.setTimeout(120_000)
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  const entries=experiments.filter(e=>e.category.slug==='fractals')
  await page.goto('/fractals')
  await expect(page.locator('.fractal-shell .experiment-card')).toHaveCount(entries.length)
  for(const e of entries){
    await page.goto(experimentPath(e))
    await expect(page.getByRole('heading',{name:e.name,exact:true})).toBeVisible()
    await expect(page.getByRole('img',{name:e.name+' simulation'})).toBeVisible()
    await expect(page.locator('.fractal-library-grid a')).toHaveCount(entries.length-1)
  }
  expect(errors).toEqual([])
})

test('Mandelbrot zoom, color and quality controls affect the live view',async({page})=>{
  await page.goto('/experiment/mandelbrot')
  const info=page.locator('#fractal-coordinates')
  await expect(info).toContainText('1.00×')
  await page.getByRole('button',{name:'Zoom in',exact:true}).click()
  await expect(info).toContainText('1.30×')
  await page.getByLabel('Zoom preset').selectOption({label:'Spiral detail'})
  await expect(info).toContainText('478.57×')
  await page.getByRole('button',{name:'Reset to entire Mandelbrot set'}).click()
  await expect(info).toContainText('1.00×')
  await page.getByRole('button',{name:'Ice',exact:true}).click()
  await expect(page.getByRole('button',{name:'Ice',exact:true})).toHaveAttribute('aria-pressed','true')
  await page.getByRole('button',{name:'Draft',exact:true}).click()
  await expect(page.getByRole('button',{name:'Draft',exact:true})).toHaveAttribute('aria-pressed','true')
  await page.getByLabel('Smooth coloring').uncheck()
  const [snapshot]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Snapshot',exact:true}).click()])
  expect(snapshot.suggestedFilename()).toBe('mandelbrot.png')
  expect(await snapshot.failure()).toBeNull()
  await page.getByRole('button',{name:'Export options'}).click()
  const [config]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'JSON',exact:true}).click()])
  const stream=await config.createReadStream()
  const chunks=[]
  for await(const chunk of stream)chunks.push(chunk)
  expect(JSON.parse(Buffer.concat(chunks).toString()).display).toEqual(expect.objectContaining({palette:'Ice',fractalQuality:0,smoothFractal:false}))
})

test('mobile fractal controls and deep zoom navigation remain accessible',async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  try{
    await page.goto('/experiment/mandelbrot')
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
    const iterations=page.getByRole('slider',{name:'Maximum iterations'})
    await expect(iterations).toBeVisible()
    await iterations.focus()
    await iterations.press('ArrowRight')
    await expect(iterations).toHaveValue('91')
    await page.getByRole('button',{name:'Close parameters'}).click()
    await page.getByRole('link',{name:'Deep Zoom',exact:true}).click()
    await expect(page.locator('#fractal-coordinates')).toContainText('478.57×')
    await page.getByLabel('Switch fractal experiment').selectOption('julia')
    await expect(page.getByRole('img',{name:'Julia Set simulation'})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  }finally{
    await page.close()
  }
})
