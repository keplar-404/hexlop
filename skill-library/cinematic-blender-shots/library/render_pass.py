"""blender -b cinematic_city.blend --python render_pass.py -- <beauty|steam|sunmap> --w 7680 --spp 64 --seed 0 --frames 1-240[:step] --out DIR [--png]"""
import bpy, sys, os, time, math, json, numpy as np
R = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, R)
from lib import shot
a = sys.argv[sys.argv.index('--')+1:]; kind = a[0]
g = lambda k, d=None: a[a.index('--'+k)+1] if '--'+k in a else d
W, spp, seed = int(g('w', 1920)), int(g('spp', 64)), int(g('seed', 0)); out = os.path.abspath(g('out', R+'/out/'+kind)); os.makedirs(out, exist_ok=True)
_miss = [i.name for i in bpy.data.images if i.source in ('FILE','SEQUENCE','TILED') and not i.packed_file and not os.path.exists(bpy.path.abspath(i.filepath))]
if _miss: raise SystemExit(f'Error: missing textures {_miss}')
s = shot.setup_render(W, spp); c = s.cycles; c.seed = seed; c.use_animated_seed = True; vl = s.view_layers[0]
c.adaptive_threshold = float(g('noise', .01)); c.adaptive_min_samples = int(g('min', 24)); c.use_denoising = False
c.use_light_tree = True; c.sample_clamp_indirect = 6; c.sample_clamp_direct = 40; c.blur_glossy = .6; c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 2; c.transparent_max_bounces = 12
c.use_auto_tile = True; c.tile_size = 2048
s.render.use_motion_blur = True; s.render.motion_blur_shutter = .5; s.render.film_transparent = False
vl.use_pass_z = True; vl.use_pass_mist = True; vl.cycles.denoising_store_passes = True; w = s.world.mist_settings; w.start = 0; w.depth = 600; w.falloff = 'LINEAR'
for kv in (g('set') or '').split(','):
    if kv: k_, v_ = kv.split('='); setattr(c, k_, type(getattr(c, k_))(eval(v_)))
def exr(ml=True):
    f = s.render.image_settings
    if hasattr(f, 'media_type'): f.media_type = 'MULTI_LAYER_IMAGE' if ml else 'IMAGE'
    f.file_format = 'OPEN_EXR_MULTILAYER' if ml else 'OPEN_EXR'; f.color_depth = '16'; f.exr_codec = 'ZIP'
_J = getattr(shot, 'J', {}); _sm = _J.get('sunmap', dict(center=[10, 30, 60], size=460))      # area the light-shaft shadow map covers, metres
if kind == 'sunmap':
    for o in s.objects:                                           # static casters only
        if any(u.name.split('.')[0] in _J.get('moving_collections', ('traffic','people')) for u in o.users_collection): o.hide_render = True
    from mathutils import Vector
    sun = next(o for o in s.objects if o.type == 'LIGHT'); q = sun.matrix_world.to_3x3(); d = -(q @ Vector((0,0,1))); ctr = Vector(_sm['center'])
    cd = bpy.data.cameras.new('S'); co = bpy.data.objects.new('S', cd); s.collection.objects.link(co); cd.type = 'ORTHO'; cd.ortho_scale = _sm['size']; cd.clip_start = 1; cd.clip_end = 2500
    co.matrix_world = sun.matrix_world.copy(); co.location = ctr - d*900; s.camera = co; bpy.context.view_layer.update()
    s.render.resolution_x = s.render.resolution_y = W; c.samples = 1; c.use_adaptive_sampling = False; s.render.use_motion_blur = False; c.max_bounces = 0; exr(); c.pixel_filter_type = 'BOX'
    s.render.filepath = out+'/sunmap.exr'; s.frame_set(120); bpy.ops.render.render(write_still=True)
    json.dump(dict(mat=[list(r) for r in co.matrix_world], scale=_sm['size'], res=W), open(out+'/sunmap.json','w')); sys.exit()
if kind == 'steam':
    from fx import steam
    S = steam.add(); hold = bpy.data.materials.new('hold'); hold.use_nodes = True; N = hold.node_tree.nodes; N.clear(); h = N.new('ShaderNodeHoldout'); o = N.new('ShaderNodeOutputMaterial'); hold.node_tree.links.new(h.outputs[0], o.inputs[0])
    for m in bpy.data.materials:
        if m.name.startswith('steam') or m is hold: continue
        m.use_nodes = True; t = m.node_tree; u = next((n for n in t.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None) or t.nodes.new('ShaderNodeOutputMaterial'); x = t.nodes.new('ShaderNodeHoldout'); t.links.new(x.outputs[0], u.inputs['Surface'])
    s.render.film_transparent = True; b_ = _J.get('steam', {}).get('bounces', 2); c.volume_bounces = b_; c.max_bounces = max(3, b_); s.render.image_settings.color_mode = 'RGBA'
    if hasattr(c, 'volume_step_rate'): c.volume_step_rate = 1.0
f = g('frames', '120'); r, st = (f.split(':')+['1'])[:2]; r = [int(x) for x in r.split('-')]; F = list(range(r[0], r[-1]+1, int(st)))
if '--png' in a:
    s.render.image_settings.file_format = 'PNG'; c.use_denoising = True
else: exr()
for k in F:
    p = f'{out}/{kind}_{k:04d}' + ('.png' if '--png' in a else '.exr')
    if os.path.exists(p): continue
    t = time.time(); s.frame_set(k); s.render.filepath = out + f'/.tmp_{k:04d}' + p[-4:]; bpy.ops.render.render(write_still=True); os.replace(s.render.filepath, p)
    if kind == 'beauty' and '--compact' in a: import subprocess; subprocess.Popen([os.environ.get('PYTHON', 'python3'), R+'/pipeline/compact.py', p])
    print(f'FRAME {kind} {k} {time.time()-t:.1f}s {time.strftime("%H:%M:%S")}', flush=True)
print('PASS DONE')
