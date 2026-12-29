"""Small shaders only the R1 roof dressing uses: pigeons, potted plants, glossy seam tar, chair webbing."""
import bpy
from lib.materials import material


def _new(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links.new
    return m, N, L, next(n for n in N if n.type == 'BSDF_PRINCIPLED')


def _rnd_ramp(N, L, stops):
    a = N.new('ShaderNodeAttribute'); a.attribute_name = 'rnd'; r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for q, (p, c) in zip(e, stops): q.position = p; q.color = (*c, 1)
    L(a.outputs['Fac'], r.inputs[0]); return r.outputs[0]


def _noise(N, L, scale, detail=5):
    t = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    L(t.outputs['Object'], n.inputs['Vector']); return next(o for o in n.outputs if o.type == 'VALUE')


def _bump(N, L, b, h, s, d):
    n = N.new('ShaderNodeBump'); n.inputs['Strength'].default_value = s; n.inputs['Distance'].default_value = d; L(h, n.inputs['Height']); L(n.outputs[0], b.inputs['Normal'])


@material('r1r_pigeon')
def pigeon():
    m, N, L, b = _new('r1r_pigeon'); L(_rnd_ramp(N, L, [(0, (.17, .18, .20)), (.45, (.26, .27, .30)), (.7, (.10, .10, .115)), (.9, (.20, .13, .09)), (1, (.55, .54, .52))]), b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .62; return m


@material('r1r_leaf')
def leaf():
    m, N, L, b = _new('r1r_leaf'); L(_rnd_ramp(N, L, [(0, (.030, .060, .014)), (.5, (.060, .105, .024)), (.85, (.11, .135, .035)), (1, (.20, .15, .05))]), b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .5; b.inputs['Subsurface Weight'].default_value = 0; return m


@material('r1r_seam')
def seam():
    """Mopped bitumen: near-black, half glossy, lumpy, dusty in places."""
    m, N, L, b = _new('r1r_seam'); r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = .42, (.018, .017, .016, 1); e[1].position, e[1].color = .72, (.10, .095, .085, 1)
    L(_noise(N, L, 5.5, 7), r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .46; _bump(N, L, b, _noise(N, L, 26, 4), .5, .012); return m


@material('r1r_web')
def web():
    m, N, L, b = _new('r1r_web'); L(_rnd_ramp(N, L, [(0, (.06, .16, .22)), (.3, (.50, .48, .42)), (.6, (.34, .07, .05)), (1, (.10, .20, .10))]), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .75; return m


def _regrade(name, src, gain, sat, flat=0., grey=(.30, .27, .23)):
    """Library material `src` re-graded in front of its Principled: saturation, gain, and a pull toward one flat tone (weathering lowers contrast)."""
    from lib import materials
    fn = materials.REG[src]; m = fn(src) if fn.__code__.co_argcount else fn(); m.name = name; N, L = m.node_tree.nodes, m.node_tree.links.new
    s = next(n for n in N if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']; h = N.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat
    if s.links: L(s.links[0].from_socket, h.inputs['Color'])
    else: h.inputs['Color'].default_value = s.default_value
    def mix(mode, f, a, b):
        x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = mode; x.inputs[0].default_value = f; i = [k for k in x.inputs if k.type == 'RGBA']; L(a, i[0]); i[1].default_value = (*b, 1); return next(o for o in x.outputs if o.type == 'RGBA')
    L(mix('MULTIPLY', 1., mix('MIX', flat, h.outputs[0], grey), gain), s); return m


@material('r1r_cedar')
def old_cedar(): return _regrade('r1r_cedar', 'kit_cedar', (1.14, 1.02, .88), .70, .48, (.37, .285, .19))


@material('r1r_cedar_roof')
def old_cedar_roof(): return _regrade('r1r_cedar_roof', 'kit_cedar_roof', (.82, .70, .58), .80, .50, (.22, .165, .115))


@material('r1r_canvas')
def canvas():
    m, N, L, b = _new('r1r_canvas'); r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = .35, (.17, .145, .10, 1); e[1].position, e[1].color = .70, (.33, .29, .215, 1)
    L(_noise(N, L, 2.6, 7), r.inputs[0]); L(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .8; _bump(N, L, b, _noise(N, L, 22, 4), .35, .015); return m


@material('r1r_deck')
def deck():
    """Silvered, rain-blackened deck boards: one tone per board."""
    m, N, L, b = _new('r1r_deck'); c = _rnd_ramp(N, L, [(0, (.085, .078, .070)), (.4, (.15, .14, .125)), (.75, (.22, .205, .18)), (1, (.12, .10, .08))]); x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = .8
    r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = .38, (.35, .33, .31, 1); e[1].position, e[1].color = .62, (1, 1, 1, 1); L(_noise(N, L, 3.2, 8), r.inputs[0]); i = [k for k in x.inputs if k.type == 'RGBA']; L(c, i[0]); L(r.outputs[0], i[1])
    L(next(o for o in x.outputs if o.type == 'RGBA'), b.inputs['Base Color']); b.inputs['Roughness'].default_value = .8; _bump(N, L, b, _noise(N, L, 45, 5), .3, .006); return m
