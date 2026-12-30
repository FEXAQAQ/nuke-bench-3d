import {intro,release,site,origin} from './scene'
import {front,wave} from './districts'

// A separate envelope for each layer keeps the mechanical release distinct
// from the air rush. All voices run on the same audio clock.
export function sound(level:number){
  const ctx=new AudioContext()
  void ctx.resume()
  const master=effects(ctx,level)
  return ()=>{master.gain.setTargetAtTime(0,ctx.currentTime,.009);setTimeout(()=>void ctx.close(),55)}
}
function effects(ctx:BaseAudioContext,level:number){
  const master=ctx.createGain(),limit=ctx.createDynamicsCompressor()
  master.gain.value=.49
  limit.threshold.value=-12
  limit.ratio.value=6
  master.connect(limit).connect(ctx.destination)
  const start=ctx.currentTime
  const noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
  const pcm=noise.getChannelData(0)
  for(let i=0;i<pcm.length;i++)pcm[i]=Math.random()*2-1
  type Cue=[number,number]
  function envelope(param:AudioParam,points:Cue[]){
    param.setValueAtTime(points[0][1],start+points[0][0])
    for(const [time,value] of points.slice(1))param.linearRampToValueAtTime(value,start+time)
  }
  function layer(type:BiquadFilterType|'tone',freq:Cue[],gain:Cue[],pan=0,q=.7){
    const at=start+gain[0][0],end=start+gain[gain.length-1][0]
    const volume=ctx.createGain(),stereo=ctx.createStereoPanner()
    stereo.pan.value=pan
    envelope(volume.gain,gain)
    volume.connect(stereo).connect(master)
    if(type==='tone'){
      const voice=ctx.createOscillator()
      envelope(voice.frequency,freq)
      voice.connect(volume)
      voice.start(at);voice.stop(end)
    }else{
      const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
      src.buffer=noise
      src.loop=true
      src.playbackRate.value=.82+Math.random()*.36
      filter.type=type
      filter.Q.value=q
      envelope(filter.frequency,freq)
      src.connect(filter).connect(volume)
      src.start(at,Math.random()*2);src.stop(end)
    }
  }
  function hit(t:number,hz:number,g:number,duration:number,pan=0,q=1){
    layer('bandpass',[[t,hz],[t+duration,hz*.65]],[[t,0],[t+.006,g],[t+duration*.28,g*.3],[t+duration,0]],pan,q)
  }
  const a=release,b=intro
  for(const side of [-1,1]){
    layer('lowpass',[[0,380],[a,530],[a+.8,140],[a+2,69]],
      [[0,0],[.19,1.65],[a,1.75],[a+.42,.84],[a+2,0]],side*.67)
    for(const hz of [55,110,166,332]){
      const f=hz+side*.57
      layer('tone',[[0,f],[a,f*1.022],[a+1.3,f*.68]],
        [[0,0],[.2,6/hz],[a,7/hz],[a+.37,3/hz],[a+1.3,0]],side*.51)
    }
    const gust:Cue[]=[[0,0],[.38,.07],[a,.29],[a+.16,.9]]
    for(let t=a+.34;t<b-.23;t+=.095+Math.random()*.13){
      const u=(t-a)/(b-a)
      gust.push([t,(.54+u*.6)*(.77+.38*Math.random())])
    }
    gust.push([b-.16,1.04],[b-.024,0])
    layer('lowpass',[[0,210],[a,620],[a+.18,1160],[4.3,1730],[5.26,740],[5.88,2160],[b,3350]],gust,side*.84)
    layer('bandpass',[[a,115],[3,210],[5,340],[b,460]],gust,side*.5,1.4)
    hit(4.97+side*.08,2240,.28,.9,side*.71)
    hit(a+side*.036,1880,.62,.125,side*.32,2)
    hit(a+.06+side*.026,374,.95,.24,side*.45)
  }
  hit(.54,170,.77,.21)
  hit(a,90,2.2,.37)
  hit(a+.13,4600,.23,.08)
  hit(b+.058,4100,1.55,.31)
  hit(b+.086,690,3.1,1.43)
  layer('tone',[[b,96],[b+.19,54],[b+1.2,38],[b+3,33]],
    [[b,0],[b+.12,.74],[b+.77,.34],[b+3,0]])
  for(const side of [-1,1]){
    layer('lowpass',[[b,810],[b+.7,254],[b+8,87]],
      [[b,0],[b+.15,3.3],[b+1.7,2.15],[b+5,.87],[b+9.95,0]],side*.8)
    for(let i=0;i<4;i++)hit(b+.31+i*.41+side*.068,320-i*41,1.1/(1+i),1.55,side*.76)
  }
  const collapse=b+(site===0?.18:(origin+12)/front[level])
  for(let i=0;i<24+level*6;i++){
    const time=collapse+Math.random()*5.4
    const pan=Math.random()*1.8-.9
    hit(time,160+Math.random()*510,.67,.24+Math.random()*.42,pan)
    hit(time+.024,1800+Math.random()*2700,.17,.06+Math.random()*.14,pan,2.4)
  }
  if(site!==0){
    const shore=b+origin/wave[level]
    hit(shore+.12,510,.98,1.8)
    layer('bandpass',[[shore,1500],[shore+3,580]],[[shore,0],[shore+.78,.52],[shore+5,0]],.32,.44)
  }
  return master
}

// Render the existing effect layers once so that seeks do not retrigger past cues.
export function movieSound(level:number){
  const offline=new OfflineAudioContext(2,17*44100,44100)
  effects(offline,level)
  const ctx=new AudioContext()
  void ctx.resume()
  let buffer:AudioBuffer|undefined,voice:AudioBufferSourceNode|undefined
  let epoch=0,offset=0,speed=1
  void offline.startRendering().then(data=>{buffer=data}).catch(()=>{})
  function stop(){
    voice?.stop()
    voice=undefined
  }
  function sync(time:number,rate:number,muted:boolean){
    if(muted||time>=17){stop();return}
    if(!buffer||ctx.state!=='running')return
    if(voice&&rate===speed&&Math.abs(time-offset-(ctx.currentTime-epoch)*speed)<.15)return
    stop()
    voice=ctx.createBufferSource()
    voice.buffer=buffer
    voice.playbackRate.value=speed=rate
    voice.connect(ctx.destination)
    epoch=ctx.currentTime
    offset=time
    voice.start(0,time)
  }
  return {sync,close(){stop();void ctx.close()}}
}
