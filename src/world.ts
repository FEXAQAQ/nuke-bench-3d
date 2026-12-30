import {instruments,compact} from './bench'
import {metropolis} from './metro'
import {wideShot,metre} from './catalog'
import {origin,site,locate,intro} from './scene'
import {flight} from './flight'
import {gallery} from './gallery'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Block } from './physics.worker'
import { districts, wave, magnification } from './districts'
import { eruption } from './eruption'
import { aftermath } from './aftermath'
import {coast,shoreDrop} from './coast'
import { masonry } from './masonry'
import { lens } from './lens'
import { daylight } from './sky'
import { fleet } from './fleet'
import { waterfront } from './waterfront'

export function world(canvas:HTMLCanvasElement){
  const renderer = new T.WebGLRenderer({canvas,antialias:true})
  const composite=lens(renderer)
  const meter=instruments(renderer)
  let official=false,physicsMs=0,probe=false,baseline=0
  function standard(on:boolean){
    official=on
    probe=on
    baseline=0
    canvas.classList.toggle('fixed-resolution',on)
    resize()
  }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(45,1,.5,1600)
  scene.background = new T.Color(0xc4cbd1)
  const weather=daylight(scene)
  const suburbs=metropolis(scene)
  let modelId=0,panorama=false,regionalView=false
  scene.fog = new T.FogExp2(0xbac1c5,.00186)
  const controls = new OrbitControls(camera,canvas)
  controls.enablePan=false
  controls.maxPolarAngle=1.46
  controls.minDistance=38
  controls.maxDistance=640
  function home(){
    controls.maxDistance=640
    controls.target.set(0,19,-27)
    camera.position.set(87,62,137).multiplyScalar(innerWidth<innerHeight?1.45:1)
    controls.update()
  }
  function overview(){
    controls.maxDistance=36000
    const zoom=Math.max(1,1.55/camera.aspect)
    const offset=camera.aspect<1?zoom*580:0
    controls.target.set(0,0,-1320+offset)
    camera.position.set(1120,4780*zoom,-1320+offset+4430*zoom)
    controls.update()
  }
  function resize(){
    renderer.setPixelRatio(official?1:Math.min(devicePixelRatio,innerWidth<760?1:1.5))
    renderer.setSize(official?1920:innerWidth,official?1080:innerHeight,false)
    camera.aspect=official?16/9:innerWidth/innerHeight
    camera.updateProjectionMatrix()
  }
  home()
  resize()
  window.addEventListener('resize',resize)
  const sun=new T.DirectionalLight(0xffdfb6,3.1)
  sun.position.set(-227,146,72)
  if(innerWidth>=760){
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    sun.castShadow=true
    sun.shadow.mapSize.set(3072,3072)
    sun.shadow.normalBias=.07
    Object.assign(sun.shadow.camera,{left:-220,right:220,bottom:-220,top:220,near:1,far:700})
    sun.shadow.camera.updateProjectionMatrix()
  }
  const ambient=new T.HemisphereLight(0xc5d7eb,0x8b7f74,1.13)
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
      const color=[0xbab3a6,0x808b8e,0x998376,0xb3b4b2,0x6f7b80][Math.floor(random()*5)]
      const floors=Math.ceil(h/3.5),height=h/floors
      for(let f=0;f<floors;f++){
        const list=batches.get(cube)!,first=list.length
        const y=1.41+(f+.5)*height
        add(a,y,z,5,height,6,color)
        if(f===floors-1){
          add(a,h+1.5,z,5.2,.25,6.2,0x8d8881)
          add(a,h+1.9,z,2,.7,2,0x81929d)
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
      shoreProp(a,3,-2.5,1,1.4,1,0x465742,rock)
    }
  }
  for(const x of [-32,23,36]){
    shoreProp(x,1,6,3,.4,14,0xbb7a47)
    for(let i=1;i<14;i+=3)for(const s of [-1,1])shoreProp(x+s*1.4,.5,i,.33,2,.33,0x674638)
  }
  shoreProp(23,0,13,3,1.6,3,0x637984,rock)
  let beacon:T.Group|undefined
  new GLTFLoader().load('./lighthouse.glb',({scene:model})=>{
    beacon=model
    model.position.set(23,1.4,13)
    scene.add(model)
  })
  const hill=new T.IcosahedronGeometry(1,innerWidth<760?0:1)
  const leaves=[0x374e40,0x405442,0x596345,0x697052]
  for(const side of [-1,1]){
    for(let x=81;x<494;x+=5){
      shoreProp(side*x,2,-2.3,.32,2,.32,0x734532)
      shoreProp(side*x,3.15,-2.3,1.7,2,1.6,leaves[Math.floor(random()*4)],hill)
    }
    for(const port of [118,310,424]){
      const center=side*port
      shoreProp(center,.35,8,44,1.65,17,0xb69772)
      shoreProp(center,1.2,16,44,.2,.8,0xffca42)
      for(let j=-18;j<=18;j+=4){
        for(let k=0;k<3;k++){
          const height=1.45*(1+Math.floor(random()*2))
          shoreProp(center+j,1.2+height/2,3+k*2.1,3.8,height,1.85,[0xd94a2c,0xf39f22,0x1b7089,0xf6e8bc][Math.floor(random()*4)])
        }
      }
      for(const dx of [-13,13]){
        for(const leg of [-1,1])shoreProp(center+dx+leg*1.8,6,12,.7,10,2,0xf37726)
        shoreProp(center+dx,11,16,1.2,1,19,0xffa21c)
        shoreProp(center+dx,10,12,5,1.7,3,0xe85424)
        shoreProp(center+dx,8,23,.13,6,.13,0x21304a)
      }
    }
  }
  for(let x=-480;x<=480;x+=12)for(let z=-12;z>=-366;z-=13){
    if(Math.abs(x)<84 && z>-60)continue
    const park=Math.abs(x/12+Math.floor(-z/78)*3)%11===3 && (-z-12)%78<26
    if(park){
      for(const dx of [-4,4])for(const dz of [-4,4])
        shoreProp(x+dx,3,z+dz,2.4,3.8,2.4,leaves[Math.floor(random()*4)],hill)
    }else if(z>-160 && x%24===0){
      shoreProp(x+4.6,2.5,z+4.9,1.45,2.45,1.55,leaves[Math.floor(random()*4)],hill)
    }
  }
  const meshes=new Map<T.BufferGeometry,T.InstancedMesh>()
  let buildings!:T.InstancedMesh
  for(const [geometry,list] of batches){
    const mesh=new T.InstancedMesh(geometry,geometry===cube?masonry():new T.MeshStandardMaterial({roughness:1}),list.length)
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    scene.add(mesh)
    mesh.castShadow=mesh.receiveShadow=true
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
  const kit=waterfront(scene,blocks,transforms)
  const skyline=districts(scene,random,kit)
  let replaced=false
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
    physicsMs+=data.elapsed
    if(data.baseline)baseline=data.baseline
    const poses:Float32Array=data.poses
    transforms.forEach((matrix,i)=>{
      dummy.position.fromArray(poses,i*7)
      dummy.quaternion.fromArray(poses,i*7+3)
      matrix.compose(dummy.position,dummy.quaternion,unit)
    })
  }
  const unit=new T.Vector3(1,1,1)
  const uniforms={source:{value:0},horizon:{value:scene.background},clock:{value:0},age:{value:-1},speed:{value:9},height:{value:6}}
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      uniform float source,clock,age,height,speed;
      varying float crest;
      varying vec3 p;
      void main(){
        p=position;
        float r=length(p.xz-vec2(0.,source));
        float swell=.13*sin(p.x*.093+p.z*.052+clock*.67)+.11*sin(p.z*.142-clock*.83);
        p.x+=swell*.32;
        float ripple=.64*sin(p.x*.33+age)+.41*cos(p.z*.73-age*2.);
        float d=(r-age*speed)*6./speed+ripple;
        float runup=step(-2.,source)*smoothstep(-2.,4.,-p.z)*smoothstep(.25,1.2,age-r/speed)*(1.-smoothstep(6.,10.,age));
        float wave=exp(-d*d*.13)+.36*exp(-pow(abs(d+8.),2.)*.18);
        crest=step(-2.,source)*wave*smoothstep(0.,.6,age)*(1.-smoothstep(6.,10.,age));
        p.y=swell+.24*sin(p.x*.22+p.z*.28+clock*1.25)+.13*cos(p.z*.65-clock*1.54)+.065*sin(p.x*1.13-p.z*.52+clock*2.)+height*crest*exp(-r*.007);
        p.y+=runup*(2.8+.11*height)*exp(-r*.008);
        p.y-=height*.17*exp(-r*.074)*smoothstep(0.,.2,age)*(1.-smoothstep(.2,1.3,age));
        p.y*=1.-smoothstep(310.,530.,r);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float source,age,clock;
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
        if(source < -2. && p.z < -1.5)discard;
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec2 ripples=vec2(waterNoise(p.xz*.81+clock*.77),waterNoise(p.zx*1.15-clock*.82))-.5;
        n=normalize(n+vec3(ripples.x,0.,ripples.y)*.26);
        vec3 eye=normalize(cameraPosition-p);
        float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
        vec3 reflection=reflect(-eye,n);
        float glitter=pow(max(0.,dot(reflection,normalize(vec3(-.6,.48,-.68)))),96.);
        vec3 c=mix(vec3(.05,.15,.21),vec3(.16,.32,.33),exp(-abs(p.z)*.043)+crest*.26);
        c=mix(c,vec3(.68,.74,.8),.08+fresnel*.84)+vec3(.44,.4,.36)*glitter;
        float lace=waterNoise(p.xz*2.6+vec2(clock,-clock*.42));
        float shelf=1.-smoothstep(2.,24.,abs(p.z+1.9*sin(p.x*.16)));
        c=mix(c,vec3(.072,.33,.31),shelf*.29);
        c+=vec3(.68,.8,.78)*smoothstep(.64,.91,lace+crest*.21)*(.12+shelf*.33);
        c+=.055*n.z+.037*n.x;
        c=mix(c,vec3(.73,.95,1.),.6*(1.-smoothstep(.1,1.6,abs(p.z+.5+ripples.x)))*step(abs(p.x),495.)*(1.-smoothstep(.1,1.,age)));
        if(age>=0. && source>=-2.){
          vec2 ray=normalize(cameraPosition.xz-vec2(0.,source));
          vec2 delta=p.xz-vec2(0.,source);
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
        float mist=max(smoothstep(250.,630.,length(cameraPosition-p)),smoothstep(535.,805.,length(p.xz)));
        gl_FragColor=vec4(mix(pow(max(c,vec3(0.)),vec3(2.2)),horizon,mist),1.);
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
  new GLTFLoader().load('./flyover.glb',({scene:model})=>aircraft.add(model))
  const payload=new T.Group()
  const {preview,props:displayModels}=gallery(renderer)
  payload.add(...displayModels)
  scene.add(aircraft,payload)
  const track=flight(scene,aircraft,payload,camera)
  const burn=aftermath(scene)
  const effects=eruption(scene,random)
  const sky=scene.background as T.Color
  const fog=scene.fog
  const saved=new T.Vector3(),target=new T.Vector3()
  let reduced=false,tracking=false,profile=0
  let inspecting=false
  function inspect(on:boolean,view=0){
    inspecting=on
    panorama=on&&view===4
    regionalView=on&&view>=5
    controls.enabled=on
    controls.enablePan=on
    controls.minDistance=on?10:38
    controls.maxDistance=panorama?90000:640
    if(on){
      if(panorama){
        const height=wideShot(modelId,10)||2250
        controls.target.set(0,height*.44,origin)
        camera.position.set(height*.42,height*.66,origin+height*1.64*Math.max(1,.86/camera.aspect))
      }else if(view===5){
        overview()
      }else if(view===6){
        controls.maxDistance=10000
        controls.target.set(-1520,3,-920)
        camera.position.set(-1430,165,-920+Math.max(310,435/camera.aspect))
      }else if(view===7){
        controls.maxDistance=10000
        controls.target.set(850,8,-310)
        camera.position.set(910,63,-237)
      }else if(view===2){
        controls.target.set(-355,15,-475)
        camera.position.set(-240,142,-305)
      }else if(view===1){
        controls.target.set(0,4,-161)
        camera.position.set(142,169,-56)
      }else if(view===3){
        controls.target.set(4,4,-17)
        camera.position.set(15,9,1)
      }else{
        controls.target.set(0,1,site===1?-10:origin)
        camera.position.set(34,site===0?107:71,origin+65)
      }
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
    fog.density=.00186-(reduced?0:.00052*T.MathUtils.smoothstep(t,1,6)*magnification[level]/3.8)
    const haze=inspecting?0:T.MathUtils.smoothstep(t,1,6)*(.32+.16*level)
    const impact=t<0?0:Math.exp(-t*.48)*(reduced?.35:1)
    fog.density+=.00064*haze
    ambient.intensity=1.33-impact*.81-haze*.68
    sun.intensity=3.1-impact*2.79-haze*2.18
    sky.setHex(0xc4cbd1).lerp(new T.Color(0x2f2439),impact).lerp(new T.Color(0x76584a),haze)
    fog.color.setHex(0xbac1c5).lerp(new T.Color(0x71434a),impact).lerp(new T.Color(0x8c6852),haze)
    if(!running || reduced || inspecting)return
    if(!tracking){
      tracking=true
      saved.copy(camera.position)
      target.copy(controls.target)
      controls.enabled=false
    }
    const smooth=T.MathUtils.smoothstep
    if(t<0)return
    const pull=smooth(t,.19,3.25)
    const wide=!official&&innerWidth<innerHeight?1.5:1
    const size=magnification[level]
    const reveal=smooth(t,3.6,9)
    const distance=((site===0?135:104)+(44+level*37)*pull+reveal*(62+level*13))*wide
    const angle=.38+pull*.23+reveal*.47
    const shake=t<0?0:(.6+level*.28)*(Math.exp(-t*3)+.58*Math.exp(-Math.abs(t-.92)*5))
    camera.position.set(Math.sin(angle)*distance,(site===0?88:31)+pull*(35+level*11)+reveal*size*32+shake*Math.cos(53*t),origin+Math.cos(angle)*distance)
    controls.target.set(-reveal*size*7,15+smooth(t,0,2.85)*(size*24-15)+smooth(t,0,.8)*(1-smooth(t,1,3))*level*6+reveal*4,origin-reveal*size*10)
    controls.target.y+=shake*Math.sin(68*t)
    camera.lookAt(controls.target)
  }
  const dummy=new T.Object3D()
  function render(time:number,t:number,running:boolean,regionalTime=t,cinema=false){
    if(t>=0 && !reduced)t-=Math.min(.095,Math.max(0,t-.085))*(1-T.MathUtils.smoothstep(t,.18,1))
    terrain(t,level)
    if(kit.active&&!replaced){
      tmp.makeScale(0,0,0)
      for(const p of parts)buildings.setMatrixAt(p.index,tmp)
      buildings.instanceMatrix.needsUpdate=replaced=true
    }
    kit.update(t,level,step)
    if(!kit.active){
      const list=batches.get(cube)!
      for(const p of parts)buildings.setMatrixAt(p.index,t>=0&&step>=0?
        tmp.multiplyMatrices(transforms[p.body],p.local):list[p.index][0])
      buildings.instanceMatrix.needsUpdate=true
    }
    for(const {x,z,index,geometry} of props){
      const source=batches.get(geometry)![index][0]
      const drop=shoreDrop(x,Math.min(z,0),t,level)
      tmp.makeRotationZ(Math.sin(x+z)*Math.min(1.5,Math.max(0,drop-.8)*.4)/Math.max(1,source.elements[0]*.35)).multiply(source)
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
    uniforms.source.value=origin
    uniforms.clock.value=time
    uniforms.age.value=t
    if(running && ready && !busy && Math.floor(t*60)>step){
      busy=true
      worker.postMessage({id,location:site,time:t,level,blocks:step<0?blocks:undefined})
    }
    cars.forEach((car,i)=>{
      const b=blocks[carStart+i]
      if(running && t>=0 && step>=0)transforms[carStart+i].decompose(car.position,car.quaternion,car.scale)
      else{
        car.rotation.set(0,0,0)
        car.position.set(((i*31+(running?t+intro:time)*6)%150-75)*(i%2?1:-1),b.y,b.z)
      }
    })
    ring.visible=!running
    ring.position.set(0,site===0?18:.3,origin)
    direct(t,running)
    track(t,running&&!inspecting,reduced)
    const cut=cinema&&!reduced&&modelId>=2&&t>=3.22&&t<5.88
    if(cut){
      const move=T.MathUtils.smoothstep(t,3.22,5.88)
      controls.target.set(849-15*move,9-5*move,-310)
      camera.position.set(918-28*move,49+18*move,-240+21*move)
      camera.lookAt(controls.target)
    }
    const full=panorama||!cut&&running&&!inspecting&&!reduced
    const cloud=full?wideShot(modelId,t):0
    if(cloud>0&&!panorama){
      const zoom=Math.max(1,.92/camera.aspect)
      camera.position.x+=cloud*.47*zoom
      camera.position.y+=cloud*.64
      camera.position.z+=cloud*1.53*zoom
      controls.target.y+=cloud*.475
      camera.lookAt(controls.target)
    }
    const distance=camera.position.distanceTo(controls.target)
    const regional=T.MathUtils.smoothstep(distance,480,1340)
    const far=Math.max(regionalView?6300:1600,distance*3.6)
    camera.far=far
    camera.near=Math.max(.5,distance/140)
    camera.updateProjectionMatrix()
    fog.density=T.MathUtils.lerp(fog.density,.32/Math.max(distance,600),regional)
    fog.color.lerp(new T.Color(0xaac2cd),regional)
    if(regionalView||cut)fog.density=Math.min(fog.density,.00094)
    const region=suburbs(distance,regionalView?regionalTime:t,modelId,level,cut||regionalView||inspecting||!running,time,camera,controls.target)
    if(regional>0){
      sun.intensity=T.MathUtils.lerp(sun.intensity,3.3,regional)
      ambient.intensity=T.MathUtils.lerp(ambient.intensity,1.47,regional)
    }
    ocean.visible=!cut&&distance<2700&&(!regionalView||Math.abs(controls.target.x)<680&&controls.target.z> -610)
    weather(camera,time,inspecting||cut?-1:t,level,reduced,regional)
    sail(time,t,uniforms.speed.value,uniforms.height.value,running,inspecting&&t<0)
    const affected=skyline(t,level,modelId)
    burn(t,level,time,modelId)
    effects(t,level,camera,running&&!cut&&(!inspecting||panorama&&cloud>0),reduced,cloud)
    if(probe&&running&&meter.warm(t))probe=false
    const measure=!cinema&&running&&!inspecting&&t>=0&&meter.begin()
    const load=composite(scene,camera,t,level,reduced,running&&!inspecting&&!cut,t<-.85?0:profile)
    if(measure)meter.end()
    const ruler=document.getElementById('ruler')
    if(ruler){
      const point=new T.Vector3(0,0,origin)
      const foot=point.clone().project(camera)
      const high=point.setY(10000/metre).project(camera)
      const size=(high.y-foot.y)*50
      ruler.hidden=cloud<3500||size<4||size>55||foot.y<-.94||foot.y>.8
      if(!ruler.hidden){
        ruler.style.bottom=(foot.y+1)*50+'%'
        ruler.style.height=size+'%'
      }
    }
    return {...renderer.info.render,...load,ready:ready&&kit.ready,failed,region,affected,active,wet,step,physicsMs,baseline,fullKit:compact||kit.active}
  }
  function prepare(next:number,quiet=false,workload=0,location=1,model=next){
    modelId=model
    locate(location)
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
      controls.target.z=origin
      camera.position.z+=origin
      if(site===0)camera.position.y+=80
      if(official){
        camera.position.set(87,62,137).multiplyScalar(.83+next*.29)
        controls.enabled=false
      }
      controls.update()
    }
    id++
    level=next
    displayModels.forEach((model,i)=>{model.visible=i===modelId})
    busy=false
    step=-1
    physicsMs=0
    meter.reset()
    active=wet=0
    const list=batches.get(cube)!
    if(!kit.active)for(const p of parts)buildings.setMatrixAt(p.index,list[p.index][0])
    buildings.instanceMatrix.needsUpdate=true
    if(ready){
      busy=true
      worker.postMessage({id,location:site,time:0,level,blocks,probe})
    }
    ocean.geometry.dispose()
    ocean.geometry=water(level)
    uniforms.height.value=site===0?0:[9,16,23,32][level]
    uniforms.speed.value=wave[level]
  }
  return {standard,meter,home,overview,prepare,render,inspect,preview,locate,state:()=>({ready:ready&&kit.ready,failed})}
}
