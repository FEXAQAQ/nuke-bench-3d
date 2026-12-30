import {radiusAt} from './scene'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import type {Block} from './physics.worker'
import {front,reach} from './districts'

// Mesh origins in the exported kit coincide with Rapier centres. Ignore the
// translations that lay out the asset sheet in the authoring scene.
export function waterfront(scene:T.Scene,blocks:Block[],poses:T.Matrix4[]){
  let ready=innerWidth<760,active=false
  const groups=new Map<string,T.InstancedMesh[]>()
  const outer:T.InstancedMesh[]=[]
  const records=blocks.flatMap((b,i)=>{
    if(b.car)return []
    const narrow=b.w<3
    const prefix=narrow?'Narrow':'Wide'
    const seed=.5+.5*Math.sin(Math.floor((b.x+1)/9)*72+b.z*5)
    const top=!blocks.some(c=>c.x===b.x&&c.z===b.z&&c.y>b.y)
    return [{i,b,prefix,seed,top,
      base:new T.Matrix4().makeTranslation(b.x,b.y,b.z),
      scale:new T.Matrix4().makeScale(b.w/(narrow?5/3:5),b.h/3,1),
      roof:new T.Matrix4().makeTranslation(0,b.h/2,0).scale(new T.Vector3(b.w/(narrow?5/3:5),1,1))}]
  })
  if(!ready)new GLTFLoader().load('./waterfront.glb',({scene:kit})=>{
    for(const node of kit.children){
      const list:T.InstancedMesh[]=[]
      node.traverse(child=>{
        if(!(child instanceof T.Mesh))return
        const mat=child.material as T.MeshStandardMaterial
        if(mat.name==='CurtainGlass'){
          mat.onBeforeCompile=s=>{
            s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
              vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
              float fresnel=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);
              vec2 pane=vec2(atan(ray.x,ray.z)*5.,ray.y);
              float tower=fract(sin(floor(pane.x)*37.2)*1742.)*.32;
              float sky=smoothstep(tower-.008,tower+.008,pane.y);
              float blinds=step(.84,fract(sin(floor(pane.x*8.)*9.4)*134.));
              outgoingLight+=vec3(.28,.36,.45)*sky*(.44+fresnel)+vec3(.042,.039,.035)*blinds*(1.-sky);
              #include <opaque_fragment>
            `)
          }
        }
        const mesh=new T.InstancedMesh(child.geometry,mat,records.length)
        mesh.count=0
        mesh.frustumCulled=false
        mesh.receiveShadow=true
        mesh.castShadow=mat.name==='Concrete'||mat.name==='Charcoal'
        list.push(mesh)
        scene.add(mesh)
        if(node.name==='WideRuin'){
          const copy=new T.InstancedMesh(child.geometry,mat,512)
          copy.count=0
          copy.frustumCulled=false
          copy.receiveShadow=true
          copy.castShadow=mesh.castShadow
          outer.push(copy)
          scene.add(copy)
        }
      })
      groups.set(node.name,list)
    }
    active=groups.size===8 && [...groups.values()].every(g=>g.length)
    ready=true
  },undefined,err=>{console.warn('Facade fallback',err);ready=true})
  const tmp=new T.Matrix4(),color=new T.Color()
  function put(name:string,matrix:T.Matrix4){
    for(const mesh of groups.get(name)!){
      mesh.setColorAt(mesh.count,color)
      mesh.setMatrixAt(mesh.count++,matrix)
    }
  }
  function update(t:number,level:number,step:number){
    if(!active)return
    for(const list of groups.values())for(const mesh of list)mesh.count=0
    for(const {i,b,prefix,seed,top,base,scale,roof} of records){
      const radius=radiusAt(b.x,b.z)
      const pose=t>=0&&step>=0?poses[i]:base
      const age=radius<reach[level]?Math.min(t,step/60)-radius/front[level]:-1
      const ruin=age>.13+.24*seed+.012*b.y && (i%5!==0||level>1)
      color.setRGB(.66+seed*.32,.69+seed*.24,.73+seed*.16)
      if(ruin)color.multiplyScalar(.42+.45*seed)
      put(prefix+(ruin?'Ruin':seed>.49?'Terrace':'Office'),tmp.multiplyMatrices(pose,scale))
      if(top&&!ruin)put(prefix+'Roof',tmp.multiplyMatrices(pose,roof))
    }
    for(const list of groups.values())for(const mesh of list){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
  function resetOuter(){
    for(const mesh of outer)mesh.count=0
  }
  function fracture(matrix:T.Matrix4,tint:T.Color){
    if(!active||!outer.length||outer[0].count>=512)return false
    tmp.copy(matrix).scale(new T.Vector3(.2,1/3,1/6))
    for(const mesh of outer){
      mesh.setColorAt(mesh.count,tint)
      mesh.setMatrixAt(mesh.count++,tmp)
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.needsUpdate=true
    }
    return true
  }
  return {update,resetOuter,fracture,get ready(){return ready},get active(){return active}}
}
