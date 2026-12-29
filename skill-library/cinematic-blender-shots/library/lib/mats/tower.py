"""TOWER shaders: tinted see-through glazing, blinds, streaked precast concrete, drips, louvre paint, interiors.

Variation comes from two sources: the per-face attribute 'rnd' (which part of a module) and Object Info > Random
(which instance of the module), hashed together, so two copies of one module never share pane tint or tilt.
"""
import bpy
from lib.materials import material

GLASS_TILT = .060          # radians-ish, random lean of each pane: breaks the reflection up from pane to pane
SPANDREL_TILT = .024
BLIND_PALETTE = ((.56, .57, .57), (.74, .73, .70), (.44, .47, .50), (.58, .55, .52), (.54, .53, .49), (.74, .75, .74))


class Graph:
    """Small helper so each shader reads as a few lines. Values may be sockets or constants."""

    def __init__(self, name: str) -> None:
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new('ShaderNodeOutputMaterial')

    def n(self, kind: str, inputs: dict | None = None, **props):
        node = self.t.nodes.new('ShaderNode' + kind)
        for k, v in props.items():
            setattr(node, k, v)
        for k, v in (inputs or {}).items():
            self.set(node.inputs[k], v)
        return node

    def set(self, sock, v) -> None:
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node):
            self.t.links.new(v.outputs[0], sock)
        else:
            if sock.type == 'RGBA' and len(v) == 3:
                v = (*v, 1)
            sock.default_value = v

    def math(self, op: str, a, b=0.0, clamp: bool = False):
        return self.n('Math', {0: a, 1: b}, operation=op, use_clamp=clamp).outputs[0]

    def vmath(self, op: str, a, b=(0, 0, 0)):
        return self.n('VectorMath', {0: a, 1: b}, operation=op).outputs[0]

    def remap(self, x, a: float, b: float, c: float = 0.0, d: float = 1.0):
        node = self.n('MapRange', interpolation_type='SMOOTHSTEP')
        for i, v in enumerate((x, a, b, c, d)):
            self.set(node.inputs[i], v)
        return node.outputs[0]

    def mix(self, f, a, b):
        node = self.n('Mix', data_type='RGBA')
        self.set(node.inputs[0], f)
        self.set(node.inputs[6], a)
        self.set(node.inputs[7], b)
        return node.outputs[2]

    def hash(self, salt: float = 0.0):
        """White noise node keyed on (part, instance): outputs[0] value 0..1, outputs[1] colour."""
        a = self.n('Attribute', attribute_name='rnd').outputs['Fac']
        o = self.n('ObjectInfo').outputs['Random']
        v = self.n('CombineXYZ', {0: a, 1: o, 2: salt}).outputs[0]
        return self.n('TexWhiteNoise', {'Vector': v}, noise_dimensions='3D')

    def noise(self, vec, scale: float, detail: float = 4.0, rough: float = .55):
        node = self.n('TexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough})
        return node.outputs[0]

    def pos(self, sx: float = 1, sy: float = 1, sz: float = 1):
        return self.vmath('MULTIPLY', self.n('NewGeometry').outputs['Position'], (sx, sy, sz))

    def done(self, shader) -> bpy.types.Material:
        self.set(self.out.inputs[0], shader)
        return self.m


# ------------------------------------------------------------------------------------------------- glazing
@material('tower_glass')
def tower_glass(name: str) -> bpy.types.Material:
    g = Graph(name)
    h, h2 = g.hash(.13), g.hash(.71)
    lean = g.vmath('SCALE', g.vmath('SUBTRACT', h.outputs[1], (.5, .5, .5)))
    lean.node.inputs[3].default_value = GLASS_TILT
    normal = g.vmath('NORMALIZE', g.vmath('ADD', g.n('NewGeometry').outputs['Normal'], lean))
    ripple = g.noise(g.vmath('ADD', g.pos(1, 1, .35), g.vmath('SCALE', h.outputs[1])), .9, 1.5)
    bump = g.n('Bump', {'Height': ripple, 'Distance': .030, 'Strength': 1.0, 'Normal': normal}).outputs[0]
    # tint per pane: most blue-grey, a few replaced lites greener / clearer
    tint = g.mix(h2.outputs[0], (.34, .41, .48), (.50, .55, .58))
    refl = g.mix(h.outputs[0], (.66, .76, .92), (.90, .88, .86))
    dirt = g.noise(g.pos(2.4, 2.4, .9), 1.1, 6, .6)
    sharp = g.n('BsdfGlossy', {'Color': refl, 'Roughness': g.remap(dirt, .45, .75, .055, .15), 'Normal': bump})
    haze = g.n('BsdfGlossy', {'Color': (.62, .74, .95), 'Roughness': .45, 'Normal': bump})      # wide lobe: the only way the sky reaches a pane seen from above
    gloss = g.n('MixShader', {0: .32, 1: sharp, 2: haze})
    clear = g.n('BsdfTransparent', {'Color': tint})
    fac = g.n('Fresnel', {'IOR': 2.35, 'Normal': bump}).outputs[0]
    glass = g.n('MixShader', {0: fac, 1: clear, 2: gloss})
    # blue-grey coating and city film: gives every pane the same muted body colour
    film = g.n('BsdfDiffuse', {'Color': (.145, .185, .255)})
    weight = g.math('ADD', g.remap(dirt, .35, .80, .21, .37), g.math('MULTIPLY', g.math('SUBTRACT', h2.outputs[0], .5), .28))
    body = g.n('MixShader', {0: weight, 1: glass, 2: film})
    # about one pane in five carries a soft stretched glint of a sunlit front across the avenue; they gather in clusters
    glint = g.hash(.29)
    cluster = g.remap(g.noise(g.pos(), .045, 2), .36, .62, .25, 1)
    streak = g.remap(g.noise(g.vmath('ADD', g.pos(1, 1, .30), g.vmath('SCALE', h.outputs[1])), 1.25, 3), .50, .68)
    amount = g.math('MULTIPLY', g.math('MULTIPLY', g.math('GREATER_THAN', h.outputs[0], .76), streak), g.math('MULTIPLY', cluster, g.remap(glint.outputs[0], 0, 1, .06, .10)))
    colour = g.mix(g.math('GREATER_THAN', h2.outputs[0], .74), (.50, .52, .54), (.55, .42, .38))
    m = g.done(g.n('AddShader', {0: body, 1: g.n('Emission', {'Color': colour, 'Strength': amount})}))
    m.cycles.emission_sampling = 'NONE'
    return m


@material('tower_spandrel')
def tower_spandrel(name: str) -> bpy.types.Material:
    """Opaque back-painted glass / enamelled panel between the window bands."""
    g = Graph(name)
    h = g.hash(.37)
    lean = g.vmath('SCALE', g.vmath('SUBTRACT', h.outputs[1], (.5, .5, .5)))
    lean.node.inputs[3].default_value = SPANDREL_TILT
    normal = g.vmath('NORMALIZE', g.vmath('ADD', g.n('NewGeometry').outputs['Normal'], lean))
    streak = g.noise(g.pos(2.2, 2.2, .8), 1.1, 6)
    base = g.mix(h.outputs[0], (.050, .065, .082), (.078, .096, .114))
    base = g.mix(g.remap(streak, .45, .80, 0, .15), base, (.125, .134, .142))
    rough = g.remap(streak, .35, .75, .22, .45)
    return g.done(g.n('BsdfPrincipled', {'Base Color': base, 'Roughness': rough, 'IOR': 1.45, 'Specular IOR Level': .3, 'Normal': normal}))


@material('tower_metal', 'tower_metal_light', 'tower_metal_dark')
def tower_metal(name: str) -> bpy.types.Material:
    """Window framing: plain = mid blue-grey paint, light = worn aluminium, dark = shadow gaps, gutters and anything meant to vanish."""
    g = Graph(name)
    h = g.hash(.9)
    d = g.noise(g.pos(7, 7, .9), 1.5, 5)
    a, b, soot, metal = {
        'tower_metal': ((.100, .110, .128), (.155, .165, .185), (.085, .087, .090), .15),
        'tower_metal_light': ((.200, .203, .205), (.285, .285, .280), (.13, .125, .115), .35),
        'tower_metal_dark': ((.085, .084, .083), (.15, .146, .14), (.17, .15, .125), .55)}[name]
    base = g.mix(g.remap(d, .45, .8, 0, .5), g.mix(h.outputs[0], a, b), soot)
    return g.done(g.n('BsdfPrincipled', {'Base Color': base, 'Metallic': metal, 'Roughness': g.remap(d, .3, .8, .34, .62)}))


@material('tower_louvre')
def tower_louvre(name: str) -> bpy.types.Material:
    g = Graph(name)
    h = g.hash(.2)
    d = g.noise(g.pos(3, 3, 1.2), 1.1, 6, .62)
    base = g.mix(h.outputs[0], (.075, .070, .062), (.115, .107, .094))
    base = g.mix(g.remap(d, .46, .80, 0, .75), base, (.040, .036, .031))
    return g.done(g.n('BsdfPrincipled', {'Base Color': base, 'Roughness': .58, 'Metallic': .15}))


# ------------------------------------------------------------------------------------------------- concrete
@material('tower_concrete', 'tower_concrete_pale', 'tower_concrete_flank')
def tower_concrete(name: str) -> bpy.types.Material:
    """Warm grey precast with tone per unit, rain runs, soot mottling, pores and board marks."""
    g = Graph(name)
    pale = name.endswith('pale')
    h = g.hash(.55)
    big = g.noise(g.pos(1, 1, .45), .35, 5, .6)
    runs = g.math('ADD', g.math('MULTIPLY', g.noise(g.pos(2.1, 2.1, .13), 1.5, 5, .6), .6), g.math('MULTIPLY', g.noise(g.pos(), .8, 4), .4))
    fine = g.noise(g.pos(), 9, 6, .68)
    pore = g.n('TexVoronoi', {'Vector': g.pos(), 'Scale': 11.0}, feature='F1').outputs[0]
    lo, hi = ((.284, .270, .245), (.376, .360, .330)) if pale else ((.175, .165, .150), (.305, .290, .262))
    if name.endswith('flank'):
        lo, hi = (.135, .124, .108), (.215, .200, .176)
    base = g.mix(g.math('ADD', g.math('MULTIPLY', h.outputs[0], .5), g.remap(big, .32, .68, 0, .5)), lo, hi)
    base = g.mix(g.remap(runs, .50, .64, 0, .62), base, (.130, .118, .102))      # dark rain runs
    base = g.mix(g.remap(runs, .45, .34, 0, .42), base, (.40, .39, .365))        # washed-clean runs / lime bloom
    base = g.mix(g.remap(fine, .50, .80, 0, .42), base, (.165, .152, .134))
    base = g.mix(g.remap(pore, .10, .03, 0, .6), base, (.085, .078, .068))       # bug holes
    z = g.n('SeparateXYZ', {0: g.pos()}).outputs[2]
    cell = g.math('DIVIDE', z, 1.186)                                            # five form panels per storey
    seam = g.math('ABSOLUTE', g.math('SUBTRACT', g.math('FRACT', cell), .5))
    tone = g.n('TexWhiteNoise', {'W': g.math('FLOOR', g.math('ADD', cell, .5))}, noise_dimensions='1D').outputs[0]
    line = g.math('MULTIPLY', g.remap(seam, .0105, .0035), g.math('MULTIPLY', g.remap(big, .40, .60, .25, 1), .62))
    grain = g.noise(g.pos(), 42, 4, .75)
    base = g.mix(g.remap(grain, .56, .72, 0, .30), base, (.12, .11, .098))
    base = g.mix(g.remap(grain, .42, .30, 0, .26), base, (.42, .41, .385))
    base = g.mix(g.math('MULTIPLY', g.remap(tone, .55, 1, 0, .16), 1), base, (.17, .16, .145))
    base = g.mix(line, base, (.095, .086, .074))
    height = g.math('ADD', g.math('MULTIPLY', fine, .5), g.remap(pore, .03, .12, 0, .5))
    height = g.math('SUBTRACT', height, line)
    bump = g.n('Bump', {'Height': height, 'Distance': .012, 'Strength': .55}).outputs[0]
    return g.done(g.n('BsdfPrincipled', {'Base Color': base, 'Roughness': .86, 'Normal': bump}))


@material('tower_drip', 'tower_drip_rust')
def tower_drip(name: str) -> bpy.types.Material:
    """Alpha stain card, UV 'unit': v=1 at the source edge, fading down."""
    g = Graph(name)
    sep = g.n('SeparateXYZ', {0: g.n('UVMap', uv_map='UVMap').outputs[0]})
    u, v = sep.outputs[0], sep.outputs[1]
    p = g.pos(4.5, 4.5, .16)
    n = g.noise(p, 2.2, 6, .62)
    tear = g.noise(g.pos(9, 9, .05), 1.4, 2)
    reach = g.remap(g.math('ADD', v, g.math('MULTIPLY', g.math('SUBTRACT', tear, .5), 1.5)), .25, 1.05)
    side = g.math('MULTIPLY', g.remap(u, 0, .16), g.remap(u, 1, .84))
    top = g.remap(v, 1.0, .985, .6, 1)
    a = g.math('MULTIPLY', g.math('MULTIPLY', g.remap(n, .42, .70), reach), g.math('MULTIPLY', side, top))
    strength, col = (.62, (.145, .070, .032)) if name.endswith('rust') else (.58, (.060, .053, .045))
    a = g.math('MULTIPLY', a, strength)
    d = g.n('BsdfDiffuse', {'Color': col})
    return g.done(g.n('MixShader', {0: a, 1: g.n('BsdfTransparent'), 2: d}))


# ------------------------------------------------------------------------------------------------- behind the glass
@material('tower_blind')
def tower_blind(name: str) -> bpy.types.Material:
    g = Graph(name)
    h = g.hash(.44)
    ramp = g.n('ValToRGB', {0: h.outputs[0]})
    r = ramp.color_ramp
    r.interpolation = 'CONSTANT'
    while len(r.elements) < len(BLIND_PALETTE):
        r.elements.new(.5)
    for i, c in enumerate(BLIND_PALETTE):
        r.elements[i].position = i / len(BLIND_PALETTE)
        r.elements[i].color = (*c, 1)
    stain = g.noise(g.pos(1.2, 1.2, 2.5), 1.4, 4)
    base = g.mix(g.remap(stain, .5, .8, 0, .35), ramp.outputs[0], (.20, .19, .175))
    fold = g.noise(g.pos(9, 9, .12), 1.0, 2)                       # soft vertical folds, so a roller blind is not a flat card
    base = g.mix(g.remap(fold, .38, .62, 0, 1), base, g.vmath('MULTIPLY', base, (.80, .80, .81)))
    d = g.n('BsdfDiffuse', {'Color': base})
    t = g.n('BsdfTranslucent', {'Color': base})
    glow = g.n('Emission', {'Color': base, 'Strength': .10})      # room side bounce we do not trace
    return g.done(g.n('AddShader', {0: g.n('MixShader', {0: .25, 1: d, 2: t}), 1: glow}))


def _room(name: str, strength: float, tint: tuple[float, float, float]) -> bpy.types.Material:
    g = Graph(name)
    h = g.hash(.66)
    base = g.mix(h.outputs[0], (.18, .18, .18), (.34, .32, .29))
    d = g.n('BsdfDiffuse', {'Color': base})
    if strength <= 0:
        return g.done(d)
    e = g.n('Emission', {'Color': g.vmath('MULTIPLY', base, tint), 'Strength': strength})
    m = g.done(g.n('AddShader', {0: d, 1: e}))
    m.cycles.emission_sampling = 'NONE'          # visible glow only; hundreds of rooms must not join the light tree
    return m


@material('tower_room')
def tower_room(name: str) -> bpy.types.Material:
    return _room(name, .12, (.75, .85, 1.0))


@material('tower_room_lit')
def tower_room_lit(name: str) -> bpy.types.Material:
    return _room(name, .34, (1.0, .90, .74))


@material('tower_lamp')
def tower_lamp(name: str) -> bpy.types.Material:
    g = Graph(name)
    m = g.done(g.n('Emission', {'Color': (1.0, .84, .62), 'Strength': 5.0}))
    m.cycles.emission_sampling = 'NONE'
    return m


@material('tower_lobby_lamp')
def tower_lobby_lamp(name: str) -> bpy.types.Material:
    g = Graph(name)
    return g.done(g.n('Emission', {'Color': (1.0, .78, .52), 'Strength': 14.0}))


@material('tower_granite')
def tower_granite(name: str) -> bpy.types.Material:
    g = Graph(name)
    h = g.hash(.3)
    sp = g.noise(g.pos(), 60, 3, .7)
    base = g.mix(h.outputs[0], (.15, .14, .135), (.23, .215, .20))
    base = g.mix(g.remap(sp, .45, .65, 0, .5), base, (.33, .31, .29))
    return g.done(g.n('BsdfPrincipled', {'Base Color': base, 'Roughness': .28}))


@material('tower_rail')
def tower_rail(name: str) -> bpy.types.Material:
    """Cream painted steel of the parapet rail and its blocks: chalked, rust specks, soot."""
    g = Graph(name)
    h = g.hash(.8)
    d = g.noise(g.pos(), 3.2, 7, .66)
    s = g.noise(g.pos(), 17, 5, .6)
    base = g.mix(h.outputs[0], (.60, .555, .475), (.72, .675, .585))
    base = g.mix(g.remap(d, .48, .74, 0, .7), base, (.30, .265, .215))
    base = g.mix(g.remap(s, .62, .72, 0, .85), base, (.155, .075, .035))
    return g.done(g.n('BsdfPrincipled', {'Base Color': base, 'Roughness': .52}))


@material('tower_chrome')
def tower_chrome(name: str) -> bpy.types.Material:
    g = Graph(name)
    d = g.noise(g.pos(), 6, 5)
    return g.done(g.n('BsdfPrincipled', {'Base Color': (.62, .62, .62), 'Metallic': 1.0, 'Roughness': g.remap(d, .3, .8, .16, .42)}))


@material('tower_panel')
def tower_panel(name: str) -> bpy.types.Material:
    """Ribbed galvanised lining of the roof well, dull and stained."""
    g = Graph(name)
    h = g.hash(.5)
    d = g.noise(g.pos(2.5, 2.5, .5), 1.5, 6, .62)
    base = g.mix(h.outputs[0], (.17, .175, .18), (.27, .27, .265))
    base = g.mix(g.remap(d, .45, .78, 0, .7), base, (.11, .085, .06))
    return g.done(g.n('BsdfPrincipled', {'Base Color': base, 'Metallic': .4, 'Roughness': .55}))


@material('tower_leaf')
def tower_leaf(name: str) -> bpy.types.Material:
    g = Graph(name)
    base = g.mix(g.hash(.1).outputs[0], (.045, .085, .025), (.11, .16, .05))
    return g.done(g.n('BsdfPrincipled', {'Base Color': base, 'Roughness': .5}))
