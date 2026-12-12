import {expect,test} from '@playwright/test'
import {experiments,experimentPath} from '../src/registry.ts'

test('all eight number theory workspaces have live canvases and experiment navigation',async({page})=>{
  test.setTimeout(120_000)
  const models=experiments.filter(model=>model.category.slug==='number-theory')
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('/number-theory')
  await expect(page.locator('.number-shell .experiment-card')).toHaveCount(models.length)
  for(const model of models){
    await page.goto(experimentPath(model))
    await expect(page.getByRole('img',{name:model.name+' simulation'})).toBeVisible()
    await expect(page.getByRole('heading',{name:model.name,exact:true})).toBeVisible()
    await expect(page.getByRole('combobox',{name:'Switch number theory visualization'})).toHaveValue(experimentPath(model))
    await expect(page.getByRole('heading',{name:'Observed Patterns'})).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('modular insights, options, animation, notes and exports track current settings',async({page})=>{
  await page.goto('/experiment/modular-multiplication')
  const insights=page.getByRole('region',{name:'Pattern insights'})
  await expect(insights).toContainText('40 cycles')
  await expect(page.getByLabel('Circle points N value')).toHaveValue('400')
  await page.getByLabel('Multiplier k value').fill('172')
  await expect(insights).toContainText('gcd(k, N) = 4')
  await page.getByRole('button',{name:'Properties',exact:true}).click()
  await expect(insights).toContainText('Integer multiplier')
  await expect(insights).toContainText('172')
  await page.getByLabel('Highlight primes').uncheck()
  await page.getByRole('slider',{name:'Line opacity'}).press('Home')
  await page.getByRole('button',{name:'Start Exploring'}).click()
  await expect(page.getByRole('button',{name:'Pause',exact:true}).first()).toBeVisible()
  await page.getByRole('button',{name:'Pause',exact:true}).first().click()
  await page.getByRole('button',{name:'Notes',exact:true}).click()
  await page.getByRole('textbox',{name:'My notes'}).fill('Compare k = 172 against k = 173')
  await page.reload()
  await page.getByRole('button',{name:'Notes',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'My notes'})).toHaveValue('Compare k = 172 against k = 173')
  await page.getByRole('button',{name:'Open lesson',exact:true}).click()
  await expect(page.locator('#number-theory-lesson').getByRole('heading',{name:'Try this',exact:true})).toBeVisible()
  const [snapshot]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download canvas snapshot'}).click()])
  expect(snapshot.suggestedFilename()).toBe('modular-multiplication.png')
  expect(await snapshot.failure()).toBeNull()
})

test('mobile number theory controls and visualization switching stay accessible',async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  try{
    await page.goto('/experiment/modular-multiplication')
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
    await expect(page.getByRole('slider',{name:'Circle points N'})).toBeVisible()
    await page.getByRole('combobox',{name:'Switch number theory visualization'}).selectOption({label:'Ulam Prime Spiral'})
    const canvas=page.getByRole('img',{name:'Ulam Prime Spiral simulation'})
    await expect(canvas).toBeVisible()
    await canvas.click()
    await expect(page.getByRole('region',{name:'Pattern insights'})).toContainText('1 is neither prime nor composite')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  }finally{await page.close()}
})
