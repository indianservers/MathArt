import {expect,test} from '@playwright/test'
import {experiments,experimentPath} from '../src/registry.ts'

test('both curve studios expose every experiment through a working workspace',async({page})=>{
  test.setTimeout(120_000)
  await page.setViewportSize({width:1440,height:900})
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  for(const slug of ['curves','spirograph']){
    const models=experiments.filter(e=>e.category.slug===slug)
    await page.goto('/'+slug)
    await expect(page.locator('.curve-shell .experiment-card')).toHaveCount(models.length)
    for(const model of models){
      await page.goto(experimentPath(model))
      await expect(page.getByRole('img',{name:model.name+' simulation'})).toBeVisible()
      await expect(page.getByLabel('Switch curve experiment')).toHaveValue(experimentPath(model))
      await expect(page.getByRole('button',{name:'Add Layer'})).toBeVisible()
    }
  }
  expect(errors).toEqual([])
})

test('curve workspace animates, configures mixed layers and exports their data',async({page})=>{
  await page.goto('/experiment/hypotrochoid')
  await page.getByRole('button',{name:'Animate',exact:true}).click()
  await expect(page.getByRole('button',{name:'Pause animation'})).toBeVisible()
  await page.getByRole('button',{name:'Pause animation'}).click()
  await page.getByLabel('Layer source').selectOption('rose-curves')
  await page.getByRole('button',{name:'Add Layer'}).click()
  await expect(page.getByLabel('Layer 1 name')).toHaveValue('Rose Curves')
  await page.getByLabel('Rose Curves blending').selectOption('lighter')
  await page.getByLabel('Layer 1 visibility').uncheck()
  await page.getByRole('button',{name:'Custom palette'}).click()
  await expect(page.getByLabel('Stop 1')).toBeVisible()
  await page.getByRole('button',{name:'Export',exact:true}).click()
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'JSON',exact:true}).click()])
  const stream=await file.createReadStream()
  const chunks=[]
  for await(const chunk of stream)chunks.push(chunk)
  expect(JSON.parse(Buffer.concat(chunks).toString()).layers).toEqual([
    expect.objectContaining({slug:'rose-curves',name:'Rose Curves',blend:'lighter',visible:false,params:expect.objectContaining({k:5})}),
  ])
  await page.getByRole('button',{name:'Close',exact:true}).click()
  await page.getByRole('button',{name:'Save',exact:true}).click()
  await page.getByRole('textbox',{name:'Creation name'}).fill('Mixed curve study')
  await page.getByRole('button',{name:'Save creation'}).click()
  await expect(page.locator('.toast')).toContainText('Creation saved')
  await page.goto('/creations')
  await page.getByRole('link',{name:'Mixed curve study',exact:true}).click()
  await expect(page.getByLabel('Layer 1 name')).toHaveValue('Rose Curves')
  await expect(page.getByLabel('Rose Curves blending')).toHaveValue('lighter')
  await expect(page.getByLabel('Layer 1 visibility')).not.toBeChecked()
  await page.getByRole('button',{name:'All families'}).click()
  await page.getByRole('link',{name:'Twelve petals'}).click()
  await expect(page.getByRole('img',{name:'Rose Curves simulation'})).toBeVisible()
  await expect(page.getByRole('button',{name:'Twelve petals'})).toHaveAttribute('aria-pressed','true')
})

test('curve settings and family navigation work on a narrow touch screen',async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  try{
    await page.goto('/experiment/lissajous')
    await expect(page.getByRole('img',{name:'Lissajous Curves simulation'})).toBeVisible()
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
    const slider=page.getByRole('slider',{name:'X frequency'})
    await expect(slider).toBeVisible()
    await slider.focus()
    await slider.press('ArrowRight')
    await expect(slider).toHaveValue('4')
    await page.getByRole('button',{name:'Dismiss parameters'}).click({position:{x:15,y:20}})
    await page.getByLabel('Switch curve experiment').selectOption('/experiment/super-spirograph')
    await expect(page.getByRole('img',{name:'Super Spirograph simulation'})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  }finally{
    await page.close()
  }
})
