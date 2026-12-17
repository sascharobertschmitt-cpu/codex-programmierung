"""AFTERHOURS: original modular venue geometry built offline in Blender 4.3.
Usage: blender -b -t 4 --python build_venues.py -- TEXTURES_DIR OUTPUT_DIR
Texture directory created with fetch_textures.py. 1 BU = 1 metre.
Front is -Y in Blender; ground is Z=0; origin is plot midpoint of street-facing edge.
"""
import bpy, math, sys, pathlib, json, os
from mathutils import Vector
argv=sys.argv[sys.argv.index('--')+1:]
T=pathlib.Path(argv[0]).resolve(); O=pathlib.Path(argv[1]).resolve(); O.mkdir(parents=True,exist_ok=True)
M={}
def reset():
 bpy.ops.wm.read_factory_settings(use_empty=True); M.clear()
def mat(name,c,rough=.45,metal=0,emit=None,tex=None):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if emit: p.inputs['Emission Color'].default_value=(*emit[0],1);p.inputs['Emission Strength'].default_value=emit[1]
 if tex:
  nodes=m.node_tree.nodes;links=m.node_tree.links
  def texnode(s,non=False):
   t=nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(str(T/(tex+'_'+s+'.jpg')),check_existing=True);t.image.colorspace_settings.name='Non-Color' if non else 'sRGB';return t
  links.new(texnode('color').outputs['Color'],p.inputs['Base Color']);links.new(texnode('roughness',True).outputs['Color'],p.inputs['Roughness']);n=nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.68;links.new(texnode('normal',True).outputs['Color'],n.inputs['Color']);links.new(n.outputs['Normal'],p.inputs['Normal'])
 M[name]=m;return m
def materials():
 mat('brick',(.26,.17,.12),tex='dark_brick_wall');mat('concrete',(.39,.36,.33),tex='rough_concrete');mat('steelroof',(.15,.16,.17),metal=.45,tex='rusty_corrugated_iron');mat('asphalt',(.13,.14,.15),tex='asphalt_05');mat('blackened steel',(.045,.054,.062),.3,.75);mat('zinc',(.26,.28,.30),.38,.8);mat('warm glass',(.22,.14,.07),.19,.25,((.95,.36,.07),.45));mat('night glass',(.07,.09,.13),.19,.35,((.08,.22,.38),.22));mat('club glass',(.07,.035,.16),.2,.25,((.25,.04,.65),.9));mat('amber',(.8,.33,.06),.32,0,((1,.36,.07),3));mat('acid',(.35,.8,.025),.24,0,((.53,1,.08),3));mat('white',(.72,.76,.69),.38,0,((.75,.95,.8),.9));mat('purple',(.42,.05,.78),.27,0,((.48,.06,1),2));mat('wood',(.19,.085,.035),.6);mat('rubber',(.035,.035,.04),.85);mat('warning',(.9,.53,.06),.55);mat('red',(.38,.025,.02),.5);mat('foliage',(.07,.17,.09),.85)
def assign(o,matname): o.data.materials.append(M[matname]);return o
def uv(o,tile=2):
 mesh=o.data;uv=mesh.uv_layers.active or mesh.uv_layers.new(name='UVMap')
 for poly in mesh.polygons:
  n=poly.normal;axis=max(range(3),key=lambda a:abs(n[a]));axes=[(1,2),(0,2),(0,1)][axis]
  for i in poly.loop_indices:
   v=mesh.vertices[mesh.loops[i].vertex_index].co;uv.data[i].uv=(v[axes[0]]/tile+.5,v[axes[1]]/tile+.5)
def box(name,loc,dim,material,bevel=.035,tile=2):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);uv(o,tile);assign(o,material)
 if bevel:
  mod=o.modifiers.new('machined edges','BEVEL');mod.width=bevel;mod.segments=2;mod.affect='EDGES';mod.limit_method='ANGLE';mod.harden_normals=True
  wn=o.modifiers.new('weighted normals','WEIGHTED_NORMAL');wn.keep_sharp=True
 return o
def rod(name,a,b,r,material,verts=12):
 a,b=Vector(a),Vector(b);d=b-a;bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=d.length,location=(a+b)/2);o=bpy.context.object;o.name=name;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();assign(o,material);return o
def text(name,body,x,y,z,size,material,extrude=.015):
 cr=bpy.data.curves.new(name,'FONT');cr.body=body;cr.align_x='CENTER';cr.align_y='CENTER';cr.size=size;cr.extrude=extrude;cr.bevel_depth=.004;ob=bpy.data.objects.new(name,cr);bpy.context.collection.objects.link(ob);ob.location=(x,y,z);ob.rotation_euler=(math.pi/2,0,0);cr.materials.append(M[material]);bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob;bpy.ops.object.convert(target='MESH');return ob
def arch(name,x,y,z,w,h,material):
 # Extruded half-round arch with individually separated textured stone voussoirs.
 radius=w/2;spring=z+h-radius
 for i in range(13):
  a=math.pi*i/13+.017;b=math.pi*(i+1)/13-.017;ri=radius;ro=radius+.24
  pts=[(x+rr*math.cos(ang),spring+rr*math.sin(ang)) for rr,ang in [(ri,a),(ro,a),(ro,b),(ri,b)]]
  v=[(xx,yy,zz) for yy in (y-.13,y+.10) for xx,zz in pts];f=[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]
  me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);assign(o,material);uv(o,1.3)
 for side in (-1,1):box(name+' jamb',(x+side*(radius+.12),y,(z+spring)/2),(.24,.23,spring-z),'concrete',.015,1.3)
def window(name,x,y,z,w,h,glass='night glass',arched=False):
 # Frame sits in front of recessed dark aperture; visible mullions, sill and lintel.
 box(name+' recess',(x,y+.05,z),(w+.23,.17,h+.21),'blackened steel',.018)
 box(name+' glazing',(x,y-.052,z),(w,.045,h),glass,.012)
 for s in [-1,1]:box(name+' mullion',(x+s*(w/2-.025),y-.12,z),(.075,.12,h+.06),'zinc',.012)
 box(name+' centre mullion',(x,y-.12,z),(.055,.11,h),'blackened steel',.008)
 for zoff in [-h/2,0,h/2]:box(name+' crossbar',(x,y-.12,z+zoff),(w+.06,.12,.065),'blackened steel',.008)
 box(name+' sill',(x,y-.20,z-h/2-.08),(w+.32,.37,.14),'concrete',.035)
 if arched:arch(name+' arch',x,y-.1,z-h/2,w+.15,h+.18,'concrete')
 else:box(name+' lintel',(x,y-.12,z+h/2+.1),(w+.3,.28,.17),'concrete',.025)
def rooftop(w,depth,h):
 box('roof slab',(0,depth/2,h-.04),(w,depth,.23),'steelroof',.035,3)
 for x in [-w/2+.1,w/2-.1]:box('parapet side',(x,depth/2,h+.2),(.24,depth,.58),'concrete',.045)
 for y in [.13,depth-.13]:box('parapet end',(0,y,h+.2),(w,.24,.58),'concrete',.045)
 for x in [-2.4,1.4]:
  box('HVAC housing',(x,depth*.67,h+.65),(1.45,1.18,1.25),'zinc',.08)
  for i in range(7):box('HVAC grille',(x,depth*.67-.605,h+.25+i*.115),(1.21,.055,.045),'blackened steel',.007)
  rod('HVAC vent',(x,depth*.67,h+1.23),(x,depth*.67,h+1.42),.34,'blackened steel',20)
 for x in [-w/2+.42,w/2-.42]:
  rod('downpipe',(x,.18,.3),(x,.18,h-.23),.065,'zinc');rod('elbow',(x,.18,h-.23),(x,.45,h-.07),.065,'zinc')
def front_door(x,y,z,w,h):
 box('door recess',(x,y+.025,z),(w+.28,.20,h+.32),'concrete',.04)
 box('double door',(x,y-.11,z),(w,.13,h),'blackened steel',.025)
 for s in [-1,1]:
  box('door glass',(x+s*w*.25,y-.19,z+.27),(w*.42,.035,h*.61),'warm glass',.02)
  rod('door handle',(x+s*.12,y-.30,z-.35),(x+s*.12,y-.30,z+.25),.025,'zinc',10)
 box('threshold',(x,y-.20,.15),(w+.45,.62,.18),'concrete',.025)
def lamp(x,y,z,material='amber'):
 box('cage backplate',(x,y,z),(.28,.17,.42),'blackened steel',.025);box('wall light',(x,y-.118,z),(.18,.12,.27),material,.02)
 for zz in [-.11,.11]:box('cage guard',(x,y-.19,z+zz),(.24,.07,.04),'blackened steel',.01)
def build_bar():
 w=10.4;d=9.0;h=7.6
 box('bar foundation',(0,d/2,.12),(w,d,.24),'concrete',.04)
 box('rear volume',(0,d/2+.12,h/2),(w,d-.24,h-.13),'brick',.09,2.4)
 # Two articulated facade bays and strong banding.
 for x in [-w/2+.3,-1.7,1.7,w/2-.3]:box('brick pilaster',(x,-.035,h/2),(.38,.34,h),'brick',.035,2.0)
 for zz in [.35,3.8,h-.25]:box('concrete belt course',(0,-.17,zz),(w+.25,.38,.26),'concrete',.045)
 front_door(0,-.17,1.55,2.1,2.7)
 for x in [-3.35,3.35]:window('ground shop',x,-.2,1.95,2.45,2.45,'warm glass')
 for x in [-3.4,0,3.4]:window('upper loft',x,-.17,5.55,1.9,2.3,'night glass',True)
 box('awning support',(0,-.65,3.42),(w-.2,1.25,.18),'blackened steel',.05)
 box('awning fascia',(0,-1.24,3.42),(w-.2,.15,.4),'blackened steel',.025)
 for x in [-3.5,3.5]:rod('canopy tie',(x,-1.15,3.55),(x,-.04,4.4),.045,'zinc')
 box('bar sign plate',(0,-.26,4.3),(3.48,.20,.64),'blackened steel',.065);text('venue letters','AFTER BAR',0,-.40,4.3,.38,'amber')
 lamp(-1.5,-.35,2.85);lamp(1.5,-.35,2.85)
 # bollards/terrace, fire exit, steel doors, rooftop.
 for x in [-4.6,4.6]:rod('bollard',(x,-1.35,.17),(x,-1.35,.95),.07,'blackened steel');rod('bollard cap',(x,-1.35,.88),(x,-1.35,.99),.075,'zinc')
 rooftop(w,d,h)
 return h

def build_club():
 w=10.6;d=12;h=10.8
 box('warehouse foundation',(0,d/2,.13),(w,d,.26),'concrete',.055)
 box('converted historic factory',(0,d/2,h/2),(w,d,h),'brick',.08,2.4)
 # strong central industrial bays and a modern black steel entrance surround
 for x in [-5.0,-2.85,2.85,5.0]:box('reinforced brick buttress',(x,-.05,5.1),(.47,.48,10.2),'brick',.045,2.2)
 for zz in [.4,4.2,7.1,10.45]:box('weathered coping',(0,-.20,zz),(w+.2,.52,.25),'concrete',.045)
 box('entrance clad portal',(0,-.29,2.05),(4.5,.46,3.8),'blackened steel',.12)
 front_door(0,-.57,1.65,2.6,2.9)
 for side in (-1,1):
  x=side*4.05;window('ground steel bay',x,-.25,2.18,1.55,2.75,'club glass');lamp(side*2.35,-.67,2.92,'acid')
 for x in [-4.0,0,4.0]:window('historic factory loft',x,-.23,5.72,1.55 if x else 2.9,2.50,'club glass',True)
 for x in [-3.9,0,3.9]:window('attic industrial',x,-.20,8.65,1.4 if x else 2.4,1.75,'night glass')
 # entrance canopy structural I-beam and vertical illuminated totem.
 box('canopy slab',(0,-1.08,3.94),(5.85,1.98,.25),'blackened steel',.075)
 box('canopy fascia',(0,-2.04,3.94),(5.85,.16,.45),'zinc',.04)
 box('neon strip recessed',(0,-2.14,3.91),(5.45,.055,.058),'acid',.018)
 for s in [-1,1]:rod('canopy hanger',(s*2.4,-1.92,4.1),(s*2.4,-.14,5.12),.065,'zinc')
 box('identity sign',(0,-.37,7.65),(4.3,.28,.86),'blackened steel',.06);text('club title','AFTERHOURS',0,-.535,7.65,.42,'white')
 # Deliberately original venue icon and tall neon edge signage.
 box('logo stripe',(-4.83,-.35,8.3),(.11,.12,3),'acid',.02)
 for z in [3.2,5.6,8.4]:box('steel facade vent',(4.77,-.32,z),(.46,.19,.85),'zinc',.025)
 for xx in [-3.8,3.8]:
  rod('queue bollard',(xx,-1.65,.14),(xx,-1.65,1.1),.065,'zinc')
  rod('queue top',(xx,-1.65,1.03),(xx,-1.65,1.17),.095,'blackened steel')
 rooftop(w,d,h)
 # rooftop architectural raised vent housing and industrial exhaust stacks
 box('roof motor enclosure',(0,8.7,h+.89),(2.7,2.2,1.7),'steelroof',.09)
 for x in [-3.7,3.7]:
  rod('exhaust stack',(x,9,h),(x,9,h+2.25),.21,'zinc',16);rod('stack collar',(x,9,h+2.08),(x,9,h+2.26),.29,'blackened steel',16)
 return h

def merge_by_material():
 # Batch static geometry by material for inexpensive runtime instancing.
 groups={}
 for ob in list(bpy.context.scene.objects):
  if ob.type=='MESH':
   groups.setdefault(ob.data.materials[0].name,[]).append(ob)
 for name,obs in groups.items():
  bpy.ops.object.select_all(action='DESELECT')
  for ob in obs:
   bpy.context.view_layer.objects.active=ob;ob.select_set(True)
   for mod in list(ob.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
   ob.select_set(False)
  for ob in obs:ob.select_set(True)
  bpy.context.view_layer.objects.active=obs[0]
  if len(obs)>1:bpy.ops.object.join()
  bpy.context.object.name='venue_'+name.replace(' ','_')
def export(kind,func):
 reset();materials();h=func();merge_by_material()
 marker=bpy.data.objects.new('AFTERHOURS_FRONT',None);bpy.context.collection.objects.link(marker);marker.location=(0,-2.4,0)
 bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=str(O/f'{kind}.glb'),export_format='GLB',export_apply=True,export_yup=True,export_lights=False,export_cameras=False,export_image_format='AUTO')
 return h
export('venue-bar',build_bar);export('venue-club',build_club)
# Preview is a separate Blender scene, reimports actual exported GLBs.
reset();materials()
for file,dx in [('venue-bar.glb',-6.1),('venue-club.glb',6.1)]:
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(O/file));new=set(bpy.data.objects)-before
 for ob in new:
  if ob.parent not in new: ob.location.x+=dx
box('road', (0,-5,-.14),(31,8.2,.25),'asphalt',.02,3.0);box('walkway',(0,-.7,.0),(28,3.3,.18),'concrete',.035,2);box('site',(0,5,-.18),(28,18,.3),'asphalt',.015,3)
for x in [-11.5,-.1,11.7]:
 rod('street pole',(x,-3,.10),(x,-3,5.3),.07,'blackened steel');rod('lamp arm',(x,-3,5.3),(x,-2.05,5.3),.065,'blackened steel');box('lamp shade',(x,-2.05,5.26),(.45,.32,.13),'blackened steel',.035);box('lamp diffuser',(x,-2.05,5.16),(.32,.23,.05),'amber',.01)
def light(name,typ,loc,color,power,size,target=None):
 data=bpy.data.lights.new(name,typ);data.color=color;data.energy=power
 if typ=='AREA':data.shape='DISK';data.size=size
 elif typ=='POINT':data.shadow_soft_size=size
 ob=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(ob);ob.location=loc
 if target:ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
 return ob
light('soft sky','AREA',(1,-3,17),(.65,.76,1),2300,15,(0,3,3));light('soft front','AREA',(-5,-17,9),(.68,.78,1),1600,12,(0,4,4));light('warm entrance','POINT',(-6.1,-2,3.05),(1,.32,.10),220,1.2);light('club spill','POINT',(6.1,-1.8,4.5),(.45,.18,1),380,1.1);light('edge light','AREA',(13,5,15),(.15,.42,1),1900,10,(5,2,5))
for x in [-11.5,-.1,11.7]:light('street sodium','POINT',(x,-2.05,5.0),(1,.6,.23),130,.45)
scene=bpy.context.scene;scene.world=bpy.data.worlds.new('Nightfall') if not scene.world else scene.world;scene.world.use_nodes=True;scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.09,.12,.22,1);scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.25
camera=bpy.data.cameras.new('Preview camera');co=bpy.data.objects.new('Preview camera',camera);bpy.context.collection.objects.link(co);co.location=(24,-34,22);co.rotation_euler=(Vector((0,3.0,4.3))-co.location).to_track_quat('-Z','Y').to_euler();camera.type='ORTHO';camera.ortho_scale=33;scene.camera=co
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=False;scene.render.resolution_x=1200;scene.render.resolution_y=820;scene.render.resolution_percentage=100;scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=.55
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(O/'venues-preview.png');bpy.ops.wm.save_as_mainfile(filepath=str(O/'venues-preview.blend'));bpy.ops.render.render(write_still=True)
print('DONE',[(f.name,f.stat().st_size) for f in O.iterdir()])
