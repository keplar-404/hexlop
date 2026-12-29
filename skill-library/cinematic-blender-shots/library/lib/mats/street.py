"""Street, plaza and tree shaders. World coordinates drive all wear, because every ground mesh sits at identity."""
import bpy
from lib.materials import material


class G:
    """Tiny node-graph helper: sockets in, sockets out."""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True
        s.N = s.m.node_tree.nodes; s.L = s.m.node_tree.links.new
        s.bsdf = next(n for n in s.N if n.type == 'BSDF_PRINCIPLED')
        s.out = next(n for n in s.N if n.type == 'OUTPUT_MATERIAL')

    def put(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.L(v, sock)
        elif v is not None:
            if sock.type == 'RGBA' and not hasattr(v, '__len__'): v = (v, v, v, 1)
            elif sock.type == 'RGBA' and len(v) == 3: v = (*v, 1)
            sock.default_value = v

    def math(s, op, a, b=None, clamp=False):
        n = s.N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        s.put(n.inputs[0], a); s.put(n.inputs[1], b); return n.outputs[0]

    def mix(s, f, a, b, kind='MIX'):
        n = s.N.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = kind; n.clamp_factor = True
        ins = [i for i in n.inputs if i.enabled]
        s.put(ins[0], f); s.put(ins[1], a); s.put(ins[2], b)
        return next(o for o in n.outputs if o.enabled)

    def step(s, v, lo, hi, a=0.0, b=1.0):
        """smooth remap lo..hi -> a..b"""
        n = s.N.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'
        for k, x in zip(('Value', 'From Min', 'From Max', 'To Min', 'To Max'), (v, lo, hi, a, b)): s.put(n.inputs[k], x)
        return n.outputs[0]

    def pos(s): return s.N.new('ShaderNodeNewGeometry').outputs['Position']
    def uv(s): return s.N.new('ShaderNodeTexCoord').outputs['UV']
    def rnd(s):
        n = s.N.new('ShaderNodeAttribute'); n.attribute_name = 'rnd'; return n.outputs['Fac']
    def objrnd(s): return s.N.new('ShaderNodeObjectInfo').outputs['Random']

    def scale(s, v, x, y, z=1):
        n = s.N.new('ShaderNodeMapping'); n.vector_type = 'POINT'; s.put(n.inputs['Vector'], v)
        n.inputs['Scale'].default_value = (x, y, z); return n.outputs[0]

    def noise(s, v, sc, det=3, rough=.55, dist=0):
        n = s.N.new('ShaderNodeTexNoise'); s.put(n.inputs['Vector'], v)
        for k, x in (('Scale', sc), ('Detail', det), ('Roughness', rough), ('Distortion', dist)): n.inputs[k].default_value = x
        return n.outputs[0]

    def voro(s, v, sc, out='Distance', feature='F1'):
        n = s.N.new('ShaderNodeTexVoronoi'); n.feature = feature; s.put(n.inputs['Vector'], v); n.inputs['Scale'].default_value = sc
        return n.outputs[out]

    def bump(s, h, strength=.3, dist=.01):
        n = s.N.new('ShaderNodeBump'); n.inputs['Strength'].default_value = strength; n.inputs['Distance'].default_value = dist
        s.put(n.inputs['Height'], h); return n.outputs[0]

    def set(s, col=None, rough=None, normal=None, **kw):
        s.put(s.bsdf.inputs['Base Color'], col); s.put(s.bsdf.inputs['Roughness'], rough); s.put(s.bsdf.inputs['Normal'], normal)
        for k, v in kw.items(): s.put(s.bsdf.inputs[k.replace('_', ' ')], v)
        return s.m

    def alpha(s, a):
        """Broken decal: where a=0 the ground below shows."""
        t = s.N.new('ShaderNodeBsdfTransparent'); x = s.N.new('ShaderNodeMixShader')
        s.put(x.inputs[0], a); s.L(t.outputs[0], x.inputs[1]); s.L(s.bsdf.outputs[0], x.inputs[2]); s.L(x.outputs[0], s.out.inputs[0])
        return s.m


def _asphalt_base(g):
    """Aged Manhattan asphalt: aggregate, tyre polish along the lane (UV v), large blotches, fine map cracking."""
    p, uv = g.pos(), g.uv()
    blot = g.noise(p, .11, 5, .6); mid = g.noise(p, .8, 5, .65); grain = g.noise(p, 22, 4, .75)
    streak = g.noise(g.scale(uv, 1.5, .035), 1, 5, .6); fine = g.noise(g.scale(uv, 7, .25), 1, 3, .6)
    stones = g.voro(p, 34, 'Color')
    return p, uv, blot, mid, grain, streak, fine, stones


@material('st_asphalt')
def asphalt():
    g = G('st_asphalt'); p, uv, blot, mid, grain, streak, fine, stones = _asphalt_base(g)
    t = g.math('ADD', g.math('MULTIPLY', blot, .55), g.math('ADD', g.math('MULTIPLY', streak, .5), g.math('MULTIPLY', mid, .35)))
    c = g.mix(g.step(t, .52, .86), (.076, .074, .071), (.268, .254, .224))
    c = g.mix(g.step(fine, .52, .75, 0, .35), c, (.045, .044, .045))
    c = g.mix(g.step(grain, .3, .75, .0, .55), g.mix(.5, c, (.02, .02, .021), 'MULTIPLY'), c)
    c = g.mix(.16, c, stones, 'OVERLAY')
    crack = g.voro(g.mix(.09, p, g.N.new('ShaderNodeTexNoise').outputs[1], 'ADD'), .62, 'Distance', 'DISTANCE_TO_EDGE')
    hide = g.step(g.noise(p, .23, 3), .5, .62)
    ck = g.math('MULTIPLY', g.step(crack, .0, .022, 1, 0), hide); c = g.mix(g.math('MULTIPLY', ck, .85), c, (.016, .015, .015))
    h = g.math('SUBTRACT', g.math('ADD', g.math('MULTIPLY', grain, .4), g.math('MULTIPLY', mid, .9)), ck)
    return g.set(c, g.step(streak, .4, .7, .92, .6), g.bump(h, .45, .012), Specular_IOR_Level=.4)


@material('st_patch')
def patch():
    """Repair patches: rnd picks fresh black, mid grey or pale cold-mix / concrete."""
    g = G('st_patch'); p, uv, blot, mid, grain, streak, fine, stones = _asphalt_base(g); r = g.rnd()
    a = g.mix(g.step(r, .05, .5), (.040, .039, .037), (.140, .134, .121)); a = g.mix(g.step(r, .55, .97), a, (.32, .30, .26))
    c = g.mix(g.step(mid, .3, .75), g.mix(.55, a, (.45, .45, .45), 'MULTIPLY'), a)
    c = g.mix(g.step(streak, .45, .7, 0, .5), c, g.mix(.5, a, (.17, .16, .15)))
    c = g.mix(g.step(grain, .3, .75, 0, .6), g.mix(.5, c, (.02, .02, .02), 'MULTIPLY'), c); c = g.mix(.14, c, stones, 'OVERLAY')
    return g.set(c, .85, g.bump(g.math('ADD', g.math('MULTIPLY', grain, .5), mid), .4, .01), Specular_IOR_Level=.35)


@material('st_seal')
def seal():
    g = G('st_seal'); p = g.pos(); n = g.noise(p, 3, 3)
    return g.set(g.mix(n, (.012, .012, .013), (.034, .033, .032)), g.step(n, .35, .65, .3, .6))


def _paint(name, col, dirt, worn):
    g = G(name); p = g.pos(); r = g.rnd()
    big = g.noise(p, .55, 3, .6); mid = g.noise(p, 3.2, 5, .72); fine = g.noise(p, 17, 5, .8); crk = g.voro(p, 6.5, 'Distance', 'DISTANCE_TO_EDGE')
    w = g.math('ADD', g.math('ADD', g.math('MULTIPLY', big, .55), g.math('MULTIPLY', mid, .6)), g.math('MULTIPLY', fine, .5))
    w = g.math('SUBTRACT', w, g.math('MULTIPLY', r, .28)); w = g.math('SUBTRACT', w, g.step(crk, 0, .05, .13, 0))
    a = g.step(w, worn, worn + .13)
    c = g.mix(g.step(mid, .35, .7, .55, .0), col, dirt); c = g.mix(g.step(fine, .4, .7, .25, 0), c, (.1, .1, .1))
    g.set(c, .6, None, Specular_IOR_Level=.4); return g.alpha(a)


@material('st_paint_white')
def paint_white(): return _paint('st_paint_white', (.70, .70, .67), (.36, .34, .30), .605)
@material('st_paint_yellow')
def paint_yellow(): return _paint('st_paint_yellow', (.66, .40, .045), (.30, .21, .07), .605)
@material('st_paint_tan')
def paint_tan():
    """Epoxy-gravel pedestrian zone surface."""
    g = G('st_paint_tan'); p = g.pos(); a = g.noise(p, .5, 4, .65); s = g.voro(p, 30, 'Color'); b = g.noise(p, 9, 4, .7)
    c = g.mix(g.step(a, .3, .7), (.17, .145, .115), (.27, .235, .185)); c = g.mix(.25, c, s, 'OVERLAY'); c = g.mix(g.step(b, .55, .75, 0, .6), c, (.07, .065, .06))
    return g.set(c, .9, g.bump(g.noise(p, 40, 2), .3, .006))


@material('st_blob')
def blob():
    """Soft oil / grime / spill stain, unit UV."""
    g = G('st_blob'); uv = g.uv(); p = g.pos()
    v = g.N.new('ShaderNodeVectorMath'); v.operation = 'DISTANCE'; g.put(v.inputs[0], uv); v.inputs[1].default_value = (.5, .5, 0)
    d = g.math('ADD', v.outputs['Value'], g.math('MULTIPLY', g.math('SUBTRACT', g.noise(p, 2.2, 5, .7), .5), .55))
    a = g.math('MULTIPLY', g.step(d, .08, .46, 1, 0), g.step(g.rnd(), 0, 1, .35, .8)); a = g.math('MULTIPLY', a, g.step(g.noise(p, 9, 4, .7), .3, .6, .45, 1))
    g.set((.017, .016, .016), g.step(g.rnd(), .3, 1, .65, .35)); return g.alpha(a)


@material('st_slab')
def slab():
    """Sidewalk flags; rnd is per flag."""
    g = G('st_slab'); p = g.pos(); r = g.rnd()
    a = g.noise(p, .35, 5, .62); b = g.noise(p, 2.6, 5, .7); f = g.noise(p, 26, 4, .75); bl = g.noise(p, .9, 3, .6, 1.2)
    c = g.mix(r, (.34, .295, .228), (.60, .525, .405)); c = g.mix(g.step(r, .955, .965), c, (.19, .176, .155)); c = g.mix(g.step(r, .035, .03), c, (.70, .645, .53))
    c = g.mix(g.step(a, .34, .60, .55, 0), c, (.20, .172, .135)); c = g.mix(g.step(b, .33, .58, .5, 0), c, (.19, .165, .13))
    c = g.mix(g.step(bl, .6, .72, 0, .55), c, (.085, .08, .075)); c = g.mix(g.step(f, .35, .7, .35, 0), c, (.09, .085, .08))
    return g.set(c, g.step(b, .3, .7, .7, .92), g.bump(g.math('ADD', b, g.math('MULTIPLY', f, .5)), .3, .008), Specular_IOR_Level=.35)


def _bricks(name, c1, c2, mortar, w, h, gap, dirt=.5, bias=0.):
    g = G(name); p, uv = g.pos(), g.uv(); r = g.rnd()
    k = g.N.new('ShaderNodeTexBrick'); g.put(k.inputs['Vector'], uv); k.inputs['Scale'].default_value = 1; k.inputs['Brick Width'].default_value = w; k.inputs['Row Height'].default_value = h
    k.inputs['Mortar Size'].default_value = gap; k.inputs['Mortar Smooth'].default_value = .2; k.inputs['Bias'].default_value = bias
    g.put(k.inputs['Color1'], (0, 0, 0)); g.put(k.inputs['Color2'], (1, 1, 1)); g.put(k.inputs['Mortar'], (.5, .5, .5))
    big = g.noise(p, .16, 5, .62); mid = g.noise(p, 1.3, 5, .68); fine = g.noise(p, 19, 3, .7)
    c = g.mix(k.outputs['Color'], c1, c2); c = g.mix(g.step(r, 0, 1, 0, .42), c, g.mix(.5, c1, (.20, .155, .135)))
    c = g.mix(g.step(mid, .35, .65, dirt, 0), c, tuple(x * .42 for x in c1)); c = g.mix(g.step(big, .42, .68, 0, .45), c, (.30, .225, .195))
    c = g.mix(g.step(g.noise(p, .7, 4, .6, 1.5), .6, .72, 0, .6), c, (.065, .052, .048)); c = g.mix(g.step(fine, .3, .6, .3, 0), c, (.07, .05, .045))
    c = g.mix(k.outputs['Fac'], c, mortar); h_ = g.math('SUBTRACT', g.math('MULTIPLY', mid, .4), k.outputs['Fac'])
    return g.set(c, g.step(mid, .3, .7, .62, .88), g.bump(h_, .5, .006), Specular_IOR_Level=.35)


@material('st_paver_red')
def paver_red(): return _bricks('st_paver_red', (.29, .13, .088), (.53, .285, .20), (.085, .068, .06), .205, .102, .008)
@material('st_paver_dark')
def paver_dark(): return _bricks('st_paver_dark', (.135, .072, .056), (.225, .128, .10), (.06, .052, .048), .205, .102, .008)
@material('st_paver_grey')
def paver_grey(): return _bricks('st_paver_grey', (.22, .20, .165), (.40, .36, .29), (.08, .076, .072), .62, .31, .010, .4)
@material('st_paver_hex')
def paver_hex(): return _bricks('st_paver_hex', (.20, .182, .15), (.36, .325, .27), (.07, .067, .063), .25, .25, .012, .4)
@material('st_wall_brick')
def wall_brick(): return _bricks('st_wall_brick', (.26, .112, .07), (.44, .215, .14), (.22, .19, .17), .21, .072, .009, .45)
@material('st_coping')
def coping(): return _bricks('st_coping', (.38, .18, .115), (.60, .335, .225), (.17, .14, .125), .30, .105, .009, .3)


@material('st_bench_stone')
def bench_stone():
    g = G('st_bench_stone'); p = g.pos(); r = g.rnd(); a = g.noise(p, .9, 5, .65); b = g.noise(p, 14, 4, .7)
    c = g.mix(r, (.56, .42, .21), (.70, .55, .30)); c = g.mix(g.step(a, .35, .62, .5, 0), c, (.27, .215, .14)); c = g.mix(g.step(b, .35, .6, .3, 0), c, (.2, .16, .1))
    return g.set(c, .7, g.bump(b, .15, .005))


@material('st_granite')
def granite():
    g = G('st_granite'); p = g.pos(); r = g.rnd(); a = g.noise(p, 1.2, 5, .65); b = g.voro(p, 45, 'Color')
    c = g.mix(r, (.24, .222, .19), (.46, .425, .36)); c = g.mix(.3, c, b, 'OVERLAY'); c = g.mix(g.step(a, .35, .62, .65, 0), c, (.09, .085, .08))
    return g.set(c, .75, g.bump(g.noise(p, 30, 3), .25, .004))


@material('st_iron')
def iron():
    """Cast-iron covers: waffle relief polished on top, rust and dirt in the recesses."""
    g = G('st_iron'); tc = g.N.new('ShaderNodeTexCoord').outputs['Object']; r = g.objrnd(); v = g.N.new('ShaderNodeTexVoronoi'); v.distance = 'CHEBYCHEV'; g.put(v.inputs['Vector'], tc); v.inputs['Scale'].default_value = 15; v.inputs['Randomness'].default_value = 0; w = v.outputs['Distance']; n = g.noise(tc, 6, 4, .65)
    h = g.step(w, .30, .40, 1, 0); c = g.mix(h, (.030, .025, .021), g.mix(r, (.085, .076, .068), (.15, .138, .125))); c = g.mix(g.step(n, .5, .7, 0, .5), c, (.10, .045, .022))
    return g.set(c, g.step(n, .3, .7, .38, .7), g.bump(h, .8, .012), Metallic=.65)


@material('st_tactile')
def tactile():
    g = G('st_tactile'); uv = g.uv(); n = g.noise(g.pos(), 4, 4, .65)
    v = g.N.new('ShaderNodeTexVoronoi'); v.distance = 'EUCLIDEAN'; g.put(v.inputs['Vector'], uv); v.inputs['Scale'].default_value = 16; v.inputs['Randomness'].default_value = 0
    h = g.step(v.outputs['Distance'], .2, .36, 1, 0); c = g.mix(g.step(n, .35, .65, .65, 0), (.42, .10, .055), (.12, .06, .045))
    return g.set(c, .7, g.bump(h, .7, .006))


# ------------------------------------------------------------------ foliage
def _leaf(name, dark, light, yellow, trans):
    g = G(name); r, o = g.rnd(), g.objrnd(); p = g.pos(); n = g.noise(p, .55, 2)
    c = g.mix(g.math('ADD', g.math('MULTIPLY', r, .5), g.math('MULTIPLY', o, .5)), dark, light); c = g.mix(g.step(g.math('ADD', g.math('MULTIPLY', n, .6), g.math('MULTIPLY', o, .4)), .55, .78, 0, .55), c, yellow)
    back = g.N.new('ShaderNodeNewGeometry').outputs['Backfacing']; c = g.mix(g.math('MULTIPLY', back, .3), c, (.35, .42, .25))
    g.set(c, .42, None, Specular_IOR_Level=.45)
    t = g.N.new('ShaderNodeBsdfTranslucent'); g.put(t.inputs[0], g.mix(.5, g.mix(1, c, (1.9, 2.0, .9), 'MULTIPLY'), yellow))
    x = g.N.new('ShaderNodeMixShader'); x.inputs[0].default_value = trans; g.L(g.bsdf.outputs[0], x.inputs[1]); g.L(t.outputs[0], x.inputs[2]); g.L(x.outputs[0], g.out.inputs[0]); return g.m


@material('st_leaf')
def leaf(): return _leaf('st_leaf', (.085, .140, .030), (.290, .365, .115), (.43, .46, .16), .48)
@material('st_leaf_hedge')
def leaf_hedge(): return _leaf('st_leaf_hedge', (.015, .045, .010), (.085, .155, .028), (.17, .235, .05), .28)
@material('st_leaf_core')
def leaf_core():
    g = G('st_leaf_core'); return g.set(g.mix(g.noise(g.pos(), 9, 4, .7), (.004, .009, .003), (.020, .036, .010)), 1.0)
@material('st_bark')
def bark():
    """London-plane bark: flaking cream / olive / grey plates."""
    g = G('st_bark'); p = g.pos(); n = g.noise(g.scale(p, 1, 1, .45), 7, 3, .5); m = g.noise(p, 30, 4, .7)
    c = g.mix(g.step(n, .45, .5), (.085, .068, .05), (.21, .185, .135)); c = g.mix(g.step(n, .56, .6), c, (.33, .31, .235)); c = g.mix(g.step(m, .3, .6, .45, 0), c, (.04, .032, .025))
    return g.set(c, .9, g.bump(g.math('ADD', n, g.math('MULTIPLY', m, .4)), .5, .01))


# ------------------------------------------------------------------ furniture colours
PAINTS = dict(st_c_red=(.42, .025, .018), st_c_maroon=(.16, .022, .025), st_c_blue=(.018, .07, .25), st_c_usps=(.015, .045, .19), st_c_green=(.018, .085, .04), st_c_lime=(.36, .42, .05), st_c_yellow=(.68, .40, .02),
              st_c_orange=(.72, .16, .015), st_c_white=(.70, .70, .68), st_c_cream=(.60, .55, .43), st_c_black=(.014, .014, .015), st_c_grey=(.17, .175, .18), st_c_teal=(.02, .20, .20), st_c_brown=(.13, .07, .035))


@material(*PAINTS)
def paint(name):
    g = G(name); c = PAINTS[name]; p = g.pos(); n = g.noise(p, 5, 5, .68); o = g.math('MULTIPLY', g.math('SUBTRACT', g.objrnd(), .5), .3)
    k = g.mix(g.step(n, .38, .62, .38, 0), c, tuple(x * .35 + .02 for x in c)); k = g.mix(g.math('ABSOLUTE', o), k, (.3, .29, .27))
    return g.set(k, g.step(n, .3, .7, .38, .58), None, Coat_Weight=.25, Coat_Roughness=.25)


def _cloth(name, c):
    g = G(name); n = g.noise(g.pos(), 3, 4, .6); k = g.mix(g.step(n, .35, .62, .3, 0), c, tuple(x * .5 for x in c)); g.set(k, .85)
    t = g.N.new('ShaderNodeBsdfTranslucent'); g.put(t.inputs[0], k); x = g.N.new('ShaderNodeMixShader'); x.inputs[0].default_value = .35
    g.L(g.bsdf.outputs[0], x.inputs[1]); g.L(t.outputs[0], x.inputs[2]); g.L(x.outputs[0], g.out.inputs[0]); return g.m


@material('st_cloth_red')
def cloth_red(): return _cloth('st_cloth_red', (.55, .045, .045))
@material('st_cloth_white')
def cloth_white(): return _cloth('st_cloth_white', (.78, .76, .72))
@material('st_cloth_blue')
def cloth_blue(): return _cloth('st_cloth_blue', (.27, .33, .41))


@material('st_glass')
def glass():
    g = G('st_glass'); t = g.N.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.78, .87, .86, 1); g.set((.03, .045, .045), .04, None, Specular_IOR_Level=.8)
    f = g.N.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.5; x = g.N.new('ShaderNodeMixShader'); g.L(g.math('ADD', f.outputs[0], g.step(g.noise(g.pos(), 2, 4, .7), .4, .7, .03, .2), True), x.inputs[0])
    g.L(t.outputs[0], x.inputs[1]); g.L(g.bsdf.outputs[0], x.inputs[2]); g.L(x.outputs[0], g.out.inputs[0]); return g.m


@material('st_glass_dark')
def glass_dark():
    g = G('st_glass_dark'); return g.set(g.mix(g.noise(g.pos(), .8, 2), (.006, .008, .01), (.03, .036, .042)), .07, None, Specular_IOR_Level=.8)


LIGHTS = dict(st_e_red=((1, .05, .02), 14), st_e_green=((.05, 1, .45), 9), st_e_amber=((1, .42, .04), 9), st_e_walk=((1, .95, .85), 7), st_e_hand=((1, .25, .03), 7), st_e_warm=((1, .72, .42), 5), st_e_off=((.05, .01, .01), .2))


@material(*LIGHTS)
def light(name):
    c, e = LIGHTS[name]; g = G(name); g.set(tuple(x * .4 for x in c), .3); g.put(g.bsdf.inputs['Emission Color'], c); g.bsdf.inputs['Emission Strength'].default_value = e; return g.m


@material('st_poster')
def poster():
    """Backlit ad panel (unit UV): colour field, big disc, headline bars and footer; palette and layout change per copy."""
    g = G('st_poster'); uv = g.uv(); r = g.math('FRACT', g.math('ADD', g.rnd(), g.objrnd())); s = g.N.new('ShaderNodeSeparateXYZ'); g.put(s.inputs[0], uv); x, y = s.outputs[0], s.outputs[1]
    def hue(k, col, sat=1.):
        h = g.N.new('ShaderNodeHueSaturation'); h.inputs['Color'].default_value = (*col, 1); g.put(h.inputs['Hue'], g.math('FRACT', g.math('ADD', r, k))); h.inputs['Saturation'].default_value = sat; return h.outputs[0]
    box = lambda v, lo, hi: g.math('MULTIPLY', g.step(v, lo - .004, lo + .004), g.step(v, hi - .004, hi + .004, 1, 0))
    c = g.mix(y, hue(0, (.50, .05, .04)), hue(.08, (.55, .16, .10))); cx = g.math('ADD', .3, g.math('MULTIPLY', r, .4))
    d = g.math('ADD', g.math('POWER', g.math('ABSOLUTE', g.math('SUBTRACT', x, cx)), 2), g.math('MULTIPLY', g.math('POWER', g.math('ABSOLUTE', g.math('SUBTRACT', y, .42)), 2), 2.6))
    c = g.mix(g.step(d, .070, .074, 1, 0), c, hue(.45, (.55, .42, .18))); c = g.mix(g.step(d, .020, .023, 1, 0), c, hue(.6, (.25, .04, .05)))
    for y0, y1, x1 in ((.80, .88, .88), (.69, .76, .66)): c = g.mix(g.math('MULTIPLY', box(y, y0, y1), box(x, .10, x1)), c, (.75, .74, .70))
    c = g.mix(box(y, -1, .09), c, (.02, .02, .022)); c = g.mix(g.math('MULTIPLY', box(y, .03, .06), box(x, .6, .92)), c, (.6, .6, .6))
    g.set(c, .15); g.put(g.bsdf.inputs['Emission Color'], c); g.bsdf.inputs['Emission Strength'].default_value = .6; return g.m


def _pool(g, p, sc, full, gone):
    """Coverage of a pool: 1 in the middle, wandering shoreline, always 0 before the polygon ends (UV = distance from the centre, 1 at the rim)."""
    n = g.N.new('ShaderNodeVectorMath'); n.operation = 'LENGTH'; g.put(n.inputs[0], g.uv()); d = n.outputs['Value']
    shore = g.math('ADD', d, g.math('MULTIPLY', g.math('SUBTRACT', g.noise(p, sc, 5, .62, .8), .5), 2.3))
    return g.math('MULTIPLY', g.step(shore, full, gone, 1, 0), g.step(d, .55, .79, 1, 0))


@material('st_puddle')
def puddle():
    g = G('st_puddle'); p = g.pos(); g.set((.012, .012, .012), .04, g.bump(g.noise(p, 5, 2), .02, .004), Specular_IOR_Level=.6)
    return g.alpha(_pool(g, p, 1.1, .34, .62))


@material('st_damp')
def damp():
    """Wet margin: the asphalt below shows through, darker and smoother."""
    g = G('st_damp'); p = g.pos(); g.set((.030, .028, .026), .36, None, Specular_IOR_Level=.4)
    return g.alpha(g.math('MULTIPLY', _pool(g, p, 1.1, .12, .62), .52))


@material('st_text')
def text():
    g = G('st_text'); return g.set((.80, .80, .78), .5)
