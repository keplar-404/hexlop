"""Bake a steam plume with Mantaflow. blender -b --factory-startup --python fx/steam_sim.py -- <variant> <res> <frames>"""
import bpy, sys, math, os, time, random
a = sys.argv[sys.argv.index('--')+1:]; V, RES, NF = int(a[0]), int(a[1]), int(a[2]); OUT = a[3] if len(a) > 3 else 'v'
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s = bpy.context.scene; s.frame_start, s.frame_end = 1, NF; s.render.fps = 24
P = {0:dict(size=(16,11,18),r=1.25,vel=4.2,wind=.62,flick=.5,seed=3),      # big fan exhaust
     1:dict(size=(13,9,15),r=.62,vel=5.0,wind=.50,flick=.7,seed=11),       # stack / vent
     2:dict(size=(17,11,14),r=1.6,vel=2.6,wind=.55,flick=.55,seed=29)}[V]   # lazy wide leak
sx, sy, sz = P['size']
bpy.ops.mesh.primitive_cube_add(size=1, location=(sx/2-2.6, 0, sz/2-.3)); D = bpy.context.object; D.scale = P['size']; bpy.ops.object.transform_apply(location=False, scale=True)
bpy.ops.object.modifier_add(type='FLUID'); D.modifiers[0].fluid_type = 'DOMAIN'; d = D.modifiers[0].domain_settings
d.domain_type = 'GAS'; d.resolution_max = RES; d.use_adaptive_domain = False; d.alpha = .35; d.beta = 1.5; d.vorticity = .18
d.use_dissolve_smoke = True; d.dissolve_speed = 78; d.use_dissolve_smoke_log = True
d.use_noise = True; d.noise_scale = 2; d.noise_strength = 1.6; d.noise_pos_scale = 1.6; d.noise_time_anim = .25
d.cache_type = 'ALL'; d.cache_frame_start, d.cache_frame_end = 1, NF; d.cache_data_format = 'OPENVDB'; d.openvdb_cache_compress_type = 'BLOSC'; d.cache_directory = f'{R}/fx/cache/{OUT}{V}'
for k in ('front','back','left','right','top','bottom'): setattr(d, f'use_collision_border_{k}', False)
d.time_scale = 1.0; d.cfl_condition = 4; d.use_adaptive_timesteps = True; d.timesteps_max = 4
# emitter: a lumpy disc whose noise texture boils so the puffs are irregular
bpy.ops.mesh.primitive_uv_sphere_add(radius=P['r'], segments=24, ring_count=12, location=(0,0,.35)); E = bpy.context.object; E.scale.z = .25; bpy.ops.object.transform_apply(location=False, scale=True)
bpy.ops.object.modifier_add(type='FLUID'); E.modifiers[0].fluid_type = 'FLOW'; f = E.modifiers[0].flow_settings
f.flow_type = 'SMOKE'; f.flow_behavior = 'INFLOW'; f.temperature = 1.6; f.density = 1.0; f.use_initial_velocity = True; f.velocity_coord = (0,0,P['vel']); f.subframes = 2
t = bpy.data.textures.new('boil','CLOUDS'); t.noise_scale = P['r']*.75; t.contrast = 2.4; f.use_texture = True; f.noise_texture = t; f.texture_size = 1.0
random.seed(P['seed'])
for k in range(1, NF+8, 8):
    f.texture_offset = k*.11; f.keyframe_insert('texture_offset', frame=k)
    f.density = max(.12, 1-P['flick']*random.random()); f.keyframe_insert('density', frame=k)
bpy.ops.object.effector_add(type='WIND', location=(-4,0,6), rotation=(0,math.radians(84),0)); w = bpy.context.object.field; w.strength = P['wind']; w.flow = .6; w.noise = 1.2
for k in range(1, NF+30, 30): w.strength = P['wind']*(.7+.7*random.random()); w.keyframe_insert('strength', frame=k)
bpy.ops.object.effector_add(type='TURBULENCE', location=(0,0,5)); u = bpy.context.object.field; u.strength = 1.5; u.size = 2.2; u.flow = .4; u.seed = P['seed']
bpy.ops.wm.save_as_mainfile(filepath=f'{R}/fx/cache/steam_v{V}.blend')
bpy.context.view_layer.objects.active = D; D.select_set(True); t0 = time.time()
with bpy.context.temp_override(object=D, active_object=D, scene=s): print(bpy.ops.fluid.bake_all())
print('BAKED', V, round(time.time()-t0, 1), 's')
