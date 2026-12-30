// node assets/collapse.mjs — deterministic motion library for suburban LOD.
import R from '@dimforge/rapier3d-compat'
import {writeFileSync} from 'node:fs'
await R.init()
let seed=7941
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const data=[]
for(let clip=0;clip<24;clip++){
  const height=[7,15,29,48][Math.floor(clip/6)]
  const world=new R.World({x:0,y:-53,z:0})
  world.createCollider(R.ColliderDesc.cuboid(100,1,100).setTranslation(0,-1,0))
  const angle=clip*2.4
  const pieces=[]
  for(let i=0;i<19;i++){
    const tier=Math.floor(i/2)
    const chip=i>=7
    const y=chip?height*(.25+.68*rand()):i===6?height+.74:height*(tier+.5)/3
    const x=chip?10*rand()-5:i===6?-1:(i%2-.5)*5
    const z=chip?(i%2?5.6:-5.6):0
    const position={x,y,z}
    // Intact walls turn into thinner floor plates when supports fail.
    const size=chip?[.14+.64*rand(),.12+.3*rand(),.18+.53*rand()]:i===6?[2,.7,2.6]:[2.48,height/6,5]
    pieces.push({position,size,chip,start:Math.floor(chip?rand()*23:tier*5+rand()*4)})
  }
  for(let tick=0;tick<=160;tick++){
    for(const piece of pieces){
      const {position,size,chip,start}=piece
      if(tick===start+1){
        const body=piece.body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(position.x,position.y,position.z))
        world.createCollider(R.ColliderDesc.cuboid(size[0],size[1]*(size[0]>2?.28:1),size[2])
          .setFriction(.75).setRestitution(chip?.31:.08),body)
        const f=chip?14:4,dir=angle+(rand()-.5)*(chip?6:1.6)
        body.setLinvel({x:f*Math.cos(dir),y:chip?rand()*12:-2,z:f*Math.sin(dir)},true)
        const spin=chip?19:2.6
        body.setAngvel({x:(rand()-.5)*spin,y:(rand()-.5)*spin,z:(rand()-.5)*spin},true)
      }
      if(tick%4===0){
        const p=piece.body?.translation()??position,q=piece.body?.rotation()??{x:0,y:0,z:0,w:1}
        if(tick===160&&p.y===position.y)throw Error("Unmoved fragment")
        const scale=size[0]>2?1-.72*Math.min(1,Math.max(0,(tick-start)/8)):1
        data.push(p.x,p.y,p.z,q.x,q.y,q.z,q.w,2*size[0],2*size[1]*scale,2*size[2])
      }
    }
    world.step()
  }
  world.free()
}
if(!data.every(Number.isFinite))throw Error('Invalid motion')
writeFileSync(new URL('../public/collapse.bin',import.meta.url),new Float32Array(data))
