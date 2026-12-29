"""Chimney smoke for still pictures: no simulation, no bake. A box of fog whose shader draws a column that bends with the wind.
Eddies are measured in plume radii, so they grow as the column widens, the way real smoke does.

Reads steam.json next to scene.py, one entry for each chimney. Only "at" is required:
[{"at": [x, y, z],      top of the chimney, metres
  "turn": 0,            where the wind blows: 0 = right, 90 = away from a camera that looks along +Y
  "tall": 24,           how high the smoke is still visible, metres
  "lift": 9,            how long it goes straight up before the wind takes it: 5 = windy, 16 = calm
  "density": 1, "scale": 1}]

It stands still: the pattern does not move with time, so use fx/steam_sim.py for anything that plays."""
import bpy, json, math, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOLE = .26                                       # radius at the chimney, metres
WIDEN = .118                                     # radius gained for each metre of height
BEND = .62                                       # metres downwind for each metre up, once the wind has it
WANDER = .34                                     # how far the column strays from its line
GLOW = .05                                       # light that the snow would send back: the houses are holdout in this pass and send none


class Nodes:
    """short names for shader arithmetic; a and b may be numbers or sockets"""
    def __init__(s, mat): s.N = mat.node_tree.nodes; s.link = mat.node_tree.links.new; s.N.clear()
    def put(s, socket, v):
        if hasattr(v, 'is_output'): s.link(v, socket)
        else: socket.default_value = v
    def m(s, op, a, b=None):
        q = s.N.new('ShaderNodeMath'); q.operation = op; s.put(q.inputs[0], a)
        if b is not None: s.put(q.inputs[1], b)
        return q.outputs[0]
    def ss(s, a, b, x): q = s.N.new('ShaderNodeMapRange'); q.interpolation_type = 'SMOOTHSTEP'; s.put(q.inputs[0], x); q.inputs[1].default_value = a; q.inputs[2].default_value = b; return q.outputs[0]
    def xyz(s, *v):
        q = s.N.new('ShaderNodeCombineXYZ')
        for i, x in zip(q.inputs, v): s.put(i, x)
        return q.outputs[0]
    def noise(s, at, scale, detail, rough=.55, dist=0.):
        q = s.N.new('ShaderNodeTexNoise'); s.link(at, q.inputs['Vector'])
        for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)): q.inputs[k].default_value = v
        return q


def smoke(name, seed, tall, lift, density, scale):
    mat = bpy.data.materials.new(name); mat.use_nodes = True; g = Nodes(mat); m = g.m
    if hasattr(mat, 'cycles') and hasattr(mat.cycles, 'volume_step_rate'): mat.cycles.volume_step_rate = .12      # finer steps than Blender would take, or thin smoke is missed
    co = g.N.new('ShaderNodeTexCoord'); sp = g.N.new('ShaderNodeSeparateXYZ'); g.link(co.outputs['Object'], sp.inputs[0]); x, y, z = sp.outputs; h = m('MAXIMUM', z, 0.)
    # 1 the middle of the column at height h: straight up at first, then with the wind, never quite on its line
    w = g.noise(g.xyz(seed, 0., m('MULTIPLY', h, .16)), 1., 2); ws = g.N.new('ShaderNodeSeparateColor'); g.link(w.outputs['Color'], ws.inputs[0]); amp = m('MULTIPLY', h, WANDER)
    cx = m('ADD', m('MULTIPLY', m('DIVIDE', m('MULTIPLY', h, h), m('ADD', h, lift)), BEND), m('MULTIPLY', m('SUBTRACT', ws.outputs[0], .5), amp)); cy = m('MULTIPLY', m('SUBTRACT', ws.outputs[1], .5), amp)
    # 2 position measured in radii (qx, qy) and in radii climbed (up), so one noise pattern fits the thin foot and the wide top
    r = m('ADD', HOLE, m('MULTIPLY', h, WIDEN)); qx, qy = m('DIVIDE', m('SUBTRACT', x, cx), r), m('DIVIDE', m('SUBTRACT', y, cy), r); up = m('DIVIDE', m('LOGARITHM', r, math.e), .135)
    p = g.xyz(m('ADD', qx, seed), qy, up); big = g.noise(p, .62, 3, .55, .6).outputs[0]; fine = g.noise(p, 1.9, 6, .62, .9).outputs[0]
    # 3 big swirls push the edge in and out, the fine ones are an eraser (chapter 8)
    d = m('SQRT', m('ADD', m('MULTIPLY', qx, qx), m('MULTIPLY', qy, qy))); d = m('ADD', d, m('MULTIPLY', m('SUBTRACT', big, .5), 2.4))
    body = m('MAXIMUM', m('SUBTRACT', g.ss(1., .10, d), m('MULTIPLY', m('MAXIMUM', m('SUBTRACT', fine, .36), 0.), 2.1)), 0.)
    # 4 thinner as it widens, gone at the top
    thin = m('POWER', m('DIVIDE', HOLE, r), 1.05); fade = m('MULTIPLY', g.ss(tall*.98, tall*.35, h), g.ss(-.1, .12, z)); dens = m('MULTIPLY', m('MULTIPLY', body, m('MULTIPLY', thin, fade)), 12.5*density/scale)
    v = g.N.new('ShaderNodeVolumePrincipled'); v.inputs['Color'].default_value = (.90, .925, .96, 1); v.inputs['Anisotropy'].default_value = .25; v.inputs['Density Attribute'].default_value = ''; v.inputs['Emission Color'].default_value = (.78, .86, 1, 1)
    g.link(dens, v.inputs['Density']); g.link(m('MULTIPLY', dens, GLOW), v.inputs['Emission Strength']); g.link(v.outputs[0], g.N.new('ShaderNodeOutputMaterial').inputs['Volume']); return mat


def add(coll=None):
    coll = coll or bpy.context.scene.collection; out = []
    for i, s in enumerate(json.load(open(R+'/steam.json'))):
        sc, tall = s.get('scale', 1.), s.get('tall', 24.); X = (-2.5, 5+tall*.68); Y = (-tall*.25-1.4, tall*.25+1.4); Z = (-.15, tall)
        me = bpy.data.meshes.new(f'steam{i}'); me.from_pydata([(x, y, z) for x in X for y in Y for z in Z], [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.update()
        o = bpy.data.objects.new(f'steam{i}', me); coll.objects.link(o); o.location = s['at']; o.rotation_euler = (0, 0, math.radians(s.get('turn', 0))); o.scale = (sc,)*3
        me.materials.append(smoke(f'steam{i}', i*13.7, tall, s.get('lift', 9.), s.get('density', 1.), sc)); out.append(o)
    return out
