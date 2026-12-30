"""Cycles light transport through a turbulent density field. Bake three views."""
import bpy, math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=72
s.cycles.use_denoising=True
s.cycles.volume_bounces=2
s.render.film_transparent=True
s.render.resolution_x=s.render.resolution_y=384
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.view_settings.view_transform='Standard'
bpy.ops.object.camera_add(location=(0,-6,0),rotation=(math.pi/2,0,0))
s.camera=bpy.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2.1
for pos,power,color in [((-3,-2,4),630,(1,.87,.69)),((3,-3,1),150,(.62,.79,1)),((0,3,2),800,(1,.82,.68))]:
    bpy.ops.object.light_add(type='POINT',location=pos)
    light=bpy.context.object.data
    light.energy=power
    light.color=color
    light.shadow_soft_size=1.4
bpy.ops.mesh.primitive_cube_add()
obj=bpy.context.object
mat=bpy.data.materials.new('Suspended mineral dust')
mat.use_nodes=True
obj.data.materials.append(mat)
tree=mat.node_tree
tree.nodes.clear()
def node(name,x,y):
    n=tree.nodes.new(name)
    n.location=(x,y)
    return n
link=tree.links.new
p=node('ShaderNodeTexCoord',-950,0).outputs['Generated']
radius=node('ShaderNodeVectorMath',-710,230)
radius.operation='DISTANCE'
link(p,radius.inputs[0])
radius.inputs[1].default_value=(.5,.5,.5)
noise=node('ShaderNodeTexNoise',-710,-30)
noise.noise_dimensions='4D'
link(p,noise.inputs['Vector'])
for name,x in [('Scale',4.4),('Detail',6.),('Roughness',.61),('Distortion',.32)]:
    noise.inputs[name].default_value=x
def calc(op,a,b,x,y):
    n=node('ShaderNodeMath',x,y)
    n.operation=op
    for i,arg in enumerate((a,b)):
        if isinstance(arg,float): n.inputs[i].default_value=arg
        else: link(arg,n.inputs[i])
    return n.outputs[0]
edge=calc('MULTIPLY',radius.outputs['Value'],1.34,-490,220)
shape=calc('SUBTRACT',noise.outputs['Fac'],edge,-280,50)
mask=calc('MAXIMUM',calc('SUBTRACT',shape,.135,-80,80),0.,120,80)
d=calc('MULTIPLY',mask,43.,310,80)
vol=node('ShaderNodeVolumePrincipled',520,80)
vol.inputs['Color'].default_value=(.85,.83,.79,1)
vol.inputs['Anisotropy'].default_value=.22
link(d,vol.inputs['Density'])
link(vol.outputs[0],node('ShaderNodeOutputMaterial',820,90).inputs['Volume'])
for i in range(3):
    noise.inputs['W'].default_value=3.25+i*1.71
    s.render.filepath=str(root/f'public/dust-{i}.png')
    if i==0:bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/dust.blend'))
    bpy.ops.render.render(write_still=True)
