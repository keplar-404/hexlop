"""TOWER ROOF - everything standing in the roof well of the TOWER (shell: assets/tower.py, props: assets/kit_roof.py).

Public:  build()
         TANK, MAST1, MAST2   (x, y, z) of the hero props; STEEL_Z top of the parapet-level steel
         kinds registered in the roof kit:  K.put('tr_tank' | 'tr_deck' | 'tr_box' | 'tr_mastgear' ...)

Positions were triangulated between t_ref 1.4, 4.0 and 6.2 (graded_start / clay_full / graded_end), not read off the plan images:
    tank            centre (-59.4,-118.6), dunnage top 124.8, apex 136.4, r 3.6
    front fan row   hubs y -127.0, x -60.5 -65.3 -70.0 -74.7, z 124.7
    fan row B       hubs y -106.3, x -54.1 -58.9 -63.7, deck 124.1, front face y -109.4
    single fan C    hub (-63.0,-99.2), deck 122.3
    pipe portal     x -59.7 / -58.9, z 132.6, y -110.5 .. -101.3
    mast 1 / 2      axes (-55.0,-98.2) / (-55.8,-77.2)
    long tower      x -85 .. -77, y -88.7 .. -72, deck 125.6
"""
from typing import Optional, Sequence

from assets import kit_roof as K
from assets import tower as TW
from lib.core import *

Z0 = TW.ROOF_Z
X0, Y0, X1, Y1 = TW.ROOF_RECT
TANK = (-59.3, -118.1, Z0)
MAST1 = (-55.0, -98.2, Z0)
MAST2 = (-55.8, -77.25, Z0)
STEEL_Z = 126.30                                    # centre line of the parapet-level tubes
COAT, SKIN, LATTICE = 'tr_coat', 'tr_tank', 'tr_lattice'   # lib/mats/tower_roof.py
GALV, DIRTY, WHITE, DARK = 'metal_galv', 'metal_galv_dirty', 'metal_white', 'interior_dark'
NS_LINES = (-71.6, -68.2, -64.6)                    # north-south tubes of the steel grid
CROSS_Y = [y for y in TW.FIN_Y if y > -90]          # cross tubes sit on the parapet posts


def _v(*a: float) -> np.ndarray:
    return np.array(a, float)


# ================================================================ building blocks registered as kit kinds
def _skin(mb: MB, lo: Sequence[float], hi: Sequence[float], s: str, how: str, mat_case: str, rr: np.random.Generator) -> None:
    """One side of a casing. how: 'l' louvres, 'r' ribbed sheet, 'p' flat screwed panels, 'm' coarse open grid over dark fill."""
    F, lu, lv = K._bf(lo, hi, s)
    n = max(2, int(round(lu / 1.25)))
    us = np.linspace(.1, lu - .1, n + 1)
    if how in 'lm':
        nv = max(1, int(round(lv / 1.45)))
        vs = np.linspace(.06, lv - .30, nv + 1)
        mb.box((.1, lv - .30, -.12), (lu - .1, lv, -.004), mat_case, .01, F)
        for a, b in zip(us[:-1], us[1:]):
            for c, d in zip(vs[:-1], vs[1:]):
                if how == 'l':
                    K._louvre(mb, (F @ T(a + .03, c + .02, -.03), b - a - .06, d - c - .05), max(5, int((d - c) / .14)), depth=.15, back_d=.2)
                else:
                    P = [(F @ _v(u, v, -.18, 1))[:3] for u, v in ((a, c), (b, c), (b, d), (a, d))]
                    mb.quad(*P, 'metal_louvre_dark')
                    for q in np.arange(c + .20, d - .04, .30):
                        mb.box((a + .03, q - .035, -.10), (b - .03, q + .035, -.03), WHITE, 0, F)
                    for q in np.arange(a + .22, b - .08, .30):
                        mb.box((q - .035, c, -.05), (q + .035, d, -.005), WHITE, 0, F)
                    if (round(a / (b - a)) + round(c / (d - c))) % 2 == 0:                             # diagonal brace in every other panel
                        p, q = [(F @ _v(u, v, .012, 1))[:3] for u, v in ((a, c), (b, d))]
                        mb.beam(p, q, .06, .03, WHITE, up=F[:3, 2])
                mb.box((a, d - .035, -.09), (b, d + .03, .016), GALV if how == 'l' else WHITE, .006, F)
        for u in us:
            mb.box((u - .04, 0, -.12), (u + .04, lv - .02, .035), GALV, .008, F)
        return
    K._panels(mb, (F @ T(.1, 0, -.05), lu - .2, lv), n, 2 if lv > 2.4 else 1, mat_case, th=.04, drop=.10, mat2=DIRTY)
    if how == 'r':
        sub = MB('rib')
        sub.box((-.03, .08, -.02), (.03, lv - .10, .03), mat_case, .012)
        K._copies(mb, sub, [F @ T(a + (b - a) * (k + .5) / 4, 0, -.004) for a, b in zip(us[:-1], us[1:]) for k in range(4)])
    for u in us[1:-1]:
        mb.box((u - .035, 0, -.03), (u + .035, lv, .025), GALV, .008, F)
    k = int(rr.integers(0, n))
    if lv > 1.9:
        K._door(mb, F, us[k] + .14, .12, min(.8, us[k + 1] - us[k] - .3), min(1.75, lv - .4), mat_case, louvre=True, frame_mat=GALV)
    K._placard(mb, F @ T(0, 0, .02), us[(k + 1) % n] + .3, lv * .6, .30, .2, rr.choice(['plastic_white', 'paint_yellow']))


def _deck_top(mb: MB, w: float, d: float, h: float, mat_: str, rr: np.random.Generator, drop: float = .14) -> None:
    """Sheet-metal deck: separate panels, lapped battens, folded edge, lifting eyes."""
    f = K._bf((-w / 2 - .03, -d / 2 - .03, 0), (w / 2 + .03, d / 2 + .03, h - .02), 'Z')
    nu, nv = max(2, int(w / 1.5)), max(2, int(d / 1.5))
    K._panels(mb, f, nu, nv, mat_, gap=.014, th=.035, screws=True, drop=drop, mat2=DIRTY)
    for s in 'xXyY':
        F, lu, lv = K._bf((-w / 2 - .05, -d / 2 - .05, h - .14), (w / 2 + .05, d / 2 + .05, h + .06), s)
        mb.box((0, 0, -.006), (lu, lv, .014), GALV, .004, F)
    for sx in (-1, 1):
        for sy in (-1, 1):
            K._torus(mb, (sx * (w / 2 - .2), sy * (d / 2 - .2), h + .09), .06, .014, 'metal_dark', 14, 5, R(90, 'x') @ R(rr.uniform(0, 90), 'y'))
    for _ in range(int(w * d / 14)):                                                     # repair plates
        x, y = rr.uniform(-w / 2 + .5, w / 2 - .5), rr.uniform(-d / 2 + .4, d / 2 - .4)
        mb.cbox((x, y, h + .028), (rr.uniform(.3, .8), rr.uniform(.25, .6), .012), rr.choice([DIRTY, GALV, mat_]), .003, rr.uniform(-8, 8))


@K.kind
def tr_deck(mb: MB, rr: np.random.Generator, w: float = 8, d: float = 5, h: float = 3.6, fans: tuple = ((0, 0, 2.0),), sh: float = .85, sides: str = 'rrll',
            blades: int = 9, guard: bool = False, blade_mat: str = DIRTY, mat_case: str = WHITE, hoops: str = '', clutter: bool = True) -> list:
    """Fan deck on a casing. fans = ((x, y, r), ...) local; sides = treatment of x X y Y; hoops = sides wrapped in bent-pipe guards."""
    rot: list = []
    X, Y, zs = w / 2, d / 2, .32
    K._skid(mb, w, d, zs, n=max(3, int(w / 1.8)))
    mb.box((-X - .06, -Y - .06, zs), (X + .06, Y + .06, zs + .42), mat_case, .02)
    mb.box((-X + .34, -Y + .34, zs + .3), (X - .34, Y - .34, h - .08), DARK)
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.box((sx * X - (.14 if sx > 0 else 0), sy * Y - (.14 if sy > 0 else 0), zs + .42), (sx * X + (.14 if sx < 0 else 0), sy * Y + (.14 if sy < 0 else 0), h), GALV, .02)
    lo, hi = (-X, -Y, zs + .42), (X, Y, h - .02)
    for s, how in zip('xXyY', sides):
        _skin(mb, lo, hi, s, how, mat_case, rr)
    _deck_top(mb, w, d, h, COAT, rr)
    zd = h + .015
    for x, y, r in fans:
        K._add_fan(mb, rot, rr, (x, y, zd), r, sh, blades, None, guard, GALV, blade_mat)
        if clutter and r > 1.2:                                                          # gear motor, conduit and grease line beside each stack
            a = rr.choice([40, 140, 220, 320]) + rr.uniform(-8, 8)
            p = _v(x, y, zd) + K._p(a, r + .45)
            if abs(p[0]) < X - .25 and abs(p[1]) < Y - .2:
                mb.box(p - _v(.22, .17, 0), p + _v(.22, .17, .12), 'metal_dark', .01)
                mb.cyl(p + _v(-.24, 0, .27), p + _v(.24, 0, .27), .15, rr.choice(['metal_green', 'metal_grey', 'metal_dark']), 14)
                mb.tube([p + _v(.1, 0, .15), p + _v(.1, 0, .05), _v(p[0] + .1, np.sign(p[1] or 1) * (Y - .06), zd + .05)], .018, 'metal_dark', 6, bend=.06)
    if clutter:                                                                          # conduit along the deck edge, junction boxes, dropped things
        e = -Y + .16
        mb.tube([(-X + .1, e, zd + .06), (X - .2, e, zd + .06), (X - .2, e, zd + .06 + .001), (X - .2, Y - .3, zd + .06)], .022, 'metal_dark', 6, bend=.15)
        for k in range(max(2, int(w / 3))):
            mb.cbox((rr.uniform(-X + .5, X - .5), e, zd + .12), (.26, .18, .2), 'metal_grey', .01)
    for s in hoops:
        F, lu, lv = K._bf((-X, -Y, 0), (X, Y, h), s)
        n = max(2, int(round(lu / 3.6)))
        for u in np.linspace(.35, lu - .35, n + 1):                                      # two-bend pipe guards from the deck to the floor
            mb.tube([(F @ _v(u, v, o, 1))[:3] for v, o in ((lv + .02, -.75), (lv + .62, -.75), (lv + .62, .55), (lv * .30, .95), (.02, .95))], .06, 'metal_grey', 12, bend=.28)
            mb.tube([(F @ _v(u, v, o, 1))[:3] for v, o in ((lv * .62, .02), (lv * .62, .74))], .03, 'metal_grey', 8)
        for v, o in ((lv * .62, .74), (lv * .30, .95)):
            mb.tube([(F @ _v(.1, v, o, 1))[:3], (F @ _v(lu - .1, v, o, 1))[:3]], .035, 'metal_grey', 8)
    return rot


@K.kind
def tr_box(mb: MB, rr: np.random.Generator, w: float = 5, d: float = 8, h: float = 3, sides: str = 'rrrr', mat_case: str = WHITE, top: str = 'tr_coat',
           lip: float = .16, skid: bool = True) -> None:
    """Plant casing / small plant room with a lapped membrane roof, drip edge, hatch and penetrations."""
    X, Y = w / 2, d / 2
    z = .3 if skid else 0
    if skid:
        K._skid(mb, w, d, z, n=max(3, int(w / 1.8)))
        mb.box((-X - .03, -Y - .03, z), (X + .03, Y + .03, z + .14), 'metal_dark', .015)
    else:
        mb.box((-X - .06, -Y - .06, -.02), (X + .06, Y + .06, .22), 'concrete_dirty', .02)
    mb.box((-X + .33, -Y + .33, z + .1), (X - .33, Y - .33, h - .1), DARK)
    lo, hi = (-X, -Y, z + .14), (X, Y, h)
    for s, how in zip('xXyY', sides):
        _skin(mb, lo, hi, s, how, mat_case, rr)
    mb.box((-X - .08, -Y - .08, h - .06), (X + .08, Y + .08, h + .05), top, .015)
    for lo2, hi2 in (((-X - .1, -Y - .1), (X + .1, -Y + .04)), ((-X - .1, Y - .04), (X + .1, Y + .1)), ((-X - .1, -Y + .04), (-X + .04, Y - .04)), ((X - .04, -Y + .04), (X + .1, Y - .04))):
        mb.box((*lo2, h - .10), (*hi2, h + .05 + lip), GALV, .014)                       # folded edge upstand
    for x in np.arange(-X + 1.0, X - .2, 1.02):                                          # membrane laps
        mb.box((x - .05, -Y + .05, h + .05), (x + .05, Y - .05, h + .056 + rr.uniform(0, .004)), rr.choice([top, 'roof_membrane_grey']), 0, rnd=rr.random())
    for _ in range(int(w * d / 7)):
        mb.cbox((rr.uniform(-X + .6, X - .6), rr.uniform(-Y + .6, Y - .6), h + .062), (rr.uniform(.3, 1.2), rr.uniform(.3, 1.4), .006), rr.choice(['roof_tar', 'roof_membrane_grey', top]), 0,
                rr.uniform(-4, 4))
    for _ in range(int(w * d / 9)):                                                      # pitch pockets and stub pipes
        x, y, r = rr.uniform(-X + .5, X - .5), rr.uniform(-Y + .5, Y - .5), rr.uniform(.03, .08)
        mb.cbox((x, y, h + .08), (r * 5, r * 5, .07), 'metal_dark', .01, rr.uniform(0, 45))
        mb.cyl((x, y, h + .05), (x, y, h + rr.uniform(.3, .8)), r, rr.choice([GALV, 'metal_rust_dark']), 12)
    x, y = rr.uniform(-X + .9, X - .9), rr.uniform(-Y + 1, Y - 1)
    mb.box((x - .45, y - .55, h + .04), (x + .45, y + .55, h + .34), GALV, .015)
    mb.box((x - .50, y - .60, h + .34), (x + .50, y + .60, h + .40), DIRTY, .015)
    mb.tube([(x - .1, y - .5, h + .40), (x - .1, y - .5, h + .47), (x + .1, y - .5, h + .47), (x + .1, y - .5, h + .40)], .012, 'metal_dark', 6, bend=.02)


@K.kind
def tr_tank(mb: MB, rr: np.random.Generator, r: float = 3.45, h: float = 8.85, leg: float = 4.3, half: float = 3.65, rise: float = 2.4) -> None:
    """The hero steel tank: finely corrugated galvanised sheets, three pairs of bright hoops, sheet-metal cone, braced square dunnage."""
    zs = K._stand(mb, half, leg, DIRTY, beam=.34, col=.28, joists=0, style='v')
    for k in range(9):
        y = -r * .94 + 1.88 * r * k / 8
        mb.ibeam((-half, y, zs - .1), (half, y, zs - .1), .15, .2, DIRTY, .016)
    for x in (-half * .5, 0, half * .5):
        mb.ibeam((x, -half, zs - .32), (x, half, zs - .32), .16, .22, DIRTY, .016)
    zb = zs + .02
    K._lathe(mb, [(0, zb), (r + .08, zb), (r + .08, zb + .05), (r, zb + .05)], DIRTY, 96)
    courses, z = 8, zb + .05
    H = (h - .05) / courses
    riv = []
    for c in range(courses):                                                             # corrugated strakes, each made of six curved sheets
        o = .010 * (c % 2)
        n = int(H / .0275)
        t = np.linspace(0, 1, n + 1)
        prof = [(r + o + .0038 * math.sin(2 * math.pi * q * H / .11), z + q * H) for q in t]
        st = rr.uniform(0, 60)
        for q in range(6):
            a0 = st + q * 60
            K._lathe(mb, prof, SKIN, 14, a0=a0, a1=a0 + 60.02, rnd=rr.random())
            K._lathe(mb, [(r + o + .004, z + .01), (r + o + .009, z + .01), (r + o + .009, z + H - .01), (r + o + .004, z + H - .01)], SKIN, 2, a0=a0 - .8, a1=a0 + .8)
            riv += [(K._p(a0 + e, r + o + .008, zz), K._p(a0, 1)) for e in (-.5, .5) for zz in np.arange(z + .07, z + H - .04, .12)]
        if c:
            m = int(2 * np.pi * r / .18)
            riv += [(K._p(q * 360 / m, r + .018, z), K._p(q * 360 / m, 1)) for q in range(m)]
            K._lathe(mb, [(r + .004, z - .04), (r + .017, z - .04), (r + .017, z + .04), (r + .004, z + .04)], SKIN, 96)
        z += H
    head = MB('rivet')
    K._lathe(head, [(.015, 0), (.010, .009), (0, .012)], GALV, 6)
    K._copies(mb, head, [K._facing(p, n) for p, n in riv])
    for f in (.13, .20, .455, .525, .785, .855):                                         # light hoops in pairs, with turnbuckle lugs
        zz = zb + h * f + rr.uniform(-.03, .03)
        tilt = R(rr.uniform(-.25, .25), 'x') @ R(rr.uniform(-.25, .25), 'y')
        K._torus(mb, (0, 0, zz), r + .036, .032, WHITE, 120, 6, tilt)
        for a in (rr.uniform(200, 340), rr.uniform(20, 160)):
            mb.cbox(K._p(a, r + .07, zz), (.09, .26, .07), WHITE, .01, a)
            mb.cyl(K._p(a, r + .08, zz) - _v(*K._p(a + 90, .22)), K._p(a, r + .08, zz) + _v(*K._p(a + 90, .22)), .012, 'metal_dark', 6)
    zt = zb + h
    K._lathe(mb, [(r, zt - .16), (r + .035, zt - .16), (r + .035, zt - .02), (r + .12, zt - .02), (r + .12, zt + .03)], GALV, 96)
    R0 = r + .15                                                                         # cone roof: 16 lapped sheets with low seams
    n = _v(rise, R0) / math.hypot(rise, R0)
    ns = 10
    for k in range(ns):
        q = rr.uniform(0, .008)
        a0, a1 = k * 360 / ns, (k + 1) * 360 / ns
        mt = 'tr_cone'
        prof = [(R0, zt - .03 + q), (R0 + .01, zt + .02 + q), (R0 * .72, zt + rise * .28 + q - .012), (R0 * .40, zt + rise * .6 + q - .008), (.10, zt + rise * .975 + q)]
        K._lathe(mb, prof, mt, 9, a0=a0 + .2, a1=a1 + .1, rnd=rr.random(), smooth=True)
        p0, p1 = K._p(a0, R0 + n[0] * .012, zt + .012 + n[1] * .012), K._p(a0, .22, zt + rise * .95 + .01)
        mb.beam(p0, p1, .05, .012, mt, rnd=rr.random())
        K.bolts(mb, [p0 + (p1 - p0) * t + K._p(a0 + 90, .05) for t in np.linspace(.03, .9, 9)], (n[0] * math.cos(math.radians(a0)), n[0] * math.sin(math.radians(a0)), n[1]), .012, GALV)
    K._lathe(mb, [(.30, zt + rise * .90), (.17, zt + rise * .985), (.14, zt + rise + .03), (0, zt + rise + .07)], GALV, 20)
    K._torus(mb, (0, 0, zt + .0), R0 + .01, .022, GALV, 96, 6)
    on = lambda a, t, off=0.: K._p(a, R0 * (1 - t) + n[0] * off, zt + rise * t + n[1] * off)
    # left edge group: hatch box, two goose-neck vents, ladder hoops
    K._roof_hatch(mb, on, 203, GALV, WHITE)
    p = on(168, .10)                                                                     # float-valve box standing on the rim
    mb.cbox(p + _v(0, 0, .42), (.62, .70, 1.05), WHITE, .02, -12)
    mb.cbox(p + _v(0, 0, .97), (.74, .82, .05), GALV, .01, -12)
    mb.cbox(p + _v(-.05, -.37, .50), (.34, .03, .5), DIRTY, .006, -12)
    for a, s in ((183, 1.1), (192, .9)):
        p = on(a, .06)
        K._pipe(mb, [p - _v(0, 0, .1), p + _v(0, 0, .95 * s), p + _v(0, 0, .95 * s) + K._p(a, .62), p + _v(0, 0, .35 * s) + K._p(a, .62)], .055, 'metal_dark' if s < 1 else GALV, 12, bend=.28)
    K._ladder(mb, K._p(203, r + .26, zb - leg + .2), K._p(203, r + .26, zt + .1), K._p(203, 1), GALV, cage=True, standoff=.26, ext=.9)
    F = K._facing(K._p(258, r - .01, zb + .95), K._p(258, 1))                            # shell manhole
    K._lathe(mb, [(.34, -.05), (.34, .15), (.44, .15), (.44, .19), (0, .19)], GALV, 24, F)
    q = np.arange(16) * np.pi / 8
    K.bolts(mb, (np.c_[np.cos(q) * .39, np.sin(q) * .39, np.full(16, .19), np.ones(16)] @ F.T)[:, :3], K._p(258, 1), .018, 'metal_dark')
    K._tank_pipes(mb, r + .03, zb, h, 72, rr, riser_r=.22)
    _valve_tree(mb, (half + .25, -half * .45, 0), 1.6, rr)


def _valve_tree(mb: MB, p: Sequence[float], h: float, rr: np.random.Generator) -> None:
    """Standpipe with gate valve, gauge and drain: the sort of thing that accumulates next to tanks."""
    p = _v(*p)
    K._pipe(mb, [p, p + _v(0, 0, h), p + _v(0, .9, h), p + _v(0, .9, 0)], .07, 'metal_dark', 12)
    K._valve(mb, p + _v(0, 0, h * .6), (0, 0, 1), .07, up=(1, 0, 0))
    mb.cyl(p + _v(0, .45, h), p + _v(0, .45, h + .18), .016, GALV, 6)
    mb.cyl(p + _v(-.03, .45, h + .24), p + _v(.03, .45, h + .24), .08, 'metal_white', 16)


@K.kind
def tr_pipe_frame(mb: MB, rr: np.random.Generator, w: float = 5, d: float = 8, h: float = 5.5, n: int = 3, r: float = .075) -> None:
    """Bent-pipe portal frames standing round a cooling tower, tied by rails (yt_tower_cooling_towers)."""
    X, Y = w / 2, d / 2
    for y in np.linspace(-Y, Y, n):
        mb.tube([(-X, y, 0), (-X, y, h), (X, y, h), (X, y, 0)], r, GALV, 12, bend=.5)
        for s in (-1, 1):
            mb.box((s * X - .16, y - .16, 0), (s * X + .16, y + .16, .03), DIRTY)
            K.bolts(mb, [(s * X + a * .11, y + b * .11, .03) for a in (-1, 1) for b in (-1, 1)], (0, 0, 1), .016, 'metal_dark')
        for x in np.arange(-X + 1.1, X - .6, 1.7):
            mb.cyl((x - .05, y, h), (x + .05, y, h), r * 1.35, 'metal_alu', 12)
    for s in (-1, 1):
        for z in (h - .9, h * .55):
            mb.tube([(s * X, -Y, z), (s * X, Y, z)], r * .62, GALV, 10)
    mb.tube([(0, -Y, h), (0, Y, h)], r * .62, GALV, 10)


# ================================================================ mast 1 antenna gear, at measured places
def _radome(mb: MB, p0: Sequence[float], p1: Sequence[float], r: float, axis: Sequence[float]) -> None:
    """Cylindrical antenna p0 (bottom) to p1, with caps, clamps and a tie back to the mast axis."""
    p0, p1 = _v(*p0), _v(*p1)
    m, L = frame(p0, p1)
    K._lathe(mb, [(0, 0), (r * .86, 0), (r, .05), (r, L - .10), (r * .82, L), (0, L + .03)], 'kit_radome', 28, m)
    for t in (.12, .5, .88):
        z = L * t
        K._lathe(mb, [(r, z - .045), (r + .016, z - .045), (r + .016, z + .045), (r, z + .045)], GALV, 28, m)
    for t in (.14, .86):
        q = p0 + (p1 - p0) * t
        c = _v(axis[0], axis[1], q[2])
        d = (c - q) / np.linalg.norm(c - q)
        sd = np.cross((0, 0, 1), d)
        for s in (-1, 1):
            mb.beam(q + d * r * .8 + sd * s * .10, c - d * .75 + sd * s * .42, .07, .07, GALV)
        mb.cyl(q + d * (r + .12) - _v(0, 0, .5), q + d * (r + .12) + _v(0, 0, .5), .045, GALV, 10)
    for k in range(5):                                                                   # jumpers drooping back to the mast
        a = k * 72 + 20
        q = p0 + K._p(a, r * .6)
        c = _v(axis[0], axis[1], p0[2])
        mb.tube([q, q - _v(0, 0, .35 + .05 * k), q * .45 + c * .55 - _v(0, 0, .75 + .06 * k), c + (q - c) * .22 - _v(0, 0, 1.6)], .016, 'rubber_black', 6, bend=.25)


def _panel(mb: MB, p0: Sequence[float], p1: Sequence[float], w: float, dp: float, face: float, axis: Sequence[float]) -> None:
    """Flat sector panel with rounded edges, end caps, connectors and a mast pipe. face = azimuth in degrees."""
    p0, p1 = _v(*p0), _v(*p1)
    L = p1[2] - p0[2]
    M = T(*p0) @ R(face)
    b = .06
    poly = [(0, -w / 2), (dp - b, -w / 2), (dp, -w / 2 + b), (dp, w / 2 - b), (dp - b, w / 2), (0, w / 2)]
    s = MB('tr_panel')
    s.prism(poly, 0, L, 'kit_radome', bottom=True)
    for z in (-.03, L):
        s.prism(np.array(poly) * .96, z, z + .03, 'plastic_white', bottom=True)
    s.cyl((-.16, 0, -.5), (-.16, 0, L + .4), .05, GALV, 10)
    for z in (L * .12, L * .88):
        s.box((-.22, -.14, z - .08), (.01, .14, z + .08), GALV, .01)
    for y in np.linspace(-w * .35, w * .35, 6):
        s.cyl((dp * .45, y, -.14), (dp * .45, y, -.02), .022, 'metal_dark', 6)
        s.tube([(dp * .45, y, -.12), (dp * .45, y, -.5), (-.5, y * .5, -.95), (-.9, y * .3, -1.8)], .014, 'rubber_black', 5, bend=.2)
    for z in (L * .3, L * .62):                                                          # remote radio heads behind the panel
        s.box((-.52, -.2, z), (-.26, .2, z + .62), WHITE, .02)
        for y in np.linspace(-.17, .17, 8):
            s.box((-.58, y - .005, z + .03), (-.52, y + .005, z + .59), 'metal_grey')
    mb.stamp(s, M)
    for z in (p0[2] + L * .12, p0[2] + L * .88):
        c = _v(axis[0], axis[1], z)
        q = (M @ _v(-.2, 0, z - p0[2], 1))[:3]
        sd = K._unit(np.cross((0, 0, 1), c - q))
        for e in (-1, 1):
            mb.beam(q + sd * e * .05, q + (c - q) * .55 + sd * e * .5, .07, .07, GALV)


def _drum(mb: MB, p: Sequence[float], r: float, az: float, axis: Sequence[float]) -> None:
    """Microwave drum with bulged radome on a yoke."""
    M = T(*p) @ R(az) @ R(90, 'y')
    K._lathe(mb, [(0, -r * .6), (r * .42, -r * .6), (r * .97, -r * .1), (r, r * .45), (r * 1.03, r * .45), (r * 1.03, r * .52), (r * .72, r * .64), (r * .35, r * .70), (0, r * .72)], 'kit_radome', 36, M)
    K._lathe(mb, [(r, r * .02), (r * 1.04, r * .02), (r * 1.04, r * .1), (r, r * .1)], GALV, 36, M)
    p = _v(*p)
    c = _v(axis[0], axis[1], p[2])
    back = p - K._p(az, r * .5)
    for dz in (-.28, .28):
        mb.beam(back + _v(0, 0, dz * .4), c + (back - c) * .32 + _v(0, 0, dz), .07, .07, GALV)
    mb.cyl(back - _v(0, 0, .55), back + _v(0, 0, .55), .05, GALV, 10)
    mb.tube([back, back - _v(0, 0, .6), c + (back - c) * .4 - _v(0, 0, 1.2), c + (back - c) * .3 - _v(0, 0, 2.6)], .018, 'rubber_black', 6, bend=.2)


@K.kind
def tr_mastgear(mb: MB, rr: np.random.Generator) -> None:
    """World-space antenna set of mast 1 (local origin = world origin)."""
    A = MAST1
    _radome(mb, (-52.15, -100.0, 135.7), (-52.1, -100.0, 142.2), .44, A)                 # B: the fat white tube
    _radome(mb, (-51.9, -98.6, 135.2), (-51.9, -98.4, 143.2), .34, A)                    # C: behind it
    _radome(mb, (-52.7, -97.1, 128.9), (-52.6, -97.1, 134.4), .21, A)                    # D: thin one further down
    _panel(mb, (-56.65, -99.5, 136.1), (-56.65, -99.5, 141.3), .58, .24, 248, A)         # A: west sector
    _panel(mb, (-57.3, -98.3, 141.2), (-57.3, -98.3, 146.4), .52, .24, 235, A)
    _panel(mb, (-54.2, -95.6, 139.0), (-54.2, -95.6, 144.2), .55, .24, 80, A)
    _panel(mb, (-55.6, -95.9, 130.6), (-55.6, -95.9, 134.4), .45, .22, 100, A)
    _radome(mb, (-56.3, -100.6, 144.2), (-56.3, -100.6, 149.5), .30, A)
    _radome(mb, (-52.9, -100.2, 144.0), (-52.9, -100.2, 149.0), .30, A)
    _drum(mb, (-51.55, -99.3, 133.2), .62, -42, A)
    _drum(mb, (-52.45, -97.9, 128.9), .50, -55, A)
    _drum(mb, (-57.45, -99.2, 133.2), .46, 215, A)
    _drum(mb, (-58.1, -98.3, 129.9), .55, 235, A)
    _drum(mb, (-56.7, -96.3, 131.5), .42, 140, A)
    for k in range(5):                                                                   # ring platforms: where the crews stand, full of brackets and cable
        z = (128.2, 132.0, 135.0, 138.6, 143.0)[k]
        e = 1.55
        q = [(-e, -e), (e, -e), (e, e), (-e, e)]
        for a, b in zip(q, q[1:] + q[:1]):
            mb.beam((A[0] + a[0], A[1] + a[1], z), (A[0] + b[0], A[1] + b[1], z), .08, .10, LATTICE)
            mb.cyl((A[0] + a[0], A[1] + a[1], z), (A[0] + a[0], A[1] + a[1], z + .9), .025, LATTICE, 8)
            if k % 2:
                mb.cyl((A[0] + a[0], A[1] + a[1], z + .9), (A[0] + b[0], A[1] + b[1], z + .9), .022, LATTICE, 8)
        for t in np.linspace(-e, e, 7)[1:-1]:
            mb.beam((A[0] + t, A[1] - e, z), (A[0] + t, A[1] + e, z), .04, .05, LATTICE)
    for k in range(60):                                                                  # junction boxes, splitters, radio units strapped to the lattice
        a, z = rr.choice([0, 90, 180, 270]), rr.uniform(123.5, 147)
        a = a if rr.random() < .4 else rr.choice([270, 0])
        p = _v(A[0], A[1], z) + K._p(a, 1.18) + K._p(a + 90, rr.uniform(-1.0, 1.0))
        mb.cbox(p, (rr.uniform(.22, .44), rr.uniform(.34, .68), rr.uniform(.45, 1.0)), rr.choice([WHITE, 'metal_grey', 'metal_grey', 'metal_rust_dark', LATTICE, LATTICE]), .015, a)
    for k in range(22):                                                                  # cable looms: three bundles dressed down the legs
        a = (135, 225, 315)[k % 3] + rr.uniform(-5, 5)
        z0, z1 = 120.75, rr.uniform(127, 147)
        zz = np.arange(z0, z1, 1.5)
        P = [_v(A[0], A[1], z) + K._p(a + 2 * math.sin(z * .7 + k), 1.34 - .018 * (z - 120) + rr.uniform(0, .10)) for z in zz]
        sleeve = 'rubber_black' if k % 4 == 3 else ('metal_grey', LATTICE)[k % 2]
        mb.tube(P, rr.choice([.018, .026, .038]), sleeve, 5, bend=.3)
        e = P[-1]
        mb.tube([e, e + _v(0, 0, .3), _v(A[0], A[1], e[2] + .2) + K._p(a + rr.uniform(30, 80), 1.5), _v(A[0], A[1], e[2] - .6) + K._p(a + 90, 1.2)], .016, sleeve, 5, bend=.3)


# ================================================================ parapet-level steel
def _tube_beam(b: MB, p0: Sequence[float], p1: Sequence[float], s: float, mat_: str = 'metal_grey', joint: float = 6.15) -> None:
    """Square hollow section with splice plates every `joint` metres."""
    p0, p1 = _v(*p0), _v(*p1)
    L = np.linalg.norm(p1 - p0)
    d = (p1 - p0) / L
    n = max(1, int(round(L / joint)))
    for k in range(n):
        a, c = p0 + d * L * k / n, p0 + d * L * (k + 1) / n
        b.beam(a + d * .004, c - d * .004, s, s, mat_, bevel=.018)
        if k:
            b.beam(a - d * .17, a + d * .17, s + .03, s + .03, DIRTY, bevel=.006)
            sd = K._unit(np.cross(d, (0, 0, 1)))
            K.bolts(b, [a + d * e + sd * f + _v(0, 0, s / 2 + .015) for e in (-.11, .11) for f in (-.06, .06)], (0, 0, 1), .018, 'metal_dark')


def steel(coll: bpy.types.Collection) -> None:
    b = MB('tr_steel')
    r = rng('tr_steel')
    z = STEEL_Z
    for y in CROSS_Y:                                                                    # cross tubes land on the parapet blocks
        _tube_beam(b, (NS_LINES[0] - .4, y, z), (X1 + .95, y, z), .26)
        b.box((X1 + .60, y - .24, z - .24), (X1 + .72, y + .24, z + .20), DIRTY, .01)
        K.bolts(b, [(X1 + .60, y + e * .18, z + f * .15) for e in (-1, 1) for f in (-1, 1)], (-1, 0, 0), .022, 'metal_dark')
    ys = (-95.9, Y1 - .3)
    for i, x in enumerate(NS_LINES):
        _tube_beam(b, (x, ys[0], z - .27), (x, ys[1], z - .27), .24)
        for j, y in enumerate([ys[0] + .2] + CROSS_Y):                                   # columns with base plates, where the plant leaves room
            if any(x0 - .2 < x < x1 + .2 and y0 - .2 < y < y1 + .2 for x0, y0, x1, y1 in SOLIDS):
                continue
            z0 = K._foot(b, (x, y, Z0), DIRTY, .5)
            b.ibeam((x, y, z0), (x, y, z - .40), .20, .20, DIRTY, .016, up=(0, 1, 0))
            for s in (-1, 1):                                                            # knee braces
                b.angle((x, y + s * .1, z - 1.5), (x, y + s * 1.2, z - .42), .08, DIRTY, .010)
    for a, c in zip(CROSS_Y[:-1], CROSS_Y[1:]):                                          # plan bracing + light joists between the lines
        for x0, x1 in zip(NS_LINES[:-1], NS_LINES[1:]):
            k = r.random()
            if k < .55:
                b.angle((x0 + .15, a + .15, z - .28), (x1 - .15, c - .15, z - .28), .09, DIRTY, .010)
                b.angle((x1 - .15, a + .15, z - .31), (x0 + .15, c - .15, z - .31), .09, DIRTY, .010)
            elif k < .8:
                for t in (.33, .67):
                    b.ibeam((x0 + .12, a + (c - a) * t, z - .27), (x1 - .12, a + (c - a) * t, z - .27), .12, .18, DIRTY, .012)
    # stub walkways and drop-rods from the parapet (yt_tower_cooling_towers)
    for y in CROSS_Y[1::2]:
        for yy in (y - .55, y + .55):
            b.beam((X1 + .6, yy, z - .12), (X1 - 1.9, yy, z - .12), .05, .14, GALV)
        for x in np.arange(X1 - 1.85, X1 + .55, .06):
            b.box((x - .003, y - .53, z - .09), (x + .003, y + .53, z - .05), GALV)
        for yy in (y - .55, y + .55):
            for x in (X1 + .4, X1 - .7, X1 - 1.85):
                b.cyl((x, yy, z - .05), (x, yy, z + 1.0), .022, GALV, 8)
            for h in (.5, 1.0):
                b.cyl((X1 + .4, yy, z + h), (X1 - 1.85, yy, z + h), .022, GALV, 8)
    # the tube beams that run west over the plant room, and their posts
    for y, x0, x1, s in ((-104.0, -82.0, -65.3, .20), (-94.4, -56.5, X1 + .95, .22), (-100.55, -54.0, X1 + .95, .16)):
        _tube_beam(b, (x0, y, z - .1), (x1, y, z - .1), s)
        for x in ((x0 + .4, x1 - .3) if x1 < -60 else ()):
            top = Z0
            for bx0, by0, bx1, by1, bz in ROOFS:
                if bx0 < x < bx1 and by0 < y < by1:
                    top = bz
            b.beam((x, y, top), (x, y, z - .2), .14, .14, DIRTY, up=(0, 1, 0), bevel=.01)
            b.box((x - .22, y - .22, top), (x + .22, y + .22, top + .03), DIRTY)
    b.obj('tr_steel', coll)


# ================================================================ layout
#          x0      y0      x1     y1     top z       footprint of every big unit (roof height lets other things stand on it)
ROOFS = (
    (-80.6, -109.6, -70.3, -96.4, 122.60),          # plant room B
    (-74.0, -92.2, -69.4, -83.7, 122.80),           # low casing A
    (-65.7, -96.3, -59.2, -89.4, 124.40),           # tall casing
    (-62.9, -83.4, -57.9, -73.6, 122.90),           # ribbed slab
    (-56.9, -91.2, -52.9, -84.2, 121.75),           # low plinth with the mushroom vents
    (-85.2, -88.7, -77.0, -68.0, 125.60),           # long cooling tower
    (-69.7, -73.2, -63.4, -61.8, 124.70),           # mid cooling tower
    (-56.8, -75.5, -51.7, -64.5, 125.30),           # north-east cooling tower
    (-66.4, -108.9, -52.0, -103.1, 124.10),         # fan row B
    (-67.5, -101.2, -61.0, -96.5, 122.30),          # fan C
)
SOLIDS = [q[:4] for q in ROOFS] + [(-77.4, -122.9, -64.5, -113.0), (-77.6, -129.0, -57.3, -124.4), (-63.4, -122.6, -55.4, -114.6), (-56.6, -99.8, -53.4, -96.6)]


def _c(q: Sequence[float]) -> np.ndarray:
    return T((q[0] + q[2]) / 2, (q[1] + q[3]) / 2, Z0)


def _wd(q: Sequence[float]) -> dict:
    return dict(w=round(q[2] - q[0], 3), d=round(q[3] - q[1], 3))


def hero(coll: bpy.types.Collection) -> None:
    """Everything that can be recognised in the reference frames."""
    K.put('tr_tank', coll, T(*TANK), 1)
    # front fan row along the south parapet
    cx, cy = -67.45, -126.35
    K.put('tr_deck', coll, T(cx, cy, Z0), 1, w=20.3, d=4.5, h=3.65, sh=.95, sides='llll',
          fans=tuple((round(x - cx, 2), -.15, 2.05) for x in (-60.5, -65.3, -70.0, -74.7)))
    # fan bank left of the tank, repeated once further west
    fans = tuple((x, y, 1.6) for x in (-4.0, 0.0, 4.0) for y in (-2.35, 2.4))
    for x, s in ((-70.85, 0), (-85.4, 180)):
        K.put('tr_deck', coll, T(x, -117.9, Z0) @ R(s), 2, w=12.8, d=9.7, h=3.45, sh=.80, sides='llll', fans=fans)
    q = ROOFS[8]
    cx, cy = (q[0] + q[2]) / 2, (q[1] + q[3]) / 2
    K.put('tr_deck', coll, _c(q), 3, **_wd(q), h=q[4] - Z0, sh=.85, sides='lrlr', fans=tuple((round(x - cx, 2), round(-105.85 - cy, 2), 2.0) for x in (-54.2, -58.95, -63.7)))
    q = ROOFS[9]
    cx, cy = (q[0] + q[2]) / 2, (q[1] + q[3]) / 2
    K.put('tr_deck', coll, _c(q), 4, **_wd(q), h=q[4] - Z0, sh=.50, sides='rllr', fans=((round(-63.0 - cx, 2), round(-98.8 - cy, 2), 1.55),), blades=8)
    # long cooling tower: one row of meshed openings, coarse grid + pipe hoops on the east side
    q = ROOFS[5]
    cx, cy = (q[0] + q[2]) / 2, (q[1] + q[3]) / 2
    K.put('tr_deck', coll, _c(q), 5, **_wd(q), h=q[4] - Z0, sh=.16, sides='mmrr', guard=True, hoops='X', blade_mat='metal_black',
          fans=tuple((round(x - cx, 2), round(y - cy, 2), q_) for x, y, q_ in ((-80.85, -86.75, 1.6), (-80.85, -83.1, 1.6), (-80.85, -79.45, 1.6), (-80.85, -75.8, 1.6), (-80.5, -71.2, 2.6))))
    K.put('cooling_tower', coll, T(-80.6, -63.2, Z0), 6, w=8.2, d=7.6, h=6.2, fan_r=2.6, frame='cage', intake='xy', guard=True)
    q = ROOFS[6]
    K.put('cooling_tower', coll, _c(q), 7, w=6.1, d=11.2, h=4.2, fan_r=2.45, fan_at=(0.0, 2.2), frame='cage', intake='y', guard=True)
    q = ROOFS[7]
    K.put('cooling_tower', coll, _c(q), 8, w=5.0, d=10.8, h=4.8, fan_r=2.2, fan_at=(0.0, 2.0), frame='cage', intake='y', guard=True)
    # casings
    for k, seed, sides in ((0, 1, 'prrr'), (1, 2, 'rrrr'), (2, 3, 'rrrl'), (3, 4, 'rrpr'), (4, 5, 'pppp')):
        q = ROOFS[k]
        K.put('tr_box', coll, _c(q), seed, **_wd(q), h=round(q[4] - Z0 - .05, 3), sides=sides, skid=k != 0)
    # masts
    K.put('lattice_mast', coll, T(*MAST1), 1, h=29.5, w=2.3, panels=0, drums=0, taper=.86, steel_mat=LATTICE)
    K.put('lattice_mast', coll, T(*MAST1) @ R(45), 3, h=28.5, w=1.35, panels=0, drums=0, taper=.86, ladder=False, steel_mat=LATTICE)
    K.put('tr_mastgear', coll, np.eye(4), 1)
    K.put('lattice_mast', coll, T(*MAST2), 2, h=24, w=1.2, panels=9, drums=5, taper=.8)


def ribbed_slab(coll: bpy.types.Collection) -> None:
    """Corrugated sheets and small units on the ribbed slab and the low casings."""
    b = MB('tr_ribs')
    r = rng('tr_ribs')
    x0, y0, x1, y1, z = ROOFS[3]
    for k in range(24):
        x = -60.6 + k * .1
        b.box((x, y0 + .3, z + .012), (x + .05, y0 + 3.1, z + .055), GALV, 0)
    b.box((-60.7, y0 + .25, z + .006), (-58.15, y0 + 3.15, z + .02), GALV, 0)
    for x, y, s in ((-60.2, -76.2, 1.0), (-58.9, -78.2, .7)):
        b.box((x - .8 * s, y - .6 * s, z), (x + .8 * s, y + .6 * s, z + .55 * s), WHITE, .02)
        b.box((x - .85 * s, y - .65 * s, z + .55 * s), (x + .85 * s, y + .65 * s, z + .60 * s), GALV, .01)
        b.cyl((x, y, z + .6 * s), (x, y, z + .72 * s), .34 * s, 'metal_dark', 20)
        K._guard(b, .33 * s, z + .73 * s, GALV, 5, 8, .006)
    for k in range(7):                                                                   # pipe stubs and louvre caps on casing A / tall casing
        x, y, zz = r.choice([-72.8, -71.0]), r.uniform(-91, -85), ROOFS[1][4]
        b.cyl((x, y, zz), (x, y, zz + r.uniform(.3, .9)), .07, GALV, 10)
    b.obj('tr_ribs', coll)
    K.put('turbine', coll, T(-53.75, -86.2, ROOFS[4][4]), 1, r=.5, h=1.15)
    K.put('vent_mushroom', coll, T(-55.3, -88.6, ROOFS[4][4]), 1, r=.55, h=.8)
    K.put('vent_mushroom', coll, T(-61.9, -91.4, ROOFS[2][4]), 1, r=.55, h=.8)
    K.put('vent_goose', coll, T(-63.9, -94.6, ROOFS[2][4]), 1)
    K.put('elec_box', coll, T(-60.2, -94.9, ROOFS[2][4]) @ R(90), 1)
    K.put('condenser', coll, T(-64.6, -91.0, ROOFS[2][4]), 1)
    K.put('condenser', coll, T(-72.6, -98.9, ROOFS[0][4]), 1)
    K.put('condenser', coll, T(-72.6, -100.4, ROOFS[0][4]), 1)
    K.put('skylight_ridge', coll, T(-74.9, -103.4, ROOFS[0][4]), 1)
    K.put('exhaust_hood', coll, T(-72.3, -106.6, ROOFS[0][4]) @ R(90), 1)
    K.put('vent_goose', coll, T(-75.6, -108.2, ROOFS[0][4]) @ R(180), 1, r=.2, h=1.2)
    K.railing(coll, [(-80.4, -109.45, ROOFS[0][4] + .2), (-70.45, -109.45, ROOFS[0][4] + .2), (-70.45, -96.55, ROOFS[0][4] + .2)], seed=31, toe=False)


def pipes(coll: bpy.types.Collection) -> None:
    """Hero pipework: the portal pair, the L with the open end, headers along the plant, plus supports."""
    b = MB('tr_pipes')
    # portal pair: up at fan row B, over the casings, down beside the mast
    for x, q, y0, y1, zt, ins in ((-59.75, .165, -110.0, -100.9, 132.85, False), (-58.95, .30, -110.0, -101.0, 132.70, True), (-58.42, .085, -109.8, -101.3, 132.55, False)):
        K._pipe(b, [(x, y0, 121.2), (x, y0, zt), (x, y1, zt), (x, y1, Z0 + .05)], q, 'kit_insul' if ins else GALV, 20, bend=.75 if q > .1 else .4, insul=ins)
        for y in (y0, y1):
            K._flange(b, (x, y, 127.4), (0, 0, 1), q, GALV)
            K._flange(b, (x, y, Z0 + .10), (0, 0, 1), q, 'metal_dark')
    K._valve(b, (-58.95, -101.0, 125.1), (0, 0, 1), .24, 'metal_dark', 'metal_rust', (1, -.3, 0))
    K._valve(b, (-59.75, -100.9, 124.0), (0, 0, 1), .15, 'metal_dark', 'metal_rust', (-1, -.3, 0))
    for y in (-110.35, -100.55):                                                          # H-frames that really carry it
        for x in (-60.3, -58.0):
            z0 = K._foot(b, (x, y, Z0), DIRTY, .45)
            b.ibeam((x, y, z0), (x, y, 132.3), .16, .16, DIRTY, .014)
        for z in (124.6, 128.4, 132.2):
            b.ibeam((-60.45, y, z), (-57.85, y, z), .14, .16, DIRTY, .012)
        K._xbrace(b, _v(-60.3, y, 124.8), _v(-58.0, y, 124.8), _v(-58.0, y, 128.2), _v(-60.3, y, 128.2), .07, DIRTY)
        K._xbrace(b, _v(-60.3, y, 128.6), _v(-58.0, y, 128.6), _v(-58.0, y, 132.0), _v(-60.3, y, 132.0), .07, DIRTY)
    for y in np.arange(-109.2, -101.6, 1.9):                                             # spreader between the two runs
        b.beam((-60.0, y, 132.38), (-58.3, y, 132.38), .06, .06, GALV)
        for x, q, zt in ((-59.75, .165, 132.85), (-58.95, .30, 132.70)):
            K._torus(b, (0, 0, 0), q * 1.04, .014, 'metal_dark', 16, 5, T(x, y, zt) @ R(90, 'x'))
    # the L: along the front of fan row B at parapet height, elbow toward the tank, open flanged end
    P = [(-60.6, -111.25, 122.0), (-60.6, -111.25, 126.55), (-54.0, -111.25, 126.55), (-54.0, -114.65, 126.45)]
    K._pipe(b, P, .25, GALV, 20, bend=.62)
    K._flange(b, P[-1], (0, -1, 0), .25, GALV, .035)
    b.cyl((-54.0, -114.70, 126.45), (-54.0, -114.71, 126.45), .21, DARK, 16)
    K._flange(b, (-57.4, -111.25, 126.55), (1, 0, 0), .25, GALV)
    K._pipe(b, [(-60.0, -110.85, 121.4), (-60.0, -110.85, 126.0), (-53.0, -110.85, 126.0), (-53.0, -110.85, 121.3)], .09, GALV, 12, bend=.3)
    for x in (-59.2, -54.9):
        z0 = K._foot(b, (x, -111.05, Z0), DIRTY, .4)
        b.ibeam((x, -111.05, z0), (x, -111.05, 125.85), .14, .14, DIRTY, .012)
        b.beam((x, -111.6, 125.86), (x, -110.5, 125.86), .12, .10, DIRTY)
    z0 = K._foot(b, (-54.0, -113.9, Z0), DIRTY, .4)
    b.ibeam((-54.0, -113.9, z0), (-54.0, -113.9, 126.05), .12, .12, DIRTY, .012)
    b.beam((-54.4, -113.9, 126.12), (-53.6, -113.9, 126.12), .1, .12, DIRTY)
    b.box((-61.2, -112.4, Z0), (-60.0, -111.1, Z0 + 1.6), 'metal_grey', .04)              # pump set feeding it
    b.cyl((-60.6, -112.6, Z0 + .75), (-60.6, -113.5, Z0 + .75), .32, 'metal_green', 20)
    b.box((-61.1, -113.7, Z0), (-60.1, -111.0, Z0 + .25), 'concrete_dirty', .03)
    # twin headers west of the casings (z 126, seen as two parallel lines in the clay), on posts
    for y, q in ((-97.35, .15), (-97.85, .12)):
        K._pipe(b, [(-85.5, y, 120.9), (-85.5, y, 125.95), (-66.0, y, 125.95), (-66.0, y, 122.4)], q, GALV, 14, bend=.45)
    for x in (-84.5, -81.4, -69.0):
        b.ibeam((x, -97.6, Z0), (x, -97.6, 125.72), .12, .12, DIRTY, .012)
        b.beam((x, -98.2, 125.74), (x, -97.0, 125.74), .10, .08, DIRTY)
    for x in (-79.2, -76.7, -71.4):
        b.beam((x, -97.6, 122.6), (x, -97.6, 125.72), .09, .09, DIRTY, up=(0, 1, 0))
        b.beam((x, -98.2, 125.74), (x, -97.0, 125.74), .10, .08, DIRTY)
    # long header west of the cooling tower, over its deck edge
    K._pipe(b, [(-84.9, -96.0, 121.0), (-84.9, -96.0, 127.35), (-84.9, -60.0, 127.35), (-84.9, -60.0, 121.0)], .16, GALV, 16, bend=.6)
    for y in (-87.5, -80.8, -73.6):
        b.beam((-84.9, y, 125.6), (-84.9, y, 127.2), .10, .10, DIRTY, up=(0, 1, 0))
    # floor mains in the trench between the hoops and the steel
    for k, (x, q) in enumerate(((-75.45, .14), (-75.0, .14), (-74.62, .09))):
        K._pipe(b, [(x, -94.5 + k * .3, Z0 + .55), (x, -62.5, Z0 + .55)], q, 'kit_insul' if k == 0 else GALV, 14, insul=k == 0)
    for y in np.arange(-93.5, -63, 2.4):
        b.beam((-75.8, y, Z0 + .34), (-74.35, y, Z0 + .34), .12, .08, DIRTY)
        for x in (-75.7, -74.45):
            b.beam((x, y, Z0), (x, y, Z0 + .32), .07, .07, DIRTY, up=(0, 1, 0))
    b.obj('tr_pipes', coll)
    F = Z0
    K.pipe_run(coll, [(-52.9, -123.6, F + .28), (-64.0, -123.6, F + .28), (-64.0, -111.2, F + .28), (-69.2, -111.2, F + .28), (-69.2, -94.9, F + .28)], r=.085, n=3, seed=41, floor=F)
    K.pipe_run(coll, [(-53.1, -113.0, F + .35), (-53.1, -123.2, F + .35)], r=.11, n=2, seed=42, floor=F)
    K.pipe_run(coll, [(-60.2, -88.2, F + .5), (-60.2, -84.6, F + .5), (-63.6, -84.6, F + .5), (-63.6, -74.2, F + .5)], r=.10, n=3, seed=43, floor=F, insul=True)
    K.pipe_run(coll, [(-57.35, -95.0, F + .3), (-57.35, -64.0, F + .3)], r=.07, n=3, seed=44, floor=F)
    K.pipe_run(coll, [(-78.6, -111.3, F + .4), (-95.6, -111.3, F + .4), (-95.6, -62.0, F + .4)], r=.12, n=3, seed=45, floor=F, insul=True)
    K.pipe_run(coll, [(-52.6, -101.9, 123.7), (-59.6, -101.9, 123.7)], r=.07, n=2, seed=46, floor=F)


def ducts(coll: bpy.types.Collection) -> None:
    F = Z0
    K.duct_run(coll, [(-68.2, -103.0, F + 1.0), (-68.2, -95.2, F + 1.0), (-67.0, -93.0, F + 1.0), (-67.0, -76.5, F + 1.0)], w=1.15, h=.8, seed=51, floor=F)
    K.duct_run(coll, [(-86.8, -108.0, F + 1.5), (-86.8, -92.0, F + 1.5), (-90.5, -92.0, F + 1.5), (-90.5, -62.0, F + 1.5)], w=1.4, h=1.0, seed=52, floor=F)
    K.duct_run(coll, [(-72.2, -82.5, F + .9), (-72.2, -70.5, F + .9), (-72.2, -70.5, F + 3.4)], w=1.0, h=.75, seed=53, floor=F)
    K.duct_run(coll, [(-58.6, -72.4, F + .9), (-58.6, -62.0, F + .9), (-64.0, -59.0, F + .9), (-76.0, -59.0, F + .9)], w=1.1, h=.8, seed=54, floor=F)
    K.cable_run(coll, [(-55.0, -100.2, F + .03), (-57.6, -102.4, F + .03), (-67.9, -102.6, F + .03)], n=9, seed=55, tray=False, spread=.4)
    K.cable_run(coll, [(-54.6, -95.9, F + .25), (-54.6, -92.2, F + .25), (-58.2, -92.2, F + .25), (-58.2, -84.2, F + .25)], n=12, seed=56, tray=True, spread=.45)
    K.cable_run(coll, [(-52.6, -121.0, F + .03), (-56.0, -123.6, F + .03), (-63.8, -124.0, F + .03)], n=6, seed=57, spread=.5)
    K.cable_run(coll, [(-76.3, -95.2, F + .25), (-76.3, -62.0, F + .25)], n=10, seed=58, tray=True, spread=.45)


def left_masts(coll: bpy.types.Collection) -> None:
    """Dishes on poles above plant room B and west of the long tower (the pale discs at the left edge of the start frame)."""
    b = MB('tr_leftmast')
    zB = ROOFS[0][4]
    for (x, y, zb), (dx, dy), z, r, az in (((-78.2, -95.2, Z0), (.35, -1.1), 131.0, .95, -62), ((-79.6, -105.0, zB), (.3, -.9), 131.4, .85, -50), ((-88.6, -78.4, Z0), (.3, -.8), 128.0, .9, -35)):
        b.cyl((x, y, zb), (x, y, z + 1.3), .11, GALV, 14)
        b.box((x - .3, y - .3, zb), (x + .3, y + .3, zb + .05), DIRTY, .01)
        for k in range(3):                                                               # tripod stays
            p = K._p(k * 120 + 90, 1.0)
            b.cyl((x, y, zb + (z - zb) * .55), (x + p[0], y + p[1], zb + .05), .045, GALV, 10)
            b.box((x + p[0] - .15, y + p[1] - .15, zb), (x + p[0] + .15, y + p[1] + .15, zb + .06), 'concrete_dirty', .01)
        _drum(b, (x + dx, y + dy, z), r, az, (x, y))
        _drum(b, (x - .6, y + .5, z - 1.7), r * .5, az + 150, (x, y))
        _panel(b, (x + .25, y + .55, z - .6), (x + .25, y + .55, z + 1.4), .3, .14, 60, (x, y))
        for k in range(6):
            P = [(x + .12 * math.cos(k), y + .12 * math.sin(k), q) for q in np.arange(zb + .1, z - .3 * k, 1.2)]
            b.tube(P, .016, 'rubber_black', 5, bend=.2)
    # drum on a four-legged stand (left edge of the clay frame)
    x, y = -75.0, -98.3
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.beam((x + sx * .85, y + sy * .85, zB), (x + sx * .45, y + sy * .45, zB + 2.5), .08, .08, GALV)
    for z, e in ((zB + 1.2, .66), (zB + 2.45, .46)):
        for p, q in (((-e, -e), (e, -e)), ((e, -e), (e, e)), ((e, e), (-e, e)), ((-e, e), (-e, -e))):
            b.beam((x + p[0], y + p[1], z), (x + q[0], y + q[1], z), .06, .06, GALV)
    K._lathe(b, [(0, 2.5), (.62, 2.5), (.95, 2.75), (.95, 3.45), (.98, 3.45), (.98, 3.52), (.6, 3.68), (0, 3.74)], 'kit_radome', 36, T(x, y, zB))
    b.obj('tr_leftmast', coll)


def walkways(coll: bpy.types.Collection) -> None:
    """Galvanised catwalks threaded between the plant, with rails, steps and ladders."""
    b = MB('tr_walk')

    def walk(p0: Sequence[float], p1: Sequence[float], w: float, z: float, rail: str = '') -> None:
        p0, p1 = _v(*p0, z), _v(*p1, z)
        m, L = frame(p0, p1)                                                             # local z along, x sideways, y up
        for s in (-1, 1):
            b.box((s * w / 2 - .02, -.16, 0), (s * w / 2 + .02, .03, L), GALV, 0, m)
            if ('l' if s < 0 else 'r') in rail:
                for t in np.arange(.1, L, 1.6):
                    b.cyl((m @ _v(s * w / 2, 0, t, 1))[:3], (m @ _v(s * w / 2, 1.05, t, 1))[:3], .024, GALV, 8)
                for h in (.52, 1.05):
                    b.cyl((m @ _v(s * w / 2, h, .05, 1))[:3], (m @ _v(s * w / 2, h, L - .05, 1))[:3], .024, GALV, 8)
        for x in np.arange(-w / 2 + .04, w / 2, .045):
            b.box((x - .0025, -.035, 0), (x + .0025, 0, L), DIRTY, 0, m)
        for t in np.arange(.06, L, .13):
            b.box((-w / 2, -.012, t - .004), (w / 2, -.003, t + .004), DIRTY, 0, m)
        for t in np.arange(.4, L, 2.2):
            for s in (-1, 1):
                q = (m @ _v(s * w / 2 * .9, -.16, t, 1))[:3]
                if q[2] - Z0 > .25:
                    b.beam((q[0], q[1], Z0), q, .06, .06, DIRTY, up=(0, 1, 0))
                    b.box((q[0] - .1, q[1] - .1, Z0), (q[0] + .1, q[1] + .1, Z0 + .03), 'rubber_black')

    walk((-68.75, -95.0), (-68.75, -62.0), .9, Z0 + 2.35, 'lr')
    walk((-76.8, -93.9), (-69.5, -93.9), .9, Z0 + .55, 'r')
    walk((-53.4, -83.3), (-53.4, -76.2), .9, Z0 + .6, 'l')
    walk((-62.6, -112.6), (-53.0, -112.6), .8, Z0 + .5, '')
    walk((-79.0, -111.9), (-65.2, -111.9), .8, Z0 + 1.1, 'lr')
    b.obj('tr_walk', coll)
    K.ladder(coll, (-69.95, -100.0, Z0), (-69.95, -100.0, ROOFS[0][4] + .2), out=(1, 0, 0), seed=61)
    K.ladder(coll, (-68.75, -95.3, Z0), (-68.75, -95.3, Z0 + 2.4), out=(0, -1, 0), seed=62)
    K.ladder(coll, (-57.0, -127.2, Z0), (-57.0, -127.2, Z0 + 3.7), out=(1, 0, 0), seed=63)
    K.ladder(coll, (-80.5, -88.95, Z0), (-80.5, -88.95, 125.7), cage=True, out=(0, -1, 0), seed=64)


def trusswork(coll: bpy.types.Collection) -> None:
    """Deep lattice steel north of the long tower and between the N-S tubes."""
    z = STEEL_Z
    K.truss(coll, (NS_LINES[0], -93.0, z - .42), (NS_LINES[0], -60.0, z - .42), h=1.5, seed=71, mat=DIRTY)
    K.truss(coll, (NS_LINES[2], -93.0, z - .42), (NS_LINES[2], -74.0, z - .42), h=1.2, seed=72, mat=DIRTY)
    for k, y in enumerate((-60.4, -57.2)):
        K.truss(coll, (-96.5, y, 130.2), (-72.0, y, 130.2), h=1.9, seed=73 + k, mat=DIRTY)
    b = MB('tr_bent')
    for x in (-96.0, -88.0, -80.2, -72.4):                                               # bents that carry the two high trusses
        for y in (-60.4, -57.2):
            z0 = K._foot(b, (x, y, Z0), DIRTY, .55)
            b.ibeam((x, y, z0), (x, y, 130.1), .24, .24, DIRTY, .018)
        b.ibeam((x, -60.4, 130.0), (x, -57.2, 130.0), .18, .22, DIRTY, .014)
        for q0, q1 in ((121.2, 125.6), (125.8, 129.8)):
            K._xbrace(b, _v(x, -60.4, q0), _v(x, -57.2, q0), _v(x, -57.2, q1), _v(x, -60.4, q1), .09, DIRTY)
    b.obj('tr_bent', coll)


def fill(coll: bpy.types.Collection) -> None:
    """Plant outside the hero window: reflected in glass, shadow caster, visible at the frame edges during the move."""
    put = K.put
    for x, y, rot, seed in ((-90.6, -101.5, 0, 1), (-93.2, -84.5, 90, 1), (-93.2, -72.5, 90, 2)):
        put('chiller_bank', coll, T(x, y, Z0) @ R(rot), seed, w=5.4, d=3.4, h=2.1)
    put('rtu', coll, T(-93.5, -94.5, Z0), 1)
    put('tr_deck', coll, T(-86.2, -126.7, Z0), 1, w=20.3 - 4.0, d=4.5, h=3.65, sh=.95, sides='llll', fans=tuple((x, -.35, 2.05) for x in (-4.75, 0, 4.75)))
    for x, y, w, d in ((-58.4, -54.0, 6.0, 8.4), (-58.4, -43.4, 6.0, 8.4), (-58.4, -32.4, 6.0, 8.4), (-69.5, -50.0, 6.0, 8.4)):
        put('cooling_tower', coll, T(x, y, Z0), 9, w=w, d=d, h=4.8, frame='cage', intake='xy')
    put('tr_box', coll, T(-84.5, -45.0, Z0), 6, w=14.0, d=13.0, h=5.2, sides='rrlr', mat_case='stucco_grey', skid=False)
    for x, y in ((-88, -47.5), (-81, -47.5)):
        put('chiller_bank', coll, T(x, y, Z0 + 5.22), 1, w=5.4, d=3.4, h=2.1)
    put('stack', coll, T(-84.5, -40.5, Z0 + 5.22), 1, r=.55, h=3.2)
    for x, y, rot in ((-70.0, -36.0, 0), (-74.5, -36.0, 0), (-70.0, -28.0, 0), (-74.5, -28.0, 0), (-94.6, -54.0, 0), (-94.6, -31.0, 0)):
        put('rtu', coll, T(x, y, Z0) @ R(rot), 1 if x > -72 else 0)
    put('bulkhead', coll, T(-86.0, -30.5, Z0) @ R(90), 1, mat_wall='stucco_grey')
    put('sat_dish', coll, T(-66.2, -57.0, Z0) @ R(40), 1)
    put('whips', coll, T(-79.5, -52.6, Z0 + 5.22), 1)
    for x, y, rot in ((-52.55, -93.4, 90), (-52.55, -102.6, 90), (-57.4, -102.7, 0), (-65.6, -111.0, 0), (-76.0, -110.6, 180), (-52.5, -116.5, 90)):
        put('elec_box', coll, T(x, y, Z0) @ R(rot), int(abs(x * 10)) % 2)
    for x, y, k in ((-62.0, -86.6, 'vent_mushroom'), (-70.6, -80.5, 'vent_goose'), (-57.0, -93.5, 'vent_pipe'), (-66.3, -112.2, 'vent_goose'), (-52.4, -119.6, 'vent_pipe'), (-70.3, -76.4, 'turbine')):
        put(k, coll, T(x, y, Z0), 1)


def floor(coll: bpy.types.Collection) -> None:
    """Roof surface: tar patches, lapped strips, drains with sumps, puddles and litter."""
    b = MB('tr_floor')
    r = rng('tr_floor')
    x0, y0, x1, y1 = TW.ROOF_CLEAR
    for k, x in enumerate(np.arange(x0 + .4, x1, 1.06)):                                 # laps of the membrane rolls
        b.box((x - .06, y0, Z0 + .001), (x + .06, y1, Z0 + .006 + .002 * (k % 2)), 'roof_membrane_grey', 0)
    for k in range(90):
        x, y = r.uniform(x0 + 1, x1 - 1), r.uniform(y0 + 1, -58)
        b.cbox((x, y, Z0 + .012), (r.uniform(.5, 2.8), r.uniform(.5, 2.4), .006 + .0012 * (k % 4)), r.choice(['roof_tar', 'asphalt_patch', 'roof_silver', 'roof_membrane_grey']), 0, r.uniform(-5, 5))
    for x, y in ((-53.6, -120.6), (-56.6, -113.2), (-61.0, -87.4), (-64.6, -123.7), (-69.6, -93.5), (-82.0, -94.8), (-53.4, -94.6), (-59.0, -60.8)):
        K._lathe(b, [(.55, .010), (.30, .016)], 'roof_tar', 24, T(x, y, Z0 + .008))       # sump, clamp ring, cast dome strainer
        b.ring((x, y, Z0 + .01), .30, .20, .05, 'metal_dark', 24)
        for a in range(0, 180, 30):
            p = K._p(a, .19)
            b.tube([(x + p[0], y + p[1], Z0 + .05), (x + p[0] * .8, y + p[1] * .8, Z0 + .17), (x - p[0] * .8, y - p[1] * .8, Z0 + .17), (x - p[0], y - p[1], Z0 + .05)], .011, 'metal_dark', 5, bend=.06)
    b.obj('tr_floor', coll)
    avoid = [tuple(q) for q in SOLIDS]
    K.debris(coll, [(X0 + .3, Y0 + .3), (X1 - .2, Y0 + .3), (X1 - .2, -58), (X0 + .3, -58)], Z0 + .012, density=.9, seed=81, puddles=.06, avoid=avoid)
    for k, (i, n) in enumerate(((0, 1.4), (1, 1.2), (2, 1.4), (3, 1.2), (4, 1.2))):       # leaves and grit blown onto the casings
        q = ROOFS[i]
        K.debris(coll, [(q[0] + .2, q[1] + .2), (q[2] - .2, q[1] + .2), (q[2] - .2, q[3] - .2), (q[0] + .2, q[3] - .2)], q[4] + .012, density=n, seed=82 + k, puddles=.05)
    for kind_, x, y, rot in (('pallet', -55.6, -112.9, 12), ('bucket_junk', -54.6, -119.6, 0), ('plank_pile', -53.6, -121.7, 78), ('tarp', -66.0, -87.6, 8), ('gas_bottle', -59.3, -86.2, 0),
                             ('crates', -56.0, -93.6, 20), ('sandbags', -53.2, -96.9, 85), ('cable_spool', -57.4, -100.9, 0), ('ac_pad', -66.2, -80.5, 4), ('bucket_junk', -70.4, -82.0, 40),
                             ('pallet', -79.0, -94.6, 85), ('plank_pile', -62.2, -113.2, 5), ('crates', -66.8, -123.6, 0), ('cable_spool', -53.5, -110.6, 30)):
        K.put(kind_, coll, T(x, y, Z0 + .02) @ R(rot), 1)


def build() -> None:
    c = collection('tower_roof')
    for part in (hero, steel, pipes, ducts, left_masts, ribbed_slab, walkways, trusswork, fill, floor):
        part(c)
