import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:960,height:640}})
 const errors=[]
 page.on('pageerror',error=>{errors.push(error);console.error(error)})
 page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text())}})
 await page.goto('http://127.0.0.1:5180',{waitUntil:'networkidle'})
 await page.screenshot({path:'test-city.png'})
 const level=Number(process.env.LEVEL || (process.env.EXTREME?4:2))
 const levels=process.env.ALL?[1,2,3,4]:[level]
 for(const index of levels){
   await page.locator('nav button').nth(index-1).click()
   await page.locator('.primary').click()
   const start=Date.now()
   for(const [name,ms] of [['flight',2450],['burst',4770],['wave',7000],['debris',11000]]){
     await page.waitForTimeout(Math.max(0,ms-(Date.now()-start)))
     await page.screenshot({path:'test-'+name+'-lv'+index+'.png'})
   }
   await page.getByText('返回主畫面').waitFor()
   assert.match(await page.locator('section').innerText(),/平均 .* FPS/)
   await page.screenshot({path:'test-report-'+index+'.png'})
   assert.match(await page.locator('aside').innerText(),/衝擊 [1-9]\d*\s+湧浪 [1-9]/)
   assert.match(await page.locator('aside').innerText(),/外圍受損 [1-9]\d* 棟/)
   assert.deepEqual(errors,[])
   console.log(await page.locator('body').innerText())
   await page.getByText('返回主畫面').click()
 }
 await page.setViewportSize({width:390,height:844})
 await page.reload({waitUntil:"networkidle"})
 await page.waitForTimeout(1200)
 await page.screenshot({path:'test-mobile.png'})
 await page.getByText('Tsar Bomba').click()
 await page.locator('.primary').click()
 await page.waitForTimeout(5300)
 const mobileStats=await page.locator('aside').innerText()
 console.log(mobileStats)
 assert.ok(Number(mobileStats.match(/([\d.]+)K TRIS/)?.[1])<=150)
 await page.getByText('停止測試').click()
 await page.waitForTimeout(450)
 assert.doesNotMatch(await page.locator('aside').innerText(),/受損|湧浪/)
 await page.getByLabel(/減弱閃光/).check()
 await page.getByLabel('爆炸音效').uncheck()
 await page.locator('.primary').click()
 await page.waitForTimeout(5500)
 await page.screenshot({path:'test-quiet.png'})
 await page.getByText('停止測試').click()
 await page.getByText('沿海城市壓力測試').waitFor()
 assert.deepEqual(errors,[])
}finally{await browser.close()}
