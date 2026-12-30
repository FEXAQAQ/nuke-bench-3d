import {compact,record,version} from './bench'
import {catalog} from './catalog'
import {site,origin,locations} from './scene'
import {useState} from 'react'
import {front,wave} from './districts'
import {profiles} from './lens'
import './report.css'

type Load={width:number,height:number,samples:number,hdr:boolean}
export type Sample={time:number,ms:number,tris:number,calls:number}
export function metrics(samples:number[]){
  if(!samples.length)return {fps:0,ms:0,low:0,p99:0}
  const sorted=[...samples].sort((a,b)=>b-a)
  const mean=(v:number[])=>v.reduce((sum,x)=>sum+x,0)/v.length
  const ms=mean(samples)
  return {fps:1000/ms,ms,low:1000/mean(sorted.slice(0,Math.ceil(samples.length*.01))),p99:sorted[Math.floor(samples.length*.01)]}
}
const bins=[1000/120,1000/60,1000/30,1000/15,Infinity]
const labels=['≤ 8.33','8.33–16.67','16.67–33.33','33.33–66.67','> 66.67']
const colors=['#65e6c5','#5dbaff','#ffce70','#ff9758','#fb696f']
type Diagnostics={official:boolean,quiet:boolean,audio:boolean,model:number,location:number,profile:number,
  issues:string[],duration:number,cpu:number,steps:number,gpu:number,queries:number,peakLag:number,baseline:number,shader:number,renderer:string,cadence:number}
export function summarize(frames:Sample[],load:Load,d:Diagnostics){
  const buckets=Array.from({length:d.duration*4},()=>[] as number[])
  const distribution=bins.map(()=>0)
  let tris=0,calls=0
  for(const f of frames){
    buckets[Math.min(buckets.length-1,Math.floor(f.time*4))].push(f.ms)
    distribution[bins.findIndex(limit=>f.ms<=limit)]++
    tris=Math.max(tris,f.tris)
    calls=Math.max(calls,f.calls)
  }
  const stats=metrics(frames.map(f=>f.ms))
  const work=load.width*load.height*load.samples
  const score=Math.round(10000*(stats.fps*.8+stats.low*.2)/60*(d.official?1:work/(1920*1080)))
  const group=(compact?'精簡':'桌面')+' · '+(d.quiet?'減弱動效':'完整動效')+' · '+(d.official?'正式':'自由')
  const key=[version,group,d.model,d.location,d.profile,load.width,load.height,load.samples,load.hdr,d.audio].join('/')
  const at=Date.now()
  const history=record({key,at,score,fps:stats.fps,low:stats.low},!d.issues.length)
  const rounds=Array.from({length:d.duration/10},(_,i)=>metrics(frames.filter(f=>f.time>10*i&&f.time<=10*(i+1)).map(f=>f.ms)).fps)
  const capped=d.cadence>0&&frames.length>100&&frames.filter(f=>Math.abs(f.ms-d.cadence)<.38).length>frames.length*.72
  const points=buckets.flatMap((v,i)=>v.length?[{...metrics(v),time:(i+.5)/4}]:[])
  return {frames,load,distribution,points,stats,score,tris,calls,d,group,history,rounds,capped,at}
}
type Result=ReturnType<typeof summarize>
function Timeline({result,level}:{result:Result,level:number}){
  const [ms,switchUnit]=useState(false)
  const [hover,focus]=useState<number|null>(null)
  const values=result.points.map(p=>ms?p.ms:p.fps)
  const step=ms?1:5
  const max=Math.max(1,Math.ceil(Math.max(0,...values)/(step*4)))*step*4
  const x=(sec:number)=>sec*480/result.d.duration
  const y=(value:number)=>125-120*value/max
  const path=result.points.map((p,i)=>[x(p.time),y(values[i])].join(',')).join(' ')
  const events=result.d.official?[0,10,20,30,40,50]:site===0?[0,1.1]:[0,(origin+12)/front[level],origin/wave[level]]
  const cursor=hover===null?-1:result.points.findIndex(p=>Math.abs(p.time-hover)<=.125)
  return <div className="timeline">
    <div className="chart-title">效能時間軸 <div>{['FPS','幀時間'].map((s,i)=><button key={s} aria-pressed={ms===!!i} onClick={()=>switchUnit(!!i)}>{s}</button>)}</div></div>
    <svg viewBox="-36 -4 528 154" aria-label={ms?'平均幀時間折線圖':'平均 FPS 折線圖'} onPointerLeave={()=>focus(null)} onPointerMove={e=>{
      const rect=e.currentTarget.getBoundingClientRect()
      focus(((e.clientX-rect.left)/rect.width*528-36)*result.d.duration/480)
    }}>
      <defs><linearGradient id="fade" x2="0" y2="1"><stop stopColor="#52dcbd" stopOpacity=".32"/><stop offset="1" stopColor="#52dcbd" stopOpacity=".01"/></linearGradient></defs>
      {[0,1,2,3,4].map(i=><g key={i}><path d={'M0 '+y(max*i/4)+'h480'} stroke="#263f50"/><text textAnchor="end" x="-8" y={y(max*i/4)+4}>{max*i/4}</text></g>)}
      {(result.d.official?[0,10,20,30,40,50,60]:[0,2,4,6,8,10]).map(t=><text x={x(t)} y="143" key={t} textAnchor="middle">{t}s</text>)}
      {events.map((t,i)=><path key={i} d={'M'+x(t)+' 5v120'} stroke={colors[i%5]} strokeDasharray="3 3"/>)}
      {values.length>0&&<>
        <polygon points={x(result.points[0].time)+',125 '+path+' '+x(result.points[values.length-1].time)+',125'} fill="url(#fade)"/>
        <polyline fill="none" stroke="#65e6c5" strokeWidth="2.2" points={path}/>
      </>}
      {cursor>=0&&<g transform={'translate('+x(result.points[cursor].time)+' 0)'}>
        <path d="M0 4v121" stroke="white" opacity=".7"/>
        <circle cy={y(values[cursor])} r="4" fill="#fff"/>
        <g transform={'translate('+(cursor>values.length/2?-126:6)+' 39)'}>
          <rect width="120" height="24" rx="5" fill="#030f1b"/>
          <text x="8" y="16">{result.points[cursor].time.toFixed(2)}s · {values[cursor].toFixed(1)} {ms?'ms':'FPS'}</text>
        </g>
      </g>}
    </svg>
    <div className="key">{result.d.official?<>每 10 秒一輪 · 平均 FPS {result.rounds.map(n=>n.toFixed(1)).join(' / ')}</>:events.map((t,i)=><span key={i} style={{color:colors[i]}}>{t.toFixed(1)}s {(site===0?['爆發','地表下陷']:['爆發','建築衝擊','浪抵岸'])[i]}</span>)}</div>
  </div>
}
export function Report({result:r,model,level,profile,name,invalid,reset,retry,inspect,movie}:{
  result:Result,model:number,level:number,profile:number,name:string,invalid:boolean,reset:()=>void,retry:()=>void,inspect:()=>void,movie:()=>void
}){
  const {load,stats,frames,d}=r
  const [index,pick]=useState(0)
  const past=r.history.matches[index]
  const gpu=d.queries?(d.gpu/d.queries).toFixed(2)+' ms':'無計時資料'
  const delta=past&&past.score?(r.score/past.score-1)*100:0
  function download(){
    const csv=['time_s,frame_ms,triangles,draw_calls,width,height,samples,level,score,valid,location,model,version,mode,compact,reduced,audio,hdr,profile,duration_s,physics_ms,physics_steps,gpu_ms,gpu_samples,invalid_reasons,probe_cpu_ms,probe_gpu_ms',...frames.map(f=>
      [f.time.toFixed(5),f.ms.toFixed(4),f.tris,f.calls,load.width,load.height,load.samples,level+1,invalid?'':r.score,!invalid,locations[site],catalog[model].name,version,d.official?'official':'custom',compact,d.quiet,d.audio,load.hdr,profile,d.duration,d.cpu,d.steps,d.queries?d.gpu/d.queries:'',d.queries,d.issues.join('|'),d.official?d.baseline:'',d.official&&d.shader?d.shader:''].join(','))]
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([csv.join('\r\n')],{type:'text/csv'}))
    a.download='nuke-bench-lv'+(level+1)+'-'+load.samples+'x-'+site+'.csv'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  return <div className="report">
    <div className="report-head"><div><small>NUKE BENCH 3D　 /　 V{version}　·　{r.group}</small><h1>效能測試報告</h1></div><div className="preset">LV.{level+1}　{name}　·　{profiles[profile]}</div></div>
    <div className="numbers">
      <div className="score"><span>{d.official?'正式分數':'自由測試指數'}</span><strong>{invalid?'—':r.score.toLocaleString('en-US')}</strong></div>
      {[['平均 FPS',stats.fps],['1% Low FPS',stats.low],['平均幀時間',stats.ms],['P99 幀時間',stats.p99]].map(([label,value],i)=><div key={label}><span>{label}</span><strong>{Number(value).toFixed(i<2?1:2)}{i>1&&<em> ms</em>}</strong></div>)}
    </div>
    {invalid&&<p role="alert">本次無效，{d.issues.join('、')}。未列入歷史。</p>}
    <div className="bench-info">
        <div><span>物理運算 · 每步</span><b>{d.steps?(d.cpu/d.steps).toFixed(3)+' ms':'—'}</b></div>
        <div><span>GPU · 每幀抽樣</span><b>{gpu}</b></div>
        <div><span>物理最大落後</span><b>{(d.peakLag/60*1000).toFixed(0)} ms</b></div>
        <div><span>同組比較</span><b>{invalid?'—':past?(delta>0?'+':'')+delta.toFixed(1)+'%':r.history.available?'首次測試':'無法儲存'}</b></div>
      </div>
      {r.capped&&<div className="hint">幀間隔接近預熱時的固定節奏，可能受螢幕更新率限制。</div>}
      <div className="charts">
      <Timeline result={r} level={level}/>
      <div className="hist"><div className="chart-title">幀時間分布 <small>ms</small></div>
        {r.distribution.map((n,i)=>{
          const pct=n*100/Math.max(1,frames.length)
          return <div key={i} className="bin" title={n+' 幀'}><span>{labels[i]}</span><div><div style={{background:colors[i],width:pct+'%'}}/></div>{pct.toFixed(1)}%</div>
        })}
      </div>
    </div>
    <div className="params">{load.width} × {load.height}　·　{load.samples} 次取樣 / 幀　·　WebGL 2 {load.hdr?'HDR':'SDR'}　·　{d.duration} 秒共 {frames.length} 幀　·　峰值 {(r.tris/1e6).toFixed(2)}M 三角面 / {r.calls} 次繪製</div>
    {d.official&&<div className="probes">
        <span>預熱獨立測量</span>
        <span>CPU · 120 步物理　<b>{d.baseline?d.baseline.toFixed(1)+' ms':'無資料'}</b></span>
        <span>GPU · 1080p 著色　<b>{d.shader?d.shader.toFixed(3)+' ms':'無資料'}</b></span>
      </div>}
      <details><summary>硬體與計時資料</summary>
        <div className="hardware">{d.renderer} · {navigator.hardwareConcurrency||'未知'} 個邏輯處理器</div>
        瀏覽器可能隱藏硬體資訊。物理時間為工作執行緒累計 {d.steps} 步的平均耗時。GPU 查詢共 {d.queries} 筆，未支援時不推估。正式模式另於預熱時量測固定 120 步物理工作與獨立著色測試的中位耗時，數字越低越好，均不加權計分。
      </details>
      <details><summary>本機歷史 · 同條件 {r.history.matches.length} 筆舊成績</summary>
        {!r.history.available?'瀏覽器未允許儲存紀錄。':!past?'尚無同條件舊成績。':<>
          <select aria-label="選擇歷史成績" value={index} onChange={e=>pick(Number(e.target.value))}>
          {r.history.matches.map((row,i)=><option key={row.at} value={i}>{new Date(row.at).toLocaleString()} · {row.score.toLocaleString()} 分</option>)}
          </select>
          <div>所選紀錄平均 {past.fps.toFixed(1)} FPS　·　1% Low {past.low.toFixed(1)} FPS</div>
        </>}
        僅在此瀏覽器保留最近 40 筆有效結果。
      </details>
      <details><summary>計分方式與比較限制</summary>正式分數 = 10,000 ×（平均 FPS × 80% + 1% Low × 20%）÷ 60。自由測試指數另乘每幀場景取樣像素 ÷ 2,073,600。1% Low 採最慢 1% 幀的平均耗時換算。P99 是第 99 百分位幀時間。這是本站渲染吞吐量指標，請只比較同版本、同級別、同負載及同解析度的結果，分數受螢幕更新率限制。時間軸每 0.25 秒彙整，事件線為預設時刻。</details>
    <div className="actions"><button onClick={download}>↓　匯出 CSV</button><button onClick={movie}>電影重播</button><button onClick={inspect}>災後巡覽</button><button onClick={reset}>返回主畫面</button><button className="primary" onClick={retry}>↻　再次測試</button></div>
  </div>
}
