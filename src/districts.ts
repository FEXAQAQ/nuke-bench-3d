import * as T from 'three'

// Art direction in arbitrary scene units. No real-world yield conversion.
export const reach=[90,165,245,340]
export const front=[35,48,62,78]
export const wave=[9,13,18,24]
export const magnification=[1.5,2.25,3,3.8]

export function districts(scene:T.Scene,rand:()=>number){
  const towers:{x:number,y:number,z:number,h:number,w:number,d:number,color:number,seed:number,r:number}[]=[]
  const glass=[0x158bae,0x167f90,0x254974,0x41b4b7,0x4674ae,0xa7deeb]
  const homes=[0xffdda2,0xff9367,0xffedcd,0x8fcebb,0xf6b65e,0xfff6e2]
  const tiles=[0xc64c35,0xd87637,0x368082,0xf29b50,0x987054]
  for(let x=-480;x<=480;x+=12)for(let z=-12;z>=-366;z-=13){
    if(Math.abs(x)<84 && z>-60)continue
    const cluster=(.5+.5*Math.cos((x+67)*.047)*Math.sin(z*.035))**3
    const park=(Math.abs(x/12+Math.floor(-z/78)*3)%11===3 && (-z-12)%78<26)
    const h=park?2.6:4+(14+cluster*64)*rand()**1.35
    const palette=h>18 || (h>10 && Math.sin(x*.066+z*.02)>0)?glass:homes
    towers.push({x,y:1,z,h,w:6+rand()*4,d:6+rand()*5,
      color:palette[Math.floor(rand()*palette.length)],seed:rand(),r:Math.hypot(x,z-16)})
  }
  const mobile=innerWidth<760
  const mat=new T.MeshStandardMaterial({roughness:.78})
  mat.onBeforeCompile=shader=>{
    const varyings='varying vec3 facade; varying vec3 localNormal; varying float towerHeight;\n'
    shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localNormal=normal;
      towerHeight=length(instanceMatrix[1].xyz);
      facade=(position+.5)*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    `)
    shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(localNormal.y>.97){
        diffuseColor.rgb=mix(vec3(.66,.195,.076),vec3(.71,.84,.9),smoothstep(8.,18.,towerHeight));
      }else if(abs(localNormal.y)<.97){
        float office=smoothstep(12.,22.,towerHeight);
        vec2 tile=vec2((facade.x+facade.z)*.68,facade.y*.58);
        vec2 edge=abs(fract(tile)-.5);
        float window=(1.-smoothstep(.24,.38,edge.x-.14*office))*(1.-smoothstep(.20,.32,edge.y-.10*office));
        float lit=step(.94,fract(sin(dot(floor(tile),vec2(33.1,5.37)))*712.));
        vec3 pane=mix(vec3(.022,.092,.16),vec3(.035,.35,.54),office*facade.y/towerHeight);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(pane,vec3(1.,.65,.18),lit),window*.9);
        diffuseColor.rgb*=.62+.38*smoothstep(0.,6.,facade.y);
        if(office>.5 && fract(tile.y*.25)<.045) diffuseColor.rgb+=vec3(.24,.29,.31);
      }
    `)
  }
  const box=new T.BoxGeometry()
  const walls=new T.InstancedMesh(box,mat,towers.length)
  const roofs=new T.InstancedMesh(box,new T.MeshStandardMaterial(),towers.length)
  const crowns=new T.InstancedMesh(box,new T.MeshStandardMaterial(),towers.length)
  walls.castShadow=walls.receiveShadow=true
  roofs.receiveShadow=true
  if(!mobile)scene.add(crowns,roofs)
  const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial({
    color:0xbda99a,transparent:true,opacity:.58,depthWrite:false,flatShading:true
  }),towers.length)
  dust.frustumCulled=false
  scene.add(walls,dust)
  const slabs=new T.InstancedMesh(box,mat,towers.length*3)
  slabs.frustumCulled=false
  slabs.receiveShadow=true
  scene.add(slabs)
  const obj=new T.Object3D(),tint=new T.Color()
  let previous=-2
  return (t:number,level:number)=>{
    if(t<0 && previous===-1)return 0
    previous=t<0?-1:t
    let count=0,affected=0,blocks=0
    towers.forEach(({x,y,z,h,w,d,color,seed,r},i)=>{
      const age=r<=reach[level]?t-r/front[level]:-1
      if(age>0)affected++
      const segments=age<=0?1:mobile?2:h>20?4:3
      const span=h/segments
      const fall=T.MathUtils.smoothstep(age,0,1.3+seed)
      for(let j=0;j<segments;j++){
        const local=Math.max(0,age-.11*j)
        const f=T.MathUtils.smoothstep(local,0,.7+seed+.17*j)
        const phase=seed*53+j*3.7
        const angle=f*(.32+Math.abs(Math.sin(phase))*.98)
        const bearing=Math.atan2(-x,16-z)+Math.cos(phase)*.9
        const spread=f*(j+1)*(.8+seed*2.5)
        const half=(Math.cos(angle)*span+Math.sin(angle)*d)*.5
        const base=Math.max(half+j*f*.55,span*(j+.5)-local*local*9)
        obj.position.set(x-spread*Math.sin(bearing),y+base,z-spread*Math.cos(bearing))
        obj.rotation.set(-angle,bearing*f,0,'YXZ')
        obj.scale.set(w,span,d)
        obj.updateMatrix()
        const dest=j===0?walls:slabs
        const index=j===0?i:blocks++
        dest.setMatrixAt(index,obj.matrix)
        dest.setColorAt(index,tint.setHex(color).multiplyScalar(1-(.32+seed*.4)*f))
      }
      const length=span
      if(!mobile){
        const high=h>18, cap=high?1.6:.5
        const roof=high?0xe7f6ff:tiles[Math.floor(seed*tiles.length)]
        obj.translateY(length/2+cap*.46)
        obj.scale.set(w*(high?.87:1.04),cap,d*(high?.87:1.04))
        obj.updateMatrix()
        roofs.setMatrixAt(i,obj.matrix)
        roofs.setColorAt(i,tint.setHex(roof).multiplyScalar(1-.47*fall))
        const spire=h>38 && seed>.4
        const rise=spire?7+seed*5:high?2.6:1
        obj.translateY((cap+rise)*.49)
        obj.scale.set(spire?.42:w*.45,rise,spire?.42:d*.42)
        obj.updateMatrix()
        crowns.setMatrixAt(i,obj.matrix)
        crowns.setColorAt(i,tint.setHex(high?color:0xfff0cb).multiplyScalar(1-.45*fall))
      }
      if(age>0 && age<4.5){
        const s=(5+seed*10)*Math.sin(age*Math.PI/4.5)
        obj.position.set(x+age*2,2+age*(1+seed),z)
        obj.scale.set(s,s*.74,s)
        obj.updateMatrix()
        dust.setMatrixAt(count++,obj.matrix)
      }
    })
    slabs.count=blocks
    if(slabs.instanceColor)slabs.instanceColor.needsUpdate=true
    slabs.instanceMatrix.needsUpdate=true
    dust.count=mobile?Math.min(count,150):count
    walls.instanceColor!.needsUpdate=true
    if(!mobile)roofs.instanceColor!.needsUpdate=crowns.instanceColor!.needsUpdate=true
    for(const mesh of [walls,roofs,crowns,dust])mesh.instanceMatrix.needsUpdate=true
    return affected
  }
}
