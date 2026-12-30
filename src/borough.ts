import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {collapseDust} from './dust'

// Shared by placement and the close-up LOD. Pockets of industry along the bay,
// residential terraces inland, a pair of linked commercial centres.
export function zoning(x:number,z:number){
  const business=Math.min(Math.hypot(x-820,z+360),Math.hypot(x+940,z+770))
  const factory=z> -170&&Math.sin(x*.008)>.12
  return {factory,hub:1-T.MathUtils.smoothstep(business,22,176)}
}

export function architecture(group:T.Group,capacity:number){
  const names=['Foundry','Terrace','Arcade','Marina','Exchange']
  const meshes:T.InstancedMesh[]=[]
  let revision=0
  new GLTFLoader().load('./borough.glb',({scene})=>{
    const parts=names.map(name=>scene.getObjectByName(name) as T.Mesh)
    if(!parts.every(p=>p?.geometry.attributes.color))return
    for(const part of parts){
      const mesh=new T.InstancedMesh(part.geometry,new T.MeshStandardMaterial({
        vertexColors:true,roughness:.61,metalness:.16,flatShading:true
      }),capacity)
      mesh.material.onBeforeCompile=shader=>{
        const vary='varying vec3 building,facade;\n'
        shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          building=(instanceMatrix*vec4(position,1.)).xyz;
          facade=position;
        `)
        shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 cell=vec2(building.x+building.z,building.y);
          vec2 pane=cell/vec2(1.24,1.18);
          float k=fract(sin(dot(floor(pane),vec2(31.31,73.24)))*4173.);
          float ao=.59+.41*smoothstep(.0,.75,facade.y);
          if(diffuseColor.b>diffuseColor.r*1.48){
            vec3 sight=normalize(cameraPosition-building);
            float sky=smoothstep(.0,.9,facade.y+.28*sight.y+.11*sin(cell.x*.34));
            float sill=smoothstep(.93,.99,fract(pane.x))+.62*smoothstep(.91,.99,fract(pane.y));
            diffuseColor.rgb=mix(vec3(.018,.031,.041),vec3(.27,.39,.46),sky)*(.52+.52*k);
            diffuseColor.rgb+=vec3(.37,.23,.09)*smoothstep(.944,.99,k);
            diffuseColor.rgb*=1.-.41*sill;
          }
          diffuseColor.rgb*=ao;
        `)
      }
      mesh.frustumCulled=false
      mesh.count=0
      group.add(mesh)
      meshes.push(mesh)
    }
    revision++
  },undefined,e=>console.warn('Using procedural facades',e))
  const matrix=new T.Matrix4(),color=new T.Color()
  return {
    get revision(){return revision},
    clear(){for(const mesh of meshes)mesh.count=0},
    place(x:number,y:number,z:number,w:number,h:number,d:number,key:number,dark:number){
      const type=zoning(x,z).factory?0:h>32?4:h>18?3:key>.52?2:1
      const mesh=meshes[type]
      if(!mesh)return false
      matrix.makeScale(w,h,d).setPosition(x,y,z)
      mesh.setMatrixAt(mesh.count,matrix)
      mesh.setColorAt(mesh.count++,color.setRGB(.74+key*.34,.79+key*.21,.82+key*.12).multiplyScalar(1-dark*.8))
      return true
    },
    finish(){
      for(const mesh of meshes)if(mesh.count){
        mesh.instanceMatrix.needsUpdate=true
        mesh.instanceColor!.needsUpdate=true
      }
    }
  }
}

type Lot={x:number,z:number,w:number,d:number,h:number,start:number,loss:number}
type Chip={x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,spin:number,at:number,hit:number,owner:Lot}
// Small local collision domain. Fixed ticks make backwards scrubbing repeatable.
export function streetDebris(group:T.Group){
  const limit=innerWidth<760?24:56
  const debris=new T.InstancedMesh(new T.IcosahedronGeometry(.63),new T.MeshLambertMaterial(),limit*14)
  const dust=collapseDust(limit*14)
  debris.frustumCulled=false
  group.add(debris,dust)
  const m=new T.Matrix4(),color=new T.Color(),scale=new T.Vector3()
  const bins=new Map<number,Lot[]>()
  const pieces:Chip[]=[]
  const key=(x:number,z:number)=>Math.floor(x/16)*1000+Math.floor(z/16)
  let time=0
  function reset(lots:Lot[]){
    pieces.length=0
    bins.clear()
    time=10
    for(const lot of lots){
      const {x,z,h,w,d,start,loss}=lot
      for(let a=Math.floor((x-w*.5-1)/16);a<=Math.floor((x+w*.5+1)/16);a++)
        for(let b=Math.floor((z-d*.5-1)/16);b<=Math.floor((z+d*.5+1)/16);b++){
          const id=a*1000+b
          if(!bins.has(id))bins.set(id,[])
          bins.get(id)!.push(lot)
        }
      if(loss<.35||pieces.length>=limit*14)continue
      time=Math.min(time,start)
      for(let j=0;j<14;j++){
        const angle=2.40*j+x,seed=.5+.5*Math.sin(j*71+z)
        const dx=Math.sin(angle),dz=Math.cos(angle)
        pieces.push({owner:lot,x:x+dx*w*.55,y:1+h*(.4+seed*.57),z:z+dz*d*.55,
          vx:dx*(9+seed*12),vy:seed*7,vz:dz*(9+seed*12),size:.16+.44*seed,spin:angle,at:start+j*.023,hit:-1})
      }
    }
  }
  const dt=1/45
  function draw(t:number,lots:Lot[],changed:boolean){
    if(changed||t<time)reset(lots)
    while(time+dt<=t){
      time+=dt
      for(const c of pieces){
        if(time<c.at||time-c.at>3.5)continue
        const oldX=c.x,oldY=c.y
        c.vy-=33*dt
        c.x+=c.vx*dt;c.z+=c.vz*dt;c.y+=c.vy*dt
        const nearby=bins.get(key(c.x,c.z))
        if(nearby)for(const b of nearby){
          if(c.owner===b)continue
          const top=1+b.h*(1-.86*T.MathUtils.smoothstep(time-b.start,0,1.34)*b.loss)
          const w=b.w*.5+c.size,d=b.d*.5+c.size
          if(c.y>top+c.size||Math.abs(c.x-b.x)>w||Math.abs(c.z-b.z)>d)continue
          if(oldY>=top+c.size){c.y=top+c.size;c.vy=Math.abs(c.vy)*.29}
          else if(Math.abs(oldX-b.x)>=w){c.x=b.x+Math.sign(oldX-b.x)*w;c.vx*=-.46}
          else {c.z=b.z+Math.sign(c.z-b.z||1)*d;c.vz*=-.46}
        }
        if(c.y<.9+c.size*.5){
          c.y=.9+c.size*.5
          if(c.hit<0)c.hit=time
          c.vy=Math.abs(c.vy)*.26;c.vx*=.71;c.vz*=.71
        }
      }
    }
    let n=0,puffs=0
    for(const c of pieces){
      if(c.at>t)continue
      const u=Math.min(t-c.at,c.hit<0?4:c.hit-c.at+.2)
      m.makeRotationX(c.spin+u*8).scale(scale.set(c.size*1.7,c.size*.72,c.size)).setPosition(c.x,c.y,c.z)
      debris.setMatrixAt(n,m)
      debris.setColorAt(n++,color.setHex(c.size>.48?0x544f45:0x938d80))
      const age=t-c.hit
      if(c.hit>=0&&age<1.45&&c.size>.39){
        m.makeScale(3+age*8,age/1.45,c.size).setPosition(c.x+age,1+age*2,c.z)
        dust.setMatrixAt(puffs++,m)
      }
    }
    debris.count=n;dust.count=puffs
    debris.instanceMatrix.needsUpdate=dust.instanceMatrix.needsUpdate=true
    if(debris.instanceColor)debris.instanceColor.needsUpdate=true
  }
  return {draw,debris,dust}
}
