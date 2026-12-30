import * as T from 'three'

// Three independent, Cycles-rendered density fields. Rotate each billow in
// camera space and thin its opacity over the lifetime of the collapse.
export function collapseDust(capacity:number,soot=false){
  const loader=new T.TextureLoader()
  const maps=[0,1,2].map(i=>{
    const map=loader.load('./dust-'+i+'.png')
    map.colorSpace=T.SRGBColorSpace
    return {value:map}
  })
  const mat=new T.ShaderMaterial({
    uniforms:{a:maps[0],b:maps[1],c:maps[2]},
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      varying vec3 info;
      void main(){
        float key=instanceMatrix[2].z;
        float life=instanceMatrix[1].y;
        float size=instanceMatrix[0].x;
        float angle=key*21.+life*(key-.5)*2.;
        vec2 q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*position.xy;
        vec4 p=modelViewMatrix*instanceMatrix[3];
        p.xy+=q*vec2(size,size*.79);
        gl_Position=projectionMatrix*p;
        coord=uv;
        info=vec3(life,key,-p.z);
      }`,
    fragmentShader:`
      uniform sampler2D a,b,c;
      varying vec2 coord;
      varying vec3 info;
      void main(){
        vec4 cloud=info.y<.33?texture2D(a,coord):(info.y<.67?texture2D(b,coord):texture2D(c,coord));
        float fade=smoothstep(0.,.09,info.x)*(1.-smoothstep(.25,1.,info.x));
        float alpha=cloud.a*fade*(.68-.31*smoothstep(80.,460.,info.z));
        vec3 tint=mix(vec3(.28,.235,.19),vec3(.45,.41,.38),info.x);
        vec3 color=cloud.rgb*tint+vec3(.043,.039,.036);
        gl_FragColor=vec4(color*${soot?'.26':'1.'},alpha);
      }`
  })
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,capacity)
  mesh.frustumCulled=false
  mesh.renderOrder=-2
  return mesh
}
