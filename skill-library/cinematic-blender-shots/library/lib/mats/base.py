"""BASE MATERIAL LIBRARY (lookdev). All names listed in BRIEF.md. Maps come from lib/textures.py (shared by every material).

How the shaders read your geometry
  UVMap   metres (automatic). Walls: v runs up, so brick courses and run-off follow it. Tanks/pipes: v runs along the axis.
  rnd     per-part random: shifts tone, offsets the tile by whole bricks, picks blind / curtain / light for a window.
  Object Random (differs per instance) is added to rnd, so instanced windows and units differ even though they share one mesh.
  World position: large breakup, dirt and run-off are world anchored on masonry, roofs and ground; metals and wood use UVs, so moving parts do not swim.
  Horizontal faces get no vertical run-off.
Glass: every glass polygon = one pane. tag_panes() writes a corner attribute 'pane' (pane-local position and size, pane hash), used for blinds,
  curtains, parallax rooms and the tilt of each pane. It runs by itself before each render (render_init handler); calling it yourself is harmless.
"""
import os
import bpy
import numpy as np
from lib.core import ROOT
from lib.materials import material
from lib.textures import TILE

# ================================================================== node DSL
class F:
    """Float expression: operators build Math nodes."""
    __slots__ = ('g', 's')
    def __init__(self, g, s): self.g = g; self.s = s
    def _m(self, op, b=None, c=None, clamp=False): return self.g.math(op, self, b, c, clamp)
    def __add__(self, o): return self._m('ADD', o)
    __radd__ = __add__
    def __mul__(self, o): return self._m('MULTIPLY', o)
    __rmul__ = __mul__
    def __sub__(self, o): return self._m('SUBTRACT', o)
    def __rsub__(self, o): return self.g.math('SUBTRACT', o, self)
    def __truediv__(self, o): return self._m('DIVIDE', o)
    def __rtruediv__(self, o): return self.g.math('DIVIDE', o, self)
    def __pow__(self, o): return self._m('POWER', o)
    def __gt__(self, o): return self._m('GREATER_THAN', o)
    def __lt__(self, o): return self._m('LESS_THAN', o)
    def abs(self): return self._m('ABSOLUTE')
    def floor(self): return self._m('FLOOR')
    def frac(self): return self._m('FRACT')
    def sat(self): return self._m('ADD', 0.0, clamp=True)
    def min(self, o): return self._m('MINIMUM', o)
    def max(self, o): return self._m('MAXIMUM', o)
    def ss(self, a, b):
        """smoothstep from a to b, 0..1"""
        n = self.g.node('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); self.g.put(n.inputs[0], self); self.g.put(n.inputs[1], a); self.g.put(n.inputs[2], b)
        return F(self.g, n.outputs[0])

class G:
    """One material under construction."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree; self.t.nodes.clear(); self.c = {}
    def node(self, kind, **kw):
        n = self.t.nodes.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def put(self, sock, v):
        if isinstance(v, F): v = v.s
        if hasattr(v, 'is_output'): self.t.links.new(v, sock)
        elif v is not None: sock.default_value = (*v, 1) if isinstance(v, (tuple, list)) and len(v) == 3 and len(sock.default_value) == 4 else v
    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.node('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None: self.put(n.inputs[i], v)
        return F(self, n.outputs[0])
    def vmath(self, op, a, b=None, out=0):
        n = self.node('ShaderNodeVectorMath', operation=op); self.put(n.inputs[0], a)
        if b is not None: self.put(n.inputs['Scale' if op == 'SCALE' else 1], b)
        return F(self, n.outputs['Value']) if op in ('DOT_PRODUCT', 'LENGTH', 'DISTANCE') else n.outputs[0]
    def xyz(self, x=0.0, y=0.0, z=0.0):
        n = self.node('ShaderNodeCombineXYZ'); [self.put(n.inputs[i], v) for i, v in enumerate((x, y, z))]; return n.outputs[0]
    def sep(self, v):
        n = self.node('ShaderNodeSeparateXYZ'); self.put(n.inputs[0], v); return [F(self, o) for o in n.outputs]
    def mix(self, a, b, t, mode='MIX'):
        """colour mix"""
        n = self.node('ShaderNodeMix', data_type='RGBA', blend_type=mode, clamp_factor=True)
        self.put(n.inputs[0], t); self.put(n.inputs[6], a); self.put(n.inputs[7], b); return n.outputs[2]
    def fmix(self, a, b, t):
        n = self.node('ShaderNodeMix', data_type='FLOAT'); self.put(n.inputs[0], t); self.put(n.inputs[2], a); self.put(n.inputs[3], b); return F(self, n.outputs[0])
    def ramp(self, t, stops, smooth=False):
        n = self.node('ShaderNodeValToRGB'); e = n.color_ramp.elements; n.color_ramp.interpolation = 'EASE' if smooth else 'LINEAR'
        e.remove(e[1]); e[0].position = stops[0][0]; e[0].color = (*stops[0][1], 1)
        for p, c in stops[1:]: k = e.new(p); k.color = (*c, 1)
        self.put(n.inputs[0], t); return n.outputs[0]
    def scale(self, col, f): return self.vmath('SCALE', col, f)
    def noise(self, vec, scale, detail=2, dim='3D'):
        n = self.node('ShaderNodeTexNoise', noise_dimensions=dim); self.put(n.inputs['Vector'], vec); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; return n
    def white(self, vec):
        n = self.node('ShaderNodeTexWhiteNoise', noise_dimensions='3D'); self.put(n.inputs[0], vec); return F(self, n.outputs['Value']), self.sep(n.outputs['Color'])
    def once(self, key, fn):
        if key not in self.c: self.c[key] = fn()
        return self.c[key]
    # ---- geometry inputs
    @property
    def geo(self): return self.once('geo', lambda: self.node('ShaderNodeNewGeometry'))
    @property
    def uv(self): return self.once('uv', lambda: self.node('ShaderNodeUVMap', uv_map='UVMap').outputs[0])
    @property
    def P(self): return self.once('P', lambda: self.sep(self.geo.outputs['Position']))
    @property
    def r(self):
        """per part AND per instance random"""
        def f():
            a = self.node('ShaderNodeAttribute', attribute_type='GEOMETRY', attribute_name='rnd'); o = self.node('ShaderNodeObjectInfo')
            return (F(self, a.outputs['Fac']) + F(self, o.outputs['Random']) * 7.317).frac()
        return self.once('r', f)
    def rr(self, k): return self.once(('rr', k), lambda: (self.r * (37.17 + 29.31 * k) + .137 * k).frac())
    @property
    def flat(self):
        """1 on horizontal faces"""
        return self.once('flat', lambda: self.sep(self.geo.outputs['True Normal'])[2].abs() > .6)
    @property
    def wuv(self):
        """world metres: (along wall, z) on walls, (x, y) on flat faces"""
        def f():
            x, y, z = self.P; return self.xyz(self.fmix(x * .83 + y * 1.07, x, self.flat), self.fmix(z, y, self.flat))
        return self.once('wuv', f)
    def scatter(self, tile, step):
        """world metres, with every tile-sized cell shifted by whole steps (roof sheets, pavement flags): joints still line up, nothing repeats"""
        x, y, _ = self.sep(self.wuv); _, (a, b, _) = self.white(self.xyz((x / tile + .0003).floor(), (y / tile + .0003).floor(), 2.0)); n = 64
        return self.xyz(x + (a * n).floor() * step, y + (b * n).floor() * step)
    def uvr(self, du=1.0, dv=1.0, nu=26, nv=10):
        """uv shifted per part by whole modules (du, dv), so coursing still lines up but no two parts show the same bricks"""
        return self.vmath('ADD', self.uv, self.xyz((self.r * nu).floor() * du, (self.rr(1) * nv).floor() * dv))
    # ---- maps
    def img(self, name, vec, tile=None, aspect=1.0, shift=(0, 0), rot=0.0):
        """(R, G, B) of a shared map; vec in metres. rot (radians) keeps isotropic maps from repeating along the building axes."""
        s = 1 / (tile or TILE[name]); q = self.node('ShaderNodeMapping', vector_type='POINT'); self.put(q.inputs['Vector'], vec); q.inputs['Scale'].default_value = (s, s * aspect, 1)
        q.inputs['Rotation'].default_value = (0, 0, rot); q.inputs['Location'].default_value = (*shift, 0); v = q.outputs[0]
        n = self.node('ShaderNodeTexImage', image=image(name), interpolation='Linear'); self.put(n.inputs[0], v)
        c = self.node('ShaderNodeSeparateColor'); self.t.links.new(n.outputs[0], c.inputs[0]); return [F(self, o) for o in c.outputs]
    def grime(self, tile, vec=None, shift=(0, 0)): return self.once(('gr', tile, shift, vec is None), lambda: self.img('grime', vec or self.wuv, tile, 1, shift, .4 + tile * 2.399))
    def streak(self, tile=8.0, vec=None):
        """run-off masks, zero on flat faces"""
        def f(): a = self.img('streaks', vec or self.wuv, tile, .5); w = 1 - self.flat; return [k * w for k in a]
        return self.once(('st', tile, vec is None), f)
    def bump(self, height, dist, normal=None, strength=1.0):
        n = self.node('ShaderNodeBump'); self.put(n.inputs['Strength'], strength); n.inputs['Distance'].default_value = dist
        self.put(n.inputs['Height'], height)
        if normal is not None: self.put(n.inputs['Normal'], normal)
        return n.outputs[0]
    def done(self, col, rough=.8, metal=0.0, ior=1.45, normal=None, emit=None, emit_s=1.0, coat=None, spec=None):
        b = self.node('ShaderNodeBsdfPrincipled'); o = self.node('ShaderNodeOutputMaterial'); I = b.inputs
        self.put(I['Base Color'], col); self.put(I['Roughness'], rough); self.put(I['Metallic'], metal); self.put(I['IOR'], ior)
        if normal is not None: self.put(I['Normal'], normal)
        if emit is not None: self.put(I['Emission Color'], emit); self.put(I['Emission Strength'], emit_s)
        if coat is not None: self.put(I['Coat Weight'], coat); self.put(I['Coat Roughness'], .06)
        if spec is not None: self.put(I['Specular IOR Level'], spec)
        self.t.links.new(b.outputs[0], o.inputs[0]); return self.m

def image(name):
    i = bpy.data.images.get('tex_' + name)
    if i is None:
        i = bpy.data.images.load(os.path.join(ROOT, 'textures', name + '.png')); i.name = 'tex_' + name; i.colorspace_settings.name = 'Non-Color'
    return i

RUST = (.17, .066, .026); SOOT = (.030, .029, .030)

# ================================================================== masonry
BRICKS = {                      # tone ramp: burnt, mid, pale;  mortar;  soot amount
    'brick_tan':   ([(0, (.085, .041, .019)), (.30, (.212, .108, .048)), (.55, (.310, .168, .076)), (.80, (.395, .236, .118)), (1, (.49, .330, .188))], (.275, .208, .140), .50),
    'brick_brown': ([(0, (.045, .028, .021)), (.30, (.110, .064, .043)), (.55, (.170, .100, .066)), (.80, (.245, .155, .105)), (1, (.34, .24, .17))], (.24, .21, .175), .60),
    'brick_red':   ([(0, (.060, .022, .016)), (.30, (.175, .060, .038)), (.55, (.255, .092, .058)), (.80, (.330, .145, .095)), (1, (.40, .22, .16))], (.32, .28, .235), .55),
    'brick_grey':  ([(0, (.060, .058, .057)), (.30, (.150, .143, .136)), (.55, (.220, .210, .198)), (.80, (.300, .288, .272)), (1, (.40, .385, .36))], (.27, .26, .245), .55),
}
def weather(g, col, soot=.5, rust=.2, pale=.15, base=True):
    """Shared ageing for vertical masonry: macro tone, soot clouds, run-off, rust trails, lime bloom, street splash zone."""
    a = g.grime(23.0); b = g.grime(6.3, shift=(.37, .11)); s = g.streak()
    d = (b[1].ss(.50, .86) * .55 + a[1].ss(.46, .80) * .5 + s[0] * .75) * soot
    if base: d = d + (1 - g.P[2].ss(0.0, 5.0)) * .25 * (1 - g.flat)
    col = g.mix(col, g.mix(col, (*SOOT, 1)[:3], .72), d.sat()); col = g.scale(col, a[0] * .62 + .69)
    if pale: col = g.mix(col, (.52, .49, .44), (a[2] * .3 + b[0]).ss(.80, 1.05) * pale + s[2].ss(.45, 1.0) * pale * .45)
    if rust: col = g.mix(col, RUST, s[1] * rust)
    return col, d

@material(*BRICKS)
def bricks(name):
    stops, mortar, soot = BRICKS[name]; g = G(name); R, H, B = g.img('brick', g.uvr(.2, .52))
    # A course seen edge-on is thinner than a pixel and only the per-brick tone survives, smeared into wood grain: settle to the mean tone and flatten the relief.
    near = g.vmath('DOT_PRODUCT', g.geo.outputs['Incoming'], g.geo.outputs['Normal']).abs().ss(.12, .45)
    if name == 'brick_tan': R = R.max(.36)                                                                                 # burnt bricks read as knots on the sunlit street walls
    R = g.fmix(.52, R, near * .8 + .2)
    tone = R + (g.r - .5) * .12 + (g.grime(11.0, shift=(.6, .2))[0] - .5) * .22
    col = g.mix(g.scale(g.mix(mortar, mortar, 0.0), R * .9 + .5), g.ramp(tone, stops), B); col, d = weather(g, col, soot, .30, .16)
    return g.done(col, .84 + d * .1 - B * .04, normal=g.bump(H, .011, strength=near * .8 + .2))

@material('limestone', 'terracotta')
def stone(name):
    g = G(name); R, H, B = g.img('limestone', g.uvr(1.2, .6, 3, 6)); tone = R + (g.r - .5) * .10
    if name == 'limestone': col = g.ramp(tone, [(0, (.13, .118, .100)), (.4, (.33, .30, .255)), (.62, (.46, .425, .365)), (1, (.60, .57, .51))]); sp = .55
    else: col = g.ramp(tone, [(0, (.12, .070, .045)), (.4, (.33, .215, .145)), (.62, (.45, .315, .22)), (1, (.58, .45, .34))]); sp = .5
    col = g.mix(col, (.055, .052, .050), B * .55); col, d = weather(g, col, .62, .28, .10)
    return g.done(col, (.72 if name == 'limestone' else .5) + d * .2, normal=g.bump(H, .007))

@material('concrete_clean', 'concrete_dirty', 'concrete_fin', 'curb_stone')
def concretes(name):
    g = G(name); R, H, B = g.img('concrete', g.vmath('ADD', g.uv, g.xyz((g.r * 20).floor() * .15, g.rr(1) * 3)))
    lo, mid, hi, soot, rust = {'concrete_clean': ((.16, .155, .146), (.335, .325, .302), (.47, .46, .435), .28, .10),
                               'concrete_dirty': ((.065, .062, .058), (.185, .177, .162), (.31, .30, .28), .85, .35),
                               'concrete_fin': ((.085, .078, .068), (.200, .180, .153), (.295, .270, .234), .55, .14),
                               'curb_stone': ((.09, .09, .088), (.22, .216, .205), (.35, .345, .33), .45, .05)}[name]
    col = g.ramp(R + (g.r - .5) * .12, [(.1, lo), (.55, mid), (.95, hi)]); col = g.mix(col, g.scale(col, .42), B * (.75 if name != 'concrete_clean' else .45))
    col, d = weather(g, col, soot, rust, .12, base=name != 'curb_stone')
    if name == 'curb_stone': col = g.mix(col, (.03, .03, .032), g.grime(1.7)[1].ss(.50, .75) * .6)
    return g.done(col, .80 + d * .1 - B * .05, normal=g.bump(H, .006))

@material('stucco_white_dirty', 'stucco_grey', 'stucco_cream')
def stuccos(name):
    g = G(name); R, H, B = g.img('stucco', g.vmath('ADD', g.uv, g.xyz(g.r * 6, g.rr(1) * 6)))
    lo, mid, hi, under = {'stucco_white_dirty': ((.27, .252, .225), (.56, .528, .470), (.74, .705, .640), (.25, .212, .170)),
                          'stucco_grey': ((.085, .086, .087), (.20, .20, .197), (.31, .31, .305), (.13, .118, .105)),
                          'stucco_cream': ((.18, .150, .105), (.385, .325, .238), (.53, .47, .365), (.21, .17, .13))}[name]
    grey = name == 'stucco_grey'                                                                                           # the shaded walls: calm gradients and vertical runs, peeling only in a few large areas
    col = g.ramp((g.fmix(.55, R, .6) if grey else R) + (g.r - .5) * .10, [(.15, lo), (.55, mid), (.95, hi)])
    a = g.grime(14.0, shift=(.2, .7))
    col = g.mix(col, under, B * a[1].ss(.62, .92) * .45 if grey else B * .85)
    b = g.grime(3.9); s = g.streak(); s2 = g.streak(19.0)
    leak = g.img('grime', g.vmath('MULTIPLY', g.wuv, (1, .12, 1)), 9.0, shift=(.21, .4)); gate = (a[0] * .6 + leak[1] * .9).ss(.62, .92)               # leaks gather in columns under failed copings
    blots = a[1].ss(.38, .95) * .22 + b[1].ss(.42, .95) * .08 if grey else a[1].ss(.50, .78) * .40 + b[1].ss(.55, .80) * .22
    stain = (blots + (s[0] * .85 + s2[0] * .80) * (1.25 if grey else 1.0) * (gate * 1.15 + .16) + gate * .38).sat()
    col = g.mix(col, g.mix(col, (.060, .062, .070), .82), stain * .95)                                                     # blue-grey soot washed down the wall
    ru = (s[1] * .9 + s2[1] * .8 + b[2].ss(.62, .9) * a[0].ss(.58, .75) * .5).sat(); col = g.mix(col, (.27, .135, .065), ru * .62)
    col = g.mix(col, (.72, .71, .69), (a[0].ss(.50, 1.0) * .07 if grey else a[0].ss(.66, .80) * .3) + s[2].ss(.5, 1) * .12); col = g.scale(col, g.grime(31.0)[0] * .5 + .75)
    return g.done(col, .80 + stain * .1, normal=g.bump(H, .012))

# ================================================================== roofs
@material('roof_silver', 'roof_tar', 'roof_membrane_grey')
def roofs(name):
    g = G(name); w = g.wuv; R, H, B = g.img('roof', g.scatter(10.0, 1.0))
    a = g.grime(27.0); b = g.grime(5.1, shift=(.31, .77)); c = g.grime(1.3)
    big = g.grime(58.0, shift=(.12, .45)); field = (a[1] * .55 + big[0] * .75 - .65 + b[1] * .35).ss(-.02, .36)                       # where the coat has weathered away, 5-20 m fields
    if name == 'roof_silver':
        col = g.ramp(R + (a[0] - .5) * .45, [(.20, (.066, .068, .071)), (.42, (.160, .160, .159)), (.60, (.272, .268, .258)), (.90, (.47, .463, .447))])
        dirt = (B * (field * .62 + .42) + field * .62 * (1.5 - R) + b[1].ss(.54, .72) * (field * .30 + .12)).sat()
        col = g.mix(col, g.ramp(c[1], [(.3, (.036, .037, .039)), (.7, (.098, .092, .082))]), dirt * .80); col = g.mix(col, (.17, .105, .062), b[0].ss(.66, .84) * .30)   # rusty ponding tint
        ro, me = .50 + dirt * .35, (1 - dirt) * .15
    elif name == 'roof_tar':
        col = g.ramp(R + (a[0] - .5) * .3, [(.15, (.018, .018, .020)), (.5, (.050, .050, .053)), (.95, (.115, .112, .108))])
        col = g.mix(col, (.155, .147, .132), (field * .45 + b[1].ss(.50, .80) * .35 + c[2].ss(.6, .9) * .2).sat()); col = g.mix(col, (.010, .010, .011), B * .7); ro, me = .62 + R * .3 - B * .28, 0.0
    else:
        col = g.ramp(R + (a[0] - .5) * .3, [(.15, (.062, .064, .067)), (.5, (.140, .143, .146)), (.95, (.26, .262, .262))])
        dirt = (B * .85 + field * .62 + b[1].ss(.52, .75) * .35).sat(); col = g.mix(col, g.ramp(c[1], [(.3, (.020, .021, .023)), (.7, (.060, .056, .050))]), dirt * .8); ro, me = .66 + dirt * .2, 0.0
    return g.done(col, ro, me, normal=g.bump(H, .016))

@material('roof_gravel', 'soil')
def gravels(name):
    g = G(name); w = g.wuv; R, H, B = g.img('gravel', w); a = g.grime(19.0); b = g.grime(4.3)
    if name == 'roof_gravel':
        col = g.ramp(R + (a[0] - .5) * .25, [(.1, (.065, .062, .058)), (.45, (.185, .176, .160)), (.7, (.28, .267, .245)), (1, (.46, .45, .42))]); col = g.mix(col, (.022, .022, .023), B * .8)
        col = g.mix(col, (.055, .053, .050), (b[1].ss(.50, .74) * .65 + a[1].ss(.5, .75) * .4).sat()); return g.done(col, .88, normal=g.bump(H, .014))
    col = g.ramp(b[1] * .7 + R * .3, [(.2, (.018, .012, .008)), (.55, (.052, .035, .023)), (.9, (.12, .088, .06))]); return g.done(col, .95, normal=g.bump(H * .5 + b[1], .03))

# ================================================================== metals
def metal_uv(g): return g.vmath('ADD', g.uv, g.xyz(g.r * 13.7, g.rr(2) * 9.1))
@material('metal_galv', 'metal_galv_dirty', 'metal_alu')
def zinc(name):
    g = G(name); v = metal_uv(g); R, H, B = g.img('galv', v); m = g.grime(3.1, v); s = g.streak(3.0, v)
    if name == 'metal_alu': col = g.ramp(R * .35 + m[0] * .65, [(.2, (.46, .465, .47)), (.8, (.68, .685, .69))]); d = (B * .25 + m[1].ss(.55, .85) * .3 + s[0] * .25).sat(); ru = s[1] * .05
    elif name == 'metal_galv': col = g.ramp(R + (g.r - .5) * .2, [(.1, (.24, .252, .265)), (.5, (.375, .388, .40)), (.9, (.55, .56, .57))]); d = (B * .55 + m[1].ss(.52, .82) * .4 + s[0] * .45).sat(); ru = s[1] * .35
    else: col = g.ramp(R * .6 + m[0] * .4 + (g.r - .5) * .2, [(.1, (.125, .128, .132)), (.5, (.245, .248, .248)), (.9, (.39, .39, .38))]); d = (B * .6 + m[1].ss(.42, .74) * .75 + s[0] * .8).sat(); ru = (s[1] * .9 + g.img('rust', v)[2].ss(.64, .72) * .7).sat()
    col = g.mix(col, (.115, .108, .098), d * .7); col = g.mix(col, (.20, .085, .036), ru)
    return g.done(col, .34 + R * .10 + d * .3 + ru * .2, (.88 - d * .55) * (1 - ru), normal=g.bump(H, .006))

PAINTS = {  # colour, roughness, rust amount (0..1), dirt amount, chalk (fading)
    'metal_white': ((.55, .54, .51), .42, .34, .62, .0), 'metal_grey': ((.175, .182, .187), .45, .28, .5, .10), 'metal_dark': ((.062, .064, .067), .42, .22, .45, .12),
    'metal_black': ((.017, .017, .018), .38, .16, .35, .08), 'metal_green': ((.085, .155, .118), .48, .32, .55, .22), 'metal_louvre_dark': ((.060, .054, .047), .46, .06, .5, .15),
    'paint_yellow': ((.62, .36, .028), .40, .24, .4, .10), 'paint_red': ((.42, .030, .022), .38, .22, .38, .12), 'paint_blue': ((.030, .105, .33), .38, .20, .38, .12)}
@material(*PAINTS)
def paints(name):
    c, ro, rust, dirt, chalk = PAINTS[name]; g = G(name); v = metal_uv(g); m = g.grime(3.7, v); f = g.grime(.9, v); s = g.streak(4.0, v); T, H, L = g.img('rust', v)
    col = g.scale(g.mix(c, c, 0.0), m[0] * .5 + .75 + (g.rr(3) - .5) * .18)
    if chalk: col = g.mix(col, (.38, .38, .37), (m[0].ss(.45, .85) * chalk + f[2].ss(.6, 1) * chalk * .4))
    e = .80 - rust * .30; loss = (L + (g.rr(4) - .5) * .12 + s[1] * .22).ss(e, e + .05) * rust * 2.2; loss = loss.sat(); halo = ((L + s[1] * .22).ss(e - .13, e) * rust * .9 + s[1] * rust * 1.2).sat()
    d = ((m[1].ss(.48, .80) * .6 + f[1].ss(.5, .8) * .35 + s[0] * .75) * dirt).sat(); col = g.mix(col, (.062, .058, .052), d * .8); col = g.mix(col, (.26, .12, .052), halo * .55)
    col = g.mix(col, g.ramp(T, [(.2, (.040, .018, .010)), (.5, (.125, .048, .020)), (.85, (.27, .125, .055))]), loss)
    return g.done(col, ro + d * .3 + loss * .4, normal=g.bump(H * loss * .8 - loss * .5 + m[0] * .2, .004), spec=.5)

@material('metal_rust', 'metal_rust_dark')
def rusts(name):
    g = G(name); v = metal_uv(g); T, H, L = g.img('rust', v); m = g.grime(4.1, v); s = g.streak(4.0, v); k = T * .75 + m[0] * .25 + (g.r - .5) * .16
    if name == 'metal_rust': col = g.ramp(k, [(.22, (.042, .020, .013)), (.45, (.135, .056, .027)), (.62, (.215, .095, .044)), (.85, (.34, .18, .095))]); col = g.mix(col, (.16, .135, .115), L.ss(.60, .78) * .45)
    else: col = g.ramp(k, [(.22, (.014, .010, .009)), (.45, (.042, .024, .017)), (.62, (.078, .042, .028)), (.85, (.16, .092, .058))]); col = g.mix(col, (.030, .030, .032), L.ss(.52, .66) * .75)
    col = g.mix(col, (.022, .019, .018), s[0] * .5); return g.done(col, .70 + T * .2, .12, normal=g.bump(H, .005))

@material('manhole')
def manhole(name):
    g = G(name); u = g.sep(g.uv); k = (u[0] * 157.08)._m('SINE') * (u[1] * 157.08)._m('SINE'); stud = k.abs().ss(.25, .55); T, H, L = g.img('rust', g.uv, .9); m = g.grime(1.1, g.uv)
    col = g.mix((.022, .021, .021), g.ramp(T, [(.2, (.055, .045, .038)), (.8, (.135, .118, .102))]), stud * .6 + .25); col = g.mix(col, (.07, .062, .052), m[1].ss(.5, .8) * .6)
    return g.done(col, .48 + m[1] * .25, .55, normal=g.bump(stud + H * .2, .006))

# ================================================================== wood, rubber, plastic
@material('wood_tank', 'wood_tank_roof', 'wood_plank')
def woods(name):
    g = G(name); v = g.uvr(.15, .23, 16, 10); R, H, B = g.img('wood', v); m = g.grime(5.3, v); s = g.streak(5.0, v); t = R + (g.r - .5) * .14 + (m[0] - .5) * .25
    st = {'wood_tank': [(.05, (.085, .055, .034)), (.35, (.235, .162, .100)), (.60, (.350, .255, .165)), (.95, (.48, .385, .275))],
          'wood_tank_roof': [(.05, (.055, .037, .025)), (.35, (.165, .112, .071)), (.60, (.255, .183, .120)), (.95, (.37, .29, .205))],
          'wood_plank': [(.05, (.055, .044, .033)), (.35, (.150, .124, .096)), (.60, (.235, .200, .160)), (.95, (.35, .31, .26))]}[name]
    col = g.ramp(t, st); grey = m[1].ss(.42, .82) * (.26 if name == 'wood_tank' else .36) + s[2] * .10; col = g.mix(col, (.20, .188, .172), grey); d = (B * .55 + s[0] * .75 + m[1].ss(.62, .85) * .4).sat()
    col = g.mix(col, (.045, .036, .029), d * .72); return g.done(col, .80 + d * .1, normal=g.bump(H, .008))

@material('rubber_black', 'plastic_white')
def simple(name):
    g = G(name); v = metal_uv(g); m = g.grime(1.9, v); f = g.grime(.5, v)
    if name == 'rubber_black': col = g.mix((.018, .018, .019), (.085, .080, .073), (m[1].ss(.45, .8) * .6 + f[2].ss(.55, .9) * .3).sat()); return g.done(col, .62 + m[1] * .25, normal=g.bump(f[1], .002))
    col = g.scale(g.mix((.70, .70, .68), (.62, .58, .47), g.rr(2) * .6), m[0] * .3 + .85); d = (m[1].ss(.52, .82) * .5 + g.streak(3.0, v)[0] * .45).sat(); return g.done(g.mix(col, (.14, .13, .115), d * .7), .36 + d * .35)

# ================================================================== glass
GLASS = ('glass_window', 'glass_curtain', 'glass_tower', 'glass_skylight')
def glass_parts(g, wob):
    """pane coordinates, per-pane hash, tilted normal"""
    a = g.node('ShaderNodeAttribute', attribute_type='GEOMETRY', attribute_name='pane'); k, v, w = g.sep(a.outputs['Color']); h = F(g, a.outputs['Alpha'])
    ok = h > .01; x, y, z = g.P; u = (k.frac() - .01) / .98; v = g.fmix((z / 3.6).frac(), v, ok); u = g.fmix(.5, u, ok); w = g.fmix(1.2, w, ok); h = g.fmix(1.9, h, ok)
    h1, (c1, c2, c3) = g.white(g.xyz(k.floor() * .173, g.r * 61.7, 3.3)); N = g.geo.outputs['Normal']; S = g.vmath('NORMALIZE', g.vmath('CROSS_PRODUCT', g.xyz(0, 0.0001, 1), N))
    Up = g.vmath('CROSS_PRODUCT', N, S); n = g.noise(g.vmath('ADD', g.geo.outputs['Position'], g.xyz(0, 0, g.r * 50)), .55, 1); q = g.sep(n.outputs['Color'])
    pil = wob * 1.3                                                                                                                     # sealed units bow like a lens
    T = g.vmath('ADD', g.vmath('SCALE', S, (c1 - .5) * wob + (q[0] - .5) * wob * 1.2 + (u - .5) * pil * (c3 - .35)), g.vmath('SCALE', Up, (c2 - .5) * wob + (q[1] - .5) * wob * 1.2 + (v - .5) * pil * (c3 - .35)))
    return dict(u=u, v=v, w=w, h=h, h1=h1, c=(c1, c2, c3), S=S, N=N, normal=g.vmath('NORMALIZE', g.vmath('ADD', N, T)))
def room(g, p, depth=4.6, height=2.95):
    """Fake room behind the pane, correct parallax. Returns (surface colour, ceiling mask, distance into the room)."""
    I = g.geo.outputs['Incoming']; dn = g.vmath('DOT_PRODUCT', I, p['N']).max(.02); ds = g.vmath('DOT_PRODUCT', I, p['S']) * -1; dz = g.sep(I)[2] * -1
    Wr = p['w'] + 1.4 + g.rr(5) * 2.5; px = p['u'] * p['w'] + (Wr - p['w']) * p['c'][0]; sill = (height - p['h'] - .25).max(.04).min(.85); pz = (p['v'] * p['h'] + sill).min(height - .03)
    tf = pz / (dz * -1).max(.001); tc = (height - pz) / dz.max(.001); tb = depth / dn; ts = g.fmix(px / (ds * -1).max(.001), (Wr - px) / ds.max(.001), ds > 0); tz = tf.min(tc); t = tz.min(tb).min(ts)
    hx = px + ds * t; hz = pz + dz * t; hn = dn * t; isz = (tz - t).abs() < .0005; isf = isz * (dz < 0); isc = isz * (dz > 0)
    cell, (f1, f2, f3) = g.white(g.xyz((hx * 1.15).floor(), (hn * 1.05).floor(), (g.r * 997).floor())); desk = (cell > .55) * isf                          # furniture blocks on the floor
    wall = g.ramp(g.rr(6), [(0, (.30, .29, .27)), (.5, (.46, .44, .40)), (.8, (.36, .30, .23)), (1, (.22, .25, .29))]); floor = g.ramp(g.rr(7), [(0, (.07, .065, .06)), (.45, (.16, .13, .10)), (.75, (.11, .12, .135)), (1, (.24, .21, .17))])
    col = g.mix(wall, floor, isf); col = g.mix(col, g.ramp(f1, [(0, (.05, .045, .04)), (.5, (.28, .20, .13)), (.8, (.50, .49, .46)), (1, (.16, .20, .27))]), desk * .85); shelf = (hz * 2.6).frac() * (hx * 1.7).floor()._m('SINE').abs()
    col = g.scale(col, g.fmix(shelf * .35 + .75, 1.0, isz)); fall = g.math('EXPONENT', hn * -.42) * .85 + .10; return g.scale(col, fall), isc, hn, hx
@material('glass_window', 'glass_tower', 'glass_curtain')
def glass(name):
    g = G(name); tower, curt = name == 'glass_tower', name == 'glass_curtain'; p = glass_parts(g, .016 if not curt else .012); u, v, w, h = (p[k] for k in 'uvwh'); r = g.r
    col, ceil, hn, hx = room(g, p, 6.0 if (tower or curt) else 4.2, 3.0); dim = .34 if curt else .48 if tower else .75
    tint = (.62, .74, .92) if tower else (.45, .52, .58) if curt else (.80, .88, .90); inside = col; col = g.mix((0, 0, 0), col, 1.0); col = g.scale(g.mix(col, tint, 1.0, 'MULTIPLY'), dim * .5)
    # roller blinds / venetians: none, part way, or down;  slats and cord as fine vertical detail
    k = g.rr(8); share = .46 if tower else .32 if curt else .50; drop = ((k - (1 - share)) / share).sat() ** 1.5; drop = (drop * 1.15).min(1.0) * (k > (1 - share)); isb = (v + drop) > 1.0
    slat = ((v * h / .05).frac() - .5).abs() * .55 + .72; bl = g.ramp(g.rr(9), [(0, (.22, .215, .20)), (.35, (.40, .385, .35)), (.7, (.54, .52, .475)), (.86, (.40, .29, .19)), (1, (.17, .19, .22))])
    bl = g.scale(bl, slat * (p['c'][2] * .25 + .87) * (.20 if tower else .16 if curt else .46)); bl = g.mix(bl, (.50, .63, .90) if tower else tint, .95 if tower else .5, 'MULTIPLY'); bl = g.scale(bl, 1.25 if tower else 1.0); col = g.mix(col, bl, isb)
    if not (tower or curt):                                                                                    # curtains
        fold = (u * w * 34 + (v * 5 + r * 30)._m('SINE') * .5)._m('SINE') * .25 + .75; cw = g.rr(10) * .22 + .12; has = g.rr(11) > .72; isc = ((u - .5).abs() > (.5 - cw)) * has
        col = g.mix(col, g.scale(g.ramp(g.rr(12), [(0, (.50, .48, .43)), (.5, (.33, .27, .20)), (.75, (.36, .15, .11)), (1, (.16, .22, .27))]), fold * .65), isc * (1 - isb))
    if tower:                                                                                                  # muted blue-grey field with scattered pale and warm panes
        q = g.rr(13); col = g.mix(col, g.ramp(g.rr(14), [(0, (.014, .017, .025)), (.5, (.026, .031, .042)), (1, (.046, .050, .060))]), .5)
        col = g.mix(col, g.mix((.150, .146, .140), (.090, .100, .125), p['c'][1]), (q > .87) * .8); col = g.mix(col, (.135, .075, .052), (q < .05) * .75)
    d = g.grime(2.3, shift=(.4, .9)); dust = (d[1].ss(.45, .85) * .05 + (1 - v.ss(0.0, .10)) * .05 + .012); col = g.mix(col, (.30, .29, .27), dust)
    lit = (g.rr(15) > (.945 if tower else .992 if curt else .88)) * (1 - isb * .55); warm = g.ramp(g.rr(16), [(0, (1.0, .55, .22)), (.6, (1.0, .72, .42)), (1, (.85, .93, 1.0))])
    if curt: warm = g.mix(g.ramp(g.rr(16), [(0, (1.0, .82, .62)), (1, (.85, .93, 1.0))]), g.scale(inside, 2.4), .85, 'MULTIPLY')      # office light in daylight: pale, and the room stays readable in it
    lamp = ceil * ((hx * .55).frac() < .35) * 3.0 + g.math('EXPONENT', hn * -.25) * .30; em = lit * lamp * (.22 if tower else .12 if curt else .30)
    return g.done(col, .025 + d[2].ss(.6, 1) * .05, ior={'glass_tower': 1.72, 'glass_curtain': 1.62}.get(name, 1.55), normal=p['normal'], emit=warm, emit_s=em)
@material('glass_skylight')
def skylight(name):
    g = G(name); p = glass_parts(g, .014); m = g.grime(2.7); s = g.grime(.8); d = (m[1].ss(.40, .78) * .6 + s[2].ss(.5, .9) * .25 + (1 - p['v'].ss(0.0, .15)) * .3).sat()
    col = g.ramp(m[0] + (g.r - .5) * .4, [(.2, (.10, .135, .15)), (.8, (.24, .30, .32))]); return g.done(g.mix(col, (.36, .35, .32), d * .75), .06 + d * .35, ior=1.6, normal=p['normal'])
@material('interior_dark')
def interior(name):
    g = G(name); m = g.grime(3.3); return g.done(g.scale(g.mix((.020, .019, .019), (.052, .046, .040), m[1].ss(.45, .8)), g.r * .5 + .75), .9)

# ================================================================== ground
def lanes(g):
    """World-anchored wheel paths (avenue along y, cross streets along x). Returns (wheel path 0..1, oil strip 0..1)."""
    x, y, z = g.P; cross = ((y + 5.6).abs() < 5.4).max((y - 85).abs() < 13.0); t = g.fmix((x + 12.0) / 3.14, (y + 10.6) / 3.33, cross); c = (t.frac() - .5).abs()
    n = g.grime(9.0)[0] * .10; return 1 - ((c - .245 + n - .05).abs()).ss(.05, .16), (1 - (c + n * .6 - .03).ss(.01, .10))
@material('asphalt', 'asphalt_patch')
def asphalts(name):
    g = G(name); w = g.wuv; R, H, B = g.img('asphalt', w, rot=.61); a = g.grime(37.0); b = g.grime(7.7, shift=(.15, .6)); f = g.grime(1.9)
    if name == 'asphalt_patch':
        col = g.ramp(R + (g.r - .5) * .35 + (b[0] - .5) * .2, [(.1, (.010, .011, .0125)), (.45, (.023, .0245, .027)), (.85, (.056, .057, .060))]); col = g.mix(col, (.070, .068, .064), b[1].ss(.5, .8) * .35); return g.done(col, .74 + R * .2, normal=g.bump(H, .006))
    M, S, O = g.img('asph_macro', w); wp, oil = lanes(g); tone = R * .60 + M * .85 + (a[0] - .5) * .34 + (b[0] - .5) * .12 - .20
    col = g.ramp(tone, [(.18, (.015, .0165, .0195)), (.42, (.037, .0385, .042)), (.62, (.064, .065, .067)), (.9, (.125, .123, .118))]); worn = a[1].ss(.35, .7); col = g.mix(col, (.098, .096, .091), (wp * worn * .05 + b[1].ss(.50, .80) * .30).sat())
    col = g.mix(col, (.011, .011, .012), (oil * b[1].ss(.48, .70) * worn * .22 + O * .85 + S * .95 + B * .8).sat() * .88); col = g.mix(col, (.15, .138, .118), f[2].ss(.72, .95) * .22)
    return g.done(col, .80 + R * .12 - (O + S * .5).sat() * .25 - wp * .08, normal=g.bump(H, .006))
@material('paint_white_worn', 'paint_yellow_worn')
def roadpaint(name):
    g = G(name); w = g.wuv; R, H, B = g.img('asphalt', w, rot=.61); b = g.grime(5.9); f = g.grime(1.1); c = g.ramp(R, [(.1, (.030, .032, .036)), (.8, (.12, .12, .122))]); wp, oil = lanes(g)
    gone = (f[1] * .55 + b[1] * .45 + (1 - H) * .5 + wp * .10 + (g.r - .5) * .14 + B * .4).ss(.78, .92); p = (.60, .595, .57) if name == 'paint_white_worn' else (.55, .33, .045)
    p = g.mix(g.scale(g.mix(p, p, 0.0), b[0] * .5 + .72), (.085, .083, .080), (f[0].ss(.45, .9) * .4 + wp * .25 + B * .5).sat()); return g.done(g.mix(p, c, gone * .92), .62 + gone * .2, normal=g.bump(H, .005))
@material('concrete_sidewalk')
def sidewalk(name):
    g = G(name); w = g.wuv; R, H, B = g.img('sidewalk', g.scatter(TILE['sidewalk'] / 4, TILE['sidewalk'] / 4)); a = g.grime(21.0); b = g.grime(5.3); cv = g.sep(w); L = TILE['sidewalk'] / 4
    h, (h1, h2, h3) = g.white(g.xyz((cv[0] / L + .0001).floor(), (cv[1] / L + .0001).floor(), 7.0)); tone = R + (h - .5) * .13 + (h1 > .95) * .07 - (h2 > .95) * .09 + (a[0] - .5) * .34
    col = g.ramp(tone, [(.2, (.085, .081, .073)), (.5, (.190, .181, .163)), (.75, (.275, .264, .240)), (1, (.39, .38, .35))]); col = g.mix(col, (.040, .038, .037), (B * .72 + b[1].ss(.50, .76) * .5 + a[1].ss(.5, .75) * .3).sat() * .80)
    return g.done(col, .86 - B * .15, normal=g.bump(H, .008))
@material('pavers_brick')
def pavers(name):
    g = G(name); w = g.wuv; R, H, B = g.img('pavers', w); a = g.grime(17.0); b = g.grime(4.7, shift=(.3, .3)); f = g.grime(1.2)
    col = g.ramp(R + (a[0] - .5) * .35 + (b[0] - .5) * .2, [(.1, (.055, .028, .022)), (.4, (.138, .073, .055)), (.65, (.205, .116, .088)), (1, (.30, .195, .155))]); q = g.sep(w); band = (((q[0] / 4.8).frac() < .042) + ((q[1] / 4.8).frac() < .042)).sat(); col = g.mix(col, (.058, .040, .034), band * .62); col = g.mix((.080, .063, .052), col, B * .9 + .1)
    col = g.mix(col, (.062, .052, .048), (b[1].ss(.50, .80) * .5 + a[1].ss(.52, .78) * .35).sat()); col = g.mix(col, (.23, .205, .18), f[1].ss(.60, .85) * .18); return g.done(col, .84, normal=g.bump(H, .007))

# ================================================================== pane tagging
def tag_panes(*_):
    """Corner attribute 'pane' on every mesh that uses glass: R = hash*63 (integer) + u01, G = v01, B = width m, A = height m."""
    for me in bpy.data.meshes:
        ids = [i for i, m in enumerate(me.materials) if m and m.name in GLASS]
        if not ids or 'pane' in me.attributes or not len(me.polygons): continue
        np_, nl = len(me.polygons), len(me.loops); mi = np.empty(np_, np.int32); st = np.empty(np_, np.int32); N = np.empty(np_*3, np.float32); co = np.empty(len(me.vertices)*3, np.float32); lv = np.empty(nl, np.int32)
        me.polygons.foreach_get('material_index', mi); me.polygons.foreach_get('loop_start', st); me.polygons.foreach_get('normal', N); me.vertices.foreach_get('co', co); me.loops.foreach_get('vertex_index', lv)
        N = N.reshape(-1, 3); pid = np.repeat(np.arange(np_), np.diff(np.r_[st, nl])); flat = np.abs(N[:, 2]) > .95
        S = np.cross([0, 0, 1.0], N); S[flat] = (1, 0, 0); S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-9; U = np.cross(N, S); C = co.reshape(-1, 3)[lv]
        u = (C * S[pid]).sum(1); v = (C * U[pid]).sum(1); u0, v0 = np.minimum.reduceat(u, st), np.minimum.reduceat(v, st); w, h = np.maximum.reduceat(u, st) - u0, np.maximum.reduceat(v, st) - v0
        k = np.random.default_rng(np_).integers(0, 64, np_); out = np.zeros((nl, 4), np.float32); w, h = np.maximum(w, 1e-4), np.maximum(h, 1e-4)
        out[:, 0] = k[pid] + .01 + .98 * (u - u0[pid]) / w[pid]; out[:, 1] = (v - v0[pid]) / h[pid]; out[:, 2] = w[pid]; out[:, 3] = h[pid]; out[~np.isin(mi, ids)[pid]] = 0
        me.attributes.new('pane', 'FLOAT_COLOR', 'CORNER').data.foreach_set('color', out.ravel())
if not any(getattr(h, '__name__', '') == 'tag_panes' for h in bpy.app.handlers.render_init): bpy.app.handlers.render_init.append(tag_panes)
