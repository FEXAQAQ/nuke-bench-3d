import {architecture,streetDebris} from './borough'
import * as T from 'three'
import {masonry} from './masonry'
import {collapseDust} from './dust'

// 24 Rapier runs, 41 samples at 15 Hz, 6 wall sections + cap + 12 shards.
// Each record stores translation, quaternion and dimensions in local scene units.
export function fractures(group:T.Group,blocks:T.InstancedMesh,lots:T.InstancedBufferAttribute){
  const mobile=innerWidth<760,limit=mobile?200:620
  const kit=architecture(group,limit),street=streetDebris(group)
  let revision=-1
  const sites:Parameters<typeof street.draw>[1]=[]
  let frames:Float32Array|undefined
  fetch('./collapse.bin').then(async response=>{
    if(!response.ok)throw Error('Missing motion library')
    const data=new Float32Array(await response.arrayBuffer())
    if(data.length!==24*41*19*10)throw Error('Invalid motion library')
    frames=data
  }).catch(error=>console.warn(error))
  const walls=new T.InstancedMesh(new T.BoxGeometry(),masonry(),limit*7)
  const rubble=new T.InstancedMesh(new T.BoxGeometry(1,1,1,3,2,4),masonry(true),limit*7)
  const shadow=new T.InstancedMesh(new T.PlaneGeometry().rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;
      void main(){vec2 d=abs(v-.5);gl_FragColor=vec4(.015,.012,.01,.56*(1.-smoothstep(.27,.5,max(d.x,d.y))));}`
  }),limit)
  shadow.frustumCulled=rubble.frustumCulled=false
  const chips=new T.InstancedMesh(new T.DodecahedronGeometry(.58),new T.MeshLambertMaterial(),limit*12)
  const dust=collapseDust(limit*3)
  walls.frustumCulled=chips.frustumCulled=false
  group.add(walls,chips,dust,rubble,shadow)
  const mat=new T.Matrix4(),a=new T.Quaternion(),b=new T.Quaternion()
  const scale=new T.Vector3(),p=new T.Vector3(),tint=new T.Color()
  const near:{i:number,distance:number}[]=[]
  let lastX=Infinity,lastZ=Infinity,lastTime=NaN
  return (camera:T.Camera,target:T.Vector3,t:number,invalidate:boolean)=>{
    if(!frames)return
    const data=frames
    const x=camera.position.y<300?(camera.position.x+target.x)*.5:target.x
    const z=camera.position.y<300?(camera.position.z+target.z)*.5:target.z
    const enabled=camera.position.y<580
    const changed=invalidate||revision!==kit.revision||Math.hypot(lastX-x,lastZ-z)>26||enabled!==walls.visible
    if(changed){
      revision=kit.revision
      sites.length=0
      kit.clear()
      for(const {i} of near)lots.setW(i,0)
      near.length=0
      if(enabled)for(let i=0;i<blocks.count;i++){
        const offset=i*16
        const distance=(blocks.instanceMatrix.array[offset+12]-x)**2+(blocks.instanceMatrix.array[offset+14]-z)**2
        if(distance<310**2)near.push({i,distance})
      }
      near.sort((a,b)=>a.distance-b.distance)
      if(near.length>limit)near.length=limit
      for(const {i} of near){
        lots.setW(i,1)
        if(sites.length<96){
          blocks.getMatrixAt(i,mat)
          const [w,,,,,h,,,,,d,,x,,z]=mat.elements
          sites.push({x,z,w,h,d,start:lots.getX(i),loss:lots.getY(i)})
        }
      }
      street.debris.visible=street.dust.visible=enabled
      lots.needsUpdate=true
      lastX=x
      lastZ=z
      rubble.visible=shadow.visible=walls.visible=chips.visible=dust.visible=enabled
    }
    if(!enabled||(!changed&&t===lastTime))return
    lastTime=t
    kit.clear()
    street.draw(t,sites,changed)
    let wallCount=0,piles=0,shadows=0,debrisCount=0,billows=0
    for(const {i} of near){
      blocks.getMatrixAt(i,mat)
      const [w,,,,,h,,,,,d,,cx,,cz]=mat.elements
      const key=lots.getZ(i),loss=lots.getY(i),age=t-lots.getX(i)
      const band=h<11?0:h<22?1:h<38?2:3
      const clip=band*6+Math.floor((key*37%1)*6)
      const sy=h/[7,15,29,48][band]
      const breakAge=age-.12-key*.18
      const collapsed=loss>.57&&breakAge>0
      const sample=collapsed?Math.min(40,breakAge*15*(.94+key*.26)):0
      const u=Math.floor(sample),f=sample-u
      const dark=T.MathUtils.smoothstep(age,0,1.2)*loss
      const base=1-dark*.82
      const cast=Math.min(14,h*.41)*(1-dark*.72)
      shadow.setMatrixAt(shadows++,mat.makeScale(w+6+cast,1,d+6+cast*.52)
        .setPosition(cx+cast*.43,1.28-dark*.31,cz+cast*.21))
      const intact=!collapsed&&kit.place(cx,base,cz,w,h,d,key,dark)
      for(let j=0;!intact&&j<(collapsed?19:7);j++){
        const first=((clip*41+u)*19+j)*10
        const next=u===40?first:first+190
        const read=(k:number)=>data[first+k]*(1-f)+data[next+k]*f
        a.fromArray(data,first+3).slerp(b.fromArray(data,next+3),f)
        scale.set(read(7)*w/10,read(8)*sy,read(9)*d/10)
        const setback=1-(j>=4?.08:j>=2?.03:0)*(key>.53?1:0)
        scale.x*=setback
        scale.z*=setback
        p.set(cx+read(0)*w/10*setback,base+read(1)*sy,cz+read(2)*d/10)
        mat.compose(p,a,scale)
        blocks.getColorAt(i,tint)
        if(j===6){
          scale.x*=.6+key
          scale.z*=key<.38?.42:1.1
          p.x+=key*2*(1-Math.min(1,sample/8))
          p.z+=Math.sin(i)*1.3*(1-Math.min(1,sample/8))
          mat.compose(p,a,scale)
        }
        if(j===6)tint.setHex(key>.5?0x696359:0x91969a)
        tint.multiplyScalar((.95+.05*(j%2))-dark*(.45+.24*key))
        if(j<7&&sample>4){
          rubble.setMatrixAt(piles,mat)
          rubble.setColorAt(piles++,tint)
        }else if(j<7){
          walls.setMatrixAt(wallCount,mat)
          walls.setColorAt(wallCount++,tint)
        }else{
          chips.setMatrixAt(debrisCount,mat)
          chips.setColorAt(debrisCount++,tint.multiplyScalar(.63+j%3*.3))
        }
      }
      if(age>0&&loss>.15&&age<5)for(let k=0;k<(collapsed?3:1);k++){
        const life=(age-k*(.32+.16*key))/3.7
        if(life<=0||life>=1)continue
        const size=(12+Math.min(h,28)*.58+key*15)*Math.min(1,life*6)
        mat.makeScale(size,life,(key+k*.37)%1)
        mat.setPosition(cx+life*11+Math.sin(i+k)*6,base+life*15+(k===0?h*.27:1),cz+Math.cos(i+k)*6)
        dust.setMatrixAt(billows++,mat)
      }
    }
    kit.finish()
    shadow.count=shadows
    rubble.count=piles
    walls.count=wallCount
    chips.count=debrisCount
    dust.count=billows
    for(const mesh of [walls,chips,dust,shadow,rubble]){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
}
