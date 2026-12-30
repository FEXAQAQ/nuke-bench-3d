import * as T from 'three'
export const version='2.1.0'
export const compact=innerWidth<760
export const storageKey='nuke-bench.history.v2'
export type RecordRow={at:number,key:string,score:number,fps:number,low:number}
export function historyRows():RecordRow[]{
  const rows=JSON.parse(localStorage.getItem(storageKey)??'[]')
  if(!Array.isArray(rows))return []
  return rows.filter(r=>r&&typeof r.key==='string'&&[r.at,r.score,r.fps,r.low].every(Number.isFinite)).slice(0,40)
}
export function record(row:RecordRow,valid:boolean){
  try{
    const rows=historyRows()
    const matches=rows.filter(r=>r.key===row.key)
    if(valid)localStorage.setItem(storageKey,JSON.stringify([row,...rows].slice(0,40)))
    return {matches,available:true}
  }catch{return {matches:[],available:false}}
}
export function instruments(renderer:import('three').WebGLRenderer){
  const gl=renderer.getContext() as WebGL2RenderingContext
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER))
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  let pending:WebGLQuery|null=null,frame=0
  const timings:number[]=[]
  // A separate fixed shader pass during pre-roll. Never wait synchronously for the GPU.
  const target=new T.WebGLRenderTarget(1920,1080,{depthBuffer:false})
  const scene=new T.Scene(),camera=new T.Camera()
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`void main(){
      vec2 p=gl_FragCoord.xy/1080.;
      for(int i=0;i<32;i++)p=sin(p.yx*1.53+vec2(.12,.38))+p*.25;
      gl_FragColor=vec4(.5+.45*p,.25,1.);
    }`
  })))
  let shaderMs=0
  function warm(t:number){
    if(t< -2&&timings.length<8&&begin()){
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      gl.endQuery(timer.TIME_ELAPSED_EXT)
    }
    if(t>= -2||timings.length>=8){
      const samples=timings.slice(1).sort((a,b)=>a-b)
      shaderMs=samples.length>=3?samples[Math.floor(samples.length/2)]:0
      reset()
      return true
    }
    return false
  }
  function reset(){
    if(pending)gl.deleteQuery(pending)
    pending=null
    timings.length=frame=0
  }
  function begin(){
    if(!timer)return false
    if(gl.getParameter(timer.GPU_DISJOINT_EXT))reset()
    if(pending&&gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE)){
      const ns=gl.getQueryParameter(pending,gl.QUERY_RESULT)
      if(ns>0&&Number.isFinite(ns))timings.push(ns/1e6)
      gl.deleteQuery(pending)
      pending=null
    }
    if(pending||frame++%8!==0)return false
    pending=gl.createQuery()
    if(!pending)return false
    gl.beginQuery(timer.TIME_ELAPSED_EXT,pending)
    return true
  }
  return {gpu,reset,begin,warm,get shaderMs(){return shaderMs},end:()=>gl.endQuery(timer.TIME_ELAPSED_EXT),
    readings:()=>({gpuMs:timings.reduce((a,b)=>a+b,0),queries:timings.length})}
}
