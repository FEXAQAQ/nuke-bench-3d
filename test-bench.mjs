import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1120,height:740}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
 await page.goto(process.env.URL||'http://127.0.0.1:5180',{waitUntil:'networkidle'})
 await page.getByText('正式跑分',{exact:true}).click()
 await page.locator('.primary:enabled').waitFor()
 await page.screenshot({path:'test-official.png'})
 await page.locator('.primary').click()
 await page.waitForTimeout(1800)
 assert.deepEqual(await page.locator('#world').evaluate(c=>[c.width,c.height]),[1920,1080])
 await page.locator('.report').waitFor({timeout:94000})
 console.log(await page.locator('.report').innerText())
 await page.screenshot({path:'test-bench-report.png'})
 const dl=page.waitForEvent('download')
 await page.getByText('匯出 CSV',{exact:false}).click()
 let text=''
 for await(const part of await (await dl).createReadStream())text+=part
 const rows=text.trim().split('\n').slice(1).map(line=>line.trim().split(','))
 const times=rows.map(row=>Number(row[1])).sort((a,b)=>b-a)
 const fps=v=>1000*v.length/v.reduce((a,b)=>a+b,0)
 const score=10000*(.8*fps(times)+.2*fps(times.slice(0,Math.ceil(times.length*.01))))/60
 assert.equal(rows[0][13],'official')
 assert.equal(rows[0][19],'60')
 assert.equal(rows[0][9],'true')
 assert.ok(Number(rows[0][25])>0)
 console.log('CPU / GPU probes',rows[0].slice(25))
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nuke-bench.history.v2')).length),1)
 assert.ok(Math.abs(score-Number(rows[0][8]))<2)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
