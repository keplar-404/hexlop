"""ROOF DRESSING for R2, MID, TRIPLE and (lightly) the backdrop roofs: everything that stands, hangs or lies on those roofs beyond the shells.

build(pigeons=True)      creates everything in collection('r2_roof').
zone_*(D)                one function per roof, each can be called alone while iterating (D = Dress(collection)).

Shells: assets/r2.py, mid.py, triple.py, backdrop.py. Props: assets/kit_roof.py.
Placement: hero positions are pixel rays from ungraded.png (t 4.0) and graded_end.png (t 6.4) which agree at the heights used here."""
from typing import Optional, Sequence
from lib.core import *
from assets import kit_roof as K
from assets.r2 import Z_MAIN, Z_PIT, Z_RIM, Z_ST, Z_REAR, Z_GRAV, Z_MID

GA, GD, WH, DK, RU, RD = 'metal_galv', 'metal_galv_dirty', 'metal_white', 'metal_dark', 'metal_rust', 'metal_rust_dark'
Z_SLAB, Z_NW, Z_UP, Z_WEST = 89.0, 62.6, 62.4, 74.49
ZM, ZT1, ZT2 = 8.27, 65.26, 65.92                                   # floors: MID roof, TRIPLE roof, TRIPLE's neighbour
RUBBLE = ('concrete_dirty', 'stucco_white_dirty', 'brick_brown', 'limestone', 'kit_board', 'roof_tar')


class Dress:
    """Collection plus named mesh bags that become one object each."""
    def __init__(self, coll) -> None: self.c, self.b = coll, {}
    def mb(self, name: str) -> MB: return self.b.setdefault(name, MB('r2rf_' + name))
    def put(self, kind: str, x: float, y: float, z: float, rot: float = 0., seed: int = 0, **k): return K.put(kind, self.c, T(x, y, z) @ R(rot), seed, **k)
    def flush(self) -> int:
        for n, b in self.b.items(): b.obj('r2rf_' + n, self.c)
        return sum(b.ntris for b in self.b.values())


# ---------------------------------------------------------------- small shared pieces
def saddle(b: MB, p: Sequence[float], rot: float, w: float, z0: float, r: float) -> None:
    """Timber sleeper with a strap under a pipe of radius r whose axis passes p."""
    m = T(p[0], p[1], z0) @ R(rot); h = p[2] - r - z0
    if h > .02: b.box((-w / 2, -.07, 0), (w / 2, .07, h), 'kit_board', .008, m)
    b.box((-r - .05, -.02, max(h, 0)), (-r * .9, .02, max(h, 0) + r * 1.1), GD, 0, m); b.box((r * .9, -.02, max(h, 0)), (r + .05, .02, max(h, 0) + r * 1.1), GD, 0, m)


def drift(D: Dress, name: str, spots: Sequence, big: float = .13) -> None:
    """Instanced rubble drifts: spots = (x, y, z, n, sx, sy). Broken stucco, brick bits, board ends, mastic lumps."""
    r = rng('drift' + name); ms = []
    for i, mt in enumerate(RUBBLE * 2):
        b = MB(f'chunk{i}')
        if i % 2: K._blob(b, (0, 0, .42), (1., .62 + .3 * r.random(), .55), mt, r, 7, .28, -.42)
        else: b.box((-1, -.55, 0), (1, .55, .55), mt, .12)
        ms.append(b.mesh(f'r2rf_chunk{i}'))
    M = [T(x + r.normal(0, sx), y + r.normal(0, sy), z - .004) @ R(360 * r.random()) @ R(r.normal(0, 7), 'x') @ S(big * (.16 + .85 * r.random() ** 2.6)) for x, y, z, n, sx, sy in spots for _ in range(n)]
    instances(f'r2rf_drift_{name}', ms, M, D.c, r.integers(0, len(ms), len(M)))


def tufts(D: Dress, name: str, lines: Sequence) -> None:
    """Weeds growing out of roof edges and gravel: lines = ((x0,y0),(x1,y1), z, n, spread)."""
    r = rng('tuft' + name); ms = []
    for i in range(4):
        b = MB(f'tuft{i}')
        for _ in range(26):
            a, L, o = r.uniform(0, 6.28), r.uniform(.10, .34), r.uniform(0, .07); d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-d[1], d[0], 0]) * .009; p = d * o; q = p + d * L * .22 + [0, 0, L * .7]; t = q + d * L * .35 + [0, 0, L * .12]
            b.add([p - s, p + s, q + s, q - s], [0, 1, 2, 3], 'kit_leaf'); b.add([q - s, q + s, t], [0, 1, 2], 'kit_leaf')
        ms.append(b.mesh(f'r2rf_tuft{i}'))
    M = []
    for (xa, ya), (xb, yb), z, n, sp in lines:
        c = r.random(3)
        for _ in range(n): u = np.clip(c[r.integers(3)] + r.normal(0, .07), 0, 1) if r.random() < .7 else r.random(); M.append(T(xa + (xb - xa) * u + r.normal(0, sp), ya + (yb - ya) * u + r.normal(0, sp), z) @ R(360 * r.random()) @ S(r.uniform(.5, 1.25)))
    instances(f'r2rf_tufts_{name}', ms, M, D.c)


def acbox(b: MB, x: float, y: float, z: float, w: float, d: float, h: float, rot: float = 0., fan: bool = False) -> None:
    """White packaged AC box: feet, louvred long sides, cap with drip edge, pressed seams, handles, service plate."""
    m = T(x, y, z) @ R(rot); X, Y, f = w / 2, d / 2, .12
    for sx in (-1, 1): b.box((sx * (X - .16) - .05, -Y - .05, 0), (sx * (X - .16) + .05, Y + .05, f), GD, .01, m)
    b.box((-X + .05, -Y + .05, f), (X - .05, Y - .05, h - .06), 'interior_dark', 0, m); b.box((-X, -Y, f), (X, Y, f + .09), WH, .012, m)
    for sx in (-1, 1):
        for sy in (-1, 1): b.box((sx * (X - .035) - .035, sy * (Y - .035) - .035, f + .09), (sx * (X - .035) + .035, sy * (Y - .035) + .035, h - .06), WH, .01, m)
    for s in 'xXyY':
        F, lu, lv = K._bf((-X, -Y, f + .09), (X, Y, h - .06), s); F = m @ F
        K._louvre(b, (F @ T(.07, .02, -.01), lu - .14, lv - .04), max(5, int(lv / .085)), 'metal_louvre_dark' if s in 'yY' else GD, .07, .006, 34, back_d=.08)
        if lu > 1.5: b.box((lu / 2 - .03, 0, -.05), (lu / 2 + .03, lv, .008), WH, .006, F)
    b.box((-X - .05, -Y - .05, h - .06), (X + .05, Y + .05, h - .015), WH, .012, m); b.box((-X - .02, -Y - .02, h - .015), (X + .02, Y + .02, h + .012), WH, .01, m)
    for t in np.linspace(-Y, Y, max(2, int(d / .75)) + 1)[1:-1]: b.box((-X - .02, t - .012, h + .011), (X + .02, t + .012, h + .032), GA, 0, m)
    for sx in (-1, 1): b.tube([(m @ np.array([sx * X * .6, q, h + e, 1]))[:3] for q, e in ((-.12, .005), (-.12, .09), (.12, .09), (.12, .005))], .012, DK, 6, bend=.03)
    if fan: b.ring((m @ np.array([0, 0, h + .01, 1]))[:3], X * .62, X * .56, .09, GA, 28); b.cyl((m @ np.array([0, 0, h + .012, 1]))[:3], (m @ np.array([0, 0, h + .02, 1]))[:3], X * .56, 'interior_dark', 28)


def flue(b: MB, x: float, y: float, z0: float, z1: float, r: float) -> None:
    """Open boiler flue: curb, flanged sections, rolled rim, soot-black throat, strap and ladder rungs."""
    b.box((x - r - .22, y - r - .22, z0), (x + r + .22, y + r + .22, z0 + .34), GD, .02); b.ring((x, y, z0 + .34), r + .14, r - .02, .06, GA, 32)
    K._lathe(b, [(r, z0 + .34), (r, z1 - .05), (r + .05, z1 - .04), (r + .05, z1 + .03), (r - .05, z1 + .03), (r - .05, z1 - 1.5)], GA, 40, T(x, y, 0)); b.cyl((x, y, z1 - 1.5), (x, y, z1 - 1.48), r - .045, 'interior_dark', 32)
    K._lathe(b, [(r - .052, z1 - 1.48), (r - .052, z1 - .12)][::-1], 'interior_dark', 40, T(x, y, 0))
    for z in np.arange(z0 + 1.3, z1 - .4, 1.15):
        for e in (-.025, .025): b.ring((x, y, z + e - .012), r + .055, r - .01, .024, GD, 32)
        b.beam((x - r - .07, y - .04, z), (x - r - .07, y + .04, z), .05, .09, RD)


def stains(D: Dress, rects: Sequence, seed: str) -> None:
    """Dried puddle rings, soot and rust blooms as thin decals: rects = (x0, y0, x1, y1, z, n, smin, smax)."""
    r = rng('stain' + seed); me = K._decal_mesh('kit_stain')
    for j, (x0, y0, x1, y1, z, n, a, c) in enumerate(rects):
        for i in range(n):
            s = r.uniform(a, c); t = s * r.uniform(.5, 1); x, y = r.uniform(x0 + s / 2, x1 - s / 2), r.uniform(y0 + t / 2, y1 - t / 2)
            place(me, T(x, y, z + .004 + .0012 * (i % 9)) @ S(s, t, 1), D.c, 'r2rf_stain')


def flock(D: Dress, perches: Sequence, crowds: Sequence, seed: str) -> None:
    """Pigeons sitting in runs on edges and loafing on roofs. perches = ((x0,y0),(x1,y1),z,n); crowds = (x,y,z,n,spread)."""
    try: from assets.r1_roof import pigeon
    except Exception as e: print('[r2_roof] no pigeons:', e); return
    r = rng('r2flock' + seed); ms = [pigeon(p, 10 + i) for i, p in enumerate(('stand', 'stand', 'puff', 'peck', 'puff', 'stand'))]; M, wh = [], []
    for (xa, ya), (xb, yb), z, n in perches:
        L = math.hypot(xb - xa, yb - ya); t = np.sort(np.clip(np.r_[r.normal(r.random(), .1, n - n // 3), r.random(n // 3)], 0, 1)); a0 = math.degrees(math.atan2(yb - ya, xb - xa))
        for k in range(1, n): t[k] = max(t[k], t[k - 1] + (.19 + .14 * r.random()) / L)
        for s in t[t <= 1]: M.append(T(xa + (xb - xa) * s, ya + (yb - ya) * s, z) @ R(a0 + (90 if r.random() < .6 else -90) + r.normal(0, 28)) @ S(.92 + .16 * r.random())); wh.append(r.choice([0, 1, 2, 4, 5]))
    for x, y, z, n, s in crowds:
        for _ in range(n): M.append(T(x + r.normal(0, s), y + r.normal(0, s), z + .01) @ R(360 * r.random()) @ S(.92 + .16 * r.random())); wh.append(r.choice([0, 3, 3, 5]))
    instances(f'r2rf_pigeons_{seed}', ms, M, D.c, wh)


def lamp(b: MB, x: float, y: float, z: float, rot: float, h: float = 2.4) -> None:
    """Roof flood light on a pole with conduit and ballast foot."""
    m = T(x, y, z) @ R(rot); P = lambda *p: (m @ np.array([*p, 1.]))[:3]
    b.box((-.22, -.22, 0), (.22, .22, .10), 'concrete_dirty', .015, m); b.cyl(P(0, 0, .1), P(0, 0, h), .03, GD, 8); b.tube([P(.05, 0, .1), P(.05, 0, h - .2)], .012, DK, 6); b.box((-.1, .04, .9), (.1, .15, 1.2), 'metal_grey', .01, m)
    q = m @ T(0, -.12, h) @ R(48, 'x'); b.box((-.2, -.15, -.05), (.2, .15, .05), DK, .015, q); b.box((-.17, -.12, -.062), (.17, .12, -.05), 'glass_skylight', 0, q)


def pipe_rack(b: MB, pts: Sequence, radii: Sequence[float], mats: Sequence[str], floor: float, gap: float = .12, step: float = 2.2) -> None:
    """Pipes of different bores side by side on shared steel sleepers; couplings, one valve."""
    P = np.asarray(pts, float); x = -(sum(radii) * 2 + gap * (len(radii) - 1)) / 2
    for i, (q, mt) in enumerate(zip(radii, mats)):
        x += q; Q = K._offset(P, x, 0); Q[:, 2] = floor + .16 + q; K._pipe(b, Q, q, mt, 14 if q > .06 else 9, 2.4); x += q + gap
        if i == 0: a, c = Q[0], Q[1]; K._valve(b, a + (c - a) * .37, (c - a) / np.linalg.norm(c - a), q, DK, 'paint_red')
    W = abs(x) + .1
    for a, c in zip(P[:-1], P[1:]):
        L = np.linalg.norm(c - a); d = (c - a) / L; s = np.array([d[1], -d[0], 0])
        for t in np.arange(min(.5, L / 3), L, step): p = a + d * t; p[2] = floor + .10; b.beam(p - s * W, p + s * W, .10, .12, GD if b.r.random() < .6 else 'kit_board'); [b.cbox((*(p + s * W * e)[:2], floor + .02), (.22, .22, .04), 'rubber_black') for e in (-.9, .9)]


# ---------------------------------------------------------------- cooling tower as in the reference
def ctower(D: Dress, name: str, x: float, y: float, z0: float, w: float, d: float, h: float, fan: tuple, fr: float = 1.72, sh: float = 1.5, arch: Optional[tuple] = None,
           intake: str = 'y', seed: int = 0, ladder: bool = True, rail: str = 'yX') -> None:
    """Induced-draught tower: steel casing on dunnage, louvred intake, white deck with basins, tall mesh-topped fan stack and the big supply pipe that arches over it.
    fan = (dx, dy) of the stack; arch = (x_left_leg, x_right_drop, z_top, dy) in local coordinates; intake = louvred sides."""
    b = MB('ct' + name); X, Y, zs = w / 2, d / 2, .32; zb = zs + .62; V = lambda *p: np.array(p, float)
    K._skid(b, w, d, zs, n=max(3, int(w / 1.6))); b.box((-X - .06, -Y - .06, zs), (X + .06, Y + .06, zb), WH, .02)
    for z in (zs + .02, zb - .03): b.box((-X - .11, -Y - .11, z), (X + .11, Y + .11, z + .05), GD, .012)
    b.box((-X + .2, -Y + .2, zb), (X - .2, Y - .2, h - .06), 'interior_dark')
    for sx in (-1, 1):
        for sy in (-1, 1): b.box((sx * (X - .07) - .08, sy * (Y - .07) - .08, zb), (sx * (X - .07) + .08, sy * (Y - .07) + .08, h - .01), GA, .015)
    for s in 'xXyY':
        F, lu, lv = K._bf((-X, -Y, zb), (X, Y, h - .02), s); n = max(2, round(lu / 1.28)); us = np.linspace(.12, lu - .12, n + 1)
        if s.lower() in intake:
            b.box((.1, lv - .42, -.12), (lu - .1, lv, -.004), WH, .01, F)
            for a, c in zip(us[:-1], us[1:]):
                for v0, v1 in ((.05, lv * .46), (lv * .46, lv - .44)): K._louvre(b, (F @ T(a + .04, v0 + .03, -.02), c - a - .08, v1 - v0 - .06), max(5, int((v1 - v0) / .155)), GD if s in 'xX' else 'metal_louvre_dark', .17, .012, 40, back_d=.19)
                b.box((a, lv * .46 - .035, -.1), (c, lv * .46 + .035, .02), GA, .006, F)
            for u in us: b.box((u - .04, 0, -.12), (u + .04, lv, .03), GA, .008, F)
        else:
            K._panels(b, (F @ T(.12, 0, -.05), lu - .24, lv), n, 3, WH, th=.035, drop=.14, mat2=GD)
            for a, c in zip(us[:-1], us[1:]): [b.box((a + (c - a) * k / 4 - .02, .12, -.012), (a + (c - a) * k / 4 + .02, lv - .1, .022), WH, .008, F) for k in (1, 2, 3)]
            for u in us[1:-1]: b.box((u - .045, 0, -.03), (u + .045, lv, .035), GA, .01, F)
            K._door(b, F, us[0] + .2, .15, .75, 1.6, GD, louvre=True, frame_mat=GA); K._placard(b, F @ T(0, 0, .02), us[-2] + .3, lv * .6, .34, .22, 'plastic_white'); K._placard(b, F @ T(0, 0, .02), us[-2] + .32, lv * .6 - .28, .2, .2, 'paint_yellow')
    K._panels(b, K._bf((-X - .04, -Y - .04, 0), (X + .04, Y + .04, h - .02), 'Z'), max(3, round(w / 1.35)), max(2, round(d / 1.35)), WH, gap=.014, th=.035, drop=.16, mat2=GA)
    for s in 'xXyY': F, lu, lv = K._bf((-X - .06, -Y - .06, h - .14), (X + .06, Y + .06, h + .045), s); b.box((0, 0, -.006), (lu, lv, .012), GA, .004, F)
    zd = h + .016; fx, fy = fan; free = (-X + .3, fx - fr - .35)
    if free[1] - free[0] > 1.0:                                                     # hot-water basins under loose lids, beside the stack
        n = max(1, round((free[1] - free[0]) / 1.5)); q = np.linspace(*free, n + 1)
        for a, c in zip(q[:-1], q[1:]):
            for e0, e1 in ((-Y + .3, -.12), (.12, Y - .3)):
                b.box((a + .06, e0, zd), (c - .06, e1, zd + .17), WH, .015); t = b.r.uniform(0, .03); b.box((a + .03, e0 - .03 + t, zd + .17), (c - .03, e1 + .03 + t, zd + .2), WH if b.r.random() < .7 else GA, .008); K._handle(b, T(0, 0, zd + .2), (a + c) / 2, (e0 + e1) / 2, .2, vert=False)
    K._torus(b, (fx, fy, zd + sh * .42), fr + .075, .03, GA, 48, 6); K._torus(b, (fx, fy, zd + sh * .78), fr + .07, .022, GA, 48, 6)
    for k in range(8): a = k * 45 + 22; b.beam(K._p(a, fr + .62, zd) + V(fx, fy, 0), K._p(a, fr + .08, zd + sh * .42) + V(fx, fy, 0), .05, .05, GD)
    K._rail(b, [p for p in {'yX': [(-X + .05, -Y + .04, h), (X - .04, -Y + .04, h), (X - .04, Y - .05, h)], 'all': [(-X + .04, Y - .05, h), (-X + .04, -Y + .04, h), (X - .04, -Y + .04, h), (X - .04, Y - .05, h)], 'X': [(X - .04, -Y + .05, h), (X - .04, Y - .05, h)]}[rail]], .95, GA, .02, 1.25)
    if arch:
        xl, xr, za, ay = arch; pr = .145; xo = X + .72
        K._pipe(b, [(xl, ay, .12), (xl, ay, za), (xr, ay, za), (xr, ay, h + .62), (xo, ay, h + .62), (xo, ay, .12)], pr, GA, 18, 2.1, .42)
        for p, n in (((xl, ay, .5), (0, 0, 1)), ((xl, ay, h * .55), (0, 0, 1)), (((xl + xr) / 2, ay, za), (1, 0, 0)), ((xo, ay, h * .5), (0, 0, 1)), ((xo - .3, ay, h + .62), (1, 0, 0))): K._flange(b, p, n, pr, GA, .028, 18, 8)
        K._valve(b, (xo, ay, h * .72), (0, 0, 1), pr, DK, RU, (1, 0, 0)); K._valve(b, (xl, ay, 1.6), (0, 0, 1), pr, DK, 'paint_blue', (-1, 0, 0))
        tx = xl + 1.75; K._pipe(b, [(tx, ay, za - .05), (tx, ay, h + .55), (tx, ay, h + .2)], .115, GA, 14); K._valve(b, (tx, ay, za - 1.2), (0, 0, 1), .115, DK, RU, (0, -1, 0)); K._flange(b, (tx, ay, h + .27), (0, 0, 1), .115, GA)
        for px in (xl, xo): b.box((px - .3, ay - .3, 0), (px + .3, ay + .3, .14), 'concrete_dirty', .02); b.beam((px, ay, h * .33), (math.copysign(X, px), ay, h * .33), .07, .07, GD); b.beam((px, ay, h * .85), (math.copysign(X, px), ay, h * .85), .07, .07, GD)
        for px in (xl + .9, xr - .9): b.cyl((px, ay + .02, h if px > -X else 0), (px, ay + .02, za - .12), .03, GD, 8)
        for q, e in ((.035, .26), (.022, .34)): b.tube([(xl - .05, ay + e, .1), (xl - .05, ay + e, za - .2), (xr - .4, ay + e, za - .2), (xr - .4, ay + e, h + .3)], q, GD if q > .03 else DK, 8, bend=.2)
    b.box((X + .05, -Y * .2 - .3, h * .3), (X + .3, -Y * .2 + .3, h * .3 + .95), 'metal_grey', .015); b.tube([(X + .16, -Y * .2, h * .3), (X + .16, -Y * .2, .08), (X + 1.2, -Y * .2, .08)], .025, DK, 6)
    for k, (yy, q) in enumerate(((Y * .75, .07), (Y * .5, .05))): K._pipe(b, [(-X - .02, yy, zs + .25), (-X - .34, yy, zs + .25), (-X - .34, yy, .02)], q, (GD, DK)[k], 10); K._valve(b, (-X - .34, yy, .28), (0, 0, 1), q * .8, up=(-1, 0, 0))
    if ladder: K._ladder(b, (-X - .24, -Y * .45, 0), (-X - .24, -Y * .45, h + .05), (-1, 0, 0), GA, cage=True, cage_z=2.2, standoff=.2, ext=1.0)
    b.obj('r2rf_ct_' + name, D.c, T(x, y, z0)); K.put('fan', D.c, T(x + fx, y + fy, z0 + zd), seed, r=fr, sh=sh, guard=True, blades=8, blade_mat='metal_grey', shroud_mat='metal_galv_dirty')


# ---------------------------------------------------------------- R2
def zone_tank(D: Dress) -> None:
    """Steel tank on the pit platform, its feed pipes, and what is bolted to the rust frame."""
    D.put('tank_steel', 36.35, -76.85, 88.2, 0, 1, r=2.6, h=5.4, leg=.62, ladder_side=287, cage=False, courses=6, body_mat='metal_galv_dirty', roof_mat='metal_galv_dirty', steel_mat=RU)
    b = D.mb('frame')
    K._pipe(b, [(34.3, -74.6, 88.5), (34.3, -74.0, 88.5), (34.3, -74.0, 80.4), (34.3, -71.2, 80.4)], .11, GD, 12); K._pipe(b, [(38.7, -74.5, 88.4), (38.7, -73.85, 88.4), (38.7, -73.85, 87.35), (38.7, -70.9, 87.35), (38.7, -70.9, 85.0)], .07, RD, 10); K._valve(b, (34.3, -74.0, 85.2), (0, 0, 1), .11, up=(0, -1, 0))
    # plank walk and rail round the tank foot, catwalk plates on the truss top flange
    for k in range(6): b.box((33.35, -80.97 + .105 * k, 88.24), (39.8, -80.97 + .105 * k + .012, 88.275), RD)
    for x in np.arange(33.4, 39.8, .14): b.box((x, -80.97, 88.255), (x + .012, -80.43, 88.27), RD)
    cone_patches(b, 36.35, -76.85, 94.325, 2.64, 1.46)
    K._rail(b, [(33.2, -80.4, 88.27), (33.2, -81.0, 88.27), (39.9, -81.0, 88.27), (39.9, -80.4, 88.27)], 1.05, RD, .022, 1.35); [b.beam((x, -81.05, 88.17), (x, -79.7, 88.17), .08, .14, RD) for x in (33.5, 35.4, 37.3, 39.6)]
    for x0, n, y in ((45.9, 3, -76.4),):                                                                   # scaffold boards left lying over the joists
        for k in range(n): b.box((0, 0, 0), (3.25 + r_(b, .15), .225, .045), 'r1r_deck', .006, T(x0 + r_(b, .12), y + k * .25, 87.02 + (.05 if k == n - 1 else 0)) @ R(b.r.normal(0, 1.6)))
    # conduits, sagging cables and a chain hoist
    for y, q, m in ((-74.25, .05, GD), (-74.12, .035, RD), (-84.75, .05, GD)): K._pipe(b, [(27.0, y, 87.08), (52.0, y, 87.08)], q, m, 8, 3.1); [b.box((x - .03, y - q - .02, 87.0), (x + .03, y + q + .02, 87.03 + q), DK) for x in np.arange(27.6, 52, 2.7)]
    for x0, x1, y0, y1, s in ((28.5, 33.9, -84, -80, .9), (42.0, 48.6, -83, -75, 1.3), (33.9, 42.0, -82.6, -83.6, 1.1)): t = np.linspace(0, 1, 12); b.tube(np.c_[x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 86.55 - s * 4 * t * (1 - t)], .016, 'rubber_black', 6, bend=.02)
    b.box((44.0, -79.4, 86.2), (44.4, -79.1, 86.55), 'paint_yellow', .02); [b.cyl((44.1 + .18 * k, -79.25, 83.6 + .5 * k), (44.1 + .18 * k, -79.25, 86.3), .014, DK, 6) for k in (0, 1)]; b.box((44.02, -79.33, 83.3), (44.2, -79.17, 83.6), 'paint_red', .02)
    for x, y in ((30.2, -84.28), (46.3, -84.28), (39.0, -74.3)): b.box((x - .17, y - .14, 87.0), (x + .17, y + .02, 87.42), 'metal_grey', .015)
    # chimney vents, ducts and tanks standing in the pit so something reads between the beams
    for i, (x, y, kind, kw) in enumerate(((31.0, -82.2, 'cooling_tower', dict(w=3.4, d=2.6, h=2.6, frame=None, hoops=False, ladder=False)), (46.8, -76.2, 'rtu', dict(w=2.0, d=4.2, h=1.7)), (39.9, -82.6, 'rtu', dict(w=1.9, d=3.6)), (50.9, -80.4, 'chiller_bank', dict(w=2.2, d=4.2, h=1.8, n=(1, 2))), (27.0, -79.8, 'vent_mushroom', dict(r=.5, h=1.4)))): D.put(kind, x, y, Z_PIT + .05, (0, 90, 90, 0, 0)[i], 2 + i, **kw)


def cone_patches(b: MB, x: float, y: float, z: float, r: float, rise: float) -> None:
    """Riveted repair sheets, mastic smears and a tar collar that follow a conical tank roof (eaves radius r at height z)."""
    P = lambda a, t, o=0.: [x + (r * (1 - t)) * math.cos(a), y + (r * (1 - t)) * math.sin(a), z + rise * t + o]
    for k in range(11):
        a, w, t0, t1 = b.r.uniform(0, 6.28), b.r.uniform(.08, .24), *(np.sort(b.r.uniform(.03, .52, 2)) + [0, .10]); n = 5; A = np.linspace(a - w, a + w, n); o = .022 + .0025 * k; mt = ('roof_silver', GD, 'stucco_white_dirty', 'roof_membrane_grey', GA)[k % 5]
        V = [P(q, t, o) for t in (t0, (t0 + t1) / 2, t1) for q in A]; b.add(V, [[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i] for j in range(2) for i in range(n - 1)], mt, None, None, True)
        for e in (t0, t1): [b.beam(P(A[i], e, o + .004), P(A[i + 1], e, o + .004), .05, .012, 'r1r_seam') for i in range(n - 1)]
    for k in range(9): a, t = b.r.uniform(0, 6.28), b.r.uniform(.05, .5); b.beam(P(a, t, .05), P(a + .06, t + b.r.uniform(.15, .4), .05), .07, .012, 'r1r_seam')


def r_(b: MB, s: float) -> float: return (b.r.random() - .5) * 2 * s


def zone_plant(D: Dress) -> None:
    """Stucco plant room: five white boxes round a dark tray, glass pyramid, wall services; louvred slab with the two big fans."""
    b = D.mb('plant'); z = Z_ST + .03
    b.box((30.2, -69.1, z + .02), (34.1, -66.75, z + .30), DK, .02); [b.box((30.25 + .28 * k, -69.08, z + .30), (30.29 + .28 * k, -66.8, z + .34), GD) for k in range(14)]
    for k in range(3): acbox(b, 30.40 + 1.43 * k, -65.55 + .02 * k, z, 1.36, 2.3, 1.45 + .03 * k, (0, .8, -.5)[k])
    for k in range(2): acbox(b, 31.62 + 1.28 * k, -68.25, z + .34, 1.2, 1.45, 1.05, (-.8, .6)[k])
    D.put('skylight_pyramid', 35.9, -66.85, z, 0, 5, w=2.9, h=1.75)
    K._pipe(b, [(34.45, -65.2, z + .5), (34.9, -65.2, z + .5), (34.9, -64.1, z + .5), (38.1, -64.1, z + .5), (38.1, -64.1, z + .12)], .055, GA, 10); K._pipe(b, [(33.6, -69.3, z + .55), (34.6, -69.3, z + .55), (34.6, -69.3, z + .1), (37.9, -69.0, z + .1), (37.9, -65.4, z + .1)], .035, 'kit_insul', 9, insul=True)
    for x, y, k, kw in ((38.1, -66.6, 'vent_mushroom', dict(r=.24, h=.6)), (29.3, -68.6, 'vent_pipe', dict(h=.8)), (37.9, -68.6, 'vent_goose', dict(r=.11, h=.8)), (29.35, -67.4, 'vent_pipe', dict(h=.5))): D.put(k, x, y, z, 30, 1, **kw)
    # walls: conduits, lamps, split units on brackets, cable drop (south wall y -69.5 in shade, west wall x 28.5 in sun)
    for x, y, zz in ((31.0, -69.56, 86.2), (35.2, -69.56, 86.4)):
        D.put('split_unit', x, y - .28, zz, 0, 3); [b.box((x + e - .02, y - .5, zz - .05), (x + e + .02, y, zz), GD) for e in (-.3, .3)]; [b.beam((x + e, y - .45, zz - .05), (x + e, y, zz - .45), .03, .03, GD) for e in (-.3, .3)]; b.tube([(x + .45, y - .2, zz + .3), (x + .6, y - .03, zz + .3), (x + .6, y - .03, 88.8)], .022, 'kit_insul', 6)
    for q, (x, m) in enumerate(((29.2, GD), (29.32, DK), (34.1, GD), (38.2, RD))): b.tube([(x, -69.55, 84.8), (x, -69.55, 89.35), (x, -69.2, 89.42)], .022 + .012 * (q % 2), m, 8); [b.box((x - .06, -69.58, zz), (x + .06, -69.52, zz + .03), GD) for zz in np.arange(85.4, 89, 1.1)]
    b.tube([(28.44, -68.6, 84.8), (28.44, -68.6, 88.1), (28.44, -64.2, 88.1), (28.44, -64.2, 89.4)], .03, GD, 8); b.box((28.3, -65.6, 86.0), (28.48, -65.0, 86.9), 'metal_grey', .015); b.tube([(28.4, -65.3, 86.9), (28.4, -65.3, 88.1)], .02, DK, 6)
    K._ladder(b, (28.26, -63.9, Z_RIM + .1), (28.26, -63.9, 89.35), (-1, 0, 0), GD, standoff=.22, ext=.9)
    # the fan slab
    s = D.mb('slab'); zs = Z_SLAB + .035
    for i, x in enumerate((43.4, 48.5)):
        D.put('fan', x, -67.4, zs - .01, 12 * i, 2 + i, r=1.56, sh=.86, blades=10)
        s.ring((x, -67.4, zs - .02), 2.02, 1.66, .05, GD, 48)
        for k in range(16): a = k * 22.5 + 8; s.box((-.03, -.012, 0), (.03, .012, .45), GA, 0, T(*(K._p(a, 1.72, zs) + [x, -67.4, 0])) @ R(a + 90))
    P = lambda x, y0, y1: [(x, y0, zs), (x, y0, zs + 1.55), (x, y1, zs + 1.55), (x, y1, zs + .3)]
    for x, q in ((42.2, .09), (46.0, .11), (49.4, .09)): K._pipe(s, P(x, -65.1, -64.55), q, GA, 12); K._flange(s, (x, -65.1, zs + .12), (0, 0, 1), q, GA); K._valve(s, (x, -65.1, zs + .85), (0, 0, 1), q, up=(0, -1, 0))
    K._pipe(s, [(41.2, -64.75, zs + .16), (50.2, -64.75, zs + .16)], .08, GD, 12, 1.9); [saddle(s, (x, -64.75, zs + .16), 90, .5, zs, .08) for x in (41.8, 44.4, 47.2, 49.9)]
    for x in (43.4, 48.5): s.tube([(x + .3, -65.0, zs + .05), (x + .3, -65.65, zs + .05)], .03, 'rubber_black', 8); s.box((x + 2.0, -69.1, zs), (x + 2.35, -68.8, zs + .55), 'metal_grey', .015); s.tube([(x + 2.17, -68.95, zs + .02), (x + 1.4, -68.6, zs + .03)], .02, DK, 6)
    for x, y, w, d in ((45.95, -69.9, .9, .7), (41.35, -70.2, .6, .6)): s.box((x - w / 2, y - d / 2, zs - .01), (x + w / 2, y + d / 2, zs + .12), GD, .012); s.box((x - w / 2 - .03, y - d / 2 - .03, zs + .12), (x + w / 2 + .03, y + d / 2 + .03, zs + .15), WH, .01); K._handle(s, T(0, 0, zs + .15), x, y, .2, vert=False)
    K._rail(s, [(50.4, -71.0, zs - .02), (50.4, -64.35, zs - .02)], 1.0, GD, .02, 1.5)
    for x in (41.5, 44.2, 47.0, 49.7): s.box((x - .2, -71.36, 86.3), (x + .2, -71.22, 86.62), 'metal_grey', .015); s.tube([(x, -71.3, 86.3), (x, -71.3, 85.25)], .02, DK, 6)
    K._pipe(s, [(40.9, -71.55, 85.4), (50.4, -71.55, 85.4), (50.4, -71.55, 84.4)], .07, GD, 10, 2.2)
    # rim strip and junk decks west of the plant room
    j = D.mb('rim'); zr = Z_RIM + .1
    for x, y, w, d, h in ((25.6, -62.4, .9, .6, 1.5), (27.4, -62.3, 1.2, .7, .9)): j.box((x - w / 2, y - d / 2, zr), (x + w / 2, y + d / 2, zr + h), 'metal_grey', .03); j.box((x - w / 2 - .03, y - d / 2 - .03, zr + h), (x + w / 2 + .03, y + d / 2 + .03, zr + h + .04), GD, .01)
    D.put('condenser', 27.3, -65.4, 86.3, 8, 1); D.put('plank_pile', 26.6, -68.9, 86.33, 4, 1, l=2.4); D.put('bucket_junk', 26.2, -65.5, 86.22, 0, 1); D.put('gas_bottle', 25.5, -69.3, 86.33, 0, 1)


def zone_mid(D: Dress) -> None:
    """East mid level: six-fan bank sunk in its well, plumbing loops, rim clutter."""
    b = D.mb('mid'); z = Z_MID + .012
    D.put('chiller_bank', 61.05, -67.95, z, 0, 6, w=8.5, d=6.15, h=4.15, n=(3, 2), guard=False, blades=9)
    for k, q in enumerate((.11, .085, .06)): e = .3 * k; K._pipe(b, [(64.9 + e, -71.2, z + 1.0), (64.9 + e, -72.6 - e, z + 1.0), (64.9 + e, -72.6 - e, z + .3 + q), (64.9 + e, -83.6, z + .3 + q)], q, (GA, 'kit_insul', RD)[k], 12, insul=k == 1)
    K._pipe(b, [(58.4, -71.1, z + 2.6), (58.4, -72.1, z + 2.6), (58.4, -72.1, 74.9), (56.2, -72.1, 74.9), (56.2, -84.2, 74.9)], .10, GA, 12); K._valve(b, (57.3, -72.1, 74.9), (1, 0, 0), .10)
    for y in (-74.5, -78, -82): b.box((55.95, y - .06, 74.49), (56.45, y + .06, 74.8), 'kit_board'); b.box((64.6, y - .06, z), (66.0, y + .06, z + .3), GD)
    D.put('rtu', 61.2, -76.8, z, 90, 1, w=2.1, d=4.4); D.put('rtu', 61.2, -80.6, z, 90, 2, w=2.1, d=4.4); D.put('vent_mushroom', 59.0, -74.0, z, 0, 1); D.put('exhaust_hood', 64.2, -74.3, z, 180, 1)
    for k, (x, y) in enumerate(((55.3, -63.4), (56.6, -63.5), (55.3, -65.0))): D.put('condenser', x, y, Z_WEST, 4 * k, k % 2)
    D.put('elec_box', 55.0, -67.6, Z_WEST, 90, 1); D.put('hatch', 56.2, -69.6, Z_WEST, 0, 1); D.put('vent_goose', 54.9, -80.5, Z_WEST, 60, 1); D.put('vent_pipe', 56.9, -75.9, Z_WEST, 0, 1); D.put('pallet', 55.2, -77.2, Z_WEST, 14, 0); D.put('crates', 55.2, -77.2, Z_WEST + .15, 14, 1)
    K.cable_run(D.c, [(55.0, -67.0, Z_WEST + .01), (55.9, -65.8, Z_WEST + .01), (57.2, -62.0, Z_WEST + .01), (59.0, -60.2, Z_WEST + .01)], n=4, seed=301)
    K._rail(b, [(57.65, -84.0, 74.49), (57.65, -73.0, 74.49)], 1.05, GD, .022, 1.6); K.debris(D.c, [(54.3, -84), (57.5, -84), (57.5, -60.2), (54.3, -60.2)], 74.5, .7, 'r2mw', .02)
    K.debris(D.c, [(58, -84), (66.6, -84), (66.6, -72.5), (58, -72.5)], z + .02, .6, 'r2mm', .02)


def zone_towers(D: Dress) -> None:
    """Three cooling towers on the gravel roof, a three-cell one on the rear roof, their header main and the flues."""
    h, zg = 6.45, Z_GRAV + .02
    ctower(D, 'A', 35.7, -20.15, zg, 8.5, 3.95, h, (.5, -.02), arch=(-5.2, 2.65, 9.15, -.05), seed=11)
    ctower(D, 'B', 39.75, -27.3, zg, 8.0, 4.1, h, (1.3, -.05), arch=(-4.9, 3.1, 9.15, .3), seed=12)
    ctower(D, 'C', 39.65, -33.95, zg, 8.2, 4.0, h, (1.45, .1), arch=(-4.8, 3.3, 9.15, .3), seed=13)
    for k, y in enumerate((-24.5, -28.6, -32.7)): ctower(D, f'D{k}', 52.4, y, Z_REAR + .02, 7.3, 4.02, 5.7, (.95, .05), fr=1.66, arch=(-5.1, 3.0, 8.1, -.1), intake='yx' if k == 2 else 'x', seed=14 + k % 2, ladder=k == 1, rail='X' if k < 2 else 'yX')
    b = D.mb('towers')
    pipe_rack(b, [(45.15, -18.6, 0), (45.15, -59.5, 0)], (.17, .13, .06), (GA, 'kit_insul', RD), Z_GRAV, .13)
    for y, x in ((-20.2, 40.7), (-27.0, 44.45), (-33.65, 44.5)): K._pipe(b, [(x, y, Z_GRAV + .33), (45.0, y, Z_GRAV + .33)], .12, GA, 12) if 45.0 - x > .4 else None
    # roof pipes with upturned bright ends left of the three-cell tower
    for k, (x, ya, yb) in enumerate(((47.9, -21.5, -27.2), (48.2, -29.6, -35.9), (47.55, -23.0, -34.0))): q = (.11, .11, .075)[k]; zz = Z_REAR + .14 + q; K._pipe(b, [(x, ya, zz + .75), (x, ya, zz), (x, yb, zz), (x, yb, zz + .75)], q, (DK, GD, RD)[k], 12); [saddle(b, (x, y, zz), 0, .6, Z_REAR, q) for y in np.arange(yb + .7, ya - .4, 1.7)]; [K._flange(b, (x, y, zz + .74), (0, 0, 1), q, GA) for y in (ya, yb)]
    # three open flues behind it, on one steel curb, with a breeching duct
    for k, x in enumerate((54.95, 56.75, 58.6)): flue(b, x, -19.55, Z_REAR, 64.75 - .12 * k, .74)
    for z in (61.3, 63.6): b.beam((53.9, -20.42, z), (59.6, -20.42, z), .09, .12, GD); b.beam((53.9, -18.68, z), (59.6, -18.68, z), .09, .12, GD)
    for x in (53.95, 59.55): [b.beam((x, y, Z_REAR), (x, y, 63.7), .12, .12, GD) for y in (-20.42, -18.68)]; b.angle((x, -20.42, 61.3), (x, -18.68, 63.6), .07, GD)
    K.ladder(D.c, (53.75, -19.5, Z_REAR), (53.75, -19.5, 64.0), out=(-1, 0, 0), seed=302, mat=GD)
    D.put('chiller_bank', 32.5, -33.5, zg, 0, 8, w=1.9, d=1.0, h=1.25, n=(2, 1), blades=7); D.put('elec_box', 31.0, -24.2, zg, 270, 2); D.put('elec_box', 31.0, -25.1, zg, 270, 3, w=.5, h=.9); D.put('vent_mushroom', 32.4, -25.6, zg, 0, 2); D.put('vent_goose', 33.6, -30.5, zg, 200, 2, r=.2, h=1.2); D.put('pallet', 31.9, -29.2, zg, 20, 0, n=2); D.put('tarp', 31.6, -36.4, zg, 8, 1, w=1.6, d=2.2, h=.8, mat='kit_tarp_grey')
    K.cable_run(D.c, [(31.5, -24.6, zg + .01), (33.2, -24.4, zg + .01), (34.6, -25.6, zg + .01)], n=6, seed=303); K.cable_run(D.c, [(31.2, -25.6, zg + .01), (31.6, -32.8, zg + .01)], n=4, seed=304)
    K.debris(D.c, [(30.2, -42), (45.6, -42), (45.6, -17.6), (30.2, -17.6)], zg + .005, 1.0, 'r2g', .01, [(31.2, -22.4, 40.2, -17.9), (35.5, -36.2, 44, -25)])
    drift(D, 'gravel', [(31.2, -23.2, zg, 90, .5, .5), (33.0, -27.4, zg, 120, .9, .9), (30.9, -30.5, zg, 80, .3, 1.6), (34.2, -37.6, zg, 90, 1.8, .6), (44.6, -24.2, zg, 50, .3, .7), (42.6, -19.4, zg, 90, 1.0, .7)], .16)
    tufts(D, 'gravel', [((30.4, -17.7), (45.4, -17.7), zg, 60, .12), ((30.3, -18), (30.3, -40), zg, 60, .12), ((45.8, -18), (45.8, -40), zg, 40, .08)])


def worn_coat(b: MB, x0: float, y0: float, x1: float, y1: float, z: float, n: int, avoid: Sequence = (), big: float = 2.4) -> None:
    """Ragged islands where the silver coat has gone down to the felt, or has been brushed on again: irregular flat polygons a few mm thick."""
    r = b.r; k = 0
    for _ in range(n * 6):
        if k >= n: break
        s = big * (.25 + .75 * r.random() ** 1.6); x, y = r.uniform(x0 + s * .5, x1 - s * .5), r.uniform(y0 + s * .5, y1 - s * .5)
        if any(a - s * .4 < x < c + s * .4 and q - s * .4 < y < e + s * .4 for a, q, c, e in avoid): continue
        m = 26; a = np.arange(m) * 2 * np.pi / m; rad = s * .5 * (.55 + .25 * np.sin(a * 2 + r.random() * 6) + .16 * np.sin(a * 3 + r.random() * 6) + .10 * np.sin(a * 5 + r.random() * 6) + r.uniform(-.05, .05, m)); st = r.uniform(.5, 1); h = z + .004 + .0011 * (k % 14)
        b.add(np.c_[x + np.clip(rad, .04, 9) * np.cos(a), y + st * np.clip(rad, .04, 9) * np.sin(a), np.full(m, h)], np.arange(m)[None], ('roof_silver', 'roof_tar', 'roof_silver', 'roof_membrane_grey')[k % 4]); k += 1


def zone_rear(D: Dress) -> None:
    """Wide pale rear roof: rubble along the parapets, hatches, vents, small plant, hoses."""
    z = Z_REAR + .01; b = D.mb('rear')
    worn_coat(b, 56.6, -58.5, 75.8, -18.3, Z_REAR + .012, 70, [(64.2, -44, 76, -22.5), (59, -25.5, 68.6, -20)]); worn_coat(b, 46.9, -58, 56, -36, Z_REAR + .012, 24)
    D.put('turbine', 58.3, -27.6, z, 0, 1, r=.55, h=1.5); D.put('vent_mushroom', 57.6, -30.6, z, 0, 1, r=.45, h=.8); D.put('vent_goose', 57.8, -33.4, z, 90, 1, r=.18, h=1.1); D.put('vent_goose', 58.9, -33.6, z, 80, 2, r=.14, h=.9)
    D.put('rtu', 60.8, -33.0, z, 0, 3, w=2.1, d=4.2); D.put('rtu', 61.4, -41.3, z, 90, 3, w=2.1, d=4.2); D.put('condenser', 63.4, -29.3, z, 4, 0); D.put('condenser', 63.5, -30.8, z, -3, 1); D.put('split_unit', 57.6, -36.4, z, 12, 1); D.put('hatch', 61.9, -27.4, z, 0, 2, open=True)
    D.put('skylight_ridge', 54.6, -41.6, z, 90, 1, w=2.0, d=5.0); D.put('bulkhead', 50.5, -47.4, z, 0, 2, w=3.2, d=4.0, h=2.7, mat_wall='stucco_cream'); D.put('exhaust_hood', 57.0, -46.0, z, 0, 2); D.put('stack', 66.2, -47.0, z, 0, 2, n=3, h=2.4); D.put('rtu', 71.0, -48.2, z, 0, 4, w=2.2, d=4.6); D.put('rtu', 74.0, -48.0, z, 0, 3, w=2.2, d=4.2)
    D.put('vent_mushroom', 62.5, -46.6, z, 0, 2); D.put('turbine', 69.0, -54.2, z, 0, 2, r=.3); D.put('condenser', 72.6, -54.8, z, 10, 1); D.put('condenser', 74.0, -54.6, z, 0, 0); D.put('hatch', 60.6, -54.6, z, 90, 1); D.put('sat_dish', 75.2, -44.6, z, 20, 1); D.put('tv_aerial', 46.9, -40.2, z, 0, 0)
    K.duct_run(D.c, [(62.6, -41.3, z + 1.0), (67.0, -41.3 - 3.6, z + 1.0)][:1] + [(64.0, -41.3, z + .95), (64.0, -46.4, z + .95), (70.9, -46.4, z + .95)], .8, .55, 305, floor=z)
    K.duct_run(D.c, [(60.8, -35.2, z + .9), (60.8, -38.0, z + .9), (57.0, -38.0, z + .9), (57.0, -40.2, z + .9)], .7, .5, 306, floor=z)
    pipe_rack(b, [(74.2, -42.5, 0), (74.2, -57.6, 0), (48.0, -57.6, 0)], (.09, .07, .045), (GA, RD, GD), z)
    K.pipe_run(D.c, [(59.0, -29.5, z + .2), (59.0, -36.8, z + .2), (48.6, -36.8, z + .2)], .07, 2, 307, floor=z, mat=GD)
    K.cable_run(D.c, [(63.5, -30.0, z + .01), (62.4, -31.5, z + .01), (62.2, -38.4, z + .01), (58.4, -39.0, z + .01)], n=5, seed=308); K.cable_run(D.c, [(60.2, -23.0, z + .01), (58.6, -24.2, z + .01), (57.2, -26.4, z + .01)], n=3, seed=309)
    for k, (x, y) in enumerate(((75.0, -22.6), (75.1, -32.8), (48.0, -42.4), (59.4, -43.8), (66.9, -51.6), (54.0, -52.4), (63.6, -20.0), (74.6, -40.8))): D.put('vent_pipe', x, y, z, 0, k % 3, h=.6 + .15 * (k % 4))
    t = np.linspace(0, 9.4, 60); b.tube(np.c_[68.4 + (.42 - .012 * t) * np.cos(t * 2), -52.9 + (.42 - .012 * t) * np.sin(t * 2), z + .03 + .004 * t], .018, 'metal_green', 6, bend=.01)                     # coiled hose
    D.put('plank_pile', 73.6, -50.9, z, 12, 2); D.put('bucket_junk', 58.4, -43.0, z, 0, 2); D.put('sandbags', 75.2, -36.2, z, 90, 1); D.put('crates', 48.2, -50.0, z, 10, 0); D.put('ac_pad', 69.0, -50.8, z, 0, 0)
    for x, y, a in ((76.6, -24.0, 90), (76.8, -41.5, 90), (60.5, -17.9, 180)): lamp(b, x - .5 * (a == 90), y - .4 * (a == 180), z, a)
    K.debris(D.c, [(47, -59), (76.6, -59), (75.6, -18.2), (47, -18.2)], z + .012, .75, 'r2r', .015, [(48.2, -35, 59.6, -18.4), (64.2, -44, 76, -22.5), (59, -25.5, 68.6, -20), (59.5, -35.5, 62.2, -30.6), (49, -49.8, 52.4, -45)])
    drift(D, 'rear', [(74.9, -19.4, z, 160, .6, .8), (74.7, -25.6, z, 130, .35, 1.3), (70.4, -19.2, z, 90, 1.4, .4), (67.2, -18.8, z, 50, 1.0, .35), (63.4, -27.0, z, 60, .6, .7), (58.6, -22.2, z, 60, .5, .6), (75.6, -42.0, z, 60, .3, .6), (47.4, -38.0, z, 60, .2, 1.4), (58.0, -35.0, z, 50, .6, .6), (69.6, -41.5, z, 60, .5, .8)], .17)
    tufts(D, 'rear', [((75.8, -18.4), (76.5, -40), z, 70, .12), ((47, -18.0), (75.5, -18.0), z, 60, .1), ((46.9, -20), (46.9, -56), z, 50, .08)])


def zone_west(D: Dress) -> None:
    """Street side: deck behind the billboard (z 78.3), upper tier, north-west room, bay."""
    b = D.mb('west')
    for i, y in enumerate((-66.6, -68.4)): D.put('condenser', 23.4, y, Z_MAIN, 5 * i, i)
    D.put('elec_box', 23.7, -71.2, Z_MAIN, 270, 1); D.put('elec_box', 23.7, -72.4, Z_MAIN, 270, 2, h=1.5); D.put('vent_mushroom', 23.4, -75.6, Z_MAIN, 0, 1); D.put('vent_goose', 23.5, -78.8, Z_MAIN, 150, 1); D.put('cable_spool', 23.2, -81.2, Z_MAIN, 30, 0); D.put('plank_pile', 23.3, -63.7, Z_MAIN, 80, 1, l=2.4)
    K.cable_run(D.c, [(23.2, -71.2, Z_MAIN + .02), (22.6, -74, Z_MAIN + .02), (22.5, -82.4, Z_MAIN + .02)], n=6, seed=310); K.cable_run(D.c, [(23.2, -70.6, Z_MAIN + .02), (22.7, -67.8, Z_MAIN + .02), (22.7, -63.2, Z_MAIN + .02)], n=4, seed=311)
    K.debris(D.c, [(19.6, -82.9), (24.2, -82.9), (24.2, -62.9), (19.6, -62.9)], Z_MAIN + .02, 1.1, 'r2w', .01); drift(D, 'west', [(23.6, -77.2, Z_MAIN, 60, .3, .9), (20.2, -70.5, Z_MAIN, 60, .3, 1.8), (21.6, -83.0, Z_MAIN, 30, .8, .15), (22.6, -59.9, Z_UP, 60, .6, .4), (20.1, -52.6, Z_UP, 50, .3, 1.2), (22.4, -28.4, 51.42, 260, .8, 2.6), (22.6, -33.6, 51.42, 120, .7, .8), (28.4, -32.8, Z_NW, 40, .3, .6)], .15)
    for k, (x, y, kind, kw) in enumerate(((22.4, -57.6, 'rtu', dict(w=1.6, d=2.6, h=1.3, fans=1)), (20.6, -55.2, 'vent_mushroom', {}), (22.8, -53.6, 'condenser', {}), (20.4, -59.4, 'vent_goose', {}), (21.6, -51.2, 'hatch', {}))): D.put(kind, x, y, Z_UP, (0, 0, 8, 120, 0)[k], 1, **kw)
    K.pipe_run(D.c, [(23.7, -60.8, Z_UP + .2), (23.7, -50.6, Z_UP + .2)], .06, 2, 312, floor=Z_UP, mat=GD)
    D.put('skylight_pyramid', 27.0, -26.2, Z_NW, 0, 6, w=1.7, h=.95); D.put('vent_pipe', 25.2, -27.9, Z_NW, 0, 1); D.put('condenser', 28.0, -19.2, Z_GRAV, 6, 1); D.put('vent_mushroom', 25.6, -30.2, Z_NW, 0, 2, r=.3); D.put('split_unit', 28.6, -30.6, Z_NW, 96, 1); D.put('whips', 25.2, -18.6, Z_GRAV, 0, 1, n=3, h=3.2); D.put('elec_box', 28.8, -28.2, Z_NW, 270, 2, w=.5, h=.9)
    K.cable_run(D.c, [(28.2, -28.4, Z_NW + .02), (26.2, -28.8, Z_NW + .02), (25.2, -25.5, Z_NW + .02)], n=3, seed=313); K.debris(D.c, [(24.7, -34), (29, -34), (29, -25.4), (24.7, -25.4)], Z_NW + .02, .8, 'r2nw', .02)
    tufts(D, 'west', [((20.2, -31.6), (23.6, -35.4), 51.4, 40, .2), ((20.4, -24.2), (22.4, -21.4), 51.4, 30, .15), ((19.5, -61), (19.5, -50.4), Z_UP, 26, .06)])
    D.put('vent_pipe', 22.0, -30.6, 51.4, 0, 2); D.put('vent_goose', 23.2, -24.0, 51.4, 100, 1); lamp(b, 23.6, -62.9 + .5, Z_MAIN, 0, 2.0)


# ---------------------------------------------------------------- MID
def zone_retail(D: Dress) -> None:
    """MID roof extras: fan-deck pipework, kitchen exhaust, cable trays, skylight gutters, stair-block antennas, strip behind the LED tower."""
    z = ZM; b = D.mb('retail')
    zd = z + 2.62                                                                 # supply arch over the twin fan unit (casing x -45.2..-36, y 29.3..35.9)
    K._pipe(b, [(-45.75, 34.6, z), (-45.75, 34.6, zd + 1.1), (-40.6, 34.6, zd + 1.1), (-40.6, 34.6, zd + .05)], .09, GA, 12); K._valve(b, (-45.75, 34.6, z + 1.2), (0, 0, 1), .09, up=(-1, 0, 0)); [K._flange(b, (x, 34.6, zd + 1.1), (1, 0, 0), .09, GA) for x in (-44, -42)]
    for x in (-43.0, -38.3): b.tube([(x, 34.9, zd), (x, 34.9, zd + .55), (x, 34.1, zd + .55)], .05, GD, 8)
    # kitchen exhaust for the cafe below: hood, riser bank, grease duct along the front of the packaged units
    D.put('exhaust_hood', -41.0, 10.6, z, 180, 11); D.put('stack', -39.4, 9.9, z, 0, 11, n=1, h=2.2, r=.3); D.put('vent_mushroom', -43.2, 8.2, z, 0, 12, r=.3)
    K.duct_run(D.c, [(-41.0, 11.6, z + .75), (-41.9, 11.6, z + .75), (-41.9, 19.6, z + .75), (-42.1, 24.6, z + .75)][:3], .5, .4, 320, floor=z)
    D.put('rtu', -42.6, 41.4, z + .05, 90, 11, w=1.8, d=3.4, h=1.4); D.put('condenser', -38.6, 42.0, z + .05, 5, 0); D.put('condenser', -37.3, 41.9, z + .05, -4, 1); D.put('condenser', -38.5, 40.5, z + .05, 0, 1); D.put('elec_box', -34.6, 41.6, z + .05, 270, 2); D.put('vent_goose', -44.6, 38.6, z + .05, 30, 2)
    K.cable_run(D.c, [(-37.9, 41.2, z + .06), (-36.4, 40.4, z + .06), (-35.0, 41.4, z + .06)], n=5, seed=321); K.cable_run(D.c, [(-47.7, 12.6, z + .05), (-47.7, 39.4, z + .05)], n=4, seed=322, tray=True, spread=.3)
    # skylight bay: cable to the sash motors, gutters with leaf drift, a service ladder across a ridge
    for y in (16.55, 21.55): K._pipe(b, [(-56.2, y + .1, 8.97), (-49.2, y + .1, 8.97)], .035, GD, 8); [b.box((x, y - .18, 8.84), (x + .16, y - .04, 9.02), 'metal_grey', .01) for x in (-54.6, -52.4, -50.2)]
    for y0, zt in ((12.2, 10.6), (17.1, 10.6), (22.1, 10.6)): b.tube([(-56.4, y0 + 3.6, zt + .16), (-48.8, y0 + 3.6, zt + .16)], .02, GA, 6); [b.cyl((x, y0 + 3.6, zt - .02), (x, y0 + 3.6, zt + .16), .014, GA, 6) for x in np.linspace(-56.3, -48.9, 6)]
    # west gravel and stair block
    D.put('vent_mushroom', -54.4, 46.9, z, 0, 11); D.put('pallet', -50.6, 47.6, z, 8, 1, n=3); D.put('rtu', -53.0, 62.6, z, 90, 12, w=1.7, d=3.0, h=1.3); D.put('turbine', -50.3, 55.0, z, 0, 11); D.put('hatch', -54.2, 60.0, z, 0, 11); D.put('gas_bottle', -49.9, 45.6, z, 0, 11); D.put('condenser', -50.4, 64.6, z, 8, 0)
    K.pipe_run(D.c, [(-55.1, 37.0, z + .2), (-55.1, 64.4, z + .2), (-51.2, 64.4, z + .2)], .055, 2, 323, floor=z, mat=GD); K.cable_run(D.c, [(-52.2, 62.2, z + .01), (-50.2, 58.8, z + .01), (-49.8, 52.2, z + .01)], n=4, seed=324)
    D.put('whips', -48.5, 56.4, 12.2, 0, 11); D.put('sat_dish', -47.4, 49.4, 12.2, 40, 11); D.put('sat_dish', -44.9, 48.7, 12.2, 25, 12, r=.6); D.put('vent_pipe', -47.4, 53.4, 12.2, 0, 1); D.put('hatch', -46.4, 55.2, 12.2, 0, 12); K.cable_run(D.c, [(-47.4, 49.8, 12.21), (-46.9, 52.6, 12.21), (-48.2, 55.8, 12.21)], n=4, seed=325)
    # strip behind and beside the LED tower
    for k, (x, y, kind, a, kw) in enumerate(((-22.6, 15.2, 'condenser', 4, {}), (-21.2, 15.1, 'condenser', -5, {}), (-23.9, 13.8, 'vent_mushroom', 0, {}), (-20.0, 34.6, 'rtu', 0, dict(w=1.8, d=3.2, h=1.4)), (-23.4, 38.0, 'vent_goose', 40, {}), (-21.4, 41.6, 'exhaust_hood', 90, {}), (-23.2, 45.2, 'stack', 0, dict(n=2, h=1.8)), (-20.2, 48.6, 'hatch', 0, {}), (-22.0, 52.6, 'turbine', 0, {}))): D.put(kind, x, y, z - .02, a, 10 + k % 3, **kw)
    K.pipe_run(D.c, [(-19.2, 13.6, z + .18), (-19.2, 31.0, z + .18)], .06, 2, 326, floor=z - .02, mat=GD); K.cable_run(D.c, [(-21.8, 15.8, z + .0), (-22.6, 17.4, z + .0), (-20.6, 19.0, z + .0)], n=4, seed=327); K.debris(D.c, [(-25, 13), (-18.6, 13), (-18.6, 53), (-25, 53)], z + .0, .7, 'r2m1', .02, [(-31, 18.5, -18, 31)])
    for x, y, a in ((-47.3, 9.2, 200), (-27.2, 11.4, 160), (-47.4, 43.8, 270), (-19.1, 32.4, 90)): lamp(b, x, y, z, a, 2.6)
    for x in np.arange(-46.8, -26.5, 2.9): b.beam((x, 4.35, 8.3), (x, 5.2, 8.3), .06, .06, GD); b.box((x - .18, 5.0, 8.28), (x + .18, 5.5, 8.4), 'concrete_dirty', .015); b.cyl((x, 4.4, 8.3), (x, 4.4, 8.85), .025, GD, 6)                       # sign stays with ballast
    drift(D, 'mid', [(-47.0, 5.3, z, 80, .5, .5), (-26.6, 6.2, z, 60, .25, 1.0), (-38.0, 5.0, z, 80, 3.0, .25), (-47.2, 41.6, z, 60, .2, 1.8), (-54.2, 55.4, z, 90, .6, 1.6), (-49.9, 49.6, z, 60, .25, 1.4), (-34.6, 45.4, z, 60, .6, .5), (-24.4, 20.0, z, 40, .3, 1.2)], .12)
    tufts(D, 'mid', [((-47.9, 5), (-47.9, 24), z, 50, .08), ((-48, 4.8), (-26.5, 4.8), z, 40, .08), ((-55.2, 37), (-55.2, 65), z, 60, .1), ((-49, 48), (-49, 64), z, 30, .08)])


# ---------------------------------------------------------------- TRIPLE and the building behind it
def zone_triple(D: Dress) -> None:
    z = ZT1; b = D.mb('triple'); zp, zh = z + 2.31, z + 3.10                     # penthouse lid, mechanical-house lid
    K._rail(b, [(21.3, 22.65, zp), (36.5, 22.65, zp)], 1.0, GD, .02, 1.6); K._ladder(b, (20.86, 24.6, z), (20.86, 24.6, zp), (-1, 0, 0), GD, ext=.8); K._ladder(b, (35.38, 12.2, z), (35.38, 12.2, zh), (-1, 0, 0), GD, ext=.8)
    for k in range(3): K._pipe(b, [(33.9, 15.3 + .32 * k, z + 1.7), (34.75, 15.3 + .32 * k, z + 1.7), (34.75, 15.3 + .32 * k, z + 2.4 + .1 * k), (35.62, 15.3 + .32 * k, z + 2.4 + .1 * k)], .09 - .015 * k, (GA, 'kit_insul', GD)[k], 10, insul=k == 1)
    K._pipe(b, [(38.3, 23.4, z + .3), (38.3, 22.0, z + .3), (38.3, 22.0, zh + .25), (38.3, 20.2, zh + .25), (37.0, 20.2, zh + .25), (37.0, 20.2, zh)], .085, GA, 12); K._valve(b, (38.3, 22.0, z + 1.4), (0, 0, 1), .085, up=(0, 1, 0))
    for x, y, kind, kw, a in ((36.8, 12.0, 'vent_mushroom', {}, 0), (38.6, 12.3, 'turbine', {}, 0), (37.2, 17.4, 'hatch', {}, 0), (40.2, 14.6, 'rtu', dict(w=1.5, d=2.6, h=1.1, fans=2), 90)): D.put(kind, x, y, zh, a, 21, **kw)
    for x, y, kind, kw, a in ((27.6, 24.6, 'condenser', {}, 5), (29.0, 24.7, 'condenser', {}, -3), (31.8, 25.2, 'vent_mushroom', {}, 0), (33.6, 24.4, 'skylight_ridge', dict(w=1.3, d=2.2, h=.6), 90), (25.8, 26.2, 'vent_goose', {}, 200)): D.put(kind, x, y, zp, a, 22, **kw)
    for x, y, kind, kw, a in ((17.2, 15.2, 'elec_box', {}, 90), (24.6, 15.6, 'exhaust_hood', {}, 0), (44.6, 24.2, 'condenser', {}, 0), (26.0, 10.6, 'elec_box', dict(w=.5, h=.9), 0), (42.6, 27.0, 'pallet', {}, 6), (29.4, 10.8, 'bucket_junk', {}, 0), (20.0, 25.6, 'vent_mushroom', {}, 0)): D.put(kind, x, y, z, a, 23, **kw)
    K.cable_run(D.c, [(17.5, 15.4, z + .01), (19.8, 16.0, z + .01), (21.6, 13.8, z + .01)], n=5, seed=330); K.cable_run(D.c, [(28.4, 25.0, zp + .01), (30.5, 26.4, zp + .01), (36.0, 26.6, zp + .01)], n=4, seed=331); K.cable_run(D.c, [(36.6, 11.0, zh + .01), (42.4, 11.4, zh + .01)], n=3, seed=332)
    for x in (16.65, 25.6, 33.2, 41.4): b.box((x - .35, 9.6, z), (x + .35, 10.5, z + .12), 'concrete_dirty', .02); K._pipe(b, [(x, 10.2, z + .1), (x, 10.2, z + 1.7), (x, 8.35, z + 2.0)], .05, 'paint_yellow', 8); b.beam((x, 10.0, z + .12), (x, 9.3, z + 1.2), .05, .05, GD)                        # facade davits
    drift(D, 'triple', [(16.8, 11.2, z, 60, .5, .7), (27.0, 20.6, z, 50, .6, .4), (45.0, 18.0, z, 60, .2, 2.0), (34.6, 18.6, z, 40, .2, .9), (19.6, 22.6, z, 50, .4, 1.4)], .12); tufts(D, 'triple', [((16.2, 9.6), (44, 9.6), z, 40, .06), ((45.6, 10), (45.6, 27), z, 30, .06)])
    # building behind
    z = ZT2; D.put('rtu', 16.8, 43.0, z, 0, 24, w=2.0, d=4.0); D.put('rtu', 16.9, 49.4, z, 0, 25, w=2.0, d=4.0); D.put('chiller_bank', 29.2, 38.4, z, 0, 24, w=3.6, d=4.6, h=1.8, n=(2, 3)); D.put('stack', 44.6, 43.8, z, 0, 21, n=3, h=2.6); D.put('skylight_ridge', 29.0, 53.6, z, 0, 21); D.put('whips', 45.6, 33.2, z, 0, 21); D.put('sat_dish', 44.0, 55.0, z, 30, 21); D.put('condenser', 27.4, 33.6, z, 0, 0); D.put('condenser', 28.8, 33.5, z, 7, 1); D.put('bulkhead', 42.4, 55.6, z, 0, 22, w=3.0, d=3.6, mat_wall='brick_tan')
    K.duct_run(D.c, [(20.8, 42.6, z + 1.2), (20.8, 45.8, z + 1.2), (27.4, 45.8, z + 1.2)], .8, .6, 333, floor=z); K.pipe_run(D.c, [(45.4, 37.6, z + .2), (45.4, 53, z + .2)], .08, 3, 334, floor=z); K.debris(D.c, [(31, 43), (46, 43), (46, 59), (31, 59)], z + .01, .5, 'r2t2', .01, [(32.8, 45.8, 40.4, 51.4), (28.5, 42, 32.4, 47)])
    drift(D, 'triple2', [(30.6, 34.4, z, 50, .8, .4), (45.2, 47.0, z, 60, .3, 2.0), (25.4, 34.2, z, 50, 1.4, .4)], .13)


def zone_stains(D: Dress) -> None:
    stains(D, [(40.8, -71.1, 50.5, -64.4, Z_SLAB + .004, 14, .7, 2.6), (64.6, -38.7, 67.3, -30.8, 60.79, 2, .5, 1.2), (67.9, -39.0, 71.8, -30.6, 61.04, 3, .5, 1.6), (72.3, -38.6, 75.8, -30.8, 60.89, 2, .6, 1.4), (64.7, -28.3, 68.3, -24.0, 61.04, 2, .5, 1.2), (69.0, -29.3, 72.6, -22.9, 60.59, 6, .6, 2.4),
               (59.3, -25.2, 64.8, -20.6, 60.19, 6, .6, 2.4), (46.8, -58, 76, -18, Z_REAR + .03, 60, .8, 3.4), (28.9, -69.1, 38.7, -63.8, Z_ST + .03, 10, .5, 2.0), (30.2, -40, 45.6, -18, Z_GRAV + .03, 16, .8, 2.6), (54.2, -84, 57.5, -60.2, 74.51, 10, .6, 2.0), (57.9, -84, 66.7, -72.4, Z_MID + .03, 10, .7, 2.4), (24.6, -34, 29, -25.2, Z_NW + .03, 9, .6, 2.0), (19.5, -61, 24, -50, Z_UP + .03, 8, .6, 2.0)], 'r2')
    stains(D, [(21.3, 22.8, 36.4, 27, ZT1 + 2.35, 12, .6, 2.2), (35.7, 10.7, 43.5, 21.3, ZT1 + 3.13, 12, .6, 2.4), (-45.4, 39.6, -34, 46.6, ZM + .06, 8, .6, 2.0), (-41, 12.8, -31.4, 16.1, 9.79, 8, .5, 1.6), (-41, 16.5, -31.4, 23.6, 9.6, 12, .5, 1.8), (-45, 29.4, -36.2, 35.8, ZM + 2.66, 8, .5, 1.5), (-47, 47.6, -38, 57, 12.2, 10, .6, 2.0)], 'mt')


def zone_backdrop(D: Dress) -> None:
    """Near corner of the tan block west of MID: only its east edge is ever seen."""
    z = 10.26
    drift(D, 'tan', [(-67.4, 34.0, z, 120, .5, 2.4), (-67.2, 46.0, z, 90, .4, 2.6), (-70.5, 30.0, z, 90, 1.6, .5), (-67.2, 62.0, z, 70, .4, 2.6)], .2); tufts(D, 'tan', [((-66.4, 29), (-66.4, 76), z, 90, .1), ((-80, 28.8), (-66.6, 28.8), z, 40, .1)])


def zone_birds(D: Dress) -> None:
    flock(D, [((19.5, -83.6), (19.5, -66.8), 95.11, 22), ((27.4, -84.5), (36.8, -84.5), 87.0, 9), ((39.6, -74.5), (46, -74.5), 87.0, 7), ((28.6, -69.4), (38.8, -69.4), 89.32, 10), ((28.6, -69.0), (28.6, -64), 89.32, 7), ((50.0, -17.15), (75, -17.15), 60.19, 16), ((76.6, -30), (77.2, -56), 60.19, 12), ((46.0, -24), (46.0, -40), 60.19, 6), ((41, -71.2), (50, -71.2), 89.08, 8)],
          [(70.6, -27.0, 60.57, 9, .7), (62.0, -22.6, 60.17, 7, .6), (70.0, -34.4, 61.02, 8, .8), (49.2, -39.0, Z_REAR + .01, 12, .8), (57.0, -54.6, Z_REAR + .01, 8, .6), (21.6, -55.0, Z_UP, 5, .4)], 'r2')
    flock(D, [((-48.38, 8), (-48.38, 42), 9.10, 20), ((-47, 4.2), (-27, 4.2), 9.03, 14), ((-56.2, 40), (-56.2, 64), 9.07, 14), ((-49.2, 47.4), (-38, 47.4), 12.70, 8), ((-56.4, 12.0), (-49, 12.0), 8.98, 0)], [(-31.6, 8.0, ZM + .02, 12, .7), (-51.6, 49.0, ZM, 10, .6), (-35.6, 10.0, 10.0, 0, .4)], 'mid')
    flock(D, [((16, 8.65), (44, 8.65), 66.52, 16), ((14.75, 10), (14.75, 27), 66.52, 8), ((15, 31.95), (45, 31.95), 67.23, 12)], [(28.6, 21.0, ZT1, 8, .5), (40.0, 18.6, ZT1 + 3.11, 7, .6)], 'triple')


def build(pigeons: bool = True) -> None:
    D = Dress(collection('r2_roof'))
    for f in (zone_tank, zone_plant, zone_mid, zone_towers, zone_rear, zone_west, zone_retail, zone_triple, zone_backdrop, zone_stains): f(D)
    if pigeons: zone_birds(D)
    print('[r2_roof] baked tris', D.flush())
