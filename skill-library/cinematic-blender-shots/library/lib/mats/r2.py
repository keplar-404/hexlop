"""Shaders only R2 uses: the street billboard print and the weathered canopy boards."""
import bpy
from lib.core import ROOT
from lib.materials import material


def _graph(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links.new
    return m, N, L, next(n for n in N if n.type == 'BSDF_PRINCIPLED')


def _noise(N, L, vec, scale, detail=5, stretch=None):
    if stretch:
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; L(vec, mp.inputs[0]); vec = mp.outputs[0]
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L(vec, n.inputs['Vector'])
    return next(o for o in n.outputs if o.type == 'VALUE')


def _ramp(N, L, v, a, b):
    r = N.new('ShaderNodeMapRange'); r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value, r.inputs[2].default_value = a, b; L(v, r.inputs[0]); return r.outputs[0]


def _mix(N, L, f, a, b):
    m = N.new('ShaderNodeMix'); m.data_type = 'RGBA'; i = [s for s in m.inputs if s.type == 'RGBA']; L(f, m.inputs[0])
    for s, v in zip(i, (a, b)): L(v, s) if hasattr(v, 'links') else setattr(s, 'default_value', (*v, 1))
    return next(o for o in m.outputs if o.type == 'RGBA')


@material('r2_billboard')
def billboard():
    """Printed vinyl, sun-faded, rain-streaked from the top edge, slightly wavy."""
    m, N, L, b = _graph('r2_billboard'); t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(ROOT + '/textures/r2_billboard.png', check_existing=True); t.extension = 'EXTEND'
    pos = N.new('ShaderNodeNewGeometry').outputs['Position']
    s = _ramp(N, L, _noise(N, L, pos, 1.0, 6, (1, 7, .35)), .52, .80);
    f = N.new('ShaderNodeMath'); f.operation = 'MULTIPLY'; f.inputs[1].default_value = .03; L(_ramp(N, L, _noise(N, L, pos, .5), .3, .8), f.inputs[0])
    soft = N.new('ShaderNodeMath'); soft.operation = 'MULTIPLY'; soft.inputs[1].default_value = .30; L(s, soft.inputs[0])
    hs = N.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 1.6; hs.inputs['Value'].default_value = .62; L(t.outputs[0], hs.inputs['Color']); c = _mix(N, L, soft.outputs[0], hs.outputs[0], (.20, .16, .10)); c = _mix(N, L, f.outputs[0], c, (.80, .74, .60)); L(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .62; b.inputs['Specular IOR Level'].default_value = .18
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25; bp.inputs['Distance'].default_value = .02; L(_noise(N, L, pos, 1.4, 3), bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    return m


@material('r2_boards')
def boards():
    """Sun-bleached deck boards, per-board tone from 'rnd', grain along world X (boards run across the canopy)."""
    m, N, L, b = _graph('r2_boards'); pos = N.new('ShaderNodeNewGeometry').outputs['Position']; a = N.new('ShaderNodeAttribute'); a.attribute_name = 'rnd'
    g = _noise(N, L, pos, 1.0, 8, (1.3, 34, 34)); c = _mix(N, L, _ramp(N, L, g, .30, .72), (.155, .130, .100), (.375, .330, .265)); c = _mix(N, L, _ramp(N, L, a.outputs['Fac'], .55, 1.6), c, (.50, .45, .37))
    c = _mix(N, L, _ramp(N, L, _noise(N, L, pos, .7, 7), .54, .78), c, (.10, .092, .080)); c = _mix(N, L, _ramp(N, L, _noise(N, L, pos, 5.5, 4), .68, .78), c, (.055, .05, .044)); L(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .82; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .4; bp.inputs['Distance'].default_value = .008; L(g, bp.inputs['Height']); L(bp.outputs[0], b.inputs['Normal'])
    return m


@material('r2_cream')
def cream():
    """Warm yellow-cream render of the R2 parapets and plant rooms: the library stucco with a colour multiply in front of its Principled."""
    from lib import materials
    fn = materials.REG['stucco_cream']; m = fn('stucco_cream') if fn.__code__.co_argcount else fn(); t = m.node_tree
    s = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']; x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1
    i = [k for k in x.inputs if k.type == 'RGBA']; i[1].default_value = (1.18, 1.0, .75, 1)
    if s.links: t.links.new(s.links[0].from_socket, i[0])
    else: i[0].default_value = s.default_value
    t.links.new(next(o for o in x.outputs if o.type == 'RGBA'), s); return m
