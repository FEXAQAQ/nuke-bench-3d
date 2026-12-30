import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1120,height:740}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
  await page.goto(process.env.URL||'http://127.0.0.1:5180',{waitUntil:'networkidle'})
  const shot=name=>page.screenshot({path:'test-film-'+name+'.png'})
  await page.getByRole('button',{name:/Tsar Bomba/}).click()
  await shot('home')
  assert.ok(await page.locator('.launch').evaluate(el=>el.scrollWidth<=el.clientWidth&&el.clientHeight<65))
  await page.getByRole('button',{name:/電影模式/}).click()
  await page.getByText('暫停',{exact:true}).click()
  await page.getByRole('button',{name:/音效開/}).click()
  await page.getByRole('button',{name:/靜音/}).click()
  const slider=page.getByRole('slider')
  for(const [name,s] of [['sky',3],['bay',8.6],['street',12.5],['fall',16.7],['dust',18],['wide',25],['rewind',12.5],['end',27]]){
    await slider.evaluate((el,value)=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value)
      el.dispatchEvent(new Event('input',{bubbles:true}))
    },s)
    await page.waitForTimeout(600)
    await shot(name)
  }
  await page.getByText('重播',{exact:true}).click()
  await page.waitForTimeout(700)
  assert.ok(Number(await slider.inputValue())<2)
  await page.getByText('返回選單').click()
  assert.equal(await page.evaluate(()=>localStorage.getItem('nuke-bench.history.v2')),null)
  assert.ok(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('borough.glb')&&e.decodedBodySize>5000)))
  await page.setViewportSize({width:390,height:844})
  await page.reload({waitUntil:'networkidle'})
  await page.getByRole('button',{name:/電影模式/}).click()
  await page.waitForTimeout(700)
  assert.ok(await page.locator('.movie').evaluate(el=>el.scrollWidth<=el.clientWidth))
  await shot('mobile')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
