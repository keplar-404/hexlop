"""Camera, sun, sky and render settings for the shot (solved from the reference footage)."""
import bpy, json, math, numpy as np
from lib.core import ROOT
FPS, FRAMES = 24, 240
REF = dict(w=2030, h=866, map=(.9707, 61.687, .9598, 128.763))      # size of the solved frame, and how the reference still maps onto it (x scale, x offset, y scale, y offset)
SUN_EL, SUN_AZ = 27.0, -57.5          # elevation; compass of shadow direction in XY degrees (cos,sin)
CAM = json.load(open(ROOT + '/matchmove/camera.json'))
def ref_frame(t_ref):
    """Scene frame showing the same camera pose as reference time t_ref (seconds). ungraded.png == t_ref 4.0"""
    return 1 + (t_ref - 1.0) / 6.0 * (FRAMES - 1)
def setup_camera():
    s = bpy.context.scene; s.render.fps = FPS; s.frame_start, s.frame_end = 1, FRAMES
    c = bpy.data.cameras.new('Cam'); o = bpy.data.objects.new('Cam', c); s.collection.objects.link(o); s.camera = o
    c.sensor_width = 36; c.lens = CAM['lens']; c.clip_start = 1; c.clip_end = 3000
    t = np.array([k['t'] for k in CAM['states']]); L = np.array([k['loc'] for k in CAM['states']]); E = np.array([k['euler_deg'] for k in CAM['states']])
    for f in range(0, FRAMES + 2):
        u = (f - 1) / (FRAMES - 1); tr = 1.0 + 6.0 * u
        loc = [np.polyval(np.polyfit(t, L[:, i], 2), tr) for i in range(3)]; rot = [np.polyval(np.polyfit(t, E[:, i], 2), tr) for i in range(3)]
        q = f / FPS                                          # helicopter float: centimetres and hundredths of a degree
        loc = [loc[0] + .10*math.sin(q*.9+.4) + .03*math.sin(q*2.3), loc[1], loc[2] + .08*math.sin(q*.7+1.1) + .025*math.sin(q*1.9+2)]
        rot = [rot[0] + .030*math.sin(q*1.1+.7) + .008*math.sin(q*3.1), rot[1] + .035*math.sin(q*.8+2), rot[2] + .030*math.sin(q*.95+1.5) + .007*math.sin(q*2.7+1)]
        o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
        o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    return o
def setup_light(sun=6.9, sky=.115):
    s = bpy.context.scene; el, az = math.radians(SUN_EL), math.radians(SUN_AZ)
    d = np.array([math.cos(az)*math.cos(el), math.sin(az)*math.cos(el), -math.sin(el)])      # light travel direction
    from mathutils import Vector
    l = bpy.data.lights.new('Sun', 'SUN'); l.energy = sun; l.angle = math.radians(.53); l.color = (1.0, .83, .64)
    o = bpy.data.objects.new('Sun', l); s.collection.objects.link(o); o.rotation_euler = Vector(d).to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('Sky'); s.world = w; w.use_nodes = True; N = w.node_tree.nodes; bg = next(n for n in N if n.type == 'BACKGROUND')
    k = N.new('ShaderNodeTexSky'); k.sky_type = 'MULTIPLE_SCATTERING'; k.sun_disc = False; k.sun_elevation = el
    k.sun_rotation = math.atan2(-d[0], -d[1]); k.air_density = 1.0; k.aerosol_density = 1.6
    h = N.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .52; w.node_tree.links.new(k.outputs[0], h.inputs['Color']); w.node_tree.links.new(h.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = sky
    return o
def setup_render(width=960, samples=48, aspect=2.388, gpu=True):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    p = bpy.context.preferences.addons['cycles'].preferences; kind = None
    for k in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):                     # first graphics backend this machine really has
        try: p.compute_device_type = k; p.get_devices()
        except TypeError: continue
        if any(d.type == k for d in p.devices): kind = k; break
    for d in p.devices: d.use = d.type == kind
    gpu = gpu and kind is not None
    c.device = 'GPU' if gpu else 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 4
    c.sample_clamp_indirect = 8; c.caustics_reflective = c.caustics_refractive = False
    s.render.resolution_x = width; s.render.resolution_y = int(round(width/aspect/2)*2); s.render.resolution_percentage = 100
    s.render.use_persistent_data = True; s.view_settings.view_transform = "AgX"; s.view_settings.exposure = .35
    return s
