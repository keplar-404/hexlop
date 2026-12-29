"""Shaders that only the roof kit uses: radome plastic, pipe insulation, tarps, cardboard, leaves, paper, puddles, stains."""
import bpy
from lib import materials
from lib.materials import material


class _B:
    """Tiny node-graph builder."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.N, self.L = self.m.node_tree.nodes, self.m.node_tree.links
        self.bsdf = next(n for n in self.N if n.type == 'BSDF_PRINCIPLED')
        self.out = next(n for n in self.N if n.type == 'OUTPUT_MATERIAL')
        self.pos = self.N.new('ShaderNodeNewGeometry').outputs['Position']
        a = self.N.new('ShaderNodeAttribute')
        a.attribute_name = 'rnd'
        o = self.N.new('ShaderNodeObjectInfo')
        self.rnd = self.math('FRACT', self.math('ADD', a.outputs['Fac'], o.outputs['Random']))

    def put(self, sock, v):
        if hasattr(v, 'links'):
            self.L.new(v, sock)
        else:
            sock.default_value = v

    def math(self, op, a, b=0., clamp=False):
        n = self.N.new('ShaderNodeMath')
        n.operation, n.use_clamp = op, clamp
        self.put(n.inputs[0], a)
        self.put(n.inputs[1], b)
        return n.outputs[0]

    def noise(self, scale, detail=4, rough=.55, vec=None, dist=0.):
        n = self.N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value = scale, detail
        n.inputs['Roughness'].default_value, n.inputs['Distortion'].default_value = rough, dist
        self.L.new(vec or self.pos, n.inputs['Vector'])
        return next(o for o in n.outputs if o.type == 'VALUE')

    def scaled(self, x, y, z):
        n = self.N.new('ShaderNodeVectorMath')
        n.operation = 'MULTIPLY'
        self.L.new(self.pos, n.inputs[0])
        n.inputs[1].default_value = (x, y, z)
        return n.outputs[0]

    def ramp(self, fac, *stops):
        n = self.N.new('ShaderNodeValToRGB')
        e = n.color_ramp.elements
        while len(e) < len(stops):
            e.new(.5)
        for el, (p, c) in zip(e, stops):
            el.position, el.color = p, (*(c if isinstance(c, tuple) else (c, c, c)), 1)
        self.put(n.inputs[0], fac)
        return n.outputs[0]

    def mix(self, fac, a, b, mode='MIX'):
        n = self.N.new('ShaderNodeMix')
        n.data_type, n.blend_type = 'RGBA', mode
        ins = [s for s in n.inputs if s.enabled]
        for s, v in zip(ins[-3:], (fac, a, b)):
            self.put(s, (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v)
        return next(o for o in n.outputs if o.enabled)

    def bump(self, h, strength=.3, dist=.02):
        n = self.N.new('ShaderNodeBump')
        n.inputs['Strength'].default_value, n.inputs['Distance'].default_value = strength, dist
        self.L.new(h, n.inputs['Height'])
        self.L.new(n.outputs[0], self.bsdf.inputs['Normal'])

    def set(self, **k):
        for a, v in k.items():
            self.put(self.bsdf.inputs[{'color': 'Base Color', 'rough': 'Roughness', 'metal': 'Metallic', 'alpha': 'Alpha', 'trans': 'Transmission Weight'}[a]],
                     (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v)
        return self.m


@material('kit_radome')
def radome():
    b = _B('kit_radome')
    streak = b.ramp(b.noise(1., 6, .62, b.scaled(9, 9, .8)), (.42, 0.), (.75, 1.))
    c = b.mix(b.math('MULTIPLY', b.rnd, .5), (.74, .74, .70), (.60, .61, .59))
    c = b.mix(b.math('MULTIPLY', streak, .55), c, (.33, .31, .27))
    b.bump(b.noise(40), .05)
    return b.set(color=c, rough=.42)


@material('kit_insul')
def insul():
    """Canvas / foil jacketed pipe insulation, grimy."""
    b = _B('kit_insul')
    n = b.noise(6., 6, .65)
    c = b.mix(b.ramp(b.rnd, (.45, 0.), (.55, 1.)), (.52, .50, .45), (.44, .45, .46))
    c = b.mix(b.ramp(n, (.45, 0.), (.7, .75)), c, (.16, .14, .12))
    b.bump(b.noise(14, 5), .5, .02)
    return b.set(color=c, rough=.55, metal=.25)


def _tarp(name, a, d):
    b = _B(name)
    n = b.noise(3.5, 6, .6)
    c = b.mix(b.ramp(n, (.35, 0.), (.75, 1.)), a, d)
    c = b.mix(b.ramp(b.noise(22, 4), (.6, 0.), (.75, .5)), c, (.35, .34, .30))
    b.bump(b.noise(26, 4, .6, dist=1.5), .35, .02)
    return b.set(color=c, rough=.34)


@material('kit_tarp_blue')
def tarp_blue(): return _tarp('kit_tarp_blue', (.016, .062, .17), (.045, .11, .21))


@material('kit_tarp_green')
def tarp_green(): return _tarp('kit_tarp_green', (.03, .10, .06), (.08, .16, .10))


@material('kit_tarp_grey')
def tarp_grey(): return _tarp('kit_tarp_grey', (.30, .30, .29), (.18, .18, .18))


@material('kit_cardboard')
def cardboard():
    b = _B('kit_cardboard')
    c = b.mix(b.rnd, (.27, .19, .12), (.19, .14, .09))
    c = b.mix(b.ramp(b.noise(7, 5), (.5, 0.), (.75, .7)), c, (.11, .08, .06))
    return b.set(color=c, rough=.9)


@material('kit_leaf')
def leaf():
    b = _B('kit_leaf')
    return b.set(color=b.ramp(b.rnd, (0., (.17, .09, .03)), (.35, (.28, .16, .05)), (.65, (.12, .07, .04)), (1., (.20, .17, .06))), rough=.75)


@material('kit_paper')
def paper():
    b = _B('kit_paper')
    c = b.ramp(b.rnd, (0., (.72, .71, .66)), (.4, (.60, .56, .47)), (.7, (.70, .70, .70)), (.86, (.45, .10, .07)), (1., (.10, .22, .42)))
    return b.set(color=b.mix(b.ramp(b.noise(30, 3), (.5, 0.), (.8, .6)), c, (.28, .25, .2)), rough=.8)


def _decal(b, inner, outer, scale, amount):
    """Irregular blot from unit UVs: opaque centre breaking up toward the rim."""
    uv = b.N.new('ShaderNodeUVMap')
    sep = b.N.new('ShaderNodeSeparateXYZ')
    b.L.new(uv.outputs[0], sep.inputs[0])
    x, y = (b.math('SUBTRACT', sep.outputs[i], .5) for i in (0, 1))
    r = b.math('SQRT', b.math('ADD', b.math('MULTIPLY', x, x), b.math('MULTIPLY', y, y)))
    e = b.math('ADD', b.math('MULTIPLY', r, 2.), b.math('MULTIPLY', b.math('SUBTRACT', b.noise(scale, 7, .62), .5), amount))
    n = b.N.new('ShaderNodeMapRange')
    n.interpolation_type = 'SMOOTHSTEP'
    for k, v in zip(('From Min', 'From Max', 'To Min', 'To Max'), (inner, outer, 1., 0.)):
        n.inputs[k].default_value = v
    b.L.new(e, n.inputs['Value'])
    return n.outputs[0]


@material('kit_puddle')
def puddle():
    b = _B('kit_puddle')
    a = _decal(b, .55, .66, 1.6, 1.1)
    b.bump(b.noise(5, 2), .03, .02)
    return b.set(color=(.022, .021, .019), rough=.045, alpha=b.math('MULTIPLY', a, .9))


@material('kit_stain')
def stain():
    """Dried-out pond ring / rust and dirt run-off."""
    b = _B('kit_stain')
    a = _decal(b, .25, .95, 2.6, 1.3)
    c = b.mix(b.rnd, (.055, .048, .04), (.14, .075, .04))
    k = b.ramp(b.noise(9, 6, .7), (.35, .15), (.7, .7))
    return b.set(color=c, rough=.85, alpha=b.math('MULTIPLY', a, k))


def _tinted(src, gain, sat=1., streak=.7):
    """Copy of a base material with its final base colour graded and rain-streaked (keeps every texture and bump of the original)."""
    m0 = bpy.data.materials.get(src) or materials.make(src)
    if m0 is None:
        return None
    m = m0.copy()
    N, L = m.node_tree.nodes, m.node_tree.links
    s = next(n for n in N if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']
    h, g = N.new('ShaderNodeHueSaturation'), N.new('ShaderNodeMix')
    g.data_type, g.blend_type = 'RGBA', 'MULTIPLY'
    ins = [k for k in g.inputs if k.enabled]
    ins[0].default_value = 1.
    h.inputs['Saturation'].default_value, h.inputs['Value'].default_value = sat, 1.
    if s.is_linked:
        L.new(s.links[0].from_socket, h.inputs['Color'])
    else:
        h.inputs['Color'].default_value = s.default_value
    L.new(h.outputs[0], ins[-2])
    ins[-1].default_value = (*gain, 1)
    g.clamp_result = True
    tc, vm, nz, rp, sm = (N.new('ShaderNode' + k) for k in ('TexCoord', 'VectorMath', 'TexNoise', 'ValToRGB', 'Mix'))
    vm.operation = 'MULTIPLY'
    vm.inputs[1].default_value = (4.2, 4.2, .38)
    nz.inputs['Scale'].default_value, nz.inputs['Detail'].default_value, nz.inputs['Roughness'].default_value = 1., 6, .66
    L.new(tc.outputs['Object'], vm.inputs[0])
    L.new(vm.outputs[0], nz.inputs['Vector'])
    L.new(next(o for o in nz.outputs if o.type == 'VALUE'), rp.inputs[0])
    e = rp.color_ramp.elements
    e[0].position, e[0].color = .43, (.22, .19, .17, 1)
    e[1].position, e[1].color = .62, (1, 1, 1, 1)
    sm.data_type, sm.blend_type = 'RGBA', 'MULTIPLY'
    si = [k for k in sm.inputs if k.enabled]
    si[0].default_value = streak
    L.new(next(o for o in g.outputs if o.enabled), si[-2])
    L.new(rp.outputs[0], si[-1])
    L.new(next(o for o in sm.outputs if o.enabled), s)
    return m


@material('kit_cedar')
def cedar(): return _tinted('wood_tank', (2.15, 1.72, 1.28), sat=.9, streak=.5)


@material('kit_cedar_roof')
def cedar_roof(): return _tinted('wood_tank_roof', (1.35, 1.10, .86), sat=.95, streak=.5)


@material('kit_board')
def board():
    """Weathered loose lumber: one tone per board, no plank seams (the boards are real geometry)."""
    b = _B('kit_board')
    c = b.ramp(b.rnd, (0., (.23, .19, .15)), (.35, (.33, .26, .18)), (.6, (.19, .17, .15)), (.8, (.40, .30, .19)), (1., (.27, .25, .22)))
    c = b.mix(b.ramp(b.noise(9, 7, .7), (.45, 0.), (.72, .75)), c, (.09, .075, .06))
    b.bump(b.noise(60, 5, .7), .25, .01)
    return b.set(color=c, rough=.85)
