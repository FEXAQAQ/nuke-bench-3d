import {locate,site,origin,radiusAt} from './scene'
import {front,reach,wave} from './districts'
import {shoreDrop} from './coast'
import R from '@dimforge/rapier3d-compat'

export type Block = {x:number,y:number,z:number,w:number,h:number,d:number,car?:boolean}
type Message = {probe?:boolean,location:number,id:number,level:number,blocks:Block[],time:number}
let world:R.World
const ground:{body:R.RigidBody,x:number,z:number}[]=[]
let step=0, generation=-1
let pieces:ReturnType<typeof piece>[]=[]
function piece(b:Block,i:number,level:number){
  const {x,y,z,w,h,d}=b
  const radius=radiusAt(x,z)
  const desc=b.car?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.fixed()
  const body=world.createRigidBody(desc.setTranslation(x,y,z))
  world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setFriction(.6),body)
  const affected=radius<reach[level]
  return {body,radius,affected,blast:false,wet:false,i,car:b.car,origin:x,direction:z===-4?1:-1}
}
function reset({id,blocks,level,location}:Message){
  locate(location)
  world?.free()
  world=new R.World({x:0,y:-17,z:0})
  world.timestep=1/60
  ground.length=0
  for(let x=-126;x<129;x+=6)for(let z=-3;z>-138;z-=6){
    const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x,-6.6,z))
    world.createCollider(R.ColliderDesc.cuboid(3,8,3),body)
    ground.push({body,x,z})
  }
  world.createCollider(R.ColliderDesc.cuboid(100,1,50).setTranslation(0,-13,10))
  pieces=blocks.map((b,i)=>piece(b,i,level))
  step=0
  generation=id
}
function advance({time,level}:Message){
  while(step<Math.floor(time*60)){
    const t=++step/60
    if(t<6)for(const {body,x,z} of ground){
      body.setNextKinematicTranslation({x,y:-6.6-shoreDrop(x,z,t,level),z})
    }
    for(const p of pieces){
      const {body,i}=p
      const {x,y,z}=body.translation()
      if(p.car && !p.blast){
        const next=p.origin+t*6*p.direction
        const wrap=((next+225)%150)-75
        if(Math.abs(x-wrap)>100)body.setTranslation({x:wrap,y,z},true)
        body.setNextKinematicTranslation({x:wrap,y,z})
        p.radius=radiusAt(x,z)
        p.affected=p.radius<reach[level]
      }
      if(!p.affected)continue
      const radius=p.radius
      // Stylized animation cues in scene units.
      if(!p.blast && t>=radius/front[level]){
        p.blast=true
        body.setBodyType(R.RigidBodyType.Dynamic,true)
        const speed=(p.car?4:7)+level*1.7
        body.setLinvel({x:x/radius*speed+Math.sin(i)*3,y:2+i%5,z:speed*(z-origin)/Math.max(1,radius)*(.4+i%7/10)},true)
        body.setAngvel({x:-1-i%3,y:Math.cos(i),z:Math.sin(i)*2},true)
      }
      if(site!==0 && p.blast && !p.wet && t<9 && radiusAt(x,z)<=t*wave[level] && y<8+level*2){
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
    let baseline=0
    if(data.probe){
      advance({...data,time:.5})
      reset(data)
      const begin=performance.now()
      advance({...data,time:2})
      baseline=performance.now()-begin
      reset(data)
    }
    const start=performance.now(),before=step
    advance(data)
    const elapsed=step>before?performance.now()-start:0
    const poses=new Float32Array(pieces.length*7)
    let active=0,wet=0
    pieces.forEach(({body,blast,wet:washed},i)=>{
      if(blast)active++
      if(washed)wet++
      const v=body.translation(),q=body.rotation()
      poses.set([v.x,v.y,v.z,q.x,q.y,q.z,q.w],7*i)
    })
    self.postMessage({id:generation,poses,active,wet,step,elapsed,baseline},{transfer:[poses.buffer]})
  }
  self.postMessage({ready:true})
})
