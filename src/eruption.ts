import {origin,site} from './scene'
import {plume} from './plume'
import {magnification,wave} from './districts'
import * as T from 'three'

export function eruption(scene:T.Scene,random:()=>number){
  const root=new T.Group()

  scene.add(root)
  const age={value:0}
  const smoke=plume(root,random)
  const mobile=innerWidth<760
  const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),2000)
  const glow=new T.PointLight(0xff7721,0,500,1.4)
  const halo=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{age},
    vertexShader:`varying vec2 v;
      void main(){ v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 v;uniform float age;
      void main(){float r=length(v)*2.;
      gl_FragColor=vec4(1.,.36,.055,pow(max(0.,1.-r),2.)*1.6*exp(-age*.56));}`
  }))
  root.add(spray,glow,halo)
  spray.frustumCulled=false
  const data=Array.from({length:2000},(_,i)=>{
    spray.setColorAt(i,new T.Color(i%3===0?0xffb02c:i%2?0xe8fbff:0x9fd2dc))
    return [random()*Math.PI*2,random(),random(),random()]
  })
  let lastSite=-1
  const obj=new T.Object3D()
  return (t:number,level:number,camera:T.Camera,running:boolean,reduced:boolean,cloud:number)=>{
    if(lastSite!==site){
      lastSite=site
      for(let i=0;i<data.length;i++)spray.setColorAt(i,new T.Color(i%3===0?0xffb02c:site===0?0x544235:i%2?0xe8fbff:0x9fd2dc))
      spray.instanceColor!.needsUpdate=true
    }
    root.position.z=origin
    root.visible=running
    if(!running)return
    age.value=Math.max(0,t)
    root.scale.setScalar(t<0?.00001:1)
    glow.intensity=t<0?0:(reduced?460:2400)*magnification[level]**1.4*Math.exp(-.66*t)
    spray.visible=t>=0 && t<8
    if(t<0){smoke(.1,camera,1,1);return}
    const size=magnification[level]
    const burst=1-Math.exp(-t*5)
    const rise=1-Math.exp(-t*.36)
    const close=1-T.MathUtils.smoothstep(cloud,100,5200)
    const top=close*size*(7*burst+39*rise)+cloud*(1-.46/1.64)
    const radius=close*size*(9*burst+14*rise)+cloud*.46
    glow.position.y=top*.55
    halo.visible=!reduced&&cloud<300
    halo.position.y=top
    halo.quaternion.copy(camera.quaternion)
    halo.scale.setScalar(radius*6+28)
    smoke(t,camera,top,radius)
    if(!spray.visible)return
    spray.count=(mobile?[160,300,450,600]:[260,700,1250,2000])[level]
    for(let i=0;i<spray.count;i++){
      const [a,b,c,d]=data[i],spark=i%3===0
      const u=t-d*.42
      const speed=spark?10+b*16:4+b*4
      const r=(spark?speed:2+b*4)*u*size
      const y=u*((spark?14:19)+c*17-10*u)
      const foam=site!==0&&!spark && i%4===1
      obj.position.set(Math.cos(a)*(foam?t*wave[level]:r),foam?2+c*8*size*Math.exp(-.23*t):y*size,Math.sin(a)*(foam?t*wave[level]:r))
      const w=size*(foam?.34+b*.73:spark?.047:.045+b*.079)
      obj.scale.set(w,foam?w:w*(spark?10:8),w)
      if(u<0 || (!foam && y<0) || (foam && t>8))obj.scale.setScalar(0)
      obj.rotation.set(0,-a,Math.atan2(-speed,12+22*c-16*u),'YXZ')
      obj.updateMatrix()
      spray.setMatrixAt(i,obj.matrix)
    }
    spray.instanceMatrix.needsUpdate=true
  }
}
