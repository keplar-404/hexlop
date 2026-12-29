"""Container yard: every box is a real corrugated container with posts, castings, lock rods and its own colour, instanced about a thousand times."""
from lib.core import *
from assets.vehicles import text
BLOCKS = (-53.5, -80.0, -106.5, -133.0); W, H = 2.44, 2.59; NAMES = ['NORDHAVN', 'OKEAN', 'TIDEWAY', 'GULLWING', 'MARIS', 'KESTREL LINE']
_V = {}
def corr(b, x, sg, y0, y1, z0, z1, pitch=.28, dep=.036):
    """Corrugated side sheet at x, facing sg."""
    n = int((y1-y0)/pitch); p = (y1-y0)/n; y = (np.arange(n)[:, None]*p + np.array([0, .25, .50, .75])*p + y0).ravel(); d = np.tile([0, 0, dep, dep], n); y = np.r_[y, y1]; d = np.r_[d, 0]
    V = np.vstack([np.c_[x - sg*d, y, np.full(len(y), z0)], np.c_[x - sg*d, y, np.full(len(y), z1)]]); i = np.arange(len(y)-1); m = len(y); F = np.stack([i, i+1, i+1+m, i+m], 1); F = F if sg > 0 else F[:, ::-1]
    b.add(V, F, 'hb_cont', None, 0)
def face(x, y, z, d): return T(x, y, z) @ {'W': R(-90) @ R(90, 'x'), 'E': R(90) @ R(90, 'x'), 'S': R(90, 'x'), 'T': R(90)}[d]
def mesh(L=12.19, v=0):
    """Container, base centre at the origin, long axis Y, doors at -Y."""
    if (L, v) in _V: return _V[L, v]
    b = MB(('cont', L, v)); C = 'hb_cont'; h = L/2; w = W/2; r = b.r
    for sx in (-1, 1):
        corr(b, sx*(w-.012), sx, -h+.16, h-.12, .16, H-.11)
        b.box((sx*w, -h, .02), (sx*(w-.10), h, .17), C, 0, None, 0); b.box((sx*w, -h, H-.12), (sx*(w-.07), h, H-.015), C, 0, None, 0)
        for sy in (-1, 1): b.box((sx*w, sy*h, .02), (sx*(w-.16), sy*(h-.17), H-.02), C, 0, None, 0); [b.box((sx*(w+.004), sy*(h+.004), z), (sx*(w-.17), sy*(h-.18), z+.12), C, .012, None, 0) for z in (0, H-.12)]
        for y in (-1.05, 1.05): b.box((sx*(w+.002), y-.18, .045), (sx*(w-.04), y+.18, .145), 'interior_dark')                   # forklift pockets
    n = int(L/.42); P = L/n                                                                                                  # pressed roof ribs, seen from the crane
    for k in range(n): y = -h + (k+.5)*P; b.box((-w+.09, y-.12, H-.045), (w-.09, y+.12, H-.020), C, 0, None, 0, 'z')
    b.quad((-w+.05, -h+.05, H-.045), (w-.05, -h+.05, H-.045), (w-.05, h-.05, H-.045), (-w+.05, h-.05, H-.045), C, None, 0)
    n = 8                                                                                                                    # front wall
    for k in range(n): x = -w+.17 + (k+.5)*(W-.34)/n; b.box((x-.075, h-.06, .17), (x+.075, h-.015, H-.12), C, 0, None, 0)
    b.box((-w+.1, h-.08, .1), (w-.1, h-.06, H-.1), C, 0, None, 0)
    for s in (-1, 1):                                                                                                        # two door leaves, four lock rods, cams, handles, hinges
        b.box((s*.012, -h+.03, .18), (s*(w-.12), -h+.09, H-.13), C, .01, None, 0)
        for x in (.28, .80):
            b.cyl((s*x, -h-.01, .10), (s*x, -h-.01, H-.06), .018, 'metal_galv', 6)
            for z in (.16, H-.15): b.box((s*x-.05, -h-.03, z-.035), (s*x+.05, -h+.03, z+.035), 'metal_galv')
            for z in (.75, 1.3, 1.9): b.box((s*x-.06, -h+.0, z-.02), (s*x+.06, -h+.03, z+.02), 'metal_galv')
            b.box((s*x-.02, -h-.045, 1.05), (s*x+.34*s, -h-.025, 1.09), 'metal_galv')
        for z in (.35, 1.0, 1.65, 2.25): b.box((s*(w-.17), -h-.005, z-.05), (s*(w-.09), -h+.035, z+.05), 'metal_galv_dirty')
        for z in (.75, 1.45, 2.05): b.box((s*.05, -h+.018, z), (s*(w-.2), -h+.03, z+.03), C, 0, None, 0)
    b.box((-.012, -h+.02, .18), (.012, -h+.06, H-.13), 'rubber_black')
    text(b, '%s %d' % ('NHVU OKNU TDWU GLWU MRSU KSTU'.split()[v % 6], 204817+v*3119), face(.62, -h+.015, 2.22, 'S'), .10, 'hb_mark')
    if v < 6:
        for sx, d in ((-1, 'W'), (1, 'E')): text(b, NAMES[v], face(sx*(w+.006), (L*.12)*(1 if v % 2 else -1), 1.45 + .25*(v % 3 == 0), d), (.95, 1.15, .8, .85, 1.2, .7)[v]*(1 if L > 8 else .62), 'hb_mark', 1.0, .03); text(b, '%d' % (204817+v*3119), face(sx*(w+.006), sx*(h-1.25), 2.26, d), .12, 'hb_mark')
    _V[L, v] = b.mesh(f'cont_{L:.0f}_{v}'); return _V[L, v]
def height(r, x, y, k):
    a = .5+.5*math.sin(y*.031 + x*.11) + .35*math.sin(y*.083 + k*.9 + x); return int(np.clip(round(1.2 + 2.6*a + r.normal(0, .55)), 0, 5))
def build():
    c = collection('stacks'); big = [mesh(12.19, v) for v in range(8)]; small = [mesh(6.06, v) for v in (1, 3, 6, 7)]; M = {0: [], 1: []}; Wh = {0: [], 1: []}; r = rng('yard')
    for x0 in BLOCKS:
        for b_, y in enumerate(np.arange(118, 345, 12.75)):
            if (x0, b_) in ((-53.5, 3), (-80.0, 6), (-106.5, 9)): continue                                                   # empty bays, so the yard breathes
            for k in range(6):
                x = x0 + W/2 + k*2.60; n = height(r, x0, y, k); n = min(n, 3) if b_ == 0 else n; tw = r.random() < .16; run = r.integers(0, 8)
                for j in range(n):
                    J = T(x+r.normal(0, .025), y+6.1+r.normal(0, .035), j*(H+.012)+.01) @ R(r.normal(0, .12) + 180*(r.random() < .35)); v = run if r.random() < .45 else r.integers(0, 8)
                    if tw and j < 2: [(M[1].append(T(x+r.normal(0, .02), y+6.1+s*3.06, j*(H+.012)+.01) @ R(180*(s > 0))), Wh[1].append(r.integers(0, 4))) for s in (-1, 1)]
                    else: M[0].append(J); Wh[0].append(v)
    for y, x, a, n in ((97.5, -50.8, 90, 1), (104, -46, 2, 2), (104, -42.9, -1, 1), (70, -55.5, 0, 1)):                        # loose boxes waiting near the camera
        for j in range(n): M[0].append(T(x, y, .02+j*(H+.012)) @ R(a)); Wh[0].append(int(r.integers(0, 8)))
    instances('yard40', big, np.array(M[0]), c, Wh[0]); instances('yard20', small, np.array(M[1]), c, Wh[1]); print('containers', len(M[0])+len(M[1]))
