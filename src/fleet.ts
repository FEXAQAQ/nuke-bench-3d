import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

type Kind='cargo'|'ferry'|'sail'

// Bow points along local +X. Merge each design into one draw call.
function vessel(kind:Kind){
  const parts:T.BufferGeometry[]=[]
  function paint(g:T.BufferGeometry,hex:number){
    const geometry=g.index?g.toNonIndexed():g
    geometry.deleteAttribute('uv')
    geometry.computeVertexNormals()
    const color=new T.Color(hex)
    const attr=new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3)
    for(let i=0;i<attr.count;i++)attr.setXYZ(i,color.r,color.g,color.b)
    geometry.setAttribute('color',attr)
    parts.push(geometry)
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number){
    paint(new T.BoxGeometry(w,h,d).translate(x,y,z),color)
  }
  const white=0xfff7de,navy=0x102a46,red=0xe74b29
  const outline=new T.Shape()
  outline.moveTo(-9,-2.2)
  for(const [x,z] of [[5,-2.2],[8,-1.4],[10,0],[8,1.4],[5,2.2],[-9,2.2]])outline.lineTo(x,z)
  function hull(y:number,h:number,color:number){
    paint(new T.ExtrudeGeometry(outline,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,y,0),color)
  }
  hull(-.85,1.32,red)
  hull(.47,1.18,kind==='sail'?white:navy)
  hull(1.65,.18,white)
  if(kind==='cargo'){
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      const x=-3.3+col*2.8
      for(let j=0;j<1+(col+row)%2;j++)
        box(x,2.39+j*1.14,(row-1)*1.35,2.69,1.1,1.28,[0xe35124,0xffb11b,0x169e95,0x2872c1][(row+col+j)%4])
    }
    box(-6.6,3,0,3,2.5,3.8,white)
    box(-6.6,4.5,0,3.2,.62,4.1,navy)
    box(-6.6,5,0,3.4,.4,4.3,white)
    box(-7.4,5.8,0,.96,1.4,1.36,red)
    box(-7.4,6.6,0,1,.4,1.4,navy)
  }else if(kind==='ferry'){
    for(let j=0;j<2;j++){
      box(-1,2.6+j*1.8,0,14-j*4,1.8,4-j*.5,white)
      box(-1,2.83+j*1.8,0,14.1-j*4,.68,4.08-j*.5,0x134664)
    }
    box(-1,5.4,0,11,.3,4,0xff9c13)
    box(-4,6,0,1.5,1.6,1.5,red)
  }else{
    box(.2,10,0,.35,17,.35,navy)
    for(const [x,h,c] of [[-8,18,white],[8,15,0xffb326]]){
      const canvas=new T.BufferGeometry()
      canvas.setAttribute('position',new T.Float32BufferAttribute([x,3,0,.2,3,0,.2,h,0],3))
      paint(canvas,c)
    }
  }
  return mergeGeometries(parts)
}

export function fleet(scene:T.Scene){
  const designs={cargo:vessel('cargo'),ferry:vessel('ferry'),sail:vessel('sail')}
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
  const routes:[Kind,number,number,number,number][]=[
    ['cargo',49,37,1.25,-1.45],['ferry',-32,28,.83,2.3],
    ['sail',16,22,.52,.62],['sail',-4,47,.58,-.8],
    ['cargo',-112,54,1.55,1.9],['ferry',106,72,1.05,-3.5],
    ['cargo',-188,117,1.65,2],['sail',76,97,.74,-.76],
    ['cargo',118,28,1.42,0],['cargo',-118,28,1.42,0],
    ['cargo',310,28,1.46,0],['cargo',-310,28,1.46,0]
  ]
  const ships=routes.map(([kind,start,z,size,speed])=>{
    const ship=new T.Mesh(designs[kind],mat)
    ship.scale.setScalar(size)
    scene.add(ship)
    return {ship,start,z,size,speed}
  })
  // Three sample discs along each keel resolve overlaps without a second physics world.
  const axis=new T.Vector3(1,0,0)
  const a=new T.Vector3(),b=new T.Vector3()
  function contacts(){
    for(let i=0;i<ships.length;i++)for(let j=i+1;j<ships.length;j++){
      const first=ships[i],second=ships[j]
      const p=first.ship.position,q=second.ship.position
      const span=first.size+second.size
      if(p.distanceToSquared(q)>100*span*span)continue
      for(const u of [-6,0,6])for(const v of [-6,0,6]){
        a.copy(axis).applyQuaternion(first.ship.quaternion).multiplyScalar(u*first.size).add(p)
        b.copy(axis).applyQuaternion(second.ship.quaternion).multiplyScalar(v*second.size).add(q)
        a.sub(b)
        const overlap=2.55*span-a.length()
        if(overlap<=0)continue
        a.y=0
        a.normalize().multiplyScalar(overlap/span)
        p.addScaledVector(a,second.size)
        q.addScaledVector(a,-first.size)
      }
    }
  }
  let phase=-4,initial=-4,previous=0,wasRunning=false,idleAngle=0
  return (clock:number,t:number,speed:number,height:number,running:boolean)=>{
    const smooth=T.MathUtils.smoothstep
    if(running!==wasRunning){
      initial=phase
      idleAngle=Math.asin(T.MathUtils.clamp(phase/12,-1,1))
    }
    if(running){
      // Return to the same route positions before scoring, regardless of idle time.
      phase=t+(initial+4)*(1-smooth(t,-4,0))
    }else{
      idleAngle+=Math.min(.1,clock-previous)/12
      phase=12*Math.sin(idleAngle)
    }
    previous=clock
    wasRunning=running
    const envelope=height*smooth(t,0,.6)*(1-smooth(t,6,10))
    // Match the ocean vertex shader at the bow, stern, port and starboard.
    function surface(x:number,z:number){
      const r=Math.hypot(x,z-16),d=(r-t*speed)*6/speed+.64*Math.sin(x*.33+t)+.41*Math.cos(z* .73-t*2)
      const wave=Math.exp(-d*d*.13)+.36*Math.exp(-((d+8)**2)*.18)
      return .14*Math.sin(x*.7+clock)*Math.cos(z*1.4+clock)+envelope*wave*Math.exp(-r*.007)
    }
    for(const b of ships){
      const {ship,start,z,size}=b
      const x=start+b.speed*phase
      const r=Math.hypot(x,z-16)
      const elapsed=t-r/speed
      const pushed=height*.62*smooth(elapsed,-.3,1.6)
      const hit=height*Math.exp(-r*.007)/size
      const capsize=smooth(hit,10,19)*smooth(elapsed,.15,1.8)
      const sink=smooth(hit,15,24)*smooth(elapsed,1.6,5.3)
      const px=x+pushed*x/r,pz=z+pushed*(z-16)/r
      const bow=surface(px+7*size,pz),stern=surface(px-7*size,pz)
      const left=surface(px,pz-2*size),right=surface(px,pz+2*size)
      const pitch=Math.atan2(bow-stern,14*size)
      const roll=Math.atan2(left-right,4*size)
      ship.position.set(px,(bow+stern+left+right)/4-sink*size*8,pz)
      ship.rotation.set(roll+capsize*2.56*Math.sign(start),(b.speed<0?Math.PI:0)+capsize*.44,pitch-.53*sink,'ZXY')
    }
    contacts()
  }
}
