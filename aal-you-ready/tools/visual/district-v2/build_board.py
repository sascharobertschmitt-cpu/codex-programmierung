"""Original 12-space isometric district art study, using verified CC0 Quaternius Downtown modules.
Run: blender -b -t 6 --python build_board.py -- KIT_DIR OUTPUT_DIR
Art direction prototype, not canonical board or game rules."""
import bpy,sys,math,pathlib
from mathutils import Vector
from math import radians
args=sys.argv[sys.argv.index('--')+1:]; kit=pathlib.Path(args[0]).resolve();out=pathlib.Path(args[1]).resolve();out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
M={}
def mat(n,c,rough=.65,metal=0,emit=0):
 m=bpy.data.materials.new(n);m.use_nodes=True;m.diffuse_color=(*c,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if emit:p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=emit
 M[n]=m;return m
for n,c,r,me,em in [('base',(.038,.044,.058),.7,0,0),('road',(.105,.115,.14),.45,.1,0),('concrete',(.22,.235,.25),.8,0,0),('plate',(.075,.085,.11),.5,.1,0),('lime',(.47,.95,.16),.45,0,1.3),('violet',(.44,.16,.95),.45,0,1.2),('amber',(.95,.48,.12),.45,0,1.1),('white',(.83,.88,.94),.5,0,.4),('dark',(.016,.022,.031),.5,.4,0),('green',(.10,.24,.13),.85,0,0)]:mat(n,c,r,me,em)
def box(n,pos,dim,m,bevel=.12):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.name=n;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(M[m])
 if bevel:
  mod=o.modifiers.new('edge','BEVEL');mod.width=bevel;mod.segments=2
 return o
def txt(n,body,x,y,z,size,m,angle=0):
 cr=bpy.data.curves.new(n,'FONT');cr.body=body;cr.align_x='CENTER';cr.align_y='CENTER';cr.size=size;cr.extrude=.004;ob=bpy.data.objects.new(n,cr);bpy.context.collection.objects.link(ob);ob.location=(x,y,z);ob.rotation_euler.z=angle;cr.materials.append(M[m]);bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH');return ob
def import_fit(file,x,y,target_xy,yaw=0,height=1):
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(kit/file));obs=set(bpy.data.objects)-before
 meshes=[o for o in obs if o.type=='MESH'];pts=[o.matrix_world@Vector(v) for o in meshes for v in o.bound_box]
 lo=Vector([min(p[i] for p in pts) for i in range(3)]);hi=Vector([max(p[i] for p in pts) for i in range(3)])
 center=(lo+hi)/2;center.z=lo.z
 root=bpy.data.objects.new('module_'+file,None);bpy.context.collection.objects.link(root)
 for o in obs:
  if o.parent not in obs:
   mx=o.matrix_world.copy();o.parent=root;o.matrix_world=mx
 scale=target_xy/max(hi.x-lo.x,hi.y-lo.y);root.scale=(scale,scale,scale*height);root.rotation_euler.z=yaw
 bpy.context.view_layer.update()
 root.location=Vector((x,y,.17))-root.matrix_world.to_3x3()@center
 return root
# Compact 54m square diorama. 12 sample spaces deliberately not canonical board IDs.
box('diorama plinth',(0,0,-.8),(56,56,1.5),'base',.8)
box('road ring',(0,0,-.03),(45,45,.18),'road',.4)
box('central island',(0,0,.02),(34,34,.32),'concrete',.4)
# 3 real authored downtown buildings, compact scale, a fourth open square.
import_fit('Building_Small_1.gltf',-8,-8,11.8,radians(0),.66)
import_fit('Building_Medium_2_001.gltf',8,8,11.4,radians(0),.53)
import_fit('Building_Large_2.gltf',-8,8,12.4,radians(0),.52)
# Existing game venue assets serve as lower scale club landmark; separate model source.
# The path argument is optional; the imported downtown models alone remain the study.
if len(args)>2:
 old=kit;kit=pathlib.Path(args[2]).resolve();import_fit('venue-club.glb',8,-8,12.1,radians(0),.85);kit=old
else:
 box('plaza',(8,-8,.18),(12,12,.2),'dark',.15)
# Road surface from source kit, selective 12m segment on four sides. Mark road route around it.
for x,y,a in []: # source road tiles auditioned; omit inconsistent crossing decals in this study
 r=import_fit('Street_2Lane.gltf',x,y,12,radians(a));r.location.z=.10
# Field tiles ring, consistent 4 corners + two fields along each side.
labels=['START','WAREHOUSE','BAR','DUEL','FACTORY','EVENT','CLUB','AFTER','MINIGAME','LOFT','MARKET','RESET']
positions=[(-23,-23),( -8,-23),(8,-23),(23,-23),(23,-8),(23,8),(23,23),(8,23),(-8,23),(-23,23),(-23,8),(-23,-8)]
acc=['lime','white','amber','violet','white','violet','lime','amber','violet','white','amber','white']
for i,((x,y),label,accent) in enumerate(zip(positions,labels,acc)):
 corner=abs(x)==23 and abs(y)==23
 angle=0 if abs(y)==23 else math.pi/2
 w,h=(6.3,6.3) if corner else ((13.3,5.3) if abs(y)==23 else (5.3,13.3))
 box(f'field_{i+1:02}',(x,y,.33),(w,h,.52),'plate',.3)
 # readable colored stripe at inner edge
 if abs(y)==23:box('edge',(x,y-math.copysign(h/2-.24,y),.66),(w-.6,.19,.075),accent,.035)
 else:box('edge',(x-math.copysign(w/2-.24,x),y,.66),(.19,h-.6,.075),accent,.035)
 dx,dy=(0,.7) if angle==0 else (-.7,0)
 txt('number',f'{i+1:02}',x+dx,y+dy,.63,.94,accent,angle)
 txt('label',label,x-dx,y-dy,.63,1.05,'white',angle)
# Route connector pips, keep forward order readable from overview.
for i,(x,y) in enumerate(positions):
 nx,ny=positions[(i+1)%len(positions)]
 for t in [.47,.53]:
  px,py=x+(nx-x)*t,y+(ny-y)*t
  box('route connector',(px,py,.19),(.35,.35,.08),'lime',.04)
# Some small street fixtures and accents. These are original simple trim/markers, not facades.
for x,y in [(-16,-16),(16,-16),(-16,16),(16,16),(-16,0),(16,0),(0,16),(0,-16)]:
 box('pole',(x,y,2.2),(.18,.18,4.2),'dark',.025);box('lamp',(x,y,4.3),(.55,.55,.18),'amber',.05)
# Export the stage-independent art study as one GLB; only original/CC0 geometry.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(out/'afterhours-district-pilot.glb'),export_format='GLB',export_apply=True,export_yup=True,export_image_format='JPEG',export_jpeg_quality=80,export_lights=False,export_cameras=False)
def light(n,typ,loc,color,power,size,target=None):
 d=bpy.data.lights.new(n,typ);d.color=color;d.energy=power
 if typ=='AREA':d.shape='DISK';d.size=size
 o=bpy.data.objects.new(n,d);bpy.context.collection.objects.link(o);o.location=loc
 if target:o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
light('sky','AREA',(5,-3,44),(.73,.82,1),18000,40,(0,0,0));light('warm key','AREA',(-32,-32,45),(1,.82,.65),16000,32,(0,0,0));light('edge','AREA',(30,27,34),(.38,.6,1),9500,24,(0,0,0))
for x,y in [(8,-14),(-8,-14),(13,8)]:light('warm entry','POINT',(x,y,3),(1,.37,.09),250,1)
s=bpy.context.scene;s.world=bpy.data.worlds.new('dusk');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.105,.14,.23,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.35
cam=bpy.data.cameras.new('isometric');o=bpy.data.objects.new('isometric',cam);bpy.context.collection.objects.link(o);o.location=(45,-58,124);o.rotation_euler=(Vector((0,0,2.5))-o.location).to_track_quat('-Z','Y').to_euler();cam.type='ORTHO';cam.ortho_scale=88;s.camera=o
s.render.engine='CYCLES';s.cycles.samples=40;s.cycles.use_denoising=False;s.render.resolution_x=1400;s.render.resolution_y=1100;s.render.resolution_percentage=100;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=.35
s.render.image_settings.file_format='PNG';s.render.filepath=str(out/'district-preview.png');bpy.ops.wm.save_as_mainfile(filepath=str(out/'district-preview.blend'));bpy.ops.render.render(write_still=True)
