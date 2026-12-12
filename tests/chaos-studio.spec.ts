import {expect,test} from '@playwright/test'
import {experimentPath,experiments} from '../src/registry.ts'

test('Chaos Explorer connects all eight systems to the new analysis workspace',async({page})=>{
  test.setTimeout(90_000)
  const models=experiments.filter(model=>model.category.slug==='chaos')
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('/chaos')
  await expect(page.locator('.chaos-shell .experiment-card')).toHaveCount(models.length)
  for(const model of models){
    await page.goto(experimentPath(model))
    await expect(page.getByRole('heading',{name:model.name,exact:true})).toBeVisible()
    await expect(page.getByRole('img',{name:model.name+' simulation'})).toBeVisible()
    await expect(page.getByRole('heading',{name:'Key Metrics'})).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Lorenz analysis updates with initial conditions, view changes, and playback',async({page})=>{
  await page.goto('/chaos/lorenz')
  const sensitivity=page.locator('.chaos-sensitivity')
  await expect(sensitivity).toContainText('0.00200')
  await expect(sensitivity.getByRole('img',{name:/Log-scale trajectory separation/})).toBeVisible()
  await page.getByRole('spinbutton',{name:'Initial separation value'}).fill('0.01')
  await expect(sensitivity).toContainText('0.0100')
  await page.getByRole('group',{name:'Phase projection plane'}).getByRole('button',{name:'XZ',exact:true}).click()
  await expect(page.getByRole('combobox',{name:'View',exact:true})).toHaveValue('2')
  await page.getByRole('button',{name:'Visualization',exact:true}).click()
  await expect(page.getByRole('combobox',{name:'View',exact:true})).toHaveValue('0')
  await page.getByRole('checkbox',{name:'Show trajectories'}).uncheck()
  await page.getByRole('checkbox',{name:'Show points'}).uncheck()
  await page.getByRole('button',{name:'Play',exact:true}).click()
  await expect(page.locator('.chaos-canvas-status')).toContainText('Running simulation')
  await page.getByRole('button',{name:'Pause',exact:true}).click()
  await expect(page.locator('.chaos-canvas-status')).toContainText('Paused simulation')
  await page.getByRole('button',{name:'Export',exact:true}).click()
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'JSON',exact:true}).click()])
  const stream=await file.createReadStream()
  const chunks=[]
  for await(const chunk of stream)chunks.push(chunk)
  expect(JSON.parse(Buffer.concat(chunks).toString()).display).toEqual(expect.objectContaining({chaosTrace:false,chaosPoints:false}))
})

test('mobile Chaos Explorer parameters and alternate systems remain accessible',async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  try{
    await page.goto('/chaos/lorenz')
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
    await expect(page.getByRole('slider',{name:'Rho',exact:true})).toBeVisible()
    await page.getByRole('button',{name:'Close parameters'}).click()
    await page.getByRole('navigation',{name:'Chaos systems'}).getByRole('link',{name:'Logistic Map'}).click()
    await expect(page.getByRole('img',{name:'Logistic Map simulation'})).toBeVisible()
    await expect(page.locator('.chaos-metrics')).toContainText('Estimated Lyapunov')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  }finally{await page.close()}
})
