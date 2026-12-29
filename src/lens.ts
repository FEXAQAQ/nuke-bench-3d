import * as T from 'three'

// One scene pass and one composite. Use mip levels for broad glow without a blur chain.
export function lens(renderer:T.WebGLRenderer){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const frame=new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const size=new T.Vector2(),center=new T.Vector3()
  const uniforms={image:{value:frame.texture},center:{value:center},aspect:{value:1},
    age:{value:-1},power:{value:0},quiet:{value:0}}
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D image;
      uniform vec3 center;
      uniform float aspect,age,power,quiet;
      void main(){
        float t=max(age,0.);
        float live=step(0.,age);
        vec2 dir=v-center.xy;
        float r=length(dir*vec2(aspect,1.));
        float ring=r-.91*t;
        float shock=exp(-ring*ring*115.)*live*(1.-quiet);
        vec2 uv=v-dir*shock*.083*cos(ring*27.);
        vec3 col=texture2D(image,uv).rgb;
        vec3 haze=textureLod(image,uv,4.).rgb*.63+textureLod(image,uv,6.).rgb*.37;
        float smoke=smoothstep(1.8,7.,t)*power;
        float flare=live*exp(-t*6.4)*(1.-.93*quiet);
        col+=max(haze-vec3(.61),vec3(0.))*.31;
        col+=vec3(1.,.75,.42)*(flare*(.27+1.6*exp(-r*3.))+shock*.09);
        col=mix(col,vec3(dot(col,vec3(.2126,.7152,.0722))),smoke*.34);
        col*=mix(vec3(1.),vec3(1.04,.86,.72),smoke);
        col*=1.-.28*dot(v-.5,v-.5);
        vec3 excess=max(col-.76,0.);
        col=min(col,vec3(.76))+.24*excess/(.24+excess);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  quad.frustumCulled=false
  const screen=new T.Scene(),cam=new T.OrthographicCamera()
  screen.add(quad)
  renderer.info.autoReset=false
  return (scene:T.Scene,camera:T.PerspectiveCamera,t:number,level:number,quiet:boolean,running:boolean)=>{
    renderer.info.reset()
    if(!running){renderer.render(scene,camera);return}
    renderer.getDrawingBufferSize(size)
    const scale=Math.min(1,Math.sqrt(3000000/(size.x*size.y)))
    frame.setSize(Math.floor(size.x*scale),Math.floor(size.y*scale))
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    center.set(0,7,16).project(camera).multiplyScalar(.5).addScalar(.5)
    uniforms.age.value=t
    uniforms.aspect.value=camera.aspect
    uniforms.power.value=.43+.19*level
    uniforms.quiet.value=Number(quiet)
    renderer.render(screen,cam)
  }
}
