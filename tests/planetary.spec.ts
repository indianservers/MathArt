import {expect,test,type Locator,type Page} from '@playwright/test'
import {experimentPath,experiments} from '../src/registry.ts'
import {planetaryExtensionStart} from '../src/planetary-registry.ts'

test('remembers the body label setting across planetary pages and refresh',async({page})=>{
  await page.goto('/experiment/venus-rose')
  const checkbox=page.getByRole('checkbox',{name:'Show body labels'})
  await expect(checkbox).toBeChecked()
  await checkbox.uncheck()
  await page.goto('/planetary/tidal-locking')
  await expect(checkbox).not.toBeChecked()
  await page.reload()
  await expect(checkbox).not.toBeChecked()
  await checkbox.check()
  await page.goto('/experiment/venus-rose')
  await expect(checkbox).toBeChecked()
  await page.reload()
  await expect(checkbox).toBeChecked()
})

for(const [route,body] of [['/experiment/venus-rose','Venus'],['/planetary/tidal-locking','Moon']]){
  test('toggles '+body+' labels in both canvas views',async({page})=>{
    await page.setViewportSize({width:1440,height:900})
    await page.addInitScript(()=>{
      const fillText=CanvasRenderingContext2D.prototype.fillText
      CanvasRenderingContext2D.prototype.fillText=function(text,x,y,maxWidth){
        this.canvas.dataset.drawnLabels=(this.canvas.dataset.drawnLabels??'')+'|'+text
        fillText.call(this,text,x,y,maxWidth)
      }
    })
    await page.goto(route)
    const viewport=page.locator('.viewport[data-orbit-camera], .sun-stage-content .viewport').first()
    const canvas=viewport.locator('canvas').first()
    const visual=page.getByRole('button',{name:'Visual Options',exact:true})
    if(await visual.getAttribute('aria-expanded')==='false')await visual.click()
    const checkbox=page.getByRole('checkbox',{name:'Show body labels'})
    const drawn=async()=>await canvas.getAttribute('data-drawn-labels')??''
    const image=()=>canvas.evaluate((element:HTMLCanvasElement)=>element.toDataURL())
    for(const view of ['2D','3D']){
      await viewport.getByRole('button',{name:view,exact:true}).click()
      await expect.poll(drawn).toContain('|'+body)
      const before=await image()
      await canvas.evaluate(element=>delete element.dataset.drawnLabels)
      await checkbox.uncheck()
      await expect.poll(image).not.toBe(before)
      expect(await drawn()).not.toContain('|'+body)
      await checkbox.check()
      await expect.poll(drawn).toContain('|'+body)
    }
    if(body==='Venus'){
      await checkbox.uncheck()
      await page.getByRole('group',{name:'View from'}).getByRole('button',{name:'Milky Way',exact:true}).click()
      const cosmicToggle=page.getByRole('region',{name:'View controls'}).getByRole('checkbox',{name:'Show body labels'})
      const cosmicCanvas=page.getByRole('img',{name:'Sun orbiting the Milky Way’s galactic center'})
      await expect(cosmicToggle).not.toBeChecked()
      expect(await cosmicCanvas.getAttribute('data-drawn-labels')??'').not.toContain('|Sun')
      await cosmicToggle.check()
      await expect(cosmicCanvas).toHaveAttribute('data-drawn-labels',/\|Sun/)
    }
  })
}

for(const mobile of [false,true]){
  const viewport=mobile?{width:390,height:844}:{width:1440,height:900}
  test.describe(mobile?'Planetary Studio on mobile':'Planetary Studio on desktop',()=>{
    test.use({viewport,isMobile:mobile,hasTouch:mobile})

    test('shows distinct previews and clears empty results in place',async({page})=>{
      await page.goto('/planetary')
      await expect(page.locator('.experiment-card')).toHaveCount(19)
      await expect(page.getByLabel('Dimension')).toHaveCount(0)

      const images=new Set<string|null>()
      for(const [name,label] of [['Rose of Venus','Earth–Venus · 8 years'],['Planetary Curve Stitching','Earth–Mars'],['Orbital Resonance','3:2 period ratio']]){
        const preview=page.locator('#library').getByRole('link',{name:'Open '+name,exact:true})
        await preview.scrollIntoViewIfNeeded()
        await expect(preview.getByText(label,{exact:true})).toBeVisible()
        const image=preview.locator('img')
        await expect.poll(()=>image.evaluate(node=>(node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
        images.add(await image.getAttribute('src'))
      }
      expect(images.size).toBe(3)

      const search=page.getByRole('textbox',{name:'Search 19 planetary experiments'})
      await page.getByLabel('Difficulty').selectOption('Advanced')
      await search.fill('venus')
      await expect(page.getByRole('heading',{name:'No matching experiments'})).toBeVisible()
      await page.getByRole('button',{name:'Clear filters'}).click()
      await expect(page).toHaveURL(/\/planetary$/)
      await expect(search).toHaveValue('')
      await expect(search).toBeFocused()
      await expect(page.getByLabel('Difficulty')).toHaveValue('')
      await expect(page.locator('.experiment-card')).toHaveCount(19)

      await page.goto('/explore')
      await expect(page.getByLabel('Dimension')).toBeVisible()
    })

    test('opens cards, restores discovery state, and links to planetary lessons',async({page})=>{
      if(!mobile)await page.setViewportSize({...viewport,height:680})
      await page.goto('/planetary')
      const cards=page.locator('.planetary-card')
      const search=page.getByRole('textbox',{name:'Search 19 planetary experiments'})
      const sort=page.getByLabel('Sort')
      await expect(page.getByRole('button',{name:'Search Mathverse',exact:true})).toBeVisible()
      await expect(page.getByText('Planetary Geometry · 2D',{exact:true})).toHaveCount(1)
      await expect(sort.locator('option:checked')).toHaveText('Recommended order')
      await expect(cards.first().getByRole('heading')).toHaveText('Rose of Venus')
      await expect(cards.nth(1).getByRole('heading')).toHaveText('Earth–Moon Orbital Stitching')
      await expect(cards.nth(8).getByRole('heading')).toHaveText('Three-Body Problem')
      await expect(cards.last().getByRole('heading')).toHaveText('Exoplanet Transit Light Curves')
      await expect(cards.locator('.formula')).toHaveCount(0)
      await expect(cards.first().getByRole('link')).toHaveCount(1)
      await expect(cards.first().getByText('Open experiment',{exact:true})).toBeVisible()
      const favorite=cards.first().getByRole('button',{name:'Add favorite: Rose of Venus'})
      await favorite.click()
      await expect(cards.first().getByRole('button',{name:'Remove favorite: Rose of Venus'})).toHaveAttribute('aria-pressed','true')
      await expect(page).toHaveURL(/\/planetary$/)

      await page.getByLabel('Show formulas').check()
      await expect(cards.locator('.formula')).toHaveCount(19)
      await page.getByLabel('Difficulty').selectOption('Intermediate')
      await search.fill('planetary')
      await sort.selectOption('name')
      await page.getByRole('button',{name:'List view'}).click()
      const stitching=cards.filter({has:page.getByRole('heading',{name:'Planetary Curve Stitching',exact:true})})
      const summary=stitching.getByText(/Switch from a Sun-centered view/)
      await summary.scrollIntoViewIfNeeded()
      await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
      await summary.scrollIntoViewIfNeeded()
      const scrollY=await page.evaluate(()=>window.scrollY)
      expect(scrollY).toBeGreaterThan(0)
      await summary.click()
      await expect(page.getByRole('heading',{name:'Planetary Curve Stitching',exact:true})).toBeVisible()
      await page.goBack()
      await expect(search).toHaveValue('planetary')
      await expect(page.getByLabel('Difficulty')).toHaveValue('Intermediate')
      await expect(sort).toHaveValue('name')
      await expect(page.getByRole('button',{name:'List view'})).toHaveAttribute('aria-pressed','true')
      await expect(page.getByLabel('Show formulas')).toBeChecked()
      await expect.poll(async()=>Math.abs(await page.evaluate(()=>window.scrollY)-scrollY)).toBeLessThanOrEqual(2)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(viewport.width)

      await summary.click()
      await page.locator('.breadcrumbs').getByRole('link',{name:'Planetary Studio'}).click()
      await expect(search).toHaveValue('planetary')
      await expect(page.getByRole('button',{name:'List view'})).toHaveAttribute('aria-pressed','true')

      await page.getByRole('link',{name:'Planetary lessons',exact:true}).click()
      for(const heading of ['Orbital stitching and timing','Kepler’s laws and apparent motion','Gravity and interacting bodies']){
        await expect(page.getByRole('heading',{name:heading})).toBeVisible()
      }
      await page.getByRole('link',{name:/Kepler’s Elliptical Orbits/}).click()
      await expect(page.getByRole('heading',{name:'What the variables mean'})).toBeVisible()
    })

    test('plays the rose through once and keeps workspace actions reachable',async({page})=>{
      const errors:string[]=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/experiment/venus-rose')
      const canvas=page.getByRole('img',{name:'Rose of Venus simulation'})
      await expect(canvas).toBeVisible()
      const watch=page.getByRole('button',{name:'Watch it form'})
      const timeline=page.getByRole('slider',{name:'Timeline'})
      const caption=page.locator('.canvas-caption')
      await expect(caption).toContainText('835 visible connections')
      await expect(timeline).toHaveValue('1')

      const actions=page.getByRole('button',{name:'Actions',exact:true})
      const switcher=page.getByLabel('Switch experiment')
      const save=page.getByRole('button',{name:'Save',exact:true})
      if(mobile){
        const bounds=(await canvas.boundingBox())!
        expect(bounds.y).toBeLessThan(viewport.height*.36)
        expect(bounds.y+bounds.height).toBeLessThan(viewport.height)
        await expect(switcher).toBeVisible()
        await expect(save).toBeHidden()
        await actions.click()
        await expect(actions).toHaveAttribute('aria-expanded','true')
        for(const name of ['Randomize','Restore defaults','Favorite','Save','Export']){
          await expect(page.getByRole('button',{name,exact:true})).toBeVisible()
        }
        await page.keyboard.press('Escape')
        await expect(actions).toBeFocused()
        await expect(save).toBeHidden()
        await actions.click()
      }else{
        await expect(actions).toBeHidden()
        await expect(page.getByRole('navigation',{name:'Category experiments'})).toBeVisible()
      }
      await save.click()
      await expect(page.getByRole('textbox',{name:'Creation name'})).toBeVisible()
      await page.getByRole('button',{name:'Cancel',exact:true}).click()

      await page.getByLabel('Animation speed').selectOption('4')
      await watch.click()
      await expect(page.getByTitle('Pause',{exact:true})).toBeVisible()
      await expect.poll(async()=>Number(await timeline.inputValue())).toBeLessThan(.5)
      await expect.poll(async()=>Number(await timeline.inputValue())).toBeGreaterThan(.1)
      await expect(page.getByTitle('Play',{exact:true})).toBeVisible({timeout:8000})
      await expect(timeline).toHaveValue('1')
      await expect(caption).toContainText('835 visible connections')
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(viewport.width)

      if(mobile){
        await switcher.selectOption({label:'Multi-Planet Mandala'})
        await expect(page.getByRole('heading',{name:'Multi-Planet Mandala',exact:true})).toBeVisible()
      }
      expect(errors).toEqual([])
    })

    test('scrubs in years, steps through individual connections, and compares presets',async({page})=>{
      await page.goto('/experiment/venus-rose')
      const timeline=page.getByRole('slider',{name:'Timeline'})
      const caption=page.locator('.canvas-caption')
      await expect(timeline).toHaveAttribute('aria-valuetext','15.99 of 15.99 Earth years')
      await expect(page.locator('.year-ticks span')).toHaveCount(7)
      await page.getByRole('button',{name:'Restart playback'}).click()
      await expect(timeline).toHaveAttribute('aria-valuetext','0.00 of 15.99 Earth years')
      await page.getByRole('button',{name:'Next connection'}).click()
      await expect(caption).toContainText('2 visible connections')
      await page.getByRole('button',{name:'Previous connection'}).click()
      await expect(caption).toContainText('1 visible connection')
      await page.getByRole('button',{name:/First mean synodic cycle/}).click()
      await expect(timeline).toHaveAttribute('aria-valuetext','1.60 of 15.99 Earth years')
      await page.getByRole('button',{name:'Zoom in'}).click()
      await page.getByRole('button',{name:'Fit view'}).click()
      await expect(timeline).toHaveAttribute('aria-valuetext','1.60 of 15.99 Earth years')
      const sixteen=page.locator('.preset-grid').getByRole('button',{name:/Sixteen-year trace/})
      await expect(sixteen).toContainText('Duration (years) → 16.2')
      await sixteen.click()
      await expect(sixteen).toHaveAttribute('aria-pressed','true')
      await expect(timeline).toHaveAttribute('aria-valuetext','16.20 of 16.20 Earth years')
      if(mobile)await page.getByRole('button',{name:'Actions',exact:true}).click()
      await page.getByRole('button',{name:'Restore defaults'}).click()
      await expect(timeline).toHaveAttribute('aria-valuetext','15.99 of 15.99 Earth years')
    })

    test('edits active Mandala planets while keeping the mobile canvas visible',async({page})=>{
      await page.goto('/experiment/planetary-mandala')
      if(mobile){
        await expect(page.getByText('Drag to pan · Pinch to zoom')).toBeVisible()
        await page.getByRole('button',{name:'Parameters',exact:true}).click()
        const canvas=(await page.locator('.viewport canvas').boundingBox())!
        const sheet=(await page.getByRole('complementary',{name:'Parameters'}).boundingBox())!
        expect(canvas.y+canvas.height).toBeLessThan(sheet.y)
        await page.getByRole('button',{name:'Expand sheet'}).click()
        await expect(page.getByRole('button',{name:'Compact sheet'})).toHaveAttribute('aria-expanded','true')
      }
      await expect(page.getByLabel('Planet 5',{exact:true})).toHaveCount(0)
      await expect(page.getByLabel('Custom pair start')).toHaveCount(0)
      await page.getByLabel('Planet count value').fill('3')
      await expect(page.getByLabel('Planet 4',{exact:true})).toHaveCount(0)
      await page.getByLabel('Connection mode').selectOption({label:'Custom pair'})
      const end=page.getByLabel('Custom pair end')
      await expect(end.locator('option')).toHaveText(['Venus (planet 1)','Earth (planet 2)','Mars (planet 3)'])
      await end.selectOption({label:'Earth (planet 2)'})
      await expect(end).toHaveValue('2')
      if(mobile){
        await page.getByRole('button',{name:'Compact sheet'}).click()
        await page.keyboard.press('Escape')
        await expect(page.getByRole('button',{name:'Parameters',exact:true})).toHaveAttribute('aria-expanded','false')
      }
    })

    test('shows equal swept areas and compares gravity drift at equal durations',async({page})=>{
      await page.goto('/experiment/kepler-orbits')
      const wedges=page.getByRole('region',{name:'Equal areas in equal times'})
      await expect(wedges).toContainText('labeled focus')
      const values=wedges.locator('dd')
      await expect(values).toHaveText(['29.05 days · 0.2088 square units','29.05 days · 0.2088 square units'])
      await page.locator('.preset-grid').getByRole('button',{name:/^Circle/}).click()
      await expect(values).toHaveText(['29.05 days · 0.2500 square units','29.05 days · 0.2500 square units'])

      await page.goto('/experiment/three-body')
      await page.getByText('What is absolute drift?',{exact:true}).click()
      await expect(page.getByText(/Energy is measured in mass/)).toBeVisible()
      await page.getByRole('button',{name:'Compare time steps'}).click()
      const comparison=page.getByLabel('Energy drift comparison')
      await expect(comparison.locator('dt')).toHaveText(['Step 0.00500','Step 0.00250'])
      await expect(comparison.locator('dd')).toHaveText([/energy units at 9.000 time units/,/energy units at 9.000 time units/])
      const firstDrift=await comparison.locator('dd').first().innerText()
      if(mobile)await page.getByRole('button',{name:'Parameters',exact:true}).click()
      await page.getByLabel('Maximum time step value').fill('0.01')
      if(mobile)await page.getByRole('button',{name:'Close parameters',exact:true}).click()
      await page.getByRole('button',{name:'Compare time steps'}).click()
      await expect(comparison.locator('dt')).toHaveText(['Step 0.0100','Step 0.00500'])
      await expect(comparison.locator('dd').first()).not.toHaveText(firstDrift)
    })
  })
}

test('new Planetary experiments update through timeline steps and presets',async({page})=>{
  await page.goto('/planetary')
  await page.getByRole('link',{name:'Open When Does Venus Transit?',exact:true}).click()
  const caption=page.locator('.canvas-caption')
  await expect(caption).toContainText('Transit path intersects the Sun')
  await page.getByRole('button',{name:'Next conjunction',exact:true}).click()
  await expect(caption).toContainText('Conjunction 2 of 6')
  await expect(caption).toContainText('Pass misses the Sun')
  await page.getByRole('button',{name:'Previous conjunction',exact:true}).click()
  await expect(caption).toContainText('Transit path intersects the Sun')

  await page.goto('/planetary/exoplanet-transit-light-curves')
  await expect(caption).toContainText('Current brightness 95.16%')
  const timeline=page.getByRole('slider',{name:'Timeline'})
  await timeline.fill('0')
  await expect(caption).toContainText('Current brightness 100.00%')
  await page.getByRole('button',{name:/Missed transit/}).click()
  await expect(caption).toContainText('Maximum dip 0.00%')
})

async function checkOrbitToggle(page:Page,mobile:boolean){
  const panel=page.getByRole('complementary',{name:'Parameters'})
  const canvas=page.locator('.viewport canvas')
  const controls=page.locator('.viewport').getByRole('group',{name:'Canvas view',exact:true})
  const view2d=controls.getByRole('button',{name:'2D',exact:true})
  const view3d=controls.getByRole('button',{name:'3D',exact:true})
  const timeline=page.getByRole('slider',{name:'Timeline',exact:true})
  const time=await timeline.inputValue()
  await expect(view2d).toHaveAttribute('aria-pressed','true')
  const before=await canvas.evaluate((element:HTMLCanvasElement)=>element.toDataURL())
  await view3d.click()
  await expect(view3d).toHaveAttribute('aria-pressed','true')
  await expect.poll(()=>canvas.evaluate((element:HTMLCanvasElement)=>element.toDataURL())).not.toBe(before)
  await expect(timeline).toHaveValue(time)
  if(mobile)await page.getByRole('button',{name:'Parameters',exact:true}).click()
  const elevation=panel.getByRole('slider',{name:'Camera elevation (°)',exact:true})
  await elevation.press('End')
  await expect(elevation).toHaveValue('90')
  if(mobile)await panel.getByRole('button',{name:'Close parameters'}).click()

  await canvas.scrollIntoViewIfNeeded()
  const frame=(await canvas.boundingBox())!
  const start={x:frame.x+frame.width*.4,y:frame.y+frame.height*.45}
  if(mobile){
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:start.x+75,y:start.y}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await cdp.detach()
    await page.getByRole('button',{name:'Parameters',exact:true}).click()
  }else{
    await page.mouse.move(start.x,start.y)
    await page.mouse.down()
    await page.mouse.move(start.x+75,start.y,{steps:6})
    await page.mouse.up()
  }
  await expect(panel.getByRole('slider',{name:'Camera azimuth (°)',exact:true})).not.toHaveValue('28')
  if(mobile)await panel.getByRole('button',{name:'Close parameters'}).click()
  await view2d.click()
  await expect(view2d).toHaveAttribute('aria-pressed','true')
  await expect(timeline).toHaveValue(time)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(mobile?390:1440)
}

for(const mobile of [false,true]){
  test.describe(mobile?'New Planetary experiments on mobile':'New Planetary experiments on desktop',()=>{
    test.use({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})

    test('original experiments switch and rotate on the canvas',async({page})=>{
      for(const experiment of experiments.filter(e=>e.category.slug==='planetary'&&e.id<planetaryExtensionStart)){
        await page.goto(experimentPath(experiment))
        if('orbitView' in experiment.defaults){
          await expect(page.locator('.canvas-caption span').first()).toBeVisible()
          await checkOrbitToggle(page,mobile)
        }else await expect(page.getByRole('group',{name:'Canvas view',exact:true})).toHaveCount(0)
      }
    })

    test('cards, controls, playback, presets and 3D camera work',async({page})=>{
      test.setTimeout(120_000)
      const errors:string[]=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/planetary')
      for(const experiment of experiments.slice(planetaryExtensionStart)){
        const card=page.getByRole('link',{name:'Open '+experiment.name,exact:true})
        await card.scrollIntoViewIfNeeded()
        await expect(card.locator('img')).toBeVisible()
        await card.click()
        await expect(page.getByRole('heading',{name:experiment.name,exact:true})).toBeVisible()
        const caption=page.locator('.canvas-caption')
        await expect(caption.locator('span').first()).toBeVisible()
        const initial=await caption.innerText()

        const panel=page.getByRole('complementary',{name:'Parameters'})
        if(mobile)await page.getByRole('button',{name:'Parameters',exact:true}).click()
        const parameter=experiment.controls[0]
        const slider=panel.getByRole('slider',{name:parameter.label,exact:true})
        await slider.press(parameter.value===parameter.min?'End':'Home')
        await expect(slider).toHaveValue(String(parameter.value===parameter.min?parameter.max:parameter.min))
        if(mobile)await panel.getByRole('button',{name:'Close parameters'}).click()

        const timeline=page.getByRole('slider',{name:'Timeline',exact:true})
        await timeline.fill('.23')
        await expect.poll(()=>caption.innerText()).not.toBe(initial)
        await page.getByRole('button',{name:'Play',exact:true}).click()
        await expect.poll(()=>timeline.inputValue()).not.toBe('0.23')
        await page.getByRole('button',{name:'Pause',exact:true}).click()
        await page.locator('.preset-grid button').nth(1).click()
        await expect(page.locator('.preset-grid button').nth(1)).toHaveAttribute('aria-pressed','true')
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(mobile?390:1440)

        if('orbitView' in experiment.defaults)await checkOrbitToggle(page,mobile)
        else await expect(page.getByRole('group',{name:'Canvas view',exact:true})).toHaveCount(0)
        await page.locator('.breadcrumbs').getByRole('link',{name:'Planetary Studio'}).click()
      }
      expect(errors).toEqual([])
    })
  })
}


async function observeCameraTransition(button:Locator,target:number){
  const probe=await button.evaluateHandle((element,targetPitch)=>{
    const elevation=document.querySelector<HTMLInputElement>('#range-cameraElevation')!
    const timeline=document.querySelector<HTMLInputElement>('input[aria-label="Timeline"]')!
    const source=element.closest('.viewport')!.querySelector('canvas')!
    const thumbnail=document.createElement('canvas')
    thumbnail.width=48;thumbnail.height=32
    const context=thumbnail.getContext('2d')!
    return {done:new Promise<{intermediate:number;rendered:number;timelineStable:boolean}>(resolve=>{
      element.addEventListener('click',()=>{
        const initialPitch=+elevation.value,time=timeline.value,started=performance.now()
        const angles=new Set<number>(),rendered=new Set<string>()
        let timelineStable=true
        const sample=(now:number)=>{
          const pitch=+elevation.value
          timelineStable&&=timeline.value===time
          if(pitch!==initialPitch&&pitch!==targetPitch){
            angles.add(pitch)
            context.drawImage(source,0,0,thumbnail.width,thumbnail.height)
            rendered.add(thumbnail.toDataURL())
          }
          if(pitch===targetPitch||now-started>1800){
            resolve({intermediate:angles.size,rendered:rendered.size,timelineStable})
          }else requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      },{once:true})
    })}
  },target)
  await button.click()
  const result=await probe.evaluate(state=>state.done)
  await probe.dispose()
  expect(result.intermediate).toBeGreaterThan(1)
  expect(result.rendered).toBeGreaterThan(1)
  expect(result.timelineStable).toBe(true)
}

for(const mobile of [false,true]){
  test.describe(mobile?'Canvas camera presets on mobile':'Canvas camera presets on desktop',()=>{
    test.use({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})

    test('applies Top, Side, Isometric and Reset Camera without moving the timeline',async({page})=>{
      await page.goto('/planetary/eclipse-shadow-lab')
      const viewport=page.locator('.viewport')
      const views=viewport.getByRole('group',{name:'Canvas view',exact:true})
      const camera=viewport.getByRole('group',{name:'3D camera',exact:true})
      const canvas=viewport.locator('canvas')
      const image=()=>canvas.evaluate((element:HTMLCanvasElement)=>element.toDataURL())
      const timeline=page.getByRole('slider',{name:'Timeline',exact:true})
      await timeline.fill('.38')
      await expect(camera).toHaveCount(0)
      const planar=await image()
      await views.getByRole('button',{name:'3D',exact:true}).click()
      const panel=page.getByRole('complementary',{name:'Parameters'})
      const azimuth=panel.getByRole('slider',{name:'Camera azimuth (°)',exact:true})
      const elevation=panel.getByRole('slider',{name:'Camera elevation (°)',exact:true})
      await expect.poll(image).not.toBe(planar)
      const initial=await image()
      for(const [name,yaw,pitch] of [['Top','0','90'],['Side','90','0'],['Isometric','45','35.264']]){
        const previous=await image()
        const button=camera.getByRole('button',{name,exact:true})
        await observeCameraTransition(button,Number(pitch))
        await expect(button).toHaveAttribute('aria-pressed','true')
        await expect.poll(image).not.toBe(previous)
        if(mobile)await page.getByRole('button',{name:'Parameters',exact:true}).click()
        await expect(azimuth).toHaveValue(yaw)
        await expect(elevation).toHaveValue(pitch)
        if(mobile)await panel.getByRole('button',{name:'Close parameters'}).click()
        await expect(timeline).toHaveValue('0.38')
      }
      await viewport.getByRole('button',{name:'Zoom in',exact:true}).click()
      await observeCameraTransition(camera.getByRole('button',{name:'Reset Camera',exact:true}),26)
      await expect(timeline).toHaveValue('0.38')
      await expect(camera.locator('button[aria-pressed="true"]')).toHaveCount(0)
      await expect.poll(image).toBe(initial)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(mobile?390:1440)
      await views.getByRole('button',{name:'2D',exact:true}).click()
      await expect(camera).toHaveCount(0)
    })
  })
}

for(const mobile of [false,true]){
  test.describe(mobile?'Auto Rotate on mobile':'Auto Rotate on desktop',()=>{
    test.use({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})

    test('rotates the camera at different speeds independently of playback',async({page})=>{
      await page.goto('/planetary/eclipse-shadow-lab')
      const viewport=page.locator('.viewport')
      const timeline=page.getByRole('slider',{name:'Timeline',exact:true})
      const toggle=viewport.getByRole('button',{name:'Auto Rotate',exact:true})
      const speed=viewport.getByRole('combobox',{name:'Camera rotation speed',exact:true})
      const yaw=page.locator('#range-cameraAzimuth')
      const readAngle=async()=>Number(await yaw.inputValue())
      const angleDelta=(from:number,to:number)=>(to-from+360)%360
      const readProgress=()=>page.evaluate(async()=>{
        const input=document.querySelector<HTMLInputElement>('#range-cameraAzimuth')!
        const start=Number(input.value)
        await new Promise(resolve=>setTimeout(resolve,400))
        return (Number(input.value)-start+360)%360
      })

      await timeline.fill('.38')
      await expect(toggle).toHaveCount(0)
      await viewport.getByRole('button',{name:'3D',exact:true}).click()
      await speed.selectOption('15')
      const canvas=viewport.locator('canvas')
      const image=()=>canvas.evaluate((element:HTMLCanvasElement)=>element.toDataURL())
      const initial=await image()
      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-pressed','true')
      const slow=await readProgress()
      expect(slow).toBeGreaterThan(0)
      await expect.poll(image).not.toBe(initial)
      await expect(timeline).toHaveValue('0.38')

      await speed.selectOption('120')
      const fast=await readProgress()
      expect(fast).toBeGreaterThan(slow*2)
      await expect(timeline).toHaveValue('0.38')

      const angle=await readAngle()
      await page.getByRole('button',{name:'Play',exact:true}).click()
      await expect.poll(()=>timeline.inputValue()).not.toBe('0.38')
      await expect.poll(async()=>angleDelta(angle,await readAngle())).toBeGreaterThan(0)
      await page.getByRole('button',{name:'Pause',exact:true}).click()
      const paused=await timeline.inputValue()
      const before=await readAngle()
      await expect.poll(async()=>angleDelta(before,await readAngle())).toBeGreaterThan(0)
      await expect(timeline).toHaveValue(paused)

      await toggle.click()
      await expect(toggle).toHaveAttribute('aria-pressed','false')
      const stopped=await readAngle()
      expect(await readProgress()).toBe(0)
      expect(await readAngle()).toBe(stopped)

      await toggle.click()
      await viewport.getByRole('button',{name:'Reset Camera',exact:true}).click()
      await expect(toggle).toHaveAttribute('aria-pressed','false')
      await expect(yaw).toHaveValue('28')
      await expect(timeline).toHaveValue(paused)
      await toggle.click()
      await viewport.getByRole('button',{name:'2D',exact:true}).click()
      await expect(toggle).toHaveCount(0)
      await viewport.getByRole('button',{name:'3D',exact:true}).click()
      await expect(toggle).toHaveAttribute('aria-pressed','false')
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(mobile?390:1440)
    })
  })
}
