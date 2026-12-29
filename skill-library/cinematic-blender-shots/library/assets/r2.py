"""R2: mid-right block, its street canopy, the big street billboard and the grey neighbour behind it.

build()      creates everything in collection('r2').
ROOFS        {name: dict(poly=[(x,y)..] CCW world, z=floor height, keepout=[(x0,y0,x1,y1)..])}   clear surfaces for the roof artist
ANCHORS      {name: (x, y, z, note)}                        where the reference shows big props (tank, fans, cooling towers)

TRUE DEPTH: corners were triangulated between t=4.0 and t=6.5 (ray gap < .3 m) and confirmed by a 7-view plane sweep. The block is NOT flat at
z 85: the steel/plant part is at z 78..89 (y -85..-61) and the rear roof is at z 57..60 and runs north to y=-17. The z=85 plan only looks right at t=4."""
from typing import Optional, Sequence
from lib.core import *

BR, BR2, LS, RU, RD, GA, GD, DK = 'brick_tan', 'brick_brown', 'limestone', 'metal_rust', 'metal_rust_dark', 'metal_galv', 'metal_galv_dirty', 'metal_dark'
Z_MAIN, Z_PIT, Z_RIM, Z_ST, Z_REAR, Z_GRAV, Z_MID = 78.3, 76.0, 84.6, 88.9, 59.3, 57.5, 72.8
FX, FY = (27.0, 28.5, 30.2, 33.9, 35.6, 37.4), (-84.5, -74.5)          # truss bay 1: beam lines, south / north edge
FX2 = (39.0, 40.4, 42.0, 44.2, 46.3, 48.6, 50.4, 52.2)
BB = dict(x=19.35, y0=-84.4, y1=-65.8, z0=85.0, z1=95.0)
CAN = [(13.7, -60.5), (16.2, -60.5), (17.9, -41.3), (18.5, -14.0), (18.5, -7.9), (17.9, -7.9), (13.2, -11.5)]


def rect(x0: float, y0: float, x1: float, y1: float) -> list: return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


BAY = [(19.4, -32.1), (22.4, -35.9), (24.2, -35.9), (24.2, -20.7), (22.1, -20.7), (19.8, -23.5)]
ROOFS = {
    'main_west': dict(poly=rect(19.4, -83.0, 24.3, -62.8), z=Z_MAIN, keepout=[(19.3, -84.4, 24.2, -65.2)]),
    'pit_floor': dict(poly=rect(24.9, -85.0, 53.6, -71.6), z=Z_PIT, keepout=[]),
    'rim_west': dict(poly=rect(24.6, -69.8, 28.3, -61.8), z=Z_RIM, keepout=[(24.5, -69.8, 28.4, -62.6)]),
    'plant_room': dict(poly=rect(28.8, -69.2, 38.7, -63.7), z=Z_ST, keepout=[]),
    'fan_slab': dict(poly=rect(40.8, -71.0, 50.4, -64.4), z=89.0, keepout=[]),
    'mid_well': dict(poly=rect(57.9, -84.0, 66.7, -60.8), z=Z_MID, keepout=[]),
    'mid_west': dict(poly=rect(54.1, -84.0, 57.6, -60.0), z=74.5, keepout=[]),
    'rear': dict(poly=rect(46.6, -58.0, 76.0, -17.4), z=Z_REAR, keepout=[(64.1, -44.1, 76.2, -30.4), (64.3, -29.7, 73.2, -22.5), (59.0, -25.6, 67.6, -20.2)]),
    'gravel': dict(poly=rect(30.0, -60.5, 45.9, -17.4), z=Z_GRAV, keepout=[]),
    'nw_room': dict(poly=rect(24.4, -34.4, 29.3, -25.0), z=62.6, keepout=[]),
    'bay': dict(poly=BAY, z=51.4, keepout=[(23.2, -39.7, 28.3, -29.5)]),
    'low_nw': dict(poly=rect(19.5, -34.0, 30, -14.8), z=43.9, keepout=[(19.3, -36, 30, -17)]),
    'upper_tier': dict(poly=rect(19.1, -61.6, 24.2, -49.8), z=62.4, keepout=[]),
    'neighbour': dict(poly=rect(77.4, -37.1, 85.6, -17.4), z=58.6, keepout=[]),
}
ANCHORS = {
    'tank_steel': (36.5, -77.1, 88.2, 'r 2.6; sits on the steel platform already built here (top z 88.2); roof apex at z 95.7'),
    'fan_A': (43.1, -67.6, 89.0, 'r 1.45 big axial fan on the slab'), 'fan_B': (48.0, -67.6, 89.0, 'same'),
    'six_fans': (61.1, -68.1, Z_MID, 'bank 3 x 2, hubs x 58.2/61.1/64.0, y -69.7/-66.5, top z 77'),
    'plant_pyramid': (35.3, -67.6, Z_ST, 'skylight pyramid, apex z 91.5'), 'plant_boxes': (31.5, -66.0, Z_ST, '5 white RTU boxes'),
    'cooling_A': (38.5, -24.5, Z_GRAV, 'deck z ~64, cage to 66.7'), 'cooling_B': (39.0, -31.5, Z_GRAV, 'same'), 'cooling_C': (51.0, -31.0, Z_REAR, '3 cells in Y, deck z ~65, cage 67.4'),
    'stacks_3': (56.5, -20.0, Z_REAR, 'three flues, top z 66.7'), 'nw_pyramid': (26.8, -26.2, 62.6, 'small skylight pyramid'),
}


# ================================================================ helpers
def _seg(p0, p1):
    p0, p1 = np.array(p0, float), np.array(p1, float); L = np.linalg.norm(p1 - p0); d = (p1 - p0) / L
    return p0, d, L, np.array([d[1], -d[0]])                          # outward = right hand of a CCW walk


def sweep(b: MB, path: Sequence, prof: Sequence, mat_: str, closed: bool = False, piece: Optional[float] = None, gap: float = .007, jit: float = 0.) -> None:
    """Mitred sweep of a CCW (out, z) profile along a plan path; piece = stone length with real open joints."""
    P = [np.array(p, float) for p in path]; n = len(P); E = n if closed else n - 1; pr = np.asarray(prof, float); k = len(pr)
    G = [_seg(P[e], P[(e + 1) % n]) for e in range(E)]; i = np.arange(k); j = (i + 1) % k
    def mit(a, c): return (G[a][3] + G[c][3]) / max(1 + G[a][3] @ G[c][3], .2)
    for e in range(E):
        p, d, L, r = G[e]; m0 = mit((e - 1) % E, e) if closed or e else r; m1 = mit(e, (e + 1) % E) if closed or e < E - 1 else r
        N = max(1, round(L / piece)) if piece else 1; cut = np.linspace(0, L, N + 1)
        if N > 2: cut[1:-1] += (b.r.random(N - 1) - .5) * .12 * L / N
        for q in range(N):
            s0, s1 = cut[q] + (gap / 2 if q else 0), cut[q + 1] - (gap / 2 if q < N - 1 else 0); dz, do = (b.r.random(2) - .5) * 2 * jit
            ring = lambda s, m: np.c_[p + d * s + np.outer(pr[:, 0] + do, m), pr[:, 1] + dz]
            V = np.vstack([ring(s0, m0 if q == 0 else r), ring(s1, m1 if q == N - 1 else r)]); g = b.r.random()
            b.add(V, np.stack([i, i + k, j + k, j], 1), mat_, None, g)
            if q or (e == 0 and not closed): b.add(V, i[None], mat_, None, g)
            if q < N - 1 or (e == E - 1 and not closed): b.add(V, (i + k)[::-1][None], mat_, None, g)


def rp(a, c, z0, z1): return [(a, z0), (c, z0), (c, z1), (a, z1)]


def parapet(b: MB, P: Sequence, z: float, h: float, w: float = .3, wall: str = BR, cap: str = LS, closed: bool = False, over: float = .05, t: float = .1, piece: float = 1.15) -> None:
    """Upstand wall on path P (outer face line, CCW), jointed coping with drip edge, flashing strip, cant and scuppers on the roof side."""
    sweep(b, P, rp(-w, 0, z, z + h), wall, closed); c = z + h
    sweep(b, P, [(-w - over, c), (over, c), (over, c + t * .72), (over - .02, c + t), (-w - over + .02, c + t), (-w - over, c + t * .72)], cap, closed, piece, jit=.004)
    sweep(b, P, [(-w - .10, z), (-w, z), (-w, z + min(.24, h * .6)), (-w - .012, z + min(.24, h * .6)), (-w - .02, z + .09)], 'roof_membrane_grey', closed, 3.1, .004, .003)
    n = len(P)
    for e in range(n if closed else n - 1):
        p, d, L, r = _seg(P[e], P[(e + 1) % n])
        for s in np.arange(3.0 + 2 * b.r.random(), L - 1.2, 7.5):
            q = p + d * s; m = np.eye(4); m[:2, 0], m[:2, 1], m[:3, 3] = d, -r, (*q, z)
            b.box((-.14, -.015, .02), (.14, w + .02, .16), 'interior_dark', 0, m); b.box((-.17, -.05, .0), (.17, -.005, .02), GD, 0, m); b.box((-.17, -.03, .0), (-.14, -.004, .2), GD, 0, m); b.box((.14, -.03, .0), (.17, -.004, .2), GD, 0, m)


def rail(b: MB, pts: Sequence, h: float = 1.05, mat_: str = GD, dp: float = 1.5, r: float = .022, bars: int = 2) -> None:
    for a, c in zip(pts[:-1], pts[1:]):
        a, c = np.array(a, float), np.array(c, float); n = max(1, round(np.linalg.norm(c - a) / dp))
        for k in range(1, bars + 1): b.cyl(a + [0, 0, h * k / bars], c + [0, 0, h * k / bars], r, mat_, 8, caps=False)
        for t in np.linspace(0, 1, n + 1): q = a + (c - a) * t; b.cyl(q, q + [0, 0, h], r, mat_, 8); b.cyl(q, q + [0, 0, .015], .06, mat_, 8)


def lattice(b: MB, p0, p1, down, n: int, w: float, mat_: str, chord: float = .12, flip: int = 0) -> None:
    """Flat lattice girder: two chords p0->p1 and p0+down->p1+down, n panels of posts and alternating diagonals, gussets at the nodes."""
    p0, p1, dn = (np.array(k, float) for k in (p0, p1, down)); rr = b.r.random()
    for o in (0 * dn, dn): b.beam(p0 + o, p1 + o, chord, chord, mat_, rnd=rr)
    for k in range(n + 1):
        a = p0 + (p1 - p0) * k / n; b.beam(a, a + dn, w, w, mat_)
        if k < n:
            c = p0 + (p1 - p0) * (k + 1) / n; b.beam(*((a, c + dn) if (k + flip) % 2 else (a + dn, c)), w * .85, w * .85, mat_)


def ladder(b: MB, p0, p1, side=(1, 0, 0), mat_: str = RD, w: float = .42) -> None:
    p0, p1, s = (np.array(k, float) for k in (p0, p1, side)); L = np.linalg.norm(p1 - p0)
    for k in (-w / 2, w / 2): b.beam(p0 + s * k, p1 + s * k, .05, .02, mat_)
    for t in np.arange(.2, L, .3): q = p0 + (p1 - p0) * t / L; b.cyl(q - s * w / 2, q + s * w / 2, .011, mat_, 6, caps=False)


def grating(b: MB, x0: float, y0: float, x1: float, y1: float, z: float, mat_: str = GD, pitch: float = .11) -> None:
    """Open bar grating, long bars along Y."""
    for x in np.arange(x0, x1 + .001, pitch): b.box((x - .004, y0, z - .035), (x + .004, y1, z), mat_, skip='yY')
    for y in np.arange(y0, y1 + .001, pitch * 2): b.box((x0, y - .006, z - .016), (x1, y + .006, z + .002), mat_, skip='xX')


def facade(b: MB, W: list, p0, p1, z0: float, z1: float, mat_: str, bay: float = 2.3, fl: float = 3.35, w: float = 1.1, h: float = 1.8, first: float = 1.0, margin: float = .55,
           belts: Sequence = (), piers: int = 0) -> None:
    """Punched wall. Real openings; W collects (matrix, w, h) at each opening's sill centre (local X along the wall, -Y outward)."""
    p, d, L, r = _seg(p0, p1); rn = b.r.random(); n = max(1, int((L - 2 * margin) / bay)); cx = L / 2 + (np.arange(n) - (n - 1) / 2) * bay
    rows = [z for z in np.arange(z0 + first, z1 - h - .45, fl)]; Q = []
    def quad(u0, u1, a, c): Q.append([[*(p + d * u0), a], [*(p + d * u1), a], [*(p + d * u1), c], [*(p + d * u0), c]])
    z = z0
    for zi in rows:
        quad(0, L, z, zi); u = 0
        for c in cx:
            quad(u, c - w / 2, zi, zi + h); u = c + w / 2
            m = np.eye(4); m[:2, 0], m[:2, 1], m[:3, 3] = d, -r, (*(p + d * c), zi); W.append(m)
        quad(u, L, zi, zi + h); z = zi + h
    quad(0, L, z, z1); V = np.array(Q).reshape(-1, 3); b.add(V, np.arange(len(V)).reshape(-1, 4), mat_, None, rn)
    for z in belts: sweep(b, [p0, p1], [(.0, z), (.09, z + .05), (.13, z + .16), (.13, z + .24), (.0, z + .28)], LS, piece=1.3)
    if piers:
        for u in [.22] + [(cx[k] + cx[k + 1]) / 2 for k in range(piers - 1, n - 1, piers)] + [L - .22]:
            a = p + d * u; m = np.eye(4); m[:2, 0], m[:2, 1], m[:3, 3] = d, -r, (*a, 0); b.box((-.2, -.11, z0), (.2, -.002, z1), mat_, 0, m, skip='Y')


def volume(b: MB, W: list, poly: Sequence, z0: float, z1: float, mat_: str, win: Optional[dict] = None, skip: Sequence = (), roof: Optional[str] = 'roof_silver') -> None:
    """Closed skin of a building part. win = {edge index: facade kwargs}; skip = edges never seen and covered by a neighbour."""
    n = len(poly); rn = b.r.random()
    for e in range(n):
        p0, p1 = poly[e], poly[(e + 1) % n]
        if e in skip: continue
        if win and e in win: facade(b, W, p0, p1, z0, z1, **{'mat_': mat_, **win[e]}); continue
        b.quad((*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1), mat_, None, rn)
    if roof: b.add([(*p, z1) for p in poly], list(range(n)), roof)


# ================================================================ instanced windows and wall units
def window_mesh(name: str, w: float, h: float, brick: str, frame: str, style: int, seed: int):
    """Double-hung window with brick reveals, stone sill and lintel. Origin: sill centre on the wall plane, -Y outward."""
    b = MB(f'{name}{seed}'); x, d = w / 2, .26; e = .05
    b.quad((-x, 0, 0), (-x, d, 0), (-x, d, h), (-x, 0, h), brick); b.quad((x, d, 0), (x, 0, 0), (x, 0, h), (x, d, h), brick); b.quad((-x, d, h), (x, d, h), (x, 0, h), (-x, 0, h), brick)
    b.box((-x - .06, -.045, -.09), (x + .06, d, .0), LS if style == 2 else 'terracotta' if style == 1 else brick, .01)
    for k in range(7): u = -x - .1 + (2 * x + .2) * k / 7; b.box((u + .004, -.012, h), (u + (2 * x + .2) / 7 - .004, .03, h + .215), brick, .004)          # soldier-course lintel
    y = d - .10
    for lo, hi in (((-x, 0), (-x + e, h)), ((x - e, 0), (x, h)), ((-x, h - e), (x, h)), ((-x, 0), (x, e))): b.box((lo[0], y - .05, lo[1]), (hi[0], d, hi[1]), frame)
    zm = h * (.5 if style != 1 else .42); opened = .28 * h if style == 3 else 0.
    def sash(z0, z1, yy):
        for lo, hi in (((-x + e, z0), (-x + e + .04, z1)), ((x - e - .04, z0), (x - e, z1)), ((-x + e, z0), (x - e, z0 + .05)), ((-x + e, z1 - .04), (x - e, z1))): b.box((lo[0], yy - .02, lo[1]), (hi[0], yy + .02, hi[1]), frame)
        b.quad((-x + e, yy, z0), (x - e, yy, z0), (x - e, yy, z1), (-x + e, yy, z1), 'glass_window')
        if w > 1.4: b.box((-.02, yy - .018, z0), (.02, yy + .018, z1), frame)
    sash(zm - .02, h - e, y + .03); sash(e + opened, zm + .03 + opened, y - .02)
    if opened: b.quad((-x, d - .01, 0), (x, d - .01, 0), (x, d - .01, opened + e), (-x, d - .01, opened + e), 'interior_dark')
    return b.mesh(f'{name}_{seed}')


def ac_mesh(seed: int, case: str):
    """Through-window air conditioner with side panels, grille slats, drip tray and bracket."""
    b = MB(f'r2ac{seed}'); r = b.r; w, d, h = .62 + .12 * r.random(), .5 + .14 * r.random(), .42 + .06 * r.random(); x = w / 2
    b.box((-x, -d, .02), (x, .12, h), case, .018); b.box((-x - .02, -d - .012, h - .02), (x + .02, .02, h + .015), case, .006)
    b.box((-x + .05, -d - .004, .07), (x - .05, -d + .01, h - .06), 'interior_dark')
    for z in np.arange(.09, h - .07, .035): b.box((-x + .04, -d - .014, z), (x - .04, -d - .002, z + .012), case)
    for s in (-1, 1):
        for z in np.arange(.14, h - .1, .04): b.box((s * x - .004, -d + .06, z), (s * x + .004, -d + .3, z + .015), 'metal_dark')
        b.beam((s * x * .7, -d * .8, 0), (s * x * .7, -.0, -.38), .03, .03, RD); b.beam((s * x * .7, -d * .95, .0), (s * x * .7, 0, .0), .035, .03, RD)
        b.box((s * x if s > 0 else -.55, .06, .0), (.55 if s > 0 else s * x, .09, h), 'plastic_white')
    return b.mesh(f'r2_ac_{seed}')


# ================================================================ parts
def shell(b: MB, W: dict) -> None:
    """Masonry volumes, street tiers, parapets."""
    T_, S_, U_ = W['tan'], W['south'], W['upper']; st = dict(bay=2.3, fl=3.5, w=1.05, h=1.8)
    # street tier, south to north
    volume(b, T_, [(16.5, -84), (18.8, -84), (18.8, -62.2), (16.5, -62.2)], 7.5, 47.3, BR, {3: dict(st, belts=(9.2, 37.4, 46.6), piers=3)}, (1, 2), 'stucco_white_dirty')
    volume(b, T_, [(16.5, -62.2), (18.9, -62.2), (18.9, -56.5), (16.96, -56.5)], 7.5, 46.9, BR, {3: dict(st, belts=(9.2, 37.4))}, (0, 1), None)
    volume(b, T_, [(16.96, -56.5), (25.5, -56.5), (25.5, -41), (18.2, -41)], 7.5, 36.6, BR, {3: dict(st, belts=(9.2,), piers=3)}, (0, 1), 'stucco_white_dirty')
    volume(b, T_, [(19.2, -41), (24, -41), (24, -34.3), (19.2, -34.3)], 7.5, 39.5, BR, {3: dict(st, belts=(9.2,))}, (2,), 'roof_silver')
    volume(b, T_, [(19.2, -34.3), (21.4, -34.3), (21.4, -36.2), (30, -36.2), (30, -14.5), (19.15, -14.5)], 7.5, 43.9, BR, {5: dict(st, belts=(9.2, 36.0, 43.0), piers=2)}, (), 'roof_gravel')
    b.prism([(16.35, -62.35), (18.6, -62.35), (18.6, -56.35), (16.85, -56.35)], 46.9, 47.35, LS); b.prism([(16.7, -61.9), (18.6, -61.9), (18.6, -56.8), (17.2, -56.8)], 47.35, 47.6, 'stucco_white_dirty')   # capped pier
    parapet(b, [(16.5, -62.35), (16.5, -84), (18.4, -84)], 47.3, .34, .38, t=.13); parapet(b, [(18.2, -41.0), (16.96, -56.4)], 36.6, .4, .34, t=.13)
    parapet(b, [(19.2, -34.5), (19.2, -41), (20.5, -41)], 39.5, .95, .26); parapet(b, [(30, -14.5), (19.15, -14.5), (19.2, -34.3), (21.4, -34.3)], 43.9, 1.15, .34)
    # ground floor storefronts below the canopy
    for p0, p1 in (((19.15, -14.5), (19.2, -41)), ((18.2, -41), (16.5, -62.2)), ((16.5, -62.2), (16.5, -84))):
        p, d, L, r = _seg(p0, p1); m = np.eye(4); m[:2, 0], m[:2, 1], m[:3, 3] = d, -r, (*p, 0); n = round(L / 4.4)
        b.box((0, .0, 0), (L, .3, .5), LS, 0, m); b.box((0, -.02, 5.2), (L, .3, 7.5), 'metal_dark', 0, m); b.quad(*[(m @ [u, .32, z, 1])[:3] for u, z in ((0, .5), (L, .5), (L, 5.2), (0, 5.2))], 'glass_window')
        for k in range(n + 1):
            u = L * k / n; b.box((max(0, u - .35), -.08, 0), (min(L, u + .35), .35, 7.5), LS, .02, m)
            if k < n:
                b.box((u + .5, -.14, 5.5), (u + L / n - .5, -.0, 6.8), ('paint_red', 'metal_black', 'paint_blue', 'metal_green')[k % 4], .02, m)
                for q in range(1, 4): b.box((u + L / n * q / 4 - .03, .22, .5), (u + L / n * q / 4 + .03, .33, 5.2), DK, 0, m)
    # polygon bay (stone coping), cream rooms behind it
    volume(b, T_, BAY, 43.9, 51.4, BR, None, (2,), 'roof_gravel'); parapet(b, [BAY[k] for k in (4, 5, 0, 1)], 51.4, 1.0, .34, 'r2_cream', LS, over=.07, t=.14); parapet(b, [BAY[3], BAY[4]], 51.4, 1.0, .34, 'r2_cream')
    sweep(b, [BAY[k] for k in (3, 4, 5, 0, 1)], [(0, 50.5), (.1, 50.6), (.16, 50.8), (.16, 50.95), (0, 51.05)], LS, piece=1.2)
    volume(b, T_, [(23.3, -29.6), (26.6, -39.6), (28.2, -39.6), (28.2, -29.6)], 36.6, 56.5, 'r2_cream', None, (), 'roof_silver'); sweep(b, [(23.3, -29.6), (26.6, -39.6), (28.2, -39.6)], rp(-.25, .03, 56.5, 56.95), 'r2_cream', piece=3); sweep(b, [(23.3, -29.6), (26.6, -39.6), (28.2, -39.6)], rp(-.29, .07, 56.95, 57.02), LS, piece=1.6)
    volume(b, T_, rect(24.1, -34.7, 29.6, -24.7), 43.9, 62.6, 'r2_cream'); parapet(b, rect(24.1, -34.7, 29.6, -24.7), 62.6, .42, .2, 'r2_cream', LS, True, t=.07)
    for y in (-31.6, -27.2): b.box((24.02, y - .7, 56.2), (24.12, y + .7, 61.2), 'stucco_white_dirty', .01); b.box((24.0, y - .55, 56.4), (24.03, y + .55, 61), DK)         # blind recess panels
    # upper tiers
    up = dict(bay=2.75, fl=3.7, w=1.1, h=1.85)
    volume(b, U_, [(18.5, -61.8), (24.5, -61.8), (24.5, -49.5), (18.8, -49.5)], 36.6, 62.4, BR, {3: dict(up, first=2.2, belts=(61.3,))}, (0,), 'roof_silver'); parapet(b, [(24.5, -49.5), (18.8, -49.5), (18.5, -61.8)], 62.4, .62, .3, t=.13)
    volume(b, U_, [(18.35, -84), (24.5, -84), (24.5, -61.8), (18.35, -61.8)], 47.3, Z_MAIN, BR, {3: dict(up, first=1.6)}, (0, 1), 'roof_silver')
    facade(b, S_, (18.35, -84), (24.5, -84), 0, Z_MAIN, BR2, bay=1.95, fl=3.5, w=1.5, h=2.0, first=1.5, margin=.1)
    b.box((18.30, -84.06, 48.2), (18.75, -83.62, Z_MAIN - .02), LS, .02)                               # stone quoin strip on the corner
    path = [(24.5, -61.8), (18.35, -61.8), (18.35, -84), (24.5, -84)]; sweep(b, path, rp(-.85, .0, Z_MAIN, Z_MAIN + .22), 'stucco_white_dirty'); sweep(b, path, [(-.9, Z_MAIN + .22), (.08, Z_MAIN + .22), (.08, Z_MAIN + .33), (-.88, Z_MAIN + .37)], LS, piece=1.25, jit=.004)
    sweep(b, path[1:], [(0, 77.2), (.12, 77.35), (.12, 77.6), (0, 77.7)], LS, piece=1.4)
    # south light court between R2 and R1
    b.box((16.8, -97, 0), (54, -84, 6.2), 'roof_tar', skip='zYX'); b.box((16.7, -97, 0), (17.0, -84, 7.2), BR); parapet(b, [(16.7, -84), (16.7, -97)], 7.2, .2, .3)
    for k in range(9): x, y, s = 19 + 4 * k * b.r.random(), -94 + 8 * b.r.random(), .8 + b.r.random(); b.box((x, y, 6.2), (x + s * 1.3, y + s, 6.2 + s * .8), GD, .03)


def plant_block(b: MB, W: dict) -> None:
    """Pit walls and rim, stucco plant room, louvred fan slab, mid deck with the fan well, rear roofs, neighbour."""
    S_ = W['south']; big = dict(bay=3.0, fl=3.5, w=1.5, h=2.0, first=1.5)
    volume(b, S_, rect(24.5, -85.6, 54, -61.5), 0, Z_PIT, BR2, {0: big}, (), 'roof_tar')
    parapet(b, [(24.5, -84), (24.5, -85.6), (54, -85.6)], Z_PIT, 2.5, .35, BR2, LS)
    b.box((24.2, -84, Z_PIT), (24.5, -61.6, Z_MAIN + .02), 'stucco_grey')                                     # pit west wall
    b.box((24.5, -70.2, Z_PIT), (39.6, -61.5, Z_RIM), 'concrete_dirty', skip='z'); b.box((39.6, -70.2, Z_PIT), (54, -64.3, Z_RIM), 'concrete_dirty', skip='z'); b.box((24.4, -70.75, Z_RIM - .75), (54.1, -70.15, Z_RIM + .05), 'concrete_clean', .03)                   # rim beam
    b.box((24.55, -70.24, Z_PIT), (54, -70.21, Z_RIM - .8), 'interior_dark')
    for x in np.arange(25.6, 54, 2.35): b.box((x - .14, -70.6, Z_PIT), (x + .14, -70.2, Z_RIM - .75), RD); b.box((x + .5, -70.36, Z_PIT + .6), (x + 1.8, -70.22, Z_PIT + 3.4), 'metal_louvre_dark', .02)
    b.box((24.5, -70.7, Z_RIM + .05), (28.6, -61.5, Z_RIM + .10), 'roof_membrane_grey')
    # stucco plant room
    x0, y0, x1, y1 = 28.5, -69.5, 39.0, -63.4
    b.box((x0, y0, Z_RIM), (x1, y1, Z_ST), 'r2_cream', skip='zZ'); b.add([(*p, Z_ST) for p in rect(x0, y0, x1, y1)], [0, 1, 2, 3], 'roof_membrane_grey'); parapet(b, rect(x0, y0, x1, y1), Z_ST, .34, .18, 'r2_cream', LS, True, .035, .07, 1.8)
    b.box((x0 - .04, y0 - .04, Z_RIM), (x1 + .04, y1, Z_RIM + .35), 'concrete_dirty')
    for x in (32.6, 33.45): b.box((x, y0 - .05, 85.5), (x + .72, y0 + .02, 86.2), DK, .01); [b.box((x + .05, y0 - .07, z), (x + .67, y0 - .04, z + .03), GD) for z in np.arange(85.56, 86.15, .08)]
    for x in (30.3, 36.4): b.tube([(x, y0 - .09, Z_ST + .05), (x, y0 - .09, Z_RIM + .2), (x, y0 - .7, Z_RIM + .1)], .05, GD)
    b.box((x0 - .07, -67.2, Z_RIM + .35), (x0 + .02, -66.2, Z_RIM + 2.45), 'metal_grey', .015); b.cyl((x0 - .09, -66.4, Z_RIM + 1.3), (x0 - .16, -66.4, Z_RIM + 1.3), .03, GA, 8)
    # fan slab: dark louvre wall, pale mullions, thick pale deck with standing seams
    fx0, fy0, fx1, fy1 = 40.6, -71.2, 50.6, -64.2
    b.box((fx0 + .15, fy0 + .25, Z_RIM), (fx1 - .15, fy1, 88.6), 'interior_dark', skip='zZ')
    for z in np.arange(Z_RIM + .7, 88.55, .145): b.box((fx0 + .06, fy0 + .05, z), (fx1 - .06, fy0 + .2, z + .022), 'metal_louvre_dark'); b.box((fx1 - .2, fy0 + .2, z), (fx1 - .05, fy1, z + .022), 'metal_louvre_dark')
    for x in np.linspace(fx0 + .1, fx1 - .1, 11): b.box((x - .045, fy0 - .02, Z_RIM + .4), (x + .045, fy0 + .24, 88.6), GD)
    for y in np.linspace(fy0 + .8, fy1 - .1, 9): b.box((fx1 - .22, y - .045, Z_RIM + .4), (fx1 + .02, y + .045, 88.6), GD)
    b.box((fx0 - .12, fy0 - .5, Z_RIM + .05), (fx1 + .15, fy0 + .3, Z_RIM + .55), 'concrete_clean', .03); b.box((fx0, fy0 - .1, 88.6), (fx1, fy1, 88.96), 'metal_white', .02); b.box((fx0 + .03, fy0 - .07, 88.955), (fx1 - .03, fy1 - .03, 89.0), 'metal_white')
    for k, y in enumerate(np.linspace(fy0 + .02, fy1, 7)[:-1]): b.box((fx0 - .03, y + .012, Z_RIM + .5), (fx0 + .08, y + (fy1 - fy0) / 6 - .012, 88.6), 'metal_white', .012); b.box((fx0 - .05, y + .25, Z_RIM + 1.1 + .4 * (k % 2)), (fx0 - .02, y + .85, Z_RIM + 1.8), GD, .008)
    for x in np.arange(fx0 + .9, fx1, 1.18): b.box((x - .012, fy0 - .07, 88.99), (x + .012, fy1 - .05, 89.035), GA)
    sweep(b, rect(fx0, fy0 - .1, fx1, fy1), rp(-.09, .02, 88.93, 89.07), GA, True, 2.4)
    # mid deck and the sunken fan well with its wide pale rim
    for r_ in ((54, -85.6, 57.8, -59.7), (66.8, -85.6, 67.5, -59.7), (57.8, -60.6, 66.8, -59.7)): b.box((r_[0], r_[1], Z_MID - 1), (r_[2], r_[3], 74.46), 'stucco_white_dirty', skip='z')
    for r_ in ((54.2, -85.4, 57.6, -59.9), (66.95, -85.4, 67.35, -59.9), (57.8, -60.45, 66.8, -59.85)): b.box((r_[0], r_[1], 74.455), (r_[2], r_[3], 74.49), 'stucco_white_dirty', skip='z')
    sweep(b, [(67.5, -85.6), (67.5, -59.7), (54, -59.7)], rp(-.12, .04, 74.4, 74.62), LS, piece=1.9); b.box((54, -85.6, 0), (67.5, -59.7, Z_MID), 'stucco_grey', skip='z'); b.box((57.7, -85.6, Z_MID), (66.9, -60.5, Z_MID + .012), 'roof_membrane_grey', skip='z')
    sweep(b, [(66.8, -60.6), (57.8, -60.6), (57.8, -84)][::-1], rp(0, .03, Z_MID, Z_MID + .3), 'roof_membrane_grey', piece=3)
    # rear roofs
    volume(b, S_, [(46.2, -59.7), (77.45, -59.7), (76.35, -17), (46.2, -17)], 0, Z_REAR, 'r2_cream', None, (), 'stucco_white_dirty'); parapet(b, [(77.45, -59.6), (76.35, -17), (46.2, -17), (46.2, -59.6)], Z_REAR, .78, .34, 'r2_cream', LS, t=.1)
    volume(b, S_, rect(24.2, -61.5, 46.2, -17), 43, Z_GRAV, 'r2_cream', None, (1,), 'roof_gravel'); parapet(b, [(46.2, -17), (29.6, -17)], Z_GRAV, .9, .3, 'r2_cream')
    keep, b.r = b.r, rng('r2nwgravel'); parapet(b, [(29.6, -17), (24.2, -17), (24.2, -24.68)], Z_GRAV, .9, .3, 'r2_cream'); b.r = keep          # gravel roof in the open behind the north-west room (own stream: the roofs below keep their patches)
    pass  # neighbour(b): replaced by backdrop.low_finned


def panel_roofs(b: MB) -> None:
    """Low metal plant roofs on the rear roof: (x0, y0, x1, y1, underside z, top z, front kind)."""
    L = [(64.5, -38.9, 67.45, -30.6, Z_REAR, 60.75, 'slit'), (67.75, -39.15, 71.95, -30.45, Z_REAR, 61.0, 'slit'), (72.15, -38.8, 76.0, -30.6, Z_REAR, 60.85, 'bars'),
         (64.6, -28.45, 68.45, -23.8, Z_REAR, 61.0, 'deep'), (68.9, -29.45, 72.8, -22.7, Z_REAR, 60.55, 'plain'), (59.2, -25.35, 64.9, -20.45, Z_REAR, 60.15, 'plain')]
    for x0, y0, x1, y1, z0, z1, kind in L:
        t = .14; mt = 'metal_white' if kind != 'plain' else 'metal_galv'; b.box((x0, y0, z1 - t), (x1, y1, z1), mt, .018); b.box((x0 + .12, y0 + (.15 if kind != 'deep' else 1.1), z0), (x1 - .12, y1 - .12, z1 - t), 'interior_dark' if kind != 'plain' else GD, skip='zZ')
        for k in np.arange(x0 + .62, x1 - .3, .62): b.box((k - .012, y0 + .03, z1 - .005), (k + .012, y1 - .03, z1 + .035), mt)                                          # standing seams
        for k in np.arange(y0 + 2.4, y1 - .8, 2.6): b.box((x0 + .02, k - .05, z1 - .004), (x1 - .02, k + .05, z1 + .008), GA)                                             # lap joints
        for x in (x0 + .06, x1 - .06): [b.box((x - .05, y - .05, z0), (x + .05, y + .05, z1 - t), GD) for y in np.linspace(y0 + .1, y1 - .1, 4)]
        if kind == 'slit': b.box((x0 + .12, y0 + .1, z0), (x1 - .12, y0 + .16, z0 + .55), mt); [b.box((x0 + .12, y0 + .06, z), (x1 - .12, y0 + .15, z + .02), DK) for z in np.arange(z0 + .62, z1 - t - .04, .07)]
        if kind == 'bars': [b.box((x - .03, y0 + .04, z0), (x + .03, y0 + .12, z1 - t), 'metal_rust') for x in np.arange(x0 + .2, x1 - .1, .42)]
    b.box((64.4, -43.85, Z_REAR), (68.35, -39.5, Z_REAR + .42), 'roof_membrane_grey', .03); sweep(b, rect(64.4, -43.85, 68.35, -39.5), rp(-.06, .02, Z_REAR + .3, Z_REAR + .46), GD, True, 2.0)
    b.box((70.2, -43.9, Z_REAR), (72.35, -40.2, Z_REAR + .55), GD, .02); b.box((70.5, -43.5, Z_REAR + .55), (72.05, -40.7, Z_REAR + .60), 'glass_skylight'); [b.box((70.4, y - .03, Z_REAR + .55), (72.15, y + .03, Z_REAR + .64), 'metal_alu') for y in (-43.6, -42.6, -41.6, -40.6)]
    for x in (70.42, 72.12): b.box((x - .05, -43.65, Z_REAR + .55), (x + .05, -40.55, Z_REAR + .66), 'metal_alu')
    for y in (-18.9, -18.1): b.box((60.5, y - .16, Z_REAR + .12), (66.2, y + .16, Z_REAR + .42), GD, .02); [b.box((x, y - .2, Z_REAR), (x + .12, y + .2, Z_REAR + .12), 'wood_plank') for x in np.arange(60.8, 66, 1.1)]


def neighbour(b: MB) -> None:
    """Grey lower block east of R2: dark roof, finned curtain face toward camera."""
    x0, y0, x1, y1, z = 77.2, -37.5, 86.0, -17.0, 58.6
    b.box((x0, y0, 0), (x1, y1, z), 'glass_curtain', skip='zZ'); b.add([(*p, z) for p in rect(x0, y0, x1, y1)], [0, 1, 2, 3], 'roof_membrane_grey'); parapet(b, rect(x0, y0, x1, y1), z, .75, .28, 'metal_dark', 'metal_grey', True, .04, .06, 2.5)
    for x in np.arange(x0 + .1, x1, .74): b.box((x - .05, y0 - .32, 0), (x + .05, y0 - .004, z + .6), 'metal_grey')
    for y in np.arange(y0 + .4, y1, .95): b.box((x0 - .16, y - .04, 30), (x0 - .004, y + .04, z + .6), 'metal_grey')
    for q in np.arange(3, z, 3.4): b.box((x0, y0 - .06, q), (x1, y0 - .002, q + .7), 'metal_dark')
    for cx, cy in ((79.6, -33.4), (82.6, -33.6), (80.5, -27.5)): b.box((cx - .9, cy - .7, z + .2), (cx + .9, cy + .7, z + 1.2), 'metal_grey', .04); b.ring((cx, cy, z + 1.2), .5, .42, .14, DK, 20); b.box((cx - 1, cy - .8, z), (cx + 1, cy + .8, z + .2), DK)
    b.box((78.2, -23.5, z), (84.8, -19, z + 1.6), 'metal_grey', .04)


def steel(b: MB) -> None:
    """The open rust frame over the pit: plate-girder edges, joists, braced legs, lower tie level, tank platform, catwalks."""
    ys, yn, zt = *FY, 87.0; up = (0, 0, 1)
    for xs in (FX, FX2):
        a, c = xs[0], xs[-1]
        for y in (ys, yn): b.ibeam((a - .18, y, zt - .22), (c + .18, y, zt - .22), .34, .44, RU, .035)
        for k, x in enumerate(xs): edge = k in (0, len(xs) - 1); s = .42 if edge else .27; b.ibeam((x, ys + .19, zt - s / 2 - .004), (x, yn - .19, zt - s / 2 - .004), .30 if edge else .17, s, RU if edge else (RD, RD, RU)[k % 3], .03 if edge else .018)
        for x in (a, c, xs[len(xs) // 2]):
            for y in (ys, yn, (ys + yn) / 2):
                if y == (ys + yn) / 2 and x not in (a, c): continue
                b.ibeam((x, y, Z_PIT), (x, y, zt - .44), .3, .3, RD, .03, (1, 0, 0)); b.box((x - .3, y - .3, Z_PIT), (x + .3, y + .3, Z_PIT + .05), RD); b.box((x - .24, y - .24, Z_PIT - .0), (x + .24, y + .24, Z_PIT + .16), 'concrete_dirty')
                for q in (-1, 1): b.box((x + q * .17 - .06, y - .012, zt - .85), (x + q * .17 + .06, y + .012, zt - .44), RD)
        for y in (ys, yn):                                                                                                   # X bracing in the long faces
            m = xs[len(xs) // 2]
            for p, q in ((a, m), (m, c)):
                b.angle((p, y + .03, zt - .7), (q, y + .03, 80.2), .13, RD); b.angle((p, y - .03, 80.2), (q, y - .03, zt - .7), .13, RU); b.beam((p, y, 80.1), (q, y, 80.1), .2, .24, RD); b.box(((p + q) / 2 - .2, y - .05, 83.0), ((p + q) / 2 + .2, y + .05, 83.4), RD)
                b.angle((p, y, 79.9), (q, y, Z_PIT + .2), .1, RD)
        for x in (a, c):
            m = (ys + yn) / 2
            for p, q in ((ys, m), (m, yn)): b.angle((x + .03, p, zt - .7), (x + .03, q, 80.2), .12, RD); b.angle((x - .03, p, 80.2), (x - .03, q, zt - .7), .12, RU); b.beam((x, p, 80.1), (x, q, 80.1), .18, .22, RD)
        for x in np.linspace(a, c, 5)[1:-1]: lattice(b, (x, ys, 81.6), (x, yn, 81.6), (0, 0, -1.1), 8, .06, RD, .11)
    b.beam((37.4, yn, zt - .22), (39, yn, zt - .22), .3, .36, RU); b.ibeam((24.3, yn, zt - .3), (27, yn, zt - .3), .28, .4, RD); b.beam((37.4, ys + 2.2, 80.1), (39, ys + 2.2, 80.1), .2, .2, RD)
    # short joists landing on the rim beam
    for k, x in enumerate(np.arange(24.9, 53.5, 1.06)):
        if k in (7, 16, 17, 22): continue
        b.ibeam((x, yn - .1, 86.55), (x, -69.55 if x < 40 else -71.0, 86.55), .14, .24, (RU, RD, GD)[k % 3], .016)
    b.ibeam((24.5, -70.4, 86.3), (28.4, -70.4, 86.3), .24, .34, RU); b.ibeam((28.35, -74.4, 86.5), (28.35, -68.7, 86.5), .3, .42, RU)
    for x in np.arange(25, 53, 3.1): b.beam((x, -70.45, Z_RIM), (x, -70.45, 86.25), .16, .16, RD)
    # tank platform: timber + steel grillage on four stub legs
    x0, y0, x1, y1, z = 33.7, -79.9, 39.5, -74.2, 88.2
    for x in (x0, x1):
        b.ibeam((x, y0 - .15, z - .17), (x, y1 + .15, z - .17), .24, .34, RU)
        for y in (y0, y1): b.ibeam((x, y, 80.1), (x, y, z - .34), .24, .24, RD, .025, (1, 0, 0)); b.angle((x, y, z - 1.2), (x + (.95 if x == x0 else -.95), y, z - .34), .1, RU)
        b.angle((x, y0, 83), (x, y1, z - .4), .1, RU); b.angle((x, y1, 83), (x, y0, z - .4), .1, RD)
    for y in (y0, y1): b.ibeam((x0, y, z - .17), (x1, y, z - .17), .24, .34, RU); b.angle((x0, y + .05, 83), (x1, y + .05, z - .4), .1, RD); b.angle((x1, y - .05, 83), (x0, y - .05, z - .4), .1, RU); b.beam((x0, y, 83), (x1, y, 83), .14, .16, RD)
    for x in np.arange(x0 + .55, x1 - .2, .62): b.beam((x, y0, z - .1), (x, y1, z - .1), .12, .18, 'wood_plank')
    # catwalks across the pit, with ladders down
    for xa, xc, y, zc in ((27.0, 52.2, -80.2, 81.95), (39.2, 52, -73.2, 84.7)):
        for q in (-.42, .42): b.beam((xa, y + q, zc - .1), (xc, y + q, zc - .1), .06, .16, RD)
        for x in np.arange(xa, xc, .12): b.box((x, y - .4, zc - .04), (x + .008, y + .4, zc), GD, skip='yY')
        for yy in np.arange(y - .4, y + .41, .2): b.box((xa, yy - .003, zc - .014), (xc, yy + .003, zc + .002), GD, skip='xX')
        rail(b, [(xa, y - .42, zc), (xc, y - .42, zc)], 1.05, RD); rail(b, [(xa, y + .42, zc), (xc, y + .42, zc)], 1.05, RD)
    ladder(b, (31.8, -80.75, Z_PIT), (31.8, -80.75, 83.1)); ladder(b, (33.4, -77.3, Z_PIT + 4), (33.4, -77.3, 89.3), (0, 1, 0)); ladder(b, (52.0, -73.8, Z_PIT), (52.0, -73.8, 85.8))
    b.tube([(30.5, -84.6, 87.06), (34.0, -83.2, 87.06)], .06, RD); b.beam((33.5, -85.2, 84.2), (36.5, -84.9, 85.5), .11, .11, RU)                                          # loose strut left lying on the south beam and the x 33.9 joist
    # derrick-like tower carrying the slab corner
    L = [np.array(p, float) for p in ((50.2, -73.6), (55.0, -72.8), (54.6, -69.4), (50.9, -69.9))]; top = np.array((51.5, -71.0))
    for k in range(4):
        p, q = L[k], L[(k + 1) % 4]; z0 = 74.5 if p[0] > 54 else Z_RIM if p[1] > -70 else Z_PIT; a = np.array([*p, z0]); t = np.array([*(top + (p - top) * .28), 86.4]); a2 = np.array([*q, 74.5 if q[0] > 54 else Z_RIM if q[1] > -70 else Z_PIT]); t2 = np.array([*(top + (q - top) * .28), 86.4])
        b.beam(a, t, .16, .16, DK); n = 4
        for i in range(n): u, v = i / n, (i + 1) / n; b.beam(a + (t - a) * u, a2 + (t2 - a2) * v, .08, .08, DK); b.beam(a2 + (t2 - a2) * u, a + (t - a) * v, .07, .07, DK); b.beam(a + (t - a) * v, a2 + (t2 - a2) * v, .09, .09, DK)


def pit_machinery(b: MB) -> None:
    """Lower machinery in the dark: drums, ducts, pipe racks, pumps, scrap, patched floor."""
    r = b.r; z = Z_PIT
    for k in range(16): x, y, w, d = 25.5 + r.random() * 25, -84.6 + r.random() * 11, 1 + 2.6 * r.random(), .8 + 1.8 * r.random(); b.box((x, y, z + .004 + .002 * k), (min(x + w, 53.8), min(y + d, -71), z + .012 + .002 * k), ('roof_silver', 'roof_membrane_grey', 'roof_silver')[k % 3], skip='z')
    for x, y, L, rd in ((29.2, -78.6, 4.4, .72), (29.2, -76.6, 4.4, .72), (42.5, -81.5, 5.2, .85), (42.5, -78.8, 5.2, .85)):                     # chiller drums
        b.cyl((x, y, z + 1.25), (x + L, y, z + 1.25), rd, 'metal_green' if x > 40 else GD, 24)
        for q in (0, L * .33, L * .66, L): b.cyl((x + q - .05, y, z + 1.25), (x + q + .05, y, z + 1.25), rd + .06, RD, 24)
        for q in (.6, L - .6): b.box((x + q - .1, y - .7, z), (x + q + .1, y + .7, z + .6), DK)
    for pts, w in (([(25.4, -83.2, z + 1.4), (25.4, -72.5, z + 1.4)], .95), ([(35.2, -83.8, z + 2.3), (35.2, -72.3, z + 2.3)], 1.1), ([(50.2, -84, z + 1.3), (50.2, -72.3, z + 1.3)], 1.0), ([(26, -73.2, z + 3.4), (49.6, -73.2, z + 3.4)], .8)):   # flanged ducts
        a, c = np.array(pts[0]), np.array(pts[1]); b.beam(a, c, w, w * .72, GD); n = int(np.linalg.norm(c - a) / 1.25)
        for k in range(n + 1): q = a + (c - a) * k / n; u = (c - a) / np.linalg.norm(c - a) * .025; b.beam(q - u, q + u, w + .07, w * .72 + .07, GA)
        for k in range(0, n + 1, 3): q = a + (c - a) * k / n; b.box((q[0] - .05, q[1] - .05, z), (q[0] + .05, q[1] + .05, q[2] - w * .36), RD)
    for k in range(9): y = -83.5 + k * .34; h = z + 3.3 + .02 * (k % 3); b.tube([(26.4 + .1 * k, y, z), (26.4 + .1 * k, y, h), (52.6 - .12 * k, y, h), (52.6 - .12 * k, y, z)], .05 + .05 * (k % 3 == 0), (RD, GA, 'metal_rust', GD)[k % 4], 10)
    for k in range(11): x, y, s = 26.5 + 2.3 * k + .6 * r.random(), -74.6 - 8.5 * r.random(), .6 + .7 * r.random(); b.box((x, y, z + .15), (x + s * 1.4, y + s, z + .15 + s * 1.1), ('metal_grey', GD, 'metal_green', RD)[k % 4], .03); b.box((x - .1, y - .1, z), (x + s * 1.4 + .1, y + s + .1, z + .15), 'concrete_dirty'); b.cyl((x + s * .7, y + s * .5, z + .15 + s * 1.1), (x + s * .7, y + s * .5, z + .35 + s * 1.1), s * .32, DK, 14)
    for k in range(60): x, y, a = 25.5 + r.random() * 27, -84.8 + r.random() * 12.5, 180 * r.random(); b.box((-.5 - r.random(), -.05, 0), (.5 + r.random(), .05, .06), (RD, 'wood_plank', GD)[k % 3], 0, T(x, y, z + .03 + .01 * (k % 9)) @ R(a))


def junk_deck(b: MB) -> None:
    """Stepped grating / plank platforms west of the plant room (z ~86)."""
    for k, (x0, y0, x1, y1, z) in enumerate(((24.7, -69.6, 28.2, -68.2, 86.35), (25.5, -67.7, 28.3, -66.5, 86.5), (25.2, -66.0, 28.2, -64.9, 86.25), (26.0, -64.4, 28.3, -62.6, 86.6))):
        for y in (y0, y1): b.ibeam((x0, y, z - .2), (x1, y, z - .2), .12, .22, RD, .016)
        for x in (x0, x1, (x0 + x1) / 2): b.ibeam((x, y0, z - .2), (x, y1, z - .2), .12, .22, GD, .016); [b.beam((x, y, Z_RIM + .1), (x, y, z - .3), .1, .1, RD) for y in (y0, y1)]
        if k % 2: grating(b, x0, y0, x1, y1, z - .05)
        else:
            for x in np.arange(x0, x1 - .1, .235): b.box((x, y0 - .06 * b.r.random(), z - .09), (x + .22, y1 + .08 * b.r.random(), z - .045), 'wood_plank', .006)
        rail(b, [(x0, y0, z - .09), (x0, y1, z - .09)], 1.05, GD, 1.3)
    b.box((24.8, -64.6, Z_RIM + .1), (25.1, -62.2, Z_RIM + 2.3), 'metal_grey', .02); [b.tube([(25.0 + .13 * k, -69.8, Z_RIM + .2), (25.0 + .13 * k, -62.4, Z_RIM + .2 + .02 * k)], .035, (GA, RD)[k % 2], 8) for k in range(5)]


def billboard(b: MB, f: MB) -> None:
    """Street billboard: printed face on the west, ribbed back, seven raking lattice frames, catwalk with lamps. b = steel, f = face."""
    x, y0, y1, z0, z1 = (BB[k] for k in ('x', 'y0', 'y1', 'z0', 'z1')); n = 7; ys = np.linspace(y0 + .35, y1 - .35, n)
    f.quad((x, y1, z0), (x, y0, z0), (x, y0, z1), (x, y1, z1), 'r2_billboard', 'unit', .5)
    for yy in np.linspace(y0, y1, 9)[1:-1]: f.box((x - .006, yy - .006, z0), (x - .001, yy + .006, z1), 'metal_grey', skip='X')
    for lo, hi in (((x - .05, y0 - .1, z0 - .1), (x + .22, y0, z1 + .1)), ((x - .05, y1, z0 - .1), (x + .22, y1 + .1, z1 + .1)), ((x - .05, y0, z1), (x + .34, y1, z1 + .1)), ((x - .05, y0, z0 - .1), (x + .22, y1, z0))): f.box(lo, hi, 'metal_white', .012)
    f.box((x + .02, y0, z0), (x + .05, y1, z1), GD, skip='x')
    for yy in np.arange(y0 + .3, y1, .62): f.box((x + .05, yy - .025, z0), (x + .10, yy + .025, z1), GD, skip='x')                    # back ribs
    for z in np.linspace(z0 + .3, z1 - .3, 6): b.beam((x + .17, y0, z), (x + .17, y1, z), .12, .14, GD)
    X1, X2, zb = x + .34, 22.35, Z_MAIN
    for k, y in enumerate(ys):
        lattice(b, (X1, y, z1 - .2), (X1, y, zb), (X2 - X1, 0, 0), 7, .075, GD, .13, k % 2); b.beam((X2, y, 88), (24.0, y, zb + .05), .11, .11, GD); b.beam((X1, y, zb + .2), (24.0, y, zb + .2), .1, .12, GD)
        for xx in (X1, X2, 24.0): b.box((xx - .22, y - .22, zb), (xx + .22, y + .22, zb + .14), 'concrete_clean', .02); b.box((xx - .15, y - .15, zb + .14), (xx + .15, y + .15, zb + .17), GD)
    for z in (z1 - .25, 91.6, 88.4, z0, 81.6): b.beam((X2, ys[0] - .6, z), (X2, ys[-1] + .3, z), .10, .12, GD); b.beam((X1, ys[0], z), (X1, ys[-1], z), .08, .08, GD)
    for k in range(n - 1):
        a, c = ys[k], ys[k + 1]
        for zz0, zz1 in ((z1 - .25, 91.6), (91.6, 88.4), (88.4, z0), (z0, zb + .3)): b.beam((X2 + .06, a, zz0), (X2 + .06, c, zz1), .055, .055, GD); b.beam((X2 - .06, c, zz0), (X2 - .06, a, zz1), .055, .055, GD)
        b.beam((X1, a, z0 - .1), (X1, c, zb + .3), .06, .06, GD); b.beam((X1, c, z1 - .3), (X2, a, 91.6), .05, .05, GD)
    for zc in (z0 - .15, 90.2):                                                                                                            # rear service walks
        grating(b, X1 + .15, ys[0], X2 - .6, ys[-1], zc, GD, .14) if zc > 86 else None; rail(b, [(X2 - .05, ys[0], zc), (X2 - .05, ys[-1], zc)], 1.0, GD, 1.6)
    # west catwalk on outriggers, flood lamps aimed back at the print
    zc, xw = 83.5, 17.15; [b.beam((xw - .05, y, zc - .09), (x + .5, y, zc - .09), .07, .12, DK) for y in np.arange(y0 + .1, y1 + .1, 1.16)]; [b.beam((xx, y0, zc - .03), (xx, y1, zc - .03), .05, .07, DK) for xx in (xw, 18.3, x - .12)]
    for y in np.arange(y0 + .7, y1, 2.32): b.beam((xw + .3, y, zc - .1), (x + .1, y, zc - 1.9), .05, .05, DK)
    for xx in np.arange(xw + .1, x - .1, .16): b.box((xx - .003, y0, zc - .03), (xx + .003, y1, zc), GD, skip='yY')
    rail(b, [(xw, y0, zc), (xw, y1, zc)], 1.0, DK, 2.32, .016)
    for y in np.arange(y0 + 1.3, y1, 2.32):
        b.tube([(xw, y, zc), (xw - .5, y, zc + .35), (xw - .75, y, zc + .7)], .025, DK, 8); m = T(xw - .8, y, zc + .78) @ R(38, 'y'); b.box((-.09, -.3, -.12), (.14, .3, .12), DK, .02, m); b.box((.14, -.26, -.09), (.152, .26, .09), 'glass_skylight', 0, m); b.tube([(xw - .5, y, zc + .33), (xw - .1, y + .2, zc - .05), (xw - .02, y + 1.2, zc - .07)], .010, 'rubber_black', 6)
    ladder(b, (X1 + .5, ys[0] - .1, zb), (X1 + .5, ys[0] - .1, z1 + .6), (1, 0, 0), GD); b.box((20.6, -84.0 + .9, zb + .05), (21.5, -82.6, zb + 1.3), 'metal_grey', .03); b.tube([(21, -82.6, zb + .9), (21, -81, zb + .3), (X1, -80.6, zb + .3), (X1 - .05, -80.6, z0)], .03, GD, 8)


def canopy(b: MB) -> None:
    """Boarded sidewalk shed roof: boards, batten ribs, gutter and fascia, rails, struts, posts with bracing."""
    z = 9.0; xw = lambda y: np.interp(y, [-60.5, -11.5], [13.7, 13.2]) if y < -11.5 else np.interp(y, [-11.5, -7.9], [13.2, 17.9]); xe = lambda y: np.interp(y, [-60.5, -41.3, -14], [16.2, 17.75, 18.0]) if y < -14 else 18.45
    y = -60.5
    while y < -8.05:
        y2 = min(y + .192, -7.92); s = b.r.random(); dz = .012 * b.r.random(); cut = xw(y) + (xe(y) - xw(y)) * (.3 + .4 * s)
        for a, c in ((xw(y), cut - .004), (cut + .004, xe(y))):
            if c - a > .15: b.box((a, y, z - .09), (c, y2 - .012, z - .05 + dz), 'r2_boards', skip='z')
        y += .192
    b.prism(CAN, z - .13, z - .1, DK, True, True)                                                                                             # sheathing so no light leaks
    for y in [-60.3] + list(np.arange(-57.3, -15, 2.83)) + [-12.1]: b.box((xw(y), y - .085, z - .05), (xe(y), y + .085, z + .07), 'r2_boards', .012, rnd=.97); b.beam((xw(y) + .1, y, z - .3), (xe(y), y, z - .3), .12, .30, GD)
    W_ = [(16.2, -60.5), (13.7, -60.5), (13.2, -11.5), (17.9, -7.9), (18.5, -7.9)][::-1]
    sweep(b, W_, rp(-.14, .0, z - .55, z + .42), GD); sweep(b, W_, rp(-.18, .04, z + .42, z + .48), 'metal_alu', piece=2.83); sweep(b, W_, [(0, z - .35), (.16, z - .35), (.19, z - .16), (.165, z - .16), (.145, z - .32), (0, z - .32)], GA, piece=2.83)
    E_ = [(16.2, -60.5), (17.75, -41.3), (18.0, -14)]; sweep(b, E_, rp(-.12, .0, z - .5, z + .34), GD); sweep(b, E_, rp(-.15, .03, z + .34, z + .39), 'metal_alu', piece=2.83)
    for y in np.arange(-13.6, -8.4, .22): b.box((17.75, y - .03, z - .04), (18.45, y + .03, z + .18), 'metal_alu')
    for y in np.arange(-59, -11, 5.66):
        for x in (xw(y) + .25, xe(y) - .25): b.box((x - .09, y - .09, 0), (x + .09, y + .09, z - .45), 'metal_green', .012); b.box((x - .2, y - .2, 0), (x + .2, y + .2, .05), DK); b.beam((x, y, 6.9), (x, y + 1.3, z - .45), .07, .07, 'metal_green'); b.beam((x, y, 6.9), (x, y - 1.3, z - .45), .07, .07, 'metal_green')
        b.beam((xe(y), y, z - .25), (xe(y) + .9, y, z - .25), .09, .09, GD); b.box((xw(y) + .9, y - .12, z - .62), (xw(y) + 2.2, y + .12, z - .5), 'metal_white')
    for k in range(70): y = -60 + 51 * b.r.random(); x = xw(y) + .3 + b.r.random() * max(.3, xe(y) - xw(y) - .7); s = .05 + .12 * b.r.random(); b.box((-s, -s * .6, 0), (s, s * .6, .03), ('plastic_white', 'wood_plank', 'metal_alu', 'rubber_black')[k % 4], 0, T(x, y, z - .035) @ R(360 * b.r.random()))


def roof_detail(b: MB) -> None:
    """Integral roof features only: overlapping repair sheets, sealed cracks, drains, pitch pockets, perimeter pipes. All under 35 cm tall."""
    r = b.r; J = [(46.8, -58.5, 75.9, -17.6, Z_REAR, 46), (30.1, -60.5, 45.8, -17.5, Z_GRAV, 12), (19.5, -82.9, 24.1, -62.8, Z_MAIN, 14), (28.9, -69.1, 38.6, -63.8, Z_ST, 9), (58.0, -73, 66.6, -60.9, Z_MID + .012, 9),
                   (54.2, -73, 57.5, -60.0, 74.49, 6), (24.5, -34.2, 29.2, -25.2, 62.6, 9), (19.2, -61.4, 24.2, -49.9, 62.4, 6), (77.6, -36.9, 85.4, -17.5, 58.6, 8)]
    for x0, y0, x1, y1, z, n in J:
        for k in range(n):
            w, d = (.7 + 2.6 * r.random(), .7 + 1.6 * r.random()) if k % 2 else (.5 + .9 * r.random(), 1.5 + 3.5 * r.random()); w, d = min(w, (x1 - x0) * .6), min(d, (y1 - y0) * .6)
            x, y = x0 + w / 2 + r.random() * (x1 - x0 - w), y0 + d / 2 + r.random() * (y1 - y0 - d); h = .006 + .0016 * k; a = r.normal() * .9
            m = T(x, y, z) @ R(a); lim = abs(math.sin(math.radians(a))) * max(w, d) / 2
            if x - w / 2 - lim < x0 - .2 or x + w / 2 + lim > x1 + .2: m = T(x, y, z)
            b.box((-w / 2, -d / 2, 0), (w / 2, d / 2, h), ('roof_silver', 'roof_membrane_grey', 'roof_silver', 'stucco_white_dirty')[k % 4], 0, m, skip='z')
            for s in (-1, 1): b.box((-w / 2 - .03, s * d / 2 - .03, h), (w / 2 + .03, s * d / 2 + .03, h + .004), 'rubber_black' if k % 3 == 0 else 'roof_membrane_grey', 0, m, skip='z')
        for k in range(max(2, n // 2)):                                                                                        # mastic lines over splits
            q = np.array([x0 + .4 + r.random() * (x1 - x0 - .8), y0 + .4 + r.random() * (y1 - y0 - .8)]); a = r.choice([0, 90]) + r.normal() * 12
            for _ in range(5):
                L = .25 + .5 * r.random(); e = q + L * np.array([math.cos(math.radians(a)), math.sin(math.radians(a))]); a += r.normal() * 22
                if not (x0 < e[0] < x1 and y0 < e[1] < y1): break
                b.beam((*q, z + .014 + .0016 * n), (*e, z + .014 + .0016 * n), .035 + .03 * r.random(), .012, 'rubber_black'); q = e
        for k in range(max(1, n // 7)):                                                                                        # drains with cast domes
            x, y = x0 + .8 + r.random() * (x1 - x0 - 1.6), y0 + .8 + r.random() * (y1 - y0 - 1.6); b.cyl((x, y, z), (x, y, z + .03), .24, GD, 20); b.cyl((x, y, z + .03), (x, y, z + .12), .13, RD, 12, r2=.06)
            for t in range(6): b.beam((x + .13 * math.cos(t), y + .13 * math.sin(t), z + .03), (x, y, z + .15), .015, .015, RD)
        for k in range(n // 4): x, y = x0 + .6 + r.random() * (x1 - x0 - 1.2), y0 + .6 + r.random() * (y1 - y0 - 1.2); b.box((x - .12, y - .12, z), (x + .12, y + .12, z + .1), GD, .01); b.cyl((x, y, z + .1), (x, y, z + .28 + .06 * r.random()), .035, RD, 10)
    runs = (([(75.5, -58, 0), (75.2, -18.2, 0), (47.2, -18.2, 0)], Z_REAR, .06, GD), ([(75.25, -58, 0), (74.95, -18.5, 0), (47.2, -18.5, 0)], Z_REAR, .035, RD), ([(46.9, -55, 0), (46.9, -19, 0)], Z_REAR, .05, GA), ([(45.6, -60, 0), (45.6, -18, 0)], Z_GRAV, .07, RD),
            ([(19.5, -82.5, 0), (19.5, -63, 0)], Z_MAIN, .05, GD), ([(29.1, -69.0, 0), (29.1, -64.0, 0), (38.4, -64.0, 0)], Z_ST, .04, GD), ([(57.2, -84, 0), (57.2, -60.3, 0)], 74.49, .05, RD))
    for P, z, rd, mt in runs:
        P = np.array(P, float) + [0, 0, z + .1 + rd]; b.tube(P, rd, mt, 10)
        for a, c in zip(P[:-1], P[1:]):
            n = max(1, int(np.linalg.norm(c - a) / 1.9)); u = (c - a) / np.linalg.norm(c - a); v = np.array([-u[1], u[0], 0])
            for k in range(n): q = a + (c - a) * (k + .5) / n; b.beam(q - v * .16 - [0, 0, rd + .05], q + v * .16 - [0, 0, rd + .05], .1, .1, 'wood_plank'); b.beam(q - u * .02, q + u * .02, rd * 2.3, rd * 2.3, GA)


def wall_services(b: MB) -> None:
    """Downpipes, conduits, brackets and vent grilles on the street face."""
    for x, y, z0, z1 in ((18.30, -62.4, 47.3, 78.2), (16.44, -62.0, 8, 47.2), (19.05, -33.6, 8, 44.8), (16.95, -55.9, 8, 37.4), (18.22, -73.1, 47.3, 78.0)):
        b.cyl((x - .09, y, z0), (x - .09, y, z1), .075, GD, 12); b.box((x - .24, y - .16, z1 - .1), (x + .02, y + .16, z1 + .25), GD, .02)
        for z in np.arange(z0 + 1.5, z1, 2.6): b.box((x - .19, y - .11, z), (x + .05, y + .11, z + .05), RD)
    for y, z0, z1 in ((-69.7, 49, 77.5), (-80.6, 52, 77.5)): b.tube([(18.29, y, z0), (18.29, y, z1 - 8), (18.29, y + .6, z1 - 7.4), (18.29, y + .6, z1)], .022, 'rubber_black', 6)
    for y in (-66, -71.3, -78): b.tube([(18.3, y, 77.2), (18.05, y, 77.2), (18.05, y - .3, 70)], .02, DK, 6)


def build() -> None:
    c = collection('r2'); W = {'tan': [], 'south': [], 'upper': []}; m = MB('r2shell'); shell(m, W); wall_services(m); m.obj('r2_shell', c)
    p = MB('r2plant'); plant_block(p, W); panel_roofs(p); roof_detail(p); p.obj('r2_plant', c)
    s = MB('r2steel'); steel(s); junk_deck(s); s.obj('r2_steel', c)
    q = MB('r2pit'); pit_machinery(q); q.obj('r2_pit', c)
    bs, bf = MB('r2bb'), MB('r2face'); billboard(bs, bf); bs.obj('r2_billboard_steel', c); bf.obj('r2_billboard_face', c)
    k = MB('r2canopy'); canopy(k); k.obj('r2_canopy', c)
    r = rng('r2win'); ac = [ac_mesh(i, n) for i, n in enumerate(('plastic_white', 'metal_grey', 'metal_white', 'plastic_white'))]; A = []
    for key, w, h, br in (('tan', 1.05, 1.8, BR), ('upper', 1.1, 1.85, BR), ('south', 1.5, 2.0, BR2)):
        M = np.array(W[key]); ms = [window_mesh(f'r2w_{key}', w, h, br, fr, st, i) for i, (fr, st) in enumerate((('metal_dark', 0), ('metal_grey', 0), ('metal_green', 1), ('metal_dark', 2), ('metal_grey', 3), ('plastic_white', 0)))]
        instances(f'r2_win_{key}', ms, M, c, r.choice(6, len(M), p=[.30, .24, .12, .14, .10, .10]))
        A += [a @ T(.0, 0, .06) for a in M[(r.random(len(M)) < .035) & (M[:, 2, 3] > 9)]]
    fixed = [(18.35, -65.0, 55.6), (18.35, -70.7, 65.3), (18.35, -75.5, 63.8), (18.35, -66.7, 58.8)]; U = np.array(W['upper'])
    A += [U[np.abs(U[:, :3, 3] - np.array(f)).sum(1).argmin()] @ T(0, 0, .06) for f in fixed]; Sx = np.array(W['south']); A += [Sx[np.abs(Sx[:, :3, 3] - [20.6, -84, 70.5]).sum(1).argmin()] @ T(0, 0, .06) @ S(1.35)]
    instances('r2_ac', ac, np.array(A), c)
    print('[r2] tris', dict(shell=m.ntris, plant=p.ntris, steel=s.ntris, pit=q.ntris, bb=bs.ntris + bf.ntris, canopy=k.ntris), 'windows', {a: len(v) for a, v in W.items()}, 'ac', len(A))
