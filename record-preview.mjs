import {chromium} from 'playwright-core'
import {writeFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 await page.addInitScript(()=>{
   const connect=AudioNode.prototype.connect
   AudioNode.prototype.connect=function(out,...rest){
     if(out===this.context.destination&&window.trailer){
       const bus=this.context.createMediaStreamDestination()
       connect.call(this,bus)
       window.trailer.addTrack(bus.stream.getAudioTracks()[0])
     }
     return connect.call(this,out,...rest)
   }
 })
 await page.goto('http://127.0.0.1:5180',{waitUntil:'networkidle'})
 await page.locator('.primary:enabled').waitFor()
 await page.getByRole('button',{name:'沿海',exact:true}).click()
 await page.evaluate(()=>{ window.trailer=document.querySelector('#world').captureStream(30) })
 await page.locator('.primary').click()
 const data=await page.evaluate(async()=>{



   if(!window.trailer.getAudioTracks().length)throw Error('missing audio')
   const rec=new MediaRecorder(window.trailer,{mimeType:'video/webm; codecs=vp8,opus',videoBitsPerSecond:7000000})
   const chunks=[]
   rec.ondataavailable=e=>chunks.push(e.data)
   const finished=new Promise(resolve=>rec.onstop=resolve)
   rec.start()
   await new Promise(resolve=>setTimeout(resolve,13100))
   rec.stop()
   await finished
   const reader=new FileReader()
   const encoded=new Promise(resolve=>reader.onload=()=>resolve(reader.result))
   reader.readAsDataURL(new Blob(chunks))
   return (await encoded).split(',')[1]
 })
 await writeFile('coastal-flight.webm',Buffer.from(data,'base64'))
 await page.goto('about:blank')
 const meta=await page.evaluate(async data=>{
   const v=document.createElement('video')
   v.muted=true
   v.src=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),x=>x.charCodeAt(0))],{type:'video/webm'}))
   await v.play()
   await new Promise(r=>setTimeout(r,630))
   return [v.videoWidth,v.videoHeight,v.currentTime,v.webkitAudioDecodedByteCount]
 },data)
 console.log(meta)
}finally{await browser.close()}
