import {front,reach,wave} from './districts'
import R from '@dimforge/rapier3d-compat'

export type Block = {x:number,y:number,z:number,w:number,h:number,d:number,car?:boolean}
type Message = {id:number,level:number,blocks:Block[],time:number}
let world:R.World
let step=0, generation=-1
let pieces:ReturnType<typeof piece>[]=[]
function piece(b:Block,i:number,level:number){
  const {x,y,z,w,h,d}=b
  const radius=Math.hypot(x,z-16)
  const desc=b.car?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.fixed()
  const body=world.createRigidBody(desc.setTranslation(x,y,z))
  world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setFriction(.6),body)
  const affected=radius<reach[level]
  return {body,radius,affected,blast:false,wet:false,i,car:b.car,origin:x,direction:z===-4?1:-1}
}
function reset({id,blocks,level}:Message){
  world?.free()
  world=new R.World({x:0,y:-17,z:0})
  world.timestep=1/60
  world.createCollider(R.ColliderDesc.cuboid(80,.7,31).setTranslation(0,.7,-31))
  pieces=blocks.map((b,i)=>piece(b,i,level))
  step=0
  generation=id
}
function advance({time,level}:Message){
  while(step<Math.floor(time*60)){
    const t=++step/60
    for(const p of pieces){
      const {body,i}=p
      const {x,y,z}=body.translation()
      if(p.car && !p.blast){
        const next=p.origin+t*6*p.direction
        const wrap=((next+225)%150)-75
        if(Math.abs(x-wrap)>100)body.setTranslation({x:wrap,y,z},true)
        body.setNextKinematicTranslation({x:wrap,y,z})
        p.radius=Math.hypot(x,z-16)
        p.affected=p.radius<reach[level]
      }
      if(!p.affected)continue
      const radius=p.radius
      // Stylized animation cues in scene units.
      if(!p.blast && t>=radius/front[level]){
        p.blast=true
        body.setBodyType(R.RigidBodyType.Dynamic,true)
        const speed=(p.car?4:7)+level*1.7
        body.setLinvel({x:x/radius*speed+Math.sin(i)*3,y:2+i%5,z:-speed*(.4+i%7/10)},true)
        body.setAngvel({x:-1-i%3,y:Math.cos(i),z:Math.sin(i)*2},true)
      }
      if(p.blast && !p.wet && t<9 && Math.hypot(x,z-16)<=t*wave[level] && y<8+level*2){
        p.wet=true
        body.setLinvel({x:x*.22,y:4+level,z:-9-level},true)
        body.setAngvel({x:-3,y:1,z:Math.cos(i)},true)
      }
    }
    world.step()
  }
}
R.init().then(()=>{
  self.onmessage=({data}:MessageEvent<Message>)=>{
    if(data.id!==generation)reset(data)
    advance(data)
    const poses=new Float32Array(pieces.length*7)
    let active=0,wet=0
    pieces.forEach(({body,blast,wet:washed},i)=>{
      if(blast)active++
      if(washed)wet++
      const v=body.translation(),q=body.rotation()
      poses.set([v.x,v.y,v.z,q.x,q.y,q.z,q.w],7*i)
    })
    self.postMessage({id:generation,poses,active,wet,step},{transfer:[poses.buffer]})
  }
  self.postMessage({ready:true})
})
