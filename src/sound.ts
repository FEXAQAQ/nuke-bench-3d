// Created only from a user gesture. Stop all scheduled voices together on cancel.
import {front,wave} from './districts'
export function sound(level:number){
  const ctx=new AudioContext()
  void ctx.resume()
  const master=ctx.createGain()
  master.gain.value=.38
  const limiter=ctx.createDynamicsCompressor()
  master.connect(limiter).connect(ctx.destination)
  const start=ctx.currentTime
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
  const samples=noise.getChannelData(0)
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  function rumble(delay:number,duration:number,hz:number,volume:number,attack:number){
    const at=start+delay
    const src=ctx.createBufferSource()
    src.buffer=noise
    src.loop=true
    const filter=ctx.createBiquadFilter()
    filter.type='lowpass'
    filter.frequency.setValueAtTime(hz,at)
    filter.frequency.exponentialRampToValueAtTime(110,at+duration)
    const gain=ctx.createGain()
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(volume,at+attack)
    gain.gain.exponentialRampToValueAtTime(.001,at+duration)
    src.connect(filter).connect(gain).connect(master)
    src.start(at)
    src.stop(at+duration)
  }
  function sweep(delay:number,duration:number,from:number,to:number,volume:number,pan:number){
    const voice=ctx.createOscillator(),env=ctx.createGain(),stereo=ctx.createStereoPanner()
    const at=start+delay
    voice.frequency.setValueAtTime(from,at)
    voice.frequency.exponentialRampToValueAtTime(to,at+duration)
    env.gain.setValueAtTime(0,at)
    env.gain.linearRampToValueAtTime(volume,at+Math.min(duration*.18,.08))
    env.gain.exponentialRampToValueAtTime(.0001,at+duration)
    stereo.pan.setValueAtTime(pan,at)
    stereo.pan.linearRampToValueAtTime(-pan,at+duration)
    voice.connect(env).connect(stereo).connect(master)
    voice.start(at)
    voice.stop(at+duration)
  }
  rumble(0,3.9,1200,.55,1.9)
  sweep(.12,3.62,176,68,.13,-.82)
  sweep(2.02,1.88,1460,262,.09,-.3)
  const shore=4+16/wave[level]
  const collapse=4+28/front[level]
  for(let i=0;i<12+level*4;i++){
    const time=collapse+i*.19
    rumble(time,.6,1300+i%4*420,.34,.012)
    sweep(time,.4,95+i%3*33,47,.16,Math.sin(i))
    for(let j=0;j<3;j++)sweep(time+.032*j,.12,1700+((i+j)*731)%2200,930,.029,Math.sin(i))
  }
  sweep(shore+.47,1.1,390,54,.21,.54)
  rumble(shore+.3,2.28,450,.85,.085)
  rumble(4.08,2,5600,1.5,.018)
  rumble(4.15,9.8,420,3.6,.34)
  rumble(shore,8,1600,1.05,1.2)
  const bass=ctx.createOscillator()
  const amp=ctx.createGain()
  bass.frequency.setValueAtTime(135,start+4.08)
  bass.frequency.exponentialRampToValueAtTime(49-level*5,start+4.93)
  amp.gain.setValueAtTime(0,start+4.08)
  amp.gain.linearRampToValueAtTime(.84,start+4.11)
  amp.gain.exponentialRampToValueAtTime(.001,start+7.8)
  bass.connect(amp).connect(master)
  bass.start(start+4.08)
  bass.stop(start+7.8)
  return ()=>{master.gain.setTargetAtTime(0,ctx.currentTime,.009);setTimeout(()=>void ctx.close(),55)}
}
