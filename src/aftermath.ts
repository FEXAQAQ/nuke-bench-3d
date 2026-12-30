import {cue} from './sequence'
import {radiusAt,site} from './scene'
import {shoreDrop} from './coast'
import * as T from 'three'
import {front,reach,wave} from './districts'
import {collapseDust} from './dust'

// Fire, smoke and dust are anchored to the same city coordinates as the towers.
export function aftermath(scene:T.Scene){
  let seed=817
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const spots:{x:number,z:number,k:number,size:number}[]=[]
  for(let x=-480;x<=480;x+=12)for(let z=-12;z>-370;z-=13){
    const r=Math.hypot(x,z)
    if(rand()>(r<90?.52:.22))continue
    spots.push({x,z,k:rand(),size:5+rand()*9})
  }
  const tex=new T.DataTexture(Uint8Array.from({length:65536},()=>rand()*256),256,256,T.RedFormat)
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  const age={value:0}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{age,grain:{value:tex}},
    vertexShader:`
      varying vec2 v;
      varying float seed;
      void main(){
        v=uv;
        seed=instanceMatrix[3].x*.1+instanceMatrix[3].z;
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        p.x+=uv.y*uv.y*instanceMatrix[1].y*.25;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform float age;
      varying vec2 v;
      varying float seed;
      void main(){
        vec2 q=vec2(v.x*2.-1.,v.y);
        vec2 coord=(q*vec2(5.,19.)+vec2(seed,-age*5.))/256.;
        float f=.64*texture2D(grain,coord).r+.36*texture2D(grain,coord*2.34).r;
        float dist=abs(q.x+.15*sin(seed+q.y*8.+age)+.35*(f-.5));
        float a=(1.-smoothstep(.04,.76,dist+.28*q.y-.4*(f-.5)))*(1.-smoothstep(.42,1.,q.y));
        a*=smoothstep(.0,.115,q.y+.035*(f-.8));
        float fire=(1.-smoothstep(.055,.24,q.y+dist*.37-f*.17))*smoothstep(.02,.08,q.y);
        vec3 c=mix(vec3(.024,.019,.021)*(.2+f*3.),vec3(2.5,.18+.58*fire*f,.008),fire);
        gl_FragColor=vec4(c,a*(.68+fire*.32));
      }`
  })
  const smoke=new T.InstancedMesh(new T.PlaneGeometry(),mat,spots.length)
  smoke.frustumCulled=false
  smoke.renderOrder=-1
  scene.add(smoke)
  const soot=collapseDust(spots.length*3,true)
  soot.renderOrder=0
  scene.add(soot)
  const lights=Array.from({length:innerWidth<760?0:5},()=>{
    const light=new T.PointLight(0xff823d,0,24,1.75)
    scene.add(light)
    return light
  })
  const fragments=Array.from({length:innerWidth<760?480:1700},()=>{
    const x=rand()*146-73,z=-10-rand()*32
    return {x,z,a:rand(),b:rand(),k:rand()}
  })
  const shard=new T.IcosahedronGeometry(.61)
  const points=shard.attributes.position
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
    points.setXYZ(i,x+.47*y,y*.72,z*(1+.88*x))
  }
  shard.computeVertexNormals()
  const debris=new T.InstancedMesh(shard,new T.MeshLambertMaterial(),fragments.length)
  debris.frustumCulled=false
  const block=new T.Object3D()
  fragments.forEach((_,i)=>debris.setColorAt(i,new T.Color([0xcfa987,0x282028,0x70645e,0xe6dacf][i%4])))
  scene.add(debris)
  const m=new T.Matrix4()
  return (t:number,level:number,time:number,id:number)=>{
    const clock=t>=10?time:t
    age.value=clock
    let n=0,billows=0
    const nearest=lights.map(()=>Infinity)
    for(const light of lights)light.intensity=0
    for(const {x,z,k,size} of spots){
      const hit=cue(x,z,k,id,level)
      const u=t-hit.start
      if(u<=0 || hit.loss<.56)continue
      if(shoreDrop(x,z,t,level)>1.35)continue
      const height=size*(1.6+k*3)*T.MathUtils.smoothstep(u,0,2.3)
      const slot=Math.round(x/21)+2
      if(lights[slot]&&-z<nearest[slot]){
        nearest[slot]=-z
        const light=lights[slot]
        light.position.set(x+2*k,3+height*.09,z+1)
        light.intensity=height*(2.9+.38*Math.sin(clock*12+x)+.22*Math.sin(clock*23+z))
      }
      smoke.setMatrixAt(n++,m.makeScale(size*(1.15+k),height,1).setPosition(x+2*k,-.55+height/2,z))
      if(innerWidth<760&&radiusAt(x,z)>84)continue
      for(let j=0;j<3;j++){
        const life=(clock*(.13+k*.058)+k+j/3)%1
        if(u<life*3.2)continue
        const scale=size*(.8+1.6*life)
        soot.setMatrixAt(billows++,m.makeScale(scale,life,(k+j*.41)%1)
          .setPosition(x+2*k+life*life*size,1+height*(.19+.79*life),z-3*life))
      }
    }
    soot.count=billows
    soot.instanceMatrix.needsUpdate=true
    debris.visible=t>0
    if(t>0){
      const clock=Math.max(0,t)
      let count=0
      for(const {x,z,a,b,k} of fragments){
        const r=radiusAt(x,z)
        if(r>reach[level])continue
        const u=clock-r/front[level]-.4*a
        if(u<=0)continue
        const flight=Math.min(u,1.3+2.2*b)
        const h=1.6+Math.max(0,(1.3+2.2*b-flight)*flight*8)
        const drag=site===0?0:T.MathUtils.smoothstep(clock-r/wave[level],0,1.4)
        block.position.set(x+(a-.5)*flight*15+x*.18*drag,h,z+(k-.46)*flight*19-drag*12)
        const ground=shoreDrop(block.position.x,block.position.z,t,level)
        block.position.y=Math.max(.08+Math.sin(clock*1.4+x)*.09,h-ground)
        block.rotation.set(a*flight*7,k*flight*5,b*flight*8)
        block.scale.set(.24+a,.13+b*.4,.22+k)
        block.updateMatrix()
        debris.setMatrixAt(count++,block.matrix)
      }
      debris.count=count
      debris.instanceMatrix.needsUpdate=true
    }
    smoke.count=n
    smoke.instanceMatrix.needsUpdate=true
  }
}
