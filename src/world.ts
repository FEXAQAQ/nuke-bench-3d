import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Block } from './physics.worker'
import { eruption } from './eruption'

export function world(canvas:HTMLCanvasElement){
  const renderer = new T.WebGLRenderer({canvas,antialias:true})
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(45,1,.5,600)
  scene.background = new T.Color(0x94cae7)
  scene.fog = new T.FogExp2(0xa7cee4,.0054)
  const controls = new OrbitControls(camera,canvas)
  controls.enablePan=false
  controls.maxPolarAngle=1.46
  controls.minDistance=38
  controls.maxDistance=280
  function home(){
    controls.target.set(0,10,3)
    camera.position.set(44,24,63).multiplyScalar(innerWidth<innerHeight?1.45:1)
    controls.update()
  }
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<760?1:1.5))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
  }
  home()
  resize()
  window.addEventListener('resize',resize)
  const sun=new T.DirectionalLight(0xffebca,2.3)
  sun.position.set(-45,65,25)
  const ambient=new T.HemisphereLight(0xfffaff,0x99bbdd,1.48)
  scene.add(sun,ambient)
  let seed=875
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const cube=new T.BoxGeometry(), rock=new T.DodecahedronGeometry()
  const batches=new Map<T.BufferGeometry, [T.Matrix4,T.Color][]>()
  function add(x:number,y:number,z:number,w:number,h:number,d:number,color:number,g:T.BufferGeometry=cube){
    if(!batches.has(g)) batches.set(g,[])
    batches.get(g)!.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),new T.Color(color)])
  }
  for(let i=0;i<54;i++){
    add(random()*540-270,0,-178-random()*58,34,16+random()*38,32,0x538886,rock)
  }
  add(0,-2,-31,160,6,62,0xeac78e)
  add(0,.6,-32,160,1.4,60,0x84bc86)
  add(0,1.3,-5,160,.1,4,0x485768)
  for(let x=-78;x<80;x+=4) add(x,1.37,-5,2,.02,.12,0xffedbe)
  const blocks:Block[]=[]
  const parts:{index:number,local:T.Matrix4,body:number}[]=[]
  for(let x=-72;x<=72;x+=9){
    add(x,1.32,-32,2.5,.08,50,0x586571)
    for(let z=-12;z>-55;z-=9){
      if(x===-18 && z===-12)continue
      const a=x+4.5,h=2+random()**2*(Math.abs(a)<21?23:11)
      add(a,1.34,z,6.3,.14,8.4,0xc6c8b8)
      const color=[0xffedd5,0x9eb9ca,0xe2ac83,0xdde6e7,0x7098ad][Math.floor(random()*5)]
      const floors=Math.ceil(h/3.5),height=h/floors
      for(let f=0;f<floors;f++){
        const list=batches.get(cube)!,first=list.length
        const y=1.41+(f+.5)*height
        add(a,y,z,5,height,6,color)
        if(f===floors-1){
          add(a,h+1.5,z,5.2,.25,6.2,0xfff5db)
          add(a,h+1.9,z,2,.7,2,0x81929d)
        }
        for(let j=y-height/2+.85;j<y+height/2-.3;j+=1.55){
          add(a,j,z+3,4,.64,.08,0x32536b)
          add(a+2.5,j,z,.08,.64,5,0x35516a)
        }
        for(let index=first;index<list.length;index++){
          parts.push({index,local:new T.Matrix4().makeTranslation(-a,-y,-z).multiply(list[index][0]),body:blocks.length})
        }
        blocks.push({x:a,y,z,w:5,h:height,d:6})
      }
    }
    for(const a of [x+2,x+6]){
      add(a,2,-2.5,.24,1.6,.24,0x754833)
      add(a,3,-2.5,1,1.4,1,0x339560,rock)
    }
  }
  for(const x of [-32,23,36]){
    add(x,1,6,3,.4,14,0xbb7a47)
    for(let i=1;i<14;i+=3)for(const s of [-1,1])add(x+s*1.4,.5,i,.33,2,.33,0x674638)
  }
  add(23,0,13,3,1.6,3,0x637984,rock)
  new GLTFLoader().load('/lighthouse.glb',({scene:model})=>{
    model.position.set(23,1.4,13)
    scene.add(model)
  })
  // Distant districts stay static and share the city's instanced draw call.
  add(0,-2,-90,540,6,179.8,0x596878)
  const glass=[0x23435e,0x2d6380,0x608696,0x435d79,0x396080]
  for(let x=-252;x<=252;x+=12)for(let z=-12;z>=-162;z-=13){
    if(Math.abs(x)<84 && z>-60)continue
    const cluster=Math.pow(.5+.5*Math.cos((x+67)*.061),3)
    const h=5+(9+cluster*39)*random()**1.45
    const w=5+random()*5, facade=glass[Math.floor(random()*glass.length)]
    add(x,h/2+1,z,w,h,8,facade)
    add(x,h+1,z,w+.2,.5,8.2,0xb7c5cb)
    add(x,h+2,z,w*.66,2,6,facade)
    if(h>27){
      add(x,h+5,z,.24,8,.24,0x273a51)
      add(x,h+9,z,.44,.58,.44,0xff5322)
    }
    for(let j=2;j<h;j+=innerWidth<760?6:2.5){
      const shade=random()<.12?0xffd38b:0x92c3db
      add(x,j,z+4,w*.94,.46,.1,shade)
      add(x+w/2,j,z,.1,.46,7.8,shade)
    }
    if(innerWidth>=760)for(const side of [-1,1])add(x+side*w*.46,h/2+1,z+4,.32,h,.36,0xc0ced0)
  }
  let buildings!:T.InstancedMesh
  for(const [geometry,list] of batches){
    const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({flatShading:true}),list.length)
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    scene.add(mesh)
    if(geometry===cube)buildings=mesh
  }
  const cars=Array.from({length:14},(_,i)=>{
    const car=new T.Group()
    for(const [w,h,y,c] of [[1.65,.46,1.68,[0xef4927,0xffbf26,0xffffff][i%3]],[.9,.35,2,0x244566]]){
      const part=new T.Mesh(cube,new T.MeshStandardMaterial({color:c}))
      part.scale.set(w,h,.8)
      part.position.set(0,y-1.7,0)
      car.add(part)
    }
    scene.add(car)
    return car
  })
  const carStart=blocks.length
  cars.forEach((_,i)=>blocks.push({x:((i*31+24)%150-75)*(i%2?1:-1),y:1.7,z:i%2?-4:-6,w:1.65,h:.6,d:.8,car:true}))
  const transforms=blocks.map(()=>new T.Matrix4())
  const worker=new Worker(new URL('./physics.worker.ts',import.meta.url),{type:'module'})
  let id=0,level=0,busy=false,ready=false,failed=false,active=0,wet=0,step=0
  const tmp=new T.Matrix4()
  worker.onerror=()=>{failed=true}
  worker.onmessage=({data})=>{
    if(data.ready){ready=true;return}
    if(data.id!==id)return
    busy=false
    active=data.active
    wet=data.wet
    step=data.step
    const poses:Float32Array=data.poses
    transforms.forEach((matrix,i)=>{
      dummy.position.fromArray(poses,i*7)
      dummy.quaternion.fromArray(poses,i*7+3)
      matrix.compose(dummy.position,dummy.quaternion,unit)
    })
    for(const p of parts)buildings.setMatrixAt(p.index,tmp.multiplyMatrices(transforms[p.body],p.local))
    buildings.instanceMatrix.needsUpdate=true
  }
  const unit=new T.Vector3(1,1,1)
  const uniforms={clock:{value:0},age:{value:-1},height:{value:6}}
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      uniform float clock,age,height;
      varying float crest;
      varying vec3 p;
      void main(){
        p=position;
        float r=length(p.xz-vec2(0.,16.));
        float d=r-age*6.;
        float wave=exp(-d*d*.13)+.36*exp(-pow(abs(d+8.),2.)*.18);
        crest=wave*smoothstep(0.,.6,age)*(1.-smoothstep(6.,10.,age));
        p.y=.14*sin(p.x*.7+clock)*cos(p.z*1.4+clock)+height*crest*exp(-r*.016);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float age,clock;
      varying float crest;
      varying vec3 p;
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 c=mix(vec3(.025,.33,.58),vec3(.06,.79,.8),exp(-abs(p.z)*.065)+crest*.6);
        c+=.23*n.z+.16*n.x;
        c=mix(c,vec3(.95,1.,1.),max(smoothstep(.6,.98,crest),.55*step(abs(p.z),.6)*step(abs(p.x),80.)));
        c*=vec3(.45,.72,.86);
        if(age>=0.){
          vec2 ray=normalize(cameraPosition.xz-vec2(0.,16.));
          vec2 delta=p.xz-vec2(0.,16.);
          float stripe=abs(dot(delta,vec2(ray.y,-ray.x))+sin(p.z*3.+clock)*1.6);
          c*=.52+.48*smoothstep(1.,9.,age);
          c+=vec3(1.,.39,.07)*exp(-stripe*.12-length(delta)*.023-age*.29)*2.6;
        }
        gl_FragColor=vec4(mix(c,vec3(.63,.87,.96),smoothstep(105.,250.,length(p))),1.);
      }`
  })
  function water(level:number){
    const n=(innerWidth<760?[80,104,128,150]:[180,260,350,460])[level]
    const grid=new T.PlaneGeometry(480,480,n,n).rotateX(-Math.PI/2)
    // Concentrate vertices near the coast while keeping the distant horizon.
    const pos=grid.attributes.position
    const warp=(x:number)=>x*(.3+.7*Math.abs(x)/240)
    for(let i=0;i<pos.count;i++)pos.setXYZ(i,warp(pos.getX(i)),0,warp(pos.getZ(i)))
    return grid
  }
  const ocean=new T.Mesh(water(0),material)
  scene.add(ocean)
  const ring=new T.Mesh(new T.RingGeometry(2.7,2.89,64),new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide}))
  ring.rotation.x=-Math.PI/2
  ring.position.set(0,.24,16)
  scene.add(ring)
  const aircraft=new T.Group()
  new GLTFLoader().load('/flyover.glb',({scene:model})=>aircraft.add(model))
  const payload=new T.Group()
  const shell=new T.Mesh(new T.CapsuleGeometry(.52,1.6,4,8),new T.MeshStandardMaterial({color:0x394858}))
  payload.add(shell)
  const orange=new T.MeshStandardMaterial({color:0xff7925})
  for(const turn of [0,Math.PI/2]){
    const fin=new T.Mesh(cube,orange)
    fin.scale.set(1.55,.62,.1)
    fin.position.y=1
    fin.rotation.y=turn
    payload.add(fin)
  }
  scene.add(aircraft,payload)
  const effects=eruption(scene,random)
  const sky=scene.background as T.Color
  const fog=scene.fog
  const saved=new T.Vector3(),target=new T.Vector3()
  let reduced=false,tracking=false
  function direct(t:number,running:boolean){
    if(!running && tracking){
      controls.enabled=true
      camera.position.copy(saved)
      controls.target.copy(target)
      controls.update()
      tracking=false
    }
    const impact=t<0?0:Math.exp(-t*.48)
    ambient.intensity=1.48-impact*1.16
    sun.intensity=2.3-impact*1.99
    sky.setHex(0x94cae7).lerp(new T.Color(0x2f2439),impact)
    fog.color.setHex(0xa7cee4).lerp(new T.Color(0x71434a),impact)
    if(!running || reduced)return
    if(!tracking){
      tracking=true
      saved.copy(camera.position)
      target.copy(controls.target)
      controls.enabled=false
    }
    const smooth=T.MathUtils.smoothstep
    const intro=smooth(t,-4,-2)
    const dive=smooth(t,-1.8,0)
    const pull=1-Math.exp(-Math.max(0,t)*.65)
    const wide=innerWidth<innerHeight?1.5:1
    const distance=(54-19*dive+(36+level*10)*pull+(11+level*4)*smooth(t,2,6))*wide
    const angle=.51+Math.max(0,t)*.042
    const shake=t<0?0:Math.exp(-t*2.3)
    camera.position.set(Math.sin(angle)*distance,20-11*dive+pull*26+shake*Math.cos(53*t),16+Math.cos(angle)*distance).lerp(saved,1-intro)
    controls.target.set(0,13-9*dive+pull*(16+level*5)+6*smooth(t,2,6)+shake*Math.sin(68*t),16).lerp(target,1-intro)
    camera.lookAt(controls.target)
  }
  const dummy=new T.Object3D()
  function render(time:number,t:number,running:boolean){
    uniforms.clock.value=time
    uniforms.age.value=t
    if(running && ready && !busy && Math.floor(t*60)>step){
      busy=true
      worker.postMessage({id,time:t,level,blocks:step<0?blocks:undefined})
    }
    cars.forEach((car,i)=>{
      const b=blocks[carStart+i]
      if(running && t>=0 && step>=0)transforms[carStart+i].decompose(car.position,car.quaternion,car.scale)
      else{
        car.rotation.set(0,0,0)
        car.position.set(((i*31+(running?t+4:time)*6)%150-75)*(i%2?1:-1),b.y,b.z)
      }
    })
    ring.visible=t<0
    ring.scale.setScalar(running?1+Math.min(1,-t/2)*1.1:1)
    ring.material.color.setHex(running?0xff5029:0xffffff)
    aircraft.visible=running && t<1
    aircraft.position.set(18*(t+2)-12,17+Math.max(0,t+1)**2*6,16)
    aircraft.rotation.z=.35*Math.max(0,t+1)
    payload.visible=running && t<0
    const fall=Math.max(0,t+2)/2
    payload.position.set(t<-2?aircraft.position.x:-12*(1-fall)**2,15.65*(1-fall*fall),16)
    payload.rotation.z=Math.PI/2*(1-fall)
    direct(t,running)
    effects(t,level,camera,running)
    renderer.render(scene,camera)
    return {...renderer.info.render,ready,failed,active,wet,step}
  }
  function prepare(next:number,quiet=false){
    reduced=quiet
    id++
    level=next
    busy=false
    step=-1
    active=wet=0
    const list=batches.get(cube)!
    for(const p of parts)buildings.setMatrixAt(p.index,list[p.index][0])
    buildings.instanceMatrix.needsUpdate=true
    if(ready){
      busy=true
      worker.postMessage({id,time:0,level,blocks})
    }
    ocean.geometry.dispose()
    ocean.geometry=water(level)
    uniforms.height.value=[6.5,10.5,16,24][level]
  }
  return {home,prepare,render}
}
