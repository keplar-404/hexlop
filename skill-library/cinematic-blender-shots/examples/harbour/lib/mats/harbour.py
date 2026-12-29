"""Harbour shaders: wet quay, sea, container paint, hull paint, crane paint, lamps, rope."""
from lib.materials import material
from lib.mats import base
from lib.mats.base import G, RUST, metal_uv

# New painted steels reuse the library's paint shader: colour, roughness, rust, dirt, chalk
base.PAINTS.update({'hb_crane': ((.030, .115, .27), .36, .20, .34, .10), 'hb_crane_white': ((.56, .56, .53), .40, .26, .42, .0),
                    'hb_safety': ((.60, .20, .02), .40, .18, .35, .05), 'hb_deck': ((.10, .030, .022), .50, .34, .55, .10), 'hb_sheet': ((.21, .25, .25), .46, .30, .55, .16)})
material('hb_crane', 'hb_crane_white', 'hb_safety', 'hb_deck', 'hb_sheet')(base.paints)

CONT = [(.235, .038, .022), (.018, .050, .145), (.060, .190, .330), (.032, .125, .072), (.430, .125, .018), (.440, .430, .400), (.130, .018, .020), (.020, .150, .155), (.330, .215, .050), (.150, .160, .170)]


@material('hb_cont')
def container(name):
    """One colour per container: the mesh carries rnd=0, so g.r is the instance's own random number."""
    g = G(name); v = metal_uv(g); pick = g.rr(1); col = g.mix(CONT[0], CONT[0], 0.0)
    for i in range(1, len(CONT)): col = g.mix(col, CONT[i], pick > i / len(CONT))
    m = g.grime(5.1, v); f = g.grime(.9, v); s = g.streak(4.0, v); T, H, L = g.img('rust', v)
    col = g.scale(col, m[0] * .5 + .72 + (g.rr(3) - .5) * .30); col = g.mix(col, (.36, .35, .33), (m[0].ss(.45, .85) * .16 + g.rr(5) * .10))
    loss = ((L + (g.rr(4) - .5) * .22 + s[1] * .25).ss(.70, .76)).sat(); halo = (s[1] * .9 + (L + s[1] * .2).ss(.56, .72) * .30).sat()
    d = ((m[1].ss(.46, .80) * .5 + f[1].ss(.5, .8) * .3 + s[0] * .8) * .62).sat(); col = g.mix(col, (.050, .046, .042), d * .75); col = g.mix(col, (.22, .10, .045), halo * .6)
    col = g.mix(col, g.ramp(T, [(.2, (.040, .018, .010)), (.5, (.125, .048, .020)), (.85, (.27, .125, .055))]), loss)
    return g.done(col, (.42 + d * .25 + loss * .35) - g.flat * .20, normal=g.bump(H * loss * .8 + m[0] * .2, .004), spec=.5)


@material('hb_mark')
def mark(name):
    g = G(name); v = metal_uv(g); L = g.img('rust', v)[2]; s = g.streak(4.0, v)
    return g.done(g.mix((.56, .55, .52), (.10, .07, .05), (L.ss(.60, .74) * .9 + s[0] * .6).sat()), .5)


def wetness(g):
    """0 = damp, 1 = standing water: long shallow pools that follow the falls of the slab, plus wheel ruts. Smooth noise, so the shorelines are clean."""
    x, y, z = g.P; v = g.xyz(x * 1.0, y * .45, 0.0); a = F_noise(g, .075, v, 1); b = F_noise(g, .24, v, 1); c = F_noise(g, 1.4, v, 1)
    rut = 1 - (((x + 13.5) / 2.45).frac() - .5).abs().ss(.02, .20)
    here = (1 - (x + 70).abs().ss(62, 90)) * (1 - y.ss(330, 440)); return a * .72 + b * .22 + c * .02 + rut * .04 + (g.r - .5) * .02 - (1 - here) * .12


@material('hb_quay')
def quay(name):
    g = G(name); w = g.wuv; R, H, B = g.img('concrete', w, 4.6, rot=.61); A = g.img('asphalt', w, rot=1.1); k = wetness(g); pool = k.ss(.500, .600); damp = k.ss(.34, .50); t = g.grime(3.9)
    tone = R * .7 + A[0] * .25 + (g.r - .5) * .26 + (t[0] - .5) * .25
    col = g.ramp(tone, [(.15, (.040, .040, .040)), (.5, (.105, .102, .096)), (.9, (.200, .192, .178))]); col = g.mix(col, (.020, .019, .018), (B * .6 + t[1].ss(.5, .8) * .55).sat())
    col = g.mix(col, g.scale(col, .42), damp); col = g.mix(col, (.022, .023, .024), pool * .70)
    ripple = F_noise(g, 2.2) * .5
    n = g.bump(H * (1 - pool) + ripple * pool * .05, .006)
    return g.done(col, (g.fmix(.46, .19, damp) + (R - .5) * .10) * (1 - pool) + pool * .07, normal=n, spec=.5)


def F_noise(g, scale, vec=None, detail=3):
    n = g.node('ShaderNodeTexNoise', noise_dimensions='3D'); g.put(n.inputs['Vector'], vec or g.geo.outputs['Position']); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail
    return base.F(g, n.outputs[0])


@material('hb_sea')
def sea(name):
    """Calm harbour water: long swell, wind chop in patches, oily slicks where the chop dies."""
    g = G(name); x, y, z = g.P; v = g.xyz(x * 1.0, y * .55, 0.0); patch = g.grime(140.0)[0].ss(.36, .62); slick = 1 - g.grime(47.0)[1].ss(.50, .70) * .75
    h = F_noise(g, .13, v, 2) * 1.5 + F_noise(g, .52, v, 2) * (patch * .40 + .22) * slick + F_noise(g, 1.9, v, 2) * .10 * slick
    near = g.mix((.010, .020, .022), (.022, .034, .032), g.grime(90.0)[0])
    return g.done(near, .09 + patch * .06, normal=g.bump(h, .26), spec=.5)


@material('hb_hull')
def hull(name):
    """Deep red topsides, black boot topping near the water, plate seams, rust weeping from the seams."""
    g = G(name); u = g.sep(g.uv); v = g.uv; z = g.P[2]; m = g.grime(9.0, v); f = g.grime(2.1, v); s = g.img('streaks', v, 7.0, .5); T, H, L = g.img('rust', v)
    seam = ((u[0] / 9.6).frac() - .5).abs().ss(.4975, .4995).max(((u[1] / 2.6).frac() - .5).abs().ss(.490, .498)); pl = g.white(g.xyz((u[0] / 9.6).floor(), (u[1] / 2.6).floor(), 3.0))[0]
    top = g.scale(g.mix((.225, .026, .017), (.30, .060, .040), m[0].ss(.4, .8) * .6), pl * .22 + .86); boot = g.mix((.018, .018, .020), (.060, .058, .050), m[0]); col = g.mix(boot, top, z.ss(-1.42, -1.34))
    weep = (s[1] * .95 + (L + s[1] * .2).ss(.60, .76) * .35).sat(); d = (s[0] * .55 + f[1].ss(.5, .8) * .25 + (1 - z.ss(-2.9, -.8)) * .55).sat()
    col = g.mix(col, (.045, .040, .036), d * .75); col = g.mix(col, (.20, .085, .035), weep * .75); col = g.mix(col, (.06, .028, .020), seam * .75); scuff = (F_noise(g, .5, g.vmath('MULTIPLY', g.uv, (.25, 3.0, 1.0)), 4).ss(.56, .70) * (1 - (z - 1.5).abs().ss(1.2, 3.0))); col = g.mix(col, (.33, .16, .13), scuff * .55)
    return g.done(col, .34 + d * .25 + weep * .3, normal=g.bump(m[0] * .5 + f[0] * .03 - seam * .22, .022), spec=.5)


for _n, _c, _s in (('hb_sodium', (1, .50, .16), 90.0), ('hb_flood', (1, .80, .55), 70.0), ('hb_head', (1, .88, .70), 60.0), ('hb_tail', (1, .03, .01), 14.0), ('hb_beacon', (1, .35, .02), 40.0), ('hb_cabin', (1, .72, .40), 5.0)):
    material(_n)((lambda c, s: (lambda name: G(name).done((.8, .8, .8), .4, emit=c, emit_s=s)))(_c, _s))


@material('hb_rope')
def rope(name): g = G(name); return g.done(g.mix((.20, .17, .11), (.07, .06, .05), g.grime(1.3, g.uv)[0]), .9)
@material('hb_hivis')
def hivis(name): g = G(name); return g.done(g.mix((.75, .22, .01), (.55, .62, .03), g.rr(1) > .5), .7)
@material('hb_cloth')
def cloth(name): g = G(name); return g.done(g.mix((.018, .022, .035), (.05, .045, .04), g.rr(2)), .9)
@material('hb_helmet')
def helmet(name): g = G(name); return g.done(g.mix((.70, .70, .68), (.65, .40, .02), g.rr(3) > .6), .35)
@material('hb_gull')
def gull(name): g = G(name); return g.done((.52, .52, .50), .7)
@material('hb_gull_tip')
def gull_tip(name): g = G(name); return g.done((.10, .10, .11), .7)
