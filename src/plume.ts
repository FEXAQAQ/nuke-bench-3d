import {origin} from './scene'
import * as T from 'three'

// Integrate a rotating cap and a turbulent stem in one bounded volume.
export function plume(root:T.Group,random:()=>number){
  const noise=new T.Data3DTexture(Uint8Array.from({length:64**3},()=>random()*256),64,64,64)
  noise.format=T.RedFormat
  noise.minFilter=noise.magFilter=T.LinearFilter
  noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping
  noise.needsUpdate=true
  const uniforms={source:{value:0},grain:{value:noise},age:{value:0},head:{value:0},width:{value:0},
    bounds:{value:new T.Vector3()},eye:{value:new T.Vector3()}}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:true,side:T.BackSide,uniforms,
    vertexShader:`uniform float source; varying vec3 exitPoint;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        exitPoint=p.xyz-vec3(0.,0.,source);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      precision highp sampler3D;
      uniform sampler3D grain;
      uniform mat4 projectionMatrix;
      uniform vec3 bounds,eye;
      uniform float source,age,head,width;
      varying vec3 exitPoint;
      float field(vec3 p){
        return dot(vec3(texture(grain,p).r,texture(grain,p*2.15).r,texture(grain,p*4.6).r),vec3(.57,.29,.14));
      }
      void main(){
        vec3 rd=normalize(exitPoint-eye);
        vec3 a=(vec3(-bounds.x,0.,-bounds.z)-eye)/rd;
        vec3 b=(bounds-eye)/rd;
        vec3 entry=min(a,b);
        float start=max(max(entry.x,entry.y),max(0.,entry.z));
        float end=length(exitPoint-eye);
        const int steps=${innerWidth<760?32:68};
        float stepSize=(end-start)/float(steps);
        if(stepSize<=0.)discard;
        float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        float dist=start+(.4+.2*jitter)*stepSize;
        float first=end;
        vec4 sum=vec4(0.);
        for(int i=0;i<steps;i++){
          vec3 p=eye+rd*dist;
          vec3 q=(p-vec3(0.,head,0.))/width;
          float r=length(q.xz);
          float cap=1.-length(q*vec3(1.,1.64,1.));
          float stem=mix(.23,.084,smoothstep(120.,740.,width))+.12*pow(1.-min(1.,p.y/head),3.)-r;
          float shape=max(cap,min(stem,-q.y));
          if(shape>-.31){
            float roll=atan(q.y,r-.61);
            vec3 uv=q*8.6+vec3(0.,-age*1.2,0.);
            uv+=vec3(q.x*cos(roll),sin(roll),q.z*cos(roll))*smoothstep(-.85,-.1,q.y)*1.55;
            float f=field(uv/64.)+.15*(texture(grain,uv*.117).r-.5);
            float density=smoothstep(-.06,.22,shape+(f-.5)*.81);
            density*=smoothstep(-.12,.35,1.-r)*mix(1.,.75+.25*smoothstep(.0,.12,p.y/head),smoothstep(120.,740.,width));
            float alpha=1.-exp(-density*stepSize*14./width);
            if(alpha>.025)first=min(first,dist);
            float heat=1.14-age*.17+(f-.5)*2.14-.41*q.y-.36*r+.16*shape;
            heat-=max(0.,-q.y-.25)*.81;
            vec3 ash=mix(vec3(.018,.013,.019),vec3(.21,.19,.17),
              clamp(.43+.39*q.y-.24*q.x+.76*(f-.5),.0,1.));
            float cold=smoothstep(160.,1300.,width);
            float sunlit=clamp(.49+.57*q.y-.28*q.x+(f-field(uv/64.+vec3(-.013,.014,.004)))*1.9,0.,1.);
            ash=mix(ash,mix(vec3(.052,.063,.087),vec3(.86,.8,.72),sunlit),cold);
            heat-=cold*.9;
            vec3 c=mix(ash,vec3(1.1,.064,.005),smoothstep(.05,.49,heat));
            c=mix(c,vec3(2.7,.64,.018),smoothstep(.46,.94,heat));
            c=mix(c,vec3(4.,2.8,1.18),smoothstep(.87,1.38,heat));
            sum+=vec4(c,1.)*alpha*(1.-sum.a);
            if(sum.a>.985)break;
          }
          dist+=stepSize;
        }
        if(sum.a<.025)discard;
        vec4 clip=projectionMatrix*viewMatrix*vec4(eye+rd*first+vec3(0.,0.,source),1.);
        gl_FragDepth=.5+.5*clip.z/clip.w;
        gl_FragColor=vec4(sum.rgb/sum.a,sum.a);
      }`
  })
  const volume=new T.Mesh(new T.BoxGeometry(2,1,2).translate(0,.5,0),mat)
  volume.renderOrder=-3
  root.add(volume)
  return (t:number,camera:T.Camera,top:number,radius:number)=>{
    volume.visible=t>0
    uniforms.age.value=t
    uniforms.head.value=Math.max(top,.01)
    uniforms.width.value=Math.max(radius,.01)
    uniforms.eye.value.copy(camera.position)
    uniforms.source.value=origin
    uniforms.eye.value.z-=origin
    volume.scale.set(1.36*radius,top+radius,1.36*radius)
    uniforms.bounds.value.copy(volume.scale)
  }
}
