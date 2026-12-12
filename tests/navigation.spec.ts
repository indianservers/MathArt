import {expect,test} from '@playwright/test'
import {experimentPath,experiments,groups} from '../src/registry.ts'

test('main menu links every studio and experiment and opens the current branch',async({page})=>{
  await page.goto('/')
  const menu=page.getByRole('navigation',{name:'Main navigation'})
  for(const {slug} of groups){
    const links=await menu.locator('#menu-'+slug+' a').evaluateAll(items=>items.map(item=>item.getAttribute('href')))
    expect(links).toEqual(['/'+slug,...experiments.filter(e=>e.category.slug===slug).map(experimentPath)])
  }

  const explore=menu.getByRole('button',{name:'Explore',exact:true})
  await explore.focus()
  await page.keyboard.press('Enter')
  await expect(explore).toHaveAttribute('aria-expanded','true')
  const planetary=menu.getByRole('button',{name:'Planetary Studio',exact:true})
  await planetary.click()
  await menu.getByRole('link',{name:'Planetary Curve Stitching',exact:true}).click()
  await expect(page).toHaveURL(/\/experiment\/planetary-stitching$/)
  await expect(planetary).toHaveAttribute('aria-expanded','true')
  await expect(menu.getByRole('link',{name:'Planetary Curve Stitching',exact:true})).toHaveAttribute('aria-current','page')
  await expect(menu.locator('[aria-current=page]')).toHaveCount(1)

  await page.getByRole('button',{name:'Collapse sidebar'}).click()
  await menu.getByRole('button',{name:'Create',exact:true}).click()
  await menu.getByRole('link',{name:'Formula Lab',exact:true}).click()
  await expect(page).toHaveURL(/\/formula-lab$/)
  await expect(menu.getByRole('link',{name:'Formula Lab',exact:true})).toHaveAttribute('aria-current','page')

  await page.goto('/planetary/earth-moon-stitching')
  await expect(menu.getByRole('link',{name:'Earth–Moon Orbital Stitching',exact:true})).toBeInViewport()
})

test('mobile drawer opens, restores focus on Escape, and closes after following a submenu link',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/')
  const trigger=page.getByRole('button',{name:'Open navigation'})
  await trigger.click()
  await expect(page.getByRole('button',{name:'Close navigation'})).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveAttribute('aria-expanded','false')

  await trigger.click()
  const menu=page.getByRole('navigation',{name:'Main navigation'})
  await menu.getByRole('button',{name:'Library',exact:true}).click()
  await menu.getByRole('link',{name:'Collections',exact:true}).click()
  await expect(page).toHaveURL(/\/collections$/)
  await expect(menu).toBeHidden()
  await trigger.click()
  await expect(menu.getByRole('link',{name:'Collections',exact:true})).toHaveAttribute('aria-current','page')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390)
})
