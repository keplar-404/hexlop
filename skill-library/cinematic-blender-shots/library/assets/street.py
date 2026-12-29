"""Ground, plaza and street furniture.

build()            everything in collection('street') (trees and hedges live in assets/trees.py)
ground_z(x, y)     walking height at a plan position: road 0, sidewalk .15, plaza .15-.60 (use it to stand people / cars)
prop(kind)         cached mesh of one furniture item, base centre at origin: see PROPS at the bottom of this file
"""
from functools import lru_cache
from lib.core import *

WALK = .15; UPPER = .45; PATIO = .60
E = 1e-9


# ================================================================= 2-D polygon tools (convex, CCW)
def _half(P, a, b, inside=True):
    """Clip polygon P by the line a->b; keeps the left side (inside) or the right side."""
    sg = 1 if inside else -1; nx, ny = -(b[1] - a[1]) * sg, (b[0] - a[0]) * sg; out = []; n = len(P)
    d = [(p[0] - a[0]) * nx + (p[1] - a[1]) * ny for p in P]
    for i in range(n):
        j = (i + 1) % n
        if d[i] >= -E: out.append(P[i])
        if (d[i] > E and d[j] < -E) or (d[i] < -E and d[j] > E):
            t = d[i] / (d[i] - d[j]); out.append((P[i][0] + t * (P[j][0] - P[i][0]), P[i][1] + t * (P[j][1] - P[i][1])))
    return out if len(out) > 2 else []


def _area(P): return .5 * sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P)))
def _ccw(P): P = [tuple(map(float, p)) for p in P]; return P if _area(P) > 0 else P[::-1]


def _inter(P, C):
    for i in range(len(C)):
        P = _half(P, C[i], C[(i + 1) % len(C)])
        if not P: return []
    return P


def _minus(P, H):
    out = []
    for i in range(len(H)):
        a, b = H[i], H[(i + 1) % len(H)]; o = _half(P, a, b, False)
        if o and abs(_area(o)) > 1e-4: out.append(o)
        P = _half(P, a, b)
        if not P: break
    return out


def _bb(P): x = [p[0] for p in P]; y = [p[1] for p in P]; return min(x), min(y), max(x), max(y)
def _hit(a, b): return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def rounded(P, radii, n=10):
    """Round the corners of a polygon."""
    out = []; m = len(P)
    for i in range(m):
        r = radii[i]
        if r == 0: out.append(tuple(P[i])); continue
        p = np.array(P[i], float); a = np.array(P[i - 1], float) - p; b = np.array(P[(i + 1) % m], float) - p; a /= np.linalg.norm(a); b /= np.linalg.norm(b)
        h = math.acos(np.clip(a @ b, -1, 1)) / 2; d = r / math.tan(h); bis = (a + b) / np.linalg.norm(a + b); c = p + bis * r / math.sin(h); s, e = p + a * d - c, p + b * d - c
        t0 = math.atan2(s[1], s[0]); dt = (math.atan2(e[1], e[0]) - t0 + math.pi) % (2 * math.pi) - math.pi
        out += [(c[0] + r * math.cos(t0 + dt * k / n), c[1] + r * math.sin(t0 + dt * k / n)) for k in range(n + 1)]
    return out


class Flat:
    """Collects thousands of flat polygons per material, with a rnd per polygon, and emits them vectorised."""
    def __init__(self, seed): self.d = {}; self.r = rng(seed); self.k = 0
    def poly(self, P, z, mat, rnd=None, uv=None):
        """z: number, per-vertex list or callable(x, y)."""
        Z = [z(*p[:2]) for p in P] if callable(z) else (z if hasattr(z, '__len__') else [z] * len(P))
        V = [(p[0], p[1], h) for p, h in zip(P, Z)]; U = [(p[0], p[1]) for p in P] if uv is None else uv
        self.d.setdefault((mat, len(P)), []).append((V, U, self.r.random() if rnd is None else rnd)); return self
    def rect(self, x0, y0, x1, y1, z, mat, rnd=None, swap=False, m=None):
        P = rect(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)); U = [(p[1], p[0]) for p in P] if swap else [tuple(p) for p in P]
        if m is not None: P = [(m[0, 0] * x + m[0, 1] * y + m[0, 3], m[1, 0] * x + m[1, 1] * y + m[1, 3]) for x, y in P]
        return self.poly(P, z, mat, rnd, U)
    def lift(self, base, step=.00035): self.k += 1; return base + (self.k % 12) * step
    def ribbon(self, P, w, z, mat, rnd=None):
        """Thin strip along a polyline; w = width or per-point widths. Mitred."""
        P = np.asarray(P, float)[:, :2]; d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12; n = np.c_[-d[:, 1], d[:, 0]] * (np.asarray(w).reshape(-1, 1) / 2)
        a, b = P + n, P - n; rnd = self.r.random() if rnd is None else rnd
        for i in range(len(P) - 1): self.poly([tuple(b[i]), tuple(b[i + 1]), tuple(a[i + 1]), tuple(a[i])], z, mat, rnd)
        return self
    def out(self, mb):
        for (mat, k), rows in self.d.items():
            V = np.array([r[0] for r in rows], float); n = len(rows); U = np.array([r[1] for r in rows], float); q = np.array([r[2] for r in rows], float)
            nrm = np.cross(V[:, 1] - V[:, 0], V[:, 2] - V[:, 1])[:, 2] < 0; V[nrm] = V[nrm][:, ::-1]; U[nrm] = U[nrm][:, ::-1]
            mb.add(V.reshape(-1, 3), np.arange(n * k).reshape(n, k), mat, U, q)


def tiles(F, region, su, sv, z, mat, org=(0, 0), holes=(), gap=.012, jit=.0, stagger=0, swap=None, pick=None):
    """Slabs / paver panels clipped to a convex region, minus convex holes. pick(i, j, rnd) -> (mat, rnd, swapUV) overrides."""
    R_ = _ccw(region); x0, y0, x1, y1 = _bb(R_); hs = [(h, _bb(h)) for h in map(_ccw, holes)]; hs = [h for h in hs if _hit(h[1], (x0, y0, x1, y1))]; g = gap / 2
    for j in range(math.floor((y0 - org[1]) / sv), math.ceil((y1 - org[1]) / sv)):
        off = org[0] + (stagger * su if j % 2 else 0)
        for i in range(math.floor((x0 - off) / su), math.ceil((x1 - off) / su)):
            a, b = off + i * su, org[1] + j * sv; P = _inter(rect(a + g, b + g, a + su - g, b + sv - g), R_)
            if not P: continue
            ps = [P]; bb = (a, b, a + su, b + sv)
            for H, hb in hs:
                if _hit(hb, bb): ps = [q for p in ps for q in _minus(p, H)]
            rn = F.r.random(); m, sw = mat, (F.r.random() < .5 if swap == 'rand' else bool(swap))
            if pick: m, rn, sw = pick(i, j, rn)
            tl = F.r.normal(0, jit, 3) if jit else (0, 0, 0)
            for p in ps:
                if abs(_area(p)) < .0015: continue
                Z = [(z(*q) if callable(z) else z) + tl[0] * .4 + tl[1] * ((q[0] - a) / su - .5) + tl[2] * ((q[1] - b) / sv - .5) for q in p]
                F.poly(p, Z, m, rn, [(q[1], q[0]) for q in p] if sw else None)


# ================================================================= plan
SWa = _ccw([(-120, -140), (-14.4, -140), (-14.4, -28.6), (-120, -28.6)])
SWb = _ccw([(-120, -28.6), (-14.4, -28.6), (-11.9, -26)] + rounded([(-11.9, -26), (-11.9, -10.6), (-120, -10.6)], [0, 4.6, 0])[1:])
NW = _ccw(rounded(rect(-120, -.6, -12.0, 72), [0, 6.5, 5.5, 0]))
NWW = _ccw(rounded(rect(-120, 98, -12.6, 230), [0, 6, 0, 0]))
SE = _ccw(rounded(rect(10.3, -140, 60, -10.6), [0, 0, 0, 4.2]))
NE = _ccw(rounded(rect(10.0, -.6, 60, 72), [4.5, 0, 0, 4.5]))
NEE = _ccw(rounded(rect(8.0, 98, 60, 230), [4.5, 0, 0, 0]))
WALKS = [SWa, SWb, NW, NWW, SE, NE, NEE]
# plaza (corrected for parallax from the ground plan)
A, B, C, D, E_ = (-37.7, -25.2), (-30.35, -16.0), (-24.5, -16.0), (-24.5, -48.2), (-31.1, -52.6)
Z_UP = _ccw([(-58, -51.6), (-31.4, -51.6), (-24.6, -47.4), (-24.6, -19.2), (-58, -19.2)])
Z_UPN = _ccw([(-58, -19.2), (-41.1, -19.2), (-38.4, -15.6), (-58, -15.6)])
Z_RAMP = _ccw([(-41.1, -19.2), (-32.9, -19.2), (-29.9, -14.6), (-37.6, -14.6)])
Z_PATIO = _ccw([(-35.6, -26.2), (-32.0, -21.9), (-32.0, -50.4), (-35.6, -46.2)])
Z_LOW = _ccw([(-58, -52.3), (-31.0, -52.3), (-34.1, -61.6), (-33.1, -74.6), (-58, -74.6)])
Z_LOW2 = _ccw(rect(-58, -112, -42.0, -74.6))
Z_STAIR = _ccw([(-31.0, -52.6), (-24.3, -48.4), (-24.0, -55.6), (-34.1, -61.6)])
Z_G1 = _ccw([(-34.1, -61.6), (-24.0, -55.6), (-24.0, -64.1), (-33.0, -69.4)])
Z_G2 = _ccw([(-33.0, -69.4), (-24.0, -64.1), (-24.0, -74.6), (-33.0, -74.6)])
PLAZA = [Z_UP, Z_UPN, Z_RAMP, Z_LOW, Z_LOW2, Z_STAIR, Z_G1, Z_G2, _ccw([(-31.4, -51.6), (-24.6, -47.4), (-24.3, -48.4), (-31.0, -52.6)]), _ccw(rect(-58, -52.3, -31.0, -51.6)), _ccw(rect(-29.95, -19.2, -24.6, -15.9)),
         _ccw([(-32.9, -19.2), (-29.95, -19.2), (-29.95, -14.7)])]
BED = _ccw([(-35.9, -27.0), (-33, -20.6), (-30.4, -17), (-24.8, -17), (-24.8, -47.9), (-31.1, -51.4)])


def _in(P, x, y): return all((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= -1e-6 for a, b in zip(P, P[1:] + P[:1]))
def _ramp_z(x, y): return WALK + (UPPER - WALK) * min(1, max(0, (-14.6 - y) / 4.6))


def ground_z(x, y):
    if _in(Z_PATIO, x, y): return PATIO
    if _in(Z_UP, x, y) or _in(Z_UPN, x, y): return UPPER
    if _in(Z_RAMP, x, y): return _ramp_z(x, y)
    return WALK if any(_in(w, x, y) for w in WALKS) else 0.


# kerb ramps: (x, y of kerb-line centre, heading of the way down into the road, width)
RAMPS = [(-11.9, -19.4, 0, 3.2), (-17.6, -10.6, 90, 3.0), (-17.6, -.6, -90, 3.0), (-12.0, 7.4, 0, 3.0), (10.3, -19.4, 180, 3.0), (12.9, -10.6, 90, 0), (12.6, -.6, -90, 0), (10.0, 7.4, 180, 3.0),
         (-12.0, 44, 0, 2.6), (10.0, 44, 180, 2.6), (-12.0, 66.2, 0, 3.0), (-18.6, 72, 90, 2.6), (10.0, 66.2, 180, 3.0), (-18.6, 98, -90, 2.6), (-12.6, 105.0, 0, 2.4), (8.0, 105.0, 180, 2.4)]
RAMPS = [r for r in RAMPS if r[3] > 0]
TREEPITS = [(-13.8, -24.0), (-12.75, -18.8), (-15.9, -66.6), (-35.6, 1.1), (-27.5, -84)] + [(-13.4, y) for y in (110, 124, 137.5, 152, 168, 185, 200)] + [(9.65, y) for y in (108, 143, 158, 174, 192)] + [(x, 100.6) for x in (-46.5, -60, -32, -74)]
GRATES = [(x, y, 1.5, n) for x, y, n in ((-20.6, -40.0, 4), (-20.6, -70, 5), (11.9, -33, 3), (11.7, -56, 4), (-15.4, 26, 5), (-15.6, 51, 4), (12.2, 24, 4), (12.2, 52, 4), (-16.0, 116, 4), (-16.0, 160, 4), (11, 150, 4), (-58.7, 26, 5), (-58.7, 56, 4))]
CELLAR = [(-17.4, 13.2), (-17.4, 33), (-17.5, 59), (13.4, 14), (13.4, 37), (13.3, 63), (13.5, -24), (-17.8, 130), (-17.8, 146), (-64.4, 36), (-64.4, 61), (-58.2, 43)]
# added after the first dailies: pedestrian street beside the retail block, TRIPLE corner, far pavement west of x=-60
PED = rect(-65.6, 3.8, -57.0, 72); PED_POTS = (9.6, 15.4, 21.2, 38.4, 46.0, 52.2, 59.4); FINE2 = [rect(15, -.7, 47, 7.0), rect(-100, 98, -60, 106), rect(-66, -.7, -58, 3.8)]
COVERS = [(-18.5, -20.6), (-19.4, -33.2), (-17.2, -56.2), (-22.1, -63), (12.6, -47.4), (11.6, -71), (-14.2, 18.3), (-14.3, 40), (11.6, 9.4), (11.7, 31), (-23.4, 1.4), (-41.8, 1.9), (-29.6, -12.6), (-45.5, -12.2), (-14.8, 106), (-62.9, 18.6), (-59.6, 33.4), (-62.7, 47.2), (-59.9, 66.2), (19.5, 3.2), (-70.4, 103.6)]


def _ramp_rect(x, y, h, w):
    d = 1.7; m = T(x, y) @ R(h); return _ccw([tuple((m @ np.array([a, b, 0, 1]))[:2]) for a, b in ((-d, -w / 2), (.02, -w / 2), (.02, w / 2), (-d, w / 2))])


# ================================================================= letters
def _arc(cx, cy, rx, ry, a0, a1, n=8): t = np.radians(np.linspace(a0, a1, n)); return [(cx + rx * math.cos(k), cy + ry * math.sin(k)) for k in t]
GL = {'B': [[(0, 0), (0, 1)], [(0, 1), (.3, 1)] + _arc(.3, .76, .3, .24, 90, -90) + [(0, .52)], [(.3, .52)] + _arc(.32, .26, .34, .26, 90, -90) + [(0, 0)]], 'U': [[(0, 1), (0, .28)] + _arc(.32, .28, .32, .28, 180, 360) + [(.64, 1)]],
      'S': [_arc(.32, .74, .30, .26, 30, 270) + _arc(.32, .25, .32, .25, 90, -150)], 'O': [_arc(.33, .5, .33, .5, 0, 360, 17)], 'N': [[(0, 0), (0, 1)], [(0, 1), (.62, 0)], [(.62, 0), (.62, 1)]], 'L': [[(0, 1), (0, 0)], [(0, 0), (.55, 0)]],
      'Y': [[(0, 1), (.32, .48)], [(.64, 1), (.32, .48)], [(.32, .5), (.32, 0)]], 'T': [[(0, 1), (.64, 1)], [(.32, 1), (.32, 0)]], 'A': [[(0, 0), (.32, 1)], [(.32, 1), (.64, 0)], [(.12, .34), (.52, .34)]], 'X': [[(0, 0), (.64, 1)], [(0, 1), (.64, 0)]], 'I': [[(.05, 0), (.05, 1)]]}


def word(F, s, x, y, w, h, stroke, z, mat, head=180):
    """Road text centred on x, base at y, letters w wide, h tall, up-direction = heading."""
    adv = w * 1.42; tot = adv * (len(s) - 1) + w; a = math.radians(head); c_, s_ = math.cos(a), math.sin(a)
    for i, ch in enumerate(s):
        for st in GL[ch]:
            P = [(-tot / 2 + i * adv + px / .64 * w, py * h) for px, py in st]; F.ribbon([(x + c_ * u - s_ * v, y + s_ * u + c_ * v) for u, v in P], stroke, F.lift(z, .0003), mat, .55)


def arrow(F, x, y, head, kind, z, mat):
    m = T(x, y) @ R(head); tr = lambda P: [tuple((m @ np.array([a, b, 0, 1]))[:2]) for a, b in P]
    F.poly(tr([(-.09, -1.6), (.09, -1.6), (.09, .5), (-.09, .5)]), z, mat, .6)
    if 'S' in kind: F.poly(tr([(-.38, .5), (.38, .5), (0, 1.7)]), z, mat, .5)
    for s, k in ((1, 'R'), (-1, 'L')):
        if k in kind:
            F.poly(tr([(0, -.2), (s * .7, .18), (s * .7, .42), (0, .06)]), z + .0004, mat, .5); F.poly(tr([(s * .65, -.12), (s * 1.35, .42), (s * .62, .78)]), z, mat, .5)


# ================================================================= ground
def _walk(P, r, n, step, sigma, box):
    """Random walk polyline."""
    p = np.array(P, float); a = r.uniform(0, 6.28); out = [p.copy()]
    for _ in range(n): a += r.normal(0, sigma); p = p + step * np.array([math.cos(a), math.sin(a)]); out.append(p.copy())
    return out


def _kerb(F, b, path, ramps):
    """Granite kerb stones (about 1.8 m long, shorter on curves) with chamfered road edge and lowered pieces at ramps."""
    P = np.array(path, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; r = F.r; t = 0
    at = lambda u: np.array([np.interp(u, s, P[:, 0]), np.interp(u, s, P[:, 1])])
    rr = [_ramp_rect(*k) for k in ramps]
    while t < s[-1] - .05:
        p, q = at(t), at(min(t + .4, s[-1])); tang = q - p; t2 = at(min(t + 1.9, s[-1])) - p; bend = abs(np.cross([*(tang / np.linalg.norm(tang)), 0], [*(t2 / np.linalg.norm(t2)), 0])[2]) > .01
        ln = min(.62 if bend else r.uniform(1.5, 2.3), s[-1] - t); e = at(t + ln - .012); f = at(t + .0); dv = (e - f) / np.linalg.norm(e - f); n = np.array([-dv[1], dv[0]])            # n points into the sidewalk (path is CCW)
        mid = (e + f) / 2 + n * .1; low = any(_in(k, *mid) for k in rr); h = .028 if low else WALK + .012 + r.normal(0, .004); vis = -62 < mid[0] < 20 and -95 < mid[1] < 215
        sec = [(-.02, -.02), (0, h - .025), (.028, h), (.17, h), (.17, -.02)]; V = np.array([[*(x + n * u), v] for x in (f, e) for u, v in sec]); k = len(sec)
        b.add(V, [[i, i + 1, i + 1 + k, i + k] for i in range(k - 1)], 'st_granite', None, None); b.add(V, [list(range(k))[::-1], [i + k for i in range(k)]], 'st_granite', None, .3)
        if vis and not low and r.random() < .5: F.ribbon([f - n * .06, e - n * .06], r.uniform(.12, .34), .0035, 'st_seal', r.random())
        t += ln


def _roads(F, b):
    r = F.r
    for x0, x1, sw in ((-16, 14, False), (-120, -16, True), (14, 140, True)):
        F.rect(x0, -140, x1, 230, 0, 'st_asphalt', .5, sw)
    # -------- hand-placed repairs read off the plan (x0, x1, y0, y1, age)
    P = [(-8.4, -5.6, -66.4, -61.9, .74), (.3, 3.4, -78.4, -65.8, .36), (.45, 1.9, -90, -66.2, .03), (-8.5, -4.6, -90, -68.5, .42), (-3.4, -.7, -56.5, -50.3, .45), (-14.2, -8.6, -60, -57.2, .80), (-8.4, -4.6, -58.8, -54.6, .72), (-14.1, -10, -74.4, -69.7, .25),
         (3.8, 10, -61.9, -56.5, .66), (.6, 3.4, -65.5, -61.9, .78), (-13.3, -10, -40, -24.4, .18), (2.3, 6.7, -29, -25.3, .06), (3.7, 7.4, -37.5, -30.2, .12), (-3.4, -.7, -42, -27.8, .84), (-8.3, -4.7, -47, -24, .60), (-.2, 2.6, -56, -42, .58), (-3.6, -1.1, -27, -24.2, .28),
         (-11.5, -.5, -9.9, -4.2, .20), (-6.9, 0, -6.8, -4.2, .34), (4, 10, -8.8, -6.6, .80), (1.2, 8.6, -3.4, -.2, .62), (-8, -3, 1.4, 3.4, .3), (-5.2, 3, 11.2, 27, .30), (-8.7, -.2, 27.6, 32.4, .10), (1.2, 6.6, 30, 36, .34), (-9, -5.6, 47.6, 58, .26), (-1.5, 3.6, 49, 61, .33),
         (-11, 6, 74.5, 88, .30), (-8.4, 1, 80, 86.5, .42), (-32, -22, -9.4, -6, .62), (-52, -39, -5.6, -3.5, .3), (-58, -50, -9.8, -6, .7), (-20, -13, -4.4, -2.2, .15), (-9, -3, 104, 116, .26), (-2, 3, 122, 131, .4), (-11, -8, 133, 150, .2), (-60, -34, 74, 77, .25), (-45, -24, 86, 90, .5)]
    for _ in range(130):
        w, h = r.uniform(.5, 2.6), r.uniform(.7, 6.5); x, y = r.uniform(-11.5, 6.4), r.uniform(-90, 205)
        if y < -11: x = r.uniform(-14, 8)
        P.append((x, x + w, y, y + h, r.choice([.05, .2, .35, .5, .7, .9]) + r.uniform(0, .08)))
    for _ in range(46):
        w, h = r.uniform(.8, 7), r.uniform(.6, 2.2); s = r.random() < .5; x = r.uniform(-60, -16); y = r.uniform(-10.2, -2) if s else r.uniform(72.5, 95); P.append((x, x + w, y, y + h, r.random()))
    for x0, x1, y0, y1, a in P:                                  # saw-cut outline with small kinks, some with sealed joints
        j = lambda: r.normal(0, .025); xs = np.linspace(x0, x1, max(2, int((x1 - x0) / 1.6) + 1)); ys = np.linspace(y0, y1, max(2, int((y1 - y0) / 1.6) + 1))
        Q = [(x + j() * .4, y0 + j()) for x in xs[:-1]] + [(x1 + j(), y + j() * .4) for y in ys[:-1]] + [(x + j() * .4, y1 + j()) for x in xs[::-1][:-1]] + [(x0 + j(), y + j() * .4) for y in ys[::-1][:-1]]
        z = F.lift(.004); F.poly(Q, z, 'st_patch', a, None if abs(x0) < 14.6 and y1 - y0 > .1 and not (x1 < -15) else [(q[1], q[0]) for q in Q])
        if r.random() < .75: F.ribbon(Q + Q[:2], np.clip(r.normal(.05, .02, len(Q) + 2), .02, .11), .0092, 'st_seal')
    # -------- utility trenches
    for x, y0, y1, w, a in ((-10.9, -90, -27, .75, .1), (-2.2, -90, -24, .6, .3), (6.0, -88, -38, .55, .72), (-7.6, 8, 205, .7, .12), (2.0, 10, 205, .6, .33), (5.2, 14, 74, .55, .08), (-10.9, 100, 205, .6, .4)):
        y = y0
        while y < y1:
            l = min(r.uniform(4, 13), y1 - y); F.rect(x - w / 2 + r.normal(0, .03), y, x + w / 2 + r.normal(0, .03), y + l, F.lift(.004), 'st_patch', min(1, max(0, a + r.normal(0, .1))))
            for s in (-1, 1): F.ribbon([(x + s * w / 2 + r.normal(0, .012), k) for k in np.linspace(y, y + l, int(l / 1.2) + 2)], r.uniform(.03, .07), .0094, 'st_seal')
            y += l + (r.uniform(0, 5) if r.random() < .3 else 0)
    for y, x0, x1, w in ((-13.2, -11, 10, .7), (-39.5, -14, 10, .6), (-62.5, -14, 3.5, .8), (12.6, -12, 7, .6), (38.6, -12, 7, .7), (63, -12, 10, .6), (89.4, -12, 8, .8), (120, -12, 8, .6), (-8.9, -60, -22, .6), (-2.6, -60, -22, .5), (80.5, -60, -20, .7)):
        F.rect(x0, y, x1, y + w, F.lift(.0045), 'st_patch', r.choice([.04, .2, .55, .8]), True)
        for s in (0, w): F.ribbon([(k, y + s + r.normal(0, .015)) for k in np.linspace(x0, x1, int((x1 - x0) / 1.3) + 2)], r.uniform(.03, .07), .0094, 'st_seal')
    # -------- tar-sealed cracks: branching random walks
    spots = [(r.uniform(-13.5, 9.5), r.uniform(-90, -12)) for _ in range(110)] + [(r.uniform(-11.5, 7), r.uniform(0, 205)) for _ in range(150)] + [(r.uniform(-60, -15), r.uniform(-10, -1)) for _ in range(45)] + [(r.uniform(-60, 10), r.uniform(73, 97)) for _ in range(50)]
    for p in spots:
        n = int(r.integers(6, 26)); W = _walk(p, r, n, .28, .42, None); w = np.interp(np.arange(n + 1), [0, n * .3, n], [.02, r.uniform(.035, .075), .012]) * r.uniform(.8, 1.25, n + 1); F.ribbon(W, w, F.lift(.0062, .0002), 'st_seal')
        if r.random() < .5: k = int(n * r.uniform(.2, .7)); W2 = _walk(W[k], r, int(n * .6) + 2, .24, .45, None); F.ribbon(W2, np.linspace(.04, .012, len(W2)), F.lift(.0064, .0002), 'st_seal')
    # -------- oil, spills, tyre grime (soft alpha blobs)
    lanes = [-11.8, -6.6, -2.4, 1.5, 5.6]
    for _ in range(620):
        y = r.uniform(-90, 205); x = r.choice(lanes) + r.normal(0, .35); s = abs(r.normal(.35, .35)) + .12; l = s * r.uniform(1, 4.5); z = F.lift(.0118, .0003)
        F.poly([(x - s / 2, y), (x + s / 2, y), (x + s / 2, y + l), (x - s / 2, y + l)], z, 'st_blob', r.random(), [(0, 0), (1, 0), (1, 1), (0, 1)])
    for _ in range(170):
        s = r.random() < .5; x = r.uniform(-60, -15); y = r.choice([-9.2, -6.9, -4.4, -2.0]) if s else r.uniform(74, 96); a = abs(r.normal(.4, .3)) + .15; F.poly(rect(x, y - a / 2, x + a * r.uniform(1, 4), y + a / 2), F.lift(.0118, .0003), 'st_blob', r.random(), [(0, 0), (1, 0), (1, 1), (0, 1)])


def _markings(F):
    r = F.r; W, Y = 'st_paint_white', 'st_paint_yellow'; z = .0105

    def vline(x, y0, y1, w=.12, mat=W, dash=None, wear=.35):
        y = y0
        while y < y1:
            on, off = dash or (r.uniform(2, 4), 0); e = min(y + on, y1); F.rect(x - w / 2 + r.normal(0, .004), y, x + w / 2 + r.normal(0, .004), e, z, mat, np.clip(wear + r.normal(0, .22), 0, 1)); y = e + off
    def hline(y, x0, x1, w=.12, mat=W, dash=None, wear=.35):
        x = x0
        while x < x1:
            on, off = dash or (r.uniform(2, 4), 0); e = min(x + on, x1); F.rect(x, y - w / 2 + r.normal(0, .004), e, y + w / 2 + r.normal(0, .004), z, mat, np.clip(wear + r.normal(0, .22), 0, 1)); x = e + off
    def ladder(x0, x1, y0, y1, pitch=.84, w=.38, wear=.5, horiz=False):
        n = round(((y1 - y0) if horiz else (x1 - x0)) / pitch)
        for i in range(n):
            s = (y0 if horiz else x0) + (i + .5) * pitch; q = np.clip(wear + r.normal(0, .2), 0, 1); L0, L1 = (x0, x1) if horiz else (y0, y1); k = L0 + r.normal(0, .04)
            while k < L1 - .1:                                   # bars were repainted in short runs that never quite line up
                e = min(k + r.uniform(1.0, 3.2), L1 + r.normal(0, .04)); d = r.normal(0, .012)
                F.rect(*((k, s - w / 2 + d, e, s + w / 2 + d) if horiz else (s - w / 2 + d, k, s + w / 2 + d, e)), z, W, np.clip(q + r.normal(0, .12), 0, 1)); k = e + (r.uniform(.03, .16) if r.random() < .7 else 0)
    # south avenue
    vline(-8.75, -90, -23.4, .13, dash=(.75, .28), wear=.45); [vline(-4.4 + s, -90, -23.4, .11, Y, wear=.5) for s in (-.15, .15)]; vline(-.5, -90, -23.4, .16, wear=.6); vline(3.6, -90, -23.4, .12, wear=.6); vline(7.6, -90, -23.4, .11, wear=.4)
    vline(-12.2, -90, -42, .10, dash=(.6, .6), wear=.2)
    for y in np.arange(-86, -33, 5.4): F.ribbon([(3.7, y + 3.4), (7.5, y + .5), (10.1, y - 1.5)], .11, z + .0004, W, r.uniform(.1, .5))
    hline(-15.75, -11.6, 10.1, .38, wear=.55); hline(-23.35, -4.1, 7.4, .34, wear=.5); ladder(-11.75, 10.1, -22.5, -16.4, wear=.45)
    # cross street A
    for y, d in ((-3.35, None), (-5.85, (3, .5)), (-8.35, None)): hline(y, -75, -22.6, .12, dash=d, wear=.45)
    for y, d in ((-3.35, (3, 3)), (-7, (3, 3))): hline(y, 15, 75, .12, dash=d)
    ladder(-21.3, -14.0, -9.9, -1.1, wear=.5, horiz=True); ladder(10.9, 14.2, -9.9, -1.1, wear=.3, horiz=True); F.rect(-23.2, -9.9, -22.8, -1.0, z, W, .5)
    for x in np.arange(-11, 10, 2.1): F.rect(x, -11.15, x + 1.0, -11.0, z, W, .1)
    # north avenue
    ladder(-11.8, 7.3, 5.0, 10.2, wear=.55); hline(3.3, -11.8, 7.2, .35, wear=.45)
    for x, d, w in ((-9.2, (2, .35), .12), (-1.75, None, .14), (2.45, (3, 2.2), .13), (6.15, (2, .4), .12)): vline(x, 10.8, 66.4, w, dash=d, wear=.5)
    for s in (-.15, .15): vline(-5.45 + s, 11.8, 65.4, .11, Y, wear=.5); vline(-5.75 + s, 98.5, 205, .11, Y, wear=.5)
    hline(11.3, -11.8, -5.8, .34, wear=.5); hline(66.0, -5.1, 7.2, .34, wear=.5); ladder(-11.8, 7.2, 41.2, 47, wear=.4); ladder(-11.8, 9.6, 67.2, 73.0, wear=.45); hline(74.2, -11.8, 9.6, .35)
    ladder(-12.2, 7.8, 90.6, 96.8, wear=.5); hline(97.75, -12.3, -6.0, .34, wear=.45); ladder(-19.4, -13.2, 74, 96, wear=.4, horiz=True); ladder(8.6, 12.4, 74, 96, wear=.3, horiz=True)
    for x, d in ((-9.4, (3, 3)), (-1.5, (3, 3)), (2.5, (3, 3)), (6.1, (2, .4))): vline(x, 98.5, 205, .13, dash=d, wear=.5)
    # two-way cross street B: double yellow
    for s in (-.16, .16): hline(84.8 + s, -75, -20.6, .12, Y, wear=.55); hline(84.8 + s, 13, 60, .12, Y, wear=.5)
    for y in (79.0, 90.6): hline(y, -75, -20.6, .12, dash=(3, 3))
    F.rect(-20.6, 85.2, -20.2, 97.2, z, W, .5)
    # pedestrian extension on the right of the north avenue, hatched tapers
    for y0, y1 in ((13.6, 40.4), (47.8, 66)):
        F.rect(7.35, y0, 9.98, y1, .0075, 'st_paint_tan', .5); vline(7.3, y0, y1, .22, wear=.65); hline(y0, 7.2, 10, .2); hline(y1, 7.2, 10, .2)
    for k in np.arange(10.6, 13.2, .62): F.ribbon([(7.3, k + .9), (9.95, k)], .18, F.lift(z, .0003), W, .4)
    for k in np.arange(-29.4, -23.6, .75): F.ribbon([(7.7, k + 1.2), (10.1, k)], .17, F.lift(z, .0003), W, .45)
    vline(7.6, -29.5, -23.5, .2, wear=.5)
    # words and arrows: traffic comes towards camera left of the double yellow, away from it on the right
    for y in (-33, 27, 118, 160): word(F, 'BUS', -10.9 if y > 0 else -11.6, y, .62, 2.4, .17, z, W); word(F, 'ONLY', -10.9 if y > 0 else -11.6, y - 4.0, .48, 2.4, .15, z, W)
    word(F, 'TAXI', -10.9, 57, .46, 2.4, .15, z, W)
    arrow(F, -6.6, -29.5, 180, 'S', z, W)
    for x, k in ((-2.45, 'SL'), (1.55, 'SR')): arrow(F, x, -27.6, 0, k, z, W); arrow(F, x, -60, 0, 'S', z, W)
    arrow(F, -7.35, 16.0, 180, 'SL', z, W); arrow(F, -10.8, 15.4, 180, 'SR', z, W)
    for x, k in ((-3.6, 'SL'), (.25, 'S'), (4.4, 'SR')): arrow(F, x, 61.5, 0, k, z, W); arrow(F, x, 20, 0, 'S', z, W)
    for x, k in ((-7.6, 'SL'), (-11.0, 'SR')): arrow(F, x, 102.5, 180, k, z, W)
    for y, h in ((-4.6, -90), (-7.1, -90)): arrow(F, -27.5, y, h, 'S', z, W)
    for x, y in ((-5.9, -77), (1.6, -64), (.6, -7.7), (-6.4, 36), (2.6, 55), (-8.1, -44.5), (-3.2, 81), (-3, 134)):      # square utility vaults with a pale collar
        for a, b, c, d in ((-.75, -.75, .75, -.52), (-.75, .52, .75, .75), (-.75, -.52, -.52, .52), (.52, -.52, .75, .52)): F.rect(x + a, y + b, x + c, y + d, .0122, 'st_patch', .97)
        F.rect(x - .5, y - .5, x + .5, y + .5, .0126, 'manhole', .5)


def _walks(F, b):
    r = F.r; holes = list(PLAZA) + [_ramp_rect(*k) for k in RAMPS]
    holes += [rect(x - .75, y - .75, x + .75, y + .75) for x, y in TREEPITS] + [rect(x - .75, y - n * .46, x + .75, y + n * .46) for x, y, w, n in GRATES] + [rect(x - .8, y - .9, x + .8, y + .9) for x, y in CELLAR] + [rect(x - .42, y - .42, x + .42, y + .42) for x, y in COVERS]
    fine = [rect(-58, -90, -11, -10.4), rect(-58, -.7, -11.9, 3.8), rect(-25, 3.8, -11.9, 72), rect(-58, 66, -25, 72), rect(-60, 98, -12.5, 106), rect(-36, 106, -12.5, 210), rect(10, -90, 18.2, -10.5), rect(9.9, -.7, 15, 72), rect(8, 98, 18, 210)]
    for W in WALKS:
        for f in fine:
            q = _inter(_ccw(f), W)
            if q: tiles(F, q, 1.52, 1.52, WALK, 'st_slab', (-11.9 - .17, -10.6 - .17), holes, .016, .004)
        tiles(F, W, 9.5, 9.5, WALK - .003, 'st_slab', holes=holes + fine + [PED] + FINE2, gap=.0)
    # dust / dirt bed seen through the joints
    for W in WALKS:
        ps = [W]
        for H in map(_ccw, holes): ps = [q for p in ps for q in _minus(p, H)]
        for p in ps: F.poly(p, WALK - .022, 'st_seal', .5)
    # replaced bright flags on the plaza-side sidewalk, gum, stains
    for x, y, a, c in ((-18.1, -27.9, 3.0, 4.4), (-18.0, -33.9, 3.0, 5.8), (-17.6, -50.4, 2.6, 5.9), (-20.2, -58.5, 2.8, 4.2)): F.rect(x - a / 2, y - c / 2, x + a / 2, y + c / 2, WALK + .006, 'st_slab', .02)
    zones = [(-23, -15, -88, -12, 1500), (-22, -12.6, -24, -12, 350), (10.8, 13.3, -88, -12, 500), (-17.8, -12.5, 8, 70, 900), (10.3, 14.3, 2, 70, 500), (-55, -19, 0, 3.4, 500), (-19, -13, 104, 205, 500), (8.4, 13, 104, 205, 350), (-50, -34, -50, -28, 350), (-50, -34, -74, -53, 350)]
    for x0, x1, y0, y1, n in zones:
        for _ in range(n // 2):
            x, y, s = r.uniform(x0, x1), r.uniform(y0, y1), r.uniform(.016, .04); gz = ground_z(x, y)
            F.poly([(x + s * math.cos(k) * r.uniform(.8, 1.2), y + s * math.sin(k) * r.uniform(.8, 1.2)) for k in np.arange(6) * math.pi / 3], gz + .0075, 'st_seal', .3)
        for _ in range(n // 9):
            x, y, s = r.uniform(x0, x1), r.uniform(y0, y1), r.uniform(.25, 1.1); F.poly(rect(x - s / 2, y - s / 2, x + s / 2, y + s / 2), ground_z(x, y) + F.lift(.009, .0003), 'st_blob', r.uniform(0, .55), [(0, 0), (1, 0), (1, 1), (0, 1)])
    # litter, receipts, fallen leaves under the trees, gutter puddles
    for x0, x1, y0, y1, n in zones:
        for _ in range(n // 6):
            x, y, s = r.uniform(x0, x1), r.uniform(y0, y1), r.uniform(.04, .13); m = T(x, y) @ R(r.uniform(0, 360)); F.rect(-s, -s * .6, s, s * .6, ground_z(x, y) + F.lift(.013, .0004), str(r.choice(['st_c_white', 'st_c_cream', 'st_c_brown', 'st_text', 'st_c_red', 'st_c_yellow'], p=[.3, .25, .2, .15, .05, .05])), None, False, m)
    for x, y in TREEPITS + [(-44.6, -29)]:
        for _ in range(70):
            a, d, s = r.uniform(0, 6.28), abs(r.normal(0, 2.2)) + .2, r.uniform(.05, .085); u, v = x + d * math.cos(a), y + d * math.sin(a); m = T(u, v) @ R(r.uniform(0, 360)); F.poly([tuple((m @ np.array([i * s, j * s, 0, 1]))[:2]) for i, j in ((-1, 0), (0, -.45), (1, 0), (0, .45))], ground_z(u, v) + F.lift(.014, .0004), 'st_leaf')
    for x, y, w, l in ((-13.9, -44.6, .8, 2.8), (-13.9, -76.4, .9, 3.4), (9.8, -41, .8, 3.2), (9.7, -64, .9, 4), (-11.5, 16, .8, 4.5), (-11.4, 50, .9, 3.6), (7.0, 70, .8, 1.6), (-34, -10.1, 4.2, .8), (-33, -1.1, 5, .8), (-12.0, 114, .9, 4), (7.4, 114, .9, 3.5), (-3, -34.5, 1.1, 1.8), (1.8, 88, 1.6, 1.3)):
        k = np.arange(14) * 2 * math.pi / 14; q = r.uniform(.8, 1.15, (14, 2)); P = np.c_[np.cos(k), np.sin(k)] * q      # UV = distance from the centre, the shader fades the pool out before the polygon ends
        for grow, z, m in ((1.5, .0133, 'st_damp'), (1.1, .0137, 'st_puddle')): F.poly([(x + w * grow * i, y + l * grow * j) for i, j in P], z, m, .5, [tuple(v) for v in P])
    # kerbs
    path = [(-14.4, -140), (-14.4, -28.6), (-11.9, -26)] + rounded([(-11.9, -26), (-11.9, -10.6), (-120, -10.6)], [0, 4.6, 0])[1:]
    _kerb(F, b, path, RAMPS)
    for W, lim in ((NW, lambda p: p[0] > -119), (NWW, None), (SE, None), (NE, None), (NEE, None)):
        P = W + W[:1]
        if W is NW: P = [(-120, -.6)] + rounded([(-120, -.6), (-12, -.6), (-12, 72), (-120, 72)], [0, 6.5, 5.5, 0])[1:-1] + [(-120, 72)]
        elif W is NWW: P = [(-120, 98)] + rounded([(-120, 98), (-12.6, 98), (-12.6, 230)], [0, 6, 0])[1:]
        elif W is SE: P = rounded([(60, -10.6), (10.3, -10.6), (10.3, -140)], [0, 4.2, 0])
        elif W is NE: P = rounded([(60, 72), (10, 72), (10, -.6), (60, -.6)], [0, 4.5, 4.5, 0])
        elif W is NEE: P = rounded([(8, 230), (8, 98), (60, 98)], [0, 4.5, 0])
        _kerb(F, b, P, RAMPS)
    # ramps with flares and tactile plates
    for x, y, h, w in RAMPS:
        m = T(x, y) @ R(h); q = lambda a, c: tuple((m @ np.array([a, c, 0, 1]))[:2]); lo, hi = .03, WALK; i = w / 2 - .45
        F.poly([q(-1.7, -i), q(-.16, -i), q(-.16, i), q(-1.7, i)], [hi, lo, lo, hi], 'st_slab', .95); F.poly([q(-1.7, -w / 2), q(-.16, -w / 2), q(-.16, -i), q(-1.7, -i)], [hi, hi, lo, hi], 'st_slab', .7); F.poly([q(-1.7, i), q(-.16, i), q(-.16, w / 2), q(-1.7, w / 2)], [hi, lo, hi, hi], 'st_slab', .6)
        z = lambda a: lo + (hi - lo) * (-.16 - a) / 1.54 + .008
        for k in np.arange(-i + .02, i - .3, .61): F.poly([q(-.86, k), q(-.24, k), q(-.24, k + .59), q(-.86, k + .59)], [z(-.86), z(-.24), z(-.24), z(-.86)], 'st_tactile', None, [(0, 0), (.62, 0), (.62, .59), (0, .59)])
    # tree pits: soil, cobble edge, low guard
    for x, y in TREEPITS:
        F.rect(x - .6, y - .6, x + .6, y + .6, WALK - .03, 'soil', None)
        for k in range(4):
            m = T(x, y) @ R(90 * k)
            for i in range(7): b.box((.60, -.74 + i * .205, 0), (.74, -.555 + i * .205, WALK + .004 + r.normal(0, .004)), 'st_granite', .006, m)
    for x, y in COVERS: b.box((x - .40, y - .40, 0), (x + .40, y + .40, WALK + .004), 'manhole', .01); F.rect(x - .42, y - .42, x + .42, y + .42, WALK - .02, 'st_seal')
    for x, y in CELLAR:
        F.rect(x - .8, y - .9, x + .8, y + .9, WALK - .02, 'st_seal')
        for s in (-1, 1): b.box((x - .78, y + (0.012 if s > 0 else -.88), WALK - .01), (x + .78, y + (.88 if s > 0 else -.012), WALK + .016), 'st_iron', .006); b.beam((x - .3, y + s * .16, WALK + .022), (x - .16, y + s * .16, WALK + .022), .02, .012, 'metal_alu')
        b.tube([(x - .72, y - .86, WALK), (x - .72, y - .86, WALK + .05)], .015, 'metal_dark', 5)


def _walks_extra(F, b):
    """Paving, drain, grime and litter of PED and FINE2. Own random stream, so nothing laid before it moves."""
    keep, F.r = F.r, rng('walks2'); r = F.r
    holes = [_ramp_rect(*k) for k in RAMPS] + [rect(x - .75, y - .75, x + .75, y + .75) for x, y in TREEPITS] + [rect(x - .75, y - n * .46, x + .75, y + n * .46) for x, y, w, n in GRATES] + [rect(x - .8, y - .9, x + .8, y + .9) for x, y in CELLAR] + [rect(x - .42, y - .42, x + .42, y + .42) for x, y in COVERS]
    for W in (NW, NWW, NE):
        for f in FINE2:
            q = _inter(_ccw(f), W)
            if q: tiles(F, q, 1.52, 1.52, WALK, 'st_slab', (-12.07, -10.77), holes, .016, .004)
    fine = [rect(-58, 66, -25, 72)]; q = _inter(_ccw(PED), NW); parts = _minus(q, _ccw(fine[0]))
    for P in parts:
        tiles(F, P, 2.866, 2.72, WALK, 'st_paver_grey', (-65.6, 3.8), holes, .30, .003, swap='rand')          # grey panels
        ps = [P]
        for H in map(_ccw, holes): ps = [k for p in ps for k in _minus(p, H)]
        for k in ps: F.poly(k, WALK - .004, 'st_paver_dark')                                                 # dark soldier bands between them
    dx = -61.3; b.box((dx - .17, 4.2, WALK - .02), (dx + .17, 71.6, WALK + .006), 'st_granite')
    for y in np.arange(4.3, 71.5, .17): F.rect(dx - .10, y, dx + .10, y + .06, WALK + .0075, 'interior_dark')
    for x0, x1, y0, y1, n in ((-65.2, -57.4, 4, 71.5, 1300), (14.4, 24, -.2, 6.6, 380), (-92, -60, 98.6, 105, 900)):
        for _ in range(n // 2):
            x, y, s = r.uniform(x0, x1), r.uniform(y0, y1), r.uniform(.016, .04); F.poly([(x + s * math.cos(k) * r.uniform(.8, 1.2), y + s * math.sin(k) * r.uniform(.8, 1.2)) for k in np.arange(6) * math.pi / 3], WALK + .0078, 'st_seal', .3)
        for _ in range(n // 8):
            x, y, s = r.uniform(x0, x1), r.uniform(y0, y1), r.uniform(.3, 1.5); F.poly(rect(x - s / 2, y - s / 2, x + s / 2, y + s / 2), WALK + F.lift(.009, .0003), 'st_blob', r.uniform(0, .6), [(0, 0), (1, 0), (1, 1), (0, 1)])
        for _ in range(n // 6):
            x, y, s = r.uniform(x0, x1), r.uniform(y0, y1), r.uniform(.04, .13); F.rect(-s, -s * .6, s, s * .6, WALK + F.lift(.013, .0004), str(r.choice(['st_c_white', 'st_c_cream', 'st_c_brown', 'st_text', 'st_c_red', 'st_c_yellow'], p=[.3, .25, .2, .15, .05, .05])), None, False, T(x, y) @ R(r.uniform(0, 360)))
    F.r = keep


def _plaza(F, b):
    r = F.r
    def field(i, j, rn):                                          # 4.8 m panels: herringbone direction flips, dark bands between
        return 'st_paver_red', rn, (i + j) % 2 == 0
    def panels(reg, z, org, s=4.8, band=.41, holes=()):
        tiles(F, reg, s, s, z, 'st_paver_red', org, holes, band, 0, 0, pick=field); g = band / 2
        x0, y0, x1, y1 = _bb(reg); zz = (lambda x, y: z(x, y) - .003) if callable(z) else z - .003
        for k in range(math.floor((x0 - org[0]) / s), math.ceil((x1 - org[0]) / s) + 1):
            q = _inter(rect(org[0] + k * s - g, y0, org[0] + k * s + g, y1), reg)
            for p in ([q] if q else []):
                for h in map(_ccw, holes): p = p if not _minus(p, h) else p
                F.poly(p, zz, 'st_paver_dark', None, [(a[1], a[0]) for a in p])
        for k in range(math.floor((y0 - org[1]) / s), math.ceil((y1 - org[1]) / s) + 1):
            p = _inter(rect(x0, org[1] + k * s - g, x1, org[1] + k * s + g), reg)
            if p: F.poly(p, (lambda x, y: zz(x, y) - .002) if callable(zz) else zz - .002, 'st_paver_dark')
    panels(Z_UP, UPPER, (-35.6, -51.6)); panels(Z_UPN, UPPER, (-35.6, -51.6)); tiles(F, Z_RAMP, 1.24, 1.24, _ramp_z, 'st_paver_hex', (-38, -14.6), gap=.012)
    panels(Z_LOW, WALK, (-39.8, -52.3)); panels(Z_LOW2, WALK, (-39.8, -52.3)); tiles(F, Z_STAIR, 1.24, 1.24, WALK, 'st_paver_grey', (-31, -52), gap=.01)
    tiles(F, Z_G1, 2.48, 2.48, WALK, 'st_paver_grey', (-34, -61), gap=.012, swap='rand'); tiles(F, Z_G2, 2.5, 2.5, WALK, 'st_paver_hex', (-33, -69), gap=.012)
    # grey service apron around the stands and the oval kiosk, with pale inlay lines
    F.poly(_ccw([(-48.4, -31.2), (-42.8, -31.2), (-38.0, -39.9), (-48.4, -39.9)]), UPPER + .006, 'st_paver_grey', .4); F.ribbon([(-48.4, -39.9), (-38, -39.9)], .12, UPPER + .009, 'st_bench_stone', .6)
    # step line y = -51.4 (two risers) and its dark nosing
    for k, (y, z) in enumerate(((-51.6, UPPER), (-51.95, UPPER - .15))):
        x = -58.
        while x < -31.4: l = min(r.uniform(1.8, 2.4), -31.4 - x); b.box((x + .006, y - .36, 0), (x + l - .006, y + .02, z + .004), 'st_paver_dark', .012); b.box((x + .006, y - .372, z - .03), (x + l - .006, y - .34, z + .007), 'metal_dark'); x += l
    # patio platform
    P = Z_PATIO; b.prism(P, .2, PATIO, 'st_wall_brick', top=False); panels(P, PATIO + .002, (-35.6, -50.4), 3.6, .3)
    for a, c in ((P[0], P[1]), (P[1], P[2]), (P[2], P[3]), (P[3], P[0])):
        if a[0] > -32.1 and c[0] > -32.1: continue
        b.beam((*a, PATIO - .05), (*c, PATIO - .05), .30, .12, 'st_granite', bevel=.012)
    # ---- planter walls: brick body, wide coping in short lengths
    def wall(P, Q, w0, z0, z1, side=1, cope=.10, over=.04, z1b=None, w1=None, seg=.92, body='st_wall_brick', cap='st_coping'):
        """Straight wall P->Q; thickness to the left (side=1) or right; optional sloping top z1->z1b."""
        P, Q = np.array(P, float), np.array(Q, float); L = np.linalg.norm(Q - P); d = (Q - P) / L; n = np.array([-d[1], d[0]]) * side; z1b = z1 if z1b is None else z1b; w1 = w0 if w1 is None else w1
        def hexa(a, c, o0, o1, o0b, o1b, za, zc, zb0, mt, rn):
            V = [[*(P + d * a + n * o0), zb0], [*(P + d * c + n * o0b), zb0], [*(P + d * c + n * o1b), zb0], [*(P + d * a + n * o1), zb0]]; T_ = [[*v[:2], z] for v, z in zip(V, (za, zc, zc, za))]; Fc = np.array([[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]); b.add(V + T_, Fc if side > 0 else Fc[:, ::-1], mt, None, rn)
        hexa(0, L, 0, w0, 0, w1, z1 - cope, z1b - cope, z0, body, None); m = max(1, round(L / seg))
        for i in range(m):
            a, c = L * i / m, L * (i + 1) / m; W = lambda t: w0 + (w1 - w0) * t / L; Z = lambda t: z1 + (z1b - z1) * t / L
            V = np.array([[*(P + d * t + n * o), Z(t) + h] for h in (-cope, 0) for t, o in ((a + .004, -over), (c - .004, -over), (c - .004, W(c) + over), (a + .004, W(a) + over))]); Fc = np.array([[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]])
            u0, u1 = a, c; uv = np.zeros((5, 4, 2)); uv[:, :, 0] = [u0, u1, u1, u0]; uv[:4, 2:, 1] = cope; uv[4] = [[0, u0], [0, u1], [W(c), u1], [W(a), u0]]
            b.add(V, Fc if side > 0 else Fc[:, ::-1], cap, uv if side > 0 else uv[:, ::-1], r.random())
    top = 1.72
    wall(C, D, 1.28, .1, top, -1); wall(D, E_, 1.28, .1, top, -1); wall((-31.35, -16.0), (C[0] + .0, C[1]), .62, .1, top, -1)
    b.prism(_ccw([D, (D[0] - 1.32, D[1] + .0), (D[0] - 1.32, D[1] + .72), (D[0], D[1] + .6)]), .1, top - .004, 'st_wall_brick', top_mat='st_coping')
    wall(A, B, .42, .1, 1.95, 1, seg=1.1); wall((A[0] + .62, A[1] + .0), (B[0] - .35, B[1] - 1.25), .62, .2, .98, 1, seg=1.3, cap='st_paver_grey')               # NW wall with a long ledge bench on the inner side
    for t in np.linspace(.04, .96, 9): p = np.array(A) * (1 - t) + np.array(B) * t; b.box((p[0] - .12, p[1] - .02, 1.955), (p[0] + .12, p[1] + .30, 1.99), 'metal_dark', .01)                                  # skate stops
    b.prism([(-30.28, -50.2), (-25.7, -47.6), (-25.7, -16.5), (-30.28, -16.5)], .5, 1.46, 'soil')
    b.box((-30.42, -50.6, .5), (-30.22, -16.6, 1.60), 'st_granite', .02)
    # pale stone bench strip between patio and hedge
    y = -21.3
    while y > -50.2:
        l = 2.35; y1 = y - l; s = min(1, max(0, (y1 + 51.5))); b.box((-32.02, max(y1, -50.9) + .007, .92), (-30.44, y - .007, 1.06), 'st_bench_stone', .018); b.box((-31.9, max(y1, -50.9), .5), (-30.5, y, .92), 'st_wall_brick', 0, None, .4, 'Zz'); y = y1
    b.box((-32.05, -37.75, 1.06), (-30.4, -37.6, 1.30), 'metal_dark', .01)
    for y in np.arange(-24, -50, -4.7): b.box((-32.0, y - .025, 1.06), (-31.4, y + .025, 1.11), 'metal_alu', .005)
    for y in np.arange(-18, -47, -3.1): b.cyl((-25.95, y, 1.46), (-25.95, y, 1.62), .07, 'metal_dark', 8)                              # up-lights in the bed
    # ---- north-west beds
    wall((-53, -15.2), (-39.0, -15.2), .42, .1, 1.38, -1, seg=1.2); wall((-38.25, -15.2), (-43.9, -22.9), 1.0, .1, 2.35, -1, z1b=1.0, w1=.5, seg=.9); wall((-38.25, -15.2), (-39.05, -15.2), .42, .1, 1.6, 1)
    for lo, hi in (((-52.7, -24.7, .3), (-49.3, -24.35, 1.12)), ((-49.6, -24.35, .3), (-49.3, -15.6, 1.12))): b.box(lo, hi, 'st_granite', .02)
    b.box((-52.7, -24.4, .3), (-49.5, -15.6, 1.04), 'soil')
    # ---- terrace, steps and railings south-east of the planter
    d = np.array([E_[0] - D[0], E_[1] - D[1]]); d /= np.linalg.norm(d); n = np.array([d[1], -d[0]]); n = n if n[1] < 0 else -n; ang = math.degrees(math.atan2(d[1], d[0])); o = np.array([-26.0, -50.9])
    M = np.eye(4); M[:2, 0] = -d; M[:2, 1] = -n; M[:2, 3] = o                                                                        # local +x = towards the street, -y = towards camera
    for k in range(3): b.box((-4.4 + .0, -1.55 - k * .36, 0), (1.5, -.9 + (.0 if k else 1.2), WALK + .15 * (3 - k) - .01), 'st_paver_grey', .012, M)
    b.box((-3.1, -5.2, 0), (.9, -2.35, WALK + .16), 'st_wall_brick', .0, M); m2 = M; F2 = [tuple((M @ np.array([x, y, 0, 1]))[:2]) for x, y in rect(-3.1, -5.2, .9, -2.35)]
    F.poly(F2, WALK + .165, 'st_coping', .9)
    for x0, y0, y1 in ((-3.1, -5.1, -1.0), (.9, -5.1, -1.0), (-1.1, -5.1, -1.0)):
        for hgt in (.55, 1.0): b.tube([(M @ np.array([x0, yy, WALK + hz, 1]))[:3] for yy, hz in ((y0, .18), (y0, hgt + .16), (y1, hgt + .45), (y1, .42))], .028, 'metal_alu', 7)
    for p, q, h in (((-34.1, -61.6), (-24.15, -55.75), 1.12), ((-32.9, -69.3), (-24.1, -64.2), .98)):
        wall(p, q, .42, 0, h, -1, seg=1.05); p, q = np.array(p), np.array(q)
        for t in np.linspace(.06, .94, 8): c = p + (q - p) * t; b.cyl((c[0] + .1, c[1] - .2, h), (c[0] + .1, c[1] - .2, h + .03), .05, 'metal_dark', 8)
    for k in range(7):                                                                                                               # bike-height bollard row between plaza and sidewalk
        F.rect(-23.95, -73 + k * 1.2, -23.75, -72.2 + k * 1.2, WALK + .006, 'st_bench_stone')


def _kiosk(b):
    """Oval glass kiosk: white ring canopy, dark roof, offset lower white hoop (reference: x -42..-38.4, y -38.7..-31.9)."""
    cx, cy, hw, hl, z = -40.35, -35.3, 1.78, 3.42, UPPER; n = 20
    def oval(k, dx=0, dy=0): a = np.linspace(0, np.pi, n); r = hw + k; s = hl - hw; return np.array([(cx + dx + r * math.cos(t), cy + dy + s + r * math.sin(t)) for t in a] + [(cx + dx - r * math.cos(t), cy + dy - s - r * math.sin(t)) for t in a])
    def band(o, i, z0, z1, mt, dx=0, dy=0, rn=.5):
        O, I = oval(o, dx, dy), oval(i, dx, dy); m = len(O); V = np.vstack([np.c_[O, np.full(m, z0)], np.c_[O, np.full(m, z1)], np.c_[I, np.full(m, z1)], np.c_[I, np.full(m, z0)]]); k = np.arange(m); j = (k + 1) % m
        for q in range(4): b.add(V, np.stack([k + q * m, j + q * m, j + (q + 1) % 4 * m, k + (q + 1) % 4 * m], 1), mt, None, rn, q in (0, 2))
    b.prism(oval(.25), z - .1, z + .10, 'st_granite'); b.prism(oval(-.28), z + .1, z + 3.1, 'st_glass_dark', top=False); band(-.2, -.3, z + .1, z + .55, 'metal_dark'); band(-.2, -.3, z + 2.55, z + 3.1, 'metal_dark')
    for p in oval(-.22)[::2]: b.beam((*p, z + .1), (*p, z + 3.1), .06, .06, 'metal_alu')
    band(.06, -.20, z + 3.05, z + 3.62, 'st_c_white'); band(.10, -.16, z + 3.50, z + 3.58, 'st_c_white'); b.prism(oval(-.18), z + 3.2, z + 3.46, 'roof_membrane_grey', top_mat='st_c_black')
    for k in range(5): y = cy - 2.2 + k * 1.1; w = .88 * hw if abs(y - cy) < hl - hw else .66 * hw; b.box((cx - w, y - .012, z + 3.46), (cx + w, y + .012, z + 3.485), 'metal_dark')
    b.box((cx - .3, cy - .25, z + 3.46), (cx + .25, cy + .35, z + 3.72), 'metal_grey', .03); b.cyl((cx + .1, cy - 1.6, z + 3.46), (cx + .1, cy - 1.6, z + 3.75), .16, 'metal_galv', 12)
    band(.62, .40, z + 1.0, z + 1.34, 'st_c_white', .42, -.10); band(.55, .36, z + .82, z + 1.0, 'metal_dark', .42, -.10)                  # leaning rail / counter hoop
    for p in oval(.5, .42, -.1)[1::4]: b.cyl((*p, z), (*p, z + 1.0), .045, 'metal_alu', 8)
    for y in (-36.6, -35.2, -33.8): _ad(b, cx + hw - .235, y, z + .95, z + 2.4, 1.1, 90)


def _stand(b, cx, cy, seed):
    """Long market stand with a slatted blue-white canopy (2.8 x 6.3 m, 3 m tall)."""
    r = rng(seed); z = UPPER; w, l = 1.38, 3.15
    for x in (-w + .08, w - .08):
        for y in (-l + .1, 0, l - .1): b.cyl((cx + x, cy + y, z), (cx + x, cy + y, z + 2.75), .04, 'metal_grey', 8); b.cyl((cx + x, cy + y, z), (cx + x, cy + y, z + .03), .11, 'metal_dark', 10)
        b.beam((cx + x, cy - l, z + 2.72), (cx + x, cy + l, z + 2.72), .06, .10, 'metal_white')
    n = 23
    for i in range(n):                                             # pitched slats, alternate colour
        y = cy - l + (i + .5) * 2 * l / n; h = l / n - .015; mt = 'st_cloth_white' if i % 2 else 'st_cloth_blue'
        for s in (-1, 1): V = [(cx, y - h, z + 3.05), (cx, y + h, z + 3.05), (cx + s * (w + .12), y + h, z + 2.78), (cx + s * (w + .12), y - h, z + 2.78)]; b.add(V, [0, 1, 2, 3] if s < 0 else [3, 2, 1, 0], mt, None, r.random()); b.add([(p[0], p[1], p[2] - .02) for p in V], [3, 2, 1, 0] if s < 0 else [0, 1, 2, 3], mt, None, .3)
    for s in (-1, 1): b.beam((cx, cy + s * l, z + 2.98), (cx, cy + s * (l + .001) + s * .04, z + 2.98), .2, .1, 'metal_white')
    b.beam((cx, cy - l, z + 3.06), (cx, cy + l, z + 3.06), .07, .05, 'metal_white')
    for s in (-1, 1): b.box((cx + s * (w + .12) - .015, cy - l, z + 2.55), (cx + s * (w + .12) + .015, cy + l, z + 2.79), 'st_cloth_white', 0, None, .3)
    b.box((cx - w + .05, cy - l - .02, z + 2.42), (cx + w - .05, cy - l + .02, z + 2.78), 'st_c_maroon', .005)
    b.box((cx - .95, cy - l + .35, z), (cx + .95, cy + l - .35, z + .92), 'st_c_maroon', .03); b.box((cx - 1.05, cy - l + .25, z + .92), (cx + 1.05, cy + l - .25, z + .97), 'wood_plank', .01)
    for _ in range(46): s = r.uniform(.10, .24); x, y = cx + r.uniform(-.85, .85), cy + r.uniform(-l + .5, l - .5); b.cbox((x, y, z + .97 + s / 2), (s * 1.4, s, s), str(r.choice(['st_c_red', 'st_c_white', 'st_c_yellow', 'st_c_green', 'st_c_brown', 'st_c_blue'])), .008, r.uniform(0, 90))


# ================================================================= furniture (base centre at origin, 'front' = +Y unless noted)
def _ad(b, x, y, z0, z1, w, yaw=0):
    """Unit-UV ad panel facing local -Y (yaw turns it), centre x, y."""
    m = T(x, y) @ R(yaw); b.add([(m @ np.array([a, 0, z, 1]))[:3] for a, z in ((-w / 2, z0), (w / 2, z0), (w / 2, z1), (-w / 2, z1))], [0, 1, 2, 3], 'st_poster', np.array([[[0, 0], [1, 0], [1, 1], [0, 1]]], float))


def p_lamp(b):
    """Cobra-head lamp, arm towards +X."""
    b.box((-.24, -.24, 0), (.24, .24, .06), 'metal_dark', .01); b.cyl((0, 0, .05), (0, 0, .95), .15, 'metal_galv_dirty', 8, .12); b.cyl((0, 0, .9), (0, 0, 8.6), .10, 'metal_galv_dirty', 8, .065)
    b.tube([(0, 0, 8.3), (0, 0, 9.3), (.8, 0, 9.75), (2.5, 0, 9.85)], .04, 'metal_galv', 8, .7); b.tube([(0, 0, 7.6), (.5, 0, 8.7), (1.25, 0, 9.72)], .018, 'metal_galv', 5, .3)
    b.box((2.35, -.13, 9.74), (2.62, .13, 9.93), 'metal_grey', .04); b.box((2.6, -.17, 9.78), (3.15, .17, 9.93), 'metal_grey', .05); b.cyl((2.86, 0, 9.80), (2.86, 0, 9.70), .15, 'st_c_cream', 12, .09); b.cyl((2.5, 0, 9.93), (2.5, 0, 10.0), .05, 'metal_dark', 8)
    for z in (2.6, 2.95): b.cbox((0, .14, z), (.32, .012, .26), 'st_c_white', .0); b.cbox((0, .15, z), (.24, .012, .12), 'st_c_red' if z < 2.8 else 'st_c_green')
    b.box((-.09, -.17, 1.2), (.09, -.09, 1.6), 'metal_grey', .01)


def _head(b, x, y, z, n=3, lit=0, yaw=0):
    m = T(x, y, z) @ R(yaw); b.box((-.17, -.12, -.36 * n / 2), (.17, .10, .36 * n / 2), 'st_c_yellow', .02, m)
    for k in range(n):
        h = .36 * (n - 1) / 2 - .36 * k; lens = ('st_e_red', 'st_e_amber', 'st_e_green')[k] if k == lit else 'st_glass_dark'; V = m @ np.array([0, .10, h, 1]); V2 = m @ np.array([0, .115, h, 1]); b.cyl(V[:3], V2[:3], .12, lens, 12)
        for a0 in np.arange(20, 161, 28): a, c = math.radians(a0), math.radians(a0 + 28); q = lambda t, yy: (m @ np.array([.135 * math.cos(t), yy, h + .135 * math.sin(t), 1]))[:3]; b.add([q(a, .10), q(c, .10), q(c, .34), q(a, .34)], [[0, 1, 2, 3], [3, 2, 1, 0]], 'st_c_black')


def p_signal(b):
    """Mast arm along +X, heads facing +Y, street signs, walk signals."""
    b.box((-.28, -.28, 0), (.28, .28, .05), 'metal_dark', .01); b.cyl((0, 0, .04), (0, 0, 1.1), .17, 'metal_galv_dirty', 8, .14); b.cyl((0, 0, 1), (0, 0, 6.6), .12, 'metal_galv_dirty', 8, .085); b.cyl((0, 0, 6.6), (0, 0, 6.72), .10, 'metal_galv', 8, .02)
    b.tube([(0, 0, 5.2), (1.0, 0, 5.75), (6.8, 0, 6.0)], .052, 'metal_galv', 8, .6); b.beam((0, 0, 6.5), (4.2, 0, 5.9), .016, .016, 'metal_galv'); b.beam((0, 0, 6.5), (6.6, 0, 6.0), .014, .014, 'metal_galv')
    for x in (3.9, 6.6): b.beam((x, 0, 5.95), (x, .02, 5.5), .035, .035, 'metal_dark'); _head(b, x, .05, 5.25, 3, 0)
    _head(b, .05, .28, 3.5, 3, 0); b.beam((0, 0, 3.5), (.05, .2, 3.5), .05, .05, 'metal_dark')
    for a, (x, y, w) in (((0), (1.55, 0, 0)), ((90), (0, -.0, 0))): m = T(x, y, 5.62 if a == 0 else 4.75) @ R(a); b.box((-.62, -.012, -.15), (.62, .012, .15), 'st_c_green', 0, m); [b.box((-.5 + i * .16, s * .014 - .003, -.07), (-.40 + i * .16, s * .014 + .003, .07), 'st_text', 0, m) for i in range(7) for s in (-1, 1)]
    for yaw, x, y in ((-90, .26, 0), (0, 0, .26)):
        m = T(x, y, 2.75) @ R(yaw); b.box((-.22, -.10, -.22), (.22, .10, .22), 'st_c_black', .02, m); b.box((-.15, .10, -.15), (.15, .108, .15), 'st_e_hand' if yaw else 'st_e_walk', 0, m)
    b.box((-.07, .10, 1.0), (.07, .17, 1.25), 'st_c_yellow', .01)
    b.box((-.16, -.34, 1.5), (.16, -.10, 2.2), 'metal_grey', .02)


def p_ped(b):
    b.cyl((0, 0, 0), (0, 0, .3), .12, 'metal_dark', 8, .08); b.cyl((0, 0, .2), (0, 0, 3.0), .055, 'metal_galv_dirty', 8)
    for yaw in (0, 90): m = T(0, 0, 2.75) @ R(yaw); b.box((-.2, .07, -.2), (.2, .27, .2), 'st_c_black', .02, m); b.box((-.14, .27, -.14), (.14, .278, .14), 'st_e_walk' if yaw else 'st_e_hand', 0, m)


def p_hydrant(b):
    b.cyl((0, 0, 0), (0, 0, .04), .17, 'st_c_black', 12); b.cyl((0, 0, .04), (0, 0, .58), .105, 'st_c_black', 12); b.cyl((0, 0, .56), (0, 0, .62), .15, 'metal_alu', 12); b.cyl((0, 0, .62), (0, 0, .74), .13, 'metal_alu', 12, .05); b.cyl((0, 0, .74), (0, 0, .80), .03, 'metal_alu', 6)
    for d in ((1, 0), (-1, 0), (0, 1)): b.cyl((0, 0, .42), (.19 * d[0], .19 * d[1], .42), .06, 'metal_alu', 8)


def p_mailbox(b):
    for x in (-.23, .23):
        for y in (-.2, .2): b.box((x - .03, y - .03, 0), (x + .03, y + .03, .16), 'st_c_usps')
    b.box((-.27, -.26, .15), (.27, .26, .98), 'st_c_usps', .02); n = 8; a = np.linspace(0, np.pi, n + 1); V = np.vstack([np.c_[np.full(n + 1, x), .26 * np.cos(a), .97 + .26 * np.sin(a)] for x in (-.27, .27)]); k = np.arange(n)
    b.add(V, np.stack([k + n + 1, k + n + 2, k + 1, k], 1)[:, ::-1], 'st_c_usps', None, .5, True); b.add(V, [np.arange(n + 1)[::-1], np.arange(n + 1) + n + 1], 'st_c_usps'); b.box((-.2, .24, .98), (.2, .275, 1.10), 'metal_galv', .01); b.box((-.2, .262, .62), (.2, .268, .78), 'st_c_white')


def p_newsbox(b):
    for i, c in enumerate(('st_c_red', 'st_c_blue', 'st_c_yellow', 'st_c_green', 'st_c_white')):
        x = -1.04 + i * .52; b.box((x - .2, -.18, 0), (x + .2, .18, .30), 'st_c_black', .01); b.box((x - .23, -.21, .30), (x + .23, .21, 1.0 + .05 * (i % 3)), c, .02); b.box((x - .18, .205, .62), (x + .18, .216, .95), 'st_glass_dark'); b.box((x - .14, .206, .40), (x + .14, .214, .54), 'st_text'); b.box((x - .2, -.16, 1.0), (x + .2, .12, 1.12 + .05 * (i % 3)), c, .02)


def p_bin(b):
    n = 18; a = np.arange(n) * 2 * np.pi / n
    for t in a: b.beam((.21 * math.cos(t), .21 * math.sin(t), .04), (.29 * math.cos(t), .29 * math.sin(t), .86), .028, .006, 'st_c_green', up=(math.cos(t), math.sin(t), 0))
    for z, r_ in ((.05, .23), (.42, .262), (.84, .30)): b.ring((0, 0, z), r_, r_ - .016, .045, 'st_c_green', 18)
    b.cyl((0, 0, .06), (0, 0, .78), .19, 'st_c_black', 12, .255); r = rng('bin')
    for _ in range(16): x, y = r.normal(0, .10, 2); b.cbox((x, y, .80 + r.uniform(0, .10)), tuple(r.uniform(.06, .17, 3)), str(r.choice(['st_c_white', 'st_c_cream', 'st_c_brown', 'st_c_red', 'st_c_white'])), 0, r.uniform(0, 180))


def p_bigbelly(b):
    for x, c in ((-.36, 'st_c_green'), (.36, 'st_c_blue')): b.box((x - .33, -.36, .03), (x + .33, .34, 1.22), 'st_c_black', .02); b.box((x - .30, .33, .15), (x + .30, .352, .80), c, .004); b.box((x - .26, .33, .92), (x + .26, .37, 1.12), 'metal_grey', .02); b.add([(x - .33, -.36, 1.36), (x + .33, -.36, 1.36), (x + .33, .34, 1.22), (x - .33, .34, 1.22)], [0, 3, 2, 1][::-1], 'st_glass_dark'); b.box((x - .33, -.36, 1.2), (x + .33, -.30, 1.36), 'st_c_black')


def _bike(b, M, c):
    q = lambda *p: (M @ np.array([*p, 1]))[:3]
    for y in (-.52, .52):
        m = M @ T(0, y, .34) @ R(90, 'y'); n = 20; a = np.arange(n) * 2 * np.pi / n
        b.ring((0, 0, 0), .345, .315, .035, 'rubber_black', 20, m @ T(0, 0, -.017)); b.ring((0, 0, 0), .31, .296, .02, 'metal_alu', 20, m @ T(0, 0, -.01))
        for t in a[::2]: b.beam((m @ np.array([0, 0, 0, 1]))[:3], (m @ np.array([.30 * math.cos(t), .30 * math.sin(t), 0, 1]))[:3], .005, .005, 'metal_alu')
    for P in (((0, -.52, .34), (0, -.14, .34)), ((0, -.14, .34), (0, -.30, .86)), ((0, -.52, .34), (0, -.25, .76)), ((0, -.14, .34), (0, .36, .78)), ((0, -.26, .78), (0, .34, .84)), ((0, .52, .34), (0, .33, .95))): b.cyl(q(*P[0]), q(*P[1]), .019, c, 6)
    b.tube([q(-.25, .22, .98), q(-.20, .36, 1.0), q(.20, .36, 1.0), q(.25, .22, .98)], .013, 'metal_dark', 5, .05); b.beam(q(0, -.43, .90), q(0, -.16, .92), .12, .05, 'rubber_black', bevel=.01); b.cyl(q(-.03, -.14, .34), q(.04, -.14, .34), .09, 'metal_dark', 10)


def p_bikerack(b):
    """Steel hoop corral with six parked bikes, 5 m along X."""
    r = rng('bikes'); cs = ['st_c_red', 'st_c_blue', 'st_c_black', 'st_c_teal', 'st_c_white', 'st_c_orange', 'st_c_lime']
    b.box((-2.5, -.06, 0), (2.5, .06, .02), 'metal_dark')
    for i in range(7): x = -2.1 + i * .7; b.tube([(x, -.36, 0), (x, -.36, .86), (x, .36, .86), (x, .36, 0)], .025, 'metal_galv', 8, .25)
    for i in range(7):
        if i != 3: _bike(b, T(-2.1 + i * .7 + .16, r.normal(0, .08), .01) @ R(r.normal(0, 5)) @ R(r.normal(4, 3), 'y'), cs[i])


def p_busdock(b):
    """Blue bike-share dock row, 12 docks along Y."""
    b.box((-.28, -4.9, 0), (.28, 4.9, .05), 'metal_grey', .01); b.box((-.2, 4.95, 0), (.2, 5.35, 2.2), 'st_c_grey', .03); _ad(b, 0, 4.943, 1.0, 1.9, .34)
    for i in range(12):
        y = -4.5 + i * .8; b.box((-.12, y - .10, .05), (.12, y + .10, .85), 'metal_grey', .03)
        if i not in (4, 7): _bike(b, T(.55, y, .05) @ R(90), 'st_c_blue')


def p_shelter(b):
    """Glass bus shelter, 4.4 m along Y, open towards +X."""
    for x, y in ((-.62, -2.1), (-.62, 0), (-.62, 2.1), (.55, -2.1), (.55, 2.1)): b.box((x - .04, y - .04, 0), (x + .04, y + .04, 2.5), 'metal_grey', .008)
    b.box((-.8, -2.3, 2.52), (.85, 2.3, 2.58), 'st_glass', 0); [b.box((-.82, y - .03, 2.46), (.87, y + .03, 2.54), 'metal_grey') for y in (-2.28, -1.14, 0, 1.14, 2.28)]; b.box((-.84, -2.32, 2.46), (-.76, 2.32, 2.62), 'metal_grey', .01); b.box((.80, -2.32, 2.46), (.88, 2.32, 2.62), 'metal_grey', .01)
    for y0, y1 in ((-2.05, -.06), (.06, 2.05)): b.box((-.63, y0, .2), (-.615, y1, 2.35), 'st_glass')
    b.box((-.6, -2.16, .15), (.55, -2.04, 2.4), 'metal_dark', .02); [_ad(b, -.02, y, .3, 2.25, .95, 0 if s < 0 else 180) for y, s in ((-2.168, -1), (-2.032, 1))]
    for k in range(4): b.box((-.52 + k * .11, -1.5, .44), (-.43 + k * .11, 1.4, .48), 'wood_plank', .005)
    for y in (-1.2, 0, 1.1): b.box((-.5, y - .03, 0), (-.12, y + .03, .44), 'metal_grey')


def _umbrella(b, x, y, z, r_, c1='st_cloth_red', c2='st_cloth_white', n=8, h=.42):
    b.cyl((x, y, z - 2.1), (x, y, z + .02), .022, 'metal_alu', 8); a = np.arange(n + 1) * 2 * np.pi / n + .2
    for i in range(n):
        t0, t1 = a[i], a[i + 1]; mt = c2 if i % 2 else c1; P = [np.array([x + r_ * f * math.cos(t), y + r_ * f * math.sin(t), z - h * (f ** 1.6)]) for f, t in ((.02, t0), (.02, t1), (.55, t1), (.55, t0), (1, t0), (1, t1))]; e = (P[4] + P[5]) / 2 + np.array([0, 0, .035]); lo = [p - np.array([0, 0, .17]) for p in (P[4], P[5])]
        b.add(P + [e], [[0, 3, 2], [0, 2, 1], [3, 4, 6], [3, 6, 2], [6, 5, 2]], mt, None, i / n); b.add([P[4], P[5], lo[1], lo[0]], [0, 3, 2, 1], mt, None, i / n); b.beam(P[0] - [0, 0, .02], P[4] - [0, 0, .02], .012, .012, 'metal_alu')
    b.cyl((x, y, z), (x, y, z + .12), .03, 'metal_alu', 6, .0)


def p_foodcart(b):
    """Hot-dog cart with big red and white umbrella."""
    r = rng('cart'); b.box((-.55, -1.1, .45), (.55, 1.1, 1.12), 'metal_alu', .03); b.box((-.60, -1.15, 1.12), (.60, 1.15, 1.17), 'metal_alu', .01); b.box((-.56, -.9, .52), (-.565, .9, 1.0), 'st_c_yellow'); b.box((.551, -1.0, .52), (.562, 1.0, 1.04), 'st_c_red')
    for x, y in ((-.5, -.6), (.5, -.6), (-.5, .7), (.5, .7)): b.cyl((x - .04, y, .25), (x + .04, y, .25), .25, 'rubber_black', 16); b.cyl((x - .05, y, .25), (x + .05, y, .25), .13, 'metal_alu', 12)
    for i in range(3): b.cyl((-.2, -.7 + i * .42, 1.17), (-.2, -.7 + i * .42, 1.24), .17, 'metal_galv', 14); b.cyl((-.2, -.7 + i * .42, 1.24), (-.2, -.7 + i * .42, 1.27), .05, 'metal_dark', 8)
    b.box((.15, -1.05, 1.17), (.5, 1.05, 1.55), 'st_glass'); b.tube([(-.55, 1.1, .9), (-.55, 1.45, 1.0), (.55, 1.45, 1.0), (.55, 1.1, .9)], .02, 'metal_alu', 6)
    for _ in range(16): b.cyl(*(lambda x, y: ((x, y, 1.17), (x, y, 1.17 + r.uniform(.12, .26))))(r.uniform(.2, .45), r.uniform(-1, 1)), .03, str(r.choice(['st_c_red', 'st_c_yellow', 'st_c_green', 'st_c_white', 'st_c_orange'])), 7)
    _umbrella(b, .05, .0, 2.75, 1.45); b.box((-.9, .6, 0), (-.62, 1.0, .5), 'st_c_blue', .03); b.cyl((.75, -1.3, 0), (.75, -1.3, .6), .17, 'metal_galv', 12); b.box((-.95, -.9, 0), (-.62, -.45, .34), 'st_c_red', .03)


def p_vendor(b):
    """Tall vendor kiosk / food trailer 1.35 x 2.5 m, white roof, open hatch to -X."""
    r = rng('vendor'); b.box((-.66, -1.2, .35), (.66, 1.2, 2.35), 'st_c_brown', .04); b.box((-.74, -1.28, 2.35), (.74, 1.28, 2.50), 'st_c_white', .04); b.box((-.3, -.5, 2.5), (.2, .3, 2.72), 'metal_alu', .03); b.cyl((.35, .8, 2.5), (.35, .8, 2.85), .09, 'metal_galv', 10)
    b.box((-.67, -.95, 1.15), (-.655, .95, 2.1), 'st_glass_dark'); b.box((-.95, -1.0, 1.08), (-.64, 1.0, 1.12), 'metal_alu', .01); b.add([(-.67, -1, 2.15), (-.67, 1, 2.15), (-1.3, 1, 2.42), (-1.3, -1, 2.42)], [[0, 1, 2, 3], [3, 2, 1, 0]], 'st_cloth_red')
    for x in (-.5, .5):
        for y in (-.75, .75): b.cyl((x - .06, y, .3), (x + .06, y, .3), .3, 'rubber_black', 16)
    for _ in range(26): y, z = r.uniform(-.9, .9), r.choice([.55, .82]); b.box((-.69, y, z), (-.665, y + .16, z + .2), str(r.choice(['st_c_yellow', 'st_c_red', 'st_c_white', 'st_c_orange'])))
    _ad(b, 0, -1.212, .6, 2.1, 1.0); b.box((.66, -.9, .7), (.672, .9, 1.9), 'st_c_cream')


def p_newsstand(b):
    """Newsstand with barrel-vaulted metal roof, 2.4 x 5 m, hatch towards -X."""
    r = rng('news'); w, l, h = 1.1, 2.4, 2.35; b.box((-w, -l, .02), (w, l, h), 'metal_grey', .02); n = 12; a = np.linspace(0, np.pi, n + 1)
    V = np.vstack([np.c_[-(w + .18) * np.cos(a), np.full(n + 1, y), h + .62 * np.sin(a)] for y in (-l - .2, l + .2)]); k = np.arange(n); b.add(V, np.stack([k, k + 1, k + n + 2, k + n + 1], 1)[:, ::-1], 'metal_galv', None, .4, True); b.add(V, [np.arange(n + 1)[::-1], np.arange(n + 1) + n + 1], 'st_glass_dark')
    for y in np.linspace(-l - .2, l + .2, 8): b.tube([(-(w + .19) * math.cos(t), y, h + .64 * math.sin(t)) for t in a], .02, 'metal_galv', 5, .01)
    b.box((-w - .22, -l - .22, h - .06), (w + .22, l + .22, h + .03), 'metal_galv', .02); b.box((-w - .012, -l + .5, .9), (-w + .0, l - .5, 2.1), 'interior_dark'); b.box((-w - 1.2, -l + .3, 2.16), (-w, l - .3, 2.24), 'metal_dark', .01)
    for i in range(44): y, z = -l + .4 + (i % 22) * .19, .25 + .34 * (i // 22); b.box((-w - .05, y, z), (-w - .02, y + .15, z + .24), str(r.choice(['st_c_red', 'st_c_blue', 'st_c_yellow', 'st_c_white', 'st_c_orange', 'st_c_teal', 'st_c_cream'])))
    for y0 in (-1.9, -.2): b.add([(w + .012, y0, .5), (w + .012, y0 + 1.5, .5), (w + .012, y0 + 1.5, 2.1), (w + .012, y0, 2.1)], [0, 1, 2, 3], 'st_poster', np.array([[[0, 0], [1, 0], [1, 1], [0, 1]]], float), r.random())
    b.add([(-.8, -l - .012, .5), (.8, -l - .012, .5), (.8, -l - .012, 2.1), (-.8, -l - .012, 2.1)], [0, 1, 2, 3], 'st_poster', np.array([[[0, 0], [1, 0], [1, 1], [0, 1]]], float), .7)


def p_booth(b):
    """Red information booth 1.35 m square, 3 m tall."""
    w = .66; b.box((-w - .06, -w - .06, 0), (w + .06, w + .06, .12), 'metal_dark', .01); b.box((-w, -w, .1), (w, w, 2.75), 'st_c_red', .03); b.box((-w - .08, -w - .08, 2.72), (w + .08, w + .08, 2.92), 'st_c_red', .04); b.box((-.5, -.5, 2.9), (.5, .5, 3.06), 'st_c_red', .05)
    for k in range(4):
        m = R(90 * k); b.box((-.5, -w - .012, .95), (.5, -w + .01, 2.2), 'st_glass_dark', 0, m); [b.box((x - .02, -w - .03, .95), (x + .02, -w, 2.2), 'st_c_red', 0, m) for x in (-.5, -.17, .17, .5)]; [b.box((-.5, -w - .03, z - .02), (.5, -w, z + .02), 'st_c_red', 0, m) for z in (.95, 1.37, 1.78, 2.2)]; b.box((-.5, -w - .02, 2.36), (.5, -w, 2.60), 'st_c_white', 0, m)


def p_pillar(b):
    """Dark ad pillar with white cap."""
    b.box((-.62, -.45, 0), (.62, .45, .16), 'metal_dark', .02); b.box((-.58, -.40, .15), (.58, .40, 2.75), 'st_c_black', .03); b.box((-.68, -.50, 2.74), (.68, .50, 2.95), 'st_c_white', .04)
    for s in (-1, 1): _ad(b, 0, s * .408, .5, 2.5, 1.0, 0 if s < 0 else 180)


def p_linkkiosk(b): b.box((-.42, -.16, 0), (.42, .16, 2.85), 'metal_dark', .03); [_ad(b, 0, s * .168, .55, 2.5, .72, 0 if s < 0 else 180) for s in (-1, 1)]; b.box((-.43, -.17, 2.84), (.43, .17, 2.89), 'st_c_teal', .01)
def p_planter(b): b.cyl((0, 0, 0), (0, 0, .62), .48, 'concrete_clean', 18, .64); b.ring((0, 0, .56), .68, .56, .08, 'concrete_clean', 24); b.cyl((0, 0, .5), (0, 0, .58), .56, 'soil', 18)
def p_boxplanter(b): b.box((-.95, -.42, .04), (.95, .42, .68), 'wood_plank', .02); b.box((-.98, -.45, .62), (.98, .45, .70), 'metal_dark', .01); b.box((-.88, -.35, .6), (.88, .35, .705), 'soil')
def p_treebox(b):
    """Riveted steel tree planter standing on the roadway, 1.8 m square, .56 m high; soil at .50."""
    for x in (-.6, .6): b.box((x - .12, -.8, 0), (x + .12, .8, .07), 'metal_dark')
    for k in range(4):
        m = R(90 * k); b.box((-.90, -.90, .06), (.90, -.86, .56), 'metal_grey', .006, m); b.box((-.92, -.93, .53), (.92, -.83, .57), 'metal_dark', .008, m); b.box((-.92, -.93, .05), (-.83, -.84, .57), 'metal_dark', .008, m)
        for x in (-.45, 0, .45): b.box((x - .02, -.915, .08), (x + .02, -.90, .52), 'metal_dark', 0, m)
        b.box((-.80, -.912, .22), (.80, -.903, .34), 'st_c_yellow', 0, m)
    b.box((-.87, -.87, .40), (.87, .87, .50), 'soil')
def p_bollard(b): b.cyl((0, 0, 0), (0, 0, .95), .075, 'metal_alu', 12); b.cyl((0, 0, .95), (0, 0, 1.0), .075, 'metal_alu', 12, .03); b.cyl((0, 0, 0), (0, 0, .03), .12, 'metal_dark', 12); b.ring((0, 0, .78), .079, .07, .07, 'st_c_yellow', 12)
def p_cone(b): b.box((-.19, -.19, 0), (.19, .19, .035), 'st_c_black', .008); b.cyl((0, 0, .03), (0, 0, .72), .14, 'st_c_orange', 14, .028); [b.cyl((0, 0, z), (0, 0, z + .1), .1445 - .162 * z, 'st_c_white', 14, .1445 - .162 * (z + .1), False) for z in (.32, .50)]
def p_post(b):
    b.box((-.025, -.012, 0), (.025, .012, 3.0), 'metal_galv')
    for z, h, c in ((2.75, .42, 'st_c_red'), (2.3, .42, 'st_c_white'), (1.95, .25, 'st_c_green')): b.box((-.15, .013, z - h / 2), (.15, .019, z + h / 2), 'st_c_white'); b.box((-.12, .019, z - h * .32), (.12, .022, z + h * .32), c)
def p_stop(b): b.cyl((0, 0, 0), (0, 0, 3.1), .03, 'st_c_blue', 8); b.cyl((0, .03, 2.8), (0, .045, 2.8), .36, 'st_c_blue', 16); b.cyl((0, .045, 2.8), (0, .05, 2.8), .28, 'st_c_white', 16); b.box((-.2, .03, 1.5), (.2, .05, 2.2), 'st_c_white')
def p_jersey(b):
    P = [(-.30, 0), (.30, 0), (.30, .08), (.12, .30), (.085, .81), (-.085, .81), (-.12, .30), (-.30, .08)]; V = np.array([[y, x, z] for x in (-1.5, 1.5) for y, z in P]); n = 8; k = np.arange(n); j = (k + 1) % n; b.add(V, np.stack([k, j, j + n, k + n], 1)[:, ::-1], 'concrete_dirty', None, .4); b.add(V, [k, (k + n)[::-1]], 'concrete_dirty'); b.box((-.1, -1.2, .6), (.0, -1.0, .7), 'st_c_yellow')
def p_barrier(b):
    b.tube([(-1.15, 0, .12), (-1.15, 0, 1.08), (1.15, 0, 1.08), (1.15, 0, .12), (-1.15, 0, .13)], .02, 'metal_galv', 7, .10); [b.cyl((x, 0, .15), (x, 0, 1.06), .008, 'metal_galv', 4, None, False) for x in np.arange(-1.0, 1.01, .125)]; [b.beam((x, -.3, .02), (x, .3, .02), .05, .02, 'metal_galv') for x in (-.9, .9)]
def p_police(b): b.beam((-1.2, 0, .95), (1.2, 0, .95), .04, .2, 'st_c_blue'); [b.box((-1.0 + i * .5, -.026, .88), (-.75 + i * .5, .026, 1.02), 'st_c_white') for i in range(5)]; [b.beam((x, s * .34, 0), (x, 0, .98), .06, .03, 'st_c_blue') for x in (-.95, .95) for s in (-1, 1)]
def p_bench(b):
    for k in range(5): b.box((-.95, -.25 + k * .105, .43), (.95, -.16 + k * .105, .47), 'wood_plank', .006)
    for k in range(3): b.box((-.95, -.30 - .02 * k, .56 + k * .13), (.95, -.27 - .02 * k, .66 + k * .13), 'wood_plank', .006)
    for x in (-.8, 0, .8): b.tube([(x, .24, 0), (x, .24, .41), (x, -.26, .41), (x, -.36, .95)], .022, 'st_c_black', 6, .05); b.beam((x, -.2, .4), (x, -.3, 0), .04, .02, 'st_c_black')


def _chair(b, x, y, a, c):
    m = T(x, y) @ R(a); b.box((-.2, -.2, .44), (.2, .2, .46), c, .005, m); [b.beam((m @ np.array([i, j, .45, 1]))[:3], (m @ np.array([i * 1.15, j * 1.15, 0, 1]))[:3], .018, .018, c) for i in (-.18, .18) for j in (-.18, .18)]; [b.box((-.2, -.225, z), (.2, -.205, z + .07), c, 0, m) for z in (.62, .75, .88)]; [b.box((i - .012, -.225, .45), (i + .012, -.205, .95), c, 0, m) for i in (-.19, .19)]


def _cafe(b, c, parasol):
    b.cyl((0, 0, .72), (0, 0, .74), .36, c, 20); b.cyl((0, 0, 0), (0, 0, .72), .025, 'metal_dark', 8); b.cyl((0, 0, 0), (0, 0, .03), .22, 'metal_dark', 14); r = rng((c, parasol))
    for k in range(3 if parasol else 4): a = k * (120 if parasol else 90) + r.uniform(-25, 25); _chair(b, .62 * math.cos(math.radians(a)), .62 * math.sin(math.radians(a)), a + 90 + r.uniform(-20, 20), c)
    b.cyl((.1, .08, .74), (.1, .08, .84), .035, 'st_c_white', 8); b.box((-.2, -.12, .74), (-.02, .04, .75), 'st_c_cream')
    if parasol: _umbrella(b, 0, 0, 2.5, 1.2, parasol, 'st_cloth_white' if parasol == 'st_cloth_red' else parasol, 8, .38)
def p_cafe_red(b): _cafe(b, 'st_c_red', None)
def p_cafe_green(b): _cafe(b, 'st_c_green', None)
def p_cafe_um(b): _cafe(b, 'st_c_white', 'st_cloth_red')
def p_cafe_um2(b): _cafe(b, 'st_c_black', 'st_cloth_white')


def p_mast(b):
    """6.6 m plaza light mast with two cross bars of lamps."""
    b.cyl((0, 0, 0), (0, 0, .05), .24, 'metal_dark', 14); b.cyl((0, 0, .04), (0, 0, 6.6), .075, 'metal_dark', 10, .05)
    for z in (5.4, 6.45):
        b.beam((-.85, 0, z), (.85, 0, z), .07, .07, 'metal_dark')
        for x in (-.75, -.25, .25, .75): m = T(x, .12, z - .02) @ R(35, 'x'); b.box((-.14, -.06, -.12), (.14, .07, .12), 'metal_grey', .02, m); b.box((-.12, .07, -.10), (.12, .076, .10), 'st_c_cream', 0, m)


def p_steam(b): b.cyl((0, 0, 0), (0, 0, .06), .42, 'metal_dark', 18); b.ring((0, 0, .05), .25, .23, 2.1, 'st_c_orange', 18); [b.ring((0, 0, z), .256, .24, .22, 'st_c_white', 18) for z in (.45, 1.0, 1.55)]; [b.beam((.4 * math.cos(a), .4 * math.sin(a), .03), (.24 * math.cos(a), .24 * math.sin(a), 1.1), .03, .03, 'metal_dark') for a in (0, 2.1, 4.2)]
def p_manhole(b): b.cyl((0, 0, -.02), (0, 0, .012), .41, 'st_iron', 28); b.ring((0, 0, -.02), .47, .415, .034, 'st_iron', 28); [b.cyl((x, 0, .012), (x, 0, .0135), .025, 'st_c_black', 8) for x in (-.2, .2)]
def p_manhole2(b): p_manhole(b); b.ring((0, 0, -.02), .74, .47, .0285, 'st_seal', 28)
def p_plate(b): b.box((-1.25, -1.6, .012), (1.25, 1.6, .037), 'metal_rust_dark', .01); [b.cyl((x, y, .037), (x, y, .039), .05, 'st_c_black', 10) for x in (-1, 1) for y in (-1.35, 1.35)]; b.box((-1.36, -1.72, .0126), (1.36, 1.72, .0146), 'st_seal')
def p_drain(b):
    b.box((-.26, -.46, .0127), (.26, .46, .0145), 'interior_dark'); [b.box((-.26, -.46 + i * .075, .012), (.26, -.425 + i * .075, .026), 'st_iron') for i in range(13)]; [b.box((x - .02, -.48, .012), (x + .02, .48, .028), 'st_iron') for x in (-.26, 0, .26)]


def p_grate(b):
    """Sidewalk vent panel 1.5 x .92."""
    b.box((-.75, -.46, -.16), (.75, .46, -.155), 'interior_dark'); [b.box((-.74, -.45 + i * .052, -.05), (.74, -.428 + i * .052, .004), 'metal_galv_dirty') for i in range(18)]; [b.box((x - .012, -.46, -.05), (x + .012, .46, .005), 'metal_galv_dirty') for x in np.arange(-.74, .75, .247)]; [b.box((lo, -.46, -.06), (lo + .02, .46, .008), 'metal_dark') for lo in (-.75, .73)]; [b.box((-.75, s, -.06), (.75, s + .018, .008), 'metal_dark') for s in (-.46, .442)]


def p_shed(b):
    """Sidewalk scaffold shed bay: 3 m along Y, 3.2 m deep, 3 m high; parapet on the road side (+X)."""
    for x in (-1.5, 1.5):
        for y in (-1.5, 0): b.cyl((x, y, 0), (x, y, 2.75), .05, 'metal_galv_dirty', 8); b.box((x - .1, y - .1, 0), (x + .1, y + .1, .04), 'wood_plank')
        b.ibeam((x, -1.5, 2.83), (x, 1.5, 2.83), .10, .18, 'st_c_green', .015); b.beam((x, -1.5, 1.2), (x, 0, 2.6), .03, .03, 'metal_galv'); b.beam((x, 0, 1.2), (x, -1.5, 2.6), .03, .03, 'metal_galv')
    for y in (-1.5, -.75, 0, .75): b.ibeam((-1.65, y, 2.99), (1.65, y, 2.99), .08, .14, 'metal_galv_dirty', .012)
    for i in range(12): b.box((-1.7, -1.5 + i * .25 + .006, 3.06), (1.7, -1.256 + i * .25, 3.11), 'wood_plank', 0, None)
    b.box((1.62, -1.5, 3.1), (1.66, 1.49, 4.1), 'st_c_green', 0); [b.box((1.60, y, 3.1), (1.69, y + .07, 4.14), 'st_c_green') for y in (-1.5, -.5, .5)]
    b.box((-.6, -.06, 2.66), (.6, .06, 2.74), 'st_c_white', .01)


PROPS = {k[2:]: f for k, f in list(globals().items()) if k.startswith('p_') and callable(f)}
PROPS.update({'ped_' + k: PROPS[k] for k in ('cafe_um', 'cafe_green', 'cafe_um2', 'cafe_red', 'foodcart', 'vendor', 'bench')})      # same props under names the crowd does not queue at, so people elsewhere keep their places


@lru_cache(maxsize=None)
def prop(kind):
    b = MB('prop_' + kind); PROPS[kind](b); return b.mesh('st_' + kind)


def _furnish(c):
    r = rng('furnish'); S_ = {}
    def put(kind, x, y, yaw=0, z=None, s=1.): S_.setdefault(kind, []).append(T(x, y, ground_z(x, y) if z is None else z) @ R(yaw) @ globals()['S'](s))
    # cobra lamps and signals
    for y in (-60, -88): put('lamp', -14.9, y)
    put('lamp', -14.9, -38.6)
    for y in (-27, -52, -78): put('lamp', 10.75, y, 180)
    for y in (22, 50): put('lamp', -12.5, y); put('lamp', 10.5, y + 10, 180)
    for y in (116, 144, 173, 198): put('lamp', -13.1, y); put('lamp', 8.5, y + 8, 180)
    for x in (-27.2, -50): put('lamp', x, -11.15, 90)
    for x in (-30, -52): put('lamp', x, -.05, -90); put('lamp', x, 98.6, -90); put('lamp', x + 8, 71.4, 90)
    for x, y, a in ((-12.55, -14.0, 0), (10.9, -13.2, 180), (-13.2, 2.6, -90), (10.7, 4.1, 180), (-12.6, 65.2, 0), (10.6, 65.4, 180), (-13.4, 100.6, -90), (8.6, 103.4, 180)): put('signal', x, y, a)
    for x, y, a in ((-20.5, -11.1, 0), (-20.5, -.1, 180), (-12.5, 41, 0), (10.5, 41, 90), (-21, 98.5, 180), (-21, 71.4, 0)): put('ped', x, y, a)
    # plaza edge and west sidewalk, read off the plan
    put('booth', -23.2, -13.2); put('bigbelly', -20.9, -12.4, 0); put('pillar', -17.0, -13.3, 90, s=1); put('pillar', -31.8, -12.6, 90, s=.85); put('linkkiosk', -42.6, -12.4, 90); put('bikerack', -36.6, -12.6, 0, s=.95); put('mailbox', -40.4, -11.6, 0); put('bin', -33.4, -11.6)
    put('newsstand', -14.75, -27.7 - .6, 0, s=.96); put('foodcart', -15.4, -34.9, 0); put('vendor', -15.9, -43.4, 0); put('vendor', -15.8, -49.3, 0); put('foodcart', 12.1, -67.4, 180); put('shelter', -15.7, -56.4, 0); put('foodcart', -14.2, 11.8, 0); put('foodcart', 12.6, -86, 0); put('foodcart', -14.5, 34, 180)
    put('vendor', 11.6, -38.2, 180, s=.9); put('vendor', -15.6, 113.5); put('foodcart', 10.3, 121, 180); put('shelter', -14.3, 46.4, 0); put('newsstand', 11.9, 47.2, 180, s=.82); put('newsstand', -16.6, 140, 0, s=.9)
    for x, y in ((-47, -13.0), (-19.2, -37.2), (-15.6, -71.8), (11.4, -21.5), (11.4, -44.6), (11.4, -62), (-13.4, 15.2), (-13.3, 31), (-13.4, 62.4), (11.1, 14), (11.1, 39), (11, 59), (-14.3, 107), (-14, 130), (9.2, 112), (9.2, 139), (9.2, 166), (-48.7, -28.4), (-37, -46.4), (-34.6, -73)): put('bin', x, y, r.uniform(0, 360))
    for x, y, a in ((-15.5, -79, -90), (11.3, -30.6, 90), (-13.2, 27.4, -90), (11.0, 20.3, 90), (-28, -11.7, 180), (-14.1, 149, -90)): put('newsbox', x, y, a)
    for x, y in ((-15.1, -64), (10.9, -34.6), (-12.7, 39), (10.6, 12.4), (-55, 0.0), (-13.4, 120), (8.6, 133)): put('hydrant', x, y, r.uniform(0, 360))
    for x, y, a in ((-18.8, 2.9, 0), (11, -58.5, 90), (-13.1, 56, -90), (-14, 157, -90)): put('mailbox', x, y, a)
    for x, y, a in ((-21.2, 1.0, 90), (-45.8, 1.3, 0), (11.0, -24.6, 0), (-13.1, 18.6, 0), (11.0, 56, 0), (-13.4, 134, 0), (-15.4, -82, 0)): put('linkkiosk', x, y, a)
    put('bikerack', 11.4, -47.8, 90, s=.9); put('bikerack', -16.4, 8.4, 0, s=.8); put('bikerack', -40, 2.4, 0); put('busdock', -13.0, 163, 0)
    for x, y in ([(-23.4, y) for y in np.arange(-58, -72, -1.9)] + [(7.55, y) for y in np.arange(14, 40, 2.6)] + [(7.55, y) for y in np.arange(48.4, 66, 2.6)] + [(-22.6 + k * 1.5, -11.0) for k in range(4)] + [(-35 - 1.5 * k, -14.3) for k in range(0, 3)]): put('bollard', x, y)
    for y in (-73.4, -54.2, -46.9): put('post', -14.75, y, 0)
    for x, y, a in ((10.65, -47, 180), (10.65, -72, 180), (10.35, 28, 180), (10.35, 53, 180), (-12.4, 24.6, 0), (-12.4, 59.6, 0), (-36, -11, 90), (-33, -.1, -90), (-56, -.1, -90), (-13, 141, 0), (8.4, 125, 180), (8.4, 151, 180)): put('post', x, y, a)
    put('stop', -14.75, -59.2, 90); put('stop', -12.4, 43.0 + 6.2, 90)
    # plaza
    for x, y in ((-37.4, -47.5), (-37.8, -59.3), (-38.1, -69.4)): put('mast', x, y, r.uniform(-6, 6))
    tb = [(-44.0, -48.6), (-41.6, -46.8), (-39.6, -49.2), (-46.9, -49.3), (-42.2, -55.6), (-46.1, -57.2), (-44.6, -61.8), (-39.9, -63.4), (-47.4, -66.4), (-43.6, -68.5), (-36.2, -56.5), (-35.6, -66.2)]
    for i, (x, y) in enumerate(tb): put(('cafe_green', 'cafe_red', 'cafe_green')[i % 3], x, y, r.uniform(0, 360))
    for x, y, a in ((-34.6, -28.4, -90), (-34.6, -33.4, -90), (-34.6, -40.6, -90), (-48.6, -54.5, -90), (-48.6, -60.5, -90), (-27.4, -60.3, 150)): put('bench', x, y, a)
    for x, y in ((-48.9, -44.4), (-48.9, -33.2)): put('planter', x, y)
    # pedestrian extension, right side of the north avenue
    for y in (19.0, 22.4, 25.8, 29.2, 36, 39.4, 50.5, 53.9, 57.3): put('planter', 8.55, y)
    for y, k in ((16.2, 'cafe_um'), (20.7, 'cafe_red'), (24.1, 'cafe_um'), (27.5, 'cafe_red'), (31.2, 'cafe_um2'), (33.6, 'cafe_red'), (37.7, 'cafe_um'), (49, 'cafe_red'), (52.2, 'cafe_um'), (55.6, 'cafe_red'), (59.6, 'cafe_um2'), (62.6, 'cafe_red')): put(k, 8.85 + r.normal(0, .12), y, r.uniform(0, 360))
    for y in (15, 35, 60.8): put('bench', 10.9, y, 90)
    # road works, barriers
    for x, y in ((-12.5, -47.4), (-12.2, -46.3), (-12.4, -45.1), (-13.6, -44.6), (-13.7, -48.0), (6.4, 127.8), (6.1, 129.6), (6.3, 131.6), (7.2, 132.4)): put('cone', x, y, r.uniform(0, 90))
    put('steam', -13.35, -46.2); put('steam', 7.1, 129.8)
    for k in range(4): put('jersey', 7.7, 100.2 + k * 3.1, 0)
    for k in range(3): put('police', -17.5 + k * 2.7, 70.6, r.normal(0, 4))
    for k in range(7): put('shed', -16.7, 176 + k * 3., 0)
    for k in range(6): put('shed', 12.2, 178 + k * 3., 0)
    # road iron
    for x, y in ((-6.6, -27.2), (-2.4, -47), (5.4, -42.5), (-11.2, -50.8), (-6.8, -73), (1.7, -32.6), (5.8, -70.6), (-2.3, -84), (-8.5, -2.6), (-2.1, -5.4), (4.9, -2.4), (6.9, -9.2), (-30, -7.2), (-43, -4.6), (-25.5, -4.6), (-55, -7.4), (-3.5, 14), (2.7, 20.5), (-7.4, 24), (-.2, 37.4), (-3.5, 52), (5.4, 49.6), (-7.2, 61), (-6, 78), (2.2, 84.2), (-1.2, 90), (-28, 81), (-40, 91), (-4, 109), (2.5, 115.5), (-7.6, 127), (-.4, 141), (4, 154), (-5, 166), (-9, 179), (1, 188)): put('manhole2' if r.random() < .45 else 'manhole', x, y, r.uniform(0, 360), 0.013)
    put('plate', -6.6, -50.6, 2); put('plate', 1.5, -40.3, -3); put('plate', -3.4, 21.6, 1); put('plate', -33, -2.2, 91); put('plate', .5, 106, 2)
    for x, y, a in ((-14.1, -46, 0), (-14.1, -78, 0), (10.0, -39.4, 0), (10.0, -66, 0), (-11.7, 14, 0), (-11.7, 48.6, 0), (-32.4, -10.3, 90), (-32.4, -.9, 90), (9.7, 8.9 + 2, 0), (-12.3, 112, 0), (7.7, 112, 0), (-12.3, 158, 0)): put('drain', x, y, a, 0)
    for x, y, w, n in GRATES:
        for k in range(n): put('grate', x, y - n * .46 + .46 + k * .92, 0, WALK)
    put('treebox', 8.6, 12.0, 2, 0)                               # carries the tree that stands in the hatched taper, see trees.TREES
    # pedestrian street between the tan block and the retail block: tables along the tan shops, planters and carts on the other side, a clear way down the drain line
    for y in (12, 31, 50.5, 65.2): put('lamp', -58.0, y, 180)
    for y in PED_POTS: put('planter', -59.4, y)
    for i, (x, y) in enumerate(((-63.0, 11.5), (-63.8, 14.0), (-63.0, 16.4), (-63.8, 24.6), (-63.0, 27.0), (-63.8, 29.4), (-63.0, 41.6), (-63.8, 44.0), (-63.0, 51.0), (-63.8, 53.4), (-63.0, 55.8), (-63.8, 66.8))): put(('ped_cafe_um', 'ped_cafe_green', 'ped_cafe_um2', 'ped_cafe_red')[i % 4], x, y, (i * 77) % 360)
    put('ped_foodcart', -59.2, 18.2, 180); put('ped_vendor', -59.0, 36.0, 180, s=.9); put('ped_foodcart', -59.2, 62.6, 180); put('newsstand', -64.0, 33.4, 0, s=.8); put('ped_vendor', -64.0, 59.6, 0, s=.9)
    put('bikerack', -59.2, 48.8, 90, s=.8); put('bikerack', -59.2, 6.6, 90, s=.8)
    for x, y in ((-59.4, 13.4), (-59.4, 29.4), (-64.4, 38.8), (-59.4, 57.6), (-64.4, 63.6)): put('bin', x, y, (y * 31) % 360)
    for y in (24.0, 41.2, 55.0): put('ped_bench', -59.3, y, 90)
    for x in (-64.6, -63.3, -62.0, -60.7): put('bollard', x, 71.2)
    for x in (-64.6, -63.3, -62.0, -60.7, -59.4, -58.1): put('bollard', x, 4.4)
    put('linkkiosk', -64.6, 69.6, 0); put('linkkiosk', -64.6, 21.4, 0)
    for k, ms in S_.items():
        me = prop(k)
        if len(ms) > 24: instances('st_' + k, [me], ms, c)
        else:
            for m in ms: place(me, m, c)


def build():
    c = collection('street'); F = Flat('flat'); b = MB('street'); p = MB('plaza')
    _roads(F, b); _markings(F); _walks(F, b); _walks_extra(F, b); g = MB('ground'); F.out(g); g.obj('ground', c)
    F2 = Flat('flat2'); _plaza(F2, p); F2.out(p); _kiosk(p); _stand(p, -45.25, -34.3, 's1'); _stand(p, -45.25, -44.3, 's2')
    b.obj('street_kerbs', c); p.obj('plaza', c); _furnish(c)
