import {expect,test} from '@playwright/test'
import {experimentPath,experiments} from '../src/registry.ts'

test('the Waves & Sound Lab landing and all eight experiments share the new controls',async({page})=>{
  const models=experiments.filter(model=>model.category.slug==='waves')
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('/waves')
  await expect(page.locator('.waves-shell .experiment-card')).toHaveCount(models.length)
  for(const model of models){
    await page.goto(experimentPath(model))
    await expect(page.getByRole('img',{name:model.name+' simulation'})).toBeVisible()
    await expect(page.getByRole('heading',{name:model.name,exact:true})).toBeVisible()
    await expect(page.getByRole('group',{name:'Wave control sections'})).toBeVisible()
    await expect(page.getByRole('heading',{name:'Live Equation'})).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Chladni toggles the display, updates live modes, and connects to the lesson',async({page})=>{
  await page.goto('/waves/chladni')
  await expect(page.getByRole('button',{name:'Sand Pattern'})).toHaveAttribute('aria-pressed','true')
  const canvas=page.getByRole('img',{name:'Chladni Figures simulation'})
  const pixels=()=>canvas.evaluate((node:HTMLCanvasElement)=>[...node.getContext('2d')!.getImageData(node.width/2,node.height/2,3,3).data].join(','))
  const before=await pixels()
  await page.getByRole('button',{name:'Vibration Field'}).click()
  await expect(page.getByRole('button',{name:'Vibration Field'})).toHaveAttribute('aria-pressed','true')
  await expect.poll(pixels).not.toBe(before)
  await page.getByLabel('Mode m value').fill('6')
  await expect(page.locator('.wave-stage-heading')).toContainText('(6, 3)')
  await page.getByRole('button',{name:'Equation',exact:true}).click()
  await expect(page.locator('.wave-control-equation .katex')).toBeVisible()
  await page.getByRole('button',{name:'Controls',exact:true}).click()
  await page.getByRole('button',{name:'Run',exact:true}).click()
  await expect(page.locator('.wave-quick-actions').getByRole('button',{name:'Pause',exact:true})).toBeEnabled()
  await page.locator('.wave-quick-actions').getByRole('button',{name:'Pause',exact:true}).click()
  await page.getByRole('button',{name:'Start Lesson'}).click()
  await expect(page.locator('#wave-lesson').getByRole('heading',{name:'Try this',exact:true})).toBeVisible()
})

test('mobile wave controls and experiment navigation stay accessible',async({browser})=>{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  try{
    await page.goto('/waves/chladni')
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
    await expect(page.getByRole('slider',{name:'Audio frequency (Hz)'})).toBeVisible()
    await expect(page.getByRole('button',{name:'Listen',exact:true})).toBeVisible()
    await page.getByRole('button',{name:'Close parameters'}).click()
    await page.getByRole('navigation',{name:'Wave topics'}).getByRole('link',{name:'Beat Frequencies'}).click()
    await expect(page.getByRole('img',{name:'Beat Frequency simulation'})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
  }finally{await page.close()}
})
