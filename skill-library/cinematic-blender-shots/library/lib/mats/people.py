"""Crowd, bird and paper shaders.
Colours are per INSTANCE: the crowd point cloud carries colour attributes c_out c_in c_bot c_shoe c_hair c_skin c_acc, read here
through the instancer, so one mesh library gives a thousand differently dressed people."""
from lib.materials import material
from lib.mats.base import G, F


def _inst(g, name, out='Color'):
    a = g.node('ShaderNodeAttribute', attribute_type='INSTANCER', attribute_name=name); return a.outputs[out]
def _obj(g): return g.once('obj', lambda: g.node('ShaderNodeTexCoord').outputs['Object'])


def _cloth(name, attr, rough, sheen, weave, fold=.010, light=1.0, coat=None):
    def f():
        g = G(name); c = _inst(g, attr); v = _obj(g)
        n = F(g, g.noise(g.vmath('MULTIPLY', v, (1, 1, .45)), 13, 3).outputs[0]); fine = F(g, g.noise(g.uv, weave, 2).outputs[0])
        worn = F(g, g.noise(v, 4.5, 4).outputs[0])
        col = g.scale(c, (n * .35 + fine * .35 + worn * .35 + .48 + (g.r - .5) * .16) * light)
        # threads lift the darkest cloth a little: real black wool never reads as a hole
        col = g.mix(col, (.035, .035, .038), .10)
        h = n * 1.0 + fine * .10; m = g.done(col, rough, normal=g.bump(h, fold, strength=.75), spec=.25, coat=coat)
        b = next(k for k in g.t.nodes if k.type == 'BSDF_PRINCIPLED')
        if 'Sheen Weight' in b.inputs: b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .45
        return m
    material(name)(f)
_cloth('ppl_outer', 'c_out', .86, .10, 260)
_cloth('ppl_inner', 'c_in', .84, .08, 300)
_cloth('ppl_bottom', 'c_bot', .88, .08, 320)
_cloth('ppl_nylon', 'c_out', .46, .0, 180, .016)          # puffers, windbreakers: soft shine along the quilting
_cloth('ppl_acc', 'c_acc', .52, .0, 200, .006)            # bags, hats, scarves
_cloth('ppl_knit', 'c_acc', .95, .18, 90, .012)


@material('ppl_skin')
def skin():
    g = G('ppl_skin'); c = _inst(g, 'c_skin'); n = F(g, g.noise(_obj(g), 22, 3).outputs[0]); col = g.scale(c, n * .3 + .86)
    m = g.done(col, .48, spec=.45); b = next(k for k in g.t.nodes if k.type == 'BSDF_PRINCIPLED'); b.inputs['Subsurface Weight'].default_value = .08; b.inputs['Subsurface Scale'].default_value = .012; return m


@material('ppl_hair')
def hair():
    g = G('ppl_hair'); c = _inst(g, 'c_hair'); s = F(g, g.noise(g.vmath('MULTIPLY', g.uv, (90, 7, 1)), 1.0, 3).outputs[0]); col = g.scale(c, s * .7 + .65)
    return g.done(col, .52 + s * .15, normal=g.bump(s, .004, strength=.6), spec=.28)


@material('ppl_shoe')
def shoe():
    g = G('ppl_shoe'); c = _inst(g, 'c_shoe'); n = F(g, g.noise(_obj(g), 30, 3).outputs[0]); return g.done(g.mix(g.scale(c, n * .3 + .85), (.12, .11, .095), n.ss(.5, .9) * .4), .42, spec=.45)


def _plain(name, c, rough, metal=0.0, coat=None, emit=None, es=0.0):
    def f():
        g = G(name); n = F(g, g.noise(_obj(g), 24, 3).outputs[0]); return g.done(g.scale(c, n * .3 + .85), rough, metal=metal, coat=coat, emit=emit, emit_s=es)
    material(name)(f)
for a in (('ppl_sole', (.10, .098, .092), .8), ('ppl_sole_white', (.58, .57, .54), .7), ('ppl_black', (.014, .014, .015), .42), ('ppl_leather', (.085, .042, .022), .42), ('ppl_white', (.72, .71, .68), .55), ('ppl_kraft', (.40, .27, .155), .75),
          ('ppl_metal', (.55, .55, .56), .28, .9), ('ppl_dog', (.34, .20, .095), .9), ('ppl_dog_dark', (.028, .022, .018), .85), ('ppl_screen', (.03, .03, .035), .10, 0.0, .8, (.62, .78, 1.0), .7),
          ('ppl_red', (.48, .025, .02), .5), ('ppl_rubber', (.02, .02, .02), .8)): _plain(*a)


@material('bird_grey', 'bird_white', 'bird_dark')
def bird(name):
    """feathers: barred along the wing, slight light leak through the vane"""
    g = G(name); c = {'bird_grey': (.215, .225, .25), 'bird_white': (.74, .74, .73), 'bird_dark': (.035, .036, .042)}[name]
    r = F(g, g.node('ShaderNodeObjectInfo').outputs['Random']); s = F(g, g.noise(g.vmath('MULTIPLY', g.uv, (60, 9, 1)), 1.0, 2).outputs[0])
    col = g.scale(c, (s * .5 + .72) * (r * .5 + .72)); m = g.done(col, .62, spec=.3); b = next(k for k in g.t.nodes if k.type == 'BSDF_PRINCIPLED')
    L = g.t.links.new; t = g.node('ShaderNodeBsdfTranslucent'); L(col, t.inputs[0]); x = g.node('ShaderNodeMixShader'); x.inputs[0].default_value = .22
    L(b.outputs[0], x.inputs[1]); L(t.outputs[0], x.inputs[2]); L(x.outputs[0], next(k for k in g.t.nodes if k.type == 'OUTPUT_MATERIAL').inputs[0]); return m
@material('bird_beak')
def beak(): g = G('bird_beak'); return g.done((.55, .30, .06), .45)


@material('litter_paper', 'litter_news', 'litter_leaf', 'litter_bag')
def litter(name):
    g = G(name); c = {'litter_paper': (.70, .69, .65), 'litter_news': (.50, .48, .43), 'litter_leaf': (.30, .17, .045), 'litter_bag': (.62, .63, .64)}[name]
    x, y, z = g.sep(g.uv); ink = 0.0
    col = g.scale(c, F(g, g.noise(g.uv, 14, 3).outputs[0]) * .3 + .84)
    if name == 'litter_news':
        row = ((y * 95).frac() < .5) * ((x * 14).frac() < .88) * (F(g, g.noise(g.uv, 160, 1).outputs[0]) > .44); col = g.mix(col, (.05, .05, .05), row * .75)
    m = g.done(col, .7 if name != 'litter_bag' else .35, spec=.3); b = next(k for k in g.t.nodes if k.type == 'BSDF_PRINCIPLED')
    L = g.t.links.new; t = g.node('ShaderNodeBsdfTranslucent'); L(col, t.inputs[0]); q = g.node('ShaderNodeMixShader'); q.inputs[0].default_value = .35
    L(b.outputs[0], q.inputs[1]); L(t.outputs[0], q.inputs[2]); L(q.outputs[0], next(k for k in g.t.nodes if k.type == 'OUTPUT_MATERIAL').inputs[0]); return m
