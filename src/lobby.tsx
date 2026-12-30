import {compact,version} from './bench'
import {catalog,ranking,cloudLabel,metroWidth} from './catalog'
import {intro,locations} from './scene'
import {useLayoutEffect,useRef,useState} from 'react'
import {profiles} from './lens'
import type {world} from './world'
import './lobby.css'

export const levels=catalog.map(v=>v.name)
type Options={
  movie:()=>void,official:boolean,standard:(v:boolean)=>void
  location:number,place:(i:number)=>void
  engine:React.RefObject<ReturnType<typeof world>|null>
  level:number,select:(i:number)=>void,profile:number,choose:(i:number)=>void
  audio:boolean,enable:(v:boolean)=>void,quiet:boolean,reduce:(v:boolean)=>void
  ready:boolean,begin:()=>void,explore:()=>void
}
export function Lobby({movie,official,standard,location,place,engine,level,select,profile,choose,audio,enable,quiet,reduce,ready,begin,explore}:Options){
  const [archive,setArchive]=useState(level>=4)
  const item=catalog[level]
  const choices=archive?ranking:[0,1,2,3]
  const frame=useRef<HTMLCanvasElement>(null)
  const reset=useRef(()=>{})
  const thumb=useRef<HTMLElement>(null)
  useLayoutEffect(()=>{
    const canvas=frame.current!
    let yaw=.48,tilt=.13,zoom=1,id=0,drag=false,x=0,y=0,refresh=true
    function render(){
      cancelAnimationFrame(id)
      id=requestAnimationFrame(()=>{
        const app=engine.current
        if(!app)return render()
        if(refresh){
          thumb.current?.querySelectorAll('canvas').forEach((el,i)=>app.preview(el,Number(el.dataset.id),.28,.15,1))
          refresh=false
        }
        app.preview(canvas,level,yaw,tilt,zoom)
      })
    }
    reset.current=()=>{yaw=.48;tilt=.13;zoom=1;render()}
    const resize=new ResizeObserver(()=>{
      refresh=true
      render()
    })
    resize.observe(canvas)
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=true;x=e.clientX;y=e.clientY}
    canvas.onpointermove=e=>{
      if(!drag)return
      yaw+=(e.clientX-x)*.012;tilt=Math.max(-1.48,Math.min(1.48,tilt+(e.clientY-y)*.012))
      x=e.clientX;y=e.clientY;render()
    }
    canvas.onlostpointercapture=()=>{drag=false}
    canvas.onwheel=e=>{e.preventDefault();zoom=Math.max(.69,Math.min(1.65,zoom-e.deltaY*.001));render()}
    canvas.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home'].includes(e.key))return
      e.preventDefault()
      if(e.key==='Home')return reset.current()
      yaw+=e.key==='ArrowLeft'?-.15:e.key==='ArrowRight'?.15:0
      tilt+=e.key==='ArrowDown'?.15:e.key==='ArrowUp'?-.15:0
      render()
    }
    render()
    return ()=>{cancelAnimationFrame(id);resize.disconnect()}
  },[level,engine,archive,official])
  return <main className="lobby">
    <div className="mast">
      <div className="wordmark"><svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M16 2 29 9.5v13L16 30 3 22.5v-13Z"/><path d="M9 20V11l14 10v-9"/></svg>NUKE BENCH <i>3D</i></div>
      <button onClick={explore}><svg viewBox="0 0 24 24"><path d="M2 21h20M4 20V9h5m0 11V3h7v17m0-9h4v9M12 6v2m0 2v2m0 2v2"/></svg>預覽城市</button>
    </div>
    <div className="deck">
      <div className="stage">
        <div className="caption" aria-live="polite"><div className="kicker">{archive?'TOP '+(ranking.indexOf(level)+1):'LV. 0'+(item.tier+1)}　 /　模型預覽</div>
          <div className="model-name">{levels[level]}</div>
          {item.mt&&<div className="spec">{item.nation} · {item.year}　{item.mt} Mt　/　{cloudLabel(level)}</div>}</div>
        <div className="object"><canvas ref={frame} tabIndex={0} aria-label={levels[level]+' 3D 示意模型，可用方向鍵旋轉'}/></div>
        <div className="tools">
          <svg viewBox="0 0 24 24"><path d="M5 17C-2 13 2 7 12 7s14 6 7 10c-2 1-4 1.5-8 1.5m3-3-3 3 3 3M12 3v9"/></svg>
          拖曳旋轉 <span>·　滾輪縮放</span>
          <button onClick={()=>reset.current()} aria-label="重設模型視角"><svg viewBox="0 0 24 24"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/></svg></button>
          <i>示意模型</i>
        </div>
      </div>
      <div className="config">
        <div className="config-title"><h1>沿海城市壓力測試</h1><i>{intro+(official?60:10)} 秒</i></div>
        <div className="loads sites mode-tabs">
          <button aria-pressed={!official} onClick={()=>standard(false)}>自由測試</button>
          <button aria-pressed={official} onClick={()=>standard(true)}>正式跑分</button>
        </div>
        {official?<div className="protocol">
          <small>BENCHMARK　/　{version}</small>
          <h2>1080p　·　{compact?'精簡':'桌面'}組</h2>
          <p>固定沿海場景與鏡位，關閉音效。預熱 7 秒後連續測量 6 輪，每輪 10 秒。</p>
          <p>請保持分頁可見，勿改變視窗大小。減弱動效會獨立分組。</p>
        </div>:<>
        <div className="loads sites archive-tabs">
          <button aria-pressed={!archive} onClick={()=>{setArchive(false);if(level>=4)select(3)}}>經典四款</button>
          <button aria-pressed={archive} onClick={()=>{setArchive(true);if(!item.mt)select(3)}}>歷史核試 Top 10</button>
        </div>
        <nav className={'models'+(archive?' archive':'')} ref={thumb} aria-label="選擇核彈">{choices.map((id,i)=>
          <button key={id} aria-pressed={level===id} onClick={()=>select(id)}>
            <i>{String(i+1).padStart(2,'0')}</i><canvas data-id={id} className="mini" aria-hidden="true"/><span>{levels[id]}</span>
            {archive?<i className="yield">{catalog[id].mt} Mt</i>:<div className="choice"/>}
          </button>)}</nav>
        {archive&&<div className="history">依實測當量排名 · 都會區寬 {metroWidth} km · 縮時演出</div>}
        <h2>投放位置</h2>
        <div className="loads sites" role="group" aria-label="投放位置">{locations.map((v,i)=><button key={v} aria-pressed={location===i} onClick={()=>place(i)}>{v}</button>)}</div>
        <h2>渲染負載 <i>{['原生尺寸 · 最高 300 萬像素','369 萬像素 × 2','829 萬像素 × 4'][profile]}</i></h2>
        <nav className="loads" aria-label="渲染負載">{profiles.map((name,i)=><button key={name} aria-pressed={profile===i} onClick={()=>choose(i)}>{name}</button>)}</nav>
        </>}
        <div className="switches">
          <label><input type="checkbox" disabled={official} checked={!official&&audio} onChange={e=>enable(e.target.checked)}/>爆炸音效</label>
          <label><input type="checkbox" checked={quiet} onChange={e=>reduce(e.target.checked)}/>減弱閃光與震動</label>
        </div>
        <div className="launch">
        {!official&&<button onClick={movie} disabled={!ready}>▶　電影模式</button>}
        <button className="primary" disabled={!ready} onClick={begin}>{ready?'開始測試':'載入場景中…'}<svg viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7"/></svg></button>
        </div>
        <footer>含強光與震動。高負載可能導致發熱或分頁關閉。</footer>
      </div>
    </div>
  </main>
}
