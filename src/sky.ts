import * as T from 'three'

export function daylight(scene:T.Scene){
  const flash={value:0},haze={value:0}
  const elapsed={value:-1},strength={value:1}
  const horizon={value:scene.background}
  const dome=new T.Mesh(new T.SphereGeometry(1450,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{flash,horizon,haze},
    vertexShader:`
      varying float altitude;
      void main(){
        altitude=normalize(position).y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float altitude;
      uniform vec3 horizon;
      uniform float flash,haze;
      void main(){
        vec3 upper=mix(vec3(.028,.31,.75),vec3(.026,.033,.08),flash);
        vec3 sky=mix(horizon,mix(upper,vec3(.079,.062,.058),haze),smoothstep(-.03,.34,altitude));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }))
  dome.renderOrder=-10
  scene.add(dome)

  // Separate seed keeps the benchmark's city and explosion layout unchanged.
  let seed=1241
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const clouds=new T.InstancedMesh(new T.IcosahedronGeometry(1,innerWidth<760?0:1),new T.ShaderMaterial({
    uniforms:{flash,elapsed,strength,haze},
    vertexShader:`
      uniform float elapsed,strength;
      varying float light;
      varying float depth;
      void main(){
        vec3 center=instanceMatrix[3].xyz;
        vec3 offset=mat3(instanceMatrix)*position;
        vec2 dir=normalize(center.xz);
        float delay=(length(center.xz)-480.)*.004;
        float t=max(0.,elapsed-delay);
        float push=strength*smoothstep(0.,1.8,t)*(1.-smoothstep(3.,12.,t));
        float ripple=sin(t*3.+center.x*.044+center.z*.025)*push;
        center.xz+=dir*(push*175.+ripple*36.);
        center.y+=push*48.+ripple*27.;
        offset.xz*=1.+push*.65;
        offset.y*=1.-push*.63;
        offset.xz+=dir*offset.y*push;
        vec4 p=modelViewMatrix*vec4(center+offset,1.);
        depth=-p.z;
        light=clamp(position.y*.52+.48-position.x*.13,0.,1.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float light;
      varying float depth;
      uniform float flash,haze;
      void main(){
        vec3 c=mix(vec3(.49,.71,.88),vec3(1.,.99,.94),smoothstep(.02,.74,light));
        c=mix(c,vec3(.54,.8,.96),.47*smoothstep(640.,1200.,depth));
        c=mix(c,mix(vec3(1.,.5,.23),vec3(.19,.18,.24),light),flash);
        gl_FragColor=vec4(mix(c,vec3(.115,.086,.08),haze),1.);
        #include <colorspace_fragment>
      }`
  }),192)
  const puff=new T.Object3D()
  let i=0
  for(let layer=0;layer<2;layer++){
    for(let j=0;j<12;j++){
      const angle=(j+layer*.33+rand()*.15)*Math.PI*2/12
      const radius=635+layer*225+rand()*60
      const base=109+rand()*45+layer*3
      const width=49+rand()*49
      for(let k=0;k<8;k++){
        const u=(k-3.5)/3.5
        const h=(1-u*u)*width*(.11+rand()*.24)+6
        const offset=u*width
        puff.position.set(Math.sin(angle)*radius+Math.cos(angle)*offset,
          base+h*.63,Math.cos(angle)*radius-Math.sin(angle)*offset+rand()*20)
        puff.scale.set(width*(.24+rand()*.18),h,width*.32)
        puff.rotation.set(rand()*.24,angle,rand()*.32-.16)
        puff.updateMatrix()
        clouds.setMatrixAt(i++,puff.matrix)
      }
    }
  }
  scene.add(clouds)
  // A tapered, translucent sheet avoids seams between overlapping puffs.
  const opacity={value:0}
  const vapor=new T.Mesh(new T.RingGeometry(.82,1.17,160,5),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{opacity,elapsed},
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xy;
        vec3 v=position;
        v.z=1.-abs(length(p)-1.)*5.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform float opacity,elapsed;
      void main(){
        float a=atan(p.y,p.x);
        float w=sin(13.*a+elapsed)+.55*sin(31.*a-elapsed)+.4*sin(67.*a);
        float d=length(p)-1.+.012*w;
        float mist=exp(-d*d*460.)*(.75+.18*w);
        gl_FragColor=vec4(.89,.97,1.,opacity*mist);
      }`
  }))
  vapor.rotation.x=-Math.PI/2
  vapor.position.z=16
  scene.add(vapor)
  return (camera:T.Camera,time:number,t:number,level:number,reduced:boolean)=>{
    dome.position.copy(camera.position)
    elapsed.value=t
    haze.value=T.MathUtils.smoothstep(t,1.2,6)*(.36+level*.2)
    strength.value=.46+level*.18
    flash.value=t<0?0:Math.exp(-t*.48)*(reduced?.23:1)
    vapor.visible=t>.45 && t<5.5
    if(vapor.visible){
      const r=(t-.4)*(26+level*9)
      vapor.position.y=(26+level*14)*(1-Math.exp(-t*.86))
      vapor.scale.set(r,r,1.4+t*.6)
      opacity.value=.68*T.MathUtils.smoothstep(t,.45,1.25)*(1-T.MathUtils.smoothstep(t,2,5.5))
    }
    // Partial parallax keeps nearby clouds clear of orbit and flyover paths.
    clouds.position.set(camera.position.x*.66+50*Math.sin(time*.021),0,camera.position.z*.66)
  }
}
