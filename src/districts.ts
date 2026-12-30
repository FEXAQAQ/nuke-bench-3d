import {cue} from './sequence'
import {origin,radiusAt} from './scene'
import * as T from 'three'
import {front,field} from './coast'
import {masonry} from './masonry'
import {collapseDust} from './dust'
import type {waterfront} from './waterfront'

// Art direction in arbitrary scene units. No real-world yield conversion.
export const reach=[90,165,245,340]
export {front}
export const wave=[9,13,18,24]
export const magnification=[1.5,2.25,3,3.8]

export function districts(scene:T.Scene,rand:()=>number,kit:ReturnType<typeof waterfront>){
  const towers:{x:number,y:number,z:number,h:number,w:number,d:number,color:number,seed:number}[]=[]
  const glass=[0x68757d,0x87979c,0x596671,0x758684,0x848c92,0xadb1ae]
  const homes=[0xb3a897,0xa38a79,0xc3bcad,0x8a908d,0x927f70,0xb6b5af]
  const tiles=[0x856456,0x76615b,0x697071,0x917e71,0x777570]
  for(let x=-480;x<=480;x+=12)for(let z=-12;z>=-366;z-=13){
    if(Math.abs(x)<84 && z>-60)continue
    const cluster=(.5+.5*Math.cos((x+67)*.047)*Math.sin(z*.035))**3
    const park=(Math.abs(x/12+Math.floor(-z/78)*3)%11===3 && (-z-12)%78<26)
    const h=park?2.6:4+(14+cluster*64)*rand()**1.35
    const palette=h>18 || (h>10 && Math.sin(x*.066+z*.02)>0)?glass:homes
    towers.push({x,y:1,z,h,w:6+rand()*4,d:6+rand()*5,
      color:palette[Math.floor(rand()*palette.length)],seed:rand()})
  }
  const mobile=innerWidth<760
  const mat=masonry()
  const box=new T.BoxGeometry()
  const walls=new T.InstancedMesh(box,mat,towers.length)
  const roofs=new T.InstancedMesh(box,new T.MeshStandardMaterial(),towers.length)
  const crowns=new T.InstancedMesh(box,new T.MeshStandardMaterial(),towers.length)
  walls.castShadow=walls.receiveShadow=true
  roofs.receiveShadow=true
  if(!mobile)scene.add(crowns,roofs)
  const dust=collapseDust(towers.length+100)
  scene.add(walls,dust)
  const slabs=new T.InstancedMesh(mobile?box:new T.BoxGeometry(1,1,3,2,3),masonry(true),towers.length*3)
  slabs.frustumCulled=false
  slabs.castShadow=slabs.receiveShadow=true
  scene.add(slabs)
  const obj=new T.Object3D(),tint=new T.Color()
  let previous=-2,prepared=-1,total=0,source=NaN,model=-1
  let foundations:ReturnType<typeof field>[]=[]
  return (t:number,level:number,id:number)=>{
    if(prepared!==level||source!==origin||model!==id){
      model=id
      source=origin
      foundations=towers.map(({x,z})=>field(x,z,level))
      prepared=level
    }else if(t<0 && previous===-1 || t===previous)return total
    previous=t<0?-1:t
    kit.resetOuter()
    let count=0,affected=0,blocks=0
    towers.forEach(({x,y,z,h,w,d,color,seed},i)=>{
      const r=radiusAt(x,z)
      const {depth,start}=foundations[i]
      const drop=depth*T.MathUtils.smoothstep(t-start,0,1.1)
      const hit=cue(x,z,seed,id,level)
      const age=hit.loss>0?t-hit.start:depth>1.65?t-start:-1
      const partial=depth<=1.65&&hit.loss<.62
      if(age>0)affected++
      const segments=age<=0||partial?1:mobile?2:h>20?4:3
      const span=h/segments
      const fall=T.MathUtils.smoothstep(age,0,1.3+seed)
      for(let j=0;j<segments;j++){
        const local=Math.max(0,age-.11*j)
        const f=T.MathUtils.smoothstep(local,0,.7+seed+.17*j)
        const phase=seed*53+j*3.7
        const angle=f*(partial?.12:1)*(.32+Math.abs(Math.sin(phase))*.98)
        const bearing=Math.atan2(-x,origin-z)+Math.cos(phase)*.9
        const spread=f*(partial?.05:1)*(j+1)*(.8+seed*2.5)
        const crush=1-f*(partial?.25:1)*(.22+.21*seed)
        const half=(Math.cos(angle)*span*crush+Math.sin(angle)*d)*.5
        const base=Math.max(half+j*f*.55,span*(j+.5)-local*local*9)
        obj.position.set(x-spread*Math.sin(bearing),y+base-drop,z-spread*Math.cos(bearing))
        obj.rotation.set(-angle,bearing*f,0,'YXZ')
        obj.scale.set(w,span*crush,d)
        obj.updateMatrix()
        const dest=j===0?walls:slabs
        const index=j===0?i:blocks++
        if(f>.18&&r<127&&kit.fracture(obj.matrix,tint.setScalar(.68+.25*seed-.29*f))){
          obj.scale.setScalar(0)
          obj.updateMatrix()
        }
        dest.setMatrixAt(index,obj.matrix)
        dest.setColorAt(index,tint.setHex(color).multiplyScalar(1-(.32+seed*.4)*f))
      }
      const length=span
      if(!mobile){
        const high=h>18, cap=high?1.6:.5
        const roof=high?0x85898a:tiles[Math.floor(seed*tiles.length)]
        obj.translateY(obj.scale.y/2+cap*.46)
        const missing=obj.scale.y===0
        obj.scale.set(w*(high?.87:1.04),cap,d*(high?.87:1.04))
        if(missing)obj.scale.setScalar(0)
        obj.updateMatrix()
        roofs.setMatrixAt(i,obj.matrix)
        roofs.setColorAt(i,tint.setHex(roof).multiplyScalar(1-.47*fall))
        const spire=h>38 && seed>.4
        const rise=spire?7+seed*5:high?2.6:1
        obj.translateY((cap+rise)*.49)
        obj.scale.set(spire?.42:w*.45,rise,spire?.42:d*.42)
        if(missing)obj.scale.setScalar(0)
        obj.updateMatrix()
        crowns.setMatrixAt(i,obj.matrix)
        crowns.setColorAt(i,tint.setHex(high?color:0x98938b).multiplyScalar(1-.45*fall))
      }
      if(age>0 && age<6){
        const s=(partial?.4:1)*(18+seed*25)*T.MathUtils.smoothstep(age,0,2.8)
        obj.position.set(x+age*2,2+age*(1+seed)+.12*h-drop,z)
        obj.rotation.set(0,0,0)
        obj.scale.set(s,age/6,seed)
        obj.updateMatrix()
        dust.setMatrixAt(count++,obj.matrix)
      }
    })
    for(let x=-69;x<=72;x+=6)for(let z=-12;z>=-48;z-=12){
      const r=radiusAt(x,z),age=t-r/front[level]
      if(age<=0||age>5||r>=reach[level])continue
      const k=.5+.5*Math.sin(x*14+z)
      obj.rotation.set(0,0,0)
      obj.position.set(x+age*(1+k),2+age*(1.5+k),z-age)
      obj.scale.set((14+k*17)*T.MathUtils.smoothstep(age,0,1.9),age/5,k)
      obj.updateMatrix()
      dust.setMatrixAt(count++,obj.matrix)
    }
    slabs.count=blocks
    if(slabs.instanceColor)slabs.instanceColor.needsUpdate=true
    slabs.instanceMatrix.needsUpdate=true
    dust.count=mobile?Math.min(count,150):count
    walls.instanceColor!.needsUpdate=true
    if(!mobile)roofs.instanceColor!.needsUpdate=crowns.instanceColor!.needsUpdate=true
    for(const mesh of [walls,roofs,crowns,dust])mesh.instanceMatrix.needsUpdate=true
    total=affected
    return affected
  }
}
