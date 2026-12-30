import {useEffect,useRef,useState} from 'react'
import {catalog} from './catalog'
import {movieSound} from './sound'
import {intro} from './scene'
import type {world} from './world'

// Linear footage through flight, slowed collapse sequence, then a wide reveal.
const duration=27
export function Cinema({audio,engine,model,location,quiet,back,exit}:{
  audio:boolean,engine:ReturnType<typeof world>,model:number,location:number,quiet:boolean,back:boolean,exit:()=>void
}){
  const [seconds,show]=useState(0),[paused,pause]=useState(false)
  const [muted,mute]=useState(!audio)
  const clock=useRef({time:0,paused:false,muted:!audio})
  const track=useRef<ReturnType<typeof movieSound>|null>(null)
  function enableSound(){
    if(!track.current&&window.AudioContext&&window.OfflineAudioContext){
      try{track.current=movieSound(catalog[model].tier)}catch{mute(clock.current.muted=true)}
    }
  }
  function toggle(){
    const c=clock.current
    if(c.time>=duration)c.time=0
    pause(c.paused=!c.paused)
    if(c.paused)track.current?.sync(0,1,true)
  }
  useEffect(()=>{
    const c=clock.current
    let frame=0,last=performance.now(),previous=Infinity,lastUI=0,settle=0
    function draw(now:number){
      if(!c.paused)c.time=Math.min(duration,c.time+Math.max(0,Math.min(.1,(now-last)*.001)))
      last=now
      const s=c.time
      if(s<previous){
        engine.prepare(catalog[model].tier,quiet,0,location,model)
        if(!c.muted)enableSound()
      }
      if(s>=duration&&!c.paused)pause(c.paused=true)
      if(s!==previous)settle=now+700
      if(!c.paused||now<settle){
        const t=s<intro?s-intro:s<11?(s-intro)*.8:s<21?3.2+(s-11)*.27:5.9+(s-21)*4.1/6
        track.current?.sync(t+intro,s<7?1:s<11?.8:s<21?.27:4.1/6,c.paused||c.muted)
        engine.render(s,t,true,t,true)
      }
      if(now-lastUI>75||c.paused&&previous!==s){show(s);lastUI=now}
      previous=s
      frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
    return ()=>{
      cancelAnimationFrame(frame)
      track.current?.close()
      track.current=null
      engine.prepare(catalog[model].tier,quiet,0,location,model)
      engine.render(17,back?10:-intro,back)
    }
  },[engine,model,location,quiet,back])
  const chapter=seconds<7?'高空投放':seconds<11?'海岸與市區':seconds<21?'慢動作':'遠景'
  return <div className="movie">
    <div><small>電影模式　/　{catalog[model].name}　·　{quiet?'減弱動效':chapter}</small>
      <button className="film-audio" aria-pressed={!muted} onClick={()=>{
        if(muted)enableSound()
        mute(clock.current.muted=!muted||!track.current)
      }}>{muted?'靜音':'音效開'} · 不計分</button></div>
    <div><button onClick={toggle}>{seconds>=duration?'重播':paused?'播放':'暫停'}</button>
      <input aria-label="電影進度" type="range" min={0} max={duration} step={.05} value={seconds}
        onChange={e=>{const c=clock.current;show(c.time=e.currentTarget.valueAsNumber);pause(c.paused=true)}}/>
      <output>{seconds.toFixed(1)} / {duration} s</output>
      <button onClick={exit}>{back?'返回報告':'返回選單'}</button>
    </div>
  </div>
}
