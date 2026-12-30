import * as T from 'three'
import {intro,origin,release,site} from './scene'

// One continuous, body-relative camera move. All distances are stage units.
export function flight(scene:T.Scene,aircraft:T.Group,payload:T.Group,camera:T.PerspectiveCamera){
  const paint=new T.MeshStandardMaterial({color:0x4a5052,metalness:.57,roughness:.46})
  const marking=new T.MeshStandardMaterial({color:0xc78b35})
  const cube=new T.BoxGeometry()
  function rail(x:number,y:number,z:number,w:number,h:number,d:number,mat=paint){
    const part=new T.Mesh(cube,mat)
    part.scale.set(w,h,d)
    part.position.set(x,y,z)
    aircraft.add(part)
    return part
  }
  const doors:T.Mesh[]=[]
  for(const side of [-1,1]){
    rail(0,-.86,side*.83,5,.19,.19)
    for(let i=-2;i<=2;i++){
      rail(i,-.91,side*.83,.09,.23,.24,marking)
      rail(i,-.67,side*.65,.14,.48,.16)
    }
    doors.push(rail(0,-1.22,side*1.08,4.94,.72,.075))
  }
  const noise=new T.Data3DTexture(new Uint8Array(64**3),64,64,64)
  let seed=1704
  for(let i=0;i<64**3;i++)noise.image.data![i]=(seed=seed*16807%2147483647)%256
  noise.format=T.RedFormat
  noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping
  noise.magFilter=noise.minFilter=T.LinearFilter
  noise.needsUpdate=true
  const uniforms={grain:{value:noise},pose:{value:camera.matrixWorld},age:{value:0},aspect:{value:1}}
  const clouds=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,depthTest:true,
    vertexShader:`varying vec2 screen;
      void main(){screen=position.xy;gl_Position=vec4(screen,.94,1.);}`,
    fragmentShader:`
      precision highp sampler3D;
      uniform sampler3D grain;
      uniform mat4 pose;
      uniform float age,aspect;
      varying vec2 screen;
      float density(vec3 p){
        vec3 q=p*vec3(.00052,.00072,.00052);
        return texture(grain,q).r*.54+texture(grain,q*2.18).r*.28+texture(grain,q*5.1).r*.13+texture(grain,q*12.).r*.05;
      }
      void main(){
        vec3 ray=normalize(mat3(pose)*vec3(screen.x*aspect*.414214,screen.y*.414214,-1.));
        vec3 eye=pose[3].xyz;
        float slope=min(-.001,ray.y);
        float entry=max(2.,(265.-eye.y)/slope);
        float end=min(580.,(153.-eye.y)/slope);
        if(end<=entry||ray.y>=0.)discard;
        const int count=${innerWidth<760?14:29};
        float ds=(end-entry)/float(count);
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        vec4 sum=vec4(0.);
        for(int i=0;i<count;i++){
          float d=entry+(float(i)+jitter)*ds;
          vec3 p=eye+ray*d;
          p.x-=age*5.;
          float h=clamp((p.y-153.)/112.,0.,1.);
          float f=density(p);
          float m=smoothstep(.455,.69,f-.32*pow(abs(h-.5)*2.,2.));
          float alpha=1.-exp(-m*ds*.058);
          float light=clamp(.26+.69*h+.96*(f-density(p+vec3(-6.,8.,3.))),0.,1.);
          vec3 c=mix(vec3(.16,.25,.39),vec3(1.18,1.21,1.27),light);
          sum+=vec4(c,1.)*alpha*(1.-sum.a);
          if(sum.a>.98)break;
        }
        gl_FragColor=vec4(sum.rgb/max(.001,sum.a),sum.a*smoothstep(.0,.14,-ray.y));
      }`
  }))
  clouds.frustumCulled=false
  clouds.renderOrder=8
  scene.add(clouds)
  const aim=new T.Vector3()
  return (t:number,active:boolean,reduced:boolean)=>{
    aircraft.visible=payload.visible=active&&t<0
    clouds.visible=false
    if(!payload.visible)return
    const elapsed=t+intro
    const u=Math.max(0,(elapsed-release)/(intro-release))
    const smooth=T.MathUtils.smoothstep
    const pitch=smooth(u,0,.58)
    const slide=elapsed-release
    const z=origin
    const altitude=390
    aircraft.position.set(-68+slide*25,altitude+1.62,z)
    doors.forEach((d,i)=>d.rotation.x=(i===0?1:-1)*smooth(elapsed,.42,release)*1.4)
    payload.position.set(slide<0?aircraft.position.x:-68*(1-u)**2,altitude*(1-u*u)+(site===0?17:1)*u*u,z)
    payload.rotation.z=Math.PI/2*(1-pitch)
    payload.rotation.y=.18*Math.sin(u*5)*pitch
    if(reduced)return
    const pan=smooth(elapsed,.1,release+.25)
    const drift=smooth(u,0,.42)
    const pull=smooth(u,.52,.99)
    const wide=camera.aspect<1?1.62:1
    const distance=(3.22+drift*1.25+pull*1.1)*wide
    camera.position.copy(payload.position)
    camera.position.x-=distance*(1-.77*pitch)
    camera.position.y+=distance*pitch-.22+.28*pan
    camera.position.z+=(1.24+.38*drift+.42*pull)*wide
    aim.copy(payload.position)
    aim.x+=1.35*(1-pitch)
    aim.y-=.05+pitch*2.35
    aim.z-=.29
    camera.lookAt(aim)
    camera.rotateZ(.024*Math.sin(elapsed*2.1)+.055*Math.sin(u*7)*drift)
    camera.updateMatrixWorld()
    clouds.visible=camera.position.y>153
    uniforms.age.value=elapsed
    uniforms.aspect.value=camera.aspect
  }
}
