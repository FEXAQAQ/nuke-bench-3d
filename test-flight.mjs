import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:960,height:640}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.log(msg.text())}})
 await page.goto('http://127.0.0.1:5180',{waitUntil:'networkidle'})
 await page.locator('.primary:enabled').waitFor()
 await page.screenshot({path:'test-selection.png'})
 for(const i of (process.env.SINGLE?[1]:[0,1,2])){
  const label=['城市中心','沿海','海面上'][i]
  await page.getByRole('button',{name:label,exact:true}).click()
  await page.locator('.primary').click()
  const start=Date.now()
  for(const t of [950,2520,3900,5390,6460,7600,9800]){
   await page.waitForTimeout(Math.max(0,t-(Date.now()-start)))
   await page.screenshot({path:'test-take-'+i+'-'+t+'.png'})
  }
  if(process.env.SINGLE)break
  await page.getByText('返回主畫面').waitFor()
  assert.ok((await page.locator('.preset').innerText()).includes(label))
  assert.match(await page.locator('.score strong').innerText(),/^[1-9]/)
  await page.getByText('返回主畫面').click()
  console.log(label,'ok')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
