from pathlib import Path
import bpy
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
for z, h, r, top, color in [
    (0, .5, 2, 2, '25384b'), (.5, 2, 1.45, 1.3, 'ffffff'),
    (2.5, 2, 1.3, 1.15, 'e94123'), (4.5, 2, 1.15, 1, 'ffffff'),
    (6.5, .35, 1.55, 1.55, '243450'), (6.85, 1.3, .86, .86, 'ffca58'),
    (8.15, 1.1, 1.38, .12, 'e94123')]:
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=r, radius2=top, depth=h, location=(0,0,z+h/2))
    mat = bpy.data.materials.new(color)
    mat.diffuse_color = [ (x/255)**2.2 for x in bytes.fromhex(color)] + [1]
    mat.use_nodes = True
    mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = mat.diffuse_color
    bpy.context.object.data.materials.append(mat)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/lighthouse.blend'))
(root/'public').mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public/lighthouse.glb'), export_format='GLB')
