import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Block } from './physics.worker'
import { districts, wave, magnification } from './districts'
import { eruption } from './eruption'
import { aftermath } from './aftermath'
import {coast,shoreDrop} from './coast'
import { lens } from './lens'
import { daylight } from './sky'
import { fleet } from './fleet'

export function world(canvas:HTMLCanvasElement){
  const renderer = new T.WebGLRenderer({canvas,antialias:true})
  const composite=lens(renderer)
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(45,1,.5,1600)
  scene.background = new T.Color(0x94cae7)
  const weather=daylight(scene)
  scene.fog = new T.FogExp2(0xa7cee4,.00138)
  const controls = new OrbitControls(camera,canvas)
  controls.enablePan=false
  controls.maxPolarAngle=1.46
  controls.minDistance=38
  controls.maxDistance=640
  function home(){
    controls.target.set(0,19,-27)
    camera.position.set(87,62,137).multiplyScalar(innerWidth<innerHeight?1.45:1)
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
  sun.position.set(-160,230,95)
  if(innerWidth>=760){
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    sun.castShadow=true
    sun.shadow.mapSize.set(1536,1536)
    sun.shadow.normalBias=.18
    Object.assign(sun.shadow.camera,{left:-220,right:220,bottom:-220,top:220,near:1,far:700})
    sun.shadow.camera.updateProjectionMatrix()
  }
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
  batches.set(cube,[])
  const terrain=coast(scene)
  const props:{geometry:T.BufferGeometry,index:number,x:number,z:number}[]=[]
  function shoreProp(x:number,y:number,z:number,w:number,h:number,d:number,c:number,g:T.BufferGeometry=cube){
    add(x,y,z,w,h,d,c,g)
    props.push({geometry:g,index:batches.get(g)!.length-1,x,z})
  }
  const blocks:Block[]=[]
  const parts:{index:number,local:T.Matrix4,body:number}[]=[]
  for(let x=-72;x<=72;x+=9){
    for(let z=-12;z>-55;z-=9){
      if(x===-18 && z===-12)continue
      const a=x+4.5,h=2+random()**2*(Math.abs(a)<21?23:11)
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
          add(a,j,z-3,4,.64,.08,0x32536b)
          add(a-2.5,j,z,.08,.64,5,0x35516a)
        }
        // Cut shore facades and slabs together so the windows follow their own pieces.
        const original=list.splice(first)
        const cuts=z===-12?[-2.5,-.86,.86,2.5]:[-2.5,2.5]
        for(let j=1;j<cuts.length;j++){
          const left=a+cuts[j-1],right=a+cuts[j],cx=(left+right)/2
          for(const [source,paint] of original){
            const v=source.elements
            const lo=Math.max(j===1?-Infinity:left,v[12]-v[0]/2)
            const hi=Math.min(j===cuts.length-1?Infinity:right,v[12]+v[0]/2)
            if(hi<=lo)continue
            const matrix=source.clone().setPosition((hi+lo)/2,v[13],v[14])
            matrix.elements[0]=hi-lo
            parts.push({index:list.length,local:new T.Matrix4().makeTranslation(-cx,-y,-z).multiply(matrix),body:blocks.length})
            list.push([matrix,paint])
          }
          blocks.push({x:cx,y,z,w:right-left,h:height,d:6})
        }
      }
    }
    for(const a of [x+2,x+6]){
      shoreProp(a,2,-2.5,.24,1.6,.24,0x754833)
      shoreProp(a,3,-2.5,1,1.4,1,0x339560,rock)
    }
  }
  for(const x of [-32,23,36]){
    shoreProp(x,1,6,3,.4,14,0xbb7a47)
    for(let i=1;i<14;i+=3)for(const s of [-1,1])shoreProp(x+s*1.4,.5,i,.33,2,.33,0x674638)
  }
  shoreProp(23,0,13,3,1.6,3,0x637984,rock)
  let beacon:T.Group|undefined
  new GLTFLoader().load('/lighthouse.glb',({scene:model})=>{
    beacon=model
    model.position.set(23,1.4,13)
    scene.add(model)
  })
  // A continuous green belt hides the rectangular edge of the city.
  const hill=new T.IcosahedronGeometry(1)
  const leaves=[0x16684a,0x24844e,0x469c4c,0x84b644]
  // Fold a continuous strip around the three inland sides of the street grid.
  const ridge=new T.PlaneGeometry(1,1,156,14)
  const pos=ridge.attributes.position
  const colors=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  const shade=new T.Color()
  for(let i=0;i<pos.count;i++){
    const u=(i%157-78)/44, v=Math.floor(i/157)/14
    const edge=Math.max(0,Math.abs(u)-1)
    const inland=1+v*.62
    const x=T.MathUtils.clamp(u,-1,1)*490*inland
    const z=(-374+edge*500)*inland
    const relief=56+20*Math.sin(u*23+v*8)+18*Math.sin(u*9-v*7)+random()*21
    const y=Math.sin(Math.PI*v)**.85*relief*T.MathUtils.smoothstep(-z,0,150)-3
    pos.setXYZ(i,x+random()*7,y,z+random()*7)
    shade.setHex(0x37874d).lerp(new T.Color(0x497da2),v).multiplyScalar(.75+random()*.38)
    colors.setXYZ(i,shade.r,shade.g,shade.b)
  }
  ridge.setAttribute('color',colors)
  scene.add(new T.Mesh(ridge,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})))
  add(0,-2,-221,990,6,318,0x85ae55)
  for(const sign of [-1,1])add(sign*288,-2,-31,414,6,62,0x85ae55)
  for(let z=-18.5;z>-376;z-=13){
    const split=z>-60
    for(const sign of [-1,1])add(sign*(split?286:245),1.04,z,split?409:490,.06,1.7,0x354657)
  }
  for(let x=-474;x<=474;x+=12){
    const gap=Math.abs(x)<84?60:0
    add(x,1.05,-189-gap/2,1.7,.06,364-gap,0x354657)
  }
  // Continue the waterfront boulevard, promenade and tree line on both sides.
  for(const side of [-1,1]){
    add(side*287.5,1.06,-4.9,415,.15,3.7,0x394e5a)
    add(side*287.5,1.09,-1.5,415,.21,3,0xffda8d)
    for(let x=81;x<494;x+=5){
      add(side*x,1.16,-5,2.6,.03,.14,0xfff8c4)
      add(side*x,2,-2.3,.32,2,.32,0x734532)
      add(side*x,3.15,-2.3,1.7,2,1.6,leaves[Math.floor(random()*4)],hill)
    }
    for(const port of [118,310,424]){
      const center=side*port
      add(center,.35,8,44,1.65,17,0xb69772)
      add(center,1.2,16,44,.2,.8,0xffca42)
      for(let j=-18;j<=18;j+=4){
        for(let k=0;k<3;k++){
          const height=1.45*(1+Math.floor(random()*2))
          add(center+j,1.2+height/2,3+k*2.1,3.8,height,1.85,[0xd94a2c,0xf39f22,0x1b7089,0xf6e8bc][Math.floor(random()*4)])
        }
      }
      for(const dx of [-13,13]){
        for(const leg of [-1,1])add(center+dx+leg*1.8,6,12,.7,10,2,0xf37726)
        add(center+dx,11,16,1.2,1,19,0xffa21c)
        add(center+dx,10,12,5,1.7,3,0xe85424)
        add(center+dx,8,23,.13,6,.13,0x21304a)
      }
    }
  }
  for(let x=-480;x<=480;x+=12)for(let z=-12;z>=-366;z-=13){
    if(Math.abs(x)<84 && z>-60)continue
    const park=Math.abs(x/12+Math.floor(-z/78)*3)%11===3 && (-z-12)%78<26
    if(park){
      for(const dx of [-4,4])for(const dz of [-4,4])
        add(x+dx,3,z+dz,2.4,3.8,2.4,leaves[Math.floor(random()*4)],hill)
    }else if(z>-160 && x%24===0){
      add(x+4.6,2.5,z+4.9,1.45,2.45,1.55,leaves[Math.floor(random()*4)],hill)
    }
  }
  const skyline=districts(scene,random)
  const meshes=new Map<T.BufferGeometry,T.InstancedMesh>()
  let buildings!:T.InstancedMesh
  for(const [geometry,list] of batches){
    const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({flatShading:true}),list.length)
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    scene.add(mesh)
    mesh.receiveShadow=true
    meshes.set(geometry,mesh)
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
  const uniforms={horizon:{value:scene.background},clock:{value:0},age:{value:-1},speed:{value:9},height:{value:6}}
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      uniform float clock,age,height,speed;
      varying float crest;
      varying vec3 p;
      void main(){
        p=position;
        float r=length(p.xz-vec2(0.,16.));
        float ripple=.64*sin(p.x*.33+age)+.41*cos(p.z*.73-age*2.);
        float d=(r-age*speed)*6./speed+ripple;
        float runup=smoothstep(-2.,4.,-p.z)*smoothstep(.25,1.2,age-r/speed)*(1.-smoothstep(6.,10.,age));
        float wave=exp(-d*d*.13)+.36*exp(-pow(abs(d+8.),2.)*.18);
        crest=wave*smoothstep(0.,.6,age)*(1.-smoothstep(6.,10.,age));
        p.y=.24*sin(p.x*.22+p.z*.28+clock*1.25)+.13*cos(p.z*.65-clock*1.54)+.065*sin(p.x*1.13-p.z*.52+clock*2.)+height*crest*exp(-r*.007);
        p.y+=runup*(2.8+.11*height)*exp(-r*.008);
        p.y-=height*.17*exp(-r*.074)*smoothstep(0.,.2,age)*(1.-smoothstep(.2,1.3,age));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float age,clock;
      float waterNoise(vec2 uv){
        vec2 cell=floor(uv),f=fract(uv);
        f=f*f*(3.-2.*f);
        vec4 hash=fract(sin(dot(cell,vec2(31.33,71.83))+vec4(0.,31.33,71.83,103.16))*4375.);
        return mix(mix(hash.x,hash.y,f.x),mix(hash.z,hash.w,f.x),f.y);
      }
      uniform vec3 horizon;
      varying float crest;
      varying vec3 p;
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec2 ripples=vec2(waterNoise(p.xz*.81+clock*.77),waterNoise(p.zx*1.15-clock*.82))-.5;
        n=normalize(n+vec3(ripples.x,0.,ripples.y)*.26);
        vec3 eye=normalize(cameraPosition-p);
        float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
        vec3 reflection=reflect(-eye,n);
        float glitter=pow(max(0.,dot(reflection,normalize(vec3(-.6,.48,-.68)))),96.);
        vec3 c=mix(vec3(.019,.18,.31),vec3(.065,.58,.57),exp(-abs(p.z)*.043)+crest*.26);
        c=mix(c,vec3(.52,.74,.85),fresnel*.64)+vec3(.58,.54,.48)*glitter;
        c+=.12*n.z+.07*n.x;
        c=mix(c,vec3(.73,.95,1.),.6*(1.-smoothstep(.1,1.6,abs(p.z+.5+ripples.x)))*step(abs(p.x),495.)*(1.-smoothstep(.1,1.,age)));
        if(age>=0.){
          vec2 ray=normalize(cameraPosition.xz-vec2(0.,16.));
          vec2 delta=p.xz-vec2(0.,16.);
          float stripe=abs(dot(delta,vec2(ray.y,-ray.x))+sin(p.z*3.+clock)*1.6);
          vec2 foamUV=(p.xz+vec2(p.y*.41,p.y*.78))*.53;
          float foam=waterNoise(foamUV+clock*.88)+.52*waterNoise(foamUV*3.1-clock)-.78;
          float wake=smoothstep(.37,1.1,crest+foam*.54);
          float churn=smoothstep(.2,3.,age)*exp(-length(delta)*.011);
          c=mix(c,vec3(.29,.255,.19),churn*.85);
          c*=.58+.24*smoothstep(1.,9.,age);
          c=mix(c,vec3(.88,.96,1.),wake);
          c+=vec3(.35,.45,.49)*smoothstep(.23,.62,foam)*crest;
          c+=vec3(1.,.39,.07)*exp(-stripe*.12-length(delta)*.013-age*.62)*1.65;
        }
        gl_FragColor=vec4(mix(pow(max(c,vec3(0.)),vec3(2.2)),horizon,smoothstep(250.,630.,length(p))),1.);
        #include <colorspace_fragment>
      }`
  })
  function water(level:number){
    const n=(innerWidth<760?[60,74,86,94]:[180,260,335,360])[level]
    const grid=new T.PlaneGeometry(480,480,n,n).rotateX(-Math.PI/2)
    // Concentrate vertices near the coast while keeping the distant horizon.
    const pos=grid.attributes.position
    const warp=(x:number)=>x*(.36+3.2*(x/240)**4)
    for(let i=0;i<pos.count;i++)pos.setXYZ(i,warp(pos.getX(i)),0,warp(pos.getZ(i)))
    return grid
  }
  const ocean=new T.Mesh(water(0),material)
  scene.add(ocean)
  const sail=fleet(scene)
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
  const burn=aftermath(scene)
  const effects=eruption(scene,random)
  const sky=scene.background as T.Color
  const fog=scene.fog
  const saved=new T.Vector3(),target=new T.Vector3()
  let reduced=false,tracking=false,profile=0
  let inspecting=false
  function inspect(on:boolean){
    inspecting=on
    controls.enabled=on
    controls.enablePan=on
    controls.minDistance=on?10:38
    if(on){
      controls.target.set(0,1,-10)
      camera.position.set(34,71,65)
      controls.update()
    }
  }
  function direct(t:number,running:boolean){
    if(!running && tracking){
      controls.enabled=true
      camera.position.copy(saved)
      controls.target.copy(target)
      controls.update()
      tracking=false
    }
    fog.density=.00138-(reduced?0:.00052*T.MathUtils.smoothstep(t,1,6)*magnification[level]/3.8)
    const haze=inspecting?0:T.MathUtils.smoothstep(t,1,6)*(.32+.16*level)
    const impact=t<0?0:Math.exp(-t*.48)*(reduced?.35:1)
    fog.density+=.00064*haze
    ambient.intensity=1.48-impact*1.16-haze*.94
    sun.intensity=2.3-impact*1.99-haze*1.62
    sky.setHex(0x94cae7).lerp(new T.Color(0x2f2439),impact).lerp(new T.Color(0x76584a),haze)
    fog.color.setHex(0xa7cee4).lerp(new T.Color(0x71434a),impact).lerp(new T.Color(0x8c6852),haze)
    if(!running || reduced || inspecting)return
    if(!tracking){
      tracking=true
      saved.copy(camera.position)
      target.copy(controls.target)
      controls.enabled=false
    }
    const smooth=T.MathUtils.smoothstep
    const intro=smooth(t,-4,-2.7)
    const dive=smooth(t,-1.5,.05)
    const pull=smooth(t,.19,3.25)
    const wide=innerWidth<innerHeight?1.5:1
    const size=magnification[level]
    const reveal=smooth(t,3.6,9)
    const distance=(169-65*dive+(44+level*37)*pull+reveal*(62+level*13))*wide
    const angle=.38+pull*.23+reveal*.47
    const shake=t<0?0:(.6+level*.28)*(Math.exp(-t*3)+.58*Math.exp(-Math.abs(t-.92)*5))
    camera.position.set(Math.sin(angle)*distance,56-36*dive+pull*(35+level*11)+reveal*size*32+shake*Math.cos(53*t),16+Math.cos(angle)*distance).lerp(saved,1-intro)
    controls.target.set(-reveal*size*7,38-23*dive+smooth(t,0,2.85)*(size*24-15)+smooth(t,0,.8)*(1-smooth(t,1,3))*level*6+reveal*4,16-reveal*size*10).lerp(target,1-intro)
    controls.target.y+=shake*Math.sin(68*t)
    camera.lookAt(controls.target)
  }
  const dummy=new T.Object3D()
  function render(time:number,t:number,running:boolean){
    if(t>=0 && !reduced)t-=Math.min(.095,Math.max(0,t-.085))*(1-T.MathUtils.smoothstep(t,.18,1))
    terrain(t,level)
    for(const {x,z,index,geometry} of props){
      const source=batches.get(geometry)![index][0]
      const drop=shoreDrop(x,Math.min(z,0),t,level)
      tmp.makeRotationZ(Math.sin(x+z)*Math.min(1.5,drop*.6)).multiply(source)
      tmp.setPosition(x,source.elements[13]-drop,z)
      const mesh=meshes.get(geometry)!
      mesh.setMatrixAt(index,tmp)
      mesh.instanceMatrix.needsUpdate=true
    }
    if(beacon){
      const fall=shoreDrop(23,0,t,level)
      beacon.position.y=1.4-fall
      beacon.rotation.z=Math.min(1.48,fall*.45)
    }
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
    aircraft.position.set(56*(t+2)-34,82+Math.max(0,t+1)**2*9,16)
    aircraft.rotation.z=.35*Math.max(0,t+1)
    payload.visible=running && t<0
    const fall=Math.max(0,t+2)/2
    payload.position.set(t<-2?aircraft.position.x:-34*(1-fall)**2,80.65*(1-fall*fall),16)
    payload.rotation.z=Math.PI/2*(1-fall)
    direct(t,running)
    weather(camera,time,inspecting?-1:t,level,reduced)
    sail(time,t,uniforms.speed.value,uniforms.height.value,running)
    const affected=skyline(t,level)
    burn(t,level)
    effects(t,level,camera,running&&!inspecting,reduced)
    const load=composite(scene,camera,t,level,reduced,running&&!inspecting,profile)
    return {...renderer.info.render,...load,ready,failed,affected,active,wet,step}
  }
  function prepare(next:number,quiet=false,workload=0){
    if(tracking){
      camera.position.copy(saved)
      controls.target.copy(target)
      controls.enabled=true
      controls.update()
      tracking=false
    }
    profile=workload
    reduced=quiet
    if(quiet){
      saved.copy(camera.position)
      target.copy(controls.target)
      tracking=true
      home()
      camera.position.multiplyScalar(.83+next*.29)
      controls.update()
    }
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
    uniforms.height.value=[9,16,23,32][level]
    uniforms.speed.value=wave[level]
  }
  return {home,prepare,render,inspect}
}
