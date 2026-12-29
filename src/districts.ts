import * as T from 'three'

// Art direction in arbitrary scene units. No real-world yield conversion.
export const reach=[90,165,245,340]
export const front=[35,48,62,78]
export const wave=[9,13,18,24]
export const magnification=[1.5,2.25,3,3.8]

export function districts(scene:T.Scene,rand:()=>number){
  const towers:{x:number,y:number,z:number,h:number,w:number,d:number,color:number,seed:number,r:number}[]=[]
  const palette=[0x295274,0x376487,0x718595,0x485877,0x3b8291,0x927d71]
  for(let x=-480;x<=480;x+=12)for(let z=-12;z>=-366;z-=13){
    if(Math.abs(x)<84 && z>-60)continue
    const cluster=(.5+.5*Math.cos((x+67)*.047)*Math.sin(z*.035))**3
    const h=5+(14+cluster*64)*rand()**1.35
    towers.push({x,y:1,z,h,w:6+rand()*4,d:6+rand()*5,
      color:palette[Math.floor(rand()*palette.length)],seed:rand(),r:Math.hypot(x,z-16)})
  }
  const mat=new T.MeshStandardMaterial({roughness:.78})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 facade;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      facade=(position+.5)*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    `)
    shader.fragmentShader='varying vec3 facade;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(abs(vNormal.y)<.97){
        vec2 tile=vec2((facade.x+facade.z)*.77,facade.y*.59);
        vec2 edge=abs(fract(tile)-.5);
        float window=(1.-smoothstep(.31,.46,edge.x))*(1.-smoothstep(.20,.32,edge.y));
        float lit=step(.94,fract(sin(dot(floor(tile),vec2(33.1,5.37)))*712.));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.22,.43,.60),vec3(1.,.72,.31),lit),window*.77*smoothstep(.035,.15,diffuseColor.g));
      }
    `)
  }
  const box=new T.BoxGeometry()
  const walls=new T.InstancedMesh(box,mat,towers.length)
  const roofs=new T.InstancedMesh(box,new T.MeshStandardMaterial({color:0xb6c5ca}),towers.length)
  const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial({
    color:0xbda99a,transparent:true,opacity:.58,depthWrite:false,flatShading:true
  }),towers.length)
  dust.frustumCulled=false
  scene.add(walls,roofs,dust)
  const obj=new T.Object3D(),tint=new T.Color()
  let previous=-2
  return (t:number,level:number)=>{
    if(t<0 && previous===-1)return 0
    previous=t<0?-1:t
    let count=0,affected=0
    towers.forEach(({x,y,z,h,w,d,color,seed,r},i)=>{
      const age=r<=reach[level]?t-r/front[level]:-1
      if(age>0)affected++
      const fall=T.MathUtils.smoothstep(age,0,.8+seed)
      const angle=fall*(1.04+seed*.52)
      const length=h*(1-fall*(.43+seed*.44))
      const offset=Math.sin(angle)*length/2
      obj.position.set(x+offset*x/r,y+Math.cos(angle)*length/2+Math.sin(angle)*w/2,z+offset*(z-16)/r)
      obj.rotation.set(-angle,Math.atan2(-x,16-z),0,'YXZ')
      obj.rotation.y=(obj.rotation.y+(seed-.5)*1.3)*fall
      obj.scale.set(w,length,d)
      obj.updateMatrix()
      walls.setMatrixAt(i,obj.matrix)
      walls.setColorAt(i,tint.setHex(color).multiplyScalar(1-.81*fall))
      obj.translateY(length/2+.54)
      obj.scale.set(w*.73,1.2,d*.74)
      obj.updateMatrix()
      roofs.setMatrixAt(i,obj.matrix)
      if(age>0 && age<4.5){
        const s=(5+seed*10)*Math.sin(age*Math.PI/4.5)
        obj.position.set(x+age*2,2+age*(1+seed),z)
        obj.scale.set(s,s*.74,s)
        obj.updateMatrix()
        dust.setMatrixAt(count++,obj.matrix)
      }
    })
    dust.count=count
    walls.instanceColor!.needsUpdate=true
    for(const mesh of [walls,roofs,dust])mesh.instanceMatrix.needsUpdate=true
    return affected
  }
}
