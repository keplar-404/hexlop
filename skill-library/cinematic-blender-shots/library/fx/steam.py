"""Place the baked steam plumes. Each source: (variant, location, rot about Z, scale, start offset frames, density, name)"""
import bpy, math, os, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = [  # v, (x,y,z), rotz, scale, offset, density
 (0, (41.1,-70.5,89.4),  20, .62, 40, 1.0),  (0, (47.3,-70.5,89.4),  35, .58, 10, .9),
 (0, (46.0,-34.0,67.0),  15, .66, 71, .7),   (0, (36.0,-30.0,69.5),  40, .60, 50, .6),
 (1, (46.2,-107.6,112.0),25, .62, 15, 1.3),  (1, (56.0,-20.0,66.0),  10, .70, 33, .8),
 (0, (-61.5,-113.5,125.5),155,.66, 58, .8),  (0, (-77.0,-84.0,127.5),140,.70, 45, .55),
 (1, (-40.0,36.0,11.0),  30, .6,  5, .4),    (0, (-38.0,84.0,.2),    12, .95, 30, .5),
 (1, (6.5,40.0,.1),      25, .7,  12, .7)]
if os.path.exists(R+'/steam.json'): import json; SRC = [(s['variant'], tuple(s['at']), s.get('turn', 20), s.get('scale', .6), s.get('offset', 20), s.get('density', 1.)) for s in json.load(open(R+'/steam.json'))]      # own shot: [{"variant": 0, "at": [x, y, z]}, ...]
from lib import shot
GLOW = getattr(shot, 'J', {}).get('steam', {}).get('glow', .045)      # the film's own value
SY = {0: 11, 1: 9, 2: 11}                        # domain depth: the VDB origin is the domain corner, emitter at (2.6, SY/2, .3)
def _curves(t):
    a = t.animation_data.action
    return a.fcurves if hasattr(a, 'fcurves') else [c for l in a.layers for st in l.strips for b in st.channelbags for c in b.fcurves]
def add(coll=None):
    coll = coll or bpy.context.scene.collection; out = []
    for i, (v, loc, rz, sc, off, den) in enumerate(SRC):
        sc *= 1.5
        f = sorted(glob.glob(f'{R}/fx/cache/v{v}/noise/fluid_noise_*.vdb'))
        if not f: raise SystemExit(f'Error: no baked steam for variant {v} in fx/cache/v{v}. Run ./fx/bake_all.sh, or set NO_STEAM=1')
        vol = bpy.data.volumes.new(f'steam{i}'); vol.filepath = f[0]; vol.is_sequence = True; vol.frame_start = 1; vol.frame_duration = len(f); vol.frame_offset = off + 110; vol.sequence_mode = 'CLIP'
        o = bpy.data.objects.new(f'steam{i}', vol); coll.objects.link(o); a = math.radians(rz); ox, oy = -2.6*sc, -SY.get(v, 11)/2*sc; o.location = (loc[0]+ox*math.cos(a)-oy*math.sin(a), loc[1]+ox*math.sin(a)+oy*math.cos(a), loc[2]-.3*sc); o.rotation_euler = (0,0,a); o.scale = (sc,)*3
        m = bpy.data.materials.new(f'steam{i}'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links.new; N.clear()
        p = N.new('ShaderNodeVolumePrincipled'); u = N.new('ShaderNodeOutputMaterial'); p.inputs['Color'].default_value = (.96,.965,.975,1); p.inputs['Anisotropy'].default_value = .45; p.inputs['Density Attribute'].default_value = ''
        at = N.new('ShaderNodeAttribute'); at.attribute_name = 'density_noise'
        co = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); L(co.outputs['Object'], mp.inputs[0])          # wisps travel with the plume
        for k in (0, 241): mp.inputs['Location'].default_value = (-1.5*k/24, 0, -1.7*k/24); mp.inputs['Location'].keyframe_insert('default_value', frame=k)
        for c in _curves(m.node_tree):
            for kp in c.keyframe_points: kp.interpolation = 'LINEAR'
        n = N.new('ShaderNodeTexNoise'); n.noise_dimensions = '3D'; L(mp.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = 1.15; n.inputs['Detail'].default_value = 5; n.inputs['Roughness'].default_value = .62; n.inputs['Distortion'].default_value = .9
        def M(op, a, b, clamp=False):
            q = N.new('ShaderNodeMath'); q.operation = op; q.use_clamp = clamp
            for j, x in enumerate((a, b)):
                if hasattr(x, 'is_output'): L(x, q.inputs[j])
                else: q.inputs[j].default_value = x
            return q.outputs[0]
        er = M('MULTIPLY', M('SUBTRACT', n.outputs[0], .39, True), .84)                                                   # erode thin smoke first, keep dense cores
        d = M('MULTIPLY', M('SUBTRACT', at.outputs['Fac'], er, True), 3.4*den/sc); L(d, p.inputs['Density']); L(M('MULTIPLY', d, GLOW), p.inputs['Emission Strength']); p.inputs['Emission Color'].default_value = (.82, .88, 1, 1)      # bounce light from the street, missing because geometry is a holdout here
        L(p.outputs[0], u.inputs['Volume']); vol.materials.append(m); out.append(o)
    return out
