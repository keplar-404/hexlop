"""Shaders used only by assets/backdrop.py (blinds behind glass, lit rooms, zinc roofs, shop displays, awnings, signs)."""
import bpy
from lib.materials import material


def _new(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N = m.node_tree.nodes
    return m, N, m.node_tree.links.new, next(n for n in N if n.type == 'BSDF_PRINCIPLED')


def _rand(N, L):
    """0..1 value that differs per part (rnd attribute) and per instance (object random)."""
    a = N.new('ShaderNodeAttribute'); a.attribute_name = 'rnd'
    o = N.new('ShaderNodeObjectInfo')
    s = N.new('ShaderNodeMath'); s.operation = 'ADD'
    f = N.new('ShaderNodeMath'); f.operation = 'FRACT'
    L(a.outputs['Fac'], s.inputs[0]); L(o.outputs['Random'], s.inputs[1]); L(s.outputs[0], f.inputs[0])
    return f.outputs[0]


def _ramp(N, L, src, stops, interp='LINEAR'):
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = interp
    e = r.color_ramp.elements
    while len(e) < len(stops): e.new(.5)
    for k, (p, c) in zip(e, stops): k.position = p; k.color = (*c, 1)
    L(src, r.inputs[0]); return r.outputs[0]


def _math(N, L, op, a, b):
    n = N.new('ShaderNodeMath'); n.operation = op
    for i, v in enumerate((a, b)):
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: L(v, n.inputs[i])
    return n.outputs[0]


def _mul(N, L, a, b, fac=1.0):
    n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = 'MULTIPLY'
    n.inputs[0].default_value = fac
    L(a, n.inputs[6]); L(b, n.inputs[7]); return n.outputs[2]


def _noise(N, L, scale, detail=5, stretch=None, coord='Object'):
    t = N.new('ShaderNodeTexCoord'); g = N.new('ShaderNodeMapping'); n = N.new('ShaderNodeTexNoise')
    L(t.outputs[coord], g.inputs[0]); L(g.outputs[0], n.inputs['Vector'])
    if stretch: g.inputs['Scale'].default_value = stretch
    n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    return n.outputs[0]


def _uv(N, L):
    u = N.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; s = N.new('ShaderNodeSeparateXYZ')
    L(u.outputs[0], s.inputs[0]); return s.outputs[0], s.outputs[1], u.outputs[0]


def _glazed(p, rough=.03, weight=1.0):
    """Coat = the pane of glass in front of whatever the base colour shows."""
    p.inputs['Coat Weight'].default_value = weight; p.inputs['Coat Roughness'].default_value = rough; p.inputs['Coat IOR'].default_value = 1.55


def _slats(N, L, pitch, lo=.72):
    """Fine horizontal slat lines for venetian blinds (metric v)."""
    _, v, _ = _uv(N, L)
    f = _math(N, L, 'FRACT', _math(N, L, 'DIVIDE', v, pitch), 0)
    return _ramp(N, L, f, [(0, (lo,) * 3), (.25, (1, 1, 1)), (.8, (1, 1, 1)), (1, (lo,) * 3)])


@material('bd_blind')
def blind():
    m, N, L, p = _new('bd_blind')
    c = _ramp(N, L, _rand(N, L), [(0, (.17, .155, .125)), (.25, (.27, .26, .235)), (.4, (.10, .095, .085)), (.6, (.33, .32, .295)), (.72, (.15, .125, .085)), (.85, (.21, .21, .21))], 'CONSTANT')
    L(_mul(N, L, c, _slats(N, L, .07)), p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = .8; _glazed(p); return m


@material('bd_blind_dark')
def blind_dark():
    m, N, L, p = _new('bd_blind_dark')
    c = _ramp(N, L, _rand(N, L), [(0, (.045, .048, .054)), (.3, (.090, .090, .090)), (.5, (.030, .034, .042)), (.72, (.150, .148, .140)), (.86, (.066, .070, .076))], 'CONSTANT')
    L(_mul(N, L, c, _slats(N, L, .09, .8)), p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = .8; _glazed(p, .02); return m


def _room(N, L, r, uv, scale):
    """Blocky furniture / partition silhouettes (two rotated Chebychev cell layers), 0 dark .. 1 bright."""
    out = []
    for k, (sc, st) in enumerate(((scale, (1, 1.7, 1)), (scale * 2.7, (1.6, 1, 1)))):
        g = N.new('ShaderNodeMapping'); g.inputs['Scale'].default_value = st; L(uv, g.inputs[0])
        t = N.new('ShaderNodeTexVoronoi'); t.voronoi_dimensions = '4D'; t.distance = 'CHEBYCHEV'; t.inputs['Scale'].default_value = sc
        L(g.outputs[0], t.inputs['Vector']); L(_math(N, L, 'MULTIPLY', r, 47 + 13 * k), t.inputs['W'])
        w = N.new('ShaderNodeRGBToBW'); L(t.outputs['Color'], w.inputs[0]); out.append(w.outputs[0])
    return _math(N, L, 'ADD', _math(N, L, 'MULTIPLY', out[0], .65), _math(N, L, 'MULTIPLY', out[1], .35))


def _lit(name, stops, power):
    m, N, L, p = _new(name)
    r = _rand(N, L); u, v, uv = _uv(N, L)
    room = _ramp(N, L, _room(N, L, r, uv, 1.1), [(.25, (.10, .075, .055)), (.5, (.42, .37, .32)), (.8, (1, .97, .92))])
    c = _mul(N, L, _ramp(N, L, r, stops), room)
    L(c, p.inputs['Base Color']); L(c, p.inputs['Emission Color'])
    L(_math(N, L, 'MULTIPLY', _math(N, L, 'ADD', r, .25), power), p.inputs['Emission Strength'])
    p.inputs['Roughness'].default_value = .7; _glazed(p); return m


@material('bd_lit')
def lit(): return _lit('bd_lit', [(0, (1, .55, .22)), (.5, (1, .70, .38)), (1, (1, .84, .62))], .75)


@material('bd_lit_cool')
def lit_cool():
    """Office left on at the edge of night, seen from above through dusty glass: dim wall, thin ceiling strips at the top, desks as faint blocks at the bottom."""
    m, N, L, p = _new('bd_lit_cool')
    r = _rand(N, L); u, v, uv = _uv(N, L); h = _math(N, L, 'DIVIDE', _math(N, L, 'SUBTRACT', v, .85), 3.3)      # 0 sill .. 1 ceiling
    tone = _ramp(N, L, r, [(0, (.20, .25, .235)), (.5, (.25, .27, .255)), (1, (.27, .255, .22))])
    fade = _ramp(N, L, h, [(0, (.30,) * 3), (.34, (.46,) * 3), (.36, (.60,) * 3), (.74, (.72,) * 3), (.78, (1.1,) * 3)])
    k = _math(N, L, 'FRACT', _math(N, L, 'MULTIPLY', _math(N, L, 'ADD', u, _math(N, L, 'MULTIPLY', r, 7)), 1.7), 0); low = _math(N, L, 'LESS_THAN', h, _math(N, L, 'ADD', .18, _math(N, L, 'MULTIPLY', r, .16)))
    desk = _ramp(N, L, _math(N, L, 'MULTIPLY', low, _math(N, L, 'GREATER_THAN', k, .42)), [(0, (1, 1, 1)), (1, (.68,) * 3)])
    strip = _math(N, L, 'MULTIPLY', _math(N, L, 'GREATER_THAN', h, .80), _math(N, L, 'LESS_THAN', _math(N, L, 'FRACT', _math(N, L, 'MULTIPLY', h, 13), 0), .22))
    c = _mul(N, L, _mul(N, L, tone, fade), desk)
    L(c, p.inputs['Base Color']); L(_mul(N, L, c, _ramp(N, L, strip, [(0, (1, 1, 1)), (1, (3.2, 3.5, 3.4))])), p.inputs['Emission Color'])
    L(_math(N, L, 'MULTIPLY', _math(N, L, 'ADD', r, .4), .10), p.inputs['Emission Strength'])
    p.inputs['Roughness'].default_value = .7; _glazed(p); return m


@material('bd_shop')
def shop():
    """Shop window: warm interior with shelves and dark goods, a few coloured items, all behind glass."""
    m, N, L, p = _new('bd_shop')
    r = _rand(N, L); u, v, uv = _uv(N, L); q = _room(N, L, r, uv, 2.4)
    tone = _ramp(N, L, q, [(.2, (.012, .010, .010)), (.42, (.07, .045, .03)), (.6, (.30, .20, .12)), (.74, (.62, .48, .33)), (.9, (.95, .85, .68))])
    t = N.new('ShaderNodeTexVoronoi'); t.distance = 'CHEBYCHEV'; t.inputs['Scale'].default_value = 4.2; L(uv, t.inputs['Vector'])
    h = N.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = .55; h.inputs['Value'].default_value = 1.3; L(t.outputs['Color'], h.inputs['Color'])
    c = _mul(N, L, tone, h.outputs[0], .45)
    L(c, p.inputs['Base Color']); L(c, p.inputs['Emission Color'])
    L(_math(N, L, 'MULTIPLY', _math(N, L, 'ADD', r, .1), 1.1), p.inputs['Emission Strength'])
    p.inputs['Roughness'].default_value = .6; _glazed(p); return m


@material('bd_fin')
def fin():
    """Pale anodised mullions: satin, streaked with soot."""
    m, N, L, p = _new('bd_fin')
    c = _mul(N, L, _ramp(N, L, _rand(N, L), [(0, (.40, .40, .39)), (1, (.52, .515, .50))]), _ramp(N, L, _noise(N, L, 2.2, 6, (3, 3, .25)), [(.28, (.62,) * 3), (.62, (1, 1, 1))]))
    L(c, p.inputs['Base Color']); p.inputs['Metallic'].default_value = .12; p.inputs['Roughness'].default_value = .42; return m


@material('bd_zinc', 'bd_copper')
def zinc(name):
    m, N, L, p = _new(name)
    base = [(.0, (.27, .30, .33)), (.5, (.42, .46, .50)), (1, (.56, .59, .62))] if name == 'bd_zinc' else [(0, (.10, .20, .17)), (.5, (.20, .36, .30)), (1, (.30, .46, .40))]
    n = _noise(N, L, 1.1, 8, (1, 1, .35))
    c = _mul(N, L, _ramp(N, L, n, base), _ramp(N, L, _rand(N, L), [(0, (.78, .78, .78)), (1, (1, 1, 1))]))
    L(c, p.inputs['Base Color']); p.inputs['Metallic'].default_value = .55 if name == 'bd_zinc' else .1
    L(_ramp(N, L, _noise(N, L, 4, 6), [(.3, (.38,) * 3), (.7, (.62,) * 3)]), p.inputs['Roughness']); return m


def _stripe(name, a, b, pitch=.6):
    m, N, L, p = _new(name)
    u, v, _ = _uv(N, L); f = _math(N, L, 'FRACT', _math(N, L, 'DIVIDE', u, pitch), 0)
    c = _ramp(N, L, f, [(0, a), (.5, b)], 'CONSTANT')
    L(_mul(N, L, c, _ramp(N, L, _noise(N, L, 1.5), [(.3, (.6,) * 3), (.65, (1, 1, 1))])), p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = .85; return m


@material('bd_awning_red')
def aw1(): return _stripe('bd_awning_red', (.34, .03, .025), (.62, .56, .47))
@material('bd_awning_green')
def aw2(): return _stripe('bd_awning_green', (.02, .11, .06), (.02, .13, .07))
@material('bd_awning_navy')
def aw3(): return _stripe('bd_awning_navy', (.02, .035, .09), (.55, .55, .5), .8)
@material('bd_awning_black')
def aw4(): return _stripe('bd_awning_black', (.018, .018, .02), (.018, .018, .02))


def _sign(name, col, glow, rough=.45):
    m, N, L, p = _new(name)
    c = _mul(N, L, _ramp(N, L, _noise(N, L, .7, 6), [(.3, tuple(k * .72 for k in col)), (.62, col)]), _ramp(N, L, _noise(N, L, 5, 4, (1, 1, .2)), [(.25, (.8,) * 3), (.5, (1, 1, 1))]))
    L(c, p.inputs['Base Color']); L(c, p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = glow
    p.inputs['Roughness'].default_value = rough; return m


SIGNS = {'bd_sign_yellow': ((.82, .47, .035), .12), 'bd_sign_red': ((.55, .022, .03), .12), 'bd_sign_black': ((.012, .012, .016), 0), 'bd_sign_white': ((.86, .86, .84), .38),
         'bd_sign_green': ((.02, .30, .16), .45), 'bd_sign_blue': ((.02, .10, .42), .35), 'bd_sign_cream': ((.66, .58, .42), .15), 'bd_sign_teal': ((.03, .24, .27), .08)}


@material(*SIGNS)
def sign(name): return _sign(name, *SIGNS[name])


@material('bd_ghost')
def ghost():
    """Faded painted advertisement: patchy limewash letters that let the brick show through."""
    m, N, L, p = _new('bd_ghost')
    p.inputs['Base Color'].default_value = (.42, .37, .29, 1); p.inputs['Roughness'].default_value = .9
    L(_ramp(N, L, _noise(N, L, 3.2, 9), [(.38, (.04,) * 3), (.66, (.62,) * 3)]), p.inputs['Alpha']); return m


def _tinted(src, name, mul):
    """A base-library brick with a colour multiply in front of its Principled: same courses, different clay."""
    from lib import materials
    fn = materials.REG[src]; m = fn(src) if fn.__code__.co_argcount else fn(); t = m.node_tree; p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); s = p.inputs['Base Color']
    n = t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = 'MULTIPLY'; i = [q for q in n.inputs if q.enabled]; i[0].default_value = 1; i[2].default_value = (*mul, 1)
    if s.links: t.links.new(s.links[0].from_socket, i[1])
    else: i[1].default_value = s.default_value
    t.links.new(next(o for o in n.outputs if o.enabled), s); m.name = name; return m


@material('bd_brick_mid')
def brick_mid(): return _tinted('brick_grey', 'bd_brick_mid', (1.18, 1.0, .88))
@material('bd_brick_pale')
def brick_pale(): return _tinted('brick_grey', 'bd_brick_pale', (1.75, 1.58, 1.40))
