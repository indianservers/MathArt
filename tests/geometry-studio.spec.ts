import {expect,test} from '@playwright/test'
import {experimentPath,experiments} from '../src/registry.ts'

test('3D Geometry Lab applies the new workspace to every model',async({page})=>{
  test.setTimeout(120_000)
  const models=experiments.filter(model=>model.category.slug==='geometry-3d')
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.goto('/geometry-3d')
  await expect(page.locator('.geometry-shell .experiment-card')).toHaveCount(models.length)
  for(const model of models){
    await page.goto(experimentPath(model))
    await expect(page.getByRole('heading',{name:model.name,exact:true})).toBeVisible()
    await expect(page.getByRole('img',{name:model.name+' simulation'})).toBeVisible()
    await expect(page.getByRole('region',{name:'Camera and rotation'})).toBeVisible()
    await expect(page.getByRole('heading',{name:'Surface Options'})).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('camera, surface overlays and the 4K export use the current geometry settings',async({page})=>{
  await page.goto('/geometry-3d/mobius-strip')
  await page.getByRole('group',{name:'Camera presets'}).getByRole('button',{name:'Top',exact:true}).click()
  await expect(page.getByRole('button',{name:'Orthographic',exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(page.getByRole('slider',{name:'Camera elevation'})).toHaveValue('89')
  await page.getByRole('slider',{name:'Camera roll'}).press('End')
  await expect(page.getByRole('slider',{name:'Camera roll'})).toHaveValue('180')
  const settings=page.getByRole('group',{name:'Geometry settings tabs'})
  await settings.getByRole('button',{name:'Shading'}).click()
  await page.getByRole('combobox',{name:'Material',exact:true}).selectOption({label:'Metallic'})
  await settings.getByRole('button',{name:'Display'}).click()
  await page.getByRole('checkbox',{name:'Floor grid'}).uncheck()
  await page.getByRole('checkbox',{name:'Wireframe'}).check()
  await page.getByRole('checkbox',{name:'Show normals'}).check()
  await page.getByRole('checkbox',{name:'Transparent',exact:true}).check()
  await page.getByRole('checkbox',{name:'Contours'}).check()
  await page.getByRole('button',{name:'Export',exact:true}).click()
  const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'JSON',exact:true}).click()])
  const jsonStream=await json.createReadStream()
  const chunks=[]
  for await(const chunk of jsonStream)chunks.push(chunk)
  const config=JSON.parse(Buffer.concat(chunks).toString())
  expect(config.params).toEqual(expect.objectContaining({projection:1,pitch:89,roll:180,material:1}))
  expect(config.display).toEqual(expect.objectContaining({meshGrid:false,meshWireframe:true,meshNormals:true,meshTransparent:true,meshContours:true}))
  const [png]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'PNG',exact:true}).click()])
  const pngStream=await png.createReadStream()
  const data=[]
  for await(const chunk of pngStream)data.push(chunk)
  expect(Buffer.concat(data).readUInt32BE(16)).toBe(3840)
  expect(Buffer.concat(data).readUInt32BE(20)).toBe(2160)
})

test('mobile surface selection and camera controls work without horizontal overflow',async({browser})=>{
  const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true})
  try{
    await page.goto('/geometry-3d/mobius-strip')
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
    await page.getByRole('combobox',{name:'Choose 3D model'}).selectOption('tesseract')
    await expect(page.getByRole('img',{name:'Tesseract / 4D Hypercube simulation'})).toBeVisible()
    await page.getByRole('group',{name:'Camera presets'}).getByRole('button',{name:'Isometric'}).click()
    await expect(page.getByRole('button',{name:'Orthographic',exact:true})).toHaveAttribute('aria-pressed','true')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320)
  }finally{await page.close()}
})
