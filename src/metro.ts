import {ruins,crossings} from './ruins'
import * as T from 'three'
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js'

// The detailed waterfront occupies the centre of a much larger coastal plain.
// Distant boxes represent groups of buildings, not individual rigid bodies.
export function metropolis(scene:T.Scene){
  const district=new T.Group()
  scene.add(district)
  const mobile=innerWidth<760
  let seed=24601
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  const land=new T.PlaneGeometry(6800,3400,170,85).rotateX(-Math.PI/2).translate(0,0,-1700)
  const vertices=land.attributes.position
  const noise=new ImprovedNoise()
  const shore=(x:number)=>T.MathUtils.smoothstep(Math.abs(x),650,1450)*
    (490*noise.noise(x*.0016,4.2,7.4)+120*noise.noise(x*.007,3.7,4.2))
  const river=(z:number)=>-1520+Math.sin(z*.0034)*178+Math.cos(z*.005)*94
  function altitude(x:number,z:number){
    const rim=Math.max(Math.abs(x)-690,-z-600)
    const edge=Math.max(Math.abs(x),-z)+260*noise.noise(.002*x,.002*z,9.31)
    const ridge=noise.noise(x*.0013,z*.0015,2.3)+.49*noise.noise(x*.004,z*.004,4.1)+.19*noise.noise(x*.011,z*.011,7.3)
    const approach=crossings.some(q=>Math.abs(q-z)<60&&Math.abs(x-river(q))<225)
    const hills=approach?0:Math.max(0,ridge-.25+T.MathUtils.smoothstep(edge,2470,3300)*.52)
    const valley=T.MathUtils.smoothstep(Math.abs(x-river(z)),42,136)
    return -4+T.MathUtils.smoothstep(rim,-105,45)*(5.2+hills*345)*valley*(1-T.MathUtils.smoothstep(edge,3050,3420))
  }
  const colors=new Float32Array(vertices.count*3)
  const tint=new T.Color()
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i)
    const h=altitude(x,z)
    vertices.setXYZ(i,x,h,z+shore(x)*Math.exp(z/650))
    tint.setHex(h>4?0x445443:0x645e57).multiplyScalar(.76+.33*random()).toArray(colors,i*3)
  }
  land.setAttribute('color',new T.BufferAttribute(colors,3))
  land.computeVertexNormals()
  const terrain=new T.Mesh(land,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  district.add(terrain)
  const step=mobile?80:34
  const blocks=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),Math.ceil(6800/step)*Math.ceil(3400/step))
  const transform=new T.Matrix4()
  let count=0
  for(let x=-3400+step/2;x<3400;x+=step)for(let z=-step/2;z>-3400;z-=step){
    const h=altitude(x,z)
    if(crossings.some(q=>Math.abs(q-z)<step*.5+12&&Math.abs(x-river(q))<215))continue
    if(h<.5||h>3||random()<.17||Math.abs(x-river(z))<115)continue
    const height=4+random()**3*(11+Math.max(0,Math.cos(x*.008)*Math.sin(z*.009))*54)
    transform.makeScale(step*(.35+random()*.44),height,step*(.4+random()*.44))
    transform.setPosition(x,height/2,z+shore(x)*Math.exp(z/650))
    blocks.setMatrixAt(count,transform)
    blocks.setColorAt(count++,tint.setHex(0x869098).multiplyScalar(.45+.72*random()))
  }
  blocks.count=count
  district.add(blocks)
  const sea=new T.Mesh(new T.PlaneGeometry(420000,420000).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    vertexShader:`varying vec3 point;
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`varying vec3 point; uniform float clock;
      float hash(vec2 p){return fract(sin(dot(p,vec2(13.17,47.61)))*16738.251);}
      float terrain(vec2 p){
        vec2 a=floor(p),b=smoothstep(0.,1.,fract(p));
        return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);
      }
      void main(){
        vec2 p=point.xz*.00019;
        float f=terrain(p)*.51+terrain(p*3.2)*.27+terrain(p*11.)*.14+terrain(p*39.)*.08;
        float coast=p.y+.29-(f-.5)*2.6;
        vec3 water=mix(vec3(.012,.048,.092),vec3(.04,.19,.21),exp(-abs(coast)*2.));
        vec3 land=mix(vec3(.02,.047,.033),vec3(.29,.224,.16),smoothstep(.31,.83,f));
        vec3 c=mix(land,water,smoothstep(-.009,.009,coast));
        float d=length(cameraPosition-point);
        if(d<3600.){
          vec2 q=point.xz*vec2(.21,.74);
          float chop=terrain(q+clock*.9)*.65+terrain(q*2.4-clock)*.35;
          float glint=smoothstep(.66,.85,chop);
          vec3 channel=vec3(.015,.063,.076)*(.6+chop)+vec3(.21,.26,.27)*glint;
          c=mix(channel,c,smoothstep(600.,3500.,d));
        }
        float haze=smoothstep(.3,1.,d/max(9000.,cameraPosition.y*6.2));
        gl_FragColor=vec4(mix(c,vec3(.51,.63,.73),haze),1.);
      }`
  }))
  sea.position.y=-2.5
  district.add(sea)
  const animate=ruins(district,terrain,blocks,river)
  return (distance:number,t:number,id:number,tier:number,force:boolean,time:number)=>{
    sea.material.uniforms.clock.value=time
    district.visible=force||distance>600
    sea.visible=force||distance>830
    if(district.visible)return animate(t,id,tier,time)
  }
}
