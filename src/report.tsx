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
export function summarize(frames:Sample[],load:Load){
  const buckets=Array.from({length:40},()=>[] as number[])
  const distribution=bins.map(()=>0)
  let tris=0,calls=0
  for(const f of frames){
    buckets[Math.min(39,Math.floor(f.time*4))].push(f.ms)
    distribution[bins.findIndex(limit=>f.ms<=limit)]++
    tris=Math.max(tris,f.tris)
    calls=Math.max(calls,f.calls)
  }
  const stats=metrics(frames.map(f=>f.ms))
  const work=load.width*load.height*load.samples
  const score=Math.round(10000*(stats.fps*.8+stats.low*.2)*work/(1920*1080*60))
  const points=buckets.flatMap((v,i)=>v.length?[{...metrics(v),time:(i+.5)/4}]:[])
  return {frames,load,distribution,points,stats,score,tris,calls}
}
type Result=ReturnType<typeof summarize>
function Timeline({result,level}:{result:Result,level:number}){
  const [ms,switchUnit]=useState(false)
  const [hover,focus]=useState<number|null>(null)
  const values=result.points.map(p=>ms?p.ms:p.fps)
  const step=ms?1:5
  const max=Math.max(1,Math.ceil(Math.max(0,...values)/(step*4)))*step*4
  const x=(sec:number)=>sec*48
  const y=(value:number)=>125-120*value/max
  const path=result.points.map((p,i)=>[x(p.time),y(values[i])].join(',')).join(' ')
  const events=site===0?[0,1.1]:[0,(origin+12)/front[level],origin/wave[level]]
  const cursor=hover===null?-1:result.points.findIndex(p=>Math.abs(p.time-hover)<=.125)
  return <div className="timeline">
    <div className="chart-title">效能時間軸 <div>{['FPS','幀時間'].map((s,i)=><button key={s} aria-pressed={ms===!!i} onClick={()=>switchUnit(!!i)}>{s}</button>)}</div></div>
    <svg viewBox="-36 -4 528 154" aria-label={ms?'平均幀時間折線圖':'平均 FPS 折線圖'} onPointerLeave={()=>focus(null)} onPointerMove={e=>{
      const rect=e.currentTarget.getBoundingClientRect()
      focus(((e.clientX-rect.left)/rect.width*528-36)/48)
    }}>
      <defs><linearGradient id="fade" x2="0" y2="1"><stop stopColor="#52dcbd" stopOpacity=".32"/><stop offset="1" stopColor="#52dcbd" stopOpacity=".01"/></linearGradient></defs>
      {[0,1,2,3,4].map(i=><g key={i}><path d={'M0 '+y(max*i/4)+'h480'} stroke="#263f50"/><text textAnchor="end" x="-8" y={y(max*i/4)+4}>{max*i/4}</text></g>)}
      {[0,2,4,6,8,10].map(t=><text x={x(t)} y="143" key={t} textAnchor="middle">{t}s</text>)}
      {events.map((t,i)=><path key={i} d={'M'+x(t)+' 5v120'} stroke={colors[i]} strokeDasharray="3 3"/>)}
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
    <div className="key">{events.map((t,i)=><span key={i} style={{color:colors[i]}}>{t.toFixed(1)}s {(site===0?['爆發','地表下陷']:['爆發','建築衝擊','浪抵岸'])[i]}</span>)}</div>
  </div>
}
export function Report({result:r,model,level,profile,name,invalid,reset,retry,inspect}:{
  result:Result,model:number,level:number,profile:number,name:string,invalid:boolean,reset:()=>void,retry:()=>void,inspect:()=>void
}){
  const {load,stats,frames}=r
  function download(){
    const csv=['time_s,frame_ms,triangles,draw_calls,width,height,samples,level,score,valid,location,model',...frames.map(f=>
      [f.time.toFixed(5),f.ms.toFixed(4),f.tris,f.calls,load.width,load.height,load.samples,level+1,invalid?'':r.score,!invalid,locations[site],catalog[model].name].join(','))]
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([csv.join('\r\n')],{type:'text/csv'}))
    a.download='nuke-bench-lv'+(level+1)+'-'+load.samples+'x-'+site+'.csv'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  return <div className="report">
    <div className="report-head"><div><small>NUKE BENCH 3D　 /　 BENCHMARK</small><h1>效能測試報告</h1></div><div className="preset">LV.{level+1}　{name}　·　{profiles[profile]}</div></div>
    <div className="numbers">
      <div className="score"><span>綜合分數</span><strong>{invalid?'—':r.score.toLocaleString('en-US')}</strong></div>
      {[['平均 FPS',stats.fps],['1% Low FPS',stats.low],['平均幀時間',stats.ms],['P99 幀時間',stats.p99]].map(([label,value],i)=><div key={label}><span>{label}</span><strong>{Number(value).toFixed(i<2?1:2)}{i>1&&<em> ms</em>}</strong></div>)}
    </div>
    {invalid&&<p role="alert">本次無效。視窗或分頁狀態變更、樣本不足，或物理運算進度落後。</p>}
    <div className="charts">
      <Timeline result={r} level={level}/>
      <div className="hist"><div className="chart-title">幀時間分布 <small>ms</small></div>
        {r.distribution.map((n,i)=>{
          const pct=n*100/Math.max(1,frames.length)
          return <div key={i} className="bin" title={n+' 幀'}><span>{labels[i]}</span><div><div style={{background:colors[i],width:pct+'%'}}/></div>{pct.toFixed(1)}%</div>
        })}
      </div>
    </div>
    <div className="params">{load.width} × {load.height}　·　{load.samples} 次取樣 / 幀　·　WebGL 2 {load.hdr?'HDR':'SDR'}　·　10 秒共 {frames.length} 幀　·　峰值 {(r.tris/1e6).toFixed(2)}M 三角面 / {r.calls} 次繪製</div>
    <details><summary>計分方式與比較限制</summary>分數 = 10,000 ×（平均 FPS × 80% + 1% Low × 20%）÷ 60 × 每幀場景取樣像素 ÷ 2,073,600。1% Low 採最慢 1% 幀的平均耗時換算。P99 是第 99 百分位幀時間。這是本站渲染吞吐量指標，請只比較同版本、同級別、同負載及同解析度的結果，分數受螢幕更新率限制。時間軸每 0.25 秒彙整，事件線為預設時刻。</details>
    <div className="actions"><button onClick={download}>↓　匯出 CSV</button><button onClick={inspect}>災後巡覽</button><button onClick={reset}>返回主畫面</button><button className="primary" onClick={retry}>↻　再次測試</button></div>
  </div>
}
