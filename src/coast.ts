import * as T from 'three'
import {front} from './districts'

// A shared, unitless shoreline profile for the terrain mesh and collision tiles.
export function shoreDrop(x:number,z:number,t:number,level:number){
  if(t<0)return 0
  const radius=Math.hypot(x,z-16)
  const u=T.MathUtils.smoothstep(t-radius/front[level],0,1.1)
  const edge=1-T.MathUtils.smoothstep(radius+3*Math.sin(.34*x)+2*Math.sin(z*.4),15,32+level*12)
  const fault=Math.sin(x*.23+z*.35)*Math.cos(z*.64-x*.13)
  return edge*u*((3.8+level*2.5)*(1+.43*fault)+1.3*Math.sin(x*2+z))
}

export function coast(scene:T.Scene){
  const mobile=innerWidth<760
  const grid=new T.PlaneGeometry(162,66,mobile?74:176,mobile?32:78).rotateX(-Math.PI/2).translate(0,0,-29)
  const vertices=grid.attributes.position
  const damage=new T.BufferAttribute(new Float32Array(vertices.count),1)
  grid.setAttribute('damage',damage)
  const material=new T.MeshStandardMaterial({flatShading:true,side:T.DoubleSide})
  material.onBeforeCompile=s=>{
    s.vertexShader='attribute float damage; varying float loss; varying vec3 ground;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ground=position;loss=damage;')
    s.fragmentShader='varying float loss; varying vec3 ground;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float x=ground.x,z=ground.z;
      float scar=smoothstep(.015,.84,loss);
      float split=abs(sin(x*.78+z*.54+sin(z*.9)*1.4+sin(x*2.)*.23));
      vec3 c=z>-2.5?vec3(.78,.57,.27):vec3(.24,.41,.17);
      if(abs(z+5.)<2. || (z<-6. && abs(mod(x+4.5,9.)-4.5)<1.26))c=vec3(.058,.087,.104);
      if(abs(z+5.)<.095 && mod(x,4.)<2.)c=vec3(.9,.81,.55);
      if(z<-8. && abs(mod(x,9.)-4.5)<3.1 && z>-53.)c=vec3(.43,.43,.36);
      vec3 soil=mix(vec3(.029,.018,.012),vec3(.26,.133,.066),smoothstep(.03,.22,split));
      diffuseColor.rgb=mix(c,soil,scar);
    `)
  }
  const mesh=new T.Mesh(grid,material)
  mesh.receiveShadow=true
  scene.add(mesh)
  let last=-2
  return (t:number,level:number)=>{
    const frame=t<0?-1:Math.min(120,Math.floor(t*30))
    if(frame===last)return
    last=frame
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),z=vertices.getZ(i)
      const drop=shoreDrop(x,z,t,level)
      damage.setX(i,drop)
      vertices.setY(i,1.39-Math.max(0,z+1.2)*.84-drop)
    }
    vertices.needsUpdate=damage.needsUpdate=true
  }
}
