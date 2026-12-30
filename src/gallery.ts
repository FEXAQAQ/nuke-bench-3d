import {catalog} from './catalog'
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// Stylised display props in arbitrary units. Each outline is framed independently.
function exhibit(index:number){
  const i=catalog[index].shape
  const group=new T.Group()
  const shell=new T.Group()
  group.add(shell)
  shell.rotation.z=Math.PI/2
  const radius=[1.12,.79,1.04,.82][i]
  const length=[1.67,2.76,2.36,3.15][i]*(index<4?1:[.82,1.03,.93,1.08][index%4])
  const body=[0xc9c1a4,0x425151,0x998675,0xd2d4cf,0x728792,0xc0af8b,0xa19c8d,0x5d6965,0x886952,0x889aab,0xb89a73,0x808283][index]
  const material=(color:number,metalness=.5,roughness=.39)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const paint=material(body,.53,.49),steel=material(0x808589,.86,.29),dark=material(0x22282c,.76),gold=material(0xe5a548,.31)
  const trim=i===3?material(0x9c4934):gold
  const surface=document.createElement('canvas')
  surface.width=surface.height=512
  const c=surface.getContext('2d')!
  const pixels=c.createImageData(512,512)
  let seed=185
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  for(let j=0;j<pixels.data.length;j+=4){
    const v=155+rand()*91
    pixels.data.set([v,v,v,255],j)
  }
  c.putImageData(pixels,0,0)
  for(let j=0;j<620;j++){
    c.fillStyle=rand()>.5?'#fff4':'#0003'
    c.fillRect(rand()*512,rand()*512,rand()*7,.55)
  }
  const texture=new T.CanvasTexture(surface)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.repeat.set(4,3)
  paint.bumpMap=texture
  paint.bumpScale=.012
  paint.roughnessMap=texture
  function add(g:T.BufferGeometry,m:T.Material,y=0){
    const obj=new T.Mesh(g,m)
    obj.position.y=y
    shell.add(obj)
    return obj
  }
  function ring(y:number,r:number,width:number,m:T.Material){
    return add(new T.CylinderGeometry(r,r,width,96),m,y)
  }
  const nose=length-[.88,.66,1.15,1.42][i],end=-length*[.75,.54,.76,.49][i]
  const points=[new T.Vector2(0,-length),new T.Vector2(radius*.39,-length),new T.Vector2(radius*.49,-length+.12),new T.Vector2(radius,end),new T.Vector2(radius,nose)]
  for(let j=1;j<=36;j++){
    const a=j*Math.PI/72
    points.push(new T.Vector2(radius*Math.cos(a),nose+(length-nose)*Math.sin(a)))
  }
  add(new T.LatheGeometry(points,112),paint)
  for(const y of [nose,end,(nose+end)/2]){
    ring(y,radius+.008,.034,dark)
    ring(y+.018,radius+.011,.012,steel)
  }
  ring(nose-.145,radius+.009,.122,trim)
  ring(nose-.25,radius+.008,.021,trim)
  ring(end+.09,radius+.007,.088,steel)
  ring(-length,.45*radius,.1,dark)
  for(const y of [end+.18,nose-.33]){
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16
      const stud=add(new T.SphereGeometry(.022,8,6),steel,y)
      stud.position.x=radius*Math.cos(a)
      stud.position.z=radius*Math.sin(a)
    }
  }
  if(i===0||i===2){
    for(const f of [-.14,.14]){
      ring((nose+end)/2+f,radius+.022,.065,i===0?dark:steel)
    }
  }
  if(index>=4){
    const accent=material([0xa54335,0x25343e,0xefd3a1,0xaf6d38][index%4])
    for(let j=0;j<1+index%3;j++)ring(end+.32+j*.084,radius+.014,.043,accent)
    if(index%2===0)ring((nose+end)/2-.27,radius+.015,.12,accent)
  }
  if(i!==0){
    const tip=radius*(i===2?1.04:1.27)
    for(let k=0;k<4;k++){
      const blade=new T.Shape()
      blade.moveTo(.23,-length+.04)
      blade.lineTo(tip,-length+.04)
      blade.lineTo(tip,-length+(i===2?.32:.75))
      blade.lineTo(radius*.78,end+.12)
      blade.lineTo(.23,end)
      const g=new T.ExtrudeGeometry(blade,{depth:.052,bevelThickness:.009,bevelSize:.014,bevelSegments:2})
      add(g,paint).rotation.y=k*Math.PI/2+.57
    }
    const rim=i===1?4:72
    const band=add(new T.CylinderGeometry(tip,tip,i===2?.16:.31,rim,1,true),paint,-length+.21)
    band.rotation.y=.57
    paint.side=T.DoubleSide
  }
  // Decal follows the curved body instead of floating in screen space.
  const mark=document.createElement('canvas')
  mark.width=1024;mark.height=512
  const ctx=mark.getContext('2d')!
  ctx.fillStyle=i===1?'#e0dec7':'#212729'
  ctx.font='bold 184px Arial'
  ctx.fillText(index>=4?catalog[index].name.replace('Test ','').slice(0,3).toUpperCase():String(index+1).padStart(2,'0'),80,245)
  ctx.font='600 47px monospace'
  ctx.fillText('NB   /   SERIES',90,325)
  for(let j=0;j<54;j++)ctx.fillRect(90+j*8,355,1+rand()*6,32)
  ctx.fillRect(585,136,5,251)
  for(let j=0;j<6;j++)ctx.fillRect(634,146+38*j,80+rand()*140,9)
  const stamp=new T.CanvasTexture(mark)
  stamp.colorSpace=T.SRGBColorSpace
  const arc=new T.CylinderGeometry(radius+.014,radius+.014,1.08,64,1,true,-.27,.54)
  const uv=arc.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setXY(j,1-uv.getY(j),uv.getX(j))
  add(arc,new T.MeshStandardMaterial({map:stamp,transparent:true,depthWrite:false}),nose-.92)
  return {group,length,radius}
}

export function gallery(renderer:T.WebGLRenderer){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(24,1,.1,100)
  const room=new RoomEnvironment()
  const pmrem=new T.PMREMGenerator(renderer)
  const studio=pmrem.fromScene(room,.03)
  scene.environment=studio.texture
  scene.environmentIntensity=.59
  room.dispose()
  pmrem.dispose()
  const items=catalog.map((_,i)=>exhibit(i))
  const light=(x:number,y:number,z:number,color:number,power:number)=>{
    const l=new T.DirectionalLight(color,power)
    l.position.set(x,y,z)
    scene.add(l)
  }
  light(-4,6,3,0xfff1dd,2.6)
  light(2,4,-4,0xd1e8ff,4.4)
  light(-3,-2,-2,0xffb351,1.3)
  const buffer=new T.WebGLRenderTarget(1,1,{samples:4})
  buffer.texture.colorSpace=T.SRGBColorSpace
  const props=items.map(({group,length})=>{
    const model=group.clone()
    model.traverse(child=>{
      if(child instanceof T.Mesh){
        child.material.envMap=studio.texture
        child.material.envMapIntensity=.55
      }
    })
    model.rotation.z=Math.PI/2
    model.scale.setScalar(1.4/length)
    return model
  })
  function preview(canvas:HTMLCanvasElement,index:number,yaw:number,tilt:number,zoom:number){
    const {group,length,radius}=items[index]
    const thumb=canvas.classList.contains('mini')
    const scale=Math.min(2,devicePixelRatio*(thumb?2:1.5),1600/canvas.clientWidth)
    const w=Math.ceil(canvas.clientWidth*scale),h=Math.ceil(canvas.clientHeight*scale)
    if(!w||!h)return
    if(thumb&&canvas.dataset.drawn===w+'x'+h)return
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const ctx=canvas.getContext('2d')!
    const previous=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
    buffer.setSize(w,h)
    scene.add(group)
    group.rotation.set(tilt,yaw,thumb?.04:.17,'ZXY')
    camera.aspect=w/h
    camera.position.z=Math.max(length*1.16/camera.aspect,radius*1.31+length*.22)/.2126/zoom
    camera.updateProjectionMatrix()
    renderer.setRenderTarget(buffer)
    renderer.setClearColor(0,0)
    renderer.clear()
    renderer.render(scene,camera)
    const pixels=new Uint8Array(w*h*4)
    renderer.readRenderTargetPixels(buffer,0,0,w,h,pixels)
    renderer.setRenderTarget(null)
    renderer.setClearColor(previous,alpha)
    scene.remove(group)
    const out=ctx.createImageData(w,h)
    for(let row=0;row<h;row++)out.data.set(pixels.subarray(row*w*4,(row+1)*w*4),(h-row-1)*w*4)
    ctx.putImageData(out,0,0)
    canvas.dataset.drawn=w+'x'+h
  }
  return {preview,props}
}
