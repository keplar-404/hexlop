"""Shaders for signs, LED screens, shop interiors. Image art lives in textures/signs (made by textures/signs/src/*)."""
import bpy, os
from lib.materials import material
from lib.core import ROOT
TEX = ROOT + '/textures/signs/'

# ------------------------------------------------------------------ tiny node-expression helper
class G:
    """Build shader graphs as expressions: every method returns an output socket; floats are accepted anywhere."""
    def __init__(self, name):
        m = bpy.data.materials.new(name); m.use_nodes = True; self.m = m; self.t = m.node_tree; self.N = self.t.nodes; self.L = self.t.links.new
        self.bsdf = next(n for n in self.N if n.type == 'BSDF_PRINCIPLED')
    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket): self.L(v, sock)
        elif v is not None: sock.default_value = v
    def math(self, op, a, b=None, c=None, clamp=False):
        n = self.N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for s, v in zip(n.inputs, (a, b, c)): self.put(s, v)
        return n.outputs[0]
    def add(self, a, b): return self.math('ADD', a, b)
    def sub(self, a, b): return self.math('SUBTRACT', a, b)
    def mul(self, a, b): return self.math('MULTIPLY', a, b)
    def lt(self, a, b): return self.math('LESS_THAN', a, b)
    def gt(self, a, b): return self.math('GREATER_THAN', a, b)
    def uv(self):
        if not hasattr(self, '_uv'):
            s = self.N.new('ShaderNodeSeparateXYZ'); u = self.N.new('ShaderNodeUVMap'); u.uv_map = 'UVMap'; self.L(u.outputs[0], s.inputs[0]); self._uv = s.outputs[0], s.outputs[1]
        return self._uv
    def vec(self, x, y, z=0.0):
        n = self.N.new('ShaderNodeCombineXYZ')
        for s, v in zip(n.inputs, (x, y, z)): self.put(s, v)
        return n.outputs[0]
    def frame(self, expr):
        """value driven by a simple expression of `frame`"""
        n = self.N.new('ShaderNodeValue'); d = n.outputs[0].driver_add('default_value').driver; d.type = 'SCRIPTED'; d.expression = expr; return n.outputs[0]
    def img(self, name, vec=None, data=False, interp='Cubic', ext='EXTEND'):
        n = self.N.new('ShaderNodeTexImage'); p = TEX + name + '.png'
        n.image = bpy.data.images.load(p, check_existing=True); n.interpolation = interp; n.extension = ext
        if data: n.image.colorspace_settings.name = 'Non-Color'
        if vec is None: vec = self.vec(*self.uv())
        self.L(vec, n.inputs[0]); return n.outputs['Color'], n.outputs['Alpha']
    def mix(self, f, a, b, blend='MIX'):
        n = self.N.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = blend; ins = [s for s in n.inputs if s.enabled]
        for s, v in zip(ins, (f, a, b)): self.put(s, (*v, 1) if isinstance(v, tuple) and len(v) == 3 else v)
        return next(o for o in n.outputs if o.enabled)
    def white(self, v):
        n = self.N.new('ShaderNodeTexWhiteNoise'); n.noise_dimensions = '3D'; self.L(v, n.inputs['Vector']); return n.outputs['Value'], n.outputs['Color']
    def noise(self, scale, detail=4, vec=None, dist=0.0):
        n = self.N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Distortion'].default_value = dist
        if vec is None: vec = self.obj()
        self.L(vec, n.inputs['Vector']); return n.outputs[0]
    def obj(self):
        if not hasattr(self, '_o'): self._o = self.N.new('ShaderNodeTexCoord').outputs['Object']
        return self._o
    def rnd(self):
        n = self.N.new('ShaderNodeAttribute'); n.attribute_name = 'rnd'; return n.outputs['Fac']
    def ramp(self, f, stops):
        n = self.N.new('ShaderNodeValToRGB'); e = n.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
        self.put(n.inputs[0], f); return n.outputs[0]
    def bump(self, h, strength=.3, dist=.02):
        n = self.N.new('ShaderNodeBump'); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist; self.L(h, n.inputs['Height']); self.L(n.outputs[0], self.bsdf.inputs['Normal'])
    def out(self, base=None, rough=.5, metal=0.0, emit=None, power=0.0, spec=.5, coat=0.0):
        i = self.bsdf.inputs; self.put(i['Base Color'], (*base, 1) if isinstance(base, tuple) else base); self.put(i['Roughness'], rough); self.put(i['Metallic'], metal); self.put(i['Specular IOR Level'], spec); self.put(i['Coat Weight'], coat)
        if emit is not None: self.put(i['Emission Color'], (*emit, 1) if isinstance(emit, tuple) else emit); self.put(i['Emission Strength'], power)
        return self.m

def led(g, col, nx, ny, power, seam=.010, dead=.004, panel=None):
    """LED wall: modules nx x ny with dark joints, calibration drift, a few dead / dim tiles and a fine pixel grain."""
    u, v = g.uv(); mu, mv = g.mul(u, nx), g.mul(v, ny); cell = g.vec(g.math('FLOOR', mu), g.math('FLOOR', mv), 3.0)
    val, tint = g.white(cell); fu, fv = g.math('FRACT', mu), g.math('FRACT', mv); e = lambda f, w: g.math('MAXIMUM', g.lt(f, w), g.gt(f, 1-w))
    line = g.math('MAXIMUM', e(fu, seam), e(fv, seam*nx/ny*1.6))
    if panel: pu, pv = g.math('FRACT', g.mul(u, panel[0])), g.math('FRACT', g.mul(v, panel[1])); big = g.math('MAXIMUM', e(pu, .006), e(pv, .006)); line = g.math('MAXIMUM', g.mul(line, .55), big)
    gain = g.add(.95, g.mul(val, .09)); v3, _ = g.white(g.vec(g.math('FLOOR', g.mul(u, nx*4)), g.math('FLOOR', g.mul(v, ny*4)), 8.0)); gain = g.mul(gain, g.sub(1.0, g.mul(g.lt(v3, dead*.45), .35))); gain = g.mul(gain, g.sub(1.0, g.mul(g.gt(v3, 1-dead*2), .16)))
    # half-width strip faults inside a module (one dead ribbon cable)
    v2, _ = g.white(g.vec(g.math('FLOOR', g.mul(u, nx*4)), g.math('FLOOR', mv), 11.0)); gain = g.mul(gain, g.sub(1.0, g.mul(g.lt(v2, dead*.25), .45)))
    gain = g.mul(gain, g.sub(1.0, g.mul(line, .72)))
    c = g.mix(.07, col, g.mix(1.0, col, g.mix(.5, tint, (1., 1., 1.)), 'MULTIPLY')); pix = g.N.new('ShaderNodeTexChecker'); pix.inputs['Scale'].default_value = 1; g.L(g.vec(g.mul(u, nx*16), g.mul(v, ny*16)), pix.inputs[0]); gain = g.mul(gain, g.add(.965, g.mul(pix.outputs['Fac'], .07)))
    return g.out((.018, .018, .020), .32, 0, c, g.mul(gain, power), .4)

# ------------------------------------------------------------------ LED screens
BB1_N = ("max(0,min(12,12-floor((frame-40)/2))) if frame<69 else (max(0,min(12,floor((frame-69)/5.5))) if frame<165 else "
         "(max(0,12-floor((frame-165)/2)) if frame<194 else max(0,min(12,floor((frame-194)/5.5)))))")
@material('led_bb1')
def led_bb1():
    g = G('led_bb1'); art, _ = g.img('bb1_art'); idx, _ = g.img('bb1_mask', data=True, interp='Closest')
    hide = g.gt(idx, g.math('DIVIDE', g.add(g.frame(BB1_N), .5), 16.0)); return led(g, g.mix(hide, art, (.93, .91, .865)), 9, 16, 1.18, .011, .0, (5, 7))
BB2_N = "6+floor(frame/5.2) if frame<62 else floor((frame-62)/5.2)"
@material('led_bb2')
def led_bb2():
    g = G('led_bb2'); u, v = g.uv(); a, _ = g.img('bb2_a'); b, _ = g.img('bb2_b')
    z = g.frame("1.10-0.0006*frame"); su, sv = g.add(g.mul(g.sub(u, .5), z), .5), g.add(g.mul(g.sub(v, .46), z), .46); blue, _ = g.img('bb2_superdrip', g.vec(su, sv))
    r, _ = g.white(g.vec(g.math('FLOOR', g.mul(u, 8)), g.math('FLOOR', g.mul(v, 14)), 5.0)); wipe = lambda e: g.lt(r, g.frame(e))
    c = g.mix(wipe("(frame-64)/9 if frame<90 else 1-(frame-100)/9"), a, b)
    sv2 = g.math('DIVIDE', g.sub(v, .22), .25); inside = g.mul(g.gt(sv2, 0.0), g.lt(sv2, 1.0)); sv3 = g.vec(u, sv2)
    s, al = g.img('bb2_strap', sv3); ix, _ = g.img('bb2_strap_mask', sv3, data=True, interp='Closest'); hid = g.gt(ix, g.math('DIVIDE', g.add(g.frame(BB2_N), .5), 24.0))
    s = g.mix(hid, s, g.mix(g.gt(sv2, .47), (.0033, .0033, .0037), (.003, .0137, .007))); c = g.mix(g.mul(inside, al), c, s)
    return led(g, g.mix(wipe("(frame-156)/9"), c, g.mix(1.0, blue, (.62, .66, .80), 'MULTIPLY')), 8, 14, 1.15, .011, .0, (2, 3))
def ticker(g, off, speed):
    u, v = g.uv(); return g.img('ticker', g.vec(g.add(g.mul(u, .40), g.frame(f"{off}+frame*{speed}")), v), ext='REPEAT')[0]
@material('led_ticker')
def t1(): g = G('led_ticker'); return led(g, ticker(g, .10, .0036), 28, 2, 1.25, .02, .01)
@material('led_ticker2')
def t2(): g = G('led_ticker2'); return led(g, ticker(g, .55, -.0025), 28, 2, 1.05, .02, .01)
@material('led_header')
def t3(): g = G('led_header'); return led(g, g.img('bb2_header')[0], 14, 4, 1.0, .010, .0)
@material('led_side')
def t4():
    g = G('led_side'); u, v = g.uv(); c, _ = g.img('bb1_side', g.vec(u, g.add(v, g.frame("frame*0.0007"))), ext='REPEAT'); return led(g, g.mix(1.0, c, (.55, .62, .80), 'MULTIPLY'), 3, 24, .85, .014, .012)
@material('led_dash')       # running white bars on the east edge of the rear tower
def t5():
    g = G('led_dash'); u, v = g.uv(); f = g.math('FRACT', g.add(g.mul(v, 22), g.frame("frame*-0.035"))); return led(g, g.mix(g.lt(f, .46), (.004, .004, .006), (.95, .97, 1.0)), 1, 44, 1.1, .02, .01)
@material('led_cyan')
def t6(): g = G('led_cyan'); u, v = g.uv(); return led(g, g.ramp(v, [(0, (.02, .55, .62)), (.6, (.10, .85, .80)), (1, (.75, 1., .95))]), 1, 14, 2.4, .02, .0)
@material('led_kiosk')
def t7(): g = G('led_kiosk'); return led(g, g.img('kiosk_screen')[0], 8, 8, 1.5, .01, .0)

# ------------------------------------------------------------------ printed vinyl and light boxes
def reg(name, fn, *a): material(name)(lambda: fn(*a))
def printed(name, rough=.42, dirt=.35, wave=.5, lift=.14):
    g = G('p_'+name); c, _ = g.img(name); n = g.noise(.22, 6, dist=.4); c = g.mix(g.mul(g.math('SUBTRACT', n, .46, clamp=True), dirt*4), c, g.mix(1.0, c, (.50, .45, .38), 'MULTIPLY'))
    if wave: g.bump(g.add(g.noise(.45, 1), g.mul(g.noise(3.0, 2), .12)), .35, .08*wave)
    return g.out(c, g.add(rough, g.mul(n, .15)), 0, c, lift, .35)      # lift: thin vinyl glows a little from the light behind and the floods
for nm in ('triple_ad', 'double_ad', 'wrap_ad', 'superdrip_fascia', 'shops'):
    reg('print_'+nm, printed, nm)
def lightbox(name, power, base=.75):
    g = G('b_'+name); c, _ = g.img(name); return g.out(g.mix(base, (0., 0., 0.), c), .22, 0, c, power, .5, .3)
for nm, pw in (('vr', .9), ('red_sign', .75), ('finance_blue', .95), ('blade', .38), ('marquee', .8)):
    reg('box_'+nm, lightbox, nm, pw)

# ------------------------------------------------------------------ small special materials
@material('letter_white')
def m1(): g = G('letter_white'); return g.out(g.mix(g.noise(3, 4), (.80, .80, .78), (.66, .65, .62)), .30, 0, (1., .97, .92), .28, .5, .2)
@material('letter_side')
def m2(): g = G('letter_side'); return g.out((.32, .33, .35), .35, .9)
@material('shop_warm')
def m3(): g = G('shop_warm'); return g.out((.9, .9, .9), .5, 0, (1., .74, .44), 26.0)
@material('shop_cool')
def m4(): g = G('shop_cool'); return g.out((.9, .9, .9), .5, 0, (.86, .94, 1.), 18.0)
@material('shop_floor')
def m5(): g = G('shop_floor'); return g.out(g.ramp(g.rnd(), [(0, (.42, .30, .20)), (.5, (.50, .47, .42)), (1, (.22, .23, .25))]), .28)
@material('shop_wall')
def m6(): g = G('shop_wall'); return g.out(g.ramp(g.rnd(), [(0, (.75, .69, .58)), (.35, (.58, .31, .18)), (.7, (.30, .42, .42)), (1, (.80, .78, .74))]), .6)
@material('shop_goods')
def m7(): 
    g = G('shop_goods'); n = g.N.new('ShaderNodeHueSaturation'); g.L(g.rnd(), n.inputs['Hue']); n.inputs['Color'].default_value = (.55, .10, .08, 1); n.inputs['Saturation'].default_value = .42; n.inputs['Value'].default_value = .42; return g.out(n.outputs[0], .5)
@material('shop_glass')      # clean shopfront glass: mostly see-through, fresnel reflection, no refraction cost
def m8():
    g = G('shop_glass'); t = g.N.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.72, .78, .78, 1); gl = g.N.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .03; gl.inputs['Color'].default_value = (.9, .95, 1, 1)
    f = g.N.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.55; mx = g.N.new('ShaderNodeMixShader'); g.L(g.add(f.outputs[0], .04), mx.inputs[0]); g.L(t.outputs[0], mx.inputs[1]); g.L(gl.outputs[0], mx.inputs[2])
    g.L(mx.outputs[0], next(n for n in g.N if n.type == 'OUTPUT_MATERIAL').inputs[0]); return g.m
@material('frosted_rib')     # back-painted ribbed skylight glass: pale blue-white, streaky
def m9():
    g = G('frosted_rib'); n = g.noise(1.6, 5, dist=.6); r = g.rnd(); c = g.ramp(g.add(g.mul(n, .6), g.mul(r, .4)), [(.15, (.42, .48, .53)), (.5, (.66, .72, .75)), (.9, (.85, .88, .88))]); return g.out(c, .14, 0, None, 0, .7, .4)
@material('awning_red')
def ma(): g = G('awning_red'); return g.out(g.mix(g.noise(2, 5), (.24, .020, .022), (.15, .02, .02)), .75)
@material('awning_green')
def mb(): g = G('awning_green'); return g.out(g.mix(g.noise(2, 5), (.03, .14, .07), (.05, .10, .06)), .75)
@material('awning_stripe')
def mc(): g = G('awning_stripe'); u, v = g.uv(); s = g.gt(g.math('FRACT', g.mul(u, 1.6)), .5); return g.out(g.mix(s, g.mix(g.noise(2, 5), (.55, .53, .48), (.38, .36, .32)), (.05, .09, .20)), .75)
@material('navy_panel')
def md(): g = G('navy_panel'); return g.out(g.mix(g.noise(1.2, 5), (.010, .012, .050), (.022, .022, .060)), .38)

def stucco(name, a, b, streak=.5, rough=.82):
    """painted render / steel with rain streaks under ledges, blotches and a fine bump"""
    g = G(name); o = g.N.new('ShaderNodeSeparateXYZ'); g.L(g.obj(), o.inputs[0]); x, y, z = o.outputs; k = g.add(g.mul(g.sub(g.rnd(), .5), .25), g.noise(.35, 7, dist=.3)); st = g.noise(1.0, 5, g.vec(g.mul(g.add(x, y), 2.2), g.mul(g.sub(x, y), 2.2), g.mul(z, .12)))
    c = g.mix(g.math('SUBTRACT', g.mul(k, 1.6), .35, clamp=True), b, a); c = g.mix(g.mul(g.math('SUBTRACT', g.mul(st, 2.6), 1.25, clamp=True), streak), c, g.mix(1.0, c, (.42, .37, .31), 'MULTIPLY')); g.bump(g.noise(28, 4), .25, .006); return g.out(c, rough, spec=.3)
reg('paint_ochre', stucco, 'paint_ochre', (.54, .315, .150), (.39, .215, .100), .65)
reg('paint_cream', stucco, 'paint_cream', (.78, .755, .70), (.56, .53, .48), .55)
reg('trim_cream', stucco, 'trim_cream', (.66, .55, .40), (.47, .37, .25), .6)
reg('loft_sash', stucco, 'loft_sash', (.10, .085, .07), (.055, .05, .045), .3, .5)
@material('gravel_pale')
def mp():
    g = G('gravel_pale'); v = g.N.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 16; g.L(g.obj(), v.inputs['Vector']); s = g.N.new('ShaderNodeSeparateColor'); g.L(v.outputs['Color'], s.inputs[0]); m = g.noise(.5, 6, dist=.5)
    c = g.ramp(g.add(g.mul(s.outputs[0], .55), g.mul(m, .55)), [(.2, (.17, .15, .13)), (.45, (.40, .36, .31)), (.85, (.70, .65, .57))]); g.bump(v.outputs['Distance'], .8, .04); return g.out(c, .9, spec=.2)
@material('blind_tan')          # old sash windows with paint / drawn shades behind the dirty glass
def mq():
    g = G('blind_tan'); n = g.noise(.9, 6, dist=.6); c = g.mix(g.math('SUBTRACT', g.mul(g.add(n, g.mul(g.rnd(), .5)), 1.5), .55, clamp=True), (.150, .118, .086), (.270, .222, .166))
    o = g.N.new('ShaderNodeObjectInfo'); k = g.math('FRACT', g.add(g.rnd(), o.outputs['Random'])); return g.out(g.mix(1.0, c, g.ramp(k, [(0, (.50, .48, .46)), (.3, (.95, .92, .86)), (.6, (1.35, 1.30, 1.18)), (.85, (.80, .86, .88)), (1, (1.7, 1.62, 1.45))]), 'MULTIPLY'), .22, spec=.5)
def tinted(src, name, mul):
    """a base-library material with a colour multiply in front of its Principled (same texture, different clay)"""
    from lib import materials
    fn = materials.REG[src]; m = fn(src) if fn.__code__.co_argcount else fn(); t = m.node_tree; p = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); s = p.inputs['Base Color']; n = t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = 'MULTIPLY'; i = [q for q in n.inputs if q.enabled]; i[0].default_value = 1
    if s.links: t.links.new(s.links[0].from_socket, i[1])
    else: i[1].default_value = s.default_value
    i[2].default_value = (*mul, 1); t.links.new(next(o for o in n.outputs if o.enabled), s); m.name = name; return m
reg('brick_loft', tinted, 'brick_tan', 'brick_loft', (.95, 1.10, 1.50))          # pulls the orange body towards pale tan-brown
reg('brick_loft_dark', tinted, 'brick_brown', 'brick_loft_dark', (1.25, 1.28, 1.38))
