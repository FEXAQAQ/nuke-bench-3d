import {chromium} from 'playwright-core'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:960,height:640}})
 page.on('pageerror',console.error)
 page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text())})
 await page.goto('http://127.0.0.1:5180',{waitUntil:'networkidle'})
 await page.screenshot({path:'test-city.png'})
 await page.locator('.primary').click()
 await page.waitForTimeout(6800)
 await page.screenshot({path:'test-wave.png'})
 await page.getByText('返回主畫面').waitFor()
 console.log(await page.locator('body').innerText())
 await page.getByText('返回主畫面').click()
 await page.setViewportSize({width:390,height:844})
 await page.waitForTimeout(1200)
 await page.screenshot({path:'test-mobile.png'})
}finally{await browser.close()}
