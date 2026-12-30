import * as T from 'three'

// Local coordinates stay attached when a storey tumbles.
export function masonry(broken=false){
  const mat=new T.MeshStandardMaterial({roughness:.74})
  mat.customProgramCacheKey=()=>broken?'fractured-masonry':'masonry'
  mat.onBeforeCompile=s=>{
    const vars='varying vec3 surface,dimensions,face;\n'
    s.vertexShader=vars+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      dimensions=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      surface=(position+.5)*dimensions;
      face=normal;
      ${broken?`float chip=fract(sin(dot(position,vec3(33.41,87.17,31.72)))*4873.93);
      transformed*=1.-chip*chip*vec3(.31,.61,.28);`:''}
    `)
    s.fragmentShader=vars+`
      float fleck(vec2 p){
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      ${broken?'diffuseColor.rgb*=.38+.49*fleck(floor(surface.xz*4.)+floor(surface.y*3.));':''}
      if(dimensions.z>4.9 && dimensions.y>1.25 && dimensions.x<12.){
        vec2 uv=surface.xz;
        if(abs(face.y)<.5){
          bool side=abs(face.x)>.5;
          float width=side?dimensions.z:dimensions.x;
          uv=vec2(side?surface.z:surface.x,surface.y);
          vec2 tile=uv/vec2(width,dimensions.y)*max(vec2(1.),floor(vec2(width*1.42,dimensions.y*.93)+.5));
          float office=smoothstep(8.,20.,dimensions.y);
          vec2 f=abs(fract(tile)-.5);
          float mask=(1.-smoothstep(.29,.35,f.x-office*.11))*(1.-smoothstep(.226,.285,f.y-office*.13));
          float light=fleck(floor(tile)+dimensions.xy);
          vec3 pane=mix(vec3(.012,.021,.029),vec3(.135,.184,.205),light*.52+office*.46*uv.y/dimensions.y);
          pane+=vec3(.41,.28,.13)*smoothstep(.967,.99,light);
          pane*=.66+.34*smoothstep(.17,.31,fract(tile.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,pane,mask);
          diffuseColor.rgb*=1.-.35*smoothstep(.42,.5,f.y);
          diffuseColor.rgb*=.75+.25*smoothstep(0.,1.3,uv.y);
        }else{
          vec2 edge=min(uv,dimensions.xz-uv);
          diffuseColor.rgb*=.46+.48*smoothstep(.03,.2,min(edge.x,edge.y));
        }
        diffuseColor.rgb*=.74+.17*fleck(floor(uv*9.))+.18*fleck(floor(uv*vec2(4.,.5)));
      }
    `)
  }
  return mat
}
