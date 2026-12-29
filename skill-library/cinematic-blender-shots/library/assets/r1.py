"""R1 + P1 + BOX + P2: the hero foreground on the right (art-deco brick block, stucco penthouse, steel box on trestle, neighbour).

build(roof_pipes_on=True)  creates everything in collection('r1').
ROOFS                    {name: dict(poly=[(x,y)..] world CCW, z=floor height, keepout=[(x0,y0,x1,y1) LOCAL boxes])}   (R1 is off by <0.5 m)
X                        4x4 local->world. All numbers below are LOCAL: the real block is turned 1.0 deg against the avenue grid.
Other artists: use  X @ T(x,y,z)  to sit a prop square to this block.

Measured from refs (px.py): terraces T2 z 75, T1 z 84.5, main 95.5; wings step back at y -96.4 / -98.65; cream cornice every 10.55 m."""
from lib.core import *

X = T(30, -110) @ R(1.0) @ T(-30, 110)
BR, LS, TC = 'brick_tan', 'limestone', 'terracotta'
S_END = -175.0                                   # nothing south of y=-141 is ever in frame
Z2, Z1, ZR = 75.0, 84.5, 95.5                    # terrace 2, terrace 1, main roof floors
XP, XB = 22.6, 23.45                             # pier front plane, back plane of the slots (= parapet face)
PIERS = [(-96.8, -99.2), (-102.5, -104.9), (-106.4, -108.2), (-111.7, -114.1), (-116.9, -119.1), (-121.5, -123.6),
         (-125.5, -127.7), (-129.4, -131.6)] + [(-134.1 - 4.6*i, -136.3 - 4.6*i) for i in range(9)]
BAYS = (0, 2, 6, 10)                             # piers whose top carries the balustrade outwards
T2P = [(20.55, -89.95), (18.1, -89.95), (18.1, -96.4), (20.05, -96.4), (20.05, S_END)]
T1P = [(23.45, -92.0), (20.55, -92.0), (20.55, -98.65), (21.3, -98.65), (21.3, S_END)]
TIERS = [73.9, 63.35, 52.8, 42.25, 31.7, 21.15, 10.6]
P1R, P1B = (32.85, -121.1, 44.75, -107.55), (31.55, -123.4, 47.5, -107.0)
P2R = (47.7, -128.5, 57.9, -106.0)
AX, BX = (31.95, -129.0, 46.3, -123.4), (38.2, -133.5, 42.9, -129.0)
S_ROOF = -139.9


def _roof_poly():
    return [(XB+.32, -98.3), (47.6, -98.3), (47.6, -106), (57.9, -106), (57.9, -117), (72, -117), (72, S_ROOF+.3), (XB+.32, S_ROOF+.3)]


def _w(poly): return [tuple((X @ np.array([x, y, 0, 1]))[:2].round(3).tolist()) for x, y in poly]
def _rect(r, i=0): return [(r[0]+i, r[1]+i), (r[2]-i, r[1]+i), (r[2]-i, r[3]-i), (r[0]+i, r[3]-i)]


ROOFS = {
    'R1_main': dict(poly=_w(_roof_poly()), z=ZR, keepout=[P1B, (27.4, -120.4, 31.5, -105.4), AX, BX, P2R, (35.6, -132.6, 38.2, -129.0)]),
    'R1_T1': dict(poly=_w([(21.6, -98.4), (22.55, -98.4), (22.55, S_END), (21.6, S_END)]), z=Z1, keepout=[]),
    'R1_T1_wing': dict(poly=_w([(20.9, -98.4), (22.55, -98.4), (22.55, -96.8), (23.4, -96.8), (23.4, -92.3), (20.9, -92.3)]), z=Z1, keepout=[]),
    'R1_T2': dict(poly=_w([(20.4, -98.7), (21.25, -98.7), (21.25, S_END), (20.4, S_END)]), z=Z2, keepout=[]),
    'R1_T2_wing': dict(poly=_w([(18.4, -96.1), (20.5, -96.1), (20.5, -90.2), (18.4, -90.2)]), z=Z2, keepout=[]),
    'P1': dict(poly=_w(_rect(P1R, .1)), z=112.05, keepout=[]),
    'P1_base': dict(poly=_w(_rect(P1B, .3)), z=100.0, keepout=[P1R, (37.4, -123.0, 45.8, -121.1)]),
    'P2': dict(poly=_w(_rect(P2R, .35)), z=112.1, keepout=[]),
    'ANNEX_A': dict(poly=_w(_rect(AX, .3)), z=98.6, keepout=[]),
    'ANNEX_B': dict(poly=_w(_rect(BX, .25)), z=97.75, keepout=[]),
    'BOX_tray': dict(poly=_w([(28.65, -117.85), (32.35, -117.85), (32.35, -106.35), (28.65, -106.35)]), z=103.2, keepout=[(29.6, -114.4, 32.1, -107.8)]),
}

# ---------------------------------------------------------------- tools


def _seg(p0, p1):
    p0, p1 = np.array(p0, float), np.array(p1, float); L = np.linalg.norm(p1-p0); d = (p1-p0)/L
    return p0, d, L, np.array([d[1], -d[0]])     # outward = right of walking direction (walk CCW round a building)


def mold(b, path, prof, mat, closed=False, piece=None, gap=.008, jit=0., rnd=None):
    """Sweep a CCW (out, z) profile along a 2-D path with mitred corners. piece = stone length (real open joints)."""
    P = [np.array(p, float) for p in path]; n = len(P); E = n if closed else n-1; pr = np.asarray(prof, float); k = len(pr)
    S_ = [_seg(P[e], P[(e+1) % n]) for e in range(E)]
    def mit(e0, e1):
        a, c = S_[e0][3], S_[e1][3]; return (a+c)/max(1+a@c, .15)
    i = np.arange(k); j = (i+1) % k
    for e in range(E):
        p, d, L, r = S_[e]
        m0 = mit((e-1) % E, e) if closed or e > 0 else r; m1 = mit(e, (e+1) % E) if closed or e < E-1 else r
        N = max(1, round(L/piece)) if piece else 1; cut = np.linspace(0, L, N+1)
        if N > 2: cut[1:-1] += (b.r.random(N-1)-.5)*.25*L/N
        for q in range(N):
            s0, s1 = cut[q] + (gap/2 if q else 0), cut[q+1] - (gap/2 if q < N-1 else 0)
            dz, do = (b.r.random(2)-.5)*2*jit
            def ring(s, m): return np.c_[p + d*s + np.outer(pr[:, 0]+do, m), pr[:, 1]+dz]
            V = np.vstack([ring(s0, m0 if q == 0 else r), ring(s1, m1 if q == N-1 else r)]); g = b.r.random() if rnd is None else (rnd + .06*b.r.random()) % 1
            b.add(V, np.stack([i, i+k, j+k, j], 1), mat, None, g)
            if q or (e == 0 and not closed): b.add(V, i[None], mat, None, g)
            if q < N-1 or (e == E-1 and not closed): b.add(V, (i+k)[::-1][None], mat, None, g)


def rp(a, c, z0, z1): return [(a, z0), (c, z0), (c, z1), (a, z1)]      # rectangular profile


def wall(b, p0, p1, z0, z1, mat, cols=(), rows=(), w=1.15, h=1.8, skip=(), rnd=None):
    """Flat wall with punched openings (cols = distances along p0->p1, rows = sill heights). Returns the window matrices."""
    p, d, L, r = _seg(p0, p1); rnd = b.r.random() if rnd is None else rnd; Q = []; out = []
    cols = [c for c in cols if w/2+.05 < c < L-w/2-.05]; rows = [z for z in rows if z0 < z and z+h < z1]
    def quad(u0, u1, a, c):
        if u1-u0 > 1e-6 and c-a > 1e-6: Q.append([[*(p+d*u0), a], [*(p+d*u1), a], [*(p+d*u1), c], [*(p+d*u0), c]])
    z = z0
    for zi in sorted(rows):
        quad(0, L, z, zi); u = 0
        for c in sorted(cols):
            if (round(c, 2), zi) in skip: continue
            quad(u, c-w/2, zi, zi+h); u = c+w/2; out.append(T(*(p+d*c), zi) @ R(math.degrees(math.atan2(d[1], d[0]))))
        quad(u, L, zi, zi+h); z = zi+h
    quad(0, L, z, z1); V = np.array(Q).reshape(-1, 3); b.add(V, np.arange(len(V)).reshape(-1, 4), mat, None, rnd)
    return out


def along(path, pitch, inset=0., off=0.):
    """Evenly spaced stations on a path: (x, y, angle_deg), moved `off` outwards."""
    o = []
    for a, c in zip(path[:-1], path[1:]):
        p, d, L, r = _seg(a, c); n = max(1, int(round((L-2*inset)/pitch)))
        if L-2*inset < .05: continue
        for s in inset + (np.arange(n)+.5)*(L-2*inset)/n: o.append((*(p+d*s+r*off), math.degrees(math.atan2(d[1], d[0]))))
    return o


def balustrade(b, path, z, h, mat, pitch=.42, w=.25, post=.085, off=-.15, closed=False, joint=1.8):
    """Cast balustrade: plinth rail, square balusters, moulded top rail in stone lengths, pedestals on the corners."""
    P = list(path) + ([path[0]] if closed else [])
    mold(b, path, [(off-w/2, z), (off+w/2, z), (off+w/2, z+.07), (off+w/2-.03, z+.1), (off-w/2+.03, z+.1), (off-w/2, z+.07)], mat, closed, joint, .008, .002)
    t = z+h
    mold(b, path, [(off-w/2+.05, t-.15), (off+w/2-.05, t-.15), (off+w/2, t-.09), (off+w/2, t-.03), (off+w/2-.04, t), (off-w/2+.04, t), (off-w/2, t-.03), (off-w/2, t-.09)], mat, closed, joint, .010, .004)
    for x, y, a in along(P, pitch, .17, off):
        if b.r.random() < .012: continue                                       # a few have fallen out
        m = T(x, y, z+.1) @ R(a + b.r.normal(0, 1.2)); k = b.r.random(); q = post/2; H = h-.25
        b.box((-q, -q, 0), (q, q, H), mat, .012, m, k)
        for zc, g in ((.0, .022), (H-.07, .022), (H*.5-.03, .014)): b.box((-q-g, -q-g, zc), (q+g, q+g, zc+.07), mat, .01, m, k)
    n = len(P)
    for i in range(n if not closed else n-1):
        if i in (0, n-1) and not closed: r = _seg(P[0], P[1])[3] if i == 0 else _seg(P[-2], P[-1])[3]
        else:
            a, c = _seg(P[i-1 if i else n-2], P[i])[3], _seg(P[i], P[i+1])[3]; r = (a+c)/max(1+a@c, .15)
        x, y = np.array(P[i]) + r*off; k = b.r.random()
        b.box((x-.17, y-.17, z), (x+.17, y+.17, t), mat, .015, None, k); b.box((x-.21, y-.21, t), (x+.21, y+.21, t+.07), mat, .02, None, k)


def piperail(b, path, z, h=1.05, mat='metal_galv_dirty', pitch=.3, off=0., post=1.5):
    """Welded pipe guard rail with pickets and base flanges."""
    for zz, rr in ((z+h, .028), (z+h*.55, .02), (z+.12, .02)):
        for a, c in zip(path[:-1], path[1:]):
            p, d, L, r = _seg(a, c); q0, q1 = p+r*off, p+d*L+r*off; b.cyl((*q0, zz), (*q1, zz), rr, mat, 8)
    for x, y, a in along(path, post, 0, off) + [(*np.array(p), 0) for p in path]:
        b.cyl((x, y, z), (x, y, z+h), .026, mat, 8); b.cyl((x, y, z), (x, y, z+.02), .07, mat, 8)
    if pitch:
        for x, y, a in along(path, pitch, .05, off): b.cbox((x, y, z+.12+(h-.12)/2), (.045, .018, h-.14), mat, 0, a)


# ---------------------------------------------------------------- windows (built in -Y facing local space: x along wall, +y inward, sill at z=0)


def ac_unit(b, w, z=0., seed=0):
    """Through-window air conditioner: case, louvred sides, rear coil grille, drip bracket."""
    m = 'metal_white' if b.r.random() < .6 else 'metal_galv_dirty'; a = T(0, 0, z) @ R(-2.5, 'x')
    b.box((-.31, -.46, .02), (.31, .12, .42), m, .012, a); k = b.r.random()
    b.box((-.27, -.466, .05), (.27, -.459, .38), 'interior_dark', 0, a, k)
    for i in range(11): b.box((-.28, -.482, .06+i*.029), (.28, -.464, .07+i*.029), m, 0, a, k)
    for s in (-1, 1):
        for i in range(6): b.box((s*.309, -.40, .10+i*.045), (s*.318, -.12, .115+i*.045), 'metal_dark', 0, a, k)
        b.beam((s*.24, .0, -.28), (s*.24, -.40, .0), .03, .03, 'metal_rust'); b.box((s*.24-.015, -.44, -.015), (s*.24+.015, .02, .015), 'metal_rust')
        b.box((s*.31, .11, 0), (s*w/2*.94, .135, .42), 'plastic_white')
    b.tube([(.2, -.4, .02), (.2, -.43, -.1), (.22, -.2, -.5)], .008, 'rubber_black', 5)


def window(w, h, kind, seed):
    """One complete punched window. kind: plain | open | ac | guard | board | half"""
    b = MB(f'win{w}{kind}{seed}'); D = .27; fr = ('metal_white', 'metal_dark', 'metal_green', 'metal_white', 'metal_grey', 'metal_black')[seed % 6]; W = w/2; k = b.r.random()
    for q in ([(-W, 0, 0), (-W, D, 0), (-W, D, h), (-W, 0, h)], [(W, D, 0), (W, 0, 0), (W, 0, h), (W, D, h)], [(-W, 0, h), (-W, D, h), (W, D, h), (W, 0, h)], [(-W, 0, 0), (W, 0, 0), (W, D, 0), (-W, D, 0)]): b.quad(*q, BR, None, k)
    b.add([(-W-.09, -.085, -.115), (W+.09, -.085, -.115), (W+.09, .02, -.115), (-W-.09, .02, -.115), (-W-.09, -.085, -.02), (W+.09, -.085, -.02), (W+.09, D, .03), (-W-.09, D, .03)],
          [(0, 1, 5, 4), (4, 5, 6, 7), (1, 2, 6, 5), (3, 0, 4, 7), (0, 3, 2, 1)], LS)
    n = int((w+.36)/.077); g = b.r.random()                                     # soldier-course lintel, brick by brick
    for i in range(n):
        x = -(w+.36)/2 + (i+.5)*(w+.36)/n; b.box((x-.032, -.016-.004*b.r.random(), h+.0), (x+.032, .02, h+.215), 'brick_red' if seed % 3 else BR, 0, None, (g+.25*b.r.random()) % 1, 'Y')
    b.box((-W-.2, -.03, h+.215), (W+.2, .02, h+.275), BR, 0)
    y0 = .13; f = .055
    for lo, hi in (((-W, y0, .03), (-W+f, y0+.12, h)), ((W-f, y0, .03), (W, y0+.12, h)), ((-W+f, y0, h-f), (W-f, y0+.12, h)), ((-W+f, y0, .03), (W-f, y0+.14, .03+f))): b.box(lo, hi, fr, .006, None, k)
    if kind == 'board':
        b.box((-W+f, y0+.03, .08), (W-f, y0+.05, h-f), 'wood_plank'); b.beam((-W+.1, y0+.02, h*.3), (W-.1, y0+.02, h*.34), .09, .03, 'wood_plank', (0, 1, 0)); return b
    mid = h*.5; up = {'open': .45, 'ac': .44, 'half': .16}.get(kind, 0.)
    def sash(z0, z1, y, mun):
        s = .048; a, c = -W+f, W-f
        for lo, hi in (((a, y, z0), (a+s, y+.04, z1)), ((c-s, y, z0), (c, y+.04, z1)), ((a+s, y, z0), (c-s, y+.04, z0+s*1.2)), ((a+s, y, z1-s), (c-s, y+.04, z1))): b.box(lo, hi, fr, .005, None, k)
        t = b.r.normal(0, .0035, 2); gy = y+.02; b.quad((a+s, gy-t[0], z0+s), (c-s, gy+t[0], z0+s), (c-s, gy+t[0]+t[1], z1-s), (a+s, gy-t[0]+t[1], z1-s), 'glass_window')
        if mun:
            for x in np.linspace(a+s, c-s, mun+2)[1:-1]: b.box((x-.012, y+.004, z0+s), (x+.012, y+.032, z1-s), fr, 0, None, k)
            if mun > 1: b.box((a+s, y+.006, (z0+z1)/2-.012), (c-s, y+.03, (z0+z1)/2+.012), fr, 0, None, k)
    mun = (0, 1, 0, 2, 0, 1)[seed % 6]; sash(mid-.02, h-f, y0+.015, mun); sash(.08+up, mid+.02+up, y0+.06, mun)
    if up:
        b.quad((-W, D-.005, .0), (W, D-.005, 0), (W, D-.005, up+.1), (-W, D-.005, up+.1), 'interior_dark')
    if kind == 'ac': ac_unit(b, w, .08)
    if kind == 'guard':
        for x in np.linspace(-W+.06, W-.06, 8): b.cyl((x, -.03, .04), (x, -.03, h*.62), .009, 'metal_black', 6)
        for z in (.12, h*.33, h*.6): b.box((-W-.03, -.045, z), (W+.03, -.02, z+.03), 'metal_black')
    return b


KINDS = ['plain']*6 + ['open', 'half', 'half', 'ac', 'ac', 'ac', 'guard', 'board']
PROB = np.array([.11]*6 + [.04, .04, .04, .06, .06, .055, .03, .015]); PROB = PROB/PROB.sum()


def put_windows(name, mats, w, h, coll):
    if not len(mats): return
    ms = [window(w, h, k, i).mesh(f'{name}_{i}') for i, k in enumerate(KINDS)]
    wh = rng(name+'w').choice(len(ms), len(mats), p=PROB); return instances(name, ms, mats, coll, wh)


# ---------------------------------------------------------------- steelwork shared by P1 / P2


def door(b, x, y, z, w=.95, h=2.1, mat='metal_grey'):
    """Steel door in a -Y facing wall."""
    k = b.r.random()
    for lo, hi in (((-w/2-.07, -.03, 0), (-w/2, .06, h+.07)), ((w/2, -.03, 0), (w/2+.07, .06, h+.07)), ((-w/2, -.03, h), (w/2, .06, h+.07))): b.box(lo, hi, 'metal_dark', .006, T(x, y, z), k)
    b.box((-w/2, -.012, .02), (w/2, .03, h), mat, .004, T(x, y, z)); b.box((-w/2+.1, -.022, .12), (w/2-.1, -.011, .62), 'metal_galv_dirty', .003, T(x, y, z))
    b.box((-w/2-.15, -.16, -.08), (w/2+.15, .02, .02), 'concrete_dirty', .015, T(x, y, z)); b.cyl((x+w/2-.1, y-.07, z+1.0), (x+w/2-.1, y-.01, z+1.0), .025, 'metal_alu', 8)
    b.box((-w/2-.2, -.34, h+.22), (w/2+.2, .02, h+.27), 'metal_rust', .01, T(x, y, z) @ R(8, 'x')); b.cyl((x+w/2+.3, y-.16, z+h+.02), (x+w/2+.3, y-.02, z+h+.1), .06, 'metal_black', 10, .03)


def platform(b, x0, x1, yw, dep, z, hole=None, sides='xyX', mat='metal_rust_dark', brace=True):
    """Fire-escape balcony hung on a -Y facing wall at y=yw: bar grating, channel frame, knee braces, picket rail."""
    y0 = yw-dep; k = b.r.random()
    for y in (y0+.03, yw-.05): b.ibeam((x0, y, z-.07), (x1, y, z-.07), .06, .13, mat, .012)
    for x in np.linspace(x0+.03, x1-.03, max(2, int(round((x1-x0)/1.35))+1)):
        b.beam((x, y0, z-.06), (x, yw, z-.06), .05, .09, mat)
        if brace: b.angle((x, yw-.01, z-1.15), (x, y0+.12, z-.12), .06, mat); b.box((x-.08, yw-.02, z-1.3), (x+.08, yw+.01, z-1.0), mat)
    for y in np.arange(y0+.07, yw-.04, .078):
        parts = [(x0, x1)] if not hole or not hole[2] < y < hole[3] else [(x0, hole[0]), (hole[1], x1)]
        for a, c in parts: b.box((a, y-.021, z-.03+b.r.normal(0, .002)), (c, y+.021, z-.004), mat, 0, None, (k+.12*b.r.random()) % 1)
    for x in np.arange(x0+.2, x1, .45): b.box((x-.01, y0, z-.004), (x+.01, yw, z+.002), mat, 0, None, k)
    path = {'x': [(x0+.03, yw), (x0+.03, y0+.03)], 'y': [(x0+.03, y0+.03), (x1-.03, y0+.03)], 'X': [(x1-.03, y0+.03), (x1-.03, yw)]}
    for s in sides:
        p = path[s]; q0, q1 = np.array(p[0]), np.array(p[1]); L = np.linalg.norm(q1-q0); a = math.degrees(math.atan2(*(q1-q0)[::-1]))
        for zz, t in ((1.08, .045), (.58, .03), (.09, .03)): b.beam((*q0, z+zz), (*q1, z+zz), t, t*.6, mat)
        for s_ in np.linspace(0, 1, max(2, int(round(L/1.35))+1)): b.beam((*(q0+(q1-q0)*s_), z-.05), (*(q0+(q1-q0)*s_), z+1.1), .045, .045, mat)
        n = int(L/.14)
        for s_ in (np.arange(n)+.5)/n: b.cbox((*(q0+(q1-q0)*s_), z+.58), (.014, .014, 1.0), mat, 0, a+b.r.normal(0, 4), k)


def stair(b, x0, z0, x1, z1, y, w=.72, mat='metal_rust_dark'):
    """Open-tread steel stair, upper landing (x0,z0) to lower (x1,z1), centred on y."""
    n = max(3, int(round(abs(z0-z1)/.215))); k = b.r.random(); s = np.sign(x1-x0)
    for sy in (-w/2, w/2):
        b.beam((x0, y+sy, z0-.05), (x1, y+sy, z1), .035, .2, mat, (0, 0, 1)); b.cyl((x0, y+sy, z0+.88), (x1, y+sy, z1+.92), .02, mat, 8); b.cyl((x0, y+sy, z0+.45), (x1, y+sy, z1+.47), .013, mat, 6)
        for t in np.linspace(.03, .97, 6): xx = x0+(x1-x0)*t; zz = z0+(z1-z0)*t; b.beam((xx, y+sy, zz-.1), (xx, y+sy, zz+.92), .03, .03, mat)
    for i in range(1, n):
        t = i/n; xx = x0+(x1-x0)*t; zz = z0+(z1-z0)*t
        for q in (-.085, 0, .085): b.box((xx+q-.033, y-w/2, zz-.012), (xx+q+.033, y+w/2, zz+.012), mat, 0, None, k)


def downpipe(b, x, y, z0, z1, n, r=.06, mat='metal_galv_dirty', head=True):
    """Rain leader standing off a wall; n = outward 2-D normal."""
    n = np.array(n, float); c = np.array([x, y]) + n*(r+.05); b.cyl((*c, z0), (*c, z1), r, mat, 12)
    for z in np.arange(z0+.8, z1, 2.6): b.cyl((*c, z), (*c, z+.07), r+.015, mat, 12); b.beam((*c, z+.035), (x, y, z+.035), .05, .04, 'metal_rust')
    if head: h = r*2.4; b.box((c[0]-h, c[1]-h, z1-.05), (c[0]+h, c[1]+h, z1+.3), mat, .015)


# ---------------------------------------------------------------- R1


def _slots():
    """(centre, width) of the gaps between piers."""
    return [((a[1]+c[0])/2, a[1]-c[0]) for a, c in zip(PIERS[:-1], PIERS[1:])]


def _main_path():
    p = [(47.6, -98.0), (34.5, -98.0), (34.5, -96.8), (29.9, -96.8), (29.9, -98.0), (27.2, -98.0), (27.2, -96.8), (XP+.08, -96.8)]
    for i in BAYS:
        y0, y1 = PIERS[i]
        if i: p += [(XB, y0), (XP+.08, y0)]
        p += [(XP+.08, y1), (XB, y1)]
    return p + [(XB, S_ROOF), (72, S_ROOF)]


def pier(b, y1, y0, i):
    """Projecting brick pier between T1 and the main parapet: plinth, recessed panel, string courses, corbelled head, stone cap."""
    k = b.r.random(); x0, x1 = XP, XB; t = ZR-.36; e = .36; d = .045
    b.box((x0+d, y0, Z1), (x1+.02, y1, t), BR, 0, None, k, 'XzZ')
    for a, c in ((y0, y0+e), (y1-e, y1)): b.box((x0, a, Z1), (x0+d, c, t), BR, 0, None, k, 'XzZ')
    b.box((x0, y0+e, Z1), (x0+d, y1-e, Z1+1.1), BR, 0, None, k, 'XyYz'); b.box((x0, y0+e, t-1.25), (x0+d, y1-e, t), BR, 0, None, k, 'XyYZ')
    w = [(x1, y1), (x0, y1), (x0, y0), (x1, y0)]
    mold(b, w, [(-.01, Z1), (.05, Z1), (.05, Z1+.42), (.0, Z1+.5), (-.01, Z1+.5)], 'brick_brown')
    for z in (88.05, 91.55): mold(b, w, rp(-.01, .016, z, z+.215), 'brick_brown', rnd=k); mold(b, w, rp(-.01, .03, z+.215, z+.275), TC, piece=.6)
    for j in range(4): mold(b, w, rp(-.01, .018*(j+1), t-.30+j*.075, t-.30+(j+1)*.075), BR, rnd=k)
    z = t-1.02                                                                   # terracotta frieze with square bosses
    mold(b, w, [(-.01, z), (.03, z), (.045, z+.04), (.045, z+.30), (.03, z+.34), (-.01, z+.34)], TC, piece=.55)
    for yy in np.arange(y0+.3, y1-.2, .42): b.box((x0-.075, yy-.09, z+.08), (x0-.04, yy+.09, z+.26), TC, .012, None, None, 'X')
    n = 2 if y1-y0 < 2 else 3                                                    # cap stones + worn paver skin
    for a in range(n):
        ya = y0-.09+(y1-y0+.18)*a/n; yb = y0-.09+(y1-y0+.18)*(a+1)/n; b.box((x0-.1, ya+.004, t), (x1, yb-.004, t+.17+b.r.random()*.008), LS, .02)
    b.box(((XP+.08) if i in BAYS else XB, y0, t), (XB+.1, y1, ZR-.1), BR, 0, None, k, 'XzZ')      # closes the joint under the parapet curb
    if i not in BAYS:
        ny = int((y1-y0)/.27)
        for a in range(2):
            for q in range(ny):
                if b.r.random() < .06: continue
                yy = y0+.02+(q+.5)*(y1-y0-.04)/ny; b.cbox((x0+.16+a*.3, yy, t+.185), (.275, (y1-y0)/ny-.02, .06+.012*b.r.random()), 'concrete_dirty', .008, b.r.normal(0, .8))
    if b.r.random() < .5: b.cyl((x0+.04, (y0+y1)/2, 90.2), (x0-.03, (y0+y1)/2, 90.2), .17, 'metal_rust_dark', 8); b.cyl((x0-.03, (y0+y1)/2, 90.2), (x0-.07, (y0+y1)/2, 90.2), .05, 'metal_rust_dark', 6)


def slot(b, y1, y0, i):
    """Dark recess between two piers: back wall with windows and terracotta spandrels."""
    L = y1-y0; c = L/2; narrow = L < 1.6; rows = [85.5, 88.95, 92.4]
    W = wall(b, (XB, y1), (XB, y0), Z1, ZR-.1, BR, () if narrow else (c,), rows, 1.3, 1.95)
    if narrow: return []
    for z in (Z1+.2, 87.75, 91.2):
        if z < 85: continue
        b.box((XB-.05, y0+c-.72, z), (XB+.01, y0+c+.72, z+.9), TC, .012, None, None, 'X')
        for q in range(4): b.box((XB-.085, y0+c-.6+q*.31, z+.1), (XB-.045, y0+c-.6+q*.31+.25, z+.8), TC, .014, None, None, 'X')
    mold(b, [(XB, y1), (XB, y0)], rp(-.01, .05, ZR-.5, ZR-.3), TC, piece=.6)
    b.box((XP+.05, y0, Z1), (XB, y1, Z1+.14), 'brick_brown')
    return W


def body(b, coll):
    """Brick massing, terraces, cornices and balustrades of R1. Returns window matrices."""
    wa, wb = [], []; cent = sorted([c for c, l in _slots() if l > 1.6] + [(a+c)/2 for a, c in PIERS[1:]], reverse=True)
    # --- upper block
    mp = _main_path()
    for a, c in zip(mp[:7], mp[1:8]): wall(b, a, c, Z2-3, ZR-.1, BR)
    b.box((XB, S_END, 0), (72, S_END+.3, ZR-.1), BR); wall(b, (72, S_END), (72, -117), 60, ZR, 'brick_brown')
    wall(b, (72, -117), (57.9, -117), 0, ZR, 'brick_brown'); wall(b, (47.6, -106), (47.6, -98), 60, ZR, 'brick_brown')
    for i, (y1, y0) in enumerate(PIERS): pier(b, y1, y0, i)
    for i, (p, q) in enumerate(zip(PIERS[:-1], PIERS[1:])): wb += slot(b, p[1], q[0], i)
    b.prism(_roof_poly(), ZR-.3, ZR, 'roof_silver', True, False, False)
    b.prism([(XB, S_END), (72, S_END), (72, S_ROOF), (XB, S_ROOF)], ZR-.3, ZR, 'roof_silver', True, False, False)
    b.prism([(22.6, -98.4), (27.4, -98.4), (27.4, -96.8), (22.6, -96.8)], ZR-.3, ZR-.001, 'roof_silver', True, False, False); b.prism([(29.7, -98.4), (34.7, -98.4), (34.7, -96.8), (29.7, -96.8)], ZR-.3, ZR-.001, 'roof_silver', True, False, False)
    for i in BAYS: b.prism([(XP+.3, PIERS[i][1]-.02), (XB+.4, PIERS[i][1]-.02), (XB+.4, PIERS[i][0]+.02), (XP+.3, PIERS[i][0]+.02)], ZR-.1, ZR+.2, 'concrete_dirty', True, False, False)
    mold(b, mp, rp(-.32, 0, ZR-.1, ZR+.34), BR); mold(b, mp, [(-.36, ZR+.34), (.05, ZR+.34), (.05, ZR+.40), (-.36, ZR+.43)], TC, piece=1.2, jit=.003)
    mold(b, mp, [(-.50, ZR), (-.32, ZR), (-.32, ZR+.26), (-.345, ZR+.26), (-.36, ZR+.10)], 'roof_tar')                     # cant strip flashing
    mold(b, mp, rp(-.36, -.34, ZR+.2, ZR+.27), 'metal_galv_dirty', piece=2.4, gap=.003, jit=.004)
    ep = [(72, S_ROOF), (72, -117), (57.9, -117)]; mold(b, ep, rp(-.3, 0, ZR-.1, ZR+.9), 'brick_brown'); mold(b, ep, [(-.36, ZR+.9), (.06, ZR+.9), (.06, ZR+.97), (-.36, ZR+1.0)], LS, piece=1.4, jit=.003)
    mold(b, ep, [(-.45, ZR), (-.3, ZR), (-.3, ZR+.35), (-.33, ZR+.35)], 'roof_tar')
    k = 8; balustrade(b, mp[:k], ZR+.42, .74, TC, .6); balustrade(b, mp[k-1:], ZR+.42, .74, TC)
    # --- terrace 1
    t1 = T1P
    for a, c in zip(t1[:-1], t1[1:]):
        L = abs(a[1]-c[1]) + abs(a[0]-c[0]); west = a[0] == c[0]
        cols = () if not west else ((1.75, 4.95) if L < 10 else [a[1]-y for y in cent])
        wa += wall(b, a, c, Z2-.2, Z1, BR, cols, [75.95, 79.1, 82.0], skip=())
    b.prism([(20.8, -92.2), (20.8, -98.9), (21.5, -98.9), (21.5, S_END), (XB, S_END), (XB, -92.2)], Z1-.3, Z1, 'roof_membrane_grey', True, False, False)
    mold(b, t1, [(-.02, Z1-.42), (.10, Z1-.42), (.14, Z1-.34), (.28, Z1-.26), (.34, Z1-.16), (.34, Z1-.05), (-.02, Z1+.0)], LS, piece=1.35, jit=.003)
    for x, y, a in along(t1, .40, .12, .10): b.cbox((x, y, Z1-.40), (.16, .24, .17), LS, .012, a)
    mold(b, t1, rp(-.32, 0, Z1-.05, Z1+.26), BR); balustrade(b, t1[:2], Z1+.26, .84, LS, .6); balustrade(b, t1[1:], Z1+.26, .84, LS)
    mold(b, t1, [(-.45, Z1), (-.32, Z1), (-.32, Z1+.2), (-.35, Z1+.2)], 'roof_tar')
    # --- terrace 2 and the cliff down to the street
    t2 = T2P; rows = []
    for t in TIERS[:-1]: rows += [t-9.5, t-6.0, t-2.5]
    for a, c in zip(t2[:-1], t2[1:]):
        L = abs(a[1]-c[1]) + abs(a[0]-c[0]); west = a[0] == c[0]
        wa += wall(b, a, c, 6, Z2+.02, BR, () if not west else ((1.8, 4.9) if L < 10 else [a[1]-y for y in cent]), rows); wall(b, a, c, 0, 6, LS)
    b.prism([(18.3, -90.1), (18.3, -96.6), (20.2, -96.6), (20.2, S_END), (21.35, S_END), (21.35, -98.7), (20.6, -98.7), (20.6, -90.1)], Z2-.3, Z2, 'roof_tar', True, False, False)
    for q, z in enumerate(TIERS):
        o = .31 if q < 5 else .4
        mold(b, t2, [(-.02, z), (.09, z), (.12, z+.07), (o-.05, z+.16), (o, z+.2), (o, z+.36), (o-.03, z+.39), (-.02, z+.44)], LS, piece=1.4, jit=.004)
        if q < 5:
            for x, y, a in along(t2, .42, .12, .08): b.cbox((x, y, z-.06), (.11, .17, .16), BR, 0, a)
            mold(b, t2, rp(-.01, .02, z-.34, z-.13), 'brick_brown')
        for f in (1, 2):
            if z-3.517*f > 25: mold(b, t2, rp(-.01, .028, z+.02-3.517*f, z+.12-3.517*f), TC, piece=.9)
    mold(b, t2, rp(-.3, 0, Z2-.7, Z2+.28), BR); mold(b, t2, [(-.36, Z2+.28), (.06, Z2+.28), (.06, Z2+.34), (-.36, Z2+.37)], LS, piece=1.2, jit=.003)
    mold(b, t2, [(-.42, Z2), (-.3, Z2), (-.3, Z2+.2), (-.33, Z2+.2)], 'roof_tar'); piperail(b, t2, Z2+.36, .78, 'metal_galv_dirty', .24, -.15)
    # --- shaded south returns of the wings: leader, conduits, bricked-up window, tie plates
    for (xa, xb, y, z0, z1) in ((18.1, 20.05, -96.4, 24, 73.5), (20.55, 21.3, -98.65, 75, 84)):
        downpipe(b, xb-.2, y, z0, z1, (0, -1), .07); b.tube([(xb-.55, y-.03, z0), (xb-.55, y-.03, z1-1.2), (xb-.75, y-.03, z1-1.0), (xb-.75, y-.03, z1)], .018, 'metal_galv', 6)
    for z in (70.2, 66.7, 59.6, 49.0, 38.5):
        b.box((18.62, -96.412, z), (19.32, -96.38, z+1.35), 'brick_grey', 0); b.box((18.55, -96.47, z-.09), (19.39, -96.38, z), LS, .01); b.box((18.55, -96.43, z+1.35), (19.39, -96.38, z+1.55), LS, .01)
    return wa, wb


def wall_clutter(b, coll):
    """Leaders, cables, vents, dishes and junk on the street walls and narrow terraces."""
    r = rng('r1clutter')
    for y in (-101.7, -114.2, -121.42, -131.5): downpipe(b, 21.3, y, Z2, Z1-.5, (-1, 0), .055)
    for y in (-99.4, -114.2, -125.58): downpipe(b, 20.05, y, 24, 73.6, (-1, 0), .06, head=False)
    for y, dy in ((-105.0, 1.1), (-116.65, .2), (-123.55, .1)): b.tube([(21.27, y, Z2), (21.27, y, 78.5), (21.27, y-dy, 78.7), (21.27, y-dy, Z1-.5)], .014, 'rubber_black', 6)
    for i in range(26):                                                           # wall vents
        y = -98.5-r.random()*34; z = r.choice([75.6, 78.6, 81.7])+r.random()*.2; b.box((21.2, y-.14, z-.1), (21.31, y+.14, z+.14), 'metal_galv_dirty', .01)
        for q in range(4): b.box((21.18, y-.12, z-.08+q*.05), (21.2, y+.12, z-.06+q*.05), 'metal_dark')
    for y, z, x in ((-103.2, 85.0, 21.2), (-117.6, 85.0, 21.2), (-92.9, 85.0, 20.5), (-107.2, 75.4, 19.95)):   # satellite dishes on the rails
        b.cyl((x, y, z-.35), (x, y, z+.55), .02, 'metal_galv', 8); [b.beam((x-.03, y, z+q), (x+.16, y, z+q), .05, .03, 'metal_galv') for q in (-.28, -.05)]; m = T(x-.05, y, z+.6) @ R(205) @ R(52, 'y')
        for q in range(3): b.cyl((m @ [0, 0, .035*q*q, 1])[:3], (m @ [0, 0, .035*(q+1)**2, 1])[:3], .06+.1*q, 'metal_white', 16, .06+.1*(q+1), False)
        b.beam((m @ [0, .25, .25, 1])[:3], (m @ [0, 0, .42, 1])[:3], .02, .02, 'metal_grey'); b.cbox((m @ [0, 0, .42, 1])[:3], (.07, .07, .1), 'metal_dark', .01)
    for x0, x1, y0, y1, z in ((21.75, 22.35, -135, -99.6, Z1), (21.1, 23.2, -96.5, -92.6, Z1), (20.45, 21.1, -126, -99.3, Z2), (18.6, 20.2, -95.6, -90.6, Z2)):
        heaps = y0 + r.random(max(2, int((y1-y0)/6)))*(y1-y0)
        for i in range(int(40+abs(y1-y0)*(6 if z == Z1 else 2.5))):                                     # rubble washed against the wall, in heaps
            x = x1-abs(r.normal(0, .22))*(x1-x0); y = np.clip(heaps[r.integers(len(heaps))]+r.normal(0, .7), y0, y1) if r.random() < .75 else y0+r.random()*(y1-y0); q = r.random() if i % 5 == 0 else r.random()*.8
            if q < .62: f = .35+.65*r.random(); b.cbox((x, y, z+.03), (.2*f, .095, .06), ('brick_brown', BR, 'concrete_dirty', 'brick_grey')[r.integers(4)], 0, r.random()*180)
            elif q < .8: s = .06+.12*r.random(); b.cbox((x, y, z+s*.3), (s, s*1.3, s*.6), 'concrete_dirty', s*.12, r.random()*90)
            elif q < .9: b.cbox((x, y, z+.02), (.12, .9+r.random()*.8, .03), 'wood_plank', 0, r.normal(0, 14))
            else: b.cyl((x, y, z), (x, y, z+.32), .12, ('plastic_white', 'metal_rust', 'metal_galv')[r.integers(3)], 12, .145)
        for y in np.arange(y1-.8, y0, -9.0): b.cyl((x0+.1, y, z), (x0+.1, y, z+.03), .13, 'metal_rust_dark', 12); b.ring((x0+.1, y, z), .19, .13, .012, 'roof_tar', 14)


def roof_pipes(b):
    """Sprinkler / gas run behind the west parapet with the U-loop to the trestle (in the reference at x 24.4..27.8)."""
    z = ZR+.30; m = 'metal_white'
    for x, r_, mt, y0 in ((24.42, .055, 'metal_black', -113.0), (24.72, .07, m, -113.9)):
        b.tube([(x, -137.5, z), (x, y0, z)], r_, mt, 12)
        for y in np.arange(-136, y0, 2.4): b.cbox((x, y, ZR+.1), (.35, .13, .2), 'wood_plank', .01); b.ring((x, y-.02, z), r_+.02, r_, .04, 'metal_rust', 12, R(90, 'x'))
    b.tube([(24.72, -113.9, z), (24.72, -112.15, z), (27.75, -112.1, z), (27.75, -112.1, ZR+1.5)], .07, m, 12, .18); b.tube([(24.72, -113.9, z), (27.9, -113.85, z)], .06, 'metal_galv_dirty', 12)
    b.tube([(24.42, -113.0, z), (24.42, -112.75, z), (24.42, -112.75, ZR)], .055, 'metal_black', 12, .12)
    for x, y in ((26.0, -112.12), (26.6, -113.87), (24.72, -116.6), (24.72, -120.3), (24.72, -124.6), (24.42, -119.2), (24.42, -123.4)):     # gate valves
        b.cbox((x, y, z), (.2, .2, .2), 'metal_black', .03); b.cyl((x, y, z+.08), (x, y, z+.36), .022, 'metal_rust', 8); b.ring((x, y, z+.34), .12, .095, .02, 'paint_red' if x > 25 else 'metal_black', 16); b.cbox((x, y, z+.35), (.2, .02, .015), 'metal_black')


# ---------------------------------------------------------------- P1


def penthouse(b):
    x0, y0, x1, y1 = P1R; Z0, ZF = 100.0, 112.05; M = 'stucco_white_dirty'; c = _rect(P1R); r = rng('p1')
    for a, d in zip(c, c[1:]+c[:1]): wall(b, a, d, ZR, ZF, 'stucco_grey' if a[1] == d[1] == y0 else M)
    b.prism(c, ZF-.3, ZF, 'roof_gravel', True, False, False)
    # cornice: bed mould, projecting slab, scroll brackets, balustrade
    mold(b, c, [(-.02, ZF-.62), (.05, ZF-.62), (.08, ZF-.52), (.08, ZF-.44), (-.02, ZF-.44)], M, True, 2.4, .004)
    mold(b, c, [(-.02, ZF-.20), (.30, ZF-.20), (.36, ZF-.14), (.38, ZF-.02), (.36, ZF), (-.02, ZF+.03)], M, True, 1.7, .006, .003)
    br = MB('brk'); pr = np.array([(0, -.44), (.10, -.44), (.15, -.36), (.27, -.30), (.31, -.2), (0, -.2)]); n = len(pr); i = np.arange(n); j = (i+1) % n
    V = np.vstack([np.c_[np.full(n, -.07), -pr[:, 0], pr[:, 1]], np.c_[np.full(n, .07), -pr[:, 0], pr[:, 1]]]); br.add(V, np.stack([i, j, j+n, i+n], 1)[:, ::-1], M); br.add(V, i[None], M); br.add(V, (i+n)[::-1][None], M)
    st = along(c+[c[0]], .43, .08); b.stamp(br, [T(x, y, ZF) @ R(a) for x, y, a in st])
    cc = [(x0-.34, y0-.34), (x1+.34, y0-.34), (x1+.34, y1+.34), (x0-.34, y1+.34)]
    mold(b, cc, rp(-.2, -.02, ZF+.02, ZF+.10), M, True, 2.2)
    for x, y, a in along(cc+[cc[0]], .43, .12, -.11): b.cbox((x, y, ZF+.46), (.11, .12, .74), M, .012, a+r.normal(0, .8))
    mold(b, cc, [(-.24, ZF+.82), (.02, ZF+.82), (.05, ZF+.87), (.05, ZF+.95), (.01, ZF+.99), (-.23, ZF+.99), (-.27, ZF+.95), (-.27, ZF+.87)], LS, True, 1.9, .010, .004)
    for x, y in cc: b.cbox((x+np.sign(38-x)*.11, y+np.sign(-114-y)*.11, ZF+.52), (.3, .3, 1.02), M, .02)
    # stucco control joints, patches, plinth
    for z in (104.0, 108.0): mold(b, c, rp(-.01, .012, z, z+.05), M, True, 3.1, .02, .003)
    mold(b, c, [(-.01, Z0), (.07, Z0), (.07, Z0+.35), (0, Z0+.45), (-.01, Z0+.45)], 'roof_tar', True)
    for k in range(34):                                                          # feathered repair patches: irregular polygons 6 mm proud
        s = .25+r.random()*.9; a = np.sort(r.random(9))*2*np.pi; q = np.c_[np.cos(a)*s*(.6+.5*r.random(9)), np.sin(a)*s*(.8+.7*r.random(9))]; z = 101+r.random()*9.5; t = .006+.004*r.random(); mt = ('stucco_grey', M, 'stucco_cream', 'concrete_clean')[r.integers(4)]
        f = r.integers(2); u = (-121+r.random()*13) if f == 0 else 33.4+r.random()*3.4
        P = [(x0-t, u-a_, z+b_) for a_, b_ in q] if f == 0 else [(u+a_, y0-t, z+b_) for a_, b_ in q]; b.add(P, np.arange(9), mt)
    # west face: conduits by the north corner, vents, ladder rungs
    for y, rr, mt in ((-107.85, .07, 'metal_dark'), (-108.12, .05, 'metal_rust'), (-108.42, .035, 'metal_galv_dirty')):
        b.tube([(x0-.1, y, Z0+.3), (x0-.1, y, ZF-.75), (x0-.45, y, ZF-.45), (x0-.45, y, ZF+.5), (x0+.4, y, ZF+1.15)], rr, mt, 10, .12)
        for z in np.arange(101.2, 111, 1.7): b.cbox((x0-.05, y, z), (.12, rr*2+.08, .05), 'metal_rust')
    b.tube([(x0-.05, -108.6, 105.2), (x0-.05, -113.4, 105.2), (x0-.05, -113.7, 104.9), (x0-.05, -113.7, Z0+.4)], .022, 'metal_galv', 8)
    for y, z in ((-111.2, 109.4), (-118.6, 110.1), (-116.2, 102.6)):
        b.box((x0-.05, y-.3, z-.22), (x0+.02, y+.3, z+.22), 'metal_galv_dirty', .01)
        for q in range(6): b.box((x0-.075, y-.26, z-.18+q*.06), (x0-.045, y+.26, z-.15+q*.06), 'metal_dark')
    # south face: pair of risers, square vents, fire escape, doors
    for x, rr in ((33.95, .13), (34.35, .10)):
        b.cyl((x, y0-rr-.06, Z0), (x, y0-rr-.06, 110.6), rr, 'metal_dark', 14)
        for z in np.arange(101, 110.6, 1.9): b.cyl((x, y0-rr-.06, z), (x, y0-rr-.06, z+.09), rr+.025, 'metal_rust', 14); b.box((x-.05, y0-.1, z), (x+.05, y0+.01, z+.09), 'metal_rust')
        b.tube([(x, y0-rr-.06, 110.55), (x, y0-rr-.06, 110.85), (x, y0+.1, 110.95)], rr, 'metal_dark', 14, .2)
    for x in (33.45, 34.0, 34.9):
        b.box((x-.2, y0-.07, 111.0), (x+.2, y0+.01, 111.38), 'metal_black', .01)
    y = y0; platform(b, 37.35, 45.5, y, 1.65, 110.05, (39.3, 41.4, y-1.5, y-.72)); platform(b, 37.7, 45.65, y, 1.65, 104.75, (38.3, 40.4, y-.8, y-.05)); platform(b, 37.5, 45.6, y, 1.65, 100.2, brace=False)
    stair(b, 39.4, 110.05, 43.3, 104.75, y-1.15); stair(b, 38.4, 104.75, 42.2, 100.2, y-.45)
    for x, z in ((43.9, 104.8), (43.6, 100.25), (38.4, 100.25)): door(b, x, y, z, mat=('metal_grey', 'metal_rust', 'metal_green')[int(z) % 3])
    for x, z in ((37.0, 106.2), (41.2, 106.1), (36.4, 102.0), (40.9, 101.4), (36.2, 109.0)):       # steel sash windows
        b.box((x-.62, y0-.04, z-.02), (x+.62, y0+.02, z+1.42), 'metal_rust_dark'); b.quad((x-.55, y0-.047, z+.05), (x+.55, y0-.047, z+.05), (x+.55, y0-.047, z+1.35), (x-.55, y0-.047, z+1.35), 'glass_window')
        for q in (-.2, .2): b.box((x+q-.015, y0-.065, z+.05), (x+q+.015, y0-.04, z+1.35), 'metal_rust_dark')
        for q in (.45, .9): b.box((x-.55, y0-.065, z+q-.015), (x+.55, y0-.04, z+q+.015), 'metal_rust_dark')
        b.box((x-.72, y0-.13, z-.1), (x+.72, y0+.02, z-.02), 'concrete_dirty', .012)
    b.box((35.2, y0-.35, 103.2), (35.9, y0, 104.3), 'metal_galv_dirty', .02); b.tube([(35.55, y0-.18, 104.3), (35.55, y0-.18, 111.2)], .03, 'metal_galv', 8); b.tube([(35.4, y0-.18, 103.2), (35.4, y0-.18, Z0)], .03, 'metal_galv', 8)
    # base step: brick skirt, metal edge, flat roof
    bc = _rect(P1B); B = 'brick_brown'
    wall(b, bc[0], bc[1], ZR, Z0+.05, B); wall(b, bc[3], bc[0], ZR, Z0+.05, BR); wall(b, bc[1], bc[2], ZR, Z0+.05, B); wall(b, bc[2], bc[3], ZR, Z0+.05, B)
    b.prism(_rect(P1B, .1), Z0-.2, Z0, 'roof_membrane_grey', True, False, False)
    mold(b, bc, rp(-.3, 0, Z0-.1, Z0+.22), B, True); mold(b, bc, [(-.36, Z0+.22), (.07, Z0+.22), (.09, Z0+.14), (.10, Z0+.14), (.10, Z0+.3), (-.36, Z0+.33)], 'metal_alu', True, 2.4, .004, .004)
    mold(b, bc, [(-.46, Z0), (-.3, Z0), (-.3, Z0+.2), (-.33, Z0+.2)], 'roof_tar', True)
    for z in (96.9, 98.5): mold(b, bc, rp(-.01, .015, z, z+.2), 'brick_red', True)
    for yy in (-109.3, -114.2, -119.5): downpipe(b, x0-1.3, yy, ZR+.1, Z0-.2, (-1, 0), .05)
    door(b, 34.2, P1B[1], 98.72, .8, 1.1, 'metal_green')        # crawl hatch


def annexes(b):
    """Brick bulkheads south of P1 with their own flat roofs."""
    for rct, zt, zf, mt, rm in ((AX, 99.1, 98.6, 'brick_brown', 'roof_tar'), (BX, 98.3, 97.75, 'brick_grey', 'roof_tar')):
        c = _rect(rct)
        for a, d in zip(c, c[1:]+c[:1]): wall(b, a, d, ZR-.05, zt-.05, BR if a[0] == d[0] and a[0] < 35 else mt)
        b.prism(_rect(rct, .1), zf-.2, zf, rm, True, False, False); mold(b, c, rp(-.25, 0, zf-.1, zt-.04), mt, True)
        mold(b, c, [(-.3, zt-.04), (.05, zt-.04), (.06, zt+.02), (.02, zt+.05), (-.27, zt+.06), (-.31, zt+.02)], LS if mt == 'brick_grey' else 'metal_galv_dirty', True, 1.6, .008, .004)
        mold(b, c, [(-.4, zf), (-.25, zf), (-.25, zf+.2), (-.28, zf+.2)], 'roof_tar', True); mold(b, c, [(-.01, ZR), (.06, ZR), (.06, ZR+.25), (-.01, ZR+.3)], 'roof_tar', True)
        for z in np.arange(96.6, zt-.5, 1.05): mold(b, c, rp(-.01, .014, z, z+.07), 'brick_red', True)
    b.box((35.65, -132.4, ZR), (38.2, -129.0, 97.0), 'stucco_grey', 0); b.box((35.5, -132.55, 97.0), (38.2, -129.0, 97.1), 'roof_tar', .02)
    door(b, 34.1, AX[1], ZR+.08, mat='metal_rust'); door(b, 40.5, BX[1], ZR+.08, mat='metal_grey', w=1.05)
    for x in (36.3, 44.2):
        b.box((x-.5, AX[1]-.05, 97.0), (x+.5, AX[1]+.01, 97.8), 'metal_galv_dirty', .01)
        for q in range(9): b.box((x-.45, AX[1]-.085, 97.05+q*.08), (x+.45, AX[1]-.04, 97.08+q*.08), 'metal_dark', 0, None)
    for y in (-124.6, -127.9): downpipe(b, AX[0], y, ZR+.1, 98.6, (-1, 0), .045)
    b.tube([(32.6, AX[1]-.06, ZR+.2), (32.6, AX[1]-.06, 98.3), (33.2, AX[1]-.06, 98.45), (37.9, AX[1]-.06, 98.45)], .03, 'metal_galv', 8); b.box((32.35, AX[1]-.22, 96.7), (32.85, AX[1], 97.4), 'metal_grey', .015)


# ---------------------------------------------------------------- BOX on its trestle


def steel_box(b):
    x0, x1, y0, y1, zb, zt, zf = 28.5, 32.5, -118.0, -106.2, 100.5, 105.0, 103.2; M = 'metal_white'; r = rng('box'); t = .1
    c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for a, d in zip(c, c[1:]+c[:1]):                                             # sheet panels with open seams, cover strips and rivets
        p, u, L, n = _seg(a, d); N = int(round(L/1.35)); ang = math.degrees(math.atan2(u[1], u[0]))
        for i in range(N):
            s0, s1 = L*i/N, L*(i+1)/N; m = T(*(p), 0) @ R(ang)
            b.box((s0+.004, r.random()*.006, zb), (s1-.004, t, zt-.02), M, .006, m)
            if i:
                b.box((s0-.035, -.014, zb+.02), (s0+.035, .004, zt-.06), M, .004, m)
                for z in np.arange(zb+.15, zt-.1, .22): b.box((s0-.01, -.022, z-.01), (s0+.01, -.012, z+.01), 'metal_rust', 0, m)
        b.box((0, -.018, 102.9), (L, .004, 102.97), M, .004, T(*p, 0) @ R(ang))
    b.box((x0+.05, y0+.05, zb-.02), (x1-.05, y1-.05, zb+.02), 'metal_rust'); b.box((x0+t, y0+t, zf-.06), (x1-t, y1-t, zf), 'metal_galv_dirty')
    mold(b, c, [(-.16, zt-.02), (.03, zt-.02), (.03, zt-.1), (.045, zt-.1), (.045, zt+.025), (-.16, zt+.025)], M, True, 2.9, .004, .003)
    mold(b, c, [(-.02, zb-.16), (.07, zb-.16), (.07, zb-.145), (.0, zb-.145), (.0, zb+.02), (.07, zb+.02), (.07, zb+.035), (-.02, zb+.035)], 'metal_rust', True)
    for i in range(1, 9): y = y0+(y1-y0)*i/9; b.box((x0+t, y-.03, zf), (x0+t+.07, y+.03, zt-.05), M); b.box((x1-t-.07, y-.03, zf), (x1-t, y+.03, zt-.05), M)
    # south access hatch, plate, stiffeners
    b.box((29.4, y0-.03, 101.0), (30.5, y0+.01, 102.3), M, .01); [b.box((29.36, y0-.05, z), (29.46, y0, z+.14), 'metal_dark', .005) for z in (101.15, 102.0)]; b.box((30.36, y0-.07, 101.6), (30.42, y0-.02, 101.75), 'metal_alu', .004)
    b.box((31.3, y0-.022, 101.6), (31.9, y0, 101.9), 'paint_yellow', .003); b.box((30.95, y0-.03, 103.3), (31.9, y0, 104.0), 'metal_galv_dirty', .008); [b.box((31.0, y0-.05, 103.36+q*.075), (31.85, y0-.02, 103.39+q*.075), 'metal_dark') for q in range(8)]
    # inner duct unit on skids
    ux0, ux1, uy0, uy1, uz, ut = 29.9, 31.95, -114.2, -108.0, zf+.14, 105.2
    for x in (30.15, 31.7): b.box((x-.06, uy0-.1, zf), (x+.06, uy1+.1, uz), 'metal_rust', .01)
    for i in range(4):
        a, d = uy0+(uy1-uy0)*i/4, uy0+(uy1-uy0)*(i+1)/4; b.box((ux0, a+.006, uz), (ux1, d-.006, ut-.04), 'metal_galv_dirty', .012, None, None)
        b.box((ux0-.02, d-.03, uz), (ux1+.02, d+.03, ut-.02), 'metal_galv_dirty', .006) if i < 3 else None
        b.box((ux0-.03, a+.2, uz+.2), (ux0+.01, d-.2, ut-.35), 'metal_dark'); [b.box((ux0-.06, a+.2, uz+.22+q*.1), (ux0-.02, d-.2, uz+.26+q*.1), 'metal_galv_dirty') for q in range(14)]
        b.box((ux0-.03, a-.0, ut-.04), (ux1+.03, d, ut), 'metal_galv', .01)
    b.box((ux0+.25, uy0-.035, uz+.25), (ux1-.3, uy0+.01, ut-.4), 'metal_galv', .01); b.box((ux0+.35, uy0-.07, uz+.7), (ux0+.4, uy0-.03, uz+.85), 'metal_dark')
    b.box((30.3, uy1, uz+.2), (31.5, -106.9, ut-.35), 'metal_galv_dirty', .015); b.box((30.2, -107.15, uz+.1), (31.6, -107.05, ut-.25), 'metal_galv', .006); b.box((30.35, -106.95, zf), (31.45, -106.4, ut-.5), 'metal_galv', .015)
    for x, rr, mt in ((28.85, .06, 'metal_rust'), (29.05, .045, 'metal_galv'), (29.25, .05, 'metal_rust_dark')):
        b.tube([(x, -107.0, zf+.25), (x, -115.8-x*.02, zf+.25), (x+.3, -116.4, zf+.25), (x+.3, -116.4, zf-.05)], rr, mt, 10, .18)
        for y in np.arange(-115, -107, 1.6): b.box((x-.09, y-.03, zf), (x+.09, y+.03, zf+.2), 'metal_rust')
    for k in range(8): y = -108.5-k*.76; b.tube([(29.25, y, zf+.25), (29.25, y, zf+.6+.3*r.random()), (29.9, y, zf+.6+.5*r.random())], .03, 'metal_galv', 7); b.cbox((29.25, y, zf+.3), (.16, .16, .16), ('metal_rust', 'paint_red', 'metal_dark')[k % 3], .02)
    for k in range(46): s = .04+.1*r.random(); b.cbox((28.7+3.5*r.random(), -117.8+3.4*r.random(), zf+s*.25), (s*1.6, s, s*.5), ('concrete_dirty', 'metal_rust', 'wood_plank', 'metal_galv')[r.integers(4)], 0, r.random()*180)
    b.tube([(32.0, -114.6, zf+.6), (32.0, -116.5, zf+.6), (32.0, -116.9, zf+.3), (32.0, -116.9, zf-.1)], .09, 'metal_galv_dirty', 12)


def trestle(b):
    """Dense rusted lattice between the roof and the box: raked on the street side, double-laced, with later add-on struts."""
    M, D = 'metal_rust', 'metal_rust_dark'; r = rng('trestle'); z = [ZR+.12, 97.15, 98.75, 100.28]; N = 7
    ys = np.linspace(0, 1, N); B0, B1 = np.array([27.6, -120.1]), np.array([31.2, -105.7]); T0, T1_ = np.array([28.75, -117.8]), np.array([31.35, -106.4])
    def nd(i, j, k):
        t = (z[k]-z[0])/(z[-1]-z[0]); f = i/2; y = ys[j]
        return np.array([(B0[0]+(B1[0]-B0[0])*f)*(1-t)+(T0[0]+(T1_[0]-T0[0])*f)*t, (B0[1]+(B1[1]-B0[1])*y)*(1-t)+(T0[1]+(T1_[1]-T0[1])*y)*t, z[k]])
    lace = lambda p, q, w, m: b.angle(p, q, w, m, .012)
    for j in range(N):
        for i in range(3):
            p = nd(i, j, 0); b.cbox((p[0], p[1], ZR+.05), (.42, .42, .12), 'concrete_dirty', .02, r.normal(0, 3)); b.cbox((p[0], p[1], ZR+.115), (.26, .26, .02), D)
            b.ibeam(p, nd(i, j, 3), .15, .15, (M, D)[(i+j) % 2], .016, (0, 1, 0))
            for k in range(1, 4):
                if i < 2: b.angle(nd(i, j, k), nd(i+1, j, k), .09, M, .014)
                if j < N-1: b.angle(nd(i, j, k), nd(i, j+1, k), .09, D, .014)
            for k in range(3):
                for kk in (k+1,):
                    b.cbox(nd(i, j, kk), (.03, .26, .26), D, 0, 0)                   # gusset
                    if j < N-1: lace(nd(i, j, k), nd(i, j+1, kk), .065, M); lace(nd(i, j+1, k), nd(i, j, kk), .065, D)
                    if i < 2: lace(nd(i, j, k), nd(i+1, j, kk), .06, (M, D)[k % 2]); lace(nd(i+1, j, k), nd(i, j, kk), .06, M)
    for j in range(N-1):                                                          # secondary K-lacing on the street face
        for k in range(3):
            a = (nd(0, j, k)+nd(0, j+1, k))/2; c = (nd(0, j, k+1)+nd(0, j+1, k+1))/2
            for q in (nd(0, j, k+1), nd(0, j+1, k+1)): lace(a, (q+c)/2, .045, (M, D)[r.integers(2)])
            lace(a, c, .045, D)
    for _ in range(34):                                                           # random retrofit struts, rods, pipes
        a = nd(r.integers(3), r.integers(N), r.integers(3)); c = nd(r.integers(3), min(N-1, r.integers(N)), r.integers(1, 4)); 
        if np.linalg.norm(a-c) < 4.2: b.cyl(a, c, .02+.025*r.random(), (M, D, 'metal_dark')[r.integers(3)], 7)
    for x in (28.9, 30.1, 31.3): b.ibeam((x, -118.1, 100.4-.02), (x, -106.1, 100.4-.02), .14, .2, D, .016)
    for j in np.linspace(-117.8, -106.4, 10): b.ibeam((28.45, j, 100.22), (32.45, j, 100.22), .1, .14, M, .012)
    # outriggers: long rakers that tie down south and west in the reference
    for p, q in (((27.6, -120.1, ZR+.1), (28.8, -117.6, 100.1)), ((29.4, -121.2, ZR+.1), (29.8, -117.9, 100.1)), ((31.1, -121.0, ZR+.1), (30.6, -117.9, 100.1)), ((27.6, -120.1, ZR+.12), (31.1, -121.0, ZR+.12)), ((27.6, -120.1, ZR+.2), (30.6, -117.9, 99.4)), ((31.1, -121.0, ZR+.2), (28.8, -117.6, 99.2))): b.angle(p, q, .09, D, .014)
    for q in (0, .42): b.beam((27.95, -110.2-q, ZR), (28.42, -110.2-q, 101.8), .05, .03, D)
    for k in range(21): t = (k+.5)/21; b.cyl((27.95+.47*t, -110.2, ZR+6.3*t), (27.95+.47*t, -110.62, ZR+6.3*t), .012, D, 6)
    for k in range(40): b.cbox((27.4+3.4*r.random(), -121+15*r.random(), ZR+.02), (.05+.3*r.random(), .04+.1*r.random(), .04), (M, 'concrete_dirty', 'wood_plank')[r.integers(3)], 0, r.random()*180)


# ---------------------------------------------------------------- P2


def neighbour(b, b2=None):
    x0, y0, x1, y1 = P2R; ZF, ZT = 112.1, 112.95; W = 'stucco_white_dirty'; B = 'brick_brown'; r = rng('p2'); c = _rect(P2R)
    rows = [z for z in np.arange(96.6, 111, 3.45)]; wins = wall(b, c[0], c[1], ZR, ZT-.05, B, (3.6, 6.2, 8.8), rows)
    wall(b, c[1], c[2], 70, ZT-.05, B); wall(b, c[2], c[3], 60, ZT-.05, B); wall(b, c[3], c[0], 105.6, ZT-.05, W)
    lo = [(x0, y1), (x0-.18, y1), (x0-.18, y0), (x0, y0)]; wall(b, lo[1], lo[2], ZR, 105.5, 'stucco_grey'); wall(b, lo[2], lo[3], ZR, 105.5, 'stucco_grey')
    mold(b, lo[1:3], [(-.19, 105.5), (.04, 105.5), (.04, 105.56), (-.19, 105.68)], 'metal_galv_dirty', piece=2.2, jit=.004)
    b.prism(_rect(P2R, .1), ZF-.2, ZF, 'roof_silver', True, False, False)
    mold(b, c, rp(-.3, 0, ZF-.1, ZT-.04), W, True); mold(b, c, [(-.36, ZT-.04), (.05, ZT-.04), (.06, ZT+.03), (.02, ZT+.06), (-.33, ZT+.07), (-.37, ZT+.02)], LS, True, 1.5, .009, .004)
    mold(b, c, [(-.45, ZF), (-.3, ZF), (-.3, ZF+.3), (-.33, ZF+.3)], 'roof_tar', True)
    for z in np.arange(98.7, 111.5, 3.45): mold(b, [c[0], c[1], c[2]], rp(-.01, .03, z, z+.12), LS, piece=1.4)
    b.box((x0-.02, y0-.06, ZT-1.2), (x0+.9, y0+.02, ZT-.04), LS, .015); b.box((x0-.06, y0-.02, ZT-1.2), (x0+.02, y0+.55, ZT-.04), LS, .015)       # quoin
    for k in range(40):                                                          # side-wall scars, patches, vents
        s = .3+r.random()*1.3; a = np.sort(r.random(10))*2*np.pi; q = np.c_[np.cos(a)*s*(.6+.5*r.random(10)), np.sin(a)*s*(.7+.6*r.random(10))]; t = .006+.005*r.random(); z = 106.8+r.random()*5
        b.add([(x0-t, -108-r.random()*0-19*((k*.618) % 1)-a_, min(z+b_, ZT-.1)) for a_, b_ in q], np.arange(10), ('stucco_grey', W, 'stucco_cream', 'concrete_clean')[r.integers(4)])
    for y, z in ((-109.5, 109.5), (-115.4, 110.6), (-122.7, 108.6)): b.box((x0-.06, y-.25, z-.2), (x0+.01, y+.25, z+.2), 'metal_galv_dirty', .01); [b.box((x0-.08, y-.22, z-.16+q*.06), (x0-.05, y+.22, z-.13+q*.06), 'metal_dark') for q in range(5)]
    for y in (-112.6, -119.0): b.tube([(x0-.05, y, 112.7), (x0-.05, y, 106.1), (x0-.25, y-.1, 105.8), (x0-.25, y-.1, ZR)], .03, 'metal_galv_dirty', 8)
    b.tube([(x0-.05, -127.6, 112.2), (x0-.05, -107, 111.4)], .016, 'rubber_black', 6)
    px, py = 48.35, y0-.36; b.tube([(px, y0+.1, 112.2), (px, py, 112.3), (px, py, 111.6), (px, py, ZR)], .25, 'metal_dark', 18, .3)   # kitchen exhaust riser
    for z in np.arange(96.4, 111.8, 1.25): b.cyl((px, py, z), (px, py, z+.07), .275, 'metal_rust_dark', 18); b.box((px-.04, py, z), (px+.04, y0+.02, z+.07), 'metal_rust')
    for z, sx, ex in ((111.0, 51.2, 54.8), (107.0, 55.6, 52.0), (103.0, 51.2, 54.8), (99.0, 55.6, 52.0)):
        platform(b, 50.3, 57.0, y0, 1.7, z, (min(sx, ex)-.1, min(sx, ex)+1.9, y0-.95, y0-.1) if sx < ex else (max(sx, ex)-1.9, max(sx, ex)+.1, y0-.95, y0-.1)); stair(b, sx, z, ex, z-4+(0 if z > 99.5 else .5), y0-.5)
    return wins


def build(roof_pipes_on: bool = True) -> None:
    """Build everything into collection('r1')."""
    c = collection('r1'); parts = {}
    def run(name, fn, *a):
        b = MB('r1_'+name); out = fn(b, *a); parts[name] = b; return out
    wa, wb = run('body', body, c); run('clutter', wall_clutter, c); run('p1', penthouse); run('annex', annexes); run('box', steel_box); run('trestle', trestle); wc = run('p2', neighbour)
    if roof_pipes_on: run('pipes', roof_pipes)
    for n, b in parts.items(): b.obj('r1_'+n, c)
    put_windows('r1_winA', wa, 1.15, 1.8, c); put_windows('r1_winB', wb, 1.3, 1.95, c); put_windows('r1_winC', wc, 1.15, 1.8, c)
    for o in c.objects: o.matrix_world = Matrix(X.tolist())
    print('[r1] tris', {n: b.ntris for n, b in parts.items()}, 'windows', len(wa)+len(wb)+len(wc))
