import * as T from 'three'

export function daylight(scene:T.Scene){
  const flash={value:0}
  const horizon={value:scene.background}
  const dome=new T.Mesh(new T.SphereGeometry(1450,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{flash,horizon},
    vertexShader:`
      varying float altitude;
      void main(){
        altitude=normalize(position).y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying float altitude;
      uniform vec3 horizon;
      uniform float flash;
      void main(){
        vec3 upper=mix(vec3(.028,.31,.75),vec3(.026,.033,.08),flash);
        vec3 sky=mix(horizon,upper,smoothstep(-.03,.34,altitude));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }))
  dome.renderOrder=-10
  scene.add(dome)

  // Separate seed keeps the benchmark's city and explosion layout unchanged.
  let seed=1241
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const clouds=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.ShaderMaterial({
    uniforms:{flash},
    vertexShader:`
      varying float light;
      varying float depth;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        depth=-p.z;
        light=position.y*.52+.48-position.x*.13;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float light;
      varying float depth;
      uniform float flash;
      void main(){
        vec3 c=mix(vec3(.49,.71,.88),vec3(1.,.99,.94),smoothstep(.02,.74,light));
        c=mix(c,vec3(.54,.8,.96),.47*smoothstep(640.,1200.,depth));
        c=mix(c,mix(vec3(1.,.5,.23),vec3(.19,.18,.24),light),flash);
        gl_FragColor=vec4(c,1.);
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
  return (camera:T.Camera,time:number,impact:number)=>{
    dome.position.copy(camera.position)
    flash.value=impact
    // Partial parallax keeps nearby clouds clear of orbit and flyover paths.
    clouds.position.set(camera.position.x*.66+50*Math.sin(time*.021),0,camera.position.z*.66)
  }
}
