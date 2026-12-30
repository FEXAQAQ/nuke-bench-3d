"""Blender facade and fracture kit. +Z up, origin at each rigid body's centre."""
import bpy, random, math, numpy as np
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(418)
gen=np.random.default_rng(321)
N=512
def layer(n,m):
    a=gen.normal(size=(n,m))
    x=np.arange(N)*n/N
    y=np.arange(N)*m/N
    def interp(v,x):
        i=x.astype(int)
        f=(x-i)[:,None]
        return v[i]*(1-f)+v[(i+1)%len(v)]*f
    return interp(interp(a,x).T,y).T
grain=layer(9,11)*.055+layer(43,41)*.055+layer(19,163)*.065+layer(512,512)*.075
grain-=.21*(gen.random((N,N))<.045)
def texture(name,rgb,data=False):
    im=bpy.data.images.new(name,N,N,alpha=False)
    if data:im.colorspace_settings.name='Non-Color'
    pixels=np.ones((N,N,4),dtype=np.float32)
    pixels[:,:,:3]=np.clip(rgb,0,1)
    im.pixels.foreach_set(pixels.ravel())
    im.pack()
    return im
stone=texture('Cast aggregate',(.62+grain[:,:,None])*np.array([1.,.97,.91]))
y,x=np.gradient(grain)
normal=texture('Pitted surface',np.stack([.5-x*.73,.5-y*.73,np.ones_like(x)],axis=2),True)
def material(name,color,rough,metal=0,cast=False):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    if cast:
        for i,im in enumerate([stone,normal]):
            tex=tree.nodes.new('ShaderNodeTexImage')
            tex.image=im
            tex.location=(-780,300-i*400)
            out=tex.outputs[0]
            if i:
                bump=tree.nodes.new('ShaderNodeNormalMap')
                bump.location=(-460,-90)
                tree.links.new(out,bump.inputs['Color'])
                out=bump.outputs[0]
            tree.links.new(out,bs.inputs['Normal' if i else 'Base Color'])
    return m
mats=[material('Concrete',(.44,.41,.37),.84,cast=True),
      material('Recess',(.038,.033,.03),.95),
      material('CurtainGlass',(.075,.13,.16),.14,.44),
      material('Aluminium',(.22,.23,.23),.34,.57),
      material('Oxidised',(.135,.063,.029),.71,.47),
      material('Limestone',(.49,.41,.33),.75),
      material('Charcoal',(.085,.083,.079),.91)]
def prism(bottom,top,mat):
    k=len(verts)
    n=len(bottom)
    verts.extend(bottom+top)
    sides=[list(reversed(range(n))),list(range(n,n*2))]
    sides.extend([[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)])
    for f in sides:
        faces.append([k+j for j in f])
        paints.append(mat)
def box(x,y,z,w,d,h,mat,tilt=0):
    def corners(s):
        return [(x+a*w*.5+s*tilt,y+b*d*.5,z+s*h*.5) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    prism(corners(-1),corners(1),mat)
def fragment(w,d,z,h):
    pts=[]
    for i in range(14):
        a=math.tau*i/14
        r=rng.uniform(.56,1.08)/max(abs(math.cos(a)),abs(math.sin(a)))
        pts.append((w*r*math.cos(a)/2,d*r*math.sin(a)/2))
    prism([(x,y,z-h*.5) for x,y in pts],[(x*.96,y*.96,z+h*rng.uniform(.1,.84)) for x,y in pts],0)
def storey(w,style,broken):
    bays=round(w/.835)
    for floor in range(3):
        z=floor-1.5
        if broken:fragment(w,6,z+.08,.17)
        else:box(0,0,z+.07,w,6,.14,0)
        box(0,.2,z+.56,w*.45,1.58,.92,6 if broken else 1)
        for side in [-1,1]:
            for i in range(bays+1):
                x=(i/bays-.5)*(w-.17)
                if broken and rng.random()<.52:continue
                box(x,side*2.81,z+.56,.115,.21,.91,0 if i%2==0 else 3,.1 if broken else 0)
            for axis,count in [(0,bays),(1,7)]:
                for j in range(count):
                    if broken and rng.random()<.78:continue
                    pitch=(6 if axis else w)/count
                    a=(j+.5-count*.5)*pitch
                    def panel(offset,height,depth,size,material):
                        b=side*((w*.5 if axis else 3)-depth)
                        if axis:box(b,a,z+offset,size,pitch-.045,height,material)
                        else:box(a,b,z+offset,pitch-.045,size,height,material)
                    panel(.55,.78,.235,.055,2 if rng.random()>.18 else 1)
                    panel(.205,.23,.08,.14,5 if style else 3)
                    if style and not axis and j%3!=1:
                        panel(.16,.078,-.124,.37,0)
                        panel(.42,.041,-.264,.042,3)
                        box(a,side*3.265,z+.3,.023,.023,.23,3)
                    if axis and j%2==0:
                        box(side*(w/2-.055),a+pitch*.44,z+.55,.11,.13,.9,0)
    if broken:
        for i in range(21):
            x=rng.uniform(-w*.43,w*.43)
            y=rng.uniform(-2.6,2.6)
            box(x,y,rng.choice([-.37,.63,1.12]),.03,.03,rng.uniform(.42,1.7),4,rng.uniform(-.29,.29))
        for i in range(13):
            box(rng.uniform(-w*.41,w*.41),rng.uniform(-2.5,2.5),rng.choice([-.36,.65]),.44,.58,rng.uniform(.15,.69),6,rng.uniform(-.3,.3))
def roof(w):
    box(0,0,.008,w,6,.15,0)
    for side in [-1,1]:
        box(0,side*2.94,.18,w,.12,.32,0)
        box(side*(w/2-.055),0,.18,.11,6,.32,0)
    box(0,-.96,.49,w*.64,1.6,.86,6)
    box(0,-.96,.95,w*.67,1.67,.1,0)
    for i in range(round(w/1.65)):
        x=-w/2+.81+1.65*i
        box(x,1.13,.32,1.02,1.35,.53,3)
        for j in range(8):box(x, .68+j*.13,.59,.8,.065,.031,1)
    box(w*.26,-.72,1.73,.042,.042,1.54,3)
def save(name,i):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    for m in mats:mesh.materials.append(m)
    uv=mesh.uv_layers.new(name='UVMap')
    for poly,mat in zip(mesh.polygons,paints):
        poly.material_index=mat
        axis=max(range(3),key=lambda j:abs(poly.normal[j]))
        for j in poly.loop_indices:
            p=Vector(verts[mesh.loops[j].vertex_index])
            uv.data[j].uv=(p[(axis+1)%3]*.46,p[(axis+2)%3]*.46)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.modifiers.new('Fracture faces','TRIANGULATE')
    obj.location=((i%4)*7,(i//4)*8,1.5)
for i in range(8):
    verts,faces,paints=[],[],[]
    w=5 if i<4 else 5/3
    style=i%4
    if style==3:roof(w)
    else:storey(w,style==1,style==2)
    save(('Wide' if i<4 else 'Narrow')+['Office','Terrace','Ruin','Roof'][style],i)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/waterfront.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public/waterfront.glb'),export_format='GLB',export_tangents=True,export_apply=True)
