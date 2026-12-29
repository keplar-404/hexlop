"""Vehicle shaders. Car paint reads the colour of the OBJECT (o.color rgb); o.color alpha = brake light 0..1 (animated);
custom properties o['metal'] (0..1 flake), o['dirt'] (0..1). o.pass_index: 1 = left indicator lit, 2 = right, 3 = both (animated)."""
from lib.materials import material
from lib.mats.base import G, F

def _obj(g, name, out='Fac'):
    a = g.node('ShaderNodeAttribute', attribute_type='OBJECT', attribute_name=name); return F(g, a.outputs[out])
def _info(g): return g.once('oi', lambda: g.node('ShaderNodeObjectInfo'))
def _loc(g): return g.once('loc', lambda: g.sep(g.node('ShaderNodeTexCoord').outputs['Object']))
def _dust(g, top=.5):
    """road film: lower flanks, tail, settled dust on top faces. Object space, so it rides with the car."""
    x, y, z = _loc(g); v = g.node('ShaderNodeTexCoord').outputs['Object']; r = F(g, _info(g).outputs['Random'])
    v = g.vmath('ADD', v, g.xyz(r * 37, r * 91, r * 13)); n = F(g, g.noise(v, 1.7, 5).outputs[0]); f = F(g, g.noise(g.vmath('MULTIPLY', v, (3, 3, 14)), 2.2, 4).outputs[0])
    low = (1 - z.ss(.25, 1.05)) * (n * .9 + .25); nz = g.sep(g.geo.outputs['Normal'])[2]
    return (low * .8 + nz.ss(.5, 1) * n.ss(.45, .80) * .17 * top + f.ss(.55, .8) * (1 - nz.ss(.3, .8)) * .22).sat(), r

@material('veh_paint', 'veh_paint_box')
def paint(name):
    g = G(name); i = _info(g); d, r = _dust(g, 1.0 if name == 'veh_paint' else 2.2); m = _obj(g, 'metal'); k = _obj(g, 'dirt') * .65 + .28
    col = g.scale(i.outputs['Color'], r * .10 + .93); col = g.mix(col, (.155, .140, .118), d * k)
    b = g.done(col, g.fmix(.42, .30, m) + d * .35, metal=m * .62 * (1 - d * .8), coat=(1 - d * k * 1.2).sat() if name == 'veh_paint' else .25, spec=.5); return b

@material('veh_white', 'veh_roofwhite', 'veh_alu', 'veh_orange')
def box(name):
    g = G(name); d, r = _dust(g, 2.6 if name == 'veh_roofwhite' else 1.4); s = g.grime(2.1, g.uv); st = g.grime(.7, g.vmath('MULTIPLY', g.uv, (.3, 1, 1)))
    c = {'veh_white': (.74, .74, .72), 'veh_roofwhite': (.78, .775, .75), 'veh_alu': (.55, .56, .57), 'veh_orange': (.72, .20, .008)}[name]
    col = g.scale(c, s[0] * .16 + .86 + (g.rr(2) - .5) * .05); w = (s[1].ss(.5, .85) * .35 + st[2].ss(.6, .95) * .25 + d * .6).sat(); col = g.mix(col, (.17, .155, .135), w * .62)
    return g.done(col, .36 + w * .3, metal=.75 if name == 'veh_alu' else 0.0, coat=.2)

def _plain(name, c, ro, metal=0.0, dust=.35, coat=None):
    def f():
        g = G(name); d, r = _dust(g, 1.2); return g.done(g.mix(g.scale(c, g.r * .2 + .9), (.14, .127, .108), d * dust), ro + d * .2, metal=metal, coat=coat)
    material(name)(f)
for a in (('veh_trim', (.018, .018, .019), .55), ('veh_gap', (.004, .004, .004), .9, 0.0, .1), ('veh_black', (.010, .010, .011), .18, 0.0, .3, .6), ('veh_chrome', (.72, .72, .73), .12, 1.0, .35), ('veh_rim', (.42, .43, .45), .28, .9, .55),
          ('veh_rim_dark', (.045, .046, .05), .35, .7, .4), ('veh_tyre', (.016, .016, .017), .78, 0.0, .55), ('veh_steel', (.16, .165, .17), .45, .8, .6), ('veh_under', (.008, .008, .008), .9, 0.0, .3), ('veh_yellow', (.80, .40, .012), .35, 0.0, .3, .6),
          ('veh_red', (.50, .022, .016), .33, 0.0, .3, .6), ('veh_blue', (.018, .075, .30), .33, 0.0, .3, .6), ('veh_green', (.03, .19, .075), .35, 0.0, .3, .5), ('veh_cream', (.62, .52, .35), .4, 0.0, .3, .4), ('veh_navy', (.012, .020, .055), .35, 0.0, .3, .6),
          ('veh_int', (.028, .027, .027), .75, 0.0, 0.0), ('veh_int_tan', (.17, .115, .070), .65, 0.0, 0.0), ('veh_int_grey', (.10, .10, .105), .75, 0.0, 0.0), ('veh_skin', (.36, .20, .13), .55, 0.0, 0.0), ('veh_cloth_a', (.05, .065, .10), .9, 0.0, .1), ('veh_cloth_b', (.30, .29, .27), .9, 0.0, .1),
          ('veh_cloth_c', (.33, .05, .035), .9, 0.0, .1), ('veh_denim', (.035, .05, .085), .9, 0.0, .1), ('veh_wood', (.22, .14, .075), .8, 0.0, .3), ('veh_ply', (.36, .26, .15), .8, 0.0, .3)): _plain(*a)

@material('veh_glass', 'veh_glass_tint')
def glass(name):
    """thin sheet: tinted see-through + reflection, light dust film. The clear panes are the curved windshields: a near-perfect mirror there
    shrinks whole facades below a pixel and the denoiser keeps the speckle, so their reflection is soft."""
    g = G(name); clear = name == 'veh_glass'; t = (.30, .34, .34) if clear else (.16, .17, .18); d, r = _dust(g, .8); L = g.t.links.new
    tr = g.node('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (*t, 1); gl = g.node('ShaderNodeBsdfGlossy'); gl.inputs[0].default_value = (.95, .97, 1, 1); gl.inputs['Roughness'].default_value = .13 if clear else .025
    df = g.node('ShaderNodeBsdfDiffuse'); df.inputs[0].default_value = (.24, .23, .21, 1); fr = g.node('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.62
    a = g.node('ShaderNodeMixShader'); g.put(a.inputs[0], d * .10 + .010); L(tr.outputs[0], a.inputs[1]); L(df.outputs[0], a.inputs[2])
    b = g.node('ShaderNodeMixShader'); g.put(b.inputs[0], (F(g, fr.outputs[0]) * (1.0 if clear else 1.25) + .01).sat()); L(a.outputs[0], b.inputs[1]); L(gl.outputs[0], b.inputs[2])
    o = g.node('ShaderNodeOutputMaterial'); L(b.outputs[0], o.inputs[0]); return g.m

def lamp(name, base, emit, fn, ro=.12):
    def f(): g = G(name); return g.done(base, ro, coat=1.0, emit=emit, emit_s=fn(g))
    material(name)(f)
def _brake(g): return F(g, _info(g).outputs['Alpha'])
def _idx(g, k): i = F(g, _info(g).outputs['Object Index']); return ((i - k).abs() < .5).max((i - 3).abs() < .5)
lamp('veh_lens', (.50, .52, .55), (.8, .9, 1), lambda g: 0.0)
lamp('veh_head', (.8, .8, .8), (1.0, .93, .82), lambda g: 7.0)
lamp('veh_tail', (.30, .006, .006), (1.0, .020, .010), lambda g: _brake(g) * 8.0 + .22)          # tail light, flares when braking
lamp('veh_stop', (.22, .006, .006), (1.0, .020, .010), lambda g: _brake(g) * 9.0)                # centre stop lamp only
lamp('veh_ind_l', (.50, .16, .01), (1.0, .33, .02), lambda g: _idx(g, 1) * 14.0)
lamp('veh_ind_r', (.50, .16, .01), (1.0, .33, .02), lambda g: _idx(g, 2) * 14.0)
lamp('veh_marker', (.50, .16, .01), (1.0, .36, .03), lambda g: .8)
lamp('veh_taxi_lit', (.80, .78, .70), (1.0, .86, .55), lambda g: 2.4)
lamp('veh_taxi_off', (.72, .70, .64), (1.0, .86, .55), lambda g: 0.0)
lamp('veh_screen', (.02, .02, .02), (1.0, .42, .06), lambda g: 3.5)
lamp('veh_dash', (.02, .02, .02), (.35, .55, 1.0), lambda g: .5)
lamp('veh_police_r', (.45, .01, .01), (1, .03, .02), lambda g: .4)
lamp('veh_police_b', (.01, .04, .45), (.03, .15, 1), lambda g: .4)
lamp('veh_cabin', (.75, .78, .78), (.95, 1.0, .96), lambda g: 1.6)                               # bus interior light strips
