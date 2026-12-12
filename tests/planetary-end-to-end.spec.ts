import {expect,test,type Locator} from '@playwright/test'
import {experiments,experimentPath} from '../src/registry.ts'

const planetary=experiments.filter(experiment=>experiment.category.slug==='planetary')
function expectRendered(canvas:Locator){
  return expect.poll(()=>canvas.evaluate((node:HTMLCanvasElement)=>{
    const pixels=node.getContext('2d')!.getImageData(0,0,node.width,node.height).data
    const colors=new Set<number>()
    for(let index=0;index<pixels.length;index+=148)colors.add((pixels[index]<<16)|(pixels[index+1]<<8)|pixels[index+2])
    return colors.size
  })).toBeGreaterThan(20)
}

for(const mobile of [false,true]){
  const viewport=mobile?{width:390,height:844}:{width:1440,height:900}
  test.describe(mobile?'Planetary end to end on mobile':'Planetary end to end on desktop',()=>{
    test.use({viewport,isMobile:mobile,hasTouch:mobile})

    test('opens every Planetary experiment and renders its canvas and presets',async({page})=>{
      test.setTimeout(120_000)
      const errors:string[]=[]
      page.on('pageerror',error=>errors.push(error.message))
      for(const experiment of planetary){
        await test.step(experiment.name,async()=>{
          await page.goto(experimentPath(experiment))
          await expect(page.getByRole('heading',{name:experiment.name,exact:true})).toBeVisible()
          await expectRendered(page.getByRole('img',{name:experiment.name+' simulation',exact:true}))
          await expect(page.locator('.preset-grid button')).toHaveCount(6)
          await expect(page.locator('.katex-error')).toHaveCount(0)
          expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(viewport.width)
        })
      }
      expect(errors).toEqual([])
    })

    test('saves an orbit, exports it, and restores a shared cosmic view offline',async({page,context})=>{
      test.setTimeout(90_000)
      await page.goto('/planetary')
      await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:25000}).toBe(true)
      await page.getByRole('button',{name:'Add favorite: Rose of Venus'}).click()
      await page.locator('#library').getByRole('link',{name:'Open Rose of Venus',exact:true}).click()
      const timeline=page.getByRole('slider',{name:'Timeline',exact:true})
      await timeline.fill('0.25')
      const action=async(name:string)=>{
        if(mobile)await page.getByRole('button',{name:'Actions',exact:true}).click()
        await page.getByRole('button',{name,exact:true}).click()
      }
      await action('Save')
      const name='Rose at one quarter'
      await page.getByRole('textbox',{name:'Creation name'}).fill(name)
      await page.getByRole('button',{name:'Save creation',exact:true}).click()
      await expect(page.locator('.toast')).toContainText('Creation saved')
      await action('Export')
      const dialog=page.getByRole('region',{name:'Export Studio'})
      for(const format of ['PNG','SVG','JSON']){
        const downloaded=page.waitForEvent('download')
        await dialog.getByRole('button',{name:format,exact:true}).click()
        expect((await downloaded).suggestedFilename()).toBe('venus-rose.'+format.toLowerCase())
      }
      await dialog.getByRole('button',{name:'Close',exact:true}).click()
      await page.goto('/creations')
      await page.getByRole('link',{name,exact:true}).click()
      await expect(timeline).toHaveValue('0.25')
      await page.goto('/favorites')
      await expect(page.getByRole('heading',{name:'Rose of Venus',exact:true})).toBeVisible()

      await page.getByRole('link',{name:'Open Rose of Venus',exact:true}).click()
      await page.getByRole('button',{name:'Zoom out to Milky Way',exact:true}).click()
      await page.getByRole('button',{name:/Half orbit ·/}).click()
      await page.getByRole('button',{name:'Zoom out to Local Group',exact:true}).click()
      await expect(page.getByRole('slider',{name:'Reference frame timeline'})).toHaveAttribute('aria-valuetext','115 million years / 1,000 million years')
      await page.getByRole('list',{name:'Galaxy legend'}).getByRole('button',{name:'Triangulum',exact:true}).click()
      await page.getByRole('button',{name:'Share view',exact:true}).click()
      const link=await page.getByRole('textbox',{name:'View link'}).inputValue()
      await context.setOffline(true)
      await page.goto(link)
      await expect(page.getByRole('region',{name:'Object inspection'})).toContainText('Triangulum')
      await expect(page.getByRole('button',{name:'Play motion'})).toBeVisible()
      await page.getByRole('group',{name:'View from'}).getByRole('button',{name:'Milky Way',exact:true}).click()
      await expectRendered(page.getByRole('img',{name:'Sun orbiting the Milky Way’s galactic center'}))
      await page.getByRole('group',{name:'View from'}).getByRole('button',{name:'Sun',exact:true}).click()
      await expect(page.getByRole('img',{name:'Rose of Venus simulation'})).toBeVisible()
      await page.getByText('Shared time · 115 million years',{exact:true}).click()
      await expect(page.getByRole('heading',{name:'Solar system at the shared time'})).toBeVisible()
      await expect(page.getByText('Shared time · 115 million years')).toBeVisible()
    })
  })
}
