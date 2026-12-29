"""Generate a stylized aircraft flying along the local +X axis."""
from pathlib import Path
import bpy
from math import pi

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = []
for color in ['bccbd6','25384b','ff7629','61748b','fffbea']:
    mat = bpy.data.materials.new(color)
    mat.use_nodes = True
    mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = [
        (x/255)**2.2 for x in bytes.fromhex(color)] + [1]
    materials.append(mat)

def part(pos, size, paint, angle=0, rounded=False):
    if rounded:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, location=pos)
    else:
        bpy.ops.mesh.primitive_cube_add(location=pos)
    obj = bpy.context.object
    obj.scale = [v/2 for v in size]
    obj.rotation_euler.z = angle
    obj.data.materials.append(materials[paint])

part((0,0,0),(10,1.55,1.65),0,rounded=True)
part((3,0,.49),(2.5,1.21,.88),1,rounded=True)
part((-3.8,0,.95),(1.55,.2,2.2),3)
part((-3.8,0,2.08),(1.55,.22,.35),2)
for s in (-1,1):
    part((-.15,s*3.45,.04),(2.6,7,.32),3,s*.22)
    part((-1,s*6.95,.04),(2.6,.45,.34),2,s*.22)
    part((-3.85,s*1.45,.08),(1.3,3,.2),0,s*.2)
    part((.55,s*2.6,-.44),(3,1.12,1.12),1,rounded=True)
    part((1.25,s*2.6,-.44),(1.25,1.18,1.18),0,rounded=True)
    part((1.84,s*2.6,-.44),(.15,.8,.8),1,rounded=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
bpy.context.scene.cursor.location=(0,0,0)
bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/flyover.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public/flyover.glb'),export_format='GLB')
