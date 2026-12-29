// Created only from a user gesture. Stop all scheduled voices together on cancel.
export function sound(){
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
  rumble(0,4,1200,.55,1.9)
  rumble(4.08,2,5600,1.5,.018)
  rumble(4.15,9.8,420,3.6,.34)
  rumble(6.6,6.8,1600,.9,1.2)
  const bass=ctx.createOscillator()
  const amp=ctx.createGain()
  bass.frequency.setValueAtTime(135,start+4.08)
  bass.frequency.exponentialRampToValueAtTime(35,start+4.93)
  amp.gain.setValueAtTime(0,start+4.08)
  amp.gain.linearRampToValueAtTime(.84,start+4.11)
  amp.gain.exponentialRampToValueAtTime(.001,start+7.8)
  bass.connect(amp).connect(master)
  bass.start(start+4.08)
  bass.stop(start+7.8)
  return ()=>{void ctx.close()}
}
