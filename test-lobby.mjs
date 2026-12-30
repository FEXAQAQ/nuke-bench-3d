import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:1440,height:900}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
await page.goto('http://127.0.0.1:5180',{waitUntil:'networkidle'})
await page.locator('.primary:enabled').waitFor()
await page.locator('.mini[data-drawn]').nth(3).waitFor()
const shot=async n=>{await page.waitForTimeout(420);await page.screenshot({path:'test-'+n+'.png'})}
await shot('lobby')
const view=page.locator('.object canvas')
const original=await view.screenshot()
const rect=await view.boundingBox()
await page.mouse.move(rect.x+100,rect.y+100)
await page.mouse.down()
await page.mouse.move(rect.x+225,rect.y+175,{steps:5})
await page.mouse.up()
await page.waitForTimeout(180)
assert.notDeepEqual(await view.screenshot(),original)
await page.getByRole('button',{name:'重設模型視角'}).click()
await page.waitForTimeout(180)
assert.deepEqual(await view.screenshot(),original)
for(let i=0;i<4;i++){
 await page.locator('.models button').nth(i).click()
 assert.equal(await page.locator('.model-name').innerText(),['W54','Little Boy','Castle Bravo','Tsar Bomba'][i])
 await shot('model'+i)
}
await page.getByText('預覽城市').click()
await shot('explore')
await page.getByText('返回模型選擇',{exact:false}).click()
await page.setViewportSize({width:390,height:844})
await shot('phone')
assert.equal(await page.locator('.lobby').evaluate(el=>el.scrollWidth<=el.clientWidth),true)
await page.setViewportSize({width:960,height:640})
await shot('laptop')
assert.deepEqual(errors,[])
}finally{await browser.close()}
