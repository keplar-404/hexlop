"""Snow, winter forest, old timber, lit windows. Materials the city kit does not have."""
from lib.materials import material
from lib.mats.base import G, F


def attr(g, name):
    return F(g, g.node('ShaderNodeAttribute', attribute_type='GEOMETRY', attribute_name=name).outputs['Fac'])


@material('snow', 'snow_roof')
def snow(name):
    g = G(name); at = g.geo.outputs['Position']; a, b = F(g, g.noise(at, .22, 4).outputs[0]), F(g, g.noise(at, 2.6, 5).outputs[0])
    col = g.ramp(a*.7 + b*.3, [(.3, (.66, .71, .79)), (.7, (.84, .865, .90))])
    w = F(g, g.noise(g.vmath('MULTIPLY', at, (1.0, 3.4, 1.0)), .85, 4).outputs[0]); fine = F(g, g.noise(at, 9, 3).outputs[0])
    return g.done(col, .62, normal=g.bump(w*.75 + b*.2 + fine*.05, .16 if name == 'snow' else .17), spec=.25)


@material('snow_ground')
def ground(name):
    """fresh snow, packed grey snow with tyre tracks and grit where the lanes run, trodden snow beside them"""
    g = G(name); at = g.geo.outputs['Position']; a, b, c = F(g, g.noise(at, .16, 4).outputs[0]), F(g, g.noise(at, 1.7, 6).outputs[0]), F(g, g.noise(at, 7, 3).outputs[0])
    d = attr(g, 'lane'); col = g.ramp(a*.65 + b*.35, [(.3, (.62, .675, .76)), (.7, (.83, .86, .90))])
    road = 1 - (d + (b-.5)*.5 + (a-.5)*.8).ss(-.10, .40); dirt = g.ramp(b*.5 + c*.5, [(.33, (.15, .135, .12)), (.50, (.33, .32, .315)), (.68, (.56, .58, .62))])
    track = ((d + 1.35).abs() + (b-.5)*.25).ss(.42, .12)*.65; dirt = g.mix(dirt, (.13, .115, .10), track); foot = (1 - d.ss(.3, 4.5))*(b.ss(.50, .62))*.35
    col = g.mix(g.mix(col, (.50, .53, .58), foot), dirt, road*.92); w = attr(g, 'wood'); col = g.mix(col, (.30, .335, .36), w*.65)
    drift = F(g, g.noise(g.vmath('MULTIPLY', at, (1.0, 3.1, 1.0)), .42, 5).outputs[0]); h = g.fmix(drift*1.2 + b*.12, b*.35 + c*.25, road); return g.done(col, g.fmix(.66, .48, road), normal=g.bump(h, .30), spec=.28)


@material('alp')
def alp(name):
    """far slopes: rock where it is steep, snow where it is not, dark forest up to the tree line"""
    g = G(name); at = g.geo.outputs['Position']; big, small = F(g, g.noise(at, 1/90, 7).outputs[0]), F(g, g.noise(at, 1/9, 8).outputs[0]); level = g.sep(g.geo.outputs['True Normal'])[2]
    s = (level + (big-.5)*.55 + (small-.5)*.45).ss(.56, .70); rock = g.ramp(big*.4 + small*.6, [(.3, (.028, .028, .031)), (.7, (.145, .135, .125))]); col = g.mix(rock, (.80, .83, .88), s)
    tree = F(g, g.noise(at, 1/5.5, 3).outputs[0]); w = attr(g, 'wood'); f = (w + (tree-.5)*1.5 + (big-.5)*.8).ss(.36, .52); dark = g.ramp(tree, [(.35, (.014, .021, .021)), (.62, (.046, .060, .060)), (.80, (.10, .12, .13))])
    return g.done(g.mix(col, dark, f), .8, normal=g.bump(small + tree*f, 2.2), spec=.15)


WOODS = {'timber_dark': [(.05, (.020, .011, .007)), (.4, (.060, .032, .018)), (.65, (.105, .058, .032)), (.95, (.17, .105, .065))], 'timber_warm': [(.05, (.055, .026, .012)), (.4, (.150, .075, .034)), (.65, (.225, .122, .058)), (.95, (.31, .19, .105))],
         'timber_grey': [(.05, (.030, .027, .024)), (.4, (.090, .081, .071)), (.65, (.150, .137, .120)), (.95, (.24, .22, .20))], 'shingle': [(.05, (.022, .018, .016)), (.4, (.060, .050, .044)), (.65, (.10, .085, .073)), (.95, (.17, .15, .13))]}
@material(*WOODS)
def woods(name):
    g = G(name); v = g.uvr(.15, .23, 16, 10); R, Ht, B = g.img('wood', v); m = g.grime(5.3, v); t = R + (g.r-.5)*.42 + (m[0]-.5)*.2
    return g.done(g.scale(g.ramp(t, WOODS[name]), 1 - B*.4), .82, normal=g.bump(Ht, .008))


PAINT = {'carrot': (.55, .16, .02), 'shutter_green': (.028, .085, .050), 'shutter_red': (.17, .022, .016), 'shutter_blue': (.035, .07, .12), 'paint_cream': (.56, .50, .39), 'iron': (.02, .02, .022), 'copper': (.10, .20, .17)}
@material(*PAINT)
def paint(name):
    g = G(name); m = g.grime(1.1, g.uv); col = g.scale(PAINT[name], m[0]*.5 + .72 + (g.r-.5)*.25); return g.done(col, .6)


@material('plaster')
def plaster(name):
    g = G(name); a, b = g.grime(7.3), g.grime(2.1); col = g.ramp((g.r*.8 + a[0]*.2), [(0, (.60, .55, .46)), (.35, (.66, .64, .59)), (.6, (.62, .50, .34)), (.8, (.55, .36, .26)), (1, (.52, .54, .50))])
    return g.done(g.mix(col, (.25, .22, .19), (b[1].ss(.5, .85)*.3).sat()), .85, normal=g.bump(b[0], .01))


@material('plaster_white')
def plaster_white(name):
    g = G(name); a, b, k = g.grime(7.3), g.grime(2.1), g.streak(); col = g.ramp(a[0], [(.2, (.60, .58, .53)), (.8, (.74, .72, .67))])
    return g.done(g.mix(col, (.27, .25, .22), (b[1].ss(.5, .85)*.25 + k[0]*.35).sat()), .85, normal=g.bump(b[0], .01))


@material('win')
def win(name):
    """a pane with a lit or dark room behind it: unit UV per pane (u across, v up), one random number for each window"""
    g = G(name); u, v, _ = g.sep(g.uv); r = g.r; on = g.rr(3) > .42; tone = g.ramp(g.rr(4), [(0, (1.0, .33, .07)), (.45, (1.0, .43, .12)), (.8, (1.0, .52, .19)), (1, (1.0, .68, .38))])
    cur = ((u-.5).abs() > g.rr(5)*.22 + .24)*1.0; fold = ((u*46)._m('SINE')*.5 + .5)*.35 + .40; half = (v > (1.05 - g.rr(6)*.45))*(g.rr(7) > .6); n = F(g, g.noise(g.xyz(u*2.2, v*2.6, r*91), 1.0, 2).outputs[0])
    room = (v*.75 + .45)*(n.ss(.25, .7)*.8 + .35); body = g.fmix(room, fold, cur); body = g.fmix(body, .42, half); lvl = g.rr(8)**2*1.15 + .22
    I = g.geo.outputs['Incoming']; return g.done((.02, .024, .03), .06, emit=tone, emit_s=on*body*lvl*W_LEVEL, ior=1.5)
W_LEVEL = 5.2                                  # how bright the lit windows are


@material('lamp_glow')
def lamp(name): g = G(name); return g.done((.9, .8, .6), .4, emit=(1.0, .50, .17), emit_s=90.0)


@material('spruce')
def spruce(name):
    g = G(name); n = F(g, g.noise(g.geo.outputs['Position'], .9, 2).outputs[0]); col = g.ramp(n*.6 + g.r*.4, [(.2, (.010, .022, .014)), (.8, (.034, .060, .034))]); return g.done(col, .7, spec=.2)
@material('bark')
def bark(name): g = G(name); return g.done(g.ramp(g.r, [(0, (.035, .024, .018)), (1, (.075, .055, .042))]), .9)
@material('ice')
def ice(name): g = G(name); return g.done((.55, .66, .74), .12, spec=.7)
@material('clock')
def clock(name): g = G(name); return g.done((.75, .70, .58), .5, emit=(1.0, .78, .50), emit_s=.9)
@material('gold')
def gold(name): g = G(name); return g.done((.85, .55, .17), .28, metal=1.0)
@material('spire')
def spire(name): g = G(name); v = g.uv; n = F(g, g.noise(v, 3.2, 3).outputs[0]); return g.done(g.ramp(g.r*.5 + n*.5, [(.25, (.030, .026, .026)), (.75, (.095, .080, .072))]), .75)

@material('print')
def footprint(name): g = G(name); return g.done((.40, .44, .53), .75)

@material('veil')
def veil(name):
    """km-scale UV. Streaks are noise squeezed along a slightly tilted wind; lit from below left, warm on the lower edge"""
    g = G(name); u, v, _ = g.sep(g.uv); u = u + 3.4; bend = F(g, g.noise(g.xyz(u*.35, v*.5, 3.1), 1., 3).outputs[0]); w = v + (bend-.5)*1.5 - u*.10
    a = F(g, g.noise(g.xyz(u*.42, w*2.3, 7.7), 1., 7).outputs[0]); b = F(g, g.noise(g.xyz(u*1.7, w*7.0, 1.2), 1., 6).outputs[0]); big = F(g, g.noise(g.xyz(u*.22, v*.5, 9.2), 1., 2).outputs[0])
    m = ((a*.72 + b*.28) + (big-.5)*.55).ss(.47, .64)*.60*v.ss(.0, .5); col = g.ramp(a*.6 + b*.4 + (v-1.8)*.06, [(.35, (1.0, .40, .30)), (.60, (1.0, .55, .46)), (.85, (.80, .60, .70))])
    e = g.node('ShaderNodeEmission'); g.put(e.inputs[0], col); e.inputs[1].default_value = VEIL; t = g.node('ShaderNodeBsdfTransparent'); x = g.node('ShaderNodeMixShader'); g.put(x.inputs[0], m); g.t.links.new(t.outputs[0], x.inputs[1]); g.t.links.new(e.outputs[0], x.inputs[2]); o = g.node('ShaderNodeOutputMaterial'); g.t.links.new(x.outputs[0], o.inputs[0]); return g.m
VEIL = .88                                     # how bright the clouds are. They take no light from the sun lamp, so set this by eye
