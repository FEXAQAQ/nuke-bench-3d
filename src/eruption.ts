import {magnification,front,wave,reach} from './districts'
import * as T from 'three'

export function eruption(scene:T.Scene,random:()=>number){
  const root=new T.Group()
  root.position.z=16
  scene.add(root)
  const age={value:0}
  const noise=new T.DataTexture(Uint8Array.from({length:65536},()=>random()*256),256,256,T.RedFormat)
  noise.wrapS=noise.wrapT=T.RepeatWrapping
  noise.minFilter=noise.magFilter=T.LinearFilter
  noise.needsUpdate=true
  const fire=new T.ShaderMaterial({
    uniforms:{age,grain:{value:noise}},
    vertexShader:`
      uniform sampler2D grain;
      uniform float age;
      varying vec3 point,n;
      void main(){
        vec2 uvNoise=(position.xy*4.+position.z*vec2(3.,2.)+instanceMatrix[3].xz+age*.5)/256.;
        float curl=texture2D(grain,uvNoise).r-.5;
        vec4 v=instanceMatrix*vec4(position*(1.+.42*curl),1.);
        point=v.xyz;
        n=normalize(mat3(instanceMatrix)*normal);
        gl_Position=projectionMatrix*modelViewMatrix*v;
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform float age;
      varying vec3 point,n;
      float field(vec3 v){
        vec2 uv=v.xy+floor(v.z)*vec2(17.,61.);
        return mix(texture2D(grain,uv/256.).r,texture2D(grain,(uv+vec2(17.,61.))/256.).r,smoothstep(0.,1.,fract(v.z)));
      }
      void main(){
        vec3 q=point*.39-vec3(0.,age*1.8,0.);
        float f=.52*field(q)+.28*field(q*2.3)+.14*field(q*5.)+.06*field(q*11.);
        vec3 norm=normalize(n);
        float hot=1.38-.167*age+(f-.5)*2.1-norm.y*.22-length(point.xz)*.005;
        vec3 smoke=mix(vec3(.065,.046,.068),vec3(.56,.50,.48),clamp(f*.66+.53*dot(norm,vec3(-.6,.75,.2)),0.,1.));
        vec3 col=mix(smoke,vec3(.93,.135,.012),smoothstep(.08,.46,hot));
        col=mix(col,vec3(1.,.60,.045),smoothstep(.39,.84,hot));
        col=mix(col,vec3(1.,.99,.79),smoothstep(.76,1.26,hot));
        gl_FragColor=vec4(col,1.);
      }`
  })
  const mobile=innerWidth<760
  const cloud=new T.InstancedMesh(new T.IcosahedronGeometry(1,mobile?1:2),fire,152)
  const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial(),2000)
  const glow=new T.PointLight(0xff7721,0,500,1.4)
  const shock=new T.Mesh(new T.TorusGeometry(1,.012,6,144),new T.MeshBasicMaterial({transparent:true,depthWrite:false}))
  shock.rotation.x=Math.PI/2
  const halo=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{age},
    vertexShader:`varying vec2 v;
      void main(){ v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 v;uniform float age;
      void main(){float r=length(v)*2.;
      gl_FragColor=vec4(1.,.36,.055,pow(max(0.,1.-r),2.)*1.6*exp(-age*.56));}`
  }))
  root.add(cloud,spray,glow,shock,halo)
  cloud.frustumCulled=spray.frustumCulled=false
  const data=Array.from({length:2000},(_,i)=>{
    spray.setColorAt(i,new T.Color(i%3===0?0xffb02c:i%2?0xe8fbff:0x9fd2dc))
    return [random()*Math.PI*2,random(),random(),random()]
  })
  const obj=new T.Object3D()
  const smooth=T.MathUtils.smoothstep
  return (t:number,level:number,camera:T.Camera,running:boolean)=>{
    root.visible=running
    if(!running)return
    age.value=Math.max(0,t)
    root.scale.setScalar(t<0?.00001:1)
    glow.intensity=t<0?0:3300*magnification[level]**1.4*Math.exp(-.66*t)
    if(t<0)return
    const size=magnification[level]
    const burst=1-Math.exp(-t*5)
    const rise=1-Math.exp(-t*.36)
    const top=size*(7*burst+39*rise)
    const radius=size*(9*burst+14*rise)
    glow.position.y=top*.55
    halo.position.y=top
    halo.quaternion.copy(camera.quaternion)
    halo.scale.setScalar(radius*6+28)
    shock.scale.setScalar(t*front[level])
    shock.position.y=2+t*4
    shock.material.opacity=1-smooth(t,1,reach[level]/front[level])
    cloud.count=[72,100,128,152][level]
    for(let i=0;i<cloud.count;i++){
      const [a,b,c,d]=data[i]
      const stem=i%4===0
      const angle=a+t*(.08+c*.035)
      const r=stem?radius*.14*b:radius*Math.sqrt(b)*.84
      const y=stem?top*i/cloud.count:top+radius*(.32-b*.46+.25*(c-.5))
      const s=radius*(stem?.19+.13*d:.21+.19*d)
      obj.position.set(Math.cos(angle)*r,y,Math.sin(angle)*r)
      obj.scale.set(s,s*(stem?1.6:.83),s)
      obj.rotation.set(stem?0:c+t*.25,a,stem?0:b)
      obj.updateMatrix()
      cloud.setMatrixAt(i,obj.matrix)
    }
    cloud.instanceMatrix.needsUpdate=true
    spray.count=(mobile?[160,300,450,600]:[260,700,1250,2000])[level]
    for(let i=0;i<spray.count;i++){
      const [a,b,c,d]=data[i],spark=i%3===0
      const u=t-d*.42
      const speed=spark?10+b*16:4+b*4
      const r=speed*u*size
      const y=u*((spark?14:8)+c*22-8*u)
      const foam=!spark && i%4===1
      obj.position.set(Math.cos(a)*(foam?t*wave[level]:r),foam?2+c*8*size*Math.exp(-.23*t):y*size,Math.sin(a)*(foam?t*wave[level]:r))
      const w=size*(foam?.25+b*.64:spark?.064:.17)
      obj.scale.set(w,foam?w:w*(spark?14:9),w)
      if(u<0 || (!foam && y<0) || (foam && t>7))obj.scale.setScalar(0)
      obj.rotation.set(0,-a,Math.atan2(-speed,12+22*c-16*u),'YXZ')
      obj.updateMatrix()
      spray.setMatrixAt(i,obj.matrix)
    }
    spray.instanceMatrix.needsUpdate=true
  }
}
