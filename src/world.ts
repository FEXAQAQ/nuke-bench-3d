import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export function world(canvas:HTMLCanvasElement){
  const renderer = new T.WebGLRenderer({canvas,antialias:true})
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(45,1,.5,600)
  scene.background = new T.Color(0xa0def5)
  scene.fog = new T.FogExp2(0xc5eaf3,.0058)
  const controls = new OrbitControls(camera,canvas)
  controls.enablePan=false
  controls.maxPolarAngle=1.46
  controls.minDistance=38
  controls.maxDistance=160
  function home(){
    controls.target.set(0,4,3)
    camera.position.set(39,33,64).multiplyScalar(innerWidth<innerHeight?1.45:1)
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
  scene.add(sun,new T.HemisphereLight(0xfffaff,0x99bbdd,1.85))
  let seed=875
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const cube=new T.BoxGeometry(), rock=new T.DodecahedronGeometry()
  const batches=new Map<T.BufferGeometry, [T.Matrix4,T.Color][]>()
  function add(x:number,y:number,z:number,w:number,h:number,d:number,color:number,g:T.BufferGeometry=cube){
    if(!batches.has(g)) batches.set(g,[])
    batches.get(g)!.push([new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z),new T.Color(color)])
  }
  for(let i=0;i<54;i++){
    add(random()*300-150,0,-74-random()*58,20,7+random()*23,21,0x538886,rock)
  }
  add(0,-2,-31,160,6,62,0xeac78e)
  add(0,.6,-32,160,1.4,60,0x84bc86)
  add(0,1.3,-5,160,.1,4,0x485768)
  for(let x=-78;x<80;x+=4) add(x,1.37,-5,2,.02,.12,0xffedbe)
  for(let x=-72;x<=72;x+=9){
    add(x,1.32,-32,2.5,.08,50,0x586571)
    for(let z=-12;z>-55;z-=9){
      if(x===-18 && z===-12)continue
      const a=x+4.5,h=2+random()**2*(Math.abs(a)<21?23:11)
      add(a,1.34,z,6.3,.14,8.4,0xc6c8b8)
      add(a,1.4+h/2,z,5,h,6,[0xffedd5,0x9eb9ca,0xe2ac83,0xdde6e7,0x7098ad][Math.floor(random()*5)])
      add(a,h+1.5,z,5.2,.25,6.2,0xfff5db)
      add(a,h+1.9,z,2,.7,2,0x81929d)
      for(let j=2.4;j<h+1;j+=1.55){
        add(a,j,z+3,4,.64,.08,0x32536b)
        add(a+2.5,j,z,.08,.64,5,0x35516a)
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
  for(const [geometry,list] of batches){
    const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({flatShading:true}),list.length)
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    scene.add(mesh)
  }
  const cars=Array.from({length:14},(_,i)=>{
    const car=new T.Group()
    for(const [w,h,y,c] of [[1.65,.46,1.68,[0xef4927,0xffbf26,0xffffff][i%3]],[.9,.35,2,0x244566]]){
      const part=new T.Mesh(cube,new T.MeshStandardMaterial({color:c}))
      part.scale.set(w,h,.8)
      part.position.set(0,y,i%2?-4:-6)
      car.add(part)
    }
    scene.add(car)
    return car
  })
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
      varying float crest;
      varying vec3 p;
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 c=mix(vec3(.025,.33,.58),vec3(.06,.79,.8),exp(-abs(p.z)*.065)+crest*.6);
        c+=.23*n.z+.16*n.x;
        c=mix(c,vec3(.95,1.,1.),max(smoothstep(.6,.98,crest),.55*step(abs(p.z),.6)*step(abs(p.x),80.)));
        gl_FragColor=vec4(mix(c,vec3(.63,.87,.96),smoothstep(105.,250.,length(p))),1.);
      }`
  })
  function water(level:number){
    const n=(innerWidth<760?[96,136,176,210]:[180,260,350,460])[level]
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
  const cloud=new T.InstancedMesh(rock,new T.MeshBasicMaterial(),2000)
  cloud.frustumCulled=false
  scene.add(cloud)
  const dots=Array.from({length:2000},(_,i)=>{
    cloud.setColorAt(i,new T.Color([0xff6821,0xffb321,0xffe288,0x514652,0x83665b,0xfffafa][i%6]))
    return [random()*Math.PI*2,random(),random(),random()]
  })
  const dummy=new T.Object3D()
  function render(time:number,t:number){
    uniforms.clock.value=time
    uniforms.age.value=t
    cars.forEach((car,i)=>car.position.x=((i*31+time*6)%150-75)*(i%2?1:-1))
    ring.visible=t<0
    cloud.visible=t>=0 || t===-1
    cloud.scale.setScalar(t>=0?1:0)
    if(t>=0)for(let i=0;i<cloud.count;i++){
      const [a,b,c,e]=dots[i], steam=i%6===5, cap=i%3!==0
      const k=Math.min(1,t*1.8),rise=Math.min(1,t/5)
      const r=steam?t*6+b*4:(cap?Math.sqrt(b)*(6+6*rise):b*3)*k
      const y=steam?c*4: (cap?7+18*rise+c*6-r*r*.034:c*(8+18*rise))*k
      dummy.position.set(Math.cos(a)*r,y,16+Math.sin(a)*r)
      dummy.scale.setScalar((steam?.7:1.2+e*1.8)*k*(1-Math.max(0,t-7)/3))
      dummy.rotation.set(a+t*.3,b,c)
      dummy.updateMatrix()
      cloud.setMatrixAt(i,dummy.matrix)
    }
    if(t>=0)cloud.instanceMatrix.needsUpdate=true
    renderer.render(scene,camera)
    return renderer.info.render
  }
  function prepare(level:number){
    ocean.geometry.dispose()
    ocean.geometry=water(level)
    uniforms.height.value=[6.5,10.5,16,24][level]
    cloud.count=[150,400,950,2000][level]
  }
  return {home,prepare,render}
}
