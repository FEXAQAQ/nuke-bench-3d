import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1120,height:720}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.log(msg.text())}})
 await page.goto(process.env.URL||'http://127.0.0.1:5180',{waitUntil:'networkidle'})
 await page.locator('.primary:enabled').waitFor()
 const shot=async n=>page.screenshot({path:'test-archive-'+n+'.png'})
 await page.getByText('預覽城市').click()
 await page.getByText('都會區全景',{exact:false}).click()
 await page.waitForTimeout(550)
 await shot('metro')
 await page.getByText('返回模型選擇',{exact:false}).click()
 await page.getByText('歷史核試 Top 10').click()
 const list=page.locator('.models button')
 assert.equal(await list.count(),10)
 for(let i=9;i>=0;i--){
   await list.nth(i).click()
   assert.equal(await page.locator('.model-name').innerText(),await list.nth(i).locator('span').innerText())
 }
 await page.waitForTimeout(350)
 await shot('home')
 await page.locator('.primary').click()
 const start=Date.now()
 for(const t of [12700,13700,15100,16500]){
   await page.waitForTimeout(Math.max(0,t-(Date.now()-start)))
   await shot(t)
 }
 await page.getByText('災後巡覽').click()
 await page.getByRole('button',{name:'全景'}).click()
 await page.waitForTimeout(500)
 await shot('wide')
 await page.getByText('返回報告').click()
 await page.getByText('返回主畫面').click()
 await page.setViewportSize({width:390,height:844})
 await page.getByText('歷史核試 Top 10').click()
 await page.waitForTimeout(350)
 await shot('phone')
 for(let i=0;i<10;i++){
   await list.nth(i).click()
   assert.equal(await page.locator('.model-name').innerText(),await list.nth(i).locator('span').innerText())
 }
 assert.ok(await page.locator('.lobby').evaluate(el=>el.scrollWidth<=el.clientWidth))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
