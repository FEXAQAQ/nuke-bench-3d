import {Cinema} from './cinema'
import {compact} from './bench'
import {catalog,cloudLabel,metroWidth} from './catalog'
import {intro,locations} from './scene'
import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {world} from './world'
import {Lobby,levels} from './lobby'
import {profiles} from './lens'
import {metrics,Report,summarize,type Sample} from './report'
import {sound} from './sound'
import './style.css'

function App(){
  const [official,standard]=useState(false)
  const [siteChoice,place]=useState(1)
  const [choice,select]=useState(1)
  const location=official?1:siteChoice,model=official?3:choice
  const level=catalog[model].tier
  const [quiet,reduce]=useState(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [audio,enable]=useState(true)
  const stopSound=useRef<(()=>void)|null>(null)
  function silence(){stopSound.current?.();stopSound.current=null}
  const [mode,set]=useState('idle')
  const movie=useRef(false)
  function showFilm(){
    movie.current=true
    set('movie')
  }
  const [before,compare]=useState(false)
  const original=useRef(false)
  const [angle,view]=useState(0)
  const [seconds,seek]=useState(10)
  const cursor=useRef(10)
  const replay=useRef(0)
  const [playing,play]=useState(false)
  function scrub(value:number){
    replay.current=0
    play(false)
    seek(cursor.current=value)
  }
  const [region,summary]=useState('')
  const [stats,update]=useState({fps:0,ms:0,low:0,tris:0,calls:0,t:0})
  const [custom,choose]=useState(0)
  const profile=official?0:custom
  const [report,save]=useState<ReturnType<typeof summarize>|null>(null)
  const [load,describe]=useState('')
  const [invalid,warn]=useState(false)
  const generation=useRef(0)
  const session=useRef({official:false,quiet:false,audio:false,model:0,location:1,profile:0,issues:new Set<string>()})
  function invalidate(reason:string){
    if(!start.current)return
    session.current.issues.add(reason)
    warn(true)
  }
  const [physics,status]=useState({ready:false,affected:0,active:0,wet:0})
  const engine=useRef<ReturnType<typeof world>|null>(null)
  const resume=useRef<null|(()=>void)>(null)
  const start=useRef(0)
  function begin(){
    session.current={official,quiet,audio:!official&&audio,model,location,profile,issues:new Set()}
    engine.current?.standard(official)
    engine.current?.prepare(level,quiet,profile,location,model)
    if(!official&&audio && window.AudioContext){
      try{stopSound.current=sound(level)}catch{enable(false)}
    }
    generation.current++
    start.current=performance.now()
    warn(false)
    if(document.hidden)invalidate('背景分頁')
    update(old=>({...old,t:-intro}))
    set('run')
    resume.current?.()
    resume.current=null
  }
  function reset(){
    silence()
    start.current=0
    engine.current?.standard(false)
    engine.current?.prepare(0,false,0,location)
    status({ready:true,affected:0,active:0,wet:0})
    set('idle')
    resume.current?.()
    resume.current=null
  }
  useEffect(()=>{
    const canvas=document.querySelector<HTMLCanvasElement>('#world')!
    const error=()=>{silence();start.current=0;set('error')}
    try{engine.current=world(canvas)}catch(cause){console.error(cause);error();return}
    canvas.addEventListener('webglcontextlost',error)
    document.addEventListener('visibilitychange',()=>invalidate('切換分頁'))
    window.addEventListener('resize',()=>invalidate('視窗尺寸變更'))
    let round=0,steps=0,cpu=0,gpu=0,queries=0,peakLag=0
    let cadence:number[]=[]
    let warmed=false
    let run=0,last=0,stamp=0,frames:Sample[]=[],recent:number[]=[]
    let previous:ReturnType<ReturnType<typeof world>['render']>|undefined
    function tick(now:number){
      if(movie.current){requestAnimationFrame(tick);return}
      if(run!==generation.current){
        run=generation.current
        frames=[]
        round=steps=cpu=gpu=queries=peakLag=0
        cadence=[]
        recent=[]
        previous=undefined
        last=stamp=now
      }
      if(!start.current&&document.querySelector('.lobby')){
        const state=engine.current!.state()
        if(state.failed){set('physics-error');return}
        if(state.ready&&!warmed){
          warmed=true
          engine.current!.render(now/1000,-intro,true)
          engine.current!.render(now/1000,-intro,false)
        }
        if(stamp===0||now-stamp>250){
          stamp=now
          status(old=>old.ready===state.ready?old:{...old,...state})
        }
        requestAnimationFrame(tick)
        return
      }
      const age=start.current?(now-start.current)/1000-intro:-intro
      const current=session.current,app=engine.current!
      const duration=current.official?60:10
      const local=start.current?age-round*10:age
      const info=app.render(current.official&&start.current?Math.max(0,local+intro):now/1000,Math.min(local,10),!!start.current)
      if(age>=0)peakLag=Math.max(peakLag,Math.floor(Math.min(local,10)*60)-Math.max(info.step,0))
      if(info.failed){silence();set('physics-error');return}
      const dt=now-last
      if(age< -1&&start.current&&dt>0)cadence.push(dt)
      const first=age>=0 && age*1000<dt
      if(age<0 && frames.length)frames=[]
      if(first)recent=[]
      if(age>=0 && !first && dt>0 && previous){
        frames.push({time:Math.min(duration,age),ms:dt,tris:previous.triangles,calls:previous.calls})
      }
      if(dt>0&&!first)recent.push(dt)
      previous=info
      last=now
      if((now-stamp>250 && !first) || age>=duration){
        status(info)
        const data=metrics(recent)
        describe(info.width+' × '+info.height+'　·　'+info.samples+'×')
        update({...data,tris:info.triangles,calls:info.calls,t:age})
        recent=[]
        stamp=now
      }
      if(local>=10){
        const readings=app.meter.readings()
        gpu+=readings.gpuMs
        queries+=readings.queries
        cpu+=info.physicsMs
        steps+=Math.max(0,info.step)
        if(info.step<570)invalidate('物理運算未完成')
        if(current.official){
          if(!info.fullKit)invalidate('精細建物載入失敗')
          if(info.width!==1920||info.height!==1080||info.samples!==1)invalidate('解析度不符')
          if(compact!==(innerWidth<760))invalidate('場景密度已變更，請重載')
          if(peakLag>60)invalidate('物理落後超過 1 秒')
          if(round<5){
            round++
            app.prepare(3,current.quiet,0,1,3)
            requestAnimationFrame(tick)
            return
          }
        }
        silence()
        const covered=frames.reduce((a,b)=>a+b.ms,0)
        if(frames.length<duration||covered<duration*950||covered>duration*1050)invalidate('取樣不足或計時異常')
        start.current=0
        const result=summarize(frames,info,{...current,issues:[...current.issues],duration,cpu,steps,gpu,queries,peakLag,
          baseline:info.baseline,shader:app.meter.shaderMs,renderer:app.meter.gpu,cadence:cadence.sort((a,b)=>a-b)[Math.floor(cadence.length*.1)]??0})
        app.standard(false)
        save(result)
        set('done')
        resume.current=()=>{last=stamp=performance.now();requestAnimationFrame(tick)}
        return
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  },[])
  useEffect(()=>{
    if(mode!=='inspect')return
    original.current=false
    compare(false)
    const engine3d=engine.current!
    view(0)
    scrub(10)
    summary('')
    engine3d.inspect(true)
    let frame=0,lastSummary=''
    function draw(now:number){
      if(replay.current){
        const value=3+(now-replay.current)/1800
        if(value>=10)scrub(10)
        else seek(cursor.current=value)
      }
      const area=engine3d.render(now/1000,original.current?-intro:10,true,original.current?-intro:cursor.current).region
      if(area){
        const label='外圍受損 '+area.total.toLocaleString()+' 棟　其中重損 '+area.broken.toLocaleString()
        if(lastSummary!==label)summary(lastSummary=label)
      }
      frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
    return ()=>{cancelAnimationFrame(frame);engine3d.inspect(false)}
  },[mode])
  const running=mode==='run'
  const onboard=running&&stats.t<0&&!quiet
  return <>
    <canvas id="world"/>
    {(running||mode==='inspect')&&<div id="ruler" hidden>10 km</div>}
    {mode!=='idle'&&mode!=='movie'&&!onboard&&<header><b>◎</b> NUKE BENCH <em>3D</em></header>}
    <aside hidden={onboard||(!running&&mode!=='city')}><strong>{stats.fps.toFixed(1)}</strong> FPS
      <div>{stats.ms.toFixed(1)} ms　·　1% LOW {stats.low.toFixed(0)}</div>
      <div>{(stats.tris/1000).toFixed(1)}K TRIS　 {stats.calls} CALLS</div>
      {running&&<div>{profiles[profile]}　{load}</div>}
      {physics.affected>0 && <div>外圍受損 {physics.affected} 棟</div>}
      {physics.active>0 && <div>衝擊 {physics.active}　湧浪 {physics.wet}</div>}
    </aside>
    {mode==='idle'&&<Lobby movie={showFilm} official={official} standard={standard} location={location} place={place} engine={engine} level={model} select={select} profile={profile} choose={choose}
      audio={audio} enable={enable} quiet={quiet} reduce={reduce} ready={physics.ready} begin={begin} explore={()=>{engine.current?.locate(location);set('city')}}/>}
    {mode==='city'&&<><button className="back" onClick={()=>{engine.current?.home();set('idle')}}>←　返回模型選擇</button><button className="back regional" onClick={()=>engine.current?.overview()}>都會區全景 · {metroWidth} km</button><button className="reset" onClick={()=>engine.current?.home()}>↺　重設視角</button></>}
    {mode==='movie'&&<Cinema audio={audio&&!official} engine={engine.current!} model={model} location={location} quiet={quiet} back={!!resume.current}
      exit={()=>{movie.current=false;set(resume.current?'done':'idle')}}/>}
    {mode!=='idle'&&mode!=='city'&&mode!=='movie'&&<section className={mode==='done'?'finished':mode==='inspect'?'tour':running?(onboard?'playing onboard':'playing'):''}>
      {running && <>
        {!quiet&&catalog[model].mt&&stats.t%10>6.5&&<div className="scale-note">縮時全景　·　都會區寬 {metroWidth} km　·　{cloudLabel(model)}</div>}
        <small>{official?'正式 '+Math.min(6,Math.floor(Math.max(0,stats.t)/10)+1)+'/6 · ':''}LV.{level+1}　/　{levels[model]}　·　{locations[location]}</small>
        <h2>{stats.t<0?quiet?'場景預熱':(stats.t<-5.35?'機腹視角':stats.t<-2.34?'高空投放':stats.t<-1.15?'穿越雲層':'接近地表'):'效能測試'}　{Math.max(0,(stats.t<0?0:official?60:10)-stats.t).toFixed(1)} s</h2>
        <progress value={stats.t<0?stats.t+intro:stats.t} max={stats.t<0?intro:official?60:10}/>
        {invalid&&<p>測試環境已變更，本次成績無效</p>}
        <button onClick={reset}>停止測試</button>
      </>}
      {mode==='inspect'&&<><small>{before?'災前原貌':'災後巡覽'}　·　{levels[model]}</small>
        <p>{angle>=5&&!before&&seconds===10?region:'拖曳旋轉，右鍵平移，滾輪縮放'}</p>
        {angle>=5&&<div className="scrub"><button disabled={before} onClick={()=>{
            if(playing)scrub(cursor.current)
            else {replay.current=performance.now();play(true)}
          }}>{playing?'暫停':'慢放'}</button>
          <input aria-label="外圍動畫" type="range" min="0" max="10" step=".1" disabled={before} value={before?0:seconds}
            onChange={e=>scrub(e.currentTarget.valueAsNumber)}/>
          {(before?0:seconds).toFixed(1)} s
        </div>}
        <nav>{['海岸','市區','山脈','街景','全景','都會區','河橋','外圍'].map((name,i)=><button key={name} aria-pressed={angle===i} onClick={()=>{if(i<5)scrub(10);view(i);engine.current?.inspect(true,i)}}>{name}</button>)}
          <button aria-pressed={before} onClick={()=>{scrub(10);original.current=!before;compare(!before)}}>{before?'看災後':'看原貌'}</button>
        </nav>
        <button className="primary" onClick={()=>set('done')}>返回報告</button></>}
      {mode==='done'&&report&&<Report movie={showFilm} inspect={()=>set('inspect')} result={report} model={model} profile={profile} level={level} name={levels[model]+'　·　'+locations[location]} invalid={invalid} reset={reset} retry={begin}/>}
      {mode==='physics-error'&&<><h2>物理引擎載入或執行失敗</h2><button onClick={()=>window.location.reload()}>重新載入</button></>}
      {mode==='error'&&<><h2>無法使用 WebGL 2</h2><p>請確認硬體加速已開啟，或重新載入並選擇較低負載。</p><button onClick={()=>window.location.reload()}>重新載入</button></>}
    </section>}
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
