import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {world} from './world'
import {profiles} from './lens'
import {metrics,Report,summarize,type Sample} from './report'
import {sound} from './sound'
import './style.css'

const levels=['W54','Little Boy','Castle Bravo','Tsar Bomba']
function App(){
  const [level,select]=useState(1)
  const [quiet,reduce]=useState(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [audio,enable]=useState(true)
  const stopSound=useRef<(()=>void)|null>(null)
  function silence(){stopSound.current?.();stopSound.current=null}
  const [mode,set]=useState('idle')
  const [before,compare]=useState(false)
  const original=useRef(false)
  const [stats,update]=useState({fps:0,ms:0,low:0,tris:0,calls:0,t:0})
  const [profile,choose]=useState(0)
  const [report,save]=useState<ReturnType<typeof summarize>|null>(null)
  const [load,describe]=useState('')
  const [invalid,warn]=useState(false)
  const generation=useRef(0)
  const [physics,status]=useState({ready:false,affected:0,active:0,wet:0})
  const engine=useRef<ReturnType<typeof world>|null>(null)
  const resume=useRef<null|(()=>void)>(null)
  const start=useRef(0)
  function begin(){
    engine.current?.prepare(level,quiet,profile)
    if(audio && window.AudioContext){
      try{stopSound.current=sound(level)}catch{enable(false)}
    }
    generation.current++
    start.current=performance.now()
    warn(false)
    set('run')
    resume.current?.()
    resume.current=null
  }
  function reset(){
    silence()
    start.current=0
    engine.current?.prepare(0)
    status({ready:true,affected:0,active:0,wet:0})
    set('idle')
    resume.current?.()
    resume.current=null
  }
  useEffect(()=>{
    const canvas=document.querySelector('canvas')!
    const error=()=>{silence();start.current=0;set('error')}
    try{engine.current=world(canvas)}catch(cause){console.error(cause);error();return}
    canvas.addEventListener('webglcontextlost',error)
    const invalidate=()=>{if(start.current)warn(true)}
    document.addEventListener('visibilitychange',invalidate)
    window.addEventListener('resize',invalidate)
    let run=0,last=0,stamp=0,frames:Sample[]=[],recent:number[]=[]
    let previous:ReturnType<ReturnType<typeof world>['render']>|undefined
    function tick(now:number){
      if(run!==generation.current){
        run=generation.current
        frames=[]
        recent=[]
        previous=undefined
        last=stamp=now
      }
      const age=start.current?(now-start.current)/1000-4:-4
      const info=engine.current!.render(now/1000,Math.min(age,10),!!start.current)
      if(info.failed){silence();set('physics-error');return}
      const dt=now-last
      const first=age>=0 && age*1000<dt
      if(age<0 && frames.length)frames=[]
      if(first)recent=[]
      if(age>=0 && !first && dt>0 && previous){
        frames.push({time:Math.min(10,age),ms:dt,tris:previous.triangles,calls:previous.calls})
      }
      if(dt>0&&!first)recent.push(dt)
      previous=info
      last=now
      if((now-stamp>250 && !first) || age>=10){
        status(info)
        const data=metrics(recent)
        describe(info.width+' × '+info.height+'　·　'+info.samples+'×')
        update({...data,tris:info.triangles,calls:info.calls,t:age})
        recent=[]
        stamp=now
      }
      if(age>=10){
        silence()
        start.current=0
        const result=summarize(frames,info)
        if(frames.length<10 || info.step<570 || result.frames.reduce((a,b)=>a+b.ms,0)<9500)warn(true)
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
    engine3d.inspect(true)
    let frame=0
    function draw(now:number){
      engine3d.render(now/1000,original.current?-4:10,true)
      frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
    return ()=>{cancelAnimationFrame(frame);engine3d.inspect(false)}
  },[mode])
  const running=mode==='run'
  return <>
    <canvas/>
    <header><b>◎</b> NUKE BENCH <em>3D</em></header>
    <aside hidden={mode==='done'||mode==='inspect'}><strong>{stats.fps.toFixed(1)}</strong> FPS
      <div>{stats.ms.toFixed(1)} ms　·　1% LOW {stats.low.toFixed(0)}</div>
      <div>{(stats.tris/1000).toFixed(1)}K TRIS　 {stats.calls} CALLS</div>
      {running&&<div>{profiles[profile]}　{load}</div>}
      {physics.affected>0 && <div>外圍受損 {physics.affected} 棟</div>}
      {physics.active>0 && <div>衝擊 {physics.active}　湧浪 {physics.wet}</div>}
    </aside>
    {mode==='idle' && <button className="reset" onClick={()=>engine.current?.home()}>↺　重設視角</button>}
    <section className={mode==='done'?'finished':mode==='inspect'?'tour':running?'playing':''}>
      {mode==='idle' && <>
        <small>01　/　COASTAL CITY</small>
        <h1>沿海城市壓力測試</h1>
        <p>拖曳旋轉 · 滾輪或雙指縮放</p>
        <nav>{levels.map((name,i)=><button key={name} aria-pressed={level===i} onClick={()=>select(i)}>LV.{i+1}<span>{name}</span></button>)}</nav>
        <div className="workload">渲染負載 <small>{['原生尺寸，最高 300 萬像素','369 萬像素 × 2','829 萬像素 × 4'][profile]}</small></div>
        <nav>{profiles.map((name,i)=><button key={name} aria-pressed={profile===i} onClick={()=>choose(i)}>{name}</button>)}</nav>
        <button className="primary" disabled={!physics.ready} onClick={begin}>{physics.ready?'▶　開始測試　 /　14 秒':'正在載入物理引擎…'}</button>
        <label><input type="checkbox" checked={audio} onChange={e=>enable(e.target.checked)}/> 爆炸音效　</label>
        <label><input type="checkbox" checked={quiet} onChange={e=>reduce(e.target.checked)}/> 減弱閃光、關閉運鏡與震動</label>
        <footer>含強光與震動。高負載可能導致發熱、耗電或分頁關閉。</footer>
      </>}
      {running && <>
        <small>LV.{level+1}　/　{levels[level]}</small>
        <h2>{stats.t<0?'場景預熱':'效能測試'}　{Math.max(0,(stats.t<0?0:10)-stats.t).toFixed(1)} s</h2>
        <progress value={stats.t<0?stats.t+4:stats.t} max={stats.t<0?4:10}/>
        {invalid&&<p>測試環境已變更，本次成績無效</p>}
        <button onClick={reset}>停止測試</button>
      </>}
      {mode==='inspect'&&<><small>災後巡覽　·　已隱藏主煙柱</small>
        <p>拖曳旋轉，右鍵平移，滾輪縮放</p>
        <nav>{['海岸','市區','山脈','街景'].map((name,i)=><button key={name} onClick={()=>engine.current?.inspect(true,i)}>{name}</button>)}
          <button aria-pressed={before} onClick={()=>{original.current=!before;compare(!before)}}>{before?'看災後':'看原貌'}</button>
        </nav>
        <button className="primary" onClick={()=>set('done')}>返回報告</button></>}
      {mode==='done'&&report&&<Report inspect={()=>set('inspect')} result={report} profile={profile} level={level} name={levels[level]} invalid={invalid} reset={reset} retry={begin}/>}
      {mode==='physics-error'&&<><h2>物理引擎載入或執行失敗</h2><button onClick={()=>location.reload()}>重新載入</button></>}
      {mode==='error'&&<><h2>無法使用 WebGL 2</h2><p>請確認硬體加速已開啟，或重新載入並選擇較低負載。</p><button onClick={()=>location.reload()}>重新載入</button></>}
    </section>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
