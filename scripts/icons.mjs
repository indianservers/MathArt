import { chromium } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
const svg=await readFile(new URL('../public/icon.svg',import.meta.url),'utf8')
const browser=await chromium.launch()
try{
  const page=await browser.newPage()
  for(const size of [192,512]){
    await page.setViewportSize({width:size,height:size})
    await page.setContent('<style>body{margin:0}img{display:block;width:100vw;height:100vh}</style><img src="data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')+'">')
    await page.locator('img').evaluate(image=>image.decode())
    await writeFile(new URL('../public/icon-'+size+'.png',import.meta.url),await page.screenshot({omitBackground:true}))
  }
}finally{await browser.close()}
