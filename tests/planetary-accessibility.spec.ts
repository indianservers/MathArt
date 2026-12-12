import {expect,test,type Locator} from '@playwright/test'

async function expectTouchTarget(control:Locator){
  const box=await control.boundingBox()
  expect(box?.width).toBeGreaterThanOrEqual(44)
  expect(box?.height).toBeGreaterThanOrEqual(44)
}

for(const mobile of [false,true]){
  const viewport=mobile?{width:390,height:844}:{width:1440,height:900}
  test.describe(mobile?'Planetary accessibility on mobile':'Planetary accessibility on desktop',()=>{
    test.use({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})

    test('uses readable card text, ample targets, and a visible keyboard sequence',async({page})=>{
      await page.goto('/planetary')
      const search=page.getByRole('textbox',{name:/Search \d+ planetary experiments/})
      const grid=page.getByRole('button',{name:'Grid view'})
      const favorite=page.getByRole('button',{name:'Add favorite: Rose of Venus'})
      await expectTouchTarget(grid)
      await expectTouchTarget(page.getByRole('button',{name:'List view'}))
      await expectTouchTarget(favorite)
      await search.focus()
      await page.keyboard.press('Tab')
      await expect(page.getByLabel('Difficulty')).toBeFocused()
      await page.keyboard.press('Tab')
      const audio=page.getByRole('checkbox',{name:'Audio',exact:true})
      if(await audio.isVisible()){
        await expect(audio).toBeFocused()
        await page.keyboard.press('Tab')
      }
      await expect(page.getByLabel('Sort')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(grid).toBeFocused()
      await expect(grid).toHaveCSS('outline-width','3px')
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button',{name:'List view'})).toBeFocused()
      const formulas=page.getByLabel('Show formulas')
      await page.keyboard.press('Tab')
      await expect(formulas).toBeFocused()
      await page.keyboard.press('Space')
      const card=page.locator('.planetary-card').first()
      await expect(card.locator('.formula')).toHaveCSS('font-size','13px')
      await expect(card.locator('.planetary-card-footer')).toHaveCSS('color','rgb(56, 42, 85)')
      await page.keyboard.press('Tab')
      await expect(card.getByRole('link')).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(favorite).toBeFocused()
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(viewport.width)
    })

    test('keeps simulations paused, describes the orbit, and focuses the canvas controls',async({page})=>{
      await page.goto('/experiment/venus-rose')
      const canvas=page.getByRole('img',{name:'Rose of Venus simulation'})
      await expect(canvas).toHaveAccessibleDescription(/Bodies shown: Earth, Venus, Sun.*visible connections/)
      await expect(page.getByTitle('Play',{exact:true})).toBeVisible()
      const timeline=page.getByRole('slider',{name:'Timeline',exact:true})
      const initial=await timeline.inputValue()
      const zoom=page.getByRole('button',{name:'Zoom in',exact:true})
      for(const name of ['Zoom in','Zoom out','Fit view','Toggle grid','Fullscreen','Download canvas snapshot']){
        await expectTouchTarget(page.getByRole('button',{name,exact:true}))
      }
      await zoom.focus()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button',{name:'Zoom out',exact:true})).toBeFocused()
      await expect(page.getByRole('button',{name:'Zoom out',exact:true})).toHaveCSS('outline-color','rgb(255, 232, 139)')
      await expect(page.locator('.canvas-caption span').first()).toHaveCSS('font-size','11px')
      await expect(page.locator('.canvas-caption span').first()).toHaveCSS('background-color','rgb(17, 20, 43)')
      await page.getByText('Orbit legend and text summary',{exact:true}).click()
      await expect(page.locator('.orbit-accessibility li')).toHaveText([/Earth.*Circle, solid path/,/Venus.*Square, dashed path/,/Sun.*Triangle/])
      await expect(timeline).toHaveValue(initial)

      await page.getByRole('group',{name:'View from'}).getByRole('button',{name:'Milky Way',exact:true}).click()
      await expect(page.getByRole('button',{name:'Play motion'})).toBeVisible()
      const legend=page.getByRole('list',{name:'Galactic orbit legend'})
      await expectTouchTarget(legend.getByRole('button',{name:'Sun',exact:true}))
      if(mobile)await page.getByText('Motion and display settings',{exact:true}).click()
      await expect(page.getByLabel('Reduce motion')).toBeChecked()
      await page.emulateMedia({reducedMotion:'no-preference'})
      await expect(page.getByLabel('Reduce motion')).not.toBeChecked()
    })
  })
}
