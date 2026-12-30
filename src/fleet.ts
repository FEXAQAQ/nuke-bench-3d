import {intro} from './scene'
import {origin,site,radiusAt} from './scene'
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
  const white=0xe6e3d8,navy=0x242e38,red=0x863c2d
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
        box(x,2.39+j*1.14,(row-1)*1.35,2.69,1.1,1.28,[0x944738,0xb68e50,0x436465,0x455970][(row+col+j)%4])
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
  if(innerWidth>=760){
    for(const sign of [-1,1]){
      box(-2,2.18,sign*2.16,13.9,.045,.045,white)
      for(let x=-8;x<=5;x++)box(x,2,sign*2.16,.042,.4,.042,white)
    }
    if(kind!=='sail'){
      const x=kind==='cargo'?-5.8:-1
      box(x,6.45,0,.09,2.8,.09,white)
      box(x,7.36,0,.12,.08,1.56,white)
      box(x,7.84,0,.29,.16,.29,navy)
      for(const sign of [-1,1])for(let i=-4;i<=4;i++){
        if(kind==='ferry')box(i,4.5,sign*1.8,.08,1,.06,white)
        else box(-6.6+i*.31,3.62,sign*1.91,.19,.23,.04,navy)
      }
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
    ship.castShadow=ship.receiveShadow=true
    ship.scale.setScalar(size)
    scene.add(ship)
    return {ship,start,z,size,speed,vy:0,vr:0,vp:0,flood:0,roll:0,pitch:0,drift:0,velocity:0}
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
  const wake=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({transparent:true,opacity:.48,depthWrite:false,color:0xd4fdff}),12*48)
  wake.frustumCulled=false
  scene.add(wake)
  const foam=new T.Object3D()
  let lastAge=-1
  let phase=-intro,initial=-intro,previous=0,wasRunning=false,idleAngle=0
  let restore:(()=>void)|undefined
  return (clock:number,t:number,speed:number,height:number,running:boolean,preview:boolean)=>{
    if(preview&&!restore){
      const saved=ships.map(({ship,...state})=>({state,position:ship.position.clone(),rotation:ship.rotation.clone()}))
      const age=lastAge,route=phase
      restore=()=>{
        lastAge=age
        phase=route
        ships.forEach((b,i)=>{
          Object.assign(b,saved[i].state)
          b.ship.position.copy(saved[i].position)
          b.ship.rotation.copy(saved[i].rotation)
        })
      }
    }else if(!preview&&restore){
      restore()
      restore=undefined
    }
    const smooth=T.MathUtils.smoothstep
    if(running!==wasRunning){
      initial=phase
      idleAngle=Math.asin(T.MathUtils.clamp(phase/12,-1,1))
    }
    if(running){
      // Return to the same route positions before scoring, regardless of idle time.
      phase=t+(initial+intro)*(1-smooth(t,-intro,0))
    }else{
      idleAngle+=Math.min(.1,clock-previous)/12
      phase=12*Math.sin(idleAngle)
    }
    const dt=Math.min(.1,Math.max(0,clock-previous))
    const reset=t<0||lastAge<0
    const elapsedSim=reset?dt:Math.max(0,t-lastAge)
    lastAge=t
    let count=0
    previous=clock
    wasRunning=running
    const envelope=site===0?0:height*smooth(t,0,.6)*(1-smooth(t,6,10))
    // Match the ocean vertex shader at the bow, stern, port and starboard.
    function surface(x:number,z:number){
      const r=Math.max(.01,radiusAt(x,z)),d=(r-t*speed)*6/speed+.64*Math.sin(x*.33+t)+.41*Math.cos(z* .73-t*2)
      const wave=Math.exp(-d*d*.13)+.36*Math.exp(-((d+8)**2)*.18)
      return .24*Math.sin(x*.22+z*.28+clock*1.25)+.13*Math.cos(z*.65-clock*1.54)
        +.065*Math.sin(x*1.13-z*.52+clock*2)+envelope*wave*Math.exp(-r*.007)
        -height*.17*Math.exp(-r*.074)*smooth(t,0,.2)*(1-smooth(t,.2,1.3))
    }
    for(const b of ships){
      const {ship,start,z,size}=b
      const x=start+b.speed*phase
      const r=Math.max(.01,radiusAt(x,z))
      if(reset)b.flood=b.drift=b.velocity=b.vy=b.vr=b.vp=0
      const px=x+b.drift*x/r,pz=z+b.drift*(z-origin)/r
      const bow=surface(px+7*size,pz),stern=surface(px-7*size,pz)
      const left=surface(px,pz-2*size),right=surface(px,pz+2*size)
      const pitch=Math.atan2(bow-stern,14*size)
      const roll=Math.atan2(left-right,4*size)
      const water=(bow+stern+left+right+2*surface(px,pz))/6
      const substeps=Math.max(1,Math.ceil(elapsedSim*60))
      const h=elapsedSim/substeps
      if(reset){b.roll=roll;b.pitch=pitch;ship.position.y=water}
      for(let i=0;i<substeps;i++){
        const ingress=Math.max(0,water-ship.position.y-1.3*size)+Math.max(0,Math.abs(b.roll)-.84)*size
        b.flood=Math.min(1,b.flood+h*ingress*.52/size)
        const heel=Math.sign(start)*smooth(b.flood,.17,.86)*2.4
        b.vy+=h*((water-ship.position.y-7*size*b.flood)*29/size-b.vy*6)
        b.vp+=h*((pitch-b.pitch-.49*b.flood)*22/size-b.vp*5)
        b.vr+=h*((roll+heel-b.roll)*19/size-b.vr*4)
        b.velocity+=h*(Math.max(0,water-.5)*2.1/size-b.velocity*1.7)
        b.drift+=b.velocity*h
        ship.position.y+=b.vy*h
        b.roll+=b.vr*h
        b.pitch+=b.vp*h
      }
      ship.position.x=px
      ship.position.z=pz
      ship.rotation.set(b.roll,(b.speed<0?Math.PI:0)+b.flood*.44,b.pitch,'ZXY')
      if(b.speed && b.flood<.4)for(let j=0;j<48;j++){
        const u=(j%24+clock*4)%24
        const fx=px-Math.sign(b.speed)*(7+u*.57)*size
        const fz=pz+(j<24?-1:1)*(1.45+.16*u+.28*Math.sin(j*33))*size
        foam.position.set(fx,surface(fx,fz)+.13,fz)
        foam.scale.set(1.6*size,1,(1-u/24)*size)
        foam.updateMatrix()
        wake.setMatrixAt(count++,foam.matrix)
      }
    }
    wake.count=count
    wake.instanceMatrix.needsUpdate=true
    contacts()
  }
}
