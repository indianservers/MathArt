import {expect,test} from '@playwright/test'
import {experimentPath,experiments} from '../src/registry.ts'
test('all experiment routes render offline with real pixels and presets',async({page,context})=>{
  await page.goto('/')
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:25000}).toBe(true)
  await context.setOffline(true)
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  test.setTimeout(300_000)
  for(const e of experiments){
    await page.goto(experimentPath(e))
    await expect(page.getByRole('heading',{name:e.name,exact:true})).toBeVisible()
    const view=page.locator('.viewport canvas')
    await expect.poll(()=>view.evaluate((node:HTMLCanvasElement)=>{
      const ctx=node.getContext('2d')!,data=ctx.getImageData(0,0,node.width,node.height).data
      const colors=new Set<number>()
      for(let i=0;i<data.length;i+=136)colors.add(data[i]*65536+data[i+1]*256+data[i+2])
      return colors.size
    }),{timeout:15000}).toBeGreaterThan(9)
    await expect(page.locator('.preset-grid button')).toHaveCount(6)
    await expect(page.locator('.katex-error')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})
test('search, controls, save, reload, favorite, PNG/SVG/JSON and offline',async({page,context})=>{
  await page.goto('/')
  await expect(page.locator('.global-search')).toBeVisible()
  await page.keyboard.press('Control+k')
  await page.getByRole('textbox',{name:'Search MATHVERSE',exact:true}).fill('maurer')
  await page.getByRole('link',{name:/Maurer Rose/}).click()
  const input=page.getByRole('spinbutton',{name:'Angular step (degrees) value'})
  await input.fill('41')
  await expect(input).toHaveValue('41')
  await page.getByTitle('Play',{exact:true}).click()
  await expect(page.getByTitle('Pause',{exact:true})).toBeVisible()
  await page.getByTitle('Pause',{exact:true}).click()
  await page.getByTitle('Favorite',{exact:true}).click()
  await page.getByRole('button',{name:'Save',exact:true}).click()
  await page.getByRole('textbox',{name:'Creation name'}).fill('Maurer test design')
  await page.getByRole('button',{name:'Save creation',exact:true}).click()
  await expect(page.locator('.toast')).toContainText('Creation saved')
  await page.getByRole('button',{name:'Export',exact:true}).click()
  for(const format of ['PNG','SVG','JSON']){
    const pending=page.waitForEvent('download',{timeout:10000})
    await page.getByRole('button',{name:format,exact:true}).click()
    const exported=await pending
    expect(exported.suggestedFilename()).toBe('maurer-rose.'+format.toLowerCase())
    await exported.saveAs(test.info().outputPath(exported.suggestedFilename()))
  }
  await page.getByRole('button',{name:'Close',exact:true}).click()
  await page.goto('/creations')
  await expect(page.getByRole('heading',{name:'Maurer test design'})).toBeVisible()
  await page.locator('input[type=file]').setInputFiles(test.info().outputPath('maurer-rose.json'))
  await expect(page.locator('.toast')).toContainText('Configuration imported')
  await page.getByRole('link',{name:'Maurer test design'}).click()
  await expect(page.getByRole('spinbutton',{name:'Angular step (degrees) value'})).toHaveValue('41')
  await page.goto('/favorites')
  await expect(page.getByRole('heading',{name:'Maurer Rose'})).toBeVisible()
  await page.evaluate(async()=>{await navigator.serviceWorker.ready})
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:25000}).toBe(true)
  await context.setOffline(true)
  await page.goto('/experiment/mandelbulb')
  await expect(page.getByRole('heading',{name:'Mandelbulb',exact:true})).toBeVisible()
  await page.goto('/creations')
  await expect(page.getByRole('heading',{name:'Maurer test design'})).toBeVisible()
})
test('home and studio at every requested viewport',async({page})=>{
  for(const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1366,768],[1920,1080]]){
    await page.setViewportSize({width,height})
    for(const route of ['/','/experiment/rose-curves']){
      await page.goto(route)
      await expect(page.locator('h1')).toBeVisible()
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
    if(width<700){
      await page.getByRole('button',{name:'Parameters',exact:true}).click()
      await expect(page.getByRole('spinbutton',{name:'Frequency ratio (k) value'})).toBeVisible()
      await page.locator('.section-toggle').filter({hasText:'Parameters'}).click()
      const canvas=page.locator('.viewport canvas')
      await canvas.scrollIntoViewIfNeeded()
      const box=(await canvas.boundingBox())!
      const x=box.x+box.width/2,y=box.y+box.height/2
      const before=await canvas.evaluate((node:HTMLCanvasElement)=>node.toDataURL())
      const cdp=await page.context().newCDPSession(page)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-30,y,id:1},{x:x+30,y,id:2}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-55,y,id:1},{x:x+65,y,id:2}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await expect.poll(()=>canvas.evaluate((node:HTMLCanvasElement)=>node.toDataURL()).then(value=>value!==before)).toBe(true)
      await cdp.detach()
    }
  }
})




test('fractal views can be booked and CPU rendering remains available',async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type:string,...args:unknown[]){
      if(type.startsWith('webgl'))return null
      return Reflect.apply(original,this,[type,...args])
    } as typeof original
  })
  await page.goto('/experiment/mandelbrot')
  await page.getByRole('button',{name:'Save current view'}).click()
  await page.getByRole('textbox',{name:'View name'}).fill('Boundary study')
  await page.getByRole('button',{name:'Save view',exact:true}).click()
  await expect(page.locator('.toast')).toContainText('View bookmarked')
  await page.reload()
  await expect(page.getByRole('button',{name:'Boundary study',exact:true})).toBeVisible()
  await page.goto('/experiment/mandelbulb')
  const view=page.locator('.viewport canvas')
  await expect.poll(()=>view.evaluate((node:HTMLCanvasElement)=>{
    const pixels=node.getContext('2d')!.getImageData(0,0,node.width,node.height).data
    const reds=new Set<number>()
    for(let i=0;i<pixels.length;i+=184)reds.add(pixels[i])
    return reds.size
  })).toBeGreaterThan(9)
})

test('spirograph layers survive saving and loading',async({page})=>{
  await page.goto('/experiment/hypotrochoid')
  await page.getByRole('button',{name:'Add Layer',exact:true}).click()
  await page.getByRole('textbox',{name:'Layer 1 name'}).fill('Violet lattice')
  await page.getByRole('combobox',{name:'Violet lattice blending'}).selectOption('lighter')
  await page.getByRole('button',{name:'Save',exact:true}).click()
  await page.getByRole('textbox',{name:'Creation name'}).fill('Layer study')
  await page.getByRole('button',{name:'Save creation',exact:true}).click()
  await expect(page.locator('.toast')).toContainText('Creation saved')
  await page.goto('/creations')
  await page.getByRole('link',{name:'Layer study',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'Layer 1 name'})).toHaveValue('Violet lattice')
  await expect(page.getByRole('combobox',{name:'Violet lattice blending'})).toHaveValue('lighter')
})


test('new studio navigation works offline and renders desktop and mobile layouts',async({page,context})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:25000}).toBe(true)
  await context.setOffline(true)
  for(const slug of ['nature','number-theory','waves','symmetry']){
    await page.setViewportSize({width:1440,height:900})
    await page.goto('/'+slug)
    await expect(page.locator('.experiment-card')).toHaveCount(8)
    await page.locator('.experiment-card img').first().waitFor()
    await page.screenshot({path:test.info().outputPath(slug+'.png')})
    await page.setViewportSize({width:390,height:844})
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.locator('.experiment-card .card-art').first().click()
    await expect(page.locator('.viewport canvas')).toBeVisible({timeout:15000})
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
    await expect(page.locator('.parameters.mobile-open')).toBeVisible()
  }
})
test('audio starts explicitly, exports WAV, and closes on navigation',async({page})=>{
  await page.addInitScript(()=>{
    const ctor=window.AudioContext
    const audit={started:0,closed:0}
    Object.assign(window,{audioAudit:audit})
    window.AudioContext=class extends ctor{
      constructor(){super();audit.started++}
      close(){audit.closed++;return super.close()}
    }
  })
  await page.goto('/waves/beat-frequency')
  const audit=()=>page.evaluate(()=>(window as unknown as {audioAudit:{started:number;closed:number}}).audioAudit)
  await expect(page.getByRole('button',{name:'Listen',exact:true})).toBeVisible()
  expect(await audit()).toEqual({started:0,closed:0})
  await page.getByRole('button',{name:'Listen',exact:true}).click()
  await expect(page.getByRole('button',{name:'Mute',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Mute',exact:true}).click()
  await expect(page.getByRole('button',{name:'Unmute',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Export',exact:true}).click()
  const [file]=await Promise.all([page.waitForEvent('download',{timeout:10000}),page.getByRole('button',{name:'WAV',exact:true}).click()])
  expect(file.suggestedFilename()).toBe('beat-frequency.wav')
  await page.getByRole('button',{name:'Close',exact:true}).click()
  await page.getByRole('link',{name:'Wave Superposition',exact:true}).click()
  await expect.poll(async()=>(await audit()).closed).toBe(1)
  expect((await audit()).started).toBe(1)
})
test('Phase 2 comparison, motion and presets persist offline',async({page,context})=>{
  await page.goto('/nature/phyllotaxis')
  await page.getByRole('button',{name:'Animation & comparison'}).click()
  await page.getByRole('button',{name:'Enable animator'}).click()
  await page.getByRole('button',{name:'Capture current configuration'}).click()
  await page.getByRole('combobox',{name:'Right preset'}).selectOption('1')
  await page.getByRole('button',{name:'Save',exact:true}).click()
  await page.getByRole('textbox',{name:'Creation name'}).fill('Angle comparison')
  await page.getByRole('button',{name:'Save creation',exact:true}).click()
  await expect(page.locator('.toast')).toContainText('Creation saved')
  await page.getByText('Manage presets',{exact:true}).click()
  await page.getByRole('textbox',{name:'Preset name'}).fill('My seed arrangement')
  await page.getByRole('button',{name:'Save current preset',exact:true}).click()
  await expect(page.getByText('My seed arrangement',{exact:true})).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:25000}).toBe(true)
  await context.setOffline(true)
  await page.goto('/creations')
  await page.getByRole('link',{name:'Angle comparison',exact:true}).click()
  await expect(page.getByRole('heading',{name:'Sunflower Phyllotaxis',exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Animation & comparison'}).click()
  await expect(page.getByRole('button',{name:'Disable animator'})).toBeVisible()
  await expect(page.getByRole('slider',{name:'B · Divergence angle (degrees)'})).toHaveValue('90')
})



