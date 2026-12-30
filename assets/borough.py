"""Build the reusable, unit-footprint coastal architecture kit."""
import bpy
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
stone=(.52,.45,.35)
cement=(.43,.45,.44)
steel=(.065,.085,.095)
glass=(.042,.117,.16)
copper=(.34,.115,.055)
light=(.76,.72,.61)
def box(x,y,z,w,d,h,c):
    i=len(verts)
    verts.extend(((x+a*w/2)/10,(y+b*d/2)/10,(z+e*h/2)/H)
        for e in (-1,1) for a,b in ((-1,-1),(1,-1),(1,1),(-1,1)))
    faces.extend(tuple(i+j for j in f) for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    colors.extend([(*c,1)]*8)
for index,(name,H) in enumerate([('Foundry',7),('Terrace',12),('Arcade',15),('Marina',28),('Exchange',46)]):
    verts,faces,colors=[],[],[]
    if index==0:
        box(0,0,2.6,9.8,9.7,5.2,copper)
        for x in (-3.2,0,3.2):
            box(x,0,5.6,3,9.9,.8,steel)
            box(x,0,6.1,1.1,8,.28,glass)
            for s in (-1,1):
                box(x,4.9*s,1.7,2.7,.18,3.4,cement)
                box(x,4.9*s,4.3,2.7,.2,.75,glass)
        box(-4,3,6,.7,.8,2,cement)
    else:
        floors=[0,5,6,10,16][index]
        for j in range(floors):
            step=H/floors
            z=(j+.5)*step
            w=9.3-(1.8 if index==4 and j>=11 else 0)
            d=8.4 if index==1 else w
            trim=[steel,stone,copper,light,steel][index]
            box(0,0,z,w,d,step,glass if index>1 else cement)
            box(0,0,z+step*.42,w+.38,d+.35,step*.16,trim)
            if index==1:
                for s in (-1,1):
                    box(0,s*4.26,z,8,.13,step*.59,glass)
                    box(0,s*4.56,z-.83,9,.85,.23,light)
                    box(0,s*4.94,z-.4,9,.08,.53,steel)
            if index==3 and j%2==0:
                box(0,0,z-.56,w+.65,d+.65,.24,light)
        for s in (-1,1):
            for j in range(-4,5,2 if index<3 else 1):
                ht=H*(11/16 if index==4 else 1)
                box(j,s*d/2,ht/2,.19,.35,ht,trim)
                box(s*w/2,j,ht/2,.35,.19,ht,trim)
            if index==2:
                box(0,s*4.8,2.4,9.9,1.1,.35,stone)
        box(0,0,H,w,d,.24,cement)
        box(-1,1,H+.49,3.7,2.7,.92,steel)
        for k in range(3):box(2,k-1,H+.24,1.35,.81,.5,light)
        if index==4:box(-1,1,H+2.1,.14,.14,3.4,light)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    attribute=mesh.color_attributes.new(name='Col',type='FLOAT_COLOR',domain='POINT')
    for i,c in enumerate(colors): attribute.data[i].color=c
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location.x=index*1.35
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/borough.blend'))
bpy.ops.export_scene.gltf(filepath=str(root/'public/borough.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_materials='NONE')
