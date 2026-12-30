import {origin} from './scene'
import * as T from 'three'

export function daylight(scene:T.Scene){
  const flash={value:0},haze={value:0}
  const elapsed={value:-1},strength={value:1}
  const horizon={value:scene.background}
  let seed=127
  const noise=new T.Data3DTexture(Uint8Array.from({length:64**3},()=>((seed=seed*16807%2147483647)%256)),64,64,64)
  noise.format=T.RedFormat
  noise.minFilter=noise.magFilter=T.LinearFilter
  noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping
  noise.needsUpdate=true
  const farView={value:0},source={value:0},clock={value:0}
  const dome=new T.Mesh(new T.SphereGeometry(1450,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{farView,source,flash,horizon,haze,elapsed,strength,clock,grain:{value:noise}},
    vertexShader:`varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      precision highp sampler3D;
      varying vec3 direction;
      uniform sampler3D grain;
      uniform vec3 horizon;
      uniform float farView,source,flash,haze,elapsed,strength,clock;
      float field(vec3 p){
        return texture(grain,p).r*.54+texture(grain,p*2.1).r*.25+
          texture(grain,p*4.4).r*.14+texture(grain,p*9.2).r*.07;
      }
      void main(){
        vec3 ray=normalize(direction);
        vec3 upper=mix(vec3(.025,.21,.58),vec3(.034,.029,.05),flash);
        vec3 sky=mix(horizon,mix(upper,vec3(.088,.064,.054),haze),smoothstep(.0,.32,ray.y));
        vec3 sun=normalize(vec3(-.6,.48,-.68));
        sky+=vec3(1.,.8,.55)*pow(max(dot(ray,sun),0.),25.)*.32*(1.-haze);
        if(ray.y>.009){
          vec4 sum=vec4(0.);
          const int steps=${innerWidth<760?12:26};
          for(int i=0;i<steps;i++){
            float h=(float(i)+.18+.64*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))/float(steps);
            vec3 p=cameraPosition+ray*((145.+h*92.-cameraPosition.y*.28)/sqrt(ray.y*ray.y+.016));
            float r=length(p.xz-vec2(0.,source));
            float wave=max(0.,elapsed-r*.0014);
            float gust=strength*smoothstep(0.,2.1,wave)*(1.-smoothstep(4.,11.,wave));
            p.xz*=1.-gust*.16;
            p.xz-=vec2(4.,1.7)*clock;
            p.y=h*140.+gust*21.*sin(r*.016-wave*2.);
            vec3 q=p*.000136;
            float f=field(q)+.065*(texture(grain,q*12.).r-.5);
            float density=smoothstep(.486,.68,f-.25*pow(abs(h-.46)*2.,2.)-.045*gust);
            float alpha=1.-exp(-density*7./float(steps));
            float light=clamp(.65+h*.64-density*.37+(f-field(q+sun*.005))*.95,0.,1.);
            vec3 c=mix(vec3(.22,.35,.54),vec3(1.,.97,.91),light);
            c=mix(c,vec3(.16,.127,.105)*light,haze);
            c=mix(c,vec3(1.,.48,.17)*(1.4-h),flash);
            sum+=vec4(c,1.)*alpha*(1.-sum.a);
          }
          sky+=smoothstep(.017,.122,ray.y)*(sum.rgb-sky*sum.a);
        }
        vec3 upperSky=mix(vec3(.53,.65,.74),vec3(.013,.046,.11),smoothstep(-.18,.22,ray.y));
        sky=mix(sky,upperSky,farView);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }))
  dome.renderOrder=20
  scene.add(dome)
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

  scene.add(vapor)
  return (camera:T.Camera,time:number,t:number,level:number,reduced:boolean,regional:number)=>{
    farView.value=regional
    vapor.position.z=origin
    dome.position.copy(camera.position)
    dome.scale.setScalar((camera as T.PerspectiveCamera).far/1600)
    source.value=origin
    elapsed.value=t
    haze.value=(1-regional)*T.MathUtils.smoothstep(t,1.2,6)*(.36+level*.2)
    strength.value=.46+level*.18
    flash.value=t<0?0:Math.exp(-t*.48)*(reduced?.23:1)
    vapor.visible=t>.45 && t<5.5
    if(vapor.visible){
      const r=(t-.4)*(26+level*9)
      vapor.position.y=(26+level*14)*(1-Math.exp(-t*.86))
      vapor.scale.set(r,r,1.4+t*.6)
      opacity.value=.68*T.MathUtils.smoothstep(t,.45,1.25)*(1-T.MathUtils.smoothstep(t,2,5.5))
    }
    clock.value=time
  }
}
