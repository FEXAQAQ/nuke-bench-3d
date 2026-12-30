import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge'})
try{
  const page=await browser.newPage()
  await page.goto('http://127.0.0.1:5180/src/sound.ts')
  const blocks=await page.evaluate(async()=>{
    const {sound}=await import('/src/sound.ts')
    const ctx=new OfflineAudioContext(2,48000*17,48000)
    window.AudioContext=function(){return ctx}
    sound(1)
    const out=await ctx.startRendering()
    const left=out.getChannelData(0),right=out.getChannelData(1)
    return Array.from({length:17},(_,i)=>{
      let sum=0,peak=0,side=0
      for(let j=i*48000;j<(i+1)*48000;j++){
        sum+=left[j]**2+right[j]**2
        side+=Math.abs(left[j]-right[j])
        peak=Math.max(peak,Math.abs(left[j]),Math.abs(right[j]))
      }
      return {rms:Math.sqrt(sum/96000),peak,side:side/48000}
    })
  })
  assert.ok(blocks.every(b=>b.rms>0&&b.peak<=1&&b.side>0))
  console.log(blocks.map(b=>Math.round(b.rms*1000)),Math.max(...blocks.map(b=>b.peak)))
}finally{await browser.close()}
