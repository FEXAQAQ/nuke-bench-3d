import {fractures} from './fractures'
import * as T from 'three'
import {cue} from './sequence'
import {origin} from './scene'
import {collapseDust} from './dust'

export const crossings=[-920,-1680,-2360]
export function ruins(group:T.Group,terrain:T.Mesh<T.PlaneGeometry,T.MeshLambertMaterial>,
  blocks:T.InstancedMesh<T.BoxGeometry,T.MeshLambertMaterial>,river:(z:number)=>number){
  const elapsed={value:-1},clock={value:0}
  const lots=new T.InstancedBufferAttribute(new Float32Array(blocks.count*4),4)
  blocks.geometry.setAttribute('schedule',lots)
  const detail=fractures(group,blocks,lots)
  const ground=terrain.geometry.attributes.position
  const soil=new T.BufferAttribute(new Float32Array(ground.count*4),4)
  terrain.geometry.setAttribute('schedule',soil)
  // Static schedules keep the regional animation down to one uniform per frame.
  for(const mesh of [terrain,blocks]){
    const land=mesh===terrain
    mesh.material.customProgramCacheKey=()=>land?'roads':'facades'
    mesh.material.onBeforeCompile=s=>{
      s.uniforms.elapsed=elapsed
      s.uniforms.clock=clock
      const vars=`varying vec3 surfacePoint;
        varying vec3 state;
        uniform float elapsed,clock;
      `
      s.vertexShader=vars+'attribute vec4 schedule;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float age=elapsed-schedule.x;
        float strength=schedule.y;
        float key=schedule.z;
        float fall=smoothstep(.18,1.48,age)*smoothstep(.24,.86,strength);
        state=vec3(strength*smoothstep(0.,.45,age),fall,key);
        `+(land?`
        surfacePoint=position;
        transformed.y-=fall*(position.y>4.?position.y*.34:key*1.35);
        `:`
        surfacePoint=position+.5;
        float top=surfacePoint.y;
        transformed.y-=top*fall*(.71+.26*key+.09*position.x);
        transformed.xz+=fall*top*vec2(key-.5,sin(key*71.)*.32);
        transformed.x+=.05*sin(age*18.)*top*state.x*(1.-smoothstep(.3,1.,age));
        transformed.y-=fall*.75/instanceMatrix[1].y;
        if(schedule.w>.5)transformed=vec3(0.);
        `))
      s.fragmentShader=vars+`
        float speck(vec2 p){
          vec3 q=fract(p.xyx*.1031);
          q+=dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
      `+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float charred=state.x;
        `+(land?`
        vec2 p=surfacePoint.xz;
        float grain=.43*speck(floor(p*.32))+.57*speck(floor(p*2.1));
        float fault=sin(p.x*.046+p.y*.059)+.44*sin(p.y*.16)+grain*.13;
        vec2 street=p-vec2(11.*sin(p.y*.008),0.)+state.y*sign(fault)*vec2(4.,-6.);
        vec2 lanes=abs(fract(.5+street/102.)-.5)*102.;
        vec2 alley=abs(fract(.5+street/17.)-.5)*17.;
        float flatland=1.-smoothstep(2.,6.,surfacePoint.y);
        float gap=min(min(lanes.x,lanes.y)-1.25,min(alley.x,alley.y));
        float road=(1.-smoothstep(1.03,1.17,gap))*flatland;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.033,.039,.045),road);
        float line=(1.-smoothstep(.05,.105,min(lanes.x,lanes.y)))*step(.48,fract((p.x+p.y)*.32));
        float crossing=(1.-smoothstep(.35,.5,abs(max(lanes.x,lanes.y)-3.1)))*step(.54,fract(min(lanes.x,lanes.y)*2.));
        float kerb=(1.-smoothstep(.06,.17,abs(gap-1.34)))*flatland;
        diffuseColor.rgb+=vec3(.29,.23,.15)*line*road+.18*crossing*road+.064*kerb;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.047,.085,.043),.56*(1.-road)*smoothstep(.58,.78,speck(floor(street/102.))));
        diffuseColor.rgb*=.79+.29*speck(floor(p*3.));
        diffuseColor.rgb*=1.-charred*(.42+.37*grain+.18*(1.-smoothstep(.0,.16,abs(fault))));
        diffuseColor.rgb+=charred*vec3(.032,.011,.003)*grain;
        `:`
        float key=state.z;
        vec2 tile=vec2(surfacePoint.x+surfacePoint.z,surfacePoint.y)*vec2(9.,14.);
        float pane=speck(floor(tile)+key);
        float gaps=step(.28,fract(tile.x))*step(.36,fract(tile.y));
        float wall=step(.001,surfacePoint.y)*step(surfacePoint.y,.999);
        diffuseColor.rgb*=1.-wall*gaps*(.24+.54*step(pane,charred));
        diffuseColor.rgb*=1.-charred*(.53+.34*key);
        float heat=speck(floor(tile*2.)+floor(clock*6.)*.013);
        float fire=smoothstep(.963,.993,key)*smoothstep(.56,.81,charred)*smoothstep(.46,.9,heat);
        fire*=wall*.84+.16+smoothstep(.83,.97,heat);
        diffuseColor.rgb+=vec3(2.9,.44,.042)*fire*(.8+.2*sin(clock*15.+key*100.));
        `))
    }
  }
  const span=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),crossings.length*17*5)
  span.frustumCulled=false
  group.add(span)
  const capacity=Math.ceil(blocks.count/6)
  const smoke=collapseDust(capacity,true),dust=collapseDust(capacity)
  group.add(smoke,dust)
  const m=new T.Matrix4(),obj=new T.Object3D(),color=new T.Color()
  let last='',previous=-99,total=0,broken=0
  const plumes:{x:number,z:number,key:number,start:number}[]=[]
  return (t:number,id:number,tier:number,time:number,camera:T.Camera,target:T.Vector3)=>{
    clock.value=time
    const signature=id+'/'+origin
    const changed=last!==signature
    if(changed){
      previous=-99
      last=signature
      total=broken=0
      plumes.length=0
      for(let i=0;i<blocks.count;i++){
        blocks.getMatrixAt(i,m)
        const x=m.elements[12],z=m.elements[14],key=(i*.61803399)%1
        const {start,loss}=cue(x,z,key,id,tier)
        lots.setXYZ(i,start,loss,key)
        if(loss>0)total++
        if(loss>=.76)broken++
        if(loss>.56&&(key>.975||i%24===0))plumes.push({x,z,start,key})
      }
      for(let i=0;i<ground.count;i++){
        const key=(i*.754877)%1
        const {start,loss}=cue(ground.getX(i),ground.getZ(i),.5,id,tier)
        soil.setXYZ(i,start,loss,key)
      }
      soil.needsUpdate=lots.needsUpdate=true
    }
    detail(camera,target,t,changed)
    const frame=t<0?-1:t===10?Math.floor((time+11)*24):Math.floor(t*30)
    if(frame===previous)return {total,broken}
    previous=frame
    elapsed.value=t
    let n=0,a=0,b=0
    for(const {x,z,start,key} of plumes){
      const age=t-start
      if(age<=0)continue
      if(age<4){
        m.makeScale((95+key*112)*Math.min(1,age),age/4,key).setPosition(x+age*7,12+age*12,z)
        dust.setMatrixAt(a++,m)
      }
      if(key>.975){
        const u=Math.min(6,age)*(.48+key*13%1)+Math.min(age,.35)*Math.sin(time+key*81)*.4
        m.makeScale(44+Math.min(153,u*21),Math.min(.36,u*.11),key*37%1).setPosition(x+u*6,10+u*10,z)
        smoke.setMatrixAt(b++,m)
      }
    }
    dust.count=a
    smoke.count=b
    dust.instanceMatrix.needsUpdate=smoke.instanceMatrix.needsUpdate=true
    for(const z of crossings)for(let j=-8;j<=8;j++){
      const x=river(z)+j*20,key=.5+.5*Math.sin(x*.7)
      const hit=cue(x,z,key,id,tier)
      const f=T.MathUtils.smoothstep(t-hit.start,0,1.3)*T.MathUtils.smoothstep(hit.loss,.24,.74)
      const arch=1-(j/8)**2
      const y=3+arch*14-f*arch*(11+14*key)
      obj.rotation.set(f*arch*(key-.5),.08*f*arch,-j*.022+f*arch*Math.sin(j*5)*.88)
      function piece(dx:number,dy:number,dz:number,w:number,h:number,d:number,hex:number){
        obj.position.set(dx,dy,dz).applyQuaternion(obj.quaternion)
        obj.position.x+=x
        obj.position.y+=y
        obj.position.z+=z
        obj.scale.set(w,h,d)
        obj.updateMatrix()
        span.setMatrixAt(n,obj.matrix)
        span.setColorAt(n++,color.setHex(hex).multiplyScalar(1-.64*f))
      }
      piece(0,0,0,20,2.4,21,0x505359)
      piece(0,1.23,0,19,.1,.48,0xf2cb87)
      for(const side of [-10,10])piece(0,1.8,side,20,1.4,.7,0xc2bcb0)
      if(j%2===0)piece(0,-13,0,4,24,15,0x878481)
    }
    span.count=n
    span.instanceMatrix.needsUpdate=span.instanceColor!.needsUpdate=true
    return {total,broken}
  }
}
