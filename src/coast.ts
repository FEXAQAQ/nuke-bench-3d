import {origin,radiusAt} from './scene'
import * as T from 'three'
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js'

const smooth=T.MathUtils.smoothstep
export const front=[35,48,62,78]
const noise=new ImprovedNoise()
// Continuous fault field shared by the mesh, props, foundations and near-field physics.
export function relief(x:number,z:number){
  // Two offset foothills on the north-west plain, with open coastal approaches.
  const ridge=(1-smooth(Math.hypot((x+355)/290,(z+484)/105),.13,1))*.56
    +(1-smooth(Math.hypot((x+584)/128,(z+326)/194),.12,1))*.34
  if(!ridge)return 0
  let height=62
  for(let i=0;i<5;i++){
    const freq=.009*2.07**i
    height+=noise.noise(x*freq,z*freq,8.73+i)*78*.49**i
  }
  return ridge*Math.max(5,height)
}
export function field(x:number,z:number,level:number){
  const r=radiusAt(x,z)
  const edge=1-smooth(r+3*Math.sin(.34*x)+2*Math.sin(z*.4),15,32+level*12)
  const fault=Math.sin(x*.23+z*.35)*Math.cos(z*.64-x*.13)
  const local=edge*((3.8+level*2.5)*(1+.43*fault)+1.3*Math.sin(x*2+z))
  const reach=level===3?1:1-smooth(r,60+level*120,145+level*180)
  const bend=x+.33*z+17*Math.sin(z*.033)+9*Math.sin(x*.065+z*.09)
  const shear=1-smooth(Math.abs(Math.sin(bend*.034)),.015,.24)
  const slip=.5+.5*Math.sin(z*.05-x*.026+fault*.18)
  const mountain=relief(x,z)
  const slide=mountain>0?Math.max(.04,.32+noise.noise(x*.016,z*.016,3.5)*.54+shear*.18):0
  const depth=local+reach*(.35+.22*level)*(.24+.62*slip+shear*(1.7+3*slip)+mountain*slide)
  return {depth,start:Math.min(r/front[level],4.2+Math.max(0,r-front[level]*4.2)*.006)}
}
export function shoreDrop(x:number,z:number,t:number,level:number){
  if(t<=0)return 0
  const {depth,start}=field(x,z,level)
  return depth*smooth(t-start,0,1.1)
}

export function coast(scene:T.Scene){
  const mobile=innerWidth<760
  const nx=mobile?126:560,nz=mobile?72:310
  const grid=new T.PlaneGeometry(2,2,nx,nz).rotateX(-Math.PI/2)
  const vertices=grid.attributes.position
  const base=new Float32Array(vertices.count),depth=base.slice(),start=base.slice()
  const damage=new T.BufferAttribute(base.slice(),1)
  grid.setAttribute('damage',damage)
  for(let i=0;i<vertices.count;i++){
    const u=vertices.getX(i),v=(1-vertices.getZ(i))*.5
    const x=285*u+445*u**3,z=5-162*v-460*v*v
    const rim=Math.max(Math.abs(x)-490,-z-374)
    const dune=smooth(rim,18,90)*(1-smooth(rim,106,189))*Math.max(0,noise.noise(x*.024,z*.016,4.2))*.8
    const y=1+dune+.39*(1-smooth(Math.max(Math.abs(x)-76,-z-55),0,8))+relief(x,z)
      -Math.max(0,z+1.2)*.84-smooth(rim,208,230)*8
    base[i]=y
    vertices.setXYZ(i,x,y,z)
  }
  grid.computeBoundingSphere()
  const material=new T.MeshStandardMaterial({flatShading:true,side:T.DoubleSide})
  material.onBeforeCompile=s=>{
    s.vertexShader='attribute float damage; varying float loss; varying vec3 ground;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ground=position;loss=damage;')
    s.fragmentShader=`
      varying float loss; varying vec3 ground;
      float grit(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float stone(vec2 p){
        vec2 a=floor(p),f=smoothstep(0.,1.,fract(p));
        return mix(mix(grit(a),grit(a+vec2(1,0)),f.x),mix(grit(a+vec2(0,1)),grit(a+1.),f.x),f.y);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float x=ground.x,z=ground.z;
      vec2 p=ground.xz;
      float grain=stone(p*.46)*.53+stone(p*1.86)*.3+stone(p*6.)*.17;
      float slope=length(vec2(dFdx(ground.y),dFdy(ground.y)))/max(.001,length(fwidth(p)));
      vec3 c=mix(vec3(.037,.059,.039),vec3(.22,.19,.145),smoothstep(.22,.86,slope+grain*.38));
      if(abs(x)<493. && z>-375.){
        bool nearZone=abs(x)<81. && z>-60.;
        float a=nearZone?abs(mod(x+4.5,9.)-4.5):abs(mod(x,12.)-6.);
        float b=nearZone?abs(mod(z+12.,9.)-4.5):abs(mod(z+12.,13.)-6.5);
        c=z>-2.5?vec3(.43,.35,.25):vec3(.15,.143,.128);
        if(abs(z+5.)<2. || (z<-6. && min(a,b)<1.08))c=vec3(.044,.049,.052);
        if((abs(z+5.)<.07 && mod(x,4.)<2.) || (z<-7. && a<.05 && mod(z,3.)<1.5))c=vec3(.6,.57,.48);
      }
      float verge=smoothstep(0.,14.,max(abs(x)-490.,-z-375.));
      float grass=stone(p*.049)*.68+stone(p*.19)*.32;
      c=mix(c,mix(vec3(.019,.046,.021),vec3(.17,.175,.082),grass),verge*(1.-smoothstep(.16,.48,slope)));
      float split=abs(sin(x*.78+z*.54+grain*4.));
      float scar=smoothstep(.55,2.6,loss+grain*.55);
      vec3 soil=mix(vec3(.012,.009,.007),vec3(.14,.095,.068),smoothstep(.02,.44,split));
      float mineral=stone(p*.055+grain*.25)*.45+stone(p*.16)*.25+grain*.3;
      vec3 rock=mix(vec3(.033,.032,.03),vec3(.24,.183,.128),smoothstep(.22,.84,mineral));
      soil=mix(soil,rock,smoothstep(0.,9.,max(abs(x)-490.,-z-374.)));
      diffuseColor.rgb=mix(c,soil,scar)*(.34+grain*1.28);
    `)
  }
  const mesh=new T.Mesh(grid,material)
  mesh.receiveShadow=true
  scene.add(mesh)
  let last=-2,prepared=-1,source=NaN
  return (t:number,level:number)=>{
    const frame=t<0?-1:Math.min(300,Math.floor(t*30))
    if(source!==origin){source=origin;prepared=-1}
    if(frame===last && prepared===level)return
    const rebuild=prepared!==level
    prepared=level
    last=frame
    for(let i=0;i<vertices.count;i++){
      if(rebuild){
        const f=field(vertices.getX(i),vertices.getZ(i),level)
        start[i]=f.start
        depth[i]=f.depth
      }
      const drop=depth[i]*smooth(t-start[i],0,1.1)
      damage.setX(i,drop)
      vertices.setY(i,base[i]-drop)
    }
    vertices.needsUpdate=damage.needsUpdate=true
  }
}
