import {origin} from './scene'
import * as T from 'three'

export const profiles=['標準','高負載','極限']
// Each sample renders the full scene with a different subpixel camera offset.
export function lens(renderer:T.WebGLRenderer){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const frame=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),
    type:hdr?T.HalfFloatType:T.UnsignedByteType,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const size=new T.Vector2(),center=new T.Vector3()
  const uniforms={clip:{value:new T.Vector2()},image:{value:frame.texture},depthMap:{value:frame.depthTexture},center:{value:center},aspect:{value:1},
    age:{value:-1},power:{value:0},quiet:{value:0},weight:{value:1}}
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,uniforms,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D image;
      uniform sampler2D depthMap;
      uniform vec2 clip;
      float distanceAt(vec2 p){
        float z=texture2D(depthMap,p).r;
        return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
      }
      uniform vec3 center;
      uniform float aspect,age,power,quiet,weight;
      void main(){
        float t=max(age,0.);
        float live=step(0.,age);
        vec2 dir=v-center.xy;
        float r=length(dir*vec2(aspect,1.));
        float ring=r-.91*t;
        float shock=exp(-ring*ring*115.)*live*(1.-quiet);
        vec2 uv=v-dir*shock*.083*cos(ring*27.);
        vec3 col=texture2D(image,uv).rgb;
        float depth=distanceAt(uv);
        if(age<0. && quiet<.5 && depth>10.){
          vec2 delta=uv-.5;
          float speed=smoothstep(-4.6,0.,age);
          vec2 streak=delta*dot(delta,delta)*speed*.023;
          for(int i=1;i<=5;i++)col+=texture2D(image,uv-streak*float(i)).rgb;
          col/=6.;
        }
        if(age<0. && quiet<.5){
          float mist=smoothstep(-2.35,-1.85,age)*(1.-smoothstep(-1.85,-1.18,age));
          col=mix(col,vec3(.79,.85,.9),mist*.36);
        }
        if(depth<690. && (age>=-1.2||depth<12.)){
          float occlusion=0.;
          vec2 ray=vec2(1./aspect,1.)*clamp(2.5/depth,.003,.038);
          for(int i=0;i<6;i++){
            float a=float(i)*2.4;
            vec2 offset=vec2(cos(a),sin(a))*ray*(.28+.18*float(i));
            float l=depth-distanceAt(uv-offset),h=depth-distanceAt(uv+offset);
            float cavity=smoothstep(.1,1.6,l+h);
            occlusion+=cavity*(1.-smoothstep(3.,14.,max(abs(l),abs(h))));
          }
          col*=1.-occlusion*.095;
        }
        vec3 haze=textureLod(image,uv,4.).rgb*.63+textureLod(image,uv,6.).rgb*.37;
        float smoke=smoothstep(1.8,7.,t)*power;
        float flare=live*exp(-t*6.4)*(1.-.93*quiet);
        col+=max(haze-vec3(.61),vec3(0.))*.31;
        col+=vec3(1.,.75,.42)*(flare*(.27+1.6*exp(-r*3.))+shock*.09);
        col=mix(col,vec3(dot(col,vec3(.2126,.7152,.0722))),smoke*.34);
        col*=mix(vec3(1.),vec3(1.04,.86,.72),smoke);
        float lum=dot(col,vec3(.2126,.7152,.0722));
        col=mix(vec3(lum),col,.78);
        col*=mix(vec3(.87,.98,1.08),vec3(1.09,1.02,.93),smoothstep(.04,.65,lum));
        col*=1.-.5*dot(v-.5,v-.5);
        col=1.06*col/(col+.79);
        col+=.008*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        gl_FragColor.a=weight;
      }`
  }))
  quad.frustumCulled=false
  const screen=new T.Scene(),cam=new T.OrthographicCamera()
  screen.add(quad)
  renderer.info.autoReset=false
  const offsets=[[[0,0]],[[-.25,.25],[.25,-.25]],[[-.375,-.125],[.125,-.375],[-.125,.375],[.375,.125]]]
  const limit=renderer.capabilities.maxTextureSize
  return (scene:T.Scene,camera:T.PerspectiveCamera,t:number,level:number,quiet:boolean,running:boolean,profile:number)=>{
    renderer.info.reset()
    renderer.getDrawingBufferSize(size)
    if(!running)profile=0
    const previewScale=!running&&innerWidth>=760?2.25:1
    const pixels=[Math.min(size.x*size.y*previewScale,3000000),2560*1440,3840*2160][profile]
    const scale=Math.min(limit/Math.max(size.x,size.y),Math.sqrt(pixels/(size.x*size.y)))
    const width=Math.max(1,Math.round(size.x*scale)),height=Math.max(1,Math.round(size.y*scale))
    frame.setSize(width,height)
    const pattern=offsets[profile]
    uniforms.clip.value.set(camera.near,camera.far)
    uniforms.age.value=running?t:-11
    uniforms.aspect.value=camera.aspect
    uniforms.power.value=.43+.19*level
    uniforms.quiet.value=Number(quiet)
    uniforms.weight.value=1/pattern.length
    renderer.autoClear=false
    renderer.setClearColor(0x000000,0)
    renderer.clear()
    for(const [x,y] of pattern){
      camera.projectionMatrix.elements[8]=2*x/width
      camera.projectionMatrix.elements[9]=2*y/height
      renderer.setRenderTarget(frame)
      renderer.clear()
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      center.set(0,7,origin).project(camera).multiplyScalar(.5).addScalar(.5)
      renderer.render(screen,cam)
    }
    camera.updateProjectionMatrix()
    renderer.autoClear=true
    return {width,height,samples:pattern.length,hdr}
  }
}
