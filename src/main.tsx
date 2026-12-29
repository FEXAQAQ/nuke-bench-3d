import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {world} from './world'
import {front,wave} from './districts'
import {sound} from './sound'
import './style.css'

function metrics(samples:number[]){
  const sorted=[...samples].sort((a,b)=>b-a)
  const mean=(v:number[])=>v.reduce((sum,x)=>sum+x,0)/v.length
  const ms=mean(samples)
  return {fps:1000/ms,ms,low:1000/mean(sorted.slice(0,Math.ceil(samples.length*.01)))}
}
const levels=['W54','Little Boy','Castle Bravo','Tsar Bomba']
function App(){
  const [level,select]=useState(1)
  const [quiet,reduce]=useState(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [audio,enable]=useState(true)
  const stopSound=useRef<(()=>void)|null>(null)
  function silence(){stopSound.current?.();stopSound.current=null}
  const [mode,set]=useState('idle')
  const [stats,update]=useState({fps:0,ms:0,low:0,tris:0,calls:0,t:0})
  const [graph,plot]=useState<[number,number][]>([])
  const [invalid,warn]=useState(false)
  const [physics,status]=useState({ready:false,affected:0,active:0,wet:0})
  const engine=useRef<ReturnType<typeof world>|null>(null)
  const resume=useRef<null|(()=>void)>(null)
  const start=useRef(0)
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
    try{engine.current=world(canvas)}catch{error();return}
    canvas.addEventListener('webglcontextlost',error)
    const invalidate=()=>{if(start.current)warn(true)}
    document.addEventListener('visibilitychange',invalidate)
    window.addEventListener('resize',invalidate)
    let last=0,stamp=0,frames:number[]=[],recent:number[]=[],series:[number,number][]=[]
    function tick(now:number){
      const age=start.current?(now-start.current)/1000-4:-4
      const info=engine.current!.render(now/1000,Math.min(age,10),!!start.current)
      if(info.failed){silence();set('physics-error');return}
      if(age<0){frames=[];series=[]}
      const dt=now-last
      if(age>=0 && age*1000<dt)recent=[]
      if(age>=0 && age*1000>=dt)frames.push(dt)
      recent.push(dt)
      last=now
      if(now-stamp>250 || age>=10 || (age>=0 && age*1000<dt)){
        status(info)
        const data=metrics(frames.length?frames:recent)
        if(age>=0)series.push([Math.min(age,10),metrics(recent).fps])
        update({...data,fps:age>=10?data.fps:metrics(recent).fps,ms:age>=10?data.ms:metrics(recent).ms,tris:info.triangles,calls:info.calls,t:age})
        recent=[]
        stamp=now
      }
      if(age>=10){
        silence()
        start.current=0
        if(!frames.length || info.step<570)warn(true)
        plot(series)
        set('done')
        resume.current=()=>{last=stamp=performance.now();requestAnimationFrame(tick)}
        return
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  },[])
  const running=mode==='run'
  return <>
    <canvas/>
    <header><b>◎</b> NUKE BENCH <em>3D</em></header>
    <aside><strong>{stats.fps.toFixed(1)}</strong> FPS
      <div>{stats.ms.toFixed(1)} ms　·　1% LOW {stats.low.toFixed(0)}</div>
      <div>{(stats.tris/1000).toFixed(1)}K TRIS　 {stats.calls} CALLS</div>
      {physics.affected>0 && <div>外圍受損 {physics.affected} 棟</div>}
      {physics.active>0 && <div>衝擊 {physics.active}　湧浪 {physics.wet}</div>}
    </aside>
    {mode==='idle' && <button className="reset" onClick={()=>engine.current?.home()}>↺　重設視角</button>}
    <section className={running?'playing':''}>
      {mode==='idle' && <>
        <small>01　/　COASTAL CITY</small>
        <h1>沿海城市壓力測試</h1>
        <p>拖曳旋轉 · 滾輪或雙指縮放</p>
        <nav>{levels.map((name,i)=><button key={name} aria-pressed={level===i} onClick={()=>select(i)}>LV.{i+1}<span>{name}</span></button>)}</nav>
        <button className="primary" disabled={!physics.ready} onClick={()=>{
          engine.current?.prepare(level,quiet)
          if(audio && window.AudioContext){
            try{stopSound.current=sound(level)}catch{enable(false)}
          }
          start.current=performance.now()
          warn(false)
          set('run')
        }}>{physics.ready?'▶　開始測試　 /　14 秒':'正在載入物理引擎…'}</button>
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
      {mode==='done'&&<>
        <small>LV.{level+1}　/　{levels[level]}　·　10 SEC</small>
        <h2>{invalid?'環境變更或物理運算延遲，成績無效':'平均 '+stats.fps.toFixed(1)+' FPS'}</h2>
        <svg viewBox="0 0 320 65" aria-label="十秒 FPS 折線圖">
          {[0,28/front[level],16/wave[level]].map((sec,i)=><line key={sec} x1={sec*32} x2={sec*32} y1="0" y2="65" stroke={['#fff','#ffad45','#7abfff'][i]} strokeDasharray="3 2"/>)}
          <polyline fill="none" stroke="#63e6ce" strokeWidth="2" points={graph.map(([t,v])=>[32*t,64-v*60/Math.max(...graph.map(item=>item[1]),1)].join(',')).join(' ')}/>
        </svg>
        <p>0 s 爆發　·　{(28/front[level]).toFixed(1)} s 建築受衝擊　·　{(16/wave[level]).toFixed(1)} s 浪抵岸</p>
        <button className="primary" onClick={reset}>返回主畫面</button>
      </>}
      {mode==='physics-error'&&<><h2>物理引擎載入或執行失敗</h2><button onClick={()=>location.reload()}>重新載入</button></>}
      {mode==='error'&&<><h2>無法使用 WebGL 2</h2><p>請確認硬體加速已開啟，或重新載入並選擇較低負載。</p><button onClick={()=>location.reload()}>重新載入</button></>}
    </section>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
