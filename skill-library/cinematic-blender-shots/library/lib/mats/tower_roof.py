"""Special surfaces of the TOWER roof plant: worn reflective coating on sheet metal, streaked tank skin, blotched tank cone."""
from lib.materials import material
from lib.mats.base import G, metal_uv


@material('tr_coat', 'tr_cone')
def worn_coat(name: str):
    """Silver-white roof coating flaking off dark sheet steel: sharp-edged islands, soot in between, rust freckles."""
    g = G(name)
    R, H, B = g.img('roof', g.scatter(6.0, 1.0))
    a, b, c, e = g.grime(11.0, shift=(.17, .63)), g.grime(3.3, shift=(.41, .22)), g.grime(1.1, shift=(.7, .1)), g.grime(.42, shift=(.2, .9))
    cone = name == 'tr_cone'
    k = a[1] * .34 + b[0] * .30 + c[0] * .22 + e[0] * .16 + R * .12 + (g.r - .5) * .10
    edge = .50 if cone else .565
    flake = k.ss(edge, edge + .045)
    steel = g.ramp(R * .5 + c[1] * .5, [(.2, (.040, .044, .052)), (.55, (.095, .103, .118)), (.9, (.19, .20, .215))] if not cone else
                   [(.2, (.10, .108, .122)), (.55, (.185, .20, .222)), (.9, (.31, .33, .35))])
    coat = g.ramp(R * .6 + c[1] * .4, [(.15, (.24, .245, .25)), (.5, (.43, .435, .435)), (.9, (.62, .62, .605))])
    col = g.mix(steel, coat, (flake * (.92 if not cone else .62)).sat())
    soot = (B * .45 + b[1].ss(.55, .85) * .45 + a[2].ss(.6, .9) * .25).sat()
    col = g.mix(col, (.035, .036, .038), soot * .62)
    col = g.mix(col, (.17, .085, .045), (e[2].ss(.70, .82) * (1 - flake) * .55).sat())
    return g.done(col, .46 + flake * .14 + soot * .25, ((1 - flake) * .55 * (1 - soot)).sat(), normal=g.bump(flake * .5 + H * .4, .006))


@material('tr_tank')
def tank_skin(name: str):
    """Weathered galvanised tank sheet: zinc bloom, vertical run-off, blotches that cross the sheet joints."""
    g = G(name)
    v = metal_uv(g)
    R, H, B = g.img('galv', v)
    m, n = g.grime(2.3, g.uv), g.grime(.7, g.uv)
    s, t = g.streak(2.2, g.uv), g.streak(5.5, g.uv)
    col = g.ramp(R * .35 + m[0] * .40 + n[0] * .25 + (g.r - .5) * .16, [(.2, (.15, .16, .175)), (.5, (.275, .29, .305)), (.82, (.46, .475, .485))])
    col = g.mix(col, (.60, .61, .61), (n[1].ss(.58, .80) * .35 + t[0].ss(.5, .9) * .22).sat())
    d = (s[0] * .75 + m[1].ss(.48, .80) * .45 + B * .3).sat()
    col = g.mix(col, (.070, .068, .066), d * .72)
    col = g.mix(col, (.20, .10, .052), (s[1] * .45 + t[1] * .25).sat())
    return g.done(col, .42 + R * .10 + d * .28, .62 - d * .35, normal=g.bump(H + n[0] * .5, .005))


@material('tr_lattice')
def lattice_paint(name: str):
    """Old olive-brown mast paint. Deliberately matt and non-metallic: thin members in broken sun must not fire off white specks."""
    g = G(name)
    m, n = g.grime(1.9, shift=(.3, .55)), g.grime(.5, shift=(.6, .2))
    col = g.ramp(m[0] * .6 + g.r * .4, [(.15, (.095, .088, .068)), (.5, (.150, .140, .110)), (.85, (.215, .200, .165))])
    col = g.mix(col, (.16, .085, .045), (n[1].ss(.55, .85) * .45).sat())
    return g.done(col, .80, 0.0)
